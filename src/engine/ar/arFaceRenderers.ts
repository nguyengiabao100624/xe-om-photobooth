import { drawLiveAtmosphereFx } from '@/engine/ar/arLiveFxRenderer';
import type { ArEffectSpec, DetectedFaceAnchors, LiveAtmosphereFxId } from '@/engine/ar/arTypes';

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

function drawHeartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  const s = size * 0.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.72);
  ctx.bezierCurveTo(cx - s * 1.25, cy - s * 0.12, cx - s * 0.78, cy - s * 1.06, cx, cy - s * 0.34);
  ctx.bezierCurveTo(cx + s * 0.78, cy - s * 1.06, cx + s * 1.25, cy - s * 0.12, cx, cy + s * 0.72);
  ctx.closePath();
}

function drawStar5Path(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerR: number, innerR: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawGlossyHelmet(
  ctx: CanvasRenderingContext2D,
  w: number,
  spec: ArEffectSpec,
  timeMs: number,
): void {
  const r = w * 0.54;
  // 3D Spherical Helmet Dome
  const domeGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.58, r * 0.08, 0, -r * 0.2, r * 1.12);
  domeGrad.addColorStop(0, '#ffffff');
  domeGrad.addColorStop(0.18, spec.primary);
  domeGrad.addColorStop(0.82, spec.primary);
  domeGrad.addColorStop(1, spec.secondary);
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.arc(0, r * 0.06, r, Math.PI * 1.04, -Math.PI * 0.04);
  ctx.quadraticCurveTo(r * 1.02, r * 0.24, r * 0.86, r * 0.24);
  ctx.lineTo(-r * 0.86, r * 0.24);
  ctx.quadraticCurveTo(-r * 1.02, r * 0.24, -r, r * 0.06);
  ctx.closePath();
  ctx.fill();

  // Center racing stripe
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(-r * 0.13, -r * 1.05, r * 0.26, r * 1.25);
  if (spec.variant === 'gold-racing') {
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#0f172a' : '#ffffff';
      ctx.fillRect(-r * 0.12, -r + i * r * 0.17, r * 0.12, r * 0.17);
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#0f172a';
      ctx.fillRect(0, -r + i * r * 0.17, r * 0.12, r * 0.17);
    }
  }
  ctx.restore();

  // Glossy specular dome crescent reflection
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.44, r * 0.26, r * 0.11, -0.45, 0, Math.PI * 2);
  ctx.fill();

  // Rubber rim seal
  ctx.strokeStyle = spec.secondary;
  ctx.lineWidth = Math.max(2.5, r * 0.055);
  ctx.beginPath();
  ctx.moveTo(-r * 0.94, r * 0.18);
  ctx.quadraticCurveTo(0, r * 0.02, r * 0.94, r * 0.18);
  ctx.stroke();

  // Translucent smoked glass flip-down visor with diagonal specular gleam!
  const visorGrad = ctx.createLinearGradient(-r * 0.78, 0, r * 0.78, r * 0.44);
  visorGrad.addColorStop(0, 'rgba(15, 23, 42, 0.86)');
  visorGrad.addColorStop(0.45, 'rgba(30, 41, 59, 0.68)');
  visorGrad.addColorStop(1, 'rgba(15, 23, 42, 0.88)');
  ctx.fillStyle = visorGrad;
  ctx.beginPath();
  ctx.roundRect(-r * 0.74, -r * 0.18, r * 1.48, r * 0.42, r * 0.16);
  ctx.fill();
  ctx.strokeStyle = spec.accent;
  ctx.lineWidth = Math.max(1.8, r * 0.032);
  ctx.stroke();

  // Animated visor shine sweep
  const sweep = ((timeMs * 0.0005) % 1.8) - 0.9;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-r * 0.74, -r * 0.18, r * 1.48, r * 0.42, r * 0.16);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.24)';
  ctx.beginPath();
  ctx.moveTo(r * sweep - r * 0.18, -r * 0.25);
  ctx.lineTo(r * sweep + r * 0.06, -r * 0.25);
  ctx.lineTo(r * sweep - r * 0.16, r * 0.35);
  ctx.lineTo(r * sweep - r * 0.4, r * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Metallic 5★ badge on visor forehead
  ctx.fillStyle = spec.accent;
  ctx.font = `900 ${Math.max(11, Math.round(r * 0.24))}px "JetBrains Mono", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('5★', 0, r * 0.04);
}

function drawNonLa(ctx: CanvasRenderingContext2D, w: number, spec: ArEffectSpec): void {
  const halfW = w * 0.95;
  const coneH = w * 0.66;
  const g = ctx.createLinearGradient(-halfW, 0, halfW, -coneH * 0.2);
  g.addColorStop(0, '#d97706');
  g.addColorStop(0.28, spec.primary);
  g.addColorStop(0.55, '#fef3c7');
  g.addColorStop(1, '#b45309');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -coneH);
  ctx.quadraticCurveTo(halfW * 0.56, -coneH * 0.35, halfW, coneH * 0.14);
  ctx.quadraticCurveTo(0, coneH * 0.32, -halfW, coneH * 0.14);
  ctx.quadraticCurveTo(-halfW * 0.56, -coneH * 0.35, 0, -coneH);
  ctx.closePath();
  ctx.fill();

  // Woven bamboo horizontal rings + radial ribs
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(146, 64, 14, 0.34)';
  ctx.lineWidth = Math.max(1, w * 0.009);
  for (let i = 1; i <= 7; i++) {
    const t = i / 7.5;
    const y = -coneH + coneH * 1.15 * t;
    const rw = halfW * t * 1.05;
    ctx.beginPath();
    ctx.moveTo(-rw, y);
    ctx.quadraticCurveTo(0, y + coneH * 0.13 * t, rw, y);
    ctx.stroke();
  }
  for (let a = -6; a <= 6; a++) {
    ctx.beginPath();
    ctx.moveTo(0, -coneH);
    ctx.lineTo((a / 6) * halfW, coneH * 0.25);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp woven outer rim
  ctx.strokeStyle = spec.secondary;
  ctx.lineWidth = Math.max(2, w * 0.02);
  ctx.beginPath();
  ctx.moveTo(-halfW, coneH * 0.14);
  ctx.quadraticCurveTo(0, coneH * 0.32, halfW, coneH * 0.14);
  ctx.stroke();

  // Silky crimson Vietnamese chin-ribbon loops peeking from both sides
  ctx.strokeStyle = spec.accent;
  ctx.lineWidth = Math.max(2.2, w * 0.026);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-halfW * 0.42, coneH * 0.22);
  ctx.quadraticCurveTo(-halfW * 0.5, coneH * 0.72, -halfW * 0.28, coneH * 1.05);
  ctx.moveTo(halfW * 0.42, coneH * 0.22);
  ctx.quadraticCurveTo(halfW * 0.5, coneH * 0.72, halfW * 0.28, coneH * 1.05);
  ctx.stroke();
}

function drawStudioGlasses(
  ctx: CanvasRenderingContext2D,
  eyeDist: number,
  spec: ArEffectSpec,
  timeMs: number,
): void {
  const halfSpan = eyeDist * 0.56;
  const lensW = eyeDist * 0.86;
  const lensH = lensW * 0.62;
  const lineW = Math.max(2.2, eyeDist * 0.075);

  if (spec.variant === 'cyber-visor') {
    // Sleek wrap-around neon holographic visor with live laser sweep!
    const vw = eyeDist * 2.18;
    const vh = eyeDist * 0.74;
    const vg = ctx.createLinearGradient(-vw * 0.5, -vh * 0.5, vw * 0.5, vh * 0.5);
    vg.addColorStop(0, 'rgba(56, 189, 248, 0.52)');
    vg.addColorStop(0.5, 'rgba(168, 85, 247, 0.58)');
    vg.addColorStop(1, 'rgba(236, 72, 153, 0.52)');
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.moveTo(-vw * 0.5, -vh * 0.36);
    ctx.quadraticCurveTo(0, -vh * 0.54, vw * 0.5, -vh * 0.36);
    ctx.lineTo(vw * 0.44, vh * 0.34);
    ctx.quadraticCurveTo(vw * 0.14, vh * 0.46, 0, vh * 0.16);
    ctx.quadraticCurveTo(-vw * 0.14, vh * 0.46, -vw * 0.44, vh * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = spec.accent;
    ctx.lineWidth = lineW * 0.9;
    ctx.shadowColor = spec.primary;
    ctx.shadowBlur = 14;
    ctx.stroke();

    // Animated scanning neon beam inside visor
    const scanX = Math.sin(timeMs * 0.004) * vw * 0.42;
    ctx.save();
    ctx.clip();
    const beam = ctx.createLinearGradient(scanX - vw * 0.12, 0, scanX + vw * 0.12, 0);
    beam.addColorStop(0, 'rgba(255,255,255,0)');
    beam.addColorStop(0.5, 'rgba(255,255,255,0.85)');
    beam.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(scanX - vw * 0.12, -vh, vw * 0.24, vh * 2);
    ctx.restore();
    return;
  }

  if (spec.variant === 'pixel') {
    const px = Math.max(2, eyeDist * 0.11);
    const drawPixelLens = (ox: number) => {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(ox - px * 4, -px * 2, px * 8, px * 1.1);
      ctx.fillRect(ox - px * 3, -px, px * 6, px * 1.1);
      ctx.fillRect(ox - px * 2, 0, px * 4, px * 1.1);
      ctx.fillRect(ox - px, px, px * 2, px * 1.1);
      // Iconic white specular pixel bars
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox - px * 2.6, -px * 1.5, px * 0.9, px * 0.9);
      ctx.fillRect(ox - px * 1.5, -px * 0.5, px * 0.9, px * 0.9);
      ctx.fillRect(ox + px * 0.2, -px * 1.5, px * 0.9, px * 0.9);
    };
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-eyeDist * 1.1, -px * 2.2, eyeDist * 2.2, px * 0.95);
    drawPixelLens(-halfSpan);
    drawPixelLens(halfSpan);
    return;
  }

  // Bridge bar
  ctx.strokeStyle = spec.primary;
  ctx.lineWidth = lineW;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-halfSpan + lensW * 0.34, -lensH * 0.12);
  ctx.quadraticCurveTo(0, -lensH * 0.32, halfSpan - lensW * 0.34, -lensH * 0.12);
  ctx.stroke();
  if (spec.variant === 'aviator') {
    ctx.beginPath();
    ctx.moveTo(-halfSpan + lensW * 0.28, -lensH * 0.36);
    ctx.lineTo(halfSpan - lensW * 0.28, -lensH * 0.36);
    ctx.stroke();
  }

  // Draw left & right glossy lenses with realistic gradient + diagonal highlight reflection
  for (const dir of [-1, 1]) {
    const cx = dir * halfSpan;
    ctx.save();
    ctx.beginPath();
    if (spec.variant === 'heart') {
      drawHeartPath(ctx, cx, 0, lensW * 1.12);
    } else if (spec.variant === 'star') {
      drawStar5Path(ctx, cx, 0, lensW * 0.62, lensW * 0.29);
    } else if (spec.variant === 'round-wire') {
      ctx.arc(cx, 0, lensW * 0.48, 0, Math.PI * 2);
    } else if (spec.variant === 'cateye') {
      ctx.moveTo(cx - dir * lensW * 0.45, -lensH * 0.2);
      ctx.quadraticCurveTo(cx, -lensH * 0.42, cx + dir * lensW * 0.6, -lensH * 0.62);
      ctx.quadraticCurveTo(cx + dir * lensW * 0.56, lensH * 0.44, cx, lensH * 0.52);
      ctx.quadraticCurveTo(cx - dir * lensW * 0.46, lensH * 0.46, cx - dir * lensW * 0.45, -lensH * 0.2);
      ctx.closePath();
    } else if (spec.variant === 'aviator') {
      ctx.moveTo(cx - dir * lensW * 0.44, -lensH * 0.42);
      ctx.lineTo(cx + dir * lensW * 0.48, -lensH * 0.42);
      ctx.quadraticCurveTo(cx + dir * lensW * 0.58, lensH * 0.62, cx + dir * lensW * 0.08, lensH * 0.66);
      ctx.quadraticCurveTo(cx - dir * lensW * 0.48, lensH * 0.56, cx - dir * lensW * 0.44, -lensH * 0.42);
      ctx.closePath();
    } else if (spec.variant === 'butterfly') {
      ctx.moveTo(cx - dir * lensW * 0.42, -lensH * 0.14);
      ctx.bezierCurveTo(cx - dir * lensW * 0.1, -lensH * 0.72, cx + dir * lensW * 0.72, -lensH * 0.8, cx + dir * lensW * 0.54, 0);
      ctx.bezierCurveTo(cx + dir * lensW * 0.62, lensH * 0.68, cx - dir * lensW * 0.28, lensH * 0.64, cx - dir * lensW * 0.42, -lensH * 0.14);
      ctx.closePath();
    } else if (spec.variant === 'retro-white') {
      ctx.ellipse(cx, 0, lensW * 0.48, lensH * 0.58, 0, 0, Math.PI * 2);
    } else {
      // Sleek sculpted Y2K wrap-around shield lens
      ctx.roundRect(cx - lensW * 0.5, -lensH * 0.45, lensW, lensH * 0.92, lensH * 0.36);
    }

    // Realistic translucent tinted lens fill so user's eyes subtly show through!
    const lensGrad = ctx.createLinearGradient(cx - lensW * 0.4, -lensH * 0.5, cx + lensW * 0.4, lensH * 0.5);
    if (spec.variant === 'round-wire') {
      lensGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
      lensGrad.addColorStop(1, 'rgba(186,230,253,0.12)');
    } else if (spec.variant === 'y2k-pink' || spec.variant === 'heart') {
      lensGrad.addColorStop(0, 'rgba(244, 63, 94, 0.58)');
      lensGrad.addColorStop(1, 'rgba(251, 113, 133, 0.36)');
    } else if (spec.variant === 'aviator') {
      lensGrad.addColorStop(0, 'rgba(15, 118, 110, 0.68)');
      lensGrad.addColorStop(1, 'rgba(217, 119, 6, 0.44)');
    } else if (spec.variant === 'star') {
      lensGrad.addColorStop(0, 'rgba(250, 204, 21, 0.62)');
      lensGrad.addColorStop(1, 'rgba(249, 115, 22, 0.42)');
    } else if (spec.variant === 'butterfly') {
      lensGrad.addColorStop(0, 'rgba(192, 132, 252, 0.56)');
      lensGrad.addColorStop(1, 'rgba(244, 114, 182, 0.42)');
    } else {
      lensGrad.addColorStop(0, 'rgba(15, 23, 42, 0.84)');
      lensGrad.addColorStop(0.5, 'rgba(30, 41, 59, 0.64)');
      lensGrad.addColorStop(1, 'rgba(15, 23, 42, 0.78)');
    }
    ctx.fillStyle = lensGrad;
    ctx.fill();

    // Diagonal glass specular gleam
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.beginPath();
    ctx.moveTo(cx - lensW * 0.35, -lensH);
    ctx.lineTo(cx - lensW * 0.1, -lensH);
    ctx.lineTo(cx - lensW * 0.45, lensH);
    ctx.lineTo(cx - lensW * 0.7, lensH);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(cx + lensW * 0.04, -lensH);
    ctx.lineTo(cx + lensW * 0.16, -lensH);
    ctx.lineTo(cx - lensW * 0.18, lensH);
    ctx.lineTo(cx - lensW * 0.3, lensH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Rim stroke
    ctx.strokeStyle = spec.primary;
    ctx.lineWidth = spec.variant === 'retro-white' ? lineW * 1.9 : spec.variant === 'round-wire' ? lineW * 0.65 : lineW;
    ctx.stroke();
    ctx.restore();
  }
}

function drawPlushEars(
  ctx: CanvasRenderingContext2D,
  faceW: number,
  spec: ArEffectSpec,
  timeMs: number,
): void {
  const t = timeMs * 0.001;
  const sway = Math.sin(t * 3.4) * 0.08;

  if (spec.variant === 'deer') {
    // Velvet branched deer antlers + cute wildflowers
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * faceW * 0.3, -faceW * 0.06);
      ctx.scale(dir, 1);
      ctx.strokeStyle = spec.primary;
      ctx.lineWidth = Math.max(4, faceW * 0.075);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(faceW * 0.16, -faceW * 0.25, faceW * 0.28, -faceW * 0.62);
      ctx.moveTo(faceW * 0.14, -faceW * 0.24);
      ctx.lineTo(faceW * 0.04, -faceW * 0.5);
      ctx.moveTo(faceW * 0.22, -faceW * 0.42);
      ctx.lineTo(faceW * 0.42, -faceW * 0.52);
      ctx.stroke();
      // Tiny blossom at antler base
      ctx.fillStyle = spec.accent;
      ctx.beginPath();
      ctx.arc(faceW * 0.04, -faceW * 0.04, faceW * 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(faceW * 0.04, -faceW * 0.04, faceW * 0.028, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  for (const dir of [-1, 1]) {
    ctx.save();
    const isBunny = spec.variant.startsWith('bunny');
    const isBear = spec.variant === 'bear' || spec.variant === 'panda' || spec.variant === 'koala';
    const isPuppy = spec.variant === 'puppy';
    const offsetX = dir * faceW * (isPuppy ? 0.52 : 0.36);
    const offsetY = isPuppy ? faceW * 0.16 : -faceW * 0.04;
    ctx.translate(offsetX, offsetY);
    ctx.rotate(dir * (isBunny ? 0.14 + sway : isPuppy ? 0.28 + sway * 0.5 : 0.24) + sway * 0.4);

    if (isBear) {
      const r = faceW * (spec.variant === 'koala' ? 0.28 : 0.23);
      const og = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
      og.addColorStop(0, spec.primary);
      og.addColorStop(1, spec.accent);
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(0, -r * 0.5, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spec.secondary;
      ctx.beginPath();
      ctx.arc(0, -r * 0.46, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
    } else if (isPuppy) {
      // Soft floppy puppy ears
      const ew = faceW * 0.24;
      const eh = faceW * 0.54;
      const g = ctx.createLinearGradient(0, -eh * 0.2, 0, eh);
      g.addColorStop(0, spec.primary);
      g.addColorStop(1, '#78350f');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, eh * 0.35, ew, eh * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isBunny) {
      const ew = faceW * 0.18;
      const eh = faceW * (spec.variant === 'bunny-lop' ? 0.52 : 0.68);
      if (spec.variant === 'bunny-lop' && dir === 1) {
        ctx.rotate(0.55);
      }
      ctx.fillStyle = spec.primary;
      ctx.beginPath();
      ctx.ellipse(0, -eh * 0.52, ew, eh * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = Math.max(1.5, faceW * 0.015);
      ctx.stroke();
      const ig = ctx.createLinearGradient(0, -eh * 0.88, 0, -eh * 0.12);
      ig.addColorStop(0, spec.secondary);
      ig.addColorStop(1, 'rgba(255,255,255,0.2)');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.ellipse(0, -eh * 0.5, ew * 0.55, eh * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Plush layered Cat / Kitsune Fox ears!
      const ew = faceW * (spec.variant === 'fox' ? 0.27 : 0.24);
      const eh = faceW * (spec.variant === 'fox' ? 0.5 : 0.42);
      ctx.fillStyle = spec.variant === 'cat-calico' && dir === 1 ? spec.secondary : spec.primary;
      ctx.beginPath();
      ctx.moveTo(-ew, 0);
      ctx.quadraticCurveTo(-ew * 0.72, -eh * 0.82, 0, -eh);
      ctx.quadraticCurveTo(ew * 0.72, -eh * 0.82, ew, 0);
      ctx.quadraticCurveTo(0, ew * 0.22, -ew, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = Math.max(1.5, faceW * 0.014);
      ctx.stroke();

      // Gradient soft inner ear
      const ig = ctx.createLinearGradient(0, -eh * 0.75, 0, 0);
      ig.addColorStop(0, spec.secondary);
      ig.addColorStop(1, 'rgba(255,241,245,0.65)');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.moveTo(-ew * 0.55, -eh * 0.06);
      ctx.quadraticCurveTo(0, -eh * 0.78, ew * 0.55, -eh * 0.06);
      ctx.closePath();
      ctx.fill();

      // Kitsune red tip & golden bell, or silver earring on black cat!
      if (spec.variant === 'fox') {
        ctx.fillStyle = spec.secondary;
        ctx.beginPath();
        ctx.moveTo(-ew * 0.34, -eh * 0.65);
        ctx.lineTo(0, -eh);
        ctx.lineTo(ew * 0.34, -eh * 0.65);
        ctx.closePath();
        ctx.fill();
        if (dir === 1) {
          ctx.fillStyle = spec.accent;
          ctx.beginPath();
          ctx.arc(ew * 0.42, -eh * 0.14, faceW * 0.06, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (spec.variant === 'cat-black' && dir === 1) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = Math.max(2, faceW * 0.025);
        ctx.beginPath();
        ctx.arc(ew * 0.62, -eh * 0.38, faceW * 0.055, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawAnimalHood(ctx: CanvasRenderingContext2D, faceW: number, spec: ArEffectSpec): void {
  const r = faceW * 0.62;
  if (spec.variant === 'frog') {
    // Plush green frog beanie + two big 3D glossy eyes on top!
    const g = ctx.createLinearGradient(0, -r * 0.75, 0, r * 0.22);
    g.addColorStop(0, spec.primary);
    g.addColorStop(1, spec.secondary);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, r * 0.08, r * 0.92, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    for (const dir of [-1, 1]) {
      const ex = dir * r * 0.42;
      const ey = -r * 0.68;
      ctx.fillStyle = spec.primary;
      ctx.beginPath();
      ctx.arc(ex, ey, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, ey, r * 0.19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex + dir * r * 0.02, ey, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - r * 0.04, ey - r * 0.05, r * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (spec.variant === 'shark') {
    // Plush blue shark hood + white zig-zag teeth + dorsal fin!
    ctx.fillStyle = spec.secondary;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.18);
    ctx.quadraticCurveTo(r * 0.25, -r * 0.72, r * 0.18, -r * 0.55);
    ctx.lineTo(-r * 0.16, -r * 0.65);
    ctx.closePath();
    ctx.fill();
    const g = ctx.createRadialGradient(-r * 0.2, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#93c5fd');
    g.addColorStop(1, spec.primary);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, r * 0.12, r * 0.96, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    // Cute white teeth along front brow edge
    ctx.fillStyle = '#ffffff';
    for (let i = -3; i <= 3; i++) {
      const tx = i * r * 0.23;
      ctx.beginPath();
      ctx.moveTo(tx - r * 0.1, r * 0.1);
      ctx.lineTo(tx, r * 0.28);
      ctx.lineTo(tx + r * 0.1, r * 0.1);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Plump yellow duck sitting right on top of the head!
    const dr = faceW * 0.34;
    const g = ctx.createRadialGradient(-dr * 0.2, -dr * 0.85, dr * 0.1, 0, -dr * 0.5, dr);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(1, spec.primary);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -dr * 0.28, dr * 1.05, dr * 0.64, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -dr * 0.92, dr * 0.62, 0, Math.PI * 2);
    ctx.fill();
    // Orange beak
    ctx.fillStyle = spec.secondary;
    ctx.beginPath();
    ctx.ellipse(0, -dr * 0.84, dr * 0.28, dr * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    // Glossy eyes
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(dir * dr * 0.26, -dr * 1.0, dr * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(dir * dr * 0.24, -dr * 1.03, dr * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFashionHat(
  ctx: CanvasRenderingContext2D,
  faceW: number,
  spec: ArEffectSpec,
  timeMs: number,
): void {
  const r = faceW * 0.64;
  if (spec.variant === 'beret') {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.5, r * 0.1, 0, -r * 0.2, r * 1.15);
    g.addColorStop(0, spec.accent);
    g.addColorStop(0.25, spec.primary);
    g.addColorStop(1, spec.secondary);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(r * 0.08, -r * 0.26, r * 1.05, r * 0.5, -0.14, 0, Math.PI * 2);
    ctx.fill();
    // Beret stem
    ctx.strokeStyle = spec.secondary;
    ctx.lineWidth = Math.max(3, r * 0.06);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72);
    ctx.lineTo(-r * 0.08, -r * 0.9);
    ctx.stroke();
  } else if (spec.variant === 'beanie') {
    // Pom-pom
    ctx.fillStyle = spec.accent;
    ctx.beginPath();
    ctx.arc(0, -r * 0.92, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createLinearGradient(-r, -r, r, r * 0.2);
    g.addColorStop(0, spec.primary);
    g.addColorStop(1, spec.secondary);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, r * 0.04, r * 0.88, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    // Folded ribbed cuff
    ctx.fillStyle = spec.secondary;
    ctx.beginPath();
    ctx.roundRect(-r * 0.92, -r * 0.14, r * 1.84, r * 0.34, r * 0.14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = Math.max(1.5, r * 0.025);
    for (let x = -r * 0.78; x <= r * 0.78; x += r * 0.16) {
      ctx.beginPath();
      ctx.moveTo(x, -r * 0.12);
      ctx.lineTo(x, r * 0.18);
      ctx.stroke();
    }
  } else if (spec.variant === 'bucket') {
    ctx.fillStyle = spec.secondary;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.08, r * 1.18, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createLinearGradient(-r, -r * 0.7, r, 0);
    g.addColorStop(0, spec.accent);
    g.addColorStop(0.3, spec.primary);
    g.addColorStop(1, spec.secondary);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-r * 0.74, r * 0.04);
    ctx.lineTo(-r * 0.6, -r * 0.62);
    ctx.quadraticCurveTo(0, -r * 0.72, r * 0.6, -r * 0.62);
    ctx.lineTo(r * 0.74, r * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = Math.max(1.4, r * 0.02);
    ctx.beginPath();
    ctx.ellipse(0, r * 0.08, r * 1.02, r * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (spec.variant === 'cowboy') {
    ctx.fillStyle = spec.secondary;
    ctx.beginPath();
    ctx.moveTo(-r * 1.32, -r * 0.16);
    ctx.quadraticCurveTo(0, r * 0.34, r * 1.32, -r * 0.16);
    ctx.quadraticCurveTo(0, r * 0.08, -r * 1.32, -r * 0.16);
    ctx.fill();
    const g = ctx.createLinearGradient(0, -r * 0.9, 0, r * 0.1);
    g.addColorStop(0, spec.primary);
    g.addColorStop(1, spec.secondary);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-r * 0.68, 0);
    ctx.quadraticCurveTo(-r * 0.56, -r * 0.88, -r * 0.18, -r * 0.78);
    ctx.quadraticCurveTo(0, -r * 0.64, r * 0.18, -r * 0.78);
    ctx.quadraticCurveTo(r * 0.56, -r * 0.88, r * 0.68, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = spec.accent;
    ctx.fillRect(-r * 0.66, -r * 0.12, r * 1.32, r * 0.12);
  } else if (spec.variant === 'grad') {
    ctx.fillStyle = spec.secondary;
    ctx.fillRect(-r * 0.56, -r * 0.36, r * 1.12, r * 0.44);
    ctx.fillStyle = spec.primary;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.78);
    ctx.lineTo(r * 1.16, -r * 0.44);
    ctx.lineTo(0, -r * 0.12);
    ctx.lineTo(-r * 1.16, -r * 0.44);
    ctx.closePath();
    ctx.fill();
    // Swinging gold tassel!
    const swing = Math.sin(timeMs * 0.004) * r * 0.1;
    ctx.strokeStyle = spec.accent;
    ctx.lineWidth = Math.max(2.5, r * 0.045);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.44);
    ctx.lineTo(r * 0.82, -r * 0.36);
    ctx.lineTo(r * 0.86 + swing, r * 0.22);
    ctx.stroke();
    ctx.fillStyle = spec.accent;
    ctx.beginPath();
    ctx.arc(r * 0.86 + swing, r * 0.26, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.variant === 'birthday') {
    const g = ctx.createLinearGradient(-r * 0.55, 0, r * 0.55, -r * 1.1);
    g.addColorStop(0, spec.primary);
    g.addColorStop(0.55, spec.secondary);
    g.addColorStop(1, spec.accent);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, r * 0.12);
    ctx.lineTo(0, -r * 1.08);
    ctx.lineTo(r * 0.62, r * 0.12);
    ctx.closePath();
    ctx.fill();
    // Live flickering candle flame at peak!
    const flick = Math.sin(timeMs * 0.022) * r * 0.05;
    const fg = ctx.createRadialGradient(flick, -r * 1.24, 1, 0, -r * 1.22, r * 0.22);
    fg.addColorStop(0, '#ffffff');
    fg.addColorStop(0.45, '#fde047');
    fg.addColorStop(1, 'rgba(249,115,22,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(flick * 0.6, -r * 1.24, r * 0.14, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.variant === 'chef') {
    ctx.fillStyle = '#f8fafc';
    for (const [cx, cy, cr] of [
      [-r * 0.42, -r * 0.54, r * 0.42],
      [0, -r * 0.7, r * 0.48],
      [r * 0.42, -r * 0.54, r * 0.42],
    ]) {
      ctx.beginPath();
      ctx.arc(cx!, cy!, cr!, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(-r * 0.62, -r * 0.28, r * 1.24, r * 0.4, r * 0.1);
    ctx.fill();
  } else {
    // Star Wizard hat
    ctx.fillStyle = spec.secondary;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.08, r * 1.24, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createLinearGradient(0, -r * 1.3, 0, r * 0.1);
    g.addColorStop(0, spec.primary);
    g.addColorStop(1, spec.secondary);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, r * 0.04);
    ctx.quadraticCurveTo(-r * 0.2, -r * 0.8, r * 0.28, -r * 1.28);
    ctx.quadraticCurveTo(r * 0.25, -r * 0.5, r * 0.72, r * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = spec.accent;
    drawStar4(ctx, -r * 0.12, -r * 0.46, r * 0.16);
    drawStar4(ctx, r * 0.24, -r * 0.22, r * 0.11);
  }
}

function drawCrownOrTiara(
  ctx: CanvasRenderingContext2D,
  faceW: number,
  spec: ArEffectSpec,
  timeMs: number,
): void {
  const w = faceW * 0.88;
  const h = w * 0.52;
  const g = ctx.createLinearGradient(-w * 0.5, -h, w * 0.5, h * 0.2);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, spec.primary);
  g.addColorStop(0.7, spec.secondary);
  g.addColorStop(1, spec.primary);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-w * 0.48, h * 0.14);
  ctx.lineTo(-w * 0.54, -h * 0.62);
  ctx.lineTo(-w * 0.24, -h * 0.22);
  ctx.lineTo(0, -h * 0.94);
  ctx.lineTo(w * 0.24, -h * 0.22);
  ctx.lineTo(w * 0.54, -h * 0.62);
  ctx.lineTo(w * 0.48, h * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = Math.max(1.5, w * 0.02);
  ctx.stroke();

  // Jewels + twinkling diamond sparkle!
  for (const [jx, jy, jr] of [
    [0, -h * 0.26, w * 0.075],
    [-w * 0.26, -h * 0.06, w * 0.05],
    [w * 0.26, -h * 0.06, w * 0.05],
  ]) {
    ctx.fillStyle = spec.accent;
    ctx.beginPath();
    ctx.arc(jx!, jy!, jr!, 0, Math.PI * 2);
    ctx.fill();
  }
  const glint = 0.5 + 0.5 * Math.sin(timeMs * 0.008);
  ctx.fillStyle = '#ffffff';
  drawStar4(ctx, 0, -h * 0.94, w * 0.16 * (0.7 + 0.3 * glint));
}

function drawFlowerCrown(ctx: CanvasRenderingContext2D, faceW: number, spec: ArEffectSpec): void {
  const rx = faceW * 0.62;
  const ry = faceW * 0.18;
  // Soft green botanical vine arch
  ctx.strokeStyle = spec.accent;
  ctx.lineWidth = Math.max(3, faceW * 0.032);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 1.08, -Math.PI * 0.08);
  ctx.stroke();

  const count = spec.variant === 'laurel' ? 11 : 7;
  for (let i = 0; i < count; i++) {
    const a = Math.PI * 1.06 + (i / (count - 1)) * Math.PI * 0.88;
    const fx = Math.cos(a) * rx;
    const fy = Math.sin(a) * ry;
    const fr = faceW * (i === Math.floor(count / 2) ? 0.13 : 0.1);
    ctx.save();
    ctx.translate(fx, fy);
    if (spec.variant === 'laurel') {
      ctx.rotate(a + Math.PI * 0.5);
      ctx.fillStyle = spec.primary;
      ctx.beginPath();
      ctx.ellipse(0, -fr * 0.4, fr * 0.42, fr * 0.95, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (let p = 0; p < 5; p++) {
        ctx.save();
        ctx.rotate((p * Math.PI * 2) / 5);
        ctx.fillStyle = p % 2 === 0 ? spec.primary : spec.secondary;
        ctx.beginPath();
        ctx.ellipse(0, -fr * 0.55, fr * 0.38, fr * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, fr * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawMakeupOnFace(
  ctx: CanvasRenderingContext2D,
  face: DetectedFaceAnchors,
  spec: ArEffectSpec,
  width: number,
  height: number,
  timeMs: number,
): void {
  const lx = face.leftCheekX * width;
  const ly = face.leftCheekY * height;
  const rx = face.rightCheekX * width;
  const ry = face.rightCheekY * height;
  const nx = face.noseTipX * width;
  const ny = face.noseTipY * height;
  const nbx = face.noseBridgeX * width;
  const nby = face.noseBridgeY * height;
  const fw = face.faceWidthNorm * width;
  const blushR = Math.max(14, fw * 0.22);

  // Soft skin-blended cheek blush base for every makeup style except pure cyber lines
  if (spec.variant !== 'cyber-lines') {
    ctx.save();
    for (const [cx, cy] of [
      [lx, ly],
      [rx, ry],
    ]) {
      const g = ctx.createRadialGradient(cx!, cy!, 1, cx!, cy!, blushR);
      g.addColorStop(0, 'rgba(255, 96, 136, 0.40)');
      g.addColorStop(0.55, 'rgba(255, 130, 165, 0.18)');
      g.addColorStop(1, 'rgba(255, 130, 165, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx!, cy!, blushR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  switch (spec.variant) {
    case 'peach-sparkle': {
      // Subtle nose highlight + animated white stars
      const pulse = 0.78 + 0.22 * Math.sin(timeMs * 0.007);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      drawStar4(ctx, lx - blushR * 0.2, ly - blushR * 0.1, blushR * 0.28 * pulse);
      drawStar4(ctx, rx + blushR * 0.2, ry - blushR * 0.1, blushR * 0.28 * pulse);
      drawStar4(ctx, nx, ny - fw * 0.04, blushR * 0.18);
      break;
    }
    case 'igari': {
      // Iconic Korean/Japanese continuous drunk-blush band across nose bridge & cheeks
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.28)';
      ctx.lineWidth = blushR * 0.85;
      ctx.lineCap = 'round';
      ctx.filter = 'blur(8px)';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.quadraticCurveTo(nx, ny - fw * 0.03, rx, ry);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'freckles': {
      ctx.fillStyle = 'rgba(146, 64, 14, 0.55)';
      const dots = [
        [-0.22, 0.02], [-0.14, 0.06], [-0.07, 0.01], [0.06, 0.02], [0.14, 0.05], [0.22, 0.01],
        [-0.18, -0.04], [-0.02, -0.02], [0.18, -0.03], [0.02, 0.04],
      ];
      for (const [dx, dy] of dots) {
        ctx.beginPath();
        ctx.arc(nx + dx! * fw, ny + dy! * fw, Math.max(1.3, fw * 0.012), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'euphoria-gems': {
      // Shimmering crystal pearl arc under both eyes!
      const leX = face.leftEyeX * width;
      const leY = face.leftEyeY * height;
      const reX = face.rightEyeX * width;
      const reY = face.rightEyeY * height;
      const gemR = Math.max(2.2, fw * 0.022);
      for (const [ex, ey, dir] of [
        [leX, leY, -1],
        [reX, reY, 1],
      ]) {
        for (let i = -2; i <= 2; i++) {
          const gx = ex! + i * gemR * 2.5;
          const gy = ey! + fw * 0.085 + Math.abs(i) * gemR * 0.45 - (i === dir! * 2 ? gemR * 0.8 : 0);
          ctx.fillStyle = i % 2 === 0 ? '#ffffff' : spec.secondary;
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(gx, gy, gemR * (i === 0 ? 1.25 : 0.9), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'heart-cheeks': {
      ctx.fillStyle = spec.primary;
      drawHeartPath(ctx, lx, ly - blushR * 0.1, blushR * 0.45);
      ctx.fill();
      drawHeartPath(ctx, rx, ry - blushR * 0.1, blushR * 0.45);
      ctx.fill();
      break;
    }
    case 'butterfly-cheek': {
      for (const [cx, cy, tilt] of [
        [lx - blushR * 0.15, ly - blushR * 0.1, -0.35],
        [rx + blushR * 0.15, ry - blushR * 0.1, 0.35],
      ]) {
        ctx.save();
        ctx.translate(cx!, cy!);
        ctx.rotate(tilt!);
        ctx.fillStyle = spec.primary;
        ctx.beginPath();
        ctx.ellipse(-blushR * 0.18, -blushR * 0.08, blushR * 0.22, blushR * 0.15, -0.4, 0, Math.PI * 2);
        ctx.ellipse(blushR * 0.18, -blushR * 0.08, blushR * 0.22, blushR * 0.15, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = spec.secondary;
        ctx.beginPath();
        ctx.ellipse(-blushR * 0.14, blushR * 0.12, blushR * 0.15, blushR * 0.11, 0.3, 0, Math.PI * 2);
        ctx.ellipse(blushR * 0.14, blushR * 0.12, blushR * 0.15, blushR * 0.11, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'cat-whiskers': {
      // Cute pink nose button + 3 curved whiskers each side!
      ctx.fillStyle = spec.primary;
      ctx.beginPath();
      ctx.ellipse(nx, ny, fw * 0.055, fw * 0.04, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(24,24,27,0.75)';
      ctx.lineWidth = Math.max(1.8, fw * 0.014);
      ctx.lineCap = 'round';
      for (const dir of [-1, 1]) {
        const bx = dir === -1 ? lx : rx;
        const by = dir === -1 ? ly : ry;
        for (const a of [-0.22, 0, 0.22]) {
          ctx.beginPath();
          ctx.moveTo(bx - dir * fw * 0.04, by + a * fw * 0.16);
          ctx.quadraticCurveTo(bx + dir * fw * 0.14, by + a * fw * 0.22, bx + dir * fw * 0.28, by + a * fw * 0.34);
          ctx.stroke();
        }
      }
      break;
    }
    case 'bandage': {
      ctx.save();
      ctx.translate(nbx, nby + fw * 0.04);
      ctx.rotate(face.rollRad - 0.06);
      const bw = fw * 0.36;
      const bh = fw * 0.12;
      ctx.fillStyle = spec.primary;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, bh / 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(180,83,9,0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(-bw * 0.18, -bh * 0.35, bw * 0.36, bh * 0.7);
      ctx.restore();
      break;
    }
    case 'glitter-tears': {
      const leX = face.leftEyeX * width;
      const leY = face.leftEyeY * height;
      const reX = face.rightEyeX * width;
      const reY = face.rightEyeY * height;
      for (const [ex, ey] of [
        [leX, leY],
        [reX, reY],
      ]) {
        const g = ctx.createLinearGradient(ex!, ey! + fw * 0.06, ex!, ey! + fw * 0.28);
        g.addColorStop(0, 'rgba(56,189,248,0.68)');
        g.addColorStop(0.55, 'rgba(244,114,182,0.52)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(ex!, ey! + fw * 0.17, fw * 0.045, fw * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        drawStar4(ctx, ex!, ey! + fw * 0.15, fw * 0.04);
      }
      break;
    }
    case 'strawberry': {
      for (const [cx, cy] of [
        [lx, ly],
        [rx, ry],
      ]) {
        ctx.fillStyle = spec.primary;
        ctx.beginPath();
        ctx.moveTo(cx!, cy! + blushR * 0.32);
        ctx.quadraticCurveTo(cx! - blushR * 0.28, cy! - blushR * 0.12, cx!, cy! - blushR * 0.2);
        ctx.quadraticCurveTo(cx! + blushR * 0.28, cy! - blushR * 0.12, cx!, cy! + blushR * 0.32);
        ctx.fill();
        ctx.fillStyle = spec.secondary;
        ctx.beginPath();
        ctx.ellipse(cx!, cy! - blushR * 0.2, blushR * 0.18, blushR * 0.07, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'clouds': {
      for (const [cx, cy] of [
        [lx, ly],
        [rx, ry],
      ]) {
        ctx.fillStyle = 'rgba(255,255,255,0.86)';
        ctx.beginPath();
        ctx.arc(cx! - blushR * 0.18, cy!, blushR * 0.16, 0, Math.PI * 2);
        ctx.arc(cx!, cy! - blushR * 0.08, blushR * 0.2, 0, Math.PI * 2);
        ctx.arc(cx! + blushR * 0.18, cy!, blushR * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'cyber-lines': {
      ctx.save();
      ctx.strokeStyle = spec.primary;
      ctx.shadowColor = spec.primary;
      ctx.shadowBlur = 10;
      ctx.lineWidth = Math.max(2, fw * 0.018);
      ctx.lineCap = 'round';
      for (const dir of [-1, 1]) {
        const cx = dir === -1 ? lx : rx;
        const cy = dir === -1 ? ly : ry;
        ctx.beginPath();
        ctx.moveTo(cx - dir * fw * 0.08, cy - fw * 0.05);
        ctx.lineTo(cx + dir * fw * 0.12, cy - fw * 0.05);
        ctx.lineTo(cx + dir * fw * 0.2, cy + fw * 0.05);
        ctx.stroke();
      }
      ctx.strokeStyle = spec.secondary;
      ctx.beginPath();
      ctx.moveTo(nbx, nby - fw * 0.08);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      ctx.restore();
      break;
    }
  }
}

/**
 * Renders ANY of our 109 Studio-Grade AR Effects directly onto a screen-space 2D canvas.
 * Handles both live camera 60 FPS overlay and high-res 1440px shutter capture!
 */
export function drawStudioArEffect(
  ctx: CanvasRenderingContext2D,
  faces: readonly DetectedFaceAnchors[],
  spec: ArEffectSpec,
  width: number,
  height: number,
  timeMs = 0,
  explicitLiveFx: LiveAtmosphereFxId = 'none',
): void {
  // 1. Render Live Atmosphere FX (either standalone LiveFX effect, paired FX, or user's extra combined LiveFX!)
  const fxToRun =
    explicitLiveFx !== 'none'
      ? explicitLiveFx
      : spec.pairedLiveFx && spec.pairedLiveFx !== 'none'
        ? spec.pairedLiveFx
        : 'none';
  if (fxToRun !== 'none') {
    drawLiveAtmosphereFx(ctx, fxToRun, width, height, timeMs, faces);
  }
  if (spec.isLiveFxOnly || faces.length === 0) return;

  for (const face of faces) {
    const fw = face.faceWidthNorm * width;
    const fh = face.faceHeightNorm * height;
    const roll = face.rollRad;
    const upX = Math.sin(roll);
    const upY = -Math.cos(roll);
    const crownX = face.foreheadX * width + upX * fh * 0.12;
    const crownY = face.foreheadY * height + upY * fh * 0.12;
    const eyeMidX = face.eyeCenterX * width;
    const eyeMidY = face.eyeCenterY * height;
    const eyeDistPx = Math.max(fw * 0.34, face.eyeDistNorm * width);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
    ctx.shadowBlur = Math.max(4, fw * 0.06);
    ctx.shadowOffsetY = Math.max(2, fw * 0.025);

    switch (spec.style) {
      case 'helmet': {
        ctx.translate(crownX, crownY);
        ctx.rotate(roll);
        drawGlossyHelmet(ctx, fw * 1.25, spec, timeMs);
        break;
      }
      case 'nonla': {
        ctx.translate(crownX + upX * fh * 0.08, crownY + upY * fh * 0.08);
        ctx.rotate(roll);
        drawNonLa(ctx, fw * 1.18, spec);
        break;
      }
      case 'goggles': {
        ctx.translate(crownX, crownY + fh * 0.04);
        ctx.rotate(roll);
        drawStudioGlasses(ctx, eyeDistPx * 1.06, { ...spec, variant: 'y2k-chrome' }, timeMs);
        break;
      }
      case 'khanran': {
        ctx.translate(face.foreheadX * width, face.foreheadY * height + fh * 0.06);
        ctx.rotate(roll);
        const bw = fw * 1.06;
        const bh = fw * 0.18;
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -bh / 2, bw, bh, bh * 0.4);
        ctx.fillStyle = spec.secondary;
        ctx.fill();
        ctx.save();
        ctx.clip();
        const cell = Math.max(5, bh * 0.36);
        for (let x = -bw / 2; x < bw / 2; x += cell) {
          for (let y = -bh / 2; y < bh / 2; y += cell) {
            if ((Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0) {
              ctx.fillStyle = spec.primary;
              ctx.fillRect(x, y, cell, cell);
            }
          }
        }
        ctx.restore();
        break;
      }
      case 'cap': {
        ctx.translate(crownX, crownY);
        ctx.rotate(roll);
        const r = fw * 0.6;
        const g = ctx.createRadialGradient(-r * 0.2, -r * 0.4, r * 0.1, 0, 0, r);
        g.addColorStop(0, '#34d399');
        g.addColorStop(1, spec.primary);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, r * 0.08, r * 0.9, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = spec.secondary;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.1, r * 1.15, r * 0.24, 0, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = spec.accent;
        ctx.font = `900 ${Math.max(11, Math.round(r * 0.28))}px "JetBrains Mono", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('5★', 0, -r * 0.28);
        break;
      }
      case 'bluetooth': {
        ctx.translate(face.rightTempleX * width + fw * 0.05, face.rightCheekY * height - fh * 0.06);
        ctx.rotate(roll);
        ctx.fillStyle = spec.primary;
        ctx.beginPath();
        ctx.roundRect(-fw * 0.06, -fw * 0.14, fw * 0.13, fw * 0.34, fw * 0.06);
        ctx.fill();
        ctx.fillStyle = spec.accent;
        ctx.beginPath();
        ctx.arc(0, -fw * 0.04, fw * 0.03, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'cafe-aura': {
        // Floating iced Vietnamese coffee cup beside cheek!
        const bob = Math.sin(timeMs * 0.004) * fh * 0.03;
        ctx.translate(face.rightTempleX * width + fw * 0.22, face.rightCheekY * height + bob);
        ctx.rotate(0.14);
        const cw = fw * 0.26;
        const ch = fw * 0.34;
        ctx.fillStyle = spec.secondary;
        ctx.beginPath();
        ctx.roundRect(-cw / 2, -ch / 2, cw, ch, cw * 0.14);
        ctx.fill();
        ctx.fillStyle = spec.primary;
        ctx.fillRect(-cw * 0.44, -ch * 0.16, cw * 0.88, ch * 0.56);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = Math.max(2.5, cw * 0.09);
        ctx.beginPath();
        ctx.moveTo(cw * 0.08, -ch * 0.42);
        ctx.lineTo(cw * 0.28, -ch * 0.85);
        ctx.stroke();
        break;
      }
      case 'glasses': {
        ctx.translate(eyeMidX, eyeMidY);
        ctx.rotate(roll);
        drawStudioGlasses(ctx, eyeDistPx, spec, timeMs);
        break;
      }
      case 'ears': {
        ctx.translate(crownX, crownY);
        ctx.rotate(roll);
        drawPlushEars(ctx, fw, spec, timeMs);
        ctx.restore();
        // Cute puppy animated nose + live tongue when user smiles or opens mouth!
        if (spec.variant === 'puppy') {
          ctx.save();
          const nx = face.noseTipX * width;
          const ny = face.noseTipY * height;
          ctx.fillStyle = '#3f2305';
          ctx.beginPath();
          ctx.ellipse(nx, ny, fw * 0.09, fw * 0.06, roll, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.arc(nx - fw * 0.02, ny - fw * 0.02, fw * 0.022, 0, Math.PI * 2);
          ctx.fill();
          // Animated puppy tongue below mouth (extra big if mouth opens!)
          const mx = face.mouthCenterX * width;
          const my = face.mouthCenterY * height;
          const tongueScale = face.mouthOpenNorm > 0.045 ? 1.35 : 0.85 + 0.12 * Math.sin(timeMs * 0.009);
          ctx.translate(mx, my + fw * 0.04);
          ctx.rotate(roll);
          ctx.fillStyle = '#fb7185';
          ctx.beginPath();
          ctx.roundRect(-fw * 0.085, 0, fw * 0.17, fw * 0.2 * tongueScale, fw * 0.085);
          ctx.fill();
          ctx.strokeStyle = '#e11d48';
          ctx.lineWidth = Math.max(1.5, fw * 0.015);
          ctx.beginPath();
          ctx.moveTo(0, fw * 0.02);
          ctx.lineTo(0, fw * 0.14 * tongueScale);
          ctx.stroke();
          ctx.restore();
        }
        continue;
      }
      case 'animal-hood': {
        ctx.translate(crownX, crownY);
        ctx.rotate(roll);
        drawAnimalHood(ctx, fw, spec);
        break;
      }
      case 'hat': {
        ctx.translate(crownX, crownY);
        ctx.rotate(roll);
        drawFashionHat(ctx, fw, spec, timeMs);
        break;
      }
      case 'crown': {
        ctx.translate(crownX + upX * fh * 0.1, crownY + upY * fh * 0.1);
        ctx.rotate(roll);
        drawCrownOrTiara(ctx, fw, spec, timeMs);
        break;
      }
      case 'flower-crown': {
        ctx.translate(crownX, crownY + fh * 0.02);
        ctx.rotate(roll);
        drawFlowerCrown(ctx, fw, spec);
        break;
      }
      case 'halo': {
        const floatY = Math.sin(timeMs * 0.004) * fh * 0.03;
        ctx.translate(crownX + upX * fh * 0.34, crownY + upY * fh * 0.34 + floatY);
        ctx.rotate(roll);
        ctx.strokeStyle = spec.primary;
        ctx.shadowColor = spec.secondary;
        ctx.shadowBlur = Math.max(12, fw * 0.14);
        ctx.lineWidth = Math.max(4, fw * 0.055);
        ctx.beginPath();
        ctx.ellipse(0, 0, fw * 0.48, fw * 0.13, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, fw * 0.02);
        ctx.stroke();
        break;
      }
      case 'horns': {
        ctx.translate(crownX, crownY);
        ctx.rotate(roll);
        for (const dir of [-1, 1]) {
          ctx.save();
          ctx.translate(dir * fw * 0.32, 0);
          ctx.scale(dir, 1);
          const hg = ctx.createLinearGradient(0, 0, fw * 0.2, -fw * 0.42);
          hg.addColorStop(0, spec.secondary);
          hg.addColorStop(0.55, spec.primary);
          hg.addColorStop(1, spec.accent);
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.moveTo(-fw * 0.12, 0);
          ctx.quadraticCurveTo(fw * 0.02, -fw * 0.25, fw * 0.18, -fw * 0.42);
          ctx.quadraticCurveTo(fw * 0.22, -fw * 0.14, fw * 0.12, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        break;
      }
      case 'headband': {
        ctx.translate(crownX, crownY);
        ctx.rotate(roll);
        if (spec.variant === 'pearl') {
          const rx = fw * 0.56;
          const ry = fw * 0.28;
          for (let i = 0; i < 11; i++) {
            const a = Math.PI * 1.08 + (i / 10) * Math.PI * 0.84;
            const px = Math.cos(a) * rx;
            const py = Math.sin(a) * ry;
            const pr = fw * 0.068;
            const pg = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.3, 1, px, py, pr);
            pg.addColorStop(0, '#ffffff');
            pg.addColorStop(0.65, spec.primary);
            pg.addColorStop(1, spec.secondary);
            ctx.fillStyle = pg;
            ctx.beginPath();
            ctx.arc(px, py, pr, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // Silky folded red ribbon bow at temple!
          ctx.translate(fw * 0.36, -fh * 0.04);
          ctx.rotate(0.28);
          const bw = fw * 0.36;
          ctx.fillStyle = spec.primary;
          for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(dir * bw * 0.45, -bw * 0.58, dir * bw * 1.15, -bw * 0.34, dir * bw * 0.9, bw * 0.14);
            ctx.bezierCurveTo(dir * bw * 0.52, bw * 0.34, dir * bw * 0.2, bw * 0.12, 0, 0);
            ctx.fill();
          }
          ctx.fillStyle = spec.secondary;
          ctx.beginPath();
          ctx.arc(0, 0, bw * 0.18, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'makeup': {
        ctx.shadowColor = 'transparent';
        drawMakeupOnFace(ctx, face, spec, width, height, timeMs);
        break;
      }
      case 'anime-eyes': {
        const pulse = 0.88 + 0.14 * Math.sin(timeMs * 0.01);
        const r = eyeDistPx * 0.34 * pulse;
        for (const [ex, ey] of [
          [face.leftEyeX * width, face.leftEyeY * height],
          [face.rightEyeX * width, face.rightEyeY * height],
        ]) {
          ctx.save();
          ctx.translate(ex!, ey!);
          if (spec.variant === 'stars') {
            ctx.fillStyle = spec.primary;
            ctx.shadowColor = spec.primary;
            ctx.shadowBlur = 12;
            drawStar4(ctx, 0, 0, r * 1.15);
            ctx.fillStyle = '#ffffff';
            drawStar4(ctx, 0, 0, r * 0.58);
          } else if (spec.variant === 'hearts') {
            ctx.fillStyle = spec.primary;
            ctx.shadowColor = spec.primary;
            ctx.shadowBlur = 10;
            drawHeartPath(ctx, 0, 0, r * 1.85);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.beginPath();
            ctx.arc(-r * 0.25, -r * 0.22, r * 0.18, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const fg = ctx.createRadialGradient(0, r * 0.2, 1, 0, -r * 0.2, r * 1.4);
            fg.addColorStop(0, '#ffffff');
            fg.addColorStop(0.35, spec.secondary);
            fg.addColorStop(0.75, spec.primary);
            fg.addColorStop(1, 'rgba(239,68,68,0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.ellipse(0, -r * 0.25, r * 0.8, r * 1.25, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        break;
      }
      case 'anime-mood': {
        if (spec.variant === 'blush-lines') {
          ctx.strokeStyle = spec.primary;
          ctx.lineWidth = Math.max(2, fw * 0.022);
          ctx.lineCap = 'round';
          for (const [cx, cy] of [
            [face.leftCheekX * width, face.leftCheekY * height],
            [face.rightCheekX * width, face.rightCheekY * height],
          ]) {
            for (let i = -1; i <= 1; i++) {
              ctx.beginPath();
              ctx.moveTo(cx! + i * fw * 0.065 - fw * 0.02, cy! + fw * 0.05);
              ctx.lineTo(cx! + i * fw * 0.065 + fw * 0.03, cy! - fw * 0.05);
              ctx.stroke();
            }
          }
        } else if (spec.variant === 'sweat') {
          const drop = (Math.sin(timeMs * 0.005) + 1) * fh * 0.025;
          const sx = face.rightTempleX * width - fw * 0.04;
          const sy = face.foreheadY * height + fh * 0.12 + drop;
          const r = fw * 0.1;
          const g = ctx.createLinearGradient(sx, sy - r, sx, sy + r);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.45, spec.primary);
          g.addColorStop(1, spec.secondary);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(sx, sy - r * 1.4);
          ctx.bezierCurveTo(sx + r, sy, sx + r, sy + r, sx, sy + r);
          ctx.bezierCurveTo(sx - r, sy + r, sx - r, sy, sx, sy - r * 1.4);
          ctx.fill();
        } else if (spec.variant === 'anger') {
          const pulse = 1 + 0.12 * Math.sin(timeMs * 0.015);
          ctx.translate(face.rightTempleX * width - fw * 0.12, face.foreheadY * height + fh * 0.05);
          ctx.scale(pulse, pulse);
          ctx.strokeStyle = spec.primary;
          ctx.lineWidth = Math.max(3, fw * 0.032);
          ctx.lineCap = 'round';
          const s = fw * 0.08;
          for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            ctx.beginPath();
            ctx.moveTo(dx! * s * 0.35, dy! * s * 1.35);
            ctx.quadraticCurveTo(dx! * s * 0.35, dy! * s * 0.35, dx! * s * 1.35, dy! * s * 0.35);
            ctx.stroke();
          }
        } else if (spec.variant === 'raincloud') {
          ctx.translate(crownX + upX * fh * 0.36, crownY + upY * fh * 0.36);
          const cw = fw * 0.56;
          ctx.fillStyle = spec.primary;
          ctx.beginPath();
          ctx.arc(-cw * 0.42, 0, cw * 0.32, 0, Math.PI * 2);
          ctx.arc(0, -cw * 0.16, cw * 0.42, 0, Math.PI * 2);
          ctx.arc(cw * 0.42, 0, cw * 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = spec.secondary;
          ctx.lineWidth = Math.max(2, cw * 0.04);
          ctx.lineCap = 'round';
          for (let i = -2; i <= 2; i++) {
            const ryOff = ((timeMs * 0.08 + i * 17) % (cw * 0.55));
            ctx.beginPath();
            ctx.moveTo(i * cw * 0.22, cw * 0.22 + ryOff);
            ctx.lineTo(i * cw * 0.22 - cw * 0.06, cw * 0.4 + ryOff);
            ctx.stroke();
          }
        } else if (spec.variant === 'lightbulb') {
          const glow = 0.75 + 0.25 * Math.sin(timeMs * 0.008);
          ctx.translate(crownX + upX * fh * 0.36, crownY + upY * fh * 0.36);
          const r = fw * 0.22;
          const rg = ctx.createRadialGradient(0, -r * 0.2, 2, 0, -r * 0.2, r * 2);
          rg.addColorStop(0, `rgba(254, 240, 138, ${0.95 * glow})`);
          rg.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(0, -r * 0.2, r * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = spec.primary;
          ctx.beginPath();
          ctx.arc(0, -r * 0.22, r * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(-r * 0.32, r * 0.38, r * 0.64, r * 0.34);
        } else {
          // Floating music notes / Zzz
          const text = spec.variant === 'music' ? ['♪', '♫', '♬'] : ['Z', 'z', 'Z'];
          ctx.fillStyle = spec.primary;
          ctx.font = `800 ${Math.max(16, Math.round(fw * 0.22))}px "Bricolage Grotesque", sans-serif`;
          for (let i = 0; i < 3; i++) {
            const phase = (timeMs * 0.0014 + i * 0.33) % 1;
            const px = face.rightTempleX * width + fw * (0.08 + i * 0.14);
            const py = face.foreheadY * height - phase * fh * 0.48;
            ctx.globalAlpha = Math.sin(phase * Math.PI);
            ctx.fillText(text[i]!, px, py);
          }
        }
        break;
      }
      case 'festive': {
        if (spec.variant === 'vampire') {
          // Cute crisp white vampire fangs at lips corners!
          const mx = face.mouthCenterX * width;
          const my = face.mouthCenterY * height;
          const mw = Math.max(fw * 0.26, face.mouthWidthNorm * width);
          ctx.translate(mx, my);
          ctx.rotate(roll);
          ctx.fillStyle = '#ffffff';
          for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(dir * mw * 0.32, -mw * 0.02);
            ctx.lineTo(dir * mw * 0.24, mw * 0.2);
            ctx.lineTo(dir * mw * 0.16, -mw * 0.02);
            ctx.closePath();
            ctx.fill();
          }
        } else if (spec.variant === 'newyear') {
          ctx.translate(eyeMidX, eyeMidY);
          ctx.rotate(roll);
          drawStudioGlasses(ctx, eyeDistPx, { ...spec, variant: 'star' }, timeMs);
          ctx.fillStyle = '#ffffff';
          ctx.font = `900 ${Math.max(11, Math.round(eyeDistPx * 0.36))}px "JetBrains Mono", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('2026', 0, -eyeDistPx * 0.52);
        } else if (spec.variant === 'reindeer') {
          ctx.translate(crownX, crownY);
          ctx.rotate(roll);
          drawPlushEars(ctx, fw, { ...spec, variant: 'deer' }, timeMs);
          ctx.restore();
          ctx.save();
          const nx = face.noseTipX * width;
          const ny = face.noseTipY * height;
          const ng = ctx.createRadialGradient(nx - fw * 0.03, ny - fw * 0.03, 1, nx, ny, fw * 0.12);
          ng.addColorStop(0, '#fca5a5');
          ng.addColorStop(0.45, '#ef4444');
          ng.addColorStop(1, '#991b1b');
          ctx.fillStyle = ng;
          ctx.shadowColor = '#ef4444';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(nx, ny, fw * 0.11, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          continue;
        } else if (spec.variant === 'santa' || spec.variant === 'witch') {
          ctx.translate(crownX, crownY);
          ctx.rotate(roll);
          drawFashionHat(
            ctx,
            fw,
            { ...spec, variant: spec.variant === 'witch' ? 'wizard' : 'birthday' },
            timeMs,
          );
          if (spec.variant === 'santa') {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.roundRect(-fw * 0.56, -fw * 0.06, fw * 1.12, fw * 0.22, fw * 0.11);
            ctx.fill();
          }
        } else if (spec.variant === 'tet-mai') {
          ctx.translate(crownX, crownY);
          ctx.rotate(roll);
          drawFlowerCrown(ctx, fw, { ...spec, variant: 'daisy', primary: '#facc15', secondary: '#fde047', accent: '#dc2626' });
        } else {
          ctx.translate(crownX + upX * fh * 0.14, crownY + upY * fh * 0.14);
          ctx.rotate(roll);
          drawCrownOrTiara(ctx, fw, spec, timeMs);
        }
        break;
      }
      case 'checkin-hud': {
        ctx.translate(crownX + upX * fh * 0.26, crownY + upY * fh * 0.26);
        ctx.rotate(roll);
        if (spec.variant === 'battery') {
          const bw = fw * 0.72;
          const bh = fw * 0.26;
          const charge = 0.55 + 0.4 * Math.abs(Math.sin(timeMs * 0.0015));
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.beginPath();
          ctx.roundRect(-bw / 2, -bh / 2, bw, bh, bh * 0.28);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(2, bh * 0.08);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(bw / 2 + 2, -bh * 0.22, bh * 0.16, bh * 0.44);
          ctx.fillStyle = charge > 0.4 ? spec.primary : spec.accent;
          ctx.beginPath();
          ctx.roundRect(-bw * 0.45, -bh * 0.34, bw * 0.9 * charge, bh * 0.68, bh * 0.18);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = `800 ${Math.max(10, Math.round(bh * 0.5))}px "JetBrains Mono", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${Math.round(charge * 100)}% PIN`, 0, 1);
        } else {
          const labels: Record<string, string> = {
            deadline: '🔥 DEADLINE MODE',
            tanca: '🎉 TAN CA RỒI!',
            ot: '🌙 TĂNG CA OT',
            boss: '👑 SẾP HÔM NAY',
            employee: '⭐ NHÂN VIÊN 5★',
          };
          const pillW = fw * 0.96;
          const pillH = fw * 0.26;
          ctx.fillStyle = spec.primary;
          ctx.beginPath();
          ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, pillH / 2);
          ctx.fill();
          ctx.strokeStyle = spec.accent;
          ctx.lineWidth = Math.max(2, pillH * 0.08);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = `800 ${Math.max(10, Math.round(pillH * 0.46))}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(labels[spec.variant] ?? '5★ CHECK-IN', 0, 1, pillW - 14);
        }
        break;
      }
    }

    ctx.restore();
  }
}

/**
 * Renders a crisp visual preview thumbnail for ANY of the 109 Studio AR effects directly onto a small canvas!
 */
export function renderArEffectThumbnail(
  ctx: CanvasRenderingContext2D,
  spec: ArEffectSpec,
  size: number,
): void {
  ctx.clearRect(0, 0, size, size);
  const bg = ctx.createLinearGradient(0, 0, size, size);
  if (spec.isLiveFxOnly) {
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(1, '#1e293b');
  } else {
    bg.addColorStop(0, '#fff7ed');
    bg.addColorStop(1, '#fdf2f8');
  }
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, size * 0.22);
  ctx.fill();

  const syntheticFace: DetectedFaceAnchors = {
    eyeCenterX: 0.5,
    eyeCenterY: 0.54,
    leftEyeX: 0.36,
    leftEyeY: 0.54,
    rightEyeX: 0.64,
    rightEyeY: 0.54,
    eyeDistNorm: 0.28,
    noseBridgeX: 0.5,
    noseBridgeY: 0.58,
    noseTipX: 0.5,
    noseTipY: 0.66,
    mouthCenterX: 0.5,
    mouthCenterY: 0.78,
    mouthWidthNorm: 0.24,
    mouthOpenNorm: 0.06,
    foreheadX: 0.5,
    foreheadY: 0.42,
    chinX: 0.5,
    chinY: 0.88,
    leftCheekX: 0.32,
    leftCheekY: 0.66,
    rightCheekX: 0.68,
    rightCheekY: 0.66,
    leftTempleX: 0.2,
    leftTempleY: 0.52,
    rightTempleX: 0.8,
    rightTempleY: 0.52,
    faceWidthNorm: 0.58,
    faceHeightNorm: 0.52,
    rollRad: 0,
    yawApprox: 0,
    isAiLandmark: true,
  };

  if (!spec.isLiveFxOnly) {
    // Soft neutral studio face silhouette behind prop so glasses/makeup/ears read unmistakably!
    ctx.fillStyle = 'rgba(253, 213, 188, 0.72)';
    ctx.beginPath();
    ctx.ellipse(size * 0.5, size * 0.62, size * 0.24, size * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, size * 0.22);
  ctx.clip();
  drawStudioArEffect(ctx, [syntheticFace], spec, size, size, 1600, spec.isLiveFxOnly ? (spec.pairedLiveFx ?? 'none') : 'none');
  ctx.restore();
}
