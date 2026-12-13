// Canvas renderer for Ember Deck: every visual is drawn with vector shapes
// and gradients — no image assets. Geometry helpers are exported so main.js
// hit-tests exactly what is drawn.

import { CARD_DEFS, RELIC_DEFS, POTION_DEFS, RARITY_COLORS } from './data.js';
import { describeCard, intentText } from './combat.js';
import { reachableNodes, MAP_ROWS } from './state.js';

export const W = 1280;
export const H = 720;

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const TITLE_FONT = 'Georgia, "Times New Roman", serif';

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, { size = 16, color = '#e8e2d6', align = 'left', weight = 600, font = FONT, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
  ctx.restore();
}

function wrapText(ctx, s, x, y, maxW, lineH, opts = {}) {
  const words = s.split(' ');
  const lines = [];
  let line = '';
  ctx.font = `${opts.weight || 500} ${opts.size || 15}px ${FONT}`;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineH, opts));
  return lines.length;
}

// ---------------------------------------------------------------- icons
// Small vector glyphs drawn in a unit box centred on (x, y), radius r.
export function drawIcon(ctx, icon, x, y, r, color = '#f2c14e') {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const s = r / 16;
  ctx.scale(s, s);
  switch (icon) {
    case 'sword':
      ctx.beginPath(); ctx.moveTo(-9, 11); ctx.lineTo(8, -12); ctx.lineTo(12, -12); ctx.lineTo(12, -8); ctx.lineTo(-5, 9); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-11, 5); ctx.lineTo(-5, 11); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, 11); ctx.lineTo(-13, 15); ctx.stroke();
      break;
    case 'shield':
      ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(11, -9); ctx.lineTo(11, 2);
      ctx.quadraticCurveTo(11, 11, 0, 15); ctx.quadraticCurveTo(-11, 11, -11, 2);
      ctx.lineTo(-11, -9); ctx.closePath(); ctx.fill();
      break;
    case 'flame':
      ctx.beginPath(); ctx.moveTo(0, -15);
      ctx.quadraticCurveTo(9, -4, 8, 4); ctx.quadraticCurveTo(7, 13, 0, 14);
      ctx.quadraticCurveTo(-8, 13, -8, 3); ctx.quadraticCurveTo(-8, -4, -3, -9);
      ctx.quadraticCurveTo(-2, -4, 1, -3); ctx.quadraticCurveTo(3, -8, 0, -15);
      ctx.fill();
      break;
    case 'spark': case 'bolt':
      ctx.beginPath(); ctx.moveTo(3, -15); ctx.lineTo(-7, 2); ctx.lineTo(-1, 2);
      ctx.lineTo(-4, 15); ctx.lineTo(8, -3); ctx.lineTo(1, -3); ctx.closePath(); ctx.fill();
      break;
    case 'axe':
      ctx.beginPath(); ctx.moveTo(-8, 14); ctx.lineTo(6, -8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, -14); ctx.quadraticCurveTo(15, -10, 13, 3);
      ctx.quadraticCurveTo(7, -2, 2, -3); ctx.closePath(); ctx.fill();
      break;
    case 'hammer':
      ctx.beginPath(); ctx.moveTo(-9, 14); ctx.lineTo(3, 0); ctx.stroke();
      ctx.save(); ctx.translate(5, -6); ctx.rotate(0.7); ctx.fillRect(-11, -6, 22, 11); ctx.restore();
      break;
    case 'fangs':
      ctx.beginPath(); ctx.moveTo(-11, -12); ctx.lineTo(-6, 8); ctx.lineTo(-2, -12); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(2, -12); ctx.lineTo(6, 8); ctx.lineTo(11, -12); ctx.closePath(); ctx.fill();
      break;
    case 'venom': case 'drop':
      ctx.beginPath(); ctx.moveTo(0, -15);
      ctx.quadraticCurveTo(10, 0, 9, 6); ctx.quadraticCurveTo(8, 14, 0, 14);
      ctx.quadraticCurveTo(-8, 14, -9, 6); ctx.quadraticCurveTo(-10, 0, 0, -15);
      ctx.fill();
      break;
    case 'eye':
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(0, -12, 14, 0);
      ctx.quadraticCurveTo(0, 12, -14, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      break;
    case 'wall':
      ctx.strokeRect(-13, -10, 26, 20);
      ctx.beginPath();
      ctx.moveTo(-13, -3); ctx.lineTo(13, -3); ctx.moveTo(-13, 4); ctx.lineTo(13, 4);
      ctx.moveTo(-4, -10); ctx.lineTo(-4, -3); ctx.moveTo(5, -3); ctx.lineTo(5, 4); ctx.moveTo(-4, 4); ctx.lineTo(-4, 10);
      ctx.stroke();
      break;
    case 'wind': case 'sweep':
      ctx.beginPath();
      ctx.moveTo(-13, -7); ctx.quadraticCurveTo(4, -13, 11, -6); ctx.quadraticCurveTo(13, 0, 7, 1);
      ctx.moveTo(-14, 2); ctx.quadraticCurveTo(2, -3, 13, 3);
      ctx.moveTo(-11, 11); ctx.quadraticCurveTo(0, 6, 8, 10);
      ctx.stroke();
      break;
    case 'cloud':
      ctx.beginPath();
      ctx.arc(-6, 4, 7, Math.PI * 0.5, Math.PI * 1.5);
      ctx.arc(-1, -3, 8, Math.PI, Math.PI * 1.9);
      ctx.arc(7, 3, 6, Math.PI * 1.4, Math.PI * 0.5);
      ctx.closePath(); ctx.fill();
      break;
    case 'wire':
      ctx.beginPath(); ctx.moveTo(-14, 8); ctx.lineTo(-7, -6); ctx.lineTo(0, 8); ctx.lineTo(7, -6); ctx.lineTo(14, 8); ctx.stroke();
      break;
    case 'ghost':
      ctx.beginPath(); ctx.moveTo(-10, 14); ctx.lineTo(-10, -2);
      ctx.quadraticCurveTo(-10, -14, 0, -14); ctx.quadraticCurveTo(10, -14, 10, -2);
      ctx.lineTo(10, 14); ctx.lineTo(5, 9); ctx.lineTo(0, 14); ctx.lineTo(-5, 9); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.fillStyle = 'rgba(20,16,28,0.85)';
      ctx.beginPath(); ctx.arc(-4, -3, 2.2, 0, Math.PI * 2); ctx.arc(4, -3, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    case 'flask':
      ctx.beginPath(); ctx.moveTo(-4, -14); ctx.lineTo(4, -14); ctx.lineTo(4, -6);
      ctx.lineTo(11, 8); ctx.quadraticCurveTo(12, 14, 6, 14); ctx.lineTo(-6, 14);
      ctx.quadraticCurveTo(-12, 14, -11, 8); ctx.lineTo(-4, -6); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(8, 6); ctx.lineTo(10, 11); ctx.quadraticCurveTo(10, 13, 6, 13);
      ctx.lineTo(-6, 13); ctx.quadraticCurveTo(-10, 13, -10, 11); ctx.closePath(); ctx.fill();
      break;
    case 'boot':
      ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(4, -14); ctx.lineTo(4, 2);
      ctx.quadraticCurveTo(13, 5, 13, 11); ctx.lineTo(13, 14); ctx.lineTo(-6, 14); ctx.closePath(); ctx.fill();
      break;
    case 'thorn':
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.quadraticCurveTo(-2, 0, 0, -14);
      ctx.quadraticCurveTo(2, 0, 0, 14); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(-10, -4); ctx.lineTo(-1, 8); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(10, -10); ctx.lineTo(1, 2); ctx.closePath(); ctx.fill();
      break;
    case 'howl':
      ctx.beginPath(); ctx.arc(-7, 0, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-4, 0, 9, -0.9, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(-4, 0, 14, -0.9, 0.9); ctx.stroke();
      break;
    case 'heart':
      ctx.beginPath(); ctx.moveTo(0, 14);
      ctx.quadraticCurveTo(-16, 2, -12, -7); ctx.quadraticCurveTo(-9, -15, 0, -8);
      ctx.quadraticCurveTo(9, -15, 12, -7); ctx.quadraticCurveTo(16, 2, 0, 14);
      ctx.fill();
      break;
    case 'anchor':
      ctx.beginPath(); ctx.arc(0, -10, 4, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 12);
      ctx.moveTo(-8, -1); ctx.lineTo(8, -1);
      ctx.moveTo(-12, 4); ctx.quadraticCurveTo(-11, 13, 0, 13); ctx.quadraticCurveTo(11, 13, 12, 4);
      ctx.stroke();
      break;
    case 'bag':
      ctx.beginPath(); ctx.moveTo(-5, -8); ctx.quadraticCurveTo(0, -15, 5, -8);
      ctx.quadraticCurveTo(13, -2, 11, 7); ctx.quadraticCurveTo(9, 15, 0, 15);
      ctx.quadraticCurveTo(-9, 15, -11, 7); ctx.quadraticCurveTo(-13, -2, -5, -8);
      ctx.fill();
      break;
    case 'gem':
      ctx.beginPath(); ctx.moveTo(-11, -6); ctx.lineTo(-5, -13); ctx.lineTo(5, -13); ctx.lineTo(11, -6);
      ctx.lineTo(0, 14); ctx.closePath(); ctx.fill();
      break;
    case 'lantern':
      ctx.strokeRect(-8, -10, 16, 22);
      ctx.beginPath(); ctx.moveTo(-5, -10); ctx.quadraticCurveTo(0, -17, 5, -10); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 1, 4.5, 0, Math.PI * 2); ctx.fill();
      break;
    case 'berry':
      ctx.beginPath(); ctx.arc(0, 4, 10, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(3, -14, 9, -14);
      ctx.quadraticCurveTo(8, -7, 1, -5); ctx.closePath(); ctx.fill();
      break;
    case 'scale':
      ctx.beginPath(); ctx.arc(0, -6, 8, Math.PI, 0); ctx.lineTo(8, 2); ctx.lineTo(-8, 2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 6, 8, Math.PI, 0); ctx.lineTo(8, 14); ctx.lineTo(-8, 14); ctx.closePath(); ctx.fill();
      break;
    case 'idol':
      ctx.beginPath(); ctx.arc(0, -8, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-7, -1, 14, 15);
      break;
    case 'meat':
      ctx.beginPath(); ctx.ellipse(-3, -4, 10, 8, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(3, 3); ctx.lineTo(10, 10); ctx.stroke();
      ctx.beginPath(); ctx.arc(12, 9, 3.4, 0, Math.PI * 2); ctx.arc(9, 13, 3.4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'key':
      ctx.beginPath(); ctx.arc(-6, -6, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1, -1); ctx.lineTo(12, 12); ctx.moveTo(7, 7); ctx.lineTo(12, 5); ctx.moveTo(10, 10); ctx.lineTo(14, 8); ctx.stroke();
      break;
    case 'cup':
      ctx.beginPath(); ctx.moveTo(-11, -8); ctx.lineTo(9, -8); ctx.lineTo(7, 10); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(12, 0, 5, -1.2, 1.2); ctx.stroke();
      break;
    case 'coin':
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.fillStyle = 'rgba(90,60,0,0.55)';
      ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      break;
    case 'skull':
      ctx.beginPath(); ctx.arc(0, -3, 11, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(7, 8); ctx.lineTo(7, 13); ctx.lineTo(-7, 13); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.fillStyle = 'rgba(20,16,28,0.9)';
      ctx.beginPath(); ctx.arc(-4.5, -2, 3, 0, Math.PI * 2); ctx.arc(4.5, -2, 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    case 'campfire':
      ctx.beginPath(); ctx.moveTo(-13, 12); ctx.lineTo(13, 6); ctx.moveTo(-13, 6); ctx.lineTo(13, 12); ctx.stroke();
      drawIcon(ctx, 'flame', 0, -4, 13, color);
      break;
    case 'question':
      text(ctx, '?', 0, 1, { size: 30, color, align: 'center', weight: 800, font: TITLE_FONT });
      break;
    case 'chest':
      ctx.fillRect(-13, -2, 26, 15);
      ctx.beginPath(); ctx.arc(0, -2, 13, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.fillStyle = 'rgba(20,16,28,0.8)'; ctx.fillRect(-3, -4, 6, 9); ctx.restore();
      break;
    case 'shop':
      ctx.beginPath(); ctx.moveTo(-13, -4); ctx.lineTo(-9, -13); ctx.lineTo(9, -13); ctx.lineTo(13, -4);
      ctx.quadraticCurveTo(7, 1, 0, -4); ctx.quadraticCurveTo(-7, 1, -13, -4); ctx.fill();
      ctx.fillRect(-10, 2, 20, 12);
      break;
    default:
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- backdrop
export function drawBackdrop(ctx, t, mood = 'spire') {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  if (mood === 'boss') { sky.addColorStop(0, '#1a0b14'); sky.addColorStop(0.55, '#33101c'); sky.addColorStop(1, '#140a10'); }
  else if (mood === 'title') { sky.addColorStop(0, '#0d1026'); sky.addColorStop(0.55, '#241a38'); sky.addColorStop(1, '#120d1e'); }
  else { sky.addColorStop(0, '#11142e'); sky.addColorStop(0.55, '#2a1e3e'); sky.addColorStop(1, '#171021'); }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Moon with halo.
  const moonX = 1060, moonY = 108;
  const halo = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 150);
  halo.addColorStop(0, 'rgba(255,214,150,0.35)');
  halo.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - 160, moonY - 160, 320, 320);
  ctx.fillStyle = '#f6e3bb';
  ctx.beginPath(); ctx.arc(moonX, moonY, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(210,180,130,0.5)';
  ctx.beginPath(); ctx.arc(moonX - 14, moonY - 8, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(moonX + 16, moonY + 14, 6, 0, Math.PI * 2); ctx.fill();

  // Stars (deterministic pseudo-random positions).
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173.3) % W;
    const y = (i * 97.7) % 380;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.001 + i * 1.7));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillRect(x, y, i % 5 === 0 ? 2.4 : 1.4, i % 5 === 0 ? 2.4 : 1.4);
  }
  ctx.globalAlpha = 1;

  // Distant spires.
  ctx.fillStyle = 'rgba(38,28,58,0.85)';
  spire(ctx, 120, 720, 300, 470);
  spire(ctx, 1150, 720, 260, 520);
  spire(ctx, 640, 720, 420, 380);
  ctx.fillStyle = 'rgba(24,17,38,0.95)';
  spire(ctx, 300, 720, 220, 350);
  spire(ctx, 960, 720, 240, 400);

  // Ground.
  const ground = ctx.createLinearGradient(0, 500, 0, H);
  ground.addColorStop(0, 'rgba(30,22,44,0)');
  ground.addColorStop(0.35, '#1d1529');
  ground.addColorStop(1, '#120c1a');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 500, W, H - 500);
  ctx.fillStyle = 'rgba(255,140,60,0.10)';
  ctx.beginPath(); ctx.ellipse(640, 612, 560, 52, 0, 0, Math.PI * 2); ctx.fill();
}

function spire(ctx, cx, baseY, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, baseY);
  ctx.lineTo(cx - w * 0.16, baseY - h * 0.72);
  ctx.lineTo(cx - w * 0.05, baseY - h);
  ctx.lineTo(cx + w * 0.07, baseY - h * 0.8);
  ctx.lineTo(cx + w / 2, baseY);
  ctx.closePath();
  ctx.fill();
  // Lit windows.
  ctx.save();
  ctx.fillStyle = 'rgba(255,190,90,0.8)';
  for (let i = 0; i < 7; i++) {
    const wy = baseY - h * (0.25 + i * 0.1);
    const wx = cx + Math.sin(i * 12.9898 + cx) * w * 0.12;
    ctx.fillRect(wx, wy, 4, 6);
  }
  ctx.restore();
}

// Drifting ember particles, purely decorative, driven by time.
export function drawEmbers(ctx, t, count = 46) {
  for (let i = 0; i < count; i++) {
    const speed = 0.012 + (i % 7) * 0.004;
    const x = ((i * 211.7 + Math.sin(t * 0.0006 + i) * 34) % (W + 40)) - 20;
    const y = H - ((t * speed + i * 137.3) % (H + 60)) + 30;
    const r = 1 + (i % 4) * 0.7;
    const flicker = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.004 + i * 2.3));
    ctx.fillStyle = `rgba(255,${140 + (i % 5) * 18},60,${0.55 * flicker})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------------------------------------------------------------- top bar
export function drawTopBar(ctx, G) {
  const run = G.run;
  ctx.fillStyle = 'rgba(10,8,18,0.72)';
  ctx.fillRect(0, 0, W, 52);
  ctx.fillStyle = 'rgba(242,193,78,0.25)';
  ctx.fillRect(0, 52, W, 1);

  drawIcon(ctx, 'heart', 34, 26, 13, '#ff6b6b');
  const hpFrac = Math.max(0, run.hp / run.maxHp);
  rr(ctx, 56, 16, 150, 20, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
  rr(ctx, 56, 16, 150 * hpFrac, 20, 6);
  ctx.fillStyle = hpFrac > 0.3 ? '#d64545' : '#ff8a3c'; ctx.fill();
  text(ctx, `${run.hp}/${run.maxHp}`, 131, 27, { size: 15, align: 'center', color: '#fff', weight: 700 });

  drawIcon(ctx, 'coin', 238, 26, 12, '#f2c14e');
  text(ctx, `${run.gold}`, 258, 27, { size: 17, color: '#f6d98a', weight: 700 });

  text(ctx, `Floor ${run.floor}`, 340, 27, { size: 16, color: '#cfc6e8' });
  text(ctx, `Seed ${run.seed}`, 440, 27, { size: 14, color: '#8d84ad', weight: 500 });

  // Relics.
  let rx = 560;
  for (const id of run.relics) {
    const def = RELIC_DEFS[id];
    const hover = G.hover && G.hover.kind === 'relic' && G.hover.id === id;
    rr(ctx, rx, 9, 34, 34, 8);
    ctx.fillStyle = hover ? 'rgba(242,193,78,0.3)' : 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    drawIcon(ctx, def.icon, rx + 17, 26, 12, '#f2c14e');
    rx += 40;
  }

  // Potions.
  let px = 1020;
  run.potions.forEach((id, i) => {
    const hover = G.hover && G.hover.kind === 'potion' && G.hover.slot === i;
    const armed = G.armedPotion === i;
    rr(ctx, px, 8, 36, 36, 9);
    ctx.fillStyle = armed ? 'rgba(242,193,78,0.45)' : hover && id ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = armed ? '#f2c14e' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = armed ? 2 : 1; ctx.stroke();
    if (id) drawIcon(ctx, 'flask', px + 18, 26, 13, POTION_DEFS[id].color);
    else text(ctx, '·', px + 18, 26, { size: 20, align: 'center', color: '#5c5578' });
    px += 42;
  });

  // Deck + mute buttons (rects exported via layout constants in main).
  drawSmallButton(ctx, DECK_BTN, `Deck ${run.deck.length}`, G.hover && G.hover.kind === 'deckBtn');
  drawSmallButton(ctx, MUTE_BTN, G.muted ? 'Muted' : 'Sound', G.hover && G.hover.kind === 'muteBtn');
}

export const DECK_BTN = { x: 1136, y: 10, w: 68, h: 32 };
export const MUTE_BTN = { x: 1210, y: 10, w: 62, h: 32 };

export function drawSmallButton(ctx, r, label, hover) {
  rr(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fillStyle = hover ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.07)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1; ctx.stroke();
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, { size: 13, align: 'center', color: '#e8e2d6' });
}

export function drawButton(ctx, r, label, { hover = false, primary = false, disabled = false, size = 19 } = {}) {
  rr(ctx, r.x, r.y, r.w, r.h, 12);
  const grad = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  if (disabled) { grad.addColorStop(0, '#3a3648'); grad.addColorStop(1, '#2a2738'); }
  else if (primary) { grad.addColorStop(0, hover ? '#ffb35c' : '#f08c3a'); grad.addColorStop(1, hover ? '#e56f24' : '#c85a1e'); }
  else { grad.addColorStop(0, hover ? '#4a4266' : '#3a3354'); grad.addColorStop(1, hover ? '#38304f' : '#2c2742'); }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = primary ? 'rgba(255,214,150,0.8)' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, {
    size, align: 'center', weight: 700,
    color: disabled ? '#8d84ad' : primary ? '#fff7ea' : '#e8e2d6',
  });
}

// ---------------------------------------------------------------- cards
const TYPE_STYLE = {
  attack: { band: '#b83a3a', glow: 'rgba(255,90,70,0.55)', label: 'Attack' },
  skill:  { band: '#2e6da8', glow: 'rgba(90,170,255,0.5)', label: 'Skill' },
  power:  { band: '#7a4fa3', glow: 'rgba(190,120,255,0.55)', label: 'Power' },
};

export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const def = CARD_DEFS[card.id];
  const style = TYPE_STYLE[def.type];
  const { hover = false, selected = false, dimmed = false, combat = null, price = null } = opts;
  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.55;
  // Shadow / glow.
  ctx.shadowColor = selected ? '#f2c14e' : hover ? style.glow : 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = selected ? 26 : hover ? 20 : 10;
  ctx.shadowOffsetY = 5;
  const body = ctx.createLinearGradient(0, y, 0, y + h);
  body.addColorStop(0, '#2e2a3e');
  body.addColorStop(0.5, '#232033');
  body.addColorStop(1, '#1a1728');
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = selected ? '#f2c14e' : RARITY_COLORS[def.rarity];
  ctx.lineWidth = selected ? 3 : 2;
  ctx.stroke();

  // Title band.
  ctx.save();
  rr(ctx, x, y, w, h, 14);
  ctx.clip();
  ctx.fillStyle = style.band;
  ctx.fillRect(x, y, w, h * 0.17);
  const artGrad = ctx.createRadialGradient(x + w / 2, y + h * 0.38, 6, x + w / 2, y + h * 0.38, w * 0.62);
  artGrad.addColorStop(0, style.glow);
  artGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = artGrad;
  ctx.fillRect(x, y + h * 0.17, w, h * 0.42);
  ctx.restore();

  const name = def.name + (card.upgraded ? '+' : '');
  text(ctx, name, x + w / 2 + 8, y + h * 0.085 + 1, {
    size: Math.max(12, w * 0.093), align: 'center', weight: 700,
    color: card.upgraded ? '#ffe9a8' : '#fff',
  });

  // Cost orb.
  const orbR = w * 0.115;
  const orb = ctx.createRadialGradient(x + orbR * 0.7, y + orbR * 0.7, 2, x + orbR, y + orbR, orbR * 1.4);
  orb.addColorStop(0, '#ffe9a8');
  orb.addColorStop(0.55, '#f2a63c');
  orb.addColorStop(1, '#c85a1e');
  ctx.fillStyle = orb;
  ctx.beginPath(); ctx.arc(x + orbR + 2, y + orbR + 2, orbR, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(90,45,0,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, `${def.cost}`, x + orbR + 2, y + orbR + 3, { size: orbR * 1.15, align: 'center', weight: 800, color: '#3a1e00' });

  // Art icon.
  drawIcon(ctx, def.icon, x + w / 2, y + h * 0.375, w * 0.21, '#f6e3bb');

  // Type ribbon.
  const ribbonW = w * 0.52;
  rr(ctx, x + (w - ribbonW) / 2, y + h * 0.545, ribbonW, h * 0.085, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  text(ctx, style.label, x + w / 2, y + h * 0.59, { size: Math.max(11, w * 0.08), align: 'center', color: '#d8d2e8', weight: 700 });

  // Rules text.
  wrapText(ctx, describeCard(card, combat), x + w / 2, y + h * 0.705, w - 22, h * 0.088, {
    size: Math.max(11.5, w * 0.088), align: 'center', color: '#e8e2d6', weight: 500,
  });

  if (price !== null) {
    drawIcon(ctx, 'coin', x + w / 2 - 24, y + h + 20, 11, '#f2c14e');
    text(ctx, `${price}`, x + w / 2 - 6, y + h + 21, { size: 18, color: '#f6d98a', weight: 700 });
  }
  ctx.restore();
}

// Fan layout for the hand; returns rects aligned with combat.hand.
export function handRects(combat, hoverIdx = -1, selectedUid = null) {
  const n = combat.hand.length;
  const rects = [];
  const cw = 148, ch = 208;
  const spread = Math.min(118, n > 1 ? 760 / (n - 1) : 0);
  const totalW = n > 1 ? spread * (n - 1) : 0;
  const startX = 640 - totalW / 2;
  for (let i = 0; i < n; i++) {
    const mid = (n - 1) / 2;
    const rot = (i - mid) * 0.045;
    const lift = Math.abs(i - mid) * 5;
    let x = startX + i * spread - cw / 2;
    let y = 502 + lift;
    const card = combat.hand[i];
    if (i === hoverIdx || card.uid === selectedUid) y -= 46;
    rects.push({ x, y, w: cw, h: ch, rot, card });
  }
  return rects;
}

export function enemyRects(combat) {
  const alive = combat.enemies;
  const n = alive.length;
  const rects = new Map();
  const spacing = n === 1 ? 0 : n === 2 ? 250 : 215;
  const startX = 905 - (spacing * (n - 1)) / 2;
  alive.forEach((e, i) => {
    const big = e.def.boss ? 1.5 : e.def.elite ? 1.22 : 1;
    const w = 190 * big, h = 215 * big;
    const cx = startX + i * spacing;
    rects.set(e, { x: cx - w / 2, y: 440 - h, w, h, cx, cy: 440 - h / 2 });
  });
  return rects;
}

export const PLAYER_RECT = { x: 140, y: 262, w: 210, h: 216, cx: 245, cy: 370 };
export const END_TURN_BTN = { x: 1096, y: 532, w: 156, h: 52 };
export const DRAW_PILE = { x: 36, y: 604, w: 84, h: 96 };
export const DISCARD_PILE = { x: 1160, y: 604, w: 84, h: 96 };

// ---------------------------------------------------------------- creatures
export function drawPlayer(ctx, x, y, scale, t, flash = 0) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 0.0022) * 4);
  ctx.scale(scale, scale);
  // Shadow handled by caller.
  // Cloak.
  const cloak = ctx.createLinearGradient(0, -90, 0, 105);
  cloak.addColorStop(0, '#4a3558');
  cloak.addColorStop(1, '#241a33');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.quadraticCurveTo(52, -78, 46, -10);
  ctx.quadraticCurveTo(58, 60, 66, 104);
  ctx.quadraticCurveTo(30, 88, 8, 104);
  ctx.quadraticCurveTo(-14, 88, -34, 104);
  ctx.quadraticCurveTo(-58, 92, -62, 100);
  ctx.quadraticCurveTo(-48, 40, -44, -12);
  ctx.quadraticCurveTo(-50, -78, 0, -96);
  ctx.fill();
  // Hood opening.
  ctx.fillStyle = '#120d1c';
  ctx.beginPath(); ctx.ellipse(0, -62, 27, 32, 0, 0, Math.PI * 2); ctx.fill();
  // Glowing eyes.
  ctx.fillStyle = '#ffb35c';
  ctx.shadowColor = '#ff8a3c'; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.ellipse(-10, -62, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(10, -62, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();
  // Ember core in chest.
  const pulse = 0.8 + 0.2 * Math.sin(t * 0.005);
  const core = ctx.createRadialGradient(0, -6, 2, 0, -6, 26 * pulse);
  core.addColorStop(0, 'rgba(255,220,150,0.95)');
  core.addColorStop(0.4, 'rgba(255,140,60,0.75)');
  core.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(0, -6, 26 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  // Sword arm.
  ctx.strokeStyle = '#3a2a4a';
  ctx.lineWidth = 15; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(38, -34); ctx.quadraticCurveTo(66, -18, 74, 6); ctx.stroke();
  ctx.save();
  ctx.translate(76, 8);
  ctx.rotate(0.5 + Math.sin(t * 0.0022) * 0.05);
  const blade = ctx.createLinearGradient(0, 0, 0, -96);
  blade.addColorStop(0, '#8d94a6'); blade.addColorStop(1, '#e8ecf4');
  ctx.fillStyle = blade;
  ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(0, -100); ctx.lineTo(4, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(-13, -2, 26, 6);
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(-3, 4, 6, 16);
  ctx.restore();
  // Scarf.
  ctx.fillStyle = '#c85a1e';
  ctx.beginPath();
  ctx.moveTo(-24, -34); ctx.quadraticCurveTo(0, -24, 24, -34);
  ctx.quadraticCurveTo(18, -16, 0, -14); ctx.quadraticCurveTo(-18, -16, -24, -34);
  ctx.fill();
  if (flash > 0) {
    ctx.globalAlpha = flash * 0.55;
    ctx.fillStyle = '#ff5040';
    ctx.beginPath(); ctx.ellipse(0, 0, 62, 104, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawEnemy(ctx, e, cx, baseY, scale, t) {
  const hue = e.def.hue;
  const bob = Math.sin(t * 0.0026 + e.index * 2.1) * 5;
  ctx.save();
  ctx.translate(cx + (e.shake > 0 ? (Math.random() - 0.5) * e.shake : 0), baseY + bob);
  ctx.scale(scale, scale);
  const body = `hsl(${hue}, 42%, 30%)`;
  const dark = `hsl(${hue}, 45%, 19%)`;
  const light = `hsl(${hue}, 55%, 46%)`;
  const grad = ctx.createLinearGradient(0, -150, 0, 10);
  grad.addColorStop(0, light);
  grad.addColorStop(1, dark);

  switch (e.def.shape) {
    case 'blob': {
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-62, 0);
      ctx.quadraticCurveTo(-70, -78, -30, -104);
      ctx.quadraticCurveTo(0, -128, 34, -102);
      ctx.quadraticCurveTo(70, -72, 62, 0);
      ctx.quadraticCurveTo(30, -12, 0, 0);
      ctx.quadraticCurveTo(-32, -12, -62, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.ellipse(-24, -84, 16, 10, -0.5, 0, Math.PI * 2); ctx.fill();
      eyes(ctx, -18, 18, -62, 7, '#ffe9a8');
      mouth(ctx, 0, -38, 16);
      break;
    }
    case 'hood': {
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -142);
      ctx.quadraticCurveTo(48, -128, 44, -62);
      ctx.quadraticCurveTo(54, -20, 60, 0);
      ctx.quadraticCurveTo(28, -14, 6, 0);
      ctx.quadraticCurveTo(-16, -14, -38, 0);
      ctx.quadraticCurveTo(-56, -8, -58, 0);
      ctx.quadraticCurveTo(-48, -60, -44, -96);
      ctx.quadraticCurveTo(-38, -132, 0, -142);
      ctx.fill();
      ctx.fillStyle = '#0e0a16';
      ctx.beginPath(); ctx.ellipse(0, -100, 25, 30, 0, 0, Math.PI * 2); ctx.fill();
      eyes(ctx, -10, 10, -102, 4, `hsl(${hue}, 90%, 72%)`);
      // Staff.
      ctx.strokeStyle = '#4a3421'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(52, 0); ctx.lineTo(60, -128); ctx.stroke();
      ctx.fillStyle = `hsl(${hue}, 90%, 68%)`;
      ctx.shadowColor = `hsl(${hue}, 90%, 60%)`; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(61, -136, 10, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      break;
    }
    case 'worm': {
      ctx.fillStyle = grad;
      for (let i = 0; i < 4; i++) {
        const segX = -52 + i * 30;
        const segY = -34 - Math.sin(i * 1.2) * 16 - i * 12;
        ctx.beginPath(); ctx.arc(segX, segY, 34 - i * 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.ellipse(52, -86, 30, 34, 0.3, 0, Math.PI * 2); ctx.fill();
      // Jaw teeth.
      ctx.fillStyle = '#f2ead8';
      for (let i = 0; i < 5; i++) {
        const tx = 34 + i * 10;
        ctx.beginPath(); ctx.moveTo(tx, -104); ctx.lineTo(tx + 4, -88); ctx.lineTo(tx + 8, -104); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(tx, -66); ctx.lineTo(tx + 4, -80); ctx.lineTo(tx + 8, -66); ctx.closePath(); ctx.fill();
      }
      eyes(ctx, 40, 62, -118, 5, '#ff6b6b');
      break;
    }
    case 'spike': {
      ctx.fillStyle = dark;
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.08 + i * 0.105);
        const bx = Math.cos(a) * 44, by = -58 - Math.sin(a) * 44;
        const tx2 = Math.cos(a) * 84, ty2 = -58 - Math.sin(a) * 84;
        ctx.beginPath();
        ctx.moveTo(bx - 9, by + 8); ctx.lineTo(tx2, ty2); ctx.lineTo(bx + 9, by + 8);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(0, -54, 56, 58, 0, 0, Math.PI * 2); ctx.fill();
      eyes(ctx, -17, 17, -70, 6.5, '#ffe9a8');
      mouth(ctx, 0, -40, 14);
      break;
    }
    case 'brute': {
      ctx.fillStyle = grad;
      // Legs.
      ctx.fillRect(-42, -44, 26, 44);
      ctx.fillRect(16, -44, 26, 44);
      // Torso.
      ctx.beginPath();
      ctx.moveTo(-56, -38);
      ctx.quadraticCurveTo(-64, -118, -34, -140);
      ctx.quadraticCurveTo(0, -154, 34, -140);
      ctx.quadraticCurveTo(64, -118, 56, -38);
      ctx.quadraticCurveTo(0, -24, -56, -38);
      ctx.fill();
      // Arms.
      ctx.strokeStyle = body; ctx.lineWidth = 26; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-50, -122); ctx.quadraticCurveTo(-78, -84, -70, -40); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(50, -122); ctx.quadraticCurveTo(78, -84, 70, -40); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(-70, -34, 17, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(70, -34, 17, 0, Math.PI * 2); ctx.fill();
      // Horns + face.
      ctx.fillStyle = '#e8dcc2';
      ctx.beginPath(); ctx.moveTo(-30, -146); ctx.quadraticCurveTo(-56, -168, -52, -138); ctx.quadraticCurveTo(-40, -146, -30, -146); ctx.fill();
      ctx.beginPath(); ctx.moveTo(30, -146); ctx.quadraticCurveTo(56, -168, 52, -138); ctx.quadraticCurveTo(40, -146, 30, -146); ctx.fill();
      eyes(ctx, -15, 15, -122, 6, '#ffb35c');
      ctx.strokeStyle = '#140f1e'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-16, -98); ctx.lineTo(16, -98); ctx.stroke();
      ctx.fillStyle = '#f2ead8';
      ctx.beginPath(); ctx.moveTo(-12, -98); ctx.lineTo(-8, -86); ctx.lineTo(-4, -98); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(4, -98); ctx.lineTo(8, -86); ctx.lineTo(12, -98); ctx.closePath(); ctx.fill();
      break;
    }
    case 'heart': {
      const pulse = 1 + Math.sin(t * 0.004) * 0.045;
      ctx.scale(pulse, pulse);
      const hg = ctx.createRadialGradient(-18, -110, 8, 0, -84, 105);
      hg.addColorStop(0, '#ff9a6b');
      hg.addColorStop(0.45, '#d64545');
      hg.addColorStop(1, '#6e1423');
      ctx.fillStyle = hg;
      ctx.shadowColor = 'rgba(255,80,50,0.65)';
      ctx.shadowBlur = 42;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.quadraticCurveTo(-96, -58, -74, -116);
      ctx.quadraticCurveTo(-58, -162, 0, -128);
      ctx.quadraticCurveTo(58, -162, 74, -116);
      ctx.quadraticCurveTo(96, -58, 0, -8);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Veins / cracks.
      ctx.strokeStyle = 'rgba(60,8,16,0.65)'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-8, -126); ctx.lineTo(-20, -92); ctx.lineTo(-6, -64); ctx.lineTo(-16, -34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(22, -118); ctx.lineTo(34, -88); ctx.lineTo(20, -58); ctx.stroke();
      eyes(ctx, -24, 24, -96, 7, '#fff3c4');
      break;
    }
    default:
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, -70, 58, 0, Math.PI * 2); ctx.fill();
  }
  if (e.flash > 0) {
    ctx.globalAlpha = e.flash * 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, -72, 66, 80, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function eyes(ctx, x1, x2, y, r, color) {
  ctx.fillStyle = color;
  ctx.shadowColor = color; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.ellipse(x1, y, r, r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x2, y, r, r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
}

function mouth(ctx, x, y, w) {
  ctx.strokeStyle = 'rgba(14,10,22,0.85)';
  ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x, y + w * 0.55, x + w, y);
  ctx.stroke();
}

// HP bar + block + status chips under a combatant.
export function drawCombatantHud(ctx, cx, y, w, hp, maxHp, block, statuses) {
  const frac = Math.max(0, hp / maxHp);
  rr(ctx, cx - w / 2, y, w, 17, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
  if (frac > 0) {
    rr(ctx, cx - w / 2, y, Math.max(12, w * frac), 17, 6);
    ctx.fillStyle = frac > 0.35 ? '#c93b3b' : '#ff8a3c'; ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1;
  rr(ctx, cx - w / 2, y, w, 17, 6); ctx.stroke();
  text(ctx, `${hp}/${maxHp}`, cx, y + 9, { size: 13, align: 'center', color: '#fff', weight: 700 });
  if (block > 0) {
    drawIcon(ctx, 'shield', cx - w / 2 - 16, y + 8, 13, '#7ec3f0');
    text(ctx, `${block}`, cx - w / 2 - 16, y + 9, { size: 13, align: 'center', color: '#0d2438', weight: 800 });
  }
  // Status chips.
  let sx = cx - w / 2;
  const sy = y + 28;
  for (const st of statuses) {
    const label = `${st.label} ${st.n}`;
    ctx.font = `700 12px ${FONT}`;
    const tw = ctx.measureText(label).width + 16;
    rr(ctx, sx, sy - 10, tw, 20, 10);
    ctx.fillStyle = st.color; ctx.fill();
    text(ctx, label, sx + tw / 2, sy + 1, { size: 12, align: 'center', color: '#14101e', weight: 700 });
    sx += tw + 5;
  }
}

export function enemyStatuses(e) {
  const out = [];
  if (e.poison > 0) out.push({ label: 'Poison', n: e.poison, color: '#9be15d' });
  if (e.weak > 0) out.push({ label: 'Weak', n: e.weak, color: '#b8a8d8' });
  if (e.vuln > 0) out.push({ label: 'Vuln', n: e.vuln, color: '#f0a35e' });
  if (e.strength !== 0) out.push({ label: 'Str', n: e.strength, color: '#ff8a8a' });
  if (e.thorns > 0) out.push({ label: 'Thorns', n: e.thorns, color: '#7ee08a' });
  return out;
}

export function playerStatuses(p) {
  const out = [];
  if (p.strength !== 0) out.push({ label: 'Str', n: p.strength, color: '#ff8a8a' });
  if (p.dexterity !== 0) out.push({ label: 'Dex', n: p.dexterity, color: '#7ec3f0' });
  if (p.thorns > 0) out.push({ label: 'Thorns', n: p.thorns, color: '#7ee08a' });
  if (p.weak > 0) out.push({ label: 'Weak', n: p.weak, color: '#b8a8d8' });
  if (p.vuln > 0) out.push({ label: 'Vuln', n: p.vuln, color: '#f0a35e' });
  if (p.poison > 0) out.push({ label: 'Poison', n: p.poison, color: '#9be15d' });
  if (p.barricade) out.push({ label: 'Barricade', n: '', color: '#d8d2e8' });
  if (p.demonForm > 0) out.push({ label: 'Emberheart', n: p.demonForm, color: '#ffb35c' });
  if (p.juggernaut > 0) out.push({ label: 'Juggernaut', n: p.juggernaut, color: '#d8d2e8' });
  return out;
}

// ---------------------------------------------------------------- combat screen
export function drawCombat(ctx, G, t) {
  const { run, combat } = G;
  drawBackdrop(ctx, t, combat.kind === 'boss' ? 'boss' : 'spire');
  drawEmbers(ctx, t);

  if (combat.kind === 'elite') banner(ctx, 'ELITE', '#f2c14e');
  if (combat.kind === 'boss') banner(ctx, 'THE EMBER HEART', '#ff8a6b');

  // Player.
  shadow(ctx, PLAYER_RECT.cx, 458, 96);
  drawPlayer(ctx, PLAYER_RECT.cx, 344, 1.06, t, G.playerFlash);
  text(ctx, 'The Ember Knight', PLAYER_RECT.cx, 464, { size: 16, align: 'center', color: '#e8e2d6', weight: 700 });
  drawCombatantHud(ctx, PLAYER_RECT.cx, 476, 168, run.hp, run.maxHp, combat.player.block, playerStatuses(combat.player));

  // Enemies.
  const rects = enemyRects(combat);
  for (const e of combat.enemies) {
    const r = rects.get(e);
    if (e.dead) continue;
    shadow(ctx, r.cx, 458, r.w * 0.42);
    const targeted = G.selectedCard && CARD_DEFS[G.selectedCard.id].target === 'enemy';
    const armed = G.armedPotion !== null && POTION_DEFS[run.potions[G.armedPotion]]?.target === 'enemy';
    if ((targeted || armed) && G.hover && G.hover.kind === 'enemy' && G.hover.enemy === e) {
      ctx.strokeStyle = '#f2c14e';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.ellipse(r.cx, 364, r.w * 0.52, 104, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    drawEnemy(ctx, e, r.cx, 450, e.def.boss ? 1.42 : e.def.elite ? 1.16 : 1, t);
    // Intent bubble.
    drawIntent(ctx, e, r.cx, r.y - 6);
    text(ctx, e.name, r.cx, 464, { size: 16, align: 'center', color: '#e8e2d6', weight: 700 });
    drawCombatantHud(ctx, r.cx, 476, Math.min(190, r.w), e.hp, e.maxHp, e.block, enemyStatuses(e));
  }

  // Turn + energy.
  text(ctx, `Turn ${combat.turn}`, 640, 84, { size: 17, align: 'center', color: '#cfc6e8', weight: 700 });
  drawEnergyOrb(ctx, 92, 512, combat.energy, G.maxEnergy);

  // Piles.
  drawPile(ctx, DRAW_PILE, combat.drawPile.length, 'Draw', '#2e6da8');
  drawPile(ctx, DISCARD_PILE, combat.discardPile.length, 'Discard', '#5a4a72');
  if (combat.exhaustPile.length > 0) {
    text(ctx, `Exhausted ${combat.exhaustPile.length}`, 1202, 592, { size: 13, align: 'center', color: '#8d84ad' });
  }

  // End turn.
  const canEnd = !combat.over && !G.busy;
  drawButton(ctx, END_TURN_BTN, 'End Turn', {
    hover: G.hover && G.hover.kind === 'endTurn', primary: canEnd, disabled: !canEnd, size: 20,
  });
  text(ctx, 'Enter', END_TURN_BTN.x + END_TURN_BTN.w / 2, END_TURN_BTN.y + END_TURN_BTN.h + 14,
    { size: 12, align: 'center', color: '#8d84ad' });

  // Hand.
  const hoverIdx = G.hover && G.hover.kind === 'handCard' ? G.hover.index : -1;
  const rects2 = handRects(combat, hoverIdx, G.selectedCard ? G.selectedCard.uid : null);
  rects2.forEach((r, i) => {
    if (i === hoverIdx || (G.selectedCard && r.card.uid === G.selectedCard.uid)) return;
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + r.h);
    ctx.rotate(r.rot);
    drawCard(ctx, r.card, -r.w / 2, -r.h, r.w, r.h, {
      combat, dimmed: CARD_DEFS[r.card.id].cost > combat.energy,
    });
    ctx.restore();
    text(ctx, `${i + 1}`, r.x + r.w / 2, r.y + r.h + 12, { size: 12, align: 'center', color: '#8d84ad' });
  });
  // Hovered / selected card on top, unrotated.
  rects2.forEach((r, i) => {
    const isHover = i === hoverIdx;
    const isSel = G.selectedCard && r.card.uid === G.selectedCard.uid;
    if (!isHover && !isSel) return;
    drawCard(ctx, r.card, r.x, r.y, r.w, r.h, {
      combat, hover: isHover, selected: isSel,
      dimmed: CARD_DEFS[r.card.id].cost > combat.energy,
    });
  });

  if (G.selectedCard) {
    text(ctx, 'Choose a target  ·  Esc to cancel', 640, 470, { size: 17, align: 'center', color: '#f6d98a', weight: 700 });
  } else if (G.armedPotion !== null) {
    text(ctx, 'Choose a target for the potion  ·  Esc to cancel', 640, 470, { size: 17, align: 'center', color: '#f6d98a', weight: 700 });
  }

  drawFloaters(ctx, G);
  drawParticles(ctx, G);
  drawTopBar(ctx, G);
  drawTooltip(ctx, G);
}

function banner(ctx, label, color) {
  text(ctx, label, 640, 116, { size: 26, align: 'center', color, weight: 800, font: TITLE_FONT });
}

function shadow(ctx, cx, cy, rx) {
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, rx * 0.17, 0, 0, Math.PI * 2); ctx.fill();
}

function drawIntent(ctx, e, cx, y) {
  const m = e.intent;
  if (!m) return;
  const label = intentText(e);
  const isAttack = m.k === 'attack';
  const w = isAttack ? 74 : 92;
  rr(ctx, cx - w / 2, y - 34, w, 34, 17);
  ctx.fillStyle = isAttack ? 'rgba(120,24,24,0.88)' : 'rgba(38,32,58,0.9)';
  ctx.fill();
  ctx.strokeStyle = isAttack ? 'rgba(255,140,110,0.8)' : 'rgba(180,170,220,0.55)';
  ctx.lineWidth = 1.5; ctx.stroke();
  const icon = isAttack ? 'sword' : m.k === 'block' || m.k === 'blockBuff' ? 'shield'
    : m.k === 'buff' ? 'bolt' : m.k === 'poison' ? 'venom' : m.k === 'thorns' ? 'thorn' : 'eye';
  drawIcon(ctx, icon, cx - w / 2 + 19, y - 17, 11, isAttack ? '#ffb35c' : '#cfc6e8');
  text(ctx, label, cx + 9, y - 16, { size: 16, align: 'center', color: '#fff', weight: 800 });
}

function drawEnergyOrb(ctx, x, y, energy, max) {
  const pulse = 1 + Math.sin(performance.now() * 0.004) * 0.03;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  const g = ctx.createRadialGradient(-10, -12, 4, 0, 0, 46);
  g.addColorStop(0, '#ffe9a8');
  g.addColorStop(0.5, '#f08c3a');
  g.addColorStop(1, '#a83e12');
  ctx.fillStyle = g;
  ctx.shadowColor = 'rgba(255,140,60,0.7)';
  ctx.shadowBlur = 24;
  ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,233,168,0.85)';
  ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, `${energy}/${max}`, 0, 2, { size: 27, align: 'center', color: '#fff7ea', weight: 800 });
  ctx.restore();
  text(ctx, 'Energy', x, y + 58, { size: 13, align: 'center', color: '#cfc6e8' });
}

function drawPile(ctx, r, count, label, color) {
  rr(ctx, r.x, r.y, r.w, r.h, 10);
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, '#2e2a3e'); g.addColorStop(1, '#1a1728');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
  drawIcon(ctx, 'flame', r.x + r.w / 2, r.y + 38, 20, color);
  text(ctx, `${count}`, r.x + r.w / 2, r.y + 76, { size: 22, align: 'center', color: '#fff', weight: 800 });
  text(ctx, label, r.x + r.w / 2, r.y + r.h + 14, { size: 13, align: 'center', color: '#cfc6e8' });
}

export function drawFloaters(ctx, G) {
  for (const f of G.floaters) {
    const a = Math.max(0, 1 - f.age / f.life);
    text(ctx, f.label, f.x, f.y - f.age * 0.055, {
      size: f.size, align: 'center', color: f.color, weight: 800, alpha: a,
    });
  }
}

export function drawParticles(ctx, G) {
  for (const p of G.particles) {
    const a = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawTooltip(ctx, G) {
  if (!G.tooltip) return;
  const { title, body, x, y } = G.tooltip;
  ctx.font = `500 14px ${FONT}`;
  const w = 280;
  const lines = Math.ceil(ctx.measureText(body).width / (w - 28)) + 1;
  const h = 44 + lines * 19;
  const tx = Math.min(W - w - 12, Math.max(12, x - w / 2));
  const ty = Math.min(H - h - 12, y);
  rr(ctx, tx, ty, w, h, 10);
  ctx.fillStyle = 'rgba(14,11,24,0.96)'; ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, title, tx + 14, ty + 20, { size: 16, color: '#f6d98a', weight: 700 });
  wrapText(ctx, body, tx + 14, ty + 46, w - 28, 19, { size: 14, color: '#e8e2d6', weight: 500 });
}

// ---------------------------------------------------------------- title
export const TITLE_BTNS = {
  newRun: { x: 490, y: 452, w: 300, h: 60 },
  seedRun: { x: 490, y: 528, w: 300, h: 48 },
  howTo: { x: 490, y: 590, w: 300, h: 48 },
};

export function drawTitle(ctx, G, t) {
  drawBackdrop(ctx, t, 'title');
  drawEmbers(ctx, t, 70);
  // Hero silhouettes flanking the title.
  shadow(ctx, 268, 560, 110);
  drawPlayer(ctx, 268, 448, 1.25, t);
  const fakeHeart = { def: { hue: 0, shape: 'heart', boss: true }, index: 0, flash: 0, shake: 0 };
  shadow(ctx, 1012, 560, 120);
  drawEnemy(ctx, fakeHeart, 1012, 556, 1.3, t);

  text(ctx, 'EMBER DECK', 640, 168, { size: 96, align: 'center', color: '#f6e3bb', weight: 800, font: TITLE_FONT });
  ctx.fillStyle = 'rgba(242,193,78,0.85)';
  ctx.fillRect(440, 222, 400, 2);
  drawIcon(ctx, 'flame', 640, 222, 15, '#f08c3a');
  text(ctx, 'Climb the Ashen Spire. Build your deck. Slay the Ember Heart.', 640, 262,
    { size: 20, align: 'center', color: '#cfc6e8', weight: 500 });
  text(ctx, 'A roguelike deckbuilder — every run is seeded, every choice is yours.', 640, 294,
    { size: 16, align: 'center', color: '#8d84ad', weight: 500 });

  const hoverKind = G.hover ? G.hover.kind : null;
  drawButton(ctx, TITLE_BTNS.newRun, 'New Run', { hover: hoverKind === 'newRun', primary: true, size: 24 });
  drawButton(ctx, TITLE_BTNS.seedRun, G.seedInput !== null ? `Seed: ${G.seedInput || '…'}  (Enter to start)` : 'Run with Seed…',
    { hover: hoverKind === 'seedRun', size: 18 });
  drawButton(ctx, TITLE_BTNS.howTo, 'How to Play', { hover: hoverKind === 'howTo', size: 18 });

  if (G.showHowTo) drawHowTo(ctx);
}

function drawHowTo(ctx) {
  rr(ctx, 290, 96, 700, 528, 18);
  ctx.fillStyle = 'rgba(14,11,24,0.97)'; ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'How to Play', 640, 140, { size: 34, align: 'center', color: '#f6d98a', weight: 800, font: TITLE_FONT });
  const lines = [
    ['Climb', 'Pick a path up the spire map: battles, elites, rests, shops, events — and the Ember Heart at the top.'],
    ['Fight', 'Each turn you draw 5 cards and gain 3 Energy. Click a card to play it; targeted cards then ask for an enemy. Watch enemy intents above their heads.'],
    ['Block', 'Block absorbs damage and expires at the start of your turn. Poison ignores Block and ticks down each round.'],
    ['Build', 'After each battle, add 1 of 3 cards to your deck (or skip). Elites and chests grant relics; shops sell cards, potions and card removal.'],
    ['Rest', 'Campfires heal 30% of Max HP or upgrade a card. Death is permanent — but the seed is yours to retry.'],
    ['Keys', '1–9 play cards · Enter ends turn · D views deck · Esc cancels · M mutes.'],
  ];
  let y = 196;
  for (const [head, body] of lines) {
    text(ctx, head, 340, y, { size: 17, color: '#f2c14e', weight: 800 });
    const used = wrapText(ctx, body, 420, y, 520, 21, { size: 15.5, color: '#e8e2d6', weight: 500 });
    y += Math.max(1, used) * 21 + 17;
  }
  text(ctx, 'Click anywhere to close', 640, 596, { size: 14, align: 'center', color: '#8d84ad' });
}

// ---------------------------------------------------------------- map
export const NODE_STYLE = {
  battle:   { icon: 'sword', color: '#e65757', label: 'Battle' },
  elite:    { icon: 'skull', color: '#f2c14e', label: 'Elite' },
  rest:     { icon: 'campfire', color: '#7ee08a', label: 'Rest' },
  shop:     { icon: 'shop', color: '#57b8e6', label: 'Shop' },
  event:    { icon: 'question', color: '#c39bf0', label: 'Event' },
  treasure: { icon: 'chest', color: '#f6d98a', label: 'Treasure' },
  boss:     { icon: 'heart', color: '#ff6b6b', label: 'Boss' },
};

export function drawMap(ctx, G, t) {
  const run = G.run;
  drawBackdrop(ctx, t, 'spire');
  drawEmbers(ctx, t, 30);
  text(ctx, 'The Ashen Spire', 38, 88, { size: 34, color: '#f6e3bb', weight: 800, font: TITLE_FONT });
  text(ctx, run.pos ? 'Choose your next step' : 'Choose where your climb begins', 40, 120,
    { size: 16, color: '#cfc6e8', weight: 500 });

  const reachable = new Set(reachableNodes(run));
  // Edges.
  for (const node of run.map.nodes) {
    for (const target of node.next) {
      const lit = reachable.has(target) && (!run.pos || (node.row === run.pos.row && node.col === run.pos.col));
      const walked = run.visited.has(`${node.row},${node.col}`) && run.visited.has(`${target.row},${target.col}`);
      ctx.strokeStyle = lit ? 'rgba(242,193,78,0.95)' : walked ? 'rgba(242,193,78,0.5)' : 'rgba(160,150,200,0.34)';
      ctx.lineWidth = lit ? 3.4 : 2;
      ctx.setLineDash(lit ? [] : [5, 6]);
      ctx.beginPath();
      ctx.moveTo(node.x, node.y);
      ctx.quadraticCurveTo((node.x + target.x) / 2, (node.y + target.y) / 2 - 8, target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // Nodes.
  for (const node of run.map.nodes) {
    const style = NODE_STYLE[node.type];
    const isReach = reachable.has(node);
    const isHere = run.pos && node.row === run.pos.row && node.col === run.pos.col;
    const wasVisited = run.visited.has(`${node.row},${node.col}`);
    const hover = G.hover && G.hover.kind === 'mapNode' && G.hover.node === node;
    const r = node.type === 'boss' ? 34 : node.type === 'elite' ? 25 : 21;
    const pulse = isReach ? 1 + Math.sin(t * 0.005) * 0.07 : 1;
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.scale(pulse, pulse);
    if (isReach || hover) { ctx.shadowColor = style.color; ctx.shadowBlur = 22; }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = isHere ? '#f2c14e' : wasVisited ? 'rgba(52,44,74,0.95)' : 'rgba(24,19,40,0.95)';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = isReach ? style.color : wasVisited ? 'rgba(242,193,78,0.55)' : 'rgba(160,150,200,0.5)';
    ctx.lineWidth = isReach ? 3 : 2;
    ctx.stroke();
    drawIcon(ctx, style.icon, 0, 0, r * 0.62, isHere ? '#3a1e00' : style.color);
    ctx.restore();
    if (hover || node.type === 'boss') {
      text(ctx, style.label, node.x, node.y - r - 14, { size: 15, align: 'center', color: '#fff', weight: 700 });
    }
  }

  // Legend.
  let lx = 330;
  for (const key of ['battle', 'elite', 'rest', 'shop', 'event', 'treasure', 'boss']) {
    const style = NODE_STYLE[key];
    drawIcon(ctx, style.icon, lx, 688, 11, style.color);
    text(ctx, style.label, lx + 16, 689, { size: 14, color: '#cfc6e8', weight: 600 });
    lx += 104;
  }
  drawTopBar(ctx, G);
  drawTooltip(ctx, G);
}

// ---------------------------------------------------------------- reward / shop / rest / event
export function choiceCardRects(count, w = 196, h = 276, cy = 392) {
  const gap = 44;
  const total = count * w + (count - 1) * gap;
  const startX = 640 - total / 2;
  return Array.from({ length: count }, (_, i) => ({ x: startX + i * (w + gap), y: cy - h / 2, w, h }));
}

export const SKIP_BTN = { x: 540, y: 600, w: 200, h: 52 };
export const CONTINUE_BTN = { x: 540, y: 600, w: 200, h: 52 };

function panelTitle(ctx, title, sub, color = '#f6e3bb') {
  text(ctx, title, 640, 128, { size: 42, align: 'center', color, weight: 800, font: TITLE_FONT });
  if (sub) text(ctx, sub, 640, 170, { size: 17, align: 'center', color: '#cfc6e8', weight: 500 });
}

export function drawReward(ctx, G, t) {
  drawBackdrop(ctx, t, 'spire');
  drawEmbers(ctx, t, 36);
  const r = G.reward;
  panelTitle(ctx, r.title || 'Victory!', r.subtitle);
  const lines = [];
  if (r.gold) lines.push(`+${r.gold} Gold`);
  if (r.healed) lines.push(`Healed ${r.healed} HP`);
  if (r.potionName) lines.push(`Potion: ${r.potionName}${r.potionStored ? '' : ' (no room — discarded)'}`);
  if (r.relicName) lines.push(`Relic: ${r.relicName}`);
  lines.forEach((l, i) => text(ctx, l, 640, 206 + i * 26, { size: 18, align: 'center', color: '#f6d98a', weight: 700 }));

  if (r.cards && r.cards.length) {
    text(ctx, 'Choose a card to add to your deck', 640, 206 + lines.length * 26 + 8,
      { size: 17, align: 'center', color: '#e8e2d6', weight: 600 });
    const rects = choiceCardRects(r.cards.length, 186, 262, 448);
    rects.forEach((rect, i) => {
      const hover = G.hover && G.hover.kind === 'rewardCard' && G.hover.index === i;
      drawCard(ctx, r.cards[i], rect.x, rect.y - (hover ? 12 : 0), rect.w, rect.h, { hover });
    });
    drawButton(ctx, SKIP_BTN, 'Skip', { hover: G.hover && G.hover.kind === 'skip', size: 19 });
  } else {
    drawButton(ctx, CONTINUE_BTN, 'Continue', { hover: G.hover && G.hover.kind === 'continue', primary: true, size: 20 });
  }
  drawTopBar(ctx, G);
  drawTooltip(ctx, G);
}

export function shopRects(shop) {
  const cardRects = choiceCardRects(shop.cards.length, 172, 242, 330);
  return cardRects;
}
export const SHOP_LEAVE_BTN = { x: 1064, y: 616, w: 168, h: 52 };
export const SHOP_REMOVE_BTN = { x: 48, y: 616, w: 250, h: 52 };

export function drawShop(ctx, G, t) {
  drawBackdrop(ctx, t, 'spire');
  drawEmbers(ctx, t, 26);
  const shop = G.shop;
  panelTitle(ctx, 'The Ember Merchant', '"Warm wares for a cold climb, traveller."');
  const rects = shopRects(shop);
  rects.forEach((rect, i) => {
    const item = shop.cards[i];
    const hover = G.hover && G.hover.kind === 'shopCard' && G.hover.index === i;
    if (item.sold) {
      rr(ctx, rect.x, rect.y, rect.w, rect.h, 14);
      ctx.fillStyle = 'rgba(20,16,32,0.7)'; ctx.fill();
      ctx.strokeStyle = 'rgba(160,150,200,0.35)'; ctx.stroke();
      text(ctx, 'SOLD', rect.x + rect.w / 2, rect.y + rect.h / 2, { size: 24, align: 'center', color: '#8d84ad', weight: 800 });
    } else {
      drawCard(ctx, item.card, rect.x, rect.y - (hover ? 10 : 0), rect.w, rect.h,
        { hover, price: item.price, dimmed: G.run.gold < item.price });
    }
  });
  // Potions & relic shelf.
  let sx = 640 - ((shop.potions.length + (shop.relic ? 1 : 0)) * 150) / 2;
  shop.potions.forEach((item, i) => {
    drawShelfItem(ctx, sx, 520, item.sold ? null : 'flask',
      item.sold ? 'Sold' : POTION_DEFS[item.id].name, item.sold ? null : item.price,
      G.hover && G.hover.kind === 'shopPotion' && G.hover.index === i,
      item.sold ? '#8d84ad' : POTION_DEFS[item.id].color);
    sx += 150;
  });
  if (shop.relic) {
    const def = RELIC_DEFS[shop.relic.id];
    drawShelfItem(ctx, sx, 520, shop.relic.sold ? null : def.icon,
      shop.relic.sold ? 'Sold' : def.name, shop.relic.sold ? null : shop.relic.price,
      G.hover && G.hover.kind === 'shopRelic', '#f2c14e');
  }
  drawButton(ctx, SHOP_REMOVE_BTN, shop.removed ? 'Removal used' : `Remove a card · ${shop.removePrice}g`, {
    hover: G.hover && G.hover.kind === 'shopRemove',
    disabled: shop.removed || G.run.gold < shop.removePrice, size: 17,
  });
  drawButton(ctx, SHOP_LEAVE_BTN, 'Leave Shop', {
    hover: G.hover && G.hover.kind === 'shopLeave', primary: true, size: 19,
  });
  drawTopBar(ctx, G);
  drawTooltip(ctx, G);
}

function drawShelfItem(ctx, x, y, icon, label, price, hover, color) {
  rr(ctx, x, y, 138, 76, 12);
  ctx.fillStyle = hover ? 'rgba(255,255,255,0.14)' : 'rgba(20,16,32,0.75)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  if (icon) drawIcon(ctx, icon, x + 30, y + 38, 17, color);
  wrapText(ctx, label, x + (icon ? 52 : 69), y + 26, 82, 17,
    { size: 14, color: '#e8e2d6', weight: 700, align: icon ? 'left' : 'center' });
  if (price !== null) {
    drawIcon(ctx, 'coin', x + 62, y + 60, 9, '#f2c14e');
    text(ctx, `${price}`, x + 76, y + 61, { size: 15, color: '#f6d98a', weight: 700 });
  }
}

export const REST_BTNS = {
  heal: { x: 330, y: 420, w: 290, h: 120 },
  upgrade: { x: 660, y: 420, w: 290, h: 120 },
};

export function drawRest(ctx, G, t) {
  drawBackdrop(ctx, t, 'spire');
  drawEmbers(ctx, t, 40);
  panelTitle(ctx, 'Campfire', 'The fire crackles. The spire waits.');
  // Campfire art.
  const fx = 640, fy = 336;
  ctx.strokeStyle = '#4a3421'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx - 74, fy + 34); ctx.lineTo(fx + 74, fy + 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(fx - 74, fy + 12); ctx.lineTo(fx + 74, fy + 34); ctx.stroke();
  const flick = 1 + Math.sin(t * 0.012) * 0.06 + Math.sin(t * 0.031) * 0.03;
  ctx.save();
  ctx.translate(fx, fy + 16);
  ctx.scale(flick, flick * 1.12);
  drawIcon(ctx, 'flame', 0, -34, 58, '#f08c3a');
  drawIcon(ctx, 'flame', 0, -22, 36, '#ffb35c');
  drawIcon(ctx, 'flame', 0, -12, 20, '#ffe9a8');
  ctx.restore();
  shadow(ctx, fx, fy + 52, 110);

  const healAmt = Math.floor(G.run.maxHp * 0.3);
  const canHeal = !G.run.relics.includes('coffeeDripper');
  drawChoiceBox(ctx, REST_BTNS.heal, 'campfire', 'Rest',
    canHeal ? `Heal ${healAmt} HP (30% of Max)` : 'Coffee Dripper: resting no longer heals',
    G.hover && G.hover.kind === 'restHeal', !canHeal);
  drawChoiceBox(ctx, REST_BTNS.upgrade, 'hammer', 'Smith',
    'Upgrade a card in your deck', G.hover && G.hover.kind === 'restUpgrade', false);
  drawTopBar(ctx, G);
  drawTooltip(ctx, G);
}

function drawChoiceBox(ctx, r, icon, title, body, hover, disabled) {
  rr(ctx, r.x, r.y, r.w, r.h, 16);
  ctx.fillStyle = disabled ? 'rgba(24,20,38,0.65)' : hover ? 'rgba(58,48,86,0.92)' : 'rgba(30,24,50,0.88)';
  ctx.fill();
  ctx.strokeStyle = hover && !disabled ? '#f2c14e' : 'rgba(180,170,220,0.4)';
  ctx.lineWidth = hover && !disabled ? 2.5 : 1.5;
  ctx.stroke();
  drawIcon(ctx, icon, r.x + 52, r.y + r.h / 2, 30, disabled ? '#5c5578' : '#f2c14e');
  text(ctx, title, r.x + 100, r.y + 38, { size: 24, color: disabled ? '#8d84ad' : '#fff', weight: 800 });
  wrapText(ctx, body, r.x + 100, r.y + 72, r.w - 118, 20, { size: 15, color: '#cfc6e8', weight: 500 });
}

export function eventChoiceRects(count) {
  return Array.from({ length: count }, (_, i) => ({ x: 390, y: 408 + i * 76, w: 500, h: 62 }));
}

export function drawEvent(ctx, G, t) {
  drawBackdrop(ctx, t, 'spire');
  drawEmbers(ctx, t, 34);
  const ev = G.event;
  drawIcon(ctx, 'question', 640, 150, 34, '#c39bf0');
  panelTitle(ctx, ev.title, null);
  // panelTitle puts title at 128; shift body below.
  wrapText(ctx, ev.body, 640, 216, 720, 27, { size: 18, align: 'center', color: '#e8e2d6', weight: 500 });
  if (G.eventResult) {
    text(ctx, G.eventResult, 640, 330, { size: 20, align: 'center', color: '#f6d98a', weight: 700 });
    drawButton(ctx, CONTINUE_BTN, 'Continue', { hover: G.hover && G.hover.kind === 'continue', primary: true, size: 20 });
  } else {
    const rects = eventChoiceRects(ev.choices.length);
    rects.forEach((r, i) => {
      const choice = ev.choices[i];
      const hover = G.hover && G.hover.kind === 'eventChoice' && G.hover.index === i;
      rr(ctx, r.x, r.y, r.w, r.h, 12);
      ctx.fillStyle = hover ? 'rgba(58,48,86,0.95)' : 'rgba(30,24,50,0.88)';
      ctx.fill();
      ctx.strokeStyle = hover ? '#f2c14e' : 'rgba(180,170,220,0.4)';
      ctx.lineWidth = hover ? 2.5 : 1.5;
      ctx.stroke();
      text(ctx, choice.label, r.x + 26, r.y + 24, { size: 19, color: '#fff', weight: 700 });
      text(ctx, choice.hint, r.x + 26, r.y + 46, { size: 14, color: '#b8a8d8', weight: 500 });
    });
  }
  drawTopBar(ctx, G);
  drawTooltip(ctx, G);
}

// ---------------------------------------------------------------- deck overlay / card picker
export function deckGridRects(count, scroll) {
  const cols = 6, cw = 172, ch = 242, gapX = 18, gapY = 18;
  const totalW = cols * cw + (cols - 1) * gapX;
  const startX = 640 - totalW / 2;
  const rects = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols, row = Math.floor(i / cols);
    rects.push({ x: startX + col * (cw + gapX), y: 118 + row * (ch + gapY) - scroll, w: cw, h: ch });
  }
  return rects;
}

export function drawDeckOverlay(ctx, G, t) {
  ctx.fillStyle = 'rgba(8,6,16,0.9)';
  ctx.fillRect(0, 0, W, H);
  const mode = G.deckOverlay; // {title, cards, action}
  text(ctx, mode.title, 640, 58, { size: 32, align: 'center', color: '#f6e3bb', weight: 800, font: TITLE_FONT });
  text(ctx, mode.action === 'view' ? 'Click outside or press Esc to close · scroll to see more'
    : 'Click a card to choose · Esc to cancel',
    640, 90, { size: 15, align: 'center', color: '#8d84ad', weight: 500 });
  const rects = deckGridRects(mode.cards.length, G.deckScroll);
  rects.forEach((r, i) => {
    if (r.y + r.h < 100 || r.y > H) return;
    const hover = G.hover && G.hover.kind === 'deckCard' && G.hover.index === i;
    drawCard(ctx, mode.cards[i], r.x, r.y - (hover ? 8 : 0), r.w, r.h, { hover });
  });
  drawTopBar(ctx, G);
}

// ---------------------------------------------------------------- end screens
export const END_BTNS = {
  again: { x: 490, y: 560, w: 300, h: 56 },
  title: { x: 490, y: 630, w: 300, h: 48 },
};

export function drawEnd(ctx, G, t) {
  const run = G.run;
  const won = run.won;
  drawBackdrop(ctx, t, won ? 'title' : 'boss');
  drawEmbers(ctx, t, won ? 80 : 24);
  if (won) {
    shadow(ctx, 640, 470, 120);
    drawPlayer(ctx, 640, 356, 1.35, t);
    text(ctx, 'THE HEART IS SLAIN', 640, 132, { size: 58, align: 'center', color: '#f6e3bb', weight: 800, font: TITLE_FONT });
    text(ctx, 'Dawn breaks over the Ashen Spire. The ember you carried is now a sunrise.', 640, 178,
      { size: 18, align: 'center', color: '#cfc6e8', weight: 500 });
  } else {
    text(ctx, 'YOU DIED', 640, 150, { size: 72, align: 'center', color: '#e65757', weight: 800, font: TITLE_FONT });
    text(ctx, `The spire claims another ember on floor ${run.floor}.`, 640, 198,
      { size: 18, align: 'center', color: '#cfc6e8', weight: 500 });
    const fakeHeart = { def: { hue: 0, shape: 'heart', boss: true }, index: 0, flash: 0, shake: 0 };
    shadow(ctx, 640, 470, 120);
    drawEnemy(ctx, fakeHeart, 640, 466, 1.25, t);
  }
  const mins = Math.max(0, Math.round((Date.now() - run.startedAt) / 60000));
  const stats = [
    `Seed ${run.seed}`, `Floor ${run.floor}`, `Enemies slain ${run.kills}`,
    `Elites ${run.elitesSlain}`, `Cards played ${run.cardsPlayed}`,
    `Deck ${run.deck.length} cards`, `Relics ${run.relics.length}`, `${mins} min`,
  ];
  text(ctx, stats.join('   ·   '), 640, 512, { size: 16, align: 'center', color: '#e8e2d6', weight: 600 });
  const hoverKind = G.hover ? G.hover.kind : null;
  drawButton(ctx, END_BTNS.again, 'New Run', { hover: hoverKind === 'again', primary: true, size: 21 });
  drawButton(ctx, END_BTNS.title, 'Title Screen', { hover: hoverKind === 'toTitle', size: 18 });
}
