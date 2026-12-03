// The renderer: a pseudo-3D projection of the road ribbon — sunset sky, sea-haze fog,
// palms and boards rushing past — plus the cars, the player's amber machine, and every
// screen the game shows (title, race HUD, pause, results). Pure canvas, all procedural.
import { CAR, FIELD, LIVERIES, PALETTE, RACE, ROAD, SPEEDO_MAX } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const W = FIELD.width;
const H = FIELD.height;
const CAMERA_DEPTH = 1 / Math.tan(((ROAD.fieldOfView / 2) * Math.PI) / 180);
const CAR_WORLD_WIDTH = 1180;
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function interp(a, b, t) {
  return a + (b - a) * t;
}
function fogAlpha(ratio) {
  return Math.pow(ratio, 2.2) * 0.88;
}

export function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds * 1000) % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

/** One projected point of the road: world -> camera -> screen. */
function project(point, cameraX, cameraY, cameraZ) {
  point.camera.x = (point.world.x || 0) - cameraX;
  point.camera.y = point.world.y - cameraY;
  point.camera.z = point.world.z - cameraZ;
  point.screen.scale = CAMERA_DEPTH / point.camera.z;
  point.screen.x = Math.round(W / 2 + (point.screen.scale * point.camera.x * W) / 2);
  point.screen.y = Math.round(H / 2 - (point.screen.scale * point.camera.y * H) / 2);
  point.screen.w = Math.round((point.screen.scale * ROAD.width * W) / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

/** A stylised rear view of a grand-tourer: fenders, cabin, spoiler, glowing tail strip. */
function drawCar(ctx, cx, bottom, width, livery, tilt, boosting, flicker) {
  const w = width;
  const h = width * 0.52;
  const top = bottom - h;
  ctx.save();
  ctx.translate(cx, bottom);
  ctx.rotate(tilt);
  ctx.translate(-cx, -bottom);
  // Ground shadow.
  ctx.fillStyle = 'rgba(10, 6, 18, 0.42)';
  ctx.beginPath();
  ctx.ellipse(cx, bottom - h * 0.03, w * 0.52, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#12100f';
  const wheelW = w * 0.13;
  const wheelH = h * 0.42;
  ctx.fillRect(cx - w * 0.5, bottom - wheelH, wheelW, wheelH);
  ctx.fillRect(cx + w * 0.5 - wheelW, bottom - wheelH, wheelW, wheelH);
  // Body.
  ctx.fillStyle = livery.body;
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.46, top + h * 0.3, w * 0.92, h * 0.62, w * 0.06);
  ctx.fill();
  // Rear haunches shading.
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.46, top + h * 0.62, w * 0.92, h * 0.3, w * 0.05);
  ctx.fill();
  // Cabin and rear glass.
  ctx.fillStyle = livery.cabin;
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.3, top + h * 0.02, w * 0.6, h * 0.36, w * 0.05);
  ctx.fill();
  ctx.fillStyle = 'rgba(190, 226, 255, 0.5)';
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.26, top + h * 0.08, w * 0.52, h * 0.16, w * 0.03);
  ctx.fill();
  // Spoiler.
  ctx.fillStyle = livery.cabin;
  ctx.fillRect(cx - w * 0.44, top + h * 0.24, w * 0.88, h * 0.055);
  ctx.fillRect(cx - w * 0.36, top + h * 0.29, w * 0.05, h * 0.12);
  ctx.fillRect(cx + w * 0.31, top + h * 0.29, w * 0.05, h * 0.12);
  // Tail light strip, lit at dusk.
  ctx.fillStyle = '#ff2d40';
  ctx.shadowColor = '#ff2d40';
  ctx.shadowBlur = w * 0.05;
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.38, top + h * 0.52, w * 0.76, h * 0.075, w * 0.03);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Exhausts, and nitro flame when boosting.
  ctx.fillStyle = '#2b2622';
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.2, bottom - h * 0.16, w * 0.11, h * 0.09, w * 0.02);
  ctx.roundRect(cx + w * 0.09, bottom - h * 0.16, w * 0.11, h * 0.09, w * 0.02);
  ctx.fill();
  if (boosting) {
    const flame = (0.75 + 0.25 * Math.sin(flicker * 41)) * h * 0.34;
    const grad = ctx.createLinearGradient(0, bottom, 0, bottom + flame);
    grad.addColorStop(0, 'rgba(140, 220, 255, 0.95)');
    grad.addColorStop(0.5, 'rgba(64, 140, 255, 0.75)');
    grad.addColorStop(1, 'rgba(64, 140, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.19, bottom - h * 0.13);
    ctx.lineTo(cx - w * 0.1, bottom - h * 0.13);
    ctx.lineTo(cx - w * 0.145, bottom + flame);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + w * 0.1, bottom - h * 0.13);
    ctx.lineTo(cx + w * 0.19, bottom - h * 0.13);
    ctx.lineTo(cx + w * 0.145, bottom + flame);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPalm(ctx, x, groundY, scale) {
  const h = scale * 2500 * (H / 2);
  if (h < 6) return;
  const w = h * 0.09;
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = Math.max(1, w);
  ctx.beginPath();
  ctx.moveTo(x, groundY);
  ctx.quadraticCurveTo(x + w * 1.6, groundY - h * 0.6, x + w * 3.2, groundY - h);
  ctx.stroke();
  const topX = x + w * 3.2;
  const topY = groundY - h;
  ctx.strokeStyle = '#17573a';
  ctx.lineWidth = Math.max(1, w * 0.55);
  for (let i = 0; i < 6; i += 1) {
    const angle = Math.PI * (0.08 + i * 0.17);
    const len = h * (0.34 + (i % 3) * 0.05);
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(angle) * len * 0.6,
      topY - Math.sin(angle) * len * 0.55,
      topX + Math.cos(angle) * len,
      topY - Math.sin(angle) * len * 0.25 + h * 0.1,
    );
    ctx.stroke();
  }
}

function drawSign(ctx, x, groundY, scale, direction) {
  const h = scale * 1500 * (H / 2);
  if (h < 8) return;
  ctx.fillStyle = '#3a3230';
  ctx.fillRect(x - h * 0.03, groundY - h * 0.55, h * 0.06, h * 0.55);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.roundRect(x - h * 0.3, groundY - h, h * 0.6, h * 0.5, h * 0.05);
  ctx.fill();
  ctx.strokeStyle = '#231708';
  ctx.lineWidth = Math.max(1, h * 0.07);
  ctx.lineCap = 'round';
  for (const row of [-0.82, -0.64]) {
    ctx.beginPath();
    if (direction > 0) {
      ctx.moveTo(x - h * 0.12, groundY + h * row + h * 0.12);
      ctx.lineTo(x + h * 0.1, groundY + h * row);
      ctx.lineTo(x - h * 0.12, groundY + h * row - h * 0.12);
    } else {
      ctx.moveTo(x + h * 0.12, groundY + h * row + h * 0.12);
      ctx.lineTo(x - h * 0.1, groundY + h * row);
      ctx.lineTo(x + h * 0.12, groundY + h * row - h * 0.12);
    }
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

function drawBoard(ctx, x, groundY, scale) {
  const h = scale * 2100 * (H / 2);
  if (h < 10) return;
  const w = h * 1.7;
  ctx.fillStyle = '#2e2622';
  ctx.fillRect(x - w * 0.36, groundY - h * 0.62, h * 0.06, h * 0.62);
  ctx.fillRect(x + w * 0.3, groundY - h * 0.62, h * 0.06, h * 0.62);
  const grad = ctx.createLinearGradient(x, groundY - h, x, groundY - h * 0.55);
  grad.addColorStop(0, '#2b2350');
  grad.addColorStop(1, '#8a3b2e');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, groundY - h, w, h * 0.45, h * 0.03);
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.font = `700 ${Math.round(h * 0.16)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DUSKLINE', x, groundY - h * 0.78);
}

function drawFlag(ctx, x, groundY, scale) {
  const h = scale * 1900 * (H / 2);
  if (h < 8) return;
  ctx.fillStyle = '#d8d2c4';
  ctx.fillRect(x, groundY - h, Math.max(1, h * 0.025), h);
  const cell = h * 0.055;
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#151312' : '#f5f2ea';
      ctx.fillRect(x + c * cell, groundY - h + r * cell, cell, cell);
    }
  }
}

export function createRenderer(canvas) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  let frame = 0;

  // Two fixed mountain ridges, drawn wide and scrolled slowly for parallax.
  function ridge(seedOffset, baseY, amp, color, scroll) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-40, H);
    const patternW = 640;
    const shift = -(scroll % patternW);
    for (let x = -patternW; x <= W + patternW; x += 80) {
      const t = (x + seedOffset) / patternW;
      const y = baseY - (Math.sin(t * 9.1) * 0.5 + Math.sin(t * 23.7) * 0.3 + Math.sin(t * 4.3) * 0.45) * amp - amp * 0.4;
      ctx.lineTo(x + shift, y);
    }
    ctx.lineTo(W + 40, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawSky(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, H * 0.66);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.45, PALETTE.skyMid);
    grad.addColorStop(0.78, PALETTE.skyLow);
    grad.addColorStop(1, PALETTE.horizon);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Early stars in the upper dark.
    ctx.fillStyle = 'rgba(255, 244, 214, 0.7)';
    for (let i = 0; i < 42; i += 1) {
      const sx = ((i * 173.3) % 1) * W + ((i * 97) % 61);
      const sy = ((i * 61.7) % 1) * H * 0.3;
      if (sy < H * 0.3) ctx.fillRect((i * 311) % W, sy, 2, 2);
      void sx;
    }
    // The low sun and its glow, a little right of centre.
    const sunX = W * 0.66;
    const sunY = H * 0.485;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 300);
    glow.addColorStop(0, PALETTE.sunGlow);
    glow.addColorStop(1, 'rgba(255, 166, 77, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 300, sunY - 300, 600, 600);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
    ctx.fill();
    ridge(120, H * 0.52, 66, PALETTE.mountainFar, state.dist * 0.012);
    ridge(420, H * 0.545, 44, PALETTE.mountainNear, state.dist * 0.03);
  }

  function drawSegment(seg) {
    const p1 = seg.p1.screen;
    const p2 = seg.p2.screen;
    const band = seg.band;
    // Shoulder sand across the whole width.
    ctx.fillStyle = band ? PALETTE.sandLight : PALETTE.sandDark;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    // Rumble strips.
    polygon(ctx, p1.x - p1.w * 1.24, p1.y, p1.x + p1.w * 1.24, p1.y, p2.x + p2.w * 1.24, p2.y, p2.x - p2.w * 1.24, p2.y, band ? PALETTE.rumbleLight : PALETTE.rumbleDark);
    // Asphalt.
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, band ? PALETTE.roadLight : PALETTE.roadDark);
    if (seg.isStart) {
      // The chequered start/finish line, four rows deep across the full width.
      for (let r = 0; r < 4; r += 1) {
        const t0 = r / 4;
        const t1 = (r + 1) / 4;
        const ya = interp(p1.y, p2.y, t0);
        const yb = interp(p1.y, p2.y, t1);
        const xa = interp(p1.x, p2.x, t0);
        const xb = interp(p1.x, p2.x, t1);
        const wa = interp(p1.w, p2.w, t0);
        const wb = interp(p1.w, p2.w, t1);
        for (let c = 0; c < 8; c += 1) {
          const u0 = -1 + (c / 8) * 2;
          const u1 = -1 + ((c + 1) / 8) * 2;
          polygon(
            ctx,
            xa + wa * u0, ya,
            xa + wa * u1, ya,
            xb + wb * u1, yb,
            xb + wb * u0, yb,
            (r + c) % 2 === 0 ? '#14120f' : '#f5f2ea',
          );
        }
      }
    } else if (band === 0) {
      // Lane dashes on alternate bands.
      for (const laneOffset of [-1 / 3, 1 / 3]) {
        const lw1 = p1.w * 0.016;
        const lw2 = p2.w * 0.016;
        polygon(ctx, p1.x + p1.w * laneOffset - lw1, p1.y, p1.x + p1.w * laneOffset + lw1, p1.y, p2.x + p2.w * laneOffset + lw2, p2.y, p2.x + p2.w * laneOffset - lw2, p2.y, PALETTE.lane);
      }
    }
    // Sunset haze swallowing the far road.
    if (seg.fog > 0.01) {
      ctx.globalAlpha = seg.fog;
      ctx.fillStyle = PALETTE.fog;
      ctx.fillRect(0, p2.y, W, p1.y - p2.y);
      ctx.globalAlpha = 1;
    }
  }

  function drawSprite(sprite, seg) {
    const scale = seg.p1.screen.scale;
    const destX = seg.p1.screen.x + (scale * sprite.offset * ROAD.width * W) / 2;
    const destY = seg.p1.screen.y;
    if (destX < -500 || destX > W + 500) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, seg.clip);
    ctx.clip();
    if (sprite.type === 'palm') drawPalm(ctx, destX, destY, scale);
    else if (sprite.type === 'sign') drawSign(ctx, destX, destY, scale, seg.curve > 0 ? 1 : -1);
    else if (sprite.type === 'board') drawBoard(ctx, destX, destY, scale);
    else if (sprite.type === 'flag') drawFlag(ctx, destX, destY, scale);
    ctx.restore();
  }

  function drawRival(car, seg) {
    const pct = (car.z % ROAD.segmentLength) / ROAD.segmentLength;
    const scale = interp(seg.p1.screen.scale, seg.p2.screen.scale, pct);
    const destX = interp(seg.p1.screen.x, seg.p2.screen.x, pct) + (scale * car.offset * ROAD.width * W) / 2;
    const destY = interp(seg.p1.screen.y, seg.p2.screen.y, pct);
    const width = (scale * CAR_WORLD_WIDTH * W) / 2;
    if (width < 3 || destX < -width || destX > W + width) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, seg.clip);
    ctx.clip();
    drawCar(ctx, destX, destY, width, LIVERIES[car.livery], 0, false, frame);
    ctx.restore();
  }

  function drawParticles(state, seg) {
    for (const particle of state.particles) {
      if (Math.floor(particle.z / ROAD.segmentLength) % state.segments.length !== seg.index) continue;
      const pct = (particle.z % ROAD.segmentLength) / ROAD.segmentLength;
      const scale = interp(seg.p1.screen.scale, seg.p2.screen.scale, pct);
      const cx = interp(seg.p1.screen.x, seg.p2.screen.x, pct) + (scale * particle.x * ROAD.width * W) / 2;
      const cy = interp(seg.p1.screen.y, seg.p2.screen.y, pct) - scale * particle.age * 500 * (H / 2);
      const radius = scale * (260 + particle.age * 1150) * (W / 2);
      const alpha = (1 - particle.age / particle.life) * 0.32;
      if (radius < 1 || radius > 400) continue;
      ctx.fillStyle = `rgba(226, 205, 190, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
  }

  function drawMinimap(state) {
    const boxW = 196;
    const boxH = 158;
    const x0 = 18;
    const y0 = H - boxH - 16;
    panel(x0, y0, boxW, boxH);
    ctx.strokeStyle = 'rgba(253, 246, 233, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const pad = 16;
    const scaleX = boxW - pad * 2;
    const scaleY = boxH - pad * 2;
    state.outline.forEach((point, i) => {
      const px = x0 + pad + point.x * scaleX;
      const py = y0 + pad + point.y * scaleY;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of state.cars) {
      const point = state.outline[car.segmentIndex];
      ctx.fillStyle = LIVERIES[car.livery].body;
      ctx.beginPath();
      ctx.arc(x0 + pad + point.x * scaleX, y0 + pad + point.y * scaleY, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    const me = state.outline[state.playerSegmentIndex];
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0 + pad + me.x * scaleX, y0 + pad + me.y * scaleY, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawHud(state) {
    ctx.textBaseline = 'alphabetic';
    // Position, top left.
    panel(18, 16, 168, 74);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(`P${state.position}`, 36, 64);
    ctx.font = `600 19px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`/ ${RACE.rivals + 1}`, 108, 64);
    // Lap and race clock, top centre.
    panel(W / 2 - 130, 16, 260, 74);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(`LAP ${Math.min(state.lap, RACE.laps)}/${RACE.laps}`, W / 2, 52);
    ctx.font = `600 19px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(formatTime(state.raceTime), W / 2, 78);
    // Lap times, top right.
    panel(W - 252, 16, 234, 74);
    ctx.textAlign = 'right';
    ctx.font = `600 18px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`LAST  ${formatTime(state.lastLap)}`, W - 34, 46);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`BEST  ${formatTime(state.bestLap)}`, W - 34, 74);
    // Current lap time under the position panel.
    ctx.textAlign = 'left';
    ctx.font = `600 19px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(formatTime(state.lapTime), 36, 118);

    drawMinimap(state);

    // Speedometer, bottom right.
    const kmh = Math.round((state.speed / CAR.boostSpeed) * SPEEDO_MAX);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText(String(kmh), W - 66, H - 30);
    ctx.font = `600 19px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('km/h', W - 22, H - 30);
    // Nitro meter, bottom right above the speedo, clear of the car.
    const barW = 224;
    const barX = W - 22 - barW;
    const barY = H - 122;
    ctx.textAlign = 'right';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(state.boosting ? 'BOOST!' : 'NITRO', W - 22, barY - 8);
    ctx.fillStyle = 'rgba(10, 8, 20, 0.65)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 14, 7);
    ctx.fill();
    const fill = clamp(state.nitro / 100, 0, 1);
    if (fill > 0) {
      const pulse = state.nitro >= 99.5 ? 0.75 + 0.25 * Math.sin(frame * 0.3) : 1;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = PALETTE.nitro;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW * fill, 14, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Centre announcements.
    ctx.textAlign = 'center';
    if (state.phase === 'countdown') {
      const whole = Math.ceil(state.countdown);
      ctx.font = `900 130px ${FONT}`;
      ctx.fillStyle = PALETTE.accent;
      ctx.strokeStyle = 'rgba(20, 8, 0, 0.55)';
      ctx.lineWidth = 10;
      const label = whole > 0 ? String(whole) : 'GO!';
      ctx.strokeText(label, W / 2, H * 0.42);
      ctx.fillText(label, W / 2, H * 0.42);
    } else if (state.finalLapFlash > 0) {
      ctx.font = `900 54px ${FONT}`;
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText('FINAL LAP', W / 2, H * 0.3);
    }
    if (state.drifting) {
      ctx.font = `800 24px ${FONT}`;
      ctx.fillStyle = PALETTE.nitro;
      ctx.fillText('DRIFT', W / 2, H - 196);
    }
  }

  function drawTitle(state, best) {
    const grad = ctx.createLinearGradient(0, H * 0.52, 0, H);
    grad.addColorStop(0, 'rgba(14, 8, 26, 0)');
    grad.addColorStop(0.4, 'rgba(14, 8, 26, 0.82)');
    grad.addColorStop(1, 'rgba(14, 8, 26, 0.95)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, H * 0.5, W, H * 0.5);
    ctx.textAlign = 'center';
    const titleGrad = ctx.createLinearGradient(0, H * 0.56, 0, H * 0.72);
    titleGrad.addColorStop(0, '#ffe9b8');
    titleGrad.addColorStop(0.55, '#ffb347');
    titleGrad.addColorStop(1, '#ff7847');
    ctx.fillStyle = titleGrad;
    ctx.font = `900 96px ${FONT}`;
    ctx.fillText('DUSKLINE', W / 2, H * 0.68);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText('G R A N D   P R I X', W / 2, H * 0.735);
    ctx.font = `500 21px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Three laps of sunset coast. Seven rivals. One amber car.', W / 2, H * 0.79);
    ctx.font = `600 20px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('Arrows / WASD drive · SPACE drift · SHIFT nitro · P pause', W / 2, H * 0.845);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 19px ${FONT}`;
      ctx.fillText(`Your best lap: ${formatTime(best)}`, W / 2, H * 0.885);
    }
    if (Math.floor(frame / 28) % 2 === 0) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `800 24px ${FONT}`;
      ctx.fillText('PRESS ENTER OR CLICK TO RACE', W / 2, H * 0.94);
    }
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(10, 6, 20, 0.62)';
    ctx.fillRect(0, 0, W, H);
    panel(W / 2 - 300, H * 0.16, 600, 430);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `900 40px ${FONT}`;
    ctx.fillText('FINISH', W / 2, H * 0.16 + 66);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText(`P${state.finalPosition}`, W / 2, H * 0.16 + 156);
    ctx.font = `600 22px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    const total = state.lapTimes.reduce((sum, t) => sum + t, 0);
    ctx.fillText(`Total  ${formatTime(total)}`, W / 2, H * 0.16 + 204);
    ctx.font = `500 21px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    state.lapTimes.forEach((lapTime, i) => {
      ctx.fillText(`Lap ${i + 1}   ${formatTime(lapTime)}`, W / 2, H * 0.16 + 248 + i * 32);
    });
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 21px ${FONT}`;
    ctx.fillText(`Best lap  ${formatTime(state.bestLap)}`, W / 2, H * 0.16 + 248 + state.lapTimes.length * 32 + 8);
    void best;
    if (Math.floor(frame / 28) % 2 === 0) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText('PRESS ENTER TO RACE AGAIN', W / 2, H * 0.16 + 402);
    }
  }

  function draw(state, screen, best) {
    frame += 1;
    const segments = state.segments;
    const count = segments.length;
    const baseSegment = segments[Math.floor(state.playerZ / ROAD.segmentLength) % count];
    const basePercent = (state.playerZ % ROAD.segmentLength) / ROAD.segmentLength;
    const cameraY = ROAD.cameraHeight + state.playerY;

    drawSky(state);

    let maxY = H;
    let x = 0;
    let dx = -(baseSegment.curve * basePercent);
    const visible = [];
    for (let n = 0; n < ROAD.drawDistance; n += 1) {
      const seg = segments[(baseSegment.index + n) % count];
      seg.looped = seg.index < baseSegment.index;
      seg.fog = fogAlpha(n / ROAD.drawDistance);
      seg.clip = maxY;
      const cameraZ = state.playerZ - (seg.looped ? state.trackLength : 0);
      project(seg.p1, state.playerX * ROAD.width - x, cameraY, cameraZ);
      project(seg.p2, state.playerX * ROAD.width - x - dx, cameraY, cameraZ);
      x += dx;
      dx += seg.curve;
      if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
      drawSegment(seg);
      maxY = seg.p1.screen.y;
      visible.push(seg);
    }
    // Sprites, rivals and smoke, far to near, so the near ones paint over the far.
    for (let i = visible.length - 1; i >= 0; i -= 1) {
      const seg = visible[i];
      for (const sprite of seg.sprites) drawSprite(sprite, seg);
      for (const car of seg.cars) drawRival(car, seg);
      drawParticles(state, seg);
    }

    // The player's car, low and large, leaning with the wheel.
    const steer = state.lastSteer || 0;
    const tilt = steer * 0.05 + (state.drifting ? steer * 0.045 : 0);
    const bounce = Math.sin(state.dist * 0.011) * state.speedPercent * 1.6;
    drawCar(ctx, W / 2 + state.playerX * 30, H - 6 + bounce, 330, LIVERIES[0], tilt, state.boosting, frame);

    if (screen === SCREEN_PLAY) drawHud(state);
    else if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_PAUSED) {
      drawHud(state);
      ctx.fillStyle = 'rgba(10, 6, 20, 0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = `900 64px ${FONT}`;
      ctx.fillText('PAUSED', W / 2, H * 0.46);
      ctx.font = `600 22px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('P or Enter to resume', W / 2, H * 0.53);
    }
  }

  return { draw };
}
