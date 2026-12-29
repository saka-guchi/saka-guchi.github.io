import React, { useState, useEffect, useMemo, Suspense, lazy } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppStore } from '../store/appStore';
import { ANIMAL_STAMPS } from '../data/animal-stamps';
import { getMasteryLevelInfo, getSkillStage, getNextGoalHint } from '../utils/mastery-helper';
import { ALL_PROGRESS_SKILLS, type ComprehensiveSkillProgressItem } from '../data/all-skills';
import { THEME_ENHANCEMENTS } from '../data/vet-curriculum-enhancement';
import { QuickFlashCardModal } from '../components/QuickFlashCardModal';
import { FinalExamHistoryModal } from '../components/FinalExamHistoryModal';
import { getMemoryRetention } from '../utils/memory-retention';
import { getRetentionStatusMeta } from '../domain/forgetting-curve';
import { getDailyQuestionMemoryBreakdown, getDueReviewCount } from '../utils/question-stats-store';
import {
  calculateExamChartCompletion,
  calculateStreakDays,
  getStudyActivitySummary,
  type StudyActivitySummary,
} from '../utils/progress-analytics';
import { sound } from '../utils/sound-effects';
import { fireConfetti } from '../utils/confetti';
import { getDaysUntilExam } from '../utils/countdown-helper';
import { AnimatedVetPet } from '../components/AnimatedVetPet';
import { REFERENCE_BOOKS } from '../data/extra-history-80';
import { getRefBookProgress, getRefBookDueCount, getRefBookSrsMap } from '../utils/reference-book-store';
import type { Subject, FinalChallengeResult } from '../types';
import { db } from '../db';
import {
  SUPPORTED_EXAM_YEARS,
  EXAM_SCHOOLS,
  getExamMeta,
  type ExamYear,
  type ExamSchoolId,
} from '../data/final-challenge-meta';

// 参考書モーダル（5冊分の大型JSON約715KBを含む）および保護者モーダル（115KB）は起動時にのみ遅延読み込み
const ReferenceBookQuizModal = lazy(() =>
  import('../components/ReferenceBookQuizModal').then(m => ({ default: m.ReferenceBookQuizModal }))
);
const ImageMaskStudyModal = lazy(() =>
  import('../components/ImageMaskStudyModal').then(m => ({ default: m.ImageMaskStudyModal }))
);
const HistoryQuestModal = lazy(() =>
  import('../components/HistoryQuestModal').then(m => ({ default: m.HistoryQuestModal }))
);
const ParentDashboardModal = lazy(() =>
  import('../components/ParentDashboardModal').then(m => ({ default: m.ParentDashboardModal }))
);
import { getAllExamScoreSummaries } from '../utils/exam-scores';
import { getPointsSummary, type PointsSummary } from '../utils/points-manager';
import { PointsNotebookModal } from '../components/PointsNotebookModal';
import { HomeTopMentorSection } from '../components/home/HomeTopMentorSection';
import { HomeInfoModals } from '../components/home/HomeInfoModals';
import { hasInProgressExam } from '../utils/final-challenge-storage';
import { getDailyQuote, getRandomQuote, type InspirationalQuote } from '../data/quotes';
import {
  getDailyPickupAdvice,
  getRandomAdvice,
  getSchoolCompletionStats,
  type HighlightAdviceItem,
} from '../utils/school-advice';
import { type SchoolId } from '../data/school-advice-data';
import styles from './HomePage.module.css';
import { useBodyScrollLock } from '../utils/use-body-scroll-lock';

type ThemeType = 'default' | 'sakura' | 'mint' | 'lavender' | 'night';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { settings, updateSettings, currentSessionQuestions, startDailySession, startSkillFocusSession, startSingleQuestionSession } = useAppStore();
  const daysUntilExam = getDaysUntilExam(settings.targetExamDate);
  const targetExamDateShort = useMemo(() => {
    const raw = settings.targetExamDate || '2027-02-01';
    const [y, m, d] = raw.split('-').map(Number);
    if (!y || !m || !d) return '2027/2/1';
    return `${y}/${m}/${d}`;
  }, [settings.targetExamDate]);
  const [showStampModal, setShowStampModal] = useState(false);
  // カルテ全快スタンプの教科フィルター
  const [chartStampSubject, setChartStampSubject] = useState<'all' | 'rika' | 'sansu' | 'shakai' | 'kokugo'>('all');
  // 開いたカルテスタンプのID一覧（開きっぱなし維持）
  const [openedChartStampIds, setOpenedChartStampIds] = useState<string[]>([]);
  const [showLevelHelpModal, setShowLevelHelpModal] = useState(false);
  const [showCompletionHelpModal, setShowCompletionHelpModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [examHistory, setExamHistory] = useState<FinalChallengeResult[]>([]);
  const [pointsSummary, setPointsSummary] = useState<PointsSummary>(() => getPointsSummary());
  const [showPointsNotebookModal, setShowPointsNotebookModal] = useState<boolean>(false);
  const [selectedExamSchool, setSelectedExamSchool] = useState<ExamSchoolId>('yasuda');
  const [selectedExamYear, setSelectedExamYear] = useState<ExamYear>(2026);
  const [showAllExamYears, setShowAllExamYears] = useState(false);
  const [currentQuote, setCurrentQuote] = useState<InspirationalQuote>(() => getDailyQuote());
  const [refBookQuizCount, setRefBookQuizCount] = useState<5 | 10 | 15>(() => {
    try {
      const v = Number(localStorage.getItem('junior_vet_refbook_quiz_count'));
      return v === 5 || v === 10 || v === 15 ? v : 10;
    } catch {
      return 10;
    }
  });
  const [refBookMaskCount, setRefBookMaskCount] = useState<3 | 5 | 10>(() => {
    try {
      const v = Number(localStorage.getItem('junior_vet_refbook_mask_count'));
      return v === 3 || v === 5 || v === 10 ? v : 5;
    } catch {
      return 5;
    }
  });

  // 志望校アドバイス用ステート（JST決定論的日替わりで初期化）
  const [adviceSchoolFilter, setAdviceSchoolFilter] = useState<SchoolId | 'all'>('all');
  const [currentAdvice, setCurrentAdvice] = useState<HighlightAdviceItem>(() => getDailyPickupAdvice());
  const [adviceStats, setAdviceStats] = useState<{ chiyodaChecked: number; chiyodaTotal: number; meguroChecked: number; meguroTotal: number }>(() => {
    const c = getSchoolCompletionStats('chiyoda');
    const m = getSchoolCompletionStats('meguro');
    return { chiyodaChecked: c.checked, chiyodaTotal: c.total, meguroChecked: m.checked, meguroTotal: m.total };
  });

  const handleNextAdvice = (targetSchool: SchoolId | 'all' = adviceSchoolFilter) => {
    sound.playPop();
    setCurrentAdvice(prev => getRandomAdvice(prev.item.id, targetSchool));
  };

  const handleSelectAdviceSchool = (school: SchoolId | 'all') => {
    sound.playPop();
    setAdviceSchoolFilter(school);
    setCurrentAdvice(prev => getRandomAdvice(school === adviceSchoolFilter ? prev.item.id : undefined, school));
  };

  useEffect(() => {
    const handleAdviceUpdate = () => {
      const c = getSchoolCompletionStats('chiyoda');
      const m = getSchoolCompletionStats('meguro');
      setAdviceStats({ chiyodaChecked: c.checked, chiyodaTotal: c.total, meguroChecked: m.checked, meguroTotal: m.total });
    };
    window.addEventListener('school-advice-updated', handleAdviceUpdate);
    return () => window.removeEventListener('school-advice-updated', handleAdviceUpdate);
  }, []);

  const handleNextQuote = () => {
    sound.playPop();
    setCurrentQuote(prev => getRandomQuote(prev.id, 'all'));
  };

  useEffect(() => {
    db.finalChallengeResults.toArray().then(setExamHistory);
  }, [showHistoryModal]);

  const examSummaries = useMemo(() => {
    return getAllExamScoreSummaries(examHistory);
  }, [examHistory]);
  const [showParentModal, setShowParentModal] = useState(false);
  const [showAllAnimalsModal, setShowAllAnimalsModal] = useState(false);
  const isAnyInlineModalOpen = Boolean(
    showStampModal ||
    showCompletionHelpModal ||
    showLevelHelpModal ||
    showAllAnimalsModal
  );
  useBodyScrollLock(isAnyInlineModalOpen);

  // インラインモーダル4種のEscapeキー閉鎖対応
  useEffect(() => {
    if (!isAnyInlineModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowStampModal(false);
        setShowCompletionHelpModal(false);
        setShowLevelHelpModal(false);
        setShowAllAnimalsModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAnyInlineModalOpen]);
  const [flashCardSkillId, setFlashCardSkillId] = useState<string | null>(null);
  const [isFlashCardModalOpen, setIsFlashCardModalOpen] = useState(false);
  const [activePatientSkillId, setActivePatientSkillId] = useState<string | null>(null);
  const [activeRefBookId, setActiveRefBookId] = useState<string | null>(null);
  const [activeRefBookInitialView, setActiveRefBookInitialView] = useState<'play' | 'atlas'>('play');
  const [selectedRefBookId, setSelectedRefBookId] = useState<string>('history-80');
  const [refBookTick, setRefBookTick] = useState<number>(0);

  // テーマ・サウンド状態
  const [currentTheme, setCurrentTheme] = useState<ThemeType>('default');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [selectedSkillSubject, setSelectedSkillSubject] = useState<'rika' | 'sansu' | 'shakai' | 'kokugo'>('rika');
  // 今日の学習の出題教科（複数選択可能。初期値は全4教科）
  const ALL_STUDY_SUBJECTS: Subject[] = ['rika', 'sansu', 'shakai', 'kokugo'];
  const [selectedStudySubjects, setSelectedStudySubjects] = useState<Subject[]>(['rika', 'sansu', 'shakai', 'kokugo']);
  // スマホ向け下段ビュー切り替え（カルテ進度 or 認定試験）
  const [mobileBottomTab, setMobileBottomTab] = useState<'progress' | 'exam'>('progress');
  // カルテ進度内のマスター達成テーマの開閉（スマホでの過剰スクロール防止）
  const [showMasteredSkills, setShowMasteredSkills] = useState(false);
  // レベルアップをめざすテーマの開閉（デフォルト折りたたみ）
  const [showUnmasteredSkills, setShowUnmasteredSkills] = useState(false);
  const [, setRetentionTick] = useState(0);
  const [, setSkillStagesTick] = useState(0);

  // 見直しページの「つぎの一歩」（第二段：教科単位の導線）からのクエリ遷移対応
  useEffect(() => {
    const param = searchParams.get('caseStudySubject');
    if (!param) return;

    const validSubjects: Subject[] = ['rika', 'sansu', 'shakai', 'kokugo'];
    const isValid = (validSubjects as string[]).includes(param);

    // クエリをURLから取り除く（replaceで置換）
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('caseStudySubject');
    setSearchParams(nextParams, { replace: true });

    if (!isValid) return;

    const targetSub = param as Subject;
    setSelectedSkillSubject(targetSub);
    setMobileBottomTab('progress');

    // 治療中の症例（未全快）が1件以上あるときだけアコーディオンを開く
    const hasUnmastered = ALL_PROGRESS_SKILLS.some((s) => {
      if (s.subject !== targetSub) return false;
      const st = getSkillStage(s.id, s.stage);
      return st !== 'M4' && st !== 'M5' && st !== 'M6';
    });
    if (hasUnmastered) {
      setShowUnmasteredSkills(true);
    }

    setTimeout(() => {
      const el = document.querySelector('[data-testid="card-weakness"]');
      if (el && typeof el.scrollIntoView === 'function') {
        const prefersReduced =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        try {
          el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
        } catch {
          // jsdom fallback
        }
      }
    }, 0);
  }, [searchParams, setSearchParams]);

  // 合格カルテ完成度（%）と連続学習日数（ストリーク）と復習チャンス件数の動的計算
  const [completionPercent, setCompletionPercent] = useState<number>(() => calculateExamChartCompletion());
  const [dueReviewCount, setDueReviewCount] = useState<number>(() => getDueReviewCount());
  const [studyStreak, setStudyStreak] = useState<number>(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = localStorage.getItem('junior_vet_study_streak');
      return saved ? parseInt(saved, 10) || 0 : 0;
    }
    return 0;
  });
  const [studyActivity, setStudyActivity] = useState<StudyActivitySummary>({
    totalStudyDays: 0,
    bestStreak: 0,
  });

  useEffect(() => {
    let isMounted = true;

    // 記憶定着度更新時・ストリーク更新時・スキルステージ更新時の同期リスナー
    const handleRetentionUpdate = () => {
      if (!isMounted) return;
      setRetentionTick(t => t + 1);
      setCompletionPercent(calculateExamChartCompletion());
      setDueReviewCount(getDueReviewCount());
    };
    const handleSkillStageUpdate = () => {
      if (!isMounted) return;
      setSkillStagesTick(t => t + 1);
      setCompletionPercent(calculateExamChartCompletion());
    };
    const handleStreakUpdate = (e: any) => {
      if (!isMounted) return;
      if (typeof e.detail?.streak === 'number') {
        setStudyStreak(e.detail.streak);
      } else {
        calculateStreakDays().then(val => {
          if (isMounted) setStudyStreak(val);
        });
      }
    };

    window.addEventListener('memory-retention-updated', handleRetentionUpdate);
    window.addEventListener('skill-stage-updated', handleSkillStageUpdate);
    window.addEventListener('study-streak-updated', handleStreakUpdate);

    const handlePointsUpdate = () => {
      if (!isMounted) return;
      setPointsSummary(getPointsSummary());
    };
    window.addEventListener('junior-vet-points-updated', handlePointsUpdate);

    // 初期マウント時のストリーク・通算学習日数計算
    calculateStreakDays().then(val => {
      if (isMounted) setStudyStreak(val);
    });
    getStudyActivitySummary().then(summary => {
      if (isMounted) setStudyActivity(summary);
    });

    return () => {
      isMounted = false;
      window.removeEventListener('memory-retention-updated', handleRetentionUpdate);
      window.removeEventListener('skill-stage-updated', handleSkillStageUpdate);
      window.removeEventListener('study-streak-updated', handleStreakUpdate);
      window.removeEventListener('junior-vet-points-updated', handlePointsUpdate);
    };
  }, []);

  useEffect(() => {
    try {
      setSoundEnabled(sound.isEnabled());

      // 保存済みテーマの復元
      const savedTheme = (localStorage.getItem('junior_vet_theme') as ThemeType) || 'default';
      setCurrentTheme(savedTheme);
      applyTheme(savedTheme);
    } catch {
      // ignore
    }
  }, []);

  const applyTheme = (theme: ThemeType) => {
    try {
      if (theme === 'default') {
        document.documentElement.removeAttribute('data-theme');
      } else {
        document.documentElement.setAttribute('data-theme', theme);
      }
    } catch {
      // ignore
    }
  };

  const cycleTheme = () => {
    sound.playPop();
    const order: ThemeType[] = ['default', 'sakura', 'mint', 'lavender', 'night'];
    const nextIndex = (order.indexOf(currentTheme) + 1) % order.length;
    const nextTheme = order[nextIndex];
    setCurrentTheme(nextTheme);
    applyTheme(nextTheme);
    try {
      localStorage.setItem('junior_vet_theme', nextTheme);
    } catch {
      // ignore
    }
  };

  const handleToggleSound = () => {
    const next = sound.toggle();
    setSoundEnabled(next);
    updateSettings({ soundEnabled: next });
  };

  useEffect(() => {
    setSoundEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  const isAllSubjectsSelected = selectedStudySubjects.length === ALL_STUDY_SUBJECTS.length;

  const handleToggleSubject = (sub: Subject) => {
    sound.playPop();
    if (selectedStudySubjects.includes(sub)) {
      // 既に選択中の科目をタップした場合: 2教科以上あれば解除（最低1教科は常に選択維持）
      if (selectedStudySubjects.length > 1) {
        setSelectedStudySubjects(selectedStudySubjects.filter(s => s !== sub));
      }
    } else {
      // 未選択の科目をタップして追加
      setSelectedStudySubjects([...selectedStudySubjects, sub]);
    }
  };

  const isDailyPaused = (() => {
    try {
      return localStorage.getItem('jvet:daily-session-paused') === '1';
    } catch {
      return false;
    }
  })();

  const availableRefBooks = REFERENCE_BOOKS.filter(b => b.status === 'available');
  const selectedRefBook =
    availableRefBooks.find(b => b.id === selectedRefBookId) || availableRefBooks[0];

  const isRefBookPaused = (() => {
    void refBookTick;
    try {
      return Boolean(localStorage.getItem(`jvet:refbook-paused:${selectedRefBook.id}`));
    } catch {
      return false;
    }
  })();

  const selectedRefBookProgress = (() => {
    void refBookTick;
    return getRefBookProgress(selectedRefBook.id);
  })();

  const selectedRefBookDueCount = (() => {
    void refBookTick;
    if (selectedRefBook.mode !== 'image_mask') return 0;
    return getRefBookDueCount(selectedRefBook.id);
  })();

  const selectedRefBookUnprescribedCount = (() => {
    void refBookTick;
    const total = selectedRefBook.availableQuestionsCount;
    if (selectedRefBook.mode === 'image_mask') {
      const reviewedCount = Math.max(
        Object.keys(getRefBookSrsMap(selectedRefBook.id)).length,
        selectedRefBookProgress.masteredIds.length
      );
      return Math.max(0, total - reviewedCount);
    }
    return Math.max(0, total - selectedRefBookProgress.masteredIds.length);
  })();

  const dailyQuestionCount = settings.dailyQuestionCount || 10;

  const dailyMemoryBreakdown = useMemo(() => {
    void dueReviewCount;
    return getDailyQuestionMemoryBreakdown(
      isAllSubjectsSelected ? undefined : selectedStudySubjects
    );
  }, [dueReviewCount, isAllSubjectsSelected, selectedStudySubjects]);

  const getStartButtonLabel = () => {
    return `${isDailyPaused ? '⏳' : '▶'} 本日の診察をはじめる（${dailyQuestionCount}問）`;
  };

  const getRefBookSubjectIcon = (subject: string): string => {
    switch (subject) {
      case 'shakai':
        return '🗾';
      case 'kokugo':
        return '📖';
      case 'sansu':
        return '📐';
      case 'rika':
        return '🧪';
      default:
        return '📚';
    }
  };

  const isSelectedRefBookMask = selectedRefBook.mode === 'image_mask';
  const selectedRefBookCount = isSelectedRefBookMask ? refBookMaskCount : refBookQuizCount;
  const selectedRefBookUnit = isSelectedRefBookMask ? '枚' : '問';

  const handleStartToday = () => {
    sound.playChime();
    if (isDailyPaused && currentSessionQuestions.length > 0) {
      navigate('/study');
      return;
    }
    try {
      localStorage.removeItem('jvet:daily-session-paused');
    } catch {
      // ignore
    }
    startDailySession(isAllSubjectsSelected ? undefined : selectedStudySubjects);
    navigate('/study');
  };

  const getSubjectBadgeText = (subject: Subject) => {
    switch (subject) {
      case 'rika': return '出題教科：🧪 理科';
      case 'sansu': return '出題教科：📐 算数';
      case 'shakai': return '出題教科：🗾 社会';
      case 'kokugo': return '出題教科：📖 国語';
      default: return '出題教科';
    }
  };

  // 全スキルの動的ステージ反映
  const enrichedSkills: ComprehensiveSkillProgressItem[] = ALL_PROGRESS_SKILLS.map(skill => {
    const stage = getSkillStage(skill.id, skill.stage);
    const isMastered = stage === 'M4' || stage === 'M5';
    const nextGoalHint = getNextGoalHint(stage);
    return {
      ...skill,
      stage,
      isMastered,
      nextGoalHint,
    };
  });

  // 全カルテスキルのうち全快（M4/M5マスター）したスキル
  const allMasteredSkills = enrichedSkills.filter(s => s.isMastered);

  // カルテスキルのスタンプ情報ヘルパー
  const getSkillStampDetails = (skill: ComprehensiveSkillProgressItem) => {
    const enhance = THEME_ENHANCEMENTS[skill.id];
    const icon = enhance?.patientAnimal?.icon || skill.patientIcon || '🐾';
    const name = enhance?.patientAnimal?.name || skill.patientName || '患者どうぶつ';
    const role = enhance?.patientAnimal?.role || `${skill.subjectLabel}マスター`;
    const symptom = enhance?.patientAnimal?.symptom || `「${skill.title}のカルテをマスターしてくれてありがとう！すっかり元気になったよ！」`;
    const examPoint = enhance?.flashCard?.examPoint || enhance?.flashCard?.tip || `💡 急所ポイント: ${skill.nextGoalHint}。毎日の復習で全快をキープしよう！`;
    return { icon, name, role, symptom, examPoint };
  };

  const nextUnmasteredSkill = enrichedSkills.find(s => !s.isMastered);
  const nextAnimalDetails = nextUnmasteredSkill ? getSkillStampDetails(nextUnmasteredSkill) : null;

  // 科目別フィルター（小学生向け科目タブ：理科・算数・社会・国語）
  const filteredSkills = enrichedSkills.filter(skill => {
    return skill.subject === selectedSkillSubject;
  });

  const masteredCount = filteredSkills.filter(s => s.isMastered).length;
  const remainingCount = filteredSkills.length - masteredCount;

  // 全科目の合計マスター数および各教科のマスター数・スキル数
  const totalMasteredCount = enrichedSkills.filter(s => s.isMastered).length;
  const totalSkillsCount = enrichedSkills.length;
  const totalRemainingCount = totalSkillsCount - totalMasteredCount;

  const rikaCount = enrichedSkills.filter(s => s.subject === 'rika').length;
  const sansuCount = enrichedSkills.filter(s => s.subject === 'sansu').length;
  const shakaiCount = enrichedSkills.filter(s => s.subject === 'shakai').length;
  const kokugoCount = enrichedSkills.filter(s => s.subject === 'kokugo').length;

  const rikaMasteredCount = enrichedSkills.filter(s => s.subject === 'rika' && s.isMastered).length;
  const sansuMasteredCount = enrichedSkills.filter(s => s.subject === 'sansu' && s.isMastered).length;
  const shakaiMasteredCount = enrichedSkills.filter(s => s.subject === 'shakai' && s.isMastered).length;
  const kokugoMasteredCount = enrichedSkills.filter(s => s.subject === 'kokugo' && s.isMastered).length;

  const rikaRemainingCount = rikaCount - rikaMasteredCount;
  const sansuRemainingCount = sansuCount - sansuMasteredCount;
  const shakaiRemainingCount = shakaiCount - shakaiMasteredCount;
  const kokugoRemainingCount = kokugoCount - kokugoMasteredCount;

  const themeIcons: Record<ThemeType, string> = {
    default: '🩺 クリニック',
    sakura: '🌸 サクラ',
    mint: '🌿 ミント',
    lavender: '💜 ラベンダー',
    night: '🌙 夜空自習室',
  };

  return (
    <div className={styles.pageContainer} data-testid="home-page">
      {/* ヘッダー */}
      <header className={styles.header} data-testid="header">
        <div className={styles.headerLeft}>
          <AnimatedVetPet size={48} />
          <div className={styles.titleGroup}>
            <div className={styles.subTitle}>🐾 めざせ！未来のどうぶつのお医者さん</div>
            <h1 className={styles.mainTitle}>みならい獣医さんの中学受験カルテ</h1>
          </div>
        </div>

        <div className={styles.headerRight}>
          {/* ステータス情報バッジ群（カウントダウン・連続日数・完成度） */}
          <div className={styles.headerStatusGroup}>
            {/* 受験カウントダウン */}
            <div
              className={styles.countdownBadge}
              title={`${targetExamDateShort}の受験本番まであと${daysUntilExam}日！一歩ずつマスターしていこう🐾`}
              data-testid="exam-countdown-badge"
            >
              <span>🎯</span>
              <span>{targetExamDateShort} 本番まで あと <strong className={styles.countdownNumber}>{daysUntilExam}</strong> 日！</span>
            </div>

            {/* 連続学習ストリーク（途切れても通算・最長記録を併記して離脱を防止） */}
            <div
              className={styles.streakBadge}
              title={
                studyActivity.totalStudyDays > 0
                  ? `連続学習: ${studyStreak}日 / 通算: ${studyActivity.totalStudyDays}日 / 最長記録: ${Math.max(studyStreak, studyActivity.bestStreak)}日`
                  : '連続学習日数'
              }
              data-testid="streak-badge"
            >
              <span>{studyStreak > 0 ? '🔥' : '🌱'}</span>
              <span>
                {studyStreak > 0
                  ? `${studyStreak}日れんぞく！`
                  : studyActivity.totalStudyDays > 0
                  ? `通算${studyActivity.totalStudyDays}日！今日から再開`
                  : '今日からスタート！'}
              </span>
            </div>


          </div>

          {/* 右上操作コントロール群 */}
          <div className={styles.headerControls}>
            {/* こころの相談室ボタン */}
            <button
              className={styles.mentalCareBadgeBtn}
              onClick={() => {
                sound.playPop();
                navigate('/mental-care');
              }}
              title="こころの相談室（モヤモヤ仕分けパズル・お守りコーピング・哲学対話）"
              aria-label="こころの相談室"
              data-testid="header-mental-care-btn"
            >
              <span className={styles.btnEmoji}>💚</span>
              <span>こころの相談室</span>
            </button>

            {/* 指導医ログボタン */}
            <button
              className={styles.parentBadgeBtn}
              onClick={() => {
                sound.playPop();
                setShowParentModal(true);
              }}
              title="指導医ログ（学習進度グラフ・ほめ言葉ヒント・A4弱点印刷）"
              aria-label="指導医ログ"
              data-testid="header-parent-btn"
            >
              <span className={styles.btnEmoji}>👨‍⚕️</span>
              <span>指導医ログ</span>
            </button>

            {/* テーマ着せ替えボタン */}
            <button
              className={styles.controlBtn}
              onClick={cycleTheme}
              title={`カラーテーマ切り替え: 現在 ${themeIcons[currentTheme]}`}
              aria-label="テーマ切り替え"
            >
              {currentTheme === 'sakura' ? '🌸' : currentTheme === 'mint' ? '🌿' : currentTheme === 'lavender' ? '💜' : currentTheme === 'night' ? '🌙' : '🎨'}
            </button>

            {/* サウンド切り替えボタン */}
            <button
              className={styles.controlBtn}
              onClick={handleToggleSound}
              title={soundEnabled ? '効果音: ON（クリックで消音）' : '効果音: OFF（クリックで有効化）'}
              aria-label="効果音切り替え"
            >
              {soundEnabled ? '🔔' : '🔕'}
            </button>

            {/* 設定メニューボタン */}
            <button
              className={styles.menuBtn}
              onClick={() => {
                sound.playPop();
                navigate('/settings');
              }}
              title="設定・データ管理"
              aria-label="設定と教材の読み込み"
              data-testid="header-menu-btn"
            >
              ⚙️
            </button>
          </div>
        </div>
      </header>

      {/* メインコンテンツ */}
      <main className={styles.mainContent}>
        {/* 最上段 2カラムグリッド（左: ナース猫ミケちゃん / 右: 志望校アドバイス） */}
        <HomeTopMentorSection
          currentQuote={currentQuote}
          onNextQuote={() => handleNextQuote()}
          currentAdvice={currentAdvice}
          adviceSchoolFilter={adviceSchoolFilter}
          adviceStats={adviceStats}
          onNextAdvice={() => handleNextAdvice()}
          onSelectAdviceSchool={handleSelectAdviceSchool}
          onOpenSchoolAdvice={(schoolId) => {
            sound.playPop();
            navigate(`/school-advice?school=${schoolId}`);
          }}
        />

        {/* ゾーン1: 上段2カラム（診察トレーニング と 知識の処方箋） */}
        <div className={styles.topCardsGrid}>
          {/* 左カラム: 診察トレーニング */}
          <section className={styles.todayCard} data-testid="today-study-card">
            <div className={styles.todayCardContent} data-testid="card-breakdown">
              <div className={styles.areaHeaderRow}>
                <h2 className={styles.areaTitle}>🩺 診察トレーニング</h2>
                <div className={styles.areaMetaGroup}>
                  <span className={styles.areaEstimatedTime}>⏱️ 目安: 約5分</span>
                  <span
                    className={styles.areaPointsBadge}
                    data-testid="reward-badge-daily"
                    title="1問正解ごとに 元気のもと +1個（最大10個）"
                  >
                    🐾 元気のもと +1個
                  </span>
                </div>
              </div>
              <p className={styles.areaDescription}>
                忘れてそうな入試問題が出題されるよ
              </p>

              {/* 出題教科セグメントコントロール（複数選択対応・トグルUI） */}
              <div className={styles.subjectSelectContainer}>
                <div className={styles.subjectSelectHeader}>
                  <span className={styles.subjectSelectTitle}>
                    出題教科（タップで複数選べるよ！）:
                  </span>
                  <span className={styles.subjectSelectCount}>
                    {isAllSubjectsSelected ? '🌟 全教科ミックス' : `🎯 ${selectedStudySubjects.length}教科を選択中`}
                  </span>
                </div>
                <div className={styles.categoryFilterRow} role="group" aria-label="出題教科の選択（複数選択可能）">
                  {[
                    { id: 'rika' as Subject, label: '理科', icon: '🧪' },
                    { id: 'sansu' as Subject, label: '算数', icon: '📐' },
                    { id: 'shakai' as Subject, label: '社会', icon: '🗾' },
                    { id: 'kokugo' as Subject, label: '国語', icon: '📖' },
                  ].map(sub => {
                    const isSelected = selectedStudySubjects.includes(sub.id);
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        className={`${styles.categoryFilterBtn} ${isSelected ? styles.categoryFilterBtnActive : ''}`}
                        onClick={() => handleToggleSubject(sub.id)}
                        data-testid={`study-subject-${sub.id}`}
                        aria-pressed={isSelected}
                        title={`クリックして${sub.label}を出題教科に追加/解除`}
                      >
                        {isSelected ? `✓ ${sub.icon} ${sub.label}` : `${sub.icon} ${sub.label}`}
                      </button>
                    );
                  })}
                </div>
              </div>


              {/* 進捗・記憶度別＆未学習の問題数内訳（1行並び） */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '6px',
                  fontSize: '11px',
                  fontWeight: 700,
                  marginTop: '8px',
                }}
                data-testid="daily-memory-tiers"
              >
                <span
                  title="記憶度80%以上のしっかり定着した問題"
                  style={{
                    color: 'var(--success-text, #047857)',
                    background: 'var(--success-weak, #ecfdf5)',
                    padding: '3px 8px',
                    borderRadius: '999px',
                  }}
                >
                  ✨ 全快 {dailyMemoryBreakdown.mastered}問
                </span>
                <span
                  title="記憶度50〜79%のそろそろ復習したい問題"
                  style={{
                    color: 'var(--warning-text, #b45309)',
                    background: 'var(--warning-weak, #fffbeb)',
                    padding: '3px 8px',
                    borderRadius: '999px',
                  }}
                >
                  👀 経過観察 {dailyMemoryBreakdown.review}問
                </span>
                <span
                  title="記憶度49%以下の優先して復習したい問題"
                  style={{
                    color: 'var(--error-text, #c2410c)',
                    background: 'var(--error-weak, #fff7ed)',
                    padding: '3px 8px',
                    borderRadius: '999px',
                  }}
                >
                  🩺 要再診 {dailyMemoryBreakdown.charge}問
                </span>
                <span
                  title="まだ解いていない未学習の問題"
                  style={{
                    color: 'var(--text-subtle, #475569)',
                    background: 'var(--surface-subtle, #f1f5f9)',
                    border: '1px solid var(--border, #e2e8f0)',
                    padding: '2px 8px',
                    borderRadius: '999px',
                  }}
                >
                  📋 診察待ち {dailyMemoryBreakdown.unseen}問
                </span>
              </div>

              {/* 当日の気分に合わせた問題数クイック切替（5 / 10 / 15問） */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12px', color: 'var(--text-subtle)', fontWeight: 700 }}>
                  診察数:
                </span>
                <div style={{ display: 'flex', gap: '6px' }} role="group" aria-label="1回の診察数">
                  {([5, 10, 15] as const).map(cnt => {
                    const active = (settings.dailyQuestionCount || 10) === cnt;
                    return (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          sound.playPop();
                          updateSettings({ dailyQuestionCount: cnt });
                        }}
                        aria-pressed={active}
                        data-testid={`quick-count-${cnt}`}
                        style={{
                          padding: '4px 10px',
                          borderRadius: '999px',
                          border: active ? '1.5px solid var(--color-action)' : '1px solid var(--border)',
                          background: active ? 'var(--primary-weak)' : 'var(--surface)',
                          color: active ? 'var(--color-action)' : 'var(--text-subtle)',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {cnt === 5 ? '5問（軽め）' : `${cnt}問`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className={styles.todayActions}>
              <button
                className={styles.startBtn}
                onClick={handleStartToday}
                data-testid="start-study-btn"
                title={`📋 今日の${dailyQuestionCount}問（復習・やり直し・新知識・応用をバランスよく出題）`}
              >
                {getStartButtonLabel()}
              </button>
            </div>
          </section>

          {/* 右カラム: 知識の処方箋（名作参考書マスター） */}
          <section className={styles.extraStudyCard} data-testid="section-extra-study">
            <div className={styles.todayCardContent}>
              <div className={styles.areaHeaderRow}>
                <h2 className={styles.areaTitle}>💊 知識の処方箋</h2>
                <div className={styles.areaMetaGroup}>
                  <span className={styles.areaEstimatedTime}>⏱️ 目安: 約3分</span>
                  <span
                    className={styles.areaPointsBadge}
                    data-testid="reward-badge-prescription"
                    title="1問正解ごとに 元気のもと +1個（最大10個）"
                  >
                    🐾 元気のもと +1個
                  </span>
                </div>
              </div>
              <p className={styles.areaDescription}>
                いろんな参考書の知識を吸収しよう
              </p>

              <div
                className={styles.refBookSelectorTray}
                role="tablist"
                aria-label="参考書をえらぶ"
              >
                {availableRefBooks.map(book => {
                  const isActive = book.id === selectedRefBook.id;
                  return (
                    <button
                      key={book.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`${styles.refBookTabBtn} ${isActive ? styles.refBookTabBtnActive : ''}`}
                      onClick={() => {
                        sound.playPop();
                        setSelectedRefBookId(book.id);
                      }}
                      title={book.shortTitle}
                      data-testid={`select-refbook-${book.id}`}
                    >
                      {getRefBookSubjectIcon(book.subject)} {book.shortTitle}
                    </button>
                  );
                })}
              </div>

              {/* 進捗・処方ステータス内訳（1行並び） */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '6px',
                  fontSize: '11px',
                  fontWeight: 700,
                  marginTop: '4px',
                }}
                data-testid="refbook-status-tiers"
              >
                <span
                  title="マスター・処方済みの項目"
                  style={{
                    color: 'var(--success-text, #047857)',
                    background: 'var(--success-weak, #ecfdf5)',
                    padding: '3px 8px',
                    borderRadius: '999px',
                  }}
                >
                  ✨ 処方済み {selectedRefBookProgress.masteredIds.length}{isSelectedRefBookMask ? '枚' : selectedRefBook.mode === 'history_quest' ? '件' : '人'}
                </span>
                <span
                  title="忘却曲線で復習タイミングを迎えた項目"
                  data-testid="refbook-due-badge"
                  style={{
                    color: 'var(--error-text, #c2410c)',
                    background: 'var(--error-weak, #fff7ed)',
                    padding: '3px 8px',
                    borderRadius: '999px',
                  }}
                >
                  🔁 再処方 {selectedRefBookDueCount}{isSelectedRefBookMask ? '枚' : selectedRefBook.mode === 'history_quest' ? '件' : '人'}
                </span>
                <span
                  title="まだ学習していない項目"
                  style={{
                    color: 'var(--text-subtle, #475569)',
                    background: 'var(--surface-subtle, #f1f5f9)',
                    border: '1px solid var(--border, #e2e8f0)',
                    padding: '2px 8px',
                    borderRadius: '999px',
                  }}
                >
                  📝 未処方 {selectedRefBookUnprescribedCount}{isSelectedRefBookMask ? '枚' : selectedRefBook.mode === 'history_quest' ? '件' : '人'}
                </span>
              </div>

              {/* 処方数クイック切替 */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12px', color: 'var(--text-subtle)', fontWeight: 700 }}>
                  処方数:
                </span>
                <div style={{ display: 'flex', gap: '6px' }} role="group" aria-label="1回の処方数">
                  {(isSelectedRefBookMask ? ([3, 5, 10] as const) : ([5, 10, 15] as const)).map(cnt => {
                    const active = selectedRefBookCount === cnt;
                    const isLight = isSelectedRefBookMask ? cnt === 3 : cnt === 5;
                    return (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          sound.playPop();
                          if (isSelectedRefBookMask) {
                            setRefBookMaskCount(cnt as 3 | 5 | 10);
                            try {
                              localStorage.setItem('junior_vet_refbook_mask_count', String(cnt));
                            } catch {
                              // ignore
                            }
                          } else {
                            setRefBookQuizCount(cnt as 5 | 10 | 15);
                            try {
                              localStorage.setItem('junior_vet_refbook_quiz_count', String(cnt));
                            } catch {
                              // ignore
                            }
                          }
                        }}
                        aria-pressed={active}
                        data-testid={`refbook-count-${cnt}`}
                        style={{
                          padding: '4px 10px',
                          borderRadius: '999px',
                          border: active ? '1.5px solid var(--color-action)' : '1px solid var(--border)',
                          background: active ? 'var(--primary-weak)' : 'var(--surface)',
                          color: active ? 'var(--color-action)' : 'var(--text-subtle)',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {isLight ? `${cnt}${selectedRefBookUnit}（軽め）` : `${cnt}${selectedRefBookUnit}`}
                      </button>
                    );
                  })}
                </div>
              </div>


            </div>

            <div className={styles.extraActions} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                className={styles.extraStartBtn}
                onClick={() => {
                  sound.playPop();
                  setActiveRefBookInitialView('play');
                  setActiveRefBookId(selectedRefBook.id);
                }}
                data-testid="start-extra-book-btn"
              >
                {isRefBookPaused ? '⏳' : '▶'} 本日の処方箋をつくる（{selectedRefBookCount}{selectedRefBookUnit}）
              </button>
              {selectedRefBook.mode === 'history_quest' && (
                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    setActiveRefBookInitialView('atlas');
                    setActiveRefBookId(selectedRefBook.id);
                  }}
                  data-testid="open-history-atlas-btn"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '999px',
                    border: '1.5px solid var(--color-action, #2563eb)',
                    background: 'var(--surface, #ffffff)',
                    color: 'var(--color-action, #2563eb)',
                    fontSize: '0.9rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  🗺️ マイ年表＆日本地図をひらく
                </button>
              )}
            </div>
          </section>        </div>

        {/* 獣医師ストーリー ＆ ランク成長カード（元気にした動物たちの直上） */}
        <section className={styles.storyRankSection} data-testid="current-rank-card">
          <div className={styles.storyRankHeader}>
            <div className={styles.storyRankHeaderLeft}>
              <div className={styles.storyRankBadgeIcon}>{pointsSummary.currentRank.badge}</div>
              <div className={styles.storyRankInfo}>
                <span className={styles.storyRankChapterTag}>{pointsSummary.currentRank.storyChapter}</span>
                <div className={styles.storyRankTitle}>{pointsSummary.currentRank.title}</div>
                <div className={styles.storyRankDesc}>{pointsSummary.currentRank.description}</div>
              </div>
            </div>
            <div className={styles.storyRankActions}>
              {/* どうぶつ元気のもとステータス表示（情報バッジ・非ボタン） */}
              <div
                className={styles.pointsBadge}
                title={`どうぶつ元気のもと: きょう ${pointsSummary.todayPoints}こ / 累計 ${pointsSummary.totalPoints}こ`}
                data-testid="header-points-badge"
              >
                <span>🐾</span>
                <span>
                  きょう <strong className={styles.pointsBadgeToday}>+{pointsSummary.todayPoints}</strong> こ
                </span>
                <span style={{ opacity: 0.5 }}>|</span>
                <span>
                  累計 <strong className={styles.pointsBadgeTotal}>{pointsSummary.totalPoints}</strong> こ
                </span>
              </div>
              <button type="button"
              className={styles.storyNotebookBtn}
              onClick={() => {
                sound.playPop();
                setShowPointsNotebookModal(true);
              }}
              title="どうぶつ元気のもと手帳を開く"
              data-testid="story-card-notebook-btn"
            >
              📖 手帳を見る ❯
            </button>
            </div>
          </div>

          {/* ストーリー抜粋 */}
          <div className={styles.storyRankBox} data-testid="rank-story-excerpt">
            📖 <strong>獣医師ストーリー:</strong> {pointsSummary.currentRank.storyExcerpt}
          </div>

          <div className={styles.storyRankProgressArea}>
            <div className={styles.storyProgressLabelRow}>
              {pointsSummary.nextRank ? (
                <>
                  <span>
                    次の目標：<strong>{pointsSummary.nextRank.title}</strong>
                  </span>
                  <span>
                    元気のもと あと <strong>{pointsSummary.pointsToNextRank.toLocaleString()} こ</strong>
                  </span>
                </>
              ) : (
                <span>
                  {pointsSummary.currentRank.badge} 最高ランク「{pointsSummary.currentRank.title}」達成！
                </span>
              )}
            </div>
            <div className={styles.storyProgressBarBg} aria-label="ランクアップ進捗バー">
              <div
                className={styles.storyProgressBarFill}
                style={{ width: `${pointsSummary.rankProgressPercent}%` }}
              />
            </div>
          </div>
        </section>

        {/* ゾーン2: 元気にした動物たちのカルテ */}
        <section className={styles.stampSection}>
          <div className={styles.stampLeft}>
            <div>
              <h2 className={styles.stampHeaderTitle} style={{ margin: 0 }}>
                🐾 元気にした動物たち {allMasteredSkills.length}匹
              </h2>
              <div className={styles.stampNextHint}>
                👉 症例スタディで特訓してマスター（⭐Lv.4）すると、動物たちが全快するよ！
              </div>
            </div>

            <div className={styles.stampIconRow}>
              {enrichedSkills.slice(0, 15).map(skill => {
                const isEarned = skill.isMastered;
                const details = getSkillStampDetails(skill);
                const handleOpenStamp = () => {
                  if (isEarned) {
                    sound.playAnimalHappy();
                    fireConfetti({ count: 20 });
                    setOpenedChartStampIds(prev => (prev.includes(skill.id) ? prev : [...prev, skill.id]));
                  } else {
                    sound.playPop();
                  }
                  setShowStampModal(true);
                };
                return (
                  <div
                    key={skill.id}
                    className={`${styles.stampSlot} ${isEarned ? styles.stampSlotActive : ''}`}
                    style={{
                      borderColor: isEarned ? '#10b981' : 'var(--color-border)',
                      background: isEarned ? '#ecfdf5' : 'var(--surface-subtle)',
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={isEarned ? `${details.name}: 全快！カルテを見る` : `${details.name}（${skill.title}）: 未全快`}
                    onClick={handleOpenStamp}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenStamp();
                      }
                    }}
                    title={isEarned ? `${details.name}: 全快！クリックで豆知識` : `${details.name}（${skill.title}）: 症例特訓で全快させよう！`}
                    data-testid={`preview-chart-stamp-${skill.id}`}
                  >
                    {isEarned ? details.icon : '🔒'}
                  </div>
                );
              })}
              {/* 動物アイコン列の末尾に「すべて見る」チップを配置 */}
              <button
                type="button"
                className={styles.stampMoreChip}
                onClick={() => {
                  sound.playPop();
                  setShowStampModal(true);
                }}
                data-testid="open-stamp-book-btn"
                title="すべての動物カルテをひらく"
                aria-label="動物カルテをひらく"
              >
                <span className={styles.stampMoreText}>すべて見る</span>
                <span className={styles.stampMoreArrow}>❯</span>
              </button>
            </div>
          </div>
        </section>

        {/* スマホ専用下段ビュー切り替えタブ（スクロール不要で認定試験に瞬時に移動可能） */}
        <div className={styles.mobileTabSwitcher} role="tablist" aria-label="症例スタディと認定試験の切り替え">
          <button
            type="button"
            className={`${styles.mobileTabBtn} ${mobileBottomTab === 'progress' ? styles.mobileTabBtnActive : ''}`}
            onClick={() => {
              sound.playPop();
              setMobileBottomTab('progress');
            }}
            data-testid="mobile-tab-progress"
          >
            🩺 症例スタディ ({filteredSkills.length})
          </button>
          <button
            type="button"
            className={`${styles.mobileTabBtn} ${mobileBottomTab === 'exam' ? styles.mobileTabBtnActiveGold : ''}`}
            onClick={() => {
              sound.playPop();
              setMobileBottomTab('exam');
            }}
            data-testid="mobile-tab-exam"
          >
            🏆 認定試験
          </button>
        </div>

        {/* ゾーン3: 下段2カラム（全テーマの症例スタディ と 獣医師チャレンジ） */}
        <div className={styles.bottomCardsGrid}>
          {/* 左カラム: 🩺 症例スタディ（全テーマ） */}
          <div
            className={`${styles.card} ${mobileBottomTab !== 'progress' ? styles.cardHiddenOnMobile : ''}`}
            data-testid="card-weakness"
          >
            <div className={styles.caseStudyHeaderRow}>
              <div className={styles.areaHeaderRow}>
                <h2 className={styles.areaTitle}>🩺 症例スタディ</h2>
                <div className={styles.areaMetaGroup}>
                  <span
                    className={styles.areaPointsBadge}
                    data-testid="reward-badge-case-study"
                    title="1問正解ごとに 元気のもと +1個（全快マスターでボーナス+5個！）"
                  >
                    🐾 元気のもと +1個
                  </span>
                </div>
              </div>
            </div>

            <p className={styles.areaDescription}>
              科目ごとの単元をすべて攻略しよう
            </p>

            {/* 症例スタディ 挑戦のごほうびカード（認定試験カードと完全統一） */}
            <div className={`${styles.rewardCard} ${styles.unifiedRewardCard}`} data-testid="key-progress-box">
              <div className={styles.rewardTitle}>🎖️ 挑戦のごほうび</div>
              <p className={styles.rewardDesc}>
                各科目のすべての症例理解度が<strong>【⭐Lv.4 マスター】</strong>になると、<strong>「動物からの感謝メッセージ」</strong>が届くよ！
              </p>
              <div className={styles.rewardBottomRow}>
                <span className={styles.rewardProgressText}>
                  全教科の全快進度: <strong>{totalMasteredCount} / {totalSkillsCount} テーマ</strong>
                </span>
                {totalMasteredCount >= totalSkillsCount && totalSkillsCount > 0 && (
                  <button
                    onClick={() => {
                      sound.playChime();
                      setShowAllAnimalsModal(true);
                    }}
                    className={styles.allAnimalsBtn}
                    data-testid="all-animals-message-btn"
                  >
                    🎉 感謝メッセージを見る！
                  </button>
                )}
              </div>
            </div>

            {/* 小学生向け科目別フィルター */}
            <div className={styles.categoryFilterRow} data-testid="skill-subject-filter-row">
              {[
                { id: 'rika', label: `🧪 理科 (あと${rikaRemainingCount})` },
                { id: 'sansu', label: `📐 算数 (あと${sansuRemainingCount})` },
                { id: 'shakai', label: `🗾 社会 (あと${shakaiRemainingCount})` },
                { id: 'kokugo', label: `📖 国語 (あと${kokugoRemainingCount})` },
              ].map(cat => (
                <button
                  key={cat.id}
                  className={`${styles.categoryFilterBtn} ${selectedSkillSubject === cat.id ? styles.categoryFilterBtnActive : ''}`}
                  onClick={() => {
                    sound.playPop();
                    setSelectedSkillSubject(cat.id as any);
                  }}
                  data-testid={`skill-subject-btn-${cat.id}`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* サクッと要点暗記カード（トリアージ・カード）導線バナー */}
            <div className={styles.triageBanner} data-testid="triage-card-banner">
              <div className={styles.triageBannerContent}>
                <div className={styles.triageBannerHeader}>
                  <span className={styles.triageBannerIcon}>📇</span>
                  <strong className={styles.triageBannerTitle}>
                    要点暗記カード
                  </strong>
                  <span className={styles.triageSubjectTag}>
                    {selectedSkillSubject === 'rika' ? '🧪 理科' : selectedSkillSubject === 'sansu' ? '📐 算数' : selectedSkillSubject === 'shakai' ? '🗾 社会' : '📖 国語'}
                  </span>
                </div>
                <p className={styles.triageBannerDesc}>
                  スキマ時間に重要急所をパッと思い出して、記憶キープ度をチャージしよう！
                </p>
              </div>
              <button
                className={styles.triageCardLaunchBtn}
                onClick={() => {
                  sound.playPop();
                  setFlashCardSkillId(null);
                  setIsFlashCardModalOpen(true);
                }}
                title="全症例の急所・重症度をサクッと確認できるフラッシュカード"
                data-testid="launch-triage-card-btn"
              >
                <span>📇 カードをめくる ❯</span>
              </button>
            </div>

            {/* テーマリスト */}
            <div className={styles.allSkillsContainer}>
              {/* 未達成テーマ（過剰スクロール防止のためアコーディオン開閉・デフォルト閉） */}
              {filteredSkills.filter(s => !s.isMastered).length > 0 && (
                <button
                  type="button"
                  className={styles.unmasteredAccordionBtn}
                  onClick={() => {
                    sound.playPop();
                    setShowUnmasteredSkills(!showUnmasteredSkills);
                  }}
                  data-testid="toggle-unmastered-skills-btn"
                  title="レベルアップをめざすテーマの表示/非表示を切り替え"
                >
                  <span>✏️ 治療中の症例（あと {remainingCount} つ）</span>
                  <span className={styles.accordionToggleLabel}>{showUnmasteredSkills ? '▲ とじる' : '▼ ひらく（特訓する）'}</span>
                </button>
              )}
              {showUnmasteredSkills && filteredSkills.filter(s => !s.isMastered).map(skill => {
                const info = getMasteryLevelInfo(skill.stage);
                const enhance = THEME_ENHANCEMENTS[skill.id];
                const patientIcon = enhance?.patientAnimal?.icon || skill.patientIcon || '🐾';
                const patientName = enhance?.patientAnimal?.name || skill.patientName || '患者どうぶつ';
                const retention = getMemoryRetention(skill.id);

                return (
                  <div key={skill.id} className={styles.skillRowMini}>
                    <div className={styles.skillRowTop}>
                      <div className={styles.skillTitleArea}>
                        <div
                          className={styles.patientIconWrap}
                          onClick={(e) => {
                            e.stopPropagation();
                            sound.playPop();
                            setActivePatientSkillId(prev => prev === skill.id ? null : skill.id);
                          }}
                          title={`患者: ${patientName}`}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.stopPropagation();
                              sound.playPop();
                              setActivePatientSkillId(prev => prev === skill.id ? null : skill.id);
                            }
                          }}
                        >
                          <span className={styles.patientIcon}>{patientIcon}</span>
                          <div className={`${styles.patientTooltip} ${activePatientSkillId === skill.id ? styles.patientTooltipVisible : ''}`}>
                            患者: {patientName}
                          </div>
                        </div>
                        <div className={styles.skillTitle}>{skill.title}</div>
                      </div>
                      <div className={styles.skillBadgeGroup}>
                        <span className={styles.extraSubjectBadge}>
                          {getSubjectBadgeText(skill.subject)}
                        </span>
                        <span
                          className={styles.levelBadge}
                          style={{ color: info.badgeColor, background: info.badgeBg, cursor: 'pointer' }}
                          onClick={() => {
                            sound.playPop();
                            setShowLevelHelpModal(true);
                          }}
                          title={`${info.shortLabel}（クリックでLvの説明とレベルアップ方法を表示）`}
                          data-testid={`level-badge-${skill.id}`}
                          role="button"
                          tabIndex={0}
                          onKeyDown={e => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              sound.playPop();
                              setShowLevelHelpModal(true);
                            }
                          }}
                        >
                          {info.shortLabel}
                        </span>
                      </div>
                    </div>

                    <div className={styles.skillMetaRow}>
                      <div className={styles.memoryBarWrap} title="忘却曲線に基づく記憶定着ゲージ">
                        <span>{getRetentionStatusMeta(retention).label}:</span>
                        <div className={styles.memoryBar}>
                          <div
                            className={styles.memoryBarFill}
                            style={{
                              width: `${retention}%`,
                              background: getRetentionStatusMeta(retention).color,
                            }}
                          />
                        </div>
                        <strong data-testid={`retention-score-${skill.id}`}>{retention}%</strong>
                      </div>

                      <div className={styles.skillActionGroup}>
                        <button
                          className={styles.focusStudyBtn}
                          onClick={() => {
                            sound.playChime();
                            startSkillFocusSession(skill.id);
                            navigate('/study');
                          }}
                          title="この症例の問題を集中的に解いてレベルアップ！"
                          data-testid={`focus-study-btn-${skill.id}`}
                        >
                          <span>🎯 この症例を特訓する</span>
                          <span className={styles.btnArrow}>❯</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* 達成済みテーマ（スマホでの過剰スクロール防止のためアコーディオン開閉） */}
              {filteredSkills.filter(s => s.isMastered).length > 0 && (
                <button
                  type="button"
                  className={styles.masteredAccordionBtn}
                  onClick={() => {
                    sound.playPop();
                    setShowMasteredSkills(!showMasteredSkills);
                  }}
                  data-testid="toggle-mastered-skills-btn"
                  title="マスター達成済みテーマの表示/非表示を切り替え"
                >
                  <span>✅ 全快した症例（{masteredCount} つ）</span>
                  <span>{showMasteredSkills ? '▲ とじる' : '▼ ひらく'}</span>
                </button>
              )}
              {showMasteredSkills && filteredSkills.filter(s => s.isMastered).map(skill => {
                const info = getMasteryLevelInfo(skill.stage);
                const enhance = THEME_ENHANCEMENTS[skill.id];
                const patientIcon = enhance?.patientAnimal?.icon || skill.patientIcon || '🐾';
                const patientName = enhance?.patientAnimal?.name || skill.patientName || '患者どうぶつ';
                const retention = getMemoryRetention(skill.id);

                return (
                  <div key={skill.id} className={`${styles.skillRowMini} ${styles.skillRowMiniMastered}`}>
                    <div className={styles.skillRowTop}>
                      <div className={styles.skillTitleArea}>
                        <div
                          className={styles.patientIconWrap}
                          onClick={(e) => {
                            e.stopPropagation();
                            sound.playPop();
                            setActivePatientSkillId(prev => prev === skill.id ? null : skill.id);
                          }}
                          title={`患者: ${patientName}（全快！）`}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.stopPropagation();
                              sound.playPop();
                              setActivePatientSkillId(prev => prev === skill.id ? null : skill.id);
                            }
                          }}
                        >
                          <span className={styles.patientIcon}>{patientIcon}</span>
                          <div className={`${styles.patientTooltip} ${activePatientSkillId === skill.id ? styles.patientTooltipVisible : ''}`}>
                            患者: {patientName}（全快！）
                          </div>
                        </div>
                        <div className={styles.skillTitle}>{skill.title}</div>
                      </div>
                      <div className={styles.skillBadgeGroup}>
                        <span className={styles.extraSubjectBadge}>
                          {getSubjectBadgeText(skill.subject)}
                        </span>
                        <span
                          className={styles.levelBadge}
                          style={{ color: info.badgeColor, background: info.badgeBg, cursor: 'pointer' }}
                          onClick={() => {
                            sound.playPop();
                            setShowLevelHelpModal(true);
                          }}
                          title={`${info.shortLabel}（クリックでLvの説明とレベルアップ方法を表示）`}
                          data-testid={`level-badge-${skill.id}`}
                          role="button"
                          tabIndex={0}
                          onKeyDown={e => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              sound.playPop();
                              setShowLevelHelpModal(true);
                            }
                          }}
                        >
                          {info.shortLabel}
                        </span>
                      </div>
                    </div>

                    <div className={styles.skillMetaRow}>
                      <div className={styles.memoryBarWrap} title="忘却曲線に基づく記憶定着ゲージ">
                        <span>{getRetentionStatusMeta(retention).label}:</span>
                        <div className={styles.memoryBar}>
                          <div
                            className={styles.memoryBarFill}
                            style={{
                              width: `${retention}%`,
                              background: getRetentionStatusMeta(retention).color,
                            }}
                          />
                        </div>
                        <strong data-testid={`retention-score-${skill.id}`}>{retention}%</strong>
                      </div>

                      <div className={styles.skillActionGroup}>
                        <button
                          className={styles.focusStudyBtn}
                          onClick={() => {
                            sound.playChime();
                            startSkillFocusSession(skill.id);
                            navigate('/study');
                          }}
                          title="この症例の問題を復習して全快をキープ！"
                          data-testid={`focus-study-btn-mastered-${skill.id}`}
                        >
                          <span>🎯 この症例を復習</span>
                          <span className={styles.btnArrow}>❯</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 右カラム: 🏆 獣医師チャレンジ */}
          <div
            className={`${styles.card} ${mobileBottomTab !== 'exam' ? styles.cardHiddenOnMobile : ''}`}
            data-testid="card-final-challenge"
          >
            <div className={styles.examHeaderRow}>
              <div className={styles.areaHeaderRow}>
                <h2 className={styles.areaTitle}>🏆 獣医師チャレンジ</h2>
                <div className={styles.areaMetaGroup}>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      setShowHistoryModal(true);
                    }}
                    data-testid="open-exam-history-btn"
                    style={{
                      padding: '4px 10px',
                      borderRadius: '999px',
                      border: '1px solid var(--color-action)',
                      background: 'var(--surface)',
                      color: 'var(--color-action)',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                    title="過去の認定試験の採点結果と認定証を見る"
                  >
                    📊 成績表・認定証
                  </button>
                  <span
                    className={styles.areaPointsBadge}
                    data-testid="reward-badge-challenge"
                    title="認定試験合格で 元気のもと +20個！"
                  >
                    🐾 元気のもと +20個
                  </span>
                </div>
              </div>
            </div>

            <p className={styles.areaDescription}>
              実際の入試問題で力試しをしよう
            </p>

            {/* 認定試験 挑戦のごほうびカード */}
            <div className={`${styles.rewardCard} ${styles.unifiedRewardCard}`} data-testid="challenge-reward-card">
              <div className={styles.rewardTitle}>🎖️ 挑戦のごほうび</div>
              <p className={styles.rewardDesc}>
                各年度のすべての科目で高得点をとって合格証をゲット！
              </p>
              <ul className={styles.rewardScoreGrid}>
                <li>
                  <strong>📜 60点以上</strong>: 獣医学部 合格証
                </li>
                <li>
                  <strong>🥉 80点以上</strong>: 獣医師国家試験 合格証
                </li>
                <li>
                  <strong>🥈 90点以上</strong>: 動物診療施設 開設許可証
                </li>
                <li>
                  <strong>👑 100点</strong>: 世界獣医師会 会長賞
                </li>
              </ul>
            </div>

            {/* 学校切り替えセグメントタブ（安田学園 / 関東学院） */}
            <div
              className={styles.schoolTabBar}
              role="tablist"
              aria-label="受験校の切り替え"
              data-testid="exam-school-tabs"
            >
              {EXAM_SCHOOLS.map(school => {
                const isActive = selectedExamSchool === school.id;
                return (
                  <button
                    key={school.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`${styles.schoolTabBtn} ${isActive ? styles.schoolTabBtnActive : ''}`}
                    onClick={() => {
                      sound.playPop();
                      setSelectedExamSchool(school.id);
                    }}
                    data-testid={`school-tab-${school.id}`}
                  >
                    <span aria-hidden="true">🏫</span> {school.shortName}
                  </button>
                );
              })}
            </div>

            {/* 年度・回次ごと、科目ごとの1行入り口ボタンリスト */}
            <div className={styles.compactExamList} data-testid="compact-exam-list">
              {(EXAM_SCHOOLS.find(s => s.id === selectedExamSchool)?.years || SUPPORTED_EXAM_YEARS).map(yr => {
                const examMeta = getExamMeta(yr);
                const allFourSubjects: { id: Subject; label: string; icon: string }[] = [
                  { id: 'rika', label: '理科', icon: '🧪' },
                  { id: 'sansu', label: '算数', icon: '📐' },
                  { id: 'shakai', label: '社会', icon: '🗾' },
                  { id: 'kokugo', label: '国語', icon: '📖' },
                ];
                // 関東学院など実施教科が絞られる回次（例: 一期Bは算数・国語の2教科）では実施教科のみ表示（ルール⑤）
                const subjectsToRender =
                  examMeta.schoolId === 'kantogakuin'
                    ? allFourSubjects.filter(s => examMeta.availableSubjects.includes(s.id))
                    : allFourSubjects;

                return (
                  <div key={yr} className={styles.compactExamRow} data-testid={`exam-year-row-${yr}`}>
                    <div className={styles.compactYearLabel}>
                      📅 {examMeta.displayLabel}
                    </div>

                    <div className={styles.compactSubjectBtns}>
                      {subjectsToRender.map(subItem => {
                        const sub = subItem.id;
                        const hasData = examMeta.availableSubjects.includes(sub);

                        if (!hasData) {
                          // 指示4: データがない科目は薄いグレーで「—(出題なし)」枠を出して位置を保つ
                          return (
                            <div
                              key={sub}
                              className={styles.compactExamBtnDisabled}
                              title={`${examMeta.displayLabel}は${subItem.label}の出題データがありません`}
                              aria-disabled="true"
                            >
                              <span className={styles.compactBtnIcon}>{subItem.icon}</span>
                              <span className={styles.compactBtnName}>{subItem.label}</span>
                              <span className={styles.compactBtnScoreDisabled}>—</span>
                            </div>
                          );
                        }

                        const summary = examSummaries[yr]?.[sub];
                        const bestScore = summary?.bestScore ?? null;
                        const isPerfect = summary?.isPerfect ?? false;
                        const badgeTier = summary?.badgeTier ?? null;
                        const isExamInProgress = hasInProgressExam(yr, sub);

                        const scoreText = isPerfect ? '100点' : bestScore !== null ? `${bestScore}点` : '—';

                        return (
                          <button
                            key={sub}
                            type="button"
                            className={`${styles.compactExamBtn} ${
                              isPerfect
                                ? styles.compactExamBtnPerfect
                                : badgeTier === 'silver'
                                ? styles.compactExamBtnSilver
                                : badgeTier === 'bronze'
                                ? styles.compactExamBtnBronze
                                : badgeTier === 'certificate'
                                ? styles.compactExamBtnCert
                                : styles.compactExamBtnDefault
                            }`}
                            onClick={() => {
                              sound.playPop();
                              navigate(`/final-challenge?year=${yr}&subject=${sub}`);
                            }}
                            data-testid={`start-exam-btn-${yr}-${sub}`}
                            title={`${examMeta.schoolName} ${examMeta.displayLabel} ${subItem.label}（過去最高得点: ${scoreText}）を受験`}
                          >
                            <span className={styles.compactBtnIcon}>
                              {isExamInProgress ? '⏳' : isPerfect ? '👑' : subItem.icon}
                            </span>
                            <span className={styles.compactBtnName}>
                              {subItem.label}
                            </span>
                            <span className={`${styles.compactBtnScore} ${isPerfect ? styles.compactBtnScorePerfect : ''}`}>
                              ({scoreText})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className={styles.compactExamNote}>
              <span>※カッコ内は過去の最高得点</span>
            </div>
          </div>
        </div>
      </main>



      {/* 補助情報モーダル4種（動物カルテ / 完成度ガイド / レベル説明 / 全動物感謝メッセージ） */}
      <HomeInfoModals
        showStampModal={showStampModal}
        onCloseStampModal={() => setShowStampModal(false)}
        chartStampSubject={chartStampSubject}
        onChangeChartStampSubject={setChartStampSubject}
        openedChartStampIds={openedChartStampIds}
        onOpenChartStamp={(skillId) =>
          setOpenedChartStampIds(prev => (prev.includes(skillId) ? prev : [...prev, skillId]))
        }
        enrichedSkills={enrichedSkills}
        allMasteredSkillsCount={allMasteredSkills.length}
        rikaCount={rikaCount}
        sansuCount={sansuCount}
        shakaiCount={shakaiCount}
        kokugoCount={kokugoCount}
        getSkillStampDetails={getSkillStampDetails}
        onStartSkillFocus={(skillId) => {
          startSkillFocusSession(skillId);
          navigate('/study');
        }}
        showCompletionHelpModal={showCompletionHelpModal}
        onCloseCompletionHelpModal={() => setShowCompletionHelpModal(false)}
        completionPercent={completionPercent}
        showLevelHelpModal={showLevelHelpModal}
        onCloseLevelHelpModal={() => setShowLevelHelpModal(false)}
        showAllAnimalsModal={showAllAnimalsModal}
        onCloseAllAnimalsModal={() => setShowAllAnimalsModal(false)}
      />

      {/* 過去の認定試験採点カルテ・成績表モーダル */}
      {showHistoryModal && (
        <FinalExamHistoryModal onClose={() => setShowHistoryModal(false)} />
      )}

      {/* 保護者向け学習・成長アナリティクスカルテモーダル（遅延読み込み） */}
      {showParentModal && (
        <Suspense fallback={null}>
          <ParentDashboardModal
            onClose={() => setShowParentModal(false)}
            onStartWeaknessQuiz={(skillId) => {
              // 保護者カルテは開いたまま維持し、前面に暗記カードを表示する（閉じたら保護者カルテに戻る）
              setFlashCardSkillId(skillId);
              setIsFlashCardModalOpen(true);
            }}
            onInspectQuestion={(questionId) => {
              setShowParentModal(false);
              startSingleQuestionSession(questionId);
              navigate('/study');
            }}
            onOpenRefBook={(bookId) => {
              setActiveRefBookId(bookId);
            }}
          />
        </Suspense>
      )}

      {/* サクッと暗記カードモーダル（最前面スタック） */}
      {(isFlashCardModalOpen || flashCardSkillId) && (
        <QuickFlashCardModal
          initialSkillId={flashCardSkillId || undefined}
          targetSubject={selectedSkillSubject}
          onClose={() => {
            setIsFlashCardModalOpen(false);
            setFlashCardSkillId(null);
          }}
          onStartFocusSession={(skillId) => {
            setIsFlashCardModalOpen(false);
            setFlashCardSkillId(null);
            setShowParentModal(false);
            startSkillFocusSession(skillId);
            navigate('/study');
          }}
        />
      )}

      {/* どうぶつ元気のもと手帳モーダル */}
      {showPointsNotebookModal && (
        <PointsNotebookModal onClose={() => setShowPointsNotebookModal(false)} />
      )}

      {/* 知識の処方箋・名作参考書特訓モーダル（遅延読み込み） */}
      {activeRefBookId && (
        <Suspense fallback={null}>
          {REFERENCE_BOOKS.find(b => b.id === activeRefBookId)?.mode === 'image_mask' ? (
            <ImageMaskStudyModal
              bookId={activeRefBookId}
              sessionSize={refBookMaskCount}
              onClose={() => setActiveRefBookId(null)}
              onUpdate={() => setRefBookTick(t => t + 1)}
            />
          ) : REFERENCE_BOOKS.find(b => b.id === activeRefBookId)?.mode === 'history_quest' ? (
            <HistoryQuestModal
              bookId={activeRefBookId}
              sessionSize={refBookQuizCount}
              initialView={activeRefBookInitialView}
              onClose={() => {
                setActiveRefBookId(null);
                setActiveRefBookInitialView('play');
              }}
              onUpdate={() => setRefBookTick(t => t + 1)}
            />
          ) : (
            <ReferenceBookQuizModal
              bookId={activeRefBookId}
              sessionSize={refBookQuizCount}
              onClose={() => setActiveRefBookId(null)}
              onUpdate={() => setRefBookTick(t => t + 1)}
            />
          )}
        </Suspense>
      )}
    </div>
  );
};
