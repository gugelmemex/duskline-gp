// The screenshot scenes behind ?shot=cover|title|play|end. Each one drives the real race
// forward from a fresh world with the autopilot at the wheel, so the frame is what a real
// race looks like at that moment and the same seed always gives the same frame.
import { STEP } from './config.js';
import { autopilotControl } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 7;
const COVER_SECONDS = 16;
const PLAY_LIMIT_SECONDS = 75;
const END_LIMIT_SECONDS = 300;

/** Run the race under the autopilot for `seconds` of game time (through the countdown first). */
function drive(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, autopilotControl(world.state), false);
    if (world.state.phase === 'finished') break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best lap
 * to show. Any name other than play or end is the cover moment; title is its own scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, null, true);
    return { screen: SCREEN_TITLE, best: 15.204 };
  }
  if (name === 'end') {
    drive(world, END_LIMIT_SECONDS);
    return { screen: SCREEN_OVER, best: world.state.bestLap };
  }
  if (name === 'play') {
    // Drive on until the autopilot is caught mid-drift with smoke in the air — the shot
    // that proves the drift system — or until the limit, whichever comes first.
    let driven = 0;
    while (driven < PLAY_LIMIT_SECONDS) {
      drive(world, 0.5);
      driven += 0.5;
      if (world.state.drifting && world.state.particles.length >= 4) break;
      if (world.state.phase === 'finished') break;
    }
    return { screen: SCREEN_PLAY, best: world.state.bestLap };
  }
  drive(world, COVER_SECONDS);
  return { screen: SCREEN_PLAY, best: world.state.bestLap };
}
