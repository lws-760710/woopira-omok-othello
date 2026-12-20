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

export type SoundName = 'place' | 'flip' | 'win' | 'error' | 'victory' | 'lose' | 'draw' | 'tick';

export function playSound(name: SoundName) {
  if (muted || typeof window === 'undefined') return;
  try {
    const ac = audioContext();
    if (!ac) return;
    void ac.resume();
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
    else if (name === 'place') tone(520, 0, 0.08, 'triangle', 0.35);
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
      // 결과 창: 빰빠밤~ 팡파르
      tone(523, 0, 0.16, 'triangle', 0.32);
      tone(659, 0.14, 0.16, 'triangle', 0.32);
      tone(784, 0.28, 0.16, 'triangle', 0.32);
      tone(1047, 0.42, 0.6, 'triangle', 0.35);
      tone(784, 0.42, 0.6, 'sine', 0.15);
    } else if (name === 'lose') {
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
