import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock, Check, Clock3, Info, RotateCcw, ShieldAlert, SkipForward, XCircle } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDateTime } from '../lib/date';
import { useToast } from '../lib/toast';
import { Badge, Button, Card, DirectionIcon, ErrorState, Field, LoadingState, Modal, SectionHeader, TaskStatusBadge, taskKindLabels, taskStatusLabels } from '../components/ui';
import type { Task } from '../lib/types';

export function TaskPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { me } = useAuth();
  const { notify } = useToast();
  const taskQuery = useQuery<{ task: Task }>({
    queryKey: ['task', id],
    queryFn: () => api(`/api/tasks/instances/${id}`),
    enabled: Boolean(id),
  });
  const [note, setNote] = useState('');
  const [minutes, setMinutes] = useState(20);
  const [effort, setEffort] = useState(5);
  const [difficulty, setDifficulty] = useState(5);
  const [progress, setProgress] = useState(50);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [selectedDate, setSelectedDate] = useState('');
  const [skipOpen, setSkipOpen] = useState(false);
  const [skipReason, setSkipReason] = useState('');
  const task = taskQuery.data?.task;
  const timezone = me?.profile.timezone ?? 'UTC';

  useEffect(() => {
    if (!task) return;
    setMinutes(task.durationMin);
    setSelectedDate(task.dueDate);
    setProgress(50);
    setChecked(Object.fromEntries(task.checklist.map((_, index) => [index, false])));
  }, [task]);

  const checklistItems = task?.checklist ?? [];
  const allChecked = checklistItems.every((_, index) => checked[index]);
  const anyChecked = checklistItems.some((_, index) => checked[index]);

  async function invalidate() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['task', id] }),
      queryClient.invalidateQueries({ queryKey: ['tasks'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['history'] }),
      queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      queryClient.invalidateQueries({ queryKey: ['recommendations'] }),
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
      queryClient.invalidateQueries({ queryKey: ['direction', task?.direction.slug] }),
    ]);
  }

  const completeMutation = useMutation({
    mutationFn: (status: 'completed' | 'partial') =>
      api(`/api/tasks/instances/${id}/complete`, {
        method: 'POST',
        body: {
          status,
          progress: status === 'partial' ? progress : undefined,
          note: note.trim() || undefined,
          completedMinutes: minutes,
          perceivedEffort: effort,
          difficulty,
          checklist: checklistItems.map((text, index) => ({ text, done: Boolean(checked[index]) })),
        },
      }),
    onSuccess: async () => {
      notify('Результат сохранён', 'success');
      await invalidate();
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  const skipMutation = useMutation({
    mutationFn: () => api(`/api/tasks/instances/${id}/skip`, { method: 'POST', body: { reason: skipReason.trim() || undefined } }),
    onSuccess: async () => {
      setSkipOpen(false);
      setSkipReason('');
      notify('Задание отмечено как пропущенное. Это не долг.', 'info');
      await invalidate();
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  const rescheduleMutation = useMutation({
    mutationFn: () => api(`/api/tasks/instances/${id}/reschedule`, { method: 'POST', body: { dueDate: selectedDate } }),
    onSuccess: async () => {
      notify('Задание перенесено', 'success');
      await invalidate();
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  const repeatMutation = useMutation({
    mutationFn: () => api<{ task: Task }>(`/api/tasks/instances/${id}/repeat`, { method: 'POST', body: {} }),
    onSuccess: async (result) => {
      notify('Создан новый экземпляр задания', 'success');
      await invalidate();
      navigate(`/app/tasks/${result.task.id}`);
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  const cancelMutation = useMutation({
    mutationFn: () => api(`/api/tasks/instances/${id}/cancel`, { method: 'POST' }),
    onSuccess: async () => {
      notify('Задание отменено. Оно не входит в знаменатель соблюдения.', 'info');
      await invalidate();
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  const directionIcon = useMemo(
    () => me?.directions.find((direction) => direction.id === task?.direction.id)?.icon ?? 'Sparkles',
    [me?.directions, task?.direction.id],
  );

  if (taskQuery.isLoading) return <LoadingState text="Открываем задание…" />;
  if (taskQuery.isError) return <ErrorState message={errorMessage(taskQuery.error)} onRetry={() => void taskQuery.refetch()} />;
  if (!task) return <ErrorState message="Задание не найдено" />;
  const isOpen = task.status === 'scheduled' || task.status === 'partial';
  const style = { '--direction-color': task.direction.color } as React.CSSProperties;

  return (
    <div className="stack-xl" style={style}>
      <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => navigate(-1)}><ArrowLeft size={15} /> Назад</button>
      <header className="page-head">
        <div>
          <div className="eyebrow">{task.direction.name} · {taskKindLabels[task.kind]} · {task.dueDate}</div>
          <h1 className="page-title">{task.title}</h1>
          <div className="cluster task-status-box" style={{ marginTop: 10 }}>
            <TaskStatusBadge status={task.status} />
            <Badge tone="neutral"><Clock3 size={12} /> {task.durationMin} мин</Badge>
            {task.status === 'partial' ? <Badge tone="primary">прогресс {task.progress}%</Badge> : null}
          </div>
        </div>
        <div className="page-actions">
          <Link to={`/app/directions/${task.direction.slug}`} className="btn btn-ghost"><DirectionIcon name={directionIcon} size={15} /> Направление</Link>
        </div>
      </header>

      <div className="task-detail-grid">
        <div className="stack">
          <Card>
            <SectionHeader title="Инструкция" description="Сделайте посильный объём. Если практика не подходит сегодня, перенесите или пропустите без компенсации." />
            <p className="task-instruction">{task.instructions}</p>
            {task.exercise?.safety ? (
              <div className="callout callout-warn" style={{ marginTop: 16 }}>
                <strong><ShieldAlert size={16} style={{ verticalAlign: '-3px', marginRight: 5 }} /> Безопасность.</strong> {task.exercise.safety}
              </div>
            ) : null}
            {task.checklist.length > 0 ? (
              <div style={{ marginTop: 18 }}>
                <div className="field-label" style={{ marginBottom: 8 }}>Шаги задания</div>
                <div className="stack-sm">
                  {task.checklist.map((item, index) => (
                    <label className="checkbox-row" key={`${item}-${index}`}>
                      <input type="checkbox" checked={Boolean(checked[index])} onChange={(event) => setChecked((current) => ({ ...current, [index]: event.target.checked }))} disabled={!isOpen} />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
                <p className="field-hint" style={{ marginTop: 6 }}>Для статуса «выполнено» отметьте все шаги. Если выполнена только часть — сохраните частичный результат.</p>
              </div>
            ) : null}
          </Card>

          {isOpen ? (
            <Card>
              <SectionHeader title="Внести результат" description="Можно не писать длинный отчёт. Важнее честно отметить, что произошло." />
              <div className="form-stack">
                <Field label="Заметка о выполнении" hint="Что получилось, что было трудно, что изменить в следующий раз. Необязательно.">
                  <textarea className="textarea" value={note} onChange={(event) => setNote(event.target.value)} maxLength={4000} placeholder="Короткая рефлексия..." />
                </Field>
                <div className="form-grid">
                  <Field label="Сколько минут реально заняло" hint={`План: ${task.durationMin} минут.`}>
                    <input className="input" type="number" min={0} max={600} value={minutes} onChange={(event) => setMinutes(Math.max(0, Math.min(600, Number(event.target.value) || 0)))} />
                  </Field>
                  <Field label="Насколько трудно было (0–10)" hint="Субъективная оценка; не сравнивайте с другими.">
                    <div className="range-row"><input className="range" type="range" min={0} max={10} step={1} value={difficulty} onChange={(event) => setDifficulty(Number(event.target.value))} /><span className="range-value">{difficulty}</span></div>
                  </Field>
                  <Field label="Сколько сил ушло (0–10)" hint="Это не медицинская шкала.">
                    <div className="range-row"><input className="range" type="range" min={0} max={10} step={1} value={effort} onChange={(event) => setEffort(Number(event.target.value))} /><span className="range-value">{effort}</span></div>
                  </Field>
                  {task.status === 'partial' || (checklistItems.length > 0 && anyChecked && !allChecked) ? (
                    <Field label="Прогресс, %" hint="Для частичного выполнения.">
                      <div className="range-row"><input className="range" type="range" min={1} max={99} step={1} value={progress} onChange={(event) => setProgress(Number(event.target.value))} /><span className="range-value">{progress}%</span></div>
                    </Field>
                  ) : null}
                </div>
                <div className="task-action-bar">
                  <Button variant="primary" onClick={() => completeMutation.mutate('completed')} disabled={completeMutation.isPending || (checklistItems.length > 0 && !allChecked)}><Check size={16} /> {task.status === 'partial' ? 'Отметить как выполненное' : 'Выполнено'}</Button>
                  <Button variant="soft" onClick={() => completeMutation.mutate('partial')} disabled={completeMutation.isPending}><Clock3 size={16} /> Сохранить частично</Button>
                  <Button variant="ghost" onClick={() => setSkipOpen(true)} disabled={completeMutation.isPending}><SkipForward size={16} /> Пропустить</Button>
                </div>
                {checklistItems.length > 0 && !allChecked ? <p className="field-hint">Кнопка «Выполнено» станет доступна, когда отмечены все шаги. Частичный результат можно сохранить сейчас.</p> : null}
              </div>
            </Card>
          ) : (
            <Card>
              <SectionHeader title="Результат" description="История сохранена. Можно повторить задание, если это полезно." />
              {task.results.length === 0 ? <p className="empty-line">Результат ещё не внесён.</p> : (
                <div className="stack-sm">
                  {task.results.map((result) => (
                    <div className="result-note" key={result.id}>
                      <div className="cluster"><Badge tone={result.status === 'completed' ? 'good' : result.status === 'skipped' ? 'warn' : 'primary'}>{taskStatusLabels[result.status as keyof typeof taskStatusLabels] ?? result.status}</Badge><span className="muted small">{formatDateTime(result.createdAt, timezone)}</span>{result.completedMinutes !== null ? <span className="muted small">{result.completedMinutes} мин</span> : null}</div>
                      {result.note ? <p style={{ marginTop: 7 }}>{result.note}</p> : null}
                      {result.perceivedEffort !== null || result.difficulty !== null ? <p className="muted small" style={{ marginTop: 5 }}>Трудность: {result.difficulty ?? '—'}/10 · усилие: {result.perceivedEffort ?? '—'}/10</p> : null}
                    </div>
                  ))}
                </div>
              )}
              <div className="task-action-bar">
                {task.status !== 'cancelled' ? (
                  <Button variant="primary" onClick={() => repeatMutation.mutate()} disabled={repeatMutation.isPending}><RotateCcw size={16} /> Повторить завтра</Button>
                ) : null}
                <Link to="/app/calendar" className="btn btn-ghost"><CalendarClock size={16} /> Календарь</Link>
              </div>
            </Card>
          )}

          {isOpen ? (
            <Card>
              <SectionHeader title="Перенести или отменить" description="Перенос не считается выполнением; отменённое задание не входит в знаменатель соблюдения." />
              <div className="form-grid">
                <Field label="Новая дата" hint="Сегодня или будущая дата. Перенос не удваивает нагрузку: это то же задание, но в другой день.">
                  <input className="input" type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
                </Field>
                <div className="field" style={{ justifyContent: 'flex-end' }}>
                  <Button variant="ghost" onClick={() => rescheduleMutation.mutate()} disabled={rescheduleMutation.isPending || !selectedDate}><CalendarClock size={16} /> Перенести</Button>
                </div>
              </div>
              {task.status === 'scheduled' ? <div style={{ marginTop: 12 }}><Button variant="ghost" size="sm" onClick={() => cancelMutation.mutate()} disabled={cancelMutation.isPending}><XCircle size={15} /> Отменить это задание</Button></div> : null}
            </Card>
          ) : null}
        </div>

        <div className="stack">
          <Card>
            <SectionHeader title="Контекст" />
            <div className="stack-sm">
              <div className="between"><span className="muted small">Направление</span><strong>{task.direction.name}</strong></div>
              <div className="between"><span className="muted small">Тип</span><strong>{taskKindLabels[task.kind]}</strong></div>
              <div className="between"><span className="muted small">Дата</span><strong>{task.dueDate}</strong></div>
              <div className="between"><span className="muted small">Плановая длительность</span><strong>{task.durationMin} мин</strong></div>
              <div className="between"><span className="muted small">Неделя программы</span><strong>{task.weekIndex + 1}</strong></div>
            </div>
            <div className="divider" />
            {task.exercise ? (
              <div className="stack-sm">
                <div className="cluster"><Info size={16} /><strong>Из каталога: {task.exercise.id}</strong></div>
                <p className="muted small">Предварительная оценка: {task.exercise.evidenceProvisional ?? '—'} · доза: {task.exercise.doseEvidence ?? 'D'}</p>
                {task.exercise.evidenceLimitation ? <p className="muted small">{task.exercise.evidenceLimitation}</p> : null}
                <Link to={`/app/exercises/${task.exercise.id}`} className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }}>Открыть карточку упражнения</Link>
              </div>
            ) : <p className="muted small">Это пользовательское задание без привязки к упражнению каталога.</p>}
          </Card>
          <Card className="card-soft">
            <div className="cluster" style={{ alignItems: 'flex-start' }}>
              <Info size={18} />
              <div>
                <h2 className="card-title">Если сегодня трудно</h2>
                <p className="muted small">Пропуск или перенос — допустимое решение. Не удваивайте нагрузку на следующий день. При ухудшении самочувствия снизьте объём и при необходимости обратитесь к специалисту. Приложение не является врачом.</p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={skipOpen}
        onClose={() => setSkipOpen(false)}
        title="Пропустить задание"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setSkipOpen(false)}>Оставить как есть</Button>
            <Button variant="primary" onClick={() => skipMutation.mutate()} disabled={skipMutation.isPending}>{skipMutation.isPending ? 'Сохраняем…' : 'Отметить пропуск'}</Button>
          </>
        )}
      >
        <div className="form-stack">
          <p className="muted">Пропуск фиксируется в истории и учитывается в соблюдении. Это не оценка вас и не долг. Можно указать причину, чтобы потом увидеть барьер.</p>
          <Field label="Причина (необязательно)">
            <textarea className="textarea" value={skipReason} onChange={(event) => setSkipReason(event.target.value)} maxLength={1000} placeholder="Не было времени, нездоровилось, забыл(а)..." />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
