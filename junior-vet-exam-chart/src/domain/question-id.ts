import type { Subject } from '../types';
import { SUPPORTED_EXAM_YEARS, type ExamYear } from '../data/final-challenge-data';

/**
 * 過去問スロットの正規化問題ID（Canonical Question ID）を生成する
 * convertSlotToSampleQuestion と FinalChallengePage で完全に一致させる
 */
export function toPastExamQuestionId(
  year: ExamYear,
  subject: Subject,
  slotId: string
): string {
  return `past-exam-${year}-${subject}-${slotId}`;
}

/**
 * 知識の処方箋（参考書クイズ・画像マスク暗記）の正規化問題IDを生成する
 */
export function toRefBookQuestionId(bookId: string, itemId: string): string {
  return `refbook-${bookId}-${itemId}`;
}

/**
 * FinalChallengeResult.examId から年度（ExamYear）と教科（Subject）を抽出する
 * 例:
 * - 'yasuda-2024-rika' -> { year: 2024, subject: 'rika' }
 * - 'rika' (旧形式) -> { year: 2024, subject: 'rika' }
 * - 'kantogakuin-2026-1a-sansu' -> { year: 'kantogakuin-2026-1a', subject: 'sansu' }
 */
export function parseExamIdToYearAndSubject(examId: string): {
  year: ExamYear;
  subject: Subject;
} {
  const id = examId || '';

  let subject: Subject = 'rika';
  if (id.includes('kokugo')) subject = 'kokugo';
  else if (id.includes('sansu')) subject = 'sansu';
  else if (id.includes('shakai')) subject = 'shakai';
  else if (id.includes('rika')) subject = 'rika';

  // 文字列キー（関東学院など）を最優先で判定
  const strKeys = SUPPORTED_EXAM_YEARS.filter(
    (y): y is Exclude<ExamYear, number> => typeof y === 'string'
  );
  const matchedStr = strKeys.find(k => id.includes(k));
  if (matchedStr) {
    return { year: matchedStr, subject };
  }

  // 数値年度（2022〜2026）を抽出
  const yearMatch = id.match(/\b(202[2-6])\b/) || id.match(/(202[2-6])/);
  if (yearMatch) {
    const numYear = Number(yearMatch[1]) as ExamYear;
    if (SUPPORTED_EXAM_YEARS.includes(numYear)) {
      return { year: numYear, subject };
    }
  }

  // 旧形式（年度表記なし）は 2024 年度へフォールバック
  return { year: 2024, subject };
}
