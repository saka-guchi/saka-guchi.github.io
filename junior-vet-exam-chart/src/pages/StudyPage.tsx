import { APP_TERMS } from '../constants/terms';
import { PauseConfirmModal } from '../components/PauseConfirmModal';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/appStore';
import { QuestionPromptView, AnswerAreaView, ActionState } from '../components/formats/QuestionRenderer';
import { getQuestionSource, getQuestionSectionAndQuestionSource } from '../utils/source-helper';
import { sound } from '../utils/sound-effects';
import { addQuestionReport } from '../utils/question-reports';
import { ScratchPadCanvas, type Stroke } from '../components/ScratchPadCanvas';
import { OriginalScanModal } from '../components/OriginalScanModal';
import { resolveQuestionScanMeta } from '../utils/exam-scan-helper';
import styles from './StudyPage.module.css';

function getSubjectJaWithIcon(subject?: string): string {
  switch (subject) {
    case 'rika':
      return '🧪 理科';
    case 'sansu':
      return '📐 算数';
    case 'shakai':
      return '🗾 社会';
    case 'kokugo':
      return '📖 国語';
    default:
      return '総合';
  }
}

export const StudyPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    settings,
    currentSessionQuestions,
    currentSessionReasons,
    currentIndex,
    recallPhase,
    hintLevel,
    currentAnswered,
    currentUserAnswer,
    currentIsCorrect,
    currentFocusSkillId,
    revealChoices,
    showHint,
    recordAnswer,
    skipCurrentQuestion,
    nextQuestion,
    resetSession,
  } = useAppStore();

  const currentQ = currentSessionQuestions[currentIndex];
  const onSubmitActionRef = useRef<(() => void) | null>(null);
  const questionShownAtRef = useRef<number>(Date.now());
  const choicesShownAtRef = useRef<number | null>(null);
  const [actionState, setActionState] = useState<ActionState | null>(null);
  const [diagramSelectedRegion, setDiagramSelectedRegion] = useState<string | null>(null);

  // 手書き計算スペースの開閉状態（算数・理科は初期展開、社会・国語は初期折りたたみ）
  const [isScratchPadOpen, setIsScratchPadOpen] = useState(() => {
    return currentQ?.subject === 'sansu' || currentQ?.subject === 'rika';
  });
  // 問題IDごとに手書き筆算ストロークを保持（閉じて再オープンしても消えない）
  const scratchStrokesByQRef = useRef<Record<string, Stroke[]>>({});

  // 原本スキャン確認モーダル状態
  const [showScanModal, setShowScanModal] = useState(false);
  const [scanModalType, setScanModalType] = useState<'mondai' | 'kaito'>('mondai');

  // 原本スキャンメタデータの取得（過去問・特訓カリキュラム問題ともに原本を解決）
  const scanMeta = resolveQuestionScanMeta(currentQ);

  // 選択肢形式（Delayed Choice / Multiple Choice / Why Choice）のみ Recall First のカウントダウンを表示
  // next_step は算数のステップ解法のためカウントダウンなしで即座に手順選択を開始
  const isChoiceQuestion =
    currentQ?.format === 'delayed_choice' ||
    currentQ?.format === 'multiple_choice' ||
    currentQ?.format === 'why_choice';

  const delaySetting = settings.recallDelaySeconds;
  const isDelayDisabled = delaySetting === 0;

  const isRecallCountdownActive =
    !!currentQ &&
    isChoiceQuestion &&
    recallPhase &&
    !currentAnswered &&
    !isDelayDisabled;

  // カウントダウンタイマー
  const defaultWait = typeof delaySetting === 'number' && delaySetting > 0 ? delaySetting : 6;
  const [countdown, setCountdown] = useState(defaultWait);
  const [isPaused, setIsPaused] = useState(false);

  // おうちの人（保護者カルテ）への問題チェック依頼モーダル状態
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('answer_error');
  const [reportComment, setReportComment] = useState('');
  const [reportSuccess, setReportSuccess] = useState(false);

  const prevSubjectRef = useRef<string | null>(null);
  useEffect(() => {
    if (!currentQ) return;
    questionShownAtRef.current = Date.now();
    choicesShownAtRef.current = null;
    setCountdown(defaultWait);
    setDiagramSelectedRegion(null);
    setIsPaused(false);
    setShowReportModal(false);
    setShowScanModal(false);
    setReportSuccess(false);
    setReportComment('');
    // 教科が切り替わった時だけ手書きエリアを推奨オープン（同一教科内で手動クローズした意図は維持）
    if (prevSubjectRef.current !== currentQ.subject) {
      prevSubjectRef.current = currentQ.subject;
      if (currentQ.subject === 'sansu' || currentQ.subject === 'rika') {
        setIsScratchPadOpen(true);
      }
    }
  }, [currentQ?.id, defaultWait]);

  const handleSendReport = () => {
    sound.playPop();
    const reasonLabels: Record<string, string> = {
      answer_error: '🎯 正解・解答がちがう気がする',
      question_error: '✏️ 問題文や図がおかしい',
      typo_error: '📝 誤字・脱字や漢字のミスがある',
      explanation_error: '💡 解説やヒントがわかりにくい',
      other: '❓ その他',
    };

    if (currentQ) {
      addQuestionReport({
        questionId: currentQ.id,
        prompt: currentQ.prompt,
        subject: currentQ.subject,
        category: currentQ.category,
        skillTitle: currentQ.skillTitle,
        skillId: currentQ.skillId,
        reason: reportReason,
        reasonLabel: reasonLabels[reportReason] || '❓ その他',
        comment: reportComment.trim() || undefined,
      });
    }

    const wasUnanswered = !currentAnswered;
    setReportSuccess(true);
    setTimeout(() => {
      setShowReportModal(false);
      setReportSuccess(false);
      setReportComment('');
      // 未回答時に相談した場合は問題をスキップ（正誤判定から除外）して次へ進む
      if (wasUnanswered) {
        const hasMore = skipCurrentQuestion();
        if (!hasMore) {
          try {
            localStorage.removeItem('jvet:daily-session-paused');
          } catch {
            // ignore
          }
          navigate('/result');
        }
      }
    }, 1400);
  };

  useEffect(() => {
    if (!isRecallCountdownActive || isPaused) return;
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          revealChoices();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecallCountdownActive, isPaused, revealChoices]);

  // 選択肢が表示された時刻を記録（自力想起判定用）
  useEffect(() => {
    if (isChoiceQuestion && !isRecallCountdownActive && !currentAnswered && choicesShownAtRef.current === null) {
      choicesShownAtRef.current = Date.now();
    }
  }, [isChoiceQuestion, isRecallCountdownActive, currentAnswered]);

  if (!currentQ) {
    return (
      <div className={styles.emptyContainer}>
        <p>学習セッションがありません。</p>
        <button className={styles.mainBtn} onClick={() => navigate('/')}>ホームに戻る</button>
      </div>
    );
  }

  const handleAnswerSubmit = (answer: any, isCorrect: boolean) => {
    const now = Date.now();
    const elapsedMs = Math.max(1000, Math.min(600000, now - questionShownAtRef.current));
    let isDirectRecall = false;
    if (isCorrect && hintLevel === 0) {
      if (isChoiceQuestion) {
        // 選択式: 思い出しフェーズ後にヒントなしで選択肢表示から6秒以内に即答できた場合は自力想起とみなす
        const sinceChoicesMs = choicesShownAtRef.current !== null ? now - choicesShownAtRef.current : elapsedMs;
        isDirectRecall = sinceChoicesMs <= 6000;
      } else {
        // 非選択式（一問一答・並べ替え・図表タップ・自己採点等）: ヒントなしで正解なら自力想起
        isDirectRecall = true;
      }
    }
    recordAnswer(answer, isCorrect, isDirectRecall, {
      responseTimeMs: elapsedMs,
      choicesRevealed: isChoiceQuestion ? !recallPhase : false,
    });
  };

  const handleNext = () => {
    const hasMore = nextQuestion();
    if (!hasMore) {
      try {
        localStorage.removeItem('jvet:daily-session-paused');
      } catch {
        // ignore
      }
      navigate('/result');
    }
  };

  const isCaseStudyFocus = Boolean(currentFocusSkillId);
  const modeBadgeText = isCaseStudyFocus
    ? APP_TERMS.CASE_STUDY_WITH_ICON
    : APP_TERMS.DAILY_CONSULTATION_WITH_ICON;
  const totalQuestions = currentSessionQuestions.length;
  const progressPercent = Math.round(((currentIndex + 1) / totalQuestions) * 100);

  return (
    <div className={styles.pageLayout} data-testid="study-page">
      {/* ヘッダー */}
      <header className={styles.header} data-testid="study-header">
        <div className={styles.headerLeft}>
          <button
            type="button"
            className={styles.backBtn}
            onClick={() => {
              sound.playPop();
              setIsPaused(true);
            }}
            aria-label="戻る・中断"
            data-testid="study-back-btn"
          >
            ← 戻る
          </button>
          <span
            className={isCaseStudyFocus ? styles.modeBadgeCaseStudy : styles.modeBadge}
            data-testid="study-mode-badge"
          >
            {modeBadgeText}
          </span>
          <span className={styles.subjectBadge}>
            出題教科：{getSubjectJaWithIcon(currentQ.subject)}
          </span>
          <h1 className={styles.headerTitle} title={currentQ.category || currentQ.skillTitle}>
            {currentQ.category || currentQ.skillTitle}
          </h1>
        </div>

        <div className={styles.headerRight}>
          <div className={styles.progressContainer}>
            <span className={styles.progressLabel} data-testid="study-progress-counter">
              問 {currentIndex + 1} / {totalQuestions}
            </span>
            <div className={styles.progressBarBg}>
              <div className={styles.progressBarFill} style={{ width: `${progressPercent}%` }} />
            </div>
          </div>
        </div>
      </header>

      {/* メイン学習エリア */}
      <main className={styles.mainArea}>
        {/* 左: 問題エリア（第22章仕様: 問題文と図） */}
        <section className={styles.questionArea} data-testid="question-area">
          {scanMeta && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={styles.subBtn}
                style={{
                  height: '32px',
                  minWidth: 'auto',
                  padding: '0 12px',
                  fontSize: '12px',
                  fontWeight: 700,
                  gap: '4px',
                }}
                onClick={() => {
                  sound.playPop();
                  setScanModalType('mondai');
                  setShowScanModal(true);
                }}
                data-testid="study-open-problem-scan-btn"
              >
                <span>📸 問題用紙の原本を見る</span>
              </button>
              {currentAnswered && (
                <button
                  type="button"
                  className={styles.subBtn}
                  style={{
                    height: '32px',
                    minWidth: 'auto',
                    padding: '0 12px',
                    fontSize: '12px',
                    fontWeight: 700,
                    gap: '4px',
                    color: 'var(--success, #16a34a)',
                    borderColor: 'var(--success, #16a34a)',
                  }}
                  onClick={() => {
                    sound.playPop();
                    setScanModalType('kaito');
                    setShowScanModal(true);
                  }}
                  data-testid="study-open-answer-scan-header-btn"
                  title={`${scanMeta.year}年度 ${getSubjectJaWithIcon(scanMeta.subject)} の模範解答原本スキャンを表示`}
                >
                  <span>✅ 模範解答原本を見る</span>
                </button>
              )}
            </div>
          )}

          {currentQ && currentSessionReasons[currentQ.id] && currentSessionReasons[currentQ.id] !== 'new_balanced' && (
            <div style={{ marginBottom: '10px' }} data-testid="study-reason-badge">
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 12px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 700,
                  background:
                    currentSessionReasons[currentQ.id] === 'exam_revenge'
                      ? '#fef3c7'
                      : currentSessionReasons[currentQ.id] === 'review_due'
                        ? '#ecfdf5'
                        : '#fff7ed',
                  color:
                    currentSessionReasons[currentQ.id] === 'exam_revenge'
                      ? '#b45309'
                      : currentSessionReasons[currentQ.id] === 'review_due'
                        ? '#047857'
                        : '#c2410c',
                  border: '1px solid currentColor',
                }}
              >
                {currentSessionReasons[currentQ.id] === 'exam_revenge'
                  ? '🏆 過去問リベンジ！'
                  : currentSessionReasons[currentQ.id] === 'review_due'
                    ? '🔁 復習チャンス！'
                    : '🔥 もういちどチャレンジ！'}
              </span>
            </div>
          )}

          <QuestionPromptView
            key={`prompt-${currentQ.id}`}
            question={currentQ}
            selectedRegion={diagramSelectedRegion}
            onRegionSelect={setDiagramSelectedRegion}
            answered={currentAnswered}
          />

          {/* 手書きメモ・筆算エリア */}
          <div style={{ marginTop: '16px' }} data-testid="scratch-pad-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <button
                type="button"
                onClick={() => setIsScratchPadOpen(prev => !prev)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '13px',
                  fontWeight: 700,
                  color: 'var(--primary)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 0',
                }}
                data-testid="toggle-scratch-pad-btn"
              >
                <span>{isScratchPadOpen ? '▼ 手書きメモを閉じる' : '▶ ✏️ 手書きメモを開く'}</span>
              </button>
            </div>
            {isScratchPadOpen && (
              <ScratchPadCanvas
                key={`scratch-${currentQ.id}`}
                initialHeight={200}
                initialStrokes={scratchStrokesByQRef.current[currentQ.id]}
                onStrokesChange={strokes => {
                  scratchStrokesByQRef.current[currentQ.id] = strokes;
                }}
              />
            )}
          </div>
        </section>

        {/* 右: 回答エリア（第22章仕様: 選択肢・並べ替えカード・キーパッド・解説） */}
        <section className={styles.answerArea} data-testid="answer-area">
          {isRecallCountdownActive ? (
            /* 1. 思い出すフェーズ (Recall First: 選択式問題のみ) */
            <div className={styles.recallPanel} data-testid="recall-panel">
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'var(--primary-weak)',
                  color: 'var(--primary)',
                  padding: '4px 12px',
                  borderRadius: 'var(--radius-pill)',
                  fontSize: '13px',
                  fontWeight: 700,
                  marginBottom: '4px',
                }}
              >
                📋 4択の選択問題
              </div>
              <div className={styles.recallPrompt}>まず頭の中で考えよう</div>
              <div className={styles.meterCircle} data-testid="recall-timer">
                {countdown}
              </div>
              <p className={styles.recallSubtext} style={{ textAlign: 'center', lineHeight: '1.6' }}>
                あと <strong>{countdown} 秒</strong> で選択肢が表示されます。<br />
                <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
                  待たずにすぐ解きたい場合は、下のボタンを押してください。
                </span>
              </p>

              {hintLevel < 2 && (
                <button
                  className={styles.hintBtn}
                  onClick={showHint}
                  data-testid="show-hint-btn"
                >
                  💡 ヒントを見る ({hintLevel}/2)
                </button>
              )}

              {hintLevel > 0 && (
                <div className={styles.hintBox} data-testid="hint-box">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {currentQ.hints.slice(0, hintLevel).map((h, i) => (
                      <div key={i} style={{ fontSize: '13px', lineHeight: '1.5' }}>
                        <span className={styles.hintLevelText}>💡 ヒント {h.level || i + 1}: </span>
                        <span>{h.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* 回答エリア本体：回答前も回答後も常に表示！ */
            <div className={styles.activeAnswerPanel}>
              {currentAnswered ? (
                /* 1. 回答後の結果ヘッダー（✓ 正解！ / ✕ 不正解） */
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    marginBottom: '16px',
                  }}
                >
                  <div
                    className={`${styles.resultBanner} ${currentIsCorrect ? styles.correctBanner : styles.wrongBanner}`}
                    data-testid="result-banner"
                    style={{ margin: 0, width: '100%' }}
                  >
                    <span className={styles.resultIcon}>{currentIsCorrect ? '✓' : '✕'}</span>
                    <span className={styles.resultText}>{currentIsCorrect ? '正解！' : '不正解'}</span>
                  </div>
                </div>
              ) : (
                /* 回答前の形式見出し＆ヒント */
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '12px',
                    gap: '8px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '16px',
                      fontWeight: 700,
                      color: 'var(--text)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      minWidth: 0,
                    }}
                  >
                    {(() => {
                      switch (currentQ.format) {
                        case 'recall_card':
                          return '答えを自己判定しよう（選択肢なし）';
                        case 'ordering':
                          return '正しい順に並べ替えよう';
                        case 'numeric_answer':
                          return '数字を入力しよう';
                        case 'matching':
                          return 'ペアを結びつけよう';
                        case 'diagram_touch':
                          return '図をタップしよう';
                        case 'self_check':
                          return '紙で解いた後の自己採点';
                        default:
                          return '選択肢から選ぼう';
                      }
                    })()}
                  </span>
                  {hintLevel < 2 && (
                    <button
                      className={styles.miniHintBtn}
                      onClick={showHint}
                      data-testid="show-hint-btn"
                    >
                      💡 ヒント ({hintLevel}/2)
                    </button>
                  )}
                </div>
              )}

              {/* 回答前のみ上部に黄色いヒント枠を表示（回答後は下の振り返りエリアに集約して重複を排除） */}
              {!currentAnswered && hintLevel > 0 && (
                <div className={styles.hintBox} style={{ marginBottom: '14px' }} data-testid="hint-box">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {currentQ.hints.slice(0, hintLevel).map((h, i) => (
                      <div key={i} style={{ fontSize: '13px', lineHeight: '1.5' }}>
                        <span className={styles.hintLevelText}>💡 ヒント {h.level || i + 1}: </span>
                        <span>{h.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 2. 選択肢・入力・並べ替えコンポーネント（回答後も結果マーク付きで表示を維持） */}
              <AnswerAreaView
                key={`answer-${currentQ.id}`}
                question={currentQ}
                onAnswer={handleAnswerSubmit}
                answered={currentAnswered}
                userAnswer={currentUserAnswer}
                onSubmitActionRef={onSubmitActionRef}
                onActionStateChange={setActionState}
                selectedRegion={diagramSelectedRegion}
                onRegionSelect={setDiagramSelectedRegion}
                hasScanAnswer={Boolean(scanMeta)}
                onOpenScanAnswer={() => {
                  sound.playPop();
                  setScanModalType('kaito');
                  setShowScanModal(true);
                }}
              />

              {/* 2.5 回答前の相談ボタン（不正な問題・不明瞭な問題時にスキップして相談可能） */}
              {!currentAnswered && (
                <div style={{ marginTop: '16px', textAlign: 'center' }}>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      setShowReportModal(true);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 18px',
                      background: 'var(--surface)',
                      border: '1.5px solid var(--border)',
                      borderRadius: 'var(--radius-pill)',
                      fontSize: '13px',
                      fontWeight: 700,
                      color: 'var(--primary)',
                      cursor: 'pointer',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                    }}
                    data-testid="open-question-report-btn"
                  >
                    <span>🩺</span>
                    <span>もんだいや答えをおうちの人に相談する（スキップ）</span>
                    <span style={{ fontSize: '11px', color: 'var(--primary)' }}>❯</span>
                  </button>
                </div>
              )}

              {/* 3. 回答後は選択肢のすぐ下に解説パネルを展開 */}
              {currentAnswered && (
                <div className={styles.explanationPanel} data-testid="explanation-panel" style={{ marginTop: '20px' }}>
                  <div className={styles.explCard}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                      data-testid="study-source-credit"
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--text-subtle)' }}>
                        <span>🏫</span>
                        <span>問題の出典：<strong>{getQuestionSectionAndQuestionSource(currentQ)}</strong></span>
                      </div>

                      {scanMeta && (
                        <button
                          type="button"
                          className={styles.subBtn}
                          style={{
                            height: '32px',
                            minWidth: 'auto',
                            padding: '0 12px',
                            fontSize: '12px',
                            fontWeight: 700,
                            gap: '4px',
                            color: 'var(--success, #16a34a)',
                            borderColor: 'var(--success, #16a34a)',
                            background: 'var(--surface)',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                          }}
                          onClick={() => {
                            sound.playPop();
                            setScanModalType('kaito');
                            setShowScanModal(true);
                          }}
                          data-testid="study-open-answer-scan-btn"
                          title={`${scanMeta.year}年度 ${getSubjectJaWithIcon(scanMeta.subject)} の模範解答原本スキャンを表示`}
                        >
                          <span>✅ 模範解答原本を見る</span>
                        </button>
                      )}
                    </div>

                    {/* 回答直後の解説（過去問自動生成の定型文を除き、具体的な解説がある場合のみ表示） */}
                    {currentQ.explanation &&
                      !currentQ.id.startsWith('past-exam-') &&
                      !currentQ.explanation.reasoning?.includes('過去問の実戦類題を繰り返し解いて') &&
                      (currentQ.explanation.keyTakeaway || currentQ.explanation.reasoning) && (
                      <div className={styles.explSection} data-testid="study-explanation-section">
                        <div className={styles.explLabel}>💡 解説ポイント</div>
                        <div
                          style={{
                            marginTop: '6px',
                            background: 'var(--surface-subtle)',
                            padding: '10px 12px',
                            borderRadius: '8px',
                            borderLeft: '3px solid var(--success-text, #065f46)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '4px',
                            fontSize: '13px',
                            lineHeight: '1.6',
                          }}
                        >
                          {currentQ.explanation.keyTakeaway && (
                            <div style={{ fontWeight: 700, color: 'var(--text)' }}>
                              {currentQ.explanation.keyTakeaway}
                            </div>
                          )}
                          {currentQ.explanation.reasoning &&
                            currentQ.explanation.reasoning !== currentQ.explanation.keyTakeaway && (
                              <div style={{ color: 'var(--text-subtle)' }}>
                                {currentQ.explanation.reasoning}
                              </div>
                            )}
                        </div>
                      </div>
                    )}

                    {/* 回答後のヒント振り返りセクション（表記を「ヒントの振り返り」に統一） */}
                    {currentQ.hints && currentQ.hints.length > 0 && (
                      <div className={styles.explSection} data-testid="reviewed-hints-section">
                        <div className={styles.explLabel}>ヒントの振り返り</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                          {currentQ.hints.map((h, i) => (
                            <div
                              key={i}
                              style={{
                                fontSize: '13px',
                                lineHeight: '1.5',
                                background: 'var(--surface-subtle)',
                                padding: '8px 12px',
                                borderRadius: '8px',
                                borderLeft: '3px solid var(--primary)',
                              }}
                            >
                              <span style={{ fontWeight: 700, color: 'var(--primary)', marginRight: '6px' }}>
                                💡 ヒント {h.level || i + 1}:
                              </span>
                              {h.text}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div style={{ marginTop: '12px', textAlign: 'center' }}>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setShowReportModal(true);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 18px',
                        background: 'var(--surface)',
                        border: '1.5px solid var(--border)',
                        borderRadius: 'var(--radius-pill)',
                        fontSize: '13px',
                        fontWeight: 700,
                        color: 'var(--primary)',
                        cursor: 'pointer',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                      }}
                      data-testid="open-question-report-btn"
                    >
                      <span>🩺</span>
                      <span>もんだいや答えをおうちの人に相談する</span>
                      <span style={{ fontSize: '11px', color: 'var(--primary)' }}>❯</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {/* 下部の操作エリア */}
      <footer className={styles.bottomBar} data-testid="bottom-control-bar">
        {isRecallCountdownActive ? (
          <div style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
            <button
              className={styles.mainBtn}
              onClick={revealChoices}
              data-testid="reveal-choices-btn"
              style={{ minWidth: '260px' }}
            >
              今すぐ選択肢を見る ❯
            </button>
          </div>
        ) : currentAnswered ? (
          <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {!currentIsCorrect ? (
              <span style={{ fontSize: '12px', color: 'var(--text-subtle)', fontWeight: 700 }}>
                🔁 この問題は忘却曲線がベストなタイミングでまた復習に出してくれるよ
              </span>
            ) : (
              <span />
            )}
            <button
              className={styles.mainBtn}
              onClick={handleNext}
              data-testid="next-question-btn"
            >
              次へ →
            </button>
          </div>
        ) : actionState ? (
          <div style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
            <button
              className={styles.mainBtn}
              onClick={() => {
                if (actionState?.ready && actionState.onAction) {
                  actionState.onAction();
                } else if (onSubmitActionRef.current) {
                  onSubmitActionRef.current();
                }
              }}
              style={{
                background: actionState?.ready ? 'var(--primary)' : 'var(--border)',
                color: actionState?.ready ? 'white' : 'var(--text-subtle)',
                minWidth: '260px',
              }}
              disabled={!actionState?.ready}
              data-testid={
                currentQ?.format === 'ordering'
                  ? 'order-submit-btn'
                  : currentQ?.format === 'recall_card'
                  ? 'recall-reveal-btn'
                  : currentQ?.format === 'matching'
                  ? 'matching-submit-btn'
                  : currentQ?.format === 'numeric_answer'
                  ? 'numeric-submit-btn'
                  : currentQ?.format === 'diagram_touch'
                  ? 'diagram-submit-btn'
                  : currentQ?.format === 'self_check'
                  ? 'self-check-reveal-btn'
                  : 'study-submit-action-btn'
              }
            >
              {actionState.label}
            </button>
          </div>
        ) : null}
      </footer>

      {/* 一時停止・中断確認モーダル */}
      <PauseConfirmModal
        isOpen={isPaused}
        onResume={() => setIsPaused(false)}
        onSaveAndQuit={() => {
          if (!currentFocusSkillId) {
            try {
              localStorage.setItem('jvet:daily-session-paused', '1');
            } catch {
              // ignore
            }
          }
          setIsPaused(false);
          navigate('/');
        }}
        onResetAndQuit={() => {
          try {
            localStorage.removeItem('jvet:daily-session-paused');
          } catch {
            // ignore
          }
          resetSession();
          setIsPaused(false);
          navigate('/');
        }}
      />

      {/* おうちの人（保護者カルテ）への問題チェック依頼モーダル */}
      {showReportModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.6)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
            padding: '20px',
            boxSizing: 'border-box',
          }}
          onClick={() => setShowReportModal(false)}
          data-testid="question-report-modal"
        >
          <div
            style={{
              background: 'var(--surface)',
              borderRadius: '20px',
              maxWidth: '460px',
              width: '100%',
              padding: '28px 24px',
              boxShadow: 'var(--shadow-card)',
              border: '1px solid var(--border)',
              position: 'relative',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxSizing: 'border-box',
            }}
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setShowReportModal(false)}
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                background: 'none',
                border: 'none',
                fontSize: '20px',
                cursor: 'pointer',
                color: 'var(--text-subtle)',
                padding: '4px 8px',
              }}
              aria-label="閉じる"
            >
              ✕
            </button>

            {reportSuccess ? (
              <div style={{ textAlign: 'center', padding: '20px 0' }} data-testid="report-success-message">
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>🐾</div>
                <h3 style={{ font: 'var(--font-heading)', color: 'var(--success)', margin: '0 0 8px' }}>
                  指導医ログに届けました！
                </h3>
                <p style={{ font: 'var(--font-body)', color: 'var(--text-subtle)', margin: 0, lineHeight: '1.6' }}>
                  {!currentAnswered
                    ? '問題をスキップして次へ進むよ。あとで指導医の先生と一緒にチェックしよう！'
                    : '指導医の先生が確認できるようにメモを残したよ。あとで一緒にチェックしよう！引き続きがんばろう🐾'}
                </p>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <span style={{ fontSize: '28px' }}>🩺</span>
                  <h3 style={{ font: 'var(--font-heading)', margin: 0, color: 'var(--text)' }}>
                    指導医に相談・チェック依頼
                  </h3>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-subtle)', margin: '0 0 16px', lineHeight: '1.5' }}>
                  {!currentAnswered
                    ? '問題や答え、図におかしいところがあれば教えてね。送信するとこの問題をスキップ（正解・不正解から除外）して次に進みます。'
                    : '問題や答え、図におかしいところがあれば教えてね。トップページの「指導医ログ」にメモが届きます。'}
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
                  {[
                    { id: 'answer_error', label: '🎯 正解・解答がちがう気がする' },
                    { id: 'question_error', label: '✏️ 問題文や図がおかしい' },
                    { id: 'typo_error', label: '📝 誤字・脱字や漢字のミスがある' },
                    { id: 'explanation_error', label: '💡 解説やヒントがわかりにくい' },
                    { id: 'other', label: '❓ その他' },
                  ].map(item => (
                    <label
                      key={item.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: reportReason === item.id ? 'var(--primary-weak)' : 'var(--surface-subtle)',
                        border: reportReason === item.id ? '2px solid var(--primary)' : '1px solid var(--border)',
                        cursor: 'pointer',
                        fontSize: '13px',
                        fontWeight: reportReason === item.id ? 700 : 500,
                        color: 'var(--text)',
                      }}
                    >
                      <input
                        id={`report-reason-${item.id}`}
                        type="radio"
                        name="reportReason"
                        value={item.id}
                        checked={reportReason === item.id}
                        onChange={() => setReportReason(item.id)}
                        style={{ accentColor: 'var(--primary)' }}
                        data-testid={`report-reason-${item.id}`}
                      />
                      {item.label}
                    </label>
                  ))}
                </div>

                <div style={{ marginBottom: '18px' }}>
                  <label htmlFor="report-comment-textarea" style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-subtle)', marginBottom: '6px', display: 'block' }}>
                    くわしいメモ（任意）:
                  </label>
                  <textarea
                    id="report-comment-textarea"
                    name="reportComment"
                    value={reportComment}
                    onChange={e => setReportComment(e.target.value)}
                    placeholder="例: 答えはアじゃなくてイだと思う、など"
                    rows={3}
                    style={{
                      width: '100%',
                      padding: '10px',
                      borderRadius: '8px',
                      border: '1px solid var(--border)',
                      background: 'var(--surface)',
                      color: 'var(--text)',
                      fontSize: '13px',
                      resize: 'none',
                      boxSizing: 'border-box',
                    }}
                    data-testid="report-comment-input"
                  />
                </div>

                <div style={{ display: 'flex', gap: '10px', width: '100%', boxSizing: 'border-box' }}>
                  <button
                    type="button"
                    className={styles.subBtn}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      width: 'auto',
                      height: '46px',
                      padding: '0 12px',
                      fontSize: '14px',
                      justifyContent: 'center',
                      boxSizing: 'border-box',
                    }}
                    onClick={() => setShowReportModal(false)}
                  >
                    もどる
                  </button>
                  <button
                    type="button"
                    className={styles.mainBtn}
                    style={{
                      flex: 1.5,
                      minWidth: 0,
                      width: 'auto',
                      height: '46px',
                      padding: '0 12px',
                      fontSize: '14px',
                      justifyContent: 'center',
                      boxSizing: 'border-box',
                    }}
                    onClick={handleSendReport}
                    data-testid="send-report-btn"
                  >
                    {!currentAnswered ? '指導医ログに送ってスキップ 📨' : '指導医ログに送る 📨'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 原本スキャン確認モーダル */}
      {scanMeta && (
        <OriginalScanModal
          isOpen={showScanModal}
          onClose={() => setShowScanModal(false)}
          year={scanMeta.year}
          subject={scanMeta.subject}
          initialType={scanModalType}
          initialPage={scanModalType === 'kaito' ? 1 : (scanMeta.pageNumber || 1)}
          allowSwitchType={currentAnswered}
        />
      )}
    </div>
  );
};
