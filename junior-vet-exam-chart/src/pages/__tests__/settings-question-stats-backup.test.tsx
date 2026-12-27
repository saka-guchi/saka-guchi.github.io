import 'fake-indexeddb/auto';
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SettingsPage } from '../SettingsPage';
import { db } from '../../db';
import {
  BACKFILL_FLAG_KEY,
  clearQuestionStatsCacheForTest,
  getQuestionStatsCache,
} from '../../utils/question-stats-store';

describe('SettingsPage questionStats バックアップ・復元・リセット', () => {
  beforeEach(async () => {
    await db.attempts.clear();
    await db.masteries.clear();
    await db.reviewSchedules.clear();
    await db.dailySessions.clear();
    await db.finalChallengeResults.clear();
    await db.questionStats.clear();
    localStorage.clear();
    clearQuestionStatsCacheForTest();
  });

  it('questionStatsを含むバックアップJSONをインポートすると復元されキャッシュにも反映される', async () => {
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    );

    const backupPayload = {
      app: 'junior-vet-exam-chart',
      attempts: [],
      masteries: [],
      questionStats: [
        {
          questionId: 'past-exam-2024-rika-rika-2024-01-01-a',
          subject: 'rika',
          skillIds: ['skill-rika-plant-dicot-monocot'],
          sourceType: 'exam_slot',
          label: '2024年度 理科 問1',
          attemptsCount: 3,
          correctCount: 2,
          recentResults: [false, true, true],
          consecutiveCorrect: 2,
          directRecallCount: 2,
          stabilityDays: 3,
          lastReviewedAt: Date.now() - 1000,
          nextReviewAt: Date.now() + 86400000,
          forgetCount: 1,
          examMistakePriority: false,
        },
      ],
    };

    const file = new File([JSON.stringify(backupPayload)], 'backup.json', {
      type: 'application/json',
    });
    const input = screen.getByTestId('import-history-input');
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(async () => {
      const saved = await db.questionStats.get('past-exam-2024-rika-rika-2024-01-01-a');
      expect(saved?.attemptsCount).toBe(3);
    });
    expect(getQuestionStatsCache()).toHaveLength(1);
  });

  it('Review Focus: questionStatsを含まない旧バックアップJSONでもエラーなく復元しバックフィルが走る', async () => {
    localStorage.setItem(BACKFILL_FLAG_KEY, '1');

    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    );

    const legacyPayload = {
      app: 'junior-vet-exam-chart',
      attempts: [
        {
          questionId: 'legacy-q-1',
          skillIds: ['skill-rika-gas-co2'],
          timestamp: Date.now() - 5000,
          response: 'choice',
          isCorrect: true,
          responseTimeMs: 5000,
          recallDelayMs: 0,
          choicesRevealed: false,
          hintCount: 0,
          masteryBefore: 0,
          masteryAfter: 0,
        },
      ],
      masteries: [],
    };

    const file = new File([JSON.stringify(legacyPayload)], 'legacy.json', {
      type: 'application/json',
    });
    fireEvent.change(screen.getByTestId('import-history-input'), {
      target: { files: [file] },
    });

    await waitFor(async () => {
      const rebuilt = await db.questionStats.get('legacy-q-1');
      expect(rebuilt?.attemptsCount).toBe(1);
    });
  });

  it('Important 1: 既存questionStatsが1件以上ある状態でも旧バックアップJSON復元時にforceRebuildで再構築される', async () => {
    await db.questionStats.put({
      questionId: 'already-existing-q',
      subject: 'rika',
      skillIds: [],
      sourceType: 'curriculum',
      attemptsCount: 1,
      correctCount: 1,
      recentResults: [true],
      consecutiveCorrect: 1,
      directRecallCount: 1,
      stabilityDays: 1,
      lastReviewedAt: Date.now(),
      nextReviewAt: Date.now() + 10000,
      forgetCount: 0,
      examMistakePriority: false,
    });
    localStorage.setItem(BACKFILL_FLAG_KEY, '1');

    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    );

    const legacyPayload = {
      app: 'junior-vet-exam-chart',
      attempts: [
        {
          questionId: 'legacy-q-from-backup',
          skillIds: ['skill-rika-gas-co2'],
          timestamp: Date.now() - 5000,
          response: 'choice',
          isCorrect: true,
          responseTimeMs: 5000,
          recallDelayMs: 0,
          choicesRevealed: false,
          hintCount: 0,
          masteryBefore: 0,
          masteryAfter: 0,
        },
      ],
      masteries: [],
    };

    const file = new File([JSON.stringify(legacyPayload)], 'legacy2.json', {
      type: 'application/json',
    });
    fireEvent.change(screen.getByTestId('import-history-input'), {
      target: { files: [file] },
    });

    await waitFor(async () => {
      const rebuilt = await db.questionStats.get('legacy-q-from-backup');
      expect(rebuilt?.attemptsCount).toBe(1);
    });
  });

  it('学習履歴リセットでquestionStats・バックフィルフラグ・定着度タイムスタンプがすべて削除される', async () => {
    await db.questionStats.put({
      questionId: 'q-to-reset',
      subject: 'rika',
      skillIds: ['skill-rika-gas-co2'],
      sourceType: 'curriculum',
      attemptsCount: 1,
      correctCount: 1,
      recentResults: [true],
      consecutiveCorrect: 1,
      directRecallCount: 1,
      stabilityDays: 1,
      lastReviewedAt: Date.now(),
      nextReviewAt: Date.now() + 10000,
      forgetCount: 0,
      examMistakePriority: false,
    });
    localStorage.setItem(BACKFILL_FLAG_KEY, '1');
    localStorage.setItem('junior_vet_memory_retention_ts_skill-rika-gas-co2', String(Date.now()));

    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    );

    const resetBtn = screen.getByTestId('reset-history-btn');
    fireEvent.click(resetBtn); // 確認ステップ
    fireEvent.click(resetBtn); // 実行

    await waitFor(async () => {
      expect(await db.questionStats.count()).toBe(0);
    });
    expect(localStorage.getItem(BACKFILL_FLAG_KEY)).toBeNull();
    expect(localStorage.getItem('junior_vet_memory_retention_ts_skill-rika-gas-co2')).toBeNull();
  });
});
