// 072 지게차의 올림 기둥 — 실린더가 안 기둥과 사슬 바퀴를 h 만큼 올리면, 한쪽이 바깥 기둥에 묶인 사슬이 포크를 땅에서 2h 올린다.
// 설계표 docs/modern100-sheets/072.md · 식은 kit/k072.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초). 조작은 1단계의 실린더 올림 거리.
// 좌표: 기둥의 로컬(+x 포크 쪽, +y 위, +z 카메라 쪽). 0단계는 기둥 그룹 scale 0.78, 1·2단계는 scale 1 로 놓는다.
// 안 기둥 그룹(y = h)과 포크 그룹(y = 2h)은 서로의 자식이 아니다. 사슬(핀·이음판)은 매 장면 InstancedMesh 의 행렬만 고쳐 쓴다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k072';

const PI = Math.PI;
const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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

/** 길을 따라가는 곡선(관 모양용) */
class PolyCurve extends THREE.Curve<THREE.Vector3> {
  private readonly path: K.Path;
  private readonly tmp: [number, number] = [0, 0];
  constructor(path: K.Path) {
    super();
    this.path = path;
  }
  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    K.pathAt(this.path, t * this.path.len, this.tmp);
    return target.set(this.tmp[0], this.tmp[1], 0);
  }
}
const tubeGeo = (pts: readonly (readonly [number, number])[], r: number): THREE.BufferGeometry => {
  const p = K.buildPath(pts);
  return new THREE.TubeGeometry(new PolyCurve(p), Math.max(4, Math.ceil(p.len / 0.02)), r, 20, false);
};

/** +y 방향 화살표(시작점이 원점). 깊이 검사를 끄고 나중에 그린다. 아래로 향하게 하려면 rotation.z = π */
function makeArrowY(len: number, color: number, name: string): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sl = len - 0.07;
  const sg = new THREE.CylinderGeometry(0.014, 0.014, sl, 12);
  sg.translate(0, sl / 2, 0);
  const hg = new THREE.ConeGeometry(0.034, 0.07, 16);
  hg.translate(0, len - 0.035, 0);
  for (const gg of [sg, hg]) {
    const m = mesh(gg, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

export default function buildD072(): ModernModel {
  const g = new THREE.Group();
  const stand0 = floorStand(4.5, 2.8);
  const stand1 = floorStand(4.6, 2.8);
  // 0단계와 1·2단계의 바닥 틀 크기가 달라 둘을 한 그룹에 담는다(검사기가 전시대 하나로 본다)
  const standG = setMM(named(new THREE.Group(), 'standPair'), { kind: 'stand' });
  standG.add(stand0, stand1);
  g.add(standG);

  // ───────────── 재질 ─────────────
  const matBlue = paint(0x2f78b5);
  const matYellow = paint(0xe5b339);
  const matGreen = paint(0x34875f);
  const matFoot = paint(0x728894);
  const matCyl = paint(0x597c91, { roughness: 0.4, metalness: 0.3 });
  const matRod = paint(0xc5d1d8, { roughness: 0.3, metalness: 0.7 });
  const matWheel = paint(0x8193a0, { roughness: 0.4, metalness: 0.5 });
  const matAnchor = paint(0xe28b2c);
  const matFork = paint(0x4d5c66);
  const matRoll = plastic(0x6f8795, { grain: false });
  const matTire = plastic(0x22282c, { grain: false });
  const matPin = paint(0xd5dde2, { roughness: 0.3, metalness: 0.7 });
  const matLink = paint(0x4a5862, { roughness: 0.4, metalness: 0.5 });
  const matWood = plastic(0xb98a55, { grain: false });
  const matBox = plastic(0xc47a4b, { grain: false });
  const matStrap = plastic(0x8a5330, { grain: false });
  const matCut = new THREE.MeshStandardMaterial({ color: CUT, roughness: 0.8, metalness: 0 });
  const matOil = new THREE.MeshStandardMaterial({ color: 0xe7a33a, roughness: 0.6, metalness: 0 });
  const matPipe = paint(0x8d9aa3, { roughness: 0.45, metalness: 0.3 });
  const matGrey = paint(0x778995, { roughness: 0.5, metalness: 0.2 });
  const matTruck = paint(0xd9852b);
  const matCw = paint(0x657680);
  const matGuard = paint(0x3b4650);
  const matBlack = plastic(0x1e2326, { grain: false });
  const matMid = plastic(0x6c7a83, { grain: false });
  const shade = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = false;
    return m;
  };
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };
  const grp = (parent: THREE.Object3D, name: string): THREE.Group => {
    const o = named(new THREE.Group(), name);
    parent.add(o);
    return o;
  };

  // ───────────── 기둥 그룹과 고정 부품 ─────────────
  const mastG = grp(g, 'mast');
  const frontOuterG = grp(mastG, 'frontOuter'); // 1·2단계에서 숨김
  add(mastG, boxGeo(-0.18, 0.18, 0.18, 0.24, -0.48, 0.48), matFoot, 'mastFoot');
  add(mastG, boxGeo(-0.13, 0.13, 0.24, 0.3, -0.48, 0.48), matBlue, 'outerBase');
  // 바깥 기둥: ㄷ자 홈이 가운데(z = 0)를 향한다
  for (const s of [1, -1]) {
    const z = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    const [w0, w1] = z(0.44, 0.48);
    const [f0, f1] = z(0.36, 0.44);
    const geo = merge([boxGeo(-0.13, 0.13, 0.3, 1.7, w0, w1), boxGeo(-0.13, -0.09, 0.3, 1.7, f0, f1), boxGeo(0.09, 0.13, 0.3, 1.7, f0, f1)]);
    add(s > 0 ? frontOuterG : mastG, geo, matBlue, s > 0 ? 'outerMastFront' : 'outerMastBack');
  }
  add(mastG, boxGeo(-0.2, -0.13, 1.55, 1.65, -0.48, 0.48), matBlue, 'outerTop');

  // 사슬을 묶은 곳(앞·뒤 사슬 하나씩)
  for (const s of [1, -1]) {
    const zr = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    const [a0, a1] = zr(0.136, 0.204);
    const [p0, p1] = zr(0.136, 0.147);
    const [q0, q1] = zr(0.193, 0.204);
    const geo = merge([boxGeo(-0.125, -0.075, 0.3, 0.47, a0, a1), boxGeo(-0.125, -0.075, 0.47, 0.53, p0, p1), boxGeo(-0.125, -0.075, 0.47, 0.53, q0, q1)]);
    add(mastG, geo, matAnchor, s > 0 ? 'chainAnchorFront' : 'chainAnchorBack');
    add(mastG, cylGeo('z', 0.008, a0, a1, K.ANCH_X, K.ANCH_Y, 12), matPin, s > 0 ? 'anchorPinFront' : 'anchorPinBack');
  }

  // 기름 실린더: 0단계는 온 몸통, 1·2단계는 z ≤ 0 반쪽과 살구색 자른 면
  const cylProf: V2[] = [[0, 0.3], [0.07, 0.3], [0.07, 1.46], [0.036, 1.46], [0.036, 1.42], [0.05, 1.42], [0.05, 0.33], [0, 0.33], [0, 0.3]];
  const cylFull = add(mastG, lathe(cylProf, 64), matCyl, 'liftCylinder');
  const cylHalfG = grp(mastG, 'cylinderHalf');
  add(cylHalfG, lathe(cylProf, 64, PI / 2, PI), matCyl, 'liftCylinderHalf');
  {
    const A: V2[] = [[-0.07, 0.3], [0.07, 0.3], [0.07, 1.46], [0.036, 1.46], [0.036, 1.42], [0.05, 1.42], [0.05, 0.33], [-0.05, 0.33], [-0.05, 0.31], [-0.07, 0.31]];
    const B: V2[] = [[-0.07, 0.38], [-0.05, 0.38], [-0.05, 1.42], [-0.036, 1.42], [-0.036, 1.46], [-0.07, 1.46]];
    const faces = [A, B].map((pts) => {
      const gg = extrude(shapeFrom(pts), 0.004, 0, 4);
      gg.translate(0, 0, 0.002);
      return gg;
    });
    shade(add(cylHalfG, merge(faces), matCut, 'cylinderCutFace'));
  }
  const oilInside = shade(add(cylHalfG, boxGeo(-0.048, 0.048, 0, 1, 0.002, 0.008), matOil, 'oilInside'));
  oilInside.position.y = 0.33;
  // 실린더의 관: 1단계는 짧은 토막(끝은 둥근 마개), 0단계는 차로 들어가는 꺾인 관
  const stubG = grp(mastG, 'cylinderPipeStub');
  add(stubG, cylGeo('x', 0.045, -0.3, -0.05, 0.345, 0, 24), matPipe, 'cylinderPipe');
  add(stubG, new THREE.SphereGeometry(0.045, 20, 14).translate(-0.3, 0.345, 0), matPipe, 'cylinderPipeCap');
  const elbowG = grp(mastG, 'cylinderPipeToCar');
  add(elbowG, merge([cylGeo('x', 0.045, -0.345, -0.05, 0.345, 0, 24), cylGeo('y', 0.045, 0.345, 0.45, -0.345, 0, 24), new THREE.SphereGeometry(0.045, 20, 14).translate(-0.345, 0.345, 0)]), matPipe, 'cylinderPipe0');

  // ───────────── 안 기둥(그룹 y = h) ─────────────
  const innerG = grp(mastG, 'innerG');
  const innerFrontG = grp(innerG, 'innerFront'); // 1·2단계에서 숨김
  const rollWheels: THREE.Group[] = [];
  /** 굴림 바퀴: 가운데 (0, y), z 가 za ~ zb. 축은 az0 ~ az1 */
  const rollWheel = (parent: THREE.Object3D, y: number, za: number, zb: number, az0: number, az1: number, name: string): void => {
    const w = grp(parent, name);
    w.position.set(0, y, 0);
    add(w, cylGeo('z', 0.088, za, zb, 0, 0, 40), matTire, `${name}Tire`);
    add(w, cylGeo('z', 0.04, za - 0.004, zb + 0.004, 0, 0, 20), matRoll, `${name}Hub`);
    shade(add(w, merge([cylGeo('z', 0.012, za - 0.0045, za, 0.058, 0, 10), cylGeo('z', 0.012, zb, zb + 0.0045, 0.058, 0, 10)]), matPin, `${name}Mark`));
    add(w, cylGeo('z', 0.018, az0, az1, 0, 0, 12), matRoll, `${name}Axle`);
    rollWheels.push(w);
  };
  for (const s of [1, -1]) {
    const zr = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    const [w0, w1] = zr(0.315, 0.355);
    const [f0, f1] = zr(0.235, 0.315);
    const geo = merge([boxGeo(-0.13, 0.13, 0.36, 1.88, w0, w1), boxGeo(-0.13, -0.09, 0.36, 1.88, f0, f1), boxGeo(0.09, 0.13, 0.36, 1.88, f0, f1)]);
    const holder = s > 0 ? innerFrontG : innerG;
    add(holder, geo, matYellow, s > 0 ? 'innerMastFront' : 'innerMastBack');
    const [t0, t1] = zr(0.37, 0.43);
    const [x0, x1] = zr(0.355, 0.43);
    for (const y of [0.44, 0.78]) rollWheel(holder, y, t0, t1, x0, x1, `${s > 0 ? 'innerRollFront' : 'innerRollBack'}${y > 0.5 ? 'Up' : 'Low'}`);
  }
  add(innerG, boxGeo(-0.05, 0.05, 1.81, 1.88, -0.315, 0.315), matYellow, 'crosshead');
  add(innerG, boxGeo(-0.18, -0.13, 0.4, 0.46, -0.3, 0.3), matYellow, 'lowerCross');
  add(innerG, merge([cylGeo('y', 0.035, 0.48, 1.81, 0, 0, 24), cylGeo('y', 0.0495, 0.4, 0.48, 0, 0, 32)]), matRod, 'liftRod');
  add(
    innerG,
    merge([0.12, 0.205, -0.135, -0.22].map((z0) => boxGeo(-0.03, 0.03, 1.63, 1.81, z0, z0 + 0.015))),
    matYellow,
    'wheelHangers'
  );
  // 사슬 바퀴 둘(통 + 양쪽 턱, 회전 rotation.z = h/0.10)
  const chainWheels: THREE.Group[] = [];
  {
    const prof: V2[] = [[0, -0.032], [0.115, -0.032], [0.115, -0.025], [0.08, -0.025], [0.08, 0.025], [0.115, 0.025], [0.115, 0.032], [0, 0.032], [0, -0.032]];
    for (const s of [1, -1]) {
      const w = grp(innerG, s > 0 ? 'chainWheelFront' : 'chainWheelBack');
      w.position.set(0, K.WHEEL_Y, 0.17 * s);
      add(w, lathe(prof, 64).rotateX(PI / 2), matWheel, `${w.name}Rim`);
      add(w, cylGeo('z', 0.02, -0.049, 0.049, 0, 0, 16), matPin, `${w.name}Axle`);
      shade(add(w, merge([cylGeo('z', 0.01, 0.032, 0.0345, 0.07, 0, 10), cylGeo('z', 0.01, -0.0345, -0.032, 0.07, 0, 10)]), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), `${w.name}Dot`));
      chainWheels.push(w);
    }
  }

  // ───────────── 포크 받침(그룹 y = 2h) ─────────────
  const forkG = grp(mastG, 'forkG');
  const forkFrontG = grp(forkG, 'forkFront'); // 1·2단계에서 숨김
  add(forkG, boxGeo(0.15, 0.21, 0.4, 0.9, -0.34, 0.34), matGreen, 'forkCarriage');
  for (const s of [1, -1]) {
    const zr = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    const [b0, b1] = zr(0.21, 0.23);
    const holder = s > 0 ? forkFrontG : forkG;
    add(holder, boxGeo(-0.06, 0.15, 0.44, 0.86, b0, b1), matGreen, s > 0 ? 'carriageBracketFront' : 'carriageBracketBack');
    const [t0, t1] = zr(0.25, 0.31);
    const [x0, x1] = zr(0.21, 0.31);
    for (const y of [0.54, 0.76]) rollWheel(holder, y, t0, t1, x0, x1, `${s > 0 ? 'carriageRollFront' : 'carriageRollBack'}${y > 0.6 ? 'Up' : 'Low'}`);
    // 사슬을 받는 토막과 갈라진 두 판
    const [a0, a1] = zr(0.136, 0.204);
    const [p0, p1] = zr(0.136, 0.147);
    const [q0, q1] = zr(0.193, 0.204);
    add(forkG, merge([boxGeo(0.125, 0.15, 0.6, 0.64, a0, a1), boxGeo(0.084, 0.125, 0.6, 0.64, p0, p1), boxGeo(0.084, 0.125, 0.6, 0.64, q0, q1)]), matGreen, s > 0 ? 'chainLugFront' : 'chainLugBack');
    add(forkG, cylGeo('z', 0.008, a0, a1, K.LUG_X, K.LUG_Y, 12), matPin, s > 0 ? 'lugPinFront' : 'lugPinBack');
  }
  add(
    forkG,
    merge(
      [1, -1].flatMap((s) => {
        const [z0, z1] = s > 0 ? [0.19, 0.29] : [-0.29, -0.19];
        return [boxGeo(0.21, 0.25, 0.22, 0.9, z0, z1), boxGeo(0.25, 1.2, 0.22, 0.27, z0, z1)];
      })
    ),
    matFork,
    'forks'
  );
  const loadG = grp(forkG, 'palletLoad');
  add(loadG, boxGeo(0.3, 1.1, 0.27, 0.35, -0.34, 0.34), matWood, 'pallet');
  add(loadG, boxGeo(0.34, 1.06, 0.35, 0.87, -0.3, 0.3), matBox, 'loadBox');
  shade(add(loadG, merge([boxGeo(0.5, 0.54, 0.35, 0.87, 0.3, 0.302), boxGeo(0.86, 0.9, 0.35, 0.87, 0.3, 0.302)]), matStrap, 'loadStraps'));

  // ───────────── 사슬(이음판 50개, 핀 51개, 양쪽 사슬) ─────────────
  const LP = K.LINK_PITCH;
  const plateShape = (): THREE.Shape => {
    const sh = stadiumShape(-LP / 2, 0, LP / 2, 0, 0.016);
    sh.holes.push(circlePath(-LP / 2, 0, 0.0086), circlePath(LP / 2, 0, 0.0086));
    return sh;
  };
  const zShift = (geo: THREE.BufferGeometry, z: number): THREE.BufferGeometry => geo.translate(0, 0, z);
  const evenGeo = merge([zShift(extrude(plateShape(), 0.01, 0, 10), -0.015), zShift(extrude(plateShape(), 0.01, 0, 10), 0.015)]);
  const oddGeo = extrude(plateShape(), 0.016, 0, 10);
  const pinGeo = cylGeo('z', 0.008, -0.022, 0.022, 0, 0, 12);
  const chainG = grp(mastG, 'chain');
  const mkInst = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, name: string): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(geo, mat, n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    chainG.add(im);
    return im;
  };
  const chainEven = mkInst(evenGeo, matLink, 50, 'chainPlatesEven');
  const chainOdd = mkInst(oddGeo, matLink, 50, 'chainPlatesOdd');
  const chainPins = mkInst(pinGeo, matPin, 102, 'chainPins');
  const pinX = new Float64Array(51);
  const pinY = new Float64Array(51);
  const mM = new THREE.Matrix4();
  const tmp2: [number, number] = [0, 0];

  // ───────────── 0단계의 지게차 ─────────────
  const truckG = grp(mastG, 'forklift');
  {
    add(truckG, merge([boxGeo(-1.65, -0.3, 0.4, 0.95, -0.46, 0.46), boxGeo(-1.6, -0.7, 0.95, 1.12, -0.46, 0.46)]), matTruck, 'truckBody');
    add(truckG, rboxGeo(-2.25, -1.65, 0.4, 1.22, -0.46, 0.46, 0.08), matCw, 'truckCounterweight');
    const wheels: THREE.BufferGeometry[] = [];
    const hubs: THREE.BufferGeometry[] = [];
    const axles: THREE.BufferGeometry[] = [];
    for (const s of [1, -1]) {
      const zr = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
      let [a, b] = zr(0.5, 0.66);
      wheels.push(cylGeo('z', 0.22, a, b, -0.42, 0.4, 40));
      [a, b] = zr(0.5, 0.67);
      hubs.push(cylGeo('z', 0.11, a, b, -0.42, 0.4, 24));
      [a, b] = zr(0.4, 0.5);
      axles.push(cylGeo('z', 0.04, a, b, -0.42, 0.4, 12));
      [a, b] = zr(0.5, 0.64);
      wheels.push(cylGeo('z', 0.18, a, b, -1.75, 0.36, 40));
      [a, b] = zr(0.5, 0.65);
      hubs.push(cylGeo('z', 0.09, a, b, -1.75, 0.36, 24));
      [a, b] = zr(0.4, 0.5);
      axles.push(cylGeo('z', 0.04, a, b, -1.75, 0.36, 12));
    }
    add(truckG, merge(wheels), matTire, 'truckTires');
    add(truckG, merge(hubs), matMid, 'truckHubs');
    add(truckG, merge(axles), matMid, 'truckAxles');
    // 보호 지붕
    const posts: THREE.BufferGeometry[] = [];
    for (const x of [-0.36, -1.48]) for (const z of [-0.4, 0.4]) posts.push(cylGeo('y', 0.025, 0.95, 2.1, x, z, 12));
    const bars: THREE.BufferGeometry[] = [];
    for (const z of [-0.4, -0.2, 0, 0.2, 0.4]) bars.push(boxGeo(-1.52, -0.32, 2.08, 2.14, z - 0.02, z + 0.02));
    for (const x of [-1.5, -0.34]) bars.push(boxGeo(x - 0.02, x + 0.02, 2.08, 2.14, -0.42, 0.42));
    add(truckG, merge([...posts, ...bars]), matGuard, 'overheadGuard');
    // 운전석
    add(truckG, merge([boxGeo(-1.2, -0.8, 1.12, 1.28, -0.25, 0.25), boxGeo(-1.2, -1.1, 1.28, 1.72, -0.22, 0.22)]), matBlack, 'driverSeat');
    add(truckG, merge([boxGeo(-0.7, -0.6, 1.12, 1.46, -0.03, 0.03), new THREE.TorusGeometry(0.09, 0.012, 8, 24).rotateX(1.1).translate(-0.62, 1.5, 0)]), matMid, 'steering');
  }
  const mountG = grp(mastG, 'mastMount');
  add(mountG, merge([boxGeo(-0.3, -0.13, 0.24, 0.3, -0.3, 0.3), boxGeo(-0.3, -0.24, 0.3, 0.6, 0.08, 0.3), boxGeo(-0.3, -0.24, 0.3, 0.6, -0.3, -0.08)]), matBlue, 'mastMountPlates');

  // ───────────── 1단계: 눈금판 ─────────────
  const boardG = grp(g, 'travelBoardG');
  const barCyl = boxGeo(1.06, 1.26, 0, 1, -0.398, -0.38);
  const barFork = boxGeo(1.52, 1.72, 0, 1, -0.398, -0.38);
  {
    add(boardG, boxGeo(0.92, 1.88, 0.36, 2.18, -0.44, -0.4), paint(0xf4f6f8, { roughness: 0.5, metalness: 0 }), 'travelBoard');
    add(boardG, merge([boxGeo(0.97, 1.03, 0.18, 0.36, -0.44, -0.4), boxGeo(1.77, 1.83, 0.18, 0.36, -0.44, -0.4)]), matGrey, 'travelBoardLegs');
    shade(add(boardG, boxGeo(0.96, 1.84, 0.498, 0.502, -0.4, -0.396), matGuard, 'travelBase'));
    const ticks: THREE.BufferGeometry[] = [];
    for (let i = 1; i <= 16; i++) {
      const y = 0.5 + 0.1 * i;
      const len = i % 5 === 0 ? 0.1 : 0.04;
      ticks.push(boxGeo(1.06 - len, 1.06, y - 0.003, y + 0.003, -0.4, -0.396), boxGeo(1.52 - len, 1.52, y - 0.003, y + 0.003, -0.4, -0.396));
    }
    shade(add(boardG, merge(ticks), matGuard, 'travelTicks'));
  }
  const cylBar = add(boardG, barCyl, paint(0xf08c1e, { roughness: 0.5, metalness: 0 }), 'cylinderTravelBar');
  const forkBar = add(boardG, barFork, paint(0x2f7fd8, { roughness: 0.5, metalness: 0 }), 'forkTravelBar');
  cylBar.position.y = 0.5;
  forkBar.position.y = 0.5;
  shade(cylBar);
  shade(forkBar);

  // ───────────── 2단계: 기름길(세계 좌표) ─────────────
  const hydG = grp(g, 'hydraulics');
  // 기름통: 벽 0.03, 앞쪽을 열어 속을 보인다
  const tankPlate = (shapeFn: () => THREE.Shape, y0: number, y1: number): THREE.BufferGeometry => {
    const gg = extrude(shapeFn(), y1 - y0, 0, 16);
    gg.rotateX(PI / 2);
    gg.translate(0, (y0 + y1) / 2, 0);
    return gg;
  };
  {
    const topShape = (): THREE.Shape => {
      const sh = shapeFrom([[-2.05, -0.2], [-1.35, -0.2], [-1.35, 0.2], [-2.05, 0.2]]);
      sh.holes.push(circlePath(-1.8, 0, 0.0465), circlePath(-1.55, 0, 0.0465));
      return sh;
    };
    add(
      hydG,
      merge([
        boxGeo(-2.05, -1.35, 0.18, 0.21, -0.2, 0.2),
        boxGeo(-2.05, -2.02, 0.21, 0.63, -0.2, 0.2),
        boxGeo(-1.38, -1.35, 0.21, 0.63, -0.2, 0.2),
        boxGeo(-2.02, -1.38, 0.21, 0.63, -0.2, -0.17),
        tankPlate(topShape, 0.63, 0.66)
      ]),
      matGrey,
      'oilTank'
    );
    shade(
      add(
        hydG,
        merge([
          boxGeo(-2.05, -2.02, 0.18, 0.66, 0.197, 0.2),
          boxGeo(-1.38, -1.35, 0.18, 0.66, 0.197, 0.2),
          boxGeo(-2.02, -1.38, 0.18, 0.21, 0.197, 0.2)
        ]),
        matCut,
        'oilTankEdge'
      )
    );
  }
  const tankOil = shade(add(hydG, boxGeo(-2.02, -1.38, 0, 1, -0.17, 0.172), matOil, 'tankOil'));
  tankOil.position.y = 0.21;
  // 관(바닥과 이어진 뒤판 둘로 받친다)
  add(hydG, tubeGeo(K.SUCTION_PTS, 0.045), matPipe, 'suctionPipe');
  add(hydG, tubeGeo(K.OUT_PTS, 0.045), matPipe, 'pressurePipe');
  add(hydG, tubeGeo(K.RETURN_TUBE_PTS, 0.045), matPipe, 'returnPipe');
  add(hydG, boxGeo(-0.78, -0.62, 0.18, 1.12, -0.16, -0.045), matGrey, 'pipeBackPlateA');
  add(hydG, boxGeo(-1.24, -1.08, 0.18, 1.39, -0.16, -0.1), matGrey, 'pipeBackPlateB');
  // 펌프(닫힌 부품): 바깥 통 + 돌아가는 앞 원판(네 날개)
  add(hydG, cylGeo('z', 0.13, -0.1, 0.1, K.PUMP_C[0], K.PUMP_C[1], 48), paint(0x397da4), 'pump');
  add(hydG, boxGeo(-1.89, -1.71, 1.21, 1.39, -0.25, -0.1), matMid, 'pumpMotor');
  add(hydG, boxGeo(-1.83, -1.77, 0.66, 1.21, -0.2, -0.15), matMid, 'pumpPost');
  const pumpDisc = grp(hydG, 'pumpDisc');
  pumpDisc.position.set(K.PUMP_C[0], K.PUMP_C[1], 0);
  add(pumpDisc, cylGeo('z', 0.105, 0.1, 0.104, 0, 0, 40), paint(0x1d4a66), 'pumpDiscPlate');
  {
    const blades: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 4; k++) {
      const bg = extrude(stadiumShape(0.025, 0, 0.078, 0, 0.016), 0.006, 0, 8);
      bg.translate(0, 0, 0.107);
      bg.rotateZ((k * PI) / 2);
      blades.push(bg);
    }
    shade(add(pumpDisc, merge(blades), paint(0xe6eef3, { roughness: 0.4, metalness: 0 }), 'pumpBlades'));
  }
  // 밸브 둘: 몸통 + 앞면의 밝은 막대 판(가로 = 열림, 세로 = 닫힘)
  const mkValve = (c: readonly [number, number], color: number, name: string): THREE.Group => {
    add(hydG, cylGeo('z', 0.09, -0.1, 0.1, c[0], c[1], 40), paint(color), name);
    const bar = grp(hydG, `${name}Bar`);
    bar.position.set(c[0], c[1], 0);
    shade(add(bar, boxGeo(-0.075, 0.075, -0.012, 0.012, 0.1, 0.106), paint(0xf2f5f7, { roughness: 0.4, metalness: 0 }), `${name}BarPlate`));
    return bar;
  };
  const raiseBar = mkValve(K.RAISE_V_C, 0x3d9463, 'raiseValve');
  const lowerBar = mkValve(K.LOWER_V_C, 0xd98532, 'lowerValve');

  // 기름 점
  const raiseP = K.buildPath(K.RAISE_PTS);
  const commonP = K.buildPath(K.COMMON_PTS);
  const returnP = K.buildPath(K.RETURN_PTS);
  const offRaise = K.mod(raiseP.len, K.DOT_STEP);
  const kmaxOf = (p: K.Path): number => Math.floor(p.len / K.DOT_STEP) + 1;
  const nRaise = kmaxOf(raiseP) + 13 + 1;
  const nCommon = kmaxOf(commonP) + 12 + 1;
  const nReturn = kmaxOf(returnP) + 12 + 1;
  const DOT_Z = 0.06;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 14, 10), glow(0xe68213, 0.55), nRaise + nCommon + nReturn);
  dots.name = 'oilDots';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  dots.renderOrder = 5;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  hydG.add(dots);
  const mD = new THREE.Matrix4();

  // ───────────── 힘 화살표(2단계) ─────────────
  const arrowG = grp(g, 'forceArrows');
  const aCyl = makeArrowY(0.56, 0xe03a2e, 'cylinderForce');
  const aRear = makeArrowY(0.28, 0x19a5d7, 'chainForceRear');
  const aFront = makeArrowY(0.28, 0x19a5d7, 'chainForceFront');
  const aLoad = makeArrowY(0.28, 0x23408e, 'carriedWeight');
  aRear.rotation.z = PI;
  aFront.rotation.z = PI;
  aLoad.rotation.z = PI;
  arrowG.add(aCyl, aRear, aFront, aLoad);

  // ───────────── 이름표 ─────────────
  const T = {
    outer0: tip(frontOuterG, 'tipOuter0', 0, 1.2, 0.482),
    inner0: tip(innerFrontG, 'tipInner0', 0, 1.82, 0.357),
    fork0: tip(forkG, 'tipFork0', 1.17, 0.25, 0.292),
    load0: tip(forkG, 'tipLoad0', 0.8, 0.6, 0.302),
    cw0: tip(truckG, 'tipCw0', -2.05, 0.8, 0.462),
    wheel1: tip(innerG, 'tipWheel1', -0.05, 1.66, 0.203),
    cross1: tip(innerG, 'tipCross1', 0.02, 1.85, 0.317),
    top1: tip(mastG, 'tipTop1', -0.165, 1.6, 0.482),
    anchor1: tip(mastG, 'tipAnchor1', -0.1, 0.43, 0.205),
    cyl1: tip(mastG, 'tipCylinder1', -0.06, 0.96, 0.003),
    fork1: tip(forkG, 'tipFork1', 1.12, 0.25, 0.292),
    carriage1: tip(forkG, 'tipCarriage1', 0.18, 0.87, 0.342),
    tank2: tip(hydG, 'tipTank2', -1.6, 0.195, 0.202),
    pump2: tip(hydG, 'tipPump2', K.PUMP_C[0], K.PUMP_C[1] + 0.115, 0.102),
    raise2: tip(hydG, 'tipRaiseValve2', K.RAISE_V_C[0], K.RAISE_V_C[1] + 0.075, 0.102),
    lower2: tip(hydG, 'tipLowerValve2', K.LOWER_V_C[0], K.LOWER_V_C[1] + 0.075, 0.102),
    cyl2: tip(mastG, 'tipCylinder2', -0.06, 1.02, 0.003)
  };
  interface TagDef {
    stage: number;
    wrap: THREE.Group;
    pos: (h: number) => [number, number, number];
  }
  const tagRoot = grp(g, 'tags');
  const tagDefs: TagDef[] = [];
  const addTag = (stage: number, text: string, k: number, target: THREE.Object3D | null, pos: (h: number) => [number, number, number]): void => {
    const w = named(new THREE.Group(), `tagWrap_${stage}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target));
    w.scale.set(k, k, 1);
    tagRoot.add(w);
    tagDefs.push({ stage, wrap: w, pos });
  };
  const R0 = (X: number, Y: number, Z: number): [number, number, number] => [0.3 + 0.78 * X, 0.0396 + 0.78 * Y, 0.78 * Z];
  addTag(0, '바깥 기둥', 0.72, T.outer0, () => R0(-0.1, 1.75, 1.0));
  addTag(0, '안 기둥', 0.72, T.inner0, (h) => R0(0.15, 2.18 + h, 0));
  addTag(0, '포크', 0.72, T.fork0, (h) => R0(1.25, 0.3 + 2 * h, 0.5));
  addTag(0, '짐', 0.72, T.load0, (h) => R0(0.75, 1.1 + 2 * h, 0.3));
  addTag(0, '균형추', 0.72, T.cw0, () => R0(-2.05, 1.5, 0.3));
  addTag(1, '사슬 바퀴', 0.55, T.wheel1, (h) => [-1.19, 1.72 + h, 0.2]);
  addTag(1, '안 기둥', 0.55, T.cross1, (h) => [-0.25, 1.92 + h, 0]);
  addTag(1, '바깥 기둥', 0.55, T.top1, () => [-1.3, 1.3, 0]);
  addTag(1, '사슬을 묶은 곳', 0.55, T.anchor1, () => [-1.21, 0.6, 0.2]);
  addTag(1, '기름 실린더', 0.55, T.cyl1, () => [-1.25, 0.96, 0.1]);
  addTag(1, '포크', 0.55, T.fork1, (h) => [0.25, 0.13 + 2 * h, 0.3]);
  addTag(1, '포크 받침', 0.55, T.carriage1, (h) => [-0.2, 1.02 + 2 * h, 0.3]);
  addTag(1, '실린더 이동', 0.5, null, () => [1.14, 0.28, -0.1]);
  addTag(1, '포크 이동', 0.5, null, () => [1.64, 0.28, -0.1]);
  addTag(2, '기름통', 0.6, T.tank2, () => [-1.62, 0.16, 0.4]);
  addTag(2, '펌프', 0.6, T.pump2, () => [-1.92, 1.54, 0.1]);
  addTag(2, '올림 밸브', 0.6, T.raise2, () => [-1.2, 1.52, 0.1]);
  addTag(2, '내림 조절 밸브', 0.5, T.lower2, () => [-1.18, 1.0, 0.1]);
  addTag(2, '기름 실린더', 0.6, T.cyl2, () => [-0.56, 1.04, 0.1]);
  addTag(2, '기름이 미는 힘', 0.55, null, (h) => [0.28, 2.46 + h, 0.25]);
  addTag(2, '사슬이 당기는 힘', 0.55, null, (h) => [-0.56, 1.38 + h, 0.25]);
  addTag(2, '짐과 포크의 무게', 0.55, null, (h) => [1.02, 0.46 + 2 * h, 0.45]);

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = { lift: 35 };
  const ctl = { lift: CTL0.lift };
  // 조작을 놓고 자동으로 돌아가는 동안 마지막 조작 값(0.5초 동안 자동 자세로 섞인다)
  const hold = { lift: CTL0.lift };
  // 자동↔조작 이음(실제 시계 0.5초, smoothstep). 정지 중(update 가 안 불림)이면 바로 바꾼다
  const nowS = (): number => performance.now() / 1000;
  let lastUpd = -10;
  let bFrom = 0;
  let bTo = 0;
  let bT0 = -10;
  const blendNow = (): number => {
    const u = Math.min(1, Math.max(0, (nowS() - bT0) / 0.5));
    return bFrom + (bTo - bFrom) * u * u * (3 - 2 * u);
  };
  const blendTo = (x: number): void => {
    if (x === bTo) return;
    bFrom = blendNow();
    bTo = x;
    bT0 = nowS() - lastUpd > 0.15 ? -10 : nowS();
  };
  /** 2단계: 조작으로 올림 거리를 정하면 밸브를 닫고 펌프를 세운다. 펌프가 멈추는 각 */
  let pumpHeld = 0;
  let hNow = 0;
  let hv = 0;
  let cNow = 0;

  const setStageVis = (): void => {
    const s = stage;
    stand0.visible = s === 0;
    stand1.visible = s >= 1;
    if (s === 0) {
      mastG.position.set(0.3, 0.0396, 0);
      mastG.scale.setScalar(0.78);
    } else {
      mastG.position.set(s === 1 ? -0.75 : -0.1, 0, 0);
      mastG.scale.setScalar(1);
    }
    truckG.visible = s === 0;
    mountG.visible = s === 0;
    elbowG.visible = s === 0;
    cylFull.visible = s === 0;
    cylHalfG.visible = s >= 1;
    stubG.visible = s === 1;
    (mastG.getObjectByName('mastFoot') as THREE.Object3D).visible = s >= 1;
    frontOuterG.visible = s === 0;
    innerFrontG.visible = s === 0;
    forkFrontG.visible = s === 0;
    boardG.visible = s === 1;
    hydG.visible = s === 2;
    arrowG.visible = s === 2;
    for (const d of tagDefs) d.wrap.visible = d.stage === s;
  };

  const apply = (): void => {
    const c = K.mod(tm, K.PERIOD);
    cNow = c;
    // 조작 값은 보이는 모든 단계에서 같은 식(h = 올림 거리/100)으로 쓴다. 자동과는 0.5초 동안 섞어 잇는다
    const bm = blendNow();
    const hAuto = K.hAt(tm);
    const h = bm > 1e-6 ? hAuto + ((manual ? ctl.lift : hold.lift) / 100 - hAuto) * bm : hAuto;
    hv = (1 - bm) * K.hvAt(tm);
    hNow = h;
    innerG.position.y = h;
    forkG.position.y = 2 * h;
    const roll = K.rollRot(h);
    for (const w of rollWheels) w.rotation.z = roll;
    for (const w of chainWheels) w.rotation.z = K.wheelRot(h);
    oilInside.scale.y = 0.07 + h;

    // 사슬
    for (let k = 0; k <= K.N_LINK; k++) {
      K.chainAt(k * LP, h, tmp2);
      pinX[k] = tmp2[0];
      pinY[k] = tmp2[1];
    }
    for (let side = 0; side < 2; side++) {
      const z = side === 0 ? 0.17 : -0.17;
      for (let k = 0; k <= K.N_LINK; k++) {
        mM.makeTranslation(pinX[k]!, pinY[k]!, z);
        chainPins.setMatrixAt(side * 51 + k, mM);
      }
      for (let k = 0; k < K.N_LINK; k++) {
        const dx = pinX[k + 1]! - pinX[k]!;
        const dy = pinY[k + 1]! - pinY[k]!;
        mM.makeRotationZ(Math.atan2(dy, dx));
        mM.setPosition((pinX[k]! + pinX[k + 1]!) / 2, (pinY[k]! + pinY[k + 1]!) / 2, z);
        if (k % 2 === 0) chainEven.setMatrixAt(side * 25 + k / 2, mM);
        else chainOdd.setMatrixAt(side * 25 + (k - 1) / 2, mM);
      }
    }
    chainPins.instanceMatrix.needsUpdate = true;
    chainEven.instanceMatrix.needsUpdate = true;
    chainOdd.instanceMatrix.needsUpdate = true;

    if (stage === 1) {
      cylBar.scale.y = Math.max(1e-4, h);
      forkBar.scale.y = Math.max(1e-4, 2 * h);
    }

    if (stage === 2) {
      tankOil.scale.y = K.tankTop(h) - 0.21;
      // 조작 중에는 올림 밸브·내림 밸브를 닫고(막대가 세로) 펌프를 세워 정한 높이에서 받친다
      pumpDisc.rotation.z = K.pumpRot(c) + (pumpHeld - K.pumpRot(c)) * bm;
      raiseBar.rotation.z = K.raiseBarRot(c) + (PI / 2 - K.raiseBarRot(c)) * bm;
      lowerBar.rotation.z = K.lowerBarRot(c) + (PI / 2 - K.lowerBarRot(c)) * bm;
      // 기름 점: 올림 길 · 공통 길 · 내림 길. 닫힌 길의 점은 숨긴다
      const eR = K.openRaise(c);
      const eL = K.openLower(c);
      const vu = K.vUp(c);
      const vd = K.vDown(c);
      let id = 0;
      // 이어지는 길의 맞닿은 끝(J)에 점이 한 번만 그려지도록 한쪽 끝은 열린 구간으로 본다(lo, hi 는 그 어긋남)
      const put = (p: K.Path, base: number, kmin: number, n: number, on: boolean, fadeStart: boolean, fadeEnd: boolean, hide: boolean, lo: number, hi: number): void => {
        for (let j = 0; j < n; j++) {
          const d = K.DOT_STEP * (kmin + j) + base;
          let sc = 0;
          if (on && d >= lo && d <= p.len - hi) {
            sc = 1 - bm;
            if (fadeStart) sc *= K.clamp01(d / 0.03);
            if (fadeEnd) sc *= K.clamp01((p.len - d) / 0.03);
            if (sc > 0) {
              K.pathAt(p, d, tmp2);
              if (hide) {
                const dp = Math.hypot(tmp2[0] - K.PUMP_C[0], tmp2[1] - K.PUMP_C[1]);
                const dr = Math.hypot(tmp2[0] - K.RAISE_V_C[0], tmp2[1] - K.RAISE_V_C[1]);
                const dl = Math.hypot(tmp2[0] - K.LOWER_V_C[0], tmp2[1] - K.LOWER_V_C[1]);
                if (dp < 0.15 || dr < 0.115 || dl < 0.115) sc = 0;
              }
            }
          }
          if (sc > 0) {
            mD.makeScale(sc, sc, sc);
            mD.setPosition(tmp2[0], tmp2[1], DOT_Z);
          } else {
            mD.makeScale(0, 0, 0);
          }
          dots.setMatrixAt(id++, mD);
        }
      };
      put(raiseP, vu + offRaise, -13, nRaise, eR > 0.5, true, false, true, 0, 1e-9);
      put(commonP, vu - vd, -12, nCommon, eR > 0.5 || eL > 0.5, false, true, false, 0, 0);
      put(returnP, vd, -12, nReturn, eL > 0.5, false, true, true, 1e-9, 0);
      dots.instanceMatrix.needsUpdate = true;
      aCyl.position.set(-0.1, 1.88 + h, 0.25);
      aRear.position.set(-0.2, 1.64 + h, 0.25);
      aFront.position.set(0, 1.64 + h, 0.25);
      aLoad.position.set(0.6, 0.57 + 2 * h, 0.35);
    }

    mastG.updateMatrixWorld(true);
    for (const d of tagDefs) {
      const p = d.pos(h);
      d.wrap.position.set(p[0], p[1], p[2]);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    setStageVis();
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const h = hNow;
    const c = cNow;
    if (stage === 0) {
      out.push({ label: '지금', value: hv > 0.001 ? '짐을 올리는 중' : hv < -0.001 ? '무게가 기름을 밀어내는 중' : '멈춤' });
      out.push({ label: '포크가 올라간 거리', value: `${Math.round(200 * h)} cm` });
    } else if (stage === 1) {
      out.push({ label: '실린더가 움직인 거리', value: `${Math.round(100 * h)} cm` });
      out.push({ label: '포크가 땅에서 움직인 거리', value: `${Math.round(200 * h)} cm` });
      out.push({ label: '안 기둥에서 본 포크의 이동', value: `${Math.round(100 * h)} cm` });
      if (h > 0.0005) out.push({ label: '포크 : 실린더', value: '2 : 1' });
    } else {
      const ph = manual ? 1 : K.phase2(c);
      out.push({ label: '지금', value: ['펌프가 기름을 넣는 중', '무게를 받치며 멈춤', '무게가 기름을 밀어내는 중', '다음 동작을 기다리는 중'][ph]! });
      out.push({ label: '하늘색 사슬 힘의 합 : 빨간 실린더 힘', value: '1 : 1' });
      out.push({ label: '빨간 실린더 힘 : 짐과 포크의 무게', value: '2 : 1(안 기둥·사슬의 무게와 마찰을 뺌)' });
    }
    const principle = [
      '실린더가 안 기둥과 위의 사슬 바퀴를 올려요. 사슬의 고정된 쪽은 그대로이므로 포크는 두 배로 올라가요. 내려올 때는 무게가 실린더를 눌러요.',
      '사슬의 전체 길이는 일정해요. 바퀴가 10 cm 올라가면 고정된 쪽은 10 cm 길어지고, 포크 쪽은 10 cm 짧아져요. 바퀴가 올라간 10 cm와 짧아진 10 cm를 합해 포크가 20 cm 올라가요.',
      '양쪽 사슬을 합쳐 보면, 바퀴 앞뒤의 사슬 가닥은 각각 포크의 무게와 같은 힘으로 바퀴를 아래로 당겨요. 그래서 실린더는 그 두 힘의 합을 버텨요. 올릴 때는 펌프가 기름을 밀고, 내릴 때는 무게가 기름을 밀어내요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '올린 포크나 짐 아래에 들어가지 마세요. 포크 위에 타지 마세요. 떨어지거나 끼일 수 있어요. 작동하는 지게차에 가까이 가지 마세요.' });
    out.push({
      label: '메모',
      value:
        (stage === 0 ? '' : '한쪽 앞부분을 떼어 속을 보였어요. ') + '두 실린더를 쓰거나, 사슬을 실린더 몸통에 묶은 지게차도 있어요. 처음에 포크만 올라가고 뒤에 안 기둥이 올라가는 제품도 있어요.'
    });
    const m3 = [
      '뒤쪽 균형추는 짐 때문에 앞으로 넘어지려는 돌림힘에 맞서요. 짐의 무게중심이 앞바퀴에서 멀수록 넘어지기 쉬우니 허용 무게를 줄여야 해요. 올리고 기울이는 움직임도 위험해질 수 있어요.',
      '크기와 부품의 굵기는 실제와 달라요. 바퀴에 감긴 사슬의 핀 간격이 아주 조금 짧아 보여요. 기름이 들어오고 나가는 관은 “기름과 힘”에서 이어서 봐요.',
      '가까운 쪽과 먼 쪽 사슬의 힘을 합쳐, 바퀴의 앞쪽과 뒤쪽에 하늘색 화살표를 하나씩 그렸어요. 안 기둥과 사슬의 무게, 마찰, 처음에 빨라지는 힘은 뺐어요. 실제로는 실린더가 더 큰 힘을 내야 해요. 기름은 빠르게 움직이는 점과 달리 관 전체에 차 있어요.'
    ];
    out.push({ label: '메모', value: m3[stage]! });
    if (stage === 2) out.push({ label: '메모', value: '기름의 길과 밸브를 단순하게 그렸어요. 안전 밸브와 빠르기를 맞추는 밸브의 자리는 제품마다 달라요.' });
    return out;
  };

  const views = [
    { pos: [1.25, 1.75, 3.75] as [number, number, number], target: [-0.1, 1.16, 0] as [number, number, number] },
    { pos: [0.0, 1.75, 4.15] as [number, number, number], target: [0.38, 1.42, 0] as [number, number, number] },
    { pos: [-0.1, 1.95, 4.95] as [number, number, number], target: [-0.4, 1.7, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '짐 올리기', hint: '안 기둥이 올라가는 동안 포크를 보세요. 짐은 안 기둥보다 더 빨리 높이 올라가요.', view: views[0]! },
      { id: 'chain', label: '두 배 거리', hint: '주황은 실린더, 파랑은 포크가 움직인 거리예요. 사슬의 왼쪽 끝은 바깥 기둥에 묶여 있어요.', view: views[1]! },
      { id: 'force', label: '기름과 힘', hint: '기름이 어느 쪽으로 가는지 보세요. 하늘색 사슬 힘 두 개를 합한 길이는 빨간 힘과 같아요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'lift', label: '실린더 올림 거리', min: 0, max: 70, step: 5, value: CTL0.lift, unit: 'cm' }],
    presets: [
      { label: '처음', values: { lift: 0 } },
      { label: '가운데', values: { lift: 35 } },
      { label: '끝까지', values: { lift: 70 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'lift') return;
      if (!manual && blendNow() < 1e-3) pumpHeld = K.pumpRot(K.mod(tm, K.PERIOD));
      ctl.lift = K.clamp(value, 0, 70);
      manual = true;
      blendTo(1);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      hold.lift = ctl.lift;
      ctl.lift = CTL0.lift;
      blendTo(0);
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastUpd = nowS();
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
