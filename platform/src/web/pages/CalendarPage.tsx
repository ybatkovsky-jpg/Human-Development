import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { addDays, dateInTimeZone, dayNumber, monthGrid, monthTitle, startOfMonth, weekdayShort } from '../lib/date';
import { useToast } from '../lib/toast';
import { Badge, Button, Card, EmptyState, ErrorState, Field, LoadingState, Modal, PageHeader, SectionHeader, taskStatusLabels } from '../components/ui';
import { TaskMiniRow } from '../components/TaskRow';
import type { Task } from '../lib/types';

interface TasksResponse {
  today: string;
  timezone: string;
  from: string;
  to: string;
  tasks: Task[];
  summary: { total: number; scheduled: number; completed: number; partial: number; skipped: number; cancelled: number; plannedMinutes: number };
}

const weekdayLabels = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const taskKindOptions = [
  { value: 'one_off', label: 'Разовое' },
  { value: 'extra', label: 'Дополнительное' },
  { value: 'complex', label: 'Комплексное' },
  { value: 'project', label: 'Проектное' },
  { value: 'daily', label: 'Ежедневное' },
  { value: 'periodic', label: 'Периодическое' },
];

export function CalendarPage() {
  const { me } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const timezone = me?.profile.timezone ?? 'UTC';
  const today = dateInTimeZone(new Date(), timezone);
  const [anchor, setAnchor] = useState(today);
  const [selectedDate, setSelectedDate] = useState(today);
  const grid = useMemo(() => monthGrid(anchor), [anchor]);
  const tasksQuery = useQuery<TasksResponse>({
    queryKey: ['tasks', 'calendar', grid[0], grid[41]],
    queryFn: () => api(`/api/tasks?from=${grid[0]}&to=${grid[41]}`),
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    instructions: '',
    directionId: '',
    kind: 'one_off',
    durationMin: 15,
    dueDate: today,
    checklist: '',
  });

  useEffect(() => {
    if (!form.directionId && me?.directions?.[0]) setForm((current) => ({ ...current, directionId: me.directions[0].id }));
  }, [me?.directions, form.directionId]);

  const createMutation = useMutation({
    mutationFn: () =>
      api<{ task: Task }>('/api/tasks/custom', {
        method: 'POST',
        body: {
          title: form.title.trim(),
          instructions: form.instructions.trim(),
          directionId: form.directionId,
          kind: form.kind,
          durationMin: Number(form.durationMin),
          dueDate: form.dueDate,
          checklist: form.checklist.split('\n').map((line) => line.trim()).filter(Boolean),
        },
      }),
    onSuccess: async (result) => {
      notify('Задание добавлено в календарь', 'success');
      setModalOpen(false);
      setForm((current) => ({ ...current, title: '', instructions: '', checklist: '' }));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['history'] }),
      ]);
      navigate(`/app/tasks/${result.task.id}`);
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasksQuery.data?.tasks ?? []) {
      const list = map.get(task.dueDate) ?? [];
      list.push(task);
      map.set(task.dueDate, list);
    }
    return map;
  }, [tasksQuery.data]);

  function goMonth(delta: number) {
    const first = startOfMonth(anchor);
    const nextAnchor = delta > 0 ? addDays(first, 32).slice(0, 7) + '-01' : addDays(first, -1).slice(0, 7) + '-01';
    setAnchor(nextAnchor);
    setSelectedDate(nextAnchor);
  }

  function goToday() {
    setAnchor(today);
    setSelectedDate(today);
  }

  if (tasksQuery.isLoading) return <LoadingState text="Собираем календарь…" />;
  if (tasksQuery.isError) return <ErrorState message={errorMessage(tasksQuery.error)} onRetry={() => void tasksQuery.refetch()} />;
  const tasks = tasksQuery.data?.tasks ?? [];
  const selectedTasks = tasksByDate.get(selectedDate) ?? [];

  return (
    <div className="stack-xl">
      <PageHeader
        eyebrow="Ритм и расписание"
        title="Календарь"
        description="Задания программы и разовые практики в одном месте. Перенос, пропуск и отмена не считаются провалом; важна честная обратная связь."
        actions={<Button variant="primary" onClick={() => { setForm((current) => ({ ...current, dueDate: selectedDate >= today ? selectedDate : today })); setModalOpen(true); }}><Plus size={16} /> Добавить задание</Button>}
      />

      <div className="calendar-layout">
        <Card>
          <div className="calendar-head">
            <div className="cluster">
              <Button variant="ghost" size="sm" onClick={() => goMonth(-1)} aria-label="Предыдущий месяц"><ChevronLeft size={17} /></Button>
              <h2>{monthTitle(anchor)}</h2>
              <Button variant="ghost" size="sm" onClick={() => goMonth(1)} aria-label="Следующий месяц"><ChevronRight size={17} /></Button>
            </div>
            <div className="cluster">
              <Button variant="ghost" size="sm" onClick={goToday}><CalendarDays size={15} /> Сегодня</Button>
            </div>
          </div>
          <div className="calendar-weekdays" aria-hidden="true">{weekdayLabels.map((label) => <div key={label}>{label}</div>)}</div>
          <div className="calendar-grid">
            {grid.map((date) => {
              const dateTasks = tasksByDate.get(date) ?? [];
              const outside = date.slice(0, 7) !== anchor.slice(0, 7);
              const isToday = date === today;
              const selected = date === selectedDate;
              return (
                <div key={date} className={`calendar-cell ${outside ? 'is-outside' : ''} ${isToday ? 'is-today' : ''}`} style={selected ? { boxShadow: 'inset 0 0 0 2px var(--primary)' } : undefined}>
                  <button type="button" className="calendar-day-num" onClick={() => setSelectedDate(date)} aria-label={`Выбрать ${date}`} style={{ border: 0, cursor: 'pointer', background: isToday ? undefined : 'transparent', color: isToday ? undefined : 'inherit' }}>{dayNumber(date)}</button>
                  <div className="calendar-events">
                    {dateTasks.slice(0, 3).map((task) => (
                      <Link
                        key={task.id}
                        to={`/app/tasks/${task.id}`}
                        className={`calendar-event ${task.status === 'completed' ? 'is-completed' : ''}`}
                        style={{ '--direction-color': task.direction.color } as React.CSSProperties}
                        title={`${task.title} — ${taskStatusLabels[task.status]}`}
                      >
                        {task.title}
                      </Link>
                    ))}
                    {dateTasks.length > 3 ? <span className="calendar-more">ещё {dateTasks.length - 3}</span> : null}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="calendar-legend">
            <span><span className="legend-dot" style={{ background: 'var(--good)' }} /> выполнено</span>
            <span><span className="legend-dot" style={{ background: 'var(--primary)' }} /> в работе / запланировано</span>
            <span><span className="legend-dot" style={{ background: 'var(--muted)' }} /> пропущено / отменено</span>
          </div>
        </Card>
      </div>

      <Card>
        <SectionHeader title={`${weekdayShort(selectedDate)}, ${selectedDate}`} description={selectedTasks.length ? 'Нажмите на задание, чтобы открыть инструкцию и внести результат.' : 'На этот день заданий нет.'} />
        {selectedTasks.length === 0 ? (
          <EmptyState icon={<CalendarDays size={22} />} title="Свободный день" text="Можно отдохнуть или добавить одно небольшое дополнительное действие, если оно посильно." action={<Button variant="ghost" size="sm" onClick={() => setModalOpen(true)}><Plus size={15} /> Добавить задание</Button>} />
        ) : (
          <div className="stack-sm">{selectedTasks.map((task) => <TaskMiniRow key={task.id} task={task} />)}</div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Новое задание"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Отмена</Button>
            <Button variant="primary" onClick={() => createMutation.mutate()} disabled={createMutation.isPending || form.title.trim().length < 2 || form.instructions.trim().length < 2 || !form.directionId}>{createMutation.isPending ? 'Сохраняем…' : 'Добавить'}</Button>
          </>
        )}
      >
        <div className="form-stack">
          <Field label="Название" hint="Коротко и конкретно.">
            <input className="input" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} maxLength={160} placeholder="Например: разобрать одну задачу по логике" />
          </Field>
          <Field label="Что именно сделать" hint="Посильный объём и понятный критерий завершения.">
            <textarea className="textarea" value={form.instructions} onChange={(event) => setForm({ ...form, instructions: event.target.value })} maxLength={4000} placeholder="Инструкция..." />
          </Field>
          <div className="form-grid">
            <Field label="Направление">
              <select className="select" value={form.directionId} onChange={(event) => setForm({ ...form, directionId: event.target.value })}>
                {(me?.directions ?? []).map((direction) => <option key={direction.id} value={direction.id}>{direction.name}</option>)}
              </select>
            </Field>
            <Field label="Тип">
              <select className="select" value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}>
                {taskKindOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </Field>
            <Field label="Длительность, минут">
              <input className="input" type="number" min={1} max={240} value={form.durationMin} onChange={(event) => setForm({ ...form, durationMin: Number(event.target.value) || 1 })} />
            </Field>
            <Field label="Дата">
              <input className="input" type="date" min={today} value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} />
            </Field>
          </div>
          <Field label="Шаги задания (по одному в строке)" hint="Необязательно. Для комплексных и проектных заданий помогает разбить работу на этапы.">
            <textarea className="textarea" value={form.checklist} onChange={(event) => setForm({ ...form, checklist: event.target.value })} placeholder={'Например:\nвыбрать задачу\nрешить без подсказок\nсверить и записать ошибку'} />
          </Field>
          <div className="callout callout-warn">Разовое задание не заменяет основную программу. Проверьте, что общая нагрузка дня не превышает ваш бюджет и возможности. Это не медицинская рекомендация.</div>
        </div>
      </Modal>
    </div>
  );
}
