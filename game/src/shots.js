// RED ROCK RUSH — screenshot staging presets.
// ?shot=start | race | jump | finish drives the real race forward with
// the autopilot (fixed 1/60 s steps, no randomness in the physics) and
// freezes it at a staged moment, so each screenshot is a real render of
// the game's own code at its best: the grid under the rock arch, a
// boost-pad chase, the car airborne over the canyon gap, the results.

import { TRACK_LENGTH } from './track.js';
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
    // Lap 2, chasing the pack just as the second boost-pad field fires.
    startCountdown(race);
    runSteps(race, input, 3 * 60);
    runUntil(
      race,
      input,
      (r) => r.lap >= 2 && r.boost > 0.5,
      60 * 120,
    );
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
    return true;
  }

  if (name === 'finish') {
    // A whole race, won by AYANG, frozen on the results screen.
    startCountdown(race);
    runSteps(race, input, 3 * 60);
    runUntil(race, input, (r) => r.phase === 'finished', 60 * 300);
    return race.phase === 'finished';
  }

  return false;
}

export function shotNames() {
  return ['start', 'race', 'jump', 'finish'];
}
