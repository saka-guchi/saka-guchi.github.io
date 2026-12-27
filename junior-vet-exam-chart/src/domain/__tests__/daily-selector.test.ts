import { describe, it, expect } from 'vitest';
import { selectSmartDailyQuestions } from '../daily-selector';
import type { SampleQuestion } from '../../data/sample-data';
import type { QuestionStat } from '../../types';

const DAY_MS = 24 * 60 * 60 * 1000;
const BASE_TIME = Date.UTC(2026, 11, 27, 0, 0, 0);

function makeQuestion(id: string, subject: 'rika' | 'sansu' = 'rika'): SampleQuestion {
  return {
    id,
    subject,
    format: 'multiple_choice',
    prompt: `問題 ${id}`,
    category: 'テスト',
    skillTitle: 'テスト単元',
    correctAnswer: 'c1',
    hints: [
      { level: 1, text: 'h1' },
      { level: 2, text: 'h2' },
    ],
    explanation: {
      resultSummary: '正解',
      keyTakeaway: '要点',
      reasoning: '解説',
    },
  };
}

function makeStat(overrides: Partial<QuestionStat> & { questionId: string }): QuestionStat {
  return {
    subject: 'rika',
    skillIds: [],
    sourceType: 'curriculum',
    attemptsCount: 1,
    correctCount: 1,
    recentResults: [true],
    consecutiveCorrect: 1,
    directRecallCount: 1,
    stabilityDays: 3,
    lastReviewedAt: BASE_TIME,
    nextReviewAt: BASE_TIME + 2 * DAY_MS,
    forgetCount: 0,
    examMistakePriority: false,
    ...overrides,
  };
}

describe('daily-selector 忘却曲線＆過去問ミス優先出題', () => {
  it('10問編成時: 過去問ミス最優先→復習期限切れ(最大4問)→直近誤答(最大2問)→未学習・バランスで計10問選ぶ', () => {
    const pool = Array.from({ length: 20 }, (_, i) => makeQuestion(`q-${i + 1}`));
    const statsMap: Record<string, QuestionStat> = {
      // 過去問本番ミス 2問
      'q-1': makeStat({
        questionId: 'q-1',
        sourceType: 'exam_slot',
        examMistakePriority: true,
        lastReviewedAt: BASE_TIME - 1 * DAY_MS,
        nextReviewAt: BASE_TIME - 1000,
        recentResults: [false],
      }),
      'q-2': makeStat({
        questionId: 'q-2',
        sourceType: 'exam_slot',
        examMistakePriority: true,
        lastReviewedAt: BASE_TIME - 2 * DAY_MS,
        nextReviewAt: BASE_TIME - 2000,
        recentResults: [false],
      }),
      // 期限到来済み 3問（枠1の上限4問なのでこのうち定着度が低い2問が入る）
      'q-3': makeStat({
        questionId: 'q-3',
        stabilityDays: 1,
        lastReviewedAt: BASE_TIME - 5 * DAY_MS, // R ≈ 1%
        nextReviewAt: BASE_TIME - 4 * DAY_MS,
      }),
      'q-4': makeStat({
        questionId: 'q-4',
        stabilityDays: 1,
        lastReviewedAt: BASE_TIME - 2 * DAY_MS, // R ≈ 14%
        nextReviewAt: BASE_TIME - 1 * DAY_MS,
      }),
      'q-5': makeStat({
        questionId: 'q-5',
        stabilityDays: 3,
        lastReviewedAt: BASE_TIME - 2 * DAY_MS, // R ≈ 51%（枠1の上限で漏れる）
        nextReviewAt: BASE_TIME - 1000,
      }),
      // 枠2候補: 期限は来ていないが直近誤答の3問（最大2問入る）
      'q-6': makeStat({
        questionId: 'q-6',
        recentResults: [true, false],
        lastReviewedAt: BASE_TIME - 1000,
        nextReviewAt: BASE_TIME + DAY_MS,
      }),
      'q-7': makeStat({
        questionId: 'q-7',
        recentResults: [false],
        lastReviewedAt: BASE_TIME - 2000,
        nextReviewAt: BASE_TIME + DAY_MS,
      }),
      'q-8': makeStat({
        questionId: 'q-8',
        recentResults: [false],
        lastReviewedAt: BASE_TIME - 5000,
        nextReviewAt: BASE_TIME + DAY_MS,
      }),
    };

    const { questions, reasons } = selectSmartDailyQuestions({
      pool,
      statsMap,
      targetCount: 10,
      nowMs: BASE_TIME,
    });

    expect(questions).toHaveLength(10);
    const ids = questions.map(q => q.id);
    // 重複なし
    expect(new Set(ids).size).toBe(10);

    // 過去問ミス2問は必ず入り reason は exam_revenge
    expect(ids).toContain('q-1');
    expect(ids).toContain('q-2');
    expect(reasons['q-1']).toBe('exam_revenge');
    expect(reasons['q-2']).toBe('exam_revenge');

    // 期限切れから定着度が低い q-3, q-4 が入り reason は review_due
    expect(ids).toContain('q-3');
    expect(ids).toContain('q-4');
    expect(reasons['q-3']).toBe('review_due');
    expect(reasons['q-4']).toBe('review_due');

    // 直近誤答から新しい q-6, q-7 が入り reason は recent_mistake
    expect(ids).toContain('q-6');
    expect(ids).toContain('q-7');
    expect(reasons['q-6']).toBe('recent_mistake');
    expect(reasons['q-7']).toBe('recent_mistake');

    // 残り4問は new_balanced
    const balancedCount = ids.filter(id => reasons[id] === 'new_balanced').length;
    expect(balancedCount).toBe(4);
  });

  it('5問・15問スケーリングが比率どおりに機能する', () => {
    const pool = Array.from({ length: 30 }, (_, i) => makeQuestion(`q-${i + 1}`));
    const statsMap: Record<string, QuestionStat> = {};
    for (let i = 1; i <= 8; i++) {
      statsMap[`q-${i}`] = makeStat({
        questionId: `q-${i}`,
        examMistakePriority: true,
        nextReviewAt: BASE_TIME - 1000,
      });
    }
    for (let i = 9; i <= 14; i++) {
      statsMap[`q-${i}`] = makeStat({
        questionId: `q-${i}`,
        recentResults: [false],
        nextReviewAt: BASE_TIME + DAY_MS,
      });
    }

    const res5 = selectSmartDailyQuestions({ pool, statsMap, targetCount: 5, nowMs: BASE_TIME });
    expect(res5.questions).toHaveLength(5);
    expect(Object.values(res5.reasons).filter(r => r === 'exam_revenge').length).toBe(2);
    expect(Object.values(res5.reasons).filter(r => r === 'recent_mistake').length).toBe(1);

    const res15 = selectSmartDailyQuestions({ pool, statsMap, targetCount: 15, nowMs: BASE_TIME });
    expect(res15.questions).toHaveLength(15);
    expect(Object.values(res15.reasons).filter(r => r === 'exam_revenge').length).toBe(6);
    expect(Object.values(res15.reasons).filter(r => r === 'recent_mistake').length).toBe(3);
  });

  it('Review Focus: 空プール・プール不足・全問既習でも重複やクラッシュなく返す', () => {
    expect(
      selectSmartDailyQuestions({ pool: [], statsMap: {}, targetCount: 10, nowMs: BASE_TIME })
        .questions
    ).toEqual([]);

    const smallPool = [makeQuestion('s1'), makeQuestion('s2'), makeQuestion('s3')];
    const smallRes = selectSmartDailyQuestions({
      pool: smallPool,
      statsMap: {},
      targetCount: 10,
      nowMs: BASE_TIME,
    });
    expect(smallRes.questions).toHaveLength(3);
    expect(new Set(smallRes.questions.map(q => q.id)).size).toBe(3);

    // 全問既習（未学習ゼロ・期限切れゼロ）
    const learnedPool = Array.from({ length: 6 }, (_, i) => makeQuestion(`l-${i + 1}`));
    const learnedStats: Record<string, QuestionStat> = {};
    learnedPool.forEach((q, idx) => {
      learnedStats[q.id] = makeStat({
        questionId: q.id,
        stabilityDays: idx + 1,
        lastReviewedAt: BASE_TIME - 1000,
        nextReviewAt: BASE_TIME + 10 * DAY_MS,
      });
    });
    const learnedRes = selectSmartDailyQuestions({
      pool: learnedPool,
      statsMap: learnedStats,
      targetCount: 5,
      nowMs: BASE_TIME,
    });
    expect(learnedRes.questions).toHaveLength(5);
    expect(new Set(learnedRes.questions.map(q => q.id)).size).toBe(5);
  });

  it('Important 5: 枠1からあふれた過去問ミスが枠2で拾われた場合もexam_revengeラベルを維持し、過去問リベンジが先頭付近に来る', () => {
    const pool = Array.from({ length: 12 }, (_, i) => makeQuestion(`ov-${i + 1}`));
    const statsMap: Record<string, QuestionStat> = {};
    // 6問の過去問ミス（枠1上限4問を超える）
    for (let i = 1; i <= 6; i++) {
      statsMap[`ov-${i}`] = makeStat({
        questionId: `ov-${i}`,
        sourceType: 'exam_slot',
        examMistakePriority: true,
        recentResults: [false],
        lastReviewedAt: BASE_TIME - i * 1000,
        nextReviewAt: BASE_TIME - 1000,
      });
    }

    const { questions, reasons } = selectSmartDailyQuestions({
      pool,
      statsMap,
      targetCount: 10,
      nowMs: BASE_TIME,
    });

    // 枠2で拾われた過去問ミスも recent_mistake ではなく exam_revenge になっていること
    for (const q of questions) {
      if (statsMap[q.id]?.examMistakePriority) {
        expect(reasons[q.id]).toBe('exam_revenge');
      }
    }
    // 先頭問題が exam_revenge であること
    expect(reasons[questions[0].id]).toBe('exam_revenge');
  });
});
