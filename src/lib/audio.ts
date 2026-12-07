/**
 * Web Audio API 신디사이저로 만든 효과음 (외부 mp3 없음)
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** 첫 터치 때 오디오 잠금 해제 (iOS/Safari 대응) */
export function unlockAudio() {
  const c = ac();
  if (!c || !master) return;
  const o = c.createOscillator();
  const g = c.createGain();
  g.gain.value = 0;
  o.connect(g).connect(master);
  o.start();
  o.stop(c.currentTime + 0.01);
}

export function setSfxMuted(m: boolean) {
  muted = m;
}

function tone(
  freq: number,
  start: number,
  dur: number,
  opts: { type?: OscillatorType; vol?: number; slideTo?: number; attack?: number } = {},
) {
  const c = ac();
  if (!c || !master || muted) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(opts.slideTo, t0 + dur);
  const vol = opts.vol ?? 0.25;
  const atk = opts.attack ?? 0.005;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

let noiseBuf: AudioBuffer | null = null;
function noiseBurst(start: number, dur: number, opts: { freq: number; q?: number; vol?: number; type?: BiquadFilterType }) {
  const c = ac();
  if (!c || !master || muted) return;
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t0 = c.currentTime + start;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = opts.type ?? 'bandpass';
  f.frequency.value = opts.freq;
  f.Q.value = opts.q ?? 1.2;
  const g = c.createGain();
  g.gain.setValueAtTime(opts.vol ?? 0.4, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

/** 블록 '착!' 놓는 소리 — 나무/돌 두드리는 느낌 */
export function sfxPlace(material: 'wood' | 'stone' | 'glass' = 'wood') {
  const pitch = 0.92 + Math.random() * 0.16;
  if (material === 'stone') {
    noiseBurst(0, 0.09, { freq: 900 * pitch, q: 0.8, vol: 0.5 });
    tone(140 * pitch, 0, 0.12, { type: 'triangle', vol: 0.35, slideTo: 70 });
  } else if (material === 'glass') {
    tone(1600 * pitch, 0, 0.18, { type: 'sine', vol: 0.18 });
    tone(2400 * pitch, 0.01, 0.12, { type: 'sine', vol: 0.1 });
    noiseBurst(0, 0.05, { freq: 3000, q: 2, vol: 0.2 });
  } else {
    noiseBurst(0, 0.06, { freq: 1400 * pitch, q: 2.5, vol: 0.45 });
    tone(220 * pitch, 0, 0.11, { type: 'triangle', vol: 0.4, slideTo: 110 });
    tone(520 * pitch, 0, 0.05, { type: 'square', vol: 0.05 });
  }
}

/** 블록 빼는 '뽁!' 소리 */
export function sfxRemove() {
  tone(380, 0, 0.12, { type: 'sine', vol: 0.3, slideTo: 900 });
  noiseBurst(0, 0.04, { freq: 2500, q: 1.5, vol: 0.15 });
}

/** 버튼 '톡' */
export function sfxClick() {
  tone(880, 0, 0.05, { type: 'triangle', vol: 0.12 });
}

/** 시점 회전 '슉' */
export function sfxWhoosh() {
  noiseBurst(0, 0.25, { freq: 700, q: 0.7, vol: 0.12, type: 'bandpass' });
}

/** 마법 힌트 켜기 '반짝' */
export function sfxMagic() {
  [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, i * 0.06, 0.25, { type: 'sine', vol: 0.12 }));
}

/** 정답 팡파르 */
export function sfxFanfare() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => tone(f, i * 0.11, 0.22, { type: 'triangle', vol: 0.28 }));
  [523.25, 659.25, 783.99, 1046.5].forEach((f) => tone(f, 0.5, 0.9, { type: 'triangle', vol: 0.16, attack: 0.02 }));
  [1568, 2093, 2637].forEach((f, i) => tone(f, 0.55 + i * 0.07, 0.3, { type: 'sine', vol: 0.08 }));
}

/** 부드러운 오답 안내음 — 경고음이 아닌 '음~ 다시 볼까?' 느낌의 상승 2음 */
export function sfxGentle() {
  tone(587.33, 0, 0.28, { type: 'sine', vol: 0.18, attack: 0.03 });
  tone(739.99, 0.18, 0.4, { type: 'sine', vol: 0.18, attack: 0.03 });
}

/** 별/건물 획득 반짝 */
export function sfxStar() {
  [1318, 1760, 2349].forEach((f, i) => tone(f, i * 0.08, 0.3, { type: 'sine', vol: 0.14 }));
}

/** 놓을 수 없을 때 (최대 높이) 살짝 '툭' */
export function sfxBlocked() {
  tone(260, 0, 0.12, { type: 'sine', vol: 0.15, slideTo: 220 });
}
