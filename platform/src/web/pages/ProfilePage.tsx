import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Download, Settings, ShieldCheck, Target, UserRound } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate } from '../lib/date';
import { Badge, Card, DirectionIcon, ErrorState, LoadingState, PageHeader, SectionHeader } from '../components/ui';
import type { DirectionPersonal, Goal } from '../lib/types';
import { LIMITATION_LABELS, normalizeExcludedExerciseIds, normalizeLimitations } from '../../shared/constraints';

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'У';
}

export function ProfilePage() {
  const { me } = useAuth();
  const directionsQuery = useQuery<{ directions: DirectionPersonal[] }>({ queryKey: ['directions'], queryFn: () => api('/api/directions') });
  const goalsQuery = useQuery<{ goals: Goal[] }>({ queryKey: ['goals', 'active'], queryFn: () => api('/api/goals?status=active') });
  if (!me) return <LoadingState />;
  if (directionsQuery.isError) return <ErrorState message={errorMessage(directionsQuery.error)} onRetry={() => void directionsQuery.refetch()} />;
  const directions = directionsQuery.data?.directions ?? me.directions;
  const goals = goalsQuery.data?.goals ?? [];
  const name = me.user.displayName || 'Участник';
  const timezone = me.profile.timezone;
  const limitationCodes = normalizeLimitations(me.profile.constraints.limitations);
  const excludedExerciseIds = normalizeExcludedExerciseIds(me.profile.constraints.excludedExerciseIds);

  return (
    <div className="stack-xl">
      <PageHeader
        eyebrow="Личный профиль"
        title={name}
        description="Здесь собраны ваши условия участия, доступное время, приоритеты и личная карта самооценки. Это не медицинская карта и не измерение ценности человека."
        actions={<><Link to="/app/settings" className="btn btn-primary"><Settings size={16} /> Настройки</Link></>}
      />
      <Card>
        <div className="cluster" style={{ alignItems: 'center', gap: 18 }}>
          <span className="avatar" style={{ width: 70, height: 70, fontSize: '1.4rem' }}>{initials(name)}</span>
          <div className="grow">
            <h2 style={{ fontSize: '1.5rem', marginBottom: 4 }}>{name}</h2>
            <div className="cluster">
              <Badge tone={me.user.isDev ? 'warn' : me.telegram.linked ? 'good' : 'neutral'}><UserRound size={13} /> {me.user.isDev ? 'локальный профиль' : me.telegram.linked ? 'Telegram подключён' : 'профиль'}</Badge>
              <span className="muted small">Часовой пояс: {timezone}</span>
              {me.telegram.linked && me.telegram.botUsername ? <span className="muted small">бот @{me.telegram.botUsername}</span> : null}
            </div>
          </div>
          <Link to="/app/settings" className="icon-btn" aria-label="Открыть настройки"><ArrowUpRight size={20} /></Link>
        </div>
        <div className="divider" />
        <div className="grid-4 metrics-grid">
          <div><div className="kpi-label">Доступно в день</div><div className="kpi-value" style={{ fontSize: '1.5rem' }}>{me.profile.dailyMinutes} <small style={{ fontSize: '.8rem', fontWeight: 500 }}>мин</small></div></div>
          <div><div className="kpi-label">Приоритетов</div><div className="kpi-value" style={{ fontSize: '1.5rem' }}>{me.directions.filter((direction) => direction.priority > 0).length}</div></div>
          <div><div className="kpi-label">Активных целей</div><div className="kpi-value" style={{ fontSize: '1.5rem' }}>{goals.length}</div></div>
          <div><div className="kpi-label">Обследование</div><div className="kpi-value" style={{ fontSize: '1.2rem' }}>{me.profile.onboardingCompletedAt ? 'завершено' : 'не завершено'}</div><div className="kpi-note">{me.profile.onboardingCompletedAt ? formatDate(me.profile.onboardingCompletedAt, { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</div></div>
        </div>
        <div className="cluster" style={{ marginTop: 16 }}>
          <Badge tone={me.consents.privacy ? 'good' : 'danger'}><ShieldCheck size={13} /> согласие на данные: {me.consents.privacy ? 'да' : 'нет'}</Badge>
          <Badge tone={me.consents.aiProcessing ? 'good' : 'neutral'}>AI-обработка: {me.consents.aiProcessing ? 'разрешена' : 'выключена'}</Badge>
          <Badge tone={me.telegram.notificationsEnabled ? 'primary' : 'neutral'}>Telegram-уведомления: {me.telegram.notificationsEnabled ? 'включены' : 'выключены'}</Badge>
        </div>
      </Card>

      <div className="page-grid">
        <div className="stack">
          <Card>
            <SectionHeader title="Личная карта" description="Семь направлений и ваша самооценка 0–10. Показатели не складываются в общий рейтинг." action={<Link to="/app/directions" className="btn btn-ghost btn-sm">Все направления <ArrowUpRight size={14} /></Link>} />
            <div className="stack-sm">
              {directions.map((direction) => (
                <Link key={direction.id} to={`/app/directions/${direction.slug}`} className="list-row link-reset" style={{ alignItems: 'center', '--direction-color': direction.color } as React.CSSProperties}>
                  <span className="direction-icon" style={{ width: 34, height: 34, borderRadius: 10 }}><DirectionIcon name={direction.icon} size={17} /></span>
                  <span className="grow"><strong>{direction.name}</strong><small className="muted" style={{ display: 'block' }}>{direction.description}</small></span>
                  <span style={{ textAlign: 'right' }}>{direction.selfRating !== null ? <strong>{direction.selfRating}/10</strong> : <span className="small muted">Нет измерения</span>}{direction.priority > 0 ? <span className="badge badge-primary" style={{ display: 'block', marginTop: 4 }}>приоритет {direction.priority}</span> : null}</span>
                </Link>
              ))}
            </div>
          </Card>
          <Card>
            <SectionHeader title="Активные цели" action={<Link to="/app/goals" className="btn btn-ghost btn-sm">Управлять целями</Link>} />
            {goals.length === 0 ? <p className="empty-line">Сейчас активных целей нет. Их можно добавить в разделе целей.</p> : <div className="stack-sm">{goals.slice(0, 6).map((goal) => <div className="list-row" key={goal.id}><Target size={16} /><div className="grow"><strong>{goal.title}</strong>{goal.targetDate ? <div className="muted small">до {formatDate(goal.targetDate)}</div> : null}</div></div>)}</div>}
          </Card>
        </div>
        <div className="stack">
          <Card>
            <SectionHeader title="Что вы сообщили о себе" />
            <div className="stack-sm">
              <div><div className="field-label">Ограничения для автоматического подбора</div><p className="muted small" style={{ marginTop: 4 }}>{limitationCodes.length > 0 ? limitationCodes.map((code) => LIMITATION_LABELS[code]).join(' · ') : 'не заданы'}</p></div>
              <div><div className="field-label">Ограничения и обстоятельства</div><p className="muted small" style={{ marginTop: 4 }}>{typeof me.profile.constraints.constraints === 'string' && me.profile.constraints.constraints ? me.profile.constraints.constraints : 'не указаны'}</p></div>
              <div><div className="field-label">Возможности и поддержка</div><p className="muted small" style={{ marginTop: 4 }}>{typeof me.profile.constraints.opportunities === 'string' && me.profile.constraints.opportunities ? me.profile.constraints.opportunities : 'не указаны'}</p></div>
              <div><div className="field-label">Исключённые вами практики</div><p className="muted small" style={{ marginTop: 4 }}>{excludedExerciseIds.length > 0 ? `${excludedExerciseIds.length} шт. — не попадут в новые версии программы` : 'нет'}</p></div>
              <div><div className="field-label">Интересы</div><div className="chips" style={{ marginTop: 5 }}>{me.profile.interests.length ? me.profile.interests.map((item) => <span key={item} className="chip">{item}</span>) : <span className="muted small">не указаны</span>}</div></div>
            </div>
            <div className="divider" />
            <Link to="/app/settings" className="btn btn-ghost btn-sm">Изменить данные</Link>
          </Card>
          <Card className="card-soft">
            <div className="cluster" style={{ alignItems: 'flex-start' }}>
              <Download size={18} />
              <div><h2 className="card-title">Ваши данные</h2><p className="muted small">В настройках доступны экспорт всех личных данных и удаление аккаунта. Исследовательские материалы и каталог не являются вашими персональными данными.</p><Link to="/app/settings" className="btn btn-ghost btn-sm" style={{ marginTop: 10 }}>Открыть настройки</Link></div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
