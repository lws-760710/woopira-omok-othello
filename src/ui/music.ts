import { audioContext } from './sound';

/**
 * 배경음악: 음원 파일 없이 브라우저에서 실시간으로 만드는 경쾌한 캐주얼 게임 음악.
 * - 우리가 직접 만든 코드이므로 저작권·라이선스 문제가 없다 (외부 곡·녹음 사용 안 함)
 * - 곡이 둘: 로비·오목은 "나무 정원"(C장조 124 BPM, 마림바·철금),
 *   리버시는 "초록 섬"(F장조 132 BPM, 스틸드럼·우쿨렐레 느낌의 퉁김, 칼립소 리듬)
 * - 한 곡은 A(주제) → A'(주제+장식) → B(다른 화음 진행·다른 악기) → 브리지(드럼 빠지고 화음 굴림, 끝에 북 몰아치기)
 *   구간으로 흐르고, 한 바퀴 돌 때마다 멜로디를 새로 만들어 단조롭지 않게 한다
 * - 작은 볼륨, 효과음과 따로 켜고 끌 수 있음. 화면을 떠나면 멈춘다
 */

export type MusicTheme = 'omok' | 'reversi';
const VOLUME = 0.1;

type Lead = 'marimba' | 'glock' | 'steel' | 'pluck';
type Drums = 'full' | 'light' | 'none';
interface Chord {
  root: number;
  tones: number[];
}
interface Section {
  bars: Chord[];
  lead: Lead;
  /** 멜로디를 한 옥타브 위에서 겹칠 악기 */
  double?: Lead;
  drums: Drums;
  /** 화음을 8분음표로 굴리는 반주 */
  arp?: boolean;
  /** 마지막 마디에 북을 몰아쳐 다음 구간으로 */
  fill?: boolean;
}
interface Song {
  bpm: number;
  /** 멜로디에 쓰는 5음계 (두 옥타브) */
  scale: number[];
  /** 엇박 화음 악기 */
  comp: 'stab' | 'pluck';
  /** 칼립소처럼 베이스를 엇박에 당겨 치기 */
  calypso: boolean;
  sections: Section[];
}

const ch = (root: number, ...tones: number[]): Chord => ({ root, tones });
// C장조 화음
const C = ch(36, 60, 64, 67), Am = ch(45, 60, 64, 69), F = ch(41, 60, 65, 69), G = ch(43, 62, 67, 71);
const Dm = ch(38, 62, 65, 69), Em = ch(40, 64, 67, 71), E7 = ch(40, 64, 68, 71);
// F장조 화음
const Ff = ch(41, 65, 69, 72), Dmf = ch(38, 62, 65, 69), Bb = ch(46, 62, 65, 70), Cf = ch(36, 64, 67, 72);
const Gm = ch(43, 62, 67, 70), Amf = ch(45, 64, 69, 72), A7 = ch(45, 61, 64, 67);

const SONGS: Record<MusicTheme, Song> = {
  // 나무 정원: 로비·오목
  omok: {
    bpm: 124,
    scale: [72, 74, 76, 79, 81, 84, 86, 88, 91],
    comp: 'stab',
    calypso: false,
    sections: [
      { bars: [C, Am, F, G, C, Am, F, G], lead: 'marimba', drums: 'full' },
      { bars: [C, Am, F, G, C, Am, F, G], lead: 'marimba', double: 'glock', drums: 'full', fill: true },
      { bars: [F, G, Em, Am, Dm, G, C, E7], lead: 'glock', drums: 'light', arp: true },
      { bars: [F, G, Em, Am, Dm, Dm, G, G], lead: 'pluck', drums: 'none', arp: true, fill: true },
    ],
  },
  // 초록 섬: 리버시
  reversi: {
    bpm: 132,
    scale: [77, 79, 81, 84, 86, 89, 91, 93, 96],
    comp: 'pluck',
    calypso: true,
    sections: [
      { bars: [Ff, Dmf, Bb, Cf, Ff, Dmf, Bb, Cf], lead: 'steel', drums: 'full' },
      { bars: [Ff, Dmf, Bb, Cf, Ff, Dmf, Bb, Cf], lead: 'steel', double: 'glock', drums: 'full', fill: true },
      { bars: [Bb, Cf, Amf, Dmf, Gm, Cf, Ff, A7], lead: 'marimba', drums: 'light', arp: true },
      { bars: [Gm, Cf, Amf, Dmf, Bb, Bb, Cf, Cf], lead: 'pluck', drums: 'none', arp: true, fill: true },
    ],
  },
};

// 한 마디 리듬 모양 (8분음표 8칸 중 소리 나는 자리)
const RHYTHMS = [
  [0, 1, 2, 3, 4, 6],
  [0, 1, 2, 4, 5, 6, 7],
  [0, 2, 3, 4, 6, 7],
  [0, 1, 3, 4, 5, 6],
  [0, 2, 3, 5, 6, 7],
  [0, 3, 4, 6],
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
let theme: MusicTheme = 'omok';
let bar = 0; // 곡 안에서 몇 번째 마디인지
let phrases: Note[][][] = []; // 구간별 4마디 멜로디
type Note = { step: number; note: number; len: number };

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

/** 화면에 맞는 곡으로 바꾼다 (다음 마디부터, 곡 처음부터) */
export function setMusicTheme(t: MusicTheme) {
  if (t === theme) return;
  theme = t;
  bar = 0;
  phrases = [];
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
  delay.delayTime.value = 0.36;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.18;
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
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
export async function renderMusicPreview(seconds: number, sampleRate = 44100, which: MusicTheme = theme): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const out = buildGraph(ctx);
  out.gain.value = VOLUME * 4; // 미리 듣기는 조금 크게
  const prev = theme;
  theme = which;
  bar = 0;
  phrases = [];
  for (let t = 0.1; t < seconds; ) t += scheduleBar(ctx, out, t);
  theme = prev;
  bar = 0;
  phrases = [];
  return ctx.startRendering();
}

/** 소리 하나: 파형·음높이·크기·길이(빠르게 붙고 지수로 사라짐) */
function tone(ctx: BaseAudioContext, out: AudioNode, type: OscillatorType, f: number, t: number, vol: number, decay: number, bend = 1) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f * bend, t);
  if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0005, t + decay);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + decay + 0.02);
}

/** 멜로디 악기들 */
function play(ctx: BaseAudioContext, out: AudioNode, lead: Lead, note: number, t: number, len: number, step: number, vol = 1) {
  const f = freq(note);
  if (lead === 'marimba') {
    // 나무 두드리는 느낌: 기본음 + 빨리 사라지는 높은 배음
    tone(ctx, out, 'sine', f, t, 0.32 * vol, Math.min(0.9, 0.25 + len * step));
    tone(ctx, out, 'sine', f * 4, t, 0.06 * vol, 0.06);
  } else if (lead === 'glock') {
    // 철금: 맑은 '띵', 금속성의 비정수 배음
    tone(ctx, out, 'sine', f, t, 0.14 * vol, 0.9);
    tone(ctx, out, 'sine', f * 2.76, t, 0.05 * vol, 0.35);
    tone(ctx, out, 'sine', f * 5.4, t, 0.02 * vol, 0.12);
  } else if (lead === 'steel') {
    // 스틸드럼: 살짝 위에서 떨어지며 붙는 음 + 둥근 배음
    tone(ctx, out, 'sine', f, t, 0.26 * vol, Math.min(0.8, 0.3 + len * step), 1.03);
    tone(ctx, out, 'sine', f * 2, t, 0.1 * vol, 0.25, 1.03);
    tone(ctx, out, 'triangle', f * 3.01, t, 0.03 * vol, 0.1);
  } else {
    // 퉁기는 현(우쿨렐레 느낌)
    tone(ctx, out, 'triangle', f, t, 0.2 * vol, 0.35);
    tone(ctx, out, 'sawtooth', f, t, 0.025 * vol, 0.08);
  }
}

/** 통통 튀는 베이스 */
function bass(ctx: BaseAudioContext, out: AudioNode, note: number, t: number, step: number) {
  tone(ctx, out, 'triangle', freq(note), t, 0.5, step * 0.9);
  tone(ctx, out, 'sine', freq(note), t, 0.35, step * 1.2);
}

function kick(ctx: BaseAudioContext, out: AudioNode, t: number, vol = 0.55) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.22);
}

/** 노이즈 소리: 박수·하이햇·셰이커·탬버린 */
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

function jingle(ctx: BaseAudioContext, out: AudioNode, t: number, vol: number) {
  noise(ctx, out, t, vol, 0.09, 'bandpass', 9500);
  noise(ctx, out, t + 0.012, vol * 0.6, 0.07, 'bandpass', 7200);
}

/** 4마디 멜로디 악구: 센박엔 화음 구성음, 나머지는 옆 음으로 걸어가 노래처럼 */
function makePhrase(scale: number[], bars: Chord[]): Note[][] {
  let idx = 2 + Math.floor(Math.random() * 3);
  return bars.slice(0, 4).map((chord, b) => {
    const rhythm = b === 3 ? [0, 2, 4] : RHYTHMS[Math.floor(Math.random() * RHYTHMS.length)];
    const pcs = chord.tones.map((n) => n % 12);
    return rhythm.map((step, i) => {
      if (step % 4 === 0) {
        // 센박: 지금 위치에서 가장 가까운 화음 구성음 (없으면 그대로)
        for (let d = 0; d < scale.length; d++) {
          const hit = [idx - d, idx + d].find((c) => c >= 0 && c < scale.length && pcs.includes(scale[c] % 12));
          if (hit !== undefined) {
            idx = hit;
            break;
          }
        }
      } else {
        idx = Math.max(0, Math.min(scale.length - 1, idx + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.75 ? 1 : 2)));
      }
      return { step, note: scale[idx], len: (rhythm[i + 1] ?? 8) - step };
    });
  });
}

/** 한 마디를 예약하고 그 마디의 길이(초)를 돌려준다 */
function scheduleBar(ctx: BaseAudioContext, out: AudioNode, t: number): number {
  const song = SONGS[theme];
  const step = 60 / song.bpm / 2; // 8분음표
  const total = song.sections.reduce((n, s) => n + s.bars.length, 0);
  const pos = bar % total;
  if (pos === 0) phrases = song.sections.map((s) => makePhrase(song.scale, s.bars)); // 한 바퀴마다 새 멜로디
  let si = 0;
  let inSec = pos;
  while (inSec >= song.sections[si].bars.length) inSec -= song.sections[si++].bars.length;
  const sec = song.sections[si];
  const chord = sec.bars[inSec];
  const lastBar = inSec === sec.bars.length - 1;
  const firstEver = bar < 2; // 곡 시작 두 마디는 반주만

  for (let i = 0; i < 8; i++) {
    const at = t + i * step;
    // 베이스
    if (song.calypso) {
      // 칼립소: 1, 2&(당김), 3, 4
      if (i === 0) bass(ctx, out, chord.root, at, step);
      if (i === 3) bass(ctx, out, chord.root + 7, at, step);
      if (i === 4) bass(ctx, out, chord.root + 12, at, step);
      if (i === 6 && sec.drums !== 'none') bass(ctx, out, chord.root + 7, at, step);
    } else {
      if (i === 0 || i === 4) bass(ctx, out, chord.root, at, step);
      if (i === 3 || i === 7) bass(ctx, out, chord.root + 12, at, step);
      if ((i === 6 || i === 1) && sec.drums === 'full') bass(ctx, out, chord.root + 7, at, step);
    }
    // 반주: 엇박 화음 또는 화음 굴림
    if (sec.arp) play(ctx, out, 'pluck', chord.tones[[0, 1, 2, 1][i % 4]] + 12, at, 1, step, 0.45);
    else if (i % 2 === 1)
      for (const n of chord.tones)
        song.comp === 'stab' ? tone(ctx, out, 'triangle', freq(n), at, 0.07, 0.16) : play(ctx, out, 'pluck', n, at, 1, step, 0.4);
    // 드럼
    const fillNow = sec.fill && lastBar && i >= 4;
    if (sec.drums === 'full') {
      if (i === 0 || i === 4 || (song.calypso && i === 3)) kick(ctx, out, at);
      if (i === 2 || i === 6) noise(ctx, out, at, 0.22, 0.12, 'bandpass', 1800);
      noise(ctx, out, at, i % 2 ? 0.09 : 0.05, 0.04, 'highpass', 7000);
      noise(ctx, out, at + step / 2, 0.035, 0.03, 'highpass', 8000);
      if (i % 2 === 1) jingle(ctx, out, at, i === 3 || i === 7 ? 0.12 : 0.07);
    } else if (sec.drums === 'light') {
      if (i === 0) kick(ctx, out, at, 0.4);
      if (i === 4) noise(ctx, out, at, 0.16, 0.1, 'bandpass', 1800);
      if (i % 2 === 1) jingle(ctx, out, at, 0.06);
    } else if (i % 2 === 1) {
      noise(ctx, out, at, 0.04, 0.05, 'highpass', 6000);
    }
    // 다음 구간으로 넘어가기 전 북 몰아치기 (16분음표 박수 크레센도)
    if (fillNow) {
      const v = 0.08 + (i - 4) * 0.05;
      noise(ctx, out, at, v, 0.08, 'bandpass', 1600);
      noise(ctx, out, at + step / 2, v + 0.03, 0.08, 'bandpass', 1700);
    }
  }
  // 멜로디: 4마디 악구를 구간 안에서 두 번 (두 번째는 끝을 살짝 바꿈)
  if (!firstEver) {
    const notes = phrases[si][inSec % 4];
    const varied = inSec >= 4 && inSec % 4 === 3 ? notes.map((n, k) => (k === notes.length - 1 ? { ...n, note: song.scale[0] + 12 } : n)) : notes;
    for (const n of varied) {
      play(ctx, out, sec.lead, n.note, t + n.step * step, n.len, step);
      if (sec.double && inSec >= 4 && n.step % 2 === 0) play(ctx, out, sec.double, n.note + 12, t + n.step * step, n.len, step, 0.8);
    }
  } else {
    // 시작: 철금이 화음을 굴려 올라가며 문을 연다
    chord.tones.forEach((n, k) => play(ctx, out, 'glock', n + 12, t + (k * 2 + 1) * step, 1, step, 0.7));
  }
  bar++;
  return step * 8;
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
    while (nextBarTime < ctx.currentTime + 1.5) nextBarTime += scheduleBar(ctx, out, nextBarTime);
  }, 300);
}

export function stopMusic() {
  if (timer) clearInterval(timer);
  timer = null;
  const ctx = audioContext();
  if (ctx && master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
}

/** 결과 징글이 잘 들리게 배경음악을 잠깐 줄였다가 되돌린다 */
export function duckMusic(seconds: number) {
  const ctx = audioContext();
  if (!ctx || !master || !timer) return;
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setTargetAtTime(VOLUME * 0.2, t, 0.08);
  master.gain.setTargetAtTime(VOLUME, t + seconds, 0.8);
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
