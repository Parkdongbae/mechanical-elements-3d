// 041 원심 클러치 — 엔진 쪽 판이 빨라지면 무거운 조각이 핀을 축으로 벌어져 바깥 통에 닿고, 처음에는 미끄러지며 열이 난다.
// 마찰이 통의 저항보다 커지면 통이 돌기 시작해 판과 같은 빠르기가 되고, 느려지면 용수철이 조각을 다시 떼어 놓는다.
// 설계표 docs/modern100-sheets/041.md · 식은 kit/k041.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 16 초), 조작 없음.
// 좌표: 축의 중심 O = (0, 1.62), 앞이 +z. spinRoot 는 O 에 놓고, 그 아래 inputSpin 과 drumSpin 은 서로 다른 회전 그룹이다(반시계가 +).
// 세 조각은 위쪽 핀 조각을 O 둘레로 120° 씩 돌린 unit 그룹이다(음수 scale 을 쓰지 않는다). 조각 그룹의 원점은 회전 핀이다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePts, extrude, lathe, merge, mesh, pathFrom, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k041';

const DEG = K.DEG;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const DARK_GREEN = 0x268b4b;
const BROWN = 0x6b4938;
const PINK = 0xd14fa0;
const YELLOW = 0xf2c230;
const RED = 0xe03a2e;
const BEAR = 0x637d8e;
const OY = 1.62;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** z 축 관(속이 빈 원통, 단면은 첫 점을 끝에 더해 닫는다): 반지름 rIn ~ rOut, z0 ~ z1 */
function zTube(rIn: number, rOut: number, z0: number, z1: number, segs: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1, 0), segs);
  g.rotateX(Math.PI / 2);
  return g;
}

/** 부채꼴 고리의 윤곽: 반지름 r0 ~ r1, 각 a0 ~ a1(도, 실제 좌표), step 도마다 점. (cx, cy) 만큼 옮긴다 */
function sectorPts(r0: number, r1: number, a0: number, a1: number, step: number, cx = 0, cy = 0): V2[] {
  const n = Math.max(1, Math.round((a1 - a0) / step));
  const out: V2[] = [];
  for (let k = 0; k <= n; k++) {
    const a = (a0 + ((a1 - a0) * k) / n) * DEG;
    out.push([cx + r1 * Math.cos(a), cy + r1 * Math.sin(a)]);
  }
  for (let k = n; k >= 0; k--) {
    const a = (a0 + ((a1 - a0) * k) / n) * DEG;
    out.push([cx + r0 * Math.cos(a), cy + r0 * Math.sin(a)]);
  }
  return out;
}

/** 윤곽을 압출해 z0 ~ z1 의 판으로 */
function slab(pts: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shapeFrom(pts), z1 - z0, 0, 1);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 부품 면 위의 보이지 않는 작은 삼각형(지시선이 닿는 자리) */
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

/** 깊이 검사를 끄고 나중에 그리는 화살표. 로컬 +x 로 뻗고 set(길이)로 길이를 바꾼다(머리는 늘 +x 를 향함) */
const HEAD = 0.1;
function makeArrow(color: number, name: string, z: number): { grp: THREE.Group; set: (len: number) => void; place: (x: number, y: number, angle: number) => void } {
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const grp = new THREE.Group();
  grp.name = name;
  const sg = new THREE.CylinderGeometry(0.018, 0.018, 1, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.05, HEAD, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(HEAD / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const set = (len: number): void => {
    shaft.scale.x = Math.max(0.005, len - HEAD);
    head.position.x = len - HEAD;
  };
  set(0.3);
  const place = (x: number, y: number, angle: number): void => {
    grp.position.set(x, y, z);
    grp.rotation.z = angle;
  };
  return { grp, set, place };
}

/** 반시계 방향 회전 화살표(호 a0 ~ a1 도 + 끝의 화살촉) */
function arcArrow(r: number, a0: number, a1: number, name: string): THREE.Group {
  const mat = glow(0xd8362f, 0.85);
  const g = new THREE.Group();
  g.name = name;
  g.add(mesh(extrude(annularSector(r - 0.02, r + 0.02, a0 * DEG, a1 * DEG), 0.014, 0.004, 16), mat));
  const ae = a1 * DEG;
  const head = new THREE.ConeGeometry(0.05, 0.14, 16);
  head.rotateX(Math.PI / 2);
  head.rotateY(Math.PI / 2);
  head.rotateZ(Math.atan2(Math.cos(ae), -Math.sin(ae)));
  head.translate(Math.cos(ae) * r, Math.sin(ae) * r, 0);
  g.add(mesh(head, mat));
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(g, { kind: 'arrow', r, ccw: true });
  return g;
}

export default function buildD041(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.2, 3.8));

  // ───────────── 재질 ─────────────
  const matSteel = steel();
  const matBlue = paint(BLUE);
  const matWhite = paint(0xffffff);
  const matGreen = paint(GREEN);
  const matDarkGreen = paint(DARK_GREEN);
  const matYellow = paint(YELLOW);
  const matShoe = paint(ORANGE);
  const matLining = paint(BROWN, { roughness: 0.7 });
  const matBear = paint(BEAR);
  const matGlow = glow(0xff5b24, 1);
  matGlow.transparent = true;
  matGlow.depthWrite = false;
  matGlow.opacity = 0;

  // ───────────── 받침판 두 개(세계 좌표, 바닥 y 0.18 에 선다) ─────────────
  const bearing = (name: string, hole: number, z0: number, z1: number): THREE.Mesh => {
    const s = shapeFrom([[-0.3, 0.18], [0.3, 0.18], [0.3, 1.92], [-0.3, 1.92]]);
    s.holes.push(pathFrom(circlePts(hole, 64, 0, OY)));
    const geo = extrude(s, z1 - z0, 0, 1);
    geo.translate(0, 0, (z0 + z1) / 2);
    return named(mesh(geo, matBear), name);
  };
  g.add(bearing('drumBearing', 0.213, -0.95, -0.8), bearing('inputBearing', 0.102, -1.3, -1.18));

  const spinRoot = named(new THREE.Group(), 'spinRoot');
  spinRoot.position.set(0, OY, 0);
  g.add(spinRoot);
  const inputSpin = named(new THREE.Group(), 'inputSpin');
  const drumSpin = named(new THREE.Group(), 'drumSpin');
  const still = named(new THREE.Group(), 'still');
  spinRoot.add(inputSpin, drumSpin, still);

  // ───────────── 엔진 쪽(inputSpin): 축 · 원판 · 판 · 표시 ─────────────
  inputSpin.add(named(mesh(cylGeo('z', 0.1, -1.35, 0.2, 0, 0, 64), matSteel), 'inputShaft'));
  inputSpin.add(named(mesh(cylGeo('z', 0.28, -1.42, -1.35, 0, 0, 64), matBlue), 'inputDisc'));
  inputSpin.add(named(mesh(boxGeo(0.03, 0.26, -0.0175, 0.0175, -1.426, -1.42), matWhite), 'inputDiscMark'));
  {
    const prof: V2[] = [[0.1, -0.27], [1.02, -0.27], [1.02, -0.19], [0.22, -0.19], [0.22, 0.1], [0.1, 0.1], [0.1, -0.27]];
    const pg = lathe(prof, 128);
    pg.rotateX(Math.PI / 2);
    inputSpin.add(named(mesh(pg, matBlue), 'inputPlate'));
    // 판 앞면의 흰 표시: 반지름 0.46 ~ 0.78, 각 50°, 너비 0.035
    const mk = boxGeo(0.46, 0.78, -0.0175, 0.0175, -0.19, -0.184);
    mk.rotateZ(50 * DEG);
    inputSpin.add(named(mesh(mk, matWhite), 'inputMark'));
  }

  // ───────────── 조각 셋(위쪽 핀 조각을 O 둘레로 120° 씩 돌린 unit) ─────────────
  // 조각의 로컬 좌표 = 닿은 자세의 실제 좌표 − 핀 자리(0, 0.92). 핀의 반대(뒤)쪽, 즉 핀에서 시계 방향으로 뻗는다(각 −8° ~ 76°)
  const A0 = -8;
  const A1 = 76;
  const PY = K.PIN_R;
  const loc = (x: number, y: number): V2 => [x, y - PY];
  const bodyGeo = (() => {
    const parts: THREE.BufferGeometry[] = [];
    parts.push(slab(sectorPts(0.97, 1.13, A0, A1, 0.5, 0, -PY), -0.16, 0.16));
    // 목: 핀 자리 → (r 1.04, 각 71°). 핀 구멍 반지름 0.047(핀과의 틈 0.002)
    const nk = loc(1.04 * Math.cos(71 * DEG), 1.04 * Math.sin(71 * DEG));
    const neck = stadiumShape(0, 0, nk[0], nk[1], 0.08);
    neck.holes.push(pathFrom(circlePts(0.047, 48)));
    const ng = extrude(neck, 0.28, 0, 24);
    parts.push(ng);
    const eye = shapeFrom(circlePts(0.11, 64));
    eye.holes.push(pathFrom(circlePts(0.047, 48)));
    parts.push(extrude(eye, 0.3, 0, 1));
    // 귀: (r 1.03, 각 0°) → (r 0.88, 각 0°), 반폭 0.05
    const e0 = loc(1.03, 0);
    const e1 = loc(K.E_R, 0);
    parts.push(extrude(stadiumShape(e0[0], e0[1], e1[0], e1[1], 0.05), 0.24, 0, 24));
    return merge(parts);
  })();
  const liningGeo = slab(sectorPts(1.13, K.LINING_OUT, A0, A1, 0.5, 0, -PY), -0.16, 0.16);
  const glowGeo = slab(sectorPts(1.16, 1.195, A0, A1, 0.5, 0, -PY), 0.162, 0.165);
  const earLoc = loc(K.E_R, 0);
  const pinGeo = cylGeo('z', 0.045, -0.19, 0.24, 0, PY, 32);
  const postGeo = cylGeo('z', 0.03, -0.19, 0.3, K.K_REAL[0], K.K_REAL[1], 24);
  const earPinGeo = cylGeo('z', 0.022, 0.12, 0.3, earLoc[0], earLoc[1], 20);
  // 용수철: 끝 고리는 고리 면이 용수철 축에 수직이라 z 방향 핀이 고리의 살을 뚫으므로, 공용 끝 고리를 지우고 핀을 감싸는 고리를 단다.
  // 고리 반지름은 코일의 양 끝 점(축에서 r, 끝에서 wire 안쪽)이 고리의 중심선 위에 놓이게 정한다.
  const SPR_R = 0.055;
  const SPR_W = 0.012;
  const hookR = Math.hypot(SPR_W, SPR_R);
  const hookGeo = new THREE.TorusGeometry(hookR, SPR_W, 8, 40);

  interface Unit {
    shoe: THREE.Group;
    glow: THREE.Mesh;
    spring: ReturnType<typeof coilSpring>;
    hookEnd: THREE.Mesh;
  }
  const units: Unit[] = [];
  let liningMesh0!: THREE.Mesh;
  let shoeMesh0!: THREE.Mesh;
  let pinMesh0!: THREE.Mesh;
  let hookStart0!: THREE.Mesh;
  for (let k = 0; k < 3; k++) {
    const unit = named(new THREE.Group(), `unit${k}`);
    unit.rotation.z = k * 120 * DEG;
    inputSpin.add(unit);
    const pin = named(mesh(pinGeo, matSteel), `pivotPin${k}`);
    const post = named(mesh(postGeo, matSteel), `springPost${k}`);
    unit.add(pin, post);
    const shoe = named(new THREE.Group(), `shoeGroup${k}`);
    shoe.position.set(0, PY, 0);
    unit.add(shoe);
    const body = named(mesh(bodyGeo, matShoe), `shoe${k}`);
    const lining = named(mesh(liningGeo, matLining), `lining${k}`);
    const gl = named(mesh(glowGeo, matGlow), `heatGlow${k}`);
    gl.castShadow = false;
    gl.receiveShadow = false;
    gl.visible = false;
    gl.userData.noAO = true;
    setMM(gl, { kind: 'flow' });
    const earPin = named(mesh(earPinGeo, matSteel), `springPin${k}`);
    shoe.add(body, lining, gl, earPin);
    const spring = coilSpring(`spring${k}`, 7, SPR_R, SPR_W, PINK);
    const endRing = spring.group.getObjectByName(`spring${k}End`);
    if (endRing) {
      spring.group.remove(endRing);
      (endRing as THREE.Mesh).geometry.dispose();
    }
    const coil = spring.group.getObjectByName(`spring${k}`) as THREE.Mesh;
    const hookStart = named(mesh(hookGeo, coil.material as THREE.Material), `springHookK${k}`);
    const hookEnd = named(mesh(hookGeo, coil.material as THREE.Material), `springHookE${k}`);
    spring.group.add(hookStart, hookEnd);
    spring.group.position.set(K.K_REAL[0], K.K_REAL[1], 0.25);
    unit.add(spring.group);
    units.push({ shoe, glow: gl, spring, hookEnd });
    if (k === 0) {
      liningMesh0 = lining;
      shoeMesh0 = body;
      pinMesh0 = pin;
      hookStart0 = hookStart;
    }
  }

  // ───────────── 바깥 통과 출력축(drumSpin) ─────────────
  drumSpin.add(named(mesh(zTube(K.DRUM_IN, 1.32, -0.3, 0.22, 720), matGreen), 'drumRim'));
  drumSpin.add(named(mesh(zTube(0.13, 1.32, -0.4, -0.3, 720), matDarkGreen), 'drumWeb'));
  drumSpin.add(named(mesh(zTube(0.13, 0.21, -0.95, -0.4, 96), matGreen), 'outputTube'));
  drumSpin.add(named(mesh(zTube(0.21, 0.38, -0.66, -0.58, 96), matGreen), 'outputDisc'));
  {
    // 통 앞 테의 노란 부채꼴(r 1.22 ~ 1.30, 각 −2° ~ 2°)
    drumSpin.add(named(mesh(slab(sectorPts(1.22, 1.3, -2, 2, 1), 0.22, 0.226), matYellow), 'drumMark'));
    // 뒤쪽 벽의 노란 선(r 0.45 ~ 1.18, 너비 0.04)
    drumSpin.add(named(mesh(boxGeo(0.45, 1.18, -0.02, 0.02, -0.406, -0.4), matYellow), 'outputMark'));
  }

  // ───────────── 화살표 ─────────────
  const springPull = makeArrow(0xffd23e, 'springPull', 0.31);
  const normalPush = makeArrow(RED, 'normalPush', 0.2);
  const frictionOnDrum = makeArrow(0xffffff, 'frictionOnDrum', 0.24);
  spinRoot.add(springPull.grp, normalPush.grp, frictionOnDrum.grp);
  const inputTurn = arcArrow(0.16, 20, 280, 'inputTurn');
  inputTurn.position.set(0, 0, 0.22);
  const drumTurn = arcArrow(1.36, 55, 125, 'drumTurn');
  drumTurn.position.set(0, 0, 0.24);
  spinRoot.add(inputTurn, drumTurn);

  // ───────────── 지시선이 닿는 자리(눈에 보이는 그 부품의 면 위의 보이지 않는 작은 삼각형) ─────────────
  // 도는 둥근 부품(통·판·원판)의 점은 멈춘 그룹(still)에 둔다: 둥근 면 위의 점은 돌아도 늘 그 부품 위다
  const P = (r: number, aDeg: number): [number, number] => [r * Math.cos(aDeg * DEG), r * Math.sin(aDeg * DEG)];
  tip(still, 'tipDrumBack', 0.76, 0.45, -0.402);
  tip(still, 'tipOutDisc', 0.22, 0.2, -0.662);
  tip(still, 'tipInDisc', -0.12, 0.12, -1.422);
  tip(still, 'tipRim1', ...P(1.26, 135), 0.222);
  tip(still, 'tipRim2', ...P(1.26, 8), 0.222);
  // 엔진 쪽 판 앞면: 허브(r 0.22)와 용수철 고리(r 0.27 이상) 사이의 빈 고리
  tip(still, 'tipPlate', ...P(0.25, 225), -0.182);
  tip(pinMesh0, 'tipPin', 0, PY, 0.2405);
  {
    const l1 = P(1.15, 25);
    tip(liningMesh0, 'tipLining', l1[0], l1[1] - PY, 0.161);
    const s1 = P(1.05, 65);
    tip(shoeMesh0, 'tipShoe', s1[0], s1[1] - PY, 0.161);
    const a = -100 * DEG;
    tip(hookStart0, 'tipSpring', hookR * Math.cos(a), hookR * Math.sin(a), SPR_W + 0.0001);
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const D = K.newDrive();
  const ear: [number, number] = [0, 0];

  // ───────────── 조작 상태 ─────────────
  // 「가속」 레버를 당긴 정도 0~100% → 엔진 쪽 판의 목표 빠르기. 판의 빠르기·통의 빠르기·조각의 벌어짐·마찰·열은 자동 움직임과 같은 식을 시간 걸음으로 이어서 푼다.
  // 조작을 끝내면 레버를 놓은 것으로 보고 통이 멈출 때까지 같은 식으로 이어 간 뒤 자동 움직임(p = 0, 공회전)으로 잇는다. 도는 각은 이어서 세고, 잇는 자리의 각은 변하지 않는 상수로 더한다.
  const man = K.newMan();
  let simOn = false; // 조작 걸음이 그림을 정함(조작 중이거나 자동으로 돌아가는 중)
  let manual = false;
  let lever = 0;
  let lastSpeed = 1;
  let offT = 0;
  let offV = 0;
  const SUB = 1 / 60;
  const handover = (): void => {
    simOn = false;
    manual = false;
    offT = man.theta;
    offV = man.vartheta;
    tm = 0;
  };
  const atRest = (): boolean => man.om <= K.OM_IDLE + 1e-9 && man.w <= 0;
  const advance = (span: number): void => {
    if (!(span > 0)) return;
    const n = Math.min(900, Math.max(1, Math.ceil(span / SUB)));
    const h = span / n;
    for (let i = 0; i < n; i++) {
      K.stepMan(man, h);
      if (!manual && atRest()) {
        handover();
        return;
      }
    }
  };

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    show: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, x: number, y: number, z: number, show: () => boolean = () => true): THREE.Group => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : (g.getObjectByName(target) ?? w)));
    w.scale.setScalar(k);
    w.position.set(x, y, z);
    tagRoot.add(w);
    labs.push({ w, stage: st, show });
    return w;
  };
  const hot = (): boolean => D.heat > 0.03;
  const pushing = (): boolean => D.N > 0.005;
  const dragging = (): boolean => D.F > 0.005;
  // 0단계
  addLab(0, '바깥 통', 0.75, 'tipDrumBack', 1.75, 2.45, -0.1);
  addLab(0, '출력축', 0.75, 'tipOutDisc', 0.35, 2.95, -1.0);
  addLab(0, '엔진 쪽 축', 0.75, 'tipInDisc', -0.75, 2.3, -1.35);
  // 1단계
  addLab(1, '바깥 통', 0.75, 'tipRim1', -1.35, 2.7, 0.2);
  addLab(1, '엔진 쪽 판', 0.75, 'tipPlate', -1.5, 0.62, 0.2);
  addLab(1, '주황빛: 마찰로 열이 나는 곳', 0.7, null, 1.25, 0.3, 0.2, hot);
  // 2단계
  addLab(2, '조각의 회전 핀', 0.5, 'tipPin', -0.42, 2.85, 0.3);
  addLab(2, '바깥 통', 0.5, 'tipRim2', 1.58, 1.78, 0.3);
  addLab(2, '마찰판', 0.5, 'tipLining', 1.58, 2.28, 0.3);
  addLab(2, '무거운 조각', 0.5, 'tipShoe', -0.35, 2.2, 0.3);
  addLab(2, '당김 용수철', 0.5, 'tipSpring', 0.62, 1.22, 0.3);
  // 힘 이름표는 화살표 끝 바로 옆(화살표가 가장 길 때 정한 자리와 같은 간격)에 두고 화살표가 짧아지면 함께 움직인다
  const labPush = addLab(2, '통이 안쪽으로 미는 힘', 0.48, null, 0.44, 1.98, 0.3, pushing);
  const labDrag = addLab(2, '마찰이 통을 미는 힘', 0.48, null, 0.66, 2.8, 0.3, dragging);
  const labPull = addLab(2, '용수철이 당기는 힘', 0.48, null, 0.72, 1.78, 0.3);

  // ───────────── 그리기 ─────────────
  const apply = (): void => {
    if (simOn) K.fillMan(man, tm, D);
    else {
      K.drive(tm, D);
      D.theta += offT;
      D.vartheta += offV;
    }
    const s1 = stage === 1;
    const s2 = stage === 2;
    // 0·1단계: 두 쪽 모두 실제 각. 2단계: 엔진 쪽 판과 함께 돌며 보므로 판은 멈추고 통은 ϑ − θ
    inputSpin.rotation.z = s2 ? 0 : D.theta;
    drumSpin.rotation.z = s2 ? D.vartheta - D.theta : D.vartheta;

    const turn = D.psi - K.PSI_C;
    K.earReal(D.psi, ear);
    const ang = Math.atan2(ear[1] - K.K_REAL[1], ear[0] - K.K_REAL[0]);
    const on = D.glow > 0;
    matGlow.opacity = D.glow;
    for (const u of units) {
      u.shoe.rotation.z = turn;
      u.spring.group.rotation.z = ang;
      u.spring.set(D.len);
      u.hookEnd.position.x = D.len;
      u.glow.visible = on;
    }

    // 화살표(2단계, 위쪽 조각 하나)
    springPull.grp.visible = s2;
    springPull.place(ear[0], ear[1], Math.atan2(K.K_REAL[1] - ear[1], K.K_REAL[0] - ear[0]));
    springPull.set(0.25 + 0.75 * (D.len - K.L_MIN));
    const nOn = s2 && D.N > 0.005;
    normalPush.grp.visible = nOn;
    normalPush.place(1.2 * Math.cos(30 * DEG), 1.2 * Math.sin(30 * DEG), 210 * DEG);
    normalPush.set((0.4 * D.N) / 0.685);
    const fOn = s2 && D.F > 0.005;
    frictionOnDrum.grp.visible = fOn;
    frictionOnDrum.place(1.24 * Math.cos(40 * DEG), 1.24 * Math.sin(40 * DEG), 130 * DEG);
    frictionOnDrum.set((0.4 * D.F) / K.F_MAX);
    inputTurn.visible = s1;
    drumTurn.visible = s1 && D.w > 0.01;
    // 힘 이름표: 화살표 끝(가장 길 때의 끝과 이름표 사이 간격은 그대로)을 따라간다
    const lp = 0.25 + 0.75 * (D.len - K.L_MIN);
    const pa = Math.atan2(K.K_REAL[1] - ear[1], K.K_REAL[0] - ear[0]);
    labPull.position.set(ear[0] + lp * Math.cos(pa) + 0.181, OY + ear[1] + lp * Math.sin(pa) + 0.16, 0.3);
    const ln = (0.4 * D.N) / 0.685;
    labPush.position.set(1.2 * Math.cos(30 * DEG) + ln * Math.cos(210 * DEG) - 0.2528, OY + 1.2 * Math.sin(30 * DEG) + ln * Math.sin(210 * DEG) - 0.04, 0.3);
    const lf = (0.4 * D.F) / K.F_MAX;
    labDrag.position.set(1.24 * Math.cos(40 * DEG) + lf * Math.cos(130 * DEG) - 0.0328, OY + 1.24 * Math.sin(40 * DEG) + lf * Math.sin(130 * DEG) + 0.0766, 0.3);

    for (const l of labs) l.w.visible = l.stage === stage && l.show();
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '엔진 쪽 판의 빠르기', value: `${Math.round(100 * D.om)}%` });
    out.push({ label: '바깥 통의 빠르기', value: `${Math.round(100 * D.w)}%` });
    out.push({ label: '상태', value: K.doing(D.phase) });
    if (manual) {
      out.push({ label: '가속 레버', value: `${Math.round(lever)}%` });
      out.push({
        label: '조작',
        value:
          '레버를 당긴 만큼 엔진 쪽 판이 빨라져요(바뀌는 데 시간이 걸려요). 약 29%를 넘게 당기면 조각이 통에 닿지만, 마찰이 통의 저항보다 커지는 약 57%를 넘어야 통이 돌기 시작해요. 레버를 놓으면 조각이 떨어지고 통은 서서히 멈춰요.'
      });
    } else if (simOn) {
      out.push({ label: '조작', value: '레버를 놓았어요. 통이 멈추면 자동 움직임으로 돌아가요.' });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '조각이 통에 닿기 전에는 엔진 쪽 축만 돌아요. 닿은 뒤 마찰이 통의 저항보다 커지면 출력축도 돌아요.'
          : stage === 1
            ? '원을 도는 조각은 곧게 가려고 해요. 느릴 때는 용수철이 안쪽으로 당겨 통에서 떨어져 있어요. 더 빨라지면 곧게 가려고 하는데 용수철만으로는 잡아 둘 수 없어서 조각이 통에 닿아요. 처음에는 미끄러지며 열이 나요.'
            : '조각이 통에 닿기 전에는 통이 미는 힘이 0이에요. 닿으면 용수철과 통 등이 조각에 힘을 줘서 원을 따라 돌게 해요. 마찰이 통을 앞으로 밀어요. 빠르기가 같아진 뒤에는 필요한 만큼만 마찰이 생겨요.'
    });
    out.push({ label: '메모', value: '조각의 틈과 움직임을 과장했고, 매우 느리게 돌렸어요. 닿는 빠르기 50%, 통이 돌기 시작하는 빠르기 70%는 모형의 값이에요.' });
    out.push({ label: '메모', value: '통의 관성과 저항을 일정하다고 보았어요. 실제 저항은 길의 기울기, 브레이크, 공기 저항에 따라 달라요. 마찰판에 빛나는 띠는 열이 나는 정도를 나타내며 온도는 아니에요.' });
    out.push({
      label: '메모',
      value:
        stage === 2
          ? '엔진 쪽 판과 함께 돌며 보았다고 생각한 그림이에요. 실제로 조각에는 회전 핀도 힘을 줘요. 핀의 힘과 조각이 반대쪽으로 받는 마찰의 화살표는 생략했어요.'
          : '엔진과 기어는 빼고, 축 받침은 보기 쉽게 뒤쪽에 모았어요. 조각과 용수철의 수, 연결하는 방법은 제품마다 달라요.'
    });
    return out;
  };

  const views = [
    { pos: [3.9, 2.45, -3.9] as [number, number, number], target: [0, 1.5, -0.6] as [number, number, number] },
    { pos: [0.2, 1.75, 4.45] as [number, number, number], target: [0, 1.6, 0] as [number, number, number] },
    { pos: [0.55, 1.95, 3.15] as [number, number, number], target: [0.5, 1.98, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'outside', label: '두 축의 연결', hint: '뒤쪽에서 본 모습이에요. 흰 선과 노란 선을 비교하며, 통이 늦게 돌기 시작하는지 보세요.', view: views[0]! },
      { id: 'inside', label: '벌어지는 조각', hint: '주황 조각이 통에 닿아도 통은 바로 돌지 않아요. 흰 선과 노란 표시가 나중에 함께 도는지 보세요.', view: views[1]! },
      { id: 'force', label: '닿는 힘', hint: '엔진 쪽 판과 함께 돌며 본 그림이에요. 닿은 통이 뒤로 미끄러지다 멈춰 보이면 함께 도는 거예요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'thr', label: '가속 레버', min: 0, max: 100, step: 1, value: 0, unit: '%' }],
    presets: [
      { label: '놓음 공회전', values: { thr: 0 } },
      { label: '반쯤', values: { thr: 50 } },
      { label: '끝까지', values: { thr: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'thr') return;
      if (!simOn) {
        K.startMan(D, man);
        simOn = true;
      }
      manual = true;
      lever = Math.max(0, Math.min(100, v));
      man.tgt = K.leverOm(lever);
      // 멈춰 있을 때는 레버가 바로 듣게, 목표 빠르기에 닿을 때까지 같은 식으로 이어서 푼다(빠르기가 바뀌는 빠르기는 그대로)
      if (lastSpeed <= 0) advance(Math.abs(man.tgt - man.om) / 0.14 + 1e-6);
      apply();
    },
    resetControls(): void {
      if (!simOn) return;
      manual = false;
      lever = 0;
      man.tgt = K.OM_IDLE;
      if (atRest()) handover();
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      const span = dt * speed;
      if (simOn) advance(span);
      else tm += span;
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
