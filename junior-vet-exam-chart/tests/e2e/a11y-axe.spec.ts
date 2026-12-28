import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('アクセシビリティ自動監査 (@axe-core/playwright)', () => {
  test('ホーム画面に重大なアクセシビリティ違反（critical）がないこと', async ({ page }) => {
    await page.goto('/#/');
    await page.waitForSelector('[data-testid="start-study-btn"]');

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    const criticalViolations = results.violations.filter(v => v.impact === 'critical');
    expect(criticalViolations, JSON.stringify(criticalViolations, null, 2)).toEqual([]);
  });

  test('志望校アドバイス画面に重大なアクセシビリティ違反（critical）がないこと', async ({ page }) => {
    await page.goto('/#/school-advice');
    await page.waitForSelector('main');

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    const criticalViolations = results.violations.filter(v => v.impact === 'critical');
    expect(criticalViolations, JSON.stringify(criticalViolations, null, 2)).toEqual([]);
  });
});
