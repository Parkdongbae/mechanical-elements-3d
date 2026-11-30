// 391 두 랙으로 왕복을 회전으로 전용 키트 — 상수 K391, 랙(윤곽·메시), 안내 홈 고리 길과 홈 판, 팔꿈치 레버·짧은 막대, 자세(state391)
// 설계표 docs/mm507-sheets/391.md 의 치수·식 그대로. 구동 입력은 시간 t 하나(주기 6 초), 나머지는 모두 닫힌 식.
import * as THREE from 'three';
import { castIron, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, pathFrom, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const M = 0.03;
const PITCH = Math.PI * M;

export const K391 = {
  G: [0, 2.05] as V2,
  M,
  Z: 20,
  RP: 0.3,
  S: 5 * PITCH,
  YB: 0.95,
  YT: 0.95 + 5 * PITCH,
  A_OUT: 16 * DEG,
  T: 6,
  PIN_A_X: 0.4,
  PIN_GROOVE: [-0.3, 1.5] as V2,
  ARC_R: Math.hypot(0.3, 1.5),
  ARC_A0: Math.atan2(1.5, -0.3),
  ARC_A1: Math.atan2(1.5, -0.3) + 16 * DEG,
  Q_R: [-0.03, 1.54] as V2,
  F: [0.62, 3.18] as V2,
  RC: 0.45,
  LK: 0.35,
  RD: 0.1,
  AD: [1.45, 3.12] as V2,
  TOOTH_Y0: 0.346018,
  TOOTH_HR: 0.035211,
  TOOTH_HT: 0.010643,
  TOOTH_N: 12,
  PITCH
};

// ───────────────────────── 기하 도우미 ─────────────────────────

/** z 축 방향 원기둥(반지름 r, z0 ~ z1, 중심 (x, y)) */
export function zCyl391(r: number, z0: number, z1: number, x: number, y: number, c0 = 0, c1 = 0, segs = 28): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, 0, z1 - z0, c0, c1), segs);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z0);
  return g;
}

/** 선분 p0 → p1 을 따라 반폭 hw 인 평평한 막대(z0 ~ z1) */
function segBox(p0: V2, p1: V2, hw: number, z0: number, z1: number): THREE.BufferGeometry {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const l = Math.hypot(dx, dy);
  const nx = (-dy / l) * hw;
  const ny = (dx / l) * hw;
  const g = extrude(
    shapeFrom([
      [p0[0] - nx, p0[1] - ny],
      [p1[0] - nx, p1[1] - ny],
      [p1[0] + nx, p1[1] + ny],
      [p0[0] + nx, p0[1] + ny]
    ]),
    z1 - z0,
    0
  );
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

// ───────────────────────── 랙 ─────────────────────────

export interface RackOutline391 {
  outer: V2[];
  holes: V2[][];
}

/** 랙 A(왼쪽) 윤곽(로컬: 원점 = 핀 a, +x = 바퀴 쪽, 반시계). 톱니 막대 + 이 12 + 옆 막대·위 가로팔·아래 다리. 구멍 = 창 + 핀 구멍 */
export function rackOutline391(): RackOutline391 {
  const { TOOTH_Y0, TOOTH_HR, TOOTH_HT } = K391;
  const XR = 0.0625; // 막대 오른쪽 면(이 뿌리)
  const XT = 0.13; // 이끝
  const XB = 0.0615; // 이 뿌리 기준 x
  // 뿌리 x 0.0625 에서의 이 반폭(옆면 직선을 0.001 늘임)
  const hr = TOOTH_HR - ((XR - XB) / (XT - XB)) * (TOOTH_HR - TOOTH_HT);
  const outer: V2[] = [
    [-0.15, -0.06],
    [XR, -0.06]
  ];
  for (let k = 0; k < K391.TOOTH_N; k++) {
    const yk = TOOTH_Y0 + k * PITCH;
    outer.push([XR, yk - hr], [XT, yk - TOOTH_HT], [XT, yk + TOOTH_HT], [XR, yk + hr]);
  }
  outer.push([XR, 1.58], [-0.33, 1.58], [-0.33, 1.46], [-0.15, 1.46]);
  const window: V2[] = [
    [-0.12, 0.03],
    [-0.03, 0.03],
    [-0.03, 1.46],
    [-0.12, 1.46]
  ];
  return { outer, holes: [window] };
}

/** 랙 그룹(원점 = 핀 a). side 'L' = 랙 A(몸 `rackL`), 'R' = 랙 A1(x 뒤집음, 몸 `rackR`) */
export function rack391(side: 'L' | 'R'): THREE.Group {
  const sx = side === 'L' ? 1 : -1;
  const flip = (p: V2): V2 => [p[0] * sx, p[1]];
  const g = new THREE.Group();
  g.name = side === 'L' ? 'rackLGroup' : 'rackRGroup';
  const { outer, holes } = rackOutline391();
  const shape = shapeFrom(outer.map(flip));
  for (const h of holes) shape.holes.push(pathFrom(h.map(flip)));
  shape.holes.push(circlePath(0, 0, 0.026));
  const body = mesh(extrude(shape, 0.08, 0, 24), paint(0xc8553d));
  body.name = side === 'L' ? 'rackL' : 'rackR';
  body.userData.outline = outer.map(flip);
  g.add(body);

  // 홈 핀(뒤로 나와 홈 통로에 듦, 몸 속에 0.005 묻음)
  const gp = K391.PIN_GROOVE;
  const pin = mesh(zCyl391(0.025, -0.11, -0.035, gp[0] * sx, gp[1], 0.003, 0), steel());
  pin.name = side === 'L' ? 'groovePinL' : 'groovePinR';
  g.add(pin);

  // 추 팔(darkSteel, 앞쪽 z 0.035 ~ 0.08, 몸에 0.005 묻음) + 추(무쇠 구)
  const arm0: V2 = side === 'L' ? [-0.05, 0.02] : [0.05, 0.02];
  const arm1: V2 = side === 'L' ? [-0.3, 0.04] : [-0.26, 0.04];
  const arm = mesh(segBox(arm0, arm1, 0.015, 0.035, 0.08), darkSteel());
  arm.name = side === 'L' ? 'weightArmL' : 'weightArmR';
  g.add(arm);
  const sph = new THREE.SphereGeometry(0.08, 32, 20);
  sph.translate(arm1[0], arm1[1], 0.06);
  const w = mesh(sph, castIron());
  w.name = side === 'L' ? 'weightL' : 'weightR';
  g.add(w);

  // 레버 막대 핀(오른쪽 랙만)
  if (side === 'R') {
    const q = K391.Q_R;
    const qp = mesh(zCyl391(0.018, 0.035, 0.07, q[0], q[1], 0, 0.002, 20), steel());
    qp.name = 'leverPinQ';
    g.add(qp);
  }
  return g;
}

// ───────────────────────── 안내 홈 ─────────────────────────

/** 안내 홈 고리 길(핀 중심이 지나는 길) — 반시계로 닫힌 점열. 'L' = 왼쪽 홈, 'R' = 거울(오른쪽) */
export function groovePath391(side: 'L' | 'R'): V2[] {
  const { ARC_R, ARC_A0, ARC_A1, YB, YT } = K391;
  const xin = -0.7;
  const xout = -0.4 + ARC_R * Math.cos(ARC_A1);
  const pts: V2[] = [];
  // 1. 안쪽 곧은 길(위로)
  pts.push([xin, YB + 1.5], [xin, YT + 1.5]);
  // 2. 위 원호(중심 (−0.40, YT), 각 A0 → A1 반시계)
  const N = 24;
  for (let i = 1; i < N; i++) {
    const a = ARC_A0 + ((ARC_A1 - ARC_A0) * i) / N;
    pts.push([-0.4 + ARC_R * Math.cos(a), YT + ARC_R * Math.sin(a)]);
  }
  // 3. 바깥 곧은 길(아래로)
  pts.push([xout, YT + ARC_R * Math.sin(ARC_A1)], [xout, YB + ARC_R * Math.sin(ARC_A1)]);
  // 4. 아래 원호(중심 (−0.40, YB), 각 A1 → A0)
  for (let i = 1; i < N; i++) {
    const a = ARC_A1 - ((ARC_A1 - ARC_A0) * i) / N;
    pts.push([-0.4 + ARC_R * Math.cos(a), YB + ARC_R * Math.sin(a)]);
  }
  if (side === 'L') return pts;
  return pts.map((p) => [-p[0], p[1]] as V2).reverse();
}

/** 반시계 닫힌 다각형을 바깥으로 d(음수면 안으로) 옮긴 점열 — 열린 모서리는 둥글게, 닫힌 모서리는 뾰족하게 */
function offsetLoop(pts: V2[], d: number): V2[] {
  const n = pts.length;
  const out: V2[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n]!;
    const p1 = pts[i]!;
    const p2 = pts[(i + 1) % n]!;
    const l1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const e1: V2 = [(p1[0] - p0[0]) / l1, (p1[1] - p0[1]) / l1];
    const e2: V2 = [(p2[0] - p1[0]) / l2, (p2[1] - p1[1]) / l2];
    const n1: V2 = [e1[1], -e1[0]];
    const n2: V2 = [e2[1], -e2[0]];
    const dot = n1[0] * n2[0] + n1[1] * n2[1];
    const cross = e1[0] * e2[1] - e1[1] * e2[0];
    if (dot < 0.9995 && ((cross > 0 && d > 0) || (cross < 0 && d < 0))) {
      const ang = Math.acos(Math.max(-1, Math.min(1, dot))) * (cross > 0 ? 1 : -1);
      const steps = Math.max(2, Math.ceil(Math.abs(ang) / (10 * DEG)));
      for (let k = 0; k <= steps; k++) {
        const a = (ang * k) / steps;
        const c = Math.cos(a);
        const s = Math.sin(a);
        out.push([p1[0] + d * (n1[0] * c - n1[1] * s), p1[1] + d * (n1[0] * s + n1[1] * c)]);
      }
    } else {
      const f = d / (1 + dot);
      out.push([p1[0] + f * (n1[0] + n2[0]), p1[1] + f * (n1[1] + n2[1])]);
    }
  }
  return out;
}

/** 홈 판 그룹(`grooveL`/`grooveR`) — 바닥판(무쇠) + 바깥 벽·섬(푸른 회색) + 받침 기둥 둘. userData.outline = 고리 길 점 */
export function groovePlate391(side: 'L' | 'R'): THREE.Group {
  const sx = side === 'L' ? -1 : 1; // 받침 기둥 x 부호(왼쪽 −)
  const path = groovePath391(side);
  const g = new THREE.Group();
  g.name = side === 'L' ? 'grooveL' : 'grooveR';
  g.userData.outline = path.map((p) => [p[0], p[1]] as V2);

  const floorShape = shapeFrom(offsetLoop(path, 0.078));
  const floorGeo = extrude(floorShape, 0.04, 0.006, 24);
  floorGeo.translate(0, 0, -0.14);
  const floor = mesh(floorGeo, castIron());
  floor.name = side === 'L' ? 'grooveFloorL' : 'grooveFloorR';
  g.add(floor);

  // 바깥 벽: 고리 길 바깥 0.028 ~ 0.078 (바닥판에 0.005 묻음, 앞면 z −0.05)
  const wallShape = shapeFrom(offsetLoop(path, 0.078));
  wallShape.holes.push(pathFrom(offsetLoop(path, 0.028)));
  const wallGeo = extrude(wallShape, 0.075, 0.004, 24);
  wallGeo.translate(0, 0, -0.0875);
  const wall = mesh(wallGeo, paint(0x4f6f8f));
  wall.name = side === 'L' ? 'grooveWallL' : 'grooveWallR';
  g.add(wall);

  // 섬: 고리 길 안으로 0.028 보다 안쪽
  const islandGeo = extrude(shapeFrom(offsetLoop(path, -0.028)), 0.075, 0.004, 24);
  islandGeo.translate(0, 0, -0.0875);
  const island = mesh(islandGeo, paint(0x4f6f8f));
  island.name = side === 'L' ? 'grooveIslandL' : 'grooveIslandR';
  g.add(island);

  // 받침 기둥 둘(뒤판 → 바닥판 뒷면, 양끝 0.005 ~ 0.01 묻음)
  const posts = merge([zCyl391(0.04, -0.31, -0.155, 0.9 * sx, 2.5, 0, 0, 24), zCyl391(0.04, -0.31, -0.155, 0.9 * sx, 2.75, 0, 0, 24)]);
  const post = mesh(posts, castIron());
  post.name = side === 'L' ? 'groovePostsL' : 'groovePostsR';
  g.add(post);
  return g;
}

// ───────────────────────── 팔꿈치 레버 C · 짧은 막대 ─────────────────────────

/** 폴리라인 중심선 pts 를 반폭 hw 로 부풀린 양쪽 가장자리(진행 방향 왼쪽·오른쪽) */
function band(pts: V2[], hw: number): { left: V2[]; right: V2[] } {
  const left: V2[] = [];
  const right: V2[] = [];
  const nrm = (a: V2, b: V2): V2 => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  };
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const nPrev = i > 0 ? nrm(pts[i - 1]!, p) : null;
    const nNext = i < pts.length - 1 ? nrm(p, pts[i + 1]!) : null;
    const a = nPrev ?? nNext!;
    const b = nNext ?? nPrev!;
    const dot = a[0] * b[0] + a[1] * b[1];
    const f = hw / (1 + dot);
    const m: V2 = [(a[0] + b[0]) * f, (a[1] + b[1]) * f];
    left.push([p[0] + m[0], p[1] + m[1]]);
    right.push([p[0] - m[0], p[1] - m[1]]);
  }
  return { left, right };
}

/** 레버 C 그룹(원점 = 굴대 F, 로컬 +x = F → K). 몸 `leverC`(z 0.07 ~ 0.10) + K 핀 */
export function leverParts391(): { body: THREE.Mesh; kPin: THREE.Mesh } {
  const main: V2[] = [
    [0, 0],
    [K391.RC, 0],
    [0.55, -0.03],
    [0.62, -0.08]
  ];
  const { left, right } = band(main, 0.02);
  const poly: V2[] = [[-0.1, -0.015], [0, -0.015], ...right, ...left.slice().reverse(), [0, 0.015], [-0.1, 0.015]];
  const armGeo = extrude(shapeFrom(poly), 0.03, 0.002, 12);
  armGeo.translate(0, 0, 0.085);
  // 굴대 보스 고리(안 0.026 바깥 0.045, 앞뒤로 0.002 더 나옴)
  const ring = lathe(tubeProfile(0.026, 0.045, 0, 0.034, 0.003), 36);
  ring.rotateX(Math.PI / 2);
  ring.translate(0, 0, 0.068);
  const body = mesh(merge([armGeo, ring]), paint(0x2f6db5));
  body.name = 'leverC';
  // K 핀: 레버를 뚫고 0.005 나옴, 뒤로는 짧은 막대 눈까지
  const kPin = mesh(zCyl391(0.018, 0.045, 0.105, K391.RC, 0, 0, 0.002, 20), steel());
  kPin.name = 'leverPinK';
  return { body, kPin };
}

/** 짧은 막대(`leverLink`) — 원점 = K 눈 중심, +x 방향으로 길이 0.35, z 0.045 ~ 0.065. 양 끝 눈 고리 안 0.019 바깥 0.035 */
export function link391(): THREE.Mesh {
  const L = K391.LK;
  const hw = 0.015;
  const r = 0.035;
  const ph = Math.asin(hw / r);
  const c = Math.cos(ph) * r;
  const s = new THREE.Shape();
  s.moveTo(c, hw);
  s.lineTo(L - c, hw);
  s.absarc(L, 0, r, Math.PI - ph, -(Math.PI - ph), true);
  s.lineTo(c, -hw);
  s.absarc(0, 0, r, -ph, ph - 2 * Math.PI, true);
  s.holes.push(circlePath(0, 0, 0.019), circlePath(L, 0, 0.019));
  const geo = extrude(s, 0.02, 0.002, 24);
  geo.translate(0, 0, 0.055);
  const m = mesh(geo, darkSteel());
  m.name = 'leverLink';
  return m;
}

export interface Lever391 {
  K: V2;
  lambda: number;
  D: V2;
}

/** Q(랙 A1 의 레버 핀 자리) → 레버 끝 K(F 중심 반지름 RC 원과 Q 중심 반지름 LK 원의 교점 중 x 가 작은 것), 레버 각 λ, 용수철 쪽 끝 D */
export function lever391(Q: V2): Lever391 {
  const { F, RC, LK, RD } = K391;
  const dx = Q[0] - F[0];
  const dy = Q[1] - F[1];
  const d = Math.hypot(dx, dy);
  const a = (RC * RC - LK * LK + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, RC * RC - a * a));
  const ux = dx / d;
  const uy = dy / d;
  const k1: V2 = [F[0] + a * ux - h * uy, F[1] + a * uy + h * ux];
  const k2: V2 = [F[0] + a * ux + h * uy, F[1] + a * uy - h * ux];
  const K = k1[0] < k2[0] ? k1 : k2;
  const lambda = Math.atan2(K[1] - F[1], K[0] - F[0]);
  const D: V2 = [F[0] - RD * Math.cos(lambda), F[1] - RD * Math.sin(lambda)];
  return { K, lambda, D };
}

// ───────────────────────── 자세 ─────────────────────────

export interface State391 {
  tc: number;
  n: number;
  yc: number;
  aL: number;
  aR: number;
  phi: number;
  Q: V2;
  K: V2;
  lambda: number;
  D: V2;
  springLen: number;
  /** 0 올라감(A 물림) · 1 위 끝(랙 바뀜) · 2 내려감(A1 물림) · 3 아래 끝(랙 바뀜) */
  phase: 0 | 1 | 2 | 3;
}

const sm = (u: number): number => (1 - Math.cos(Math.PI * u)) / 2;

/** 위상 시간표 하나(주기 6 초)에서 모든 자세 — 결정적 */
export function state391(t: number): State391 {
  const { T, YB, YT, S, RP, A_OUT, AD } = K391;
  const n = Math.floor(t / T);
  const tc = t - n * T;
  let yc: number;
  let aL: number;
  let aR: number;
  let phi: number;
  let phase: 0 | 1 | 2 | 3;
  if (tc < 2.4) {
    yc = YB + S * sm(tc / 2.4);
    aL = 0;
    aR = A_OUT;
    phi = -(yc - YB) / RP;
    phase = 0;
  } else if (tc < 3.0) {
    const g = sm((tc - 2.4) / 0.6);
    yc = YT;
    aL = A_OUT * g;
    aR = A_OUT * (1 - g);
    phi = -Math.PI / 2;
    phase = 1;
  } else if (tc < 5.4) {
    yc = YT - S * sm((tc - 3.0) / 2.4);
    aL = A_OUT;
    aR = 0;
    phi = -Math.PI / 2 - (YT - yc) / RP;
    phase = 2;
  } else {
    const g = sm((tc - 5.4) / 0.6);
    yc = YB;
    aL = A_OUT * (1 - g);
    aR = A_OUT * g;
    phi = -Math.PI;
    phase = 3;
  }
  phi -= n * Math.PI;
  // Q = a_R + R(−α_R)·Q_R
  const c = Math.cos(-aR);
  const s = Math.sin(-aR);
  const qr = K391.Q_R;
  const Q: V2 = [K391.PIN_A_X + qr[0] * c - qr[1] * s, yc + qr[0] * s + qr[1] * c];
  const lv = lever391(Q);
  const springLen = Math.hypot(AD[0] - lv.D[0], AD[1] - lv.D[1]);
  return { tc, n, yc, aL, aR, phi, Q, K: lv.K, lambda: lv.lambda, D: lv.D, springLen, phase };
}
