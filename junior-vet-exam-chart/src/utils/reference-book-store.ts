// 知識の処方箋（名作参考書）の学習進捗・クリア履歴・忘却曲線（SRS）管理
import { REVIEW_INTERVALS_MS } from '../domain/review';

const STORAGE_KEY_PREFIX = 'junior_vet_refbook_';
const SRS_STORAGE_KEY_PREFIX = 'junior_vet_refbook_srs_';
const MASK_SRS_STORAGE_KEY_PREFIX = 'junior_vet_refbook_mask_srs_';

export interface RefBookProgress {
  bookId: string;
  clearedSessionsCount: number;
  masteredIds: string[]; // 正解・バッチリ達成した項目のID
  lastStudiedAt: string | null;
}

export type RefBookSrsRating = 'again' | 'hard' | 'good';

export interface RefBookSrsEntry {
  cardId: string;
  stageIndex: number; // 0〜5（REVIEW_INTERVALS_MSに対応）
  nextReviewAt: number; // Unix timestamp (ms)
  forgetCount: number;
  lastReviewedAt: string; // 日本時間 (Asia/Tokyo)
}

export type RefBookSrsMap = Record<string, RefBookSrsEntry>;

function formatNowJst(nowMs: number = Date.now()): string {
  return new Date(nowMs).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' });
}

export function getRefBookProgress(bookId: string): RefBookProgress {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${bookId}`);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // fallback
  }
  return {
    bookId,
    clearedSessionsCount: 0,
    masteredIds: [],
    lastStudiedAt: null,
  };
}

export function saveRefBookAnswer(
  bookId: string,
  itemId: string,
  isCorrect: boolean,
  nowMs: number = Date.now()
): RefBookProgress {
  const current = getRefBookProgress(bookId);
  current.lastStudiedAt = formatNowJst(nowMs);

  if (isCorrect && !current.masteredIds.includes(itemId)) {
    current.masteredIds.push(itemId);
  }

  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${bookId}`, JSON.stringify(current));
  } catch {
    // ignore
  }
  return current;
}

export function recordRefBookSessionClear(
  bookId: string,
  nowMs: number = Date.now()
): RefBookProgress {
  const current = getRefBookProgress(bookId);
  current.clearedSessionsCount += 1;
  current.lastStudiedAt = formatNowJst(nowMs);

  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${bookId}`, JSON.stringify(current));
  } catch {
    // ignore
  }
  return current;
}

/**
 * 忘却曲線（SRS）スケジュールマップを取得する
 */
export function getRefBookSrsMap(bookId: string): RefBookSrsMap {
  try {
    const raw = localStorage.getItem(`${SRS_STORAGE_KEY_PREFIX}${bookId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as RefBookSrsMap;
      }
    }
  } catch {
    // fallback
  }
  return {};
}

/**
 * 忘却曲線に基づきカードの次回復習日時を更新・保存する
 * - again（まだあやしい）: stageIndex = 0（10分後）、forgetCount + 1
 * - hard（少し迷った）: stageIndex 維持
 * - good（バッチリ！）: stageIndex + 1（最大5=35日後）、masteredIds に追加
 * - forgetCount >= 2 の場合は復習間隔を 0.7倍に短縮
 */
export function recordRefBookSrsReview(
  bookId: string,
  cardId: string,
  rating: RefBookSrsRating,
  nowMs: number = Date.now()
): RefBookSrsEntry {
  const map = getRefBookSrsMap(bookId);
  const prev = map[cardId];

  let stageIndex = prev ? prev.stageIndex : 0;
  let forgetCount = prev ? prev.forgetCount : 0;

  if (rating === 'again') {
    stageIndex = 0;
    forgetCount += 1;
  } else if (rating === 'good') {
    stageIndex = prev
      ? Math.min(stageIndex + 1, REVIEW_INTERVALS_MS.length - 1)
      : 1; // 初回バッチリは1日後（stageIndex=1）へ
  }
  // rating === 'hard' は現在の stageIndex を維持（初回なら 0 = 10分後）

  let intervalMs = REVIEW_INTERVALS_MS[stageIndex];
  if (forgetCount >= 2) {
    intervalMs = Math.round(intervalMs * 0.7);
  }

  const entry: RefBookSrsEntry = {
    cardId,
    stageIndex,
    nextReviewAt: nowMs + intervalMs,
    forgetCount,
    lastReviewedAt: formatNowJst(nowMs),
  };

  map[cardId] = entry;
  try {
    localStorage.setItem(`${SRS_STORAGE_KEY_PREFIX}${bookId}`, JSON.stringify(map));
  } catch {
    // ignore
  }

  saveRefBookAnswer(bookId, cardId, rating === 'good', nowMs);
  return entry;
}

/**
 * 復習期限が来ているカード枚数を取得する
 * cardIds 省略時は SRS マップ内の学習済みエントリから直接集計（巨大な参考書JSONをロードせずに算出可能）
 */
export function getRefBookDueCount(
  bookId: string,
  cardIds?: string[],
  nowMs: number = Date.now()
): number {
  const map = getRefBookSrsMap(bookId);
  let count = 0;
  if (Array.isArray(cardIds)) {
    for (const id of cardIds) {
      const entry = map[id];
      if (entry && entry.nextReviewAt <= nowMs) {
        count += 1;
      }
    }
    return count;
  }
  for (const entry of Object.values(map)) {
    if (entry && entry.nextReviewAt <= nowMs) {
      count += 1;
    }
  }
  return count;
}

/**
 * 配列を Fisher-Yates 法でシャッフルする
 */
function shuffleArray<T>(items: T[], randomFn: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 忘却曲線に基づいてセッション用のカードを優先抽出する
 * 優先順位:
 * 1. 復習期限到来済み（ランダムシャッフルで偏り防止）
 * 2. 未学習カード（ランダムシャッフルで毎回新鮮な単元・問題を出題）
 * 3. 既習カード（nextReviewAt が近い順、同率ランダム）
 */
export function pickRefBookSessionCards<T extends { id: string; stars?: number }>(
  bookId: string,
  allCards: T[],
  count: number = 5,
  nowMs: number = Date.now(),
  randomFn: () => number = Math.random
): T[] {
  const map = getRefBookSrsMap(bookId);

  const due: T[] = [];
  const unseen: T[] = [];
  const scheduled: { card: T; nextReviewAt: number }[] = [];

  allCards.forEach(card => {
    const entry = map[card.id];
    if (!entry) {
      unseen.push(card);
    } else if (entry.nextReviewAt <= nowMs) {
      due.push(card);
    } else {
      scheduled.push({ card, nextReviewAt: entry.nextReviewAt });
    }
  });

  const shuffledDue = shuffleArray(due, randomFn);
  const shuffledUnseen = shuffleArray(unseen, randomFn);
  scheduled.sort((a, b) => a.nextReviewAt - b.nextReviewAt);

  const ordered = [
    ...shuffledDue,
    ...shuffledUnseen,
    ...scheduled.map(x => x.card),
  ];

  return ordered.slice(0, Math.min(count, ordered.length));
}

/**
 * ステージ番号から人間向けの次回復習目安ラベルを返す
 */
export function getSrsStageLabel(stageIndex: number): string {
  const labels = ['10分後', '1日後', '3日後', '7日後', '16日後', '35日後'];
  return labels[Math.min(Math.max(stageIndex, 0), labels.length - 1)];
}

// ============================================================
// マスク（ふせん）単位の忘却曲線（SRS）管理
// ============================================================

export type MaskLearningStatus = 'unseen' | 'review' | 'mastered';
export type MaskReviewResult = 'good' | 'again';

export interface RefBookMaskSrsEntry {
  maskId: string;
  stageIndex: number; // 0〜5（REVIEW_INTERVALS_MS に対応）
  nextReviewAt: number; // Unix timestamp (ms)
  forgetCount: number;
  lastResult: MaskReviewResult;
  lastReviewedAt: string; // 日本時間 (Asia/Tokyo)
}

// Record<cardId, Record<maskId, RefBookMaskSrsEntry>>
export type RefBookMaskSrsMap = Record<string, Record<string, RefBookMaskSrsEntry>>;

/**
 * 参考書全体のマスク単位SRSマップを取得する
 */
export function getRefBookMaskSrsMap(bookId: string): RefBookMaskSrsMap {
  try {
    const raw = localStorage.getItem(`${MASK_SRS_STORAGE_KEY_PREFIX}${bookId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as RefBookMaskSrsMap;
      }
    }
  } catch {
    // 破損JSON等の場合は安全に空マップへフォールバック
  }
  return {};
}

/**
 * 特定カードのマスク単位SRSマップを取得する
 */
export function getCardMaskSrsMap(
  bookId: string,
  cardId: string
): Record<string, RefBookMaskSrsEntry> {
  const bookMap = getRefBookMaskSrsMap(bookId);
  const cardMap = bookMap[cardId];
  if (cardMap && typeof cardMap === 'object' && !Array.isArray(cardMap)) {
    return cardMap;
  }
  return {};
}

/**
 * マスクの現在時点における表示・学習ステータスを判定する
 * - エントリなし: 'unseen'（赤ふせん）
 * - lastResult === 'good' かつ復習期限前: 'mastered'（オープン＋緑枠）
 * - lastResult === 'again' または復習期限到来済み: 'review'（黄色ふせん）
 */
export function getMaskLearningStatus(
  entry: RefBookMaskSrsEntry | undefined,
  nowMs: number = Date.now()
): MaskLearningStatus {
  if (!entry) return 'unseen';
  if (entry.lastResult === 'good' && entry.nextReviewAt > nowMs) {
    return 'mastered';
  }
  return 'review';
}

/**
 * 今回操作したマスクの結果だけをバッチ更新して保存する
 * results に含まれない未操作マスクは既存エントリを維持する
 */
export function recordRefBookMaskSrsBatch(
  bookId: string,
  cardId: string,
  results: Record<string, MaskReviewResult>,
  nowMs: number = Date.now()
): Record<string, RefBookMaskSrsEntry> {
  const bookMap = getRefBookMaskSrsMap(bookId);
  const existingCardMap = bookMap[cardId];
  const cardMap: Record<string, RefBookMaskSrsEntry> =
    existingCardMap && typeof existingCardMap === 'object' && !Array.isArray(existingCardMap)
      ? { ...existingCardMap }
      : {};
  const reviewedAt = formatNowJst(nowMs);

  for (const [maskId, result] of Object.entries(results)) {
    const prev = cardMap[maskId];

    // すでに記憶中（期限到来前の good）を再度 good 確定した場合はフライング昇格せず現状維持
    if (result === 'good' && prev && prev.lastResult === 'good' && prev.nextReviewAt > nowMs) {
      continue;
    }

    let stageIndex = prev ? prev.stageIndex : 0;
    let forgetCount = prev ? prev.forgetCount : 0;

    if (result === 'again') {
      stageIndex = 0;
      forgetCount += 1;
    } else {
      // good: 期限到来後の再正解なら段階昇格、未学習または前回 again なら 1日後(stageIndex=1)
      stageIndex =
        prev && prev.lastResult === 'good'
          ? Math.min(stageIndex + 1, REVIEW_INTERVALS_MS.length - 1)
          : 1;
    }

    let intervalMs = REVIEW_INTERVALS_MS[stageIndex];
    if (forgetCount >= 2) {
      intervalMs = Math.round(intervalMs * 0.7);
    }

    cardMap[maskId] = {
      maskId,
      stageIndex,
      nextReviewAt: nowMs + intervalMs,
      forgetCount,
      lastResult: result,
      lastReviewedAt: reviewedAt,
    };
  }

  bookMap[cardId] = cardMap;
  try {
    localStorage.setItem(`${MASK_SRS_STORAGE_KEY_PREFIX}${bookId}`, JSON.stringify(bookMap));
  } catch {
    // ignore
  }
  return cardMap;
}

/**
 * マスクの学習結果を保存し、カード全体の合否・次回復習日時を自動評価して記録する
 * - 全マスクが mastered（記憶中）ならカード評価は 'good'
 * - 1件でも unseen または review（未オープン／不安）が残っている場合は 'again'（不正解）
 */
export function recordRefBookCardAutoReview(
  bookId: string,
  cardId: string,
  allMaskIds: string[],
  results: Record<string, MaskReviewResult>,
  nowMs: number = Date.now()
): {
  cardRating: RefBookSrsRating;
  cardEntry: RefBookSrsEntry;
  maskMap: Record<string, RefBookMaskSrsEntry>;
} {
  const prevMaskMap = getCardMaskSrsMap(bookId, cardId);
  const maskMap = recordRefBookMaskSrsBatch(bookId, cardId, results, nowMs);

  const allMastered =
    allMaskIds.length > 0 &&
    allMaskIds.every(maskId => getMaskLearningStatus(maskMap[maskId], nowMs) === 'mastered');

  const cardRating: RefBookSrsRating = allMastered ? 'good' : 'again';

  // すでに期限前で mastered 済みのカードへ戻って未変更（または昇格なし）で再確定した場合は stageIndex を水増ししない
  const prevCardEntry = getRefBookSrsMap(bookId)[cardId];
  const anyMaskUpdated = Object.keys(results).some(maskId => {
    const before = prevMaskMap[maskId];
    const after = maskMap[maskId];
    return !before || !after || before.nextReviewAt !== after.nextReviewAt || before.stageIndex !== after.stageIndex;
  });

  if (allMastered && prevCardEntry && prevCardEntry.nextReviewAt > nowMs && !anyMaskUpdated) {
    return { cardRating, cardEntry: prevCardEntry, maskMap };
  }

  const cardEntry = recordRefBookSrsReview(bookId, cardId, cardRating, nowMs);

  // 全マスク mastered の場合、カード内マスクの最短復習期限よりカードの次回復習が遅れないよう揃える
  if (allMastered) {
    let earliestMaskReview = Infinity;
    for (const maskId of allMaskIds) {
      const m = maskMap[maskId];
      if (m && m.nextReviewAt < earliestMaskReview) {
        earliestMaskReview = m.nextReviewAt;
      }
    }
    if (earliestMaskReview < cardEntry.nextReviewAt) {
      cardEntry.nextReviewAt = earliestMaskReview;
      const srsMap = getRefBookSrsMap(bookId);
      srsMap[cardId] = cardEntry;
      try {
        localStorage.setItem(`${SRS_STORAGE_KEY_PREFIX}${bookId}`, JSON.stringify(srsMap));
      } catch {
        // ignore
      }
    }
  }

  return { cardRating, cardEntry, maskMap };
}
