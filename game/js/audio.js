// Emberfall Vale — synthesized music and sound effects (WebAudio, no files).
// A slow ember-lit arpeggio loops under the valley; every action has a voice.

const ValeAudio = {
  ctx: null,
  master: null,
  musicTimer: null,
  step: 0,
  muted: false,
};

// A minor valley progression: Am - F - C - G, one chord per bar.
const MUSIC_CHORDS = [
  [220.0, 261.63, 329.63, 440.0],
  [174.61, 220.0, 261.63, 349.23],
  [196.0, 261.63, 329.63, 392.0],
  [196.0, 246.94, 293.66, 392.0],
];

function startValeAudio() {
  if (ValeAudio.ctx) {
    if (ValeAudio.ctx.state === 'suspended') ValeAudio.ctx.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  ValeAudio.ctx = new AudioCtor();
  ValeAudio.master = ValeAudio.ctx.createGain();
  ValeAudio.master.gain.value = 0.5;
  ValeAudio.master.connect(ValeAudio.ctx.destination);
  ValeAudio.musicTimer = setInterval(scheduleMusicBar, 2100);
  scheduleMusicBar();
}

function toggleValeMute() {
  ValeAudio.muted = !ValeAudio.muted;
  if (ValeAudio.master) ValeAudio.master.gain.value = ValeAudio.muted ? 0 : 0.5;
  return ValeAudio.muted;
}

// One bar: a soft pad chord plus a wandering plucked arpeggio.
function scheduleMusicBar() {
  if (!ValeAudio.ctx || ValeAudio.muted) return;
  const ctx = ValeAudio.ctx;
  const chord = MUSIC_CHORDS[Math.floor(ValeAudio.step / 8) % MUSIC_CHORDS.length];
  const barStart = ctx.currentTime + 0.05;
  for (const freq of chord) {
    playTone(freq / 2, barStart, 2.3, 'triangle', 0.045); // pad root warmth
  }
  const pattern = [0, 2, 1, 3, 2, 1, 2, 3];
  pattern.forEach((noteIndex, i) => {
    const freq = chord[noteIndex] * (i === 7 ? 2 : 1);
    playTone(freq, barStart + i * 0.26, 0.55, 'sine', 0.075);
  });
  ValeAudio.step += 8;
}

function playTone(freq, startAt, duration, wave, volume, slideTo) {
  if (!ValeAudio.ctx) return;
  const ctx = ValeAudio.ctx;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave || 'sine';
  osc.frequency.setValueAtTime(freq, startAt);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, startAt + duration);
  gain.gain.setValueAtTime(0, startAt);
  gain.gain.linearRampToValueAtTime(volume, startAt + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain).connect(ValeAudio.master);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.05);
}

function playNoiseBurst(duration, volume, filterFreq) {
  if (!ValeAudio.ctx) return;
  const ctx = ValeAudio.ctx;
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq || 900;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(ValeAudio.master);
  source.start();
}

function sfxSwordSwing() { playNoiseBurst(0.14, 0.16, 2400); }
function sfxBowShot() { playNoiseBurst(0.1, 0.12, 1500); }
function sfxHitFlesh() {
  if (!ValeAudio.ctx) return;
  playTone(150, ValeAudio.ctx.currentTime, 0.12, 'square', 0.07, 70);
  playNoiseBurst(0.08, 0.1, 700);
}
function sfxPlayerHurt() {
  if (!ValeAudio.ctx) return;
  playTone(320, ValeAudio.ctx.currentTime, 0.2, 'sawtooth', 0.06, 160);
}
function sfxPickupShard() {
  if (!ValeAudio.ctx) return;
  const t = ValeAudio.ctx.currentTime;
  playTone(880, t, 0.18, 'sine', 0.09);
  playTone(1318, t + 0.07, 0.26, 'sine', 0.09);
}
function sfxChestOpen() {
  if (!ValeAudio.ctx) return;
  const t = ValeAudio.ctx.currentTime;
  [523, 659, 784].forEach((f, i) => playTone(f, t + i * 0.09, 0.3, 'triangle', 0.1));
}
function sfxQuestComplete() {
  if (!ValeAudio.ctx) return;
  const t = ValeAudio.ctx.currentTime;
  [440, 554, 659, 880].forEach((f, i) => playTone(f, t + i * 0.13, 0.5, 'triangle', 0.11));
}
function sfxLevelUp() {
  if (!ValeAudio.ctx) return;
  const t = ValeAudio.ctx.currentTime;
  [392, 523, 659, 784, 1046].forEach((f, i) => playTone(f, t + i * 0.1, 0.55, 'sine', 0.11));
}
function sfxMountCall() {
  if (!ValeAudio.ctx) return;
  const t = ValeAudio.ctx.currentTime;
  playTone(660, t, 0.22, 'triangle', 0.1, 990);
  playTone(990, t + 0.16, 0.3, 'triangle', 0.1, 1320);
}
function sfxVistaClaimed() {
  if (!ValeAudio.ctx) return;
  const t = ValeAudio.ctx.currentTime;
  [659, 880, 1108].forEach((f, i) => playTone(f, t + i * 0.16, 0.7, 'sine', 0.09));
}
function sfxBossRoar() {
  if (!ValeAudio.ctx) return;
  const t = ValeAudio.ctx.currentTime;
  playTone(98, t, 1.1, 'sawtooth', 0.16, 55);
  playTone(147, t + 0.1, 0.9, 'square', 0.07, 73);
  playNoiseBurst(0.7, 0.12, 300);
}
function sfxDash() { playNoiseBurst(0.18, 0.1, 1100); }
function sfxDialogueBlip() {
  if (!ValeAudio.ctx) return;
  playTone(740 + Math.random() * 120, ValeAudio.ctx.currentTime, 0.07, 'sine', 0.045);
}
