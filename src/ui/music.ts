import { audioContext } from './sound';

/**
 * 배경음악: 음원 파일 없이 브라우저에서 실시간으로 만드는 경쾌한 캐주얼 게임 음악.
 * - 우리가 직접 만든 코드이므로 저작권·라이선스 문제가 없다 (외부 곡·녹음 사용 안 함)
 * - 124 BPM, C장조 C → Am → F → G 진행. 통통 튀는 베이스, 마림바 멜로디, 철금(글로켄슈필)·탬버린, 가벼운 박자 소리
 * - 멜로디는 4마디 악구를 만들어 한 번 반복(귀에 붙게)한 뒤 새 악구로 넘어가 질리지 않게 한다
 * - 16마디마다 드럼이 빠지는 쉬는 구간이 있어 대국 중 집중을 덜 방해한다
 * - 작은 볼륨, 효과음과 따로 켜고 끌 수 있음. 화면을 떠나면 멈춘다
 */

const BPM = 124;
const BEAT = 60 / BPM;
const STEP = BEAT / 2; // 8분음표
const BAR = BEAT * 4;
const VOLUME = 0.1;

// 한 마디에 화음 하나: C → Am → F → G. [베이스 근음, 화음 구성음...] (MIDI 음 번호)
const CHORDS = [
  { root: 36, tones: [60, 64, 67] },
  { root: 45, tones: [60, 64, 69] },
  { root: 41, tones: [60, 65, 69] },
  { root: 43, tones: [62, 67, 71] },
];
// 멜로디용 C 5음계 (도 레 미 솔 라), 두 옥타브
const PENTA = [72, 74, 76, 79, 81, 84, 86, 88, 91];
// 한 마디 리듬 모양 (8분음표 8칸 중 소리 나는 자리)
const RHYTHMS = [
  [0, 1, 2, 3, 4, 6],
  [0, 1, 2, 4, 5, 6, 7],
  [0, 2, 3, 4, 6, 7],
  [0, 1, 3, 4, 5, 6],
  [0, 2, 3, 5, 6, 7],
];

const freq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

let enabled = (() => {
  try {
    return localStorage.getItem('hbs.bgm') !== 'off';
  } catch {
    return true;
  }
})();
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let nextBarTime = 0;
let bar = 0;
let phrase: { step: number; note: number; len: number }[][] = [];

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
  // 날카로운 고음만 살짝 깎고, 짧은 메아리로 공간감
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 7000;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3;
  const delay = ctx.createDelay(2);
  delay.delayTime.value = STEP * 3; // 점8분 메아리
  const feedback = ctx.createGain();
  feedback.gain.value = 0.18;
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  m.connect(lowpass).connect(comp).connect(ctx.destination);
  m.connect(delay);
  delay.connect(feedback).connect(delay);
  delay.connect(wet).connect(lowpass);
  noiseBuf = makeNoise(ctx);
  return m;
}

function makeNoise(ctx: BaseAudioContext): AudioBuffer {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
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
  phrase = [];
  for (let t = 0.1; t < seconds; t += BAR) scheduleBar(ctx, out, t);
  return ctx.startRendering();
}

/** 소리 하나: 파형·음높이·크기·길이(빠르게 붙고 지수로 사라짐) */
function tone(ctx: BaseAudioContext, out: AudioNode, type: OscillatorType, f: number, t: number, vol: number, decay: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0005, t + decay);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + decay + 0.02);
}

/** 마림바: 기본음 + 빨리 사라지는 높은 배음(나무 두드리는 느낌) */
function marimba(ctx: BaseAudioContext, out: AudioNode, note: number, t: number, len: number, vol = 0.32) {
  tone(ctx, out, 'sine', freq(note), t, vol, Math.min(0.9, 0.25 + len * 0.25));
  tone(ctx, out, 'sine', freq(note) * 4, t, vol * 0.18, 0.06);
}

/** 통통 튀는 베이스 */
function bass(ctx: BaseAudioContext, out: AudioNode, note: number, t: number) {
  tone(ctx, out, 'triangle', freq(note), t, 0.5, STEP * 0.9);
  tone(ctx, out, 'sine', freq(note), t, 0.35, STEP * 1.2);
}

/** 짧게 끊는 화음(엇박 '짠') */
function stab(ctx: BaseAudioContext, out: AudioNode, notes: number[], t: number) {
  for (const n of notes) tone(ctx, out, 'triangle', freq(n), t, 0.07, 0.16);
}

/** 글로켄슈필(철금): 맑게 '띵' — 기본음 + 금속성의 비정수 배음 */
function glock(ctx: BaseAudioContext, out: AudioNode, note: number, t: number, vol = 0.12) {
  const f = freq(note);
  tone(ctx, out, 'sine', f, t, vol, 0.9);
  tone(ctx, out, 'sine', f * 2.76, t, vol * 0.35, 0.35);
  tone(ctx, out, 'sine', f * 5.4, t, vol * 0.15, 0.12);
}

/** 탬버린: 찰랑거리는 금속 징글 (높은 대역 노이즈 + 짧은 고음 울림) */
function jingle(ctx: BaseAudioContext, out: AudioNode, t: number, vol: number) {
  noise(ctx, out, t, vol, 0.09, 'bandpass', 9500);
  noise(ctx, out, t + 0.012, vol * 0.6, 0.07, 'bandpass', 7200);
  for (const f of [5200, 6900]) tone(ctx, out, 'square', f, t, vol * 0.05, 0.05);
}

function kick(ctx: BaseAudioContext, out: AudioNode, t: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
  g.gain.setValueAtTime(0.55, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.22);
}

/** 노이즈 소리: 박수(clap)·하이햇·셰이커 */
function noise(ctx: BaseAudioContext, out: AudioNode, t: number, vol: number, decay: number, type: BiquadFilterType, f: number) {
  if (!noiseBuf) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filt = ctx.createBiquadFilter();
  filt.type = type;
  filt.frequency.value = f;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0005, t + decay);
  src.connect(filt).connect(g).connect(out);
  src.start(t, Math.random() * 0.3);
  src.stop(t + decay + 0.02);
}

/** 4마디 멜로디 악구 만들기: 센박엔 화음 구성음, 나머지는 옆 음으로 걸어가 노래처럼 */
function makePhrase(): { step: number; note: number; len: number }[][] {
  let idx = 2 + Math.floor(Math.random() * 3);
  const out: { step: number; note: number; len: number }[][] = [];
  for (let b = 0; b < 4; b++) {
    const chord = CHORDS[b];
    // 마지막 마디는 숨 쉬게 음을 줄인다
    const rhythm = b === 3 ? [0, 2, 4] : RHYTHMS[Math.floor(Math.random() * RHYTHMS.length)];
    const notes: { step: number; note: number; len: number }[] = [];
    rhythm.forEach((step, i) => {
      if (step % 4 === 0) {
        // 센박: 지금 위치에서 가장 가까운 화음 구성음
        const pcs = chord.tones.map((n) => n % 12);
        let best = idx;
        for (let d = 0; d < PENTA.length; d++) {
          for (const c of [idx - d, idx + d]) {
            if (c >= 0 && c < PENTA.length && pcs.includes(PENTA[c] % 12)) {
              best = c;
              d = PENTA.length;
              break;
            }
          }
        }
        idx = best;
      } else {
        idx = Math.max(0, Math.min(PENTA.length - 1, idx + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.75 ? 1 : 2)));
      }
      const nextStep = rhythm[i + 1] ?? 8;
      notes.push({ step, note: PENTA[idx], len: nextStep - step });
    });
    out.push(notes);
  }
  return out;
}

function scheduleBar(ctx: BaseAudioContext, out: AudioNode, t: number) {
  const pos = bar % 16; // 16마디 한 바퀴
  const chord = CHORDS[bar % 4];
  // 8마디마다 새 악구: 앞 4마디 만들고 뒤 4마디에서 한 번 반복
  if (bar % 8 === 0 || phrase.length === 0) phrase = makePhrase();
  const rest = pos >= 12; // 마지막 4마디는 드럼을 빼고 가볍게
  const melodyOn = pos >= 2; // 처음 2마디는 반주만으로 시작

  for (let i = 0; i < 8; i++) {
    const at = t + i * STEP;
    // 베이스: 근음 → 옥타브 위로 통통 (1, 2&, 3, 4&)
    if (i === 0 || i === 4) bass(ctx, out, chord.root, at);
    if (i === 3 || i === 7) bass(ctx, out, chord.root + 12, at);
    if ((i === 6 || i === 1) && !rest) bass(ctx, out, chord.root + 7, at);
    // 엇박마다 짧은 화음
    if (i % 2 === 1) stab(ctx, out, chord.tones, at);
    if (!rest) {
      if (i === 0 || i === 4) kick(ctx, out, at);
      if (i === 2 || i === 6) noise(ctx, out, at, 0.22, 0.12, 'bandpass', 1800);
      noise(ctx, out, at, i % 2 ? 0.09 : 0.05, 0.04, 'highpass', 7000);
      noise(ctx, out, at + STEP / 2, 0.035, 0.03, 'highpass', 8000); // 16분 셰이커로 들썩임
      if (i % 2 === 1) jingle(ctx, out, at, i === 3 || i === 7 ? 0.12 : 0.07); // 엇박 탬버린
    } else if (i % 2 === 1) {
      noise(ctx, out, at, 0.05, 0.05, 'highpass', 6000);
    }
  }
  if (melodyOn) {
    for (const n of phrase[pos % 4]) marimba(ctx, out, n.note, t + n.step * STEP, n.len * STEP);
    // 반복되는 뒤 4마디에선 철금이 센박 음을 한 옥타브 위에서 겹쳐 반짝이게
    if (bar % 8 >= 4) for (const n of phrase[pos % 4]) if (n.step % 2 === 0) glock(ctx, out, n.note + 12, t + n.step * STEP);
  } else {
    // 시작 2마디: 철금이 화음을 굴려 올라가며 문을 연다
    chord.tones.forEach((n, k) => glock(ctx, out, n + 12, t + (k * 2 + 1) * STEP, 0.09));
  }
  // 쉬는 구간에도 철금 화음 굴림으로 반짝임을 남긴다
  if (rest) chord.tones.forEach((n, k) => glock(ctx, out, n + 24, t + (4 + k) * STEP, 0.05));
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
