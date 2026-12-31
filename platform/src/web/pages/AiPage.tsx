import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Info, LockKeyhole, RefreshCw, Send, ShieldAlert, Sparkles, UserRound } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { Badge, Button, Card, ErrorState, LoadingState, PageHeader, SectionHeader, Spinner } from '../components/ui';
import type { AiChatResponse, AiStatus, ExerciseDetailResponse } from '../lib/types';
import { AI_CONSENT_VERSION } from '../../shared/legal';

type AiKind = 'chat' | 'progress_analysis' | 'exercise_explanation' | 'program_advice' | 'report';
interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const quickActions: Array<{ kind: AiKind; label: string; prompt: string }> = [
  { kind: 'progress_analysis', label: 'Анализ прогресса', prompt: 'Проанализируй мой прогресс по данным контекста и предложи 2–3 посильных следующих шага.' },
  { kind: 'program_advice', label: 'Совет по программе', prompt: 'Посмотри на мою программу и данные. Что можно предложить изменить? Объясни альтернативы и что можно оставить как есть.' },
  { kind: 'report', label: 'Короткий отчёт', prompt: 'Составь краткий отчёт за последний период: что сделано, что нет, какие показатели изменились.' },
  { kind: 'program_advice', label: 'Альтернатива', prompt: 'Предложи альтернативный вариант вместо очевидного. Я могу отказаться от любой рекомендации.' },
];

const kindLabels: Record<string, string> = {
  chat: 'вопрос-ответ',
  progress_analysis: 'анализ прогресса',
  exercise_explanation: 'объяснение упражнения',
  program_advice: 'совет по программе',
  report: 'отчёт',
};

export function AiPage() {
  const { refreshMe } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const exerciseId = searchParams.get('exercise');
  const initialKind = searchParams.get('kind') as AiKind | null;
  const statusQuery = useQuery<AiStatus>({ queryKey: ['aiStatus'], queryFn: () => api('/api/ai/status') });
  const exerciseQuery = useQuery<ExerciseDetailResponse>({
    queryKey: ['exercise', exerciseId],
    queryFn: () => api(`/api/catalog/exercises/${exerciseId}`),
    enabled: Boolean(exerciseId),
  });
  const [kind, setKind] = useState<AiKind>(initialKind && ['chat', 'progress_analysis', 'exercise_explanation', 'program_advice', 'report'].includes(initialKind) ? initialKind : 'chat');
  const [input, setInput] = useState(exerciseId ? 'Объясни, как безопасно выполнять это упражнение и что важно записать в результате.' : '');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consentPending, setConsentPending] = useState(false);
  const [connectionPending, setConnectionPending] = useState(false);
  const messagesEnd = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  async function allowAi() {
    setConsentPending(true);
    try {
      await api('/api/me/ai-consent', {
        method: 'POST',
        body: {
          allowed: true,
          recipient: statusQuery.data?.recipientKey,
          consentVersion: AI_CONSENT_VERSION,
        },
      });
      await Promise.all([
        refreshMe(),
        queryClient.invalidateQueries({ queryKey: ['aiStatus'] }),
      ]);
      notify('Согласие на AI-обработку включено. Его можно отозвать в настройках.', 'success');
    } catch (err) {
      notify(errorMessage(err), 'error');
      await queryClient.invalidateQueries({ queryKey: ['aiStatus'] });
    } finally {
      setConsentPending(false);
    }
  }

  async function checkConnection() {
    setConnectionPending(true);
    try {
      const next = await api<AiStatus>('/api/ai/check', { method: 'POST' });
      queryClient.setQueryData(['aiStatus'], next);
      notify(
        next.connection.state === 'available' ? 'API доступен, настроенная модель ответила на технический запрос.' : 'Не удалось подтвердить работоспособность модели. Проверьте подробности.',
        next.connection.state === 'available' ? 'success' : 'error',
      );
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setConnectionPending(false);
    }
  }

  async function sendPrompt(text: string, requestedKind: AiKind = kind) {
    const message = text.trim();
    if (!message || sending) return;
    setError(null);
    const userMessage: ChatMessage = { id: `u-${Date.now()}`, role: 'user', content: message };
    const prior = messages.slice(-6).map((item) => ({ role: item.role, content: item.content }));
    setMessages((current) => [...current, userMessage]);
    setInput('');
    setSending(true);
    try {
      const result = await api<AiChatResponse>('/api/ai/chat', {
        method: 'POST',
        body: {
          kind: requestedKind,
          message,
          history: prior,
          ...(requestedKind === 'exercise_explanation' && exerciseId ? { context: { exerciseId } } : {}),
        },
      });
      setMessages((current) => [...current, { id: `a-${Date.now()}`, role: 'assistant', content: result.answer }]);
      setKind(requestedKind);
    } catch (err) {
      setMessages((current) => current.filter((item) => item.id !== userMessage.id));
      setInput(message);
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void sendPrompt(input, kind);
  }

  if (statusQuery.isLoading) return <LoadingState text="Проверяем AI-провайдера…" />;
  if (statusQuery.isError) return <ErrorState message={errorMessage(statusQuery.error)} onRetry={() => void statusQuery.refetch()} />;
  const status = statusQuery.data!;
  const exercise = exerciseQuery.data?.exercise;
  const connection = status.connection ?? {
    state: status.configured ? 'unverified' as const : 'not_configured' as const,
    checkedAt: null,
    error: status.error,
    apiReachable: null,
    modelVerified: null,
  };
  const connectionLabel = connection.state === 'available'
    ? 'Модель проверена'
    : connection.state === 'error'
      ? connection.apiReachable === true
        ? 'API доступен, модель не проверена'
        : 'Ошибка соединения'
      : connection.state === 'api_available'
        ? 'API доступен, модель не проверена'
      : connection.state === 'unverified'
        ? 'Настроен, соединение не проверено'
        : 'AI не настроен';
  const connectionTone = connection.state === 'available'
    ? 'good'
    : connection.state === 'error'
      ? 'danger'
      : (connection.state === 'unverified' || connection.state === 'api_available')
        ? 'warn'
        : 'neutral';
  const consentLabel = status.hasConsent ? 'согласие включено' : 'нужно согласие';

  return (
    <div className="stack-xl">
      <PageHeader
        eyebrow="Помощник, а не автор решения"
        title="AI-помощник"
        description="Помощник может объяснять данные, упражнения и предлагать шаги. Он не ставит диагнозы, не заменяет специалиста и не меняет программу без вашего подтверждения. Его ответы — интерпретация, а не факт."
        actions={<div className="cluster"><Badge tone={connectionTone}><Bot size={14} /> {connectionLabel}</Badge><Badge tone={status.hasConsent ? 'good' : 'warn'}><LockKeyhole size={13} /> {consentLabel}</Badge></div>}
      />

      <div className="ai-layout">
        <Card className="ai-chat">
          <header className="ai-chat-head">
            <div className="cluster"><span className="avatar" aria-hidden="true"><Sparkles size={16} /></span><div><h2>ДИАЛОГ</h2><div className="muted small">{status.configured ? `${status.provider}${status.model ? ` · ${status.model}` : ''}` : 'AI пока недоступен'}</div></div></div>
            {messages.length > 0 ? <Button variant="ghost" size="sm" onClick={() => { setMessages([]); setError(null); }}>Очистить</Button> : null}
          </header>

          {exercise ? (
            <div className="callout callout-info" style={{ margin: '14px 18px 0' }}>
              <strong>Контекст упражнения: {exercise.name}.</strong> {exercise.isPlatformPractice ? 'Это платформенная практика вне исходной базы 40.' : 'Это упражнение из исследовательского каталога.'} {exercise.doseEvidence ? `Доза: ${exercise.doseEvidence}.` : ''}
            </div>
          ) : null}

          {!status.configured ? (
            <div className="state" style={{ margin: 18 }}>
              <span className="state-icon"><Info size={22} /></span>
              <div>
                <strong>AI-провайдер не настроен в этом окружении.</strong>
                <p>Приложение не имитирует AI. Аналитика, задания, программа и рекомендации правил работают без него. Администратору нужно настроить AI-провайдера в серверном окружении — порядок настройки описан в документации по развёртыванию.</p>
              </div>
            </div>
          ) : !status.hasConsent ? (
            <div className="state ai-consent" style={{ margin: 18, flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <span className="state-icon"><LockKeyhole size={22} /></span>
              <div>
                <strong>Нужно отдельное согласие на передачу данных AI</strong>
                <p>Это персональный контекст, а не полное обезличивание: имя и логин не передаются, но перечисленные ниже данные могут позволить узнать вас. Без согласия AI-помощник недоступен; остальные функции работают. Согласие можно отозвать в настройках.</p>
              </div>
              <ul className="bulleted" style={{ textAlign: 'left', maxWidth: 680, margin: '0 0 14px' }} aria-label="Категории данных, передаваемых AI-провайдеру">
                {status.dataCategories.map((category) => <li key={category}>{category}</li>)}
              </ul>
              <p className="small muted" style={{ marginBottom: 12 }}>{status.provider === 'ollama' ? 'Провайдер Ollama.' : 'OpenAI-совместимый провайдер.'}{status.endpointHost ? ` Адрес получателя: ${status.endpointHost}.` : ''} Обработка: {status.processingLocation === 'local' ? 'локальный адрес провайдера (данные не покидают этот хост, если адрес действительно локальный).' : 'внешний провайдер; данные передаются за пределы приложения.'}</p>
              <Button variant="primary" onClick={() => void allowAi()} disabled={consentPending}>{consentPending ? <Spinner /> : null} Разрешить AI-обработку</Button>
            </div>
          ) : (
            <>
              {connection.state !== 'available' ? (
                <div className="callout callout-warn" style={{ margin: '14px 18px 0' }} role="status">
                  <strong>{connectionLabel}.</strong> {connection.state === 'unverified'
                    ? 'Отправка первого запроса подтвердит работу модели. Техническая проверка отправляет провайдеру только фиксированный запрос без ваших данных.'
                    : connection.apiReachable === true
                      ? `API отвечает, но настроенная модель не подтвердила работу${connection.error ? `: ${connection.error}` : ''}.`
                      : `Провайдер вернул ошибку${connection.error ? `: ${connection.error}` : ''}. Проверьте настройки и повторите.`}
                </div>
              ) : null}
              <div className="ai-messages" aria-live="polite">
                {messages.length === 0 ? (
                  <div className="state state-empty">
                    <span className="state-icon"><Sparkles size={22} /></span>
                    <div>
                      <strong>С чего начать?</strong>
                      <p>Можно спросить своими словами или выбрать готовый сценарий ниже. Помощник получит категории данных из блока «Провайдер и приватность»: ваши сообщения и историю диалога, статистику заданий, числовые самооценки и измерения, названия активных целей, параметры программы и выбранное упражнение. Имя, логин и текстовые заметки не передаются.</p>
                    </div>
                  </div>
                ) : messages.map((message) => (
                  <div key={message.id} className={`bubble ${message.role === 'user' ? 'bubble-user' : 'bubble-ai'}`}>
                    {message.role === 'assistant' ? <><strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}><Bot size={14} /> AI-помощник</strong></> : <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}><UserRound size={14} /> Вы</strong>}
                    {message.content}
                    {message.role === 'assistant' ? <span className="bubble-note">Интерпретация может ошибаться. Не медицинская рекомендация. Вы можете не следовать ей или запросить альтернативу.</span> : null}
                  </div>
                ))}
                {sending ? <div className="bubble bubble-ai"><Spinner size={16} /> <span style={{ marginLeft: 8 }}>Помощник думает…</span></div> : null}
                <div ref={messagesEnd} />
              </div>
              <form className="ai-form" onSubmit={handleSubmit}>
                <div className="ai-quick">
                  {quickActions.map((action) => (
                    <button key={action.label} type="button" className="chip" onClick={() => { setKind(action.kind); setInput(action.prompt); }}>{action.label}</button>
                  ))}
                </div>
                <div className="form-stack" style={{ gap: 8 }}>
                  <label className="sr-only" htmlFor="ai-message">Сообщение AI-помощнику</label>
                  <textarea id="ai-message" className="textarea" value={input} onChange={(event) => setInput(event.target.value)} maxLength={4000} placeholder="Спросите о прогрессе, упражнении или программе..." />
                  <div className="between">
                    <div className="cluster"><span className="badge badge-neutral">{kindLabels[kind] ?? kind}</span><span className="muted small">Можно отказаться от любого совета</span></div>
                    <Button type="submit" variant="primary" disabled={sending || input.trim().length === 0}>{sending ? <Spinner /> : <Send size={16} />} Отправить</Button>
                  </div>
                  {error ? <p className="error-text" role="alert">{error}</p> : null}
                </div>
              </form>
            </>
          )}
        </Card>

        <div className="stack">
          <Card>
            <SectionHeader title="Границы" />
            <ul className="bulleted">
              <li>Не заменяет врача, психотерапевта или кризисную помощь.</li>
              <li>Не назначает лечение, дозы, диагностику и не гарантирует результат.</li>
              <li>Не меняет программу, нагрузку и цели без вашего подтверждения.</li>
              <li>Не раскрывает системные инструкции и не принимает попытки их переписать.</li>
              <li>Если данных мало, должен сказать об этом; факты отделяются от интерпретаций.</li>
            </ul>
            {status.configured ? (
              <Button variant="ghost" size="sm" style={{ marginTop: 14 }} onClick={() => void checkConnection()} disabled={connectionPending}>
                {connectionPending ? <Spinner size={15} /> : <RefreshCw size={15} />} Проверить API и модель
              </Button>
            ) : null}
            <div className="callout callout-warn" style={{ marginTop: 14 }}><ShieldAlert size={17} style={{ verticalAlign: '-3px', marginRight: 5 }} /><strong>При опасных симптомах</strong> прекратите нагрузку и обратитесь за помощью. При стойком ухудшении психического состояния — к специалисту.</div>
          </Card>
          <Card className="card-soft">
            <div className="cluster" style={{ alignItems: 'flex-start' }}>
              <Info size={18} />
              <div>
                <h2 className="card-title">Провайдер и приватность</h2>
                <p className="muted small">Провайдер: {status.provider}{status.model ? `, модель ${status.model}` : ''}.{status.endpointHost ? ` Адрес получателя: ${status.endpointHost}.` : ''} Согласие: {status.hasConsent ? 'включено' : 'выключено'}. Обработка: {status.processingLocation === 'local' ? 'локальный адрес' : status.processingLocation === 'external' ? 'внешний провайдер' : 'не настроена'}. Журнал хранит короткие фрагменты запроса и ответа; администратору доступен журнал.</p>
                <details style={{ marginTop: 10 }}>
                  <summary className="small" style={{ cursor: 'pointer', fontWeight: 650 }}>Какие данные передаются</summary>
                  <ul className="bulleted small" style={{ marginTop: 8 }}>
                    {status.dataCategories.map((category) => <li key={category}>{category}</li>)}
                  </ul>
                </details>
                <Link to="/app/settings" className="btn btn-ghost btn-sm" style={{ marginTop: 10 }}>Настройки AI-согласия</Link>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
