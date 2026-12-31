import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Clock3, Compass, Info, ShieldCheck, Sparkles, Target } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { Button, Card, DirectionIcon, Field, Logo, Spinner, Toggle } from '../components/ui';
import type { DirectionPersonal } from '../lib/types';

const STEPS = ['Ритм', 'Цели и приоритеты', 'Точка старта', 'Доступ и согласия'];
const MINUTE_OPTIONS = [15, 30, 60, 90];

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

export function OnboardingPage() {
  const navigate = useNavigate();
  const { me, refreshMe } = useAuth();
  const { notify } = useToast();
  const directions = useMemo(() => me?.directions ?? [], [me?.directions]);
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState(me?.profile.displayName ?? me?.user.displayName ?? '');
  const [timezone, setTimezone] = useState(me?.profile.timezone && me.profile.timezone !== 'UTC' ? me.profile.timezone : defaultTimezone());
  const [dailyMinutes, setDailyMinutes] = useState(30);
  const [primaryGoal, setPrimaryGoal] = useState('');
  const [priorities, setPriorities] = useState<string[]>([]);
  const [selfRatings, setSelfRatings] = useState<Record<string, number>>(() =>
    Object.fromEntries(directions.map((direction) => [direction.id, 5])),
  );
  const [constraintsText, setConstraintsText] = useState(
    typeof me?.profile.constraints.constraints === 'string' ? me.profile.constraints.constraints : '',
  );
  const [opportunitiesText, setOpportunitiesText] = useState(
    typeof me?.profile.constraints.opportunities === 'string' ? me.profile.constraints.opportunities : '',
  );
  const [interests, setInterests] = useState((me?.profile.interests ?? []).join(', '));
  const [aiProcessingAllowed, setAiProcessingAllowed] = useState(false);
  const [telegramNotifications, setTelegramNotifications] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timezoneList = useMemo(() => timezoneOptions(), []);

  useEffect(() => {
    if (me && !me.onboardingRequired) navigate('/app', { replace: true });
  }, [me, navigate]);

  useEffect(() => {
    if (directions.length > 0) {
      setSelfRatings((current) => {
        const next = { ...current };
        for (const direction of directions) if (next[direction.id] === undefined) next[direction.id] = 5;
        return next;
      });
    }
  }, [directions]);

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

  function validateStep(): string | null {
    if (step === 0) {
      if (!timezone.trim()) return 'Укажите часовой пояс — он нужен для календаря и напоминаний.';
      if (!MINUTE_OPTIONS.includes(dailyMinutes)) return 'Выберите доступное время.';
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

  async function submit() {
    const message = validateStep();
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setPending(true);
    try {
      await api('/api/onboarding', {
        method: 'POST',
        body: {
          displayName: displayName.trim() || undefined,
          timezone: timezone.trim(),
          dailyMinutes,
          primaryGoal: primaryGoal.trim(),
          priorities,
          selfRatings,
          constraintsText,
          opportunitiesText,
          interests: interests.split(',').map((item) => item.trim()).filter(Boolean),
          aiProcessingAllowed,
          telegramNotifications,
        },
      });
      await refreshMe();
      notify('Персональная программа создана', 'success');
      navigate('/app', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '24px 16px 70px' }}>
      <header className="between" style={{ marginBottom: 24 }}>
        <Logo />
        <span className="badge badge-neutral"><ShieldCheck size={13} /> первичное обследование</span>
      </header>

      <div className="wizard-progress" aria-label={`Шаг ${step + 1} из ${STEPS.length}`}>
        {STEPS.map((label, index) => (
          <span key={label} className={`wizard-step ${index < step ? 'is-done' : index === step ? 'is-current' : ''}`} />
        ))}
      </div>
      <div className="eyebrow">Шаг {step + 1} из {STEPS.length} · {STEPS[step]}</div>
      <h1 className="page-title">{STEPS[step] === 'Ритм' ? 'Как устроен ваш реальный день?' : STEPS[step] === 'Цели и приоритеты' ? 'Куда вы хотите двигаться?' : STEPS[step] === 'Точка старта' ? 'Где вы сейчас?' : 'Что вы разрешаете системе?'}</h1>
      <p className="page-lead" style={{ marginBottom: 20 }}>
        Обследование задаёт бюджет и приоритеты, но не является диагнозом. Его можно пройти один раз; позже цели и настройки меняются отдельно.
      </p>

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
                  <button key={minutes} type="button" className={`chip ${dailyMinutes === minutes ? 'chip-active' : ''}`} onClick={() => setDailyMinutes(minutes)}>
                    <Clock3 size={14} /> {minutes} мин
                  </button>
                ))}
              </div>
              <p className="field-hint" style={{ marginTop: 8 }}>15 минут — минимальный режим; 30–60 — основной старт; 90 — только если есть устойчивое время и восстановление. Пропуски не нужно компенсировать удвоением.</p>
            </div>
            <Field label="Ограничения и важные обстоятельства" hint="Сон, здоровье, работа, семья, доступ к оборудованию. Не вносите номера документов и медицинские детали, если они вам не нужны в приложении.">
              <textarea className="textarea" value={constraintsText} onChange={(event) => setConstraintsText(event.target.value)} maxLength={3000} placeholder="Например: болею по утрам, двух сменной график, нет доступа к бассейну." />
            </Field>
            <Field label="Что уже помогает и есть в доступе" hint="Люди, время, среда, оборудование, поддержка.">
              <textarea className="textarea" value={opportunitiesText} onChange={(event) => setOpportunitiesText(event.target.value)} maxLength={3000} placeholder="Например: утром спокойно, есть парк, друг может давать обратную связь." />
            </Field>
            <div className="between" style={{ alignItems: 'flex-start', gap: 14 }}>
              <p className="field-hint">Эти поля необязательны. Можно заполнить позже или пропустить — на бюджет и программу они не влияют.</p>
              <button type="button" className="link-button small" onClick={() => { setConstraintsText(''); setOpportunitiesText(''); setError(null); setStep(1); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Пропустить необязательные поля</button>
            </div>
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
              <p className="field-hint" style={{ marginTop: 8 }}>Приоритеты получают дополнительные задания в недельном плане. Все семь направлений остаются в недельном цикле по одному разу.</p>
            </div>
            <div className="callout callout-info">
              <strong>Как это работает.</strong> Персональная программа соберётся из каталога исследований с учётом бюджета и приоритетов. Дозы и подбор — экспериментальная гипотеза D, не персональное медицинское назначение.
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="form-stack">
            <div className="callout callout-info">
              <strong>Это ваш собственная оценка, а не тест способностей.</strong> Шкала 0–10 невалидирована и не является диагнозом. Позже её можно повторить, чтобы увидеть динамику.
            </div>
            {directions.map((direction) => (
              <div key={direction.id} style={{ '--direction-color': direction.color } as React.CSSProperties}>
                <div className="between" style={{ alignItems: 'center', gap: 14 }}>
                  <div className="cluster">
                    <span className="direction-icon"><DirectionIcon name={direction.icon} size={17} /></span>
                    <div>
                      <strong>{direction.name}</strong>
                      <div className="muted small">{direction.description}</div>
                    </div>
                  </div>
                  <div className="range-row" style={{ flex: '0 0 auto' }}>
                    <span className="range-value">{selfRatings[direction.id] ?? 5}</span>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={1}
                      className="range"
                      style={{ width: 150 }}
                      aria-label={`Самооценка: ${direction.name}`}
                      value={selfRatings[direction.id] ?? 5}
                      onChange={(event) => setSelfRatings((current) => ({ ...current, [direction.id]: Number(event.target.value) }))}
                    />
                  </div>
                </div>
              </div>
            ))}
            <Field label="Интересы и темы" hint="Через запятую. Например: математика, язык, ремёсла, музыка, проекты.">
              <input className="input" value={interests} onChange={(event) => setInterests(event.target.value)} placeholder="математика, логика, письмо" maxLength={600} />
            </Field>
            <div className="between" style={{ alignItems: 'flex-start', gap: 14 }}>
              <p className="field-hint">Если не хотите оценивать себя сейчас, оставьте значения 5 — это нейтральная отметка, а не вывод о ваших способностях.</p>
              <button type="button" className="link-button small" onClick={() => { setSelfRatings(Object.fromEntries(directions.map((direction) => [direction.id, 5]))); setError(null); setStep(3); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Оставить 5 и продолжить</button>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="form-stack">
            <div className="callout">
              <strong>Что произойдёт после нажатия «Создать программу».</strong>
              <ul className="bulleted" style={{ marginTop: 8 }}>
                <li>Будут сохранены цели, приоритеты, самооценка и ограничения.</li>
                <li>Система создаст 90-дневную программу и задания на ближайшие 14 дней.</li>
                <li>Психология и нравственность останутся короткими ежедневными практиками, а не терапией или оценкой личности.</li>
              </ul>
            </div>
            <Toggle
              checked={aiProcessingAllowed}
              onChange={setAiProcessingAllowed}
              label="Разрешить AI-обработку моих обезличенных фрагментов"
              hint="Необязательно. Без согласия AI-помощник недоступен; остальные функции работают. Согласие можно изменить в настройках."
            />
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
            <Button variant="primary" onClick={() => void submit()} disabled={pending}>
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
