// 127 자기 부상 열차 — 차의 팔이 궤도 보의 레일 아래를 감싸고, 팔 안의 전자석이 레일 아랫면의 쇠를 위로 끌어당겨 띄운다.
// 틈 센서가 틈을 재면 조절기가 전류를 바꿔 틈을 지키고, 궤도 코일이 만드는 움직이는 N·S 무늬가 차의 자석을 끌고 간다.
// 설계표 docs/modern100-sheets/127.md · 식은 kit/k127.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 10 초).
// 조작 칸 둘(모든 단계): 「빠르기」(차와 자기장이 오가는 빠르기) · 「무게」(탄 사람).
// 조작 중 상태(빠르기·무게)는 정지 단추를 눌러 update 가 오지 않아도 마지막 update 뒤 250ms 면 목표 값으로 놓는다.
// 좌표는 세계 좌표(x 궤도 방향, y 위, z 앞). 차 그룹 position = (Xv, dy, 0).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';
import { boxGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k127';
import { MdTone } from '../sound';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const OK = 0x2fae5a;
const WARN = 0xf08c1e;
const DARK = new THREE.Color(0x3a4048);
const COL_N = new THREE.Color(0xd8503f);
const COL_S = new THREE.Color(0x3f7fd0);
const SC_RATE = 1.0;
/** 당기는 힘과 무게의 차이를 화살표에서 몇 배로 크게 그리나(메모에 적음) */
const FORCE_X = 6;
/** 틈이 이만큼 어긋나면 센서 빛·조절기 불이 주황, 조절기 글이 바뀐다 */
const GAP_TOL = 0.0025;
/** 「자동으로 보기」로 돌아간 뒤 되먹임을 실시간으로 더 푸는 시간(그동안 자동 값으로 부드럽게 다가감) */
const LIVE_AFTER = 5;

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

/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.045, 0.09, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.045, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
  for (const o of [bar, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
  }
  grp.add(bar, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const a = { grp, bar, head };
  setArrowLen(a, 0.2);
  return a;
}
function setArrowLen(a: { bar: THREE.Mesh; head: THREE.Mesh }, len: number): void {
  const l = Math.max(0.01, len - 0.09);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

/** 두 점 사이의 가는 원기둥(선) */
function segGeo(a: [number, number, number], b: [number, number, number], r: number): THREE.BufferGeometry {
  const A = v3(...a);
  const B = v3(...b);
  const geo = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), B.clone().sub(A).normalize()));
  const m = A.clone().add(B).multiplyScalar(0.5);
  geo.translate(m.x, m.y, m.z);
  return geo;
}

interface Cur {
  xv: number;
  dy: number;
  g: number;
  W: number;
  M: number;
  I: number;
  fm: number;
  c: number;
  sc: number;
  delta: number;
  fvel: number;
  sr: number;
  xf: number;
}

export default function buildD127(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.0));

  // ───────────── 재질 ─────────────
  const matConc = paint(0xb8bcc0);
  const matBeam = paint(0xc9ccd0);
  const matPack = paint(0x56606a, { metalness: 0.5, roughness: 0.45 });
  const matCoilRail = paint(0xffffff, { roughness: 0.5 });
  const matBody = paint(0xe9edf0);
  const matWin = paint(0x33414d, { roughness: 0.25 });
  const matArm = paint(0x8fa2af);
  const matCore = paint(0x4d5a64);
  const matCopper = paint(0xd9822b, { metalness: 0.4, roughness: 0.35 });
  matCopper.emissive.set(0xff9a30);
  matCopper.emissiveIntensity = 0;
  const matN = plastic(0xd8503f, { roughness: 0.75 });
  const matS = plastic(0x3f7fd0, { roughness: 0.75 });
  const matDevice = paint(0x27313a);
  const matWire = paint(0x27313a);
  const matBeamLight = glow(OK, 1.0);
  const matLamp = glow(OK, 1.0);

  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // ───────────── 고정: 기둥·궤도 보·레일·궤도 코일 ─────────────
  add(g, merge([boxGeo(1.38, 1.62, 0.18, 0.8, -0.15, 0.15), boxGeo(-1.62, -1.38, 0.18, 0.8, -0.15, 0.15)]), matConc, 'pillars');
  add(g, boxGeo(-2.15, 2.15, 0.8, 1.1, -0.22, 0.22), matBeam, 'beam');
  add(g, merge([boxGeo(-2.15, 2.15, 1.02, 1.1, 0.22, 0.42), boxGeo(-2.15, 2.15, 1.02, 1.1, -0.42, -0.22)]), matPack, 'statorPack');

  const coilGeo = new THREE.BoxGeometry(0.045, 0.016, 0.16);
  const coils = new THREE.InstancedMesh(coilGeo, matCoilRail, K.NCOIL * 2);
  coils.name = 'statorCoils';
  coils.castShadow = false;
  coils.receiveShadow = true;
  coils.frustumCulled = false;
  {
    const M4 = new THREE.Matrix4();
    for (let i = 0; i < K.NCOIL; i++) {
      M4.makeTranslation(K.coilX(i), 1.012, 0.33);
      coils.setMatrixAt(i, M4);
      M4.makeTranslation(K.coilX(i), 1.012, -0.33);
      coils.setMatrixAt(K.NCOIL + i, M4);
      coils.setColorAt(i, DARK);
      coils.setColorAt(K.NCOIL + i, DARK);
    }
    coils.instanceMatrix.needsUpdate = true;
  }
  g.add(coils);
  // 레일 옆으로 나온 코일 감긴 끝(앞·뒤): 아랫면의 같은 코일 조각과 같은 색
  const coilEnds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.06, 0.005), matCoilRail, K.NCOIL * 2);
  coilEnds.name = 'statorCoilEnds';
  coilEnds.castShadow = false;
  coilEnds.receiveShadow = true;
  coilEnds.frustumCulled = false;
  {
    const M4 = new THREE.Matrix4();
    for (let i = 0; i < K.NCOIL; i++) {
      M4.makeTranslation(K.coilX(i), 1.06, 0.4225);
      coilEnds.setMatrixAt(i, M4);
      M4.makeTranslation(K.coilX(i), 1.06, -0.4225);
      coilEnds.setMatrixAt(K.NCOIL + i, M4);
      coilEnds.setColorAt(i, DARK);
      coilEnds.setColorAt(K.NCOIL + i, DARK);
    }
    coilEnds.instanceMatrix.needsUpdate = true;
  }
  g.add(coilEnds);

  // ───────────── 차 ─────────────
  const carG = named(new THREE.Group(), 'carG');
  g.add(carG);
  add(carG, rboxGeo(-0.8, 0.8, 1.18, 1.85, -0.55, 0.55, 0.1), matBody, 'body');
  add(carG, merge([boxGeo(-0.7, 0.7, 1.55, 1.7, 0.55, 0.555), boxGeo(-0.7, 0.7, 1.55, 1.7, -0.555, -0.55)]), matWin, 'windows');

  // 감싸는 팔: 밑판(양쪽) + 세로 판. +z 쪽 세로 판은 가운데 토막(armMid)과 양 끝 기둥으로 나눠 속 보는 단계에 가운데만 뗀다
  add(carG, merge([boxGeo(-0.78, 0.78, 0.86, 0.9, 0.24, 0.52), boxGeo(-0.78, 0.78, 0.86, 0.9, -0.52, -0.24)]), matArm, 'armBase');
  add(carG, merge([boxGeo(-0.78, 0.78, 0.9, 1.18, -0.52, -0.46), boxGeo(-0.78, -0.62, 0.9, 1.18, 0.46, 0.52), boxGeo(0.62, 0.78, 0.9, 1.18, 0.46, 0.52)]), matArm, 'armPosts');
  const armMid = add(carG, boxGeo(-0.62, 0.62, 0.9, 1.18, 0.46, 0.52), matArm, 'armMid');
  // 속 보는 단계: 가운데 판을 창처럼 잘라 낸 모습 — 아래·위 테두리는 남기고 자른 면은 살구색
  const matCut = paint(0xf2c79b, { roughness: 0.8 });
  const armCut = named(new THREE.Group(), 'armCutG');
  carG.add(armCut);
  add(armCut, merge([boxGeo(-0.62, 0.62, 0.9, 0.928, 0.46, 0.52), boxGeo(-0.62, 0.62, 1.162, 1.18, 0.46, 0.52)]), matArm, 'armLips');
  add(
    armCut,
    merge([
      boxGeo(-0.62, 0.62, 0.928, 0.93, 0.46, 0.52),
      boxGeo(-0.62, 0.62, 1.16, 1.162, 0.46, 0.52),
      boxGeo(-0.62, -0.618, 0.93, 1.16, 0.46, 0.52),
      boxGeo(0.618, 0.62, 0.93, 1.16, 0.46, 0.52)
    ]),
    matCut,
    'armCutFaces'
  );

  // 띄우는 전자석: 철심 + 감은 코일(철심을 .005 크게 감싼 테) + 극 머리(N 빨강·S 파랑)
  {
    const cores: THREE.BufferGeometry[] = [];
    const wind: THREE.BufferGeometry[] = [];
    const headsN: THREE.BufferGeometry[] = [];
    const headsS: THREE.BufferGeometry[] = [];
    for (const sz of [1, -1]) {
      const zA = Math.min(sz * 0.25, sz * 0.41);
      const zB = Math.max(sz * 0.25, sz * 0.41);
      for (let k = 0; k < 5; k++) {
        const cx = (k - 2) * 0.3;
        cores.push(boxGeo(cx - 0.14, cx + 0.14, 0.9, 0.93, zA, zB));
        wind.push(boxGeo(cx - 0.145, cx - 0.14, 0.905, 0.928, zA - 0.005, zB + 0.005));
        wind.push(boxGeo(cx + 0.14, cx + 0.145, 0.905, 0.928, zA - 0.005, zB + 0.005));
        wind.push(boxGeo(cx - 0.14, cx + 0.14, 0.905, 0.928, zB, zB + 0.005));
        wind.push(boxGeo(cx - 0.14, cx + 0.14, 0.905, 0.928, zA - 0.005, zA));
        (k % 2 === 0 ? headsN : headsS).push(boxGeo(cx - 0.14, cx + 0.14, 0.93, 0.944, zA, zB));
      }
    }
    add(carG, merge(cores), matCore, 'liftCores');
    add(carG, merge(wind), matCopper, 'liftWindings');
    add(carG, merge(headsN), matN, 'poleHeadsN');
    add(carG, merge(headsS), matS, 'poleHeadsS');
  }

  // 틈 센서(앞·뒤 양쪽)와 재는 빛
  add(carG, merge([boxGeo(0.76, 0.8, 0.9, 0.944, 0.3, 0.36), boxGeo(0.76, 0.8, 0.9, 0.944, -0.36, -0.3)]), matDevice, 'gapSensors');
  const sensorBeams: THREE.Mesh[] = [];
  for (const sz of [1, -1]) {
    const bg = new THREE.CylinderGeometry(0.006, 0.006, 1, 8);
    bg.translate(0, 0.5, 0);
    const b = named(mesh(bg, matBeamLight), sz > 0 ? 'sensorBeamF' : 'sensorBeamB');
    b.position.set(0.78, 0.944, sz * 0.33);
    b.castShadow = false;
    b.receiveShadow = false;
    b.userData.noAO = true;
    setMM(b, { kind: 'flow' });
    carG.add(b);
    sensorBeams.push(b);
  }

  // 조절기: 차체 밑에 매달림(+z 쪽 팔 안쪽) · 선
  const ctrl = new THREE.Group();
  ctrl.name = 'controllerG';
  carG.add(ctrl);
  add(ctrl, boxGeo(0.05, 0.27, 1.0, 1.18, 0.435, 0.46), matDevice, 'controller');
  add(ctrl, boxGeo(0.27, 0.275, 1.12, 1.15, 0.442, 0.455), matLamp, 'controllerLamp');
  const W2A: [number, number, number] = [0.2, 1.0, 0.445];
  const W2B: [number, number, number] = [0.3, 0.917, 0.415];
  add(ctrl, merge([segGeo([0.78, 0.944, 0.33], [0.78, 0.95, 0.44], 0.008), segGeo([0.78, 0.95, 0.44], [0.78, 1.04, 0.44], 0.008), segGeo([0.78, 1.04, 0.44], [0.27, 1.04, 0.44], 0.008), segGeo(W2A, W2B, 0.008)]), matWire, 'wires');
  // 전류 점: 조절기 → 전자석
  const NDOT = 6;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 10, 8), glow(0xffd23e, 1.0), NDOT);
  dots.name = 'currentDots';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  carG.add(dots);
  const M4 = new THREE.Matrix4();

  // ───────────── 화살표 ─────────────
  const pullA = makeArrow('pullArrow', 0xe03a2e);
  pullA.grp.rotation.z = Math.PI / 2; // 위로
  const weightA = makeArrow('weightArrow', 0x27313a);
  weightA.grp.rotation.z = -Math.PI / 2; // 아래로
  const fieldA = makeArrow('fieldArrow', 0x5ab4e8);
  const dragA = makeArrow('dragArrow', 0xf08c1e);
  g.add(pullA.grp, weightA.grp, fieldA.grp, dragA.grp);

  // ───────────── 지시선 자리 ─────────────
  tipMesh('tipBody', carG, 0, 1.85, 0.3);
  tipMesh('tipArm', carG, 0.5, 1.0, 0.52);
  tipMesh('tipBeam', g, -1.8, 0.92, 0.22);
  tipMesh('tipPillar', g, 1.5, 0.5, 0.15);
  tipMesh('tipMagnet', carG, 0.22, 0.92, 0.415);
  tipMesh('tipSensor', carG, 0.8, 0.92, 0.33);
  tipMesh('tipCtrl', carG, 0.27, 1.07, 0.4475);
  tipMesh('tipPole', carG, -0.3, 0.937, 0.41);
  const tipRail1 = tipMesh('tipRail1', g, 0, 1.012, 0.41);
  const tipRail2 = tipMesh('tipRail2', g, 0, 1.012, 0.41);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface TagDef {
    stages: number[];
    text: string;
    k: number;
    pos: (c: Cur) => [number, number, number];
    target: string | null;
    show?: (c: Cur) => boolean;
  }
  const arrowShown = { pull: 0, weight: 0, field: 0, drag: 0, dragDir: 1, fieldDir: 1 };
  const TAGS: TagDef[] = [
    { stages: [0], text: '차체', k: 0.66, pos: (c) => [c.xv - 0.2, 2.25, 0.75], target: 'tipBody' },
    { stages: [0], text: '궤도 보', k: 0.64, pos: () => [-1.4, 1.5, 0.75], target: 'tipBeam' },
    { stages: [0], text: '감싸는 팔', k: 0.62, pos: (c) => [c.xv + 0.15, 0.42 + c.dy, 1.0], target: 'tipArm' },
    { stages: [0], text: '기둥', k: 0.6, pos: () => [1.25, 0.3, 0.75], target: 'tipPillar' },
    { stages: [1], text: '띄우는 전자석', k: 0.5, pos: (c) => [c.xv + 0.12, 0.79 + c.dy, 0.75], target: 'tipMagnet' },
    { stages: [1], text: '레일 아랫면', k: 0.5, pos: (c) => [c.xv + 0.75, 1.27, 0.75], target: 'tipRail1' },
    { stages: [1], text: '틈 센서', k: 0.48, pos: (c) => [c.xv + 0.72, 0.82 + c.dy, 0.65], target: 'tipSensor' },
    { stages: [1], text: '조절기', k: 0.48, pos: (c) => [c.xv - 0.3, 1.38 + c.dy, 0.75], target: 'tipCtrl' },
    { stages: [1], text: '전자석이 당기는 힘', k: 0.46, pos: (c) => [c.xv + 0.05, 0.944 + c.dy + arrowShown.pull + 0.06, 0.6], target: null },
    { stages: [1], text: '무게', k: 0.46, pos: (c) => [c.xv - 0.2, 1.18 + c.dy - arrowShown.weight - 0.07, 0.6], target: null },
    { stages: [2], text: '궤도 코일(색=자기장)', k: 0.5, pos: (c) => [c.xv + 0.5, 1.5, 0.6], target: 'tipRail2' },
    { stages: [2], text: '차의 자석 N·S', k: 0.5, pos: (c) => [c.xv - 0.45, 0.78 + c.dy, 0.6], target: 'tipPole' },
    { stages: [2], text: '자기장이 움직이는 쪽', k: 0.46, pos: (c) => [c.xv + 0.35 + arrowShown.fieldDir * 0.15, 1.2, 0.43], target: null, show: () => arrowShown.field > 0 },
    { stages: [2], text: '끌려가는 힘', k: 0.46, pos: (c) => [c.xv + arrowShown.dragDir * (arrowShown.drag + 0.06), 0.84 + c.dy, 0.43], target: null, show: () => arrowShown.drag > 0 }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let stage = 0;
  let cc = 0; // 차의 시계(주기 안 시각). 자동이면 시각과 같고, 「빠르기」를 줄이면 달리는 구간만 느리게 간다
  let sc = 1; // 지금 빠르기 비율(0~1)
  let scT = 1;
  let spdManual = false;
  let wMan = false;
  let wBase = 50;
  let wTarget = 50;
  let wEv: { t0: number; d: number }[] = [];
  let mc = 0;
  let offW = 0;
  let oc = 99;
  // 되먹임: 조작 중(과 자동으로 돌아간 뒤 잠깐)은 실시간으로 풀고, 그 밖에는 미리 푼 표(시각만의 식)
  let levLive = false;
  let liveLeft = 0;
  const lev: K.Lev = K.levSteady(20);
  const levTab: K.Lev = K.levSteady(20);
  const setSteady = (W: number): void => {
    lev.x = 0;
    lev.xd = 0;
    lev.ib = K.issOf(W);
  };
  let dotPh = 0;
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  const manW = (): number => {
    let w = wBase;
    for (const e of wEv) w += e.d * K.smooth((mc - e.t0) / K.W_RAMP);
    return K.clamp(w, 0, 100);
  };
  const offF = (): number => 1 - K.smooth(oc / 0.6);
  /** 되먹임에 넣는 무게 */
  const inW = (): number => (wMan ? manW() : K.clamp(K.weightAuto(cc) + offW * offF(), 0, 100));

  const cur: Cur = { xv: 0, dy: 0, g: K.G0, W: 20, M: 1.08, I: 91, fm: 1, c: 0, sc: 1, delta: 0, fvel: 0, sr: 0, xf: 0 };
  const fp: [number, number, number] = [0, 0, 0];
  const tmpCol = new THREE.Color();

  const apply = (): void => {
    const W = levLive ? inW() : K.weightAuto(cc);
    const s = levLive ? lev : K.levAuto(cc, levTab);
    const o = K.levOut(s, W);
    const gap = K.G0 + K.clamp(s.x, -0.02, 0.02);
    const mo = K.motion(cc);
    cur.c = cc;
    cur.sc = sc;
    cur.W = W;
    cur.M = K.massOf(W);
    cur.g = gap;
    cur.dy = -(gap - K.G0);
    cur.I = o.I;
    cur.fm = o.fm;
    cur.xv = mo.x;
    cur.delta = K.deltaOf(cc, sc);
    cur.xf = cur.xv + K.TAU_P + cur.delta;
    cur.fvel = K.fieldVel(cc, sc);
    cur.sr = K.speedRatio(cc, sc);
    carG.position.set(cur.xv, cur.dy, 0);

    // 궤도 코일 색: 세기 |B|, 부호 N 빨강·S 파랑. 빠르기가 0 이면 모두 꺼진 색
    const power = K.clamp(sc * 4, 0, 1);
    const col = tmpCol;
    for (let i = 0; i < K.NCOIL; i++) {
      const b = K.fieldAt(K.coilX(i), cur.xf);
      col.copy(DARK).lerp(b >= 0 ? COL_N : COL_S, Math.abs(b) * power);
      coils.setColorAt(i, col);
      coils.setColorAt(K.NCOIL + i, col);
      coilEnds.setColorAt(i, col);
      coilEnds.setColorAt(K.NCOIL + i, col);
    }
    if (coils.instanceColor) coils.instanceColor.needsUpdate = true;
    if (coilEnds.instanceColor) coilEnds.instanceColor.needsUpdate = true;

    // 전자석 코일 빛, 틈 센서와 빛
    matCopper.emissiveIntensity = K.clamp((0.8 * (cur.I - 50)) / 95, 0, 1);
    const ok = Math.abs(gap - K.G0) < GAP_TOL;
    matBeamLight.color.set(ok ? OK : WARN);
    matBeamLight.emissive.set(ok ? OK : WARN);
    matLamp.color.set(ok ? OK : WARN);
    matLamp.emissive.set(ok ? OK : WARN);
    for (const b of sensorBeams) {
      b.scale.y = gap;
      b.visible = stage === 1;
    }

    // 단계별 보이기: 속 보는 단계(전자석·센서·조절기, 극과 코일)에서는 +z 쪽 팔의 가운데 세로 판만 뗀다
    armMid.visible = stage === 0;
    armCut.visible = stage >= 1;
    ctrl.visible = stage <= 1;
    dots.visible = stage === 1;
    if (stage === 1) {
      for (let k = 0; k < NDOT; k++) {
        const f = (((dotPh + k / NDOT) % 1) + 1) % 1;
        M4.makeTranslation(W2A[0] + (W2B[0] - W2A[0]) * f, W2A[1] + (W2B[1] - W2A[1]) * f, W2A[2] + (W2B[2] - W2A[2]) * f);
        dots.setMatrixAt(k, M4);
      }
      dots.instanceMatrix.needsUpdate = true;
    }

    // 1단계 화살표(당기는 힘과 무게의 차이는 FORCE_X 배로 크게)
    const unit = 0.22 / 1.2;
    arrowShown.weight = Math.max(0.05, unit * cur.M);
    arrowShown.pull = Math.max(0.05, unit * cur.M * (1 + FORCE_X * (cur.fm - 1)));
    pullA.grp.visible = stage === 1;
    weightA.grp.visible = stage === 1;
    pullA.grp.position.set(cur.xv, 0.944 + cur.dy, 0.33);
    setArrowLen(pullA, arrowShown.pull);
    weightA.grp.position.set(cur.xv - 0.25, 1.18 + cur.dy, 0.33);
    setArrowLen(weightA, arrowShown.weight);

    // 2단계 화살표
    const showField = stage === 2 && Math.abs(cur.fvel) > 0.02;
    arrowShown.field = showField ? 0.3 : 0;
    fieldA.grp.visible = showField;
    if (showField) {
      arrowShown.fieldDir = cur.fvel > 0 ? 1 : -1;
      fieldA.grp.position.set(cur.xv + 0.35, 1.06, 0.43);
      fieldA.grp.rotation.y = cur.fvel > 0 ? 0 : Math.PI;
      setArrowLen(fieldA, 0.3);
    }
    const showDrag = stage === 2 && Math.abs(cur.delta) >= 0.008;
    arrowShown.drag = showDrag ? 0.3 * Math.min(1, Math.abs(cur.delta) / K.DELTA_MAX) : 0;
    dragA.grp.visible = showDrag;
    if (showDrag) {
      arrowShown.dragDir = cur.delta > 0 ? 1 : -1;
      dragA.grp.position.set(cur.xv, 0.92 + cur.dy, 0.43);
      dragA.grp.rotation.y = cur.delta > 0 ? 0 : Math.PI;
      setArrowLen(dragA, Math.max(0.1, arrowShown.drag));
    }

    // 지시선 자리(레일 위의 점은 차를 따라 옮긴다)
    tipRail1.position.x = cur.xv + 0.45; // 조절기(x .05~.27) 뒤가 아닌, 창으로 보이는 자리
    tipRail2.position.x = cur.xv + 0.55;

    for (const { w, def } of wraps) {
      const p = def.pos(cur);
      w.position.set(p[0], p[1], p[2]);
      w.visible = def.stages.includes(stage) && (def.show === undefined || def.show(cur));
    }

    fp[0] = cur.xv;
    fp[1] = 0;
    fp[2] = 0;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // 정지 중(또는 정지를 막 눌러 update 가 오지 않는) 때: 진행 중이던 조작을 모두 목표 값으로 끝낸다
  const finishLev = (): void => {
    if (wMan) {
      wBase = wTarget;
      wEv = [];
      setSteady(wTarget);
    } else {
      levLive = false;
      offW = 0;
    }
    oc = 99;
  };
  const settle = (): void => {
    if (!stopped()) return;
    const busy = wMan ? wEv.length > 0 || lev.x !== 0 || lev.xd !== 0 : levLive;
    if (sc === scT && !busy && oc >= 0.6) return;
    sc = scT;
    finishLev();
    apply();
  };

  const setControl = (id: string, v: number): void => {
    if (id === 'speed') {
      scT = K.clamp(v, 0, 100) / 100;
      spdManual = true;
      if (stopped()) sc = scT;
    } else if (id === 'weight') {
      const tgt = K.clamp(v, 0, 100);
      if (!wMan) {
        // 지금 그려진 상태에서 이어 푼다
        const w0 = cur.W;
        if (!levLive) {
          K.levAuto(cc, lev);
          levLive = true;
        }
        wMan = true;
        wBase = w0;
        wTarget = w0;
        wEv = [];
        mc = 0;
        offW = 0;
        oc = 99;
      }
      if (stopped()) {
        wBase = tgt;
        wTarget = tgt;
        wEv = [];
        setSteady(tgt);
      } else if (Math.abs(tgt - wTarget) > 1e-9) {
        wEv.push({ t0: mc, d: tgt - wTarget });
        wTarget = tgt;
      }
    } else return;
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const out: MovementNote[] = [];
    out.push({ label: '틈', value: `약 ${((10 * cur.g) / 0.06).toFixed(1)}mm (화면은 크게 그림)` });
    out.push({ label: '띄우는 전류', value: `${cur.I.toFixed(0)}%` });
    const dg = cur.g - K.G0;
    const gc = dg > GAP_TOL ? '틈이 커져 전류를 늘림' : dg < -GAP_TOL ? '틈이 작아져 전류를 줄임' : '알맞은 틈을 지킴';
    out.push({ label: '조절기', value: gc });
    out.push({ label: '탄 사람', value: `${cur.W.toFixed(0)}%` });
    out.push({ label: '차의 빠르기', value: `${(100 * Math.abs(cur.sr)).toFixed(0)}%` });
    const principle = [
      '바퀴가 닿지 않아 구르는 소리와 마찰이 없어요. 띄우는 것과 미는 것은 다른 일이에요. 양 끝에 서 있는 동안 사람이 타고 내려요.',
      '전자석은 가까울수록 세게 당겨요. 그래서 센서가 틈을 재고 조절기가 전류를 바꿔 틈을 지켜요. 사람이 타면 무게가 당기는 힘보다 커져 차가 조금 내려가고(틈이 커짐), 조절기가 전류를 늘려 다시 끌어올려요.',
      '궤도 코일의 전류가 차례로 바뀌면 N·S 무늬가 옮겨 가요. 차의 자석이 맞은편 극에 끌려 같은 빠르기로 따라가요. 무늬가 조금 앞서면 앞으로, 조금 뒤처지면 뒤로(브레이크) 끌어요. 차가 끝에 서 있을 때는 무늬도 멈춰요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '틈(실제 약 1cm)을 아주 크게, 차를 짧게 그렸어요. 차는 궤도의 짧은 토막 위만 오가요. 사람은 그리지 않고 무게 %로 나타냈어요. 옆을 잡는 자석, 비상 썰매, 전기를 받는 장치는 뺐어요.' });
    out.push({ label: '메모', value: '빨강은 N극, 파랑은 S극이에요. 궤도에 코일을 까는 방식(긴 고정자)을 골랐고, 코일은 짧은 토막으로 단순하게, 궤도 전체에 칠했어요(실제 3상 감김은 겹쳐 있고, 차가 있는 구간에만 전기를 넣어요). 우리나라 도시형 자기 부상 열차도 끌어당겨 띄우지만, 미는 방식은 달라요.' });
    if (stage === 1) out.push({ label: '메모', value: '앞쪽 팔 세로 판의 가운데를 창처럼 잘라 냈어요(살구색이 자른 면). 노란 점은 조절기에서 전자석으로 가는 전류예요(선은 하나만 그렸어요). 당기는 힘과 무게 화살표의 차이는 6배로 크게 그렸어요(실제로는 거의 같아요).' });
    if (stage === 2) out.push({ label: '메모', value: '앞쪽 팔 세로 판의 가운데를 창처럼 잘라 냈어요(살구색이 자른 면). 조절기는 숨겼어요.' });
    return out;
  };

  const tone = new MdTone('sine');

  return {
    group: g,
    stages: [
      { id: 'look', label: '떠서 달리기', hint: '차가 궤도에 닿지 않고 떠서 오가요. 바퀴 없이 무엇이 띄우고 무엇이 밀까요?', view: { pos: [0.15, 2.05, 3.4], target: [0, 1.05, 0] } },
      { id: 'lift', label: '틈을 재는 전자석', hint: '센서가 틈을 재요. 틈이 커지면 조절기가 전류를 늘려 다시 끌어올려요.', view: { pos: [0.8, 1.1, 1.35], target: [0.22, 0.99, 0.3] } },
      { id: 'push', label: '움직이는 자기장', hint: '궤도 코일의 빨강(N)·파랑(S) 무늬가 옮겨 가요. 차의 자석이 맞은편 극에 끌려 따라가요.', view: { pos: [0.1, 0.92, 1.85], target: [0, 0.98, 0.3] } }
    ],
    setStage,
    hasSound: true,
    notes,
    followPoint: () => {
      settle();
      return stage >= 1 ? fp : null;
    },
    controls: [
      { id: 'speed', label: '빠르기 (움직이는 자기장)', min: 0, max: 100, step: 10, value: 100, unit: '%' },
      { id: 'weight', label: '무게 (탄 사람)', min: 0, max: 100, step: 10, value: 50, unit: '%' }
    ],
    presets: [
      { label: '멈춰 뜨기', values: { speed: 0 } },
      { label: '달리기', values: { speed: 100 } },
      { label: '가볍게', values: { weight: 0 } },
      { label: '무겁게', values: { weight: 100 } }
    ],
    setControl,
    resetControls(): void {
      if (!wMan && !spdManual) return;
      const stp = stopped();
      if (spdManual) {
        spdManual = false;
        scT = 1;
        if (stp) sc = 1; // 재생 중이면 update 에서 1 로 천천히 올린다
      }
      if (wMan) {
        const w0 = cur.W;
        wMan = false;
        wEv = [];
        if (stp) {
          levLive = false;
          offW = 0;
          oc = 99;
        } else {
          // 되먹임은 계속 실시간으로 풀고, 넣는 무게만 0.6초에 걸쳐 자동 값으로 옮긴다
          offW = w0 - K.weightAuto(cc);
          oc = 0;
          liveLeft = LIVE_AFTER;
        }
      }
      apply();
    },
    isManual: () => wMan || spdManual,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      const ad = Math.abs(d);
      if (sc !== scT) sc += K.clamp(scT - sc, -SC_RATE * ad, SC_RATE * ad);
      cc = K.advance(cc, d, sc);
      mc += ad;
      oc += ad;
      if (wEv.length > 0) {
        // 끝난 사건(무게가 다 옮겨 간 것)은 무게 바탕에 합친다
        const keep: { t0: number; d: number }[] = [];
        for (const e of wEv) {
          if (mc - e.t0 > K.W_RAMP) wBase += e.d;
          else keep.push(e);
        }
        wEv = keep;
      }
      if (levLive) {
        // 되감기·큰 건너뛰기는 거꾸로 풀 수 없으므로 맞춰진 상태로 놓는다
        if (d < 0 || ad > 0.25) finishLev();
        else K.levStep(lev, inW(), ad);
        if (levLive && !wMan) {
          liveLeft -= ad;
          if (liveLeft <= 0 && oc >= 0.6) levLive = false;
        }
      }
      dotPh += ad * 1.2 * (K.clamp(cur.I, 0, 200) / 100);
      apply();
      const s = Math.abs(cur.sr);
      tone.set(90 + 260 * s, speed > 0 ? 0.15 * s : 0);
    },
    view: { pos: [0.15, 2.05, 3.4], target: [0, 1.05, 0] },
    dispose(): void {
      tone.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
