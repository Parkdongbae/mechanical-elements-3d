// 366 발판 드릴링 머신 전용 키트 — 상수·닫힌 식(state366)·틀·위 지레·발판·드릴 축·소매·크랭크·공작물 형상
// 설계표 docs/mm507-sheets/366.md 의 치수·식 그대로. 베벨 기어는 kit/k200.ts 의 bevel200 을 모델에서 가져다 쓴다(읽기만).
import * as THREE from 'three';
import { castIron, chrome, copper, darkSteel, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { zExt, zRod } from './k336';
import { setMM } from './mm';

const DEG = Math.PI / 180;

export const K366 = {
  XD: -0.2,
  ZC: 0.27,
  O: [-0.2, 2.0, 0.27] as [number, number, number],
  M: 0.04,
  NL: 24,
  NS: 14,
  DELTA_L: 1.042731,
  DELTA_S: 0.528065,
  FR_L_POS: [0.08, 2.0, 0.27] as [number, number, number],
  FR_S_POS: [-0.2, 2.48, 0.27] as [number, number, number],
  T2: [-0.75, 0.62] as V2,
  A_TREADLE: 0.4,
  L2: [-0.66, 3.0] as V2,
  D_LEVER: 0.48,
  ROD: 2.342623,
  PSI0: 15.5 * DEG,
  DPSI: 17 * DEG,
  Y_P0: 3.14504,
  OMEGA: 1.570796,
  PERIOD: 8,
  TIP_OFF: 2.525,
  /** 소매 칼라 윗면 · 용수철 철사 반지름 */
  COLLAR_TOP: 2.9,
  WIRE: 0.008,
  SPRING_L0: 0.2
};
const K = K366;

const ss = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export interface State366 {
  theta: number;
  psi: number;
  lambda: number;
  yP: number;
  h: number;
  phiS: number;
  phiD: number;
  T1: V2;
  L1: V2;
  springLen: number;
  /** 주기 안 시각 u(0 ~ 8)와 s(u)(0 ~ 1) */
  u: number;
  s: number;
  pressing: boolean;
}

/** t(초) → 자세. 크랭크 각·발판 각만 시간표, 나머지는 닫힌 식 + 원 교점 하나 */
export function state366(t: number): State366 {
  const theta = K.OMEGA * t;
  const u = ((t % K.PERIOD) + K.PERIOD) % K.PERIOD;
  let s = 0;
  if (u >= 1 && u < 3) s = ss((u - 1) / 2);
  else if (u >= 3 && u < 5) s = 1;
  else if (u >= 5 && u < 7) s = 1 - ss((u - 5) / 2);
  const psi = K.PSI0 - K.DPSI * s;
  const phiS = -((24 / 14) * (theta - Math.PI / 2) + Math.PI / 14);
  const phiD = -phiS;

  const T1: V2 = [K.T2[0] - K.A_TREADLE * Math.cos(psi), K.T2[1] - K.A_TREADLE * Math.sin(psi)];
  // 원 (T1, ROD) 과 원 (L2, D_LEVER) 의 교점 중 위쪽(y 큰) 것이 L1
  const dx = K.L2[0] - T1[0];
  const dy = K.L2[1] - T1[1];
  const d = Math.hypot(dx, dy);
  const a = (K.ROD * K.ROD - K.D_LEVER * K.D_LEVER + d * d) / (2 * d);
  const hh = Math.sqrt(Math.max(0, K.ROD * K.ROD - a * a));
  const bx = T1[0] + (a * dx) / d;
  const by = T1[1] + (a * dy) / d;
  const c1: V2 = [bx - (hh * dy) / d, by + (hh * dx) / d];
  const c2: V2 = [bx + (hh * dy) / d, by - (hh * dx) / d];
  const L1 = c1[1] >= c2[1] ? c1 : c2;
  const lambda = Math.atan2(K.L2[1] - L1[1], K.L2[0] - L1[0]);
  const yP = 3.0 + 0.46 * Math.tan(lambda);
  return {
    theta,
    psi,
    lambda,
    yP,
    h: K.Y_P0 - yP,
    phiS,
    phiD,
    T1,
    L1,
    springLen: yP - 0.03 - K.WIRE - (K.COLLAR_TOP + K.WIRE),
    u,
    s,
    pressing: s > 0 && u < 5
  };
}

// ───────────── 도우미 ─────────────

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
};
/** y 축 둘레 관(중심 (cx, cz)) */
const yTube = (cx: number, cz: number, rIn: number, rOut: number, y0: number, y1: number, c = 0.002): THREE.BufferGeometry => {
  const g = lathe(tubeProfile(rIn, rOut, y0, y1, c), 48);
  g.translate(cx, 0, cz);
  return g;
};
/** x 축 둘레 관(중심 (cy, cz)) */
const xTube = (cy: number, cz: number, rIn: number, rOut: number, x0: number, x1: number, c = 0.002): THREE.BufferGeometry => {
  const g = lathe(tubeProfile(rIn, rOut, x0, x1, c), 48);
  g.rotateZ(-Math.PI / 2);
  g.translate(0, cy, cz);
  return g;
};

// ───────────── 틀 ─────────────

/** 틀·축 받이 보스·와셔·뒤판 팔 — 한 몸(castIron, name frame). 축이 지나는 자리는 구멍을 피해 둘로 나눈 뒤 보스 벽 속에 묻는다 */
export function frame366(): THREE.Mesh {
  const z0 = 0.23;
  const z1 = 0.31;
  const xd = K.XD;
  const zc = K.ZC;
  const parts: THREE.BufferGeometry[] = [
    // 왼 기둥(위로 늘임)
    box(-0.7, -0.62, 1.24, 3.06, z0, z1),
    // 오른 기둥 — 큰 기어 축이 지나는 보스 위·아래 둘
    box(0.62, 0.7, 1.24, 1.945, z0, z1),
    box(0.62, 0.7, 2.055, 2.8, z0, z1),
    // 위 가로대 — 소매 보스(바깥 0.10)를 피해 둘
    box(-0.7, xd - 0.07, 2.72, 2.8, z0, z1),
    box(xd + 0.07, 0.7, 2.72, 2.8, z0, z1),
    // 아래 가로대 — 아래 보스(바깥 0.09)를 피해 둘
    box(-0.7, xd - 0.06, 1.24, 1.32, z0, z1),
    box(xd + 0.06, 0.7, 1.24, 1.32, z0, z1),
    // 뒤판 팔 넷
    box(-0.7, -0.62, 2.72, 2.8, -0.3, z0),
    box(0.62, 0.7, 2.72, 2.8, -0.3, z0),
    box(-0.7, -0.62, 1.24, 1.32, -0.3, z0),
    box(0.62, 0.7, 1.24, 1.32, -0.3, z0),
    // 축 받이 보스: 위(소매) · 아래(드릴 축) · 오른쪽(큰 기어 축)
    yTube(xd, zc, 0.062, 0.1, 2.7, 2.84),
    yTube(xd, zc, 0.037, 0.09, 1.2, 1.36),
    xTube(2.0, zc, 0.037, 0.08, 0.58, 0.76),
    // 와셔(위 보스 윗면 위, 칼라 밑)
    yTube(xd, zc, 0.062, 0.09, 2.84, 2.86, 0)
  ];
  const m = mesh(merge(parts), castIron());
  m.name = 'frame';
  return m;
}

// ───────────── 위 지레 ─────────────

/** 지레 로컬 좌표(받침점 원점, +X 오른쪽 슬롯) — z 0.58 ~ 0.62 로 압출한 한 몸. 구멍은 쇠 막대와 0.001 이내 */
export function upperLever366(): THREE.Mesh {
  const hw = 0.035;
  const parts: THREE.BufferGeometry[] = [];
  const ring = (cx: number, r: number, hole: number): void => {
    const s = new THREE.Shape();
    s.absarc(cx, 0, r, 0, Math.PI * 2, false);
    s.holes.push(circlePath(cx, 0, hole));
    parts.push(zExt(s, 0.58, 0.62));
  };
  const bar = (x0: number, x1: number): void => {
    const s = new THREE.Shape();
    s.moveTo(x0, -hw);
    s.lineTo(x1, -hw);
    s.lineTo(x1, hw);
    s.lineTo(x0, hw);
    s.closePath();
    parts.push(zExt(s, 0.58, 0.62));
  };
  ring(-0.48, 0.04, 0.0165); // 왼쪽 끝 원
  ring(0, 0.05, 0.026); // 받침점 보스
  bar(-0.462, -0.03);
  bar(0.03, 0.428);
  // 오른쪽 끝: 슬롯(로컬 x 0.43 ~ 0.51, 폭 0.044) + 둘레 테
  const rim = stadiumShape(0.452, 0, 0.488, 0, 0.044);
  rim.holes.push(stadiumShape(0.452, 0, 0.488, 0, 0.022));
  parts.push(zExt(rim, 0.58, 0.62));
  const m = mesh(merge(parts), paint(0xc8553d));
  m.name = 'upperLever';
  return m;
}

// ───────────── 발판 · 받침 ─────────────

/** 발판(받침점 T2 원점, +X 오른쪽 끝 판) · 받침(세계 좌표) · 받침 핀(세계 좌표) */
export function treadle366(): { treadle: THREE.Mesh; stand: THREE.Mesh; pin: THREE.Mesh } {
  const hw = 0.03;
  const parts: THREE.BufferGeometry[] = [];
  const ring = (cx: number, r: number, hole: number): void => {
    const s = new THREE.Shape();
    s.absarc(cx, 0, r, 0, Math.PI * 2, false);
    s.holes.push(circlePath(cx, 0, hole));
    parts.push(zExt(s, -0.02, 0.02));
  };
  const bar = (x0: number, x1: number): void => {
    const s = new THREE.Shape();
    s.moveTo(x0, -hw);
    s.lineTo(x1, -hw);
    s.lineTo(x1, hw);
    s.lineTo(x0, hw);
    s.closePath();
    parts.push(zExt(s, -0.02, 0.02));
  };
  ring(-0.4, 0.04, 0.0165);
  ring(0, 0.04, 0.022);
  bar(-0.375, -0.025);
  bar(0.025, 2.0);
  parts.push(box(1.81, 2.03, 0.03, 0.06, -0.08, 0.08)); // 발판 판
  const treadle = mesh(merge(parts), wood(0x9a6a40));
  treadle.name = 'treadle';

  const sp: THREE.BufferGeometry[] = [box(-0.9, -0.6, 0.18, 0.22, 0.48, 0.72)];
  for (const [za, zb] of [[0.5, 0.56], [0.64, 0.7]] as const) {
    const s = new THREE.Shape();
    s.moveTo(-0.8, 0.22);
    s.lineTo(-0.7, 0.22);
    s.lineTo(-0.7, 0.68);
    s.lineTo(-0.8, 0.68);
    s.closePath();
    s.holes.push(circlePath(-0.75, 0.62, 0.0215));
    sp.push(zExt(s, za, zb));
  }
  const stand = mesh(merge(sp), castIron());
  stand.name = 'treadleStand';

  const pin = mesh(zRod(0.021, 0.502, 0.698, 0.002, 0.002), steel());
  pin.name = 'treadlePin';
  pin.position.set(K.T2[0], K.T2[1], 0);
  return { treadle, stand, pin };
}

// ───────────── 드릴 축 ─────────────

/**
 * 드릴 축 몸통(밝은 강철, name drillShaft) — 로컬 y −2.045 ~ 0.05, 위 끝 머리(회전 고리 위 걸림).
 * 자식: 홈(shaftGroove) · 표지 · 물림쇠(chuck) · 드릴 날(drillBit) · 날의 검은 띠 둘. 부르는 쪽이 위치·rotation.y 를 정한다.
 */
export function drillShaft366(): THREE.Mesh {
  const prof: V2[] = [[0, -2.045], [0.035, -2.045], [0.035, 0.032], [0.046, 0.032], [0.046, 0.046], [0.042, 0.05], [0, 0.05]];
  const shaft = mesh(lathe(prof, 40), steel());
  shaft.name = 'drillShaft';

  // 홈: 축 겉면에 박힌 검은 띠(페더와 같은 각 0°)
  const groove = mesh(box(0.032, 0.0352, -1.7, -0.08, -0.007, 0.007), darkSteel());
  groove.name = 'shaftGroove';
  shaft.add(groove);
  // 노란 표지(홈과 90° 어긋남) — 소매 아래 드러난 자리
  const mark = mesh(box(-0.01, 0.01, -1.14, -1.06, 0.0345, 0.0465), paint(0xf2b619));
  mark.name = 'shaftMark';
  shaft.add(mark);
  // 물림쇠
  const chuckGeo = lathe(rodProfile(0.06, -2.165, -2.045, 0.004, 0), 40);
  const chuck = mesh(chuckGeo, darkSteel());
  chuck.name = 'chuck';
  shaft.add(chuck);
  // 드릴 날(밝게) + 끝 원뿔
  const bitProf: V2[] = [[0, -2.525], [0.022, -2.465], [0.022, -2.165], [0, -2.165]];
  const bit = mesh(lathe(bitProf, 32), chrome());
  bit.name = 'drillBit';
  shaft.add(bit);
  for (const [sx, y] of [[1, -2.25], [-1, -2.37]] as const) {
    const band = mesh(new THREE.BoxGeometry(0.004, 0.034, 0.008), darkSteel());
    band.position.set(sx * 0.0215, y, 0);
    band.rotation.x = (sx * 30 * Math.PI) / 180;
    band.name = 'bitBand';
    bit.add(band);
  }
  return shaft;
}

/** 작은 베벨과 함께 도는 소매(구리빛, name sleeve) — 월드 y 2.303 ~ 2.90, 위 끝 칼라. 자식: 페더(feather) */
export function sleeve366(): THREE.Mesh {
  const prof: V2[] = [[0.036, 2.303], [0.06, 2.303], [0.06, 2.86], [0.09, 2.86], [0.09, 2.896], [0.086, 2.9], [0.036, 2.9], [0.036, 2.303]];
  const sl = mesh(lathe(prof, 48), copper());
  sl.name = 'sleeve';
  sl.position.set(K.XD, 0, K.ZC);
  // 페더: 소매 안쪽, 축 홈 띠 위 — 소매 로컬 각 0°
  const fe = mesh(box(0.0353, 0.0365, 2.307, 2.856, -0.006, 0.006), steel());
  fe.name = 'feather';
  sl.add(fe);
  return sl;
}

/** 회전 고리(castIron, 그룹 원점에서 y −0.03 ~ 0.03) */
export function swivel366(): THREE.Mesh {
  const m = mesh(lathe(tubeProfile(0.036, 0.06, -0.03, 0.03, 0.003), 40), castIron());
  m.name = 'swivel';
  return m;
}

/** 되돌림 용수철 — 로컬 +X 방향 길이 SPRING_L0, 부르는 쪽이 rotation.z = π/2, scale.x = 길이 / SPRING_L0 */
export function spring366(): THREE.Mesh {
  const turns = 7;
  const n = turns * 20;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(t * K.SPRING_L0, Math.cos(a) * 0.055, Math.sin(a) * 0.055));
  }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, K.WIRE, 8, false);
  const m = mesh(geo, steel());
  m.name = 'returnSpring';
  return m;
}

// ───────────── 크랭크 쪽 ─────────────

/** 큰 기어 축(밝은 강철, name crankShaft) — 그룹 위치 (0, 2.0, 0.27), 로컬 +X 가 축. 자식: 노란 표시 띠 */
export function crankShaft366(x0: number): THREE.Mesh {
  const g = lathe(rodProfile(0.035, x0, 0.86, 0.002, 0.003), 40);
  g.rotateZ(-Math.PI / 2);
  const m = mesh(g, steel());
  m.name = 'crankShaft';
  const band = mesh(new THREE.BoxGeometry(0.034, 0.012, 0.012), paint(0xf2b619));
  band.position.set(0.78, 0.0405, 0);
  band.name = 'crankShaftMark';
  m.add(band);
  return m;
}

/** 크랭크 팔 + 핀(짙은 강철, name crankArm) — 로컬 원점 = 축 중심, 로컬 +Z 가 팔 방향(θ = 0 에서 앞) */
export function crankArm366(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  // 모양 좌표: x → 로컬 z, y → 로컬 y. 압출 방향(shape z) → 로컬 x(−z 로 뒤집히나 가운데 정렬)
  const toX = (geo: THREE.BufferGeometry): THREE.BufferGeometry => {
    geo.rotateY(-Math.PI / 2);
    geo.translate(0.82, 0, 0);
    return geo;
  };
  const disc = new THREE.Shape();
  disc.absarc(0, 0, 0.06, 0, Math.PI * 2, false);
  disc.holes.push(circlePath(0, 0, 0.0355));
  parts.push(toX(extrude(disc, 0.04)));
  const lug = new THREE.Shape();
  lug.absarc(0.28, 0, 0.037, 0, Math.PI * 2, false);
  lug.holes.push(circlePath(0.28, 0, 0.0205));
  parts.push(toX(extrude(lug, 0.04)));
  const bar = new THREE.Shape();
  bar.moveTo(0.045, -0.03);
  bar.lineTo(0.258, -0.03);
  bar.lineTo(0.258, 0.03);
  bar.lineTo(0.045, 0.03);
  bar.closePath();
  parts.push(toX(extrude(bar, 0.04)));
  // 크랭크 핀 — 팔 끝 구멍을 지나 손잡이 쪽으로
  const pin = lathe(rodProfile(0.02, 0.81, 1.06, 0.002, 0.003), 24);
  pin.rotateZ(-Math.PI / 2);
  pin.translate(0, 0, 0.28);
  parts.push(pin);
  const m = mesh(merge(parts), darkSteel());
  m.name = 'crankArm';
  return m;
}

/** 크랭크 손잡이(나무, name crankHandle) — 세계 좌표 x 0.86 ~ 1.04, 핀 위치로 옮겨 쓴다 */
export function crankHandle366(): THREE.Mesh {
  const g = lathe(tubeProfile(0.021, 0.035, 0.86, 1.04, 0.003), 32);
  g.rotateZ(-Math.PI / 2);
  const m = mesh(g, wood(0x7a4a2a));
  m.name = 'crankHandle';
  return m;
}

// ───────────── 연결 막대 · 공작물 ─────────────

/** 연결 막대: 로컬 원점 = 아래 끝 T1, +Y 가 위 끝 L1 쪽(길이 ROD). 부르는 쪽이 위치 T1, rotation.z = 각 − π/2 */
export function pushRod366(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  for (const y of [0, K.ROD]) {
    const s = new THREE.Shape();
    s.absarc(0, y, 0.04, 0, Math.PI * 2, false);
    s.holes.push(circlePath(0, y, 0.017));
    parts.push(zExt(s, 0.63, 0.66));
  }
  const r = lathe(rodProfile(0.022, 0.03, K.ROD - 0.03, 0, 0), 20);
  r.translate(0, 0, 0.645);
  parts.push(r);
  const m = mesh(merge(parts), copper());
  m.name = 'pushRod';
  return m;
}

/** 공작물: 받침 위 나무토막, 윗면 가운데 구멍(반지름 0.03, 깊이 0.06). 자식: 구멍 바닥 짙은 원판 */
export function workpiece366(): THREE.Mesh {
  const slab = new THREE.Shape();
  slab.moveTo(-0.45, -0.47);
  slab.lineTo(0.05, -0.47);
  slab.lineTo(0.05, -0.07);
  slab.lineTo(-0.45, -0.07);
  slab.closePath();
  slab.holes.push(circlePath(K.XD, -K.ZC, 0.03));
  const top = extrude(slab, 0.06);
  top.rotateX(-Math.PI / 2); // 모양 y → −z, 압출 → y
  top.translate(0, 0.49, 0);
  const m = mesh(merge([box(-0.45, 0.05, 0.18, 0.46, 0.07, 0.47), top]), wood(0xc9a46a));
  m.name = 'workpiece';
  const disc = lathe(rodProfile(0.029, 0.4595, 0.4615, 0, 0), 24);
  disc.translate(K.XD, 0, K.ZC);
  const hb = mesh(disc, darkSteel());
  hb.name = 'holeBottom';
  m.add(hb);
  return m;
}

/** 밟을 때 노란 아래 화살표(발판 판 위 0.10) — 발판 로컬 좌표 */
export function pressArrow366(): THREE.Group {
  const g = new THREE.Group();
  const mat = paint(0xf2b619);
  const cone = new THREE.ConeGeometry(0.05, 0.09, 20);
  cone.rotateX(Math.PI);
  cone.translate(0, 0.205, 0);
  g.add(mesh(cone, mat));
  g.add(mesh(new THREE.BoxGeometry(0.03, 0.1, 0.03).translate(0, 0.3, 0), mat));
  g.position.set(1.92, 0, 0);
  g.traverse((o) => {
    o.userData.noAO = true;
  });
  setMM(g, { kind: 'arrow', r: 0.05, ccw: true });
  return g;
}
