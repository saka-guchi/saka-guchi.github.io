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
  recordRefBookSrsReview,
  recordRefBookSessionClear,
  RefBookSrsRating,
  getSrsStageLabel,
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
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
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
  const totalMasks = currentCard?.masks.length ?? 0;
  const hiddenMasksCount = currentCard
    ? currentCard.masks.filter(m => !revealedIds.has(m.id)).length
    : 0;

  const toggleMask = (maskId: string) => {
    sound.playPop();
    setRevealedIds(prev => {
      const next = new Set(prev);
      if (next.has(maskId)) {
        next.delete(maskId);
      } else {
        next.add(maskId);
      }
      return next;
    });
  };

  const handleHideAll = () => {
    sound.playPop();
    setRevealedIds(new Set());
  };

  const handleRevealAll = () => {
    if (!currentCard) return;
    sound.playPop();
    setRevealedIds(new Set(currentCard.masks.map(m => m.id)));
  };

  const handleCycleZoom = () => {
    sound.playPop();
    setZoomScale(prev => (prev === 1 ? 1.35 : prev === 1.35 ? 1.7 : 1));
  };

  const handleRate = (rating: RefBookSrsRating) => {
    if (!currentCard) return;

    recordRefBookSrsReview(effectiveBookId, currentCard.id, rating);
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
    recordRefBookQuestionStat({
      bookId: effectiveBookId,
      itemId: currentCard.id,
      subject: resolvedSubject,
      label: currentCard.title,
      isCorrect: rating !== 'again',
      directRecall: rating === 'good',
    }).catch(() => {});

    // 前のカードに戻って再評価した場合の二重加算を防ぐためカードID単位で集計
    const prevRating = cardRatings[currentCard.id];
    const nextRatings = { ...cardRatings, [currentCard.id]: rating };
    setCardRatings(nextRatings);

    let nextGoodCount = goodCount;
    if (rating === 'good') {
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
      setRevealedIds(new Set());
      setShowGuide(false);
      setZoomScale(1);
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
      setIsFinished(true);
    }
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
    setRevealedIds(new Set());
    setShowGuide(false);
    setZoomScale(1);
    setIsFinished(false);
    setSessionKey(k => k + 1);
  };

  const progressPercent =
    sessionCards.length > 0
      ? Math.round(((currentIndex + (isFinished ? 1 : 0)) / sessionCards.length) * 100)
      : 0;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPaused) {
        e.preventDefault();
        if (isFinished) {
          onClose();
        } else {
          setIsPaused(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPaused, isFinished, onClose]);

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

            {/* ツールバー（早ワザ解法トグル / ぜんぶ隠す / ぜんぶ見る / 拡大） */}
            <div className={styles.toolbar}>
              {isShowingGuide ? (
                <span className={styles.guideModeBanner} data-testid="guide-mode-banner">
                  💡 早ワザ解法を表示中
                </span>
              ) : (
                <span className={styles.maskCounter} data-testid="mask-counter">
                  🟥 かくし中: <strong>{hiddenMasksCount}</strong> / {totalMasks} か所
                </span>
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
                      className={styles.toolBtn}
                      onClick={handleHideAll}
                      data-testid="hide-all-masks-btn"
                    >
                      🙈 ぜんぶ隠す
                    </button>
                    <button
                      type="button"
                      className={styles.toolBtn}
                      onClick={handleRevealAll}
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
            <div className={styles.viewerScrollArea}>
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
                      const isRevealed = revealedIds.has(mask.id);
                      return (
                        <button
                          key={mask.id}
                          type="button"
                          className={`${styles.maskBox} ${isRevealed ? styles.maskRevealed : ''}`}
                          style={{
                            left: `${mask.x}%`,
                            top: `${mask.y}%`,
                            width: `${mask.w}%`,
                            height: `${mask.h}%`,
                          }}
                          onClick={() => toggleMask(mask.id)}
                          aria-label={isRevealed ? '答えをもう一度隠す' : 'タップして答えを見る'}
                          aria-pressed={isRevealed}
                          data-testid={`mask-box-${mask.id}`}
                        />
                      );
                    })}
                </div>
              </div>
            </div>

            {/* 忘却曲線 3段階自己評価フッター */}
            <div className={styles.ratingFooter}>
              <div className={styles.ratingHint} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <span>赤いふせんをタップして答え合わせしたら、おぼえ具合をえらぼう！</span>
                {currentIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      setCurrentIndex(i => Math.max(0, i - 1));
                      setRevealedIds(new Set());
                      setShowGuide(false);
                      setZoomScale(1);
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
              <div className={styles.ratingButtons}>
                <button
                  type="button"
                  className={`${styles.ratingBtn} ${styles.ratingAgain}`}
                  onClick={() => handleRate('again')}
                  data-testid="rate-again-btn"
                >
                  <span className={styles.ratingMain}>🔁 まだあやしい</span>
                </button>
                <button
                  type="button"
                  className={`${styles.ratingBtn} ${styles.ratingHard}`}
                  onClick={() => handleRate('hard')}
                  data-testid="rate-hard-btn"
                >
                  <span className={styles.ratingMain}>🤔 少し迷った</span>
                </button>
                <button
                  type="button"
                  className={`${styles.ratingBtn} ${styles.ratingGood}`}
                  onClick={() => handleRate('good')}
                  data-testid="rate-good-btn"
                >
                  <span className={styles.ratingMain}>✨ バッチリ！</span>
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
                : '🌱 いいチャレンジ！あやしかったカードは10分後にもう一度復習しよう！'}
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
