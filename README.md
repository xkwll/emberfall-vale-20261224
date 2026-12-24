# Emberfall Vale

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/xkwll/emberfall-vale-20261224/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/xkwll/emberfall-vale-20261224/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An original open-world browser game: cross a 4800×4800 valley of **5 biomes**
(Emberfall Meadows, Pinewood, Sunspire Desert, Frostpeak Snowfield, Ember
Coast) on foot and on your ember steed, following the ember road through
**6 named landmarks** — Emberfall Village, Willowford, Pinewatch Camp,
Sunspire Oasis, Frostpeak Gate and the Cinder Throne.

## What's inside (counted from the game itself)

- **8-quest story chain** — talk, collect, defeat, deliver and reach
  objectives with a quest tracker, marker beam, compass bearing and map route
- **40 ember shards**, **12 named vista viewpoints**, **10 chests**,
  **6 fast-travel shrines** (discover, then click on the map)
- **4 enemy kinds** — meadow slimes, Pinewood wolves, ember wraiths and the
  boss, the Cinder Warden (telegraphed slam, wraith summons, enrage)
- **8 named townsfolk** with dialogue, quest markers and daily wanderings
- Sword + bow combat with dash, stamina, sprint, potions, XP levels and
  three-way upgrade choices (vitality / damage / speed)
- Summonable **ember steed** mount for fast road travel
- Full **day cycle** (dawn gold, noon, dusk ember, night with lit windows and
  lamps), biome weather (rain, snow, sand, ash), river with two bridges,
  minimap + full parchment map, pause, death/respawn, win screen
- Synthesized WebAudio music and sound effects — no audio files
- Progress saved to `localStorage`; **demo ride** autoplay (`?demo=1` or T)

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Move |
| Shift | Sprint (stamina) |
| Space | Dash |
| Mouse | Aim |
| Left click / J | Sword |
| Right click / K | Bow |
| R | Summon / mount / dismount ember steed |
| E | Talk, open chest, advance dialogue |
| Q | Drink potion |
| M | Full map + shrine fast-travel |
| Esc / P | Pause |
| T | Demo ride toggle |
| N | Mute |

## Run it

Static files, no build step, no network: serve `game/` with any static
server, or from this folder:

```sh
node serve.ts        # then open the printed localhost address
```

## Source layout

One clear job per file under `game/`:

- `index.html` + `css/ui.css` — page shell
- `js/world-gen.js` — biomes, landmarks, roads, river, props, collectibles
- `js/terrain-render.js` — pre-painted terrain, props, day-cycle lighting
- `js/player.js` — movement, mount, combat, particles, XP/upgrades
- `js/quests.js` — the eight-quest chain and its rewards
- `js/npcs-enemies.js` — townsfolk dialogue, enemy AI, the Cinder Warden
- `js/minimap.js` — minimap, full map, compass strip
- `js/audio.js` — synthesized music and SFX
- `js/main.js` — loop, camera, HUD, menus, weather, saving, demo mode

MIT licensed. All art is drawn in code on canvas; all names, places and
music are original to this game.
