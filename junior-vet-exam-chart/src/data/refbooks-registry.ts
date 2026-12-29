import { POKEDERU_SHAKAI_DATA, type ImageMaskBookData } from './pokederu-shakai-seiji';
import chiriRaw from './pokederu-shakai-chiri.json';
import kokugoRaw from './pokederu-kokugo-kanji.json';
import sansuRaw from './pokederu-sansu-hayawaza.json';
import ichimonRaw from './ichimon-itto-all.json';

export const POKEDERU_SHAKAI_CHIRI_DATA = chiriRaw as ImageMaskBookData;
export const POKEDERU_KOKUGO_KANJI_DATA = kokugoRaw as ImageMaskBookData;
export const POKEDERU_SANSU_HAYAWAZA_DATA = sansuRaw as ImageMaskBookData;
export const ICHIMON_ITTO_ALL_DATA = ichimonRaw as ImageMaskBookData;

/**
 * 一問一答 完全版（全4教科JSON）を教科別に切り出すヘルパー（単一ソース維持）
 */
function sliceIchimonBook(
  bookId: string,
  title: string,
  shortTitle: string,
  sectionPrefix: string
): ImageMaskBookData {
  const sections = ICHIMON_ITTO_ALL_DATA.sections.filter(s => s.id.startsWith(sectionPrefix));
  const sectionIds = new Set(sections.map(s => s.id));
  const cards = ICHIMON_ITTO_ALL_DATA.cards
    .filter(c => sectionIds.has(c.sectionId))
    .map(c => ({ ...c, bookId }));
  return {
    bookId,
    title,
    shortTitle,
    sections,
    cards,
  };
}

export const ICHIMON_ITTO_SHAKAI_DATA = sliceIchimonBook(
  'ichimon-itto-shakai',
  '中学入試 一問一答 完全版 社会（地理・歴史・政治）',
  '一問一答 完全版 社会',
  'shakai'
);

export const ICHIMON_ITTO_RIKA_DATA = sliceIchimonBook(
  'ichimon-itto-rika',
  '中学入試 一問一答 完全版 理科（物理・化学・生物・地学）',
  '一問一答 完全版 理科',
  'rika'
);

export const ICHIMON_ITTO_SANSU_DATA = sliceIchimonBook(
  'ichimon-itto-sansu',
  '中学入試 一問一答 完全版 算数',
  '一問一答 完全版 算数',
  'sansu'
);

export const ICHIMON_ITTO_KOKUGO_DATA = sliceIchimonBook(
  'ichimon-itto-kokugo',
  '中学入試 一問一答 完全版 国語',
  '一問一答 完全版 国語',
  'kokugo'
);

export const IMAGE_MASK_BOOK_IDS = [
  'pokederu-shakai-seiji',
  'pokederu-shakai-chiri',
  'pokederu-kokugo-kanji',
  'pokederu-sansu-hayawaza',
  'ichimon-itto-shakai',
  'ichimon-itto-rika',
  'ichimon-itto-sansu',
  'ichimon-itto-kokugo',
] as const;

export type ImageMaskBookId = (typeof IMAGE_MASK_BOOK_IDS)[number];

export const IMAGE_MASK_BOOKS: Record<string, ImageMaskBookData> = {
  'pokederu-shakai-seiji': POKEDERU_SHAKAI_DATA,
  'pokederu-shakai-chiri': POKEDERU_SHAKAI_CHIRI_DATA,
  'pokederu-kokugo-kanji': POKEDERU_KOKUGO_KANJI_DATA,
  'pokederu-sansu-hayawaza': POKEDERU_SANSU_HAYAWAZA_DATA,
  'ichimon-itto-shakai': ICHIMON_ITTO_SHAKAI_DATA,
  'ichimon-itto-rika': ICHIMON_ITTO_RIKA_DATA,
  'ichimon-itto-sansu': ICHIMON_ITTO_SANSU_DATA,
  'ichimon-itto-kokugo': ICHIMON_ITTO_KOKUGO_DATA,
};

export function getImageMaskBook(bookId: string): ImageMaskBookData | undefined {
  return IMAGE_MASK_BOOKS[bookId];
}
