// 042 안전벨트 잠금 — 평소에는 벨트가 풀리고 태엽이 다시 감는다. 차가 급히 느려지면 계속 앞으로 가려던 쇠구슬이 접시의 비탈을 올라 걸쇠를 들고,
// 걸쇠가 톱니바퀴를 세운다. 벨트가 조금 더 풀리는 동안(통이 톱니바퀴보다 더 돎) 통에 붙은 판의 길과 톱니바퀴의 비스듬한 홈이 핀을 밀어
// 튼튼한 멈춤쇠가 바깥으로 나와 고정된 안쪽 톱니에 걸리고, 큰 힘은 그 멈춤쇠가 받는다.
// 설계표 docs/modern100-sheets/042.md · 식은 kit/k042.ts. 자동 움직임은 시각 p 만의 닫힌 식(T = 15 초).
// 조작(2026-12-02): 「당김」(손이 벨트를 당긴 길이)과 「급정거」(차가 느려지는 정도). 같은 부품·같은 식을 쓰고, 걸쇠·톱니바퀴·멈춤쇠의 접촉은 kit/k042.ts 의 실제 윤곽으로 푼다.
// 좌표: 오른쪽(+x)이 차의 앞쪽, 위 +y, 보는 사람 쪽 +z. 회전축 O = (0, 1.65) 의 z 방향 선. 통은 벨트가 풀릴 때 정면에서 반시계(rotation.z = +q).
// 크기: 작은 감는 장치를 크게 만들었다(몇 배인지는 정확히 알 수 없다). 구슬·걸쇠·톱니와 잠글 때까지 더 도는 각을 키우고 아주 느리게 보인다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { darkSteel, glow, paint, steel } from '../../models/materials';
import { circlePts, extrude, lathe, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k042';

const DEG = K.DEG;
const CUT = 0xf2c79b;
const PURPLE = 0x7a4fd0;
const GREEN = 0x2fae5a;
const RED = 0xe03a2e;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const OY = 1.65; // 회전축 O 의 높이
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 윤곽을 압출해 z0 ~ z1 의 판으로(구멍 holes 는 같은 좌표계의 윤곽) */
function slab(pts: V2[], z0: number, z1: number, holes: V2[][] = []): THREE.BufferGeometry {
  const s = shapeFrom(pts);
  for (const h of holes) s.holes.push(pathFrom(h));
  const g = extrude(s, z1 - z0, 0, 1);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** z 축 고리(rIn = 0 이면 원판) z0 ~ z1 */
function ringZ(rIn: number, rOut: number, z0: number, z1: number, n = 96, cx = 0, cy = 0): THREE.BufferGeometry {
  return slab(circlePts(rOut, n, cx, cy), z0, z1, rIn > 0 ? [circlePts(rIn, n, cx, cy)] : []);
}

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

/** 깊이 검사를 끄고 나중에 그리는 화살표(막대 r 0.018, 원뿔 r 0.050·길이 0.10). 로컬 +x 로 뻗는다 */
const HEAD = 0.1;
interface Arrow {
  grp: THREE.Group;
}
function makeArrow(color: number, name: string, len: number): Arrow {
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(0.018, 0.018, 1, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.05, HEAD, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(HEAD / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  shaft.scale.x = len - HEAD;
  head.position.x = len - HEAD;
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
  return { grp };
}

/** 시계 방향으로 감는 둥근 화살표: 중심 (cx, cy, z), 반지름 r, 각 a0 → a1(°, a1 < a0) */
function makeRoundArrow(color: number, name: string, cx: number, cy: number, z: number, r: number, a0: number, a1: number): Arrow {
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const grp = named(new THREE.Group(), name);
  const pts: THREE.Vector3[] = [];
  const n = 24;
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    pts.push(v3(cx + r * Math.cos(a), cy + r * Math.sin(a), z));
  }
  const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.018, 10, false), mat);
  // 끝의 원뿔은 시계 방향 접선(sin a, −cos a)을 향한다
  const ae = a1 * DEG;
  const head = mesh(new THREE.ConeGeometry(0.05, HEAD, 16), mat);
  const tdir = v3(Math.sin(ae), -Math.cos(ae), 0);
  head.quaternion.setFromUnitVectors(v3(0, 1, 0), tdir);
  head.position.set(cx + r * Math.cos(ae) + (tdir.x * HEAD) / 2, cy + r * Math.sin(ae) + (tdir.y * HEAD) / 2, z);
  for (const m of [tube, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(tube, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp };
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const mod = (a: number, b: number): number => ((a % b) + b) % b;

export default function buildD042(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.2, 3.6));

  // ───────────── 재질 ─────────────
  const matCar = paint(0x637d8e);
  const matFrame = paint(0x9aa8b3);
  const matBack = paint(0x71838e);
  const matSpool = paint(0x334754);
  const matRim = paint(0x8194a0);
  const matCase = paint(0xb88938);
  const matCarrier = paint(0x5b6b76);
  const matWheel = paint(0xf08c1e);
  const matLever = paint(BLUE);
  const matPawl = paint(0xd8362f);
  const matDish = paint(0xa8cbd9);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matWhite = paint(0xffffff);
  const matYellow = paint(0xffc928);
  const matRoad = paint(0x4d5960);
  const matSteel = steel();
  const matDark = darkSteel();

  // ───────────── 차 바닥과 길 ─────────────
  g.add(named(mesh(boxGeo(-1.35, 1.35, 0.18, 0.24, -1.45, 0.95), matCar), 'carFloor'));
  // 길(z 1.05~1.50)과 흰 선(z 1.24~1.31): 그룹을 길의 가운데(z 1.275)에 두고 안의 z 는 그 기준
  const roadG = named(new THREE.Group(), 'roadSet');
  roadG.position.set(0, 0, 1.275);
  g.add(roadG);
  roadG.add(named(mesh(boxGeo(-1.7, 1.7, 0.18, 0.186, 1.05 - 1.275, 1.5 - 1.275), matRoad), 'road'));
  const lineGeo = boxGeo(-0.125, 0.125, 0.186, 0.19, 1.24 - 1.275, 1.31 - 1.275);
  const lines: THREE.Mesh[] = [];
  for (let j = 0; j < 9; j++) {
    const m = named(mesh(lineGeo, matWhite), `roadLine${j}`);
    m.castShadow = false;
    roadG.add(m);
    lines.push(m);
  }

  // ───────────── 받침판 ─────────────
  // 앞쪽 받침: 바깥 윤곽(O 를 중심으로 한 반지름 1.10 의 위쪽 반원) + 고정된 안쪽 톱니 모양 구멍
  const outline: V2[] = [[-1.15, 0.24], [1.25, 0.24], [1.25, 0.95], [1.1, OY]];
  for (let a = 2; a <= 180; a += 2) outline.push([1.1 * Math.cos(a * DEG), OY + 1.1 * Math.sin(a * DEG)]);
  const holePts = K.frameHolePts().map(([x, y]): V2 => [x, y + OY]);
  const framePlate = named(mesh(slab(outline, -0.16, 0, [holePts]), matFrame), 'framePlate');
  g.add(framePlate);
  // 뒤쪽 받침: 축 구멍 r 0.083
  const backShape = shapeFrom([[-0.58, 0.24], [0.58, 0.24], [0.58, 2.48], [-0.58, 2.48]]);
  backShape.holes.push(pathFrom(circlePts(0.083, 48, 0, OY)));
  const backGeo = extrude(backShape, 0.12, 0, 1);
  backGeo.translate(0, 0, -1.1);
  g.add(named(mesh(backGeo, matBack), 'backPlate'));
  // 되감기 태엽 통: 닫힌 원기둥, 앞쪽에 r 0.083·깊이 0.06 의 구멍(축이 0.04 들어감)
  g.add(
    named(
      mesh(merge([ringZ(0, 0.5, -1.4, -1.22, 96, 0, OY), ringZ(0.083, 0.5, -1.22, -1.16, 96, 0, OY)]), matCase),
      'springCase'
    )
  );

  // ───────────── 도는 것: 통(spool) · 통에 붙은 판(carrier) ─────────────
  const spool = named(new THREE.Group(), 'spoolSet');
  spool.position.set(0, OY, 0);
  g.add(spool);
  spool.add(named(mesh(cylGeo('z', K.R_SPOOL, -0.95, -0.25, 0, 0, 96), matSpool), 'spool'));
  spool.add(named(mesh(merge([cylGeo('z', 0.6, -0.25, -0.18, 0, 0, 96), cylGeo('z', 0.6, -1.02, -0.95, 0, 0, 96)]), matRim), 'spoolRims'));
  spool.add(named(mesh(cylGeo('z', 0.08, -1.2, 0.55, 0, 0, 32), matSteel), 'spoolShaft'));
  const carrier = named(new THREE.Group(), 'carrierSet');
  carrier.position.set(0, OY, 0);
  g.add(carrier);
  carrier.add(named(mesh(ringZ(0.08, K.CARRIER_R, -0.18, -0.13, 96), matCarrier), 'carrierBack'));
  carrier.add(named(mesh(slab(K.carrierFrontPts(), -0.13, -0.01, [circlePts(0.08, 48)]), matCarrier), 'carrierFront'));
  carrier.add(named(mesh(boxGeo(0.71, 0.79, -0.015, 0.015, -0.01, -0.004), matYellow), 'carrierMark'));
  {
    const mk = carrier.getObjectByName('carrierMark') as THREE.Mesh;
    mk.rotation.z = 100 * DEG;
    mk.castShadow = false;
  }

  // ───────────── 벨트 ─────────────
  g.add(named(mesh(boxGeo(0.45, 0.475, OY, 3.18, -0.92, -0.28), matSpool), 'beltUp'));
  const markGeo = merge([boxGeo(0.475, 0.4775, -0.0125, 0.0125, -0.92, -0.28), boxGeo(0.45, 0.4775, -0.0125, 0.0125, -0.28, -0.2775)]);
  const marks: THREE.Mesh[] = [];
  for (let j = 0; j < 9; j++) {
    const m = named(mesh(markGeo, matWhite), `beltMark${j}`);
    m.castShadow = false;
    g.add(m);
    marks.push(m);
  }

  // ───────────── 구슬과 접시(뒤쪽 반만: 앞쪽을 잘라 구슬이 보인다) ─────────────
  const dishGeo = lathe(K.DISH_SECTION, 96, Math.PI / 2, Math.PI);
  dishGeo.translate(K.DISH_C[0], 0, K.DISH_C[1]);
  g.add(named(mesh(dishGeo, matDish), 'sensorDish'));
  const dishCut = named(mesh(slab(K.dishCutPts(), 0.42, 0.424), matCut), 'dishCut');
  dishCut.castShadow = false;
  g.add(dishCut);
  g.add(named(mesh(cylGeo('y', 0.08, 0.24, 0.33, K.DISH_C[0], 0.34, 32), matSteel), 'sensorPost'));
  const ball = named(mesh(new THREE.SphereGeometry(K.BALL_R, 64, 40), matDark), 'sensorBall');
  g.add(ball);

  // ───────────── 걸쇠: 앞쪽 받침에 고정된 핀 P 를 중심으로 돈다 ─────────────
  g.add(named(mesh(cylGeo('z', 0.025, 0, 0.57, K.PIVOT[0], K.PIVOT[1], 24), matSteel), 'leverPivot'));
  const lever = named(new THREE.Group(), 'sensorLever');
  lever.position.set(K.PIVOT[0], K.PIVOT[1], 0);
  g.add(lever);
  lever.add(named(mesh(slab(K.leverPts(), 0.34, 0.5, [circlePts(K.LEVER_HOLE_R, 32)]), matLever), 'leverBody'));

  // ───────────── 톱니바퀴: 통과 따로 돈다(w). 비스듬한 홈과 세 창 ─────────────
  const wheel = named(new THREE.Group(), 'lockWheel');
  wheel.position.set(0, OY, 0);
  g.add(wheel);
  {
    const holes: V2[][] = [circlePts(0.083, 48), ...K.WINDOWS.map(([a0, a1]) => K.windowPts(a0, a1)), K.camSlotPts()];
    wheel.add(named(mesh(slab(K.wheelPts(), 0.34, 0.5, holes), matWheel), 'wheelBody'));
    const mk = named(mesh(boxGeo(0.49, 0.515, -0.01, 0.01, 0.5, 0.506), matWhite), 'lockMark');
    mk.rotation.z = 8 * DEG;
    mk.castShadow = false;
    wheel.add(mk);
  }

  // ───────────── 진짜 멈춤쇠: 통에 붙은 판의 길(로컬 64°)을 따라 바깥으로만 나온다. 핀이 톱니바퀴의 홈을 지난다 ─────────────
  const pawl = named(new THREE.Group(), 'mainPawl');
  carrier.add(pawl);
  pawl.add(named(mesh(slab(K.pawlPts(), -0.13, -0.01), matPawl), 'pawlBody'));
  {
    const pc = K.pawlLocal(0, 0.28);
    pawl.add(named(mesh(cylGeo('z', 0.035, -0.01, 0.51, pc[0], pc[1], 24), matSteel), 'pawlPin'));
  }

  // ───────────── 화살표 ─────────────
  const place = (a: Arrow, x: number, y: number, z: number, angDeg: number): void => {
    a.grp.position.set(x, y, z);
    a.grp.rotation.z = angDeg * DEG;
  };
  const handPull = makeArrow(PURPLE, 'handPull', 0.3);
  place(handPull, 0.5, 2.76, -0.58, 90);
  const bodyPull = makeArrow(RED, 'bodyPull', 0.38);
  place(bodyPull, 0.5, 2.76, -0.58, 90);
  const rewindPull = makeRoundArrow(ORANGE, 'rewindPull', 0, OY, -1.28, 0.66, 38, -34);
  const carFront = makeArrow(GREEN, 'carFrontArrow', 0.25);
  place(carFront, 1.02, 0.29, 0.72, 0);
  const slowing = makeArrow(RED, 'slowing', 0.35);
  place(slowing, 0.9, 0.42, 0.86, 180);
  const ballRel = makeArrow(BLUE, 'ballRelative', 0.34);
  place(ballRel, 0.46, 0.62, 0.86, 0);
  const slopePush = makeArrow(GREEN, 'slopePush', 0.25);
  const frameStop = makeArrow(GREEN, 'frameStop', 0.35);
  place(frameStop, -0.08, 2.57, 0.1, 0);
  for (const a of [handPull, bodyPull, rewindPull, carFront, slowing, ballRel, slopePush, frameStop]) g.add(a.grp);

  // ───────────── 지시선이 닿는 자리(보이는 그 부품의 면 위의 보이지 않는 작은 삼각형) ─────────────
  // 벨트 오른쪽 면, 통(오른쪽 아래 둘레 면: 제자리에서 도는 둥근 부품이므로 어느 때나 같은 면 위의 한 점), 태엽 통 오른쪽 면
  tip(g, 'tipBelt', 0.4752, 2.96, -0.65);
  tip(g, 'tipSpool', Math.sqrt(0.45 * 0.45 - 0.13 * 0.13) + 0.0005, 1.52, -0.9);
  tip(g, 'tipCase', 0.4975, 1.6, -1.3);

  // 톱니바퀴·테: 항상 막혀 있는 둥근 테(반지름 0.48, 창 0.44 와 뿌리 0.52 사이) 위의 한 점 — O 에서 로컬로 고정
  // (홈의 바깥 끝 둥근 부분이 r 0.492 까지 와서, 설계표의 r 0.48 은 홈이 지나갈 때 비므로 r 0.505 로 옮겼다: 홈 끝 0.492 와 톱니 뿌리 0.52 사이)
  tip(g, 'tipWheel1', 0.505 * Math.cos(-117.1 * DEG), OY + 0.505 * Math.sin(-117.1 * DEG), 0.502);
  // 걸쇠의 앞면(걸린 자세): 걸쇠의 자식. 걸쇠 그룹은 P 에 있다
  tip(lever, 'tipLever1', 0.6 - K.PIVOT[0], 0.9 - K.PIVOT[1], 0.502);
  // 쇠구슬 앞쪽 왼면(중심 기준): 구슬의 자식
  tip(ball, 'tipBall', -0.1, 0.02, 0.1725);
  // 접시의 잘린 앞쪽 왼면
  tip(g, 'tipDish', -0.09, 0.53, 0.426);
  // 걸쇠의 회전 핀 앞 끝
  tip(g, 'tipPin', K.PIVOT[0], K.PIVOT[1], 0.572);
  tip(g, 'tipWheel0', 0.505 * Math.cos(45 * DEG), OY + 0.505 * Math.sin(45 * DEG), 0.502);
  // 접시의 오른쪽 바깥 둘레 면(중심 (0.30, 0.42) 에서 반지름 0.41)
  tip(g, 'tipDish0', K.DISH_C[0] + Math.sqrt(0.41 * 0.41 - 0.04 * 0.04) + 0.0005, 0.5, 0.38);
  // 2단계: 멈춤쇠 앞면의 [옆 0.04, 바깥 0.75](멈춤쇠의 자식), 고정된 안쪽 톱니가 있는 받침의 보이는 면, 톱니바퀴 테, 홈 옆의 톱니바퀴 앞면
  {
    const pt = K.pawlLocal(0.04, 0.75);
    tip(pawl, 'tipPawl', pt[0], pt[1], -0.008);
    tip(g, 'tipFrameTooth', 1.04 * Math.cos(45 * DEG), OY + 1.04 * Math.sin(45 * DEG), 0.002);
    tip(g, 'tipWheel2', -0.505, OY, 0.502);
    tip(wheel, 'tipGroove', 0.36 * Math.cos(63 * DEG), 0.36 * Math.sin(63 * DEG), 0.502);
    tip(lever, 'tipLever2', 0.15 - K.PIVOT[0], 0.96 - K.PIVOT[1], 0.502);
    // 통에 붙은 판: 멈춤쇠의 길이 쓸고 지나가는 각(58~220°)을 피해 오른쪽 아래(330°, r 0.78)에 둔다(톱니바퀴 끝 0.62 바깥)
    tip(g, 'tipCarrier', 0.78 * Math.cos(330 * DEG), OY + 0.78 * Math.sin(330 * DEG), -0.008);
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;

  // ───────────── 조작 상태 ─────────────
  // 「당김」= 손이 벨트를 당긴 길이(통이 돈 각 q 의 목표 0~150°), 「급정거」= 브레이크를 밟은 정도(100% = 중력의 0.70배, 예).
  // 조작 중의 실제 값 ms: 통 q(°) · 톱니바퀴 w(°) · 걸쇠 lam(rad) · 구슬이 비탈을 오른 정도 u(d = DM·u²) · 차 빠르기 V · 길이 움직인 거리 X
  const ctl = { pull: 0, brake: 0 };
  let manual = false;
  // body: 걸쇠가 다 올라간 뒤 급정거가 계속되는 동안 몸이 벨트를 더 당긴다(자동 움직임의 6.9~9 초). qBody 는 그때 벨트의 자리
  const ms = { q: 0, w: 0, lam: 0, u: 0, V: 1, X: 0, qT: 0, eng: false, body: false, qBody: 0 };
  // 보여 주는 값 sd: 자동이면 식 그대로, 자동으로 돌아오는 1.2 초 동안은 조작이 끝난 값에서 식으로 부드럽게 잇는다
  const sd = { q: 0, w: 0, lam: 0, d: 0, X: 0 };
  const off = { q: 0, w: 0, lam: 0, d: 0, X: 0 };
  let tOff = -10;
  const fl = { slowing: false, slope: false, ballRel: false, pawlLab: false, grooveLab: false, stopLab: false };

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    show: () => boolean;
  }
  const labs: Lab[] = [];
  const P = (): number => K.wrap(tm);
  const addLab = (st: number, text: string, k: number, target: string | null, x: number, y: number, z: number, show: () => boolean = () => true): THREE.Group => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target));
    w.scale.setScalar(k);
    w.position.set(x, y, z);
    tagRoot.add(w);
    labs.push({ w, stage: st, show });
    return w;
  };

  // 0단계
  addLab(0, '벨트', 0.9, 'tipBelt', 0.45, 3.12, -1.2);
  addLab(0, '벨트 감는 통', 0.9, 'tipSpool', 1.2, 2.5, -1.2);
  addLab(0, '되감기 태엽 통', 0.9, 'tipCase', 1.5, 1.0, -1.75);
  addLab(0, '톱니바퀴', 0.9, 'tipWheel0', -0.6, 2.85, 0.9);
  addLab(0, '쇠구슬과 접시', 0.9, 'tipDish0', -0.75, 1.0, 1.35);
  addLab(0, '차의 앞쪽', 0.85, null, 1.55, 0.55, 0.75);
  // 1단계
  addLab(1, '톱니바퀴', 0.46, 'tipWheel1', -0.2, 1.42, 0.5);
  addLab(1, '걸쇠', 0.46, 'tipLever1', 0.62, 1.1, 0.6);
  addLab(1, '쇠구슬', 0.46, 'tipBall', -0.22, 0.74, 0.6);
  addLab(1, '접시', 0.46, 'tipDish', -0.18, 0.46, 0.6);
  addLab(1, '걸쇠의 회전 핀', 0.46, 'tipPin', 1.12, 1.06, 0.6);
  addLab(1, '차가 느려지는 쪽', 0.46, null, 1.1, 0.42, 0.6, () => fl.slowing);
  addLab(1, '초록: 비탈이 구슬을 미는 힘', 0.46, null, 1.02, 0.72, 0.66, () => fl.slope);
  addLab(1, '구슬이 차보다 앞으로', 0.46, null, 1.1, 0.62, 0.6, () => fl.ballRel);
  // 2단계(조작 중에는 통이 많이 돌 수 있어, 멈춤쇠와 홈의 이름표는 그 부품이 위쪽에 있을 때만 보인다)
  addLab(2, '진짜 멈춤쇠', 0.6, 'tipPawl', -0.45, 2.88, 0.2, () => fl.pawlLab);
  addLab(2, '고정된 안쪽 톱니', 0.6, 'tipFrameTooth', 1.22, 2.55, 0.2);
  addLab(2, '톱니바퀴', 0.6, 'tipWheel2', -1.3, 1.65, 0.5);
  addLab(2, '비스듬한 홈', 0.6, 'tipGroove', 1.3, 1.95, 0.5, () => fl.grooveLab);
  addLab(2, '걸쇠', 0.6, 'tipLever2', -0.5, 0.72, 0.6);
  addLab(2, '통에 붙은 판', 0.6, 'tipCarrier', 1.3, 1.4, 0.2);
  const labStop = addLab(2, '안쪽 톱니가 막는 힘', 0.5, null, 0.52, 2.57, 0.2, () => fl.stopLab);

  // ───────────── 그리기 ─────────────
  // ───────────── 조작: 값 · 접촉 · 자동과 이음 ─────────────
  const wrapHalf = (x: number, per: number): number => mod(x + per / 2, per) - per / 2;
  /** 구슬이 보이는 자리: 걸쇠가 톱니 위에 얹혀 덜 올라갔으면 구슬도 그 밑면에 닿는 자리까지만 오른다 */
  const ballD = (): number => {
    const d = K.DM * ms.u * ms.u;
    return K.lamOfD(d) > ms.lam + 1e-9 ? K.dOfLam(Math.max(0, ms.lam)) : d;
  };
  const shown = (): void => {
    if (manual) {
      sd.q = ms.q;
      sd.w = ms.w;
      sd.lam = ms.lam;
      sd.d = ballD();
      sd.X = ms.X;
      return;
    }
    const p = P();
    const r = Math.max(0, Math.min(1, 1 - K.S((tm - tOff) / 1.2)));
    sd.q = K.qDeg(p) + off.q * r;
    sd.w = K.wDeg(p) + off.w * r;
    sd.lam = K.lambdaOf(p) + off.lam * r;
    sd.d = K.dOf(p) + off.d * r;
    sd.X = K.roadX(p) + off.X * r;
  };
  const startManual = (): void => {
    shown();
    manual = true;
    ctl.pull = 0;
    ctl.brake = 0;
    ms.q = sd.q;
    ms.w = sd.w;
    ms.lam = sd.lam;
    ms.u = Math.min(1, Math.sqrt(Math.max(0, sd.d) / K.DM));
    ms.V = K.speedV(P());
    ms.X = sd.X;
    ms.qT = 0;
    ms.eng = false;
    ms.body = false;
  };
  /** 벨트가 가려는 곳: 손의 목표, 급정거 중이면 몸이 40° 더 당긴다(멈춤쇠가 걸리는 자리(톱니바퀴가 서는 자리 + 20° 이내)보다 멀다) */
  const qGoal = (): number => (ms.body ? Math.max(ms.qT, ms.qBody + 40) : ms.qT);
  const backToAuto = (): void => {
    if (!manual) return;
    shown();
    const p = P();
    off.q = sd.q - K.qDeg(p);
    off.w = sd.w - K.wDeg(p);
    off.lam = sd.lam - K.lambdaOf(p);
    off.d = sd.d - K.dOf(p);
    off.X = wrapHalf(sd.X - K.roadX(p), 0.5);
    tOff = tm;
    manual = false;
    ctl.pull = 0;
    ctl.brake = 0;
  };
  /**
   * 벨트(통 q)를 손의 목표 qT 쪽으로 움직인다(한 번에 최대 maxUp / maxDown 도). 늘어날 때는 톱니바퀴가 따라가고,
   * 걸쇠가 톱니바퀴를 세우면 통만 조금 더 돌다가 멈춤쇠가 고정 톱니에 걸리는 자리(qStopFor)에서 선다. 줄 때(태엽이 감음)는 멈춤쇠가 들어가고 톱니바퀴가 시계 방향으로 따라온다.
   */
  const stepBelt = (maxUp: number, maxDown: number): void => {
    const goal = qGoal();
    if (goal > ms.q) {
      let qn = Math.min(goal, ms.q + maxUp);
      const r = K.moveWheel(ms.w, ms.lam, qn);
      ms.w = r.w;
      ms.lam = r.lam;
      if (ms.w < qn - 1e-9) qn = Math.min(qn, K.qStopFor(ms.w));
      ms.q = Math.max(ms.q, qn);
    } else if (goal < ms.q) {
      ms.q = Math.max(goal, ms.q - maxDown);
      if (ms.q < ms.w) {
        const r = K.moveWheel(ms.w, ms.lam, ms.q);
        ms.w = r.w;
        ms.lam = r.lam;
      }
    }
  };
  const stepManual = (dt: number): void => {
    const b = ctl.brake / 100;
    const aEff = b > 0 && ms.V > 0 ? K.BRAKE_G * b : 0; // 차가 움직이는 동안만 느려진다
    if (b > 0) ms.V = Math.max(0, ms.V - (b * dt) / 1.5); // 급정거 100% 는 1.5 초에 멈춤(자동 움직임과 같다)
    else ms.V = Math.min(1, ms.V + dt / 4.5); // 브레이크를 풀면 4.5 초에 원래 빠르기(자동 움직임과 같다)
    ms.X += ms.V * dt;
    ms.eng = aEff > K.TAN_TILT; // 느려짐이 중력의 tan25° 배보다 커야 구슬이 비탈을 오른다
    ms.u = ms.eng ? Math.min(1, ms.u + dt / 0.3) : Math.max(0, ms.u - dt / 0.35);
    const lamB = K.lamOfD(K.DM * ms.u * ms.u);
    ms.lam = K.moveLever(ms.w, ms.lam, lamB, (lamB > ms.lam ? K.LAMBDA_E / 0.12 : K.LAMBDA_E / 0.3) * dt);
    // 걸쇠가 다 올라가면(톱니 위에 얹혀 있지 않으면) 몸이 벨트를 더 당긴다. 브레이크를 풀면 멈춘다
    if (b <= 0) ms.body = false;
    else if (!ms.body && ms.eng && ms.lam >= K.LAMBDA_E - 1e-6) {
      ms.body = true;
      ms.qBody = ms.q;
    }
    stepBelt(90 * dt, 75 * dt);
  };
  /** 손이 더 당기려 하지만 멈춤쇠가 고정 톱니에 걸려 통이 서 있는가 */
  const isBlocked = (): boolean => manual && qGoal() > ms.q + 0.05 && ms.q - ms.w > 1 && ms.q >= K.qStopFor(ms.w) - 0.05;

  const apply = (): void => {
    const p = P();
    shown();
    const q = sd.q * DEG;
    spool.rotation.z = q;
    carrier.rotation.z = q;
    wheel.rotation.z = sd.w * DEG;
    lever.rotation.z = K.LAMBDA_E - sd.lam;
    const [bx, by] = K.ballCenter(sd.d);
    ball.position.set(bx, by, 0.42);
    const e = (K.E_MAX * Math.max(0, Math.min(K.D_MAX, sd.q - sd.w))) / K.D_MAX;
    pawl.position.set(e * Math.cos(K.PAWL_PHI * DEG), e * Math.sin(K.PAWL_PHI * DEG), 0);

    // 벨트의 흰 띠: 풀린 길이(0.45·q)만큼 위로 간다(간격 0.17, 9개, 범위 1.53), 위아래 끝에서 크기를 0 으로
    const out = K.R_SPOOL * q;
    for (let j = 0; j < 9; j++) {
      const offY = mod(0.17 * j + out, 1.53);
      marks[j]!.position.y = OY + offY;
      marks[j]!.scale.y = clamp01(Math.min(offY, 1.53 - offY) / 0.03);
    }
    // 길의 선: 한 주기에 9.5(19칸) 뒤로 간다, 길의 양 끝 0.15 에서 크기를 0 으로
    const X = sd.X;
    for (let j = 0; j < 9; j++) {
      const x = -1.75 + 0.5 * j - mod(X, 0.5);
      const f = clamp01((1.7 - Math.abs(x)) / 0.15);
      // 크기가 0 인 선은 길의 끝에 접어 둔다(상자가 길 밖으로 나가지 않게)
      lines[j]!.position.x = f > 0 ? x : Math.max(-1.7, Math.min(1.7, x));
      lines[j]!.scale.x = f;
    }

    const s0 = stage === 0;
    roadG.visible = s0;
    carFront.grp.visible = s0;
    // 1단계: 차가 느려지는 쪽(빨강) · 구슬이 차에 대해 앞으로 가는 쪽(파랑, 힘이 아니다) · 비탈이 구슬을 미는 힘(초록, 접점에서 비탈에 수직)
    let showStop: boolean;
    if (manual) {
      // 조작 중: 손이 더 당기는 중(급정거 중이면 몸이 당기는 빨강) · 태엽이 감는 중 · 구슬이 오르는 중 · 멈춤쇠가 걸려 서 있는 중
      const goal = qGoal();
      const pulling = goal > ms.q + 0.5;
      const blocked = isBlocked();
      handPull.grp.visible = s0 && pulling && !ms.body;
      bodyPull.grp.visible = s0 && pulling && ms.body;
      rewindPull.grp.visible = s0 && ms.q > goal + 0.5;
      fl.slowing = ctl.brake > 0 && ms.V > 0;
      fl.slope = ms.u > 0.02;
      fl.ballRel = ms.eng && ms.u < 1;
      fl.pawlLab = ms.q <= 56;
      fl.grooveLab = ms.w <= 30;
      fl.stopLab = blocked;
      showStop = blocked;
    } else {
      handPull.grp.visible = s0 && p >= 1 && p < 3;
      bodyPull.grp.visible = s0 && p >= 6.9 && p < 9;
      rewindPull.grp.visible = s0 && ((p >= 3.6 && p < 5.6) || (p >= 9 && p < 10.2));
      fl.slowing = p >= 6.5 && p < 8;
      fl.slope = fl.slowing;
      fl.ballRel = p >= 6.5 && p < 6.8;
      fl.pawlLab = p >= 6.2 && p < 10.6;
      fl.grooveLab = fl.pawlLab;
      fl.stopLab = p >= 7.5 && p < 9;
      showStop = fl.stopLab;
    }
    slowing.grp.visible = stage === 1 && fl.slowing;
    ballRel.grp.visible = stage === 1 && fl.ballRel;
    slopePush.grp.visible = stage === 1 && fl.slope;
    slopePush.grp.position.set(bx + K.BALL_R * Math.sin(K.TILT), by - K.BALL_R * Math.cos(K.TILT), 0.64);
    slopePush.grp.rotation.z = (90 + 25) * DEG;
    // 고정 톱니가 멈춤쇠를 막는 힘: 멈춤쇠의 앞쪽 옆면이 톱니의 면에 닿은 점(자동 움직임에서는 세계 90° 방향의 (−0.08, 0.92))에서 통의 시계 쪽 접선으로
    {
      const phi = manual ? K.PAWL_PHI + sd.q : 90;
      const t = K.sideOut(phi, K.FT_SIDE, 0.92);
      const a = (phi - 90) * DEG;
      frameStop.grp.position.set(t[0], OY + t[1], 0.1);
      frameStop.grp.rotation.z = a;
      labStop.position.set(t[0] + 0.6 * Math.cos(a), OY + t[1] + 0.6 * Math.sin(a), 0.2);
    }
    frameStop.grp.visible = stage === 2 && showStop;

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
    const p = P();
    const out: MovementNote[] = [];
    shown();
    if (manual) {
      const blocked = isBlocked();
      const dl = sd.q - sd.w;
      const b = ctl.brake / 100;
      let now = '평소 상태';
      if (blocked) now = '통이 잠김';
      else if (dl > 0.2) now = '톱니바퀴가 멈춤';
      else if (b > 0 && ms.V > 0) now = ms.eng ? '차가 급히 느려짐' : '차가 천천히 느려짐';
      else if (qGoal() > ms.q + 0.5) now = ms.body ? '몸이 벨트를 당김' : '천천히 풀림';
      else if (ms.q > qGoal() + 0.5) now = '태엽이 감음';
      else if (sd.lam > 0.002) now = '걸쇠가 내려옴';
      out.push({ label: '지금', value: now });
      out.push({
        label: '차가 느려지는 정도(조작)',
        value: b > 0 ? (ms.V > 0 ? `중력의 ${(K.BRAKE_G * b).toFixed(2)}배(예)` : '차가 멈췄어요') : ms.V < 1 ? '천천히 빨라지는 중' : '일정한 빠르기'
      });
      out.push({ label: '벨트가 풀린 길이(모형)', value: `${(K.R_SPOOL * sd.q * DEG).toFixed(2)} (모형의 길이)` });
      out.push({
        label: '잠금',
        value: blocked
          ? '멈춤쇠가 안쪽 톱니에 걸려 벨트가 더 풀리지 않아요'
          : dl > 0.2
            ? '걸쇠가 톱니바퀴를 세웠어요. 통이 조금 더 돌면 멈춤쇠가 걸려요'
            : b > 0 && !ms.eng && ms.V > 0
              ? '느려짐이 약해서 구슬이 걸쇠를 올리지 못해요. 벨트는 풀리고 감겨요'
              : '잠기지 않았어요'
      });
    } else {
      out.push({ label: '지금', value: K.doing(p) });
      if (p >= 6.5 && p < 8) out.push({ label: '차가 느려지는 정도(예)', value: '중력의 0.70배' });
      if (p >= 10.5) out.push({ label: '천천히 빨라지는 정도(예)', value: '중력의 0.23배' });
    }
    if (stage === 2) out.push({ label: '통이 톱니바퀴보다 더 돈 각(모형)', value: `${Math.max(0, sd.q - sd.w).toFixed(1)}°` });
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '평소에는 손이 벨트를 당기고 태엽이 다시 감아요. 급정거하면 벨트가 조금 풀리는 동안 작은 걸쇠가 톱니바퀴를 세우고, 튼튼한 멈춤쇠가 통을 잠가요.'
          : stage === 1
            ? '차는 급히 느려지지만 구슬은 원래의 빠르기로 계속 가려고 해요. 차에 대해 앞으로 움직이며 비탈을 오르고 걸쇠를 들어요. 구슬은 접시와 걸쇠에서 받은 힘으로 속도가 바뀌어요. 구슬을 앞으로 당기는 새로운 힘이 생긴 것은 아니에요.'
            : '걸쇠는 톱니바퀴를 세울 뿐, 통을 바로 잠그지는 않아요. 통에 붙은 판이 더 돌면 핀이 비스듬한 홈을 따라가며 멈춤쇠를 바깥으로 밀어요. 멈춤쇠가 고정된 안쪽 톱니에 걸리면 벨트가 더 풀리지 않아요. 당기는 힘이 줄고 태엽이 조금 감으면 걸린 부품이 풀려요.'
    });
    out.push({ label: '메모', value: '안전벨트는 늘 바르게 매야 해요. 이 모형으로 실제 장치를 고치거나 시험하지 마세요. 차 안의 안전벨트는 점검과 수리를 전문가에게 맡기세요.' });
    out.push({ label: '메모', value: '벨트가 갑자기 빠르게 풀리는 것을 느끼고 잠그는 방식을 함께 쓰는 제품도 있어요. 멈춤쇠의 수와 모양, 걸리는 순서는 제품마다 달라요.' });
    if (manual) {
      out.push({
        label: '조작',
        value: '느려짐이 약하면(중력의 약 0.47배보다 작으면) 이 구슬 장치는 움직이지 않아요. 실제 안전벨트는 벨트가 빠르게 풀리는 것을 느끼는 장치도 함께 쓰는 것이 있으니, 이 모형으로 천천히 멈출 때는 괜찮다고 생각하지 마세요. 안전벨트는 늘 바르게 매야 해요.'
      });
    }
    out.push({
      label: '메모',
      value: '작은 장치를 크게 그렸어요. 속도, 벨트가 더 풀리는 각, 구슬이 움직이는 거리도 과장했어요. 중력의 0.70배와 각 25°는 예예요. 실제 장치가 안전 기준을 만족하는지 이 모형으로 판단할 수 없어요. 톱니바퀴를 통과 함께 돌리는 약한 용수철과 멈춤쇠를 되돌리는 용수철은 뺐어요. 차를 따라가며 봐서 길의 선이 뒤로 가요.'
    });
    return out;
  };

  const views = [
    { pos: [5.1, 3.05, 4.0] as [number, number, number], target: [0.08, 1.42, 0.1] as [number, number, number] },
    { pos: [0.5, 1.0, 2.75] as [number, number, number], target: [0.5, 0.93, 0.4] as [number, number, number] },
    { pos: [0, 1.75, 3.75] as [number, number, number], target: [0, 1.68, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'belt', label: '평소와 급정거', hint: '먼저 벨트를 천천히 당겼다 놓아요. 그다음 차가 급히 느려질 때, 벨트가 조금 풀린 뒤 멈추는지 보세요.', view: views[0]! },
      { id: 'ball', label: '구슬과 걸쇠', hint: '오른쪽이 차의 앞쪽이에요. 차가 급히 느려지면 구슬이 앞으로 올라 파란 걸쇠를 들어요.', view: views[1]! },
      { id: 'lock', label: '진짜 멈춤쇠', hint: '주황 톱니바퀴가 멈춘 뒤 안쪽 판은 더 돌아요. 핀이 비스듬한 홈을 따라가며 빨간 멈춤쇠를 밀어요.', view: views[2]! }
    ],
    setStage,
    controls: [
      { id: 'pull', label: '당김 (벨트를 당긴 길이)', min: 0, max: 100, step: 1, value: 0, unit: '%' },
      { id: 'brake', label: '급정거 (브레이크를 밟은 정도)', min: 0, max: 100, step: 5, value: 0, unit: '%' }
    ],
    presets: [
      { label: '반쯤 당기기', values: { pull: 50, brake: 0 } },
      { label: '급정거', values: { brake: 100, pull: 0 } },
      { label: '살살 멈추기', values: { brake: 40, pull: 100 } },
      { label: '손 놓기', values: { pull: 0, brake: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pull' && id !== 'brake') return;
      if (!manual) startManual();
      if (id === 'pull') {
        ctl.pull = v;
        ms.qT = (150 * v) / 100;
        stepBelt(2, 2); // 슬라이더를 끄는 작은 움직임(1칸 = 1.5°)은 손이 바로 따라간다(큰 움직임은 시간에 따라)
      } else ctl.brake = v;
      apply();
    },
    resetControls(): void {
      backToAuto();
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const h = dt * speed;
      tm += h;
      if (manual && h > 0) {
        const n = Math.max(1, Math.ceil(h / 0.02));
        for (let i = 0; i < n; i++) stepManual(h / n);
      }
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
