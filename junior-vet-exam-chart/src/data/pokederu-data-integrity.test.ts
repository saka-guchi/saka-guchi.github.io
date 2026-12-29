import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { POKEDERU_SHAKAI_DATA } from './pokederu-shakai-seiji';
import { IMAGE_MASK_BOOKS, IMAGE_MASK_BOOK_IDS } from './refbooks-registry';
import { REFERENCE_BOOKS } from './extra-history-80';

describe('ポケでる・一問一答（全5冊）データ整合性検証', () => {
  const publicDir = path.resolve(__dirname, '../../public');

  it('既存ポケでる社会 政治・国際の全205カードが定義され、重複IDがないこと', () => {
    expect(POKEDERU_SHAKAI_DATA.cards.length).toBe(205);
    const ids = new Set(POKEDERU_SHAKAI_DATA.cards.map(c => c.id));
    expect(ids.size).toBe(POKEDERU_SHAKAI_DATA.cards.length);
  });

  it('全8冊のimage_mask参考書がレジストリに登録され、全カードの画像・guideImagePath・マスクが有効であること', () => {
    expect(IMAGE_MASK_BOOK_IDS).toEqual([
      'pokederu-shakai-seiji',
      'pokederu-shakai-chiri',
      'pokederu-kokugo-kanji',
      'pokederu-sansu-hayawaza',
      'ichimon-itto-shakai',
      'ichimon-itto-rika',
      'ichimon-itto-sansu',
      'ichimon-itto-kokugo',
    ]);

    for (const bookId of IMAGE_MASK_BOOK_IDS) {
      const book = IMAGE_MASK_BOOKS[bookId];
      expect(book, `レジストリに未登録: ${bookId}`).toBeDefined();
      expect(book.cards.length, `カードが空です: ${bookId}`).toBeGreaterThan(0);

      const ids = new Set(book.cards.map(c => c.id));
      expect(ids.size, `重複IDあり: ${bookId}`).toBe(book.cards.length);

      for (const card of book.cards) {
        const absImgPath = path.join(publicDir, card.imagePath.replace(/^\//, ''));
        expect(fs.existsSync(absImgPath), `画像が存在しません: ${card.imagePath}`).toBe(true);

        if (card.guideImagePath) {
          const absGuidePath = path.join(publicDir, card.guideImagePath.replace(/^\//, ''));
          expect(fs.existsSync(absGuidePath), `解法画像が存在しません: ${card.guideImagePath}`).toBe(true);
        }

        expect(card.masks.length, `マスクが空です: ${card.id}`).toBeGreaterThan(0);

        for (const m of card.masks) {
          expect(m.x).toBeGreaterThanOrEqual(0);
          expect(m.y).toBeGreaterThanOrEqual(0);
          expect(m.w).toBeGreaterThan(0);
          expect(m.h).toBeGreaterThan(0);
          expect(m.x + m.w).toBeLessThanOrEqual(100.1);
          expect(m.y + m.h).toBeLessThanOrEqual(100.1);
        }
      }
    }
  });

  it('ポケでる算数 早ワザ解法の全カードに左ページ早ワザ解法画像(guideImagePath)が紐付き、章扉・コラムが混入していないこと', () => {
    const sansu = IMAGE_MASK_BOOKS['pokederu-sansu-hayawaza'];
    expect(sansu.cards.length).toBe(77);
    for (const card of sansu.cards) {
      expect(card.guideImagePath, `guideImagePath未設定: ${card.id}`).toBeTruthy();
      expect(card.title).not.toContain('おもしろ問題');
    }
  });

  it('ポケでる社会 地理に北海道地方(㉑〜㉓)が含まれ、ピンポイント上部見出し帯の誤マスクがないこと', () => {
    const chiri = IMAGE_MASK_BOOKS['pokederu-shakai-chiri'];
    expect(chiri.cards.length).toBe(182);
    const hokkaidoCards = chiri.cards.filter(c => c.title.includes('北海道地方'));
    expect(hokkaidoCards.length).toBe(6);

    const pinpointCards = chiri.cards.filter(c => c.pageType === 'pinpoint');
    for (const card of pinpointCards) {
      for (const m of card.masks) {
        expect(
          m.y < 20 && m.w > 50,
          `ピンポイント上部バナー誤マスク検出: ${card.id} (${m.id})`
        ).toBe(false);
      }
    }
  });

  it('一問一答4科目（社会・理科・算数・国語）の合計が216枚で、広告ページ(bookPage>=232)が混入せず右カラム(x>=65%)のみマスクされていること', () => {
    const subjectIds = [
      'ichimon-itto-shakai',
      'ichimon-itto-rika',
      'ichimon-itto-sansu',
      'ichimon-itto-kokugo',
    ] as const;
    let totalCards = 0;
    for (const sid of subjectIds) {
      const book = IMAGE_MASK_BOOKS[sid];
      expect(book.cards.length).toBeGreaterThan(0);
      totalCards += book.cards.length;
      for (const card of book.cards) {
        expect(card.bookPage).toBeLessThanOrEqual(231);
        for (const m of card.masks) {
          expect(m.x, `左カラム誤マスク検出: ${card.id} (${m.id})`).toBeGreaterThanOrEqual(65);
        }
      }
    }
    expect(totalCards).toBe(216);
  });

  it('REFERENCE_BOOKSが全冊availableであり、各image_mask書籍の件数が実カード数と一致すること', () => {
    expect(REFERENCE_BOOKS.length).toBeGreaterThanOrEqual(9);
    expect(REFERENCE_BOOKS.every(b => b.status === 'available')).toBe(true);

    for (const bookInfo of REFERENCE_BOOKS) {
      expect(bookInfo.tabLabel.length).toBeGreaterThan(0);
      if (bookInfo.mode === 'image_mask') {
        const data = IMAGE_MASK_BOOKS[bookInfo.id];
        expect(data, `IMAGE_MASK_BOOKSに未登録: ${bookInfo.id}`).toBeDefined();
        expect(bookInfo.availableQuestionsCount).toBe(data.cards.length);
        expect(bookInfo.totalFiguresOrItems).toBe(data.cards.length);
      }
    }
  });

  it('ピンポイント攻略編（憲法・グラフ・しくみ図・用語・数字）とクロスワードがすべて含まれること', () => {
    const sectionIds = new Set(POKEDERU_SHAKAI_DATA.sections.map(s => s.id));
    expect(sectionIds.has('unit-1')).toBe(true);
    expect(sectionIds.has('unit-7')).toBe(true);
    expect(sectionIds.has('crossword')).toBe(true);
    expect(sectionIds.has('pinpoint-kenpo')).toBe(true);
    expect(sectionIds.has('pinpoint-graph')).toBe(true);
    expect(sectionIds.has('pinpoint-diagram')).toBe(true);
    expect(sectionIds.has('pinpoint-term')).toBe(true);
    expect(sectionIds.has('pinpoint-number')).toBe(true);
  });
});
