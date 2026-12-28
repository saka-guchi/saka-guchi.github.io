import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { HomePage } from '../../src/pages/HomePage';
import { MentalCarePage } from '../../src/pages/MentalCarePage';
import { ParentDashboardModal } from '../../src/components/ParentDashboardModal';

vi.mock('../../src/utils/version-checker', () => ({
  checkForAppUpdate: vi.fn().mockResolvedValue({ hasUpdate: false, isOnline: true }),
  isNetworkConnected: () => true,
}));

describe('こころの相談室・メンタルケア学習機能 総合結合テスト', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(async () => {
    cleanup();
    vi.clearAllTimers();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  it('ホーム画面のヘッダーボタンおよびバナーからこころの相談室全画面ページへ遷移でき、戻るボタンで復帰できること', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/mental-care" element={<MentalCarePage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('today-study-card')).toBeInTheDocument();
    });

    // ヘッダーボタンから全画面へ遷移
    const headerBtn = screen.getByTestId('header-mental-care-btn');
    expect(headerBtn).toBeInTheDocument();
    fireEvent.click(headerBtn);

    expect(screen.getByTestId('mental-care-page')).toBeInTheDocument();
    expect(screen.getByText('🐾 こころの相談室・マインドカルテ')).toBeInTheDocument();

    // 左上統一の戻るボタン（ヤコブの法則・ルール⑮）でホームに戻る
    const backBtn = screen.getByTestId('mental-care-back-btn');
    fireEvent.click(backBtn);
    expect(screen.queryByTestId('mental-care-page')).not.toBeInTheDocument();
    expect(screen.getByTestId('today-study-card')).toBeInTheDocument();

    // ヘッダーボタンから再度全画面へ遷移できること
    const reHeaderBtn = screen.getByTestId('header-mental-care-btn');
    fireEvent.click(reHeaderBtn);
    expect(screen.getByTestId('mental-care-page')).toBeInTheDocument();

    // 画面下部ハイブリッド戻るボタンでホームに戻る
    const bottomBackBtn = screen.getByTestId('mental-care-bottom-back-btn');
    fireEvent.click(bottomBackBtn);
    expect(screen.queryByTestId('mental-care-page')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('today-study-card')).toBeInTheDocument();
    });
  });

  it('こころのお天気チェックインが動作し、フィードバックが表示されること', async () => {
    render(
      <MemoryRouter>
        <MentalCarePage />
      </MemoryRouter>
    );

    expect(screen.getByTestId('weather-checkin-bar')).toBeInTheDocument();

    // ひとことメモが最初から表示されており入力できること
    expect(screen.getByText('💬 ひとことメモを書く（任意）')).toBeInTheDocument();
    const memoInput = screen.getByTestId('checkin-memo-input');
    expect(memoInput).toBeInTheDocument();
    fireEvent.change(memoInput, { target: { value: '今日はちょっと疲れた' } });

    // 「おうちの人に見える」「今日は伝えない」の選択肢が切り替えられること
    const shareBtn = screen.getByTestId('toggle-share-parent');
    const privateBtn = screen.getByTestId('toggle-private-parent');
    expect(shareBtn).toBeInTheDocument();
    expect(privateBtn).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(privateBtn);
    });

    const rainBtn = screen.getByTestId('weather-btn-rainy');
    await act(async () => {
      fireEvent.click(rainBtn);
    });

    expect(screen.getByTestId('weather-toast')).toBeInTheDocument();
    expect(screen.getByText(/お天気を記録したよ！/)).toBeInTheDocument();
  });

  it('タブ1: モヤモヤ仕分けパズルでカードの仕分けと自由追加が正常に動作すること', async () => {
    render(
      <MemoryRouter>
        <MentalCarePage />
      </MemoryRouter>
    );

    // 最初のカード（先生の贔屓）が表示されていることを確認
    expect(screen.getByText(/先生が男子ばかり褒めたり贔屓/)).toBeInTheDocument();

    // 「まわりの箱（変えられない）」へ仕分け
    const btnSortOthers = screen.getByTestId('btn-sort-others');
    await act(async () => {
      fireEvent.click(btnSortOthers);
    });

    // 解説フィードバックが表示され、まわりの箱にチップが入ること
    expect(screen.getByText(/相手の課題/)).toBeInTheDocument();

    // 【重要】クリック後に例題が次のカード（模試の時間）へ正しく切り替わっていることを検証（固定ハードコードの根絶）
    expect(screen.getByText(/模試の時間が足りなくて/)).toBeInTheDocument();
    expect(screen.getByText(/例題 2 \/ 9/)).toBeInTheDocument();

    // 独自のモヤモヤ自由追加フォームのテスト（最初から表示されるテキストエリア）
    expect(screen.getByText('🌱 今日できる「小さな一歩」も一緒にメモする（任意）')).toBeInTheDocument();
    const input = screen.getByTestId('input-custom-sort-text');
    const nextStepInput = screen.getByTestId('input-custom-sort-next-step');
    expect(nextStepInput).toBeInTheDocument();

    fireEvent.change(input, { target: { value: '友達から返事が遅くて不安' } });
    fireEvent.change(nextStepInput, { target: { value: '深呼吸して待ってみる' } });
    const addBtn = screen.getByTestId('btn-box-myself');
    await act(async () => {
      fireEvent.click(addBtn);
    });

    expect(screen.getByText(/友達から返事が遅くて不安/)).toBeInTheDocument();
    expect(screen.getByText(/一歩: 深呼吸して待ってみる/)).toBeInTheDocument();

    // 箱の移動テスト（別の箱へ移動できること）
    const moveHelpButtons = screen.getAllByText("🔵 手伝ってもらうへ");
    expect(moveHelpButtons.length).toBeGreaterThan(0);
    await act(async () => {
      fireEvent.click(moveHelpButtons[0]);
    });

    // カードの取り消し・キャンセルテスト（✕ボタンでカードを削除できること）
    const deleteButtons = screen.getAllByLabelText("このカードを取り消す");
    const initialDeleteBtnCount = deleteButtons.length;
    await act(async () => {
      fireEvent.click(deleteButtons[0]);
    });
    expect(screen.getAllByLabelText("このカードを取り消す").length).toBe(initialDeleteBtnCount - 1);
  });

  it('タブ2: お守りコーピング図鑑でガチャ、マイお守り登録、お試しフィードバックが動作すること', async () => {
    render(
      <MemoryRouter>
        <MentalCarePage />
      </MemoryRouter>
    );

    // コーピングタブに切り替え
    const tabCoping = screen.getByTestId('tab-coping');
    await act(async () => {
      fireEvent.click(tabCoping);
    });

    // コーピングレシピが表示されていること
    expect(screen.getByText(/冷たいお水をゆっくり一口飲む/)).toBeInTheDocument();

    // ガチャボタンのクリック
    const gachaBtn = screen.getByTestId('btn-coping-gacha');
    await act(async () => {
      fireEvent.click(gachaBtn);
    });

    // マイお守り登録トグル（cope-2を登録）
    const saveBtn = screen.getByTestId('save-coping-cope-2');
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    // マイお守りフィルター
    const filterSavedBtn = screen.getByTestId('filter-saved-coping');
    await act(async () => {
      fireEvent.click(filterSavedBtn);
    });
    expect(screen.getAllByText(/いらない紙を思いっきりビリビリ破く/)[0]).toBeInTheDocument();

    // やってみたボタン
    const tryButtons = screen.getAllByText('✨ やってみた！');
    await act(async () => {
      fireEvent.click(tryButtons[0]);
    });
    expect(screen.getByText(/試したね！えらい！/)).toBeInTheDocument();
  });

  it('タブ3: 哲学対話ノートで対話シナリオが進行し、こころの処方箋が受け取れること', async () => {
    render(
      <MemoryRouter>
        <MentalCarePage />
      </MemoryRouter>
    );

    // 哲学対話タブに切り替え
    const tabPhilosophy = screen.getByTestId('tab-philosophy');
    await act(async () => {
      fireEvent.click(tabPhilosophy);
    });

    // 4つのテーマが表示されていること（文献ベースの怒りと一次感情トピックを含む）
    expect(screen.getByText(/「えこひいき」って、なんでこんなにモヤモヤするんだろう？/)).toBeInTheDocument();
    expect(screen.getByText(/「学校を休む」って、いけないことなのかな？/)).toBeInTheDocument();
    expect(screen.getByText(/「みんなと仲良く」って、本当にしなきゃいけないの？/)).toBeInTheDocument();
    expect(screen.getByText(/「怒り」のうしろに隠れている、本当の気持ちって？/)).toBeInTheDocument();

    // ステップ1の選択肢をクリック
    const choiceBtn0 = screen.getByTestId('choice-btn-0');
    await act(async () => {
      fireEvent.click(choiceBtn0);
    });

    // リアクションカードが表示されること
    expect(screen.getByTestId('reaction-card')).toBeInTheDocument();

    // 次のステップへ進む
    const nextBtn1 = screen.getByTestId('btn-next-step');
    await act(async () => {
      fireEvent.click(nextBtn1);
    });

    // ステップ2の選択肢をクリック
    const choiceBtnStep2 = screen.getByTestId('choice-btn-0');
    await act(async () => {
      fireEvent.click(choiceBtnStep2);
    });
    const nextBtn2 = screen.getByTestId('btn-next-step');
    await act(async () => {
      fireEvent.click(nextBtn2);
    });

    // ステップ3の選択肢をクリック
    const choiceBtnStep3 = screen.getByTestId('choice-btn-0');
    await act(async () => {
      fireEvent.click(choiceBtnStep3);
    });
    const nextBtn3 = screen.getByTestId('btn-next-step');
    await act(async () => {
      fireEvent.click(nextBtn3);
    });

    // 処方箋カードが表示されること
    expect(screen.getByTestId('prescription-card')).toBeInTheDocument();
    expect(screen.getByText(/こころの処方箋/)).toBeInTheDocument();
  });

  it('親向け画面（指導医ログ）の「こころの見守り処方箋」タブでお天気サイン・親のアクションチェックリストが動作すること', async () => {
    // 子どもがお天気「あめ」を記録した状態を模倣
    localStorage.setItem(
      'junior_vet_mental_today_checkin',
      JSON.stringify({
        date: '2026-11-02',
        weather: 'rainy',
        weatherLabel: 'あめ（つらい・心が雨降り）',
      })
    );

    const { unmount } = render(<ParentDashboardModal onClose={() => {}} />);

    // 「こころの見守り処方箋」タブをクリック
    const tabMental = screen.getByTestId('parent-tab-mental');
    expect(tabMental).toBeInTheDocument();
    fireEvent.click(tabMental);

    // お子さんのこころのお天気サインカードが表示されていること
    expect(screen.getByTestId('child-mental-forecast-card')).toBeInTheDocument();
    expect(screen.getByText(/あめ（つらい・心が雨降り）/)).toBeInTheDocument();

    // 「コミュニケーション」タブをクリック
    const tabAdvice = screen.getByTestId('parent-tab-advice');
    expect(tabAdvice).toBeInTheDocument();
    fireEvent.click(tabAdvice);

    // 今日かけたい言葉カード（ミケちゃんのほめ言葉最適化カード）とNGワードカードが表示されていること
    expect(screen.getByTestId('recommended-phrases-card')).toBeInTheDocument();
    expect(screen.getByTestId('ng-words-card')).toBeInTheDocument();

    // 家庭ケアアクションのチェックリストをクリックして完了状態にすること
    const careItem = screen.getByTestId('parent-action-item-rainy-care-1');
    expect(careItem).toBeInTheDocument();
    fireEvent.click(careItem);

    // 完了トーストが表示されること
    expect(screen.getByTestId('parent-action-done-toast')).toBeInTheDocument();
    expect(screen.getByText(/ナイスサポート！お子さんの心の安全基地が守られました/)).toBeInTheDocument();
    unmount();
  });
});
