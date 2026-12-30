import * as THREE from 'three';
import type { SlotSymbolDef } from '../types/casino';

export const REEL_STRIP_WIDTH = 512;
export const REEL_STRIP_HEIGHT = 2048;
export const REEL_STRIP_SLOTS = 12;

// =========================================================================
// SHARED CANVAS2D VECTOR DRAWING PRIMITIVES (1980s/90s Bally's / IGT S2000)
// =========================================================================

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawStarburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number,
  colorInner: string,
  colorOuter: string
): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const grad = ctx.createRadialGradient(cx, cy, innerR * 0.15, cx, cy, outerR);
  grad.addColorStop(0, colorInner);
  grad.addColorStop(1, colorOuter);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
}

function drawGlint(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color = '#ffffff'
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? size : size * 0.22;
    const a = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawJewel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  highlight: string,
  mid: string,
  deep: string
): void {
  ctx.save();
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  g.addColorStop(0, highlight);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, deep);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd978';
  ctx.lineWidth = Math.max(1.2, r * 0.22);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.28, cy - r * 0.28, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRibbonBanner(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  text: string,
  bgTop: string,
  bgMid: string,
  bgBot: string,
  borderColor: string,
  textColor: string
): void {
  ctx.save();
  const x = cx - w * 0.5;
  const y = cy - h * 0.5;

  // Ribbon folded tails
  ctx.fillStyle = bgBot;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.04, y + h * 0.18);
  ctx.lineTo(x - w * 0.07, y + h * 0.18);
  ctx.lineTo(x - w * 0.02, cy);
  ctx.lineTo(x - w * 0.07, y + h * 0.92);
  ctx.lineTo(x + w * 0.08, y + h * 0.92);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + w * 0.96, y + h * 0.18);
  ctx.lineTo(x + w * 1.07, y + h * 0.18);
  ctx.lineTo(x + w * 1.02, cy);
  ctx.lineTo(x + w * 1.07, y + h * 0.92);
  ctx.lineTo(x + w * 0.92, y + h * 0.92);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Main plaque body
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 3;
  const grad = ctx.createLinearGradient(cx, y, cx, y + h);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(0.5, bgMid);
  grad.addColorStop(1, bgBot);
  roundedRectPath(ctx, x, y, w, h, h * 0.28);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Specular top gloss
  roundedRectPath(ctx, x + 3, y + 2, w - 6, h * 0.36, h * 0.2);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fill();

  // Embossed Vegas lettering
  const fontSize = Math.round(h * 0.66);
  ctx.font = `900 ${fontSize}px "Arial Black", "Impact", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, fontSize * 0.18);
  ctx.strokeStyle = '#120608';
  ctx.strokeText(text, cx, cy + 1, w * 0.9);
  ctx.fillStyle = textColor;
  ctx.fillText(text, cx, cy + 1, w * 0.9);
  ctx.restore();
}

function drawVegasNameplate(
  ctx: CanvasRenderingContext2D,
  label: string,
  cx: number,
  y: number,
  w: number,
  h: number,
  accent: string,
  darkBg = '#1b0d0a'
): void {
  ctx.save();
  const x = cx - w * 0.5;
  roundedRectPath(ctx, x, y, w, h, h * 0.34);
  const g = ctx.createLinearGradient(cx, y, cx, y + h);
  g.addColorStop(0, '#36221c');
  g.addColorStop(0.45, darkBg);
  g.addColorStop(1, '#090404');
  ctx.fillStyle = g;
  ctx.fill();

  const rim = ctx.createLinearGradient(x, y, x + w, y + h);
  rim.addColorStop(0, '#fff2b2');
  rim.addColorStop(0.5, accent);
  rim.addColorStop(1, '#9c6c18');
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const fontSize = Math.round(h * 0.68);
  ctx.font = `900 ${fontSize}px "Arial Black", "Impact", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#000000';
  ctx.strokeText(label.toUpperCase(), cx, y + h * 0.53, w * 0.9);
  const tg = ctx.createLinearGradient(cx, y + 2, cx, y + h - 2);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(0.55, '#ffe794');
  tg.addColorStop(1, accent);
  ctx.fillStyle = tg;
  ctx.fillText(label.toUpperCase(), cx, y + h * 0.53, w * 0.9);
  ctx.restore();
}

// =========================================================================
// PANEL BACKINGS (Warm Backlit Bally Reel Stock vs Jewel Enamel Medallions)
// =========================================================================

function drawReelPanelBacking(
  ctx: CanvasRenderingContext2D,
  sym: SlotSymbolDef,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (sym.isJackpot) {
    // Royal Binion's / Bally's Crimson & Gold Foil Enamel
    const bg = ctx.createRadialGradient(
      x + w * 0.5,
      y + h * 0.45,
      w * 0.05,
      x + w * 0.5,
      y + h * 0.5,
      w * 0.62
    );
    bg.addColorStop(0, '#a8142a');
    bg.addColorStop(0.58, '#540614');
    bg.addColorStop(1, '#1d0207');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    // Radiating gold rays
    drawStarburst(
      ctx,
      x + w * 0.5,
      y + h * 0.46,
      w * 0.56,
      w * 0.14,
      16,
      'rgba(255, 224, 102, 0.34)',
      'rgba(255, 180, 0, 0.02)'
    );

    // Double gold hairline frame
    roundedRectPath(ctx, x + 12, y + 6, w - 24, h - 12, 12);
    const frameGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    frameGrad.addColorStop(0, '#fff5b8');
    frameGrad.addColorStop(0.35, '#f2b705');
    frameGrad.addColorStop(0.7, '#8f5800');
    frameGrad.addColorStop(1, '#ffe47a');
    ctx.strokeStyle = frameGrad;
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (sym.isWild) {
    // Electric Velvet & Chrome Wild Card Backing
    const bg = ctx.createRadialGradient(
      x + w * 0.5,
      y + h * 0.48,
      w * 0.06,
      x + w * 0.5,
      y + h * 0.5,
      w * 0.62
    );
    bg.addColorStop(0, '#5a114f');
    bg.addColorStop(0.55, '#250529');
    bg.addColorStop(1, '#0d0214');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    drawStarburst(
      ctx,
      x + w * 0.5,
      y + h * 0.48,
      w * 0.52,
      w * 0.16,
      12,
      'rgba(255, 64, 176, 0.28)',
      'rgba(0, 245, 255, 0.02)'
    );

    // Chrome bevel frame
    roundedRectPath(ctx, x + 12, y + 6, w - 24, h - 12, 12);
    const chrome = ctx.createLinearGradient(x, y, x + w, y + h);
    chrome.addColorStop(0, '#ffffff');
    chrome.addColorStop(0.3, '#88d8ff');
    chrome.addColorStop(0.55, '#2b394a');
    chrome.addColorStop(0.8, '#e8f7ff');
    chrome.addColorStop(1, '#798da6');
    ctx.strokeStyle = chrome;
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (sym.isScatter) {
    // Midnight Sapphire Vault / Bonus Backing
    const bg = ctx.createRadialGradient(
      x + w * 0.5,
      y + h * 0.48,
      w * 0.05,
      x + w * 0.5,
      y + h * 0.5,
      w * 0.62
    );
    bg.addColorStop(0, '#0d4e78');
    bg.addColorStop(0.55, '#05223b');
    bg.addColorStop(1, '#020c18');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    drawStarburst(
      ctx,
      x + w * 0.5,
      y + h * 0.48,
      w * 0.52,
      w * 0.15,
      14,
      'rgba(0, 240, 255, 0.26)',
      'rgba(255, 215, 0, 0.02)'
    );

    roundedRectPath(ctx, x + 12, y + 6, w - 24, h - 12, 12);
    const rim = ctx.createLinearGradient(x, y, x + w, y + h);
    rim.addColorStop(0, '#8ef7ff');
    rim.addColorStop(0.5, '#ffd700');
    rim.addColorStop(1, '#00b4d8');
    ctx.strokeStyle = rim;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  } else {
    // Authentic Backlit Warm Ivory-Cream Bally S2000 Mylar Reel Stock!
    const paper = ctx.createLinearGradient(x, y, x + w, y);
    paper.addColorStop(0, '#d8cba8');
    paper.addColorStop(0.12, '#f5ecd4');
    paper.addColorStop(0.5, '#fffdf5');
    paper.addColorStop(0.88, '#f5ecd4');
    paper.addColorStop(1, '#d8cba8');
    ctx.fillStyle = paper;
    ctx.fillRect(x, y, w, h);

    // Subtle warm backlit radial glow
    const glow = ctx.createRadialGradient(
      x + w * 0.5,
      y + h * 0.48,
      w * 0.04,
      x + w * 0.5,
      y + h * 0.48,
      w * 0.46
    );
    glow.addColorStop(0, 'rgba(255, 250, 232, 0.85)');
    glow.addColorStop(1, 'rgba(232, 210, 165, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, w, h);

    // Subtle vintage brass filigree inner pin-border
    roundedRectPath(ctx, x + 16, y + 7, w - 32, h - 14, 10);
    ctx.strokeStyle = 'rgba(164, 120, 44, 0.42)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Small corner brass rivets
    const corners: [number, number][] = [
      [x + 25, y + 15],
      [x + w - 25, y + 15],
      [x + 25, y + h - 15],
      [x + w - 25, y + h - 15],
    ];
    ctx.fillStyle = 'rgba(184, 134, 48, 0.55)';
    corners.forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.restore();
}

// =========================================================================
// INDIVIDUAL HIGH-RESOLUTION CUSTOM VECTOR SYMBOL ARTISTS
// =========================================================================

function drawCrown(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Crimson velvet inner dome
  ctx.fillStyle = '#8b0a1e';
  ctx.beginPath();
  ctx.ellipse(0, 6, 48, 28, 0, Math.PI, 0);
  ctx.fill();

  // Main beveled gold crown silhouette
  const gold = ctx.createLinearGradient(-56, -34, 56, 32);
  gold.addColorStop(0, '#fff7c2');
  gold.addColorStop(0.28, '#ffd038');
  gold.addColorStop(0.55, '#c98200');
  gold.addColorStop(0.78, '#ffe97d');
  gold.addColorStop(1, '#8c5300');

  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;

  ctx.beginPath();
  ctx.moveTo(-54, 24);
  ctx.lineTo(-64, -22);
  ctx.lineTo(-32, 2);
  ctx.lineTo(-22, -34);
  ctx.lineTo(0, -4);
  ctx.lineTo(22, -34);
  ctx.lineTo(32, 2);
  ctx.lineTo(64, -22);
  ctx.lineTo(54, 24);
  ctx.closePath();
  ctx.fillStyle = gold;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#5c2e00';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Central spire
  ctx.beginPath();
  ctx.moveTo(-12, 2);
  ctx.lineTo(0, -42);
  ctx.lineTo(12, 2);
  ctx.closePath();
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.stroke();

  // Gold pearls atop tips
  const tips: [number, number][] = [
    [-64, -24],
    [-22, -36],
    [0, -44],
    [22, -36],
    [64, -24],
  ];
  tips.forEach(([tx, ty]) => {
    const pg = ctx.createRadialGradient(tx - 2, ty - 2, 1, tx, ty, 7);
    pg.addColorStop(0, '#ffffff');
    pg.addColorStop(0.5, '#ffe16b');
    pg.addColorStop(1, '#9e6200');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(tx, ty, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5c2e00';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  });

  // Crown base band
  roundedRectPath(ctx, -56, 14, 112, 18, 6);
  const bandGrad = ctx.createLinearGradient(-56, 14, 56, 32);
  bandGrad.addColorStop(0, '#b57000');
  bandGrad.addColorStop(0.25, '#fff4b0');
  bandGrad.addColorStop(0.5, '#f0a800');
  bandGrad.addColorStop(0.75, '#fff4b0');
  bandGrad.addColorStop(1, '#8c4e00');
  ctx.fillStyle = bandGrad;
  ctx.fill();
  ctx.strokeStyle = '#4a2200';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Embedded jewels
  drawJewel(ctx, 0, 23, 7, '#ff9eb5', '#e6193c', '#5e0012');
  drawJewel(ctx, -30, 23, 5.5, '#a8ffda', '#00b86b', '#004728');
  drawJewel(ctx, 30, 23, 5.5, '#a8ffda', '#00b86b', '#004728');
  drawJewel(ctx, -47, 23, 4.2, '#b0e6ff', '#0088ff', '#002c66');
  drawJewel(ctx, 47, 23, 4.2, '#b0e6ff', '#0088ff', '#002c66');

  ctx.restore();
}

function drawHorseshoe(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#fff7c4');
  g.addColorStop(0.35, '#ffbe0b');
  g.addColorStop(0.7, '#9e5c00');
  g.addColorStop(1, '#ffe885');
  ctx.strokeStyle = g;
  ctx.lineWidth = r * 0.28;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, Math.PI * 0.78, Math.PI * 2.22);
  ctx.stroke();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#5c2e00';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.98, Math.PI * 0.78, Math.PI * 2.22);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.7, Math.PI * 0.78, Math.PI * 2.22);
  ctx.stroke();

  // Nail stud marks
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * 0.88 + (i / 6) * Math.PI * 1.24;
    ctx.fillStyle = '#472100';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBeveledSeven(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fillTop: string,
  fillMid: string,
  fillBot: string,
  rimColor: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.font = `italic 900 ${Math.round(size)}px "Georgia", "Times New Roman", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Extruded dark 3D shadow
  ctx.fillStyle = '#240308';
  ctx.fillText('7', 5, 6);
  ctx.fillText('7', 3, 4);

  // Thick metallic gold/chrome outline
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(8, size * 0.14);
  ctx.strokeStyle = '#331100';
  ctx.strokeText('7', 0, 0);

  ctx.lineWidth = Math.max(5, size * 0.09);
  ctx.strokeStyle = rimColor;
  ctx.strokeText('7', 0, 0);

  // Glossy crimson/ruby enamel body gradient with built-in specular highlight band
  const g = ctx.createLinearGradient(0, -size * 0.45, 0, size * 0.45);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.16, fillTop);
  g.addColorStop(0.42, fillMid);
  g.addColorStop(0.76, fillBot);
  g.addColorStop(1, fillMid);
  ctx.fillStyle = g;
  ctx.fillText('7', 0, 0);

  // Subtle crisp inner highlight stroke
  ctx.lineWidth = Math.max(1.2, size * 0.02);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.strokeText('7', -0.5, -0.5);

  ctx.restore();
}

function drawJackpotArt(
  ctx: CanvasRenderingContext2D,
  sym: SlotSymbolDef,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.42;

  // Ornate Binion's Gold Horseshoe halo behind crown
  drawHorseshoe(ctx, cx, cy + 4, h * 0.34);

  // Radiant blazing 7s or crown centerpiece
  const labelUpper = sym.label.toUpperCase();
  if (sym.id === 'nana_jp' || labelUpper.includes('777')) {
    drawBeveledSeven(ctx, cx - 54, cy + 8, h * 0.48, '#ff7a90', '#e6002b', '#6e0014', '#ffd700');
    drawBeveledSeven(ctx, cx + 54, cy + 8, h * 0.48, '#ff7a90', '#e6002b', '#6e0014', '#ffd700');
    drawBeveledSeven(ctx, cx, cy + 4, h * 0.62, '#ff9aa8', '#ff0a37', '#820019', '#fff099');
    drawCrown(ctx, cx, cy - h * 0.22, 0.52);
  } else {
    drawCrown(ctx, cx, cy - 2, 0.86);
  }

  // Sparkling diamond glints
  drawGlint(ctx, cx - w * 0.31, cy - h * 0.2, 13, '#fff9c4');
  drawGlint(ctx, cx + w * 0.31, cy - h * 0.16, 15, '#ffffff');
  drawGlint(ctx, cx - w * 0.25, cy + h * 0.14, 9, '#ffd700');
  drawGlint(ctx, cx + w * 0.27, cy + h * 0.12, 10, '#fff9c4');

  // Top "JACKPOT" gold micro-tag
  ctx.save();
  ctx.font = '900 13px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#1f0408';
  ctx.strokeText('★ JACKPOT ★', cx, y + 17);
  ctx.fillStyle = '#ffe985';
  ctx.fillText('★ JACKPOT ★', cx, y + 17);
  ctx.restore();

  // Metallic Gold Ribbon Banner
  drawRibbonBanner(
    ctx,
    cx,
    y + h * 0.8,
    w * 0.72,
    h * 0.24,
    labelUpper,
    '#fff5b0',
    '#f5b400',
    '#9e5e00',
    '#fff9d6',
    '#290704'
  );
}

function drawWildArt(
  ctx: CanvasRenderingContext2D,
  sym: SlotSymbolDef,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.43;

  // Electric gold lightning wings on left & right
  ctx.save();
  const bolt = (dir: number) => {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 28, cy - 30);
    ctx.lineTo(cx + dir * 124, cy - 36);
    ctx.lineTo(cx + dir * 88, cy - 4);
    ctx.lineTo(cx + dir * 138, cy + 4);
    ctx.lineTo(cx + dir * 56, cy + 36);
    ctx.lineTo(cx + dir * 74, cy + 8);
    ctx.lineTo(cx + dir * 28, cy + 6);
    ctx.closePath();
    const bg = ctx.createLinearGradient(cx, cy - 36, cx + dir * 130, cy + 36);
    bg.addColorStop(0, '#fff7b0');
    bg.addColorStop(0.5, '#ffbe0b');
    bg.addColorStop(1, '#ff4d00');
    ctx.fillStyle = bg;
    ctx.shadowColor = '#ffd700';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  bolt(-1);
  bolt(1);
  ctx.restore();

  // Chrome beveled hexagonal shield badge
  ctx.save();
  ctx.beginPath();
  const rx = w * 0.25;
  const ry = h * 0.34;
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy - ry * 0.42);
  ctx.lineTo(cx + rx * 0.88, cy + ry * 0.58);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx * 0.88, cy + ry * 0.58);
  ctx.lineTo(cx - rx, cy - ry * 0.42);
  ctx.closePath();

  const shieldGrad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
  shieldGrad.addColorStop(0, '#ff3870');
  shieldGrad.addColorStop(0.5, '#b8003f');
  shieldGrad.addColorStop(1, '#4a001e');
  ctx.fillStyle = shieldGrad;
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 10;
  ctx.fill();

  const chromeRim = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  chromeRim.addColorStop(0, '#ffffff');
  chromeRim.addColorStop(0.35, '#a8d8ff');
  chromeRim.addColorStop(0.65, '#3b4a5e');
  chromeRim.addColorStop(1, '#ffffff');
  ctx.strokeStyle = chromeRim;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();

  // Bold 3D Chrome & Crimson "7" centerpiece
  drawBeveledSeven(ctx, cx, cy - 2, h * 0.54, '#ffffff', '#ff3b7f', '#80002c', '#ffe47a');

  drawGlint(ctx, cx - 86, cy - 30, 11, '#ffffff');
  drawGlint(ctx, cx + 88, cy - 26, 12, '#00f5ff');

  // WILD Chrome/Crimson Banner
  drawRibbonBanner(
    ctx,
    cx,
    y + h * 0.8,
    w * 0.72,
    h * 0.24,
    `WILD • ${sym.label.toUpperCase()}`,
    '#ff4fa3',
    '#c70059',
    '#5e002c',
    '#ffffff',
    '#fff8c4'
  );
}

function drawScatterArt(
  ctx: CanvasRenderingContext2D,
  sym: SlotSymbolDef,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.43;
  const R = h * 0.34;

  // Illuminated 12-Segment Vegas Bonus Wheel / Golden Vault Medallion
  ctx.save();
  ctx.shadowColor = 'rgba(0, 240, 255, 0.55)';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, R + 7, 0, Math.PI * 2);
  const outerRim = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  outerRim.addColorStop(0, '#fff7b2');
  outerRim.addColorStop(0.35, '#ffbe0b');
  outerRim.addColorStop(0.7, '#995c00');
  outerRim.addColorStop(1, '#fff199');
  ctx.fillStyle = outerRim;
  ctx.fill();
  ctx.restore();

  const wedgeColors = [
    '#e6194b',
    '#ffd700',
    '#00c2ff',
    '#a32eff',
    '#00d67d',
    '#ff7b00',
  ];
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R, a0, a1);
    ctx.closePath();
    ctx.fillStyle = wedgeColors[i % wedgeColors.length];
    ctx.fill();
    ctx.strokeStyle = '#fff5cc';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Brass rim bulb pegs
    const px = cx + Math.cos(a0) * (R + 3.5);
    const py = cy + Math.sin(a0) * (R + 3.5);
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#ffe066';
    ctx.beginPath();
    ctx.arc(px, py, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inner metallic vault hub
  const hubR = R * 0.44;
  const hubG = ctx.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, hubR);
  hubG.addColorStop(0, '#ffffff');
  hubG.addColorStop(0.45, '#ffe066');
  hubG.addColorStop(1, '#945600');
  ctx.fillStyle = hubG;
  ctx.beginPath();
  ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b1200';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Vault spokes or bonus star inside hub
  ctx.strokeStyle = '#5c2d00';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * hubR * 0.72, cy + Math.sin(a) * hubR * 0.72);
    ctx.lineTo(cx - Math.cos(a) * hubR * 0.72, cy - Math.sin(a) * hubR * 0.72);
    ctx.stroke();
  }
  drawJewel(ctx, cx, cy, hubR * 0.36, '#b8fbff', '#00b4d8', '#023e8a');

  // Top pointer triangle
  ctx.fillStyle = '#ff2e63';
  ctx.strokeStyle = '#fff5b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - R + 5);
  ctx.lineTo(cx - 9, cy - R - 13);
  ctx.lineTo(cx + 9, cy - R - 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawGlint(ctx, cx - R * 1.45, cy - 16, 11, '#8cf9ff');
  drawGlint(ctx, cx + R * 1.45, cy - 12, 12, '#ffe97d');

  // Illuminated BONUS plaque
  drawRibbonBanner(
    ctx,
    cx,
    y + h * 0.81,
    w * 0.74,
    h * 0.24,
    `BONUS • ${sym.label.toUpperCase()}`,
    '#30f2ff',
    '#0088cc',
    '#003c66',
    '#ffe47a',
    '#ffffff'
  );
}

function drawTripleBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const barW = w * 0.68;
  const barH = h * 0.22;
  const startY = y + h * 0.12;
  const gap = h * 0.245;

  for (let i = 0; i < 3; i++) {
    const bx = cx - barW * 0.5;
    const by = startY + i * gap;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 3;

    // Brushed brass outer frame
    const frameG = ctx.createLinearGradient(bx, by, bx + barW, by + barH);
    frameG.addColorStop(0, '#fff7c2');
    frameG.addColorStop(0.25, '#e8a810');
    frameG.addColorStop(0.55, '#8c5300');
    frameG.addColorStop(0.8, '#ffe77a');
    frameG.addColorStop(1, '#7a4500');
    roundedRectPath(ctx, bx, by, barW, barH, 6);
    ctx.fillStyle = frameG;
    ctx.fill();

    ctx.shadowColor = 'transparent';

    // Glossy ebony inset plaque
    const inset = 4.5;
    const ebonyG = ctx.createLinearGradient(cx, by + inset, cx, by + barH - inset);
    ebonyG.addColorStop(0, '#3a3430');
    ebonyG.addColorStop(0.42, '#141110');
    ebonyG.addColorStop(1, '#050404');
    roundedRectPath(ctx, bx + inset, by + inset, barW - inset * 2, barH - inset * 2, 3);
    ctx.fillStyle = ebonyG;
    ctx.fill();

    // Diagonal metallic highlight sheen
    ctx.save();
    roundedRectPath(ctx, bx + inset, by + inset, barW - inset * 2, barH - inset * 2, 3);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(bx + 18, by);
    ctx.lineTo(bx + 70, by);
    ctx.lineTo(bx + 42, by + barH);
    ctx.lineTo(bx - 10, by + barH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Bold gold-trimmed BAR typography
    const fontSize = Math.round(barH * 0.72);
    ctx.font = `900 ${fontSize}px "Arial Black", "Impact", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000000';
    ctx.strokeText('BAR', cx, by + barH * 0.54);
    const tg = ctx.createLinearGradient(cx, by + 5, cx, by + barH - 5);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.45, '#ffea94');
    tg.addColorStop(1, '#d98a00');
    ctx.fillStyle = tg;
    ctx.fillText('BAR', cx, by + barH * 0.54);
    ctx.restore();
  }

  // Side 3X gold medallions
  const draw3x = (tx: number) => {
    ctx.save();
    ctx.font = '900 22px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#291000';
    ctx.strokeText('3X', tx, y + h * 0.49);
    ctx.fillStyle = '#ffd038';
    ctx.fillText('3X', tx, y + h * 0.49);
    ctx.restore();
  };
  draw3x(x + w * 0.1);
  draw3x(x + w * 0.9);
}

function drawLibertyBell(
  ctx: CanvasRenderingContext2D,
  sym: SlotSymbolDef,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.44;
  const s = h * 0.0082;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);

  // Swinging brass clapper
  const clapperG = ctx.createRadialGradient(8, 35, 2, 12, 40, 14);
  clapperG.addColorStop(0, '#fff7c4');
  clapperG.addColorStop(0.5, '#d98a00');
  clapperG.addColorStop(1, '#4a2200');
  ctx.fillStyle = clapperG;
  ctx.beginPath();
  ctx.arc(10, 41, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3b1900';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Top hanging crown loop
  ctx.strokeStyle = '#8c4e00';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(0, -45, 13, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = '#ffe985';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -45, 13, Math.PI, 0);
  ctx.stroke();

  // Main 3D brass bell body
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 5;

  const bellG = ctx.createLinearGradient(-56, -42, 58, 38);
  bellG.addColorStop(0, '#7d4700');
  bellG.addColorStop(0.24, '#ffd747');
  bellG.addColorStop(0.42, '#fffbe0');
  bellG.addColorStop(0.62, '#e39a00');
  bellG.addColorStop(0.84, '#8f4d00');
  bellG.addColorStop(1, '#e8b020');

  ctx.beginPath();
  ctx.moveTo(-24, -38);
  ctx.bezierCurveTo(-40, -26, -38, 8, -58, 28);
  ctx.quadraticCurveTo(0, 44, 58, 28);
  ctx.bezierCurveTo(38, 8, 40, -26, 24, -38);
  ctx.quadraticCurveTo(0, -48, -24, -38);
  ctx.closePath();
  ctx.fillStyle = bellG;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#4a2200';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Engraved decorative brass rings
  ctx.strokeStyle = 'rgba(115, 58, 0, 0.72)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-43, 12);
  ctx.quadraticCurveTo(0, 22, 43, 12);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-36, -10);
  ctx.quadraticCurveTo(0, -3, 36, -10);
  ctx.stroke();

  // Specular vertical brass sheen
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(-14, -4, 7, 25, 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Classic Liberty Bell crack detail
  ctx.strokeStyle = '#4d2300';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(14, 31);
  ctx.lineTo(10, 18);
  ctx.lineTo(16, 10);
  ctx.lineTo(12, 1);
  ctx.stroke();

  ctx.restore();

  drawGlint(ctx, cx - 22, cy - 22, 11, '#ffffff');
  drawVegasNameplate(ctx, sym.label, cx, y + h * 0.76, w * 0.56, h * 0.19, '#ffd700');
}

function drawCherries(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.45;

  ctx.save();
  // Stems
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1b5e20';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy + 6);
  ctx.quadraticCurveTo(cx - 34, cy - 42, cx + 6, cy - 52);
  ctx.moveTo(cx + 42, cy + 12);
  ctx.quadraticCurveTo(cx + 34, cy - 30, cx + 6, cy - 52);
  ctx.stroke();

  ctx.strokeStyle = '#52c45a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy + 6);
  ctx.quadraticCurveTo(cx - 34, cy - 42, cx + 6, cy - 52);
  ctx.moveTo(cx + 42, cy + 12);
  ctx.quadraticCurveTo(cx + 34, cy - 30, cx + 6, cy - 52);
  ctx.stroke();

  // Veined emerald leaf
  ctx.save();
  ctx.translate(cx + 22, cy - 46);
  ctx.rotate(-0.28);
  const leafG = ctx.createLinearGradient(-22, -16, 42, 18);
  leafG.addColorStop(0, '#5ef27c');
  leafG.addColorStop(0.55, '#19993c');
  leafG.addColorStop(1, '#084d1a');
  ctx.fillStyle = leafG;
  ctx.beginPath();
  ctx.moveTo(-14, 2);
  ctx.quadraticCurveTo(12, -24, 48, -2);
  ctx.quadraticCurveTo(14, 22, -14, 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#073b13';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200,255,205,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-10, 1);
  ctx.lineTo(38, -2);
  ctx.stroke();
  ctx.restore();

  // Draw two glossy ruby cherries
  const drawSingleCherry = (ox: number, oy: number, r: number) => {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.42)';
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 5;

    const cg = ctx.createRadialGradient(ox - r * 0.34, oy - r * 0.34, r * 0.08, ox, oy, r);
    cg.addColorStop(0, '#ff7d93');
    cg.addColorStop(0.28, '#e6002e');
    cg.addColorStop(0.75, '#8f001b');
    cg.addColorStop(1, '#3d000b');

    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#3d000b';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Glossy white crescent reflection
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.ellipse(ox - r * 0.36, oy - r * 0.32, r * 0.25, r * 0.13, -0.68, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(ox - r * 0.14, oy - r * 0.48, r * 0.09, 0, Math.PI * 2);
    ctx.fill();

    // Rim light at bottom-right
    ctx.strokeStyle = 'rgba(255,130,155,0.42)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ox, oy, r * 0.84, 0.3, 1.4);
    ctx.stroke();
    ctx.restore();
  };

  drawSingleCherry(cx - 44, cy + 12, h * 0.22);
  drawSingleCherry(cx + 40, cy + 18, h * 0.225);
  ctx.restore();

  drawVegasNameplate(ctx, 'CHERRY', cx, y + h * 0.77, w * 0.56, h * 0.18, '#ff3b5c');
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  sym: SlotSymbolDef,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.43;
  const isRuby = sym.label.toUpperCase().includes('RUBY');
  const rx = h * 0.38;
  const ry = h * 0.3;

  const palette = isRuby
    ? ['#ffd6e0', '#ff4d79', '#c9003b', '#ff85a6', '#7a0024', '#ff1a5b']
    : ['#ffffff', '#8ef7ff', '#0096c7', '#ccfaff', '#023e8a', '#38d9ff'];

  ctx.save();
  ctx.shadowColor = isRuby ? 'rgba(255,40,90,0.45)' : 'rgba(0,220,255,0.45)';
  ctx.shadowBlur = 12;

  const topL = cx - rx * 0.62;
  const topR = cx + rx * 0.62;
  const topY = cy - ry * 0.86;
  const midY = cy - ry * 0.18;
  const botY = cy + ry * 0.96;

  // Outer silhouette
  ctx.beginPath();
  ctx.moveTo(topL, topY);
  ctx.lineTo(topR, topY);
  ctx.lineTo(cx + rx, midY);
  ctx.lineTo(cx, botY);
  ctx.lineTo(cx - rx, midY);
  ctx.closePath();
  ctx.fillStyle = palette[2];
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Facets
  const facet = (pts: [number, number][], color: string) => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  };

  // Crown facets
  facet([[topL, topY], [cx - rx * 0.32, midY], [cx - rx, midY]], palette[1]);
  facet([[topL, topY], [topR, topY], [cx + rx * 0.32, midY], [cx - rx * 0.32, midY]], palette[0]);
  facet([[topR, topY], [cx + rx, midY], [cx + rx * 0.32, midY]], palette[3]);

  // Pavilion facets
  facet([[cx - rx, midY], [cx - rx * 0.32, midY], [cx, botY]], palette[4]);
  facet([[cx - rx * 0.32, midY], [cx + rx * 0.32, midY], [cx, botY]], palette[5]);
  facet([[cx + rx * 0.32, midY], [cx + rx, midY], [cx, botY]], palette[2]);

  // Crisp outer stroke
  ctx.beginPath();
  ctx.moveTo(topL, topY);
  ctx.lineTo(topR, topY);
  ctx.lineTo(cx + rx, midY);
  ctx.lineTo(cx, botY);
  ctx.lineTo(cx - rx, midY);
  ctx.closePath();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();

  drawGlint(ctx, cx - rx * 0.55, topY + 6, 13, '#ffffff');
  drawGlint(ctx, cx + rx * 0.65, midY - 4, 10, '#ffffff');

  drawVegasNameplate(
    ctx,
    sym.label,
    cx,
    y + h * 0.77,
    w * 0.56,
    h * 0.18,
    isRuby ? '#ff4d79' : '#5ef2ff'
  );
}

function drawTripleSevens(
  ctx: CanvasRenderingContext2D,
  sym: SlotSymbolDef,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.44;
  drawStarburst(ctx, cx, cy, w * 0.38, w * 0.14, 12, 'rgba(255,140,0,0.28)', 'rgba(255,0,40,0)');
  drawBeveledSeven(ctx, cx - 64, cy + 6, h * 0.52, '#ff8aa0', '#dc002b', '#660013', '#ffd700');
  drawBeveledSeven(ctx, cx + 64, cy + 6, h * 0.52, '#ff8aa0', '#dc002b', '#660013', '#ffd700');
  drawBeveledSeven(ctx, cx, cy, h * 0.64, '#ffb3c0', '#ff0833', '#7a0017', '#fff29e');
  drawGlint(ctx, cx - 72, cy - 30, 11, '#fff5b8');
  drawGlint(ctx, cx + 72, cy - 26, 12, '#ffffff');
  drawVegasNameplate(ctx, sym.label, cx, y + h * 0.77, w * 0.58, h * 0.18, '#ff425b');
}

function drawLemon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.44;

  ctx.save();
  // Green leaves behind lemon
  ctx.fillStyle = '#1d9636';
  ctx.strokeStyle = '#094214';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(cx + 38, cy - 28, 28, 12, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Plump lemon silhouette
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);
  ctx.shadowColor = 'rgba(0,0,0,0.38)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 5;

  const lg = ctx.createRadialGradient(-20, -18, 6, 0, 0, 74);
  lg.addColorStop(0, '#ffffc4');
  lg.addColorStop(0.35, '#ffea00');
  lg.addColorStop(0.8, '#e0a800');
  lg.addColorStop(1, '#9c6c00');

  ctx.beginPath();
  ctx.moveTo(-66, 0);
  ctx.bezierCurveTo(-56, -42, 56, -42, 66, 0);
  ctx.bezierCurveTo(56, 42, -56, 42, -66, 0);
  ctx.closePath();
  ctx.fillStyle = lg;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#6e4700';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Glossy specular shine
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-18, -15, 24, 9, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Subtle citrus dimples
  ctx.fillStyle = 'rgba(150,100,0,0.28)';
  for (const [dx, dy] of [[24, 6], [34, -4], [14, 15], [26, 16], [-28, 14]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  drawVegasNameplate(ctx, 'LEMON', cx, y + h * 0.77, w * 0.54, h * 0.18, '#f0d900');
}

function drawOrange(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.44;
  const r = h * 0.28;

  ctx.save();
  // Emerald leaf
  ctx.fillStyle = '#20a03a';
  ctx.strokeStyle = '#094214';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(cx + 26, cy - r + 2, 24, 11, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glossy orange sphere
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 5;
  const og = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.08, cx, cy, r);
  og.addColorStop(0, '#ffe184');
  og.addColorStop(0.32, '#ff9500');
  og.addColorStop(0.78, '#d95300');
  og.addColorStop(1, '#7a2500');
  ctx.fillStyle = og;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#5e1c00';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Specular highlight
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.36, cy - r * 0.32, r * 0.26, r * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fill();

  // Stem button
  ctx.fillStyle = '#1b5e20';
  ctx.beginPath();
  ctx.arc(cx, cy - r + 4, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawVegasNameplate(ctx, 'ORANGE', cx, y + h * 0.77, w * 0.56, h * 0.18, '#ff9e2c');
}

function drawMelon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.35;
  const r = h * 0.36;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 5;

  // Outer green rind arc
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.closePath();
  ctx.fillStyle = '#0e7a34';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#063d18';
  ctx.lineWidth = 3;
  ctx.stroke();

  // White pith band
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.closePath();
  ctx.fillStyle = '#e8ffd9';
  ctx.fill();

  // Juicy ruby flesh
  const fg = ctx.createRadialGradient(cx, cy + 8, 6, cx, cy + 16, r * 0.8);
  fg.addColorStop(0, '#ff6b8b');
  fg.addColorStop(0.55, '#e8103c');
  fg.addColorStop(1, '#9e0020');
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.closePath();
  ctx.fillStyle = fg;
  ctx.fill();

  // Glossy teardrop seeds
  ctx.fillStyle = '#1f0b0e';
  const seeds: [number, number][] = [
    [-26, 22], [-10, 32], [10, 32], [26, 22], [0, 18], [-18, 12], [18, 12],
  ];
  seeds.forEach(([sx, sy]) => {
    ctx.beginPath();
    ctx.ellipse(cx + sx, cy + sy, 3.2, 5.2, sx * 0.015, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  drawVegasNameplate(ctx, 'MELON', cx, y + h * 0.77, w * 0.56, h * 0.18, '#38e878');
}

function drawGrape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.44;
  const br = h * 0.095;

  ctx.save();
  // Vine stem & leaf
  ctx.strokeStyle = '#1f6e27';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 42);
  ctx.quadraticCurveTo(cx + 8, cy - 56, cx + 22, cy - 52);
  ctx.stroke();

  ctx.fillStyle = '#25a844';
  ctx.strokeStyle = '#094518';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx - 18, cy - 40, 20, 10, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const berries: [number, number][] = [
    [-28, -22], [0, -24], [28, -22],
    [-20, -4], [0, -4], [20, -4],
    [-12, 14], [12, 14],
    [0, 30],
  ];

  berries.forEach(([bx, by]) => {
    const px = cx + bx;
    const py = cy + by;
    const gg = ctx.createRadialGradient(px - br * 0.32, py - br * 0.32, 1.5, px, py, br);
    gg.addColorStop(0, '#e3a6ff');
    gg.addColorStop(0.4, '#8b2be2');
    gg.addColorStop(1, '#2b0552');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(px, py, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c0236';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(px - br * 0.3, py - br * 0.3, br * 0.24, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  drawVegasNameplate(ctx, 'GRAPE', cx, y + h * 0.77, w * 0.56, h * 0.18, '#c47dff');
}

function drawThemedEmblem(
  ctx: CanvasRenderingContext2D,
  sym: SlotSymbolDef,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.42;
  const id = sym.id.toLowerCase();
  const r = h * 0.31;

  // Ornate beveled metallic casino medallion backing for themed emblems
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 4;

  const rim = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rim.addColorStop(0, '#fff7c4');
  rim.addColorStop(0.35, '#e8a810');
  rim.addColorStop(0.7, '#7a4700');
  rim.addColorStop(1, '#ffe985');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  const core = ctx.createRadialGradient(cx, cy - r * 0.2, 4, cx, cy, r);
  core.addColorStop(0, sym.bg || '#26143a');
  core.addColorStop(1, '#08040e');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = sym.color;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
  ctx.stroke();

  // Clip inside medallion for custom vector artwork
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, 0, Math.PI * 2);
  ctx.clip();

  if (id === 'palm') {
    // 1986 Synthwave Sunset Disc & Palm Silhouette
    const sunG = ctx.createLinearGradient(cx, cy - r, cx, cy + r * 0.4);
    sunG.addColorStop(0, '#fff066');
    sunG.addColorStop(0.55, '#ff6e27');
    sunG.addColorStop(1, '#ff1e88');
    ctx.fillStyle = sunG;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, r * 0.68, 0, Math.PI * 2);
    ctx.fill();

    // Retro horizontal scan slices across sunset
    ctx.fillStyle = '#120726';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(cx - r, cy + 12 + i * 8, r * 2, 2.5 + i * 0.8);
    }

    // Palm trunk & fronds
    ctx.strokeStyle = '#061f14';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + r);
    ctx.quadraticCurveTo(cx - 4, cy + 8, cx + 6, cy - 16);
    ctx.stroke();
    ctx.fillStyle = '#00e68a';
    const frondAngles = [-2.6, -2.0, -1.2, -0.4, 0.25];
    frondAngles.forEach((a) => {
      ctx.save();
      ctx.translate(cx + 6, cy - 16);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(18, -12, 34, 4);
      ctx.quadraticCurveTo(14, -2, 0, 0);
      ctx.fill();
      ctx.restore();
    });
  } else if (id === 'cocktail') {
    // Glossy Neon Martini Glass
    ctx.strokeStyle = '#e0f7ff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy - 24);
    ctx.lineTo(cx + 28, cy - 24);
    ctx.lineTo(cx, cy + 8);
    ctx.closePath();
    ctx.stroke();
    const drinkG = ctx.createLinearGradient(cx, cy - 18, cx, cy + 6);
    drinkG.addColorStop(0, '#ff52a8');
    drinkG.addColorStop(1, '#ffbe0b');
    ctx.fillStyle = drinkG;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy - 17);
    ctx.lineTo(cx + 22, cy - 17);
    ctx.lineTo(cx, cy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, cy + 8);
    ctx.lineTo(cx, cy + 32);
    ctx.moveTo(cx - 18, cy + 32);
    ctx.lineTo(cx + 18, cy + 32);
    ctx.stroke();
    // Straw & cherry
    ctx.strokeStyle = '#00f6ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy - 6);
    ctx.lineTo(cx + 22, cy - 34);
    ctx.stroke();
    ctx.fillStyle = '#ff1744';
    ctx.beginPath();
    ctx.arc(cx + 8, cy - 20, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'cassette') {
    // 1988 Chrome Audio Cassette
    roundedRectPath(ctx, cx - 34, cy - 22, 68, 44, 5);
    ctx.fillStyle = '#1b2838';
    ctx.fill();
    ctx.strokeStyle = '#78d5ff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#ff2ef5';
    ctx.fillRect(cx - 28, cy - 16, 56, 11);
    ctx.fillStyle = '#0d141d';
    ctx.fillRect(cx - 24, cy - 2, 48, 16);
    for (const dx of [-13, 13]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + dx, cy + 6, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b2838';
      ctx.beginPath();
      ctx.arc(cx + dx, cy + 6, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'flamingo') {
    // Neon Miami Flamingo Silhouette
    ctx.strokeStyle = '#ff66c4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy + 10);
    ctx.lineTo(cx - 2, cy + 36);
    ctx.moveTo(cx + 6, cy + 10);
    ctx.lineTo(cx - 10, cy + 24);
    ctx.stroke();
    ctx.fillStyle = '#ff5ec4';
    ctx.beginPath();
    ctx.ellipse(cx + 2, cy + 4, 20, 12, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff85d4';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy - 2);
    ctx.bezierCurveTo(cx + 22, cy - 24, cx - 10, cy - 36, cx - 6, cy - 22);
    ctx.stroke();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 22);
    ctx.lineTo(cx - 19, cy - 16);
    ctx.lineTo(cx - 11, cy - 14);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'dice') {
    // Pair of Ruby Las Vegas Casino Dice
    const drawDie = (dx: number, dy: number, rot: number, pips: [number, number][]) => {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(rot);
      roundedRectPath(ctx, -18, -18, 36, 36, 6);
      const dg = ctx.createLinearGradient(-18, -18, 18, 18);
      dg.addColorStop(0, '#ff3b5c');
      dg.addColorStop(1, '#85001c');
      ctx.fillStyle = dg;
      ctx.fill();
      ctx.strokeStyle = '#ffe082';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      pips.forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    };
    drawDie(cx - 15, cy - 4, -0.22, [[-8, -8], [0, 0], [8, 8], [-8, 8], [8, -8]]);
    drawDie(cx + 16, cy + 8, 0.24, [[-8, -8], [8, 8], [-8, 8], [8, -8]]);
  } else if (id === 'scarab') {
    // Jeweled Golden & Emerald Scarab
    ctx.fillStyle = '#ffd038';
    ctx.beginPath();
    ctx.moveTo(cx - 38, cy - 8);
    ctx.quadraticCurveTo(cx - 24, cy - 24, cx - 10, cy - 4);
    ctx.lineTo(cx - 32, cy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 38, cy - 8);
    ctx.quadraticCurveTo(cx + 24, cy - 24, cx + 10, cy - 4);
    ctx.lineTo(cx + 32, cy + 12);
    ctx.closePath();
    ctx.fill();
    const sg = ctx.createRadialGradient(cx - 5, cy - 6, 3, cx, cy + 4, 24);
    sg.addColorStop(0, '#85ffbd');
    sg.addColorStop(0.55, '#00b86b');
    sg.addColorStop(1, '#00472b');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 17, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx, cy + 28);
    ctx.stroke();
    drawJewel(ctx, cx, cy - 24, 8, '#fff7b0', '#ffaa00', '#9c4c00');
  } else if (id === 'eye') {
    // Golden Eye of Horus
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 30, cy - 12);
    ctx.quadraticCurveTo(cx, cy - 28, cx + 30, cy - 10);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy);
    ctx.quadraticCurveTo(cx, cy - 18, cx + 28, cy);
    ctx.quadraticCurveTo(cx, cy + 18, cx - 28, cy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 3;
    ctx.stroke();
    drawJewel(ctx, cx, cy, 9, '#94f7ff', '#0077b6', '#03045e');
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 12);
    ctx.lineTo(cx - 4, cy + 30);
    ctx.moveTo(cx + 8, cy + 10);
    ctx.quadraticCurveTo(cx + 24, cy + 24, cx + 14, cy + 30);
    ctx.stroke();
  } else if (id === 'camel' || id === 'coin') {
    // Stacked Ancient Vegas Gold Coins
    for (let i = 2; i >= 0; i--) {
      const oy = cy + 16 - i * 13;
      const ox = cx + (i - 1) * 5;
      const cg = ctx.createLinearGradient(ox - 28, oy - 12, ox + 28, oy + 12);
      cg.addColorStop(0, '#fff7b2');
      cg.addColorStop(0.5, '#f5b400');
      cg.addColorStop(1, '#8c5300');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(ox, oy, 28, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5c2d00';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    drawGlint(ctx, cx - 10, cy - 14, 11, '#ffffff');
  } else if (id === 'sun') {
    // Radiant Golden Ra Sunburst
    drawStarburst(ctx, cx, cy, r * 0.86, r * 0.44, 12, '#fff5a8', '#ff7b00');
    drawJewel(ctx, cx, cy, r * 0.36, '#ffffff', '#ffd000', '#c45100');
  } else if (id === 'snake') {
    // Royal Golden & Emerald Cobra
    ctx.fillStyle = '#00c96e';
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 28);
    ctx.bezierCurveTo(cx + 28, cy - 20, cx + 26, cy + 6, cx + 8, cy + 10);
    ctx.lineTo(cx + 8, cy + 32);
    ctx.lineTo(cx - 8, cy + 32);
    ctx.lineTo(cx - 8, cy + 10);
    ctx.bezierCurveTo(cx - 26, cy + 6, cx - 28, cy - 20, cx, cy - 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff1744';
    ctx.beginPath();
    ctx.arc(cx - 7, cy - 12, 3.2, 0, Math.PI * 2);
    ctx.arc(cx + 7, cy - 12, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'vinyl') {
    // Gleaming 12-inch Vinyl Record
    ctx.fillStyle = '#121218';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(112,248,255,0.45)';
    ctx.lineWidth = 1.6;
    for (let gr = 18; gr <= 36; gr += 6) {
      ctx.beginPath();
      ctx.arc(cx, cy, gr, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ff2e93';
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'mic') {
    // Vintage Chrome Ribbon Microphone
    const mg = ctx.createLinearGradient(cx - 18, cy - 28, cx + 18, cy + 8);
    mg.addColorStop(0, '#ffffff');
    mg.addColorStop(0.5, '#99b4cc');
    mg.addColorStop(1, '#364559');
    roundedRectPath(ctx, cx - 16, cy - 30, 32, 40, 14);
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.strokeStyle = '#ff85e4';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = '#243040';
    ctx.lineWidth = 2;
    for (let ly = -20; ly <= 0; ly += 6) {
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy + ly);
      ctx.lineTo(cx + 13, cy + ly);
      ctx.stroke();
    }
    ctx.strokeStyle = '#dbe7f5';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 12);
    ctx.lineTo(cx, cy + 32);
    ctx.moveTo(cx - 16, cy + 32);
    ctx.lineTo(cx + 16, cy + 32);
    ctx.stroke();
  } else if (id === 'sax') {
    // Polished Brass Tenor Saxophone
    ctx.strokeStyle = '#ffd038';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy - 28);
    ctx.lineTo(cx - 4, cy - 22);
    ctx.lineTo(cx + 2, cy + 16);
    ctx.arc(cx + 12, cy + 16, 10, Math.PI, 0, true);
    ctx.lineTo(cx + 22, cy - 2);
    ctx.stroke();
    ctx.fillStyle = '#fff3a8';
    ctx.beginPath();
    ctx.ellipse(cx + 22, cy - 4, 11, 6, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'roller') {
    // Retro Neon Quad Roller Skate
    ctx.fillStyle = '#ff4d8d';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy - 24);
    ctx.lineTo(cx - 2, cy - 24);
    ctx.lineTo(cx + 4, cy - 4);
    ctx.lineTo(cx + 26, cy + 2);
    ctx.lineTo(cx + 26, cy + 14);
    ctx.lineTo(cx - 22, cy + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (const wx of [-14, 14]) {
      ctx.fillStyle = '#00f5ff';
      ctx.beginPath();
      ctx.arc(cx + wx, cy + 22, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd700';
      ctx.stroke();
    }
  } else if (id === 'note') {
    // Neon Double Eighth Music Notes
    ctx.fillStyle = '#8f9bff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx - 16, cy + 18, 11, 8, -0.3, 0, Math.PI * 2);
    ctx.ellipse(cx + 16, cy + 12, 11, 8, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#00f5ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy + 16);
    ctx.lineTo(cx - 7, cy - 22);
    ctx.lineTo(cx + 25, cy - 28);
    ctx.lineTo(cx + 25, cy + 10);
    ctx.stroke();
  } else if (id === 'koi') {
    // Golden & Vermilion Imperial Koi
    ctx.fillStyle = '#ff6d2e';
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy - 16);
    ctx.quadraticCurveTo(cx + 12, cy - 28, cx + 26, cy + 4);
    ctx.quadraticCurveTo(cx + 4, cy + 26, cx - 18, cy + 6);
    ctx.quadraticCurveTo(cx - 32, cy + 18, cx - 34, cy - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + 8, cy - 6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(cx + 14, cy - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'fan') {
    // Ornate Imperial Folding Fan
    ctx.beginPath();
    ctx.moveTo(cx, cy + 22);
    ctx.arc(cx, cy + 22, 42, Math.PI * 1.15, Math.PI * 1.85);
    ctx.closePath();
    const fanG = ctx.createRadialGradient(cx, cy + 22, 6, cx, cy + 22, 42);
    fanG.addColorStop(0, '#ffd700');
    fanG.addColorStop(0.55, '#ff2e63');
    fanG.addColorStop(1, '#850026');
    ctx.fillStyle = fanG;
    ctx.fill();
    ctx.strokeStyle = '#ffe680';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (id === 'jade') {
    // Carved Imperial Emerald Jade Bi-Disc
    const jg = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, 32);
    jg.addColorStop(0, '#a8ffcf');
    jg.addColorStop(0.55, '#00c96e');
    jg.addColorStop(1, '#024d29');
    ctx.fillStyle = jg;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#08040e';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'fire') {
    // Festive Crimson & Gold Firecracker Bundle
    for (const dx of [-13, 0, 13]) {
      roundedRectPath(ctx, cx + dx - 6, cy - 16, 12, 40, 4);
      ctx.fillStyle = '#e6192e';
      ctx.fill();
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    drawGlint(ctx, cx, cy - 26, 16, '#ffe97d');
  } else if (id === 'champagne') {
    // Foil-Wrapped Gold Champagne Bottle & Fizz
    ctx.fillStyle = '#18542a';
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2.2;
    roundedRectPath(ctx, cx - 12, cy - 2, 24, 34, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd038';
    ctx.fillRect(cx - 6, cy - 28, 12, 28);
    ctx.fillStyle = '#fff9d6';
    for (const [bx, by, br] of [[-16, -24, 4], [14, -28, 5], [4, -36, 3.5], [22, -16, 3]]) {
      ctx.beginPath();
      ctx.arc(cx + bx, cy + by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'watch') {
    // Luxury Solid Gold Chronograph Watch
    ctx.fillStyle = '#d49617';
    ctx.fillRect(cx - 12, cy - 38, 24, 76);
    ctx.strokeStyle = '#5c3300';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 12, cy - 38, 24, 76);
    ctx.fillStyle = '#ffd84d';
    ctx.beginPath();
    ctx.arc(cx, cy, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#073b24';
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff5b8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - 11);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 9, cy + 4);
    ctx.stroke();
  } else if (id === 'chip') {
    // Authentic Las Vegas $1000 Clay Casino Chip
    ctx.fillStyle = '#e62249';
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fff5d6';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '900 14px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8f0020';
    ctx.fillText('$1K', cx, cy + 1);
  } else if (id === 'spade') {
    // Glossy Royal Ace of Spades
    const sg = ctx.createLinearGradient(cx - 22, cy - 28, cx + 22, cy + 28);
    sg.addColorStop(0, '#eef7ff');
    sg.addColorStop(0.5, '#3b5278');
    sg.addColorStop(1, '#0c1324');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 30);
    ctx.bezierCurveTo(cx + 36, cy - 2, cx + 26, cy + 24, cx + 4, cy + 12);
    ctx.lineTo(cx + 12, cy + 30);
    ctx.lineTo(cx - 12, cy + 30);
    ctx.lineTo(cx - 4, cy + 12);
    ctx.bezierCurveTo(cx - 26, cy + 24, cx - 36, cy - 2, cx, cy - 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  } else if (id === 'heart') {
    // Faceted Ruby Playing-Card Heart
    const hg = ctx.createRadialGradient(cx - 10, cy - 12, 4, cx, cy + 4, 34);
    hg.addColorStop(0, '#ff9eb5');
    hg.addColorStop(0.4, '#e60036');
    hg.addColorStop(1, '#6b001a');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 28);
    ctx.bezierCurveTo(cx - 38, cy + 6, cx - 34, cy - 28, cx, cy - 10);
    ctx.bezierCurveTo(cx + 34, cy - 28, cx + 38, cy + 6, cx, cy + 28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffe082';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  } else if (id === 'clover') {
    // Emerald Four-Leaf Lucky Clover
    ctx.strokeStyle = '#0e6e2e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 6);
    ctx.quadraticCurveTo(cx + 6, cy + 24, cx + 14, cy + 34);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
      const lg = ctx.createRadialGradient(0, -14, 2, 0, -14, 18);
      lg.addColorStop(0, '#9effbe');
      lg.addColorStop(0.6, '#14b84d');
      lg.addColorStop(1, '#065722');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-18, -10, -14, -30, 0, -20);
      ctx.bezierCurveTo(14, -30, 18, -10, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffe680';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Rich default Golden Horseshoe & Starburst Casino Emblem
    drawHorseshoe(ctx, cx, cy + 2, r * 0.72);
    drawStarburst(ctx, cx, cy, r * 0.42, r * 0.18, 5, '#ffffff', sym.color || '#ffd700');
  }

  ctx.restore();
  ctx.restore();

  drawGlint(ctx, cx - r * 0.92, cy - r * 0.72, 10, '#fff9c4');
  drawGlint(ctx, cx + r * 0.95, cy - r * 0.65, 9, '#ffffff');
  drawVegasNameplate(ctx, sym.label, cx, y + h * 0.77, w * 0.6, h * 0.18, sym.color || '#ffd700');
}

// =========================================================================
// PUBLIC EXPORT: drawVegasSymbol
// =========================================================================

export function drawVegasSymbol(
  ctx: CanvasRenderingContext2D,
  sym: SlotSymbolDef,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.save();
  drawReelPanelBacking(ctx, sym, x, y, w, h);

  const id = sym.id.toLowerCase();
  const label = sym.label.toUpperCase();

  if (sym.isJackpot) {
    drawJackpotArt(ctx, sym, x, y, w, h);
  } else if (sym.isWild) {
    drawWildArt(ctx, sym, x, y, w, h);
  } else if (sym.isScatter) {
    drawScatterArt(ctx, sym, x, y, w, h);
  } else if (id === 'triple_bar' || id.includes('bar') || label.includes('BAR')) {
    drawTripleBar(ctx, x, y, w, h);
  } else if (id === 'seven' || label.includes('TRIPLE 7') || label === '777') {
    drawTripleSevens(ctx, sym, x, y, w, h);
  } else if (id === 'bell' || label.includes('BELL')) {
    drawLibertyBell(ctx, sym, x, y, w, h);
  } else if (id === 'cherry' || label.includes('CHERRY')) {
    drawCherries(ctx, x, y, w, h);
  } else if (id === 'diamond' || id === 'gem' || label.includes('GEM') || label.includes('RUBY')) {
    drawDiamond(ctx, sym, x, y, w, h);
  } else if (id === 'lemon') {
    drawLemon(ctx, x, y, w, h);
  } else if (id === 'orange') {
    drawOrange(ctx, x, y, w, h);
  } else if (id === 'melon') {
    drawMelon(ctx, x, y, w, h);
  } else if (id === 'grape') {
    drawGrape(ctx, x, y, w, h);
  } else {
    drawThemedEmblem(ctx, sym, x, y, w, h);
  }

  ctx.restore();
}

// =========================================================================
// REEL STRIP DECORATION & FAST TILE CACHE HELPERS
// =========================================================================

function drawReelStripOverlays(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const panelH = h / REEL_STRIP_SLOTS;

  // Thin metallic reel panel divider bars between all 12 slots
  for (let i = 0; i < REEL_STRIP_SLOTS; i++) {
    const divY = Math.round(i * panelH);
    ctx.fillStyle = 'rgba(30, 18, 8, 0.55)';
    ctx.fillRect(0, divY, w, 3);
    const barG = ctx.createLinearGradient(0, divY, w, divY);
    barG.addColorStop(0, '#5a4320');
    barG.addColorStop(0.25, '#e8d090');
    barG.addColorStop(0.5, '#ffffff');
    barG.addColorStop(0.75, '#e8d090');
    barG.addColorStop(1, '#5a4320');
    ctx.fillStyle = barG;
    ctx.fillRect(0, divY + 1, w, 2);
  }

  // Subtle left & right recessed drum edge shadow gradients
  const leftEdge = ctx.createLinearGradient(0, 0, 26, 0);
  leftEdge.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
  leftEdge.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = leftEdge;
  ctx.fillRect(0, 0, 26, h);

  const rightEdge = ctx.createLinearGradient(w - 26, 0, w, 0);
  rightEdge.addColorStop(0, 'rgba(0, 0, 0, 0)');
  rightEdge.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
  ctx.fillStyle = rightEdge;
  ctx.fillRect(w - 26, 0, 26, h);
}

/**
 * Pre-renders every unique symbol of a machine into a cached 512x171 canvas tile
 * so reel landing stamps run in <0.1ms with zero frame drops.
 */
export function buildSymbolTileCache(
  symbols: SlotSymbolDef[]
): Map<string, HTMLCanvasElement> {
  const tileH = Math.ceil(REEL_STRIP_HEIGHT / REEL_STRIP_SLOTS);
  const cache = new Map<string, HTMLCanvasElement>();
  for (const sym of symbols) {
    if (cache.has(sym.id)) continue;
    const tile = document.createElement('canvas');
    tile.width = REEL_STRIP_WIDTH;
    tile.height = tileH;
    const tctx = tile.getContext('2d');
    if (tctx) {
      drawVegasSymbol(tctx, sym, 0, 0, REEL_STRIP_WIDTH, tileH);
    }
    cache.set(sym.id, tile);
  }
  return cache;
}

/**
 * Fast-stamps updated symbols into specific slots of an existing reel strip canvas
 * and re-applies metallic dividers & cylinder edge shading cleanly.
 */
export function stampReelStripSlots(
  canvas: HTMLCanvasElement,
  slotSymbols: SlotSymbolDef[],
  startSlot: number,
  tileCache: Map<string, HTMLCanvasElement>
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const panelH = canvas.height / REEL_STRIP_SLOTS;

  for (let i = 0; i < slotSymbols.length; i++) {
    const slotIdx = (startSlot + i) % REEL_STRIP_SLOTS;
    const sym = slotSymbols[i];
    const py = slotIdx * panelH;
    const cached = tileCache.get(sym.id);
    if (cached) {
      ctx.drawImage(cached, 0, py, canvas.width, panelH);
    } else {
      drawVegasSymbol(ctx, sym, 0, py, canvas.width, panelH);
    }
  }

  drawReelStripOverlays(ctx, canvas.width, canvas.height);
}

// =========================================================================
// PUBLIC EXPORT: makeReelDrumStripTexture (512x2048 seamless 12-panel strip)
// =========================================================================

export function makeReelDrumStripTexture(
  symbols: SlotSymbolDef[],
  stripSymbols: SlotSymbolDef[]
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = REEL_STRIP_WIDTH;
  canvas.height = REEL_STRIP_HEIGHT;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const panelH = REEL_STRIP_HEIGHT / REEL_STRIP_SLOTS;
    const pool = symbols.length > 0 ? symbols : stripSymbols;

    for (let i = 0; i < REEL_STRIP_SLOTS; i++) {
      const sym =
        stripSymbols[i] ??
        pool[i % Math.max(1, pool.length)];
      if (sym) {
        drawVegasSymbol(ctx, sym, 0, i * panelH, REEL_STRIP_WIDTH, panelH);
      }
    }

    drawReelStripOverlays(ctx, REEL_STRIP_WIDTH, REEL_STRIP_HEIGHT);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}
