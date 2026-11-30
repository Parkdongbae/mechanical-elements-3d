// 437 소용돌이형 수차 전용 키트 — 소용돌이 나선 식(r_i), 기운 버킷(louverBucket437), 화살표, 물 입자 닫힌 식(state437).
// 설계표 docs/mm507-sheets/437.md 의 치수·식 그대로. 바퀴 각 θ = (π/2)·t 하나만 시간표.
// 평면 좌표 (x, yo, z): 판화(위에서 본 평면도)를 바퀴 중심 기준으로 둔 좌표. yo = 판화 위쪽(+), z = 위쪽(높이).
// 세계 = (X0 + x, H + z, Z0 − yo) — 모델이 평면 그룹을 x 축으로 −90° 돌려 같은 변환을 만든다.
import * as THREE from 'three';
import { glow, paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { setMM } from './mm';

const DEG = Math.PI / 180;

export const K437 = {
  /** 바퀴 중심(평면 좌표) */
  C: [0, 0] as [number, number],
  /** 바퀴 중심의 세계 x·z, 바퀴 판 윗면의 세계 높이 */
  X0: 0.3,
  Z0: 0.3,
  H: 1.15,
  R_WHEEL: 0.8,
  R_HUB: 0.125,
  OMEGA: Math.PI / 2,
  /** 물받이(바퀴 밑 둥근 통) 안 수면의 세계 높이 · 안쪽 반지름 */
  BASIN_SURF: 0.4,
  BASIN_R: 0.7,
  /** 흘러나가는 물길 끝(세계 z) */
  TROUGH_END_Z: 2.05
};

/** 나선 안쪽 반지름 r_i(α) — α 도(90° → −235° 로 시계 방향, 1.48 → 0.86) */
export const spiralIn437 = (aDeg: number): number => 1.48 - (0.62 * (90 - aDeg)) / 325;
/** 나선 바깥 반지름 */
export const spiralOut437 = (aDeg: number): number => spiralIn437(aDeg) + 0.06;
/** 바퀴 중심 C 에서 반지름 r, 각 α(도) 인 평면 점 */
export const polar437 = (r: number, aDeg: number): [number, number] => [r * Math.cos(aDeg * DEG), r * Math.sin(aDeg * DEG)];

type P3 = [number, number, number];

// ───────────── 기운 버킷 ─────────────

/** 기운 판 윗면 z_l(a): 시계 쪽 끝 a0 에서 −0.04, 반시계 쪽 끝 a0 + 45° 에서 −0.20 */
const zLouver = (a: number, a0: number): number => -0.04 - (0.16 * (a - a0)) / 45;

/** 꼭짓점 8 개(윗면 4 + 아랫면 4)로 만든 볼록 덩어리 — 면마다 바깥으로 향하게 감는다 */
function prismTris(top: P3[], bot: P3[], out: number[]): void {
  const pts = [...top, ...bot];
  const cx = pts.reduce((s, p) => s + p[0], 0) / 8;
  const cy = pts.reduce((s, p) => s + p[1], 0) / 8;
  const cz = pts.reduce((s, p) => s + p[2], 0) / 8;
  // 사각형 면 여섯 — 꼭짓점 번호: 윗면 0 1 2 3, 아랫면 4 5 6 7
  const quads = [
    [0, 1, 2, 3],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [1, 2, 6, 5],
    [2, 3, 7, 6],
    [3, 0, 4, 7]
  ];
  const tri = (a: P3, b: P3, c: P3): void => {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const mx = (a[0] + b[0] + c[0]) / 3 - cx;
    const my = (a[1] + b[1] + c[1]) / 3 - cy;
    const mz = (a[2] + b[2] + c[2]) / 3 - cz;
    const flip = nx * mx + ny * my + nz * mz < 0;
    const p = flip ? [a, c, b] : [a, b, c];
    for (const q of p) out.push(q[0], q[1], q[2]);
  };
  for (const [i, j, k, l] of quads) {
    tri(pts[i!]!, pts[j!]!, pts[k!]!);
    tri(pts[i!]!, pts[k!]!, pts[l!]!);
  }
}

/**
 * 기운 버킷 한 개 — 바퀴 판 구멍(반지름 rIn ~ rOut, 각 a0 ~ a0 + 45°) 아래(바닥 쪽)에 붙은 쐐기 상자.
 * 기운 판(두께 0.012)은 시계 쪽 끝 z −0.04 에서 반시계 쪽 끝 −0.20 까지 깊어지고, 안·바깥 볼이 판 밑까지 막는다.
 * 반시계 쪽 끝(a0 + 45°)은 열린 구멍이다. 그룹 원점 = 바퀴 중심, 각은 그룹 안 각(바퀴와 함께 돎).
 */
export function louverBucket437(a0Deg: number, rIn: number, rOut: number): THREE.Group {
  const g = new THREE.Group();
  const N = 10;
  const T = 0.012;
  const e = 0.002; // 판 뒷면에 묻히는 양
  const tris: number[] = [];
  const at = (r: number, aDeg: number, z: number): P3 => [r * Math.cos(aDeg * DEG), r * Math.sin(aDeg * DEG), z];
  for (let k = 0; k < N; k++) {
    const aA = a0Deg + (45 * k) / N;
    const aB = a0Deg + (45 * (k + 1)) / N;
    const zA = zLouver(aA, a0Deg);
    const zB = zLouver(aB, a0Deg);
    // 기운 판: 안·바깥 볼 쪽으로 0.004 파고듦
    prismTris(
      [at(rIn - 0.004, aA, zA), at(rOut + 0.004, aA, zA), at(rOut + 0.004, aB, zB), at(rIn - 0.004, aB, zB)],
      [at(rIn - 0.004, aA, zA - T), at(rOut + 0.004, aA, zA - T), at(rOut + 0.004, aB, zB - T), at(rIn - 0.004, aB, zB - T)],
      tris
    );
    // 안 볼: 반지름 rIn − 0.012 ~ rIn, 바퀴 판 뒷면(−0.04)에 e 묻힘 ~ 기운 판 밑
    prismTris(
      [at(rIn - T, aA, -0.04 + e), at(rIn, aA, -0.04 + e), at(rIn, aB, -0.04 + e), at(rIn - T, aB, -0.04 + e)],
      [at(rIn - T, aA, zA - T), at(rIn, aA, zA - T), at(rIn, aB, zB - T), at(rIn - T, aB, zB - T)],
      tris
    );
    // 바깥 볼: 반지름 rOut ~ rOut + 0.012
    prismTris(
      [at(rOut, aA, -0.04 + e), at(rOut + T, aA, -0.04 + e), at(rOut + T, aB, -0.04 + e), at(rOut, aB, -0.04 + e)],
      [at(rOut, aA, zA - T), at(rOut + T, aA, zA - T), at(rOut + T, aB, zB - T), at(rOut, aB, zB - T)],
      tris
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  geo.computeVertexNormals(); // 비색인 — 면마다 평평하게
  const m = mesh(geo, paint(0xf08c1e, { roughness: 0.5 }));
  m.name = 'louverMesh437';
  g.add(m);
  return g;
}

// ───────────── 화살표 ─────────────

const markLayer = (o: THREE.Object3D): void => {
  o.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
  });
};

/** 곧은 화살표 — 원기둥 r 0.012 + 원뿔 r 0.035 길이 0.06, 로컬 +x 방향, 길이 len(꼬리 → 뿔 끝). 검사 표식 kind 'arrow' */
export function arrow437(len: number, color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(color, 0.9);
  const shaftLen = Math.max(0.01, len - 0.06);
  const shaft = new THREE.CylinderGeometry(0.012, 0.012, shaftLen, 14);
  shaft.rotateZ(-Math.PI / 2);
  shaft.translate(shaftLen / 2, 0, 0);
  g.add(mesh(shaft, mat));
  const head = new THREE.ConeGeometry(0.035, 0.06, 16);
  head.rotateZ(-Math.PI / 2);
  head.translate(len - 0.03 + 0.0, 0, 0);
  g.add(mesh(head, mat));
  markLayer(g);
  setMM(g, { kind: 'arrow' });
  return g;
}

/** 점을 지나는 부드러운 관(CatmullRom, r 0.015) + 끝 원뿔 — 흐름 화살표. 검사 표식 kind 'arrow' */
export function flowArrow437(points: THREE.Vector3[], color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(color, 0.9);
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
  const body = new THREE.TubeGeometry(curve, 40, 0.015, 10, false);
  g.add(mesh(body, mat));
  const end = curve.getPoint(1);
  const dir = curve.getTangent(1).normalize();
  const head = new THREE.ConeGeometry(0.045, 0.1, 16);
  const cone = mesh(head, mat);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  cone.position.copy(end).addScaledVector(dir, -0.04); // 뿔 밑이 관 끝 쪽에 묻히게
  g.add(cone);
  markLayer(g);
  setMM(g, { kind: 'arrow' });
  return g;
}

// ───────────── 닫힌 식 ─────────────

const frac = (x: number): number => x - Math.floor(x);

/** 물 입자 하나: 세계 x, y, z 와 크기 배율(들어오고 나갈 때 0 → 1 → 0) */
export type Dot437 = [number, number, number, number];

export interface State437 {
  theta: number;
  dots: Dot437[];
}

const { X0, Z0, H } = K437;
/** 평면 좌표 → 세계 */
export const toWorld437 = (x: number, yo: number, z: number): P3 => [X0 + x, H + z, Z0 - yo];

/** 바퀴 그룹 좌표 → 평면(바퀴가 위에서 보아 시계로 th 만큼 돌아 있음) */
const wheelToPlan = (lx: number, ly: number, th: number): [number, number] => {
  const c = Math.cos(th);
  const s = Math.sin(th);
  return [lx * c + ly * s, -lx * s + ly * c];
};

// ── 위에서 아래로 흐르는 공급 경로(물탱크 → 맑은 물길 → 덮개 입구 → 소용돌이) ──
const SUP_Y = H + 0.1; // 물길 속 물 높이(물 몸체 z 0 ~ 0.2 의 가운데)
const LANE = 1.145; // 덮개 입구 가운데 yo = 소용돌이 시작 반지름(0.81 + 1.48)/2
const spiralR = (a: number): number => Math.max(0.835, (0.81 + spiralIn437(a)) / 2);

/** 직선·곡선 앞 토막(탱크 속 내려옴 → 탱크 출구 → 맑은 물길 → 덮개 입구 물길)의 (x, y) 표본과 누적 길이 */
const SUP_PTS: [number, number][] = [];
for (let i = 0; i <= 24; i++) {
  const w = i / 24;
  SUP_PTS.push([-1.78 + 0.59 * w, SUP_Y + 0.6 * (1 - w) * (1 - w)]); // 탱크 속(높이는 줄기만 함)
}
SUP_PTS.push([X0 - 0.74, SUP_Y], [X0, SUP_Y]);
const SUP_CUM: number[] = [0];
for (let i = 1; i < SUP_PTS.length; i++) SUP_CUM.push(SUP_CUM[i - 1]! + Math.hypot(SUP_PTS[i]![0] - SUP_PTS[i - 1]![0], SUP_PTS[i]![1] - SUP_PTS[i - 1]![1]));
const SUP_S1 = SUP_CUM[SUP_CUM.length - 1]!;
/** 소용돌이 토막 길이(α 90° → −235°, r 가운데 반지름) */
let spLen = 0;
for (let a = 90; a > -235; a -= 1) spLen += spiralR(a) * DEG;
const SUP_V = 0.85;
const SUP_LIFE = (SUP_S1 + spLen) / SUP_V;
const SUP_N = 28;
const SUP_LANES = [-0.15, 0, 0.15];

function supplyPos(s: number, off: number): P3 {
  if (s < SUP_S1) {
    let i = 1;
    while (i < SUP_CUM.length - 1 && SUP_CUM[i]! < s) i++;
    const k = (s - SUP_CUM[i - 1]!) / (SUP_CUM[i]! - SUP_CUM[i - 1]!);
    const x = SUP_PTS[i - 1]![0] + (SUP_PTS[i]![0] - SUP_PTS[i - 1]![0]) * k;
    const y = SUP_PTS[i - 1]![1] + (SUP_PTS[i]![1] - SUP_PTS[i - 1]![1]) * k;
    return [x, y, Z0 - (LANE + off)];
  }
  // 소용돌이: 같은 속도로 α 를 90° 에서 시계 방향으로 — 시작 60° 동안 곁 줄(off)이 가운데로 모임
  let a = 90;
  let acc = SUP_S1;
  while (a > -235 && acc + spiralR(a) * DEG < s) {
    acc += spiralR(a) * DEG;
    a -= 1;
  }
  const aa = a - (s - acc) / (spiralR(a) * DEG);
  const ramp = Math.max(0, 1 - (90 - aa) / 60);
  const [px, py] = polar437(spiralR(aa) + off * ramp, aa);
  return toWorld437(px, py, 0.1);
}

// ── 버킷 한 줄(바퀴 안 날개 사이 → 판 구멍 → 기운 판 → 구멍 끝에서 뿜어 → 포물선 → 물받이 → 낮은 물길) ──
const BK_N = 9;
const A0S = [45, -45, 225, 135];
const T1 = 0.9; // 날개 사이로 안쪽으로
const T2 = 0.15; // 판 구멍으로 내려감
const T3 = 0.35; // 기운 판 위를 반시계 끝으로
const JET_VH = 1.6; // 구멍 끝에서 바퀴에 대한 반시계 수평 속력
const JET_VZ = -0.5; // 구멍 끝에서 아래로 향하는 속력
const GRAV = 9.8;
const Z_EXIT = zLouver(45, 0) + 0.03; // 구멍 끝 가운데 높이(기운 판 위)
const Z_LAND = K437.BASIN_SURF - H;
// 4.9τ² − JET_VZ·τ − (Z_EXIT − Z_LAND) = 0 의 양의 근
const T4 = (JET_VZ + Math.sqrt(JET_VZ * JET_VZ + 2 * GRAV * (Z_EXIT - Z_LAND))) / GRAV;
const T5 = 1.2; // 물받이 안에서 물길 문턱까지
const BK_LIFE = 4.2;
const T6 = BK_LIFE - T1 - T2 - T3 - T4 - T5; // 낮은 물길
const NOTCH_R = 0.62;
const TROUGH_YO0 = -NOTCH_R;
const TROUGH_YO1 = Z0 - K437.TROUGH_END_Z;
/** 낮은 물길 바닥 윗면 높이(문턱 쪽 0.34 → 끝 0.22) — 모델의 물길과 같은 식 */
export const troughFloorY437 = (p: number): number => 0.34 - 0.12 * p;
const wrapPi = (d: number): number => {
  let x = d;
  while (x > Math.PI) x -= 2 * Math.PI;
  while (x <= -Math.PI) x += 2 * Math.PI;
  return x;
};

function bucketDot(t: number, b: number, j: number): Dot437 {
  const a0 = A0S[b]!;
  const am = a0 + 22.5;
  const a1 = a0 + 45;
  const age = frac(j / BK_N + t / BK_LIFE) * BK_LIFE;
  const u = age / BK_LIFE;
  const sc = Math.min(1, u / 0.03, (1 - u) / 0.06);
  const th = K437.OMEGA * t;
  let w: P3;
  if (age < T1) {
    const p = age / T1;
    const r = 0.78 - 0.44 * p;
    const [x, y] = wheelToPlan(r * Math.cos(am * DEG), r * Math.sin(am * DEG), th);
    w = toWorld437(x, y, 0.1);
  } else if (age < T1 + T2) {
    const p = (age - T1) / T2;
    const r = 0.34 - 0.02 * p;
    const [x, y] = wheelToPlan(r * Math.cos(am * DEG), r * Math.sin(am * DEG), th);
    w = toWorld437(x, y, 0.1 - (0.1 - (zLouver(am, a0) + 0.03)) * p);
  } else if (age < T1 + T2 + T3) {
    const p = (age - T1 - T2) / T3;
    const a = am + (a1 - am) * p;
    const [x, y] = wheelToPlan(0.32 * Math.cos(a * DEG), 0.32 * Math.sin(a * DEG), th);
    w = toWorld437(x, y, zLouver(a, a0) + 0.03);
  } else {
    // 구멍을 떠난 시각 te 의 구멍 자리·방향을 잡아 세계에서 포물선으로 — 더는 바퀴와 함께 돌지 않는다
    const te = t - (age - T1 - T2 - T3);
    const the = K437.OMEGA * te;
    const [ex, ey] = wheelToPlan(0.32 * Math.cos(a1 * DEG), 0.32 * Math.sin(a1 * DEG), the);
    const [dx, dy] = wheelToPlan(-Math.sin(a1 * DEG), Math.cos(a1 * DEG), the);
    // 바퀴에 대한 반시계 속도 + 구멍 자체의 시계 방향 속도(ω × r)
    const vx = JET_VH * dx + K437.OMEGA * ey;
    const vy = JET_VH * dy - K437.OMEGA * ex;
    const tau = age - T1 - T2 - T3;
    if (tau < T4) {
      w = toWorld437(ex + vx * tau, ey + vy * tau, Z_EXIT + JET_VZ * tau - 0.5 * GRAV * tau * tau);
    } else {
      const lx = ex + vx * T4;
      const ly = ey + vy * T4;
      const q = tau - T4;
      if (q < T5) {
        const p = q / T5;
        const r0 = Math.hypot(lx, ly);
        const b0 = Math.atan2(ly, lx);
        const bn = -Math.PI / 2;
        const bb = b0 + wrapPi(bn - b0) * p;
        const rr = r0 + (NOTCH_R - r0) * p;
        w = toWorld437(rr * Math.cos(bb), rr * Math.sin(bb), Z_LAND + 0.0);
      } else {
        const p = (q - T5) / T6;
        const zq = Z0 - (TROUGH_YO0 + (TROUGH_YO1 - TROUGH_YO0) * p);
        const pf = Math.max(0, (zq - (Z0 + 0.74)) / (K437.TROUGH_END_Z - Z0 - 0.74));
        const yo = TROUGH_YO0 + (TROUGH_YO1 - TROUGH_YO0) * p;
        const wy = troughFloorY437(pf) + 0.06;
        w = [X0, wy, Z0 - yo];
      }
    }
  }
  return [w[0], w[1], w[2], sc];
}

/**
 * 분사 줄기: 구멍을 떠난 순간부터 물받이 수면에 닿을 때까지만 그리는 촘촘한 입자(구멍마다 JN 개).
 * 떠난 시각 te = t − 나이 의 구멍 자리·방향에서 세계 포물선 — 반시계 쪽으로 비스듬히 아래로 휘어 떨어진다.
 */
const JN = 12;
function jetDot(t: number, b: number, j: number): Dot437 {
  const a1 = (A0S[b]! + 45) * DEG;
  const age = frac(j / JN + t / T4) * T4;
  const te = t - age;
  const the = K437.OMEGA * te;
  const [ex, ey] = wheelToPlan(0.32 * Math.cos(a1), 0.32 * Math.sin(a1), the);
  const [dx, dy] = wheelToPlan(-Math.sin(a1), Math.cos(a1), the);
  const vx = JET_VH * dx + K437.OMEGA * ey;
  const vy = JET_VH * dy - K437.OMEGA * ex;
  const w = toWorld437(ex + vx * age, ey + vy * age, Z_EXIT + JET_VZ * age - 0.5 * GRAV * age * age);
  return [w[0], w[1], w[2], Math.min(1, age / 0.02, (T4 - age) / 0.03)];
}

export function state437(t: number): State437 {
  const theta = K437.OMEGA * t;
  const dots: Dot437[] = [];
  // 1. 공급 줄 28(탱크 → 맑은 물길 → 덮개 입구 → 소용돌이, 곁 줄 3)
  for (let j = 0; j < SUP_N; j++) {
    const u = frac(j / SUP_N + t / SUP_LIFE);
    const p = supplyPos(u * (SUP_S1 + spLen), SUP_LANES[j % 3]!);
    dots.push([p[0], p[1], p[2], Math.min(1, u / 0.02, (1 - u) / 0.03)]);
  }
  // 2. 버킷 줄 36(버킷 4 × 9)
  for (let b = 0; b < 4; b++) for (let j = 0; j < BK_N; j++) dots.push(bucketDot(t, b, j));
  // 3. 분사 줄기 48(구멍 4 × 12)
  for (let b = 0; b < 4; b++) for (let j = 0; j < JN; j++) dots.push(jetDot(t, b, j));
  return { theta, dots };
}
