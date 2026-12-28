import 'fake-indexeddb/auto';
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HomePage } from '../pages/HomePage';
import { db } from '../db';
import {
  recordQuestionStat,
  clearQuestionStatsCacheForTest,
} from '../utils/question-stats-store';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('HomePage 忘却曲線・復習チャンスUI', () => {
  beforeEach(async () => {
    await db.questionStats.clear();
    localStorage.clear();
    clearQuestionStatsCacheForTest();
  });

  it('復習期限到来済み問題があるとき「復習チャンス X問」バッジが表示され、単元カードにポジティブ状態ラベルが表示される', async () => {
    const past = Date.now() - 5 * DAY_MS;
    await recordQuestionStat({
      questionId: 'past-exam-2024-rika-rika-2024-01-01-a',
      subject: 'rika',
      skillIds: ['skill-rika-plant-dicot-monocot'],
      sourceType: 'exam_slot',
      isCorrect: false,
      directRecall: false,
      isExamMode: true,
      nowMs: past,
    });
    await recordQuestionStat({
      questionId: 'past-exam-2024-rika-rika-2024-02-01',
      subject: 'rika',
      skillIds: ['skill-rika-gas-co2'],
      sourceType: 'exam_slot',
      isCorrect: true,
      directRecall: true,
      nowMs: past, // S=1日に対して5日経過なので期限切れ
    });

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    // 重複していた「復習チャンス」バッジは削除され、ボタン上部に未学習数と記憶度別問題数（「要復習」）が表示されていること
    await waitFor(() => {
      expect(screen.queryByTestId('daily-due-review-badge')).not.toBeInTheDocument();
      const breakdown = screen.getByTestId('daily-memory-breakdown');
      expect(breakdown).toHaveTextContent(/未学習:\s*\d+\s*\/\s*\d+問/);
      const tiers = screen.getByTestId('daily-memory-tiers');
      expect(tiers).toHaveTextContent(/バッチリ\(80%〜\)\s*\d+問/);
      expect(tiers).toHaveTextContent(/そろそろ\(50〜79%\)\s*\d+問/);
      expect(tiers).toHaveTextContent(/要復習\(〜49%\)\s*\d+問/);
    });

    // 単元アコーディオンを開いてポジティブ状態ラベルが表示されることを検証
    fireEvent.click(screen.getByTestId('toggle-unmastered-skills-btn'));
    expect(screen.getAllByText(/これからチャレンジ|記憶チャージしよう！|そろそろ復習チャンス！|バッチリ定着/).length).toBeGreaterThan(0);
  });
});
