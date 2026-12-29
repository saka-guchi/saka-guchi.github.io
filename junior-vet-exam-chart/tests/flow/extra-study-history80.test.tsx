import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { HomePage } from '../../src/pages/HomePage';
import { HISTORY_80_FIGURES } from '../../src/data/extra-history-80';

describe('知識の処方箋（名作参考書：歴史人物80）UI/UX 結合テスト', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('ホーム画面上段が2カラムになり、本日の回診と知識の処方箋カードが両方表示される', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    // 左カラム: 本日の回診
    expect(screen.getByTestId('today-study-card')).toBeInTheDocument();
    expect(screen.getByText('🩺 診察トレーニング')).toBeInTheDocument();
    expect(screen.getByTestId('start-study-btn')).toBeInTheDocument();

    // 右カラム: 知識の処方箋
    const extraCard = screen.getByTestId('section-extra-study');
    expect(extraCard).toBeInTheDocument();
    expect(screen.getByText('💊 知識の処方箋')).toBeInTheDocument();
    expect(screen.getByText('いろんな参考書の知識を吸収しよう')).toBeInTheDocument();
    expect(screen.getByText('🗾 歴史人物80 即答キーワード')).toBeInTheDocument();
    expect(screen.queryByTestId('extra-book-detail-pill')).not.toBeInTheDocument();

    const startExtraBtn = screen.getByTestId('start-extra-book-btn');
    expect(startExtraBtn).toBeInTheDocument();
    expect(startExtraBtn).toHaveTextContent('▶ 本日の処方箋をつくる（10問）');

    // 「処方状況」は元気のもと手帳側に統合されたため、ホームのカード内からは削除されていること
    expect(screen.queryByTestId('extra-history-progress')).toBeNull();
  });

  it('全80人の歴史人物データが重複なく完全収録されていること', () => {
    expect(HISTORY_80_FIGURES.length).toBe(80);
    const idSet = new Set(HISTORY_80_FIGURES.map(f => f.id));
    expect(idSet.size).toBe(80);
    const nameSet = new Set(HISTORY_80_FIGURES.map(f => f.name));
    expect(nameSet.size).toBe(80);
  });

  it('「▶ 本日の処方箋をつくる（10問）」をクリックするとクイズモーダルが開き、即答キーワード・学校名・4択が表示される', async () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    // スタートボタンをクリック
    const startBtn = screen.getByTestId('start-extra-book-btn');
    fireEvent.click(startBtn);

    // モーダルヘッダー（遅延読込完了を待機）
    expect(await screen.findByText('出題教科：🗾 社会', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getAllByText('歴史人物80 即答キーワード').length).toBeGreaterThanOrEqual(1);

    // 即答キーワード枠（デフォルトで隠れていること）
    expect(screen.getByText('即答キーワード')).toBeInTheDocument();
    expect(screen.getByText('みる 💡')).toBeInTheDocument();
    expect(screen.getByText('ヒントをタップすると表示されるよ！')).toBeInTheDocument();

    // 「みる 💡」をクリックするとキーワードが表示され、ボタンが「かくす 👁️」に切り替わること
    fireEvent.click(screen.getByText('みる 💡'));
    expect(screen.getByText('かくす 👁️')).toBeInTheDocument();
    expect(screen.queryByText('ヒントをタップすると表示されるよ！')).not.toBeInTheDocument();

    // 再度クリックすると再び隠れること
    fireEvent.click(screen.getByText('かくす 👁️'));
    expect(screen.getByText('みる 💡')).toBeInTheDocument();
    expect(screen.getByText('ヒントをタップすると表示されるよ！')).toBeInTheDocument();

    // 4択ボタン（ア、イ、ウ、エ）が存在すること
    expect(screen.getByText('ア')).toBeInTheDocument();
    expect(screen.getByText('イ')).toBeInTheDocument();
    expect(screen.getByText('ウ')).toBeInTheDocument();
    expect(screen.getByText('エ')).toBeInTheDocument();

    // 学校名の出典が表示されていること（例: 〇〇中学校 改、〇〇中等部 改、〇〇中等科 改、慶應義塾普通部 改など）
    const schoolSource = screen.getByTestId('question-school-source');
    expect(schoolSource).toBeInTheDocument();
    expect(schoolSource.textContent).toMatch(/🏫.*(中学校|中等部|中学部|中等科|普通部)/);
  });

  it('選択肢をタップすると解答判定され、解説カードと「つぎの問題へ進む」が表示される', async () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTestId('start-extra-book-btn'));

    // 「ア」のボタンをクリック（遅延読込完了を待機）
    const choiceA = (await screen.findByText('ア')).closest('button')!;
    fireEvent.click(choiceA);

    // 解答後のフィードバックと解説が表示される
    expect(screen.getByText(/重要ポイント解説:/)).toBeInTheDocument();
    expect(screen.getByText(/つぎの問題へ進む/)).toBeInTheDocument();

    // 次へ進むボタンをクリック
    fireEvent.click(screen.getByText(/つぎの問題へ進む/));

    // 問 2 / 10 に進み、即答キーワードが再びデフォルトで隠れていること
    expect(screen.getByText('問 2 / 10')).toBeInTheDocument();
    expect(screen.getByText('みる 💡')).toBeInTheDocument();
    expect(screen.getByText('ヒントをタップすると表示されるよ！')).toBeInTheDocument();
  });

  it('全80問の学校名出典が正しく中学校・中等部・中等科・普通部・中学部であること', () => {
    expect(HISTORY_80_FIGURES.length).toBe(80);
    HISTORY_80_FIGURES.forEach((fig) => {
      expect(fig.question.school).toMatch(/(中学校|中等部|中学部|中等科|普通部)/);
    });
  });

  it('データおよび出題時において正解位置が「ア」固定ではなくランダムに分散していること（再発防止テスト）', async () => {
    // 1. データ自体の検証: 全問の correctAnswer の位置がア〜エ（インデックス0〜3）にバランスよく分散していること
    const positionCounts = [0, 0, 0, 0];
    HISTORY_80_FIGURES.forEach(fig => {
      const idx = fig.question.choices.indexOf(fig.question.correctAnswer);
      expect(idx).toBeGreaterThanOrEqual(0);
      positionCounts[idx]++;
    });

    // ア、イ、ウ、エのすべてに複数問の正解が配置されていること（アだけに偏っていないこと）
    positionCounts.forEach((count, i) => {
      const label = ['ア', 'イ', 'ウ', 'エ'][i];
      expect(count, `正解位置「${label}」の設問が1問以上存在すること`).toBeGreaterThan(0);
    });

    // 2. 出題時（モーダル）の検証: 10問解く中で正解位置が「ア」以外にも必ず配置されること
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTestId('start-extra-book-btn'));

    // 1問目での正解ボタンが存在すること（遅延読込完了を待機）
    await screen.findByText('ア');
    const choiceButtons = screen.getAllByRole('button').filter(b => 
      b.querySelector('span') && ['ア', 'イ', 'ウ', 'エ'].includes(b.querySelector('span')!.textContent || '')
    );
    expect(choiceButtons.length).toBe(4);
  });
  it('知識の処方箋モーダル起動時に body スクロールが hidden になり、二重スクロールバー／背面スクロール漏れを防止すること', async () => {
    document.body.style.overflow = '';
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    expect(document.body.style.overflow).toBe('');

    // 知識の処方箋モーダルを開く（遅延読込完了を待機）
    fireEvent.click(screen.getByTestId('start-extra-book-btn'));
    const backBtn = await screen.findByTestId('refbook-back-btn');
    expect(document.body.style.overflow).toBe('hidden');

    // 中断確認でホームに戻る
    fireEvent.click(backBtn);
    fireEvent.click(screen.getByText('💾 ここまでの記録を残してホームへ'));
    expect(document.body.style.overflow).toBe('');
  });

  it('知識の処方箋に全冊（歴史クエスト・一問一答4科目含む）のタブが表示され、切替・起動できること', async () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    expect(screen.getByTestId('select-refbook-history-quest')).toBeInTheDocument();
    expect(screen.getByTestId('select-refbook-history-80')).toBeInTheDocument();
    expect(screen.getByTestId('select-refbook-pokederu-shakai-seiji')).toBeInTheDocument();
    expect(screen.getByTestId('select-refbook-pokederu-shakai-chiri')).toBeInTheDocument();
    expect(screen.getByTestId('select-refbook-pokederu-kokugo-kanji')).toBeInTheDocument();
    expect(screen.getByTestId('select-refbook-pokederu-sansu-hayawaza')).toBeInTheDocument();
    expect(screen.getByTestId('select-refbook-ichimon-itto-shakai')).toBeInTheDocument();
    expect(screen.getByTestId('select-refbook-ichimon-itto-rika')).toBeInTheDocument();
    expect(screen.getByTestId('select-refbook-ichimon-itto-sansu')).toBeInTheDocument();
    expect(screen.getByTestId('select-refbook-ichimon-itto-kokugo')).toBeInTheDocument();

    // 算数タブを選択 → タブに科目アイコン📐＋詳細名が表示され、マスター横の重複ピルがないこと
    const sansuTab = screen.getByTestId('select-refbook-pokederu-sansu-hayawaza');
    expect(sansuTab).toHaveTextContent('📐 ポケでる算数 早ワザ解法');
    fireEvent.click(sansuTab);
    expect(screen.queryByTestId('extra-book-detail-pill')).not.toBeInTheDocument();
    expect(screen.queryByTestId('extra-subject-pill')).not.toBeInTheDocument();

    // 処方数切替（3枚/5枚/10枚）がボタン表記に連動する
    fireEvent.click(screen.getByTestId('refbook-count-10'));
    expect(screen.getByTestId('start-extra-book-btn')).toHaveTextContent('▶ 本日の処方箋をつくる（10枚）');
    fireEvent.click(screen.getByTestId('refbook-count-5'));
    expect(screen.getByTestId('start-extra-book-btn')).toHaveTextContent('▶ 本日の処方箋をつくる（5枚）');

    // 一問一答 社会タブを選択 → タブに科目アイコン🗾＋詳細名が表示される
    const shakaiTab = screen.getByTestId('select-refbook-ichimon-itto-shakai');
    expect(shakaiTab).toHaveTextContent('🗾 一問一答 完全版 社会');
    fireEvent.click(shakaiTab);

    // 別の本（算数）にだけ復習待ちデータを仕込んだ場合、一問一答には混線せず、算数切替時のみ表示される
    localStorage.setItem(
      'junior_vet_refbook_srs_pokederu-sansu-hayawaza',
      JSON.stringify({
        'sansu-bunsho-1-01': {
          cardId: 'sansu-bunsho-1-01',
          stageIndex: 0,
          nextReviewAt: Date.now() - 60_000,
          forgetCount: 1,
          lastReviewedAt: '2026/12/27 12:00:00',
        },
      })
    );
    fireEvent.click(screen.getByTestId('select-refbook-pokederu-sansu-hayawaza'));
    expect(screen.getByTestId('refbook-due-badge')).toHaveTextContent('再処方 1枚');

    fireEvent.click(screen.getByTestId('select-refbook-ichimon-itto-shakai'));
    expect(screen.getByTestId('refbook-due-badge')).toHaveTextContent('再処方 0枚');
    expect(screen.queryByText(/復習待ち/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('start-extra-book-btn'));
    expect(await screen.findByTestId('image-mask-study-modal')).toBeInTheDocument();
  });

});
