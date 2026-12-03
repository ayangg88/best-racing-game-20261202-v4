// RED ROCK RUSH — pseudo-3D canyon renderer.
// Draws the whole frame on one canvas: turquoise midday sky, red-rock
// mesas, the winding canyon road, the giant finish arch, the four cars,
// dust and boost flames, and the big legible HUD. Everything is drawn
// from the race state, so screenshots are real renders of the game.

import { SEG_LEN, ROAD_HALF, TRACK_LENGTH, DRAW_DISTANCE, CAMERA_HEIGHT, CAMERA_DEPTH, projectPoint, findSegment } from './track.js';
import { LAPS, GRID_BACK, fmtTime, kmh, progressOf } from './race.js';

const W = 1280;
const H = 720;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function textStroke(ctx, str, x, y, size, color, align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = Math.max(2, size / 9);
  ctx.strokeStyle = 'rgba(40,10,5,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawFrame(ctx, race, now) {
  ctx.clearRect(0, 0, W, H);
  if (race.phase === 'title') {
    drawWorld(ctx, race, now, true);
    drawTitle(ctx, race);
    return;
  }
  drawWorld(ctx, race, now, false);
  // The HUD stays up on the results screen too: the finish shot is a
  // translucent overlay over the live race scene, not a blank screen.
  drawHud(ctx, race);
  if (race.phase === 'countdown') drawCountdown(ctx, race);
  if (race.phase === 'paused') drawPaused(ctx);
  if (race.phase === 'finished') drawResults(ctx, race);
}

function drawWorld(ctx, race, now, titleMode) {
  drawSky(ctx, race, now);
  drawRoad(ctx, race, now, titleMode);
  drawPlayerCar(ctx, race, now);
}

function drawSky(ctx, race, now) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#1fb6e8');
  g.addColorStop(0.55, '#5fd3f2');
  g.addColorStop(1, '#cdeffb');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H * 0.62);

  // High midday sun.
  const sx = W * 0.78, sy = 92;
  const sg = ctx.createRadialGradient(sx, sy, 8, sx, sy, 120);
  sg.addColorStop(0, 'rgba(255,252,220,1)');
  sg.addColorStop(0.35, 'rgba(255,244,170,0.9)');
  sg.addColorStop(1, 'rgba(255,244,170,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(sx - 130, sy - 130, 260, 260);
  ctx.fillStyle = '#fff8d0';
  ctx.beginPath(); ctx.arc(sx, sy, 42, 0, Math.PI * 2); ctx.fill();

  // Slow white clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 6; i += 1) {
    const cx = ((i * 263 + now * 6) % (W + 320)) - 160;
    const cy = 52 + (i % 3) * 46;
    cloud(ctx, cx, cy, 1 + (i % 2) * 0.35);
  }

  // Distant red-rock mesa ridge along the horizon.
  ctx.fillStyle = '#c65a33';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.62);
  const ridge = [0.62, 0.585, 0.61, 0.565, 0.6, 0.575, 0.615, 0.59, 0.62];
  for (let i = 0; i <= 8; i += 1) ctx.lineTo((W / 8) * i, H * ridge[i]);
  ctx.lineTo(W, H * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a84322';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.62);
  for (let i = 0; i <= 8; i += 1) ctx.lineTo((W / 8) * i, H * (ridge[i] + 0.02));
  ctx.lineTo(W, H * 0.62);
  ctx.closePath();
  ctx.fill();
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 62 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 42 * s, y + 6 * s, 44 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 44 * s, y + 7 * s, 40 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawRoad(ctx, race, now, titleMode) {
  const { segments } = race.track;
  const baseSeg = findSegment(segments, race.playerZ);
  const basePct = (race.playerZ % SEG_LEN) / SEG_LEN;
  const playerSeg = findSegment(segments, race.playerZ + CAMERA_HEIGHT * CAMERA_DEPTH);
  const playerPct = ((race.playerZ + CAMERA_HEIGHT * CAMERA_DEPTH) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;

  let x = 0;
  let dx = -(baseSeg.curve * basePct);

  const camZ = race.playerZ - CAMERA_HEIGHT * CAMERA_DEPTH;
  const camX = race.playerX * ROAD_HALF + baseSeg.p1.world.x;
  const camY = playerY + CAMERA_HEIGHT + race.playerY * 0.9;

  let maxY = H;
  const toDraw = [];
  for (let n = 0; n < DRAW_DISTANCE; n += 1) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = 1 - n / DRAW_DISTANCE;
    seg.clip = maxY;
    const zOff = seg.looped ? TRACK_LENGTH : 0;
    projectPoint(seg.p1, camX - x, camY, camZ - zOff, W, H);
    projectPoint(seg.p2, camX - x - dx, camY, camZ - zOff, W, H);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    toDraw.push(seg);
    maxY = seg.p1.screen.y;
  }
  // Paint far to near so near road covers far road.
  for (let i = toDraw.length - 1; i >= 0; i -= 1) {
    const seg = toDraw[i];
    drawRoadSegment(ctx, seg, race);
    if (seg.finish && !titleMode) drawFinishArch(ctx, seg, race);
  }
  // Sprites and cars, far to near, clipped by the road's edge.
  for (let i = toDraw.length - 1; i >= 0; i -= 1) {
    const seg = toDraw[i];
    for (const spr of seg.sprites) drawScenery(ctx, seg, spr, race);
    drawSegmentCars(ctx, seg, race);
  }
}

function drawRoadSegment(ctx, seg, race) {
  const x1 = seg.p1.screen.x, y1 = seg.p1.screen.y, w1 = seg.p1.screen.w;
  const x2 = seg.p2.screen.x, y2 = seg.p2.screen.y, w2 = seg.p2.screen.w;
  const fog = seg.fog;

  // Golden sand on both shoulders.
  ctx.fillStyle = seg.sand ? '#e6bd72' : '#dfb264';
  ctx.fillRect(0, y2, W, y1 - y2);
  // Pale fog wash so far segments melt into the horizon.
  ctx.fillStyle = `rgba(205,239,251,${(1 - fog) * 0.55})`;
  ctx.fillRect(0, y2, W, y1 - y2);

  // Asphalt.
  const roadGrad = ctx.createLinearGradient(0, y2, 0, y1);
  roadGrad.addColorStop(0, '#565664');
  roadGrad.addColorStop(1, '#43434f');
  ctx.fillStyle = roadGrad;
  ctx.beginPath();
  ctx.moveTo(x1 - w1, y1); ctx.lineTo(x1 + w1, y1);
  ctx.lineTo(x2 + w2, y2); ctx.lineTo(x2 - w2, y2);
  ctx.closePath();
  ctx.fill();

  // Red / white rumble strips.
  const r1 = w1 / 5, r2 = w2 / 5;
  ctx.fillStyle = seg.sand ? '#e0342b' : '#f4ede2';
  ctx.beginPath();
  ctx.moveTo(x1 - w1 - r1, y1); ctx.lineTo(x1 - w1, y1);
  ctx.lineTo(x2 - w2, y2); ctx.lineTo(x2 - w2 - r2, y2);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x1 + w1 + r1, y1); ctx.lineTo(x1 + w1, y1);
  ctx.lineTo(x2 + w2, y2); ctx.lineTo(x2 + w2 + r2, y2);
  ctx.closePath(); ctx.fill();

  // Dashed centre line.
  if (!seg.finish && !seg.gap) {
    const lw1 = Math.max(2, w1 / 32), lw2 = Math.max(2, w2 / 32);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(x1 - lw1, y1); ctx.lineTo(x1 + lw1, y1);
    ctx.lineTo(x2 + lw2, y2); ctx.lineTo(x2 - lw2, y2);
    ctx.closePath(); ctx.fill();
  }

  // Checkered finish line on the road.
  if (seg.finish) drawCheckers(ctx, x1, y1, w1, x2, y2, w2);
  // Dry wash gap: sandy strip across the road after the ramp.
  if (seg.gap) {
    ctx.fillStyle = '#d9a95c';
    ctx.beginPath();
    ctx.moveTo(x1 - w1, y1); ctx.lineTo(x1 + w1, y1);
    ctx.lineTo(x2 + w2, y2); ctx.lineTo(x2 - w2, y2);
    ctx.closePath(); ctx.fill();
  }
  // Glowing boost chevrons on the asphalt.
  if (seg.boostPad) drawBoostPad(ctx, x1, y1, w1, x2, y2, w2, race);
  // Wood-and-rock jump ramp lip.
  if (seg.ramp) {
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.moveTo(x1 - w1, y1); ctx.lineTo(x1 + w1, y1);
    ctx.lineTo(x2 + w2, y2); ctx.lineTo(x2 - w2, y2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(x1 - w1 * 0.9, y1 - (y1 - y2) * 0.25); ctx.lineTo(x1 + w1 * 0.9, y1 - (y1 - y2) * 0.25);
    ctx.lineTo(x2 + w2 * 0.9, y2); ctx.lineTo(x2 - w2 * 0.9, y2);
    ctx.closePath(); ctx.fill();
    text(ctx, 'JUMP', (x1 + x2) / 2, (y1 + y2) / 2, Math.max(10, w1 / 14), '#7d1017', 'center');
  }
}

function drawCheckers(ctx, x1, y1, w1, x2, y2, w2) {
  const cols = 10;
  for (let i = 0; i < cols; i += 1) {
    const a1 = x1 - w1 + (2 * w1 * i) / cols;
    const a2 = x1 - w1 + (2 * w1 * (i + 1)) / cols;
    const b1 = x2 - w2 + (2 * w2 * i) / cols;
    const b2 = x2 - w2 + (2 * w2 * (i + 1)) / cols;
    ctx.fillStyle = i % 2 === 0 ? '#111111' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(a1, y1); ctx.lineTo(a2, y1); ctx.lineTo(b2, y2); ctx.lineTo(b1, y2);
    ctx.closePath(); ctx.fill();
  }
}

function drawBoostPad(ctx, x1, y1, w1, x2, y2, w2, race) {
  const pulse = 0.75 + 0.25 * Math.sin(race.time * 9);
  ctx.fillStyle = `rgba(255,140,0,${0.55 * pulse})`;
  ctx.beginPath();
  ctx.moveTo(x1 - w1 * 0.7, y1); ctx.lineTo(x1 + w1 * 0.7, y1);
  ctx.lineTo(x2 + w2 * 0.7, y2); ctx.lineTo(x2 - w2 * 0.7, y2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe14d';
  for (let c = 0; c < 2; c += 1) {
    const t = 0.35 + c * 0.3;
    const cx = x1 + (x2 - x1) * t;
    const cy = y1 + (y2 - y1) * t;
    const cw = (w1 + (w2 - w1) * t) * 0.55;
    const ch = (y1 - y2) * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx - cw, cy - ch); ctx.lineTo(cx, cy + ch); ctx.lineTo(cx + cw, cy - ch);
    ctx.lineTo(cx + cw * 0.7, cy - ch * 1.6); ctx.lineTo(cx, cy); ctx.lineTo(cx - cw * 0.7, cy - ch * 1.6);
    ctx.closePath(); ctx.fill();
  }
}

// The giant natural rock arch over the finish line, with a checkered
// banner and big FINISH lettering. Drawn from the finish segment's
// projected corners so it stands over the road at any distance.
function drawFinishArch(ctx, seg, race) {
  const x1 = seg.p1.screen.x, y1 = seg.p1.screen.y, w1 = seg.p1.screen.w;
  const x2 = seg.p2.screen.x, y2 = seg.p2.screen.y, w2 = seg.p2.screen.w;
  const topY = y1 - w1 * 1.05;
  const topY2 = y2 - w2 * 1.05;
  if (topY < -40) return;
  // Rock pillars.
  ctx.fillStyle = '#a84322';
  ctx.beginPath();
  ctx.moveTo(x1 - w1 * 1.28, y1); ctx.lineTo(x1 - w1 * 0.98, y1);
  ctx.lineTo(x2 - w2 * 0.98, topY2); ctx.lineTo(x2 - w2 * 1.28, topY2);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x1 + w1 * 0.98, y1); ctx.lineTo(x1 + w1 * 1.28, y1);
  ctx.lineTo(x2 + w2 * 1.28, topY2); ctx.lineTo(x2 + w2 * 0.98, topY2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c65a33';
  ctx.beginPath();
  ctx.moveTo(x1 - w1 * 1.28, y1); ctx.lineTo(x1 - w1 * 0.98, y1);
  ctx.lineTo(x2 - w2 * 0.98, topY2); ctx.lineTo(x2 - w2 * 1.28, topY2);
  ctx.closePath(); ctx.fill();
  // Arch span.
  ctx.fillStyle = '#b5502e';
  ctx.beginPath();
  ctx.moveTo(x1 - w1 * 1.28, topY); ctx.lineTo(x1 + w1 * 1.28, topY);
  ctx.lineTo(x2 + w2 * 1.28, topY2 - w2 * 0.28); ctx.lineTo(x2 - w2 * 1.28, topY2 - w2 * 0.28);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8f3a20';
  ctx.beginPath();
  ctx.moveTo(x1 - w1 * 1.28, topY); ctx.lineTo(x1 + w1 * 1.28, topY);
  ctx.lineTo(x2 + w2 * 1.28, topY2 - w2 * 0.28); ctx.lineTo(x2 - w2 * 1.28, topY2 - w2 * 0.28);
  ctx.closePath();
  ctx.fill();
  // Checkered banner across the span.
  const bx = x1 - w1 * 1.05, bw = w1 * 2.1;
  const by = topY + w1 * 0.1, bh = Math.max(14, w1 * 0.22);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(bx, by, bw, bh);
  const sq = bw / 14;
  ctx.fillStyle = '#111111';
  for (let i = 0; i < 14; i += 1) {
    if (i % 2 === 0) ctx.fillRect(bx + i * sq, by, sq, bh / 2);
    else ctx.fillRect(bx + i * sq, by + bh / 2, sq, bh / 2);
  }
  // The giant FINISH lettering is hidden while the results screen is
  // up, so it cannot bleed through the translucent results overlay.
  // The rock arch and its checkered banner still show.
  if (race.phase !== 'finished') {
    const fs = Math.max(18, w1 * 0.34);
    textStroke(ctx, '★ FINISH ★', x1, by + bh + fs * 0.95, fs, '#ffffff', 'center');
  }
}

function drawScenery(ctx, seg, spr, race) {
  const scale = seg.p1.screen.scale;
  const destX = seg.p1.screen.x + scale * spr.offset * ROAD_HALF * (W / 2);
  const destY = seg.p1.screen.y;
  if (destX < -300 || destX > W + 300 || destY > H) return;
  const w = spr.w * ROAD_HALF * 2 * scale * (W / 2);
  const h = spr.h * ROAD_HALF * 2 * scale * (H / 2);
  if (w < 2 || h < 2) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, 0.35 + seg.fog * 0.65);
  if (spr.kind === 'mesa' || spr.kind === 'butte') drawMesa(ctx, destX, destY, w, h, spr);
  else if (spr.kind === 'cactus') drawCactus(ctx, destX, destY, w, h, spr);
  else if (spr.kind === 'rock') drawRock(ctx, destX, destY, w, h, spr);
  else drawBush(ctx, destX, destY, w, h, spr);
  ctx.restore();
}

function drawMesa(ctx, x, y, w, h, spr) {
  ctx.fillStyle = shade('#b5502e', spr.shade);
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.lineTo(x - w * 0.85, y - h * 0.75);
  ctx.lineTo(x - w * 0.7, y - h);
  ctx.lineTo(x + w * 0.7, y - h);
  ctx.lineTo(x + w * 0.85, y - h * 0.75);
  ctx.lineTo(x + w, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade('#8f3a20', spr.shade);
  ctx.fillRect(x - w * 0.7, y - h * 0.55, w * 1.4, h * 0.08);
  ctx.fillRect(x - w * 0.55, y - h * 0.3, w * 1.1, h * 0.06);
  ctx.fillStyle = shade('#d97b4a', spr.shade);
  ctx.fillRect(x - w * 0.7, y - h, w * 1.4, h * 0.12);
}

function drawCactus(ctx, x, y, w, h, spr) {
  ctx.fillStyle = shade('#2e7d4f', spr.shade);
  const cw = Math.max(2, w * 0.28);
  roundRect(ctx, x - cw / 2, y - h, cw, h, cw / 2); ctx.fill();
  roundRect(ctx, x - w * 0.55, y - h * 0.72, cw * 0.7, h * 0.3, cw / 3); ctx.fill();
  roundRect(ctx, x + w * 0.55 - cw * 0.7, y - h * 0.6, cw * 0.7, h * 0.3, cw / 3); ctx.fill();
  ctx.fillStyle = shade('#3a9a63', spr.shade);
  ctx.fillRect(x - cw / 2, y - h, cw * 0.35, h);
}

function drawRock(ctx, x, y, w, h, spr) {
  ctx.fillStyle = shade('#9c5a38', spr.shade);
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.lineTo(x - w * 0.5, y - h);
  ctx.lineTo(x + w * 0.4, y - h * 0.85);
  ctx.lineTo(x + w, y);
  ctx.closePath(); ctx.fill();
}

function drawBush(ctx, x, y, w, h, spr) {
  ctx.fillStyle = shade('#7a9a3a', spr.shade);
  ctx.beginPath();
  ctx.ellipse(x, y - h / 2, w, h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

function drawSegmentCars(ctx, seg, race) {
  for (const r of race.rivals) {
    const rSeg = findSegment(race.track.segments, r.z);
    if (rSeg.index !== seg.index) continue;
    const scale = seg.p1.screen.scale;
    const carX = seg.p1.screen.x + scale * r.x * ROAD_HALF * (W / 2);
    const carY = seg.p1.screen.y;
    // A car's screen size follows the same perspective as the road:
    // its world width is a fraction of the road width, scaled by the
    // segment's perspective scale.
    drawCar(ctx, carX, carY, scale * (W / 2) * 2, r.driver, false, r.driver.name, race);
  }
}

// A rear-view race car, drawn from canvas shapes and sized by s, the
// perspective size factor. Name tags sit on dark plates.
function drawCar(ctx, x, y, s, driver, isPlayer, tag, race) {
  if (s < 0.02) return;
  const cw = 210 * s, ch = 105 * s;
  ctx.save();
  ctx.translate(x, y);
  // Shadow (hidden for the player while airborne: the road shadow in
  // drawPlayerCar shows the height instead).
  if (!(race.airborne && isPlayer)) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(0, 4 * s, cw * 0.55, 10 * s, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Body.
  ctx.fillStyle = driver.color;
  roundRect(ctx, -cw / 2, -ch, cw, ch * 0.82, 14 * s); ctx.fill();
  // Cabin + roof.
  ctx.fillStyle = driver.dark;
  roundRect(ctx, -cw * 0.32, -ch * 1.28, cw * 0.64, ch * 0.42, 10 * s); ctx.fill();
  ctx.fillStyle = '#1d2b3a';
  roundRect(ctx, -cw * 0.27, -ch * 1.24, cw * 0.54, ch * 0.3, 8 * s); ctx.fill();
  // Spoiler.
  ctx.fillStyle = driver.dark;
  ctx.fillRect(-cw * 0.48, -ch * 1.52, cw * 0.96, ch * 0.1);
  ctx.fillRect(-cw * 0.42, -ch * 1.44, ch * 0.1, ch * 0.16);
  ctx.fillRect(cw * 0.32, -ch * 1.44, ch * 0.1, ch * 0.16);
  // Wheels.
  ctx.fillStyle = '#151515';
  roundRect(ctx, -cw * 0.52, -ch * 0.32, cw * 0.14, ch * 0.34, 4 * s); ctx.fill();
  roundRect(ctx, cw * 0.38, -ch * 0.32, cw * 0.14, ch * 0.34, 4 * s); ctx.fill();
  // Tail lights.
  ctx.fillStyle = '#ff2e2e';
  roundRect(ctx, -cw * 0.46, -ch * 0.62, cw * 0.2, ch * 0.1, 3 * s); ctx.fill();
  roundRect(ctx, cw * 0.26, -ch * 0.62, cw * 0.2, ch * 0.1, 3 * s); ctx.fill();
  // Number plate.
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, -cw * 0.14, -ch * 0.6, cw * 0.28, ch * 0.16, 3 * s); ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.font = `900 ${Math.max(6, ch * 0.14)}px Arial`;
  ctx.textAlign = 'center';
  ctx.fillText(isPlayer ? '1' : driver.name[0], 0, -ch * 0.47);
  ctx.restore();

  // Name tag on a dark plate, above the car.
  if (tag && s > 0.12) {
    const fs = Math.max(11, 26 * s);
    ctx.font = `900 ${fs}px Arial`;
    const tw = ctx.measureText(tag).width + fs * 0.9;
    ctx.fillStyle = 'rgba(20,10,5,0.82)';
    roundRect(ctx, x - tw / 2, y - ch * 1.62 - fs * 1.5, tw, fs * 1.5, 5); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(tag, x, y - ch * 1.62 - fs * 0.28);
  }
}

function drawPlayerCar(ctx, race, now) {
  if (race.phase === 'title') return;
  const tilt = race.steer * 0.06;
  const lift = race.playerY * 0.09;
  const baseY = H - 26 - lift;
  const baseX = W / 2 + race.steer * 14;
  const scale = 0.74;
  ctx.save();
  ctx.translate(baseX, baseY);
  ctx.rotate(tilt);
  ctx.translate(-baseX, -baseY);
  // Dust trail.
  if (race.dust > 0.05 || race.offroad) {
    ctx.fillStyle = `rgba(224,190,130,${0.5 * race.dust + 0.15})`;
    for (let i = 0; i < 7; i += 1) {
      const dx = Math.sin(now * 0.01 + i * 2.3) * 46;
      ctx.beginPath();
      ctx.ellipse(baseX + dx - 60 + i * 18, baseY - 8 - i * 7, 26 + i * 4, 12 + i * 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Boost flames.
  if (race.boost > 0 || race.boostFlash > 0) {
    const fl = 0.8 + 0.3 * Math.sin(now * 0.6);
    ctx.fillStyle = '#ff7a00';
    ctx.beginPath();
    ctx.moveTo(baseX - 70, baseY - 46); ctx.lineTo(baseX - 30, baseY - 46 - 70 * fl);
    ctx.lineTo(baseX + 10, baseY - 46); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(baseX + 30, baseY - 46); ctx.lineTo(baseX + 70, baseY - 46 - 56 * fl);
    ctx.lineTo(baseX + 110, baseY - 46); ctx.closePath(); ctx.fill();
  }
  drawCar(ctx, baseX, baseY, scale, { color: '#d21f2b', dark: '#7d1017', name: 'AYANG' }, true, null, race);
  ctx.restore();
  // While airborne the car's shadow stays on the road and shrinks as
  // the car climbs, so the jump reads as height, not a camera move.
  if (race.airborne) {
    const sh = Math.max(0.35, 1 - lift / 140);
    ctx.fillStyle = `rgba(0,0,0,${0.4 * sh})`;
    ctx.beginPath(); ctx.ellipse(baseX, H - 24, 78 * sh, 10 * sh, 0, 0, Math.PI * 2); ctx.fill();
    textStroke(ctx, 'AIRBORNE!', W / 2, H * 0.42, 44, '#ffd94d', 'center');
  }
  // Speed lines while boosting.
  if (race.boost > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 10; i += 1) {
      const y = 60 + ((i * 67 + now * 2.4) % 600);
      ctx.beginPath(); ctx.moveTo(i % 2 === 0 ? 20 : W - 120, y); ctx.lineTo(i % 2 === 0 ? 140 : W - 20, y + 8); ctx.stroke();
    }
  }
}

function drawHud(ctx, race) {
  // Top-left: LAP + position.
  ctx.fillStyle = 'rgba(20,10,5,0.72)';
  roundRect(ctx, 16, 14, 300, 108, 12); ctx.fill();
  text(ctx, `LAP ${Math.min(race.lap, LAPS)}/${LAPS}`, 34, 62, 44, '#ffffff');
  text(ctx, `P${race.position}`, 34, 112, 50, race.position === 1 ? '#ffd94d' : '#ffffff');
  text(ctx, 'RED ROCK RUSH', 208, 112, 15, '#ffd94d', 'left', 800);

  // Centre-top: race timer + last/best lap.
  ctx.fillStyle = 'rgba(20,10,5,0.72)';
  roundRect(ctx, W / 2 - 190, 14, 380, 96, 12); ctx.fill();
  text(ctx, fmtTime(race.time), W / 2, 58, 44, '#ffffff', 'center');
  text(ctx, `LAST ${fmtTime(race.lastLap)}   BEST ${fmtTime(race.bestLap)}`, W / 2, 92, 16, '#ffd94d', 'center', 800);

  // Top-right: speed + boost meter.
  ctx.fillStyle = 'rgba(20,10,5,0.72)';
  roundRect(ctx, W - 316, 14, 300, 108, 12); ctx.fill();
  text(ctx, String(kmh(race)), W - 110, 88, 64, '#ffffff', 'right');
  text(ctx, 'km/h', W - 34, 88, 18, '#ffd94d', 'right', 800);
  const bw = 260, bx = W - 296, by = 96;
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, bx, by, bw, 14, 7); ctx.fill();
  const boostPct = race.boost > 0 ? 1 : 0;
  ctx.fillStyle = race.boost > 0 ? '#ff7a00' : '#c9a227';
  roundRect(ctx, bx, by, bw * Math.max(boostPct, race.boost > 0 ? 1 : 0.08), 14, 7); ctx.fill();
  text(ctx, race.boost > 0 ? 'BOOST!' : 'BOOST PAD', bx, by - 4, 13, '#ffffff', 'left', 800);

  drawProgressBar(ctx, race);
  drawMinimap(ctx, race);
}

function drawProgressBar(ctx, race) {
  const bx = 16, by = H - 56, bw = 340, bh = 30;
  ctx.fillStyle = 'rgba(20,10,5,0.72)';
  roundRect(ctx, bx - 8, by - 22, bw + 16, bh + 30, 10); ctx.fill();
  text(ctx, 'RACE', bx, by - 4, 13, '#ffd94d', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, bx, by, bw, 12, 6); ctx.fill();
  const dots = [{ name: 'AYANG', color: '#ff2e2e', prog: progressOf(race, race.playerZ, race.completed) }];
  for (const r of race.rivals) dots.push({ name: r.driver.name, color: r.driver.color, prog: progressOf(race, r.z, r.completed) });
  for (const d of dots) {
    const t = Math.max(0, Math.min(1, d.prog / (LAPS * TRACK_LENGTH + GRID_BACK)));
    ctx.fillStyle = d.color;
    ctx.beginPath(); ctx.arc(bx + t * bw, by + 6, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(bx + bw - 4, by - 8); ctx.lineTo(bx + bw + 8, by + 6); ctx.lineTo(bx + bw - 4, by + 20);
  ctx.closePath(); ctx.fill();

  // FINISH marker at the right end of the bar: a checkered flag on a
  // pole with a FINISH label, so the finish line reads on the HUD.
  const fx = bx + bw + 6;
  const fy = by - 20;
  const fw = 24, fh = 14;
  for (let cxi = 0; cxi < 4; cxi += 1) {
    for (let cyi = 0; cyi < 2; cyi += 1) {
      ctx.fillStyle = (cxi + cyi) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(fx - fw + cxi * (fw / 4), fy + cyi * (fh / 2), fw / 4, fh / 2);
    }
  }
  ctx.strokeStyle = 'rgba(40,10,5,0.85)';
  ctx.lineWidth = 1;
  ctx.strokeRect(fx - fw, fy, fw, fh);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(fx - 1, fy, 3, 18);
  text(ctx, 'FINISH', fx - fw - 6, by - 4, 13, '#ffd94d', 'right', 800);
}

function drawMinimap(ctx, race) {
  const mx = W - 236, my = H - 178, mw = 220, mh = 140;
  ctx.fillStyle = 'rgba(20,10,5,0.72)';
  roundRect(ctx, mx - 8, my - 26, mw + 16, mh + 34, 10); ctx.fill();
  text(ctx, 'CANYON LOOP', mx + 4, my - 8, 13, '#ffd94d', 'left', 800);
  // A stylised canyon loop: an ellipse the four dots travel around,
  // placed by race progress so the field's shape reads at a glance.
  const cx = mx + mw / 2, cy = my + mh / 2 + 4;
  ctx.strokeStyle = '#e8c07a';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(cx, cy, 92, 52, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(cx, cy, 92, 52, 0, 0, Math.PI * 2); ctx.stroke();
  const dots = [{ color: '#ff2e2e', prog: progressOf(race, race.playerZ, race.completed) }];
  for (const r of race.rivals) dots.push({ color: r.driver.color, prog: progressOf(race, r.z, r.completed) });
  for (const d of dots) {
    const f = Math.max(0, Math.min(1, d.prog / (LAPS * TRACK_LENGTH + GRID_BACK)));
    const a = -Math.PI / 2 + f * Math.PI * 2;
    ctx.fillStyle = d.color;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 92, cy + Math.sin(a) * 52, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawCountdown(ctx, race) {
  const label = race.countdown > 0 ? String(race.countdown) : 'GO!';
  // The big number sits low, clear of the FINISH banner on the arch.
  textStroke(ctx, label, W / 2, H * 0.66, 120, race.countdown === 0 ? '#7CFC00' : '#ffffff', 'center');
  textStroke(ctx, 'LIGHTS OUT — HOLD W TO LAUNCH', W / 2, H * 0.66 + 46, 24, '#ffd94d', 'center');
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,10,20,0.55)';
  ctx.fillRect(0, 0, W, H);
  textStroke(ctx, 'PAUSED', W / 2, H / 2, 72, '#ffffff', 'center');
  text(ctx, 'P to resume  •  R to restart', W / 2, H / 2 + 56, 24, '#ffd94d', 'center', 800);
}

function drawTitle(ctx, race) {
  ctx.fillStyle = 'rgba(20,10,5,0.45)';
  ctx.fillRect(0, 0, W, H);
  textStroke(ctx, 'RED ROCK RUSH', W / 2, 168, 92, '#ffffff', 'center');
  textStroke(ctx, '★ CANYON GRAND PRIX ★', W / 2, 222, 34, '#ffd94d', 'center');
  text(ctx, '3 LAPS  •  4 DRIVERS  •  BOOST PADS  •  CANYON JUMP', W / 2, 262, 20, '#ffffff', 'center', 800);

  // Driver grid.
  const cards = [
    { name: 'AYANG', sub: 'YOU — RED', color: '#d21f2b' },
    { name: 'RIO', sub: 'TEAL', color: '#14b8a6' },
    { name: 'SOL', sub: 'AMBER', color: '#f59e0b' },
    { name: 'VERA', sub: 'VIOLET', color: '#8b5cf6' },
  ];
  const cw = 230, gap = 24;
  const x0 = W / 2 - (cw * 4 + gap * 3) / 2;
  for (let i = 0; i < 4; i += 1) {
    const x = x0 + i * (cw + gap);
    ctx.fillStyle = 'rgba(20,10,5,0.78)';
    roundRect(ctx, x, 310, cw, 130, 12); ctx.fill();
    ctx.fillStyle = cards[i].color;
    roundRect(ctx, x + 16, 326, cw - 32, 40, 8); ctx.fill();
    text(ctx, cards[i].name, x + cw / 2, 356, 26, '#ffffff', 'center');
    text(ctx, cards[i].sub, x + cw / 2, 392, 15, '#ffd94d', 'center', 800);
    text(ctx, i === 0 ? 'GRID P4' : `GRID P${i}`, x + cw / 2, 424, 15, '#ffffff', 'center', 800);
  }

  textStroke(ctx, 'PRESS ENTER TO RACE', W / 2, 540, 40, '#ffffff', 'center');
  text(ctx, 'WASD / ARROWS drive  •  P pause  •  R restart  •  M mute', W / 2, 592, 20, '#ffffff', 'center', 800);
  text(ctx, 'Hit the glowing boost pads. Fly the canyon jump. Beat RIO, SOL and VERA.', W / 2, 628, 18, '#ffd94d', 'center', 800);
}

function drawResults(ctx, race) {
  // A TRANSLUCENT overlay over the live finish-line scene: the road,
  // the rock arch, the player car and the full HUD stay visible behind
  // the results, as in the winning v2 finish shot. The giant FINISH
  // lettering is hidden while this screen is up (see drawFinishArch),
  // so nothing bleeds through the panel.
  ctx.fillStyle = 'rgba(16,8,4,0.50)';
  ctx.fillRect(0, 0, W, H);
  const win = race.position === 1;
  // Header sits low enough to clear the centre-top timer panel: the
  // trophy must not cover the LAST / BEST lap line.
  textStroke(ctx, win ? '🏆 YOU WIN!' : `YOU FINISHED P${race.position}`, W / 2, 156, 58, win ? '#ffd94d' : '#ffffff', 'center');
  textStroke(ctx, 'RED ROCK RUSH — CANYON GRAND PRIX', W / 2, 196, 20, '#ffffff', 'center', 800);
  textStroke(ctx, `TOTAL ${fmtTime(race.time)}    BEST LAP ${fmtTime(race.bestLap)}`, W / 2, 238, 24, '#ffd94d', 'center', 800);

  // Podium.
  const order = race.results.slice(0, 3);
  const heights = [120, 84, 60];
  const px = [W / 2 - 170, W / 2 - 510, W / 2 + 290];
  for (let i = 0; i < order.length; i += 1) {
    const r = order[i];
    ctx.fillStyle = r.color;
    roundRect(ctx, px[i], 430 - heights[i], 180, heights[i], 8); ctx.fill();
    textStroke(ctx, `${i + 1}`, px[i] + 90, 430 - heights[i] - 14, 34, '#ffffff', 'center');
    textStroke(ctx, r.name, px[i] + 90, 452, 24, '#ffffff', 'center');
  }

  // Full standings with every driver's finish time. A left-side card
  // (under the 2nd-place podium block), so the player car stays
  // visible at bottom-centre and the progress bar / minimap stay clear.
  const sx = 16, sy = 460;
  ctx.fillStyle = 'rgba(20,10,5,0.88)';
  roundRect(ctx, sx, sy, 540, 44 + race.results.length * 33, 12); ctx.fill();
  text(ctx, 'FINAL STANDINGS', sx + 20, sy + 30, 18, '#ffd94d', 'left', 800);
  race.results.forEach((r, i) => {
    const y = sy + 62 + i * 33;
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(sx + 34, y - 7, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}.  ${r.name}${r.you ? '  (YOU)' : ''}`, sx + 54, y, 20, '#ffffff', 'left', 800);
    text(ctx, fmtTime(r.time), sx + 520, y, 20, '#ffffff', 'right', 800);
  });
  // Bottom-right footer, clear of the player car and the minimap.
  textStroke(ctx, 'PRESS R TO RACE AGAIN', W - 16, H - 8, 20, '#ffd94d', 'right', 800);
}
