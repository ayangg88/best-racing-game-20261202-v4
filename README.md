# RED ROCK RUSH — Canyon Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/ayangg88/best-racing-game-20261202-v4/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/ayangg88/best-racing-game-20261202-v4/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A bright midday desert-canyon arcade racer for the
[make.fun best racing game bounty](https://make.fun/c/best-racing-game-20261202-2000).
Race AYANG's red car against RIO, SOL and VERA over 3 laps of the Red Rock
canyon loop: a winding pseudo-3D road past mesas, cacti and buttes, under
a giant natural rock arch at the finish line.

## How to play

```sh
node serve.ts        # http://localhost:8080
```

- **WASD / arrows** — drive and steer (hold the mouse button and move to steer)
- **Enter / click** — start the race
- **P** — pause, **R** — restart, **M** — mute

## What's in the race

- **Boost pads** — glowing chevron fields on the road fire a speed burst
  with flames, speed lines and a whoosh (up to 435 km/h).
- **Canyon jump** — a ramp launches the car over a dry wash; it catches
  real air, then lands in a dust burst.
- **Rubber-band rivals** — RIO (teal), SOL (amber) and VERA (violet) ease
  off when ahead and close in when behind, so the field stays close for
  all three laps.
- **Full race kit** — title screen with driver grid, 3-2-1-GO countdown,
  live P1–P4, lap timing, huge speed readout, boost meter, race-progress
  bar, canyon-loop minimap, and a results screen with every driver's
  finish time plus a podium.
- Synthesised WebAudio engine, skid and chime sounds. No network requests,
  no external files — the game runs from static files in `game/`.

Built with the make.fun kit. Referral code: `ye9vf8mj`.
