import { THEME_ENHANCEMENTS } from '../data/vet-curriculum-enhancement';
import { calculateDecayedValue } from '../domain/forgetting-curve';
import { getSkillLatestAttemptAt, getSkillStatRetention } from './question-stats-store';

const STORAGE_PREFIX = 'junior_vet_memory_retention_';
const TS_STORAGE_PREFIX = 'junior_vet_memory_retention_ts_';
const MISSED_TS_STORAGE_PREFIX = 'junior_vet_memory_missed_ts_';
const BOOST_STABILITY_DAYS = 3; // 暗記カード等の一時ブーストは S=3日 で緩やかに減衰

/**
 * localStorage に保存された手動ブースト値の時間減衰済み定着率を返す
 */
function getDecayedLocalBoostRetention(skillId: string, nowMs: number): number {
  try {
    const saved = localStorage.getItem(`${STORAGE_PREFIX}${skillId}`);
    if (saved === null) return 0;
    const baseVal = parseInt(saved, 10);
    if (isNaN(baseVal) || baseVal <= 0) return 0;

    const clampedBase = Math.min(100, Math.max(0, baseVal));
    const tsKey = `${TS_STORAGE_PREFIX}${skillId}`;
    const savedTs = localStorage.getItem(tsKey);

    if (savedTs === null) {
      // 既存データ（タイムスタンプ未保存）は初回読み込み時に現在時刻を補完して急落を防ぐ
      localStorage.setItem(tsKey, String(nowMs));
      return clampedBase;
    }

    const parsedTs = parseInt(savedTs, 10);
    if (isNaN(parsedTs)) {
      localStorage.setItem(tsKey, String(nowMs));
      return clampedBase;
    }

    return calculateDecayedValue(clampedBase, parsedTs, BOOST_STABILITY_DAYS, nowMs);
  } catch {
    return 0;
  }
}

/**
 * スキルごとの記憶定着メーター値（0〜100%）を取得する
 * 合成方式: Math.max(問題統計の平均 R(t), 減衰済み暗記カードブースト)
 * ただし、直近の問題演習より新しい「暗記カードでまだあやしい」記録がある場合は
 * 復習優先度を正しく反映するため上限を制限する
 */
export function getMemoryRetention(skillId: string, nowMs: number = Date.now()): number {
  const statRetention = getSkillStatRetention(skillId, nowMs);
  const boostRetention = getDecayedLocalBoostRetention(skillId, nowMs);

  try {
    const missedTsRaw = localStorage.getItem(`${MISSED_TS_STORAGE_PREFIX}${skillId}`);
    if (missedTsRaw) {
      const missedTs = parseInt(missedTsRaw, 10);
      const latestAttemptAt = getSkillLatestAttemptAt(skillId);
      if (!isNaN(missedTs) && missedTs >= latestAttemptAt) {
        const capped = Math.min(statRetention > 0 ? statRetention : boostRetention, Math.max(10, boostRetention));
        return Math.min(100, Math.max(0, capped));
      }
    }
  } catch {
    // ignore
  }

  return Math.min(100, Math.max(0, Math.max(statRetention, boostRetention)));
}

/**
 * 暗記カードや問題正解時に記憶定着メーターを上昇させる
 * @param skillId スキルID
 * @param boostAmount 上昇幅（デフォルト: +20%）
 * @param nowMs 現在時刻（テスト用オプション）
 * @returns 更新後の定着率 (0〜100%)
 */
export function boostMemoryRetention(
  skillId: string,
  boostAmount: number = 20,
  nowMs: number = Date.now(),
  maxCap: number = 100
): number {
  const current = getMemoryRetention(skillId, nowMs);
  const effectiveCap = Math.max(current, Math.min(100, maxCap));
  const next = Math.min(effectiveCap, current + boostAmount);

  try {
    localStorage.removeItem(`${MISSED_TS_STORAGE_PREFIX}${skillId}`);
    localStorage.setItem(`${STORAGE_PREFIX}${skillId}`, String(next));
    localStorage.setItem(`${TS_STORAGE_PREFIX}${skillId}`, String(nowMs));
    // 他のコンポーネント（HomePageなど）へ変更を即時通知
    window.dispatchEvent(
      new CustomEvent('memory-retention-updated', { detail: { skillId, retention: next } })
    );
  } catch {
    // ignore
  }

  return next;
}

/**
 * 暗記カードで「まだあやしい」を選んだ際に記憶ブーストを下げて復習優先度を高める
 */
export function recordFlashcardMissed(skillId: string, nowMs: number = Date.now()): number {
  const current = getMemoryRetention(skillId, nowMs);
  const next = Math.max(10, Math.min(current, 40) - 10);
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${skillId}`, String(next));
    localStorage.setItem(`${TS_STORAGE_PREFIX}${skillId}`, String(nowMs));
    localStorage.setItem(`${MISSED_TS_STORAGE_PREFIX}${skillId}`, String(nowMs));
    window.dispatchEvent(
      new CustomEvent('memory-retention-updated', { detail: { skillId, retention: next } })
    );
  } catch {
    // ignore
  }
  return next;
}

/**
 * 全スキルの記憶定着率マップを一括取得
 */
export function getAllMemoryRetentions(nowMs: number = Date.now()): Record<string, number> {
  const map: Record<string, number> = {};
  for (const skillId of Object.keys(THEME_ENHANCEMENTS)) {
    map[skillId] = getMemoryRetention(skillId, nowMs);
  }
  return map;
}
