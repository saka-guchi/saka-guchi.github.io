import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/appStore';
import { db } from '../db';
import { APP_VERSION, BUILD_TIMESTAMP, clearCacheAndReload } from '../version';
import { checkForAppUpdate, applyAppUpdate, type UpdateCheckResult } from '../utils/version-checker';
import { clearAllMentalCareData } from '../utils/mental-care';
import { getDaysUntilExam } from '../utils/countdown-helper';
import {
  BACKFILL_FLAG_KEY,
  backfillQuestionStatsIfNeeded,
  refreshQuestionStatsCache,
} from '../utils/question-stats-store';
import styles from './SettingsPage.module.css';

/**
 * バックアップ・復元対象となる学習系 localStorage キーのホワイトリスト判定
 * ※こころの記録（jvet:private:* / jvet:shared:* / jvet:meta:* / 旧junior_vet_mental_*）は
 *   プライバシー保護・PIN改ざん防止のため対象外
 */
export function isBackupTargetLocalStorageKey(key: string): boolean {
  if (!key || key.startsWith('junior_vet_mental_')) return false;
  return (
    key.startsWith('junior_vet_') ||
    key === 'vet_exam_settings' ||
    key.startsWith('jvet:school-advice-checks:') ||
    key.startsWith('jvet:final-challenge-') ||
    key === 'jvet:daily-session-paused' ||
    key.startsWith('jvet:refbook-paused:')
  );
}

export const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { settings, updateSettings } = useAppStore();
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [resetStep, setResetStep] = useState(0);
  const [mentalResetStep, setMentalResetStep] = useState(0);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [checkResult, setCheckResult] = useState<UpdateCheckResult | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() =>
    localStorage.getItem('junior_vet_last_backup_at')
  );

  const handleCheckUpdate = async () => {
    setIsCheckingUpdate(true);
    setCheckResult(null);
    const res = await checkForAppUpdate();
    setCheckResult(res);
    setIsCheckingUpdate(false);
  };

  // 学習履歴の書き出し（バックアップ保存）
  const handleExportHistory = async () => {
    try {
      const attempts = await db.attempts.toArray();
      const masteries = await db.masteries.toArray();
      const reviewSchedules = await db.reviewSchedules.toArray();
      const dailySessions = await db.dailySessions.toArray();
      const finalChallengeResults = await db.finalChallengeResults.toArray();
      const questionStats = await db.questionStats.toArray();

      // localStorage内の記憶定着メーター・動物スタンプ・学習系jvet:*・設定もバックアップ
      // ※こころの記録（jvet:private:* / jvet:shared:* / jvet:meta:* / 旧junior_vet_mental_*）はプライバシー保護のため対象外
      const localData: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (isBackupTargetLocalStorageKey(key)) {
          const val = localStorage.getItem(key);
          if (val !== null) localData[key] = val;
        }
      }

      const data = {
        app: 'junior-vet-exam-chart',
        version: APP_VERSION,
        exportedAt: new Date().toISOString(),
        attempts,
        masteries,
        reviewSchedules,
        dailySessions,
        finalChallengeResults,
        questionStats,
        localData,
      };

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const jstDateStr = new Intl.DateTimeFormat('ja-JP', {
        timeZone: 'Asia/Tokyo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date()).replace(/\//g, '-');
      a.href = url;
      a.download = `junior-vet-backup-${jstDateStr}.json`;
      a.click();
      URL.revokeObjectURL(url);
      const nowIso = new Date().toISOString();
      localStorage.setItem('junior_vet_last_backup_at', nowIso);
      setLastBackupAt(nowIso);
      setBackupStatus(`✅ バックアップを書き出しました（解答記録: ${attempts.length}問, 習得度: ${masteries.length}テーマ）`);
    } catch (err: any) {
      setBackupStatus(`❌ バックアップの書き出しに失敗しました: ${err.message}`);
    }
  };

  // 学習履歴の取り込み（バックアップから復元）
  const handleImportHistory = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setBackupStatus('⏳ バックアップファイルを読み込み中...');
      const text = typeof file.text === 'function'
        ? await file.text()
        : await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(reader.error || new Error('ファイルの読み込みに失敗しました'));
            reader.readAsText(file);
          });
      const data = JSON.parse(text);

      if (!data || typeof data !== 'object') {
        throw new Error('JSONファイルの形式が正しくありません。');
      }

      let restoredAttempts = 0;
      let restoredMasteries = 0;

      // IndexedDBの復元（トランザクション内で既存クリア→書き込みし、++id衝突・部分書き込みを防止）
      await db.transaction(
        'rw',
        [
          db.attempts,
          db.masteries,
          db.reviewSchedules,
          db.dailySessions,
          db.finalChallengeResults,
          db.questionStats,
        ],
        async () => {
          if (Array.isArray(data.attempts)) {
            await db.attempts.clear();
            if (data.attempts.length > 0) {
              await db.attempts.bulkPut(data.attempts);
              restoredAttempts = data.attempts.length;
            }
          }
          if (Array.isArray(data.masteries)) {
            await db.masteries.clear();
            if (data.masteries.length > 0) {
              await db.masteries.bulkPut(data.masteries);
              restoredMasteries = data.masteries.length;
            }
          }
          if (Array.isArray(data.reviewSchedules)) {
            await db.reviewSchedules.clear();
            if (data.reviewSchedules.length > 0) {
              await db.reviewSchedules.bulkPut(data.reviewSchedules);
            }
          }
          if (Array.isArray(data.dailySessions)) {
            await db.dailySessions.clear();
            if (data.dailySessions.length > 0) {
              await db.dailySessions.bulkPut(data.dailySessions);
            }
          }
          if (Array.isArray(data.finalChallengeResults)) {
            await db.finalChallengeResults.clear();
            if (data.finalChallengeResults.length > 0) {
              await db.finalChallengeResults.bulkPut(data.finalChallengeResults);
            }
          }
          if (Array.isArray(data.questionStats)) {
            await db.questionStats.clear();
            if (data.questionStats.length > 0) {
              await db.questionStats.bulkPut(data.questionStats);
            }
          }
        }
      );

      // localStorage（記憶定着メーター・動物シール・設定・学習系jvet:*）の復元
      // 既存学習キーのゴミ残留を防ぎつつ、ホワイトリスト外（PIN・private等）の上書きを遮断
      if (data.localData && typeof data.localData === 'object') {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const existingKey = localStorage.key(i);
          if (existingKey && isBackupTargetLocalStorageKey(existingKey)) {
            keysToRemove.push(existingKey);
          }
        }
        keysToRemove.forEach(k => localStorage.removeItem(k));

        for (const [key, val] of Object.entries(data.localData)) {
          if (typeof val === 'string' && isBackupTargetLocalStorageKey(key)) {
            localStorage.setItem(key, val);
            if (key === 'vet_exam_settings') {
              try {
                const parsedSettings = JSON.parse(val);
                if (parsedSettings && typeof parsedSettings === 'object') {
                  updateSettings(parsedSettings);
                }
              } catch {
                // ignore malformed settings
              }
            }
          }
        }
      }

      // 問題別統計・忘却曲線（questionStats）のバックフィル（旧バックアップJSON互換あり）
      if (Array.isArray(data.questionStats) && data.questionStats.length > 0) {
        localStorage.setItem(BACKFILL_FLAG_KEY, '1');
      } else {
        localStorage.removeItem(BACKFILL_FLAG_KEY);
        await backfillQuestionStatsIfNeeded({ forceRebuild: true });
      }
      await refreshQuestionStatsCache();

      // 各画面へ即時同期イベントを通知
      window.dispatchEvent(new CustomEvent('memory-retention-updated'));
      window.dispatchEvent(new CustomEvent('skill-stage-updated'));
      window.dispatchEvent(new CustomEvent('junior-vet-points-updated'));
      window.dispatchEvent(new CustomEvent('school-advice-updated'));
      window.dispatchEvent(new CustomEvent('study-streak-updated'));

      setBackupStatus(
        `🎉 復元が完了しました！（解答記録: ${restoredAttempts}件, 習得度: ${restoredMasteries}テーマ）`
      );
    } catch (err: any) {
      setBackupStatus(`❌ 復元に失敗しました: ${err.message || 'データ形式が不正です'}`);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  
  // こころの記録の初期化
  const handleClearMentalCare = () => {
    if (mentalResetStep === 0) {
      setMentalResetStep(1);
    } else if (mentalResetStep === 1) {
      clearAllMentalCareData();
      setMentalResetStep(0);
      setBackupStatus('⚠️ こころの記録（相談室・見守りデータ・PIN）をすべて削除しました。');
    }
  };

  // 学習履歴の初期化
  const handleResetHistory = async () => {
    if (resetStep === 0) {
      setResetStep(1);
    } else if (resetStep === 1) {
      await db.attempts.clear();
      await db.masteries.clear();
      await db.reviewSchedules.clear();
      await db.dailySessions.clear();
      await db.finalChallengeResults.clear();
      await db.questionStats.clear();

      // localStorage内の学習関連キーを漏れなくリセット（こころの記録・設定・テーマは保持）
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (
          k &&
          (k.startsWith('junior_vet_memory_retention_') ||
            k.startsWith('junior_vet_skill_stage_') ||
            k.startsWith('junior_vet_refbook_') ||
            k.startsWith('junior_vet_points') ||
            k === BACKFILL_FLAG_KEY ||
            k === 'junior_vet_earned_stamps' ||
            k === 'junior_vet_study_streak' ||
            k === 'junior_vet_last_study_date' ||
            k === 'junior_vet_question_reports' ||
            k === 'junior_vet_parent_action_checklist' ||
            k === 'junior_vet_reward_goal' ||
            k === 'junior_vet_reward_achieved' ||
            k.startsWith('jvet:school-advice-checks:') ||
            k === 'jvet:daily-session-paused' ||
            k.startsWith('jvet:refbook-paused:') ||
            k.startsWith('jvet:final-challenge-'))
        ) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
      await refreshQuestionStatsCache();
      window.dispatchEvent(new CustomEvent('memory-retention-updated'));
      window.dispatchEvent(new CustomEvent('skill-stage-updated'));
      window.dispatchEvent(new CustomEvent('junior-vet-points-updated'));
      window.dispatchEvent(new CustomEvent('school-advice-updated'));
      window.dispatchEvent(new CustomEvent('study-streak-updated'));

      setResetStep(0);
      setBackupStatus('⚠️ 学習履歴・カルテ進度をすべて初期化しました。');
    }
  };

  return (
    <div className={styles.container} data-testid="settings-page">
      <header className={styles.header}>
        <button className={styles.iconBtn} onClick={() => navigate('/')} aria-label="戻る" data-testid="settings-back-btn">
          ←
        </button>
        <h1 className={styles.title}>設定</h1>
        <div style={{ width: '48px' }} />
      </header>

      <main className={styles.content}>
        {/* 学習設定 */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>学習の調整</h2>

          <div className={styles.settingRow}>
            <div>
              <label htmlFor="recall-delay-select">
                <strong>思い出す待ち時間</strong>
              </label>
              <div className={styles.subLabel}>選択肢を出すまでの考慮時間</div>
            </div>
            <select
              id="recall-delay-select"
              name="recallDelaySeconds"
              value={String(settings.recallDelaySeconds)}
              onChange={e => {
                const val = e.target.value === 'auto' ? 'auto' : Number(e.target.value);
                updateSettings({ recallDelaySeconds: val as any });
              }}
              className={styles.selectInput}
              data-testid="recall-delay-select"
            >
              <option value="auto">自動（おすすめ）</option>
              <option value="3">3 秒</option>
              <option value="5">5 秒</option>
              <option value="8">8 秒</option>
              <option value="10">10 秒</option>
              <option value="0">0 秒（すぐに選択肢）</option>
            </select>
          </div>

          <div className={styles.settingRow}>
            <div>
              <label htmlFor="target-exam-date-input">
                <strong>🎯 目標受験日</strong>
              </label>
              <div className={styles.subLabel}>入試本番までのカウントダウン基準日</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                id="target-exam-date-input"
                name="targetExamDate"
                type="date"
                value={settings.targetExamDate || '2027-02-01'}
                onChange={e => updateSettings({ targetExamDate: e.target.value })}
                className={styles.selectInput}
                data-testid="target-exam-date-input"
              />
              <span style={{ fontSize: '13px', color: 'var(--primary)', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                あと {getDaysUntilExam(settings.targetExamDate)} 日！
              </span>
            </div>
          </div>

          <div className={styles.settingRow}>
            <div>
              <label htmlFor="daily-count-select">
                <strong>1日の学習問題数</strong>
              </label>
              <div className={styles.subLabel}>日々の自動選定される問題数</div>
            </div>
            <select
              id="daily-count-select"
              name="dailyQuestionCount"
              value={settings.dailyQuestionCount}
              onChange={e => updateSettings({ dailyQuestionCount: Number(e.target.value) as any })}
              className={styles.selectInput}
              data-testid="daily-count-select"
            >
              <option value="5">5 問（軽め）</option>
              <option value="10">10 問（標準）</option>
              <option value="15">15 問（しっかり）</option>
            </select>
          </div>

          <div className={styles.settingRow}>
            <div>
              <label htmlFor="font-size-select">
                <strong>文字の大きさ</strong>
              </label>
            </div>
            <select
              id="font-size-select"
              name="fontSize"
              value={settings.fontSize}
              onChange={e => updateSettings({ fontSize: e.target.value as any })}
              className={styles.selectInput}
            >
              <option value="standard">標準</option>
              <option value="large">やや大きめ</option>
              <option value="larger">大</option>
            </select>
          </div>

          <div className={styles.settingRow}>
            <div>
              <label htmlFor="sound-enabled-checkbox">
                <strong>効果音</strong>
              </label>
            </div>
            <input
              id="sound-enabled-checkbox"
              name="soundEnabled"
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={e => updateSettings({ soundEnabled: e.target.checked })}
              className={styles.toggleCheckbox}
            />
          </div>
        </section>

        {/* アプリ・バージョン情報 */}
        <section className={styles.section} data-testid="app-version-section">
          <h2 className={styles.sectionTitle}>ℹ️ アプリ・バージョン情報</h2>
          <div style={{ background: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: '12px', padding: '16px', marginTop: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '8px', fontSize: '14px', marginBottom: '14px' }}>
              <span style={{ color: 'var(--text-subtle)' }}>バージョン:</span>
              <strong data-testid="app-version-value">v{APP_VERSION}</strong>

              <span style={{ color: 'var(--text-subtle)' }}>ビルド日時:</span>
              <span data-testid="build-timestamp-value" style={{ fontFamily: 'monospace' }}>{BUILD_TIMESTAMP}</span>

              <span style={{ color: 'var(--text-subtle)' }}>状態:</span>
              <span style={{ color: 'var(--success)', fontWeight: 'bold' }}>● 稼働中（PWA対応）</span>
            </div>

            <p style={{ fontSize: '14px', color: 'var(--text-subtle)', margin: '0 0 12px 0', lineHeight: '1.5' }}>
              💡 アプリはネットワーク接続時に最新バージョンがないか自動確認します。手動で確認したい場合や、画面の更新が反映されない場合は下のボタンをご利用ください。
            </p>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                className={styles.actionBtn}
                onClick={handleCheckUpdate}
                disabled={isCheckingUpdate}
                data-testid="settings-check-update-btn"
                style={{ background: 'var(--surface)', color: 'var(--primary)', border: '1.5px solid var(--primary)', fontWeight: 'bold', fontSize: '13px' }}
              >
                {isCheckingUpdate ? '⏳ 最新版を確認中...' : '🔄 新規バージョンをチェック'}
              </button>

              <button
                className={styles.actionBtn}
                onClick={async () => {
                  setIsClearingCache(true);
                  await clearCacheAndReload();
                }}
                disabled={isClearingCache}
                data-testid="clear-cache-btn"
                style={{ background: 'var(--primary)', color: 'white', border: 'none', fontWeight: 'bold', fontSize: '13px' }}
              >
                {isClearingCache ? '⏳ キャッシュ削除＆リロード中...' : '🧹 キャッシュを削除して最新版に更新'}
              </button>
            </div>

            {checkResult && (
              <div
                style={{
                  marginTop: '12px',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: 'bold',
                  background: checkResult.hasUpdate
                    ? '#fdf4ff'
                    : !checkResult.isOnline
                    ? '#fffbeb'
                    : '#f0fdf4',
                  color: checkResult.hasUpdate
                    ? '#86198f'
                    : !checkResult.isOnline
                    ? '#b45309'
                    : '#166534',
                  border: checkResult.hasUpdate
                    ? '1.5px solid #d946ef'
                    : !checkResult.isOnline
                    ? '1px solid #fde68a'
                    : '1px solid #bbf7d0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  flexWrap: 'wrap',
                }}
                data-testid="settings-update-result-box"
              >
                <div>
                  {checkResult.hasUpdate ? (
                    <span>🚀 新しいバージョン（v{checkResult.latestVersion}）が見つかりました！</span>
                  ) : !checkResult.isOnline ? (
                    <span>⚠️ オフラインのため確認できませんでした。インターネット接続をご確認ください。</span>
                  ) : (
                    <span>✅ 現在お使いのバージョンは最新です（v{checkResult.currentVersion}）。</span>
                  )}
                </div>

                {checkResult.hasUpdate && (
                  <button
                    onClick={() => applyAppUpdate()}
                    style={{
                      background: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
                      color: '#ffffff',
                      border: 'none',
                      padding: '6px 14px',
                      borderRadius: '999px',
                      cursor: 'pointer',
                      fontWeight: '800',
                      fontSize: '12px',
                      boxShadow: '0 2px 8px rgba(219, 39, 119, 0.3)',
                    }}
                    data-testid="settings-apply-update-btn"
                  >
                    今すぐバージョンアップ ❯
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 履歴の保存とバックアップ・復元 */}
        <section className={styles.section} data-testid="backup-section">
          <h2 className={styles.sectionTitle}>💾 学習履歴のバックアップと復元</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-subtle)', margin: '8px 0 12px 0', lineHeight: '1.5' }}>
            別の端末（iPadやPCなど）への引き継ぎや、ブラウザのキャッシュ削除前の退避用として、学習進度（カルテの解答記録・習得度）をファイルに書き出し・復元できます。
          </p>
          {(() => {
            const daysSinceBackup = lastBackupAt
              ? Math.floor((Date.now() - new Date(lastBackupAt).getTime()) / (1000 * 60 * 60 * 24))
              : null;
            const formattedLastBackup = lastBackupAt
              ? new Intl.DateTimeFormat('ja-JP', {
                  timeZone: 'Asia/Tokyo',
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                }).format(new Date(lastBackupAt))
              : null;
            const needsReminder = daysSinceBackup === null || daysSinceBackup >= 14;
            return (
              <div
                style={{
                  background: needsReminder ? '#fffbeb' : '#f0fdf4',
                  border: `1px solid ${needsReminder ? '#fde68a' : '#bbf7d0'}`,
                  borderRadius: '8px',
                  padding: '8px 12px',
                  fontSize: '12px',
                  color: needsReminder ? '#92400e' : '#166534',
                  marginBottom: '12px',
                  lineHeight: 1.5,
                }}
                data-testid="backup-status-reminder"
              >
                {formattedLastBackup ? (
                  <>
                    🕒 最終バックアップ: <strong>{formattedLastBackup}</strong>（JST）
                    {daysSinceBackup !== null && daysSinceBackup >= 14 && (
                      <span> — {daysSinceBackup}日経過しています。念のため書き出しをおすすめします。</span>
                    )}
                  </>
                ) : (
                  <>💡 まだバックアップを作成していません。Safari等の自動削除対策として定期的な書き出しをおすすめします。</>
                )}
              </div>
            );
          })()}
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 14px', fontSize: '12px', color: '#64748b', marginBottom: '16px', lineHeight: '1.5' }}>
            🔒 <strong>プライバシーに関する重要なお知らせ:</strong><br />
            お子さんのプライバシー保護のため、こころの記録（相談室のモヤモヤ・お天気・見守りデータ・保護者PIN）は、バックアップファイルおよび学習履歴の初期化には<strong>含まれません</strong>。
          </div>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button className={styles.actionBtn} onClick={handleExportHistory} data-testid="export-history-btn">
              📥 履歴を書き出し（バックアップ保存）
            </button>

            <label
              className={styles.actionBtn}
              style={{
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                background: 'var(--primary)',
                color: '#ffffff',
                border: 'none',
                fontWeight: 'bold',
              }}
              data-testid="import-history-label"
            >
              📤 履歴を取り込み（復元）
              <input
                id="import-history-file-input"
                name="importHistoryFile"
                type="file"
                accept=".json"
                onChange={handleImportHistory}
                style={{ display: 'none' }}
                data-testid="import-history-input"
              />
            </label>

            <button
              className={`${styles.actionBtn} ${resetStep > 0 ? styles.dangerBtn : ''}`}
              onClick={handleResetHistory}
              data-testid="reset-history-btn"
            >
              {resetStep === 0 ? '⚠️ 学習履歴を初期化' : '本当に初期化しますか？（タップで確定）'}
            </button>
            <button
              className={`${styles.actionBtn} ${mentalResetStep > 0 ? styles.dangerBtn : ''}`}
              onClick={handleClearMentalCare}
              style={{ borderColor: mentalResetStep > 0 ? '#ef4444' : '#cbd5e1' }}
              data-testid="clear-mental-care-btn"
            >
              {mentalResetStep === 0 ? '🗑️ こころの記録を初期化' : 'こころの記録を全削除しますか？（タップで確定）'}
            </button>
          </div>

          {backupStatus && (
            <div
              style={{
                marginTop: '12px',
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                lineHeight: '1.5',
                background: backupStatus.includes('❌') ? '#FEF2F2' : backupStatus.includes('⚠️') ? '#FFFBEB' : '#F0FDF4',
                border: backupStatus.includes('❌') ? '1px solid #FECACA' : backupStatus.includes('⚠️') ? '1px solid #FDE68A' : '1px solid #BBF7D0',
                color: backupStatus.includes('❌') ? '#DC2626' : backupStatus.includes('⚠️') ? '#D97706' : '#16A34A',
              }}
              data-testid="backup-status-box"
            >
              {backupStatus}
            </div>
          )}
        </section>

        {/* ページフッターのバージョン表記 */}
        <div style={{ textAlign: 'center', marginTop: '24px', paddingBottom: '16px', fontSize: '12px', color: 'var(--text-subtle)' }}>
          みならい獣医さんの中学受験カルテ v{APP_VERSION} ({BUILD_TIMESTAMP})
        </div>
      </main>
    </div>
  );
};

