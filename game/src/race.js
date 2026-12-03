// RED ROCK RUSH — race state, physics, rivals and scoring.
// Owns the whole race: title, countdown, racing, pause, results, plus the
// player car, the three rival drivers, boost pads, the jump ramp and the
// rubber-band AI that keeps the field close for all three laps.

import { TRACK_LENGTH, SEG_LEN, findSegment } from './track.js';

export const LAPS = 3;
export const MAX_SPEED = 11800;          // units per second, flat out
export const BOOST_SPEED = 16200;         // units per second on a boost pad
export const ACCEL = 6200;
export const BRAKE = 14000;
export const OFFROAD_DECEL = 9000;
export const OFFROAD_CAP = 0.55;         // off-road speed cap, fraction of MAX_SPEED
export const CENTRIFUGAL = 0.10;

export const DRIVERS = [
  { name: 'AYANG', color: '#d21f2b', dark: '#7d1017', car: 'red', you: true },
  { name: 'RIO', color: '#14b8a6', dark: '#0b6e63', car: 'teal' },
  { name: 'SOL', color: '#f59e0b', dark: '#9a6206', car: 'amber' },
  { name: 'VERA', color: '#8b5cf6', dark: '#4c2d91', car: 'violet' },
];

const GRID_SPOTS = [
  { z: -1750, x: 0 },      // you, back of the grid
  { z: -1150, x: -0.55 },  // RIO
  { z: -750, x: 0.45 },    // SOL
  { z: -350, x: -0.5 },    // VERA
];

export const GRID_BACK = 1750;         // grid sits this far before the line

export function createRace(track) {
  const race = {
    track,
    phase: 'title',        // title | countdown | racing | paused | finished
    countdown: 3,
    countdownT: 0,
    time: 0,
    lap: 1,
    completed: 0,      // line crossings, including the arming one
    lapStart: 0,
    lastLap: null,
    bestLap: null,
    lapTimes: [],
    position: 4,
    speed: 0,
    playerZ: 0,
    playerX: 0,
    playerY: 0,
    airborne: false,
    airT: 0,
    boost: 0,              // seconds of boost left
    boostFlash: 0,
    finished: false,
    finishOrder: [],
    results: [],
    steer: 0,
    offroad: false,
    skidding: false,
    muted: false,
    autopilot: false,
    lineArmed: false,
    padCooldown: 0,
    jumpCooldown: 0,
    dust: 0,
    rivals: [],
    onLap: null,
    onFinish: null,
    onBoost: null,
    onJump: null,
    onLand: null,
  };
  resetGrid(race);
  return race;
}

function resetGrid(race) {
  // The grid sits just before the line (z near the end of the loop), so
  // the giant rock arch reads huge in the start shot and the first
  // crossing only arms the lap timer.
  race.playerZ = TRACK_LENGTH + GRID_SPOTS[0].z;
  race.playerX = GRID_SPOTS[0].x;
  race.playerY = 0;
  race.speed = 0;
  race.lap = 1;
  race.completed = 0;
  race.time = 0;
  race.lapStart = 0;
  race.lastLap = null;
  race.bestLap = null;
  race.lapTimes = [];
  race.position = 4;
  race.airborne = false;
  race.airT = 0;
  race.boost = 0;
  race.boostFlash = 0;
  race.finished = false;
  race.finishOrder = [];
  race.results = [];
  race.lineArmed = false;
  race.padCooldown = 0;
  race.jumpCooldown = 0;
  race.dust = 0;
  race.rivals = DRIVERS.slice(1).map((d, i) => ({
    driver: d,
    z: TRACK_LENGTH + GRID_SPOTS[i + 1].z,
    x: GRID_SPOTS[i + 1].x,
    lane: GRID_SPOTS[i + 1].x,
    speed: 0,
    finished: false,
    finishTime: null,
    armed: false,
    completed: 0,
    lap: 1,
    wobble: i * 2.1,
  }));
}

// Progress along the whole race, measured from the back of the grid, so
// it stays continuous across the line: the grid reads 0, the finish
// reads 3 laps plus the grid run-up. Every line crossing counts,
// including the first one (which only arms the lap timer).
export function progressOf(race, z, completed) {
  return completed * TRACK_LENGTH + z - (TRACK_LENGTH - GRID_BACK);
}

function rankPosition(race) {
  const mine = progressOf(race, race.playerZ, race.completed);
  let pos = 1;
  for (const r of race.rivals) {
    if (!r.finished && progressOf(race, r.z, r.completed) > mine) pos += 1;
    if (r.finished) pos += 1;
  }
  return pos;
}

export function startCountdown(race) {
  race.phase = 'countdown';
  race.countdown = 3;
  race.countdownT = 0;
}

export function restartRace(race) {
  resetGrid(race);
  startCountdown(race);
}

export function togglePause(race) {
  if (race.phase === 'racing') race.phase = 'paused';
  else if (race.phase === 'paused') race.phase = 'racing';
}

// One fixed physics step. dt is seconds. input: {throttle, brake, steer,
// mouseSteer} where steer is -1..1.
export function stepRace(race, dt, input) {
  if (race.phase === 'countdown') {
    race.countdownT += dt;
    const n = 3 - Math.floor(race.countdownT);
    race.countdown = n <= 0 ? 0 : n;
    if (race.countdownT >= 3) {
      race.phase = 'racing';
      race.time = 0;
      race.lapStart = 0;
    }
    return;
  }
  if (race.phase !== 'racing') return;

  race.time += dt;
  const seg = findSegment(race.track.segments, race.playerZ + SEG_LEN);
  const speedPct = race.speed / MAX_SPEED;
  const steerInput = race.autopilot ? autopilotSteer(race, seg) : (input.steer + (input.mouseSteer || 0));
  race.steer = steerInput;

  // Steering: sharper at speed, eased when airborne.
  const steerPower = race.airborne ? 0.4 : 1;
  race.playerX += dt * 2.6 * speedPct * steerInput * steerPower;
  // The road pushes the car outward on curves.
  race.playerX -= dt * 2.0 * speedPct * seg.curve * CENTRIFUGAL;
  race.playerX = Math.max(-2.4, Math.min(2.4, race.playerX));
  race.skidding = Math.abs(steerInput) > 0.75 && speedPct > 0.55;

  // Throttle / brake / drag.
  const top = race.boost > 0 ? BOOST_SPEED : MAX_SPEED;
  if (race.autopilot || input.throttle) race.speed += ACCEL * dt;
  else if (input.brake) race.speed -= BRAKE * dt;
  else race.speed -= MAX_SPEED * 0.12 * dt;
  race.offroad = Math.abs(race.playerX) > 1;
  if (race.offroad && !race.airborne && race.speed > MAX_SPEED * OFFROAD_CAP) {
    // Sand scrubs speed down to the off-road cap, never to a standstill,
    // so a driver can always steer back onto the road.
    race.speed -= OFFROAD_DECEL * dt;
    race.dust = Math.min(1, race.dust + dt * 3);
  } else if (race.offroad) {
    race.dust = Math.min(1, race.dust + dt * 3);
  } else {
    race.dust = Math.max(0, race.dust - dt * 2);
  }
  if (race.boost > 0) {
    race.boost -= dt;
    race.boostFlash = 0.12;
  } else if (race.boostFlash > 0) race.boostFlash -= dt;
  race.speed = Math.max(0, Math.min(top, race.speed));
  if (race.padCooldown > 0) race.padCooldown -= dt;
  if (race.jumpCooldown > 0) race.jumpCooldown -= dt;

  // Advance, then handle the jump ramp and the boost pads.
  const prevZ = race.playerZ;
  race.playerZ += race.speed * dt;
  if (race.playerZ >= TRACK_LENGTH) race.playerZ -= TRACK_LENGTH;

  const crossedRamp = prevZ < race.track.jumpSegment * SEG_LEN && race.playerZ >= race.track.jumpSegment * SEG_LEN;
  if (crossedRamp && race.speed > MAX_SPEED * 0.55 && race.jumpCooldown <= 0 && !race.airborne) {
    race.airborne = true;
    race.airT = 0;
    race.jumpCooldown = 4;
    if (race.onJump) race.onJump();
  }
  if (race.airborne) {
    race.airT += dt;
    const t = race.airT / 1.35;
    race.playerY = t >= 1 ? 0 : 1500 * 4 * t * (1 - t);
    if (t >= 1) {
      race.airborne = false;
      race.playerY = 0;
      race.dust = 1;
      if (race.onLand) race.onLand();
    }
  }

  for (const at of race.track.boostAt) {
    const padZ = at * SEG_LEN;
    if (prevZ < padZ && race.playerZ >= padZ && race.padCooldown <= 0 && Math.abs(race.playerX) < 1) {
      race.boost = 2.0;
      race.padCooldown = 3;
      if (race.onBoost) race.onBoost();
    }
  }

  // Lap counting: the first crossing only arms the timer, it is not a lap.
  const wrapped = race.playerZ < prevZ;
  if (wrapped) {
    race.completed += 1;
    if (!race.lineArmed) {
      race.lineArmed = true;
    } else {
      const lapTime = race.time - race.lapStart;
      race.lapTimes.push(lapTime);
      race.lastLap = lapTime;
      if (race.bestLap === null || lapTime < race.bestLap) race.bestLap = lapTime;
      race.lapStart = race.time;
      race.lap = race.completed;
      if (race.onLap) race.onLap(race.lap);
      if (race.lap > LAPS) finishRace(race);
    }
  }

  stepRivals(race, dt);
  race.position = rankPosition(race);
}

function autopilotSteer(race, seg) {
  // Steer into the curve ahead and stay near the racing line, with a
  // look at the road under the car as well as the road ahead.
  const ahead = findSegment(race.track.segments, race.playerZ + SEG_LEN * 14);
  let target = -(ahead.curve * 0.28 + seg.curve * 0.12) - race.playerX * 1.1;
  if (race.airborne) target *= 0.3;
  return Math.max(-1, Math.min(1, target));
}

function stepRivals(race, dt) {
  const mine = progressOf(race, race.playerZ, race.completed);
  for (const r of race.rivals) {
    if (r.finished) continue;
    const theirs = progressOf(race, r.z, r.completed);
    const gap = mine - theirs;
    // Rubber band: a rival ahead eases off, one behind closes in, so the
    // field stays close for the whole race.
    let target = MAX_SPEED * 0.92;
    target += Math.max(-1700, Math.min(1700, gap * 0.12));
    if (r.speed < target) r.speed += ACCEL * 0.85 * dt;
    else r.speed -= ACCEL * 0.5 * dt;
    r.speed = Math.max(3000, Math.min(BOOST_SPEED * 0.95, r.speed));
    const prevZ = r.z;
    r.z += r.speed * dt;
    if (r.z >= TRACK_LENGTH) {
      r.z -= TRACK_LENGTH;
      r.completed += 1;
      // Same rule as the player: the first crossing only arms the lap
      // timer — otherwise rivals would race a lap shorter than yours.
      if (!r.armed) {
        r.armed = true;
      } else {
        r.lap = r.completed;
      }
      if (r.lap > LAPS) {
        r.finished = true;
        r.finishTime = race.time + Math.max(0, (TRACK_LENGTH - prevZ) / Math.max(1, r.speed));
        race.finishOrder.push(r.driver.name);
      }
    }
    // Drift across lanes slowly so the pack never sits in one blob.
    r.wobble += dt * 0.35;
    r.lane = Math.sin(r.wobble + r.z * 0.00002) * 0.6;
    r.x += (r.lane - r.x) * Math.min(1, dt * 1.4);
  }
}

function finishRace(race) {
  race.phase = 'finished';
  race.finished = true;
  race.finishOrder.push('AYANG');
  const total = race.time;
  const results = [];
  results.push({ name: 'AYANG', color: DRIVERS[0].color, time: total, best: race.bestLap, you: true });
  for (const r of race.rivals) {
    let t = r.finishTime;
    if (t === null) {
      // Still racing: project their finish from the road left.
      const left = (LAPS + 1 - r.completed) * TRACK_LENGTH - r.z;
      t = race.time + Math.max(0, left / Math.max(1, r.speed));
    }
    results.push({ name: r.driver.name, color: r.driver.color, time: t, best: null, you: false });
  }
  results.sort((a, b) => a.time - b.time);
  race.results = results;
  race.position = results.findIndex((r) => r.you) + 1;
  if (race.onFinish) race.onFinish(race.position);
}

// Format seconds as MM:SS.mmm for the HUD and the results screen.
export function fmtTime(t) {
  if (t === null || t === undefined || !Number.isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t - Math.floor(t)) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function kmh(race) {
  return Math.round((race.speed / MAX_SPEED) * 320);
}
