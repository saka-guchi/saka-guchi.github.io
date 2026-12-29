import { describe, it, expect, beforeEach } from 'vitest';
import {
  HISTORY_ERAS,
  HISTORY_EVENTS,
  HISTORY_FAKE_NEWS,
  HISTORY_CAUSES,
  HISTORY_EVENT_MAP,
  JAPAN_REGIONS,
} from './history-quest-data';
import { buildHistoryQuestSession } from '../utils/history-quest-engine';

describe('歴史タイムライン・クエスト データ整合性＆出題エンジン検証', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('全イベントが重複IDなし・年号昇順・7要素（年号/語呂/時代/人物/文化/世界/場所）を完備していること', () => {
    expect(HISTORY_EVENTS.length).toBeGreaterThanOrEqual(85);
    const ids = new Set<string>();
    const eraIds = new Set(HISTORY_ERAS.map(e => e.id));
    const regionIds = new Set(JAPAN_REGIONS.map(r => r.id));

    for (let i = 0; i < HISTORY_EVENTS.length; i++) {
      const ev = HISTORY_EVENTS[i];
      expect(ids.has(ev.id), `重複ID: ${ev.id}`).toBe(false);
      ids.add(ev.id);

      if (i > 0) {
        expect(ev.year, `年号昇順違反: ${ev.id}`).toBeGreaterThanOrEqual(HISTORY_EVENTS[i - 1].year);
      }

      expect(eraIds.has(ev.eraId)).toBe(true);
      expect(regionIds.has(ev.regionId)).toBe(true);
      expect(ev.goro.length).toBeGreaterThan(3);
      expect(ev.person.length).toBeGreaterThan(0);
      expect(ev.culture.length).toBeGreaterThan(0);
      expect(ev.worldSync.length).toBeGreaterThan(0);
      expect(ev.placeName.length).toBeGreaterThan(0);
      expect(ev.summary.length).toBeGreaterThan(5);
    }

    // 重要年号の正確性チェック（資料間ズレの修正確認）
    expect(HISTORY_EVENT_MAP['ev-1911'].title).toContain('関税自主権');
    expect(HISTORY_EVENT_MAP['ev-1973'].title).toContain('石油危機');
    expect(HISTORY_EVENT_MAP['ev-1991'].title).toContain('湾岸戦争');
  });

  it('案E（ウソ発見30問）と案F（きっかけ推理30問）の参照IDと選択肢構造がすべて有効であること', () => {
    expect(HISTORY_FAKE_NEWS.length).toBe(30);
    for (const fn of HISTORY_FAKE_NEWS) {
      expect(HISTORY_EVENT_MAP[fn.eventId], `未定義eventId: ${fn.eventId}`).toBeDefined();
      const clickableParts = fn.parts.filter(p => p.isWrong !== undefined);
      expect(clickableParts.length).toBeGreaterThanOrEqual(3);
      if (fn.isTrue) {
        expect(clickableParts.every(p => p.isWrong === false)).toBe(true);
      } else {
        expect(clickableParts.filter(p => p.isWrong === true).length).toBe(1);
      }
    }

    expect(HISTORY_CAUSES.length).toBe(30);
    for (const cs of HISTORY_CAUSES) {
      expect(HISTORY_EVENT_MAP[cs.eventId], `未定義eventId: ${cs.eventId}`).toBeDefined();
      expect(cs.choices.length).toBe(3);
      expect(cs.correctIndex).toBeGreaterThanOrEqual(0);
      expect(cs.correctIndex).toBeLessThan(3);
      expect(cs.chainSummary.length).toBeGreaterThan(3);
    }
  });

  it('4種ミックスセッション(8問)で C/D/E/F が各2問ずつ生成され、年表差し込みの正解位置が正しいこと', () => {
    const session = buildHistoryQuestSession({
      mode: 'mix',
      tier: 'basic',
      eraFilter: 'all',
      count: 8,
      randomFn: () => 0.42,
    });

    expect(session.length).toBe(8);
    expect(session.filter(q => q.kind === 'era_sort').length).toBe(2);
    expect(session.filter(q => q.kind === 'timeline_insert').length).toBe(2);
    expect(session.filter(q => q.kind === 'fake_news').length).toBe(2);
    expect(session.filter(q => q.kind === 'cause_infer').length).toBe(2);

    for (const q of session) {
      if (q.kind === 'era_sort') {
        expect(q.eraChoices.length).toBe(4);
        expect(q.eraChoices).toContain(q.event.eraId);
      } else if (q.kind === 'timeline_insert') {
        expect(q.anchors.length).toBe(2);
        expect(q.anchors[0].year).toBeLessThan(q.anchors[1].year);
        const prevYear = q.correctSlotIndex > 0 ? q.anchors[q.correctSlotIndex - 1].year : -Infinity;
        const nextYear = q.correctSlotIndex < q.anchors.length ? q.anchors[q.correctSlotIndex].year : Infinity;
        expect(q.event.year).toBeGreaterThan(prevYear);
        expect(q.event.year).toBeLessThan(nextYear);
      } else if (q.kind === 'cause_infer') {
        expect(q.shuffledChoices.length).toBe(3);
        expect(q.shuffledChoices[q.correctIndex]).toBe(q.item.choices[q.item.correctIndex]);
      }
    }
  });
});
