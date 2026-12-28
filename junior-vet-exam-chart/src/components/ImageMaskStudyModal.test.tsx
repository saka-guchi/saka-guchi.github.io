import '@testing-library/jest-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ImageMaskStudyModal } from './ImageMaskStudyModal';
import { POKEDERU_SHAKAI_DATA } from '../data/pokederu-shakai-seiji';
import { getRefBookSrsMap } from '../utils/reference-book-store';

vi.mock('../utils/sound-effects', () => ({
  sound: {
    playPop: vi.fn(),
    playChime: vi.fn(),
    playStamp: vi.fn(),
    playFanfare: vi.fn(),
  },
}));

vi.mock('../utils/progress-analytics', async importOriginal => {
  const actual = await importOriginal<typeof import('../utils/progress-analytics')>();
  return {
    ...actual,
    recordDailyStudyCompleted: vi.fn(() => Promise.resolve()),
  };
});

/**
 * 現在表示中のカードの全マスクを1タップずつめくって仮「◯」にするヘルパー
 */
function openAllCurrentCardMasks() {
  const masks = screen.getAllByTestId(/^mask-box-/);
  for (const m of masks) {
    if (m.getAttribute('aria-pressed') !== 'true') {
      fireEvent.click(m);
    }
  }
}

describe('ImageMaskStudyModal', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('初回は全マスクが未学習で、1タップで仮◯＋判定ミニバー表示、次タップで確定しつつ移動する', () => {
    render(<ImageMaskStudyModal bookId="pokederu-shakai-seiji" onClose={vi.fn()} />);

    expect(screen.getByTestId('card-progress-label')).toHaveTextContent('カード 1 / 5');
    const masks = screen.getAllByTestId(/^mask-box-/);
    expect(masks[0]).toHaveAttribute('data-status', 'unseen');
    expect(masks[0]).toHaveAttribute('aria-pressed', 'false');

    // 1タップで仮「◯」になり判定ミニバーが表示される
    fireEvent.click(masks[0]);
    expect(masks[0]).toHaveAttribute('data-status', 'session-good');
    expect(masks[0]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('mask-action-bar')).toBeInTheDocument();

    // 別のふせんをタップすると前のふせんは仮「◯」確定のまま次へ移動する
    fireEvent.click(masks[1]);
    expect(masks[0]).toHaveAttribute('data-status', 'session-good');
    expect(masks[1]).toHaveAttribute('data-status', 'session-good');
    expect(screen.getByTestId('mask-action-bar')).toBeInTheDocument();

    // ミニバーの ✕ を押すと不安状態になりミニバーが閉じる
    fireEvent.click(screen.getByTestId('mask-action-again'));
    expect(masks[1]).toHaveAttribute('data-status', 'session-again');
    expect(screen.queryByTestId('mask-action-bar')).not.toBeInTheDocument();
  });

  it('ぜんぶ見る／ぜんぶ隠すは表示プレビュー専用で成績・未めくり判定に一切関与しない', () => {
    render(<ImageMaskStudyModal bookId="pokederu-shakai-seiji" onClose={vi.fn()} />);

    const firstMask = screen.getAllByTestId(/^mask-box-/)[0];
    expect(firstMask).toHaveAttribute('data-status', 'unseen');

    // 👀 ぜんぶ見るで見た目上オープンになっても data-status は unseen のまま
    fireEvent.click(screen.getByTestId('reveal-all-masks-btn'));
    expect(firstMask).toHaveAttribute('aria-pressed', 'true');
    expect(firstMask).toHaveAttribute('data-status', 'unseen');
    expect(screen.getByTestId('mask-counter')).toHaveTextContent('覚えた 0');

    // 👀 ぜんぶ見る直後に「つぎのカードへ」を押しても未めくり確認ポップアップが表示される
    fireEvent.click(screen.getByTestId('next-card-btn'));
    expect(screen.getByTestId('unrevealed-confirm-modal')).toBeInTheDocument();

    // もどって続きをやるで留まる
    fireEvent.click(screen.getByTestId('unrevealed-stay-btn'));
    expect(screen.queryByTestId('unrevealed-confirm-modal')).not.toBeInTheDocument();

    // 🙈 ぜんぶ隠すで再マスクされても成績に影響なし
    fireEvent.click(screen.getByTestId('hide-all-masks-btn'));
    expect(firstMask).toHaveAttribute('aria-pressed', 'false');
    expect(firstMask).toHaveAttribute('data-status', 'unseen');
  });

  it('未めくり確認ポップアップで「このまま次へ進む」を選ぶとカードが不正解(again)で記録され、次回復帰時に◯は緑オープン・✕は黄ふせんになる', () => {
    render(<ImageMaskStudyModal bookId="pokederu-shakai-seiji" onClose={vi.fn()} />);

    const masks = screen.getAllByTestId(/^mask-box-/);
    // 1つ目を◯、2つ目を✕、残りは未めくりのまま次へ進む
    fireEvent.click(masks[0]);
    fireEvent.click(masks[1]);
    fireEvent.click(screen.getByTestId('mask-action-again'));

    fireEvent.click(screen.getByTestId('next-card-btn'));
    expect(screen.getByTestId('unrevealed-confirm-modal')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('unrevealed-proceed-btn'));

    // カード2へ進み、カード1は again (forgetCount=1) として記録されている
    expect(screen.getByTestId('card-progress-label')).toHaveTextContent('カード 2 / 5');
    const srsMap = getRefBookSrsMap('pokederu-shakai-seiji');
    const firstCardEntries = Object.values(srsMap);
    expect(firstCardEntries.length).toBe(1);
    expect(firstCardEntries[0].forgetCount).toBe(1);

    // 前のカードへ戻ると、1つ目は最初からオープン(mastered)、2つ目は黄ふせん(review)、3つ目は未学習(unseen)
    fireEvent.click(screen.getByTestId('imagemask-prev-card-btn'));
    const restoredMasks = screen.getAllByTestId(/^mask-box-/);
    expect(restoredMasks[0]).toHaveAttribute('data-status', 'mastered');
    expect(restoredMasks[0]).toHaveAttribute('aria-pressed', 'true');
    expect(restoredMasks[1]).toHaveAttribute('data-status', 'review');
    expect(restoredMasks[1]).toHaveAttribute('aria-pressed', 'false');
    if (restoredMasks.length > 2) {
      expect(restoredMasks[2]).toHaveAttribute('data-status', 'unseen');
    }
  });

  it('画面右端・左端・幅広マスクに応じてミニバーが最適な位置(right/left/bottom/top)に配置される', () => {
    // 1. 右端マスク (x + w > 70) と通常マスク (100 - (x + w) >= 30) を持つカード
    const cardWithRightMask = POKEDERU_SHAKAI_DATA.cards.find(
      c => c.masks.some(m => 100 - (m.x + m.w) < 30 && m.x >= 30) && c.masks.some(m => 100 - (m.x + m.w) >= 30)
    );
    expect(cardWithRightMask).toBeDefined();

    render(<ImageMaskStudyModal bookId="pokederu-shakai-seiji" onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId('toggle-section-picker-btn'));
    fireEvent.click(screen.getByTestId(`pick-section-${cardWithRightMask!.sectionId}`));

    const currentTitle = screen.getByTestId('current-card-title').textContent;
    const currentCard = POKEDERU_SHAKAI_DATA.cards.find(
      c => c.sectionId === cardWithRightMask!.sectionId && c.title === currentTitle
    );
    expect(currentCard).toBeDefined();

    const rightEdgeMask = currentCard!.masks.find(m => 100 - (m.x + m.w) < 30 && m.x >= 30);
    expect(rightEdgeMask).toBeDefined();
    fireEvent.click(screen.getByTestId(`mask-box-${rightEdgeMask!.id}`));
    expect(screen.getByTestId('mask-action-bar')).toHaveAttribute('data-placement', 'left');

    const normalMask = currentCard!.masks.find(m => 100 - (m.x + m.w) >= 30);
    expect(normalMask).toBeDefined();
    fireEvent.click(screen.getByTestId(`mask-box-${normalMask!.id}`));
    expect(screen.getByTestId('mask-action-bar')).toHaveAttribute('data-placement', 'right');

    // 2. 左右どちらも余白が狭い幅広マスク（例: pp-graph-02 の m1）では bottom または top へフォールバック
    const wideMaskCard = POKEDERU_SHAKAI_DATA.cards.find(
      c => c.sectionId === 'pinpoint-graph' && c.masks.some(m => m.x < 30 && 100 - (m.x + m.w) < 30)
    );
    expect(wideMaskCard).toBeDefined();
    fireEvent.click(screen.getByTestId('toggle-section-picker-btn'));
    fireEvent.click(screen.getByTestId('pick-section-pinpoint-graph'));

    // 該当カードが出るまで進める（最大5枚）
    let foundWide = false;
    for (let step = 0; step < 5; step++) {
      const title = screen.getByTestId('current-card-title').textContent;
      const card = POKEDERU_SHAKAI_DATA.cards.find(
        c => c.sectionId === wideMaskCard!.sectionId && c.title === title
      );
      const wideMask = card?.masks.find(m => m.x < 30 && 100 - (m.x + m.w) < 30);
      if (wideMask) {
        fireEvent.click(screen.getByTestId(`mask-box-${wideMask.id}`));
        const placement = screen.getByTestId('mask-action-bar').getAttribute('data-placement');
        expect(['bottom', 'top']).toContain(placement);
        foundWide = true;
        break;
      }
      fireEvent.click(screen.getByTestId('next-card-btn'));
      if (screen.queryByTestId('unrevealed-proceed-btn')) {
        fireEvent.click(screen.getByTestId('unrevealed-proceed-btn'));
      }
    }
    expect(foundWide).toBe(true);
  });

  it('全マスクオープンで進んだ後に前のカードへ戻って再確定しても goodCount が二重加算されない', () => {
    const onUpdate = vi.fn();
    render(<ImageMaskStudyModal bookId="pokederu-shakai-seiji" onClose={vi.fn()} onUpdate={onUpdate} />);

    // 1枚目: 全マスクオープン → 次へ（goodCount = 1）
    openAllCurrentCardMasks();
    fireEvent.click(screen.getByTestId('next-card-btn'));
    expect(screen.queryByTestId('unrevealed-confirm-modal')).not.toBeInTheDocument();
    expect(screen.getByTestId('card-progress-label')).toHaveTextContent('カード 2 / 5');

    // 前のカードへ戻ってもう一度確定しても goodCount が二重加算されない
    fireEvent.click(screen.getByTestId('imagemask-prev-card-btn'));
    fireEvent.click(screen.getByTestId('next-card-btn'));

    // 2〜4枚目も全マスクオープン（goodCount = 4）
    for (let i = 1; i < 4; i++) {
      openAllCurrentCardMasks();
      fireEvent.click(screen.getByTestId('next-card-btn'));
    }

    // 5枚目は未完了のまま進む（again）→ 二重加算がなければ必ず「5枚中 4 枚」になる
    fireEvent.click(screen.getByTestId('next-card-btn'));
    fireEvent.click(screen.getByTestId('unrevealed-proceed-btn'));

    expect(screen.getByTestId('imagemask-result-view')).toBeInTheDocument();
    expect(screen.getByText(/5枚完了/)).toBeInTheDocument();
    expect(screen.getByTestId('imagemask-result-view')).toHaveTextContent('5枚中 4 枚 バッチリ！');
    expect(onUpdate).toHaveBeenCalled();
  });

  it('単元えらびからピンポイント攻略編（よくでるグラフ）へ切り替えできる', () => {
    render(<ImageMaskStudyModal bookId="pokederu-shakai-seiji" onClose={vi.fn()} />);

    fireEvent.click(screen.getByTestId('toggle-section-picker-btn'));
    expect(screen.getByTestId('section-picker-view')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('pick-section-pinpoint-graph'));
    expect(screen.getByTestId('current-card-title').textContent).toContain('グラフ');
  });

  it('一問一答 全科で4教科の単元グループが表示され、理科セクションへ切り替えできる', () => {
    render(<ImageMaskStudyModal bookId="ichimon-itto-all" onClose={vi.fn()} />);

    expect(screen.queryByTestId('toggle-guide-btn')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('toggle-section-picker-btn'));
    expect(screen.getByText('🗾 社会')).toBeInTheDocument();
    expect(screen.getByText('🧪 理科')).toBeInTheDocument();
    expect(screen.getByText('📐 算数')).toBeInTheDocument();
    expect(screen.getByText('📖 国語')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('pick-section-rika-mono'));
    expect(screen.getByTestId('current-card-title').textContent).toContain('理科①');
  });

  it('ポケでる算数で早ワザ解法トグルが動作し、次のカード遷移時に自動リセットされる', () => {
    render(<ImageMaskStudyModal bookId="pokederu-sansu-hayawaza" onClose={vi.fn()} />);

    const guideBtn = screen.getByTestId('toggle-guide-btn');
    expect(guideBtn).toHaveTextContent('早ワザ解法を見る');
    expect(screen.getByTestId('mask-box-m1')).toBeInTheDocument();

    // 解法表示へ切り替え（マスクが消え、解法画像へ切り替わる）
    fireEvent.click(guideBtn);
    expect(guideBtn).toHaveTextContent('練習問題にもどる');
    expect(screen.queryByTestId('mask-box-m1')).not.toBeInTheDocument();
    expect(screen.getByTestId('guide-mode-banner')).toBeInTheDocument();

    // 次のカードへ進むと自動で練習問題表示に戻る（確認ポップアップ経由で進む）
    fireEvent.click(screen.getByTestId('next-card-btn'));
    fireEvent.click(screen.getByTestId('unrevealed-proceed-btn'));
    expect(screen.getByTestId('toggle-guide-btn')).toHaveTextContent('早ワザ解法を見る');
    expect(screen.getByTestId('mask-box-m1')).toBeInTheDocument();

    // 解法表示中に単元えらびから新規セッションを開始しても自動で練習問題表示に戻る
    fireEvent.click(screen.getByTestId('toggle-guide-btn'));
    expect(screen.getByTestId('guide-mode-banner')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('toggle-section-picker-btn'));
    fireEvent.click(screen.getByTestId('pick-section-all'));
    expect(screen.getByTestId('toggle-guide-btn')).toHaveTextContent('早ワザ解法を見る');
    expect(screen.getByTestId('mask-box-m1')).toBeInTheDocument();
  });

  it('リザルト画面のパーフェクト祝福メッセージに対象書籍名が表示される', () => {
    render(<ImageMaskStudyModal bookId="pokederu-sansu-hayawaza" onClose={vi.fn()} />);
    for (let i = 0; i < 5; i++) {
      openAllCurrentCardMasks();
      fireEvent.click(screen.getByTestId('next-card-btn'));
    }
    expect(screen.getByTestId('imagemask-result-view')).toHaveTextContent('ポケでる算数 早ワザ解法');
    expect(screen.getByTestId('imagemask-result-view')).not.toHaveTextContent('政治・国際');
  });
});
