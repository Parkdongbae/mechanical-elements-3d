// 473 통 공기 펌프 전용 키트 — 상수 · 반쪽 회전체 · 지레 각 α(t) 하나에서 나오는 닫힌 식 상태
// 설계표 docs/mm507-sheets/473.md 「키트 추가」 절 그대로. 시간표는 α(t) 하나뿐.
import { lathe, type V2 } from '../../models/parts/geom';
import type * as THREE from 'three';

export const K473 = {
  /** 받침 핀 x(오른쪽, 왼쪽은 부호 반대) · 높이 */
  PX: 0.66,
  PY: 2.875,
  /** 지레 안쪽·바깥쪽 길이 */
  ARM: 0.98,
  OUT: 0.9,
  /** 작은 통 고리 x */
  EX: 0.21,
  /** 매단 줄 길이 · 손잡이 줄 길이 */
  ROPE: 1.12,
  HT: 1.1,
  /** 통 축 z */
  ZC: 0.27,
  /** 안팎 물 기준 높이 */
  Y0: 1.26,
  /** 밸브가 열리기 위한 안쪽 물 변위 */
  DH: 0.035,
  /** 안쪽 넓이 ÷ 바깥 고리 넓이 */
  RHO: 1.5,
  /** 한 주기(초) */
  T: 4
} as const;

const DEG = Math.PI / 180;
/** 매단 줄 앞뒤 층 차 */
const DZ = 0.05;
/** 고리 꼭대기 − 작은 통 아래 테 */
const EYE_TOP = 1.16;

/** 뒤 반쪽(z 음쪽) 또는 앞 반쪽(z 양쪽) 회전체 — 세그먼트 48 */
export function halfLathe473(profile: V2[], back: boolean): THREE.BufferGeometry {
  return lathe(profile, 48, back ? Math.PI / 2 : -Math.PI / 2, Math.PI);
}

const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const mod = (a: number, m: number): number => ((a % m) + m) % m;

/** 지레 각 α(rad) — 안쪽 끝이 수평보다 올라간 각 */
function alpha473(t: number): number {
  return (3 - 12 * Math.cos((2 * Math.PI * t) / K473.T)) * DEG;
}

function yrAt(t: number): number {
  const al = alpha473(t);
  const ix = K473.PX - K473.ARM * Math.cos(al);
  const iy = K473.PY + K473.ARM * Math.sin(al);
  const ye = iy - Math.sqrt(K473.ROPE * K473.ROPE - DZ * DZ - (K473.EX - ix) * (K473.EX - ix));
  return ye - EYE_TOP;
}

const RMIN = yrAt(0);
const RMAX = yrAt(K473.T / 2);
/** 행정 */
export const STROKE473 = RMAX - RMIN;
/** 한 번 올라올 때 아래 밸브로 들어오는 기체가 관을 나아가는 양(관 점이 한 바퀴 도는 데 1.16) */
const UL4 = 4 * (STROKE473 - 2 * K473.DH);

export interface State473 {
  /** 지레 각(rad) */
  alpha: number;
  /** 오른쪽 안쪽 끝(x, y) — 왼쪽은 x 부호만 바꿈 */
  I: [number, number];
  /** 오른쪽 바깥 끝(x, y) */
  O: [number, number];
  /** 작은 통 아래 테 높이 */
  yr: number;
  /** yr 의 빠르기 */
  v: number;
  /** 안쪽 물 변위 Δ */
  dh: number;
  /** 안쪽 물 높이 */
  yi: number;
  /** 바깥 물 높이 */
  yo: number;
  /** 아래·위 밸브 각(rad) */
  phiL: number;
  phiU: number;
  /** 들어온 기체 양(관 점 진행) */
  A: number;
}

/** 시간 t 만의 닫힌 식 */
export function state473(t: number): State473 {
  const tc = mod(t, K473.T);
  const al = alpha473(tc);
  const yr = yrAt(tc);
  const v = (yrAt(tc + 1e-5) - yrAt(tc - 1e-5)) / 2e-5;
  const I: [number, number] = [K473.PX - K473.ARM * Math.cos(al), K473.PY + K473.ARM * Math.sin(al)];
  const O: [number, number] = [K473.PX + K473.OUT * Math.cos(al), K473.PY - K473.OUT * Math.sin(al)];
  const D = K473.DH;
  const up = tc < K473.T / 2;
  let dh: number;
  let phiL = 0;
  let phiU = 0;
  let A = Math.floor(t / K473.T) * UL4;
  if (up) {
    const e = yr - RMIN;
    dh = Math.min(D, -D + e);
    phiL = 40 * DEG * clamp((e - 2 * D) / 0.03, 0, 1) * clamp(v / 0.05, 0, 1);
    A += 4 * Math.max(0, e - 2 * D);
  } else {
    const e = RMAX - yr;
    dh = Math.max(-D, D - e);
    phiU = 40 * DEG * clamp((e - 2 * D) / 0.03, 0, 1) * clamp(-v / 0.05, 0, 1);
    A += UL4;
  }
  return { alpha: al, I, O, yr, v, dh, yi: K473.Y0 + dh, yo: K473.Y0 - K473.RHO * dh, phiL, phiU, A };
}
