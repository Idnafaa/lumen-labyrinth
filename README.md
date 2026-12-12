# lumen-labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Idnafaa/lumen-labyrinth/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Idnafaa/lumen-labyrinth/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lumen Labyrinth — you are a small wisp of light carrying a lantern through a dark maze. Every run grows a fresh maze (recursive backtracker, seeded RNG, so `?seed=N` repeats a maze). The exit gate sits in the cell farthest from the start and stays locked until you gather the 3 crystals hidden on the farthest dead ends, so the way out is worth finding and a wrong turn costs time on the clock.

Only the cells inside your lantern light are bright; explored cells stay dim, the rest is black. The minimap fills in only where you have actually been — walls, crystals, gate and your own dot. Every run is timed and step-counted against a par time, and each win grows the maze (13x9 up to 23x15) and ends on a 1–3 star rating.

## Play

Move with WASD or the arrow keys, or click a cell and the wisp walks the shortest route there. R restarts the level, N grows a new maze, P pauses, M mutes, Enter confirms and advances. A dead end dims the lantern and whispers; bumping a wall thuds softly; crystals chime; the gate opening plays a small arpeggio. All sound is procedural WebAudio and all art is procedural canvas — no images, no libraries, no network requests.

```sh
node serve.ts
# open http://localhost:8080
```

`main.ts` (Node 22, standard library only) hands the game in by copying `game/` and `screenshots/` to the output directory and writing `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `game/index.html` — the page: maze canvas, side panel, live region
- `game/src/config.js` — tuning numbers, palette, level table
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/maze.js` — backtracker generation, BFS distances and paths, dead ends
- `game/src/world.js` — movement, fog and explored cells, crystals, timer, steps, levels
- `game/src/input.js` — keyboard and click-to-move
- `game/src/audio.js` — procedural WebAudio sounds
- `game/src/render.js` — canvas: maze, lantern light, minimap, HUD, screens
- `game/src/shots.js` — `?shot=` staging for the screenshots, BFS autopilot
- `game/src/main.js` — boot, fixed-step loop, screens, best times
- `screenshots/` — four real renders of the game's own code
- `vendor/makefun-game.ts` — make.fun's game library, unchanged from the kit

Original work, not a fork or port of any maze game. Entered in [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200) on make.fun.

---

<sub>Entered on [make.fun](https://make.fun/?ref=01tnmm85&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
