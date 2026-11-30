// 422 진동 피스톤 기관 전용 키트 — 상수 K422, 닫힌 식 자세(state422), 부채꼴 실린더 껍데기(앞 덮개를 뗀 모습), 흔들이 축 묶음(축·피스톤 B·팔),
// 크랭크 묶음(축·원판·핀·편심판), 편심 띠·막대, 밸브 D·막대·갈래, 증기 방 색판, 증기 점. 설계표 docs/mm507-sheets/422.md 의 치수·식 그대로.
// 크랭크 각 φ = (π/3)·t 하나만 시간표. ψ(흔들이 각)·편심·밸브는 모두 φ 의 닫힌 식.
import * as THREE from 'three';
import { brass, castIron, chrome, copper, darkSteel, ghost, glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { setMM } from './mm';

const PI = Math.PI;
const D2R = PI / 180;

const C0 = 0;
const C1 = 0.72;

export const K422 = {
  C: [C0, C1] as V2,
  F: [1.45, 2.64] as V2,
  ARM: 1.45,
  RC: 0.4,
  LC: Math.sqrt(3.8464),
  E: 0.1,
  LE: 0.65,
  YV: 2.64,
  XR0: 0.8,
  R_IN: 1.55,
  R_OUT: 1.78,
  PERIOD: 6,
  PORTS: { L: [-0.27, -0.17] as V2, X: [-0.06, 0.06] as V2, R: [0.17, 0.27] as V2 },
  CUT: 0xd2552e,
  YSEAT: 2.558
};

// ───────────── 닫힌 식 ─────────────

export interface State422 {
  /** 크랭크 각(rad, 풀어 둔 값) */
  phi: number;
  /** 흔들이 각(rad) */
  psi: number;
  /** dψ/dt (°/s) */
  dpsi: number;
  A: V2;
  P: V2;
  E: V2;
  xr: number;
  xv: number;
}

function psiOf(phi: number): number {
  const { F, RC, ARM, LC } = K422;
  const dx = F[0] + RC * Math.cos(phi) - C0;
  const dy = F[1] + RC * Math.sin(phi) - C1;
  const d = Math.hypot(dx, dy);
  const gamma = Math.acos((ARM * ARM + d * d - LC * LC) / (2 * ARM * d));
  return Math.atan2(dy, dx) - gamma;
}

export function state422(t: number): State422 {
  const { F, RC, ARM, E: ECC, LE, YV, XR0 } = K422;
  const w = PI / 3;
  const phi = w * t;
  const psi = psiOf(phi);
  const h = 1e-4;
  const dpsi = ((psiOf(phi + w * h) - psiOf(phi - w * h)) / (2 * h)) * (180 / PI);
  const P: V2 = [F[0] + RC * Math.cos(phi), F[1] + RC * Math.sin(phi)];
  const A: V2 = [C0 + ARM * Math.cos(psi), C1 + ARM * Math.sin(psi)];
  const E: V2 = [F[0] - ECC * Math.cos(phi), F[1] - ECC * Math.sin(phi)];
  const xr = E[0] - Math.sqrt(LE * LE - (E[1] - YV) * (E[1] - YV));
  return { phi, psi, dpsi, A, P, E, xr, xv: xr - XR0 };
}

// ───────────── 도우미 ─────────────

/** C 를 중심으로 한 극좌표 → 세계 (각은 도) */
const polar = (aDeg: number, r: number): V2 => [C0 + r * Math.cos(aDeg * D2R), C1 + r * Math.sin(aDeg * D2R)];

/** C 중심 호의 점열(양 끝 포함, 각은 도, a1 < a0 이면 시계 방향) */
function arc(r: number, a0: number, a1: number, step: number): V2[] {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / step));
  return Array.from({ length: n + 1 }, (_, i) => polar(a0 + ((a1 - a0) * i) / n, r));
}

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** z 축 원기둥(끝면이 +z·−z 를 봄) */
const zCyl = (r: number, z0: number, z1: number, seg = 40): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(PI / 2).translate(0, 0, (z0 + z1) / 2);

/** x 축 원기둥 */
const xCyl = (r: number, x0: number, x1: number, seg = 24): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, x1 - x0, seg).rotateZ(-PI / 2).translate((x0 + x1) / 2, 0, 0);

const named = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.name = name;
  return o;
};

/** 뒤 반쪽(z ≤ 0) 회전체 — 프로파일은 (반지름, x), 중심선 높이 y */
function halfLathe(profile: V2[], y: number, seg = 32): THREE.BufferGeometry {
  return lathe(profile, seg, PI / 2, PI).rotateZ(-PI / 2).translate(0, y, 0);
}

/** 평면 조각(ShapeGeometry) 한 장을 z 에 둔다 */
const flat = (s: THREE.Shape, z: number, curveSeg = 12): THREE.BufferGeometry => new THREE.ShapeGeometry(s, curveSeg).translate(0, 0, z);
const flatPts = (pts: V2[], z: number): THREE.BufferGeometry => new THREE.ShapeGeometry(shapeFrom(pts)).translate(0, 0, z);

function sectionMat(): THREE.MeshPhysicalMaterial {
  const m = paint(K422.CUT);
  m.side = THREE.DoubleSide;
  return m;
}
function faceMat(color: number, o = {}): THREE.MeshPhysicalMaterial {
  const m = paint(color, o);
  m.side = THREE.DoubleSide;
  return m;
}

/** 양 끝이 눈(원판)인 막대 — 로컬 +x 로 눕힘, 왼쪽 눈 중심 (0,0), 오른쪽 눈 중심 (len,0). eyeL = 0 이면 왼쪽은 x0 에서 평평하게 끝 */
function barShape(len: number, hw: number, eyeR: number, holeR: number, eyeL: number, holeL: number, x0 = 0): THREE.Shape {
  const s = new THREE.Shape();
  const bR = Math.asin(hw / eyeR);
  const startX = eyeL > 0 ? eyeL * Math.cos(Math.asin(hw / eyeL)) : x0;
  s.moveTo(startX, -hw);
  s.lineTo(len - eyeR * Math.cos(bR), -hw);
  s.absarc(len, 0, eyeR, PI + bR, 3 * PI - bR, false);
  s.lineTo(startX, hw);
  if (eyeL > 0) {
    const bL = Math.asin(hw / eyeL);
    s.absarc(0, 0, eyeL, bL, 2 * PI - bL, false);
  }
  s.closePath();
  if (holeR > 0) s.holes.push(circlePath(len, 0, holeR));
  if (holeL > 0) s.holes.push(circlePath(0, 0, holeL));
  return s;
}

// ───────────── 실린더·덮개·받침 ─────────────

/** 윗벽 안면 위에서 밸브 자리 덩이(x ±0.42)가 바깥 호 R_OUT 과 만나는 각(도) */
const SEAT_A = Math.acos(0.42 / K422.R_OUT) / D2R;

const HUB_OUT = arc(0.28, 38.62, -218.62, 5);
const HUB_HOLE = arc(0.185, 51.51, -231.51, 5);

/** 실린더 바깥 윤곽(밸브 자리 덩이를 합친 것이면 seat = true) */
function outline422(seat: boolean): V2[] {
  const left = arc(K422.R_OUT, 119.87, 180 - SEAT_A, 3);
  const right = arc(K422.R_OUT, SEAT_A, 60.13, 3);
  const mid: V2[] = seat ? [[-0.42, K422.YSEAT], [0.42, K422.YSEAT]] : arc(K422.R_OUT, 180 - SEAT_A, SEAT_A, 3.1).slice(1, -1);
  return [...left, ...mid, ...right, ...HUB_OUT];
}

/** 구멍 윤곽: 방(부채꼴) + 허브 구멍 */
function hole422(): V2[] {
  return [...arc(K422.R_IN, 117.48, 62.52, 2), ...HUB_HOLE];
}

function casingShape(seat: boolean): THREE.Shape {
  const s = shapeFrom(outline422(seat));
  s.holes.push(pathOf(hole422()));
  return s;
}

function pathOf(pts: V2[]): THREE.Path {
  const p = new THREE.Path();
  pts.forEach(([x, y], i) => (i === 0 ? p.moveTo(x, y) : p.lineTo(x, y)));
  p.closePath();
  return p;
}

/** 부채꼴 실린더 A(무쇠, name cylinderA) + 앞면 단면색(주홍) */
export function cylinderA422(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'cylinderGroup';
  const body = extrude(casingShape(false), 0.2, 0, 8);
  g.add(named(mesh(body, castIron()), 'cylinderA'));
  g.add(named(mesh(flat(casingShape(true), 0.102, 8), sectionMat()), 'cylinderCut'));
  return g;
}

/** 받침판·받침대(무쇠, name base) — 받침 윗면 0.18 에 선다. 받침대 윗면은 허브 둘레(반지름 0.27) 속에 묻힘 */
export function base422(): THREE.Mesh {
  const post: V2[] = [[-0.27, 0.3], [0.27, 0.3], [0.27, C1]];
  for (let i = 1; i < 24; i++) {
    const a = (i / 24) * PI; // 0 → π, 시계 방향으로 아래를 돈다
    post.push([0.27 * Math.cos(-a), C1 + 0.27 * Math.sin(-a)]);
  }
  post.push([-0.27, C1]);
  const postGeo = extrude(shapeFrom(post), 0.236, 0, 4).translate(0, 0, (-0.138 + 0.098) / 2);
  const plate = box(-1.0, 1.0, 0.177, 0.3, -0.14, 0.1);
  return named(mesh(merge([plate, postGeo]), castIron()), 'base');
}

/** 밸브 자리 덩이(무쇠, name valveSeat) — 윗면 y 2.558 이 밸브 자리. 앞면은 실린더 단면색 판이 덮는다 */
export function valveSeat422(): THREE.Mesh {
  return named(mesh(box(-0.42, 0.42, 2.4, K422.YSEAT, -0.098, 0.098), castIron()), 'valveSeat');
}

/** 뒤 덮개(무쇠 + 앞면 밝은 회색 얇은 판, 이름 backCover) — 실린더 바깥 모양 + 자리 덩이. 축 구멍·배기관 구멍 */
export function backCover422(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'backCover';
  const mk = (): THREE.Shape => {
    const s = shapeFrom(outline422(true));
    s.holes.push(circlePath(C0, C1, 0.062), circlePath(0, 2.45, 0.032));
    return s;
  };
  g.add(named(mesh(extrude(mk(), 0.038, 0, 8).translate(0, 0, -0.121), castIron()), 'backCoverBody'));
  g.add(named(mesh(extrude(mk(), 0.002, 0, 8).translate(0, 0, -0.101), paint(0x8a8f96, { roughness: 0.6 })), 'backCoverFace'));
  return g;
}

/** 통로 띠(짙은 남색, name passages) + 배기 구멍 원판 */
export function passages422(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'passagesGroup';
  const sec = (s: THREE.Shape, z: number): THREE.BufferGeometry => flat(s, z, 16).translate(C0, C1, 0);
  const rectL = flatPts([[-0.27, 2.36], [-0.17, 2.36], [-0.17, K422.YSEAT], [-0.27, K422.YSEAT]], 0.104);
  const rectR = flatPts([[0.17, 2.36], [0.27, 2.36], [0.27, K422.YSEAT], [0.17, K422.YSEAT]], 0.104);
  const rectX = flatPts([[-0.06, 2.4], [0.06, 2.4], [0.06, K422.YSEAT], [-0.06, K422.YSEAT]], 0.104);
  const bandL = sec(annularSector(1.62, 1.7, 96 * D2R, 116 * D2R), 0.1045);
  const inL = sec(annularSector(1.55, 1.62, 110 * D2R, 116 * D2R), 0.1045);
  const bandR = sec(annularSector(1.62, 1.7, 64 * D2R, 84 * D2R), 0.1045);
  const inR = sec(annularSector(1.55, 1.62, 64 * D2R, 70 * D2R), 0.1045);
  g.add(named(mesh(merge([rectL, rectR, rectX, bandL, inL, bandR, inR]), faceMat(0x1d2633)), 'passages'));
  const hole = zCyl(0.05, 0.1055, 0.1075, 32).translate(0, 2.45, 0);
  g.add(named(mesh(hole, faceMat(0x0b0f16)), 'exhaustMouth'));
  return g;
}

/** 밸브 상자 D 상자(뒤 반쪽, name valveChest) — 벽 + 뒷벽(밝은 회색) + 자른 면(주홍) + 오른쪽 패킹 보스 */
export function valveChest422(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'valveChest';
  const yb = K422.YSEAT;
  const legs: V2[] = [[-0.42, yb - 0.002], [-0.38, yb - 0.002], [-0.38, 2.86], [0.38, 2.86], [0.38, 2.666], [0.42, 2.666], [0.42, 2.91], [-0.42, 2.91]];
  const walls = merge([
    extrude(shapeFrom(legs), 0.098, 0, 4).translate(0, 0, -0.051),
    box(0.38, 0.42, yb - 0.002, 2.614, -0.1, -0.002),
    box(0.38, 0.42, 2.614, 2.666, -0.1, -0.026)
  ]);
  g.add(named(mesh(walls, castIron()), 'chestWall'));
  g.add(named(mesh(box(-0.381, 0.381, yb - 0.002, 2.861, -0.1, -0.085), paint(0x8a8f96, { roughness: 0.6 })), 'chestBack'));
  // 패킹 보스(뒤 반쪽 관, 벽 속으로 0.005 묻음)
  g.add(named(mesh(halfLathe(tubeProfile(0.026, 0.06, 0.415, 0.5), 2.64, 32), castIron()), 'stemPacking'));
  // 자른 면(z 0)
  const cut = merge([
    flatPts(legs, 0),
    flatPts([[0.38, yb - 0.002], [0.42, yb - 0.002], [0.42, 2.614], [0.38, 2.614]], 0),
    flatPts([[0.5, 2.58], [0.5, 2.614], [0.415, 2.614], [0.415, 2.58]], 0.0005),
    flatPts([[0.5, 2.666], [0.5, 2.7], [0.415, 2.7], [0.415, 2.666]], 0.0005)
  ]);
  g.add(named(mesh(cut, sectionMat()), 'chestCut'));
  return g;
}

// ───────────── 꺾인 관 ─────────────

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

function pipeMat(base: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  base.transparent = true;
  base.opacity = 0.6; // 지시선 대상이 되는 가장 옅은 값(0.6 미만은 대상에서 빠진다)
  base.depthWrite = false;
  base.side = THREE.DoubleSide;
  return base;
}

function pipeMesh(pts: [number, number, number][], r: number, bendR: number, mat: THREE.Material, name: string): THREE.Mesh {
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
  const m = mesh(merge([tube, inner]), mat);
  m.castShadow = false;
  return named(m, name);
}

/** 들어오는 관(구리, 밸브 상자 윗벽에서 위로) */
export function steamInlet422(): THREE.Mesh {
  return pipeMesh([[0.25, 2.905, -0.05], [0.25, 3.2, -0.05]], 0.04, 0.05, pipeMat(copper()), 'steamInlet');
}

/** 배기 관(어두운 강, 뒤 덮개 뒤를 지나 왼쪽으로 가 위로) */
export function exhaustPipe422(): THREE.Mesh {
  return pipeMesh([[0, 2.45, -0.095], [0, 2.45, -0.2], [-1.3, 2.45, -0.2], [-1.3, 3.0, -0.2]], 0.03, 0.06, pipeMat(darkSteel()), 'exhaustPipe');
}

// ───────────── 흔들이 축 묶음(위치 C, rotation.z = ψ) ─────────────

export function rockGroup422(): { group: THREE.Group; arm: THREE.Mesh } {
  const g = new THREE.Group();
  g.name = 'rockGroup';
  g.position.set(C0, C1, 0);
  g.add(named(mesh(zCyl(0.06, -0.19, 0.105, 32), darkSteel()), 'rockShaft'));
  // 피스톤 B: 허브 원판 + 판(끝은 반지름 1.545 호)
  const tip: V2[] = [[-0.03, 0], [0.03, 0]];
  const yT = (x: number): number => Math.sqrt(1.545 * 1.545 - x * x);
  for (let i = 0; i <= 6; i++) {
    const x = 0.03 - (0.06 * i) / 6;
    tip.push([x, yT(x)]);
  }
  const vane = extrude(shapeFrom(tip), 0.19, 0, 4);
  g.add(named(mesh(merge([vane, zCyl(0.18, -0.093, 0.093, 56)]), brass()), 'pistonB'));
  // 흔들이 팔 + 팔 끝 핀
  const armGeo = extrude(barShape(K422.ARM, 0.04, 0.06, 0.037, 0, 0, 0), 0.035, 0, 24).translate(0, 0, -0.1675);
  const arm = named(mesh(armGeo, steel()), 'rockArm');
  g.add(arm);
  const pin = named(mesh(zCyl(0.035, -0.24, -0.15, 24), chrome()), 'armPin');
  pin.position.set(K422.ARM, 0, 0);
  setMM(pin, { kind: 'pin', point: [0, 0, 0] });
  g.add(pin);
  return { group: g, arm };
}

// ───────────── 크랭크 축 묶음(위치 F, rotation.z = φ) ─────────────

export function crankGroup422(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'crankGroup';
  g.position.set(K422.F[0], K422.F[1], 0);
  g.add(named(mesh(zCyl(0.05, -0.18, 0.04, 28), steel()), 'crankShaft'));
  const disk = named(mesh(zCyl(0.48, -0.185, -0.145, 72), darkSteel()), 'crankDisk');
  setMM(disk, { kind: 'wheel', fn: 'crankDisk', axis: 'z', r: 0.48, width: 0.04, rim: 'flat', span: [-0.185, -0.145], outer: 0.48 });
  g.add(disk);
  g.add(named(mesh(box(-0.35, -0.25, -0.015, 0.015, -0.146, -0.14), paint(0xf2b619)), 'crankMark'));
  const pin = named(mesh(zCyl(0.035, -0.24, -0.18, 24), chrome()), 'crankPin');
  pin.position.set(K422.RC, 0, 0);
  setMM(pin, { kind: 'pin', point: [0, 0, 0] });
  g.add(pin);
  const ecc = named(mesh(zCyl(0.17, -0.035, 0.035, 56), steel()), 'eccentric');
  ecc.position.set(-K422.E, 0, 0);
  g.add(ecc);
  return g;
}

/** 기둥·베어링(무쇠, name crankStand, 고정, 한 메시) */
export function crankStand422(): THREE.Mesh {
  const ring = new THREE.Shape();
  ring.absarc(0, 0, 0.1, 0, PI * 2, false);
  ring.holes.push(circlePath(0, 0, 0.052));
  const ringGeo = extrude(ring, 0.082, 0, 40).translate(K422.F[0], K422.F[1], -0.08);
  const geo = merge([box(1.86, 1.98, 0.177, 2.7, -0.12, -0.04), box(1.52, 1.98, 2.58, 2.7, -0.12, -0.04), ringGeo]);
  return named(mesh(geo, castIron()), 'crankStand');
}

/** 연결봉(강철, name connRod) — 원점 = 팔 끝 A, +x 가 크랭크 핀 쪽(그룹 회전으로 맞춘다) */
export function connRod422(): THREE.Mesh {
  const geo = extrude(barShape(K422.LC, 0.03, 0.05, 0.037, 0.05, 0.037), 0.04, 0, 24).translate(0, 0, -0.215);
  return named(mesh(geo, steel()), 'connRod');
}

// ───────────── 편심 띠·막대(원점 = 편심 중심 E, +x 가 갈래 핀 쪽) ─────────────

export function eccentricStrap422(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'eccentricStrap';
  const ring = new THREE.Shape();
  ring.absarc(0, 0, 0.2, 0, PI * 2, false);
  ring.holes.push(circlePath(0, 0, 0.172));
  const blue = (): THREE.MeshPhysicalMaterial => paint(0x3f7fd0);
  g.add(named(mesh(extrude(ring, 0.06, 0, 48), blue()), 'strapRing'));
  const rod = extrude(barShape(K422.LE, 0.025, 0.035, 0.02, 0, 0, 0.19), 0.05, 0, 24);
  g.add(named(mesh(rod, blue()), 'eccentricRod'));
  return g;
}

// ───────────── 밸브 · 막대 · 갈래 ─────────────

/** 밸브 D(빨강, name valveD) — 원점 = 밸브 바닥 가운데. 위치 (x_v, 2.56) */
export function valveD422(): THREE.Mesh {
  const prof: V2[] = [[-0.27, 0], [-0.17, 0], [-0.17, 0.07], [0.17, 0.07], [0.17, 0], [0.27, 0], [0.27, 0.16], [-0.27, 0.16]];
  return named(mesh(extrude(shapeFrom(prof), 0.16, 0, 4), paint(0xd8342c)), 'valveD');
}

/** 밸브 막대(강철, name valveRod) — 원점 기준 x 0.265 ~ 0.759, 높이 2.64. 위치 x = x_v */
export function valveRod422(): THREE.Mesh {
  return named(mesh(xCyl(0.025, 0.265, 0.759, 24).translate(0, K422.YV, 0), steel()), 'valveRod');
}

/** 끝 갈래(강철 rodFork) + 핀(크롬 forkPin) — 그룹 원점 = (x_r, 2.64). 위치 x = x_r */
export function rodFork422(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'rodForkGroup';
  g.position.set(0, K422.YV, 0);
  const cheek = (z0: number, z1: number): THREE.BufferGeometry => {
    const s = shapeFrom([[-0.045, -0.035], [0.035, -0.035], [0.035, 0.035], [-0.045, 0.035]]);
    s.holes.push(circlePath(0, 0, 0.0195));
    return extrude(s, z1 - z0, 0, 16).translate(0, 0, (z0 + z1) / 2);
  };
  const body = merge([cheek(0.035, 0.06), cheek(-0.06, -0.035), box(-0.045, -0.037, -0.035, 0.035, -0.058, 0.058)]);
  g.add(named(mesh(body, steel()), 'rodFork'));
  g.add(named(mesh(zCyl(0.018, -0.065, 0.065, 20), chrome()), 'forkPin'));
  return g;
}

// ───────────── 증기 방 색판 ─────────────

/** 방 색판 하나(위치 C, z −0.098) — geometry 는 매 프레임 setChamber422 로 다시 만든다 */
export function chamber422(name: string): THREE.Mesh {
  const mat = ghost(0x2f3e55, 0.45);
  mat.side = THREE.DoubleSide;
  const m = mesh(new THREE.BufferGeometry(), mat);
  m.castShadow = false;
  m.receiveShadow = false;
  m.position.set(C0, C1, -0.098);
  return named(m, name);
}

/** 방 색판의 각 범위를 바꾸고 색을 정한다(steam = 새 증기 흰색, 아니면 배기 남색) */
export function setChamber422(m: THREE.Mesh, a0Deg: number, a1Deg: number, steam: boolean): void {
  m.geometry.dispose();
  m.geometry = new THREE.ShapeGeometry(annularSector(0.2, 1.545, a0Deg * D2R, a1Deg * D2R), 24);
  const mat = m.material as THREE.MeshStandardMaterial;
  if (steam) {
    mat.color.setHex(0xffffff);
    mat.emissive.setHex(0xffffff);
    mat.emissiveIntensity = 0.4;
  } else {
    mat.color.setHex(0x2f3e55);
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
  }
  mat.opacity = 0.45;
}

// ───────────── 피스톤 방향 화살표 ─────────────

/** 노란 화살표(name pistonArrow) — 원점 = 화살표 가운데, +x 를 가리킴 */
export function pistonArrow422(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pistonArrow';
  const mat = paint(0xf2b619);
  g.add(mesh(xCyl(0.016, -0.15, 0.05, 16), mat));
  g.add(mesh(new THREE.ConeGeometry(0.05, 0.1, 20).rotateZ(-PI / 2).translate(0.1, 0, 0), mat));
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  g.userData.mm = { kind: 'arrow' };
  return g;
}

// ───────────── 증기 점 ─────────────

export type P3 = [number, number, number];

const ZD = 0.15;
const p3 = (p: V2, z = ZD): P3 => [p[0], p[1], z];
const flipX = (p: P3): P3 => [-p[0], p[1], p[2]];

const ADM_L: P3[] = [
  [-0.3, 2.7, ZD], [-0.22, 2.6, ZD], [-0.22, 2.4, ZD],
  p3(polar(100, 1.66)), p3(polar(104, 1.66)), p3(polar(108, 1.66)), p3(polar(113, 1.66)), p3(polar(113, 1.4)), p3(polar(113, 1.2))
];
const EX_TAIL: P3[] = [[0, 2.58, ZD], [0, 2.45, ZD], [0, 2.45, -0.2], [-1.3, 2.45, -0.2], [-1.3, 3.0, -0.2]];
const EX_L: P3[] = [
  p3(polar(113, 1.2)), p3(polar(113, 1.4)), p3(polar(113, 1.66)), p3(polar(108, 1.66)), p3(polar(104, 1.66)), p3(polar(100, 1.66)),
  [-0.22, 2.4, ZD], [-0.22, 2.58, ZD], [-0.1, 2.6, ZD], ...EX_TAIL
];

/** 점 길 다섯. 밸브를 따라가는 점(첫 점 admL·admR, 아홉째 점 exL·exR)은 모델이 x_v 를 더해 쓴다 */
export const PATHS: Record<'inPath' | 'admL' | 'admR' | 'exL' | 'exR', P3[]> = {
  inPath: [[0.25, 3.2, ZD], [0.25, 2.88, ZD], [0, 2.8, ZD]],
  admL: ADM_L,
  admR: ADM_L.map(flipX),
  exL: EX_L,
  exR: [...EX_L.slice(0, 9).map(flipX), ...EX_TAIL]
};

const dotGeo = new THREE.SphereGeometry(0.022, 14, 10);

/** 증기 점 여섯(흰 = 새 증기 glow, 회색 = 배기) */
export function steamDots422(name: string, white: boolean): { group: THREE.Group; dots: THREE.Mesh[] } {
  const g = new THREE.Group();
  g.name = name;
  const mat = white ? glow(0xffffff, 0.9) : paint(0xb8bcc2, { roughness: 0.9 });
  const dots: THREE.Mesh[] = [];
  for (let k = 0; k < 6; k++) {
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

/** 점 위치: 점 k 의 비율 f = frac(0.5·t + k/6) 를 꺾은선 길이 비율로. 처음·끝 10% 에서 크기 0 → 1 → 0. scale = |x_v|/0.10(0 이면 숨김) */
export function moveDots422(dots: THREE.Mesh[], path: P3[], t: number, scale: number): void {
  const cum: number[] = [0];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const len = cum[cum.length - 1]!;
  dots.forEach((d, k) => {
    const f = frac(0.5 * t + k / dots.length);
    const size = scale * Math.min(1, f / 0.1, (1 - f) / 0.1);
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
