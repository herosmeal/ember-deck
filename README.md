# ember-deck

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/herosmeal/ember-deck/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/herosmeal/ember-deck/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**Ember Deck** is a complete roguelike deckbuilder in a single static page — no build step, no assets, no network requests. You are the Ember Knight, climbing the 16-floor Ashen Spire to slay the Ember Heart. Every run is fully determined by its seed: the branching map, encounters, card rewards and shuffles all flow from one seeded RNG, so a seed is a shareable, replayable challenge.

**The climb.** A braided node map (battles, elites, campfires, shops, mystery events, treasure, and the boss at the summit) with placement rules — gentle first floor, a rest before the boss, guaranteed elites and shops. Choose your route, weigh risk against reward, and live with permadeath.

**The combat.** Turn-based card battles against 13 enemy types with visible intents (attack / multi-hit / block / buff / debuff / poison). Energy, a fanned hand, draw / discard / exhaust piles with reshuffling, Block that expires each turn, and a full status system: Poison (ticks through Block), Weak, Vulnerable, Strength, Dexterity, Thorns. Damage numbers on cards update live with your Strength and upgrades.

**The build.** 38 cards across common / uncommon / rare — multi-hit flurries, poison-doubling Catalyst, Barricade, Emberheart Form, Juggernaut, Reaper and more — offered 1-of-3 after every fight. 14 relics with real hooks (extra energy, conserved energy, heal-on-kill, thorns…), 7 potions in a 3-slot belt, campfires that heal or upgrade a card, shops that sell cards / potions / relics and card removal, and 5 branching events. Card upgrades, gold economy, escalating enemy scaling, elite and boss fights, victory/defeat screens with run stats.

**Controls.** Mouse: click cards to play them (targeted cards then ask for an enemy), click map nodes, potions, piles and buttons; hover for relic/potion tooltips. Keyboard: `1`–`9` play cards, `Enter` ends the turn, `D` views your deck, `Esc` cancels, `M` mutes. Synthesized WebAudio sound effects throughout — every visual is drawn with canvas vector art, every sound is generated.

Deterministic screenshot scenes for the dossier: `?shot=start|play|map|end&seed=1`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=k2gx7yjv&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
