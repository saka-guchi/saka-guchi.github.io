// 知識の処方箋（名作参考書）の学習進捗・クリア履歴・忘却曲線（SRS）管理
import { REVIEW_INTERVALS_MS } from '../domain/review';

const STORAGE_KEY_PREFIX = 'junior_vet_refbook_';
const SRS_STORAGE_KEY_PREFIX = 'junior_vet_refbook_srs_';

export interface RefBookProgress {
  bookId: string;
  clearedSessionsCount: number;
  masteredIds: string[]; // 正解・バッチリ達成した項目のID
  lastStudiedAt: string | null;
}

export type RefBookSrsRating = 'again' | 'hard' | 'good';

export interface RefBookSrsEntry {
  cardId: string;
  stageIndex: number; // 0〜5（REVIEW_INTERVALS_MSに対応）
  nextReviewAt: number; // Unix timestamp (ms)
  forgetCount: number;
  lastReviewedAt: string; // 日本時間 (Asia/Tokyo)
}

export type RefBookSrsMap = Record<string, RefBookSrsEntry>;

function formatNowJst(nowMs: number = Date.now()): string {
  return new Date(nowMs).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' });
}

export function getRefBookProgress(bookId: string): RefBookProgress {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${bookId}`);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // fallback
  }
  return {
    bookId,
    clearedSessionsCount: 0,
    masteredIds: [],
    lastStudiedAt: null,
  };
}

export function saveRefBookAnswer(
  bookId: string,
  itemId: string,
  isCorrect: boolean,
  nowMs: number = Date.now()
): RefBookProgress {
  const current = getRefBookProgress(bookId);
  current.lastStudiedAt = formatNowJst(nowMs);

  if (isCorrect && !current.masteredIds.includes(itemId)) {
    current.masteredIds.push(itemId);
  }

  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${bookId}`, JSON.stringify(current));
  } catch {
    // ignore
  }
  return current;
}

export function recordRefBookSessionClear(
  bookId: string,
  nowMs: number = Date.now()
): RefBookProgress {
  const current = getRefBookProgress(bookId);
  current.clearedSessionsCount += 1;
  current.lastStudiedAt = formatNowJst(nowMs);

  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${bookId}`, JSON.stringify(current));
  } catch {
    // ignore
  }
  return current;
}

/**
 * 忘却曲線（SRS）スケジュールマップを取得する
 */
export function getRefBookSrsMap(bookId: string): RefBookSrsMap {
  try {
    const raw = localStorage.getItem(`${SRS_STORAGE_KEY_PREFIX}${bookId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as RefBookSrsMap;
      }
    }
  } catch {
    // fallback
  }
  return {};
}

/**
 * 忘却曲線に基づきカードの次回復習日時を更新・保存する
 * - again（まだあやしい）: stageIndex = 0（10分後）、forgetCount + 1
 * - hard（少し迷った）: stageIndex 維持
 * - good（バッチリ！）: stageIndex + 1（最大5=35日後）、masteredIds に追加
 * - forgetCount >= 2 の場合は復習間隔を 0.7倍に短縮
 */
export function recordRefBookSrsReview(
  bookId: string,
  cardId: string,
  rating: RefBookSrsRating,
  nowMs: number = Date.now()
): RefBookSrsEntry {
  const map = getRefBookSrsMap(bookId);
  const prev = map[cardId];

  let stageIndex = prev ? prev.stageIndex : 0;
  let forgetCount = prev ? prev.forgetCount : 0;

  if (rating === 'again') {
    stageIndex = 0;
    forgetCount += 1;
  } else if (rating === 'good') {
    stageIndex = prev
      ? Math.min(stageIndex + 1, REVIEW_INTERVALS_MS.length - 1)
      : 1; // 初回バッチリは1日後（stageIndex=1）へ
  }
  // rating === 'hard' は現在の stageIndex を維持（初回なら 0 = 10分後）

  let intervalMs = REVIEW_INTERVALS_MS[stageIndex];
  if (forgetCount >= 2) {
    intervalMs = Math.round(intervalMs * 0.7);
  }

  const entry: RefBookSrsEntry = {
    cardId,
    stageIndex,
    nextReviewAt: nowMs + intervalMs,
    forgetCount,
    lastReviewedAt: formatNowJst(nowMs),
  };

  map[cardId] = entry;
  try {
    localStorage.setItem(`${SRS_STORAGE_KEY_PREFIX}${bookId}`, JSON.stringify(map));
  } catch {
    // ignore
  }

  saveRefBookAnswer(bookId, cardId, rating === 'good', nowMs);
  return entry;
}

/**
 * 復習期限が来ているカード枚数を取得する
 * cardIds 省略時は SRS マップ内の学習済みエントリから直接集計（巨大な参考書JSONをロードせずに算出可能）
 */
export function getRefBookDueCount(
  bookId: string,
  cardIds?: string[],
  nowMs: number = Date.now()
): number {
  const map = getRefBookSrsMap(bookId);
  let count = 0;
  if (Array.isArray(cardIds)) {
    for (const id of cardIds) {
      const entry = map[id];
      if (entry && entry.nextReviewAt <= nowMs) {
        count += 1;
      }
    }
    return count;
  }
  for (const entry of Object.values(map)) {
    if (entry && entry.nextReviewAt <= nowMs) {
      count += 1;
    }
  }
  return count;
}

/**
 * 忘却曲線に基づいてセッション用のカードを優先抽出する
 * 優先順位:
 * 1. 復習期限到来済み（nextReviewAt が古い順）
 * 2. 未学習カード（でる度 stars 降順 → 元の並び順）
 * 3. 既習カード（nextReviewAt が近い順）
 */
export function pickRefBookSessionCards<T extends { id: string; stars?: number }>(
  bookId: string,
  allCards: T[],
  count: number = 5,
  nowMs: number = Date.now()
): T[] {
  const map = getRefBookSrsMap(bookId);

  const due: { card: T; nextReviewAt: number }[] = [];
  const unseen: { card: T; index: number }[] = [];
  const scheduled: { card: T; nextReviewAt: number }[] = [];

  allCards.forEach((card, index) => {
    const entry = map[card.id];
    if (!entry) {
      unseen.push({ card, index });
    } else if (entry.nextReviewAt <= nowMs) {
      due.push({ card, nextReviewAt: entry.nextReviewAt });
    } else {
      scheduled.push({ card, nextReviewAt: entry.nextReviewAt });
    }
  });

  due.sort((a, b) => a.nextReviewAt - b.nextReviewAt);
  unseen.sort((a, b) => {
    const starDiff = (b.card.stars ?? 0) - (a.card.stars ?? 0);
    if (starDiff !== 0) return starDiff;
    return a.index - b.index;
  });
  scheduled.sort((a, b) => a.nextReviewAt - b.nextReviewAt);

  const ordered = [
    ...due.map(x => x.card),
    ...unseen.map(x => x.card),
    ...scheduled.map(x => x.card),
  ];

  return ordered.slice(0, Math.min(count, ordered.length));
}

/**
 * ステージ番号から人間向けの次回復習目安ラベルを返す
 */
export function getSrsStageLabel(stageIndex: number): string {
  const labels = ['10分後', '1日後', '3日後', '7日後', '16日後', '35日後'];
  return labels[Math.min(Math.max(stageIndex, 0), labels.length - 1)];
}
