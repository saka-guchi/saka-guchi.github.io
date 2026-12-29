import React, { useState, useMemo, useEffect } from 'react';
import styles from './HistoryQuestModal.module.css';
import { PauseConfirmModal } from './PauseConfirmModal';
import {
  HISTORY_ERAS,
  HISTORY_ERA_MAP,
  HISTORY_EVENTS,
  JAPAN_REGIONS,
  ERA_NAMING_GROUPS,
  type HistoryEraId,
  type JapanRegionId,
} from '../data/history-quest-data';
import {
  buildHistoryQuestSession,
  type HistoryQuestMode,
  type HistoryQuestTier,
  type HistoryQuestEraFilter,
  type HistoryQuestQuestion,
} from '../utils/history-quest-engine';
import {
  getRefBookProgress,
  getRefBookSrsMap,
  recordRefBookSrsReview,
  recordRefBookSessionClear,
} from '../utils/reference-book-store';
import { recordRefBookQuestionStat } from '../utils/question-stats-store';
import { sound } from '../utils/sound-effects';
import { awardSessionPoints } from '../utils/points-manager';
import { recordDailyStudyCompleted } from '../utils/progress-analytics';
import { useBodyScrollLock } from '../utils/use-body-scroll-lock';

interface Props {
  bookId?: string;
  sessionSize?: number;
  initialView?: 'play' | 'atlas';
  onClose: () => void;
  onUpdate?: () => void;
}

const MODE_OPTIONS: Array<{ id: HistoryQuestMode; label: string }> = [
  { id: 'mix', label: '🎲 4種ミックス' },
  { id: 'era_sort', label: '⚡ 時代仕分け' },
  { id: 'timeline_insert', label: '📌 年表差し込み' },
  { id: 'fake_news', label: '📰 ウソ発見' },
  { id: 'cause_infer', label: '🔗 きっかけ推理' },
];

const ERA_FILTER_OPTIONS: Array<{ id: HistoryQuestEraFilter; label: string }> = [
  { id: 'all', label: '全時代' },
  { id: 'ancient', label: '古代' },
  { id: 'medieval', label: '中世' },
  { id: 'early_modern', label: '近世' },
  { id: 'modern', label: '近現代' },
];

const QUESTION_KIND_BADGE: Record<HistoryQuestQuestion['kind'], { label: string; emoji: string }> = {
  era_sort: { label: 'スピード時代仕分け', emoji: '⚡' },
  timeline_insert: { label: '年表スキマ差し込み', emoji: '📌' },
  fake_news: { label: '歴史ニュース・ウソ発見', emoji: '📰' },
  cause_infer: { label: 'なぜ起きた？きっかけ推理', emoji: '🔗' },
};

// 8地方ブロックSVG日本地図の配置データ（ご当地どうぶつ＆往診スポット付き）
const MAP_REGION_SHAPES: Array<{
  id: JapanRegionId;
  label: string;
  animal: string;
  animalName: string;
  cheer: string;
  x: number;
  y: number;
  w: number;
  h: number;
}> = [
  { id: 'hokkaido', label: '北海道', animal: '🦊', animalName: 'キタキツネ', cheer: '北の大地の歴史を診察しよう！', x: 300, y: 14, w: 94, h: 62 },
  { id: 'tohoku', label: '東北', animal: '🐻', animalName: 'ツキノワグマ', cheer: '東北の武士と歴史をたどろう！', x: 284, y: 84, w: 72, h: 86 },
  { id: 'kanto', label: '関東', animal: '🐱', animalName: 'ミケちゃん本院', cheer: '鎌倉・江戸・東京の中心だよ！', x: 266, y: 176, w: 78, h: 68 },
  { id: 'chubu', label: '中部', animal: '🐵', animalName: 'ニホンザル', cheer: '戦国の名勝負がいっぱい！', x: 192, y: 156, w: 68, h: 86 },
  { id: 'kinki', label: '近畿', animal: '🦌', animalName: '奈良のシカ', cheer: '古い都と文化の宝庫だよ！', x: 132, y: 178, w: 56, h: 68 },
  { id: 'chugoku', label: '中国', animal: '🐰', animalName: '白うさぎ', cheer: '壇ノ浦や下関・広島の舞台！', x: 68, y: 178, w: 60, h: 48 },
  { id: 'shikoku', label: '四国', animal: '🐢', animalName: 'ウミガメ', cheer: '自由民権運動や瀬戸大橋！', x: 80, y: 232, w: 56, h: 42 },
  { id: 'kyushu', label: '九州・沖縄', animal: '🐬', animalName: 'ちゅらイルカ', cheer: '金印・元寇・鉄砲・出島の玄関口！', x: 10, y: 204, w: 56, h: 82 },
];

// 12時代ごとの「時代アニマル守護神」コレクション（動物病院の世界観統合）
const ERA_ANIMALS: Record<
  HistoryEraId,
  { emoji: string; name: string; trivia: string; bgTint: string }
> = {
  yayoi_kofun: { emoji: '🐕', name: '弥生わんこ', trivia: '稲作のムラをいっしょに守ったよ！', bgTint: 'rgba(245, 158, 11, 0.12)' },
  asuka: { emoji: '🐎', name: '飛鳥の黒駒', trivia: '聖徳太子の愛馬で空も飛べそう！', bgTint: 'rgba(234, 88, 12, 0.12)' },
  nara: { emoji: '🦌', name: '奈良のしか', trivia: '大仏さまのそばで元気いっぱい！', bgTint: 'rgba(220, 38, 38, 0.10)' },
  heian: { emoji: '🐱', name: '平安きぞく猫', trivia: '宮中でかわいがられたおしゃれ猫！', bgTint: 'rgba(147, 51, 234, 0.10)' },
  kamakura: { emoji: '🦅', name: '鎌倉のタカ', trivia: '武士といっしょにキリッと見守り！', bgTint: 'rgba(37, 99, 235, 0.10)' },
  muromachi: { emoji: '🐒', name: '室町のサル', trivia: '金閣・銀閣や能・狂言が花開くよ！', bgTint: 'rgba(8, 145, 178, 0.10)' },
  azuchi: { emoji: '🐅', name: '戦国のトラ', trivia: '信長・秀吉・家康のパワーの象徴！', bgTint: 'rgba(202, 138, 4, 0.12)' },
  edo: { emoji: '🐶', name: '江戸わんこ', trivia: '260年の平和と町人文化を楽しんだよ！', bgTint: 'rgba(5, 150, 105, 0.10)' },
  meiji: { emoji: '🐄', name: '文明開化うし', trivia: '牛乳や鉄道で日本が一気に近代化！', bgTint: 'rgba(190, 18, 60, 0.10)' },
  taisho: { emoji: '🦊', name: '大正きつね', trivia: 'ラジオ放送や大正デモクラシーの風！', bgTint: 'rgba(219, 39, 119, 0.10)' },
  showa: { emoji: '🐼', name: '昭和パンダ', trivia: '1972年・日中国交正常化で来日！', bgTint: 'rgba(79, 70, 229, 0.10)' },
  heisei_reiwa: { emoji: '🐬', name: '未来イルカ', trivia: '地球の環境とSDGsをいっしょに守ろう！', bgTint: 'rgba(2, 132, 199, 0.10)' },
};

function getTimeVetRank(masteredCount: number): {
  badge: string;
  title: string;
  nextGoalText: string;
} {
  if (masteredCount >= 80) {
    return { badge: '👑', title: '伝説のタイムマシン獣医マスター', nextGoalText: '全時代のどうぶつたちが大かんげき！' };
  }
  if (masteredCount >= 40) {
    return { badge: '🩺', title: 'タイム往診エースドクター', nextGoalText: `あと ${80 - masteredCount} 件で伝説マスター！` };
  }
  if (masteredCount >= 15) {
    return { badge: '🐾', title: '歴史たんけん動物ドクター', nextGoalText: `あと ${40 - masteredCount} 件でエースドクター！` };
  }
  if (masteredCount >= 1) {
    return { badge: '🐣', title: 'タイムマシン見習い先生', nextGoalText: `あと ${15 - masteredCount} 件で歴史たんけんドクター！` };
  }
  return { badge: '🥚', title: 'タイム往診スタート前', nextGoalText: 'まずはクエストで1件クリアしてどうぶつを起こそう！' };
}

export const HistoryQuestModal: React.FC<Props> = ({
  bookId = 'history-quest',
  sessionSize = 8,
  initialView = 'play',
  onClose,
  onUpdate,
}) => {
  useBodyScrollLock();

  const [mode, setMode] = useState<HistoryQuestMode>('mix');
  const [tier, setTier] = useState<HistoryQuestTier>('basic');
  const [eraFilter, setEraFilter] = useState<HistoryQuestEraFilter>('all');
  const [sessionKey, setSessionKey] = useState(0);

  // 画面切り替え: 'play'（クエスト中） | 'atlas'（マイ年表＆日本地図）
  const [activeView, setActiveView] = useState<'play' | 'atlas'>(initialView);
  const [atlasTab, setAtlasTab] = useState<'timeline' | 'map'>('timeline');
  const [selectedRegionId, setSelectedRegionId] = useState<JapanRegionId>('kyushu');
  const [selectedTimelineEventId, setSelectedTimelineEventId] = useState<string | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongRecords, setWrongRecords] = useState<
    Array<{ question: HistoryQuestQuestion; feedback: string }>
  >([]);
  const [isFinished, setIsFinished] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  // 1問ごとの解答状態
  const [showHint, setShowHint] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [isCurrentCorrect, setIsCurrentCorrect] = useState(false);
  const [fakeNewsStep, setFakeNewsStep] = useState<'judge' | 'pick_wrong'>('judge');
  const [feedbackMessage, setFeedbackMessage] = useState<string>('');
  const [srsTick, setSrsTick] = useState(0);

  const sessionQuestions: HistoryQuestQuestion[] = useMemo(
    () =>
      buildHistoryQuestSession({
        bookId,
        mode,
        tier,
        eraFilter,
        count: sessionSize,
      }),
    [bookId, mode, tier, eraFilter, sessionSize, sessionKey]
  );

  const currentQuestion = sessionQuestions[currentIndex];
  const progress = useMemo(() => getRefBookProgress(bookId), [bookId, srsTick]);
  const srsMap = useMemo(() => getRefBookSrsMap(bookId), [bookId, srsTick]);

  const masteredSet = useMemo(() => {
    const now = Date.now();
    const set = new Set<string>();
    for (const ev of HISTORY_EVENTS) {
      const entry = srsMap[ev.id];
      if ((entry && entry.nextReviewAt > now && entry.stageIndex >= 1) || progress.masteredIds.includes(ev.id)) {
        set.add(ev.id);
      }
    }
    return set;
  }, [srsMap, progress.masteredIds]);

  const resetQuestionState = () => {
    setShowHint(false);
    setAnswered(false);
    setIsCurrentCorrect(false);
    setFakeNewsStep('judge');
    setFeedbackMessage('');
  };

  const startFreshSession = (
    nextMode: HistoryQuestMode = mode,
    nextTier: HistoryQuestTier = tier,
    nextEra: HistoryQuestEraFilter = eraFilter
  ) => {
    sound.playPop();
    setMode(nextMode);
    setTier(nextTier);
    setEraFilter(nextEra);
    setCurrentIndex(0);
    setCombo(0);
    setMaxCombo(0);
    setCorrectCount(0);
    setWrongRecords([]);
    setIsFinished(false);
    resetQuestionState();
    setSessionKey(k => k + 1);
  };

  const finalizeAnswer = (correct: boolean, message: string) => {
    if (!currentQuestion || answered) return;
    setAnswered(true);
    setIsCurrentCorrect(correct);
    setFeedbackMessage(message);

    if (correct) {
      sound.playChime();
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setMaxCombo(prev => Math.max(prev, nextCombo));
      setCorrectCount(c => c + 1);
    } else {
      sound.playStamp();
      setCombo(0);
      setWrongRecords(prev => [...prev, { question: currentQuestion, feedback: message }]);
    }

    recordRefBookSrsReview(bookId, currentQuestion.event.id, correct ? 'good' : 'again');
    recordRefBookQuestionStat({
      bookId,
      itemId: currentQuestion.event.id,
      subject: 'shakai',
      label: `${currentQuestion.event.year}年 ${currentQuestion.event.shortTitle}`,
      isCorrect: correct,
      directRecall: correct && !showHint,
    }).catch(() => {});
    setSrsTick(t => t + 1);
    if (onUpdate) onUpdate();
  };

  const handleNext = () => {
    sound.playPop();
    if (currentIndex + 1 < sessionQuestions.length) {
      setCurrentIndex(i => i + 1);
      resetQuestionState();
    } else {
      recordRefBookSessionClear(bookId);
      if (correctCount > 0) {
        awardSessionPoints(correctCount, 'prescription');
      }
      recordDailyStudyCompleted().catch(() => {});
      if (onUpdate) onUpdate();
      sound.playFanfare();
      setIsFinished(true);
    }
  };

  // 各形式の解答ハンドラ
  const handleEraSortAnswer = (eraId: HistoryEraId) => {
    if (!currentQuestion || currentQuestion.kind !== 'era_sort' || answered) return;
    const correct = eraId === currentQuestion.event.eraId;
    const correctEraName = HISTORY_ERA_MAP[currentQuestion.event.eraId].name;
    finalizeAnswer(
      correct,
      correct
        ? `⚡ スピード正解！「${correctEraName}」の引き出しに収納！`
        : `💦 ちがう時代だった！正しくは「${correctEraName}（${currentQuestion.event.year}年）」だよ。`
    );
  };

  const handleTimelineInsertAnswer = (slotIdx: number) => {
    if (!currentQuestion || currentQuestion.kind !== 'timeline_insert' || answered) return;
    const correct = slotIdx === currentQuestion.correctSlotIndex;
    finalizeAnswer(
      correct,
      correct
        ? `📌 ピタッとはまった！${currentQuestion.event.year}年「${currentQuestion.event.shortTitle}」`
        : `🔁 惜しい！正しくは ${currentQuestion.event.year}年 なので別のスキマに入るよ。`
    );
  };

  const handleFakeNewsJudge = (userSaysTrue: boolean) => {
    if (!currentQuestion || currentQuestion.kind !== 'fake_news' || answered) return;
    const { item } = currentQuestion;
    if (item.isTrue && userSaysTrue) {
      finalizeAnswer(true, `✨ 大正解！するどい目だ！ ${item.explanation}`);
    } else if (!item.isTrue && !userSaysTrue) {
      sound.playPop();
      setFakeNewsStep('pick_wrong');
    } else {
      finalizeAnswer(false, `💦 ひっかかった！ ${item.explanation}`);
    }
  };

  const handleFakeNewsPickPart = (isWrong: boolean) => {
    if (!currentQuestion || currentQuestion.kind !== 'fake_news' || answered) return;
    const { item } = currentQuestion;
    finalizeAnswer(
      isWrong,
      isWrong
        ? `🎯 ナイスツッコミ！ウソを見破った！ ${item.explanation}`
        : `🤔 そこは本当だった！ ${item.explanation}`
    );
  };

  const handleCauseInferAnswer = (choiceIdx: number) => {
    if (!currentQuestion || currentQuestion.kind !== 'cause_infer' || answered) return;
    const correct = choiceIdx === currentQuestion.correctIndex;
    finalizeAnswer(
      correct,
      correct
        ? `💡 なるほど大正解！ ${currentQuestion.item.explanation}`
        : `🔁 おしい！ ${currentQuestion.item.explanation}`
    );
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeView === 'atlas') {
          e.preventDefault();
          setActiveView('play');
        } else if (!isPaused) {
          e.preventDefault();
          if (isFinished) {
            onClose();
          } else {
            setIsPaused(true);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeView, isPaused, isFinished, onClose]);

  const progressPercent =
    sessionQuestions.length > 0
      ? Math.round(((currentIndex + (isFinished ? 1 : 0)) / sessionQuestions.length) * 100)
      : 0;

  // 8地方ごとの達成率集計（SVG日本地図用）
  const regionStats = useMemo(() => {
    const stats: Record<JapanRegionId, { total: number; mastered: number }> = {
      hokkaido: { total: 0, mastered: 0 },
      tohoku: { total: 0, mastered: 0 },
      kanto: { total: 0, mastered: 0 },
      chubu: { total: 0, mastered: 0 },
      kinki: { total: 0, mastered: 0 },
      chugoku: { total: 0, mastered: 0 },
      shikoku: { total: 0, mastered: 0 },
      kyushu: { total: 0, mastered: 0 },
    };
    for (const ev of HISTORY_EVENTS) {
      stats[ev.regionId].total += 1;
      if (masteredSet.has(ev.id)) {
        stats[ev.regionId].mastered += 1;
      }
    }
    return stats;
  }, [masteredSet]);

  const selectedRegionEvents = useMemo(
    () => HISTORY_EVENTS.filter(ev => ev.regionId === selectedRegionId),
    [selectedRegionId]
  );

  const selectedRegionMeta = JAPAN_REGIONS.find(r => r.id === selectedRegionId) ?? JAPAN_REGIONS[0];

  // ネタバレなし関連ヒントの生成
  const renderNonSpoilerHint = (q: HistoryQuestQuestion) => {
    const ev = q.event;
    const eraName = HISTORY_ERA_MAP[ev.eraId].name;
    if (q.kind === 'era_sort') {
      // 時代名・年号・語呂は隠す
      return (
        <div className={styles.hintTags} data-testid="quest-hint-content">
          <span className={styles.hintTag}>👤 人物: {ev.person}</span>
          <span className={styles.hintTag}>🎨 文化: {ev.culture}</span>
          <span className={styles.hintTag}>🌍 世界: {ev.worldSync}</span>
          <span className={styles.hintTag}>📍 場所: {ev.placeName}</span>
        </div>
      );
    }
    if (q.kind === 'timeline_insert') {
      // 年号・語呂は隠す
      return (
        <div className={styles.hintTags} data-testid="quest-hint-content">
          <span className={styles.hintTag}>⏳ 時代: {eraName}</span>
          <span className={styles.hintTag}>👤 人物: {ev.person}</span>
          <span className={styles.hintTag}>🎨 文化: {ev.culture}</span>
          <span className={styles.hintTag}>🌍 世界: {ev.worldSync}</span>
        </div>
      );
    }
    if (q.kind === 'fake_news') {
      // ウソの答えそのものは出さず年号と文化・場所だけ出す
      return (
        <div className={styles.hintTags} data-testid="quest-hint-content">
          <span className={styles.hintTag}>📅 年号: {ev.year}年</span>
          <span className={styles.hintTag}>🎨 文化: {ev.culture}</span>
          <span className={styles.hintTag}>📍 場所: {ev.placeName}</span>
        </div>
      );
    }
    // cause_infer
    return (
      <div className={styles.hintTags} data-testid="quest-hint-content">
        <span className={styles.hintTag}>⏳ 時代: {eraName}</span>
        <span className={styles.hintTag}>📅 年号: {ev.year}年</span>
        <span className={styles.hintTag}>👤 人物: {ev.person}</span>
        <span className={styles.hintTag}>📍 場所: {ev.placeName}</span>
      </div>
    );
  };

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="歴史タイムライン・クエスト"
      data-testid="history-quest-modal"
    >
      <div className={styles.modal}>
        {/* 統一ヘッダー（左上戻る＋マイ年表＆地図トグル） */}
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <button
              type="button"
              className={styles.backBtn}
              onClick={() => {
                sound.playPop();
                if (activeView === 'atlas') {
                  if (initialView === 'atlas' && currentIndex === 0 && !answered) {
                    onClose();
                  } else {
                    setActiveView('play');
                  }
                } else if (isFinished) {
                  onClose();
                } else {
                  setIsPaused(true);
                }
              }}
              aria-label="戻る"
              data-testid="hq-back-btn"
            >
              {activeView === 'atlas'
                ? initialView === 'atlas' && currentIndex === 0 && !answered
                  ? '← 戻る'
                  : '← クエストにもどる'
                : '← 戻る'}
            </button>
            <span className={styles.badge}>💊 知識の処方箋</span>
            <h3 className={styles.modalTitle}>⏳ 歴史タイムライン・クエスト</h3>
          </div>
          <div className={styles.headerRight}>
            <span className={styles.masteredCounter} data-testid="hq-mastered-count">
              🗺️ 登録 {masteredSet.size} / {HISTORY_EVENTS.length}
            </span>
            <button
              type="button"
              className={`${styles.atlasToggleBtn} ${activeView === 'atlas' ? styles.atlasToggleBtnActive : ''}`}
              onClick={() => {
                sound.playPop();
                setActiveView(v => (v === 'atlas' ? 'play' : 'atlas'));
              }}
              data-testid="hq-toggle-atlas-btn"
            >
              {activeView === 'atlas' ? '🎮 問題にもどる' : '🗺️ マイ年表＆日本地図'}
            </button>
          </div>
        </header>

        {/* ==================== ビュー1：マイ歴史年表（日本×世界並列）＆ 8地方日本地図 ==================== */}
        {activeView === 'atlas' ? (
          <div className={styles.atlasBody} data-testid="hq-atlas-view">
            {/* 🐱 ナース猫ミケちゃんのタイムマシン往診ヒーローバナー */}
            {(() => {
              const rank = getTimeVetRank(masteredSet.size);
              const totalPct = Math.round((masteredSet.size / Math.max(HISTORY_EVENTS.length, 1)) * 100);
              const activeRegionsCount = Object.values(regionStats).filter(r => r.mastered > 0).length;
              return (
                <section className={styles.vetHeroBanner}>
                  <div className={styles.vetHeroLeft}>
                    <div className={styles.vetHeroAvatar} aria-hidden="true">
                      🐱
                    </div>
                    <div className={styles.vetHeroCopy}>
                      <div className={styles.vetHeroRankRow}>
                        <span className={styles.vetRankPill}>
                          {rank.badge} {rank.title}
                        </span>
                        <span className={styles.vetRegionPill}>
                          🗾 往診した地方 {activeRegionsCount} / 8
                        </span>
                      </div>
                      <h4 className={styles.vetHeroTitle}>
                        タイムマシン往診カルテ：歴史を覚えてどうぶつたちを元気にしよう！
                      </h4>
                      <p className={styles.vetHeroSub}>
                        ミケちゃん「{rank.nextGoalText}」
                      </p>
                      <div className={styles.vetProgressRow}>
                        <div className={styles.vetProgressTrack}>
                          <div
                            className={styles.vetProgressFill}
                            style={{ width: `${Math.max(totalPct, masteredSet.size > 0 ? 4 : 0)}%` }}
                          />
                        </div>
                        <span className={styles.vetProgressPct}>
                          {masteredSet.size} / {HISTORY_EVENTS.length} 件（{totalPct}%）
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={styles.vetQuickPlayBtn}
                    onClick={() => {
                      sound.playPop();
                      setActiveView('play');
                    }}
                  >
                    🚀 クエストでどうぶつを元気に！
                  </button>
                </section>
              );
            })()}

            <div className={styles.atlasTabRow}>
              <button
                type="button"
                className={`${styles.atlasTabBtn} ${atlasTab === 'timeline' ? styles.atlasTabBtnActive : ''}`}
                onClick={() => {
                  sound.playPop();
                  setAtlasTab('timeline');
                }}
                data-testid="hq-atlas-tab-timeline"
              >
                🐾 どうぶつタイムマシン年表（日本×世界）
              </button>
              <button
                type="button"
                className={`${styles.atlasTabBtn} ${atlasTab === 'map' ? styles.atlasTabBtnActive : ''}`}
                onClick={() => {
                  sound.playPop();
                  setAtlasTab('map');
                }}
                data-testid="hq-atlas-tab-map"
              >
                🗾 全国どうぶつ往診マップ（8地方）
              </button>
            </div>

            {atlasTab === 'timeline' ? (
              <div className={styles.timelineView}>
                {/* 時代の順番4グループガイド（REKISHI QUEST準拠） */}
                <section className={styles.namingGuideBox}>
                  <h4 className={styles.sectionHeading}>💡 時代の順番を4グループで覚えよう！</h4>
                  <div className={styles.namingGuideGrid}>
                    {ERA_NAMING_GROUPS.map(g => (
                      <div key={g.id} className={styles.namingGuideCard}>
                        <div className={styles.namingGuideTitle}>{g.title}</div>
                        <div className={styles.namingGuideEras}>{g.eras}</div>
                        <div className={styles.namingGuideTip}>{g.tip}</div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* 12時代のどうぶつ守護神ミニスタンプバー */}
                <section className={styles.animalStampShelf}>
                  <h4 className={styles.sectionHeading}>🐾 12時代のどうぶつパートナー図鑑</h4>
                  <div className={styles.animalStampGrid}>
                    {HISTORY_ERAS.map(era => {
                      const animal = ERA_ANIMALS[era.id];
                      const eraEvents = HISTORY_EVENTS.filter(ev => ev.eraId === era.id);
                      const masteredInEra = eraEvents.filter(ev => masteredSet.has(ev.id)).length;
                      const isComplete = eraEvents.length > 0 && masteredInEra === eraEvents.length;
                      const isAwake = masteredInEra > 0;
                      return (
                        <div
                          key={era.id}
                          className={`${styles.animalStampTile} ${
                            isComplete
                              ? styles.animalStampComplete
                              : isAwake
                              ? styles.animalStampAwake
                              : styles.animalStampSleep
                          }`}
                          style={{ borderColor: isAwake ? era.color : undefined }}
                        >
                          <div className={styles.animalStampEmoji}>
                            {isComplete ? '👑' : ''}
                            {animal.emoji}
                          </div>
                          <div className={styles.animalStampEra}>{era.shortName}</div>
                          <div className={styles.animalStampName}>{animal.name}</div>
                          <div className={styles.animalStampCount}>
                            {masteredInEra}/{eraEvents.length}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* 日本×世界 並列年表本体 */}
                <div className={styles.parallelTimelineList}>
                  {HISTORY_ERAS.map(era => {
                    const eraEvents = HISTORY_EVENTS.filter(ev => ev.eraId === era.id);
                    const masteredInEra = eraEvents.filter(ev => masteredSet.has(ev.id)).length;
                    const animal = ERA_ANIMALS[era.id];
                    const eraPct = Math.round((masteredInEra / Math.max(eraEvents.length, 1)) * 100);
                    return (
                      <div key={era.id} className={styles.eraBandCard}>
                        <div
                          className={styles.eraBandHeader}
                          style={{ borderLeftColor: era.color, background: animal.bgTint }}
                        >
                          <div className={styles.eraBandTitleGroup}>
                            <span className={styles.eraAnimalBadge} aria-hidden="true">
                              {masteredInEra === eraEvents.length && eraEvents.length > 0 ? '👑' : ''}
                              {animal.emoji}
                            </span>
                            <div>
                              <div>
                                <span className={styles.eraBandName}>{era.name}</span>
                                <span className={styles.eraBandPeriod}>{era.periodLabel}</span>
                              </div>
                              <div className={styles.eraAnimalTrivia}>
                                {animal.name}「{animal.trivia}」
                              </div>
                            </div>
                          </div>
                          <div className={styles.eraBandMeta}>
                            <span className={styles.chinaBadge}>🇨🇳 中国: {era.chinaDynasty}</span>
                            <span className={styles.eraProgressBadge}>
                              🐾 {masteredInEra} / {eraEvents.length}（{eraPct}%）
                            </span>
                            <button
                              type="button"
                              className={styles.eraTrainBtn}
                              onClick={() => {
                                setActiveView('play');
                                startFreshSession('mix', tier, era.group);
                              }}
                            >
                              🎯 この時代を特訓！
                            </button>
                          </div>
                        </div>

                        <div className={styles.parallelColumns}>
                          {/* 左列：日本の出来事 */}
                          <div className={styles.japanCol}>
                            <div className={styles.colLabel}>🇯🇵 日本のできごと</div>
                            <div className={styles.eventChipList}>
                              {eraEvents.map(ev => {
                                const isMastered = masteredSet.has(ev.id);
                                const isSelected = selectedTimelineEventId === ev.id;
                                return (
                                  <div key={ev.id} className={styles.timelineEventRowWrap}>
                                    <button
                                      type="button"
                                      className={`${styles.timelineEventChip} ${
                                        isMastered ? styles.timelineEventMastered : styles.timelineEventLocked
                                      } ${isSelected ? styles.timelineEventSelected : ''}`}
                                      onClick={() => {
                                        sound.playPop();
                                        setSelectedTimelineEventId(prev => (prev === ev.id ? null : ev.id));
                                      }}
                                    >
                                      <span className={styles.evYear}>{ev.year}</span>
                                      <span className={styles.evTitle}>
                                        {isMastered ? '✓ ' : ''}
                                        {ev.shortTitle}
                                      </span>
                                      <span className={styles.evChevron}>{isSelected ? '▲' : '▼'}</span>
                                    </button>
                                    {isSelected && (
                                      <div className={styles.inlineDetailCard}>
                                        <div className={styles.detailTitle}>
                                          📅 {ev.year}年：{ev.title}
                                        </div>
                                        <div className={styles.detailGoro}>🎵 語呂：{ev.goro}</div>
                                        <div className={styles.detailTags}>
                                          <span>👤 {ev.person}</span>
                                          <span>🎨 {ev.culture}</span>
                                          <span>📍 {ev.placeName}</span>
                                          <span>🌍 {ev.worldSync}</span>
                                        </div>
                                        <p className={styles.detailSummary}>{ev.summary}</p>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* 右列：同時代の世界史 */}
                          <div className={styles.worldCol}>
                            <div className={styles.colLabel}>🌍 同時代の世界・中国</div>
                            <ul className={styles.worldEventList}>
                              {era.worldEvents.map((we, idx) => (
                                <li key={idx} className={styles.worldEventItem}>
                                  <span className={styles.worldYear}>{we.yearLabel}</span>
                                  <span>{we.text}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* タブ2：8地方SVG日本地図＆地方別歴史一覧（動物病院・全国往診マップ） */
              <div className={styles.mapSplitLayout} data-testid="hq-japan-map-view">
                <div className={styles.mapCanvasPanel}>
                  <div className={styles.mapHeaderTop}>
                    <h4 className={styles.sectionHeading}>🗾 全国どうぶつ往診マップ</h4>
                    <span className={styles.mapLegend}>⬜ 未往診 → 🟩 往診中 → 👑 全快！</span>
                  </div>
                  <p className={styles.mapSubDesc}>
                    地方のどうぶつをタップしてみよう！歴史を覚えるほど地図が元気な緑＆ゴールドに輝くよ！
                  </p>
                  <svg
                    viewBox="0 0 410 305"
                    className={styles.japanMapSvg}
                    role="img"
                    aria-label="日本の8地方どうぶつ往診マップ"
                  >
                    <defs>
                      <linearGradient id="hqOceanGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#e0f2fe" />
                        <stop offset="100%" stopColor="#dbeafe" />
                      </linearGradient>
                    </defs>
                    {/* 明るい海背景と装飾 */}
                    <rect x="0" y="0" width="410" height="305" rx="16" fill="url(#hqOceanGrad)" />
                    <text x="20" y="34" fontSize="14" fill="#0284c7" opacity="0.65" fontWeight="800">
                      🧭 日本列島タイム往診マップ
                    </text>
                    <text x="348" y="290" fontSize="16" opacity="0.45">
                      ⛵ 🌊
                    </text>
                    <text x="150" y="96" fontSize="15" opacity="0.4">
                      ☁️ ☁️
                    </text>

                    {MAP_REGION_SHAPES.map(shape => {
                      const st = regionStats[shape.id];
                      const ratio = st.total > 0 ? st.mastered / st.total : 0;
                      const isComplete = st.total > 0 && st.mastered === st.total;
                      const fill = isComplete
                        ? '#f59e0b'
                        : ratio >= 0.5
                        ? '#10b981'
                        : ratio > 0
                        ? '#6ee7b7'
                        : '#ffffff';
                      const isSel = selectedRegionId === shape.id;
                      return (
                        <g
                          key={shape.id}
                          onClick={() => {
                            sound.playPop();
                            setSelectedRegionId(shape.id);
                          }}
                          className={styles.mapRegionGroup}
                          data-testid={`hq-map-region-${shape.id}`}
                        >
                          <rect
                            x={shape.x}
                            y={shape.y}
                            width={shape.w}
                            height={shape.h}
                            rx={12}
                            fill={fill}
                            stroke={isSel ? '#2563eb' : isComplete ? '#b45309' : '#64748b'}
                            strokeWidth={isSel ? 3.5 : 1.8}
                          />
                          <text
                            x={shape.x + shape.w / 2}
                            y={shape.y + shape.h / 2 - 10}
                            textAnchor="middle"
                            fontSize="16"
                            style={{ pointerEvents: 'none' }}
                          >
                            {isComplete ? '👑' : ''}
                            {shape.animal}
                          </text>
                          <text
                            x={shape.x + shape.w / 2}
                            y={shape.y + shape.h / 2 + 7}
                            textAnchor="middle"
                            className={styles.mapRegionLabel}
                            fill={isComplete || ratio >= 0.5 ? '#ffffff' : '#0f172a'}
                          >
                            {shape.label}
                          </text>
                          <text
                            x={shape.x + shape.w / 2}
                            y={shape.y + shape.h / 2 + 21}
                            textAnchor="middle"
                            className={styles.mapRegionCount}
                            fill={isComplete || ratio >= 0.5 ? '#fef9c3' : '#475569'}
                          >
                            {st.mastered}/{st.total}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <div className={styles.mapDetailPanel}>
                  {(() => {
                    const shapeMeta = MAP_REGION_SHAPES.find(s => s.id === selectedRegionId)!;
                    return (
                      <div className={styles.regionAnimalBanner}>
                        <span className={styles.regionAnimalEmoji}>{shapeMeta.animal}</span>
                        <div>
                          <div className={styles.regionAnimalTitle}>
                            {shapeMeta.animalName}（{selectedRegionMeta.name}）
                          </div>
                          <div className={styles.regionAnimalCheer}>「{shapeMeta.cheer}」</div>
                        </div>
                      </div>
                    );
                  })()}
                  <div className={styles.mapDetailHeader}>
                    <h4 className={styles.mapDetailTitle}>📍 {selectedRegionMeta.name}の歴史</h4>
                    <span className={styles.eraProgressBadge}>
                      🐾 {regionStats[selectedRegionId].mastered} / {regionStats[selectedRegionId].total} 元気！
                    </span>
                  </div>
                  <p className={styles.mapFeatureNote}>{selectedRegionMeta.featureNote}</p>
                  <div className={styles.regionEventList}>
                    {selectedRegionEvents.map(ev => {
                      const isMastered = masteredSet.has(ev.id);
                      return (
                        <div
                          key={ev.id}
                          className={`${styles.regionEventCard} ${
                            isMastered ? styles.regionEventCardMastered : ''
                          }`}
                        >
                          <div className={styles.regionEventTop}>
                            <span className={styles.evYear}>{ev.year}年</span>
                            <span className={styles.regionEraTag}>
                              {HISTORY_ERA_MAP[ev.eraId].shortName}
                            </span>
                            <span className={styles.regionPlaceTag}>📍 {ev.placeName}</span>
                          </div>
                          <div className={styles.regionEventTitle}>
                            {isMastered ? '✅ ' : '⬜ '}
                            {ev.title}
                          </div>
                          <div className={styles.regionEventMeta}>
                            <span>👤 {ev.person}</span>
                            <span>🎨 {ev.culture}</span>
                            <span>🎵 {ev.goro}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : !isFinished && currentQuestion ? (
          /* ==================== ビュー2：4種ミックス・クエストプレイ画面 ==================== */
          <div className={styles.playBody}>
            {/* モード・時代・レベル切替バー */}
            <div className={styles.controlStrip}>
              <div className={styles.modeScroll}>
                {MODE_OPTIONS.map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`${styles.filterBtn} ${mode === opt.id ? styles.filterBtnActive : ''}`}
                    onClick={() => startFreshSession(opt.id, tier, eraFilter)}
                    data-testid={`hq-mode-${opt.id}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className={styles.subFilters}>
                <select
                  aria-label="時代しぼり込み"
                  className={styles.filterSelect}
                  value={eraFilter}
                  onChange={e => startFreshSession(mode, tier, e.target.value as HistoryQuestEraFilter)}
                  data-testid="hq-era-filter"
                >
                  {ERA_FILTER_OPTIONS.map(o => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className={styles.tierToggleBtn}
                  onClick={() => startFreshSession(mode, tier === 'basic' ? 'all' : 'basic', eraFilter)}
                  data-testid="hq-tier-toggle"
                >
                  {tier === 'basic' ? '⭐ 基礎重要のみ' : '🔥 発展もふくむ'}
                </button>
              </div>
            </div>

            {/* プログレス＆コンボ */}
            <div className={styles.progressBarWrap}>
              <div className={styles.progressRow}>
                <span className={styles.progressCount} data-testid="hq-progress-label">
                  第 {currentIndex + 1} / {sessionQuestions.length} 問
                </span>
                <span className={styles.kindBadge} data-testid="hq-question-kind">
                  {QUESTION_KIND_BADGE[currentQuestion.kind].emoji}{' '}
                  {QUESTION_KIND_BADGE[currentQuestion.kind].label}
                </span>
                <span className={styles.comboBadge} data-testid="hq-combo-badge">
                  🔥 {combo} コンボ
                </span>
              </div>
              <div className={styles.progressTrack}>
                <div className={styles.progressFill} style={{ width: `${progressPercent}%` }} />
              </div>
            </div>

            {/* 問題メインエリア */}
            <div className={styles.questionScroll}>
              <div className={styles.questionCard}>
                {/* 案C：スピード時代仕分け */}
                {currentQuestion.kind === 'era_sort' && (
                  <div className={styles.qContent} data-testid="hq-kind-era-sort">
                    <div className={styles.qLead}>この出来事は「何時代」？</div>
                    <div className={styles.qMainTitle}>{currentQuestion.event.title}</div>
                    <div className={styles.eraChoicesGrid}>
                      {currentQuestion.eraChoices.map(eraId => {
                        const meta = HISTORY_ERA_MAP[eraId];
                        const isAns = answered && eraId === currentQuestion.event.eraId;
                        return (
                          <button
                            key={eraId}
                            type="button"
                            disabled={answered}
                            className={`${styles.choiceBtn} ${isAns ? styles.choiceBtnCorrect : ''}`}
                            onClick={() => handleEraSortAnswer(eraId)}
                            data-testid={`hq-era-choice-${eraId}`}
                          >
                            {meta.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 案D：年表スキマ差し込み */}
                {currentQuestion.kind === 'timeline_insert' && (
                  <div className={styles.qContent} data-testid="hq-kind-timeline-insert">
                    <div className={styles.qLead}>この出来事、年表の「どのスキマ」に入る？</div>
                    <div className={styles.insertTargetBox}>
                      <div className={styles.insertTargetLabel}>▼ 差し込むカード（年号はひみつ）</div>
                      <div className={styles.insertTargetTitle}>{currentQuestion.event.title}</div>
                    </div>
                    <div className={styles.insertTimeline}>
                      {[0, 1, 2].map(slotIdx => (
                        <React.Fragment key={slotIdx}>
                          <button
                            type="button"
                            disabled={answered}
                            className={`${styles.insertSlotBtn} ${
                              answered && slotIdx === currentQuestion.correctSlotIndex
                                ? styles.insertSlotCorrect
                                : ''
                            }`}
                            onClick={() => handleTimelineInsertAnswer(slotIdx)}
                            data-testid={`hq-insert-slot-${slotIdx}`}
                          >
                            {answered && slotIdx === currentQuestion.correctSlotIndex
                              ? `✅ ここ！ ${currentQuestion.event.year}年「${currentQuestion.event.shortTitle}」`
                              : slotIdx === 0
                              ? '＋ いちばん古い（ここに入れる）'
                              : slotIdx === 2
                              ? '＋ いちばん新しい（ここに入れる）'
                              : '＋ このあいだに入れる'}
                          </button>
                          {slotIdx < currentQuestion.anchors.length && (
                            <div className={styles.anchorRow}>
                              <span className={styles.anchorYear}>
                                {currentQuestion.anchors[slotIdx].year}年
                              </span>
                              <span className={styles.anchorTitle}>
                                {currentQuestion.anchors[slotIdx].shortTitle}
                              </span>
                              <span className={styles.anchorEra}>
                                {HISTORY_ERA_MAP[currentQuestion.anchors[slotIdx].eraId].shortName}
                              </span>
                            </div>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                )}

                {/* 案E：歴史ニュース・ウソ発見ツッコミ */}
                {currentQuestion.kind === 'fake_news' && (
                  <div className={styles.qContent} data-testid="hq-kind-fake-news">
                    <div className={styles.qLead}>
                      {fakeNewsStep === 'pick_wrong'
                        ? '👉 ウソだと思う言葉を1タップしてツッコもう！'
                        : '📰 この歴史ニュースは本当？ウソが混ざってる？'}
                    </div>
                    <div className={styles.newsSentenceBox}>
                      {currentQuestion.item.parts.map((part, idx) => {
                        if (part.isWrong !== undefined && fakeNewsStep === 'pick_wrong' && !answered) {
                          return (
                            <button
                              key={idx}
                              type="button"
                              className={styles.newsClickableWord}
                              onClick={() => handleFakeNewsPickPart(Boolean(part.isWrong))}
                              data-testid={`hq-news-word-${idx}`}
                            >
                              {part.text}
                            </button>
                          );
                        }
                        return (
                          <span
                            key={idx}
                            className={
                              part.isWrong !== undefined
                                ? `${styles.newsHighlightWord} ${
                                    answered && part.isWrong ? styles.newsWrongRevealed : ''
                                  }`
                                : undefined
                            }
                          >
                            {part.text}
                          </span>
                        );
                      })}
                    </div>
                    {!answered && fakeNewsStep === 'judge' && (
                      <div className={styles.judgeBtnRow}>
                        <button
                          type="button"
                          className={styles.judgeBtn}
                          onClick={() => handleFakeNewsJudge(true)}
                          data-testid="hq-news-true-btn"
                        >
                          ⭕ ぜんぶ本当！
                        </button>
                        <button
                          type="button"
                          className={styles.judgeBtn}
                          onClick={() => handleFakeNewsJudge(false)}
                          data-testid="hq-news-false-btn"
                        >
                          ❌ ウソがある！
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* 案F：なぜ起きた？きっかけ推理 */}
                {currentQuestion.kind === 'cause_infer' && (
                  <div className={styles.qContent} data-testid="hq-kind-cause-infer">
                    <div className={styles.qLead}>この出来事が起きた「ほんとうのきっかけ」は？</div>
                    <div className={styles.qMainTitle}>{currentQuestion.item.question}</div>
                    <div className={styles.causeChoicesList}>
                      {currentQuestion.shuffledChoices.map((choiceText, idx) => (
                        <button
                          key={idx}
                          type="button"
                          disabled={answered}
                          className={`${styles.causeChoiceBtn} ${
                            answered && idx === currentQuestion.correctIndex ? styles.choiceBtnCorrect : ''
                          }`}
                          onClick={() => handleCauseInferAnswer(idx)}
                          data-testid={`hq-cause-choice-${idx}`}
                        >
                          <span className={styles.choiceNum}>{['①', '②', '③'][idx]}</span>
                          <span>{choiceText}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 任意1タップ「💡 関連ヒントを見る」（解答前・ネタバレ厳禁） */}
                {!answered && (
                  <div className={styles.hintArea}>
                    {!showHint ? (
                      <button
                        type="button"
                        className={styles.hintToggleBtn}
                        onClick={() => {
                          sound.playPop();
                          setShowHint(true);
                        }}
                        data-testid="hq-show-hint-btn"
                      >
                        💡 関連ヒントを見る（人物・文化・世界など）
                      </button>
                    ) : (
                      <div className={styles.hintBox}>
                        <div className={styles.hintBoxTitle}>💡 関連ヒント（ここから推理しよう！）</div>
                        {renderNonSpoilerHint(currentQuestion)}
                      </div>
                    )}
                  </div>
                )}

                {/* 解答直後の「7要素 関連づけまとめカード」（正解・不正解とも毎回表示） */}
                {answered && (
                  <div
                    className={`${styles.resultFeedbackCard} ${
                      isCurrentCorrect ? styles.feedbackSuccess : styles.feedbackRetry
                    }`}
                    data-testid="hq-answer-summary-card"
                  >
                    <div className={styles.feedbackHeader}>{feedbackMessage}</div>

                    {currentQuestion.kind === 'cause_infer' && (
                      <div className={styles.chainBox}>
                        🔗 歴史ドミノ：{currentQuestion.item.chainSummary}
                      </div>
                    )}

                    <div className={styles.relationCard}>
                      <div className={styles.relationTitle}>
                        📌 まとめて覚えよう！（{currentQuestion.event.year}年・
                        {HISTORY_ERA_MAP[currentQuestion.event.eraId].name}）
                      </div>
                      <div className={styles.relationGoro} data-testid="hq-summary-goro">
                        🎵 語呂合わせ：<strong>{currentQuestion.event.goro}</strong>
                      </div>
                      <div className={styles.relationGrid}>
                        <span>📅 年号：{currentQuestion.event.year}年</span>
                        <span>⏳ 時代：{HISTORY_ERA_MAP[currentQuestion.event.eraId].name}</span>
                        <span>👤 人物：{currentQuestion.event.person}</span>
                        <span>🎨 文化：{currentQuestion.event.culture}</span>
                        <span>📍 場所：{currentQuestion.event.placeName}</span>
                        <span>🌍 世界：{currentQuestion.event.worldSync}</span>
                      </div>
                      <p className={styles.relationSummary}>{currentQuestion.event.summary}</p>
                    </div>

                    <button
                      type="button"
                      className={styles.nextBtn}
                      onClick={handleNext}
                      data-testid="hq-next-btn"
                    >
                      {currentIndex + 1 < sessionQuestions.length
                        ? 'つぎの問題へ →'
                        : '🎉 結果を見る →'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* ==================== ビュー3：リザルト画面 ==================== */
          <div className={styles.resultContainer} data-testid="hq-result-view">
            <div className={styles.resultBadge}>🎉 歴史タイムライン・クエスト完了！</div>
            <h2 className={styles.resultScore}>
              {sessionQuestions.length}問中{' '}
              <span className={styles.scoreHighlight}>{correctCount}</span> 問正解！
            </h2>
            <p className={styles.resultMessage}>
              🔥 さいだいコンボ：{maxCombo} 連続正解！覚えた出来事は「マイ年表＆日本地図」に色がついたよ！
            </p>

            {/* 今回まちがえた問題の振り返りリスト */}
            {wrongRecords.length > 0 && (
              <div className={styles.wrongReviewSection} data-testid="hq-wrong-list">
                <h4 className={styles.wrongReviewTitle}>
                  🔁 今回まちがえた問題（{wrongRecords.length}問）をチェックしよう！
                </h4>
                <div className={styles.wrongReviewList}>
                  {wrongRecords.map((rec, idx) => {
                    const ev = rec.question.event;
                    return (
                      <div key={`${rec.question.id}-${idx}`} className={styles.wrongReviewCard}>
                        <div className={styles.wrongReviewTop}>
                          <span className={styles.evYear}>{ev.year}年</span>
                          <span className={styles.regionEraTag}>
                            {HISTORY_ERA_MAP[ev.eraId].name}
                          </span>
                          <span className={styles.regionPlaceTag}>📍 {ev.placeName}</span>
                        </div>
                        <div className={styles.wrongReviewEvent}>{ev.title}</div>
                        <div className={styles.wrongReviewGoro}>🎵 語呂：{ev.goro}</div>
                        <div className={styles.wrongReviewMeta}>
                          <span>👤 {ev.person}</span>
                          <span>🎨 {ev.culture}</span>
                          <span>🌍 {ev.worldSync}</span>
                        </div>
                        <div className={styles.wrongReviewExplain}>{ev.summary}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className={styles.resultActions}>
              <button
                type="button"
                className={styles.primaryActionBtn}
                onClick={() => startFreshSession(mode, tier, eraFilter)}
                data-testid="hq-retry-btn"
              >
                🚀 もう1セット（{sessionSize}問）チャレンジ！
              </button>
              <button
                type="button"
                className={styles.secondaryActionBtn}
                onClick={() => {
                  sound.playPop();
                  setActiveView('atlas');
                }}
              >
                🗺️ マイ年表＆日本地図を見る
              </button>
              <button
                type="button"
                className={styles.secondaryActionBtn}
                onClick={() => {
                  sound.playPop();
                  onClose();
                }}
                data-testid="hq-finish-btn"
              >
                ホームへ戻る
              </button>
            </div>
          </div>
        )}
      </div>

      {isPaused && (
        <PauseConfirmModal
          isOpen={isPaused}
          onResume={() => setIsPaused(false)}
          onSaveAndQuit={() => {
            if (onUpdate) onUpdate();
            onClose();
          }}
          onResetAndQuit={() => {
            if (onUpdate) onUpdate();
            onClose();
          }}
        />
      )}
    </div>
  );
};
