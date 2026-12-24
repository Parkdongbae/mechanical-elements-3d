// 소리 내기 — 방송 가·나·다(연습 방송)의 짧은 가락과 잡음. 소리 끔 설정을 따르고(꺼져 있으면 아무 소리도 내지 않음), 체험이 끝나면 곧 멈춘다.
// 막대·물결·글로도 같은 정보가 보이므로 소리가 없어도 체험할 수 있다.

import { audioCtx, audioOut, noiseBuffer, soundOn } from './util';

/** 연습 방송 가·나·다의 가락(높이 Hz) — 서로 다른 모양이라 섞이면 알아챌 수 있다 */
export const TUNES: number[][] = [
  [523, 587, 659, 784, 659, 587, 523, 392],
  [330, 330, 392, 330, 262, 262, 294, 262],
  [784, 392, 784, 392, 659, 330, 659, 330]
];
const TYPES: OscillatorType[] = ['sine', 'triangle', 'square'];
const STEP = 0.3;

export class Tuner {
  private nodes: { osc: OscillatorNode; gain: GainNode }[] = [];
  private hiss: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private clock = 0;
  private idx = 0;
  private levels = [0, 0, 0];
  private noise = 0;
  on = false;

  /** 소리를 시작한다. 소리가 꺼져 있으면 false(막대·글로만 알린다) */
  start(): boolean {
    if (this.on) return true;
    const a = audioCtx();
    const out = audioOut();
    if (!a || !out) return false;
    for (let i = 0; i < 3; i++) {
      const osc = a.createOscillator();
      osc.type = TYPES[i]!;
      osc.frequency.value = TUNES[i]![0]!;
      const gain = a.createGain();
      gain.gain.value = 0;
      osc.connect(gain).connect(out);
      osc.start();
      this.nodes.push({ osc, gain });
    }
    const src = a.createBufferSource();
    src.buffer = noiseBuffer(a);
    src.loop = true;
    const f = a.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2200;
    f.Q.value = 0.5;
    const g = a.createGain();
    g.gain.value = 0;
    src.connect(f).connect(g).connect(out);
    src.start();
    this.hiss = { src, gain: g };
    this.on = true;
    return true;
  }

  /** 방송 가·나·다의 세기(0~1)와 지지직거림(0~1) */
  set(levels: number[], noise: number): void {
    this.levels = levels.slice(0, 3);
    this.noise = noise;
  }

  update(dt: number): void {
    if (!this.on) return;
    // 듣는 도중에 소리 끔 단추를 누르면 곧바로 멈춘다(다시 켜면 이어폰·듣기 단추로 새로 시작)
    if (!soundOn()) {
      this.stop();
      return;
    }
    const a = audioCtx();
    if (!a) return;
    const now = a.currentTime;
    this.clock += dt;
    if (this.clock >= STEP) {
      this.clock = 0;
      this.idx++;
      this.nodes.forEach((n, i) => {
        const tune = TUNES[i]!;
        n.osc.frequency.setValueAtTime(tune[this.idx % tune.length]!, now);
      });
    }
    this.nodes.forEach((n, i) => n.gain.gain.setTargetAtTime(Math.min(0.2, this.levels[i]! * 0.2), now, 0.05));
    this.hiss?.gain.gain.setTargetAtTime(Math.min(0.35, this.noise * 0.3), now, 0.05);
  }

  stop(): void {
    const a = audioCtx();
    for (const n of this.nodes) {
      try {
        n.gain.gain.cancelScheduledValues(a?.currentTime ?? 0);
        n.gain.gain.value = 0;
        n.osc.stop();
      } catch {
        /* 이미 멈춤 */
      }
    }
    try {
      if (this.hiss) {
        this.hiss.gain.gain.value = 0;
        this.hiss.src.stop();
      }
    } catch {
      /* 이미 멈춤 */
    }
    this.nodes = [];
    this.hiss = null;
    this.on = false;
  }
}

let melodyStop: (() => void) | null = null;

/** 짧은 가락 하나(세 음)를 한 번 들려준다. err 는 잡음이 얼마나 섞였는지(0~1). 소리가 꺼져 있으면 false */
export function playMelody(base: number, err: number, noteSec = 0.33): boolean {
  const a = audioCtx();
  const out = audioOut();
  if (!a || !out) return false;
  stopMelody();
  const t = a.currentTime;
  const notes = [base, base * 1.25, base * 1.5, base * 1.25];
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = 'sine';
  notes.forEach((f, i) => osc.frequency.setValueAtTime(f, t + i * noteSec));
  const end = t + notes.length * noteSec;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.2, t + 0.03);
  g.gain.setValueAtTime(0.2, end - 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(end + 0.05);
  const s = a.createBufferSource();
  s.buffer = noiseBuffer(a);
  s.loop = true;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 2400;
  f.Q.value = 0.5;
  const ng = a.createGain();
  const nl = Math.min(0.5, err * 1.6);
  ng.gain.setValueAtTime(nl, t);
  ng.gain.setValueAtTime(nl, end - 0.05);
  ng.gain.linearRampToValueAtTime(0, end);
  s.connect(f).connect(ng).connect(out);
  s.start(t);
  s.stop(end + 0.05);
  melodyStop = () => {
    try {
      g.gain.cancelScheduledValues(a.currentTime);
      g.gain.setValueAtTime(0.0001, a.currentTime);
      ng.gain.cancelScheduledValues(a.currentTime);
      ng.gain.setValueAtTime(0, a.currentTime);
      osc.stop();
      s.stop();
    } catch {
      /* 이미 끝남 */
    }
  };
  return true;
}

export function stopMelody(): void {
  melodyStop?.();
  melodyStop = null;
}
