import gsap from 'gsap';
import type {
  AspectRatio,
  BrandKit,
  EasingType,
  KeyframePoint,
  SceneSchema,
  StudioProject,
  VisualElement,
} from '../types/studio';

export function getResolutionForAspect(aspect: AspectRatio, quality: 'preview' | 'hd' = 'hd') {
  if (quality === 'preview') {
    if (aspect === '9:16') return { width: 540, height: 960 };
    if (aspect === '1:1') return { width: 720, height: 720 };
    return { width: 960, height: 540 };
  }
  if (aspect === '9:16') return { width: 1080, height: 1920 };
  if (aspect === '1:1') return { width: 1080, height: 1080 };
  return { width: 1920, height: 1080 };
}

export function getTotalDuration(scenes: SceneSchema[]): number {
  return scenes.reduce((sum, s) => sum + Math.max(0.5, s.duration || 4), 0);
}

function getEaseFn(easing: EasingType): (v: number) => number {
  try {
    return gsap.parseEase(easing) || ((v: number) => v);
  } catch {
    return (v: number) => v;
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function interpolateKeyframes(
  el: VisualElement,
  progress: number
): { x: number; y: number; scale: number; rotation: number; opacity: number } {
  const kfs = el.keyframes;
  if (!kfs || kfs.length === 0) {
    return {
      x: el.x,
      y: el.y,
      scale: el.scale,
      rotation: el.rotation,
      opacity: el.opacity,
    };
  }
  const sorted = [...kfs].sort((a, b) => a.timeOffset - b.timeOffset);
  if (progress <= sorted[0].timeOffset) {
    const k = sorted[0];
    return { x: k.x, y: k.y, scale: k.scale, rotation: k.rotation, opacity: k.opacity };
  }
  if (progress >= sorted[sorted.length - 1].timeOffset) {
    const k = sorted[sorted.length - 1];
    return { x: k.x, y: k.y, scale: k.scale, rotation: k.rotation, opacity: k.opacity };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a: KeyframePoint = sorted[i];
    const b: KeyframePoint = sorted[i + 1];
    if (progress >= a.timeOffset && progress <= b.timeOffset) {
      const span = Math.max(0.0001, b.timeOffset - a.timeOffset);
      const rawT = (progress - a.timeOffset) / span;
      const eased = getEaseFn(b.easing)(rawT);
      return {
        x: lerp(a.x, b.x, eased),
        y: lerp(a.y, b.y, eased),
        scale: lerp(a.scale, b.scale, eased),
        rotation: lerp(a.rotation, b.rotation, eased),
        opacity: lerp(a.opacity, b.opacity, eased),
      };
    }
  }
  return { x: el.x, y: el.y, scale: el.scale, rotation: el.rotation, opacity: el.opacity };
}

const imageCache = new Map<string, HTMLImageElement>();

function getOrLoadImage(url?: string): HTMLImageElement | null {
  if (!url) return null;
  const cached = imageCache.get(url);
  if (cached) return cached.complete ? cached : null;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  imageCache.set(url, img);
  return img.complete ? img : null;
}

function wrapThaiText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  // Support Thai continuous text wrapping cleanly by segmenting spaces first, then char-by-char if needed
  const words = text.split(/(\s+)/);
  const lines: string[] = [];
  let currentLine = '';

  for (const token of words) {
    const candidate = currentLine + token;
    if (ctx.measureText(candidate).width <= maxWidth) {
      currentLine = candidate;
    } else if (ctx.measureText(token).width > maxWidth) {
      // Long Thai segment without spaces
      if (currentLine.trim()) {
        lines.push(currentLine.trim());
        currentLine = '';
      }
      for (const ch of Array.from(token)) {
        if (ctx.measureText(currentLine + ch).width <= maxWidth) {
          currentLine += ch;
        } else {
          if (currentLine) lines.push(currentLine);
          currentLine = ch;
        }
      }
    } else {
      if (currentLine.trim()) lines.push(currentLine.trim());
      currentLine = token.trimStart();
    }
  }
  if (currentLine.trim()) lines.push(currentLine.trim());
  return lines;
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  scene: SceneSchema,
  w: number,
  h: number,
  localTime: number,
  progress: number
) {
  const { type, primaryColor, secondaryColor, imageUrl } = scene.background;
  const grad = ctx.createLinearGradient(0, 0, w * 0.4, h);
  grad.addColorStop(0, primaryColor || '#031525');
  grad.addColorStop(1, secondaryColor || '#0B4F7A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (type === 'custom_image' && imageUrl) {
    const img = getOrLoadImage(imageUrl);
    if (img) {
      const scale = Math.max(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      ctx.fillStyle = 'rgba(2, 8, 20, 0.45)';
      ctx.fillRect(0, 0, w, h);
    }
  } else if (type === 'ocean_caustics') {
    // Animated caustic light shafts and wave ribbons
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const xBase = ((i + 0.5) / 6) * w + Math.sin(localTime * 0.7 + i) * (w * 0.04);
      const rayGrad = ctx.createLinearGradient(xBase, 0, xBase + w * 0.12, h * 0.85);
      rayGrad.addColorStop(0, 'rgba(125, 211, 252, 0.22)');
      rayGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.08)');
      rayGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(xBase - w * 0.04, 0);
      ctx.lineTo(xBase + w * 0.04, 0);
      ctx.lineTo(xBase + w * 0.18, h);
      ctx.lineTo(xBase - w * 0.08, h);
      ctx.closePath();
      ctx.fill();
    }
    // Animated ocean waves
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      const yBase = h * (0.68 + layer * 0.09);
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += Math.max(16, w / 40)) {
        const y =
          yBase +
          Math.sin((x / w) * Math.PI * 3 + localTime * (1.2 + layer * 0.3) + layer) * (h * 0.022);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = `rgba(14, 116, 144, ${0.14 + layer * 0.08})`;
      ctx.fill();
    }
    ctx.restore();
  } else if (type === 'grid_tech') {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
    ctx.lineWidth = 1;
    const step = Math.round(Math.min(w, h) / 14);
    const offset = (localTime * 18) % step;
    for (let x = -step; x < w + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x + offset * 0.4, 0);
      ctx.lineTo(x + offset * 0.4, h);
      ctx.stroke();
    }
    for (let y = -step; y < h + step; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y + offset * 0.4);
      ctx.lineTo(w, y + offset * 0.4);
      ctx.stroke();
    }
    // Scanning horizon pulse
    const scanY = ((progress * 1.4) % 1) * h;
    const scanGrad = ctx.createLinearGradient(0, scanY - 40, 0, scanY + 40);
    scanGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    scanGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.16)');
    scanGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = scanGrad;
    ctx.fillRect(0, scanY - 40, w, 80);
    ctx.restore();
  } else if (type === 'starfield') {
    ctx.save();
    for (let i = 0; i < 65; i++) {
      const sx = ((Math.sin(i * 91.7) * 0.5 + 0.5) * w + localTime * (4 + (i % 5) * 2)) % w;
      const sy = (Math.cos(i * 47.3) * 0.5 + 0.5) * h;
      const r = 1 + (i % 3) * 0.9;
      const alpha = 0.25 + 0.65 * Math.abs(Math.sin(localTime * 1.5 + i));
      ctx.fillStyle = `rgba(224, 242, 254, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (type === 'prism_light' || type === 'sunset_cinema') {
    const glowX = w * (0.3 + 0.4 * Math.sin(localTime * 0.4));
    const glowY = h * 0.42;
    const rad = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, Math.max(w, h) * 0.55);
    rad.addColorStop(0, type === 'sunset_cinema' ? 'rgba(245, 158, 11, 0.22)' : 'rgba(56, 189, 248, 0.16)');
    rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);
  }

  // Ambient floating particles
  if (scene.effects.particles > 0.05) {
    const count = Math.round(scene.effects.particles * 36);
    ctx.save();
    for (let i = 0; i < count; i++) {
      const px = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
      const pySeed = ((Math.cos(i * 78.233) * 19341.23) % 1 + 1) % 1;
      const x = (px * w + Math.sin(localTime * 0.9 + i) * 22) % w;
      const y = ((pySeed * h - localTime * (18 + (i % 6) * 5)) % h + h) % h;
      const radius = 1.2 + (i % 3) * 1.3;
      ctx.fillStyle = `rgba(186, 230, 253, ${0.15 + (i % 4) * 0.08})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawVisualElement(
  ctx: CanvasRenderingContext2D,
  el: VisualElement,
  w: number,
  h: number,
  localTime: number,
  progress: number,
  fontFamily: string
) {
  if (!el.visible) return;
  const pose = interpolateKeyframes(el, progress);
  const cx = (pose.x / 100) * w;
  const cy = (pose.y / 100) * h;
  const boxW = (el.width / 100) * w;
  const boxH = (el.height / 100) * h;
  const scaleFactor = Math.min(w, h) / 1080;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, pose.opacity));
  ctx.translate(cx, cy);
  ctx.rotate((pose.rotation * Math.PI) / 180);
  ctx.scale(pose.scale, pose.scale);

  if (el.type === 'shape_orb') {
    const r = Math.min(boxW, boxH) * (0.48 + 0.05 * Math.sin(localTime * 2.2));
    const rg = ctx.createRadialGradient(0, 0, r * 0.05, 0, 0, r);
    rg.addColorStop(0, el.color || '#38BDF8');
    rg.addColorStop(0.5, `${el.secondaryColor || '#0284C7'}88`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (el.type === 'shape_ring') {
    const r = Math.min(boxW, boxH) * 0.45;
    ctx.strokeStyle = el.color || '#38BDF8';
    ctx.lineWidth = Math.max(2, 4 * scaleFactor);
    ctx.setLineDash([r * 0.4, r * 0.18]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.strokeStyle = el.secondaryColor || '#BAE6FD';
    ctx.lineWidth = Math.max(1.5, 2 * scaleFactor);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, -localTime, Math.PI * 1.4 - localTime);
    ctx.stroke();
  } else if (el.type === 'kinetic_text') {
    const fSize = Math.round((el.fontSize || 42) * scaleFactor * 1.05);
    ctx.font = `700 ${fSize}px "${fontFamily}", "Noto Sans Thai", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 18 * scaleFactor;
    ctx.shadowOffsetY = 4 * scaleFactor;
    ctx.fillStyle = el.color || '#FFFFFF';

    const lines = wrapThaiText(ctx, el.text || '', boxW);
    const lineHeight = fSize * 1.28;
    const startY = -((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, 0, startY + idx * lineHeight);
    });
  } else if (el.type === 'chart_bar') {
    const data = el.chartData && el.chartData.length > 0
      ? el.chartData
      : [
          { label: 'สีแดง', value: 10, color: '#EF4444' },
          { label: 'สีเหลือง', value: 35, color: '#EAB308' },
          { label: 'สีฟ้า', value: 100, color: '#38BDF8' },
        ];
    const maxVal = Math.max(...data.map((d) => d.value), 1);
    const growth = getEaseFn('power2.out')(Math.min(1, progress * 1.45));

    // Card backdrop
    ctx.fillStyle = 'rgba(11, 18, 32, 0.78)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1.5;
    const rx = -boxW / 2;
    const ry = -boxH / 2;
    ctx.beginPath();
    ctx.roundRect(rx, ry, boxW, boxH, 16 * scaleFactor);
    ctx.fill();
    ctx.stroke();

    const padX = boxW * 0.08;
    const padY = boxH * 0.14;
    const chartW = boxW - padX * 2;
    const chartH = boxH - padY * 2.1;
    const barGap = chartW / data.length;
    const barW = barGap * 0.56;

    // Horizontal gridlines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      const gy = ry + padY + (chartH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(rx + padX, gy);
      ctx.lineTo(rx + padX + chartW, gy);
      ctx.stroke();
    }

    data.forEach((item, idx) => {
      const barH = (item.value / maxVal) * chartH * growth;
      const bx = rx + padX + idx * barGap + (barGap - barW) / 2;
      const by = ry + padY + chartH - barH;

      const barGrad = ctx.createLinearGradient(bx, by, bx, by + barH);
      barGrad.addColorStop(0, item.color);
      barGrad.addColorStop(1, `${item.color}55`);
      ctx.fillStyle = barGrad;
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, Math.max(4, barH), [8 * scaleFactor, 8 * scaleFactor, 0, 0]);
      ctx.fill();

      // Numeric value on top
      const valFont = Math.round(18 * scaleFactor);
      ctx.font = `600 ${valFont}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.fillText(String(Math.round(item.value * growth)), bx + barW / 2, by - 14 * scaleFactor);

      // Thai label below
      const lblFont = Math.round(16 * scaleFactor);
      ctx.font = `500 ${lblFont}px "${fontFamily}", "Noto Sans Thai", sans-serif`;
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(item.label, bx + barW / 2, ry + padY + chartH + 22 * scaleFactor);
    });
  } else if (el.type === 'chart_line') {
    const data = el.chartData && el.chartData.length > 1
      ? el.chartData
      : [
          { label: '0m', value: 15, color: '#38BDF8' },
          { label: '25m', value: 45, color: '#38BDF8' },
          { label: '50m', value: 75, color: '#38BDF8' },
          { label: '100m', value: 98, color: '#38BDF8' },
        ];
    const maxVal = Math.max(...data.map((d) => d.value), 1);
    const drawProg = getEaseFn('power2.out')(Math.min(1, progress * 1.35));

    ctx.fillStyle = 'rgba(11, 18, 32, 0.78)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 16 * scaleFactor);
    ctx.fill();
    ctx.stroke();

    const padX = boxW * 0.1;
    const padY = boxH * 0.16;
    const cw = boxW - padX * 2;
    const ch = boxH - padY * 2;
    const pts = data.map((d, i) => ({
      x: -boxW / 2 + padX + (i / (data.length - 1)) * cw,
      y: -boxH / 2 + padY + ch - (d.value / maxVal) * ch,
      label: d.label,
      value: d.value,
    }));

    ctx.strokeStyle = el.color || '#38BDF8';
    ctx.lineWidth = 4 * scaleFactor;
    ctx.beginPath();
    const visibleFloat = drawProg * (pts.length - 1);
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else if (idx <= Math.floor(visibleFloat)) ctx.lineTo(p.x, p.y);
      else if (idx === Math.ceil(visibleFloat)) {
        const prev = pts[idx - 1];
        const frac = visibleFloat - Math.floor(visibleFloat);
        ctx.lineTo(lerp(prev.x, p.x, frac), lerp(prev.y, p.y, frac));
      }
    });
    ctx.stroke();

    pts.forEach((p, idx) => {
      if (idx <= visibleFloat + 0.05) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6 * scaleFactor, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `500 ${Math.round(15 * scaleFactor)}px "${fontFamily}", "Noto Sans Thai", sans-serif`;
        ctx.fillStyle = '#94A3B8';
        ctx.textAlign = 'center';
        ctx.fillText(p.label, p.x, boxH / 2 - 14 * scaleFactor);
      }
    });
  } else if (el.type === 'light_ray') {
    // Sunlight -> Glass Prism -> 7 Spectrum Wavelengths
    const sweep = getEaseFn('power2.out')(Math.min(1, progress * 1.4));
    const prismSize = Math.min(boxW, boxH) * 0.36;

    // White incoming ray
    const inStartX = -boxW * 0.45;
    const inEndX = lerp(inStartX, -prismSize * 0.25, Math.min(1, sweep * 2));
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 8 * scaleFactor;
    ctx.shadowColor = '#FFFFFF';
    ctx.shadowBlur = 16 * scaleFactor;
    ctx.beginPath();
    ctx.moveTo(inStartX, -boxH * 0.14);
    ctx.lineTo(inEndX, 0);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 7 Spectrum output beams
    const spectrum = [
      { color: '#EF4444', label: 'แดง 700nm' },
      { color: '#F97316', label: 'ส้ม 620nm' },
      { color: '#EAB308', label: 'เหลือง 580nm' },
      { color: '#22C55E', label: 'เขียว 530nm' },
      { color: '#06B6D4', label: 'น้ำเงินเขียว 490nm' },
      { color: '#38BDF8', label: 'ฟ้า 450nm' },
      { color: '#8B5CF6', label: 'ม่วง 400nm' },
    ];
    const rayProgress = Math.max(0, (sweep - 0.25) / 0.75);
    spectrum.forEach((band, i) => {
      const spreadY = ((i - 3) / 3) * (boxH * 0.42);
      const ex = lerp(prismSize * 0.2, boxW * 0.42, rayProgress);
      const ey = lerp(0, spreadY, rayProgress);
      ctx.strokeStyle = band.color;
      ctx.lineWidth = 6 * scaleFactor;
      ctx.beginPath();
      ctx.moveTo(prismSize * 0.18, (i - 3) * 3 * scaleFactor);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      if (rayProgress > 0.65) {
        ctx.globalAlpha = (rayProgress - 0.65) / 0.35;
        ctx.font = `600 ${Math.round(15 * scaleFactor)}px "${fontFamily}", "Noto Sans Thai", sans-serif`;
        ctx.fillStyle = band.color;
        ctx.textAlign = 'left';
        ctx.fillText(band.label, ex + 10 * scaleFactor, ey + 4 * scaleFactor);
      }
    });

    // Triangle Prism
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.18)';
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.75)';
    ctx.lineWidth = 3 * scaleFactor;
    ctx.beginPath();
    ctx.moveTo(0, -prismSize * 0.6);
    ctx.lineTo(prismSize * 0.6, prismSize * 0.5);
    ctx.lineTo(-prismSize * 0.6, prismSize * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (el.type === 'water_molecule') {
    // Animated H2O molecules scattering blue light waves
    const molCount = 7;
    for (let i = 0; i < molCount; i++) {
      const mx = ((i - 3) / 3.4) * (boxW * 0.44);
      const my = Math.sin(localTime * 2 + i * 1.1) * (boxH * 0.14);
      const rO = 18 * scaleFactor;
      const rH = 10 * scaleFactor;

      // Scattering blue halo wave
      const waveR = ((localTime * 38 + i * 25) % 90) * scaleFactor + rO;
      const waveAlpha = Math.max(0, 1 - waveR / (110 * scaleFactor));
      ctx.strokeStyle = `rgba(56, 189, 248, ${waveAlpha * 0.65})`;
      ctx.lineWidth = 2.5 * scaleFactor;
      ctx.beginPath();
      ctx.arc(mx, my, waveR, 0, Math.PI * 2);
      ctx.stroke();

      // Oxygen sphere
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.arc(mx, my, rO, 0, Math.PI * 2);
      ctx.fill();

      // 2 Hydrogen spheres
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.arc(mx - rO * 0.95, my + rO * 0.65, rH, 0, Math.PI * 2);
      ctx.arc(mx + rO * 0.95, my + rO * 0.65, rH, 0, Math.PI * 2);
      ctx.fill();

      // Scattered upward blue photons
      const pY = my - ((localTime * 80 + i * 40) % (boxH * 0.5));
      ctx.fillStyle = '#7DD3FC';
      ctx.beginPath();
      ctx.arc(mx + Math.sin(localTime * 5 + i) * 14 * scaleFactor, pY, 5 * scaleFactor, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (el.type === 'glass_vs_ocean') {
    const cardW = boxW * 0.42;
    const cardH = boxH * 0.88;
    const leftX = -boxW * 0.25;
    const rightX = boxW * 0.25;

    // Left Card: Glass of Water (10 cm)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(leftX - cardW / 2, -cardH / 2, cardW, cardH, 16 * scaleFactor);
    ctx.fill();
    ctx.stroke();

    // Draw Glass
    const gw = cardW * 0.36;
    const gh = cardH * 0.46;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.16)';
    ctx.strokeStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.roundRect(leftX - gw / 2, -gh / 2 - 10 * scaleFactor, gw, gh, 8 * scaleFactor);
    ctx.fill();
    ctx.stroke();

    // Clear light passes straight through
    const beamProg = (localTime * 0.6) % 1;
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 3 * scaleFactor;
    ctx.beginPath();
    ctx.moveTo(leftX - gw, -20 * scaleFactor);
    ctx.lineTo(leftX + lerp(-gw, gw, beamProg), -20 * scaleFactor);
    ctx.stroke();

    ctx.font = `600 ${Math.round(22 * scaleFactor)}px "${fontFamily}", "Noto Sans Thai", sans-serif`;
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.fillText('น้ำในแก้ว (10 ซม.)', leftX, cardH * 0.3);
    ctx.font = `400 ${Math.round(16 * scaleFactor)}px "${fontFamily}", "Noto Sans Thai", sans-serif`;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('แสงสีแดงยังไม่ถูกดูดกลืน → ใส', leftX, cardH * 0.41);

    // Right Card: Deep Ocean (100+ m)
    ctx.fillStyle = 'rgba(7, 25, 48, 0.9)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.beginPath();
    ctx.roundRect(rightX - cardW / 2, -cardH / 2, cardW, cardH, 16 * scaleFactor);
    ctx.fill();
    ctx.stroke();

    const ocGrad = ctx.createLinearGradient(rightX, -cardH * 0.32, rightX, cardH * 0.16);
    ocGrad.addColorStop(0, '#0EA5E9');
    ocGrad.addColorStop(1, '#03254C');
    ctx.fillStyle = ocGrad;
    ctx.beginPath();
    ctx.roundRect(rightX - cardW * 0.35, -cardH * 0.32, cardW * 0.7, cardH * 0.46, 10 * scaleFactor);
    ctx.fill();

    ctx.font = `600 ${Math.round(22 * scaleFactor)}px "${fontFamily}", "Noto Sans Thai", sans-serif`;
    ctx.fillStyle = '#7DD3FC';
    ctx.fillText('มหาสมุทร (100+ เมตร)', rightX, cardH * 0.3);
    ctx.font = `400 ${Math.round(16 * scaleFactor)}px "${fontFamily}", "Noto Sans Thai", sans-serif`;
    ctx.fillStyle = '#BAE6FD';
    ctx.fillText('ดูดกลืนแดง + กระเจิงฟ้า → สีฟ้าลึก', rightX, cardH * 0.41);
  } else if (el.type === 'character_presenter') {
    const r = Math.min(boxW, boxH) * 0.36;
    const breath = Math.sin(localTime * 2.4) * 4 * scaleFactor;
    // Aura ring
    ctx.strokeStyle = el.secondaryColor || '#38BDF8';
    ctx.lineWidth = 3 * scaleFactor;
    ctx.beginPath();
    ctx.arc(0, breath, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();

    // Head + shoulders stylized vector presenter
    ctx.fillStyle = el.color || '#E2E8F0';
    ctx.beginPath();
    ctx.arc(0, -r * 0.25 + breath, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, r * 0.55 + breath, r * 0.62, r * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  } else if (el.type === 'image_layer' && el.imageUrl) {
    const img = getOrLoadImage(el.imageUrl);
    if (img) {
      ctx.drawImage(img, -boxW / 2, -boxH / 2, boxW, boxH);
    }
  }

  ctx.restore();
}

const CLIENT_FORBIDDEN_REGEX =
  /\b(window|document|globalThis|self|top|parent|frames|process|require|module|exports|fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|cookie|eval|Function|setTimeout|setInterval|requestAnimationFrame|importScripts|Worker)\b|\.__proto__|while\s*\(\s*true\s*\)|for\s*\(\s*;\s*;\s*\)/;

type CompiledCustomFn = (
  ctx: CanvasRenderingContext2D,
  state: {
    width: number;
    height: number;
    localTime: number;
    sceneDuration: number;
    progress: number;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
  }
) => void;

const compiledCodeCache = new Map<string, CompiledCustomFn>();

export function compileSandboxedAnimation(code: string): { fn: CompiledCustomFn | null; error?: string } {
  const trimmed = (code || '').trim();
  if (!trimmed) return { fn: null, error: 'โค้ดแอนิเมชันว่างเปล่า' };
  if (trimmed.length > 8000) return { fn: null, error: 'โค้ดยาวเกินขีดจำกัด Sandbox (8,000 ตัวอักษร)' };
  if (CLIENT_FORBIDDEN_REGEX.test(trimmed)) {
    return { fn: null, error: 'พบคำสั่งต้องห้ามใน Sandbox (ห้ามเข้าถึง DOM, Network หรือ Storage)' };
  }
  const cached = compiledCodeCache.get(trimmed);
  if (cached) return { fn: cached };

  try {
    const wrapper = new Function(
      'ctx',
      'state',
      `"use strict";
       const window=undefined,document=undefined,globalThis=undefined,self=undefined,
             fetch=undefined,XMLHttpRequest=undefined,WebSocket=undefined,
             localStorage=undefined,sessionStorage=undefined,Function=undefined,
             eval=undefined,setTimeout=undefined,setInterval=undefined,requestAnimationFrame=undefined;
       ${trimmed}`
    ) as CompiledCustomFn;
    if (compiledCodeCache.size > 40) {
      const oldest = compiledCodeCache.keys().next().value;
      if (oldest) compiledCodeCache.delete(oldest);
    }
    compiledCodeCache.set(trimmed, wrapper);
    return { fn: wrapper };
  } catch (err) {
    return { fn: null, error: err instanceof Error ? err.message : 'Syntax error' };
  }
}

export function smokeTestAnimationCode(code: string): { passed: boolean; error?: string; drewPixels: boolean } {
  const { fn, error } = compileSandboxedAnimation(code);
  if (!fn) return { passed: false, error: error || 'Compile error', drewPixels: false };

  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { passed: false, error: 'Canvas 2D unavailable', drewPixels: false };

  try {
    for (const p of [0, 0.5, 1]) {
      ctx.clearRect(0, 0, 320, 180);
      fn(ctx, {
        width: 320,
        height: 180,
        localTime: p * 5,
        sceneDuration: 5,
        progress: p,
        primaryColor: '#0B4F7A',
        secondaryColor: '#031525',
        accentColor: '#38BDF8',
      });
    }
    const imgData = ctx.getImageData(0, 0, 320, 180).data;
    let nonZeroAlpha = 0;
    for (let i = 3; i < imgData.length; i += 16) {
      if (imgData[i] > 5) nonZeroAlpha++;
    }
    return { passed: true, drewPixels: nonZeroAlpha > 0 };
  } catch (err) {
    return {
      passed: false,
      error: err instanceof Error ? err.message : 'Runtime error in sandbox',
      drewPixels: false,
    };
  }
}

function drawSceneContent(
  ctx: CanvasRenderingContext2D,
  scene: SceneSchema,
  w: number,
  h: number,
  localTime: number,
  fontFamily: string
) {
  const duration = Math.max(0.5, scene.duration);
  const progress = Math.max(0, Math.min(1, localTime / duration));
  const camEase = getEaseFn(scene.camera.easing)(progress);
  const zoom = lerp(scene.camera.startZoom, scene.camera.endZoom, camEase);
  const panX = (lerp(scene.camera.startX, scene.camera.endX, camEase) / 100) * w;
  const panY = (lerp(scene.camera.startY, scene.camera.endY, camEase) / 100) * h;

  ctx.save();
  ctx.translate(w / 2 + panX, h / 2 + panY);
  ctx.scale(zoom, zoom);
  ctx.translate(-w / 2, -h / 2);

  drawBackground(ctx, scene, w, h, localTime, progress);

  if (scene.customCode?.validated && scene.customCode.code) {
    const { fn } = compileSandboxedAnimation(scene.customCode.code);
    if (fn) {
      ctx.save();
      try {
        fn(ctx, {
          width: w,
          height: h,
          localTime,
          sceneDuration: duration,
          progress,
          primaryColor: scene.background.primaryColor || '#031525',
          secondaryColor: scene.background.secondaryColor || '#0E4C8A',
          accentColor: scene.elements[0]?.color || '#38BDF8',
        });
      } catch {
        // Guard frame rendering from user-script runtime exceptions
      }
      ctx.restore();
    }
  }

  const sortedElements = [...scene.elements].sort((a, b) => a.layerOrder - b.layerOrder);
  for (const el of sortedElements) {
    drawVisualElement(ctx, el, w, h, localTime, progress, fontFamily);
  }

  ctx.restore();

  // Effects: color grade + vignette
  if (scene.effects.colorGrade === 'cinematic_teal') {
    ctx.fillStyle = 'rgba(6, 78, 119, 0.1)';
    ctx.fillRect(0, 0, w, h);
  } else if (scene.effects.colorGrade === 'warm_doc') {
    ctx.fillStyle = 'rgba(180, 83, 9, 0.08)';
    ctx.fillRect(0, 0, w, h);
  } else if (scene.effects.colorGrade === 'high_contrast') {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.14)';
    ctx.fillRect(0, 0, w, h);
  }

  if (scene.effects.vignette > 0.05) {
    const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(2, 6, 18, ${scene.effects.vignette * 0.72})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }
}

export function renderFrameAtTime(
  ctx: CanvasRenderingContext2D,
  project: StudioProject,
  globalTime: number,
  width: number,
  height: number,
  brandKit?: BrandKit
) {
  const scenes = project.scenes;
  if (!scenes || scenes.length === 0) {
    ctx.fillStyle = '#0B0F17';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const fontFamily = brandKit?.fontFamily || 'Noto Sans Thai';
  const totalDur = getTotalDuration(scenes);
  const t = Math.max(0, Math.min(totalDur - 0.0001, globalTime));

  // Locate current scene & elapsed local time
  let cursor = 0;
  let currentIdx = 0;
  let localTime = 0;
  for (let i = 0; i < scenes.length; i++) {
    const dur = Math.max(0.5, scenes[i].duration);
    if (t >= cursor && t < cursor + dur) {
      currentIdx = i;
      localTime = t - cursor;
      break;
    }
    cursor += dur;
  }

  const currentScene = scenes[currentIdx];
  const prevScene = currentIdx > 0 ? scenes[currentIdx - 1] : null;
  const transDur = Math.min(currentScene.transition.duration || 0.5, currentScene.duration * 0.45);
  const inTransition = prevScene && currentScene.transition.type !== 'none' && localTime < transDur;

  ctx.clearRect(0, 0, width, height);

  if (inTransition && prevScene) {
    const tr = Math.max(0, Math.min(1, localTime / Math.max(0.05, transDur)));
    const trType = currentScene.transition.type;

    if (trType === 'crossfade') {
      drawSceneContent(ctx, prevScene, width, height, prevScene.duration, fontFamily);
      ctx.save();
      ctx.globalAlpha = tr;
      drawSceneContent(ctx, currentScene, width, height, localTime, fontFamily);
      ctx.restore();
    } else if (trType === 'wipe_left') {
      drawSceneContent(ctx, prevScene, width, height, prevScene.duration, fontFamily);
      ctx.save();
      ctx.beginPath();
      ctx.rect(width * (1 - tr), 0, width * tr, height);
      ctx.clip();
      drawSceneContent(ctx, currentScene, width, height, localTime, fontFamily);
      ctx.restore();
    } else if (trType === 'slide_up') {
      drawSceneContent(ctx, prevScene, width, height, prevScene.duration, fontFamily);
      ctx.save();
      ctx.translate(0, height * (1 - tr));
      drawSceneContent(ctx, currentScene, width, height, localTime, fontFamily);
      ctx.restore();
    } else {
      // zoom_cut
      drawSceneContent(ctx, prevScene, width, height, prevScene.duration, fontFamily);
      ctx.save();
      ctx.globalAlpha = tr;
      const sc = lerp(1.18, 1.0, tr);
      ctx.translate(width / 2, height / 2);
      ctx.scale(sc, sc);
      ctx.translate(-width / 2, -height / 2);
      drawSceneContent(ctx, currentScene, width, height, localTime, fontFamily);
      ctx.restore();
    }
  } else {
    drawSceneContent(ctx, currentScene, width, height, localTime, fontFamily);
  }

  // Brand Kit Subtle Corner Mark
  if (brandKit?.logoText) {
    const scaleFactor = Math.min(width, height) / 1080;
    ctx.save();
    ctx.font = `700 ${Math.round(22 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.textAlign = 'left';
    ctx.fillText(brandKit.logoText, 36 * scaleFactor, 48 * scaleFactor);
    ctx.restore();
  }

  // Thai Subtitle Rendering
  if (currentScene.subtitle.enabled && currentScene.subtitle.text.trim()) {
    const scaleFactor = Math.min(width, height) / 1080;
    const subFont = Math.round(28 * scaleFactor);
    ctx.save();
    ctx.font = `600 ${subFont}px "${fontFamily}", "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const maxTextW = width * 0.82;
    const lines = wrapThaiText(ctx, currentScene.subtitle.text, maxTextW);
    const lineH = subFont * 1.38;
    const boxH = lines.length * lineH + 22 * scaleFactor;
    const maxLineWidth = Math.max(...lines.map((l) => ctx.measureText(l).width), 120);
    const boxW = Math.min(width * 0.9, maxLineWidth + 52 * scaleFactor);

    const pos = currentScene.subtitle.position || 'bottom';
    const centerY = pos === 'top' ? height * 0.14 : pos === 'center' ? height * 0.5 : height * 0.87;

    if (brandKit?.subtitleStyle !== 'minimal') {
      ctx.fillStyle = brandKit?.subtitleStyle === 'bold_box' ? 'rgba(2, 132, 199, 0.88)' : 'rgba(6, 11, 22, 0.78)';
      ctx.beginPath();
      ctx.roundRect(width / 2 - boxW / 2, centerY - boxH / 2, boxW, boxH, 12 * scaleFactor);
      ctx.fill();
    }

    ctx.fillStyle = '#F8FAFC';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 8 * scaleFactor;
    const startTextY = centerY - ((lines.length - 1) * lineH) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, startTextY + idx * lineH);
    });
    ctx.restore();
  }
}
