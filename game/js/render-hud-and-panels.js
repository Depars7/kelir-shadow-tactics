// HUD: title banner with campaign pips + TEMPO combo meter + difficulty chip,
// initiative turn-order ribbon, unit card, ability buttons, big-number combat
// forecast panel, battle log, legend and full-screen overlays (title with
// difficulty select, boon draft, victory rank, help).
import { ABILITIES, BOONS, MAPS } from './data-roster-and-maps.js';
import { forecastAttack } from './combat-forecast-and-abilities.js';
import { inShadow, isLit, terrainAt } from './grid-pathfinding-and-light.js';
import { drawUnit, roundRect } from './render-board-and-units.js';

const GOLD = '#e8a33d', PARCH = '#f3e2b8', INK = '#241611';
export const PANEL_X = 884;

export function drawHeader(ctx, state) {
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD; ctx.font = '700 40px Georgia, serif';
  ctx.fillText('KELIR', 28, 52);
  ctx.fillStyle = PARCH; ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('Shadow Tactics of the Lamplight War', 168, 50);
  ctx.font = '700 15px Georgia, serif'; ctx.fillStyle = '#ffd98a';
  const map = MAPS[state.mapIndex];
  ctx.fillText(map.name + '   ·   Round ' + state.round + '   ·   ' + map.objective, 28, 80);
  ctx.textAlign = 'center'; ctx.fillStyle = PARCH; ctx.font = '13px Georgia, serif';
  ctx.fillText('H help · M sound ' + (state.muted ? 'off' : 'on') + ' · Tab next hero', 640, 34);
  ctx.textAlign = 'right';
  const foes = state.units.filter(u => u.alive && u.side === 'foe').length;
  const heroes = state.units.filter(u => u.alive && u.side === 'hero').length;
  ctx.fillStyle = '#5ee8d2'; ctx.font = '700 16px Georgia, serif';
  ctx.fillText('Heroes ' + heroes + '  vs  Foes ' + foes, 1252, 80);
  // Campaign pips (Screens I-IV), difficulty chip and the TEMPO combo meter.
  ctx.textAlign = 'left'; ctx.font = '700 12px Georgia, serif'; ctx.fillStyle = GOLD;
  ctx.fillText('CAMPAIGN', 884, 34);
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i < state.screensCleared ? '#7ed957' : i === state.mapIndex ? '#ffd166' : 'rgba(243,226,184,0.3)'; ctx.beginPath(); ctx.arc(966 + i * 20, 30, 7, 0, 7); ctx.fill(); ctx.fillStyle = INK; ctx.font = '700 9px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(['I','II','III','IV'][i], 966 + i * 20, 33.5); ctx.textAlign = 'left'; ctx.font = '700 12px Georgia, serif'; }
  ctx.fillStyle = '#ff9db0'; ctx.fillText(['STORY','WAYANG','ECLIPSE'][state.difficulty || 1], 1058, 34);
  ctx.fillStyle = GOLD; ctx.fillText('TEMPO', 884, 58);
  for (let i = 0; i < 5; i++) { ctx.fillStyle = i < (state.tempo || 0) ? '#ffd166' : 'rgba(243,226,184,0.22)'; roundRect(ctx, 938 + i * 24, 48, 19, 11, 3); ctx.fill(); }
  ctx.fillStyle = PARCH; ctx.font = '11.5px Georgia, serif';
  ctx.fillText('+1 dmg / 2 tempo', 1066, 58);
  ctx.textAlign = 'left';
}

// Initiative ribbon: every living unit in activation order, active one lit.
export function drawTurnRibbon(ctx, state, time) {
  const order = state.order.filter(u => u.alive);
  const x0 = 28, y = 88, w = 818;
  ctx.fillStyle = 'rgba(24,14,10,0.82)'; roundRect(ctx, x0, y, w, 26, 6); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4; roundRect(ctx, x0, y, w, 26, 6); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('TURN ORDER', x0 + 10, y + 17);
  let x = x0 + 92;
  order.forEach((u, i) => {
    const active = state.units[state.activeIndex] === u;
    const chipW = 66;
    ctx.fillStyle = active ? (u.side === 'hero' ? '#175e54' : '#7d241c') : 'rgba(255,240,200,0.10)';
    roundRect(ctx, x, y + 3, chipW, 20, 5); ctx.fill();
    if (active) { ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 1.8; roundRect(ctx, x, y + 3, chipW, 20, 5); ctx.stroke(); }
    ctx.fillStyle = u.sash; ctx.beginPath(); ctx.arc(x + 11, y + 13, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3d6'; ctx.font = (active ? '700 ' : '') + '10px Georgia, serif';
    ctx.fillText(u.short, x + 21, y + 17);
    if (i < order.length - 1) { ctx.fillStyle = GOLD; ctx.fillText('›', x + chipW + 1, y + 17); }
    x += chipW + 8;
  });
}

export function drawSidePanel(ctx, state, time) {
  state.ui.buttons = [];
  const x = PANEL_X, w = 368;
  ctx.fillStyle = 'rgba(30,18,12,0.94)'; roundRect(ctx, x, 88, w, 654, 10); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; roundRect(ctx, x, 88, w, 654, 10); ctx.stroke();
  const unit = state.ui.inspect || state.units[state.activeIndex];
  let y = 108;
  if (unit) y = drawUnitCard(ctx, state, unit, x + 16, y, w - 32, time);
  y = drawAbilityButtons(ctx, state, x + 16, y + 8, w - 32);
  y = drawForecastPanel(ctx, state, x + 16, y + 8, w - 32);
  drawBattleLog(ctx, state, x + 16, Math.max(y + 10, 596), w - 32);
}

function drawUnitCard(ctx, state, unit, x, y, w, time) {
  ctx.fillStyle = unit.side === 'hero' ? '#143d38' : '#4d1a14';
  roundRect(ctx, x, y, w, 118, 8); ctx.fill();
  ctx.strokeStyle = unit.sash; ctx.lineWidth = 2; roundRect(ctx, x, y, w, 118, 8); ctx.stroke();
  // Miniature silhouette portrait.
  ctx.save(); ctx.translate(x + 46, y + 66); ctx.scale(0.92, 0.92);
  const ghost = { ...unit, x: 0, y: 0, animX: 0, animY: 0, ap: 0, status: {}, primed: false, flash: 0, noBadge: true };
  ctx.translate(-28 - 34, -118 - 34); drawUnit(ctx, ghost, time); ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff3d6'; ctx.font = '700 19px Georgia, serif';
  ctx.fillText(unit.name, x + 92, y + 30);
  ctx.font = '13.5px Georgia, serif'; ctx.fillStyle = PARCH;
  wrapText(ctx, unit.role, x + 92, y + 50, w - 104, 17, 2);
  const lit = isLit(state, unit.x, unit.y);
  ctx.font = '700 13px Georgia, serif';
  ctx.fillStyle = '#7ed957'; ctx.fillText('HP ' + unit.hp + '/' + unit.maxHp, x + 92, y + 88);
  ctx.fillStyle = '#5ee8d2'; ctx.fillText('AP ' + unit.ap + ' · Move ' + unit.move + ' · Spd ' + unit.spd, x + 168, y + 88);
  ctx.fillStyle = lit ? '#ffd98a' : '#9fd8e8';
  ctx.fillText(lit ? '☀ IN LAMPLIGHT — exposed' : '☾ IN SHADOW — strikes crit', x + 92, y + 108);
  const terr = terrainAt(state, unit.x, unit.y);
  ctx.fillStyle = PARCH; ctx.font = '12.5px Georgia, serif';
  ctx.fillText('Standing on: ' + terr.name, x + 16, y + 136);
  return y + 146;
}

function drawAbilityButtons(ctx, state, x, y, w) {
  const active = state.units[state.activeIndex];
  ctx.fillStyle = GOLD; ctx.font = '700 13px Georgia, serif'; ctx.textAlign = 'left';
  const heroTurn = active && active.side === 'hero' && state.phase === 'battle' && !state.animating;
  ctx.fillText(heroTurn ? active.short + ' — CHOOSE (2 AP: move + act, any order)' : 'ENEMY TURN — watch the shadows move', x, y + 4);
  y += 14;
  const buttons = [];
  if (active && active.side === 'hero') {
    buttons.push({ id: 'move', label: 'Move ' + active.move, sub: 'teal tiles', hotkey: '1', disabled: active.ap < 1 });
    active.abilities.forEach((id, i) => {
      const a = ABILITIES[id], cd = active.cd[id] || 0;
      buttons.push({ id, label: a.name, sub: a.blurb, hotkey: String(i + 2), disabled: active.ap < 1 || cd > 0, cd });
    });
    buttons.push({ id: 'wait', label: 'Wait / End activation', sub: 'Space', hotkey: '␣', disabled: false });
  }
  for (const b of buttons) {
    const selected = state.ui.mode === b.id;
    ctx.fillStyle = b.disabled ? 'rgba(255,240,200,0.06)' : selected ? '#175e54' : 'rgba(255,240,200,0.13)';
    roundRect(ctx, x, y, w, 44, 7); ctx.fill();
    ctx.strokeStyle = selected ? '#5ee8d2' : 'rgba(232,163,61,0.65)'; ctx.lineWidth = selected ? 2.4 : 1.3;
    roundRect(ctx, x, y, w, 44, 7); ctx.stroke();
    ctx.fillStyle = b.disabled ? '#8d8271' : '#fff3d6'; ctx.font = '700 15.5px Georgia, serif';
    ctx.fillText(b.label + (b.cd ? '  (ready in ' + b.cd + ')' : ''), x + 44, y + 19);
    ctx.font = '12px Georgia, serif'; ctx.fillStyle = b.disabled ? '#6f6455' : PARCH;
    ctx.fillText(b.sub, x + 44, y + 36);
    ctx.fillStyle = GOLD; ctx.font = '700 15px Georgia, serif';
    ctx.fillText(b.hotkey, x + 16, y + 28);
    if (!b.disabled) state.ui.buttons.push({ ...b, x, y, w, h: 44 });
    y += 50;
  }
  return y;
}

function drawForecastPanel(ctx, state, x, y, w) {
  const f = state.ui.forecast;
  ctx.fillStyle = 'rgba(243,226,184,0.96)'; roundRect(ctx, x, y, w, 132, 8); ctx.fill();
  ctx.strokeStyle = '#8a5a24'; ctx.lineWidth = 2; roundRect(ctx, x, y, w, 132, 8); ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = INK;
  if (!f) {
    ctx.font = '700 15px Georgia, serif'; ctx.fillText('COMBAT FORECAST', x + 14, y + 26);
    ctx.font = '13.5px Georgia, serif';
    wrapText(ctx, 'Hover a red-marked foe to preview hit %, damage, crit and counter — every modifier named before you commit. Attacking from shadow: +15% hit and heavy crit. Cover and groves protect defenders.', x + 14, y + 48, w - 28, 18, 5);
    return y + 132;
  }
  const { attacker, defender, ability } = f;
  const fc = forecastAttack(state, attacker, defender, ability);
  ctx.font = '700 16px Georgia, serif';
  ctx.fillText(attacker.short + ' · ' + ability.name + '  →  ' + defender.short, x + 14, y + 26);
  ctx.font = '700 38px Georgia, serif'; ctx.fillStyle = fc.hit >= 75 ? '#1d7a3a' : fc.hit >= 55 ? '#b06a00' : '#b03a2e';
  ctx.fillText(fc.hit + '%', x + 14, y + 64);
  ctx.font = '13px Georgia, serif'; ctx.fillStyle = INK; ctx.fillText('to hit', x + 16, y + 82);
  ctx.font = '700 26px Georgia, serif';
  ctx.fillText(fc.dmg + ' dmg', x + 112, y + 58);
  ctx.font = '13px Georgia, serif';
  ctx.fillText('crit ' + fc.crit + '% → ' + fc.critDmg, x + 108, y + 78);
  ctx.fillText('foe HP ' + defender.hp + '/' + defender.maxHp + (fc.dmg >= defender.hp ? '  — LETHAL' : ''), x + 108, y + 96);
  if (fc.counter) { ctx.fillStyle = '#b03a2e'; ctx.font = '700 13px Georgia, serif'; ctx.fillText('Counter: ' + fc.counter.name + ' ' + fc.counter.dmg, x + 14, y + 116); }
  ctx.font = '11px Georgia, serif';
  fc.reasons.slice(0, 4).forEach(([text], i) => {
    ctx.fillStyle = '#5a3a16'; ctx.fillText('• ' + text, x + 200, y + 42 + i * 17);
  });
  return y + 132;
}

function drawBattleLog(ctx, state, x, y, w) {
  ctx.fillStyle = GOLD; ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('CHRONICLE', x, y);
  ctx.font = '12.5px Georgia, serif'; ctx.fillStyle = PARCH;
  state.log.slice(-5).forEach((line, i) => wrapText(ctx, line, x, y + 18 + i * 17, w, 15, 1));
  ctx.fillStyle = 'rgba(243,226,184,0.75)'; ctx.font = '11.5px Georgia, serif';
  ctx.fillText('☀ lit exposed · ☾ shadow crit · fold cover · bronze +2', x, 736);
}

export function wrapText(ctx, text, x, y, maxW, lineH, maxLines = 99) {
  ctx.textAlign = 'left';
  const words = String(text).split(' '); let line = '', lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH); lines++; line = word;
      if (lines >= maxLines) return lines;
    } else line = test;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lineH); lines++; }
  return lines;
}

// ---- Overlays -------------------------------------------------------------
export function drawOverlay(ctx, state, time) {
  if (state.phase === 'battle') return;
  ctx.fillStyle = state.phase === 'boon' ? 'rgba(14,8,6,0.42)' : 'rgba(14,8,6,0.72)'; ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = 'center';
  if (state.phase === 'title') {
    ctx.fillStyle = GOLD; ctx.font = '700 92px Georgia, serif';
    ctx.fillText('KELIR', 640, 240);
    ctx.fillStyle = PARCH; ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText('Shadow Tactics of the Lamplight War', 640, 282);
    ctx.font = '17px Georgia, serif';
    wrapText(ctx, 'Four puppets. Four screens. One shadow that ate the moon. Move on teal, strike from darkness, and read every forecast before you commit — the lamps decide who is exposed and who is lethal.', 340, 336, 600, 25, 4);
    ctx.textAlign = 'center';
    const heroes = state.units.filter(u => u.side === 'hero');
    heroes.forEach((u, i) => {
      ctx.save(); ctx.translate(430 + i * 140, 520); ctx.scale(1.25, 1.25);
      ctx.translate(-62, -152); drawUnit(ctx, { ...u, x: 0, y: 0, ap: 0, status: {}, primed: false, flash: 0, noBadge: true }, time);
      ctx.restore();
      ctx.fillStyle = PARCH; ctx.font = '700 14px Georgia, serif';
      ctx.fillText(u.short, 430 + i * 140, 586);
    });
    ctx.fillStyle = '#ffd98a'; ctx.font = '700 15px Georgia, serif';
    ctx.fillText('4 heroes · 4 screens · Eclipse boss · boon draft · TEMPO combos · named forecasts', 640, 606);
    pulseButton(ctx, state, 'start', 490, 622, 300, 56, '▶  LIGHT THE FIRST LAMP', time);
    pulseButton(ctx, state, 'difficulty', 820, 622, 230, 56, 'DIFFICULTY: ' + ['STORY','WAYANG','ECLIPSE'][state.difficulty || 1], time);
    ctx.fillStyle = PARCH; ctx.font = '14px Georgia, serif';
    ctx.fillText('Mouse or keyboard · 1 move · 2–3 abilities · Space wait · H help', 640, 712);
  } else if (state.phase === 'boon') {
    ctx.fillStyle = GOLD; ctx.font = '700 44px Georgia, serif';
    ctx.fillText('THE SCREEN IS YOURS', 640, 210);
    ctx.fillStyle = PARCH; ctx.font = 'italic 19px Georgia, serif';
    ctx.fillText(MAPS[state.mapIndex].name + ' cleared. Choose one blessing before the next screen:', 640, 248);
    BOONS.forEach((boon, i) => {
      const x = 190 + i * 235, y = 320, w = 215, h = 210;
      ctx.fillStyle = 'rgba(243,226,184,0.98)'; roundRect(ctx, x, y, w, h, 12); ctx.fill();
      ctx.fillStyle = ['#c23b2e','#2e9e8f','#7a5fd0','#e8a33d'][i]; roundRect(ctx, x, y, w, 14, 6); ctx.fill(); ctx.fillRect(x, y + 8, w, 6);
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3; roundRect(ctx, x, y, w, h, 12); ctx.stroke();
      ctx.fillStyle = INK; ctx.font = '44px Georgia, serif'; ctx.fillText(boon.icon, x + w / 2, y + 66);
      ctx.font = '700 19px Georgia, serif';
      wrapText(ctx, boon.name, x + 14, y + 104, w - 28, 22, 2);
      ctx.font = '14.5px Georgia, serif';
      wrapText(ctx, boon.blurb, x + 16, y + 152, w - 32, 19, 3);
      state.ui.buttons.push({ id: 'boon:' + boon.id, x, y, w, h });
    });
    ctx.fillStyle = PARCH; ctx.font = '15px Georgia, serif';
    ctx.fillText('Heroes recover half their wounds between screens.', 640, 592);
  } else if (state.phase === 'victory' || state.phase === 'defeat') {
    const win = state.phase === 'victory';
    ctx.fillStyle = win ? GOLD : '#e2483d'; ctx.font = '700 64px Georgia, serif';
    ctx.fillText(win ? 'DAWN RETURNS' : 'THE SCREEN GOES DARK', 640, 300);
    ctx.fillStyle = PARCH; ctx.font = 'italic 20px Georgia, serif';
    wrapText(ctx, win
      ? 'The Eclipse Raksa dissolves. Lamplight, shadow and story belong to everyone again.'
      : 'The puppets slump. Somewhere, a dalang reaches for the lamp to try the tale again.', 390, 348, 500, 27, 3);
    ctx.textAlign = 'center'; ctx.font = '700 18px Georgia, serif'; ctx.fillStyle = '#ffd98a';
    ctx.fillText('Rounds ' + state.totalRounds + ' · Foes dissolved ' + state.kills + ' · Screens cleared ' + state.screensCleared + '/4', 640, 452);
    pulseButton(ctx, state, 'restart', 490, 500, 300, 56, '↻  PLAY THE TALE AGAIN', time);
  } else if (state.phase === 'help') {
    ctx.fillStyle = 'rgba(30,18,12,0.97)'; roundRect(ctx, 290, 120, 700, 560, 14); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; roundRect(ctx, 290, 120, 700, 560, 14); ctx.stroke();
    ctx.fillStyle = GOLD; ctx.font = '700 34px Georgia, serif'; ctx.fillText('HOW TO PLAY', 640, 176);
    ctx.textAlign = 'left'; ctx.fillStyle = PARCH; ctx.font = '16.5px Georgia, serif';
    const lines = [
      '• Units act in TURN ORDER (speed). Each gets 2 AP: move + act, in any order.',
      '• Click a hero ability (or keys 2–3), then a red-marked foe. Hover first:',
      '   the FORECAST names hit %, damage, crit, counter and every modifier.',
      '• ☀ LAMPLIGHT exposes: lit targets are easier to hit.',
      '• ☾ SHADOW empowers: attacking from shadow +15% hit, +20% crit.',
      '• Screen-folds block sight and grant cover; groves cover; bronze tiles',
      '   add +2 ability damage; ink rivers slow and spoil aim.',
      '• Flank with an ally beside the foe for +15%. Bleed, burn, pin, stun stack.',
      '• Clear 4 screens, choose a blessing between each, defeat the Eclipse Raksa.',
      '• Keys: arrows/WASD cursor · Enter confirm · Tab inspect · Space wait · Esc cancel.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 340, 224 + i * 34));
    pulseButton(ctx, state, 'close-help', 515, 596, 250, 50, 'BACK TO THE SCREEN', time);
  }
  ctx.textAlign = 'left';
}

function pulseButton(ctx, state, id, x, y, w, h, label, time) {
  const pulse = 1 + Math.sin(time * 4) * 0.02;
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(pulse, pulse); ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = '#175e54'; roundRect(ctx, 0, 0, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#5ee8d2'; ctx.lineWidth = 2.6; roundRect(ctx, 0, 0, w, h, 10); ctx.stroke();
  ctx.fillStyle = '#eafffa'; ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(label, w / 2, h / 2 + 7); ctx.restore();
  state.ui.buttons.push({ id, x, y, w, h });
}
export { inShadow };
