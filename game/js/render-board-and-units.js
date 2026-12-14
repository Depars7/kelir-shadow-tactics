// Rendering the kelir screen (v2 art pass): gradient woven cloth, lamp-light
// pools with rays, star-speckled shadow tiles, beveled lit tiles, terrain
// motifs, and large costumed shadow-puppet units — gold-trimmed, sash-coloured,
// glowing eyes, readable name plates and HP bars at thumbnail size.
import { BOARD_X, BOARD_Y, COLS, ROWS, TILE } from './data-roster-and-maps.js';
import { isLit, key, tileAt } from './grid-pathfinding-and-light.js';

export const tileCenter = (x, y) => ({ px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 });
const INK = '#241611', GOLD = '#e8a33d';

export function drawTheatreBackdrop(ctx, state, time) {
  const g = ctx.createRadialGradient(440, 420, 120, 640, 420, 900);
  g.addColorStop(0, '#4a2b18'); g.addColorStop(0.55, '#2b1a10'); g.addColorStop(1, '#150d09');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 800);
  // Carved frame posts either side of the screen.
  for (const x of [8, 852]) {
    ctx.fillStyle = '#3a2113'; ctx.fillRect(x, 96, 14, 646);
    ctx.fillStyle = GOLD;
    for (let y = 116; y < 730; y += 44) { ctx.beginPath(); ctx.arc(x + 7, y, 3.4, 0, 7); ctx.fill(); }
  }
  // Dust motes drifting in lamplight.
  ctx.fillStyle = 'rgba(255,214,150,0.5)';
  for (let i = 0; i < 42; i++) {
    const x = 40 + ((i * 197 + time * 9) % 800), y = 130 + ((i * 131 + Math.sin(time + i) * 14 + 600) % 590);
    ctx.globalAlpha = 0.12 + (i % 5) * 0.05;
    ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawBoard(ctx, state, time) {
  // Parchment screen with a double gold rule.
  ctx.fillStyle = '#e9d3a3'; ctx.fillRect(BOARD_X - 6, BOARD_Y - 6, COLS * TILE + 12, ROWS * TILE + 12);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_X - 6, BOARD_Y - 6, COLS * TILE + 12, ROWS * TILE + 12);
  ctx.strokeStyle = '#8a5a24'; ctx.lineWidth = 1;
  ctx.strokeRect(BOARD_X - 1, BOARD_Y - 1, COLS * TILE + 2, ROWS * TILE + 2);

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    const lit = isLit(state, x, y), tile = tileAt(state, x, y);
    // Lit cloth glows amber; shadow cloth falls to indigo — the core read.
    const tg = ctx.createLinearGradient(px, py, px, py + TILE);
    if (lit) { tg.addColorStop(0, (x + y) % 2 ? '#f7e3a1' : '#f2d894'); tg.addColorStop(1, (x + y) % 2 ? '#e3b96a' : '#dcb05e'); }
    else { tg.addColorStop(0, (x + y) % 2 ? '#4a4568' : '#403b5c'); tg.addColorStop(1, (x + y) % 2 ? '#2c2747' : '#262140'); }
    ctx.fillStyle = tg; ctx.fillRect(px, py, TILE, TILE);
    if (lit) { // beveled top edge catches the lamp
      ctx.fillStyle = 'rgba(255,248,214,0.55)'; ctx.fillRect(px + 1, py + 1, TILE - 2, 3);
      ctx.fillStyle = 'rgba(120,72,20,0.28)'; ctx.fillRect(px + 1, py + TILE - 4, TILE - 2, 3);
    } else { // stars + a faint crescent: shadow is a place, not a blank
      ctx.fillStyle = 'rgba(220,228,255,0.75)';
      for (let i = 0; i < 4; i++) { const sx = px + 9 + ((x * 37 + y * 17 + i * 23) % 50), sy = py + 8 + ((x * 13 + y * 29 + i * 19) % 50); ctx.beginPath(); ctx.arc(sx, sy, i ? 1.1 : 1.7, 0, 7); ctx.fill(); }
      if ((x * 3 + y) % 5 === 0) { ctx.fillStyle = 'rgba(190,205,255,0.34)'; ctx.font = '15px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('☾', px + TILE - 13, py + 19); ctx.textAlign = 'left'; }
    }
    // Woven threads.
    ctx.strokeStyle = lit ? 'rgba(138,90,36,0.20)' : 'rgba(20,16,40,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(px, py + i * TILE / 4); ctx.lineTo(px + TILE, py + i * TILE / 4); ctx.stroke();
    }
    drawTerrainMotif(ctx, tile, px, py, lit, time, x, y);
    ctx.strokeStyle = 'rgba(36,22,17,0.55)'; ctx.lineWidth = 1.4;
    ctx.strokeRect(px + 0.7, py + 0.7, TILE - 1.4, TILE - 1.4);
  }
  // Lamp glow pools on top of cloth, under units.
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (tileAt(state, x, y) !== 'L') continue;
    const { px, py } = tileCenter(x, y);
    const flicker = 1 + Math.sin(time * 7 + x * 3 + y) * 0.05;
    const g = ctx.createRadialGradient(px, py, 6, px, py, TILE * 3.1 * flicker);
    g.addColorStop(0, 'rgba(255,190,90,0.42)'); g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g; ctx.fillRect(px - TILE * 3.2, py - TILE * 3.2, TILE * 6.4, TILE * 6.4);
  }
}

function drawTerrainMotif(ctx, tile, px, py, lit, time, x, y) {
  const cx = px + TILE / 2, cy = py + TILE / 2;
  if (tile === 'F') { // painted screen-fold: mountain + flame of life
    ctx.fillStyle = '#6d3b1e'; ctx.fillRect(px + 5, py + 3, TILE - 10, TILE - 6);
    ctx.fillStyle = '#8a4f24'; ctx.fillRect(px + 9, py + 7, TILE - 18, TILE - 14);
    ctx.fillStyle = '#2e4a3a';
    ctx.beginPath(); ctx.moveTo(cx - 20, py + TILE - 10); ctx.lineTo(cx, py + 16); ctx.lineTo(cx + 20, py + TILE - 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e2483d';
    ctx.beginPath(); ctx.moveTo(cx, py + 12); ctx.quadraticCurveTo(cx + 8, py + 26, cx, py + 34);
    ctx.quadraticCurveTo(cx - 8, py + 26, cx, py + 12); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.strokeRect(px + 5, py + 3, TILE - 10, TILE - 6);
  } else if (tile === 'L') { // brass oil lamp
    ctx.fillStyle = 'rgba(90,50,10,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 20, 20, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a5a1e';
    ctx.beginPath(); ctx.moveTo(cx - 18, cy + 14); ctx.quadraticCurveTo(cx, cy + 26, cx + 18, cy + 14);
    ctx.quadraticCurveTo(cx, cy + 6, cx - 18, cy + 14); ctx.fill();
    ctx.fillRect(cx - 2, cy - 2, 4, 12);
    const sway = Math.sin(time * 9 + x * 5 + y * 3) * 2.4;
    const flame = ctx.createRadialGradient(cx + sway, cy - 12, 1, cx + sway, cy - 12, 17);
    flame.addColorStop(0, '#fff3c4'); flame.addColorStop(0.45, '#ffb84d'); flame.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.moveTo(cx + sway, cy - 30);
    ctx.quadraticCurveTo(cx + 11, cy - 8, cx, cy - 2);
    ctx.quadraticCurveTo(cx - 11, cy - 8, cx + sway, cy - 30); ctx.fill();
  } else if (tile === 'G') { // banana leaves
    ctx.strokeStyle = lit ? '#3f7d3a' : '#2c4a3e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const [dx, dy, bend] of [[-16, 18, -14], [0, 22, 0], [16, 18, 14], [-8, 24, -22], [9, 24, 22]]) {
      ctx.beginPath(); ctx.moveTo(cx, py + TILE - 6);
      ctx.quadraticCurveTo(cx + dx + bend, cy + dy - 18, cx + dx * 1.5, py + 10 + Math.abs(dx) * 0.4); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  } else if (tile === 'B') { // resonant bronze disc
    ctx.fillStyle = '#3f7d74'; ctx.beginPath(); ctx.arc(cx, cy, 24, 0, 7); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(cx, cy, 24, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 7); ctx.stroke();
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, 7); ctx.fill();
    const pulse = (time * 0.7 + (x + y) * 0.13) % 1;
    ctx.strokeStyle = `rgba(232,163,61,${0.5 * (1 - pulse)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 24 + pulse * 12, 0, 7); ctx.stroke();
  } else if (tile === 'W') { // ink river
    ctx.fillStyle = lit ? '#33566b' : '#26324e'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(180,220,235,0.65)'; ctx.lineWidth = 2.2;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const wx = px + 6 + i * (TILE - 12) / 8;
        const wy = py + 16 + r * 18 + Math.sin(time * 2.4 + i * 1.1 + r * 2 + x) * 3;
        i ? ctx.lineTo(wx, wy) : ctx.moveTo(wx, wy);
      }
      ctx.stroke();
    }
  }
}

// Movement / range / target overlays — outlines and dots, never hiding the board.
export function drawOverlays(ctx, state, time) {
  const ui = state.ui;
  if (ui.moveTiles) for (const node of ui.moveTiles.values()) {
    if (node.cost === 0) continue;
    const px = BOARD_X + node.x * TILE, py = BOARD_Y + node.y * TILE;
    ctx.fillStyle = 'rgba(46,158,143,0.34)'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(120,240,220,0.9)'; ctx.lineWidth = 1.6;
    ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    ctx.fillStyle = '#d9fff6'; ctx.beginPath();
    ctx.arc(px + TILE / 2, py + TILE / 2, 3.4, 0, 7); ctx.fill();
  }
  if (ui.rangeTiles) for (const t of ui.rangeTiles) {
    const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
    ctx.strokeStyle = 'rgba(226,72,61,0.85)'; ctx.lineWidth = 2.6;
    const L = 13, o = 4;
    for (const [cx, cy, sx, sy] of [[px+o,py+o,1,1],[px+TILE-o,py+o,-1,1],[px+o,py+TILE-o,1,-1],[px+TILE-o,py+TILE-o,-1,-1]]) {
      ctx.beginPath(); ctx.moveTo(cx + sx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * L); ctx.stroke();
    }
  }
  if (ui.aoeTiles) for (const t of ui.aoeTiles) {
    const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
    ctx.fillStyle = 'rgba(255,170,60,0.58)'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 2.4; ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
  }
  if (ui.path && ui.path.length > 1) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
    ctx.beginPath();
    ui.path.forEach((p, i) => { const c = tileCenter(p.x, p.y); i ? ctx.lineTo(c.px, c.py) : ctx.moveTo(c.px, c.py); });
    ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
  }
  if (ui.hover) {
    const px = BOARD_X + ui.hover.x * TILE, py = BOARD_Y + ui.hover.y * TILE;
    ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
  }
  const active = state.units[state.activeIndex];
  if (active && active.alive && state.phase === 'battle') {
    const { px, py } = tileCenter(active.x, active.y);
    const r = 29 + Math.sin(time * 5) * 2.5;
    ctx.strokeStyle = active.side === 'hero' ? '#5ee8d2' : '#ff7a66'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(px, py + 25, r, 10, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = active.side === 'hero' ? '#5ee8d2' : '#ff7a66';
    ctx.beginPath(); ctx.moveTo(px - 8, py - 46); ctx.lineTo(px + 8, py - 46); ctx.lineTo(px, py - 34); ctx.closePath(); ctx.fill();
  }
}

// ---- Shadow-puppet silhouettes -------------------------------------------
export function drawUnit(ctx, unit, time, skipBadge = false) {
  if (!unit.alive) return;
  const { px, py } = tileCenter(unit.x, unit.y);
  const x = px + (unit.animX || 0), y = py + (unit.animY || 0);
  const bob = Math.sin(time * 2.6 + unit.seed) * 1.8;
  const big = unit.kind === 'boss' ? 1.58 : unit.kind === 'golem' || unit.kind === 'raksa' ? 1.28 : 1.16;
  ctx.save(); ctx.translate(x, y + bob); ctx.scale(big * (unit.face || 1), big);
  // Ground shadow + side ring.
  ctx.fillStyle = 'rgba(20,12,8,0.4)';
  ctx.beginPath(); ctx.ellipse(0, 26, 24, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? '#2e9e8f' : '#c23b2e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 25, 25, 8, 0, 0, 7); ctx.stroke();
  // Warm rim light: a gold ghost of the silhouette offset toward the lamp.
  ctx.save(); ctx.translate(-2.4, -1.6);
  ctx.fillStyle = 'rgba(255,183,77,0.55)'; ctx.strokeStyle = 'rgba(255,183,77,0.55)';
  drawSilhouette(ctx, unit); ctx.restore();
  ctx.fillStyle = unit.flash > 0 ? '#fff2df' : INK;
  ctx.strokeStyle = unit.flash > 0 ? '#fff2df' : INK;
  drawSilhouette(ctx, unit);
  // Costume: sash-coloured chest panel, gold medallion, patterned skirt band.
  ctx.globalAlpha = 0.88; ctx.fillStyle = unit.sash; ctx.fillRect(-6.5, -4, 13, 9); ctx.globalAlpha = 1;
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(0, 0.5, 2.9, 0, 7); ctx.fill();
  ctx.fillStyle = unit.sash; ctx.fillRect(-10, 13, 20, 6);
  ctx.fillStyle = '#fff3d6';
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * 4.4, 16, 1.25, 0, 7); ctx.fill(); }
  ctx.fillStyle = GOLD; ctx.fillRect(-11, 19, 22, 2.2);
  // Glowing eyes: teal heroes, ember foes — side reads instantly.
  ctx.fillStyle = unit.side === 'hero' ? '#7df9e8' : '#ffb03a';
  const eyeY = unit.kind === 'thief' ? -15 : unit.kind === 'boss' || unit.kind === 'raksa' ? -24 : -21;
  const eyeX = unit.kind === 'thief' ? 10 : unit.kind === 'bell' ? 8 : unit.kind === 'dancer' ? 2 : 0;
  ctx.beginPath(); ctx.arc(eyeX - 3.2, eyeY, 1.7, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(eyeX + 3.2, eyeY, 1.7, 0, 7); ctx.fill();
  ctx.restore();
  if (!unit.noBadge && !skipBadge) drawUnitBadge(ctx, unit, x, y);
}

function drawSilhouette(ctx, u) {
  ctx.lineCap = 'round';
  const limb = (x1, y1, x2, y2, w = 6) => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const head = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  const skirt = (w, top, bottom) => { ctx.beginPath(); ctx.moveTo(-6, top); ctx.lineTo(6, top); ctx.lineTo(w, bottom); ctx.lineTo(-w, bottom); ctx.closePath(); ctx.fill(); };
  switch (u.kind) {
    case 'dancer': // tall headdress spike, huge wavy keris
      skirt(13, -2, 24); head(2, -20, 8);
      ctx.beginPath(); ctx.moveTo(-2, -26); ctx.lineTo(4, -46); ctx.lineTo(9, -25); ctx.closePath(); ctx.fill();
      limb(-4, -8, -18, 6); limb(6, -8, 18, -16);
      ctx.strokeStyle = '#e8e3d3'; ctx.lineWidth = 4.4; ctx.beginPath();
      ctx.moveTo(18, -16); ctx.quadraticCurveTo(30, -26, 26, -38); ctx.quadraticCurveTo(34, -30, 30, -16); ctx.stroke();
      ctx.strokeStyle = INK; break;
    case 'archer': // kite wings + great bow
      ctx.fillStyle = '#1d4a44'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(-30, -30); ctx.lineTo(-22, 8); ctx.lineTo(0, 2);
      ctx.lineTo(22, 8); ctx.lineTo(30, -30); ctx.closePath(); ctx.fill(); ctx.fillStyle = INK;
      skirt(11, 0, 24); head(0, -20, 8);
      ctx.strokeStyle = '#8a5a24'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(17, -8, 19, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = '#e8e3d3'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(23, -26); ctx.lineTo(23, 10); ctx.stroke();
      ctx.strokeStyle = INK; limb(4, -8, 20, -8); break;
    case 'bell': // round gong carried on the back
      ctx.fillStyle = '#3f7d74'; ctx.beginPath(); ctx.arc(-4, -8, 21, 0, 7); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-4, -8, 21, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(-4, -8, 12, 0, 7); ctx.stroke();
      ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(-4, -8, 5.5, 0, 7); ctx.fill();
      ctx.fillStyle = INK; ctx.strokeStyle = INK;
      skirt(14, 2, 25); head(8, -22, 9);
      ctx.beginPath(); ctx.moveTo(1, -29); ctx.lineTo(16, -29); ctx.lineTo(9, -38); ctx.closePath(); ctx.fill();
      limb(10, -10, 24, -20); ctx.fillStyle = '#8a5a24'; ctx.beginPath(); ctx.arc(26, -22, 6, 0, 7); ctx.fill(); ctx.fillStyle = INK; break;
    case 'dalang': // wide skirt, puppet strings rising from both hands
      skirt(22, -4, 26); head(0, -24, 9);
      ctx.beginPath(); ctx.moveTo(-11, -30); ctx.lineTo(11, -30); ctx.lineTo(6, -40); ctx.lineTo(-6, -40); ctx.closePath(); ctx.fill();
      limb(-6, -12, -24, -24); limb(6, -12, 24, -24);
      ctx.strokeStyle = 'rgba(255,240,200,0.85)'; ctx.lineWidth = 1.4;
      for (const sx of [-24, 24]) for (const off of [-7, 0, 7]) {
        ctx.beginPath(); ctx.moveTo(sx, -24); ctx.lineTo(sx + off, -52); ctx.stroke();
      }
      ctx.strokeStyle = INK; break;
    case 'raksa': // bulky ogre, wild hair, claws, fangs
      ctx.beginPath(); ctx.ellipse(0, 2, 19, 24, 0, 0, 7); ctx.fill(); head(0, -24, 11);
      for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 5, -32); ctx.lineTo(i * 7, -46 - Math.abs(i)); ctx.lineTo(i * 5 + 4, -31); ctx.closePath(); ctx.fill(); }
      limb(-15, -6, -28, 12, 9); limb(15, -6, 28, 12, 9);
      ctx.strokeStyle = '#e8e3d3'; ctx.lineWidth = 2.6;
      for (const sx of [-28, 28]) for (const o of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(sx + o, 14); ctx.lineTo(sx + o * 1.6, 24); ctx.stroke(); }
      ctx.fillStyle = '#e8e3d3';
      ctx.beginPath(); ctx.moveTo(-6, -18); ctx.lineTo(-3, -10); ctx.lineTo(0, -18); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(6, -18); ctx.lineTo(3, -10); ctx.lineTo(0, -18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = INK; ctx.strokeStyle = INK; break;
    case 'witch': // floating, streaming hair, ember orb
      ctx.beginPath(); ctx.moveTo(-8, -26); ctx.quadraticCurveTo(-26, 2, -14, 26);
      ctx.lineTo(10, 26); ctx.quadraticCurveTo(20, -4, 8, -26); ctx.closePath(); ctx.fill();
      head(0, -28, 8.5);
      limb(6, -14, 22, -20);
      const orb = ctx.createRadialGradient(27, -24, 1, 27, -24, 12);
      orb.addColorStop(0, '#fff3c4'); orb.addColorStop(0.5, '#ff8a3d'); orb.addColorStop(1, 'rgba(255,80,30,0)');
      ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(27, -24, 12, 0, 7); ctx.fill(); ctx.fillStyle = INK; break;
    case 'thief': // crouched, white mask, dagger
      ctx.beginPath(); ctx.ellipse(-2, 8, 17, 15, -0.4, 0, 7); ctx.fill();
      ctx.fillStyle = '#f0ead8'; ctx.beginPath(); ctx.ellipse(10, -12, 9, 12, 0.25, 0, 7); ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.ellipse(7, -15, 2.4, 3.4, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(14, -14, 2.4, 3.4, 0, 0, 7); ctx.fill();
      limb(8, 2, 24, 8);
      ctx.strokeStyle = '#e8e3d3'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(24, 8); ctx.lineTo(36, 2); ctx.stroke(); ctx.strokeStyle = INK; break;
    case 'golem': // square bronze body, gong belly
      ctx.fillRect(-19, -18, 38, 42);
      ctx.fillStyle = '#3f7d74'; ctx.beginPath(); ctx.arc(0, 4, 14, 0, 7); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(0, 4, 14, 0, 7); ctx.stroke();
      ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(0, 4, 5, 0, 7); ctx.fill();
      ctx.fillStyle = INK; ctx.strokeStyle = INK; head(0, -27, 9);
      limb(-19, -8, -30, 16, 10); limb(19, -8, 30, 16, 10); break;
    case 'boss': // eclipse disc behind a crowned raksa
      ctx.fillStyle = '#1b1430'; ctx.beginPath(); ctx.arc(0, -14, 30, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(0, -14, 30, 0, 7); ctx.stroke();
      ctx.fillStyle = INK; ctx.strokeStyle = INK;
      ctx.beginPath(); ctx.ellipse(0, 4, 19, 24, 0, 0, 7); ctx.fill(); head(0, -22, 11);
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 6 - 3, -31); ctx.lineTo(i * 6, -47); ctx.lineTo(i * 6 + 3, -31); ctx.closePath(); ctx.fill(); }
      limb(-15, -4, -29, 13, 9); limb(15, -4, 29, 13, 9);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(-4, -24, 2.2, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(4, -24, 2.2, 0, 7); ctx.fill(); ctx.fillStyle = INK; break;
    default:
      skirt(13, -2, 24); head(0, -20, 9);
  }
  ctx.lineCap = 'butt';
}

export function drawUnitBadge(ctx, unit, x, y) {
  // Name plate, HP bar, AP pips and status letters — readable when shrunk.
  ctx.font = '700 13px Georgia, serif'; ctx.textAlign = 'center';
  const label = unit.short;
  const w = Math.max(58, ctx.measureText(label).width + 16);
  ctx.fillStyle = unit.side === 'hero' ? 'rgba(13,64,58,0.95)' : 'rgba(92,22,17,0.95)';
  roundRect(ctx, x - w / 2, y + 31, w, 19, 5); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4; roundRect(ctx, x - w / 2, y + 31, w, 19, 5); ctx.stroke();
  ctx.fillStyle = '#fff3d6'; ctx.fillText(label, x, y + 45);
  const bw = 58, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(16,10,6,0.88)'; roundRect(ctx, x - bw / 2 - 1.5, y - 52, bw + 3, 13, 4); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? '#ffb84d' : '#e2483d';
  if (frac > 0) { roundRect(ctx, x - bw / 2, y - 50.5, Math.max(6, bw * frac), 10, 3); ctx.fill(); }
  ctx.font = '700 10.5px Georgia, serif'; ctx.fillStyle = '#fff';
  ctx.strokeStyle = 'rgba(16,10,6,0.9)'; ctx.lineWidth = 3;
  ctx.strokeText(unit.hp + '/' + unit.maxHp, x, y - 41.5);
  ctx.fillText(unit.hp + '/' + unit.maxHp, x, y - 41.5);
  for (let i = 0; i < unit.ap; i++) {
    ctx.fillStyle = '#5ee8d2'; ctx.beginPath(); ctx.arc(x - 8 + i * 9, y - 59, 3.6, 0, 7); ctx.fill();
  }
  const tags = [];
  if (unit.status.bleed) tags.push(['BLD', '#ff6b81']);
  if (unit.status.burn) tags.push(['BRN', '#ffab5e']);
  if (unit.status.pin) tags.push(['PIN', '#9fd8e8']);
  if (unit.status.stun) tags.push(['STN', '#ffd166']);
  if (unit.primed) tags.push(['CRIT!', '#ff9db0']);
  ctx.font = '700 8.5px Georgia, serif';
  tags.forEach(([t, c], i) => { ctx.fillStyle = c; ctx.fillText(t, x + 30, y - 30 + i * 10); });
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export { key };
