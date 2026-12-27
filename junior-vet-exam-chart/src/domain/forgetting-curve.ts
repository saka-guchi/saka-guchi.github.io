import type { QuestionSourceType, QuestionStat, Subject } from '../types';

export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 記憶の安定度 S（日数）の6段階目安
 */
export const STABILITY_STEPS_DAYS = [1, 3, 7, 16, 35, 60] as const;

const MIN_STABILITY_DAYS = 0.1;
const WRONG_RESET_STABILITY_DAYS = 0.5;
const CHOICE_ONLY_MAX_STABILITY_DAYS = 16;
const REVIEW_THRESHOLD_RATIO = 0.7; // R(t) = 70% で復習ベストタイミング

export interface QuestionStatUpdateInput {
  questionId: string;
  subject: Subject;
  skillIds: string[];
  sourceType: QuestionSourceType;
  label?: string;
  isCorrect: boolean;
  directRecall: boolean;
  isExamMode?: boolean;
  nowMs?: number;
}

export interface RetentionStatusMeta {
  label: string;
  tone: 'mastered' | 'review' | 'charge' | 'unseen';
  color: string;
}

/**
 * 基準値（0〜100）に時間経過による指数減衰を適用する
 * R(t) = baseValue * exp(-t / S)
 */
export function calculateDecayedValue(
  baseValue: number,
  lastTimestampMs: number,
  stabilityDays: number,
  nowMs: number = Date.now()
): number {
  if (!Number.isFinite(baseValue) || baseValue <= 0) return 0;
  const clampedBase = Math.min(100, Math.max(0, baseValue));
  if (!Number.isFinite(lastTimestampMs)) return Math.round(clampedBase);

  const elapsedDays = Math.max(0, (nowMs - lastTimestampMs) / DAY_MS);
  const safeS = Math.max(MIN_STABILITY_DAYS, Number.isFinite(stabilityDays) ? stabilityDays : 1);
  const raw = clampedBase * Math.exp(-elapsedDays / safeS);
  if (!Number.isFinite(raw)) return 0;
  return Math.min(100, Math.max(0, Math.round(raw)));
}

/**
 * 現在の推定記憶定着率 R(t)（0〜100%）を算出する
 * 直近が不正解または過去問本番ミス未克服の場合は基準値を 30% とし、
 * 誤答直後に「100%（バッチリ定着）」と表示されるのを防ぐ
 */
export function calculateRetention(
  stat:
    | (Pick<QuestionStat, 'stabilityDays' | 'lastReviewedAt'> &
        Partial<Pick<QuestionStat, 'recentResults' | 'examMistakePriority'>>)
    | null
    | undefined,
  nowMs: number = Date.now()
): number {
  if (!stat) return 0;
  const lastWasWrong =
    Array.isArray(stat.recentResults) &&
    stat.recentResults.length > 0 &&
    stat.recentResults[stat.recentResults.length - 1] === false;
  const baseValue = lastWasWrong || stat.examMistakePriority ? 30 : 100;
  return calculateDecayedValue(baseValue, stat.lastReviewedAt, stat.stabilityDays, nowMs);
}

/**
 * 次回復習推奨時刻（R(t) = 70% 到達時刻）を算出する
 */
export function calculateNextReviewAt(
  lastReviewedAt: number,
  stabilityDays: number
): number {
  const safeS = Math.max(MIN_STABILITY_DAYS, Number.isFinite(stabilityDays) ? stabilityDays : 1);
  const intervalDays = safeS * -Math.log(REVIEW_THRESHOLD_RATIO);
  return lastReviewedAt + Math.round(intervalDays * DAY_MS);
}

/**
 * 解答結果から問題単位の統計・忘却曲線パラメータを更新する
 */
export function updateQuestionStat(
  prev: QuestionStat | null,
  input: QuestionStatUpdateInput
): QuestionStat {
  const nowMs = input.nowMs ?? Date.now();
  const prevAttempts = prev ? prev.attemptsCount : 0;
  const prevCorrect = prev ? prev.correctCount : 0;
  const prevRecent = prev ? prev.recentResults : [];
  const prevConsecutive = prev ? prev.consecutiveCorrect : 0;
  const prevDirectRecall = prev ? prev.directRecallCount : 0;
  const prevForgetCount = prev ? prev.forgetCount : 0;
  const prevStability = prev ? prev.stabilityDays : 0;
  const prevExamMistake = prev ? prev.examMistakePriority : false;

  // スキルIDを重複排除してマージ
  const mergedSkills = Array.from(
    new Set([...(prev?.skillIds ?? []), ...input.skillIds].filter(Boolean))
  );

  const recentResults = [...prevRecent, input.isCorrect].slice(-5);

  let stabilityDays: number;
  let forgetCount = prevForgetCount;
  let consecutiveCorrect = prevConsecutive;
  let directRecallCount = prevDirectRecall;
  let examMistakePriority = prevExamMistake;

  if (!input.isCorrect) {
    stabilityDays = WRONG_RESET_STABILITY_DAYS;
    forgetCount = prevForgetCount + 1;
    consecutiveCorrect = 0;
    if (input.isExamMode) {
      examMistakePriority = true;
    }
  } else {
    consecutiveCorrect = prevConsecutive + 1;
    examMistakePriority = false;

    if (input.directRecall) {
      directRecallCount = prevDirectRecall + 1;
      if (!prev) {
        stabilityDays = STABILITY_STEPS_DAYS[0];
      } else {
        const nextStep =
          STABILITY_STEPS_DAYS.find(step => step > prevStability + 1e-6) ??
          STABILITY_STEPS_DAYS[STABILITY_STEPS_DAYS.length - 1];
        if (prevForgetCount >= 2 && nextStep > prevStability) {
          // 漸近して次段階へ進めなくなるのを防ぐため、85%以上まで近づいたら次段階へスナップ昇格する
          if (prevStability >= nextStep * 0.85) {
            stabilityDays = nextStep;
          } else {
            stabilityDays = prevStability + (nextStep - prevStability) * 0.7;
          }
        } else {
          stabilityDays = nextStep;
        }
      }
    } else {
      // 選択肢を見て正解（分かったつもり防止のため緩やかに伸ばし上限16日）
      if (!prev || prevAttempts === 0) {
        stabilityDays = STABILITY_STEPS_DAYS[0];
      } else {
        const baseS = Math.max(prevStability, WRONG_RESET_STABILITY_DAYS);
        stabilityDays = Math.min(baseS * 1.2, CHOICE_ONLY_MAX_STABILITY_DAYS);
      }
    }
  }

  // 不正解直後は即時復習対象（nowMs）、正解時は R(t)=70% 到達時刻
  const nextReviewAt = input.isCorrect
    ? calculateNextReviewAt(nowMs, stabilityDays)
    : nowMs;

  return {
    questionId: input.questionId,
    subject: input.subject,
    skillIds: mergedSkills,
    sourceType: prev?.sourceType ?? input.sourceType,
    label: input.label ?? prev?.label,
    attemptsCount: prevAttempts + 1,
    correctCount: prevCorrect + (input.isCorrect ? 1 : 0),
    recentResults,
    consecutiveCorrect,
    directRecallCount,
    stabilityDays,
    lastReviewedAt: nowMs,
    nextReviewAt,
    forgetCount,
    examMistakePriority,
  };
}

/**
 * 児童向けポジティブ記憶定着ステータス表示メタ情報を返す
 */
export function getRetentionStatusMeta(retention: number): RetentionStatusMeta {
  const clamped = Math.min(100, Math.max(0, Math.round(retention || 0)));
  if (clamped >= 80) {
    return {
      label: '✨ バッチリ定着',
      tone: 'mastered',
      color: 'var(--success, #10b981)',
    };
  }
  if (clamped >= 50) {
    return {
      label: '🌱 そろそろ復習チャンス！',
      tone: 'review',
      color: 'var(--warning, #f59e0b)',
    };
  }
  if (clamped >= 1) {
    return {
      label: '🔋 記憶チャージしよう！',
      tone: 'charge',
      color: '#f97316',
    };
  }
  return {
    label: '🐣 これからチャレンジ',
    tone: 'unseen',
    color: '#94a3b8',
  };
}
