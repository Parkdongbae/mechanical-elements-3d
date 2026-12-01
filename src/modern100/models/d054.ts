// 054 서보 모터 — 목표 각도와 지금 각도의 차이가 모터에 주는 전기의 방향과 세기를 정하고, 모터가 세 단의 감속 기어(전체 1/8)로 팔을 돌린다.
// 팔과 같은 축의 저항 접점이 지금 각도를 다시 재어 회로로 보내므로 한 바퀴의 되먹임이 된다. 팔을 손으로 밀면 작은 차이를 남긴 채 버티고, 손을 떼면 돌아온다.
// 설계표 docs/modern100-sheets/054.md · 식은 kit/k054.ts(표에서 찾는다. update 에서 적분하지 않는다). T = 14초.
// 좌표: 세계 +x 오른쪽, +z 앞, +y 위. 팔의 0° 는 +z, 세계 방향은 (sinθ, cosθ), 위에서 보아 시계 반대가 + (rotation.y = θ).
// 기어의 평면 좌표는 (X, Y) = (x, −z). 크기: 1단위 ≈ 1.2cm 로 본 확대 모형이며, 기어와 각도 재는 부품은 더 크게 그렸다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, meshAngle, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, circlePts, extrude, lathe, loft, merge, mesh, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { involuteOutline } from '../../models/parts/gears';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k054';

const PI = Math.PI;
const DEG = K.DEG;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const YELLOW = 0xf2b619;
const PURPLE = 0x7a4fd0;
const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const OX = K.AX_O[0];
const OZ = K.AX_O[1];
const MX = K.AX_M[0];
const MZ = K.AX_M[1];
const A1X = K.AX_A1[0];
const A1Z = K.AX_A1[1];
const A2X = K.AX_A2[0];
const A2Z = K.AX_A2[1];

// ───────────── 도우미 ─────────────
/** 부품 면 위의 보이지 않는 작은 삼각형(지시선이 닿는 자리, 부품의 자식) */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

/** 평면 (X, Y = −z) 의 모양을 두께 y0 ~ y1 의 판으로 세운다(세계 z = −Y) */
function plate(shape: THREE.Shape, y0: number, y1: number, segs = 24): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, segs);
  g.rotateX(-PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 세계 (x, z) 의 점을 평면 (X, Y) 로 */
const pl = (x: number, z: number): V2 => [x, -z];

function rectShape(x0: number, x1: number, z0: number, z1: number): THREE.Shape {
  return shapeFrom([pl(x0, z0), pl(x1, z0), pl(x1, z1), pl(x0, z1)]);
}

/** 세계 방향 (sinθ, cosθ) 쪽으로 뻗는 상자: 반지름 r0 ~ r1, 폭 w, 높이 y0 ~ y1 (원점 = 축) */
function radialBox(r0: number, r1: number, w: number, y0: number, y1: number, thetaDeg: number): THREE.BufferGeometry {
  const b = boxGeo(r0, r1, y0, y1, -w / 2, w / 2);
  b.rotateY((thetaDeg - 90) * DEG);
  return b;
}

// ───────────── 기어 ─────────────
const gearGeoCache = new Map<string, THREE.BufferGeometry>();
/** 설계표의 servoGear: involuteOutline(rp+m, rp−1.25m)의 윤곽에 bore 구멍을 낸 loft, 두께 0.16, 모따기 0.008 (회전축 = 로컬 z) */
function servoGearGeo(teeth: number, bore: number): THREE.BufferGeometry {
  const key = `${teeth}_${bore}`;
  const hit = gearGeoCache.get(key);
  if (hit) return hit;
  const m = K.MODULE;
  const rp = (teeth * m) / 2;
  const ra = rp + m;
  const rf = rp - 1.25 * m;
  const outline = involuteOutline(teeth, ra, rf, PI / teeth);
  const c = 0.008;
  const w = K.GEAR_W / 2;
  const sTip = (ra - c) / ra;
  const sHole = (bore + c) / bore;
  const geo = loft(outline, [circlePts(bore, 32)], [
    { z: -w, s: sTip, hs: sHole },
    { z: -w + c, s: 1, hs: 1 },
    { z: w - c, s: 1, hs: 1 },
    { z: w, s: sTip, hs: sHole }
  ]);
  gearGeoCache.set(key, geo);
  return geo;
}

/** 기어 하나: rotation.x = −π/2 인 그룹(로컬 z = 위). 앞(위)면에 반지름 0.04 의 표시 점 */
function makeGear(name: string, teeth: number, bore: number, mat: THREE.Material, dotMat: THREE.Material, dotR: number): THREE.Group {
  const m = K.MODULE;
  const rp = (teeth * m) / 2;
  const obj = named(new THREE.Group(), name);
  obj.rotation.x = -PI / 2;
  obj.add(named(mesh(servoGearGeo(teeth, bore), mat), `${name}Body`));
  const dot = named(mesh(cylGeo('z', 0.04, K.GEAR_W / 2, K.GEAR_W / 2 + 0.004, dotR, 0, 20), dotMat), `${name}Dot`);
  dot.castShadow = false;
  obj.add(dot);
  setMM(obj, { kind: 'gear', fn: 'spurGear', teeth, module: m, internal: false, rp, ra: rp + m, rf: rp - 1.25 * m, width: K.GEAR_W, axis: 'z' });
  return obj;
}

// ───────────── 전선 ─────────────
interface Wire {
  mesh: THREE.Mesh;
  /** 같은 간격(L/NS)의 점들 */
  pts: Float32Array;
  L: number;
  step: number;
}
const WIRE_NS = 240;
function roundedPath(pts: number[][], rc: number): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>();
  let cur = v3(pts[0]![0]!, pts[0]![1]!, pts[0]![2]!);
  for (let i = 1; i < pts.length - 1; i++) {
    const p1 = v3(pts[i]![0]!, pts[i]![1]!, pts[i]![2]!);
    const d1 = v3(pts[i - 1]![0]!, pts[i - 1]![1]!, pts[i - 1]![2]!).sub(p1);
    const d2 = v3(pts[i + 1]![0]!, pts[i + 1]![1]!, pts[i + 1]![2]!).sub(p1);
    const r = Math.min(rc, d1.length() / 2, d2.length() / 2);
    d1.normalize();
    d2.normalize();
    const s = p1.clone().addScaledVector(d1, r);
    const e = p1.clone().addScaledVector(d2, r);
    if (cur.distanceTo(s) > 1e-9) path.add(new THREE.LineCurve3(cur, s));
    path.add(new THREE.QuadraticBezierCurve3(s, p1, e));
    cur = e;
  }
  const last = pts[pts.length - 1]!;
  path.add(new THREE.LineCurve3(cur, v3(last[0]!, last[1]!, last[2]!)));
  return path;
}
/** capStart/capEnd: 부품 표면에 닿는 끝은 둥근 마개를 달지 않는다(표면에 박히지 않게 관의 끝면이 그대로 닿는다). 자유로운 끝만 마개를 단다 */
function buildWire(name: string, color: number, pts: number[][], capStart: boolean, capEnd: boolean, r = 0.018): Wire {
  const path = roundedPath(pts, 0.04);
  const L = path.getLength();
  const tube = new THREE.TubeGeometry(path, Math.ceil(L / 0.012), r, 10, false);
  const a = pts[0]!;
  const b = pts[pts.length - 1]!;
  const geos: THREE.BufferGeometry[] = [tube];
  if (capStart) geos.push(new THREE.SphereGeometry(r, 10, 8).translate(a[0]!, a[1]!, a[2]!));
  if (capEnd) geos.push(new THREE.SphereGeometry(r, 10, 8).translate(b[0]!, b[1]!, b[2]!));
  const m = named(mesh(merge(geos), paint(color, { roughness: 0.5 })), name);
  m.castShadow = false;
  const sp = path.getSpacedPoints(WIRE_NS);
  const arr = new Float32Array(sp.length * 3);
  sp.forEach((p, i) => {
    arr[3 * i] = p.x;
    arr[3 * i + 1] = p.y;
    arr[3 * i + 2] = p.z;
  });
  return { mesh: m, pts: arr, L, step: L / WIRE_NS };
}
/** 전선의 시작에서 잰 거리 d 의 점(끝을 넘으면 끝의 방향으로 이어서) */
function wirePoint(w: Wire, d: number, out: number[]): void {
  const p = w.pts;
  const n = WIRE_NS;
  if (d <= 0 || d >= w.L) {
    const e = d <= 0 ? 0 : n;
    const e2 = d <= 0 ? 1 : n - 1;
    let tx = p[3 * e2]! - p[3 * e]!;
    let ty = p[3 * e2 + 1]! - p[3 * e + 1]!;
    let tz = p[3 * e2 + 2]! - p[3 * e + 2]!;
    const l = Math.hypot(tx, ty, tz) || 1;
    tx /= l;
    ty /= l;
    tz /= l;
    // d ≤ 0: 시작에서 거꾸로(시작의 접선은 e2 쪽이므로 −접선), d ≥ L: 끝에서 앞으로(끝의 접선은 e2 의 반대)
    const dist = d <= 0 ? -d : d - w.L;
    out[0] = p[3 * e]! - tx * dist;
    out[1] = p[3 * e + 1]! - ty * dist;
    out[2] = p[3 * e + 2]! - tz * dist;
    return;
  }
  const u = d / w.step;
  const i = Math.min(n - 1, Math.floor(u));
  const f = u - i;
  out[0] = p[3 * i]! + f * (p[3 * i + 3]! - p[3 * i]!);
  out[1] = p[3 * i + 1]! + f * (p[3 * i + 4]! - p[3 * i + 1]!);
  out[2] = p[3 * i + 2]! + f * (p[3 * i + 5]! - p[3 * i + 2]!);
}

// ───────────── 화살표(깊이 검사를 끄고 나중에 그린다) ─────────────
function arrowMat(color: number): THREE.MeshStandardMaterial {
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  return m;
}
function finishArrow(grp: THREE.Group, meshes: THREE.Mesh[]): void {
  for (const m of meshes) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
}
/** 납작한 곧은 화살표(수평면): 로컬 +x 로 길이 len */
const HEAD_L = 0.12;
const HEAD_W = 0.07;
interface FlatArrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}
function makeFlat(color: number, name: string): FlatArrow {
  const mat = arrowMat(color);
  const grp = named(new THREE.Group(), name);
  const shaft = mesh(boxGeo(0, 1, -0.006, 0.006, -0.02, 0.02), mat);
  const hg = extrude(shapeFrom([[0, HEAD_W], [HEAD_L, 0], [0, -HEAD_W]]), 0.012, 0, 1);
  hg.rotateX(-PI / 2);
  const head = mesh(hg, mat);
  grp.add(shaft, head);
  finishArrow(grp, [shaft, head]);
  return { grp, shaft, head };
}
function putFlat(a: FlatArrow, x: number, y: number, z: number, rotY: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.y = rotY;
  const hs = Math.min(1, len / (HEAD_L * 1.8));
  const sl = Math.max(0.001, len - HEAD_L * hs);
  a.shaft.scale.x = sl;
  a.head.position.x = sl;
  a.head.scale.setScalar(Math.max(0.01, hs));
}
/** 둥근 화살표(수평면, 노란 130°): sign +1 은 위에서 보아 시계 반대 방향 */
const SPAN = 130 * DEG;
class ArcCurve extends THREE.Curve<THREE.Vector3> {
  r: number;
  sign: number;
  constructor(r: number, sign: number) {
    super();
    this.r = r;
    this.sign = sign;
  }
  getPoint(t: number, target: THREE.Vector3 = new THREE.Vector3()): THREE.Vector3 {
    const a = this.sign * SPAN * t;
    return target.set(this.r * Math.cos(a), 0, -this.r * Math.sin(a));
  }
}
function makeRound(color: number, name: string, r: number, sign: number): THREE.Group {
  const mat = arrowMat(color);
  const grp = named(new THREE.Group(), name);
  const tube = mesh(new THREE.TubeGeometry(new ArcCurve(r, sign), 40, 0.016, 6, false), mat);
  const hg = extrude(shapeFrom([[0.11, 0], [0, -0.06], [0, 0.06]]), 0.014, 0, 1);
  hg.rotateX(-PI / 2);
  const head = mesh(hg, mat);
  const ae = sign * SPAN;
  const tx = -sign * Math.sin(ae);
  const tz = -sign * Math.cos(ae);
  head.position.set(r * Math.cos(ae), 0, -r * Math.sin(ae));
  head.rotation.y = Math.atan2(-tz, tx);
  grp.add(tube, head);
  // 호의 가운데가 앞(+z, 평면 각 −90°)을 향하게
  grp.rotation.y = -PI / 2 - (sign * SPAN) / 2;
  const wrap = named(new THREE.Group(), `${name}Wrap`);
  wrap.add(grp);
  finishArrow(wrap, [tube, head]);
  return wrap;
}

export default function buildD054(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.4));

  // ───────────── 재질 ─────────────
  const matCase = paint(0x365d79, { roughness: 0.5 });
  const matCut = paint(0x416a84, { roughness: 0.5 });
  const matPeach = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matDeck = paint(0xb9c6cf, { roughness: 0.5 });
  const matMotor = paint(0x9aa7b0, { roughness: 0.45 });
  const matPot = paint(0x698292, { roughness: 0.5 });
  const matTrack = paint(0x6b482f, { roughness: 0.7, metalness: 0 });
  const matBlack = paint(0x1b1f24, { roughness: 0.5 });
  const matWhite = paint(0xf4f7f9, { roughness: 0.5, metalness: 0 });
  const matYellow = paint(YELLOW, { roughness: 0.4 });
  const matBoard = paint(0x2f8f6b, { roughness: 0.6, metalness: 0 });
  const matChip = paint(0x2f3b45, { roughness: 0.5 });
  const matArm = paint(ORANGE, { roughness: 0.45 });
  const matDial = paint(0xf4f7f9, { roughness: 0.6, metalness: 0 });
  const matTick = paint(0x34414c, { roughness: 0.6, metalness: 0 });
  const matTarget = paint(BLUE, { roughness: 0.45 });
  const noShadow = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = false;
    return m;
  };

  // 단계별로 보이는 묶음
  const caseG = named(new THREE.Group(), 'caseClosed'); // 0단계: 닫힌 통
  const cutG = named(new THREE.Group(), 'caseCut'); // 1·2단계: 앞과 위를 잘라 낸 통
  const innerG = named(new THREE.Group(), 'inner'); // 1·2단계: 통 속
  const wireG = named(new THREE.Group(), 'wiresOutside'); // 모든 단계: 목표 신호선과 전기선
  g.add(caseG, cutG, innerG, wireG);

  // ═════════════ 통 ═════════════
  const wallY1 = 2.04;
  {
    // 0단계: 앞벽에 전선 구멍(x −0.44~−0.04, y 0.28~0.42), 위 덮개에 O 중심 반지름 0.085 의 구멍
    const parts: THREE.BufferGeometry[] = [
      boxGeo(-1.62, 1.83, 0.18, 0.24, -0.92, 0.92),
      boxGeo(-1.62, -1.55, 0.24, wallY1, -0.92, 0.92),
      boxGeo(1.76, 1.83, 0.24, wallY1, -0.92, 0.92),
      boxGeo(-1.55, 1.76, 0.24, wallY1, -0.92, -0.85),
      boxGeo(-1.55, 1.76, 0.24, 0.28, 0.85, 0.92),
      boxGeo(-1.55, -0.44, 0.28, 0.42, 0.85, 0.92),
      boxGeo(-0.04, 1.76, 0.28, 0.42, 0.85, 0.92),
      boxGeo(-1.55, 1.76, 0.42, wallY1, 0.85, 0.92)
    ];
    const cover = rectShape(-1.55, 1.76, -0.85, 0.85);
    cover.holes.push(circlePath(OX, -OZ, 0.085));
    parts.push(plate(cover, 1.98, wallY1, 48));
    caseG.add(named(mesh(merge(parts), matCase), 'servoCase'));
  }
  {
    // 1·2단계: 바닥, 왼벽·오른벽·뒤벽만 y 2.04 까지. 앞과 위의 잘린 끝에 두께 0.004 의 살구색
    const yc = wallY1 - 0.004;
    const parts: THREE.BufferGeometry[] = [
      boxGeo(-1.62, 1.83, 0.18, 0.24, -0.92, 0.92),
      boxGeo(-1.62, -1.55, 0.24, yc, -0.92, 0.916),
      boxGeo(1.76, 1.83, 0.24, yc, -0.92, 0.916),
      boxGeo(-1.55, 1.76, 0.24, yc, -0.92, -0.85)
    ];
    cutG.add(named(mesh(merge(parts), matCut), 'servoCaseCut'));
    const caps: THREE.BufferGeometry[] = [
      boxGeo(-1.62, -1.55, yc, wallY1, -0.92, 0.92),
      boxGeo(1.76, 1.83, yc, wallY1, -0.92, 0.92),
      boxGeo(-1.55, 1.76, yc, wallY1, -0.92, -0.85),
      boxGeo(-1.62, -1.55, 0.24, yc, 0.916, 0.92),
      boxGeo(1.76, 1.83, 0.24, yc, 0.916, 0.92)
    ];
    cutG.add(noShadow(named(mesh(merge(caps), matPeach), 'servoCaseCutFace')));
  }

  // ═════════════ 통 속(1·2단계) ═════════════
  // 기어 선반: x −1.55~0.62 는 z −0.85~0.62, x 0.62~1.76 은 z −0.85~−0.35 를 합친 한 모양. M 자리에 r 0.04 구멍. 잘린 앞 가장자리에 두께 0.004 의 살구색
  {
    const outline: V2[] = [pl(-1.55, -0.85), pl(1.76, -0.85), pl(1.76, -0.354), pl(0.616, -0.354), pl(0.616, 0.616), pl(-1.55, 0.616)];
    const deck = shapeFrom(outline);
    deck.holes.push(circlePath(MX, -MZ, 0.04));
    innerG.add(named(mesh(plate(deck, 1.25, 1.31, 24), matDeck), 'gearDeck'));
    const caps = [boxGeo(-1.55, 0.62, 1.25, 1.31, 0.616, 0.62), boxGeo(0.616, 0.62, 1.25, 1.31, -0.354, 0.616), boxGeo(0.62, 1.76, 1.25, 1.31, -0.354, -0.35)];
    innerG.add(noShadow(named(mesh(merge(caps), matPeach), 'gearDeckCutFace')));
  }
  // 작은 모터(선반 아래)
  innerG.add(named(mesh(cylGeo('y', 0.34, 0.55, 1.25, MX, MZ, 48), matMotor), 'motorBody'));
  // 고정 축과 밑 고리
  innerG.add(named(mesh(merge([cylGeo('y', 0.04, 1.31, 1.8, A1X, A1Z, 24), cylGeo('y', 0.04, 1.31, 1.98, A2X, A2Z, 24)]), steel()), 'idlerPins'));
  {
    const ring = (x: number, z: number, y0: number, y1: number): THREE.BufferGeometry => lathe(tubeProfile(0.04, 0.09, y0, y1, 0), 32).translate(x, 0, z);
    innerG.add(named(mesh(merge([ring(A1X, A1Z, 1.31, 1.37), ring(A2X, A2Z, 1.31, 1.59)]), matDeck), 'idlerRings'));
  }

  // 저항 통과 받침, 저항 띠와 단자
  innerG.add(named(mesh(cylGeo('y', 0.12, 0.24, 0.8, OX, OZ, 32), matPot), 'potStand'));
  innerG.add(named(mesh(cylGeo('y', 0.42, 0.8, 1.05, OX, OZ, 64), matPot), 'potBase'));
  {
    const track = plate(annularSector(0.24, 0.36, (-105 - 90) * DEG, (105 - 90) * DEG), 1.05, 1.06, 48);
    track.translate(OX, 0, OZ);
    innerG.add(named(mesh(track, matTrack), 'resistorTrack'));
    const term = (a: number): THREE.BufferGeometry => cylGeo('y', 0.035, 1.05, 1.075, OX + 0.3 * Math.sin(a * DEG), OZ + 0.3 * Math.cos(a * DEG), 20);
    innerG.add(named(mesh(merge([term(-105), term(105)]), matBlack), 'resistorTerminals'));
  }

  // 제어 회로: 판 + 네 다리 + 칩
  innerG.add(named(mesh(boxGeo(-0.55, 0.55, 0.28, 0.32, -0.1, 0.6), matBoard), 'controlBoard'));
  {
    const legs: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) for (const sz of [0, 1]) legs.push(boxGeo(sx > 0 ? 0.49 : -0.55, sx > 0 ? 0.55 : -0.49, 0.24, 0.28, sz === 0 ? -0.1 : 0.54, sz === 0 ? -0.04 : 0.6));
    innerG.add(named(mesh(merge(legs), matBlack), 'controlBoardLegs'));
  }
  innerG.add(named(mesh(boxGeo(-0.18, 0.18, 0.32, 0.4, 0.12, 0.46), matChip), 'controlChip'));

  // ═════════════ 기어(세 단) ═════════════
  const matBlue = paint(BLUE, { roughness: 0.45 });
  const matGreen = paint(0x62af71, { roughness: 0.45 });
  const matGold = paint(YELLOW, { roughness: 0.45 });
  const dotYellow = paint(YELLOW, { roughness: 0.45 });
  const dotWhite = paint(0xffffff, { roughness: 0.45 });
  const L1 = K.Y_L1;
  const L2 = K.Y_L2;
  const L3 = K.Y_L3;
  const place = (o: THREE.Object3D, y: number): THREE.Object3D => {
    o.position.y = y;
    return o;
  };
  // 모터 축(모터 그룹): 작은 기어 16(1층) + 축 + 흰 줄
  const motorGroup = named(new THREE.Group(), 'motorGroup');
  motorGroup.position.set(MX, 0, MZ);
  motorGroup.add(named(mesh(cylGeo('y', 0.035, 1.25, 1.54, 0, 0, 24), steel()), 'motorShaft'));
  motorGroup.add(place(makeGear('gearM', K.Z_SMALL, 0.035, matBlue, dotYellow, 0.16), L1));
  motorGroup.add(noShadow(named(mesh(boxGeo(-0.019, 0.019, 1.54, 1.544, 0.026, 0.032), matWhite), 'motorMark')));
  innerG.add(motorGroup);
  // A1: 큰 32(1층) + 관 + 작은 16(2층)
  const a1Gear = named(new THREE.Group(), 'a1Gear');
  a1Gear.position.set(A1X, 0, A1Z);
  a1Gear.add(place(makeGear('gearA1Large', K.Z_LARGE, 0.042, matBlue, dotYellow, 0.4), L1));
  a1Gear.add(named(mesh(lathe(tubeProfile(0.042, 0.1, 1.53, 1.59, 0), 32), matBlue), 'a1Tube'));
  a1Gear.add(place(makeGear('gearA1Small', K.Z_SMALL, 0.042, matBlue, dotYellow, 0.16), L2));
  innerG.add(a1Gear);
  // A2: 큰 32(2층) + 관 + 작은 16(3층)
  const a2Gear = named(new THREE.Group(), 'a2Gear');
  a2Gear.position.set(A2X, 0, A2Z);
  a2Gear.add(place(makeGear('gearA2Large', K.Z_LARGE, 0.042, matGreen, dotYellow, 0.4), L2));
  a2Gear.add(named(mesh(lathe(tubeProfile(0.042, 0.1, 1.75, 1.81, 0), 32), matGreen), 'a2Tube'));
  a2Gear.add(place(makeGear('gearA2Small', K.Z_SMALL, 0.042, matGreen, dotYellow, 0.16), L3));
  innerG.add(a2Gear);
  // 출력 기어 32(3층): 출력축과 같은 각 θ
  const outGear = named(new THREE.Group(), 'outputGearGroup');
  outGear.position.set(OX, 0, OZ);
  outGear.add(place(makeGear('gearO', K.Z_LARGE, 0.07, matGold, dotWhite, 0.4), L3));
  innerG.add(outGear);

  // ═════════════ 출력축·팔·접점(outputGroup, rotation.y = θ) ═════════════
  const outputGroup = named(new THREE.Group(), 'outputGroup');
  outputGroup.position.set(OX, 0, OZ);
  g.add(outputGroup);
  outputGroup.add(named(mesh(cylGeo('y', 0.07, 1.05, 2.07, 0, 0, 32), steel()), 'outputShaft'));
  const armGeo = merge([plate(stadiumShape(0, 0, 0, -0.69, 0.07), 2.15, 2.21, 24), cylGeo('y', 0.14, 2.07, 2.24, 0, 0, 40)]);
  outputGroup.add(named(mesh(armGeo, matArm), 'servoArm'));
  outputGroup.add(noShadow(named(mesh(boxGeo(-0.012, 0.012, 2.21, 2.214, 0.16, 0.7), matWhite), 'armStripe')));
  outputGroup.add(noShadow(named(mesh(cylGeo('y', 0.055, 2.24, 2.246, 0, 0, 24), matWhite), 'armScrew')));
  const wiperG = named(new THREE.Group(), 'wiperGroup');
  wiperG.add(named(mesh(merge([boxGeo(-0.025, 0.025, 1.075, 1.09, 0, 0.33), boxGeo(-0.025, 0.025, 1.06, 1.075, 0.27, 0.33)]), matYellow), 'wiper'));
  outputGroup.add(wiperG);

  // ═════════════ 각도판과 목표 ═════════════
  const dialG = named(new THREE.Group(), 'angleDialGroup');
  dialG.position.set(OX, 0, OZ);
  g.add(dialG);
  dialG.add(named(mesh(plate(annularSector(0.68, 0.8, (-75 - 90) * DEG, (120 - 90) * DEG), 2.04, 2.07, 64), matDial), 'angleDial'));
  {
    const ticks: THREE.BufferGeometry[] = [];
    for (let a = -60; a <= 60; a += 20) ticks.push(radialBox(a === 0 ? 0.7 : 0.72, 0.79, 0.008, 2.07, 2.073, a));
    dialG.add(noShadow(named(mesh(merge(ticks), matTick), 'dialTicks')));
  }
  const targetGroup = named(new THREE.Group(), 'targetGroup');
  targetGroup.position.set(OX, 0, OZ);
  g.add(targetGroup);
  targetGroup.add(named(mesh(plate(shapeFrom([pl(-0.0125, 0.78), pl(0.0125, 0.78), pl(0.07, 0.94), pl(-0.07, 0.94)]), 2.07, 2.1, 8), matTarget), 'targetMark'));

  // 목표와 지금 사이의 빈틈(노랑 띠): 40칸을 미리 만들고 매 프레임 꼭짓점만 고친다
  const NB = 40;
  interface Band {
    mesh: THREE.Mesh;
    pos: Float32Array;
    geo: THREE.BufferGeometry;
    r0: number;
    r1: number;
    y: number;
  }
  const makeBand = (name: string, mat: THREE.Material, r0: number, r1: number, y: number): Band => {
    const pos = new Float32Array((NB + 1) * 2 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    // 위를 향한 평평한 띠(법선이 없으면 검게 그려진다)
    const nrm = new Float32Array(pos.length);
    for (let i = 0; i < nrm.length; i += 3) nrm[i + 1] = 1;
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    const idx: number[] = [];
    for (let i = 0; i < NB; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2);
    geo.setIndex(idx);
    const m = named(new THREE.Mesh(geo, mat), name);
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = false;
    m.userData.noAO = true;
    setMM(m, { kind: 'flow' });
    m.position.set(OX, 0, OZ);
    g.add(m);
    return { mesh: m, pos, geo, r0, r1, y };
  };
  const bandMat = glow(0xffe14a, 0.9);
  bandMat.side = THREE.DoubleSide;
  // 노란 띠 아래의 가는 짙은 테두리: 노란 기어 위에서도 띠가 구별되게 한다
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x1b1f24, roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
  const bandEdge = makeBand('errorBandEdge', edgeMat, 0.585, 0.675, 2.097);
  const bandMain = makeBand('errorBand', bandMat, 0.6, 0.66, 2.1);
  const bands = [bandEdge, bandMain];

  // ═════════════ 전선 ═════════════
  const wTarget = buildWire('targetWire', BLUE, [[-0.3, 0.2, 1.5], [-0.3, 0.2, 1.1], [-0.3, 0.34, 0.95], [-0.3, 0.34, 0.44], [-0.18, 0.34, 0.44]], true, false);
  const wPowerRed = buildWire('powerWireRed', 0xd8362f, [[-0.2, 0.2, 1.5], [-0.2, 0.2, 1.1], [-0.2, 0.34, 0.95], [-0.2, 0.34, 0.6]], true, true);
  const wPowerBlack = buildWire('powerWireBlack', 0x1b1f24, [[-0.12, 0.2, 1.5], [-0.12, 0.2, 1.1], [-0.12, 0.34, 0.95], [-0.12, 0.34, 0.6]], true, true);
  wireG.add(wTarget.mesh, wPowerRed.mesh, wPowerBlack.mesh);
  const wAngle = buildWire('angleWire', GREEN, [[0.688, 0.92, 0.24], [0.6, 0.92, 0.24], [0.6, 0.34, 0.24], [0.18, 0.34, 0.24]], false, false);
  const wFront = buildWire('motorWireFront', ORANGE, [[-0.18, 0.34, 0.34], [-1.02, 0.34, 0.34], [-1.02, 0.55, 0.34]], false, false);
  const wRear = buildWire('motorWireRear', 0xd8362f, [[-0.18, 0.34, 0.14], [-1.02, 0.34, 0.14], [-1.02, 0.55, 0.14]], false, false);
  innerG.add(wAngle.mesh, wFront.mesh, wRear.mesh);

  // 흐름의 점: 간격 0.14, 빠르기 0.30/초(14초에 30칸). 전선의 앞·위로 조금 올려 보이게 한다
  const DOT_R = 0.026;
  const PITCH = 0.14;
  const DOT_OFF = [0, 0.028, 0.028];
  const makeDots = (name: string, color: number, n: number): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(DOT_R, 12, 8), glow(color, 0.8), n);
    im.name = name;
    im.frustumCulled = false;
    im.castShadow = false;
    im.receiveShadow = false;
    im.userData.noAO = true;
    setMM(im, { kind: 'flow' });
    return im;
  };
  const nOf = (L: number, extra = 0): number => Math.ceil((L + extra) / PITCH) + 3;
  const signalDots = makeDots('signalDots', 0xb6ffc9, nOf(wAngle.L));
  const targetDots = makeDots('targetDots', 0xaed3ff, nOf(wTarget.L));
  const nFront = nOf(wFront.L, 0.06);
  const nRear = nOf(wRear.L, 0.06);
  const motorDots = makeDots('motorDots', 0xffe14a, nFront + nRear);
  innerG.add(signalDots, targetDots, motorDots);
  const dm = new THREE.Matrix4();
  const pt = [0, 0, 0];

  // ═════════════ 화살표 ═════════════
  const handArrow = makeFlat(PURPLE, 'handForce');
  const motorForceArrow = makeFlat(GREEN, 'motorForce');
  const motorPowerArrow = makeFlat(0xffd23a, 'motorPowerArrow');
  g.add(handArrow.grp, motorForceArrow.grp, motorPowerArrow.grp);
  const motorTurn = [makeRound(0xffd23a, 'motorTurnCCW', 0.42, 1), makeRound(0xffd23a, 'motorTurnCW', 0.42, -1)];
  const outputTurn = [makeRound(0xffd23a, 'outputTurnCCW', 0.28, 1), makeRound(0xffd23a, 'outputTurnCW', 0.28, -1)];
  for (const a of motorTurn) {
    a.position.set(MX, 1.65, MZ);
    g.add(a);
  }
  for (const a of outputTurn) {
    a.position.set(OX, 2.36, OZ);
    g.add(a);
  }

  // ═════════════ 지시선이 닿는 자리(보이지 않는 작은 삼각형) ═════════════
  const armStill = named(new THREE.Group(), 'armStill');
  armStill.position.set(OX, 0, OZ);
  g.add(armStill);
  const gearStill = named(new THREE.Group(), 'gearStill');
  innerG.add(gearStill);
  const tipTarget = tip(targetGroup, 'tipTarget', 0, 2.101, 0.86);
  const tipArm = tip(armStill, 'tipArm', 0.06, 2.247, 0.06);
  const tipCase = tip(caseG, 'tipCase', -0.85, 2.041, 0.2);
  const tipWire = tip(wireG, 'tipWire', -0.3, 0.218, 1.3);
  const tipMotor = tip(innerG, 'tipMotor', -1.167, 0.9, 0.577);
  const tipGear = tip(gearStill, 'tipGear', -0.74, 1.532, 0.059);
  const tipRes = tip(innerG, 'tipResistor', 1.338, 1.061, 0.434);
  const tipBoard = tip(innerG, 'tipBoard', 0.2, 0.321, 0.55);
  const tipChip = tip(innerG, 'tipChip', 0, 0.401, 0.3);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = { target: 40, push: 0 };
  const ctl = { target: CTL0.target, push: CTL0.push };
  const mt = new K.ManualTable();
  const cur = K.newSim();
  const sample = (): void => {
    if (manual) mt.at(tm, cur);
    else K.autoAt(tm, cur);
  };
  const PO = pl(OX, OZ);
  const PA2 = pl(A2X, A2Z);
  const PA1 = pl(A1X, A1Z);
  const PM = pl(MX, MZ);
  const gearAngles = { gA2: 0, gA1: 0, gM: 0 };
  const solveGears = (th: number): void => {
    gearAngles.gA2 = meshAngle(PO, K.Z_LARGE, th, PA2, K.Z_SMALL);
    gearAngles.gA1 = meshAngle(PA2, K.Z_LARGE, gearAngles.gA2, PA1, K.Z_SMALL);
    gearAngles.gM = meshAngle(PA1, K.Z_LARGE, gearAngles.gA1, PM, K.Z_SMALL);
  };

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
    show?: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: THREE.Object3D | null, place: (w: THREE.Group) => void, show?: () => boolean, still = false): void => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    const sp = leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target);
    if (still) sp.userData.leaderStill = true;
    w.add(sp);
    w.scale.setScalar(k);
    tagRoot.add(w);
    labs.push({ w, stage: st, place, show });
  };
  const at = (x: number, y: number, z: number) => (w: THREE.Group): void => {
    w.position.set(x, y, z);
  };
  // 힘이 작용하는 점 P = arm(θ, 0.60), y 2.30. tan = (cosθ, 0, −sinθ)
  const handOn = (): boolean => Math.abs(cur.h) > 0.1;
  const holdOn = (): boolean => Math.abs(cur.h) > 0.1 && Math.abs(cur.V) > 0.1;
  const forcePos = (w: THREE.Group, side: number): void => {
    const th = cur.th * DEG;
    const gg = Math.sign(cur.h);
    const tx = Math.cos(th);
    const tz = -Math.sin(th);
    // 설계표는 P ± 0.45~0.50 의 y 2.42. 그 자리는 화살표 꼬리를 가리고 2단계에서 ④ 출력축 이름표의 지시선 끝(중심통 윗면)을 가려서,
    // 팔의 바깥쪽(반지름 방향)으로 0.1 옮기고 y 를 2.5 로 올렸다(모든 자세에서 화면 밖 잘림·이름표 겹침·지시선 끝 가림 0 을 확인)
    w.position.set(OX + 0.7 * Math.sin(th) + side * gg * tx, 2.5, OZ + 0.7 * Math.cos(th) + side * gg * tz);
  };
  const targetLabel = (w: THREE.Group): void => {
    const H = cur.H * DEG;
    w.position.set(Math.min(OX + 1.12 * Math.sin(H), 1.66), 2.1, OZ + 1.12 * Math.cos(H) + 0.12 + 0.1 * Math.max(0, cur.H / 60));
  };
  // 0단계
  addLab(0, '목표 각도', 0.75, tipTarget, targetLabel);
  addLab(0, '출력축과 팔', 0.9, tipArm, at(0.35, 2.6, -0.5));
  addLab(0, '서보 모터 통', 0.95, tipCase, at(-1.1, 2.45, -0.3));
  addLab(0, '신호선과 전기선', 0.9, tipWire, at(-1.2, 0, 1.3));
  addLab(0, '손의 힘', 0.7, null, (w) => forcePos(w, -0.45), handOn);
  // 1단계
  addLab(1, '목표 각도', 0.75, tipTarget, targetLabel);
  addLab(1, '작은 모터', 0.85, tipMotor, at(-1.6, 0.62, 0.95));
  addLab(1, '감속 기어', 0.85, tipGear, at(-0.6, 2.42, -0.6), undefined, true);
  addLab(1, '출력축과 팔', 0.85, tipArm, at(0.95, 2.58, -0.7));
  addLab(1, '각도 재는 부품', 0.85, tipRes, at(1.6, 0.6, 1.0));
  addLab(1, '제어 회로', 0.85, tipBoard, at(0.15, 0, 1.25));
  addLab(1, '손의 힘', 0.7, null, (w) => forcePos(w, -0.45), handOn);
  addLab(1, '버티는 힘', 0.7, null, (w) => forcePos(w, 0.5), holdOn);
  // 2단계
  addLab(2, '① 비교하기', 0.8, tipChip, at(0.35, 0.05, 1.2));
  addLab(2, '② 모터', 0.8, tipMotor, at(-1.55, 1.15, 0.9));
  addLab(2, '③ 감속 기어', 0.8, tipGear, at(-0.6, 2.35, -0.6), undefined, true);
  addLab(2, '④ 출력축', 0.8, tipArm, at(0.8, 2.72, -0.7));
  addLab(2, '⑤ 각도 재기', 0.8, tipRes, at(1.6, 0.75, 1.0));
  addLab(2, '목표 신호', 0.8, tipWire, at(-0.85, 0.05, 1.35));
  addLab(2, '모터에 주는 전기', 0.72, null, at(-1.0, 0.5, 1.0), () => Math.abs(cur.V) > 0.1);
  addLab(2, '손의 힘', 0.7, null, (w) => forcePos(w, -0.45), handOn);

  // ───────────── 그리기 ─────────────
  const frac = (x: number): number => x - Math.floor(x);
  /** 흐름의 점 한 줄: 시작에서 잰 거리 d = phase + PITCH·i. shrink 면 전선 끝에서 크기를 줄이고, 아니면 끝에서 −0.03~L+0.03 안만 보인다(끝은 부품 속) */
  const putDots = (im: THREE.InstancedMesh, w: Wire, base: number, n: number, phase: number, shrink: boolean): void => {
    for (let i = 0; i < n; i++) {
      const d = shrink ? phase + PITCH * i : phase - PITCH + PITCH * i;
      let sc: number;
      if (shrink) sc = d >= w.L ? 0 : Math.min(1, d / 0.07, (w.L - d) / 0.07);
      else sc = d < -0.03 || d > w.L + 0.03 ? 0 : 1;
      sc = Math.max(1e-4, sc);
      wirePoint(w, d, pt);
      dm.makeScale(sc, sc, sc);
      dm.setPosition(pt[0]! + DOT_OFF[0]!, pt[1]! + DOT_OFF[1]!, pt[2]! + DOT_OFF[2]!);
      im.setMatrixAt(base + i, dm);
    }
    im.instanceMatrix.needsUpdate = true;
  };

  const apply = (): void => {
    sample();
    const th = cur.th * DEG;
    const H = cur.H * DEG;
    solveGears(th);
    const st = stage;
    caseG.visible = st === 0;
    cutG.visible = st >= 1;
    // 0단계: 통은 닫혀 있어 속이 보이지 않는다. 받침과 축은 그대로 두고, 기어만 숨긴다(0단계에서 세는 기어는 0)
    const gearsOn = st >= 1;
    motorGroup.visible = gearsOn;
    a1Gear.visible = gearsOn;
    a2Gear.visible = gearsOn;
    outGear.visible = gearsOn;

    outputGroup.rotation.y = th;
    armStill.rotation.y = th;
    outGear.rotation.y = th;
    targetGroup.rotation.y = H;
    a2Gear.rotation.y = gearAngles.gA2;
    a1Gear.rotation.y = gearAngles.gA1;
    motorGroup.rotation.y = gearAngles.gM;

    // 빈틈 띠: θ 에서 H 까지(차이 0.5° 이하는 숨김)
    const gap = cur.H - cur.th;
    const bandOn = Math.abs(gap) > 0.5;
    for (const b of bands) {
      b.mesh.visible = bandOn;
      if (!bandOn) continue;
      for (let i = 0; i <= NB; i++) {
        const a = (cur.th + (gap * i) / NB) * DEG;
        const s = Math.sin(a);
        const c = Math.cos(a);
        b.pos[6 * i] = b.r0 * s;
        b.pos[6 * i + 1] = b.y;
        b.pos[6 * i + 2] = b.r0 * c;
        b.pos[6 * i + 3] = b.r1 * s;
        b.pos[6 * i + 4] = b.y;
        b.pos[6 * i + 5] = b.r1 * c;
      }
      b.geo.attributes.position!.needsUpdate = true;
    }

    // 흐름의 점
    const dotsOn = st >= 1;
    signalDots.visible = dotsOn;
    targetDots.visible = dotsOn;
    motorDots.visible = dotsOn;
    if (dotsOn) {
      const c = K.mod(tm, K.PERIOD);
      const ph = PITCH * frac((c * 30) / K.PERIOD);
      putDots(signalDots, wAngle, 0, signalDots.count, ph, true);
      putDots(targetDots, wTarget, 0, targetDots.count, ph, true);
      const pf = PITCH * frac((0.9 * cur.K) / PITCH);
      const pr = PITCH * frac((-0.9 * cur.K) / PITCH);
      putDots(motorDots, wFront, 0, nFront, pf, false);
      putDots(motorDots, wRear, nFront, nRear, pr, false);
    }

    // 손의 힘과 모터의 힘
    const tx = Math.cos(th);
    const tz = -Math.sin(th);
    const px = OX + 0.6 * Math.sin(th);
    const pz = OZ + 0.6 * Math.cos(th);
    const hOn = Math.abs(cur.h) > 0.02;
    handArrow.grp.visible = hOn;
    const gh = Math.sign(cur.h);
    if (hOn) {
      const len = 0.6 * Math.abs(cur.h);
      const ex = px - 0.07 * gh * tx;
      const ez = pz - 0.07 * gh * tz;
      putFlat(handArrow, ex - gh * tx * len, 2.3, ez - gh * tz * len, th + (gh < 0 ? PI : 0), len);
    }
    const F = K.motorForce(cur.V, cur.w);
    const fOn = st === 1 && hOn && Math.abs(F) > 0.05;
    motorForceArrow.grp.visible = fOn;
    if (fOn) {
      const sF = Math.sign(F);
      const len = 0.6 * Math.abs(F);
      const ex = px + 0.07 * gh * tx;
      const ez = pz + 0.07 * gh * tz;
      putFlat(motorForceArrow, ex - sF * tx * len, 2.3, ez - sF * tz * len, th + (sF < 0 ? PI : 0), len);
    }

    // 2단계: 모터에 주는 전기의 방향, 돌아가는 방향
    const pOn = st === 2 && Math.abs(cur.V) > 0.02;
    motorPowerArrow.grp.visible = pOn;
    if (pOn) {
      const dir = cur.V > 0 ? -1 : 1;
      const len = 0.5 * Math.abs(cur.V);
      putFlat(motorPowerArrow, -0.7 - (dir * len) / 2, 0.46, 0.48, dir > 0 ? 0 : PI, len);
    }
    const moving = st === 2 && Math.abs(cur.w) > 3;
    const sOut = cur.w > 0 ? 1 : -1;
    outputTurn[0]!.visible = moving && sOut > 0;
    outputTurn[1]!.visible = moving && sOut < 0;
    motorTurn[0]!.visible = moving && -sOut > 0;
    motorTurn[1]!.visible = moving && -sOut < 0;

    for (const l of labs) {
      const on = l.stage === st && (l.show === undefined || l.show());
      l.w.visible = on;
      if (on) l.place(l.w);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const f1 = (x: number): string => (Math.abs(x) < 0.05 ? 0 : x).toFixed(1);
  const pc = (x: number): number => Math.round(x) + 0;
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '목표 각도', value: `${pc(cur.H)}°` });
    out.push({ label: '지금 각도', value: `${f1(cur.th)}°` });
    out.push({ label: '목표까지의 차이', value: `${f1(cur.H - cur.th)}°` });
    const vp = Math.abs(100 * cur.V).toFixed(0);
    out.push({ label: '모터에 주는 전기', value: cur.V > 0.01 ? `오른쪽으로 돌리는 전기 ${vp}%` : cur.V < -0.01 ? `왼쪽으로 돌리는 전기 ${vp}%` : `주지 않음 ${vp}%` });
    out.push({ label: '전체 감속비', value: '모터 8바퀴에 출력축 1바퀴' });
    out.push({ label: '손의 힘(모터의 가장 센 힘 = 100%)', value: `${pc(100 * cur.h)}%` });
    if (stage === 1) out.push({ label: '지금 움직임', value: Math.abs(cur.w) < 1 ? '거의 멈춤' : cur.w > 0 ? '오른쪽으로' : '왼쪽으로' });
    const principle = [
      '파란 표시는 목표 각도, 주황 팔은 지금 각도예요. 차이가 크면 모터에 더 센 전기를 주고, 아주 작으면 주지 않아요. 손으로 계속 밀면 작은 차이가 남아 모터가 계속 버틸 수 있어요.',
      '모터의 작은 기어가 세 단의 기어를 차례로 돌려요. 기어를 지날 때마다 느려지고 돌리는 힘은 커져요. 출력축과 저항의 노란 접점은 같은 축이라 각도를 함께 바꿔요.',
      '회로는 목표와 지금 각도의 차이로 모터의 전기 방향과 세기를 정해요. 모터·기어·출력축·저항을 지나 각도를 다시 재고, 새 차이로 또 모터를 움직여요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    let memo1 = '보기 쉽게 세 단의 감속비를 전체 1/8로 줄이고 속도와 차이를 바꿨어요. 기어와 각도 재는 부품은 실제보다 크게 그렸어요. 실제 서보의 감속비와 센서는 제품마다 달라요.';
    if (stage >= 1) memo1 += ' 통의 앞과 위, 기어 선반의 앞오른쪽을 잘랐어요. 위쪽 축 받침은 그리지 않았어요.';
    if (stage === 2) memo1 += ' 선의 점은 신호의 종류와 전기의 방향을 나타내요. 신호의 점은 실제 빠르기가 아니에요.';
    out.push({ label: '메모', value: memo1 });
    let memo2 = '1°보다 작은 차이에는 모터를 움직이지 않는 모형이에요. 손으로 계속 밀면 이 모형에서는 차이가 남아요. 차이를 시간에 따라 더해 조절하는 제품은 남는 차이를 더 줄일 수 있어요.';
    if (stage === 0) memo2 += ' 무한히 도는 서보는 각도가 아니라 방향과 빠르기를 신호로 정해요.';
    out.push({ label: '메모', value: memo2 });
    out.push({ label: '메모', value: '전기가 켜진 팔을 손으로 억지로 크게 돌리면 기어나 모터가 상할 수 있어요. 정해진 범위를 벗어나거나 끝까지 민 채 두지 마세요. 움직이지 않아도 계속 힘을 내면 뜨거워질 수 있어요.' });
    return out;
  };

  const views = [
    { pos: [1.15, 3.95, 4.7] as [number, number, number], target: [0.13, 1.05, 0.15] as [number, number, number] },
    { pos: [0.9, 3.6, 4.75] as [number, number, number], target: [0.13, 1.1, 0.1] as [number, number, number] },
    { pos: [0.75, 3.05, 5.05] as [number, number, number], target: [0.13, 1.1, 0.15] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '목표와 지금', hint: '파란 목표와 주황 팔의 각을 비교하세요. 팔을 밀면 조금 밀린 채 모터가 버텨요.', view: views[0]! },
      { id: 'gears', label: '기어와 부품', hint: '세 단의 기어를 모터부터 차례로 보세요. 출력축의 노란 접점도 저항 위에서 함께 움직여요.', view: views[1]! },
      { id: 'loop', label: '다시 비교하기', hint: '①에서 차이를 알아낸 뒤 ②~⑤를 지나요. 지금 각도가 다시 ①로 돌아오는 것을 보세요.', view: views[2]! }
    ],
    setStage,
    controls: [
      { id: 'target', label: '목표 각도(왼쪽 −, 오른쪽 +)', min: -60, max: 60, step: 10, value: CTL0.target, unit: '°' },
      { id: 'push', label: '손으로 팔을 미는 힘(왼쪽 −, 오른쪽 +, 모터의 가장 센 힘 = 100)', min: -60, max: 60, step: 20, value: CTL0.push, unit: '%' }
    ],
    presets: [
      { label: '왼쪽 60°', values: { target: -60, push: 0 } },
      { label: '가운데', values: { target: 0, push: 0 } },
      { label: '오른쪽 60°', values: { target: 60, push: 0 } },
      { label: '오른쪽으로 밀기', values: { target: 40, push: 60 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'target' && id !== 'push') return;
      const nv = K.clamp(value, -60, 60);
      // 값이 바뀐 때의 θ·θ′·K 를 먼저 구한 다음 H 와 h 를 바꾼다(순서를 거꾸로 하면 팔이나 전기 점이 튄다)
      sample();
      const th0 = cur.th;
      const w0 = cur.w;
      const K0 = cur.K;
      if (!manual) {
        ctl.target = CTL0.target;
        ctl.push = CTL0.push;
        manual = true;
      } else if ((id === 'target' ? ctl.target : ctl.push) === nv) {
        apply();
        return;
      }
      if (id === 'target') ctl.target = nv;
      else ctl.push = nv;
      mt.build(tm, th0, w0, K0, ctl.target, ctl.push / 100);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      ctl.target = CTL0.target;
      ctl.push = CTL0.push;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
