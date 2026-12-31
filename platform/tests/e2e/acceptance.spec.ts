import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHmac } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { completeOnboarding, loginDev } from './helpers';
import { AI_CONSENT_VERSION } from '../../src/shared/legal';

test.describe.configure({ timeout: 600_000 });

const SCREENSHOT_DIR = resolve('docs', 'screenshots', 'h2-ux-04');
const A11Y_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const E2E_TELEGRAM_BOT_TOKEN = 'e2e-telegram-bot-token';

const mandatoryScreens = [
  { name: 'landing', label: 'Старт' },
  { name: 'login', label: 'Регистрация' },
  { name: 'onboarding', label: 'Первичное обследование' },
  { name: 'dashboard', label: 'Главная' },
  { name: 'directions', label: 'Направления' },
  { name: 'exercises', label: 'Каталог упражнений' },
  { name: 'exercise', label: 'Карточка упражнения' },
  { name: 'task', label: 'Карточка задания' },
  { name: 'challenges', label: 'Испытания' },
  { name: 'calendar', label: 'Календарь' },
  { name: 'history', label: 'История' },
  { name: 'analytics', label: 'Аналитика' },
  { name: 'goals', label: 'Цели' },
  { name: 'program', label: 'Персональная программа' },
  { name: 'ai', label: 'AI-помощник' },
  { name: 'profile', label: 'Профиль' },
  { name: 'settings', label: 'Настройки' },
] as const;

const appPath: Record<string, string> = {
  dashboard: '/app',
  directions: '/app/directions',
  exercises: '/app/exercises',
  exercise: '/app/exercises/INT-001',
  task: '/app/tasks/__TASK__',
  challenges: '/app/challenges',
  calendar: '/app/calendar',
  history: '/app/history',
  analytics: '/app/analytics',
  goals: '/app/goals',
  program: '/app/program',
  ai: '/app/ai',
  profile: '/app/profile',
  settings: '/app/settings',
};

async function inspectScreen(
  page: Page,
  width: number,
  name: string,
  options: { screenshot?: string } = {},
): Promise<void> {
  await page.waitForTimeout(250);
  const layout = await page.evaluate(() => {
    const viewport = window.innerWidth;
    const offenders = Array.from(document.querySelectorAll('*')).map((element) => {
      const rect = element.getBoundingClientRect();
      return {
        tag: element.tagName,
        cls: (element.getAttribute('class') ?? '').slice(0, 80),
        right: Math.round(rect.right),
        left: Math.round(rect.left),
      };
    }).filter((item) => item.right > viewport + 1 || item.left < -1).sort((a, b) => b.right - a.right).slice(0, 6);
    const controls = Array.from(document.querySelectorAll(
      'button, a.btn, a.chip, a.link-button, .icon-btn, .avatar.link-reset, .topbar-mobile-brand, .sidebar > a.link-reset, .nav-item, .mobile-nav-item, label.checkbox-row, label.check-item, label.toggle, select, summary, [role="button"], .input, textarea, input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"])',
    )).filter((element) => {
      const elementHtml = element as HTMLElement;
      return elementHtml.offsetParent !== null;
    }).map((element) => {
      const rect = element.getBoundingClientRect();
      return {
        tag: element.tagName,
        text: ((element as HTMLElement).innerText || element.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 60),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
      };
    }).filter((item) => item.w < 44 || item.h < 44);
    return {
      viewport,
      scrollWidth: document.documentElement.scrollWidth,
      h1: document.querySelector('h1')?.textContent?.trim().slice(0, 100),
      offenders,
      controls,
    };
  });
  expect(layout.h1, `${name} at ${width}px should render a heading`).toBeTruthy();
  expect(
    layout.scrollWidth,
    `${name} at ${width}px horizontal overflow ${layout.scrollWidth}px vs ${layout.viewport}px; offenders: ${JSON.stringify(layout.offenders)}`,
  ).toBeLessThanOrEqual(width + 1);
  expect(layout.controls, `${name} at ${width}px has targets below 44px: ${JSON.stringify(layout.controls)}`).toEqual([]);

  const axe = await new AxeBuilder({ page }).withTags(A11Y_TAGS).analyze();
  const violations = axe.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.slice(0, 3).map((node) => ({ target: node.target, summary: node.failureSummary?.slice(0, 180) })),
  }));
  expect(violations, `${name} at ${width}px has axe violations`).toEqual([]);

  if (options.screenshot) {
    await page.screenshot({ path: resolve(SCREENSHOT_DIR, options.screenshot), fullPage: true });
  }
}

async function apiFromPage<T = any>(page: Page, path: string, method = 'GET', body?: unknown): Promise<T> {
  return page.evaluate(async ({ path, method, body }) => {
    const token = window.localStorage.getItem('hd2_token');
    const response = await fetch(path, {
      method,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(`${method} ${path} -> ${response.status}: ${JSON.stringify(payload)}`);
    return payload;
  }, { path, method, body });
}

function telegramInitData(user: { id: number; first_name: string; username?: string }): string {
  const params = new URLSearchParams();
  params.set('auth_date', String(Math.floor(Date.now() / 1000)));
  params.set('query_id', 'AAHdF6IQAAAAAN0XohDhrOrc');
  params.set('user', JSON.stringify(user));
  const pairs = [...params.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const secretKey = createHmac('sha256', 'WebAppData').update(E2E_TELEGRAM_BOT_TOKEN).digest();
  const hash = createHmac('sha256', secretKey).update(pairs.map(([key, value]) => `${key}=${value}`).join('\n')).digest('hex');
  params.set('hash', hash);
  return params.toString();
}

async function seedRealisticData(page: Page): Promise<string> {
  const taskResponse = await apiFromPage<{ tasks: any[] }>(page, '/api/tasks');
  const taskId = taskResponse.tasks?.[0]?.id as string | undefined;
  if (!taskId) throw new Error('No scheduled task id');
  const today = await page.evaluate(() => new Intl.DateTimeFormat('en-CA').format(new Date()));
  await apiFromPage(page, '/api/measurements', 'POST', {
    metricId: 'P-SLEEP-HOURS',
    value: 7.2,
    measuredAt: today,
    note: 'E2E замер для проверки аналитики',
  });
  await apiFromPage(page, '/api/goals', 'POST', {
    directionId: 'intellectual',
    title: 'E2E цель для проверки экранов',
    description: 'Проверка отображения цели на всех ширинах.',
  });
  await apiFromPage(page, `/api/tasks/instances/${taskId}/complete`, 'POST', {
    status: 'completed',
    note: 'E2E выполнение для проверки аналитики',
    completedMinutes: 10,
  });
  return taskId;
}

async function inspectAppScreens(
  page: Page,
  width: number,
  taskId: string,
  options: { screenshots?: boolean } = {},
): Promise<void> {
  for (const screen of mandatoryScreens.slice(3)) {
    await test.step(`${screen.label} @ ${width}px`, async () => {
      const path = appPath[screen.name].replace('__TASK__', taskId);
      await page.goto(path, { waitUntil: 'networkidle' });
      await page.locator('h1').first().waitFor({ timeout: 20_000 });
      const screenshot = options.screenshots ? `${String(mandatoryScreens.findIndex((item) => item.name === screen.name) + 1).padStart(2, '0')}-${screen.name}-390.png` : undefined;
      await inspectScreen(page, width, screen.name, { screenshot });
    });
  }
}

async function completeOnboardingWithStateMatrix(page: Page, width: number, budget: number, goal: string): Promise<void> {
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole('button', { name: 'Далее' }).click();
  await expect(page.getByRole('alert')).toContainText('ограничений');
  await inspectScreen(page, width, 'onboarding-step0-required-error');
  await page.getByRole('button', { name: `${budget} мин`, exact: true }).click();
  await page.getByRole('checkbox', { name: /Нет известных ограничений для обычных практик/ }).check();
  await page.locator('textarea').nth(0).fill('Заполненное состояние: ограничений нет, есть поддержка.');
  await page.locator('textarea').nth(1).fill('Доступны прогулки и спокойное время вечером.');
  await inspectScreen(page, width, 'onboarding-step0-filled');
  await page.getByRole('button', { name: 'Далее' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Куда вы хотите двигаться');
  await page.getByRole('button', { name: 'Далее' }).click();
  await expect(page.getByRole('alert')).toContainText('главную цель');
  await inspectScreen(page, width, 'onboarding-step1-required-error');
  await page.locator('textarea').first().fill(goal);
  await page.getByRole('button', { name: /Интеллектуальное/ }).click();
  await page.getByRole('button', { name: /Физическое/ }).click();
  await inspectScreen(page, width, 'onboarding-step1-filled');
  await page.getByRole('button', { name: 'Далее' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Где вы сейчас');
  await page.getByRole('button', { name: 'Оценить' }).first().click();
  await page.getByRole('slider', { name: /Самооценка: Физическое/ }).fill('7');
  await inspectScreen(page, width, 'onboarding-step2-mixed');
  await page.getByRole('button', { name: 'Далее' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Что вы разрешаете');
  await expect(page.getByText('Предварительный план на первую неделю')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Создать программу' })).toBeEnabled();
  await inspectScreen(page, width, 'onboarding-step3-preview');
  await expect(page.getByRole('checkbox', { name: /AI-согласие недоступно: провайдер не настроен/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Создать программу' }).click();
  await page.waitForURL('**/app', { timeout: 30_000 });
  await expect(page.getByText('План на сегодня')).toBeVisible();
}

test.beforeAll(async () => {
  await mkdir(SCREENSHOT_DIR, { recursive: true });
});

test('все 17 экранов проверены на 360, 390, 768 и 1440 px; светлая тема, axe и целевые области', async ({ browser }) => {
  for (const width of [360, 390, 768, 1440]) {
    const context = await browser.newContext({ baseURL: 'http://127.0.0.1:4173', viewport: { width, height: width < 700 ? 844 : 1000 } });
    const page = await context.newPage();
    const runtimeErrors: string[] = [];
    page.on('pageerror', (error) => runtimeErrors.push(`PAGEERROR ${error.message}`));
    page.on('console', (message) => { if (message.type() === 'error') runtimeErrors.push(message.text()); });

    await page.goto('/', { waitUntil: 'networkidle' });
    await inspectScreen(page, width, 'landing', {
      screenshot: width === 390 ? '01-landing-390.png' : undefined,
    });
    await page.goto('/login', { waitUntil: 'networkidle' });
    await inspectScreen(page, width, 'login', {
      screenshot: width === 390 ? '02-login-390.png' : undefined,
    });

    await loginDev(page, `UX light ${width}`);
    await page.waitForURL('**/onboarding');
    await inspectScreen(page, width, 'onboarding', {
      screenshot: width === 390 ? '03-onboarding-390.png' : undefined,
    });
    await completeOnboardingWithStateMatrix(
      page,
      width,
      width === 360 ? 15 : 30,
      `UX ${width}: устойчивый реалистичный прогресс без перегрузки`,
    );
    const taskId = await seedRealisticData(page);
    await inspectAppScreens(page, width, taskId, { screenshots: width === 390 });
    expect(runtimeErrors, `Console/page errors at ${width}px`).toEqual([]);
    await context.close();
  }
});

test('все 17 экранов проверены на мобильной ширине 390 px в тёмной теме', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:4173', viewport: { width: 390, height: 844 } });
  await context.addInitScript(() => {
    try {
      window.localStorage.setItem('hd2_theme', 'dark');
    } catch {
      // ignore restricted storage
    }
  });
  const page = await context.newPage();
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await inspectScreen(page, 390, 'landing');
  await page.goto('/login', { waitUntil: 'networkidle' });
  await inspectScreen(page, 390, 'login');
  await loginDev(page, 'UX dark 390');
  await page.waitForURL('**/onboarding');
  await apiFromPage(page, '/api/me', 'PATCH', { theme: 'dark' });
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await inspectScreen(page, 390, 'onboarding');
  await completeOnboarding(page, { budget: 30, goal: 'UX Dark: устойчивый реалистичный прогресс' });
  const taskId = await seedRealisticData(page);
  await inspectAppScreens(page, 390, taskId);
  await context.close();
});

test('предпросмотр не назначает ограниченное направление и позволяет исключить отдельную практику', async ({ page }) => {
  await loginDev(page, 'UX Preview');
  await page.getByRole('checkbox', { name: /Не уверен\(а\), можно ли мне физическую нагрузку/ }).check();
  await page.getByRole('button', { name: 'Далее' }).click();
  await page.locator('textarea').first().fill('UX Preview: проверить безопасный предварительный план');
  await page.getByRole('button', { name: /Интеллектуальное/ }).click();
  await page.getByRole('button', { name: 'Далее' }).click();
  await page.getByRole('button', { name: 'Пропустить самооценку' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Что вы разрешаете');
  await expect(page.getByText('Автоматическое назначение ограничено.')).toBeVisible();
  await expect(page.getByText(/Физическое: Практики с физической нагрузкой не назначены автоматически/)).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /AI-согласие недоступно: провайдер не настроен/ })).toBeDisabled();
  const remove = page.locator('button[aria-label^="Убрать «"]').first();
  await remove.waitFor({ timeout: 15_000 });
  await remove.click();
  await expect(page.getByText(/Исключено вами: 1/)).toBeVisible();
  await page.getByRole('button', { name: 'Создать программу' }).click();
  await page.waitForURL('**/app');
  await page.goto('/app/program', { waitUntil: 'networkidle' });
  await expect(page.getByText('Автоматическое назначение ограничено вашими ответами.')).toBeVisible();
  await expect(page.getByText(/Вы исключили практик: 1/)).toBeVisible();
});

test('изменение ограничений после регистрации требует подтверждения, создаёт новую версию и показывает недельный диапазон', async ({ page }) => {
  await loginDev(page, 'UX Replan');
  await completeOnboarding(page, { budget: 30, goal: 'UX Replan: изменить ограничения безопасно' });
  await page.goto('/app/settings', { waitUntil: 'networkidle' });
  const before = await apiFromPage<any>(page, '/api/program');
  expect(before.program.version).toBe(1);
  await page.getByRole('checkbox', { name: /Сейчас тяжёлое психическое состояние или кризис/ }).check();
  const trigger = page.getByRole('button', { name: 'Пересмотреть будущую программу' });
  await expect(trigger).toBeEnabled();
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Пересчитать будущую программу?' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('С сегодняшнего дня будут приостановлены');
  await expect(dialog).toContainText('История, уже выполненные задания и результаты сохраняются');
  await expect(dialog).toContainText('Бюджет действующей версии — 30 минут; последней запланированной — 30 минут; после пересмотра — 30 минут');
  await page.getByRole('button', { name: 'Подтвердить и пересобрать' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Ограничения сохранены' })).toBeVisible();
  const after = await apiFromPage<any>(page, '/api/program');
  expect(after.program.version).toBe(1);
  expect(after.pendingVersion?.version).toBe(2);
  const tomorrow = new Date(`${after.program.today}T00:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const tomorrowIso = tomorrow.toISOString().slice(0, 10);
  expect(after.pendingVersion?.effectiveFrom).toBe(tomorrowIso);
  expect(after.limitations).toContain('mental_crisis');
  expect(after.blockedDirections.some((item: any) => item.directionId === 'psychological')).toBe(true);
  const pendingPlan = await apiFromPage<any>(page, `/api/program?date=${tomorrowIso}`);
  expect(pendingPlan.program.version).toBe(2);
  expect(pendingPlan.blockedDirections.some((item: any) => item.directionId === 'psychological')).toBe(true);
  await expect(page.getByRole('checkbox', { name: /Сейчас тяжёлое психическое состояние или кризис/ })).toBeChecked();

  const start = new Date(`${after.program.startDate}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() + (after.currentWeekIndex ?? 0) * 7);
  const startIso = start.toISOString().slice(0, 10);
  start.setUTCDate(start.getUTCDate() + 6);
  const endIso = start.toISOString().slice(0, 10);
  const expectedWeek = await page.evaluate(({ startIso, endIso }) => {
    const fmt = (value: string) => new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(new Date(`${value}T12:00:00Z`));
    return `${fmt(startIso)} — ${fmt(endIso)}`;
  }, { startIso, endIso });
  await page.goto('/app/program', { waitUntil: 'networkidle' });
  await expect(page.getByText(/Изменения вступают в силу/)).toBeVisible();
  await expect(page.getByText(/Сегодняшние задания относятся к действующей версии 1/)).toBeVisible();
  await expect(page.getByText('Автоматическое назначение ограничено вашими ответами.')).toBeVisible();
  await expect(page.getByText('Учтённые ограничения.')).toBeVisible();
  await expect(page.getByText(`${expectedWeek} · семь последовательных дней программы.`)).toBeVisible();
});

test('модальное окно удерживает и восстанавливает фокус, фон недоступен; ссылка на политику исправлена', async ({ page }) => {
  await loginDev(page, 'UX Modal');
  await completeOnboarding(page, { budget: 30, goal: 'UX Modal: проверить доступность диалога и политику' });
  await page.goto('/app/analytics', { waitUntil: 'networkidle' });
  const trigger = page.getByRole('button', { name: 'Добавить замер' });
  await trigger.focus();
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Новый замер' });
  await expect(dialog).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true);
  await expect(page.locator('#root')).toHaveAttribute('inert', '');
  await expect(page.locator('#root')).toHaveAttribute('aria-hidden', 'true');
  for (let index = 0; index < 12; index += 1) {
    await page.keyboard.press(index % 2 === 0 ? 'Tab' : 'Shift+Tab');
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.locator('#root')).not.toHaveAttribute('inert');
  await expect(page.locator('#root')).not.toHaveAttribute('aria-hidden', 'true');

  await page.goto('/app/settings', { waitUntil: 'networkidle' });
  const dataList = page.getByText('Полный перечень передаваемых данных.');
  const aiConsentToggle = page.getByRole('checkbox', { name: /Разрешить передачу перечисленных данных AI-провайдеру/ });
  await expect(dataList).toBeVisible();
  await expect(aiConsentToggle).toBeDisabled();
  const listBox = await dataList.boundingBox();
  const toggleBox = await aiConsentToggle.boundingBox();
  expect(listBox && toggleBox).toBeTruthy();
  expect(listBox!.y).toBeLessThan(toggleBox!.y);
  await page.getByRole('link', { name: 'Политика данных' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Как обрабатываются данные');
});

test('черновик AI-согласия не переносится на другого получателя', async ({ page }) => {
  test.setTimeout(180_000);
  const baseStatus = {
    provider: 'openai',
    configured: true,
    model: 'model-a',
    error: null,
    hasConsent: false,
    kindOptions: ['chat', 'progress_analysis', 'exercise_explanation', 'program_advice', 'report'],
    connection: { state: 'unverified', checkedAt: null, error: null, apiReachable: null, modelVerified: null },
    processingLocation: 'external',
    endpointHost: 'a.example.test',
    recipientKey: 'recipient-a',
    dataCategories: ['Профиль и цели', 'Измерения'],
  };
  const statusB = {
    ...baseStatus,
    model: 'model-b',
    endpointHost: 'b.example.test',
    recipientKey: 'recipient-b',
  };
  let currentStatus = baseStatus;
  await page.route('**/api/ai/status', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(currentStatus),
  }));
  await loginDev(page, 'AI Draft Recipient');
  await page.getByRole('button', { name: '30 мин', exact: true }).click();
  await page.getByRole('checkbox', { name: /Нет известных ограничений для обычных практик/ }).check();
  await page.getByRole('button', { name: 'Далее' }).click();
  await page.getByRole('button', { name: /Интеллектуальное/ }).click();
  await page.locator('textarea').first().fill('Проверить смену AI-получателя');
  await page.getByRole('button', { name: 'Далее' }).click();
  await page.getByRole('button', { name: 'Далее' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Что вы разрешаете');
  const consentLabel = page.locator('label.toggle').filter({ hasText: 'Разрешить передачу перечисленных данных' });
  const consent = consentLabel.getByRole('checkbox');
  await expect(consent).toBeEnabled();
  await expect(page.getByText(/Адрес получателя: a\.example\.test/)).toBeVisible();
  await consentLabel.click();
  await expect(consent).toBeChecked();
  const draftKey = await page.evaluate(() => Object.keys(window.localStorage).find((key) => key.startsWith('hd2_onboarding_draft:')) ?? null);
  expect(draftKey).toBeTruthy();
  const readDraft = async () => JSON.parse(
    (await page.evaluate((key) => window.localStorage.getItem(key), draftKey)) ?? '{}',
  ) as Record<string, unknown>;
  await expect.poll(async () => (await readDraft()).aiConsentRecipient).toBe('recipient-a');

  currentStatus = statusB;
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Что вы разрешаете');
  await expect(page.getByText(/Получатель AI-данных изменился/)).toBeVisible();
  await expect(consent).not.toBeChecked();
  await expect.poll(async () => (await readDraft()).aiProcessingAllowed).toBe(false);
  await expect(page.getByText(/Адрес получателя: b\.example\.test/)).toBeVisible();

  await consentLabel.click();
  await expect(consent).toBeChecked();
  await expect.poll(async () => (await readDraft()).aiConsentRecipient).toBe('recipient-b');
  await expect.poll(async () => (await readDraft()).aiProcessingAllowed).toBe(true);
});

test('незавершённое обследование восстанавливает шаг и значения после перезагрузки, затем удаляет черновик', async ({ page }) => {
  await loginDev(page, 'UX Draft');
  await page.getByRole('checkbox', { name: /Нет известных ограничений для обычных практик/ }).check();
  await page.getByRole('button', { name: 'Далее' }).click();
  await page.locator('textarea').first().fill('Черновик цели, который должен пережить перезагрузку');
  await page.getByRole('button', { name: /Интеллектуальное/ }).click();
  await page.getByRole('button', { name: 'Далее' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Где вы сейчас');
  await page.getByRole('button', { name: 'Оценить' }).first().click();
  await page.getByRole('slider', { name: /Самооценка: Физическое/ }).fill('7');
  const draftBefore = await page.evaluate(() => Object.keys(window.localStorage).filter((key) => key.startsWith('hd2_onboarding_draft:')));
  expect(draftBefore.length).toBe(1);

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Где вы сейчас');
  await expect(page.getByRole('slider', { name: /Самооценка: Физическое/ })).toHaveValue('7');
  await expect(page.getByText('Нет оценки').first()).toBeVisible();
  await page.getByRole('button', { name: 'Назад' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Куда вы хотите двигаться');
  await expect(page.locator('textarea').first()).toHaveValue('Черновик цели, который должен пережить перезагрузку');
  await page.getByRole('button', { name: 'Далее' }).click();
  await page.getByRole('button', { name: 'Пропустить самооценку' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Что вы разрешаете');
  await expect(page.getByRole('button', { name: 'Создать программу' })).toBeEnabled();
  await page.getByRole('button', { name: 'Создать программу' }).click();
  await page.waitForURL('**/app');
  expect(await page.evaluate(() => Object.keys(window.localStorage).filter((key) => key.startsWith('hd2_onboarding_draft:')))).toEqual([]);
});

test('незавершённый черновик можно удалить вручную, и он не восстанавливается после очистки', async ({ page }) => {
  await loginDev(page, 'UX Draft Delete');
  await page.getByRole('checkbox', { name: /Нет известных ограничений для обычных практик/ }).check();
  await page.getByRole('button', { name: 'Далее' }).click();
  await page.locator('textarea').first().fill('Черновик, который пользователь решил удалить');
  await page.getByRole('button', { name: /Интеллектуальное/ }).click();
  await page.getByRole('button', { name: 'Далее' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Где вы сейчас');
  const before = await page.evaluate(() => Object.keys(window.localStorage).filter((key) => key.startsWith('hd2_onboarding_draft:')));
  expect(before.length).toBe(1);
  await page.getByRole('button', { name: 'Удалить черновик' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Как устроен');
  await expect.poll(() => page.evaluate(() => Object.keys(window.localStorage).filter((key) => key.startsWith('hd2_onboarding_draft:')).length)).toBe(0);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Как устроен');
  await expect(page.locator('textarea').first()).toHaveValue('');
});

test('offline блокирует запись, различает сохранённые и неподтверждённые изменения и восстанавливается после reconnect', async ({ page }) => {
  await loginDev(page, 'UX Offline');
  await completeOnboarding(page, { budget: 30, goal: 'UX Offline: проверить статусы синхронизации' });
  await expect(page.getByText('План на сегодня')).toBeVisible();

  await page.route('**/api/notifications/read-all', (route) => route.abort('internetdisconnected'));
  await page.getByRole('button', { name: /Уведомления/ }).click();
  await page.getByRole('button', { name: 'Прочитать все' }).click();
  await expect(page.locator('.offline-banner')).toContainText('не отправлены');
  await expect(page.locator('.offline-banner')).toContainText('Не подтверждено сервером действий: 1');
  await expect(page.locator('#root')).not.toHaveAttribute('inert');

  await page.unroute('**/api/notifications/read-all');
  await page.route('**/api/dashboard', async (route) => {
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 2500));
    await route.continue();
  });
  await page.getByRole('button', { name: 'Проверить соединение' }).click();
  await expect(page.locator('.offline-banner')).toContainText('неподтверждённые изменения');
  await page.getByRole('button', { name: 'Проверить данные' }).click();
  await expect(page.getByRole('button', { name: 'Проверяем данные…' })).toBeVisible();
  await expect(page.locator('.offline-banner')).toContainText('неподтверждённые изменения');
  await expect(page.locator('.offline-banner')).toHaveCount(0, { timeout: 20_000 });
  await page.unroute('**/api/dashboard');
  await page.keyboard.press('Escape');

  await page.context().setOffline(true);
  await expect(page.locator('.offline-banner')).toContainText('заблокированы и не отправлены');
  let writeRequests = 0;
  page.on('request', (request) => { if (request.method() === 'POST') writeRequests += 1; });
  await page.getByRole('button', { name: /Уведомления/ }).click();
  await page.getByRole('button', { name: 'Прочитать все' }).click();
  await expect(page.getByText('Изменение не отправлено и не сохранено')).toBeVisible();
  expect(writeRequests).toBe(0);
  await page.context().setOffline(false);
  await expect(page.locator('.offline-banner')).toHaveCount(0, { timeout: 20_000 });
  await page.keyboard.press('Escape');

  await page.evaluate(() => {
    const originalFetch = window.fetch;
    (window as any).__hd2OriginalFetch = originalFetch;
    window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes('/api/notifications/read-all')) {
        return {
          ok: true,
          status: 200,
          text: async () => { throw new TypeError('response body connection interrupted'); },
        } as Response;
      }
      return originalFetch(input, init);
    }) as typeof window.fetch;
  });
  await page.getByRole('button', { name: /Уведомления/ }).click();
  await page.getByRole('button', { name: 'Прочитать все' }).click();
  await expect(page.locator('.offline-banner')).toContainText('Не подтверждено сервером действий: 1');
  await page.evaluate(() => {
    window.fetch = (window as any).__hd2OriginalFetch;
  });
  await page.getByRole('button', { name: 'Проверить соединение' }).click();
  await expect(page.locator('.offline-banner')).toContainText('неподтверждённые изменения');
  await page.getByRole('button', { name: 'Проверить данные' }).click();
  await expect(page.locator('.offline-banner')).toHaveCount(0, { timeout: 20_000 });
});

test('при 401 приватный кэш и токены очищаются; после входа B данные A не появляются', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:4173', viewport: { width: 390, height: 844 } });
  await context.route('https://telegram.org/js/telegram-web-app.js', (route) => route.abort());
  await context.addInitScript(() => {
    const key = 'hd2_fake_cloud_token';
    let cloudToken = window.localStorage.getItem(key);
    const finish = (callback?: (error: unknown) => void) => callback?.(null);
    (window as any).Telegram = {
      WebApp: {
        initData: 'query_id=fake&user=fake',
        version: '7.0',
        isVersionAtLeast: () => true,
        ready: () => undefined,
        expand: () => undefined,
        setHeaderColor: () => undefined,
        setBackgroundColor: () => undefined,
        CloudStorage: {
          getItem: (_name: string, callback: (error: unknown, value: string | null) => void) => window.setTimeout(() => callback(null, cloudToken), 0),
          setItem: (_name: string, value: string, callback?: (error: unknown) => void) => {
            cloudToken = value;
            window.localStorage.setItem(key, value);
            finish(callback);
          },
          removeItem: (_name: string, callback?: (error: unknown) => void) => {
            cloudToken = null;
            window.localStorage.removeItem(key);
            finish(callback);
          },
        },
      },
    };
  });
  const page = await context.newPage();
  await loginDev(page, 'Account A');
  const tokenA = await page.evaluate(() => window.localStorage.getItem('hd2_token'));
  await completeOnboarding(page, { budget: 30, goal: 'Цель аккаунта A' });
  await apiFromPage(page, '/api/goals', 'POST', {
    directionId: 'intellectual',
    title: 'Секретная цель A',
    description: 'Должна исчезнуть после смены аккаунта.',
  });
  await page.goto('/app/goals', { waitUntil: 'networkidle' });
  await expect(page.getByText('Секретная цель A')).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem('hd2_fake_cloud_token'))).toBe(tokenA);
  await page.evaluate(() => window.localStorage.setItem('hd2_onboarding_draft:stale-private-user', '{"primaryGoal":"private draft"}'));

  await page.evaluate(() => window.localStorage.setItem('hd2_token', 'invalid-token-for-401-test'));
  await page.goto('/app/goals', { waitUntil: 'networkidle' }).catch(() => undefined);
  await expect(page).toHaveURL(/\/login$/);
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('hd2_token'))).toBeNull();
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('hd2_fake_cloud_token'))).toBeNull();
  await expect.poll(() => page.evaluate(() => Object.keys(window.localStorage).filter((key) => key.startsWith('hd2_onboarding_draft:')).length)).toBe(0);

  const secondDevKey = `second-account-dev-key-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await page.evaluate((key) => window.localStorage.setItem('hd2_dev_key', key), secondDevKey);
  await loginDev(page, 'Account B');
  const tokenB = await page.evaluate(() => window.localStorage.getItem('hd2_token'));
  expect(tokenB).not.toBe(tokenA);
  await completeOnboarding(page, { budget: 30, goal: 'Цель аккаунта B' });
  await page.goto('/app/goals', { waitUntil: 'networkidle' });
  await expect(page.getByText('Цель аккаунта B')).toBeVisible();
  await expect(page.getByText('Секретная цель A')).toHaveCount(0);
  await context.close();
});

test('действующий токен A не принимается, если Telegram initData принадлежит пользователю B', async ({ browser, request }) => {
  const initDataA = telegramInitData({ id: 990001, first_name: 'Alice', username: 'alice_e2e' });
  const initDataB = telegramInitData({ id: 990002, first_name: 'Bob', username: 'bob_e2e' });
  const auth = await request.post('/api/auth/telegram', { data: { initData: initDataA, acceptPrivacy: true } });
  expect(auth.ok(), await auth.text()).toBeTruthy();
  const tokenA = (await auth.json()).token as string;

  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:4173', viewport: { width: 390, height: 844 } });
  await context.route('https://telegram.org/js/telegram-web-app.js', (route) => route.abort());
  await context.addInitScript((initData: string) => {
    (window as any).Telegram = {
      WebApp: {
        initData,
        version: '7.0',
        isVersionAtLeast: () => true,
        initDataUnsafe: { user: { id: 990002, first_name: 'Bob', username: 'bob_e2e' } },
        ready: () => undefined,
        expand: () => undefined,
        setHeaderColor: () => undefined,
        setBackgroundColor: () => undefined,
      },
    };
  }, initDataB);
  const page = await context.newPage();
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.evaluate((token) => window.localStorage.setItem('hd2_token', token), tokenA);
  await page.goto('/app', { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(/\/login$/, { timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('hd2_token'))).toBeNull();
  await context.close();
});

test('подтверждение пересмотра показывает бюджет будущей версии, совпадающий с результатом сервера', async ({ page }) => {
  test.setTimeout(180_000);
  await loginDev(page, 'UX Planned Budget');
  await completeOnboarding(page, { budget: 60, goal: 'UX Budget: сверить бюджет подтверждения с сервером' });
  await apiFromPage(page, '/api/me', 'PATCH', { dailyMinutes: 30 });
  await page.goto('/app/settings', { waitUntil: 'networkidle' });
  const before = await apiFromPage<any>(page, '/api/program');
  expect(before.budgetMinutes).toBe(60);
  expect(before.plannedBudgetMinutes).toBe(30);
  await expect(page.getByText(/Бюджет действующей версии: 60 минут; бюджет последней запланированной версии: 60 минут; после пересмотра: 30 минут; лимит профиля: 30 минут/)).toBeVisible();
  await page.getByRole('checkbox', { name: /Исключить публичные выступления и показ работ/ }).check();
  const dialog = page.getByRole('dialog', { name: 'Пересчитать будущую программу?' });
  await page.getByRole('button', { name: 'Пересмотреть будущую программу' }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Бюджет действующей версии — 60 минут; последней запланированной — 60 минут; после пересмотра — 30 минут');
  await page.getByRole('button', { name: 'Подтвердить и пересобрать' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Ограничения сохранены' })).toBeVisible();
  const after = await apiFromPage<any>(page, '/api/program');
  expect(after.program.version).toBe(1);
  expect(after.budgetMinutes).toBe(60);
  expect(after.plannedBudgetMinutes).toBe(30);
  expect(after.pendingVersion?.version).toBe(2);
  expect(after.pendingVersion?.budgetMinutes).toBe(30);
  await expect(page.getByText(/Бюджет действующей версии: 60 минут; бюджет последней запланированной версии: 30 минут; после пересмотра: 30 минут/)).toBeVisible();
  const tomorrow = new Date(`${after.program.today}T00:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const future = await apiFromPage<any>(page, `/api/program?date=${tomorrow.toISOString().slice(0, 10)}`);
  expect(future.program.version).toBe(2);
  expect(future.budgetMinutes).toBe(30);
});

test('офлайн-выход очищает локальную сессию и не сообщает об успешном серверном отзыве', async ({ page, request }) => {
  test.setTimeout(120_000);
  await loginDev(page, 'UX Offline Logout');
  await completeOnboarding(page, { budget: 30, goal: 'UX Logout: проверить офлайн-выход' });
  await page.goto('/app/settings', { waitUntil: 'networkidle' });
  const oldToken = await page.evaluate(() => window.localStorage.getItem('hd2_token'));
  expect(oldToken).toBeTruthy();
  let logoutRequests = 0;
  await page.route('**/api/auth/logout', (route) => {
    logoutRequests += 1;
    return route.abort();
  });
  await page.getByRole('button', { name: 'Выйти', exact: true }).click();
  await page.waitForURL((url) => url.pathname === '/', { timeout: 15_000 });
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('hd2_token'))).toBeNull();
  expect(logoutRequests).toBe(1);
  await expect(page.getByText(/Выход выполнен только на этом устройстве/)).toBeVisible();
  const stillActive = await request.get('/api/me', { headers: { authorization: `Bearer ${oldToken}` } });
  expect(stillActive.status()).toBe(200);
});

test('включение AI-согласия в настройках и AI-помощнике передаёт получателя и версию условий', async ({ page }) => {
  test.setTimeout(180_000);
  await loginDev(page, 'UX AI Recipient Client');
  await completeOnboarding(page, { budget: 30, goal: 'UX AI: проверить payload согласия' });
  const captured: Array<Record<string, unknown>> = [];
  const status = {
    provider: 'openai',
    configured: true,
    model: 'model-x',
    error: null,
    hasConsent: false,
    kindOptions: ['chat', 'progress_analysis', 'exercise_explanation', 'program_advice', 'report'],
    connection: { state: 'unverified', checkedAt: null, error: null, apiReachable: null, modelVerified: null },
    processingLocation: 'external',
    endpointHost: 'ai.example.test',
    recipientKey: 'recipient-x',
    dataCategories: ['Профиль и цели', 'Измерения'],
  };
  await page.route('**/api/ai/status', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(status),
  }));
  await page.route('**/api/me/ai-consent', (route) => {
    const body = (route.request().postDataJSON() ?? {}) as Record<string, unknown>;
    captured.push(body);
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ aiProcessingAllowed: Boolean(body.allowed) }),
    });
  });

  await page.goto('/app/ai', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Разрешить AI-обработку' }).click();
  await expect.poll(() => captured.length).toBe(1);
  expect(captured[0]).toMatchObject({ allowed: true, recipient: 'recipient-x', consentVersion: AI_CONSENT_VERSION });

  await page.goto('/app/settings', { waitUntil: 'networkidle' });
  const toggleLabel = page.locator('label.toggle').filter({ hasText: 'Разрешить передачу перечисленных данных' });
  await expect(toggleLabel).toBeVisible();
  await toggleLabel.click();
  await expect.poll(() => captured.length).toBe(2);
  expect(captured[1]).toMatchObject({ allowed: true, recipient: 'recipient-x', consentVersion: AI_CONSENT_VERSION });
});

test('выход отзывает серверную сессию; ошибка очистки CloudStorage не восстанавливает старый доступ', async ({ browser, request }) => {
  test.setTimeout(240_000);
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:4173', viewport: { width: 390, height: 844 } });
  await context.route('https://telegram.org/js/telegram-web-app.js', (route) => route.abort());
  await context.addInitScript(() => {
    const key = 'hd2_fake_cloud_token';
    let cloudToken = window.localStorage.getItem(key);
    const finish = (callback?: (error: unknown) => void) => callback?.(null);
    (window as any).Telegram = {
      WebApp: {
        initData: 'query_id=fake&user=fake',
        version: '7.0',
        isVersionAtLeast: () => true,
        ready: () => undefined,
        expand: () => undefined,
        setHeaderColor: () => undefined,
        setBackgroundColor: () => undefined,
        CloudStorage: {
          getItem: (_name: string, callback: (error: unknown, value: string | null) => void) => window.setTimeout(() => callback(null, cloudToken), 0),
          setItem: (_name: string, value: string, callback?: (error: unknown) => void) => {
            cloudToken = value;
            window.localStorage.setItem(key, value);
            finish(callback);
          },
          removeItem: (_name: string, callback?: (error: unknown) => void) => {
            // Simulate a Telegram client whose CloudStorage refuses deletion:
            // the stale token stays there, but server-side revocation and the
            // cleanup marker must both prevent its restoration.
            callback?.(new Error('CloudStorage remove failed'));
          },
        },
      },
    };
  });
  const page = await context.newPage();
  await loginDev(page, 'Logout Session');
  const oldToken = await page.evaluate(() => window.localStorage.getItem('hd2_token'));
  expect(oldToken).toBeTruthy();
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('hd2_fake_cloud_token'))).toBe(oldToken);
  await completeOnboarding(page, { budget: 30, goal: 'Проверить отзыв сессии при выходе' });
  await page.goto('/app/settings', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Выйти', exact: true }).click();
  await page.waitForURL((url) => url.pathname === '/', { timeout: 15_000 });
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('hd2_token'))).toBeNull();
  expect(await page.evaluate(() => window.localStorage.getItem('hd2_fake_cloud_token'))).toBe(oldToken);
  expect(await page.evaluate(() => window.localStorage.getItem('hd2_cloud_cleanup_pending'))).toBe('1');
  const oldSession = await request.get('/api/me', { headers: { authorization: `Bearer ${oldToken}` } });
  expect(oldSession.status()).toBe(401);
  expect((await oldSession.json()).error.code).toBe('SESSION_REVOKED');
  await page.reload({ waitUntil: 'networkidle' });
  await page.goto('/app', { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(/\/login$/, { timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('hd2_token'))).toBeNull();
  await context.close();
});
