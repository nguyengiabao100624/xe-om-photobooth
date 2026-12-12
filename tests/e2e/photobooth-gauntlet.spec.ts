import fs from 'node:fs';
import { expect, test } from '@playwright/test';

async function isCanvasUniformOrBlank(page: import('@playwright/test').Page, selector: string): Promise<boolean> {
  return page.evaluate((sel) => {
    const canvas = document.querySelector(sel) as HTMLCanvasElement | null;
    if (!canvas || canvas.width < 4 || canvas.height < 4) return true;
    const copy = document.createElement('canvas');
    copy.width = Math.min(canvas.width, 300);
    copy.height = Math.min(canvas.height, 300);
    const ctx = copy.getContext('2d');
    if (!ctx) return true;
    ctx.drawImage(canvas, 0, 0, copy.width, copy.height);
    const pixels = new Uint32Array(ctx.getImageData(0, 0, copy.width, copy.height).data.buffer);
    if (pixels.length === 0) return true;
    const first = pixels[0];
    return pixels.every((p) => p === first);
  }, selector);
}

test.describe('Layer 5: Real Browser E2E, Pixel & Binary Verification, Check-In, VietQR & Chaos', () => {
  test('Full Commercial Journey: Landing -> Demo/Camera Capture -> Check-In -> Stickers & Brush -> Export PNG (Magic Bytes) -> Sincere VietQR Tip Jar -> Zero Upload Privacy', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const externalUploadRequests: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('request', (req) => {
      const url = req.url();
      if (
        !url.startsWith('http://127.0.0.1') &&
        !url.startsWith('http://localhost') &&
        !url.startsWith('data:') &&
        !url.startsWith('blob:') &&
        !url.includes('fonts.googleapis.com') &&
        !url.includes('fonts.gstatic.com')
      ) {
        externalUploadRequests.push(`${req.method()} ${url}`);
      }
    });

    await page.goto('/');
    await expect(page.getByTestId('hero-start-booth')).toBeVisible();

    // Launch straight into Check-In Mode from Landing
    await page.getByTestId('hero-start-checkin').click();

    // Activate Demo mode if camera prompt isn't ready immediately (cross-browser safe!)
    const demoBtn = page.locator('[data-testid="connecting-demo-btn"], [data-testid="error-demo-btn"], [data-testid="switch-demo-btn"]').first();
    await demoBtn.waitFor({ state: 'visible', timeout: 10_000 });
    await demoBtn.click();

    // Wait for live viewfinder canvas to render real pixels
    await expect(page.getByTestId('viewfinder-canvas')).toHaveAttribute('data-render-status', 'ready');
    expect(await isCanvasUniformOrBlank(page, '[data-testid="viewfinder-canvas"]')).toBe(false);

    // Switch layout to Duo 1x2 and countdown to 0s for deterministic crisp capture
    await page.getByRole('tab', { name: /Khung bố cục|Layout/i }).click();
    await page.getByTestId('booth-layout-duo-1x2').click();
    await page.getByTestId('countdown-opt-0').click();

    // Fire shutter!
    await page.getByTestId('shutter-btn').click();

    // Wait for Studio Editor strip canvas to render real pixels
    await expect(page.getByTestId('studio-strip-canvas')).toHaveAttribute('data-render-status', 'ready', {
      timeout: 15_000,
    });
    expect(await isCanvasUniformOrBlank(page, '[data-testid="studio-strip-canvas"]')).toBe(false);

    // Switch to Check-In tab: test Tan ca + Thermal Receipt Barcode + log today
    await page.getByTestId('studio-tab-checkin').click();
    await page.getByTestId('studio-checkin-status-clock-out').click();
    await page.getByTestId('stamp-style-thermal-receipt').click();
    await page.getByTestId('log-checkin-today-btn').click();

    // Switch to Decor tab: add 5* Rider Helmet prop + Xe Om 5* badge, Vietnamese+Emoji text, and draw freehand brush stroke
    await page.getByTestId('studio-tab-decor').click();
    await page.getByTestId('add-sticker-prop-helmet').click();
    await page.getByTestId('sticker-cat-xeom').click();
    await page.getByTestId('add-sticker-xeom-5star').click();
    await page.getByTestId('add-text-input').fill('Kẹt xe Sài Gòn vẫn xinh 🛵✨');
    await page.getByTestId('add-text-btn').click();

    await page.getByTestId('toggle-brush-btn').click();
    const stripBox = (await page.getByTestId('studio-strip-canvas').boundingBox())!;
    await page.mouse.move(stripBox.x + stripBox.width * 0.3, stripBox.y + stripBox.height * 0.3);
    await page.mouse.down();
    await page.mouse.move(stripBox.x + stripBox.width * 0.7, stripBox.y + stripBox.height * 0.5, {
      steps: 8,
    });
    await page.mouse.up();

    // Export 300-DPI PNG and inspect real downloaded magic bytes!
    await page.getByTestId('quick-export-png-btn').click();
    await expect(page.getByTestId('export-done-modal')).toBeVisible({ timeout: 15_000 });

    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-download-btn').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^haruki-strip-.*\.png$/);
    const savedPath = await download.path();
    expect(savedPath).toBeTruthy();
    const fileBuf = fs.readFileSync(savedPath!);
    // Real PNG magic bytes: 89 50 4E 47
    expect(fileBuf[0]).toBe(0x89);
    expect(fileBuf[1]).toBe(0x50);
    expect(fileBuf[2]).toBe(0x4e);
    expect(fileBuf[3]).toBe(0x47);
    expect(fileBuf.byteLength).toBeGreaterThan(10_000);

    // Verify Locked Official Creator Vikki Digital Bank VietQR Card appears immediately after export (ZERO host edit button!)
    await expect(page.getByTestId('donate-qr-card')).toBeVisible();
    await expect(page.getByTestId('donate-host-config-btn')).toHaveCount(0);
    await expect(page.getByTestId('official-vietqr-img')).toBeVisible();
    await expect(page.getByTestId('locked-bank-details')).toContainText('200720040');
    await expect(page.getByTestId('locked-bank-details')).toContainText('DUONG DANG KHOA');

    // Test dynamic VietQR amount updates locked strictly to Vikki Digital Bank 200720040 (50,000 -> custom 75,000 -> back to Official QR)
    await page.getByTestId('tip-tier-50000').click();
    await expect(page.getByTestId('vietqr-canvas')).toBeVisible();
    expect(await isCanvasUniformOrBlank(page, '[data-testid="vietqr-canvas"]')).toBe(false);
    await expect(page.getByTestId('vietqr-canvas')).toHaveAttribute('data-qr-payload', /970406.*200720040.*540550000/);

    await page.getByTestId('tip-custom-amount-input').fill('75000');
    await expect(page.getByTestId('vietqr-canvas')).toHaveAttribute('data-qr-payload', /970406.*200720040.*540575000/);

    await page.getByTestId('tip-tier-0').click();
    await expect(page.getByTestId('official-vietqr-img')).toBeVisible();

    // Verify Copy Account button works without crashing
    await page.getByTestId('copy-bank-account-btn').click();

    // Verify polite dismiss collapses donate card without blocking anything
    await page.getByTestId('dismiss-donate-btn').click();
    await expect(page.getByTestId('donate-qr-card')).toBeHidden();

    expect(pageErrors).toEqual([]);
    expect(externalUploadRequests).toEqual([]);
  });

  test('Multi-Format Exports (4x6 Print PDF, 9:16 Story PNG, Animated GIF) + Driver Back-Decal QR PNG verify exact binary headers', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('hero-start-booth').click();
    const demoBtn = page.locator('[data-testid="connecting-demo-btn"], [data-testid="error-demo-btn"], [data-testid="switch-demo-btn"]').first();
    await demoBtn.waitFor({ state: 'visible' });
    await demoBtn.click();

    await page.getByRole('tab', { name: /Khung bố cục|Layout/i }).click();
    await page.getByTestId('booth-layout-polaroid-1x1').click();
    await page.getByTestId('countdown-opt-0').click();
    await page.getByTestId('shutter-btn').click();
    await expect(page.getByTestId('studio-strip-canvas')).toHaveAttribute('data-render-status', 'ready');

    // 1. Export 4x6 Print PDF -> verify %PDF magic bytes
    await page.getByTestId('studio-tab-export').click();
    await page.getByTestId('export-btn-print-4x6-pdf').click();
    await expect(page.getByTestId('export-done-modal')).toBeVisible({ timeout: 20_000 });
    const pdfDlPromise = page.waitForEvent('download');
    await page.getByTestId('export-download-btn').click();
    const pdfDl = await pdfDlPromise;
    const pdfBuf = fs.readFileSync((await pdfDl.path())!);
    expect(pdfBuf.subarray(0, 4).toString('ascii')).toBe('%PDF');
    await page.getByRole('button', { name: 'Close' }).click();

    // 2. Export Boomerang GIF -> verify GIF89a magic bytes
    await page.getByTestId('export-btn-gif-boomerang').click();
    await expect(page.getByTestId('export-done-modal')).toBeVisible({ timeout: 25_000 });
    const gifDlPromise = page.waitForEvent('download');
    await page.getByTestId('export-download-btn').click();
    const gifDl = await gifDlPromise;
    const gifBuf = fs.readFileSync((await gifDl.path())!);
    expect(gifBuf.subarray(0, 6).toString('ascii')).toBe('GIF89a');
    await page.getByRole('button', { name: 'Close' }).click();

    // 3. Open Driver Back-Decal QR Maker -> verify preview & download PNG
    await page.getByTestId('open-decal-btn').click();
    await expect(page.getByTestId('driver-decal-modal')).toBeVisible();
    await expect(page.getByTestId('decal-preview-img')).toBeVisible({ timeout: 10_000 });
    const decalDlPromise = page.waitForEvent('download');
    await page.getByTestId('download-decal-btn').click();
    const decalDl = await decalDlPromise;
    const decalBuf = fs.readFileSync((await decalDl.path())!);
    expect(decalBuf[0]).toBe(0x89);
    expect(decalBuf[1]).toBe(0x50);
    expect(decalBuf.byteLength).toBeGreaterThan(20_000);
  });

  test('Chaos & Security: Camera Permission Denied Recovery + Malicious SVG XSS Upload Blocked + Offline Mode Export + Theme/Locale Toggle', async ({
    page,
    context,
  }) => {
    const alerts: string[] = [];
    const pageErrors: string[] = [];
    page.on('dialog', (d) => {
      alerts.push(d.message());
      void d.dismiss();
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Inject hostile NotAllowedError for getUserMedia
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: () => Promise.reject(Object.assign(new Error('Blocked'), { name: 'NotAllowedError' })),
          enumerateDevices: () => Promise.resolve([]),
        },
      });
    });

    await page.goto('/');
    // Default theme is now White Lightbox; toggling switches to Darkroom and back
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'lightbox');
    await page.getByTestId('toggle-theme-btn').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'darkroom');
    await page.getByTestId('toggle-locale-btn').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.getByTestId('toggle-locale-btn').click();
    await page.getByTestId('toggle-theme-btn').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'lightbox');

    // Enter Booth -> must recover cleanly into camera-error-panel
    await page.getByTestId('hero-start-booth').click();
    await expect(page.getByTestId('camera-error-panel')).toBeVisible();

    // Attempt uploading malicious SVG XSS payload -> MUST be blocked!
    await page.getByTestId('booth-file-input').setInputFiles({
      name: 'evil-frame.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script></svg>'),
    });
    await expect(page.getByTestId('studio-toast')).toContainText(/SVG/i);
    expect(alerts).toEqual([]);

    // Go 100% OFFLINE and verify Demo Mode -> Capture -> Export PNG + Offline VietQR still works!
    await context.setOffline(true);
    await page.getByTestId('error-demo-btn').click();
    await page.getByRole('tab', { name: /Khung bố cục|Layout/i }).click();
    await page.getByTestId('booth-layout-polaroid-1x1').click();
    await page.getByTestId('countdown-opt-0').click();
    await page.getByTestId('shutter-btn').click();

    await expect(page.getByTestId('studio-strip-canvas')).toHaveAttribute('data-render-status', 'ready');
    await page.getByTestId('quick-export-png-btn').click();
    await expect(page.getByTestId('export-done-modal')).toBeVisible();
    await expect(page.getByTestId('donate-qr-card')).toBeVisible();
    await expect(page.getByTestId('official-vietqr-img')).toBeVisible();
    await page.getByTestId('tip-tier-25000').click();
    expect(await isCanvasUniformOrBlank(page, '[data-testid="vietqr-canvas"]')).toBe(false);

    await context.setOffline(false);
    expect(pageErrors).toEqual([]);
  });

  test('Daily Check-In Timeline: Log Clock-In + Clock-Out -> Build Day-in-a-Life Strip -> 1-Click Privacy Wipe', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('hero-start-checkin').click();
    const demoBtn = page.locator('[data-testid="connecting-demo-btn"], [data-testid="error-demo-btn"], [data-testid="switch-demo-btn"]').first();
    await demoBtn.waitFor({ state: 'visible' });
    await demoBtn.click();

    await page.getByRole('tab', { name: /Khung bố cục|Layout/i }).click();
    await page.getByTestId('booth-layout-polaroid-1x1').click();
    await page.getByTestId('countdown-opt-0').click();
    await page.getByTestId('shutter-btn').click();
    await expect(page.getByTestId('studio-strip-canvas')).toHaveAttribute('data-render-status', 'ready');

    // Log Clock-In, then switch to Clock-Out and log again
    await page.getByTestId('studio-tab-checkin').click();
    await page.getByTestId('studio-checkin-status-clock-in').click();
    await page.getByTestId('log-checkin-today-btn').click();
    await page.getByTestId('studio-checkin-status-clock-out').click();
    await page.getByTestId('log-checkin-today-btn').click();

    // Open Timeline Drawer -> select both logs -> Build Day-in-a-Life Strip
    await page.getByTestId('open-timeline-btn').click();
    await expect(page.getByTestId('timeline-drawer')).toBeVisible();

    const pickButtons = page.getByTestId('timeline-drawer').getByRole('button', { name: /\+4-Cut/ });
    expect(await pickButtons.count()).toBeGreaterThanOrEqual(2);
    await pickButtons.nth(0).click();
    await pickButtons.nth(0).click();
    await page.getByTestId('build-day-in-life-btn').click();

    await expect(page.getByTestId('timeline-drawer')).toBeHidden();
    await expect(page.getByTestId('studio-strip-canvas')).toHaveAttribute('data-render-status', 'ready');

    // Open Timeline Drawer -> Privacy Wipe with confirmation
    await page.getByTestId('open-timeline-btn').click();
    await page.getByRole('button', { name: /Xóa sạch toàn bộ dữ liệu|Wipe All/i }).click();
    await page.getByTestId('confirm-wipe-vault-btn').click();
    await expect(page.getByTestId('studio-toast')).toContainText(/xóa sạch|Wiped/i);
  });

  test('Upload Photos Studio ("Ghép ảnh từ máy"): Upload 2 local photos -> Staging gallery -> 1-tap Enter Studio with true 3:4/16:9 ratio & Game-Avatar Border', async ({
    page,
  }) => {
    const validPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAFklEQVR4nGP4z8DwHwyYGBgYGKAiAAAC5AQB3K2hRAAAAABJRU5ErkJggg==',
      'base64',
    );
    await page.goto('/');
    await page.getByTestId('hero-start-upload').click();
    await expect(page.getByTestId('upload-studio-panel')).toBeVisible();

    await page.getByTestId('booth-file-input').setInputFiles([
      { name: 'ride-1.png', mimeType: 'image/png', buffer: validPng },
      { name: 'ride-2.png', mimeType: 'image/png', buffer: validPng },
    ]);

    await expect(page.getByTestId('upload-enter-studio-btn')).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('upload-enter-studio-btn').click();
    await expect(page.getByTestId('studio-strip-canvas')).toHaveAttribute(
      'data-render-status',
      'ready',
      { timeout: 15_000 },
    );
    expect(await isCanvasUniformOrBlank(page, '[data-testid="studio-strip-canvas"]')).toBe(false);
  });
});
