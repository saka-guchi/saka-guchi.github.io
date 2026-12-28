import type { SampleQuestion } from '../data/sample-data';
import type { DailyQuestionReason, QuestionStat } from '../types';
import { calculateRetention } from './forgetting-curve';
import { selectBalancedDailyExamQuestions, shuffleArray } from '../data/past-exam-questions';

export interface SmartDailySelectParams {
  pool: SampleQuestion[];
  statsMap: Record<string, QuestionStat>;
  targetCount: number;
  nowMs?: number;
}

export interface SmartDailySelectResult {
  questions: SampleQuestion[];
  reasons: Record<string, DailyQuestionReason>;
}

/**
 * 忘却曲線・過去問本番ミス・直近誤答・年度バランスを統合した「診察トレーニング」優先出題エンジン
 *
 * 配分（10問基準、targetCount に応じて比率スケール）:
 * 1. 枠1 (最大40%): 過去問本番ミス (examMistakePriority) 最優先 → 復習期限到来済み (nextReviewAt <= now) を定着率低い順
 * 2. 枠2 (最大20%): 枠1以外の直近誤答 (recentResults末尾がfalse) を新しい順
 * 3. 枠3 (残り): 未学習問題を優先しつつ年度バランス抽出。不足分は既習問題から定着率低い順で補完
 */
export function selectSmartDailyQuestions(
  params: SmartDailySelectParams
): SmartDailySelectResult {
  const { pool, statsMap, targetCount, nowMs = Date.now() } = params;
  if (!pool || pool.length === 0 || targetCount <= 0) {
    return { questions: [], reasons: {} };
  }

  const effectiveTarget = Math.min(targetCount, pool.length);
  const selected: SampleQuestion[] = [];
  const selectedIds = new Set<string>();
  const reasons: Record<string, DailyQuestionReason> = {};

  const maxSlot1 = Math.round(effectiveTarget * 0.4);
  const maxSlot2 = Math.round(effectiveTarget * 0.2);

  // 枠1: 過去問本番ミス & 復習期限到来済み
  const slot1Candidates = pool
    .map(q => ({ q, stat: statsMap[q.id] }))
    .filter(({ stat }) => Boolean(stat && (stat.examMistakePriority || stat.nextReviewAt <= nowMs)))
    .sort((a, b) => {
      const aExam = a.stat!.examMistakePriority ? 1 : 0;
      const bExam = b.stat!.examMistakePriority ? 1 : 0;
      if (aExam !== bExam) return bExam - aExam;
      const aRet = calculateRetention(a.stat, nowMs);
      const bRet = calculateRetention(b.stat, nowMs);
      if (aRet !== bRet) return aRet - bRet;
      return a.stat!.nextReviewAt - b.stat!.nextReviewAt;
    });

  for (const { q, stat } of slot1Candidates) {
    if (selected.length >= maxSlot1) break;
    if (selectedIds.has(q.id)) continue;
    selected.push(q);
    selectedIds.add(q.id);
    reasons[q.id] = stat!.examMistakePriority ? 'exam_revenge' : 'review_due';
  }

  // 枠2: 枠1に含まれない直近誤答リベンジ
  const slot2Candidates = pool
    .filter(q => !selectedIds.has(q.id))
    .map(q => ({ q, stat: statsMap[q.id] }))
    .filter(({ stat }) => {
      if (!stat || stat.recentResults.length === 0) return false;
      return stat.recentResults[stat.recentResults.length - 1] === false;
    })
    .sort((a, b) => b.stat!.lastReviewedAt - a.stat!.lastReviewedAt);

  let slot2Added = 0;
  for (const { q, stat } of slot2Candidates) {
    if (slot2Added >= maxSlot2 || selected.length >= effectiveTarget) break;
    selected.push(q);
    selectedIds.add(q.id);
    reasons[q.id] = stat!.examMistakePriority ? 'exam_revenge' : 'recent_mistake';
    slot2Added += 1;
  }

  // 枠3: 未学習問題を優先しつつ年度バランス抽出
  const remainingNeeded = effectiveTarget - selected.length;
  if (remainingNeeded > 0) {
    const unseenPool = pool.filter(q => !selectedIds.has(q.id) && !statsMap[q.id]);
    if (unseenPool.length > 0) {
      const pickedUnseen = selectBalancedDailyExamQuestions(
        unseenPool,
        Math.min(remainingNeeded, unseenPool.length)
      );
      for (const q of pickedUnseen) {
        if (selected.length >= effectiveTarget) break;
        if (selectedIds.has(q.id)) continue;
        selected.push(q);
        selectedIds.add(q.id);
        reasons[q.id] = 'new_balanced';
      }
    }
  }

  // まだ不足する場合は残りの既習問題から定着率が低い順に補完
  if (selected.length < effectiveTarget) {
    const restLearned = pool
      .filter(q => !selectedIds.has(q.id))
      .sort((a, b) => {
        const aRet = calculateRetention(statsMap[a.id], nowMs);
        const bRet = calculateRetention(statsMap[b.id], nowMs);
        return aRet - bRet;
      });
    for (const q of restLearned) {
      if (selected.length >= effectiveTarget) break;
      selected.push(q);
      selectedIds.add(q.id);
      reasons[q.id] = 'new_balanced';
    }
  }

  // 過去問リベンジがある場合は先頭付近に配置し、残りをシャッフル。
  // 復習問題で正解位置を覚えてしまわないよう、複数選択の選択肢も毎回再シャッフルする。
  const examRevengeList = shuffleArray(selected.filter(q => reasons[q.id] === 'exam_revenge'));
  const otherList = shuffleArray(selected.filter(q => reasons[q.id] !== 'exam_revenge'));
  const ordered = [...examRevengeList, ...otherList].map(q => {
    if (q.choices && q.choices.length >= 2 && q.format !== 'ordering') {
      return { ...q, choices: shuffleArray(q.choices) };
    }
    return q;
  });
  return {
    questions: ordered,
    reasons,
  };
}
