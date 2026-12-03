// RED ROCK RUSH — synthesised sound. No audio files: every sound is a
// WebAudio oscillator or noise burst built at run time, so the game loads
// nothing over the network.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    engineOsc: null,
    engineGain: null,
    muted: false,
    started: false,
  };

  audio.ensure = function ensure() {
    if (audio.started) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.ctx.destination);
      audio.engineOsc = audio.ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 60;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      const filt = audio.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 900;
      audio.engineOsc.connect(filt);
      filt.connect(audio.engineGain);
      audio.engineGain.connect(audio.master);
      audio.engineOsc.start();
      audio.started = true;
    } catch (err) {
      audio.started = false;
    }
  };

  audio.setEngine = function setEngine(speedPct, boosting) {
    if (!audio.started || audio.muted) {
      if (audio.engineGain) audio.engineGain.gain.value = 0;
      return;
    }
    const f = 55 + speedPct * 190 + (boosting ? 60 : 0);
    audio.engineOsc.frequency.setTargetAtTime(f, audio.ctx.currentTime, 0.05);
    audio.engineGain.gain.setTargetAtTime(0.05 + speedPct * 0.06, audio.ctx.currentTime, 0.1);
  };

  audio.blip = function blip(freq, dur, type, vol) {
    if (!audio.started || audio.muted) return;
    try {
      const o = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.2, audio.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + dur);
      o.connect(g); g.connect(audio.master);
      o.start();
      o.stop(audio.ctx.currentTime + dur);
    } catch (err) { /* sound is optional */ }
  };

  audio.countBeep = function countBeep(final) {
    audio.blip(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.16);
  };

  audio.boostWhoosh = function boostWhoosh() {
    if (!audio.started || audio.muted) return;
    try {
      const dur = 0.7;
      const buf = audio.ctx.createBuffer(1, audio.ctx.sampleRate * dur, audio.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = audio.ctx.createBufferSource();
      src.buffer = buf;
      const filt = audio.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(400, audio.ctx.currentTime);
      filt.frequency.exponentialRampToValueAtTime(3200, audio.ctx.currentTime + dur);
      const g = audio.ctx.createGain();
      g.gain.setValueAtTime(0.3, audio.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + dur);
      src.connect(filt); filt.connect(g); g.connect(audio.master);
      src.start();
    } catch (err) { /* sound is optional */ }
  };

  audio.thud = function thud() {
    audio.blip(90, 0.25, 'sine', 0.35);
  };

  audio.fanfare = function fanfare() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      setTimeout(() => audio.blip(f, 0.35, 'triangle', 0.22), i * 130);
    });
  };

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
    return audio.muted;
  };

  return audio;
}
