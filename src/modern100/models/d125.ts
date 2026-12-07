// 125 비행기 착륙 장치 — 유압 실린더가 다리를 뒤로 접어 넣고 다시 편다. 다리 옆의 접히는 버팀대는 다 펴지면 곧은 자세를 4° 넘어 멈춤 턱에 닿아 잠긴다.
// 설계표 docs/modern100-sheets/125.md · 식은 kit/k125.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 16 초).
// 모든 자세는 「접힘 길 위치 q」(초) 하나로 정해진다(잠금 풀기 0~0.8, 접기 0.8~4.8). 조작 값이 바뀌면 q 가 목표로 1초에 1씩 간다.
// 옆에서 본 평면은 (x, y), z 는 층(앞으로 갈수록 바깥 부품). 음수 scale 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, tubeProfile, type V2 } from '../../models/parts/geom';
import { coilSpring } from '../kit/spring';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k125';
import { MdTone, mdPluck } from '../sound';

const DEG = K.DEG;
const TAU = Math.PI * 2;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// 층(z)
const ZU0 = 0.27; // 위 막대 .27~.33
const ZU1 = 0.33;
const ZL1 = 0.39; // 아래 막대 .33~.39
const ZMAIN = -0.5; // 주 실린더 가운데 층(다리 축 받침 판 뒤: 접힌 자세에서 다리 축 위를 지나므로 받침 판·축과 층을 달리한다)
const ZPLATE = 0.33; // 다리 축 받침 판 .33~.41 (앞쪽) · −.41~−.33 (뒤쪽)
const ZUNL = 0.22; // 풀림 실린더 가운데 층
const ZSPR = 0.455; // 잠금 용수철 가운데 층
const PIN = 0.03;
const HOLE = 0.0305;
// 몸통 아랫면 띠(y BELLY0~BELLY1)와 바퀴 칸 입구(x BAY0~BAY1). 접힌 바퀴 아래 2.24, 띠 높이에서 바퀴가 지나는 x 는 1.33~1.88, 내린 주 실린더 아래와 띠 틈 0.038
const BELLY0 = 2.1;
const BELLY1 = 2.16;
const BAY0 = -0.8;
const BAY1 = 1.92;

/** 모양(x, y)을 z0 ~ z1 판으로 */
function plate(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, 24);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 구멍 뚫린 고리 판(원점 가운데) */
function ringPlate(ro: number, ri: number, z0: number, z1: number, cx = 0, cy = 0): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(cx, cy, ro, 0, TAU, false);
  s.holes.push(circlePath(cx, cy, ri));
  return plate(s, z0, z1);
}

/** 둥근 눈이 양 끝에 있는 막대 모양: 원점에서 +x 로 len, 눈 반지름 eye, 몸 반폭 hw, 두 끝에 핀 구멍 */
function linkShape(len: number, hw: number, eye: number): THREE.Shape {
  const ang = Math.asin(hw / eye);
  const dx = Math.sqrt(eye * eye - hw * hw);
  const s = new THREE.Shape();
  s.moveTo(dx, hw);
  s.lineTo(len - dx, hw);
  s.absarc(len, 0, eye, Math.PI - ang, ang - Math.PI, true);
  s.lineTo(dx, -hw);
  s.absarc(0, 0, eye, -ang, ang - TAU, true);
  s.closePath();
  s.holes.push(circlePath(0, 0, HOLE), circlePath(len, 0, HOLE));
  return s;
}

/** 점들의 볼록 껍질(반시계) */
function hull(pts: V2[]): V2[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: V2, a: V2, b: V2): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: V2[] = [];
  for (const q of p) {
    while (lo.length >= 2 && cr(lo[lo.length - 2]!, lo[lo.length - 1]!, q) <= 0) lo.pop();
    lo.push(q);
  }
  const up: V2[] = [];
  for (const q of [...p].reverse()) {
    while (up.length >= 2 && cr(up[up.length - 2]!, up[up.length - 1]!, q) <= 0) up.pop();
    up.push(q);
  }
  lo.pop();
  up.pop();
  return [...lo, ...up];
}

function polyShape(pts: V2[]): THREE.Shape {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

/** x 축(+x) 방향 원통: x0 ~ x1, 가운데 (y, z) */
const cylX = (r: number, x0: number, x1: number, y = 0, z = 0, segs = 24): THREE.BufferGeometry => cylGeo('x', r, x0, x1, y, z, segs);

/** 속이 빈 관(축 +x): x0 ~ x1 */
function tubeX(rIn: number, rOut: number, x0: number, x1: number, segs = 36): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, x0, x1), segs);
  g.rotateZ(-Math.PI / 2); // y → x
  return g;
}

/** 실린더 몸통(pivot 원점, +x): 고리 + 목 + 닫힌 끝 + 관 */
function cylBody(ringR: number, neck: number, R: number, rIn: number, tubeLen: number): THREE.BufferGeometry {
  return merge([ringPlate(ringR, PIN, -0.02, 0.02), cylX(PIN, ringR - 0.01, neck + 0.01), cylX(R, neck, neck + 0.02, 0, 0, 36), tubeX(rIn, R, neck + 0.02, neck + tubeLen)]);
}

/** 실린더 막대(pivot 원점, +x): 고리 + 막대 */
function cylRod(ringR: number, r: number, start: number, len: number): THREE.BufferGeometry {
  return merge([ringPlate(ringR, PIN, -0.02, 0.02), cylX(r, start, start + len, 0, 0, 24)]);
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
  const barG = new THREE.CylinderGeometry(0.013, 0.013, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.04, 0.09, 16);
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
  return { grp, bar, head };
}

function setArrowLen(a: Arrow, len: number): void {
  const l = Math.max(0.01, len - 0.09);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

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

interface TagDef {
  stage: number;
  text: string;
  k: number;
  /** 지금 자리(세계). null 이면 숨김 */
  pos: () => [number, number, number] | null;
  tip: THREE.Object3D | null;
}

const RED = 0xd94a3a;
const GREEN = 0x2fae5a;
const YEL = 0xf2b619;

export default function buildD125(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 1.6));

  // ───────────── 재질 ─────────────
  const matFix = paint(0x647f90);
  const matSkin = paint(0xdfe5ea);
  const matCut = paint(0xf2c79b);
  const matSteel = steel();
  const matBright = paint(0x9aa3ad, { metalness: 0.6, roughness: 0.35 });
  const matTire = plastic(0x2b3033, { roughness: 0.85 });
  const matRim = paint(0x8fa2af, { metalness: 0.5, roughness: 0.35 });
  const matUpper = paint(0x2f7fd8);
  const matLower = paint(0xf08c1e);
  const matLug = paint(0xc0392b);
  const matSpr = paint(0xe8c25a);
  const matMain = paint(0x4d5a64, { metalness: 0.4 });
  matMain.side = THREE.DoubleSide;
  const matUnlBody = paint(0x647f90, { metalness: 0.4 });
  matUnlBody.side = THREE.DoubleSide;
  const matGround = paint(0x8a8f7a);
  const matDash = glow(0x27313a, 1.0);
  matDash.depthTest = false;
  matDash.depthWrite = false;

  // ───────────── 고정 부품 ─────────────
  // 몸통: 앞쪽을 잘라 바퀴 칸 속을 보인다 — 천장(skin)·뒤 벽·아랫면 띠 둘(가운데는 바퀴 칸 입구, 문은 뺐다). 잘린 앞면은 살구색
  g.add(named(mesh(merge([cylGeo('y', 0.06, 0.18, BELLY0, -2.0, -0.5, 24), cylGeo('y', 0.06, 0.18, BELLY0, 2.0, -0.5, 24)]), matFix), 'posts'));
  g.add(named(mesh(boxGeo(-2.1, 2.1, 3.15, 3.28, -0.64, 0.6), matSkin), 'skin'));
  g.add(named(mesh(boxGeo(-2.1, 2.1, BELLY1, 3.15, -0.64, -0.58), matSkin), 'bayWall'));
  g.add(named(mesh(boxGeo(-2.1, BAY0, BELLY0, BELLY1, -0.64, 0.6), matSkin), 'bellyL'));
  g.add(named(mesh(boxGeo(BAY1, 2.1, BELLY0, BELLY1, -0.64, 0.6), matSkin), 'bellyR'));
  g.add(named(mesh(boxGeo(-2.1, 2.1, 3.15, 3.28, 0.6, 0.606), matCut), 'cutTop'));
  g.add(named(mesh(boxGeo(-2.1, BAY0, BELLY0, BELLY1, 0.6, 0.606), matCut), 'cutL'));
  g.add(named(mesh(boxGeo(BAY1, 2.1, BELLY0, BELLY1, 0.6, 0.606), matCut), 'cutR'));
  // 다리 축 받침: 판 둘 + 축
  g.add(
    named(
      mesh(
        merge([boxGeo(-0.55, -0.35, 2.45, 3.15, ZPLATE, ZPLATE + 0.08), boxGeo(-0.55, -0.35, 2.45, 3.15, -ZPLATE - 0.08, -ZPLATE), cylGeo('z', 0.1, -ZPLATE - 0.08, ZPLATE + 0.08, K.TL[0], K.TL[1], 32)]),
        matFix
      ),
      'legMount'
    )
  );
  // 윗축 받침: 판 + 둥근 보스 + 핀 (보스 가운데 S)
  g.add(
    named(
      mesh(merge([boxGeo(0.3, 0.5, K.S[1], 3.15, ZU1, ZL1), cylGeo('z', 0.06, ZU1, ZL1, K.S[0], K.S[1], 32), cylGeo('z', PIN, ZU0 - 0.005, ZL1 - 0.01, K.S[0], K.S[1], 20)]), matFix),
      'braceMount'
    )
  );
  // 주 실린더 받침 판 + U 핀
  g.add(
    named(
      mesh(
        merge([boxGeo(-1.5, -1.4, K.U[1], 3.15, ZMAIN - 0.06, ZMAIN - 0.02), cylGeo('z', PIN, ZMAIN - 0.055, ZMAIN + 0.025, K.U[0], K.U[1], 20), cylGeo('z', 0.06, ZMAIN - 0.06, ZMAIN - 0.02, K.U[0], K.U[1], 28)]),
        matFix
      ),
      'mainMount'
    )
  );
  // 풀림 실린더 받침 판 + W 핀
  g.add(named(mesh(merge([boxGeo(0.9, 1.0, K.W[1], 3.15, 0.16, 0.2), cylGeo('z', 0.055, 0.16, 0.2, K.W[0], K.W[1], 28), cylGeo('z', PIN, 0.165, ZUNL + 0.025, K.W[0], K.W[1], 20)]), matFix), 'unlockMount'));

  // ───────────── 다리(다리 축 둘레로 돈다) ─────────────
  const legG = named(new THREE.Group(), 'legG');
  legG.position.set(K.TL[0], K.TL[1], 0);
  g.add(legG);
  {
    // 허브(축이 지나는 구멍) + 관 + 아래 갈래·가로대 + 핀들
    const hub = ringPlate(0.16, 0.101, -0.12, 0.12); // 구멍(48 나눔)의 가장 안쪽 0.1008 > 축 0.10
    const tube = cylGeo('y', 0.08, -1.45, -0.12, 0, 0, 24);
    const crown = boxGeo(-0.07, 0.07, -1.5, -1.4, -0.2, 0.2);
    const forks: THREE.BufferGeometry[] = [];
    for (const sz of [1, -1]) {
      const z0 = sz > 0 ? 0.14 : -0.2;
      const z1 = sz > 0 ? 0.2 : -0.14;
      const s = new THREE.Shape();
      s.moveTo(-0.05, -1.4);
      s.lineTo(0.05, -1.4);
      s.lineTo(0.05, -1.95);
      s.absarc(0, -1.95, 0.05, 0, -Math.PI, true);
      s.lineTo(-0.05, -1.4);
      s.closePath();
      forks.push(plate(s, z0, z1));
    }
    const axle = cylGeo('z', 0.04, -0.21, 0.21, 0, -1.95, 20);
    const pinMain = cylGeo('z', PIN, -0.04, ZMAIN - 0.025, K.MAIN_LEG[0], K.MAIN_LEG[1], 20);
    const pinQ = cylGeo('z', PIN, 0.04, ZL1 + 0.005, 0, -K.QLOC, 20);
    const bracket = boxGeo(0, 0.26, K.SPRING_LEG[1] - 0.03, K.SPRING_LEG[1] + 0.03, 0.02, 0.09);
    const pinSpr = cylGeo('z', PIN, 0.05, ZSPR + 0.03, K.SPRING_LEG[0], K.SPRING_LEG[1], 20);
    legG.add(named(mesh(merge([hub, tube, crown, ...forks, axle, pinMain, pinQ, bracket, pinSpr]), matSteel), 'leg'));
    // 바퀴: 타이어(검정) + 휠(회색). 날 때 멈춰 있다
    const wheelG = named(new THREE.Group(), 'wheelG');
    wheelG.position.set(0, -1.95, 0);
    legG.add(wheelG);
    const tireG = lathe(
      [
        [0.26, -0.12],
        [0.36, -0.12],
        [0.38, -0.1],
        [0.38, 0.1],
        [0.36, 0.12],
        [0.26, 0.12],
        [0.26, -0.12]
      ],
      56
    );
    tireG.rotateX(Math.PI / 2);
    wheelG.add(named(mesh(tireG, matTire), 'wheel'));
    const rimG = lathe(tubeProfile(0.041, 0.26, -0.1, 0.1), 48); // 바퀴 축(r .04)이 지나는 구멍
    rimG.rotateX(Math.PI / 2);
    wheelG.add(named(mesh(rimG, matRim), 'rim'));
  }

  // ───────────── 위·아래 막대, 무릎 핀, 멈춤 턱 ─────────────
  const upperG = named(new THREE.Group(), 'upperG');
  upperG.position.set(K.S[0], K.S[1], 0);
  g.add(upperG);
  upperG.add(
    named(
      mesh(merge([plate(linkShape(K.A, 0.03, 0.05), ZU0, ZU1), cylGeo('z', PIN, ZUNL - 0.025, ZU0 + 0.005, K.UNLOCK_ARM, 0, 20)]), matUpper),
      'upperLink'
    )
  );

  const lowerG = named(new THREE.Group(), 'lowerG');
  g.add(lowerG);
  // 멈춤 턱: 잠긴 자세의 위 막대 옆면(반폭 .03)에 닿는 작은 덩이. 위 막대 방향 u, 그 왼쪽(반시계) 수직 n
  const alphaLock = Math.atan2(K.poseAtQ(0).Q[1] - K.K0[1], K.poseAtQ(0).Q[0] - K.K0[0]);
  const toLocal = (a: number, p: number): V2 => {
    const ux = Math.cos(K.THETA_LOCK + Math.PI);
    const uy = Math.sin(K.THETA_LOCK + Math.PI);
    const ox = a * ux - p * uy;
    const oy = a * uy + p * ux;
    return [ox * Math.cos(alphaLock) + oy * Math.sin(alphaLock), -ox * Math.sin(alphaLock) + oy * Math.cos(alphaLock)];
  };
  const lugPts: V2[] = [toLocal(0.065, 0.03), toLocal(0.115, 0.03), toLocal(0.115, 0.07), toLocal(0.065, 0.07)];
  {
    const tabPts: V2[] = [toLocal(0.07, 0.03), toLocal(0.07, 0.07)];
    for (let i = 0; i < 16; i++) tabPts.push([0.05 * Math.cos((i / 16) * TAU), 0.05 * Math.sin((i / 16) * TAU)]);
    const tab = polyShape(hull(tabPts));
    tab.holes.push(circlePath(0, 0, HOLE));
    lowerG.add(named(mesh(merge([plate(linkShape(K.B, 0.03, 0.05), ZU1, ZL1), plate(tab, ZU1, ZL1)]), matLower), 'lowerLink'));
    lowerG.add(named(mesh(plate(polyShape(lugPts), ZU0, ZU1), matLug), 'stopLug'));
  }
  const kneeG = named(new THREE.Group(), 'kneeG');
  g.add(kneeG);
  kneeG.add(named(mesh(cylGeo('z', PIN, ZU0 - 0.005, ZSPR + 0.03, 0, 0, 20), matBright), 'kneePin'));

  // ───────────── 잠금 용수철(노랑) ─────────────
  const SPR_R = 0.04;
  const SPR_W = 0.007;
  const spring = coilSpring('lockSpring', 14, SPR_R, SPR_W, 0xe8c25a);
  const sprG = named(new THREE.Group(), 'sprG');
  g.add(sprG);
  sprG.add(spring.group);
  {
    // 시작 고리를 축 방향이 아니라 핀이 지나는 고리(평면 xy)로 돌린다
    const endMesh = spring.group.getObjectByName('lockSpringEnd') as THREE.Mesh;
    endMesh.rotation.y = Math.PI / 2;
    endMesh.position.set(SPR_W, 0, SPR_W);
  }
  const sprFar = named(mesh(new THREE.TorusGeometry(SPR_R, SPR_W, 8, 28), matSpr), 'lockSpringFar');
  sprG.add(sprFar);

  // ───────────── 실린더(주·풀림) ─────────────
  const mainBody = named(new THREE.Group(), 'mainBody');
  mainBody.position.set(K.U[0], K.U[1], ZMAIN);
  g.add(mainBody);
  mainBody.add(named(mesh(cylBody(0.06, 0.1, 0.07, 0.05, 0.75), matMain), 'mainCyl'));
  const mainRod = named(new THREE.Group(), 'mainRod');
  g.add(mainRod);
  mainRod.add(named(mesh(cylRod(0.06, 0.035, 0.04, 0.77), matBright), 'mainRodMesh'));

  const unlBody = named(new THREE.Group(), 'unlBody');
  unlBody.position.set(K.W[0], K.W[1], ZUNL);
  g.add(unlBody);
  unlBody.add(named(mesh(cylBody(0.055, 0.08, 0.04, 0.028, 0.5), matUnlBody), 'unlockCyl'));
  const unlRod = named(new THREE.Group(), 'unlRod');
  g.add(unlRod);
  unlRod.add(named(mesh(cylRod(0.055, 0.02, 0.04, 0.46), matBright), 'unlockRod'));

  // ───────────── 땅 띠와 화살표(힘 보기, 잠겨 있을 때만) ─────────────
  const ground = named(mesh(boxGeo(-1.2, 0.3, 0.18, 0.22, -0.3, 0.3), matGround), 'ground');
  g.add(ground);
  const groundArrow = makeArrow('groundArrow', RED);
  const linkArrow = makeArrow('linkArrow', GREEN);
  const kneeArrow = makeArrow('kneeArrow', YEL);
  g.add(groundArrow.grp, linkArrow.grp, kneeArrow.grp);

  // 곧은 자세 선(점선, S → 아래 막대가 다리에 붙는 점 Q)
  const NDASH = 30;
  const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), matDash, NDASH);
  dashes.name = 'straightLine';
  dashes.castShadow = false;
  dashes.receiveShadow = false;
  dashes.frustumCulled = false;
  dashes.renderOrder = 8;
  dashes.layers.set(1);
  dashes.userData.noAO = true;
  g.add(dashes);
  const dM = new THREE.Matrix4();
  const dQ = new THREE.Quaternion();
  const dP = new THREE.Vector3();
  const dS = new THREE.Vector3();
  const ZAX = new THREE.Vector3(0, 0, 1);

  // ───────────── 지시선 자리 ─────────────
  const tipLeg = tipMesh('tipLeg', legG, 0, -0.9, 0.08);
  const tipWheel = tipMesh('tipWheel', legG, -0.32, -1.95, 0.12);
  const tipMain = tipMesh('tipMain', mainBody, 0.4, 0, 0.07);
  const tipBrace = tipMesh('tipBrace', lowerG, K.B / 2, 0, ZL1);
  const tipUpper = tipMesh('tipUpper', upperG, K.A / 2, 0, ZU1);
  const tipKnee = tipMesh('tipKnee', kneeG, 0, 0, ZSPR + 0.03);
  const lugC = lugPts.reduce<V2>((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]);
  const tipLug = tipMesh('tipLug', lowerG, lugC[0], lugC[1], ZU1);
  const tipSpring = tipMesh('tipSpring', sprG, 0.5, 0, SPR_R + SPR_W);
  const tipUnlock = tipMesh('tipUnlock', unlBody, 0.3, 0, 0.04);
  const tipLine = tipMesh('tipLine', g, 0, 0, 0.45);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1; // update 를 아직 못 받았으면 -1
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let manual = false;
  let returning = false; // 자동으로 돌아가는 중: 지금 자세에서 자동 자세로 빠르게 따라가 이어 붙인다
  let qM = 0; // 조작 중 길 위치
  let qT = 0; // 조작 목표
  let prevQ = 0;
  const CHASE = 3; // 돌아갈 때 따라가는 빠르기(자동 움직임의 3배)
  let pose = K.poseAtQ(0);
  let curQ = 0;

  const qNow = (): number => (manual ? qM : K.autoQ(tm));

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const mixPos: [number, number, number] = [0, 0, 0];
  /** 내린 자세 자리 a → 접힌 자세 자리 b (접힘 정도에 따라) */
  const mix = (a: [number, number, number], b: [number, number, number]): [number, number, number] => {
    const f = K.smooth(curQ / K.Q_TOTAL);
    mixPos[0] = a[0] + (b[0] - a[0]) * f;
    mixPos[1] = a[1] + (b[1] - a[1]) * f;
    mixPos[2] = a[2] + (b[2] - a[2]) * f;
    return mixPos;
  };
  const TAGS: TagDef[] = [
    {
      stage: 0,
      text: '다리',
      k: 0.62,
      pos: () => {
        const a = K.legPoint(pose.phi, -0.7, -1.25);
        return [a[0], a[1], 0.3];
      },
      tip: tipLeg
    },
    {
      stage: 0,
      text: '바퀴',
      k: 0.62,
      pos: () => {
        const a = K.legPoint(pose.phi, -0.75, -2.1);
        return [a[0], a[1], 0.3];
      },
      tip: tipWheel
    },
    { stage: 0, text: '주 실린더', k: 0.6, pos: () => [-1.55, 2.95, 0.0], tip: tipMain },
    { stage: 0, text: '접히는 버팀대', k: 0.6, pos: () => mix([0.9, 2.3, 0.5], [-0.25, 1.92, 0.5]), tip: tipBrace },
    { stage: 0, text: '몸통', k: 0.55, pos: () => [1.55, 3.05, 0.7], tip: null },
    // 1단계 이름표: 내린 자리(설계표) → 접힌 자리. 접히면 부품이 바퀴 칸 위쪽 좁은 띠에 모이므로, 이름표는 그 아래 두 줄(y 2.30·1.98)로 벌린다.
    // 윗줄(곧은 자세·멈춤 턱·위 막대)과 아랫줄(아래 막대·무릎·잠금 용수철)이 좌우 차례를 지킨 채 옮겨 가므로 접히는 도중에도 서로 겹치지 않는다
    { stage: 1, text: '위 막대', k: 0.5, pos: () => mix([0.75, 2.75, 0.5], [0.8, 2.3, 0.5]), tip: tipUpper },
    { stage: 1, text: '아래 막대', k: 0.5, pos: () => mix([-0.55, 1.95, 0.5], [-0.85, 1.98, 0.5]), tip: tipBrace },
    { stage: 1, text: '무릎', k: 0.5, pos: () => mix([0.55, 2.02, 0.6], [0.45, 1.98, 0.6]), tip: tipKnee },
    { stage: 1, text: '멈춤 턱', k: 0.5, pos: () => mix([0.4, 2.3, 0.6], [-0.05, 2.3, 0.6]), tip: tipLug },
    { stage: 1, text: '잠금 용수철', k: 0.5, pos: () => mix([0.25, 1.55, 0.6], [1.05, 1.98, 0.6]), tip: tipSpring },
    { stage: 1, text: '풀림 실린더', k: 0.5, pos: () => [1.05, 2.85, 0.5], tip: tipUnlock },
    { stage: 1, text: '곧은 자세', k: 0.45, pos: () => mix([-0.35, 2.35, 0.5], [-0.85, 2.3, 0.5]), tip: tipLine },
    { stage: 2, text: '땅이 미는 힘', k: 0.5, pos: () => (locked() ? [0.0, 0.42, 0.3] : null), tip: null },
    { stage: 2, text: '막대가 눌림', k: 0.5, pos: () => (locked() ? [0.35, 1.85, 0.5] : null), tip: null },
    { stage: 2, text: '무릎이 턱 쪽으로', k: 0.5, pos: () => (locked() ? [-0.1, 2.68, 0.5] : null), tip: null },
    // 2단계, 잠금이 풀렸거나 올린 자세: 땅의 힘이 없으므로 화살표 대신 무엇이 풀렸는지 보인다
    { stage: 2, text: '땅에서 뜬 바퀴', k: 0.5, pos: () => (locked() ? null : mix([-1.2, 0.45, 0.3], [1.05, 1.75, 0.3])), tip: tipWheel },
    { stage: 2, text: '턱에서 떨어진 위 막대', k: 0.5, pos: () => (locked() ? null : mix([0.75, 2.75, 0.5], [0.0, 1.95, 0.5])), tip: tipUpper }
  ];
  function locked(): boolean {
    return curQ < 0.005;
  }
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    // 지시선 없음: 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 적용 ─────────────
  const apply = (): void => {
    const q = qNow();
    curQ = q;
    pose = K.poseAtQ(q);
    const { phi, thetaU, K: Kn, Q } = pose;

    legG.rotation.z = phi;
    upperG.rotation.z = thetaU;
    kneeG.position.set(Kn[0], Kn[1], 0);
    lowerG.position.set(Kn[0], Kn[1], 0);
    lowerG.rotation.z = Math.atan2(Q[1] - Kn[1], Q[0] - Kn[0]);

    // 실린더: 몸통 쪽 몸통, 다리·위 막대 쪽 막대(서로 마주 본다)
    const mp = K.legPoint(phi, K.MAIN_LEG[0], K.MAIN_LEG[1]);
    const am = Math.atan2(mp[1] - K.U[1], mp[0] - K.U[0]);
    mainBody.rotation.z = am;
    mainRod.position.set(mp[0], mp[1], ZMAIN);
    mainRod.rotation.z = am + Math.PI;
    const ua: K.V2 = [K.S[0] + K.UNLOCK_ARM * Math.cos(thetaU), K.S[1] + K.UNLOCK_ARM * Math.sin(thetaU)];
    const au = Math.atan2(ua[1] - K.W[1], ua[0] - K.W[0]);
    unlBody.rotation.z = au;
    unlRod.position.set(ua[0], ua[1], ZUNL);
    unlRod.rotation.z = au + Math.PI;

    // 잠금 용수철: 양 끝 고리의 가운데가 무릎 핀·다리 핀에 놓인다
    const sp = K.legPoint(phi, K.SPRING_LEG[0], K.SPRING_LEG[1]);
    const as = Math.atan2(sp[1] - Kn[1], sp[0] - Kn[0]);
    const Ls = Math.hypot(sp[0] - Kn[0], sp[1] - Kn[1]);
    sprG.position.set(Kn[0] - SPR_W * Math.cos(as), Kn[1] - SPR_W * Math.sin(as), ZSPR);
    sprG.rotation.z = as;
    spring.set(Ls + 2 * SPR_W);
    sprFar.position.set(Ls + SPR_W, 0, 0);
    tipSpring.position.x = Ls / 2;

    // 힘 보기: 땅 띠·화살표는 다리가 내려와 잠겨 있을 때만
    const lk = locked();
    const lockedNow = stage === 2 && lk;
    ground.visible = lockedNow; // 비행기가 땅을 떠난 뒤에 잠금을 풀므로 땅 띠도 잠겨 있을 때만
    groundArrow.grp.visible = lockedNow;
    linkArrow.grp.visible = lockedNow;
    kneeArrow.grp.visible = lockedNow;
    if (lockedNow) {
      const wc = K.legPoint(phi, 0, -1.95);
      groundArrow.grp.position.set(wc[0], 0.26, 0.26);
      groundArrow.grp.rotation.z = 0;
      setArrowLen(groundArrow, 0.45);
      const mx = (Kn[0] + Q[0]) / 2;
      const my = (Kn[1] + Q[1]) / 2;
      linkArrow.grp.position.set(mx, my, 0.45);
      linkArrow.grp.rotation.z = Math.atan2(Kn[1] - Q[1], Kn[0] - Q[0]);
      setArrowLen(linkArrow, 0.35);
      // 위 막대 K 쪽 끝에서 멈춤 턱 쪽(위 막대의 왼쪽 수직)으로
      const ux = Math.cos(thetaU + Math.PI);
      const uy = Math.sin(thetaU + Math.PI);
      kneeArrow.grp.position.set(Kn[0] + 0.1 * ux, Kn[1] + 0.1 * uy, 0.45);
      kneeArrow.grp.rotation.z = Math.atan2(ux, -uy); // 방향 n = (−uy, ux)
      setArrowLen(kneeArrow, 0.25);
    }

    // 곧은 자세 선: S → Q, 점선
    dashes.visible = stage >= 1;
    if (dashes.visible) {
      const dx = Q[0] - K.S[0];
      const dy = Q[1] - K.S[1];
      const L = Math.hypot(dx, dy);
      dQ.setFromAxisAngle(ZAX, Math.atan2(dy, dx));
      for (let i = 0; i < NDASH; i++) {
        const c = ((i + 0.5) / NDASH) * L;
        dP.set(K.S[0] + (dx / L) * c, K.S[1] + (dy / L) * c, 0.46);
        dS.set((L / NDASH) * 0.55, 0.006, 0.006);
        dM.compose(dP, dQ, dS);
        dashes.setMatrixAt(i, dM);
      }
      dashes.instanceMatrix.needsUpdate = true;
    }
    tipLine.position.set((K.S[0] + Q[0]) / 2, (K.S[1] + Q[1]) / 2, 0.46);

    // 이름표
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (vis) {
        const pp = def.pos();
        if (pp === null) vis = false;
        else w.position.set(pp[0], pp[1], pp[2]);
      }
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  /** 정지 중 자동으로 돌아갈 때 같은 자세가 되는 시각(같은 되풀이 안에서) */
  const alignTime = (q: number): number => {
    const base = Math.floor(tm / K.PERIOD) * K.PERIOD;
    if (q < 1e-4) return base + 0.5;
    if (q > K.Q_TOTAL - 1e-4) return base + 7.0;
    return base + 1.5 + q;
  };

  const setControl = (id: string, v: number): void => {
    if (id !== 'down') return;
    if (!manual) {
      qM = K.autoQ(tm);
      manual = true;
    }
    returning = false;
    qT = K.Q_TOTAL * (1 - K.clamp(v, 0, 1));
    if (stopped()) qM = qT; // 정지 중이거나 아직 움직인 적이 없으면 바로 끝 자세
    apply();
  };

  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const L = K.lengths(pose);
    const ph = manual
      ? K.phaseOf(curQ, Math.abs(qT - qM) < 1e-4 ? 0 : qT > qM ? 1 : -1)
      : K.autoPhase(tm);
    out.push({ label: '다리 각', value: `${(pose.phi / DEG).toFixed(1)}°(0 = 내림, 92 = 접힘)` });
    out.push({ label: '무릎이 곧은 자세를 넘은 각', value: `${K.overDeg(pose.thetaU).toFixed(1)}°(+ 가 잠김 쪽)` });
    out.push({ label: '주 실린더 길이', value: L.main.toFixed(3) });
    out.push({ label: '상태', value: K.PHASE_NAMES[ph]! });
    const principle = [
      '유압 실린더가 다리를 뒤로 돌려 몸통 속 바퀴 칸에 접어 넣어요. 날 때 바람의 저항을 줄여요.',
      '버팀대는 무릎이 곧은 자세(점선)를 4° 넘어 빨간 멈춤 턱에 닿을 때까지 펴져요. 용수철이 그 자세를 지키고, 접을 때는 풀림 실린더가 먼저 무릎을 되밀어요.',
      curQ < 0.005
        ? '땅이 바퀴를 뒤로 밀면 아래 막대가 눌려 무릎을 멈춤 턱 쪽으로 밀어요. 힘이 셀수록 더 단단히 잠겨요.'
        : '지금은 비행기가 땅을 떠나 바퀴를 미는 힘이 없어요. 위 막대가 멈춤 턱에서 떨어져 버팀대가 꺾일 수 있어요. 「내리기」로 잠그면 땅이 미는 힘을 볼 수 있어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '실물은 무릎을 붙잡는 작은 잠금 링크가 따로 있는 경우가 많아요. 모형은 무릎 자체가 넘어 잠기는 꼴로 줄였어요.' });
    out.push({ label: '메모', value: '접는 방향은 비행기마다 달라요(앞·뒤·안쪽). 모형은 뒤로 접혀요. 바퀴 칸 문과 완충 장치, 유압 관은 뺐고 몸통은 아랫면만 그렸어요.' });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '몸통은 앞쪽을 잘라 바퀴 칸 속을 보였어요(살구색이 잘린 면). 실린더는 바퀴 칸 천장의 받침과 다리 사이에서 늘고 줄고, 접힌 다리와 바퀴는 몸통 아랫면 위 바퀴 칸에 들어가요.'
          : stage === 1
            ? '색: 파랑은 위 막대, 주황은 아래 막대, 노랑은 잠금 용수철, 빨간 덩이는 멈춤 턱이에요. 점선은 무릎이 지나야 하는 곧은 자세예요.'
            : '화살표 색: 빨강은 땅이 미는 힘, 초록은 막대가 눌리는 힘, 노랑은 위 막대가 멈춤 턱을 누르는 쪽이에요. 땅 띠와 화살표는 다리가 내려와 잠겨 있을 때만 그려요. 실제로는 비행기가 땅을 떠난 뒤에 잠금을 풀고 접으므로, 잠금이 풀리면 땅을 치워요.'
    });
    return out;
  };

  const tone = new MdTone('sine');
  return {
    group: g,
    stages: [
      { id: 'look', label: '접고 펴기', hint: '주 실린더가 다리를 뒤로 접어 몸통 속에 넣고, 다시 펴서 내려요.', view: { pos: [0.1, 1.85, 5.6], target: [0.05, 1.72, 0.0] } },
      {
        id: 'lock',
        label: '꺾임을 넘어 잠김',
        hint: '펴질 때 무릎이 점선(곧은 자세)을 조금 넘어 빨간 멈춤 턱에 닿아요. 접을 때는 풀림 실린더가 무릎을 점선 너머로 되밀어요.',
        view: { pos: [0.55, 2.3, 3.5], target: [0.2, 2.25, 0.3] }
      },
      {
        id: 'load',
        label: '힘이 와도 잠김',
        hint: '땅이 바퀴를 뒤로 밀면 주황 아래 막대가 눌리고, 무릎은 멈춤 턱 쪽으로 더 눌려요. 그래서 버팀대가 접히지 않아요.',
        view: { pos: [1.2, 2.0, 4.6], target: [-0.1, 1.7, 0.1] }
      }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'down', label: '착륙 장치(올림 0 · 내림 1)', min: 0, max: 1, step: 1, value: 1 }],
    presets: [
      { label: '내리기', values: { down: 1 } },
      { label: '올리기', values: { down: 0 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual || returning) return;
      if (stopped()) {
        // 정지 중: 같은 자세가 되는 시각으로 옮겨 자세가 튀지 않게 한다
        tm = alignTime(qM);
        manual = false;
      } else {
        returning = true;
      }
      apply();
    },
    isManual: () => manual && !returning,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const step = dt * speed;
      tm += step;
      if (manual) {
        if (returning) {
          const target = K.autoQ(tm);
          const d = target - qM;
          const mv = CHASE * step;
          if (Math.abs(d) <= mv) {
            qM = target;
            manual = false;
            returning = false;
          } else qM += Math.sign(d) * mv;
        } else {
          const d = qT - qM;
          if (Math.abs(d) <= step) qM = qT;
          else qM += Math.sign(d) * step;
        }
      }
      apply();
      // 소리: 잠금 풀기 시작(딸깍 낮은 소리), 잠그는 끝(맑은 딸깍), 실린더가 움직이는 동안 낮은 울림
      const q = curQ;
      if (speed > 0 && step < 0.5) {
        if (prevQ <= 1e-4 && q > 1e-4) mdPluck(420, 0.4);
        else if (prevQ > 1e-4 && q <= 1e-4 && !(manual && returning)) mdPluck(700, 0.7);
      }
      const moving = speed > 0 && Math.abs(q - prevQ) > 1e-5 && Math.max(q, prevQ) > K.Q_UNLOCK ? 0.08 : 0;
      tone.set(75, moving);
      prevQ = q;
    },
    view: { pos: [0.1, 1.85, 5.6], target: [0.05, 1.72, 0.0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
