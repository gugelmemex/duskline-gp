# DUSKLINE GP — a sunset coast grand prix

![Cover: mid-race on the coast at dusk, chasing the teal car](screenshots/1-cover.jpg)

An original pseudo-3D racing game built for a [make.fun](https://make.fun/c/best-racing-game-20261202-2000) bounty. Three laps of a sunset coastal circuit against seven rival cars: drift to charge your nitro, boost the straights, and mind the centrifugal push on the long sweepers.

## Play

Serve the folder statically and open `game/index.html` in a desktop browser — everything is offline, no build step:

```
node serve.ts --port 8124
# open http://localhost:8124
```

## Controls

- **Arrows / WASD** — steer, accelerate, brake
- **Space** — drift (hold while steering; charges nitro and smokes the tyres)
- **Shift** — spend nitro on boost
- **P / Esc** — pause
- **Enter / click** — start, restart

## What's inside

- A segment-ribbon road engine with eased curves and hills, sunset fog, and a checkered start/finish line (`game/src/world.js`, `game/src/render.js`)
- Seven rival cars with traffic sense and gentle rubber-banding, live positions P1–P8
- A full race structure: countdown, 3 laps, lap/best/total timing, results board
- HUD with speedometer, lap counter, live minimap with every car plotted, and a nitro meter
- Procedural art throughout (palms, chevron boards, billboards, liveries) and WebAudio-synthesised engine, drift, and jingle sounds — no audio or image assets
- Deterministic screenshot scenes (`?shot=cover|title|play|end&seed=N`) driven by the game's own autopilot

## Layout

- `main.ts` — the handoff program: copies `game/` and `screenshots/` to the output and writes the dossier
- `game/` — the game itself, plain static files
- `screenshots/` — four real renders of the game; the first is the cover

MIT licensed.
