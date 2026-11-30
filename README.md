# Ember Isle — a tiny island survival game

[![Ember Isle](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/yamamoto78/ember-isle-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/yamamoto78/ember-isle-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete 2D top-down survival game that runs offline in a desktop browser
from static files. You wake on a small island with nothing but a stick.

**Gather by day.** Chop pines for wood, mine rocks for stone, pick berries
from bushes. Everything regrows at dawn.

**Build to survive.** A campfire (5 wood, 3 stone) lights the night and keeps
wolves circling outside its glow — feed it wood to keep it burning. A shelter
(8 wood, 4 stone) slowly heals you while you rest nearby.

**Survive the night.** Hunger drains through the day; eat berries — or the
meat of a wolf you drove off — to stay fed. When hunger hits zero, your health
follows. Wolves hunt after dark; swing your stick to drive them off.

The island runs on a day/night cycle with a sun-and-moon clock, drifting
clouds, stars and fireflies after dark, and a campfire that flickers against
the night.

## Controls

- **WASD / Arrows** — move
- **E** — gather (hold near a tree, rock or bush); refuel a campfire
- **Click / Space** — swing your stick (also chops a nearby node)
- **F** — eat a berry (+25 food) · **G** — eat meat (+45 food)
- **B** — build a campfire · **N** — build a shelter
- **P** — pause · **R** — restart · **M** — mute

## Play

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome — for example `node serve.ts` from the kit, or `python3 -m http.server`
inside `game/`. No build step, no network requests, no dependencies.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
into `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the
vendored make.fun library in `vendor/makefun-game.ts`.
