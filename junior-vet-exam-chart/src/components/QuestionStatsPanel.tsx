import React, { useMemo, useState } from 'react';
import type { QuestionStat, Subject } from '../types';
import { calculateRetention, getRetentionStatusMeta, DAY_MS } from '../domain/forgetting-curve';
import { ALL_CURRICULUM_QUESTIONS } from '../data/curriculum';
import { REFERENCE_BOOKS } from '../data/extra-history-80';
import styles from './QuestionStatsPanel.module.css';

export interface QuestionStatsPanelProps {
  stats: QuestionStat[];
  onInspectQuestion?: (questionId: string) => void;
  onOpenRefBook?: (bookId: string) => void;
  nowMs?: number;
}

type FilterMode = 'all' | 'exam_miss' | 'review_due' | 'weak';
type SubjectFilter = 'all' | Subject;

const SUBJECT_META: Record<Subject, { icon: string; label: string }> = {
  rika: { icon: '🧪', label: '理科' },
  sansu: { icon: '📐', label: '算数' },
  shakai: { icon: '🗾', label: '社会' },
  kokugo: { icon: '📖', label: '国語' },
};

function formatJstDateTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat('ja-JP', {
      timeZone: 'Asia/Tokyo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '-';
  }
}

function formatNextReviewText(nextReviewAt: number, nowMs: number): string {
  const diffMs = nextReviewAt - nowMs;
  if (diffMs <= 0) return '今が復習どき';
  const diffHours = Math.ceil(diffMs / (60 * 60 * 1000));
  if (diffHours < 24) return `あと約${diffHours}時間`;
  const diffDays = Math.ceil(diffMs / DAY_MS);
  return `あと${diffDays}日`;
}

function extractRefBookId(questionId: string): string | null {
  if (!questionId.startsWith('refbook-')) return null;
  const rest = questionId.slice('refbook-'.length);
  // 既知の REFERENCE_BOOKS から最長一致で抽出
  const matched = [...REFERENCE_BOOKS]
    .sort((a, b) => b.id.length - a.id.length)
    .find(book => rest.startsWith(`${book.id}-`) || rest === book.id);
  if (matched) return matched.id;
  // フォールバック: 先頭トークン
  return rest.split('-')[0] || null;
}

function getRecentAccuracy(recentResults: boolean[]): number {
  if (!recentResults || recentResults.length === 0) return 0;
  const ok = recentResults.filter(Boolean).length;
  return Math.round((ok / recentResults.length) * 100);
}

export const QuestionStatsPanel: React.FC<QuestionStatsPanelProps> = ({
  stats,
  onInspectQuestion,
  onOpenRefBook,
  nowMs = Date.now(),
}) => {
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('all');

  const curriculumIdSet = useMemo(
    () => new Set(ALL_CURRICULUM_QUESTIONS.map(q => q.id)),
    []
  );

  const summary = useMemo(() => {
    let dueCount = 0;
    let examMissCount = 0;
    for (const s of stats) {
      if (s.examMistakePriority) examMissCount += 1;
      if (s.examMistakePriority || s.nextReviewAt <= nowMs) dueCount += 1;
    }
    return {
      total: stats.length,
      dueCount,
      examMissCount,
    };
  }, [stats, nowMs]);

  const filteredRows = useMemo(() => {
    return stats
      .filter(s => {
        if (subjectFilter !== 'all' && s.subject !== subjectFilter) return false;
        if (filterMode === 'exam_miss') return s.examMistakePriority;
        if (filterMode === 'review_due') return s.examMistakePriority || s.nextReviewAt <= nowMs;
        if (filterMode === 'weak') return getRecentAccuracy(s.recentResults) < 60;
        return true;
      })
      .sort((a, b) => {
        const aExam = a.examMistakePriority ? 1 : 0;
        const bExam = b.examMistakePriority ? 1 : 0;
        if (aExam !== bExam) return bExam - aExam;
        const aRecent = getRecentAccuracy(a.recentResults);
        const bRecent = getRecentAccuracy(b.recentResults);
        if (aRecent !== bRecent) return aRecent - bRecent;
        const aRet = calculateRetention(a, nowMs);
        const bRet = calculateRetention(b, nowMs);
        return aRet - bRet;
      });
  }, [stats, filterMode, subjectFilter, nowMs]);

  return (
    <div className={styles.panel} data-testid="question-stats-panel">
      <div className={styles.headerBlock}>
        <h3 className={styles.heading}>📊 問題別正答率＆弱点ランキング</h3>
        <p className={styles.subText}>
          過去問本番・本日の診察・知識の処方箋の解答履歴を問題ごとに集計し、忘却曲線（時間減衰）とあわせて弱点を可視化します。
        </p>
      </div>

      {/* サマリーカード */}
      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>記録済み問題数</span>
          <strong className={styles.summaryValue} data-testid="qstats-summary-total">
            {summary.total}問
          </strong>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>🔁 復習チャンス</span>
          <strong className={styles.summaryValue} style={{ color: '#c2410c' }} data-testid="qstats-summary-due">
            {summary.dueCount}問
          </strong>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>🏆 過去問ミス未克服</span>
          <strong className={styles.summaryValue} style={{ color: '#b45309' }} data-testid="qstats-summary-exam-miss">
            {summary.examMissCount}問
          </strong>
        </div>
      </div>

      {/* 絞り込みセグメントコントロール */}
      <div className={styles.filterGroup}>
        <div className={styles.segmentedTray} role="group" aria-label="状態フィルター">
          {(
            [
              { id: 'all', label: 'すべて' },
              { id: 'exam_miss', label: '🏆 過去問ミス' },
              { id: 'review_due', label: '🔁 復習チャンス' },
              { id: 'weak', label: '⚠️ 要強化（直近60%未満）' },
            ] as const
          ).map(item => (
            <button
              key={item.id}
              type="button"
              className={`${styles.segBtn} ${filterMode === item.id ? styles.segBtnActive : ''}`}
              onClick={() => setFilterMode(item.id)}
              data-testid={`qstats-filter-${item.id}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className={styles.segmentedTray} role="group" aria-label="教科フィルター">
          {(
            [
              { id: 'all', label: '全教科' },
              { id: 'rika', label: '🧪 理科' },
              { id: 'sansu', label: '📐 算数' },
              { id: 'shakai', label: '🗾 社会' },
              { id: 'kokugo', label: '📖 国語' },
            ] as const
          ).map(sub => (
            <button
              key={sub.id}
              type="button"
              className={`${styles.segBtn} ${subjectFilter === sub.id ? styles.segBtnActive : ''}`}
              onClick={() => setSubjectFilter(sub.id)}
              data-testid={`qstats-subject-${sub.id}`}
            >
              {sub.label}
            </button>
          ))}
        </div>
      </div>

      {/* 問題リスト */}
      {filteredRows.length === 0 ? (
        <div className={styles.emptyBox}>
          該当する解答履歴はまだありません。学習や過去問チャレンジを進めると自動で記録されます。
        </div>
      ) : (
        <div className={styles.list}>
          {filteredRows.map(stat => {
            const totalAcc =
              stat.attemptsCount > 0
                ? Math.round((stat.correctCount / stat.attemptsCount) * 100)
                : 0;
            const retention = calculateRetention(stat, nowMs);
            const retMeta = getRetentionStatusMeta(retention);
            const subMeta = SUBJECT_META[stat.subject] || SUBJECT_META.rika;
            const refBookId = stat.sourceType === 'refbook' ? extractRefBookId(stat.questionId) : null;
            const canInspect = stat.sourceType !== 'refbook' && (curriculumIdSet.has(stat.questionId) || Boolean(onInspectQuestion));

            return (
              <div
                key={stat.questionId}
                className={styles.rowCard}
                data-testid={`qstats-row-${stat.questionId}`}
              >
                <div className={styles.rowTop}>
                  <div className={styles.rowTitleGroup}>
                    <span className={styles.subjectTag}>
                      {subMeta.icon} {subMeta.label}
                    </span>
                    {stat.examMistakePriority && (
                      <span className={styles.examMissBadge}>🏆 過去問ミス</span>
                    )}
                    <span className={styles.rowTitle}>
                      {stat.label || stat.questionId}
                    </span>
                  </div>
                  <span className={styles.lastDate}>
                    最終: {formatJstDateTime(stat.lastReviewedAt)}
                  </span>
                </div>

                <div className={styles.metricsRow}>
                  <div className={styles.metricItem}>
                    <span className={styles.metricLabel}>累計正答率</span>
                    <strong className={styles.metricValue}>
                      {stat.correctCount}/{stat.attemptsCount} ({totalAcc}%)
                    </strong>
                  </div>

                  <div className={styles.metricItem}>
                    <span className={styles.metricLabel}>直近履歴</span>
                    <span className={styles.recentDots} aria-label="直近5回の正誤">
                      {stat.recentResults.map((ok, idx) => (
                        <span
                          key={idx}
                          className={ok ? styles.dotOk : styles.dotNg}
                          title={ok ? '正解' : '不正解'}
                        >
                          {ok ? '○' : '×'}
                        </span>
                      ))}
                    </span>
                  </div>

                  <div className={styles.metricItem}>
                    <span className={styles.metricLabel}>推定定着度</span>
                    <strong className={styles.metricValue} style={{ color: retMeta.color }}>
                      {retention}%（{formatNextReviewText(stat.nextReviewAt, nowMs)}）
                    </strong>
                  </div>

                  <div className={styles.actionCell}>
                    {stat.sourceType === 'refbook' && refBookId && onOpenRefBook ? (
                      <button
                        type="button"
                        className={styles.refBookBtn}
                        onClick={() => onOpenRefBook(refBookId)}
                        data-testid={`qstats-refbook-${stat.questionId}`}
                      >
                        📖 知識の処方箋で復習
                      </button>
                    ) : canInspect && onInspectQuestion ? (
                      <button
                        type="button"
                        className={styles.inspectBtn}
                        onClick={() => onInspectQuestion(stat.questionId)}
                        data-testid={`qstats-inspect-${stat.questionId}`}
                      >
                        🎯 この問題を特訓
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
