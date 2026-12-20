/**
 * 효과음. 외부 음원 파일 없이 Web Audio로 짧은 소리를 합성한다 (저작권 걱정 없음).
 * 나중에 직접 녹음한 파일로 바꾸기 쉽도록 play 함수 하나로만 노출.
 */
let ctx: AudioContext | null = null;
let muted = (() => {
  try {
    return localStorage.getItem('hbs.sfx') === 'off';
  } catch {
    return false;
  }
})();

/** 효과음과 배경음악이 함께 쓰는 오디오 엔진 */
export function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    ctx ??= new AudioContext();
    return ctx;
  } catch {
    return null;
  }
}

export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem('hbs.sfx', m ? 'off' : 'on');
  } catch {
    // 무시
  }
}
export function isMuted() {
  return muted;
}

/**
 * 실제 녹음한 착수음 (public/sounds/stone.mp3, 0.5초 간격으로 12번 놓은 소리)
 * 출처: Freesound CC0 녹음을 masame 프로젝트(MIT)가 자르고 다듬은 파일. AUDIO.md 참고.
 * 처음 소리를 낼 때 불러오고, 그 전까지는 아래 합성음을 쓴다.
 */
const STONE_HITS = 12;
const STONE_GAP = 0.5;
let stoneBuf: AudioBuffer | null = null;
let stoneLoading = false;
let lastHit = -1;
function loadStoneSample(ac: AudioContext) {
  if (stoneBuf || stoneLoading) return;
  stoneLoading = true;
  fetch(`${import.meta.env.BASE_URL}sounds/stone.mp3`)
    .then((r) => r.arrayBuffer())
    .then((b) => ac.decodeAudioData(b))
    .then((buf) => (stoneBuf = buf))
    .catch(() => (stoneLoading = false));
}
function playStoneSample(ac: AudioContext, t: number): boolean {
  if (!stoneBuf) return false;
  // 바로 전과 다른 녹음을 골라 같은 소리가 연달아 나지 않게
  let k = Math.floor(Math.random() * STONE_HITS);
  if (k === lastHit) k = (k + 1) % STONE_HITS;
  lastHit = k;
  const src = ac.createBufferSource();
  const g = ac.createGain();
  src.buffer = stoneBuf;
  src.playbackRate.value = 0.97 + Math.random() * 0.06;
  g.gain.value = 0.9;
  src.connect(g).connect(ac.destination);
  src.start(t, k * STONE_GAP, STONE_GAP - 0.02);
  return true;
}

/**
 * 결과 창 징글 (승리: Kenney Music Jingles CC0, 패배: FluidR3 MIT 사운드폰트로 연주, AUDIO.md 참고)
 * 첫 소리를 낼 때 미리 불러 두고, 못 불러오면 아래 합성음으로 대신한다.
 */
type Jingle = 'victory' | 'lose';
const jingleBufs: Partial<Record<Jingle, AudioBuffer>> = {};
const jingleLoading = new Set<Jingle>();
function loadJingles(ac: AudioContext) {
  for (const k of ['victory', 'lose'] as Jingle[]) {
    if (jingleBufs[k] || jingleLoading.has(k)) continue;
    jingleLoading.add(k);
    fetch(`${import.meta.env.BASE_URL}sounds/${k === 'victory' ? 'win' : 'lose'}.mp3`)
      .then((r) => r.arrayBuffer())
      .then((b) => ac.decodeAudioData(b))
      .then((buf) => (jingleBufs[k] = buf))
      .catch(() => jingleLoading.delete(k));
  }
}
function playJingle(ac: AudioContext, k: Jingle, t: number): boolean {
  const buf = jingleBufs[k];
  if (!buf) return false;
  const src = ac.createBufferSource();
  const g = ac.createGain();
  src.buffer = buf;
  g.gain.value = k === 'victory' ? 0.8 : 0.7;
  src.connect(g).connect(ac.destination);
  src.start(t);
  return true;
}

/**
 * 바둑돌이 나무판에 '딱' 놓이는 소리 (직접 합성, 외부 음원 없음)
 * - 부딪히는 순간의 아주 짧은 잡음(딱)
 * - 단단한 돌이 내는 짧고 높은 울림
 * - 나무판이 받아 주는 낮고 둥근 울림(통)
 * 매번 음높이를 조금씩 흔들어 같은 소리가 기계적으로 반복되지 않게 한다.
 */
export function stoneClack(ac: BaseAudioContext, dest: AudioNode, t: number, vol = 1) {
  const vary = 0.96 + Math.random() * 0.08;
  const noiseBurst = (dur: number, type: BiquadFilterType, freq: number, q: number, v: number) => {
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4;
    const src = ac.createBufferSource();
    const f = ac.createBiquadFilter();
    const g = ac.createGain();
    f.type = type;
    f.frequency.value = freq * vary;
    f.Q.value = q;
    g.gain.value = v * vol;
    src.buffer = buf;
    src.connect(f).connect(g).connect(dest);
    src.start(t);
  };
  const ring = (freq: number, decay: number, v: number, drop = 1) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * vary, t);
    if (drop !== 1) o.frequency.exponentialRampToValueAtTime(freq * vary * drop, t + decay);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v * vol, t + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0005, t + decay);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + decay + 0.01);
  };
  noiseBurst(0.006, 'highpass', 2500, 0.7, 1.1); // 딱: 부딪히는 순간
  ring(3150, 0.03, 0.22); // 돌의 높은 울림
  ring(4650, 0.018, 0.1);
  noiseBurst(0.08, 'bandpass', 950, 2.5, 0.55); // 나무판의 울림
  ring(230, 0.09, 0.32, 0.8); // 판 몸통의 낮은 '통'
}

export type SoundName = 'place' | 'flip' | 'win' | 'error' | 'victory' | 'lose' | 'draw' | 'tick';

export function playSound(name: SoundName) {
  if (muted || typeof window === 'undefined') return;
  try {
    const ac = audioContext();
    if (!ac) return;
    void ac.resume();
    loadStoneSample(ac);
    loadJingles(ac);
    const now = ac.currentTime;
    const tone = (freq: number, start: number, dur: number, type: OscillatorType, vol: number) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, now + start);
      g.gain.setValueAtTime(vol, now + start);
      g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      o.connect(g).connect(ac.destination);
      o.start(now + start);
      o.stop(now + start + dur);
    };
    if (name === 'tick') tone(1200, 0, 0.05, 'square', 0.06);
    else if (name === 'place') {
      if (!playStoneSample(ac, now)) stoneClack(ac, ac.destination, now, 0.55);
    }
    else if (name === 'flip') {
      // 디스크가 뒤집혀 판에 '딱' 닿는 소리: 아주 짧은 잡음 + 높은 톡
      const len = Math.floor(ac.sampleRate * 0.03);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
      const src = ac.createBufferSource();
      const f = ac.createBiquadFilter();
      const g = ac.createGain();
      f.type = 'bandpass';
      f.frequency.value = 2400;
      g.gain.value = 0.5;
      src.buffer = buf;
      src.connect(f).connect(g).connect(ac.destination);
      src.start(now);
      tone(1250, 0, 0.04, 'triangle', 0.12);
    }
    else if (name === 'error') tone(180, 0, 0.15, 'square', 0.08);
    else if (name === 'win') {
      // 5목 완성 순간: 짧은 딩동
      tone(784, 0, 0.12, 'triangle', 0.3);
      tone(1047, 0.1, 0.2, 'triangle', 0.3);
    } else if (name === 'victory') {
      if (playJingle(ac, 'victory', now)) return;
      // 녹음을 못 불러왔을 때: 빰빠밤~ 합성 팡파르
      tone(523, 0, 0.16, 'triangle', 0.32);
      tone(659, 0.14, 0.16, 'triangle', 0.32);
      tone(784, 0.28, 0.16, 'triangle', 0.32);
      tone(1047, 0.42, 0.6, 'triangle', 0.35);
      tone(784, 0.42, 0.6, 'sine', 0.15);
    } else if (name === 'lose') {
      if (playJingle(ac, 'lose', now)) return;
      tone(392, 0, 0.25, 'sine', 0.25);
      tone(330, 0.22, 0.25, 'sine', 0.25);
      tone(262, 0.44, 0.5, 'sine', 0.25);
    } else {
      tone(523, 0, 0.2, 'sine', 0.25);
      tone(523, 0.22, 0.35, 'sine', 0.25);
    }
  } catch {
    // 오디오를 못 쓰는 환경이면 조용히 무시
  }
}
