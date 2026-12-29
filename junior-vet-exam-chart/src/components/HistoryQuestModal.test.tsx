import '@testing-library/jest-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { HistoryQuestModal } from './HistoryQuestModal';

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

describe('HistoryQuestModal（4種ミックス＆日本×世界並列年表・8地方地図）', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('4種ミックスの1問目（時代仕分け）でネタバレなし関連ヒントと解答後7要素カードが表示される', () => {
    render(<HistoryQuestModal bookId="history-quest" sessionSize={4} onClose={vi.fn()} />);

    expect(screen.getByTestId('hq-progress-label')).toHaveTextContent('第 1 / 4 問');
    expect(screen.getByTestId('hq-kind-era-sort')).toBeInTheDocument();

    // 解答前は語呂や答えまとめカードが表示されていない
    expect(screen.queryByTestId('hq-answer-summary-card')).not.toBeInTheDocument();

    // 任意1タップで関連ヒント（人物・文化・世界・場所）が開き、語呂は含まれない
    fireEvent.click(screen.getByTestId('hq-show-hint-btn'));
    const hintBox = screen.getByTestId('quest-hint-content');
    expect(hintBox).toHaveTextContent('人物:');
    expect(hintBox).toHaveTextContent('文化:');
    expect(hintBox).toHaveTextContent('世界:');
    expect(hintBox).not.toHaveTextContent('語呂');

    // 時代選択肢のいずれかをタップすると7要素関連づけまとめカード（語呂含む）が出る
    const eraBtns = screen.getAllByTestId(/^hq-era-choice-/);
    fireEvent.click(eraBtns[0]);

    const summaryCard = screen.getByTestId('hq-answer-summary-card');
    expect(summaryCard).toBeInTheDocument();
    expect(screen.getByTestId('hq-summary-goro')).toHaveTextContent('語呂合わせ');
    expect(summaryCard).toHaveTextContent('年号：');
    expect(summaryCard).toHaveTextContent('文化：');
    expect(summaryCard).toHaveTextContent('場所：');
    expect(summaryCard).toHaveTextContent('世界：');
  });

  it('4問（C→D→E→F）を順番に解いてリザルト画面へ到達できる', () => {
    const onUpdate = vi.fn();
    render(<HistoryQuestModal bookId="history-quest" sessionSize={4} onClose={vi.fn()} onUpdate={onUpdate} />);

    // 1問目: C（時代仕分け）
    expect(screen.getByTestId('hq-kind-era-sort')).toBeInTheDocument();
    fireEvent.click(screen.getAllByTestId(/^hq-era-choice-/)[0]);
    fireEvent.click(screen.getByTestId('hq-next-btn'));

    // 2問目: D（年表差し込み）
    expect(screen.getByTestId('hq-kind-timeline-insert')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('hq-insert-slot-1'));
    fireEvent.click(screen.getByTestId('hq-next-btn'));

    // 3問目: E（ウソ発見）
    expect(screen.getByTestId('hq-kind-fake-news')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('hq-news-true-btn'));
    fireEvent.click(screen.getByTestId('hq-next-btn'));

    // 4問目: F（きっかけ推理）
    expect(screen.getByTestId('hq-kind-cause-infer')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('hq-cause-choice-0'));
    fireEvent.click(screen.getByTestId('hq-next-btn'));

    // リザルト画面
    expect(screen.getByTestId('hq-result-view')).toBeInTheDocument();
    expect(onUpdate).toHaveBeenCalled();
  });

  it('マイ年表＆日本地図ビューで「日本×世界並列年表」と「8地方日本地図」を切り替えられる', () => {
    render(<HistoryQuestModal bookId="history-quest" sessionSize={4} onClose={vi.fn()} />);

    fireEvent.click(screen.getByTestId('hq-toggle-atlas-btn'));
    expect(screen.getByTestId('hq-atlas-view')).toBeInTheDocument();
    // 時代の4グループガイドと中国王朝・世界史が表示されている
    expect(screen.getByText(/道具・お墓の時代/)).toBeInTheDocument();
    expect(screen.getAllByText(/同時代の世界・中国/).length).toBe(12);

    // 8地方日本地図タブへ切り替え
    fireEvent.click(screen.getByTestId('hq-atlas-tab-map'));
    expect(screen.getByTestId('hq-japan-map-view')).toBeInTheDocument();

    // 北海道・近畿・九州などをタップして詳細が切り替わる
    fireEvent.click(screen.getByTestId('hq-map-region-kinki'));
    expect(screen.getByText('📍 近畿地方の歴史')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('hq-map-region-kyushu'));
    expect(screen.getByText('📍 九州地方の歴史')).toBeInTheDocument();
  });

  it('initialView="atlas" 指定時はマイ年表＆日本地図が直接開くこと', () => {
    const onClose = vi.fn();
    render(
      <HistoryQuestModal bookId="history-quest" sessionSize={4} initialView="atlas" onClose={onClose} />
    );
    expect(screen.getByTestId('hq-atlas-view')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('hq-back-btn'));
    expect(onClose).toHaveBeenCalled();
  });
});
