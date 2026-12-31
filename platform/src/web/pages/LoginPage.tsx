import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ExternalLink, LockKeyhole, Send, ShieldCheck } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { initTelegramWebApp, getTelegramInitData } from '../lib/telegram';
import { useToast } from '../lib/toast';
import { Button, Card, ErrorState, Field, Logo, Spinner } from '../components/ui';
import type { AppConfigResponse } from '../lib/types';

export function LoginPage() {
  const navigate = useNavigate();
  const { me, loginDev, loginTelegram } = useAuth();
  const { notify } = useToast();
  const configQuery = useQuery<AppConfigResponse>({ queryKey: ['config'], queryFn: () => api<AppConfigResponse>('/api/config') });
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [pending, setPending] = useState<'telegram' | 'dev' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [telegramReady, setTelegramReady] = useState(false);

  useEffect(() => {
    initTelegramWebApp();
    const timer = window.setTimeout(() => setTelegramReady(Boolean(getTelegramInitData())), 200);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (me) navigate('/app', { replace: true });
  }, [me, navigate]);

  const config = configQuery.data;

  async function handleTelegram() {
    if (!acceptPrivacy) {
      setError('Поставьте галочку согласия на обработку данных.');
      return;
    }
    setError(null);
    setPending('telegram');
    try {
      const result = await loginTelegram(acceptPrivacy);
      navigate(result.onboardingRequired ? '/onboarding' : '/app', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(null);
    }
  }

  async function handleDev() {
    if (!acceptPrivacy) {
      setError('Поставьте галочку согласия на обработку данных.');
      return;
    }
    setError(null);
    setPending('dev');
    try {
      const result = await loginDev(displayName.trim() || 'Локальный пользователь', acceptPrivacy);
      notify('Локальный профиль создан', 'success');
      navigate(result.onboardingRequired ? '/onboarding' : '/app', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="auth-layout">
      <div className="auth-intro">
        <Link to="/" className="btn btn-ghost btn-sm" style={{ marginBottom: 26 }}><ArrowLeft size={15} /> На стартовую</Link>
        <Logo />
        <h1>Вход и регистрация</h1>
        <p>
          В HUMAN DEVELOPMENT 2.0 один аккаунт объединяет семь направлений, персональную программу, задания, измерения и историю. Вход через Telegram Mini App создаёт или открывает ваш профиль.
        </p>
        <div className="cluster" style={{ marginTop: 24 }}>
          <span className="badge badge-primary"><ShieldCheck size={13} /> согласие до создания профиля</span>
          <span className="badge badge-neutral"><LockKeyhole size={13} /> данные изолированы</span>
        </div>
        <div className="callout callout-warn" style={{ marginTop: 24 }}>
          <strong>Это не медицинский сервис.</strong> Платформа не ставит диагнозы, не заменяет лечение и не обещает конкретный результат от практик. Вы можете прекратить использование и удалить данные в любой момент.
        </div>
      </div>

      <Card className="auth-card">
        <h2>Начать работу</h2>
        <p className="muted">Выберите доступный способ. В production должен быть доступен только вход через Telegram.</p>

        {configQuery.isLoading ? (
          <div className="state"><Spinner /> <span>Проверяем конфигурацию…</span></div>
        ) : null}
        {configQuery.isError ? (
          <ErrorState message={errorMessage(configQuery.error)} onRetry={() => void configQuery.refetch()} />
        ) : null}

        {config ? (
          <div className="stack-sm">
            {config.telegram.authConfigured ? (
              <>
                <Button variant="primary" size="lg" className="btn-block" onClick={() => void handleTelegram()} disabled={pending !== null || !telegramReady}>
                  {pending === 'telegram' ? <Spinner /> : <Send size={17} />}
                  Войти через Telegram
                </Button>
                {!telegramReady ? (
                  <p className="field-hint">
                    Приложение открыто не из Telegram? {config.telegram.botUsername ? (
                      <a href={`https://t.me/${config.telegram.botUsername}?startapp=open`} target="_blank" rel="noopener noreferrer">Откройте бота @{config.telegram.botUsername} <ExternalLink size={12} /></a>
                    ) : 'Откройте его по ссылке из Telegram-бота.'}
                  </p>
                ) : null}
              </>
            ) : (
              <div className="callout callout-info">
                <strong>Telegram-вход пока не настроен.</strong> Для реального входа нужны токен бота, username и HTTPS-адрес приложения. В этой сборке доступен только локальный вход, если он разрешён.
              </div>
            )}

            <label className="checkbox-row" style={{ marginTop: 8 }}>
              <input type="checkbox" checked={acceptPrivacy} onChange={(event) => setAcceptPrivacy(event.target.checked)} />
              <span>
                Я принимаю условия обработки данных и согласен(на) на создание профиля. Ознакомлен(а) с <Link to="/privacy">краткой политикой данных</Link>. Согласие можно отозвать через удаление аккаунта.
              </span>
            </label>

            {config.devAuthEnabled ? (
              <>
                <div className="auth-divider">локальная проверка</div>
                <Field label="Как вас называть в локальном профиле" hint="Этот вход предназначен для разработки и проверки. Он отключается в production.">
                  <input className="input" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Например, Лев" maxLength={80} autoComplete="nickname" />
                </Field>
                <Button className="btn-block" onClick={() => void handleDev()} disabled={pending !== null}>
                  {pending === 'dev' ? <Spinner /> : null}
                  Войти как локальный пользователь
                </Button>
              </>
            ) : null}
            {error ? <p className="error-text" role="alert">{error}</p> : null}
          </div>
        ) : null}

        {me ? <p className="field-hint" style={{ marginTop: 14 }}>Вы уже вошли. <Link to="/app">Перейти в приложение <ArrowRight size={12} /></Link></p> : null}
        <p className="field-hint" style={{ marginTop: 16 }}>
          Нажимая кнопку входа, вы подтверждаете добровольность участия. Данные можно экспортировать или удалить в настройках. <Link to="/privacy">Подробнее</Link>.
        </p>
      </Card>
    </div>
  );
}
