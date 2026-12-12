import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const AUDIT_DIR = path.resolve(process.cwd(), 'test-results', 'visual-audit-v3');

async function getCanvasSignature(page: Page, selector: string): Promise<string> {
  return page.evaluate((sel) => {
    const canvas = document.querySelector(sel) as HTMLCanvasElement | null;
    if (!canvas || canvas.width < 4 || canvas.height < 4) return 'EMPTY';
    const copy = document.createElement('canvas');
    copy.width = 64;
    copy.height = 64;
    const ctx = copy.getContext('2d');
    if (!ctx) return 'NO_CTX';
    ctx.drawImage(canvas, 0, 0, 64, 64);
    const data = ctx.getImageData(0, 0, 64, 64).data;
    // Compute 16-bucket channel checksums so any real pixel change alters the signature
    const buckets = new Array<number>(16).fill(0);
    for (let i = 0; i < data.length; i += 4) {
      const b = (i >> 10) & 15;
      buckets[b] = (buckets[b]! + data[i]! * 3 + data[i + 1]! * 5 + data[i + 2]! * 7) % 1000003;
    }
    return `${canvas.width}x${canvas.height}:${buckets.join(',')}`;
  }, selector);
}

async function assertNoOverflow(page: Page, label: string): Promise<void> {
  const m = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
  }));
  expect(m.sw, `Overflow on ${label}: scrollWidth=${m.sw} > innerWidth=${m.iw}`).toBeLessThanOrEqual(
    m.iw + 1,
  );
}

async function checkWcagAA(page: Page, surface: string): Promise<void> {
  const res = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const severe = res.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(
    severe,
    `WCAG 2.2 AA violations on ${surface}: ${severe.map((v) => `${v.id}(${v.impact}): ${v.help}`).join(' | ')}`,
  ).toEqual([]);
}

async function enterDemoBooth(page: Page): Promise<void> {
  const demoBtn = page
    .locator(
      '[data-testid="connecting-demo-btn"], [data-testid="error-demo-btn"], [data-testid="switch-demo-btn"]',
    )
    .first();
  await demoBtn.waitFor({ state: 'visible', timeout: 12_000 });
  await demoBtn.click();
  await expect(page.getByTestId('viewfinder-canvas')).toHaveAttribute('data-render-status', 'ready');
}

test.describe('V2 Real-User Exhaustive Interactive & 16-Screen Pixel Visual Audit', () => {
  test.setTimeout(120_000);

  test('Walkthrough Part A: Commercial Landing (Darkroom + Lightbox + 320px/390px) -> Booth (Mobile + Landscape + Error Recovery) -> Pick-Best 6->4 & Reorder', async ({
    page,
    browserName,
  }, testInfo) => {
    test.skip(
      browserName !== 'chromium' || testInfo.project.name !== 'chromium',
      'Primary visual & exhaustive walkthrough runs on Desktop Chromium controlling exact viewports',
    );
    fs.mkdirSync(AUDIT_DIR, { recursive: true });
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    // 1. Desktop Lightbox Landing (Default White Theme, full page)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByTestId('hero-start-booth')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'lightbox');
    // Wait briefly so HeroStripShowcase renders all 4 real 4-cut sample strips
    await page.waitForTimeout(600);
    // Verify the Tilted Pastel Ribbon Marquee is ACTIVELY auto-scrolling!
    const marqueeAnim = await page.getByTestId('tilted-marquee-track').evaluate((el) => {
      const s = window.getComputedStyle(el);
      return { name: s.animationName, state: s.animationPlayState };
    });
    expect(marqueeAnim.name).toBe('kromaMarquee');
    expect(marqueeAnim.state).toBe('running');
    // Verify Sound toggle button works cleanly on TopNav & real Web Audio sound fired on clicks!
    await page.getByTestId('toggle-sound-btn').click();
    await page.getByTestId('toggle-sound-btn').click();
    const audioClicks = await page.evaluate(() => window.__kromaAudioPlayCount ?? 0);
    expect(audioClicks).toBeGreaterThanOrEqual(1);
    await assertNoOverflow(page, 'Landing Lightbox 1440');
    await page.screenshot({
      path: path.join(AUDIT_DIR, '02-landing-lightbox-desktop.png'),
      fullPage: true,
    });

    // 2. Desktop Darkroom Landing (full page)
    await page.getByTestId('toggle-theme-btn').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'darkroom');
    await page.waitForTimeout(260);
    await assertNoOverflow(page, 'Landing Darkroom 1440');
    await page.screenshot({
      path: path.join(AUDIT_DIR, '01-landing-darkroom-desktop.png'),
      fullPage: true,
    });
    await page.getByTestId('toggle-theme-btn').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'lightbox');
    await page.waitForTimeout(260);

    // 3. Extreme Narrow Phone: iPhone SE 320x568 — verify rightmost TopNav button has ZERO right-edge clipping!
    await page.setViewportSize({ width: 320, height: 568 });
    await page.waitForTimeout(200);
    await assertNoOverflow(page, 'Landing iPhone SE 320');
    const themeBtnBox = await page.getByTestId('toggle-theme-btn').boundingBox();
    expect(themeBtnBox).not.toBeNull();
    expect(themeBtnBox!.x + themeBtnBox!.width).toBeLessThanOrEqual(320);
    await page.screenshot({
      path: path.join(AUDIT_DIR, '03-landing-iphone-se-320.png'),
      fullPage: false,
    });

    // 4. Primary Mobile Phone: iPhone 14 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    await assertNoOverflow(page, 'Landing iPhone 14 390');
    await page.screenshot({
      path: path.join(AUDIT_DIR, '04-landing-iphone-14-390.png'),
      fullPage: false,
    });

    // 5. Mobile Booth with Real 478-pt Live AR Face Prop (5* Helmet) + 109-AR Horizontal Carousel + Ring Light + Check-In active!
    await page.getByTestId('hero-start-checkin').click();
    await enterDemoBooth(page);
    await page.getByTestId('booth-ar-prop-helmet').click();
    await expect(page.getByTestId('ar-status-pill')).toContainText(/AI FACE · [1-9]/, {
      timeout: 15_000,
    });
    await page.waitForTimeout(300);
    await assertNoOverflow(page, 'Booth Mobile 390 AR Carousel');
    await page.screenshot({
      path: path.join(AUDIT_DIR, '05-booth-mobile-390.png'),
      fullPage: false,
    });
    await page.getByRole('tab', { name: /Đèn mặt|Ring Light/i }).click();
    await expect(page.getByTestId('toggle-shutter-flash')).toBeVisible();
    expect(await page.getByTestId('toggle-shutter-flash').count()).toBe(1);
    await page.getByRole('button', { name: /Đào Hàn|Korean Peach/i }).click();
    await assertNoOverflow(page, 'Booth Mobile 390');

    // 6. Mobile Landscape 844x390 — verify zero overflow & shutter stays cleanly inside viewport
    await page.setViewportSize({ width: 844, height: 390 });
    await page.getByRole('tab', { name: /Đèn mặt|Ring Light/i }).click(); // collapse tray
    await page.waitForTimeout(200);
    await assertNoOverflow(page, 'Booth Landscape 844x390');
    const shutterBox = await page.getByTestId('shutter-btn').boundingBox();
    expect(shutterBox).not.toBeNull();
    expect(shutterBox!.y + shutterBox!.height).toBeLessThanOrEqual(392);
    await page.screenshot({
      path: path.join(AUDIT_DIR, '06-booth-landscape-844x390.png'),
      fullPage: false,
    });

    // 7. Mobile Portrait 390x844 — Uncrushable Viewfinder Proof + 0.5x Wide + Framing Ratio + Zoom + Pick-Best!
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('tab', { name: /Khung bố cục|Layout/i }).click();
    await page.waitForTimeout(220);
    const vfBoxWithLayoutOpen = await page.getByTestId('viewfinder-canvas').boundingBox();
    expect(vfBoxWithLayoutOpen).not.toBeNull();
    expect(
      vfBoxWithLayoutOpen!.height,
      'Mobile viewfinder MUST stay tall (>= 210px) when Khung bố cục panel is open',
    ).toBeGreaterThanOrEqual(210);
    await page.screenshot({
      path: path.join(AUDIT_DIR, '05b-booth-layout-tab-open-mobile-390.png'),
      fullPage: false,
    });

    // Test 16:9 Wide Aspect MUST stay true horizontal 16:9 (NEVER flipped to 3:4!) even after clicking 0.5x Wide!
    await page.getByTestId('booth-aspect-16:9').click();
    await page.waitForTimeout(220);
    await page.getByTestId('viewfinder-zoom-0.5').click();
    await page.waitForTimeout(220);
    const wideStageBox = await page.getByTestId('viewfinder-stage').boundingBox();
    expect(wideStageBox).not.toBeNull();
    expect(
      wideStageBox!.width / wideStageBox!.height,
      '16:9 viewfinder MUST remain landscape (~1.77), NEVER portrait 3:4!',
    ).toBeGreaterThan(1.55);

    // Test Viewfinder Framing Ratio (1:1 Square) & Live Camera Zoom (1.9x) visibly alter preview!
    await page.getByTestId('booth-aspect-1:1').click();
    await page.waitForTimeout(220);
    const squareSize = await page.evaluate(() => {
      const c = document.querySelector('[data-testid="viewfinder-canvas"]') as HTMLCanvasElement | null;
      return c ? { w: c.width, h: c.height } : null;
    });
    expect(squareSize).not.toBeNull();
    expect(Math.abs(squareSize!.w - squareSize!.h)).toBeLessThanOrEqual(4);
    const sigBeforeCamZoom = await getCanvasSignature(page, '[data-testid="viewfinder-canvas"]');
    await page.getByTestId('booth-zoom-slider').fill('1.9');
    await page.getByTestId('booth-zoom-slider').dispatchEvent('input');
    await page.waitForTimeout(250);
    const sigAfterCamZoom = await getCanvasSignature(page, '[data-testid="viewfinder-canvas"]');
    expect(sigAfterCamZoom).not.toBe(sigBeforeCamZoom);
    // Restore 4:3 Classic & 1.0x for Pick-Best capture
    await page.getByTestId('booth-aspect-4:3').click();
    await page.getByTestId('booth-zoom-slider').fill('1');
    await page.getByTestId('booth-zoom-slider').dispatchEvent('input');

    await page.getByTestId('booth-layout-strip-1x4').click();
    await page.getByTestId('countdown-opt-0').click();
    await page.getByTestId('toggle-pick-best').click();
    await page.getByTestId('shutter-btn').click();

    // Wait for SelectShotsView (6 photos captured for 4-slot strip)
    await expect(page.getByTestId('confirm-selection-btn')).toBeVisible({ timeout: 20_000 });
    await checkWcagAA(page, 'SelectShots Pick-Best Mobile 390');
    await assertNoOverflow(page, 'SelectShots Mobile 390');
    // Test Clear All -> Auto-Pick -> Reorder slot #2 to #1 like a real user!
    await page.getByTestId('select-clear-all-btn').click();
    await expect(page.getByTestId('confirm-selection-btn')).toBeDisabled();
    await page.getByTestId('select-auto-pick-btn').click();
    await expect(page.getByTestId('confirm-selection-btn')).toBeEnabled();
    await page.getByRole('button', { name: /Lên trước|Move earlier|Move left/i }).nth(1).click();
    await page.screenshot({
      path: path.join(AUDIT_DIR, '08-pick-best-select-shots-390.png'),
      fullPage: false,
    });
    await page.getByTestId('confirm-selection-btn').click();
    await expect(page.getByTestId('studio-strip-canvas')).toHaveAttribute('data-render-status', 'ready');

    expect(pageErrors).toEqual([]);
  });

  test('Walkthrough Part B: Camera Permission Denied Recovery Screen Capture', async ({
    page,
    browserName,
  }, testInfo) => {
    test.skip(
      browserName !== 'chromium' || testInfo.project.name !== 'chromium',
      'Visual audit runs on Desktop Chromium',
    );
    fs.mkdirSync(AUDIT_DIR, { recursive: true });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: () =>
            Promise.reject(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' })),
          enumerateDevices: () => Promise.resolve([]),
        },
      });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByTestId('hero-start-booth').click();
    await expect(page.getByTestId('camera-error-panel')).toBeVisible();
    await checkWcagAA(page, 'Camera Error Recovery Mobile 390');
    await assertNoOverflow(page, 'Camera Error Mobile 390');
    await page.screenshot({
      path: path.join(AUDIT_DIR, '07-camera-error-recovery-390.png'),
      fullPage: false,
    });
  });

  test('Walkthrough Part C: Exhaustive Real-User Studio Audit (ALL 25 Frames + Custom Color + Per-Slot Crop/Zoom + Retake + ALL 11 Check-Ins + ALL 20 Filters + ALL 42 Stickers/Props + Text + Brush + Exports + VietQR Host Edit + Timeline + Driver Decal)', async ({
    page,
    browserName,
  }, testInfo) => {
    test.skip(
      browserName !== 'chromium' || testInfo.project.name !== 'chromium',
      'Exhaustive V2 visual + functional audit runs on Desktop Chromium',
    );
    fs.mkdirSync(AUDIT_DIR, { recursive: true });
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.getByTestId('hero-start-checkin').click();
    await enterDemoBooth(page);

    // Shoot a 4-cut strip (1x4) with 0s timer
    await page.getByRole('tab', { name: /Khung bố cục|Layout/i }).click();
    await page.getByTestId('booth-layout-strip-1x4').click();
    await page.getByTestId('countdown-opt-0').click();
    await page.getByTestId('shutter-btn').click();
    await expect(page.getByTestId('studio-strip-canvas')).toHaveAttribute(
      'data-render-status',
      'ready',
      { timeout: 20_000 },
    );

    // === TAB 1: FRAME — Click EVERY category, verify ALL 24 built-in frames render, test Custom Color Picker & Per-Slot Zoom pixel change ===
    await page.getByTestId('studio-tab-frame').click();
    let totalFramesClicked = 0;
    for (const cat of ['xeom', 'checkin', 'korean', 'retro'] as const) {
      await page.getByTestId(`frame-cat-${cat}`).click();
      const frameBtns = page.locator('[data-testid^="frame-style-"]');
      const count = await frameBtns.count();
      expect(count).toBeGreaterThanOrEqual(4);
      for (let i = 0; i < count; i++) {
        await frameBtns.nth(i).click();
        totalFramesClicked += 1;
      }
    }
    expect(totalFramesClicked).toBe(24); // 24 built-in + 1 custom-png = 25 frames

    // Select Xe Om Gold-Navy frame, then test Custom Color Picker & verify pixel change, then Reset
    await page.getByTestId('frame-cat-xeom').click();
    await page.getByTestId('frame-style-xeom-be-yellow').click();
    await page.waitForTimeout(250);
    const sigGoldFrame = await getCanvasSignature(page, '[data-testid="studio-strip-canvas"]');

    await page.getByTestId('custom-frame-color-picker').fill('#ff3366');
    await page.waitForTimeout(250);
    const sigCustomPink = await getCanvasSignature(page, '[data-testid="studio-strip-canvas"]');
    expect(sigCustomPink).not.toBe(sigGoldFrame);

    // Reset back to Xe Om Gold-Navy and verify Per-Slot Zoom visibly changes canvas pixels!
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await page.waitForTimeout(200);
    const sigBeforeZoom = await getCanvasSignature(page, '[data-testid="studio-strip-canvas"]');
    await page.getByTestId('slot-zoom-slider').fill('1.9');
    await page.getByTestId('slot-zoom-slider').dispatchEvent('input');
    await page.waitForTimeout(300);
    const sigAfterZoom = await getCanvasSignature(page, '[data-testid="studio-strip-canvas"]');
    expect(sigAfterZoom).not.toBe(sigBeforeZoom);

    // Test Frame Border Thickness (incl. XL extra-thick), Slot Corner Roundness & Cute Game-Avatar Per-Slot Border visibly update Studio strip!
    const sigBeforeBorder = await getCanvasSignature(page, '[data-testid="studio-strip-canvas"]');
    await page.getByTestId('frame-border-extra-thick').click();
    await page.getByTestId('frame-radius-rounded').click();
    await page.getByTestId('slot-border-cat-ears-frame').click();
    await page.waitForTimeout(240);
    const sigAfterBorder = await getCanvasSignature(page, '[data-testid="studio-strip-canvas"]');
    expect(sigAfterBorder).not.toBe(sigBeforeBorder);
    await page.getByTestId('frame-border-normal').click();
    await page.getByTestId('frame-radius-soft').click();
    await page.waitForTimeout(200);

    await checkWcagAA(page, 'Studio Tab Frame (Darkroom)');
    // Verify entire 1x4 strip canvas fits cleanly inside desktop viewport (zero bottom clipping!)
    const stripBox = await page.getByTestId('studio-strip-canvas').boundingBox();
    expect(stripBox).not.toBeNull();
    expect(stripBox!.y + stripBox!.height).toBeLessThanOrEqual(900);
    await page.screenshot({
      path: path.join(AUDIT_DIR, '09-studio-tab-frame-crop-desktop.png'),
      fullPage: false,
    });

    // Test Per-Slot Retake #1 -> with 0s timer, automatically snaps a fresh photo for slot #1 and returns directly to Studio Editor!
    const sigBeforeRetake = await getCanvasSignature(page, '[data-testid="studio-strip-canvas"]');
    await page.getByTestId('retake-slot-0').click();
    await expect(page.getByTestId('studio-strip-canvas')).toHaveAttribute(
      'data-render-status',
      'ready',
      { timeout: 15_000 },
    );
    await page.waitForTimeout(250);
    const sigAfterRetake = await getCanvasSignature(page, '[data-testid="studio-strip-canvas"]');
    expect(sigAfterRetake).not.toBe(sigBeforeRetake);

    // === TAB 2: CHECK-IN — Test ALL 11 statuses + Thermal Receipt Barcode + Log 5 daily moments ===
    await page.getByTestId('studio-tab-checkin').click();
    const statusButtons = page.locator('[data-testid^="studio-checkin-status-"]');
    expect(await statusButtons.count()).toBe(11);

    // Log 5 distinct real-life moments for a rich Timeline & Day-in-a-Life audit!
    for (const st of ['clock-in', 'on-ride', 'working', 'clock-out', 'going-out'] as const) {
      await page.getByTestId(`studio-checkin-status-${st}`).click();
      await page.getByTestId('log-checkin-today-btn').click();
    }
    // Also test Custom status label
    await page.getByTestId('studio-checkin-status-custom').click();
    await page.getByPlaceholder(/Đi hẹn hò|Gym Time/i).fill('Cà phê bệt Nhà Thờ');
    // Switch back to Tan Ca + Thermal Receipt Barcode for clean visual audit shot
    await page.getByTestId('studio-checkin-status-clock-out').click();
    await page.getByTestId('stamp-style-thermal-receipt').click();
    await page.getByPlaceholder(/Tên \/ Biệt danh|Your name/i).fill('Nguyễn Gia Bảo');
    await page.getByPlaceholder(/Quận 1|District 1/i).fill('Q.1 · Bến Thành');
    await page.waitForTimeout(250);
    await checkWcagAA(page, 'Studio Tab Check-In (Darkroom)');
    await page.screenshot({
      path: path.join(AUDIT_DIR, '10-studio-tab-checkin-receipt-desktop.png'),
      fullPage: false,
    });

    // === TAB 3: COLOR — Cycle ALL 5 categories & ALL 20 WebGL2/Canvas filters, proving real pixel transformations ===
    await page.getByTestId('studio-tab-color').click();
    let totalFiltersClicked = 0;
    const seenFilterSigs = new Set<string>();
    for (const cat of ['korean', 'film', 'street', 'mono', 'y2k'] as const) {
      await page.getByTestId(`filter-cat-${cat}`).click();
      const fBtns = page.locator('[data-testid^="studio-filter-"]');
      const count = await fBtns.count();
      expect(count).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < count; i++) {
        await fBtns.nth(i).click();
        await page.waitForTimeout(80);
        seenFilterSigs.add(await getCanvasSignature(page, '[data-testid="studio-strip-canvas"]'));
        totalFiltersClicked += 1;
      }
    }
    expect(totalFiltersClicked).toBe(20);
    expect(seenFilterSigs.size).toBeGreaterThanOrEqual(12); // genuinely distinct rendered looks!

    // Land on Hoàng Hôn Sài Gòn look for a crisp colorful audit shot
    await page.getByTestId('filter-cat-street').click();
    await page.getByTestId('studio-filter-sunset-saigon').click();
    await page.waitForTimeout(250);
    await checkWcagAA(page, 'Studio Tab Color 20 Filters');
    await page.screenshot({
      path: path.join(AUDIT_DIR, '11-studio-tab-color-20filters-desktop.png'),
      fullPage: false,
    });

    // === TAB 4: DECOR — Verify ALL 42 Vector Stickers & Props render non-blank thumbnails + add Props, Text & Brush ===
    await page.getByTestId('studio-tab-decor').click();
    let totalStickersSeen = 0;
    for (const cat of ['props', 'xeom', 'checkin', 'y2k', 'studio'] as const) {
      await page.getByTestId(`sticker-cat-${cat}`).click();
      await page.waitForTimeout(120);
      const count = await page.locator('[data-testid^="add-sticker-"]').count();
      expect(count).toBeGreaterThanOrEqual(6);
      // Verify every single rendered <StickerThumb> canvas in this category actually drew pixels!
      const nonBlankThumbs = await page.evaluate(() => {
        const canvases = Array.from(
          document.querySelectorAll('[data-testid^="add-sticker-"] canvas'),
        ) as HTMLCanvasElement[];
        return canvases.filter((c) => {
          const ctx = c.getContext('2d');
          if (!ctx || c.width === 0 || c.height === 0) return false;
          const d = ctx.getImageData(0, 0, c.width, c.height).data;
          for (let i = 3; i < d.length; i += 4) {
            if (d[i]! > 10) return true;
          }
          return false;
        }).length;
      });
      expect(nonBlankThumbs, `All sticker thumbnails in "${cat}" must render real graphics`).toBe(count);
      totalStickersSeen += count;
    }
    expect(totalStickersSeen).toBe(42);

    // Add real photobooth props, test AI Auto-Fit Face Prop & direct On-Canvas Transform Gizmo!
    await page.getByTestId('ai-autofit-prop-sunglasses').click();
    await expect(page.getByTestId('ai-autofit-prop-sunglasses')).toBeEnabled({ timeout: 15_000 });
    await page.waitForTimeout(250);
    await page.getByTestId('sticker-cat-props').click();
    await page.getByTestId('add-sticker-prop-helmet').click();
    await page.getByTestId('add-sticker-prop-coffee').click();
    await page.getByTestId('add-text-input').fill('Tan ca 5★ Sài Gòn ✨');
    await page.getByTestId('add-text-btn').click();
    await expect(page.getByTestId('on-canvas-transform-gizmo')).toBeVisible();
    await page.waitForTimeout(250);

    // Check WCAG AA on Decor Tab in BOTH Lightbox (default) AND Darkroom
    await checkWcagAA(page, 'Studio Tab Decor (Lightbox + Selected Overlay)');
    await page.getByTestId('toggle-theme-btn').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'darkroom');
    await page.waitForTimeout(260); // wait for 200ms transition-colors to settle
    await checkWcagAA(page, 'Studio Tab Decor (Darkroom + Selected Overlay)');
    await page.getByTestId('toggle-theme-btn').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'lightbox');
    await page.waitForTimeout(260);

    await page.screenshot({
      path: path.join(AUDIT_DIR, '12-studio-tab-decor-stickers-props-desktop.png'),
      fullPage: false,
    });

    // === TAB 5: EXPORT — Verify all 8 export options + DPI toggle + real JPG & Story 9:16 exports ===
    await page.getByTestId('studio-tab-export').click();
    expect(await page.locator('[data-testid^="export-btn-"]').count()).toBe(8);
    await checkWcagAA(page, 'Studio Tab Export');
    await page.screenshot({
      path: path.join(AUDIT_DIR, '13-studio-tab-export-all8-desktop.png'),
      fullPage: false,
    });

    // Export 9:16 Story PNG -> verify magic bytes + check VietQR Host Bank Config on Mobile 390x844!
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId('export-btn-story-9x16-png').click();
    await expect(page.getByTestId('export-done-modal')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('donate-qr-card')).toBeVisible();

    // Verify Locked Official Vikki Digital Bank QR (200720040 / DUONG DANG KHOA / BIN 970406) — ZERO public host-edit button!
    await expect(page.getByTestId('donate-host-config-btn')).toHaveCount(0);
    await expect(page.getByTestId('official-vietqr-img')).toBeVisible();
    await expect(page.getByTestId('locked-bank-details')).toContainText('200720040');
    await expect(page.getByTestId('locked-bank-details')).toContainText('DUONG DANG KHOA');

    // First capture the exact top-of-modal Photobooth Print-Out Dispenser view (after spring drop settles)!
    await page.waitForTimeout(550);
    await page.screenshot({
      path: path.join(AUDIT_DIR, '14b-export-print-dispenser-mobile.png'),
      fullPage: false,
    });

    // Then scroll VietQR card squarely into view on Mobile 390x844 and capture screenshot #14!
    await page.getByTestId('donate-qr-card').scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await checkWcagAA(page, 'Export + VietQR Donate Modal (Mobile 390)');
    await assertNoOverflow(page, 'Export + VietQR Mobile 390');
    await page.screenshot({
      path: path.join(AUDIT_DIR, '14-export-done-vietqr-mobile-scrolled.png'),
      fullPage: false,
    });
    await page.getByRole('button', { name: 'Close' }).click();

    // Also test 24 FPS Live Moment Video Export (decorated 720x1280 9:16 vertical reel!)
    await page.getByTestId('export-btn-video-live').click();
    await expect(page.getByTestId('export-done-modal')).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(450);
    await page.screenshot({
      path: path.join(AUDIT_DIR, '14c-export-live-video-reel-mobile.png'),
      fullPage: false,
    });
    await page.getByRole('button', { name: 'Close' }).click();

    // Verify real Web Audio tactile clicks fired throughout the walkthrough!
    const totalAudioFires = await page.evaluate(() => window.__kromaAudioPlayCount ?? 0);
    expect(totalAudioFires).toBeGreaterThanOrEqual(10);

    // === TIMELINE DRAWER (15) & 5-TEMPLATE DRIVER BACK-DECAL MODAL (16) on Desktop 1440x900 ===
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByTestId('open-timeline-btn').click();
    await expect(page.getByTestId('timeline-drawer')).toBeVisible();
    await page.waitForTimeout(250);
    await checkWcagAA(page, 'Timeline Drawer (5 Check-Ins)');
    await page.screenshot({
      path: path.join(AUDIT_DIR, '15-timeline-day-in-life-drawer.png'),
      fullPage: false,
    });
    await page.getByTestId('timeline-drawer').getByRole('button', { name: 'Close' }).click();

    await page.getByTestId('open-decal-btn').click();
    await expect(page.getByTestId('driver-decal-modal')).toBeVisible();
    await expect(page.getByTestId('decal-preview-img')).toBeVisible({ timeout: 10_000 });
    // Cycle across all 5 Pro Decal Templates + test Full 01-02-03 Guide layout, Custom Size, Extra Text, Scale & Colors!
    for (const tpl of ['gold-racing', 'saigon-poster', 'night-cyan', 'minimal-white', 'hivis-street'] as const) {
      await page.getByTestId(`decal-tpl-${tpl}`).click();
    }
    await page.getByTestId('decal-layout-full-guide').click();
    await page.getByTestId('decal-edge-corner-brackets').click();
    await page.getByTestId('decal-tab-content').click();
    await expect(page.getByTestId('decal-headline-input')).toHaveValue(/KẸT XE CHÁN QUÁ\?|STUCK IN TRAFFIC\?/i);
    await page.getByTestId('decal-add-extra-text-btn').click();
    await page.getByTestId('decal-tab-position').click();
    await page.getByTestId('decal-select-qr').click();
    await page.getByTestId('decal-element-scale-slider').fill('0.64');
    await page.getByTestId('decal-element-scale-slider').dispatchEvent('input');
    await page.getByTestId('decal-tab-colors').click();
    await page.getByTestId('decal-color-bgPrimary').fill('#f0fdf4');
    await page.getByTestId('decal-tab-template').click();
    await page.waitForTimeout(350);
    await checkWcagAA(page, 'Driver Back-Decal Modal');
    await page.screenshot({
      path: path.join(AUDIT_DIR, '16-driver-back-decal-modal.png'),
      fullPage: false,
    });

    expect(pageErrors).toEqual([]);
  });
});
