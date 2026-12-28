import React from 'react';
import type { InspirationalQuote, QuoteCategory } from '../../data/quotes';
import type { HighlightAdviceItem } from '../../utils/school-advice';
import type { SchoolId } from '../../data/school-advice-data';
import styles from '../../pages/HomePage.module.css';

export interface HomeTopMentorSectionProps {
  currentQuote: InspirationalQuote;
  quoteCategoryFilter: QuoteCategory | 'all';
  onNextQuote: () => void;
  onSelectQuoteCategory: (cat: QuoteCategory | 'all') => void;
  currentAdvice: HighlightAdviceItem;
  adviceSchoolFilter: SchoolId | 'all';
  adviceStats: {
    chiyodaChecked: number;
    chiyodaTotal: number;
    meguroChecked: number;
    meguroTotal: number;
  };
  onNextAdvice: () => void;
  onSelectAdviceSchool: (school: SchoolId | 'all') => void;
  onOpenSchoolAdvice: (schoolId: SchoolId) => void;
}

/**
 * ホーム最上段 2カラムグリッド
 * 左: ナース猫ミケちゃんの世界の名言＆小学生向け解説バナー
 * 右: 志望校 指導医からの今日のアドバイス
 */
export const HomeTopMentorSection: React.FC<HomeTopMentorSectionProps> = ({
  currentQuote,
  quoteCategoryFilter,
  onNextQuote,
  onSelectQuoteCategory,
  currentAdvice,
  adviceSchoolFilter,
  adviceStats,
  onNextAdvice,
  onSelectAdviceSchool,
  onOpenSchoolAdvice,
}) => {
  return (
    <div className={styles.topMentorGrid}>
      {/* ナース猫ミケちゃんの世界の名言＆小学生向け解説バナー */}
      <section className={styles.mentorBar} data-testid="mentor-quote-bar">
        <div className={styles.mentorHeaderRow}>
          <div className={styles.mentorProfileGroup}>
            <div
              className={styles.mentorAvatar}
              onClick={onNextQuote}
              title="クリックすると別の名言が聞けるよ！🐾"
              role="button"
              tabIndex={0}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNextQuote();
                }
              }}
              aria-label="ナース猫のミケちゃん（クリックで別の名言）"
            >
              🐱
            </div>
            <div className={styles.mentorTitleInfo}>
              <h2 style={{ margin: 0, fontSize: 'inherit', fontWeight: 800, display: 'inline' }}>ナース猫のミケちゃん:</h2>
              <span className={styles.quoteBadge}>{currentQuote.categoryLabel}</span>
            </div>
          </div>

          <div className={styles.quoteControls}>
            <div className={styles.quoteCategoryPills} role="group" aria-label="名言テーマの選択">
              {(
                [
                  { key: 'all', label: '🌟 すべて' },
                  { key: 'grit', label: '🔥 喝！気合' },
                  { key: 'empower', label: '🌸 心のお守り' },
                  { key: 'exam_figure', label: '📚 入試でよく出る' },
                ] as const
              ).map(cat => (
                <button
                  key={cat.key}
                  type="button"
                  className={`${styles.quoteFilterPill} ${quoteCategoryFilter === cat.key ? styles.quoteFilterPillActive : ''}`}
                  onClick={() => onSelectQuoteCategory(cat.key)}
                  aria-pressed={quoteCategoryFilter === cat.key}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={styles.nextQuoteBtn}
              onClick={onNextQuote}
              title="別の名言を聞く"
              aria-label="別の名言を聞く"
            >
              <span>🔄 別の名言</span>
            </button>
          </div>
        </div>

        <div className={styles.quoteBody}>
          <span className={styles.quoteMark}>“</span>
          <span className={styles.quoteText}>{currentQuote.quote}</span>
          <span className={styles.quoteMark}>”</span>
          <div className={styles.quoteAuthor}>
            ── {currentQuote.author} <span className={styles.quoteRole}>({currentQuote.authorRole})</span>
          </div>
        </div>

        <div className={styles.quoteExplanation}>
          <span className={styles.explanationTag}>🐾 ミケちゃんの言葉</span>
          <div className={styles.explanationText}>
            「{currentQuote.kidsExplanation}」
          </div>
        </div>
      </section>

      {/* 志望校 指導医からの今日のアドバイス（右カラム） */}
      <section className={styles.schoolAdviceBar} data-testid="school-advice-bar">
        <div className={styles.schoolAdviceHeaderRow}>
          <div className={styles.schoolAdviceTitleGroup}>
            <div className={styles.schoolAdviceAvatar}>
              {currentAdvice.doctorAvatar}
            </div>
            <div className={styles.schoolAdviceTitleInfo}>
              <h2 style={{ margin: 0, fontSize: 'inherit', fontWeight: 800 }}>{currentAdvice.hospitalName}</h2>
            </div>
          </div>

          <div className={styles.schoolAdviceControls}>
            <div className={styles.schoolSelectorPills} role="group" aria-label="学校フィルター">
              {(
                [
                  { key: 'all', label: '🌟 2校' },
                  { key: 'chiyoda', label: '千代田' },
                  { key: 'meguro', label: '多摩目黒' },
                ] as const
              ).map(sch => (
                <button
                  key={sch.key}
                  type="button"
                  className={`${styles.schoolSelectorBtn} ${adviceSchoolFilter === sch.key ? styles.schoolSelectorBtnActive : ''}`}
                  onClick={() => onSelectAdviceSchool(sch.key)}
                  aria-pressed={adviceSchoolFilter === sch.key}
                >
                  {sch.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={styles.nextQuoteBtn}
              onClick={onNextAdvice}
              title="別のアドバイスを見る"
              aria-label="別のアドバイスを見る"
            >
              <span>🔄 次のアドバイス</span>
            </button>
          </div>
        </div>

        <div className={styles.schoolAdviceBody}>
          <div className={styles.schoolAdviceTagRow}>
            <span className={styles.schoolAdviceSectionBadge}>
              {currentAdvice.schoolName}・{currentAdvice.sectionTitle}
            </span>
            <span className={styles.schoolAdviceDoctorName}>
              👨‍⚕️ {currentAdvice.doctorTitle}
            </span>
          </div>
          <p className={styles.schoolAdviceText}>
            💡「{currentAdvice.item.text}」
          </p>
        </div>

        <div className={styles.schoolAdviceFooter}>
          <div className={styles.schoolAdviceStatsBadge} title="今日達成したチェック数">
            <span>🌟 本日クリア:</span>
            <span>
              千代田 {adviceStats.chiyodaChecked}/{adviceStats.chiyodaTotal}
              {' | '}
              目黒 {adviceStats.meguroChecked}/{adviceStats.meguroTotal}
            </span>
          </div>
          <button
            type="button"
            className={styles.schoolAdviceCtaBtn}
            onClick={() => onOpenSchoolAdvice(currentAdvice.schoolId)}
            data-testid="open-school-advice-btn"
            title="志望校の攻略リストをフル画面で見る"
          >
            <span>📋 攻略リストを開く ❯</span>
          </button>
        </div>
      </section>
    </div>
  );
};
