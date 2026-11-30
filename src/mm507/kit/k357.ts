// 357 자이로스코프 조속기 전용 키트 — 상수·닫힌 식 운동 state357·틀 H·바퀴 A·만능 이음·굽은 막대 C·레버 N·고정 받침·장식 틀·스프링 끝.
// 설계표 docs/mm507-sheets/357.md 의 치수·식을 그대로 옮겼다. "H 좌표" = 틀 H 와 함께 도는 좌표(원점 = 세로축, y 는 세계 위, x 는 B 바깥 끝 쪽).
import * as THREE from 'three';
import { brass, bronze, castIron, glass, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, shapeFrom, sweepPlanar, tubeProfile, type V2 } from '../../models/parts/geom';
import { circleIntersect } from './misc';

export const K357 = {
  ZC: 0.275,
  YO: 1.6,
  S: [-0.44, 1.6] as V2,
  U_S: -0.12,
  E_S: 0.3,
  WHEEL_S: 0.1,
  LC: 0.51,
  XF: 0.05,
  DY: 0.85,
  Q: [-0.55, 2.4] as V2,
  N1: [0.04, -0.26] as V2,
  N2: [-0.9, 0.28] as V2,
  AL: [-1.45, 1.8] as V2,
  LP: 0.8739,
  G_ROOT: 1.4546,
  /** t = 0 에서 피니언 I 의 이가 G 이 사이로 들어가는 바퀴 위상(라디안) — 근접 캡처·수치 검산으로 정함 */
  PHI0: 0,
  C_PTS: [
    [0.296307, 1.55307],
    [0.34, 1.62],
    [0.34, 1.96],
    [0.3, 2.0],
    [0.05, 1.999649]
  ] as V2[]
};

export interface State357 {
  theta: number;
  omega: number;
  thetaP: number;
  psiH: number;
  beta: number;
  delta: number;
  U: V2;
  E: V2;
  yF: number;
  yD: number;
  nu: number;
  phiA: number;
  n1: V2;
  n2: V2;
}

/** 357번 운동식(t = 초, 한 주기 10 초) */
export function state357(t: number): State357 {
  const w = 0.628319 * t;
  const theta = 2.0 * t - 1.591549 * (Math.cos(w) - 1);
  const omega = 2.0 + Math.sin(w);
  const thetaP = 2 * theta;
  const psiH = theta + Math.PI / 2;
  const beta = 0.261799 - (0.20944 * (omega * omega - 1)) / 8;
  const cb = Math.cos(beta);
  const sb = Math.sin(beta);
  const U: V2 = [K357.U_S * cb, K357.YO + 0.12 * sb];
  const delta = Math.atan2(0.12 * sb, 0.44 - 0.12 * cb);
  const E: V2 = [K357.E_S * cb, K357.YO - K357.E_S * sb];
  const yF = E[1] + Math.sqrt(K357.LC * K357.LC - (E[0] - K357.XF) ** 2);
  const yD = yF + K357.DY;
  // 막대 P 길이 고정: n1 = Q 둘레 반지름 |N1| 원 위, D 둘레 LP 원 위. n1 이 Q 아래쪽인 해
  const rN = Math.hypot(K357.N1[0], K357.N1[1]);
  const a0 = Math.atan2(K357.N1[1], K357.N1[0]);
  let nu = 0;
  let best = 9;
  for (const up of [true, false]) {
    const p = circleIntersect(K357.Q, rN, [0, yD], K357.LP, up);
    if (!p) continue;
    let n = Math.atan2(p[1] - K357.Q[1], p[0] - K357.Q[0]) - a0;
    while (n > Math.PI) n -= 2 * Math.PI;
    while (n < -Math.PI) n += 2 * Math.PI;
    if (Math.abs(n) < best) {
      best = Math.abs(n);
      nu = n;
    }
  }
  const cn = Math.cos(nu);
  const sn = Math.sin(nu);
  const rot = (p: V2): V2 => [K357.Q[0] + cn * p[0] - sn * p[1], K357.Q[1] + sn * p[0] + cn * p[1]];
  return { theta, omega, thetaP, psiH, beta, delta, U, E, yF, yD, nu, phiA: 3 * theta + K357.PHI0, n1: rot(K357.N1), n2: rot(K357.N2) };
}

/** 밸브 막대 높이 y_F 의 한 주기 최저·최고(실제 시간표) */
export const VALVE357 = (() => {
  let lo = 9;
  let hi = -9;
  for (let i = 0; i <= 1000; i++) {
    const y = state357(i * 0.01).yF;
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  return { lo, hi };
})();

/** 조절 밸브·증기 관·눈금 상수(모두 세계 좌표, 밸브 막대 로컬 y 는 y_F 기준) */
export const V357 = {
  /** 밸브 막대 윗끝(미끄럼 마개 밑에 박힘), y_F 기준이 아니라 D 핀(y_D) 기준 */
  STEM_TOP: 0.145,
  /** 마개: D 핀 위 PL_B ~ PL_B + PL_H, 반지름 PL_R */
  PL_B: 0.125,
  PL_H: 0.08,
  PL_R: 0.105,
  /** 증기 통로 가운데 높이·관 안/바깥 반지름 */
  PORT_Y: 3.06,
  PIPE_RI: 0.045,
  PIPE_RO: 0.055,
  /** 밸브 통 안/바깥 반지름, 아래(받침)·위 끝 */
  CH_RI: 0.115,
  CH_RO: 0.125,
  CH_Y0: 2.925,
  CH_Y1: 3.14,
  /** 관 x 범위: 왼쪽 끝(보일러 쪽) ~ 오른쪽 끝(기관 안) */
  PIPE_XL: -0.78,
  PIPE_XR: 0.95,
  ENG_X0: 0.95,
  ENG_X1: 1.3,
  ENG_R: 0.08,
  /** 눈금 판: 바늘이 막대에 붙는 높이(y_F 위) */
  NEEDLE_DY: 0.58,
  GAUGE_X0: 0.14,
  GAUGE_X1: 0.5
};

/** 마개 윗면 높이(세계) = y_D + PL_B + PL_H */
export const plugTop357 = (yD: number): number => yD + V357.PL_B + V357.PL_H;

// ───────────────────────── 도우미 ─────────────────────────

type Axis = 'x' | 'y' | 'z';

function orient(g: THREE.BufferGeometry, axis: Axis): THREE.BufferGeometry {
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  else if (axis === 'z') g.rotateX(Math.PI / 2);
  return g;
}

/** 축 방향 원기둥(축 = x|y|z, a0~a1) */
export function cyl357(axis: Axis, r: number, a0: number, a1: number, c0 = 0, c1 = 0, segs = 40): THREE.BufferGeometry {
  return orient(lathe(rodProfile(r, a0, a1, c0, c1), segs), axis);
}

/** 축 방향 관 */
export function tube357(axis: Axis, rIn: number, rOut: number, a0: number, a1: number, c = 0, segs = 48): THREE.BufferGeometry {
  return orient(lathe(tubeProfile(rIn, rOut, a0, a1, c), segs), axis);
}

export function box357(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 가는 막대 한 토막(평면 xy 두 점, 폭 w, 두께 z0~z1, 양 끝을 trim 만큼 깎음) */
function segBox(p0: V2, p1: V2, w: number, z0: number, z1: number, t0: number, t1: number): THREE.BufferGeometry {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const L = Math.hypot(dx, dy);
  const ux = dx / L;
  const uy = dy / L;
  const a: V2 = [p0[0] + ux * t0, p0[1] + uy * t0];
  const b: V2 = [p1[0] - ux * t1, p1[1] - uy * t1];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const g = new THREE.BoxGeometry(len, w, z1 - z0);
  g.rotateZ(Math.atan2(dy, dx));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (z0 + z1) / 2);
  return g;
}

// ───────────────────────── 틀 H ─────────────────────────

/** 틀 H(붉은 갈색, name frameH) — H 좌표 그대로 */
export function frameH357(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(tube357('y', 0.035, 0.07, 1.4, 1.53, 0.003));
  parts.push(box357(-0.06, 0.06, 1.5, 1.53, -0.2, 0.15));
  for (const [z0, z1] of [
    [0.1, 0.13],
    [-0.13, -0.1]
  ] as V2[]) {
    const sh = shapeFrom([
      [-0.05, 1.52],
      [0.05, 1.52],
      [0.05, 1.66],
      [-0.05, 1.66]
    ]);
    sh.holes.push(circlePath(0, 1.6, 0.019));
    const g = extrude(sh, z1 - z0, 0.003, 32);
    g.translate(0, 0, (z0 + z1) / 2);
    parts.push(g);
  }
  parts.push(box357(-0.455, 0.06, 1.515, 1.545, -0.2, -0.16));
  parts.push(box357(-0.455, -0.425, 1.515, 1.565, -0.2, 0));
  const housing = tube357('x', 0.028, 0.045, -0.455, -0.425, 0.002, 32);
  housing.translate(0, 1.6, 0);
  parts.push(housing);
  const m = mesh(merge(parts), paint(0xb5523b));
  m.name = 'frameH';
  return m;
}

// ───────────────────────── 바퀴 A·축 B ─────────────────────────

/**
 * 테 토러스 중심 반지름. 설계표는 0.28(바깥 0.33)이지만 그러면 바퀴 아랫부분이 고정 톱니 원 G 의 이·판을 뚫고 지나므로 0.21(바깥 0.26)로 줄였다.
 */
export const WHEEL_R = 0.21;

/** 바퀴 A: 원점 = 경첩 중심 O, 축 = +x(B 방향). 허브·웨브·테(steel, name wheelA) + 노란 표시(name wheelMark) */
export function wheelA357(): THREE.Group {
  const g = new THREE.Group();
  const hub = tube357('x', 0.0245, 0.06, 0.06, 0.14, 0.004, 40);
  const web = tube357('x', 0.055, WHEEL_R - 0.045, 0.085, 0.115, 0.003, 64);
  const rim = new THREE.TorusGeometry(WHEEL_R, 0.05, 24, 80);
  rim.rotateY(Math.PI / 2);
  rim.translate(K357.WHEEL_S, 0, 0);
  const body = mesh(merge([hub, web, rim]), steel());
  body.name = 'wheelA';
  const mark = mesh(new THREE.BoxGeometry(0.06, 0.02, 0.02), paint(0xf2b619));
  mark.position.set(K357.WHEEL_S, 0, WHEEL_R + 0.055);
  mark.name = 'wheelMark';
  g.add(body, mark);
  return g;
}

/** 축 B(steel, name shaftB): s −0.075 ~ 0.34 + 끝 마개. 원점 = O, 축 = +x */
export function shaftB357(): THREE.Mesh {
  const m = mesh(merge([cyl357('x', 0.025, -0.075, 0.34, 0.004, 0, 32), cyl357('x', 0.033, 0.332, 0.352, 0.001, 0.004, 32)]), steel());
  m.name = 'shaftB';
  return m;
}

/** 경첩 슬리브(bronze, name hingeSleeve): 관 + 굴대 둘. 원점 = O, 축 = +x */
export function hingeSleeve357(): THREE.Mesh {
  const parts = [tube357('x', 0.026, 0.045, -0.04, 0.04, 0.003, 40), cyl357('z', 0.018, 0.04, 0.128, 0, 0.002, 24), cyl357('z', 0.018, -0.128, -0.04, 0.002, 0, 24)];
  const m = mesh(merge(parts), bronze());
  m.name = 'hingeSleeve';
  return m;
}

/** B 끝 칼라(bronze, name endCollar) + C 핀(steel, name pinE). 원점 = O, 축 = +x */
export function endCollar357(): THREE.Group {
  const g = new THREE.Group();
  const c = mesh(tube357('x', 0.026, 0.045, 0.27, 0.33, 0.003, 40), bronze());
  c.name = 'endCollar';
  const p = mesh(cyl357('z', 0.015, 0.03, 0.1, 0, 0.002, 20), steel());
  p.position.set(K357.E_S, 0, 0);
  p.name = 'pinE';
  g.add(c, p);
  return g;
}

// ───────────────────────── 만능 이음 ─────────────────────────

/** 이음 갈래 한 개(로컬 x = 이음 중심 쪽, 원판은 −x 쪽 sign 반대편): 원판 + 귀 둘 + 십자 팔 */
function forkGeo(sign: 1 | -1): THREE.BufferGeometry {
  // sign = −1: 갈래가 이음 중심에서 −x 쪽(B′ 쪽), +1: +x 쪽(B 쪽)
  const parts: THREE.BufferGeometry[] = [];
  const d = sign * 0.045;
  const disc = cyl357('x', 0.035, d - 0.006, d + 0.006, 0.002, 0.002, 32);
  parts.push(disc);
  const a0 = sign > 0 ? -0.005 : -0.045;
  const a1 = sign > 0 ? 0.045 : 0.005;
  for (const s of [1, -1]) {
    parts.push(box357(a0, a1, -0.015, 0.015, s * 0.036 - 0.006, s * 0.036 + 0.006));
  }
  // 십자 팔: 갈래 귀를 잇는 가로 막대(로컬 z)
  parts.push(cyl357('z', 0.008, -0.04, 0.04, 0.001, 0.001, 16));
  return merge(parts);
}

/** 만능 이음 그룹(name ujoint). 자식 ujointA(B′ 쪽 갈래 + 팔 1)·ujointB(B 쪽 갈래 + 팔 2), 모두 steel. 원점 = U */
export function ujoint357(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'ujoint';
  const a = mesh(forkGeo(-1), steel());
  a.name = 'ujointA';
  const b = mesh(forkGeo(1), steel());
  b.name = 'ujointB';
  g.add(a, b);
  return g;
}

/**
 * 이음 자세 지정. U = 이음 중심(H 좌표 xy), uB1 = B′ 축 단위(S → U), bB = B 축 단위(O → 바깥), phiA = B′ 가 자기 축으로 돈 각.
 * 로컬 팔 방향은 갈래 로컬 z 쪽에 둔다(귀는 로컬 ±z). B 가 돌아야 할 각(경첩 기운 좌표에서)을 돌려준다.
 */
export function setUjoint357(g: THREE.Group, U: V2, uB1: V2, bB: V2, phiA: number): number {
  g.position.set(U[0], U[1], 0);
  const u = new THREE.Vector3(uB1[0], uB1[1], 0);
  const b = new THREE.Vector3(bB[0], bB[1], 0);
  const ez = new THREE.Vector3(0, 0, 1);
  const p0 = new THREE.Vector3(-uB1[1], uB1[0], 0);
  // 팔 1 = u 둘레로 phiA 돌린 p0 (B′ 와 함께 돎)
  const a1 = p0.clone().multiplyScalar(Math.cos(phiA)).add(ez.clone().multiplyScalar(Math.sin(phiA)));
  const c1 = new THREE.Vector3().crossVectors(u, a1);
  // 갈래 로컬: x = 축, z = 귀·팔 방향. (x, y, z) 가 오른손계가 되게 y = z × x
  const basis = (x: THREE.Vector3, z: THREE.Vector3): THREE.Quaternion => {
    const y = new THREE.Vector3().crossVectors(z, x);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  };
  const a2 = new THREE.Vector3().crossVectors(b, a1).normalize();
  const ma = g.getObjectByName('ujointA');
  const mb = g.getObjectByName('ujointB');
  void c1;
  ma?.quaternion.copy(basis(u, a1));
  mb?.quaternion.copy(basis(b, a2));
  // B 의 로컬(경첩 기운 좌표): 로컬 y = (sinβ, cosβ), z. a2 = cosρ·y + sinρ·z
  const ey = new THREE.Vector3(-bB[1], bB[0], 0);
  return Math.atan2(a2.dot(ez), a2.dot(ey));
}

// ───────────────────────── 막대 C ─────────────────────────

/** 굽은 막대 C(steel, name rodC, 두께 z 0.055 ~ 0.085). 지오메트리는 E₀ 를 원점으로 옮겨 둠 — placeRodC357 로 놓는다 */
export function rodC357(): THREE.Mesh {
  const pts = K357.C_PTS;
  const e0 = pts[0]!;
  const parts: THREE.BufferGeometry[] = [];
  const W = 0.035;
  const z0 = 0.055;
  const z1 = 0.085;
  for (let i = 0; i < pts.length - 1; i++) {
    parts.push(segBox(pts[i]!, pts[i + 1]!, W, z0, z1, i === 0 ? 0.022 : 0, i === pts.length - 2 ? 0.022 : 0));
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const j = cyl357('z', W / 2, z0, z1, 0, 0, 20);
    j.translate(pts[i]![0], pts[i]![1], 0);
    parts.push(j);
  }
  for (const p of [pts[0]!, pts[pts.length - 1]!]) {
    const e = tube357('z', 0.016, 0.028, z0, z1, 0.002, 32);
    e.translate(p[0], p[1], 0);
    parts.push(e);
  }
  const geo = merge(parts);
  geo.translate(-e0[0], -e0[1], 0);
  const m = mesh(geo, steel());
  m.name = 'rodC';
  return m;
}

/** 막대 C 를 두 핀 E·F(H 좌표 xy)에 맞춰 놓는다: 전체를 Δ = ∠(F−E) − ∠(F₀−E₀) 만큼 돌려 E 로 옮김 */
export function placeRodC357(m: THREE.Object3D, E: V2, F: V2): void {
  const e0 = K357.C_PTS[0]!;
  const f0 = K357.C_PTS[K357.C_PTS.length - 1]!;
  const d = Math.atan2(F[1] - E[1], F[0] - E[0]) - Math.atan2(f0[1] - e0[1], f0[0] - e0[0]);
  m.position.set(E[0], E[1], 0);
  m.rotation.z = d;
}

// ───────────────────────── 밸브 칼라·막대 ─────────────────────────

/** 밸브 칼라 그룹(원점 = (0, y_F, 0), 틀 H 와 함께 돎): 칼라 + 귀(bronze, name valveCollar), 핀(steel, name pinF) */
export function valveCollar357(): THREE.Group {
  const g = new THREE.Group();
  const col = mesh(merge([tube357('y', 0.027, 0.06, -0.04, 0.04, 0.003, 48), box357(0.02, 0.08, -0.025, 0.025, 0.02, 0.05)]), bronze());
  col.name = 'valveCollar';
  const pin = mesh(cyl357('z', 0.015, 0.025, 0.1, 0, 0.002, 20), steel());
  pin.position.set(K357.XF, 0, 0);
  pin.name = 'pinF';
  g.add(col, pin);
  return g;
}

/** 밸브 막대 그룹(원점 = (0, y_F, ZC), 돌지 않음): 막대 + 어깨 둘(steel, name valveRod), 꼭대기 D 핀(steel, name pinD) */
export function valveRod357(): THREE.Group {
  const g = new THREE.Group();
  const top = K357.DY + V357.STEM_TOP;
  const rod = merge([
    cyl357('y', 0.025, -0.08, top, 0.003, 0, 32),
    tube357('y', 0.024, 0.045, 0.042, 0.06, 0.002, 32),
    tube357('y', 0.024, 0.045, -0.06, -0.042, 0.002, 32)
  ]);
  const body = mesh(rod, paint(0xd8362f));
  body.name = 'valveRod';
  const pin = merge([cyl357('z', 0.015, 0, 0.1, 0, 0.002, 20), box357(-0.03, 0.03, -0.03, 0.03, -0.03, 0.03)]);
  const pinD = mesh(pin, steel());
  pinD.position.set(0, K357.DY, 0);
  pinD.name = 'pinD';
  g.add(body, pinD);
  return g;
}

// ───────────────────────── 막대 P·레버 N·스프링 ─────────────────────────

/** 막대 P(steel, name rodP): 원점 = D 핀, +x 방향 길이 LP. 두께 z ZC+0.065 ~ ZC+0.095 */
export function rodP357(): THREE.Mesh {
  const z0 = K357.ZC + 0.065;
  const z1 = K357.ZC + 0.095;
  const parts: THREE.BufferGeometry[] = [segBox([0, 0], [K357.LP, 0], 0.03, z0, z1, 0.018, 0.018)];
  for (const x of [0, K357.LP]) {
    const e = tube357('z', 0.016, 0.025, z0, z1, 0.002, 32);
    e.translate(x, 0, 0);
    parts.push(e);
  }
  const m = mesh(merge(parts), paint(0x2f6fd8));
  m.name = 'rodP';
  return m;
}

/** 레버 N(brass, name leverN): 원점 = 핀 Q, 두께 z ZC+0.03 ~ ZC+0.06. 짧은 팔 → n1, 긴 팔(굽음) → n2 */
export function leverN357(): THREE.Mesh {
  const z0 = K357.ZC + 0.03;
  const z1 = K357.ZC + 0.06;
  const W = 0.04;
  const parts: THREE.BufferGeometry[] = [];
  parts.push(tube357('z', 0.021, 0.045, z0, z1, 0.003, 40));
  // 짧은 팔
  parts.push(segBox([0, 0], K357.N1, W, z0, z1, 0.03, 0.018));
  // 긴 팔: (0,0) · (−0.45, 0.20) · (−0.90, 0.28) 를 지나는 이차 곡선, 가는 토막으로
  const yOf = (x: number): number => -0.5778 * x - 0.2963 * x * x;
  const xs0 = -0.025;
  const xs1 = -0.9 + 0.018;
  const n = 28;
  for (let i = 0; i < n; i++) {
    const xa = xs0 + ((xs1 - xs0) * i) / n;
    const xb = xs0 + ((xs1 - xs0) * (i + 1)) / n;
    const pa: V2 = [xa, yOf(xa)];
    const pb: V2 = [xb, yOf(xb)];
    parts.push(segBox(pa, pb, W, z0, z1, i === 0 ? 0 : -0.004, i === n - 1 ? 0 : -0.004));
    if (i > 0) {
      const j = cyl357('z', W / 2, z0, z1, 0, 0, 16);
      j.translate(pa[0], pa[1], 0);
      parts.push(j);
    }
  }
  for (const [p, rh] of [
    [K357.N1, 0.016],
    [K357.N2, 0.021]
  ] as [V2, number][]) {
    const e = tube357('z', rh, 0.025, z0, z1, 0.002, 32);
    e.translate(p[0], p[1], 0);
    parts.push(e);
  }
  const m = mesh(merge(parts), brass());
  m.name = 'leverN';
  return m;
}

/** 스프링 끝 한 쪽(steel): 고리 눈(축 z) + 축 방향 짧은 목 + 코일 시작으로 올라가는 짧은 철사. 원점 = 끝점, 코일은 +x */
export function springEnd357(radius: number, wire: number, e0: number): THREE.Mesh {
  const eye = new THREE.TorusGeometry(0.028, 0.007, 12, 32);
  const neck = cyl357('x', wire * 0.8, 0.02, e0 + wire, 0, 0, 12);
  const up = cyl357('y', wire * 0.8, 0, radius, 0, 0, 12);
  up.translate(e0, 0, 0);
  return mesh(merge([eye, neck, up]), steel());
}

/** 스프링 끝 코일 시작 위치(코일 mesh 를 놓을 x) */
export const SPRING_E0 = 0.05;

// ───────────────────────── 고정 받침·장식 틀 ─────────────────────────

/** 고정 받침(slate, name frame357): 세로축 링 둘·입력축 링 둘·G 받침 팔·밸브 막대 안내 링·레버 N 핀·스프링 고정 핀. 세계 좌표 그대로 */
export function frame357(): THREE.Mesh {
  const ZC = K357.ZC;
  const zb = -0.3;
  const parts: THREE.BufferGeometry[] = [];
  const ringY = (y0: number, y1: number, rIn: number, rOut: number, armHalf: number, zEnd: number): void => {
    const r = tube357('y', rIn, rOut, y0, y1, 0.003, 48);
    r.translate(0, 0, ZC);
    parts.push(r, box357(-armHalf, armHalf, y0, y1, zb, zEnd));
  };
  ringY(0.3, 0.36, 0.038, 0.08, 0.04, ZC - 0.075);
  ringY(1.1, 1.16, 0.038, 0.08, 0.04, ZC - 0.075);
  ringY(2.25, 2.33, 0.027, 0.07, 0.04, ZC - 0.065);
  for (const [x0, x1] of [
    [0.6, 0.66],
    [1.04, 1.1]
  ] as V2[]) {
    const r = tube357('x', 0.033, 0.07, x0, x1, 0.003, 48);
    r.translate(0, 0.7, ZC);
    parts.push(r, box357(x0, x1, 0.68, 0.72, zb, ZC - 0.065));
  }
  parts.push(box357(-0.06, 0.06, 1.34, 1.4, zb, -0.115));
  // 핀: [위치, 몸통 끝, 머리 시작, 머리 끝] — Q 는 레버 N 보스(앞면 ZC+0.06) 바로 앞, A_L 은 스프링 고리(앞면 ZC+0.075) 바로 앞
  for (const [p, zPin, zH0, zH1] of [
    [K357.Q, ZC + 0.07, ZC + 0.062, ZC + 0.076],
    [K357.AL, ZC + 0.085, ZC + 0.077, ZC + 0.089]
  ] as [V2, number, number, number][]) {
    const pin = cyl357('z', 0.02, zb, zPin, 0, 0.002, 24);
    pin.translate(p[0], p[1], 0);
    parts.push(pin);
    const head = cyl357('z', 0.03, zH0, zH1, 0.002, 0.002, 28);
    head.translate(p[0], p[1], 0);
    parts.push(head);
  }
  const m = mesh(merge(parts), paint(0x55606b));
  m.name = 'frame357';
  return m;
}

/** 장식 틀(castIron, name casing): 판화의 버섯 틀 윤곽을 뒤판에 띠로 */
export function casing357(): THREE.Mesh {
  const path: V2[] = [
    [-1.25, 1.42],
    [-1.3, 1.62],
    [-1.05, 1.98],
    [-0.55, 2.24],
    [0, 2.5],
    [0.55, 2.24],
    [1.05, 1.98],
    [1.3, 1.62],
    [1.25, 1.42],
    [0.8, 1.25],
    [0.45, 1.0],
    [0.2, 0.8],
    [-0.2, 0.8],
    [-0.45, 1.0],
    [-0.8, 1.25]
  ];
  const prof: V2[] = [
    [-0.04, -0.3],
    [0.04, -0.3],
    [0.04, -0.26],
    [-0.04, -0.26]
  ];
  const m = mesh(sweepPlanar(path, prof, true), (() => { const mt = castIron(); mt.transparent = true; mt.opacity = 0.35; mt.depthWrite = false; return mt; })()); // 반투명 — 가운데 기구가 묻히지 않게
  m.name = 'casing';
  m.castShadow = false;
  return m;
}

// ───────────────────────── 조절 밸브·증기 관·기관·눈금 ─────────────────────────

/** 밸브 막대 끝 미끄럼 마개(brass, name valvePlug). 원점 = 밸브 막대 그룹(y_F) 좌표 */
export function valvePlug357(): THREE.Mesh {
  const y0 = K357.DY + V357.PL_B;
  const m = mesh(cyl357('y', V357.PL_R, y0, y0 + V357.PL_H, 0.006, 0.006, 48), brass());
  m.name = 'valvePlug';
  return m;
}

/** 밸브 통(반투명 유리, name steamChest, 세계 좌표) + 받침·뚜껑·팔(slate, name chestBase) 쌍 */
export function steamChest357(): THREE.Object3D[] {
  const ZC = K357.ZC;
  const V = V357;
  const glassMesh = mesh(tube357('y', V.CH_RI, V.CH_RO, V.CH_Y0 + 0.01, V.CH_Y1 - 0.01, 0, 48), glass(0xcfe8ff, 0.2));
  glassMesh.position.set(0, 0, ZC);
  glassMesh.name = 'steamChest';
  glassMesh.castShadow = false;
  const parts: THREE.BufferGeometry[] = [];
  const cap = (y0: number, y1: number, hole: number): void => {
    const g = hole > 0 ? tube357('y', hole, V.CH_RO + 0.012, y0, y1, 0.003, 48) : cyl357('y', V.CH_RO + 0.012, y0, y1, 0.003, 0.003, 48);
    g.translate(0, 0, ZC);
    parts.push(g);
  };
  cap(V.CH_Y0, V.CH_Y0 + 0.02, 0.027);
  cap(V.CH_Y1 - 0.02, V.CH_Y1, 0);
  // 통을 뒤판에 잇는 팔(아래 뚜껑 높이), 관 받침 팔 둘(왼쪽 관 · 오른쪽 기관 앞)
  parts.push(box357(-0.04, 0.04, V.CH_Y0, V.CH_Y0 + 0.02, -0.3, ZC - 0.1));
  const armY0 = V.PORT_Y - V.PIPE_RO;
  const armY1 = V.PORT_Y + V.PIPE_RO;
  for (const [x0, x1] of [
    [-0.58, -0.5],
    [0.62, 0.7]
  ] as V2[]) parts.push(box357(x0, x1, armY0, armY1, -0.3, ZC - V.PIPE_RO + 0.006));
  // 왼쪽 관 끝 플랜지(보일러 쪽)
  const fl = tube357('x', V.PIPE_RI, V.PIPE_RO + 0.025, V.PIPE_XL, V.PIPE_XL + 0.03, 0.003, 40);
  fl.translate(0, V.PORT_Y, ZC);
  parts.push(fl);
  // 기관 상자 받침 팔
  parts.push(box357(V.ENG_X0 + 0.1, V.ENG_X1 - 0.1, V.PORT_Y - V.ENG_R, V.PORT_Y + V.ENG_R, -0.3, ZC - V.ENG_R + 0.006));
  const base = mesh(merge(parts), paint(0x55606b));
  base.name = 'chestBase';
  return [glassMesh, base];
}

/** 증기 관 둘(반투명, name steamPipe = 기관 쪽 오른쪽 관, steamPipeIn = 왼쪽 들어오는 관) */
export function steamPipes357(): THREE.Mesh[] {
  const V = V357;
  const mat = (): THREE.Material => glass(0xdfeaf5, 0.28);
  const right = mesh(tube357('x', V.PIPE_RI, V.PIPE_RO, V.CH_RO - 0.006, V.PIPE_XR, 0, 40), mat());
  right.name = 'steamPipe';
  right.position.set(0, V.PORT_Y, K357.ZC);
  const left = mesh(tube357('x', V.PIPE_RI, V.PIPE_RO, V.PIPE_XL + 0.02, -(V.CH_RO - 0.006), 0, 40), mat());
  left.name = 'steamPipeIn';
  left.position.set(0, V.PORT_Y, K357.ZC);
  for (const m of [left, right]) m.castShadow = false;
  return [left, right];
}

/** 기관(작은 실린더 상자): 반투명 통(name engine) + 철 마개 둘(name engineCap) + 안 피스톤(name enginePiston) */
export function engineBox357(): THREE.Mesh[] {
  const V = V357;
  const ZC = K357.ZC;
  const body = mesh(tube357('x', V.ENG_R - 0.012, V.ENG_R, V.ENG_X0 + 0.01, V.ENG_X1 - 0.01, 0, 40), glass(0xcfe8ff, 0.22));
  body.name = 'engine';
  body.position.set(0, V.PORT_Y, ZC);
  body.castShadow = false;
  const caps = mesh(
    merge([
      cyl357('x', V.ENG_R + 0.01, V.ENG_X0, V.ENG_X0 + 0.02, 0.003, 0.003, 40),
      cyl357('x', V.ENG_R + 0.01, V.ENG_X1 - 0.02, V.ENG_X1, 0.003, 0.003, 40)
    ]),
    steel()
  );
  caps.name = 'engineCap';
  caps.position.set(0, V.PORT_Y, ZC);
  const piston = mesh(cyl357('x', V.ENG_R - 0.02, 0, 0.04, 0.004, 0.004, 40), brass());
  piston.name = 'enginePiston';
  piston.position.set(V.ENG_X0 + 0.1, V.PORT_Y, ZC);
  return [body, caps, piston];
}

/** 확대 지시기 상수: 받침 축 P(x −0.12), 짧은 팔(막대 핀까지) 0.12, 긴 팔 0.84 → 확대 비 7 */
export const M357 = { PX: -0.12, A: 0.12, B: 0.84, R0: 0.62, R1: 0.92, SPAN: (16 * Math.PI) / 180, MID: (4.45 * Math.PI) / 180 };
/** 지시기 받침 축 높이(세계) = 막대 핀 높이 범위의 가운데 */
export const mY357 = (): number => (VALVE357.hi + VALVE357.lo) / 2 + V357.NEEDLE_DY;
/** 막대 높이 y_F → 긴 팔 각(닫힌 식): 핀(0, y_F + NEEDLE_DY)이 받침 축에서 (A, 높이차) 에 있다 */
export const leverAngle357 = (yF: number): number => Math.atan2(yF + V357.NEEDLE_DY - mY357(), M357.A);

/** 확대 지시기: 부채꼴 눈금 셋(fanFast 빨강·fanMid 회색·fanSlow 파랑) + 받침(pivotPost) + 지시 막대(lever, 노랑). 세계 좌표, 받침 축 = (PX, mY, ZC) */
export function magnifier357(): { lever: THREE.Mesh; fixed: THREE.Mesh[] } {
  const ZC = K357.ZC;
  const my = mY357();
  const sector = (a0: number, a1: number): V2[] => {
    const pts: V2[] = [];
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([M357.R1 * Math.cos(a), M357.R1 * Math.sin(a)]);
    }
    for (let i = n; i >= 0; i--) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([M357.R0 * Math.cos(a), M357.R0 * Math.sin(a)]);
    }
    return pts;
  };
  const zone = (name: string, a0: number, a1: number, color: number): THREE.Mesh => {
    const g = extrude(shapeFrom(sector(a0, a1)), 0.014, 0.001, 4);
    const m = mesh(g, paint(color));
    m.name = name;
    m.position.set(M357.PX, my, ZC - 0.003);
    return m;
  };
  const zones = [
    zone('fanFast', M357.MID, M357.SPAN, 0xe5484d),
    zone('fanMid', -M357.MID, M357.MID, 0xb9c0c8),
    zone('fanSlow', -M357.SPAN, -M357.MID, 0x2f6fd8)
  ];
  // 받침: 뒤판에서 나온 기둥 + 받침 축(머리 달림) + 부채꼴 뒤 팔
  const post = [
    box357(M357.PX - 0.025, M357.PX + 0.025, my - 0.03, my + 0.03, -0.3, ZC),
    cyl357('z', 0.012, ZC - 0.02, ZC + 0.05, 0, 0.002, 24),
    cyl357('z', 0.02, ZC + 0.042, ZC + 0.05, 0.002, 0.002, 28),
    box357(0.55, 0.62, my - 0.12, my + 0.12, -0.3, ZC - 0.006)
  ];
  post[1]!.translate(M357.PX, my, 0);
  post[2]!.translate(M357.PX, my, 0);
  const base = mesh(merge(post), paint(0x55606b));
  base.name = 'pivotPost';
  // 지시 막대: 받침 축 구멍 + 막대 핀이 끼는 긴 구멍(홈)
  const sh = shapeFrom([
    [-0.035, -0.014],
    [0.8, -0.011],
    [0.8, -0.022],
    [M357.B + 0.03, 0],
    [0.8, 0.022],
    [0.8, 0.011],
    [-0.035, 0.014]
  ]);
  sh.holes.push(circlePath(0, 0, 0.0135));
  const slot = new THREE.Path();
  slot.moveTo(0.098, -0.0085);
  slot.lineTo(0.148, -0.0085);
  slot.lineTo(0.148, 0.0085);
  slot.lineTo(0.098, 0.0085);
  slot.lineTo(0.098, -0.0085);
  sh.holes.push(slot);
  const lg = extrude(sh, 0.01, 0.001, 8);
  lg.translate(0, 0, 0.035);
  const lever = mesh(lg, paint(0xffd23f));
  lever.name = 'lever';
  lever.position.set(M357.PX, my, ZC);
  return { lever, fixed: [...zones, base] };
}

/** 밸브 막대에 박힌 핀(steel, name needle): 막대 그룹 좌표. 지시 막대 홈을 지나 머리로 걸림 */
export function needle357(): THREE.Mesh {
  const m = mesh(merge([cyl357('z', 0.006, 0, 0.046, 0, 0.001, 16), cyl357('z', 0.013, 0.042, 0.048, 0.001, 0.001, 20)]), steel());
  m.name = 'needle';
  m.position.y = V357.NEEDLE_DY;
  return m;
}
