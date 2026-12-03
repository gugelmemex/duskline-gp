// The world: a ribbon of road segments over a sunset coast, the player's car, seven rivals,
// and the race itself — countdown, laps, positions, timing. Everything advances in fixed
// steps and nothing here knows about the canvas: the renderer reads the state, the loop in
// main.js feeds it controls.
import { CAR, LIVERIES, NITRO, RACE, ROAD } from './config.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_CRASH = 4;
export const EVENT_COUNT = 8;

const SEG = ROAD.segmentLength;

function easeIn(a, b, t) {
  return a + (b - a) * t * t;
}
function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** Build the whole track once: straights, curves and hills as eased pieces, palms and boards placed with the seeded random. */
function buildTrack(random) {
  const segments = [];
  let lastY = 0;

  function addSegment(curve, y) {
    const index = segments.length;
    segments.push({
      index,
      curve,
      p1: { world: { y: lastY, z: index * SEG }, camera: {}, screen: {} },
      p2: { world: { y, z: (index + 1) * SEG }, camera: {}, screen: {} },
      sprites: [],
      cars: [],
      band: Math.floor(index / ROAD.rumbleLength) % 2,
      isStart: index <= 1,
      fog: 0,
      clip: 0,
    });
    lastY = y;
  }

  function addRoad(enter, hold, leave, curve, dy) {
    const startY = lastY;
    const endY = startY + dy * SEG * 0.01 * 10;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n += 1) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n += 1) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n += 1) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }

  const straight = (n) => addRoad(n, n, n, 0, 0);
  // The lap: a coastal grand tour — gentle opener, a climbing S, one hard downhill right,
  // and a long final straight back to the line.
  straight(8);
  addRoad(25, 25, 25, 2, 14);
  straight(5);
  addRoad(30, 30, 30, -4, -6);
  straight(4);
  addRoad(18, 18, 18, 4, 18);
  addRoad(18, 18, 18, -4, -26);
  addRoad(20, 20, 20, 0, 32);
  addRoad(22, 22, 22, 6, -20);
  straight(6);
  addRoad(28, 28, 28, -2, 8);
  addRoad(20, 20, 20, 3, -12);
  straight(10);

  // Close the loop smoothly: the last segment must meet the first at the same height.
  const firstY = segments[0].p1.world.y;
  for (const segment of segments) {
    segment.p1.world.y -= firstY;
    segment.p2.world.y -= firstY;
  }

  // Roadside dressing: palms scattered on both shoulders, chevron boards on the outside of
  // the hard corners, billboards along the straights, flag poles on the start line.
  for (let i = 4; i < segments.length; i += 1) {
    const segment = segments[i];
    if (Math.abs(segment.curve) >= 4 && i % 6 === 0) {
      segment.sprites.push({ type: 'sign', offset: segment.curve > 0 ? -1.5 : 1.5 });
    }
    if (i % 47 === 12) segment.sprites.push({ type: 'board', offset: i % 94 === 12 ? 2.7 : -2.7 });
    if (i % 2 === 0 && random() < 0.62) {
      segment.sprites.push({ type: 'palm', offset: (1.7 + random() * 1.6) * (random() < 0.5 ? -1 : 1) });
    }
    if (i % 9 === 4 && random() < 0.4) {
      segment.sprites.push({ type: 'palm', offset: (2.4 + random() * 1.8) * (random() < 0.5 ? -1 : 1) });
    }
  }
  segments[0].sprites.push({ type: 'flag', offset: -1.3 }, { type: 'flag', offset: 1.3 });

  // The minimap outline: a stylised closed circuit, one point per segment in order, its
  // radius swelling a little at the corners so the map hints at the track's character.
  const count = segments.length;
  const radii = segments.map((segment) => 1 + clamp(segment.curve, -6, 6) * 0.05);
  const outline = segments.map((segment, i) => {
    let r = 0;
    for (let k = -2; k <= 2; k += 1) r += radii[(i + k + count) % count];
    r /= 5;
    const theta = (i / count) * Math.PI * 2 - Math.PI / 2;
    return {
      x: 0.5 + Math.cos(theta) * 0.46 * r,
      y: 0.5 + Math.sin(theta) * 0.44 * r,
    };
  });

  return { segments, outline, trackLength: segments.length * SEG };
}

/** The autopilot's controls: follow the road's curve a moment ahead, drift the hard corners, boost the straights. */
export function autopilotControl(state) {
  const lookAheadZ = state.playerZ + state.speed * 1.05 + 500;
  const ahead = state.segments[Math.floor(lookAheadZ / SEG) % state.segments.length];
  const here = state.segments[state.playerSegmentIndex];
  const targetX = clamp(-ahead.curve * 0.4, -0.72, 0.72);
  const steer = clamp((targetX - state.playerX) * 2.6, -1, 1);
  const hardCurve = Math.abs(here.curve) >= 4 || Math.abs(ahead.curve) >= 4;
  return {
    steer,
    accel: true,
    brake: Math.abs(ahead.curve) >= 6 && state.speed > CAR.maxSpeed * 0.82,
    drift: hardCurve && state.speed > CAR.maxSpeed * 0.5 && Math.abs(steer) > 0.35,
    nitro: state.nitro > 55 && Math.abs(ahead.curve) <= 1,
  };
}

export function createWorld(random) {
  const { segments, outline, trackLength } = buildTrack(random);

  const state = {
    segments,
    outline,
    trackLength,
    playerZ: 0,
    playerY: 0,
    playerX: 0,
    playerSegmentIndex: 0,
    speed: 0,
    speedPercent: 0,
    dist: 0,
    lap: 1,
    position: RACE.rivals + 1,
    finalPosition: 0,
    phase: 'countdown',
    countdown: RACE.countdown,
    raceTime: 0,
    lapTime: 0,
    lastLap: 0,
    bestLap: 0,
    lapTimes: [],
    nitro: NITRO.startCharge,
    drifting: false,
    boosting: false,
    lastSteer: 0,
    offRoad: false,
    finalLapFlash: 0,
    cars: [],
    particles: [],
  };

  let lapStartTime = 0;
  let lastCountWhole = Math.ceil(RACE.countdown);
  let crashCooldown = 0;
  let smokeTimer = 0;

  function findSegment(z) {
    return segments[Math.floor(z / SEG) % segments.length];
  }

  function reset() {
    for (const segment of segments) segment.cars.length = 0;
    state.playerZ = 0;
    state.playerY = segments[0].p1.world.y;
    state.playerX = 0;
    state.playerSegmentIndex = 0;
    state.speed = 0;
    state.speedPercent = 0;
    state.dist = 0;
    state.lap = 1;
    state.position = RACE.rivals + 1;
    state.finalPosition = 0;
    state.phase = 'countdown';
    state.countdown = RACE.countdown;
    state.raceTime = 0;
    state.lapTime = 0;
    state.lastLap = 0;
    state.bestLap = 0;
    state.lapTimes = [];
    state.nitro = NITRO.startCharge;
    state.drifting = false;
    state.boosting = false;
    state.offRoad = false;
    state.finalLapFlash = 0;
    state.particles = [];
    lapStartTime = 0;
    lastCountWhole = Math.ceil(RACE.countdown);
    crashCooldown = 0;
    smokeTimer = 0;
    state.cars = [];
    for (let i = 0; i < RACE.rivals; i += 1) {
      const car = {
        livery: i + 1,
        name: LIVERIES[i + 1].name,
        dist: RACE.gridSpacing * (i + 1) + (i % 2) * 180,
        z: 0,
        offset: (i % 2 === 0 ? -0.42 : 0.42) + (random() - 0.5) * 0.2,
        speed: 0,
        baseFactor: 0.86 + random() * 0.1,
        segmentIndex: 0,
      };
      car.z = car.dist % trackLength;
      car.segmentIndex = Math.floor(car.z / SEG) % segments.length;
      segments[car.segmentIndex].cars.push(car);
      state.cars.push(car);
    }
  }

  function updateCars(dt) {
    for (const car of state.cars) {
      // Rubber-banding keeps the pack honest: a rival far behind hurries, one far ahead eases.
      const gap = state.dist - car.dist;
      const factor = car.baseFactor + clamp(gap / 90000, -0.05, 0.09);
      let target = CAR.maxSpeed * factor;
      // Traffic sense: a car close ahead in the same lane means lift and step aside.
      const aheadZ = car.z + SEG * 2.2;
      for (const other of state.cars) {
        if (other === car) continue;
        let dz = other.z - car.z;
        if (dz < -trackLength / 2) dz += trackLength;
        if (dz > 0 && dz < SEG * 2.2 && Math.abs(other.offset - car.offset) < 0.5) {
          target = Math.min(target, other.speed * 0.985);
          car.offset = clamp(car.offset + (car.offset <= other.offset ? -1 : 1) * dt * 1.1, -0.86, 0.86);
        }
      }
      let playerDz = state.playerZ - car.z;
      if (playerDz < -trackLength / 2) playerDz += trackLength;
      if (playerDz > 0 && playerDz < SEG * 2.2 && Math.abs(state.playerX - car.offset) < 0.5 && state.phase === 'racing') {
        target = Math.min(target, state.speed * 0.99);
        car.offset = clamp(car.offset + (car.offset <= state.playerX ? -1 : 1) * dt * 1.3, -0.86, 0.86);
      }
      void aheadZ;
      car.speed += clamp(target - car.speed, -6000 * dt, 1500 * dt);
      car.dist += car.speed * dt;
      car.z = car.dist % trackLength;
      const newIndex = Math.floor(car.z / SEG) % segments.length;
      if (newIndex !== car.segmentIndex) {
        const old = segments[car.segmentIndex].cars;
        const at = old.indexOf(car);
        if (at >= 0) old.splice(at, 1);
        segments[newIndex].cars.push(car);
        car.segmentIndex = newIndex;
      }
    }
  }

  function step(dt, control, attract) {
    let events = 0;
    if (state.phase === 'finished') return events;
    if (attract) {
      control = autopilotControl(state);
      // The title screen's attract drive never ends: skip the countdown, and when the
      // demo car completes the race distance, quietly start its lap count over.
      if (state.phase === 'countdown') state.phase = 'racing';
    }

    if (state.phase === 'countdown') {
      state.countdown -= dt;
      const whole = Math.ceil(state.countdown);
      if (whole !== lastCountWhole && whole >= 0) {
        lastCountWhole = whole;
        events |= EVENT_COUNT;
      }
      if (state.countdown <= 0) {
        state.phase = 'racing';
        lapStartTime = 0;
      }
      return events;
    }

    state.raceTime += dt;
    state.lapTime = state.raceTime - lapStartTime;
    if (state.finalLapFlash > 0) state.finalLapFlash -= dt;
    if (crashCooldown > 0) crashCooldown -= dt;

    const playerSegment = findSegment(state.playerZ);
    state.playerSegmentIndex = playerSegment.index;
    const curve = playerSegment.curve;
    state.speedPercent = state.speed / CAR.maxSpeed;

    // Steering, then the road's own push: centrifugal force throws the car wide on curves.
    state.lastSteer = control.steer;
    state.drifting = control.drift && control.steer !== 0 && state.speedPercent > 0.36;
    const steerRate = state.drifting ? CAR.driftSteerRate : CAR.steerRate;
    const steerDx = dt * steerRate * state.speedPercent;
    state.playerX += control.steer * steerDx;
    state.playerX -= dt * state.speedPercent * curve * ROAD.centrifugal * 1.85;
    if (state.drifting) {
      state.playerX += control.steer * dt * CAR.driftSlide * state.speedPercent * 0.5;
      state.nitro = Math.min(NITRO.capacity, state.nitro + NITRO.gainPerSecond * dt);
      smokeTimer -= dt;
      if (smokeTimer <= 0) {
        smokeTimer = 0.03;
        state.particles.push({
          z: (state.playerZ - 60 + trackLength) % trackLength,
          x: state.playerX + (random() - 0.5) * 0.3,
          age: 0,
          life: 0.85 + random() * 0.4,
        });
      }
    }

    // Nitro boost: a higher ceiling and a harder shove, paid for from the drift meter.
    state.boosting = control.nitro && state.nitro > 0.5;
    if (state.boosting) state.nitro = Math.max(0, state.nitro - NITRO.drainPerSecond * dt);
    const topSpeed = state.boosting ? CAR.boostSpeed : CAR.maxSpeed;

    if (control.accel) state.speed += (state.boosting ? CAR.boostAccel : CAR.accel) * dt;
    else if (control.brake) state.speed += CAR.braking * dt;
    else state.speed += CAR.decel * dt;
    state.offRoad = Math.abs(state.playerX) > 1;
    if (state.offRoad && state.speed > CAR.offRoadLimit) state.speed += CAR.offRoadDecel * dt;
    if (state.speed > topSpeed) state.speed = Math.max(topSpeed, state.speed + CAR.decel * 3 * dt);
    state.speed = clamp(state.speed, 0, CAR.boostSpeed);

    // Rival contact: trade paint and speed, and get shoved toward the gap.
    for (const near of [playerSegment, segments[(playerSegment.index + 1) % segments.length]]) {
      for (const car of near.cars) {
        let dz = car.z - state.playerZ;
        if (dz < -trackLength / 2) dz += trackLength;
        if (dz > trackLength / 2) dz -= trackLength;
        if (Math.abs(dz) < SEG * 1.15 && Math.abs(car.offset - state.playerX) < 0.58) {
          if (state.speed > car.speed) state.speed = car.speed * 0.94;
          state.playerX += (state.playerX <= car.offset ? -1 : 1) * dt * 5;
          if (crashCooldown <= 0) {
            events |= EVENT_CRASH;
            crashCooldown = 0.5;
          }
        }
      }
    }

    state.playerX = clamp(state.playerX, -2.6, 2.6);
    state.dist += state.speed * dt;
    state.playerZ = state.dist % trackLength;
    const segNow = findSegment(state.playerZ);
    const percent = (state.playerZ % SEG) / SEG;
    state.playerY = segNow.p1.world.y + (segNow.p2.world.y - segNow.p1.world.y) * percent;
    state.playerSegmentIndex = segNow.index;

    // Lap bookkeeping: crossing the line banks the lap time and may end the race.
    const lapIndex = Math.floor(state.dist / trackLength);
    if (lapIndex >= state.lap) {
      if (attract) {
        state.lap = lapIndex + 1;
        lapStartTime = state.raceTime;
        if (state.lap > RACE.laps) {
          state.dist -= trackLength * RACE.laps;
          state.lap = 1;
        }
      } else if (lapIndex >= RACE.laps) {
        const done = state.raceTime - lapStartTime;
        state.lapTimes.push(done);
        state.lastLap = done;
        if (state.bestLap === 0 || done < state.bestLap) state.bestLap = done;
        state.phase = 'finished';
        state.finalPosition = state.position;
        events |= EVENT_FINISH;
      } else {
        const done = state.raceTime - lapStartTime;
        state.lapTimes.push(done);
        state.lastLap = done;
        if (state.bestLap === 0 || done < state.bestLap) state.bestLap = done;
        lapStartTime = state.raceTime;
        state.lap = lapIndex + 1;
        events |= EVENT_LAP;
        if (state.lap === RACE.laps) state.finalLapFlash = 2.2;
      }
    }

    updateCars(dt);

    let ahead = 0;
    for (const car of state.cars) if (car.dist > state.dist) ahead += 1;
    state.position = ahead + 1;

    // Smoke drifts back and thins out.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const particle = state.particles[i];
      particle.age += dt;
      if (particle.age >= particle.life) state.particles.splice(i, 1);
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
