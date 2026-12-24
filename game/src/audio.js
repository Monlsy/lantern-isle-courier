// Lantern Isle Courier — all sound is synthesized with WebAudio, no audio files.
// A soft plucked-pentatonic loop, harbour birds, and little UI/delivery chimes.

let actx = null;
let master = null;
let musicTimer = 0;
let muted = false;
let started = false;

const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25]; // C major pentatonic-ish
const CHORDS = [
  [130.81, 196.0, 261.63],   // C
  [110.0, 164.81, 220.0],    // Am
  [87.31, 130.81, 174.61],   // F
  [98.0, 146.83, 196.0],     // G
];

function audioStart() {
  if (started) { if (actx && actx.state === 'suspended') actx.resume(); return; }
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = actx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(actx.destination);
  started = true;
  scheduleMusic();
}

function audioToggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
function audioMuted() { return muted; }

function tone(freq, t0, dur, type, vol, glideTo) {
  if (!actx) return;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noise(t0, dur, vol, filterFreq) {
  if (!actx) return;
  const len = Math.max(1, Math.floor(actx.sampleRate * dur));
  const buf = actx.createBuffer(1, len, actx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = actx.createBufferSource(); src.buffer = buf;
  const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq;
  const g = actx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t0);
}

let bar = 0;
function scheduleMusic() {
  if (!actx) return;
  const step = () => {
    if (!actx) return;
    const t = actx.currentTime + 0.06;
    const chord = CHORDS[bar % CHORDS.length];
    // warm pad
    for (const f of chord) tone(f, t, 3.6, 'sine', 0.045);
    tone(chord[0] / 2, t, 3.6, 'triangle', 0.05);
    // plucked melody: a few notes per bar, seeded-feeling pattern
    const notes = [0, 2, 4, 3, 5, 4, 2, 1];
    for (let i = 0; i < 8; i++) {
      if ((bar * 3 + i * 5) % 7 === 3) continue; // breathing room
      const idx = notes[(i + bar) % notes.length] + (bar % 2);
      tone(SCALE[Math.min(SCALE.length - 1, idx)], t + i * 0.42, 0.55, 'triangle', 0.075);
    }
    // occasional harbour bird
    if (bar % 3 === 1) {
      const bt = t + 1.2 + (bar % 5) * 0.3;
      tone(2400, bt, 0.16, 'sine', 0.02, 3100);
      tone(2600, bt + 0.22, 0.14, 'sine', 0.016, 2000);
    }
    bar++;
    musicTimer = setTimeout(step, 3360);
  };
  step();
}

function sfx(name) {
  if (!actx || muted) return;
  const t = actx.currentTime + 0.01;
  switch (name) {
    case 'pickup':
      tone(523.25, t, 0.18, 'triangle', 0.14);
      tone(783.99, t + 0.09, 0.24, 'triangle', 0.14);
      break;
    case 'deliver':
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.1, 0.4, 'triangle', 0.15));
      noise(t, 0.25, 0.03, 6000);
      break;
    case 'coin':
      tone(1318.5, t, 0.12, 'square', 0.045);
      tone(1760, t + 0.07, 0.22, 'square', 0.04);
      break;
    case 'stamp':
      [880, 1108.7, 1318.5].forEach((f, i) => tone(f, t + i * 0.07, 0.3, 'sine', 0.13));
      break;
    case 'mount': noise(t, 0.12, 0.06, 900); tone(330, t, 0.15, 'triangle', 0.08); break;
    case 'dismount': noise(t, 0.1, 0.05, 700); break;
    case 'splash': noise(t, 0.4, 0.09, 1400); break;
    case 'bell':
      tone(1567.98, t, 0.7, 'sine', 0.1);
      tone(2093, t, 0.5, 'sine', 0.05);
      break;
    case 'talk': tone(660, t, 0.09, 'sine', 0.07); tone(880, t + 0.08, 0.1, 'sine', 0.06); break;
    case 'step': noise(t, 0.05, 0.018, 500); break;
    case 'achieve':
      [392, 523.25, 659.25, 783.99].forEach((f, i) => tone(f, t + i * 0.12, 0.5, 'sine', 0.12));
      break;
    case 'click': tone(740, t, 0.06, 'triangle', 0.08); break;
  }
}
