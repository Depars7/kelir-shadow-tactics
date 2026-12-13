// Grid maths: terrain lookup, Dijkstra movement ranges, line of sight,
// lamp-light / shadow computation and cover & flanking checks.
import { COLS, ROWS, TERRAIN } from './data-roster-and-maps.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function tileAt(state, x, y) {
  if (!inBounds(x, y)) return 'F';
  return state.rows[y][x];
}
export function terrainAt(state, x, y) { return TERRAIN[tileAt(state, x, y)]; }
export function unitAt(state, x, y) {
  return state.units.find(u => u.alive && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs; returns Map key -> {x,y,cost,prev} for a move budget.
export function reachableTiles(state, unit, budget) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(state, x, y);
      if (t.cost > 90) continue;
      const occ = unitAt(state, x, y);
      if (occ && occ !== unit) continue; // bodies block the screen
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const k = key(x, y), old = best.get(k);
      if (!old || cost < old.cost) {
        const node = { x, y, cost, prev: cur };
        best.set(k, node); queue.push(node);
      }
    }
  }
  return best;
}

export function pathTo(reach, x, y) {
  let node = reach.get(key(x, y));
  if (!node) return null;
  const path = [];
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.prev; }
  return path;
}

// Bresenham sight line; screen-folds block, lamps and groves do not.
export function hasLineOfSight(state, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - x), dy = Math.abs(b.y - y);
  const sx = x < b.x ? 1 : -1, sy = y < b.y ? 1 : -1;
  let err = dx - dy, guard = 0;
  while (!(x === b.x && y === b.y) && guard++ < 40) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === b.x && y === b.y) break;
    if (tileAt(state, x, y) === 'F') return false;
  }
  return true;
}

// A tile is lit if any lamp is within Manhattan 3 with a clear sight line.
export function isLit(state, x, y) {
  for (let ly = 0; ly < ROWS; ly++) for (let lx = 0; lx < COLS; lx++) {
    if (state.rows[ly][lx] !== 'L') continue;
    if (Math.abs(lx - x) + Math.abs(ly - y) <= 3 &&
        hasLineOfSight(state, { x: lx, y: ly }, { x, y })) return true;
  }
  return false;
}
export const inShadow = (state, unit) => !isLit(state, unit.x, unit.y);

// Cover: grove tile, or a screen-fold on the attacker's side of the defender.
export function coverBonus(state, attacker, defender) {
  let cover = terrainAt(state, defender.x, defender.y).cover || 0;
  const dx = Math.sign(attacker.x - defender.x), dy = Math.sign(attacker.y - defender.y);
  if (dx && tileAt(state, defender.x + dx, defender.y) === 'F') cover = Math.max(cover, 20);
  if (dy && tileAt(state, defender.x, defender.y + dy) === 'F') cover = Math.max(cover, 20);
  return cover;
}

// Flanking: another ally of the attacker stands beside the defender.
export function isFlanking(state, attacker, defender) {
  return state.units.some(u => u.alive && u !== attacker && u.side === attacker.side &&
    manhattan(u, defender) === 1);
}

// Every tile an ability could touch from where the unit stands (range ring).
export function rangeTiles(state, unit, ability) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= ability.range[0] && d <= ability.range[1]) tiles.push({ x, y });
  }
  return tiles;
}
