// 052 드론의 네 날개 — 대각선의 두 날개는 같은 쪽으로, 이웃한 날개는 반대로 돌아 몸통의 반작용을 지운다.
// 네 날개의 빠르기를 따로 바꾸면 몸이 기울거나(앞으로 가기) 돈다(제자리 돌기). 설계표 docs/modern100-sheets/052.md · 식은 kit/k052.ts.
// 좌표: 드론의 앞 +x, 위 +y, 오른쪽 +z. 바깥 그룹 drone(위치 (X, 1.35, 0), rotation.y = ψ) → 안쪽 그룹 droneTilt(rotation.z = −p) → 부품.
// 크기: 팔 끝 사이 약 25cm 의 작은 촬영용 드론을 1단위 ≈ 14cm 로 그렸다(특정 제품이 아님). 날개는 1초에 약 한 바퀴만 돌고,
// 빠르기의 차이·기울기(16°)·제자리 돌기는 잘 보이게 크게 했다. 움직임은 시각만의 닫힌 식(15초 되풀이).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom, tint } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k052';

const PI = Math.PI;
const DEG = K.DEG;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const YELLOW = 0xf2b619;
const GREEN = 0x2fae5a;
const RED = 0xe03a2e;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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

// ───────────── 날개 한 장: +x 로 뻗고 x 축 둘레로 θ = s·atan(0.09/r) 만큼 비틀린다(s = +1 반시계 방향 날개) ─────────────
const NS = 16;
const R_IN = 0.045;
const R_TIP0 = 0.42;
const R_OUT = 0.46;
/** 단면의 폭 c(r): 0.045 에서 0.065, 0.16 에서 0.105, 0.46 에서 0.045(사이는 직선) */
const chordOf = (r: number): number => (r <= 0.16 ? 0.065 + (0.04 * (r - R_IN)) / (0.16 - R_IN) : 0.105 - (0.06 * (r - 0.16)) / (R_OUT - 0.16));
/** 두께는 폭의 9% 인 납작한 타원(16점). 앞 가장자리(움직이는 쪽)가 높도록 s 마다 비틀림의 부호가 다르다 */
function bladeGeo(s: number, baseColor: number): THREE.BufferGeometry {
  const radii: number[] = [];
  for (let i = 0; i <= 12; i++) radii.push(R_IN + ((R_TIP0 - R_IN) * i) / 12);
  radii.push(R_TIP0, R_OUT); // 끝 0.42~0.46 은 흰색(경계에서 정점을 따로 둔다)
  const cBase = new THREE.Color(baseColor);
  const cTip = new THREE.Color(0xffffff);
  const pos: number[] = [];
  const col: number[] = [];
  const ringPt = (r: number, m: number): [number, number, number] => {
    const c = chordOf(r);
    const a = 0.045 * c;
    const ph = (2 * PI * m) / NS;
    const yy = a * Math.sin(ph);
    const zz = 0.5 * c * Math.cos(ph);
    const th = s * Math.atan(0.09 / r);
    const ct = Math.cos(th);
    const st = Math.sin(th);
    return [r, yy * ct - zz * st, yy * st + zz * ct];
  };
  radii.forEach((r, k) => {
    const cc = k >= 13 ? cTip : cBase;
    for (let m = 0; m < NS; m++) {
      const p = ringPt(r, m);
      pos.push(p[0], p[1], p[2]);
      col.push(cc.r, cc.g, cc.b);
    }
  });
  const idx: number[] = [];
  for (let k = 0; k < radii.length - 1; k++) {
    for (let m = 0; m < NS; m++) {
      const m1 = (m + 1) % NS;
      const a = k * NS + m;
      const b = (k + 1) * NS + m;
      const c = (k + 1) * NS + m1;
      const d = k * NS + m1;
      idx.push(a, b, c, a, c, d);
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  body.setIndex(idx);
  body.computeVertexNormals();
  // 두 끝을 막는다(바깥 −x, 끝 +x). 정점을 따로 두어 둘레 법선과 섞이지 않게 한다
  const cap = (r: number, up: boolean, color: number): THREE.BufferGeometry => {
    const tri: number[] = [];
    for (let m = 0; m < NS; m++) {
      const p0 = ringPt(r, m);
      const p1 = ringPt(r, (m + 1) % NS);
      if (up) tri.push(r, 0, 0, ...p1, ...p0);
      else tri.push(r, 0, 0, ...p0, ...p1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
    g.computeVertexNormals();
    return tint(g, color);
  };
  return merge([body, cap(R_IN, false, baseColor), cap(R_OUT, true, 0xffffff)]);
}
/** 날개 두 장 + 중심통 + 축을 한 메시로. 다른 장은 y 축으로 180° 돌린다(음수 scale 로 뒤집지 않는다) */
function rotorGeo(s: number, baseColor: number): THREE.BufferGeometry {
  const b1 = bladeGeo(s, baseColor);
  const b2 = b1.clone();
  b2.rotateY(PI);
  const hub = tint(cylGeo('y', 0.055, -0.03, 0.03, 0, 0, 24), baseColor);
  const axle = tint(cylGeo('y', 0.022, -0.06, -0.03, 0, 0, 16), baseColor);
  return merge([b1, b2, hub, axle]);
}

// ───────────── 화살표(깊이 검사를 끄고 나중에 그린다) ─────────────
const HEAD = 0.09;
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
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
function arrowMat(color: number): THREE.MeshStandardMaterial {
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  return m;
}
/** 로컬 +x 로 뻗는 곧은 화살표 */
function makeArrow(color: number, name: string): Arrow {
  const mat = arrowMat(color);
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(0.015, 0.015, 1, 12);
  sg.rotateZ(-PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.045, HEAD, 16);
  hg.rotateZ(-PI / 2);
  hg.translate(HEAD / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  grp.add(shaft, head);
  finishArrow(grp, [shaft, head]);
  return { grp, shaft, head };
}
function setArrowLen(a: Arrow, len: number): void {
  a.shaft.scale.x = Math.max(1e-4, len - HEAD);
  a.head.position.x = len - HEAD;
}

/** 둥근(돌림) 화살표: 48칸의 얇은 호에서 앞의 n칸만 drawRange 로 보이고, 끝에 납작한 세모 화살촉을 접선에 놓는다 */
const NARC = 48;
const RADSEG = 6;
const SPAN = 200 * DEG;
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
interface Round {
  grp: THREE.Group;
  tube: THREE.Mesh;
  head: THREE.Mesh;
  sign: number;
  r: number;
}
function makeRound(color: number, name: string, r: number, sign: number): Round {
  const mat = arrowMat(color);
  const grp = named(new THREE.Group(), name);
  const tube = mesh(new THREE.TubeGeometry(new ArcCurve(r, sign), NARC, 0.014, RADSEG, false), mat);
  const hg = extrude(shapeFrom([[0.1, 0], [0, -0.05], [0, 0.05]]), 0.014, 0, 1);
  hg.rotateX(-PI / 2); // 위에서 보아 세모, 두께는 y
  const head = mesh(hg, mat);
  grp.add(tube, head);
  finishArrow(grp, [tube, head]);
  return { grp, tube, head, sign, r };
}
/** 중심 (cx, cy, cz), 호의 가운데가 방향 outAng(위에서 보아 반시계, +x 가 0) 쪽이 되게 길이 len(rad) 만큼 그린다 */
function setRound(a: Round, cx: number, cy: number, cz: number, outAng: number, lenIn: number): void {
  const len = Math.min(lenIn, SPAN - 0.02);
  a.grp.position.set(cx, cy, cz);
  a.grp.rotation.y = outAng - (a.sign * len) / 2;
  const n = Math.min(NARC, Math.max(1, Math.ceil((NARC * len) / SPAN)));
  a.tube.geometry.setDrawRange(0, n * RADSEG * 6);
  const ae = a.sign * len;
  const tx = -a.sign * Math.sin(ae);
  const tz = -a.sign * Math.cos(ae);
  a.head.position.set(a.r * Math.cos(ae), 0, -a.r * Math.sin(ae));
  a.head.rotation.y = Math.atan2(-tz, tx);
}

const YB1 = 1.8;
const YB2 = 2.1;

/** 1단계 카메라(pos → target)의 화면 위쪽 방향(세계 좌표) */
const VIEW1_POS: [number, number, number] = [0.2, 3.75, 4.15];
const VIEW1_TARGET: [number, number, number] = [0, 1.42, -0.2];
const CAM1_UP: number[] = (() => {
  const f = new THREE.Vector3(VIEW1_TARGET[0] - VIEW1_POS[0], VIEW1_TARGET[1] - VIEW1_POS[1], VIEW1_TARGET[2] - VIEW1_POS[2]).normalize();
  const u = new THREE.Vector3(0, 1, 0).addScaledVector(f, -f.y).normalize();
  return [u.x, u.y, u.z];
})();

export default function buildD052(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 4.0));

  // ───────────── 재질 ─────────────
  const matGround = new THREE.MeshStandardMaterial({ color: 0x7f9cae, roughness: 0.95, metalness: 0 });
  const matLines = new THREE.MeshStandardMaterial({ color: 0xa9bfcc, roughness: 0.9, metalness: 0 });
  const matBody = paint(0xe6ebef);
  const matLeg = paint(0x4b5a66);
  const matLens = paint(0x22303a, { roughness: 0.25 });
  const matMark = paint(YELLOW);
  const matMotor = paint(0x596873);
  const matRotor = paint(0xffffff);
  matRotor.vertexColors = true;
  const matBoard = paint(0xf4f7f9);
  const matBoardLeg = paint(0x7b8a96);
  const matHover = paint(0x1f2d38);
  const matBlue = paint(BLUE);
  const matOrange = paint(ORANGE);

  // ───────────── 바닥: 무광 판과 0.3 간격의 밝은 선(땅이 움직이는 것이 보이도록) ─────────────
  {
    const gp = named(mesh(boxGeo(-2.1, 2.1, -0.005, 0.005, -1.5, 1.5), matGround), 'groundPlate');
    gp.position.y = 0.185;
    g.add(gp);
  }
  {
    const ls: THREE.BufferGeometry[] = [];
    for (let k = 1; k <= 9; k++) ls.push(boxGeo(-2.1, 2.1, 0.19, 0.192, -1.5 + 0.3 * k - 0.005, -1.5 + 0.3 * k + 0.005));
    for (let k = -6; k <= 6; k++) ls.push(boxGeo(0.3 * k - 0.005, 0.3 * k + 0.005, 0.19, 0.192, -1.5, 1.5));
    const lm = named(mesh(merge(ls), matLines), 'groundLines');
    lm.castShadow = false;
    lm.userData.noAO = true;
    setMM(lm, { kind: 'flow' });
    g.add(lm);
  }

  // ───────────── 드론 ─────────────
  const drone = named(new THREE.Group(), 'drone');
  const tiltG = named(new THREE.Group(), 'droneTilt');
  drone.add(tiltG);
  g.add(drone);

  // 몸통과 팔 넷과 모터 밑 원판: 한 메시. 팔은 몸통 속에서 0.04 물려 시작한다
  {
    const parts: THREE.BufferGeometry[] = [rboxGeo(-0.32, 0.32, -0.12, 0.12, -0.22, 0.22, 0.08, 0.03)];
    for (let i = 0; i < 4; i++) {
      const sx = Math.sign(K.MX[i]!);
      const sz = Math.sign(K.MZ[i]!);
      const x0 = 0.28 * sx;
      const z0 = 0.18 * sz;
      const x1 = K.MX[i]!;
      const z1 = K.MZ[i]!;
      const arm = new THREE.BoxGeometry(Math.hypot(x1 - x0, z1 - z0), 0.04, 0.09);
      arm.rotateY(-Math.atan2(z1 - z0, x1 - x0));
      arm.translate((x0 + x1) / 2, -0.04, (z0 + z1) / 2);
      parts.push(arm);
      parts.push(cylGeo('y', 0.12, -0.06, -0.02, x1, z1, 32));
    }
    tiltG.add(named(mesh(merge(parts), matBody), 'droneBody'));
  }
  {
    const legs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) legs.push(cylGeo('y', 0.022, -0.3, -0.06, K.MX[i]!, K.MZ[i]!, 16));
    tiltG.add(named(mesh(merge(legs), matLeg), 'droneLegs'));
  }
  tiltG.add(named(mesh(cylGeo('x', 0.08, 0.32, 0.38, 0, 0, 24), matLens), 'frontLens'));
  {
    // 앞쪽 표시: 몸통 윗면의 노란 세모. 모양의 둘째 축이 −z 라서 z 의 부호를 바꿔 적는다
    const geo = extrude(shapeFrom([[0.27, 0], [0.08, -0.11], [0.08, 0.11]]), 0.006, 0, 1);
    geo.rotateX(-PI / 2);
    geo.translate(0, 0.123, 0);
    tiltG.add(named(mesh(geo, matMark), 'frontMark'));
  }
  for (let i = 0; i < 4; i++) {
    tiltG.add(named(mesh(cylGeo('y', 0.095, -0.02, 0.1, K.MX[i]!, K.MZ[i]!, 32), matMotor), `motor${i}`));
  }
  // 날개는 s 마다 비틀림의 부호를 바꿔 새로 만든다(같은 모양 넷을 쓰면 둘이 공기를 위로 민다)
  const rotors: THREE.Group[] = [];
  const geoCache = new Map<string, THREE.BufferGeometry>();
  for (let i = 0; i < 4; i++) {
    const s = K.SG[i]!;
    const color = s > 0 ? BLUE : ORANGE;
    const key = `${s}`;
    let geo = geoCache.get(key);
    if (!geo) {
      geo = rotorGeo(s, color);
      geoCache.set(key, geo);
    }
    const rg = named(new THREE.Group(), `rotor${i}`);
    rg.position.set(K.MX[i]!, 0.16, K.MZ[i]!);
    rg.add(named(mesh(geo, matRotor), `rotorMesh${i}`));
    tiltG.add(rg);
    rotors.push(rg);
  }

  // ───────────── 공기의 점: 날개마다 10개, 위 → 아래 ─────────────
  const NDOT = 40;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 10, 8), glow(0x1c8fd6, 0.6), NDOT);
  dots.name = 'airDots';
  dots.frustumCulled = false;
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  tiltG.add(dots);
  const dm = new THREE.Matrix4();
  const dotCos: number[] = [];
  const dotSin: number[] = [];
  for (let k = 0; k < 10; k++) {
    dotCos.push(Math.cos(36 * k * DEG));
    dotSin.push(Math.sin(36 * k * DEG));
  }

  // ───────────── 빠르기 판(1·2단계) ─────────────
  const boardG = named(new THREE.Group(), 'speedBoardSet');
  g.add(boardG);
  boardG.add(named(mesh(boxGeo(-1.65, 1.65, 0, 0.95, -1.8, -1.75), matBoard), 'speedBoard'));
  const legL = named(mesh(boxGeo(-1.56, -1.5, 0, 1, -1.8, -1.75), matBoardLeg), 'speedLegLeft');
  const legR = named(mesh(boxGeo(1.5, 1.56, 0, 1, -1.8, -1.75), matBoardLeg), 'speedLegRight');
  legL.position.y = 0.18;
  legR.position.y = 0.18;
  g.add(legL, legR);
  {
    const hl = named(mesh(boxGeo(-1.55, 1.55, -0.007, 0.007, -1.7465, -1.7425), matHover), 'hoverLine');
    hl.position.y = 0.52;
    hl.castShadow = false;
    hl.userData.noAO = true;
    setMM(hl, { kind: 'flow' });
    boardG.add(hl);
  }
  const bars: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const b = named(mesh(boxGeo(-0.12, 0.12, 0, 1, -1.746, -1.742), K.SG[i]! > 0 ? matBlue : matOrange), `speedBar${i}`);
    b.position.x = -1.2 + 0.8 * i;
    b.castShadow = false;
    b.userData.noAO = true;
    setMM(b, { kind: 'flow' });
    boardG.add(b);
    bars.push(b);
  }

  // ───────────── 화살표 ─────────────
  const spinA: Round[] = [];
  const reactA: Round[] = [];
  for (let i = 0; i < 4; i++) {
    spinA.push(makeRound(YELLOW, `spinArrow${i}`, 0.3, K.SG[i]!));
    reactA.push(makeRound(RED, `reaction${i}`, 0.2, -K.SG[i]!));
  }
  const netCCW = makeRound(GREEN, 'netTorqueCCW', 0.3, 1);
  const netCW = makeRound(GREEN, 'netTorqueCW', 0.3, -1);
  const liftA: Arrow[] = [];
  for (let i = 0; i < 4; i++) {
    const a = makeArrow(GREEN, `lift${i}`);
    a.grp.rotation.z = PI / 2; // 기울기 그룹의 로컬 +y
    a.grp.position.set(K.MX[i]!, 0.2, K.MZ[i]!);
    liftA.push(a);
    tiltG.add(a.grp);
  }
  for (let i = 0; i < 4; i++) tiltG.add(spinA[i]!.grp, reactA[i]!.grp);
  tiltG.add(netCCW.grp, netCW.grp);
  const fwdA = makeArrow(RED, 'forwardShare');
  const wtA = makeArrow(0x34506b, 'weight');
  wtA.grp.rotation.z = -PI / 2;
  setArrowLen(wtA, 0.6);
  g.add(fwdA.grp, wtA.grp);

  // ───────────── 지시선이 닿는 자리(눈에 보이는 그 부품의 면 위의 보이지 않는 작은 삼각형) ─────────────
  tip(tiltG, 'tipRotorCCW', K.MX[1]!, 0.191, K.MZ[1]!); // 중심통 윗면(날개 그룹 원점 y 0.16 + 0.03 = 0.19, 0.001 위). 도는 날개에 붙이지 않는다
  tip(tiltG, 'tipRotorCW', K.MX[3]!, 0.191, K.MZ[3]!);
  tip(tiltG, 'tipBody', -0.15, 0.121, 0);
  tip(tiltG, 'tipMark', 0.17, 0.127, 0);
  tip(tiltG, 'tipMotor', K.MX[3]!, 0.04, 0.716);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const ps = K.newPose();
  const q = new Float64Array(4);
  const w = new Float64Array(4);
  const hp = [0, 0, 0];

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
    show: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, place: (w: THREE.Group) => void, show: () => boolean = () => true): void => {
    const wr = named(new THREE.Group(), `label${st}_${text}`);
    wr.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? wr : target));
    wr.scale.setScalar(k);
    tagRoot.add(wr);
    labs.push({ w: wr, stage: st, place, show });
  };
  /** 날개 i 의 중심(로컬 (모터 x, 0.20, 모터 z))의 세계 좌표 */
  const hub = (i: number): number[] => {
    K.toWorld(K.MX[i]!, 0.2, K.MZ[i]!, ps.X, ps.psi, ps.p, hp);
    return hp;
  };
  const YB = (): number => (stage === 1 ? YB1 : YB2);
  const dtp = (): number => Math.abs(Math.tan(ps.p));
  const fwdOn = (): boolean => 2 * dtp() > 0.1;

  // 0단계
  addLab(0, '반시계 방향 날개', 0.8, 'tipRotorCCW', (l) => {
    const h = hub(1);
    l.position.set(h[0]! + 0.1 * Math.cos(ps.psi), h[1]! + 0.5, h[2]!);
  });
  addLab(0, '시계 방향 날개', 0.8, 'tipRotorCW', (l) => {
    const h = hub(3);
    l.position.set(h[0]! - 0.1 * Math.cos(ps.psi), h[1]! + 0.5, h[2]!);
  });
  addLab(0, '몸통', 0.8, 'tipBody', (l) => l.position.set(ps.X, 2.7, -0.2));
  addLab(0, '앞쪽 표시', 0.8, 'tipMark', (l) => l.position.set(ps.X + 0.95 * Math.cos(ps.psi), 0.8, 0.75));
  // 1단계
  // 설계표는 hub + (0, 0.20, 0.30) 이었지만 그 자리는 카메라의 시선 위라 이름표가 날개 바로 위를 덮고 지시선이 보이지 않았다.
  // 1단계 카메라의 위쪽 방향(CAM1_UP)으로 0.45 만큼 띄워, 날개가 앞에 있든 뒤에 있든 화면에서 늘 같은 높이만큼 위에 오게 했다.
  // 날개가 몸통 바깥쪽(x)으로 0.3 비켜 선다(몸통이 돌아도 날개마다 바깥 방향은 몸통 중심에서 날개로 가는 쪽)
  const cup = (h: number[], k: number, kx: number, l: THREE.Group): void => {
    const ox = (h[0]! - ps.X) / 0.877;
    l.position.set(h[0]! + kx * ox + k * CAM1_UP[0]!, h[1]! + k * CAM1_UP[1]!, h[2]! + k * CAM1_UP[2]!);
  };
  addLab(1, '반시계 방향 날개', 0.75, 'tipRotorCCW', (l) => cup(hub(1), 0.38, 0.3, l));
  addLab(1, '시계 방향 날개', 0.75, 'tipRotorCW', (l) => cup(hub(3), 0.38, 0.3, l));
  addLab(1, '날개마다의 반작용', 0.75, null, (l) => cup(hub(0), 0.4, 0, l));
  addLab(1, '합친 돌림힘', 0.62, null, (l) => l.position.set(0, 1.8, 0), () => Math.abs(0.062 * ps.psidd) > 0.02); // 설계표는 y 1.64. 날개 이름표와 겹쳐 0.16 올렸다
  // 2단계
  addLab(2, '공기가 날개를 미는 힘', 0.8, null, (l) => l.position.set(ps.X, 2.07, 0.5));
  addLab(
    2,
    '앞으로 미는 몫',
    0.8,
    null,
    (l) => l.position.set(ps.X + (2 * dtp() + 0.42), 0.93, 0.7),
    () => ps.p > 0 && fwdOn()
  );
  addLab(
    2,
    '뒤로 미는 몫',
    0.8,
    null,
    (l) => l.position.set(ps.X - (2 * dtp() + 0.42), 0.93, 0.7),
    () => ps.p < 0 && fwdOn()
  );
  addLab(2, '무게', 0.85, null, (l) => l.position.set(ps.X, 0.35, 0.1));
  addLab(2, '모터', 0.8, 'tipMotor', (l) => l.position.set(ps.X - 0.85, 0.5, 0.8));
  // 1·2단계 빠르기 판
  for (const st of [1, 2]) {
    const k = st === 1 ? 0.8 : 0.85;
    addLab(st, '떠 있을 때와 견준 빠르기', k, null, (l) => l.position.set(0, YB() + 1.06, -1.65));
    ['앞 왼쪽', '앞 오른쪽', '뒤 왼쪽', '뒤 오른쪽'].forEach((t, i) => {
      addLab(st, t, k, null, (l) => l.position.set(-1.2 + 0.8 * i, YB() + 0.1, -1.65));
    });
  }

  // ───────────── 그리기 ─────────────
  const apply = (): void => {
    const c = K.mod(tm, K.PERIOD);
    K.pose(stage, c, ps);
    K.speeds(ps, q, w);

    drone.position.set(ps.X, K.TILT_Y, 0);
    drone.rotation.y = ps.psi;
    tiltG.rotation.z = -ps.p;
    for (let i = 0; i < 4; i++) rotors[i]!.rotation.y = K.rotorAngle(stage, i, c);

    const s12 = stage >= 1;
    boardG.visible = s12;
    legL.visible = s12;
    legR.visible = s12;
    dots.visible = s12;
    if (s12) {
      const yb = stage === 1 ? YB1 : YB2;
      boardG.position.y = yb;
      legL.scale.y = yb - 0.18;
      legR.scale.y = yb - 0.18;
      for (let i = 0; i < 4; i++) {
        const d = 2.6 * (w[i]! - 1);
        const len = Math.abs(d);
        const b = bars[i]!;
        b.visible = len >= 0.003;
        b.scale.y = Math.max(len, 1e-4);
        b.position.y = 0.52 + Math.min(0, d);
      }
      for (let i = 0; i < 4; i++) {
        for (let k = 0; k < 10; k++) {
          const u0 = 0.618 * k + 0.4 * c;
          const u = u0 - Math.floor(u0);
          const sc = Math.min(1, u / 0.1, (1 - u) / 0.1);
          dm.makeScale(sc, sc, sc);
          dm.setPosition(K.MX[i]! + 0.28 * dotCos[k]!, 0.42 - 1.04 * u, K.MZ[i]! + 0.28 * dotSin[k]!);
          dots.setMatrixAt(i * 10 + k, dm);
        }
      }
      dots.instanceMatrix.needsUpdate = true;
    }

    // 돌림 화살표(0·1단계)
    const dl = 0.062 * ps.psidd;
    for (let i = 0; i < 4; i++) {
      const out = Math.atan2(-Math.sign(K.MZ[i]!), Math.sign(K.MX[i]!));
      const sa = spinA[i]!;
      sa.grp.visible = stage <= 1;
      if (stage <= 1) setRound(sa, K.MX[i]!, 0.28, K.MZ[i]!, out, 110 * DEG);
      const ra = reactA[i]!;
      ra.grp.visible = stage === 1;
      if (stage === 1) setRound(ra, K.MX[i]!, 0.02, K.MZ[i]!, out, (130 + 300 * (q[i]! - 1)) * DEG);
    }
    const netOn = stage === 1 && Math.abs(dl) > 0.02;
    netCCW.grp.visible = netOn && dl > 0;
    netCW.grp.visible = netOn && dl < 0;
    if (netOn) setRound(dl > 0 ? netCCW : netCW, 0, 0.2, 0, -PI / 2, (60 + 500 * Math.abs(dl)) * DEG);

    // 2단계의 힘 화살표
    for (let i = 0; i < 4; i++) {
      liftA[i]!.grp.visible = stage === 2;
      if (stage === 2) setArrowLen(liftA[i]!, 0.45 * q[i]!);
    }
    const fOn = stage === 2 && fwdOn();
    fwdA.grp.visible = fOn;
    if (fOn) {
      fwdA.grp.position.set(ps.X, 1.3, 0.35);
      fwdA.grp.rotation.y = ps.p > 0 ? 0 : PI;
      setArrowLen(fwdA, 2 * dtp());
    }
    wtA.grp.visible = stage === 2;
    if (stage === 2) wtA.grp.position.set(ps.X, 1.21, 0);

    for (const l of labs) {
      const on = l.stage === stage && l.show();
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
  const phase = (): string => {
    if (stage === 1) {
      const t = ps.x;
      const r = t >= 8.8 ? t - 8.8 : t - 2.2;
      if (r < 0 || r >= 2.9 || (t >= 5.1 && t < 8.8)) return '떠 있기';
      if (r < 1.1) return '도는 빠르기를 바꾸기';
      if (r < 1.8) return '네 날개를 같게 하고 계속 돌기';
      return '도는 것을 멈추기';
    }
    const x = ps.x;
    if (stage === 0) {
      if (x >= 5) return '제자리에서 돌기';
      if (x < 1.5) return '앞으로 기울기';
      if (x < 1.6) return '기운 채 가기';
      if (x < 3.4) return '반대로 기울어 느려지기';
      if (x < 3.5) return '기운 채 느려지기';
      return '수평으로 돌아오기';
    }
    const back = ps.half === 1;
    if (x < 0) return '떠 있기';
    if (x < 1.5) return back ? '뒤로 기울기' : '앞으로 기울기';
    if (x < 2.0) return back ? '기운 채 뒤로 가기' : '기운 채 가기';
    if (x < 3.8) return back ? '앞으로 기울어 느려지기' : '반대로 기울어 느려지기';
    if (x < 4.3) return '기운 채 느려지기';
    if (x < 5.8) return '수평으로 돌아오기';
    return '떠 있기';
  };
  const pc = (i: number): number => Math.round(100 * w[i]!);
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '하는 일', value: phase() });
    if (stage !== 1) {
      const n = Math.round(Math.abs(ps.p) / DEG);
      out.push({ label: '기운 각', value: n === 0 ? '0°' : `${n}° (${ps.p > 0 ? '앞쪽' : '뒤쪽'}이 내려감)` });
    }
    out.push({ label: '앞 왼쪽 / 앞 오른쪽(떠 있을 때 = 100%)', value: `${pc(0)} / ${pc(1)}%` });
    out.push({ label: '뒤 왼쪽 / 뒤 오른쪽', value: `${pc(2)} / ${pc(3)}%` });
    if (stage === 1) {
      const dl = 0.062 * ps.psidd;
      out.push({ label: '몸을 돌리는 힘', value: Math.abs(dl) <= 0.02 ? '서로 지워짐' : dl > 0 ? '반시계 방향' : '시계 방향' });
    }
    out.push({ label: '뜨는 힘의 합', value: `무게의 ${Math.round((100 * (q[0]! + q[1]! + q[2]! + q[3]!)) / 4)}%` });
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '네 날개는 모두 공기를 아래로 밀어요. 서로 다른 방향으로 도는 두 쌍이 몸통을 돌리려는 반작용을 지워요.'
          : stage === 1
            ? '빨라진 쌍의 반작용이 더 커서 몸은 그 쌍과 반대로 돌아요. 다른 쌍을 느리게 해 힘의 합을 지켜요. 그대로 도는 동안에는 네 빠르기를 같게 하고, 멈출 때는 빠른 쌍과 느린 쌍을 바꿔요.'
            : '뒤쪽의 힘이 더 크면 앞이 내려가요. 기우는 것을 멈추려고 앞 날개를 잠깐 빠르게 한 뒤 네 빠르기를 같게 해요. 기울어 있을 때는 위로 미는 몫이 무게와 같도록 전체 힘을 조금 키워요. 반대로 기울이면 느려지고 멈춰요.'
    });
    out.push({ label: '메모', value: '날개는 실제보다 아주 느리게 돌아요. 빠르기의 차이, 기울기, 제자리 돌기는 잘 보이게 바꿨어요.' });
    out.push({
      label: '메모',
      value: '실제 드론은 센서로 기울기와 움직임을 재고, 조종 컴퓨터가 네 모터의 빠르기를 계속 고쳐요. 여기서는 바람이 없고 높이가 정확히 같다고 보았어요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '어느 대각선이 시계 방향인지는 제품마다 달라요.'
          : stage === 1
            ? '도는 동안의 공기 저항은 뺐어요. 실제로는 계속 돌려면 빠르기의 차이가 조금 필요할 수 있어요. 돌림힘 화살표의 길이는 보기예요.'
            : '힘은 날개 빠르기의 제곱에 비례한다고 보았어요. 빨간 화살표와 무게는 서로 다른 축척이에요. 공기 저항 화살표는 그리지 않았어요.'
    });
    return out;
  };

  const views = [
    { pos: [1.0, 3.2, 4.75] as [number, number, number], target: [0, 1.2, 0] as [number, number, number] },
    { pos: VIEW1_POS, target: VIEW1_TARGET },
    { pos: [0.75, 2.35, 5.2] as [number, number, number], target: [0, 1.5, -0.1] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '나는 모습', hint: '대각선의 날개는 같은 쪽으로, 이웃한 날개는 반대로 돌아요. 앞으로 간 뒤 제자리에서 돌아요.', view: views[0]! },
      { id: 'turn', label: '제자리 돌기', hint: '주황 쌍이 빨라지고 파랑 쌍이 느려지면 몸은 반시계 방향으로 돌아요. 네 막대를 비교하세요.', view: views[1]! },
      { id: 'forward', label: '앞으로 가기', hint: '뒤 날개가 빨라져 앞이 내려간 뒤에는 네 빠르기가 같아져요. 드론은 기운 채 앞으로 가요.', view: views[2]! }
    ],
    setStage,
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
