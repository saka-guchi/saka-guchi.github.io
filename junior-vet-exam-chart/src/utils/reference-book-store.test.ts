import { describe, it, expect, beforeEach } from 'vitest';
import {
  getRefBookProgress,
  getRefBookSrsMap,
  recordRefBookSrsReview,
  pickRefBookSessionCards,
  getRefBookDueCount,
  getSrsStageLabel,
  getRefBookMaskSrsMap,
  getCardMaskSrsMap,
  getMaskLearningStatus,
  recordRefBookMaskSrsBatch,
  recordRefBookCardAutoReview,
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

  it('pickRefBookSessionCards は 復習期限到来 → 未学習（ランダム） → 既習 の順で抽出する', () => {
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

    // 乱数シードを変えると未学習部分の並び順がランダムに変わることを確認
    const pickedA = pickRefBookSessionCards(BOOK_ID, cards, 5, checkNow, () => 0.0);
    const pickedB = pickRefBookSessionCards(BOOK_ID, cards, 5, checkNow, () => 0.99);

    // 1番目は必ず期限到来の c1、最後は必ず既習の c4
    expect(pickedA[0].id).toBe('c1');
    expect(pickedA[4].id).toBe('c4');
    expect(pickedB[0].id).toBe('c1');
    expect(pickedB[4].id).toBe('c4');
    // 未学習3枚はランダムに並び替わる
    expect(new Set(pickedA.slice(1, 4).map(c => c.id))).toEqual(new Set(['c2', 'c3', 'c5']));
    expect(pickedA.slice(1, 4).map(c => c.id)).not.toEqual(pickedB.slice(1, 4).map(c => c.id));
  });

  it('localStorage のキーがバックアップ対象の junior_vet_ プレフィックスで保存される', () => {
    recordRefBookSrsReview(BOOK_ID, 'pk-01-01-L', 'good', BASE_TIME);
    expect(localStorage.getItem(`junior_vet_refbook_srs_${BOOK_ID}`)).not.toBeNull();
    expect(Object.keys(getRefBookSrsMap(BOOK_ID))).toEqual(['pk-01-01-L']);
    expect(getSrsStageLabel(0)).toBe('10分後');
    expect(getSrsStageLabel(5)).toBe('35日後');
  });
});

describe('reference-book-store マスク単位SRS管理と自動カード評価', () => {
  const BOOK_ID = 'pokederu-shakai-seiji';
  const CARD_ID = 'pk-01-01-L';
  const BASE_TIME = 1_700_000_000_000;

  beforeEach(() => {
    localStorage.clear();
  });

  it('getMaskLearningStatus は 未学習・記憶中・期限到来・不安 を正しく判定する', () => {
    expect(getMaskLearningStatus(undefined, BASE_TIME)).toBe('unseen');

    expect(
      getMaskLearningStatus(
        {
          maskId: 'm1',
          stageIndex: 1,
          nextReviewAt: BASE_TIME + REVIEW_INTERVALS_MS[1],
          forgetCount: 0,
          lastResult: 'good',
          lastReviewedAt: '2026/12/28 23:00:00',
        },
        BASE_TIME
      )
    ).toBe('mastered');

    // 期限到来ちょうど (nextReviewAt <= nowMs) は review（黄色ふせん再出現）
    expect(
      getMaskLearningStatus(
        {
          maskId: 'm1',
          stageIndex: 1,
          nextReviewAt: BASE_TIME,
          forgetCount: 0,
          lastResult: 'good',
          lastReviewedAt: '2026/12/27 23:00:00',
        },
        BASE_TIME
      )
    ).toBe('review');

    // lastResult が again の場合は期限前でも review
    expect(
      getMaskLearningStatus(
        {
          maskId: 'm2',
          stageIndex: 0,
          nextReviewAt: BASE_TIME + REVIEW_INTERVALS_MS[0],
          forgetCount: 1,
          lastResult: 'again',
          lastReviewedAt: '2026/12/28 23:00:00',
        },
        BASE_TIME
      )
    ).toBe('review');
  });

  it('recordRefBookMaskSrsBatch は操作したマスクのみ更新し、未操作マスクは上書きしない', () => {
    const first = recordRefBookMaskSrsBatch(
      BOOK_ID,
      CARD_ID,
      { m1: 'good', m2: 'again' },
      BASE_TIME
    );

    expect(first.m1.stageIndex).toBe(1);
    expect(first.m1.lastResult).toBe('good');
    expect(first.m1.nextReviewAt).toBe(BASE_TIME + REVIEW_INTERVALS_MS[1]);
    expect(first.m2.stageIndex).toBe(0);
    expect(first.m2.lastResult).toBe('again');
    expect(first.m2.forgetCount).toBe(1);
    expect(first.m3).toBeUndefined();

    // 2回目: m2 だけ again（2回目で0.7倍短縮）、m1 は未操作なので維持される
    const second = recordRefBookMaskSrsBatch(
      BOOK_ID,
      CARD_ID,
      { m2: 'again' },
      BASE_TIME + 1000
    );
    expect(second.m1).toEqual(first.m1);
    expect(second.m2.forgetCount).toBe(2);
    expect(second.m2.nextReviewAt).toBe(BASE_TIME + 1000 + Math.round(REVIEW_INTERVALS_MS[0] * 0.7));

    // 期限到来後に m1 を再正解すると stageIndex=2（3日後）へ昇格
    const dueTime = first.m1.nextReviewAt + 1000;
    expect(getMaskLearningStatus(getCardMaskSrsMap(BOOK_ID, CARD_ID).m1, dueTime)).toBe('review');
    const third = recordRefBookMaskSrsBatch(BOOK_ID, CARD_ID, { m1: 'good' }, dueTime);
    expect(third.m1.stageIndex).toBe(2);
    expect(third.m1.nextReviewAt).toBe(dueTime + REVIEW_INTERVALS_MS[2]);

    // バックアップ対象の junior_vet_refbook_mask_srs_ キーで保存される
    expect(localStorage.getItem(`junior_vet_refbook_mask_srs_${BOOK_ID}`)).not.toBeNull();
  });

  it('localStorage に破損した JSON が入っていてもクラッシュせず空マップを返す', () => {
    localStorage.setItem(`junior_vet_refbook_mask_srs_${BOOK_ID}`, '{broken-json');
    expect(getRefBookMaskSrsMap(BOOK_ID)).toEqual({});
    expect(getCardMaskSrsMap(BOOK_ID, CARD_ID)).toEqual({});
  });

  it('recordRefBookCardAutoReview は全マスク mastered で good、未オープンや again 残存で again になる', () => {
    // 1回目: m1 だけ good、m2 が未学習（残存）→ カード全体は again（不正解）
    const partial = recordRefBookCardAutoReview(
      BOOK_ID,
      CARD_ID,
      ['m1', 'm2'],
      { m1: 'good' },
      BASE_TIME
    );
    expect(partial.cardRating).toBe('again');
    expect(partial.maskMap.m1.lastResult).toBe('good');
    expect(partial.maskMap.m2).toBeUndefined();

    // 2回目: 1時間後に m2 も good → m1(残り23時間) も mastered なのでカード全体は good
    // さらにカード次回復習日時はカード内マスクの最短 nextReviewAt（m1 の期限）に揃う
    const later = BASE_TIME + 60 * 60 * 1000;
    const allGood = recordRefBookCardAutoReview(
      BOOK_ID,
      CARD_ID,
      ['m1', 'm2'],
      { m2: 'good' },
      later
    );
    expect(allGood.cardRating).toBe('good');
    expect(allGood.cardEntry.nextReviewAt).toBe(partial.maskMap.m1.nextReviewAt);
    expect(getRefBookSrsMap(BOOK_ID)[CARD_ID].nextReviewAt).toBe(partial.maskMap.m1.nextReviewAt);
  });

  it('期限到来前の mastered マスクを再 good 確定しても stageIndex と nextReviewAt がフライング昇格しない', () => {
    const first = recordRefBookMaskSrsBatch(BOOK_ID, CARD_ID, { m1: 'good' }, BASE_TIME);
    expect(first.m1.stageIndex).toBe(1);

    // 10秒後に確認のつもりで再度 good を押しても stageIndex=1 と nextReviewAt を維持
    const reconfirmed = recordRefBookMaskSrsBatch(BOOK_ID, CARD_ID, { m1: 'good' }, BASE_TIME + 10_000);
    expect(reconfirmed.m1.stageIndex).toBe(1);
    expect(reconfirmed.m1.nextReviewAt).toBe(first.m1.nextReviewAt);
  });

  it('全マスク mastered 済みのカードを未変更で再確定してもカード stageIndex が水増しされない', () => {
    const first = recordRefBookCardAutoReview(
      BOOK_ID,
      CARD_ID,
      ['m1', 'm2'],
      { m1: 'good', m2: 'good' },
      BASE_TIME
    );
    expect(first.cardRating).toBe('good');
    expect(first.cardEntry.stageIndex).toBe(1);

    // 1分後に「前のカードへ」戻って何も操作せず再確定しても stageIndex=1 のまま
    const second = recordRefBookCardAutoReview(
      BOOK_ID,
      CARD_ID,
      ['m1', 'm2'],
      {},
      BASE_TIME + 60_000
    );
    expect(second.cardRating).toBe('good');
    expect(second.cardEntry.stageIndex).toBe(1);
    expect(second.cardEntry.nextReviewAt).toBe(first.cardEntry.nextReviewAt);
  });
});
