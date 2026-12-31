import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, CalendarDays, ChevronRight, ListChecks, Sparkles, X } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate, localHourInTimeZone, percent } from '../lib/date';
import { useToast } from '../lib/toast';
import { Button, Card, DirectionIcon, EmptyState, ErrorState, LoadingState, ProgressRing, SectionHeader } from '../components/ui';
import { TaskRow } from '../components/TaskRow';
import type { DashboardResponse, Recommendation } from '../lib/types';

function greeting(hour: number): string {
  if (hour < 5) return 'Доброй ночи';
  if (hour < 12) return 'Доброе утро';
  if (hour < 18) return 'Добрый день';
  return 'Добрый вечер';
}

export function DashboardPage() {
  const { me } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const dashboardQuery = useQuery<DashboardResponse>({
    queryKey: ['dashboard'],
    queryFn: () => api<DashboardResponse>('/api/dashboard'),
    staleTime: 15_000,
  });

  async function invalidateAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['program'] }),
      queryClient.invalidateQueries({ queryKey: ['recommendations'] }),
      queryClient.invalidateQueries({ queryKey: ['me'] }),
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    ]);
  }

  const acceptMutation = useMutation({
    mutationFn: (recommendation: Recommendation) => api(`/api/recommendations/${recommendation.id}/accept`, { method: 'POST' }),
    onSuccess: async () => {
      notify('Изменение принято. Новая версия программы вступит в силу со следующего дня.', 'success');
      await invalidateAll();
    },
    onError: async (error) => {
      notify(errorMessage(error), 'error');
      // A stale recommendation is already marked expired on the server. Drop
      // the outdated card instead of leaving an actionable offer on screen.
      await invalidateAll();
    },
  });

  const dismissMutation = useMutation({
    mutationFn: (recommendation: Recommendation) => api(`/api/recommendations/${recommendation.id}/dismiss`, { method: 'POST' }),
    onSuccess: async () => {
      notify('Рекомендация отклонена. Программа не изменилась.', 'info');
      await invalidateAll();
    },
    onError: async (error) => {
      notify(errorMessage(error), 'error');
      await invalidateAll();
    },
  });

  if (dashboardQuery.isLoading) return <LoadingState text="Собираем ваш день…" />;
  if (dashboardQuery.isError) {
    return <ErrorState message={errorMessage(dashboardQuery.error)} onRetry={() => void dashboardQuery.refetch()} />;
  }
  const data = dashboardQuery.data!;
  const name = (data.directions.length > 0 ? me?.user.displayName : me?.user.displayName) ?? 'Участник';
  const firstName = name.split(/\s+/)[0];
  const hour = localHourInTimeZone(new Date(), data.timezone);
  const program = data.program;
  const pending = data.recommendation;
  const weekly = data.weekly;

  return (
    <div className="stack-xl">
      <header className="page-head">
        <div>
          <div className="eyebrow">{formatDate(data.today, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <h1 className="page-title">{greeting(hour)}, {firstName}.</h1>
          <p className="page-lead">Сегодня — не экзамен. Один посильный шаг важнее идеального плана. Отметьте то, что действительно получилось, или перенесите без чувства вины.</p>
        </div>
        <div className="page-actions">
          <Link to="/app/program" className="btn btn-ghost"><ListChecks size={16} /> Программа</Link>
          <Link to="/app/calendar" className="btn btn-primary"><CalendarDays size={16} /> Календарь</Link>
        </div>
      </header>

      <Card>
        <SectionHeader
          title="Сегодня"
          description={data.tasksToday.length ? 'Сначала — действие. Откройте задание, чтобы прочитать инструкцию и внести результат.' : 'На сегодня заданий нет.'}
          action={<Link to="/app/calendar" className="btn btn-ghost btn-sm">Весь календарь <ArrowUpRight size={14} /></Link>}
        />
        {data.tasksToday.length === 0 ? (
          <EmptyState
            icon={<ListChecks size={22} />}
            title="Свободный день"
            text="Заданий на сегодня нет. Можно отдохнуть или открыть каталог и добавить одно посильное дополнительное действие."
            action={<Link to="/app/exercises" className="btn btn-ghost btn-sm">Открыть упражнения</Link>}
          />
        ) : (
          <div className="list">
            {data.tasksToday.map((task) => <TaskRow key={task.id} task={task} />)}
          </div>
        )}
      </Card>

      <div className="grid-4 metrics-grid">
        <Card className="kpi-card">
          <span className="kpi-label">План на сегодня</span>
          <span className="kpi-value">{data.todaySummary.completed + data.todaySummary.partial}/{data.todaySummary.total}</span>
          <span className="kpi-note">{data.todaySummary.plannedMinutes} минут в плане</span>
        </Card>
        <Card className="kpi-card">
          <span className="kpi-label">Соблюдение за 7 дней</span>
          <span className="kpi-value">{weekly.evaluated > 0 ? percent(weekly.adherence) : 'Нет данных'}</span>
          <span className="kpi-note">{weekly.evaluated > 0 ? `${weekly.evaluated} итоговых заданий · проектный ориентир 80% не является медицинской нормой` : 'Пока нет выполненных, пропущенных или просроченных заданий'}</span>
        </Card>
        <Card className="kpi-card">
          <span className="kpi-label">Активные цели</span>
          <span className="kpi-value">{data.goalsSummary.active}</span>
          <span className="kpi-note">Целей всего: {data.goalsSummary.total}</span>
        </Card>
        <Card className="kpi-card">
          <span className="kpi-label">Бюджет программы</span>
          <span className="kpi-value">{program ? program.budgetMinutes : '—'}<small style={{ fontSize: '.85rem', letterSpacing: 0, fontWeight: 500 }}> мин/день</small></span>
          <span className="kpi-note">{program ? `версия ${program.version} · действует с ${program.effectiveFrom}` : 'программа ещё не создана'}</span>
        </Card>
      </div>

      {pending ? (
        <Card className="card-accent" style={{ '--direction-color': 'var(--accent)' } as React.CSSProperties}>
          <div className="between" style={{ alignItems: 'flex-start', gap: 16 }}>
            <div className="grow">
              <div className="eyebrow">Предложение системы · вы решаете</div>
              <h2 className="card-title" style={{ fontSize: '1.15rem' }}>{pending.title}</h2>
              <p style={{ color: 'var(--text-soft)', marginTop: 8, maxWidth: 860 }}>{pending.body}</p>
              <p className="small muted" style={{ marginTop: 8 }}>Основано на ваших заданиях, сне, усталости и самооценке. Это не диагноз; новая версия вступит в силу со следующего дня только после вашего согласия.</p>
            </div>
            <div className="cluster" style={{ flex: '0 0 auto' }}>
              <Button variant="ghost" size="sm" onClick={() => reject(pending)} disabled={acceptMutation.isPending || dismissMutation.isPending}>
                <X size={15} /> Отклонить
              </Button>
              <Button variant="primary" size="sm" onClick={() => acceptMutation.mutate(pending)} disabled={acceptMutation.isPending || dismissMutation.isPending}>
                {acceptMutation.isPending ? 'Применяем…' : 'Принять'}
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="page-grid">
        <div className="stack">
          <Card>
            <SectionHeader title="Семь направлений" description="Личная карта самооценки и приоритетов. Это не рейтинг личности." action={<Link to="/app/directions" className="btn btn-ghost btn-sm">Подробнее <ChevronRight size={14} /></Link>} />
            <div className="direction-mini-grid">
              {data.directions.map((direction) => (
                <Link key={direction.id} to={`/app/directions/${direction.slug}`} className="direction-mini" style={{ '--direction-color': direction.color } as React.CSSProperties}>
                  <span className="direction-icon"><DirectionIcon name={direction.icon} size={16} /></span>
                  <strong>{direction.name}</strong>
                  <span className="muted small">{direction.selfRating !== null ? `${direction.selfRating}/10` : 'Нет измерения'}{direction.priority > 0 ? ' · приоритет' : ''}</span>
                </Link>
              ))}
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card>
            <SectionHeader title="Соблюдение недели" description="Накопительный результат за 7 дней." />
            {weekly.evaluated === 0 ? (
              <div>
                <p className="muted">Пока нет данных для расчёта соблюдения: запланированные задания ещё не стали итоговыми.</p>
                <p className="muted small" style={{ marginTop: 8 }}>Запланировано: {weekly.scheduled}. Это текущий план, а не невыполнение.</p>
              </div>
            ) : (
              <div className="cluster" style={{ gap: 20, alignItems: 'center' }}>
                <ProgressRing value={weekly.adherence * 100} size={92} stroke={8} label={`${Math.round(weekly.adherence * 100)}%`} ariaLabel={`Соблюдение за 7 дней: ${Math.round(weekly.adherence * 100)} процентов`} />
                <div className="grow">
                  <div className="kpi-value" style={{ fontSize: '1.35rem' }}>{weekly.completed} выполнено</div>
                  <p className="muted small">Частично: {weekly.partial} · пропущено: {weekly.skipped} · ещё запланировано: {weekly.scheduled}</p>
                  <div className="divider" style={{ margin: '12px 0' }} />
                  <p className="muted small">Выполнено по плану: {weekly.completedPlannedMinutes} из {weekly.plannedMinutes} минут.</p>
                </div>
              </div>
            )}
            <div className="callout" style={{ marginTop: 14 }}>
              <strong>Порог 80% — проектный.</strong> Он помогает принимать решения об изменениях, а не оценивать вашу личность. Если соблюдать план пока трудно, уменьшим объём.
            </div>
          </Card>

          <Card>
            <SectionHeader title="Последние измерения" action={<Link to="/app/analytics" className="btn btn-ghost btn-sm">Добавить замер</Link>} />
            {data.recentMeasurements.length === 0 ? (
              <p className="empty-line">Пока нет измерений. Начните с самооценки в направлениях или добавьте сон, усталость, силу.</p>
            ) : (
              <div>
                {data.recentMeasurements.slice(0, 5).map((measurement) => (
                  <div className="metric-row" key={measurement.id}>
                    <div><div className="metric-row-name">{measurement.metricName}</div><div className="metric-row-meta">{measurement.metricUnit} · {formatDate(measurement.measuredAt)}</div></div>
                    <div className="metric-row-value">{measurement.value !== null ? measurement.value : measurement.valueText}{measurement.metricUnit && measurement.metricUnit !== 'описание' ? <small>{measurement.metricUnit}</small> : null}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <div className="cluster" style={{ alignItems: 'flex-start' }}>
              <span className="state-icon"><Sparkles size={20} /></span>
              <div>
                <h2 className="card-title">AI-помощник</h2>
                <p className="muted small" style={{ marginBottom: 12 }}>{data.aiConfigured ? 'AI настроен; состояние соединения не проверено. Помощник предлагает шаги, но не меняет программу сам.' : 'AI не настроен в этом окружении. Помощник недоступен; остальные функции работают.'}</p>
                <Link to="/app/ai" className="btn btn-ghost btn-sm">Открыть AI-помощника</Link>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );

  function reject(recommendation: Recommendation) {
    dismissMutation.mutate(recommendation);
  }
}
