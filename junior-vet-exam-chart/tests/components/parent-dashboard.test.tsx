import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { ParentDashboardModal } from '../../src/components/ParentDashboardModal';
import { HomePage } from '../../src/pages/HomePage';
import { db } from '../../src/db';
import { addQuestionReport, getQuestionReports } from '../../src/utils/question-reports';

// window.print のモック
Object.defineProperty(window, 'print', {
  value: vi.fn(),
  writable: true,
});

describe('ParentDashboardModal Component & Integration Tests', () => {
  beforeEach(async () => {
    localStorage.clear();
    await db.finalChallengeResults.clear();
    await db.dailySessions.clear();
    await db.attempts.clear();
  });

  it('renders summary statistics and tabs correctly', async () => {
    const handleClose = vi.fn();
    render(<ParentDashboardModal onClose={handleClose} />);

    // タイトル
    expect(screen.getByRole('heading', { name: '指導医ログ' })).toBeInTheDocument();

    // 4つのタブ
    expect(screen.getByTestId('parent-tab-charts')).toBeInTheDocument();
    expect(screen.getByTestId('parent-tab-advice')).toBeInTheDocument();
    expect(screen.getByTestId('parent-tab-mental')).toBeInTheDocument();
    expect(screen.queryByTestId('parent-tab-print')).not.toBeInTheDocument();
    expect(screen.getByTestId('parent-tab-reports')).toBeInTheDocument();

    // 統計サマリーカード（本日の学習時間・本日の解答数が最優先）
    expect(screen.getByText(/本日の学習時間/)).toBeInTheDocument();
    expect(screen.getByText(/本日の解答数/)).toBeInTheDocument();
    expect(screen.getByText(/連続学習日数/)).toBeInTheDocument();
    expect(screen.getByText(/累計学習実績/)).toBeInTheDocument();
    expect(screen.getByTestId('summary-points-status')).toHaveTextContent(/元気のもと/);

    // 4教科の症例カルテ全快進度（「全快マスター」ではなく「全快」統一）
    expect(screen.getByText(/4教科の症例カルテ全快進度/)).toBeInTheDocument();
    expect(screen.getAllByText(/全快:/).length).toBe(4);

    // 知識の処方箋マスター進度セクション
    expect(screen.getByTestId('prescription-progress-section')).toBeInTheDocument();
    expect(screen.getByText(/知識の処方箋マスター進度/)).toBeInTheDocument();
    expect(screen.getByTestId('prescription-card-history-80')).toBeInTheDocument();

    // 閉じるボタン
    const closeBtn = screen.getByLabelText('閉じる');
    fireEvent.click(closeBtn);
    expect(handleClose).toHaveBeenCalled();
  });

  it('switches between tabs and allows goal editing and achievement toggle', async () => {
    render(<ParentDashboardModal onClose={() => {}} />);

    // 最初はグラフタブが表示
    expect(screen.getByText(/直近14日間の学習問題数推移/)).toBeInTheDocument();
    expect(screen.getByText(/獣医師チャレンジの得点推移/)).toBeInTheDocument();

    // 「🐱 ほめ言葉＆お約束」タブに切り替え
    const adviceTab = screen.getByTestId('parent-tab-advice');
    fireEvent.click(adviceTab);

    expect(screen.getByText(/ナース猫ミケちゃんからの「今日のお子さんへの声かけヒント」/)).toBeInTheDocument();
    expect(screen.getByText(/親子のごほうび約束メモ/)).toBeInTheDocument();

    // 約束メモの編集
    const editBtn = screen.getByText('✏️ 編集する');
    fireEvent.click(editBtn);

    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '理科の認定試験で90点取ったら動物園！' } });

    const saveBtn = screen.getByText('保存する');
    fireEvent.click(saveBtn);

    expect(screen.getByText('理科の認定試験で90点取ったら動物園！')).toBeInTheDocument();
    expect(localStorage.getItem('junior_vet_reward_goal')).toBe('理科の認定試験で90点取ったら動物園！');

    // 達成トグル
    const achieveBtn = screen.getByText('⬜ 達成したらチェック！');
    fireEvent.click(achieveBtn);
    expect(screen.getByText('🎉 約束達成！おめでとう！')).toBeInTheDocument();
    expect(localStorage.getItem('junior_vet_reward_achieved')).toBe('true');

    // 「📈 成績」タブ（弱点処方箋＆A4印刷が統合）に切り替え
    const chartsTab = screen.getByTestId('parent-tab-charts');
    fireEvent.click(chartsTab);

    expect(screen.getByText(/A4弱点克服チェックシートを印刷/)).toBeInTheDocument();
    const printButton = screen.getByTestId('print-worksheet-btn');
    fireEvent.click(printButton);
    expect(window.print).toHaveBeenCalled();

    // 印刷専用ワークシートの存在確認
    const worksheet = screen.getByTestId('print-weakness-worksheet');
    expect(worksheet).toBeInTheDocument();
    expect(worksheet).toHaveTextContent('🩺 みならい獣医さんの中学受験カルテ 【A4弱点集中 克服チェックシート】');
    expect(worksheet).toHaveTextContent('【第1問】');
    expect(worksheet).toHaveTextContent('【第2問】');
    expect(worksheet).toHaveTextContent('【第3問】');
    expect(worksheet).toHaveTextContent('💡 急所ポイント＆解法のコツ:');
    expect(worksheet).toHaveTextContent('保護者確認印');
    expect(worksheet).toHaveTextContent('問1 答え:');
  });

  it('allows expanding parent advice accordion and triggers onStartWeaknessQuiz without closing parent modal', async () => {
    const handleClose = vi.fn();
    const handleStartWeakness = vi.fn();
    render(<ParentDashboardModal onClose={handleClose} onStartWeaknessQuiz={handleStartWeakness} />);

    // 「📈 成績」タブ（弱点処方箋＆A4印刷が統合）に切り替え
    const chartsTab = screen.getByTestId('parent-tab-charts');
    fireEvent.click(chartsTab);

    // 弱点TOP3セクション内の指導ヒント展開ボタンを探す
    const guideBtns = screen.getAllByRole('button', { name: /急所・指導ヒントを見る/ });
    expect(guideBtns.length).toBeGreaterThan(0);

    // 1問目のガイドを展開
    fireEvent.click(guideBtns[0]);
    expect(screen.getByText(/お子さんのつまずき急所:/)).toBeInTheDocument();
    expect(screen.getByText(/家庭での声かけ・解法のコツ:/)).toBeInTheDocument();
    expect(screen.getByText(/出題される問題の例:/)).toBeInTheDocument();

    // 「お子さんにこの症例を解かせる」ボタンをクリック
    const startQuizBtn = screen.getByRole('button', { name: /お子さんにこの症例を解かせる/ });
    fireEvent.click(startQuizBtn);

    // 暗記カード開始コールバックが呼ばれ、かつ保護者カルテは閉じない（handleCloseは呼ばれない）
    expect(handleStartWeakness).toHaveBeenCalled();
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('opens parent dashboard modal from HomePage triggers', async () => {
    render(
      <BrowserRouter>
        <HomePage />
      </BrowserRouter>
    );

    // ヘッダーのボタンをクリック
    const headerBtn = screen.getByTestId('header-parent-btn');
    fireEvent.click(headerBtn);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '指導医ログ' })).toBeInTheDocument();
    });

    // 閉じる
    const closeBtn = screen.getByLabelText('閉じる');
    fireEvent.click(closeBtn);

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: '指導医ログ' })).not.toBeInTheDocument();
    });
  });

  it('keeps parent modal open when launching and closing quick flashcard from weakness tab', async () => {
    render(
      <BrowserRouter>
        <HomePage />
      </BrowserRouter>
    );

    // 指導医ログを開く
    const headerBtn = screen.getByTestId('header-parent-btn');
    fireEvent.click(headerBtn);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '指導医ログ' })).toBeInTheDocument();
    });

    // 「📈 成績」タブ（弱点処方箋＆A4印刷が統合）に切り替え
    const chartsTab = screen.getByTestId('parent-tab-charts');
    fireEvent.click(chartsTab);

    // 指導ヒントを展開
    const guideBtns = screen.getAllByRole('button', { name: /急所・指導ヒントを見る/ });
    fireEvent.click(guideBtns[0]);

    // お子さんに解かせる（トリアージ・カード起動）
    const startQuizBtn = screen.getByRole('button', { name: /お子さんにこの症例を解かせる/ });
    fireEvent.click(startQuizBtn);

    // 暗記カードが前面に表示され、かつ指導医ログも背後で維持されている
    await waitFor(() => {
      expect(screen.getByTestId('flashcard-modal')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: '指導医ログ' })).toBeInTheDocument();
    });

    // 暗記カード内の「✕」閉じるボタンをクリック
    const flashcardModal = screen.getByTestId('flashcard-modal');
    const flashCardCloseBtn = within(flashcardModal).getByLabelText('閉じる');
    fireEvent.click(flashCardCloseBtn);

    // 暗記カードは閉じ、指導医ログは開いたまま維持される（トップ画面に抜けない）
    await waitFor(() => {
      expect(screen.queryByTestId('flashcard-modal')).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { name: '指導医ログ' })).toBeInTheDocument();
    });
  });

  it('displays question reports in reports tab and allows resolving and inspecting the question', async () => {
    // レポートデータを事前に投入
    addQuestionReport({
      questionId: 'q-sample-1',
      subject: 'rika',
      skillTitle: '昆虫の変態（完全変態と不完全変態）',
      prompt: 'チョウやカブトムシのように、さなぎの時期がある育ち方を何というか。',
      reason: 'wrong_answer',
      reasonLabel: '🎯 正解・解答が違っている気がする',
      comment: '選択肢の解説と答えが合っていません',
    });

    const onInspect = vi.fn();
    render(<ParentDashboardModal onClose={() => {}} onInspectQuestion={onInspect} />);

    // タブに未対応件数「(1)」が表示されていること
    const reportsTab = screen.getByTestId('parent-tab-reports');
    expect(reportsTab).toHaveTextContent('🛠️ 修正依頼 (1)');

    // タブを切り替え
    fireEvent.click(reportsTab);

    // 依頼カードが表示されていること
    const saved = getQuestionReports();
    const targetReport = saved[0];
    const reportCard = screen.getByTestId(`report-card-${targetReport.id}`);
    expect(reportCard).toBeInTheDocument();
    expect(reportCard).toHaveTextContent('昆虫の変態（完全変態と不完全変態）');
    expect(reportCard).toHaveTextContent('🎯 正解・解答が違っている気がする');
    expect(reportCard).toHaveTextContent('選択肢の解説と答えが合っていません');
    expect(reportCard).toHaveTextContent('チョウやカブトムシのように、さなぎの時期がある育ち方を何というか。');

    // 「🔍 この問題を直接解いて確認」ボタンをクリック
    const inspectBtn = screen.getByTestId(`inspect-question-btn-${targetReport.id}`);
    fireEvent.click(inspectBtn);
    expect(onInspect).toHaveBeenCalledWith('q-sample-1');

    // 「対応済みにする」トグルをクリック
    const toggleBtn = screen.getByTestId(`toggle-resolved-btn-${targetReport.id}`);
    expect(toggleBtn).toHaveTextContent('✓ 解決済みにする');
    fireEvent.click(toggleBtn);

    // 解決済みに更新されること
    await waitFor(() => {
      expect(screen.getByTestId(`toggle-resolved-btn-${targetReport.id}`)).toHaveTextContent('未対応に戻す');
    });

    const updated = getQuestionReports();
    expect(updated[0].resolved).toBe(true);
  });

  it('renders exam chart with all 5 subject tabs including kokugo and reward lines correctly', async () => {
    // 認定試験の履歴データを投入
    await db.finalChallengeResults.bulkAdd([
      {
        examId: 'yasuda-2024-rika',
        stage: 1,
        timestamp: Date.now() - 3600000,
        score: 65,
        totalScore: 100,
        passed: true,
        questionScores: {},
      },
      {
        examId: 'yasuda-2023-sansu',
        stage: 1,
        timestamp: Date.now() - 1800000,
        score: 85,
        totalScore: 100,
        passed: true,
        questionScores: {},
      },
      {
        examId: 'yasuda-2022-kokugo',
        stage: 2,
        timestamp: Date.now(),
        score: 90,
        totalScore: 100,
        passed: true,
        questionScores: {},
      },
    ]);

    render(<ParentDashboardModal onClose={() => {}} />);

    // グラフタイトルの表示確認
    expect(screen.getByText(/🏆 獣医師チャレンジの得点推移/)).toBeInTheDocument();

    // 合格ライン (60点) とごほうび目標ラインの表示確認
    expect(screen.getByText(/🎖️ 合格 \(60点\)/)).toBeInTheDocument();
    expect(screen.getByText(/🥉 80点/)).toBeInTheDocument();
    expect(screen.getByText(/🥈 90点/)).toBeInTheDocument();
    expect(screen.getByText(/🥇 100点/)).toBeInTheDocument();

    // 5つの教科セグメントボタン（すべて、理科、算数、社会、国語）の存在確認
    const allTab = screen.getByTestId('exam-filter-all');
    const rikaTab = screen.getByTestId('exam-filter-rika');
    const sansuTab = screen.getByTestId('exam-filter-sansu');
    const shakaiTab = screen.getByTestId('exam-filter-shakai');
    const kokugoTab = screen.getByTestId('exam-filter-kokugo');

    expect(allTab).toHaveTextContent('すべて');
    expect(rikaTab).toHaveTextContent('理科');
    expect(sansuTab).toHaveTextContent('算数');
    expect(shakaiTab).toHaveTextContent('社会');
    expect(kokugoTab).toHaveTextContent('国語');

    // 「国語」タブに切り替え
    fireEvent.click(kokugoTab);
    expect(kokugoTab).toHaveAttribute('aria-selected', 'true');
    expect(allTab).toHaveAttribute('aria-selected', 'false');

    // 「国語」の詳細カードが表示されていること
    await waitFor(() => {
      expect(screen.getByText(/2022年度 Stage 2/)).toBeInTheDocument();
      expect(screen.getByText(/🥈 銀のドクターバッジ獲得！/)).toBeInTheDocument();
    });

    // 「理科」タブに切り替え
    fireEvent.click(rikaTab);
    await waitFor(() => {
      expect(screen.getByText(/2024年度 Stage 1/)).toBeInTheDocument();
      expect(screen.getByText(/🎖️ 合格ドクター認定証 授与！/)).toBeInTheDocument();
    });

    // 「算数」タブに切り替え
    fireEvent.click(sansuTab);
    await waitFor(() => {
      expect(screen.getByText(/2023年度 Stage 1/)).toBeInTheDocument();
      expect(screen.getByText(/🥉 銅のドクターバッジ獲得！/)).toBeInTheDocument();
    });

    // 「社会」タブに切り替え（未受験の場合の温かい案内）
    fireEvent.click(shakaiTab);
    await waitFor(() => {
      expect(screen.getByText(/まだ「🗾 社会」の受験データがありません/)).toBeInTheDocument();
    });
  });

  it('0%のプログレスバーが伸びず実割合通りに描画され、SVGグラフの基準線も数式と一致すること', async () => {
    localStorage.setItem(
      'junior_vet_refbook_pokederu-shakai-seiji',
      JSON.stringify({
        bookId: 'pokederu-shakai-seiji',
        clearedSessionsCount: 0,
        masteredIds: ['pk-01-01-L'], // 1 / 205 ≒ 0.49%
        lastStudiedAt: '2026/12/27 11:50:04',
      })
    );

    render(<ParentDashboardModal onClose={() => {}} />);

    // 4教科の症例カルテ全快進度（すべて0%なのでバー幅は0%であること）
    const subjectBars = screen.getAllByTestId(/^subject-progress-bar-/);
    expect(subjectBars.length).toBe(4);
    for (const bar of subjectBars) {
      expect(bar).toHaveStyle({ width: '0%' });
    }

    // 知識の処方箋: 0/182 (地理) は 0%、1/205 (政治・国際) は 8%に水増しされず約0.49%であること
    const chiriBar = screen.getByTestId('prescription-progress-bar-pokederu-shakai-chiri');
    expect(chiriBar).toHaveStyle({ width: '0%' });

    const seijiBar = screen.getByTestId('prescription-progress-bar-pokederu-shakai-seiji');
    const seijiWidth = parseFloat(seijiBar.style.width);
    expect(seijiWidth).toBeGreaterThan(0);
    expect(seijiWidth).toBeLessThan(1);

    // 14日間棒グラフの10問推奨ラインが maxDailyCount(最小15) のスケール (110 - 10/15*100 ≒ 43.33) と一致すること
    const targetLine = screen.getByTestId('daily-chart-target-line');
    const targetY = parseFloat(targetLine.getAttribute('y1') || '0');
    expect(targetY).toBeCloseTo(110 - (10 / 15) * 100, 1);
  });
});
