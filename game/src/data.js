// Ember Deck content tables: cards, enemies, relics, potions and events.
// Cards are pure data; combat.js interprets the effect descriptors.
// Effect kinds: dmg {n, hits}, block {n}, draw {n}, energy {n}, heal {n},
// poison {n}, weak {n}, vuln {n}, strength {n}, dexterity {n},
// thorns {n}, aoe {n} (damage to all enemies), exhaustDraw {n}.
// target: 'enemy' | 'self' | 'all' | 'none'

export const CARD_DEFS = {
  // ---- starter deck ----
  strike:    { name: 'Ember Strike', cost: 1, type: 'attack', rarity: 'starter', target: 'enemy', icon: 'sword',
               text: 'Deal 6 damage.', fx: [{ k: 'dmg', n: 6 }] },
  guard:     { name: 'Ashen Guard', cost: 1, type: 'skill', rarity: 'starter', target: 'self', icon: 'shield',
               text: 'Gain 5 Block.', fx: [{ k: 'block', n: 5 }] },
  spark:     { name: 'Kindled Spark', cost: 0, type: 'attack', rarity: 'starter', target: 'enemy', icon: 'spark',
               text: 'Deal 3 damage. Draw 1 card.', fx: [{ k: 'dmg', n: 3 }, { k: 'draw', n: 1 }] },

  // ---- common attacks ----
  cleave:    { name: 'Cinder Cleave', cost: 1, type: 'attack', rarity: 'common', target: 'all', icon: 'axe',
               text: 'Deal 5 damage to ALL enemies.', fx: [{ k: 'aoe', n: 5 }] },
  twinFangs: { name: 'Twin Fangs', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'fangs',
               text: 'Deal 4 damage twice.', fx: [{ k: 'dmg', n: 4, hits: 2 }] },
  heavyBlow: { name: 'Heavy Blow', cost: 2, type: 'attack', rarity: 'common', target: 'enemy', icon: 'hammer',
               text: 'Deal 14 damage.', fx: [{ k: 'dmg', n: 14 }] },
  venomTip:  { name: 'Venom Tip', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'venom',
               text: 'Deal 4 damage. Apply 3 Poison.', fx: [{ k: 'dmg', n: 4 }, { k: 'poison', n: 3 }] },
  lowSweep:  { name: 'Low Sweep', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'sweep',
               text: 'Deal 5 damage. Apply 1 Weak.', fx: [{ k: 'dmg', n: 5 }, { k: 'weak', n: 1 }] },
  expose:    { name: 'Expose', cost: 0, type: 'attack', rarity: 'common', target: 'enemy', icon: 'eye',
               text: 'Deal 2 damage. Apply 2 Vulnerable.', fx: [{ k: 'dmg', n: 2 }, { k: 'vuln', n: 2 }] },
  pommel:    { name: 'Pommel Strike', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'sword',
               text: 'Deal 7 damage. Draw 1 card.', fx: [{ k: 'dmg', n: 7 }, { k: 'draw', n: 1 }] },
  reckless:  { name: 'Reckless Swing', cost: 0, type: 'attack', rarity: 'common', target: 'enemy', icon: 'axe',
               text: 'Deal 8 damage. Exhaust.', fx: [{ k: 'dmg', n: 8 }], exhaust: true },
  emberShot: { name: 'Ember Shot', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'flame',
               text: 'Deal 9 damage.', fx: [{ k: 'dmg', n: 9 }] },

  // ---- common skills ----
  ironWall:  { name: 'Iron Wall', cost: 2, type: 'skill', rarity: 'common', target: 'self', icon: 'wall',
               text: 'Gain 12 Block.', fx: [{ k: 'block', n: 12 }] },
  shrug:     { name: 'Shrug It Off', cost: 1, type: 'skill', rarity: 'common', target: 'self', icon: 'shield',
               text: 'Gain 8 Block. Draw 1 card.', fx: [{ k: 'block', n: 8 }, { k: 'draw', n: 1 }] },
  battleTrance: { name: 'Battle Trance', cost: 0, type: 'skill', rarity: 'common', target: 'self', icon: 'eye',
               text: 'Draw 3 cards. Exhaust.', fx: [{ k: 'draw', n: 3 }], exhaust: true },
  secondWind:{ name: 'Second Wind', cost: 1, type: 'skill', rarity: 'common', target: 'self', icon: 'wind',
               text: 'Heal 4 HP. Gain 4 Block.', fx: [{ k: 'heal', n: 4 }, { k: 'block', n: 4 }] },
  tripwire:  { name: 'Tripwire', cost: 1, type: 'skill', rarity: 'common', target: 'enemy', icon: 'wire',
               text: 'Apply 2 Weak and 2 Vulnerable.', fx: [{ k: 'weak', n: 2 }, { k: 'vuln', n: 2 }] },
  toxicCloud:{ name: 'Toxic Cloud', cost: 1, type: 'skill', rarity: 'common', target: 'all', icon: 'cloud',
               text: 'Apply 3 Poison to ALL enemies.', fx: [{ k: 'poisonAll', n: 3 }] },
  adrenaline:{ name: 'Adrenaline', cost: 0, type: 'skill', rarity: 'common', target: 'self', icon: 'bolt',
               text: 'Gain 1 Energy. Draw 1 card. Exhaust.', fx: [{ k: 'energy', n: 1 }, { k: 'draw', n: 1 }], exhaust: true },
  brace:     { name: 'Brace', cost: 0, type: 'skill', rarity: 'common', target: 'self', icon: 'shield',
               text: 'Gain 4 Block.', fx: [{ k: 'block', n: 4 }] },

  // ---- uncommon ----
  whirlwind: { name: 'Whirlwind', cost: 2, type: 'attack', rarity: 'uncommon', target: 'all', icon: 'wind',
               text: 'Deal 8 damage to ALL enemies.', fx: [{ k: 'aoe', n: 8 }] },
  execution: { name: 'Executioner', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'axe',
               text: 'Deal 12 damage. Double if target is Vulnerable.', fx: [{ k: 'dmg', n: 12, vulnDouble: true }] },
  flurry:    { name: 'Flurry of Blows', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'fangs',
               text: 'Deal 3 damage 3 times.', fx: [{ k: 'dmg', n: 3, hits: 3 }] },
  siphon:    { name: 'Siphon Soul', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'ghost',
               text: 'Deal 6 damage. Heal 3 HP.', fx: [{ k: 'dmg', n: 6 }, { k: 'heal', n: 3 }] },
  catalyst:  { name: 'Catalyst', cost: 1, type: 'skill', rarity: 'uncommon', target: 'enemy', icon: 'flask',
               text: 'Double the target\u2019s Poison.', fx: [{ k: 'poisonDouble' }] },
  fortify:   { name: 'Fortify', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', icon: 'wall',
               text: 'Gain 6 Block. Gain 1 Dexterity.', fx: [{ k: 'block', n: 6 }, { k: 'dexterity', n: 1 }] },
  inflame:   { name: 'Inflame', cost: 1, type: 'power', rarity: 'uncommon', target: 'self', icon: 'flame',
               text: 'Gain 2 Strength.', fx: [{ k: 'strength', n: 2 }] },
  footwork:  { name: 'Footwork', cost: 1, type: 'power', rarity: 'uncommon', target: 'self', icon: 'boot',
               text: 'Gain 2 Dexterity.', fx: [{ k: 'dexterity', n: 2 }] },
  barricade: { name: 'Ember Barricade', cost: 2, type: 'power', rarity: 'uncommon', target: 'self', icon: 'wall',
               text: 'Block no longer expires at turn start.', fx: [{ k: 'barricade' }] },
  bloodPrice:{ name: 'Blood Price', cost: 0, type: 'skill', rarity: 'uncommon', target: 'self', icon: 'drop',
               text: 'Lose 3 HP. Gain 2 Energy. Draw 2 cards.', fx: [{ k: 'selfHarm', n: 3 }, { k: 'energy', n: 2 }, { k: 'draw', n: 2 }] },
  thornmail: { name: 'Thornmail', cost: 1, type: 'power', rarity: 'uncommon', target: 'self', icon: 'thorn',
               text: 'Gain 3 Thorns.', fx: [{ k: 'thorns', n: 3 }] },
  piercing:  { name: 'Piercing Howl', cost: 1, type: 'skill', rarity: 'uncommon', target: 'all', icon: 'howl',
               text: 'ALL enemies lose 2 Strength (min 0) and gain 1 Weak.', fx: [{ k: 'weakenAll', n: 2 }, { k: 'weakAll', n: 1 }] },

  // ---- rare ----
  immolate:  { name: 'Immolate', cost: 2, type: 'attack', rarity: 'rare', target: 'all', icon: 'flame',
               text: 'Deal 16 damage to ALL enemies. Exhaust.', fx: [{ k: 'aoe', n: 16 }], exhaust: true },
  bludgeon:  { name: 'Bludgeon', cost: 3, type: 'attack', rarity: 'rare', target: 'enemy', icon: 'hammer',
               text: 'Deal 30 damage.', fx: [{ k: 'dmg', n: 30 }] },
  demonForm: { name: 'Emberheart Form', cost: 3, type: 'power', rarity: 'rare', target: 'self', icon: 'heart',
               text: 'At the start of your turn, gain 2 Strength.', fx: [{ k: 'demonForm', n: 2 }] },
  offering:  { name: 'Offering', cost: 0, type: 'skill', rarity: 'rare', target: 'self', icon: 'drop',
               text: 'Lose 6 HP. Gain 2 Energy. Draw 3 cards. Exhaust.',
               fx: [{ k: 'selfHarm', n: 6 }, { k: 'energy', n: 2 }, { k: 'draw', n: 3 }], exhaust: true },
  corpseBurst:{ name: 'Corpse Burst', cost: 2, type: 'skill', rarity: 'rare', target: 'enemy', icon: 'ghost',
               text: 'Deal damage equal to 3x the target\u2019s Poison.', fx: [{ k: 'poisonBurst', n: 3 }] },
  juggernaut:{ name: 'Juggernaut', cost: 2, type: 'power', rarity: 'rare', target: 'self', icon: 'wall',
               text: 'Whenever you gain Block, deal 4 damage to a random enemy.', fx: [{ k: 'juggernaut', n: 4 }] },
  limitBreak:{ name: 'Limit Break', cost: 1, type: 'skill', rarity: 'rare', target: 'self', icon: 'bolt',
               text: 'Double your Strength. Exhaust.', fx: [{ k: 'strengthDouble' }], exhaust: true },
  reaper:    { name: 'Reaper', cost: 2, type: 'attack', rarity: 'rare', target: 'all', icon: 'ghost',
               text: 'Deal 7 damage to ALL enemies. Heal HP equal to unblocked damage.',
               fx: [{ k: 'reaper', n: 7 }] },
};

export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike', 'strike',
  'guard', 'guard', 'guard', 'guard',
  'spark',
];

export const RARITY_COLORS = {
  starter: '#9aa3ad', common: '#c8cfd6', uncommon: '#57b8e6', rare: '#f2c14e',
};

// Enemy templates. moves: weighted pattern entries.
// move kinds: attack {n, hits}, block {n}, buff {strength}, debuff {weak|vuln|frail},
//             poison {n} (applies to player), heal {n}, summon handled via group picks.
export const ENEMY_DEFS = {
  slime:    { name: 'Cinder Slime', hp: [26, 32], hue: 18, shape: 'blob',
              moves: [{ k: 'attack', n: 6, w: 3 }, { k: 'attack', n: 4, hits: 2, w: 2 }, { k: 'block', n: 6, w: 1 }] },
  cultist:  { name: 'Ash Cultist', hp: [30, 36], hue: 265, shape: 'hood',
              moves: [{ k: 'buff', strength: 2, w: 1, first: true }, { k: 'attack', n: 7, w: 3 }, { k: 'attack', n: 5, hits: 2, w: 1 }] },
  jawWorm:  { name: 'Jaw Worm', hp: [36, 42], hue: 95, shape: 'worm',
              moves: [{ k: 'attack', n: 8, w: 3 }, { k: 'blockBuff', n: 5, strength: 2, w: 2 }, { k: 'attack', n: 5, hits: 2, w: 1 }] },
  looter:   { name: 'Ember Looter', hp: [28, 34], hue: 40, shape: 'hood',
              moves: [{ k: 'attack', n: 6, w: 3 }, { k: 'attack', n: 10, w: 1 }, { k: 'block', n: 8, w: 1 }] },
  spiker:   { name: 'Thorn Spiker', hp: [34, 40], hue: 140, shape: 'spike',
              moves: [{ k: 'attack', n: 6, hits: 2, w: 2 }, { k: 'thorns', n: 2, w: 1 }, { k: 'attack', n: 9, w: 2 }] },
  hexer:    { name: 'Hex Weaver', hp: [32, 38], hue: 300, shape: 'hood',
              moves: [{ k: 'debuff', weak: 2, w: 2 }, { k: 'attack', n: 7, w: 3 }, { k: 'debuff', vuln: 2, w: 1 }] },
  brute:    { name: 'Coal Brute', hp: [52, 60], hue: 8, shape: 'brute',
              moves: [{ k: 'attack', n: 12, w: 2 }, { k: 'attack', n: 6, hits: 2, w: 2 }, { k: 'buff', strength: 3, w: 1 }] },
  acolyte:  { name: 'Pyre Acolyte', hp: [38, 44], hue: 28, shape: 'hood',
              moves: [{ k: 'attack', n: 8, w: 3 }, { k: 'poison', n: 3, w: 2 }, { k: 'block', n: 9, w: 1 }] },
  sentinel: { name: 'Obsidian Sentinel', hp: [58, 66], hue: 220, shape: 'brute',
              moves: [{ k: 'attack', n: 9, hits: 2, w: 2 }, { k: 'block', n: 14, w: 2 }, { k: 'attack', n: 15, w: 1 }] },
  // elites
  gremlinBoss: { name: 'Gremlin Warlord', hp: [92, 100], hue: 80, shape: 'brute', elite: true,
              moves: [{ k: 'attack', n: 8, hits: 3, w: 2 }, { k: 'buff', strength: 2, w: 1 }, { k: 'attack', n: 16, w: 2 }] },
  lagavulin: { name: 'Lagavulin, the Sleeper', hp: [104, 112], hue: 190, shape: 'worm', elite: true,
              moves: [{ k: 'attack', n: 14, w: 3 }, { k: 'debuff', weak: 2, vuln: 1, w: 1 }, { k: 'attack', n: 8, hits: 2, w: 2 }] },
  nob:      { name: 'Gremlin Nob', hp: [84, 92], hue: 55, shape: 'brute', elite: true,
              moves: [{ k: 'attack', n: 12, w: 3 }, { k: 'attack', n: 6, hits: 3, w: 2 }, { k: 'buff', strength: 3, w: 1 }] },
  // boss
  heart:    { name: 'The Ember Heart', hp: [196, 196], hue: 0, shape: 'heart', boss: true,
              moves: [{ k: 'attack', n: 12, hits: 2, w: 2 }, { k: 'buff', strength: 2, w: 1 },
                      { k: 'attack', n: 24, w: 2 }, { k: 'debuff', weak: 2, vuln: 2, w: 1 },
                      { k: 'block', n: 20, w: 1 }] },
};

// Encounter pools by depth band.
export const ENCOUNTERS = {
  early: [['slime'], ['cultist'], ['jawWorm'], ['looter'], ['slime', 'slime'], ['hexer']],
  mid:   [['brute'], ['spiker', 'slime'], ['acolyte', 'cultist'], ['sentinel'], ['jawWorm', 'hexer'], ['looter', 'looter']],
  late:  [['brute', 'acolyte'], ['sentinel', 'spiker'], ['brute', 'brute'], ['acolyte', 'acolyte', 'slime'], ['sentinel', 'hexer']],
  elite: [['gremlinBoss'], ['lagavulin'], ['nob']],
  boss:  [['heart']],
};

export const RELIC_DEFS = {
  burningBlood: { name: 'Burning Blood', icon: 'drop', rarity: 'starter',
                  text: 'At the end of combat, heal 6 HP.' },
  anchor:       { name: 'Anchor', icon: 'anchor', rarity: 'common',
                  text: 'Start each combat with 10 Block.' },
  bagOfPrep:    { name: 'Bag of Preparation', icon: 'bag', rarity: 'common',
                  text: 'Draw 2 extra cards on turn 1.' },
  vajra:        { name: 'Vajra', icon: 'bolt', rarity: 'common',
                  text: 'Start each combat with 1 Strength.' },
  oddlySmooth:  { name: 'Oddly Smooth Stone', icon: 'gem', rarity: 'common',
                  text: 'Start each combat with 1 Dexterity.' },
  lantern:      { name: 'Lantern', icon: 'lantern', rarity: 'common',
                  text: 'Gain 1 extra Energy on turn 1.' },
  strawberry:   { name: 'Strawberry', icon: 'berry', rarity: 'common',
                  text: 'Raise Max HP by 7.' },
  bronzeScales: { name: 'Bronze Scales', icon: 'scale', rarity: 'common',
                  text: 'Start each combat with 3 Thorns.' },
  goldenIdol:   { name: 'Golden Idol', icon: 'idol', rarity: 'uncommon',
                  text: 'Gain 25% more Gold from combats.' },
  meatOnBone:   { name: 'Meat on the Bone', icon: 'meat', rarity: 'uncommon',
                  text: 'If you end combat at or below half HP, heal 12.' },
  iceCream:     { name: 'Ice Cream', icon: 'gem', rarity: 'rare',
                  text: 'Energy is conserved between turns.' },
  sozu:         { name: 'Sozu', icon: 'flask', rarity: 'boss',
                  text: 'Gain 1 Energy each turn. You can no longer obtain potions.' },
  cursedKey:    { name: 'Cursed Key', icon: 'key', rarity: 'boss',
                  text: 'Gain 1 Energy each turn.' },
  coffeeDripper:{ name: 'Coffee Dripper', icon: 'cup', rarity: 'boss',
                  text: 'Gain 1 Energy each turn. Rest sites no longer heal.' },
};

export const POTION_DEFS = {
  fire:     { name: 'Fire Potion', icon: 'flame', color: '#ff7a3c', target: 'enemy', text: 'Deal 20 damage.' },
  block:    { name: 'Block Potion', icon: 'shield', color: '#57b8e6', target: 'self', text: 'Gain 12 Block.' },
  energy:   { name: 'Energy Potion', icon: 'bolt', color: '#f2c14e', target: 'self', text: 'Gain 2 Energy.' },
  swift:    { name: 'Swift Potion', icon: 'wind', color: '#7ee08a', target: 'self', text: 'Draw 3 cards.' },
  strength: { name: 'Strength Potion', icon: 'sword', color: '#e65757', target: 'self', text: 'Gain 2 Strength.' },
  poison:   { name: 'Poison Potion', icon: 'venom', color: '#9be15d', target: 'enemy', text: 'Apply 6 Poison.' },
  regen:    { name: 'Regen Potion', icon: 'heart', color: '#ff8fab', target: 'self', text: 'Heal 12 HP.' },
};

export const EVENTS = [
  {
    id: 'shrine', title: 'The Ember Shrine',
    body: 'A cracked shrine smoulders at the path\u2019s edge. Its coals whisper of power, for a price in blood.',
    choices: [
      { label: 'Offer blood', hint: 'Lose 8 HP. Gain a random relic.', fx: 'shrineRelic' },
      { label: 'Pray', hint: 'Heal 10 HP.', fx: 'heal10' },
      { label: 'Leave', hint: 'Nothing happens.', fx: 'none' },
    ],
  },
  {
    id: 'merchantGhost', title: 'The Ghost Merchant',
    body: 'A translucent peddler unfolds a blanket of impossible wares. "Gold for wonders, traveller. No refunds among the dead."',
    choices: [
      { label: 'Buy a mystery card', hint: 'Pay 50 Gold. Gain a random rare card.', fx: 'buyRare' },
      { label: 'Buy a potion', hint: 'Pay 30 Gold. Gain a random potion.', fx: 'buyPotion' },
      { label: 'Walk away', hint: 'Nothing happens.', fx: 'none' },
    ],
  },
  {
    id: 'forge', title: 'The Sunken Forge',
    body: 'An abandoned forge still holds its heat. You could rework one of your cards, or melt down a relic you no longer need...',
    choices: [
      { label: 'Upgrade a random card', hint: 'A random card in your deck is upgraded.', fx: 'upgradeRandom' },
      { label: 'Smelt gold from the slag', hint: 'Gain 75 Gold.', fx: 'gold75' },
      { label: 'Leave', hint: 'Nothing happens.', fx: 'none' },
    ],
  },
  {
    id: 'altar', title: 'The Forgotten Altar',
    body: 'Two bowls sit on the altar: one of clear water, one of black ichor. The inscription reads: CHOOSE, AND BE CHANGED.',
    choices: [
      { label: 'Drink the water', hint: 'Raise Max HP by 6 and heal 6.', fx: 'maxHp6' },
      { label: 'Drink the ichor', hint: 'Remove a random card from your deck. Gain 40 Gold.', fx: 'removeRandom' },
      { label: 'Refuse both', hint: 'Nothing happens.', fx: 'none' },
    ],
  },
  {
    id: 'library', title: 'The Ash Library',
    body: 'Shelves of burnt books. One volume survives, its pages warm to the touch. Reading it might teach you something \u2014 or cost you.',
    choices: [
      { label: 'Read the book', hint: 'Add a random uncommon card to your deck.', fx: 'gainUncommon' },
      { label: 'Rest among the stacks', hint: 'Heal 14 HP.', fx: 'heal14' },
      { label: 'Leave', hint: 'Nothing happens.', fx: 'none' },
    ],
  },
];

// Upgrade deltas: applied on top of base numbers when a card is upgraded.
export const UPGRADE_BONUS = {
  dmg: 3, aoe: 3, block: 3, poison: 2, poisonAll: 2, heal: 3, weak: 1, vuln: 1,
  strength: 1, dexterity: 1, thorns: 1, reaper: 3, poisonBurst: 1,
};
