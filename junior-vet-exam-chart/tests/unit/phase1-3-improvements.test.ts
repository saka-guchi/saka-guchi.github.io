import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { evaluateSlotAnswer } from '../../src/utils/exam-grading';
import { useAppStore } from '../../src/store/appStore';
import { db } from '../../src/db';
import {
  getTodayStudyStats,
  getLast14DaysStudyCounts,
  getStudyActivitySummary,
  getJstDateString,
} from '../../src/utils/progress-analytics';
import type { ChallengeSlot } from '../../src/data/final-challenge-data';

describe('Phase 1-3 改善項目の検証テスト', () => {
  beforeEach(async () => {
    localStorage.clear();
    await db.attempts.clear();
    await db.dailySessions.clear();
    await db.finalChallengeResults.clear();
    useAppStore.getState().resetSession();
  });

  it('index.html のキャッシュパージガードがオフライン時と外部オリジン（Google Fonts等）を除外していること', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf-8');
    expect(html).toContain('navigator.onLine === false');
    expect(html).toContain('location.origin');
  });

  it('appStore.recordAnswer が不正解やヒント使用時に directRecallCount を加算しないこと', () => {
    const store = useAppStore.getState();
    store.startSampleSession();

    // 不正解で directRecall=true が渡されても加算されない
    useAppStore.getState().recordAnswer('wrong', false, true, { responseTimeMs: 5000 });
    expect(useAppStore.getState().directRecallCount).toBe(0);
    expect(useAppStore.getState().sessionResults[0]?.directRecall).toBe(false);
    expect(useAppStore.getState().sessionResults[0]?.responseTimeMs).toBe(5000);

    // 次の問題でヒントを使って正解しても directRecallCount は加算されない
    useAppStore.getState().nextQuestion();
    useAppStore.getState().showHint();
    useAppStore.getState().recordAnswer('ok', true, true, { responseTimeMs: 8000 });
    expect(useAppStore.getState().directRecallCount).toBe(0);
    expect(useAppStore.getState().sessionResults[1]?.hintCount).toBe(1);

    // ヒントなし正解かつ directRecall=true のときのみ加算される
    useAppStore.getState().nextQuestion();
    useAppStore.getState().recordAnswer('ok', true, true, { responseTimeMs: 3000 });
    expect(useAppStore.getState().directRecallCount).toBe(1);
  });

  it('startRetryMistakesSession で間違えた問題だけの再特訓セッションを開始できること', () => {
    useAppStore.getState().startSampleSession();
    const firstTwo = useAppStore.getState().currentSessionQuestions.slice(0, 2);

    useAppStore.getState().startRetryMistakesSession(firstTwo);
    const state = useAppStore.getState();
    expect(state.currentSessionQuestions).toHaveLength(2);
    expect(state.currentIndex).toBe(0);
    expect(state.currentSessionReasons[firstTwo[0].id]).toBe('recent_mistake');
  });

  it('exam-grading が追加単位・内部スペース・小数同値を正しく正解判定すること', () => {
    const numericSlot = (correctAnswer: string): ChallengeSlot => ({
      id: 'slot-num',
      label: '問1',
      answerType: 'numeric',
      correctAnswer,
      points: 5,
    });
    const termSlot = (correctAnswer: string): ChallengeSlot => ({
      id: 'slot-term',
      label: '問2',
      answerType: 'term',
      correctAnswer,
      points: 5,
    });

    expect(evaluateSlotAnswer(numericSlot('60cm/秒'), '60')).toBe(true);
    expect(evaluateSlotAnswer(numericSlot('5回転'), '5')).toBe(true);
    expect(evaluateSlotAnswer(numericSlot('12枚'), '12')).toBe(true);
    expect(evaluateSlotAnswer(numericSlot('3倍'), '3')).toBe(true);
    expect(evaluateSlotAnswer(numericSlot('12'), '12.0')).toBe(true);
    expect(evaluateSlotAnswer(numericSlot('3/28'), '3 / 28')).toBe(true);
    expect(evaluateSlotAnswer(termSlot('織田信長'), '織田 信長')).toBe(true);
  });

  it('getTodayStudyStats と getLast14DaysStudyCounts が過去問本番（finalChallengeResults）を合算すること', async () => {
    const now = Date.now();
    const todayJst = getJstDateString(new Date(now));

    await db.finalChallengeResults.add({
      examId: 'yasuda-2026-rika',
      stage: 1,
      timestamp: now,
      score: 80,
      totalScore: 100,
      passed: true,
      questionScores: {
        q1: { isCorrect: true },
        q2: { isCorrect: true },
        q3: { isCorrect: false },
        q4: { isCorrect: true },
      },
    });

    const stats = await getTodayStudyStats();
    expect(stats.questionCount).toBe(4);
    expect(stats.studyMinutes).toBeGreaterThanOrEqual(10);
    expect(stats.accuracy).toBe(75);

    const last14 = await getLast14DaysStudyCounts();
    const todayEntry = last14.find(d => d.fullDate === todayJst);
    expect(todayEntry?.count).toBe(4);
  });

  it('getStudyActivitySummary が通算学習日数と過去最長連続日数を算出すること', async () => {
    await db.dailySessions.bulkPut([
      { date: '2026-12-01', completed: true, questionIds: ['q1'], results: [] },
      { date: '2026-12-02', completed: true, questionIds: ['q2'], results: [] },
      { date: '2026-12-03', completed: true, questionIds: ['q3'], results: [] },
      // 12/04 は休み
      { date: '2026-12-05', completed: true, questionIds: ['q4'], results: [] },
    ]);

    const summary = await getStudyActivitySummary();
    expect(summary.totalStudyDays).toBe(4);
    expect(summary.bestStreak).toBe(3);
  });
});
