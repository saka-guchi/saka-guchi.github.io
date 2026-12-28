import { useBodyScrollLock } from '../utils/use-body-scroll-lock';
import React, { useState, useEffect, useMemo } from 'react';
import type { Subject } from '../types';
import { THEME_ENHANCEMENTS, ThemeEnhancement } from '../data/vet-curriculum-enhancement';
import { getMemoryRetention, boostMemoryRetention, recordFlashcardMissed } from '../utils/memory-retention';
import { sound } from '../utils/sound-effects';
import { fireConfetti } from '../utils/confetti';
import styles from './QuickFlashCardModal.module.css';

interface QuickFlashCardModalProps {
  initialSkillId?: string;
  targetSubject?: Subject;
  onClose: () => void;
  onRetentionUpdated?: () => void;
  onStartFocusSession?: (skillId: string) => void;
}

// Fisher-Yates シャッフル
function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const QuickFlashCardModal: React.FC<QuickFlashCardModalProps> = ({
  initialSkillId,
  targetSubject,
  onClose,
  onRetentionUpdated,
  onStartFocusSession,
}) => {
  useBodyScrollLock();
  // 案C: 忘れかけ単元（記憶定着度 retention % が低い順）優先＋同点シャッフル（スマート出題）
  const orderedKeys = useMemo(() => {
    const allKeys = Object.keys(THEME_ENHANCEMENTS);
    const items = allKeys.map(k => ({
      key: k,
      retention: getMemoryRetention(THEME_ENHANCEMENTS[k]?.skillId || k),
      subject: THEME_ENHANCEMENTS[k]?.subject,
    }));

    const startItem = initialSkillId ? items.find(it => it.key === initialSkillId) : undefined;
    const effectiveSubject = startItem?.subject || targetSubject;

    // 同一教科を優先グループにする
    const primaryGroup = effectiveSubject
      ? items.filter(it => it.subject === effectiveSubject)
      : items;
    const secondaryGroup = effectiveSubject
      ? items.filter(it => it.subject !== effectiveSubject)
      : [];

    const sortGroup = (group: typeof items, excludeKey?: string) => {
      const filtered = excludeKey ? group.filter(it => it.key !== excludeKey) : group;
      // まずシャッフルしてから retention 昇順ソート（同点はランダムに散らばる）
      const shuffled = shuffleArray(filtered);
      shuffled.sort((a, b) => a.retention - b.retention);
      return shuffled.map(it => it.key);
    };

    const sortedPrimary = startItem
      ? [startItem.key, ...sortGroup(primaryGroup, startItem.key)]
      : sortGroup(primaryGroup);
    const sortedSecondary = sortGroup(secondaryGroup);

    return [...sortedPrimary, ...sortedSecondary];
  }, [initialSkillId, targetSubject]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [boostMessage, setBoostMessage] = useState<string | null>(null);

  const currentKey = orderedKeys[currentIndex] || orderedKeys[0];
  const item: ThemeEnhancement = THEME_ENHANCEMENTS[currentKey] || THEME_ENHANCEMENTS[Object.keys(THEME_ENHANCEMENTS)[0]];

  // 記憶メーター値（ローカルストレージと同期）
  const [retention, setRetention] = useState<number>(() => getMemoryRetention(item.skillId));

  useEffect(() => {
    setRetention(getMemoryRetention(item.skillId));
    setBoostMessage(null);
  }, [item.skillId]);

  const handleFlip = () => {
    sound.playPop();
    setIsFlipped(!isFlipped);
  };

  const handleNext = () => {
    if (currentIndex < orderedKeys.length - 1) {
      sound.playPop();
      setIsFlipped(false);
      setBoostMessage(null);
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      sound.playPop();
      setIsFlipped(false);
      setBoostMessage(null);
      setCurrentIndex(currentIndex - 1);
    }
  };

  // 「🎉 思い出せた！（定着チェック）」ボタン押下時（暗記カード単独の上限は90%、100%は問題演習で達成）
  const handleMastered = (e: React.MouseEvent) => {
    e.stopPropagation();
    sound.playChime();
    fireConfetti();

    // 記憶メーターを +20% 上昇して永続保存（単独上限90%）
    const nextVal = boostMemoryRetention(item.skillId, 20, Date.now(), 90);
    setRetention(nextVal);
    setBoostMessage(`🔥 記憶キープ +20% UP！（現在 ${nextVal}%）`);
    onRetentionUpdated?.();

    // 1秒後に次のカードへ進む
    setTimeout(() => {
      handleNext();
    }, 1000);
  };

  // 「🤔 まだあやしい」ボタン押下時（復習優先度を上げる）
  const handleMissed = (e: React.MouseEvent) => {
    e.stopPropagation();
    sound.playPop();
    const nextVal = recordFlashcardMissed(item.skillId);
    setRetention(nextVal);
    setBoostMessage('🔁 復習リストにマークしたよ！あとでもう一度チェックしよう');
    onRetentionUpdated?.();
    setTimeout(() => {
      handleNext();
    }, 900);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className={styles.modalOverlay}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="要点暗記カード"
      data-testid="flashcard-modal"
    >
      <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
        {/* ヘッダー */}
        <div className={styles.modalHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '20px' }}>⚡</span>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 'bold', color: 'var(--text)' }}>
                  要点暗記カード
                </h3>
                <span style={{ fontSize: '11px', fontWeight: '700', background: 'rgba(0,0,0,0.06)', padding: '2px 6px', borderRadius: '4px', color: 'var(--text-subtle)' }}>
                  トリアージ・カード
                </span>
                <span style={{ fontSize: '11px', fontWeight: '700', background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', padding: '2px 6px', borderRadius: '4px' }} data-testid="smart-priority-badge">
                  🧠 忘れかけ優先
                </span>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
                カードをタップして裏返す（{currentIndex + 1} / {orderedKeys.length} 単元）
              </div>
            </div>
          </div>
          <button className={styles.modalCloseBtn} onClick={onClose} aria-label="閉じる">
            ✕
          </button>
        </div>

        {/* 患者動物バー */}
        <div className={styles.patientBar}>
          <span style={{ fontSize: '22px' }}>{item.patientAnimal.icon}</span>
          <div>
            <strong>{item.patientAnimal.name}</strong>（{item.patientAnimal.role}）
            <div style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>{item.patientAnimal.symptom}</div>
          </div>
        </div>

        {/* 3Dカード反転コンテナ */}
        <div
          className={styles.cardPerspective}
          onClick={handleFlip}
          role="button"
          tabIndex={0}
          aria-label={isFlipped ? 'カードの表面（問題）へ戻す' : 'カードの裏面（答え）を見る'}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleFlip();
            }
          }}
        >
          <div className={`${styles.cardInner} ${isFlipped ? styles.cardFlipped : ''}`}>
            {/* 表面（問題） */}
            <div className={`${styles.cardFace} ${styles.cardFront}`}>
              <div className={styles.tagRow}>
                <span
                  className={styles.fieldBadge}
                  style={{ color: item.fieldColor, background: item.fieldBg }}
                  data-testid="flashcard-subject-badge"
                >
                  {item.subjectLabel}
                </span>
                <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
                  🌱 記憶キープ: <strong data-testid="flashcard-retention-val">{retention}%</strong>
                </span>
              </div>

              <div style={{ padding: '16px 0' }}>
                <div style={{ fontSize: '13px', color: 'var(--primary)', fontWeight: 'bold', marginBottom: '8px' }}>
                  【問題】頭の中でパッと思い出せるかな？
                </div>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--text)', lineHeight: '1.5' }}>
                  {item.flashCard.question}
                </div>
              </div>

              <div className={styles.flipHint}>
                👆 タップして【答えと獣医ポイント】を見る
              </div>
            </div>

            {/* 裏面（解答 & 暗記コツ） */}
            <div className={`${styles.cardFace} ${styles.cardBack}`}>
              <div>
                <div style={{ fontSize: '13px', color: '#db2777', fontWeight: 'bold', marginBottom: '4px' }}>
                  ✨ ズバリ解答！
                </div>
                <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text)', lineHeight: '1.5' }}>
                  {item.flashCard.answer}
                </div>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.85)', padding: '10px 12px', borderRadius: '10px', textAlign: 'left', border: '1px solid #fed7aa' }}>
                <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#b45309', marginBottom: '2px' }}>
                  💡 {item.flashCard.tip}
                </div>
                <div style={{ fontSize: '14px', color: '#64748b', lineHeight: '1.5' }}>
                  🎯 <strong>入試の急所:</strong> {item.flashCard.examPoint}
                </div>
              </div>

              {boostMessage && (
                <div
                  style={{
                    background: '#dcfce7',
                    color: '#15803d',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    fontWeight: 'bold',
                    fontSize: '13px',
                    animation: 'pulse 1s infinite',
                  }}
                  data-testid="boost-success-message"
                >
                  {boostMessage}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center', width: '100%', marginTop: '6px' }}>
                <div style={{ display: 'flex', gap: '8px', width: '100%', maxWidth: '340px' }}>
                  <button
                    type="button"
                    onClick={handleMissed}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                      padding: '10px 12px',
                      minHeight: '40px',
                      flex: 1,
                      borderRadius: 'var(--radius-pill)',
                      background: '#fff7ed',
                      color: '#c2410c',
                      border: '1.5px solid #fdba74',
                      fontWeight: 'bold',
                      fontSize: '12px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      boxSizing: 'border-box',
                    }}
                    data-testid="flashcard-missed-btn"
                  >
                    <span>🤔</span>
                    <span>まだあやしい</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleMastered}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                      padding: '10px 12px',
                      minHeight: '40px',
                      flex: 1.4,
                      borderRadius: 'var(--radius-pill)',
                      background: '#10b981',
                      color: '#ffffff',
                      fontWeight: 'bold',
                      fontSize: '12px',
                      boxShadow: '0 3px 8px rgba(16, 185, 129, 0.3)',
                      cursor: 'pointer',
                      border: 'none',
                      whiteSpace: 'nowrap',
                      boxSizing: 'border-box',
                    }}
                    data-testid="flashcard-remembered-btn"
                  >
                    <span>🎉</span>
                    <span>思い出せた！</span>
                  </button>
                </div>

                {onStartFocusSession && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      sound.playChime();
                      onStartFocusSession(item.skillId);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '10px 18px',
                      minHeight: '40px',
                      width: '100%',
                      maxWidth: '340px',
                      borderRadius: 'var(--radius-pill)',
                      background: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
                      color: '#ffffff',
                      fontWeight: 'bold',
                      fontSize: '13px',
                      boxShadow: '0 3px 8px rgba(219, 39, 119, 0.35)',
                      cursor: 'pointer',
                      border: 'none',
                      whiteSpace: 'nowrap',
                      boxSizing: 'border-box',
                    }}
                    data-testid="flashcard-start-focus-btn"
                  >
                    <span>🎯</span>
                    <span>この症例を特訓してLvアップ！ ❯</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 下部ナビゲーション */}
        <div className={styles.actionRow}>
          <button
            className={styles.navBtn}
            onClick={handlePrev}
            disabled={currentIndex === 0}
          >
            ← 前の症例
          </button>
          <button
            className={styles.navBtn}
            onClick={handleNext}
            disabled={currentIndex === orderedKeys.length - 1}
          >
            次の症例 →
          </button>
        </div>
      </div>
    </div>
  );
};
