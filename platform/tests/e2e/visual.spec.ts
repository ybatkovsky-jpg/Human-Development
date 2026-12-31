import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { registerAndOnboard, assertNoHorizontalOverflow } from './helpers';

test.describe('Адаптивность, темы, доступность и визуальные состояния', () => {
  test('360, 390, 768 и 1440 px без горизонтальной прокрутки; светлая и тёмная темы', async ({ page }) => {
    await registerAndOnboard(page, { name: 'E2E Адаптивность', budget: 30 });

    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 840 : 1000 });
      await page.goto('/app');
      await expect(page.getByText('План на сегодня')).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await page.screenshot({ path: `test-results/visual-dashboard-${width}.png`, fullPage: true });

      await page.goto('/app/analytics');
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Аналитика');
      await assertNoHorizontalOverflow(page);
      await page.screenshot({ path: `test-results/visual-analytics-${width}.png`, fullPage: true });

      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Семь направлений');
      await assertNoHorizontalOverflow(page);
      await page.screenshot({ path: `test-results/visual-landing-${width}.png`, fullPage: true });
    }

    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/app');
    const initialTheme = await page.locator('html').getAttribute('data-theme');
    await page.locator('button[aria-label*="тему"]').click();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', initialTheme ?? 'dark');
    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(background).toBeTruthy();
    await page.locator('button[aria-label*="тему"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', initialTheme ?? 'dark');
  });

  test('критические и серьёзные нарушения WCAG 2 A/AA отсутствуют на стартовой и главной', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Семь направлений');
    const landing = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(landing.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact ?? ''))).toEqual([]);

    await registerAndOnboard(page, { name: 'E2E Accessibility', budget: 30 });
    const dashboard = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(dashboard.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact ?? ''))).toEqual([]);
  });
});
