// RED ROCK RUSH — screenshot staging presets.
// ?shot=start | race | jump | finish drives the real race forward with
// the autopilot (fixed 1/60 s steps, no randomness in the physics) and
// freezes it at a staged moment, so each screenshot is a real render of
// the game's own code at its best: the grid under the rock arch, a
// boost-pad chase, the car airborne over the canyon gap, the results.

import { SEG_LEN, TRACK_LENGTH } from './track.js';
import { stepRace, startCountdown } from './race.js';

const DT = 1 / 60;

function runSteps(race, input, n) {
  for (let i = 0; i < n; i += 1) {
    stepRace(race, DT, input);
    if (race.phase === 'finished') break;
  }
}

function runUntil(race, input, test, maxSteps) {
  for (let i = 0; i < maxSteps; i += 1) {
    stepRace(race, DT, input);
    if (test(race)) return true;
    if (race.phase === 'finished') return false;
  }
  return false;
}

export function stageShot(race, name) {
  const input = { throttle: true, brake: false, steer: 0, mouseSteer: 0 };
  race.autopilot = true;
  race.frozen = true;

  if (name === 'start') {
    // On the grid under the giant rock arch, countdown frozen on 3,
    // all three rivals big and spread across the road ahead.
    startCountdown(race);
    race.countdownT = 0.05;
    race.countdown = 3;
    return true;
  }

  if (name === 'race') {
    // Lap 2, on the second boost-pad field (segment 700) at the head of
    // the S-curves: the road ahead snakes left then right past the
    // landmark mesa, with cacti, rocks and bushes lining the road.
    // The first lap-2 boost (segment 150) is skipped on purpose: the
    // road there is a single sweeper, and this stretch reads richer.
    startCountdown(race);
    runSteps(race, input, 3 * 60);
    runUntil(
      race,
      input,
      (r) => r.lap >= 2 && r.playerZ >= 700 * SEG_LEN && r.boost > 0.5,
      60 * 120,
    );
    // Stage the pack just ahead, spread across the road: the shot is a
    // chase, so the rivals sit in front and the position reads P4.
    const ahead = [1800, 3600, 5400];
    const lanes = [-0.65, 0, 0.65];
    race.rivals.forEach((r, i) => {
      r.z = race.playerZ + ahead[i];
      if (r.z >= TRACK_LENGTH) r.z -= TRACK_LENGTH;
      r.x = lanes[i];
      r.lane = lanes[i];
    });
    race.position = 4;
    return true;
  }

  if (name === 'jump') {
    // Lap 1, launched off the ramp over the canyon gap, rivals in view.
    startCountdown(race);
    runSteps(race, input, 3 * 60);
    runUntil(
      race,
      input,
      (r) => r.playerZ > 512 * 200 - 4200 && r.playerZ < 512 * 200 - 500,
      60 * 120,
    );
    // Floor it through the ramp until the car is properly airborne.
    runUntil(race, input, (r) => r.airborne && r.airT > 0.3, 60 * 6);
    // Stage the pack just ahead of the jump, spread across the road, so
    // the rivals read in the frame (the autopilot has already passed
    // them by this point in the lap).
    const ahead = [1800, 3200, 4600];
    const lanes = [-0.7, 0.55, -0.35];
    race.rivals.forEach((r, i) => {
      r.z = race.playerZ + ahead[i];
      if (r.z >= TRACK_LENGTH) r.z -= TRACK_LENGTH;
      r.x = lanes[i];
      r.lane = lanes[i];
    });
    return true;
  }

  if (name === 'finish') {
    // A whole race, won by AYANG, frozen on the results screen — then
    // rewound to just before the line, so the shot is the crossing
    // moment: the player car under the giant rock arch, the checkered
    // line on the road, the HUD fully visible, the results as a
    // translucent overlay over the live scene.
    startCountdown(race);
    runSteps(race, input, 3 * 60);
    runUntil(race, input, (r) => r.phase === 'finished', 60 * 300);
    if (race.phase === 'finished') {
      race.playerZ = TRACK_LENGTH - 1500;
      race.playerX = 0;
      race.steer = 0;
    }
    return race.phase === 'finished';
  }

  return false;
}

export function shotNames() {
  return ['start', 'race', 'jump', 'finish'];
}
