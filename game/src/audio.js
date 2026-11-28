// All of Flipfall Isles' sound is synthesized here with the Web Audio API:
// short shaped blips for mining and building, a rising whoosh for the flip,
// a sunstone chime, and small fanfares for winning and losing. No files.

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  /** Browsers start audio suspended; call this from the first real input. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    this.master.connect(this.ctx.destination);
  }

  get now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  tone({ freq, endFreq = null, dur = 0.12, type = 'square', gain = 0.2, delay = 0, attack = 0.006, detune = 0 }) {
    if (!this.ctx || this.muted) return;
    const t = this.now + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (detune) osc.detune.setValueAtTime(detune, t);
    if (endFreq !== null && endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), t + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  noise({ dur = 0.12, gain = 0.1, delay = 0, filter = 900, sweepTo = null }) {
    if (!this.ctx || this.muted) return;
    const t = this.now + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(filter, t);
    if (sweepTo) bp.frequency.exponentialRampToValueAtTime(Math.max(60, sweepTo), t + dur);
    bp.Q.value = 0.9;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(amp).connect(this.master);
    src.start(t);
  }

  mine(kind = 'stone') {
    if (kind === 'wood') {
      this.tone({ freq: 190, endFreq: 120, dur: 0.1, type: 'triangle', gain: 0.22 });
      this.noise({ dur: 0.07, gain: 0.1, filter: 1200 });
    } else if (kind === 'leaf') {
      this.noise({ dur: 0.09, gain: 0.14, filter: 2600, sweepTo: 900 });
    } else if (kind === 'cloud') {
      this.tone({ freq: 520, endFreq: 260, dur: 0.14, type: 'sine', gain: 0.18 });
    } else if (kind === 'soil') {
      this.noise({ dur: 0.08, gain: 0.16, filter: 700, sweepTo: 300 });
    } else {
      this.tone({ freq: 320, endFreq: 180, dur: 0.07, type: 'square', gain: 0.12 });
      this.noise({ dur: 0.06, gain: 0.13, filter: 1700, sweepTo: 600 });
    }
  }

  place() {
    this.tone({ freq: 150, endFreq: 96, dur: 0.09, type: 'triangle', gain: 0.24 });
    this.noise({ dur: 0.05, gain: 0.07, filter: 600 });
  }

  jump() {
    this.tone({ freq: 300, endFreq: 480, dur: 0.09, type: 'sine', gain: 0.1 });
  }

  flip() {
    this.tone({ freq: 180, endFreq: 900, dur: 0.34, type: 'sawtooth', gain: 0.1 });
    this.tone({ freq: 120, endFreq: 640, dur: 0.3, type: 'sine', gain: 0.12, delay: 0.02 });
    this.noise({ dur: 0.4, gain: 0.1, filter: 400, sweepTo: 2200 });
    this.tone({ freq: 880, endFreq: 1320, dur: 0.16, type: 'triangle', gain: 0.09, delay: 0.26 });
  }

  collect(step = 0) {
    const base = 660 * Math.pow(2, step / 12);
    this.tone({ freq: base, dur: 0.14, type: 'triangle', gain: 0.18 });
    this.tone({ freq: base * 1.5, dur: 0.18, type: 'sine', gain: 0.12, delay: 0.05 });
    this.tone({ freq: base * 2, dur: 0.24, type: 'sine', gain: 0.08, delay: 0.11 });
  }

  portal() {
    const notes = [392, 523, 659, 784, 1046];
    notes.forEach((f, i) => {
      this.tone({ freq: f, dur: 0.5, type: 'sine', gain: 0.11, delay: i * 0.09 });
      this.tone({ freq: f * 2, dur: 0.3, type: 'triangle', gain: 0.045, delay: i * 0.09 });
    });
  }

  hurt() {
    this.tone({ freq: 240, endFreq: 80, dur: 0.4, type: 'sawtooth', gain: 0.15 });
    this.noise({ dur: 0.35, gain: 0.12, filter: 500, sweepTo: 120 });
  }

  win() {
    const melody = [523, 659, 784, 1046, 1318, 1046, 1318];
    melody.forEach((f, i) => {
      this.tone({ freq: f, dur: 0.4, type: 'triangle', gain: 0.13, delay: i * 0.12 });
      this.tone({ freq: f / 2, dur: 0.45, type: 'sine', gain: 0.09, delay: i * 0.12 });
    });
    this.tone({ freq: 1568, dur: 1.1, type: 'sine', gain: 0.08, delay: 0.95 });
  }

  lose() {
    const melody = [440, 392, 330, 262, 196];
    melody.forEach((f, i) => {
      this.tone({ freq: f, dur: 0.5, type: 'triangle', gain: 0.12, delay: i * 0.16 });
      this.tone({ freq: f / 2, dur: 0.55, type: 'sine', gain: 0.08, delay: i * 0.16 });
    });
    this.noise({ dur: 0.8, gain: 0.06, filter: 700, sweepTo: 120, delay: 0.2 });
  }
}
