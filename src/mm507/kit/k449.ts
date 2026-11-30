// 449 현대식 양수 펌프 전용 키트 — 상수 · 닫힌 식 상태(밸브 각·물 높이·물 입자) · 세로 화살표
// 설계표 docs/mm507-sheets/449.md 의 「동작」 절 그대로. 피스톤 밑면 높이 pb(t) 하나만 시간표.
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { mesh } from '../../models/parts/geom';

type P3 = [number, number, number];

export const K449 = { XC: -0.55, PB0: 1.08, STROKE: 0.45, PERIOD: 4, ROD: 0.95 };

/** 아래 밸브 핀 · 출구 밸브 핀 (x, y) */
export const PIN_F: [number, number] = [-0.645, 0.909];
export const PIN_O: [number, number] = [-0.075, 2.409];

const DEG = Math.PI / 180;
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const frac = (x: number): number => x - Math.floor(x);
const AB = 0.3 * 0.28; // 통 단면 넓이

interface Seg {
  pts: [number, number][];
  /** 통 단면 기준 빠르기 배수 */
  k: number;
  /** 입자 깊이 z (구멍을 지나는 토막은 구멍 가운데 0.14) */
  z: number;
}

const SEGS: Seg[] = [
  { pts: [[K449.XC, 0.32], [K449.XC, 0.9]], k: AB / (Math.PI * 0.07 * 0.07), z: 0.14 }, // A 흡입관
  { pts: [[K449.XC, 0.9], [K449.XC, 1.95]], k: 1, z: 0.07 }, // B 통
  { pts: [[K449.XC, 1.95], [0.02, 1.95]], k: AB / (0.2 * 0.28), z: 0.07 }, // C 출구 물길
  { pts: [[0.02, 1.95], [0.02, 2.4]], k: AB / (0.16 * 0.28), z: 0.14 }, // D1 세로관
  { pts: [[0.02, 2.4], [0.02, 2.62]], k: AB / (0.28 * 0.28), z: 0.14 }, // D2 밸브 방
  { pts: [[0.02, 2.62], [0.02, 2.94]], k: AB / (0.16 * 0.28), z: 0.07 }, // E 올림관
  { pts: [[0.02, 2.94], [0.13, 2.935], [0.45, 2.879]], k: 2, z: 0.07 } // F 주둥이
];

const plen = (p: [number, number][]): number => {
  let s = 0;
  for (let i = 0; i < p.length - 1; i++) s += Math.hypot(p[i + 1]![0] - p[i]![0], p[i + 1]![1] - p[i]![1]);
  return s;
};
const SEG_W = SEGS.map((s) => plen(s.pts) / s.k);
const WT = SEG_W.reduce((a, b) => a + b, 0);

function at(p: [number, number][], s: number): [number, number] {
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i]!;
    const b = p[i + 1]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s <= l) {
      const f = s / l;
      return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])];
    }
    s -= l;
  }
  return p[p.length - 1]!;
}

export const pb449 = (t: number): number => K449.PB0 + (K449.STROKE / 2) * (1 - Math.cos((2 * Math.PI * t) / K449.PERIOD));
export const v449 = (t: number): number => (K449.STROKE / 2) * ((2 * Math.PI) / K449.PERIOD) * Math.sin((2 * Math.PI * t) / K449.PERIOD);
export const q449 = (t: number): number => clamp(v449(t) / 0.25, 0, 1);

function lift449(t: number): number {
  const n = Math.floor(t / K449.PERIOD);
  const tc = t - n * K449.PERIOD;
  return n * K449.STROKE + (tc < K449.PERIOD / 2 ? pb449(t) - K449.PB0 : K449.STROKE);
}

export interface Dot449 {
  pos: P3;
  visible: boolean;
}
export interface State449 {
  pb: number;
  v: number;
  /** 아래·출구 밸브 각(도) */
  phiF: number;
  /** 피스톤 밸브 각(도) */
  phiB: number;
  phiO: number;
  q: number;
  /** 올림관 물 높이 */
  L: number;
  U: number;
  dots: Dot449[];
  falls: Dot449[];
}

export function state449(t: number): State449 {
  const pb = pb449(t);
  const v = v449(t);
  const phiF = 40 * clamp(v / 0.08, 0, 1);
  const phiB = 40 * clamp(-v / 0.08, 0, 1);
  const phiO = phiF;
  const q = q449(t);
  const L = 2.92 + 0.05 * q;
  const U = lift449(t);

  // 열린 덮개가 입자 길(세로선)을 가로지르는 높이: 핀에서 가로 거리 0.095 → y = 핀 y + 0.095·tanφ
  const flapF = PIN_F[1] + 0.095 * Math.tan(phiF * DEG);
  const flapO = PIN_O[1] + 0.095 * Math.tan(phiO * DEG);

  const dots: Dot449[] = [];
  const N = 28;
  for (let i = 0; i < N; i++) {
    let w = (((i * WT) / N + U) % WT + WT) % WT;
    let k = 0;
    for (; k < SEGS.length - 1; k++) {
      if (w <= SEG_W[k]!) break;
      w -= SEG_W[k]!;
    }
    const seg = SEGS[k]!;
    const [x, y] = at(seg.pts, w * seg.k);
    let vis = true;
    if (k === 1 && y > pb - 0.02 && y < pb + 0.15) vis = false;
    if ((k === 0 || k === 1) && (Math.abs(y - PIN_F[1]) < 0.03 || Math.abs(y - flapF) < 0.03)) vis = false;
    if ((k === 3 || k === 4) && (Math.abs(y - PIN_O[1]) < 0.03 || Math.abs(y - flapO) < 0.03)) vis = false;
    if (k === 5 && y > L - 0.02) vis = false;
    if (k === 6 && q < 0.05) vis = false;
    dots.push({ pos: [x, y, seg.z], visible: vis });
  }

  const falls: Dot449[] = [];
  for (let j = 0; j < 10; j++) {
    const tau = 0.68 * frac(j / 10 + t / 0.68);
    const te = t - tau;
    const y = 2.88 - 0.096 * tau - 4.9 * tau * tau;
    falls.push({ pos: [0.45 + 0.54 * tau, y, 0.14], visible: q449(te) > 0.05 && y > 0.55 });
  }
  return { pb, v, phiF, phiB, phiO, q, L, U, dots, falls };
}

/** 세로 화살표: 원기둥 r 0.012 + 원뿔 r 0.035·길이 0.08, 시작점이 원점, 로컬 +y 쪽. layer 1 · noAO */
export function arrow449(len: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0x2f7fd8, 0.9);
  const sh = new THREE.CylinderGeometry(0.012, 0.012, len - 0.08, 14);
  sh.translate(0, (len - 0.08) / 2, 0);
  const hd = new THREE.ConeGeometry(0.035, 0.08, 18);
  hd.translate(0, len - 0.04, 0);
  const a = mesh(sh, mat);
  const b = mesh(hd, mat);
  a.castShadow = false;
  b.castShadow = false;
  g.add(a, b);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  return g;
}
