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
  // 0.3 간격의 선: 자동에서는 처음 자리(x 선 13개, z 선 9개)에 서 있고, 조작해서 멀리 가면 바닥이 흘러 선이 판 안에서 이어서 지나간다.
  // 판 밖으로 나가는 선은 크기 0 으로 감춘다(선의 가운데가 판 끝 0.005 안쪽을 넘으면 숨김)
  const NLX = 15;
  const NLZ = 11;
  const lnX = new THREE.InstancedMesh(new THREE.BoxGeometry(0.01, 0.002, 3.0), matLines, NLX);
  const lnZ = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 0.002, 0.01), matLines, NLZ);
  lnX.name = 'groundLinesX';
  lnZ.name = 'groundLinesZ';
  for (const lm of [lnX, lnZ]) {
    lm.frustumCulled = false;
    lm.castShadow = false;
    lm.receiveShadow = true;
    lm.userData.noAO = true;
    setMM(lm, { kind: 'flow' });
    g.add(lm);
  }
  const lineM = new THREE.Matrix4();
  let lastGX = NaN;
  let lastGZ = NaN;
  /** 바닥이 흐른 거리(gx, gz)만큼 선을 옮긴다. 간격 0.3 으로 되풀이 */
  const placeLines = (gx: number, gz: number): void => {
    if (gx === lastGX && gz === lastGZ) return;
    lastGX = gx;
    lastGZ = gz;
    const sx = K.mod(gx, 0.3);
    const sz = K.mod(gz, 0.3);
    for (let j = 0; j < NLX; j++) {
      const x = 0.3 * (j - 7) - sx;
      if (Math.abs(x) < 2.095) lineM.makeTranslation(x, 0.191, 0);
      else lineM.makeScale(0, 0, 0);
      lnX.setMatrixAt(j, lineM);
    }
    for (let j = 0; j < NLZ; j++) {
      const z = -1.5 + 0.3 * j - sz;
      if (Math.abs(z) < 1.495) lineM.makeTranslation(0, 0.191, z);
      else lineM.makeScale(0, 0, 0);
      lnZ.setMatrixAt(j, lineM);
    }
    lnX.instanceMatrix.needsUpdate = true;
    lnZ.instanceMatrix.needsUpdate = true;
  };
  placeLines(0, 0);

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
  // 드론의 높이와 앞뒤(세계 z) 자리. 자동은 (1.35, 0) 이고 조작하면 달라진다
  const pos = { Y: K.TILT_Y, Z: 0 };
  // 조작: 조종기의 두 막대. 값은 모두 −100~100(%). 자동으로 돌아올 때 튀지 않게 남긴 차이(back)는 BACK_T 초에 걸쳐 0 으로 간다
  let manual = false;
  const sim = K.newSim();
  const ctl = { alt: 0, pitch: 0, yaw: 0 };
  const BACK_T = 1.2;
  const back = { w: 0, X: 0, Z: 0, Y: 0, p: 0, psi: 0, gx: 0, gz: 0, rot: [0, 0, 0, 0] };
  const ease = (): number => back.w * back.w * (3 - 2 * back.w);
  const ctlU = (id: 'alt' | 'pitch' | 'yaw'): number => ctl[id] / 100;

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
    hp[1] = hp[1]! + pos.Y - K.TILT_Y;
    hp[2] = hp[2]! + pos.Z;
    return hp;
  };
  /** 드론 아래쪽 이름표의 높이: 드론이 내려가면 따라 내려가되 바닥 판(0.19) 위 0.3 밑으로는 가지 않는다 */
  const low = (y0: number): number => Math.max(0.3, y0 + pos.Y - K.TILT_Y);
  /** 조작 중(또는 자동으로 돌아오는 중)인가: 이름표·화살표를 드론의 높이와 자리에 맞춘다 */
  const free = (): boolean => manual || back.w > 0;
  /** 힘 화살표 중 가장 긴 것의 끝 위(공기가 날개를 미는 힘 이름표 자리) */
  const liftLabY = (): number => (free() ? pos.Y + (2.07 - K.TILT_Y) + 0.45 * Math.max(0, Math.max(q[0]!, q[1]!, q[2]!, q[3]!) - 1) : 2.07);
  /** 무게 화살표의 길이: 바닥에 닿으면 짧게(아래 끝이 바닥 판 밑으로 나가지 않게) */
  const wtLen = (): number => Math.min(0.6, Math.max(0.15, pos.Y - 0.14 - 0.22));
  /** 빠르기 판의 밑: 자동일 때는 설계표의 값(드론이 떠 있는 높이 위 0.45 / 0.75). 조작해서 드론이 오르내리면 판도 같은 높이만큼 따라 오르내려
   * (이름표와 막대·화살표가 겹치지 않게) 2단계에서는 힘 화살표가 길어진 만큼 더 올린다 */
  const YB = (): number => {
    if (!free()) return stage === 1 ? YB1 : YB2;
    if (stage === 1) return pos.Y + (YB1 - K.TILT_Y);
    return pos.Y + (YB2 - K.TILT_Y) + 0.45 * Math.max(0, Math.max(q[0]!, q[1]!, q[2]!, q[3]!) - 1);
  };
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
  // 드론이 올라가 날개 이름표(날개 위 0.5)와 겹치지 않게, 높이에 따라 올린다(자동의 높이 1.35 에서는 설계표의 2.7)
  addLab(0, '몸통', 0.8, 'tipBody', (l) => l.position.set(ps.X, Math.max(2.7, pos.Y + 1.2), -0.2 + pos.Z));
  addLab(0, '앞쪽 표시', 0.8, 'tipMark', (l) => l.position.set(ps.X + 0.95 * Math.cos(ps.psi), low(0.8), 0.75 + pos.Z));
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
  addLab(1, '합친 돌림힘', 0.62, null, (l) => l.position.set(ps.X, pos.Y + 0.45, pos.Z), () => Math.abs(0.062 * ps.psidd) > 0.02); // 설계표는 y 1.64. 날개 이름표와 겹쳐 0.16 올렸다
  // 2단계
  addLab(2, '공기가 날개를 미는 힘', 0.8, null, (l) => l.position.set(ps.X, liftLabY(), 0.5 + pos.Z));
  // 앞으로(뒤로) 미는 몫: 몸통이 도는 방향(앞쪽 방향 (cos ψ, −sin ψ))을 따라 화살표 끝 옆에 둔다
  addLab(
    2,
    '앞으로 미는 몫',
    0.8,
    null,
    (l) => {
      const d = 2 * dtp() + 0.42;
      l.position.set(ps.X + d * Math.cos(ps.psi), low(0.93), 0.7 + pos.Z - d * Math.sin(ps.psi));
    },
    () => ps.p > 0 && fwdOn()
  );
  addLab(
    2,
    '뒤로 미는 몫',
    0.8,
    null,
    (l) => {
      const d = 2 * dtp() + 0.42;
      l.position.set(ps.X - d * Math.cos(ps.psi), low(0.93), 0.7 + pos.Z + d * Math.sin(ps.psi));
    },
    () => ps.p < 0 && fwdOn()
  );
  addLab(2, '무게', 0.85, null, (l) => {
    const len = wtLen();
    // 화살표 아래 끝에서 0.26 아래. 바닥에 닿아 화살표가 짧아지면 바닥 판 위 0.28 에 두고 옆(오른쪽 0.4)으로 비킨다
    l.position.set(ps.X + (len < 0.59 ? 0.4 : 0), Math.max(0.28, pos.Y - 0.14 - len - 0.26), 0.1 + pos.Z);
  });
  addLab(2, '모터', 0.8, 'tipMotor', (l) => l.position.set(ps.X - 0.85, low(0.5), 0.8 + pos.Z));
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
    let gx = 0;
    let gz = 0;
    if (manual) {
      // 조작 중: 막대 값과 몸의 상태(시각에 따라 쌓인 값)로 네 빠르기와 가속을 셈한다
      K.simEval(sim, ctlU('alt'), ctlU('pitch'), ctlU('yaw'));
      ps.X = sim.X;
      ps.p = sim.p;
      ps.pdd = sim.pdd;
      ps.psi = sim.psi;
      ps.psidd = sim.psdd;
      ps.half = 0;
      ps.x = 0;
      pos.Y = sim.Y;
      pos.Z = sim.Z;
      gx = sim.gx;
      gz = sim.gz;
      for (let i = 0; i < 4; i++) {
        q[i] = sim.q[i]!;
        w[i] = sim.w[i]!;
        rotors[i]!.rotation.y = sim.ang[i]!;
      }
    } else {
      K.pose(stage, c, ps);
      K.speeds(ps, q, w);
      pos.Y = K.TILT_Y;
      pos.Z = 0;
      for (let i = 0; i < 4; i++) rotors[i]!.rotation.y = K.rotorAngle(stage, i, c);
      if (back.w > 0) {
        // 조작에서 자동으로 돌아오는 동안: 남은 차이를 부드럽게 0 으로(날개는 한 방향으로만 돌고, 두 장짜리라 π 마다 같은 모양)
        const e = ease();
        ps.X += back.X * e;
        ps.p += back.p * e;
        ps.psi += back.psi * e;
        pos.Y += back.Y * e;
        pos.Z += back.Z * e;
        gx = back.gx * e;
        gz = back.gz * e;
        for (let i = 0; i < 4; i++) rotors[i]!.rotation.y += K.SG[i]! * back.rot[i]! * e;
      }
    }
    placeLines(gx, gz);

    drone.position.set(ps.X, pos.Y, pos.Z);
    drone.rotation.y = ps.psi;
    tiltG.rotation.z = -ps.p;

    const s12 = stage >= 1;
    boardG.visible = s12;
    legL.visible = s12;
    legR.visible = s12;
    dots.visible = s12;
    if (s12) {
      const yb = YB();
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
      // 몸통의 앞쪽 방향(cos ψ, −sin ψ)으로. 위에서 0.35 옆(몸통 로컬 +z)으로 비켜 그린다
      fwdA.grp.position.set(ps.X + 0.35 * Math.sin(ps.psi), pos.Y - 0.05, pos.Z + 0.35 * Math.cos(ps.psi));
      fwdA.grp.rotation.y = ps.psi + (ps.p > 0 ? 0 : PI);
      setArrowLen(fwdA, 2 * dtp());
    }
    wtA.grp.visible = stage === 2;
    if (stage === 2) {
      wtA.grp.position.set(ps.X, pos.Y - 0.14, pos.Z);
      setArrowLen(wtA, wtLen());
    }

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
  /** 조작 중 지금 하는 일: 땅에 있기 / 오르기·내리기 / 앞뒤로 가기 / 돌기를 모아서 */
  const manualPhase = (): string => {
    const onGround = sim.Y <= K.floorY(sim.p) + 1e-3 && sim.vy <= 1e-6;
    if (onGround) return '땅에 내려앉아 있기';
    const parts: string[] = [];
    if (sim.vy > 0.08) parts.push('오르기');
    else if (sim.vy < -0.08) parts.push('내리기');
    const tp = Math.abs(sim.p) / DEG;
    if (tp > 2) parts.push(sim.p > 0 ? '앞으로 기울어 가기' : '뒤로 기울어 가기');
    if (Math.abs(sim.r) > 0.15) parts.push(sim.r > 0 ? '반시계 방향으로 돌기' : '시계 방향으로 돌기');
    return parts.length > 0 ? parts.join(', ') : '떠 있기';
  };
  const phase = (): string => {
    if (manual) return manualPhase();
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
    if (stage !== 1 || manual) {
      const n = Math.round(Math.abs(ps.p) / DEG);
      out.push({ label: '기운 각', value: n === 0 ? '0°' : `${n}° (${ps.p > 0 ? '앞쪽' : '뒤쪽'}이 내려감)` });
    }
    if (manual) {
      const lo = K.floorY(0);
      out.push({ label: '높이', value: `${Math.round((100 * (pos.Y - lo)) / (K.YMAX - lo))}% (0% 바닥, 100% 맨 위)` });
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
    if (manual) {
      out.push({
        label: '조종 중',
        value:
          '높이 막대는 네 날개를 함께 빠르게(느리게) 해요. 앞뒤 막대는 뒤(앞) 날개를 잠깐 빠르게 해 원하는 각까지 기울이고, 그 각에서는 네 빠르기가 거의 같아져요. 돌기 막대는 대각선 한 쌍을 빠르게, 다른 쌍을 느리게 해 몸을 돌려요.'
      });
      out.push({
        label: '한계',
        value:
          '높이는 바닥과 맨 위 사이만 가고, 바닥 가까이에서는 수평으로 돌아와 내려앉아요. 땅에서는 먼저 높이를 올려야 기울이거나 돌 수 있어요. 앞으로 계속 가면 드론은 화면 가운데 근처에 머물고 바닥이 흘러가요. 빠르기 판은 드론의 높이를 따라 움직여요. 날개 빠르기는 모터가 낼 수 있는 범위로 제한했어요.'
      });
    }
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
    controls: [
      { id: 'alt', label: '높이 막대 아래 − 위 +', min: -100, max: 100, step: 25, value: 0, unit: '%' },
      { id: 'pitch', label: '앞뒤 막대 뒤 − 앞 +', min: -100, max: 100, step: 25, value: 0, unit: '%' },
      { id: 'yaw', label: '돌기 막대 좌 − 우 +', min: -100, max: 100, step: 25, value: 0, unit: '%' }
    ],
    // controlStage 를 두지 않는다: 조종기는 세 단계 모두에서 쓴다(드론이 보이는 모든 단계)
    presets: [
      { label: '떠 있기', values: { alt: 0, pitch: 0, yaw: 0 } },
      { label: '오르기', values: { alt: 100, pitch: 0, yaw: 0 } },
      { label: '내리기', values: { alt: -100, pitch: 0, yaw: 0 } },
      { label: '앞으로', values: { alt: 0, pitch: 100, yaw: 0 } },
      { label: '제자리 돌기', values: { alt: 0, pitch: 0, yaw: -100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'alt' && id !== 'pitch' && id !== 'yaw') return;
      if (!Number.isFinite(v)) return;
      if (!manual) {
        // 자동 움직임의 지금 상태에서 이어서 시작한다(자리·각·돌기·날개의 각이 튀지 않게). 막대는 모두 0 에서 시작
        K.simStart(sim, stage, K.mod(tm, K.PERIOD));
        back.w = 0;
        ctl.alt = 0;
        ctl.pitch = 0;
        ctl.yaw = 0;
        manual = true;
      }
      ctl[id] = Math.min(100, Math.max(-100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      // 자동 움직임의 지금 자세와 조작 중인 자세의 차이를 남겨 1.2초에 걸쳐 0 으로 보낸다
      const c = K.mod(tm, K.PERIOD);
      const a = K.newPose();
      K.pose(stage, c, a);
      back.X = sim.X - a.X;
      back.Z = sim.Z;
      back.Y = sim.Y - K.TILT_Y;
      back.p = sim.p - a.p;
      back.psi = K.wrapPi(sim.psi - a.psi);
      back.gx = K.wrapPi((sim.gx * 2 * PI) / 0.3) * (0.3 / (2 * PI));
      back.gz = K.wrapPi((sim.gz * 2 * PI) / 0.3) * (0.3 / (2 * PI));
      for (let i = 0; i < 4; i++) back.rot[i] = K.mod(K.SG[i]! * (sim.ang[i]! - K.rotorAngle(stage, i, c)), PI);
      back.w = 1;
      manual = false;
      ctl.alt = 0;
      ctl.pitch = 0;
      ctl.yaw = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      const ds = Math.min(0.25, dt * speed);
      if (manual) {
        if (ds > 0) {
          const n = Math.max(1, Math.ceil(ds / 0.01));
          const h = ds / n;
          for (let i = 0; i < n; i++) K.simStep(sim, ctlU('alt'), ctlU('pitch'), ctlU('yaw'), h);
        }
      } else if (back.w > 0 && ds > 0) {
        back.w = Math.max(0, back.w - ds / BACK_T);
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
