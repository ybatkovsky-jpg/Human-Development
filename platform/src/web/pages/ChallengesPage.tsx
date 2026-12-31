import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock3, ExternalLink, ShieldAlert, Trophy } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { formatDate } from '../lib/date';
import { useToast } from '../lib/toast';
import { Badge, Button, Card, EmptyState, ErrorState, Field, LoadingState, Modal, PageHeader, SectionHeader } from '../components/ui';
import type { Challenge, ChallengeAttempt } from '../lib/types';

export function ChallengesPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const challengesQuery = useQuery<{ challenges: Challenge[] }>({
    queryKey: ['catalog', 'challenges'],
    queryFn: () => api('/api/catalog/challenges'),
  });
  const attemptsQuery = useQuery<{ attempts: ChallengeAttempt[] }>({
    queryKey: ['challenges', 'attempts'],
    queryFn: () => api('/api/challenges/attempts'),
  });
  const [detail, setDetail] = useState<Challenge | null>(null);
  const [completing, setCompleting] = useState<ChallengeAttempt | null>(null);
  const [selfCheck, setSelfCheck] = useState<boolean[]>([]);
  const [reflection, setReflection] = useState('');
  const challenges = challengesQuery.data?.challenges ?? [];
  const attempts = attemptsQuery.data?.attempts ?? [];
  const activeAttempts = attempts.filter((attempt) => attempt.status === 'active');
  const pastAttempts = attempts.filter((attempt) => attempt.status !== 'active');
  const activeByChallenge = useMemo(() => new Map(activeAttempts.map((attempt) => [attempt.challengeId, attempt])), [activeAttempts]);
  const activeCounts = { completed: pastAttempts.filter((attempt) => attempt.status === 'completed').length, partial: pastAttempts.filter((attempt) => attempt.status === 'partial').length };

  async function invalidate() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['challenges', 'attempts'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    ]);
  }

  const startMutation = useMutation({
    mutationFn: (challengeId: string) => api<{ attempt: ChallengeAttempt }>(`/api/challenges/${challengeId}/start`, { method: 'POST' }),
    onSuccess: async (result) => {
      notify('Испытание начато. Срок и условия сохранены.', 'success');
      setDetail(null);
      setCompleting(result.attempt);
      setSelfCheck(result.attempt.criteria.map(() => false));
      setReflection('');
      await invalidate();
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  const completeMutation = useMutation({
    mutationFn: () => {
      if (!completing) throw new Error('Нет активной попытки');
      return api<{ attempt: ChallengeAttempt }>(`/api/challenges/attempts/${completing.id}/complete`, {
        method: 'POST',
        body: { selfCheck, reflection: reflection.trim() },
      });
    },
    onSuccess: async (result) => {
      notify(result.attempt.passed ? 'Испытание завершено: критерии отмечены как выполненные.' : 'Сохранено частичное прохождение. Это тоже полезная информация.', 'success');
      setCompleting(null);
      await invalidate();
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  const abandonMutation = useMutation({
    mutationFn: (attemptId: string) => api(`/api/challenges/attempts/${attemptId}/abandon`, { method: 'POST' }),
    onSuccess: async () => {
      notify('Попытка остановлена. Вы можете вернуться позже, когда это будет уместно.', 'info');
      setCompleting(null);
      await invalidate();
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  function openCompleting(attempt: ChallengeAttempt) {
    setDetail(null);
    setCompleting(attempt);
    setSelfCheck(attempt.criteria.map((_, index) => Boolean(attempt.selfCheck[index])));
    setReflection(attempt.reflection ?? '');
  }

  function startChallenge(challenge: Challenge) {
    startMutation.mutate(challenge.id);
  }

  if (challengesQuery.isLoading || attemptsQuery.isLoading) return <LoadingState text="Открываем испытания…" />;
  if (challengesQuery.isError || attemptsQuery.isError) {
    return <ErrorState message={errorMessage(challengesQuery.error ?? attemptsQuery.error)} onRetry={() => { void challengesQuery.refetch(); void attemptsQuery.refetch(); }} />;
  }

  return (
    <div className="stack-xl">
      <PageHeader
        eyebrow="Добровольные испытания"
        title="Испытания"
        description="Испытание — короткая проверка действия в реальных условиях. У него есть цель, срок, критерии и условия остановки. Провал или отказ не наказываются; это информация для выбора следующего шага."
      />

      <div className="grid-4 metrics-grid">
        <Card className="kpi-card"><span className="kpi-label">Активные</span><span className="kpi-value">{activeAttempts.length}</span><span className="kpi-note">добровольно принятые попытки</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Завершено</span><span className="kpi-value">{activeCounts.completed}</span><span className="kpi-note">все критерии отмечены</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Частично</span><span className="kpi-value">{activeCounts.partial}</span><span className="kpi-note">часть критериев не выполнена</span></Card>
        <Card className="kpi-card"><span className="kpi-label">Всего попыток</span><span className="kpi-value">{attempts.length}</span><span className="kpi-note">история сохраняется</span></Card>
      </div>

      {activeAttempts.length > 0 ? (
        <Card>
          <SectionHeader title="Ваши активные попытки" description="Срок — ориентир, а не приказ. Если условия изменились, испытание можно остановить." />
          <div className="stack-sm">
            {activeAttempts.map((attempt) => (
              <div key={attempt.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                <span className="task-direction-dot" style={{ '--direction-color': attempt.direction.color, marginTop: 7 } as React.CSSProperties} />
                <div className="grow">
                  <div className="between" style={{ alignItems: 'flex-start', gap: 10 }}>
                    <div><strong>{attempt.challenge.title}</strong><div className="muted small">{attempt.direction.name} · до {formatDate(attempt.dueDate, { day: 'numeric', month: 'long', year: 'numeric' })}</div></div>
                    <Badge tone="primary">до {attempt.dueDate}</Badge>
                  </div>
                  <div className="cluster" style={{ marginTop: 10 }}>
                    <Button variant="soft" size="sm" onClick={() => openCompleting(attempt)}><Check size={15} /> Внести результат</Button>
                    <Button variant="ghost" size="sm" onClick={() => { if (window.confirm('Остановить испытание? Вы сможете начать его снова позже.')) abandonMutation.mutate(attempt.id); }} disabled={abandonMutation.isPending}>Остановить</Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card>
        <SectionHeader title="Каталог испытаний" description={`${challenges.length} добровольных испытаний по направлениям. Это проектные практики, а не доказанные лечебные протоколы.`} />
        <div className="direction-grid">
          {challenges.map((challenge) => {
            const active = activeByChallenge.get(challenge.id);
            return (
              <article key={challenge.id} className="card card-hover challenge-card" style={{ '--direction-color': challenge.directionColor } as React.CSSProperties}>
                <div className="between" style={{ alignItems: 'flex-start' }}>
                  <Badge tone="neutral">{challenge.directionName}</Badge>
                  <Badge tone={challenge.level === 'средний' ? 'warn' : 'neutral'}>{challenge.level}</Badge>
                </div>
                <h3 className="card-title">{challenge.title}</h3>
                <p>{challenge.description}</p>
                <div className="challenge-goal"><strong>Цель:</strong> {challenge.goal}</div>
                <div className="cluster" style={{ marginTop: 'auto' }}>
                  <Badge tone="neutral"><Clock3 size={12} /> {challenge.durationDays} дней</Badge>
                  {active ? <Badge tone="primary">активно</Badge> : null}
                </div>
                <div className="form-actions">
                  <Button variant="ghost" size="sm" onClick={() => setDetail(challenge)}>Условия <ExternalLink size={13} /></Button>
                  {active ? <Button variant="soft" size="sm" onClick={() => openCompleting(active)}>Продолжить</Button> : <Button variant="primary" size="sm" onClick={() => startChallenge(challenge)} disabled={startMutation.isPending}>Начать</Button>}
                </div>
              </article>
            );
          })}
        </div>
      </Card>

      {pastAttempts.length > 0 ? (
        <Card>
          <SectionHeader title="История попыток" description="Помечается как самопроверка по критериям; независимая верификация не заявляется." />
          <div className="stack-sm">
            {pastAttempts.map((attempt) => (
              <div key={attempt.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                <span className="task-direction-dot" style={{ '--direction-color': attempt.direction.color, marginTop: 7 } as React.CSSProperties} />
                <div className="grow">
                  <div className="between" style={{ alignItems: 'flex-start', gap: 10 }}>
                    <div><strong>{attempt.challenge.title}</strong><div className="muted small">{attempt.direction.name} · начато {formatDate(attempt.startedAt)} · завершено {formatDate(attempt.completedAt)}</div></div>
                    <Badge tone={attempt.status === 'completed' ? 'good' : attempt.status === 'partial' ? 'primary' : 'danger'}>{attempt.status === 'completed' ? 'выполнено' : attempt.status === 'partial' ? 'частично' : 'остановлено'}</Badge>
                  </div>
                  {attempt.reflection ? <p className="muted small" style={{ marginTop: 7 }}>{attempt.reflection}</p> : null}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.title ?? 'Испытание'} wide footer={detail ? (
        <>
          <Button variant="ghost" onClick={() => setDetail(null)}>Закрыть</Button>
          {activeByChallenge.get(detail.id) ? <Button variant="primary" onClick={() => { const active = activeByChallenge.get(detail.id); setDetail(null); if (active) openCompleting(active); }}>Продолжить попытку</Button> : <Button variant="primary" onClick={() => startChallenge(detail)} disabled={startMutation.isPending}>Начать испытание</Button>}
        </>
      ) : null}>
        {detail ? (
          <div className="stack-sm">
            <div className="cluster"><Badge tone="neutral">{detail.directionName}</Badge><Badge tone={detail.level === 'средний' ? 'warn' : 'neutral'}>{detail.level}</Badge><Badge tone="neutral"><Clock3 size={12} /> {detail.durationDays} дней</Badge></div>
            <p>{detail.description}</p>
            <div><div className="field-label">Цель</div><p className="muted" style={{ marginTop: 3 }}>{detail.goal}</p></div>
            <div><div className="field-label">Условия</div><p className="muted" style={{ marginTop: 3 }}>{detail.conditions}</p></div>
            <div><div className="field-label">Критерии самопроверки</div><ul className="bulleted" style={{ marginTop: 5 }}>{detail.criteria.map((criterion) => <li key={criterion}>{criterion}</li>)}</ul></div>
            <div><div className="field-label">Ограничения</div><p className="muted" style={{ marginTop: 3 }}>{detail.restrictions}</p></div>
            <div><div className="field-label">Проверка</div><p className="muted" style={{ marginTop: 3 }}>{detail.verification}</p></div>
            <div className="callout callout-warn"><ShieldAlert size={17} style={{ verticalAlign: '-3px', marginRight: 5 }} /><strong>Безопасность.</strong> {detail.safety}</div>
          </div>
        ) : null}
      </Modal>

      <Modal open={Boolean(completing)} onClose={() => setCompleting(null)} title="Результат испытания">
        {completing ? (
          <div className="form-stack">
            <div><strong>{completing.challenge.title}</strong><div className="muted small">{completing.direction.name} · срок {completing.dueDate}</div></div>
            <p className="muted small">Отметьте только те критерии, которые действительно выполнены. Это самопроверка; она не является независимой экспертизой.</p>
            <div className="stack-sm">
              {completing.criteria.map((criterion, index) => (
                <label className="checkbox-row" key={`${criterion}-${index}`}>
                  <input type="checkbox" checked={Boolean(selfCheck[index])} onChange={(event) => setSelfCheck((current) => current.map((value, position) => position === index ? event.target.checked : value))} />
                  <span>{criterion}</span>
                </label>
              ))}
            </div>
            <Field label="Короткая рефлексия" hint="Что получилось, что было трудно, что вы изменили бы в следующий раз.">
              <textarea className="textarea" value={reflection} onChange={(event) => setReflection(event.target.value)} maxLength={4000} placeholder="Минимум 3 символа..." />
            </Field>
            <div className="form-actions">
              <Button variant="primary" onClick={() => completeMutation.mutate()} disabled={completeMutation.isPending || reflection.trim().length < 3}>{completeMutation.isPending ? 'Сохраняем…' : 'Сохранить результат'}</Button>
              <Button variant="ghost" onClick={() => { if (window.confirm('Остановить испытание без сохранения результата?')) abandonMutation.mutate(completing.id); }} disabled={abandonMutation.isPending}>Остановить</Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
