// DUSKLINE GP — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The road is a ribbon of segments; the camera flies a fixed height above it. */
export const ROAD = {
  segmentLength: 200,
  rumbleLength: 3,
  width: 2100,
  lanes: 3,
  drawDistance: 190,
  cameraHeight: 1080,
  fieldOfView: 100,
  centrifugal: 0.32,
  fogDensity: 5,
};

/** Speeds are world units per second; maxSpeed is one segment per step, the classic cap. */
export const CAR = {
  maxSpeed: ROAD.segmentLength / STEP,
  boostSpeed: (ROAD.segmentLength / STEP) * 1.28,
  accel: 2600,
  boostAccel: 5200,
  braking: -8200,
  decel: -1100,
  offRoadDecel: -6400,
  offRoadLimit: (ROAD.segmentLength / STEP) / 4,
  steerRate: 2.35,
  driftSteerRate: 3.9,
  driftSlide: 1.55,
};

/** Display speed: the boost top speed reads as 328 km/h on the dash. */
export const SPEEDO_MAX = 328;

export const RACE = {
  laps: 3,
  rivals: 7,
  countdown: 3.2,
  gridSpacing: 620,
};

/** Nitro is earned by drifting and spent on boost. */
export const NITRO = {
  capacity: 100,
  startCharge: 35,
  gainPerSecond: 34,
  drainPerSecond: 38,
};

/** Sunset palette: indigo sky down to a burnt-orange horizon, dusky asphalt, cream lines. */
export const PALETTE = {
  skyTop: '#171d3d',
  skyMid: '#4a2c5a',
  skyLow: '#b8492f',
  horizon: '#e8893b',
  sun: '#ffd9a0',
  sunGlow: 'rgba(255, 166, 77, 0.55)',
  mountainFar: '#33244d',
  mountainNear: '#241a38',
  sandLight: '#cf8150',
  sandDark: '#c4743f',
  rumbleLight: '#efe3cb',
  rumbleDark: '#a83c26',
  roadLight: '#423e4a',
  roadDark: '#3b3742',
  lane: '#f3e5bd',
  grassLine: '#8a4b2a',
  fog: '#e8893b',
  text: '#fdf6e9',
  muted: '#d8b48f',
  panel: 'rgba(16, 12, 28, 0.78)',
  accent: '#ffb347',
  nitro: '#57d7ff',
};

/** Player and rival liveries: the player is always the amber car. */
export const LIVERIES = [
  { body: '#f59e0b', cabin: '#78350f', name: 'YOU' },
  { body: '#38bdf8', cabin: '#0c4a6e', name: 'RIO' },
  { body: '#f43f5e', cabin: '#881337', name: 'VERA' },
  { body: '#a3e635', cabin: '#365314', name: 'KOBALT' },
  { body: '#e2e8f0', cabin: '#334155', name: 'IVORY' },
  { body: '#c084fc', cabin: '#581c87', name: 'MIRAGE' },
  { body: '#2dd4bf', cabin: '#134e4a', name: 'TIDAL' },
  { body: '#facc15', cabin: '#713f12', name: 'SOL' },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best lap is kept between visits (this browser only). */
export const BEST_KEY = 'duskline-gp.best-lap';
