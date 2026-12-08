// 138 웨이퍼 나르는 팔 — 진공 운반실 가운데의 개구리 다리 팔이 웨이퍼를 출입실에서 공정실로, 다시 출입실로 옮긴다.
// 같은 축에 겹친 두 위팔이 반대로 돌면 마름모가 좁아지며 손목이 곧게 뻗고 접히고, 같은 쪽으로 돌면 팔 전체가 방향을 바꾼다.
// 손목에서는 두 앞팔 끝의 같은 크기 기어 둘이 맞물려 칼날이 늘 곧은 길을 향한다.
// 설계표 docs/modern100-sheets/138.md · 식은 kit/k138.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 28 초).
// 조작 칸 둘(모든 단계): 「뻗기」(두 위팔을 반대로) · 「방향」(두 위팔을 같은 쪽으로). 실물처럼 방향을 바꾸기 전에 먼저 접고,
// 문(0°·180°) 쪽이 아니면 벽 때문에 거의 뻗지 않는다(K.manStep). 조작 중 웨이퍼는 그 자리(칼날 위면 칼날과 함께)에 그대로.
// 「자동으로 보기」는 조작에 들어간 시각의 자동 자세로 같은 규칙으로 찾아간 뒤 그 시각부터 자동을 잇는다(튀지 않음).
// 좌표는 세계 좌표. 각 a 의 방향 = (cos a, −sin a) = rotation.y = a 가 로컬 +x 를 보내는 방향. 로봇 축 = 원점.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { circlePath, extrude, lathe, merge, mesh, roundedRect, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k138';

const DEG = K.DEG;
const TAU = Math.PI * 2;
const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 평면 모양(x, y = 세계 z)을 y0 ~ y1 높이의 수평 입체로 */
function prism(shape: THREE.Shape, y0: number, y1: number, segs = 48): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, segs);
  g.rotateX(Math.PI / 2); // 모양 (x, y) → 세계 (x, ·, z = y)
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

const ringP = (rIn: number, rOut: number, y0: number, y1: number): V2[] => [
  [rIn, y0],
  [rOut, y0],
  [rOut, y1],
  [rIn, y1]
];

/** 닫힌 (r, y) 단면을 돌린 몸. half 면 z ≤ 0 반쪽과 z = 0 의 잘린 면(양쪽 두 장) */
function revolve(profile: V2[], half: boolean, segs = 64): { body: THREE.BufferGeometry; cut: THREE.BufferGeometry | null } {
  const closed: V2[] = [...profile, profile[0]!];
  if (!half) return { body: lathe(closed, segs), cut: null };
  // LatheGeometry 는 φ 에서 x = r sinφ, z = r cosφ 이므로 φ π/2 ~ 3π/2 가 z ≤ 0 쪽
  const body = lathe(closed, segs / 2, Math.PI / 2, Math.PI);
  const right = new THREE.ShapeGeometry(shapeFrom(profile.map(([r, y]) => [r, y] as V2)));
  const left = new THREE.ShapeGeometry(shapeFrom(profile.map(([r, y]) => [-r, y] as V2)));
  return { body, cut: merge([right, left]) };
}

/** 네 점으로 된 평평한 면(두 삼각형, 인덱스 있음) */
function quadGeo(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z], 3));
  const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
  g.setAttribute('normal', new THREE.Float32BufferAttribute([n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/** 고리의 한 조각(φ 는 lathe 의 각: x = r sinφ, z = r cosφ)과 양 끝의 옆면 */
function ringSegment(r0: number, r1: number, y0: number, y1: number, phiStart: number, phiLen: number, segs: number): THREE.BufferGeometry {
  const body = lathe([...ringP(r0, r1, y0, y1), [r0, y0]], Math.max(6, Math.round((segs * phiLen) / TAU)), phiStart, phiLen);
  const cap = (phi: number): THREE.BufferGeometry =>
    quadGeo(v3(r0 * Math.sin(phi), y0, r0 * Math.cos(phi)), v3(r1 * Math.sin(phi), y0, r1 * Math.cos(phi)), v3(r1 * Math.sin(phi), y1, r1 * Math.cos(phi)), v3(r0 * Math.sin(phi), y1, r0 * Math.cos(phi)));
  return merge([body, cap(phiStart), cap(phiStart + phiLen)]);
}

/** 양면 도장(속이 보이는 반쪽 회전체·얇은 판) */
const paint2 = (color: number, o: { roughness?: number; metalness?: number } = {}): THREE.MeshPhysicalMaterial => {
  const m = paint(color, o);
  m.side = THREE.DoubleSide;
  return m;
};

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

/** +x 방향 곧은 화살표. 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, len: number): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const l = Math.max(0.01, len - 0.09);
  const barG = new THREE.CylinderGeometry(0.015, 0.015, l, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(l / 2, 0, 0);
  const headG = new THREE.ConeGeometry(0.045, 0.09, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(l + 0.045, 0, 0);
  for (const gg of [barG, headG]) {
    const o = mesh(gg, m);
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    grp.add(o);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 위팔을 따라 도는 굽은 화살표(팔 로컬 틀, 반지름 r, 팔 방향 ±40°). 촉 둘 중 도는 쪽 하나만 보인다 */
interface CArrow {
  grp: THREE.Group;
  /** dir 각이 늘어나는 쪽(+)으로 도는 촉 */
  fwd: THREE.Mesh;
  back: THREE.Mesh;
}
function curvedArrow(name: string, color: number, r: number): CArrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const span = 40 * DEG;
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= 16; k++) {
    const a = -span + (2 * span * k) / 16;
    pts.push(v3(r * Math.cos(a), 0, r * Math.sin(a)));
  }
  const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.014, 8, false), m);
  tube.name = 'arc';
  const head = (s: number): THREE.Mesh => {
    // 로컬 극각 ψ(= 세계 dir 각의 반대로 센다) 끝 s·span 에서 바깥으로 가는 접선
    const e = s * span;
    const t = v3(-s * Math.sin(e), 0, s * Math.cos(e));
    const geo = new THREE.ConeGeometry(0.045, 0.09, 16);
    const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), t);
    geo.applyQuaternion(q);
    geo.translate(r * Math.cos(e), 0, r * Math.sin(e));
    return mesh(geo, m);
  };
  // dir 각이 늘어나는 쪽으로 도는 촉 = 로컬 ψ 가 줄어드는 끝(−span)
  const fwd = head(-1);
  fwd.name = 'headFwd';
  const back = head(1);
  back.name = 'headBack';
  for (const o of [tube, fwd, back]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    grp.add(o);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, fwd, back };
}

// ───────────── 손목 기어가 붙은 앞팔 ─────────────
/** 앞팔 i: 원점 E, +x 쪽 P(0.70, 0). 막대 반폭 .05, E 쪽 끝 둥글게, P 쪽은 이뿌리 원판(r .06)과 부채꼴 이(맞물릴 때 쓰는 이만) 한 몸 */
function forearmGeo(i: 1 | 2): THREE.BufferGeometry {
  const pl = K.gearPlan(i);
  const N = K.GEAR_N;
  const step = TAU / N;
  const rf = K.GEAR_RF;
  const h = 0.05;
  // 이 사이 이골 가운데 각: phase + step/2 + step·k. 부채꼴 가운데 ±45° 를 덮는 바깥쪽 이골 가운데로 자른다
  const gc = (k: number): number => pl.phase + step / 2 + step * k;
  const kLo = Math.floor((pl.mid - Math.PI / 4 - pl.phase - step / 2) / step);
  const kHi = Math.ceil((pl.mid + Math.PI / 4 - pl.phase - step / 2) / step);
  const lo = gc(kLo);
  const hi = gc(kHi);
  const outline = involuteOutline(N, K.GEAR_RA, rf, pl.phase);
  const inside: { a: number; p: V2 }[] = [];
  for (const p of outline) {
    const a = lo + K.mod(Math.atan2(p[1], p[0]) - lo, TAU);
    if (a <= hi) inside.push({ a, p });
  }
  inside.sort((u, v) => u.a - v.a);
  const P: V2 = [K.L, 0];
  const root = (a: number): V2 => [P[0] + rf * Math.cos(a), P[1] + rf * Math.sin(a)];
  const pts: V2[] = [root(lo)];
  for (const q of inside) pts.push([P[0] + q.p[0], P[1] + q.p[1]]);
  pts.push(root(hi));
  // 부채꼴 끝에서 막대 위쪽 변이 원판과 만나는 곳까지 원판 둘레
  const jA = Math.asin(h / rf);
  const jp = Math.PI - jA;
  const jm = Math.PI + jA;
  for (let k = 1; k <= 6; k++) pts.push(root(hi + ((jp - hi) * k) / 6));
  // 막대 한 변 → E 쪽 둥근 끝 → 다른 변
  pts.push([P[0] - Math.sqrt(rf * rf - h * h), h]);
  for (let k = 0; k <= 12; k++) {
    const a = Math.PI / 2 + (Math.PI * k) / 12;
    pts.push([h * Math.cos(a), h * Math.sin(a)]);
  }
  pts.push([P[0] - Math.sqrt(rf * rf - h * h), -h]);
  const endA = lo + TAU;
  for (let k = 0; k <= 8; k++) pts.push(root(jm + ((endA - jm) * k) / 8));
  const shape = shapeFrom(pts);
  shape.holes.push(circlePath(P[0], 0, 0.03));
  shape.holes.push(circlePath(0, 0, 0.03));
  return prism(shape, 0.68, 0.72, 32);
}

interface TagDef {
  stages: number[];
  text: string;
  k: number;
  /** 세계 자리 */
  pos: (p: K.Pose, w: K.WaferState) => [number, number, number];
  target: string | null;
  still?: boolean;
  show?: (r: K.Rates) => boolean;
}

export default function buildD138(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 재질 ─────────────
  const matFloor = paint2(0xc9d1d8);
  const matWall = paint2(0x9aa6b0);
  const matBox = paint2(0xb8c2ca);
  const matHeater = paint(0x56606a);
  matHeater.emissive.set(0xff7a30);
  matHeater.emissiveIntensity = 0;
  const matPin = paint(0x7d8a96);
  const matBase = paint2(0x8a96a0);
  const matLiftMotor = paint2(0x4d5a64);
  const matCarriage = paint2(0x7d8a96);
  const matStator = paint2(0xd9822b, { metalness: 0.4, roughness: 0.35 });
  const matCut = paint2(CUT, { roughness: 0.6 });
  const matRotor1 = paint2(0x2f7fd8);
  const matRotor2 = paint2(0xf08c1e);
  const matShaft = steel();
  matShaft.side = THREE.DoubleSide;
  const matArm1 = paint2(0x2f7fd8);
  const matArm2 = paint2(0xf08c1e);
  const matFore1 = paint2(0x79b8ee);
  const matFore2 = paint2(0xf5b06a);
  const matWrist = paint2(0x7d8a96);
  const matBlade = paint2(0xe8ecef, { roughness: 0.35 });
  const matMark = paint(0xf4f6f8);
  const SILVER = new THREE.Color(0xc9d1d8);
  const PURPLE = new THREE.Color(0x6a5fc1);
  const matWafer = paint(0xc9d1d8, { metalness: 0.5, roughness: 0.3 });
  matWafer.side = THREE.DoubleSide;
  const matGrid = paint(0x8f9ba6, { metalness: 0.3, roughness: 0.5 });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // ───────────── 바닥과 방 ─────────────
  // 운반실 바닥: 원판 r 1.31 에 공정실·출입실 쪽으로 방 폭(z ±.62)만큼 둘레와 방 바닥 사이를 채운 판
  {
    const R = 1.31;
    const W = 0.62;
    const a = Math.asin(W / R);
    const xr = Math.sqrt(R * R - W * W);
    const pts: V2[] = [
      [xr, -W],
      [R, -W],
      [R, W],
      [xr, W]
    ];
    for (let k = 1; k < 40; k++) {
      const t = a + ((Math.PI - 2 * a) * k) / 40;
      pts.push([R * Math.cos(t), R * Math.sin(t)]);
    }
    pts.push([-xr, W], [-R, W], [-R, -W], [-xr, -W]);
    for (let k = 1; k < 40; k++) {
      const t = Math.PI + a + ((Math.PI - 2 * a) * k) / 40;
      pts.push([R * Math.cos(t), R * Math.sin(t)]);
    }
    add(prism(shapeFrom(pts), 0.18, 0.24, 96), matFloor, 'tcFloor');
  }
  // 운반실 벽: 고리 r 1.25~1.31, y .24~1.00. 문틈(슬릿) 둘: 각 0°·180°(±x), 폭 .95, y .60~.98
  const SLIT_A = Math.asin(K.SLIT_HALF / 1.28);
  const wallFull = merge([
    revolve(ringP(1.25, 1.31, 0.24, 0.6), false, 96).body,
    revolve(ringP(1.25, 1.31, 0.98, 1.0), false, 96).body,
    ringSegment(1.25, 1.31, 0.6, 0.98, -(Math.PI / 2 - SLIT_A), Math.PI - 2 * SLIT_A, 96),
    ringSegment(1.25, 1.31, 0.6, 0.98, Math.PI / 2 + SLIT_A, Math.PI - 2 * SLIT_A, 96)
  ]);
  const wallLowHalf = revolve(ringP(1.25, 1.31, 0.24, 0.6), true, 96);
  const wallTopHalf = revolve(ringP(1.25, 1.31, 0.98, 1.0), true, 96);
  const wallHalf = merge([wallLowHalf.body, wallTopHalf.body, ringSegment(1.25, 1.31, 0.6, 0.98, Math.PI / 2 + SLIT_A, Math.PI - 2 * SLIT_A, 96)]);
  const wallCut = merge([wallLowHalf.cut!, wallTopHalf.cut!]);
  const tcWall = add(wallFull, matWall, 'tcWall');
  const tcWallHalf = add(wallHalf, matWall, 'tcWallHalf');
  const tcWallCut = add(wallCut, matCut, 'tcWallCut');

  // 공정실(+x)과 출입실(−x): 바닥, 뒤벽(x 2.09~2.15), 옆벽(두께 .06, 운반실 벽 가까이까지), 앞벽(x 1.31~1.35, 문틈과 같은 구멍)
  const roomGeo = (s: number): THREE.BufferGeometry => {
    const bx = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => (s > 0 ? boxGeo(x0, x1, y0, y1, z0, z1) : boxGeo(-x1, -x0, y0, y1, z0, z1));
    return merge([
      bx(1.31, 2.15, 0.18, 0.24, -0.62, 0.62),
      bx(2.09, 2.15, 0.24, 1.0, -0.56, 0.56),
      bx(1.19, 2.15, 0.24, 1.0, 0.56, 0.62),
      bx(1.19, 2.15, 0.24, 1.0, -0.62, -0.56),
      bx(1.31, 1.35, 0.24, 0.6, -0.56, 0.56),
      bx(1.31, 1.35, 0.98, 1.0, -0.56, 0.56),
      bx(1.31, 1.35, 0.6, 0.98, 0.475, 0.56),
      bx(1.31, 1.35, 0.6, 0.98, -0.56, -0.475)
    ]);
  };
  add(roomGeo(1), matBox, 'pcBox');
  add(roomGeo(-1), matBox, 'llBox');

  // 받침 핀: 방마다 넷, 방 가운데(±1.60, 0)에서 (±.20 x, ±.26 z), r .02, y .24~.795
  const PIN_DX = 0.2;
  const PIN_DZ = 0.26;
  {
    const pins: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) for (const dx of [-PIN_DX, PIN_DX]) for (const dz of [-PIN_DZ, PIN_DZ]) pins.push(cylGeo('y', 0.02, 0.24, K.PIN_TOP, s * K.ROOM_X + dx, dz, 12));
    add(merge(pins), matPin, 'liftPins');
  }
  // 가열판: 공정실 바닥 위 판(y .24~.26), 받침 핀이 지나는 구멍 넷
  {
    const shape = roundedRect(1.355, -0.4, 2.08, 0.4, 0.06);
    for (const dx of [-PIN_DX, PIN_DX]) for (const dz of [-PIN_DZ, PIN_DZ]) shape.holes.push(circlePath(K.ROOM_X + dx, dz, 0.03));
    add(prism(shape, 0.24, 0.26, 24), matHeater, 'heater');
  }

  // ───────────── 로봇 받침(고정)과 오르내림 모터 ─────────────
  const baseFull = merge([revolve(ringP(0.26, 0.3, 0.245, 0.46), false, 64).body, revolve(ringP(0, 0.3, 0.24, 0.245), false, 64).body]);
  const baseRingH = revolve(ringP(0.26, 0.3, 0.245, 0.46), true, 64);
  const basePlateH = revolve(ringP(0, 0.3, 0.24, 0.245), true, 64);
  const liftH = revolve(ringP(0, 0.1, 0.245, 0.27), true, 48);
  const baseFullM = add(baseFull, matBase, 'robotBase');
  const baseHalfM = add(merge([baseRingH.body, basePlateH.body]), matBase, 'robotBaseHalf');
  const liftFullM = add(revolve(ringP(0, 0.1, 0.245, 0.27), false, 48).body, matLiftMotor, 'liftMotor');
  const liftHalfM = add(liftH.body, matLiftMotor, 'liftMotorHalf');
  const baseCut = add(merge([baseRingH.cut!, basePlateH.cut!, liftH.cut!]), matCut, 'robotBaseCut');
  // 오르내림 나사: 모터 윗면에서 운반대 바닥까지(길이는 ζ 에 따라 늘어남)
  const screwGeo = cylGeo('y', 0.02, 0, 1, 0, 0, 16);
  const screw = add(screwGeo, matShaft, 'liftScrew');
  screw.position.y = 0.27;

  // ───────────── 운반대(ζ 만큼 오르내림): 팔 전체가 이 그룹 속 ─────────────
  const robotG = named(new THREE.Group(), 'robotG');
  g.add(robotG);
  // 운반대 통(바닥 판 y .29~.30 + 둘레 r .235~.24, y .30~.46)과 두 모터의 고정자(구리 고리)
  const carFullG = merge([revolve(ringP(0, 0.24, 0.29, 0.3), false, 64).body, revolve(ringP(0.235, 0.24, 0.3, 0.46), false, 64).body]);
  const carPlateH = revolve(ringP(0, 0.24, 0.29, 0.3), true, 64);
  const carWallH = revolve(ringP(0.235, 0.24, 0.3, 0.46), true, 64);
  const st1F = revolve(ringP(0.18, 0.235, 0.3, 0.36), false, 64).body;
  const st2F = revolve(ringP(0.18, 0.235, 0.38, 0.44), false, 64).body;
  const st1H = revolve(ringP(0.18, 0.235, 0.3, 0.36), true, 64);
  const st2H = revolve(ringP(0.18, 0.235, 0.38, 0.44), true, 64);
  const carFull = add(carFullG, matCarriage, 'carriage', robotG);
  const carHalf = add(merge([carPlateH.body, carWallH.body]), matCarriage, 'carriageHalf', robotG);
  const statorFull = add(merge([st1F, st2F]), matStator, 'motorStators', robotG);
  const statorHalf = add(merge([st1H.body, st2H.body]), matStator, 'motorStatorsHalf', robotG);
  const motorCut = add(merge([carPlateH.cut!, carWallH.cut!, st1H.cut!, st2H.cut!]), matCut, 'carriageCut', robotG);

  // 위팔 1(안쪽 축, 파랑): 로컬 +x 가 팔 방향. 회전 φ1
  const arm1G = named(new THREE.Group(), 'arm1G');
  robotG.add(arm1G);
  // 위팔 2(바깥 축, 주황): 회전 φ2
  const arm2G = named(new THREE.Group(), 'arm2G');
  robotG.add(arm2G);

  const rodShape = (x0: number, x1: number, w0: number, w1: number): THREE.Shape => {
    // 폭 w0 → w1 로 좁아지고 x1 끝이 둥근 막대(위에서 본 모양, shape y = 세계 z)
    const pts: V2[] = [[x0, -w0 / 2]];
    pts.push([x1, -w1 / 2]);
    for (let k = 1; k < 12; k++) {
      const a = -Math.PI / 2 + (Math.PI * k) / 12;
      pts.push([x1 + (w1 / 2) * Math.cos(a), (w1 / 2) * Math.sin(a)]);
    }
    pts.push([x1, w1 / 2], [x0, w0 / 2]);
    return shapeFrom(pts);
  };
  const elbowTop = (): THREE.BufferGeometry[] => [
    cylGeo('y', 0.025, 0.68, 0.725, K.L, 0, 16),
    cylGeo('y', 0.04, 0.72, 0.74, K.L, 0, 20)
  ];
  // 위팔 1: 깃(r .14, y .585~.66)·막대(y .60~.66)·팔꿈치 핀(r .045 y .66~.68 + 앞팔을 꿰는 핀과 머리)
  add(
    merge([cylGeo('y', 0.14, 0.585, 0.66, 0, 0, 40), prism(rodShape(0.1, K.L, 0.14, 0.1), 0.6, 0.66, 24), cylGeo('y', 0.045, 0.66, 0.68, K.L, 0, 20), ...elbowTop()]),
    matArm1,
    'arm1',
    arm1G
  );
  add(cylGeo('y', 0.05, 0.3, 0.6, 0, 0, 24), matShaft, 'innerShaft', arm1G);
  add(revolve(ringP(0.05, 0.17, 0.3, 0.36), false, 48).body, matRotor1, 'motor1Rotor', arm1G);
  add(boxGeo(0.165, 0.178, 0.31, 0.35, -0.02, 0.02), matMark, 'motor1Mark', arm1G);
  // 위팔 2: 깃(고리 r .09~.22, y .465~.58)·막대(y .50~.56)·팔꿈치 기둥(r .045 y .56~.68) + 핀과 머리
  add(
    merge([revolve(ringP(0.09, 0.22, 0.465, 0.58), false, 64).body, prism(rodShape(0.12, K.L, 0.14, 0.1), 0.5, 0.56, 24), cylGeo('y', 0.045, 0.56, 0.68, K.L, 0, 20), ...elbowTop()]),
    matArm2,
    'arm2',
    arm2G
  );
  add(revolve(ringP(0.09, 0.12, 0.38, 0.465), false, 48).body, matShaft, 'outerShaft', arm2G);
  add(revolve(ringP(0.12, 0.17, 0.38, 0.44), false, 48).body, matRotor2, 'motor2Rotor', arm2G);
  add(boxGeo(0.165, 0.178, 0.39, 0.43, -0.02, 0.02), matMark, 'motor2Mark', arm2G);

  // 앞팔(E 에서 P 까지, 손목 기어 한 몸)
  const fore1G = named(new THREE.Group(), 'fore1G');
  const fore2G = named(new THREE.Group(), 'fore2G');
  robotG.add(fore1G, fore2G);
  add(forearmGeo(1), matFore1, 'forearm1', fore1G);
  add(forearmGeo(2), matFore2, 'forearm2', fore2G);

  // 손목판·핀·칼날(손목 W 에 두고 rotation.y = θ, 로컬 +x 가 θ 방향)
  const wristG = named(new THREE.Group(), 'wristG');
  robotG.add(wristG);
  // 손목판은 앞팔 기어 아래(y .635~.675)에 두어 맞물린 기어가 위에서 보인다. 핀은 판에서 올라와 앞팔 기어의 구멍을 지나 머리로 눌러 준다.
  add(
    merge([
      boxGeo(-0.1, 0.3, 0.635, 0.675, -0.12, 0.12),
      cylGeo('y', 0.025, 0.635, 0.725, 0, -K.D, 16),
      cylGeo('y', 0.025, 0.635, 0.725, 0, K.D, 16),
      cylGeo('y', 0.04, 0.72, 0.74, 0, -K.D, 20),
      cylGeo('y', 0.04, 0.72, 0.74, 0, K.D, 20)
    ]),
    matWrist,
    'wristPlate',
    wristG
  );
  // 칼날: 손목판 앞끝(x .20~.30)에서 올라온 받침 덩어리 + 갈래 둘(웨이퍼를 받친다)
  add(
    merge([boxGeo(0.2, 0.3, 0.675, 0.785, -0.15, 0.15), boxGeo(0.3, 0.75, 0.765, 0.785, 0.06, 0.15), boxGeo(0.3, 0.75, 0.765, 0.785, -0.15, -0.06)]),
    matBlade,
    'blade',
    wristG
  );

  // ───────────── 웨이퍼(지름 .80, 두께 .01) ─────────────
  const waferG = named(new THREE.Group(), 'waferG');
  g.add(waferG);
  {
    // 가장자리에 작은 홈(노치)을 낸 원판. 로컬 +x 가 팔 쪽 θ 방향의 끝
    const pts: V2[] = [];
    const R = K.WAFER_R;
    const n = 96;
    const nh = 4 * DEG;
    for (let k = 0; k <= n; k++) {
      const a = nh + ((TAU - 2 * nh) * k) / n;
      pts.push([R * Math.cos(a), R * Math.sin(a)]);
    }
    pts.push([R - 0.025, 0]);
    add(prism(shapeFrom(pts), -K.WAFER_T / 2, K.WAFER_T / 2, 96), matWafer, 'wafer', waferG);
    // 결 무늬: 가는 격자(웨이퍼 윗면 위로 .001)
    const lines: THREE.BufferGeometry[] = [];
    for (const o of [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3]) {
      const half = Math.sqrt(R * R - o * o) - 0.03;
      lines.push(boxGeo(-half, half, K.WAFER_T / 2, K.WAFER_T / 2 + 0.001, o - 0.002, o + 0.002));
      lines.push(boxGeo(o - 0.002, o + 0.002, K.WAFER_T / 2, K.WAFER_T / 2 + 0.001, -half, half));
    }
    const grid = add(merge(lines), matGrid, 'waferGrid', waferG);
    grid.castShadow = false;
    grid.userData.noAO = true;
  }

  // ───────────── 화살표(2단계) ─────────────
  const arrow1 = curvedArrow('armArrow1', 0x59a8ff, 0.25);
  arrow1.grp.position.y = 0.7;
  arm1G.add(arrow1.grp);
  const arrow2 = curvedArrow('armArrow2', 0xff9a2e, 0.33);
  arrow2.grp.position.y = 0.62;
  arm2G.add(arrow2.grp);
  const wristArrow = makeArrow('wristArrow', 0x2fae5a, 0.25);
  g.add(wristArrow);

  // ───────────── 지시선 끝(보이지 않는 작은 삼각형) ─────────────
  tipMesh('tipWall', g, -0.65, 1.0, 1.09);
  tipMesh('tipProc', g, 1.75, 1.0, 0.59);
  tipMesh('tipLoad', g, -1.75, 1.0, 0.59);
  tipMesh('tipArm1', arm1G, 0.4, 0.66, 0);
  tipMesh('tipArm2', arm2G, 0.4, 0.56, 0);
  tipMesh('tipWafer', waferG, 0.2, K.WAFER_T / 2 + 0.001, 0.3);
  tipMesh('tipMotor1', robotG, 0.208, 0.33, 0.001);
  tipMesh('tipMotor2', robotG, 0.208, 0.41, 0.001);
  tipMesh('tipLift', g, 0.07, 0.2575, 0.001);
  // 1단계 위팔 이름표는 도는 막대 대신 축의 깃을 가리킨다(깃은 둥글어 어느 각에서도 같은 자리)
  tipMesh('tipCollar1', robotG, 0, 0.661, 0);
  tipMesh('tipCollar2', robotG, 0.13, 0.581, 0.12);
  tipMesh('tipWrist', wristG, -0.085, 0.675, 0);
  {
    // 앞팔 1 기어 윗면(부채꼴 가운데, 피치원 위)
    const mid = K.gearPlan(1).mid;
    tipMesh('tipGear1', fore1G, K.L + 0.085 * Math.cos(mid), 0.72, 0.085 * Math.sin(mid));
  }
  tipMesh('tipPin2', wristG, 0, 0.74, K.D);
  tipMesh('tipBlade', wristG, 0.5, 0.785, 0.105);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const e1 = (p: K.Pose, dx: number, dy: number, dz: number): [number, number, number] => [p.e1[0] + dx, dy + p.zeta, p.e1[1] + dz];
  const midArm = (p: K.Pose, i: 1 | 2): V2 => {
    const e = i === 1 ? p.e1 : p.e2;
    return [e[0] * 0.5, e[1] * 0.5];
  };
  const TAGS: TagDef[] = [
    { stages: [0], text: '운반실(진공)', k: 0.62, pos: () => [-0.55, 1.35, 1.2], target: 'tipWall' },
    { stages: [0], text: '공정실', k: 0.62, pos: () => [1.5, 1.35, 0.95], target: 'tipProc' },
    { stages: [0], text: '출입실', k: 0.62, pos: () => [-1.5, 1.35, 0.95], target: 'tipLoad' },
    { stages: [0], text: '개구리 다리 팔', k: 0.6, pos: (p) => e1(p, 0.1, 0.55, 0.35), target: 'tipArm1' },
    { stages: [0], text: '웨이퍼', k: 0.58, pos: (_p, w) => [w.x + 0.25, w.y + 0.45, w.z + 0.45], target: 'tipWafer' },
    { stages: [1], text: '모터 1(안쪽 축)', k: 0.3, pos: (p) => [0.52, 0.31 + p.zeta, 0.1], target: 'tipMotor1' },
    { stages: [1], text: '모터 2(바깥 축)', k: 0.3, pos: (p) => [0.52, 0.47 + p.zeta, 0.1], target: 'tipMotor2' },
    { stages: [1], text: '오르내림 모터', k: 0.3, pos: () => [0.42, 0.12, 0.32], target: 'tipLift' },
    { stages: [1], text: '위팔 1(파랑)', k: 0.3, pos: (p) => [-0.15, 0.86 + p.zeta, 0.25], target: 'tipCollar1' },
    { stages: [1], text: '위팔 2(주황)', k: 0.3, pos: (p) => [0.42, 0.68 + p.zeta, 0.3], target: 'tipCollar2' },
    {
      stages: [2],
      text: '위팔 1',
      k: 0.5,
      pos: (p) => {
        const m = midArm(p, 1);
        return [m[0], 0.25 + 0.7 + p.zeta, m[1] + 0.25];
      },
      target: 'tipArm1'
    },
    {
      stages: [2],
      text: '위팔 2',
      k: 0.5,
      pos: (p) => {
        const m = midArm(p, 2);
        return [m[0], 0.25 + 0.7 + p.zeta, m[1] + 0.25];
      },
      target: 'tipArm2'
    },
    { stages: [2], text: '손목과 칼날', k: 0.5, pos: (p) => [p.w[0], 0.3 + 0.77 + p.zeta, p.w[1] + 0.45], target: 'tipWrist' },
    { stages: [2], text: '반대로 돎 → 뻗기·접기', k: 0.48, pos: () => [-1.1, 0.7, 1.05], target: null, show: (r) => Math.abs(r.dgam) > 5 * DEG },
    { stages: [2], text: '같이 돎 → 방향 바꾸기', k: 0.48, pos: () => [1.1, 0.7, 1.05], target: null, show: (r) => Math.abs(r.dth) > 5 * DEG },
    // 3단계는 거의 위에서 내려다본다. 이름표는 손목에서 화면 아래(+z)·옆으로 떼어 기어를 덮지 않게 한다
    { stages: [3], text: '손목 기어 둘', k: 0.22, pos: (p) => [p.w[0] - 0.24, 0.78 + p.zeta, p.w[1] + 0.26], target: 'tipGear1' },
    { stages: [3], text: '손목 핀', k: 0.22, pos: (p) => [p.w[0] + 0.2, 0.8 + p.zeta, p.w[1] - 0.24], target: 'tipPin2' },
    {
      stages: [3],
      text: '칼날',
      k: 0.22,
      pos: (p) => {
        const d = K.dir(p.th);
        return [p.w[0] + 0.5 * d[0], 0.82 + p.zeta, p.w[1] + 0.5 * d[1] + 0.24];
      },
      target: 'tipBlade'
    }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    // 지시선 없는 이름표: 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const cur = { pose: K.poseAt(0), rates: K.ratesAt(0), wafer: K.waferAt(0) };
  const fp: [number, number, number] = [0, 0, 0];

  // ───────────── 조작 상태 ─────────────
  // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 뒤 250ms 가 지나면 정지로 본다(그때 조작은 바로 목표 자세로)
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let manual = false;
  /** 자동으로 돌아가는 중: 조작에 들어간 시각 tE 의 자동 자세로 찾아간 뒤 그 시각부터 자동을 잇는다(tm 은 조작 동안 멈춰 있다) */
  let returning = false;
  const ms: K.ManState = { lam: 0, th: Math.PI, zeta: 0 };
  const ctl = { reach: 0, turn: 180 };
  /** 조작에 들어갈 때의 웨이퍼(조작 중에는 오르내리지 않아 뜨거나 놓지 않는다 — 그대로 둔다) */
  const frozen = { onBlade: false, room: -1, mix: 0, heat: 0 };
  let act: K.ManAct = 'hold';
  const mrate = { dlam: 0, dth: 0 };

  const enterManual = (): void => {
    if (!manual) {
      const p = K.poseAt(tm);
      const w = K.waferAt(tm, p);
      ms.lam = p.lam;
      ms.th = p.th;
      ms.zeta = p.zeta;
      frozen.onBlade = w.onBlade;
      frozen.room = w.room;
      frozen.mix = w.mix;
      frozen.heat = w.heat;
      manual = true;
    }
    returning = false;
  };
  /** 지금 조작이 가려는 자리 */
  const manTarget = (): [number, number, number] => {
    if (returning) {
      const a = K.poseAt(tm);
      // 조작에서 방향이 360° 쪽에 있으면 같은 방향의 값으로 찾아간다
      const th = a.th + TAU * Math.round((ms.th - a.th) / TAU);
      return [a.lam, th, a.zeta];
    }
    return [ctl.reach / 100, ctl.turn * DEG, frozen.onBlade ? K.LIFT : 0];
  };
  const manStep = (dt: number): void => {
    const [lt, tt, zt] = manTarget();
    const l0 = ms.lam;
    const t0 = ms.th;
    act = K.manStep(ms, lt, tt, zt, dt);
    mrate.dlam = dt > 0 ? (ms.lam - l0) / dt : 0;
    mrate.dth = dt > 0 ? (ms.th - t0) / dt : 0;
    if (returning && ms.lam === lt && ms.th === tt && ms.zeta === zt) {
      manual = false; // 자동 자세에 닿았다 — 여기서부터 시각만의 식
      returning = false;
    }
  };

  const apply = (): void => {
    let p: K.Pose;
    let r: K.Rates;
    let w: K.WaferState;
    if (manual) {
      p = K.poseOf(ms.lam, ms.th, ms.zeta);
      r = stopped() ? K.ratesOfMan(ms.lam, 0, 0) : K.ratesOfMan(ms.lam, mrate.dlam, mrate.dth);
      if (frozen.onBlade) {
        const d = K.dir(p.th);
        w = { x: p.w[0] + 0.4 * d[0], y: K.BLADE_TOP + p.zeta + K.WAFER_T / 2, z: p.w[1] + 0.4 * d[1], onBlade: true, room: frozen.room, mix: frozen.mix, heat: frozen.heat };
      } else w = { x: frozen.room * K.ROOM_X, y: K.WAFER_Y_PIN, z: 0, onBlade: false, room: frozen.room, mix: frozen.mix, heat: frozen.heat };
    } else {
      p = K.poseAt(tm);
      r = K.ratesAt(tm);
      w = K.waferAt(tm, p);
    }
    cur.pose = p;
    cur.rates = r;
    cur.wafer = w;

    robotG.position.y = p.zeta;
    arm1G.rotation.y = p.phi1;
    arm2G.rotation.y = p.phi2;
    fore1G.position.set(p.e1[0], 0, p.e1[1]);
    fore1G.rotation.y = p.a1;
    fore2G.position.set(p.e2[0], 0, p.e2[1]);
    fore2G.rotation.y = p.a2;
    wristG.position.set(p.w[0], 0, p.w[1]);
    wristG.rotation.y = p.th;
    screw.scale.y = 0.02 + p.zeta;

    // 웨이퍼: 칼날 위에서는 팔과 함께, 핀 위에서는 방의 자리(칼날 위 방향과 같게 놓여 옮겨 붙을 때 튀지 않는다)
    waferG.position.set(w.x, w.y, w.z);
    waferG.rotation.y = w.onBlade ? p.th : w.room < 0 ? Math.PI : 0;
    matWafer.color.copy(SILVER).lerp(PURPLE, w.mix);
    matHeater.emissiveIntensity = 1.6 * w.heat;

    // 4단계(손목 기어)에서는 웨이퍼가 기어 위를 덮으므로 치운다
    waferG.visible = stage !== 3;

    // 1단계: 운반실 벽·로봇 받침 통·운반대의 앞쪽 반(z > 0)을 자른다
    const cut = stage === 1;
    tcWall.visible = !cut;
    tcWallHalf.visible = cut;
    tcWallCut.visible = cut;
    baseFullM.visible = !cut;
    baseHalfM.visible = cut;
    liftFullM.visible = !cut;
    liftHalfM.visible = cut;
    baseCut.visible = cut;
    carFull.visible = !cut;
    carHalf.visible = cut;
    statorFull.visible = !cut;
    statorHalf.visible = cut;
    motorCut.visible = cut;

    // 화살표(2단계)
    const s2 = stage === 2;
    const show1 = s2 && Math.abs(r.dphi1) >= 0.05;
    const show2 = s2 && Math.abs(r.dphi2) >= 0.05;
    arrow1.grp.visible = show1;
    arrow2.grp.visible = show2;
    arrow1.fwd.visible = r.dphi1 > 0;
    arrow1.back.visible = r.dphi1 <= 0;
    arrow2.fwd.visible = r.dphi2 > 0;
    arrow2.back.visible = r.dphi2 <= 0;
    const showW = s2 && Math.abs(r.dr) > 0.05;
    wristArrow.visible = showW;
    if (showW) {
      const d = K.dir(p.th);
      wristArrow.position.set(p.w[0] + 0.15 * d[0], 0.86 + p.zeta, p.w[1] + 0.15 * d[1]);
      wristArrow.rotation.y = r.dr > 0 ? p.th : p.th + Math.PI;
    }

    // 이름표
    for (const { w: wrap, def } of wraps) {
      const pos = def.pos(p, w);
      wrap.position.set(pos[0], pos[1], pos[2]);
      wrap.visible = def.stages.includes(stage) && (def.show === undefined || def.show(r));
    }

    fp[0] = p.w[0];
    fp[1] = 0;
    fp[2] = p.w[1];
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const deg = (a: number): number => Math.round(K.mod(a / DEG, 360)) % 360;
  const phaseText = (): string => {
    const p = cur.pose;
    if (manual) {
      if (returning) return '자동 움직임으로 돌아가는 중';
      if (stopped()) return '조종: 멈춤';
      if (act === 'foldFirst') return '조종: 돌기 전에 먼저 접음';
      if (act === 'turn') return '조종: 접은 채 방향을 바꿈';
      if (act === 'reach') return mrate.dlam > 0 ? '조종: 뻗음' : '조종: 접음';
      if (act === 'lift') return '조종: 높이를 맞춤';
      return '조종: 멈춤';
    }
    const O = p.k === 0 ? '출입실' : '공정실';
    const Dn = p.k === 0 ? '공정실' : '출입실';
    const c = p.c;
    if (c < 2.2) return `${O}로 뻗음`;
    if (c < 2.8) return '웨이퍼를 뜸';
    if (c < 5) return '접음';
    if (c < 7.6) return '방향을 바꿈';
    if (c < 9.8) return `${Dn}로 뻗음`;
    if (c < 10.4) return '웨이퍼를 놓음';
    if (p.k === 0) {
      if (c < 12.6) return '접음 (공정실은 공정 중)';
      if (c <= 13.6) return '공정 중';
      return '기다림';
    }
    return c < 12.6 ? '접음' : '기다림';
  };
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const p = cur.pose;
    out.push({ label: '지금', value: phaseText() });
    out.push({ label: '위팔 1 의 각', value: `${deg(p.phi1)}°` });
    out.push({ label: '위팔 2 의 각', value: `${deg(p.phi2)}°` });
    out.push({ label: '두 위팔 사이', value: `${(2 * p.gam / DEG).toFixed(0)}°` });
    out.push({ label: '손목까지', value: p.r.toFixed(2) });
    out.push({ label: '팔의 방향', value: `${deg(p.th)}°` });
    if (manual && !returning) {
      const w = cur.wafer;
      out.push({ label: '웨이퍼', value: w.onBlade ? '칼날 위에 얹혀 팔과 함께 움직여요' : `${w.room < 0 ? '출입실' : '공정실'} 받침 핀 위에 그대로 있어요` });
      if (!K.isDoor(ctl.turn * DEG) && ctl.reach / 100 > K.LAM_SAFE) out.push({ label: '뻗기 막힘', value: '팔이 문(0°·180°) 쪽을 보지 않아 더 뻗으면 벽에 부딪혀요. 방향을 문 쪽으로 돌리면 뻗어요.' });
      out.push({ label: '메모', value: '방향을 바꿀 때는 늘 먼저 접어요. 뻗은 채 돌면 칼날과 웨이퍼가 벽에 부딪혀요. 조종할 때는 팔이 오르내리지 않아 웨이퍼를 뜨거나 놓지 않아요(칼날은 핀 위 웨이퍼 밑 틈으로 드나들어요). 뜨고 놓는 것은 「자동으로 보기」에서 보세요.' });
    }
    const principle = [
      '진공 방 가운데의 팔이 웨이퍼를 방에서 방으로 옮겨요. 사람 손이 닿지 않아 먼지가 묻지 않아요.',
      '모터 둘이 같은 축에 겹쳐 있어 위팔 둘을 따로 돌릴 수 있어요.',
      '두 위팔이 반대로 돌면 마름모가 좁아지며 손목이 곧게 나가요. 같은 쪽으로 돌면 모양은 그대로이고 방향만 바뀌어요.',
      '크기가 같은 두 기어가 맞물려 두 앞팔이 똑같은 각으로 기울어요. 그래서 손목판이 비틀리지 않아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '뚜껑, 방 사이의 문, 진공 펌프, 모터 축을 진공과 나누는 장치, 전선을 뺐어요. 아주 느리게 움직이고, 웨이퍼 두께와 오르내림을 크게 그렸어요. 손목 기어는 이를 줄여 크게 그렸어요.' });
    out.push({ label: '메모', value: '가열판의 주황빛은 뜨거움이고, 웨이퍼의 보랏빛은 공정이 끝났다는 표시예요(실제 색이 아니에요). 되풀이하려고 출입실로 돌아온 웨이퍼는 처음 색으로 되돌려요.' });
    if (stage === 1) out.push({ label: '메모', value: '속이 보이게 운반실 벽과 로봇 받침 통, 운반대의 앞쪽 반을 잘라 냈어요(잘린 면은 살구색). 파란 위팔은 안쪽 축이, 주황 위팔은 바깥 축이 돌려요. 하얀 표시는 도는 모터 몸통의 위치예요.' });
    if (stage === 2) out.push({ label: '메모', value: '파란 굽은 화살표는 위팔 1, 주황 굽은 화살표는 위팔 2 가 도는 쪽, 초록 곧은 화살표는 손목이 가는 쪽이에요.' });
    if (stage === 3) out.push({ label: '메모', value: '카메라가 손목을 따라가요. 웨이퍼는 기어가 보이도록 숨겼어요. 두 기어는 크기가 같고 서로 반 칸 어긋나게 맞물려 있어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '웨이퍼 옮기기', hint: '팔이 출입실에서 웨이퍼를 떠서 반 바퀴 돌아 공정실에 놓아요. 팔이 곧게 뻗고 접히는 것을 보세요.', view: { pos: [0, 4.0, 3.6], target: [0, 0.5, 0.15] } },
      { id: 'motors', label: '두 모터', hint: '같은 축에 모터 둘이 겹쳐 있어요. 안쪽 축은 파란 위팔, 바깥 축은 주황 위팔을 돌려요.', view: { pos: [0.6, 0.8, 1.05], target: [0, 0.42, 0] } },
      { id: 'top', label: '위에서 본 마름모', hint: '두 위팔이 반대로 돌면 뻗거나 접히고, 같은 쪽으로 돌면 팔 전체가 방향을 바꿔요.', view: { pos: [0, 4.1, 0.35], target: [0, 0.6, 0] } },
      { id: 'wrist', label: '손목 기어', hint: '앞팔 끝의 두 기어가 맞물려 있어 두 앞팔이 늘 똑같이 기울고, 칼날은 곧게 나가요.', view: { pos: [0.05, 1.45, 0.45], target: [0, 0.7, 0] } }
    ],
    setStage,
    notes,
    followPoint: () => (stage === 3 ? fp : null),
    controls: [
      { id: 'reach', label: '뻗기 (손목을 내밀기)', min: 0, max: 100, step: 5, value: 0, unit: '%' },
      { id: 'turn', label: '방향 (공정실 0° · 출입실 180°)', min: 0, max: 360, step: 15, value: 180, unit: '°' }
    ],
    presets: [
      { label: '출입실로 뻗기', values: { turn: 180, reach: 100 } },
      { label: '공정실로 뻗기', values: { turn: 0, reach: 100 } },
      { label: '접기', values: { reach: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id === 'reach') ctl.reach = K.clamp(v, 0, 100);
      else if (id === 'turn') ctl.turn = K.clamp(v, 0, 360);
      else return;
      enterManual();
      if (stopped()) {
        const [lt, tt, zt] = manTarget();
        const f = K.manFinal(lt, tt, zt);
        ms.lam = f.lam;
        ms.th = f.th;
        ms.zeta = f.zeta;
        act = 'hold';
        mrate.dlam = 0;
        mrate.dth = 0;
      }
      apply();
    },
    resetControls(): void {
      ctl.reach = 0;
      ctl.turn = 180;
      if (!manual || returning) return;
      if (stopped()) manual = false; // 정지 중이면 조작에 들어간 시각의 자동 자세로 바로
      else returning = true;
      apply();
    },
    isManual: () => manual && !returning,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      if (manual) manStep(Math.max(0, dt * speed));
      else tm += dt * speed;
      apply();
    },
    view: { pos: [0, 4.0, 3.6], target: [0, 0.5, 0.15] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
