// 044 냉각수 온도 조절 밸브 — 시각만의 닫힌 식·절반 회전체(revHalf)·물길 점 계산. 설계표 docs/modern100-sheets/044.md.
import * as THREE from 'three';
import { lathe, mesh, polygonFace, type V2 } from '../../models/parts/geom';
import { paint, rubber, steel } from '../../models/materials';
import { named } from './k001b';

export const T = 14;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
const cl01 = (x: number): number => Math.max(0, Math.min(1, x));

/** 한 주기 안의 시각 p, 온도 Te, 열린 정도 w, 내려간 거리 x, 열린 정도의 합 J, 물이 간 거리 A·R·B */
export interface Drive {
  p: number;
  Te: number;
  w: number;
  x: number;
  J: number;
  A: number;
  R: number;
  B: number;
}

export function newDrive(): Drive {
  return { p: 0, Te: 69, w: 0, x: 0, J: 0, A: 0, R: 0, B: 0 };
}

/** 시각 t(초)만으로 정해진 자리. out 을 채워 돌려준다 */
export function drive(t: number, out: Drive): Drive {
  const p = mod(t, T);
  const n = Math.floor(t / T);
  let Te: number;
  if (p < 1) Te = 69;
  else if (p < 6.2) Te = 69 + 5 * (p - 1);
  else if (p < 8.4) Te = 95;
  else if (p < 13.6) Te = 95 - 5 * (p - 8.4);
  else Te = 69;
  const w = cl01((Te - 82) / 13);
  const x = 0.3 * w;
  let J: number;
  if (p < 3.6) J = 0;
  else if (p < 6.2) J = ((p - 3.6) * (p - 3.6)) / 5.2;
  else if (p < 8.4) J = 1.3 + (p - 6.2);
  else if (p < 11) J = 4.8 - ((11 - p) * (11 - p)) / 5.2;
  else J = 4.8;
  out.p = p;
  out.Te = Te;
  out.w = w;
  out.x = x;
  out.J = J;
  out.A = 0.3 * t;
  out.R = 0.3 * (4.8 * n + J);
  out.B = out.A - out.R;
  return out;
}

/** 길의 점 개수(0.12 간격) */
export const dotCount = (len: number): number => Math.floor(len / 0.12) + 1;

// ───────────── 절반 회전체(043 과 같은 방법) ─────────────
const matOf = (kind: 'paint' | 'rubber' | 'steel', color: number): THREE.MeshStandardMaterial =>
  kind === 'rubber' ? rubber({ color }) : kind === 'steel' ? steel({ color }) : paint(color);

/**
 * 절반 회전체: 뒤쪽 절반(z ≤ 0) 몸통 + 앞 잘린 면 둘(z = 0, +z 를 봄). 단면은 [반지름, y].
 * matAll 을 주면 몸통과 잘린 면을 모두 그 재질로 만든다(색이 변하는 왁스용).
 */
export function revHalf(
  section: V2[],
  color: number,
  cutColor: number,
  name: string,
  kind: 'paint' | 'rubber' | 'steel' = 'paint',
  matAll?: THREE.Material
): THREE.Group {
  const grp = named(new THREE.Group(), name);
  let area = 0;
  for (let i = 0; i < section.length; i++) {
    const a = section[i]!;
    const b = section[(i + 1) % section.length]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  const sec = (area < 0 ? [...section].reverse() : [...section]) as V2[]; // 반시계로
  const first = sec[0]!;
  const last = sec[sec.length - 1]!;
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) > 1e-9) sec.push([first[0], first[1]]); // 라테를 닫는다
  grp.add(named(mesh(lathe(sec, 48, Math.PI / 2, Math.PI), matAll ?? matOf(kind, color)), `${name}Body`));
  const cutMat = matAll ?? paint(cutColor, { roughness: 0.6 });
  for (const sg of [1, -1] as const) {
    const pts = sec.map(([r, y]) => [sg * r, y] as V2);
    if (sg < 0) pts.reverse(); // −x 면도 앞(+z)을 보게
    const m = named(mesh(polygonFace(pts), cutMat), `${name}Cut${sg > 0 ? 'A' : 'B'}`);
    m.castShadow = false;
    m.receiveShadow = false;
    grp.add(m);
  }
  return grp;
}

// ───────────── 자른 그림(1·2단계)의 물길. J = (−0.85, 1.40) ─────────────
export const CUT_LEN = { A: 1.15, R: 4.31, B: 3.53 } as const;

/** 자른 그림 길 위의 점(s = 길 시작에서의 거리, x = 내려간 거리) → out 에 (x, y) */
export function cutDotAt(path: 'A' | 'R' | 'B', s: number, x: number, out: [number, number]): void {
  if (path === 'A') {
    out[0] = -2.0 + s;
    out[1] = 1.4;
    return;
  }
  const yb = 0.62 + (0.3 - x) / 2;
  if (path === 'R') {
    const c1 = 0.45;
    const c2 = 0.64;
    const c3 = c2 + (0.21 - x / 2); // G1
    const c4 = c3 + 0.22; // G2
    const c5 = c4 + (0.8 + x / 2);
    if (s < c1) {
      out[0] = -0.85;
      out[1] = 1.4 + s;
    } else if (s < c2) {
      out[0] = -0.85 + (s - c1);
      out[1] = 1.85;
    } else if (s < c3) {
      out[0] = -0.66;
      out[1] = 1.85 + (s - c2);
    } else if (s < c4) {
      out[0] = -0.66 + (s - c3);
      out[1] = 2.06 - x / 2;
    } else if (s < c5) {
      out[0] = -0.44;
      out[1] = 2.06 - x / 2 + (s - c4);
    } else {
      out[0] = -0.44 + (s - c5);
      out[1] = 2.86;
    }
    return;
  }
  const m1 = 0.63 + x / 2;
  const m2 = m1 + 0.69;
  const m3 = m2 + (0.37 - x / 2);
  if (s < m1) {
    out[0] = -0.85;
    out[1] = 1.4 - s;
  } else if (s < m2) {
    out[0] = -0.85 + (s - m1);
    out[1] = yb;
  } else if (s < m3) {
    out[0] = -0.16;
    out[1] = yb - (s - m2);
  } else {
    out[0] = -0.16 - (s - m3);
    out[1] = 0.4;
  }
}

/** 닫히는 틈 구간의 점 크기 배수(그 외 1) */
export function cutDotScale(path: 'A' | 'R' | 'B', s: number, x: number): number {
  if (path === 'R') {
    const c3 = 0.64 + (0.21 - x / 2);
    return s > c3 - 0.1 && s < c3 + 0.34 ? Math.min(1, x / 0.05) : 1;
  }
  if (path === 'B') {
    const m1 = 0.63 + x / 2;
    return s > m1 + 0.49 && s < m1 + 0.69 ? Math.min(1, (0.3 - x) / 0.05) : 1;
  }
  return 1;
}

// ───────────── 0단계 회로의 물길. J = (−0.35, 2.55), M = (−0.35, 0.62) ─────────────
export const CIR_LEN = { A: 4.23, R: 5.63, B: 1.93 } as const;
/** 색이 바뀌는 구간의 누적 길이(A: 아래 가로·왼 세로 경계, R: 위 가로·오른 세로 경계) */
export const CIR_SEG = { A: [1.15, 3.08] as const, R: [1.85, 3.78] as const };

/** 0단계 길 위의 점 → out 에 (x, y) */
export function cirDotAt(path: 'A' | 'R' | 'B', s: number, out: [number, number]): void {
  if (path === 'A') {
    if (s < 1.15) {
      out[0] = -0.35 - s;
      out[1] = 0.62;
    } else if (s < 3.08) {
      out[0] = -1.5;
      out[1] = 0.62 + (s - 1.15);
    } else {
      out[0] = -1.5 + (s - 3.08);
      out[1] = 2.55;
    }
  } else if (path === 'R') {
    if (s < 1.85) {
      out[0] = -0.35 + s;
      out[1] = 2.55;
    } else if (s < 3.78) {
      out[0] = 1.5;
      out[1] = 2.55 - (s - 1.85);
    } else {
      out[0] = 1.5 - (s - 3.78);
      out[1] = 0.62;
    }
  } else {
    out[0] = -0.35;
    out[1] = 2.55 - s;
  }
}
