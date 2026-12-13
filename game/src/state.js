// Run state and the branching spire map. DOM-free so it can be unit-tested
// in Node; render.js and main.js drive it from the browser.

import { Rng } from './rng.js';
import { CARD_DEFS, STARTER_DECK, RELIC_DEFS, POTION_DEFS } from './data.js';

export const MAP_ROWS = 15; // rows 0..14, then the boss at row 15
export const MAP_COLS = 7;

let uidCounter = 1;
export function makeCard(id, upgraded = false) {
  return { uid: uidCounter++, id, upgraded };
}

export function cardDef(card) {
  return CARD_DEFS[card.id];
}

export function newRun(seed) {
  const rng = new Rng(seed);
  const run = {
    seed: String(seed),
    rng,
    hp: 72,
    maxHp: 72,
    gold: 99,
    deck: STARTER_DECK.map((id) => makeCard(id)),
    relics: ['burningBlood'],
    potions: [null, null, null],
    map: generateMap(rng),
    pos: null, // {row, col} of current node, null before entering row 0
    visited: new Set(),
    floor: 0,
    kills: 0,
    cardsPlayed: 0,
    elitesSlain: 0,
    startedAt: Date.now(),
    over: false,
    won: false,
  };
  return run;
}

// Build a Slay-the-Spire-style DAG: several paths climb from row 0 to the
// boss, merging and splitting. Node types follow placement rules.
export function generateMap(rng) {
  const rows = [];
  for (let r = 0; r < MAP_ROWS; r++) {
    const row = [];
    for (let c = 0; c < MAP_COLS; c++) {
      row.push({ row: r, col: c, type: null, next: [], x: 0, y: 0 });
    }
    rows.push(row);
  }
  const boss = { row: MAP_ROWS, col: 3, type: 'boss', next: [], x: 0, y: 0 };

  // Carve 6 climbing paths; nodes they touch become real.
  const active = new Set();
  for (let p = 0; p < 6; p++) {
    let col = rng.int(0, MAP_COLS - 1);
    for (let r = 0; r < MAP_ROWS; r++) {
      const node = rows[r][col];
      active.add(node);
      const step = rng.weighted([[-1, 2], [0, 3], [1, 2]]);
      const nextCol = Math.max(0, Math.min(MAP_COLS - 1, col + step));
      if (r + 1 < MAP_ROWS) {
        const target = rows[r + 1][nextCol];
        if (!node.next.includes(target)) node.next.push(target);
      } else if (!node.next.includes(boss)) {
        node.next.push(boss);
      }
      col = nextCol;
    }
  }
  // A few extra cross-links so paths braid instead of running parallel.
  for (let r = 0; r < MAP_ROWS - 1; r++) {
    for (const node of rows[r]) {
      if (!active.has(node)) continue;
      for (const dc of [-1, 1]) {
        const t = rows[r + 1][node.col + dc];
        if (t && active.has(t) && !node.next.includes(t) && rng.chance(0.22)) {
          node.next.push(t);
        }
      }
    }
  }

  // Assign types with placement rules.
  for (let r = 0; r < MAP_ROWS; r++) {
    for (const node of rows[r]) {
      if (!active.has(node)) continue;
      if (r === 0) node.type = 'battle';
      else if (r === MAP_ROWS - 1) node.type = 'rest';
      else if (r === 8) node.type = rng.chance(0.5) ? 'treasure' : 'battle';
      else {
        node.type = rng.weighted([
          ['battle', 46], ['event', 20], ['elite', r >= 4 ? 13 : 0],
          ['rest', r >= 5 ? 11 : 0], ['shop', r >= 3 ? 9 : 0],
        ]);
      }
    }
  }
  // Guarantee a shop and a couple of elites exist somewhere reachable.
  ensureType(rows, active, rng, 'shop', 3, MAP_ROWS - 2);
  ensureType(rows, active, rng, 'elite', 5, MAP_ROWS - 2);
  ensureType(rows, active, rng, 'elite', 5, MAP_ROWS - 2);

  // Layout coordinates in a 1280x720 space (map panel occupies most of it).
  const x0 = 190, x1 = 1090, yTop = 172, yBot = 634;
  for (let r = 0; r < MAP_ROWS; r++) {
    for (const node of rows[r]) {
      node.x = x0 + (node.col / (MAP_COLS - 1)) * (x1 - x0) + rng.int(-14, 14);
      node.y = yBot - (r / MAP_ROWS) * (yBot - yTop);
    }
  }
  boss.x = 640;
  boss.y = yTop - 46;

  const nodes = [];
  for (const row of rows) for (const n of row) if (active.has(n)) nodes.push(n);
  nodes.push(boss);
  return { rows, boss, nodes };
}

function ensureType(rows, active, rng, type, minRow, maxRow) {
  const candidates = [];
  for (let r = minRow; r <= maxRow; r++) {
    for (const n of rows[r]) {
      if (active.has(n) && (n.type === 'battle' || n.type === 'event')) candidates.push(n);
    }
  }
  const already = [];
  for (const row of rows) for (const n of row) if (active.has(n) && n.type === type) already.push(n);
  if (already.length >= 2 || candidates.length === 0) return;
  rng.pick(candidates).type = type;
}

// Nodes the player may travel to next.
export function reachableNodes(run) {
  if (!run.pos) return run.map.nodes.filter((n) => n.row === 0);
  const cur = run.map.nodes.find((n) => n.row === run.pos.row && n.col === run.pos.col)
    || (run.pos.row === MAP_ROWS ? run.map.boss : null);
  return cur ? cur.next : [];
}

export function hasRelic(run, id) {
  return run.relics.includes(id);
}

export function maxEnergy(run) {
  let e = 3;
  if (hasRelic(run, 'sozu') || hasRelic(run, 'cursedKey') || hasRelic(run, 'coffeeDripper')) e += 1;
  return e;
}

export function heal(run, n) {
  run.hp = Math.min(run.maxHp, run.hp + n);
}

export function gainRelic(run, id) {
  if (run.relics.includes(id)) return false;
  run.relics.push(id);
  if (id === 'strawberry') { run.maxHp += 7; heal(run, 7); }
  return true;
}

export function randomRelic(run, rarities) {
  const pool = Object.keys(RELIC_DEFS).filter(
    (id) => !run.relics.includes(id) && rarities.includes(RELIC_DEFS[id].rarity),
  );
  if (pool.length === 0) return null;
  return run.rng.pick(pool);
}

export function gainPotion(run, id) {
  if (hasRelic(run, 'sozu')) return false;
  const slot = run.potions.indexOf(null);
  if (slot === -1) return false;
  run.potions[slot] = id;
  return true;
}

export function randomPotion(run) {
  return run.rng.pick(Object.keys(POTION_DEFS));
}

// Card reward pool by rarity weights; elites/boss skew rarer.
export function rollCardRewards(run, count, quality = 0) {
  const byRarity = { common: [], uncommon: [], rare: [] };
  for (const [id, def] of Object.entries(CARD_DEFS)) {
    if (byRarity[def.rarity]) byRarity[def.rarity].push(id);
  }
  const out = [];
  const used = new Set();
  for (let i = 0; i < count; i++) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const rarity = run.rng.weighted([
        ['common', Math.max(10, 62 - quality * 18)],
        ['uncommon', 30 + quality * 8],
        ['rare', 8 + quality * 10],
      ]);
      const id = run.rng.pick(byRarity[rarity]);
      if (!used.has(id)) { used.add(id); out.push(makeCard(id)); break; }
    }
  }
  return out;
}

export function encounterFor(run, nodeType) {
  const row = run.pos ? run.pos.row : 0;
  if (nodeType === 'boss') return ['heart'];
  if (nodeType === 'elite') return run.rng.pick([['gremlinBoss'], ['lagavulin'], ['nob']]);
  const band = row < 5 ? 'early' : row < 10 ? 'mid' : 'late';
  const pools = {
    early: [['slime'], ['cultist'], ['jawWorm'], ['looter'], ['slime', 'slime'], ['hexer']],
    mid: [['brute'], ['spiker', 'slime'], ['acolyte', 'cultist'], ['sentinel'], ['jawWorm', 'hexer'], ['looter', 'looter']],
    late: [['brute', 'acolyte'], ['sentinel', 'spiker'], ['brute', 'brute'], ['acolyte', 'acolyte', 'slime'], ['sentinel', 'hexer']],
  };
  return run.rng.pick(pools[band]);
}
