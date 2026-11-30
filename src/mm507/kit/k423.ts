// 423 루트의 이중 부채꼴 기관 전용 키트 — 상수 K423, 닫힌 식 자세(state423), 몸통(윤곽 하나에 속 빈 곳 하나),
// 위·아래 부채꼴 피스톤, 흡입 밸브 마개, 연결봉, 방 색판, 증기 점. 설계표 docs/mm507-sheets/423.md 의 치수·식 그대로.
// 크랭크 각 φ(t) = PHI0 − OMEGA·t(앞에서 보아 시계) 하나만 시간표.
import * as THREE from 'three';
import { brass, castIron, chrome, copper, darkSteel, ghost, glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { setMM } from './mm';

const PI = Math.PI;
const DEG = PI / 180;

export type P3 = [number, number, number];

export const K423 = {
  P1: [-0.91, 1.6] as V2,
  P2: [0.85, 1.57] as V2,
  D: [0, 1.55] as V2,
  AV: [0.68, 2.15] as V2,
  R: 0.34,
  B1: 1.1,
  C1: 0.95,
  B2: 1.1,
  C2: 0.8,
  PHI0: -1.097812,
  OMEGA: 1.047198,
  BETA_OFF: 2.649,
  PORT_U: 165,
  PORT_L: 335.23,
  WHITE: 219.4,
  PORT_W: 16,
  VANE1: 1.395,
  VANE2: 1.215,
  CUT: 0xd2552e,
  ZB: -0.1,
  ZF: 0.06
};

// ───────────── 닫힌 식 ─────────────

/** 가지 고르기: 삼각형 닫힌 식의 두 해 중 판화 자세(guess)에 가까운 것(고정 기준이라 시각만으로 정해진다) */
function solveBranch(P: V2, b: number, c: number, K: V2, guess: number): number {
  const dx = K[0] - P[0];
  const dy = K[1] - P[1];
  const d = Math.hypot(dx, dy);
  const gam = Math.acos(Math.max(-1, Math.min(1, (b * b + d * d - c * c) / (2 * b * d))));
  const base = Math.atan2(dy, dx);
  const wrap = (a: number): number => Math.atan2(Math.sin(a - guess), Math.cos(a - guess));
  const a1 = base + gam;
  const a2 = base - gam;
  return Math.abs(wrap(a1)) <= Math.abs(wrap(a2)) ? guess + wrap(a1) : guess + wrap(a2);
}

export interface State423 {
  phi: number;
  K: V2;
  a1: number;
  a2: number;
  Q1: V2;
  Q2: V2;
  beta: number;
  fU: number;
  fL: number;
  /** 위 B 가 미는 행정(α1 줄어듦) */
  pushU: boolean;
  pushL: boolean;
  /** 각속도(rad/s) — 화살표 숨김·진하기에 쓴다 */
  da1: number;
  da2: number;
}

const angd = (a: number, b: number): number => ((((a - b + 180) % 360) + 360) % 360) - 180;
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

function core(t: number): { phi: number; K: V2; a1: number; a2: number; Q1: V2; Q2: V2 } {
  const { P1, P2, D, R, B1, C1, B2, C2, PHI0, OMEGA } = K423;
  const phi = PHI0 - OMEGA * t;
  const K: V2 = [D[0] + R * Math.cos(phi), D[1] + R * Math.sin(phi)];
  const a1 = solveBranch(P1, B1, C1, K, 40 * DEG);
  const a2 = solveBranch(P2, B2, C2, K, 228 * DEG);
  const Q1: V2 = [P1[0] + B1 * Math.cos(a1), P1[1] + B1 * Math.sin(a1)];
  const Q2: V2 = [P2[0] + B2 * Math.cos(a2), P2[1] + B2 * Math.sin(a2)];
  return { phi, K, a1, a2, Q1, Q2 };
}

export function state423(t: number): State423 {
  const c = core(t);
  const e = 1e-3;
  const c2 = core(t + e);
  const da1 = (c2.a1 - c.a1) / e;
  const da2 = (c2.a2 - c.a2) / e;
  const beta = c.phi + K423.BETA_OFF;
  const bd = beta / DEG;
  const half = K423.WHITE / 2 + K423.PORT_W / 2;
  const fU = clamp01((half - Math.abs(angd(bd, K423.PORT_U))) / K423.PORT_W);
  const fL = clamp01((half - Math.abs(angd(bd, K423.PORT_L))) / K423.PORT_W);
  return { ...c, beta, fU, fL, pushU: da1 < 0, pushL: da2 < 0, da1, da2 };
}

// ───────────── 도우미 ─────────────

const named = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.name = name;
  return o;
};

function boxG(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** z 방향 원기둥(반지름 r, z0 ~ z1), 중심 (cx, cy) */
function zRodG(r: number, z0: number, z1: number, cx = 0, cy = 0, seg = 32): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(PI / 2).translate(cx, cy, (z0 + z1) / 2);
}

/** 호 점(중심 c, 반지름 r, 각 a0 → a1 도, 간격 step 도) — 끝점 포함 */
function arcPts(c: V2, r: number, a0: number, a1: number, step: number): V2[] {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / step));
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
  }
  return out;
}

/** 모양 하나를 z0 ~ z1 로 압출 */
function slab(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  return extrude(shape, z1 - z0, 0, 24).translate(0, 0, (z0 + z1) / 2);
}

// ───────────── 몸통 윤곽 ─────────────

const { P1, P2, AV, D } = K423;

/** 몸통 바깥 윤곽(반시계) */
export function outline423(): V2[] {
  return [
    [1.19, 0.29],
    [1.19, 2.0474],
    [0.9619, 2.0474],
    ...arcPts(AV, 0.3, -20, 130.01, 5).slice(1, -1),
    [0.4871, 2.3798],
    ...arcPts(P1, 1.6, 29.17, 93.58, 3).slice(1, -1),
    [-1.01, 3.1969],
    [-1.01, 1.7786],
    ...arcPts(P1, 0.2, 119.24, 240.76, 5).slice(1, -1),
    [-1.01, 1.4214],
    [-1.01, 1.08],
    [-0.3722, 1.1893],
    ...arcPts(P2, 1.28, 197.3, 270, 3).slice(1, -1),
    [0.85, 0.29]
  ];
}

/** 속 빈 곳 하나(위 방·가운데 배기 공간·아래 방) 윤곽(시계) */
export function hole423(): V2[] {
  return [
    [-0.93, 1.7234],
    [-0.93, 2.9999],
    ...arcPts(P1, 1.4, 90.82, 26, 2).slice(1, -1),
    [0.3483, 2.2137],
    [0.29, 1.94],
    [0.45, 1.86],
    [0.66, 1.72],
    [0.7875, 1.6783],
    ...arcPts(P2, 0.125, 120, -80.8, 6).slice(1, -1),
    [0.87, 1.4466],
    [0.87, 0.3502],
    ...arcPts(P2, 1.22, 270.94, 197.3, 2).slice(1, -1),
    [-0.3148, 1.2072],
    [-0.93, 1.14],
    [-0.93, 1.4766],
    ...arcPts(P1, 0.125, 260.8, 99.2, 6).slice(1, -1)
  ];
}

function casingShape(): THREE.Shape {
  const s = shapeFrom(outline423());
  const h = new THREE.Path();
  hole423().forEach(([x, y], i) => (i === 0 ? h.moveTo(x, y) : h.lineTo(x, y)));
  h.closePath();
  s.holes.push(h);
  s.holes.push(circlePath(AV[0], AV[1], 0.203));
  return s;
}

/** 다리 둘(무쇠, 이름 legs): 한 메시, 위끝은 몸통 벽 속 */
export function legs423(): THREE.Mesh {
  const geo = merge([boxG(-1.05, -0.85, 0.18, 1.1, -0.1, 0.06), boxG(0.7, 1.19, 0.18, 0.33, -0.1, 0.06)]);
  return named(mesh(geo, castIron()), 'legs');
}

/** 몸통(무쇠, 이름 casing) + 앞면 단면색(주홍) + 통로 띠(짙은 남색) */
export function casing423(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'casingGroup';
  const shape = casingShape();
  g.add(named(mesh(slab(shape, K423.ZB, K423.ZF), castIron()), 'casing'));
  const face = new THREE.ShapeGeometry(shape).translate(0, 0, 0.062);
  g.add(named(mesh(face, paint(K423.CUT, { roughness: 0.6 })), 'casingCut'));
  return g;
}

/** 통로 띠(짙은 남색, 이름 passages) — 앞면 단면색 위 z 0.064 */
export function passages423(): THREE.Mesh {
  const z = 0.064;
  const sec = (c: V2, r0: number, r1: number, a0: number, a1: number): THREE.BufferGeometry =>
    new THREE.ShapeGeometry(annularSector(r0, r1, a0 * DEG, a1 * DEG), 24).translate(c[0], c[1], z);
  const poly = (pts: V2[]): THREE.BufferGeometry => new THREE.ShapeGeometry(shapeFrom(pts)).translate(0, 0, z);
  const rect = (x0: number, x1: number, y0: number, y1: number): THREE.BufferGeometry =>
    poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const geo = merge([
    // 위 통로
    sec(AV, 0.203, 0.3, 157, 173),
    sec(P1, 1.46, 1.54, 24.5, 88),
    sec(P1, 1.4, 1.46, 84, 88),
    // 아래 통로
    sec(AV, 0.203, 0.3, 327.23, 343.23),
    poly([[0.9323, 1.9876], [0.9672, 2.0634], [1.13, 2.0634], [1.13, 1.9876]]),
    rect(1.06, 1.13, 0.4, 2.0634),
    rect(0.87, 1.13, 0.4, 0.5),
    // 배기 나감(왼쪽 벽을 뚫음)
    rect(-1.01, -0.93, 1.18, 1.36)
  ]);
  return named(mesh(geo, paint(0x1d2633, { roughness: 0.6 })), 'passages');
}

/** 뒤 덮개(반투명) + 축 보스 넷. 덮개는 몸통 뒤면에서 0.002 떼고, 축이 지나는 구멍을 뚫었다 */
export function backCover423(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'backCoverGroup';
  const s = shapeFrom(outline423());
  const holes: [V2, number][] = [[P1, 0.042], [P2, 0.042], [D, 0.047], [AV, 0.042]];
  holes.forEach(([c, r]) => s.holes.push(circlePath(c[0], c[1], r)));
  const cover = mesh(slab(s, -0.15, -0.102), ghost(0x8a8f96, 0.35));
  cover.castShadow = false;
  g.add(named(cover, 'backCover'));
  const boss = (c: V2, hole: number): THREE.BufferGeometry => {
    const b = new THREE.Shape();
    b.absarc(c[0], c[1], 0.08, 0, PI * 2, false);
    b.holes.push(circlePath(c[0], c[1], hole));
    return slab(b, -0.165, -0.15);
  };
  const bosses = merge([boss(D, 0.047), boss(AV, 0.042), boss(P1, 0.042), boss(P2, 0.042)]);
  g.add(named(mesh(bosses, castIron()), 'bosses'));
  return g;
}

/** 축 핀(강철) — 뒤 덮개 보스(구멍 0.042)에 꽂힌 위·아래 B 의 축 */
export function pivot423(c: V2, name: string): THREE.Mesh {
  return named(mesh(zRodG(0.04, -0.158, 0.065, c[0], c[1], 24), steel()), name);
}

// ───────────── 관 ─────────────

function bentCurve(pts: THREE.Vector3[], bendR: number): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>();
  let cur = pts[0]!.clone();
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const c = pts[i + 1]!;
    const d1 = b.clone().sub(a);
    const d2 = c.clone().sub(b);
    const r = Math.min(bendR, d1.length() * 0.49, d2.length() * 0.49);
    d1.normalize();
    d2.normalize();
    const p1 = b.clone().addScaledVector(d1, -r);
    const p2 = b.clone().addScaledVector(d2, r);
    path.add(new THREE.LineCurve3(cur, p1));
    path.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2));
    cur = p2;
  }
  path.add(new THREE.LineCurve3(cur, pts[pts.length - 1]!));
  return path;
}

/** 반투명(지시선 대상이 되는 가장 옅은 값 0.6) 속 빈 관 — 안쪽 면을 뒤집어 더했다 */
function pipe423(pts: P3[], r: number, bendR: number, mat: THREE.MeshStandardMaterial, name: string): THREE.Mesh {
  const curve = bentCurve(pts.map((p) => new THREE.Vector3(...p)), bendR);
  const tube = new THREE.TubeGeometry(curve, 96, r, 16, false);
  const inner = new THREE.TubeGeometry(curve, 96, r - 0.008, 16, false);
  const idx = inner.getIndex()!;
  for (let i = 0; i < idx.count; i += 3) {
    const b = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, b);
  }
  const nor = inner.getAttribute('normal');
  for (let i = 0; i < nor.count; i++) nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i));
  mat.transparent = true;
  mat.opacity = 0.6;
  mat.depthWrite = false;
  mat.side = THREE.DoubleSide;
  const m = mesh(merge([tube, inner]), mat);
  m.castShadow = false;
  return named(m, name);
}

/** 증기 들어오는 관(구리) — 밸브 몸 위에서 올라가 위 끝에 고리 */
export function steamInlet423(): THREE.Mesh {
  const prof: V2[] = [[0.052, 2.43], [0.06, 2.43], [0.06, 2.9], [0.1, 2.9], [0.1, 2.94], [0.052, 2.94], [0.052, 2.43]];
  const geo = lathe(prof, 40).translate(AV[0], 0, -0.02);
  const mat = copper();
  mat.transparent = true;
  mat.opacity = 0.6;
  mat.depthWrite = false;
  mat.side = THREE.DoubleSide;
  const m = mesh(geo, mat);
  m.castShadow = false;
  return named(m, 'steamInlet');
}

/** 마개 앞 가운데에서 가운데 배기 공간으로 가는 배기 덮개 관 */
export function plugExhaust423(): THREE.Mesh {
  return pipe423([[0.68, 2.15, 0.085], [0.5, 1.88, 0.085], [0.38, 1.76, 0.085]], 0.025, 0.05, darkSteel(), 'plugExhaust');
}

/** 배기 관(왼쪽 벽에서 빠져 위로) */
export function exhaustPipe423(): THREE.Mesh {
  return pipe423([[-1.01, 1.27, -0.02], [-1.5, 1.27, -0.02], [-1.5, 2.2, -0.02]], 0.07, 0.12, darkSteel(), 'exhaustPipe');
}

// ───────────── 피스톤(부채꼴 판) ─────────────

/** 허브 + 판(끝 호) 모양 — 로컬 원점 = 축, +x 가 판 방향 */
function vaneShape(len: number): THREE.Shape {
  const hubR = 0.12;
  const hw = 0.025;
  const a0 = Math.asin(hw / hubR);
  const tipA = Math.asin(hw / len);
  const pts: V2[] = [];
  for (let i = 0; i <= 36; i++) {
    const a = a0 + ((2 * PI - 2 * a0) * i) / 36;
    pts.push([hubR * Math.cos(a), hubR * Math.sin(a)]);
  }
  for (let i = 0; i <= 6; i++) {
    const a = -tipA + (2 * tipA * i) / 6;
    pts.push([len * Math.cos(a), len * Math.sin(a)]);
  }
  const s = shapeFrom(pts);
  s.holes.push(circlePath(0, 0, 0.042));
  return s;
}

/** 위 B(밝은 놋쇠, 이름 vaneUpper) 또는 아래 B(짙은 놋쇠, 이름 vaneLower) — 그룹 위치 = 축, rotation.z = α */
export function vane423(upper: boolean): THREE.Group {
  const g = new THREE.Group();
  g.name = upper ? 'vaneUpper' : 'vaneLower';
  const len = upper ? K423.VANE1 : K423.VANE2;
  const geos = [slab(vaneShape(len), -0.095, 0.055)];
  if (!upper) {
    const boss = new THREE.Shape();
    boss.absarc(K423.B2, 0, 0.05, 0, PI * 2, false);
    geos.push(slab(boss, 0.05, 0.065));
  }
  const body = mesh(merge(geos), upper ? brass() : paint(0xe0a23a, { roughness: 0.38, metalness: 0.7 }));
  g.add(named(body, upper ? 'vaneUpperBody' : 'vaneLowerBody'));
  const pin = mesh(zRodG(0.03, 0.05, upper ? 0.215 : 0.165, 0, 0, 20), chrome());
  pin.position.set(upper ? K423.B1 : K423.B2, 0, 0);
  g.add(named(pin, upper ? 'pinUpper' : 'pinLower'));
  g.position.set(...((upper ? P1 : P2) as V2), 0);
  return g;
}

// ───────────── 크랭크 ─────────────

/** 크랭크 묶음(이름 crankGroup, 위치 D, rotation.z = φ): 축·팔·핀·노란 표시 */
export function crank423(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'crankGroup';
  g.position.set(D[0], D[1], 0);
  g.add(named(mesh(zRodG(0.045, -0.225, 0.08, 0, 0, 32), steel()), 'crankShaft'));
  // 팔: 상자 + 양 끝 원판
  const arm = merge([boxG(0, K423.R, -0.05, 0.05, 0.07, 0.11), zRodG(0.07, 0.07, 0.11, 0, 0, 32), zRodG(0.055, 0.07, 0.11, K423.R, 0, 32)]);
  const armM = mesh(arm, steel());
  g.add(named(armM, 'crankArm'));
  const pin = merge([zRodG(0.03, 0.075, 0.215, 0, 0, 20), zRodG(0.045, 0.215, 0.225, 0, 0, 24)]);
  const pinM = mesh(pin, chrome());
  pinM.position.set(K423.R, 0, 0);
  g.add(named(pinM, 'crankPin'));
  const mark = mesh(boxG(0.17 - 0.04, 0.17 + 0.04, -0.01, 0.01, 0.112, 0.116), paint(0xf2b619));
  g.add(named(mark, 'crankMark'));
  return g;
}

/** 연결봉(끝 눈 둘, 길이 len, 로컬 원점 = 한쪽 눈, +x 가 다른 눈) — z0 ~ z1 */
export function rod423(len: number, color: number, z0: number, z1: number, name: string): THREE.Mesh {
  const er = 0.05;
  const hw = 0.025;
  const a = Math.asin(hw / er);
  const pts: V2[] = [];
  // 오른쪽 눈(중심 len): 위 가장자리에서 시계 방향으로 한 바퀴 돌아 아래 가장자리까지
  for (let i = 0; i <= 24; i++) {
    const t = PI - a - ((2 * PI - 2 * a) * i) / 24;
    pts.push([len + er * Math.cos(t), er * Math.sin(t)]);
  }
  // 왼쪽 눈(중심 0): 아래 가장자리에서 시계 방향으로
  for (let i = 0; i <= 24; i++) {
    const t = -a - ((2 * PI - 2 * a) * i) / 24;
    pts.push([er * Math.cos(t), er * Math.sin(t)]);
  }
  const s = shapeFrom(pts);
  s.holes.push(circlePath(0, 0, 0.032));
  s.holes.push(circlePath(len, 0, 0.032));
  return named(mesh(slab(s, z0, z1), paint(color, { roughness: 0.45 })), name);
}

// ───────────── 마개 ─────────────

/** 마개(놋쇠 원기둥) + 앞면 흰 방·회색 방·경계 띠. 그룹 이름 valvePlug, 위치 AV, rotation.z = β(= 흰 방 가운데 방향) */
export function plug423(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'valvePlug';
  g.position.set(AV[0], AV[1], 0);
  const cyl = new THREE.CylinderGeometry(0.2, 0.2, 0.15, 64).rotateX(PI / 2).translate(0, 0, -0.02);
  g.add(named(mesh(cyl, brass()), 'valvePlugBody'));
  const W = (K423.WHITE / 2) * DEG;
  const white = new THREE.ShapeGeometry(annularSector(0.03, 0.195, -W, W), 48).translate(0, 0, 0.057);
  g.add(named(mesh(white, glow(0xffffff, 0.6)), 'plugWhite'));
  const gray = new THREE.ShapeGeometry(annularSector(0.03, 0.195, W, 2 * PI - W), 48).translate(0, 0, 0.057);
  g.add(named(mesh(gray, paint(0x6b7685, { roughness: 0.7 })), 'plugGray'));
  const strip = (sign: number): THREE.BufferGeometry => boxG(0.03, 0.195, -0.006, 0.006, 0.0575, 0.06).rotateZ(sign * W);
  g.add(named(mesh(merge([strip(1), strip(-1)]), paint(0x222222)), 'plugBorder'));
  setMM(g, { kind: 'wheel', fn: 'plug', axis: 'z', r: 0.2, width: 0.15, rim: 'flat', span: [-0.095, 0.055] });
  return g;
}

/** 밸브 축(강철, 이름 valveShaft): 위치 AV — 마개 뒤쪽 */
export function valveShaft423(): THREE.Mesh {
  const m = mesh(zRodG(0.04, -0.225, -0.09, 0, 0, 24), steel());
  m.position.set(AV[0], AV[1], 0);
  return named(m, 'valveShaft');
}

// ───────────── 방 색판 ─────────────

export interface Chamber423 {
  mesh: THREE.Mesh;
  /** 판을 새 각 범위로 다시 만든다 */
  set(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, steam: boolean): void;
}

/** 방 색판(z −0.098 얇은 판, 매 프레임 모양·색을 바꾼다). f > 0.5 → 흰색 반투명(발광), 아니면 짙은 남색 */
export function chamber423(name: string): Chamber423 {
  const mat = ghost(0x2f3e55, 0.45);
  const m = mesh(new THREE.ShapeGeometry(annularSector(0.13, 0.2, 0, 1), 4), mat);
  m.castShadow = false;
  m.receiveShadow = false;
  m.name = name;
  return {
    mesh: m,
    set(cx, cy, r0, r1, a0, a1, steam) {
      m.geometry.dispose();
      m.geometry = new THREE.ShapeGeometry(annularSector(r0, r1, a0, a1), 40).translate(cx, cy, -0.098);
      if (steam) {
        mat.color.setHex(0xffffff);
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 0.4;
      } else {
        mat.color.setHex(0x2f3e55);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }
  };
}

// ───────────── 방향 화살표 ─────────────

/** 피스톤 방향 화살표(노랑) — 원점 = 가운데, +x 방향. 불투명도는 호출쪽이 바꾼다 */
export function vaneArrow423(name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const mat = paint(0xf2b619);
  mat.transparent = true;
  const shaft = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 12).rotateZ(-PI / 2).translate(-0.045, 0, 0), mat);
  const head = mesh(new THREE.ConeGeometry(0.045, 0.09, 16).rotateZ(-PI / 2).translate(0.09, 0, 0), mat);
  g.add(shaft, head);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    o.castShadow = false;
  });
  setMM(g, { kind: 'arrow' });
  return g;
}

export function setArrowOpacity423(g: THREE.Group, opacity: number): void {
  g.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (m) m.opacity = opacity;
  });
}

// ───────────── 증기 점 ─────────────

const Z = 0.25;
const q = (c: V2, a: number, rho: number): P3 => [c[0] + rho * Math.cos(a * DEG), c[1] + rho * Math.sin(a * DEG), Z];
const pt = (x: number, y: number): P3 => [x, y, Z];

const ADM_U: P3[] = [pt(0.68, 2.15), pt(0.4385, 2.2147), q(P1, 25, 1.5), q(P1, 40, 1.5), q(P1, 55, 1.5), q(P1, 70, 1.5), q(P1, 86, 1.5), q(P1, 86, 1.43), q(P1, 86, 1.25)];
const ADM_L: P3[] = [pt(0.68, 2.15), pt(0.907, 2.045), pt(1.095, 1.96), pt(1.095, 1.2), pt(1.095, 0.45), pt(0.95, 0.45), pt(0.8, 0.45), pt(0.7, 0.5)];
const EX_TAIL: P3[] = [pt(0.5, 1.88), pt(0.38, 1.76), pt(-0.2, 1.45), pt(-0.6, 1.3), pt(-0.97, 1.27), pt(-1.5, 1.27), pt(-1.5, 2.2)];

export const PATHS: Record<'dotsIn' | 'admU' | 'exU' | 'admL' | 'exL', P3[]> = {
  dotsIn: [pt(0.68, 2.92), pt(0.68, 2.15)],
  admU: ADM_U,
  exU: [...[...ADM_U].reverse(), ...EX_TAIL],
  admL: ADM_L,
  exL: [...[...ADM_L].reverse(), ...EX_TAIL]
};

const dotGeo = new THREE.SphereGeometry(0.022, 14, 10);

/** 증기 점 n 개(흰 = glow, 회색 = 불투명 회색). 표시용이라 그림자·AO 없음 */
export function steamDots423(name: string, white: boolean, n: number): { group: THREE.Group; dots: THREE.Mesh[] } {
  const g = new THREE.Group();
  g.name = name;
  const mat = white ? glow(0xffffff, 0.9) : paint(0xb8bcc2, { roughness: 0.9 });
  const dots: THREE.Mesh[] = [];
  for (let k = 0; k < n; k++) {
    const d = mesh(dotGeo, mat);
    d.castShadow = false;
    d.receiveShadow = false;
    d.name = `${name}_${k}`;
    dots.push(d);
    g.add(d);
  }
  return { group: g, dots };
}

const frac = (x: number): number => x - Math.floor(x);

/** 점 위치: 점 k 의 비율 f = frac(0.4·t + k/n) 를 꺾은선 길이 비율로 놓는다. 처음·끝 8% 에서 크기 0 → 1 → 0. scale = 열림 몫(작으면 숨김) */
export function moveDots423(dots: THREE.Mesh[], path: P3[], t: number, scale: number): void {
  const cum: number[] = [0];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const len = cum[cum.length - 1]!;
  dots.forEach((d, k) => {
    const f = frac(0.4 * t + k / dots.length);
    const size = scale * Math.min(1, f / 0.08, (1 - f) / 0.08);
    if (size < 0.03) {
      d.visible = false;
      return;
    }
    d.visible = true;
    d.scale.setScalar(size);
    const s = f * len;
    let i = 1;
    while (i < cum.length - 1 && cum[i]! < s) i++;
    const u = cum[i]! > cum[i - 1]! ? (s - cum[i - 1]!) / (cum[i]! - cum[i - 1]!) : 0;
    const a = path[i - 1]!;
    const b = path[i]!;
    d.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u);
  });
}
