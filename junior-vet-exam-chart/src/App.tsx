import React, { Suspense, lazy, useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { StudyPage } from './pages/StudyPage';
import { SettingsPage } from './pages/SettingsPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppUpdateBanner } from './components/AppUpdateBanner';
import { ensureBuiltinPackLoaded } from './db';
import { applyFontSizeSetting, useAppStore } from './store/appStore';
import { backfillQuestionStatsIfNeeded, refreshQuestionStatsCache } from './utils/question-stats-store';

// 初回ロード軽量化のため、重いページ（過去問本番・こころの相談室・志望校アドバイス・結果画面）を遅延読み込み
const ResultPage = lazy(() => import('./pages/ResultPage').then(m => ({ default: m.ResultPage })));
const FinalChallengePage = lazy(() => import('./pages/FinalChallengePage').then(m => ({ default: m.FinalChallengePage })));
const MentalCarePage = lazy(() => import('./pages/MentalCarePage').then(m => ({ default: m.MentalCarePage })));
const SchoolAdvicePage = lazy(() => import('./pages/SchoolAdvicePage').then(m => ({ default: m.SchoolAdvicePage })));

const RouteLoadingFallback: React.FC = () => (
  <div
    style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '12px',
      background: 'var(--bg)',
      color: 'var(--text-subtle)',
      fontSize: '14px',
      fontWeight: 700,
    }}
  >
    <span style={{ fontSize: '32px' }}>🐾</span>
    <span>カルテをひらいています...</span>
  </div>
);

export const App: React.FC = () => {
  useEffect(() => {
    try {
      ensureBuiltinPackLoaded();
    } catch (e) {
      console.warn('ensureBuiltinPackLoaded warning:', e);
    }
    backfillQuestionStatsIfNeeded()
      .then(() => refreshQuestionStatsCache())
      .catch(() => {});
    // 設定済みの文字サイズをルート要素へ反映
    applyFontSizeSetting(useAppStore.getState().settings.fontSize);
    // iOS Safari 等のストレージ自動削除（ITP等）対策として永続化ストレージを安全にリクエスト
    if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
      navigator.storage.persist().catch(() => {});
    }
  }, []);

  return (
    <ErrorBoundary>
      <HashRouter>
        <AppUpdateBanner />
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/study" element={<StudyPage />} />
            <Route path="/result" element={<ResultPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/final-challenge" element={<FinalChallengePage />} />
            <Route path="/mental-care" element={<MentalCarePage />} />
            <Route path="/school-advice" element={<SchoolAdvicePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </HashRouter>
    </ErrorBoundary>
  );
};
