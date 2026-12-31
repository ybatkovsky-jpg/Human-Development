import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Pause, Pencil, Play, Plus, Target, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate } from '../lib/date';
import { useToast } from '../lib/toast';
import { Badge, Button, Card, EmptyState, ErrorState, Field, LoadingState, Modal, PageHeader, SectionHeader } from '../components/ui';
import type { Goal } from '../lib/types';

interface GoalFormState {
  id?: string;
  title: string;
  directionId: string;
  description: string;
  targetValue: string;
  unit: string;
  targetDate: string;
}

const emptyForm: GoalFormState = { title: '', directionId: '', description: '', targetValue: '', unit: '', targetDate: '' };
const statusLabels: Record<string, string> = { active: 'Активна', paused: 'На паузе', completed: 'Выполнена', archived: 'В архиве' };
const statusTones: Record<string, 'primary' | 'warn' | 'good' | 'neutral'> = { active: 'primary', paused: 'warn', completed: 'good', archived: 'neutral' };

export function GoalsPage() {
  const { me } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const goalsQuery = useQuery<{ goals: Goal[] }>({ queryKey: ['goals'], queryFn: () => api('/api/goals') });
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<GoalFormState>(emptyForm);
  const directions = useMemo(() => me?.directions ?? [], [me?.directions]);
  const directionMap = useMemo(() => new Map(directions.map((direction) => [direction.id, direction])), [directions]);
  const [error, setError] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title: form.title.trim(),
        directionId: form.directionId,
        description: form.description.trim() || undefined,
        targetValue: form.targetValue.trim() === '' ? undefined : Number(form.targetValue),
        unit: form.unit.trim() || undefined,
        targetDate: form.targetDate || undefined,
      };
      return form.id ? api(`/api/goals/${form.id}`, { method: 'PATCH', body: payload }) : api('/api/goals', { method: 'POST', body: payload });
    },
    onSuccess: async () => {
      notify(form.id ? 'Цель обновлена' : 'Цель добавлена', 'success');
      setModalOpen(false);
      setForm(emptyForm);
      await queryClient.invalidateQueries({ queryKey: ['goals'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['directions'] });
      await queryClient.invalidateQueries({ queryKey: ['direction'] });
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api(`/api/goals/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: async (_data, variables) => {
      notify(statusLabels[variables.status] ?? 'Статус изменён', 'success');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['goals'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['directions'] }),
        queryClient.invalidateQueries({ queryKey: ['direction'] }),
      ]);
    },
    onError: (err) => notify(errorMessage(err), 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api(`/api/goals/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      notify('Цель удалена', 'info');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['goals'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['directions'] }),
        queryClient.invalidateQueries({ queryKey: ['direction'] }),
      ]);
    },
    onError: (err) => notify(errorMessage(err), 'error'),
  });

  function openCreate() {
    setForm({ ...emptyForm, directionId: directions[0]?.id ?? '' });
    setError(null);
    setModalOpen(true);
  }

  function openEdit(goal: Goal) {
    setForm({
      id: goal.id,
      title: goal.title,
      directionId: goal.directionId ?? directions[0]?.id ?? '',
      description: goal.description ?? '',
      targetValue: goal.targetValue !== null ? String(goal.targetValue) : '',
      unit: goal.unit ?? '',
      targetDate: goal.targetDate ?? '',
    });
    setError(null);
    setModalOpen(true);
  }

  function remove(goal: Goal) {
    if (window.confirm(`Удалить цель «${goal.title}»? Это действие нельзя отменить.`)) deleteMutation.mutate(goal.id);
  }

  if (goalsQuery.isLoading) return <LoadingState text="Загружаем цели…" />;
  if (goalsQuery.isError) return <ErrorState message={errorMessage(goalsQuery.error)} onRetry={() => void goalsQuery.refetch()} />;
  const goals = goalsQuery.data?.goals ?? [];
  const active = goals.filter((goal) => goal.status === 'active');
  const paused = goals.filter((goal) => goal.status === 'paused');
  const closed = goals.filter((goal) => goal.status === 'completed' || goal.status === 'archived');

  function GoalCard({ goal }: { goal: Goal }) {
    const direction = goal.directionId ? directionMap.get(goal.directionId) : undefined;
    return (
      <div className="card goal-card" style={{ '--direction-color': direction?.color ?? 'var(--primary)' } as React.CSSProperties}>
        <div className="between" style={{ alignItems: 'flex-start', gap: 10 }}>
          <div><h3 className="goal-title">{goal.title}</h3><div className="cluster" style={{ marginTop: 6 }}>{direction ? <Badge tone="neutral">{direction.name}</Badge> : null}<Badge tone={statusTones[goal.status] ?? 'neutral'}>{statusLabels[goal.status] ?? goal.status}</Badge></div></div>
          <Target size={18} className="muted" />
        </div>
        {goal.description ? <p className="muted small">{goal.description}</p> : null}
        {goal.targetValue !== null || goal.unit || goal.targetDate ? (
          <div className="cluster small muted">
            {goal.targetValue !== null ? <span>цель: {goal.targetValue} {goal.unit}</span> : null}
            {goal.targetDate ? <span>срок: {formatDate(goal.targetDate, { day: 'numeric', month: 'long', year: 'numeric' })}</span> : null}
          </div>
        ) : null}
        <div className="goal-actions">
          {goal.status === 'active' ? <Button variant="soft" size="sm" onClick={() => statusMutation.mutate({ id: goal.id, status: 'completed' })} disabled={statusMutation.isPending}><CheckCircle2 size={14} /> Выполнена</Button> : null}
          {goal.status === 'active' ? <Button variant="ghost" size="sm" onClick={() => statusMutation.mutate({ id: goal.id, status: 'paused' })} disabled={statusMutation.isPending}><Pause size={14} /> Пауза</Button> : null}
          {goal.status === 'paused' ? <Button variant="soft" size="sm" onClick={() => statusMutation.mutate({ id: goal.id, status: 'active' })} disabled={statusMutation.isPending}><Play size={14} /> Продолжить</Button> : null}
          {goal.status === 'completed' || goal.status === 'archived' ? <Button variant="ghost" size="sm" onClick={() => statusMutation.mutate({ id: goal.id, status: 'active' })} disabled={statusMutation.isPending}><Play size={14} /> Вернуть в работу</Button> : null}
          <Button variant="ghost" size="sm" onClick={() => openEdit(goal)} disabled={statusMutation.isPending}><Pencil size={14} /> Изменить</Button>
          <Button variant="ghost" size="sm" onClick={() => remove(goal)} disabled={deleteMutation.isPending}><Trash2 size={14} /> Удалить</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="stack-xl">
      <PageHeader
        eyebrow="Направления и обязательства"
        title="Цели"
        description="Цель связывает направление развития с конкретным результатом. Она может быть численной или описательной; она не обязана быть идеальной и её можно приостановить или изменить."
        actions={<Button variant="primary" onClick={openCreate}><Plus size={16} /> Добавить цель</Button>}
      />

      <div className="grid-4 metrics-grid">
        <Card className="kpi-card"><span className="kpi-label">Активные</span><span className="kpi-value">{active.length}</span><span className="kpi-note">в работе</span></Card>
        <Card className="kpi-card"><span className="kpi-label">На паузе</span><span className="kpi-value">{paused.length}</span><span className="kpi-note">без давления</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Выполнены</span><span className="kpi-value">{goals.filter((goal) => goal.status === 'completed').length}</span><span className="kpi-note">отмечены вами</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Всего</span><span className="kpi-value">{goals.length}</span><span className="kpi-note">все статусы</span></Card>
      </div>

      {goals.length === 0 ? (
        <EmptyState icon={<Target size={22} />} title="Целей пока нет" text="Создайте одну небольшую цель в направлении, которое вам действительно важно. Её можно изменить или поставить на паузу." action={<Button variant="primary" onClick={openCreate}><Plus size={16} /> Добавить цель</Button>} />
      ) : (
        <>
          <Card>
            <SectionHeader title="В работе" description="Цели, которым вы сейчас уделяете внимание." />
            {active.length === 0 ? <p className="empty-line">Активных целей нет. Это нормально — можно добавить новую или вернуть старую из архива.</p> : <div className="grid-2">{active.map((goal) => <GoalCard key={goal.id} goal={goal} />)}</div>}
          </Card>
          {paused.length > 0 ? <Card><SectionHeader title="На паузе" description="Не обязательно бросать. Можно вернуться, когда изменятся условия." /><div className="grid-2">{paused.map((goal) => <GoalCard key={goal.id} goal={goal} />)}</div></Card> : null}
          {closed.length > 0 ? <Card><SectionHeader title="Завершённые и архивные" /><div className="grid-2">{closed.map((goal) => <GoalCard key={goal.id} goal={goal} />)}</div></Card> : null}
        </>
      )}

      <Card className="card-soft">
        <div className="cluster" style={{ alignItems: 'flex-start' }}>
          <Target size={18} />
          <div><h2 className="card-title">Как формулировать цель</h2><p className="muted small">Хорошая цель указывает на наблюдаемый результат и условия: «решать 3 задачи по алгебре без подсказок к концу месяца», «провести согласованный разговор и записать, что понял». Избегайте обещаний «стать лучше» без критерия. Цель — ваш инструмент, а не обязательство перед системой.</p></div>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Изменить цель' : 'Новая цель'} footer={<><Button variant="ghost" onClick={() => setModalOpen(false)}>Отмена</Button><Button variant="primary" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || form.title.trim().length < 2 || !form.directionId}>{saveMutation.isPending ? 'Сохраняем…' : 'Сохранить'}</Button></>}>
        <div className="form-stack">
          <Field label="Название цели" hint="Наблюдаемый результат, а не абстрактное «стать лучше».">
            <input className="input" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} maxLength={200} placeholder="Например: решить 20 задач по математике без подсказок" />
          </Field>
          <Field label="Направление" hint="Одно направление, к которому относится цель.">
            <select className="select" value={form.directionId} onChange={(event) => setForm({ ...form, directionId: event.target.value })}>
              {directions.map((direction) => <option key={direction.id} value={direction.id}>{direction.name}</option>)}
            </select>
          </Field>
          <Field label="Описание и контекст" hint="Необязательно. Что для вас значит результат, что может помочь или помешать.">
            <textarea className="textarea" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength={2000} />
          </Field>
          <div className="form-grid">
            <Field label="Числовой ориентир" hint="Необязательно. Например, 20 повторений или 30 минут.">
              <input className="input" type="number" step="any" value={form.targetValue} onChange={(event) => setForm({ ...form, targetValue: event.target.value })} />
            </Field>
            <Field label="Единица">
              <input className="input" value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} maxLength={40} placeholder="повторения, минуты, %..." />
            </Field>
            <Field label="Срок" hint="Необязательно. Реалистичная дата, не дедлайн для наказания.">
              <input className="input" type="date" value={form.targetDate} onChange={(event) => setForm({ ...form, targetDate: event.target.value })} />
            </Field>
          </div>
          {error ? <p className="error-text" role="alert">{error}</p> : null}
        </div>
      </Modal>
    </div>
  );
}
