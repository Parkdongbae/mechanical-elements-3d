// 075 풍력 발전기 — 날개는 바람과 날개의 움직임을 합친 공기에서 힘을 받아 돌고, 센 바람에서는 날개 각을 바꿔 힘을 줄이며,
// 머리 통은 바람을 마주 보게 돈다. 설계표 docs/modern100-sheets/075.md · 식은 kit/k075.ts. 모든 움직임은 시각만의 닫힌 식(T = 15 초).
// 좌표: 머리 통 로컬에서 바람은 −x → +x, 날개는 앞쪽, 위 y. 날개가 +y 를 가리킬 때 단면은 +z 로 간다(rotation.x = +θ).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, spurGear, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { circlePath, circlePts, creased, lathe, loft, merge, mesh, rodProfile, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k075';
import { DEG, boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x2f9a63;
const CUT = 0xf2c79b;
const RED = 0xe03a2e;
const YELLOW = 0xe6b33d;

// ───────────── 모양 도우미 ─────────────
interface StageSet {
  add(...o: THREE.Object3D[]): void;
  visible: boolean;
}
const tipGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
const tipMat = new THREE.MeshBasicMaterial({ visible: false });
/** 지시선이 닿는 보이지 않는 작은 삼각형 */
function tip(parent: { add(...o: THREE.Object3D[]): unknown }, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = named(new THREE.Mesh(tipGeo, tipMat), name);
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

const cenOf = (r: THREE.Vector3[]): THREE.Vector3 => {
  const c = new THREE.Vector3();
  for (const p of r) c.add(p);
  return c.multiplyScalar(1 / r.length);
};
const newell = (r: THREE.Vector3[]): THREE.Vector3 => {
  const n = new THREE.Vector3();
  const M = r.length;
  for (let m = 0; m < M; m++) {
    const a = r[m]!;
    const b = r[(m + 1) % M]!;
    n.x += (a.y - b.y) * (a.z + b.z);
    n.y += (a.z - b.z) * (a.x + b.x);
    n.z += (a.x - b.x) * (a.y + b.y);
  }
  return n;
};

/** 고리 여럿을 이어 막대(날개)로. 바깥이 앞면이 되게 방향을 맞춘다. 끝 뚜껑은 고르는 대로 */
function loftRings(rings: THREE.Vector3[][], capA: boolean, capB: boolean): THREE.BufferGeometry {
  const KK = rings.length;
  const M = rings[0]!.length;
  const cA = cenOf(rings[0]!);
  const cB = cenOf(rings[KK - 1]!);
  const flip = newell(rings[0]!).dot(cB.clone().sub(cA)) < 0;
  const pos: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    const p = flip ? [a, c, b] : [a, b, c];
    for (const q of p) pos.push(q.x, q.y, q.z);
  };
  for (let k = 0; k < KK - 1; k++) {
    const r0 = rings[k]!;
    const r1 = rings[k + 1]!;
    for (let m = 0; m < M; m++) {
      const m1 = (m + 1) % M;
      tri(r0[m]!, r0[m1]!, r1[m1]!);
      tri(r0[m]!, r1[m1]!, r1[m]!);
    }
  }
  if (capA) for (let m = 0; m < M; m++) tri(cA, rings[0]![(m + 1) % M]!, rings[0]![m]!);
  if (capB) for (let m = 0; m < M; m++) tri(cB, rings[KK - 1]![m]!, rings[KK - 1]![(m + 1) % M]!);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return creased(g, 45);
}

/** 고리 하나를 부채꼴로 덮는 판(법선이 out 쪽) */
function capFan(ring: THREE.Vector3[], out: THREE.Vector3): THREE.BufferGeometry {
  const c = cenOf(ring);
  const up = newell(ring).dot(out) > 0;
  const M = ring.length;
  const pos: number[] = [];
  for (let m = 0; m < M; m++) {
    const a = ring[m]!;
    const b = ring[(m + 1) % M]!;
    const p = up ? [c, a, b] : [c, b, a];
    for (const q of p) pos.push(q.x, q.y, q.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return creased(g, 45);
}

/** 날개 단면의 고리(점 80개). 폭 w, 두께 τ, 비틀림 tw(도), 높이 y. 피치 축(앞에서 30%)이 y 축 위 */
function secRing(w: number, tau: number, twDeg: number, y: number): THREE.Vector3[] {
  const c = Math.cos(twDeg * DEG);
  const s = Math.sin(twDeg * DEG);
  return K.airfoilPts(tau).map(([u, v]) => {
    const a = w * (0.3 - u);
    const b = w * v;
    return v3(-s * a + c * b, y, c * a + s * b);
  });
}
/** 같은 점 수의 둥근 고리(반지름 r, 피치 축 중심) — 둥근 뿌리에서 단면으로 부드럽게 잇는 데 쓴다 */
function circRing(r: number, tau: number, twDeg: number, y: number): THREE.Vector3[] {
  const c = Math.cos(twDeg * DEG);
  const s = Math.sin(twDeg * DEG);
  return K.airfoilPts(tau).map(([u, v]) => {
    const ang = Math.atan2(v, 0.3 - u);
    const a = r * Math.cos(ang);
    const b = r * Math.sin(ang);
    return v3(-s * a + c * b, y, c * a + s * b);
  });
}
const lerpRing = (A: THREE.Vector3[], B: THREE.Vector3[], t: number): THREE.Vector3[] => A.map((p, i) => p.clone().lerp(B[i]!, t));

/** 0단계의 날개: 흰 몸과 바깥 8% 빨강 */
function bladeGeos(): { white: THREE.BufferGeometry; red: THREE.BufferGeometry } {
  const sec = (x: number): THREE.Vector3[] => secRing(1.25 * K.chordRatio(x) * K.R, K.thickAt(x), K.twistDeg(x), x * K.R);
  const t0 = K.thickAt(0.18);
  const w0 = K.twistDeg(0.18);
  const rW: THREE.Vector3[][] = [circRing(0.038, t0, w0, 0.08 * K.R), circRing(0.038, t0, w0, 0.13 * K.R)];
  for (let i = 0; i <= 15; i++) rW.push(sec(0.18 + (0.74 * i) / 15));
  const rR = [sec(0.92), sec(0.955), sec(0.99)];
  return { white: loftRings(rW, false, false), red: loftRings(rR, false, true) };
}

/** 2단계의 날개(원통 뿌리 위의 단면): 고리들과 앞 가장자리 점들 */
function pitchBladeRings(): THREE.Vector3[][] {
  const tau = K.thickAt(0.25);
  const tw = K.twistDeg(0.25);
  const out: THREE.Vector3[][] = [];
  for (let j = 0; j <= 6; j++) {
    const s = j / 6;
    const y = 0.82 + 0.38 * s;
    out.push(lerpRing(circRing(0.2, tau, tw, y), secRing(0.4, tau, tw, y), s * s * (3 - 2 * s)));
  }
  out.push(secRing(0.4, tau, tw, 1.35));
  return out;
}

/** 평면 모양(축 방향 두께 depth)을 세계 축에 놓는다: 모양 x 가 ax, 모양 y 가 ay, 두께 방향은 ax × ay, 시작점 o */
function extrBasis(shape: THREE.Shape, depth: number, ax: THREE.Vector3, ay: THREE.Vector3, o: THREE.Vector3): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 48 });
  const az = new THREE.Vector3().crossVectors(ax, ay);
  g.applyMatrix4(new THREE.Matrix4().makeBasis(ax, ay, az).setPosition(o));
  return creased(g, 40);
}
const AX = v3(1, 0, 0);
const AY = v3(0, 1, 0);
const AZ = v3(0, 0, 1);
const AZN = v3(0, 0, -1);
/** 가로 판: 모양 (x, −z), 높이 y0~y1 */
const plateXZ = (shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry => extrBasis(shape, y1 - y0, AX, AZN, v3(0, y0, 0));
/** 세로 판(두께가 x): 모양 (y, z), x0~x1 */
const plateYZ = (shape: THREE.Shape, x0: number, x1: number): THREE.BufferGeometry => extrBasis(shape, x1 - x0, AY, AZ, v3(x0, 0, 0));
/** 세로 판(두께가 x): 모양 (z, y), x1 에서 −x 쪽으로 */
const plateZY = (shape: THREE.Shape, x0: number, x1: number): THREE.BufferGeometry => extrBasis(shape, x1 - x0, AZ, AY, v3(x1, 0, 0));

function rectShape(a0: number, a1: number, b0: number, b1: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(a0, b0);
  s.lineTo(a1, b0);
  s.lineTo(a1, b1);
  s.lineTo(a0, b1);
  s.closePath();
  return s;
}

/** 빈 고리 톱니: 인벌류트 외곽에 큰 구멍. 로컬 z 가 축, 중심 원점 */
function ringGear(teeth: number, module: number, width: number, hole: number, color: number): THREE.Group {
  const rp = (teeth * module) / 2;
  const ra = rp + module;
  const rf = rp - 1.25 * module;
  const outline = involuteOutline(teeth, ra, rf, Math.PI / teeth);
  const c = Math.min(module * 0.35, width * 0.16);
  const w = width;
  const geo = loft(outline, [circlePts(hole, 72)], [
    { z: -w / 2, s: (ra - c) / ra, hs: (hole + c) / hole },
    { z: -w / 2 + c, s: 1, hs: 1 },
    { z: w / 2 - c, s: 1, hs: 1 },
    { z: w / 2, s: (ra - c) / ra, hs: (hole + c) / hole }
  ]);
  const g = new THREE.Group();
  g.add(mesh(geo, plastic(color, { grain: false })));
  const mark = mesh(new THREE.BoxGeometry(0.03, 0.016, 0.01).translate((hole + rf) / 2, 0, w / 2 + 0.004), paint(0xf4f6f8, { metalness: 0 }));
  mark.castShadow = false;
  g.add(mark);
  setMM(g, { kind: 'gear', fn: 'spurGear', teeth, module, internal: false, rp, ra, rf, width, axis: 'z' });
  return g;
}
/** 공용 spurGear 의 몸 색을 바꾼다(첫 자식이 몸) */
function colorGear(g: THREE.Group, color: number): THREE.Group {
  (g.children[0] as THREE.Mesh).material = plastic(color, { grain: false });
  return g;
}

interface FArrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  hw: number;
  hl: number;
}
/** 납작한 화살표(+x 방향, 길이 len). 모양은 xy 평면에 놓이고 두께는 z */
function makeFlatArrow(color: number, name: string, sw: number, hw: number, hl: number, overlay: boolean, thick = 0.02): FArrow {
  const grp = named(new THREE.Group(), name);
  const mat = glow(color, 0.9);
  if (overlay) {
    mat.depthTest = false;
    mat.depthWrite = false;
  }
  const sg = new THREE.BoxGeometry(1, sw, thick);
  sg.translate(0.5, 0, 0);
  const hs = new THREE.Shape();
  hs.moveTo(0, -0.5);
  hs.lineTo(1, 0);
  hs.lineTo(0, 0.5);
  hs.closePath();
  const hg = new THREE.ExtrudeGeometry(hs, { depth: thick, bevelEnabled: false });
  hg.translate(0, 0, -thick / 2);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = overlay ? 20 : 2;
  }
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head, hw, hl };
}
/** 시작점 (x, y, z), 방향 (dx, dy)(단위), 길이 len */
function setFlatArrow(a: FArrow, x: number, y: number, z: number, dx: number, dy: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.z = Math.atan2(dy, dx);
  const hl = Math.min(a.hl, len * 0.6);
  a.shaft.scale.x = Math.max(0.001, len - hl);
  a.head.position.x = len - hl;
  a.head.scale.set(hl, a.hw, 1);
}

interface Dash {
  im: THREE.InstancedMesh;
}
const DASH_N = 7;
/** 점선(보드 평면에 놓인 짧은 막대들) */
function makeDash(color: number, name: string): Dash {
  const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, toneMapped: false });
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.014, 0.014), mat, DASH_N);
  im.name = name;
  im.frustumCulled = false;
  im.castShadow = false;
  im.receiveShadow = false;
  im.renderOrder = 21;
  im.layers.set(1);
  im.userData.noAO = true;
  setMM(im, { kind: 'flow' });
  return { im };
}
const dTmpM = new THREE.Matrix4();
const dTmpQ = new THREE.Quaternion();
const dTmpP = new THREE.Vector3();
const dTmpS = new THREE.Vector3(1, 1, 1);
const dAx = new THREE.Vector3(0, 0, 1);
function setDash(d: Dash, x: number, y: number, z: number, dx: number, dy: number, len: number): void {
  dTmpQ.setFromAxisAngle(dAx, Math.atan2(dy, dx));
  const per = 0.0685;
  for (let i = 0; i < DASH_N; i++) {
    const s = 0.02 + i * per;
    dTmpS.setScalar(s + 0.02 <= len ? 1 : 0.0001);
    dTmpP.set(x + dx * s, y + dy * s, z);
    dTmpM.compose(dTmpP, dTmpQ, dTmpS);
    d.im.setMatrixAt(i, dTmpM);
  }
  d.im.instanceMatrix.needsUpdate = true;
}

/** 꺾은선 띠(z 고정, 앞은 +z). dash 가 있으면 [길이, 틈] 으로 끊는다 */
function ribbonGeo(pts: [number, number][], w: number, z: number, dash?: [number, number]): THREE.BufferGeometry {
  const pos: number[] = [];
  let acc = 0;
  const quad = (x0: number, y0: number, x1: number, y1: number): void => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const L = Math.hypot(dx, dy) || 1;
    const nx = (-dy / L) * (w / 2);
    const ny = (dx / L) * (w / 2);
    pos.push(x0 - nx, y0 - ny, z, x1 - nx, y1 - ny, z, x1 + nx, y1 + ny, z, x0 - nx, y0 - ny, z, x1 + nx, y1 + ny, z, x0 + nx, y0 + ny, z);
  };
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    if (!dash) {
      quad(a[0], a[1], b[0], b[1]);
      continue;
    }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(L / 0.004));
    for (let k = 0; k < n; k++) {
      const d0 = (L * k) / n;
      if ((acc + d0) % (dash[0] + dash[1]) < dash[0]) {
        const d1 = (L * (k + 1)) / n;
        quad(a[0] + ((b[0] - a[0]) * d0) / L, a[1] + ((b[1] - a[1]) * d0) / L, a[0] + ((b[0] - a[0]) * d1) / L, a[1] + ((b[1] - a[1]) * d1) / L);
      }
    }
    acc += L;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nrm = new Float32Array(pos.length);
  for (let i = 2; i < nrm.length; i += 3) nrm[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return g;
}

interface VaneParts {
  root: THREE.Group;
  plate: THREE.Group;
  top: THREE.Mesh;
}
/** 바람개비: 뿌리(0,0,0)에서 기둥이 .12 까지, 회전판은 y .14~.16. 앞 표시(−x)는 빨강 */
function makeVane(matPost: THREE.Material, matTail: THREE.Material, matFront: THREE.Material): VaneParts {
  const root = new THREE.Group();
  root.add(named(mesh(cylGeo('y', 0.012, 0, 0.12, 0, 0, 16), matPost), 'vanePost'));
  root.add(mesh(cylGeo('y', 0.016, 0.12, 0.14, 0, 0, 16), matPost));
  const plate = new THREE.Group();
  plate.position.y = 0.14;
  const tail = new THREE.Shape();
  [
    [-0.02, 0.018],
    [0.04, 0.045],
    [0.14, 0.045],
    [0.14, -0.045],
    [0.04, -0.045],
    [-0.02, -0.018]
  ].forEach(([x, z], i) => (i === 0 ? tail.moveTo(x!, -z!) : tail.lineTo(x!, -z!)));
  tail.closePath();
  const front = new THREE.Shape();
  [
    [-0.12, 0],
    [-0.02, 0.018],
    [-0.02, -0.018]
  ].forEach(([x, z], i) => (i === 0 ? front.moveTo(x!, -z!) : front.lineTo(x!, -z!)));
  front.closePath();
  const top = named(mesh(plateXZ(tail, 0, 0.02), matTail), 'vaneTail');
  plate.add(top);
  plate.add(named(mesh(plateXZ(front, 0, 0.02), matFront), 'vaneFront'));
  root.add(plate);
  return { root, plate, top };
}
interface AnemoParts {
  root: THREE.Group;
  spin: THREE.Group;
}
/** 풍속계: 기둥 .14, 팔 셋과 반구 컵 셋(바깥 반지름 .092). 컵의 열린 면은 도는 쪽의 뒤 */
function makeAnemo(matPost: THREE.Material, matArm: THREE.Material, matCup: THREE.Material): AnemoParts {
  const root = new THREE.Group();
  root.add(mesh(cylGeo('y', 0.012, 0, 0.14, 0, 0, 16), matPost));
  const spin = new THREE.Group();
  spin.position.y = 0.14;
  spin.add(mesh(cylGeo('y', 0.02, 0, 0.025, 0, 0, 16), matArm));
  const arms: THREE.BufferGeometry[] = [];
  const cups: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3;
    const arm = cylGeo('x', 0.007, 0.015, 0.062, 0, 0, 10);
    arm.translate(0, 0.0125, 0);
    arm.rotateY(a);
    arms.push(arm);
    const cup = new THREE.SphereGeometry(0.03, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    cup.rotateX(-Math.PI / 2);
    cup.translate(0.062, 0.0125, 0);
    cup.rotateY(a);
    cups.push(cup);
  }
  spin.add(named(mesh(merge(arms), matArm), 'anemoArms'));
  const cm = mesh(merge(cups), matCup);
  (cm.material as THREE.Material).side = THREE.DoubleSide;
  spin.add(named(cm, 'anemoCups'));
  root.add(spin);
  return { root, spin };
}

export default function buildD075(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.2));
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);

  // ───────────── 재질 ─────────────
  const matWhite = paint(0xf4f6f8, { roughness: 0.4, metalness: 0 });
  const matRed = paint(RED, { roughness: 0.4, metalness: 0 });
  const matTower = paint(0xe0e7eb, { roughness: 0.4, metalness: 0 });
  const matNacelle = paint(0xe8eef2, { roughness: 0.4, metalness: 0 });
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  matCut.side = THREE.DoubleSide;
  const matSteel = plastic(0x93a5b0, { grain: false, roughness: 0.4 });
  const matNavy = plastic(0x38516a, { grain: false });
  const matYellow = plastic(YELLOW, { grain: false, roughness: 0.4 });
  const matGreen = plastic(GREEN, { grain: false });
  const matBoard = plastic(0xf1f5f7, { grain: false, roughness: 0.6 });
  const matDark = plastic(0x607e90, { grain: false });

  // 단계마다 부품을 세계(g)의 바로 아래에 두고, 단계가 바뀌면 그 부품들의 visible 을 한꺼번에 바꾼다
  const stageRoots: StageSet[] = [];
  for (let i = 0; i < 4; i++) {
    const items: THREE.Object3D[] = [];
    let vis = true;
    stageRoots.push({
      add(...o: THREE.Object3D[]): void {
        for (const x of o) {
          g.add(x);
          items.push(x);
          x.visible = vis;
        }
      },
      get visible(): boolean {
        return vis;
      },
      set visible(v: boolean) {
        vis = v;
        for (const x of items) x.visible = v;
      }
    });
  }
  const S0 = stageRoots[0]!;
  const S1 = stageRoots[1]!;
  const S2 = stageRoots[2]!;
  const S3 = stageRoots[3]!;

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let ctlU = 8;
  const A = { c: 0, U: 8, p: 0, nr: 0, power: 0, chi: 0, psi: 0, theta: 0, iu: 0, f: 0, uAuto: 8, nrAuto: 0 };
  const s1 = K.newS1();
  // 바람 세기 조작은 모든 단계에서 쓴다. 조작 값(또는 자동 시각)이 바뀌는 순간 「이전에 보이던 값 − 새 값」을 차이로 두고 0.45초에 걸쳐 0 으로 줄여 부드럽게 잇는다.
  // 날개 회전각과 바람 점의 흐름은 자동 표의 값에 「조작 때문에 더 돈 몫」을 이어서 더한다(빠르기를 바꿔도 각이 건너뛰지 않게).
  const AK = ['U', 'p', 'nr', 'power'] as const;
  const SK = ['U', 'p', 'beta', 'phi', 'alpha', 'Wx', 'Wz', 'cl', 'cn', 'ct', 'fTurn', 'fBack', 'lift', 'spin', 'power', 'lam'] as const;
  const BLEND_S = 0.45;
  const offA = new Float64Array(AK.length);
  const offS = new Float64Array(SK.length);
  const shownA = new Float64Array(AK.length);
  const shownS = new Float64Array(SK.length);
  let bAge = 99;
  let bWall = Number.NaN;
  let bRaf = 0;
  let disposed = false;
  let dTheta = 0;
  let dIu = 0;
  const gear = { g1: 0, g2: 0, g3: 0, g4: 0 };
  const updaters: (() => void)[][] = [[], [], [], []];

  // ───────────── 이름표 ─────────────
  interface TagW {
    w: THREE.Group;
    stage: number;
    text: string;
  }
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const tags: TagW[] = [];
  const addTag = (st: number, text: string, pos: [number, number, number], scale: number, target: string | null): THREE.Group => {
    const w = named(new THREE.Group(), `tagWrap_${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? noLeader : target));
    w.position.set(...pos);
    w.scale.set(scale, scale, 1);
    stageRoots[st]!.add(w);
    tags.push({ w, stage: st, text });
    return w;
  };

  // ═════════════ 0단계: 바람과 전기 ═════════════
  const blade = bladeGeos();
  // 기둥
  S0.add(named(mesh(lathe([[0, 0.18], [0.13, 0.18], [0.09, 2.02], [0.12, 2.02], [0.12, 2.04], [0, 2.04]], 64), matTower), 'towerLook'));
  const headG = named(new THREE.Group(), 'headG');
  headG.position.set(0, 2.15, 0);
  S0.add(headG);
  headG.add(named(mesh(rboxGeo(-0.28, 0.55, -0.11, 0.13, -0.12, 0.12, 0.05, 0.01), matNacelle), 'nacelleLook'));
  const rotorG0 = named(new THREE.Group(), 'rotorLook');
  rotorG0.position.set(-0.42, 0, 0);
  headG.add(rotorG0);
  {
    const dome = new THREE.SphereGeometry(0.095, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    dome.rotateZ(Math.PI / 2);
    dome.translate(-0.09, 0, 0);
    rotorG0.add(named(mesh(merge([cylGeo('x', 0.095, -0.09, 0.09, 0, 0, 40), dome]), matWhite), 'hubLook'));
    rotorG0.add(named(mesh(cylGeo('x', 0.035, 0.09, 0.14, 0, 0, 24), matSteel), 'rotorShaftLook'));
  }
  const pitch0: THREE.Group[] = [];
  for (let k = 0; k < 3; k++) {
    const kg = new THREE.Group();
    kg.rotation.x = k * 120 * DEG;
    const pg = named(new THREE.Group(), `bladePitch${k}`);
    pg.add(named(mesh(blade.white, matWhite), `bladeLook${k}`));
    pg.add(named(mesh(blade.red, matRed), `bladeTipLook${k}`));
    kg.add(pg);
    rotorG0.add(kg);
    pitch0.push(pg);
  }
  const matVanePost = plastic(0x7a8a96, { grain: false });
  const matCup = plastic(ORANGE, { grain: false });
  const vane0 = makeVane(matVanePost, matWhite, matRed);
  vane0.root.position.set(0.3, 0.13, 0);
  vane0.root.scale.setScalar(0.3);
  headG.add(vane0.root);
  const anemo0 = makeAnemo(matVanePost, matVanePost, matCup);
  anemo0.root.position.set(0.42, 0.13, 0);
  anemo0.root.scale.setScalar(0.3);
  headG.add(anemo0.root);
  // 지시선 대상
  {
    const rr = 0.092;
    const a = 35 * DEG;
    tip(headG, 'bladeRootTip0', -0.51 - rr * Math.cos(a), rr * Math.sin(a), 0);
    tip(headG, 'nacelleTip0', 0.25, 0.131, 0);
    const rt = 0.13 - (0.04 * (0.7 - 0.18)) / 1.84 - 0.003;
    const an = Math.atan2(0.085, 0.09);
    tip(S0, 'towerTip0', rt * Math.cos(an), 0.7, rt * Math.sin(an));
  }

  // 바람: 큰 화살표와 흐르는 점
  const windG = named(new THREE.Group(), 'windG');
  windG.position.set(0, 2.15, 0);
  S0.add(windG);
  const windArrow = makeFlatArrow(0x24a96b, 'windArrow', 0.06, 0.15, 0.2, false, 0.04);
  windG.add(windArrow.grp);
  windArrow.grp.visible = true;
  const dotGeo = new THREE.SphereGeometry(0.026, 12, 8);
  const matWindDot = new THREE.MeshStandardMaterial({ color: 0x2fa8e8, emissive: 0x2fa8e8, emissiveIntensity: 0.35, roughness: 0.5, metalness: 0 });
  const ROWS: [number, number][] = [[0.65, 0.5], [0.65, -0.5], [-0.65, 0.5], [-0.65, -0.5], [0, 0.85], [0, -0.85]];
  const windDots = new THREE.InstancedMesh(dotGeo, matWindDot, 60);
  windDots.name = 'windDots';
  windDots.frustumCulled = false;
  windDots.castShadow = false;
  windDots.receiveShadow = false;
  windDots.userData.noAO = true;
  setMM(windDots, { kind: 'flow' });
  windG.add(windDots);

  // 바람과 전기 막대
  const windBarGeo = new THREE.BoxGeometry(0.26, 1, 0.06);
  windBarGeo.translate(0, 0.5, 0);
  let barWind!: THREE.Mesh;
  let barPower!: THREE.Mesh;
  {
    S0.add(named(mesh(boxGeo(1.15, 2.15, 0.55, 1.9, -0.42, -0.38), matBoard), 'windBoard'));
    for (const lx of [1.19, 2.11]) S0.add(named(mesh(boxGeo(lx - 0.02, lx + 0.02, 0.18, 0.55, -0.42, -0.38), matBoard), 'windBoardLeg'));
    for (const [x0, nm] of [[1.28, 'barTrackWind'], [1.76, 'barTrackPower']] as [number, string][]) {
      S0.add(named(mesh(boxGeo(x0 - 0.01, x0 + 0.27, 0.71, 1.75, -0.38, -0.375), plastic(0xd9e2e7, { grain: false })), nm));
    }
    barWind = named(mesh(windBarGeo.clone(), plastic(0x24a96b, { grain: false })), 'barWind');
    barWind.position.set(1.41, 0.72, -0.35);
    barPower = named(mesh(windBarGeo.clone(), plastic(0xf2b619, { grain: false })), 'barPower');
    barPower.position.set(1.89, 0.72, -0.35);
    for (const b of [barWind, barPower]) {
      b.castShadow = false;
      b.userData.noAO = true;
      setMM(b, { kind: 'flow' });
      S0.add(b);
    }
  }

  addTag(0, '날개', [-1.42, 3.0, 0], 0.72, 'bladeRootTip0');
  addTag(0, '머리 통', [0.95, 2.72, 0], 0.72, 'nacelleTip0');
  addTag(0, '기둥', [0.62, 0.7, 0.1], 0.72, 'towerTip0');
  const tagWind0 = addTag(0, '바람', [-1.2, 0.63, 0], 0.72, null);
  addTag(0, '바람 세기', [1.42, 2.02, 0.1], 0.55, null);
  addTag(0, '만드는 전기', [1.98, 2.02, 0.1], 0.55, null);

  const tmpV = new THREE.Vector3();
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();

  updaters[0]!.push(() => {
    const a = (60 + A.psi) * DEG;
    headG.rotation.y = a;
    windG.rotation.y = (60 + A.chi) * DEG;
    rotorG0.rotation.x = A.theta;
    for (const pg of pitch0) pg.rotation.y = -A.p * DEG;
    vane0.plate.rotation.y = (A.chi - A.psi) * DEG;
    anemo0.spin.rotation.y = (K.TAU * 20 * A.iu) / 226;
    const wl = 0.35 + 0.02 * A.U;
    setFlatArrow(windArrow, -1.6, -1.3, 0, 1, 0, wl);
    for (let r = 0; r < ROWS.length; r++) {
      const [ry, rz] = ROWS[r]!;
      for (let k = 0; k < 10; k++) {
        const x = -1.3 + K.mod(0.26 * k + 0.02300885 * A.iu, 2.6);
        const d = x + 1.3;
        const s = Math.max(0.0001, Math.min(1, d / 0.1, (2.6 - d) / 0.1));
        tmpV.set(x, ry, rz);
        tmpM.compose(tmpV, tmpQ.identity(), tmpS.setScalar(s));
        windDots.setMatrixAt(r * 10 + k, tmpM);
      }
    }
    windDots.instanceMatrix.needsUpdate = true;
    barWind.scale.y = Math.max(0.001, (1.02 * A.U) / 28);
    barPower.scale.y = Math.max(0.001, 1.02 * A.power);
    const wa = (60 + A.chi) * DEG;
    const wx = -1.2 + 0.016 * A.U;
    tagWind0.position.set(wx * Math.cos(wa), 0.63, -wx * Math.sin(wa));
  });

  // ═════════════ 1단계: 날개의 힘 ═════════════
  const P0x = -1.0;
  const P0y = 1.75;
  const EX = -0.42;
  const EY = 1.5;
  const KV = 0.0268;
  const S1Z = 0.06;
  {
    S1.add(named(mesh(boxGeo(-1.95, 2.1, 0.5, 3.15, -0.23, -0.18), plastic(0xe9f3f8, { grain: false, roughness: 0.6 })), 'sectionBoard'));
    for (const lx of [-1.7, 1.7]) S1.add(named(mesh(boxGeo(lx - 0.03, lx + 0.03, 0.18, 0.5, -0.23, -0.18), matBoard), 'sectionBoardLeg'));
  }
  const bladeSec = named(new THREE.Group(), 'bladeSection');
  bladeSec.position.set(P0x, P0y, 0);
  S1.add(bladeSec);
  {
    const tau = 0.18;
    const outline = new THREE.Shape();
    K.airfoilPts(tau).forEach(([u, v], i) => (i === 0 ? outline.moveTo(0.3 - u, v) : outline.lineTo(0.3 - u, v)));
    outline.closePath();
    const body = new THREE.ExtrudeGeometry(outline, { depth: 0.147, bevelEnabled: false, curveSegments: 4 });
    body.translate(0, 0, -0.15);
    bladeSec.add(named(mesh(creased(body, 40), plastic(0xb8c8d2, { grain: false, roughness: 0.5 })), 'bladeSectionBody'));
    const cap = new THREE.ExtrudeGeometry(outline, { depth: 0.003, bevelEnabled: false, curveSegments: 4 });
    cap.translate(0, 0, -0.003);
    const capMesh = mesh(creased(cap, 40), plastic(0xf0bf72, { grain: false, roughness: 0.5 }));
    capMesh.castShadow = false;
    bladeSec.add(named(capMesh, 'bladeSectionFace'));
    bladeSec.add(named(mesh(cylGeo('z', 0.04, -0.18, -0.15, 0, 0, 20), matSteel), 'bladeSectionPin'));
    // 꼬리 윗면 앞쪽 지시 자리: 면 위에서 .002 띄움
    const uu = 0.85;
    const yMid = K.camber(uu);
    tip(bladeSec, 'bladeSectionTip', 0.3 - uu, yMid, 0.002);
  }
  const chordLine = makeDash(0xf2c230, 'chordLine');
  const airLine = makeDash(0x2f8fe8, 'airLine');
  S1.add(chordLine.im, airLine.im);
  const arrWind = makeFlatArrow(0x24a96b, 'windPart', 0.022, 0.075, 0.08, true);
  const arrMove = makeFlatArrow(0x40aaca, 'movePart', 0.022, 0.075, 0.08, true);
  const arrRes = makeFlatArrow(0x125fa8, 'airResult', 0.022, 0.075, 0.08, true);
  const arrAir = makeFlatArrow(0xe03a2e, 'airForce', 0.022, 0.075, 0.08, true);
  const arrBack = makeFlatArrow(0x576a76, 'backForce', 0.022, 0.075, 0.08, true);
  const arrTurn = makeFlatArrow(0xe57b18, 'turnForce', 0.022, 0.075, 0.08, true);
  for (const a of [arrMove, arrWind, arrRes, arrAir, arrBack, arrTurn]) S1.add(a.grp);

  // 단면 둘레의 파란 점
  const NLINE = 6;
  const NPER = 5;
  const secDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 12, 8), new THREE.MeshStandardMaterial({ color: 0x237fc2, emissive: 0x237fc2, emissiveIntensity: 0.3, roughness: 0.5, metalness: 0 }), NLINE * NPER);
  secDots.name = 'sectionDots';
  secDots.frustumCulled = false;
  secDots.castShadow = false;
  secDots.receiveShadow = false;
  secDots.userData.noAO = true;
  setMM(secDots, { kind: 'flow' });
  S1.add(secDots);
  const N0 = [0.08, -0.08, 0.18, -0.18, 0.3, -0.3];

  // 전력 그래프
  const gX = (U: number): number => 0.5 + 0.048 * U;
  const gY = (P: number): number => 2.12 + 0.68 * P;
  let graphDot!: THREE.Mesh;
  {
    S1.add(named(mesh(boxGeo(0.38, 2.06, 1.98, 2.98, -0.18, -0.13), plastic(0xf8fbfc, { grain: false, roughness: 0.6 })), 'powerGraph'));
    tip(S1, 'powerGraphTip', 1.25, 2.98, -0.12);
    const mk = (geo: THREE.BufferGeometry, color: number, name: string): void => {
      const m = named(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, toneMapped: false })), name);
      m.castShadow = false;
      m.receiveShadow = false;
      m.userData.noAO = true;
      setMM(m, { kind: 'flow' });
      S1.add(m);
    };
    const curve: [number, number][] = [];
    for (let i = 0; i <= 36; i++) {
      const U = 3 + (9 * i) / 36;
      curve.push([gX(U), gY(Math.pow(U / 12, 3))]);
    }
    curve.push([gX(25), gY(1)]);
    mk(ribbonGeo(curve, 0.018, -0.124), 0x2e4a5f, 'graphCurve');
    mk(ribbonGeo([[gX(25), gY(1)], [gX(25), gY(0)]], 0.016, -0.124, [0.03, 0.025]), 0x2e4a5f, 'graphDrop');
    mk(ribbonGeo([[gX(25), gY(0)], [gX(28), gY(0)]], 0.018, -0.124), 0x2e4a5f, 'graphStop');
    mk(ribbonGeo([[0.5, 2.1], [1.95, 2.1]], 0.012, -0.126), 0x8aa0ae, 'graphAxisX');
    mk(ribbonGeo([[0.5, 2.1], [0.5, 2.9]], 0.012, -0.126), 0x8aa0ae, 'graphAxisY');
    for (const U of [12, 25]) mk(ribbonGeo([[gX(U), 2.07], [gX(U), 2.1]], 0.012, -0.126), 0x8aa0ae, `graphTick${U}`);
    graphDot = named(new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 10), new THREE.MeshBasicMaterial({ color: 0xe03a2e, toneMapped: false })), 'graphDot');
    graphDot.scale.z = 0.4;
    graphDot.position.z = -0.12;
    graphDot.castShadow = false;
    graphDot.userData.noAO = true;
    setMM(graphDot, { kind: 'flow' });
    S1.add(graphDot);
  }

  addTag(1, '날개 단면', [-1.72, 1.5, 0.1], 0.58, 'bladeSectionTip');
  const tWindS1 = addTag(1, '바람', [EX - 0.22, EY - 0.2, 0.1], 0.58, null);
  const tMoveS1 = addTag(1, '날개가 가며 생긴 바람', [0.35, 1.2, 0.1], 0.58, null);
  const tMeet = addTag(1, '날개가 만나는 바람', [0.42, 1.6, 0.1], 0.58, null);
  const tAirF = addTag(1, '공기가 날개를 미는 힘', [-1.5, 2.0, 0.1], 0.58, null);
  const tTurnF = addTag(1, '도는 쪽의 힘', [-0.5, 2.0, 0.1], 0.58, null);
  addTag(1, '바람과 전기의 그래프', [1.25, 3.06, 0.1], 0.58, 'powerGraphTip');
  addTag(1, '바람 세기', [1.25, 1.92, 0.1], 0.5, null);
  addTag(1, '만드는 전기', [0.22, 2.9, 0.1], 0.5, null);

  updaters[1]!.push(() => {
    bladeSec.rotation.z = -s1.beta * DEG;
    const cb = Math.cos(s1.beta * DEG);
    const sb = Math.sin(s1.beta * DEG);
    const lex = P0x + 0.3 * cb;
    const ley = P0y - 0.3 * sb;
    setDash(chordLine, lex, ley, 0.03, cb, -sb, 0.48);
    const cf = Math.cos(s1.phi);
    const sf = Math.sin(s1.phi);
    setDash(airLine, lex, ley, 0.03, cf, -sf, 0.48);

    // 속도의 합
    const lw = KV * s1.Wx;
    const lm = KV * s1.Wz;
    const lr = KV * Math.hypot(s1.Wx, s1.Wz);
    const ax = EX;
    const ay = EY - lw;
    arrWind.grp.visible = lw >= 0.1;
    arrMove.grp.visible = lm >= 0.1;
    arrRes.grp.visible = lr >= 0.1 && lm >= 0.1;
    if (arrWind.grp.visible) setFlatArrow(arrWind, ax, ay, S1Z, 0, 1, lw);
    if (arrMove.grp.visible) setFlatArrow(arrMove, ax + lm, ay, S1Z, -1, 0, lm);
    if (arrRes.grp.visible) {
      const dx = -s1.Wz;
      const dy = s1.Wx;
      const L = Math.hypot(dx, dy) || 1;
      setFlatArrow(arrRes, ax + lm, ay, S1Z + 0.005, dx / L, dy / L, lr);
    }
    // 파란 속도 화살표가 없을 때(멈춤)는 파란 점선의 끝 아래에 이름표를 둔다
    if (arrRes.grp.visible) tMeet.position.set(0.42, 1.6, 0.1);
    else tMeet.position.set(lex + 0.48 * cf, ley - 0.48 * sf - 0.14, 0.1);
    tWindS1.visible = arrWind.grp.visible;
    tMoveS1.visible = arrMove.grp.visible;
    tWindS1.position.set(EX - 0.22, EY - Math.max(0.12, lw / 2), 0.1);
    tMoveS1.position.set(0.35, EY - lw - 0.12, 0.1);

    // 힘
    const fOn = s1.forcesOn;
    const fb = s1.fBack * K.LS;
    const ft = s1.fTurn * K.LS;
    arrAir.grp.visible = fOn && Math.hypot(fb, ft) > 0.03;
    arrBack.grp.visible = fOn && fb > 0.03;
    arrTurn.grp.visible = fOn && Math.abs(ft) > 0.03;
    if (arrAir.grp.visible) {
      const L = Math.hypot(ft, fb);
      setFlatArrow(arrAir, P0x, P0y, S1Z + 0.01, ft / L, fb / L, L);
    }
    if (arrBack.grp.visible) setFlatArrow(arrBack, P0x, P0y, S1Z, 0, 1, fb);
    if (arrTurn.grp.visible) setFlatArrow(arrTurn, P0x, P0y + fb, S1Z, Math.sign(ft), 0, Math.abs(ft));
    tAirF.visible = arrAir.grp.visible;
    tTurnF.visible = arrTurn.grp.visible;
    // 힘이 작을 때도 이름표가 단면 위에 얹히지 않게 높이를 아래로 내리지 않는다
    if (tAirF.visible) tAirF.position.set(P0x + ft - 0.55, P0y + Math.max(fb + 0.02, 0.3), 0.1);
    if (tTurnF.visible) tTurnF.position.set(P0x + ft + 0.42, P0y + Math.max(fb + 0.1, 0.34), 0.1);

    // 단면 둘레의 점
    const L = fOn ? s1.lift * K.LS : 0;
    for (let l = 0; l < NLINE; l++) {
      const n0 = N0[l]!;
      for (let k = 0; k < NPER; k++) {
        const q = -0.55 + K.mod(0.25 * k + 0.35 * tm, 1.25);
        const n = n0 + Math.sign(n0) * 0.13 * Math.exp(-((q - 0.12) * (q - 0.12)) / 0.32) * Math.exp(-Math.abs(n0) / 0.5) - 0.18 * L * Math.max(0, q) * Math.max(0, q);
        const px = P0x + (-q * cf + n * sf);
        const py = P0y + (q * sf + n * cf);
        const sz = Math.max(0.0001, Math.min(1, (q + 0.55) / 0.08, (0.7 - q) / 0.08));
        tmpV.set(px, py, 0.035);
        tmpM.compose(tmpV, tmpQ.identity(), tmpS.setScalar(sz));
        secDots.setMatrixAt(l * NPER + k, tmpM);
      }
    }
    secDots.instanceMatrix.needsUpdate = true;

    // 그래프의 점
    const P = s1.power;
    graphDot.position.set(gX(s1.U), gY(P), -0.12);
  });

  // ═════════════ 2단계: 날개 각 돌리기 ═════════════
  const hubView = named(new THREE.Group(), 'hubView');
  hubView.position.set(0, 1.72, 0);
  hubView.rotation.y = Math.PI / 2;
  S2.add(hubView);
  const frames: THREE.Group[] = [];
  const pitchBlades: THREE.Group[] = [];
  const pitchGears: THREE.Group[] = [];
  const pitchPinions: THREE.Group[] = [];
  {
    // 받침(허브 틀): 고리 받침 셋, 뒤쪽 이음, 뒤 원판
    const parts: THREE.BufferGeometry[] = [cylGeo('x', 0.5, 0.34, 0.42, 0, 0, 72)];
    for (let k = 0; k < 3; k++) {
      const ring = lathe(tubeProfile(0.16, 0.26, 0.42, 0.46, 0), 56);
      const arm = boxGeo(0.2, 0.34, 0.1, 0.42, -0.12, 0.12);
      ring.rotateX(k * 120 * DEG);
      arm.rotateX(k * 120 * DEG);
      parts.push(ring, arm);
    }
    hubView.add(named(mesh(merge(parts), matNavy), 'hubFrame'));
    hubView.add(named(mesh(cylGeo('x', 0.1, 0.42, 0.8, 0, 0, 40), matYellow), 'slowShaft2'));
    const stand = new THREE.Shape();
    stand.moveTo(-0.28, -1.54);
    stand.lineTo(0.28, -1.54);
    stand.lineTo(0.28, 0.2);
    stand.lineTo(-0.28, 0.2);
    stand.closePath();
    stand.holes.push(circlePath(0, 0, 0.101));
    hubView.add(named(mesh(plateZY(stand, 0.64, 0.76), matDark), 'hubStand'));

    // 날개 뿌리 + 단면(원통 → 단면), 앞 가장자리의 빨간 줄
    const rings = pitchBladeRings();
    const bladeBody = loftRings(rings, false, false);
    const bladeCut = capFan(rings[rings.length - 1]!, v3(0, 1, 0));
    const lePts = rings.map((r) => r[0]!.clone());
    const leCurve = new THREE.CatmullRomCurve3(lePts);
    const rootGeo = lathe([[0.16, 0.46], [0.2, 0.46], [0.2, 0.82], [0, 0.82], [0, 0.5], [0.16, 0.5], [0.16, 0.46]], 64);
    for (let k = 0; k < 3; k++) {
      const F = named(new THREE.Group(), `frame${k}`);
      F.rotation.x = k * 120 * DEG;
      hubView.add(F);
      frames.push(F);
      const bg = named(new THREE.Group(), `pitchBlade${k}`);
      bg.add(named(mesh(rootGeo, matWhite), `bladeRoot${k}`));
      bg.add(named(mesh(bladeBody, matWhite), `bladeBody${k}`));
      const cut = mesh(bladeCut, matCut);
      cut.castShadow = false;
      bg.add(named(cut, `bladeCut${k}`));
      bg.add(named(mesh(new THREE.TubeGeometry(leCurve, 40, 0.009, 8, false), matRed), `bladeEdge${k}`));
      F.add(bg);
      pitchBlades.push(bg);
      // 날개 쪽 큰 톱니(날개와 함께)
      const pg = ringGear(48, 0.28 / 24, 0.08, 0.202, BLUE);
      pg.name = `pitchGear${k}`;
      pg.position.y = 0.5;
      F.add(pg);
      pitchGears.push(pg);
      // 작은 톱니(허브에 남음)
      const pn = colorGear(spurGear(16, 0.28 / 24, { width: 0.08, spokes: 0 }), ORANGE);
      pn.name = `pitchPinion${k}`;
      pn.position.set(0, 0.5, K.PITCH_C);
      F.add(pn);
      pitchPinions.push(pn);
      // 각도 돌림 모터: 허브 받침에 붙은 초록 판 아래에 매달림
      F.add(named(mesh(cylGeo('y', 0.055, 0.27, 0.42, 0, K.PITCH_C, 28), matGreen), `pitchMotor${k}`));
      // 판의 모양은 (x, −z): z .245~.44
      const plate = rectShape(-0.07, 0.07, -0.44, -0.245);
      plate.holes.push(circlePath(0, -K.PITCH_C, 0.026));
      F.add(named(mesh(plateXZ(plate, 0.42, 0.46), matGreen), `pitchPlate${k}`));
      F.add(named(mesh(cylGeo('y', 0.0235, 0.42, 0.54, 0, K.PITCH_C, 12), matSteel), `pitchPinionShaft${k}`));
    }
    // 지시선 대상(세계에 고정)
    tip(S2, 'rootTip2', 0.15, 2.4, 0.134);
    tip(S2, 'motorTip2', 0.373, 2.08, 0.056);
    tip(S2, 'gearTopTip2', -0.22, 2.261, 0.1);
    tip(S2, 'pinionTopTip2', 0.4, 2.261, 0.025);
    tip(S2, 'hubTip2', 0, 1.62, -0.339);
  }
  addTag(2, '날개 뿌리', [0.62, 2.95, 0.1], 0.6, 'rootTip2');
  addTag(2, '각도 돌림 모터', [1.02, 2.22, 0.4], 0.6, 'motorTip2');
  addTag(2, '날개 쪽 큰 톱니', [-0.85, 2.42, 0.2], 0.6, 'gearTopTip2');
  addTag(2, '작은 톱니', [1.05, 2.6, 0.2], 0.6, 'pinionTopTip2');
  addTag(2, '허브', [0, 1.28, 0.55], 0.6, 'hubTip2');
  updaters[2]!.push(() => {
    for (let k = 0; k < 3; k++) {
      pitchBlades[k]!.rotation.y = -A.p * DEG;
      pitchGears[k]!.rotation.set(-Math.PI / 2, 0, -A.p * DEG);
      pitchPinions[k]!.rotation.set(-Math.PI / 2, 0, K.pitchPinionAngle(A.p));
    }
  });

  // ═════════════ 3단계: 머리 통 속 ═════════════
  // 고정: 기둥과 큰 고리 톱니
  {
    const prof: V2[] = [[0.34, 0.18], [0.42, 0.18], [0.42, 0.98], [0.48, 0.98], [0.48, 1.02], [0.08, 1.02], [0.08, 0.98], [0.34, 0.98], [0.34, 0.18]];
    S3.add(named(mesh(lathe(prof, 72), plastic(0xdce6eb, { grain: false, roughness: 0.4 })), 'tower'));
    const yr = ringGear(72, 0.015, 0.1, 0.34, BLUE);
    yr.name = 'yawRing';
    yr.position.y = 1.07;
    yr.rotation.x = -Math.PI / 2;
    S3.add(yr);
    tip(S3, 'yawRingTip', -0.31, 1.07, 0.439);
    const rt = 0.42 - 0.003;
    const an = Math.atan2(0.392, -0.15);
    tip(S3, 'towerTip3', rt * Math.cos(an), 0.7, rt * Math.sin(an));
  }
  const nacelleG = named(new THREE.Group(), 'nacelleG');
  S3.add(nacelleG);
  const rotor3 = named(new THREE.Group(), 'rotorG');
  rotor3.position.set(0, 1.95, 0);
  nacelleG.add(rotor3);
  const mid3 = named(new THREE.Group(), 'midG');
  mid3.position.set(0, 2.526, 0);
  nacelleG.add(mid3);
  const fast3 = named(new THREE.Group(), 'fastG');
  fast3.position.set(0, 1.95, 0);
  nacelleG.add(fast3);
  let vane3!: VaneParts;
  let anemo3!: AnemoParts;
  let yawPinion!: THREE.Group;
  {
    // 받침과 몸
    const bedShape = rectShape(-1.5, 1.9, -0.55, 0.55);
    bedShape.holes.push(circlePath(K.YAW_C, -K.YAW_C, 0.026));
    nacelleG.add(named(mesh(plateXZ(bedShape, 1.2, 1.3), matDark), 'bedplate'));
    nacelleG.add(named(mesh(lathe(tubeProfile(0.36, 0.48, 1.12, 1.2, 0), 72), matSteel), 'yawBearing'));
    nacelleG.add(named(mesh(boxGeo(-1.5, 1.9, 1.3, 2.98, -0.67, -0.62), matNacelle), 'nacelleBack'));
    nacelleG.add(named(mesh(boxGeo(-1.45, 1.85, 1.2, 1.3, -0.67, -0.55), matNacelle), 'nacelleJoint'));
    nacelleG.add(named(mesh(boxGeo(1.3, 1.9, 2.98, 3.02, -0.67, -0.15), matNacelle), 'roofPart'));

    // 머리 돌림: 작은 톱니와 모터
    yawPinion = colorGear(spurGear(16, 0.015, { width: 0.1, spokes: 0 }), ORANGE);
    yawPinion.name = 'yawPinion';
    yawPinion.position.set(K.YAW_C, 1.07, K.YAW_C);
    nacelleG.add(yawPinion);
    nacelleG.add(named(mesh(cylGeo('y', 0.0235, 1.02, 1.3, K.YAW_C, K.YAW_C, 12), matSteel), 'yawShaft'));
    nacelleG.add(named(mesh(cylGeo('y', 0.11, 1.3, 1.62, K.YAW_C, K.YAW_C, 32), matGreen), 'yawMotor'));

    // 허브와 날개 뿌리(자른 통), 느린 축
    rotor3.add(named(mesh(lathe(rodProfile(0.28, -2.0, -1.52, 0.04, 0), 56).rotateZ(-Math.PI / 2), plastic(0xb7c4cc, { grain: false, roughness: 0.4 })), 'hub3'));
    for (let k = 0; k < 3; k++) {
      const stub = cylGeo('y', 0.1, 0.25, 0.43, 0, 0, 28);
      stub.translate(-1.76, 0, 0);
      stub.rotateX(k * 120 * DEG);
      const sm = mesh(stub, matWhite);
      sm.name = `bladeStub${k}`;
      rotor3.add(sm);
      const capG = new THREE.CircleGeometry(0.1, 28);
      capG.rotateX(-Math.PI / 2);
      capG.translate(-1.76, 0.4305, 0);
      capG.rotateX(k * 120 * DEG);
      const cm = mesh(capG, matCut);
      cm.castShadow = false;
      cm.name = `bladeStubCut${k}`;
      rotor3.add(cm);
    }
    const slow = lathe([[0, -1.52], [0.09, -1.52], [0.09, -0.6], [0.0604, -0.6], [0.0604, -0.42], [0, -0.42]], 40).rotateZ(-Math.PI / 2);
    rotor3.add(named(mesh(slow, matYellow), 'slowShaft'));
    const band = mesh(boxGeo(-1.5, -0.62, 0.086, 0.094, -0.02, 0.02), paint(0xf4f6f8, { metalness: 0 }));
    band.castShadow = false;
    rotor3.add(named(band, 'slowBand'));
    const g1 = colorGear(spurGear(48, 0.018, { width: 0.12, spokes: 0 }), BLUE);
    const h1 = new THREE.Group();
    h1.position.set(-0.5, 0, 0);
    h1.rotation.y = Math.PI / 2;
    h1.add(g1);
    h1.name = 'gear1';
    rotor3.add(h1);

    // 중간 축: 기어 둘
    const mshaft = lathe([[0, -0.69], [0.024, -0.69], [0.024, -0.42], [0.04, -0.42], [0.04, -0.26], [0.0537, -0.26], [0.0537, 0], [0, 0]], 28).rotateZ(-Math.PI / 2);
    mid3.add(named(mesh(mshaft, plastic(0xa9b6bf, { grain: false, roughness: 0.4 })), 'middleShaft'));
    const mband = mesh(boxGeo(-0.1, -0.02, 0.05, 0.058, -0.015, 0.015), paint(0xf4f6f8, { metalness: 0 }));
    mband.castShadow = false;
    mid3.add(named(mband, 'middleBand'));
    const g2 = colorGear(spurGear(16, 0.018, { width: 0.12, spokes: 0 }), ORANGE);
    const h2 = new THREE.Group();
    h2.position.set(-0.5, 0, 0);
    h2.rotation.y = Math.PI / 2;
    h2.add(g2);
    h2.name = 'gear2';
    mid3.add(h2);
    const g3 = colorGear(spurGear(36, 0.0213333333, { width: 0.12, spokes: 0 }), BLUE);
    const h3 = new THREE.Group();
    h3.position.set(-0.18, 0, 0);
    h3.rotation.y = Math.PI / 2;
    h3.add(g3);
    h3.name = 'gear3';
    mid3.add(h3);

    // 빠른 축: 기어4, 원판, 발전기 회전자
    const fshaft = lathe([[0, -0.26], [0.0268, -0.26], [0.0268, -0.08], [0.045, -0.08], [0.045, 1.32], [0, 1.32]], 28).rotateZ(-Math.PI / 2);
    fast3.add(named(mesh(fshaft, matYellow), 'fastShaft'));
    const g4 = colorGear(spurGear(18, 0.0213333333, { width: 0.12, spokes: 0 }), ORANGE);
    const h4 = new THREE.Group();
    h4.position.set(-0.18, 0, 0);
    h4.rotation.y = Math.PI / 2;
    h4.add(g4);
    h4.name = 'gear4';
    fast3.add(h4);
    const disc = lathe(tubeProfile(0.0455, 0.18, 0.23, 0.27, 0.004), 56).rotateZ(-Math.PI / 2);
    fast3.add(named(mesh(disc, plastic(0x7f95a3, { grain: false, roughness: 0.4 })), 'fastDisc'));
    const stripe = mesh(boxGeo(0.27, 0.272, 0.07, 0.17, -0.012, 0.012), paint(0xf4f6f8, { metalness: 0 }));
    stripe.castShadow = false;
    fast3.add(named(stripe, 'fastDiscStripe'));
    const rotor = lathe(tubeProfile(0.0455, 0.15, 0.64, 1.16, 0.004), 48).rotateZ(-Math.PI / 2);
    fast3.add(named(mesh(rotor, matNavy), 'generatorRotor'));
    const rband = mesh(boxGeo(0.64, 1.16, 0.147, 0.153, -0.02, 0.02), paint(0xf4f6f8, { metalness: 0 }));
    rband.castShadow = false;
    fast3.add(named(rband, 'rotorBand'));

    // 축받이 블록과 기어 받침
    const mb = rectShape(1.3, 2.11, -0.19, 0.19);
    mb.holes.push(circlePath(1.95, 0, 0.092));
    nacelleG.add(named(mesh(plateYZ(mb, -1.28, -1.08), plastic(0x789baa, { grain: false })), 'mainBearing'));
    nacelleG.add(named(mesh(boxGeo(-0.7, 0.02, 1.3, 2.64, -0.6, -0.52), plastic(0x8aa0ae, { grain: false })), 'gearStand'));
    const tab = (y: number, hole: number, x0: number, x1: number, name: string): void => {
      const s = new THREE.Shape();
      s.moveTo(-0.52, y - 0.08);
      s.lineTo(0, y - 0.08);
      s.absarc(0, y, 0.08, -Math.PI / 2, Math.PI / 2, false);
      s.lineTo(-0.52, y + 0.08);
      s.closePath();
      s.holes.push(circlePath(0, y, hole));
      nacelleG.add(named(mesh(plateZY(s, x0, x1), plastic(0x8aa0ae, { grain: false })), name));
    };
    tab(2.526, 0.0243, -0.69, -0.65, 'gearArmA');
    tab(2.526, 0.0541, -0.04, 0.0, 'gearArmB');
    tab(1.95, 0.0455, -0.08, 0.02, 'gearArmC');

    // 발전기: 고정 통(z ≤ 0 반쪽), 코일, 받침
    const housing = lathe([[0.06, 0.5], [0.38, 0.5], [0.38, 1.3], [0.06, 1.3], [0.06, 1.28], [0.3, 1.28], [0.3, 0.52], [0.06, 0.52], [0.06, 0.5]], 56, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2);
    housing.translate(0, 1.95, 0);
    nacelleG.add(named(mesh(housing, matNavy), 'generator'));
    const cutShape = (sg: number): THREE.Shape => {
      const s = new THREE.Shape();
      const pts: [number, number][] = [[0.06, 0.5], [0.38, 0.5], [0.38, 1.3], [0.06, 1.3], [0.06, 1.28], [0.3, 1.28], [0.3, 0.52], [0.06, 0.52]];
      pts.forEach(([r, a], i) => (i === 0 ? s.moveTo(a, 1.95 + sg * r) : s.lineTo(a, 1.95 + sg * r)));
      s.closePath();
      return s;
    };
    const cutFaces = merge([new THREE.ShapeGeometry(cutShape(1)), new THREE.ShapeGeometry(cutShape(-1))]);
    const cf = mesh(cutFaces, matCut);
    cf.castShadow = false;
    nacelleG.add(named(cf, 'generatorCut'));
    const coil = lathe(tubeProfile(0.24, 0.3, 0.6, 1.2, 0), 48, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2);
    coil.translate(0, 1.95, 0);
    nacelleG.add(named(mesh(coil, plastic(0xb8693c, { grain: false, roughness: 0.4 })), 'coil'));
    const coilCutShape = (sg: number): THREE.Shape => rectShape(0.6, 1.2, sg > 0 ? 1.95 + 0.24 : 1.95 - 0.3, sg > 0 ? 1.95 + 0.3 : 1.95 - 0.24);
    const coilCut = mesh(merge([new THREE.ShapeGeometry(coilCutShape(1)), new THREE.ShapeGeometry(coilCutShape(-1))]), matCut);
    coilCut.castShadow = false;
    nacelleG.add(named(coilCut, 'coilCut'));
    const base = new THREE.Shape();
    {
      const yb = 1.3;
      base.moveTo(-0.28, yb);
      base.lineTo(-0.02, yb);
      const nn = 12;
      for (let i = 0; i <= nn; i++) {
        const z = -0.02 - (0.26 * i) / nn;
        base.lineTo(z, 1.95 - Math.sqrt(0.38 * 0.38 - z * z));
      }
      base.closePath();
    }
    const baseG = plateZY(base, 0.58, 1.22);
    nacelleG.add(named(mesh(baseG, matDark), 'generatorBase'));

    // 바람개비와 풍속계
    vane3 = makeVane(matVanePost, matWhite, matRed);
    vane3.root.position.set(1.62, 3.02, -0.4);
    nacelleG.add(vane3.root);
    tip(vane3.root, 'vaneTop', 0, 0.161, 0);
    anemo3 = makeAnemo(matVanePost, matVanePost, matCup);
    anemo3.root.position.set(1.42, 3.02, -0.4);
    nacelleG.add(anemo3.root);

    // 지시선 대상
    tip(nacelleG, 'slowShaftTip', -1.4, 1.97, 0.088);
    tip(nacelleG, 'gear3Tip', -0.118, 2.66, 0.12);
    tip(nacelleG, 'fastShaftTip', 0.4, 1.965, 0.043);
    tip(nacelleG, 'generatorTip', 1.0, 2.3, 0.001);
    tip(nacelleG, 'yawMotorTip', 0.49, 1.48, 0.573);
    tip(nacelleG, 'hubTip3', -1.72, 1.73, 0.174);
  }
  const tagsN3: { w: THREE.Group; p: [number, number, number] }[] = [];
  const addN3 = (text: string, p: [number, number, number], scale: number, target: string): void => {
    tagsN3.push({ w: addTag(3, text, p, scale, target), p });
  };
  addN3('느린 축', [-1.15, 2.42, 0.3], 0.6, 'slowShaftTip');
  addN3('증속 기어', [-0.42, 3.1, 0.1], 0.6, 'gear3Tip');
  addN3('빠른 축', [0.42, 2.42, 0.1], 0.6, 'fastShaftTip');
  addN3('발전기', [1.1, 2.62, 0.1], 0.6, 'generatorTip');
  addN3('바람개비와 풍속계', [1.45, 3.32, -0.45], 0.55, 'vaneTop');
  addTag(3, '큰 고리 톱니', [-0.95, 0.92, 0.5], 0.6, 'yawRingTip');
  addN3('머리 돌림 모터', [1.02, 1.05, 0.9], 0.6, 'yawMotorTip');
  addTag(3, '기둥', [-0.65, 0.45, 0.5], 0.6, 'towerTip3');
  addN3('허브', [-1.85, 1.35, 0.2], 0.6, 'hubTip3');

  updaters[3]!.push(() => {
    nacelleG.rotation.y = A.psi * DEG;
    K.gearAngles(A.theta, gear);
    rotor3.rotation.x = gear.g1;
    mid3.rotation.x = gear.g2;
    fast3.rotation.x = gear.g4;
    yawPinion.rotation.set(-Math.PI / 2, 0, K.yawPinionAngle(A.psi));
    vane3.plate.rotation.y = (A.chi - A.psi) * DEG;
    anemo3.spin.rotation.y = (K.TAU * 20 * A.iu) / 226;
    const cp = Math.cos(A.psi * DEG);
    const sp = Math.sin(A.psi * DEG);
    for (const t of tagsN3) t.w.position.set(t.p[0] * cp + t.p[2] * sp, t.p[1], -t.p[0] * sp + t.p[2] * cp);
  });

  // ───────────── 한 장면 그리기 ─────────────
  /** 자동 시각 또는 조작 값만으로 정한 값(차이를 더하기 전) */
  const calcTargets = (): void => {
    const c = K.mod(tm, K.T);
    A.c = c;
    A.uAuto = K.uAt(c);
    A.nrAuto = K.nrAt(c);
    if (manual) {
      const stopped = ctlU > K.U_CUT;
      A.U = ctlU;
      A.p = stopped ? 90 : K.pnOf(ctlU);
      A.nr = stopped ? 0 : Math.min(1, ctlU / K.U_RATED);
      A.power = stopped ? 0 : K.powerOfU(ctlU);
      K.s1Manual(ctlU, s1);
    } else {
      A.U = A.uAuto;
      A.p = K.pAt(c);
      A.nr = A.nrAuto;
      A.power = K.powerAt(c);
      K.s1Auto(c, s1);
    }
    A.chi = K.chiAt(c);
    A.psi = K.psiAt(c);
    A.f = K.fAt(c);
  };
  const blendW = (): number => {
    if (bAge >= BLEND_S) return 0;
    const u = bAge / BLEND_S;
    return 1 - u * u * (3 - 2 * u);
  };
  const calc = (): void => {
    calcTargets();
    const w = blendW();
    for (let i = 0; i < AK.length; i++) {
      const k = AK[i]!;
      A[k] += offA[i]! * w;
      shownA[i] = A[k];
    }
    for (let i = 0; i < SK.length; i++) {
      const k = SK[i]!;
      s1[k] += offS[i]! * w;
      shownS[i] = s1[k];
    }
    A.theta = K.thetaAt(A.c) + dTheta;
    A.iu = K.iuAt(A.c) + dIu;
  };
  const apply = (): void => {
    calc();    for (const u of updaters[stage]!) u();
  };
  const blendAdvance = (): void => {
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    const dt = Number.isNaN(bWall) ? 0 : Math.min(0.1, Math.max(0, (now - bWall) / 1000));
    bWall = now;
    if (bAge < BLEND_S) bAge += dt;
  };
  /** 정지 중에도 차이가 끝까지 줄도록 자체 시계로 다시 그린다 */
  const blendKick = (): void => {
    if (bRaf !== 0 || disposed || typeof requestAnimationFrame === 'undefined') return;
    bWall = performance.now();
    const loop = (): void => {
      bRaf = 0;
      if (disposed) return;
      blendAdvance();
      apply();
      if (bAge < BLEND_S) bRaf = requestAnimationFrame(loop);
    };
    bRaf = requestAnimationFrame(loop);
  };
  /** 조작 상태를 바꾸고(mutate) 바뀌기 직전에 보이던 값과의 차이를 0.45초에 걸쳐 줄인다 */
  const startBlend = (mutate: () => void): void => {
    const pa = Array.from(shownA);
    const ps = Array.from(shownS);
    mutate();
    calcTargets();
    for (let i = 0; i < AK.length; i++) offA[i] = pa[i]! - A[AK[i]!];
    for (let i = 0; i < SK.length; i++) offS[i] = ps[i]! - s1[SK[i]!];
    bAge = 0;
    apply();
    blendKick();
  };
  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    for (let k = 0; k < 4; k++) stageRoots[k]!.visible = k === stage;
    apply();
  };
  setStage(0);
  // 처음 자세에서 모든 단계의 이름표 지시선 자리를 잡을 수 있도록 한 번씩 그려 둔다
  for (let k = 3; k >= 0; k--) {
    stage = k;
    apply();
  }
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const c = A.c;
    const U = stage === 1 ? s1.U : A.U;
    const pp = stage === 1 ? s1.p : A.p;
    const pw = stage === 1 ? s1.power : A.power;
    out.push({ label: '바람 세기', value: `${Math.round(U)} m/s` });
    out.push({ label: '피치 각(모형)', value: `${Math.round(pp)}°` });
    out.push({ label: '만드는 전기(최대 = 100%)', value: `${Math.round(100 * pw)}%` });
    if (stage === 0) {
      const now = manual
        ? ctlU > 25
          ? '센 바람에서 멈춤'
          : ctlU > 12
            ? '날개 각을 바꿔 전력을 지킴'
            : '에너지를 잘 얻는 각'
        : c < 4.2
          ? '에너지를 잘 얻는 각'
          : c < 8.5
            ? A.U <= 12
              ? '바람이 세지는 중'
              : '날개 각을 바꿔 전력을 지킴'
            : c < 10.8
              ? '날개를 나란히 해 멈추는 중'
              : c < 12.4
                ? '센 바람에서 멈춤'
                : c < 14.8
                  ? '다시 도는 중'
                  : '에너지를 잘 얻는 각';
      out.push({ label: '지금', value: now });
      out.push({ label: '바람과 머리 통의 각 차이', value: `${Math.round(Math.abs(A.chi - A.psi))}°` });
    } else if (stage === 1) {
      out.push({ label: '지금 각(60% 단면)', value: `${Math.round(s1.beta)}°` });
      if (s1.stopped) {
        out.push({ label: '상태', value: '페더(바람과 거의 나란함)' });
        out.push({ label: '도는 빠르기', value: '0%' });
      } else if (s1.changing) {
        out.push({ label: '상태', value: '각과 빠르기를 바꾸는 중' });
        out.push({ label: '힘 화살표', value: '생략' });
      } else {
        out.push({ label: '받음각', value: `${s1.alpha.toFixed(1)}°` });
        out.push({ label: '도는 빠르기(최대 = 100%)', value: `${Math.round(100 * Math.min(1, s1.U / 12))}%` });
        out.push({ label: '전력은', value: s1.U <= 12 ? '바람 세기의 세제곱에 비례' : '최대 100%로 유지' });
      }
    } else if (stage === 2) {
      out.push({ label: '톱니의 회전(작은 톱니 : 날개 쪽 큰 톱니)', value: '3 : 1(반대 방향)' });
    } else {
      out.push({ label: '증속 비(느린 축 : 빠른 축)', value: '1 : 6(모형)' });
      out.push({ label: '느린 축', value: `${Math.round(100 * A.nr)}%` });
      const turning = Math.abs(K.psiAt(c + 0.01) - K.psiAt(c - 0.01)) > 0.01;
      out.push({ label: '머리 통의 방향', value: turning ? '도는 중' : Math.abs(A.chi - A.psi) > 1 ? '바람과 어긋남' : '바람 쪽' });
    }
    const principle = [
      '바람의 방향을 재는 장치가 차이를 알려 주면 모터가 머리 통을 돌려요. 바람이 최대 전력을 내는 세기를 넘으면 날개 각을 바꿔 더 커지는 힘을 막아요.',
      '날개는 앞에서 오는 바람과 자기 움직임 때문에 생긴 바람을 함께 만나요. 그 공기가 주는 힘에는 뒤로 미는 몫과 도는 쪽의 몫이 있어요. 주황색 몫이 날개를 돌리고, 바람의 에너지가 발전기로 전해져요.',
      '모터는 작은 톱니를 거쳐 날개를 제 축 둘레로 돌려요. 피치가 커지면 받음각이 작아져 힘이 줄어요. 페더에서는 앞 가장자리가 바람이 오는 쪽을 향해요.',
      '큰 기어가 작은 기어를 돌려 발전기 축의 빠르기를 높여요. 머리 돌림 모터는 작은 톱니를 고정된 큰 고리 톱니에 굴려 머리 통 전체를 돌려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '12m/s에서 최대 전력, 25m/s보다 세면 멈추게 정한 모형이에요. 제품마다 이 값은 달라요. 바람과 각의 변화는 실제보다 훨씬 빨리 보여요. 회전은 1분에 최대 약 13바퀴예요.' });
    const m2 = [
      '날개의 폭을 크게 하고 방향 차이를 작게 했어요. 머리 통이 다 돌 때까지 줄어드는 전력은 뺐어요. 기어가 없는 풍력 발전기도 있어요.',
      '날개 길이의 60% 자리를 바깥쪽 끝에서 허브 쪽으로 본 그림이에요. 날개는 화면 오른쪽으로 가고 바람은 아래에서 올라와요. 초록·하늘·파랑은 속도, 빨강·회색·주황은 힘이에요. 회색은 뒤로 미는 몫이에요. 간단한 공기 힘의 식을 썼고 실제 흐름과 달라요.',
      '허브와 함께 돌면서 각만 바꾸어 보았어요. 앞 덮개를 빼고 날개를 잘랐어요. 실제로는 날개마다 비상용 전원이나 안전 장치도 있어요. 기름으로 움직이는 장치도 있어요.',
      '앞쪽과 지붕을 떼고 기둥과 방향 기어를 크게 그렸어요. 실제 증속 기어는 힘을 여러 기어로 나누는 것도 많고 비는 더 커요. 큰 고리와 맞물리는 머리 돌림 모터도 여러 개인 것이 많아요. 발전기 속을 단순하게 그렸어요.'
    ];
    out.push({ label: '메모', value: m2[stage]! });
    if (stage === 1) out.push({ label: '메모', value: '안쪽과 바깥쪽 날개의 각은 달라요. 전력은 날개 전체를 더한 값이에요. 시작하고 멈추는 힘은 뺐어요. 26m/s부터는 페더로 바뀌며 이 단면이 완전히 나란하지는 않아요.' });
    out.push({ label: '메모', value: '앞바람을 받는 세 날개 방식을 골랐어요. 날개가 뒤쪽에 있는 것도 있어요.' });
    return out;
  };

  const views = [
    { pos: [0.1, 2.25, 6.1] as [number, number, number], target: [0.28, 1.72, 0] as [number, number, number] },
    { pos: [0, 1.75, 5.35] as [number, number, number], target: [0, 1.72, 0] as [number, number, number] },
    { pos: [1.05, 2.35, 3.75] as [number, number, number], target: [0, 1.88, 0.05] as [number, number, number] },
    { pos: [1.35, 2.75, 5.35] as [number, number, number], target: [0.02, 1.75, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '바람과 전기', hint: '바람의 방향이 먼저 바뀌고 머리 통이 따라가요. 바람이 세질 때 날개 각과 전기를 비교하세요.', view: views[0]! },
      { id: 'blade', label: '날개의 힘', hint: '바람 세기를 바꿔 보세요. 초록과 하늘색 속도를 더하면 파란색이 되고, 주황색 힘이 날개를 돌려요.', view: views[1]! },
      { id: 'pitch', label: '날개 각 돌리기', hint: '모터마다 날개의 큰 톱니를 돌려요. 실제로는 허브도 돌지만, 여기서는 허브와 함께 보고 있어요.', view: views[2]! },
      { id: 'inside', label: '머리 통 속', hint: '느린 축과 빠른 축을 비교하세요. 머리 돌림 모터의 작은 톱니는 기둥의 큰 톱니를 따라 굴러요.', view: views[3]! }
    ],
    setStage,
    controls: [{ id: 'wind', label: '바람 세기 (날개 앞에 오는 바람)', min: 4, max: 28, step: 1, value: 8, unit: 'm/s' }],
    presets: [
      { label: '보통', values: { wind: 8 } },
      { label: '센 바람', values: { wind: 18 } },
      { label: '아주 센 바람', values: { wind: 28 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'wind') return;
      startBlend(() => {
        manual = true;
        ctlU = Math.max(4, Math.min(28, value));
      });
    },
    resetControls(): void {
      startBlend(() => {
        manual = false;
        ctlU = 8;
      });
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const ds = dt * speed;
      tm += ds;
      blendAdvance();
      calc();
      // 조작 때문에 자동 표보다 더 돈 몫을 이어서 센다(회전 빠르기 nr, 바람 U)
      dTheta += ((K.TAU * 2) / K.I_NR_TOTAL) * (A.nr - A.nrAuto) * ds;
      dIu += (A.U - A.uAuto) * ds;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      disposed = true;
      if (bRaf !== 0 && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(bRaf);
      for (const t of tags) {
        t.w.traverse((o) => {
          const s = o as THREE.Sprite;
          if (s.isSprite === true) s.material.map?.dispose();
        });
      }
    }
  };
}
