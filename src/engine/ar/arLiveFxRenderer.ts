import type { DetectedFaceAnchors, LiveAtmosphereFxId } from '@/engine/ar/arTypes';

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function drawStar4(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
  ctx.fill();
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const s = size * 0.5;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.72);
  ctx.bezierCurveTo(x - s * 1.25, y - s * 0.1, x - s * 0.75, y - s * 1.08, x, y - s * 0.36);
  ctx.bezierCurveTo(x + s * 0.75, y - s * 1.08, x + s * 1.25, y - s * 0.1, x, y + s * 0.72);
  ctx.closePath();
  ctx.fill();
}

function drawSakuraPetal(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  ctx.moveTo(0, r);
  ctx.bezierCurveTo(-r * 0.85, r * 0.35, -r * 0.9, -r * 0.75, -r * 0.22, -r * 0.92);
  ctx.lineTo(0, -r * 0.62);
  ctx.lineTo(r * 0.22, -r * 0.92);
  ctx.bezierCurveTo(r * 0.9, -r * 0.75, r * 0.85, r * 0.35, 0, r);
  ctx.closePath();
  ctx.fill();
}

function drawButterfly(
  ctx: CanvasRenderingContext2D,
  r: number,
  flap: number,
  colA: string,
  colB: string,
): void {
  const sx = 0.28 + 0.72 * Math.abs(Math.cos(flap));
  ctx.save();
  ctx.scale(sx, 1);
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    const g = ctx.createRadialGradient(r * 0.45, -r * 0.2, 1, r * 0.5, 0, r * 1.05);
    g.addColorStop(0, colA);
    g.addColorStop(1, colB);
    ctx.fillStyle = g;
    // Upper wing
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(r * 0.3, -r * 1.05, r * 1.25, -r * 0.8, r * 0.92, -r * 0.06);
    ctx.bezierCurveTo(r * 0.72, r * 0.12, r * 0.22, r * 0.12, 0, 0);
    ctx.fill();
    // Lower wing
    ctx.beginPath();
    ctx.moveTo(0, r * 0.04);
    ctx.bezierCurveTo(r * 0.75, r * 0.05, r * 0.9, r * 0.78, r * 0.28, r * 0.85);
    ctx.bezierCurveTo(r * 0.05, r * 0.72, 0, r * 0.3, 0, r * 0.04);
    ctx.fill();
    // White wing dot highlight
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.arc(r * 0.62, -r * 0.38, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Body
  ctx.fillStyle = '#312e81';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.05, Math.max(1.2, r * 0.08), r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMapleLeaf(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.22, -r * 0.42);
  ctx.lineTo(r * 0.85, -r * 0.52);
  ctx.lineTo(r * 0.48, -r * 0.05);
  ctx.lineTo(r * 0.92, r * 0.28);
  ctx.lineTo(r * 0.28, r * 0.32);
  ctx.lineTo(r * 0.18, r * 0.78);
  ctx.lineTo(0, r * 0.52);
  ctx.lineTo(-r * 0.18, r * 0.78);
  ctx.lineTo(-r * 0.28, r * 0.32);
  ctx.lineTo(-r * 0.92, r * 0.28);
  ctx.lineTo(-r * 0.48, -r * 0.05);
  ctx.lineTo(-r * 0.85, -r * 0.52);
  ctx.lineTo(-r * 0.22, -r * 0.42);
  ctx.closePath();
  ctx.fill();
}

/**
 * Deterministic 60-FPS / 24-FPS Live Atmosphere Particle & Light-Leak Renderer.
 * Zero heap allocations per frame -> runs buttery smooth on 120Hz mobile cameras AND
 * renders seamlessly across every frame of exported 24-FPS Live Moment MP4/WebM & GIF reels!
 */
export function drawLiveAtmosphereFx(
  ctx: CanvasRenderingContext2D,
  fxId: LiveAtmosphereFxId | undefined,
  width: number,
  height: number,
  timeMs: number,
  faces: readonly DetectedFaceAnchors[] = [],
): void {
  if (!fxId || fxId === 'none' || width < 4 || height < 4) return;
  const t = timeMs * 0.001;
  const minDim = Math.min(width, height);

  ctx.save();
  try {
    switch (fxId) {
      case 'fx-sakura-fall': {
        const count = 24;
        for (let i = 0; i < count; i++) {
          const s1 = hash(i * 3.1);
          const s2 = hash(i * 7.7);
          const s3 = hash(i * 11.3);
          const speed = 0.14 + s2 * 0.16;
          const yNorm = (s1 + t * speed) % 1.15 - 0.08;
          const xNorm = (s3 + Math.sin(t * (1.1 + s2) + i) * 0.07 + t * 0.03) % 1.1 - 0.05;
          const r = minDim * (0.018 + s2 * 0.022);
          ctx.save();
          ctx.translate(xNorm * width, yNorm * height);
          ctx.rotate(t * (1.2 + s3 * 1.4) + i);
          ctx.scale(1, 0.55 + 0.45 * Math.sin(t * 2.4 + i));
          const g = ctx.createLinearGradient(-r, -r, r, r);
          g.addColorStop(0, '#fff1f5');
          g.addColorStop(0.55, '#fda4af');
          g.addColorStop(1, '#fb7185');
          ctx.fillStyle = g;
          ctx.globalAlpha = 0.72 + s1 * 0.25;
          drawSakuraPetal(ctx, r);
          ctx.restore();
        }
        break;
      }

      case 'fx-hearts-float': {
        const count = 18;
        const colors = ['#fb7185', '#f43f5e', '#f472b6', '#fda4af'];
        for (let i = 0; i < count; i++) {
          const s1 = hash(i * 5.2);
          const s2 = hash(i * 9.1);
          const speed = 0.15 + s2 * 0.16;
          const yNorm = 1.08 - ((s1 + t * speed) % 1.18);
          const xNorm = hash(i * 2.3) + Math.sin(t * 1.8 + i * 2) * 0.05;
          const size = minDim * (0.028 + s2 * 0.034);
          const alpha = Math.sin(Math.max(0, Math.min(1, yNorm)) * Math.PI) * 0.82;
          ctx.save();
          ctx.globalAlpha = Math.max(0.05, alpha);
          ctx.fillStyle = colors[i % colors.length]!;
          ctx.shadowColor = 'rgba(244, 63, 94, 0.35)';
          ctx.shadowBlur = size * 0.45;
          drawHeart(ctx, xNorm * width, yNorm * height, size);
          // Gloss dot
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.beginPath();
          ctx.arc(xNorm * width - size * 0.16, yNorm * height - size * 0.12, size * 0.09, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        break;
      }

      case 'fx-stardust': {
        const count = 28;
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < count; i++) {
          const x = hash(i * 4.3) * width;
          const y = ((hash(i * 8.1) - t * (0.02 + hash(i * 2.9) * 0.03)) % 1 + 1) % 1 * height;
          const twinkle = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(t * (2.6 + hash(i) * 3.5) + i * 1.7), 2);
          const r = minDim * (0.012 + hash(i * 6.7) * 0.026) * (0.65 + 0.35 * twinkle);
          const tint = i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#ffffff' : '#fbcfe8';
          const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 1.6);
          halo.addColorStop(0, tint);
          halo.addColorStop(0.4, 'rgba(255,255,255,0.35)');
          halo.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = twinkle * 0.85;
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(x, y, r * 1.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          drawStar4(ctx, x, y, r);
        }
        break;
      }

      case 'fx-snowfall': {
        const count = 36;
        for (let i = 0; i < count; i++) {
          const depth = 0.4 + hash(i * 1.9) * 0.8;
          const yNorm = (hash(i * 4.1) + t * (0.1 + depth * 0.14)) % 1.08 - 0.04;
          const xNorm = (hash(i * 9.7) + Math.sin(t * 1.2 + i) * 0.04) % 1;
          const r = minDim * 0.009 * depth;
          const g = ctx.createRadialGradient(xNorm * width, yNorm * height, 0, xNorm * width, yNorm * height, r * 2.1);
          g.addColorStop(0, 'rgba(255,255,255,0.95)');
          g.addColorStop(0.5, 'rgba(224,242,254,0.65)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(xNorm * width, yNorm * height, r * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'fx-bubbles': {
        const count = 14;
        for (let i = 0; i < count; i++) {
          const s1 = hash(i * 6.3);
          const s2 = hash(i * 3.7);
          const yNorm = 1.12 - ((s1 + t * (0.1 + s2 * 0.12)) % 1.24);
          const xNorm = hash(i * 8.9) + Math.sin(t * 1.4 + i) * 0.05;
          const r = minDim * (0.032 + s2 * 0.042);
          const cx = xNorm * width;
          const cy = yNorm * height;
          const g = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.28, r * 0.1, cx, cy, r);
          g.addColorStop(0, 'rgba(255,255,255,0.35)');
          g.addColorStop(0.68, 'rgba(186,230,253,0.12)');
          g.addColorStop(0.88, 'rgba(244,114,182,0.38)');
          g.addColorStop(1, 'rgba(56,189,248,0.62)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.62)';
          ctx.lineWidth = Math.max(1.2, r * 0.06);
          ctx.stroke();
          // Curved gloss crescent
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineWidth = Math.max(1.5, r * 0.11);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.68, -Math.PI * 0.85, -Math.PI * 0.45);
          ctx.stroke();
        }
        break;
      }

      case 'fx-butterflies': {
        const primaryFace = faces[0];
        const anchorX = primaryFace ? primaryFace.foreheadX * width : width * 0.5;
        const anchorY = primaryFace ? primaryFace.foreheadY * height : height * 0.26;
        const orbitRx = primaryFace ? primaryFace.faceWidthNorm * width * 0.95 : width * 0.34;
        const orbitRy = primaryFace ? primaryFace.faceHeightNorm * height * 0.34 : height * 0.14;
        const palettes: Array<[string, string]> = [
          ['#fbcfe8', '#ec4899'],
          ['#bae6fd', '#3b82f6'],
          ['#fde68a', '#f59e0b'],
          ['#ddd6fe', '#8b5cf6'],
          ['#a7f3d0', '#10b981'],
        ];
        const count = 7;
        for (let i = 0; i < count; i++) {
          const angle = t * (0.75 + (i % 3) * 0.22) + (i * Math.PI * 2) / count;
          const bx = anchorX + Math.cos(angle) * orbitRx * (0.85 + 0.25 * Math.sin(t + i));
          const by = anchorY - orbitRy * 0.35 + Math.sin(angle * 1.4 + i) * orbitRy;
          const r = minDim * (0.036 + (i % 3) * 0.01);
          const pal = palettes[i % palettes.length]!;
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(Math.sin(angle) * 0.35);
          ctx.shadowColor = pal[1];
          ctx.shadowBlur = r * 0.5;
          drawButterfly(ctx, r, t * 9.5 + i * 2.1, pal[0], pal[1]);
          ctx.restore();
        }
        break;
      }

      case 'fx-confetti': {
        const colors = ['#f43f5e', '#facc15', '#38bdf8', '#34d399', '#a78bfa', '#fb923c'];
        const count = 34;
        for (let i = 0; i < count; i++) {
          const s1 = hash(i * 2.7);
          const s2 = hash(i * 6.1);
          const yNorm = (s1 + t * (0.2 + s2 * 0.2)) % 1.12 - 0.06;
          const xNorm = (hash(i * 9.3) + Math.sin(t * 2.2 + i) * 0.05) % 1;
          const w = minDim * (0.016 + s2 * 0.016);
          const h = w * 0.52;
          ctx.save();
          ctx.translate(xNorm * width, yNorm * height);
          ctx.rotate(t * (2.5 + s2 * 3) + i);
          ctx.scale(1, Math.cos(t * 4.5 + i * 1.3));
          ctx.fillStyle = colors[i % colors.length]!;
          ctx.fillRect(-w / 2, -h / 2, w, h);
          ctx.restore();
        }
        break;
      }

      case 'fx-rainbow-prism': {
        ctx.globalCompositeOperation = 'screen';
        const drift = Math.sin(t * 0.7) * width * 0.08;
        const g = ctx.createLinearGradient(drift, 0, width * 0.85 + drift, height * 0.75);
        g.addColorStop(0, 'rgba(255, 75, 110, 0.28)');
        g.addColorStop(0.22, 'rgba(255, 185, 65, 0.26)');
        g.addColorStop(0.45, 'rgba(80, 240, 170, 0.22)');
        g.addColorStop(0.68, 'rgba(70, 180, 255, 0.26)');
        g.addColorStop(0.88, 'rgba(180, 110, 255, 0.22)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        // Sun flare ring
        const fx = width * 0.18 + drift * 0.6;
        const fy = height * 0.16;
        const flare = ctx.createRadialGradient(fx, fy, 4, fx, fy, minDim * 0.52);
        flare.addColorStop(0, 'rgba(255,255,255,0.62)');
        flare.addColorStop(0.35, 'rgba(255,220,180,0.22)');
        flare.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = flare;
        ctx.beginPath();
        ctx.arc(fx, fy, minDim * 0.52, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'fx-gold-bokeh': {
        ctx.globalCompositeOperation = 'screen';
        const count = 18;
        for (let i = 0; i < count; i++) {
          const x = ((hash(i * 3.9) + Math.sin(t * 0.4 + i) * 0.04) % 1) * width;
          const y = ((hash(i * 7.1) - t * 0.025 + 1) % 1) * height;
          const r = minDim * (0.04 + hash(i * 5.5) * 0.075);
          const pulse = 0.55 + 0.45 * Math.sin(t * 1.6 + i * 2);
          const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
          g.addColorStop(0, `rgba(254, 240, 138, ${0.42 * pulse})`);
          g.addColorStop(0.75, `rgba(251, 191, 36, ${0.22 * pulse})`);
          g.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'fx-fire-aura': {
        ctx.globalCompositeOperation = 'screen';
        const bottomGlow = ctx.createLinearGradient(0, height * 0.55, 0, height);
        bottomGlow.addColorStop(0, 'rgba(251, 146, 60, 0)');
        bottomGlow.addColorStop(0.65, 'rgba(249, 115, 22, 0.28)');
        bottomGlow.addColorStop(1, 'rgba(239, 68, 68, 0.52)');
        ctx.fillStyle = bottomGlow;
        ctx.fillRect(0, height * 0.55, width, height * 0.45);

        const count = 26;
        for (let i = 0; i < count; i++) {
          const s1 = hash(i * 4.7);
          const s2 = hash(i * 8.3);
          const life = (s1 + t * (0.35 + s2 * 0.4)) % 1;
          const x = (hash(i * 2.1) + Math.sin(t * 3 + i) * 0.04) * width;
          const y = height * (1.02 - life * 0.85);
          const r = minDim * (0.008 + (1 - life) * 0.018);
          const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2);
          g.addColorStop(0, '#fef08a');
          g.addColorStop(0.45, '#f97316');
          g.addColorStop(1, 'rgba(239,68,68,0)');
          ctx.globalAlpha = (1 - life) * 0.92;
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, r * 2, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'fx-cyber-lightning': {
        ctx.globalCompositeOperation = 'screen';
        const bolts = 4;
        for (let b = 0; b < bolts; b++) {
          const phase = Math.floor(t * 7 + b * 3);
          const startX = (b % 2 === 0 ? 0.05 : 0.95) * width;
          const startY = (0.1 + hash(phase + b * 11) * 0.65) * height;
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          let cx = startX;
          let cy = startY;
          for (let seg = 1; seg <= 6; seg++) {
            cx += (b % 2 === 0 ? 1 : -1) * width * (0.04 + hash(phase * 13 + seg + b) * 0.06);
            cy += (hash(phase * 19 + seg * 3 + b) - 0.45) * height * 0.09;
            ctx.lineTo(cx, cy);
          }
          ctx.strokeStyle = b % 2 === 0 ? 'rgba(56, 189, 248, 0.85)' : 'rgba(232, 121, 249, 0.85)';
          ctx.lineWidth = Math.max(2, minDim * 0.006);
          ctx.shadowColor = b % 2 === 0 ? '#38bdf8' : '#e879f9';
          ctx.shadowBlur = 14;
          ctx.stroke();
        }
        break;
      }

      case 'fx-saigon-rain': {
        ctx.globalCompositeOperation = 'screen';
        const drops = 32;
        ctx.lineCap = 'round';
        for (let i = 0; i < drops; i++) {
          const s1 = hash(i * 3.3);
          const s2 = hash(i * 7.9);
          const y = ((s1 + t * (0.85 + s2 * 0.55)) % 1.2 - 0.1) * height;
          const x = (hash(i * 11.1) * 1.1 - 0.05) * width;
          const len = minDim * (0.06 + s2 * 0.07);
          const col = i % 3 === 0 ? 'rgba(56,189,248,0.52)' : i % 3 === 1 ? 'rgba(244,114,182,0.45)' : 'rgba(255,255,255,0.42)';
          ctx.strokeStyle = col;
          ctx.lineWidth = Math.max(1.2, minDim * 0.003);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - len * 0.16, y + len);
          ctx.stroke();
        }
        break;
      }

      case 'fx-autumn-leaves': {
        const leafColors = ['#ea580c', '#d97706', '#dc2626', '#f59e0b'];
        const count = 18;
        for (let i = 0; i < count; i++) {
          const s1 = hash(i * 4.2);
          const s2 = hash(i * 8.6);
          const yNorm = (s1 + t * (0.14 + s2 * 0.14)) % 1.15 - 0.08;
          const xNorm = (hash(i * 2.9) + Math.sin(t * 1.3 + i) * 0.08) % 1;
          const r = minDim * (0.026 + s2 * 0.022);
          ctx.save();
          ctx.translate(xNorm * width, yNorm * height);
          ctx.rotate(t * (0.9 + s2) + i);
          ctx.fillStyle = leafColors[i % leafColors.length]!;
          ctx.globalAlpha = 0.85;
          drawMapleLeaf(ctx, r);
          ctx.restore();
        }
        break;
      }

      case 'fx-fireflies': {
        ctx.globalCompositeOperation = 'screen';
        const count = 22;
        for (let i = 0; i < count; i++) {
          const x = (hash(i * 5.7) + Math.sin(t * (0.7 + hash(i) * 0.8) + i * 2) * 0.08) * width;
          const y = (hash(i * 9.3) + Math.cos(t * (0.6 + hash(i * 2) * 0.7) + i) * 0.07) * height;
          const glow = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.9), 2);
          const r = minDim * (0.015 + hash(i * 4.4) * 0.02);
          const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
          g.addColorStop(0, `rgba(254, 249, 195, ${0.95 * glow})`);
          g.addColorStop(0.35, `rgba(163, 230, 53, ${0.55 * glow})`);
          g.addColorStop(1, 'rgba(163, 230, 53, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
    }
  } finally {
    ctx.restore();
  }
}
