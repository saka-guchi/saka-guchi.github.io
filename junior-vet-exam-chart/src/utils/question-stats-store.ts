import { db } from '../db';
import type { QuestionSourceType, QuestionStat, Subject } from '../types';
import {
  calculateRetention,
  updateQuestionStat,
} from '../domain/forgetting-curve';
import {
  toPastExamQuestionId,
  toRefBookQuestionId,
  parseExamIdToYearAndSubject,
} from '../domain/question-id';
import { EXAM_SLOT_SKILL_MAP } from '../data/exam-slot-skill-map';
import { ALL_CURRICULUM_QUESTIONS } from '../data/curriculum';

export const BACKFILL_FLAG_KEY = 'junior_vet_qstats_backfilled_v1';

// 同期参照（ホーム画面・出題ロジック）向けのインメモリキャッシュ
const statsCache = new Map<string, QuestionStat>();

function dispatchRetentionUpdated(detail: Record<string, unknown> = {}): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('memory-retention-updated', { detail }));
  }
}

export interface RecordQuestionStatInput {
  questionId: string;
  subject: Subject;
  skillIds?: string[];
  sourceType?: QuestionSourceType;
  label?: string;
  isCorrect: boolean;
  directRecall: boolean;
  isExamMode?: boolean;
  nowMs?: number;
}

/**
 * テスト用: インメモリキャッシュを初期化する
 */
export function clearQuestionStatsCacheForTest(): void {
  statsCache.clear();
}

/**
 * 現在のインメモリキャッシュ一覧を取得する
 */
export function getQuestionStatsCache(): QuestionStat[] {
  return Array.from(statsCache.values());
}

/**
 * 現在のインメモリキャッシュをマップ形式で取得する
 */
export function getQuestionStatsMapCache(): Record<string, QuestionStat> {
  const map: Record<string, QuestionStat> = {};
  for (const [k, v] of statsCache.entries()) {
    map[k] = v;
  }
  return map;
}

/**
 * IndexedDB から全 QuestionStat を読み込み、インメモリキャッシュを最新化する
 */
export async function refreshQuestionStatsCache(): Promise<QuestionStat[]> {
  try {
    const all = await db.questionStats.toArray();
    statsCache.clear();
    for (const s of all) {
      statsCache.set(s.questionId, s);
    }
    dispatchRetentionUpdated({ source: 'cache-refresh', count: all.length });
    return all;
  } catch {
    return getQuestionStatsCache();
  }
}

/**
 * 単一問題の解答結果を記録・更新し、IndexedDB とキャッシュへ反映する
 */
export async function recordQuestionStat(
  input: RecordQuestionStatInput
): Promise<QuestionStat> {
  const existing =
    statsCache.get(input.questionId) ??
    (await db.questionStats.get(input.questionId).catch(() => undefined)) ??
    null;

  const updated = updateQuestionStat(existing, {
    questionId: input.questionId,
    subject: input.subject,
    skillIds: input.skillIds ?? [],
    sourceType: input.sourceType ?? 'curriculum',
    label: input.label,
    isCorrect: input.isCorrect,
    directRecall: input.directRecall,
    isExamMode: input.isExamMode,
    nowMs: input.nowMs,
  });

  statsCache.set(updated.questionId, updated);
  try {
    await db.questionStats.put(updated);
  } catch {
    // ignore storage errors
  }

  dispatchRetentionUpdated({
    questionId: updated.questionId,
    skillIds: updated.skillIds,
  });
  return updated;
}

/**
 * 獣医師チャレンジ（過去問本番テスト）の採点結果を全スロット分 questionStats へ反映する
 */
export async function recordExamResultStats(params: {
  examId: string;
  timestamp: number;
  questionScores: Record<string, { isCorrect: boolean }>;
}): Promise<void> {
  const { year, subject } = parseExamIdToYearAndSubject(params.examId);
  const toSave: QuestionStat[] = [];

  for (const [slotId, scoreInfo] of Object.entries(params.questionScores || {})) {
    const canonicalId = toPastExamQuestionId(year, subject, slotId);
    const existing =
      statsCache.get(canonicalId) ??
      (await db.questionStats.get(canonicalId).catch(() => undefined)) ??
      null;

    const mappedSkill = EXAM_SLOT_SKILL_MAP[slotId];
    const matchedQuestion = ALL_CURRICULUM_QUESTIONS.find(q => q.id === canonicalId);
    const label = matchedQuestion
      ? `${matchedQuestion.source || ''} ${matchedQuestion.category || ''}`.trim()
      : `${params.examId} ${slotId}`;

    const updated = updateQuestionStat(existing, {
      questionId: canonicalId,
      subject,
      skillIds: mappedSkill ? [mappedSkill] : [],
      sourceType: 'exam_slot',
      label,
      isCorrect: scoreInfo.isCorrect,
      directRecall: scoreInfo.isCorrect, // 本番テストは自力解答のため正解時は直接想起扱い
      isExamMode: true,
      nowMs: params.timestamp,
    });

    statsCache.set(canonicalId, updated);
    toSave.push(updated);
  }

  if (toSave.length > 0) {
    try {
      await db.questionStats.bulkPut(toSave);
    } catch {
      // ignore
    }
    dispatchRetentionUpdated({ source: 'exam', count: toSave.length });
  }
}

/**
 * 知識の処方箋（参考書クイズ・画像マスク暗記）の解答結果を questionStats へ反映する
 */
export async function recordRefBookQuestionStat(params: {
  bookId: string;
  itemId: string;
  subject: Subject;
  label?: string;
  isCorrect: boolean;
  directRecall?: boolean;
  nowMs?: number;
}): Promise<QuestionStat> {
  const canonicalId = toRefBookQuestionId(params.bookId, params.itemId);
  return recordQuestionStat({
    questionId: canonicalId,
    subject: params.subject,
    skillIds: [],
    sourceType: 'refbook',
    label: params.label,
    isCorrect: params.isCorrect,
    directRecall: params.directRecall ?? params.isCorrect,
    isExamMode: false,
    nowMs: params.nowMs,
  });
}

/**
 * 既存の attempts / finalChallengeResults から questionStats を自動構築する（通常時は冪等、forceRebuild指定時は再構築）
 */
export async function backfillQuestionStatsIfNeeded(options?: {
  forceRebuild?: boolean;
}): Promise<number> {
  const forceRebuild = Boolean(options?.forceRebuild);
  try {
    if (
      !forceRebuild &&
      typeof window !== 'undefined' &&
      window.localStorage &&
      localStorage.getItem(BACKFILL_FLAG_KEY) === '1'
    ) {
      await refreshQuestionStatsCache();
      return 0;
    }

    const [attempts, examResults, existingStats] = await Promise.all([
      db.attempts.toArray(),
      db.finalChallengeResults.toArray(),
      db.questionStats.toArray(),
    ]);

    const workMap = new Map<string, QuestionStat>();
    if (forceRebuild) {
      // forceRebuild 時は refbook のみ保持し、curriculum / exam_slot を履歴から完全再構築する
      const nonRefbookIds: string[] = [];
      for (const s of existingStats) {
        if (s.sourceType === 'refbook') {
          workMap.set(s.questionId, s);
        } else {
          nonRefbookIds.push(s.questionId);
        }
      }
      if (nonRefbookIds.length > 0) {
        await db.questionStats.bulkDelete(nonRefbookIds);
      }
    } else {
      for (const s of existingStats) {
        workMap.set(s.questionId, s);
      }
      // 既に統計が存在する場合は二重計上を防ぐため既存優先でキャッシュ同期のみ
      if (existingStats.length > 0) {
        if (typeof window !== 'undefined' && window.localStorage) {
          localStorage.setItem(BACKFILL_FLAG_KEY, '1');
        }
        statsCache.clear();
        for (const s of existingStats) {
          statsCache.set(s.questionId, s);
        }
        return 0;
      }
    }

    type ReplayEvent =
      | { kind: 'attempt'; timestamp: number; data: (typeof attempts)[number] }
      | { kind: 'exam'; timestamp: number; data: (typeof examResults)[number] };

    const timeline: ReplayEvent[] = [
      ...attempts.map(a => ({ kind: 'attempt' as const, timestamp: a.timestamp || 0, data: a })),
      ...examResults.map(e => ({ kind: 'exam' as const, timestamp: e.timestamp || 0, data: e })),
    ].sort((a, b) => a.timestamp - b.timestamp);

    const questionMetaMap = new Map(ALL_CURRICULUM_QUESTIONS.map(q => [q.id, q]));

    for (const ev of timeline) {
      if (ev.kind === 'attempt') {
        const a = ev.data;
        if (!a.questionId) continue;
        const meta = questionMetaMap.get(a.questionId);
        const subject: Subject = meta?.subject ?? 'rika';
        const skillIds = Array.from(
          new Set([...(a.skillIds || []), ...(meta?.skillId ? [meta.skillId] : [])])
        );
        const prev = workMap.get(a.questionId) ?? null;
        const next = updateQuestionStat(prev, {
          questionId: a.questionId,
          subject,
          skillIds,
          sourceType: a.questionId.startsWith('past-exam-') ? 'exam_slot' : 'curriculum',
          label: meta?.source || meta?.skillTitle,
          isCorrect: Boolean(a.isCorrect),
          directRecall: !a.choicesRevealed,
          isExamMode: false,
          nowMs: a.timestamp || Date.now(),
        });
        workMap.set(a.questionId, next);
      } else {
        const e = ev.data;
        const { year, subject } = parseExamIdToYearAndSubject(e.examId);
        for (const [slotId, scoreInfo] of Object.entries(e.questionScores || {})) {
          const canonicalId = toPastExamQuestionId(year, subject, slotId);
          const mappedSkill = EXAM_SLOT_SKILL_MAP[slotId];
          const meta = questionMetaMap.get(canonicalId);
          const prev = workMap.get(canonicalId) ?? null;
          const next = updateQuestionStat(prev, {
            questionId: canonicalId,
            subject,
            skillIds: mappedSkill ? [mappedSkill] : [],
            sourceType: 'exam_slot',
            label: meta ? `${meta.source || ''} ${meta.category || ''}`.trim() : `${e.examId} ${slotId}`,
            isCorrect: Boolean(scoreInfo?.isCorrect),
            directRecall: Boolean(scoreInfo?.isCorrect),
            isExamMode: true,
            nowMs: e.timestamp || Date.now(),
          });
          workMap.set(canonicalId, next);
        }
      }
    }

    const built = Array.from(workMap.values());
    if (built.length > 0) {
      await db.questionStats.bulkPut(built);
    }
    statsCache.clear();
    for (const s of built) {
      statsCache.set(s.questionId, s);
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(BACKFILL_FLAG_KEY, '1');
    }
    dispatchRetentionUpdated({ source: 'backfill', count: built.length });
    return built.length;
  } catch {
    return 0;
  }
}

/**
 * 単元（スキル）に紐づく問題統計の現在の記憶定着率平均（0〜100%）を返す
 * 該当問題が0件の場合は 0 を返す
 */
export function getSkillStatRetention(
  skillId: string,
  nowMs: number = Date.now()
): number {
  let sum = 0;
  let count = 0;
  for (const stat of statsCache.values()) {
    if (stat.skillIds.includes(skillId)) {
      sum += calculateRetention(stat, nowMs);
      count += 1;
    }
  }
  if (count === 0) return 0;
  return Math.round(sum / count);
}

/**
 * 単元（スキル）に紐づく問題統計の最新解答タイムスタンプを返す（未解答は 0）
 */
export function getSkillLatestAttemptAt(skillId: string): number {
  let latest = 0;
  for (const stat of statsCache.values()) {
    if (stat.skillIds.includes(skillId) && stat.lastReviewedAt > latest) {
      latest = stat.lastReviewedAt;
    }
  }
  return latest;
}

export interface DailyQuestionMemoryBreakdown {
  total: number;
  unseen: number;    // 未学習
  mastered: number;  // 記憶度 80%以上（バッチリ）
  review: number;    // 記憶度 50〜79%（そろそろ）
  charge: number;    // 記憶度 0〜49%の既習（要チャージ）
  dueReview: number; // 復習チャンス（過去問本番ミスまたは復習期限到来）
}

/**
 * 診察トレーニング対象問題（ALL_CURRICULUM_QUESTIONS）の未学習・記憶度別問題数および復習チャンス数を返す
 */
export function getDailyQuestionMemoryBreakdown(
  subjects?: Subject[],
  nowMs: number = Date.now()
): DailyQuestionMemoryBreakdown {
  const subjectFilter = subjects && subjects.length > 0 ? new Set<Subject>(subjects) : null;
  let total = 0;
  let unseen = 0;
  let mastered = 0;
  let review = 0;
  let charge = 0;

  for (const q of ALL_CURRICULUM_QUESTIONS) {
    if (subjectFilter && !subjectFilter.has(q.subject)) continue;
    total += 1;
    const stat = statsCache.get(q.id);
    if (!stat || stat.attemptsCount === 0) {
      unseen += 1;
    } else {
      const r = calculateRetention(stat, nowMs);
      if (r >= 80) {
        mastered += 1;
      } else if (r >= 50) {
        review += 1;
      } else {
        charge += 1;
      }
    }
  }

  let dueReview = 0;
  for (const stat of statsCache.values()) {
    if (stat.sourceType === 'refbook') continue;
    if (subjectFilter && !subjectFilter.has(stat.subject)) continue;
    if (stat.examMistakePriority || stat.nextReviewAt <= nowMs) {
      dueReview += 1;
    }
  }

  return { total, unseen, mastered, review, charge, dueReview };
}

/**
 * 復習ベストタイミング（過去問本番ミスまたは復習期限到来済み）の問題件数を返す
 */
export function getDueReviewCount(nowMs: number = Date.now()): number {
  let count = 0;
  for (const stat of statsCache.values()) {
    if (stat.examMistakePriority || stat.nextReviewAt <= nowMs) {
      count += 1;
    }
  }
  return count;
}
