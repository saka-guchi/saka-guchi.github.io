import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QuestionStatsPanel } from '../QuestionStatsPanel';
import type { QuestionStat } from '../../types';

const DAY_MS = 24 * 60 * 60 * 1000;
const BASE_TIME = Date.UTC(2026, 11, 27, 0, 0, 0);

const SAMPLE_STATS: QuestionStat[] = [
  {
    questionId: 'past-exam-2024-rika-rika-2024-01-01-a',
    subject: 'rika',
    skillIds: ['skill-rika-plant-dicot-monocot'],
    sourceType: 'exam_slot',
    label: '2024年度 安田学園 理科 大問1 問1[ア]',
    attemptsCount: 5,
    correctCount: 2,
    recentResults: [false, false, true, false, true],
    consecutiveCorrect: 1,
    directRecallCount: 1,
    stabilityDays: 0.5,
    lastReviewedAt: BASE_TIME - DAY_MS,
    nextReviewAt: BASE_TIME - 1000,
    forgetCount: 3,
    examMistakePriority: true,
  },
  {
    questionId: 'refbook-pokederu-shakai-seiji-pk-01-01-L',
    subject: 'shakai',
    skillIds: [],
    sourceType: 'refbook',
    label: '日本国憲法の三原則',
    attemptsCount: 2,
    correctCount: 1,
    recentResults: [false, true],
    consecutiveCorrect: 1,
    directRecallCount: 1,
    stabilityDays: 3,
    lastReviewedAt: BASE_TIME - 2 * DAY_MS,
    nextReviewAt: BASE_TIME - 1000,
    forgetCount: 1,
    examMistakePriority: false,
  },
  {
    questionId: 'q-sansu-strong',
    subject: 'sansu',
    skillIds: ['skill-sansu-calc-order'],
    sourceType: 'curriculum',
    label: '計算のきまり',
    attemptsCount: 4,
    correctCount: 4,
    recentResults: [true, true, true, true],
    consecutiveCorrect: 4,
    directRecallCount: 4,
    stabilityDays: 35,
    lastReviewedAt: BASE_TIME - 1000,
    nextReviewAt: BASE_TIME + 12 * DAY_MS,
    forgetCount: 0,
    examMistakePriority: false,
  },
];

describe('QuestionStatsPanel 保護者カルテ問題別正答率＆弱点ランキング', () => {
  it('サマリー指標・累計正答率・直近○×履歴・フィルター・特訓/参考書導線が動作する', () => {
    const onInspectQuestion = vi.fn();
    const onOpenRefBook = vi.fn();

    render(
      <QuestionStatsPanel
        stats={SAMPLE_STATS}
        onInspectQuestion={onInspectQuestion}
        onOpenRefBook={onOpenRefBook}
        nowMs={BASE_TIME}
      />
    );

    // サマリー指標
    expect(screen.getByTestId('qstats-summary-total')).toHaveTextContent('3');
    expect(screen.getByTestId('qstats-summary-due')).toHaveTextContent('2');
    expect(screen.getByTestId('qstats-summary-exam-miss')).toHaveTextContent('1');

    // 累計正答率表記
    expect(screen.getByText('2/5 (40%)')).toBeInTheDocument();
    expect(screen.getByText('4/4 (100%)')).toBeInTheDocument();

    // 通常・過去問行の「この問題を特訓」ボタン
    fireEvent.click(screen.getByTestId('qstats-inspect-past-exam-2024-rika-rika-2024-01-01-a'));
    expect(onInspectQuestion).toHaveBeenCalledWith('past-exam-2024-rika-rika-2024-01-01-a');

    // refbook行の「知識の処方箋で復習」ボタン
    fireEvent.click(screen.getByTestId('qstats-refbook-refbook-pokederu-shakai-seiji-pk-01-01-L'));
    expect(onOpenRefBook).toHaveBeenCalledWith('pokederu-shakai-seiji');

    // 過去問ミスフィルターで1件に絞られる
    fireEvent.click(screen.getByTestId('qstats-filter-exam_miss'));
    expect(screen.getAllByTestId(/^qstats-row-/)).toHaveLength(1);

    // 教科フィルター（算数）＋すべてで1件
    fireEvent.click(screen.getByTestId('qstats-filter-all'));
    fireEvent.click(screen.getByTestId('qstats-subject-sansu'));
    expect(screen.getAllByTestId(/^qstats-row-/)).toHaveLength(1);
    expect(screen.getByText('計算のきまり')).toBeInTheDocument();
  });

  it('Important 2: ALL_CURRICULUM_QUESTIONSに存在しないIDでは「この問題を特訓」ボタンを表示しない', () => {
    const onInspectQuestion = vi.fn();
    render(
      <QuestionStatsPanel
        stats={[
          {
            questionId: 'non-existent-legacy-id',
            subject: 'rika',
            skillIds: [],
            sourceType: 'curriculum',
            label: '未登録問題',
            attemptsCount: 1,
            correctCount: 0,
            recentResults: [false],
            consecutiveCorrect: 0,
            directRecallCount: 0,
            stabilityDays: 0.5,
            lastReviewedAt: BASE_TIME,
            nextReviewAt: BASE_TIME,
            forgetCount: 1,
            examMistakePriority: false,
          },
        ]}
        onInspectQuestion={onInspectQuestion}
        nowMs={BASE_TIME}
      />
    );

    expect(screen.queryByTestId('qstats-inspect-non-existent-legacy-id')).toBeNull();
  });
});
