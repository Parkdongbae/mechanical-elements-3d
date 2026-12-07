// 130 네 발 로봇의 다리 — 다리마다 전동기 둘. 엉덩 전동기는 넓적다리를, 몸통에 붙은 무릎 전동기는 크랭크와 무릎 막대(평행 사변형)로 정강이를 돌린다.
// 로봇은 발끝이 갈 길(디딜 때 곧게 뒤로, 들 때 둥글게 앞으로)을 정하고 두 관절 각을 거꾸로 계산한다(역기구학).
// 설계표 docs/modern100-sheets/130.md · 식은 kit/k130.ts. 걸음은 시각 t 만의 닫힌 식(T = 8 초, 걸음 1.6 초 × 5).
// 조작(걸음 높이·보폭)은 모든 단계에서 되고, 정지 중에도 다리 자세·발끝 길·notes 가 바로 바뀐다. 재생 중 바꾸면 0.6 초 동안 이어 준다.
// 좌표: 옆에서 본 x(앞 +) · y(위 +) · z(+ 가 왼쪽 = 카메라 쪽). 다리 부품은 그 다리 평면 안에서 rotation.z 로 돈다. 오른쪽 다리는 z 만 뒤집는다(음수 scale 없음).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, rubber } from '../../models/materials';
import { circlePath, extrude, merge, mesh, stadiumShape } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import { mdPluck } from '../sound';
import type { ModernModel } from '../types';
import * as K from '../kit/k130';

const DEG = K.DEG;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const PINK = 0xd14fa0;
const PINK_DARK = 0x8f2e6e;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** z 범위를 다리 쪽(sz = ±1)에 맞춘다 */
const zr = (z0: number, z1: number, sz: number): [number, number] => (sz > 0 ? [z0, z1] : [-z1, -z0]);

/** 모양(x, y)을 z0 ~ z1 두께의 판으로 */
function plateZ(shape: THREE.Shape, z0: number, z1: number, segs = 48): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 원판(구멍 rIn) */
function discShape(r: number, rIn: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0, Math.PI * 2, false);
  if (rIn > 0) s.holes.push(circlePath(0, 0, rIn));
  return s;
}

/** 정강이 지레: x −0.08 의 반원 ~ x 0.025 의 곧은 끝(반폭 w) */
function leverShape(w: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.025, -w);
  s.lineTo(-0.08, -w);
  s.absarc(-0.08, 0, w, -Math.PI / 2, Math.PI / 2, true);
  s.lineTo(0.025, w);
  s.closePath();
  return s;
}

/** 정강이: x 0.025 의 곧은 끝 ~ x 0.50 의 반원(반폭 w) */
function shinShape(w: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.025, -w);
  s.lineTo(0.5, -w);
  s.absarc(0.5, 0, w, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(0.025, w);
  s.closePath();
  return s;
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

/** 평면(z 고정) 위의 굵은 선(띠 모양). 점을 고쳐 쓴다 */
interface Ribbon {
  mesh: THREE.Mesh;
  set(pts: K.V2[], n: number): void;
}
function makeRibbon(name: string, color: number, maxPts: number, z: number, width: number): Ribbon {
  const pos = new Float32Array(maxPts * 2 * 3);
  const nrm = new Float32Array(maxPts * 2 * 3);
  for (let i = 0; i < maxPts * 2; i++) nrm[i * 3 + 2] = 1;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  const idx: number[] = [];
  for (let k = 0; k < maxPts - 1; k++) {
    const a = k * 2;
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  geo.setIndex(idx);
  const mat = glow(color, 0.9);
  mat.side = THREE.DoubleSide;
  const m = named(mesh(geo, mat), name);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  m.userData.noAO = true;
  setMM(m, { kind: 'flow' });
  const hw = width / 2;
  return {
    mesh: m,
    set(pts: K.V2[], n: number): void {
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)]!;
        const b = pts[Math.min(n - 1, i + 1)]!;
        let dx = b[0] - a[0];
        let dy = b[1] - a[1];
        const L = Math.hypot(dx, dy) || 1;
        dx /= L;
        dy /= L;
        const p = pts[i]!;
        pos[i * 6] = p[0] - dy * hw;
        pos[i * 6 + 1] = p[1] + dx * hw;
        pos[i * 6 + 2] = z;
        pos[i * 6 + 3] = p[0] + dy * hw;
        pos[i * 6 + 4] = p[1] - dx * hw;
        pos[i * 6 + 5] = z;
      }
      geo.setDrawRange(0, Math.max(0, n - 1) * 6);
      (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }
  };
}

/** +x 방향 화살표. 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, len: number): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const l = len - 0.08;
  const barG = new THREE.CylinderGeometry(0.012, 0.012, l, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(l / 2, 0, 0);
  const headG = new THREE.ConeGeometry(0.035, 0.08, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(l + 0.04, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
  for (const o of [bar, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    o.layers.set(1);
    o.userData.noAO = true;
  }
  grp.add(bar, head);
  setMM(grp, { kind: 'arrow' });
  return grp;
}

type Part = 'thigh' | 'crank' | 'rod' | 'shin';

interface Leg {
  def: K.LegDef;
  hx: number;
  root: THREE.Group;
  thigh: THREE.Group;
  crank: THREE.Group;
  rod: THREE.Group;
  shin: THREE.Group;
  pose: K.Pose;
  p: number;
}

interface TagDef {
  stages: number[];
  text: string;
  k: number;
  /** 이름표 자리(세계). follow 가 있으면 기본 자세의 자리이고, 그 뒤로는 점을 따라간다 */
  pos: [number, number, number];
  /** 지시선 끝: 고정 점(세계) 또는 FL 다리 부품의 로컬 점 */
  tip: { world: [number, number, number] } | { part: Part; local: [number, number, number] } | { obj: THREE.Object3D };
  follow?: boolean;
  dyn?: () => [number, number, number];
}

export default function buildD130(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.4, 1.6));

  // ───────────── 재질 ─────────────
  const matFrame = paint(0x4d5a64, { roughness: 0.5 });
  const matDeck = paint(0x8fa2af, { roughness: 0.6 });
  const matRoller = paint(0x9aa3ad, { metalness: 0.4, roughness: 0.35 });
  const matBelt = rubber({ color: 0x2b2b2b });
  const matStripe = paint(0x8a8f94, { roughness: 0.6 });
  const matBody = paint(0xd9dde2, { roughness: 0.45 });
  const matHead = paint(0x27313a, { roughness: 0.4 });
  const matEye = glow(0x6fd0ff, 0.8);
  const matKneeMotor = paint(ORANGE, { roughness: 0.4 });
  const matHipMotor = paint(BLUE, { roughness: 0.4 });
  const matHipFace = paint(0x1f5fa8, { roughness: 0.4 });
  const matMark = paint(0xdfe6ea, { roughness: 0.5 });
  const matThigh = paint(BLUE, { roughness: 0.4 });
  const matOrange = paint(ORANGE, { roughness: 0.4 });
  const matPin = paint(0x9aa3ad, { metalness: 0.5, roughness: 0.3 });
  const matShin = paint(0x4d5a64, { roughness: 0.45 });
  const matFoot = rubber({ color: 0x2b2b2b });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // ───────────── 러닝머신(고정) ─────────────
  {
    const posts: THREE.BufferGeometry[] = [];
    for (const x of [-1.2, 1.2]) for (const z of [-0.58, 0.58]) posts.push(boxGeo(x - 0.03, x + 0.03, 0.18, 0.29, z - 0.03, z + 0.03));
    add(merge(posts), matFrame, 'tmPosts');
    add(merge([boxGeo(-1.42, 1.42, 0.28, 0.42, 0.56, 0.6), boxGeo(-1.42, 1.42, 0.28, 0.42, -0.6, -0.56)]), matFrame, 'tmSides');
    // 받침판은 옆 틀 안쪽 면(z ±0.56)까지 닿게 했다(설계표 ±0.54 는 틀과 .02 떨어져 뜬다)
    add(boxGeo(-1.3, 1.3, 0.305, 0.392, -0.56, 0.56), matDeck, 'tmDeck');
  }
  // 띠 굴대 둘(띠 속에 있어 보이지 않지만 띠를 받친다). 굴대 축은 옆 틀에 꽂힌다
  const rollers: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const rg = named(new THREE.Group(), sx > 0 ? 'tmRollerFrontG' : 'tmRollerRearG');
    rg.position.set(sx * K.ROLL_X, K.ROLL_Y, 0);
    g.add(rg);
    add(merge([cylGeo('z', K.ROLL_R, -0.55, 0.55, 0, 0, 40), cylGeo('z', 0.012, -0.58, 0.58, 0, 0, 16)]), matRoller, sx > 0 ? 'tmRollerFront' : 'tmRollerRear', rg);
    rollers.push(rg);
  }
  // 띠: 두 굴대를 감는 고리(넓은 면 z ±0.54 가 굴대를 감싼다), 두께 .008
  {
    const outer = stadiumShape(-K.ROLL_X, K.ROLL_Y, K.ROLL_X, K.ROLL_Y, K.ROLL_R + K.BELT_T);
    outer.holes.push(stadiumShape(-K.ROLL_X, K.ROLL_Y, K.ROLL_X, K.ROLL_Y, K.ROLL_R));
    add(plateZ(outer, -0.54, 0.54, 24), matBelt, 'tmBelt');
  }
  // 띠 무늬: 쌓인 거리만큼 띠를 따라 간다
  const stripes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.002, 1.0), matStripe, K.STRIPES);
  stripes.name = 'tmStripes';
  stripes.castShadow = false;
  stripes.receiveShadow = false;
  stripes.frustumCulled = false;
  stripes.userData.noAO = true;
  setMM(stripes, { kind: 'flow' });
  g.add(stripes);
  const M4 = new THREE.Matrix4();
  const RZ = new THREE.Matrix4();
  const lp: [number, number, number] = [0, 0, 0];
  const placeStripes = (acc: number): void => {
    const sp = K.LOOP_LEN / K.STRIPES;
    for (let i = 0; i < K.STRIPES; i++) {
      K.loopPoint(i * sp + acc, lp);
      M4.makeTranslation(lp[0], lp[1], 0);
      RZ.makeRotationZ(lp[2]);
      M4.multiply(RZ);
      stripes.setMatrixAt(i, M4);
    }
    stripes.instanceMatrix.needsUpdate = true;
  };
  // 띠가 가는 쪽(흰 화살표, 늘). 설계표 x 0.9 에서 시작하면 발끝 길 앞끝에 겹쳐 1.2 로 옮겼다
  const beltArrow = makeArrow('beltArrow', 0xffffff, 0.25);
  beltArrow.position.set(1.2, 0.45, 0.62);
  beltArrow.rotation.z = Math.PI;
  g.add(beltArrow);

  // ───────────── 몸통과 전동기(고정) ─────────────
  add(rboxGeo(-0.65, 0.65, 1.1, 1.36, -0.22, 0.22, 0.06, 0.02), matBody, 'body');
  add(rboxGeo(0.65, 0.72, 1.18, 1.3, -0.12, 0.12, 0.02, 0.006), matHead, 'bodyHead');
  // 눈: 머리 앞면(x 0.72)에 얕게 박은 납작한 원판 둘(.006 내밀음)
  add(merge([cylGeo('x', 0.02, 0.716, 0.726, 1.24, 0.06, 32), cylGeo('x', 0.02, 0.716, 0.726, 1.24, -0.06, 32)]), matEye, 'bodyEyes');
  {
    const knee: THREE.BufferGeometry[] = [];
    const hip: THREE.BufferGeometry[] = [];
    for (const L of K.LEGS) {
      const x = L.sx * K.HIP_X;
      const [k0, k1] = zr(0.22, 0.28, L.sz);
      const [h0, h1] = zr(0.28, 0.34, L.sz);
      knee.push(cylGeo('z', 0.085, k0, k1, x, K.HIP_Y, 48));
      hip.push(cylGeo('z', 0.085, h0, h1, x, K.HIP_Y, 48));
    }
    add(merge(knee), matKneeMotor, 'kneeMotors');
    add(merge(hip), matHipMotor, 'hipMotors');
  }

  // ───────────── 다리 넷 ─────────────
  const legs: Leg[] = [];
  for (const def of K.LEGS) {
    const s = def.sz;
    const hx = def.sx * K.HIP_X;
    const root = named(new THREE.Group(), `leg${def.id}`);
    root.position.set(hx, K.HIP_Y, 0);
    g.add(root);
    const thigh = named(new THREE.Group(), `thighG${def.id}`);
    const crank = named(new THREE.Group(), `crankG${def.id}`);
    const rod = named(new THREE.Group(), `rodG${def.id}`);
    const shin = named(new THREE.Group(), `shinG${def.id}`);
    root.add(thigh, crank, rod, shin);
    const nm = (n: string): string => `${n}${def.id}`;

    // 넓적다리(엉덩 축 구멍 r .02 — 무릎 전동기 축이 지난다) · 엉덩 전동기 출력판(무늬 하나, 함께 돈다) · 무릎 축
    {
      const sh = stadiumShape(0, 0, 0.5, 0, 0.03);
      sh.holes.push(circlePath(0, 0, 0.02));
      add(plateZ(sh, ...zr(0.345, 0.375, s)), matThigh, nm('thigh'), thigh);
      add(plateZ(discShape(0.06, 0.02), ...zr(0.34, 0.345, s)), matHipFace, nm('hipFace'), thigh);
      add(boxGeo(-0.056, -0.032, -0.006, 0.006, ...zr(0.345, 0.347, s)), matMark, nm('hipFaceMark'), thigh);
      add(cylGeo('z', 0.015, ...zr(0.35, 0.39, s), 0.5, 0, 32), matPin, nm('kneePin'), thigh);
    }
    // 크랭크(끝에 막대 핀 구멍) + 무릎 전동기 축(엉덩 전동기 속에서 나와 넓적다리를 지나 크랭크에 박힘)
    {
      const sh = stadiumShape(0, 0, K.LC, 0, 0.025);
      sh.holes.push(circlePath(K.LC, 0, 0.012));
      add(plateZ(sh, ...zr(0.38, 0.4, s)), matOrange, nm('crank'), crank);
      add(cylGeo('z', 0.02, ...zr(0.341, 0.39, s), 0, 0, 32), matPin, nm('kneeShaft'), crank);
    }
    // 무릎 막대(C → D, 넓적다리와 나란함) + 핀 둘
    {
      add(plateZ(stadiumShape(0, 0, K.L1, 0, 0.0175), ...zr(0.405, 0.425, s)), matOrange, nm('kneeRod'), rod);
      add(merge([cylGeo('z', 0.012, ...zr(0.38, 0.42, s), 0, 0, 32), cylGeo('z', 0.012, ...zr(0.38, 0.42, s), K.L1, 0, 32)]), matPin, nm('rodPins'), rod);
    }
    // 정강이(뒤쪽 −0.08 이 정강이 지레: 막대 핀 구멍과 무릎 축 구멍) + 발
    {
      const lv = leverShape(0.0225);
      lv.holes.push(circlePath(-0.08, 0, 0.012));
      lv.holes.push(circlePath(0, 0, 0.015));
      add(plateZ(lv, ...zr(0.38, 0.4, s)), matOrange, nm('shinLever'), shin);
      add(plateZ(shinShape(0.0225), ...zr(0.38, 0.4, s)), matShin, nm('shin'), shin);
      add(new THREE.SphereGeometry(K.FOOT_R, 24, 16).translate(K.L2, 0, s * 0.39), matFoot, nm('foot'), shin);
    }
    legs.push({ def, hx, root, thigh, crank, rod, shin, pose: K.newPose(), p: 0 });
  }
  const FL = legs[0]!;

  // ───────────── 발끝 길 · 각 호(원리 확대 단계) ─────────────
  const NP = 121;
  const ISTANCE = Math.round(K.DUTY * (NP - 1)); // 72
  const pathStance = makeRibbon('footPathStance', PINK_DARK, ISTANCE + 1, 0.43, 0.012);
  const pathSwing = makeRibbon('footPathSwing', PINK, NP - ISTANCE, 0.43, 0.012);
  g.add(pathStance.mesh, pathSwing.mesh);
  const footDot = named(mesh(new THREE.SphereGeometry(0.02, 16, 12), glow(PINK, 0.9)), 'footDot');
  footDot.castShadow = false;
  footDot.userData.noAO = true;
  setMM(footDot, { kind: 'flow' });
  g.add(footDot);
  const NA = 33;
  // 각 호: 설계표 반지름 .14·.11 은 크랭크·넓적다리에 가려 잘 보이지 않아 .22·.17 로 키웠다(굵기 .016)
  const R_ARC_T = 0.22;
  const R_ARC_C = 0.17;
  const arcThigh = makeRibbon('arcThigh', BLUE, NA, 0.44, 0.016);
  const arcCrank = makeRibbon('arcCrank', ORANGE, NA, 0.44, 0.016);
  const refDown = makeRibbon('refDown', 0x2f7fd8, 2, 0.44, 0.008);
  const refUp = makeRibbon('refUp', 0xf08c1e, 2, 0.44, 0.008);
  g.add(arcThigh.mesh, arcCrank.mesh, refDown.mesh, refUp.mesh);
  const ptsBuf: K.V2[] = Array.from({ length: NP }, () => [0, 0] as K.V2);
  const arcBuf: K.V2[] = Array.from({ length: NA }, () => [0, 0] as K.V2);
  const HX = FL.hx;
  const HY = K.HIP_Y;
  refDown.set([[HX, HY - 0.07], [HX, HY - R_ARC_T - 0.05]], 2);
  refUp.set([[HX, HY + 0.07], [HX, HY + R_ARC_C + 0.05]], 2);
  const arcTips = named(new THREE.Group(), 'arcTips');
  g.add(arcTips);
  const tipArcThigh = tipMesh('tipArcThigh', arcTips, 0, 0, 0.44);
  const tipArcCrank = tipMesh('tipArcCrank', arcTips, 0, 0, 0.44);
  const tipPathTop = tipMesh('tipPathTop', arcTips, HX, 0.575, 0.43);
  const markers = [pathStance.mesh, pathSwing.mesh, footDot, arcThigh.mesh, arcCrank.mesh, refDown.mesh, refUp.mesh];

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const partOf = (L: Leg, part: Part): THREE.Group => (part === 'thigh' ? L.thigh : part === 'crank' ? L.crank : part === 'rod' ? L.rod : L.shin);
  /** FL 다리 부품의 로컬 점 → 세계(모델) 좌표 */
  const legPoint = (L: Leg, part: Part, lx: number, ly: number, lz: number, out: THREE.Vector3): THREE.Vector3 => {
    const P = L.pose;
    let ox = 0;
    let oy = 0;
    let a = P.th1;
    if (part === 'crank') a = P.phi;
    else if (part === 'rod') {
      ox = K.LC * Math.cos(P.phi);
      oy = K.LC * Math.sin(P.phi);
    } else if (part === 'shin') {
      ox = P.kx;
      oy = P.ky;
      a = P.th2;
    }
    const c = Math.cos(a);
    const sn = Math.sin(a);
    return out.set(L.hx + ox + lx * c - ly * sn, K.HIP_Y + oy + lx * sn + ly * c, lz);
  };
  const TAGS: TagDef[] = [
    { stages: [0], text: '몸통', k: 0.64, pos: [0.0, 1.7, 0.3], tip: { world: [0, 1.36, 0.1] } },
    { stages: [0], text: '엉덩 전동기', k: 0.58, pos: [0.95, 1.55, 0.5], tip: { world: [0.48, 1.26, 0.34] } },
    { stages: [0], text: '무릎 막대', k: 0.58, pos: [0.0, 0.8, 0.6], tip: { part: 'rod', local: [0.25, 0, 0.425] }, follow: true },
    { stages: [0], text: '발', k: 0.58, pos: [0.95, 0.6, 0.65], tip: { part: 'shin', local: [K.L2, 0, 0.425] }, follow: true },
    { stages: [0], text: '러닝머신 띠', k: 0.58, pos: [-1.0, 0.62, 0.65], tip: { world: [-1.0, 0.4, 0.4] } },
    // 1단계 카메라(y 1.05)는 전동기 윗면보다 낮아, 지시선 끝을 카메라 쪽 옆면(무릎 전동기)과 앞면 테(엉덩 전동기)에 둔다
    { stages: [1], text: '무릎 전동기(몸통에 붙음)', k: 0.48, pos: [0.8, 1.42, 0.3], tip: { world: [0.564, 1.2, 0.25] } },
    { stages: [1], text: '엉덩 전동기', k: 0.48, pos: [0.92, 1.02, 0.45], tip: { world: [0.533, 1.127, 0.34] } },
    { stages: [1], text: '크랭크', k: 0.46, pos: [0, 0, 0], tip: { part: 'crank', local: [0.04, 0, 0.4] }, follow: true },
    // 넓적다리 이름표는 넓적다리의 오른쪽(앞)에 둔다 — 왼쪽에 두면 지시선이 무릎 막대 위를 지나 막대를 가리키는 것처럼 보였다
    { stages: [1], text: '넓적다리', k: 0.46, pos: [0.64, 0.86, 0.5], tip: { part: 'thigh', local: [0.3, 0, 0.375] }, follow: true },
    { stages: [1], text: '무릎 막대', k: 0.46, pos: [-0.05, 1.12, 0.55], tip: { part: 'rod', local: [0.35, 0, 0.425] }, follow: true },
    { stages: [1], text: '정강이 지레', k: 0.46, pos: [-0.1, 0.8, 0.5], tip: { part: 'shin', local: [-0.045, 0, 0.4] }, follow: true },
    { stages: [1], text: '정강이', k: 0.46, pos: [0.55, 0.62, 0.5], tip: { part: 'shin', local: [0.3, 0, 0.4] }, follow: true },
    { stages: [2], text: '발끝 길', k: 0.46, pos: [0.75, 0.7, 0.45], tip: { obj: tipPathTop }, dyn: () => [0.75, tipPathTop.position.y + 0.13, 0.45] },
    // 원리 확대 단계는 다리를 크게 보이게 카메라를 당겼다 — 「디딤」은 디딤 선의 뒤(왼쪽) 같은 높이에, 「크랭크 각」은 호의 오른쪽에 둔다
    { stages: [2], text: '디딤(곧게 뒤로)', k: 0.44, pos: [-0.05, 0.44, 0.45], tip: { world: [0.40, 0.435, 0.43] } },
    { stages: [2], text: '넓적다리 각', k: 0.44, pos: [0.85, 0.98, 0.45], tip: { obj: tipArcThigh } },
    { stages: [2], text: '크랭크 각', k: 0.44, pos: [0.82, 1.36, 0.45], tip: { obj: tipArcCrank } }
  ];
  // 기본 자세(FL 위상 0, 보폭 .34 · 높이 .14)에서 따라가는 이름표의 이름표 − 점 차이를 정한다
  K.poseAt(0, K.STRIDE0 / 100, K.HEIGHT0 / 100, FL.pose);
  const tv = new THREE.Vector3();
  interface Wrap {
    w: THREE.Group;
    def: TagDef;
    off: THREE.Vector3;
  }
  const wraps: Wrap[] = [];
  TAGS.forEach((def, i) => {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    let target: THREE.Object3D;
    if ('world' in def.tip) target = tipMesh(`tip${i}`, g, ...def.tip.world);
    else if ('part' in def.tip) target = tipMesh(`tip${i}`, partOf(FL, def.tip.part), ...def.tip.local);
    else target = def.tip.obj;
    w.add(leaderTo(t, target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    tagRoot.add(w);
    const off = new THREE.Vector3();
    if (def.follow === true && 'part' in def.tip) {
      legPoint(FL, def.tip.part, def.tip.local[0], def.tip.local[1], def.tip.local[2], tv);
      if (def.text === '크랭크') off.set(0.15, 0.12, 0.1);
      else off.set(def.pos[0] - tv.x, def.pos[1] - tv.y, def.pos[2] - tv.z);
    }
    wraps.push({ w, def, off });
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let acc = 0; // 띠가 간 거리(v·dt 를 쌓음)
  let manual = false;
  let tgtH = K.HEIGHT0 / 100;
  let tgtL = K.STRIDE0 / 100;
  let blend: { L0: number; H0: number; t0: number } | null = null;
  let Ls = tgtL;
  let Hs = tgtH;
  let lastSpeed = -1; // update 를 아직 못 받았으면 -1
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않는다 → 마지막 update 뒤 250ms 가 지나면 정지로 본다
  const playing = (): boolean => lastSpeed > 0 && performance.now() - lastUpd <= 250;
  let pathKey = '';
  let lastStep = 0;

  const effective = (): void => {
    if (blend !== null) {
      const e = K.ease((tm - blend.t0) / K.BLEND);
      if (e >= 1 || tm < blend.t0) {
        blend = null;
      } else {
        Ls = blend.L0 + (tgtL - blend.L0) * e;
        Hs = blend.H0 + (tgtH - blend.H0) * e;
        return;
      }
    }
    Ls = tgtL;
    Hs = tgtH;
  };

  const drawPath = (): void => {
    const key = `${Ls.toFixed(5)}:${Hs.toFixed(5)}`;
    if (key === pathKey) return;
    pathKey = key;
    for (let i = 0; i < NP; i++) {
      const p = Math.min(i / (NP - 1), 1 - 1e-9);
      const q = ptsBuf[i]!;
      K.foot(i === NP - 1 ? 1 - 1e-9 : p, Ls, Hs, q);
      q[0] += HX;
      q[1] += HY;
    }
    pathStance.set(ptsBuf, ISTANCE + 1);
    pathSwing.set(ptsBuf.slice(ISTANCE), NP - ISTANCE);
  };

  const drawArc = (rib: Ribbon, tip: THREE.Object3D, r: number, a0: number, a1: number): void => {
    for (let i = 0; i < NA; i++) {
      const a = a0 + ((a1 - a0) * i) / (NA - 1);
      arcBuf[i]![0] = HX + r * Math.cos(a);
      arcBuf[i]![1] = HY + r * Math.sin(a);
    }
    rib.set(arcBuf, NA);
    const am = (a0 + a1) / 2;
    tip.position.set(HX + r * Math.cos(am), HY + r * Math.sin(am), 0.44);
  };

  const apply = (): void => {
    effective();
    for (const L of legs) {
      L.p = K.phaseOf(tm, L.def.off);
      const P = K.poseAt(L.p, Ls, Hs, L.pose);
      L.thigh.rotation.z = P.th1;
      L.crank.rotation.z = P.phi;
      L.rod.position.set(K.LC * Math.cos(P.phi), K.LC * Math.sin(P.phi), 0);
      L.rod.rotation.z = P.th1;
      L.shin.position.set(P.kx, P.ky, 0);
      L.shin.rotation.z = P.th2;
    }
    tipPathTop.position.set(HX, HY - K.H0 + Hs, 0.43);
    placeStripes(acc);
    for (const rg of rollers) rg.rotation.z = acc / K.ROLL_R;

    const show2 = stage === 2;
    for (const m of markers) m.visible = show2;
    if (show2) {
      drawPath();
      const P = FL.pose;
      footDot.position.set(HX + P.fx, HY + P.fy, 0.43);
      drawArc(arcThigh, tipArcThigh, R_ARC_T, -Math.PI / 2, P.th1);
      drawArc(arcCrank, tipArcCrank, R_ARC_C, Math.PI / 2, P.phi);
    }

    for (const { w, def, off } of wraps) {
      // 숨은 단계의 이름표도 자리는 늘 맞춘다(단계를 바꾸는 순간 튀지 않게)
      w.visible = def.stages.includes(stage);
      if (def.dyn !== undefined) {
        const p = def.dyn();
        w.position.set(p[0], p[1], p[2]);
      } else if (def.follow === true && 'part' in def.tip) {
        legPoint(FL, def.tip.part, def.tip.local[0], def.tip.local[1], def.tip.local[2], tv);
        w.position.set(tv.x + off.x, tv.y + off.y, tv.z + off.z);
      }
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  /** 목표 보폭·높이를 바꾼다. 재생 중이면 지금 값에서 0.6 초 동안 이어 주고, 정지 중이면 바로 놓는다 */
  const retarget = (L: number, H: number): void => {
    effective();
    blend = playing() ? { L0: Ls, H0: Hs, t0: tm } : null;
    tgtL = L;
    tgtH = H;
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const P = FL.pose;
    out.push({ label: '왼쪽 앞다리', value: K.stance(FL.p) ? '디딤 — 발이 띠와 함께 뒤로' : '흔듦 — 발을 들어 앞으로' });
    out.push({ label: '디딘 다리', value: `${legs.filter((L) => K.stance(L.p)).length}개` });
    out.push({ label: '넓적다리(엉덩 전동기)', value: `아래에서 뒤로 ${(-P.th1 / DEG - 90).toFixed(0)}°` });
    out.push({ label: '크랭크(무릎 전동기)', value: `위에서 뒤로 ${(P.phi / DEG - 90).toFixed(0)}°` });
    out.push({ label: '띠 빠르기', value: `${(100 * K.beltSpeed(Ls)).toFixed(0)}cm/초` });
    const principle = [
      '대각선의 두 다리가 함께 디뎌서 늘 두 발 이상이 몸을 받쳐요.',
      '무릎 전동기를 몸통에 두면 다리가 가벼워 빨리 흔들 수 있어요. 막대는 넓적다리와 늘 나란해서 크랭크가 돈 만큼 정강이도 돌아요.',
      '발끝 길을 먼저 정하고, 두 다리 길이로 삼각형을 풀어 관절 각을 구해요. 이것을 거꾸로 계산하기(역기구학)라고 해요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '파랑은 엉덩 전동기와 그것이 돌리는 넓적다리, 주황은 무릎 전동기와 그것이 돌리는 크랭크·막대·정강이 지레예요.' });
    if (stage === 2) {
      out.push({ label: '색', value: '분홍 선은 왼쪽 앞다리 발끝이 지나는 길이에요(짙은 부분이 디딤, 분홍 공이 지금 발끝). 파랑 호는 아래 방향에서 넓적다리까지, 주황 호는 위 방향에서 크랭크까지의 각이에요.' });
    } else {
      out.push({ label: '색', value: '흰 화살표는 러닝머신 띠가 가는 쪽이에요. 띠의 회색 줄무늬가 띠와 함께 움직여요.' });
    }
    out.push({ label: '메모', value: '무릎 전동기의 축은 엉덩 전동기와 넓적다리 속을 지나 바깥의 크랭크를 돌려요(속은 보이지 않아요).' });
    out.push({ label: '메모', value: '옆으로 벌리는 관절, 몸통의 흔들림, 발의 힘 감지, 전선·전지는 뺐어요. 로봇은 러닝머신 위를 걸어요 — 띠가 디딘 발과 같은 빠르기로 뒤로 감겨서, 앞으로 걸어도 몸은 제자리에 있어요. 네 다리가 같은 길을 반 걸음씩 엇갈려 걷는 걸음새 하나만 보이고, 보기 쉽게 천천히(한 걸음 1.6초) 걸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '러닝머신 위를 걷는 로봇', hint: '대각선의 두 다리씩 번갈아 디뎌요. 디딘 발은 띠와 함께 뒤로 가고, 든 발은 앞으로 와요.', view: { pos: [1.1, 1.35, 3.3], target: [0, 0.85, 0] } },
      { id: 'knee', label: '무릎 전동기와 막대', hint: '무릎 전동기는 몸통에 있어요. 주황 크랭크가 막대를 밀고 당겨 정강이를 돌려요.', view: { pos: [1.09, 1.07, 1.96], target: [0.4, 0.9, 0.38] } },
      { id: 'path', label: '발끝 길과 두 관절 각', hint: '분홍 길이 발끝이 갈 길이에요. 로봇은 이 길에 맞는 넓적다리 각과 정강이 각을 계산해서 두 전동기를 돌려요.', view: { pos: [0.45, 0.957, 1.97], target: [0.45, 0.9, 0.39] } }
    ],
    setStage,
    hasSound: true,
    controls: [
      // 휴대전화에서는 첫 낱말만 보인다 — 「걸음」·「보폭(한」 대신 「발들기」·「보폭」만으로 뜻이 통하게
      { id: 'height', label: '발들기 높이(걸음 높이)', min: 4, max: 24, step: 2, value: K.HEIGHT0, unit: 'cm' },
      { id: 'stride', label: '보폭 (한 걸음 길이)', min: 10, max: 50, step: 2, value: K.STRIDE0, unit: 'cm' }
    ],
    presets: [
      { label: '낮고 짧게', values: { height: 6, stride: 16 } },
      { label: '보통', values: { height: 14, stride: 34 } },
      { label: '높게 들기', values: { height: 24, stride: 30 } },
      { label: '크게 성큼', values: { height: 12, stride: 50 } }
    ],
    setControl(id: string, v: number): void {
      if (id === 'height') retarget(tgtL, K.clamp(v, 4, 24) / 100);
      else if (id === 'stride') retarget(K.clamp(v, 10, 50) / 100, tgtH);
      else return;
      manual = true;
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      retarget(K.STRIDE0 / 100, K.HEIGHT0 / 100);
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const sim = dt * speed;
      effective();
      acc += K.beltSpeed(Ls) * sim;
      tm += sim;
      apply();
      // 어느 다리든 발이 띠에 닿는 순간(위상 0, 0.8 초마다 두 다리씩)
      const step = Math.floor(tm / (K.TC / 2));
      if (step !== lastStep) {
        if (speed > 0 && sim < 0.5) mdPluck(110, 0.3);
        lastStep = step;
      }
    },
    view: { pos: [1.1, 1.35, 3.3], target: [0, 0.85, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
