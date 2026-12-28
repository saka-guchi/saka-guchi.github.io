import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore, type SessionAnswerRecord } from '../store/appStore';
import { getFormatBadge } from '../components/formats/QuestionRenderer';
import { getQuestionSource } from '../utils/source-helper';
import { db } from '../db';
import { recordDailyStudyCompleted } from '../utils/progress-analytics';
import { awardSessionPoints, getPointsSummary, type AwardPointsResult, type PointsSummary } from '../utils/points-manager';
import { PointsNotebookModal } from '../components/PointsNotebookModal';
import { fireConfetti } from '../utils/confetti';
import { sound } from '../utils/sound-effects';
import styles from './ResultPage.module.css';

// 教科ラベルのフォーマットヘルパー（小学生向け世界観の統一）
function getSubjectLabel(subject?: string): string {
  switch (subject) {
    case 'rika': return '🧪 理科';
    case 'sansu': return '📐 算数';
    case 'shakai': return '🗾 社会';
    case 'kokugo': return '📖 国語';
    default: return subject || '総合';
  }
}

// 回答値・正解値のフォーマットヘルパー
function formatAnswerDisplay(question: any, answer: any): string {
  if (answer === null || answer === undefined || answer === '') {
    return '（未回答）';
  }

  // 選択式 (delayed_choice, multiple_choice, why_choice, next_step)
  const choices = question.choices || question.data?.choices;
  if (choices && Array.isArray(choices)) {
    const choice = choices.find((c: any) => c.id === answer);
    if (choice) {
      const label = choice.label ? `${choice.label}. ` : '';
      return `${label}${choice.text}`;
    }
  }

  // 図表タップ (diagram_touch)
  if (question.format === 'diagram_touch' && question.data?.regions) {
    const region = question.data.regions.find((r: any) => r.id === answer);
    if (region) return region.name;
  }

  // 並べ替え (ordering)
  if (Array.isArray(answer) && question.data?.items) {
    const itemMap = new Map(question.data.items.map((i: any) => [i.id, i.text]));
    return answer.map((id, idx) => `${idx + 1}. ${itemMap.get(id) || id}`).join(' → ');
  }

  // 一問一答自己判定 (recall_card)
  if (question.format === 'recall_card') {
    switch (answer) {
      case 'correct': return '正解した（思い出せた）';
      case 'almost': return '惜しかった / 少し違った';
      case 'wrong': return '思い出せなかった／間違った';
      default: return String(answer);
    }
  }

  // 自己採点 (self_check)
  if (question.format === 'self_check') {
    switch (answer) {
      case 'correct': return '正解した';
      case 'method_correct_calc_miss': return '解き方は合っていたが計算ミス';
      case 'partial': return '途中まで分かった';
      case 'dont_know': return '思い出せなかった／間違った';
      default: return String(answer);
    }
  }

  // 組み合わせ (matching)
  if (typeof answer === 'object' && answer !== null && !Array.isArray(answer)) {
    const leftMap = new Map(question.data?.leftItems?.map((i: any) => [i.id, i.text]));
    const rightMap = new Map(question.data?.rightItems?.map((i: any) => [i.id, i.text]));
    return Object.entries(answer)
      .map(([l, r]) => `${leftMap.get(l) || l} 🔗 ${rightMap.get(r as string) || r}`)
      .join(' / ');
  }

  return String(answer);
}

// 間違えた問題振り返りカード
const MistakeReviewCard: React.FC<{ record: SessionAnswerRecord; index: number }> = ({ record, index }) => {
  const q = record.question;
  const badge = getFormatBadge(q.format);
  const formattedUserAnswer = formatAnswerDisplay(q, record.userAnswer);
  const formattedCorrectAnswer = formatAnswerDisplay(q, q.correctAnswer);

  const keyTakeaway = q.explanation?.keyTakeaway;
  const reasoning = q.explanation?.reasoning;
  const isReasoningDuplicate = !reasoning || reasoning === keyTakeaway;

  return (
    <div className={styles.mistakeCard} data-testid={`mistake-card-${index}`}>
      <div className={styles.mistakeCardHeader}>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 700,
            color: '#1d4ed8',
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            padding: '2px 8px',
            borderRadius: '9999px',
          }}
          data-testid="mistake-source-badge"
        >
          🏫 {getQuestionSource(q)}
        </span>
        <span className={styles.badgeSubject}>{getSubjectLabel(q.subject)}</span>
        <span className={styles.badgeSkill}>🩺 {q.skillTitle}</span>
        <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
          {badge.icon} {badge.label}
        </span>
      </div>

      <div className={styles.mistakePrompt}>{q.prompt}</div>

      <div className={styles.answerComparisonGrid}>
        <div className={styles.userAnswerBox}>
          <div className={styles.answerBoxLabel}>✕ あなたの答え</div>
          <div className={styles.answerBoxValue}>{formattedUserAnswer}</div>
        </div>
        <div className={styles.correctAnswerBox}>
          <div className={styles.answerBoxLabel}>✓ 正解</div>
          <div className={styles.answerBoxValue}>{formattedCorrectAnswer}</div>
        </div>
      </div>

      {q.explanation && (
        <div className={styles.explanationBox}>
          <div className={styles.explanationLabel}>💡 考え方・覚えること</div>
          {keyTakeaway && (
            <div style={{ fontWeight: 600, marginBottom: '4px' }}>{keyTakeaway}</div>
          )}
          {!isReasoningDuplicate && (
            <div style={{ color: 'var(--text-subtle)', lineHeight: '1.5' }}>{reasoning}</div>
          )}

          {q.hints && q.hints.length > 0 && (
            <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed var(--border)' }}>
              <span style={{ fontWeight: 700, color: 'var(--primary)', fontSize: '12px' }}>
                ヒント: {q.hints.map(h => h.text).join(' / ')}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const ResultPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    currentSessionQuestions,
    currentSessionReasons,
    correctCount,
    directRecallCount,
    sessionResults,
    currentFocusSkillId,
    promotedSkillInfo,
    startRetryMistakesSession,
    resetSession,
  } = useAppStore();
  const [pointsResult, setPointsResult] = useState<AwardPointsResult | null>(null);
  const [pointsSummary, setPointsSummary] = useState<PointsSummary | null>(null);
  const [showNotebookModal, setShowNotebookModal] = useState(false);
  const hasAwardedRef = useRef(false);

  useEffect(() => {
    if (hasAwardedRef.current) return;
    hasAwardedRef.current = true;

    // 元気のもと付与（症例スタディ or 診察トレーニング）
    const isFocus = Boolean(currentFocusSkillId || promotedSkillInfo);
    // 0問正解でも最後まで解き切った努力を認め、最低1個の参加賞を付与
    let awardAmount = correctCount > 0 ? correctCount : (currentSessionQuestions.length > 0 ? 1 : 0);
    if (promotedSkillInfo?.isMastered) {
      awardAmount += 5; // カルテ全快ボーナス！
    }
    const pResult = awardSessionPoints(awardAmount, isFocus ? 'case_study' : 'daily_exam');
    setPointsResult(pResult);
    const pSummary = getPointsSummary();
    setPointsSummary(pSummary);

    // ランクアップ時の祝賀演出
    if (pResult.isRankUp) {
      sound.playLevelUp();
      fireConfetti({ count: 40 });
    }

    // 日本時間（JST）の日付で日次セッションおよび学習記録を保存
    const todayJst = new Intl.DateTimeFormat('ja-JP', {
      timeZone: 'Asia/Tokyo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date()).replace(/\//g, '-');

    const total = currentSessionQuestions.length || 10;
    const effectiveResults = sessionResults.length > 0
      ? sessionResults.filter(r => !r.isSkipped)
      : currentSessionQuestions.map((q, idx) => ({
          question: q,
          userAnswer: null,
          isCorrect: idx < correctCount,
          directRecall: idx < directRecallCount,
        }));

    // 1. 日次セッション (dailySessions) の保存（同日に複数回学習しても上書きせず追記マージ）
    const newQuestionIds = currentSessionQuestions.map(q => q.id);
    const newSessionResults = effectiveResults.map(r => ({
      questionId: r.question.id,
      isCorrect: r.isCorrect,
      directRecall: r.directRecall,
    }));
    db.dailySessions.get(todayJst).then(existing => {
      return db.dailySessions.put({
        date: todayJst,
        completed: true,
        questionIds: existing ? [...(existing.questionIds || []), ...newQuestionIds] : newQuestionIds,
        results: existing ? [...(existing.results || []), ...newSessionResults] : newSessionResults,
      });
    }).catch(() => {});

    // 2. 解答試行履歴 (attempts) の保存（実測解答時間・ヒント回数・メタ認知判定を正確に永続化）
    if (effectiveResults.length > 0) {
      const nowMs = Date.now();
      const attemptsToAdd = effectiveResults.map((r, idx) => {
        const rec = r as SessionAnswerRecord;
        const measuredMs = typeof rec.responseTimeMs === 'number' && rec.responseTimeMs > 0
          ? rec.responseTimeMs
          : 15000;
        const responseStr =
          typeof rec.userAnswer === 'string'
            ? rec.userAnswer
            : rec.userAnswer != null
              ? JSON.stringify(rec.userAnswer)
              : 'choice';
        return {
          questionId: r.question.id,
          skillIds: r.question.skillId ? [r.question.skillId] : [],
          timestamp: nowMs - (effectiveResults.length - 1 - idx) * 1000,
          response: responseStr,
          isCorrect: r.isCorrect,
          responseTimeMs: measuredMs,
          recallDelayMs: 0,
          choicesRevealed: typeof rec.choicesRevealed === 'boolean' ? rec.choicesRevealed : !r.directRecall,
          hintCount: typeof rec.hintCount === 'number' ? rec.hintCount : 0,
          masteryBefore: 0,
          masteryAfter: 0,
        };
      });
      db.attempts.bulkAdd(attemptsToAdd).catch(() => {});
    }

    // 3. 今日の学習完了を記録し連続学習日数（ストリーク）を更新
    recordDailyStudyCompleted().catch(() => {});
  }, [correctCount, currentSessionQuestions, sessionResults, directRecallCount]);

  const skippedCount = sessionResults.filter(r => r.isSkipped).length;
  const rawTotal = currentSessionQuestions.length || 10;
  const total = Math.max(1, rawTotal - skippedCount);
  const choiceCorrectCount = Math.max(0, correctCount - directRecallCount);
  const mistakeCount = Math.max(0, total - correctCount);

  // 間違えた問題の抽出（相談・スキップした問題は除外）
  const mistakeResults = sessionResults.length > 0
    ? sessionResults.filter(r => !r.isCorrect && !r.isSkipped)
    : [];

  const handleGoHome = () => {
    resetSession();
    navigate('/');
  };

  return (
    <div className={styles.container} data-testid="result-page">
      {/* 画面共通ヘッダー（左上にホームへ戻るボタンを常時配置） */}
      <header className={styles.header} data-testid="result-header">
        <button
          className={styles.iconBtn}
          onClick={handleGoHome}
          aria-label="ホームへ戻る"
          title="ホームへ戻る"
          data-testid="result-top-back-btn"
        >
          ←
        </button>
        <h1 className={styles.headerTitle}>診察トレーニング結果</h1>
        <div style={{ width: '48px' }} />
      </header>

      <main className={styles.main}>
        <div className={styles.card}>
          <div className={styles.badgeSuccess}>🎉 本日の学習完了！</div>
          <h2 className={styles.title}>よくがんばりました！</h2>
          <p className={styles.subtitle}>
            今日のカルテが更新され、動物たちが元気になりました！
          </p>

          {/* 獣医師ランクアップ祝賀バナー */}
          {pointsResult?.isRankUp && (
            <div className={styles.rankUpBanner} data-testid="rank-up-banner">
              <div style={{ fontSize: '32px', marginBottom: '6px' }}>🏆 🌟 🎉</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#854d0e' }}>
                獣医師ランクがアップしました！
              </div>
              <div style={{ fontSize: '15px', color: '#713f12', marginTop: '4px' }}>
                【{pointsResult.prevRank.title}】から【{pointsResult.newRank.title} {pointsResult.newRank.badge}】に昇格！
              </div>
              <div style={{ fontSize: '12px', color: '#a16207', marginTop: '4px' }}>
                {pointsResult.newRank.description}
              </div>
            </div>
          )}

          {/* 単元特訓レベルアップ祝賀バナー */}
          {promotedSkillInfo && (
            <div
              style={{
                margin: '16px 0',
                padding: '16px 20px',
                background: 'linear-gradient(135deg, #fdf4ff 0%, #fae8ff 100%)',
                border: '2px solid #d946ef',
                borderRadius: '16px',
                textAlign: 'center',
                boxShadow: '0 4px 14px rgba(217, 70, 239, 0.2)',
              }}
              data-testid="promoted-skill-banner"
            >
              <div style={{ fontSize: '28px', marginBottom: '4px' }}>🆙 ⭐ 🎉</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#86198f' }}>
                【{promotedSkillInfo.skillTitle}】がレベルアップ！
              </div>
              <div style={{ fontSize: '14px', color: '#a21caf', marginTop: '4px' }}>
                ステージが <strong>{promotedSkillInfo.prevStage}</strong> から <strong>{promotedSkillInfo.newStage}</strong> へ成長しました！
              </div>
              {promotedSkillInfo.isMastered && (
                <div
                  style={{
                    marginTop: '10px',
                    padding: '10px 14px',
                    background: '#fef3c7',
                    borderRadius: '10px',
                    border: '1.5px solid #f59e0b',
                    fontSize: '13px',
                    fontWeight: 'bold',
                    color: '#92400e',
                    textAlign: 'left',
                  }}
                  data-testid="skill-mastered-bonus"
                >
                  <div>👑 ⭐Lv.4マスター（症例全快）達成！合格のカギ（🔑）を獲得！</div>
                  <div style={{ fontSize: '12px', color: '#b45309', marginTop: '4px' }}>
                    🐾 カルテの動物が元気に全快しました！ホーム画面の「元気にした動物たち」からメッセージを確認してね！
                  </div>
                </div>
              )}
            </div>
          )}

          {/* どうぶつ元気のもと獲得カード */}
          {pointsResult && (
            <div className={styles.pointsAwardCard} data-testid="points-award-card">
              <div className={styles.pointsHeader}>
                <div className={styles.pointsTitle}>
                  <span>🐾</span>
                  <span>どうぶつ元気のもと獲得！</span>
                </div>
                <button
                  type="button"
                  className={styles.pointsNotebookBtn}
                  onClick={() => setShowNotebookModal(true)}
                  data-testid="open-points-notebook-btn"
                  title="元気のもと手帳・目標ロードマップを見る"
                >
                  <span>元気のもと手帳を見る</span>
                  <span>❯</span>
                </button>
              </div>

              <div className={styles.pointsMainRow}>
                <div className={styles.pointsGainedArea}>
                  <span className={styles.pointsGainedLabel}>今回の診察で：</span>
                  <span className={styles.pointsGainedNumber}>+{pointsResult.addedPoints}</span>
                  <span className={styles.pointsGainedUnit}>元気のもと 獲得！</span>
                </div>
                <div className={styles.pointsTotalsArea}>
                  <div className={styles.pointsTotalItem} data-testid="result-today-points">
                    <span>きょうの合計:</span>
                    <strong>{pointsResult.newTodayPoints} こ</strong>
                  </div>
                  <div className={styles.pointsTotalItem} data-testid="result-total-points">
                    <span>累計:</span>
                    <strong>{pointsResult.newTotalPoints} こ</strong>
                  </div>
                </div>
              </div>

              <div className={styles.pointsRankRow}>
                <div>
                  <span>現在のランク: </span>
                  <strong>
                    {pointsResult.newRank.badge} {pointsResult.newRank.title}
                  </strong>
                </div>
                {pointsSummary?.nextRank && (
                  <div style={{ color: 'var(--success-text)', fontWeight: 600 }}>
                    次の目標【{pointsSummary.nextRank.title}】まで あと{' '}
                    <strong>{pointsSummary.pointsToNextRank} こ</strong>！
                  </div>
                )}
              </div>
            </div>
          )}

          <div className={styles.scoreRow}>
            <div className={styles.scoreNumber}>
              {correctCount} <span className={styles.scoreTotal}>/ {total} 問正解</span>
            </div>
          </div>

          {(() => {
            const revengeCleared = sessionResults.filter(
              r =>
                r &&
                r.isCorrect &&
                (currentSessionReasons[r.question.id] === 'exam_revenge' ||
                  currentSessionReasons[r.question.id] === 'recent_mistake')
            ).length;
            if (revengeCleared <= 0) return null;
            return (
              <div
                style={{
                  background: '#ecfdf5',
                  border: '1.5px solid #6ee7b7',
                  borderRadius: '12px',
                  padding: '10px 14px',
                  marginBottom: '16px',
                  fontSize: '13px',
                  fontWeight: 700,
                  color: '#065f46',
                  textAlign: 'center',
                }}
                data-testid="revenge-cleared-banner"
              >
                🔥 リベンジ克服！前回まちがえた問題を <strong>{revengeCleared}問</strong> クリアしたよ！
              </div>
            );
          })()}

          <div className={styles.statsGrid}>
            <div className={styles.statBox}>
              <div className={styles.statLabel}>自力でパッと思い出せた！</div>
              <div className={styles.statValue} style={{ color: 'var(--primary)' }}>
                {directRecallCount} 問
              </div>
              <div className={styles.statDesc}>すごい！最も実力が身につく解き方です</div>
            </div>

            <div className={styles.statBox}>
              <div className={styles.statLabel}>ヒント・選択肢を見て正解！</div>
              <div className={styles.statValue} style={{ color: 'var(--text)' }}>
                {choiceCorrectCount} 問
              </div>
              <div className={styles.statDesc}>次は自力で思い出すのを目指そう</div>
            </div>

            <div className={styles.statBox}>
              <div className={styles.statLabel}>もうすぐ覚えられる問題</div>
              <div className={styles.statValue} style={{ color: 'var(--error)' }}>
                {mistakeCount} 問
              </div>
              <div className={styles.statDesc}>明日の復習カルテで再チャレンジ！</div>
            </div>
          </div>

          <div className={styles.nextReviewCard}>
            <strong>📅 次回の復習予定</strong>
            <p>明日：まちがえた問題（{mistakeCount}問）と、忘れかけの知識を中心に出題されます。</p>
          </div>

          {/* まちがえた問題の振り返りセクション */}
          {mistakeResults.length > 0 ? (
            <div className={styles.mistakeReviewSection} data-testid="mistake-review-section">
              <div className={styles.mistakeSectionHeader}>
                <div className={styles.mistakeSectionTitle}>
                  <span>📝 まちがえた問題の振り返り</span>
                  <span className={styles.mistakeCountBadge}>{mistakeResults.length} 問</span>
                </div>
                <p className={styles.mistakeSectionSubtext}>
                  自分の答えと正解・「考え方」を確認して、次は正解できるようにしよう！
                </p>
              </div>

              <div className={styles.mistakeList}>
                {mistakeResults.map((result, idx) => (
                  <MistakeReviewCard
                    key={result.question.id || idx}
                    record={result}
                    index={idx}
                  />
                ))}
              </div>
            </div>
          ) : mistakeCount === 0 ? (
            <div className={styles.allCorrectBanner} data-testid="all-correct-banner">
              <span style={{ fontSize: '32px' }}>🌟</span>
              <div>
                <div style={{ fontWeight: 800, fontSize: '16px', color: 'var(--success)' }}>
                  まちがえた問題はありません！全問パーフェクト！
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-subtle)', marginTop: '2px' }}>
                  すばらしい集中力です！この調子でゴールドマスター獣医師を目指そう！
                </div>
              </div>
            </div>
          ) : null}

          <div className={styles.actions} style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            {mistakeResults.length > 0 && (
              <button
                type="button"
                className={styles.homeBtn}
                style={{
                  background: 'var(--surface)',
                  color: 'var(--primary)',
                  border: '2px solid var(--primary)',
                  boxShadow: 'none',
                }}
                onClick={() => {
                  sound.playPop();
                  startRetryMistakesSession(mistakeResults.map(r => r.question));
                  navigate('/study');
                }}
                data-testid="result-retry-mistakes-btn"
              >
                🔁 まちがえた {mistakeResults.length}問 だけ今すぐ解き直す
              </button>
            )}
            <button className={styles.homeBtn} onClick={handleGoHome} data-testid="result-home-btn">
              ホームへ戻る 🐾
            </button>
          </div>
        </div>
      </main>

      {/* どうぶつ元気のもと手帳モーダル */}
      {showNotebookModal && (
        <PointsNotebookModal onClose={() => setShowNotebookModal(false)} />
      )}
    </div>
  );
};
