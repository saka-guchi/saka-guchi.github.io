import { describe, it, expect, beforeEach } from 'vitest';
import {
  getRefBookProgress,
  getRefBookSrsMap,
  recordRefBookSrsReview,
  pickRefBookSessionCards,
  getRefBookDueCount,
  getSrsStageLabel,
} from './reference-book-store';
import { REVIEW_INTERVALS_MS } from '../domain/review';

describe('reference-book-store 忘却曲線（SRS）管理', () => {
  const BOOK_ID = 'pokederu-shakai-seiji';
  const BASE_TIME = 1_700_000_000_000;

  beforeEach(() => {
    localStorage.clear();
  });

  it('初回 good で stageIndex=1（1日後）へ昇格し masteredIds に追加される', () => {
    const entry = recordRefBookSrsReview(BOOK_ID, 'pk-01-01-L', 'good', BASE_TIME);
    expect(entry.stageIndex).toBe(1);
    expect(entry.forgetCount).toBe(0);
    expect(entry.nextReviewAt).toBe(BASE_TIME + REVIEW_INTERVALS_MS[1]);

    const progress = getRefBookProgress(BOOK_ID);
    expect(progress.masteredIds).toContain('pk-01-01-L');
  });

  it('again が2回以上重なると stageIndex=0 にリセットされ間隔が0.7倍に短縮される', () => {
    recordRefBookSrsReview(BOOK_ID, 'pk-01-01-L', 'again', BASE_TIME);
    const second = recordRefBookSrsReview(BOOK_ID, 'pk-01-01-L', 'again', BASE_TIME + 1000);
    expect(second.stageIndex).toBe(0);
    expect(second.forgetCount).toBe(2);
    expect(second.nextReviewAt).toBe(BASE_TIME + 1000 + Math.round(REVIEW_INTERVALS_MS[0] * 0.7));
  });

  it('hard は現在の stageIndex を維持する', () => {
    recordRefBookSrsReview(BOOK_ID, 'pk-01-01-L', 'good', BASE_TIME); // stage 1
    const hardEntry = recordRefBookSrsReview(BOOK_ID, 'pk-01-01-L', 'hard', BASE_TIME + 5000);
    expect(hardEntry.stageIndex).toBe(1);
    expect(hardEntry.nextReviewAt).toBe(BASE_TIME + 5000 + REVIEW_INTERVALS_MS[1]);
  });

  it('pickRefBookSessionCards は 復習期限到来 → 未学習（stars降順） → 既習 の順で抽出する', () => {
    const cards = [
      { id: 'c1', stars: 1 },
      { id: 'c2', stars: 3 },
      { id: 'c3', stars: 2 },
      { id: 'c4', stars: 3 },
      { id: 'c5', stars: 1 },
    ];

    // c1 は10分後が期限到来済み
    recordRefBookSrsReview(BOOK_ID, 'c1', 'again', BASE_TIME);
    // c4 はまだ期限前（1日後）
    recordRefBookSrsReview(BOOK_ID, 'c4', 'good', BASE_TIME);

    const checkNow = BASE_TIME + REVIEW_INTERVALS_MS[0] + 1000;
    expect(getRefBookDueCount(BOOK_ID, cards.map(c => c.id), checkNow)).toBe(1);

    const picked = pickRefBookSessionCards(BOOK_ID, cards, 5, checkNow);
    // 1番目: 期限到来の c1
    // 2番目: 未学習 stars=3 の c2
    // 3番目: 未学習 stars=2 の c3
    // 4番目: 未学習 stars=1 の c5
    // 5番目: 既習（期限前）の c4
    expect(picked.map(c => c.id)).toEqual(['c1', 'c2', 'c3', 'c5', 'c4']);
  });

  it('localStorage のキーがバックアップ対象の junior_vet_ プレフィックスで保存される', () => {
    recordRefBookSrsReview(BOOK_ID, 'pk-01-01-L', 'good', BASE_TIME);
    expect(localStorage.getItem(`junior_vet_refbook_srs_${BOOK_ID}`)).not.toBeNull();
    expect(Object.keys(getRefBookSrsMap(BOOK_ID))).toEqual(['pk-01-01-L']);
    expect(getSrsStageLabel(0)).toBe('10分後');
    expect(getSrsStageLabel(5)).toBe('35日後');
  });
});
