import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { POKEDERU_SHAKAI_DATA } from './pokederu-shakai-seiji';

describe('ポケでる社会 政治・国際 データ整合性検証', () => {
  const publicDir = path.resolve(__dirname, '../../public');

  it('全205カードが定義され、重複IDがないこと', () => {
    expect(POKEDERU_SHAKAI_DATA.cards.length).toBe(205);
    const ids = new Set(POKEDERU_SHAKAI_DATA.cards.map(c => c.id));
    expect(ids.size).toBe(POKEDERU_SHAKAI_DATA.cards.length);
  });

  it('すべてのカードのWebP画像が public/ 配下に実在し、1件以上の有効なマスクを持つこと', () => {
    for (const card of POKEDERU_SHAKAI_DATA.cards) {
      const absImgPath = path.join(publicDir, card.imagePath.replace(/^\//, ''));
      expect(fs.existsSync(absImgPath), `画像が存在しません: ${card.imagePath}`).toBe(true);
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
