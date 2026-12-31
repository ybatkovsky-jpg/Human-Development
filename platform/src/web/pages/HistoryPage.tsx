import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, LineChart, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { dateInTimeZone, formatDate, percent } from '../lib/date';
import { useToast } from '../lib/toast';
import { Badge, Card, EmptyState, ErrorState, LoadingState, PageHeader, SectionHeader } from '../components/ui';
import { TaskRow } from '../components/TaskRow';
import type { HistoryResponse, Measurement } from '../lib/types';

const statusOptions = [
  { value: 'all', label: 'Все' },
  { value: 'completed', label: 'Выполненные' },
  { value: 'partial', label: 'Частичные' },
  { value: 'skipped', label: 'Пропущенные' },
  { value: 'scheduled', label: 'Запланированные' },
  { value: 'cancelled', label: 'Отменённые' },
];

export function HistoryPage() {
  const { me } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'tasks' | 'measurements'>('tasks');
  const [days, setDays] = useState(90);
  const [status, setStatus] = useState('all');
  const historyQuery = useQuery<HistoryResponse>({
    queryKey: ['history', days],
    queryFn: () => api(`/api/history?days=${days}`),
  });
  const measurementsQuery = useQuery<{ measurements: Measurement[] }>({
    queryKey: ['measurements', 'history'],
    queryFn: () => api('/api/measurements?limit=200'),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api(`/api/measurements/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      notify('Измерение удалено', 'info');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['measurements'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['directions'] }),
        queryClient.invalidateQueries({ queryKey: ['direction'] }),
      ]);
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  function removeMeasurement(measurement: Measurement) {
    if (window.confirm(`Удалить измерение «${measurement.metricName}» от ${formatDate(measurement.measuredAt)}? Это действие нельзя отменить.`)) {
      deleteMutation.mutate(measurement.id);
    }
  }

  const tasks = historyQuery.data?.tasks ?? [];
  const measurements = measurementsQuery.data?.measurements ?? [];
  const filteredTasks = status === 'all' ? tasks : tasks.filter((task) => task.status === status);
  const today = dateInTimeZone(new Date(), me?.profile.timezone);
  const evaluatedTasks = tasks.filter((task) => task.status !== 'cancelled' && (task.status !== 'scheduled' || task.dueDate < today));
  const counts = {
    total: tasks.length,
    completed: tasks.filter((task) => task.status === 'completed').length,
    skipped: tasks.filter((task) => task.status === 'skipped').length,
    evaluated: evaluatedTasks.length,
    adherence: evaluatedTasks.length
      ? evaluatedTasks.reduce((sum, task) => sum + (task.status === 'completed' ? 1 : task.status === 'partial' ? 0.5 : 0), 0) /
        evaluatedTasks.length
      : 0,
  };

  return (
    <div className="stack-xl">
      <PageHeader
        eyebrow="Личная летопись"
        title="История"
        description="Прошлые задания и измерения без штрафов и «рейтинга личности». История нужна, чтобы видеть реальные условия, барьеры и изменения."
        actions={<><Link to="/app/calendar" className="btn btn-ghost"><CalendarDays size={16} /> Календарь</Link><Link to="/app/analytics" className="btn btn-primary"><LineChart size={16} /> Аналитика</Link></>}
      />

      <div className="grid-4 metrics-grid">
        <Card className="kpi-card"><span className="kpi-label">Заданий в окне</span><span className="kpi-value">{counts.total}</span><span className="kpi-note">за последние {days} дней</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Выполнено</span><span className="kpi-value">{counts.completed}</span><span className="kpi-note">полностью</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Пропущено</span><span className="kpi-value">{counts.skipped}</span><span className="kpi-note">без осуждения и долга</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Соблюдение</span><span className="kpi-value">{counts.evaluated > 0 ? percent(counts.adherence) : 'Нет данных'}</span><span className="kpi-note">{counts.evaluated > 0 ? `${counts.evaluated} итоговых заданий; частичные — половина вклада` : 'Запланированные на сегодня и будущее ещё не считаются невыполнением'}</span></Card>
      </div>

      <Card>
        <div className="between" style={{ flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' }}>
          <div className="segmented" role="tablist" aria-label="Разделы истории">
            <button type="button" role="tab" aria-selected={tab === 'tasks'} className={tab === 'tasks' ? 'active' : ''} onClick={() => setTab('tasks')}>Задания</button>
            <button type="button" role="tab" aria-selected={tab === 'measurements'} className={tab === 'measurements' ? 'active' : ''} onClick={() => setTab('measurements')}>Измерения {measurements.length > 0 ? `(${measurements.length})` : ''}</button>
          </div>
          {tab === 'tasks' ? (
            <div className="cluster">
              <div className="segmented" aria-label="Период истории">
                {[30, 90, 365].map((value) => <button key={value} type="button" className={days === value ? 'active' : ''} onClick={() => setDays(value)}>{value} дней</button>)}
              </div>
              <select className="select" style={{ width: 'auto' }} value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Фильтр по статусу">
                {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </div>
          ) : null}
        </div>
      </Card>

      {tab === 'tasks' ? (
        historyQuery.isLoading ? <LoadingState /> : historyQuery.isError ? <ErrorState message={errorMessage(historyQuery.error)} onRetry={() => void historyQuery.refetch()} /> : filteredTasks.length === 0 ? (
          <EmptyState icon={<CalendarDays size={22} />} title="Заданий в этом окне нет" text="Измените период или фильтр. Когда появятся задания, они будут здесь." />
        ) : (
          <Card>
            <div className="stack">
              {filteredTasks.map((task) => <TaskRow key={task.id} task={task} showDate />)}
            </div>
          </Card>
        )
      ) : measurementsQuery.isLoading ? <LoadingState /> : measurementsQuery.isError ? <ErrorState message={errorMessage(measurementsQuery.error)} onRetry={() => void measurementsQuery.refetch()} /> : measurements.length === 0 ? (
        <EmptyState icon={<LineChart size={22} />} title="Измерений пока нет" text="Добавьте первый замер в аналитике: сон, усталость, силу, воспроизведение или самооценку." action={<Link to="/app/analytics" className="btn btn-primary">Добавить замер</Link>} />
      ) : (
        <Card>
          <SectionHeader title="Все измерения" description="Значения показаны в своих единицах. Удалять ошибочные записи можно здесь." />
          <div className="stack-sm">
            {measurements.map((measurement) => (
              <div className="list-row" key={measurement.id}>
                <div className="grow">
                  <div className="cluster" style={{ marginBottom: 4 }}>
                    <strong>{measurement.metricName}</strong>
                    <Badge tone={measurement.metricValidated ? 'good' : 'neutral'}>{measurement.metricValidated ? 'валидированная шкала' : 'платформенный показатель'}</Badge>
                  </div>
                  <div className="muted small">{formatDate(measurement.measuredAt, { day: 'numeric', month: 'long', year: 'numeric' })} · {measurement.metricUnit}</div>
                  {measurement.note ? <p className="muted small" style={{ marginTop: 4 }}>{measurement.note}</p> : null}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong>{measurement.value !== null ? measurement.value : measurement.valueText}</strong>
                  {measurement.value !== null && measurement.metricUnit !== 'описание' ? <div className="muted small">{measurement.metricUnit}</div> : null}
                  <button type="button" className="icon-btn" aria-label="Удалить измерение" onClick={() => removeMeasurement(measurement)} disabled={deleteMutation.isPending}><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
          </div>
          <p className="field-hint" style={{ marginTop: 12 }}>Личные данные не публикуются. Экспорт и полное удаление доступны в настройках.</p>
        </Card>
      )}
    </div>
  );
}
