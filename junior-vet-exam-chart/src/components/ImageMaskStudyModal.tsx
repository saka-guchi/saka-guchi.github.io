import React, { useState, useMemo, useEffect } from 'react';
import styles from './ImageMaskStudyModal.module.css';
import { PauseConfirmModal } from './PauseConfirmModal';
import {
  POKEDERU_SHAKAI_DATA,
  ImageMaskCard,
  ImageMaskSection,
  resolveRefBookAssetUrl,
} from '../data/pokederu-shakai-seiji';
import { getImageMaskBook } from '../data/refbooks-registry';
import { REFERENCE_BOOKS } from '../data/extra-history-80';
import {
  getRefBookProgress,
  getRefBookSrsMap,
  getRefBookDueCount,
  pickRefBookSessionCards,
  recordRefBookSessionClear,
  RefBookSrsRating,
  getSrsStageLabel,
  getCardMaskSrsMap,
  getMaskLearningStatus,
  recordRefBookCardAutoReview,
  MaskReviewResult,
} from '../utils/reference-book-store';
import { recordRefBookQuestionStat } from '../utils/question-stats-store';
import { sound } from '../utils/sound-effects';
import { awardSessionPoints } from '../utils/points-manager';
import { recordDailyStudyCompleted } from '../utils/progress-analytics';
import { useBodyScrollLock } from '../utils/use-body-scroll-lock';

interface Props {
  bookId: string;
  sessionSize?: number;
  onClose: () => void;
  onUpdate?: () => void;
}

const DEFAULT_SESSION_SIZE = 5;

const PAGE_TYPE_BADGE: Record<ImageMaskCard['pageType'], { label: string; emoji: string }> = {
  summary: { label: 'まとめ図', emoji: '📖' },
  drill: { label: 'でる問題', emoji: '✏️' },
  pinpoint: { label: 'ピンポイント', emoji: '🎯' },
  crossword: { label: 'クロスワード', emoji: '🧩' },
};

type LogicalMaskStatus = 'unseen' | 'review' | 'mastered' | 'session-good' | 'session-again';
type PreviewMode = 'none' | 'hide_all' | 'reveal_all';

export const ImageMaskStudyModal: React.FC<Props> = ({ bookId, sessionSize = DEFAULT_SESSION_SIZE, onClose, onUpdate }) => {
  useBodyScrollLock();

  const resolvedBookData = useMemo(() => getImageMaskBook(bookId), [bookId]);
  const bookData = resolvedBookData ?? POKEDERU_SHAKAI_DATA;
  const effectiveBookId = resolvedBookData ? bookId : bookData.bookId;
  const bookInfo = useMemo(
    () =>
      REFERENCE_BOOKS.find(b => b.id === effectiveBookId) ??
      REFERENCE_BOOKS.find(b => b.mode === 'image_mask') ??
      REFERENCE_BOOKS[0],
    [effectiveBookId]
  );

  const pausedStorageKey = `jvet:refbook-paused:${effectiveBookId}`;

  const [initialPaused] = useState<{
    currentIndex: number;
    goodCount: number;
    selectedSectionId: string | null;
    sessionCardIds: string[];
  } | null>(() => {
    try {
      const raw = localStorage.getItem(pausedStorageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.sessionCardIds) && parsed.sessionCardIds.length > 0) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  });

  const [sessionKey, setSessionKey] = useState(0);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    initialPaused?.selectedSectionId ?? null
  );
  const [showSectionPicker, setShowSectionPicker] = useState(false);

  const sessionCards: ImageMaskCard[] = useMemo(() => {
    if (sessionKey === 0 && initialPaused?.sessionCardIds) {
      const cardMap = new Map(bookData.cards.map(c => [c.id, c]));
      const restored = initialPaused.sessionCardIds
        .map(id => cardMap.get(id))
        .filter((c): c is ImageMaskCard => Boolean(c));
      if (restored.length > 0) return restored;
    }

    const targetCount = Math.max(1, sessionSize || DEFAULT_SESSION_SIZE);
    if (selectedSectionId) {
      const sectionCards = bookData.cards.filter(c => c.sectionId === selectedSectionId);
      // 単元指定時は「おすすめ復習」ではなく、その単元内を優先順で指定枚数（または全枚数が少なければ全部）
      return pickRefBookSessionCards(bookId, sectionCards, targetCount);
    }

    return pickRefBookSessionCards(bookId, bookData.cards, targetCount);
  }, [bookId, bookData.cards, sessionSize, sessionKey, selectedSectionId, initialPaused]);

  const [currentIndex, setCurrentIndex] = useState(initialPaused?.currentIndex ?? 0);
  const [goodCount, setGoodCount] = useState(initialPaused?.goodCount ?? 0);
  const [cardRatings, setCardRatings] = useState<Record<string, RefBookSrsRating>>({});

  // マスク単位の今回セッション操作・アクティブミニバー・表示プレビュー状態
  const [cardOpenedAt, setCardOpenedAt] = useState<number>(() => Date.now());
  const [sessionMaskResults, setSessionMaskResults] = useState<Record<string, MaskReviewResult>>({});
  const [activeMaskId, setActiveMaskId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('none');
  const [showUnrevealedConfirm, setShowUnrevealedConfirm] = useState(false);

  const [showGuide, setShowGuide] = useState(false);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [isFinished, setIsFinished] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const sectionGroups = useMemo(() => {
    const groups: { title: string; isPinpoint: boolean; sections: ImageMaskSection[] }[] = [];
    const mainCount = bookData.sections.filter(s => s.category === 'main').length;
    for (const sec of bookData.sections) {
      const title =
        sec.groupTitle ??
        (sec.category === 'main'
          ? `📘 重要ポイント攻略編（全${mainCount}単元）`
          : '🎯 ピンポイント攻略編・クロスワード');
      let group = groups.find(g => g.title === title);
      if (!group) {
        group = { title, isPinpoint: sec.category === 'pinpoint', sections: [] };
        groups.push(group);
      }
      group.sections.push(sec);
    }
    return groups;
  }, [bookData.sections]);

  const currentCard = sessionCards[currentIndex];
  const isShowingGuide = showGuide && Boolean(currentCard?.guideImagePath);
  const progress = getRefBookProgress(effectiveBookId);
  const srsMap = getRefBookSrsMap(effectiveBookId);
  const dueCount = getRefBookDueCount(
    effectiveBookId,
    bookData.cards.map(c => c.id)
  );

  const currentSrsEntry = currentCard ? srsMap[currentCard.id] : undefined;

  // カード切替時の永続化マスクSRSを読み込み
  const cardMaskSrs = useMemo(() => {
    if (!currentCard) return {};
    return getCardMaskSrsMap(effectiveBookId, currentCard.id);
    // cardOpenedAt / sessionKey を依存に含めることでカード復帰時の最新保存状態を再読込する
  }, [effectiveBookId, currentCard, cardOpenedAt, sessionKey]);

  // 各マスクの論理ステータス（プレビューモードには依存しない）
  const maskStatuses = useMemo(() => {
    const map: Record<string, LogicalMaskStatus> = {};
    if (!currentCard) return map;
    for (const mask of currentCard.masks) {
      const sessionRes = sessionMaskResults[mask.id];
      if (sessionRes === 'good') {
        map[mask.id] = 'session-good';
      } else if (sessionRes === 'again') {
        map[mask.id] = 'session-again';
      } else {
        map[mask.id] = getMaskLearningStatus(cardMaskSrs[mask.id], cardOpenedAt);
      }
    }
    return map;
  }, [currentCard, sessionMaskResults, cardMaskSrs, cardOpenedAt]);

  // ツールバー内訳・未めくり残数の集計（プレビューモードには依存しない）
  const maskSummary = useMemo(() => {
    let mastered = 0;
    let review = 0;
    let unseen = 0;
    let unrevealedHidden = 0;
    let sessionAgain = 0;

    if (!currentCard) {
      return { mastered, review, unseen, unrevealedHidden, sessionAgain };
    }

    for (const mask of currentCard.masks) {
      const status = maskStatuses[mask.id] ?? 'unseen';
      if (status === 'mastered' || status === 'session-good') {
        mastered += 1;
      } else if (status === 'review') {
        review += 1;
        unrevealedHidden += 1;
      } else if (status === 'session-again') {
        review += 1;
        sessionAgain += 1;
      } else {
        unseen += 1;
        unrevealedHidden += 1;
      }
    }
    return { mastered, review, unseen, unrevealedHidden, sessionAgain };
  }, [currentCard, maskStatuses]);

  const resetCardInteractionState = () => {
    setSessionMaskResults({});
    setActiveMaskId(null);
    setPreviewMode('none');
    setShowUnrevealedConfirm(false);
    setShowGuide(false);
    setZoomScale(1);
    setCardOpenedAt(Date.now());
  };

  const handleMaskTap = (e: React.MouseEvent, maskId: string) => {
    e.stopPropagation();
    const status = maskStatuses[maskId] ?? 'unseen';

    if (previewMode !== 'none') {
      setPreviewMode('none');
    }

    if (status === 'unseen' || status === 'review') {
      // 隠れているふせんを1タップ → 答えを開いて仮「◯」にし、すぐ右側に判定ミニバーを表示
      sound.playPop();
      setSessionMaskResults(prev => ({ ...prev, [maskId]: 'good' }));
      setActiveMaskId(maskId);
    } else {
      // すでに開いているマスク（覚えた緑オープン / 今回◯ / 今回✕）→ ミニバーの開閉で再判定可能
      sound.playPop();
      setActiveMaskId(prev => (prev === maskId ? null : maskId));
    }
  };

  const handleSelectMaskResult = (e: React.MouseEvent, maskId: string, result: MaskReviewResult) => {
    e.stopPropagation();
    if (result === 'good') {
      sound.playPop();
    } else {
      sound.playStamp();
    }
    setSessionMaskResults(prev => ({ ...prev, [maskId]: result }));
    setActiveMaskId(null);
  };

  const handleToggleHideAll = () => {
    sound.playPop();
    setActiveMaskId(null);
    setPreviewMode(prev => (prev === 'hide_all' ? 'none' : 'hide_all'));
  };

  const handleToggleRevealAll = () => {
    sound.playPop();
    setActiveMaskId(null);
    setPreviewMode(prev => (prev === 'reveal_all' ? 'none' : 'reveal_all'));
  };

  const handleCycleZoom = () => {
    sound.playPop();
    setZoomScale(prev => (prev === 1 ? 1.35 : prev === 1.35 ? 1.7 : 1));
  };

  const commitCardAndAdvance = () => {
    if (!currentCard) return;

    const { cardRating } = recordRefBookCardAutoReview(
      effectiveBookId,
      currentCard.id,
      currentCard.masks.map(m => m.id),
      sessionMaskResults
    );

    const resolvedSubject: 'shakai' | 'rika' | 'sansu' | 'kokugo' =
      bookInfo.subject !== 'all'
        ? bookInfo.subject
        : currentCard.sectionId.startsWith('rika')
        ? 'rika'
        : currentCard.sectionId.startsWith('sansu')
        ? 'sansu'
        : currentCard.sectionId.startsWith('kokugo')
        ? 'kokugo'
        : 'shakai';
    // 前のカードに戻って再評価した場合の二重加算・重複統計記録を防ぐためカードID単位で集計
    const prevRating = cardRatings[currentCard.id];
    const hasSessionChanges = Object.keys(sessionMaskResults).length > 0;
    if (!(prevRating === cardRating && !hasSessionChanges)) {
      recordRefBookQuestionStat({
        bookId: effectiveBookId,
        itemId: currentCard.id,
        subject: resolvedSubject,
        label: currentCard.title,
        isCorrect: cardRating !== 'again',
        directRecall: cardRating === 'good',
      }).catch(() => {});
    }

    const nextRatings = { ...cardRatings, [currentCard.id]: cardRating };
    setCardRatings(nextRatings);

    let nextGoodCount = goodCount;
    if (cardRating === 'good') {
      sound.playChime();
      if (prevRating !== 'good') {
        nextGoodCount = Math.min(sessionCards.length, goodCount + 1);
      }
    } else {
      sound.playStamp();
      if (prevRating === 'good') {
        nextGoodCount = Math.max(0, goodCount - 1);
      }
    }
    setGoodCount(nextGoodCount);

    if (onUpdate) onUpdate();

    if (currentIndex + 1 < sessionCards.length) {
      setCurrentIndex(i => i + 1);
      resetCardInteractionState();
    } else {
      try {
        localStorage.removeItem(pausedStorageKey);
      } catch {
        // ignore
      }
      recordRefBookSessionClear(effectiveBookId);
      if (nextGoodCount > 0) {
        awardSessionPoints(nextGoodCount, 'prescription');
      }
      recordDailyStudyCompleted().catch(() => {});
      if (onUpdate) onUpdate();
      sound.playFanfare();
      setShowUnrevealedConfirm(false);
      setIsFinished(true);
    }
  };

  const handleNextCardClick = () => {
    if (!currentCard) return;
    setActiveMaskId(null);
    if (maskSummary.unrevealedHidden > 0) {
      sound.playPop();
      setShowUnrevealedConfirm(true);
      return;
    }
    commitCardAndAdvance();
  };

  const startNewSession = (sectionId: string | null) => {
    sound.playPop();
    try {
      localStorage.removeItem(pausedStorageKey);
    } catch {
      // ignore
    }
    setSelectedSectionId(sectionId);
    setShowSectionPicker(false);
    setCurrentIndex(0);
    setGoodCount(0);
    setCardRatings({});
    setIsFinished(false);
    resetCardInteractionState();
    setSessionKey(k => k + 1);
  };

  const progressPercent =
    sessionCards.length > 0
      ? Math.round(((currentIndex + (isFinished ? 1 : 0)) / sessionCards.length) * 100)
      : 0;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showUnrevealedConfirm) {
          e.preventDefault();
          setShowUnrevealedConfirm(false);
        } else if (activeMaskId) {
          e.preventDefault();
          setActiveMaskId(null);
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
  }, [isPaused, isFinished, onClose, showUnrevealedConfirm, activeMaskId]);

  const activeMask = currentCard?.masks.find(m => m.id === activeMaskId) ?? null;
  const activeMaskStatus = activeMask ? maskStatuses[activeMask.id] ?? 'unseen' : null;
  const activeMaskPlacement: 'left' | 'right' | 'bottom' | 'top' = (() => {
    if (!activeMask) return 'right';
    const rightSpace = 100 - (activeMask.x + activeMask.w);
    const leftSpace = activeMask.x;
    if (rightSpace >= 30) return 'right';
    if (leftSpace >= 30) return 'left';
    return activeMask.y + activeMask.h > 75 ? 'top' : 'bottom';
  })();
  const activeMaskBarStyle: React.CSSProperties = (() => {
    if (!activeMask) return {};
    if (activeMaskPlacement === 'right') {
      return {
        top: `clamp(26px, ${activeMask.y + activeMask.h / 2}%, calc(100% - 26px))`,
        left: `calc(${activeMask.x + activeMask.w}% + 6px)`,
        transform: 'translateY(-50%)',
      };
    }
    if (activeMaskPlacement === 'left') {
      return {
        top: `clamp(26px, ${activeMask.y + activeMask.h / 2}%, calc(100% - 26px))`,
        right: `calc(${100 - activeMask.x}% + 6px)`,
        transform: 'translateY(-50%)',
      };
    }
    if (activeMaskPlacement === 'top') {
      return {
        bottom: `calc(${100 - activeMask.y}% + 6px)`,
        left: `clamp(48px, ${activeMask.x + activeMask.w / 2}%, calc(100% - 48px))`,
        transform: 'translateX(-50%)',
      };
    }
    return {
      top: `calc(${activeMask.y + activeMask.h}% + 6px)`,
      left: `clamp(48px, ${activeMask.x + activeMask.w / 2}%, calc(100% - 48px))`,
      transform: 'translateX(-50%)',
    };
  })();

  const isLastCard = currentIndex + 1 >= sessionCards.length;
  const remainingNeedReview = maskSummary.unrevealedHidden + maskSummary.sessionAgain;
  const isAllMastered = remainingNeedReview === 0;

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={bookInfo.shortTitle}
      data-testid="image-mask-study-modal"
    >
      <div className={styles.modal}>
        {/* フル画面ヘッダー（左上統一戻る導線） */}
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <button
              type="button"
              className={styles.backBtn}
              onClick={() => {
                sound.playPop();
                if (isFinished) {
                  onClose();
                } else {
                  setIsPaused(true);
                }
              }}
              aria-label="ホームへ戻る"
              data-testid="imagemask-back-btn"
            >
              ← 戻る
            </button>
            <span className={styles.badge}>{bookInfo.badgeText}</span>
            <h3 className={styles.modalTitle}>{bookInfo.shortTitle}</h3>
          </div>
          {!isFinished && (
            <button
              type="button"
              className={styles.sectionPickerToggleBtn}
              onClick={() => {
                sound.playPop();
                setShowSectionPicker(v => !v);
              }}
              data-testid="toggle-section-picker-btn"
            >
              {showSectionPicker ? '✕ 閉じる' : '📚 単元えらび'}
            </button>
          )}
        </header>

        {/* 単元えらびオーバーレイビュー */}
        {showSectionPicker ? (
          <div className={styles.sectionPickerBody} data-testid="section-picker-view">
            <div className={styles.sectionPickerIntro}>
              <h4 className={styles.sectionPickerTitle}>📚 どの単元を特訓する？</h4>
              <p className={styles.sectionPickerDesc}>
                忘却曲線で復習タイミングが来ているカードを優先して5枚出題するよ！
              </p>
              <button
                type="button"
                className={`${styles.recommendAllBtn} ${selectedSectionId === null ? styles.sectionBtnActive : ''}`}
                onClick={() => startNewSession(null)}
                data-testid="pick-section-all"
              >
                🎯 全単元からおすすめ復習（5枚）
                {dueCount > 0 && <span className={styles.duePill}>復習待ち {dueCount}枚</span>}
              </button>
            </div>

            {sectionGroups.map(group => (
              <div key={group.title} className={styles.sectionGroup}>
                <h5 className={styles.sectionGroupTitle}>{group.title}</h5>
                <div className={styles.sectionGrid}>
                  {group.sections.map(sec => {
                    const secCards = bookData.cards.filter(c => c.sectionId === sec.id);
                    const masteredInSec = secCards.filter(c =>
                      progress.masteredIds.includes(c.id)
                    ).length;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        className={`${styles.sectionCardBtn} ${
                          selectedSectionId === sec.id ? styles.sectionBtnActive : ''
                        }`}
                        onClick={() => startNewSession(sec.id)}
                        data-testid={`pick-section-${sec.id}`}
                      >
                        <div className={styles.sectionCardTop}>
                          <span
                            className={
                              group.isPinpoint ? styles.sectionBadgePinpoint : styles.sectionBadge
                            }
                          >
                            {sec.badge}
                          </span>
                          <span className={styles.sectionProgress}>
                            {masteredInSec}/{sec.cardCount}枚
                          </span>
                        </div>
                        <div className={styles.sectionCardTitle}>{sec.title}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : !isFinished && currentCard ? (
          <div className={styles.body}>
            {/* プログレス＆カードメタ情報 */}
            <div className={styles.topStatusBar}>
              <div className={styles.progressRow}>
                <span className={styles.progressCount} data-testid="card-progress-label">
                  カード {currentIndex + 1} / {sessionCards.length}
                </span>
                <span className={styles.cardMetaBadges}>
                  <span className={styles.typePill}>
                    {PAGE_TYPE_BADGE[currentCard.pageType].emoji}{' '}
                    {PAGE_TYPE_BADGE[currentCard.pageType].label}
                  </span>
                  <span className={styles.starsPill}>
                    {'★'.repeat(currentCard.stars)}
                  </span>
                  {currentSrsEntry && (
                    <span className={styles.srsPill}>
                      🧠 復習Lv.{currentSrsEntry.stageIndex + 1}（次回 {getSrsStageLabel(currentSrsEntry.stageIndex)}）
                    </span>
                  )}
                </span>
              </div>
              <div className={styles.progressTrack}>
                <div className={styles.progressFill} style={{ width: `${progressPercent}%` }} />
              </div>
              <div className={styles.cardTitleRow}>
                <span className={styles.sectionTag}>{currentCard.sectionTitle}</span>
                <h4 className={styles.cardTitle} data-testid="current-card-title">
                  {currentCard.title}
                </h4>
                <span className={styles.pageNum}>P.{currentCard.bookPage}</span>
              </div>
            </div>

            {/* ツールバー（3色内訳 / 早ワザ解法 / プレビュー切替 / 拡大） */}
            <div className={styles.toolbar}>
              {isShowingGuide ? (
                <span className={styles.guideModeBanner} data-testid="guide-mode-banner">
                  💡 早ワザ解法を表示中
                </span>
              ) : (
                <div className={styles.maskStatsRow} data-testid="mask-counter">
                  <span className={`${styles.statChip} ${styles.statMastered}`}>
                    🟩 覚えた <strong>{maskSummary.mastered}</strong>
                  </span>
                  <span className={`${styles.statChip} ${styles.statReview}`}>
                    🟨 復習 <strong>{maskSummary.review}</strong>
                  </span>
                  <span className={`${styles.statChip} ${styles.statUnseen}`}>
                    🟥 未学習 <strong>{maskSummary.unseen}</strong>
                  </span>
                </div>
              )}
              <div className={styles.toolbarActions}>
                {currentCard.guideImagePath && (
                  <button
                    type="button"
                    className={`${styles.toolBtn} ${styles.guideToggleBtn} ${
                      isShowingGuide ? styles.guideToggleBtnActive : ''
                    }`}
                    onClick={() => {
                      sound.playPop();
                      setActiveMaskId(null);
                      setShowGuide(v => !v);
                    }}
                    data-testid="toggle-guide-btn"
                  >
                    {isShowingGuide ? '✏️ 練習問題にもどる' : '💡 早ワザ解法を見る'}
                  </button>
                )}
                {!isShowingGuide && (
                  <>
                    <button
                      type="button"
                      className={`${styles.toolBtn} ${
                        previewMode === 'hide_all' ? styles.toolBtnActive : ''
                      }`}
                      onClick={handleToggleHideAll}
                      aria-pressed={previewMode === 'hide_all'}
                      data-testid="hide-all-masks-btn"
                    >
                      🙈 ぜんぶ隠す
                    </button>
                    <button
                      type="button"
                      className={`${styles.toolBtn} ${
                        previewMode === 'reveal_all' ? styles.toolBtnActive : ''
                      }`}
                      onClick={handleToggleRevealAll}
                      aria-pressed={previewMode === 'reveal_all'}
                      data-testid="reveal-all-masks-btn"
                    >
                      👀 ぜんぶ見る
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className={styles.toolBtn}
                  onClick={handleCycleZoom}
                  data-testid="zoom-toggle-btn"
                >
                  🔍 {Math.round(zoomScale * 100)}%
                </button>
              </div>
            </div>

            {/* 画像＆個別タップめくりマスク表示エリア */}
            <div
              className={styles.viewerScrollArea}
              onClick={() => {
                if (activeMaskId) setActiveMaskId(null);
              }}
            >
              <div
                className={styles.imageStage}
                style={{
                  width: `${Math.round(zoomScale * 100)}%`,
                  maxWidth: zoomScale === 1 ? '680px' : 'none',
                }}
              >
                <div
                  className={styles.imageWrapper}
                  style={{ aspectRatio: `${currentCard.aspectRatio}` }}
                >
                  <img
                    src={resolveRefBookAssetUrl(
                      isShowingGuide && currentCard.guideImagePath
                        ? currentCard.guideImagePath
                        : currentCard.imagePath
                    )}
                    alt={
                      isShowingGuide
                        ? `${currentCard.title}（早ワザ解法）`
                        : currentCard.title
                    }
                    className={styles.pageImage}
                    draggable={false}
                  />
                  {!isShowingGuide &&
                    currentCard.masks.map(mask => {
                      const logicalStatus = maskStatuses[mask.id] ?? 'unseen';
                      const isActive = activeMaskId === mask.id;

                      // 見た目の開閉は previewMode を反映（論理ステータスとは分離）
                      let visualClass = styles.maskUnseen;
                      let isVisuallyOpen = false;
                      if (previewMode === 'hide_all') {
                        visualClass = logicalStatus === 'unseen' ? styles.maskUnseen : styles.maskReview;
                        isVisuallyOpen = false;
                      } else if (previewMode === 'reveal_all') {
                        visualClass = styles.maskPreviewReveal;
                        isVisuallyOpen = true;
                      } else if (logicalStatus === 'mastered' || logicalStatus === 'session-good') {
                        visualClass = styles.maskMastered;
                        isVisuallyOpen = true;
                      } else if (logicalStatus === 'session-again') {
                        visualClass = styles.maskSessionAgain;
                        isVisuallyOpen = true;
                      } else if (logicalStatus === 'review') {
                        visualClass = styles.maskReview;
                        isVisuallyOpen = false;
                      }

                      return (
                        <button
                          key={mask.id}
                          type="button"
                          className={`${styles.maskBox} ${visualClass} ${
                            isActive ? styles.maskActive : ''
                          }`}
                          style={{
                            left: `${mask.x}%`,
                            top: `${mask.y}%`,
                            width: `${mask.w}%`,
                            height: `${mask.h}%`,
                          }}
                          onClick={e => handleMaskTap(e, mask.id)}
                          aria-label={
                            isVisuallyOpen
                              ? 'タップして覚え具合を変更'
                              : 'タップして答えを見る'
                          }
                          aria-pressed={isVisuallyOpen}
                          data-status={logicalStatus}
                          data-testid={`mask-box-${mask.id}`}
                        />
                      );
                    })}

                  {/* アクティブふせんの横（または上下）に表示するフローティング [ ◯ ][ ✕ ] 判定ミニバー */}
                  {!isShowingGuide && activeMask && (
                    <div
                      className={styles.maskActionBar}
                      style={activeMaskBarStyle}
                      data-testid="mask-action-bar"
                      data-placement={activeMaskPlacement}
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className={`${styles.maskActionBtn} ${styles.maskActionGood} ${
                          activeMaskStatus === 'session-good' || activeMaskStatus === 'mastered'
                            ? styles.maskActionSelected
                            : ''
                        }`}
                        onClick={e => handleSelectMaskResult(e, activeMask.id, 'good')}
                        aria-label="覚えた（正解）"
                        aria-pressed={
                          activeMaskStatus === 'session-good' || activeMaskStatus === 'mastered'
                        }
                        data-testid="mask-action-good"
                      >
                        ◯
                      </button>
                      <button
                        type="button"
                        className={`${styles.maskActionBtn} ${styles.maskActionAgain} ${
                          activeMaskStatus === 'session-again' ? styles.maskActionSelected : ''
                        }`}
                        onClick={e => handleSelectMaskResult(e, activeMask.id, 'again')}
                        aria-label="まだ不安（不正解）"
                        aria-pressed={activeMaskStatus === 'session-again'}
                        data-testid="mask-action-again"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 下部1ボタンフッター */}
            <div className={styles.ratingFooter}>
              <div
                className={styles.ratingHint}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  flexWrap: 'wrap',
                }}
              >
                <span>ふせんをタップして答え合わせ！まちがえた所だけ ✕ を押そう</span>
                {currentIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      setCurrentIndex(i => Math.max(0, i - 1));
                      resetCardInteractionState();
                    }}
                    style={{
                      background: 'none',
                      border: '1px solid var(--border)',
                      borderRadius: '6px',
                      padding: '2px 8px',
                      fontSize: '11px',
                      color: 'var(--text-subtle)',
                      cursor: 'pointer',
                      fontWeight: 700,
                    }}
                    data-testid="imagemask-prev-card-btn"
                  >
                    ↩ 前のカードへ
                  </button>
                )}
              </div>
              <div className={styles.footerSingleAction}>
                <button
                  type="button"
                  className={`${styles.nextCardBtn} ${
                    isAllMastered ? styles.nextCardBtnGood : styles.nextCardBtnReview
                  }`}
                  onClick={handleNextCardClick}
                  data-testid="next-card-btn"
                >
                  {isAllMastered
                    ? isLastCard
                      ? '✨ バッチリ！結果を見る →'
                      : '✨ バッチリ！つぎのカードへ →'
                    : isLastCard
                    ? `結果を見る →（残り ${remainingNeedReview} か所は要復習）`
                    : `つぎのカードへ →（残り ${remainingNeedReview} か所は要復習）`}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* リザルト画面 */
          <div className={styles.resultContainer} data-testid="imagemask-result-view">
            <div className={styles.resultBadge}>🎉 知識の処方箋 {sessionCards.length}枚完了！</div>
            <h2 className={styles.resultScore}>
              {sessionCards.length}枚中 <span className={styles.scoreHighlight}>{goodCount}</span> 枚 バッチリ！
            </h2>
            <p className={styles.resultMessage}>
              {goodCount === sessionCards.length
                ? `🌟 パーフェクト！${bookInfo.shortTitle}のポイントがしっかり頭に入っているよ！`
                : goodCount >= 3
                ? '✨ ナイス特訓！忘却曲線がベストなタイミングで復習を出してくれるよ！'
                : '🌱 いいチャレンジ！あやしかった箇所は10分後にもう一度復習しよう！'}
            </p>

            <div className={styles.statsCard}>
              <div className={styles.statsRow}>
                <span>📘 この参考書のマスター状況</span>
                <strong>
                  {progress.masteredIds.length} / {bookData.cards.length} 枚 達成
                </strong>
              </div>
              <div className={styles.statsRow}>
                <span>🧠 今の復習待ちカード</span>
                <strong>{dueCount} 枚</strong>
              </div>
              <div className={styles.statsRow}>
                <span>🏆 特訓クリア回数</span>
                <strong>{progress.clearedSessionsCount} 回</strong>
              </div>
            </div>

            <div className={styles.resultActions}>
              <button
                type="button"
                className={styles.retryBtn}
                onClick={() => startNewSession(selectedSectionId)}
                data-testid="imagemask-next-session-btn"
              >
                🚀 もう1セット（5枚）やる！
              </button>
              <button
                type="button"
                className={styles.finishBtn}
                onClick={() => {
                  sound.playPop();
                  onClose();
                }}
                data-testid="imagemask-finish-btn"
              >
                ホームへ戻る
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 未めくりふせん残存時の確認ポップアップ（アプリ内モーダル） */}
      {showUnrevealedConfirm && (
        <div
          className={styles.confirmOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="unrevealed-confirm-title"
          data-testid="unrevealed-confirm-modal"
        >
          <div className={styles.confirmCard}>
            <div className={styles.confirmIcon}>📌</div>
            <h4 id="unrevealed-confirm-title" className={styles.confirmTitle}>
              まだめくっていないふせんが {maskSummary.unrevealedHidden} か所 あるよ！
            </h4>
            <p className={styles.confirmDesc}>
              このまま進むと、このカードは「要復習（不正解）」として記録されるよ。どうする？
            </p>
            <div className={styles.confirmActions}>
              <button
                type="button"
                className={styles.confirmStayBtn}
                onClick={() => {
                  sound.playPop();
                  setShowUnrevealedConfirm(false);
                }}
                data-testid="unrevealed-stay-btn"
              >
                もどって続きをやる
              </button>
              <button
                type="button"
                className={styles.confirmProceedBtn}
                onClick={() => {
                  setShowUnrevealedConfirm(false);
                  commitCardAndAdvance();
                }}
                data-testid="unrevealed-proceed-btn"
              >
                このまま次へ進む
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 中断確認モーダル */}
      {isPaused && (
        <PauseConfirmModal
          isOpen={isPaused}
          onResume={() => setIsPaused(false)}
          onSaveAndQuit={() => {
            try {
              localStorage.setItem(
                pausedStorageKey,
                JSON.stringify({
                  currentIndex,
                  goodCount,
                  selectedSectionId,
                  sessionCardIds: sessionCards.map(c => c.id),
                })
              );
            } catch {
              // ignore
            }
            if (onUpdate) onUpdate();
            onClose();
          }}
          onResetAndQuit={() => {
            try {
              localStorage.removeItem(pausedStorageKey);
            } catch {
              // ignore
            }
            if (onUpdate) onUpdate();
            onClose();
          }}
        />
      )}
    </div>
  );
};
