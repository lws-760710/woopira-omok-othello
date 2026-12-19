import { audioContext } from './sound';

/**
 * 배경음악: 음원 파일 없이 브라우저에서 실시간으로 만드는 잔잔한 앰비언트 음악.
 * - 우리가 직접 만든 코드이므로 저작권·라이선스 문제가 없다 (외부 곡·녹음 사용 안 함)
 * - 같은 화음 진행 위에 5음계 멜로디가 매번 무작위로 흘러서 반복감이 적다
 * - 작은 볼륨, 효과음과 따로 켜고 끌 수 있음. 화면을 떠나면 멈춘다
 */

const BPM = 64;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const VOLUME = 0.05;

// C장조: Cmaj7 → Am7 → Fmaj7 → G6 (각 2마디). 숫자는 MIDI 음 번호
const CHORDS = [
  [48, 55, 59, 64],
  [45, 52, 55, 60],
  [41, 48, 52, 57],
  [43, 50, 52, 59],
];
// 멜로디용 C 5음계 (도 레 미 솔 라)
const PENTA = [72, 74, 76, 79, 81, 84, 86, 88];

const freq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

let enabled = (() => {
  try {
    return localStorage.getItem('hbs.bgm') !== 'off';
  } catch {
    return true;
  }
})();
let master: GainNode | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let nextBarTime = 0;
let bar = 0;
let lastNote = 2;

export function isMusicOn() {
  return enabled;
}

export function setMusicOn(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem('hbs.bgm', on ? 'on' : 'off');
  } catch {
    // 무시
  }
  if (on) startMusic();
  else stopMusic();
}

function buildGraph(ctx: BaseAudioContext): GainNode {
  const m = ctx.createGain();
  m.gain.value = 0;
  // 부드럽게: 고음 깎기 + 약한 메아리
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 2200;
  const delay = ctx.createDelay(2);
  delay.delayTime.value = BEAT * 0.75;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.28;
  m.connect(lowpass);
  lowpass.connect(ctx.destination);
  lowpass.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(ctx.destination);
  return m;
}

function setupGraph(ctx: AudioContext) {
  master ??= buildGraph(ctx);
  return master;
}

/** 미리 듣기·테스트용: 주어진 길이만큼 음악을 오프라인으로 만들어 돌려준다 */
export async function renderMusicPreview(seconds: number, sampleRate = 44100): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const out = buildGraph(ctx);
  out.gain.value = VOLUME * 4; // 미리 듣기는 조금 크게
  bar = 0;
  for (let t = 0.1; t < seconds; t += BAR) scheduleBar(ctx, out, t);
  return ctx.startRendering();
}

function pad(ctx: BaseAudioContext, out: AudioNode, notes: number[], t: number, dur: number) {
  for (const n of notes) {
    for (const [type, detune, vol] of [
      ['sine', 0, 0.22],
      ['triangle', 6, 0.08],
    ] as const) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = freq(n);
      o.detune.value = detune;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 1.2);
      g.gain.setValueAtTime(vol, t + dur - 1);
      g.gain.linearRampToValueAtTime(0, t + dur + 0.8);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + dur + 1);
    }
  }
}

function bell(ctx: BaseAudioContext, out: AudioNode, note: number, t: number) {
  // 전자피아노 느낌: 기본음 + 옅은 배음, 천천히 사라짐
  for (const [mult, vol] of [
    [1, 0.35],
    [2, 0.06],
  ]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq(note) * mult;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 2.4);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 2.5);
  }
}

function scheduleBar(ctx: BaseAudioContext, out: AudioNode, t: number) {
  const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];
  if (bar % 2 === 0) pad(ctx, out, chord, t, BAR * 2);
  // 한 마디 8분음표 자리 중 몇 군데에만 멜로디 (조용히, 듬성듬성)
  for (let i = 0; i < 8; i++) {
    if (Math.random() < (i % 2 === 0 ? 0.32 : 0.12)) {
      // 바로 옆 음으로 주로 움직여 노래처럼 들리게
      lastNote = Math.max(0, Math.min(PENTA.length - 1, lastNote + Math.round((Math.random() - 0.5) * 3)));
      bell(ctx, out, PENTA[lastNote], t + i * (BEAT / 2));
    }
  }
  bar++;
}

/** 사용자가 화면을 한 번 누른 뒤에 불러야 소리가 난다 (브라우저 자동재생 정책) */
export function startMusic() {
  if (!enabled || timer) return;
  const ctx = audioContext();
  if (!ctx) return;
  void ctx.resume();
  const out = setupGraph(ctx);
  out.gain.cancelScheduledValues(ctx.currentTime);
  out.gain.setTargetAtTime(VOLUME, ctx.currentTime, 1.5);
  nextBarTime = ctx.currentTime + 0.3;
  timer = setInterval(() => {
    while (nextBarTime < ctx.currentTime + 1.5) {
      scheduleBar(ctx, out, nextBarTime);
      nextBarTime += BAR;
    }
  }, 300);
}

export function stopMusic() {
  if (timer) clearInterval(timer);
  timer = null;
  const ctx = audioContext();
  if (ctx && master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
}

/** 첫 터치에 시작, 다른 앱으로 가면 멈춤 */
export function setupMusic() {
  if (typeof window === 'undefined') return;
  const kick = () => {
    if (enabled) startMusic();
  };
  window.addEventListener('pointerdown', kick, { once: true });
  window.addEventListener('keydown', kick, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') stopMusic();
    else if (enabled) startMusic();
  });
}
