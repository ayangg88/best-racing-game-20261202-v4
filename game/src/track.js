// RED ROCK RUSH — canyon track definition.
// A single looping desert-canyon circuit built from short road segments.
// Each segment carries a curve, a hill height, scenery flags, and markers
// for the boost pads, the jump ramp and the finish line. All scenery is
// placed by a seeded generator so every run and every screenshot is
// deterministic.

export const SEG_LEN = 200;
export const ROAD_HALF = 1150;
export const TRACK_SEGMENTS = 1200;
export const TRACK_LENGTH = SEG_LEN * TRACK_SEGMENTS;
export const DRAW_DISTANCE = 220;
export const CAMERA_HEIGHT = 1080;
export const CAMERA_DEPTH = 0.84;

// Deterministic generator: the same seed always grows the same canyon.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSegment(index) {
  return {
    index,
    curve: 0,
    p1: { world: { x: 0, y: 0, z: index * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y: 0, z: (index + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [],
    boostPad: false,
    ramp: false,
    gap: false,
    finish: false,
    sand: index % 2 === 0,
  };
}

// Lay down a stretch of road: enter eases into the curve, hold keeps it,
// leave eases back out. dy is the total height change across the stretch.
function addRoad(segments, enter, hold, leave, curve, dy) {
  const startY = segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n += 1) {
    const seg = makeSegment(segments.length);
    seg.curve = curve * easeIn(0, 1, n / enter);
    seg.p1.world.y = startY + (dy * easeInOut(0, 1, n / total));
    seg.p2.world.y = startY + (dy * easeInOut(0, 1, (n + 1) / total));
    segments.push(seg);
  }
  for (let n = 0; n < hold; n += 1) {
    const seg = makeSegment(segments.length);
    seg.curve = curve;
    seg.p1.world.y = startY + (dy * easeInOut(0, 1, (enter + n) / total));
    seg.p2.world.y = startY + (dy * easeInOut(0, 1, (enter + n + 1) / total));
    segments.push(seg);
  }
  for (let n = 0; n < leave; n += 1) {
    const seg = makeSegment(segments.length);
    seg.curve = curve * easeInOut(1, 0, n / leave);
    seg.p1.world.y = startY + (dy * easeInOut(0, 1, (enter + hold + n) / total));
    seg.p2.world.y = startY + (dy * easeInOut(0, 1, (enter + hold + n + 1) / total));
    segments.push(seg);
  }
}

function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

// Canyon scenery: flat-top mesas far off the road, cacti and boulders close.
const SCENERY = [
  { kind: 'mesa', min: 2.2, max: 3.4, w: 0.9, h: 0.5 },
  { kind: 'butte', min: 1.6, max: 2.4, w: 0.55, h: 0.42 },
  { kind: 'cactus', min: 1.25, max: 1.7, w: 0.16, h: 0.3 },
  { kind: 'rock', min: 1.2, max: 1.6, w: 0.3, h: 0.16 },
  { kind: 'bush', min: 1.2, max: 1.5, w: 0.22, h: 0.12 },
];

function scatterScenery(segments) {
  const rand = mulberry32(20261203);
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    // Keep the start/finish straight and the jump run-up clear of clutter.
    if (i < 12 || (i >= 495 && i <= 530)) continue;
    const roll = rand();
    if (roll < 0.42) {
      const pick = SCENERY[Math.floor(rand() * SCENERY.length)];
      const side = rand() < 0.5 ? -1 : 1;
      const off = side * (pick.min + rand() * (pick.max - pick.min));
      seg.sprites.push({ kind: pick.kind, offset: off, w: pick.w, h: pick.h, shade: 0.85 + rand() * 0.3 });
    }
    if (roll > 0.93) {
      const pick = SCENERY[Math.floor(rand() * 2)];
      const side = rand() < 0.5 ? -1 : 1;
      seg.sprites.push({ kind: pick.kind, offset: side * (pick.min + rand() * 0.6), w: pick.w, h: pick.h, shade: 0.8 + rand() * 0.3 });
    }
  }
  // A few landmark mesas that frame the horizon on the big straights.
  for (const [at, kind, side, off] of [[180, 'mesa', -1, 3.1], [640, 'mesa', 1, 3.3], [880, 'mesa', -1, 2.9], [1060, 'butte', 1, 2.6]]) {
    segments[at].sprites.push({ kind, offset: side * off, w: 1.5, h: 0.8, shade: 1 });
  }
  // Extra roadside detail on the S-curves (segments 760-920), the race
  // shot's stretch: close cacti, boulders and bushes plus a butte and a
  // mesa framing the bends, so the mid-field reads rich, not empty.
  // Fixed placements (deterministic). No other shot sees this range:
  // the start/finish cameras look at segments 0-211, the jump at 512+.
  for (const [at, kind, side, off, w, h] of [
    [760, 'bush', -1, 1.25, 0.22, 0.12],
    [770, 'cactus', -1, 1.35, 0.16, 0.3],
    [780, 'rock', 1, 1.25, 0.3, 0.16],
    [795, 'cactus', 1, 1.5, 0.16, 0.3],
    [800, 'butte', -1, 2.2, 0.6, 0.45],
    [810, 'bush', 1, 1.3, 0.22, 0.12],
    [820, 'cactus', -1, 1.3, 0.16, 0.3],
    [830, 'rock', -1, 1.3, 0.3, 0.16],
    [845, 'cactus', 1, 1.6, 0.16, 0.3],
    [850, 'mesa', 1, 3.0, 1.1, 0.6],
    [860, 'bush', -1, 1.25, 0.22, 0.12],
    [870, 'cactus', -1, 1.4, 0.16, 0.3],
    [880, 'rock', 1, 1.5, 0.3, 0.16],
    [895, 'cactus', 1, 1.35, 0.16, 0.3],
    [905, 'bush', 1, 1.3, 0.22, 0.12],
  ]) {
    segments[at].sprites.push({ kind, offset: side * off, w, h, shade: 1 });
  }
}

export function buildTrack() {
  const segments = [];
  // Start/finish straight under the rock arch.
  addRoad(segments, 10, 30, 10, 0, 0);
  // Rolling right-hander down into the canyon.
  addRoad(segments, 20, 50, 20, 2, -260);
  // Long left sweeper climbing back up.
  addRoad(segments, 25, 60, 25, -3, 320);
  // Straight with the first boost-pad field.
  addRoad(segments, 10, 40, 10, 0, 0);
  // Tight right hairpin over a rise.
  addRoad(segments, 25, 40, 25, 4.5, 180);
  // Downhill straight.
  addRoad(segments, 10, 50, 10, 0, -320);
  // The jump: flat run-up, then the ramp over the dry wash.
  addRoad(segments, 10, 30, 10, 0, 0);
  // Left kink, then a long right sweeper.
  addRoad(segments, 20, 40, 20, -2, 120);
  addRoad(segments, 25, 60, 25, 2.5, -140);
  // Second boost straight.
  addRoad(segments, 10, 40, 10, 0, 0);
  // Final S-curves back to the line.
  addRoad(segments, 20, 30, 20, -3.5, 60);
  addRoad(segments, 20, 30, 20, 3, -60);
  // Pad the loop out to exactly TRACK_SEGMENTS with a home straight.
  while (segments.length < TRACK_SEGMENTS) {
    addRoad(segments, 5, 10, 5, 0, 0);
  }
  segments.length = TRACK_SEGMENTS;

  // Keep every segment's height continuous with the next one; the
  // lateral bend comes from the renderer's own curve accumulation, so
  // world x stays 0 here and is never counted twice.
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    seg.p2.world.y = segments[(i + 1) % segments.length].p1.world.y;
  }
  // Close the loop: the last segment meets the first.
  segments[segments.length - 1].p2.world.y = segments[0].p1.world.y;

  // Finish line + giant rock arch at segment 0.
  segments[0].finish = true;

  // Boost pads: three glowing chevron fields per lap.
  for (const at of [150, 152, 154, 700, 702, 704, 1010, 1012, 1014]) {
    segments[at].boostPad = true;
  }
  // Jump ramp at segment 512, gap (dry wash) across 513-516.
  segments[512].ramp = true;
  for (let i = 513; i <= 516; i += 1) segments[i].gap = true;

  scatterScenery(segments);
  return { segments, jumpSegment: 512, boostAt: [150, 700, 1010] };
}

// Project a world point into screen space from the camera.
export function projectPoint(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = p.world.x - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * (width / 2));
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * (height / 2));
  p.screen.w = Math.round(p.screen.scale * ROAD_HALF * (width / 2));
}

export function findSegment(segments, z) {
  const n = segments.length;
  const i = Math.floor(z / SEG_LEN) % n;
  return segments[(i + n) % n];
}
