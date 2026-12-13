import type { Subject } from '../types';
import type { SampleQuestion, OriginalScanRef } from '../data/sample-data';

export interface ScanPageInfo {
  totalProblemPages: number;
  totalAnswerPages: number;
}

// 各年度・回次・教科ごとの問題および解答原本の総ページ数テーブル（実体WebP画像数と100%同期）
export const SCAN_PAGE_COUNTS: Record<string | number, Partial<Record<Subject, ScanPageInfo>>> = {
  2022: {
    rika: { totalProblemPages: 4, totalAnswerPages: 2 },
    sansu: { totalProblemPages: 2, totalAnswerPages: 3 },
    shakai: { totalProblemPages: 10, totalAnswerPages: 3 },
    kokugo: { totalProblemPages: 14, totalAnswerPages: 3 },
  },
  2023: {
    rika: { totalProblemPages: 5, totalAnswerPages: 1 },
    sansu: { totalProblemPages: 8, totalAnswerPages: 1 },
    shakai: { totalProblemPages: 10, totalAnswerPages: 1 },
    kokugo: { totalProblemPages: 0, totalAnswerPages: 0 },
  },
  2024: {
    rika: { totalProblemPages: 5, totalAnswerPages: 2 },
    sansu: { totalProblemPages: 4, totalAnswerPages: 3 },
    shakai: { totalProblemPages: 7, totalAnswerPages: 3 },
    kokugo: { totalProblemPages: 13, totalAnswerPages: 2 },
  },
  2025: {
    rika: { totalProblemPages: 7, totalAnswerPages: 2 },
    sansu: { totalProblemPages: 4, totalAnswerPages: 3 },
    shakai: { totalProblemPages: 9, totalAnswerPages: 3 },
    kokugo: { totalProblemPages: 11, totalAnswerPages: 3 },
  },
  2026: {
    rika: { totalProblemPages: 6, totalAnswerPages: 2 },
    sansu: { totalProblemPages: 5, totalAnswerPages: 4 },
    shakai: { totalProblemPages: 10, totalAnswerPages: 3 },
    kokugo: { totalProblemPages: 13, totalAnswerPages: 4 },
  },
  'kantogakuin-2026-1a': {
    sansu: { totalProblemPages: 3, totalAnswerPages: 4 },
    shakai: { totalProblemPages: 9, totalAnswerPages: 4 },
    rika: { totalProblemPages: 8, totalAnswerPages: 3 },
    kokugo: { totalProblemPages: 8, totalAnswerPages: 3 },
  },
  'kantogakuin-2026-1b': {
    sansu: { totalProblemPages: 2, totalAnswerPages: 4 },
    kokugo: { totalProblemPages: 9, totalAnswerPages: 3 },
  },
  'kantogakuin-2026-1c': {
    sansu: { totalProblemPages: 4, totalAnswerPages: 1 },
    shakai: { totalProblemPages: 15, totalAnswerPages: 1 },
    rika: { totalProblemPages: 8, totalAnswerPages: 1 },
    kokugo: { totalProblemPages: 16, totalAnswerPages: 1 },
  },
  'kantogakuin-2025-1a': {
    sansu: { totalProblemPages: 3, totalAnswerPages: 3 },
    shakai: { totalProblemPages: 7, totalAnswerPages: 3 },
    rika: { totalProblemPages: 7, totalAnswerPages: 3 },
    kokugo: { totalProblemPages: 9, totalAnswerPages: 3 },
  },
  'kantogakuin-2025-1b': {
    sansu: { totalProblemPages: 3, totalAnswerPages: 3 },
    kokugo: { totalProblemPages: 9, totalAnswerPages: 3 },
  },
  'kantogakuin-2025-1c': {
    sansu: { totalProblemPages: 3, totalAnswerPages: 1 },
    shakai: { totalProblemPages: 14, totalAnswerPages: 1 },
    rika: { totalProblemPages: 11, totalAnswerPages: 1 },
    kokugo: { totalProblemPages: 13, totalAnswerPages: 1 },
  },
  'kantogakuin-2024-1a': {
    sansu: { totalProblemPages: 2, totalAnswerPages: 2 },
    shakai: { totalProblemPages: 7, totalAnswerPages: 4 },
    rika: { totalProblemPages: 7, totalAnswerPages: 3 },
    kokugo: { totalProblemPages: 7, totalAnswerPages: 3 },
  },
  'kantogakuin-2024-1b': {
    sansu: { totalProblemPages: 2, totalAnswerPages: 2 },
    kokugo: { totalProblemPages: 7, totalAnswerPages: 2 },
  },
  'kantogakuin-2024-1c': {
    sansu: { totalProblemPages: 3, totalAnswerPages: 1 },
    shakai: { totalProblemPages: 11, totalAnswerPages: 1 },
    rika: { totalProblemPages: 9, totalAnswerPages: 2 },
    kokugo: { totalProblemPages: 11, totalAnswerPages: 1 },
  },
};

/**
 * 原本スキャン画像のURLを安全に解決
 */
export function getExamScanImageUrl(
  type: 'mondai' | 'kaito',
  year: number | string,
  subject: Subject,
  pageNumber: number,
  storedImages?: Record<string, string>
): string {
  const pad = String(pageNumber).padStart(3, '0');
  const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/';

  // 1. 年度付きキー
  const yearKey = `images/pages/${year}/${subject}/${type}_p${pad}.webp`;
  const yearAltKey = `images/pages/${year}/${subject}/${type}_p${pad}.png`;
  if (storedImages?.[yearKey]) return storedImages[yearKey];
  if (storedImages?.[yearAltKey]) return storedImages[yearAltKey];

  // 2. 年度なしキー（旧互換）
  const legacyKey = `images/pages/${subject}/${type}_p${pad}.webp`;
  if (storedImages?.[legacyKey]) return storedImages[legacyKey];

  // 3. public フォールバック
  return `${base}pages/${year}/${subject}/${type}_p${pad}.webp`;
}

/**
 * 原本スキャンの総ページ数を取得
 */
export function getExamScanPageCount(
  type: 'mondai' | 'kaito',
  year: number | string,
  subject: Subject
): number {
  const yearData = SCAN_PAGE_COUNTS[year] || SCAN_PAGE_COUNTS[2024];
  const info = yearData?.[subject] || { totalProblemPages: 7, totalAnswerPages: 2 };
  return type === 'mondai' ? info.totalProblemPages : info.totalAnswerPages;
}

/**
 * 設問データから原本スキャンのメタデータを安全に導出する
 * 過去問だけでなく、各年度準拠の特訓カリキュラム問題からも原本（年度・教科・ページ）を解決可能にする
 */
export function resolveQuestionScanMeta(
  question?: Partial<SampleQuestion> | null
): OriginalScanRef | null {
  if (!question) return null;

  // 1. データ内に直接原本スキャン指定がある場合は最優先
  if (question.originalScan) {
    return question.originalScan;
  }

  const id = question.id || '';

  // 2. 過去問ID形式: past-exam-<examKey>-<subject>-...
  const kantoMatch = id.match(/^past-exam-(kantogakuin-\d{4}-[0-9a-z]+)-(rika|sansu|shakai|kokugo)-(.*)$/);
  if (kantoMatch) {
    return {
      year: kantoMatch[1],
      subject: kantoMatch[2] as Subject,
      pageNumber: 1,
      slotId: kantoMatch[3],
    };
  }

  const match = id.match(/^past-exam-(\d{4})-([a-z]+)-(.*)$/);
  if (match) {
    return {
      year: parseInt(match[1], 10),
      subject: match[2] as Subject,
      pageNumber: 1,
      slotId: match[3],
    };
  }

  // 3. IDまたは教科から準拠年度を導出
  let year = 2024;
  if (id.includes('2026')) year = 2026;
  else if (id.includes('2025')) year = 2025;
  else if (id.includes('2024')) year = 2024;
  else if (id.includes('2023')) year = 2023;
  else if (id.includes('2022')) year = 2022;
  else if (question.subject === 'kokugo' || id.includes('kokugo')) year = 2022;

  const subject: Subject = question.subject || 'sansu';

  return {
    year,
    subject,
    pageNumber: 1,
    slotId: id,
  };
}
