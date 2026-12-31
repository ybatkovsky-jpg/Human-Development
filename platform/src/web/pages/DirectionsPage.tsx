import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, BookOpen, Compass, Layers3, Settings, Sparkles, Target, Trophy } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { percent } from '../lib/date';
import { Badge, Card, DirectionIcon, ErrorState, LoadingState, PageHeader } from '../components/ui';
import type { DirectionPersonal } from '../lib/types';

export function DirectionsPage() {
  const query = useQuery<{ directions: DirectionPersonal[]; note: string }>({
    queryKey: ['directions'],
    queryFn: () => api('/api/directions'),
  });

  if (query.isLoading) return <LoadingState text="Загружаем семь направлений…" />;
  if (query.isError) return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
  const directions = query.data?.directions ?? [];

  return (
    <div className="stack-xl">
      <PageHeader
        eyebrow="Личная карта"
        title="Семь направлений"
        description="У каждого направления — свой профиль, цели, показатели и практики. Приоритеты получают дополнительные задания, но все направления остаются в недельном цикле. Самооценка 0–10 — невалидированный самоотчёт, не диагноз."
        actions={<Link to="/app/program" className="btn btn-ghost"><Layers3 size={16} /> Программа</Link>}
      />
      <div className="direction-grid">
        {directions.map((direction) => (
          <Link
            key={direction.id}
            to={`/app/directions/${direction.slug}`}
            className="card card-hover direction-card"
            style={{ '--direction-color': direction.color } as React.CSSProperties}
          >
            <div className="direction-card-head">
              <span className="direction-icon"><DirectionIcon name={direction.icon} size={20} /></span>
              <div className="cluster" style={{ gap: 5 }}>
                {direction.priority > 0 ? <Badge tone="primary">приоритет {direction.priority}</Badge> : null}
              </div>
            </div>
            <h3>{direction.name}</h3>
            <p>{direction.description}</p>
            <div className="direction-card-foot">
              <span>{direction.selfRating !== null ? `самооценка ${direction.selfRating}/10` : 'Нет измерения'}</span>
              <span>{direction.recentTaskStats && direction.recentTaskStats.evaluated > 0 ? `ритм ${percent(direction.recentTaskStats.adherence)}` : 'Нет данных о ритме'}</span>
            </div>
          </Link>
        ))}
      </div>
      <Card>
        <h2 className="card-title" style={{ marginBottom: 10 }}>Другие разделы развития</h2>
        <div className="chips">
          <Link to="/app/program" className="chip"><Layers3 size={13} /> Персональная программа</Link>
          <Link to="/app/goals" className="chip"><Target size={13} /> Цели</Link>
          <Link to="/app/exercises" className="chip"><BookOpen size={13} /> Каталог упражнений</Link>
          <Link to="/app/challenges" className="chip"><Trophy size={13} /> Испытания</Link>
          <Link to="/app/analytics" className="chip"><BarChart3 size={13} /> Аналитика</Link>
          <Link to="/app/ai" className="chip"><Sparkles size={13} /> AI-помощник</Link>
          <Link to="/app/profile" className="chip"><Target size={13} /> Профиль</Link>
          <Link to="/app/settings" className="chip"><Settings size={13} /> Настройки</Link>
        </div>
      </Card>
      <Card className="card-soft">
        <div className="cluster" style={{ alignItems: 'flex-start', gap: 12 }}>
          <span className="state-icon"><Compass size={20} /></span>
          <div>
            <h2 className="card-title">Как читать эту карту</h2>
            <p className="muted small" style={{ maxWidth: 900 }}>
              Это не общий рейтинг и не оценка вашей ценности. Самооценка показывает, как вы сами воспринимаете направление; показатели выполнения — только то, насколько выдержан ритм программы. Нажмите на направление, чтобы увидеть упражнения, цели, метрики и испытания.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
