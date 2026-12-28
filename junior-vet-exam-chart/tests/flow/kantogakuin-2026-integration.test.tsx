import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HomePage } from '../../src/pages/HomePage';
import { FinalChallengePage } from '../../src/pages/FinalChallengePage';
import { ALL_PAST_EXAM_QUESTIONS, selectBalancedDailyExamQuestions } from '../../src/data/past-exam-questions';
import { FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT } from '../../src/data/final-challenge-data';
import { getExamScanImageUrl } from '../../src/utils/exam-scan-helper';

describe('2026年度 関東学院中学校（一期A・B・C）統合テスト', () => {
  afterEach(async () => {
    cleanup();
    await new Promise(resolve => setTimeout(resolve, 0));
  });

  it('ホーム画面で学校タブを切り替えると、関東学院の一期A(4教科)・一期B(2教科)・一期C(4教科)が表示されること', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/final-challenge" element={<FinalChallengePage />} />
        </Routes>
      </MemoryRouter>
    );

    const yasudaTab = screen.getByTestId('school-tab-yasuda');
    const kantoTab = screen.getByTestId('school-tab-kantogakuin');
    expect(yasudaTab).toHaveAttribute('aria-selected', 'true');
    expect(kantoTab).toHaveAttribute('aria-selected', 'false');

    // 初期状態では安田学園2026が表示され、関東学院は非表示
    expect(screen.getByTestId('exam-year-row-2026')).toBeInTheDocument();
    expect(screen.queryByTestId('exam-year-row-kantogakuin-2026-1a')).not.toBeInTheDocument();

    // 関東学院タブへ切り替え
    await act(async () => {
      fireEvent.click(kantoTab);
    });

    expect(kantoTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('exam-year-row-kantogakuin-2026-1a')).toBeInTheDocument();
    expect(screen.getByTestId('exam-year-row-kantogakuin-2026-1b')).toBeInTheDocument();
    expect(screen.getByTestId('exam-year-row-kantogakuin-2026-1c')).toBeInTheDocument();

    // 一期A: 4教科すべてボタン表示
    expect(screen.getByTestId('start-exam-btn-kantogakuin-2026-1a-sansu')).toBeInTheDocument();
    expect(screen.getByTestId('start-exam-btn-kantogakuin-2026-1a-shakai')).toBeInTheDocument();
    expect(screen.getByTestId('start-exam-btn-kantogakuin-2026-1a-rika')).toBeInTheDocument();
    expect(screen.getByTestId('start-exam-btn-kantogakuin-2026-1a-kokugo')).toBeInTheDocument();

    // 一期B: 算数・国語の2教科のみ表示され、未実施の理科・社会ボタンは表示されないこと（ルール⑤）
    expect(screen.getByTestId('start-exam-btn-kantogakuin-2026-1b-sansu')).toBeInTheDocument();
    expect(screen.getByTestId('start-exam-btn-kantogakuin-2026-1b-kokugo')).toBeInTheDocument();
    expect(screen.queryByTestId('start-exam-btn-kantogakuin-2026-1b-rika')).not.toBeInTheDocument();
    expect(screen.queryByTestId('start-exam-btn-kantogakuin-2026-1b-shakai')).not.toBeInTheDocument();

    // 一期C: 4教科すべてボタン表示
    expect(screen.getByTestId('start-exam-btn-kantogakuin-2026-1c-sansu')).toBeInTheDocument();
    expect(screen.getByTestId('start-exam-btn-kantogakuin-2026-1c-shakai')).toBeInTheDocument();
    expect(screen.getByTestId('start-exam-btn-kantogakuin-2026-1c-rika')).toBeInTheDocument();
    expect(screen.getByTestId('start-exam-btn-kantogakuin-2026-1c-kokugo')).toBeInTheDocument();
  });

  it('一期Bへ未実施教科(rika)で直接アクセスしてもクラッシュせず算数へ安全フォールバックし、学校名・回次が表示されること', async () => {
    render(
      <MemoryRouter initialEntries={['/final-challenge?year=kantogakuin-2026-1b&subject=rika']}>
        <Routes>
          <Route path="/final-challenge" element={<FinalChallengePage />} />
        </Routes>
      </MemoryRouter>
    );

    const badge = screen.getByTestId('challenge-exam-badge');
    expect(badge.textContent).toContain('関東学院 2026年度 一期B');
    expect(badge.textContent).toContain('算数');
  });

  it('診察トレーニング（単問学習プール）に関東学院3回分の全設問が登録され、出典と原本スキャンURLが正しく解決されること', () => {
    const kanto1a = ALL_PAST_EXAM_QUESTIONS.filter(q => q.id.includes('kantogakuin-2026-1a'));
    const kanto1b = ALL_PAST_EXAM_QUESTIONS.filter(q => q.id.includes('kantogakuin-2026-1b'));
    const kanto1c = ALL_PAST_EXAM_QUESTIONS.filter(q => q.id.includes('kantogakuin-2026-1c'));

    expect(kanto1a.length).toBeGreaterThanOrEqual(100);
    expect(kanto1b.length).toBeGreaterThanOrEqual(40);
    expect(kanto1c.length).toBeGreaterThanOrEqual(100);

    // 出典表記に「関東学院中学校」と回次が正しく反映されていること
    expect(kanto1a[0].source).toContain('2026年度 関東学院中学校 一期A');
    expect(kanto1b[0].source).toContain('2026年度 関東学院中学校 一期B');
    expect(kanto1c[0].source).toContain('2026年度 関東学院中学校 一期C');

    // 原本スキャンURL解決
    const scan = kanto1a[0].originalScan!;
    expect(scan.year).toBe('kantogakuin-2026-1a');
    const url = getExamScanImageUrl('mondai', scan.year, scan.subject, scan.pageNumber);
    expect(url).toContain('pages/kantogakuin-2026-1a/');

    // バランス抽出が正常動作すること
    const balanced = selectBalancedDailyExamQuestions(ALL_PAST_EXAM_QUESTIONS, 16);
    expect(balanced).toHaveLength(16);
  });

  it('関東学院3回分の全10科目に原本準拠のセクションとスロットが存在すること', () => {
    expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1a'].sansu?.sections.length).toBe(10);
    expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1a'].shakai?.sections.length).toBe(3);
    expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1a'].rika?.sections.length).toBe(4);
    expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1a'].kokugo?.sections.length).toBe(2);

    expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1b'].sansu?.sections.length).toBe(10);
    expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1b'].kokugo?.sections.length).toBe(2);
    expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1b'].rika).toBeUndefined();
    expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1b'].shakai).toBeUndefined();

    expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1c'].sansu?.sections.length).toBe(10);
    expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1c'].shakai?.sections.length).toBe(3);
    expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1c'].rika?.sections.length).toBe(4);
    expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1c'].kokugo?.sections.length).toBe(2);

    // 2025年度・2024年度（全6回分・20科目）
    for (const yr of ['kantogakuin-2025-1a', 'kantogakuin-2025-1c', 'kantogakuin-2024-1a', 'kantogakuin-2024-1c'] as const) {
      expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT[yr].sansu?.sections.length).toBeGreaterThan(0);
      expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT[yr].shakai?.sections.length).toBeGreaterThan(0);
      expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT[yr].rika?.sections.length).toBeGreaterThan(0);
      expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT[yr].kokugo?.sections.length).toBeGreaterThan(0);
    }
    for (const yr of ['kantogakuin-2025-1b', 'kantogakuin-2024-1b'] as const) {
      expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT[yr].sansu?.sections.length).toBeGreaterThan(0);
      expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT[yr].kokugo?.sections.length).toBeGreaterThan(0);
      expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT[yr].rika).toBeUndefined();
      expect(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT[yr].shakai).toBeUndefined();
    }
  });
});
