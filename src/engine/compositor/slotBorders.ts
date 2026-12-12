import type { LayoutSlotRect, SlotBorderStyleId } from '@/core/types';

export interface SlotBorderSpec {
  id: SlotBorderStyleId;
  labelVi: string;
  labelEn: string;
  defaultColor: string;
  accentColor: string;
  iconEmoji: string;
}

export const SLOT_BORDER_CATALOG: readonly SlotBorderSpec[] = [
  { id: 'none', labelVi: 'Không viền ô', labelEn: 'None', defaultColor: '#e2e8f0', accentColor: '#94a3b8', iconEmoji: '◻️' },
  { id: 'solid-glow', labelVi: 'Viền Đôi Sắc Nét', labelEn: 'Clean Double', defaultColor: '#f43f5e', accentColor: '#ffffff', iconEmoji: '🖼️' },
  { id: 'cute-hearts', labelVi: 'Tim Hồng Cute', labelEn: 'Cute Hearts', defaultColor: '#fb7185', accentColor: '#fff1f5', iconEmoji: '💖' },
  { id: 'sakura-petal', labelVi: 'Hoa Anh Đào', labelEn: 'Sakura Frame', defaultColor: '#f472b6', accentColor: '#fce7f3', iconEmoji: '🌸' },
  { id: 'starlight-idol', labelVi: 'Sao K-Idol', labelEn: 'Idol Stars', defaultColor: '#f59e0b', accentColor: '#fef08a', iconEmoji: '✨' },
  { id: 'cat-ears-frame', labelVi: 'Avatar Tai Mèo', labelEn: 'Cat Avatar', defaultColor: '#fb7185', accentColor: '#18181b', iconEmoji: '🐱' },
  { id: 'bunny-ribbon', labelVi: 'Thỏ & Nơ Lụa', labelEn: 'Bunny Ribbon', defaultColor: '#ec4899', accentColor: '#ffffff', iconEmoji: '🎀' },
  { id: 'pearl-princess', labelVi: 'Ngọc Trai Hoàng Gia', labelEn: 'Royal Pearls', defaultColor: '#fef3c7', accentColor: '#f59e0b', iconEmoji: '🤍' },
  { id: 'game-gold-rpg', labelVi: 'Khung Game 5★ Vàng', labelEn: '5★ Gold RPG', defaultColor: '#f59e0b', accentColor: '#38bdf8', iconEmoji: '👑' },
  { id: 'game-cyber-neon', labelVi: 'Game Cyber Neon', labelEn: 'Cyber Neon', defaultColor: '#06b6d4', accentColor: '#e879f9', iconEmoji: '⚡' },
  { id: 'cloud-pastel', labelVi: 'Mây Trời Pastel', labelEn: 'Dream Clouds', defaultColor: '#38bdf8', accentColor: '#ffffff', iconEmoji: '☁️' },
  { id: 'polaroid-tape', labelVi: 'Băng Keo Washi', labelEn: 'Washi Tape', defaultColor: '#f472b6', accentColor: '#fde68a', iconEmoji: '🩹' },
  { id: 'film-sprocket', labelVi: 'Phim Kodak 35mm', labelEn: '35mm Film', defaultColor: '#18181b', accentColor: '#facc15', iconEmoji: '🎞️' },
  { id: 'stitch-scrapbook', labelVi: 'Chỉ Khâu & Hoa Cúc', labelEn: 'Daisy Stitch', defaultColor: '#10b981', accentColor: '#fef08a', iconEmoji: '🌼' },
];

export const SLOT_BORDER_SWATCHES: ReadonlyArray<{ hex: string; labelVi: string }> = [
  { hex: '#f43f5e', labelVi: 'Hồng dâu' },
  { hex: '#ffffff', labelVi: 'Trắng tinh' },
  { hex: '#f59e0b', labelVi: 'Vàng kim' },
  { hex: '#10b981', labelVi: 'Xanh ngọc' },
  { hex: '#38bdf8', labelVi: 'Xanh trời' },
  { hex: '#a855f7', labelVi: 'Tím mộng' },
  { hex: '#fb7185', labelVi: 'Hồng đào' },
  { hex: '#18181b', labelVi: 'Đen sang' },
  { hex: '#2563eb', labelVi: 'Xanh Cobalt' },
  { hex: '#fb923c', labelVi: 'Cam đào' },
];

function drawMiniHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string): void {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.42);
  ctx.bezierCurveTo(x - s * 0.68, y - s * 0.08, x - s * 0.42, y - s * 0.58, x, y - s * 0.18);
  ctx.bezierCurveTo(x + s * 0.42, y - s * 0.58, x + s * 0.68, y - s * 0.08, x, y + s * 0.42);
  ctx.fill();
  ctx.restore();
}

function drawMiniStar4(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.restore();
}

function drawMiniFlower(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, petal: string, center: string): void {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 5);
    ctx.fillStyle = petal;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.55, r * 0.38, r * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = center;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMiniPaw(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.2, r * 0.48, r * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy] of [[-0.45, -0.25], [-0.16, -0.46], [0.16, -0.46], [0.45, -0.25]]) {
    ctx.beginPath();
    ctx.arc(x + dx! * r, y + dy! * r, r * 0.19, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws a crisp 300-DPI decorative border / cute game-avatar frame around an individual photo slot.
 */
export function drawSlotBorderDecor(
  ctx: CanvasRenderingContext2D,
  slot: LayoutSlotRect,
  radius: number,
  styleId: SlotBorderStyleId | undefined,
  customColor: string | null | undefined,
): void {
  if (!styleId || styleId === 'none') return;
  const spec = SLOT_BORDER_CATALOG.find((s) => s.id === styleId);
  if (!spec) return;

  const col = customColor || spec.defaultColor;
  const acc = spec.accentColor;
  const { x, y, width: w, height: h } = slot;
  const u = Math.min(w, h);
  const bw = Math.max(3, u * 0.022);

  ctx.save();

  switch (styleId) {
    case 'solid-glow': {
      ctx.strokeStyle = col;
      ctx.lineWidth = bw * 1.45;
      ctx.beginPath();
      ctx.roundRect(x + bw * 0.5, y + bw * 0.5, w - bw, h - bw, radius);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1.5, bw * 0.42);
      ctx.beginPath();
      ctx.roundRect(x + bw * 2.1, y + bw * 2.1, w - bw * 4.2, h - bw * 4.2, Math.max(0, radius - bw));
      ctx.stroke();
      break;
    }

    case 'cute-hearts': {
      ctx.strokeStyle = col;
      ctx.lineWidth = bw * 1.2;
      ctx.beginPath();
      ctx.roundRect(x + bw * 0.6, y + bw * 0.6, w - bw * 1.2, h - bw * 1.2, radius);
      ctx.stroke();

      const hs = u * 0.095;
      drawMiniHeart(ctx, x + hs * 0.65, y + hs * 0.65, hs, col);
      drawMiniHeart(ctx, x + w - hs * 0.65, y + hs * 0.65, hs * 0.78, '#ffffff');
      drawMiniHeart(ctx, x + w - hs * 0.65, y + h - hs * 0.65, hs, col);
      drawMiniHeart(ctx, x + hs * 0.65, y + h - hs * 0.65, hs * 0.78, acc);
      drawMiniHeart(ctx, x + w * 0.5, y + bw * 0.5, hs * 0.72, col);
      break;
    }

    case 'sakura-petal': {
      ctx.strokeStyle = col;
      ctx.lineWidth = bw * 1.1;
      ctx.beginPath();
      ctx.roundRect(x + bw * 0.5, y + bw * 0.5, w - bw, h - bw, radius);
      ctx.stroke();
      const fr = u * 0.062;
      drawMiniFlower(ctx, x + fr * 0.8, y + fr * 0.8, fr, col, '#fef08a');
      drawMiniFlower(ctx, x + fr * 1.9, y + fr * 0.4, fr * 0.68, acc, '#fef08a');
      drawMiniFlower(ctx, x + w - fr * 0.8, y + h - fr * 0.8, fr, col, '#fef08a');
      drawMiniFlower(ctx, x + w - fr * 1.9, y + h - fr * 0.45, fr * 0.68, acc, '#fef08a');
      break;
    }

    case 'starlight-idol': {
      ctx.strokeStyle = col;
      ctx.lineWidth = bw * 1.15;
      ctx.beginPath();
      ctx.roundRect(x + bw * 0.5, y + bw * 0.5, w - bw, h - bw, radius);
      ctx.stroke();
      const sr = u * 0.075;
      drawMiniStar4(ctx, x + sr * 0.5, y + sr * 0.5, sr, col);
      drawMiniStar4(ctx, x + sr * 0.5, y + sr * 0.5, sr * 0.45, '#ffffff');
      drawMiniStar4(ctx, x + w - sr * 0.55, y + sr * 0.7, sr * 0.75, '#ffffff');
      drawMiniStar4(ctx, x + w - sr * 0.5, y + h - sr * 0.5, sr, col);
      drawMiniStar4(ctx, x + w - sr * 0.5, y + h - sr * 0.5, sr * 0.45, '#ffffff');
      drawMiniStar4(ctx, x + sr * 0.65, y + h - sr * 0.6, sr * 0.68, acc);
      break;
    }

    case 'cat-ears-frame': {
      // Cute kitty avatar border: cat ears perched on top-left & top-right + tiny paw prints at bottom!
      ctx.strokeStyle = col;
      ctx.lineWidth = bw * 1.35;
      ctx.beginPath();
      ctx.roundRect(x + bw * 0.5, y + bw * 0.5, w - bw, h - bw, radius);
      ctx.stroke();

      const ew = u * 0.11;
      const eh = u * 0.1;
      for (const [ex, tilt] of [
        [x + w * 0.18, -0.18],
        [x + w * 0.82, 0.18],
      ]) {
        ctx.save();
        ctx.translate(ex!, y + bw * 0.5);
        ctx.rotate(tilt!);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-ew * 0.6, 0);
        ctx.lineTo(0, -eh);
        ctx.lineTo(ew * 0.6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff1f5';
        ctx.beginPath();
        ctx.moveTo(-ew * 0.32, -eh * 0.1);
        ctx.lineTo(0, -eh * 0.68);
        ctx.lineTo(ew * 0.32, -eh * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      drawMiniPaw(ctx, x + u * 0.08, y + h - u * 0.08, u * 0.052, col);
      drawMiniPaw(ctx, x + w - u * 0.08, y + h - u * 0.08, u * 0.052, col);
      break;
    }

    case 'bunny-ribbon': {
      ctx.strokeStyle = col;
      ctx.lineWidth = bw * 1.2;
      ctx.setLineDash([bw * 2.2, bw * 1.3]);
      ctx.beginPath();
      ctx.roundRect(x + bw * 0.8, y + bw * 0.8, w - bw * 1.6, h - bw * 1.6, radius);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cute silky ribbon bow right at top-center!
      const cx = x + w * 0.5;
      const cy = y + bw * 0.9;
      const rb = u * 0.095;
      ctx.fillStyle = col;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.bezierCurveTo(cx + dir * rb * 0.55, cy - rb * 0.65, cx + dir * rb * 1.35, cy - rb * 0.35, cx + dir * rb * 1.05, cy + rb * 0.25);
        ctx.bezierCurveTo(cx + dir * rb * 0.55, cy + rb * 0.4, cx + dir * rb * 0.2, cy + rb * 0.1, cx, cy);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, rb * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'pearl-princess': {
      const pr = Math.max(3.5, u * 0.022);
      const step = pr * 2.15;
      const drawPearl = (px: number, py: number) => {
        const g = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.3, 0.5, px, py, pr);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.65, col);
        g.addColorStop(1, '#cbd5e1');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      };
      for (let px = x + pr; px <= x + w - pr; px += step) {
        drawPearl(px, y + pr);
        drawPearl(px, y + h - pr);
      }
      for (let py = y + pr + step; py <= y + h - pr - step; py += step) {
        drawPearl(x + pr, py);
        drawPearl(x + w - pr, py);
      }
      break;
    }

    case 'game-gold-rpg': {
      // Cute 5★ Luxury RPG Game Avatar Frame: metallic gradient bevel + 4 corner diamond gems + top crest!
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(0.45, col);
      grad.addColorStop(0.75, '#b45309');
      grad.addColorStop(1, '#fef08a');
      ctx.strokeStyle = grad;
      ctx.lineWidth = bw * 1.9;
      ctx.beginPath();
      ctx.roundRect(x + bw * 0.9, y + bw * 0.9, w - bw * 1.8, h - bw * 1.8, radius);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = Math.max(1.5, bw * 0.42);
      ctx.beginPath();
      ctx.roundRect(x + bw * 2.3, y + bw * 2.3, w - bw * 4.6, h - bw * 4.6, Math.max(0, radius - bw));
      ctx.stroke();

      // 4 glowing diamond gems on corners
      const dr = u * 0.048;
      for (const [cx, cy] of [
        [x + dr * 0.9, y + dr * 0.9],
        [x + w - dr * 0.9, y + dr * 0.9],
        [x + dr * 0.9, y + h - dr * 0.9],
        [x + w - dr * 0.9, y + h - dr * 0.9],
      ]) {
        ctx.fillStyle = acc;
        ctx.beginPath();
        ctx.moveTo(cx!, cy! - dr);
        ctx.lineTo(cx! + dr * 0.78, cy!);
        ctx.lineTo(cx!, cy! + dr);
        ctx.lineTo(cx! - dr * 0.78, cy!);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      drawMiniStar4(ctx, x + w * 0.5, y + bw * 0.9, dr * 1.15, '#fef08a');
      break;
    }

    case 'game-cyber-neon': {
      // Glowing Cyber Game HUD Avatar Corners!
      const len = u * 0.16;
      ctx.strokeStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 12;
      ctx.lineWidth = bw * 1.6;
      ctx.lineCap = 'square';
      for (const [cx, cy, dx, dy] of [
        [x + bw, y + bw, 1, 1],
        [x + w - bw, y + bw, -1, 1],
        [x + bw, y + h - bw, 1, -1],
        [x + w - bw, y + h - bw, -1, -1],
      ]) {
        ctx.beginPath();
        ctx.moveTo(cx!, cy! + dy! * len);
        ctx.lineTo(cx!, cy!);
        ctx.lineTo(cx! + dx! * len, cy!);
        ctx.stroke();
      }
      ctx.strokeStyle = acc;
      ctx.shadowColor = acc;
      ctx.lineWidth = Math.max(1.5, bw * 0.55);
      ctx.beginPath();
      ctx.roundRect(x + bw * 0.9, y + bw * 0.9, w - bw * 1.8, h - bw * 1.8, radius);
      ctx.stroke();
      break;
    }

    case 'cloud-pastel': {
      ctx.strokeStyle = col;
      ctx.lineWidth = bw * 1.1;
      ctx.beginPath();
      ctx.roundRect(x + bw * 0.5, y + bw * 0.5, w - bw, h - bw, radius);
      ctx.stroke();

      const cr = u * 0.055;
      for (const [cx, cy] of [
        [x + cr * 1.3, y + h - cr * 0.5],
        [x + w - cr * 1.3, y + h - cr * 0.5],
      ]) {
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.beginPath();
        ctx.arc(cx! - cr * 0.7, cy!, cr * 0.62, 0, Math.PI * 2);
        ctx.arc(cx!, cy! - cr * 0.3, cr * 0.78, 0, Math.PI * 2);
        ctx.arc(cx! + cr * 0.7, cy!, cr * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
      drawMiniStar4(ctx, x + w - cr * 0.9, y + cr * 0.9, cr * 0.85, '#fef08a');
      break;
    }

    case 'polaroid-tape': {
      // Translucent diagonal pastel Washi Tape strips over top-left & top-right corners!
      const tw = u * 0.24;
      const th = u * 0.068;
      for (const [tx, ty, rot] of [
        [x + tw * 0.24, y + th * 0.55, -0.58],
        [x + w - tw * 0.24, y + th * 0.55, 0.58],
      ]) {
        ctx.save();
        ctx.translate(tx!, ty!);
        ctx.rotate(rot!);
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = col;
        ctx.fillRect(-tw / 2, -th / 2, tw, th);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        for (let sx = -tw / 2 + 6; sx < tw / 2; sx += 12) {
          ctx.fillRect(sx, -th / 2, 4, th);
        }
        ctx.restore();
      }
      break;
    }

    case 'film-sprocket': {
      // Authentic Kodak 35mm dark sprocket strips along left & right edges of each photo!
      const sw = Math.max(10, u * 0.055);
      ctx.fillStyle = col;
      ctx.fillRect(x, y, sw, h);
      ctx.fillRect(x + w - sw, y, sw, h);
      const holeW = sw * 0.52;
      const holeH = holeW * 1.35;
      const step = holeH * 1.95;
      ctx.fillStyle = '#ffffff';
      for (let hy = y + step * 0.4; hy < y + h - holeH; hy += step) {
        ctx.beginPath();
        ctx.roundRect(x + (sw - holeW) / 2, hy, holeW, holeH, 2);
        ctx.roundRect(x + w - sw + (sw - holeW) / 2, hy, holeW, holeH, 2);
        ctx.fill();
      }
      break;
    }

    case 'stitch-scrapbook': {
      ctx.strokeStyle = col;
      ctx.lineWidth = bw * 0.95;
      ctx.setLineDash([bw * 2.5, bw * 1.8]);
      ctx.beginPath();
      ctx.roundRect(x + bw * 1.2, y + bw * 1.2, w - bw * 2.4, h - bw * 2.4, radius);
      ctx.stroke();
      ctx.setLineDash([]);
      const dr = u * 0.058;
      drawMiniFlower(ctx, x + dr * 0.9, y + dr * 0.9, dr, '#ffffff', acc);
      drawMiniFlower(ctx, x + w - dr * 0.9, y + h - dr * 0.9, dr, '#ffffff', acc);
      break;
    }
  }

  ctx.restore();
}
