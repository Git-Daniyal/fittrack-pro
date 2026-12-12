import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './stores/AuthContext';
import { I18nProvider } from './stores/I18nContext';
import { ToastProvider } from './components/ui/Toast';
import { AICoachWidget } from './components/ai-coach/AICoachWidget';

// Public & Shared
import { LandingPage } from './features/landing/LandingPage';
import { UserGuidePage } from './features/support/UserGuidePage';

// User Dashboard Pages
import { OverviewPage } from './features/dashboard/OverviewPage';
import { WorkoutsPage } from './features/workouts/WorkoutsPage';
import { ExerciseLibraryPage } from './features/exercises/ExerciseLibraryPage';
import { TemplatesPage } from './features/workouts/TemplatesPage';
import { NutritionPage } from './features/nutrition/NutritionPage';
import { FoodLibraryPage } from './features/nutrition/FoodLibraryPage';
import { DietPlansPage } from './features/nutrition/DietPlansPage';
import { ProgressPage } from './features/progress/ProgressPage';
import { GoalsPage } from './features/goals/GoalsPage';
import { WaterPage } from './features/water/WaterPage';
import { SleepPage } from './features/sleep/SleepPage';
import { CalendarPage } from './features/calendar/CalendarPage';
import { ChallengesPage } from './features/challenges/ChallengesPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { SupportPage } from './features/support/SupportPage';

// Admin Dashboard Pages
import { AdminOverviewPage } from './features/admin/AdminOverviewPage';
import { AdminUsersPage } from './features/admin/AdminUsersPage';
import { AdminFoodsPage } from './features/admin/AdminFoodsPage';
import { AdminFoodReviewPage } from './features/admin/AdminFoodReviewPage';
import { AdminExercisesPage } from './features/admin/AdminExercisesPage';
import {
  AdminTemplatesPage,
  AdminChallengesPage,
  AdminNotificationsPage,
  AdminReportsFeedbackPage,
  AdminSiteControlPage,
  AdminSystemHealthPage,
} from './features/admin/AdminSubPages';

const FullScreenLoader: React.FC = () => (
  <div className="min-h-screen bg-[#0D1712] text-[#F4F7F5] flex flex-col items-center justify-center gap-3">
    <div className="w-10 h-10 rounded-full border-2 border-[#2E9D63] border-t-transparent animate-spin" />
    <p className="text-xs text-[#9BB3A4] font-medium">Loading FitTrack Pro…</p>
  </div>
);

const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  requireAdmin?: boolean;
}> = ({ children, requireAdmin = false }) => {
  const { user, loading } = useAuth();

  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/" replace />;
  if (requireAdmin && user.role !== 'admin') return <Navigate to="/app" replace />;
  return <>{children}</>;
};

const AppRoutes: React.FC = () => {
  const { user } = useAuth();

  return (
    <>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/guide" element={<UserGuidePage />} />

        {/* User Dashboard Routes */}
        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <OverviewPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/workouts"
          element={
            <ProtectedRoute>
              <WorkoutsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/exercises"
          element={
            <ProtectedRoute>
              <ExerciseLibraryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/templates"
          element={
            <ProtectedRoute>
              <TemplatesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/nutrition"
          element={
            <ProtectedRoute>
              <NutritionPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/foods"
          element={
            <ProtectedRoute>
              <FoodLibraryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/diet-plans"
          element={
            <ProtectedRoute>
              <DietPlansPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/progress"
          element={
            <ProtectedRoute>
              <ProgressPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/goals"
          element={
            <ProtectedRoute>
              <GoalsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/water"
          element={
            <ProtectedRoute>
              <WaterPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/sleep"
          element={
            <ProtectedRoute>
              <SleepPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/calendar"
          element={
            <ProtectedRoute>
              <CalendarPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/challenges"
          element={
            <ProtectedRoute>
              <ChallengesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/reports"
          element={
            <ProtectedRoute>
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/notifications"
          element={
            <ProtectedRoute>
              <NotificationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/settings"
          element={
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/support"
          element={
            <ProtectedRoute>
              <SupportPage />
            </ProtectedRoute>
          }
        />

        {/* Admin Dashboard Routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute requireAdmin>
              <AdminOverviewPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <ProtectedRoute requireAdmin>
              <AdminUsersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/foods"
          element={
            <ProtectedRoute requireAdmin>
              <AdminFoodsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/food-review"
          element={
            <ProtectedRoute requireAdmin>
              <AdminFoodReviewPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/exercises"
          element={
            <ProtectedRoute requireAdmin>
              <AdminExercisesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/templates"
          element={
            <ProtectedRoute requireAdmin>
              <AdminTemplatesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/challenges"
          element={
            <ProtectedRoute requireAdmin>
              <AdminChallengesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/notifications"
          element={
            <ProtectedRoute requireAdmin>
              <AdminNotificationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/reports"
          element={
            <ProtectedRoute requireAdmin>
              <AdminReportsFeedbackPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/site-control"
          element={
            <ProtectedRoute requireAdmin>
              <AdminSiteControlPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/system-health"
          element={
            <ProtectedRoute requireAdmin>
              <AdminSystemHealthPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {user && <AICoachWidget />}
    </>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <I18nProvider>
        <ToastProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </ToastProvider>
      </I18nProvider>
    </BrowserRouter>
  );
};

export default App;
