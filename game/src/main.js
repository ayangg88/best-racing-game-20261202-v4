// RED ROCK RUSH — Canyon Grand Prix. Boot and game loop.
// Wires the track, race, renderer, input and sound together, runs the
// fixed-step loop, and exposes a small debug hook (window.__redrock)
// that the headless playtest uses to drive and to finish a race.

import { buildTrack } from './track.js';
import { createRace, stepRace, startCountdown, restartRace, togglePause, MAX_SPEED } from './race.js';
import { drawFrame } from './render.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const track = buildTrack();
const race = createRace(track);
const audio = createAudio();
const input = createInput();

race.onLap = (lap) => { audio.blip(660, 0.2, 'triangle', 0.2); };
race.onBoost = () => { audio.boostWhoosh(); };
race.onJump = () => { audio.blip(300, 0.3, 'sine', 0.2); };
race.onLand = () => { audio.thud(); };
race.onFinish = (pos) => { if (pos === 1) audio.fanfare(); };

function handleAction(action) {
  audio.ensure();
  if (action === 'start') {
    if (race.phase === 'title') startCountdown(race);
  } else if (action === 'pause') {
    if (race.phase === 'racing' || race.phase === 'paused') togglePause(race);
  } else if (action === 'restart') {
    if (race.phase !== 'title') restartRace(race);
  } else if (action === 'mute') {
    race.muted = audio.toggleMute();
  } else if (action === 'canvasClick') {
    if (race.phase === 'title') startCountdown(race);
  }
}

input.attach(handleAction);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(race, shot);
}

// Debug hook for the headless playtest: read state, or advance the race
// one fixed step with the autopilot driving.
window.__redrock = {
  get phase() { return race.phase; },
  get lap() { return race.lap; },
  get position() { return race.position; },
  get speed() { return race.speed; },
  get time() { return race.time; },
  get finished() { return race.finished; },
  get playerZ() { return race.playerZ; },
  get boost() { return race.boost; },
  get airborne() { return race.airborne; },
  get playerY() { return race.playerY; },
  get results() { return race.results; },
  get rivals() { return race.rivals.map((r) => ({ name: r.driver.name, z: Math.round(r.z), lap: r.lap, speed: Math.round(r.speed) })); },
  autopilotStep() {
    race.autopilot = true;
    if (race.phase === 'title') startCountdown(race);
    stepRace(race, 1 / 60, { throttle: true, brake: false, steer: 0, mouseSteer: 0 });
  },
};

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!race.frozen) {
    acc += dt;
    while (acc >= STEP) {
      if (race.phase === 'countdown') {
        const before = race.countdown;
        stepRace(race, STEP, input);
        if (race.countdown !== before && race.countdown >= 0) {
          audio.countBeep(race.countdown === 0);
        }
      } else {
        stepRace(race, STEP, input);
      }
      acc -= STEP;
    }
    audio.setEngine(race.speed / MAX_SPEED, race.boost > 0);
  }
  drawFrame(ctx, race, now / 1000);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
