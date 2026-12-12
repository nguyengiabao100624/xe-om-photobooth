import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'iphone-se-320', width: 320, height: 568 },
  { name: 'android-360', width: 360, height: 740 },
  { name: 'iphone-14-390', width: 390, height: 844 },
  { name: 'mobile-landscape-844x390', width: 844, height: 390 },
  { name: 'narrow-window-500', width: 500, height: 640 },
  { name: 'ipad-768', width: 768, height: 1024 },
  { name: 'desktop-1440', width: 1440, height: 900 },
] as const;

const SHOT_DIR = path.resolve(process.cwd(), 'test-results', 'visual-audit');

async function assertZeroHorizontalOverflow(page: import('@playwright/test').Page, label: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected on ${label}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

test.describe('Layer 6: 7-Viewport Auto-Fit Zero-Overflow + WCAG 2.2 AA (axe-core) + Visual Audit', () => {
  test('Auto-Fit Zero-Overflow holds on ALL 7 viewports (320px to 1440px) across Landing, Booth, Studio & Export+Donate Modal', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(90_000);
    test.skip(browserName !== 'chromium', 'Run 7-viewport sweep on Chromium primary project');
    fs.mkdirSync(SHOT_DIR, { recursive: true });

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      await expect(page.getByTestId('hero-start-booth')).toBeVisible();
      await assertZeroHorizontalOverflow(page, `Landing @ ${vp.name}`);

      if (vp.name === 'iphone-14-390' || vp.name === 'desktop-1440') {
        await page.screenshot({ path: path.join(SHOT_DIR, `landing-${vp.name}.png`), fullPage: false });
      }

      // Enter Booth -> Demo Mode -> check auto-fit & shutter stays inside viewport!
      await page.getByTestId('hero-start-checkin').click();
      const demoBtn = page.locator('[data-testid="connecting-demo-btn"], [data-testid="error-demo-btn"], [data-testid="switch-demo-btn"]').first();
      await demoBtn.waitFor({ state: 'visible', timeout: 10_000 });
      await demoBtn.click();
      await expect(page.getByTestId('viewfinder-canvas')).toHaveAttribute('data-render-status', 'ready');
      await assertZeroHorizontalOverflow(page, `Booth @ ${vp.name}`);

      const shutterBox = await page.getByTestId('shutter-btn').boundingBox();
      expect(shutterBox, `Shutter button missing @ ${vp.name}`).not.toBeNull();
      expect(shutterBox!.x).toBeGreaterThanOrEqual(0);
      expect(shutterBox!.x + shutterBox!.width).toBeLessThanOrEqual(vp.width + 1);

      if (vp.name === 'iphone-14-390' || vp.name === 'desktop-1440') {
        await page.screenshot({ path: path.join(SHOT_DIR, `booth-${vp.name}.png`), fullPage: false });
      }

      // Shoot quick polaroid and check Studio Editor + Export Donate Modal auto-fit!
      await page.getByRole('tab', { name: /Khung bố cục|Layout/i }).click();
      await page.getByTestId('booth-layout-polaroid-1x1').click();
      await page.getByTestId('countdown-opt-0').click();
      await page.getByTestId('shutter-btn').click();
      await expect(page.getByTestId('studio-strip-canvas')).toHaveAttribute('data-render-status', 'ready');
      await assertZeroHorizontalOverflow(page, `Studio @ ${vp.name}`);

      if (vp.name === 'iphone-14-390' || vp.name === 'desktop-1440') {
        await page.screenshot({ path: path.join(SHOT_DIR, `studio-${vp.name}.png`), fullPage: false });
        await page.getByTestId('quick-export-png-btn').click();
        await expect(page.getByTestId('export-done-modal')).toBeVisible();
        await expect(page.getByTestId('donate-qr-card')).toBeVisible();
        await assertZeroHorizontalOverflow(page, `ExportModal @ ${vp.name}`);
        await page.screenshot({ path: path.join(SHOT_DIR, `export-donate-${vp.name}.png`), fullPage: false });
      }
    }
  });

  test('WCAG 2.2 AA Accessibility Audit (axe-core) has ZERO critical or serious violations across Darkroom, Lightbox, Booth & Export Modal', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Run axe-core WCAG 2.2 AA audit on Chromium');

    const checkAxe = async (surface: string) => {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const severe = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      );
      expect(
        severe,
        `WCAG violations on ${surface}: ${severe.map((v) => `${v.id} (${v.impact}): ${v.help}`).join(' | ')}`,
      ).toEqual([]);
    };

    // 1. Landing Lightbox (Default White Theme)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByTestId('hero-start-booth')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'lightbox');
    await checkAxe('Landing Lightbox');

    // 2. Landing Darkroom
    await page.getByTestId('toggle-theme-btn').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'darkroom');
    await page.waitForTimeout(300); // wait for 200ms theme color transition to finish
    await checkAxe('Landing Darkroom');
    await page.getByTestId('toggle-theme-btn').click();
    await page.waitForTimeout(300);

    // 3. Booth Viewfinder (Mobile 390px)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId('hero-start-checkin').click();
    const demoBtn = page.locator('[data-testid="connecting-demo-btn"], [data-testid="error-demo-btn"], [data-testid="switch-demo-btn"]').first();
    await demoBtn.waitFor({ state: 'visible' });
    await demoBtn.click();
    await expect(page.getByTestId('viewfinder-canvas')).toHaveAttribute('data-render-status', 'ready');
    await checkAxe('Booth Mobile 390');

    // 4. Studio Editor + Export & Donate Modal
    await page.getByRole('tab', { name: /Khung bố cục|Layout/i }).click();
    await page.getByTestId('booth-layout-polaroid-1x1').click();
    await page.getByTestId('countdown-opt-0').click();
    await page.getByTestId('shutter-btn').click();
    await expect(page.getByTestId('studio-strip-canvas')).toHaveAttribute('data-render-status', 'ready');
    await checkAxe('Studio Editor Mobile 390');

    await page.getByTestId('quick-export-png-btn').click();
    await expect(page.getByTestId('export-done-modal')).toBeVisible();
    await checkAxe('Export + Donate Modal Mobile 390');
  });
});
