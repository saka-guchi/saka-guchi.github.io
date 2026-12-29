// 歴史タイムライン・クエスト：4種ミックス問題生成エンジン（C/D/E/F）
import {
  HISTORY_ERAS,
  HISTORY_EVENTS,
  HISTORY_FAKE_NEWS,
  HISTORY_CAUSES,
  HISTORY_EVENT_MAP,
  type HistoryEraId,
  type HistoryEraGroup,
  type HistoryEventItem,
  type HistoryFakeNewsItem,
  type HistoryCauseItem,
} from '../data/history-quest-data';
import { getRefBookSrsMap } from './reference-book-store';

export type HistoryQuestMode = 'mix' | 'era_sort' | 'timeline_insert' | 'fake_news' | 'cause_infer';
export type HistoryQuestTier = 'basic' | 'all';
export type HistoryQuestEraFilter = 'all' | HistoryEraGroup;

export interface EraSortQuestion {
  kind: 'era_sort';
  id: string;
  event: HistoryEventItem;
  eraChoices: HistoryEraId[];
}

export interface TimelineInsertQuestion {
  kind: 'timeline_insert';
  id: string;
  event: HistoryEventItem;
  anchors: HistoryEventItem[]; // 年号昇順の基準イベント（2枚）
  correctSlotIndex: number; // 0: 最初より前, 1: あいだ, 2: 最後より後
}

export interface FakeNewsQuestion {
  kind: 'fake_news';
  id: string;
  event: HistoryEventItem;
  item: HistoryFakeNewsItem;
}

export interface CauseInferQuestion {
  kind: 'cause_infer';
  id: string;
  event: HistoryEventItem;
  item: HistoryCauseItem;
  shuffledChoices: string[];
  correctIndex: number;
}

export type HistoryQuestQuestion =
  | EraSortQuestion
  | TimelineInsertQuestion
  | FakeNewsQuestion
  | CauseInferQuestion;

function shuffle<T>(items: T[], randomFn: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 忘却曲線（期限到来 → 未学習 → 既習）の優先順でイベントを並べる（同優先度内はランダム）
 */
function prioritizeEvents(
  events: HistoryEventItem[],
  bookId: string,
  nowMs: number,
  randomFn: () => number
): HistoryEventItem[] {
  const srsMap = getRefBookSrsMap(bookId);
  const due: HistoryEventItem[] = [];
  const unseen: HistoryEventItem[] = [];
  const scheduled: HistoryEventItem[] = [];

  for (const ev of events) {
    const entry = srsMap[ev.id];
    if (!entry) {
      unseen.push(ev);
    } else if (entry.nextReviewAt <= nowMs) {
      due.push(ev);
    } else {
      scheduled.push(ev);
    }
  }
  return [...shuffle(due, randomFn), ...shuffle(unseen, randomFn), ...shuffle(scheduled, randomFn)];
}

/**
 * 案C（スピード時代仕分け）：正解の時代＋前後の紛らわしい3時代（計4択）を生成
 */
export function buildEraSortQuestion(
  event: HistoryEventItem,
  randomFn: () => number = Math.random
): EraSortQuestion {
  const eraIds = HISTORY_ERAS.map(e => e.id);
  const idx = eraIds.indexOf(event.eraId);
  const nearby: HistoryEraId[] = [];
  for (let offset = 1; offset <= eraIds.length && nearby.length < 3; offset++) {
    if (idx - offset >= 0 && nearby.length < 3) nearby.push(eraIds[idx - offset]);
    if (idx + offset < eraIds.length && nearby.length < 3) nearby.push(eraIds[idx + offset]);
  }
  return {
    kind: 'era_sort',
    id: `q-era-${event.id}`,
    event,
    eraChoices: shuffle([event.eraId, ...nearby.slice(0, 3)], randomFn),
  };
}

/**
 * 案D（年表スキマ差し込み）：年号が重複しない2枚の基準イベントを動的選定
 */
export function buildTimelineInsertQuestion(
  event: HistoryEventItem,
  pool: HistoryEventItem[],
  randomFn: () => number = Math.random
): TimelineInsertQuestion {
  const distinctOthers = pool.filter(e => e.id !== event.id && e.year !== event.year);
  const before = shuffle(distinctOthers.filter(e => e.year < event.year), randomFn);
  const after = shuffle(distinctOthers.filter(e => e.year > event.year), randomFn);

  let anchors: HistoryEventItem[] = [];
  if (before.length > 0 && after.length > 0 && randomFn() < 0.65) {
    // 間のスキマに入るパターンを多めに混ぜて面白くする
    anchors = [before[0], after[0]];
  } else {
    anchors = shuffle(distinctOthers, randomFn).slice(0, 2);
  }
  anchors.sort((a, b) => a.year - b.year);

  let correctSlotIndex = anchors.length;
  for (let i = 0; i < anchors.length; i++) {
    if (event.year < anchors[i].year) {
      correctSlotIndex = i;
      break;
    }
  }

  return {
    kind: 'timeline_insert',
    id: `q-ins-${event.id}`,
    event,
    anchors,
    correctSlotIndex,
  };
}

/**
 * 案F（なぜ起きた？きっかけ推理）：選択肢をシャッフルして生成
 */
export function buildCauseInferQuestion(
  item: HistoryCauseItem,
  randomFn: () => number = Math.random
): CauseInferQuestion {
  const indexed = item.choices.map((text, idx) => ({ text, isCorrect: idx === item.correctIndex }));
  const shuffled = shuffle(indexed, randomFn);
  return {
    kind: 'cause_infer',
    id: `q-cause-${item.id}`,
    event: HISTORY_EVENT_MAP[item.eventId],
    item,
    shuffledChoices: shuffled.map(x => x.text),
    correctIndex: shuffled.findIndex(x => x.isCorrect),
  };
}

export interface BuildSessionOptions {
  bookId?: string;
  mode?: HistoryQuestMode;
  tier?: HistoryQuestTier;
  eraFilter?: HistoryQuestEraFilter;
  count?: number;
  nowMs?: number;
  randomFn?: () => number;
}

/**
 * 4種ミックス（または指定モード）のセッション問題列を生成する
 */
export function buildHistoryQuestSession(options: BuildSessionOptions = {}): HistoryQuestQuestion[] {
  const {
    bookId = 'history-quest',
    mode = 'mix',
    tier = 'basic',
    eraFilter = 'all',
    count = 8,
    nowMs = Date.now(),
    randomFn = Math.random,
  } = options;

  const matchesFilter = (ev: HistoryEventItem) =>
    (tier === 'all' || ev.tier === 'basic') &&
    (eraFilter === 'all' || ev.eraGroup === eraFilter);

  const filteredEvents = HISTORY_EVENTS.filter(matchesFilter);
  const eventPool = filteredEvents.length >= 4 ? filteredEvents : HISTORY_EVENTS;
  const prioritizedEvents = prioritizeEvents(eventPool, bookId, nowMs, randomFn);

  const fakeNewsPool = shuffle(
    HISTORY_FAKE_NEWS.filter(fn => {
      const ev = HISTORY_EVENT_MAP[fn.eventId];
      return ev && matchesFilter(ev);
    }),
    randomFn
  );
  const fallbackFakeNews = fakeNewsPool.length > 0 ? fakeNewsPool : shuffle(HISTORY_FAKE_NEWS, randomFn);

  const causePool = shuffle(
    HISTORY_CAUSES.filter(cs => {
      const ev = HISTORY_EVENT_MAP[cs.eventId];
      return ev && matchesFilter(ev);
    }),
    randomFn
  );
  const fallbackCauses = causePool.length > 0 ? causePool : shuffle(HISTORY_CAUSES, randomFn);

  const questions: HistoryQuestQuestion[] = [];
  const usedEventIds = new Set<string>();
  let evCursor = 0;
  let fnCursor = 0;
  let csCursor = 0;

  const pickNextEvent = (): HistoryEventItem => {
    for (let tries = 0; tries < prioritizedEvents.length; tries++) {
      const candidate = prioritizedEvents[evCursor % prioritizedEvents.length];
      evCursor += 1;
      if (!usedEventIds.has(candidate.id)) {
        usedEventIds.add(candidate.id);
        return candidate;
      }
    }
    const fallback = prioritizedEvents[evCursor % prioritizedEvents.length];
    evCursor += 1;
    return fallback;
  };

  const mixOrder: Array<Exclude<HistoryQuestMode, 'mix'>> = [
    'era_sort',
    'timeline_insert',
    'fake_news',
    'cause_infer',
  ];

  for (let i = 0; i < count; i++) {
    const kind: Exclude<HistoryQuestMode, 'mix'> =
      mode === 'mix' ? mixOrder[i % mixOrder.length] : mode;

    if (kind === 'era_sort') {
      const ev = pickNextEvent();
      questions.push(buildEraSortQuestion(ev, randomFn));
    } else if (kind === 'timeline_insert') {
      const ev = pickNextEvent();
      // 基準イベントは全イベントプールから選ぶことで時代フィルター時でも自然な間隔を確保
      questions.push(buildTimelineInsertQuestion(ev, eventPool.length >= 6 ? eventPool : HISTORY_EVENTS, randomFn));
    } else if (kind === 'fake_news') {
      const item = fallbackFakeNews[fnCursor % fallbackFakeNews.length];
      fnCursor += 1;
      const ev = HISTORY_EVENT_MAP[item.eventId];
      usedEventIds.add(ev.id);
      questions.push({
        kind: 'fake_news',
        id: `q-fn-${item.id}-${i}`,
        event: ev,
        item,
      });
    } else {
      const item = fallbackCauses[csCursor % fallbackCauses.length];
      csCursor += 1;
      const ev = HISTORY_EVENT_MAP[item.eventId];
      usedEventIds.add(ev.id);
      questions.push(buildCauseInferQuestion(item, randomFn));
    }
  }

  return questions;
}
