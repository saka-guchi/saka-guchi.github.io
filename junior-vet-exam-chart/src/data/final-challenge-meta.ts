import type { Subject } from '../types';

export type ExamSchoolId = 'yasuda' | 'kantogakuin';
export type SchoolId = ExamSchoolId;
export type YasudaExamYear = 2026 | 2025 | 2024 | 2023 | 2022;
export type KantoGakuinExamKey =
  | 'kantogakuin-2026-1a'
  | 'kantogakuin-2026-1b'
  | 'kantogakuin-2026-1c'
  | 'kantogakuin-2025-1a'
  | 'kantogakuin-2025-1b'
  | 'kantogakuin-2025-1c'
  | 'kantogakuin-2024-1a'
  | 'kantogakuin-2024-1b'
  | 'kantogakuin-2024-1c';
export type ExamYear = YasudaExamYear | KantoGakuinExamKey;

export interface ExamMeta {
  key: ExamYear;
  schoolId: ExamSchoolId;
  schoolName: string;
  shortSchoolName: string;
  yearNumber: number;
  sessionLabel: string;
  displayLabel: string;
  shortLabel: string;
  availableSubjects: Subject[];
}

export const EXAM_SCHOOLS: {
  id: ExamSchoolId;
  name: string;
  shortName: string;
  years: ExamYear[];
}[] = [
  {
    id: 'yasuda',
    name: '安田学園中学校',
    shortName: '安田学園',
    years: [2026, 2025, 2024, 2023, 2022],
  },
  {
    id: 'kantogakuin',
    name: '関東学院中学校',
    shortName: '関東学院',
    years: [
      'kantogakuin-2026-1a',
      'kantogakuin-2026-1b',
      'kantogakuin-2026-1c',
      'kantogakuin-2025-1a',
      'kantogakuin-2025-1b',
      'kantogakuin-2025-1c',
      'kantogakuin-2024-1a',
      'kantogakuin-2024-1b',
      'kantogakuin-2024-1c',
    ],
  },
];

export const EXAM_META_BY_KEY: Record<ExamYear, ExamMeta> = {
  2026: {
    key: 2026,
    schoolId: 'yasuda',
    schoolName: '安田学園中学校',
    shortSchoolName: '安田学園',
    yearNumber: 2026,
    sessionLabel: '',
    displayLabel: '2026年度',
    shortLabel: '2026年度',
    availableSubjects: ['rika', 'sansu', 'shakai', 'kokugo'],
  },
  2025: {
    key: 2025,
    schoolId: 'yasuda',
    schoolName: '安田学園中学校',
    shortSchoolName: '安田学園',
    yearNumber: 2025,
    sessionLabel: '',
    displayLabel: '2025年度',
    shortLabel: '2025年度',
    availableSubjects: ['rika', 'sansu', 'shakai', 'kokugo'],
  },
  2024: {
    key: 2024,
    schoolId: 'yasuda',
    schoolName: '安田学園中学校',
    shortSchoolName: '安田学園',
    yearNumber: 2024,
    sessionLabel: '',
    displayLabel: '2024年度',
    shortLabel: '2024年度',
    availableSubjects: ['rika', 'sansu', 'shakai', 'kokugo'],
  },
  2023: {
    key: 2023,
    schoolId: 'yasuda',
    schoolName: '安田学園中学校',
    shortSchoolName: '安田学園',
    yearNumber: 2023,
    sessionLabel: '',
    displayLabel: '2023年度',
    shortLabel: '2023年度',
    availableSubjects: ['rika', 'sansu', 'shakai'],
  },
  2022: {
    key: 2022,
    schoolId: 'yasuda',
    schoolName: '安田学園中学校',
    shortSchoolName: '安田学園',
    yearNumber: 2022,
    sessionLabel: '',
    displayLabel: '2022年度',
    shortLabel: '2022年度',
    availableSubjects: ['rika', 'sansu', 'shakai', 'kokugo'],
  },
  'kantogakuin-2026-1a': {
    key: 'kantogakuin-2026-1a',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2026,
    sessionLabel: '一期A',
    displayLabel: '2026年度 一期A',
    shortLabel: '2026 一期A',
    availableSubjects: ['sansu', 'shakai', 'rika', 'kokugo'],
  },
  'kantogakuin-2026-1b': {
    key: 'kantogakuin-2026-1b',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2026,
    sessionLabel: '一期B',
    displayLabel: '2026年度 一期B',
    shortLabel: '2026 一期B',
    availableSubjects: ['sansu', 'kokugo'],
  },
  'kantogakuin-2026-1c': {
    key: 'kantogakuin-2026-1c',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2026,
    sessionLabel: '一期C',
    displayLabel: '2026年度 一期C',
    shortLabel: '2026 一期C',
    availableSubjects: ['sansu', 'shakai', 'rika', 'kokugo'],
  },
  'kantogakuin-2025-1a': {
    key: 'kantogakuin-2025-1a',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2025,
    sessionLabel: '一期A',
    displayLabel: '2025年度 一期A',
    shortLabel: '2025 一期A',
    availableSubjects: ['sansu', 'shakai', 'rika', 'kokugo'],
  },
  'kantogakuin-2025-1b': {
    key: 'kantogakuin-2025-1b',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2025,
    sessionLabel: '一期B',
    displayLabel: '2025年度 一期B',
    shortLabel: '2025 一期B',
    availableSubjects: ['sansu', 'kokugo'],
  },
  'kantogakuin-2025-1c': {
    key: 'kantogakuin-2025-1c',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2025,
    sessionLabel: '一期C',
    displayLabel: '2025年度 一期C',
    shortLabel: '2025 一期C',
    availableSubjects: ['sansu', 'shakai', 'rika', 'kokugo'],
  },
  'kantogakuin-2024-1a': {
    key: 'kantogakuin-2024-1a',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2024,
    sessionLabel: '一期A',
    displayLabel: '2024年度 一期A',
    shortLabel: '2024 一期A',
    availableSubjects: ['sansu', 'shakai', 'rika', 'kokugo'],
  },
  'kantogakuin-2024-1b': {
    key: 'kantogakuin-2024-1b',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2024,
    sessionLabel: '一期B',
    displayLabel: '2024年度 一期B',
    shortLabel: '2024 一期B',
    availableSubjects: ['sansu', 'kokugo'],
  },
  'kantogakuin-2024-1c': {
    key: 'kantogakuin-2024-1c',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2024,
    sessionLabel: '一期C',
    displayLabel: '2024年度 一期C',
    shortLabel: '2024 一期C',
    availableSubjects: ['sansu', 'shakai', 'rika', 'kokugo'],
  },
};

export function getExamMeta(year: ExamYear): ExamMeta {
  return EXAM_META_BY_KEY[year] || EXAM_META_BY_KEY[2024];
}

export function parseExamYearParam(raw: string | null): ExamYear {
  if (!raw) return 2024;
  if (raw in EXAM_META_BY_KEY) {
    const num = Number(raw);
    if (!Number.isNaN(num) && num in EXAM_META_BY_KEY) {
      return num as YasudaExamYear;
    }
    return raw as KantoGakuinExamKey;
  }
  return 2024;
}

export function formatExamId(year: ExamYear, subject: Subject): string {
  if (typeof year === 'string') {
    return `${year}-${subject}`;
  }
  return `yasuda-${year}-${subject}`;
}

export function formatExamIdLabel(examId: string): string {
  for (const meta of Object.values(EXAM_META_BY_KEY)) {
    if (typeof meta.key === 'string' && examId.includes(meta.key)) {
      return `${meta.shortSchoolName} ${meta.displayLabel}`;
    }
  }
  const match = examId.match(/202\d/);
  return match ? `${match[0]}年度` : '2024年度';
}

export const SUPPORTED_EXAM_YEARS: ExamYear[] = [
  2026,
  2025,
  2024,
  2023,
  2022,
  'kantogakuin-2026-1a',
  'kantogakuin-2026-1b',
  'kantogakuin-2026-1c',
  'kantogakuin-2025-1a',
  'kantogakuin-2025-1b',
  'kantogakuin-2025-1c',
  'kantogakuin-2024-1a',
  'kantogakuin-2024-1b',
  'kantogakuin-2024-1c',
];
