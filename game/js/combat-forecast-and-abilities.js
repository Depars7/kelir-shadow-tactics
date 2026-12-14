// Combat: the forecast a player reads before committing, and ability resolution.
// Every modifier is named in forecast.reasons so a miss always explains itself.
// v2 systems: TEMPO combo (hero crits/kills build tempo; every 2 tempo = +1
// hero damage, a hero miss or foe crit breaks it) and 3 difficulties.
import { ABILITIES } from './data-roster-and-maps.js';
import { coverBonus, hasLineOfSight, inShadow, isFlanking, isLit, manhattan, tileAt, unitAt } from './grid-pathfinding-and-light.js';

export function forecastAttack(state, attacker, defender, ability) {
  const reasons = [];
  let hit = 85, crit = 5;
  if (attacker.side === 'hero') hit += state.mods.accuracy;
  const cover = coverBonus(state, attacker, defender);
  if (cover) { hit -= cover; reasons.push(['Cover -' + cover + '%', '#e8a33d']); }
  if (inShadow(state, attacker)) { hit += 15; crit += 20 + (attacker.side === 'hero' ? state.mods.shadowCrit : 0); reasons.push(['Shadow +15%, crit up', '#9fd8e8']); }
  if (isLit(state, defender.x, defender.y)) { hit += 5; reasons.push(['Target lit +5%', '#ffd98a']); }
  if (isFlanking(state, attacker, defender)) { hit += 15; reasons.push(['Flanking +15%', '#a8e063']); }
  if (tileAt(state, attacker.x, attacker.y) === 'W') { hit -= 10; reasons.push(['Wet ink -10%', '#7fb3c8']); }
  if (tileAt(state, attacker.x, attacker.y) === 'B') reasons.push(['Bronze +2 dmg', '#7fd0c0']);
  if (attacker.primed) { crit = 100; reasons.push(['Crit primed!', '#ff9db0']); }
  let dmg = ability.dmg + (attacker.side === 'hero' ? state.mods.damage : 0);
  if (attacker.side === 'hero' && ability.dmg && state.tempo >= 2) { const tb = Math.floor(state.tempo / 2); dmg += tb; reasons.push(['Tempo combo +' + tb, '#ffd166']); }
  if (attacker.side === 'foe' && ability.dmg && state.difficulty === 2) { dmg += 1; reasons.push(['Eclipse difficulty +1', '#ff9db0']); }
  if (tileAt(state, attacker.x, attacker.y) === 'B' && ability.dmg) dmg += 2;
  if (attacker.kind === 'boss' && attacker.hp <= attacker.maxHp / 2) { dmg += 2; reasons.push(['Enraged +2', '#ff9db0']); }
  hit = Math.max(25, Math.min(100, hit));
  // Counter preview: defender's basic attack if it can reach back.
  let counter = null;
  const basic = ABILITIES[defender.abilities[0]];
  const d = manhattan(attacker, defender);
  if (basic.dmg && d >= basic.range[0] && d <= basic.range[1] && hasLineOfSight(state, defender, attacker)) {
    counter = { name: basic.name, dmg: Math.ceil(basic.dmg / 2) };
  }
  return { hit, crit, dmg, critDmg: Math.ceil(dmg * 1.6), reasons, counter, cover };
}

export function validTargets(state, unit, ability) {
  const out = [];
  for (const u of state.units) {
    if (!u.alive || u === unit && ability.target !== 'ally') continue;
    const d = manhattan(unit, u);
    if (d < ability.range[0] || d > ability.range[1]) continue;
    if (!hasLineOfSight(state, unit, u)) continue;
    if (ability.target === 'foe' && u.side !== unit.side) out.push(u);
    if (ability.target === 'ally' && u.side === unit.side) out.push(u);
    if (ability.target === 'any' && u !== unit) out.push(u);
  }
  return out;
}

// Resolve one damaging strike. fx hooks let the renderer show numbers/particles.
export function resolveStrike(state, attacker, defender, ability, fx) {
  const f = forecastAttack(state, attacker, defender, ability);
  const roll = state.rng() * 100;
  attacker.primed = false;
  if (roll > f.hit) {
    if (attacker.side === 'hero' && state.tempo > 0) { state.tempo = 0; fx.log('Tempo broken — the gamelan stumbles.'); }
    const why = f.cover >= 20 ? 'COVER!' : inShadow(state, defender) ? 'IN SHADOW!' : 'MISSED!';
    fx.float(defender, why, '#cfd8dc'); fx.log(`${attacker.short} ${ability.name} — ${why.toLowerCase()} (${Math.round(roll)} vs ${f.hit}%)`);
    fx.sound('whoosh'); return { hit: false, dmg: 0 };
  }
  const crit = state.rng() * 100 < f.crit;
  if (attacker.side === 'hero' && crit) { state.tempo = Math.min(5, state.tempo + 1); fx.float(attacker, 'TEMPO ' + state.tempo + '/5', '#ffd166'); }
  if (attacker.side === 'foe' && crit) state.tempo = 0;
  const dmg = crit ? f.critDmg : f.dmg;
  defender.hp -= dmg; defender.flash = 1;
  fx.float(defender, (crit ? 'CRIT ' : '') + '-' + dmg, crit ? '#ffd166' : '#ff8a75');
  fx.burst(defender, crit ? 26 : 14, crit ? '#ffd166' : '#e2483d');
  fx.shake(crit ? 0.55 : 0.3); fx.sound(crit ? 'gong' : 'hit');
  fx.log(`${attacker.short} ${ability.name} hits ${defender.short} for ${dmg}${crit ? ' (crit)' : ''}.`);
  applySideEffects(state, attacker, defender, ability, fx);
  if (defender.hp <= 0 && defender.alive) killUnit(state, defender, fx);
  else if (f.counter && defender.alive && ability.target === 'foe') {
    attacker.hp -= f.counter.dmg; attacker.flash = 1;
    fx.float(attacker, 'counter -' + f.counter.dmg, '#ffb59d');
    fx.log(`${defender.short} counters with ${f.counter.name} for ${f.counter.dmg}.`);
    if (attacker.hp <= 0 && attacker.alive) killUnit(state, attacker, fx);
  }
  return { hit: true, dmg, crit };
}

function applySideEffects(state, attacker, defender, ability, fx) {
  if (!defender.alive) return;
  if (ability.id === 'keris') { defender.status.bleed = 2; fx.float(defender, 'BLEED', '#ff6b81'); }
  if (ability.id === 'ember') { defender.status.burn = 2; fx.float(defender, 'BURN', '#ffab5e'); }
  if (ability.id === 'pinshot') { defender.status.pin = 1; fx.float(defender, 'PINNED', '#9fd8e8'); }
  if (ability.id === 'dagger') { defender.ap = Math.max(0, defender.ap - 1); fx.float(defender, '-1 AP', '#d8d3c3'); }
  if (ability.id === 'gong') {
    if (state.rng() < 0.45) { defender.status.stun = 1; fx.float(defender, 'STUNNED', '#ffd166'); }
    pushUnit(state, attacker, defender, fx);
  }
  if (ability.id === 'strings') pullUnit(state, attacker, defender, fx);
  if (ability.id === 'slam' || (ability.id === 'eclipse' && attacker.hp <= attacker.maxHp / 2)) {
    for (const u of state.units) {
      if (u.alive && u !== defender && u.side === defender.side && manhattan(u, defender) === 1) {
        u.hp -= 2; u.flash = 1; fx.float(u, 'splash -2', '#ffb59d');
        if (u.hp <= 0) killUnit(state, u, fx);
      }
    }
  }
}

function pushUnit(state, from, unit, fx) {
  const dx = Math.sign(unit.x - from.x), dy = Math.sign(unit.y - from.y);
  const nx = unit.x + (Math.abs(unit.x - from.x) >= Math.abs(unit.y - from.y) ? dx : 0);
  const ny = unit.y + (Math.abs(unit.x - from.x) >= Math.abs(unit.y - from.y) ? 0 : dy);
  if (tileAt(state, nx, ny) !== 'F' && tileAt(state, nx, ny) !== 'L' && !unitAt(state, nx, ny)) {
    unit.x = nx; unit.y = ny; fx.float(unit, 'SHOVED', '#e8a33d');
  }
}
function pullUnit(state, to, unit, fx) {
  const dx = Math.sign(to.x - unit.x), dy = Math.sign(to.y - unit.y);
  const nx = unit.x + (Math.abs(to.x - unit.x) >= Math.abs(to.y - unit.y) ? dx : 0);
  const ny = unit.y + (Math.abs(to.x - unit.x) >= Math.abs(to.y - unit.y) ? 0 : dy);
  if (!unitAt(state, nx, ny) && tileAt(state, nx, ny) !== 'F' && tileAt(state, nx, ny) !== 'L') {
    unit.x = nx; unit.y = ny; fx.float(unit, 'DRAGGED INTO LIGHT', '#c9b8ff');
  }
}

export function killUnit(state, unit, fx) {
  unit.alive = false; unit.hp = 0;
  if (unit.side === 'foe') state.tempo = Math.min(5, (state.tempo || 0) + 1);
  fx.burst(unit, 34, unit.side === 'hero' ? '#2e9e8f' : '#e2483d');
  fx.float(unit, unit.side === 'hero' ? 'FALLEN' : 'DISSOLVED', '#ffffff');
  fx.sound(unit.side === 'hero' ? 'fall' : 'dissolve');
  fx.log(`${unit.name} ${unit.side === 'hero' ? 'falls — the puppet slumps.' : 'dissolves off the screen.'}`);
  state.kills += unit.side === 'foe' ? 1 : 0;
}
