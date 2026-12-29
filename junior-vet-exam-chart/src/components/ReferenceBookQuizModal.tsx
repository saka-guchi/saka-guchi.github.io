import { PauseConfirmModal } from './PauseConfirmModal';
import { recordDailyStudyCompleted } from '../utils/progress-analytics';
import React, { useState, useMemo, useEffect } from 'react';
import styles from './ReferenceBookQuizModal.module.css';
import { REFERENCE_BOOKS, HISTORY_80_FIGURES, HistoryFigureData } from '../data/extra-history-80';
import { getRefBookProgress, saveRefBookAnswer, recordRefBookSessionClear } from '../utils/reference-book-store';
import { recordRefBookQuestionStat } from '../utils/question-stats-store';
import { sound } from '../utils/sound-effects';
import { awardSessionPoints } from '../utils/points-manager';
import { useBodyScrollLock } from '../utils/use-body-scroll-lock';

interface Props {
  bookId: string;
  sessionSize?: number;
  onClose: () => void;
  onUpdate?: () => void;
}

export const ReferenceBookQuizModal: React.FC<Props> = ({ bookId, sessionSize = 10, onClose, onUpdate }) => {
  useBodyScrollLock();
  const bookInfo = useMemo(() => {
    return REFERENCE_BOOKS.find(b => b.id === bookId) || REFERENCE_BOOKS[0];
  }, [bookId]);

  const [sessionKey, setSessionKey] = useState(0);
  const pausedStorageKey = `jvet:refbook-paused:${bookId}`;
  const [initialPaused] = useState<{
    currentIndex: number;
    selectedAnswer: string | null;
    isAnswered: boolean;
    correctCount: number;
    showKeywordHint: boolean;
    sessionQuestions: HistoryFigureData[];
    wrongRecords?: Array<{ figure: HistoryFigureData; userAnswer: string }>;
  } | null>(() => {
    try {
      const raw = localStorage.getItem(pausedStorageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.sessionQuestions) && parsed.sessionQuestions.length > 0) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  });

  // セッション用に10問を未習得・苦手優先で抽出し、各問題の選択肢（ア〜エ）も確実にランダムシャッフル
  const sessionQuestions = useMemo(() => {
    if (sessionKey === 0 && initialPaused?.sessionQuestions) {
      return initialPaused.sessionQuestions;
    }
    const shuffle = <T,>(arr: T[]): T[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const currentProgress = getRefBookProgress(bookId);
    const masteredSet = new Set(currentProgress.masteredIds || []);
    const prepareFig = (fig: HistoryFigureData): HistoryFigureData => ({
      ...fig,
      question: {
        ...fig.question,
        choices: shuffle(fig.question.choices),
      },
    });

    const targetCount = Math.max(1, sessionSize || 10);
    const unmasteredLimit = Math.max(1, Math.round(targetCount * 0.8));
    const unmastered = shuffle(HISTORY_80_FIGURES.filter(fig => !masteredSet.has(fig.id)));
    const mastered = shuffle(HISTORY_80_FIGURES.filter(fig => masteredSet.has(fig.id)));
    // 未習得を約8割優先し、復習として習得済みも混ぜて指定問題数を構成
    const selected = [
      ...unmastered.slice(0, unmasteredLimit),
      ...mastered.slice(0, Math.max(targetCount - Math.min(unmastered.length, unmasteredLimit), 0)),
    ];
    if (selected.length < targetCount) {
      const used = new Set(selected.map(f => f.id));
      for (const fig of [...unmastered, ...mastered]) {
        if (!used.has(fig.id) && selected.length < targetCount) {
          selected.push(fig);
          used.add(fig.id);
        }
      }
    }
    return shuffle(selected.slice(0, targetCount)).map(prepareFig);
  }, [bookId, sessionSize, sessionKey, initialPaused]);

  const [currentIndex, setCurrentIndex] = useState(initialPaused?.currentIndex ?? 0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(initialPaused?.selectedAnswer ?? null);
  const [isAnswered, setIsAnswered] = useState(initialPaused?.isAnswered ?? false);
  const [correctCount, setCorrectCount] = useState(initialPaused?.correctCount ?? 0);
  const [wrongRecords, setWrongRecords] = useState<
    Array<{ figure: HistoryFigureData; userAnswer: string }>
  >(initialPaused?.wrongRecords ?? []);
  const [isFinished, setIsFinished] = useState(false);
  const [showKeywordHint, setShowKeywordHint] = useState(initialPaused?.showKeywordHint ?? false);
  const [isPaused, setIsPaused] = useState(false);

  const currentFigure: HistoryFigureData = sessionQuestions[currentIndex];
  const progress = getRefBookProgress(bookId);

  const handleSelectChoice = (choice: string) => {
    if (isAnswered) return;
    setSelectedAnswer(choice);
    setIsAnswered(true);

    const isCorrect = choice === currentFigure.question.correctAnswer;
    if (isCorrect) {
      sound.playChime();
      setCorrectCount(c => c + 1);
    } else {
      sound.playStamp();
      setWrongRecords(prev => [...prev, { figure: currentFigure, userAnswer: choice }]);
    }

    saveRefBookAnswer(bookId, currentFigure.id, isCorrect);
    recordRefBookQuestionStat({
      bookId,
      itemId: currentFigure.id,
      subject: 'shakai',
      label: `${currentFigure.period} ${currentFigure.name}`,
      isCorrect,
      directRecall: isCorrect && !showKeywordHint,
    }).catch(() => {});
    if (onUpdate) onUpdate();
  };

  const handleNext = () => {
    sound.playPop();
    if (currentIndex + 1 < sessionQuestions.length) {
      setCurrentIndex(i => i + 1);
      setSelectedAnswer(null);
      setIsAnswered(false);
      setShowKeywordHint(false);
    } else {
      // 終了
      try {
        localStorage.removeItem(pausedStorageKey);
      } catch {
        // ignore
      }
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

  const progressPercent = Math.round(((currentIndex + (isAnswered ? 1 : 0)) / sessionQuestions.length) * 100);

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
      onClick={() => (isFinished ? onClose() : setIsPaused(true))}
      role="dialog"
      aria-modal="true"
      aria-label={bookInfo.shortTitle}
    >
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        {/* フル画面ヘッダー（左上統一戻るボタン完備・右側重複✕ボタン削除） */}
        <div className={styles.header}>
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
              data-testid="refbook-back-btn"
            >
              ← 戻る
            </button>
            <span className={styles.badge}>{bookInfo.badgeText}</span>
            <span className={styles.subjectBadge}>{bookInfo.subjectLabel}</span>
            <h3 className={styles.modalTitle}>{bookInfo.shortTitle}</h3>
          </div>
        </div>

        {!isFinished ? (
          <div className={styles.body}>
            {/* プログレスバー */}
            <div className={styles.progressContainer}>
              <div className={styles.progressLabel}>
                <span>
                  問 {currentIndex + 1} / {sessionQuestions.length}
                </span>
                <span className={styles.scoreLive}>正解数: {correctCount} 問</span>
              </div>
              <div className={styles.progressBarTrack}>
                <div
                  className={styles.progressBarFill}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* 問題カード */}
            <div className={styles.questionCard}>
              <div className={styles.questionMeta}>
                <span className={styles.periodBadge}>🏛️ {currentFigure.period}</span>
                {currentFigure.rank && (
                  <span className={styles.rankBadge}>入試でる順 #{currentFigure.rank}</span>
                )}
                <span className={styles.schoolBadge} data-testid="question-school-source">
                  🏫 {currentFigure.question.school}
                </span>
              </div>

              {/* 即答キーワード（ヒント枠） */}
              <div className={styles.keywordBox}>
                <div className={styles.keywordHeader}>
                  <span className={styles.keywordIcon}>⚡</span>
                  <span className={styles.keywordTitle}>即答キーワード</span>
                  <button
                    type="button"
                    className={styles.hintToggleBtn}
                    onClick={() => setShowKeywordHint(!showKeywordHint)}
                  >
                    {showKeywordHint ? 'かくす 👁️' : 'みる 💡'}
                  </button>
                </div>
                {showKeywordHint ? (
                  <div className={styles.keywordsList}>
                    {currentFigure.keywords.map((kw, i) => (
                      <span key={i} className={styles.keywordPill}>
                        {kw}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className={styles.keywordMasked}>ヒントをタップすると表示されるよ！</div>
                )}
              </div>

              {/* 問題文 */}
              <div className={styles.promptText}>
                {currentFigure.question.prompt}
              </div>

              {/* 選択肢ボタン */}
              <div className={styles.choicesGrid}>
                {currentFigure.question.choices.map((choice, i) => {
                  let choiceClass = styles.choiceBtn;
                  if (isAnswered) {
                    if (choice === currentFigure.question.correctAnswer) {
                      choiceClass += ` ${styles.choiceCorrect}`;
                    } else if (choice === selectedAnswer) {
                      choiceClass += ` ${styles.choiceIncorrect}`;
                    } else {
                      choiceClass += ` ${styles.choiceDimmed}`;
                    }
                  } else if (selectedAnswer === choice) {
                    choiceClass += ` ${styles.choiceSelected}`;
                  }

                  return (
                    <button
                      key={i}
                      className={choiceClass}
                      onClick={() => handleSelectChoice(choice)}
                      disabled={isAnswered}
                    >
                      <span className={styles.choiceLetter}>{['ア', 'イ', 'ウ', 'エ'][i] || '・'}</span>
                      <span className={styles.choiceText}>{choice}</span>
                    </button>
                  );
                })}
              </div>

              {/* 解答確定後のフィードバック */}
              {isAnswered && (
                <div
                  className={`${styles.feedbackCard} ${
                    selectedAnswer === currentFigure.question.correctAnswer
                      ? styles.feedbackCorrect
                      : styles.feedbackIncorrect
                  }`}
                >
                  <div className={styles.feedbackTitle}>
                    {selectedAnswer === currentFigure.question.correctAnswer ? (
                      <span>🎉 大正解！ さすが歴史マスター！</span>
                    ) : (
                      <span>😢 おしい！ 正解は【{currentFigure.question.correctAnswer}】だよ</span>
                    )}
                  </div>
                  <div className={styles.explanationText}>
                    <strong>📖 重要ポイント解説:</strong> {currentFigure.question.explanation}
                  </div>
                  <div className={styles.feedbackNextRow}>
                    <button className={styles.nextQuestionBtn} onClick={handleNext}>
                      {currentIndex + 1 < sessionQuestions.length ? 'つぎの問題へ進む ❯' : '特訓結果を見る！ 🏆'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* リザルト画面 */
          <div className={styles.resultContainer}>
            <div className={styles.resultBadge}>🎉 知識の処方箋 {sessionQuestions.length}問完了！</div>
            <h2 className={styles.resultScore}>
              {sessionQuestions.length}問中 <span className={styles.scoreHighlight}>{correctCount}</span> 問 正解！
            </h2>
            <div className={styles.resultMessage}>
              {correctCount === sessionQuestions.length
                ? '🌟 パーフェクト！歴史人物の即答力はカンペキです！'
                : correctCount >= Math.ceil(sessionQuestions.length * 0.7)
                ? '✨ すばらしい！重要人物の特徴をしっかりつかめているね！'
                : '🌱 ナイスチャレンジ！何度もくり返して即答キーワードを覚えよう！'}
            </div>

            <div className={styles.statsCard}>
              <div className={styles.statsRow}>
                <span className={styles.statsLabel}>📕 この参考書のマスター状況:</span>
                <span className={styles.statsValue}>
                  {progress.masteredIds.length} / {bookInfo.availableQuestionsCount} 人 達成
                </span>
              </div>
              <div className={styles.statsRow}>
                <span className={styles.statsLabel}>🏆 特訓クリア回数:</span>
                <span className={styles.statsValue}>{progress.clearedSessionsCount} 回</span>
              </div>
            </div>

            {/* 今回まちがえた問題の振り返りリスト */}
            {wrongRecords.length > 0 && (
              <div
                data-testid="refbook-wrong-list"
                style={{
                  width: '100%',
                  maxWidth: '640px',
                  textAlign: 'left',
                  marginBottom: '20px',
                  background: 'var(--surface-subtle, #fff1f2)',
                  border: '1.5px solid #fda4af',
                  borderRadius: '14px',
                  padding: '14px',
                }}
              >
                <div style={{ fontSize: '0.94rem', fontWeight: 900, color: '#be123c', marginBottom: '10px' }}>
                  🔁 今回まちがえた問題（{wrongRecords.length}問）を復習しよう！
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {wrongRecords.map((rec, idx) => (
                    <div
                      key={`${rec.figure.id}-${idx}`}
                      style={{
                        background: 'var(--surface, #ffffff)',
                        border: '1px solid var(--border, #e2e8f0)',
                        borderRadius: '10px',
                        padding: '10px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '5px',
                      }}
                    >
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-subtle, #64748b)' }}>
                        ⏳ {rec.figure.period}
                      </div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text, #0f172a)', lineHeight: 1.45 }}>
                        {rec.figure.question.prompt}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: '0.84rem', fontWeight: 800 }}>
                        <span style={{ color: '#dc2626' }}>あなたの答え：{rec.userAnswer}</span>
                        <span style={{ color: '#059669' }}>正解：{rec.figure.question.correctAnswer}</span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-subtle, #475569)', lineHeight: 1.45 }}>
                        📖 {rec.figure.question.explanation}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className={styles.resultActions}>
              <button
                className={styles.retryBtn}
                onClick={() => {
                  sound.playPop();
                  setSessionKey(k => k + 1);
                  setCurrentIndex(0);
                  setSelectedAnswer(null);
                  setIsAnswered(false);
                  setCorrectCount(0);
                  setWrongRecords([]);
                  setIsFinished(false);
                  setShowKeywordHint(false);
                }}
              >
                🔄 もう1回特訓する（別の{sessionQuestions.length}問）
              </button>
              <button className={styles.finishBtn} onClick={onClose}>
                🏠 ホームに戻る
              </button>
            </div>
          </div>
        )}
        {/* 一時停止・中断確認ポップアップ */}
        <PauseConfirmModal
          isOpen={isPaused}
          onResume={() => setIsPaused(false)}
          onSaveAndQuit={() => {
            try {
              localStorage.setItem(
                pausedStorageKey,
                JSON.stringify({
                  currentIndex,
                  selectedAnswer,
                  isAnswered,
                  correctCount,
                  showKeywordHint,
                  sessionQuestions,
                  wrongRecords,
                })
              );
            } catch {
              // ignore
            }
            if (onUpdate) onUpdate();
            setIsPaused(false);
            onClose();
          }}
          onResetAndQuit={() => {
            try {
              localStorage.removeItem(pausedStorageKey);
            } catch {
              // ignore
            }
            if (onUpdate) onUpdate();
            setIsPaused(false);
            onClose();
          }}
        />
      </div>
    </div>
  );
};
