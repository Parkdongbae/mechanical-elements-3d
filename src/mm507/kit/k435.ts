// 435 워런 중앙 배출 터빈 전용 키트 — 상수·바퀴 각·원호 날개 윤곽·물 입자 길(닫힌 식)·화살표
// 설계표 docs/mm507-sheets/435.md 의 「키트 추가」 절 그대로.
// 바닥 틀 배치: 판화의 평면도(xy)를 눕힌다 — 기존 정면 좌표 (x, y−O_y, z) → 세계 (x, H + z, −(y−O_y)).
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { mesh, shapeFrom, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;

export const K435 = {
  O: [0, 1.7] as V2,
  OMEGA: 0.628319, // rad/s, 시계
  PERIOD: 10,
  TB: 0.5,
  RG: [0.99, 1.3] as V2,
  RW: [0.71, 0.95] as V2,
  QG: [1.3, -0.35854] as V2,
  RGA: 0.35854,
  DAG: 74.5813,
  LG: 0.466702,
  QB: [0.95, 0.31671] as V2,
  RBA: 0.31671,
  DAB: -52.3588,
  LB: 0.28942,
  TH: 0.03,
  AGE: 3.0,
  C_K: [0.153151, 0.278151, 0.403151, 0.028151],
  LANES_Z: [0.0, 0.06],
  // 안내 통로 들어감 / 통로 끝 / 틈 끝 / 바퀴 통로 끝 / 원판 위를 가운데 구멍(반지름 0.10)까지
  ENDS: [0.3, 1.077836, 1.157836, 1.640202, 2.860202]
};

export function state435(t: number): { theta: number } {
  return { theta: -K435.OMEGA * t };
}

/** 날개 원호 중심선 위 13 점(바깥 끝 각 0 기준) 과 바깥쪽 법선 */
function centerline(kind: 'guide' | 'bucket'): { p: V2; n: V2 }[] {
  const g = kind === 'guide';
  const q = g ? K435.QG : K435.QB;
  const R = g ? K435.RGA : K435.RBA;
  const a0 = (g ? 90 : -90) * DEG;
  const da = (g ? K435.DAG : K435.DAB) * DEG;
  const out: { p: V2; n: V2 }[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = a0 + (da * i) / 12;
    out.push({ p: [q[0] + R * Math.cos(a), q[1] + R * Math.sin(a)], n: [Math.cos(a), Math.sin(a)] });
  }
  return out;
}

/** 날개 윤곽 다각형 점(세계 xy, O 기준). 안내: 15° + 22.5°·idx, 바퀴: 18°·idx 돌림 */
export function vaneOutline435(kind: 'guide' | 'bucket', idx: number): V2[] {
  const rot = (kind === 'guide' ? 15 + 22.5 * idx : 18 * idx) * DEG;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const cl = centerline(kind);
  const h = K435.TH / 2;
  const a = cl.map(({ p, n }): V2 => [p[0] + n[0] * h, p[1] + n[1] * h]);
  const b = cl.map(({ p, n }): V2 => [p[0] - n[0] * h, p[1] - n[1] * h]).reverse();
  return [...a, ...b].map(([x, y]): V2 => [x * c - y * s, x * s + y * c]);
}

export function vane435(kind: 'guide' | 'bucket', idx: number): THREE.Shape {
  return shapeFrom(vaneOutline435(kind, idx));
}

const polar = (x: number, y: number): { r: number; deg: number } => ({ r: Math.hypot(x, y), deg: Math.atan2(y, x) / DEG });

/** 터빈 속 물 입자 하나의 위치(통로 k, 나이 age) — r 은 O 에서, phi 는 도(바퀴 로컬이 아니라 터빈 평면 기준) */
export function dropPos435(k: number, age: number): { r: number; phi: number; visible: boolean } {
  const E = K435.ENDS;
  const gk = 26.25 + 22.5 * k;
  const wk = 8.831 + 22.5 * k;
  const a = age;
  if (a < 0 || a >= E[4]!) return { r: 0, phi: 0, visible: false };
  if (a < E[0]!) return { r: 1.45 - 0.5 * a, phi: gk, visible: true };
  if (a < E[1]!) {
    const s = 0.6 * (a - E[0]!);
    const al = (90 + (K435.DAG * s) / K435.LG) * DEG;
    const x = K435.QG[0] + K435.RGA * Math.cos(al);
    const y = K435.QG[1] + K435.RGA * Math.sin(al);
    const p = polar(x, y);
    return { r: p.r, phi: p.deg + gk, visible: true };
  }
  if (a < E[2]!) {
    const u = (a - E[1]!) / 0.08;
    return { r: 0.99 - 0.04 * u, phi: 10.831 + 22.5 * k - 2 * u, visible: true };
  }
  const spin = -36 * (a - E[2]!);
  if (a < E[3]!) {
    const s = 0.6 * (a - E[2]!);
    const al = (-90 + (K435.DAB * s) / K435.LB) * DEG;
    const x = K435.QB[0] + K435.RBA * Math.cos(al);
    const y = K435.QB[1] + K435.RBA * Math.sin(al);
    const p = polar(x, y);
    return { r: p.r, phi: wk + spin + p.deg, visible: true };
  }
  // 바퀴 날개를 벗어난 물: 바퀴 원판 위를 곧장 안쪽 가운데 구멍(r 0.10)까지 모임
  return { r: 0.71 - 0.5 * (a - E[3]!), phi: wk + spin + 10, visible: true };
}

// ───────────────────────── 바닥 틀 배치(세계 좌표) ─────────────────────────
export type V3 = [number, number, number];

export const W435 = {
  H: 1.0, // 바퀴 판(터빈 원점) 높이
  TANK: { x0: 1.2, x1: 2.0, z0: -1.85, z1: -1.2, floorY: 1.82, topY: 2.85, surfY: 2.65 },
  P0: [1.55, 1.8, -1.4] as V3, // 탱크 바닥 구멍에서 관이 나가는 자리
  RING_R: 1.45, // 바깥 물길 가운데 선 반지름
  PHI_IN: 45, // 관이 닿는 바깥 물길 위치(위에서 본 도, 판화 방향)
  V_PIPE: 1.6,
  T0: 0.5, // 탱크 안에서 관 입구까지
  T2: 0.37, // 관 끝에서 바깥 물길로 떨어짐
  W_RING: 1.4 / 1.45, // 바깥 물길 각속도 rad/s(시계)
  MOUTH_Y: 1.2, // 관 끝 높이
  G: 3.0, // 보기 좋게 줄인 중력
  HOLE_R: 0.1, // 점이 떨어지는 가운데 반지름
  Y_LAND: 0.275, // 물받이 물속 점 높이
  BASIN_Y: 0.3, // 물받이 수면
  CH_Y: 0.26, // 아래 물길 수면
  Z_NOTCH: 0.78,
  Z_END: 1.86,
  V_BASIN: 0.45,
  V_CH: 0.6,
  LIFE: 16, // 한 점의 되풀이 주기(초)
  SLOT: 1.0 // 같은 통로·갈래 점 사이 간격(초)
};

export const mouth435 = (): V3 => {
  const a = W435.PHI_IN * DEG;
  return [W435.RING_R * Math.cos(a), W435.MOUTH_Y, -W435.RING_R * Math.sin(a)];
};

const mod360 = (a: number): number => ((a % 360) + 360) % 360;

interface Life435 {
  d: number; // 안내 통로로 꺾어 들어가는 때(나이 a = 0)까지 걸린 시간
  tPipeEnd: number;
  ringT: number;
  landX: number;
  landZ: number;
  tFall: number;
  tBasin: number;
  tCh: number;
  total: number;
}
const lifeCache: (Life435 | undefined)[] = [];

export function life435(k: number): Life435 {
  const c = lifeCache[k];
  if (c) return c;
  const P0 = W435.P0;
  const P1 = mouth435();
  const tPipe = Math.hypot(P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]) / W435.V_PIPE;
  const gk = 26.25 + 22.5 * k;
  const ringT = (mod360(W435.PHI_IN - gk) * DEG) / W435.W_RING;
  const d = W435.T0 + tPipe + W435.T2 + ringT;
  const E = K435.ENDS;
  const wk = 8.831 + 22.5 * k;
  const landPhi = (wk - 36 * (E[4]! - E[2]!) + 10) * DEG;
  const landX = W435.HOLE_R * Math.cos(landPhi);
  const landZ = -W435.HOLE_R * Math.sin(landPhi);
  const tFall = Math.sqrt((2 * (W435.H - W435.Y_LAND)) / W435.G);
  const tBasin = Math.hypot(landX, W435.Z_NOTCH - landZ) / W435.V_BASIN;
  const tCh = (W435.Z_END - W435.Z_NOTCH) / W435.V_CH;
  const out: Life435 = { d, tPipeEnd: W435.T0 + tPipe, ringT, landX, landZ, tFall, tBasin, tCh, total: d + E[4]! + tFall + tBasin + tCh };
  lifeCache[k] = out;
  return out;
}

/** 슬롯 동기용 보정: 안내 통로 나이 a = u − d 가 (t + C_K) mod 0.5 와 같아지도록 */
export const syncOffset435 = (k: number): number => K435.C_K[k % 4]! + life435(k).d;

const lerp = (a: number, b: number, s: number): number => a + (b - a) * s;
const lerp3 = (a: V3, b: V3, s: number): V3 => [lerp(a[0], b[0], s), lerp(a[1], b[1], s), lerp(a[2], b[2], s)];

/**
 * 물 점 하나의 세계 위치. 통로 k, 갈래 lane(0·1), 나이 u(탱크에서 떠난 뒤 초) — 시간 만의 닫힌 식.
 * 높이는 탱크 → 관 → 바깥 물길 → 안내 날개 → 바퀴 → 가운데 구멍(낙하) → 물받이 → 아래 물길로 줄기만 한다.
 */
export function dotWorld435(k: number, lane: number, u: number): { p: V3; scale: number } {
  const L = life435(k);
  const none = { p: [0, 0, 0] as V3, scale: 0 };
  if (u < 0 || u >= L.total) return none;
  const H = W435.H;
  const lz = K435.LANES_Z[lane]!;
  const sgn = lane === 0 ? -1 : 1;
  const scale = Math.min(1, u / 0.15, (L.total - u) / 0.2);
  const T = W435.TANK;
  const P0 = W435.P0;
  const P1 = mouth435();
  const tPipe = L.tPipeEnd - W435.T0;
  // 관 방향에 수직인 수평 단위벡터(갈래 어긋남용)
  const dx = P1[0] - P0[0];
  const dz = P1[2] - P0[2];
  const dm = Math.hypot(dx, dz);
  const sx = (-dz / dm) * sgn;
  const sz = (dx / dm) * sgn;
  const off = (p: V3, w: number): V3 => [p[0] + sx * w, p[1], p[2] + sz * w];

  // 탱크 안 → 관 입구
  if (u < W435.T0) {
    const s = u / W435.T0;
    const start: V3 = [T.x0 + 0.12 + 0.18 * (k % 4), 2.3 + 0.05 * ((k * 5) % 4), T.z0 + 0.1 + 0.12 * Math.floor(k / 4)];
    return { p: off(lerp3(start, P0, s), lerp(0.05, 0.015, s)), scale };
  }
  // 관(내리막)
  if (u < L.tPipeEnd) {
    return { p: off(lerp3(P0, P1, (u - W435.T0) / tPipe), 0.015), scale };
  }
  // 관 끝에서 바깥 물길로 떨어짐(제곱 곡선: 높이가 줄기만 함)
  const u2 = u - L.tPipeEnd;
  if (u2 < W435.T2) {
    const s = u2 / W435.T2;
    const y = P1[1] - (P1[1] - (H + lz)) * s * s;
    return { p: off([P1[0], y, P1[2]], 0.015 * (1 - s)), scale };
  }
  // 바깥 물길을 시계로 돎(높이 일정)
  const u3 = u2 - W435.T2;
  if (u3 < L.ringT) {
    const phi = (W435.PHI_IN - (u3 * W435.W_RING) / DEG) * DEG;
    return { p: [W435.RING_R * Math.cos(phi), H + lz, -W435.RING_R * Math.sin(phi)], scale };
  }
  // 안내 날개 사이 → 바퀴 날개 → 원판 위를 가운데로(터빈 평면의 원래 식)
  const a = u - L.d;
  const E = K435.ENDS;
  if (a < E[4]!) {
    const q = dropPos435(k, a);
    const ph = q.phi * DEG;
    const z = a >= E[3]! ? lz * (1 - (a - E[3]!) / (E[4]! - E[3]!)) : lz;
    return { p: [q.r * Math.cos(ph), H + z, -q.r * Math.sin(ph)], scale };
  }
  // 가운데 구멍으로 떨어짐
  const u4 = a - E[4]!;
  if (u4 < L.tFall) {
    return { p: [L.landX, H - 0.5 * W435.G * u4 * u4, L.landZ], scale };
  }
  // 물받이 안에서 물길 입구로
  const u5 = u4 - L.tFall;
  const w = sgn * 0.03;
  if (u5 < L.tBasin) {
    const s = u5 / L.tBasin;
    return { p: [lerp(L.landX, 0, s) + w * s, W435.Y_LAND, lerp(L.landZ, W435.Z_NOTCH, s)], scale };
  }
  // 아래 물길을 바닥 틀 가장자리까지(조금씩 내려감)
  const s = Math.min(1, (u5 - L.tBasin) / L.tCh);
  return { p: [w, lerp(W435.Y_LAND, 0.235, s), lerp(W435.Z_NOTCH, W435.Z_END, s)], scale };
}

/** +x 곧은 화살표, 원점 = 꼬리 */
export function flowArrow435(len: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0x2f7fe0, 0.8);
  const headL = 0.1;
  const shaftL = len - headL;
  const shaft = mesh(new THREE.CylinderGeometry(0.014, 0.014, shaftL, 14), mat);
  shaft.rotation.z = -Math.PI / 2;
  shaft.position.x = shaftL / 2;
  const head = mesh(new THREE.ConeGeometry(0.045, headL, 18), mat);
  head.rotation.z = -Math.PI / 2;
  head.position.x = shaftL + headL / 2;
  shaft.castShadow = false;
  head.castShadow = false;
  g.add(shaft, head);
  return g;
}

/** 시계 방향 호 화살표(원점 중심, a0 → a1 도, a0 > a1), 머리는 a1 쪽 */
export function arcArrow435(r: number, a0Deg: number, a1Deg: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0xd8362f, 0.85);
  const headL = 0.14;
  const aEnd = a1Deg * DEG + headL / r;
  const pts: THREE.Vector3[] = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const a = a0Deg * DEG + ((aEnd - a0Deg * DEG) * i) / n;
    pts.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 0));
  }
  const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.017, 10, false), mat);
  tube.castShadow = false;
  const a1 = a1Deg * DEG;
  const tan = new THREE.Vector3(Math.sin(a1), -Math.cos(a1), 0);
  const head = mesh(new THREE.ConeGeometry(0.055, headL, 18), mat);
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  const tip = new THREE.Vector3(r * Math.cos(a1), r * Math.sin(a1), 0);
  head.position.copy(tip).addScaledVector(tan, -headL / 2);
  head.castShadow = false;
  g.add(tube, head);
  return g;
}
