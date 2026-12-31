import { expect, test } from '@playwright/test';
import { registerAndOnboard } from './helpers';

test.describe('HUMAN DEVELOPMENT 2.0 — полный пользовательский цикл', () => {
  test('регистрация → обследование → программа → задание → результат → аналитика → цели → испытание → экспорт → удаление', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await registerAndOnboard(page, { name: 'E2E Полный цикл', budget: 60 });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('E2E');

    const themeButton = page.locator('button[aria-label*="тему"]');
    const themeBefore = await page.locator('html').getAttribute('data-theme');
    await themeButton.click();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', themeBefore ?? 'dark');
    await themeButton.click();

    await expect(page.locator('.task-row').first()).toBeVisible();
    const firstTaskHref = await page.locator('.task-row').first().getAttribute('href');
    expect(firstTaskHref).toContain('/app/tasks/');
    const taskId = firstTaskHref!.split('/').pop()!;
    await page.locator('.task-row').first().click();
    await page.waitForURL(`**/app/tasks/${taskId}`);

    for (const checkbox of await page.locator('main input[type="checkbox"]').all()) {
      if (!(await checkbox.isChecked())) await checkbox.check();
    }
    await page.getByRole('button', { name: 'Выполнено', exact: true }).click();
    await expect(page.getByRole('button', { name: /Повторить завтра/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.task-status-box')).toContainText('Выполнено');

    await page.goto('/app/analytics');
    await page.getByRole('button', { name: 'Добавить замер' }).click();
    await page.getByLabel('Показатель').selectOption('P-SLEEP-HOURS');
    await page.getByLabel('Значение').fill('7,5');
    await page.getByRole('button', { name: 'Сохранить замер' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Измерение сохранено' })).toBeVisible({ timeout: 15_000 });
    const sleepCard = page.locator('.kpi-card').filter({ hasText: 'Средний сон' });
    await expect(sleepCard).toContainText('7,5');

    await page.goto('/app/goals');
    await page.getByRole('button', { name: 'Добавить цель' }).first().click();
    await page.getByLabel('Название цели').fill('E2E цель: проверить измеримый шаг');
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Цель добавлена' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('E2E цель: проверить измеримый шаг')).toBeVisible();

    await page.goto('/app/challenges');
    await page.getByRole('button', { name: 'Начать', exact: true }).first().click();
    const challengeDialog = page.getByRole('dialog', { name: 'Результат испытания' });
    await expect(challengeDialog).toBeVisible({ timeout: 15_000 });
    for (const checkbox of await challengeDialog.locator('input[type="checkbox"]').all()) {
      if (!(await checkbox.isChecked())) await checkbox.check();
    }
    await challengeDialog.getByLabel('Короткая рефлексия').fill('E2E рефлексия: критерии проверены, вывод записан.');
    await challengeDialog.getByRole('button', { name: 'Сохранить результат' }).click();
    await expect(page.getByRole('status').filter({ hasText: /Испытание завершено|частичное прохождение/ })).toBeVisible({ timeout: 15_000 });
    await expect(challengeDialog).not.toBeVisible();

    const routes = [
      '/app',
      '/app/directions',
      '/app/directions/intellectual',
      '/app/program',
      '/app/goals',
      '/app/calendar',
      '/app/exercises',
      '/app/exercises/INT-001',
      `/app/tasks/${taskId}`,
      '/app/challenges',
      '/app/history',
      '/app/analytics',
      '/app/ai',
      '/app/profile',
      '/app/settings',
    ];
    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator('h1').first(), `heading missing on ${route}`).toBeVisible();
      await expect(page.locator('.offline-banner')).toHaveCount(0);
    }

    await page.goto('/app/ai');
    await expect(page.getByText('AI-провайдер не настроен в этом окружении.')).toBeVisible();

    await page.goto('/app/settings');
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Экспортировать JSON' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('human-development-2-export.json');

    await page.getByRole('button', { name: 'Удалить аккаунт' }).click();
    const deleteDialog = page.getByRole('dialog', { name: 'Удалить аккаунт и личные данные?' });
    await deleteDialog.getByPlaceholder('УДАЛИТЬ').fill('УДАЛИТЬ');
    await deleteDialog.getByRole('button', { name: 'Удалить навсегда' }).click();
    await page.waitForURL('/');
    await page.goto('/app');
    await page.waitForURL('**/login');
    expect(pageErrors).toEqual([]);
  });

  test('разовые задания, перенос, пропуск и повтор через интерфейс', async ({ page }) => {
    await registerAndOnboard(page, { name: 'E2E Операции с заданиями', budget: 30 });

    const firstTaskHref = await page.locator('.task-row').first().getAttribute('href');
    const firstTaskId = firstTaskHref!.split('/').pop()!;
    await page.goto(`/app/tasks/${firstTaskId}`);
    await page.getByRole('button', { name: 'Пропустить', exact: true }).click();
    const skipDialog = page.getByRole('dialog', { name: 'Пропустить задание' });
    await skipDialog.getByLabel('Причина (необязательно)').fill('E2E: недостаточно времени');
    await skipDialog.getByRole('button', { name: 'Отметить пропуск' }).click();
    await expect(page.getByRole('button', { name: /Повторить завтра/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.task-status-box')).toContainText('Пропущено');

    await page.getByRole('button', { name: /Повторить завтра/ }).click();
    await expect(page).toHaveURL(/\/app\/tasks\/[a-f0-9-]+/);
    await expect(page.getByText('Запланировано')).toBeVisible();

    await page.goto('/app/calendar');
    await page.getByRole('button', { name: 'Добавить задание' }).click();
    const customDialog = page.getByRole('dialog', { name: 'Новое задание' });
    await customDialog.getByLabel('Название').fill('E2E разовое задание');
    await customDialog.getByLabel('Что именно сделать').fill('Короткая проверка создания разового задания.');
    await customDialog.getByLabel('Длительность, минут').fill('10');
    await customDialog.getByRole('button', { name: 'Добавить', exact: true }).click();
    await page.waitForURL(/\/app\/tasks\/[a-f0-9-]+/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('E2E разовое задание');
    await page.getByRole('button', { name: 'Выполнено', exact: true }).click();
    await expect(page.getByRole('button', { name: /Повторить завтра/ })).toBeVisible({ timeout: 15_000 });

    await page.goto('/app/exercises/INT-001');
    await page.getByRole('button', { name: 'Добавить на сегодня' }).click();
    await page.waitForURL(/\/app\/tasks\/[a-f0-9-]+/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Активное воспроизведение');
  });
});
