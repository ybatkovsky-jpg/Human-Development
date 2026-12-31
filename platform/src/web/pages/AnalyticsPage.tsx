import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, BarChart3, CalendarRange, Droplets, Plus } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate, formatNumber, percent } from '../lib/date';
import { useToast } from '../lib/toast';
import { Badge, Button, Card, EmptyState, ErrorState, Field, LoadingState, Modal, PageHeader, SectionHeader } from '../components/ui';
import type { AnalyticsOverview, Measurement, Metric, PeriodReport } from '../lib/types';
import { LEGACY_MIXED_SLEEP_METRIC_ID } from '../../shared/metrics';

const periodOptions = [
  { value: 'week', label: 'Неделя' },
  { value: 'month', label: 'Месяц' },
  { value: 'quarter', label: 'Квартал' },
  { value: 'year', label: 'Год' },
];

const chartTooltipStyle = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 10,
  color: 'var(--text)',
  fontSize: 12,
};

function shortDate(value: string): string {
  return formatDate(value, { day: 'numeric', month: 'short' });
}

export function AnalyticsPage() {
  const { me } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [days, setDays] = useState(30);
  const [reportPeriod, setReportPeriod] = useState('week');
  const [measurementOpen, setMeasurementOpen] = useState(false);
  const [metricId, setMetricId] = useState('');
  const [value, setValue] = useState('');
  const [measuredAt, setMeasuredAt] = useState('');
  const [note, setNote] = useState('');
  const overviewQuery = useQuery<AnalyticsOverview>({
    queryKey: ['analytics', days],
    queryFn: () => api(`/api/analytics/overview?days=${days}`),
  });
  const metricsQuery = useQuery<{ metrics: Metric[] }>({
    queryKey: ['catalog', 'metrics'],
    queryFn: () => api('/api/catalog/metrics'),
  });
  const reportQuery = useQuery<PeriodReport>({
    queryKey: ['reports', reportPeriod],
    queryFn: () => api(`/api/reports?period=${reportPeriod}`),
  });
  const timezone = me?.profile.timezone ?? 'UTC';
  const today = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }, [timezone]);

  const addMeasurement = useMutation({
    mutationFn: () => {
      const trimmed = value.trim();
      const numeric = Number(trimmed.replace(',', '.'));
      const body: Record<string, unknown> = { metricId, measuredAt: measuredAt || today, note: note.trim() || undefined };
      if (trimmed !== '' && Number.isFinite(numeric)) body.value = numeric;
      else body.valueText = trimmed;
      return api<{ measurement: Measurement }>('/api/measurements', { method: 'POST', body });
    },
    onSuccess: async () => {
      notify('Измерение сохранено', 'success');
      setMeasurementOpen(false);
      setValue('');
      setNote('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['analytics'] }),
        queryClient.invalidateQueries({ queryKey: ['measurements'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['directions'] }),
        queryClient.invalidateQueries({ queryKey: ['direction'] }),
        queryClient.invalidateQueries({ queryKey: ['reports'] }),
      ]);
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  function openMeasurement() {
    const first = metricsQuery.data?.metrics?.find((metric) => metric.id !== LEGACY_MIXED_SLEEP_METRIC_ID);
    setMetricId(first?.id ?? '');
    setMeasuredAt(today);
    setValue('');
    setNote('');
    setMeasurementOpen(true);
  }

  if (overviewQuery.isLoading) return <LoadingState text="Строим графики из ваших данных…" />;
  if (overviewQuery.isError) return <ErrorState message={errorMessage(overviewQuery.error)} onRetry={() => void overviewQuery.refetch()} />;
  const data = overviewQuery.data!;
  const weeklyChart = data.taskStats.weekly.map((week) => ({
    week: shortDate(week.weekStart),
    Запланировано: week.total,
    Выполнено: week.completed + week.partial * 0.5,
    Частично: week.partial,
  }));
  const sleepChart = data.sleep.points.filter((point) => point.value !== null).map((point) => ({ date: shortDate(point.measuredAt), Сон: point.value }));
  const fatigueChart = data.fatigue.points.filter((point) => point.value !== null).map((point) => ({ date: shortDate(point.measuredAt), Усталость: point.value }));
  const selectedMetric = metricsQuery.data?.metrics.find((metric) => metric.id === metricId);
  const report = reportQuery.data;

  return (
    <div className="stack-xl">
      <PageHeader
        eyebrow="Факты и динамика"
        title="Аналитика"
        description="Показатели в родных единицах. Никакого единого рейтинга личности, сравнения с другими и скрытой «оценки успешности». Отсутствие данных не считается отрицательным результатом."
        actions={<Button variant="primary" onClick={openMeasurement}><Plus size={16} /> Добавить замер</Button>}
      />

      <div className="between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="segmented" aria-label="Период аналитики">
          {[30, 90, 365].map((value) => <button key={value} type="button" className={days === value ? 'active' : ''} onClick={() => setDays(value)}>{value} дней</button>)}
        </div>
        <span className="muted small">{formatDate(data.from)} — {formatDate(data.to)} · {data.timezone}</span>
      </div>

      <div className="grid-4 metrics-grid">
        <Card className="kpi-card"><span className="kpi-label">Соблюдение</span><span className="kpi-value">{data.taskStats.evaluated > 0 ? percent(data.taskStats.adherence) : 'Нет данных'}</span><span className="kpi-note">{data.taskStats.evaluated > 0 ? `${data.taskStats.evaluated} итоговых заданий; частичные — половина вклада` : 'Ещё нет выполненных, пропущенных или просроченных заданий'}</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Выполнено заданий</span><span className="kpi-value">{data.taskStats.completed}</span><span className="kpi-note">из {data.taskStats.total} назначенных; ещё {data.taskStats.partial} частично, {data.taskStats.scheduled} запланировано</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Средний сон</span><span className="kpi-value">{data.sleep.average !== null ? formatNumber(data.sleep.average) : '—'}<small style={{ fontSize: '.85rem', fontWeight: 500, letterSpacing: 0 }}> ч</small></span><span className="kpi-note">{data.sleep.points.length} записей · не медицинская норма</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Средняя усталость</span><span className="kpi-value">{data.fatigue.average !== null ? formatNumber(data.fatigue.average) : '—'}<small style={{ fontSize: '.85rem', fontWeight: 500, letterSpacing: 0 }}> /10</small></span><span className="kpi-note">{data.fatigue.points.length} записей · самоотчёт</span></Card>
      </div>

      <div className="page-grid-wide">
        <Card className="chart-card">
          <SectionHeader title="Практики по неделям" description="Запланированные и реально закрытые задания. Частичные показаны отдельно." />
          {weeklyChart.length === 0 ? <EmptyState icon={<BarChart3 size={22} />} title="Пока нет задач для графика" text="Данные появятся после первых выполненных заданий." /> : (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChart} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
                  <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                  <XAxis dataKey="week" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: 'var(--surface-2)' }} />
                  <Bar dataKey="Запланировано" fill="var(--surface-3)" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="Выполнено" fill="var(--primary)" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="chart-legend"><span><span className="legend-dot" style={{ background: 'var(--surface-3)' }} /> запланировано</span><span><span className="legend-dot" style={{ background: 'var(--primary)' }} /> выполнено (частичные — половина)</span></div>
        </Card>

        <Card className="chart-card">
          <SectionHeader title="Сон и усталость" description="Только ваши записи в родных единицах. Низкий сон и высокая усталость — повод обсудить нагрузку, а не ставить диагноз." />
          <div className="grid-2">
            <div>
              <div className="field-label"><Droplets size={14} style={{ verticalAlign: '-2px' }} /> Сон, часы</div>
              {sleepChart.length === 0 ? <p className="empty-line">Нет записей продолжительности сна.</p> : (
                <div className="chart-wrap chart-wrap-sm" style={{ height: 190 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sleepChart} margin={{ top: 8, right: 4, left: -26, bottom: 0 }}>
                      <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                      <XAxis dataKey="date" tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 12]} tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={chartTooltipStyle} />
                      <Line type="monotone" dataKey="Сон" stroke="var(--primary)" strokeWidth={2.2} dot={{ r: 3, fill: 'var(--primary)' }} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
            <div>
              <div className="field-label"><Activity size={14} style={{ verticalAlign: '-2px' }} /> Усталость, 0–10</div>
              {fatigueChart.length === 0 ? <p className="empty-line">Нет записей S05.</p> : (
                <div className="chart-wrap chart-wrap-sm" style={{ height: 190 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={fatigueChart} margin={{ top: 8, right: 4, left: -26, bottom: 0 }}>
                      <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                      <XAxis dataKey="date" tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 10]} tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={chartTooltipStyle} />
                      <Line type="monotone" dataKey="Усталость" stroke="var(--warn)" strokeWidth={2.2} dot={{ r: 3, fill: 'var(--warn)' }} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
          <p className="chart-note">{data.sleep.note} {data.fatigue.note}</p>
        </Card>
      </div>

      <div className="page-grid-wide">
        <Card>
          <SectionHeader title="Выполнение по направлениям" description="За последние 30 дней. Это индикатор ритма практик, а не оценка способностей в направлении." />
          <div className="stack-sm">
            {data.taskStats.byDirection.map((direction) => (
              <div key={direction.directionId}>
                <div className="between" style={{ marginBottom: 6 }}><span className="cluster"><span className="task-direction-dot" style={{ '--direction-color': direction.color } as React.CSSProperties} /> <strong>{direction.name}</strong></span><span className="muted small">{direction.evaluated > 0 ? `${direction.completed} из ${direction.evaluated} итоговых · ${percent(direction.adherence)}` : 'Нет данных'}</span></div>
                <div className="progress" role="progressbar" aria-label={`Соблюдение: ${direction.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={direction.evaluated > 0 ? Math.round(direction.adherence * 100) : 0} aria-valuetext={direction.evaluated > 0 ? percent(direction.adherence) : 'Нет итоговых данных'}><span style={{ width: `${direction.evaluated > 0 ? Math.max(0, Math.min(100, direction.adherence * 100)) : 0}%`, background: direction.color }} /></div>
              </div>
            ))}
          </div>
          <p className="field-hint" style={{ marginTop: 12 }}>Если в направлении нет заданий, это не означает отсутствие развития или «провал». Показатель просто не рассчитан.</p>
        </Card>
        <Card>
          <SectionHeader title="Самооценка по направлениям" description="Отдельные значения 0–10; невалидированная платформенная шкала, не общий индекс." />
          <div className="stack-sm">
            {data.selfRatings.map((rating) => (
              <div className="metric-row" key={rating.directionId}>
                <div><div className="metric-row-name">{rating.directionName}</div><div className="metric-row-meta">{rating.latestValue === null ? 'Нет измерения' : `первая ${rating.firstValue ?? 'Нет измерения'} · изменение ${rating.absoluteChange !== null ? `${rating.absoluteChange > 0 ? '+' : ''}${rating.absoluteChange}` : 'не рассчитывается без двух точек'}`}</div></div>
                <div className="metric-row-value">{rating.latestValue !== null ? rating.latestValue : '—'}<small>{rating.latestValue !== null ? '/10, не диагноз' : 'Нет измерения'}</small></div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <SectionHeader title="Отчёты" description="Недельный, месячный, квартальный и годовой срез из ваших записей. Это не оценка личности." action={<CalendarRange size={18} className="muted" />} />
        <div className="segmented" aria-label="Период отчёта" style={{ marginBottom: 14 }}>
          {periodOptions.map((option) => <button key={option.value} type="button" className={reportPeriod === option.value ? 'active' : ''} onClick={() => setReportPeriod(option.value)}>{option.label}</button>)}
        </div>
        {reportQuery.isLoading ? <p className="empty-line">Собираем отчёт…</p> : reportQuery.isError ? <p className="error-text">{errorMessage(reportQuery.error)}</p> : report ? (
          <div className="stack-sm">
            <div className="cluster"><Badge tone="primary">{report.label}</Badge><span className="muted small">{report.from} — {report.to} · {report.timezone}</span></div>
            <div className="grid-4 metrics-grid">
              <div className="card card-soft"><span className="kpi-label">Заданий</span><span className="kpi-value" style={{ fontSize: '1.4rem' }}>{report.tasks.completed}/{report.tasks.total}</span><span className="kpi-note">{report.tasks.evaluated > 0 ? `соблюдение ${percent(report.tasks.adherence)} по ${report.tasks.evaluated} итоговым` : 'соблюдение: нет данных'}</span></div>
              <div className="card card-soft"><span className="kpi-label">Сон</span><span className="kpi-value" style={{ fontSize: '1.4rem' }}>{report.sleep.average !== null ? formatNumber(report.sleep.average) : '—'}</span><span className="kpi-note">среднее по {report.sleep.points} записям</span></div>
              <div className="card card-soft"><span className="kpi-label">Усталость</span><span className="kpi-value" style={{ fontSize: '1.4rem' }}>{report.fatigue.average !== null ? formatNumber(report.fatigue.average) : '—'}</span><span className="kpi-note">среднее 0–10</span></div>
              <div className="card card-soft"><span className="kpi-label">Испытания</span><span className="kpi-value" style={{ fontSize: '1.4rem' }}>{report.challenges.completed}</span><span className="kpi-note">завершено · {report.challenges.active} активных</span></div>
            </div>
            <p className="muted small">Нежелательные события: {report.adverseEvents.count}. {report.adverseEvents.note}</p>
            <ul className="bulleted">{report.notes.map((text) => <li key={text}>{text}</li>)}</ul>
          </div>
        ) : null}
      </Card>

      <div className="callout callout-info">
        <strong>Как читать графики.</strong> Сравнивайте показатели с собственными предыдущими значениями и в одинаковых условиях, а не с другими людьми. Пропуск, болезнь, смена графика и эффект новизны могут влиять на результат. Приложение не устанавливает клинически значимые пороги.
      </div>

      <Modal open={measurementOpen} onClose={() => setMeasurementOpen(false)} title="Новый замер" footer={<><Button variant="ghost" onClick={() => setMeasurementOpen(false)}>Отмена</Button><Button variant="primary" onClick={() => addMeasurement.mutate()} disabled={addMeasurement.isPending || !metricId || value.trim() === ''}>{addMeasurement.isPending ? 'Сохраняем…' : 'Сохранить замер'}</Button></>}>
        <div className="form-stack">
          <Field label="Показатель" hint="Метрики проекта и платформенные самооценки. Не объединяйте разные шкалы в одну оценку.">
            <select className="select" value={metricId} onChange={(event) => setMetricId(event.target.value)}>
              {(metricsQuery.data?.metrics ?? []).filter((metric) => metric.id !== LEGACY_MIXED_SLEEP_METRIC_ID).map((metric) => <option value={metric.id} key={metric.id}>{metric.name} · {metric.unit} · {metric.frequency}</option>)}
            </select>
          </Field>
          <p className="field-hint">Историческая метрика X03 смешивает часы и качество и не предлагается для новых записей. Выберите отдельные «Сон: продолжительность» или «Сон: субъективное качество».</p>
          {selectedMetric ? <div className="callout"><strong>Протокол.</strong> {selectedMetric.protocol} <span className="muted">Статус: {selectedMetric.status}.</span></div> : null}
          <div className="form-grid">
            <Field label="Значение" hint="Число или короткое описание. Для шкал 0–10 используйте целое значение.">
              <input className="input" value={value} onChange={(event) => setValue(event.target.value)} inputMode="decimal" placeholder={selectedMetric?.unit === 'описание' ? 'Например: без изменений' : 'Например: 7,5'} />
            </Field>
            <Field label="Дата измерения">
              <input className="input" type="date" value={measuredAt} onChange={(event) => setMeasuredAt(event.target.value)} />
            </Field>
          </div>
          <Field label="Заметка и условия" hint="Где, при каких условиях, что могло повлиять. Необязательно.">
            <textarea className="textarea" value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} placeholder="Например: утренний замер, после спокойного сна." />
          </Field>
          <div className="callout callout-warn">Не вносите медицинские диагнозы, номера документов и данные третьих лиц. Если значение кажется опасным, обратитесь к специалисту; приложение не диагностирует.</div>
        </div>
      </Modal>
    </div>
  );
}
