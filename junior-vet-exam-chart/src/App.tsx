import React, { useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { StudyPage } from './pages/StudyPage';
import { ResultPage } from './pages/ResultPage';
import { SettingsPage } from './pages/SettingsPage';
import { FinalChallengePage } from './pages/FinalChallengePage';
import { MentalCarePage } from './pages/MentalCarePage';
import { SchoolAdvicePage } from './pages/SchoolAdvicePage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppUpdateBanner } from './components/AppUpdateBanner';
import { ensureBuiltinPackLoaded } from './db';
import { backfillQuestionStatsIfNeeded, refreshQuestionStatsCache } from './utils/question-stats-store';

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
  }, []);

  return (
    <ErrorBoundary>
      <HashRouter>
        <AppUpdateBanner />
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
      </HashRouter>
    </ErrorBoundary>
  );
};
