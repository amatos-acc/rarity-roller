// Sounds: every tier with an effect also has a sound, made to fit that effect's length and
// moments (a slam when the tablet lands, thunder with each lightning strike). Like the effects,
// they start as a soft blip at Noted and Bland and grow into full scores for the rarest tiers.
// Every sound is made on the spot with the Web Audio API (oscillators, filtered noise and
// volume envelopes), so the site needs no audio files.
//
// Browsers only allow sound after the player clicks something, so wakeAudio() runs on the
// Roll button's click. The sound itself plays when the reveal lands, possibly much later.
// Each sound plays through its own volume control (a "bus"), so stopSound() can fade it out
// when the effect is skipped or a new roll starts.

const SOUND_KEY = 'rarityRoller.sound.v1';
let soundOn = localStorage.getItem(SOUND_KEY) !== 'off';
let audio = null;    // the AudioContext, made on the first click
let master = null;   // every sound goes through this, then a compressor, then the speakers
let bus = null;      // the sound playing now; its notes connect here
let noiseBuffer = null;

/** Creates or resumes the audio engine. Call it from a click handler. */
function wakeAudio() {
  if (!soundOn) return;
  try {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      master = audio.createGain();
      master.gain.value = 0.4;
      const squash = audio.createDynamicsCompressor();   // keeps loud stacks of notes from clipping
      master.connect(squash);
      squash.connect(audio.destination);
    }
    if (audio.state === 'suspended') audio.resume();
  } catch (e) {
    audio = null;   // no Web Audio in this browser: the game stays silent
  }
}

/**
 * The audio time a sound's "at" counts from: now, or, while a later part of a score is being
 * scheduled, the moment the score started (so that part lines up exactly with the rest).
 */
let anchor = null;
const clock = () => anchor ?? audio.currentTime;
/**
 * Schedules part of a score a little later (after ms), counting its times from now. A long
 * score sets up hundreds of notes, and doing them all at once stalls the page for a frame or
 * two just as the effect starts; the far-off notes can wait.
 */
function soundLater(ms, part) {
  const base = audio.currentTime, mine = bus;
  later(ms, () => { if (bus !== mine) return;   // skipped or replaced meanwhile
    anchor = base; try { part(); } finally { anchor = null; } });
}

/** Plays the tier's sound, if it has one and sound is on. */
function playSound(tier) {
  if (!soundOn || !audio || !SOUNDS[tier]) return;
  stopSound();
  bus = audio.createGain();
  bus.connect(master);
  SOUNDS[tier]();
}

/** Fades out the sound that is playing. Notes already scheduled play on into nothing. */
function stopSound() {
  if (!bus) return;
  const old = bus;
  bus = null;
  const now = audio.currentTime;
  old.gain.cancelScheduledValues(now);
  old.gain.setValueAtTime(old.gain.value, now);
  old.gain.linearRampToValueAtTime(0, now + 0.25);
  setTimeout(() => old.disconnect(), 400);
}

const out = () => bus || master;

/**
 * Slows a sound's timing to match the effects (FX_SLOW in effects.js): when it starts, how long
 * it holds and how long it fades. A quick attack stays quick, so drums and clicks stay crisp;
 * only slow swells (over 0.1 s) are stretched. Pitch never changes.
 */
function slowed(at, attack, hold, release) {
  return [at * FX_SLOW, attack > 0.1 ? attack * FX_SLOW : attack, hold * FX_SLOW, release * FX_SLOW];
}

// MIDI note number to frequency: 69 is A4 = 440 Hz, and each step is a semitone.
const note = n => 440 * Math.pow(2, (n - 69) / 12);

/** A volume envelope: silent, up to peak, hold, then fade out. Returns when it ends. */
function envelope(gainNode, t0, peak, attack, hold, release) {
  const g = gainNode.gain;
  g.setValueAtTime(0.0001, t0);
  g.exponentialRampToValueAtTime(peak, t0 + attack);
  g.setValueAtTime(peak, t0 + attack + hold);
  g.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + release);
  return t0 + attack + hold + release;
}

/** One note. `at` is seconds from now; `to` slides the pitch; `filter` softens bright waves. */
function tone({ at = 0, freq, to, type = 'sine', gain = 0.2, attack = 0.01, hold = 0, release = 0.5,
                filter, vibrato = 0, rate = 5.5 }) {
  [at, attack, hold, release] = slowed(at, attack, hold, release);
  const t0 = clock() + at;
  const end = t0 + attack + hold + release;
  const osc = audio.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, end);
  const amp = audio.createGain();
  let last = osc;
  if (filter) {
    const lowpass = audio.createBiquadFilter();
    lowpass.frequency.value = filter;
    osc.connect(lowpass);
    last = lowpass;
  }
  last.connect(amp);
  amp.connect(out());
  if (vibrato) {   // a wobble in pitch, like a singer or a held horn note
    const lfo = audio.createOscillator();
    const depth = audio.createGain();
    lfo.frequency.value = rate;
    depth.gain.value = vibrato;
    lfo.connect(depth);
    depth.connect(osc.frequency);
    lfo.start(t0);
    lfo.stop(end + 0.05);
  }
  envelope(amp, t0, gain, attack, hold, release);
  osc.start(t0);
  osc.stop(end + 0.05);
}

/** Filtered white noise: rumbles, whooshes, rain, thunder and cracks. */
function noise({ at = 0, gain = 0.2, attack = 0.01, hold = 0, release = 0.5,
                 type = 'lowpass', freq = 1000, to, q = 1 }) {
  [at, attack, hold, release] = slowed(at, attack, hold, release);
  if (!noiseBuffer) {
    noiseBuffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t0 = clock() + at;
  const end = t0 + attack + hold + release;
  const src = audio.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freq, t0);
  if (to) filter.frequency.exponentialRampToValueAtTime(to, end);
  const amp = audio.createGain();
  src.connect(filter);
  filter.connect(amp);
  amp.connect(out());
  envelope(amp, t0, gain, attack, hold, release);
  src.start(t0);
  src.stop(end + 0.05);
}

/** A bell or gong: a few out-of-tune overtones that ring and fade at different speeds. */
function bell(freq, at, gain, decay) {
  for (const [ratio, level] of [[1, 1], [2, 0.6], [2.76, 0.45], [5.4, 0.25], [8.93, 0.12]]) {
    tone({ at, freq: freq * ratio, gain: gain * level, attack: 0.005, release: decay / Math.sqrt(ratio) });
  }
}

/** A plucked note (harp, lute, music box): bright at first, then soft. */
const pluck = (n, at, gain = 0.1, release = 1.2) => tone({ at, freq: note(n), type: 'triangle', gain, attack: 0.004, release });

/** A choir voice singing "aah": a buzzy wave through the two resonances of that vowel. */
function voice(n, at, gain = 0.05, hold = 2.2) {
  let attack, release;
  [at, attack, hold, release] = slowed(at, 0.9, hold, 1.8);
  const t0 = clock() + at;
  const end = t0 + attack + hold + release;
  const osc = audio.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = note(n);
  const lfo = audio.createOscillator();
  const depth = audio.createGain();
  lfo.frequency.value = 5;
  depth.gain.value = note(n) * 0.006;
  lfo.connect(depth);
  depth.connect(osc.frequency);
  const amp = audio.createGain();
  for (const [freq, q] of [[800, 6], [1150, 8]]) {
    const formant = audio.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.value = freq;
    formant.Q.value = q;
    osc.connect(formant);
    formant.connect(amp);
  }
  amp.connect(out());
  envelope(amp, t0, gain, attack, hold, release);
  for (const node of [osc, lfo]) { node.start(t0); node.stop(end + 0.05); }
}
/** A whole choir chord. */
const choir = (notes, at, gain = 0.045, hold = 2.2) => notes.forEach(n => voice(n, at, gain, hold));

/** A soft held chord of sine waves: pads under the bigger sounds. */
const pad = (notes, at, gain, attack, hold, release, vibrato = 2) =>
  notes.forEach(n => tone({ at, freq: note(n), gain, attack, hold, release, vibrato }));

/** A thunderclap: a sharp crack, then a long rolling rumble. */
function thunder(at, gain = 0.7) {
  noise({ at, gain, attack: 0.003, release: 0.3, type: 'highpass', freq: 1200 });
  noise({ at: at + 0.04, gain, attack: 0.05, hold: 0.3, release: 2.2, type: 'lowpass', freq: 500, to: 50 });
  tone({ at, freq: 70, to: 35, gain: gain * 0.6, attack: 0.01, release: 1.2 });
}

/** A brass note: two slightly detuned buzzy waves, softened. */
function brass(n, at, hold, gain = 0.14) {
  for (const detune of [1, 1.004]) {
    tone({ at, freq: note(n) * detune, type: 'sawtooth', gain, attack: 0.03, hold, release: 0.3,
           filter: 2400, vibrato: hold > 0.3 ? 3 : 0 });
  }
}

/** A timpani hit: a low drum whose pitch drops as it rings. */
function timpani(at, gain = 0.5) {
  tone({ at, freq: 110, to: 52, gain, attack: 0.005, release: 0.9 });
  noise({ at, gain: gain * 0.4, attack: 0.002, release: 0.15, type: 'lowpass', freq: 900 });
}

/** A deep impact: a falling sub tone and a burst of low noise. */
function boom(at, gain = 0.6, len = 1.6) {
  tone({ at, freq: 90, to: 24, gain, attack: 0.005, release: len });
  noise({ at, gain: gain * 0.8, attack: 0.003, release: len * 0.6, type: 'lowpass', freq: 1800, to: 60 });
}

/** A whoosh: noise swept through a band filter. */
const whoosh = (at, dur, from, to, gain = 0.15, q = 2) =>
  noise({ at, gain, attack: dur * 0.6, release: dur * 0.4, type: 'bandpass', freq: from, to, q });

/** A short click or tick. */
const click = (at, gain = 0.08, freq = 3000) => noise({ at, gain, attack: 0.001, release: 0.03, type: 'bandpass', freq, q: 2 });

/** A firework: a thump, then crackle. */
function pop(at, gain = 0.25) {
  noise({ at, gain, attack: 0.002, release: 0.25, type: 'lowpass', freq: 1500 });
  for (let i = 0; i < 6; i++) click(at + 0.15 + Math.random() * 0.5, gain * 0.35, 4000 + Math.random() * 3000);
}

/** A fanfare: a rising call on the horns, then a held chord with timpani. */
function fanfare(at, root, gain = 0.12) {
  brass(root, at, 0.07, gain);
  brass(root, at + 0.14, 0.07, gain);
  brass(root, at + 0.28, 0.07, gain);
  brass(root + 5, at + 0.42, 0.45, gain);
  timpani(at + 0.42, 0.5);
  [root - 12, root, root + 4, root + 7, root + 12].forEach(n => brass(n, at + 1.05, 1.3, gain * 0.6));
  timpani(at + 1.05, 0.6);
  timpani(at + 1.25, 0.4);
  noise({ at: at + 1.05, gain: gain * 1.2, attack: 0.005, release: 1.5, type: 'highpass', freq: 5000 });
}

/** When Storied's quill finishes signing, in seconds: the legend types at 45 ms a letter from 1.2 s (about 70 letters). */
const signedAt = () => 1.2 + 70 * 0.045 + 0.3;

// One sound per tier, each themed on the tier's name and timed to its effect. Times are seconds
// after the roll lands, matching the milliseconds in effects.js.
const SOUNDS = {
  // ----- Good tiers, rarest last -----

  // Noted: a paper slap as the note sticks, a pen scribbling the star, and a soft "ding".
  Noted() {
    noise({ at: 0.06, gain: 0.12, attack: 0.002, release: 0.08, type: 'bandpass', freq: 1400, q: 1 });
    for (let i = 0; i < 5; i++) noise({ at: 0.42 + i * 0.1, gain: 0.025, attack: 0.02, release: 0.06, type: 'bandpass', freq: 3200 + i * 300, q: 4 });
    pluck(84, 1, 0.06, 0.7);
  },
  // Unusual: a puzzled "huh?" slide, a boing for each bounce of the "?!", a zip as two digits
  // swap places, and a click as they snap back.
  Unusual() {
    tone({ freq: 330, to: 520, gain: 0.06, attack: 0.01, release: 0.35, vibrato: 25, rate: 12 });
    for (const [at, g] of [[0.44, 0.07], [0.96, 0.05], [1.32, 0.035]]) tone({ at, freq: 180, to: 420, type: 'triangle', gain: g, attack: 0.005, release: 0.25, vibrato: 18, rate: 16 });
    tone({ at: 0.95, freq: 500, to: 1100, gain: 0.03, attack: 0.02, release: 0.15 });
    tone({ at: 1.7, freq: 1100, to: 500, gain: 0.03, attack: 0.02, release: 0.12 });
    click(1.68, 0.12, 2500);
    // The dizzy swirl: a slide-whistle spiral down, then a little cuckoo-clock "coo-coo".
    tone({ at: 0.4, freq: 1400, to: 500, gain: 0.025, attack: 0.05, release: 0.9, vibrato: 40, rate: 9 });
    for (const [at, n] of [[1.95, 84], [2.12, 80]]) tone({ at, freq: note(n), type: 'triangle', gain: 0.04, attack: 0.01, release: 0.18, filter: 2000 });
    for (let i = 0; i < 4; i++) click(0.2 + i * 0.26, 0.03, 1500 + i * 200);   // the wobble lines twitching
  },
  // Curious: three soft notes that ask a question.
  Curious() {
    [72, 76, 79, 78].forEach((n, i) => pluck(n, 0.2 + i * 0.32, 0.07, 0.7));
    // Tiptoeing along with the glass, a ponderous "hmm" hum, and a plink for each dot of "hmm...".
    for (let i = 0; i < 6; i++) noise({ at: 0.15 + i * 0.32, gain: 0.03, attack: 0.004, release: 0.07, type: 'bandpass', freq: 600 + (i % 2) * 150, q: 3 });
    tone({ at: 1.25, freq: note(52), to: note(50), type: 'sawtooth', gain: 0.03, attack: 0.15, hold: 0.25, release: 0.3, filter: 700, vibrato: 3 });
    [0, 1, 2].forEach(k => pluck(86 + k * 2, 1.5 + k * 0.18, 0.04, 0.4));
  },
  // Scarce: the lights snap off, a low drone and a heartbeat while eyes open with soft wet ticks,
  // a dry blink from all of them at once, a beat of silence, then the horror sting and a scream.
  Scarce() {
    click(0, 0.2, 800);
    noise({ at: 0.02, gain: 0.08, attack: 0.002, release: 0.2, type: 'lowpass', freq: 400 });
    tone({ at: 0.1, freq: 55, gain: 0.06, attack: 0.4, hold: 1.1, release: 0.15 });
    for (const at of [0.35, 0.85, 1.3]) { tone({ at, freq: 60, to: 40, gain: 0.18, attack: 0.005, release: 0.12 }); tone({ at: at + 0.16, freq: 55, to: 38, gain: 0.12, attack: 0.005, release: 0.12 }); }
    for (let i = 0; i < 16; i++) click(0.25 + i * 0.055, 0.025, 900 + Math.random() * 600);
    noise({ at: 1.3, gain: 0.06, attack: 0.005, release: 0.08, type: 'bandpass', freq: 2500, q: 3 });
    for (const n of [66, 67, 73, 74]) tone({ at: 2.05, freq: note(n), type: 'sawtooth', gain: 0.05, attack: 0.005, release: 1.1, filter: 3500, vibrato: 8, rate: 10 });
    tone({ at: 2.05, freq: 60, to: 35, gain: 0.3, attack: 0.004, release: 0.6 });
    noise({ at: 2.05, gain: 0.25, attack: 0.002, release: 0.4, type: 'highpass', freq: 1200 });
    tone({ at: 2.08, freq: 900, to: 1500, type: 'sawtooth', gain: 0.035, attack: 0.02, hold: 0.25, release: 0.3, filter: 2600, vibrato: 30, rate: 14 });
  },
  // Rare: a crystal shimmer as the gem splits the light.
  Rare() {
    // The case's lid creaks open, and a music box inside plays four notes as the gem rises.
    tone({ at: 0.1, freq: 260, to: 420, type: 'sawtooth', gain: 0.02, attack: 0.05, hold: 0.2, release: 0.15, filter: 1200, vibrato: 30, rate: 22 });
    [91, 88, 84, 91, 96].forEach((n, i) => bell(note(n), 0.25 + i * 0.22, 0.02, 1.1));
    // Each glint in the ring tinkles in turn.
    for (let k = 0; k < 8; k++) tone({ at: 0.7 + k * 0.1, freq: note(100 + (k % 3) * 2), gain: 0.012, attack: 0.003, release: 0.3 });
    pad([64, 71, 76, 83], 0.8, 0.015, 0.6, 1.2, 1.2, 2);   // the rainbow's soft glow
    whoosh(0, 0.5, 2000, 8000, 0.04, 4);
    [88, 91, 95, 100, 103].forEach((n, i) => bell(note(n), 0.35 + i * 0.07, 0.04, 1.6));
    pad([76, 83, 88], 0.45, 0.025, 0.3, 1, 1.2, 3);
    // The spilled stones: each tumbles with a glassy tick and lands with a clink, then winks.
    for (let k = 0; k < 4; k++) {
      const at = 0.9 + k * 0.16;
      for (let j = 0; j < 3; j++) click(at + 0.25 + j * 0.12, 0.03, 5000 + k * 400);
      bell(note(96 + k * 2), at + 0.8, 0.025, 0.5);
      tone({ at: at + 0.95, freq: note(103 + k), gain: 0.01, attack: 0.003, release: 0.25 });
    }
  },
  // Prized: a party popper and a "ta-da!".
  Prized() {
    noise({ at: 0.45, gain: 0.3, attack: 0.002, release: 0.12, type: 'highpass', freq: 1500 });
    for (let i = 0; i < 8; i++) click(0.5 + Math.random() * 0.6, 0.04, 5000);
    pluck(72, 0.5, 0.11, 0.4);
    pluck(79, 0.68, 0.11, 0.4);
    [72, 76, 79, 84].forEach(n => tone({ at: 0.68, freq: note(n), type: 'triangle', gain: 0.05, attack: 0.01, hold: 0.6, release: 1 }));
    // The party blowers: two buzzy toots each time they unroll, and paper rustling.
    for (const at of [0.6, 1.5]) {
      for (const n of [67, 71]) tone({ at, freq: note(n) * 0.98, to: note(n), type: 'sawtooth', gain: 0.035, attack: 0.02, hold: 0.2, release: 0.12, filter: 1800, vibrato: 14, rate: 18 });
      noise({ at: at + 0.05, gain: 0.03, attack: 0.05, release: 0.2, type: 'highpass', freq: 3000 });
    }
    noise({ at: 0.9, gain: 0.025, attack: 0.3, hold: 0.8, release: 0.6, type: 'bandpass', freq: 4000, q: 0.7 });
    // A small crowd cheers.
    for (const n of [60, 64, 67]) tone({ at: 1.1, freq: note(n), to: note(n + 4), type: 'sawtooth', gain: 0.018, attack: 0.2, hold: 0.5, release: 0.8, filter: 1100, vibrato: 6 });
    noise({ at: 1.1, gain: 0.04, attack: 0.2, hold: 0.5, release: 0.9, type: 'bandpass', freq: 1400, q: 0.8 });
    // The medal swings down with a jingle and settles with a twinkle.
    for (let i = 0; i < 4; i++) bell(note(91 - i * 2), 0.75 + i * 0.18, 0.015, 0.4);
    [96, 100, 103].forEach((n, i) => tone({ at: 1.35 + i * 0.09, freq: note(n), gain: 0.012, attack: 0.003, release: 0.3 }));
  },
  // Remarkable: the crowd goes "ooh!", with a camera shutter for every flash.
  Remarkable() {
    for (const [n, at] of [[57, 0], [61, 0.05], [64, 0.1], [52, 0.08]]) {
      tone({ at, freq: note(n), to: note(n + 5), type: 'sawtooth', gain: 0.03, attack: 0.25, hold: 0.4, release: 0.8, filter: 900, vibrato: 3 });
    }
    for (const at of [0.55, 1, 1.25, 2, 2.6]) { click(at, 0.12, 2500); click(at + 0.06, 0.08, 1800); }
    pad([72, 76, 79], 1.6, 0.02, 0.4, 1, 1.2);
    // The papers: each front page spins in with a fluttering whoosh and lands with a slap, and a
    // newsboy's bicycle bell rings for the extra edition.
    for (const at of [1.7, 2.5]) {
      whoosh(at, 0.7, 600, 3000, 0.05, 1.5);
      noise({ at: at + 0.75, gain: 0.12, attack: 0.002, release: 0.1, type: 'bandpass', freq: 1800, q: 1 });
    }
    for (const at of [3.3, 3.45]) bell(note(93), at, 0.03, 0.5);
    // Murmurs through the crowd.
    for (let i = 0; i < 5; i++) tone({ at: 1.9 + i * 0.4, freq: note(55 + (i % 3) * 3), to: note(57 + (i % 3) * 3), type: 'sawtooth', gain: 0.012, attack: 0.15, hold: 0.2, release: 0.3, filter: 700 });
    // The reporters push in: a shuffle of feet, the thump of a mic being tapped, a squeal of feedback.
    for (const at of [1, 1.35, 2.3]) { noise({ at, gain: 0.04, attack: 0.1, release: 0.2, type: 'bandpass', freq: 700, q: 1 }); noise({ at: at + 0.4, gain: 0.07, attack: 0.002, release: 0.06, type: 'lowpass', freq: 300 }); }
    tone({ at: 1.5, freq: 2200, to: 2600, gain: 0.012, attack: 0.1, hold: 0.15, release: 0.2 });
  },
  // Dazzling: a funky bass line and a four-on-the-floor beat while the disco ball spins, with a
  // sparkle for every glint.
  Dazzling() {
    for (let i = 0; i < 14; i++) {
      const at = 0.6 + i * 0.25;
      noise({ at, gain: 0.08, attack: 0.002, release: 0.12, type: 'lowpass', freq: 200 });
      tone({ at, freq: 60, to: 45, gain: 0.12, attack: 0.003, release: 0.12 });
      noise({ at: at + 0.125, gain: 0.03, attack: 0.001, release: 0.04, type: 'highpass', freq: 8000 });
      tone({ at: at + 0.125, freq: note([40, 40, 47, 45][i % 4]), type: 'sawtooth', gain: 0.05, attack: 0.005, release: 0.12, filter: 700 });
    }
    pad([67, 71, 74, 78], 0.6, 0.025, 0.4, 2.6, 0.8, 3);
    for (let i = 0; i < 18; i++) bell(note(pick([91, 95, 98, 102])), 0.6 + i * 0.19, 0.02, 0.6);
    // Hand claps on two and four, string stabs, and a riser into the glitter drop.
    for (let i = 0; i < 7; i++) { const at = 0.85 + i * 0.5; noise({ at, gain: 0.07, attack: 0.002, release: 0.09, type: 'bandpass', freq: 1500, q: 1.2 });
      noise({ at: at + 0.012, gain: 0.05, attack: 0.002, release: 0.07, type: 'bandpass', freq: 1100, q: 1.2 }); }
    for (const [at, chord] of [[1.1, [67, 71, 74]], [1.6, [69, 72, 76]], [2.1, [71, 74, 78]]]) chord.forEach(n => tone({ at, freq: note(n), type: 'sawtooth', gain: 0.022, attack: 0.01, release: 0.18, filter: 2400 }));
    whoosh(1.9, 0.7, 300, 6000, 0.06, 3);
    [86, 90, 93, 98, 102].forEach((n, i) => bell(note(n), 2.6 + i * 0.06, 0.03, 1.4));
    for (let i = 0; i < 4; i++) tone({ at: 2.6 + i * 0.25, freq: note([79, 83, 86, 91][i]), type: 'triangle', gain: 0.03, attack: 0.01, release: 0.3 });
    // The record player: a needle drop's crackle, a scratch back and forth, and a little run of notes.
    for (let i = 0; i < 20; i++) click(0.5 + i * 0.17 + Math.random() * 0.1, 0.012, 3000 + Math.random() * 3000);
    for (const [at, f, t] of [[2.3, 600, 1800], [2.42, 1800, 500]]) noise({ at, gain: 0.05, attack: 0.02, release: 0.08, type: 'bandpass', freq: f, to: t, q: 3 });
    [74, 76, 79, 81, 83].forEach((n, i) => pluck(n, 3.1 + i * 0.12, 0.035, 0.4));
  },
  // Exceptional: error beeps, glitch noise, toast pings, and a success chime.
  Exceptional() {
    for (const at of [0, 0.18]) tone({ freq: 880, type: 'square', gain: 0.05, attack: 0.002, hold: 0.09, release: 0.02, filter: 3500 });
    tone({ at: 0.18, freq: 660, type: 'square', gain: 0.05, attack: 0.002, hold: 0.12, release: 0.02, filter: 3500 });
    for (let i = 0; i < 14; i++) {
      noise({ at: 0.35 + i * 0.18 + Math.random() * 0.08, gain: 0.07, attack: 0.002, release: 0.06, type: 'bandpass', freq: 500 + Math.random() * 5000, q: 6 });
    }
    [0.9, 1.32, 1.74].forEach((at, i) => tone({ at, freq: note(79 - i * 2), type: 'square', gain: 0.035, attack: 0.002, release: 0.15, filter: 2500 }));
    [72, 76, 79, 84].forEach((n, i) => pluck(n, 3.3 + i * 0.08, 0.08, 1.2));
    // Someone types the fix, fast, on a clacky keyboard.
    for (let i = 0; i < 46; i++) click(0.6 + i * 0.052 + Math.random() * 0.02, 0.035, 2600 + Math.random() * 1400);
    for (const at of [1.15, 1.9, 2.55]) noise({ at, gain: 0.05, attack: 0.002, release: 0.05, type: 'bandpass', freq: 900, q: 2 });   // the return key
    // The jar drops on the card with a glassy clink, and the cork pops in.
    bell(note(96), 3.7, 0.04, 0.4);
    noise({ at: 3.7, gain: 0.08, attack: 0.002, release: 0.06, type: 'bandpass', freq: 3500, q: 2 });
    tone({ at: 4.65, freq: 500, to: 180, gain: 0.08, attack: 0.002, release: 0.08 });
    [79, 84].forEach((n, i) => pluck(n, 4.7 + i * 0.1, 0.06, 0.6));
    // The rubber duck squeaks each time it is asked, the third time pleased.
    for (const [at, up] of [[1.3, 1.25], [2, 1.25], [2.7, 1.6]]) tone({ at, freq: 900, to: 900 * up, type: 'triangle', gain: 0.05, attack: 0.01, release: 0.14, vibrato: 60, rate: 30 });
    // The card cracks, and the plasters are slapped on.
    noise({ at: 2.9, gain: 0.1, attack: 0.001, release: 0.12, type: 'highpass', freq: 2500 });
    for (const at of [3.35, 3.51]) noise({ at, gain: 0.09, attack: 0.002, release: 0.07, type: 'bandpass', freq: 1200, q: 1 });
  },
  // Majestic: a royal trumpet call as the curtains swish open, the carpet rolls out, the heralds
  // sound a full fanfare, a twinkle as the crown comes down and a clink as it lands, a deep
  // chord for the frame, and the cannons of the royal salute.
  Majestic() {
    brass(67, 0, 0.12, 0.08);
    brass(72, 0.18, 0.12, 0.08);
    brass(76, 0.36, 0.4, 0.08);
    whoosh(0.2, 2, 300, 1200, 0.08, 1);
    noise({ at: 0.5, gain: 0.05, attack: 0.1, hold: 0.6, release: 0.5, type: 'lowpass', freq: 600 });
    fanfare(1.1, 67, 0.1);
    [96, 93, 91, 88, 84].forEach((n, i) => bell(note(n), 1.6 + i * 0.16, 0.025, 1));
    bell(note(84), 2.45, 0.08, 2.2);
    bell(note(91), 2.47, 0.05, 2);
    timpani(2.65, 0.4);
    [48, 55, 60, 64, 67].forEach(n => brass(n, 2.65, 1.2, 0.04));
    for (let i = 0; i < 5; i++) { boom(3 + i * 0.26, 0.28, 0.9); pop(3.15 + i * 0.26, 0.12); }
    [72, 76, 79, 84].forEach((n, i) => brass(n, 3.6 + i * 0.12, 1.4 - i * 0.12, 0.05));
    // The proclamation: parchment unrolling, a crier's "hear ye" call on the horn, and the seal pressed.
    noise({ at: 3.1, gain: 0.04, attack: 0.3, hold: 0.3, release: 0.4, type: 'bandpass', freq: 2500, q: 0.8 });
    brass(79, 3.3, 0.18, 0.04); brass(79, 3.55, 0.4, 0.04);
    tone({ at: 3.9, freq: 140, to: 70, gain: 0.12, attack: 0.003, release: 0.15 });
  },
  // Epic: a cinematic "BRAAAM", a riser, a second, bigger BRAAAM, a soft theme under the credits,
  // and a final shimmering hit with the last lens flare.
  Epic() {
    // The clapperboard snaps: a sharp wooden clack.
    noise({ at: 0.32, gain: 0.25, attack: 0.001, release: 0.05, type: 'bandpass', freq: 2200, q: 1.5 });
    tone({ at: 0.32, freq: 900, to: 300, gain: 0.08, attack: 0.001, release: 0.06 });
    whoosh(0.45, 0.3, 2000, 500, 0.04, 2);
    for (const [n, g] of [[36, 0.1], [43, 0.08], [48, 0.07], [31, 0.09]]) {
      tone({ at: 0.3, freq: note(n), type: 'sawtooth', gain: g, attack: 0.05, hold: 1.2, release: 1.2, filter: 700 });
    }
    boom(0.3, 0.4, 1.4);
    whoosh(1.2, 1.4, 200, 4000, 0.08, 3);
    for (const [n, g] of [[38, 0.11], [45, 0.09], [50, 0.08], [33, 0.1], [57, 0.05]]) {
      tone({ at: 2.6, freq: note(n), type: 'sawtooth', gain: g, attack: 0.05, hold: 1.2, release: 1.2, filter: 900 });
    }
    boom(2.6, 0.5, 1.6);
    [62, 66, 69, 74, 73, 69, 66, 62].forEach((n, i) => pluck(n, 3.8 + i * 0.22, 0.04, 0.9));
    pad([50, 57, 62, 66], 3.7, 0.02, 0.5, 1.4, 1);
    whoosh(5.0, 0.4, 1000, 8000, 0.06, 3);
    [74, 78, 81, 86].forEach((n, i) => bell(note(n + 12), 5.3 + i * 0.05, 0.04, 1.6));
    pad([50, 62, 66, 69], 5.3, 0.03, 0.05, 0.4, 0.9);
    // The projector clatters away under the music: a soft film-gate rattle and a whirring motor.
    for (let i = 0; i < 40; i++) click(0.6 + i * 0.12, 0.012, 1800);
    tone({ at: 0.6, freq: 110, gain: 0.012, attack: 0.4, hold: 4, release: 0.6, filter: 400, vibrato: 4, rate: 8 });
  },
  // Heroic: punches and smacks for each comic word, and a heroic horn call.
  Heroic() {
    brass(67, 0, 0.1);
    brass(72, 0.16, 0.1);
    brass(76, 0.32, 0.7);
    for (const at of [0.3, 2, 3.7]) {
      timpani(at, 0.55);
      noise({ at, gain: 0.3, attack: 0.002, release: 0.18, type: 'bandpass', freq: 1200, q: 1 });
      noise({ at, gain: 0.12, attack: 0.005, release: 0.6, type: 'highpass', freq: 5000 });
    }
    [72, 76, 79].forEach((n, i) => brass(n, 2.1 + i * 0.12, 0.15, 0.08));
    fanfare(5, 67, 0.1);
    // The city at night: a low traffic hum and two far-off car horns.
    noise({ gain: 0.03, attack: 0.8, hold: 5, release: 1, type: 'lowpass', freq: 300 });
    for (const [at, n] of [[1.3, 62], [1.45, 66], [4.1, 60]]) tone({ at, freq: note(n), type: 'square', gain: 0.012, attack: 0.01, hold: 0.12, release: 0.08, filter: 900 });
    // The emblem stamps on with a metal clang.
    bell(note(64), 0.6, 0.06, 1.2);
    noise({ at: 0.6, gain: 0.12, attack: 0.002, release: 0.1, type: 'bandpass', freq: 2600, q: 2 });
    // The hero speaks (a bright chatter of blips), then Doctor Odds grumbles (low, wobbling).
    for (let i = 0; i < 8; i++) tone({ at: 1.0 + i * 0.07, freq: note(76 + (i % 3) * 2), type: 'square', gain: 0.018, attack: 0.004, release: 0.05, filter: 2200 });
    for (let i = 0; i < 7; i++) tone({ at: 1.75 + i * 0.09, freq: note(50 - (i % 2) * 3), type: 'sawtooth', gain: 0.03, attack: 0.01, release: 0.08, filter: 700, vibrato: 10 });
    // The fist: a rushing whoosh, a huge smack, and the villain whistling away up into the sky.
    whoosh(2.6, 0.3, 300, 3000, 0.12, 2);
    boom(2.9, 0.5, 0.9);
    noise({ at: 2.9, gain: 0.35, attack: 0.001, release: 0.12, type: 'bandpass', freq: 1600, q: 0.8 });
    tone({ at: 2.95, freq: 500, to: 2400, type: 'triangle', gain: 0.04, attack: 0.05, release: 1, vibrato: 25, rate: 9 });
    bell(note(103), 3.9, 0.04, 0.6);
    // Searchlights hum on, and the three panels slap down.
    tone({ at: 3.6, freq: 120, gain: 0.02, attack: 0.3, hold: 2.5, release: 0.8, filter: 500, vibrato: 3 });
    for (let k = 0; k < 3; k++) { noise({ at: 4.3 + k * 0.26, gain: 0.18, attack: 0.002, release: 0.07, type: 'bandpass', freq: 1400, q: 1.2 }); timpani(4.3 + k * 0.26, 0.2); }
    for (let k = 0; k < 3; k++) pop(5.5 + k * 0.22, 0.14);
  },
  // Storied: pages riffling, a lute tune, a typewriter writing the legend, and a quill.
  Storied() {
    for (let i = 0; i < 12; i++) noise({ at: i * 0.045, gain: 0.07, attack: 0.004, release: 0.05, type: 'bandpass', freq: 3200, q: 1.5 });
    [64, 67, 72, 71, 67, 69, 71, 72, 74, 76].forEach((n, i) => pluck(n, 0.5 + i * 0.4, 0.07, 1));
    for (let i = 0; i < 70; i++) click(1.2 + i * 0.045 * 1.05, 0.05, 2200 + Math.random() * 800);
    noise({ at: 4.8, gain: 0.05, attack: 0.3, hold: 0.6, release: 0.4, type: 'bandpass', freq: 5000, to: 3000, q: 4 });
    [60, 64, 67, 72].forEach(n => pluck(n, 5.6, 0.07, 2));
    pad([60, 67, 72, 76], 5.6, 0.025, 0.4, 1, 1);
    // Candles crackle softly the whole time.
    for (let i = 0; i < 26; i++) click(0.3 + i * 0.26 + Math.random() * 0.15, 0.015, 1200 + Math.random() * 1500);
    // Each pop-up stands up with a papery "fwip".
    for (const at of [0.7, 1.0, 1.2, 1.4]) { noise({ at, gain: 0.08, attack: 0.02, release: 0.12, type: 'bandpass', freq: 1800, to: 3600, q: 2 }); pluck(79 + Math.round(at * 4), at + 0.1, 0.03, 0.5); }
    // The illuminated capital: a little shimmer.
    [88, 91, 95].forEach((n, i) => bell(note(n), 1.0 + i * 0.05, 0.02, 1));
    // The knight gallops past: hoofbeats coming and going, and a horn call.
    for (let i = 0; i < 24; i++) {
      const at = 1.9 + i * 0.11, near = 1 - Math.abs(i - 12) / 13;
      noise({ at, gain: 0.04 + near * 0.1, attack: 0.002, release: 0.05, type: 'bandpass', freq: i % 2 ? 900 : 650, q: 2 });
    }
    [67, 72, 76, 72, 79].forEach((n, i) => brass(n, 2.6 + i * 0.13, i === 4 ? 0.4 : 0.06, 0.05));
    // The wax seal is pressed: a soft thump and a squish.
    timpani(signedAt() + 0.7, 0.2);
    noise({ at: signedAt() + 0.72, gain: 0.05, attack: 0.01, release: 0.15, type: 'lowpass', freq: 600 });
    // The paper dragon roars (a growl through a paper rasp), the owl hoots, and the leaves turn.
    tone({ at: 2.6, freq: 90, to: 60, type: 'sawtooth', gain: 0.06, attack: 0.1, hold: 0.3, release: 0.5, filter: 600, vibrato: 12, rate: 14 });
    noise({ at: 2.6, gain: 0.05, attack: 0.1, release: 0.6, type: 'bandpass', freq: 500, q: 3 });
    for (const at of [0.8, 1.05, 4.2]) tone({ at, freq: note(64), to: note(60), gain: 0.04, attack: 0.04, release: 0.35, vibrato: 6 });
    for (const at of [4.7, 5.15]) whoosh(at, 0.5, 2500, 900, 0.07, 1.5);
    // The paper birds take off: a flurry of wingbeats, rising.
    for (let i = 0; i < 30; i++) noise({ at: 6 + i * 0.05, gain: 0.03, attack: 0.005, release: 0.05, type: 'bandpass', freq: 2500 + i * 60, q: 2.5 });
    [72, 76, 79, 84, 88].forEach((n, i) => pluck(n, 6.1 + i * 0.12, 0.04, 1.4));
  },
  // Fabled: a music-box lullaby over night air, a harp sweep for the title, and a happy ending.
  Fabled() {
    noise({ gain: 0.02, attack: 1, hold: 6, release: 1.5, type: 'bandpass', freq: 800, q: 1 });
    const tune = [76, 79, 84, 83, 79, 76, 77, 81, 84, 83, 81, 79, 76, 79, 84, 88];
    tune.forEach((n, i) => { bell(note(n + 12), 0.6 + i * 0.36, 0.035, 1.2); pluck(n, 0.6 + i * 0.36, 0.04, 0.8); });
    [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24].forEach((s, i) => pluck(72 + s, 3.3 + i * 0.05, 0.07, 1.4));
    [60, 64, 67, 72, 76].forEach(n => tone({ at: 6.6, freq: note(n), gain: 0.04, attack: 0.3, hold: 0.8, release: 1.2, vibrato: 2 }));
    bell(note(96), 6.6, 0.05, 2);
    // The pumpkin coach: little hooves and a jingle of harness bells as it rolls past.
    for (let i = 0; i < 26; i++) { click(1.8 + i * 0.14, 0.035, i % 2 ? 1000 : 750); if (i % 3 === 0) bell(note(pick([93, 96, 98])), 1.8 + i * 0.14, 0.012, 0.4); }
    // The dragon's wingbeats far off, crossing the moon.
    for (let i = 0; i < 9; i++) noise({ at: 2.3 + i * 0.28, gain: 0.03, attack: 0.08, release: 0.15, type: 'lowpass', freq: 300 });
    // The unicorn's horn shines with a glassy glissando.
    [84, 88, 91, 96, 100].forEach((n, i) => tone({ at: 3.3 + i * 0.06, freq: note(n), type: 'triangle', gain: 0.025, attack: 0.01, release: 1 }));
    // The frog: two croaks, then the poof and a royal little trumpet.
    for (const at of [2.0, 3.6]) tone({ at, freq: 120, to: 90, type: 'square', gain: 0.03, attack: 0.01, release: 0.15, filter: 500, vibrato: 30, rate: 40 });
    whoosh(4.3, 0.6, 1000, 6000, 0.05, 4);
    noise({ at: 4.9, gain: 0.08, attack: 0.005, release: 0.3, type: 'bandpass', freq: 3000, q: 1 });
    [72, 76, 79, 84].forEach((n, i) => brass(n, 5.0 + i * 0.1, i === 3 ? 0.4 : 0.05, 0.035));
    // The beanstalk shoots up with a rising swoop of creaks and leafy rustles.
    tone({ at: 5.4, freq: 150, to: 600, type: 'sawtooth', gain: 0.02, attack: 0.6, release: 0.3, filter: 900 });
    for (let i = 0; i < 12; i++) noise({ at: 5.5 + i * 0.06, gain: 0.03, attack: 0.01, release: 0.06, type: 'highpass', freq: 3000 });
    // The shooting star, and the clock striking midnight: twelve soft chimes.
    whoosh(6.1, 0.5, 4000, 9000, 0.03, 4);
    for (let i = 0; i < 12; i++) bell(note(i % 2 ? 67 : 72), 7.3 + i * 0.12, 0.025, 0.8);
  },
  // Enchanted: wind chimes and fireflies in the forest, then the spell rises and bursts.
  Enchanted() {
    pad([69, 76, 81], 0, 0.02, 1.2, 6, 2, 3);
    for (let i = 0; i < 18; i++) bell(note(pick([88, 91, 93, 96, 98, 100])), 0.2 + i * 0.26 + Math.random() * 0.1, 0.025, 1.4);
    whoosh(4.8, 2.2, 300, 5000, 0.07, 5);
    [72, 76, 79, 83, 86, 88].forEach((n, i) => tone({ at: 4.8 + i * 0.3, freq: note(n), gain: 0.035, attack: 0.4, hold: 1, release: 1.2, vibrato: 4 }));
    [84, 88, 91, 96, 100, 103].forEach((n, i) => bell(note(n), 7 + i * 0.05, 0.05, 2));
    boom(7, 0.25, 1);
    pad([72, 76, 79, 84], 7.1, 0.035, 0.2, 1.4, 1.2, 3);
    // The old oak wakes: a deep creak of wood, then it speaks in a slow, rumbling murmur.
    tone({ at: 1.8, freq: 70, to: 55, type: 'sawtooth', gain: 0.04, attack: 0.3, release: 0.6, filter: 300, vibrato: 6, rate: 3 });
    noise({ at: 1.8, gain: 0.04, attack: 0.2, release: 0.5, type: 'bandpass', freq: 400, to: 200, q: 6 });
    for (let i = 0; i < 10; i++) tone({ at: 2.3 + i * 0.18, freq: note(41 + [0, 3, 2, 5, 3][i % 5]), type: 'sawtooth', gain: 0.035, attack: 0.04, release: 0.14, filter: 500 });
    // The fox wakes with a small curious yip.
    tone({ at: 2.6, freq: 900, to: 1300, type: 'triangle', gain: 0.03, attack: 0.01, release: 0.12 });
    // The root gate grows with a soft groan, and each rune lights with a chime.
    noise({ at: 2.6, gain: 0.05, attack: 0.6, release: 0.5, type: 'lowpass', freq: 250 });
    for (let i = 0; i < 7; i++) bell(note([76, 79, 81, 84, 86, 88, 91][i]), 3.6 + i * 0.12, 0.02, 1.2);
    // The rose under glass: a glassy shimmer.
    [96, 100, 103].forEach((n, i) => tone({ at: 3.4 + i * 0.1, freq: note(n), gain: 0.015, attack: 0.2, hold: 0.4, release: 1 }));
    // The spiral winds in: a rising sweep of tiny bells.
    for (let i = 0; i < 14; i++) bell(note(72 + i * 2), 5.8 + i * 0.08, 0.015, 0.5);
    // The rose blooms and the butterflies rise: a soft harp run up and away.
    [72, 76, 79, 84, 88, 91, 96, 100].forEach((n, i) => pluck(n, 7.2 + i * 0.12, 0.035, 1.4));
    for (let i = 0; i < 16; i++) noise({ at: 7.4 + i * 0.09, gain: 0.012, attack: 0.005, release: 0.04, type: 'highpass', freq: 6000 });
  },
  // Arcane: humming runes, magic gathering into a rising roar, and an arcane blast.
  Arcane() {
    tone({ freq: note(38), type: 'sawtooth', gain: 0.06, attack: 1.5, hold: 5, release: 1, filter: 400, vibrato: 1 });
    [57, 64, 71, 74, 79].forEach((n, i) => {
      tone({ at: 0.15 + i * 0.5, freq: note(n), gain: 0.04, attack: 0.6, hold: 2, release: 1.5, vibrato: 4 });
      tone({ at: 0.15 + i * 0.5, freq: note(n) * 1.006, gain: 0.03, attack: 0.6, hold: 2, release: 1.5 });
    });
    whoosh(3.5, 3.7, 200, 6000, 0.14, 4);
    tone({ at: 3.5, freq: note(45), to: note(69), type: 'sawtooth', gain: 0.06, attack: 3.5, release: 0.2, filter: 2000 });
    boom(7.2, 0.7, 2.2);
    thunder(7.2, 0.35);
    [50, 57, 62, 66, 69, 74].forEach(n => brass(n, 7.25, 1.6, 0.05));
    [86, 93, 98].forEach((n, i) => bell(note(n), 7.3 + i * 0.15, 0.05, 2.5));
    // The study: potions bubbling (soft blips) all through, and the cat's purr and meow.
    for (let i = 0; i < 40; i++) tone({ at: 0.3 + i * 0.2 + Math.random() * 0.1, freq: 300 + Math.random() * 500, to: 700 + Math.random() * 600, gain: 0.012, attack: 0.005, release: 0.06 });
    tone({ at: 0.4, freq: 30, gain: 0.04, attack: 0.3, hold: 1.4, release: 0.4, vibrato: 4, rate: 22, filter: 200 });
    tone({ at: 1.6, freq: note(76), to: note(70), type: 'triangle', gain: 0.03, attack: 0.05, hold: 0.15, release: 0.25, vibrato: 8 });
    // The crystal ball shows the roll: a glassy swirl. The staff rises with a hum.
    for (let i = 0; i < 6; i++) tone({ at: 2.4 + i * 0.07, freq: note(91 + i), gain: 0.015, attack: 0.05, release: 0.8 });
    tone({ at: 2.0, freq: note(50), type: 'triangle', gain: 0.03, attack: 0.5, hold: 4.6, release: 0.8, vibrato: 3 });
    // Sigils written in the air: four scratchy strokes of light.
    for (let k = 0; k < 4; k++) noise({ at: 2.5 + k * 0.22, gain: 0.04, attack: 0.05, release: 0.4, type: 'bandpass', freq: 3000, to: 6000, q: 5 });
    // The beam pours in (a bright, wavering tone) and the tomes flap round the card.
    tone({ at: 3.5, freq: note(69), type: 'sawtooth', gain: 0.025, attack: 0.3, hold: 3, release: 0.4, filter: 1800, vibrato: 6, rate: 7 });
    for (let i = 0; i < 24; i++) noise({ at: 3.6 + i * 0.15, gain: 0.025, attack: 0.01, release: 0.06, type: 'bandpass', freq: 1500, q: 2 });
    // The blast: potions boil over in a rush of bubbles, and the cat yowls.
    for (let i = 0; i < 20; i++) tone({ at: 7.25 + i * 0.03, freq: 400 + Math.random() * 900, to: 1500, gain: 0.015, attack: 0.004, release: 0.05 });
    tone({ at: 7.3, freq: note(79), to: note(86), type: 'triangle', gain: 0.03, attack: 0.04, hold: 0.2, release: 0.3, vibrato: 12 });
    // The cauldron: a slow glooping bubble under everything; the mirror's faint other-worldly hum.
    for (let i = 0; i < 18; i++) tone({ at: 0.8 + i * 0.5, freq: 140 + Math.random() * 60, to: 260, gain: 0.025, attack: 0.01, release: 0.12, filter: 600 });
    pad([83, 88, 90], 1.2, 0.008, 1, 5, 2, 5);
    // The four elements: a crackle of fire, a splash of water, a rumble of earth and a gust of air as they circle, then they rush in.
    noise({ at: 3.7, gain: 0.04, attack: 0.05, release: 0.4, type: 'highpass', freq: 2500 });
    noise({ at: 4.2, gain: 0.04, attack: 0.05, release: 0.5, type: 'bandpass', freq: 900, q: 1 });
    noise({ at: 4.7, gain: 0.06, attack: 0.1, release: 0.6, type: 'lowpass', freq: 150 });
    whoosh(5.2, 0.8, 500, 2500, 0.05, 2);
    whoosh(6.4, 0.7, 4000, 300, 0.08, 2);
    bell(note(84), 7.1, 0.05, 1.5);
    // The seal: a deep stamp, a chord that settles, embers fading.
    boom(8.5, 0.3, 1.2);
    timpani(9.0, 0.3);
    [50, 57, 62, 69, 74].forEach(n => tone({ at: 9.0, freq: note(n), gain: 0.03, attack: 0.3, hold: 0.8, release: 1.4, vibrato: 2 }));
  },
  // Ethereal: an airy shimmer and rising tones, echoing bells as the copies drift off, a choir for
  // the ribbons, a rising swell as the card dissolves, a reversed whoosh as the echoes rush back,
  // and a deep, bright chord as it forms again.
  Ethereal() {
    noise({ gain: 0.05, attack: 2, hold: 7, release: 2.5, type: 'highpass', freq: 2500 });
    [67, 74, 79, 83, 86].forEach((n, i) => tone({ at: i * 0.6, freq: note(n), gain: 0.03, attack: 1.5, hold: 3.5, release: 2.5, vibrato: 2.5 }));
    // The stag's soft footfalls on the shore, a pad for the rising moon.
    for (let i = 0; i < 10; i++) noise({ at: 3.8 + i * 0.55, gain: 0.03, attack: 0.01, release: 0.18, type: 'lowpass', freq: 500 });
    pad([62, 69, 74], 4.4, 0.025, 1.6, 3, 2, 2);
    // Wisps: little chimes as they rise and circle.
    for (let i = 0; i < 16; i++) bell(note([86, 88, 91, 93, 95, 98][Math.floor(Math.random() * 6)]), 4.8 + i * 0.32 + Math.random() * 0.1, 0.025, 1.4);
    choir([55, 62, 67, 71, 74], 7.8, 0.025, 2.2);
    whoosh(10.2, 0.5, 300, 3000, 0.1, 2);
    boom(10.7, 0.3, 1.4);
    choir([55, 62, 67, 71, 74, 79], 10.7, 0.04, 1.6);
    [86, 91, 95, 98].forEach((n, i) => bell(note(n), 10.73 + i * 0.07, 0.05, 2));
    // Closing act (12.6 s): the aurora, a soft rising shimmer and a choir.
    pad([62, 69, 74, 78], 12.6, 0.025, 0.6, 0.8, 0.6, 3);
    for (let i = 0; i < 8; i++) bell(note(86 + [0, 2, 5, 7][i % 4]), 12.7 + i * 0.18, 0.03, 1.6);
    choir([62, 69, 74, 78, 81], 13.2, 0.03, 1);
    // Things not of this world: the jellyfish pulse with soft, breathing glass tones; the lantern
    // boat's water laps; each spirit fish leaps with a splash and lands with another.
    for (let i = 0; i < 6; i++) [0, 0.7].forEach(d => tone({ at: 0.8 + i * 0.9 + d, freq: note(84 + (i % 3) * 3), gain: 0.008, attack: 0.3, release: 0.6, vibrato: 3 }));
    for (let i = 0; i < 20; i++) noise({ at: 1.2 + i * 0.6, gain: 0.012, attack: 0.1, release: 0.3, type: 'bandpass', freq: 500, q: 2 });
    for (const at of [2.6, 5.2, 7.6, 9.4, 11.2]) {
      noise({ at, gain: 0.05, attack: 0.005, release: 0.25, type: 'bandpass', freq: 1800, q: 1 });
      [88, 93].forEach((n, k) => bell(note(n), at + 0.4 + k * 0.1, 0.012, 0.6));
      noise({ at: at + 0.9, gain: 0.04, attack: 0.005, release: 0.2, type: 'bandpass', freq: 1400, q: 1 });
    }
    // The stag's stars light one by one in the sky (a rising chime each), then join with a soft chord.
    for (let i = 0; i < 20; i++) bell(note(79 + [0, 2, 4, 7, 9, 12, 14][i % 7]), 11.7 + i * 0.06, 0.009, 0.8);
    [67, 71, 74, 79].forEach(n => tone({ at: 13.1, freq: note(n), gain: 0.012, attack: 0.4, release: 2.2, vibrato: 2 }));
  },
  // Celestial: twinkling bells for the stars, a slow pad and a choir for the constellation,
  // meteors whooshing, a deep swelling rumble as the star grows, a sucked-in collapse, then the
  // supernova: a huge boom and a shower of bright bells.
  Celestial() {
    const scale = [0, 2, 4, 7, 9];
    for (let i = 0; i < 26; i++) {
      bell(note(84 + scale[Math.floor(Math.random() * 5)] + (Math.random() < 0.3 ? 12 : 0)), i * 0.33 + Math.random() * 0.1, 0.035, 2.2);
    }
    pad([48, 55, 60], 0.5, 0.03, 2, 9, 2, 1);
    // The orrery: clockwork ticking and a brass chime as it rises.
    bell(note(55), 4.4, 0.08, 3); bell(note(67), 4.42, 0.05, 3);
    for (let i = 0; i < 28; i++) click(4.5 + i * 0.25, 0.04, i % 2 ? 2600 : 1800);
    choir([60, 64, 67, 72], 6.2, 0.03, 3);
    // The bow is drawn and loosed, the arrow whistles, meteors follow.
    tone({ at: 8.6, freq: note(43), to: note(48), gain: 0.04, attack: 0.3, hold: 0.1, release: 0.1, type: 'sawtooth', filter: 800 });
    pluck(40, 9, 0.12, 1.2);
    whoosh(9, 1.3, 800, 6000, 0.1, 3);
    for (let i = 0; i < 12; i++) whoosh(9.5 + i * 0.22, 0.6, 6000, 800, 0.05, 3);
    // A star is born.
    boom(10.3, 0.7, 2.2);
    for (let i = 0; i < 4; i++) pop(10.35 + i * 0.2, 0.15);
    [84, 88, 91, 96, 100, 103].forEach((n, i) => bell(note(n), 10.35 + i * 0.06, 0.06, 2.2));
    pad([60, 67, 72, 76, 79], 10.4, 0.03, 0.3, 1.6, 1.2);
    // Closing act (14.1 s): the star whale, a deep song and twinkling bells, meteors whooshing.
    tone({ at: 14.2, freq: note(43), to: note(50), gain: 0.06, attack: 0.5, hold: 0.4, release: 0.6, vibrato: 4, rate: 3 });
    tone({ at: 15.0, freq: note(50), to: note(45), gain: 0.05, attack: 0.4, hold: 0.3, release: 0.5, vibrato: 4, rate: 3 });
    for (let i = 0; i < 14; i++) bell(note(84 + scale[i % 5]), 14.1 + i * 0.07, 0.03, 1.4);
    for (let i = 0; i < 6; i++) whoosh(14.4 + i * 0.25, 0.5, 6000, 800, 0.04, 3);
    // The astronomer points (a little "hm!" of a plucked note), the comet hisses over with a rising
    // shimmer, the moon snores softly, and the sky ship creaks past with a slow sea-shanty of bells.
    [1.5, 6.2].forEach(at => pluck(67, at, 0.05, 0.5));
    noise({ at: 1.4, gain: 0.03, attack: 1.2, release: 1.6, type: 'bandpass', freq: 3000, q: 1.5 });
    for (let i = 0; i < 10; i++) bell(note(91 + scale[i % 5]), 1.6 + i * 0.22, 0.012, 1);
    for (let i = 0; i < 9; i++) tone({ at: 0.9 + i, freq: 90, to: 70, gain: 0.012, attack: 0.3, release: 0.4, type: 'triangle' });
    [62, 66, 69, 66, 64, 62, 61, 62].forEach((n, i) => bell(note(n + 12), 2.4 + i * 0.9, 0.02, 1.4));
    for (let i = 0; i < 6; i++) tone({ at: 2.8 + i * 1.4, freq: 200, to: 160, gain: 0.01, attack: 0.05, release: 0.3, type: 'sawtooth', filter: 600 });
    // The moon wakes with a yawn; the astronomer cheers and scratches his red ring on the chart.
    tone({ at: 10.5, freq: note(60), to: note(67), gain: 0.03, attack: 0.3, hold: 0.2, release: 0.5, vibrato: 3 });
    for (let i = 0; i < 4; i++) pluck(72 + i * 4, 10.4 + i * 0.25, 0.05, 0.4);
    noise({ at: 12.0, gain: 0.03, attack: 0.05, release: 0.6, type: 'highpass', freq: 3500 });
    // The whale blows its fountain of stars.
    noise({ at: 14.5, gain: 0.06, attack: 0.05, release: 0.8, type: 'bandpass', freq: 900, q: 0.8 });
    for (let i = 0; i < 8; i++) bell(note(96 + scale[i % 5]), 14.6 + i * 0.05, 0.02, 1);
    // Fallen stars land on the hill with little glassy plinks; the jar's catch rings out; the
    // planets swing round the card, each humming its own low note as it passes.
    for (let i = 0; i < 5; i++) bell(note(96 - i * 2), 10.25 + i * 0.1, 0.02, 0.5);
    bell(note(88), 10.9, 0.04, 1.6); bell(note(95), 10.95, 0.025, 1.6);
    [43, 47, 50, 55, 52].forEach((n, i) => tone({ at: 10.8 + i * 0.08, freq: note(n), gain: 0.012, attack: 0.8, hold: 1.4, release: 1.2, vibrato: 2, rate: 1 + i * 0.3 }));
    // The star hound is drawn note by note and barks twice, bright and far away, as it leaps.
    for (let i = 0; i < 13; i++) bell(note(86 + scale[i % 5]), 6.9 + i * 0.11, 0.01, 0.6);
    [8.7, 9.25].forEach(at => tone({ at, freq: note(76), to: note(70), gain: 0.025, attack: 0.01, release: 0.18, type: 'triangle' }));
    // The lamplighter climbs (soft wooden taps for the rungs) and each star he lights catches
    // with a tiny whoomph and a chime climbing the scale; the eyepiece turns with a brass click.
    for (let i = 0; i < 12; i++) click(1.3 + i * 0.28, 0.03, 900);
    for (let k = 0; k < 8; k++) { noise({ at: 1.5 + k * 0.4, gain: 0.025, attack: 0.01, release: 0.15, type: 'lowpass', freq: 700 }); bell(note(79 + scale[k % 5] + (k > 4 ? 12 : 0)), 1.52 + k * 0.4, 0.018, 1.2); }
    click(2.6, 0.06, 1500); click(2.7, 0.05, 2200);
    // The hound's paws patter across the sky and back; the calves answer their mother in high,
    // thin songs; the moon's cap tips with a little rising chime.
    for (let i = 0; i < 10; i++) { click(9.0 + i * 0.13, 0.025, 1200); click(11.6 + i * 0.16, 0.02, 1200); }
    [15.6, 16.4].forEach((at, i) => tone({ at, freq: note(62 + i * 5), to: note(67 + i * 5), gain: 0.025, attack: 0.3, hold: 0.2, release: 0.4, vibrato: 5, rate: 4 }));
    [79, 83, 86].forEach((n, i) => bell(note(n), 15.0 + i * 0.12, 0.02, 1));
  },
  // Relic: the earth rumbles and sand hisses, stone doors grind open on a gong and a choir,
  // and a final call of horns.
  Relic() {
    noise({ gain: 0.3, attack: 0.5, hold: 3.6, release: 0.8, type: 'lowpass', freq: 150 });
    noise({ gain: 0.05, attack: 0.5, hold: 3.6, release: 0.8, type: 'highpass', freq: 4000 });
    noise({ at: 4.8, gain: 0.4, attack: 0.2, hold: 1.6, release: 0.6, type: 'lowpass', freq: 220 });
    noise({ at: 4.8, gain: 0.08, attack: 0.2, hold: 1.4, release: 0.6, type: 'bandpass', freq: 900, q: 2 });
    bell(note(40), 5, 0.3, 5);
    bell(note(52), 5.02, 0.12, 3.5);
    choir([52, 59, 64, 67], 5.3, 0.03, 2.5);
    // The torches catch, one pair at a time, and crackle.
    for (let i = 0; i < 4; i++) { whoosh(6.4 + i * 0.65, 0.4, 200, 1200, 0.1, 1); noise({ at: 6.5 + i * 0.65, gain: 0.04, attack: 0.1, hold: 7 - i * 0.65, release: 1, type: 'bandpass', freq: 1800, q: 1 }); }
    // Scarabs: a dry skittering.
    for (let i = 0; i < 50; i++) click(8.6 + Math.random() * 4.5, 0.025, 4000 + Math.random() * 3000);
    [64, 67, 71, 76].forEach((n, i) => pluck(n, 8.4 + i * 0.4, 0.05, 1.6));
    [52, 59, 64, 68, 71].forEach(n => brass(n, 10.6, 2, 0.06));
    timpani(10.6, 0.55);
    timpani(10.9, 0.4);
    [88, 92, 95].forEach((n, i) => bell(note(n), 10.8 + i * 0.2, 0.04, 2));
    // Closing act (15.8 s): the golden mask, a gong, a choir and coins chiming down.
    bell(note(40), 15.8, 0.25, 4);
    choir([52, 59, 64, 68, 71], 15.9, 0.035, 1.4);
    for (let i = 0; i < 18; i++) bell(note(91 + Math.floor(Math.random() * 8)), 16.1 + Math.random() * 1.2, 0.025, 0.6);
    // Camel bells as the train plods past; the sphinx grinds up out of the sand and its eyes
    // ignite with a low gong; the explorer's spade bites the sand stroke by stroke.
    for (let i = 0; i < 12; i++) bell(note(i % 2 ? 86 : 81), 0.3 + i * 0.36, 0.01, 0.4);
    noise({ at: 1.2, gain: 0.08, attack: 0.3, hold: 1.2, release: 0.6, type: 'lowpass', freq: 260 });
    bell(note(43), 3.3, 0.06, 3); bell(note(55), 3.32, 0.04, 2.5);
    for (let i = 0; i < 7; i++) noise({ at: 2.9 + i * 0.28, gain: 0.05, attack: 0.005, release: 0.12, type: 'bandpass', freq: 1400, q: 1 });
    // In the hall: the cartouches hum gold; the sarcophagus lid creaks, the mummy moans a cheerful
    // "hello", and the explorer squeaks.
    [7.0, 7.3].forEach(at => [60, 67].forEach(n => tone({ at, freq: note(n), gain: 0.015, attack: 0.4, release: 1.2 })));
    tone({ at: 7.9, freq: 140, to: 200, gain: 0.03, attack: 0.1, hold: 0.5, release: 0.2, type: 'sawtooth', filter: 700 });
    tone({ at: 8.4, freq: note(50), to: note(45), gain: 0.04, attack: 0.2, hold: 0.4, release: 0.4, vibrato: 6, rate: 5 });
    tone({ at: 8.6, freq: note(84), to: note(91), gain: 0.03, attack: 0.01, release: 0.2, type: 'triangle' });
    // The Eye of Horus opens with a shimmering harp; the chest's lid flies up on a spill of coins;
    // the treasure heaps rise with a cascade of clinks.
    for (let i = 0; i < 8; i++) pluck(62 + [0, 3, 5, 7, 10, 12, 15, 17][i], 10.5 + i * 0.07, 0.04, 1);
    noise({ at: 12.5, gain: 0.06, attack: 0.005, release: 0.2, type: 'lowpass', freq: 600 });
    for (let i = 0; i < 16; i++) bell(note(90 + (i * 5) % 12), 12.55 + i * 0.05 + Math.random() * 0.03, 0.015, 0.4);
    for (let i = 0; i < 20; i++) bell(note(86 + (i * 7) % 14), 14.9 + i * 0.06 + Math.random() * 0.04, 0.012, 0.35);
    tone({ at: 16.2, freq: note(72), to: note(79), gain: 0.03, attack: 0.02, release: 0.3, type: 'triangle' });
    // The dust devil hisses; the Anubis eyes light with two deep notes; the scarab's wings whirr
    // round the card and it lands with a click.
    noise({ at: 0.4, gain: 0.03, attack: 0.8, hold: 1.8, release: 0.8, type: 'bandpass', freq: 1200, q: 3 });
    [[10.9, 38], [10.95, 45]].forEach(([at, n]) => tone({ at, freq: note(n), gain: 0.05, attack: 0.05, release: 1.8, type: 'triangle' }));
    tone({ at: 11.2, freq: 180, gain: 0.015, attack: 0.2, hold: 2.8, release: 0.2, type: 'sawtooth', filter: 1200, vibrato: 30, rate: 40 });
    click(14.4, 0.08, 2400);
    // The sun boat's slow oar strokes; the cobras rise with a hiss and a snake-charmer's reed.
    for (let i = 0; i < 6; i++) noise({ at: 0.3 + i * 0.75, gain: 0.02, attack: 0.15, release: 0.4, type: 'lowpass', freq: 400 });
    noise({ at: 15.7, gain: 0.05, attack: 0.05, release: 0.9, type: 'highpass', freq: 4000 });
    [62, 63, 66, 67, 66, 63, 62, 63].forEach((n, i) => tone({ at: 15.9 + i * 0.22, freq: note(n + 12), gain: 0.02, attack: 0.03, release: 0.2, type: 'sawtooth', filter: 1800, vibrato: 6, rate: 6 }));
    // A storm of bats: fluttering wing beats and thin squeaks; the papyrus rustles open and a reed
    // pen scratches the number in.
    for (let i = 0; i < 24; i++) noise({ at: 5.6 + i * 0.05, gain: 0.02, attack: 0.005, release: 0.05, type: 'bandpass', freq: 900, q: 2 });
    for (let i = 0; i < 6; i++) tone({ at: 5.7 + i * 0.14, freq: 5200 + i * 300, to: 6400, gain: 0.006, attack: 0.005, release: 0.05 });
    noise({ at: 12.6, gain: 0.04, attack: 0.05, release: 0.5, type: 'bandpass', freq: 2400, q: 0.7 });
    for (let i = 0; i < 12; i++) noise({ at: 13.5 + i * 0.13, gain: 0.02, attack: 0.005, release: 0.06, type: 'highpass', freq: 5000 });
  },
  // Exalted: a shaft of light, a rising chord as the card is lifted, wings beating, a full
  // choir and bells for the halo, and "ALL RISE" on the horns.
  Exalted() {
    pad([60, 67], 0, 0.035, 1.5, 3, 1.5, 1);
    whoosh(0, 1.5, 3000, 9000, 0.03, 3);
    for (const [from, to] of [[48, 60], [55, 67], [60, 72]]) {
      tone({ at: 4.8, freq: note(from), to: note(to), type: 'sawtooth', gain: 0.05, attack: 0.4, hold: 1.2, release: 0.8, filter: 1400 });
    }
    timpani(4.8, 0.45);
    // The cloud steps puff into place, and the heralds swoop in on beating wings.
    for (let i = 0; i < 14; i++) bell(note(79 + [0, 2, 4, 7, 9, 12, 14][i % 7]), 5 + i * 0.13, 0.03, 1);
    for (const at of [6.3, 6.8, 7.3]) whoosh(at, 0.5, 300, 1200, 0.1, 1);
    // Their fanfares.
    for (const at of [7.8, 9.2]) { [67, 72, 76, 79].forEach((n, i) => brass(n, at + i * 0.09, 0.3, 0.06)); brass(84, at + 0.4, 0.8, 0.07); }
    [72, 76, 79, 84].forEach((n, i) => brass(n, 12.4 + i * 0.09, 0.5, 0.06));
    choir([48, 60, 64, 67, 72, 76], 11, 0.04, 4);
    [84, 88, 91, 96].forEach((n, i) => bell(note(n), 11.1 + i * 0.25, 0.06, 2.6));
    [60, 64, 67, 72].forEach(n => brass(n, 12, 2.4, 0.07));
    timpani(12, 0.6);
    timpani(12.3, 0.45);
    // Closing act (17.7 s): the gates of heaven creak open on a great choir and bells.
    noise({ at: 18.0, gain: 0.08, attack: 0.3, hold: 0.5, release: 0.4, type: 'bandpass', freq: 400, to: 250, q: 4 });
    choir([48, 55, 60, 64, 67, 72, 76], 18.2, 0.045, 1.6);
    [84, 88, 91, 96, 100].forEach((n, i) => bell(note(n), 18.25 + i * 0.12, 0.05, 2));
    [60, 64, 67, 72].forEach(n => brass(n, 18.3, 1.4, 0.06));
    // Doves: soft wing claps and cooing as they spiral up the light. The cherubs' lyres strum
    // little rising arpeggios and they sing a high, sweet line.
    for (let i = 0; i < 14; i++) noise({ at: 0.9 + i * 0.25, gain: 0.02, attack: 0.005, release: 0.06, type: 'bandpass', freq: 1200, q: 1.5 });
    for (let i = 0; i < 4; i++) tone({ at: 1.4 + i * 0.7, freq: note(64), to: note(60), gain: 0.012, attack: 0.08, hold: 0.1, release: 0.2, vibrato: 8, rate: 9 });
    for (let k = 0; k < 4; k++) [72, 76, 79, 84].forEach((n, i) => pluck(n, 1.6 + k * 0.6 + i * 0.06, 0.03, 0.8));
    [79, 81, 83, 84, 86, 84].forEach((n, i) => tone({ at: 2.0 + i * 0.4, freq: note(n), gain: 0.012, attack: 0.08, hold: 0.2, release: 0.3, vibrato: 4, rate: 5 }));
    // The harp of light answers each fanfare with a sweeping glissando.
    for (const at of [7.8, 9.2, 11.0, 12.4]) for (let i = 0; i < 9; i++) pluck(60 + [0, 2, 4, 5, 7, 9, 11, 12, 14][i], at + i * 0.04, 0.025, 1.2);
    // The throne rises with a deep organ swell; the cherubs flit round the card with a flurry of bells.
    [36, 43, 48, 55].forEach(n => tone({ at: 11.0, freq: note(n), gain: 0.025, attack: 0.8, hold: 1.5, release: 1.5, type: 'triangle' }));
    for (let i = 0; i < 18; i++) bell(note(88 + [0, 2, 4, 7, 9][i % 5]), 11.4 + i * 0.2, 0.012, 0.8);
    // Doves burst out of the gates; the angel choirs sing a rising "Ahh".
    for (let i = 0; i < 12; i++) noise({ at: 17.5 + i * 0.09, gain: 0.025, attack: 0.005, release: 0.08, type: 'bandpass', freq: 1300, q: 1.5 });
    choir([55, 60, 64, 67, 71, 74], 17.7, 0.035, 2.4);
    // The belfry peals four times, three bells each; the cloud banks part with a long soft rush;
    // the lantern angels' footsteps tap up the stair; the glory opens with a shimmering chord;
    // the golden road unrolls with a rising sweep.
    for (const at of [1.8, 5.0, 12.0, 17.4]) for (let i = 0; i < 6; i++) bell(note([72, 76, 79][i % 3]), at + i * 0.25, 0.03, 1.6);
    whoosh(4.8, 2.6, 400, 1600, 0.05, 1);
    for (let i = 0; i < 30; i++) click(6.6 + i * 0.25, 0.015, 1600);
    [67, 71, 74, 79, 83].forEach((n, i) => tone({ at: 11.05 + i * 0.05, freq: note(n), gain: 0.012, attack: 0.5, hold: 1, release: 1.5, vibrato: 3 }));
    whoosh(16.7, 1.4, 200, 2400, 0.04, 1);
    // The lilies open one by one with soft glassy chimes.
    for (let i = 0; i < 11; i++) bell(note(84 + [0, 4, 7, 12, 7, 4][i % 6]), 6.0 + i * 0.12, 0.012, 0.9);
    // The organ of the heavens: four great chords, each with a deep pedal note under it.
    [[48, 55, 60, 64, 67], [45, 52, 57, 60, 64], [41, 48, 53, 57, 60, 65], [43, 50, 55, 59, 62, 67]].forEach((chord, k) => {
      const at = [11.0, 12.0, 13.5, 15.0][k];
      chord.forEach(n => tone({ at, freq: note(n), type: 'square', gain: 0.012, attack: 0.08, hold: 0.8, release: 0.6, filter: 1800 }));
      tone({ at, freq: note(chord[0] - 12), type: 'triangle', gain: 0.05, attack: 0.1, hold: 0.9, release: 0.8 });
    });
    // The archangel descends on great slow wingbeats; the laurel crown lands with a bright chord.
    for (let i = 0; i < 4; i++) whoosh(17.0 + i * 0.5, 0.5, 180, 700, 0.06, 1);
    choir([60, 64, 67, 72, 76, 79], 17.2, 0.03, 1.6);
    [88, 91, 96, 100].forEach((n, i) => bell(note(n), 19.1 + i * 0.06, 0.05, 2.2));
    [72, 76, 79, 84].forEach(n => brass(n, 19.1, 0.8, 0.05));
  },
  // Legendary: embers crackle, a roaring fire, a dragon's roar and wingbeats, then a royal
  // fanfare and fireworks for the crown.
  Legendary() {
    noise({ gain: 0.2, attack: 1, hold: 2, release: 0.8, type: 'lowpass', freq: 120 });
    for (let i = 0; i < 30; i++) click(Math.random() * 3.8, 0.04, 2000 + Math.random() * 4000);
    // The knight's armour clanks as he strides up; the beacon roars alight.
    for (let i = 0; i < 6; i++) click(3.6 + i * 0.22, 0.08, 1200 + Math.random() * 600);
    noise({ at: 4.2, gain: 0.15, attack: 0.3, hold: 1, release: 1, type: 'lowpass', freq: 600 });
    // The dragon: wingbeats coming closer, a roar, a stream of fire on the shield.
    for (let i = 0; i < 8; i++) whoosh(5.9 + i * 0.45, 0.4, 200, 700, 0.08 + i * 0.012, 1);
    tone({ at: 8.4, freq: 160, to: 55, type: 'sawtooth', gain: 0.18, attack: 0.15, hold: 0.8, release: 0.8, filter: 900, vibrato: 30, rate: 23 });
    noise({ at: 8.8, gain: 0.3, attack: 0.1, hold: 1.4, release: 0.6, type: 'lowpass', freq: 900 });
    for (let i = 0; i < 24; i++) click(9 + Math.random() * 1.4, 0.06, 2500 + Math.random() * 3000);
    // The sword rings out.
    bell(note(84), 11, 0.08, 2); bell(note(91), 11.02, 0.05, 2);
    for (let i = 0; i < 4; i++) whoosh(11.4 + i * 0.4, 0.4, 700, 200, 0.06, 1);
    fanfare(13.6, 67, 0.13);
    [15, 15.5, 16, 16.6, 17.1, 17.7].forEach(at => pop(at, 0.22));
    // Closing act (19.9 s): the sword rises from the stone, grinding, then rings out with a fanfare.
    noise({ at: 19.9, gain: 0.25, attack: 0.3, hold: 0.6, release: 0.3, type: 'lowpass', freq: 300 });
    bell(note(79), 20.8, 0.1, 3); bell(note(91), 20.82, 0.06, 3);
    fanfare(20.9, 72, 0.12);
    // The bard's lute: a strummed minor chord every 1.3 s while he tells the tale, and his fire crackling.
    for (let k = 0; k < 9; k++) [57, 60, 64, 69].forEach((n, i) => pluck(n + (k % 3 === 2 ? -2 : 0), 0.6 + k * 1.3 + i * 0.05, 0.025, 1.4));
    for (let i = 0; i < 40; i++) click(Math.random() * 12.5, 0.02, 2500 + Math.random() * 2500);
    // The villagers cheer: a roar of voices, whistles and claps as the crown lands.
    noise({ at: 13.7, gain: 0.08, attack: 0.3, hold: 2.5, release: 1.5, type: 'bandpass', freq: 900, q: 0.8 });
    for (let i = 0; i < 3; i++) tone({ at: 14.0 + i * 0.9, freq: 1800, to: 2600, gain: 0.015, attack: 0.02, hold: 0.15, release: 0.1 });
    for (let i = 0; i < 30; i++) click(13.9 + Math.random() * 3.5, 0.03, 1800 + Math.random() * 800);
    // Hoofbeats as the knights ride along the far hill.
    for (let i = 0; i < 36; i++) noise({ at: 14.4 + i * 0.22 + (i % 2) * 0.06, gain: 0.03, attack: 0.002, release: 0.05, type: 'lowpass', freq: 500 });
    // The Round Table's shields light one by one, a chime for each.
    for (let k = 0; k < 12; k++) bell(note(72 + [0, 2, 4, 7, 9, 12][k % 6]), 19.3 + k * 0.16, 0.02, 1.2);
  },
  // Titanic: giant footsteps that get closer, a colossal slam, stone columns grinding up,
  // two lightning strikes, and a final crash under a wall of brass.
  Titanic() {
    [0.6, 2, 3.3, 4.5].forEach((at, i) => boom(at, 0.3 + i * 0.12, 1 + i * 0.2));
    // The tablet grinds up out of the earth.
    noise({ at: 5.9, gain: 0.4, attack: 0.4, hold: 2, release: 0.8, type: 'lowpass', freq: 200 });
    noise({ at: 5.9, gain: 0.08, attack: 0.4, hold: 2, release: 0.8, type: 'bandpass', freq: 800, q: 3 });
    // Each name lights with a blow and a deep bell.
    for (let i = 0; i < 7; i++) { boom(8.6 + i * 0.42, 0.25 + i * 0.03, 0.8); bell(note(43 + [0, 3, 5, 7, 10, 12, 15][i]), 8.62 + i * 0.42, 0.06, 2); }
    // Columns grind up; the ground splits with a roar.
    noise({ at: 11, gain: 0.35, attack: 0.3, hold: 1.8, release: 0.6, type: 'lowpass', freq: 260 });
    boom(11.8, 0.8, 2.4);
    noise({ at: 11.8, gain: 0.3, attack: 0.05, hold: 1.2, release: 1.4, type: 'lowpass', freq: 400, to: 120 });
    // Boulders whistle overhead.
    for (let i = 0; i < 9; i++) whoosh(12.6 + i * 0.38, 1, 120, 500, 0.12, 1);
    boom(16.7, 1, 3);
    [36, 43, 48, 52, 55, 60].forEach(n => brass(n, 16.3, 3, 0.07));
    timpani(16.3, 0.7);
    timpani(16.6, 0.6);
    timpani(16.9, 0.7);
    choir([36, 43, 48, 55], 16.5, 0.04, 3);
    // Closing act (22.3 s): the stone titan rises, the ground rumbling, and opens its eyes.
    noise({ at: 22.3, gain: 0.4, attack: 0.5, hold: 1.2, release: 0.6, type: 'lowpass', freq: 160 });
    [22.4, 23.0, 23.6].forEach((at, i) => boom(at, 0.35 + i * 0.1, 1.2));
    [40, 47, 52].forEach(n => brass(n, 23.8, 1.2, 0.07));
    bell(note(76), 23.8, 0.05, 2);
    // Each giant foot lands with a crushing thud; the far mountains rumble down one after another.
    for (const at of [1.85, 3.45, 5.05]) { boom(at, 0.5, 1.2); noise({ at, gain: 0.08, attack: 0.01, release: 0.8, type: 'lowpass', freq: 300 }); }
    for (let i = 0; i < 6; i++) noise({ at: 13 + i * 0.5, gain: 0.06, attack: 0.1, hold: 0.4, release: 0.8, type: 'lowpass', freq: 180 });
    // The little village rattles with every step (crockery and timbers), and its folk squeak as they run.
    for (const at of [0.6, 2, 3.3, 4.5]) for (let i = 0; i < 6; i++) click(at + 0.05 + i * 0.05, 0.03, 2500 + Math.random() * 2000);
    for (let i = 0; i < 6; i++) tone({ at: 1.0 + i * 0.7, freq: 1400, to: 1900, gain: 0.012, attack: 0.01, hold: 0.06, release: 0.08 });
    // The chisel rings on the stone as each name is cut.
    for (let i = 0; i < 7; i++) tone({ at: 8.5 + i * 0.42, freq: 2400, gain: 0.04, attack: 0.002, release: 0.25, type: 'triangle' });
    // Atlas rises far off with a long, deep groan; the stone hand bursts out, and crushes its boulder.
    tone({ at: 11.2, freq: 55, to: 70, type: 'sawtooth', gain: 0.05, attack: 1, hold: 1.2, release: 1, filter: 300 });
    boom(13.8, 0.45, 1.2);
    whoosh(14.5, 1.3, 150, 600, 0.1, 1);
    boom(15.8, 0.5, 0.8);
    for (let i = 0; i < 16; i++) click(16.1 + Math.random() * 0.6, 0.06, 900 + Math.random() * 1500);
    // The chains strain and creak, then burst with a great iron clang.
    for (let i = 0; i < 6; i++) tone({ at: 16.7 + i * 0.18, freq: 180 + i * 20, to: 140, type: 'sawtooth', gain: 0.03, attack: 0.02, hold: 0.08, release: 0.1, filter: 900 });
    bell(note(50), 17.9, 0.18, 2.2); bell(note(57), 17.92, 0.12, 2);
    for (let i = 0; i < 18; i++) click(18.2 + Math.random() * 2, 0.05, 1500 + Math.random() * 1500);
    // The gods' lightning crashes round the rising titan.
    [23.2, 24.1, 24.9].forEach((at, i) => thunder(at, 0.3 + i * 0.1));
  },
  // Primordial: silence and a single high tone, the big bang, a stormy hum, waves rolling in and
  // volcanoes rumbling, bubbling sea life, thunder on the water, then a primal chorus.
  Primordial() {
    tone({ freq: note(96), to: note(108), gain: 0.02, attack: 2.6, release: 0.4 });
    boom(3, 1, 3.4);
    noise({ at: 3, gain: 0.7, attack: 0.005, release: 2.6, type: 'lowpass', freq: 4000, to: 60 });
    whoosh(3.1, 2, 6000, 300, 0.15, 1);
    pad([45, 52, 57, 64], 5.6, 0.03, 2, 3.5, 2, 1);
    // The sea rolls in, wave after wave; the volcanoes rumble and erupt.
    for (let i = 0; i < 3; i++) noise({ at: 7.2 + i * 0.5, gain: 0.18, attack: 0.5, hold: 0.4, release: 1.6, type: 'lowpass', freq: 700, to: 300 });
    noise({ at: 8, gain: 0.08, attack: 1.5, hold: 9, release: 2, type: 'lowpass', freq: 500 });
    for (let n = 0; n < 7; n++) { boom(8.6 + n * 1.25, 0.35, 1.2); noise({ at: 8.6 + n * 1.25, gain: 0.12, attack: 0.05, hold: 0.3, release: 0.8, type: 'bandpass', freq: 1200, q: 1 }); }
    // Creatures swim: soft bubbling, a slow watery melody.
    for (let i = 0; i < 24; i++) tone({ at: 9.4 + Math.random() * 7, freq: 300 + Math.random() * 300, to: 700 + Math.random() * 500, gain: 0.03, attack: 0.005, release: 0.1 });
    [57, 60, 64, 62, 60, 57, 55, 57].forEach((n, i) => pluck(n + 12, 9.6 + i * 0.7, 0.04, 1.4));
    // Lightning on the sea, and the cells' bright chimes.
    for (const [at, big] of [[11.6, 0], [13, 0], [14.3, 0], [15.6, 1]]) { thunder(at, big ? 0.7 : 0.45); for (let i = 0; i < 5; i++) bell(note(84 + [0, 4, 7, 11, 12][i]), at + 0.2 + i * 0.08, 0.03, 1.2); }
    for (let i = 0; i < 12; i++) bell(note(79 + (i % 6) * 2), 16.8 + i * 0.12, 0.025, 1);
    tone({ at: 18.4, freq: note(72), to: note(84), gain: 0.04, attack: 0.4, release: 0.8 });
    for (let i = 0; i < 14; i++) tone({ at: 18.8 + Math.random() * 3.5, freq: 200 + Math.random() * 400, to: 600 + Math.random() * 600, gain: 0.03, attack: 0.005, release: 0.12 });
    choir([45, 52, 57, 61, 64], 19.2, 0.04, 3);
    [45, 52, 57, 64, 69].forEach(n => brass(n, 19.4, 3, 0.06));
    timpani(19.4, 0.7);
    timpani(19.7, 0.5);
    // Closing act (25 s): the first dawn: a warm rising chord, birdsong-like trills, then life.
    for (const [from, to] of [[48, 60], [55, 67], [64, 76]]) tone({ at: 25, freq: note(from), to: note(to), gain: 0.04, attack: 1, hold: 0.8, release: 0.8, vibrato: 2 });
    for (let i = 0; i < 10; i++) tone({ at: 25.6 + i * 0.15, freq: note(91 + (i % 3) * 2), gain: 0.02, attack: 0.01, release: 0.1, vibrato: 12, rate: 20 });
    choir([60, 64, 67, 72], 26, 0.035, 1.2);
    // Dinosaur footfalls and a long, low bellow; the pterosaurs' thin cries overhead.
    for (let i = 0; i < 14; i++) noise({ at: 24.2 + i * 0.6, gain: 0.05, attack: 0.01, release: 0.3, type: 'lowpass', freq: 160 });
    tone({ at: 25, freq: 70, to: 55, gain: 0.05, attack: 0.4, hold: 1, release: 0.8, type: 'sawtooth', filter: 400, vibrato: 3, rate: 4 });
    for (let i = 0; i < 4; i++) tone({ at: 24.6 + i * 0.7, freq: 1600, to: 1100, gain: 0.015, attack: 0.02, hold: 0.1, release: 0.2, type: 'triangle' });
    // The dust ring swirls in, the young Earth glows with a hot hum, a world strikes it with a
    // deep crash, and the Moon whooshes round it.
    whoosh(4.0, 1.2, 200, 1200, 0.06, 1);
    tone({ at: 4.5, freq: 70, gain: 0.05, attack: 0.5, hold: 0.8, release: 0.8, type: 'sawtooth', filter: 300 });
    boom(5.8, 0.45, 1.4);
    whoosh(5.9, 1.4, 1500, 400, 0.05, 2);
    // The plesiosaur: bubbles and a long, low call through the water.
    tone({ at: 13.6, freq: 180, to: 120, gain: 0.04, attack: 0.3, hold: 0.6, release: 0.6, type: 'triangle', vibrato: 6, rate: 4 });
    for (let i = 0; i < 14; i++) tone({ at: 12.4 + i * 0.35, freq: 500 + Math.random() * 400, to: 900, gain: 0.012, attack: 0.005, release: 0.05 });
    // The first fish flops onto the shore, wet squelch by wet squelch.
    for (let i = 0; i < 8; i++) noise({ at: 16.4 + i * 0.3, gain: 0.04, attack: 0.005, release: 0.1, type: 'bandpass', freq: 400, q: 3 });
    // Meteors whistle down and splash.
    for (let i = 0; i < 9; i++) { whoosh(19.2 + i * 0.52, 0.9, 3000, 400, 0.04, 2); noise({ at: 20.1 + i * 0.52, gain: 0.06, attack: 0.005, release: 0.4, type: 'lowpass', freq: 800 }); }
    // The tyrannosaur roars twice; the stegosaurus plods; dragonflies buzz past.
    for (const at of [25.8, 27.6]) {
      tone({ at, freq: 140, to: 60, type: 'sawtooth', gain: 0.14, attack: 0.1, hold: 0.9, release: 0.7, filter: 800, vibrato: 25, rate: 18 });
      noise({ at, gain: 0.12, attack: 0.1, hold: 0.8, release: 0.6, type: 'bandpass', freq: 500, q: 1 });
    }
    for (let i = 0; i < 10; i++) noise({ at: 24.7 + i * 0.7, gain: 0.06, attack: 0.005, release: 0.3, type: 'lowpass', freq: 160 });
    for (let i = 0; i < 6; i++) tone({ at: 25.0 + i * 0.4, freq: 220, gain: 0.012, attack: 0.1, hold: 0.6, release: 0.3, type: 'sawtooth', filter: 1200, vibrato: 30, rate: 40 });
    // The eggs crack and the babies peep; the first flower opens with a soft chime.
    for (let i = 0; i < 5; i++) { click(26.2 + i * 0.38, 0.05, 2200); tone({ at: 26.5 + i * 0.38, freq: 1600, to: 2200, gain: 0.015, attack: 0.01, release: 0.12 }); }
    [79, 84, 88, 91].forEach((n, i) => bell(note(n), 28.4 + i * 0.1, 0.02, 1.6));
  },
  // Immortal: crackling embers and a low hum, a ticking clock and a music box through four
  // seasons, glass shattering into a roar of fire, a heartbeat that grows stronger, the rebirth (a huge swell, a phoenix cry, choir and
  // brass), the giant phoenix's wingbeats and scream, wingbeats as it circles, a cry as it lands,
  // and a triumphant finale.
  Immortal() {
    tone({ at: 0, freq: 55, gain: 0.06, attack: 1.5, hold: 3, release: 1 });
    for (let i = 0; i < 40; i++) click(0.2 + Math.random() * 4.6, 0.05, 2000 + Math.random() * 3000);
    // Time: a clock's tick under everything, and a music-box tune that changes with each season.
    for (let i = 0; i < 32; i++) click(4.8 + i * 0.25, 0.05, i % 2 ? 1800 : 2400);
    [[72, 76, 79, 84], [74, 77, 81, 86], [69, 72, 76, 81], [64, 67, 71, 76]].forEach((chord, s) => {
      chord.forEach((n, i) => pluck(n, 4.8 + s * 2 + i * 0.22, 0.05, 1.2));
      pad(chord.map(n => n - 24), 4.8 + s * 2, 0.018, 0.5, 1.2, 0.6, 1);
    });
    noise({ at: 10.8, gain: 0.06, attack: 0.6, hold: 1.4, release: 0.8, type: 'highpass', freq: 3000 });   // winter wind
    // The glass shatters, and the years catch fire.
    for (let i = 0; i < 8; i++) click(12.4 + i * 0.07, 0.04, 4000);
    for (let i = 0; i < 14; i++) bell(note(96 + Math.floor(Math.random() * 10)), 13 + Math.random() * 0.4, 0.04, 0.6);
    noise({ at: 13, gain: 0.3, attack: 0.002, release: 0.5, type: 'highpass', freq: 3000 });
    boom(13.5, 0.5, 1.6);
    noise({ at: 13.5, gain: 0.3, attack: 0.05, hold: 1.8, release: 1.2, type: 'lowpass', freq: 1400, to: 400 });
    for (let i = 0; i < 30; i++) click(13.6 + Math.random() * 2.6, 0.06, 1500 + Math.random() * 3000);
    for (const [k, at] of [[0, 13.4], [1, 14.3], [2, 15], [3, 15.55]]) {
      tone({ at, freq: 55, to: 40, gain: 0.25 + k * 0.08, attack: 0.005, release: 0.25 });
      tone({ at: at + 0.18, freq: 50, to: 38, gain: 0.18 + k * 0.06, attack: 0.005, release: 0.25 });
    }
    noise({ at: 14, gain: 0.15, attack: 2, release: 0.3, type: 'bandpass', freq: 300, to: 4000, q: 1.2 });
    boom(16.2, 0.8, 2.5);
    noise({ at: 16.2, gain: 0.45, attack: 0.005, release: 2.5, type: 'lowpass', freq: 6000, to: 100 });
    tone({ at: 16.6, freq: note(88), to: note(95), type: 'sawtooth', gain: 0.05, attack: 0.08, hold: 0.4, release: 0.9, filter: 3000, vibrato: 18, rate: 9 });
    tone({ at: 18.8, freq: note(91), to: note(84), type: 'sawtooth', gain: 0.04, attack: 0.08, hold: 0.3, release: 1, filter: 3000, vibrato: 18, rate: 9 });
    choir([45, 52, 57, 61, 64, 69, 73], 16.6, 0.05, 4.5);
    [57, 61, 64, 69].forEach(n => brass(n, 17.2, 3.5, 0.06));
    noise({ at: 16.4, gain: 0.12, attack: 0.5, hold: 4, release: 2, type: 'lowpass', freq: 1200 });
    // The giant's two slow wingbeats and its scream.
    [16.5, 17.6].forEach(t => { whoosh(t, 0.9, 120, 600, 0.16, 1); noise({ at: t, gain: 0.12, attack: 0.3, release: 0.6, type: 'lowpass', freq: 400 }); });
    [note(84), note(85.2), note(91)].forEach((f, i) => tone({ at: 16.9, freq: f, to: f * 1.35, type: i ? 'square' : 'sawtooth', gain: 0.05, attack: 0.05, hold: 0.7, release: 1.1, filter: 4200, vibrato: 30, rate: 11 }));
    noise({ at: 16.9, gain: 0.16, attack: 0.04, hold: 0.5, release: 0.9, type: 'bandpass', freq: 2600, q: 2 });
    for (let i = 0; i < 10; i++) whoosh(19.2 + i * 0.32, 0.3, 300, 1100, 0.07, 1);   // its wingbeats as it circles
    tone({ at: 22.8, freq: note(91), to: note(98), type: 'sawtooth', gain: 0.05, attack: 0.06, hold: 0.5, release: 1.2, filter: 3200, vibrato: 20, rate: 9 });
    noise({ at: 22.8, gain: 0.14, attack: 0.01, release: 0.6, type: 'lowpass', freq: 2500, to: 300 });
    fanfare(23, 57, 0.12);
    choir([45, 57, 61, 64, 69, 73, 76], 24.1, 0.05, 3.2);
    for (let i = 0; i < 6; i++) pop(23.6 + i * 0.6, 0.2);
    // Closing act (28.1 s): the egg glows and taps, cracks, then hatches in a burst of fire and bells.
    pad([57, 64, 69], 28.1, 0.03, 0.6, 1.2, 0.3, 4);
    [29.0, 29.2, 29.35, 29.5].forEach(at => click(at, 0.12, 2200));
    boom(29.6, 0.6, 1.6);
    noise({ at: 29.6, gain: 0.25, attack: 0.05, hold: 0.6, release: 0.8, type: 'bandpass', freq: 900, q: 1 });
    [81, 85, 88, 93].forEach((n, i) => bell(note(n), 29.65 + i * 0.08, 0.06, 2));
    choir([57, 64, 69, 73, 76], 29.7, 0.04, 1.2);
    // The temple braziers whoosh alight one by one.
    for (const at of [0.6, 1.1, 1.7, 2.2]) { whoosh(at, 0.5, 300, 1500, 0.07, 1); noise({ at: at + 0.3, gain: 0.03, attack: 0.2, hold: 1.5, release: 1, type: 'lowpass', freq: 500 }); }
    // The Moon's phases: a soft glassy note for each month.
    for (let k = 0; k < 9; k++) bell(note(81 + [0, 2, 4, 7, 9, 7, 4, 2, 0][k]), 4.9 + k * 0.85, 0.012, 1.4);
    // The old king's statue cracks and crumbles, piece by piece.
    for (let i = 0; i < 5; i++) { noise({ at: 9.6 + i * 1.3, gain: 0.08, attack: 0.005, release: 0.4, type: 'lowpass', freq: 700 }); for (let k = 0; k < 5; k++) click(9.7 + i * 1.3 + k * 0.08, 0.03, 1200); }
    // The star trails wheel with a high, slow shimmer.
    pad([84, 88, 91], 12.8, 0.006, 1, 1.5, 1, 4);
    // Flowers of fire pop open along the ground.
    for (let i = 0; i < 12; i++) { pop(17.6 + i * 0.26, 0.05); pluck(72 + [0, 4, 7, 12][i % 4], 17.7 + i * 0.26, 0.02, 0.8); }
    // The ouroboros curls round with a long fiery hiss.
    noise({ at: 22.8, gain: 0.06, attack: 0.4, hold: 1.4, release: 1, type: 'highpass', freq: 3000 });
    tone({ at: 22.8, freq: 90, to: 140, type: 'sawtooth', gain: 0.04, attack: 0.5, hold: 1, release: 1, filter: 500 });
    // The chick cheeps, and cheeps again.
    for (const at of [30.6, 31.1, 31.3]) tone({ at, freq: 2200, to: 3000, gain: 0.03, attack: 0.005, hold: 0.04, release: 0.06 });
  },
  // Transcendent: a pure high tone in the stillness, a deep swell and harp runs as the world tree
  // grows, a glass chime for every light that opens on it, a hovering chord as it sways, rising
  // notes as the lights stream into the card, then a blinding white chord and the title.
  Transcendent() {
    tone({ at: 0.2, freq: note(93), gain: 0.025, attack: 1.5, hold: 2.5, release: 1.5, vibrato: 2 });
    pad([45, 52, 57], 0.4, 0.02, 2, 3, 2, 1);
    // The tree grows: a deep rising swell and a creak of wood, harp runs as the boughs spread.
    tone({ at: 4.6, freq: 55, to: 110, gain: 0.08, attack: 1.2, hold: 1, release: 1.2 });
    noise({ at: 4.6, gain: 0.1, attack: 0.6, hold: 1.4, release: 0.8, type: 'bandpass', freq: 300, to: 900, q: 2 });
    for (let i = 0; i < 24; i++) pluck([57, 60, 64, 69, 72, 76, 81, 84][i % 8], 4.8 + i * 0.1, 0.035, 1.4);
    // A light opens at every tip: a rising glass chime for each.
    const below = BAD_TIERS.length + TIERS.indexOf('Transcendent');
    for (let i = 0; i < 36; i++) { const step = Math.floor(i * 15 / 36); bell(note(69 + 12 * Math.floor(step / 5) + [0, 2, 4, 7, 9][step % 5]), 7 + i * 0.12, 0.022, 1.6); }
    // A slowly beating chord: two tones a little apart in pitch, as the lantern tree sways.
    for (const [n, d] of [[57, 0], [57, 0.6], [64, 0], [64, 0.9], [69, 0], [71, 0.4]]) {
      tone({ at: 9, freq: note(n) + d, gain: 0.018, attack: 1.5, hold: 9, release: 2, vibrato: 1.5 });
    }
    noise({ at: 9, gain: 0.04, attack: 2, hold: 5, release: 2, type: 'bandpass', freq: 1200, q: 0.8 });   // a breeze in the leaves
    // The lights stream into the card, one note each, climbing.
    for (let i = 0; i < 36; i++) { const step = Math.floor(i * 20 / 36); pluck(57 + 12 * Math.floor(step / 5) + [0, 2, 4, 7, 9][step % 5], 15.2 + i * 4.2 / 36 + 1.45, 0.04, 0.8); }
    // The tree blossoms.
    choir([57, 64, 69, 76], 21.4, 0.03, 2.6);
    for (let i = 0; i < 10; i++) bell(note([93, 96, 100, 105][i % 4]), 21.5 + i * 0.2, 0.02, 1.6);
    noise({ at: 24, gain: 0.12, attack: 2.8, release: 0.2, type: 'bandpass', freq: 400, to: 6000, q: 1 });
    boom(27, 0.6, 3);
    noise({ at: 27, gain: 0.35, attack: 0.005, release: 3, type: 'highpass', freq: 3000 });
    choir([45, 57, 64, 69, 71, 76, 81, 88], 27.2, 0.05, 5);
    pad([33, 45, 52, 57, 64, 71], 27.2, 0.03, 1, 5, 2.5, 1);
    for (let i = 0; i < 12; i++) bell(note(pick([93, 96, 100, 105])), 27.8 + i * 0.4, 0.025, 2);
    // Closing act (33.7 s): the stone portal grinds up, then swirls open with a shimmering choir.
    noise({ at: 33.7, gain: 0.25, attack: 0.3, hold: 0.5, release: 0.3, type: 'lowpass', freq: 250 });
    tone({ at: 34.6, freq: note(60), to: note(84), gain: 0.03, attack: 0.8, hold: 0.4, release: 0.6, vibrato: 6 });
    choir([60, 67, 72, 76, 79, 84], 34.8, 0.04, 1.6);
    for (let i = 0; i < 10; i++) bell(note(88 + [0, 4, 7][i % 3]), 34.8 + i * 0.12, 0.03, 1.6);
    // The mandala unfolds with a slow, shimmering chord of bowls.
    [48, 55, 62, 67, 74].forEach((n, i) => bell(note(n + 12), 27 + i * 0.4, 0.03, 5));
    // The cairn's stones click into place one by one; paper cranes rustle past.
    for (let i = 0; i < 6; i++) click(0.6 + i * 0.5, 0.06, 900);
    for (let i = 0; i < 12; i++) whoosh(0.9 + i * 0.16, 0.2, 2000, 3000, 0.012, 1);
    // The light whale sings: long, sliding, far-off calls.
    for (let k = 0; k < 3; k++) tone({ at: 4.5 + k * 3.2, freq: 300, to: 520 - k * 60, type: 'sine', gain: 0.03, attack: 0.6, hold: 0.8, release: 1, vibrato: 4, rate: 3 });
    // Bubble worlds pop softly; prayer flags flap; the moths' wings whisper.
    for (let i = 0; i < 6; i++) tone({ at: 6.2 + i * 1.5, freq: 1400, to: 2400, gain: 0.015, attack: 0.005, release: 0.08 });
    noise({ at: 6.6, gain: 0.012, attack: 1, hold: 12, release: 2, type: 'bandpass', freq: 1800, q: 1 });
    // The pagoda's bells and the wind chimes, ringing when the lights let go.
    for (let k = 0; k < 6; k++) bell(note(88 + [0, 3, 5, 7, 10, 12][k]), 10.6 + k * 0.5, 0.012, 1.5);
    for (let k = 0; k < 16; k++) bell(note(91 + [0, 2, 4, 7, 9][k % 5]), 15.3 + k * 0.17, 0.014, 1.6);
    // The koi's water shimmer, and the light dragon's long breath as it winds up the trunk.
    pad([79, 83, 86], 9.4, 0.01, 0.8, 3, 1.5, 5);
    whoosh(15.4, 5.2, 200, 1600, 0.05, 1);
    // The lotus opens with a rising harp; the hummingbird hums; the swans call.
    for (let k = 0; k < 10; k++) pluck(67 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 24][k], 21.8 + k * 0.18, 0.03, 1.4);
    tone({ at: 22.4, freq: 180, type: 'sawtooth', gain: 0.01, attack: 0.1, hold: 4, release: 0.3, filter: 800, vibrato: 20, rate: 50 });
    for (const at of [22.6, 23.4]) tone({ at, freq: 600, to: 520, type: 'triangle', gain: 0.03, attack: 0.03, hold: 0.25, release: 0.3 });
    // The temple bell booms three times.
    for (const at of [26.8, 28.2, 29.6]) { boom(at, 0.2, 2.4); bell(note(45), at, 0.08, 5); bell(note(57), at, 0.04, 4); }
    // Sky lanterns rise with a warm choir; the third eye opens with a shimmer.
    choir([62, 66, 69, 74], 27.4, 0.02, 4);
    for (let k = 0; k < 8; k++) bell(note(96 - k), 30.0 + k * 0.06, 0.01, 1.2);
    // The stair of light: a rising scale for each step; the spirit deer's hooves and bells.
    for (let k = 0; k < 14; k++) bell(note(72 + [0, 2, 4, 5, 7, 9, 11][k % 7] + Math.floor(k / 7) * 12), 33.8 + k * 0.12, 0.016, 1.2);
    for (let k = 0; k < 6; k++) click(34.3 + k * 0.3, 0.04, 700);
    [84, 88, 91].forEach((n, k) => bell(note(n), 36.0 + k * 0.15, 0.02, 2));
  },
  // Zenith: a night wind at the foot of the mountain, then a steady climbing drum. Crickets and an
  // owl in the forest, rain, wind and thunder in the storm, a howling gale and icy bells on the
  // ice, an airy hush in the clouds, a rising rush as the card breaks through. Then dawn (a warm
  // choir and brass as the sun rises), a breeze, a windmill's creak and a music box for the sky
  // islands, the lighthouse lamp (a boom, bells, a chime for every lantern, a fanfare) and
  // a pop for every firework. Every tier marker rings a note as the card passes it, climbing the
  // scale. Times follow zenithPlan().
  Zenith() {
    const plan = zenithPlan(), z = plan.zones.map(t => t / 1000), sec = t => t / 1000, [c0, c1] = plan.climb.map(sec);
    noise({ at: 0, gain: 0.08, attack: 1.2, hold: 1.2, release: 1.2, type: 'bandpass', freq: 400, to: 700, q: 1 });
    pad([38, 45, 50, 57], 0.3, 0.02, 1.6, 1.2, 1, 1);
    soundLater(150, () => {   // the climb, set up a moment later
    for (let t = c0 + 0.3; t < c1; t += 0.6) timpani(t, 0.18 + 0.25 * (t - c0) / (c1 - c0));   // the climb, step by step
    for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) tone({ at: c0 + 0.6 + i * 0.8 + k * 0.05, freq: 4600, gain: 0.02, attack: 0.004, release: 0.03 });
    [[c0 + 2, 71], [c0 + 2.4, 67]].forEach(([at, n]) => tone({ at, freq: note(n), gain: 0.04, attack: 0.05, hold: 0.2, release: 0.4 }));   // an owl
    noise({ at: z[0], gain: 0.12, attack: 0.5, hold: z[1] - z[0] - 0.8, release: 0.6, type: 'highpass', freq: 2400 });   // rain
    whoosh(z[0], z[1] - z[0], 300, 900, 0.07, 1);
    plan.lightning.forEach(tm => thunder(sec(tm) + 0.05, 0.3));
    noise({ at: z[1], gain: 0.1, attack: 0.6, hold: z[2] - z[1] - 0.8, release: 0.6, type: 'bandpass', freq: 600, to: 1600, q: 4 });   // the gale
    for (let i = 0; i < 7; i++) bell(note(pick([96, 98, 100, 103])), z[1] + 0.3 + i * (z[2] - z[1] - 0.8) / 7, 0.025, 1.6);
    noise({ at: z[2], gain: 0.06, attack: 0.8, hold: z[3] - z[2] - 0.8, release: 0.4, type: 'lowpass', freq: 900 });   // inside the cloud
    pad([50, 57, 62, 69], z[2], 0.02, 1.2, z[3] - z[2] - 1.2, 0.5, 1);
    whoosh(z[3] - 1.1, 1.3, 200, 7000, 0.15, 1);   // breaking through
    // A note for each tier marker, climbing four octaves of a five-note scale.
    plan.markAt.forEach((tm, i) => { const step = Math.floor(i * 20 / plan.markAt.length);
      pluck(43 + 12 * Math.floor(step / 5) + [0, 2, 4, 7, 9][step % 5], sec(tm), 0.035, 0.9); });
    });
    soundLater(400, () => {   // the summit, set up a moment later
    choir([50, 57, 62, 66, 69, 74], z[3] + 0.3, 0.04, 5);   // dawn
    [50, 57, 62, 66].forEach(n => brass(n, 22.6, 2.2, 0.05));   // the sun rises
    // The sky islands: a breezy shimmer, the windmill's creak, a music box for the little towns.
    noise({ at: 23.6, gain: 0.05, attack: 1.5, hold: 4, release: 2, type: 'bandpass', freq: 900, q: 0.7 });
    for (let i = 0; i < 6; i++) click(24.6 + i * 0.5, 0.04, 700);
    [74, 78, 81, 86, 81, 78, 74, 69].forEach((n, i) => pluck(n, 24.2 + i * 0.32, 0.04, 1));
    for (let i = 0; i < 6; i++) whoosh(24.6 + i * 0.7, 0.6, 200, 600, 0.04, 1);   // balloon burners
    // The lighthouse lamp lights, and the lanterns float up.
    boom(27.3, 0.6, 2);
    [86, 90, 93, 98, 102, 105].forEach((n, i) => bell(note(n), 27.35 + i * 0.07, 0.05, 3));
    for (let i = 0; i < 24; i++) bell(note(74 + Math.round(i * 1.25)), 27.4 + i * 0.14, 0.018, 1.4);
    choir([38, 50, 57, 62, 66, 69, 74, 78, 81], 27.5, 0.055, 6);
    [50, 57, 62, 66, 69].forEach(n => brass(n, 28.1, 5, 0.06));
    fanfare(28.3, 74, 0.13);
    timpani(27.4, 0.8);
    timpani(27.7, 0.6);
    for (let i = 0; i < 49; i++) pop(29 + i * 0.175, 0.07 + i * 0.002);   // a firework for every tier
    pad([50, 57, 62, 66, 73], 37.5, 0.025, 1, 1.8, 2.2, 2);
    });
    // Closing act (42.3 s): beyond the summit: a rainbow chord, wings flapping, a last joyful fanfare.
    [48, 52, 55, 60, 64, 67, 72].forEach((n, i) => bell(note(n + 24), 42.3 + i * 0.1, 0.04, 2));
    for (let i = 0; i < 10; i++) whoosh(42.8 + i * 0.16, 0.2, 500, 1500, 0.04, 1);
    fanfare(43.3, 72, 0.11);
    choir([48, 60, 64, 67, 72, 76], 44.4, 0.04, 1.6);
    // The eagles' far, high cries over the summit.
    for (let i = 0; i < 5; i++) tone({ at: 23.5 + i * 3, freq: 2200, to: 1500, gain: 0.012, attack: 0.05, hold: 0.2, release: 0.4, vibrato: 30, rate: 12 });
    // Base camp: the campfire crackles and the kettle whistles; the wolf howls at the Moon.
    for (let k = 0; k < 14; k++) click(0.3 + k * 0.17, 0.03, 1500 + Math.random() * 1500);
    tone({ at: 1.4, freq: 1800, to: 2100, gain: 0.012, attack: 0.3, hold: 0.6, release: 0.3 });
    tone({ at: 0.9, freq: 380, to: 620, type: 'triangle', gain: 0.04, attack: 0.4, hold: 0.9, release: 0.9, vibrato: 6, rate: 5 });
    // The forest: the bear's friendly grunt, the marmot's whistles, the owl's hoot.
    tone({ at: 3.8, freq: 140, to: 110, type: 'sawtooth', gain: 0.03, attack: 0.05, hold: 0.2, release: 0.2, filter: 500 });
    for (let k = 0; k < 3; k++) tone({ at: 5.2 + k * 0.5, freq: 2600, to: 2300, gain: 0.02, attack: 0.01, hold: 0.12, release: 0.05 });
    for (const at of [6.6, 7.0]) tone({ at, freq: 400, to: 360, type: 'triangle', gain: 0.03, attack: 0.05, hold: 0.2, release: 0.2 });
    // The storm: the hut's door creaks and the rope team's ice axes chink.
    for (let k = 0; k < 8; k++) click(9.2 + k * 0.55, 0.04, 3500);
    // The ice: the goat's hooves clatter, the snowman's twig creaks, the yeti gives a happy roar.
    for (let k = 0; k < 9; k++) click(13.6 + k * 0.33, 0.05, 1200);
    tone({ at: 16.2, freq: 220, to: 160, type: 'sawtooth', gain: 0.05, attack: 0.1, hold: 0.5, release: 0.4, filter: 700, vibrato: 10, rate: 12 });
    // The clouds: the paraglider's canopy flutters past.
    noise({ at: 19.5, gain: 0.03, attack: 0.5, hold: 1.5, release: 0.8, type: 'bandpass', freq: 900, q: 2 });
    // The summit flag snaps open; the cloud sheep baa; the cable car hums up its wire with a bell.
    noise({ at: 24.1, gain: 0.05, attack: 0.01, release: 0.2, type: 'bandpass', freq: 700, q: 2 });
    for (const at of [25.0, 26.4]) tone({ at, freq: 500, to: 470, type: 'sawtooth', gain: 0.02, attack: 0.05, hold: 0.35, release: 0.2, filter: 1200, vibrato: 18, rate: 9 });
    tone({ at: 25.2, freq: 90, type: 'sawtooth', gain: 0.015, attack: 0.5, hold: 3.6, release: 0.5, filter: 300 });
    [0, 0.4].forEach(d => bell(note(84), 29.2 + d, 0.03, 1.4));
    // The brass band strikes up: an oompah march under the fireworks.
    for (let k = 0; k < 16; k++) { brass(k % 2 ? 55 : 48, 28.6 + k * 0.45, 0.15, 0.03); if (k % 2) brass(64 + [0, 2, 4, 5, 7, 5, 4, 2][(k >> 1) % 8], 28.6 + k * 0.45, 0.3, 0.02); }
    for (let k = 0; k < 8; k++) timpani(28.6 + k * 0.9, 0.08);
    // The airship's propeller thrums; paper planes swish; a teacup clinks at the picnic.
    tone({ at: 33.4, freq: 60, type: 'square', gain: 0.012, attack: 1, hold: 6, release: 2, filter: 200, vibrato: 4, rate: 15 });
    for (let k = 0; k < 6; k++) whoosh(36.2 + k * 0.7, 0.5, 1500, 2500, 0.015, 1);
    for (const at of [38.8, 39.1]) bell(note(96), at, 0.02, 0.6);
  },
  // Infinite: a hush and the stars appearing (high bells), a rising rush as the view pulls back,
  // a deep slow drone for the galaxy, a harp note for every page of the book of everything, one rising note for each of
  // the 49 tiers falling in, then the biggest moment of all: the flash, the whole choir, brass,
  // fireworks, and a long fading chord.
  Infinite() {
    for (let i = 0; i < 16; i++) bell(note(pick([88, 91, 93, 96, 98, 100])), 0.5 + i * 0.2, 0.025, 2.2);
    pad([48, 55, 60, 67], 0.3, 0.02, 2.5, 1, 1.5, 1);
    whoosh(3.5, 7, 300, 6000, 0.12, 1);
    noise({ at: 3.5, gain: 0.12, attack: 6, hold: 0.5, release: 1, type: 'bandpass', freq: 300, to: 3000, q: 1.5 });
    // Each scene shrinking to a point of light: a falling shimmer and a soft chime.
    [6.85, 10.55, 17.6].forEach(t => { whoosh(t - 0.6, 0.8, 4000, 600, 0.05, 2); bell(note(96), t, 0.04, 2.4); bell(note(103), t + 0.08, 0.025, 2.4); });
    [88, 93, 100].forEach((n, i) => bell(note(n), 14.4 + i * 0.16, 0.035, 2.2));   // "you are here"
    tone({ at: 11, freq: 41, to: 55, gain: 0.18, attack: 2, hold: 4, release: 2 });
    pad([36, 43, 48, 55, 62], 11, 0.03, 2, 4, 2, 1);
    for (let i = 0; i < 30; i++) bell(note(pick([84, 86, 88, 91, 93, 95])), 16.8 + i * 0.09, 0.02, 1.4);
    // The book of everything: a deep shimmer as it opens, a papery flick and a harp note for
    // each page that turns, a chime for the last page, and a rush as it bursts.
    pad([43, 50, 55, 62], 19.4, 0.025, 1.2, 4.5, 1.2, 1);
    for (const [n, at] of [[84, 19.5], [91, 19.62], [96, 19.74]]) bell(note(n), at, 0.035, 2.2);
    const pages = Math.ceil((BAD_TIERS.length + TIERS.indexOf('Infinite')) / 4);
    for (let i = 0; i < pages; i++) {
      const at = 20.4 + i * 4.6 / pages;
      noise({ at, gain: 0.05, attack: 0.01, release: 0.12, type: 'bandpass', freq: 3000, q: 0.8 });
      pluck(60 + [0, 2, 4, 7, 9][i % 5] + 12 * Math.floor(i / 5), at + 0.05, 0.035, 0.9);
    }
    bell(note(96), 25, 0.06, 2.6); bell(note(103), 25.05, 0.04, 2.6);
    whoosh(25.6, 0.8, 400, 5000, 0.1, 1);
    // One rising note per tier as its band of the ribbon appears (every tier below Infinite).
    const below = BAD_TIERS.length + TIERS.indexOf('Infinite');
    for (let i = 0; i < below; i++) {
      const step = Math.floor(i * 20 / below);   // four octaves of a five-note scale
      pluck(55 + 12 * Math.floor(step / 5) + [0, 2, 4, 7, 9][step % 5], 26.5 + i * 0.04, 0.04, 0.8);
    }
    boom(26.4, 1, 3.5);
    noise({ at: 26.4, gain: 0.5, attack: 0.005, release: 3, type: 'lowpass', freq: 6000, to: 80 });
    choir([36, 48, 55, 60, 64, 67, 72, 76, 79, 84], 26.6, 0.055, 5);
    [48, 55, 60, 64, 67, 72].forEach(n => brass(n, 27.4, 5, 0.06));
    timpani(26.5, 0.8);
    timpani(26.8, 0.6);
    timpani(27.1, 0.8);
    fanfare(27.8, 76, 0.13);
    for (let i = 0; i < 26; i++) pop(28.4 + i * 0.13, 0.08);   // stars bursting off the ribbon
    // Home: a rising rush, then the landing.
    whoosh(32, 1.6, 150, 9000, 0.16, 1);
    noise({ at: 32, gain: 0.14, attack: 1.5, release: 0.15, type: 'bandpass', freq: 200, to: 6000, q: 1.2 });
    boom(33.6, 0.6, 2);
    [84, 88, 91, 96, 100].forEach((n, i) => bell(note(n), 33.62 + i * 0.06, 0.05, 2.6));
    choir([48, 55, 60, 64, 67, 72], 33.65, 0.04, 2.4);
    [96, 100, 103, 108].forEach((n, i) => bell(note(n), 28 + i * 0.35, 0.05, 3));
    pad([48, 55, 60, 64, 71], 33.5, 0.025, 1, 1.5, 2.2, 2);
    // Closing act (37.7 s): a galaxy blooms: a vast slow pad and endless twinkles.
    pad([41, 48, 53, 57, 60, 65], 37.7, 0.025, 1, 1.5, 1, 2);
    for (let i = 0; i < 24; i++) bell(note(84 + [0, 2, 4, 7, 9][i % 5] + (i % 2) * 12), 37.8 + i * 0.13, 0.025, 1.4);
    choir([53, 60, 65, 69, 72], 38.6, 0.035, 1.6);
    // The space dog's muffled happy yips inside its helmet.
    for (const at of [1.0, 1.3, 2.2]) tone({ at, freq: 900, to: 1200, type: 'triangle', gain: 0.02, attack: 0.01, hold: 0.05, release: 0.1, filter: 1500 });
    // The satellite's beep-beep, and the astronaut's radio crackle.
    for (let k = 0; k < 10; k++) tone({ at: 3.7 + k * 0.3, freq: 1000, gain: 0.012, attack: 0.005, hold: 0.1, release: 0.02, type: 'square', filter: 2500 });
    noise({ at: 4.2, gain: 0.02, attack: 0.05, hold: 0.4, release: 0.2, type: 'bandpass', freq: 2500, q: 2 });
    // The probe: a lonely, slow two-note signal.
    for (let k = 0; k < 4; k++) bell(note(k % 2 ? 76 : 81), 7.6 + k * 0.8, 0.012, 1.6);
    // The Pillars of Creation hum; the pulsar ticks; the living world chimes; the black hole groans.
    pad([48, 55, 62], 11.2, 0.015, 1.5, 3, 1.5, 3);
    for (let k = 0; k < 12; k++) click(13.7 + k * 0.24, 0.04, 2400);
    [72, 76, 79, 83].forEach((n, k) => bell(note(n), 15.1 + k * 0.15, 0.015, 1.4));
    tone({ at: 17.0, freq: 60, to: 30, type: 'sawtooth', gain: 0.06, attack: 0.4, hold: 1, release: 0.8, filter: 200 });
    whoosh(17.2, 1.6, 2000, 100, 0.05, 1);
    // The space telescope's mirrors shimmer as they catch the light.
    for (let k = 0; k < 9; k++) bell(note(91 + (k % 3) * 2), 19.8 + k * 0.4, 0.008, 1);
    // Two supernovae: a deep boom and a bright crackle each.
    for (const at of [29.0, 30.2]) { boom(at, 0.3, 1.8); noise({ at: at + 0.1, gain: 0.05, attack: 0.01, release: 1.2, type: 'highpass', freq: 3000 }); }
    // The rocket roars past; the saucer warbles in and its pilot chirps hello; Orion's stars chime.
    noise({ at: 32.0, gain: 0.08, attack: 0.3, hold: 0.8, release: 0.6, type: 'lowpass', freq: 600 });
    tone({ at: 34.8, freq: 700, type: 'sine', gain: 0.03, attack: 0.2, hold: 3, release: 0.4, vibrato: 60, rate: 7 });
    for (const at of [36.1, 36.25]) tone({ at, freq: 1500, to: 2100, gain: 0.025, attack: 0.01, hold: 0.06, release: 0.06 });
    for (let k = 0; k < 7; k++) bell(note(84 + [0, 3, 7, 10, 12, 15, 19][k]), 34.6 + k * 0.22, 0.012, 1.6);
    // The stargazer's dog snores softly.
    for (let k = 0; k < 3; k++) noise({ at: 38.0 + k * 1.6, gain: 0.015, attack: 0.5, hold: 0.2, release: 0.6, type: 'lowpass', freq: 300 });
  },
  // Mythic: the storm (thunder with every strike, driving rain), heaven opens (choir and bells),
  // a rising note for every tier spiralling in, ascension on the horns, fireworks, the grand
  // finale, and a last golden bell.
  Mythic() {
    noise({ gain: 0.15, attack: 0.4, hold: 4.6, release: 0.8, type: 'highpass', freq: 1500 });
    MYTHIC_STRIKES.forEach((ms, i) => thunder(ms / 1000, i === MYTHIC_STRIKES.length - 1 ? 0.9 : 0.6));
    choir([36, 48, 55, 60, 64, 67, 72, 76, 79], 5.5, 0.05, 3.5);
    [84, 88, 91, 96, 100].forEach((n, i) => bell(note(n), 5.7 + i * 0.22, 0.07, 2.8));
    timpani(5.5, 0.7);
    timpani(5.75, 0.5);
    // One rising note per tier, worst first, as each light reaches the card.
    const below = BAD_TIERS.length + TIERS.indexOf('Mythic');   // they all arrive within 4.8 s
    for (let i = 0; i < below; i++) {
      const step = Math.floor(i * 15 / below);   // climbs three octaves of a five-note scale
      pluck(60 + 12 * Math.floor(step / 5) + [0, 2, 4, 7, 9][step % 5], 10.5 + i * 4.8 / below + 1.45, 0.05, 0.9);
    }
    pad([48, 55, 60, 64], 10.5, 0.03, 2, 4, 1.5, 1);
    boom(16.8, 0.7, 2);
    [60, 64, 67, 72, 76].forEach(n => brass(n, 16.8, 3.5, 0.06));
    choir([48, 60, 67, 72, 76, 79, 84], 17.2, 0.04, 3.4);
    for (let i = 0; i < 9; i++) pop(17.1 + i * 0.52, 0.2);
    fanfare(21.5, 72, 0.14);
    choir([48, 55, 60, 64, 67, 72, 76, 79, 84], 21.6, 0.05, 4);
    boom(21.5, 0.9, 2.5);
    for (let i = 0; i < 12; i++) pop(21.8 + i * 0.42, 0.22);
    [84, 88, 91, 96].forEach((n, i) => bell(note(n), 27.2 + i * 0.4, 0.05, 2.6));
    pad([60, 67, 72, 76], 27, 0.025, 1, 1, 1.8, 2);
    // Closing act (30 s): a great hand reaches down: a swelling organ chord, then the touch, a bright spark.
    pad([36, 43, 48, 55, 60], 30, 0.03, 0.8, 1, 0.5, 1);
    whoosh(30.2, 0.9, 200, 2000, 0.08, 1);
    bell(note(96), 31.5, 0.08, 2.5); bell(note(103), 31.52, 0.05, 2.5);
    boom(31.5, 0.4, 1.2);
    choir([48, 55, 60, 64, 67, 72], 31.6, 0.045, 1.1);
    // The chariot thunders across the sky: galloping hooves on cloud and a bright fanfare.
    for (let i = 0; i < 32; i++) noise({ at: 16.8 + i * 0.13, gain: 0.03, attack: 0.005, release: 0.08, type: 'lowpass', freq: 500 });
    [67, 72, 76, 79, 84].forEach((n, i) => brass(n, 17 + i * 0.12, 0.4, 0.04));
    // The storm god's face: a deep rumbling growl, then the gale he blows.
    tone({ at: 0.8, freq: 55, to: 45, type: 'sawtooth', gain: 0.05, attack: 1, hold: 2, release: 1, filter: 220 });
    whoosh(4.4, 1.3, 400, 2400, 0.09, 2);
    // Olympus rises with a low brass call.
    [55, 62, 67].forEach(n => brass(n, 5.9, 2.4, 0.04));
    // Hippocamps splash through the clouds.
    for (let i = 0; i < 4; i++) { whoosh(6.6 + i * 0.7, 0.6, 600, 2000, 0.04, 1); noise({ at: 7.2 + i * 0.7, gain: 0.04, attack: 0.01, release: 0.3, type: 'bandpass', freq: 1200, q: 1 }); }
    // The zodiac beasts: a starry arpeggio for each, the lion with a soft roar.
    for (let i = 0; i < 5; i++) [0, 4, 7, 12].forEach((n, k) => bell(note(76 + i * 2 + n), 10.9 + i * 1.0 + k * 0.08, 0.014, 1.2));
    tone({ at: 11.2, freq: 110, to: 70, type: 'sawtooth', gain: 0.04, attack: 0.1, hold: 0.5, release: 0.4, filter: 600, vibrato: 18, rate: 20 });
    // The muses sing the card upward: three voices and a lyre.
    choir([72, 76, 79], 16.8, 0.025, 3.6);
    for (let k = 0; k < 8; k++) pluck([72, 76, 79, 84][k % 4], 17.0 + k * 0.45, 0.03, 1);
    // The griffin's screech and wingbeats.
    tone({ at: 18.2, freq: 1800, to: 1100, type: 'sawtooth', gain: 0.03, attack: 0.02, hold: 0.25, release: 0.3, filter: 3000 });
    for (let k = 0; k < 8; k++) whoosh(17.5 + k * 0.35, 0.3, 300, 900, 0.03, 1);
    // The Olympians rise in turn, a horn for each, as they hail the card.
    for (let i = 0; i < 6; i++) brass(60 + [0, 4, 7, 12, 16, 19][i], 22.5 + i * 0.26, 1.2, 0.025);
    bell(note(84), 24.2, 0.03, 2.4);
    // The Fates' wheel whirs and the shears snip, three times, without cutting.
    noise({ at: 26.9, gain: 0.02, attack: 0.3, hold: 1.4, release: 0.5, type: 'bandpass', freq: 600, q: 6 });
    for (let k = 0; k < 3; k++) click(28.6 + k * 0.5, 0.05, 4000);
    // Pegasus lands with soft hooves; the owl flutters in and hoots; the laurel chimes.
    for (let k = 0; k < 4; k++) click(29.2 + k * 0.12, 0.05, 500);
    for (let k = 0; k < 6; k++) whoosh(29.8 + k * 0.2, 0.15, 500, 1200, 0.02, 1);
    for (const at of [31.4, 31.9]) tone({ at, freq: 420, to: 380, type: 'triangle', gain: 0.04, attack: 0.05, hold: 0.2, release: 0.2 });
    [84, 88, 91, 96].forEach((n, i) => bell(note(n), 32.1 + i * 0.12, 0.03, 2));
  },

  // ----- Bad tiers, worst last -----

  // Bland: a receipt printer chattering out the slip, a dull rubber-stamp thump, a tired "meh"
  // of two flat notes, and the paper torn off.
  Bland() {
    tone({ at: 0.25, freq: 180, type: 'square', gain: 0.012, attack: 0.02, hold: 1.25, release: 0.05, filter: 900 });
    for (let i = 0; i < 9; i++) {
      noise({ at: 0.3 + i * 0.144, gain: 0.05, attack: 0.003, release: 0.08, type: 'bandpass', freq: 1800, q: 3 });
      click(0.36 + i * 0.144, 0.04, 3500);
    }
    noise({ at: 1.7, gain: 0.25, attack: 0.002, release: 0.12, type: 'lowpass', freq: 450 });
    tone({ at: 1.7, freq: 95, to: 60, gain: 0.2, attack: 0.003, release: 0.15 });
    tone({ at: 1.9, freq: note(57), gain: 0.06, attack: 0.02, hold: 0.15, release: 0.2, type: 'triangle' });
    tone({ at: 2.2, freq: note(55), gain: 0.05, attack: 0.02, hold: 0.25, release: 0.3, type: 'triangle' });
    noise({ at: 2.2, gain: 0.07, attack: 0.01, hold: 0.12, release: 0.05, type: 'highpass', freq: 2500 });
  },
  // Wilted: a hopeful little rising tune that sags flat, and petals ticking down.
  Wilted() {
    [67, 71, 74].forEach((n, i) => pluck(n, 0.1 + i * 0.12, 0.05, 0.5));
    tone({ at: 1.1, freq: note(74), to: note(62), type: 'triangle', gain: 0.05, attack: 0.05, hold: 0.3, release: 0.8 });
    for (let i = 0; i < 6; i++) pluck(88 - i * 2, 1.3 + i * 0.23, 0.015, 0.25);
    // A single sad drip from the can, then a bee's buzz passing by and fading off.
    tone({ at: 0.85, freq: note(91), to: note(84), gain: 0.04, attack: 0.002, release: 0.12, type: 'triangle' });
    tone({ at: 1.3, freq: 220, to: 240, gain: 0.012, attack: 0.2, hold: 0.9, release: 0.5, type: 'sawtooth', filter: 900, vibrato: 12, rate: 20 });
  },
  // Flat: a squeaky leak and a long "PFFFFFT" as the balloon zooms round (its pitch falling as it
  // shrinks), a limp flop as it lands, the number hissing flat, and a deflating slide.
  Flat() {
    noise({ at: 0.4, gain: 0.1, attack: 0.03, hold: 1.3, release: 0.2, type: 'bandpass', freq: 1400, to: 500, q: 2 });
    tone({ at: 0.4, freq: 520, to: 160, type: 'sawtooth', gain: 0.035, attack: 0.03, hold: 1.3, release: 0.15, filter: 1500, vibrato: 40, rate: 18 });
    noise({ at: 1.9, gain: 0.12, attack: 0.002, release: 0.1, type: 'lowpass', freq: 500 });
    noise({ at: 1.1, gain: 0.07, attack: 0.05, hold: 1.2, release: 0.6, type: 'highpass', freq: 4000, to: 1500 });
    tone({ at: 2.0, freq: 300, to: 90, type: 'sawtooth', gain: 0.05, attack: 0.05, hold: 0.8, release: 0.5, filter: 800, vibrato: 10, rate: 14 });
    // The candle goes out with a tiny "fff"; the hat slips off with a papery swish; the blower
    // wheezes a sad, sagging toot.
    noise({ at: 0.9, gain: 0.03, attack: 0.01, release: 0.25, type: 'highpass', freq: 3000 });
    noise({ at: 2.0, gain: 0.025, attack: 0.05, release: 0.4, type: 'bandpass', freq: 2200, q: 1 });
    tone({ at: 2.5, freq: 440, to: 300, gain: 0.03, attack: 0.05, hold: 0.4, release: 0.3, type: 'square', filter: 1200, vibrato: 20, rate: 9 });
  },
  // Dud: a rocket whistles up... sputters... a long "pffft", a falling whistle, a wooden BONK on
  // the card, a sad trombone, a tap as the stick hits the floor, and its last few fizzles.
  Dud() {
    tone({ freq: 600, to: 1800, gain: 0.05, attack: 0.05, hold: 0.9, release: 0.1 });
    noise({ gain: 0.05, attack: 0.05, hold: 1, release: 0.1, type: 'highpass', freq: 3000 });
    for (let i = 0; i < 5; i++) click(1.1 + i * 0.12 + Math.random() * 0.05, 0.08, 2000);
    noise({ at: 1.15, gain: 0.13, attack: 0.02, hold: 0.25, release: 0.45, type: 'lowpass', freq: 900, to: 250 });
    tone({ at: 1.2, freq: 1500, to: 500, gain: 0.03, attack: 0.05, hold: 0.4, release: 0.1 });
    tone({ at: 1.75, freq: 720, to: 480, type: 'triangle', gain: 0.18, attack: 0.002, release: 0.12 });
    tone({ at: 1.75, freq: 360, type: 'triangle', gain: 0.1, attack: 0.002, release: 0.18 });
    click(1.75, 0.15, 1200);
    [[55, 2.05], [54, 2.4], [53, 2.75]].forEach(([n, at]) => tone({ at, freq: note(n), type: 'sawtooth', gain: 0.05, attack: 0.03, hold: 0.2, release: 0.1, filter: 900 }));
    tone({ at: 3.1, freq: note(52), to: note(50), type: 'sawtooth', gain: 0.05, attack: 0.03, hold: 0.45, release: 0.25, filter: 900, vibrato: 6 });
    click(2.55, 0.1, 900);
    [2.6, 2.85, 3.1, 3.35].forEach((at, i) => { for (let k = 0; k < 4 - i; k++) click(at + k * 0.04, 0.05 / (i + 1), 4500); });
    // The crowd's hopeful "ooh" sags into a groaning "aww"; the second rocket topples with a "fft".
    tone({ at: 0.6, freq: note(55), to: note(60), gain: 0.02, attack: 0.3, hold: 0.3, release: 0.2, type: 'sawtooth', filter: 700 });
    tone({ at: 1.2, freq: note(60), to: note(50), gain: 0.03, attack: 0.1, hold: 0.5, release: 0.4, type: 'sawtooth', filter: 600, vibrato: 4, rate: 5 });
    noise({ at: 3.0, gain: 0.04, attack: 0.01, release: 0.2, type: 'highpass', freq: 2500 });
    noise({ at: 3.5, gain: 0.05, attack: 0.002, release: 0.08, type: 'lowpass', freq: 500 });
  },
  // Bleak: a cold winter wind, chattering teeth and frozen chimes.
  Bleak() {
    noise({ gain: 0.08, attack: 0.6, hold: 2.4, release: 1, type: 'bandpass', freq: 900, to: 1800, q: 6 });
    for (let i = 0; i < 16; i++) click(0.2 + i * 0.07, 0.04, 2500);
    [76, 75, 71].forEach((n, i) => bell(note(n + 12), 0.8 + i * 0.6, 0.025, 1.6));
    // Icicles tinkle as they grow; icy gusts howl; the carrot nose drops with a soft thud in the snow.
    for (let i = 0; i < 10; i++) bell(note(96 + (i % 4) * 2), 0.4 + i * 0.12, 0.008, 0.4);
    for (const at of [1.2, 2.6]) noise({ at, gain: 0.04, attack: 0.2, hold: 0.3, release: 0.4, type: 'bandpass', freq: 900, to: 1600, q: 3 });
    noise({ at: 2.9, gain: 0.04, attack: 0.005, release: 0.1, type: 'lowpass', freq: 300 });
  },
  // Dismal: pouring rain and distant thunder.
  Dismal() {
    noise({ gain: 0.12, attack: 0.5, hold: 3.8, release: 1, type: 'highpass', freq: 2500 });
    noise({ gain: 0.05, attack: 0.5, hold: 3.8, release: 1, type: 'bandpass', freq: 700, q: 1 });
    thunder(2.4, 0.18);
    thunder(3.8, 0.24);
    pad([43, 46, 50], 0.4, 0.025, 1, 3, 1, 1);
    // A gust as the umbrella flips (with a pop), the boat's last gurgle, the sparrow's damp cheeps.
    whoosh(1.8, 1.2, 300, 1400, 0.05, 1); pop(1.9, 0.12);
    for (let i = 0; i < 3; i++) tone({ at: 2.9 + i * 0.12, freq: 300 + i * 60, to: 160, gain: 0.02, attack: 0.01, release: 0.1 });
    for (let i = 0; i < 4; i++) tone({ at: 1.6 + i * 0.9, freq: note(88), to: note(84), gain: 0.012, attack: 0.005, release: 0.1, type: 'triangle' });
    // Plink, plink, plonk: the drips into the bucket, deeper as it fills.
    for (let i = 0; i < 10; i++) tone({ at: 0.75 + i * 0.42, freq: note(96 - i), to: note(90 - i), gain: 0.02, attack: 0.002, release: 0.1 });
    // The wet cat under its newspaper gives one sour, soggy mew.
    tone({ at: 1.6, freq: 620, to: 480, gain: 0.035, attack: 0.04, hold: 0.25, release: 0.25, type: 'triangle', vibrato: 12, rate: 7 });
  },
  // Grim: a deep drone, two scythe swishes, sand running out, and a cold low bell.
  Grim() {
    tone({ freq: note(31), gain: 0.12, attack: 0.6, hold: 4, release: 1.2 });
    for (const at of [0.35, 2.85]) whoosh(at, 0.9, 400, 3000, 0.14, 3);
    noise({ at: 0.5, gain: 0.025, attack: 0.5, hold: 4, release: 0.6, type: 'highpass', freq: 6000 });
    bell(note(38), 3.5, 0.2, 3.5);
    // Tombstones grind up out of the earth; each candle snuffs out with a tiny hiss.
    for (let i = 0; i < 4; i++) noise({ at: 0.6 + i * 0.35, gain: 0.05, attack: 0.05, hold: 0.2, release: 0.3, type: 'lowpass', freq: 220 });
    for (let i = 0; i < 6; i++) noise({ at: 1.4 + i * 0.45, gain: 0.02, attack: 0.005, release: 0.3, type: 'highpass', freq: 3500 });
    // Clods of earth patter off the fresh grave.
    for (let i = 0; i < 5; i++) noise({ at: 0.9 + i * 0.09, gain: 0.04, attack: 0.005, release: 0.1, type: 'lowpass', freq: 400 });
  },
  // Doomed: a racing heartbeat, cracking stone, and a funeral bell tolling twice.
  Doomed() {
    for (let b = 0; b < 3; b++) {
      tone({ at: b * 1.2, freq: 60, to: 40, gain: 0.35, attack: 0.005, release: 0.18 });
      tone({ at: b * 1.2 + 0.22, freq: 55, to: 38, gain: 0.25, attack: 0.005, release: 0.18 });
    }
    for (let i = 0; i < 8; i++) click(0.5 + i * 0.12 + Math.random() * 0.06, 0.1, 1200);
    tone({ freq: note(31), gain: 0.1, attack: 0.5, hold: 4.6, release: 1.4 });
    bell(note(43), 3.4, 0.3, 3.5);
    bell(note(43), 5, 0.26, 3.5);
    boom(3.4, 0.3, 1);
    // Ravens caw round the bell; the procession's muffled drum beats slowly underneath.
    for (let i = 0; i < 5; i++) tone({ at: 4.0 + i * 0.7, freq: 700, to: 420, gain: 0.025, attack: 0.01, hold: 0.08, release: 0.12, type: 'sawtooth', filter: 1400 });
    for (let i = 0; i < 10; i++) noise({ at: 4.3 + i * 0.85, gain: 0.07, attack: 0.005, release: 0.4, type: 'lowpass', freq: 140 });
    // The hand of doom descends on a falling, grinding drone; the bats' wings rattle away.
    tone({ at: 3.6, freq: 90, to: 45, gain: 0.05, attack: 0.4, hold: 1, release: 1, type: 'sawtooth', filter: 400 });
    for (let i = 0; i < 16; i++) noise({ at: 3.9 + i * 0.06, gain: 0.02, attack: 0.005, release: 0.05, type: 'bandpass', freq: 800, q: 2 });
    // The doom clock's hands grind round, then it strikes midnight: twelve low strokes.
    noise({ at: 2.6, gain: 0.03, attack: 0.2, hold: 0.8, release: 0.3, type: 'bandpass', freq: 300, q: 4 });
    for (let k = 0; k < 12; k++) bell(note(36), 3.7 + k * 0.16, 0.06, 1.2);
    // A vulture's dry hiss as it settles on the weathervane.
    noise({ at: 5.6, gain: 0.03, attack: 0.05, hold: 0.3, release: 0.3, type: 'highpass', freq: 2500 });
  },
  // Haunted: a cold draught, creaks, and a ghost's wail as it flies past.
  Haunted() {
    noise({ gain: 0.06, attack: 0.8, hold: 5, release: 1.2, type: 'bandpass', freq: 600, to: 1400, q: 5 });
    for (const at of [0.4, 1.6]) tone({ at, freq: 180, to: 140, type: 'sawtooth', gain: 0.03, attack: 0.1, hold: 0.3, release: 0.2, filter: 600, vibrato: 20, rate: 30 });
    [79, 78, 74, 73].forEach((n, i) => bell(note(n + 12), 0.8 + i * 0.45, 0.02, 1.4));
    tone({ at: 3.5, freq: 520, to: 880, gain: 0.08, attack: 0.4, hold: 0.4, release: 0.6, vibrato: 18 });
    tone({ at: 4.6, freq: 880, to: 430, gain: 0.08, attack: 0.1, hold: 0.5, release: 1.2, vibrato: 18 });
    // The rocking chair creaks back and forth; a squeak of a finger on misted glass.
    for (let i = 0; i < 8; i++) tone({ at: 1.2 + i * 0.8, freq: 180 + (i % 2) * 40, to: 140, gain: 0.015, attack: 0.05, release: 0.25, type: 'sawtooth', filter: 600 });
    tone({ at: 3.2, freq: 1800, to: 2400, gain: 0.01, attack: 0.05, hold: 1.4, release: 0.2, vibrato: 60, rate: 7 });
    // A cold breath fogs the card and a hand presses against it from the other side.
    noise({ at: 4.2, gain: 0.04, attack: 0.4, hold: 0.6, release: 0.8, type: 'bandpass', freq: 900, q: 1 });
    tone({ at: 4.4, freq: note(66), gain: 0.02, attack: 0.3, hold: 0.8, release: 0.8, type: 'sine', vibrato: 20, rate: 3 });
  },
  // Cursed: a sour drone and a hiss as the hex takes hold, candles lighting one by one,
  // whispers, then every flame blown out at once.
  Cursed() {
    tone({ freq: 233, to: 175, gain: 0.06, attack: 0.4, hold: 3, release: 1.2, vibrato: 14 });
    tone({ freq: 330, to: 247, gain: 0.05, attack: 0.5, hold: 3, release: 1.2, vibrato: 11 });
    for (let i = 0; i < 6; i++) noise({ at: 3.6 + i * 0.18, gain: 0.06, attack: 0.005, release: 0.15, type: 'bandpass', freq: 2500, q: 3 });
    tone({ at: 3.6, freq: note(34), gain: 0.08, attack: 0.5, hold: 3.6, release: 0.5 });
    for (const at of [3.8, 5.1, 6.4]) noise({ at, gain: 0.08, attack: 0.2, hold: 0.8, release: 0.5, type: 'bandpass', freq: 3200, to: 1600, q: 9 });
    whoosh(7.6, 0.4, 2000, 400, 0.18, 1);
    boom(7.7, 0.2, 0.8);
    // Each pin goes in with a sharp prick and a cry from nowhere; the amulet hums.
    for (const at of [1.2, 1.8, 2.4]) { click(at, 0.08, 4000); tone({ at: at + 0.02, freq: note(76), to: note(70), gain: 0.02, attack: 0.01, release: 0.2, type: 'triangle' }); }
    tone({ at: 0.5, freq: 110, gain: 0.015, attack: 1, hold: 4, release: 2, vibrato: 4, rate: 1.1 });
    // Each pair of eyes opens with a wet little click; a low growl underneath.
    for (let i = 0; i < 7; i++) click(0.8 + i * 0.5, 0.03, 600);
    tone({ at: 2.5, freq: 60, gain: 0.03, attack: 0.5, hold: 1.5, release: 0.8, type: 'sawtooth', filter: 200, vibrato: 8, rate: 12 });
    // The crystal ball hums, the skull swims up in it with a rising, sickly chord, and sparks crackle.
    pad([49, 52, 55], 1.8, 0.03, 1, 2, 1, 6);
    tone({ at: 3.2, freq: note(43), to: note(55), gain: 0.04, attack: 0.4, hold: 0.6, release: 0.6, type: 'sawtooth', filter: 900 });
    for (const at of [3.4, 4.6]) for (let i = 0; i < 6; i++) click(at + i * 0.04 + Math.random() * 0.03, 0.05, 3200);
  },
  // Abyssal: a dark underwater drone, bubbles and sonar pings, then a vast groan as the eye opens.
  Abyssal() {
    tone({ freq: 46, gain: 0.3, attack: 1, hold: 6.5, release: 1.5 });
    noise({ gain: 0.12, attack: 1, hold: 6.5, release: 1.5, type: 'lowpass', freq: 280 });
    for (let i = 0; i < 20; i++) tone({ at: Math.random() * 7, freq: 300 + Math.random() * 500, to: 900 + Math.random() * 500, gain: 0.03, attack: 0.005, release: 0.08 });
    for (const at of [0.6, 1.9, 3.2]) {
      tone({ at, freq: 1180, gain: 0.08, attack: 0.005, release: 1 });
      tone({ at: at + 0.4, freq: 1180, gain: 0.03, attack: 0.005, release: 1 });
    }
    tone({ at: 5.6, freq: 70, to: 38, type: 'sawtooth', gain: 0.2, attack: 0.8, hold: 1.4, release: 1.5, filter: 300, vibrato: 3 });
    bell(note(33), 4, 0.15, 4);
    // The wreck groans; the tentacles surge up with a deep watery whoosh.
    tone({ at: 1.4, freq: 70, to: 55, gain: 0.04, attack: 0.5, hold: 1.2, release: 1, type: 'sawtooth', filter: 300 });
    whoosh(5.6, 1.6, 120, 500, 0.08, 1);
    // The bone fish rattle faintly as they pass.
    for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) click(2.2 + i * 0.6 + k * 0.05, 0.015, 2600);
    // The anglerfish's lure pings in the dark; its jaws snap shut with a muffled crunch and bubbles.
    for (let i = 0; i < 4; i++) bell(note(84), 2.7 + i * 0.5, 0.02, 0.8);
    noise({ at: 4.9, gain: 0.12, attack: 0.005, release: 0.25, type: 'lowpass', freq: 300 });
    for (let i = 0; i < 8; i++) pop(4.95 + i * 0.07, 0.03);
  },
  // Forsaken: a cold wind over the empty road, a street lamp's buzz that cuts in and out, crows
  // cawing as they pass, a distant door slam and wings flapping off, a lone bell, footsteps
  // walking away, and the lamp popping out.
  Forsaken() {
    noise({ gain: 0.08, attack: 1.5, hold: 7, release: 2, type: 'bandpass', freq: 500, to: 300, q: 3 });
    for (const [at, len] of [[0.8, 0.55], [1.45, 0.4], [1.9, 0.9], [2.85, 0.4], [3.3, 1.6], [5, 0.6], [5.7, 1.2]]) {
      tone({ at, freq: 120, type: 'sawtooth', gain: 0.008, attack: 0.01, hold: len, release: 0.02, filter: 600 });
    }
    for (const at of [1.3, 2.0, 2.6]) {
      for (const k of [0, 0.22]) noise({ at: at + k, gain: 0.07, attack: 0.01, hold: 0.08, release: 0.1, type: 'bandpass', freq: 950, to: 620, q: 6 });
    }
    boom(4.2, 0.22, 0.7);
    click(4.2, 0.12, 700);
    for (let i = 0; i < 5; i++) whoosh(4.3 + i * 0.14, 0.12, 400, 900, 0.05, 1);
    bell(note(38), 5, 0.18, 5);
    bell(note(38), 6.2, 0.05, 4);
    pad([38, 45], 5, 0.02, 2, 2, 2.5, 1);
    for (let k = 0; k < 14; k++) noise({ at: 5.6 + k * 0.26, gain: 0.05 * (1 - k / 15), attack: 0.005, release: 0.08, type: 'lowpass', freq: 500 });
    noise({ at: 7.0, gain: 0.06, attack: 0.002, release: 0.1, type: 'bandpass', freq: 3000, q: 4 });
    bell(note(96), 7.05, 0.02, 0.5);
    // Wind hisses with each tumbleweed; the sign creaks on its hook.
    for (const at of [1.0, 3.4, 5.8]) noise({ at, gain: 0.04, attack: 0.4, hold: 1, release: 0.8, type: 'bandpass', freq: 700, q: 2 });
    for (let i = 0; i < 6; i++) tone({ at: 1.2 + i * 1.2, freq: 320, to: 240, gain: 0.015, attack: 0.1, release: 0.3, type: 'sawtooth', filter: 900 });
    // The empty swing creaks to and fro on its rope.
    for (let i = 0; i < 6; i++) tone({ at: 1 + i * 1.2, freq: 900, to: 700, gain: 0.015, attack: 0.1, hold: 0.15, release: 0.2, type: 'sawtooth', filter: 1600 });
  },
  // Shattered: a tense tremble, the crack of glass, a second crack, the whole screen shattering
  // and shards tinkling down, a hollow broken chord, glints off the big shards, the card's own
  // crack, a piece of it falling out with a clatter, and the last glass letting go.
  Shattered() {
    tone({ at: 0, freq: 220, to: 233, gain: 0.03, attack: 0.5, hold: 0.6, release: 0.3, vibrato: 6, rate: 11 });
    noise({ at: 1.3, gain: 0.35, attack: 0.002, release: 0.25, type: 'highpass', freq: 3000 });
    for (let i = 0; i < 6; i++) click(1.32 + i * 0.03, 0.12, 5000 + i * 400);
    noise({ at: 2.3, gain: 0.18, attack: 0.002, release: 0.15, type: 'highpass', freq: 4000 });
    noise({ at: 3.8, gain: 0.5, attack: 0.002, release: 0.9, type: 'highpass', freq: 1800 });
    boom(3.8, 0.35, 1);
    for (let i = 0; i < 40; i++) bell(note(pick([96, 98, 100, 103, 105, 108])), 3.9 + Math.random() * 2.4, 0.02, 0.4);
    pad([50, 53, 56], 6.6, 0.03, 1, 2.5, 1.6, 1);
    for (let i = 0; i < 4; i++) whoosh(6.9 + i * 0.18, 0.6, 5000, 9000, 0.02, 6);
    noise({ at: 7.6, gain: 0.25, attack: 0.002, release: 0.18, type: 'highpass', freq: 2500 });
    for (let i = 0; i < 4; i++) click(7.62 + i * 0.035, 0.1, 4000 + i * 500);
    click(8.5, 0.15, 1500);
    for (const at of [9.2, 9.32, 9.4]) { click(at, 0.08, 2200); bell(note(pick([93, 96, 98])), at, 0.02, 0.3); }
    tone({ at: 8.6, freq: note(62), to: note(55), gain: 0.03, attack: 0.3, hold: 0.5, release: 1.2 });
    for (let i = 0; i < 10; i++) bell(note(pick([98, 100, 103, 105])), 9.8 + Math.random() * 1, 0.015, 0.35);
    // The teacup smashes; the stained glass bursts in a shower of tinkling; the watch ticks, then
    // its glass cracks and the ticking stops.
    noise({ at: 2.0, gain: 0.1, attack: 0.002, release: 0.3, type: 'highpass', freq: 2500 });
    for (let i = 0; i < 8; i++) bell(note(96 + (i * 5) % 12), 2.02 + i * 0.04, 0.02, 0.3);
    noise({ at: 3.2, gain: 0.14, attack: 0.002, release: 0.6, type: 'highpass', freq: 1800 });
    for (let i = 0; i < 16; i++) bell(note(90 + (i * 7) % 14), 3.25 + i * 0.05 + Math.random() * 0.04, 0.015, 0.4);
    for (let i = 0; i < 12; i++) click(4.6 + i * 0.25, 0.04, 3200);
    noise({ at: 7.0, gain: 0.08, attack: 0.002, release: 0.15, type: 'highpass', freq: 3000 });
    // The chandelier's drops tinkle as it sways, then it plunges and explodes on the floor.
    for (let i = 0; i < 10; i++) bell(note(88 + (i * 5) % 7), 0.6 + i * 0.35, 0.015, 0.6);
    whoosh(4.6, 0.7, 2000, 300, 0.08, 2);
    noise({ at: 5.3, gain: 0.2, attack: 0.002, release: 0.9, type: 'highpass', freq: 2500 });
    for (let i = 0; i < 14; i++) bell(note(90 + (i * 7) % 12), 5.32 + Math.random() * 0.4, 0.03, 0.4);
    // The mirror cracks, the plates topple one by one, and the vase smashes.
    noise({ at: 2.6, gain: 0.08, attack: 0.002, release: 0.3, type: 'highpass', freq: 4000 });
    for (let k = 0; k < 7; k++) noise({ at: 6.2 + k * 0.14, gain: 0.07, attack: 0.002, release: 0.2, type: 'bandpass', freq: 3000, q: 2 });
    noise({ at: 7.5, gain: 0.1, attack: 0.002, release: 0.4, type: 'highpass', freq: 3000 });
  },
  // Wretched: a low swamp drone, bubbles glooping up, water sloshing as it rises, frogs croaking,
  // the flies' whine, a deep glub as the alligator surfaces, wet mud splats, and a sagging chord.
  Wretched() {
    noise({ at: 0, gain: 0.06, attack: 1.2, hold: 9, release: 2, type: 'lowpass', freq: 300 });
    noise({ at: 0.4, gain: 0.05, attack: 1.5, hold: 3, release: 1.5, type: 'bandpass', freq: 400, to: 250, q: 2 });
    for (let i = 0; i < 26; i++) {
      const at = 0.8 + Math.random() * 9;
      tone({ at, freq: rand(180, 320), to: rand(500, 800), gain: 0.04, attack: 0.005, release: 0.08 });
    }
    for (const at of [1.5, 2.2, 5.2, 6.4, 9.1]) tone({ at, freq: 110, to: 90, type: 'square', gain: 0.025, attack: 0.01, hold: 0.08, release: 0.1, filter: 600 });
    for (let k = 0; k < 3; k++) tone({ at: 3.6 + k * 0.2, freq: 190 + k * 30, gain: 0.02, attack: 0.4, hold: 7, release: 0.6, type: 'sawtooth', filter: 1200, vibrato: 25, rate: 7 + k });
    tone({ at: 6.3, freq: 70, to: 45, gain: 0.2, attack: 0.02, release: 0.5 });
    noise({ at: 6.3, gain: 0.08, attack: 0.02, release: 0.4, type: 'lowpass', freq: 500 });
    for (let i = 0; i < 8; i++) {
      noise({ at: 7.4 + i * 0.17, gain: 0.14, attack: 0.003, release: 0.12, type: 'lowpass', freq: 700 });
      tone({ at: 7.4 + i * 0.17, freq: 160, to: 70, gain: 0.06, attack: 0.003, release: 0.08 });
    }
    tone({ at: 7.4, freq: note(48), to: note(43), type: 'sawtooth', gain: 0.04, attack: 0.3, hold: 0.8, release: 1.4, filter: 500 });
    pad([41, 44, 48], 7.4, 0.03, 1, 3, 2, 1);
    // The boat gurgles as it sinks; the toads croak back and forth.
    for (let i = 0; i < 8; i++) tone({ at: 3 + i * 0.7, freq: 200 + Math.random() * 80, to: 120, gain: 0.015, attack: 0.01, release: 0.12 });
    for (let i = 0; i < 10; i++) tone({ at: 5.2 + i * 0.6, freq: i % 2 ? 140 : 110, to: 90, gain: 0.04, attack: 0.02, hold: 0.08, release: 0.1, type: 'square', filter: 500 });
    // A muddy hand bursts up out of the bog with a sucking squelch, and sinks back.
    noise({ at: 5.2, gain: 0.08, attack: 0.05, hold: 0.2, release: 0.4, type: 'lowpass', freq: 250 });
    tone({ at: 5.25, freq: 180, to: 90, gain: 0.05, attack: 0.02, release: 0.3, type: 'sine' });
    noise({ at: 8.4, gain: 0.06, attack: 0.1, hold: 0.3, release: 0.5, type: 'lowpass', freq: 200 });
  },
  // Plagued: a sick drone, coughing, the roar of each locust wave (louder each time), wet pops
  // as the boils burst, a brush slapping on the red X, and the tape stretched tight.
  Plagued() {
    tone({ at: 0, freq: 147, gain: 0.03, attack: 1, hold: 12, release: 1.5, type: 'sawtooth', filter: 500, vibrato: 4, rate: 3 });
    tone({ at: 0, freq: 156, gain: 0.025, attack: 1, hold: 12, release: 1.5, type: 'sawtooth', filter: 500 });
    for (const at of [0.9, 1.5, 2.3]) {
      noise({ at, gain: 0.12, attack: 0.01, release: 0.15, type: 'bandpass', freq: 700, q: 1.5 });
      noise({ at: at + 0.18, gain: 0.07, attack: 0.01, release: 0.12, type: 'bandpass', freq: 600, q: 1.5 });
    }
    for (const [wave, g] of [[0, 0.12], [1.7, 0.2], [3.4, 0.3]]) {
      noise({ at: 3.2 + wave, gain: g, attack: 0.4, hold: 1, release: 0.9, type: 'bandpass', freq: 1800, to: 900, q: 3 });
      tone({ at: 3.2 + wave, freq: 230, gain: g * 0.3, attack: 0.4, hold: 1, release: 0.9, type: 'sawtooth', filter: 1600, vibrato: 30, rate: 23 });
    }
    pad([46, 47, 53], 8.4, 0.03, 1, 3.5, 2, 1);
    tone({ at: 9, freq: 210, gain: 0.015, attack: 0.5, hold: 3, release: 0.8, type: 'sawtooth', filter: 1400, vibrato: 30, rate: 9 });
    for (let i = 0; i < 14; i++) {
      noise({ at: 10.95 + i * 0.16, gain: 0.09, attack: 0.002, release: 0.07, type: 'bandpass', freq: 900, q: 2 });
      tone({ at: 10.95 + i * 0.16, freq: 400, to: 150, gain: 0.04, attack: 0.002, release: 0.06 });
    }
    for (const at of [11.4, 11.9]) noise({ at, gain: 0.1, attack: 0.02, hold: 0.25, release: 0.15, type: 'bandpass', freq: 1200, to: 600, q: 1.5 });
    for (const at of [12.5, 12.85]) { noise({ at, gain: 0.08, attack: 0.01, hold: 0.25, release: 0.05, type: 'highpass', freq: 2000 }); click(at + 0.4, 0.1, 1800); }
    tone({ at: 13, freq: note(46), to: note(41), type: 'sawtooth', gain: 0.035, attack: 0.3, hold: 0.6, release: 1.2, filter: 600 });
    // Waves of squeaking, scrabbling rats.
    for (let w = 0; w < 3; w++) for (let i = 0; i < 8; i++) { tone({ at: 1.6 + w * 2.6 + i * 0.12, freq: 3600 + Math.random() * 1200, to: 4800, gain: 0.006, attack: 0.005, release: 0.05 }); click(1.6 + w * 2.6 + i * 0.1, 0.02, 2000); }
    // Cockroaches skitter; the dead-cart creaks past, its driver's hand bell clanging.
    for (let i = 0; i < 30; i++) click(3.2 + i * 0.1 + Math.random() * 0.05, 0.02, 4500);
    for (let i = 0; i < 12; i++) bell(note(76), 6.8 + i * 0.6, 0.04, 0.5);
    for (let i = 0; i < 8; i++) tone({ at: 5.6 + i * 1.1, freq: 260, to: 200, gain: 0.02, attack: 0.1, hold: 0.2, release: 0.2, type: 'sawtooth', filter: 700 });
    // The quarantine flag thuds into the ground.
    boom(7.8, 0.12, 0.4);
  },
  // Damned: the ground splits with a deep rumble, hellfire roars, two chains slam with an iron
  // clang, and a funeral bell tolls over a low choir.
  Damned() {
    noise({ at: 0.5, gain: 0.3, attack: 0.05, hold: 0.6, release: 1.5, type: 'lowpass', freq: 400, to: 60 });
    tone({ at: 0.5, freq: 50, to: 32, gain: 0.25, attack: 0.05, hold: 1, release: 1.5 });
    noise({ at: 2.6, gain: 0.22, attack: 0.5, hold: 6, release: 2, type: 'lowpass', freq: 900 });
    for (let i = 0; i < 40; i++) click(2.8 + Math.random() * 6, 0.06, 1500 + Math.random() * 2500);
    for (const at of [6.46, 7.11]) {
      boom(at, 0.5, 1.2);
      bell(note(43), at, 0.16, 2.2);
      for (let k = 0; k < 6; k++) noise({ at: at + 0.05 + k * 0.04, gain: 0.08, attack: 0.002, release: 0.05, type: 'bandpass', freq: 2600, q: 5 });
    }
    choir([36, 43, 48, 51], 9.2, 0.04, 4);
    for (const at of [9.6, 12]) bell(note(38), at, 0.2, 4.5);
    // The claw bursts up with a roar; geysers spout with a hissing rush; the contract scratches
    // its signature and goes up in flames.
    tone({ at: 3.2, freq: 80, to: 50, gain: 0.08, attack: 0.05, hold: 0.6, release: 0.8, type: 'sawtooth', filter: 500, vibrato: 10, rate: 20 });
    for (const at of [4.2, 5.4, 7.8, 11.0]) noise({ at, gain: 0.08, attack: 0.05, hold: 0.4, release: 0.5, type: 'bandpass', freq: 600, to: 1400, q: 1 });
    for (let i = 0; i < 10; i++) noise({ at: 10.4 + i * 0.1, gain: 0.02, attack: 0.005, release: 0.06, type: 'highpass', freq: 4000 });
    noise({ at: 12.0, gain: 0.08, attack: 0.1, hold: 0.6, release: 0.6, type: 'lowpass', freq: 1200 });
    // The gates of the underworld grind open on a roaring furnace; imps cackle; Cerberus snarls.
    noise({ at: 2.2, gain: 0.1, attack: 0.4, hold: 1.2, release: 0.6, type: 'lowpass', freq: 180 });
    tone({ at: 2.2, freq: 55, to: 40, gain: 0.12, attack: 0.5, hold: 1.4, release: 1, type: 'sawtooth', filter: 300 });
    noise({ at: 2.8, gain: 0.05, attack: 0.6, hold: 9, release: 1.5, type: 'bandpass', freq: 500, q: 0.6 });
    for (let i = 0; i < 10; i++) tone({ at: 3.1 + i * 0.22 + Math.random() * 0.1, freq: 900 + Math.random() * 400, to: 1400, gain: 0.02, attack: 0.01, hold: 0.05, release: 0.08, type: 'square', filter: 2400 });
    for (let h = 0; h < 3; h++) tone({ at: 7 + h * 0.1, freq: 90 + h * 20, to: 70, gain: 0.07, attack: 0.05, hold: 0.8, release: 0.4, type: 'sawtooth', filter: 500, vibrato: 30, rate: 18 });
    // Lost souls wail as they are drawn in; the gate slams shut at the end.
    for (let i = 0; i < 8; i++) tone({ at: 3.6 + i * 0.6, freq: note(70), to: note(58), gain: 0.012, attack: 0.3, hold: 0.6, release: 0.6, type: 'sine', vibrato: 15, rate: 5 });
    boom(14.1, 0.35, 1.2);
  },
  // Blighted: a dry, creeping hiss as the rot spreads, a sick drone, spores puffing, a slow
  // wither of falling notes, and dead leaves rattling.
  Blighted() {
    noise({ at: 0.9, gain: 0.07, attack: 3, hold: 3, release: 2, type: 'bandpass', freq: 2500, to: 600, q: 1 });
    tone({ at: 0.4, freq: 73, gain: 0.05, attack: 2, hold: 13, release: 2, type: 'sawtooth', filter: 260 });
    tone({ at: 0.4, freq: 77.5, gain: 0.04, attack: 2, hold: 13, release: 2, type: 'sawtooth', filter: 260 });
    for (let i = 0; i < 16; i++) noise({ at: 5.2 + Math.random() * 4.5, gain: 0.04, attack: 0.02, release: 0.3, type: 'lowpass', freq: 600 });
    [64, 63, 60, 58, 55, 51, 48].forEach((n, i) => tone({ at: 10.4 + i * 0.6, freq: note(n), to: note(n - 1), gain: 0.035, attack: 0.1, hold: 0.3, release: 0.8 }));
    for (let i = 0; i < 30; i++) click(10.6 + Math.random() * 5.5, 0.05, 1800 + Math.random() * 1500);
    pad([40, 43, 46], 10.4, 0.03, 1.5, 4, 2, 1);
    // The scarecrow's pole creaks as it slumps, the crow caws, rotten apples thud into the dirt.
    tone({ at: 5.2, freq: 160, to: 110, gain: 0.03, attack: 0.3, hold: 1, release: 0.5, type: 'sawtooth', filter: 500 });
    tone({ at: 5.6, freq: 700, to: 420, gain: 0.03, attack: 0.01, hold: 0.1, release: 0.15, type: 'sawtooth', filter: 1400 });
    for (let i = 0; i < 5; i++) noise({ at: 7.1 + i * 0.7, gain: 0.07, attack: 0.002, release: 0.12, type: 'lowpass', freq: 260 });
    // The windmill and the farmhouse door creak; flies drone over the skull.
    for (let i = 0; i < 8; i++) tone({ at: 1 + i * 1.6, freq: 520, to: 420, gain: 0.012, attack: 0.15, hold: 0.2, release: 0.3, type: 'sawtooth', filter: 1100 });
    tone({ at: 3, freq: 210, gain: 0.008, attack: 1, hold: 12, release: 1.5, type: 'sawtooth', filter: 900, vibrato: 8, rate: 11 });
    // The toadstools puff their spores.
    for (let k = 0; k < 5; k++) noise({ at: 9.2 + k * 0.3, gain: 0.04, attack: 0.02, release: 0.3, type: 'bandpass', freq: 600, q: 1 });
    // The blight mother wakes with a deep, splintering groan.
    tone({ at: 12.6, freq: 70, to: 45, gain: 0.14, attack: 0.6, hold: 1.6, release: 1.2, type: 'sawtooth', filter: 350, vibrato: 6, rate: 4 });
    for (let i = 0; i < 12; i++) click(12.6 + i * 0.12 + Math.random() * 0.06, 0.06, 700);
  },
  // Oblivion: a vortex rising to a roar, a rushing suck as each piece of the page goes in, the
  // number crumbling, everything sinking into total silence, and one faint tone as the world comes back.
  // Stretched by the same K as its effect (OBLIVION_STRETCH in effects.js).
  Oblivion() {
    const K = OBLIVION_STRETCH;
    tone({ freq: 700, to: 60, type: 'triangle', gain: 0.1, attack: 0.05, hold: 0.2 * K, release: 1.6 * K });
    noise({ at: 2.2 * K, gain: 0.25, attack: 4 * K, hold: 0.6 * K, release: 2.6 * K, type: 'bandpass', freq: 200, to: 1600, q: 2 });
    tone({ at: 2.2 * K, freq: 50, to: 30, gain: 0.25, attack: 3 * K, hold: 2 * K, release: 2.4 * K });
    for (let i = 0; i < 12; i++) whoosh((3 + i * 0.23) * K, 0.9 * K, 2400, 200, 0.07, 2);   // each piece of the page sucked in
    for (let i = 0; i < 10; i++) whoosh((5 + i * 0.15) * K, 0.7 * K, 3000, 300, 0.05, 2);   // then the card's rows
    for (let i = 0; i < 36; i++) click((6.8 + Math.random() * 2.2) * K, 0.06, 600 + Math.random() * 1600);
    tone({ at: 7 * K, freq: 400, to: 30, type: 'sawtooth', gain: 0.07, attack: 0.3, hold: 1.5 * K, release: 1.2 * K, filter: 600 });
    tone({ at: 14.8 * K, freq: note(69), gain: 0.025, attack: 1.2 * K, hold: 0.4 * K, release: 1.4 * K });
    // Each ordinary thing torn loose whistles away into the vortex; the eraser scrubs with a dry
    // rasp; in the silence a match strikes for the last candle, which is blown out.
    for (let i = 0; i < 14; i++) whoosh((2.6 + i * 0.26) * K, 1.2 * K, 1800, 150, 0.03, 2);
    for (let i = 0; i < 8; i++) noise({ at: (8.4 + i * 0.15) * K, gain: 0.04, attack: 0.02, release: 0.1, type: 'bandpass', freq: 1800, q: 1 });
    noise({ at: 10.6 * K, gain: 0.05, attack: 0.005, release: 0.3, type: 'highpass', freq: 3000 });
    noise({ at: 11.8 * K, gain: 0.04, attack: 0.05, release: 0.4, type: 'bandpass', freq: 900, q: 0.8 });
    // Each of the stars goes out with a faint high ping; the clock ticks backwards, the pages rustle away.
    for (let i = 0; i < 12; i++) bell(note(96 - (i % 5)), (1.4 + i * 0.33) * K, 0.012, 0.6);
    for (let i = 0; i < 14; i++) click((1.2 + i * 0.25) * K, 0.04, 1800 - i * 60);
    noise({ at: 2 * K, gain: 0.025, attack: 0.5, hold: 1.4, release: 0.8, type: 'bandpass', freq: 3000, q: 0.8 });
    // The paper world crumples.
    for (let i = 0; i < 10; i++) noise({ at: (6.4 + i * 0.08) * K, gain: 0.05, attack: 0.005, release: 0.12, type: 'bandpass', freq: 2200, q: 1.5 });
    // A far door creaks slowly shut on the last light, with a hollow thud.
    tone({ at: 10 * K, freq: 300, to: 160, gain: 0.025, attack: 0.3, hold: 0.8, release: 0.3, type: 'sawtooth', filter: 900 });
    boom(10.9 * K, 0.18, 1.4);
  },
};

// ---------- Suspense during the spin ----------
// Not tier sounds, so they keep real time: tone() stretches timings by FX_SLOW, and real()
// divides by it first. (FX_SLOW lives in effects.js, which loads after this file, so it is
// read when a sound plays, not here.) They play on their own bus, so skipping the spin
// (stopSound) cuts them.
const real = seconds => seconds / FX_SLOW;

/**
 * The build-up's sound, following the same timeline as the reel (buildUpPlan in index.html,
 * phases with from/to in ms): a heartbeat that keeps speeding up while the reel spins (blur,
 * ticking, restart), a click for each digit ticking past, a heavy thud and silence at each
 * fake-out stop, and in the crawl nothing but one slow click per step. With reduced motion
 * the plan is one long blur: the heartbeat stops at 75% and the rest is silence.
 */
function buildUp(plan, ms) {
  if (!soundOn || !audio) return;
  stopSound();
  bus = audio.createGain();
  bus.connect(master);
  const thump = (at, gain) => tone({ at: real(at), freq: 75, to: 42, gain, attack: 0.005, release: real(0.2) });
  let gap = 0.9;            // seconds between heartbeats; shrinks as the wait goes on
  let nextBeat = 0;
  const beatsUntil = (from, to) => {
    for (nextBeat = Math.max(nextBeat, from); nextBeat < to - 0.15; nextBeat += gap, gap = Math.max(0.34, gap * 0.86)) {
      thump(nextBeat, 0.5);
      thump(nextBeat + 0.16, 0.32);
    }
  };
  const plain = plan.length === 1;
  for (const phase of plan) {
    const from = phase.from / 1000, to = phase.to / 1000;
    if (phase.kind === 'blur') beatsUntil(from, plain ? from + (to - from) * 0.75 : to);
    if (phase.kind === 'ticking' || phase.kind === 'restart') {
      beatsUntil(from, to);
      for (let t = from; t < to; t += 0.26) click(real(t), 0.07, 2400);   // one per digit ticking past
    }
    if (phase.kind === 'stop') {
      tone({ at: real(from + 0.05), freq: 60, to: 35, gain: 0.7, attack: 0.004, release: real(0.35) });   // the thud
      nextBeat = to;                                                                                     // then silence
    }
    if (phase.kind === 'crawl') {
      for (let t = from + 0.05; t < to - 0.1; t += 0.6) click(real(t), 0.09, 1700);   // one slow step at a time
    }
  }
}

/** How the moment ends: a bright two-note chime for a hit, a falling "wah" for a miss. */
function suspenseSound(hit) {
  if (!soundOn || !audio) return;
  stopSound();
  bus = audio.createGain();
  bus.connect(master);
  if (hit) {
    tone({ freq: note(84), type: 'triangle', gain: 0.12, release: real(0.5) });
    tone({ at: real(0.09), freq: note(91), type: 'triangle', gain: 0.12, release: real(0.7) });
  } else {
    tone({ freq: note(62), to: note(55), type: 'triangle', gain: 0.1, hold: real(0.15), release: real(0.45) });
  }
}

/**
 * One category landing on the card while it counts up (tally in index.html). Common and
 * Uncommon categories get a soft click. Rarer ones get a note that climbs a step for each
 * category tier (level 0 is Unusual), and the rarest match of the roll (last) adds a second,
 * higher note. Notes go to whatever is playing, so the tier's own sound can fade them out.
 */
function tallySound(level, last) {
  if (!soundOn || !audio) return;
  if (level < 0) return click(0, 0.05, 2600);
  const gain = Math.min(0.16, 0.07 + 0.01 * level);
  tone({ freq: note(76 + 2 * level), type: 'triangle', gain, release: real(0.35) });
  if (last) tone({ at: real(0.09), freq: note(83 + 2 * level), type: 'triangle', gain, release: real(0.6) });
}

// The sound switch in the corner of the page, remembered in this browser.
function updateSoundButton() {
  const button = $('sound-toggle');
  button.textContent = soundOn ? '🔊 Sound on' : '🔇 Sound off';
  button.setAttribute('aria-pressed', String(soundOn));
}
$('sound-toggle').addEventListener('click', () => {
  soundOn = !soundOn;
  localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off');
  updateSoundButton();
  if (soundOn) {
    wakeAudio();
    if (audio) tone({ freq: note(84), gain: 0.06, release: 0.25 });   // a little blip to say it works
  } else {
    stopSound();
  }
});
updateSoundButton();
