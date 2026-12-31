import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  Compass,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Moon,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Target,
  Trophy,
  UserRound,
} from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { useToast } from '../lib/toast';
import { formatDateTime } from '../lib/date';
import { Logo, Spinner } from './ui';
import { acknowledgeUnconfirmedWrites, checkConnectivity, getNetworkState, useNetworkState } from '../lib/network';
import type { Notification } from '../lib/types';

interface NotificationsResponse {
  notifications: Notification[];
  unread: number;
}

const navGroups = [
  {
    title: 'Обзор',
    items: [{ to: '/app', label: 'Главная', icon: LayoutDashboard, end: true }],
  },
  {
    title: 'Развитие',
    items: [
      { to: '/app/directions', label: 'Направления', icon: Compass },
      { to: '/app/program', label: 'Программа', icon: ListChecks },
      { to: '/app/goals', label: 'Цели', icon: Target },
      { to: '/app/calendar', label: 'Календарь', icon: CalendarDays },
    ],
  },
  {
    title: 'Практика',
    items: [
      { to: '/app/exercises', label: 'Упражнения', icon: BookOpen },
      { to: '/app/challenges', label: 'Испытания', icon: Trophy },
      { to: '/app/history', label: 'История', icon: History },
    ],
  },
  {
    title: 'Осмысление',
    items: [
      { to: '/app/analytics', label: 'Аналитика', icon: ChartNoAxesCombined },
      { to: '/app/ai', label: 'AI-помощник', icon: Sparkles },
    ],
  },
  {
    title: 'Аккаунт',
    items: [
      { to: '/app/profile', label: 'Профиль', icon: UserRound },
      { to: '/app/settings', label: 'Настройки', icon: Settings },
    ],
  },
];

const mobilePrimary = [
  { to: '/app', label: 'Главная', icon: LayoutDashboard, end: true },
  { to: '/app/directions', label: 'Развитие', icon: Compass },
  { to: '/app/calendar', label: 'Календарь', icon: CalendarDays },
  { to: '/app/history', label: 'История', icon: History },
  { to: '/app/profile', label: 'Профиль', icon: UserRound },
];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'Л';
}

export function AppShell() {
  const { me, logout } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { notify } = useToast();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const network = useNetworkState();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [busyNotificationId, setBusyNotificationId] = useState<string | null>(null);
  const [refreshingData, setRefreshingData] = useState(false);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const wasOnline = useRef(network.online);

  useEffect(() => {
    if (network.online && !wasOnline.current) {
      void queryClient.invalidateQueries();
    }
    wasOnline.current = network.online;
  }, [network.online, queryClient]);

  const notificationsQuery = useQuery({
    queryKey: ['notifications', 'panel'],
    queryFn: () => api<NotificationsResponse>('/api/notifications?limit=24'),
    refetchInterval: 60_000,
    staleTime: 15_000,
  });

  const notifications = notificationsQuery.data?.notifications ?? [];
  const unread = notificationsQuery.data?.unread ?? 0;
  const timezone = me?.profile.timezone ?? 'UTC';
  const displayName = me?.user.displayName ?? 'Участник';
  const membership = useMemo(
    () => (me?.user.isDev ? 'локальный профиль' : me?.telegram.linked ? 'Telegram подключён' : 'аккаунт'),
    [me],
  );

  useEffect(() => {
    setNotificationsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!notificationsOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) setNotificationsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotificationsOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [notificationsOpen]);

  async function markRead(notification: Notification) {
    setBusyNotificationId(notification.id);
    try {
      if (notification.readStatus !== 'read') {
        await api(`/api/notifications/${notification.id}/read`, { method: 'POST' });
      }
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      if (notification.link) navigate(notification.link);
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusyNotificationId(null);
    }
  }

  async function markAllRead() {
    try {
      await api('/api/notifications/read-all', { method: 'POST' });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  }

  async function verifyUnconfirmedChanges() {
    if (refreshingData) return;
    setRefreshingData(true);
    try {
      await queryClient.invalidateQueries();
      const activeFailed = queryClient.getQueryCache().findAll({ type: 'active' }).some((query) => query.state.status === 'error');
      if (!getNetworkState().online || activeFailed) {
        notify('Не удалось обновить данные. Предупреждение о неподтверждённых изменениях остаётся.', 'error');
        return;
      }
      acknowledgeUnconfirmedWrites();
      notify('Данные обновлены с сервера. Проверьте, применилось ли ваше действие.', 'info');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setRefreshingData(false);
    }
  }

  async function handleLogout() {
    const result = await logout();
    navigate('/');
    if (!result.serverRevoked) {
      notify('Выход выполнен только на этом устройстве: сервер не подтвердил отзыв сессии. Старый токен может оставаться действующим — повторите выход, когда соединение восстановится.', 'error');
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Основная навигация">
        <NavLink to="/app" className="link-reset">
          <Logo />
        </NavLink>
        <nav className="sidebar-nav">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.title}>
              <div className="nav-group-title">{group.title}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={'end' in item ? Boolean(item.end) : false}
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={17} />
                    {item.label}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="sidebar-user" style={{ padding: 0 }}>
            <NavLink to="/app/profile" className="sidebar-user link-reset" style={{ padding: '0 4px', flex: 1 }}>
              <span className="avatar" aria-hidden="true">{initials(displayName)}</span>
              <div className="sidebar-user-copy">
                <strong>{displayName}</strong>
                <small>{membership}</small>
              </div>
            </NavLink>
            <button type="button" className="icon-btn" onClick={() => void handleLogout()} aria-label="Выйти из аккаунта" title="Выйти">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main-area">
        {!network.online || network.unconfirmedWrites > 0 ? (
          <div className={`offline-banner ${network.unconfirmedWrites > 0 ? 'offline-banner-warn' : ''}`} role="status" aria-live="polite">
            <div className="offline-banner-copy">
              {!network.online ? (
                <>
                  <strong>{network.checking ? 'Проверяем соединение…' : 'Нет соединения с сервером.'}</strong>{' '}
                  Ранее загруженные сохранённые данные доступны для чтения. Новые изменения заблокированы и не отправлены.
                </>
              ) : (
                <><strong>Соединение восстановлено, но есть неподтверждённые изменения.</strong> Не считайте их сохранёнными: обновите данные и проверьте результат.</>
              )}
              {network.unconfirmedWrites > 0 ? ` Не подтверждено сервером действий: ${network.unconfirmedWrites}. Повторяйте действие только после проверки, чтобы не создать дубль.` : ''}
            </div>
            <div className="cluster">
              {!network.online ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => void checkConnectivity()} disabled={network.checking}>
                  {network.checking ? <Spinner size={15} /> : <RefreshCw size={15} />} Проверить соединение
                </button>
              ) : (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => void verifyUnconfirmedChanges()} disabled={refreshingData}>
                  {refreshingData ? <Spinner size={15} /> : <RefreshCw size={15} />} {refreshingData ? 'Проверяем данные…' : 'Проверить данные'}
                </button>
              )}
            </div>
          </div>
        ) : null}
        <header className="topbar">
          <div className="topbar-left">
            <NavLink to="/app" className="topbar-mobile-brand link-reset" aria-label="На главную">
              <Logo compact />
            </NavLink>
            <span className="topbar-title">Личное пространство развития</span>
          </div>
          <div className="topbar-actions">
            <button type="button" className="icon-btn" aria-label={resolvedTheme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'} onClick={toggleTheme}>
              {resolvedTheme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <div ref={notificationsRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Уведомления${unread ? `, непрочитанных: ${unread}` : ''}`}
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((value) => !value)}
              >
                <Bell size={19} />
                {unread > 0 ? <span className="count">{unread > 99 ? '99+' : unread}</span> : null}
              </button>
              {notificationsOpen ? (
                <section className="notifications-panel" aria-label="Уведомления">
                  <header className="notifications-head">
                    <h2>Уведомления</h2>
                    <button type="button" className="link-button small" onClick={markAllRead} disabled={unread === 0}>Прочитать все</button>
                  </header>
                  <div className="notifications-list">
                    {notificationsQuery.isLoading ? <p className="empty-line">Загружаем…</p> : null}
                    {notificationsQuery.isError ? <p className="empty-line">{errorMessage(notificationsQuery.error)}</p> : null}
                    {!notificationsQuery.isLoading && notifications.length === 0 ? <p className="empty-line">Пока нет уведомлений.</p> : null}
                    {notifications.map((notification) => (
                      <button
                        key={notification.id}
                        type="button"
                        className={`notification-item ${notification.readStatus === 'unread' ? 'is-unread' : ''}`}
                        style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer', color: 'inherit' }}
                        onClick={() => void markRead(notification)}
                        disabled={busyNotificationId === notification.id}
                      >
                        <h3>{notification.title}</h3>
                        <p>{notification.body}</p>
                        <small>{formatDateTime(notification.createdAt, timezone)} · {notification.deliveryStatus === 'sent' ? 'отправлено в Telegram' : notification.deliveryStatus === 'failed' ? 'ошибка доставки' : 'в приложении'}</small>
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
            <NavLink to="/app/profile" className="avatar link-reset" aria-label={`${initials(displayName)}, открыть профиль`}>
              {initials(displayName)}
            </NavLink>
          </div>
        </header>

        <main className="content" id="main-content">
          <Outlet />
        </main>

        <nav className="mobile-bottom-nav" aria-label="Мобильная навигация">
          {mobilePrimary.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={Boolean(item.end)}
                className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={19} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
