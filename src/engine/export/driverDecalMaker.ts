import QRCode from 'qrcode';

export interface DriverDecalOptions {
  targetUrl: string;
  headlineVi?: string;
  sublineVi?: string;
  driverTag?: string;
}

/**
 * Generates a print-ready 300-DPI A5 Decal Poster (1748x2480 -> safe 1200x1680)
 * engineered for sticking onto the back of Vietnamese ride-hailing motorbike drivers' jackets.
 * High-visibility dark obsidian + hi-vis safety lime + huge scannable QR code (Error Correction H)
 * readable from 1.5m distance while sitting on the pillion seat!
 */
export async function renderDriverBackDecalCanvas(
  opts: DriverDecalOptions,
): Promise<HTMLCanvasElement> {
  const W = 1200;
  const H = 1680;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas2D unavailable');

  const safeUrl = (opts.targetUrl || 'https://kroma-booth.app').trim().slice(0, 200);
  const headline = (opts.headlineVi || 'KẸT XE CHÁN QUÁ?').trim().slice(0, 32);
  const subline = (opts.sublineVi || 'QUÉT CHỤP PHOTOBOOTH 4-CUT · CHẤM CÔNG NGAY!').trim().slice(0, 64);
  const driverTag = (opts.driverTag || 'XE ÔM PTB · 5★ FREE STUDIO').trim().slice(0, 36);

  // Asphalt obsidian body
  ctx.fillStyle = '#0a0d0b';
  ctx.fillRect(0, 0, W, H);

  // High-visibility safety reflector top & bottom bars
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0, 0, W, 38);
  ctx.fillRect(0, H - 38, W, 38);

  // Subtle corner frame
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 68, W - 72, H - 136);

  // Top badge pill
  ctx.fillStyle = '#14532d';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 260, 114, 520, 60, 30);
  ctx.fill();
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#dcfce7';
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(driverTag, W / 2, 144, 480);

  // Massive high-contrast headline legible on moving/stopped motorbike
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 84px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.fillText(headline, W / 2, 270, W - 120);

  ctx.fillStyle = '#4ade80';
  ctx.font = '700 34px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(subline, W / 2, 355, W - 120);

  // Pure white QR container with wide quiet zone for instant camera autofocus
  const qrBoxSize = 720;
  const qrBoxX = (W - qrBoxSize) / 2;
  const qrBoxY = 430;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 32);
  ctx.fill();

  const qrData = QRCode.create(safeUrl, { errorCorrectionLevel: 'H' });
  const modules = qrData.modules;
  const count = modules.size;
  const quiet = 56;
  const cell = (qrBoxSize - quiet * 2) / count;

  ctx.fillStyle = '#09090b';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (modules.get(r, c)) {
        ctx.fillRect(
          Math.floor(qrBoxX + quiet + c * cell),
          Math.floor(qrBoxY + quiet + r * cell),
          Math.ceil(cell),
          Math.ceil(cell),
        );
      }
    }
  }

  // Feature highlights strip
  const pills = ['MIỄN PHÍ 100%', 'KHÔNG CẦN TẢI APP', 'CHẤM CÔNG VÔ LÀM · TAN CA'];
  ctx.fillStyle = '#e4e4e7';
  ctx.font = '600 28px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(pills.join('   •   '), W / 2, 1245, W - 120);

  // Status icons row
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText('VÔ LÀM · ĐANG LÀM · TAN CA · ĐI CHƠI · ĐI CHƠI VỀ', W / 2, 1320, W - 120);

  // URL footer
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.roundRect(120, 1400, W - 240, 88, 18);
  ctx.fill();
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#f4f4f5';
  ctx.font = '600 26px "JetBrains Mono", monospace';
  ctx.fillText(safeUrl, W / 2, 1444, W - 280);

  ctx.fillStyle = '#86efac';
  ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('Chụp 1 tay · 100% ảnh ở lại trên điện thoại của bạn', W / 2, 1556, W - 120);

  return canvas;
}
