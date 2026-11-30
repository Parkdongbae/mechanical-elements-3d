// 472 그림쇼 압축공기 해머 — 키트: 상수·다각형·해머 주기 해 표·t 의 닫힌 식 상태.
// 설계표 docs/mm507-sheets/472.md (검산: esc47a/c472.py)
import type { V2 } from '../../models/parts/geom';

export const K472 = { EY: 2.536, ZM: 0.25, RP: 0.15, LP: 1.55, XP: -0.96, XV: -0.32, RV: 0.08, LV: 0.5, XF: -0.09, RF: 0.23, XB: 1.07, TANK: 1.8, T: 3 } as const;

const p = (...a: number[]): V2[] => {
  const o: V2[] = [];
  for (let i = 0; i < a.length; i += 2) o.push([a[i]!, a[i + 1]!]);
  return o;
};

export const POLY472 = {
  OUT: p(-1.6, 0.18, 1.62, 0.18, 1.62, 0.35, 1.53, 0.52, 1.4, 0.94, 1.21, 1.29, 0.84, 1.29, 0.69, 1.02, 0.563, 0.726, 0.252, 1.104, 0.151, 1.356, 0.202, 1.591, 0.353, 1.818, 0.521, 1.969, 0.7, 2.05, 0.9, 2.08, 1.37, 2.08, 1.37, 3.07, 0.4, 3.07, 0.4, 2.22, -0.185, 2.22, -0.185, 2.32, -0.454, 2.32, -0.445, 2.07, -0.403, 1.86, -0.328, 1.734, -0.277, 1.465, -0.302, 1.213, -0.386, 0.961, -0.563, 0.793, -0.64, 0.86, -0.68, 1.01, -1.25, 1.01, -1.46, 0.92, -1.47, 0.52, -1.6, 0.44),
  HOLE: p(0.69, 0.28, 0.7, 0.6, 0.78, 0.95, 0.9, 1.12, 1.1, 1.12, 1.25, 0.95, 1.36, 0.55, 1.42, 0.28),
  M1: p(-1.17, 0.34, -1.17, 0.435, -1.11, 0.435, -1.11, 0.42, -0.7, 0.42, -0.7, 0.435, -0.56, 0.435, -0.56, 0.793, -0.386, 0.961, -0.302, 1.213, -0.277, 1.465, -0.328, 1.734, -0.403, 1.86, -0.445, 2.07, -0.454, 2.32, -0.185, 2.32, -0.185, 2.22, 0.4, 2.22, 0.4, 2.875, 0.5, 2.875, 0.5, 2.137, -0.193, 2.137, -0.277, 2.095, -0.319, 1.969, -0.214, 1.692, -0.185, 1.356, -0.235, 0.936, -0.403, 0.684, -0.487, 0.457, -0.487, 0.34),
  M1b: p(0.4, 2.955, 0.4, 3.07, 1.37, 3.07, 1.37, 2.08, 1.11, 2.08, 1.11, 2.16, 1.21, 2.16, 1.21, 2.7, 1.15, 2.7, 1.15, 2.86, 1.27, 2.86, 1.27, 3.02, 0.5, 3.02, 0.5, 2.955),
  M2: p(-1.11, 1.01, -1.25, 1.01, -1.46, 0.92, -1.47, 0.52, -1.6, 0.44, -1.6, 0.18, 1.62, 0.18, 1.62, 0.35, 1.53, 0.52, 1.4, 0.94, 1.21, 1.29, 0.84, 1.29, 0.69, 1.02, 0.563, 0.726, 0.252, 1.104, 0.151, 1.356, 0.202, 1.591, 0.353, 1.818, 0.521, 1.969, 0.7, 2.05, 0.9, 2.08, 1.03, 2.08, 1.03, 2.16, 0.8, 2.16, 0.69, 2.34, 0.69, 2.86, 0.6, 2.86, 0.6, 2.15, 0.143, 1.759, 0.059, 1.356, 0.185, 0.936, 0.42, 0.583, 0.479, 0.26, -1.36, 0.26, -1.36, 0.95, -1.17, 0.95, -1.17, 0.515, -1.11, 0.515),
  M3: p(-0.81, 0.54, -0.7, 0.54, -0.7, 0.515, -0.64, 0.515, -0.64, 0.86, -0.68, 1.01, -0.81, 1.01),
  M4: p(0.77, 2.86, 0.87, 2.86, 0.87, 2.77, 0.97, 2.77, 0.97, 2.86, 1.07, 2.86, 1.07, 2.7, 0.93, 2.7, 0.93, 2.22, 0.85, 2.22, 0.77, 2.36),
  airTank: p(-0.484, 0.263, 0.475, 0.263, 0.417, 0.583, 0.182, 0.937, 0.056, 1.358, 0.14, 1.761, 0.597, 2.152, 0.597, 2.857, 0.503, 2.857, 0.503, 2.134, -0.191, 2.134, -0.275, 2.093, -0.316, 1.968, -0.211, 1.692, -0.182, 1.356, -0.232, 0.935, -0.4, 0.683, -0.484, 0.456),
  airPortDown: p(0.693, 2.857, 0.767, 2.857, 0.767, 2.359, 0.848, 2.217, 0.93, 2.217, 0.93, 2.163, 0.802, 2.163, 0.693, 2.341)
};

// ── 해머 주기 해 표(한 번만) ──
const NTAB = 6000;
const KAP = 18;
const YS = 2.28;
const YT = 2.62;

interface Tab472 {
  ya: Float64Array;
  va: Float64Array;
  pl: Float64Array;
  pu: Float64Array;
}
let tab: Tab472 | null = null;

/** 밸브 치우침 u(t) — 표와 상태가 같은 식을 쓴다 */
export function valveU472(t: number): number {
  const th = (2 * Math.PI * t) / K472.T;
  const vx = K472.XV + K472.RV * Math.cos(th);
  const vz = K472.ZM + K472.RV * Math.sin(th);
  const xc = vx + Math.sqrt(K472.LV * K472.LV - (vz - K472.ZM) ** 2);
  return xc - 0.18;
}

export function table472(): Tab472 {
  if (tab !== null) return tab;
  const R = K472.TANK;
  const dt = K472.T / NTAB;
  let y = YS;
  let v = 0;
  let pl = 1;
  let pu = R;
  const out: Tab472 = { ya: new Float64Array(NTAB), va: new Float64Array(NTAB), pl: new Float64Array(NTAB), pu: new Float64Array(NTAB) };
  for (let c = 0; c < 8; c++) {
    for (let i = 0; i < NTAB; i++) {
      if (c === 7) {
        out.ya[i] = y;
        out.va[i] = v;
        out.pl[i] = pl;
        out.pu[i] = pu;
      }
      const u = valveU472(i * dt);
      const o = Math.max(-1, Math.min(1, u / 0.08));
      const f = Math.abs(o);
      const tl = o > 0 ? R : 1;
      const tu = o > 0 ? 1 : R;
      pl += KAP * f * (tl - pl) * dt;
      pu += KAP * f * (tu - pu) * dt;
      v += (-1.0 + 2.6 * (pl - pu) - 0.4 * v) * dt;
      y += v * dt;
      if (y < YS) {
        y = YS;
        v = 0;
      }
      if (y > YT) {
        y = YT;
        v = 0;
      }
    }
  }
  tab = out;
  return out;
}

export interface State472 {
  theta: number;
  py: number;
  pz: number;
  yb: number;
  vb: number;
  delta: number;
  pPump: number;
  phiS: number;
  phiD: number;
  vx: number;
  vz: number;
  xc: number;
  gamma: number;
  u: number;
  pUp: number;
  pDown: number;
  ya: number;
  va: number;
}

const V = (y: number): number => 0.3 * (y - 0.54) + 0.0552;
const VMAX = V(0.85);
const VMIN = V(0.55);
const PH = (35 * Math.PI) / 180;

export function state472(tIn: number): State472 {
  const { EY, ZM, RP, LP, XV, RV, LV, TANK, T } = K472;
  const w = (2 * Math.PI) / T;
  const t = ((tIn % T) + T) % T;
  const theta = w * t;
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const py = EY + RP * c;
  const pz = ZM + RP * s;
  const root = Math.sqrt(LP * LP - (pz - ZM) ** 2);
  const yb = py - root - 0.286;
  const delta = Math.asin((pz - ZM) / LP);
  const vb = w * (-RP * s + (RP * RP * s * c) / root);
  // 펌프
  let pPump: number;
  let phiS = 0;
  let phiD = 0;
  if (vb <= 0) {
    const pp = VMAX / V(yb);
    if (pp >= TANK) {
      pPump = TANK;
      phiD = PH * Math.min(1, Math.abs(vb) / 0.08);
    } else pPump = pp;
  } else {
    const pp = (TANK * VMIN) / V(yb);
    if (pp <= 1) {
      pPump = 1;
      phiS = PH * Math.min(1, vb / 0.08);
    } else pPump = pp;
  }
  // 밸브
  const vx = XV + RV * c;
  const vz = ZM + RV * s;
  const xc = vx + Math.sqrt(LV * LV - (vz - ZM) ** 2);
  const gamma = Math.asin((vz - ZM) / LV);
  const u = xc - 0.18;
  // 해머(표 선형 보간)
  const tb = table472();
  const fi = (t / T) * NTAB;
  const i0 = Math.floor(fi) % NTAB;
  const i1 = (i0 + 1) % NTAB;
  const fr = fi - Math.floor(fi);
  const lerp = (a: Float64Array): number => a[i0]! + (a[i1]! - a[i0]!) * fr;
  return {
    theta,
    py,
    pz,
    yb,
    vb,
    delta,
    pPump,
    phiS,
    phiD,
    vx,
    vz,
    xc,
    gamma,
    u,
    pUp: lerp(tb.pu),
    pDown: lerp(tb.pl),
    ya: lerp(tb.ya),
    va: lerp(tb.va)
  };
}

/** 꺾은선 위 거리 d 의 점(끝을 넘으면 끝점) */
export function pathAt472(pts: readonly V2[], d: number): V2 {
  let rest = Math.max(0, d);
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (rest <= L || i + 2 === pts.length) {
      const f = L > 0 ? Math.min(1, rest / L) : 0;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    rest -= L;
  }
  return pts[0] ?? [0, 0];
}

/** 꺾은선 길이 */
export function pathLen472(pts: readonly V2[]): number {
  let L = 0;
  for (let i = 0; i + 1 < pts.length; i++) L += Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]);
  return L;
}

// ── 공기 점 길 ──
export const PATH472 = {
  suction: p(-0.6, 0.95, -0.6, 0.475, -0.76, 0.475, -0.92, 0.5),
  delivery: p(-1.0, 0.475, -1.22, 0.475, -1.26, 0.3, -0.3, 0.3, 0.1, 0.4),
  tank: p(0, 0.95, -0.06, 1.36, -0.02, 1.75, 0.15, 1.92, 0.45, 2.08, 0.518, 2.116, 0.55, 2.17, 0.55, 2.93),
  down: p(0.55, 2.93, 0.73, 2.9, 0.73, 2.36, 0.83, 2.19, 1.0, 2.19),
  up: p(0.55, 2.93, 0.55, 2.995, 1.11, 2.995, 1.11, 2.72),
  exA: p(1.11, 2.72, 1.11, 2.89, 0.92, 2.89, 0.92, 2.812),
  exB: p(1.0, 2.19, 0.83, 2.19, 0.73, 2.36, 0.73, 2.89, 0.92, 2.89, 0.92, 2.812)
};
export const NDOT472 = { suction: 6, delivery: 10, tank: 14, down: 8, up: 6, ex: 10 } as const;
