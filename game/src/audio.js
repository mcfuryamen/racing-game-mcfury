// All sound is synthesised with WebAudio — no audio files, no network.
// An engine hum that follows speed, a skid hiss, countdown beeps and a
// little finish fanfare. Everything is created lazily on the first user
// gesture, so loading the page never needs audio permission.
export function makeAudio() {
  const audio = {
    ctx: null, engineOsc: null, engineOsc2: null, engineGain: null,
    skidGain: null, muted: false, started: false,
  };

  /** Create the graph on first interaction. Safe to call repeatedly. */
  audio.ensure = function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      audio.ctx = ctx;
      const gain = ctx.createGain();
      gain.gain.value = 0.0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 60;
      const osc2 = ctx.createOscillator();
      osc2.type = 'square';
      osc2.frequency.value = 92;
      const gain2 = ctx.createGain();
      gain2.gain.value = 0.4;
      osc.connect(filter);
      osc2.connect(gain2);
      gain2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc2.start();
      audio.engineOsc = osc;
      audio.engineOsc2 = osc2;
      audio.engineGain = gain;
      // Skid: looped white noise through a bandpass, gain normally 0.
      const noiseLen = ctx.sampleRate * 1;
      const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < noiseLen; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1400;
      const skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      noise.start();
      audio.skidGain = skidGain;
      audio.started = true;
    } catch {
      audio.ctx = null;
    }
  };

  /** Call every frame with the player's speed (px/s) and drift state. */
  audio.update = function update(speed, drifting, racing) {
    if (!audio.ctx || !audio.engineOsc) return;
    const t = audio.ctx.currentTime;
    const norm = Math.min(1, speed / 340);
    const freq = 55 + norm * 165;
    audio.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    audio.engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.05);
    audio.engineGain.gain.setTargetAtTime(racing && !audio.muted ? 0.05 + norm * 0.05 : 0, t, 0.1);
    audio.skidGain.gain.setTargetAtTime(drifting && racing && !audio.muted ? 0.09 : 0, t, 0.05);
  };

  function beep(freq, dur, when, vol) {
    if (!audio.ctx) return;
    const t = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  audio.countdownBeep = function countdownBeep(final) {
    if (!audio.ctx) return;
    beep(final ? 880 : 440, final ? 0.5 : 0.18, 0, 0.25);
  };

  /** A short rising arpeggio when the player crosses the finish line. */
  audio.fanfare = function fanfare() {
    if (!audio.ctx) return;
    [523, 659, 784, 1047].forEach((freq, i) => beep(freq, 0.35, i * 0.12, 0.22));
  };

  return audio;
}
