/**
 * Sound effects. The moments that matter (a verdict, a guess, a rejection) are
 * short public-domain recordings from public/sfx, cut hard and played loud.
 * Everything small (taps, keys, stamps) is made on the spot with the Web Audio
 * API and kept quiet, so that the big sounds have silence to land in.
 *
 * Three rules keep it fun instead of tiring:
 *  - each play is pitched slightly differently, so repeats never sound stamped out;
 *  - small sounds are nearly silent, big ones are rare, and nothing loops;
 *  - one switch turns it all off, and the choice is remembered.
 *
 * Browsers only allow sound after the person has tapped or typed. Sounds asked
 * for before that are dropped, never queued to burst out later.
 */

export type SfxName =
  // small touches
  | "tap"
  | "pop"
  | "chirp"
  | "boing"
  | "pew"
  | "key"
  | "tick"
  | "blip"
  // things moving
  | "whoosh"
  | "swoosh"
  | "slideUp"
  | "slideDown"
  | "rip"
  // no
  | "bonk"
  | "buzzer"
  | "scratch"
  // paperwork and court
  | "thud"
  | "tok"
  | "gavel"
  | "hit"
  | "harp"
  // drums
  | "roll"
  | "rimshot"
  | "crash"
  // verdicts
  | "ding"
  | "siren"
  | "redSting"
  | "greenChime"
  | "boom"
  | "airhorn"
  | "choir"
  | "sparkle"
  | "ooh"
  // celebrations and commiserations
  | "clocked"
  | "missed"
  | "fanfare"
  | "tada"
  | "popper"
  // reactions
  | "clap"
  | "laugh"
  | "meh"
  // crowd and till: recordings, with a synthesized stand-in until they load
  | "cheer"
  | "boo"
  | "crickets"
  | "kaching"
  // meme hits: recordings, with a synthesized stand-in until they load
  | "doom"
  | "thwack"
  | "slap"
  | "punch"
  | "honk"
  | "squeak"
  | "pipe"
  | "goat"
  | "scream"
  | "glass"
  | "toot"
  | "sting"
  | "bell"
  | "heart"
  | "gasp"
  | "quack"
  | "yay";

const STORAGE_KEY = "rfb:sound";
const CHANGE_EVENT = "rfb:sound";

let context: AudioContext | null = null;
let master: GainNode | null = null;
let soft: GainNode | null = null;
const lastPlayed = new Map<SfxName, number>();

export function sfxEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSfxEnabled(on: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    // Private mode: the choice lasts for this page only.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeSfx(callback: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function audio(): { ctx: AudioContext; out: GainNode; soft: GainNode } | null {
  if (typeof window === "undefined") return null;
  if (!context) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.55;
      // A limiter, so several sounds landing together never get harsh.
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.ratio.value = 8;
      master.connect(limiter).connect(context.destination);
      // A short room echo. Bare tones sound thin and robotic; a little space
      // around them is most of what makes a sound feel like it happened somewhere.
      const room = context.createConvolver();
      room.buffer = roomImpulse(context);
      const send = context.createGain();
      send.gain.value = 0.22;
      master.connect(send).connect(room).connect(limiter);
      // Small sounds go through this, at a fraction of the volume.
      soft = context.createGain();
      soft.gain.value = 0.4;
      soft.connect(master);
    } catch {
      return null;
    }
  }
  return context && master && soft ? { ctx: context, out: master, soft } : null;
}

/** A made-up room: 0.7 seconds of noise that dies away, slightly different in each ear. */
function roomImpulse(ctx: AudioContext): AudioBuffer {
  const frames = Math.floor(ctx.sampleRate * 0.7);
  const impulse = ctx.createBuffer(2, frames, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / frames, 2.6);
  }
  return impulse;
}

// ---------------------------------------------------------------------------
// Recorded sounds
// ---------------------------------------------------------------------------

/**
 * A sound can be a real recording instead of a synthesized one. Put a file in
 * public/sfx and list it in public/sfx/manifest.json:
 *
 *   { "airhorn": "airhorn.mp3", "missed": ["trombone-1.mp3", "trombone-2.mp3"] }
 *
 * Several files for one name are played in rotation. Any name without a
 * recording keeps its synthesized version, so the site works with no files at all.
 */
const samples = new Map<SfxName, AudioBuffer[]>();
/** Sounds that are another recording played slowly: lower, longer, more dramatic. */
const SLOWED: Partial<Record<SfxName, { of: SfxName; rate: number }>> = {
  doom: { of: "boom", rate: 0.6 },
};
let manifestLoading = false;

function loadSamples(ctx: AudioContext): void {
  if (manifestLoading) return;
  manifestLoading = true;
  void fetch("/sfx/manifest.json")
    .then((response) => (response.ok ? response.json() : {}))
    .then(async (manifest: Record<string, string | string[]>) => {
      for (const [name, files] of Object.entries(manifest)) {
        if (!(name in VOICES)) continue;
        for (const file of Array.isArray(files) ? files : [files]) {
          try {
            const bytes = await (await fetch(`/sfx/${file}`)).arrayBuffer();
            const buffer = await ctx.decodeAudioData(bytes);
            samples.set(name as SfxName, [...(samples.get(name as SfxName) ?? []), buffer]);
          } catch {
            // A missing or broken file just means that sound stays synthesized.
          }
        }
      }
    })
    .catch(() => {});
}

/** Starts a recording, if there is one. Returns a function that fades it out and stops it. */
function playSample(ctx: AudioContext, out: AudioNode, name: SfxName, at: number, rate: number): (() => void) | null {
  const slowed = SLOWED[name];
  const buffers = samples.get(slowed ? slowed.of : name);
  if (!buffers?.length) return null;
  const source = ctx.createBufferSource();
  source.buffer = buffers[Math.floor(Math.random() * buffers.length)];
  source.playbackRate.value = rate * (slowed ? slowed.rate : 1);
  const gain = ctx.createGain();
  gain.gain.value = 0.9;
  source.connect(gain).connect(out);
  source.start(at);
  return () => {
    try {
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.12);
      source.stop(now + 0.14);
    } catch {
      // Already finished.
    }
  };
}

/** Call from any tap or key press so later sounds are allowed to play. */
export function unlockSfx(): void {
  const a = audio();
  if (!a) return;
  loadSamples(a.ctx);
  if (a.ctx.state !== "running") void a.ctx.resume().catch(() => {});
}

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

type Tone = {
  type?: OscillatorType;
  /** Start frequency in Hz. */
  f: number;
  /** End frequency, for a slide. */
  to?: number;
  /** Start time in seconds from now. */
  at?: number;
  /** Length in seconds. */
  len: number;
  /** Peak loudness, 0 to 1. */
  vol?: number;
  /** Seconds to reach the peak. Short is percussive, long is soft. */
  attack?: number;
  /** Wobble the pitch, as a trombone player would. */
  vibrato?: number;
  /** A full pitch path in Hz, used instead of `f` and `to`. */
  curve?: number[];
};

function tone(ctx: AudioContext, out: AudioNode, t0: number, k: number, n: Tone): void {
  const start = t0 + (n.at ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = n.type ?? "sine";
  if (n.curve) {
    osc.frequency.setValueCurveAtTime(Float32Array.from(n.curve, (hz) => hz * k), start, n.len);
  } else {
    osc.frequency.setValueAtTime(n.f * k, start);
    if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to * k, start + n.len);
  }
  if (n.vibrato) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 6;
    depth.gain.value = n.vibrato;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(start);
    lfo.stop(start + n.len);
  }
  const peak = n.vol ?? 0.2;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + (n.attack ?? 0.005));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + n.len);
  osc.connect(gain).connect(out);
  osc.start(start);
  osc.stop(start + n.len + 0.02);
}

type Noise = {
  at?: number;
  len: number;
  vol?: number;
  filter: BiquadFilterType;
  /** Filter frequency at the start, and where it sweeps to. */
  f: number;
  to?: number;
  q?: number;
};

function noise(ctx: AudioContext, out: AudioNode, t0: number, n: Noise): void {
  const start = t0 + (n.at ?? 0);
  const frames = Math.max(1, Math.floor(ctx.sampleRate * n.len));
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = n.filter;
  filter.Q.value = n.q ?? 1;
  filter.frequency.setValueAtTime(n.f, start);
  if (n.to) filter.frequency.exponentialRampToValueAtTime(n.to, start + n.len);
  const gain = ctx.createGain();
  const peak = n.vol ?? 0.2;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.03, n.len / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + n.len);
  source.connect(filter).connect(gain).connect(out);
  source.start(start);
  source.stop(start + n.len + 0.02);
}

// ---------------------------------------------------------------------------
// The sounds
// ---------------------------------------------------------------------------

type Voice = (ctx: AudioContext, out: AudioNode, t: number, k: number) => void;

const pick = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

/** A spring: the pitch bounces and settles. */
function springCurve(base: number, depth: number, bounces: number): number[] {
  return Array.from({ length: 48 }, (_, i) => {
    const x = i / 47;
    return base + depth * Math.exp(-4.5 * x) * Math.sin(2 * Math.PI * bounces * x);
  });
}

const VOICES: Record<SfxName, Voice> = {
  // ------------------------------------------------------------ small touches
  // Ordinary buttons. Three slightly different pops, so a run of taps is not one sound repeated.
  tap: (c, o, t, k) => {
    const [f, to, len] = pick([
      [520, 360, 0.05],
      [700, 480, 0.04],
      [400, 860, 0.05],
    ] as const);
    tone(c, o, t, k, { f, to, len, vol: 0.12 });
  },
  // A rising "bloop" for playful choices.
  pop: (c, o, t, k) => tone(c, o, t, k, { f: 300, to: 780, len: 0.09, vol: 0.2 }),
  // A little chirp, different each time.
  chirp: (c, o, t, k) => {
    const base = pick([620, 700, 790, 880]);
    const up = Math.random() < 0.6;
    tone(c, o, t, k, { f: base, to: up ? base * 1.5 : base * 0.7, len: 0.09, vol: 0.16 });
    tone(c, o, t, k, { f: up ? base * 1.5 : base * 0.7, to: base * 1.2, at: 0.09, len: 0.08, vol: 0.12 });
  },
  // A cartoon spring.
  boing: (c, o, t, k) =>
    tone(c, o, t, k, { type: "triangle", f: 0, curve: springCurve(pick([230, 260, 300]), 190, pick([5, 6, 7])), len: 0.5, vol: 0.2 }),
  // A toy laser.
  pew: (c, o, t, k) => tone(c, o, t, k, { type: "square", f: pick([1700, 1900, 2200]), to: 280, len: 0.17, vol: 0.07 }),
  // One typewriter key.
  key: (c, o, t, k) => {
    noise(c, o, t, { len: 0.014, vol: 0.07, filter: "highpass", f: pick([2200, 2800, 3400]) });
    tone(c, o, t, k, { type: "square", f: pick([1500, 1700, 1900]), len: 0.012, vol: 0.02 });
  },
  // A dry tick.
  tick: (c, o, t, k) => tone(c, o, t, k, { type: "square", f: pick([1100, 1250, 1400]), len: 0.022, vol: 0.035 }),
  // Copied, saved, noted.
  blip: (c, o, t, k) => {
    tone(c, o, t, k, { f: 880, len: 0.06, vol: 0.14 });
    tone(c, o, t, k, { f: 1320, at: 0.06, len: 0.08, vol: 0.14 });
  },

  // ------------------------------------------------------------ things moving
  // The form flying off to the bureau.
  whoosh: (c, o, t) => noise(c, o, t, { len: 0.34, vol: 0.2, filter: "bandpass", f: 380, to: 2600, q: 1.4 }),
  // Something being sent.
  swoosh: (c, o, t) => noise(c, o, t, { len: 0.22, vol: 0.16, filter: "bandpass", f: 900, to: 3600, q: 1.2 }),
  // Slide whistles: the percentage going up, or coming down.
  slideUp: (c, o, t, k) => tone(c, o, t, k, { f: 330, to: 1250, len: 0.36, vol: 0.13, attack: 0.03, vibrato: 9 }),
  slideDown: (c, o, t, k) => tone(c, o, t, k, { f: 1250, to: 330, len: 0.36, vol: 0.13, attack: 0.03, vibrato: 9 }),
  // Paper tearing: the classified line being opened.
  rip: (c, o, t) => {
    noise(c, o, t, { len: 0.2, vol: 0.2, filter: "highpass", f: 900, to: 4200 });
    noise(c, o, t, { at: 0.03, len: 0.12, vol: 0.1, filter: "bandpass", f: 2200, to: 800, q: 3 });
  },

  // ------------------------------------------------------------ no
  // Form rejected.
  bonk: (c, o, t, k) => {
    tone(c, o, t, k, { type: "triangle", f: 190, to: 85, len: 0.18, vol: 0.32 });
    tone(c, o, t, k, { type: "square", f: 96, to: 70, len: 0.12, vol: 0.06 });
  },
  // The game-show wrong answer.
  buzzer: (c, o, t, k) => {
    tone(c, o, t, k, { type: "square", f: 148, len: 0.34, vol: 0.07, attack: 0.01 });
    tone(c, o, t, k, { type: "sawtooth", f: 153, len: 0.34, vol: 0.06, attack: 0.01 });
  },
  // A record scratch: wait, what?
  scratch: (c, o, t, k) => {
    tone(c, o, t, k, { type: "sawtooth", f: 0, curve: [420, 900, 320, 760, 240, 180], len: 0.3, vol: 0.07, attack: 0.01 });
    noise(c, o, t, { len: 0.12, vol: 0.14, filter: "bandpass", f: 900, to: 3200, q: 5 });
    noise(c, o, t, { at: 0.13, len: 0.15, vol: 0.14, filter: "bandpass", f: 2800, to: 500, q: 5 });
  },

  // ------------------------------------------------------------ paperwork and court
  // A rubber stamp landing on paper.
  thud: (c, o, t, k) => {
    tone(c, o, t, k, { f: 130, to: 46, len: 0.17, vol: 0.5 });
    noise(c, o, t, { len: 0.06, vol: 0.14, filter: "lowpass", f: 420 });
  },
  // One knock of the gavel.
  tok: (c, o, t, k) => {
    tone(c, o, t, k, { type: "triangle", f: 210, to: 70, len: 0.11, vol: 0.4 });
    noise(c, o, t, { len: 0.03, vol: 0.1, filter: "bandpass", f: 1800, q: 2 });
  },
  // Order in the court.
  gavel: (c, o, t, k) => {
    VOICES.tok(c, o, t, k);
    VOICES.tok(c, o, t + 0.19, k * 0.97);
  },
  // A courtroom-drama orchestra hit: an allegation has been made.
  hit: (c, o, t, k) => {
    for (const f of [147, 196, 247, 294, 392]) tone(c, o, t, k, { type: "sawtooth", f, len: 0.42, vol: 0.06, attack: 0.004 });
    noise(c, o, t, { len: 0.09, vol: 0.14, filter: "lowpass", f: 2400 });
    tone(c, o, t, k, { f: 98, to: 49, len: 0.3, vol: 0.3 });
  },
  // A harp run: someone spoke up for the defence.
  harp: (c, o, t, k) => {
    [392, 440, 523, 587, 659, 784, 880, 1047].forEach((f, i) =>
      tone(c, o, t, k, { type: "triangle", f, at: i * 0.055, len: 0.4, vol: 0.1 }),
    );
  },

  // ------------------------------------------------------------ drums
  // Half a second of snare roll. Played back to back while the file is pulled.
  roll: (c, o, t) => {
    for (let i = 0; i < 12; i++) {
      const at = i * 0.043 + (Math.random() - 0.5) * 0.006;
      noise(c, o, t, { at, len: 0.034, vol: 0.05 + i * 0.004, filter: "bandpass", f: 1900, q: 0.9 });
    }
  },
  // Ba-dum-tss: Suzanne made a joke.
  rimshot: (c, o, t, k) => {
    tone(c, o, t, k, { f: 190, to: 120, len: 0.12, vol: 0.34 });
    tone(c, o, t, k, { f: 150, to: 85, at: 0.15, len: 0.14, vol: 0.34 });
    noise(c, o, t, { at: 0.31, len: 0.05, vol: 0.16, filter: "bandpass", f: 1800, q: 1 });
    noise(c, o, t, { at: 0.31, len: 0.5, vol: 0.1, filter: "highpass", f: 5200 });
  },
  // A cymbal.
  crash: (c, o, t, k) => {
    noise(c, o, t, { len: 0.9, vol: 0.14, filter: "highpass", f: 3600 });
    tone(c, o, t, k, { f: 120, to: 60, len: 0.2, vol: 0.25 });
  },

  // ------------------------------------------------------------ verdicts
  // A small bell: something good was recorded.
  ding: (c, o, t, k) => {
    tone(c, o, t, k, { f: 988, len: 0.3, vol: 0.16 });
    tone(c, o, t, k, { f: 1319, at: 0.08, len: 0.42, vol: 0.16 });
    tone(c, o, t, k, { type: "triangle", f: 2637, at: 0.08, len: 0.2, vol: 0.04 });
  },
  // A tiny two-note siren: a red flag was raised.
  siren: (c, o, t, k) => {
    tone(c, o, t, k, { type: "triangle", f: 640, to: 470, len: 0.15, vol: 0.14 });
    tone(c, o, t, k, { type: "triangle", f: 470, to: 640, at: 0.15, len: 0.15, vol: 0.14 });
  },
  // "Dun dun dunnn": the red certificate.
  redSting: (c, o, t, k) => {
    for (const [at, f, len] of [
      [0, 196, 0.16],
      [0.19, 196, 0.16],
      [0.38, 147, 0.75],
    ] as const) {
      tone(c, o, t, k, { type: "sawtooth", f, at, len, vol: 0.12, attack: 0.01 });
      tone(c, o, t, k, { type: "triangle", f: f / 2, at, len, vol: 0.22, attack: 0.01 });
    }
  },
  // A rising sparkle: the green certificate.
  greenChime: (c, o, t, k) => {
    [659, 784, 988, 1319].forEach((f, i) => {
      tone(c, o, t, k, { f, at: i * 0.075, len: 0.42, vol: 0.14 });
      tone(c, o, t, k, { type: "triangle", f: f * 2, at: i * 0.075, len: 0.18, vol: 0.03 });
    });
  },
  // A deep boom: this one is a very big red flag.
  boom: (c, o, t, k) => {
    tone(c, o, t, k, { f: 95, to: 30, len: 0.95, vol: 0.6, attack: 0.004 });
    tone(c, o, t, k, { type: "triangle", f: 190, to: 50, len: 0.3, vol: 0.2 });
    noise(c, o, t, { len: 0.3, vol: 0.2, filter: "lowpass", f: 220 });
  },
  // Three blasts of a party airhorn, for the worst offenders.
  airhorn: (c, o, t, k) => {
    for (const [at, len] of [
      [0, 0.11],
      [0.15, 0.11],
      [0.3, 0.55],
    ] as const) {
      for (const f of [349, 352, 440, 444, 523]) {
        tone(c, o, t, k, { type: "sawtooth", f: f * 0.94, to: f, at, len, vol: 0.045, attack: 0.012 });
      }
    }
  },
  // An angelic "aaah": this one is very green.
  choir: (c, o, t, k) => {
    for (const f of [523, 659, 784, 1047]) tone(c, o, t, k, { f, len: 1.15, vol: 0.06, attack: 0.22, vibrato: 3 });
    tone(c, o, t, k, { type: "triangle", f: 262, len: 1.15, vol: 0.05, attack: 0.22 });
  },
  // Glitter.
  sparkle: (c, o, t, k) => {
    for (let i = 0; i < 9; i++) {
      tone(c, o, t, k, { f: 2000 + Math.random() * 3200, at: Math.random() * 0.6, len: 0.13, vol: 0.045 });
    }
  },
  // The gossip landing: a soft "ooooh".
  ooh: (c, o, t, k) => {
    for (const f of [196, 198, 247]) tone(c, o, t, k, { type: "triangle", f, to: f * 1.12, len: 0.55, vol: 0.07, attack: 0.16, vibrato: 2 });
  },

  // ------------------------------------------------------------ celebrations and commiserations
  // You called it: a quick run up the scale and a shimmer.
  clocked: (c, o, t, k) => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => {
      tone(c, o, t, k, { type: "triangle", f, at: i * 0.06, len: 0.22, vol: 0.17 });
    });
    tone(c, o, t, k, { f: 1568, at: 0.32, len: 0.5, vol: 0.14 });
    noise(c, o, t, { at: 0.3, len: 0.35, vol: 0.06, filter: "highpass", f: 5000 });
  },
  // You did not: the sad trombone.
  missed: (c, o, t, k) => {
    const notes = [311, 294, 277] as const;
    notes.forEach((f, i) => tone(c, o, t, k, { type: "sawtooth", f, at: i * 0.27, len: 0.25, vol: 0.09, attack: 0.03, vibrato: 4 }));
    tone(c, o, t, k, { type: "sawtooth", f: 262, to: 196, at: 0.81, len: 0.75, vol: 0.1, attack: 0.03, vibrato: 7 });
  },
  // Ta-ta-ta-taaa: an easter egg was found.
  fanfare: (c, o, t, k) => {
    [0, 0.11, 0.22].forEach((at) => tone(c, o, t, k, { type: "triangle", f: 523, at, len: 0.09, vol: 0.18 }));
    tone(c, o, t, k, { type: "triangle", f: 698, at: 0.34, len: 0.5, vol: 0.2 });
    tone(c, o, t, k, { f: 1397, at: 0.34, len: 0.4, vol: 0.06 });
  },
  // Ta-daa.
  tada: (c, o, t, k) => {
    for (const f of [523, 659, 784]) tone(c, o, t, k, { type: "triangle", f, len: 0.12, vol: 0.1 });
    for (const f of [659, 784, 1047]) tone(c, o, t, k, { type: "triangle", f, at: 0.15, len: 0.6, vol: 0.1 });
  },
  // A party popper going off.
  popper: (c, o, t, k) => {
    noise(c, o, t, { len: 0.06, vol: 0.28, filter: "bandpass", f: 1300, q: 0.7 });
    tone(c, o, t, k, { f: 480, to: 950, len: 0.06, vol: 0.14 });
    noise(c, o, t, { at: 0.05, len: 0.4, vol: 0.05, filter: "highpass", f: 6000 });
  },

  // ------------------------------------------------------------ reactions
  // Three claps.
  clap: (c, o, t) => {
    for (const at of [0, 0.17, 0.34]) {
      for (const d of [0, 0.011, 0.024]) noise(c, o, t, { at: at + d, len: 0.014, vol: 0.2, filter: "bandpass", f: 1150, q: 1.2 });
      noise(c, o, t, { at: at + 0.03, len: 0.09, vol: 0.1, filter: "bandpass", f: 1000, q: 0.8 });
    }
  },
  // A cartoon "ha ha ha ha".
  laugh: (c, o, t, k) => {
    [560, 510, 470, 420, 390].forEach((f, i) =>
      tone(c, o, t, k, { type: "triangle", f, to: f * 0.82, at: i * 0.11, len: 0.085, vol: 0.16, attack: 0.008 }),
    );
  },
  // An unimpressed droop.
  meh: (c, o, t, k) => tone(c, o, t, k, { type: "triangle", f: 430, to: 250, len: 0.42, vol: 0.14, attack: 0.03, vibrato: 5 }),

  // ------------------------------------------------------------ stand-ins for recordings
  // These are real recordings (see public/sfx). The synthesized versions
  // below only play if a recording has not loaded yet.
  cheer: (c, o, t, k) => VOICES.clocked(c, o, t, k),
  boo: (c, o, t, k) => VOICES.buzzer(c, o, t, k),
  crickets: (c, o, t, k) => VOICES.meh(c, o, t, k),
  kaching: (c, o, t, k) => VOICES.ding(c, o, t, k),
  doom: (c, o, t, k) => VOICES.boom(c, o, t, k * 0.6),
  thwack: (c, o, t, k) => VOICES.thud(c, o, t, k),
  slap: (c, o, t, k) => VOICES.popper(c, o, t, k),
  punch: (c, o, t, k) => VOICES.thud(c, o, t, k),
  honk: (c, o, t, k) => VOICES.pew(c, o, t, k),
  squeak: (c, o, t, k) => VOICES.chirp(c, o, t, k),
  pipe: (c, o, t, k) => VOICES.crash(c, o, t, k),
  goat: (c, o, t, k) => VOICES.meh(c, o, t, k),
  scream: (c, o, t, k) => VOICES.siren(c, o, t, k),
  glass: (c, o, t, k) => VOICES.crash(c, o, t, k),
  toot: (c, o, t, k) => VOICES.bonk(c, o, t, k),
  sting: (c, o, t, k) => VOICES.redSting(c, o, t, k),
  bell: (c, o, t, k) => VOICES.ding(c, o, t, k),
  heart: (c, o, t, k) => {
    VOICES.thud(c, o, t, k);
    VOICES.thud(c, o, t + 0.24, k * 0.9);
  },
  gasp: (c, o, t, k) => VOICES.ooh(c, o, t, k),
  quack: (c, o, t, k) => VOICES.pew(c, o, t, k),
  yay: (c, o, t, k) => VOICES.clocked(c, o, t, k),
};

/** Small, frequent sounds. They play at a fraction of the volume. */
const SMALL = new Set<SfxName>(["tap", "pop", "chirp", "key", "tick", "blip", "whoosh", "swoosh", "rip", "tok"]);

/** Sounds that keep their exact pitch, because the tune is the joke. */
const FIXED_PITCH = new Set<SfxName>(["redSting", "missed", "fanfare", "tada", "airhorn", "choir", "harp", "hit", "sting", "heart", "doom"]);
/** Shortest gap between two plays of the same sound, in milliseconds. */
const MIN_GAP = 45;

/** Play a sound. `delay` is in seconds. Does nothing if sound is off or not yet allowed. */
export function sfx(name: SfxName, delay = 0): void {
  if (typeof window === "undefined" || !sfxEnabled()) return;
  const a = audio();
  if (!a) return;
  const asked = performance.now();
  if (asked - (lastPlayed.get(name) ?? -Infinity) < MIN_GAP && delay === 0) return;
  lastPlayed.set(name, asked);

  const play = () => {
    // Vary the pitch by up to 6% either way so repeats feel alive.
    const k = FIXED_PITCH.has(name) ? 1 : 0.94 + Math.random() * 0.12;
    const at = a.ctx.currentTime + delay + 0.005;
    try {
      // A recording wins when there is one; it is pitched only a touch, to stay natural.
      const out = SMALL.has(name) ? a.soft : a.out;
      if (playSample(a.ctx, out, name, at, 1 + (k - 1) * 0.5)) return;
      VOICES[name](a.ctx, out, at, k);
    } catch {
      // A sound failing must never break the page.
    }
  };

  if (a.ctx.state === "running") {
    play();
    return;
  }
  // Inside a tap the browser lets the audio start within a moment. If it does
  // not start quickly, this was not a tap: drop the sound instead of saving it up.
  void a.ctx
    .resume()
    .then(() => {
      if (performance.now() - asked < 350) play();
    })
    .catch(() => {});
}

let lastChoice: SfxName | null = null;

/** Play one of several sounds, never the same one twice running. */
export function sfxAny(names: SfxName[], delay = 0): void {
  const options = names.length > 1 ? names.filter((name) => name !== lastChoice) : names;
  const choice = options[Math.floor(Math.random() * options.length)];
  if (!choice) return;
  lastChoice = choice;
  sfx(choice, delay);
}

/**
 * Play a sound that lasts until told to stop, such as the heartbeat while a file
 * is pulled. Returns the function that stops it. With a recording it plays
 * once and is faded out; without one, the synthesized version is repeated.
 */
export function sfxHold(name: SfxName, every = 500): () => void {
  if (typeof window === "undefined" || !sfxEnabled()) return () => {};
  const a = audio();
  if (a && a.ctx.state === "running") {
    const stop = playSample(a.ctx, a.out, name, a.ctx.currentTime + 0.005, 1);
    if (stop) return stop;
  }
  sfx(name);
  const timer = setInterval(() => sfx(name), every);
  return () => clearInterval(timer);
}

export function isSfxName(value: string): value is SfxName {
  return value in VOICES;
}
