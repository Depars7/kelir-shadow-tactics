// Enemy AI: utility scoring over every reachable tile × ability × target.
// It values expected damage, kills, cover and shadow, and fears hero reach.
import { ABILITIES } from './data-roster-and-maps.js';
import { forecastAttack } from './combat-forecast-and-abilities.js';
import { coverBonus, hasLineOfSight, inShadow, isLit, manhattan, reachableTiles, tileAt } from './grid-pathfinding-and-light.js';

export function planEnemyActivation(state, unit) {
  const heroes = state.units.filter(u => u.alive && u.side === 'hero');
  if (!heroes.length) return { type: 'wait' };
  const moveBudget = unit.status.pin ? Math.ceil(unit.move / 2) : unit.move;
  const reach = reachableTiles(state, unit, moveBudget);
  let best = null;

  for (const node of reach.values()) {
    const ghost = { ...unit, x: node.x, y: node.y };
    for (const abilityId of unit.abilities) {
      const ability = ABILITIES[abilityId];
      if (!ability.dmg || (unit.cd[abilityId] || 0) > 0) continue;
      for (const hero of heroes) {
        const d = manhattan(ghost, hero);
        if (d < ability.range[0] || d > ability.range[1]) continue;
        if (!hasLineOfSight(state, ghost, hero)) continue;
        const f = forecastAttack(state, ghost, hero, ability);
        let score = (f.hit / 100) * f.dmg * 10;
        if (f.dmg >= hero.hp) score += 90;                    // finish the puppet
        score += (1 - hero.hp / hero.maxHp) * 18;             // focus the wounded
        if (hero.kind === 'bell') score += 8;                 // silence the tempo
        score -= node.cost * 1.2;                             // prefer cheap moves
        if (inShadow(state, ghost)) score += 7;               // lurk
        if (coverBonus(state, hero, ghost)) score += 6;       // hug the folds
        if (tileAt(state, node.x, node.y) === 'G') score += 4;
        if (ability.range[1] > 1 && d === 1) score -= 10;     // ranged foes keep distance
        if (!best || score > best.score) best = { score, moveTo: node, ability, target: hero };
      }
    }
  }
  if (best) return { type: 'attack', ...best };

  // No shot: advance toward the nearest hero, ending in shadow/cover if possible.
  let bestTile = null;
  for (const node of reach.values()) {
    const nearest = Math.min(...heroes.map(h => Math.abs(h.x - node.x) + Math.abs(h.y - node.y)));
    let score = -nearest * 10 - node.cost;
    const ghost = { x: node.x, y: node.y };
    if (!isLit(state, node.x, node.y)) score += 5;
    if (tileAt(state, node.x, node.y) === 'G') score += 4;
    if (heroes.some(h => coverBonus(state, h, ghost) > 0)) score += 4;
    if (!bestTile || score > bestTile.score) bestTile = { score, moveTo: node };
  }
  if (bestTile && (bestTile.moveTo.x !== unit.x || bestTile.moveTo.y !== unit.y)) {
    return { type: 'advance', moveTo: bestTile.moveTo };
  }
  return { type: 'wait' };
}
