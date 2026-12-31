import { expect, type Page } from '@playwright/test';

export async function loginDev(page: Page, name = 'E2E Пользователь'): Promise<void> {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Вход и регистрация' })).toBeVisible();
  await page.getByRole('checkbox').check();
  await page.getByPlaceholder('Например, Лев').fill(name);
  await page.getByRole('button', { name: 'Войти как локальный пользователь' }).click();
  await page.waitForURL('**/onboarding');
}

export async function completeOnboarding(
  page: Page,
  options: { budget?: number; goal?: string } = {},
): Promise<void> {
  const budget = options.budget ?? 60;
  const goal = options.goal ?? 'E2E: устойчиво заниматься развитием и фиксировать реальные результаты';
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Как устроен');
  await page.getByRole('button', { name: `${budget} мин`, exact: true }).click();
  await page.getByRole('checkbox', { name: /Нет известных ограничений для обычных практик/ }).check();
  await page.getByRole('button', { name: 'Далее' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Куда вы хотите двигаться');
  await page.getByRole('button', { name: /Интеллектуальное/ }).click();
  await page.getByRole('button', { name: /Физическое/ }).click();
  await page.locator('textarea').first().fill(goal);
  await page.getByRole('button', { name: 'Далее' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Где вы сейчас');
  await page.getByRole('button', { name: 'Далее' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Что вы разрешаете');
  await page.getByRole('button', { name: 'Создать программу' }).click();
  await page.waitForURL('**/app', { timeout: 30_000 });
  await expect(page.getByText('План на сегодня')).toBeVisible();
}

export async function registerAndOnboard(
  page: Page,
  options: { name?: string; budget?: number; goal?: string } = {},
): Promise<void> {
  await loginDev(page, options.name);
  await completeOnboarding(page, { budget: options.budget, goal: options.goal });
}

export async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => {
    const viewport = window.innerWidth;
    const offenders = Array.from(document.querySelectorAll('*'))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName,
          cls: (element.getAttribute('class') ?? '').slice(0, 90),
          right: Math.round(rect.right),
          left: Math.round(rect.left),
          text: ((element as HTMLElement).innerText ?? '').replace(/\s+/g, ' ').slice(0, 70),
        };
      })
      .filter((item) => item.right > viewport + 1 || item.left < -1)
      .sort((a, b) => b.right - a.right)
      .slice(0, 8);
    return { scrollWidth: document.documentElement.scrollWidth, innerWidth: viewport, offenders };
  });
  const offenderText = metrics.offenders.map((item) => `${item.tag}.${item.cls} [${item.left}..${item.right}] "${item.text}"`).join(' | ');
  expect(
    metrics.scrollWidth,
    `horizontal overflow: document ${metrics.scrollWidth}px vs viewport ${metrics.innerWidth}px; offenders: ${offenderText}`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}
