import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { generateParentGuidance } from '../../src/utils/mental-care/parent-prescription';
import { isBackupTargetLocalStorageKey } from '../../src/pages/SettingsPage';
import { useAppStore } from '../../src/store/appStore';
import { sound } from '../../src/utils/sound-effects';
import {
  getMemoryRetention,
  recordFlashcardMissed,
  boostMemoryRetention,
} from '../../src/utils/memory-retention';
import {
  clearQuestionStatsCacheForTest,
  recordQuestionStat,
} from '../../src/utils/question-stats-store';
import { ScratchPadCanvas } from '../../src/components/ScratchPadCanvas';
import { QuestionRenderer } from '../../src/components/formats/QuestionRenderer';
import { ExamReviewPage } from '../../src/components/final-challenge/ExamReviewPage';
import type { SampleQuestion } from '../../src/data/sample-data';

describe('Tier 1 Audit Fixes (v1.51.0)', () => {
  beforeEach(() => {
    localStorage.clear();
    clearQuestionStatsCacheForTest();
    document.documentElement.removeAttribute('data-font-size');
  });

  afterEach(async () => {
    cleanup();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  it('M-9: parent-prescription careAction IDs are unique across all weather states', () => {
    const weathers = ['storm', 'rainy', 'cloudy', 'sunny'] as const;
    const allIds = weathers.flatMap((w) =>
      generateParentGuidance(w).careActions.map((a) => a.id)
    );
    const uniqueIds = new Set(allIds);
    expect(uniqueIds.size).toBe(allIds.length);
  });

  it('M-10: backup whitelist accepts learning keys and rejects mental-care/PIN/private keys', () => {
    expect(isBackupTargetLocalStorageKey('junior_vet_points')).toBe(true);
    expect(isBackupTargetLocalStorageKey('vet_exam_settings')).toBe(true);
    expect(isBackupTargetLocalStorageKey('jvet:school-advice-checks:2026-12-28')).toBe(true);
    expect(isBackupTargetLocalStorageKey('jvet:final-challenge-paused:2024:rika')).toBe(true);

    // プライバシー・PIN・未許可キーは厳格に拒否
    expect(isBackupTargetLocalStorageKey('jvet:meta:parent_pin')).toBe(false);
    expect(isBackupTargetLocalStorageKey('jvet:private:entries')).toBe(false);
    expect(isBackupTargetLocalStorageKey('jvet:shared:weather')).toBe(false);
    expect(isBackupTargetLocalStorageKey('junior_vet_mental_legacy')).toBe(false);
    expect(isBackupTargetLocalStorageKey('arbitrary_other_key')).toBe(false);
  });

  it('M-3: updateSettings syncs fontSize attribute and sound.setEnabled', () => {
    useAppStore.getState().updateSettings({ fontSize: 'larger', soundEnabled: false });
    expect(document.documentElement.getAttribute('data-font-size')).toBe('larger');
    expect(sound.isEnabled()).toBe(false);

    useAppStore.getState().updateSettings({ fontSize: 'standard', soundEnabled: true });
    expect(document.documentElement.getAttribute('data-font-size')).toBeNull();
    expect(sound.isEnabled()).toBe(true);
  });

  it('M-7: recordFlashcardMissed lowers retention even when problem stat retention is high', async () => {
    const skillId = 'rika-plant-01';
    const t0 = 1_700_000_000_000;
    await recordQuestionStat({
      questionId: 'q-test-m7',
      subject: 'rika',
      skillIds: [skillId],
      isCorrect: true,
      directRecall: true,
      nowMs: t0,
    });
    expect(getMemoryRetention(skillId, t0 + 1000)).toBeGreaterThanOrEqual(80);

    // 問題演習の後に暗記カードで「まだあやしい」を押すと定着度が下がる
    recordFlashcardMissed(skillId, t0 + 2000);
    expect(getMemoryRetention(skillId, t0 + 3000)).toBeLessThanOrEqual(40);

    // 再度「思い出せた」でブーストするとキャップ解除される
    boostMemoryRetention(skillId, 20, t0 + 4000);
    expect(getMemoryRetention(skillId, t0 + 5000)).toBeGreaterThanOrEqual(50);
  });

  it('M-6: ScratchPadCanvas enables undo button right after clear so strokes can be restored', () => {
    const initialStrokes = [
      {
        points: [
          { x: 10, y: 10 },
          { x: 20, y: 20 },
        ],
        color: '#1e293b',
        width: 3,
        isEraser: false,
      },
    ];
    render(<ScratchPadCanvas initialStrokes={initialStrokes} />);

    const clearBtn = screen.getByTestId('scratch-clear-btn');
    const undoBtn = screen.getByTestId('scratch-undo-btn') as HTMLButtonElement;
    expect(undoBtn.disabled).toBe(false);

    // 全消去を実行
    fireEvent.click(clearBtn);
    // 全消去直後でも「もどす」が有効なまま（誤消去救済）
    expect(undoBtn.disabled).toBe(false);

    // 「もどす」で復元後、さらに戻して0本になったら無効化
    fireEvent.click(undoBtn);
    expect(undoBtn.disabled).toBe(false);
    fireEvent.click(undoBtn);
    expect(undoBtn.disabled).toBe(true);
  });

  it('M-5: QuestionRenderer displays correct answer after answering numeric_answer', () => {
    const q: SampleQuestion = {
      id: 'q-num-m5',
      skillId: 'sansu-01',
      subject: 'sansu',
      format: 'numeric_answer',
      prompt: '3 + 4 はいくつ？',
      correctAnswer: '7',
      explanation: { resultSummary: '7です' },
    } as SampleQuestion;

    render(
      <QuestionRenderer
        question={q}
        answered={true}
        userAnswer="5"
        onAnswer={() => {}}
      />
    );

    const feedback = screen.getByTestId('numeric-correct-answer');
    expect(feedback.textContent).toContain('7');
  });

  it('M-11: ExamReviewPage formats non-numeric kantogakuin year cleanly in header', () => {
    render(
      <ExamReviewPage
        year="kantogakuin-2025-1a"
        subject="rika"
        subjectLabel="理科"
        sections={[]}
        answers={{}}
        rubricChecks={{}}
        markedZeroSlots={{}}
        onRubricChange={() => {}}
        onMarkZero={() => {}}
        isFinalized={false}
        onFinalize={() => {}}
        onGoHome={() => {}}
      />
    );

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.textContent).not.toContain('kantogakuin-2025-1a');
    expect(heading.textContent).toContain('関東学院');
  });

  it('M-11: startSingleQuestionSession clears currentFocusSkillId to prevent 1-question promotion', () => {
    useAppStore.getState().startSkillFocusSession('rika-plant-01');
    const firstQ = useAppStore.getState().currentSessionQuestions[0];
    if (firstQ) {
      useAppStore.getState().startSingleQuestionSession(firstQ.id);
      expect(useAppStore.getState().currentFocusSkillId).toBeNull();
    }
  });
});
