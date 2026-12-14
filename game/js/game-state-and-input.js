// KELIR main: campaign state, turn engine, animation queue, mouse + keyboard
// input, particles/floating text, and deterministic screenshot staging (?shot=).
import { ABILITIES, BOARD_X, BOARD_Y, BOONS, COLS, FOES, HEROES, MAPS, ROWS, TILE } from './data-roster-and-maps.js';
import { forecastAttack, killUnit, resolveStrike, validTargets } from './combat-forecast-and-abilities.js';
import { planEnemyActivation } from './enemy-ai-utility.js';
import { hasLineOfSight, inShadow, isLit, key, manhattan, pathTo, rangeTiles, reachableTiles, tileAt, unitAt } from './grid-pathfinding-and-light.js';
import { drawBoard, drawOverlays, drawTheatreBackdrop, drawUnit, drawUnitBadge, tileCenter } from './render-board-and-units.js';
import { drawHeader, drawOverlay, drawSidePanel, drawTurnRibbon } from './render-hud-and-panels.js';
import { isMuted, playSound, toggleMute, unlockAudio } from './audio-gamelan-synth.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed') || 7) >>> 0;
const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const state = {
  phase: 'title', mapIndex: 0, round: 1, totalRounds: 0, kills: 0, screensCleared: 0,
  rows: MAPS[0].rows, units: [], order: [], activeIndex: 0, animating: false,
  mods: { damage: 0, accuracy: 0, shadowCrit: 0, move: 0 }, tempo: 0, difficulty: 1,
  log: [], particles: [], floats: [], shake: 0, muted: false, rng,
  ui: { mode: null, moveTiles: null, rangeTiles: null, aoeTiles: null, path: null, hover: null, forecast: null, inspect: null, buttons: [], cursor: { x: 1, y: 7 } },
};
let heroRoster = null; // persistent heroes across the campaign
const fx = {
  float(unit, text, color) { const c = tileCenter(unit.x, unit.y); state.floats.push({ x: c.px, y: c.py - 58, text, color, life: 1.25 }); },
  burst(unit, n, color) { const c = tileCenter(unit.x, unit.y); for (let i = 0; i < n; i++) state.particles.push({ x: c.px, y: c.py - 8, vx: (rng() - 0.5) * 260, vy: -rng() * 220, life: 0.55 + rng() * 0.5, color, r: 2 + rng() * 3.4 }); },
  shake(amount) { state.shake = Math.min(1, state.shake + amount); },
  sound: playSound,
  log(line) { state.log.push(line); if (state.log.length > 30) state.log.shift(); },
};

function makeUnit(template, side, x, y, i) {
  return { ...template, id: side + i + template.kind, side, x, y, hp: template.hp, maxHp: template.hp,
    ap: 0, cd: {}, status: {}, alive: true, primed: false, flash: 0, face: side === 'hero' ? 1 : -1,
    seed: rng() * 10, animX: 0, animY: 0 };
}

function loadMap(index, keepHeroes) {
  state.mapIndex = index; state.rows = MAPS[index].rows; state.round = 1;
  if (!keepHeroes || !heroRoster) {
    heroRoster = HEROES.map((h, i) => makeUnit(h, 'hero', 0, 0, i));
    state.mods = { damage: 0, accuracy: 0, shadowCrit: 0, move: 0 };
    state.kills = 0; state.totalRounds = 0; state.screensCleared = 0;
  }
  MAPS[index].heroes.forEach(([x, y], i) => {
    const hero = heroRoster[i];
    hero.x = x; hero.y = y; hero.alive = hero.hp > 0; hero.status = {}; hero.cd = {}; hero.primed = false;
    if (keepHeroes && hero.alive) hero.hp = Math.min(hero.maxHp, hero.hp + Math.ceil(hero.maxHp / 2));
    if (!hero.alive) { hero.alive = true; hero.hp = Math.ceil(hero.maxHp / 2); } // the tale revives its puppets
  });
  const foeHpScale = [0.85, 1, 1.25][state.difficulty];
  const foes = MAPS[index].foes.map(([kind, x, y], i) => { const f = makeUnit(FOES[kind], 'foe', x, y, i); f.maxHp = Math.round(f.maxHp * foeHpScale); f.hp = f.maxHp; return f; });
  state.units = [...heroRoster, ...foes];
  state.log = [MAPS[index].intro];
  startRound();
}

function startRound() {
  state.order = state.units.filter(u => u.alive).sort((a, b) => b.spd - a.spd || (a.side === 'hero' ? -1 : 1));
  state.activeIndex = state.units.indexOf(state.order[0]);
  beginActivation(state.order[0]);
}

function activeUnit() { return state.units[state.activeIndex]; }

function beginActivation(unit) {
  if (!unit || state.phase !== 'battle') return;
  clearSelection();
  state.ui.inspect = unit;
  unit.ap = 2; unit.movedThisTurn = false;
  for (const id of Object.keys(unit.cd)) unit.cd[id] = Math.max(0, unit.cd[id] - 1);
  // Damage-over-time ticks at the start of the victim's own activation.
  for (const [status, label] of [['bleed', 'Bleed'], ['burn', 'Burn']]) {
    if (unit.status[status]) {
      unit.hp -= 2; unit.flash = 1; fx.float(unit, label + ' -2', '#ff8a75');
      fx.log(`${unit.short} suffers ${label.toLowerCase()} for 2.`);
      unit.status[status]--;
      if (unit.hp <= 0) { killUnit(state, unit, fx); afterAction(); return; }
    }
  }
  if (unit.status.stun) {
    unit.status.stun = 0; fx.float(unit, 'STUNNED — turn lost', '#ffd166');
    fx.log(`${unit.short} is stunned and loses the activation.`);
    unit.ap = 0; setTimeout(endActivation, 650); return;
  }
  playSound('turn');
  if (unit.side === 'foe') setTimeout(() => runEnemy(unit), 620);
  else selectMode('move');
}

function endActivation() {
  if (state.phase !== 'battle' || checkEnd()) return;
  const idx = state.order.indexOf(activeUnit());
  const next = state.order.slice(idx + 1).find(u => u.alive);
  if (!next) {
    state.round++; state.totalRounds++;
    for (const u of state.units) if (u.status.pin) u.status.pin--;
    fx.log('— Round ' + state.round + ' —');
    startRound(); return;
  }
  state.activeIndex = state.units.indexOf(next);
  beginActivation(next);
}

function afterAction() {
  if (checkEnd()) return;
  const unit = activeUnit();
  if (!unit.alive || unit.ap <= 0) { setTimeout(endActivation, 420); return; }
  if (unit.side === 'hero') selectMode(state.ui.mode && state.ui.mode !== 'move' ? state.ui.mode : 'move');
}

function checkEnd() {
  if (state.phase !== 'battle') return true;
  const foesAlive = state.units.some(u => u.alive && u.side === 'foe');
  const heroesAlive = state.units.some(u => u.alive && u.side === 'hero');
  if (!heroesAlive) { state.phase = 'defeat'; playSound('defeat'); return true; }
  if (!foesAlive) {
    state.screensCleared = state.mapIndex + 1;
    playSound('victory');
    state.phase = state.mapIndex >= MAPS.length - 1 ? 'victory' : 'boon';
    return true;
  }
  return false;
}

function clearSelection() {
  Object.assign(state.ui, { mode: null, moveTiles: null, rangeTiles: null, aoeTiles: null, path: null, forecast: null });
}

function selectMode(mode) {
  const unit = activeUnit();
  clearSelection();
  if (!unit || unit.side !== 'hero' || unit.ap < 1) return;
  state.ui.mode = mode;
  if (mode === 'move') {
    const budget = (unit.move + state.mods.move) * (unit.status.pin ? 0.5 : 1);
    state.ui.moveTiles = reachableTiles(state, unit, Math.ceil(budget));
  } else {
    const ability = ABILITIES[mode];
    state.ui.rangeTiles = rangeTiles(state, unit, ability)
      .filter(t => ability.target !== 'shadowTile' || (!isLit(state, t.x, t.y) && !unitAt(state, t.x, t.y) && tileAt(state, t.x, t.y) !== 'F' && tileAt(state, t.x, t.y) !== 'L'));
  }
  playSound('select');
}

// Animated walk along a path; callback when the puppet settles.
function animateMove(unit, path, done) {
  if (!path || path.length < 2) { done && done(); return; }
  state.animating = true; playSound('move');
  let step = 1, t = 0;
  const from = { x: unit.x, y: unit.y };
  unit.face = Math.sign(path[path.length - 1].x - unit.x) || unit.face;
  const tick = () => {
    t += 0.24;
    const a = path[step - 1], b = path[step];
    unit.animX = (a.x + (b.x - a.x) * Math.min(1, t) - from.x) * TILE;
    unit.animY = (a.y + (b.y - a.y) * Math.min(1, t) - from.y) * TILE;
    if (t >= 1) { t = 0; step++; if (step >= path.length) {
      unit.x = path[path.length - 1].x; unit.y = path[path.length - 1].y;
      unit.animX = 0; unit.animY = 0; state.animating = false; done && done(); return;
    } }
    requestAnimationFrame(tick);
  };
  tick();
}

function spendAp(unit, abilityId) {
  unit.ap -= 1;
  if (abilityId && ABILITIES[abilityId].cooldown) {
    unit.cd[abilityId] = ABILITIES[abilityId].cooldown - (tileAt(state, unit.x, unit.y) === 'B' ? 1 : 0);
  }
}

function heroUseAbility(unit, ability, targetUnit, targetTile) {
  state.animating = true;
  unit.face = Math.sign((targetUnit?.x ?? targetTile.x) - unit.x) || unit.face;
  const finish = () => { state.animating = false; spendAp(unit, ability.id); afterAction(); };
  if (ability.target === 'foe') {
    lunge(unit, () => { resolveStrike(state, unit, targetUnit, ability, fx); setTimeout(finish, 340); });
  } else if (ability.target === 'aoe') {
    playSound('whoosh');
    const tiles = [{ x: targetTile.x, y: targetTile.y }, { x: targetTile.x + 1, y: targetTile.y }, { x: targetTile.x - 1, y: targetTile.y }, { x: targetTile.x, y: targetTile.y + 1 }, { x: targetTile.x, y: targetTile.y - 1 }];
    for (const t of tiles) {
      const victim = unitAt(state, t.x, t.y);
      const c = tileCenter(t.x, t.y);
      for (let i = 0; i < 8; i++) state.particles.push({ x: c.px, y: c.py - 30, vx: (rng() - 0.5) * 90, vy: 160 + rng() * 120, life: 0.6, color: '#ffd166', r: 2.6 });
      if (victim && victim.side !== unit.side) {
        const dmg = ability.dmg + state.mods.damage;
        victim.hp -= dmg; victim.flash = 1; fx.float(victim, 'volley -' + dmg, '#ffb59d');
        if (victim.hp <= 0) killUnit(state, victim, fx);
      }
    }
    fx.log(`${unit.short} looses a Kite Volley over the screen.`);
    fx.shake(0.25); setTimeout(finish, 480);
  } else if (ability.target === 'ally') {
    targetUnit.hp = Math.min(targetUnit.maxHp, targetUnit.hp + 4);
    targetUnit.ap += 1; fx.float(targetUnit, '+4 HP · +1 AP', '#7ed957');
    fx.burst(targetUnit, 16, '#ffd166'); playSound('bell');
    fx.log(`${unit.short} rings Tempo for ${targetUnit.short}: +4 HP, +1 AP.`);
    setTimeout(finish, 420);
  } else if (ability.target === 'shadowTile') {
    fx.burst(unit, 22, '#9fd8e8'); playSound('dissolve');
    unit.x = targetTile.x; unit.y = targetTile.y; unit.primed = true;
    fx.burst(unit, 22, '#5ee8d2'); fx.float(unit, 'FROM SHADOW — CRIT PRIMED', '#ff9db0');
    fx.log(`${unit.short} steps through shadow. Next strike always crits.`);
    setTimeout(finish, 420);
  } else if (ability.target === 'any') {
    const ox = unit.x, oy = unit.y;
    fx.burst(unit, 18, '#c9b8ff'); fx.burst(targetUnit, 18, '#c9b8ff'); playSound('pluck');
    unit.x = targetUnit.x; unit.y = targetUnit.y; targetUnit.x = ox; targetUnit.y = oy;
    fx.log(`${unit.short} swaps shadows with ${targetUnit.short}.`);
    setTimeout(finish, 420);
  }
}

function lunge(unit, done) {
  let t = 0; const dir = unit.face || 1;
  const tick = () => {
    t += 0.14;
    unit.animX = Math.sin(Math.min(1, t) * Math.PI) * 20 * dir;
    if (t >= 1) { unit.animX = 0; done(); return; }
    requestAnimationFrame(tick);
  };
  tick();
}

function runEnemy(unit) {
  if (state.phase !== 'battle' || !unit.alive || activeUnit() !== unit) return;
  const plan = planEnemyActivation(state, unit);
  const reach = reachableTiles(state, unit, unit.status.pin ? Math.ceil(unit.move / 2) : unit.move);
  const doAttack = () => {
    if (plan.type === 'attack' && plan.target.alive && unit.ap > 0) {
      unit.face = Math.sign(plan.target.x - unit.x) || unit.face;
      state.ui.forecast = { attacker: unit, defender: plan.target, ability: plan.ability };
      lunge(unit, () => {
        resolveStrike(state, unit, plan.target, plan.ability, fx);
        unit.ap -= 1;
        setTimeout(() => { state.ui.forecast = null; afterEnemy(unit); }, 520);
      });
    } else afterEnemy(unit);
  };
  if (plan.type !== 'attack' && unit.movedThisTurn) { unit.ap = 0; afterEnemy(unit); return; }
  if (plan.moveTo && (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y) && unit.ap > 0) {
    unit.ap -= 1; unit.movedThisTurn = true;
    animateMove(unit, pathTo(reach, plan.moveTo.x, plan.moveTo.y), doAttack);
  } else doAttack();
}
function afterEnemy(unit) {
  if (checkEnd()) return;
  if (unit.ap > 0 && unit.alive) setTimeout(() => runEnemy(unit), 480);
  else setTimeout(endActivation, 420);
}

function applyBoon(id) {
  if (id === 'feast') heroRoster.forEach(h => { h.maxHp += 4; h.hp = h.maxHp; });
  if (id === 'whet') state.mods.damage += 1;
  if (id === 'sandals') { state.mods.move += 1; state.mods.shadowCrit += 10; }
  if (id === 'oil') state.mods.accuracy += 10;
  playSound('bell');
  state.phase = 'battle';
  loadMap(state.mapIndex + 1, true);
}

// ---- Input -----------------------------------------------------------------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * 1280 / rect.width, y: (event.clientY - rect.top) * 800 / rect.height };
}
function tileFromPoint(p) {
  const x = Math.floor((p.x - BOARD_X) / TILE), y = Math.floor((p.y - BOARD_Y) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

function updateHover(tile) {
  state.ui.hover = tile; state.ui.path = null; state.ui.aoeTiles = null;
  const unit = activeUnit();
  if (!tile) { if (!state.animating) state.ui.forecast = null; return; }
  state.ui.cursor = tile;
  const hovered = unitAt(state, tile.x, tile.y);
  if (hovered) state.ui.inspect = hovered;
  if (!unit || unit.side !== 'hero' || state.phase !== 'battle') return;
  if (state.ui.mode === 'move' && state.ui.moveTiles?.has(key(tile.x, tile.y))) {
    state.ui.path = pathTo(state.ui.moveTiles, tile.x, tile.y);
  }
  const ability = ABILITIES[state.ui.mode];
  if (ability?.target === 'foe' && hovered && hovered.side === 'foe' &&
      validTargets(state, unit, ability).includes(hovered)) {
    state.ui.forecast = { attacker: unit, defender: hovered, ability };
  } else if (!state.animating && ability?.target !== 'foe') state.ui.forecast = null;
  else if (!state.animating && !(hovered && hovered.side === 'foe')) state.ui.forecast = null;
  if (ability?.target === 'aoe') {
    const d = manhattan(unit, tile);
    if (d >= ability.range[0] && d <= ability.range[1]) {
      state.ui.aoeTiles = [tile, { x: tile.x + 1, y: tile.y }, { x: tile.x - 1, y: tile.y }, { x: tile.x, y: tile.y + 1 }, { x: tile.x, y: tile.y - 1 }]
        .filter(t => t.x >= 0 && t.y >= 0 && t.x < COLS && t.y < ROWS);
    }
  }
}

function clickTile(tile) {
  const unit = activeUnit();
  if (!unit || unit.side !== 'hero' || state.animating || state.phase !== 'battle') return;
  const clicked = unitAt(state, tile.x, tile.y);
  if (clicked) state.ui.inspect = clicked;
  if (state.ui.mode === 'move') {
    if (state.ui.moveTiles?.has(key(tile.x, tile.y)) && !(tile.x === unit.x && tile.y === unit.y)) {
      const path = pathTo(state.ui.moveTiles, tile.x, tile.y);
      spendAp(unit); clearSelection();
      animateMove(unit, path, afterAction);
    }
    return;
  }
  const ability = ABILITIES[state.ui.mode];
  if (!ability || unit.ap < 1) return;
  if (ability.target === 'aoe') {
    const d = manhattan(unit, tile);
    if (d >= ability.range[0] && d <= ability.range[1] && hasLineOfSight(state, unit, tile)) heroUseAbility(unit, ability, null, tile);
  } else if (ability.target === 'shadowTile') {
    if (state.ui.rangeTiles?.some(t => t.x === tile.x && t.y === tile.y)) heroUseAbility(unit, ability, null, tile);
  } else if (clicked && validTargets(state, unit, ability).includes(clicked)) {
    heroUseAbility(unit, ability, clicked, tile);
  }
}

canvas.addEventListener('mousemove', e => updateHover(tileFromPoint(canvasPoint(e))));
canvas.addEventListener('click', e => {
  unlockAudio();
  const p = canvasPoint(e);
  const button = [...state.ui.buttons].reverse().find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (button) { pressButton(button.id); return; }
  const tile = tileFromPoint(p);
  if (tile) clickTile(tile);
});

function pressButton(id) {
  if (id === 'start') { state.phase = 'battle'; state.tempo = 0; loadMap(0, false); playSound('gong'); return; }
  if (id === 'difficulty') { state.difficulty = (state.difficulty + 1) % 3; playSound('pluck'); return; }
  if (id === 'restart') { heroRoster = null; state.phase = 'battle'; loadMap(0, false); return; }
  if (id === 'close-help') { state.phase = state.returnPhase || 'battle'; return; }
  if (id.startsWith('boon:')) { applyBoon(id.slice(5)); return; }
  if (id === 'wait') { const u = activeUnit(); if (u?.side === 'hero') { u.ap = 0; fx.log(u.short + ' waits in the wings.'); endActivation(); } return; }
  selectMode(id);
}

window.addEventListener('keydown', e => {
  unlockAudio();
  const k = e.key.toLowerCase();
  if (k === 'm') { state.muted = toggleMute(); return; }
  if (k === 'h') {
    if (state.phase === 'help') state.phase = state.returnPhase || 'battle';
    else { state.returnPhase = state.phase; state.phase = 'help'; }
    return;
  }
  if (state.phase === 'title' && (k === 'enter' || k === ' ')) { pressButton('start'); return; }
  if (state.phase !== 'battle') return;
  const cursor = { ...state.ui.cursor };
  if (k === 'arrowleft' || k === 'a') cursor.x = Math.max(0, cursor.x - 1);
  else if (k === 'arrowright' || k === 'd') cursor.x = Math.min(COLS - 1, cursor.x + 1);
  else if (k === 'arrowup' || k === 'w') cursor.y = Math.max(0, cursor.y - 1);
  else if (k === 'arrowdown' || k === 's') cursor.y = Math.min(ROWS - 1, cursor.y + 1);
  else if (k === 'enter') { clickTile(state.ui.cursor); return; }
  else if (k === ' ') { e.preventDefault(); pressButton('wait'); return; }
  else if (k === 'escape') { selectMode('move'); return; }
  else if (k === 'tab') {
    e.preventDefault();
    const heroes = state.units.filter(u => u.alive && u.side === 'hero');
    const i = heroes.indexOf(state.ui.inspect);
    state.ui.inspect = heroes[(i + 1) % heroes.length]; return;
  } else if (k === '1') { selectMode('move'); return; }
  else if (k === '2' || k === '3') {
    const unit = activeUnit();
    if (unit?.side === 'hero') selectMode(unit.abilities[Number(k) - 2]);
    return;
  } else return;
  updateHover(cursor);
});

// ---- Screenshot staging: real states, posed for the dossier ----------------
function stageShot(name) {
  heroRoster = null;
  if (name === 'cover') {
    loadMap(2, false); state.phase = 'battle'; state.round = 3;
    const [dancer, archer, bell, dalang] = heroRoster;
    Object.assign(dancer, { x: 5, y: 4, hp: 15, primed: true });
    Object.assign(archer, { x: 3, y: 6, hp: 16 });
    Object.assign(bell, { x: 6, y: 6, hp: 19 });
    Object.assign(dalang, { x: 4, y: 7, hp: 18 });
    const foes = state.units.filter(u => u.side === 'foe');
    Object.assign(foes[0], { x: 5, y: 3, hp: 21 });           // golem, in keris reach
    Object.assign(foes[1], { x: 8, y: 5, hp: 9 });            // witch, lit
    Object.assign(foes[2], { x: 8, y: 2, hp: 14 });           // raksa, clear of the crit
    foes[2].status.bleed = 2;
    state.order = [...state.units].sort((a, b) => b.spd - a.spd);
    state.activeIndex = state.units.indexOf(dancer); dancer.ap = 2;
    state.ui.inspect = dancer;
    selectMode('keris');
    state.ui.moveTiles = reachableTiles(state, dancer, dancer.move);
    state.ui.hover = { x: 5, y: 3 };
    state.ui.forecast = { attacker: dancer, defender: foes[0], ability: ABILITIES.keris };
    state.log = ['Sari steps through shadow — crit primed.', 'Bima rings Tempo for Layang: +4 HP, +1 AP.', 'Ash Witch burns Bima for 5.'];
    Object.assign(foes[3], { x: 11, y: 2, hp: 12 }); Object.assign(foes[4], { x: 9, y: 1, hp: 14 });
    state.tempo = 4; foes[0].flash = 0.9;
    fx.burst(foes[0], 30, '#ffd166'); fx.burst(dancer, 14, '#5ee8d2');
    { const c = tileCenter(foes[0].x, foes[0].y); state.floats.push({ x: c.px - 74, y: c.py - 78, text: 'CRIT -12!', color: '#ffd166', life: 9, big: true }); }
    state.log = ['Sari crits from shadow — TEMPO 4/5!', 'Bima rings Tempo for Layang: +4 HP, +1 AP.', 'Ash Witch burns Bima for 5.'];
  } else if (name === 'volley') {
    loadMap(1, false); state.phase = 'battle'; state.round = 2;
    const [dancer, archer, bell, dalang] = heroRoster;
    Object.assign(dancer, { x: 4, y: 5, hp: 20 });
    Object.assign(archer, { x: 5, y: 4, hp: 13 });
    Object.assign(bell, { x: 3, y: 7, hp: 24 });
    Object.assign(dalang, { x: 6, y: 6, hp: 15 });
    const foes = state.units.filter(u => u.side === 'foe');
    Object.assign(foes[0], { x: 7, y: 3, hp: 10 });
    Object.assign(foes[1], { x: 8, y: 4, hp: 12 }); foes[1].status.pin = 1;
    Object.assign(foes[2], { x: 7, y: 5, hp: 14 });
    Object.assign(foes[3], { x: 9, y: 6, hp: 18 });
    state.order = [...state.units].sort((a, b) => b.spd - a.spd);
    state.activeIndex = state.units.indexOf(archer); archer.ap = 2;
    state.ui.inspect = archer;
    selectMode('volley');
    updateHover({ x: 7, y: 4 });
    state.tempo = 3;
    for (const f of [foes[0], foes[1], foes[2]]) { f.flash = 0.85; fx.burst(f, 16, '#ffb59d'); const c = tileCenter(f.x, f.y); state.floats.push({ x: c.px + 20, y: c.py - 80, text: '-6', color: '#ffb59d', life: 9, big: true }); }
    state.log = ['Kite Volley rakes three masks at once!', 'Layang pins the Mask Thief — move halved.', 'Ki Dalang drags a thief into lamplight.'];
  } else if (name === 'boss') {
    loadMap(3, false); state.phase = 'battle'; state.round = 5;
    const [dancer, archer, bell, dalang] = heroRoster;
    Object.assign(dancer, { x: 5, y: 4, hp: 12 });
    Object.assign(archer, { x: 4, y: 6, hp: 16 });
    Object.assign(bell, { x: 6, y: 5, hp: 20 });
    Object.assign(dalang, { x: 7, y: 6, hp: 9 });
    const foes = state.units.filter(u => u.side === 'foe');
    Object.assign(foes[0], { x: 6, y: 3, hp: 17 });           // boss below half: enraged
    Object.assign(foes[1], { x: 3, y: 2, hp: 14 });
    Object.assign(foes[2], { x: 9, y: 2, hp: 8 });
    Object.assign(foes[3], { x: 4, y: 3, hp: 15 }); foes[3].status.bleed = 1;
    Object.assign(foes[4], { x: 8, y: 4, hp: 10 });
    if (foes[5]) { foes[5].alive = false; foes[5].hp = 0; }
    state.order = [...state.units].sort((a, b) => b.spd - a.spd);
    state.activeIndex = state.units.indexOf(bell); bell.ap = 2;
    state.ui.inspect = bell;
    selectMode('gong');
    state.ui.forecast = { attacker: bell, defender: foes[0], ability: ABILITIES.gong };
    state.ui.hover = { x: 6, y: 3 };
    state.log = ['The Eclipse Raksa enrages below half HP!', 'Sari bleeds the Hollow Raksa.', 'Bima readies Gong Toll — stun and shove.'];
    state.tempo = 5; foes[0].flash = 0.7;
    fx.burst(foes[0], 34, '#ff9db0'); fx.burst(bell, 18, '#ffd166');
    { const c = tileCenter(foes[0].x, foes[0].y); state.floats.push({ x: c.px, y: c.py - 84, text: 'ENRAGED!', color: '#ff9db0', life: 9, big: true }); }
  } else if (name === 'boon') {
    loadMap(1, false); state.phase = 'boon'; state.screensCleared = 2; state.ui.inspect = heroRoster[0]; state.activeIndex = state.units.indexOf(heroRoster[0]); heroRoster[0].ap = 2; state.log = ['Market of Masks cleared — every thief dissolved.'];
    state.units.filter(u => u.side === 'foe').forEach(u => { u.alive = false; });
  } else {
    loadMap(0, false); state.phase = 'title';
  }
}

// ---- Frame loop -------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const time = now / 1000;
  for (const u of state.units) u.flash = Math.max(0, u.flash - dt * 3.2);
  state.particles = state.particles.filter(p => (p.life -= dt) > 0);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; }
  state.floats = state.floats.filter(f => (f.life -= dt) > 0);
  for (const f of state.floats) f.y -= 34 * dt;
  state.shake = Math.max(0, state.shake - dt * 2.6);
  const shX = state.shake * state.shake * 14 * Math.sin(time * 61);
  const shY = state.shake * state.shake * 10 * Math.cos(time * 53);

  ctx.save(); ctx.translate(shX, shY);
  drawTheatreBackdrop(ctx, state, time);
  drawHeader(ctx, state);
  drawTurnRibbon(ctx, state, time);
  drawBoard(ctx, state, time);
  drawOverlays(ctx, state, time);
  const sortedUnits = [...state.units].sort((a, b) => a.y - b.y);
  sortedUnits.forEach(u => drawUnit(ctx, u, time, true));
  // Badges last: a front unit never hides the name plate behind it.
  sortedUnits.forEach(u => { if (u.alive && !u.noBadge) { const c = tileCenter(u.x, u.y); drawUnitBadge(ctx, u, c.px + (u.animX || 0), c.py + (u.animY || 0)); } });
  for (const p of state.particles) {
    ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.font = '700 ' + (f.big ? 34 : 19) + 'px Georgia, serif';
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.strokeStyle = 'rgba(20,12,8,0.85)'; ctx.lineWidth = 4; ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
  drawSidePanel(ctx, state, time);
  drawOverlay(ctx, state, time);
  ctx.restore();
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else { loadMap(0, false); state.phase = 'title'; }
window.__kelir = { state, pressButton, clickTile, selectMode, stageShot };
requestAnimationFrame(frame);
