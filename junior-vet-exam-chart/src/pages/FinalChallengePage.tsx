import { APP_TERMS } from '../constants/terms';
import { PauseConfirmModal } from '../components/PauseConfirmModal';
import { recordDailyStudyCompleted } from '../utils/progress-analytics';
import { recordExamResultStats } from '../utils/question-stats-store';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppStore } from '../store/appStore';
import { db, type StoredPack } from '../db';
import type { Subject, FinalChallengeResult } from '../types';
import {
  FINAL_CHALLENGE_DATA_BY_SUBJECT,
  FINAL_CHALLENGE_2022_DATA_BY_SUBJECT,
  FINAL_CHALLENGE_SECTIONS,
  TOTAL_PAGES,
  SUPPORTED_EXAM_YEARS,
  FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT,
  parseExamYearParam,
  getExamMeta,
  formatExamId,
  type ExamYear,
} from '../data/final-challenge-data';
import {
  STAGE1_PAGE_CONTENTS,
  STAGE1_PAGE_CONTENTS_BY_SUBJECT,
  STAGE1_PAGE_CONTENTS_BY_YEAR_AND_SUBJECT,
} from '../data/final-challenge-pages';
import { BUILTIN_YASUDA_PACK } from '../data/curriculum';
import { DoctorCertificateModal } from '../components/DoctorCertificateModal';
import { FinalExamHistoryModal } from '../components/FinalExamHistoryModal';
import { getExamScoreSummary, getExamBadgeTier, getExamBadgeInfo } from '../utils/exam-scores';
import { evaluateSlotAnswer, parseMultiChoiceSymbols, toggleMultiChoiceSymbol } from '../utils/exam-grading';
import { sound } from '../utils/sound-effects';
import { awardSessionPoints } from '../utils/points-manager';
import { SubmitConfirmModal } from '../components/final-challenge/SubmitConfirmModal';
import { ExamReviewPage } from '../components/final-challenge/ExamReviewPage';
import { ExamProblemViewer } from '../components/final-challenge/ExamProblemViewer';
import { ScratchPadCanvas, type Stroke } from '../components/ScratchPadCanvas';
import {
  ENABLE_TEXT_VIEW,
  resolveExamViewMode,
  loadPendingReview,
  savePendingReview,
  clearPendingReview,
  loadFinalizedReview,
  saveFinalizedReview,
  clearFinalizedReview,
  loadPausedAnswering,
  savePausedAnswering,
  clearPausedAnswering,
} from '../utils/final-challenge-storage';
import styles from './FinalChallengePage.module.css';

export const FinalChallengePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { startSkillFocusSession } = useAppStore();

  // URLクエリパラメータから初期年度・回次・初期教科を安全に取得
  const validYear: ExamYear = parseExamYearParam(searchParams.get('year'));
  const querySubject = searchParams.get('subject') as Subject;
  const validYearMeta = getExamMeta(validYear);
  const validSubject: Subject = validYearMeta.availableSubjects.includes(querySubject)
    ? querySubject
    : validYearMeta.availableSubjects[0] || 'rika';

  // 判定中・確定後・中断データ（再読み込み・再開用）。初回描画時に1度だけ読む
  const [initialPending] = useState(() => loadPendingReview(validYear, validSubject));
  const [initialFinalized] = useState(() => (!initialPending ? loadFinalizedReview(validYear, validSubject) : null));
  const [initialPaused] = useState(() =>
    !initialPending && !initialFinalized ? loadPausedAnswering(validYear, validSubject) : null
  );
  const [currentYear, setCurrentYear] = useState<ExamYear>(validYear);
  const [currentSubject, setCurrentSubject] = useState<Subject>(validSubject);
  const [stage] = useState<1 | 2>(1); // Stage 1（過去問本番）のみ提供

  // URLクエリパラメータの変更に合わせて年度・教科を同期
  const isFirstSyncRef = useRef(true);
  useEffect(() => {
    if (isFirstSyncRef.current) {
      isFirstSyncRef.current = false;
      return;
    }
    const pending = loadPendingReview(validYear, validSubject);
    const finalized = !pending ? loadFinalizedReview(validYear, validSubject) : null;
    const paused = !pending && !finalized ? loadPausedAnswering(validYear, validSubject) : null;
    setCurrentYear(validYear);
    setCurrentSubject(validSubject);
    setCurrentPage(paused?.currentPage ?? 1);
    if (paused?.remainingSeconds) {
      setSubjectTimes(prev => ({ ...prev, [validSubject]: paused.remainingSeconds }));
    }
    setAnswers(pending?.answers ?? finalized?.answers ?? paused?.answers ?? {});
    setRubricChecks(pending?.rubricChecks ?? finalized?.rubricChecks ?? {});
    setMarkedZeroSlots(pending?.markedZeroSlots ?? finalized?.markedZeroSlots ?? {});
    setIsTimeUpSubmitted(!!(pending?.isTimeUpSubmitted ?? finalized?.isTimeUpSubmitted));
    setIsResumed(!!pending);
    setIsFinalized(!!finalized);
    setLastExamResult(finalized?.lastExamResult ?? null);
    setHasMasterBadge(!!finalized?.hasMasterBadge);
    isFinalizingRef.current = !!finalized;
    isSubmittingRef.current = false;
    setViewModeState(pending || finalized ? 'reviewing' : 'answering');
  }, [validYear, validSubject]);
  const [examHistory, setExamHistory] = useState<FinalChallengeResult[]>([]);

  // 教科ごとの残り時間（秒）: 理科30分、算数50分、社会30分、国語50分（各教科独立して保持し、切り替え時も経過時間を維持）
  const getInitialTimes = (yr: ExamYear): Record<Subject, number> => {
    const data = FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT[yr] || {};
    return {
      rika: (data.rika?.timeLimitMinutes || 30) * 60,
      sansu: (data.sansu?.timeLimitMinutes || 50) * 60,
      shakai: (data.shakai?.timeLimitMinutes || 30) * 60,
      kokugo: (data.kokugo?.timeLimitMinutes || 50) * 60,
    };
  };

  const [subjectTimes, setSubjectTimes] = useState<Record<Subject, number>>(() => {
    const base = getInitialTimes(validYear);
    if (initialPaused?.remainingSeconds && initialPaused.remainingSeconds > 0) {
      base[validSubject] = initialPaused.remainingSeconds;
    }
    return base;
  });
  const [isPaused, setIsPaused] = useState(false);
  const [currentPage, setCurrentPage] = useState(initialPaused?.currentPage ?? 1); // p.1 (表紙) から開始
  const [scanZoom, setScanZoom] = useState(100); // 原本スキャン画像専用ズーム（100%=全体表示Fit）
  const [rawViewMode, setViewMode] = useState<'text' | 'image'>(() =>
    resolveExamViewMode(initialPending?.viewMode ?? initialFinalized?.viewMode ?? initialPaused?.viewMode)
  );
  const viewMode: 'text' | 'image' = ENABLE_TEXT_VIEW ? rawViewMode : 'image';
  const [pageLayout, setPageLayout] = useState<'single' | 'spread'>('single'); // 原本スキャン時の「1ページ」/「見開き（2ページ）」
  const [storedPack, setStoredPack] = useState<StoredPack | null>(BUILTIN_YASUDA_PACK);

  // 回答状態: slotId -> 入力値
  const [answers, setAnswers] = useState<Record<string, string>>(
    initialPending?.answers ?? initialFinalized?.answers ?? initialPaused?.answers ?? {}
  );
  // 記述問題の自己採点用状態: slotId -> [要素インデックスの正誤]
  const [rubricChecks, setRubricChecks] = useState<Record<string, Record<number, boolean>>>(
    initialPending?.rubricChecks ?? initialFinalized?.rubricChecks ?? {}
  );
  const [markedZeroSlots, setMarkedZeroSlots] = useState<Record<string, boolean>>(
    initialPending?.markedZeroSlots ?? initialFinalized?.markedZeroSlots ?? {}
  );
  // 画面: 'answering'(解答用紙) / 'reviewing'(見直しページ)
  const [viewModeState, setViewModeState] = useState<'answering' | 'reviewing'>(
    initialPending || initialFinalized ? 'reviewing' : 'answering'
  );
  // スマホ画面用: 問題用紙('problem')と解答用紙('sheet')の切り替えタブ
  const [mobileTab, setMobileTab] = useState<'problem' | 'sheet'>('problem');
  const [showSubmitConfirmModal, setShowSubmitConfirmModal] = useState(false);
  const [isTimeUpSubmitted, setIsTimeUpSubmitted] = useState(
    !!(initialPending?.isTimeUpSubmitted ?? initialFinalized?.isTimeUpSubmitted)
  );
  const [isResumed, setIsResumed] = useState(!!initialPending);
  const [isFinalized, setIsFinalized] = useState(!!initialFinalized);
  // 二重実行ガード（ボタンのdisabledに頼らない）
  const isSubmittingRef = useRef(false);
  const isFinalizingRef = useRef(!!initialFinalized);
  const [showCertModal, setShowCertModal] = useState(false);
  const [hasMasterBadge, setHasMasterBadge] = useState(!!initialFinalized?.hasMasterBadge);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  // 手書き計算メモの開閉状態とストローク保持（閉じて再オープンしても筆算が消えない）
  const [isScratchPadOpen, setIsScratchPadOpen] = useState(false);
  const savedScratchStrokesRef = useRef<Stroke[]>([]);
  const [lastExamResult, setLastExamResult] = useState<{
    score: number;
    passed: boolean;
    correctCount: number;
    totalQuestions: number;
  } | null>(initialFinalized?.lastExamResult ?? null);

  const currentExamMeta = getExamMeta(currentYear);
  const currentYearData = FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT[currentYear] || FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT[2024];
  const fallbackSubjectData =
    currentYearData[currentExamMeta.availableSubjects[0]] ||
    FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT[2024].rika!;
  const currentSubjectData = currentYearData[currentSubject] || fallbackSubjectData;
  const currentSections = currentSubjectData.sections;
  const currentTotalPages = currentSubjectData.totalPages;
  const currentExamDisplayTitle =
    currentExamMeta.schoolId === 'kantogakuin'
      ? `${currentExamMeta.shortSchoolName} ${currentExamMeta.displayLabel}`
      : `${currentYear}年度`;

  // 過去の試験履歴の読み込み（最高点バッジ表示用）
  useEffect(() => {
    db.finalChallengeResults.toArray().then(setExamHistory);
  }, [isFinalized]);

  // パック読み込み
  useEffect(() => {
    db.contentPacks.toArray().then(packs => {
      if (packs.length > 0) {
        setStoredPack(packs[0]);
      }
    });
  }, []);



  // タイマー: 現在選択中の教科の残り時間を毎秒カウントダウン
  useEffect(() => {
    if (viewModeState === 'reviewing' || showCertModal || isPaused) return;

    const timer = setInterval(() => {
      setSubjectTimes(prev => {
        const current = prev[currentSubject] ?? 0;
        if (current <= 1) {
          clearInterval(timer);
          return { ...prev, [currentSubject]: 0 };
        }
        return { ...prev, [currentSubject]: current - 1 };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [currentSubject, viewModeState, showCertModal, isPaused]);

  // 残り5分・残り1分の控えめな時間通知
  const [timeNotice, setTimeNotice] = useState<string | null>(null);
  const currentSecondsLeft = subjectTimes[currentSubject] ?? 1;
  useEffect(() => {
    if (viewModeState !== 'answering' || isPaused) return;
    if (currentSecondsLeft === 300) {
      sound.playPop();
      setTimeNotice('⏰ 残り5分です。見直しや記述の仕上げを進めよう！');
      const t = setTimeout(() => setTimeNotice(null), 5000);
      return () => clearTimeout(t);
    }
    if (currentSecondsLeft === 60) {
      sound.playPop();
      setTimeNotice('⏰ 残り1分です！空欄がないかチェックしよう！');
      const t = setTimeout(() => setTimeNotice(null), 5000);
      return () => clearTimeout(t);
    }
  }, [currentSecondsLeft, viewModeState, isPaused]);

  // 制限時間0: ダイアログなしで自動提出（提出処理は1回だけ）
  const timeIsUp = currentSecondsLeft <= 0;
  useEffect(() => {
    if (timeIsUp && viewModeState === 'answering') {
      sound.playPop();
      submitRef.current(true);
    }
  }, [timeIsUp, viewModeState]);


  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleInputChange = (slotId: string, val: string) => {
    setAnswers(prev => ({ ...prev, [slotId]: val }));
  };

  // 未入力の欄の数（実データから算出）
  const unansweredCount = currentSections
    .flatMap(s => s.slots)
    .filter(s => !(answers[s.id] || '').trim()).length;

  const handleOpenSubmitConfirm = () => {
    setShowSubmitConfirmModal(true);
  };

  // 提出処理（1回だけ実行されるガード付き）。タイムアップ時はダイアログなしで呼ばれる
  const handleProceedSubmit = (fromTimeUp = false) => {
    if (isSubmittingRef.current || viewModeState === 'reviewing') return;
    isSubmittingRef.current = true;
    setShowSubmitConfirmModal(false);
    setIsTimeUpSubmitted(fromTimeUp);
    clearPausedAnswering(currentYear, currentSubject);
    setViewModeState('reviewing');
    const hasOpen = currentSections.flatMap(s => s.slots).some(s => s.answerType === 'open');
    if (!hasOpen) {
      // 記述がない試験は状態Aを飛ばして、そのまま確定する
      void handleFinalizeScore();
    }
  };
  const submitRef = useRef(handleProceedSubmit);
  submitRef.current = handleProceedSubmit;

  // 判定中データの保存（見直しページ中・未確定のあいだ。localStorage不可でも止めない）
  useEffect(() => {
    if (viewModeState !== 'reviewing' || isFinalized) return;
    const hasOpen = currentSections.flatMap(s => s.slots).some(s => s.answerType === 'open');
    if (!hasOpen) return;
    savePendingReview({
      version: 1,
      year: currentYear,
      subject: currentSubject,
      answers,
      rubricChecks,
      markedZeroSlots,
      isTimeUpSubmitted,
      timestamp: Date.now(),
    });
  }, [viewModeState, isFinalized, answers, rubricChecks, markedZeroSlots, isTimeUpSubmitted, currentYear, currentSubject]);

  // 解答中（answering）の自動保存＆誤リロード離脱ガード（30〜50分試験の成果消失を防止）
  useEffect(() => {
    if (viewModeState !== 'answering') return;
    if (Object.keys(answers).length === 0) return;
    const timer = window.setTimeout(() => {
      savePausedAnswering({
        version: 1,
        year: currentYear,
        subject: currentSubject,
        answers,
        currentPage,
        remainingSeconds: subjectTimes[currentSubject] ?? 0,
        timestamp: Date.now(),
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [viewModeState, answers, currentPage, currentYear, currentSubject, subjectTimes]);

  useEffect(() => {
    if (viewModeState !== 'answering') return;
    if (Object.keys(answers).length === 0) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      savePausedAnswering({
        version: 1,
        year: currentYear,
        subject: currentSubject,
        answers,
        currentPage,
        remainingSeconds: subjectTimes[currentSubject] ?? 0,
        timestamp: Date.now(),
      });
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [viewModeState, answers, currentPage, currentYear, currentSubject, subjectTimes]);

  // 見直しページ中の「戻る」はホームへ（履歴を置換）
  useEffect(() => {
    if (viewModeState !== 'reviewing') return;
    window.history.pushState(null, '', window.location.href);
    const onPop = () => {
      clearFinalizedReview(currentYear, currentSubject);
      navigate('/', { replace: true });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [viewModeState, navigate, currentYear, currentSubject]);

  const handleRubricChange = (slotId: string, rubricIndex: number, checked: boolean) => {
    if (isFinalized) return;
    setRubricChecks(prev => ({ ...prev, [slotId]: { ...(prev[slotId] || {}), [rubricIndex]: checked } }));
    setMarkedZeroSlots(prev => ({ ...prev, [slotId]: false }));
  };

  // 「どれも書けなかった」: チェックを全部外して判定ずみにする
  const handleMarkZero = (slotId: string) => {
    if (isFinalized) return;
    setRubricChecks(prev => ({ ...prev, [slotId]: {} }));
    setMarkedZeroSlots(prev => ({ ...prev, [slotId]: true }));
  };

  // 確定処理（1回だけ保存。失敗時はガード解除して再試行可能）
  const handleFinalizeScore = async () => {
    if (isFinalizingRef.current) return;
    isFinalizingRef.current = true;
    try {
      let correctCount = 0;
      const allSlots = currentSections.flatMap(s => s.slots);
      const questionScores: Record<string, { isCorrect: boolean; userSelfScored?: boolean }> = {};

      for (const slot of allSlots) {
        if (slot.answerType === 'open') {
          // 記述: すべてのポイントにチェックが付いたら正解
          const checks = rubricChecks[slot.id] || {};
          const totalRubrics = slot.rubricItems?.length || 1;
          const passedRubrics = Object.values(checks).filter(Boolean).length;
          const isOk = !markedZeroSlots[slot.id] && passedRubrics === totalRubrics;
          if (isOk) correctCount++;
          questionScores[slot.id] = { isCorrect: isOk, userSelfScored: true };
        } else {
          const isOk = evaluateSlotAnswer(slot, answers[slot.id] || '', stage);
          if (isOk) correctCount++;
          questionScores[slot.id] = { isCorrect: isOk, userSelfScored: false };
        }
      }

      const totalQuestions = allSlots.length;
      const score = Math.round((correctCount / totalQuestions) * 100);
      const passed = score >= 60;
      setHasMasterBadge(getExamBadgeTier(score) === 'gold');

      const examIdStr = formatExamId(currentYear, currentSubject);
      const examTimestamp = Date.now();
      await db.finalChallengeResults.add({
        examId: examIdStr,
        stage,
        timestamp: examTimestamp,
        score,
        totalScore: 100,
        passed,
        questionScores,
      });
      // 問題単位の正答率・忘却曲線へ本番結果を反映（誤答は次回診察へ自動優先還流）
      recordExamResultStats({
        examId: examIdStr,
        timestamp: examTimestamp,
        questionScores,
      }).catch(() => {});
      // 保存成功後にだけ判定中データを削除し、確定後のスナップショットをsessionStorageに保持
      clearPendingReview(currentYear, currentSubject);
      clearPausedAnswering(currentYear, currentSubject);
      const resultObj = { score, passed, correctCount, totalQuestions };
      saveFinalizedReview({
        version: 1,
        year: currentYear,
        subject: currentSubject,
        answers,
        rubricChecks,
        markedZeroSlots,
        isTimeUpSubmitted,
        lastExamResult: resultObj,
        hasMasterBadge: getExamBadgeTier(score) === 'gold',
        timestamp: Date.now(),
      });

      awardSessionPoints(passed ? 20 : 5, 'vet_challenge');
      recordDailyStudyCompleted().catch(() => {});

      setLastExamResult(resultObj);
      setIsFinalized(true);
      if (passed) sound.playAnimalHappy(); else sound.playPop();
    } catch (err) {
      console.error('[handleFinalizeScore] 保存に失敗しました。再試行できます:', err);
      isFinalizingRef.current = false;
    }
  };


  // 現在ページの画像（インポート済みの場合またはpublicフォールバック）
  const getPageImageUrl = (pageNumber: number): string | null => {
    if (pageNumber < 1 || pageNumber > currentTotalPages) return null;
    const pad = String(pageNumber).padStart(3, '0');
    const pageImageKey = `images/pages/${currentYear}/${currentSubject}/mondai_p${pad}.webp`;
    const pageImageAltKey = `images/pages/${currentYear}/${currentSubject}/mondai_p${pad}.png`;
    const publicFallback = `${import.meta.env.BASE_URL}pages/${currentYear}/${currentSubject}/mondai_p${pad}.webp`;
    return (
      storedPack?.images?.[pageImageKey] ||
      storedPack?.images?.[pageImageAltKey] ||
      publicFallback
    );
  };

  const pageImageData = getPageImageUrl(currentPage);
  const nextPageImageData = currentPage < currentTotalPages ? getPageImageUrl(currentPage + 1) : null;

  // 傍線部ジャンプ用マップ（スロット番号・傍線部番号とページ番号の対応）
  const kokugoUnderlinePages: Record<string, { page: number; elementId: string }> = {
    // 2024年度 国語 傍線部ジャンプ
    'kokugo-2024-02-01-1': { page: 2, elementId: 'kokugo-2024-underline-a' },
    'kokugo-2024-02-01-2': { page: 3, elementId: 'kokugo-2024-underline-b' },
    'kokugo-2024-02-02': { page: 2, elementId: 'kokugo-2024-underline-1' },
    'kokugo-2024-02-03': { page: 3, elementId: 'kokugo-2024-underline-2' },
    'kokugo-2024-02-04': { page: 3, elementId: 'kokugo-2024-underline-3' },
    'kokugo-2024-02-05': { page: 4, elementId: 'kokugo-2024-underline-4' },
    'kokugo-2024-02-06': { page: 5, elementId: 'kokugo-2024-underline-5' },
    'kokugo-2024-03-01': { page: 8, elementId: 'kokugo-2024-underline-6' },
    'kokugo-2024-03-02': { page: 8, elementId: 'kokugo-2024-underline-7' },
    'kokugo-2024-03-03': { page: 10, elementId: 'kokugo-2024-underline-8' },
    'kokugo-2024-03-04-1': { page: 10, elementId: 'kokugo-2024-underline-9' },
    'kokugo-2024-03-04-2': { page: 10, elementId: 'kokugo-2024-underline-9' },
    'kokugo-2024-03-05-1': { page: 10, elementId: 'kokugo-2024-underline-10' },
    'kokugo-2024-03-05-2': { page: 10, elementId: 'kokugo-2024-underline-10' },
    'kokugo-2024-03-06': { page: 10, elementId: 'kokugo-2024-underline-11' },
    'kokugo-2024-03-07': { page: 10, elementId: 'kokugo-2024-underline-12' },
    'kokugo-2022-02-02-1': { page: 2, elementId: 'kokugo-underline-1' },
    'kokugo-2022-02-02-2': { page: 6, elementId: 'kokugo-underline-5' },
    'kokugo-2022-02-03': { page: 3, elementId: 'kokugo-underline-2' },
    'kokugo-2022-02-04': { page: 4, elementId: 'kokugo-underline-3' },
    'kokugo-2022-02-05': { page: 5, elementId: 'kokugo-underline-4' },
    'kokugo-2022-02-06': { page: 6, elementId: 'kokugo-underline-5' },
    'kokugo-2022-02-07': { page: 6, elementId: 'kokugo-underline-6' },
    'kokugo-2022-03-01': { page: 9, elementId: 'kokugo-underline-7' },
    'kokugo-2022-03-02': { page: 10, elementId: 'kokugo-underline-8' },
    'kokugo-2022-03-03': { page: 11, elementId: 'kokugo-underline-9' },
    'kokugo-2022-03-04-a': { page: 11, elementId: 'kokugo-underline-10' },
    'kokugo-2022-03-04-b': { page: 11, elementId: 'kokugo-underline-10' },
    'kokugo-2022-03-05': { page: 12, elementId: 'kokugo-underline-11' },
    'kokugo-2022-03-06': { page: 12, elementId: 'kokugo-underline-12' },
  };

  const handleJumpToUnderline = (slotId: string) => {
    sound.playPop();
    setMobileTab('problem');
    const target = kokugoUnderlinePages[slotId];
    if (!target) return;

    if (ENABLE_TEXT_VIEW && viewMode !== 'text') {
      setViewMode('text');
    }

    if (currentPage !== target.page) {
      setCurrentPage(target.page);
    }

    setTimeout(() => {
      const el = document.getElementById(target.elementId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('kokugo-underline-pulse');
        setTimeout(() => {
          el.classList.remove('kokugo-underline-pulse');
        }, 2500);
      }
    }, 120);
  };

  const subjectContents =
    (typeof currentYear === 'number'
      ? STAGE1_PAGE_CONTENTS_BY_YEAR_AND_SUBJECT[currentYear]?.[currentSubject]
      : undefined) ||
    STAGE1_PAGE_CONTENTS_BY_SUBJECT[currentSubject] ||
    STAGE1_PAGE_CONTENTS;
  const currentPageContent = subjectContents[currentPage];

  const currentTimeLeft = subjectTimes[currentSubject] ?? 0;
  const isTimeCritical = currentTimeLeft <= 60;
  const isTimeWarning = currentTimeLeft <= 300 && !isTimeCritical;
  const currentScoreSummary = getExamScoreSummary(examHistory, currentYear, currentSubject);

  if (viewModeState === 'reviewing') {
    return (
      <>
      <ExamReviewPage
        year={currentYear}
        subject={currentSubject}
        subjectLabel={currentSubjectData.subjectLabel}
        sections={currentSections}
        answers={answers}
        rubricChecks={rubricChecks}
        markedZeroSlots={markedZeroSlots}
        onRubricChange={handleRubricChange}
        onMarkZero={handleMarkZero}
        isFinalized={isFinalized}
        onFinalize={() => handleFinalizeScore()}
        onGoHome={() => {
          clearFinalizedReview(currentYear, currentSubject);
          navigate('/', { replace: true });
        }}
        isTimeUpSubmitted={isTimeUpSubmitted}
        isResumed={isResumed}
        onShowCertificate={() => setShowCertModal(true)}
        onStartSkillFocus={(skillId) => {
          sound.playChime();
          startSkillFocusSession(skillId);
          navigate('/study');
        }}
        onOpenSubjectCaseStudy={(sub) => {
          sound.playPop();
          navigate(`/?caseStudySubject=${sub}`);
        }}
        currentPage={currentPage}
        totalPages={currentTotalPages}
        onPageChange={setCurrentPage}
        pageLayout={pageLayout}
        onPageLayoutChange={setPageLayout}
        scanZoom={scanZoom}
        onScanZoomChange={setScanZoom}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        getPageImageUrl={getPageImageUrl}
        pageContents={subjectContents}
      />
      {showCertModal && (
        <DoctorCertificateModal
          onClose={() => setShowCertModal(false)}
          examTitle={`${currentExamDisplayTitle} ${currentSubjectData.subjectLabel} 過去問`}
          isPerfectScore={lastExamResult?.score === 100}
          hasMasterBadge={hasMasterBadge}
        />
      )}
      </>
    );
  }

  const totalSlotCount = currentSections.flatMap(s => s.slots).length;

  return (
    <div className={styles.container} data-testid="final-challenge-page">
      <header className={styles.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={styles.backBtn}
            onClick={() => {
              sound.playPop();
              setIsPaused(true);
            }}
            aria-label="戻る・中断"
            data-testid="challenge-back-btn"
          >
            ← 戻る
          </button>

          <span className={styles.modeBadge}>{APP_TERMS.VET_CHALLENGE_WITH_ICON}</span>

          {/* 受験中の年度・教科タイトル表示 */}
          <h1
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              margin: 0,
              fontSize: '14px',
              fontWeight: 800,
              color: 'var(--text-main)',
            }}
            data-testid="challenge-exam-badge"
          >
            <span>📅 {currentExamDisplayTitle}</span>
            <span style={{ color: 'var(--primary)', fontWeight: 800 }}>
              {currentSubjectData.icon} {currentSubjectData.subjectLabel}
            </span>
          </h1>
        </div>

        {/* 制限時間タイマー & 最高スコア */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginLeft: 'auto' }}>
          <div
            className={`${styles.timerBadge} ${
              isTimeCritical ? styles.timerCritical : isTimeWarning ? styles.timerWarning : ''
            }`}
            data-testid="challenge-timer"
            title="本番入試の制限時間: 0:00になると自動で試験終了・採点へ進みます"
          >
            ⏱ 残り時間: {formatTime(currentTimeLeft)}
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-subtle)', whiteSpace: 'nowrap' }}>
            （0:00で自動採点）
          </span>

          {/* 現在選択中教科の過去最高スコア表示 */}
          <div
            style={{
              fontSize: '12px',
              fontWeight: 800,
              padding: '3px 8px',
              borderRadius: 'var(--radius-pill)',
              background: currentScoreSummary.isPerfect
                ? 'linear-gradient(135deg, #fef08a, #fde047)'
                : currentScoreSummary.bestScore !== null
                ? 'var(--surface-hover)'
                : 'transparent',
              border: currentScoreSummary.isPerfect
                ? '1.5px solid #ca8a04'
                : currentScoreSummary.bestScore !== null
                ? '1px solid var(--border)'
                : '1px dashed var(--border)',
              color: currentScoreSummary.isPerfect ? '#713f12' : 'var(--text-muted)',
              whiteSpace: 'nowrap',
            }}
            data-testid="header-best-score-badge"
            title={`${currentExamDisplayTitle} ${currentSubjectData.subjectLabel} の最高スコア`}
          >
            {currentScoreSummary.isPerfect ? (
              <span>👑 100点 満点！</span>
            ) : currentScoreSummary.bestScore !== null ? (
              <span>
                {currentScoreSummary.passed ? '⭐ 合格 ' : '最高 '}: {currentScoreSummary.bestScore}点
              </span>
            ) : (
              <span>未受験</span>
            )}
          </div>
        </div>
      </header>

      {timeNotice && (
        <div
          role="status"
          aria-live="polite"
          style={{
            background: '#fffbeb',
            borderBottom: '1px solid #fde68a',
            color: '#92400e',
            fontSize: '13px',
            fontWeight: 700,
            padding: '8px 16px',
            textAlign: 'center',
          }}
          data-testid="exam-time-notice"
        >
          {timeNotice}
        </div>
      )}

      <main className={styles.main}>
        {/* モバイル（スマホ）専用: 問題用紙と解答用紙のワンタップ切り替えタブ */}
        <div className={styles.mobileTabNav} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'problem'}
            className={`${styles.mobileTabBtn} ${mobileTab === 'problem' ? styles.mobileTabBtnActive : ''}`}
            onClick={() => {
              sound.playPop();
              setMobileTab('problem');
            }}
            data-testid="mobile-tab-problem"
          >
            📄 問題用紙 ({currentPage}/{currentTotalPages})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'sheet'}
            className={`${styles.mobileTabBtn} ${mobileTab === 'sheet' ? styles.mobileTabBtnActive : ''}`}
            onClick={() => {
              sound.playPop();
              setMobileTab('sheet');
            }}
            data-testid="mobile-tab-sheet"
          >
            ✍️ 解答用紙 ({unansweredCount > 0 ? `残り${unansweredCount}欄` : '全問入力済'})
          </button>
        </div>

        {/* 左: 問題ページビューア（共通部品） */}
        <ExamProblemViewer
          stage={stage}
          currentYear={currentYear}
          currentSubject={currentSubject}
          currentSubjectLabel={currentSubjectData.subjectLabel}
          currentPage={currentPage}
          currentTotalPages={currentTotalPages}
          onPageChange={setCurrentPage}
          pageLayout={pageLayout}
          onPageLayoutChange={setPageLayout}
          scanZoom={scanZoom}
          onScanZoomChange={setScanZoom}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          pageImageData={pageImageData}
          nextPageImageData={nextPageImageData}
          currentPageContent={currentPageContent}
          currentSections={currentSections}
          className={mobileTab === 'sheet' ? styles.mobileHidden : ''}
          onNavigateToSheet={() => {
            sound.playPop();
            setMobileTab('sheet');
          }}
          unansweredCount={unansweredCount}
        />

        {/* 右: 解答用紙（設問番号順・大問ごとの構造化） */}
        <section
          className={`${styles.sheetArea} ${mobileTab === 'problem' ? styles.mobileHidden : ''}`}
          data-testid="challenge-answer-sheet"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ font: 'var(--font-heading)', margin: 0 }}>解答用紙</h2>
              <button
                type="button"
                className={styles.mobileFloatingJumpBtn}
                style={{ margin: 0, padding: '4px 10px', fontSize: '12px' }}
                onClick={() => {
                  sound.playPop();
                  setMobileTab('problem');
                }}
                data-testid="jump-to-problem-btn"
              >
                📄 問題を見る ❮
              </button>
            </div>
            <span style={{ fontSize: '13px', color: 'var(--text-subtle)' }}>
              全 {totalSlotCount} 欄{unansweredCount > 0 ? `（残り: ${unansweredCount} 欄）` : '（全欄入力済）'}
            </span>
          </div>

          <div className={styles.slotList}>
            {currentSections.map(sec => {
              const rikaSubSlots = currentSubject === 'rika' && sec.sectionNumber === 1
                ? sec.slots.filter(s => s.questionNumber === '1')
                : [];
              const isRikaSubGroup = rikaSubSlots.length > 1 && rikaSubSlots.some(s => Boolean(s.partNumber));
              // 国語大問1の漢字専用グリッドは、全スロットが漢字語句(term)のセクション（安田学園等）にのみ適用する
              const isKokugoKanjiGridSection =
                currentSubject === 'kokugo' &&
                sec.sectionNumber === 1 &&
                sec.slots.length > 0 &&
                sec.slots.every(s => s.answerType === 'term');

              return (
                <div key={sec.sectionNumber} className={styles.sectionGroup}>
                  <div className={styles.sectionHeader}>{sec.title} ({sec.pageRange})</div>

                  {/* 理科問1のような小問集合はスッキリ並べる（小問が複数かつ枝記号がある場合のみ） */}
                  {isRikaSubGroup && (
                    <div style={{ marginBottom: '12px' }}>
                      <div style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '6px' }}>大問{sec.sectionNumber} 問1</div>
                      <div className={styles.subSlotGrid}>
                        {rikaSubSlots.map(slot => (
                          <div key={slot.id} className={styles.slotItem}>
                            <label htmlFor={`slot-input-${slot.id}`} style={{ fontWeight: 'bold' }}>
                              {slot.partNumber ? `[${slot.partNumber}]` : slot.label}
                            </label>
                            <input
                              id={`slot-input-${slot.id}`}
                              name={`slot_${slot.id}`}
                              type="text"
                              placeholder="語句を入力"
                              className={styles.textInput}
                              value={answers[slot.id] || ''}
                              onChange={e => handleInputChange(slot.id, e.target.value)}
                              data-testid={`slot-${slot.id}`}
                              autoComplete="off"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 国語大問1の漢字10問（書き取り・読み）は専用グリッドでスッキリ配置 */}
                  {isKokugoKanjiGridSection && (
                    <div style={{ marginBottom: '12px' }}>
                      <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#be123c', marginBottom: '6px' }}>
                        ✏️ 漢字の書き取り（①〜⑤）と読み（⑥〜⑩）
                      </div>
                      <div className={styles.kanjiGrid}>
                        {sec.slots.map(slot => (
                          <div key={slot.id} className={styles.kanjiItem}>
                            <label htmlFor={`kanji-input-${slot.id}`} style={{ fontWeight: 'bold', fontSize: '12px', color: 'var(--text)' }}>
                              {slot.label}
                            </label>
                            <input
                              id={`kanji-input-${slot.id}`}
                              name={`kanji_${slot.id}`}
                              type="text"
                              placeholder={/^[ぁ-んー\s]+$/.test((slot.correctAnswer || '').trim()) ? 'ひらがなで入力' : '漢字を入力'}
                              className={styles.textInput}
                              style={{ height: '38px', fontSize: '14px' }}
                              value={answers[slot.id] || ''}
                              onChange={e => handleInputChange(slot.id, e.target.value)}
                              data-testid={`slot-${slot.id}`}
                              autoComplete="off"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* その他の設問 */}
                  {sec.slots
                    .filter(s => !(isRikaSubGroup && s.questionNumber === '1'))
                  .filter(() => !isKokugoKanjiGridSection)
                  .map(slot => {
                    const currentAns = answers[slot.id] || '';
                    const ansLen = currentAns.length;
                    // 文字数制限の検出（例: "50字以内" -> 50, "80字以内" -> 80, "30字以内" -> 30, "18字" -> 18, "66字" -> 66, "33字" -> 33）
                    const limitMatch = slot.label.match(/(\d+)字/) || (slot.stage2Prompt && slot.stage2Prompt.match(/(\d+)字/));
                    const charLimit = limitMatch ? parseInt(limitMatch[1], 10) : null;
                    const isOverLimit = charLimit ? ansLen > charLimit : false;
                    const isFit = charLimit ? (ansLen > 0 && ansLen <= charLimit) : false;
                    const hasJump = Boolean(kokugoUnderlinePages[slot.id]);

                    return (
                      <div key={slot.id} className={styles.slotItem} style={{ marginBottom: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px' }}>
                          <label style={{ fontWeight: 'bold' }}>
                            {slot.label.startsWith('大問') ? slot.label : `大問${sec.sectionNumber} ${slot.label}`}:
                          </label>
                          {hasJump && (
                            <button
                              type="button"
                              className={styles.jumpUnderlineBtn}
                              onClick={() => handleJumpToUnderline(slot.id)}
                              title="問題用紙の該当ページへジャンプします"
                              data-testid={`jump-btn-${slot.id}`}
                            >
                              {viewMode === 'image' ? `📄 p.${kokugoUnderlinePages[slot.id]?.page}を見る` : '📍 傍線部を見る'}
                            </button>
                          )}
                        </div>

                        {slot.answerType === 'open' ? (
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <textarea
                              id={`open-input-${slot.id}`}
                              name={`open_${slot.id}`}
                              placeholder={
                                currentSubject === 'kokugo'
                                  ? '記述の答えを入力（提出時に採点要素・キーワード判定が確認できます）'
                                  : '記述の答えを入力（提出時に自己採点要素を確認できます）'
                              }
                              className={styles.textArea}
                              style={{ height: currentSubject === 'kokugo' ? '90px' : '70px' }}
                              value={currentAns}
                              onChange={e => handleInputChange(slot.id, e.target.value)}
                              data-testid={`slot-${slot.id}`}
                              autoComplete="off"
                            />
                            {charLimit && (
                              <div
                                className={`${styles.charCounter} ${
                                  isOverLimit
                                    ? styles.charCounterOver
                                    : isFit
                                    ? styles.charCounterFit
                                    : styles.charCounterNormal
                                }`}
                              >
                                <span>✏️ 文字数: {ansLen} / {charLimit} 字</span>
                                {isOverLimit && <span>⚠️ 字数超過！</span>}
                              </div>
                            )}
                          </div>
                        ) : slot.answerType === 'numeric' ? (
                          <input
                            id={`numeric-input-${slot.id}`}
                            name={`numeric_${slot.id}`}
                            type="text"
                            inputMode={(slot.correctAnswer || '').includes('/') ? 'text' : 'decimal'}
                            placeholder={(slot.correctAnswer || '').includes('/') ? '数値・分数を入力（例: 12、5/6）' : '数値を入力（例: 12、3.5）'}
                            className={styles.textInput}
                            value={currentAns}
                            onChange={e => handleInputChange(slot.id, e.target.value)}
                            data-testid={`slot-${slot.id}`}
                            autoComplete="off"
                          />
                        ) : (slot.stage2Options || slot.options) ? (
                          <div
                            style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
                            data-testid={`slot-${slot.id}`}
                            data-value={currentAns}
                          >
                            {(() => {
                              const opts = (stage === 2 && slot.stage2Options) ? slot.stage2Options : (slot.options || []);
                              const symbolList = opts.map(o => o.trim().slice(0, 1)).filter(s => s.length > 0);
                              const isMulti = slot.answerType === 'multi_choice';
                              const selectedSymbols = isMulti
                                ? parseMultiChoiceSymbols(currentAns)
                                : currentAns
                                ? [currentAns]
                                : [];
                              return (
                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                                  {symbolList.map(sym => {
                                    const isSelected = selectedSymbols.includes(sym);
                                    return (
                                      <button
                                        key={sym}
                                        type="button"
                                        onClick={() => {
                                          if (isMulti) {
                                            const nextVal = toggleMultiChoiceSymbol(currentAns, sym, symbolList);
                                            handleInputChange(slot.id, nextVal);
                                          } else {
                                            handleInputChange(slot.id, isSelected ? '' : sym);
                                          }
                                        }}
                                        style={{
                                          minWidth: '44px',
                                          height: '42px',
                                          padding: '6px 16px',
                                          borderRadius: '8px',
                                          border: isSelected ? '2px solid var(--primary)' : '1px solid var(--border)',
                                          background: isSelected ? 'var(--primary)' : 'var(--surface)',
                                          color: isSelected ? '#ffffff' : 'var(--text)',
                                          fontWeight: isSelected ? 700 : 600,
                                          cursor: 'pointer',
                                          fontSize: '16px',
                                          boxShadow: isSelected ? '0 2px 6px rgba(37,99,235,0.3)' : '0 1px 2px rgba(0,0,0,0.05)',
                                          transition: 'all 120ms ease',
                                        }}
                                        data-testid={`quick-btn-${slot.id}-${sym}`}
                                        aria-pressed={isSelected}
                                      >
                                        {sym}
                                      </button>
                                    );
                                  })}
                                  {currentAns && (
                                    <span
                                      style={{
                                        fontSize: '13px',
                                        color: 'var(--primary)',
                                        fontWeight: 700,
                                        marginLeft: '4px',
                                      }}
                                    >
                                      ✓ 選択中{isMulti ? '（複数可）' : ''}: 【{currentAns}】
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <input
                              id={`term-input-${slot.id}`}
                              name={`term_${slot.id}`}
                              type="text"
                              placeholder={
                                slot.label.includes('最初と最後')
                                  ? '最初5字〜最後5字（例: 最初の五字〜最後の五字）'
                                  : '語句を入力'
                              }
                              className={styles.textInput}
                              value={currentAns}
                              onChange={e => handleInputChange(slot.id, e.target.value)}
                              data-testid={`slot-${slot.id}`}
                              autoComplete="off"
                            />
                            {charLimit && (
                              <div
                                className={`${styles.charCounter} ${
                                  isOverLimit
                                    ? styles.charCounterOver
                                    : isFit
                                    ? styles.charCounterFit
                                    : styles.charCounterNormal
                                }`}
                              >
                                <span>✏️ 文字数: {ansLen} / {charLimit} 字</span>
                                {isOverLimit && <span>⚠️ 字数超過！</span>}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          <div style={{ marginTop: '12px', textAlign: 'center' }}>
            <button
              className={styles.submitExamBtn}
              onClick={handleOpenSubmitConfirm}
              data-testid="submit-exam-btn"
            >
              こたえを出して採点する
            </button>
            <div style={{ fontSize: '11px', color: 'var(--text-subtle)', marginTop: '6px' }}>
              ※ 制限時間（{currentSubjectData.timeLimitMinutes}分）がゼロになると自動で提出・採点に進みます。
            </div>
          </div>
        </section>
      </main>

      {/* 画面端の手書きメモ・筆算パネル（閉じてもストローク配列を親で保持し再オープン時に復元） */}
      <div
        className={styles.scratchFloatingContainer}
        data-testid="challenge-scratch-floating-container"
      >
        {isScratchPadOpen ? (
          <div className={styles.scratchPadWrapper}>
            <ScratchPadCanvas
              initialHeight={240}
              showCloseButton={true}
              onClose={() => setIsScratchPadOpen(false)}
              initialStrokes={savedScratchStrokesRef.current}
              onStrokesChange={strokes => {
                savedScratchStrokesRef.current = strokes;
              }}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              sound.playPop();
              setIsScratchPadOpen(true);
            }}
            className={styles.scratchFloatingBtn}
            data-testid="challenge-open-scratch-btn"
            title="手書きメモを開く"
          >
            <span>✏️</span>
            <span>手書きメモ</span>
          </button>
        )}
      </div>





      {/* 過去の採点カルテ・成績表モーダル */}
      {showHistoryModal && (
        <FinalExamHistoryModal onClose={() => setShowHistoryModal(false)} />
      )}

      {/* 提出確認ダイアログ */}
      <SubmitConfirmModal
        isOpen={showSubmitConfirmModal}
        unansweredCount={unansweredCount}
        onConfirm={() => handleProceedSubmit(false)}
        onCancel={() => setShowSubmitConfirmModal(false)}
      />

      {/* 試験一時停止・中断確認ポップアップ */}
      <PauseConfirmModal
        isOpen={isPaused}
        title="試験を一時停止中"
        description={
          <>
            試験タイマーと進行を一時停止しています。<br />
            一息ついて、どうするか選んでね。
          </>
        }
        resumeLabel="▶ 試験をつづける"
        saveQuitLabel="💾 ここまでの解答を残してホームへ"
        saveQuitTitle="解答した内容を保存してホームへ戻ります"
        resetLabel="🔄 この試験をリセットして最初から（ホームへ）"
        onResume={() => setIsPaused(false)}
        onSaveAndQuit={() => {
          savePausedAnswering({
            version: 1,
            year: currentYear,
            subject: currentSubject,
            answers,
            currentPage,
            remainingSeconds: subjectTimes[currentSubject] ?? 0,
            timestamp: Date.now(),
          });
          setIsPaused(false);
          navigate('/');
        }}
        onResetAndQuit={() => {
          clearPausedAnswering(currentYear, currentSubject);
          clearPendingReview(currentYear, currentSubject);
          clearFinalizedReview(currentYear, currentSubject);
          setAnswers({});
          setIsPaused(false);
          navigate('/');
        }}
      />
    </div>
  );
};
