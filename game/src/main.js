// Ember Deck — entry point and game flow.
// Screens: title -> map -> (combat | rest | shop | event | treasure) -> reward -> map ... -> end
// Screenshot scenes for the make.fun dossier: ?shot=start|play|map|end&seed=1

import { CARD_DEFS, RELIC_DEFS, POTION_DEFS, EVENTS } from './data.js';
import {
  newRun, reachableNodes, rollCardRewards, encounterFor, makeCard,
  gainRelic, randomRelic, gainPotion, randomPotion, heal, maxEnergy, MAP_ROWS,
} from './state.js';
import { startCombat, playCard, endTurn, usePotion, combatRewards, canPlay } from './combat.js';
import * as R from './render.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const shotSeed = params.get('seed') || '1';

const G = {
  screen: 'title',
  run: null,
  combat: null,
  reward: null,
  shop: null,
  event: null,
  eventResult: null,
  deckOverlay: null,
  deckScroll: 0,
  hover: null,
  mouse: { x: 0, y: 0 },
  selectedCard: null,
  armedPotion: null,
  busy: false,
  floaters: [],
  particles: [],
  playerFlash: 0,
  tooltip: null,
  muted: false,
  showHowTo: false,
  seedInput: null,
  maxEnergy: 3,
  pendingAfterCombat: null,
  animQueue: [],
  animTimer: 0,
};

// ------------------------------------------------------------ run flow
function startRun(seed) {
  G.run = newRun(seed);
  G.combat = null;
  G.selectedCard = null;
  G.armedPotion = null;
  G.deckOverlay = null;
  G.screen = 'map';
}

function enterNode(node) {
  const run = G.run;
  run.pos = { row: node.row, col: node.col };
  run.visited.add(`${node.row},${node.col}`);
  run.floor = node.row + 1;
  sfx.click();
  switch (node.type) {
    case 'battle': case 'elite': case 'boss':
      beginCombat(node.type);
      break;
    case 'rest':
      G.screen = 'rest';
      break;
    case 'shop':
      G.shop = makeShop();
      G.screen = 'shop';
      break;
    case 'event':
      G.event = run.rng.pick(EVENTS);
      G.eventResult = null;
      G.screen = 'event';
      break;
    case 'treasure': {
      const relicId = randomRelic(run, ['common', 'uncommon', 'rare']);
      const gold = run.rng.int(30, 55);
      run.gold += gold;
      let relicName = null;
      if (relicId) { gainRelic(run, relicId); relicName = RELIC_DEFS[relicId].name; }
      G.reward = { title: 'Treasure!', subtitle: 'A chest of ember-gold, long forgotten.', gold, relicName, cards: null };
      G.screen = 'reward';
      sfx.coin();
      break;
    }
    default:
      G.screen = 'map';
  }
}

function beginCombat(kind) {
  const run = G.run;
  G.combat = startCombat(run, encounterFor(run, kind), kind);
  G.maxEnergy = maxEnergy(run);
  G.selectedCard = null;
  G.armedPotion = null;
  G.screen = 'combat';
  drainEvents(true);
}

function afterCombat() {
  const run = G.run;
  const combat = G.combat;
  if (!combat.won) {
    run.over = true;
    run.won = false;
    G.screen = 'end';
    sfx.defeat();
    return;
  }
  if (combat.kind === 'elite') run.elitesSlain++;
  const rewards = combatRewards(run, combat.kind);
  let potionName = null;
  let potionStored = false;
  if (rewards.potion) {
    potionName = POTION_DEFS[rewards.potion].name;
    potionStored = gainPotion(run, rewards.potion);
  }
  let relicName = null;
  if (combat.kind === 'elite') {
    const relicId = randomRelic(run, ['common', 'uncommon', 'rare']);
    if (relicId) { gainRelic(run, relicId); relicName = RELIC_DEFS[relicId].name; }
  }
  if (combat.kind === 'boss') {
    run.over = true;
    run.won = true;
    G.screen = 'end';
    sfx.victory();
    return;
  }
  const quality = combat.kind === 'elite' ? 1 : 0;
  G.reward = {
    title: combat.kind === 'elite' ? 'Elite Slain!' : 'Victory!',
    subtitle: 'The ashes settle. Spoils await.',
    gold: rewards.gold,
    healed: rewards.healed,
    potionName,
    potionStored,
    relicName,
    cards: rollCardRewards(run, 3, quality),
  };
  G.combat = null;
  G.screen = 'reward';
  sfx.victory();
}

function makeShop() {
  const run = G.run;
  const priceFor = (card) => {
    const base = { common: 50, uncommon: 75, rare: 150 }[CARD_DEFS[card.id].rarity] || 50;
    return Math.round(base * run.rng.int(90, 110) / 100);
  };
  const cards = rollCardRewards(run, 5, 0.4).map((card) => ({ card, price: priceFor(card), sold: false }));
  const potions = [0, 1].map(() => ({ id: randomPotion(run), price: run.rng.int(45, 60), sold: false }));
  const relicId = randomRelic(run, ['common', 'uncommon', 'rare']);
  return {
    cards,
    potions,
    relic: relicId ? { id: relicId, price: run.rng.int(140, 190), sold: false } : null,
    removePrice: 75,
    removed: false,
  };
}

// ------------------------------------------------------------ events -> juice
function floater(x, y, label, color = '#fff', size = 26) {
  G.floaters.push({ x, y, label, color, size, age: 0, life: 1100 });
}

function burst(x, y, color, n = 16, speed = 0.22) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.4 + Math.random()) * speed;
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.08,
      r: 2 + Math.random() * 3.4, color, age: 0, life: 480 + Math.random() * 420,
    });
  }
}

function enemyCenter(e) {
  const rects = R.enemyRects(G.combat);
  const r = rects.get(e);
  return r ? { x: r.cx, y: 380 } : { x: 900, y: 380 };
}

// Convert combat events into floaters/particles/sound. When instant is true
// (screenshot scenes, turn start) everything fires at once; otherwise enemy
// actions are staggered through the animation queue.
function drainEvents(instant = false) {
  const combat = G.combat;
  if (!combat) return;
  const events = combat.events.splice(0);
  for (const ev of events) {
    if (!instant && (ev.t === 'enemyAct' || ev.t === 'hitPlayer')) {
      G.animQueue.push(ev);
    } else {
      applyEventFx(ev);
    }
  }
  if (G.animQueue.length > 0) {
    G.busy = true;
    G.animTimer = 0;
  }
}

function applyEventFx(ev) {
  const P = R.PLAYER_RECT;
  switch (ev.t) {
    case 'draw': sfx.draw(); break;
    case 'shuffle': sfx.shuffle(); floater(90, 560, 'Shuffled!', '#cfc6e8', 18); break;
    case 'playCard': sfx.playCard(); break;
    case 'hitEnemy': {
      const c = enemyCenter(ev.enemy);
      if (ev.amount > 0) {
        floater(c.x + (Math.random() - 0.5) * 40, c.y - 60, `-${ev.amount}`,
          ev.source === 'poison' ? '#9be15d' : '#ffd9a8', ev.amount >= 14 ? 38 : 27);
        burst(c.x, c.y, ev.source === 'poison' ? '#9be15d' : '#ff9a5c', ev.amount >= 14 ? 26 : 15);
        if (ev.amount >= 14) sfx.bigHit(); else sfx.hit();
      } else if (ev.blocked > 0) {
        floater(c.x, c.y - 60, 'Blocked', '#7ec3f0', 20);
        sfx.block();
      }
      break;
    }
    case 'enemyDeath': {
      const c = enemyCenter(ev.enemy);
      burst(c.x, c.y, '#ffb35c', 42, 0.34);
      burst(c.x, c.y, '#e8e2d6', 20, 0.2);
      floater(c.x, c.y - 90, 'Slain!', '#f6d98a', 30);
      sfx.death();
      break;
    }
    case 'hitPlayer': {
      G.playerFlash = 1;
      if (ev.amount > 0) {
        floater(P.cx, P.cy - 110, `-${ev.amount}`, ev.poison ? '#9be15d' : '#ff8a8a', 30);
        burst(P.cx, P.cy, '#ff6b6b', 14);
        sfx.hurt();
      } else if (ev.blocked > 0) {
        floater(P.cx, P.cy - 110, 'Blocked', '#7ec3f0', 20);
        sfx.block();
      }
      break;
    }
    case 'block': floater(P.cx, P.cy - 110, `+${ev.amount} Block`, '#7ec3f0', 22); sfx.block(); break;
    case 'heal': floater(P.cx, P.cy - 110, `+${ev.amount} HP`, '#7ee08a', 24); sfx.heal(); break;
    case 'buff': floater(P.cx, P.cy - 110, ev.label, '#ffb35c', 21); sfx.buff(); break;
    case 'status': {
      const c = enemyCenter(ev.enemy);
      floater(c.x, c.y - 96, ev.label, '#c39bf0', 20);
      sfx.debuff();
      break;
    }
    case 'enemyBlock': {
      const c = enemyCenter(ev.enemy);
      floater(c.x, c.y - 96, `+${ev.amount} Block`, '#7ec3f0', 20);
      sfx.block();
      break;
    }
    case 'debuffPlayer': floater(P.cx, P.cy - 110, 'Debuffed!', '#c39bf0', 22); sfx.debuff(); break;
    case 'potion': sfx.potion(); break;
    case 'energy': floater(92, 440, `+${ev.amount} Energy`, '#f6d98a', 20); break;
    case 'turnStart': if (ev.turn > 1) sfx.turn(); break;
    case 'enemyAct': break; // visual handled by hit events that follow
    default: break;
  }
}

function updateAnimQueue(dt) {
  if (G.animQueue.length === 0) {
    if (G.busy) {
      G.busy = false;
      if (G.combat && G.combat.over) {
        setTimeout(() => { if (G.screen === 'combat') afterCombat(); }, 650);
      }
    }
    return;
  }
  G.animTimer += dt;
  if (G.animTimer > 340) {
    G.animTimer = 0;
    applyEventFx(G.animQueue.shift());
  }
}

// ------------------------------------------------------------ actions
function tryPlayCard(card) {
  const combat = G.combat;
  if (!combat || G.busy || combat.over) return;
  if (!canPlay(combat, card)) {
    floater(92, 440, 'Not enough Energy', '#ff8a8a', 19);
    return;
  }
  const def = CARD_DEFS[card.id];
  const alive = combat.enemies.filter((e) => !e.dead);
  if (def.target === 'enemy' && alive.length > 1) {
    G.selectedCard = G.selectedCard === card ? null : card;
    sfx.click();
    return;
  }
  G.selectedCard = null;
  playCard(combat, card, alive[0] || null);
  drainEvents();
  maybeFinishCombat();
}

function tryPlayOnEnemy(enemy) {
  const combat = G.combat;
  if (!combat || G.busy) return;
  if (G.selectedCard) {
    const card = G.selectedCard;
    G.selectedCard = null;
    playCard(combat, card, enemy);
    drainEvents();
    maybeFinishCombat();
  } else if (G.armedPotion !== null) {
    const slot = G.armedPotion;
    G.armedPotion = null;
    usePotion(combat, slot, enemy);
    drainEvents();
    maybeFinishCombat();
  }
}

function maybeFinishCombat() {
  if (G.combat && G.combat.over && G.animQueue.length === 0) {
    setTimeout(() => { if (G.screen === 'combat' && G.combat && G.combat.over) afterCombat(); }, 750);
  }
}

function doEndTurn() {
  const combat = G.combat;
  if (!combat || G.busy || combat.over) return;
  G.selectedCard = null;
  G.armedPotion = null;
  endTurn(combat);
  drainEvents();
  maybeFinishCombat();
}

function openDeckOverlay(title, cards, action, onPick) {
  G.deckOverlay = { title, cards, action, onPick };
  G.deckScroll = 0;
}

function sortedDeck() {
  const order = { attack: 0, skill: 1, power: 2 };
  return G.run.deck.slice().sort((a, b) =>
    order[CARD_DEFS[a.id].type] - order[CARD_DEFS[b.id].type]
    || CARD_DEFS[a.id].cost - CARD_DEFS[b.id].cost
    || CARD_DEFS[a.id].name.localeCompare(CARD_DEFS[b.id].name));
}

function applyEventChoice(choice) {
  const run = G.run;
  let result = 'You move on.';
  switch (choice.fx) {
    case 'shrineRelic': {
      if (run.hp > 8) {
        run.hp -= 8;
        const id = randomRelic(run, ['common', 'uncommon', 'rare']);
        if (id) { gainRelic(run, id); result = `The coals flare. You gain ${RELIC_DEFS[id].name} (-8 HP).`; }
        else result = 'The shrine takes your blood and gives nothing. (-8 HP)';
      } else result = 'You are too weak to pay the price.';
      break;
    }
    case 'heal10': heal(run, 10); result = 'Warmth spreads through you. (+10 HP)'; break;
    case 'heal14': heal(run, 14); result = 'You rest among the ashes. (+14 HP)'; break;
    case 'buyRare': {
      if (run.gold >= 50) {
        run.gold -= 50;
        const [card] = rollCardRewards(run, 1, 3);
        run.deck.push(card);
        result = `The ghost hands you ${CARD_DEFS[card.id].name}. (-50 Gold)`;
      } else result = 'You cannot afford it.';
      break;
    }
    case 'buyPotion': {
      if (run.gold >= 30) {
        const id = randomPotion(run);
        if (gainPotion(run, id)) { run.gold -= 30; result = `You gain a ${POTION_DEFS[id].name}. (-30 Gold)`; }
        else result = 'Your potion belt is full.';
      } else result = 'You cannot afford it.';
      break;
    }
    case 'upgradeRandom': {
      const candidates = run.deck.filter((c) => !c.upgraded);
      if (candidates.length) {
        const card = run.rng.pick(candidates);
        card.upgraded = true;
        result = `The forge reforges your ${CARD_DEFS[card.id].name} into ${CARD_DEFS[card.id].name}+.`;
      } else result = 'Every card is already reforged.';
      break;
    }
    case 'gold75': run.gold += 75; result = 'You pry 75 Gold from the slag.'; break;
    case 'maxHp6': run.maxHp += 6; heal(run, 6); result = 'The water is cold and clean. (+6 Max HP)'; break;
    case 'removeRandom': {
      if (run.deck.length > 5) {
        const idx = run.rng.int(0, run.deck.length - 1);
        const [gone] = run.deck.splice(idx, 1);
        run.gold += 40;
        result = `The ichor dissolves your ${CARD_DEFS[gone.id].name}. (+40 Gold)`;
      } else result = 'Your deck is too thin to spare a card.';
      break;
    }
    case 'gainUncommon': {
      const [card] = rollCardRewards(run, 1, 1);
      run.deck.push(card);
      result = `You learn ${CARD_DEFS[card.id].name}.`;
      break;
    }
    default: break;
  }
  G.eventResult = result;
  sfx.coin();
}

// ------------------------------------------------------------ input / hit testing
function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function hitTest(x, y) {
  // Top bar first (present on most screens).
  if (G.screen !== 'title' && G.screen !== 'end') {
    if (inRect(x, y, R.DECK_BTN)) return { kind: 'deckBtn' };
    if (inRect(x, y, R.MUTE_BTN)) return { kind: 'muteBtn' };
    let rx = 560;
    for (const id of G.run.relics) {
      if (inRect(x, y, { x: rx, y: 9, w: 34, h: 34 })) return { kind: 'relic', id };
      rx += 40;
    }
    let px = 1020;
    for (let i = 0; i < 3; i++) {
      if (inRect(x, y, { x: px, y: 8, w: 36, h: 36 })) return { kind: 'potion', slot: i };
      px += 42;
    }
  }

  if (G.deckOverlay) {
    const rects = R.deckGridRects(G.deckOverlay.cards.length, G.deckScroll);
    for (let i = rects.length - 1; i >= 0; i--) {
      if (inRect(x, y, rects[i])) return { kind: 'deckCard', index: i };
    }
    return { kind: 'overlayBg' };
  }

  switch (G.screen) {
    case 'title': {
      if (G.showHowTo) return { kind: 'howToClose' };
      if (inRect(x, y, R.TITLE_BTNS.newRun)) return { kind: 'newRun' };
      if (inRect(x, y, R.TITLE_BTNS.seedRun)) return { kind: 'seedRun' };
      if (inRect(x, y, R.TITLE_BTNS.howTo)) return { kind: 'howTo' };
      return null;
    }
    case 'map': {
      const reachable = new Set(reachableNodes(G.run));
      for (const node of G.run.map.nodes) {
        const r = node.type === 'boss' ? 36 : 26;
        if (Math.hypot(x - node.x, y - node.y) <= r) {
          return reachable.has(node) ? { kind: 'mapNode', node } : { kind: 'mapNodeLocked', node };
        }
      }
      return null;
    }
    case 'combat': {
      const combat = G.combat;
      const rects = R.handRects(combat, G.hover && G.hover.kind === 'handCard' ? G.hover.index : -1,
        G.selectedCard ? G.selectedCard.uid : null);
      for (let i = rects.length - 1; i >= 0; i--) {
        if (inRect(x, y, rects[i])) return { kind: 'handCard', index: i, card: rects[i].card };
      }
      const erects = R.enemyRects(combat);
      for (const e of combat.enemies) {
        if (e.dead) continue;
        const r = erects.get(e);
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= 560) return { kind: 'enemy', enemy: e };
      }
      if (inRect(x, y, R.END_TURN_BTN)) return { kind: 'endTurn' };
      if (inRect(x, y, R.DRAW_PILE)) return { kind: 'drawPile' };
      if (inRect(x, y, R.DISCARD_PILE)) return { kind: 'discardPile' };
      return null;
    }
    case 'reward': {
      if (G.reward.cards && G.reward.cards.length) {
        const rects = R.choiceCardRects(G.reward.cards.length, 186, 262, 448);
        for (let i = 0; i < rects.length; i++) {
          if (inRect(x, y, rects[i])) return { kind: 'rewardCard', index: i };
        }
        if (inRect(x, y, R.SKIP_BTN)) return { kind: 'skip' };
      } else if (inRect(x, y, R.CONTINUE_BTN)) return { kind: 'continue' };
      return null;
    }
    case 'shop': {
      const rects = R.shopRects(G.shop);
      for (let i = 0; i < rects.length; i++) {
        if (inRect(x, y, rects[i])) return { kind: 'shopCard', index: i };
      }
      let sx = 640 - ((G.shop.potions.length + (G.shop.relic ? 1 : 0)) * 150) / 2;
      for (let i = 0; i < G.shop.potions.length; i++) {
        if (inRect(x, y, { x: sx, y: 520, w: 138, h: 76 })) return { kind: 'shopPotion', index: i };
        sx += 150;
      }
      if (G.shop.relic && inRect(x, y, { x: sx, y: 520, w: 138, h: 76 })) return { kind: 'shopRelic' };
      if (inRect(x, y, R.SHOP_REMOVE_BTN)) return { kind: 'shopRemove' };
      if (inRect(x, y, R.SHOP_LEAVE_BTN)) return { kind: 'shopLeave' };
      return null;
    }
    case 'rest': {
      if (inRect(x, y, R.REST_BTNS.heal)) return { kind: 'restHeal' };
      if (inRect(x, y, R.REST_BTNS.upgrade)) return { kind: 'restUpgrade' };
      return null;
    }
    case 'event': {
      if (G.eventResult) {
        if (inRect(x, y, R.CONTINUE_BTN)) return { kind: 'continue' };
        return null;
      }
      const rects = R.eventChoiceRects(G.event.choices.length);
      for (let i = 0; i < rects.length; i++) {
        if (inRect(x, y, rects[i])) return { kind: 'eventChoice', index: i };
      }
      return null;
    }
    case 'end': {
      if (inRect(x, y, R.END_BTNS.again)) return { kind: 'again' };
      if (inRect(x, y, R.END_BTNS.title)) return { kind: 'toTitle' };
      return null;
    }
    default:
      return null;
  }
}

function updateTooltip() {
  G.tooltip = null;
  const h = G.hover;
  if (!h) return;
  const { x, y } = G.mouse;
  if (h.kind === 'relic') {
    const def = RELIC_DEFS[h.id];
    G.tooltip = { title: def.name, body: def.text, x, y: 58 };
  } else if (h.kind === 'potion' && G.run.potions[h.slot]) {
    const def = POTION_DEFS[G.run.potions[h.slot]];
    G.tooltip = { title: def.name, body: `${def.text} Click to use in combat.`, x, y: 58 };
  } else if (h.kind === 'shopPotion') {
    const item = G.shop.potions[h.index];
    if (!item.sold) G.tooltip = { title: POTION_DEFS[item.id].name, body: POTION_DEFS[item.id].text, x, y: y - 110 };
  } else if (h.kind === 'shopRelic' && G.shop.relic && !G.shop.relic.sold) {
    const def = RELIC_DEFS[G.shop.relic.id];
    G.tooltip = { title: def.name, body: def.text, x, y: y - 110 };
  } else if (h.kind === 'mapNodeLocked') {
    G.tooltip = { title: R.NODE_STYLE[h.node.type].label, body: 'Not reachable from here.', x, y: y - 90 };
  }
}

function onClick(x, y) {
  ensureAudio();
  const hit = hitTest(x, y);
  if (!hit) {
    if (G.selectedCard) G.selectedCard = null;
    if (G.armedPotion !== null) G.armedPotion = null;
    return;
  }
  switch (hit.kind) {
    case 'deckBtn':
      if (G.run) openDeckOverlay(`Your Deck (${G.run.deck.length})`, sortedDeck(), 'view', null);
      break;
    case 'muteBtn':
      G.muted = toggleMute();
      break;
    case 'potion': {
      if (G.screen !== 'combat' || !G.run.potions[hit.slot] || G.busy) break;
      const def = POTION_DEFS[G.run.potions[hit.slot]];
      const alive = G.combat.enemies.filter((e) => !e.dead);
      if (def.target === 'enemy' && alive.length > 1) {
        G.armedPotion = G.armedPotion === hit.slot ? null : hit.slot;
        G.selectedCard = null;
        sfx.click();
      } else {
        G.armedPotion = null;
        usePotion(G.combat, hit.slot, alive[0] || null);
        drainEvents();
        maybeFinishCombat();
      }
      break;
    }
    case 'overlayBg':
      if (G.deckOverlay && G.deckOverlay.action === 'view') G.deckOverlay = null;
      break;
    case 'deckCard': {
      const overlay = G.deckOverlay;
      if (overlay && overlay.action !== 'view' && overlay.onPick) {
        const card = overlay.cards[hit.index];
        G.deckOverlay = null;
        overlay.onPick(card);
      }
      break;
    }
    case 'howToClose': G.showHowTo = false; break;
    case 'howTo': G.showHowTo = true; sfx.click(); break;
    case 'newRun': startRun(String(Math.floor(Math.random() * 1e9))); sfx.click(); break;
    case 'seedRun':
      if (G.seedInput === null) G.seedInput = '';
      else if (G.seedInput) { startRun(G.seedInput); G.seedInput = null; }
      break;
    case 'mapNode': enterNode(hit.node); break;
    case 'handCard': tryPlayCard(hit.card); break;
    case 'enemy': tryPlayOnEnemy(hit.enemy); break;
    case 'endTurn': doEndTurn(); break;
    case 'drawPile':
      openDeckOverlay(`Draw Pile (${G.combat.drawPile.length})`,
        G.combat.drawPile.slice().sort((a, b) => CARD_DEFS[a.id].name.localeCompare(CARD_DEFS[b.id].name)), 'view', null);
      break;
    case 'discardPile':
      openDeckOverlay(`Discard Pile (${G.combat.discardPile.length})`, G.combat.discardPile.slice(), 'view', null);
      break;
    case 'rewardCard': {
      const card = G.reward.cards[hit.index];
      G.run.deck.push(card);
      sfx.coin();
      G.reward = null;
      G.screen = 'map';
      break;
    }
    case 'skip':
      G.reward = null;
      G.screen = 'map';
      sfx.click();
      break;
    case 'continue':
      G.reward = null;
      G.event = null;
      G.eventResult = null;
      G.screen = 'map';
      sfx.click();
      break;
    case 'shopCard': {
      const item = G.shop.cards[hit.index];
      if (!item.sold && G.run.gold >= item.price) {
        G.run.gold -= item.price;
        item.sold = true;
        G.run.deck.push(item.card);
        sfx.coin();
      }
      break;
    }
    case 'shopPotion': {
      const item = G.shop.potions[hit.index];
      if (!item.sold && G.run.gold >= item.price && gainPotion(G.run, item.id)) {
        G.run.gold -= item.price;
        item.sold = true;
        sfx.potion();
      }
      break;
    }
    case 'shopRelic': {
      const item = G.shop.relic;
      if (item && !item.sold && G.run.gold >= item.price) {
        G.run.gold -= item.price;
        item.sold = true;
        gainRelic(G.run, item.id);
        sfx.buff();
      }
      break;
    }
    case 'shopRemove': {
      if (!G.shop.removed && G.run.gold >= G.shop.removePrice) {
        openDeckOverlay('Remove a card from your deck', sortedDeck(), 'remove', (card) => {
          const idx = G.run.deck.indexOf(card);
          if (idx !== -1) {
            G.run.deck.splice(idx, 1);
            G.run.gold -= G.shop.removePrice;
            G.shop.removed = true;
            sfx.coin();
          }
        });
      }
      break;
    }
    case 'shopLeave':
      G.shop = null;
      G.screen = 'map';
      sfx.click();
      break;
    case 'restHeal': {
      if (G.run.relics.includes('coffeeDripper')) break;
      heal(G.run, Math.floor(G.run.maxHp * 0.3));
      sfx.heal();
      G.screen = 'map';
      break;
    }
    case 'restUpgrade': {
      const candidates = sortedDeck().filter((c) => !c.upgraded);
      if (candidates.length === 0) { G.screen = 'map'; break; }
      openDeckOverlay('Upgrade a card', candidates, 'upgrade', (card) => {
        card.upgraded = true;
        sfx.buff();
        G.screen = 'map';
      });
      break;
    }
    case 'eventChoice':
      applyEventChoice(G.event.choices[hit.index]);
      break;
    case 'again':
      startRun(String(Math.floor(Math.random() * 1e9)));
      break;
    case 'toTitle':
      G.screen = 'title';
      G.run = null;
      G.combat = null;
      break;
    default:
      break;
  }
}

function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (R.W / rect.width),
    y: (evt.clientY - rect.top) * (R.H / rect.height),
  };
}

canvas.addEventListener('mousemove', (evt) => {
  const p = canvasPos(evt);
  G.mouse = p;
  const hit = hitTest(p.x, p.y);
  const prevKind = G.hover ? `${G.hover.kind}:${G.hover.index ?? ''}` : '';
  const nextKind = hit ? `${hit.kind}:${hit.index ?? ''}` : '';
  if (hit && nextKind !== prevKind && (hit.kind === 'handCard' || hit.kind === 'rewardCard')) sfx.hover();
  G.hover = hit;
  canvas.style.cursor = hit ? 'pointer' : 'default';
  updateTooltip();
});

canvas.addEventListener('click', (evt) => {
  const p = canvasPos(evt);
  onClick(p.x, p.y);
});

canvas.addEventListener('wheel', (evt) => {
  if (!G.deckOverlay) return;
  evt.preventDefault();
  const rows = Math.ceil(G.deckOverlay.cards.length / 6);
  const maxScroll = Math.max(0, rows * 260 - 560);
  G.deckScroll = Math.max(0, Math.min(maxScroll, G.deckScroll + evt.deltaY));
}, { passive: false });

window.addEventListener('keydown', (evt) => {
  ensureAudio();
  if (G.seedInput !== null && G.screen === 'title') {
    if (evt.key === 'Enter' && G.seedInput) {
      startRun(G.seedInput);
      G.seedInput = null;
    } else if (evt.key === 'Escape') G.seedInput = null;
    else if (evt.key === 'Backspace') G.seedInput = G.seedInput.slice(0, -1);
    else if (/^[a-zA-Z0-9-]$/.test(evt.key) && G.seedInput.length < 16) G.seedInput += evt.key;
    return;
  }
  if (evt.key === 'Escape') {
    if (G.deckOverlay) {
      if (G.deckOverlay.action === 'upgrade') G.screen = 'rest';
      G.deckOverlay = null;
    } else if (G.showHowTo) G.showHowTo = false;
    else { G.selectedCard = null; G.armedPotion = null; }
    return;
  }
  if (evt.key === 'm' || evt.key === 'M') { G.muted = toggleMute(); return; }
  if ((evt.key === 'd' || evt.key === 'D') && G.run && G.screen !== 'title' && G.screen !== 'end') {
    if (G.deckOverlay) G.deckOverlay = null;
    else openDeckOverlay(`Your Deck (${G.run.deck.length})`, sortedDeck(), 'view', null);
    return;
  }
  if (G.screen === 'combat' && !G.deckOverlay) {
    if (evt.key === 'Enter' || evt.key === ' ') { evt.preventDefault(); doEndTurn(); return; }
    const n = parseInt(evt.key, 10);
    if (n >= 1 && n <= 9 && G.combat.hand[n - 1]) tryPlayCard(G.combat.hand[n - 1]);
  }
  if (G.screen === 'title' && evt.key === 'Enter') startRun(String(Math.floor(Math.random() * 1e9)));
});

// ------------------------------------------------------------ screenshot scenes
function setupShot(name) {
  if (name === 'start') {
    G.screen = 'title';
    return;
  }
  startRun(shotSeed);
  const run = G.run;
  if (name === 'map') {
    // Mid-climb: walk a few nodes so the path lights up.
    let node = reachableNodes(run)[1] || reachableNodes(run)[0];
    for (let step = 0; step < 6 && node; step++) {
      run.pos = { row: node.row, col: node.col };
      run.visited.add(`${node.row},${node.col}`);
      run.floor = node.row + 1;
      const next = node.next;
      node = next[Math.min(1, next.length - 1)];
    }
    run.hp = 54;
    run.gold = 187;
    gainRelic(run, 'anchor');
    gainRelic(run, 'lantern');
    gainPotion(run, 'fire');
    G.screen = 'map';
    return;
  }
  if (name === 'play') {
    // A rich mid-combat tableau: upgraded cards, relics, potions, statuses.
    run.floor = 7;
    run.pos = { row: 6, col: 3 };
    run.hp = 58;
    run.gold = 164;
    gainRelic(run, 'anchor');
    gainRelic(run, 'vajra');
    gainRelic(run, 'bagOfPrep');
    gainPotion(run, 'fire');
    gainPotion(run, 'block');
    run.deck = [
      makeCard('strike'), makeCard('strike', true), makeCard('guard'), makeCard('guard'),
      makeCard('cleave'), makeCard('twinFangs'), makeCard('venomTip'), makeCard('shrug'),
      makeCard('inflame'), makeCard('whirlwind'), makeCard('heavyBlow'), makeCard('battleTrance'),
      makeCard('expose'), makeCard('pommel'), makeCard('ironWall'), makeCard('spark'),
    ];
    G.combat = startCombat(run, ['brute', 'acolyte'], 'battle');
    G.maxEnergy = maxEnergy(run);
    const c = G.combat;
    c.turn = 3;
    c.player.strength = 2;
    c.player.block = 11;
    c.energy = 3;
    c.enemies[0].hp = 38;
    c.enemies[0].poison = 4;
    c.enemies[0].vuln = 2;
    c.enemies[1].hp = 29;
    c.enemies[1].weak = 1;
    // Curate the hand for the shot.
    const wanted = ['whirlwind', 'strike', 'venomTip', 'shrug', 'expose'];
    const pool = [...c.drawPile, ...c.hand];
    c.hand = wanted.map((id) => pool.find((card) => card.id === id)).filter(Boolean);
    c.drawPile = pool.filter((card) => !c.hand.includes(card));
    c.discardPile = [makeCard('guard'), makeCard('spark'), makeCard('strike')];
    c.events.length = 0;
    G.screen = 'combat';
    return;
  }
  if (name === 'end') {
    run.floor = MAP_ROWS + 1;
    run.hp = 23;
    run.kills = 21;
    run.elitesSlain = 3;
    run.cardsPlayed = 148;
    run.won = true;
    run.over = true;
    gainRelic(run, 'anchor');
    gainRelic(run, 'lantern');
    gainRelic(run, 'goldenIdol');
    run.deck.push(makeCard('immolate'), makeCard('demonForm'), makeCard('whirlwind', true),
      makeCard('execution'), makeCard('barricade'), makeCard('flurry'));
    G.screen = 'end';
  }
}

// ------------------------------------------------------------ main loop
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(50, now - lastTime);
  lastTime = now;

  updateAnimQueue(dt);
  for (const f of G.floaters) f.age += dt;
  G.floaters = G.floaters.filter((f) => f.age < f.life);
  for (const p of G.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 0.00035 * dt;
  }
  G.particles = G.particles.filter((p) => p.age < p.life);
  if (G.playerFlash > 0) G.playerFlash = Math.max(0, G.playerFlash - dt * 0.004);
  if (G.combat) {
    for (const e of G.combat.enemies) {
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 0.004);
      if (e.shake > 0) e.shake = Math.max(0, e.shake - dt * 0.03);
    }
  }

  const t = shot ? 4200 : now; // frozen clock keeps screenshots deterministic
  switch (G.screen) {
    case 'title': R.drawTitle(ctx, G, t); break;
    case 'map': R.drawMap(ctx, G, t); break;
    case 'combat': R.drawCombat(ctx, G, t); break;
    case 'reward': R.drawReward(ctx, G, t); break;
    case 'shop': R.drawShop(ctx, G, t); break;
    case 'rest': R.drawRest(ctx, G, t); break;
    case 'event': R.drawEvent(ctx, G, t); break;
    case 'end': R.drawEnd(ctx, G, t); break;
    default: R.drawTitle(ctx, G, t);
  }
  if (G.deckOverlay) R.drawDeckOverlay(ctx, G, t);

  requestAnimationFrame(frame);
}

if (shot) setupShot(shot);
requestAnimationFrame(frame);
