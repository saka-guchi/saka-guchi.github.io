import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../../db';
import {
  recordQuestionStat,
  recordExamResultStats,
  recordRefBookQuestionStat,
  backfillQuestionStatsIfNeeded,
  refreshQuestionStatsCache,
  getQuestionStatsCache,
  getDueReviewCount,
  getSkillStatRetention,
  clearQuestionStatsCacheForTest,
} from '../question-stats-store';
import { getMemoryRetention, boostMemoryRetention } from '../memory-retention';

const DAY_MS = 24 * 60 * 60 * 1000;
const BASE_TIME = Date.UTC(2026, 11, 27, 0, 0, 0);

describe('question-stats-store & memory-retention 統合', () => {
  beforeEach(async () => {
    await db.attempts.clear();
    await db.finalChallengeResults.clear();
    await db.questionStats.clear();
    localStorage.clear();
    clearQuestionStatsCacheForTest();
  });

  it('recordQuestionStat: IndexedDBとインメモリキャッシュが更新されイベントが発火する', async () => {
    let eventCount = 0;
    const listener = () => { eventCount += 1; };
    window.addEventListener('memory-retention-updated', listener);

    const saved = await recordQuestionStat({
      questionId: 'q-rika-1',
      subject: 'rika',
      skillIds: ['skill-rika-gas-co2'],
      sourceType: 'curriculum',
      label: '二酸化炭素の性質',
      isCorrect: true,
      directRecall: true,
      nowMs: BASE_TIME,
    });

    window.removeEventListener('memory-retention-updated', listener);

    expect(saved.attemptsCount).toBe(1);
    expect(saved.correctCount).toBe(1);
    expect(eventCount).toBeGreaterThanOrEqual(1);

    const fromDb = await db.questionStats.get('q-rika-1');
    expect(fromDb?.correctCount).toBe(1);
    expect(getQuestionStatsCache()).toHaveLength(1);
    expect(getSkillStatRetention('skill-rika-gas-co2', BASE_TIME)).toBe(100);
  });

  it('recordExamResultStats: 過去問本番の誤答が正規IDとskillId付きでexamMistakePriority=trueになる', async () => {
    await recordExamResultStats({
      examId: 'yasuda-2024-rika',
      timestamp: BASE_TIME,
      questionScores: {
        'rika-2024-01-01-a': { isCorrect: false },
        'rika-2024-01-01-b': { isCorrect: true },
      },
    });

    const wrongId = 'past-exam-2024-rika-rika-2024-01-01-a';
    const okId = 'past-exam-2024-rika-rika-2024-01-01-b';

    const wrongStat = await db.questionStats.get(wrongId);
    const okStat = await db.questionStats.get(okId);

    expect(wrongStat?.examMistakePriority).toBe(true);
    expect(wrongStat?.skillIds).toContain('skill-rika-plant-dicot-monocot');
    expect(okStat?.examMistakePriority).toBe(false);
    expect(getDueReviewCount(BASE_TIME)).toBe(1);
  });

  it('recordRefBookQuestionStat: 参考書問題がrefbook正規IDで記録される', async () => {
    const stat = await recordRefBookQuestionStat({
      bookId: 'pokederu-shakai-seiji',
      itemId: 'pk-01-01-L',
      subject: 'shakai',
      label: '日本国憲法の三原則',
      isCorrect: false,
      directRecall: false,
      nowMs: BASE_TIME,
    });
    expect(stat.questionId).toBe('refbook-pokederu-shakai-seiji-pk-01-01-L');
    expect(stat.sourceType).toBe('refbook');
    expect(stat.forgetCount).toBe(1);
  });

  it('Review Focus: バックフィルの冪等性と旧形式examId（年度表記なし）の正規化', async () => {
    await db.attempts.bulkAdd([
      {
        questionId: 'q-cur-1',
        skillIds: ['skill-rika-gas-co2'],
        timestamp: BASE_TIME,
        response: 'choice',
        isCorrect: true,
        responseTimeMs: 5000,
        recallDelayMs: 0,
        choicesRevealed: false,
        hintCount: 0,
        masteryBefore: 0,
        masteryAfter: 0,
      },
    ]);
    await db.finalChallengeResults.add({
      examId: 'rika', // 旧形式 → 2024年度として扱う
      stage: 1,
      timestamp: BASE_TIME + 1000,
      score: 50,
      totalScore: 100,
      passed: false,
      questionScores: {
        'rika-2024-02-01': { isCorrect: false },
      },
    });

    const firstCount = await backfillQuestionStatsIfNeeded();
    expect(firstCount).toBe(2);

    // 2回目実行は冪等にスキップされ attemptsCount が倍増しない
    const secondCount = await backfillQuestionStatsIfNeeded();
    expect(secondCount).toBe(0);

    await refreshQuestionStatsCache();
    const curStat = await db.questionStats.get('q-cur-1');
    const examStat = await db.questionStats.get('past-exam-2024-rika-rika-2024-02-01');
    expect(curStat?.attemptsCount).toBe(1);
    expect(examStat?.attemptsCount).toBe(1);
    expect(examStat?.examMistakePriority).toBe(true);
    expect(examStat?.skillIds).toContain('skill-rika-gas-co2');
  });

  it('Review Focus: タイムスタンプ無し既存localStorage定着度は初回急落せず3日後に減衰する', () => {
    const skillId = 'skill-rika-gas-co2';
    localStorage.setItem(`junior_vet_memory_retention_${skillId}`, '80');

    // 初回読み込みでは急落せず80%を返し、タイムスタンプを補完
    const initial = getMemoryRetention(skillId, BASE_TIME);
    expect(initial).toBe(80);
    expect(localStorage.getItem(`junior_vet_memory_retention_ts_${skillId}`)).toBe(String(BASE_TIME));

    // 3日経過（S=3日）で 80 * exp(-1) ≈ 29% へ減衰
    const after3Days = getMemoryRetention(skillId, BASE_TIME + 3 * DAY_MS);
    expect(after3Days).toBe(Math.round(80 * Math.exp(-1)));
  });

  it('合成方式: 問題統計がある単元でも暗記カードブーストで確実に上昇しQuestionStat自体は汚れない', async () => {
    const skillId = 'skill-rika-gas-co2';
    // 1日経過で37%まで減衰した問題統計を作成
    await recordQuestionStat({
      questionId: 'q-decay-1',
      subject: 'rika',
      skillIds: [skillId],
      sourceType: 'curriculum',
      isCorrect: true,
      directRecall: true,
      nowMs: BASE_TIME,
    });
    const now = BASE_TIME + DAY_MS; // S=1日 → R=37%
    const beforeBoost = getMemoryRetention(skillId, now);
    expect(beforeBoost).toBe(Math.round(100 * Math.exp(-1)));

    const afterBoost = boostMemoryRetention(skillId, 20, now);
    expect(afterBoost).toBe(beforeBoost + 20);
    expect(getMemoryRetention(skillId, now)).toBe(beforeBoost + 20);

    // QuestionStat 自体は変更されていないこと
    const stat = await db.questionStats.get('q-decay-1');
    expect(stat?.attemptsCount).toBe(1);
    expect(stat?.lastReviewedAt).toBe(BASE_TIME);
  });
});
