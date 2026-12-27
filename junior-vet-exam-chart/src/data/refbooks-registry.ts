import { POKEDERU_SHAKAI_DATA, type ImageMaskBookData } from './pokederu-shakai-seiji';
import chiriRaw from './pokederu-shakai-chiri.json';
import kokugoRaw from './pokederu-kokugo-kanji.json';
import sansuRaw from './pokederu-sansu-hayawaza.json';
import ichimonRaw from './ichimon-itto-all.json';

export const POKEDERU_SHAKAI_CHIRI_DATA = chiriRaw as ImageMaskBookData;
export const POKEDERU_KOKUGO_KANJI_DATA = kokugoRaw as ImageMaskBookData;
export const POKEDERU_SANSU_HAYAWAZA_DATA = sansuRaw as ImageMaskBookData;
export const ICHIMON_ITTO_ALL_DATA = ichimonRaw as ImageMaskBookData;

export const IMAGE_MASK_BOOK_IDS = [
  'pokederu-shakai-seiji',
  'pokederu-shakai-chiri',
  'pokederu-kokugo-kanji',
  'pokederu-sansu-hayawaza',
  'ichimon-itto-all',
] as const;

export type ImageMaskBookId = (typeof IMAGE_MASK_BOOK_IDS)[number];

export const IMAGE_MASK_BOOKS: Record<string, ImageMaskBookData> = {
  'pokederu-shakai-seiji': POKEDERU_SHAKAI_DATA,
  'pokederu-shakai-chiri': POKEDERU_SHAKAI_CHIRI_DATA,
  'pokederu-kokugo-kanji': POKEDERU_KOKUGO_KANJI_DATA,
  'pokederu-sansu-hayawaza': POKEDERU_SANSU_HAYAWAZA_DATA,
  'ichimon-itto-all': ICHIMON_ITTO_ALL_DATA,
};

export function getImageMaskBook(bookId: string): ImageMaskBookData | undefined {
  return IMAGE_MASK_BOOKS[bookId];
}
