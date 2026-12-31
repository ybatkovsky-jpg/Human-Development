import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Download, LogOut, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { useToast } from '../lib/toast';
import { Badge, Button, Card, ErrorState, Field, LoadingState, Modal, PageHeader, Spinner, Toggle } from '../components/ui';
import type { AiStatus, AppConfigResponse, ProgramResponse, Theme } from '../lib/types';
import { AI_CONSENT_VERSION, AI_DATA_CATEGORIES } from '../../shared/legal';
import {
  LIMITATION_CODES,
  LIMITATION_HINTS,
  LIMITATION_LABELS,
  normalizeLimitations,
  type LimitationCode,
} from '../../shared/constraints';

function timezoneOptions(): string[] {
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
    return intl.supportedValuesOf ? intl.supportedValuesOf('timeZone') : [];
  } catch {
    return [];
  }
}

const themeOptions: Array<{ value: Theme; label: string }> = [
  { value: 'system', label: 'Как в системе' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
];

const weekdays = [
  { value: 1, label: 'Понедельник' },
  { value: 2, label: 'Вторник' },
  { value: 3, label: 'Среда' },
  { value: 4, label: 'Четверг' },
  { value: 5, label: 'Пятница' },
  { value: 6, label: 'Суббота' },
  { value: 0, label: 'Воскресенье' },
];

export function SettingsPage() {
  const navigate = useNavigate();
  const { me, refreshMe, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const configQuery = useQuery<AppConfigResponse>({ queryKey: ['config'], queryFn: () => api('/api/config') });
  const aiStatusQuery = useQuery<AiStatus>({ queryKey: ['aiStatus'], queryFn: () => api('/api/ai/status') });
  const programQuery = useQuery<ProgramResponse>({ queryKey: ['program'], queryFn: () => api('/api/program') });
  const [form, setForm] = useState({
    displayName: '',
    timezone: 'UTC',
    dailyMinutes: 60,
    theme: theme as Theme,
    dailyTasks: true,
    weeklyReports: true,
    challengeDeadlines: true,
    telegramEnabled: false,
    reminderHour: 9,
    weeklyReportDay: 0,
  });
  const [aiPending, setAiPending] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deletePending, setDeletePending] = useState(false);
  const [exportPending, setExportPending] = useState(false);
  const [limitations, setLimitations] = useState<LimitationCode[]>([]);
  const [replanOpen, setReplanOpen] = useState(false);
  const timezones = useMemo(() => timezoneOptions(), []);

  useEffect(() => {
    if (!me) return;
    setForm({
      displayName: me.profile.displayName ?? me.user.displayName ?? '',
      timezone: me.profile.timezone,
      dailyMinutes: me.profile.dailyMinutes,
      theme: me.profile.theme,
      dailyTasks: me.profile.notificationPrefs.dailyTasks,
      weeklyReports: me.profile.notificationPrefs.weeklyReports,
      challengeDeadlines: me.profile.notificationPrefs.challengeDeadlines,
      telegramEnabled: me.profile.notificationPrefs.telegramEnabled,
      reminderHour: me.profile.notificationPrefs.reminderHour,
      weeklyReportDay: me.profile.notificationPrefs.weeklyReportDay,
    });
    setLimitations(normalizeLimitations(me.profile.constraints.limitations));
  }, [me]);

  const saveMutation = useMutation({
    mutationFn: () =>
      api('/api/me', {
        method: 'PATCH',
        body: {
          displayName: form.displayName.trim() || undefined,
          timezone: form.timezone.trim(),
          dailyMinutes: form.dailyMinutes,
          theme: form.theme,
          notificationPrefs: {
            dailyTasks: form.dailyTasks,
            weeklyReports: form.weeklyReports,
            challengeDeadlines: form.challengeDeadlines,
            telegramEnabled: form.telegramEnabled,
            reminderHour: form.reminderHour,
            weeklyReportDay: form.weeklyReportDay,
          },
        },
      }),
    onSuccess: async () => {
      setTheme(form.theme);
      notify('Настройки сохранены', 'success');
      await Promise.all([
        refreshMe(),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['program'] }),
        queryClient.invalidateQueries({ queryKey: ['directions'] }),
      ]);
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  const replanMutation = useMutation({
    mutationFn: () =>
      api<{ programVersion: number; effectiveFrom: string; pausedTasks: number }>('/api/program/replan', {
        method: 'POST',
        body: { confirm: true, limitations },
      }),
    onSuccess: async (result) => {
      setReplanOpen(false);
      notify(
        `Ограничения сохранены. Версия программы ${result.programVersion} вступит в силу ${result.effectiveFrom}; приостановлено запланированных заданий: ${result.pausedTasks}.`,
        'success',
      );
      await Promise.all([refreshMe(), queryClient.invalidateQueries()]);
    },
    onError: (error) => notify(errorMessage(error), 'error'),
  });

  async function toggleAiConsent(allowed: boolean) {
    setAiPending(true);
    try {
      await api('/api/me/ai-consent', {
        method: 'POST',
        body: allowed
          ? {
            allowed: true,
            recipient: aiStatusQuery.data?.recipientKey,
            consentVersion: AI_CONSENT_VERSION,
          }
          : { allowed: false },
      });
      await Promise.all([refreshMe(), queryClient.invalidateQueries({ queryKey: ['aiStatus'] })]);
      notify(allowed ? 'Согласие на AI-обработку включено' : 'Согласие на AI-обработку отозвано', 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
      await queryClient.invalidateQueries({ queryKey: ['aiStatus'] });
    } finally {
      setAiPending(false);
    }
  }

  async function exportData() {
    setExportPending(true);
    try {
      const data = await api<Record<string, unknown>>('/api/me/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'human-development-2-export.json';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      notify('Экспорт подготовлен и скачан', 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setExportPending(false);
    }
  }

  async function deleteAccount() {
    if (deleteText.trim() !== 'УДАЛИТЬ') return;
    setDeletePending(true);
    try {
      await api('/api/me', { method: 'DELETE', body: { confirm: 'DELETE' } });
      setDeleteOpen(false);
      await logout();
      navigate('/', { replace: true });
      notify('Аккаунт и личные данные удалены. Исследовательский каталог сохранён.', 'info');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setDeletePending(false);
    }
  }

  async function handleLogout() {
    const result = await logout();
    navigate('/', { replace: true });
    if (!result.serverRevoked) {
      notify('Выход выполнен только на этом устройстве: сервер не подтвердил отзыв сессии. Старый токен может оставаться действующим — повторите выход, когда соединение восстановится.', 'error');
    }
  }

  function handleThemeChange(next: Theme) {
    setForm((current) => ({ ...current, theme: next }));
    setTheme(next);
  }

  function toggleLimitation(code: LimitationCode) {
    setLimitations((current) => {
      if (code === 'none') return ['none'];
      const withoutNone = current.filter((item) => item !== 'none');
      const next = withoutNone.includes(code)
        ? withoutNone.filter((item) => item !== code)
        : [...withoutNone, code];
      return normalizeLimitations(next);
    });
  }

  if (!me) return <LoadingState />;
  const isTelegramLinked = me.telegram.linked;
  const aiStatus = aiStatusQuery.data;
  const aiAvailable = Boolean(aiStatus?.configured);
  const aiConsented = Boolean(aiStatus?.hasConsent ?? me.consents.aiProcessing);
  const savedLimitations = normalizeLimitations(me.profile.constraints.limitations);
  const effectiveBudget = programQuery.data?.budgetMinutes ?? me.profile.dailyMinutes;
  // Three distinct values: the version effective today, the actual budget of
  // the latest planned version (pending if one exists), and the result a
  // replan would apply after clamping to the profile cap.
  const latestPlannedBudget = programQuery.data?.pendingVersion?.budgetMinutes ?? effectiveBudget;
  const proposedBudget = programQuery.data?.plannedBudgetMinutes ?? effectiveBudget;
  const limitationsChanged =
    [...limitations].sort().join(',') !== [...savedLimitations].sort().join(',');

  return (
    <div className="stack-xl">
      <PageHeader eyebrow="Аккаунт и границы" title="Настройки" description="Профиль, тема, ритм, уведомления и согласия. Изменения сохраняются отдельно от принятия адаптации программы." />
      {configQuery.isError ? <ErrorState title="Конфигурация недоступна" message={errorMessage(configQuery.error)} onRetry={() => void configQuery.refetch()} /> : null}

      <Card>
        <h2 className="card-title" style={{ marginBottom: 14 }}>Профиль и ритм</h2>
        <div className="form-stack">
          <div className="form-grid">
            <Field label="Как вас называть">
              <input className="input" value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} maxLength={80} />
            </Field>
            <Field label="Часовой пояс" hint="Влияет на даты заданий, напоминания и отчёты.">
              <input className="input" list="settings-timezones" value={form.timezone} onChange={(event) => setForm({ ...form, timezone: event.target.value })} />
              <datalist id="settings-timezones">{timezones.map((zone) => <option key={zone} value={zone} />)}</datalist>
            </Field>
            <Field label="Доступно минут в день" hint="Сохранённый бюджет используется при принятии адаптации и при пересмотре ограничений; текущая программа не меняется до явного подтверждения.">
              <select className="select" value={form.dailyMinutes} onChange={(event) => setForm({ ...form, dailyMinutes: Number(event.target.value) })}>
                {[...new Set([15, 30, 60, 90, form.dailyMinutes])].sort((a, b) => a - b).map((minutes) => <option key={minutes} value={minutes}>{minutes} минут</option>)}
              </select>
            </Field>
            <Field label="Тема">
              <select className="select" value={form.theme} onChange={(event) => handleThemeChange(event.target.value as Theme)}>
                {themeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </Field>
          </div>
          <p className="field-hint">В production доступ к аккаунту должен быть только через Telegram. Локальный вход, если он включён в окружении, предназначен для проверки и не должен использоваться для реальных персональных данных.</p>
        </div>
      </Card>

      <Card>
        <h2 className="card-title" style={{ marginBottom: 6 }}>Мои ограничения и безопасность</h2>
        <p className="muted small" style={{ marginBottom: 14 }}>
          Если состояние или доступные условия изменились, отметьте актуальные ограничения. После подтверждения несовместимые запланированные задания с сегодняшнего дня будут приостановлены, а с завтрашнего дня начнёт действовать новая версия программы на 90 дней. История, выполненные задания и результаты сохраняются. Бюджет действующей версии: {effectiveBudget} минут; бюджет последней запланированной версии: {latestPlannedBudget} минут; после пересмотра: {proposedBudget} минут; лимит профиля: {me.profile.dailyMinutes} минут. Пересмотр не увеличит нагрузку.
        </p>
        <div className="form-stack" role="group" aria-label="Мои ограничения для автоматического подбора">
          {LIMITATION_CODES.map((code) => {
            const checked = limitations.includes(code);
            return (
              <label key={code} className={`check-item ${checked ? 'check-item-done' : ''}`} style={{ cursor: 'pointer', alignItems: 'flex-start' }}>
                <input type="checkbox" checked={checked} onChange={() => toggleLimitation(code)} />
                <span>
                  <strong>{LIMITATION_LABELS[code]}</strong>
                  {LIMITATION_HINTS[code] ? <small className="muted" style={{ display: 'block', marginTop: 2 }}>{LIMITATION_HINTS[code]}</small> : null}
                </span>
              </label>
            );
          })}
        </div>
        <div className="form-actions">
          <Button variant="primary" onClick={() => setReplanOpen(true)} disabled={!limitationsChanged || limitations.length === 0 || replanMutation.isPending}>
            <ShieldCheck size={16} /> Пересмотреть будущую программу
          </Button>
          {limitations.length === 0 ? <span className="error-text">Выберите хотя бы один вариант.</span> : !limitationsChanged ? <span className="muted small">Выбор совпадает с сохранённым.</span> : <span className="muted small">Потребуется подтверждение; до него программа не меняется.</span>}
        </div>
      </Card>

      <Card>
        <h2 className="card-title" style={{ marginBottom: 6 }}>Уведомления</h2>
        <p className="muted small" style={{ marginBottom: 14 }}>Внутренние уведомления остаются в приложении. Telegram-доставка включается отдельно и требует привязанного бота.</p>
        <div className="stack-sm">
          <Toggle checked={form.dailyTasks} onChange={(value) => setForm({ ...form, dailyTasks: value })} label="Ежедневный план" hint="Напоминание в выбранный час, если есть незакрытые задания." />
          <Toggle checked={form.weeklyReports} onChange={(value) => setForm({ ...form, weeklyReports: value })} label="Недельный обзор" hint="Короткий отчёт о соблюдении и результате недели." />
          <Toggle checked={form.challengeDeadlines} onChange={(value) => setForm({ ...form, challengeDeadlines: value })} label="Сроки испытаний" hint="Напоминание об активной попытке накануне или в день срока." />
          <Toggle checked={form.telegramEnabled} onChange={(value) => setForm({ ...form, telegramEnabled: value })} label="Доставлять в Telegram" hint={isTelegramLinked ? 'Если бот настроен в окружении, уведомления будут отправлены в Telegram.' : 'Telegram не привязан к профилю. В локальном входе доставка недоступна.'} disabled={!isTelegramLinked} />
          <div className="form-grid">
            <Field label="Час напоминаний" hint="В вашем часовом поясе.">
              <select className="select" value={form.reminderHour} onChange={(event) => setForm({ ...form, reminderHour: Number(event.target.value) })}>
                {Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{String(hour).padStart(2, '0')}:00</option>)}
              </select>
            </Field>
            <Field label="День недельного обзора">
              <select className="select" value={form.weeklyReportDay} onChange={(event) => setForm({ ...form, weeklyReportDay: Number(event.target.value) })}>
                {weekdays.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}
              </select>
            </Field>
          </div>
        </div>
        <div className="form-actions"><Button variant="primary" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>{saveMutation.isPending ? <Spinner /> : <Save size={16} />} Сохранить настройки</Button></div>
      </Card>

      <div className="page-grid-wide">
        <Card>
          <h2 className="card-title" style={{ marginBottom: 6 }}>AI-обработка</h2>
          <p className="muted small" style={{ marginBottom: 14 }}>Согласие независимо от согласия на обработку данных. Это передача персонального контекста, а не полное обезличивание: имя и логин не передаются. Согласие привязано к фактическому провайдеру, адресу и модели; при их смене оно перестаёт действовать и запрашивается заново. Отзыв возможен в любой момент; уже сохранённые заметки и измерения останутся.</p>
          {aiStatusQuery.isLoading ? (
            <div className="cluster"><Spinner /> Проверяем AI-получателя…</div>
          ) : aiStatusQuery.isError ? (
            <div className="callout callout-warn" role="alert">
              Не удалось получить статус AI: {errorMessage(aiStatusQuery.error)}.
              <div><Button variant="ghost" size="sm" style={{ marginTop: 8 }} onClick={() => void aiStatusQuery.refetch()}>Повторить</Button></div>
            </div>
          ) : aiStatus ? (
            <>
              {!aiAvailable ? (
                <div className="callout callout-info"><strong>AI-провайдер не настроен.</strong> Согласие на AI-обработку сейчас недоступно, потому что получатель данных не задан. Когда провайдер будет настроен, потребуется новое согласие с его названием и местом обработки.</div>
              ) : (
                <div className="callout callout-info">
                  <strong>Получатель данных.</strong> Провайдер: {aiStatus.provider}{aiStatus.model ? `, модель ${aiStatus.model}` : ''}.{aiStatus.endpointHost ? ` Адрес получателя: ${aiStatus.endpointHost}.` : ''} Обработка: {aiStatus.processingLocation === 'local' ? 'локальный адрес' : 'внешний провайдер'}. {aiStatus.error ? `Состояние: ${aiStatus.error}.` : ''}
                </div>
              )}
              <div className="callout callout-info" style={{ marginTop: 12 }}>
                <strong>Полный перечень передаваемых данных.</strong>
                <ul className="bulleted small" style={{ marginTop: 8 }}>
                  {(aiStatus.dataCategories ?? AI_DATA_CATEGORIES).map((category) => <li key={category}>{category}</li>)}
                </ul>
              </div>
              <Toggle checked={aiConsented} onChange={(value) => void toggleAiConsent(value)} label="Разрешить передачу перечисленных данных AI-провайдеру" hint={aiConsented ? 'Согласие для текущего получателя включено. Отзыв возможен в любой момент.' : aiAvailable ? 'Без согласия AI-помощник не отвечает на запросы. Нажмите, только если согласны с перечнем выше и получателем выше.' : 'Сначала владелец должен настроить AI-провайдера.'} disabled={aiPending || !aiAvailable} />
            </>
          ) : null}
          <div className="divider" />
          <div className="between"><Link to="/privacy" className="link-button"><ShieldCheck size={15} style={{ verticalAlign: '-2px' }} /> Политика данных</Link><Badge tone={me.consents.privacy ? 'good' : 'danger'}>согласие на данные: {me.consents.privacy ? 'да' : 'нет'}</Badge></div>
        </Card>
        <Card>
          <h2 className="card-title" style={{ marginBottom: 6 }}>Telegram</h2>
          <p className="muted small" style={{ marginBottom: 14 }}>{isTelegramLinked ? 'Профиль связан с Telegram через проверенный initData.' : 'Профиль не связан с Telegram. В production регистрация и вход должны идти через Telegram Mini App.'}</p>
          <div className="cluster">
            <Badge tone={isTelegramLinked ? 'good' : 'neutral'}><Bot size={13} /> {isTelegramLinked ? 'подключён' : 'не подключён'}</Badge>
            {me.telegram.botUsername ? <a className="btn btn-ghost btn-sm" href={`https://t.me/${me.telegram.botUsername}?startapp=open`} target="_blank" rel="noopener noreferrer">Открыть бота @{me.telegram.botUsername}</a> : <span className="muted small">бот не указан в окружении</span>}
          </div>
          {!isTelegramLinked ? <p className="field-hint" style={{ marginTop: 10 }}>Локальный вход не является производственным способом авторизации. Он предназначен для проверки на этом стенде.</p> : null}
        </Card>
      </div>

      <Card>
        <h2 className="card-title" style={{ marginBottom: 6 }}>Ваши данные</h2>
        <p className="muted small" style={{ marginBottom: 14 }}>Экспорт включает профиль, цели, измерения, программы, задания, результаты, рекомендации, уведомления, AI-журнал и журнал действий. Секреты и токены не входят. Удаление необратимо.</p>
        <div className="cluster">
          <Button variant="ghost" onClick={() => void exportData()} disabled={exportPending}>{exportPending ? <Spinner /> : <Download size={16} />} Экспортировать JSON</Button>
          <Button variant="danger" onClick={() => setDeleteOpen(true)}><Trash2 size={16} /> Удалить аккаунт</Button>
        </div>
        <div className="divider" />
        <div className="cluster" style={{ justifyContent: 'space-between' }}>
          <span className="muted small">{me.user.isDev ? 'Локальный профиль' : 'Telegram-профиль'} · часовой пояс {me.profile.timezone} · бюджет {me.profile.dailyMinutes} мин</span>
          <Button variant="ghost" size="sm" onClick={() => void handleLogout()}><LogOut size={15} /> Выйти</Button>
        </div>
      </Card>

      <Modal
        open={replanOpen}
        onClose={() => { if (!replanMutation.isPending) setReplanOpen(false); }}
        title="Пересчитать будущую программу?"
        footer={<><Button variant="ghost" onClick={() => setReplanOpen(false)} disabled={replanMutation.isPending}>Отмена</Button><Button variant="primary" onClick={() => replanMutation.mutate()} disabled={replanMutation.isPending || limitations.length === 0 || !limitationsChanged}>{replanMutation.isPending ? 'Пересобираем…' : 'Подтвердить и пересобрать'}</Button></>}
      >
        <div className="form-stack">
          <div>
            <strong>Новые ограничения</strong>
            <ul className="bulleted" style={{ marginTop: 8 }}>
              {limitations.map((code) => <li key={code}>{LIMITATION_LABELS[code]}</li>)}
            </ul>
          </div>
          <div className="callout callout-info">
            С сегодняшнего дня будут приостановлены несовместимые запланированные задания. С завтрашнего дня начнёт действовать новая версия программы на 90 дней. История, уже выполненные задания и результаты сохраняются. Бюджет действующей версии — {effectiveBudget} минут; последней запланированной — {latestPlannedBudget} минут; после пересмотра — {proposedBudget} минут. Увеличение нагрузки этим действием не выполняется.
          </div>
          <div className="callout callout-warn">
            <strong>Решение остаётся за вами.</strong> До подтверждения ограничения и программа не меняются. Если выбор ошибочен, нажмите «Отмена» и снимите лишние пункты.
          </div>
        </div>
      </Modal>

      <Modal open={deleteOpen} onClose={() => { if (!deletePending) { setDeleteOpen(false); setDeleteText(''); } }} title="Удалить аккаунт и личные данные?" footer={<><Button variant="ghost" onClick={() => { setDeleteOpen(false); setDeleteText(''); }} disabled={deletePending}>Отмена</Button><Button variant="danger" onClick={() => void deleteAccount()} disabled={deletePending || deleteText.trim() !== 'УДАЛИТЬ'}>{deletePending ? 'Удаляем…' : 'Удалить навсегда'}</Button></>}>
        <div className="form-stack">
          <div className="callout callout-danger"><strong>Действие необратимо.</strong> Будут удалены профиль, цели, измерения, программы, задания, результаты, рекомендации, уведомления, AI-журнал и персональные настройки. Исследовательский каталог и справочные материалы не удаляются.</div>
          <p className="muted">Если вы хотите сохранить копию, сначала выполните экспорт JSON.</p>
          <Field label="Для подтверждения введите УДАЛИТЬ">
            <input className="input" value={deleteText} onChange={(event) => setDeleteText(event.target.value)} autoComplete="off" placeholder="УДАЛИТЬ" />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
