import '@testing-library/jest-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ImageMaskStudyModal } from './ImageMaskStudyModal';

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

describe('ImageMaskStudyModal', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('マスクの個別タップ開閉と一括開閉（ぜんぶ見る／ぜんぶ隠す）が動作する', () => {
    render(<ImageMaskStudyModal bookId="pokederu-shakai-seiji" onClose={vi.fn()} />);

    expect(screen.getByTestId('card-progress-label')).toHaveTextContent('カード 1 / 5');
    const firstMask = screen.getByTestId('mask-box-m1');
    expect(firstMask).toHaveAttribute('aria-pressed', 'false');

    // 個別タップで開く
    fireEvent.click(firstMask);
    expect(firstMask).toHaveAttribute('aria-pressed', 'true');

    // ぜんぶ見るで全マスク解除
    fireEvent.click(screen.getByTestId('reveal-all-masks-btn'));
    expect(screen.getByTestId('mask-counter')).toHaveTextContent('かくし中: 0 /');

    // ぜんぶ隠すで再マスク
    fireEvent.click(screen.getByTestId('hide-all-masks-btn'));
    expect(firstMask).toHaveAttribute('aria-pressed', 'false');
  });

  it('5枚評価し終えるとリザルト画面が表示され忘却曲線に記録される', () => {
    const onUpdate = vi.fn();
    render(<ImageMaskStudyModal bookId="pokederu-shakai-seiji" onClose={vi.fn()} onUpdate={onUpdate} />);

    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByTestId('rate-good-btn'));
    }

    expect(screen.getByTestId('imagemask-result-view')).toBeInTheDocument();
    expect(screen.getByText(/5枚完了/)).toBeInTheDocument();
    expect(onUpdate).toHaveBeenCalled();
  });

  it('単元えらびからピンポイント攻略編（よくでるグラフ）へ切り替えできる', () => {
    render(<ImageMaskStudyModal bookId="pokederu-shakai-seiji" onClose={vi.fn()} />);

    fireEvent.click(screen.getByTestId('toggle-section-picker-btn'));
    expect(screen.getByTestId('section-picker-view')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('pick-section-pinpoint-graph'));
    expect(screen.getByTestId('current-card-title').textContent).toContain('グラフ');
  });
});
