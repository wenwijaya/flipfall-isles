// Every sound in Flipfall Isles is synthesised with the Web Audio API: a mined block's thock, a
// placed block's click, the flip whoosh, the sunstone chime, the win arpeggio and the hurt thud.
// No audio files, no network. The context opens on the first click or key press.

export function createAudio() {
  let ctx = null;
  let master = null;
  let noise = null;
  let muted = false;

  function unlock() {
    if (!ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.42;
      master.connect(ctx.destination);
      noise = makeNoise(ctx);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function makeNoise(context) {
    const seconds = 1;
    const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + white * 0.4) * 0.7;
      data[i] = last;
    }
    return buffer;
  }

  function tone({ freq, to = freq, dur = 0.2, type = 'sine', gain = 0.2, delay = 0, attack = 0.005 }) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function whoosh({ dur = 0.5, gain = 0.25, from = 300, to = 2400, q = 1.4, delay = 0 }) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(to, t0 + dur * 0.6);
    filter.frequency.exponentialRampToValueAtTime(from * 1.2, t0 + dur);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.35);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(amp).connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.42;
      return muted;
    },
    /** A mined block: a low woody thock plus a bit of grit. */
    mine(hard = 0.4) {
      const base = 190 - hard * 70;
      tone({ freq: base, to: base * 0.55, dur: 0.13, type: 'triangle', gain: 0.26 });
      whoosh({ dur: 0.09, gain: 0.1, from: 900, to: 400, q: 0.7 });
    },
    /** A placed block: a bright click. */
    place() {
      whoosh({ dur: 0.07, gain: 0.13, from: 2200, to: 800, q: 1.1 });
      tone({ freq: 420, to: 300, dur: 0.07, type: 'square', gain: 0.08 });
    },
    /** Gravity flipping: a long rising-then-falling wind. */
    flip() {
      whoosh({ dur: 0.62, gain: 0.3, from: 180, to: 2600, q: 1.1 });
      tone({ freq: 120, to: 60, dur: 0.4, type: 'sine', gain: 0.16 });
    },
    /** A sunstone: a two-note crystal chime. */
    gem() {
      tone({ freq: 1046, to: 1046, dur: 0.28, type: 'sine', gain: 0.22 });
      tone({ freq: 1568, to: 1568, dur: 0.4, type: 'sine', gain: 0.14, delay: 0.07 });
      tone({ freq: 2093, to: 2093, dur: 0.5, type: 'triangle', gain: 0.06, delay: 0.14 });
    },
    /** The portal opening: a soft low bloom. */
    open() {
      tone({ freq: 130, to: 320, dur: 1.1, type: 'sine', gain: 0.2 });
      tone({ freq: 262, to: 392, dur: 1.2, type: 'triangle', gain: 0.1, delay: 0.1 });
    },
    /** Winning: a four-note arpeggio. */
    win() {
      [523, 659, 784, 1046].forEach((f, i) => {
        tone({ freq: f, to: f, dur: 0.34, type: 'triangle', gain: 0.18, delay: i * 0.13 });
        tone({ freq: f * 2, to: f * 2, dur: 0.28, type: 'sine', gain: 0.06, delay: i * 0.13 });
      });
    },
    /** Losing a life: a dull thud. */
    hurt() {
      tone({ freq: 150, to: 46, dur: 0.34, type: 'sine', gain: 0.3 });
      whoosh({ dur: 0.2, gain: 0.14, from: 500, to: 120, q: 0.6 });
    },
    /** A soft step tick while walking. */
    step() {
      tone({ freq: 150 + Math.random() * 40, to: 90, dur: 0.05, type: 'triangle', gain: 0.045 });
    },
  };
}
