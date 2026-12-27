import rawData from './pokederu-shakai-seiji.json';

export interface ImageMaskBox {
  id: string;
  x: number; // % (0-100)
  y: number; // % (0-100)
  w: number; // % (0-100)
  h: number; // % (0-100)
}

export interface ImageMaskCard {
  id: string;
  bookId: string;
  sectionId: string;
  sectionTitle: string;
  themeNumber?: number;
  title: string;
  pageType: 'summary' | 'drill' | 'pinpoint' | 'crossword';
  stars: 1 | 2 | 3;
  bookPage: number;
  imagePath: string;
  guideImagePath?: string; // 見開き左ページの解説・早ワザ解法画像（算数等）
  aspectRatio: number;
  masks: ImageMaskBox[];
}

export interface ImageMaskSection {
  id: string;
  title: string;
  category: 'main' | 'pinpoint';
  groupTitle?: string;
  badge: string;
  cardCount: number;
}

export interface ImageMaskBookData {
  bookId: string;
  title: string;
  shortTitle: string;
  sections: ImageMaskSection[];
  cards: ImageMaskCard[];
}

export const POKEDERU_SHAKAI_DATA = rawData as ImageMaskBookData;

/**
 * Vite の BASE_URL を考慮して画像パスを解決する
 */
export function resolveRefBookAssetUrl(imagePath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = imagePath.startsWith('/') ? imagePath.slice(1) : imagePath;
  return `${normalizedBase}${normalizedPath}`;
}
