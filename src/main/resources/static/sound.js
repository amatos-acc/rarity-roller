// Sounds for the really rare tiers: 1 in 5,000 rolls or rarer, from Heroic up and Doomed down.
// Every sound is made on the spot with the Web Audio API (oscillators, filtered noise and
// volume envelopes), so the site needs no audio files.
//
// Browsers only allow sound after the player clicks something, so wakeAudio() runs on the
// Roll button's click. The sound itself plays when the reveal lands, possibly much later.

const SOUND_KEY = 'rarityRoller.sound.v1';
let soundOn = localStorage.getItem(SOUND_KEY) !== 'off';
let audio = null;    // the AudioContext, made on the first click
let master = null;   // every sound goes through this, then a compressor, then the speakers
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

/** Plays the tier's sound, if it has one and sound is on. */
function playSound(tier) {
  if (!soundOn || !audio || !SOUNDS[tier]) return;
  SOUNDS[tier]();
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
                filter, vibrato = 0 }) {
  const t0 = audio.currentTime + at;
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
  amp.connect(master);
  if (vibrato) {   // a slow wobble in pitch, like a singer or a held horn note
    const lfo = audio.createOscillator();
    const depth = audio.createGain();
    lfo.frequency.value = 5.5;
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

/** Filtered white noise: rumbles, whooshes, thunder and cracks. */
function noise({ at = 0, gain = 0.2, attack = 0.01, hold = 0, release = 0.5,
                 type = 'lowpass', freq = 1000, to, q = 1 }) {
  if (!noiseBuffer) {
    noiseBuffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t0 = audio.currentTime + at;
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
  amp.connect(master);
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

/** A choir voice singing "aah": a buzzy wave through the two resonances of that vowel. */
function voice(n, at, gain = 0.05) {
  const t0 = audio.currentTime + at;
  const end = t0 + 0.9 + 2.2 + 1.8;   // attack + hold + release, as below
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
  amp.connect(master);
  envelope(amp, t0, gain, 0.9, 2.2, 1.8);
  for (const node of [osc, lfo]) { node.start(t0); node.stop(end + 0.05); }
}

/** A thunderclap: a sharp crack, then a long rolling rumble. */
function thunder(at) {
  noise({ at, gain: 0.7, attack: 0.003, release: 0.3, type: 'highpass', freq: 1200 });
  noise({ at: at + 0.04, gain: 0.7, attack: 0.05, hold: 0.3, release: 2.2, type: 'lowpass', freq: 500, to: 50 });
  tone({ at, freq: 70, to: 35, gain: 0.4, attack: 0.01, release: 1.2 });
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

// One sound per tier, each themed on the tier's name like its effect.
const SOUNDS = {
  // A short heroic "da-da-DAAA!" on horns, with a cymbal hit on the last note.
  Heroic() {
    brass(67, 0, 0.1);
    brass(72, 0.16, 0.1);
    brass(76, 0.32, 0.7);
    noise({ at: 0.32, gain: 0.18, attack: 0.005, release: 0.6, type: 'highpass', freq: 5000 });
  },
  // Pages riffling, then a gentle lute-like phrase, like the start of a tale.
  Storied() {
    for (let i = 0; i < 9; i++) noise({ at: i * 0.045, gain: 0.07, attack: 0.004, release: 0.05, type: 'bandpass', freq: 3200, q: 1.5 });
    [64, 67, 72, 71, 67].forEach((n, i) =>
      tone({ at: 0.45 + i * 0.2, freq: note(n), type: 'triangle', gain: 0.1, attack: 0.005, release: 0.8 }));
  },
  // A storybook harp sweep up a five-note scale.
  Fabled() {
    [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28].forEach((step, i) =>
      tone({ at: i * 0.055, freq: note(72 + step), type: 'triangle', gain: 0.11, attack: 0.005, release: 1.3 }));
  },
  // A magic whoosh rising through a shimmering, wavering chord.
  Arcane() {
    noise({ gain: 0.14, attack: 0.6, release: 1, type: 'bandpass', freq: 300, to: 4000, q: 4 });
    [57, 64, 71, 74, 79].forEach((n, i) => {
      tone({ at: 0.15 + i * 0.09, freq: note(n), gain: 0.06, attack: 0.4, hold: 1.1, release: 1.5, vibrato: 4 });
      tone({ at: 0.15 + i * 0.09, freq: note(n) * 1.005, gain: 0.05, attack: 0.4, hold: 1.1, release: 1.5 });
    });
  },
  // A spell being cast: a wind-chime glissando, then a soft shimmering chord.
  Enchanted() {
    [79, 81, 84, 86, 88, 91, 93, 96].forEach((n, i) => bell(note(n), i * 0.08, 0.05, 1.8));
    [72, 76, 79, 83].forEach(n => tone({ at: 0.6, freq: note(n), gain: 0.04, attack: 0.5, hold: 0.8, release: 1.4, vibrato: 3 }));
  },
  // Twinkling chimes, high and scattered like stars.
  Celestial() {
    const scale = [0, 2, 4, 7, 9];
    for (let i = 0; i < 11; i++) {
      const n = 84 + scale[Math.floor(Math.random() * 5)] + (Math.random() < 0.3 ? 12 : 0);
      bell(note(n), i * 0.17 + Math.random() * 0.08, 0.07, 2.4);
    }
  },
  // Not of this world: a breathy wind and a slow, floating, wavering chord.
  Ethereal() {
    noise({ gain: 0.06, attack: 1, hold: 1.2, release: 1.6, type: 'highpass', freq: 2500 });
    [67, 74, 79, 83, 86].forEach((n, i) =>
      tone({ at: i * 0.25, freq: note(n), gain: 0.045, attack: 1, hold: 1.2, release: 2, vibrato: 2.5 }));
  },
  // Stone grinding open, then an ancient gong.
  Relic() {
    noise({ gain: 0.4, attack: 0.15, hold: 0.5, release: 0.8, type: 'lowpass', freq: 160 });
    noise({ gain: 0.08, attack: 0.1, hold: 0.4, release: 0.5, type: 'bandpass', freq: 900, q: 2 });
    bell(note(40), 0.55, 0.3, 4.5);
    bell(note(52), 0.57, 0.12, 3);
  },
  // Raised on high: a chord that rises up, a choir answers, and a bright bell rings.
  Exalted() {
    for (const [from, to] of [[48, 60], [55, 67], [60, 72]]) {
      tone({ freq: note(from), to: note(to), type: 'sawtooth', gain: 0.06, attack: 0.3, hold: 0.9, release: 0.6, filter: 1400 });
    }
    [60, 64, 67, 72].forEach(n => voice(n, 1.1, 0.045));
    bell(note(84), 1.2, 0.08, 2.5);
    timpani(1.1, 0.4);
  },
  // A royal fanfare: "ta-ta-ta TAAA!", then a full held chord over timpani.
  Legendary() {
    brass(67, 0, 0.07);
    brass(67, 0.14, 0.07);
    brass(67, 0.28, 0.07);
    brass(72, 0.42, 0.45);
    timpani(0.42);
    [60, 72, 76, 79, 84].forEach(n => brass(n, 1.05, 1.3, 0.08));
    timpani(1.05, 0.6);
    timpani(1.25, 0.4);
    noise({ at: 1.05, gain: 0.15, attack: 0.005, release: 1.5, type: 'highpass', freq: 5000 });
  },
  // A falling giant: a deepening whoosh, then a colossal stone impact and a long rumble.
  Titanic() {
    noise({ gain: 0.2, attack: 0.4, release: 0.15, type: 'bandpass', freq: 400, to: 140, q: 2 });
    tone({ at: 0.5, freq: 80, to: 22, gain: 0.85, attack: 0.005, release: 2 });
    noise({ at: 0.5, gain: 0.7, attack: 0.003, release: 0.4, type: 'lowpass', freq: 2500, to: 300 });
    noise({ at: 0.55, gain: 0.4, attack: 0.1, hold: 1, release: 1.8, type: 'lowpass', freq: 140 });
    for (let i = 0; i < 6; i++) noise({ at: 0.7 + i * 0.13 + Math.random() * 0.08, gain: 0.12, attack: 0.003, release: 0.12, type: 'bandpass', freq: 900, q: 3 });
    timpani(0.5, 0.7);
  },
  // The dawn of time: a huge boom, a long earthquake rumble, and a rising primeval drone.
  Primordial() {
    tone({ freq: 95, to: 26, gain: 0.8, attack: 0.01, release: 2.4 });
    noise({ gain: 0.6, attack: 0.005, release: 1.6, type: 'lowpass', freq: 1500, to: 70 });
    noise({ at: 0.4, gain: 0.35, attack: 0.6, hold: 2.2, release: 1.8, type: 'lowpass', freq: 120 });
    tone({ at: 0.7, freq: note(33), to: note(45), type: 'sawtooth', gain: 0.12, attack: 1.4, hold: 1.4, release: 1.6, filter: 500 });
    tone({ at: 0.7, freq: note(40), to: note(52), type: 'sawtooth', gain: 0.08, attack: 1.4, hold: 1.4, release: 1.6, filter: 500 });
  },
  // The gods arrive: thunder with each lightning strike, then a heavenly choir and bells.
  Mythic() {
    MYTHIC_STRIKES.forEach(ms => thunder(ms / 1000));
    const heaven = MYTHIC_HEAVEN / 1000;   // the choir starts as the storm breaks
    [36, 48, 55, 60, 64, 67, 72, 76, 79].forEach(n => voice(n, heaven, 0.055));
    [84, 88, 91, 96, 100].forEach((n, i) => bell(note(n), heaven + 0.2 + i * 0.22, 0.07, 2.8));
    timpani(heaven, 0.7);
    timpani(heaven + 0.25, 0.5);
  },
  // A funeral bell tolls twice over a low hum.
  Doomed() {
    bell(note(43), 0, 0.3, 3.5);
    bell(note(43), 1.6, 0.26, 3.5);
    tone({ freq: note(31), gain: 0.12, attack: 0.5, hold: 2, release: 1.5 });
  },
  // A ghost's wail: a wavering "oooOOooo" that rises and falls, and a cold draught.
  Haunted() {
    tone({ freq: 520, to: 880, gain: 0.08, attack: 0.4, hold: 0.3, release: 0.6, vibrato: 18 });
    tone({ at: 1, freq: 880, to: 430, gain: 0.08, attack: 0.1, hold: 0.4, release: 1.2, vibrato: 18 });
    noise({ gain: 0.06, attack: 0.8, hold: 1, release: 1.2, type: 'bandpass', freq: 600, to: 1400, q: 5 });
  },
  // A sour, wavering, sinking drone and a ghostly whisper.
  Cursed() {
    tone({ freq: 233, to: 175, gain: 0.08, attack: 0.4, hold: 1.4, release: 1.2, vibrato: 14 });
    tone({ freq: 330, to: 247, gain: 0.07, attack: 0.5, hold: 1.3, release: 1.2, vibrato: 11 });
    noise({ gain: 0.07, attack: 0.6, hold: 0.8, release: 1.2, type: 'bandpass', freq: 2600, to: 800, q: 9 });
  },
  // The deep sea: a dark underwater drone and a lonely sonar ping with its echo.
  Abyssal() {
    tone({ freq: 46, gain: 0.3, attack: 1, hold: 1.5, release: 1.5 });
    noise({ gain: 0.12, attack: 1, hold: 1.5, release: 1.5, type: 'lowpass', freq: 280 });
    for (const at of [0.6, 1.9]) {
      tone({ at, freq: 1180, gain: 0.1, attack: 0.005, release: 1 });
      tone({ at: at + 0.4, freq: 1180, gain: 0.04, attack: 0.005, release: 1 });
    }
  },
  // Abandoned: a lone, distant bell tolls once over an empty wind.
  Forsaken() {
    noise({ gain: 0.08, attack: 1, hold: 1.5, release: 2, type: 'bandpass', freq: 500, to: 300, q: 3 });
    bell(note(38), 0.4, 0.16, 5);
  },
  // Everything falls away: one long tone sinking into nothing.
  Oblivion() {
    tone({ freq: 700, to: 28, type: 'triangle', gain: 0.2, attack: 0.05, hold: 0.2, release: 3.4 });
    noise({ gain: 0.18, attack: 0.1, release: 3.4, type: 'lowpass', freq: 3000, to: 50 });
  },
};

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
  }
});
updateSoundButton();
