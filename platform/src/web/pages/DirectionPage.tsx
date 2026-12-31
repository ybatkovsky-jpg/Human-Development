import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, BarChart3, CalendarDays, CircleHelp, Target, Trophy } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { formatDate, formatNumber, percent } from '../lib/date';
import { Badge, Card, DirectionIcon, EmptyState, ErrorState, LoadingState, ProgressBar, SectionHeader } from '../components/ui';
import type { DirectionDetailResponse, Goal } from '../lib/types';

export function DirectionPage() {
  const { slug } = useParams();
  const detailQuery = useQuery<DirectionDetailResponse>({
    queryKey: ['direction', slug],
    queryFn: () => api(`/api/directions/${slug}`),
    enabled: Boolean(slug),
  });
  const goalsQuery = useQuery<{ goals: Goal[] }>({
    queryKey: ['goals', 'direction', slug],
    queryFn: () => api(`/api/goals?directionId=${encodeURIComponent(slug ?? '')}&status=active`),
    enabled: Boolean(slug),
  });

  if (detailQuery.isLoading) return <LoadingState text="Открываем направление…" />;
  if (detailQuery.isError) return <ErrorState message={errorMessage(detailQuery.error)} onRetry={() => void detailQuery.refetch()} />;
  const data = detailQuery.data!;
  const direction = data.direction;
  const rating = data.selfRating;
  const goals = goalsQuery.data?.goals ?? [];
  const style = { '--direction-color': direction.color } as React.CSSProperties;

  return (
    <div className="stack-xl" style={style}>
      <Link to="/app/directions" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }}><ArrowLeft size={15} /> Все направления</Link>
      <div className="direction-banner">
        <span className="direction-icon"><DirectionIcon name={direction.icon} size={26} /></span>
        <div className="grow">
          <div className="eyebrow" style={{ color: direction.color }}>направление · {direction.name}</div>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.25rem)' }}>{direction.name}</h1>
          <p>{direction.description}</p>
        </div>
        {data.directionProfile.priority > 0 ? <Badge tone="primary">приоритет {data.directionProfile.priority}</Badge> : <Badge tone="neutral">без приоритета</Badge>}
      </div>

      <div className="page-grid">
        <div className="stack">
          <Card>
            <SectionHeader title="Практики направления" description={`${data.exercises.length} упражнений из каталога с сохранением происхождения и статуса доказательности.`} />
            {data.exercises.length === 0 ? (
              <EmptyState title="Практик пока нет" />
            ) : (
              <div className="grid-2">
                {data.exercises.map((exercise) => (
                  <Link key={exercise.id} to={`/app/exercises/${exercise.id}`} className="card card-hover exercise-card" style={{ boxShadow: 'none', padding: 16 }}>
                    <div className="between">
                      <div className="cluster"><strong>{exercise.name}</strong></div>
                      <Badge tone={exercise.isPlatformPractice ? 'warn' : 'neutral'}>{exercise.isPlatformPractice ? 'практика платформы' : 'каталог проекта'}</Badge>
                    </div>
                    <p>{exercise.protocol}</p>
                    <div className="exercise-meta">
                      <span className="badge badge-neutral">{exercise.durationMin} мин</span>
                      <span className="badge badge-neutral">{exercise.frequency ?? 'индивидуально'}</span>
                      <span className="badge badge-neutral">доза {exercise.doseEvidence}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <SectionHeader title="Показатели" description="Только в собственных единицах. Никакого общего индекса личности." action={<Link to="/app/analytics" className="btn btn-ghost btn-sm"><BarChart3 size={14} /> Аналитика</Link>} />
            {data.metrics.length === 0 ? <p className="empty-line">Для направления пока нет метрик.</p> : (
              <div>
                {data.metrics.map((metric) => (
                  <div className="metric-row" key={metric.id}>
                    <div>
                      <div className="metric-row-name">{metric.name}</div>
                      <div className="metric-row-meta">{metric.unit} · {metric.frequency} · {metric.isValidated ? 'валидированная шкала' : 'невалидированный самоотчёт'} </div>
                    </div>
                    <div className="metric-row-value">
                      {metric.latest?.value !== undefined && metric.latest?.value !== null ? `${formatNumber(metric.latest.value)} ${metric.unit}` : metric.latest?.valueText ?? 'нет данных'}
                      {metric.series && metric.series.length > 0 ? <small>{metric.series.length} замер(ов)</small> : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="callout callout-info" style={{ marginTop: 12 }}>
              <strong>Что добавлять.</strong> В разделе аналитики можно внести сон, усталость, силу, воспроизведение или другой показатель. Самооценка 0–10 — невалидированная шкала, а PSS-10/BRS — не диагноз и требуют валидированной языковой версии.
            </div>
          </Card>

          <Card>
            <SectionHeader title="Испытания направления" description="Добровольные испытания с целью, условиями и самопроверкой." action={<Link to="/app/challenges" className="btn btn-ghost btn-sm"><Trophy size={14} /> Все испытания</Link>} />
            {data.challenges.length === 0 ? <p className="empty-line">Испытаний для направления пока нет.</p> : (
              <div className="list">
                {data.challenges.map((challenge) => (
                  <Link to="/app/challenges" key={challenge.id} className="list-row link-reset">
                    <span className="task-direction-dot" style={{ '--direction-color': direction.color } as React.CSSProperties} />
                    <div className="grow"><strong>{challenge.title}</strong><div className="muted small">{challenge.level} · {challenge.durationDays} дней</div></div>
                    <ArrowRight size={16} className="muted" />
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="stack">
          <Card>
            <SectionHeader title="Личный профиль" description="Исходная и текущая самооценка." />
            <div className="cluster" style={{ gap: 18 }}>
              <div className="ring" style={{ width: 86, height: 86 }} role="img" aria-label={data.directionProfile.selfRating !== null ? `Самооценка направления: ${data.directionProfile.selfRating} из 10` : 'Самооценка направления: нет измерения'}>
                <svg width="86" height="86" viewBox="0 0 86 86" aria-hidden="true">
                  <circle cx="43" cy="43" r="34" fill="none" stroke="var(--surface-3)" strokeWidth="7" />
                  <circle cx="43" cy="43" r="34" fill="none" stroke={direction.color} strokeWidth="7" strokeLinecap="round" strokeDasharray={213.6} strokeDashoffset={213.6 - ((data.directionProfile.selfRating ?? 0) / 10) * 213.6} transform="rotate(-90 43 43)" />
                </svg>
                <span className="ring-label">{data.directionProfile.selfRating ?? '—'}<small>/10</small></span>
              </div>
              <div>
                <strong>{rating?.latestValue !== null && rating?.latestValue !== undefined ? `${rating.latestValue}/10` : 'Нет измерения'}</strong>
                <p className="muted small">Первая: {rating?.firstValue ?? 'Нет измерения'} · изменение: {rating?.absoluteChange !== null && rating?.absoluteChange !== undefined ? `${rating.absoluteChange > 0 ? '+' : ''}${rating.absoluteChange}` : 'не рассчитывается'}</p>
              </div>
            </div>
            <p className="field-hint" style={{ marginTop: 12 }}>Это не психологический тест и не диагноз. Динамика самооценки полезна только как личный ориентир.</p>
            {data.directionProfile.selfGoal ? <div className="insight-box" style={{ marginTop: 14 }}><strong>Цель из обследования</strong><p>{data.directionProfile.selfGoal}</p></div> : null}
            {goals.length > 0 ? (
              <div style={{ marginTop: 14 }}>
                <div className="field-label" style={{ marginBottom: 7 }}>Активные цели</div>
                <div className="stack-sm">{goals.map((goal) => <div className="list-row" key={goal.id}><Target size={16} /><div className="grow"><strong>{goal.title}</strong><div className="muted small">{goal.targetDate ? `до ${formatDate(goal.targetDate)}` : 'без срока'}</div></div></div>)}</div>
              </div>
            ) : <p className="empty-line" style={{ marginTop: 14 }}>Целей пока нет. <Link to="/app/goals">Добавить цель</Link></p>}
          </Card>

          <Card>
            <SectionHeader title="Ритм за 30 дней" action={<Link to="/app/calendar" className="btn btn-ghost btn-sm"><CalendarDays size={14} /> Календарь</Link>} />
            {data.recentTaskStats ? (
              <>
                <div className="between"><span className="muted small">Соблюдение</span><strong>{data.recentTaskStats.evaluated > 0 ? percent(data.recentTaskStats.adherence) : 'Нет данных'}</strong></div>
                <ProgressBar value={data.recentTaskStats.evaluated > 0 ? data.recentTaskStats.adherence * 100 : 0} color={direction.color} label={`Соблюдение: ${direction.name}${data.recentTaskStats.evaluated > 0 ? `, ${percent(data.recentTaskStats.adherence)}` : ', нет итоговых данных'}`} />
                <p className="muted small" style={{ marginTop: 10 }}>Итоговых заданий: {data.recentTaskStats.evaluated}; выполнено {data.recentTaskStats.completed}; частично {data.recentTaskStats.partial}; пропущено {data.recentTaskStats.skipped}; запланировано {data.recentTaskStats.scheduled}.</p>
              </>
            ) : <p className="empty-line">Заданий этого направления пока не было.</p>}
          </Card>

          <Card className="card-soft">
            <div className="cluster" style={{ alignItems: 'flex-start' }}>
              <CircleHelp size={18} />
              <div>
                <h2 className="card-title">Статус данных</h2>
                <p className="muted small">{data.researchNote}</p>
                {data.exercises.some((exercise) => exercise.isPlatformPractice) ? <p className="field-hint" style={{ marginTop: 8 }}>Платформенные практики помечены отдельно; для них не заявляется отдельное научное обоснование.</p> : null}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
