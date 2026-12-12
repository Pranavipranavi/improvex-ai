import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext.jsx';
import { ToastProvider } from './contexts/ToastContext.jsx';
import { LoadingState } from './components/ui.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import LandingPage from './pages/LandingPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import OnboardingPage from './pages/OnboardingPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import DataCollectionPage from './pages/DataCollectionPage.jsx';
import ReviewIntelligencePage from './pages/ReviewIntelligencePage.jsx';
import AnalysisPage from './pages/AnalysisPage.jsx';
import RecommendationsPage from './pages/RecommendationsPage.jsx';
import TasksPage from './pages/TasksPage.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingState message="Restoring ImproveX AI session..." />
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />

          {/* Direct path aliases so top-level URLs open cleanly */}
          <Route path="/dashboard" element={<Navigate to="/app/dashboard" replace />} />
          <Route path="/company-profile" element={<Navigate to="/app/company-profile" replace />} />
          <Route path="/onboarding" element={<Navigate to="/app/company-profile" replace />} />
          <Route path="/data-collection" element={<Navigate to="/app/data-center" replace />} />
          <Route path="/reviews" element={<Navigate to="/app/reviews" replace />} />
          <Route path="/analysis" element={<Navigate to="/app/analysis" replace />} />
          <Route path="/recommendations" element={<Navigate to="/app/recommendations" replace />} />
          <Route path="/tasks" element={<Navigate to="/app/tasks" replace />} />
          <Route path="/analytics" element={<Navigate to="/app/analytics" replace />} />
          <Route path="/reports" element={<Navigate to="/app/reports" replace />} />
          <Route path="/settings" element={<Navigate to="/app/settings" replace />} />

          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="company-profile" element={<OnboardingPage />} />
            <Route path="onboarding" element={<OnboardingPage />} />
            <Route path="data-center" element={<DataCollectionPage />} />
            <Route path="data-collection" element={<DataCollectionPage />} />
            <Route path="reviews" element={<ReviewIntelligencePage />} />
            <Route path="analysis" element={<AnalysisPage />} />
            <Route path="recommendations" element={<RecommendationsPage />} />
            <Route path="tasks" element={<TasksPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}
