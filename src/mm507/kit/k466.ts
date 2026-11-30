// 466 수압 프레스 전용 키트 — 상수·닫힌 식 운동(state466)·꺾인 관(pipe466)
// 설계표 docs/mm507-sheets/466.md 의 식 그대로(동작 절 1~7). 모든 값은 시간 t 만의 함수.
import * as THREE from 'three';
import { lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';

const DEG = Math.PI / 180;

export const K466 = {
  XP: 0.67, // 플런저 축 x
  XR: -0.83, // 램 축 x
  ZC: 0.16,
  DE: 0.34, // 지레 머리 핀 ~ 왼쪽 끝 핀
  DH: 0.94, // 머리 핀 ~ 손잡이 끝
  Q: [0.36, 1.72] as [number, number],
  K: 0.75, // 흔들 받침 길이
  LM: 26 * DEG,
  TP: 1.6, // 한 번 누르는 시간
  N: 10,
  TC: 20,
  YTOP: 0,
  YBOT: 0,
  S: 0,
  DR: 0,
  RM: 0
};

/** 지레 각 λ 에서 [Ex, Ey, Y] */
function geo(lam: number): [number, number, number] {
  const ex = K466.XP - K466.DE * Math.cos(lam);
  const dx = ex - K466.Q[0];
  const ey = K466.Q[1] + Math.sqrt(K466.K * K466.K - dx * dx);
  return [ex, ey, ey - K466.DE * Math.sin(lam)];
}
K466.YTOP = geo(-K466.LM)[2];
K466.YBOT = geo(K466.LM)[2];
K466.S = K466.YTOP - K466.YBOT;
K466.DR = K466.S / 16;
K466.RM = K466.DR * K466.N;

const mod = (a: number, m: number): number => ((a % m) + m) % m;
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const frac = (x: number): number => x - Math.floor(x);
const g = (s: number): number => s - Math.sin(2 * Math.PI * s) / (2 * Math.PI);

function lamAt(t: number): number {
  const tc = mod(t, K466.TC);
  return tc < K466.TP * K466.N ? -K466.LM * Math.cos((2 * Math.PI * tc) / K466.TP) : -K466.LM;
}

/** 길 위 점 목록(3D) — 길이와 거리 s 의 점 */
export interface Path466 {
  pts: [number, number, number][];
  len: number;
  at(s: number): [number, number, number];
}
export function makePath466(pts: [number, number, number][]): Path466 {
  const seg: number[] = [];
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    seg.push(l);
    len += l;
  }
  return {
    pts,
    len,
    at(s: number): [number, number, number] {
      let r = mod(s, len);
      for (let i = 0; i < seg.length; i++) {
        const l = seg[i]!;
        if (r <= l || i === seg.length - 1) {
          const a = pts[i]!;
          const b = pts[i + 1]!;
          const u = l > 0 ? Math.min(1, r / l) : 0;
          return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
        }
        r -= l;
      }
      return pts[0]!;
    }
  };
}

const Z = K466.ZC;
export const PATH_SUCTION = makePath466([
  [0.67, 0.4, Z],
  [0.67, 1.32, Z]
]);
export const PATH_DELIVERY = makePath466([
  [0.67, 1.32, Z],
  [0.45, 1.32, Z],
  [0.45, 1.56, Z],
  [0.14, 1.56, Z],
  [0.14, 0.88, Z],
  [-0.5, 0.88, Z]
]);
export const PATH_RETURN = makePath466([
  [-0.5, 0.88, Z],
  [0.14, 0.88, Z],
  [0.14, 1.56, Z],
  [0.23, 1.56, Z],
  [0.23, 1.69, Z],
  [0.23, 1.69, 0.44],
  [0.23, 1.2, 0.44],
  [0.42, 1.14, 0.44]
]);

export const N_SUCTION = 12;
export const N_DELIVERY = 26;
export const N_RETURN = 16;
export const N_FALL = 5;

/** 실린더 바깥 벽면 x(−0.83 + 0.40) 보다 왼쪽(벽 속)에서는 물 점을 그리지 않는다 */
const WALL_X = -0.43;

type P3 = [number, number, number] | null;

export interface State466 {
  tc: number;
  lam: number;
  E: [number, number];
  Y: number;
  v: number;
  phiS: number;
  phiD: number;
  R: number;
  m: number;
  h: number;
  b: number;
  Pq: number;
  Us: number;
  D: number;
  B: number;
  Lw: number;
  suction: P3[];
  delivery: P3[];
  ret: P3[];
  falls: P3[];
}

/** t(초) → 자세·부피·물 입자 위치. 지레 각만 시간표, 나머지는 닫힌 식 */
export function state466(t: number): State466 {
  const { TP, N, TC, DR, RM, S, YTOP, YBOT } = K466;
  const tc = mod(t, TC);
  const lam = lamAt(t);
  const [ex, ey, Y] = geo(lam);
  const yAt = (tt: number): number => geo(lamAt(tt))[2];
  const v = tc >= 15.99 || tc < 0.01 ? 0 : (yAt(t + 0.001) - yAt(t - 0.001)) / 0.002;
  const phiS = 40 * DEG * clamp(v / 0.08, 0, 1);
  const phiD = 40 * DEG * clamp(-v / 0.08, 0, 1);
  const u = tc - TP * N;
  let m = 0;
  if (u >= 0 && u < 0.5) m = 0.07 * g(u / 0.5);
  else if (u >= 0.5 && u < 3.5) m = 0.07;
  else if (u >= 3.5 && u < 4) m = 0.07 * (1 - g((u - 3.5) / 0.5));

  let R: number;
  let n = 0;
  let ph = 0;
  if (tc < TP * N) {
    n = Math.floor(tc / TP);
    ph = tc - TP * n;
    R = n * DR + (ph < TP / 2 ? (YTOP - Y) / 16 : DR);
  } else if (u < 0.5) R = RM;
  else if (u < 3.5) R = RM * (1 - g((u - 0.5) / 3));
  else R = 0;

  const h = Math.min(0.57, 2.47 - (1.85 + R));
  const b = Math.pow(0.57 / h, 0.3);
  const Pq = clamp((R - 0.05) / 0.1363, 0, 1);

  const pumping = tc < TP * N;
  const D = pumping ? 16 * R : 16 * RM;
  const Us = pumping ? n * S + (ph > TP / 2 ? Y - YBOT : 0) : N * S;
  const B = tc >= 16.5 ? RM - R : 0;
  const Lw = pumping ? 0.98 - 0.03793 * Us : 0.98 - 0.6068 * R;

  const suction: P3[] = [];
  const delivery: P3[] = [];
  const ret: P3[] = [];
  const falls: P3[] = [];
  for (let i = 0; i < N_SUCTION; i++) {
    if (!pumping) {
      suction.push(null);
      continue;
    }
    const p = PATH_SUCTION.at((i * 0.92) / N_SUCTION + 3 * Us);
    suction.push(p[1] > 1.14 && p[1] < 1.19 ? null : p);
  }
  for (let i = 0; i < N_DELIVERY; i++) {
    const p = pumping ? PATH_DELIVERY.at((i * PATH_DELIVERY.len) / N_DELIVERY + 3 * D) : null;
    delivery.push(p !== null && p[0] < WALL_X ? null : p); // 실린더 벽 속으로 들어간 점은 숨김
  }
  const retOn = u > 0.5 && u < 3.5;
  for (let i = 0; i < N_RETURN; i++) {
    const p = retOn ? PATH_RETURN.at((i * PATH_RETURN.len) / N_RETURN + 20 * B) : null;
    ret.push(p !== null && p[0] < WALL_X ? null : p);
  }
  const fallOn = u > 0.6 && u < 3.4;
  for (let j = 0; j < N_FALL; j++) {
    const q = frac(j / N_FALL + t / 0.25);
    falls.push(fallOn ? [0.43 + 0.03 * q, 1.12 - (1.12 - Lw) * q * q, 0.44] : null);
  }
  return {
    tc,
    lam,
    E: [ex, ey],
    Y,
    v,
    phiS,
    phiD,
    R,
    m,
    h,
    b,
    Pq,
    Us,
    D,
    B,
    Lw,
    suction,
    delivery,
    ret,
    falls
  };
}

/**
 * 꺾인 관 — 점 사이마다 토막 관(안 rIn 이 있으면 속이 빈 관, 없으면 속이 찬 원통)과 꺾인 곳 구(바깥 r).
 * 모든 토막을 한 메시로 합친다. 첫 점에서 마지막 점까지.
 */
export function pipe466(points: THREE.Vector3[], r: number, mat: THREE.Material, rIn = 0): THREE.Mesh {
  const geos: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const d = b.clone().sub(a);
    const len = d.length();
    d.normalize();
    const prof: [number, number][] = rIn > 0 ? tubeProfile(rIn, r, 0, len) : [[0, 0], [r, 0], [r, len], [0, len]];
    const gg = lathe(prof, 32);
    gg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d));
    gg.translate(a.x, a.y, a.z);
    geos.push(gg);
  }
  for (let i = 1; i < points.length - 1; i++) {
    const s = new THREE.SphereGeometry(r, 24, 16);
    s.translate(points[i]!.x, points[i]!.y, points[i]!.z);
    geos.push(s);
  }
  return mesh(merge(geos), mat);
}
