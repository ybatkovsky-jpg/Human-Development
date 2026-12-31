import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { completeOnboarding, loginDev } from './helpers';

test.describe.configure({ timeout: 600_000 });

const SCREENSHOT_DIR = resolve('docs', 'screenshots', 'h2-ux-04');
const A11Y_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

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
      'button, a.btn, a.chip, a.link-button, .icon-btn, .avatar.link-reset, .topbar-mobile-brand, .sidebar > a.link-reset, .nav-item, .mobile-nav-item, label.checkbox-row, label.check-item, label.toggle, select, .input',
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

async function seedRealisticData(page: Page): Promise<string> {
  const taskResponse = await apiFromPage<{ tasks: any[] }>(page, '/api/tasks');
  const taskId = taskResponse.tasks?.[0]?.id as string | undefined;
  if (!taskId) throw new Error('No scheduled task id');
  const today = await page.evaluate(() => new Intl.DateTimeFormat('en-CA').format(new Date()));
  await apiFromPage(page, '/api/measurements', 'POST', {
    metricId: 'X03',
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
    await completeOnboarding(page, {
      budget: width === 360 ? 15 : 30,
      goal: `UX ${width}: устойчивый реалистичный прогресс без перегрузки`,
    });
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
  await expect(page.getByText(/Физическое: Физические практики не назначены автоматически/)).toBeVisible();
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
  await page.getByRole('link', { name: 'Политика данных' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Как обрабатываются данные');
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
  await page.getByRole('button', { name: 'Проверить соединение' }).click();
  await expect(page.locator('.offline-banner')).toContainText('неподтверждённые изменения');
  await page.getByRole('button', { name: 'Проверить данные' }).click();
  await expect(page.locator('.offline-banner')).toHaveCount(0);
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

  await page.evaluate(() => window.localStorage.setItem('hd2_token', 'invalid-token-for-401-test'));
  await page.goto('/app/goals', { waitUntil: 'networkidle' }).catch(() => undefined);
  await expect(page).toHaveURL(/\/login$/);
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('hd2_token'))).toBeNull();
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('hd2_fake_cloud_token'))).toBeNull();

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
