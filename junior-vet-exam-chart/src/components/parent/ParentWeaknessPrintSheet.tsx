import React from 'react';
import styles from '../ParentDashboardModal.module.css';

export interface WorksheetPrintItem {
  number: number;
  skillId: string;
  subjectLabel: string;
  title: string;
  tip: string;
  examPoint: string;
  question: string;
  answer: string;
  retention: number;
}

export interface ParentWeaknessPrintSheetProps {
  worksheetItems: WorksheetPrintItem[];
}

/**
 * A4弱点集中 克服チェックシート（印刷・PDF出力専用）
 */
export const ParentWeaknessPrintSheet: React.FC<ParentWeaknessPrintSheetProps> = ({
  worksheetItems,
}) => {
  return (
    <div className={styles.printOnlyWorksheet} data-testid="print-weakness-worksheet">
      <header className={styles.sheetHeader}>
        <div className={styles.sheetTitleRow}>
          <div>
            <h1 className={styles.sheetMainTitle}>
              🩺 みならい獣医さんの中学受験カルテ 【A4弱点集中 克服チェックシート】
            </h1>
            <p className={styles.sheetSubTitle}>
              〜 入試本番と同じように「紙と鉛筆」で書く！急所ポイントを声に出して読んでから挑戦しよう 〜
            </p>
          </div>
        </div>
        <div className={styles.sheetMetaBox}>
          <div className={styles.metaField}>
            実施日：<span className={styles.metaLine} style={{ minWidth: '90px' }}></span>
          </div>
          <div className={styles.metaField}>
            なまえ：<span className={styles.metaLine} style={{ minWidth: '130px' }}></span>
          </div>
          <div className={styles.stampBox}>
            💮 保護者確認印
          </div>
        </div>
      </header>

      <main className={styles.questionsContainer}>
        {worksheetItems.map((item) => (
          <div key={item.skillId} className={styles.questionBlock}>
            <div className={styles.questionHeader}>
              <div className={styles.questionBadgeTitle}>
                <span className={styles.subjectBadge}>{item.subjectLabel}</span>
                <span className={styles.questionTitle}>
                  【第{item.number}問】 {item.title}
                </span>
              </div>
              <span className={styles.retentionBadge}>忘却メーター: {item.retention}%</span>
            </div>

            <div className={styles.tipBox}>
              <span className={styles.tipLabel}>💡 急所ポイント＆解法のコツ:</span>
              {item.tip} {item.examPoint ? `(${item.examPoint})` : ''}
            </div>

            <div className={styles.promptText}>
              <strong>［設問］</strong> {item.question}
            </div>

            <div className={styles.workingArea}>
              <div className={styles.workingAreaLabel}>【計算・考え方メモ欄】</div>
            </div>

            <div className={styles.answerRow}>
              <span>【答え】</span>
              <span className={styles.answerBoxLine}></span>
            </div>
          </div>
        ))}
      </main>

      <footer className={styles.sheetFooter}>
        <div style={{ fontSize: '7.5pt', color: '#64748b', marginBottom: '4px', textAlign: 'center' }}>
          🐾 間違えた問題はもう一度アプリで復習しよう！継続した積み重ねが合格への近道です。
        </div>
        <div className={styles.answerKeyRow}>
          {worksheetItems.map((item) => (
            <div key={item.skillId} className={styles.answerKeyItem}>
              <strong>問{item.number} 答え:</strong> {item.answer}
            </div>
          ))}
        </div>
      </footer>
    </div>
  );
};
