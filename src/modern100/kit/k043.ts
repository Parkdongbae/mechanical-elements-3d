// 043 타이어 공기 밸브 — 시각만의 닫힌 식·공기 점의 길·절반 회전체(revHalf). 설계표 docs/modern100-sheets/043.md.
import * as THREE from 'three';
import { lathe, mesh, polygonFace, type V2 } from '../../models/parts/geom';
import { paint, rubber, steel } from '../../models/materials';
import { named } from './k001b';

export const T = 8;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
const cl = (x: number): number => Math.max(0, Math.min(1, x));
/** 0→1 로 부드럽게(적분이 I) */
export const S = (x: number): number => {
  const u = cl(x);
  return u * u * (3 - 2 * u);
};
export const I = (x: number): number => {
  const u = cl(x);
  return u * u * u - (u * u * u * u) / 2;
};

export interface Drive {
  /** 한 주기 안의 시각 */
  p: number;
  /** 누르는 것이(핀에 닿기 전) 내려간 거리 */
  a: number;
  /** 핀·턱받이·마개가 내려간 거리(0 = 닫힘) */
  d: number;
  /** 누르는 것 그룹의 높이 */
  yh: number;
  /** 흐른 공기 거리(누적, 한 주기에 1.44) */
  q: number;
  /** 뚜껑이 올라간 높이 */
  c: number;
  /** 뚜껑이 푼 나사 길이(회전 각 = 2π·spin/0.06) */
  spin: number;
}

export function newDrive(): Drive {
  return { p: 0, a: 0, d: 0, yh: 2.22, q: 0, c: 0, spin: 0 };
}

/** 시각 t(초)만으로 정해진 자세. out 을 채워 돌려준다 */
export function drive(t: number, out: Drive): Drive {
  const p = mod(t, T);
  const a = 0.12 * (S((p - 1) / 0.8) - S((p - 6) / 0.8));
  const d = 0.14 * (S((p - 1.8) / 0.6) - S((p - 5.4) / 0.6));
  let o: number;
  if (p < 1.8) o = 0;
  else if (p < 2.4) o = 0.6 * I((p - 1.8) / 0.6);
  else if (p < 5.4) o = 0.3 + (p - 2.4);
  else if (p < 6) o = 3.3 + (p - 5.4) - 0.6 * I((p - 5.4) / 0.6);
  else o = 3.6;
  const spin = 0.18 * (S((p - 1) / 2.4) - S((p - 5.6) / 2.4));
  out.p = p;
  out.a = a;
  out.d = d;
  out.yh = 2.22 - a - d;
  out.q = 0.4 * (3.6 * Math.floor(t / T) + o);
  out.spin = spin;
  out.c = spin + 0.4 * (S((p - 3.4) / 0.6) - S((p - 5) / 0.6));
  return out;
}

// ───────────── 절반 회전체 ─────────────
const matOf = (kind: 'paint' | 'rubber' | 'steel', color: number): THREE.MeshStandardMaterial =>
  kind === 'rubber' ? rubber({ color }) : kind === 'steel' ? steel({ color }) : paint(color);

/**
 * 절반 회전체: 뒤쪽 절반(z ≤ 0) 몸통 + 앞 잘린 면 둘(z = 0, +z 를 봄)을 한 그룹에.
 * 단면은 [반지름, y]. 시계 방향이면 뒤집고, 맨 끝에 첫 점을 다시 붙여 라테를 닫는다.
 */
export function revHalf(section: V2[], color: number, cutColor: number, name: string, kind: 'paint' | 'rubber' | 'steel' = 'paint'): THREE.Group {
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
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) > 1e-9) sec.push([first[0], first[1]]);
  grp.add(named(mesh(lathe(sec, 48, Math.PI / 2, Math.PI), matOf(kind, color)), `${name}Body`));
  const cutMat = paint(cutColor, { roughness: 0.6 });
  for (const sg of [1, -1] as const) {
    const pts = sec.map(([r, y]) => [sg * r, y] as V2);
    if (sg < 0) pts.reverse(); // −x 면도 앞(+z)을 보게 반시계 유지
    const m = named(mesh(polygonFace(pts), cutMat), `${name}Cut${sg > 0 ? 'A' : 'B'}`);
    m.castShadow = false;
    m.receiveShadow = false;
    grp.add(m);
  }
  return grp;
}

// ───────────── 공기의 길(오른쪽 줄. O(.085, 1.36) 에서 잔다 — 아래쪽이 +) ─────────────
/** 아래쪽 길의 총 길이(d 와 무관하게 일정) */
export const LOWER_LEN = 0.12 + 0.22 + 0.64 + Math.hypot(0.645, 0.1); // 1.6327
const UP1 = Math.hypot(0.13, 0.06);
const UP3 = UP1 + 0.55 + Math.hypot(0.045, 0.03);
/** 위쪽 길의 고정 구간(O → (.17, 2.50))까지의 길이 */
export const UP_FIXED = UP3 + 0.5;

/** 아래쪽 길 위의 점(b = O 에서의 거리) → out 에 (x, y) */
export function lowerAt(b: number, d: number, out: [number, number]): void {
  const g1 = 0.12 + d / 2;
  const g2 = g1 + 0.22;
  const g3 = g2 + 0.64 - d / 2;
  let x = 0.085;
  let y = 1.36;
  let r = b;
  if (r <= g1) {
    y = 1.36 - r;
  } else if (r <= g2) {
    x = 0.085 + (r - g1);
    y = 1.24 - d / 2;
  } else if (r <= g3) {
    x = 0.305;
    y = 1.24 - d / 2 - (r - g2);
  } else {
    const f = Math.min(1, (r - g3) / Math.hypot(0.645, 0.1));
    x = 0.305 + 0.645 * f;
    y = 0.6 - 0.1 * f;
  }
  out[0] = x;
  out[1] = y;
}

/** 위쪽 길의 총 길이(1단계는 펌프 높이 yh 를 따라간다) */
export function upperLen(yh: number, stage: 1 | 2): number {
  if (stage === 1) return UP_FIXED + Math.hypot(0.065, yh + 0.52 - 2.5) + 0.42;
  return UP_FIXED + Math.hypot(0.05, 0.08) + Math.hypot(0.73, 0.14);
}

/** 위쪽 길 위의 점(dist = O 에서 위로 잰 거리) → out 에 (x, y) */
export function upperAt(dist: number, yh: number, stage: 1 | 2, out: [number, number]): void {
  let r = Math.max(0, dist);
  let x = 0.085;
  let y = 1.36;
  const walk = (dx: number, dy: number, len: number): void => {
    if (r <= 0) return;
    const f = Math.min(1, r / len);
    x += dx * f;
    y += dy * f;
    r -= f * len;
  };
  walk(0.13, 0.06, UP1);
  walk(0, 0.55, 0.55);
  walk(-0.045, 0.03, Math.hypot(0.045, 0.03));
  walk(0, 0.5, 0.5);
  if (stage === 1) {
    walk(-0.065, yh + 0.52 - 2.5, Math.hypot(0.065, yh + 0.52 - 2.5));
    walk(0, 0.42, 0.42);
  } else {
    walk(0.05, 0.08, Math.hypot(0.05, 0.08));
    walk(0.73, 0.14, Math.hypot(0.73, 0.14));
  }
  out[0] = x;
  out[1] = y;
}
