import { describe, it, expect } from 'vitest';
import {
  STABILITY_STEPS_DAYS,
  calculateRetention,
  calculateDecayedValue,
  calculateNextReviewAt,
  updateQuestionStat,
  getRetentionStatusMeta,
} from '../forgetting-curve';
import {
  toPastExamQuestionId,
  toRefBookQuestionId,
  parseExamIdToYearAndSubject,
} from '../question-id';

const DAY_MS = 24 * 60 * 60 * 1000;
const BASE_TIME = Date.UTC(2026, 11, 27, 0, 0, 0);

describe('question-id 正規化', () => {
  it('過去問IDと参考書IDを正規形式で生成できる', () => {
    expect(toPastExamQuestionId(2024, 'rika', 'rika-2024-01-01-a')).toBe(
      'past-exam-2024-rika-rika-2024-01-01-a'
    );
    expect(toPastExamQuestionId('kantogakuin-2026-1a', 'sansu', 'kg-2026-1a-01')).toBe(
      'past-exam-kantogakuin-2026-1a-sansu-kg-2026-1a-01'
    );
    expect(toRefBookQuestionId('pokederu-shakai-seiji', 'pk-01-01-L')).toBe(
      'refbook-pokederu-shakai-seiji-pk-01-01-L'
    );
  });

  it('examIdから年度と教科を正しく抽出できる（旧形式含む）', () => {
    expect(parseExamIdToYearAndSubject('yasuda-2024-rika')).toEqual({
      year: 2024,
      subject: 'rika',
    });
    expect(parseExamIdToYearAndSubject('yasuda-2025-kokugo')).toEqual({
      year: 2025,
      subject: 'kokugo',
    });
    // 旧形式（年度表記なし → 2024）
    expect(parseExamIdToYearAndSubject('rika')).toEqual({
      year: 2024,
      subject: 'rika',
    });
    // 関東学院形式
    expect(parseExamIdToYearAndSubject('kantogakuin-2026-1a-sansu')).toEqual({
      year: 'kantogakuin-2026-1a',
      subject: 'sansu',
    });
  });
});

describe('forgetting-curve 指数減衰忘却曲線', () => {
  it('STABILITY_STEPS_DAYS が6段階で定義されている', () => {
    expect(STABILITY_STEPS_DAYS).toEqual([1, 3, 7, 16, 35, 60]);
  });

  it('calculateRetention: 経過日数に応じて指数減衰する', () => {
    expect(calculateRetention(null, BASE_TIME)).toBe(0);
    expect(
      calculateRetention({ stabilityDays: 3, lastReviewedAt: BASE_TIME }, BASE_TIME)
    ).toBe(100);
    // t = S のとき 100 * e^-1 ≈ 37
    expect(
      calculateRetention({ stabilityDays: 3, lastReviewedAt: BASE_TIME }, BASE_TIME + 3 * DAY_MS)
    ).toBe(Math.round(100 * Math.exp(-1)));
    // t >> S のとき 0 に収束
    expect(
      calculateRetention({ stabilityDays: 1, lastReviewedAt: BASE_TIME }, BASE_TIME + 100 * DAY_MS)
    ).toBe(0);
  });

  it('Review Focus: 未来タイムスタンプ（時計巻き戻し）でも100%にクランプされNaNにならない', () => {
    const val = calculateRetention(
      { stabilityDays: 3, lastReviewedAt: BASE_TIME + 60_000 },
      BASE_TIME
    );
    expect(val).toBe(100);
    expect(Number.isNaN(val)).toBe(false);

    const decayed = calculateDecayedValue(80, BASE_TIME + 60_000, 3, BASE_TIME);
    expect(decayed).toBe(80);
  });

  it('calculateNextReviewAt: R(t)=70%到達時刻を正確に算出する', () => {
    const next = calculateNextReviewAt(BASE_TIME, 10);
    const expected = BASE_TIME + Math.round(10 * -Math.log(0.7) * DAY_MS);
    expect(next).toBe(expected);
  });

  it('updateQuestionStat: 直接想起の連続正解で安定度が 1→3→7→16→35→60 と伸びる', () => {
    let stat = updateQuestionStat(null, {
      questionId: 'q1',
      subject: 'rika',
      skillIds: ['skill-rika-gas-co2'],
      sourceType: 'curriculum',
      isCorrect: true,
      directRecall: true,
      nowMs: BASE_TIME,
    });
    expect(stat.stabilityDays).toBe(1);
    expect(stat.attemptsCount).toBe(1);
    expect(stat.correctCount).toBe(1);
    expect(stat.directRecallCount).toBe(1);
    expect(stat.recentResults).toEqual([true]);

    const expectedSteps = [3, 7, 16, 35, 60, 60];
    expectedSteps.forEach((expectedS, idx) => {
      stat = updateQuestionStat(stat, {
        questionId: 'q1',
        subject: 'rika',
        skillIds: ['skill-rika-gas-co2'],
        sourceType: 'curriculum',
        isCorrect: true,
        directRecall: true,
        nowMs: BASE_TIME + (idx + 1) * DAY_MS,
      });
      expect(stat.stabilityDays).toBe(expectedS);
    });
    // recentResultsは最大5件
    expect(stat.recentResults).toHaveLength(5);
    expect(stat.recentResults).toEqual([true, true, true, true, true]);
  });

  it('updateQuestionStat: 選択肢を見て正解は緩やかに伸び、上限16日に抑えられる', () => {
    let stat = updateQuestionStat(null, {
      questionId: 'q2',
      subject: 'shakai',
      skillIds: [],
      sourceType: 'curriculum',
      isCorrect: true,
      directRecall: false,
      nowMs: BASE_TIME,
    });
    expect(stat.stabilityDays).toBe(1);

    stat = updateQuestionStat(stat, {
      questionId: 'q2',
      subject: 'shakai',
      skillIds: [],
      sourceType: 'curriculum',
      isCorrect: true,
      directRecall: false,
      nowMs: BASE_TIME + DAY_MS,
    });
    expect(stat.stabilityDays).toBeCloseTo(1.2, 5);

    // 大きく繰り返しても16日を超えない
    for (let i = 0; i < 30; i++) {
      stat = updateQuestionStat(stat, {
        questionId: 'q2',
        subject: 'shakai',
        skillIds: [],
        sourceType: 'curriculum',
        isCorrect: true,
        directRecall: false,
        nowMs: BASE_TIME + (i + 2) * DAY_MS,
      });
    }
    expect(stat.stabilityDays).toBe(16);
  });

  it('updateQuestionStat: 不正解で0.5日リセット、過去問本番ミスはexamMistakePriorityが付与され再正解で解除される', () => {
    let stat = updateQuestionStat(null, {
      questionId: 'past-exam-2024-rika-rika-2024-01-01-a',
      subject: 'rika',
      skillIds: ['skill-rika-plant-dicot-monocot'],
      sourceType: 'exam_slot',
      isCorrect: false,
      directRecall: false,
      isExamMode: true,
      nowMs: BASE_TIME,
    });
    expect(stat.stabilityDays).toBe(0.5);
    expect(stat.forgetCount).toBe(1);
    expect(stat.consecutiveCorrect).toBe(0);
    expect(stat.examMistakePriority).toBe(true);
    expect(stat.recentResults).toEqual([false]);

    // 2回目の誤答（forgetCount = 2）
    stat = updateQuestionStat(stat, {
      questionId: 'past-exam-2024-rika-rika-2024-01-01-a',
      subject: 'rika',
      skillIds: ['skill-rika-plant-dicot-monocot'],
      sourceType: 'exam_slot',
      isCorrect: false,
      directRecall: false,
      isExamMode: false,
      nowMs: BASE_TIME + 1000,
    });
    expect(stat.forgetCount).toBe(2);
    expect(stat.examMistakePriority).toBe(true); // 誤答では解除されない

    // 直接想起で正解 → forgetCount >= 2 のため 0.5 -> 1 への伸び幅が0.7倍（0.5 + 0.5 * 0.7 = 0.85）
    stat = updateQuestionStat(stat, {
      questionId: 'past-exam-2024-rika-rika-2024-01-01-a',
      subject: 'rika',
      skillIds: ['skill-rika-plant-dicot-monocot'],
      sourceType: 'exam_slot',
      isCorrect: true,
      directRecall: true,
      nowMs: BASE_TIME + 2000,
    });
    expect(stat.examMistakePriority).toBe(false);
    expect(stat.stabilityDays).toBeCloseTo(0.85, 5);
    expect(stat.recentResults).toEqual([false, false, true]);
  });

  it('Critical 1: 不正解直後はR(t)が100%にならず30%以下かつnextReviewAtが即時(nowMs)になる', () => {
    const wrong = updateQuestionStat(null, {
      questionId: 'q-wrong-now',
      subject: 'rika',
      skillIds: ['skill-rika-gas-co2'],
      sourceType: 'curriculum',
      isCorrect: false,
      directRecall: false,
      nowMs: BASE_TIME,
    });
    expect(calculateRetention(wrong, BASE_TIME)).toBeLessThanOrEqual(30);
    expect(wrong.nextReviewAt).toBe(BASE_TIME);
  });

  it('Critical 2: forgetCount >= 2 でも有限回(3回以内)の連続直接想起正解で次段階(1日→3日)へ確実に昇格する', () => {
    let stat = updateQuestionStat(null, {
      questionId: 'q-zeno',
      subject: 'sansu',
      skillIds: [],
      sourceType: 'curriculum',
      isCorrect: false,
      directRecall: false,
      nowMs: BASE_TIME,
    });
    stat = updateQuestionStat(stat, {
      questionId: 'q-zeno',
      subject: 'sansu',
      skillIds: [],
      sourceType: 'curriculum',
      isCorrect: false,
      directRecall: false,
      nowMs: BASE_TIME + 1000,
    });
    expect(stat.forgetCount).toBe(2);

    // 2回連続直接想起正解で 0.5 -> 0.85 -> 1.0 に確実に到達
    stat = updateQuestionStat(stat, {
      questionId: 'q-zeno',
      subject: 'sansu',
      skillIds: [],
      sourceType: 'curriculum',
      isCorrect: true,
      directRecall: true,
      nowMs: BASE_TIME + DAY_MS,
    });
    stat = updateQuestionStat(stat, {
      questionId: 'q-zeno',
      subject: 'sansu',
      skillIds: [],
      sourceType: 'curriculum',
      isCorrect: true,
      directRecall: true,
      nowMs: BASE_TIME + 2 * DAY_MS,
    });
    expect(stat.stabilityDays).toBeGreaterThanOrEqual(1);

    // さらに最大3回連続直接想起正解で 3日ステージへ確実に昇格
    for (let i = 0; i < 3; i++) {
      stat = updateQuestionStat(stat, {
        questionId: 'q-zeno',
        subject: 'sansu',
        skillIds: [],
        sourceType: 'curriculum',
        isCorrect: true,
        directRecall: true,
        nowMs: BASE_TIME + (3 + i) * DAY_MS,
      });
    }
    expect(stat.stabilityDays).toBeGreaterThanOrEqual(3);
  });

  it('getRetentionStatusMeta: 定着度に応じた児童向けポジティブラベルを返す', () => {
    expect(getRetentionStatusMeta(80).label).toBe('✨ バッチリ定着');
    expect(getRetentionStatusMeta(60).label).toBe('🌱 そろそろ復習チャンス！');
    expect(getRetentionStatusMeta(30).label).toBe('🔋 記憶チャージしよう！');
    expect(getRetentionStatusMeta(0).label).toBe('🐣 これからチャレンジ');
  });
});
