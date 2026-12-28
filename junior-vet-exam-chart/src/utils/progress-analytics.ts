import { db } from '../db';
import { ALL_PROGRESS_SKILLS } from '../data/all-skills';
import { getMemoryRetention } from './memory-retention';

const STREAK_STORAGE_KEY = 'junior_vet_study_streak';
const LAST_STUDY_DATE_KEY = 'junior_vet_last_study_date';

/**
 * 日本時間（Asia/Tokyo）の YYYY-MM-DD 形式の日付文字列を生成する
 */
export function getJstDateString(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const yyyy = parts.find(p => p.type === 'year')?.value;
  const mm = parts.find(p => p.type === 'month')?.value;
  const dd = parts.find(p => p.type === 'day')?.value;

  return `${yyyy}-${mm}-${dd}`;
}

/**
 * 合格カルテ完成度（0〜100%）を計算する
 * 全37テーマの記憶定着メーター（忘却メーター）の平均値から算出
 */
export function calculateExamChartCompletion(): number {
  if (ALL_PROGRESS_SKILLS.length === 0) return 0;
  const total = ALL_PROGRESS_SKILLS.reduce((sum, skill) => {
    return sum + getMemoryRetention(skill.id);
  }, 0);
  return Math.round(total / ALL_PROGRESS_SKILLS.length);
}

/**
 * 連続学習日数（ストリーク）を算出する
 * データベースの dailySessions / attempts および localStorage の記録から厳密に判定
 */
/**
 * JST基準で指定した日付文字列（YYYY-MM-DD）の N 日前/後の日付文字列を計算する
 */
export function getShiftedJstDateString(dateStr: string, dayOffset: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  date.setUTCDate(date.getUTCDate() + dayOffset);
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export async function calculateStreakDays(): Promise<number> {
  try {
    const todayJst = getJstDateString(new Date());
    const yesterdayJst = getShiftedJstDateString(todayJst, -1);

    const completedDates = new Set<string>();

    // 1. IndexedDB: dailySessions（診察トレーニング）
    try {
      const sessions = await db.dailySessions.toArray();
      for (const s of sessions) {
        if (s.completed && s.date) {
          completedDates.add(s.date);
        }
      }
    } catch {}

    // 2. IndexedDB: attempts（問題解答履歴）
    try {
      const attempts = await db.attempts.toArray();
      for (const a of attempts) {
        if (a.timestamp) {
          completedDates.add(getJstDateString(new Date(a.timestamp)));
        }
      }
    } catch {}

    // 3. IndexedDB: finalChallengeResults（獣医師チャレンジ認定試験）
    try {
      const exams = await db.finalChallengeResults.toArray();
      for (const e of exams) {
        if (e.timestamp) {
          completedDates.add(getJstDateString(new Date(e.timestamp)));
        }
      }
    } catch {}

    // 4. localStorage: junior_vet_points_daily（元気のもと日別獲得履歴）
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const savedPoints = localStorage.getItem('junior_vet_points_daily');
        if (savedPoints) {
          const map = JSON.parse(savedPoints);
          for (const d of Object.keys(map)) {
            if (map[d] > 0) completedDates.add(d);
          }
        }
      } catch {}

      // 5. localStorage: LAST_STUDY_DATE_KEY
      const lastDate = localStorage.getItem(LAST_STUDY_DATE_KEY);
      if (lastDate) {
        completedDates.add(lastDate);
      }
    }

    // 学習履歴が全くない場合
    if (completedDates.size === 0) {
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved = localStorage.getItem(STREAK_STORAGE_KEY);
        return saved ? parseInt(saved, 10) || 0 : 0;
      }
      return 0;
    }

    // 今日または昨日学習したかチェック（途切れていないか）
    const hasStudiedToday = completedDates.has(todayJst);
    const hasStudiedYesterday = completedDates.has(yesterdayJst);

    if (!hasStudiedToday && !hasStudiedYesterday) {
      // 連続学習が途切れている
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(STREAK_STORAGE_KEY, '0');
      }
      return 0;
    }

    // 遡って何日連続しているかを厳密にカウント
    let streak = 0;
    let checkDateStr = hasStudiedToday ? todayJst : yesterdayJst;

    while (completedDates.has(checkDateStr)) {
      streak++;
      checkDateStr = getShiftedJstDateString(checkDateStr, -1);
    }

    // localStorageへ最新値をキャッシュ
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(STREAK_STORAGE_KEY, String(streak));
    }
    return streak;
  } catch {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = localStorage.getItem(STREAK_STORAGE_KEY);
      return saved ? parseInt(saved, 10) || 1 : 1;
    }
    return 1;
  }
}

/**
 * 今日の学習完了を記録し、ストリークを更新する
 */
export async function recordDailyStudyCompleted(): Promise<number> {
  const todayJst = getJstDateString(new Date());
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(LAST_STUDY_DATE_KEY, todayJst);
  }

  const streak = await calculateStreakDays();
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(STREAK_STORAGE_KEY, String(streak));
  }

  // ホーム画面等へ即時通知
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('study-streak-updated', { detail: { streak } }));
  }
  return streak;
}

export interface TodayStudyStats {
  questionCount: number;
  studyMinutes: number;
  accuracy: number;
  streakDays: number;
  totalAttempts: number;
  totalMinutes: number;
}

/**
 * 本日の学習量（推定時間、解答数、正答率、連続日数、累計）を集計する
 * 通常の診察・症例特訓（attempts / dailySessions）に加え、獣医師チャレンジ（finalChallengeResults）も合算する
 */
export async function getTodayStudyStats(): Promise<TodayStudyStats> {
  try {
    const todayJst = getJstDateString(new Date());

    const [sessions, attempts, exams, streakDays] = await Promise.all([
      db.dailySessions.toArray(),
      db.attempts.toArray(),
      db.finalChallengeResults.toArray(),
      calculateStreakDays(),
    ]);

    // 今日のセッション
    const todaySession = sessions.find(s => s.date === todayJst);
    const sessionCount = todaySession?.questionIds?.length || 0;

    // 今日のattempts
    const todayAttempts = attempts.filter(a => a.timestamp && getJstDateString(new Date(a.timestamp)) === todayJst);
    const attemptCount = todayAttempts.length;

    // 今日の過去問本番（獣医師チャレンジ）
    const todayExams = exams.filter(e => e.timestamp && getJstDateString(new Date(e.timestamp)) === todayJst);
    const todayExamSlotCount = todayExams.reduce(
      (sum, e) => sum + Object.keys(e.questionScores || {}).length,
      0
    );
    const todayExamCorrectCount = todayExams.reduce(
      (sum, e) => sum + Object.values(e.questionScores || {}).filter(s => s.isCorrect).length,
      0
    );
    const estimateExamMs = (slotCount: number) =>
      slotCount > 0 ? Math.min(45 * 60000, Math.max(10 * 60000, slotCount * 90000)) : 0;

    const baseQuestionCount = Math.max(sessionCount, attemptCount);
    const questionCount = baseQuestionCount + todayExamSlotCount;

    // 正答率（通常学習＋過去問本番）
    let accuracy = 0;
    const totalAnsweredForAcc =
      (todayAttempts.length > 0 ? todayAttempts.length : (todaySession?.results?.length || 0)) +
      todayExamSlotCount;
    const totalCorrectForAcc =
      (todayAttempts.length > 0
        ? todayAttempts.filter(a => a.isCorrect).length
        : (todaySession?.results?.filter(r => r.isCorrect).length || 0)) +
      todayExamCorrectCount;
    if (totalAnsweredForAcc > 0) {
      accuracy = Math.round((totalCorrectForAcc / totalAnsweredForAcc) * 100);
    }

    // 今日の学習時間（分）: 実測値（attempts）＋過去問本番推定時間
    let studyMinutes = 0;
    if (questionCount > 0) {
      const measuredAttemptsMs = todayAttempts.reduce((acc, a) => acc + (a.responseTimeMs || 30000), 0);
      const fallbackSessionMs = todayAttempts.length === 0 && sessionCount > 0 ? sessionCount * 30000 : 0;
      const todayExamMs = todayExams.reduce(
        (acc, e) => acc + estimateExamMs(Object.keys(e.questionScores || {}).length),
        0
      );
      const totalTodayMs = measuredAttemptsMs + fallbackSessionMs + todayExamMs;
      studyMinutes = Math.max(1, Math.round(totalTodayMs / 60000));
    }

    // 累計（通常学習＋過去問本番）
    const totalExamSlots = exams.reduce((sum, e) => sum + Object.keys(e.questionScores || {}).length, 0);
    const totalExamMs = exams.reduce(
      (sum, e) => sum + estimateExamMs(Object.keys(e.questionScores || {}).length),
      0
    );
    const totalAttempts = attempts.length + totalExamSlots;
    const totalMs = attempts.reduce((acc, a) => acc + (a.responseTimeMs || 30000), 0) + totalExamMs;
    const totalMinutes = Math.max(0, Math.round(totalMs / 60000));

    return {
      questionCount,
      studyMinutes,
      accuracy,
      streakDays,
      totalAttempts,
      totalMinutes,
    };
  } catch {
    return {
      questionCount: 0,
      studyMinutes: 0,
      accuracy: 0,
      streakDays: 0,
      totalAttempts: 0,
      totalMinutes: 0,
    };
  }
}

export interface DailyStudyCountItem {
  dateStr: string;
  fullDate: string;
  count: number;
}

/**
 * 直近14日間の日別学習問題数をJST基準で集計する
 * dailySessions・attempts・finalChallengeResults の全学習活動を合算し、複数回学習や過去問のみの日も正確に反映
 */
export async function getLast14DaysStudyCounts(): Promise<DailyStudyCountItem[]> {
  const todayJst = getJstDateString(new Date());
  const [sessions, attempts, exams] = await Promise.all([
    db.dailySessions.toArray().catch(() => []),
    db.attempts.toArray().catch(() => []),
    db.finalChallengeResults.toArray().catch(() => []),
  ]);

  const sessionCountByDate: Record<string, number> = {};
  for (const s of sessions) {
    if (s.date) {
      sessionCountByDate[s.date] = (sessionCountByDate[s.date] || 0) + (s.questionIds?.length || 0);
    }
  }

  const attemptCountByDate: Record<string, number> = {};
  for (const a of attempts) {
    if (a.timestamp) {
      const d = getJstDateString(new Date(a.timestamp));
      attemptCountByDate[d] = (attemptCountByDate[d] || 0) + 1;
    }
  }

  const examCountByDate: Record<string, number> = {};
  for (const e of exams) {
    if (e.timestamp) {
      const d = getJstDateString(new Date(e.timestamp));
      examCountByDate[d] = (examCountByDate[d] || 0) + Object.keys(e.questionScores || {}).length;
    }
  }

  const result: DailyStudyCountItem[] = [];
  for (let i = 13; i >= 0; i--) {
    const fullDate = getShiftedJstDateString(todayJst, -i);
    const [, mm, dd] = fullDate.split('-');
    const dateStr = `${parseInt(mm, 10)}/${parseInt(dd, 10)}`;
    const dailyNormal = Math.max(sessionCountByDate[fullDate] || 0, attemptCountByDate[fullDate] || 0);
    const count = dailyNormal + (examCountByDate[fullDate] || 0);
    result.push({ dateStr, fullDate, count });
  }
  return result;
}

export interface StudyActivitySummary {
  totalStudyDays: number;
  bestStreak: number;
}

/**
 * 通算学習日数と過去最長連続学習日数（ベストストリーク）をJST基準で算出する
 * ストリークが途切れた日でもこれまでの努力を可視化し、離脱を防ぐための指標
 */
export async function getStudyActivitySummary(): Promise<StudyActivitySummary> {
  try {
    const completedDates = new Set<string>();

    const [sessions, attempts, exams] = await Promise.all([
      db.dailySessions.toArray().catch(() => []),
      db.attempts.toArray().catch(() => []),
      db.finalChallengeResults.toArray().catch(() => []),
    ]);

    for (const s of sessions) {
      if (s.completed && s.date) completedDates.add(s.date);
    }
    for (const a of attempts) {
      if (a.timestamp) completedDates.add(getJstDateString(new Date(a.timestamp)));
    }
    for (const e of exams) {
      if (e.timestamp) completedDates.add(getJstDateString(new Date(e.timestamp)));
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const savedPoints = localStorage.getItem('junior_vet_points_daily');
        if (savedPoints) {
          const map = JSON.parse(savedPoints);
          for (const d of Object.keys(map)) {
            if (map[d] > 0) completedDates.add(d);
          }
        }
      } catch {}
    }

    const sortedDates = Array.from(completedDates).sort();
    let bestStreak = 0;
    let currentRun = 0;
    let prevDate: string | null = null;

    for (const d of sortedDates) {
      if (prevDate && getShiftedJstDateString(prevDate, 1) === d) {
        currentRun += 1;
      } else {
        currentRun = 1;
      }
      if (currentRun > bestStreak) bestStreak = currentRun;
      prevDate = d;
    }

    return {
      totalStudyDays: sortedDates.length,
      bestStreak,
    };
  } catch {
    return { totalStudyDays: 0, bestStreak: 0 };
  }
}
