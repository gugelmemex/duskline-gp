// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title (with the attract drive running
// behind it), racing, paused and the results board.
//
// ?seed=N fixes the track dressing. ?shot=cover|title|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_COUNT, EVENT_CRASH, EVENT_FINISH, EVENT_LAP } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best lap then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.ensure();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Race starting. Three laps.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.finish();
    audio.silence();
    const lap = world.state.bestLap;
    if (lap > 0 && (best === 0 || lap < best)) {
      best = lap;
      saveBest(best);
    }
    announce(`Finished. Position ${world.state.finalPosition} of 8.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.silence();
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
    if (actions & ACTION_CONFIRM) audio.ensure();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null, true);
      return;
    }
    const wasCountdown = world.state.phase === 'countdown';
    const events = world.step(STEP, input.control(), false);
    if (events & EVENT_COUNT) audio.count(false);
    if (wasCountdown && world.state.phase === 'racing') audio.count(true);
    if (events & EVENT_CRASH) audio.crash();
    if (events & EVENT_LAP) {
      audio.lap();
      announce(world.state.lap >= 3 ? 'Final lap.' : `Lap ${world.state.lap} of 3. Position ${world.state.position}.`);
    }
    if (events & EVENT_FINISH) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    if (screen !== SCREEN_OVER && screen !== SCREEN_PAUSED) audio.update(world.state, screen === SCREEN_PLAY);
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running race rather than letting it run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.silence();
      announce('Paused.');
    }
  });

  announce('Duskline Grand Prix. Press Enter or click to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
