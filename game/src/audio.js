// Streak Strikers — synthesized sounds. No audio files: every sound is
// built with WebAudio oscillators and filtered noise at run time.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.crowdGain = null;
    this.crowdSrc = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  _noiseBuffer(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _tone(freqA, freqB, dur, type, vol, when = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t0);
    if (freqB !== freqA) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  _noise(dur, filterFreq, vol, type = 'bandpass', when = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(dur + 0.1);
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterFreq;
    f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  click() { this._tone(660, 660, 0.06, 'square', 0.12); }
  kick(power = 0.7) {
    this._tone(150, 45, 0.12, 'sine', 0.35 + 0.3 * power);
    this._noise(0.08, 900, 0.25 * power, 'lowpass');
  }
  pass() { this._tone(220, 90, 0.08, 'sine', 0.2); }
  bounce() { this._tone(120, 60, 0.06, 'sine', 0.15); }
  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i += 1) {
      this._tone(2350, 2150, 0.28, 'square', 0.16, i * 0.36);
      this._tone(2470, 2270, 0.28, 'sine', 0.1, i * 0.36);
    }
  }
  longWhistle() { this.whistle(3); }
  save() { this._noise(0.25, 500, 0.3, 'bandpass'); this._tone(180, 70, 0.18, 'sine', 0.25); }
  post() { this._tone(1180, 1150, 0.35, 'triangle', 0.22); this._tone(590, 580, 0.3, 'sine', 0.15); }

  // Crowd swell: a few seconds of filtered noise rising and falling.
  crowdCheer(big = 1) {
    if (!this.ctx) return;
    const dur = 2.2 * big;
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(dur + 0.2);
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(500, t0);
    f.frequency.linearRampToValueAtTime(900, t0 + 0.4);
    f.frequency.linearRampToValueAtTime(600, t0 + dur);
    f.Q.value = 0.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.34 * big, t0 + 0.35);
    g.gain.linearRampToValueAtTime(0.12, t0 + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.1);
    // A rising "goal" chime over the cheer.
    this._tone(523, 523, 0.16, 'triangle', 0.14, 0.05);
    this._tone(659, 659, 0.16, 'triangle', 0.14, 0.2);
    this._tone(784, 784, 0.3, 'triangle', 0.16, 0.35);
  }

  // Low ambient crowd bed during play (quiet loop, start/stop).
  crowdBed(on) {
    if (!this.ctx) return;
    if (on && !this.crowdSrc) {
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer(3);
      src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 420;
      const g = this.ctx.createGain();
      g.gain.value = 0.05;
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start();
      this.crowdSrc = src;
      this.crowdGain = g;
    } else if (!on && this.crowdSrc) {
      try { this.crowdSrc.stop(); } catch { /* already stopped */ }
      this.crowdSrc = null;
      this.crowdGain = null;
    }
  }

  medal() { this._tone(880, 880, 0.12, 'sine', 0.14); this._tone(1318, 1318, 0.2, 'sine', 0.14, 0.11); }
}
