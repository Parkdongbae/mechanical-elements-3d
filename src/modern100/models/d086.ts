// 086 완강기의 속도 조절 — 내려가는 줄이 줄 바퀴를 돌리고, 기어가 회전 틀을 세 배 빨리 돌린다. 빨라지면 무거운 조각이 곧게 가려고 해서
// 바깥 통에 닿아 비벼지고, 빨라질수록 커지는 마찰이 기어를 거꾸로 거쳐 줄을 붙잡아 빠르기가 거의 일정해진다.
// 설계표 docs/modern100-sheets/086.md · 식은 kit/k086.ts. 모든 움직임은 시각 t 와 고른 몸무게 만의 닫힌 식(T = 12 초).
// 좌표: 0단계는 세계 좌표(장치 중심 y 2.78, x ∓1.05). 1~3단계는 gov(중심 (0, 1.70, 0)) 로컬이며 이름표·화살표는 세계 좌표다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { annularSector, circlePath, extrude, lathe, merge, mesh, pathFrom, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k086';

const DEG = K.DEG;
const TAU = Math.PI * 2;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const YELLOW = 0xf2b619;
const CUT = 0xf2c79b;
const ROPE_C = 0xd7b66d;
const MARK_C = 0xb75c1b;
const PINK = 0xd14fa0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** (r, z) 단면을 z 축 둘레로 돌린 입체 */
function latheZ(profile: V2[], segs: number): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateX(Math.PI / 2);
  return g;
}
/** z 축 관(속이 빈 원통, 단면은 첫 점을 끝에 더해 닫는다) */
function zTube(rIn: number, rOut: number, z0: number, z1: number, segs: number): THREE.BufferGeometry {
  return latheZ(tubeProfile(rIn, rOut, z0, z1, 0), segs);
}
/** 모양을 z0 ~ z1 의 판으로 */
function slab(shape: THREE.Shape, z0: number, z1: number, seg = 48): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, seg);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
/** 부채꼴 고리 판: 반지름 r0 ~ r1, 각 a0 ~ a1(도), z0 ~ z1 */
function sectorSlab(r0: number, r1: number, a0: number, a1: number, z0: number, z1: number): THREE.BufferGeometry {
  return slab(annularSector(r0, r1, a0 * DEG, a1 * DEG), z0, z1, Math.max(8, Math.ceil(Math.abs(a1 - a0) / 3)));
}
function gearShape(teeth: number, ra: number, rf: number, phase: number, hole: number): THREE.Shape {
  const sh = shapeFrom(involuteOutline(teeth, ra, rf, phase));
  sh.holes.push(circlePath(0, 0, hole));
  return sh;
}

const tipGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
const tipMat = new THREE.MeshBasicMaterial({ visible: false });
/** 지시선이 닿는, 보이지 않는 작은 삼각형 */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = named(new THREE.Mesh(tipGeo, tipMat), name);
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

const markLayer = (o: THREE.Object3D): void => {
  o.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
  });
};

/** 깊이 검사를 끄고 나중에 그리는 화살표. 로컬 +x 로 뻗고 set(길이)로 길이를 바꾼다. 촉은 min(.09, .55 길이) */
interface Arrow {
  grp: THREE.Group;
  set: (len: number) => void;
  place: (x: number, y: number, z: number, rot: number) => void;
}
function makeArrow(color: number, name: string, rod: number, coneR: number): Arrow {
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(rod, rod, 1, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(coneR, 1, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(0.5, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(shaft, head);
  markLayer(grp);
  setMM(grp, { kind: 'arrow' });
  const set = (len: number): void => {
    const hl = Math.min(0.09, 0.55 * len);
    shaft.scale.x = Math.max(0.001, len - hl);
    head.position.x = len - hl;
    head.scale.x = Math.max(0.001, hl);
  };
  set(0.2);
  const place = (x: number, y: number, z: number, rot: number): void => {
    grp.position.set(x, y, z);
    grp.rotation.z = rot;
  };
  return { grp, set, place };
}

/** 회전 틀이 도는 쪽을 나타내는 얇은 호 화살표(힘이 아니다). ccw 면 반시계, 아니면 시계. z 는 그룹 위치로 */
function turnArrow(ccw: boolean, name: string): THREE.Group {
  const mat = glow(0xffffff, 0.85);
  mat.depthTest = false;
  mat.depthWrite = false;
  const r = 0.52;
  const a0 = 240;
  const a1 = 300;
  const grp = named(new THREE.Group(), name);
  const arc = mesh(extrude(annularSector(r - 0.012, r + 0.012, a0 * DEG, a1 * DEG), 0.012, 0, 24), mat);
  const ae = (ccw ? a1 : a0) * DEG;
  const hg = new THREE.ConeGeometry(0.036, 0.1, 16);
  hg.translate(0, 0.05, 0);
  hg.rotateZ(ccw ? ae : ae + Math.PI);
  hg.translate(r * Math.cos(ae), r * Math.sin(ae), 0);
  const head = mesh(hg, mat);
  for (const m of [arc, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(arc, head);
  markLayer(grp);
  setMM(grp, { kind: 'arrow', r, ccw });
  return grp;
}

/** 사람 표시: 발을 (0, −.80, 0) 에 둔 그룹. 몸무게에 따라 k 로 크기가 바뀐다 */
interface Person {
  grp: THREE.Group;
  setK: (k: number) => void;
}

export default function buildD086(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matMount = paint(0x4d5a64);
  const matBlue = paint(BLUE);
  const matCase = paint(0xb8c5ce, { roughness: 0.4 });
  const matRope = paint(ROPE_C, { roughness: 0.7, metalness: 0 });
  const matMark = paint(MARK_C, { roughness: 0.6, metalness: 0 });
  const matRing = paint(YELLOW, { roughness: 0.5 });
  const matWhite = paint(0xffffff, { roughness: 0.5 });
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matSteel = steel();
  const matPlate = paint(0x647f90);
  const matRingGear = paint(0x7bb4e8);
  const matIdler = paint(0xe8c25a);
  const matSun = paint(GREEN);
  const matRope3 = paint(ROPE_C, { roughness: 0.7, metalness: 0 });
  const matMid = paint(0x728c9b);
  const matDrum = paint(0x8fa2af);
  const matRotor = paint(GREEN);
  const matRib = paint(0x228747);
  const matShoe = paint(ORANGE);
  const matLining = paint(0x694938, { roughness: 0.7 });
  const matYellow = paint(0xf2c230, { roughness: 0.5 });
  const matGlow = glow(0xff5b24, 1);
  matGlow.transparent = true;
  matGlow.depthWrite = false;
  matGlow.opacity = 0;

  const byStage: { o: THREE.Object3D; st: number[] }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, st: number[]): T => {
    byStage.push({ o, st });
    return o;
  };
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string, st: number[] | null = null): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    if (st !== null) reg(m, st);
    return m;
  };

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let mSel = K.M_AUTO;
  const planL = K.setPlan(K.M_LEFT, K.newPlan());
  const planR = K.setPlan(K.M_AUTO, K.newPlan());
  const rL = K.newRope();
  const rR = K.newRope();
  const dL = K.newDyn();
  const dR = K.newDyn();

  // ═════════════ 0단계: 같은 장치 둘 ═════════════
  const lookG = named(new THREE.Group(), 'look');
  g.add(lookG);
  reg(lookG, [0]);
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpV = new THREE.Vector3();
  const tmpS = new THREE.Vector3(1, 1, 1);
  const AXZ = v3(0, 0, 1);
  const ropeCylGeo = new THREE.CylinderGeometry(0.02, 0.02, 1, 12);
  ropeCylGeo.translate(0, -0.5, 0);
  const ringGeoS = new THREE.TorusGeometry(0.052, 0.018, 10, 32);
  const markGeoS = new THREE.CylinderGeometry(0.023, 0.023, 0.025, 12);
  const arcGeoS = new THREE.TorusGeometry(K.RS, 0.02, 8, 48, Math.PI);
  const sheaveProfS: V2[] = [[0.052, -0.05], [0.312, -0.05], [0.312, -0.035], [0.2277, 0], [0.312, 0.035], [0.312, 0.05], [0.052, 0.05], [0.052, -0.05]];

  const mkPerson = (idx: number, color: number): Person => {
    const grp = named(new THREE.Group(), `person${idx}`);
    const mat = paint(color);
    const body = named(mesh(cylGeo('y', 0.1, 0, 0.365, 0, 0, 28), mat), `personBody${idx}`);
    body.position.y = -0.8;
    const head = named(mesh(new THREE.SphereGeometry(0.06, 24, 16), mat), `personHead${idx}`);
    const belt = named(mesh(new THREE.BufferGeometry(), matRing), `bodyBelt${idx}`);
    const strapGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 8);
    strapGeo.translate(0, 0.5, 0);
    const strapA = named(mesh(strapGeo, matRing), `beltStraps${idx}A`);
    const strapB = named(mesh(strapGeo, matRing), `beltStraps${idx}B`);
    grp.add(body, head, belt, strapA, strapB);
    for (const m of [head, belt, strapA, strapB]) m.castShadow = false;
    let last = -1;
    const setK = (k: number): void => {
      if (Math.abs(k - last) < 1e-9) return;
      last = k;
      body.scale.setScalar(k);
      head.position.set(0, -0.8 + 0.42 * k, 0);
      head.scale.setScalar(k);
      const bg = new THREE.TorusGeometry(0.105 * k, 0.018, 10, 40);
      bg.rotateX(Math.PI / 2);
      belt.geometry.dispose();
      belt.geometry = bg;
      belt.position.set(0, -0.8 + 0.3 * k, 0);
      // 끈: 몸의 (±.115k, −.80 + .30k) 에서 그룹 원점까지
      const py = -0.8 + 0.3 * k;
      for (const [m, sx] of [[strapA, 1], [strapB, -1]] as [THREE.Mesh, number][]) {
        const px = sx * 0.115 * k;
        const dx = -px;
        const dy = -py;
        m.position.set(px, py, 0);
        m.scale.y = Math.hypot(dx, dy);
        m.rotation.z = Math.atan2(-dx, dy);
      }
    };
    setK(1);
    return { grp, setK };
  };

  interface Small {
    xD: number;
    side: number;
    sheave: THREE.Mesh;
    ropeR: THREE.Mesh;
    ropeL: THREE.Mesh;
    ringR: THREE.Mesh;
    ringL: THREE.Mesh;
    marks: THREE.InstancedMesh;
    person: Person;
    wArrow: Arrow;
    tArrow: Arrow;
  }
  const mkSmall = (idx: number): Small => {
    const xD = idx === 0 ? -1.05 : 1.05;
    const side = idx === 0 ? -1 : 1;
    const grp = named(new THREE.Group(), `device${idx}`);
    lookG.add(grp);
    add(grp, cylGeo('z', 0.08, -0.3, -0.05, xD, K.DY, 32), matMount, `smallMount${idx}`);
    add(grp, cylGeo('z', 0.05, -0.05, 0.06, xD, K.DY, 32), matMount, `smallAxle${idx}`);
    const sheave = add(grp, latheZ(sheaveProfS, 96), matBlue, `smallSheave${idx}`);
    sheave.position.set(xD, K.DY, 0);
    const dot = mesh(cylGeo('z', 0.02, 0.05, 0.054, 0.25, 0, 16), matWhite);
    dot.castShadow = false;
    named(dot, `smallSheaveMark${idx}`);
    sheave.add(dot);
    add(grp, cylGeo('z', 0.2, 0.06, 0.22, xD, K.DY, 48), matCase, `smallCase${idx}`);
    // 줄: 위쪽 호와 길이가 변하는 두 곧은 줄(모두 z 0)
    const ropeG = named(new THREE.Group(), `smallRope${idx}`);
    grp.add(ropeG);
    const arc = named(mesh(arcGeoS, matRope), `smallRopeArc${idx}`);
    arc.position.set(xD, K.DY, 0);
    ropeG.add(arc);
    const ropeR = named(mesh(ropeCylGeo, matRope), `smallRopeR${idx}`);
    ropeR.position.set(xD + K.RS, K.DY, 0);
    const ropeL = named(mesh(ropeCylGeo, matRope), `smallRopeL${idx}`);
    ropeL.position.set(xD - K.RS, K.DY, 0);
    ropeG.add(ropeR, ropeL);
    for (const m of [arc, ropeR, ropeL]) m.castShadow = false;
    const ringR = named(mesh(ringGeoS, matRing), `ropeRing${idx}R`);
    const ringL = named(mesh(ringGeoS, matRing), `ropeRing${idx}L`);
    ringR.castShadow = false;
    ringL.castShadow = false;
    grp.add(ringR, ringL);
    const marks = new THREE.InstancedMesh(markGeoS, matMark, 14);
    marks.name = `ropeMarks${idx}`;
    marks.castShadow = false;
    marks.frustumCulled = false;
    grp.add(marks);
    const person = mkPerson(idx, idx === 0 ? BLUE : ORANGE);
    grp.add(person.grp);
    const wArrow = makeArrow(0x27313a, `weightArrow${idx}`, 0.017, 0.045);
    const tArrow = makeArrow(GREEN, `ropePullArrow${idx}`, 0.017, 0.045);
    grp.add(wArrow.grp, tArrow.grp);
    return { xD, side, sheave, ropeR, ropeL, ringR, ringL, marks, person, wArrow, tArrow };
  };
  const smalls = [mkSmall(0), mkSmall(1)];
  smalls[0]!.person.setK(K.kOf(K.M_LEFT));

  // ═════════════ 1~3단계: 큰 속도 조절기(gov) ═════════════
  const gov = named(new THREE.Group(), 'gov');
  gov.position.set(0, 1.7, 0);
  g.add(gov);
  const still = named(new THREE.Group(), 'still');
  gov.add(still);

  // 고정 판과 턱, 뒤 기둥
  add(gov, cylGeo('z', 1.5, -0.3, -0.22, 0, 0, 128), matPlate, 'basePlate', [1, 2]);
  add(gov, zTube(0.063, 0.862, -0.22, -0.06, 128), matPlate, 'boss', [1, 2]);
  {
    const posts = [45, 135, 270].map((a) => cylGeo('z', 0.05, -0.22, 0.16, 1.414 * Math.cos(a * DEG), 1.414 * Math.sin(a * DEG), 24));
    add(gov, merge(posts), matPlate, 'rearPosts', [1, 2]);
  }

  // 줄 바퀴와 고리 기어(한 몸, A)
  const sheaveG = named(new THREE.Group(), 'sheaveG');
  gov.add(sheaveG);
  reg(sheaveG, [1, 2]);
  add(sheaveG, latheZ([[0.865, -0.2], [1.2376, -0.2], [1.2376, -0.16], [0.9353, -0.05], [1.2376, 0.06], [1.2376, 0.1], [0.865, 0.1], [0.865, -0.2]], 192), matBlue, 'bigSheave');
  {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, 0.865, 0, TAU, false);
    sh.holes.push(pathFrom(involuteOutline(54, 0.843, 0.7755, 0)));
    add(sheaveG, slab(sh, -0.04, 0.1, 64), matRingGear, 'ringGear');
    const dots: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) dots.push(cylGeo('z', 0.009, 0.1, 0.104, 0.8545 * Math.cos(i * 60 * DEG), 0.8545 * Math.sin(i * 60 * DEG), 12));
    const mk = add(sheaveG, merge(dots), matWhite, 'ringGearMarks');
    mk.castShadow = false;
  }

  // 중간 기어 셋(제자리에서 돈다), 핀, 태양 기어와 짧은 축(Θ)
  const idlerG: THREE.Group[] = [];
  const idlerGeo = slab(gearShape(18, 0.3, 0.2325, 0, 0.052), -0.02, 0.08, 32);
  const idlerDot = cylGeo('z', 0.02, 0.08, 0.084, 0.17, 0, 14);
  for (let k = 0; k < 3; k++) {
    const gam = k * 120 * DEG;
    const grp = named(new THREE.Group(), `idlerG${k}`);
    grp.position.set(0.54 * Math.cos(gam), 0.54 * Math.sin(gam), 0);
    gov.add(grp);
    reg(grp, [1]);
    add(grp, idlerGeo, matIdler, `idlerGear${k}`);
    const d = add(grp, idlerDot, matWhite, `idlerMark${k}`);
    d.castShadow = false;
    idlerG.push(grp);
  }
  {
    const pins: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++) {
      const gam = k * 120 * DEG;
      const x = 0.54 * Math.cos(gam);
      const y = 0.54 * Math.sin(gam);
      pins.push(cylGeo('z', 0.05, -0.06, 0.12, x, y, 24));
      pins.push(zTube(0.05, 0.09, -0.06, -0.02, 32).translate(x, y, 0));
    }
    add(gov, merge(pins), matSteel, 'idlerPins', [1]);
  }
  const sunG = named(new THREE.Group(), 'sunG');
  gov.add(sunG);
  reg(sunG, [1]);
  add(sunG, slab(gearShape(18, 0.3, 0.2325, Math.PI / 18, 0.06), -0.02, 0.08, 32), matSun, 'sunGear');
  add(sunG, cylGeo('z', 0.02, 0.08, 0.084, 0.19, 0, 14), matWhite, 'sunMark').castShadow = false;
  add(sunG, cylGeo('z', 0.06, -0.22, 0.14, 0, 0, 32), matSteel, 'mainShaftShort');
  add(sunG, cylGeo('z', 0.06, 0.14, 0.144, 0, 0, 32), matCut, 'mainShaftCut').castShadow = false;

  // 줄(1·2단계): 위쪽 반원과 곧은 줄, 줄 위의 표시
  {
    const rg = named(new THREE.Group(), 'bigRope');
    gov.add(rg);
    reg(rg, [1, 2]);
    const arc = mesh(new THREE.TorusGeometry(K.BR, 0.07, 14, 120, Math.PI), matRope3);
    arc.position.z = -0.05;
    named(arc, 'bigRopeArc');
    rg.add(arc);
    for (const sx of [1, -1]) {
      const st = mesh(cylGeo('y', 0.07, -K.BIG_STRAIGHT, 0, 0, 0, 32), matRope3);
      st.position.set(sx * K.BR, 0, -0.05);
      named(st, sx > 0 ? 'bigRopeStraightR' : 'bigRopeStraightL');
      rg.add(st);
      // 아래 끝(잘린 쪽)은 살구색
      const band = mesh(cylGeo('y', 0.0705, -K.BIG_STRAIGHT, -K.BIG_STRAIGHT + 0.04, 0, 0, 32), matCut);
      band.position.set(sx * K.BR, 0, -0.05);
      band.castShadow = false;
      named(band, sx > 0 ? 'bigRopeCutR' : 'bigRopeCutL');
      rg.add(band);
    }
  }
  const NBM = 15;
  const bigMarks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.073, 0.073, 0.035, 14), matMark, NBM);
  bigMarks.name = 'bigRopeMarks';
  bigMarks.castShadow = false;
  bigMarks.frustumCulled = false;
  gov.add(bigMarks);
  reg(bigMarks, [1, 2]);

  // 가운데 판과 세 귀, 바깥 통(drumGroup)
  const drumG = named(new THREE.Group(), 'drumGroup');
  gov.add(drumG);
  reg(drumG, [2, 3]);
  add(drumG, zTube(0.065, 1.18, 0.16, 0.22, 192), matMid, 'midDisc');
  add(drumG, zTube(1.0, 1.14, 0.22, 0.56, 192), matDrum, 'drumRim');
  {
    const ms: THREE.BufferGeometry[] = [];
    for (const a of [30, 150, 270]) ms.push(sectorSlab(1.02, 1.1, a - 2, a + 2, 0.56, 0.564));
    add(drumG, merge(ms), matYellow, 'drumMarks').castShadow = false;
    const ears: THREE.BufferGeometry[] = [];
    for (const a of [45, 135, 270]) ears.push(sectorSlab(1.18, 1.47, a - 4.5, a + 4.5, 0.16, 0.22));
    add(gov, merge(ears), matMid, 'midEars', [2]);
  }

  // 회전 틀(rotorGroup)과 조각 셋
  const rotorG = named(new THREE.Group(), 'rotorGroup');
  gov.add(rotorG);
  reg(rotorG, [2, 3]);
  const rotorPlate = add(rotorG, latheZ([[0.06, 0.26], [0.64, 0.26], [0.64, 0.32], [0.2, 0.32], [0.2, 0.5], [0.06, 0.5], [0.06, 0.26]], 128), matRotor, 'rotorPlate');
  add(rotorG, cylGeo('z', 0.06, -0.22, 0.56, 0, 0, 32), matSteel, 'mainShaft');

  const ribGeo = merge([boxGeo(0.24, 0.6, 0.115, 0.175, 0.32, 0.46), boxGeo(0.24, 0.6, -0.175, -0.115, 0.32, 0.46)]);
  const shoeGeo = (() => {
    const s0 = Math.asin(0.11 / 0.72);
    const x0 = Math.sqrt(0.72 * 0.72 - 0.11 * 0.11);
    const pts: V2[] = [[0.44, -0.11], [x0, -0.11]];
    const arc = (r: number, a0: number, a1: number, step: number): void => {
      const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step));
      for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        pts.push([r * Math.cos(a), r * Math.sin(a)]);
      }
    };
    arc(0.72, -s0, -36 * DEG, 2 * DEG);
    arc(0.93, -36 * DEG, 36 * DEG, 2 * DEG);
    arc(0.72, 36 * DEG, s0, 2 * DEG);
    pts.push([0.44, 0.11]);
    return slab(shapeFrom(pts), 0.34, 0.48, 24);
  })();
  const liningGeo = sectorSlab(0.93, 1.0, -36, 36, 0.34, 0.48);
  const glowGeo = sectorSlab(0.94, 0.995, -36, 36, 0.482, 0.486);
  interface Unit {
    shoeG: THREE.Group;
    glow: THREE.Mesh;
    spring: ReturnType<typeof coilSpring>;
  }
  const units: Unit[] = [];
  let shoeMesh0!: THREE.Mesh;
  let liningMesh0!: THREE.Mesh;
  let springEnd0!: THREE.Object3D;
  for (let k = 0; k < 3; k++) {
    const unit = named(new THREE.Group(), `unit${k}`);
    unit.rotation.z = (90 + 120 * k) * DEG;
    rotorG.add(unit);
    add(unit, ribGeo, matRib, `guideRibs${k}`);
    const shoeG = named(new THREE.Group(), `shoeGroup${k}`);
    unit.add(shoeG);
    const shoe = add(shoeG, shoeGeo, matShoe, `shoe${k}`);
    const lining = add(shoeG, liningGeo, matLining, `lining${k}`);
    const gl = add(shoeG, glowGeo, matGlow, `heatGlow${k}`);
    gl.castShadow = false;
    gl.receiveShadow = false;
    gl.visible = false;
    gl.userData.noAO = true;
    setMM(gl, { kind: 'flow' });
    const spring = coilSpring(`pullSpring${k}`, 4, 0.05, 0.012, PINK);
    spring.group.position.set(K.SPR_X0, 0, 0.41);
    unit.add(spring.group);
    units.push({ shoeG, glow: gl, spring });
    if (k === 0) {
      shoeMesh0 = shoe;
      liningMesh0 = lining;
      springEnd0 = spring.group.getObjectByName(`pullSpring${k}End`) ?? spring.group;
    }
  }

  // ───────────── 화살표 ─────────────
  const bigRopePull = makeArrow(GREEN, 'bigRopePull', 0.017, 0.045);
  g.add(bigRopePull.grp);
  const rotorTurnCcw = turnArrow(true, 'rotorTurnCcw');
  const rotorTurnCw = turnArrow(false, 'rotorTurnCw');
  rotorTurnCcw.position.z = 0.52;
  rotorTurnCw.position.z = 0.52;
  gov.add(rotorTurnCcw, rotorTurnCw);
  const normalPush = makeArrow(0xe03a2e, 'normalPush', 0.012, 0.032);
  const frictionOnShoe = makeArrow(0xffffff, 'frictionOnShoe', 0.012, 0.032);
  const springPull = makeArrow(0xffd23e, 'springPull', 0.012, 0.032);
  g.add(normalPush.grp, frictionOnShoe.grp, springPull.grp);

  // ───────────── 지시선이 닿는 자리(보이지 않는 작은 삼각형) ─────────────
  const tips = named(new THREE.Group(), 'tips');
  g.add(tips);
  const P = (r: number, aDeg: number): [number, number] => [r * Math.cos(aDeg * DEG), r * Math.sin(aDeg * DEG)];
  // 0단계
  // 속도 조절기 통은 메시 원점이 세계 원점이라 로컬 좌표가 세계 좌표와 같다
  tip(g.getObjectByName('smallCase1') ?? tips, 'tipCase', 0.9, 2.8, 0.221);
  tip(tips, 'tipRope0', -0.77, 2.6, 0.021);
  // 1단계(도는 부품의 점은 회전하지 않는 still 에)
  tip(tips, 'tipRope1', -1.14, 0.55, 0.021);
  tip(still, 'tipSheave1', ...P(1.08, 140), 0.101);
  tip(still, 'tipRing1', ...P(0.852, 30), 0.101);
  tip(still, 'tipIdler1', 0.66, 0, 0.081);
  tip(still, 'tipSun1', -0.15, 0, 0.081);
  // 설계표의 −20° 는 「줄이 바퀴를 돌림」 이름표를 가로질러 −50° 로 옮겼다
  tip(still, 'tipBase1', ...P(1.4, -50), -0.219);
  // 2단계
  tip(still, 'tipDrum2', ...P(1.125, 45), 0.561);
  tip(tips, 'tipRope2', -1.14, 0.55, 0.021);
  // 3단계
  tip(still, 'tipDrum3', ...P(1.125, 62), 0.561);
  tip(shoeMesh0, 'tipShoe3', ...P(0.83, 25), 0.481);
  // 설계표의 세계각 115°(조각 로컬 25°)는 둘째 절반에 「마찰이 막는 힘」 이름표를 가로질러 120°(로컬 30°)로 옮겼다
  tip(liningMesh0, 'tipLining3', ...P(0.96, 30), 0.487);
  // 설계표의 r .50·150° 는 「용수철이 당기는 힘」 이름표를 가로질러서, 아래쪽 빈 판(r .45·250°)으로 옮겼다
  tip(rotorPlate, 'tipRotor3', ...P(0.45, 250), 0.321);
  tip(springEnd0, 'tipSpring3', 0.012, -0.044, 0.044);
  // 빈 벨트의 아래 앞쪽 점(왼쪽 장치의 두 고리)
  const sm0 = smalls[0]!;
  tip(sm0.ringL, 'tipEmptyL', 0, -0.052, 0.0181);
  tip(sm0.ringR, 'tipEmptyR', 0, -0.052, 0.0181);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    st: number;
    show: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, x: number, y: number, z: number, show: () => boolean = () => true, nm = text): THREE.Group => {
    const w = named(new THREE.Group(), `label${st}_${nm}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : (g.getObjectByName(target) ?? w)));
    w.scale.setScalar(k);
    w.position.set(x, y, z);
    tagRoot.add(w);
    labs.push({ w, st, show });
    return w;
  };
  const runR = (): boolean => rR.run;
  // 0단계
  addLab(0, '속도 조절기', 0.66, 'tipCase', 0, 2.95, 0.3);
  addLab(0, '줄', 0.66, 'tipRope0', 0, 2.36, 0.2);
  addLab(0, '비교: 40kg', 0.62, null, -1.05, 0.27, 0.75);
  addLab(0, '몸무게를 고른 사람', 0.62, null, 1.05, 0.27, 0.75);
  const wLab = [0, 1].map((d) => addLab(0, '무게', 0.55, null, 0, 0, 0.2, () => (d === 0 ? rL : rR).run, `무게${d}`));
  const tLab = [0, 1].map((d) => addLab(0, '줄의 힘', 0.55, null, 0, 0, 0.2, () => tOn(d), `줄의 힘${d}`));
  const emptyLabA = addLab(0, '빈 몸 벨트', 0.55, 'tipEmptyL', 0, 0, 0.2, () => rL.run && rL.sg === 1, '빈 몸 벨트A');
  const emptyLabB = addLab(0, '빈 몸 벨트', 0.55, 'tipEmptyR', 0, 0, 0.2, () => rL.run && rL.sg === -1, '빈 몸 벨트B');
  // 1단계
  addLab(1, '줄', 0.62, 'tipRope1', -1.72, 0.55, 0.2);
  addLab(1, '줄 바퀴', 0.62, 'tipSheave1', -1.62, 2.55, 0.2);
  addLab(1, '고리 기어', 0.62, 'tipRing1', 1.72, 2.3, 0.2);
  addLab(1, '중간 기어', 0.62, 'tipIdler1', 1.75, 1.72, 0.2);
  addLab(1, '태양 기어', 0.62, 'tipSun1', -1.75, 1.72, 0.2);
  addLab(1, '고정 판', 0.6, 'tipBase1', 1.66, 0.5, 0.2);
  const labWheel = addLab(1, '줄이 바퀴를 돌림', 0.5, null, 1.62, 0.82, 0.2, () => runR() && dR.fW > 0.05);
  // 2단계
  addLab(2, '바깥 통', 0.62, 'tipDrum2', 1.62, 2.62, 0.4);
  addLab(2, '줄', 0.62, 'tipRope2', -1.72, 0.55, 0.2);
  addLab(2, '주황: 벌어지는 마찰 조각', 0.6, null, -0.95, 3.22, 0.5);
  addLab(2, '초록: 회전 틀', 0.6, null, 1.5, 0.42, 0.5);
  addLab(2, '주황빛: 열이 나는 곳', 0.55, null, 1.22, 3.1, 0.5, () => dR.heat > 0.03);
  addLab(2, '회전 틀: 줄과 반대쪽으로 3배 빨리', 0.5, null, 0.04, 1.03, 0.5, () => dR.v > 0.03 && runR());
  // 3단계
  addLab(3, '바깥 통', 0.42, 'tipDrum3', 0.92, 2.9, 0.5);
  addLab(3, '무거운 조각', 0.42, 'tipShoe3', -0.9, 2.12, 0.5);
  addLab(3, '마찰판', 0.42, 'tipLining3', -0.92, 2.35, 0.5);
  addLab(3, '회전 틀', 0.42, 'tipRotor3', -0.62, 1.6, 0.5);
  addLab(3, '당김 용수철', 0.42, 'tipSpring3', 0.66, 1.86, 0.5);
  const F3K = 0.0035;
  const labPush = addLab(3, '통이 미는 힘', 0.38, null, 0, 2.7, 0.62, () => F3K * dR.fW > 0.1);
  const labFric = addLab(3, '마찰이 막는 힘', 0.36, null, 0, 2.62, 0.62, () => F3K * dR.fW > 0.1);
  addLab(3, '용수철이 당기는 힘', 0.38, null, -0.42, 1.86, 0.62);

  function tOn(d: number): boolean {
    const r = d === 0 ? rL : rR;
    const dy = d === 0 ? dL : dR;
    return r.run && 0.0028 * dy.fW >= 0.08;
  }

  // ───────────── 그리기 ─────────────
  const markOnBig = (u: number, outMat: THREE.Matrix4, scale: number): void => {
    let x: number;
    let y: number;
    let phi = 0;
    const L1 = K.BIG_STRAIGHT;
    const La = Math.PI * K.BR;
    if (u < L1) {
      x = K.BR;
      y = -L1 + u;
    } else if (u < L1 + La) {
      const th = (u - L1) / K.BR;
      x = K.BR * Math.cos(th);
      y = K.BR * Math.sin(th);
      phi = th;
    } else {
      x = -K.BR;
      y = -(u - L1 - La);
    }
    tmpQ.setFromAxisAngle(AXZ, phi);
    tmpV.set(x, y, -0.05);
    tmpS.setScalar(scale);
    outMat.compose(tmpV, tmpQ, tmpS);
  };

  const updateSmall = (idx: number, rp: K.RopeState, pl: K.Plan, dy: K.Dyn): void => {
    const s = smalls[idx]!;
    s.sheave.rotation.z = rp.A;
    s.ropeR.scale.y = Math.max(0.0001, K.DY - rp.yR);
    s.ropeL.scale.y = Math.max(0.0001, K.DY - rp.yL);
    s.ringR.position.set(s.xD + K.RS, rp.yR - 0.07, 0);
    s.ringL.position.set(s.xD - K.RS, rp.yL - 0.07, 0);
    const shown = rp.show > 0.01;
    s.ringR.visible = !(shown && rp.sg === 1);
    s.ringL.visible = !(shown && rp.sg === -1);
    // 줄 위의 표시: 오른쪽 끝에서 줄을 따라 .15 + .2 i
    const Lr = K.DY - rp.yR;
    for (let i = 0; i < 14; i++) {
      const d = 0.15 + 0.2 * i;
      let x: number;
      let y: number;
      let phi = 0;
      if (d < Lr) {
        x = s.xD + K.RS;
        y = rp.yR + d;
      } else if (d < Lr + K.ARC) {
        const th = (d - Lr) / K.RS;
        x = s.xD + K.RS * Math.cos(th);
        y = K.DY + K.RS * Math.sin(th);
        phi = th;
      } else {
        x = s.xD - K.RS;
        y = K.DY - (d - Lr - K.ARC);
      }
      tmpQ.setFromAxisAngle(AXZ, phi);
      tmpV.set(x, y, 0);
      tmpS.set(1, 1, 1);
      tmpM.compose(tmpV, tmpQ, tmpS);
      s.marks.setMatrixAt(i, tmpM);
    }
    s.marks.instanceMatrix.needsUpdate = true;
    // 사람 표시
    const k = K.kOf(pl.m);
    s.person.setK(k);
    const yEnd = rp.sg === 1 ? rp.yR : rp.yL;
    const xP = s.xD + rp.sg * K.RS;
    s.person.grp.visible = shown;
    s.person.grp.position.set(xP, yEnd, 0);
    s.person.grp.scale.setScalar(Math.max(0.0001, rp.show));
    // 무게와 줄의 힘 화살표
    const yChest = yEnd - 0.8 + 0.3 * k;
    const W = 0.0028 * pl.m;
    const T = 0.0028 * dy.fW;
    s.wArrow.grp.visible = rp.run;
    s.tArrow.grp.visible = rp.run && T >= 0.08;
    if (rp.run) {
      s.wArrow.place(xP, yChest, 0.2, -Math.PI / 2);
      s.wArrow.set(W);
      s.tArrow.place(xP, yChest, 0.2, Math.PI / 2);
      s.tArrow.set(Math.max(0.01, T));
      wLab[idx]!.position.set(xP + s.side * 0.3, yChest - W + 0.03, 0.2);
      tLab[idx]!.position.set(xP + s.side * 0.34, yChest + T + 0.04, 0.2);
    }
    if (idx === 0) {
      emptyLabA.position.set(s.xD - 0.66, rp.yL - 0.1, 0.2);
      emptyLabB.position.set(s.xD + 0.64, rp.yR - 0.1, 0.2);
    }
  };

  const apply = (): void => {
    K.ropeAt(tm, planL, rL);
    K.dynAt(rL.v, dL);
    K.ropeAt(tm, planR, rR);
    K.dynAt(rR.v, dR);
    const s0 = stage === 0;
    if (s0) {
      updateSmall(0, rL, planL, dL);
      updateSmall(1, rR, planR, dR);
    }
    for (const b of byStage) b.o.visible = b.st.includes(stage);
    if (!s0) {
      const A = rR.A;
      const Th = rR.theta;
      sheaveG.rotation.z = A;
      for (let k = 0; k < 3; k++) idlerG[k]!.rotation.z = 2 * k * 120 * DEG + 3 * A;
      sunG.rotation.z = Th;
      const s2 = stage === 2;
      rotorG.rotation.z = s2 ? Th : 0;
      drumG.rotation.z = s2 ? 0 : -Th;
      // 큰 줄 위의 표시
      const base = ((-rR.aBig % 0.45) + 0.45) % 0.45;
      for (let i = 0; i < NBM; i++) {
        const u = base + 0.45 * i;
        const sc = u > K.BIG_LEN ? 0 : Math.max(0.0001, Math.min(1, u / 0.08, (K.BIG_LEN - u) / 0.08));
        markOnBig(u, tmpM, sc);
        bigMarks.setMatrixAt(i, tmpM);
      }
      bigMarks.instanceMatrix.needsUpdate = true;
      // 조각
      const e = dR.e;
      const on = dR.heat >= 0.01;
      matGlow.opacity = Math.min(1, 0.9 * dR.heat);
      for (const u of units) {
        u.shoeG.position.x = e - K.EC;
        u.spring.set(K.SPR_XE + e - K.SPR_X0);
        u.glow.visible = on;
      }
      // 화살표
      const sg = rR.sg;
      const runNow = rR.run;
      const pullOn = stage === 1 && runNow && dR.fW > 0.05;
      bigRopePull.grp.visible = pullOn;
      if (pullOn) {
        bigRopePull.place(sg * 1.14, 1.17, 0.08, -Math.PI / 2);
        bigRopePull.set(0.35);
      }
      const turnOn = stage === 2 && dR.v > 0.03 && runNow;
      rotorTurnCcw.visible = turnOn && sg === 1;
      rotorTurnCw.visible = turnOn && sg === -1;
      const s3 = stage === 3;
      const F3 = F3K * dR.fW;
      const fOn = s3 && F3 >= 0.1;
      normalPush.grp.visible = fOn;
      frictionOnShoe.grp.visible = fOn;
      if (fOn) {
        normalPush.place(0, 2.7, 0.62, -Math.PI / 2);
        normalPush.set(F3);
        frictionOnShoe.place(sg * 0.12, 2.62, 0.62, sg > 0 ? 0 : Math.PI);
        frictionOnShoe.set(F3);
        labPush.position.set(0, 2.7 - F3 - 0.07, 0.62);
        labFric.position.set(sg * (0.12 + F3 + 0.28), 2.62, 0.62);
      }
      springPull.grp.visible = s3;
      if (s3) {
        springPull.place(-0.075, 1.7 + 0.37 + e, 0.52, -Math.PI / 2);
        springPull.set(0.1 + 2 * e);
      }
      labWheel.position.set(sg * 1.62, 0.82, 0.2);
    }
    if (s0) {
      bigRopePull.grp.visible = false;
      normalPush.grp.visible = false;
      frictionOnShoe.grp.visible = false;
      springPull.grp.visible = false;
      rotorTurnCcw.visible = false;
      rotorTurnCw.visible = false;
    }
    for (const l of labs) l.w.visible = l.st === stage && l.show();
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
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
  const pct = (v: number): string => `${Math.round((100 * v) / K.V_INF40)}%`;
  const doing = (): string => {
    if (rR.h < 1) return '다음 시작을 준비함';
    if (rR.tau <= planR.t0) return '빨라지는 중(제동은 아직 0)';
    if (rR.tau < planR.t1) return dR.fW < 0.95 * planR.m ? '마찰이 커지며 일정해지는 중' : '거의 일정한 빠르기';
    if (rR.tau < planR.t1 + K.TB) return '땅에 닿아 멈추는 중';
    return '벨트를 벗고 다음 차례를 준비함';
  };
  const SAFE =
    '완강기는 실제 대피 때 쓰는 기구예요. 장난하거나 혼자 연습하면 안 돼요. 안전하게 이용할 수 있으면 계단으로 먼저 대피하고 승강기는 쓰지 마세요. 건물의 안내와 소방관의 말을 따르고, 사용법은 소방서나 안전체험관에서 전문가에게 배우세요. 이 교재만 보고 사용법을 익힌 것으로 여기면 안 돼요.';
  const STEPS =
    '공식 안내의 큰 차례는 지지대에 고리를 걸어 잠그기, 지지대를 밀고 아래를 살펴 줄 내리기, 가슴 높이에서 벨트 조이기, 벽을 짚으며 천천히 내려가기예요. 이 짧은 설명은 실제 교육을 대신하지 않아요. 제품에 적힌 몸무게, 줄 길이와 설치 상태를 확인해야 해요.';
  const KINDS = '보통 완강기는 여러 사람이 번갈아 이어서 쓸 수 있어요. 간이 완강기는 이어서 쓸 수 없어요. 화면의 장치는 번갈아 쓰는 보통 완강기예요.';
  const PRINCIPLE = [
    '처음에는 무게가 줄의 힘보다 커서 빨라져요. 빨라질수록 마찰이 커져 줄의 힘이 무게와 같아지면 더 빨라지지 않아요. 더 무거우면 조금 더 빠를 때 같아져요.',
    'V자 홈이 줄을 양쪽에서 눌러 미끄러지지 않게 도와요. 줄 바퀴의 고리 기어가 중간 기어를 돌리고, 중간 기어가 작은 태양 기어를 세 배 빠르게 반대쪽으로 돌려요.',
    '곧게 가려는 조각은 원을 따라가려면 안쪽으로 당기는 힘이 필요해요. 빨라지면 용수철의 힘만으로는 안쪽에 잡아 둘 수 없어 통에 닿아요. 마찰은 기어를 거쳐 줄을 붙잡고 움직임의 에너지를 열로 바꿔요.',
    '용수철은 조각을 안쪽으로 당겨요. 더 빨라지면 통도 안쪽으로 밀고, 마찰은 실제로 도는 쪽의 반대로 조각을 막아요. 바깥으로 당기는 힘은 없어요.'
  ];
  const MEMO4 = [
    '몸무게와 빠르기는 실제 장치의 시험 값이 아니며, 모든 몸무게에서 안전하다는 뜻이 아니에요. 걸고 매는 부분과 시작할 때 붙잡는 부분은 그리지 않았어요. 장치를 벽에 바로 붙이면 안 돼요.',
    '“번갈아 내려오기”보다 장치를 약 4배 크게 그렸어요. 앞쪽의 통과 판을 뺐어요. 기어의 배율은 모형 값이에요.',
    '통의 앞 덮개를 뺐어요. 주황빛은 열이 생기는 정도이며 온도가 아니에요. 조각이 닿아 움직일 때만 열이 생겨요.',
    '실제 통은 멈추고 회전 틀이 돌아요. 화살표의 길이는 힘의 크기를 서로 비교한 것이 아니에요. 홈이 조각을 옆으로 미는 힘의 화살표는 뺐어요. 되돌림 용수철은 이 모형에서 고른 구조예요.'
  ];
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const who = stage === 0 ? '오른쪽 사람의 ' : '';
    if (stage === 0) out.push({ label: '40kg의 정해지는 빠르기', value: '100%(비교 기준)' });
    out.push({ label: stage === 0 ? '고른 몸무게(오른쪽 사람)' : '고른 몸무게', value: `${planR.m}kg` });
    out.push({ label: `${who}정해지는 빠르기(40kg = 100%)`, value: pct(planR.vi) });
    out.push({ label: `${who}지금 빠르기(40kg의 정해진 값 = 100%)`, value: pct(dR.v) });
    if (stage <= 1) out.push({ label: '줄의 힘', value: rR.run ? `무게의 ${Math.round((100 * dR.fW) / planR.m)}%` : '설명하지 않음' });
    if (stage === 1) out.push({ label: '기어의 속도 올림', value: '고리 기어가 1바퀴 돌 때 태양 기어는 반대쪽으로 3바퀴' });
    if (stage >= 2) {
      out.push({ label: '조각', value: dR.e <= 0 ? '오므림' : dR.e < K.EC - 1e-9 ? '벌어지는 중' : dR.F <= 0 ? '막 닿음' : '통에 비벼짐' });
    }
    if (stage === 2) out.push({ label: '회전 틀이 도는 쪽', value: '줄 바퀴와 반대쪽(가려진 기어가 방향을 바꾸고 3배 빠르게 함)' });
    if (stage === 2) out.push({ label: '마찰로 열이 나는 정도', value: dR.heat < 0.01 ? '없음' : '있음' });
    if (stage === 3) out.push({ label: '회전 틀이 실제로 도는 쪽', value: dR.v < 0.01 ? '멈춤' : rR.sg === 1 ? '반시계 방향' : '시계 방향' });
    out.push({ label: '지금', value: doing() });
    out.push({ label: '원리', value: PRINCIPLE[stage]! });
    out.push({ label: '메모', value: SAFE });
    out.push({ label: '메모', value: STEPS });
    out.push({ label: '메모', value: KINDS });
    out.push({ label: '메모', value: MEMO4[stage]! });
    return out;
  };

  const views = [
    { pos: [0.2, 2.0, 4.85] as [number, number, number], target: [0, 1.64, 0] as [number, number, number] },
    { pos: [0, 1.85, 5.0] as [number, number, number], target: [0, 1.68, 0] as [number, number, number] },
    { pos: [0, 1.85, 5.0] as [number, number, number], target: [0, 1.68, 0] as [number, number, number] },
    { pos: [0.05, 2.36, 3.12] as [number, number, number], target: [0.03, 2.26, 0.3] as [number, number, number] }
  ];

  const setM = (m: number): void => {
    mSel = Math.max(30, Math.min(120, Math.round(m / 10) * 10));
    K.setPlan(mSel, planR);
    smalls[1]!.person.setK(K.kOf(mSel));
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '번갈아 내려오기', hint: '두 사람의 빠르기를 비교해 보세요. 한쪽 줄이 내려가면 반대쪽 빈 벨트가 어디로 가나요?', view: views[0]! },
      { id: 'gears', label: '기어로 빨리 돌리기', hint: '파란 줄 바퀴와 초록 태양 기어를 비교하세요. 태양 기어가 세 배 빠르고 반대쪽으로 돌아요.', view: views[1]! },
      { id: 'brake', label: '비비는 조각', hint: '초록 회전 틀은 기어 때문에 줄과 반대쪽으로 세 배 빨리 돌아요(앞 단계). 빨라지면 주황 조각이 바깥 통에 닿아요. 닿아서 비벼질 때만 주황빛이 생기는지 보세요.', view: views[2]! },
      { id: 'force', label: '벌어지는 까닭', hint: '회전 틀과 함께 돌며 본 그림이에요. 실제 통은 멈춰 있어요. 조각과 세 힘의 방향을 보세요.', view: views[3]! }
    ],
    setStage,
    controls: [{ id: 'weight', label: '몸무게', min: 30, max: 120, step: 10, value: K.M_AUTO, unit: 'kg' }],
    presets: [
      { label: '가볍게', values: { weight: 40 } },
      { label: '처음 값', values: { weight: 80 } },
      { label: '무겁게', values: { weight: 120 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'weight') return;
      manual = true;
      setM(value);
      apply();
    },
    resetControls(): void {
      manual = false;
      setM(K.M_AUTO);
      apply();
    },
    isManual: () => manual,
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
