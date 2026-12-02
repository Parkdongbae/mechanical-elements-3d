// 004 압력솥의 압력 추 — 증기가 구멍에서 추를 미는 힘이 추의 무게보다 커지면 추가 들려 증기가 나가고, 압력이 낮아지면 다시 내려앉는다.
// 설계표 docs/modern100-sheets/004.md · 식은 kit/k004.ts(모두 시각 t 만의 닫힌 식, 주기 12 초).
// 솥의 축 = 세계 y 축. 회전체는 앞(+z)·뒤(−z) 반쪽으로 만든다: lathe 의 phiStart 뒤쪽 반 +π/2, 앞쪽 반 −π/2 (길이 π).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, rotArrow, setMM, tag } from '../../mm507/kit';
import { brass, castIron, darkSteel, glow, paint, plastic } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k004';
import { DEG, boxGeo, cylGeo, named, rboxGeo, splitZ } from '../kit/k001b';

const PI = Math.PI;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const CUT = 0xf2c79b;

// ── 윤곽(반지름, 높이) — 설계표 「부품과 치수」 ──
const POT: V2[] = [[0, 0.62], [0.94, 0.62], [1.0, 0.68], [1.0, 1.62], [0.95, 1.62], [0.95, 0.74], [0.9, 0.69], [0, 0.69]];
const LID: V2[] = [[0.05, 1.93], [0.4, 1.91], [0.8, 1.83], [0.94, 1.66], [1.09, 1.66], [1.09, 1.5], [1.15, 1.5], [1.15, 1.72], [1.06, 1.74], [0.84, 1.89], [0.42, 1.965], [0.05, 1.985]];
const WEIGHT: V2[] = [[0, -0.04], [0.0875, 0.06], [0.115, 0.06], [0.115, -0.18], [0.25, -0.18], [0.27, -0.16], [0.27, 0.28], [0.23, 0.32], [0.1, 0.32], [0.1, 0.44], [0.08, 0.5], [0, 0.5]];
const WATER: V2[] = [[0, 0.691], [0.9, 0.691], [0.945, 0.745], [0.945, 1.2], [0, 1.2]];
const GASKET = tubeProfile(0.953, 1.0, 1.618, 1.662, 0.004);
const PIPES: V2[][] = [tubeProfile(0.035, 0.075, 1.87, 2.3, 0.003), tubeProfile(0.073, 0.13, 1.975, 2.05, 0.004), tubeProfile(0.073, 0.11, 1.87, 1.932, 0.003)];

const whole = (p: V2[], segs = 96): THREE.BufferGeometry => lathe(p, segs, 0, PI * 2);
/** 뒤(−z) 반쪽 = phi π/2 ~ 3π/2, 앞(+z) 반쪽 = −π/2 ~ π/2 */
const backHalf = (p: V2[], segs = 48): THREE.BufferGeometry => lathe(p, segs, PI / 2, PI);

/** 윤곽과 좌우로 뒤집은 윤곽을 z 에 놓은 잘린 면 */
function capOf(p: V2[], z: number): THREE.BufferGeometry {
  const r = new THREE.ShapeGeometry(shapeFrom(p));
  const l = new THREE.ShapeGeometry(shapeFrom(p.map(([a, b]) => [-a, b] as V2)));
  const g = merge([r, l]);
  g.translate(0, 0, z);
  return g;
}
/** 직사각 잘린 면들([x0, x1, y0, y1] 과 좌우로 뒤집은 것) */
function rectCap(rects: [number, number, number, number][], z: number, mirror: boolean): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  for (const [x0, x1, y0, y1] of rects) {
    gs.push(new THREE.ShapeGeometry(shapeFrom([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])));
    if (mirror) gs.push(new THREE.ShapeGeometry(shapeFrom([[-x1, y0], [-x0, y0], [-x0, y1], [-x1, y1]])));
  }
  const g = merge(gs);
  g.translate(0, 0, z);
  return g;
}
/** 위에서 본 부채꼴 고리 입체(방향각 ψ: x = r cos ψ, z = r sin ψ) */
function sectorGeo(r0: number, r1: number, y0: number, y1: number, aDeg: number, bDeg: number): THREE.BufferGeometry {
  const geo = extrude(annularSector(r0, r1, -bDeg * DEG, -aDeg * DEG), y1 - y0, 0.002, Math.max(4, Math.ceil((bDeg - aDeg) / 3)));
  geo.rotateX(-PI / 2);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}
const sectors = (r0: number, r1: number, y0: number, y1: number, halfDeg: number): THREE.BufferGeometry =>
  merge([0, 60, 120, 180, 240, 300].map((c) => sectorGeo(r0, r1, y0, y1, c - halfDeg, c + halfDeg)));

function dots(name: string, n: number, geo: THREE.BufferGeometry, mat: THREE.Material): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.name = name;
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  m.userData.noAO = true; // 작은 점 둘레가 어두워지지 않게
  setMM(m, { kind: 'flow' });
  return m;
}

export default function buildD004(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.2, 3.2));

  const doubled = <T extends THREE.Material>(m: T): T => {
    m.side = THREE.DoubleSide;
    return m;
  };
  const put = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string, shadow = true): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    m.castShadow = shadow;
    parent.add(m);
    return m;
  };
  const capMat = (): THREE.MeshStandardMaterial => doubled(paint(CUT, { roughness: 0.6, metalness: 0 }) as unknown as THREE.MeshStandardMaterial);

  // ───────────── 고정된 것: 화덕·손잡이·버너·불·받침살 ─────────────
  const fixed = new THREE.Group();
  fixed.name = 'fixed';
  g.add(fixed);
  put(fixed, rboxGeo(-1.2, 1.2, 0.18, 0.34, -1.05, 1.05, 0.06, 0.008), paint(0x3d4c59, { metalness: 0.2 }), 'stove');
  put(fixed, cylGeo('y', 0.3, 0.338, 0.42, 0, 0, 48), darkSteel(), 'burner');

  // 불 조절 손잡이(축 z, 중심 (0.70, 0.26)) — 앞면의 빨간 줄이 센불에서는 위, 약불에서는 왼쪽(반시계 90°)
  const knob = new THREE.Group();
  knob.name = 'knob';
  knob.position.set(0.7, 0.26, 0);
  fixed.add(knob);
  put(knob, cylGeo('z', 0.065, 1.048, 1.13, 0, 0, 32), plastic(0xf4f6f8, { grain: false }), 'knobBody');
  put(knob, boxGeo(-0.007, 0.007, 0.0, 0.058, 1.1295, 1.134), plastic(0xd8362f, { grain: false }), 'knobMark', false);

  // 가스 불(원뿔 14개, 지름 0.26 의 둘레) — 묶음 scale.y = fl
  const flames = new THREE.Group();
  flames.name = 'flames';
  flames.position.y = 0.418;
  fixed.add(flames);
  {
    const outer: THREE.BufferGeometry[] = [];
    const inner: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * PI * 2;
      const c = new THREE.ConeGeometry(0.035, 0.15, 12);
      c.translate(0.26 * Math.cos(a), 0.075, 0.26 * Math.sin(a));
      outer.push(c);
      const d = new THREE.ConeGeometry(0.018, 0.09, 10);
      d.translate(0.26 * Math.cos(a), 0.045, 0.26 * Math.sin(a));
      inner.push(d);
    }
    const fo = put(flames, merge(outer), glow(0x3a8bff, 0.9), 'flameOuter', false);
    const fi = put(flames, merge(inner), glow(0xffd34a, 1.1), 'flameInner', false);
    setMM(fo, { kind: 'flow' });
    setMM(fi, { kind: 'flow' });
  }

  // 받침살 네 개(β 45°·135°·225°·315°) + 다리
  {
    const gs: THREE.BufferGeometry[] = [];
    for (const b of [45, 135, 225, 315]) {
      const blade = boxGeo(0.34, 1.02, 0.56, 0.62, -0.025, 0.025);
      blade.rotateY(b * DEG);
      const leg = boxGeo(0.94, 1.02, 0.338, 0.562, -0.025, 0.025);
      leg.rotateY(b * DEG);
      gs.push(blade, leg);
    }
    put(fixed, merge(gs), castIron(), 'grate');
  }

  // 불 조절 돌림 화살표(손잡이 앞 z 1.16): 줄임(반시계)은 x 7.5~8.1, 키움(시계)은 10.8~11.4 에서만
  const arrDown = rotArrow(0.11, true);
  const arrUp = rotArrow(0.11, false);
  arrDown.name = 'knobArrowDown';
  arrUp.name = 'knobArrowUp';
  for (const a of [arrDown, arrUp]) {
    a.position.set(0.7, 0.26, 1.16);
    a.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh === true) {
        const mt = m.material as THREE.Material;
        mt.depthTest = false;
        mt.depthWrite = false;
        m.renderOrder = 20;
        m.castShadow = false;
      }
    });
    a.visible = false;
    g.add(a);
  }

  // 비상 안전 밸브(초록, 온전한 것 하나) — 뚜껑에 0.03 묻힘
  {
    const cyl = cylGeo('y', 0.09, 1.89, 2.06, 0.55, -0.3, 40);
    const dome = new THREE.SphereGeometry(0.07, 28, 10, 0, PI * 2, 0, PI / 2);
    dome.translate(0.55, 2.058, -0.3);
    put(g, merge([cyl, dome]), paint(0x2fae5a, { metalness: 0.1 }), 'safetyValve');
  }

  // ───────────── 0 단계(겉모습): 온전한 솥·뚜껑 ─────────────
  const look = new THREE.Group();
  look.name = 'lookGroup';
  g.add(look);
  const potMat = (): THREE.MeshPhysicalMaterial => paint(0xb9c3ca, { metalness: 0.6 });
  const lidMat = (): THREE.MeshPhysicalMaterial => paint(0x8fa3b3);
  const blackMat = (): THREE.MeshStandardMaterial => plastic(0x23262b);
  put(look, whole(POT), potMat(), 'potNear');
  put(look, sectors(0.995, 1.08, 1.56, 1.62, 18), potMat(), 'potTabsW');
  const handlesWhole = merge([1, -1].map((sg) => (sg > 0 ? rboxGeo(0.99, 1.5, 1.3, 1.42, -0.14, 0.14, 0.05, 0.01) : rboxGeo(-1.5, -0.99, 1.3, 1.42, -0.14, 0.14, 0.05, 0.01))));
  put(look, handlesWhole, blackMat(), 'potHandlesW');
  put(look, whole(GASKET), plastic(0x1f9d8a, { grain: false }), 'gasketW');
  put(look, whole(LID), lidMat(), 'lidNear');
  put(look, sectors(1.02, 1.095, 1.505, 1.557, 14), lidMat(), 'lidLugsW');
  put(look, merge(PIPES.map((p) => whole(p, 64))), brass(), 'ventPipeW');

  // ───────────── 1·2 단계(속 보기): 뒤쪽 반 + 잘린 면 ─────────────
  const cut = new THREE.Group();
  cut.name = 'cutGroup';
  g.add(cut);
  put(cut, backHalf(POT), doubled(potMat()), 'potCut');
  put(cut, capOf(POT, 0.001), capMat(), 'potCap', false);
  const tabsFar = splitZ(sectors(0.995, 1.08, 1.56, 1.62, 18));
  tabsFar.near?.dispose();
  put(cut, tabsFar.far!, doubled(potMat()), 'potTabsFar');
  const handlesFar = splitZ(handlesWhole);
  handlesFar.near?.dispose();
  put(cut, handlesFar.far!, doubled(blackMat()), 'potHandlesFar');
  put(cut, rectCap([[0.99, 1.5, 1.3, 1.42]], 0.001, true), capMat(), 'handleCap', false);
  put(cut, rectCap([[0.995, 1.08, 1.56, 1.62]], 0.001, true), capMat(), 'tabCap', false);
  put(cut, backHalf(GASKET), doubled(plastic(0x1f9d8a, { grain: false })), 'gasketFar');
  put(cut, rectCap([[0.953, 1.0, 1.618, 1.662]], 0.001, true), doubled(plastic(0x3cc4b0, { grain: false })), 'gasketCap', false);
  put(cut, backHalf(LID), doubled(lidMat()), 'lidCut');
  put(cut, capOf(LID, 0.001), capMat(), 'lidCap', false);
  const lugsFar = splitZ(sectors(1.02, 1.095, 1.505, 1.557, 14));
  lugsFar.near?.dispose();
  put(cut, lugsFar.far!, doubled(lidMat()), 'lidLugsFar');
  put(cut, rectCap([[1.02, 1.095, 1.505, 1.557]], 0.001, true), capMat(), 'lugCap', false);
  put(cut, merge(PIPES.map((p) => backHalf(p, 32))), doubled(brass()), 'ventPipeFar');
  put(cut, rectCap([[0.035, 0.075, 1.87, 2.3], [0.073, 0.13, 1.975, 2.05], [0.073, 0.11, 1.87, 1.932]], 0.002, true), capMat(), 'ventPipeCut', false);

  // 물(뒤쪽 반 원기둥 + 앞의 평평한 면) — 1·2 단계
  const waterG = new THREE.Group();
  waterG.name = 'waterGroup';
  g.add(waterG);
  {
    const wm = (): THREE.MeshStandardMaterial => {
      const m = new THREE.MeshStandardMaterial({ color: 0x4aa3e0, roughness: 0.3, metalness: 0, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
      return m;
    };
    const back = put(waterG, backHalf(WATER), wm(), 'waterBack', false);
    const faceShape = shapeFrom([[-0.9, 0.691], [0.9, 0.691], [0.945, 0.745], [0.945, 1.2], [-0.945, 1.2], [-0.945, 0.745]]);
    const fg = new THREE.ShapeGeometry(faceShape);
    fg.translate(0, 0, 0.0);
    const face = put(waterG, fg, wm(), 'waterFront', false);
    setMM(back, { kind: 'flow' });
    setMM(face, { kind: 'flow' });
  }

  // ───────────── 압력 추(묶음 위치 (0, 2.30 + h, 0), 기울기 = rotation.z) ─────────────
  const weightG = new THREE.Group();
  weightG.name = 'weightGroup';
  g.add(weightG);
  const wMat = (): THREE.MeshPhysicalMaterial => paint(0x4b5866, { metalness: 0.5 });
  const weightWhole = put(weightG, whole(WEIGHT, 64), wMat(), 'weightNear');
  const weightCutG = new THREE.Group();
  weightCutG.name = 'weightCutGroup';
  weightG.add(weightCutG);
  put(weightCutG, backHalf(WEIGHT, 32), doubled(wMat()), 'weightCut');
  put(weightCutG, capOf(WEIGHT, 0.001), doubled(paint(0x8194a6, { roughness: 0.6, metalness: 0 }) as unknown as THREE.MeshStandardMaterial), 'weightCap', false); // 움직이는 추는 제 색(강철)으로: 살구색이면 주황 화살표가 묻힌다

  // ───────────── 점과 화살표(모두 시각만의 식) ─────────────
  const tmpMat = new THREE.Matrix4();
  const tmpP = new THREE.Vector3();
  const tmpS = new THREE.Vector3();
  const qI = new THREE.Quaternion();
  const setDot = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, s: number): void => {
    const k = Math.max(1e-5, s);
    tmpP.set(x, y, z);
    tmpS.set(k, k, k);
    tmpMat.compose(tmpP, qI, tmpS);
    im.setMatrixAt(i, tmpMat);
  };
  const unitSphere = new THREE.SphereGeometry(1, 12, 8);
  const NB = 26;
  const NS = 60;
  const NV = 24;
  const bubbles = dots('bubbles', NB, unitSphere, glow(0xffffff, 0.55));
  const steamIn = dots('steamIn', NS, unitSphere, glow(0xffffff, 1.0));
  const steamVent = dots('steamVent', NV, unitSphere, glow(0xffffff, 1.4));
  const outMat = new THREE.MeshStandardMaterial({ color: 0x8fb4d0, roughness: 0.9, metalness: 0, transparent: true, opacity: 0.8, depthWrite: false });
  const outCount = 5 * 14;
  const steamOut = dots('steamOut', outCount * 2, unitSphere, outMat); // 앞 70 = 자동 식, 뒤 70 = 조작 중 나온 김
  for (const m of [bubbles, steamIn, steamVent, steamOut]) g.add(m);
  const outT: number[] = [];
  const outPsi: number[] = [];
  for (let j = 0; j < 5; j++) {
    for (let m = 0; m < 14; m++) {
      outT.push(3 + 0.9 * j + 0.9 * (0.275 + (0.5 * m) / 13));
      outPsi.push((137.5 * m + 70 * j) * DEG);
    }
  }

  // 힘 화살표(2 단계): 높이 (2.30 + h)만 따라가고 기울지 않는 묶음. 깊이 검사를 끄고 나중에 그린다
  const forceG = new THREE.Group();
  forceG.name = 'forceGroup';
  g.add(forceG);
  const makeForce = (color: number, name: string): { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh } => {
    const grp = new THREE.Group();
    grp.name = name;
    const m = glow(color, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    const sg = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
    sg.translate(0, 0.5, 0);
    const hg = new THREE.ConeGeometry(0.036, 0.08, 16);
    hg.translate(0, 0.04, 0);
    const shaft = mesh(sg, m);
    const head = mesh(hg, m);
    shaft.castShadow = head.castShadow = false;
    shaft.renderOrder = head.renderOrder = 20;
    grp.add(shaft, head);
    grp.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(grp, { kind: 'arrow' });
    return { grp, shaft, head };
  };
  const fSteam = makeForce(ORANGE, 'forceSteam');
  fSteam.grp.position.set(0, 0, 0.06);
  forceG.add(fSteam.grp);
  const fWeightOuter = new THREE.Group(); // 아래로 가리키게 뒤집는 겉 묶음(로컬 (0.17, 0.10))
  fWeightOuter.name = 'forceWeight';
  fWeightOuter.position.set(0.17, 0.1, 0.06);
  fWeightOuter.rotation.z = PI;
  const fWeight = makeForce(BLUE, 'forceWeightArrow');
  fWeightOuter.add(fWeight.grp);
  setMM(fWeightOuter, { kind: 'arrow' });
  forceG.add(fWeightOuter);
  const F_LEN = 0.42;
  const HEAD = 0.08;
  fWeight.shaft.scale.y = F_LEN - HEAD;
  fWeight.head.position.y = F_LEN - HEAD;

  // ───────────── 이름표(부모 그룹으로 켜고 끈다) ─────────────
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const liftTags = new THREE.Group(); // 높이 h 만 따라가는 이름표 묶음(추·두 힘)
  liftTags.name = 'liftTags';
  g.add(liftTags);
  const TAG_TEXT: Record<string, string> = {
    weight: '압력 추',
    ventA: '증기 구멍 관',
    ventB: '증기 구멍',
    valve: '비상 안전 밸브',
    lid: '잠긴 뚜껑',
    pot: '솥',
    gasket: '고무 패킹',
    burner: '가스 불',
    forceS: '증기가 미는 힘',
    forceW: '추의 무게'
  };
  const LIFT_KEYS = ['weight', 'forceS', 'forceW'];
  const tagWrap: Record<string, THREE.Group> = {};
  const tagSprite: Record<string, THREE.Sprite> = {};
  for (const k of Object.keys(TAG_TEXT)) {
    const w = new THREE.Group();
    w.name = `tagWrap_${k}`;
    const sp = tag(TAG_TEXT[k]!, new THREE.Vector3(0, 0, 0));
    w.add(leaderTo(sp, 'potNear'));
    (LIFT_KEYS.includes(k) ? liftTags : tagRoot).add(w);
    tagWrap[k] = w;
    tagSprite[k] = sp;
  }
  type TagPos = [number, number, number, string];
  const STAGE_TAGS: Record<string, TagPos>[] = [
    { weight: [-0.75, 2.6, 0.2, 'weightNear'], valve: [1.15, 2.4, -0.2, 'safetyValve'], lid: [-1.25, 2.05, 0.4, 'lidNear'], pot: [1.25, 1.0, 0.75, 'potNear'] },
    {
      weight: [-0.75, 2.68, 0.1, 'weightCut'],
      ventA: [-0.85, 2.3, 0.1, 'ventPipeFar'],
      valve: [1.1, 2.3, 0, 'safetyValve'],
      gasket: [1.45, 1.75, 0.1, 'gasketFar'],
      pot: [-1.45, 1.0, 0.1, 'potCut'],
      burner: [1.15, 0.5, 0.5, 'burner']
    },
    { weight: [-0.46, 2.7, 0.05, 'weightCut'], ventB: [-0.45, 2.2, 0.05, 'ventPipeCut'], forceS: [-0.37, 2.5, 0.05, 'forceSteam'], forceW: [0.5, 2.35, 0.05, 'forceWeight'] }
  ];
  const TAG_SCALE = [0.7, 0.6, 0.36];

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const S = K.newState();
  const A = K.newState(); // 자동 식의 값

  // ───────────── 조작(2026-12-02): 불 세기 ─────────────
  // 불(fl = 조작값/100)이 증기가 생기는 빠르기를 정한다: 압력비 f 는 (1.6·fl) 쪽으로 오르내리고(올라갈 때 τ 3 초, 내려갈 때 5 초),
  // f ≥ 1(증기가 미는 힘 ≥ 추의 무게)이면 추가 들려 증기가 나가고 f 가 줄어든다. 추는 f ≤ 0.95 가 되어야 다시 내려앉는다.
  const F_TOP = 1.6;
  const TAU_UP = 3;
  const TAU_DN = 5;
  const K_VENT = 1.2;
  const T_LIFT = 0.08;
  const ctl = { fire: 100 };
  let manual = false;
  let fM = 0.62;
  let hM = 0;
  let openM = false;
  let phT = 0;
  let EM = 0;
  let eShift = 0;
  let emitAcc = 0;
  let emitCnt = 0;
  let bc = 0; // 이음용 시계(재생 속도와 상관없이 흐름)
  let bT0 = -1e9;
  let bDur = 0.4;
  const off = { f: 0, h: 0, tilt: 0, fl: 1 };
  const born = new Float64Array(outCount).fill(-1e9);
  const psiM = new Float64Array(outCount);
  type NowPhase = K.Phase | 'off';
  let nowPhase: NowPhase = 'seal';
  const wBlend = (): number => (bc - bT0 < bDur ? 1 - K.C(K.clamp((bc - bT0) / bDur)) : 0);
  const manPhase = (): NowPhase => {
    const fl = ctl.fire / 100;
    if (hM > 0.0005) return fM >= 1 ? 'rise' : 'fall';
    if (fM < F_TOP * fl - 0.003) return fM > 0.9 ? 'gapBefore' : 'seal';
    return fl <= 0.001 ? 'off' : 'low';
  };
  /** 지금 보이는 값 S(자동 또는 조작 + 되돌아올 때의 이음) */
  const pose = (): void => {
    K.state(tm, A);
    S.x = A.x;
    if (manual) {
      S.f = fM;
      S.h = hM;
      S.tilt = ((3 * (hM / K.H_MAX) * Math.sin(phT)) * PI) / 180;
      S.fl = ctl.fire / 100;
      S.E = EM + eShift;
      nowPhase = manPhase();
    } else {
      const w = wBlend();
      S.f = A.f + (off.f - A.f) * w;
      S.h = A.h + (off.h - A.h) * w;
      S.tilt = A.tilt + (off.tilt - A.tilt) * w;
      S.fl = A.fl + (off.fl - A.fl) * w;
      S.E = A.E + eShift;
      nowPhase = A.phase;
    }
  };
  /** 한 걸음: 위의 식으로 압력·추·나간 김을 이어 간다(시각과 조작 이력만으로 정해짐) */
  const stepPhys = (t0: number, dt: number): void => {
    const n = Math.min(600, Math.max(1, Math.ceil(dt * 240)));
    const hs = dt / n;
    const feq = F_TOP * (ctl.fire / 100);
    for (let i = 0; i < n; i++) {
      const ts = t0 + (i + 1) * hs;
      if (fM >= 1) openM = true;
      else if (fM <= 0.95) openM = false;
      const ht = openM ? K.H_MAX : 0;
      hM += (ht - hM) * (1 - Math.exp(-hs / T_LIFT));
      if (!openM && hM < 1e-4) hM = 0;
      const hn = hM / K.H_MAX;
      fM += ((feq - fM) / (feq > fM ? TAU_UP : TAU_DN) - K_VENT * hn * fM) * hs;
      fM = K.clamp(fM, 0, 1.08);
      EM += 3 * hn * hs;
      if (hn > 0.01) phT += (hs * 4 * PI) / 0.745;
      emitAcc += 30 * hn * hs;
      while (emitAcc >= 1) {
        emitAcc -= 1;
        const idx = emitCnt % outCount;
        born[idx] = ts;
        psiM[idx] = 137.5 * DEG * emitCnt;
        emitCnt++;
      }
    }
  };

  const setStage = (i: number): void => {
    const s = Math.max(0, Math.min(2, Math.round(i)));
    stage = s;
    look.visible = s === 0;
    cut.visible = s >= 1;
    waterG.visible = s >= 1;
    weightWhole.visible = s === 0;
    weightCutG.visible = s >= 1;
    forceG.visible = s === 2;
    bubbles.visible = steamIn.visible = steamVent.visible = s >= 1;
    const cfg = STAGE_TAGS[s]!;
    for (const k of Object.keys(tagWrap)) {
      const p = cfg[k];
      tagWrap[k]!.visible = p !== undefined;
      if (p === undefined) continue;
      tagWrap[k]!.position.set(p[0], p[1], p[2]);
      tagWrap[k]!.scale.set(TAG_SCALE[s]!, TAG_SCALE[s]!, 1);
      tagSprite[k]!.userData.leaderTarget = p[3];
    }
    apply();
  };

  /** 나간 김 한 점(나이 Ag 초, 방향 psi, 크기 배율 wt) */
  const placeOut = (idx: number, Ag: number, psi: number, wt: number): void => {
    if (Ag < 0 || Ag > 1.3 || wt <= 0.001) {
      setDot(steamOut, idx, 0, 0, 0, 0);
      return;
    }
    const dist = 0.3 + 0.45 * (Ag / 1.3);
    const sz = (0.026 + 0.04 * (Ag / 1.3)) * Math.min(1, Ag / 0.1, (1.3 - Ag) / 0.5) * wt;
    const zz = -dist * Math.sin(psi);
    setDot(steamOut, idx, dist * Math.cos(psi), 2.085 + 0.55 * Math.pow(Ag, 1.3), stage === 0 ? zz : -Math.abs(zz), sz);
  };

  const apply = (): void => {
    pose();
    const { x, f, h, fl } = S;
    weightG.position.set(0, 2.3 + h, 0);
    weightG.rotation.z = S.tilt;
    liftTags.position.y = h;
    forceG.position.y = 2.3 + h;
    knob.rotation.z = ((PI / 2) * (1 - fl)) / 0.65;
    flames.scale.y = Math.max(0.001, fl);
    arrDown.visible = stage < 2 && !manual && x >= 7.5 && x < 8.1;
    arrUp.visible = stage < 2 && !manual && x >= 10.8 && x < 11.4;

    // 힘 화살표: 길이 = 0.42 × 힘 비(위로 주황), 파랑은 늘 0.42
    const L = F_LEN * f;
    fSteam.shaft.scale.y = Math.max(0.001, L - HEAD);
    fSteam.head.position.y = L - HEAD;

    // 나간 김(모든 단계)
    // 앞 70 = 자동 식(조작 중에는 줄어 사라지고, 돌아오면 다시 커짐), 뒤 70 = 조작 중 추가 들릴 때 나온 김(나이 = tm − 나온 때)
    const wb = wBlend();
    const wAuto = manual ? wb : 1 - wb;
    const wMan = manual ? 1 : wb;
    for (let i = 0; i < outCount; i++) {
      const Ag = (((tm - outT[i]!) % K.T) + K.T) % K.T;
      placeOut(i, Ag, outPsi[i]!, wAuto);
      placeOut(outCount + i, tm - born[i]!, psiM[i]!, wMan);
    }
    steamOut.instanceMatrix.needsUpdate = true;
    if (stage === 0) return;

    // 거품(물 속, 1·2 단계)
    for (let k = 0; k < NB; k++) {
      const q = K.frac(tm / 1.5 + k / NB);
      const fade = Math.min(1, q / 0.1, (1 - q) / 0.1);
      setDot(bubbles, k, -0.85 + 1.7 * K.hash1(k), 0.71 + 0.47 * q, 0.012, (0.016 + 0.014 * q) * fl * fade);
    }
    bubbles.instanceMatrix.needsUpdate = true;
    // 솥 속 증기 방울: 많을수록 압력이 높다
    const n = 14 + 46 * K.clamp((f - 0.62) / 0.44);
    for (let k = 0; k < NS; k++) {
      const h1 = K.hash1(k);
      const h2 = K.hash2(k);
      const h3 = K.hash3(k);
      const R = 0.78 * Math.sqrt(h1);
      const psi = PI * h2;
      setDot(
        steamIn,
        k,
        R * Math.cos(psi) + 0.02 * Math.sin(2 * PI * (tm / 3 + h3)),
        1.26 + 0.5 * h3 + 0.02 * Math.sin(2 * PI * (tm / 4 + h1)),
        -R * Math.sin(psi) - 0.03,
        0.018 * K.clamp(n - k)
      );
    }
    steamIn.instanceMatrix.needsUpdate = true;
    // 구멍을 지나는 증기: E 가 멈추면 그 자리에 멈춘다. 원뿔이 막는 자리(VENT_SEAL)보다 바깥의 점은 틈이 열린 정도(h)만큼만 보인다
    const gate = K.clamp(h / 0.012);
    const xy: [number, number] = [0, 0];
    for (let k = 0; k < NV; k++) {
      const q = K.frac(0.4 * S.E + k / NV);
      K.ventAt(q, k % 2 === 0 ? 1 : -1, xy);
      const w = K.clamp((q - K.VENT_SEAL) / 0.012);
      const open = 1 + (gate - 1) * w;
      setDot(steamVent, k, xy[0], xy[1], 0, 0.011 * Math.min(1, q / 0.06, (1 - q) / 0.08) * open);
    }
    steamVent.instanceMatrix.needsUpdate = true;
  };

  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const p = K.pressure(S.f);
    out.push({ label: '솥 안 압력', value: `바깥보다 약 ${Math.round(p)}kPa 높음` });
    out.push({ label: '물이 끓는 온도', value: `약 ${Math.round(K.boilTemp(p))}℃` });
    if (stage === 2) {
      out.push({ label: '증기가 미는 힘', value: `약 ${(K.F_WEIGHT * S.f).toFixed(2)}N` });
      out.push({ label: '추의 무게', value: '약 0.98N(추 100g)' });
    }
    let now: string;
    if (nowPhase === 'rise') now = '증기가 미는 힘이 추의 무게보다 커요: 추가 들려요';
    else if (nowPhase === 'fall') now = '증기가 나가 압력이 낮아졌어요: 추가 내려앉아요';
    else if (nowPhase === 'gapBefore') now = '추가 닫혀 압력이 다시 올라가요';
    else if (nowPhase === 'gapAfter') now = '추가 구멍을 막았어요';
    else if (nowPhase === 'off') now = '불이 꺼져 압력이 천천히 내려가요';
    else if (nowPhase === 'low') now = '불이 약해 압력이 내려가요';
    else now = '추가 막고 있어 압력이 올라가요';
    out.push({ label: '지금', value: now });
    if (manual) {
      out.push({ label: '불', value: ctl.fire <= 0 ? '꺼짐' : `${Math.round(ctl.fire)}%` });
    } else if (stage < 2) {
      const x = S.x;
      const fire = x >= 7.5 && x < 8.1 ? '센불에서 약불로 줄이는 중' : x >= 8.1 && x < 10.8 ? '약불' : x >= 10.8 && x < 11.4 ? '약불에서 센불로 키우는 중' : '센불';
      out.push({ label: '불', value: fire });
    }
    out.push({
      label: '원리',
      value:
        stage === 1
          ? '솥 속의 압력이 높으면 물은 100℃보다 높은 온도에서 끓어요. 더 뜨거운 물과 증기로 익혀서 음식이 빨리 익어요'
          : '증기가 미는 힘은 (바깥보다 높은 압력) × (구멍의 넓이)예요. 이 힘이 추의 무게보다 커지면 추가 들려 증기가 나가고, 압력이 낮아지면 추가 다시 막아요'
    });
    out.push({ label: '메모', value: '안전: 요리할 때 추를 건드리지 마세요. 압력이 다 빠지기 전에는 뚜껑을 열면 안 돼요. 증기에 크게 델 수 있으니 실제 압력솥은 어른이 설명서대로 쓰세요' });
    if (manual) out.push({ label: '메모', value: '불이 세면 증기가 빨리 생겨 추가 더 자주 들썩이고, 불이 약하면 압력이 낮아 추가 들리지 않아요. 불은 가스레인지 손잡이로 조절해요.' });
    out.push({ label: '메모', value: '증기 구멍이 막힐 때를 대비해 압력솥에는 비상 안전 밸브 같은 장치가 따로 있어요. 종류는 제품마다 달라요' });
    out.push({
      label: '메모',
      value:
        (stage === 2 ? '파란 화살표는 겹치지 않게 옆으로 옮겨 그렸어요. ' : '') +
        '추와 구멍, 추가 들리는 높이, 압력의 변화를 실제보다 크게, 시간은 빠르게 그렸어요. 추 100g과 구멍 지름 4mm는 계산하려고 고른 값이에요. 나간 김은 잘 보이게 푸른색으로 칠했고, 실제 흰 김은 증기가 식어서 생긴 작은 물방울이에요'
    });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '추가 언제 들썩이고 언제 가만히 있는지 보세요. 들썩일 때마다 김이 나와요.', view: { pos: [1.2, 2.5, 5.0], target: [0, 1.3, 0] } },
      { id: 'inside', label: '속 보기', hint: '솥 속 증기 방울이 많아질수록 압력이 높아요. 불을 줄이면 추가 어떻게 되나요?', view: { pos: [0.2, 2.05, 5.0], target: [0.1, 1.42, 0] } },
      { id: 'force', label: '두 힘', hint: '주황 화살표는 증기가 미는 힘, 파란 화살표는 추의 무게예요. 어느 쪽이 더 길 때 추가 들리나요?', view: { pos: [0.02, 2.5, 1.55], target: [0.02, 2.39, 0] } }
    ],
    setStage,
    controls: [{ id: 'fire', label: '불', min: 0, max: 100, step: 1, value: 100, unit: '%' }],
    presets: [
      { label: '끔', values: { fire: 0 } },
      { label: '약불', values: { fire: 35 } },
      { label: '센불', values: { fire: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'fire') return;
      const val = Math.max(0, Math.min(100, v));
      if (!manual) {
        // 자동에서 넘어오는 순간: 지금 보이는 압력·추·나간 김에서 그대로 이어 간다
        pose();
        fM = S.f;
        hM = S.h;
        openM = (S.h > 0.001 && S.f > 0.95) || S.f >= 1;
        phT = Math.asin(K.clamp(S.h > 1e-4 ? S.tilt / (((3 * (S.h / K.H_MAX)) * PI) / 180) : 0, -1, 1));
        EM = 0;
        eShift = S.E;
        emitAcc = 0;
        emitCnt = 0;
        born.fill(-1e9);
        manual = true;
        bT0 = bc;
        bDur = 0.4;
      }
      ctl.fire = val;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      pose();
      off.f = S.f;
      off.h = S.h;
      off.tilt = S.tilt;
      off.fl = S.fl;
      const eNow = S.E;
      manual = false;
      ctl.fire = 100;
      K.state(tm, A);
      eShift = eNow - A.E;
      bT0 = bc;
      bDur = 0.5;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      bc += dt;
      const h = dt * speed;
      const t0 = tm;
      tm += h;
      if (manual && h > 0) stepPhys(t0, h);
      apply();
    },
    view: { pos: [1.2, 2.5, 5.0], target: [0, 1.3, 0] },
    dispose(): void {
      for (const o of [tagRoot, liftTags]) {
        o.traverse((c) => {
          const s = c as THREE.Sprite;
          if (s.isSprite === true) s.material.map?.dispose();
        });
      }
    }
  };
}
