import { create } from 'zustand';
import type { DailyQuestionReason, Settings, Subject } from '../types';
import { SAMPLE_QUESTIONS, type SampleQuestion } from '../data/sample-data';
import { ALL_CURRICULUM_QUESTIONS } from '../data/curriculum';
import { ALL_PROGRESS_SKILLS } from '../data/all-skills';
import { THEME_ENHANCEMENTS, resolveSkillId } from '../data/vet-curriculum-enhancement';
import { promoteSkillStage } from '../utils/mastery-helper';
import { selectSmartDailyQuestions } from '../domain/daily-selector';
import { getQuestionStatsMapCache, recordQuestionStat } from '../utils/question-stats-store';
import { sound } from '../utils/sound-effects';

export function applyFontSizeSetting(fontSize?: Settings['fontSize']): void {
  if (typeof document === 'undefined') return;
  if (!fontSize || fontSize === 'standard') {
    document.documentElement.removeAttribute('data-font-size');
  } else {
    document.documentElement.setAttribute('data-font-size', fontSize);
  }
}

export interface SessionAnswerRecord {
  question: SampleQuestion;
  userAnswer: any;
  isCorrect: boolean;
  directRecall: boolean;
  isSkipped?: boolean;
  responseTimeMs?: number;
  hintCount?: number;
  choicesRevealed?: boolean;
}

export interface PromotedSkillResult {
  skillId: string;
  skillTitle: string;
  prevStage: string;
  newStage: string;
  isMastered: boolean;
}

interface AppState {
  // 設定
  settings: Settings;
  updateSettings: (newSettings: Partial<Settings>) => void;

  // 現在の学習セッション
  currentSessionQuestions: SampleQuestion[];
  currentSessionReasons: Record<string, DailyQuestionReason>;
  currentIndex: number;
  recallPhase: boolean; // 思い出すフェーズ中か
  hintLevel: 0 | 1 | 2;
  currentAnswered: boolean;
  currentUserAnswer: any;
  currentIsCorrect: boolean | null;
  directRecallCount: number;
  correctCount: number;
  sessionResults: SessionAnswerRecord[];

  // 単元特訓・昇格セッション
  currentFocusSkillId: string | null;
  promotedSkillInfo: PromotedSkillResult | null;

  // セッション操作
  startDailySession: (subject?: Subject | Subject[]) => void;
  startSkillFocusSession: (skillId: string) => void;
  startSingleQuestionSession: (questionId: string) => void;
  startRetryMistakesSession: (questions: SampleQuestion[]) => void;
  startSampleSession: () => void;
  revealChoices: () => void;
  showHint: () => void;
  recordAnswer: (
    answer: any,
    isCorrect: boolean,
    directRecall: boolean,
    meta?: { responseTimeMs?: number; choicesRevealed?: boolean }
  ) => void;
  skipCurrentQuestion: () => boolean; // 現在の問題をスキップ（正誤判定から除外）して次へ進む
  nextQuestion: () => boolean; // 次の問題へ。最後の問題ならfalseを返す
  resetSession: () => void;
}

const defaultSettings: Settings = {
  recallDelaySeconds: 'auto',
  soundEnabled: true,
  vibrationEnabled: false,
  fontSize: 'standard',
  colorVisionSupport: false,
  dailyQuestionCount: 10,
  targetExamDate: '2027-02-01',
};

const initialSettings: Settings = {
  ...defaultSettings,
  ...(() => {
    try {
      const saved = localStorage.getItem('vet_exam_settings');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  })(),
  soundEnabled: sound.isEnabled(),
};

applyFontSizeSetting(initialSettings.fontSize);

export const useAppStore = create<AppState>((set, get) => ({
  settings: initialSettings,

  updateSettings: (newSettings) => {
    set(state => {
      const merged = { ...state.settings, ...newSettings };
      try {
        localStorage.setItem('vet_exam_settings', JSON.stringify(merged));
      } catch {
        // ignore
      }
      if (newSettings.fontSize !== undefined) {
        applyFontSizeSetting(merged.fontSize);
      }
      if (newSettings.soundEnabled !== undefined) {
        sound.setEnabled(newSettings.soundEnabled);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('sound-setting-updated', { detail: { enabled: newSettings.soundEnabled } })
          );
        }
      }
      return { settings: merged };
    });
  },

  currentSessionQuestions: [],
  currentSessionReasons: {},
  currentIndex: 0,
  recallPhase: true,
  hintLevel: 0,
  currentAnswered: false,
  currentUserAnswer: null,
  currentIsCorrect: null,
  directRecallCount: 0,
  correctCount: 0,
  sessionResults: [],

  currentFocusSkillId: null,
  promotedSkillInfo: null,

  startDailySession: (subject) => {
    let pool = ALL_CURRICULUM_QUESTIONS;
    if (subject) {
      if (Array.isArray(subject)) {
        if (subject.length > 0) {
          pool = pool.filter(q => subject.includes(q.subject));
        }
      } else {
        pool = pool.filter(q => q.subject === subject);
      }
    }
    const count = get().settings.dailyQuestionCount;
    const statsMap = getQuestionStatsMapCache();
    const { questions, reasons } = selectSmartDailyQuestions({
      pool,
      statsMap,
      targetCount: count,
    });

    set({
      currentFocusSkillId: null,
      promotedSkillInfo: null,
      currentSessionQuestions: questions,
      currentSessionReasons: reasons,
      currentIndex: 0,
      recallPhase: true,
      hintLevel: 0,
      currentAnswered: false,
      currentUserAnswer: null,
      currentIsCorrect: null,
      directRecallCount: 0,
      correctCount: 0,
      sessionResults: [],
    });
  },

  startSkillFocusSession: (rawSkillId) => {
    const skillId = resolveSkillId(rawSkillId);
    const skill = ALL_PROGRESS_SKILLS.find(s => s.id === skillId);
    const enhancement = THEME_ENHANCEMENTS[skillId];

    // そのスキルに合致する問題のみを抽出（他単元の問題が混ざる科目フォールバックは厳禁）
    const matched = ALL_CURRICULUM_QUESTIONS.filter(
      q => q.skillId === skillId || (skill && q.skillTitle === skill.title)
    );

    // 単元特訓用に未学習・低定着・誤答履歴のある問題を優先して最大5問を構成
    const statsMap = getQuestionStatsMapCache();
    const sortedMatched = [...matched].sort((a, b) => {
      const sa = statsMap[a.id];
      const sb = statsMap[b.id];
      // 未学習または誤答優先度が高い問題を先頭へ
      const lastA = sa?.recentResults?.[sa.recentResults.length - 1];
      const lastB = sb?.recentResults?.[sb.recentResults.length - 1];
      const scoreA = !sa ? 0 : sa.examMistakePriority ? -100 : (lastA === false ? 10 : 50 + (sa.correctCount || 0) * 10);
      const scoreB = !sb ? 0 : sb.examMistakePriority ? -100 : (lastB === false ? 10 : 50 + (sb.correctCount || 0) * 10);
      return scoreA - scoreB;
    });
    let focusQuestions: SampleQuestion[] = sortedMatched.slice(0, 5);

    // もし問題プールに未登録の場合、単元データから特訓問題を安全に生成
    if (focusQuestions.length === 0 && (skill || enhancement)) {
      const subject = skill?.subject || enhancement?.subject || 'rika';
      const title = skill?.title || enhancement?.topicCategory || '特訓単元';
      const category = skill?.category || enhancement?.topicCategory || '症例特訓';
      const otherAnswers = Object.values(THEME_ENHANCEMENTS)
        .filter(e => e.subject === subject && e.skillId !== skillId)
        .map(e => e.flashCard.answer);

      focusQuestions = [{
        id: `focus-${skillId}-1`,
        subject,
        format: 'multiple_choice',
        prompt: enhancement?.flashCard.question || `【${title}】の重要ポイントとして最も適切なものはどれですか？`,
        category,
        skillTitle: title,
        skillId: skill?.id || skillId,
        choices: [
          { id: 'c1', label: 'ア', text: enhancement?.flashCard.answer || title, isCorrect: true },
          { id: 'c2', label: 'イ', text: otherAnswers[0] || '誤った組み合わせ', isCorrect: false },
          { id: 'c3', label: 'ウ', text: otherAnswers[1] || '無関係な条件', isCorrect: false },
          { id: 'c4', label: 'エ', text: otherAnswers[2] || '反対の手順', isCorrect: false },
        ],
        correctAnswer: 'c1',
        hints: [
          { level: 1, text: enhancement?.flashCard.tip || '基本原理を思い出そう。' },
          { level: 2, text: enhancement?.flashCard.examPoint || '急所ポイントに着目しよう。' },
        ],
        explanation: {
          resultSummary: '正解です！',
          keyTakeaway: title,
          reasoning: enhancement?.flashCard.examPoint || '急所を正確に押さえましょう。',
        },
      }];
    }

    set({
      currentFocusSkillId: skillId,
      promotedSkillInfo: null,
      currentSessionQuestions: focusQuestions,
      currentSessionReasons: {},
      currentIndex: 0,
      recallPhase: true,
      hintLevel: 0,
      currentAnswered: false,
      currentUserAnswer: null,
      currentIsCorrect: null,
      directRecallCount: 0,
      correctCount: 0,
      sessionResults: [],
    });
  },

  startSingleQuestionSession: (questionId) => {
    const question = ALL_CURRICULUM_QUESTIONS.find(q => q.id === questionId);
    if (!question) return;

    set({
      // 1問だけの確認セッションでは単元昇格（promoteSkillStage）を発火させない
      currentFocusSkillId: null,
      promotedSkillInfo: null,
      currentSessionQuestions: [question],
      currentSessionReasons: {},
      currentIndex: 0,
      recallPhase: false, // 保護者等の確認時は最初から選択肢を表示してスムーズに確認可能
      hintLevel: 0,
      currentAnswered: false,
      currentUserAnswer: null,
      currentIsCorrect: null,
      directRecallCount: 0,
      correctCount: 0,
      sessionResults: [],
    });
  },

  startRetryMistakesSession: (questions) => {
    if (!questions || questions.length === 0) return;
    set({
      currentFocusSkillId: null,
      promotedSkillInfo: null,
      currentSessionQuestions: questions,
      currentSessionReasons: Object.fromEntries(questions.map(q => [q.id, 'recent_mistake' as DailyQuestionReason])),
      currentIndex: 0,
      recallPhase: true,
      hintLevel: 0,
      currentAnswered: false,
      currentUserAnswer: null,
      currentIsCorrect: null,
      directRecallCount: 0,
      correctCount: 0,
      sessionResults: [],
    });
  },

  startSampleSession: () => {
    set({
      currentSessionQuestions: SAMPLE_QUESTIONS,
      currentIndex: 0,
      recallPhase: true,
      hintLevel: 0,
      currentAnswered: false,
      currentUserAnswer: null,
      currentIsCorrect: null,
      directRecallCount: 0,
      correctCount: 0,
      sessionResults: [],
    });
  },

  revealChoices: () => {
    set({ recallPhase: false });
  },

  showHint: () => {
    set(state => ({
      hintLevel: Math.min(state.hintLevel + 1, 2) as 1 | 2,
    }));
  },

  recordAnswer: (answer, isCorrect, directRecall, meta) => {
    set(state => {
      const currentQ = state.currentSessionQuestions[state.currentIndex];
      // 不正解またはヒント使用時は自力想起（directRecall）に絶対に計上しない
      const effectiveDirectRecall = Boolean(isCorrect && directRecall && state.hintLevel === 0);
      const newRecord: SessionAnswerRecord = {
        question: currentQ,
        userAnswer: answer,
        isCorrect,
        directRecall: effectiveDirectRecall,
        responseTimeMs: meta?.responseTimeMs,
        hintCount: state.hintLevel,
        choicesRevealed: meta?.choicesRevealed ?? !state.recallPhase,
      };
      const newResults = [...state.sessionResults];
      newResults[state.currentIndex] = newRecord;

      let promotedSkillInfo = state.promotedSkillInfo;
      const targetSkillId = state.currentFocusSkillId || currentQ?.skillId;

      if (currentQ) {
        // 問題単位の正答率・忘却曲線を記録（非同期でIndexedDB＋キャッシュへ即時反映）
        const skillIds = targetSkillId ? [targetSkillId] : [];
        recordQuestionStat({
          questionId: currentQ.id,
          subject: currentQ.subject,
          skillIds,
          sourceType: currentQ.id.startsWith('past-exam-') ? 'exam_slot' : 'curriculum',
          label: currentQ.source
            ? `${currentQ.source} ${currentQ.category || ''}`.trim()
            : currentQ.skillTitle || currentQ.category,
          isCorrect,
          directRecall: effectiveDirectRecall,
          isExamMode: false,
        }).catch(() => {});
      }

      // 症例特訓のLv昇格: セッション完了（最終問回答時）かつ正答率70%以上で昇格（1問正解での無条件昇格を防止）
      const totalInSession = state.currentSessionQuestions.length;
      const answeredCount = newResults.filter(Boolean).length;
      const nextCorrectCount = isCorrect ? state.correctCount + 1 : state.correctCount;
      const isLastQuestionCompleted = totalInSession > 0 && answeredCount >= totalInSession;
      const accuracyRate = totalInSession > 0 ? nextCorrectCount / totalInSession : 0;

      if (state.currentFocusSkillId && !promotedSkillInfo && isLastQuestionCompleted && accuracyRate >= 0.7) {
        const skill = ALL_PROGRESS_SKILLS.find(s => s.id === state.currentFocusSkillId);
        const skillTitle = skill?.title || currentQ?.skillTitle || '重点単元';
        const promo = promoteSkillStage(state.currentFocusSkillId, skillTitle, skill?.stage ?? 'M2');
        if (promo && promo.newStage !== promo.prevStage) {
          promotedSkillInfo = promo;
        }
      }

      return {
        currentAnswered: true,
        currentUserAnswer: answer,
        currentIsCorrect: isCorrect,
        recallPhase: false,
        directRecallCount: effectiveDirectRecall ? state.directRecallCount + 1 : state.directRecallCount,
        correctCount: isCorrect ? state.correctCount + 1 : state.correctCount,
        sessionResults: newResults,
        promotedSkillInfo,
      };
    });
  },

  skipCurrentQuestion: () => {
    const { currentIndex, currentSessionQuestions } = get();
    const currentQ = currentSessionQuestions[currentIndex];
    if (!currentQ) return false;

    const newRecord: SessionAnswerRecord = {
      question: currentQ,
      userAnswer: '（相談・スキップ）',
      isCorrect: false,
      directRecall: false,
      isSkipped: true,
    };
    const newResults = [...get().sessionResults];
    newResults[currentIndex] = newRecord;

    set({
      sessionResults: newResults,
    });

    return get().nextQuestion();
  },

  nextQuestion: () => {
    const { currentIndex, currentSessionQuestions } = get();
    if (currentIndex + 1 < currentSessionQuestions.length) {
      set({
        currentIndex: currentIndex + 1,
        recallPhase: true,
        hintLevel: 0,
        currentAnswered: false,
        currentUserAnswer: null,
        currentIsCorrect: null,
      });
      return true;
    }
    return false;
  },

  resetSession: () => {
    set({
      currentSessionQuestions: [],
      currentSessionReasons: {},
      currentIndex: 0,
      recallPhase: true,
      hintLevel: 0,
      currentAnswered: false,
      currentUserAnswer: null,
      currentIsCorrect: null,
      sessionResults: [],
      currentFocusSkillId: null,
      promotedSkillInfo: null,
    });
  },
}));


