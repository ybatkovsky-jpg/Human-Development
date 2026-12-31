import { useEffect, useRef } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Spinner, Logo } from './components/ui';
import { useAuth } from './lib/auth';
import { getTelegramStartParam } from './lib/telegram';
import { AppShell } from './components/AppShell';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { DirectionsPage } from './pages/DirectionsPage';
import { DirectionPage } from './pages/DirectionPage';
import { ExercisesPage } from './pages/ExercisesPage';
import { ExercisePage } from './pages/ExercisePage';
import { TaskPage } from './pages/TaskPage';
import { ChallengesPage } from './pages/ChallengesPage';
import { CalendarPage } from './pages/CalendarPage';
import { HistoryPage } from './pages/HistoryPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { GoalsPage } from './pages/GoalsPage';
import { ProgramPage } from './pages/ProgramPage';
import { AiPage } from './pages/AiPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { NotFoundPage } from './pages/NotFoundPage';

function FullScreenLoader({ text = 'Открываем личное пространство…' }: { text?: string }) {
  return (
    <div className="stack" style={{ minHeight: '100dvh', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
      <Logo />
      <div className="cluster muted"><Spinner /> {text}</div>
    </div>
  );
}

function ProtectedRoute() {
  const { token, me, isLoading, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const deepLinkHandled = useRef(false);
  const startParam = getTelegramStartParam();

  useEffect(() => {
    if (!me || me.onboardingRequired || deepLinkHandled.current || !startParam) return;
    deepLinkHandled.current = true;
    let target = '/app';
    if (startParam.startsWith('task_')) target = `/app/tasks/${startParam.slice(5)}`;
    else if (startParam === 'challenges') target = '/app/challenges';
    else if (startParam === 'calendar') target = '/app/calendar';
    else if (startParam === 'analytics') target = '/app/analytics';
    else if (startParam === 'program') target = '/app/program';
    else if (startParam === 'ai') target = '/app/ai';
    navigate(target, { replace: true });
  }, [me, startParam, navigate]);

  if (!token) return <Navigate to="/login" state={{ from: location }} replace />;
  if (isLoading) return <FullScreenLoader />;
  if (!me) {
    return (
      <div className="stack" style={{ minHeight: '100dvh', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <Logo />
        <div className="card" style={{ maxWidth: 460 }}>
          <h1 className="page-title" style={{ fontSize: '1.4rem' }}>Не удалось открыть профиль</h1>
          <p className="page-lede muted">Сессия могла истечь, а сервер — быть временно недоступен. Войдите снова; введённые ранее личные данные не пострадали.</p>
          <div className="form-actions">
            <button type="button" className="btn btn-primary" onClick={() => { void logout().then(() => navigate('/login', { replace: true })); }}>Войти снова</button>
            <button type="button" className="btn btn-ghost" onClick={() => window.location.reload()}>Обновить</button>
          </div>
        </div>
      </div>
    );
  }
  if (me.onboardingRequired && location.pathname !== '/onboarding') return <Navigate to="/onboarding" replace />;
  if (!me.onboardingRequired && location.pathname === '/onboarding') return <Navigate to="/app" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/app" element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="directions" element={<DirectionsPage />} />
          <Route path="directions/:slug" element={<DirectionPage />} />
          <Route path="program" element={<ProgramPage />} />
          <Route path="goals" element={<GoalsPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="exercises" element={<ExercisesPage />} />
          <Route path="exercises/:id" element={<ExercisePage />} />
          <Route path="tasks/:id" element={<TaskPage />} />
          <Route path="challenges" element={<ChallengesPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="ai" element={<AiPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
