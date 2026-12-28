import React from 'react';
import { ANIMAL_STAMPS } from '../../data/animal-stamps';
import { ALL_PROGRESS_SKILLS, type ComprehensiveSkillProgressItem } from '../../data/all-skills';
import { getMemoryRetention } from '../../utils/memory-retention';
import { sound } from '../../utils/sound-effects';
import { fireConfetti } from '../../utils/confetti';
import styles from '../../pages/HomePage.module.css';

export interface HomeSkillStampDetails {
  icon: string;
  name: string;
  symptom: string;
  examPoint: string;
}

export interface HomeInfoModalsProps {
  showStampModal: boolean;
  onCloseStampModal: () => void;
  chartStampSubject: 'all' | 'rika' | 'sansu' | 'shakai' | 'kokugo';
  onChangeChartStampSubject: (sub: 'all' | 'rika' | 'sansu' | 'shakai' | 'kokugo') => void;
  openedChartStampIds: string[];
  onOpenChartStamp: (skillId: string) => void;
  enrichedSkills: ComprehensiveSkillProgressItem[];
  allMasteredSkillsCount: number;
  rikaCount: number;
  sansuCount: number;
  shakaiCount: number;
  kokugoCount: number;
  getSkillStampDetails: (skill: ComprehensiveSkillProgressItem) => HomeSkillStampDetails;
  onStartSkillFocus: (skillId: string) => void;

  showCompletionHelpModal: boolean;
  onCloseCompletionHelpModal: () => void;
  completionPercent: number;

  showLevelHelpModal: boolean;
  onCloseLevelHelpModal: () => void;

  showAllAnimalsModal: boolean;
  onCloseAllAnimalsModal: () => void;
}

/**
 * ホーム画面の補助情報モーダル4種
 * 1. 動物カルテモーダル（全快した動物一覧・豆知識）
 * 2. 合格カルテ完成度ガイドモーダル
 * 3. 知識レベル（Lv）解説モーダル
 * 4. 全動物たちからの特別感謝メッセージモーダル
 */
export const HomeInfoModals: React.FC<HomeInfoModalsProps> = ({
  showStampModal,
  onCloseStampModal,
  chartStampSubject,
  onChangeChartStampSubject,
  openedChartStampIds,
  onOpenChartStamp,
  enrichedSkills,
  allMasteredSkillsCount,
  rikaCount,
  sansuCount,
  shakaiCount,
  kokugoCount,
  getSkillStampDetails,
  onStartSkillFocus,
  showCompletionHelpModal,
  onCloseCompletionHelpModal,
  completionPercent,
  showLevelHelpModal,
  onCloseLevelHelpModal,
  showAllAnimalsModal,
  onCloseAllAnimalsModal,
}) => {
  return (
    <>
      {/* 動物カルテモーダル */}
      {showStampModal && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-label="元気にした動物たちのカルテ"
          onClick={onCloseStampModal}
        >
          <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div className={styles.modalHeaderTitleWrap}>
                <span className={styles.modalHeaderIcon}>📋</span>
                <div>
                  <h3 className={styles.modalHeaderTitle}>
                    🐾 元気にした動物たちのカルテ
                  </h3>
                  <div className={styles.modalHeaderSubtext}>
                    症例スタディで全快（⭐Lv.4マスター）した動物たちをクリックすると、カルテのメッセージや豆知識が飛び出すよ！
                  </div>
                </div>
              </div>
              <button
                className={styles.modalCloseBtn}
                aria-label="閉じる"
                onClick={() => {
                  sound.playPop();
                  onCloseStampModal();
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* 教科別絞り込み */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-subtle)' }}>教科:</span>
                {[
                  { id: 'all', label: `🌟 すべて (${allMasteredSkillsCount}/${enrichedSkills.length})` },
                  { id: 'rika', label: `🧪 理科 (${enrichedSkills.filter(s => s.subject === 'rika' && s.isMastered).length}/${rikaCount})` },
                  { id: 'sansu', label: `📐 算数 (${enrichedSkills.filter(s => s.subject === 'sansu' && s.isMastered).length}/${sansuCount})` },
                  { id: 'shakai', label: `🗾 社会 (${enrichedSkills.filter(s => s.subject === 'shakai' && s.isMastered).length}/${shakaiCount})` },
                  { id: 'kokugo', label: `📖 国語 (${enrichedSkills.filter(s => s.subject === 'kokugo' && s.isMastered).length}/${kokugoCount})` },
                ].map(subTab => (
                  <button
                    key={subTab.id}
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      onChangeChartStampSubject(subTab.id as any);
                    }}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '16px',
                      fontSize: '12px',
                      fontWeight: 700,
                      border: chartStampSubject === subTab.id ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                      background: chartStampSubject === subTab.id ? 'var(--primary)' : 'var(--surface)',
                      color: chartStampSubject === subTab.id ? '#ffffff' : 'var(--text)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                    data-testid={`chart-stamp-filter-${subTab.id}`}
                  >
                    {subTab.label}
                  </button>
                ))}
              </div>

              {/* カルテスタンプ一覧グリッド */}
              <div className={styles.chartStampGrid} data-testid="chart-stamp-grid">
                {enrichedSkills
                  .filter(s => chartStampSubject === 'all' || s.subject === chartStampSubject)
                  .map(skill => {
                    const isEarned = skill.isMastered;
                    const isOpened = openedChartStampIds.includes(skill.id);
                    const details = getSkillStampDetails(skill);

                    return (
                      <div
                        key={skill.id}
                        className={`${styles.chartStampCard} ${isEarned ? styles.chartStampCardMastered : styles.chartStampCardLocked}`}
                        onClick={() => {
                          if (isEarned) {
                            sound.playAnimalHappy();
                            fireConfetti({ count: 20 });
                            onOpenChartStamp(skill.id);
                          } else {
                            sound.playPop();
                          }
                        }}
                        data-testid={`chart-animal-stamp-${skill.id}`}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontSize: '32px' }}>{isEarned ? details.icon : '🔒'}</span>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                              <div style={{ fontSize: '14px', fontWeight: '900', color: 'var(--text)' }}>
                                {details.name}
                              </div>
                              <span
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 800,
                                  padding: '2px 8px',
                                  borderRadius: '10px',
                                  background: isEarned ? '#ecfdf5' : 'var(--surface-subtle)',
                                  color: isEarned ? '#059669' : 'var(--text-subtle)',
                                  border: isEarned ? '1px solid #a7f3d0' : '1px solid var(--border)',
                                }}
                              >
                                {isEarned ? '🎉 全快！' : '🩺 治療中'}
                              </span>
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-subtle)', marginTop: '2px', fontWeight: 600 }}>
                              【{skill.subjectLabel}】{skill.title}
                            </div>
                          </div>
                        </div>

                        {isEarned ? (
                          isOpened ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '4px' }}>
                              <div
                                style={{
                                  background: '#ffffff',
                                  border: '1.5px solid #10b981',
                                  color: '#065f46',
                                  fontSize: '12px',
                                  fontWeight: 'bold',
                                  padding: '8px 10px',
                                  borderRadius: '8px',
                                  lineHeight: '1.45',
                                  boxShadow: '0 2px 6px rgba(16, 185, 129, 0.15)',
                                }}
                                data-testid={`chart-stamp-cheer-${skill.id}`}
                              >
                                🐾 {details.symptom}
                              </div>
                              <div
                                style={{
                                  fontSize: '11px',
                                  color: 'var(--text-subtle)',
                                  background: 'var(--surface)',
                                  padding: '8px 10px',
                                  borderRadius: '8px',
                                  border: '1px solid var(--border)',
                                  lineHeight: '1.45',
                                }}
                                data-testid={`chart-stamp-fact-${skill.id}`}
                              >
                                {details.examPoint}
                              </div>
                            </div>
                          ) : (
                            <div
                              style={{
                                fontSize: '11px',
                                color: '#059669',
                                background: 'rgba(16, 185, 129, 0.08)',
                                padding: '6px 8px',
                                borderRadius: '8px',
                                textAlign: 'center',
                                fontWeight: 'bold',
                              }}
                            >
                              👆 タップすると全快メッセージと急所ポイントが飛び出すよ！
                            </div>
                          )
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '4px' }}>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>
                              💡 症例特訓で【⭐Lv.4 マスター】を達成すると全快カルテが手に入るよ！
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                sound.playChime();
                                onCloseStampModal();
                                onStartSkillFocus(skill.id);
                              }}
                              style={{
                                padding: '6px 12px',
                                background: 'var(--primary)',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: 800,
                                cursor: 'pointer',
                                alignSelf: 'flex-start',
                                marginTop: '2px',
                              }}
                              data-testid={`train-from-stamp-${skill.id}`}
                            >
                              🎯 この症例を特訓して全快にする ❯
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 合格カルテ完成度 100%達成ガイドモーダル */}
      {showCompletionHelpModal && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-label="合格カルテ完成度ガイド"
          onClick={onCloseCompletionHelpModal}
          data-testid="completion-help-modal"
        >
          <div className={styles.modalContent} onClick={e => e.stopPropagation()} style={{ maxWidth: '640px' }}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '24px' }}>📈</span>
                <div>
                  <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '900', color: 'var(--text)' }}>
                    今の記憶キープ平均（現在: {completionPercent}%）を100%にするには？
                  </h3>
                  <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
                    全{ALL_PROGRESS_SKILLS.length}テーマの「記憶キープ度」の平均値だよ！（全快した動物の数とは別で、復習のタイミングを教えてくれます）
                  </div>
                </div>
              </div>
              <button
                className={styles.modalCloseBtn}
                onClick={() => {
                  sound.playPop();
                  onCloseCompletionHelpModal();
                }}
                data-testid="close-completion-help-btn"
                aria-label="閉じる"
              >
                ✕
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '8px 0' }}>
              <div
                style={{
                  background: 'var(--primary-weak)',
                  border: '1.5px solid var(--primary)',
                  borderRadius: '12px',
                  padding: '14px',
                  display: 'flex',
                  gap: '12px',
                  alignItems: 'flex-start',
                }}
              >
                <span style={{ fontSize: '32px' }}>🐱</span>
                <div style={{ fontSize: '13px', lineHeight: '1.6', color: 'var(--text)' }}>
                  <strong>ナース猫のミケちゃん:</strong><br />
                  「おつかれさま！『記憶キープ平均』は全{ALL_PROGRESS_SKILLS.length}テーマの今の記憶メーターの平均だよ。
                  一度全快した動物はずっとカルテに残るけど、記憶は時間が経つと少しずつ薄れるから、<strong>3つのアクション</strong>でこまめに100%をキープしよう！」
                </div>
              </div>

              <div className={styles.modalActionList}>
                <div className={styles.modalActionCard} data-testid="action-item-focus">
                  <span style={{ fontSize: '26px' }}>🎯</span>
                  <div style={{ flex: 1 }}>
                    <div className={styles.modalActionTitle}>
                      ① 症例の「特訓問題」を解いて正解する（大幅UP！）
                    </div>
                    <div className={styles.modalActionDesc}>
                      症例スタディの「🎯 この症例を特訓する」で正解すると、記憶キープ度が一気に80%〜100%（全快）へ上がります。
                    </div>
                  </div>
                </div>

                <div className={styles.modalActionCard} data-testid="action-item-flashcard">
                  <span style={{ fontSize: '26px' }}>📇</span>
                  <div style={{ flex: 1 }}>
                    <div className={styles.modalActionTitle}>
                      ② 「要点暗記カード」をサクッとめくって復習する（急速チャージ！）
                    </div>
                    <div className={styles.modalActionDesc}>
                      時間がないときは「📇 トリアージ・カード」で急所ポイントを思い出すだけで、記憶キープ度が即座に回復します。
                    </div>
                  </div>
                </div>

                <div className={styles.modalActionCard} data-testid="action-item-daily">
                  <span style={{ fontSize: '26px' }}>🐾</span>
                  <div style={{ flex: 1 }}>
                    <div className={styles.modalActionTitle}>
                      ③ 「診察トレーニング」を毎日解く（100%キープ！）
                    </div>
                    <div className={styles.modalActionDesc}>
                      忘却曲線で減りかけた単元が自動で優先出題されるので、毎日1回解くだけで100%をずっとキープできます！
                    </div>
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: 'var(--surface-subtle)',
                  borderRadius: '10px',
                  padding: '12px 16px',
                  fontSize: '13px',
                  display: 'flex',
                  justifyContent: 'space-around',
                  textAlign: 'center',
                }}
              >
                <div>
                  <div style={{ color: 'var(--success-text)', fontWeight: 800, fontSize: '18px' }}>
                    {enrichedSkills.filter(s => getMemoryRetention(s.id) >= 80).length} 単元
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>🟢 80%以上（バッチリ！）</div>
                </div>
                <div>
                  <div style={{ color: 'var(--warning-text)', fontWeight: 800, fontSize: '18px' }}>
                    {enrichedSkills.filter(s => getMemoryRetention(s.id) >= 50 && getMemoryRetention(s.id) < 80).length} 単元
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>🟡 50〜79%（復習の好機！）</div>
                </div>
                <div>
                  <div style={{ color: '#ef4444', fontWeight: 800, fontSize: '18px' }}>
                    {enrichedSkills.filter(s => getMemoryRetention(s.id) < 50).length} 単元
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>🔴 50%未満（特訓しよう）</div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  className={styles.focusStudyBtn}
                  style={{ width: 'auto', padding: '10px 20px', fontSize: '13px' }}
                  onClick={() => {
                    sound.playPop();
                    onCloseCompletionHelpModal();
                    const el = document.querySelector('[data-testid="card-weakness"]');
                    if (el && typeof el.scrollIntoView === 'function') {
                      el.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  data-testid="jump-to-weakness-btn"
                >
                  🎯 症例スタディで記憶メーターを100%にする ❯
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lvってなに？（用語・レベル解説モーダル） */}
      {showLevelHelpModal && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-label="カルテレベルの説明"
          onClick={onCloseLevelHelpModal}
        >
          <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '22px' }}>💡</span>
                <div>
                  <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '900', color: 'var(--text)' }}>
                    知識のレベル（Lv）ってなに？
                  </h3>
                  <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
                    中学受験の知識を「丸暗記」から「一生モノの武器」にする4ステップ！
                  </div>
                </div>
              </div>
              <button
                className={styles.modalCloseBtn}
                aria-label="閉じる"
                onClick={() => {
                  sound.playPop();
                  onCloseLevelHelpModal();
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }} data-testid="level-help-list">
              {[
                {
                  stage: 'M1',
                  lv: 'Lv.1',
                  name: '🌱 みならい助手',
                  desc: '選択肢を見れば正解を選べるレベル！まずはここからスタート。',
                  howToUp: '💡 選択肢なしでパッと思い出せると【Lv.2】へアップ！',
                },
                {
                  stage: 'M2',
                  lv: 'Lv.2',
                  name: '🌿 てごたえあり',
                  desc: '選択肢を見る前に、頭の中で「答えはこれだ！」と思い出せるレベル！',
                  howToUp: '💡 「なぜそうなるか」理由・手順問題に正解で【Lv.3】へアップ！',
                },
                {
                  stage: 'M3',
                  lv: 'Lv.3',
                  name: '🍀 なっとく理由',
                  desc: '「なぜそうなるのか」の理由や、解く手順までしっかり説明できるレベル！',
                  howToUp: '💡 場面が変わった応用問題に正解で【⭐Lv.4マスター】達成！',
                },
                {
                  stage: 'M4',
                  lv: 'Lv.4',
                  name: '⭐ カルテマスター',
                  desc: '数字や問題の場面が変わった【初めて見る応用問題】でも自力で解けるレベル！',
                  howToUp: '🎉 【⭐Lv.4 マスター】達成で合格のカギ獲得！復習して記憶をキープしよう！',
                },
              ].map(item => (
                <div
                  key={item.stage}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '12px',
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                  }}
                  data-testid={`level-help-item-${item.stage}`}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <span style={{ fontSize: '13px', fontWeight: '900', color: 'var(--primary)' }}>{item.lv}</span>
                    <span style={{ fontSize: '14px', fontWeight: '800', color: 'var(--text)' }}>{item.name}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-subtle)', lineHeight: '1.5' }}>{item.desc}</div>
                  <div style={{ fontSize: '11px', color: '#0369a1', fontWeight: 700, marginTop: '6px', background: '#f0f9ff', border: '1px solid #bae6fd', padding: '5px 8px', borderRadius: '6px', lineHeight: '1.4' }}>
                    {item.howToUp}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 全動物たちからの特別感謝メッセージモーダル（カギ全問達成特典） */}
      {showAllAnimalsModal && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-label="動物たちからの感謝メッセージ"
          onClick={onCloseAllAnimalsModal}
          data-testid="all-animals-modal"
        >
          <div
            className={styles.modalContent}
            style={{ maxWidth: '640px' }}
            onClick={e => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '24px' }}>🎉</span>
                <div>
                  <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '900', color: 'var(--text)' }}>
                    全動物たちからの特別感謝メッセージ
                  </h3>
                  <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
                    全テーマの【⭐Lv.4マスター】達成おめでとう！
                  </div>
                </div>
              </div>
              <button
                className={styles.modalCloseBtn}
                aria-label="閉じる"
                onClick={() => {
                  sound.playPop();
                  onCloseAllAnimalsModal();
                }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
                border: '2px solid #f59e0b',
                borderRadius: '16px',
                padding: '16px',
                textAlign: 'center',
                marginBottom: '16px',
              }}
            >
              <div style={{ fontSize: '28px', marginBottom: '4px' }}>🏆 🐾 👑 🐾 🏆</div>
              <h4 style={{ margin: '0 0 6px 0', fontSize: '16px', fontWeight: '900', color: '#78350f' }}>
                「すべてのカルテをマスターしてくれてありがとう！！」
              </h4>
              <p style={{ margin: 0, fontSize: '13px', color: '#92400e', lineHeight: '1.6' }}>
                きみが毎日カルテで学習してくれたおかげで、クリニックの動物たちがみんな元気になったよ！<br />
                きみはもう本物の知識をもった立派なみならい獣医さんです！
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '10px',
                maxHeight: '340px',
                overflowY: 'auto',
                paddingRight: '4px',
              }}
            >
              {ANIMAL_STAMPS.map(animal => (
                <div
                  key={animal.id}
                  style={{
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                    borderRadius: '12px',
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                  }}
                  data-testid={`animal-message-card-${animal.id}`}
                >
                  <span style={{ fontSize: '24px', lineHeight: 1 }}>{animal.icon}</span>
                  <div>
                    <strong style={{ fontSize: '13px', color: 'var(--text)' }}>{animal.name}</strong>
                    <div style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: 'bold', margin: '2px 0' }}>
                      {animal.cheerMessage}
                    </div>
                    <div style={{ fontSize: '10px', color: 'var(--text-subtle)', lineHeight: '1.4' }}>
                      {animal.vetFact}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: '16px', textAlign: 'center' }}>
              <button
                className={styles.stampBookBtn}
                style={{ width: '100%', padding: '12px', fontSize: '14px' }}
                onClick={() => {
                  sound.playPop();
                  onCloseAllAnimalsModal();
                }}
              >
                ありがとう！これからも頑張るよ！ 🐾
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
