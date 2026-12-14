// 박물관 효과음(WebAudio 합성). 설정의 「소리」(settings.sound)를 따른다 — setMuskSoundOn 으로 Museum 이 맞춘다.

let on = false;
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;

export function setMuskSoundOn(v: boolean): void {
  on = v;
  if (!v && hum) stopHum();
}

export function muskSoundOn(): boolean {
  return on;
}

function ac(): AudioContext | null {
  if (!on || typeof window === 'undefined') return null;
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ua && !ua.hasBeenActive) return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.7;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function noise(c: AudioContext): AudioBuffer {
  if (noiseBuf) return noiseBuf;
  const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noiseBuf = b;
  return b;
}

function env(c: AudioContext, g: GainNode, t0: number, peak: number, a: number, d: number): void {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  void c;
}

/** 소리 이름별 합성 */
export type Sfx = 'step' | 'door' | 'blip' | 'open' | 'close' | 'ok' | 'wrong' | 'badge' | 'whoosh';

export function sfx(kind: Sfx, vol = 1): void {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime;
  const out = master;
  const tone = (freq: number, start: number, dur: number, type: OscillatorType, peak: number, to?: number): void => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t + start);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + start + dur);
    env(c, g, t + start, peak * vol, 0.01, dur);
    o.connect(g).connect(out);
    o.start(t + start);
    o.stop(t + start + dur + 0.05);
  };
  const hiss = (start: number, dur: number, f0: number, f1: number, peak: number, q = 1): void => {
    const s = c.createBufferSource();
    s.buffer = noise(c);
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t + start);
    f.frequency.exponentialRampToValueAtTime(f1, t + start + dur);
    const g = c.createGain();
    env(c, g, t + start, peak * vol, Math.min(0.08, dur * 0.3), dur);
    s.connect(f).connect(g).connect(out);
    s.start(t + start, Math.random() * 0.5);
    s.stop(t + start + dur + 0.1);
  };
  switch (kind) {
    case 'step':
      hiss(0, 0.07, 900 + Math.random() * 300, 300, 0.08, 1.4);
      tone(70 + Math.random() * 10, 0, 0.06, 'sine', 0.05);
      break;
    case 'door':
      hiss(0, 0.7, 300, 1800, 0.12, 0.8);
      tone(110, 0, 0.5, 'sine', 0.05, 160);
      break;
    case 'whoosh':
      hiss(0, 0.45, 2400, 400, 0.1, 0.7);
      break;
    case 'blip':
      tone(880, 0, 0.08, 'sine', 0.08);
      tone(1320, 0.05, 0.1, 'sine', 0.06);
      break;
    case 'open':
      tone(523, 0, 0.12, 'triangle', 0.09);
      tone(784, 0.07, 0.18, 'triangle', 0.08);
      break;
    case 'close':
      tone(660, 0, 0.1, 'triangle', 0.07);
      tone(440, 0.06, 0.16, 'triangle', 0.07);
      break;
    case 'ok':
      [523.25, 659.25, 783.99].forEach((f, i) => tone(f, i * 0.08, 0.3, 'sine', 0.12));
      break;
    case 'wrong':
      tone(220, 0, 0.25, 'triangle', 0.12, 140);
      break;
    case 'badge':
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.11, 0.5, 'triangle', 0.1));
      [1046.5, 1318.5].forEach((f, i) => tone(f, 0.5 + i * 0.12, 0.6, 'sine', 0.07));
      break;
  }
}

let hum: { o: OscillatorNode[]; g: GainNode } | null = null;

/** 전시장 바탕 웅웅거림(아주 작게). 관마다 높이를 다르게 줄 수 있다 */
export function startHum(base = 55): void {
  const c = ac();
  if (!c || !master || hum) return;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.035, c.currentTime + 1.5);
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 400;
  const os = [base, base * 1.5, base * 2.01].map((fr) => {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = fr;
    o.connect(f);
    o.start();
    return o;
  });
  f.connect(g).connect(master);
  hum = { o: os, g };
}

export function stopHum(): void {
  if (!hum || !ctx) return;
  const h = hum;
  hum = null;
  const t = ctx.currentTime;
  h.g.gain.cancelScheduledValues(t);
  h.g.gain.setValueAtTime(Math.max(0.0001, h.g.gain.value), t);
  h.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  for (const o of h.o) o.stop(t + 0.5);
}

/**
 * 이어지는 소리(엔진·모터 윙 등): set(level 0~1, pitch Hz)을 매 프레임 부르면 나고,
 * 0.3초 동안 안 부르면 스스로 잦아든다.
 */
export class Drone {
  private o: OscillatorNode | null = null;
  private n: AudioBufferSourceNode | null = null;
  private g: GainNode | null = null;
  private f: BiquadFilterNode | null = null;
  private last = 0;
  private timer = 0;
  constructor(private type: OscillatorType = 'sawtooth', private noiseMix = 0.3) {}
  set(level: number, pitch: number): void {
    const c = ac();
    if (!c || !master) return;
    if (!this.g) {
      this.g = c.createGain();
      this.g.gain.value = 0.0001;
      this.f = c.createBiquadFilter();
      this.f.type = 'lowpass';
      this.f.frequency.value = 800;
      this.o = c.createOscillator();
      this.o.type = this.type;
      this.o.connect(this.f);
      this.n = c.createBufferSource();
      this.n.buffer = noise(c);
      this.n.loop = true;
      const ng = c.createGain();
      ng.gain.value = this.noiseMix;
      this.n.connect(ng).connect(this.f);
      this.f.connect(this.g).connect(master);
      this.o.start();
      this.n.start();
      this.timer = window.setInterval(() => {
        if (performance.now() - this.last > 300) this.stop();
      }, 200);
    }
    this.last = performance.now();
    const t = c.currentTime;
    this.g.gain.setTargetAtTime(Math.max(0.0001, level * 0.12), t, 0.08);
    this.o!.frequency.setTargetAtTime(pitch, t, 0.08);
    this.f!.frequency.setTargetAtTime(400 + pitch * 4, t, 0.1);
  }
  stop(): void {
    if (!this.g || !ctx) return;
    window.clearInterval(this.timer);
    const t = ctx.currentTime;
    this.g.gain.setTargetAtTime(0.0001, t, 0.1);
    this.o?.stop(t + 0.5);
    this.n?.stop(t + 0.5);
    this.g = null;
    this.o = null;
    this.n = null;
    this.f = null;
  }
}
