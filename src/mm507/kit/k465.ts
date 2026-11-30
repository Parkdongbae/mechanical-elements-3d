// 465 시소식 펌프 한 쌍 전용 키트 — 닫힌 식 운동(state465)·물 점(dots465)·사람(person465 / posePerson465)·펌프 통(pump465)·화살표(flowArrow465)
// 설계표 docs/mm507-sheets/465.md 의 치수·식 그대로. 막대 각 θ(t) 하나만 입력, 나머지는 모두 t 만의 닫힌 식.
import * as THREE from 'three';
import { brass, glass, paint, steel } from '../../models/materials';
import { circlePath, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

/** 흐림 없는 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

const DEG = Math.PI / 180;
const frac = (x: number): number => x - Math.floor(x);

export const K465 = {
  PY: 1.67, // 받침점 높이
  ROD: 0.87, // 펌프 막대 길이
  XB: 0.352, // 펌프 축 x
  R: 0.36, // 받침점에서 위 핀까지
  ZP: 0.24, // 펌프 면 z
  AMP: 18 * DEG,
  PERIOD: 3,
  STROKE: 0.222492
};

/** 막대 각(rad, 반시계 + = 왼쪽이 내려감) */
export function theta465(t: number): number {
  return K465.AMP * Math.sin((2 * Math.PI * t) / K465.PERIOD);
}
const wOf = (t: number): number => K465.R * Math.sin(theta465(t));
/** 오른쪽 피스톤 빠르기(위 +) — 중앙 차분 */
export function vR465(t: number): number {
  return (wOf(t + 0.001) - wOf(t - 0.001)) / 0.002;
}

export interface Pump465State {
  v: number;
  /** 막대 위 핀 세계 자리 */
  Q: V2;
  /** 피스톤 핀 y */
  Y: number;
  /** 빨아들이는 덮개 각(rad) */
  suction: number;
  /** 내보내는 덮개 각(rad) */
  delivery: number;
}
export interface State465 {
  theta: number;
  vR: number;
  vL: number;
  L: Pump465State;
  R: Pump465State;
  /** 밀어낸 물의 합 */
  q: number;
}

function pumpState(theta: number, s: 1 | -1, v: number): Pump465State {
  const c = Math.cos(theta);
  const sn = Math.sin(theta);
  const lx = s * K465.R;
  const Q: V2 = [lx * c, K465.PY + lx * sn];
  const dx = Q[0] - s * K465.XB;
  const Y = Q[1] - Math.sqrt(K465.ROD * K465.ROD - dx * dx);
  return {
    v,
    Q,
    Y,
    suction: 50 * DEG * Math.min(1, Math.max(0, v) / 0.1),
    delivery: 45 * DEG * Math.min(1, Math.max(0, -v) / 0.1)
  };
}

/** 시간 t(초) 만의 닫힌 식 */
export function state465(t: number): State465 {
  const theta = theta465(t);
  const vR = vR465(t);
  const vL = -vR;
  const n = Math.floor(t / 1.5 + 0.5);
  const even = (((n % 2) + 2) % 2) === 0;
  const q = K465.STROKE * n + (even ? 1 : -1) * wOf(t);
  return { theta, vR, vL, L: pumpState(theta, -1, vL), R: pumpState(theta, 1, vR), q };
}

// ───────────────────────── 물 길과 물 점 ─────────────────────────

/** 내보내는 관 중심선 */
export function outCurve465(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0.98, 0.24),
      new THREE.Vector3(0, 1.12, 0.22),
      new THREE.Vector3(0.1, 1.3, 0.06),
      new THREE.Vector3(0.28, 1.48, -0.13),
      new THREE.Vector3(0.6, 1.72, -0.13),
      new THREE.Vector3(1.2, 2.1, -0.13)
    ],
    false,
    'centripetal',
    0.5
  );
}

export const N_SUCTION = 16;
export const N_DELIVERY = 20;
export const N_PIPE465 = 22;
export const N_FALL = 24;
export const N_DOTS465 = N_SUCTION + N_DELIVERY + N_PIPE465 + N_FALL;

export interface Dots465 {
  pos: THREE.Vector3[];
  on: boolean[];
}
export function makeDots465(): Dots465 {
  return {
    pos: Array.from({ length: N_DOTS465 }, () => new THREE.Vector3()),
    on: Array.from({ length: N_DOTS465 }, () => false)
  };
}

const DELIV_PATH = (s: number): THREE.Vector3[] =>
  [
    [s * 0.4, 0.56],
    [s * 0.24, 0.535],
    [s * 0.16, 0.53],
    [s * 0.13, 0.62],
    [0, 0.8]
  ].map(([x, y]) => new THREE.Vector3(x!, y!, 0.24));
const DELIV = { L: DELIV_PATH(-1), R: DELIV_PATH(1) };
const delivLen = (p: THREE.Vector3[]): number[] => {
  const out = [0];
  for (let i = 1; i < p.length; i++) out.push(out[i - 1]! + p[i]!.distanceTo(p[i - 1]!));
  return out;
};
const DELIV_LEN = { L: delivLen(DELIV.L), R: delivLen(DELIV.R) };

/** 시간 t 만의 식 — out 을 제자리에서 채운다. 순서: 흡입 L·R(8씩) · 내보냄 L·R(10씩) · 관 22 · 떨어지는 물 24 */
export function dots465(t: number, st: State465, curve: THREE.CatmullRomCurve3, curveLen: number, out: Dots465): void {
  let k = 0;
  const sides: ['L' | 'R', -1 | 1][] = [
    ['L', -1],
    ['R', 1]
  ];
  for (const [nm, s] of sides) {
    const on = st[nm].v > 0.02;
    for (let j = 0; j < 8; j++, k++) {
      const y = 0.23 + 0.33 * frac(j / 8 + 3 * st.q);
      out.pos[k]!.set(s * K465.XB + (j % 2 === 0 ? -0.015 : 0.015), y, 0.24);
      out.on[k] = on;
    }
  }
  for (const [nm] of sides) {
    const on = st[nm].v < -0.02;
    const path = DELIV[nm];
    const cum = DELIV_LEN[nm];
    const total = cum[cum.length - 1]!;
    for (let j = 0; j < 10; j++, k++) {
      const d = frac(j / 10 + 4 * st.q) * total;
      let i = 1;
      while (i < cum.length - 1 && d > cum[i]!) i++;
      const u = (d - cum[i - 1]!) / (cum[i]! - cum[i - 1]!);
      out.pos[k]!.lerpVectors(path[i - 1]!, path[i]!, Math.min(1, Math.max(0, u)));
      out.on[k] = on;
    }
  }
  const total = 0.18 + curveLen;
  for (let j = 0; j < N_PIPE465; j++, k++) {
    const d = frac(j / 22 + 2 * st.q) * total;
    if (d < 0.18) out.pos[k]!.set(0, 0.8 + d, 0.24);
    else out.pos[k]!.copy(curve.getPointAt(Math.min(1, (d - 0.18) / curveLen)));
    out.on[k] = true;
  }
  for (let j = 0; j < 12; j++) {
    for (let p = 0; p < 2; p++, k++) {
      const tau = 0.54 * frac(j / 12 + p / 24 + t / 0.54);
      const ve = 4 * Math.abs(vR465(t - tau));
      const y = 2.11 + 0.535 * ve * tau - 4.9 * tau * tau;
      out.pos[k]!.set(1.22 + 0.845 * ve * tau, y, -0.14 + 0.02 * p);
      out.on[k] = ve > 0.15 && y > 1.0;
    }
  }
}

// ───────────────────────── 화살표 ─────────────────────────

/** 힘 화살표: CatmullRom 관 r 0.015 + 끝 접선 방향 원뿔(r 0.04, 길이 0.10). layer 1 · noAO */
export function flowArrow465(points: THREE.Vector3[], color: number): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0 });
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.015, 8, false), mat));
  const end = curve.getPoint(1);
  const tan = curve.getTangent(1).normalize();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 16), mat);
  cone.position.copy(end).addScaledVector(tan, -0.02);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  g.add(cone);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  g.userData.mm = { kind: 'arrow' };
  return g;
}

// ───────────────────────── 펌프 통 ─────────────────────────

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** (x, −z) 평면 모양을 y0 ~ y1 로 눕혀 압출 — 모양의 둘째 좌표는 −z */
function yExt(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 24 });
  g.rotateX(-Math.PI / 2); // (x, y, z) → (x, z, −y)
  g.translate(0, y0, 0);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

export interface Pump465 {
  group: THREE.Group;
  suctionFlap: THREE.Group;
  deliveryFlap: THREE.Group;
  barrelWater: THREE.Mesh;
}

/** 펌프 통·테·밸브 상자·목·덮개 둘·통 속 물. 세계 좌표(그룹 원점 = 세계 원점), side L = x 음수 */
export function pump465(side: 'L' | 'R'): Pump465 {
  const s = side === 'R' ? 1 : -1;
  const X = s * K465.XB;
  const Z = K465.ZP;
  const g = new THREE.Group();
  g.name = `pump${side}`;
  const sx = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
  const bx = (a: number, b: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
    const [lo, hi] = sx(a, b);
    return boxGeo(lo, hi, y0, y1, z0, z1);
  };

  // 통(유리) 과 테 둘(놋쇠)
  const barrel = named(mesh(lathe(tubeProfile(0.11, 0.13, 0.48, 0.98), 48), clearGlass(0xcfe8ff, 0.06)), `barrel${side}`);
  barrel.position.set(X, 0, Z);
  const rims = named(
    mesh(merge([lathe(tubeProfile(0.128, 0.17, 0.945, 0.982), 48), lathe(tubeProfile(0.045, 0.17, 0.46, 0.48), 48)]), brass()),
    `barrelRims${side}`
  );
  rims.position.set(X, 0, Z);
  g.add(barrel, rims);

  // 밸브 상자(벽 0.008, 통 쪽 열림, 위판에 구멍)
  const [bx0, bx1] = sx(0.092, 0.228);
  const topShape = shapeFrom([
    [bx0, -0.3],
    [bx1, -0.3],
    [bx1, -0.18],
    [bx0, -0.18]
  ]);
  topShape.holes.push(circlePath(s * 0.13, -Z, 0.03));
  const boxGeoms = [
    bx(0.092, 0.228, 0.478, 0.486, 0.18, 0.3), // 바닥
    bx(0.092, 0.228, 0.486, 0.614, 0.18, 0.188), // 앞벽
    bx(0.092, 0.228, 0.486, 0.614, 0.292, 0.3), // 뒤벽
    bx(0.092, 0.1, 0.486, 0.614, 0.188, 0.292), // 안쪽 끝벽
    yExt(topShape, 0.614, 0.622) // 위판
  ];
  g.add(named(mesh(merge(boxGeoms), clearGlass(0xcfe8ff, 0.07)), `valveBox${side}`));

  // 상자 속 물(안쪽에서 0.002 뗀 크기)
  const [vw0, vw1] = sx(0.102, 0.226);
  g.add(named(mesh(boxGeo(vw0, vw1, 0.488, 0.612, 0.19, 0.29), clearGlass(0x2f8fe0, 0.65)), 'valveWater'));

  // 물 나가는 목(통 벽을 꿰뚫음)
  const portGeo = lathe(tubeProfile(0.028, 0.042, 0.2, 0.246), 32);
  portGeo.rotateZ(s > 0 ? -Math.PI / 2 : Math.PI / 2); // y → ±x
  portGeo.translate(0, 0.535, Z);
  const port = named(mesh(portGeo, brass()), `port${side}`);
  g.add(port);

  // 빨아들이는 덮개: 바깥쪽 가장자리 핀 (s·0.408, 0.487), 판은 핀에서 안쪽으로 0.056
  const suctionFlap = named(new THREE.Group(), `suctionFlap${side}`);
  suctionFlap.position.set(X + s * 0.056, 0.487, Z);
  const plateS = named(mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.012, 36), paint(0xf08c1e)), `suctionPlate${side}`);
  plateS.position.set(-s * 0.056, 0.001, 0);
  const hingeS = named(mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.21, 12), steel()), `suctionHinge${side}`);
  hingeS.rotation.x = Math.PI / 2;
  suctionFlap.add(plateS, hingeS);
  g.add(suctionFlap);

  // 내보내는 덮개: 목 끝 위쪽 핀 (s·0.194, 0.586), 판은 아래로 매달림
  const deliveryFlap = named(new THREE.Group(), `deliveryFlap${side}`);
  deliveryFlap.position.set(s * 0.194, 0.586, Z);
  const plateD = named(mesh(new THREE.BoxGeometry(0.009, 0.094, 0.09), paint(0xd838a0)), `deliveryPlate${side}`);
  plateD.position.set(-s * 0.0005, -0.047, 0);
  const hingeD = named(mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.106, 12), steel()), `deliveryHinge${side}`);
  hingeD.rotation.x = Math.PI / 2;
  deliveryFlap.add(plateD, hingeD);
  g.add(deliveryFlap);

  // 통 속 물: 높이 1 짜리를 늘려 쓴다(y 0.482 ~ 피스톤 밑면 − 0.002)
  const barrelWater = named(mesh(new THREE.CylinderGeometry(0.107, 0.107, 1, 32), clearGlass(0x2f8fe0, 0.65)), `barrelWater${side}`);
  barrelWater.position.set(X, 0.6, Z);
  g.add(barrelWater);

  return { group: g, suctionFlap, deliveryFlap, barrelWater };
}

// ───────────────────────── 사람 ─────────────────────────

export interface Person465 {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Mesh;
  brim: THREE.Mesh;
  crown: THREE.Mesh;
  neck: THREE.Mesh;
  /** 막대 묶음의 자식으로 달 것 — 로컬 (∓0.38, 0.103, 0.04) */
  feet: { L: THREE.Mesh; R: THREE.Mesh };
  /** 막대 묶음의 자식으로 달 것 — 로컬 (∓0.40, 0.69, 0.26) */
  hands: { L: THREE.Mesh; R: THREE.Mesh };
  limbs: Record<'L' | 'R', { thigh: THREE.Mesh; shin: THREE.Mesh; knee: THREE.Mesh; ankle: THREE.Mesh; upper: THREE.Mesh; fore: THREE.Mesh; elbow: THREE.Mesh }>;
  shoulders: Record<'L' | 'R', THREE.Mesh>;
}

/** 길이 1 원기둥 — setBone 이 두 점에 맞춘다 */
function boneMesh(r: number, mat: THREE.Material, name: string): THREE.Mesh {
  return named(mesh(new THREE.CylinderGeometry(r, r, 1, 14), mat), name);
}
function ballMesh(r: number, mat: THREE.Material, name: string): THREE.Mesh {
  return named(mesh(new THREE.SphereGeometry(r, 20, 14), mat), name);
}
const _up = new THREE.Vector3(0, 1, 0);
const _d = new THREE.Vector3();
function setBone(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
  _d.subVectors(b, a);
  const len = Math.max(1e-6, _d.length());
  m.position.addVectors(a, b).multiplyScalar(0.5);
  m.scale.set(1, len, 1);
  m.quaternion.setFromUnitVectors(_up, _d.multiplyScalar(1 / len));
}

export function person465(): Person465 {
  const group = named(new THREE.Group(), 'person');
  const skin = (): THREE.Material => paint(0xd8b08a);
  const pants = (): THREE.Material => paint(0x4a5f86);
  const shirt = (): THREE.Material => paint(0xf0ece0);

  // 몸통(조끼) · 엉덩이 · 어깨 — 몸통 축 좌표
  const torso = named(new THREE.Group(), 'torso');
  const bodyShape = new THREE.Shape();
  {
    const x0 = -0.16;
    const y0 = -0.04;
    const x1 = 0.16;
    const y1 = 0.5;
    const r = 0.05;
    bodyShape.moveTo(x0 + r, y0);
    bodyShape.lineTo(x1 - r, y0);
    bodyShape.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
    bodyShape.lineTo(x1, y1 - r);
    bodyShape.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
    bodyShape.lineTo(x0 + r, y1);
    bodyShape.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
    bodyShape.lineTo(x0, y0 + r);
    bodyShape.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  }
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelOffset: -0.02,
    bevelSegments: 2,
    curveSegments: 10
  });
  bodyGeo.translate(0, 0, -0.07);
  const body = named(mesh(bodyGeo, paint(0xc9b48a)), 'personBody');
  const pelvis = named(mesh(new THREE.SphereGeometry(0.13, 24, 16), pants()), 'pelvis');
  pelvis.scale.set(1, 0.7, 0.75);
  torso.add(body, pelvis);
  const shoulders = {
    L: ballMesh(0.055, shirt(), 'shoulderL'),
    R: ballMesh(0.055, shirt(), 'shoulderR')
  };
  shoulders.L.position.set(-0.18, 0.46, 0);
  shoulders.R.position.set(0.18, 0.46, 0);
  torso.add(shoulders.L, shoulders.R);
  group.add(torso);

  const neck = boneMesh(0.045, skin(), 'neck');
  const head = ballMesh(0.1, skin(), 'personHead');
  const brim = named(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.015, 28), paint(0x5a4028)), 'hat');
  const crown = named(mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.065, 28), paint(0x5a4028)), 'hatCrown');
  group.add(neck, head, brim, crown);

  const limbs = {} as Person465['limbs'];
  for (const [nm, s] of [['L', -1], ['R', 1]] as const) {
    const o = {
      thigh: boneMesh(0.055, pants(), `thigh${nm}`),
      shin: boneMesh(0.042, pants(), `shin${nm}`),
      knee: ballMesh(0.056, pants(), `knee${nm}`),
      ankle: ballMesh(0.045, pants(), `ankle${nm}`),
      upper: boneMesh(0.038, shirt(), `upperArm${nm}`),
      fore: boneMesh(0.034, shirt(), `foreArm${nm}`),
      elbow: ballMesh(0.04, shirt(), `elbow${nm}`)
    };
    limbs[nm] = o;
    group.add(o.thigh, o.shin, o.knee, o.ankle, o.upper, o.fore, o.elbow);
    void s;
  }

  const footGeo = (): THREE.BufferGeometry => new THREE.BoxGeometry(0.09, 0.07, 0.2);
  const feet = {
    L: named(mesh(footGeo(), paint(0x3a2a20)), 'footL'),
    R: named(mesh(footGeo(), paint(0x3a2a20)), 'footR')
  };
  feet.L.position.set(-0.38, 0.103, 0.04);
  feet.R.position.set(0.38, 0.103, 0.04);
  const hands = { L: ballMesh(0.042, skin(), 'handL'), R: ballMesh(0.042, skin(), 'handR') };
  hands.L.position.set(-0.4, 0.69, 0.26);
  hands.R.position.set(0.4, 0.69, 0.26);

  return { group, torso, head, brim, crown, neck, feet, hands, limbs, shoulders };
}

const _V = new THREE.Vector3();
const _U = new THREE.Vector3();
const _W = new THREE.Vector3();
const _m4 = new THREE.Matrix4();
const _hip = new THREE.Vector3();
const _shC = new THREE.Vector3();
const _hc = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _n = new THREE.Vector3();
const _e = new THREE.Vector3();

/** 막대 로컬 (x, y, z) → 세계 */
function beamWorld(theta: number, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return out.set(x * c - y * s, K465.PY + x * s + y * c, z);
}

/** 막대 각 θ 에서 사람의 자세(동작 3 식). 다리·팔은 길이 0.36·0.36 / 0.29·0.29 두 원의 교점 */
export function posePerson465(p: Person465, theta: number): void {
  const m = theta / K465.AMP;
  const lam = 12 * DEG * m;
  const fw = 33 * DEG;
  _hip.set(-0.08 * m, 2.36, 0);
  _V.set(Math.cos(lam), Math.sin(lam), 0);
  _U.set(-Math.sin(lam) * Math.cos(fw), Math.cos(lam) * Math.cos(fw), Math.sin(fw));
  _W.crossVectors(_V, _U);
  _m4.makeBasis(_V, _U, _W);
  p.torso.position.copy(_hip);
  p.torso.quaternion.setFromRotationMatrix(_m4);

  _shC.copy(_hip).addScaledVector(_U, 0.46);
  _hc.copy(_hip).addScaledVector(_U, 0.52).add(_a.set(-0.02 * m, 0.11, 0.02));
  p.head.position.copy(_hc);
  p.brim.position.set(_hc.x, _hc.y + 0.055, _hc.z);
  p.crown.position.set(_hc.x, _hc.y + 0.055 + 0.0075 + 0.0325 - 0.002, _hc.z);
  setBone(p.neck, _shC, _hc);

  for (const [nm, s] of [['L', -1], ['R', 1]] as const) {
    const L = p.limbs[nm];
    // 다리: 골반 점 → 발목(막대 로컬 (s·0.38, 0.14), z 0)
    const hp = _a.copy(_hip).addScaledVector(_V, s * 0.09);
    const ank = beamWorld(theta, s * 0.38, 0.14, 0, _b);
    const dx = ank.x - hp.x;
    const dy = ank.y - hp.y;
    const d = Math.max(1e-6, Math.hypot(dx, dy));
    const h = Math.sqrt(Math.max(0, 0.1296 - (d * d) / 4));
    _c.set((hp.x + ank.x) / 2 + (s * h * -dy) / d, (hp.y + ank.y) / 2 + (s * h * dx) / d, 0);
    setBone(L.thigh, hp, _c);
    setBone(L.shin, _c, ank);
    L.knee.position.copy(_c);
    L.ankle.position.copy(ank);

    // 팔: 어깨 → 손(막대 로컬 (s·0.40, 0.69), z 0.26)
    const sh = _a.copy(_shC).addScaledVector(_V, s * 0.18);
    const hand = beamWorld(theta, s * 0.4, 0.69, 0.26, _b);
    _e.subVectors(hand, sh);
    const dd = Math.max(1e-6, _e.length());
    _e.multiplyScalar(1 / dd);
    _n.set(s * 0.8, 0.3, -0.5);
    _n.addScaledVector(_e, -_n.dot(_e)).normalize();
    const hh = Math.sqrt(Math.max(0, 0.0841 - (dd * dd) / 4));
    _c.addVectors(sh, hand).multiplyScalar(0.5).addScaledVector(_n, hh);
    setBone(L.upper, sh, _c);
    setBone(L.fore, _c, _b.copy(hand).addScaledVector(_c.clone().sub(hand).normalize(), 0.028)); // 손 공 속으로 0.014 만 들어감
    L.elbow.position.copy(_c);
  }
}
