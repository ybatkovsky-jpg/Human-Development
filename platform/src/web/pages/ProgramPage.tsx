import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Clock3, History, Layers3, ListChecks } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { addDays, formatDate, formatDateTime } from '../lib/date';
import { Badge, Card, DirectionIcon, EmptyState, ErrorState, LoadingState, PageHeader, SectionHeader } from '../components/ui';
import type { Exercise, ProgramResponse } from '../lib/types';
import { LIMITATION_LABELS, normalizeLimitations } from '../../shared/constraints';

const DAY_LABELS: Record<number, string> = { 1: 'Понедельник', 2: 'Вторник', 3: 'Среда', 4: 'Четверг', 5: 'Пятница', 6: 'Суббота', 0: 'Воскресенье' };
const KIND_LABELS: Record<string, string> = { daily: 'ежедневное', periodic: 'периодическое', extra: 'дополнительное', project: 'проектное', one_off: 'разовое', complex: 'комплексное' };

export function ProgramPage() {
  const { me } = useAuth();
  const programQuery = useQuery<ProgramResponse>({
    queryKey: ['program'],
    queryFn: () => api('/api/program'),
  });
  const exercisesQuery = useQuery<{ exercises: Exercise[] }>({
    queryKey: ['catalog', 'exercises'],
    queryFn: () => api('/api/catalog/exercises'),
  });
  const directions = me?.directions ?? [];

  if (programQuery.isLoading) return <LoadingState text="Собираем программу…" />;
  if (programQuery.isError) return <ErrorState message={errorMessage(programQuery.error)} onRetry={() => void programQuery.refetch()} />;
  const data = programQuery.data;
  if (!data?.program || !data.currentWeek) {
    return (
      <div className="stack-xl">
        <PageHeader title="Персональная программа" />
        <EmptyState icon={<ListChecks size={22} />} title="Программа ещё не создана" text="Она появится после первичного обследования." action={<Link to="/app" className="btn btn-primary">На главную</Link>} />
      </div>
    );
  }
  const program = data.program;
  const exercises = new Map((exercisesQuery.data?.exercises ?? []).map((exercise) => [exercise.id, exercise]));
  const directionsMap = new Map(directions.map((direction) => [direction.id, direction]));
  const pendingVersion = data.pendingVersion ?? null;
  const weekStart = addDays(program.startDate, (data.currentWeekIndex ?? 0) * 7);
  const weekEndCandidate = addDays(weekStart, 6);
  const weekEnd = weekEndCandidate > program.endDate ? program.endDate : weekEndCandidate;
  const weekStartWeekday = new Date(`${weekStart}T00:00:00Z`).getUTCDay();
  const dayOrder = Array.from({ length: 7 }, (_, offset) => offset)
    .filter((offset) => addDays(weekStart, offset) <= program.endDate)
    .map((offset) => (weekStartWeekday + offset) % 7);
  const weekDayCount = dayOrder.length;
  const weekDaysWord = weekDayCount === 7 ? 'семь' : weekDayCount === 6 ? 'шесть' : String(weekDayCount);
  const activeLimitations = normalizeLimitations(data.limitations);

  return (
    <div className="stack-xl">
      <PageHeader
        eyebrow="90-дневный цикл"
        title="Персональная программа"
        description="Бюджет и приоритеты заданы вами. Программа предлагает посильные задания, но не увеличивает нагрузку автоматически. Дозы и подбор практик — экспериментальная гипотеза D, не медицинское назначение."
        actions={<><Link to="/app/calendar" className="btn btn-ghost"><CalendarDays size={16} /> Календарь</Link><Link to="/app/analytics" className="btn btn-primary"><Layers3 size={16} /> Аналитика</Link></>}
      />

      <div className="grid-4 metrics-grid">
        <Card className="kpi-card"><span className="kpi-label">Бюджет дня</span><span className="kpi-value">{data.budgetMinutes ?? '—'}<small style={{ fontSize: '.85rem', fontWeight: 500, letterSpacing: 0 }}> мин</small></span><span className="kpi-note">не больше доступного времени</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Версия</span><span className="kpi-value">{program.version}</span><span className="kpi-note">действует с {program.effectiveFrom}{pendingVersion ? ` · готовится v${pendingVersion.version}` : ''}</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Неделя</span><span className="kpi-value">{(data.currentWeekIndex ?? 0) + 1}</span><span className="kpi-note">из {Math.max(1, Math.ceil(90 / 7))} недель цикла</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Приоритеты</span><span className="kpi-value" style={{ fontSize: '1.15rem' }}>{(data.priorities ?? []).length}</span><span className="kpi-note">{(data.priorities ?? []).map((id) => directionsMap.get(id)?.name ?? id).join(' · ')}</span></Card>
      </div>

      {pendingVersion ? (
        <div className="callout callout-info"><strong>Изменения вступают в силу {pendingVersion.effectiveFrom}.</strong> Сегодняшние задания относятся к действующей версии {program.version}. С указанной даты расписание и календарь используют версию {pendingVersion.version}; будущие дни этой недели уже показаны по новой версии. {pendingVersion.changeReason ? `Причина: ${pendingVersion.changeReason}.` : ''}</div>
      ) : null}

      {(data.blockedDirections ?? []).length > 0 ? (
        <div className="callout callout-warn" role="status">
          <strong>Автоматическое назначение ограничено вашими ответами.</strong>
          <ul className="bulleted" style={{ marginTop: 8 }}>
            {(data.blockedDirections ?? []).map((item) => (
              <li key={item.directionId}>{directionsMap.get(item.directionId)?.name ?? item.directionId}: {item.reason}</li>
            ))}
          </ul>
          <p className="small" style={{ marginTop: 8 }}>Это безопасный отказ от автоматического подбора в затронутых направлениях, а не оценка ваших возможностей. Каталог и ручные цели остаются доступны.</p>
        </div>
      ) : null}

      {activeLimitations.length > 0 ? (
        <div className="callout callout-info">
          <strong>Учтённые ограничения.</strong>
          <ul className="bulleted" style={{ marginTop: 8 }}>
            {activeLimitations.map((code) => <li key={code}>{LIMITATION_LABELS[code]}</li>)}
          </ul>
          <p className="small" style={{ marginTop: 8 }}>Перед назначением проверяются требования каждой практики — физическая нагрузка, оборудование, улица, другие люди, публичность и психологическая чувствительность. Несовместимые практики не назначаются автоматически; протоколы не сокращаются под бюджет.</p>
        </div>
      ) : null}

      {(data.excludedExerciseIds ?? []).length > 0 ? (
        <div className="callout callout-info">
          <strong>Вы исключили практик: {(data.excludedExerciseIds ?? []).length}.</strong> Они не попадут в новые версии программы при обновлении или принятии адаптации. Текущая версия сохраняет ваши явные решения и историю.
        </div>
      ) : null}

      <div className="page-grid">
        <div className="stack">
          <Card>
            <SectionHeader title={`Неделя ${(data.currentWeekIndex ?? 0) + 1}`} description={`${formatDate(weekStart)} — ${formatDate(weekEnd)} · ${weekDaysWord} последовательных дней программы.`} />
            <div className="stack">
              {dayOrder.map((weekday) => {
                const day = data.currentWeek!.days.find((item) => item.weekday === weekday);
                if (!day) return null;
                const focus = directionsMap.get(day.focusDirectionId);
                return (
                  <div key={weekday} className="card" style={{ padding: 16, boxShadow: 'none', background: 'var(--surface-2)' }}>
                    <div className="between" style={{ marginBottom: 10 }}>
                      <div className="cluster"><strong>{DAY_LABELS[weekday]}</strong>{day.date ? <span className="muted small">{formatDate(day.date)}</span> : null}{day.version ? <Badge tone="neutral">v{day.version}</Badge> : null}{focus ? <Badge tone="neutral"><DirectionIcon name={focus.icon} size={12} /> {focus.name}</Badge> : null}</div>
                      <span className="muted small"><Clock3 size={13} style={{ verticalAlign: '-2px' }} /> {day.totalMinutes} мин{day.pausedMinutes ? ` · приостановлено ${day.pausedMinutes} мин из ${day.plannedTotalMinutes ?? day.totalMinutes + day.pausedMinutes}` : ''}</span>
                    </div>
                    {day.items.length === 0 ? <p className="muted small">Свободный день или день без отдельного задания.</p> : (
                      <div className="stack-sm">
                        {day.items.map((item, index) => {
                          const exercise = exercises.get(item.exerciseId);
                          return (
                            <div className="between" key={`${item.exerciseId}-${index}`} style={{ alignItems: 'flex-start', gap: 12 }}>
                              <div>
                                <Link to={`/app/exercises/${item.exerciseId}`} className="link-reset" style={{ fontWeight: 650 }}>{exercise?.name ?? item.exerciseId}</Link>
                                <div className="muted small">{KIND_LABELS[item.kind] ?? item.kind} {item.paused ? '· приостановлено до пересмотра ограничений' : item.reason === 'priority' ? '· дополнительный приоритет' : '· основной фокус дня'}</div>
                              </div>
                              <Badge tone={item.paused ? 'warn' : item.reason === 'priority' ? 'primary' : 'neutral'}>{item.paused ? 'приостановлено' : `${item.minutes} мин`}</Badge>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <SectionHeader title="Как эта программа устроена" />
            <ul className="bulleted">
              <li>Каждое из семи направлений становится фокусом одного дня недели.</li>
              <li>Выбранные приоритеты получают дополнительные практики, если остаётся бюджет.</li>
              <li>Суммарная длительность дня не превышает выбранный бюджет; приложение не сокращает протоколы произвольно.</li>
              <li>Структурированные ограничения и ваш отказ от отдельных практик применяются до назначения; потенциально неподходящие практики не выбираются автоматически.</li>
              <li>Если тема не подходит или нагрузка велика, можно перенести, пропустить, заменить действие или уменьшить бюджет в следующей адаптации.</li>
              <li>Прошлые версии и причины изменений сохраняются в истории; принятие рекомендации создаёт новую версию.</li>
            </ul>
            <div className="callout callout-warn" style={{ marginTop: 14 }}>Новая версия вступает в силу со следующего дня после принятия рекомендации. Сегодняшние задания не переписываются задним числом.</div>
          </Card>
        </div>

        <div className="stack">
          <Card>
            <SectionHeader title="Версии" description="История изменений программы." action={<History size={16} className="muted" />} />
            <div className="stack-sm">
              {(data.versionHistory ?? []).map((version) => (
                <div key={version.version} className="list-row">
                  <Badge tone={version.version === program.version ? 'primary' : 'neutral'}>v{version.version}</Badge>
                  <div className="grow"><strong className="small">{version.changeReason ?? 'Изменение программы'}</strong><div className="muted small">с {version.effectiveFrom} · создано {formatDateTime(version.createdAt)}</div></div>
                </div>
              ))}
            </div>
          </Card>
          <Card className="card-soft">
            <div className="cluster" style={{ alignItems: 'flex-start' }}>
              <ListChecks size={18} />
              <div>
                <h2 className="card-title">Нагрузка и восстановление</h2>
                <p className="muted small">Бюджет программы — это не медицинская норма. Если 80% соблюдения сопровождаются усталостью, плохим сном или болью, нагрузка снижается. Если соблюдение устойчиво, можно предложить увеличение, но только с вашего согласия.</p>
                <Link to="/app/settings" className="btn btn-ghost btn-sm" style={{ marginTop: 10 }}>Ограничения и дневной бюджет</Link>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
