import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarPlus, Clock3, Info, MessageCircle, ShieldAlert, Sparkles } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { dateInTimeZone } from '../lib/date';
import { useToast } from '../lib/toast';
import { Badge, Button, Card, DirectionIcon, ErrorState, LoadingState, SectionHeader } from '../components/ui';
import type { ExerciseDetailResponse, Task } from '../lib/types';

const statusLabels: Record<string, string> = {
  PROVISIONAL_NOT_ACCEPTED: 'Провизорно; не принято как установленное доказательство',
  PLATFORM_PRACTICE_NOT_IN_EVIDENCE_DATABASE: 'Платформенная практика; отсутствует в исходной базе 40 упражнений',
  PROJECT_PROTOCOL_D_NOT_DIAGNOSTIC: 'Проектный протокол D; не диагностический инструмент',
};

export function ExercisePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { me } = useAuth();
  const { notify } = useToast();
  const query = useQuery<ExerciseDetailResponse>({
    queryKey: ['exercise', id],
    queryFn: () => api(`/api/catalog/exercises/${id}`),
    enabled: Boolean(id),
  });
  const addMutation = useMutation({
    mutationFn: (exercise: ExerciseDetailResponse['exercise']) =>
      api<{ task: Task }>('/api/tasks/custom', {
        method: 'POST',
        body: {
          title: exercise.name,
          instructions: `${exercise.protocol}${exercise.safety ? `\n\nБезопасность: ${exercise.safety}` : ''}`,
          directionId: exercise.directionId,
          kind: 'one_off',
          durationMin: exercise.durationMin,
          dueDate: dateInTimeZone(new Date(), me?.profile.timezone),
        },
      }),
    onSuccess: async (result) => {
      notify('Разовое задание добавлено в календарь', 'success');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['history'] }),
      ]);
      navigate(`/app/tasks/${result.task.id}`);
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  if (query.isLoading) return <LoadingState text="Открываем карточку упражнения…" />;
  if (query.isError) return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
  const { exercise, version } = query.data!;
  const budget = me?.profile.dailyMinutes ?? 30;
  const tooLong = exercise.durationMin > budget;
  const style = { '--direction-color': exercise.directionColor } as React.CSSProperties;

  return (
    <div className="stack-xl" style={style}>
      <Link to="/app/exercises" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }}><ArrowLeft size={15} /> Каталог упражнений</Link>
      <header className="page-head">
        <div>
          <div className="eyebrow">{exercise.directionName} · {exercise.id}</div>
          <h1 className="page-title">{exercise.name}</h1>
          <p className="page-lead">{exercise.protocol}</p>
        </div>
        <div className="page-actions">
          <Link to={`/app/ai?exercise=${encodeURIComponent(exercise.id)}&kind=exercise_explanation`} className="btn btn-ghost"><MessageCircle size={16} /> Объяснить с AI</Link>
          <Button variant="primary" onClick={() => addMutation.mutate(exercise)} disabled={addMutation.isPending || tooLong}>
            {addMutation.isPending ? 'Добавляем…' : <><CalendarPlus size={16} /> Добавить на сегодня</>}
          </Button>
        </div>
      </header>

      {tooLong ? (
        <div className="callout callout-warn"><strong>Бюджет дня меньше длительности практики.</strong> Ваш доступный бюджет — {budget} минут, а упражнение — {exercise.durationMin}. Сначала измените бюджет в настройках или выберите более короткую практику; мы не сокращаем протокол автоматически.</div>
      ) : null}

      <div className="page-grid">
        <div className="stack">
          <Card>
            <SectionHeader title="Как выполнять" />
            <p className="task-instruction">{exercise.protocol}</p>
            <div className="divider" />
            <div className="grid-2">
              <div><div className="field-label">Цель</div><p className="muted" style={{ marginTop: 4 }}>{exercise.target ?? 'не указана'}</p></div>
              <div><div className="field-label">Что отмечать</div><p className="muted" style={{ marginTop: 4 }}>{exercise.metric ?? 'по ощущениям и результату'}</p></div>
              <div><div className="field-label">Длительность</div><p className="muted" style={{ marginTop: 4 }}>{exercise.durationMin} минут</p></div>
              <div><div className="field-label">Частота</div><p className="muted" style={{ marginTop: 4 }}>{exercise.frequency ?? 'индивидуально'}</p></div>
            </div>
          </Card>

          <Card>
            <SectionHeader title="Безопасность и ограничения" />
            <div className="callout callout-warn"><ShieldAlert size={18} style={{ verticalAlign: '-4px', marginRight: 6 }} /><strong>Не через боль и истощение.</strong> {exercise.safety ?? 'Остановитесь при ухудшении самочувствия.'}</div>
            <ul className="bulleted" style={{ marginTop: 14 }}>
              <li>Это не медицинская рекомендация и не персональное назначение.</li>
              <li>При хронических заболеваниях, симптомах или сомнениях согласуйте нагрузку с врачом.</li>
              <li>При боли в груди, обмороке, выраженной одышке или устойчивом ухудшении состояния прекратите нагрузку и обратитесь за помощью.</li>
              <li>Не заменяйте лечение практиками и не проводите самостоятельную травматическую экспозицию.</li>
            </ul>
          </Card>

          <Card>
            <SectionHeader title="Происхождение и доказательность" description="Статус не повышается платформой и не переписывается." />
            <div className="grid-2">
              <div><div className="field-label">Происхождение</div><p className="muted small" style={{ marginTop: 4 }}>{exercise.isPlatformPractice ? 'Платформенная практика, добавленная для полноты семи направлений.' : 'Импортировано из исследовательского каталога проекта.'}</p></div>
              <div><div className="field-label">Предварительная оценка / доза</div><p className="muted small" style={{ marginTop: 4 }}>evidence: {exercise.evidenceProvisional ?? '—'} · dose: {exercise.doseEvidence ?? 'D'}</p></div>
              <div><div className="field-label">Статус проверки</div><p className="muted small" style={{ marginTop: 4 }}>{statusLabels[exercise.gradeStatus] ?? exercise.gradeStatus}</p></div>
              <div><div className="field-label">Источники (ID)</div><p className="muted small" style={{ marginTop: 4 }}>{exercise.sourceUids.length ? exercise.sourceUids.join(', ') : 'отдельные источники не заявлены'}</p></div>
            </div>
            {exercise.evidenceLimitation ? <div className="insight-box" style={{ marginTop: 14 }}><strong>Ограничение</strong><p>{exercise.evidenceLimitation}</p></div> : null}
            {exercise.evidenceSupportScope ? <p className="source-details" style={{ marginTop: 10 }}>Область поддержки: {exercise.evidenceSupportScope}</p> : null}
            <div className="divider" />
            <div className="source-details">
              <div>origin: <code>{exercise.origin}</code></div>
              <div>версия упражнения: {exercise.version}; источник версии: {version?.sourceFile ?? '—'}</div>
              {exercise.sourceCandidate ? <div>source_candidate: {exercise.sourceCandidate}</div> : null}
            </div>
            <p className="field-hint" style={{ marginTop: 10 }}>Подробные выдержки и ограничения источников доступны в исследовательском репозитории; приложение не придумывает отсутствующие обоснования.</p>
          </Card>
        </div>

        <div className="stack">
          <Card style={style}>
            <div className="cluster"><span className="direction-icon"><DirectionIcon name={exercise.directionId === 'physical' ? 'Activity' : 'Sparkles'} size={18} /></span><div><strong>{exercise.directionName}</strong><div className="muted small">{exercise.durationMin} минут · {exercise.frequency ?? 'индивидуально'}</div></div></div>
            <div className="divider" />
            <div className="stack-sm">
              {exercise.isPlatformPractice ? <Badge tone="warn">вне исходной базы 40</Badge> : <Badge tone="neutral">каталог исследования</Badge>}
              <Badge tone="neutral"><Clock3 size={12} /> {exercise.durationMin} мин</Badge>
              <Badge tone="accent"><Sparkles size={12} /> можно добавить как разовое задание</Badge>
            </div>
            <p className="field-hint" style={{ marginTop: 12 }}>Добавление разового задания не заменяет основную программу. Проверьте, что суммарная нагрузка сегодня не превышает ваш бюджет.</p>
          </Card>
          <Card className="card-soft">
            <div className="cluster" style={{ alignItems: 'flex-start' }}>
              <Info size={18} />
              <div>
                <h2 className="card-title">Как это связано с планом</h2>
                <p className="muted small">Упражнение можно выполнить как дополнительную практику, если оно посильно. В программе оно появится в свой день и с учётом бюджета. Решение об увеличении или уменьшении нагрузки остаётся за вами.</p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
