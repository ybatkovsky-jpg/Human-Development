import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Clock3, Search, SlidersHorizontal } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Badge, Card, DirectionIcon, EmptyState, ErrorState, LoadingState, PageHeader } from '../components/ui';
import type { Exercise } from '../lib/types';

export function ExercisesPage() {
  const { me } = useAuth();
  const query = useQuery<{ exercises: Exercise[] }>({
    queryKey: ['catalog', 'exercises'],
    queryFn: () => api('/api/catalog/exercises'),
  });
  const [direction, setDirection] = useState('all');
  const [search, setSearch] = useState('');
  const directions = useMemo(() => me?.directions ?? [], [me?.directions]);
  const exercises = query.data?.exercises ?? [];
  const filtered = exercises.filter((exercise) => {
    if (direction !== 'all' && exercise.directionId !== direction) return false;
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return `${exercise.name} ${exercise.protocol} ${exercise.target ?? ''} ${exercise.metric ?? ''}`.toLowerCase().includes(needle);
  });
  const importedCount = exercises.filter((exercise) => !exercise.isPlatformPractice).length;
  const platformCount = exercises.filter((exercise) => exercise.isPlatformPractice).length;

  if (query.isLoading) return <LoadingState text="Открываем каталог упражнений…" />;
  if (query.isError) return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;

  return (
    <div className="stack-xl">
      <PageHeader
        eyebrow="Библиотека практик"
        title="Упражнения"
        description="40 упражнений из исследовательского каталога и 18 отмеченных платформенных практик для социального, творческого и практического направления. Происхождение и статус доказательности сохранены."
        actions={<Badge tone="neutral"><BookOpen size={14} /> {exercises.length} практик</Badge>}
      />

      <div className="grid-4 metrics-grid">
        <Card className="kpi-card"><span className="kpi-label">Всего</span><span className="kpi-value">{exercises.length}</span><span className="kpi-note">во всех семи направлениях</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Из исследования</span><span className="kpi-value">{importedCount}</span><span className="kpi-note">с исходными ID и провизорным статусом</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Платформенные</span><span className="kpi-value">{platformCount}</span><span className="kpi-note">явно вне исходной базы 40</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Направлений</span><span className="kpi-value">7</span><span className="kpi-note">включая социальное, творческое, практическое</span></Card>
      </div>

      <Card>
        <div className="form-grid" style={{ alignItems: 'end' }}>
          <label className="field">
            <span className="field-label">Поиск по названию, протоколу, цели</span>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--muted)' }} aria-hidden="true" />
              <input className="input" style={{ paddingLeft: 36 }} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Например: ходьба, внимание, проект" />
            </div>
          </label>
          <div>
            <div className="field-label" style={{ marginBottom: 8 }}><SlidersHorizontal size={14} style={{ verticalAlign: '-2px' }} /> Направление</div>
            <div className="chips">
              <button type="button" className={`chip ${direction === 'all' ? 'chip-active' : ''}`} onClick={() => setDirection('all')}>Все</button>
              {directions.map((item) => (
                <button key={item.id} type="button" className={`chip ${direction === item.id ? 'chip-active' : ''}`} style={{ '--direction-color': item.color } as React.CSSProperties} onClick={() => setDirection(item.id)}>
                  <DirectionIcon name={item.icon} size={13} /> {item.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={<Search size={22} />} title="Ничего не найдено" text="Попробуйте изменить поиск или выбрать другое направление." />
      ) : (
        <div className="direction-grid">
          {filtered.map((exercise) => (
            <Link key={exercise.id} to={`/app/exercises/${exercise.id}`} className="card card-hover exercise-card" style={{ '--direction-color': exercise.directionColor } as React.CSSProperties}>
              <div className="between">
                <span className="cluster"><span className="direction-icon"><DirectionIcon name={directions.find((item) => item.id === exercise.directionId)?.icon ?? 'Activity'} size={18} /></span></span>
                {exercise.isPlatformPractice ? <Badge tone="warn">вне базы 40</Badge> : <Badge tone="neutral">ID {exercise.id}</Badge>}
              </div>
              <div>
                <h3 className="card-title">{exercise.name}</h3>
                <div className="muted small">{exercise.directionName}</div>
              </div>
              <p>{exercise.protocol}</p>
              <div className="exercise-meta">
                <span className="badge badge-neutral"><Clock3 size={12} /> {exercise.durationMin} мин</span>
                <span className="badge badge-neutral">{exercise.doseEvidence ? `доза ${exercise.doseEvidence}` : 'доза D'}</span>
                {exercise.evidenceProvisional ? <span className="badge badge-neutral">предв. {exercise.evidenceProvisional}</span> : null}
              </div>
            </Link>
          ))}
        </div>
      )}
      <p className="field-hint">Подробности доказательности открываются внутри карточки. Платформенные практики не выдают себя за проверенные протоколы.</p>
    </div>
  );
}
