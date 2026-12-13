import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  SCAN_PAGE_COUNTS,
  getExamScanPageCount,
  getExamScanImageUrl,
  resolveQuestionScanMeta,
} from '../../src/utils/exam-scan-helper';
import type { Subject } from '../../src/types';

describe('2026年度 模範解答原本（解答枠・大問1問1〜）網羅性テスト', () => {
  it('2026年度社会の模範解答総ページ数が3ページ（解説解答4, 5, 6）として登録されていること', () => {
    expect(SCAN_PAGE_COUNTS[2026].shakai.totalAnswerPages).toBe(3);
    expect(getExamScanPageCount('kaito', 2026, 'shakai')).toBe(3);
  });

  it('2026年度国語の模範解答総ページ数が4ページ（解説解答8, 9, 10, 11）として登録されていること', () => {
    expect(SCAN_PAGE_COUNTS[2026].kokugo.totalAnswerPages).toBe(4);
    expect(getExamScanPageCount('kaito', 2026, 'kokugo')).toBe(4);
  });

  it('2026年度社会の解答WebP画像（kaito_p001〜p003）が実体ファイルとして存在すること', () => {
    const publicDir = path.resolve(__dirname, '../../public/pages/2026/shakai');
    expect(fs.existsSync(path.join(publicDir, 'kaito_p001.webp'))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, 'kaito_p002.webp'))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, 'kaito_p003.webp'))).toBe(true);
  });

  it('2026年度国語の解答WebP画像（kaito_p001〜p004）が実体ファイルとして存在すること', () => {
    const publicDir = path.resolve(__dirname, '../../public/pages/2026/kokugo');
    expect(fs.existsSync(path.join(publicDir, 'kaito_p001.webp'))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, 'kaito_p002.webp'))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, 'kaito_p003.webp'))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, 'kaito_p004.webp'))).toBe(true);
  });

  it('2026年度社会の1ページ目URLが kaito_p001.webp を指すこと', () => {
    const url = getExamScanImageUrl('kaito', 2026, 'shakai', 1);
    expect(url).toContain('pages/2026/shakai/kaito_p001.webp');
  });
});

describe('2026年度 関東学院中学校（一期A・B・C）原本スキャンWebP網羅性テスト', () => {
  const expectedCounts: Record<string, Partial<Record<Subject, { mondai: number; kaito: number }>>> = {
    'kantogakuin-2026-1a': {
      sansu: { mondai: 3, kaito: 4 },
      shakai: { mondai: 9, kaito: 4 },
      rika: { mondai: 8, kaito: 3 },
      kokugo: { mondai: 8, kaito: 3 },
    },
    'kantogakuin-2026-1b': {
      sansu: { mondai: 2, kaito: 4 },
      kokugo: { mondai: 9, kaito: 3 },
    },
    'kantogakuin-2026-1c': {
      sansu: { mondai: 4, kaito: 1 },
      shakai: { mondai: 15, kaito: 1 },
      rika: { mondai: 8, kaito: 1 },
      kokugo: { mondai: 16, kaito: 1 },
    },
    'kantogakuin-2025-1a': {
      sansu: { mondai: 3, kaito: 3 },
      shakai: { mondai: 7, kaito: 3 },
      rika: { mondai: 7, kaito: 3 },
      kokugo: { mondai: 9, kaito: 3 },
    },
    'kantogakuin-2025-1b': {
      sansu: { mondai: 3, kaito: 3 },
      kokugo: { mondai: 9, kaito: 3 },
    },
    'kantogakuin-2025-1c': {
      sansu: { mondai: 3, kaito: 1 },
      shakai: { mondai: 14, kaito: 1 },
      rika: { mondai: 11, kaito: 1 },
      kokugo: { mondai: 13, kaito: 1 },
    },
    'kantogakuin-2024-1a': {
      sansu: { mondai: 2, kaito: 2 },
      shakai: { mondai: 7, kaito: 4 },
      rika: { mondai: 7, kaito: 3 },
      kokugo: { mondai: 7, kaito: 3 },
    },
    'kantogakuin-2024-1b': {
      sansu: { mondai: 2, kaito: 2 },
      kokugo: { mondai: 7, kaito: 2 },
    },
    'kantogakuin-2024-1c': {
      sansu: { mondai: 3, kaito: 1 },
      shakai: { mondai: 11, kaito: 1 },
      rika: { mondai: 9, kaito: 2 },
      kokugo: { mondai: 11, kaito: 1 },
    },
  };

  for (const [examKey, subjects] of Object.entries(expectedCounts)) {
    for (const [sub, counts] of Object.entries(subjects)) {
      const subject = sub as Subject;
      it(`${examKey} ${subject} のページ数登録と全WebPファイル（問題${counts!.mondai}p・解答${counts!.kaito}p）が一致すること`, () => {
        expect(SCAN_PAGE_COUNTS[examKey]?.[subject]?.totalProblemPages).toBe(counts!.mondai);
        expect(SCAN_PAGE_COUNTS[examKey]?.[subject]?.totalAnswerPages).toBe(counts!.kaito);
        expect(getExamScanPageCount('mondai', examKey, subject)).toBe(counts!.mondai);
        expect(getExamScanPageCount('kaito', examKey, subject)).toBe(counts!.kaito);

        const dir = path.resolve(__dirname, `../../public/pages/${examKey}/${subject}`);
        for (let p = 1; p <= counts!.mondai; p++) {
          const fname = `mondai_p${String(p).padStart(3, '0')}.webp`;
          expect(fs.existsSync(path.join(dir, fname)), `${examKey}/${subject}/${fname} が存在すること`).toBe(true);
        }
        for (let p = 1; p <= counts!.kaito; p++) {
          const fname = `kaito_p${String(p).padStart(3, '0')}.webp`;
          expect(fs.existsSync(path.join(dir, fname)), `${examKey}/${subject}/${fname} が存在すること`).toBe(true);
        }
      });
    }
  }

  it('関東学院の文字列キーで原本スキャンURLと単問メタデータを解決できること', () => {
    const url = getExamScanImageUrl('mondai', 'kantogakuin-2026-1a', 'sansu', 1);
    expect(url).toContain('pages/kantogakuin-2026-1a/sansu/mondai_p001.webp');

    const meta = resolveQuestionScanMeta({
      id: 'past-exam-kantogakuin-2026-1a-sansu-kg-2026-1a-sansu-01-01',
      subject: 'sansu',
    });
    expect(meta?.year).toBe('kantogakuin-2026-1a');
    expect(meta?.subject).toBe('sansu');
  });
});
