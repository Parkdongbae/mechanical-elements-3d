// 013 샤프의 심 물림 — 집게가 심을 문 채 고리와 함께 앞으로 가고, 고리가 앞턱에 걸리면 집게만 더 나가 자기 탄성으로 벌어진다.
// 손을 떼면 끝 고무가 심을 붙잡고, 용수철이 벌어진 집게와 고리를 되돌려 고리가 뒤턱에 닿으면 집게가 조여져 조금 뒤쪽을 다시 문다.
// 설계표 docs/modern100-sheets/013.md · 식은 kit/k013.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 14 초).
// 1 단위 ≈ 5mm 로 키운 확대 모형(0 단계의 겉모습은 다른 크기). 음수 scale 은 쓰지 않는다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, markAnchor, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { lathe, merge, mesh, polygonFace, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k013';
import { boxGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const AXIS_Y = 1.35;
const CUT = 0xf2c79b;
const PURPLE = 0x7a4fd0;
const GREEN = 0x2fae5a;
const ORANGE = 0xf08c1e;
const RED = 0xe03a2e;

/** [x, r] 의 닫힌 단면을 x 축 둘레로 돌린 회전체. full=false 면 z ≤ 0 인 뒤쪽 절반 */
function rev(profile: readonly (readonly [number, number])[], full: boolean, segs = 48): THREE.BufferGeometry {
  const pts: V2[] = profile.map(([x, r]) => [r, x] as V2);
  const f = pts[0]!;
  const l = pts[pts.length - 1]!;
  if (f[0] !== l[0] || f[1] !== l[1]) pts.push([f[0], f[1]]);
  let area = 0;
  for (let i = 0; i < pts.length - 1; i++) area += pts[i]![0] * pts[i + 1]![1] - pts[i + 1]![0] * pts[i]![1];
  if (area < 0) pts.reverse(); // (r, y) 에서 반시계여야 바깥이 앞면
  const g = full ? lathe(pts, segs) : lathe(pts, Math.max(8, segs / 2), Math.PI / 2, Math.PI);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 절반 부품의 z = 0 잘린 면(윗쪽 y = +r, 아래쪽 y = −r). 법선 +z */
function cutGeos(profile: readonly (readonly [number, number])[]): THREE.BufferGeometry[] {
  const top = profile.map(([x, r]) => [x, r] as V2);
  const bot = profile.map(([x, r]) => [x, -r] as V2);
  return [polygonFace(top), polygonFace(bot)];
}

type Prof = readonly (readonly [number, number])[];
const tube = (x0: number, x1: number, r0: number, r1: number): Prof => [[x0, r0], [x1, r0], [x1, r1], [x0, r1]];

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(len: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sl = Math.max(0.01, len - 0.09);
  const sg = new THREE.CylinderGeometry(0.018, 0.018, sl, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.045, 0.09, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - 0.045, 0, 0);
  for (const g of [sg, hg]) {
    const m = mesh(g, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

// ───────────── 집게 한 갈래(휘는 모양) ─────────────
interface Jaw {
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  base: Float32Array;
  u: Float32Array;
  alpha: number;
  anchor: THREE.Mesh;
  /** 앵커 자리의 각과 축에서의 거리(이름표 지시선이 닿는, 카메라에 보이는 면 위의 점) */
  anchorPhi: number;
  anchorRho: number;
  last: number;
}

const NJ = 12;
const STATIONS: number[] = (() => {
  const a: number[] = [];
  for (let k = 0; k < 48; k++) a.push(Math.round(k * 0.02 * 1000) / 1000);
  a.push(K.JAW_L);
  return a;
})();

function buildJaw(alphaDeg: number, mat: THREE.Material, name: string, anchorDeltaDeg = 0, anchorRho = 0.3108): Jaw {
  const alpha = (alphaDeg * Math.PI) / 180;
  const half = (K.JAW_HALF_DEG * Math.PI) / 180;
  const phi = (j: number): number => alpha - half + ((2 * half) * j) / NJ;
  const pos: number[] = [];
  const us: number[] = [];
  const idx: number[] = [];
  const add = (xi: number, rho: number, ph: number): number => {
    pos.push(xi, rho * Math.sin(ph), rho * Math.cos(ph));
    us.push(xi / K.JAW_L);
    return pos.length / 3 - 1;
  };
  const ns = STATIONS.length;
  // 바깥, 안쪽(법선이 축 쪽)
  const outer: number[][] = [];
  const inner: number[][] = [];
  for (let i = 0; i < ns; i++) {
    const row: number[] = [];
    for (let j = 0; j <= NJ; j++) row.push(add(STATIONS[i]!, K.jawR(STATIONS[i]!), phi(j)));
    outer.push(row);
  }
  for (let i = 0; i < ns; i++) {
    const row: number[] = [];
    for (let j = 0; j <= NJ; j++) row.push(add(STATIONS[i]!, K.jawRin(STATIONS[i]!), phi(j)));
    inner.push(row);
  }
  for (let i = 0; i < ns - 1; i++) {
    for (let j = 0; j < NJ; j++) {
      const a = outer[i]![j]!, b = outer[i + 1]![j]!, c = outer[i + 1]![j + 1]!, d = outer[i]![j + 1]!;
      idx.push(a, b, c, a, c, d);
      const a2 = inner[i]![j]!, b2 = inner[i + 1]![j]!, c2 = inner[i + 1]![j + 1]!, d2 = inner[i]![j + 1]!;
      idx.push(a2, c2, b2, a2, d2, c2);
    }
  }
  // 두 옆면
  for (const end of [true, false]) {
    const ph = end ? phi(NJ) : phi(0);
    const inn: number[] = [];
    const out: number[] = [];
    for (let i = 0; i < ns; i++) {
      inn.push(add(STATIONS[i]!, K.jawRin(STATIONS[i]!), ph));
      out.push(add(STATIONS[i]!, K.jawR(STATIONS[i]!), ph));
    }
    for (let i = 0; i < ns - 1; i++) {
      if (end) idx.push(inn[i]!, out[i]!, out[i + 1]!, inn[i]!, out[i + 1]!, inn[i + 1]!);
      else idx.push(inn[i]!, out[i + 1]!, out[i]!, inn[i]!, inn[i + 1]!, out[i + 1]!);
    }
  }
  // 앞(+x)·뒤(−x) 끝면
  for (const front of [true, false]) {
    const xi = front ? K.JAW_L : 0;
    const rin = K.jawRin(xi);
    const rout = K.jawR(xi);
    const ri: number[] = [];
    const ro: number[] = [];
    for (let j = 0; j <= NJ; j++) {
      ri.push(add(xi, rin, phi(j)));
      ro.push(add(xi, rout, phi(j)));
    }
    for (let j = 0; j < NJ; j++) {
      if (front) idx.push(ri[j]!, ri[j + 1]!, ro[j + 1]!, ri[j]!, ro[j + 1]!, ro[j]!);
      else idx.push(ri[j]!, ro[j + 1]!, ri[j + 1]!, ri[j]!, ro[j]!, ro[j + 1]!);
    }
  }
  const base = new Float32Array(pos);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = named(new THREE.Mesh(geo, mat), name);
  m.castShadow = true;
  m.receiveShadow = true;
  m.frustumCulled = false;
  m.position.x = -1.02;
  // 이름표 지시선이 닿는 자리: 집게 앞쪽 바깥면의 한 점. 같은 휨만큼 움직이는 보이지 않는 아주 작은 삼각형
  const ag = new THREE.BufferGeometry();
  ag.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
  const am = new THREE.MeshBasicMaterial({ visible: false });
  const anchor = markAnchor(named(new THREE.Mesh(ag, am), name.replace('chuckJaw', 'jawAnchor')), [0, 0, 0]);
  anchor.castShadow = false;
  anchor.receiveShadow = false;
  anchor.frustumCulled = false;
  m.add(anchor);
  return { mesh: m, geo, base, u: new Float32Array(us), alpha, anchor, anchorPhi: alpha + (anchorDeltaDeg * Math.PI) / 180, anchorRho, last: -1 };
}

function updateJaw(j: Jaw, c: number): void {
  const w = K.jawW(c);
  if (Math.abs(w - j.last) < 1e-9) return;
  j.last = w;
  const pa = j.geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = pa.array as Float32Array;
  const sy = Math.sin(j.alpha);
  const cz = Math.cos(j.alpha);
  const n = j.u.length;
  for (let k = 0; k < n; k++) {
    const d = w * K.jawH(j.u[k]!);
    arr[3 * k] = j.base[3 * k]!;
    arr[3 * k + 1] = j.base[3 * k + 1]! + d * sy;
    arr[3 * k + 2] = j.base[3 * k + 2]! + d * cz;
  }
  pa.needsUpdate = true;
  j.geo.computeVertexNormals();
  // 앵커: 같은 휨만큼 움직인 바깥면의 점(앵커 각 anchorPhi 의 면 + 집게 전체가 움직인 만큼)
  const d85 = w * K.jawH(0.85 / K.JAW_L);
  j.anchor.position.set(0.85, j.anchorRho * Math.sin(j.anchorPhi) + d85 * sy, j.anchorRho * Math.cos(j.anchorPhi) + d85 * cz);
}

export default function buildD013(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 2.2));

  // ───────────── 재질 ─────────────
  const mBarrel = paint(0xb9d5e7);
  const mStop = paint(0xd9dee4);
  const mRubber = paint(0x3a3f46);
  const mPost = paint(0x4f6678);
  const mCut = paint(CUT, { roughness: 0.6 });
  const mCarrier = paint(0xe0705c);
  const mCap = paint(0xd8432f);
  const mJaw = paint(ORANGE);
  const mRing = paint(0x2f7fd8);
  const mRingCut = paint(0x9cc7f2, { roughness: 0.6 }); // 고리의 잘린 면(몸통의 살구색과 구별)
  const mLead = paint(0x2b3440);
  const mMark = paint(0xf2b619);
  const mSteel = steel();

  const lookG = new THREE.Group();
  lookG.name = 'look';
  const insideG = new THREE.Group();
  insideG.name = 'inside';
  g.add(lookG, insideG);

  // ═════════════ 속(1·2 단계) ═════════════
  insideG.add(
    named(
      mesh(
        merge([boxGeo(-1.15, -0.98, 0.18, 0.75, -0.15, 0), boxGeo(-0.2, -0.03, 0.18, 0.75, -0.15, 0)]),
        mPost
      ),
      'penPosts'
    )
  );
  const axis = new THREE.Group();
  axis.name = 'axis';
  axis.position.set(0, AXIS_Y, 0);
  insideG.add(axis);

  // ── 고정 부품(모두 절반) ──
  const P_BARREL = tube(-1.65, 0.1, 0.48, 0.62);
  const P_REAR = tube(-0.56, -0.44, 0.29, 0.48);
  const P_FRONT = tube(-0.08, 0, 0.39, 0.48);
  const P_NOSE: Prof = [[0.1, 0.62], [0.8, 0.17], [0.8, 0.1], [0.78, 0.1], [0.78, 0.056], [0.63, 0.056], [0.63, 0.16], [0.43, 0.16], [0.36, 0.4], [0.1, 0.48]];
  const P_PIPE = tube(0.78, 1.05, 0.055, 0.1);
  const P_RUBBER = tube(0.45, 0.63, 0.05, 0.16);
  const fixedParts: [string, Prof, THREE.Material][] = [
    ['mainBarrel', P_BARREL, mBarrel],
    ['rearStop', P_REAR, mStop],
    ['frontStop', P_FRONT, mStop],
    ['noseCone', P_NOSE, mBarrel],
    ['tipPipe', P_PIPE, mSteel],
    ['gripRubber', P_RUBBER, mRubber]
  ];
  const fixedCuts: THREE.BufferGeometry[] = [];
  for (const [nm, pf, mat] of fixedParts) {
    axis.add(named(mesh(rev(pf, false), mat), nm));
    fixedCuts.push(...cutGeos(pf));
  }
  axis.add(named(mesh(merge(fixedCuts), mCut), 'fixedCut'));

  // ── 꼭지·심 통·집게 목(carrier) ──
  const carrier = new THREE.Group();
  carrier.name = 'carrier';
  axis.add(carrier);
  const P_LTUBE = tube(-1.75, -1.31, 0.2, 0.26);
  const P_FLANGE = tube(-1.31, -1.25, 0.09, 0.42);
  carrier.add(named(mesh(rev(P_LTUBE, false), mCarrier), 'leadTube'));
  carrier.add(named(mesh(rev(P_FLANGE, false), mCarrier), 'springFlange'));
  carrier.add(named(mesh(merge([...cutGeos(P_LTUBE), ...cutGeos(P_FLANGE)]), mCut), 'carrierCut'));
  const P_NECK = tube(-1.25, -1.02, 0.09, 0.18);
  const neckFull = named(mesh(rev(P_NECK, true), mCarrier), 'chuckNeckFull');
  const neckHalf = named(mesh(rev(P_NECK, false), mCarrier), 'chuckNeckHalf');
  neckHalf.add(named(mesh(merge(cutGeos(P_NECK)), mCut), 'chuckNeckCut'));
  carrier.add(neckFull, neckHalf);
  const P_CAP: Prof = [[-2.1, 0], [-2.1, 0.42], [-1.6, 0.42], [-1.6, 0.26], [-2.02, 0.26], [-2.02, 0]];
  carrier.add(named(mesh(rev(P_CAP, true), mCap), 'pushCap'));

  // ── 세 갈래 집게 ──
  // 집게 2 의 앵커는 2단계에서 앞에서 보이는 옆면(각 +57°, 안팎 반지름의 가운데)에 둔다
  const jaws: Jaw[] = K.JAW_ALPHA_DEG.map((a, i) => (i === 2 ? buildJaw(a, mJaw, `chuckJaw${i}`, K.JAW_HALF_DEG, 0.18) : buildJaw(a, mJaw, `chuckJaw${i}`)));
  for (const j of jaws) carrier.add(j.mesh);

  // ── 조임 고리(x = −1.02 + r) ──
  const ringG = new THREE.Group();
  ringG.name = 'clutchRing';
  axis.add(ringG);
  const P_RING: Prof = [[0.58, 0.2712], [0.74, 0.3], [0.74, 0.46], [0.58, 0.46]];
  const ringFull = named(mesh(rev(P_RING, true), mRing), 'clutchRingFull');
  const ringHalf = named(mesh(rev(P_RING, false), mRing), 'clutchRingHalf');
  ringHalf.add(named(mesh(merge(cutGeos(P_RING)), mRingCut), 'clutchRingCut'));
  ringG.add(ringFull, ringHalf);

  // ── 용수철(고정 axis 에 달고, 시작은 움직이는 플랜지·끝은 고정된 뒤턱) ──
  const spring = coilSpring('chuckSpring', 5, 0.36, 0.022, GREEN);
  axis.add(spring.group);

  // ── 심 ──
  const lead = new THREE.Group();
  lead.name = 'pencilLead';
  axis.add(lead);
  lead.add(named(mesh(rev(tube(-1.15, 1.25, 0, 0.05), true, 32), mLead), 'pencilLeadBody'));
  [1.05, 0.85, 0.65].forEach((x, i) => {
    lead.add(named(mesh(rev(tube(x - 0.006, x + 0.006, 0.05, 0.0525), true, 32), mMark), `leadMark${i + 1}`));
  });

  // ═════════════ 0단계: 겉모습(다른 크기, 축 y 0.80) ═════════════
  const LY = 0.8;
  const lookAxis = new THREE.Group();
  lookAxis.position.set(0, LY, 0);
  lookG.add(lookAxis);
  const P_OUTER: Prof = [[-1.75, 0.17], [0.95, 0.17], [1.45, 0.055], [1.45, 0.026], [1.398, 0.026], [0.95, 0.13], [-1.55, 0.13], [-1.55, 0.125], [-1.75, 0.125]];
  lookAxis.add(named(mesh(rev(P_OUTER, true), mBarrel), 'outerPencil'));
  lookAxis.add(named(mesh(rev(tube(0.25, 0.9, 0.17, 0.181), true), paint(0x27446b)), 'lookGrip'));
  lookAxis.add(named(mesh(rev(tube(1.45, 1.64, 0.026, 0.055), true, 32), mSteel), 'lookPipe'));
  const lookCap = named(mesh(rev(tube(-2.05, -1.73, 0, 0.12), true), mCap), 'lookCap');
  lookAxis.add(lookCap);
  const lookLead = named(mesh(rev(tube(-0.2, 1.76, 0, 0.025), true, 24), mLead), 'lookLead');
  lookAxis.add(lookLead);
  lookG.add(
    named(mesh(merge([boxGeo(-1.05, -0.95, 0.18, 0.64, -0.12, 0.12), boxGeo(0.55, 0.65, 0.18, 0.64, -0.12, 0.12)]), mPost), 'lookCradle')
  );

  // ═════════════ 화살표(세계 좌표) ═════════════
  const arrows: THREE.Group[] = [];
  const mk = (len: number, color: number, name: string): THREE.Group => {
    const a = makeArrow(len, color, name);
    g.add(a);
    arrows.push(a);
    return a;
  };
  const capPress = mk(0.4, PURPLE, 'capPress');
  const capPress0 = mk(0.3, PURPLE, 'capPress0');
  const neckPush = mk(0.28, PURPLE, 'neckPush');
  const leadPush1 = mk(0.3, PURPLE, 'leadPush');
  const leadPush0 = mk(0.22, PURPLE, 'leadPush0');
  const leadPush2 = mk(0.25, PURPLE, 'leadPush2');
  const springPush1 = mk(0.28, GREEN, 'springPush');
  const springPush2 = mk(0.28, GREEN, 'springPush2');
  const spread1 = mk(0.16, ORANGE, 'jawSpread1');
  const spread2 = mk(0.16, ORANGE, 'jawSpread2');
  const rubberHold = mk(0.22, RED, 'rubberHold');
  for (const a of [leadPush1, leadPush0, leadPush2, springPush1, springPush2]) a.rotation.z = Math.PI; // −x 방향
  const X_AXIS = v3(1, 0, 0);
  const tmpDir = v3(0, 0, 0);

  // ═════════════ 이름표 ═════════════
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    dq?: number;
    dr?: number;
    dl?: number;
    target: string;
    scale: number;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '누름 꼭지', pos: [-1.75, 1.4, 0.1], target: 'lookCap', scale: 0.6 },
    { stage: 0, text: '몸통', pos: [-0.2, 1.4, 0.1], target: 'outerPencil', scale: 0.6 },
    { stage: 0, text: '앞 대롱', pos: [1.35, 1.4, 0.1], target: 'lookPipe', scale: 0.6 },
    { stage: 0, text: '심', pos: [1.8, 0.5, 0.1], target: 'lookLead', scale: 0.6 },
    { stage: 1, text: '누름 꼭지', pos: [-1.75, 2.15, 0.1], dq: 1, target: 'pushCap', scale: 0.62 },
    { stage: 1, text: '용수철', pos: [-1.0, 2.62, 0.1], dq: 0.5, target: 'chuckSpringEnd', scale: 0.62 },
    { stage: 1, text: '세 갈래 집게', pos: [-0.35, 0.5, 0.4], dq: 1, target: 'jawAnchor0', scale: 0.62 },
    { stage: 1, text: '조임 고리', pos: [-0.36, 2.22, 0.1], dr: 1, target: 'clutchRingFull', scale: 0.62 },
    { stage: 1, text: '앞턱', pos: [0.32, 2.62, 0.1], target: 'frontStop', scale: 0.62 },
    { stage: 1, text: '끝 고무', pos: [0.95, 2.15, 0.1], target: 'gripRubber', scale: 0.62 },
    { stage: 1, text: '심', pos: [1.12, 1.02, 0.3], dl: 1, target: 'pencilLead', scale: 0.62 },
    { stage: 2, text: '용수철', pos: [-0.98, 2.12, 0.1], target: 'chuckSpringEnd', scale: 0.4 },
    { stage: 2, text: '조임 고리', pos: [-0.36, 2.12, 0.1], dr: 1, target: 'clutchRingHalf', scale: 0.4 },
    { stage: 2, text: '앞턱', pos: [0.5, 2.12, 0.1], target: 'frontStop', scale: 0.4 },
    { stage: 2, text: '뒤턱', pos: [-1.02, 0.72, 0.1], target: 'rearStop', scale: 0.4 },
    { stage: 2, text: '세 갈래 집게', pos: [-0.3, 0.88, 0.35], dq: 0.5, target: 'jawAnchor2', scale: 0.4 },
    { stage: 2, text: '끝 고무', pos: [0.6, 0.7, 0.1], target: 'gripRubber', scale: 0.4 },
    { stage: 2, text: '심', pos: [0.6, 1.14, 0.3], target: 'pencilLead', scale: 0.4 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const tagWraps = TAGS.map((t) => {
    const w = new THREE.Group();
    w.name = `tagWrap_${t.stage}_${t.text}`;
    w.scale.set(t.scale, t.scale, 1);
    w.add(leaderTo(tag(t.text, v3(0, 0, 0)), t.target));
    w.position.set(...t.pos);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const D = K.newDrive();

  const place = (a: THREE.Group, x: number, y: number, z: number, on: boolean): void => {
    a.visible = on;
    if (on) a.position.set(x, y, z);
  };

  // ───────────── 조작: 꼭지를 누른 깊이 q ─────────────
  // 자동 움직임과 같은 부품(q·r·λ·c)을 쓰고, 고리 r 과 심 λ 는 q 의 움직임 이력으로 정한다.
  //  · 닫힌 채(c = 0)는 고리와 심이 집게를 따라 앞뒤로 간다(고리는 앞턱 A 에서 멈춤).
  //  · c > 0 인 동안 앞으로 가면 고리는 가만히(c 가 커짐, 최대 C), 뒤로 가면 고리가 같은 만큼 끌려옴(c 일정, 뒤턱에서 멈춘 뒤 c 가 줄어듦).
  //  · c > 0 이면 심은 끝 고무가 붙잡아 제자리. 심은 모형에서 가장 길게 나온 LMAX 에서 더 나오지 않는다.
  const LMAX = 4 * K.A;
  const EPS = 1e-9;
  const BLEND = 0.5;
  let manual = false;
  const M = { q: 0, r: 0, lam: 0, dir: 0, cnt: 0 };
  const from = { q: 0, r: 0, lam: 0 };
  let blendT = BLEND;

  const autoState = (): void => {
    K.drive(tm, D);
    if (blendT < BLEND) {
      const k = K.S(blendT / BLEND);
      D.q = from.q + (D.q - from.q) * k;
      D.r = from.r + (D.r - from.r) * k;
      D.lam = from.lam + (D.lam - from.lam) * k;
      D.c = D.q - D.r;
    }
  };
  const manualState = (): void => {
    D.q = M.q;
    D.r = M.r;
    D.lam = Math.min(LMAX, M.lam);
    D.c = M.q - M.r;
    D.p = 0;
    D.n = 0;
    D.x = 0;
    D.fin = false;
    const pressed = M.q > 0.001;
    D.capForce = pressed && M.dir > 0;
    D.springPush = pressed && M.dir < 0;
    D.rubberHold = D.springPush;
    D.leadForce = false;
    D.spread = M.dir > 0 && D.c > 1e-4;
  };
  const startManual = (): void => {
    if (manual) return;
    autoState();
    M.q = D.q;
    M.r = D.r;
    M.lam = D.lam;
    M.dir = D.capForce ? 1 : D.springPush ? -1 : 0;
    M.cnt = K.pressCount(D);
    manual = true;
    blendT = BLEND;
  };
  const pressTo = (qn: number): void => {
    const dq = qn - M.q;
    if (Math.abs(dq) < 1e-12) return;
    const c0 = M.q - M.r;
    const locked = c0 <= EPS;
    let r = M.r;
    if (dq > 0) r = locked ? Math.min(K.A, M.r + dq) : Math.min(K.A, Math.max(M.r, qn - K.C));
    else r = Math.max(0, M.r + dq);
    // M.lam 은 집게가 심을 데려간 거리. LMAX 를 넘는 만큼은 집게가 미끄러진 거리(되돌아올 때 그만큼은 심이 그대로)
    if (locked) M.lam = Math.max(0, Math.min(LMAX + K.A, M.lam + (r - M.r)));
    if (!locked && qn - r <= EPS) M.cnt += 1;
    M.q = qn;
    M.r = r;
    M.dir = dq > 0 ? 1 : -1;
  };
  const manualText = (): string => {
    const c = M.q - M.r;
    if (M.q < 0.001) return M.cnt > 0 ? '꼭지를 놓았음' : '준비';
    if (c <= EPS) return M.dir > 0 ? '심과 함께 앞으로' : '심과 함께 뒤로';
    if (c >= K.C - 1e-4) return '집게가 다 벌어져 심을 놓음';
    return M.dir > 0 ? '집게가 벌어지는 중' : '집게를 다시 조이는 중';
  };

  const apply = (): void => {
    if (manual) manualState();
    else autoState();
    const { q, r, lam, c } = D;
    carrier.position.x = q;
    ringG.position.x = -1.02 + r;
    spring.group.position.x = -1.25 + q;
    spring.set(0.69 - q);
    lead.position.x = lam;
    for (const j of jaws) updateJaw(j, c);
    lookCap.position.x = 0.4 * q;
    lookLead.position.x = 0.4 * lam;

    // 화살표
    const s0 = stage === 0;
    const s1 = stage === 1;
    const s2 = stage === 2;
    place(capPress, -2.1 + q, 1.35, 0.45, s1 && D.capForce);
    place(capPress0, -2.05 + 0.4 * q, 0.8, 0.18, s0 && D.capForce);
    place(neckPush, -1.05 + q, 1.35, 0.24, s2 && D.capForce);
    place(leadPush1, 1.25 + lam, 1.35, 0.12, s1 && D.leadForce);
    place(leadPush0, 1.76 + 0.4 * lam, 0.8, 0.08, s0 && D.leadForce);
    place(leadPush2, 0.95, 1.35, 0.12, s2 && D.leadForce);
    place(springPush1, -1.25 + q, 1.69, 0.12, s1 && D.springPush);
    place(springPush2, -1.05 + q, 1.62, 0.12, s2 && D.springPush);
    place(rubberHold, 0.54, 1.35, 0.1, !s0 && D.rubberHold);
    // 집게가 벌어지는 힘(집게 자체의 탄성): 집게 1·2 의 앵커에서 바깥으로
    const dsp = !s0 && D.spread;
    const w85 = K.jawW(c) * K.jawH(0.85 / K.JAW_L);
    [spread1, spread2].forEach((a, k) => {
      a.visible = dsp;
      if (!dsp) return;
      // 집게 1·2 의 바깥면 한가운데(ξ 0.85, 중심각)에서 바깥으로
      const j = jaws[k + 1]!;
      const rr = 0.3108 + w85;
      tmpDir.set(0, Math.sin(j.alpha), Math.cos(j.alpha));
      a.position.set(-1.02 + q + 0.85, AXIS_Y + rr * tmpDir.y, rr * tmpDir.z);
      a.quaternion.setFromUnitVectors(X_AXIS, tmpDir);
    });

    // 움직이는 부품을 따라가는 이름표
    for (let i = 0; i < TAGS.length; i++) {
      const t = TAGS[i]!;
      if (t.dq !== undefined || t.dr !== undefined || t.dl !== undefined) {
        tagWraps[i]!.position.x = t.pos[0] + (t.dq ?? 0) * q + (t.dr ?? 0) * r + (t.dl ?? 0) * lam;
      }
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    lookG.visible = stage === 0;
    insideG.visible = stage !== 0;
    neckFull.visible = stage === 1;
    neckHalf.visible = stage === 2;
    ringFull.visible = stage === 1;
    ringHalf.visible = stage === 2;
    jaws[0]!.mesh.visible = stage !== 2;
    for (let k = 0; k < TAGS.length; k++) tagWraps[k]!.visible = TAGS[k]!.stage === stage;
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '지금', value: manual ? manualText() : K.nowText(D) });
    out.push({ label: '집게', value: D.c < 0.0001 ? '심을 물고 있음' : '벌어져 심을 놓음' });
    out.push({ label: '심이 나온 거리(모형)', value: `${(D.lam / 0.2).toFixed(1)}칸` });
    out.push({ label: '꼭지를 누른 횟수', value: `${manual ? M.cnt : K.pressCount(D)}번` });
    if (manual) {
      out.push({ label: '꼭지를 누른 깊이', value: `${Math.round((D.q / K.OPEN) * 100)}%` });
      if (D.lam >= LMAX - 1e-6) out.push({ label: '심', value: '모형에서 가장 길게 나왔어요. 더 눌러도 더 나오지 않아요.' });
    }
    const principle = [
      '집게가 심을 물고 앞으로 간 다음, 벌어져 심을 놓고 혼자 물러나요. 이렇게 할 때마다 한 칸씩 나와요.',
      '앞턱이 고리를 막으면 조이던 힘이 풀려 집게가 제 탄성으로 벌어져요. 끝 고무는 물러나는 집게에 심이 끌려오지 않게 붙잡아요.',
      '용수철은 벌어진 집게와 고리를 함께 되돌려요. 고리가 뒤턱에 멈추면 원뿔꼴 집게가 고리 안으로 더 들어가 심을 다시 물어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '1 단위를 약 5mm로 키웠어요. 심이 나오는 거리와 집게의 벌어짐은 더 크게 그렸어요. 「겉모습」 단계는 다른 크기의 겉모습이에요.' });
    out.push({ label: '메모', value: '몸통 앞쪽과 「집게와 고리」 단계의 집게 한 갈래·고리 앞쪽을 빼고 봤어요. 실제로는 이어져 있어요.' });
    out.push({ label: '메모', value: '세 번 눌러 심을 낸 뒤, 네 번째에는 꼭지를 누른 채 심을 다시 넣어요. 턱과 집게의 모양은 제품마다 달라요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '꼭지를 누르면 심이 조금 나와요. 손을 떼도 심은 그대로 있고, 네 번째에는 다시 넣어요.', view: { pos: [0.2, 1.85, 4.75], target: [0, 0.82, 0] } },
      { id: 'inside', label: '속 보기', hint: '파란 고리가 앞턱에 멈춘 뒤, 주황색 집게가 더 나가며 벌어져 심을 놓는 것을 보세요.', view: { pos: [0, 2.3, 5.15], target: [0, 1.3, 0] } },
      { id: 'grip', label: '집게와 고리', hint: '앞의 집게 한 갈래를 빼고 봐요. 고리가 뒤턱에 닿은 뒤에야 집게가 심을 다시 물어요.', view: { pos: [-0.12, 1.8, 3.85], target: [-0.12, 1.35, 0] } }
    ],
    setStage,
    controls: [{ id: 'press', label: '꼭지 누른 깊이', min: 0, max: 100, step: 1, value: 0, unit: '%' }],
    presets: [
      { label: '뗌', values: { press: 0 } },
      { label: '반쯤', values: { press: 50 } },
      { label: '턱까지', values: { press: 55 } },
      { label: '끝까지', values: { press: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'press') return;
      startManual();
      pressTo((K.OPEN * Math.max(0, Math.min(100, v))) / 100);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      from.q = M.q;
      from.r = M.r;
      from.lam = M.lam;
      blendT = 0;
      manual = false;
      tm = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      if (blendT < BLEND) blendT = Math.min(BLEND, blendT + dt);
      apply();
    },
    view: { pos: [0.2, 1.85, 4.75], target: [0, 0.82, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
