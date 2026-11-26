# AURORA RUN — Fjord Courier

[![Best Flight Game](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![Rank](https://make.fun/badge/best-flight-game-20261126-0057/top234/best-flight-game-20261126-0057-entry-v3/rank.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![Reward](https://make.fun/badge/best-flight-game-20261126-0057/top234/best-flight-game-20261126-0057-entry-v3/reward.svg)](https://make.fun/c/best-flight-game-20261126-0057)

A night cargo flight game for the make.fun **best flight game** competition.
You fly the twin-prop cargo plane **Kittiwake** through an Arctic fjord under
the aurora borealis, delivering supplies to a research station. High-contrast
night palette, a real lit instrument panel, and three different jobs for one
plane — all rendered in Canvas 2D with a hand-built 3D projection. No
libraries, no network requests, no audio files (all sound is synthesized
WebAudio).

## The three missions

1. **FJORD SLALOM** — thread 6 glowing gates down the fjord. Dead-centre
   passes pay extra; the clock is running.
2. **SUPPLY DROP** — three crates for the research station. Drop inside the
   lit circle, low and slow; the wind drifts the chute.
3. **NIGHT LANDING** — bring her home onto the lit strip. Flaps down, gear
   down, gentle as snow. A hard or fast touchdown damages the hull.

Fuel and hull are the whole job: throttle and turn discipline decide whether
a sortie ends in a score or in the snow. A crosswind with slow gusts pushes
the nose on every approach.

## Controls

| Key | Action |
| --- | --- |
| W / S or ↑ / ↓ | Throttle up / down |
| I / K | Pitch up / down |
| A / D or ← / → | Roll left / right |
| Q / E | Rudder |
| F | Flaps |
| G | Landing gear |
| B | Brakes (hold on rollout) |
| Space | Drop a crate (supply mission) |
| C | Chase / cockpit camera |
| P | Pause |
| R | Restart the mission |
| M | Back to the mission menu |
| 1 / 2 / 3 | Pick a mission (menu) |

Mouse: click a mission card on the menu.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Deterministic screenshots: `?shot=cover`, `?shot=rings`, `?shot=drop`,
`?shot=landing` (fixed seed, fixed clock — the same URL always renders the
same frame).

## How it is built

One clear job per file under `game/src/`:

- `gameConfig.js` — every tunable number (plane, wind, palette, missions)
- `seededRandom.js` — deterministic RNG and noise (no `Math.random` in game)
- `fjordTerrain.js` — the seeded fjord: ridges, water, frozen lake, pines, station, runway
- `kittiwakePlane.js` — the plane's state and its built-up 3D airframe
- `flightModel.js` — throttle, lift, stall, wind, fuel, touchdown and crash rules
- `keyboardInput.js` — keyboard + mouse, held keys and edge-triggered actions
- `skyRenderer.js` — night sky, stars, moon and aurora ribbons
- `sceneRenderer.js` — camera, projection, terrain, runway, station, rings, crates, plane
- `instrumentPanel.js` — HUD (ALT / SPD / HDG), glowing dials, compass, cockpit panel
- `missionDirector.js` — the three mission state machines and scoring
- `engineAudio.js` — synthesized engine, wind, chimes and thuds (WebAudio)
- `shotScenes.js` — the four deterministic screenshot poses
- `auroraGame.js` — main loop, menu / flying / paused / over screens

## License

MIT — see `LICENSE`.
