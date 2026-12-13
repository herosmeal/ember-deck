// Turn-based card combat. Pure logic: every visible consequence is pushed
// onto combat.events so the renderer can animate and the audio layer can
// react, while Node tests can drive battles headlessly.

import { CARD_DEFS, ENEMY_DEFS, POTION_DEFS, UPGRADE_BONUS } from './data.js';
import { hasRelic, maxEnergy, heal } from './state.js';

export function fxAmount(card, fx) {
  let n = fx.n || 0;
  if (card && card.upgraded && UPGRADE_BONUS[fx.k]) n += UPGRADE_BONUS[fx.k];
  return n;
}

// Human-readable card text, numbers adjusted for upgrade / Strength / Dex.
export function describeCard(card, combat = null) {
  const def = CARD_DEFS[card.id];
  if (!card.upgraded && !combat) return def.text;
  const parts = [];
  for (const fx of def.fx) {
    const n = fxAmount(card, fx);
    switch (fx.k) {
      case 'dmg': {
        let d = n + (combat ? combat.player.strength : 0);
        parts.push(`Deal ${d} damage${fx.hits > 1 ? ` ${fx.hits} times` : ''}${fx.vulnDouble ? '. Double if target is Vulnerable' : ''}.`);
        break;
      }
      case 'aoe': parts.push(`Deal ${n + (combat ? combat.player.strength : 0)} damage to ALL enemies.`); break;
      case 'reaper': parts.push(`Deal ${n + (combat ? combat.player.strength : 0)} damage to ALL enemies. Heal HP equal to unblocked damage.`); break;
      case 'block': parts.push(`Gain ${n + (combat ? combat.player.dexterity : 0)} Block.`); break;
      case 'draw': parts.push(`Draw ${n} card${n > 1 ? 's' : ''}.`); break;
      case 'energy': parts.push(`Gain ${n} Energy.`); break;
      case 'heal': parts.push(`Heal ${n} HP.`); break;
      case 'poison': parts.push(`Apply ${n} Poison.`); break;
      case 'poisonAll': parts.push(`Apply ${n} Poison to ALL enemies.`); break;
      case 'poisonDouble': parts.push('Double the target\u2019s Poison.'); break;
      case 'poisonBurst': parts.push(`Deal damage equal to ${n}x the target\u2019s Poison.`); break;
      case 'weak': parts.push(`Apply ${n} Weak.`); break;
      case 'vuln': parts.push(`Apply ${n} Vulnerable.`); break;
      case 'strength': parts.push(`Gain ${n} Strength.`); break;
      case 'dexterity': parts.push(`Gain ${n} Dexterity.`); break;
      case 'thorns': parts.push(`Gain ${n} Thorns.`); break;
      case 'selfHarm': parts.push(`Lose ${n} HP.`); break;
      case 'barricade': parts.push('Block no longer expires at turn start.'); break;
      case 'demonForm': parts.push(`At the start of your turn, gain ${n} Strength.`); break;
      case 'juggernaut': parts.push(`Whenever you gain Block, deal ${n} damage to a random enemy.`); break;
      case 'strengthDouble': parts.push('Double your Strength.'); break;
      case 'weakenAll': parts.push(`ALL enemies lose ${n} Strength (min 0).`); break;
      case 'weakAll': parts.push(`Apply ${n} Weak to ALL enemies.`); break;
      default: break;
    }
  }
  if (def.exhaust) parts.push('Exhaust.');
  return parts.join(' ');
}

function makeEnemy(run, defId, index) {
  const def = ENEMY_DEFS[defId];
  const row = run.pos ? run.pos.row : 0;
  const scale = 1 + row * 0.035;
  const hp = Math.round(run.rng.int(def.hp[0], def.hp[1]) * (def.boss ? 1 : scale));
  const e = {
    defId, def, name: def.name, index,
    hp, maxHp: hp, block: 0,
    strength: 0, poison: 0, weak: 0, vuln: 0, thorns: 0,
    intent: null, lastMove: null, moveCount: 0, dead: false,
    flash: 0, shake: 0,
  };
  rollIntent(run, e, true);
  return e;
}

export function rollIntent(run, e, first = false) {
  const moves = e.def.moves;
  let move = null;
  if (first) move = moves.find((m) => m.first) || null;
  if (!move) {
    const pairs = moves
      .filter((m) => !m.first)
      .map((m) => [m, m === e.lastMove ? (m.w || 1) * 0.25 : (m.w || 1)]);
    move = run.rng.weighted(pairs);
  }
  e.intent = move;
  return move;
}

export function intentText(e) {
  const m = e.intent;
  if (!m) return '';
  switch (m.k) {
    case 'attack': {
      const d = Math.max(0, m.n + e.strength);
      const shown = e.weak > 0 ? Math.floor(d * 0.75) : d;
      return m.hits > 1 ? `${shown}x${m.hits}` : `${shown}`;
    }
    case 'block': case 'blockBuff': return 'Block';
    case 'buff': return 'Buff';
    case 'debuff': return 'Debuff';
    case 'poison': return 'Poison';
    case 'thorns': return 'Thorns';
    default: return '?';
  }
}

export function startCombat(run, enemyIds, kind) {
  const combat = {
    run, kind, // 'battle' | 'elite' | 'boss'
    enemies: enemyIds.map((id, i) => makeEnemy(run, id, i)),
    drawPile: run.rng.shuffle(run.deck),
    hand: [], discardPile: [], exhaustPile: [],
    energy: 0, turn: 0, over: false, won: false,
    events: [],
    player: {
      block: 0, strength: 0, dexterity: 0, weak: 0, vuln: 0, poison: 0,
      thorns: 0, barricade: false, demonForm: 0, juggernaut: 0,
    },
  };
  if (hasRelic(run, 'anchor')) combat.player.block += 10;
  if (hasRelic(run, 'vajra')) combat.player.strength += 1;
  if (hasRelic(run, 'oddlySmooth')) combat.player.dexterity += 1;
  if (hasRelic(run, 'bronzeScales')) combat.player.thorns += 3;
  beginPlayerTurn(combat, true);
  return combat;
}

function emit(combat, ev) {
  combat.events.push(ev);
}

export function drawCards(combat, n) {
  for (let i = 0; i < n; i++) {
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = combat.run.rng.shuffle(combat.discardPile);
      combat.discardPile = [];
      emit(combat, { t: 'shuffle' });
    }
    const card = combat.drawPile.pop();
    combat.hand.push(card);
    emit(combat, { t: 'draw', card });
  }
}

function beginPlayerTurn(combat, first = false) {
  const { run, player } = combat;
  combat.turn++;
  if (!player.barricade) player.block = 0;
  if (player.demonForm > 0) {
    player.strength += player.demonForm;
    emit(combat, { t: 'buff', who: 'player', label: `+${player.demonForm} Strength` });
  }
  const base = maxEnergy(run);
  combat.energy = hasRelic(run, 'iceCream') && !first
    ? combat.energy + base
    : base;
  if (first && hasRelic(run, 'lantern')) combat.energy += 1;
  let draw = 5;
  if (first && hasRelic(run, 'bagOfPrep')) draw += 2;
  drawCards(combat, draw);
  emit(combat, { t: 'turnStart', turn: combat.turn });
}

function damageEnemy(combat, e, raw, source = 'card') {
  if (e.dead) return 0;
  let dmg = raw;
  if (e.vuln > 0 && source !== 'poison') dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(e.block, dmg);
  e.block -= blocked;
  const dealt = dmg - blocked;
  e.hp -= dealt;
  e.flash = 1;
  e.shake = Math.min(10, 3 + dealt * 0.4);
  emit(combat, { t: 'hitEnemy', enemy: e, amount: dealt, blocked, source });
  if (e.hp <= 0 && !e.dead) {
    e.dead = true;
    e.hp = 0;
    combat.run.kills++;
    emit(combat, { t: 'enemyDeath', enemy: e });
  }
  checkEnd(combat);
  if (source === 'card' && e.thorns > 0 && !combat.over) {
    damagePlayer(combat, e.thorns, null);
  }
  return dealt;
}

function damagePlayer(combat, raw, sourceEnemy = null) {
  const { run, player } = combat;
  let dmg = raw;
  if (player.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(player.block, dmg);
  player.block -= blocked;
  const dealt = dmg - blocked;
  run.hp -= dealt;
  emit(combat, { t: 'hitPlayer', amount: dealt, blocked });
  if (player.thorns > 0 && sourceEnemy && !sourceEnemy.dead && dealt >= 0) {
    damageEnemy(combat, sourceEnemy, player.thorns, 'thorns');
  }
  if (run.hp <= 0) {
    run.hp = 0;
    combat.over = true;
    combat.won = false;
    emit(combat, { t: 'defeat' });
  }
  return dealt;
}

function gainBlock(combat, n) {
  const amount = n + combat.player.dexterity;
  combat.player.block += amount;
  emit(combat, { t: 'block', amount });
  if (combat.player.juggernaut > 0) {
    const alive = combat.enemies.filter((e) => !e.dead);
    if (alive.length) {
      damageEnemy(combat, combat.run.rng.pick(alive), combat.player.juggernaut, 'juggernaut');
    }
  }
}

function checkEnd(combat) {
  if (combat.over) return;
  if (combat.enemies.every((e) => e.dead)) {
    combat.over = true;
    combat.won = true;
    emit(combat, { t: 'victory' });
  }
}

export function canPlay(combat, card) {
  return !combat.over && CARD_DEFS[card.id].cost <= combat.energy;
}

// Play a card from hand. target is an enemy object for target:'enemy' cards.
export function playCard(combat, card, target = null) {
  const def = CARD_DEFS[card.id];
  const idx = combat.hand.indexOf(card);
  if (idx === -1 || !canPlay(combat, card)) return false;
  if (def.target === 'enemy' && (!target || target.dead)) return false;
  combat.hand.splice(idx, 1);
  combat.energy -= def.cost;
  combat.run.cardsPlayed++;
  emit(combat, { t: 'playCard', card, target });

  const p = combat.player;
  for (const fx of def.fx) {
    const n = fxAmount(card, fx);
    switch (fx.k) {
      case 'dmg': {
        const hits = fx.hits || 1;
        for (let h = 0; h < hits && target && !target.dead; h++) {
          let d = n + p.strength;
          if (p.weak > 0) d = Math.floor(d * 0.75);
          if (fx.vulnDouble && target.vuln > 0) d *= 2;
          damageEnemy(combat, target, Math.max(0, d));
        }
        break;
      }
      case 'aoe': {
        let d = n + p.strength;
        if (p.weak > 0) d = Math.floor(d * 0.75);
        for (const e of combat.enemies) if (!e.dead) damageEnemy(combat, e, Math.max(0, d));
        break;
      }
      case 'reaper': {
        let d = n + p.strength;
        if (p.weak > 0) d = Math.floor(d * 0.75);
        let healed = 0;
        for (const e of combat.enemies) if (!e.dead) healed += damageEnemy(combat, e, Math.max(0, d));
        if (healed > 0) { heal(combat.run, healed); emit(combat, { t: 'heal', amount: healed }); }
        break;
      }
      case 'block': gainBlock(combat, n); break;
      case 'draw': drawCards(combat, n); break;
      case 'energy': combat.energy += n; emit(combat, { t: 'energy', amount: n }); break;
      case 'heal': heal(combat.run, n); emit(combat, { t: 'heal', amount: n }); break;
      case 'selfHarm':
        combat.run.hp -= n;
        emit(combat, { t: 'hitPlayer', amount: n, blocked: 0, self: true });
        if (combat.run.hp <= 0) { combat.run.hp = 0; combat.over = true; combat.won = false; emit(combat, { t: 'defeat' }); }
        break;
      case 'poison': if (target) { target.poison += n; emit(combat, { t: 'status', enemy: target, label: `Poison ${target.poison}` }); } break;
      case 'poisonAll': for (const e of combat.enemies) if (!e.dead) { e.poison += n; emit(combat, { t: 'status', enemy: e, label: `Poison ${e.poison}` }); } break;
      case 'poisonDouble': if (target) { target.poison *= 2; emit(combat, { t: 'status', enemy: target, label: `Poison ${target.poison}` }); } break;
      case 'poisonBurst': if (target) damageEnemy(combat, target, target.poison * n, 'poison'); break;
      case 'weak': if (target) { target.weak += n; emit(combat, { t: 'status', enemy: target, label: 'Weak' }); } break;
      case 'vuln': if (target) { target.vuln += n; emit(combat, { t: 'status', enemy: target, label: 'Vulnerable' }); } break;
      case 'weakAll': for (const e of combat.enemies) if (!e.dead) e.weak += n; break;
      case 'weakenAll': for (const e of combat.enemies) if (!e.dead) e.strength = Math.max(0, e.strength - n); break;
      case 'strength': p.strength += n; emit(combat, { t: 'buff', who: 'player', label: `+${n} Strength` }); break;
      case 'strengthDouble': p.strength *= 2; emit(combat, { t: 'buff', who: 'player', label: `Strength ${p.strength}` }); break;
      case 'dexterity': p.dexterity += n; emit(combat, { t: 'buff', who: 'player', label: `+${n} Dexterity` }); break;
      case 'thorns': p.thorns += n; emit(combat, { t: 'buff', who: 'player', label: `Thorns ${p.thorns}` }); break;
      case 'barricade': p.barricade = true; emit(combat, { t: 'buff', who: 'player', label: 'Barricade' }); break;
      case 'demonForm': p.demonForm += n; emit(combat, { t: 'buff', who: 'player', label: 'Emberheart Form' }); break;
      case 'juggernaut': p.juggernaut += n; emit(combat, { t: 'buff', who: 'player', label: 'Juggernaut' }); break;
      default: break;
    }
    if (combat.over) break;
  }

  if (def.type === 'power' || def.exhaust) combat.exhaustPile.push(card);
  else combat.discardPile.push(card);
  checkEnd(combat);
  return true;
}

export function usePotion(combat, slot, target = null) {
  const run = combat.run;
  const id = run.potions[slot];
  if (!id || combat.over) return false;
  const def = POTION_DEFS[id];
  if (def.target === 'enemy' && (!target || target.dead)) return false;
  run.potions[slot] = null;
  emit(combat, { t: 'potion', id, target });
  switch (id) {
    case 'fire': damageEnemy(combat, target, 20, 'potion'); break;
    case 'poison': target.poison += 6; emit(combat, { t: 'status', enemy: target, label: `Poison ${target.poison}` }); break;
    case 'block': gainBlock(combat, 12); break;
    case 'energy': combat.energy += 2; break;
    case 'swift': drawCards(combat, 3); break;
    case 'strength': combat.player.strength += 2; emit(combat, { t: 'buff', who: 'player', label: '+2 Strength' }); break;
    case 'regen': heal(run, 12); emit(combat, { t: 'heal', amount: 12 }); break;
    default: break;
  }
  checkEnd(combat);
  return true;
}

// End the player turn: discard hand, enemies act, statuses tick, new turn.
export function endTurn(combat) {
  if (combat.over) return;
  const { run, player } = combat;
  emit(combat, { t: 'endTurn' });
  combat.discardPile.push(...combat.hand);
  combat.hand = [];

  for (const e of combat.enemies) {
    if (combat.over) break;
    if (e.dead) continue;
    // Poison ticks at the start of the enemy's turn, ignoring Block.
    if (e.poison > 0) {
      const tick = e.poison;
      e.poison -= 1;
      e.hp -= tick;
      e.flash = 1;
      emit(combat, { t: 'hitEnemy', enemy: e, amount: tick, blocked: 0, source: 'poison' });
      if (e.hp <= 0) {
        e.dead = true; e.hp = 0; run.kills++;
        emit(combat, { t: 'enemyDeath', enemy: e });
        checkEnd(combat);
        continue;
      }
    }
    e.block = 0;
    const m = e.intent;
    e.lastMove = m;
    e.moveCount++;
    emit(combat, { t: 'enemyAct', enemy: e, move: m });
    switch (m.k) {
      case 'attack': {
        const hits = m.hits || 1;
        for (let h = 0; h < hits && !combat.over; h++) {
          let d = Math.max(0, m.n + e.strength);
          if (e.weak > 0) d = Math.floor(d * 0.75);
          damagePlayer(combat, d, e);
          if (e.thorns > 0) { /* enemy thorns handled below via player attacks */ }
        }
        break;
      }
      case 'block': e.block += m.n; emit(combat, { t: 'enemyBlock', enemy: e, amount: m.n }); break;
      case 'blockBuff':
        e.block += m.n; e.strength += m.strength;
        emit(combat, { t: 'enemyBlock', enemy: e, amount: m.n });
        break;
      case 'buff': e.strength += m.strength; emit(combat, { t: 'status', enemy: e, label: `+${m.strength} Strength` }); break;
      case 'debuff':
        if (m.weak) player.weak += m.weak;
        if (m.vuln) player.vuln += m.vuln;
        emit(combat, { t: 'debuffPlayer', move: m });
        break;
      case 'poison': player.poison += m.n; emit(combat, { t: 'debuffPlayer', move: m }); break;
      case 'thorns': e.thorns += m.n; emit(combat, { t: 'status', enemy: e, label: `Thorns ${e.thorns}` }); break;
      default: break;
    }
    if (e.weak > 0) e.weak--;
    if (e.vuln > 0) e.vuln--;
    if (!e.dead) rollIntent(run, e);
  }

  if (combat.over) return;

  // Player poison ticks, then debuffs decay.
  if (player.poison > 0) {
    const tick = player.poison;
    player.poison -= 1;
    run.hp -= tick;
    emit(combat, { t: 'hitPlayer', amount: tick, blocked: 0, poison: true });
    if (run.hp <= 0) {
      run.hp = 0; combat.over = true; combat.won = false;
      emit(combat, { t: 'defeat' });
      return;
    }
  }
  if (player.weak > 0) player.weak--;
  if (player.vuln > 0) player.vuln--;

  beginPlayerTurn(combat);
}

// Post-combat rewards; returns a summary for the reward screen.
export function combatRewards(run, kind) {
  const rng = run.rng;
  let gold = kind === 'elite' ? rng.int(28, 40) : kind === 'boss' ? rng.int(90, 110) : rng.int(12, 24);
  if (hasRelic(run, 'goldenIdol')) gold = Math.round(gold * 1.25);
  run.gold += gold;
  let healed = 0;
  if (hasRelic(run, 'burningBlood')) { heal(run, 6); healed += 6; }
  if (hasRelic(run, 'meatOnBone') && run.hp <= run.maxHp / 2) { heal(run, 12); healed += 12; }
  let potion = null;
  if (kind !== 'boss' && rng.chance(kind === 'elite' ? 0.6 : 0.35)) {
    potion = rng.pick(Object.keys(POTION_DEFS));
  }
  return { gold, healed, potion };
}
