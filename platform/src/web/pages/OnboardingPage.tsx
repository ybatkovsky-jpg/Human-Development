import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Clock3, Compass, Info, ShieldCheck, Sparkles, Target, X } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { Button, Card, DirectionIcon, Field, Logo, Spinner, Toggle } from '../components/ui';
import { AI_CONSENT_VERSION, CONSENT_TEXT } from '../../shared/legal';
import { aiConsentIsCurrent } from '../../shared/ai-consent';
import type { AiStatus } from '../lib/types';
import {
  LIMITATION_CODES,
  LIMITATION_HINTS,
  LIMITATION_LABELS,
  normalizeLimitations,
  type LimitationCode,
} from '../../shared/constraints';

const STEPS = ['Ритм', 'Цели и приоритеты', 'Точка старта', 'План и согласия'];
const MINUTE_OPTIONS = [15, 30, 60, 90];
const DAY_LABELS: Record<number, string> = { 0: 'Воскресенье', 1: 'Понедельник', 2: 'Вторник', 3: 'Среда', 4: 'Четверг', 5: 'Пятница', 6: 'Суббота' };
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function defaultTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function timezoneOptions(): string[] {
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
    return intl.supportedValuesOf ? intl.supportedValuesOf('timeZone') : [];
  } catch {
    return [];
  }
}

type SelfRatings = Record<string, number | null>;

interface OnboardingDraft {
  step: number;
  displayName: string;
  timezone: string;
  dailyMinutes: number;
  primaryGoal: string;
  priorities: string[];
  selfRatings: SelfRatings;
  constraintsText: string;
  opportunitiesText: string;
  limitations: LimitationCode[];
  excludedExerciseIds: string[];
  interests: string;
  aiProcessingAllowed: boolean;
  aiConsentRecipient: string | null;
  aiConsentVersion: string | null;
  telegramNotifications: boolean;
}

interface PreviewExercise {
  id: string;
  name: string;
  directionId?: string;
  directionName?: string;
  durationMin: number;
  safety: string | null;
}

interface PreviewResponse {
  week: {
    weekIndex: number;
    days: Array<{
      weekday: number;
      focusDirectionId: string;
      items: Array<{ exerciseId: string; minutes: number; kind: string; reason: string }>;
      totalMinutes: number;
    }>;
  };
  exercises: PreviewExercise[];
  blockedDirections?: Array<{ directionId: string; reason: string }>;
  excludedExerciseIds?: string[];
}

function draftKey(userId: string | undefined): string | null {
  return userId ? `hd2_onboarding_draft:${userId}` : null;
}

function removeDraft(userId: string | undefined): void {
  const key = draftKey(userId);
  if (!key) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // A restricted WebView can disable storage; onboarding still works in memory.
  }
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const { me, refreshMe } = useAuth();
  const { notify } = useToast();
  const directions = useMemo(() => me?.directions ?? [], [me?.directions]);
  const storedDraft = useMemo<Partial<OnboardingDraft> | null>(() => {
    const key = draftKey(me?.user.id);
    if (!key) return null;
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as Partial<OnboardingDraft>) : null;
    } catch {
      return null;
    }
  }, [me?.user.id]);
  const directionIds = useMemo(() => new Set(directions.map((direction) => direction.id)), [directions]);
  const initialStep = typeof storedDraft?.step === 'number' ? Math.max(0, Math.min(STEPS.length - 1, storedDraft.step)) : 0;
  const [step, setStep] = useState(initialStep);
  const [displayName, setDisplayName] = useState(
    storedDraft?.displayName ?? me?.profile.displayName ?? me?.user.displayName ?? '',
  );
  const [timezone, setTimezone] = useState(
    storedDraft?.timezone ?? (me?.profile.timezone && me.profile.timezone !== 'UTC' ? me.profile.timezone : defaultTimezone()),
  );
  const [dailyMinutes, setDailyMinutes] = useState(
    storedDraft && MINUTE_OPTIONS.includes(storedDraft.dailyMinutes ?? 0) ? storedDraft.dailyMinutes! : 30,
  );
  const [primaryGoal, setPrimaryGoal] = useState(storedDraft?.primaryGoal ?? '');
  const [priorities, setPriorities] = useState<string[]>(
    (storedDraft?.priorities ?? []).filter((id) => directionIds.has(id)).slice(0, 3),
  );
  const [selfRatings, setSelfRatings] = useState<SelfRatings>(() =>
    Object.fromEntries(
      directions.map((direction) => {
        const value = storedDraft?.selfRatings?.[direction.id];
        return [direction.id, typeof value === 'number' ? value : null];
      }),
    ),
  );
  const [constraintsText, setConstraintsText] = useState(
    storedDraft?.constraintsText
      ?? (typeof me?.profile.constraints.constraints === 'string' ? me.profile.constraints.constraints : ''),
  );
  const [opportunitiesText, setOpportunitiesText] = useState(
    storedDraft?.opportunitiesText
      ?? (typeof me?.profile.constraints.opportunities === 'string' ? me.profile.constraints.opportunities : ''),
  );
  const [limitations, setLimitations] = useState<LimitationCode[]>(() => normalizeLimitations(storedDraft?.limitations));
  const [excludedExerciseIds, setExcludedExerciseIds] = useState<string[]>(
    Array.isArray(storedDraft?.excludedExerciseIds)
      ? storedDraft.excludedExerciseIds.filter((id): id is string => typeof id === 'string')
      : [],
  );
  const [interests, setInterests] = useState(storedDraft?.interests ?? (me?.profile.interests ?? []).join(', '));
  const [aiProcessingAllowed, setAiProcessingAllowed] = useState(Boolean(storedDraft?.aiProcessingAllowed));
  const [aiConsentRecipient, setAiConsentRecipient] = useState<string | null>(storedDraft?.aiConsentRecipient ?? null);
  const [aiConsentVersion, setAiConsentVersion] = useState<string | null>(storedDraft?.aiConsentVersion ?? null);
  const [aiRecipientChanged, setAiRecipientChanged] = useState(false);
  const [telegramNotifications, setTelegramNotifications] = useState(Boolean(storedDraft?.telegramNotifications));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clearedDraft = useRef(false);
  const timezoneList = useMemo(() => timezoneOptions(), []);

  const createBlankDraft = useCallback((): OnboardingDraft => {
    const fallbackTimezone = me?.profile.timezone && me.profile.timezone !== 'UTC' ? me.profile.timezone : defaultTimezone();
    return {
      step: 0,
      displayName: me?.profile.displayName ?? me?.user.displayName ?? '',
      timezone: fallbackTimezone,
      dailyMinutes: 30,
      primaryGoal: '',
      priorities: [],
      selfRatings: Object.fromEntries(directions.map((direction) => [direction.id, null])),
      constraintsText: '',
      opportunitiesText: '',
      limitations: [],
      excludedExerciseIds: [],
      interests: '',
      aiProcessingAllowed: false,
      aiConsentRecipient: null,
      aiConsentVersion: null,
      telegramNotifications: false,
    };
  }, [directions, me?.profile.displayName, me?.profile.timezone, me?.user.displayName]);

  useEffect(() => {
    if (me && !me.onboardingRequired) navigate('/app', { replace: true });
  }, [me, navigate]);

  useEffect(() => {
    if (directions.length > 0) {
      setSelfRatings((current) => {
        const next = { ...current };
        for (const direction of directions) if (!(direction.id in next)) next[direction.id] = null;
        return next;
      });
    }
  }, [directions]);

  useEffect(() => {
    const key = draftKey(me?.user.id);
    if (!key || clearedDraft.current || !me?.onboardingRequired) return;
    const draft: OnboardingDraft = {
      step,
      displayName,
      timezone,
      dailyMinutes,
      primaryGoal,
      priorities,
      selfRatings,
      constraintsText,
      opportunitiesText,
      limitations,
      excludedExerciseIds,
      interests,
      aiProcessingAllowed,
      aiConsentRecipient,
      aiConsentVersion,
      telegramNotifications,
    };
    const signature = JSON.stringify(draft);
    if (signature === JSON.stringify(createBlankDraft())) {
      removeDraft(me?.user.id);
      return;
    }
    try {
      window.localStorage.setItem(key, signature);
    } catch {
      // The form still works without draft persistence.
    }
  }, [
    me?.user.id,
    me?.onboardingRequired,
    me?.profile.displayName,
    me?.profile.timezone,
    me?.user.displayName,
    step,
    displayName,
    timezone,
    dailyMinutes,
    primaryGoal,
    priorities,
    selfRatings,
    constraintsText,
    opportunitiesText,
    limitations,
    excludedExerciseIds,
    interests,
    aiProcessingAllowed,
    aiConsentRecipient,
    aiConsentVersion,
    telegramNotifications,
    createBlankDraft,
  ]);

  const previewQuery = useQuery<PreviewResponse>({
    queryKey: ['onboardingPreview', timezone, dailyMinutes, priorities.join(','), limitations.join(','), excludedExerciseIds.join(',')],
    queryFn: () => api<PreviewResponse>('/api/onboarding/preview', {
      method: 'POST',
      body: {
        timezone: timezone.trim(),
        dailyMinutes,
        priorities,
        limitations,
        excludedExerciseIds,
      },
    }),
    enabled: step === 3 && priorities.length > 0 && limitations.length > 0 && timezone.trim().length > 0,
    retry: false,
  });
  const aiStatusQuery = useQuery<AiStatus>({
    queryKey: ['aiStatus'],
    queryFn: () => api<AiStatus>('/api/ai/status'),
    enabled: step === 3,
    retry: false,
  });

  useEffect(() => {
    const status = aiStatusQuery.data;
    if (!status || !aiProcessingAllowed) return;
    if (aiConsentIsCurrent({ allowed: aiProcessingAllowed, recipient: aiConsentRecipient, version: aiConsentVersion }, status)) return;
    // The provider, endpoint or model changed since the consent was ticked.
    // Never carry the saved boolean onto the new recipient.
    setAiProcessingAllowed(false);
    setAiConsentRecipient(null);
    setAiConsentVersion(null);
    setAiRecipientChanged(true);
  }, [aiStatusQuery.data, aiProcessingAllowed, aiConsentRecipient, aiConsentVersion]);

  function togglePriority(id: string) {
    setPriorities((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 3) {
        notify('Можно выбрать не более трёх приоритетов. Снимите один, чтобы добавить другой.', 'info');
        return current;
      }
      return [...current, id];
    });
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

  function validateStep(): string | null {
    if (step === 0) {
      if (!timezone.trim()) return 'Укажите часовой пояс — он нужен для календаря и напоминаний.';
      if (!MINUTE_OPTIONS.includes(dailyMinutes)) return 'Выберите доступное время.';
      if (limitations.length === 0) return 'Выберите «Нет известных ограничений» или отметьте подходящие ограничения. Это определяет безопасный подбор.';
    }
    if (step === 1) {
      if (primaryGoal.trim().length < 3) return 'Сформулируйте одну главную цель хотя бы несколькими словами.';
      if (priorities.length === 0) return 'Выберите хотя бы одно приоритетное направление.';
    }
    return null;
  }

  function next() {
    const message = validateStep();
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setStep((value) => Math.min(value + 1, STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function back() {
    setError(null);
    setStep((value) => Math.max(0, value - 1));
  }

  function clearDraftAndForm() {
    const blank = createBlankDraft();
    clearedDraft.current = false;
    removeDraft(me?.user.id);
    setStep(0);
    setDisplayName(blank.displayName);
    setTimezone(blank.timezone);
    setDailyMinutes(blank.dailyMinutes);
    setPrimaryGoal(blank.primaryGoal);
    setPriorities(blank.priorities);
    setSelfRatings(blank.selfRatings);
    setConstraintsText(blank.constraintsText);
    setOpportunitiesText(blank.opportunitiesText);
    setLimitations(blank.limitations);
    setExcludedExerciseIds(blank.excludedExerciseIds);
    setInterests(blank.interests);
    setAiProcessingAllowed(false);
    setAiConsentRecipient(null);
    setAiConsentVersion(null);
    setAiRecipientChanged(false);
    setTelegramNotifications(false);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function submit() {
    const message = validateStep();
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setPending(true);
    try {
      const aiAllowed = !aiRecipientChanged
        && aiConsentIsCurrent(
          { allowed: aiProcessingAllowed, recipient: aiConsentRecipient, version: aiConsentVersion },
          aiStatusQuery.data,
        );
      await api('/api/onboarding', {
        method: 'POST',
        body: {
          displayName: displayName.trim() || undefined,
          timezone: timezone.trim(),
          dailyMinutes,
          primaryGoal: primaryGoal.trim(),
          priorities,
          selfRatings,
          limitations,
          excludedExerciseIds,
          constraintsText,
          opportunitiesText,
          interests: interests.split(',').map((item) => item.trim()).filter(Boolean),
          aiProcessingAllowed: aiAllowed,
          aiConsentRecipient: aiAllowed ? aiConsentRecipient : undefined,
          aiConsentVersion: aiAllowed ? aiConsentVersion : undefined,
          telegramNotifications,
        },
      });
      clearedDraft.current = true;
      removeDraft(me?.user.id);
      await refreshMe();
      notify('Персональная программа создана', 'success');
      navigate('/app', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  const preview = previewQuery.data;
  const directionsMap = new Map(directions.map((direction) => [direction.id, direction]));

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '24px 16px 70px' }}>
      <header className="between" style={{ marginBottom: 24 }}>
        <Logo />
        <span className="badge badge-neutral"><ShieldCheck size={13} /> первичное обследование</span>
      </header>

      <div className="wizard-progress" role="progressbar" aria-label={`Шаг ${step + 1} из ${STEPS.length}`} aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}>
        {STEPS.map((label, index) => (
          <span key={label} aria-current={index === step ? 'step' : undefined} className={`wizard-step ${index < step ? 'is-done' : index === step ? 'is-current' : ''}`} />
        ))}
      </div>
      <div className="eyebrow">Шаг {step + 1} из {STEPS.length} · {STEPS[step]}</div>
      <h1 className="page-title">{STEPS[step] === 'Ритм' ? 'Как устроен ваш реальный день?' : STEPS[step] === 'Цели и приоритеты' ? 'Куда вы хотите двигаться?' : STEPS[step] === 'Точка старта' ? 'Где вы сейчас?' : 'Что вы разрешаете системе?'}</h1>
      <p className="page-lead" style={{ marginBottom: 8 }}>
        Обследование задаёт бюджет, приоритеты и безопасные ограничения, но не является диагнозом. Черновик сохраняется только в этом браузере и удаляется после создания программы или кнопкой «Удалить черновик».
      </p>
      <button type="button" className="link-button small" style={{ marginBottom: 20 }} onClick={clearDraftAndForm}>Удалить черновик</button>

      <Card>
        {step === 0 ? (
          <div className="form-stack">
            <div className="form-grid">
              <Field label="Как вас называть" hint="Необязательно. Имя из Telegram можно изменить.">
                <input className="input" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={80} placeholder="Имя или псевдоним" />
              </Field>
              <Field label="Часовой пояс" hint="Нужен для расписания, напоминаний и отчётов.">
                <input className="input" list="timezone-options" value={timezone} onChange={(event) => setTimezone(event.target.value)} placeholder="Например, Asia/Vladivostok" />
                <datalist id="timezone-options">
                  {timezoneList.map((zone) => <option value={zone} key={zone} />)}
                </datalist>
              </Field>
            </div>
            <div>
              <div className="field-label" style={{ marginBottom: 8 }}>Сколько времени в день вы реально готовы уделять?</div>
              <div className="chips">
                {MINUTE_OPTIONS.map((minutes) => (
                  <button key={minutes} type="button" className={`chip ${dailyMinutes === minutes ? 'chip-active' : ''}`} onClick={() => setDailyMinutes(minutes)} aria-pressed={dailyMinutes === minutes}>
                    <Clock3 size={14} /> {minutes} мин
                  </button>
                ))}
              </div>
              <p className="field-hint" style={{ marginTop: 8 }}>15 минут — минимальный режим; 30–60 — основной старт; 90 — только если есть устойчивое время и восстановление. Пропуски не нужно компенсировать удвоением.</p>
            </div>
            <div>
              <div className="field-label" style={{ marginBottom: 4 }}>Ограничения для автоматического подбора <span className="muted">(выберите одно или несколько)</span></div>
              <p className="field-hint" style={{ marginBottom: 10 }}>Это не диагноз. Нужный ответ определяет, какие практики система не будет назначать автоматически. Выбор сохранится в профиле; отдельные практики можно будет исключить в предварительном плане.</p>
              <div className="form-stack" role="group" aria-label="Ограничения для автоматического подбора">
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
            </div>
            <Field label="Дополнительные обстоятельства" hint="Сон, график, здоровье, работа, семья, доступ к оборудованию. Не вносите номера документов и лишние медицинские детали. Свободный текст не используется для автоматического медицинского вывода.">
              <textarea className="textarea" value={constraintsText} onChange={(event) => setConstraintsText(event.target.value)} maxLength={3000} placeholder="Например: болею по утрам, двухсменный график, нет доступа к бассейну." />
            </Field>
            <Field label="Что уже помогает и есть в доступе" hint="Люди, время, среда, оборудование, поддержка.">
              <textarea className="textarea" value={opportunitiesText} onChange={(event) => setOpportunitiesText(event.target.value)} maxLength={3000} placeholder="Например: утром спокойно, есть парк, друг может давать обратную связь." />
            </Field>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="form-stack">
            <Field label="Одна главная цель" hint="Не список из десяти. Хорошая цель указывает на конкретное изменение в жизни.">
              <textarea className="textarea" value={primaryGoal} onChange={(event) => setPrimaryGoal(event.target.value)} maxLength={300} placeholder="Например: научиться устойчиво заниматься математикой и логикой 20 минут в день." />
            </Field>
            <div>
              <div className="field-label" style={{ marginBottom: 8 }}>Выберите 1–3 приоритетных направления <span className="muted">(остальные останутся доступны)</span></div>
              <div className="priority-grid">
                {directions.map((direction) => (
                  <button
                    type="button"
                    key={direction.id}
                    className={`priority-option ${priorities.includes(direction.id) ? 'is-selected' : ''}`}
                    style={{ '--direction-color': direction.color } as React.CSSProperties}
                    onClick={() => togglePriority(direction.id)}
                    aria-pressed={priorities.includes(direction.id)}
                  >
                    <span className="direction-icon"><DirectionIcon name={direction.icon} size={16} /></span>
                    <span><strong>{direction.name}</strong><small>{direction.description}</small></span>
                  </button>
                ))}
              </div>
              <p className="field-hint" style={{ marginTop: 8 }}>Приоритеты получают дополнительные задания в недельном плане. Все доступные направления остаются в недельном цикле по одному разу. Практики, исключённые ограничениями, не попадут в план.</p>
            </div>
            <div className="callout callout-info">
              <strong>Как это работает.</strong> Персональная программа соберётся из каталога исследований с учётом бюджета, приоритетов и отмеченных ограничений. На последнем шаге вы увидите предварительный план и сможете убрать отдельные практики. Дозы и подбор — экспериментальная гипотеза D, не персональное медицинское назначение.
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="form-stack">
            <div className="callout callout-info">
              <strong>Это ваша собственная оценка, а не тест способностей.</strong> Шкала 0–10 невалидирована и не является диагнозом. Если не хотите оценивать направление, оставьте «Нет оценки»: измерение не будет создано, а динамика без точек не рассчитывается.
            </div>
            {directions.map((direction) => {
              const rating = selfRatings[direction.id];
              const rated = typeof rating === 'number';
              return (
                <div key={direction.id} style={{ '--direction-color': direction.color } as React.CSSProperties}>
                  <div className="between" style={{ alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                    <div className="cluster">
                      <span className="direction-icon"><DirectionIcon name={direction.icon} size={17} /></span>
                      <div>
                        <strong>{direction.name}</strong>
                        <div className="muted small">{direction.description}</div>
                      </div>
                    </div>
                    {rated ? (
                      <div className="range-row" style={{ flex: '0 0 auto' }}>
                        <span className="range-value">{rating}</span>
                        <input
                          type="range"
                          min={0}
                          max={10}
                          step={1}
                          className="range"
                          style={{ width: 150 }}
                          aria-label={`Самооценка: ${direction.name}`}
                          value={rating}
                          onChange={(event) => setSelfRatings((current) => ({ ...current, [direction.id]: Number(event.target.value) }))}
                        />
                        <button type="button" className="link-button small" onClick={() => setSelfRatings((current) => ({ ...current, [direction.id]: null }))}>Убрать оценку</button>
                      </div>
                    ) : (
                      <div className="cluster">
                        <span className="muted small">Нет оценки</span>
                        <Button variant="ghost" size="sm" onClick={() => setSelfRatings((current) => ({ ...current, [direction.id]: 5 }))}>Оценить</Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <Field label="Интересы и темы" hint="Через запятую. Например: математика, язык, ремёсла, музыка, проекты.">
              <input className="input" value={interests} onChange={(event) => setInterests(event.target.value)} placeholder="математика, логика, письмо" maxLength={600} />
            </Field>
            <div className="between" style={{ alignItems: 'flex-start', gap: 14 }}>
              <p className="field-hint">Пропуск самооценки не считается нулём или пятёркой. Позже можно добавить замер в аналитике.</p>
              <button type="button" className="link-button small" onClick={() => { setSelfRatings(Object.fromEntries(directions.map((direction) => [direction.id, null]))); setError(null); setStep(3); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Пропустить самооценку</button>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="form-stack">
            <div>
              <h2 className="card-title">Предварительный план на первую неделю</h2>
              <p className="muted small" style={{ marginTop: 4 }}>Это ещё не назначение. Уберите практики, которые вам не подходят; план пересчитается до создания программы.</p>
            </div>
            {previewQuery.isLoading ? (
              <div className="cluster"><Spinner /> Собираем предварительный план…</div>
            ) : previewQuery.isError ? (
              <div className="callout callout-warn" role="alert">
                <strong>Предварительный план недоступен.</strong> {errorMessage(previewQuery.error)} Можно вернуться и проверить данные; без предварительного просмотра программа не создаётся.
                <div><Button variant="ghost" size="sm" style={{ marginTop: 8 }} onClick={() => void previewQuery.refetch()}>Повторить</Button></div>
              </div>
            ) : preview ? (
              <>
                {preview.blockedDirections && preview.blockedDirections.length > 0 ? (
                  <div className="callout callout-warn" role="status">
                    <strong>Автоматическое назначение ограничено.</strong>
                    <ul className="bulleted" style={{ marginTop: 8 }}>
                      {preview.blockedDirections.map((item) => <li key={item.directionId}>{directionsMap.get(item.directionId)?.name ?? item.directionId}: {item.reason}</li>)}
                    </ul>
                  </div>
                ) : null}
                {excludedExerciseIds.length > 0 ? (
                  <div className="between">
                    <span className="muted small">Исключено вами: {excludedExerciseIds.length}. Эти практики не попадут в программу.</span>
                    <Button variant="ghost" size="sm" onClick={() => setExcludedExerciseIds([])}>Вернуть все</Button>
                  </div>
                ) : null}
                {preview.week.days.every((day) => day.items.length === 0) ? (
                  <div className="callout callout-warn" role="alert"><strong>Автоматический план не назначен.</strong> Отмеченные ограничения исключили доступные практики. Это безопасный отказ: измените ограничения выше, если они указаны неверно, или выберите другую цель. Вы также можете использовать каталог и цели вручную.</div>
                ) : (
                  <div className="stack">
                    {DAY_ORDER.map((weekday) => {
                      const day = preview.week.days.find((item) => item.weekday === weekday);
                      if (!day) return null;
                      const focus = directionsMap.get(day.focusDirectionId);
                      return (
                        <div key={weekday} className="card" style={{ padding: 14, boxShadow: 'none', background: 'var(--surface-2)' }}>
                          <div className="between" style={{ marginBottom: 8 }}>
                            <div className="cluster"><strong>{DAY_LABELS[weekday]}</strong>{focus ? <span className="badge badge-neutral"><DirectionIcon name={focus.icon} size={12} /> {focus.name}</span> : null}</div>
                            <span className="muted small">{day.totalMinutes} мин</span>
                          </div>
                          {day.items.length === 0 ? <p className="muted small">На этот день автоматическое назначение не выполнено.</p> : (
                            <div className="stack-sm">
                              {day.items.map((item, index) => {
                                const exercise = preview.exercises.find((candidate) => candidate.id === item.exerciseId);
                                return (
                                  <div key={`${item.exerciseId}-${index}`} className="between" style={{ alignItems: 'flex-start', gap: 10 }}>
                                    <div>
                                      <strong>{exercise?.name ?? item.exerciseId}</strong>
                                      <div className="muted small">{item.minutes} мин · {item.reason === 'priority' ? 'дополнительный приоритет' : 'основной фокус дня'}</div>
                                      {exercise?.safety ? <div className="muted small">Безопасность: {exercise.safety}</div> : null}
                                    </div>
                                    <Button variant="ghost" size="sm" aria-label={`Убрать «${exercise?.name ?? item.exerciseId}» из плана`} onClick={() => setExcludedExerciseIds((current) => current.includes(item.exerciseId) ? current : [...current, item.exerciseId])}>
                                      <X size={15} /> Убрать
                                    </Button>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                <p className="field-hint">План на 90 дней будет построен по тем же правилам и ограничениям; здесь показана первая неделя для проверки. Исключённые практики не будут назначены и в следующие дни.</p>
              </>
            ) : null}

            {aiStatusQuery.isLoading ? (
              <div className="cluster"><Spinner /> Проверяем, настроен ли AI-провайдер…</div>
            ) : aiStatusQuery.isError ? (
              <div className="callout callout-warn" role="alert">Не удалось проверить AI-провайдера: {errorMessage(aiStatusQuery.error)}. Согласие сейчас не включается; остальные функции доступны.</div>
            ) : aiStatusQuery.data?.configured ? (
              <>
                <div className="callout callout-info">
                  <strong>Кому и какие данные передаются.</strong> Провайдер: {aiStatusQuery.data.provider}
                  {aiStatusQuery.data.model ? `, модель ${aiStatusQuery.data.model}` : ''}.{aiStatusQuery.data.endpointHost ? ` Адрес получателя: ${aiStatusQuery.data.endpointHost}.` : ''} Обработка: {aiStatusQuery.data.processingLocation === 'local' ? 'локальный адрес' : 'внешний провайдер'}. Это персональный контекст, не полное обезличивание; имя и логин не передаются.
                  <ul className="bulleted" style={{ marginTop: 8 }}>
                    {aiStatusQuery.data.dataCategories.map((category) => <li key={category}>{category}</li>)}
                  </ul>
                </div>
                {aiRecipientChanged ? (
                  <div className="callout callout-warn" role="alert">
                    <strong>Получатель AI-данных изменился.</strong> Сохранённое согласие относилось к другому адресу, провайдеру или модели и больше не действует. Если вы согласны передавать перечисленные данные новому получателю, включите согласие заново.
                  </div>
                ) : null}
                <Toggle
                  checked={aiProcessingAllowed}
                  onChange={(value) => {
                    setAiRecipientChanged(false);
                    setAiProcessingAllowed(value);
                    setAiConsentRecipient(value ? aiStatusQuery.data?.recipientKey ?? null : null);
                    setAiConsentVersion(value ? AI_CONSENT_VERSION : null);
                  }}
                  label="Разрешить передачу перечисленных данных этому AI-провайдеру"
                  hint={CONSENT_TEXT.ai}
                />
              </>
            ) : (
              <>
                <div className="callout callout-info">
                  <strong>AI-провайдер не настроен.</strong> Сейчас согласие на AI-обработку недоступно: нельзя согласиться на передачу данных получателю, который ещё не задан. Когда владелец настроит провайдера, приложение запросит согласие заново с указанием получателя.
                </div>
                <Toggle checked={false} onChange={() => undefined} disabled label="AI-согласие недоступно: провайдер не настроен" hint="Остальные функции работают без AI; согласие можно будет дать позже в настройках." />
              </>
            )}
            <Toggle
              checked={telegramNotifications}
              onChange={setTelegramNotifications}
              label="Получать напоминания и отчёты в Telegram"
              hint={me?.telegram.linked ? 'Telegram подключён. Отключить можно в настройках.' : 'Telegram в этой локальной сборке не подключён; отметка сохранится для будущего подключения.'}
            />
            <div className="callout callout-warn">
              <strong>Право отказа.</strong> Задания и испытания добровольны. Вы можете пропустить, перенести или отменить их, изменить нагрузку и удалить аккаунт. При стойком ухудшении состояния обратитесь к специалисту; платформа не заменяет помощь.
            </div>
            {error ? <p className="error-text" role="alert">{error}</p> : null}
          </div>
        ) : null}

        {error && step !== 3 ? <p className="error-text" role="alert" style={{ marginTop: 14 }}>{error}</p> : null}

        <div className="wizard-actions">
          <Button variant="ghost" onClick={back} disabled={step === 0 || pending}><ArrowLeft size={16} /> Назад</Button>
          {step < STEPS.length - 1 ? (
            <Button variant="primary" onClick={next}>Далее <ArrowRight size={16} /></Button>
          ) : (
            <Button variant="primary" onClick={() => void submit()} disabled={pending || previewQuery.isLoading || previewQuery.isError}>
              {pending ? <Spinner /> : <Check size={17} />} Создать программу
            </Button>
          )}
        </div>
      </Card>

      <div className="cluster" style={{ marginTop: 18 }}>
        <span className="badge badge-neutral"><Target size={13} /> 1 главная цель</span>
        <span className="badge badge-neutral"><Compass size={13} /> 7 направлений</span>
        <span className="badge badge-neutral"><Sparkles size={13} /> AI — по согласию</span>
        <span className="badge badge-neutral"><Info size={13} /> статус D</span>
      </div>
    </div>
  );
}
