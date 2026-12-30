// 166 마이크 — 손에 쥐는 다이나믹 마이크를 탁상 거치대에 눕혀 물렸다(머리가 왼쪽). 소리(파란 둥근 띠)가
// 둥근 쇠망을 지나 진동판을 흔들면, 붙어 있는 코일이 자석의 좁은 틈에서 같이 움직여 전기 신호(주황 점 물결)가
// 생기고, 몸통 속 전선과 케이블을 따라 증폭기 스피커로 간다. 2·3단계는 앞쪽 반을 잘라 속을 본다.
// 설계표 166.md · 식 kit/k166.ts. 소리 없음(받는 소리는 화면의 파란 띠).
// 좌표: 마이크 축 = x(머리 −x), 축 높이 AY. 1cm ≈ 0.15칸.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, brass, chrome, copper, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, roundedRect, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k166';

const PI = Math.PI;
const TAU = Math.PI * 2;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const AY = 1.02;      // 마이크 축 높이
const GX = -1.05;     // 둥근 망의 가운데
const GR = 0.385;     // 둥근 망 반지름
const XD = -1.17;     // 진동판 테두리 면
const RC = 0.112;     // 돔(코일이 붙는 곳) 반지름
const RS = 0.205;     // 진동판 바깥 테두리
const CUT = 0xf2c79b;

/** 손잡이 바깥 반지름(x −0.73 → 0.85 에서 0.27 → 0.175) */
const handleR = (x: number): number => {
  const u = K.clamp((x + 0.73) / 1.58, 0, 1);
  return 0.27 - 0.095 * (0.65 * u + 0.35 * u * u);
};

/** 축이 x 인 반쪽 회전체. 단면 (r, x). back = z ≤ 0 쪽 */
function halfX(profile: V2[], back: boolean, segs = 36): THREE.BufferGeometry {
  const g = lathe(profile, segs, back ? PI / 2 : -PI / 2, PI);
  g.rotateZ(-PI / 2);
  g.translate(0, AY, 0);
  return g;
}
/** 축이 x 인 온 회전체 */
function fullX(profile: V2[], segs = 48): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateZ(-PI / 2);
  g.translate(0, AY, 0);
  return g;
}
/** z = 0 잘린 면(위·아래 두 조각) */
function cutFace(profile: V2[]): THREE.BufferGeometry {
  const up = shapeFrom(profile.map(([r, x]) => [x, AY + r] as V2));
  const dn = shapeFrom(profile.map(([r, x]) => [x, AY - r] as V2));
  return new THREE.ShapeGeometry([up, dn]);
}
/** 점을 잇는 둥근 관 */
function pipe(pts: THREE.Vector3[], r: number, segs = 48, radial = 10): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.25), segs, r, radial, false);
}

/** 반지름에 따라 가중해 축 방향으로 휘는 얇은 막(진동판·스피커 콘). 끝은 고정, 가운데는 통째로 움직인다 */
function flexSkin(profile: V2[], rIn: number, rOut: number, segs: number, back: boolean | null): { geo: THREE.BufferGeometry; set: (d: number) => void } {
  const geo = back === null ? lathe(profile, segs, 0, TAU, 60) : lathe(profile, segs, back ? PI / 2 : -PI / 2, PI, 60);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const base = Float32Array.from(pos.array as Float32Array);
  const w = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(base[3 * i]!, base[3 * i + 2]!);
    w[i] = K.clamp((rOut - r) / (rOut - rIn), 0, 1);
  }
  let last = 1e9;
  const set = (d: number): void => {
    if (Math.abs(d - last) < 1e-6) return;
    last = d;
    const a = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) a[3 * i + 1] = base[3 * i + 1]! + d * w[i]!;
    pos.needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  };
  return { geo, set };
}

/** 지시선 끝의 보이지 않는 작은 삼각형 */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

export default function buildD166(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(3.1, 1.2);
  stand.position.x = 0.62;
  g.add(stand);

  // ───────────── 재질 ─────────────
  const mWire = steel({ color: 0xc9d0d8, roughness: 0.28 });
  const mWirePale = plastic(0xc9d3de, { roughness: 0.8 });
  const mBand = chrome({ roughness: 0.18 });
  const mShell = paint(0x2b3442, { roughness: 0.38, metalness: 0.55 });
  const mFoam = rubber({ color: 0x2a2c31 });
  const mCut = paint(CUT, { roughness: 0.75, metalness: 0 });
  const mAlu = aluminum();
  const mIron = darkSteel();
  const mRed = paint(0xd8362f, { roughness: 0.4 });
  const mBlue = paint(0x2f7fd8, { roughness: 0.4 });
  const mDia = plastic(0xbfd8ee, { roughness: 0.28, metalness: 0.15 });
  mDia.side = THREE.DoubleSide;
  const mFormer = plastic(0xe9dcc0, { roughness: 0.5 });
  const mCopper = copper();
  const mLead = glow(0xe0803a, 0.35);
  const mRub = rubber();
  const mBrass = brass();
  const mStandPaint = paint(0x8b98a6, { roughness: 0.5, metalness: 0.45 });
  const mAmp = paint(0x6d7f91, { roughness: 0.5 });
  const mCone = plastic(0x565d68, { roughness: 0.6 });
  mCone.side = THREE.DoubleSide;

  const part = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };
  const block = (name: string): THREE.Group => {
    const gr = named(new THREE.Group(), name);
    g.add(gr);
    return gr;
  };

  // ───────────── 마이크 겉: 쇠망 · 테 · 손잡이 ─────────────
  const shellG = block('micShell');
  setMM(shellG, { kind: 'block' });
  const frontG = named(new THREE.Group(), 'frontHalf');
  shellG.add(frontG);

  // 둥근 쇠망: 세로줄(축을 지나는 원호) + 가로 고리
  const thMax = PI - Math.acos((-0.775 - GX) / GR); // 테 속에서 끝난다
  const sph = (th: number, ph: number): THREE.Vector3 =>
    v3(GX - GR * Math.cos(th), AY + GR * Math.sin(th) * Math.cos(ph), GR * Math.sin(th) * Math.sin(ph));
  const grilleHalf = (back: boolean): THREE.BufferGeometry => {
    const list: THREE.BufferGeometry[] = [];
    const N = 14;
    const from = back ? PI : 0;
    for (let k = back ? 0 : 1; k <= (back ? N : N - 1); k++) {
      const ph = from + (k / N) * PI;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) pts.push(sph(0.02 + ((thMax - 0.02) * i) / 20, ph));
      list.push(pipe(pts, 0.0052, 30, 6));
    }
    for (let k = 1; k <= 11; k++) {
      const th = (k / 12) * thMax;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) pts.push(sph(th, from + (i / 24) * PI));
      list.push(pipe(pts, 0.0052, 40, 6));
    }
    return merge(list);
  };
  const grilleB = part(shellG, grilleHalf(true), mWire, 'grilleBack');
  part(frontG, grilleHalf(false), mWire, 'grilleFront');
  // 망 허리의 띠
  const bandProf: V2[] = [[GR - 0.006, GX - 0.03], [GR + 0.012, GX - 0.026], [GR + 0.012, GX + 0.026], [GR - 0.006, GX + 0.03], [GR - 0.006, GX - 0.03]];
  part(shellG, halfX(bandProf, true, 40), mBand, 'bandBack');
  part(frontG, halfX(bandProf, false, 40), mBand, 'bandFront');
  // 망을 끼우는 테(나사 고리)
  const collarProf: V2[] = [
    [0.246, -0.79], [0.28, -0.79], [0.288, -0.782], [0.288, -0.768], [0.279, -0.762], [0.288, -0.756], [0.288, -0.742], [0.279, -0.736],
    [0.284, -0.73], [0.27, -0.72], [0.246, -0.72], [0.246, -0.79]
  ];
  part(shellG, halfX(collarProf, true), mBand, 'collarBack');
  part(frontG, halfX(collarProf, false), mBand, 'collarFront');
  // 손잡이(속이 빈 쇠 몸통)
  const shellProf: V2[] = [];
  for (let i = 0; i <= 14; i++) {
    const x = -0.72 + (1.57 * i) / 14;
    shellProf.push([handleR(x), x]);
  }
  for (let i = 14; i >= 0; i--) {
    const x = -0.72 + (1.57 * i) / 14;
    shellProf.push([handleR(x) - 0.022, x]);
  }
  shellProf.push(shellProf[0]!);
  part(shellG, halfX(shellProf, true), mShell, 'handleBack');
  part(frontG, halfX(shellProf, false), mShell, 'handleFront');
  // 끝 고리
  const tailProf = tubeProfile(0.152, 0.18, 0.848, 0.88, 0.006);
  part(shellG, halfX(tailProf, true), mBand, 'tailRingBack');
  part(frontG, halfX(tailProf, false), mBand, 'tailRingFront');
  // 잘린 면(속 보기에서만)
  const cutG = named(new THREE.Group(), 'cutFaces');
  shellG.add(cutG);
  for (const p of [bandProf, collarProf, shellProf, tailProf]) part(cutG, cutFace(p), mCut, 'cutShell');

  // 켜고 끄는 밀기 단추(겉모습에만)
  const swG = named(new THREE.Group(), 'switch');
  frontG.add(swG);
  {
    const rr = handleR(-0.3);
    const slot = extrude(roundedRect(-0.11, -0.04, 0.11, 0.04, 0.026), 0.024, 0.004);
    slot.translate(0, 0, rr - 0.006);
    part(swG, slot, mBand, 'switchPlate');
    const hole = extrude(roundedRect(-0.085, -0.022, 0.085, 0.022, 0.014), 0.01, 0.002);
    hole.translate(0, 0, rr + 0.006);
    part(swG, hole, mRub, 'switchSlot');
    const knob = extrude(roundedRect(-0.075, -0.026, -0.005, 0.026, 0.012), 0.032, 0.006);
    knob.translate(0, 0, rr + 0.022);
    part(swG, knob, plastic(0x23262b), 'switchKnob');
    swG.position.set(-0.3, AY, 0);
    swG.rotation.x = -0.42;
  }

  // 겉모습 속 스펀지(망 너머로 검게 보인다)
  const foamProf: V2[] = [[0, GX - 0.35]];
  for (let i = 1; i <= 18; i++) {
    const th = (i / 18) * (PI - Math.acos((-0.79 - GX) / 0.35));
    foamProf.push([0.35 * Math.sin(th), GX - 0.35 * Math.cos(th)]);
  }
  foamProf.push([0, -0.79]);
  const foam = part(shellG, fullX(foamProf), mFoam, 'foam');

  // ───────────── 속: 자석 뭉치(고정) ─────────────
  const coreG = block('capsule');
  setMM(coreG, { kind: 'block' });
  const halfPart = (profile: V2[], mat: THREE.Material, cut: THREE.Material, name: string): THREE.Mesh => {
    const m = part(coreG, halfX(profile, true), mat, name);
    part(coreG, cutFace(profile), cut, `${name}Cut`);
    return m;
  };
  // 가운데 극(N)과 그 뒤의 영구 자석
  const poleProf = rodProfile(0.09, XD + 0.052, XD + 0.11, 0.006, 0);
  const magProf = rodProfile(0.082, XD + 0.11, XD + 0.242, 0, 0);
  const pole = halfPart(poleProf, mRed, mRed, 'magnetN');
  halfPart(magProf, paint(0x8f2b27), paint(0x8f2b27), 'magnetBody');
  // 바깥 극(S) — 코일을 둘러싼 고리
  const ringProf: V2[] = tubeProfile(0.135, 0.222, XD + 0.055, XD + 0.11, 0.004);
  const poleS = halfPart(ringProf, mBlue, mBlue, 'magnetS');
  // 자석 뒤와 바깥 고리를 잇는 쇠 그릇
  const cupProf: V2[] = [
    [0, XD + 0.242], [0.19, XD + 0.242], [0.19, XD + 0.11], [0.222, XD + 0.11], [0.222, XD + 0.272], [0.214, XD + 0.28], [0, XD + 0.28], [0, XD + 0.242]
  ];
  halfPart(cupProf, mIron, mCut, 'cup');
  // 진동판 테두리를 물고 있는 고리
  const rimProf = tubeProfile(0.2, 0.228, XD - 0.014, XD + 0.056, 0.004);
  halfPart(rimProf, mAlu, mCut, 'diaRim');
  // 고무 받침 통(캡슐 ↔ 몸통)
  halfPart(tubeProfile(0.09, 0.13, XD + 0.279, -0.74, 0.008), mRub, mRub, 'shockMount');
  halfPart(tubeProfile(0.236, 0.249, -0.778, -0.74, 0.003), mAlu, mCut, 'neckRing');
  for (const a of [PI, PI - 0.8, PI + 0.8]) {
    // 뒤쪽 살 셋: (y, z) = r(sin, cos)
    const sp = part(coreG, pipe([v3(-0.758, AY + 0.125 * Math.sin(a), 0.125 * Math.cos(a)), v3(-0.758, AY + 0.24 * Math.sin(a), 0.24 * Math.cos(a))], 0.012, 2, 8), mAlu, 'spoke');
    sp.castShadow = false;
  }
  // 전선이 나가는 단자 핀 둘
  const WZ = -0.016;
  for (const s of [1, -1]) {
    part(coreG, pipe([v3(XD + 0.03, AY + s * 0.19, WZ), v3(XD + 0.03, AY + s * 0.24, WZ)], 0.011, 2, 10), mBrass, 'terminal');
  }
  // 몸통 속 전선 둘(위·아래) → 끝의 꽂는 곳
  const wireRoute = (s: number): THREE.Vector3[] =>
    [
      [XD + 0.03, 0.238], [-1.0, 0.24], [-0.9, 0.236], [-0.85, 0.2], [-0.76, 0.18], [-0.66, 0.11], [-0.56, 0.045], [-0.3, 0.04], [0.2, 0.04], [0.6, 0.04], [0.81, 0.04]
    ].map(([x, r]) => v3(x!, AY + s * r!, WZ));
  const wireTop = part(coreG, pipe(wireRoute(1), 0.0085, 120), plastic(0xc0392b, { roughness: 0.45 }), 'wireOut');
  part(coreG, pipe(wireRoute(-1), 0.0085, 120), plastic(0x2f9e6b, { roughness: 0.45 }), 'wireReturn');
  // 꽂는 곳(3핀)
  const insProf = rodProfile(0.154, 0.8, 0.85, 0.004, 0);
  halfPart(insProf, plastic(0x23262b), mCut, 'connector');
  for (const [py, pz] of [[0.05, -0.02], [-0.05, -0.02], [0, -0.07]] as const) {
    part(coreG, pipe([v3(0.848, AY + py, pz), v3(0.935, AY + py, pz)], 0.012, 2, 10), mBrass, 'pin');
  }

  // ───────────── 진동판(가운데가 코일과 함께 움직이고 가장자리는 고정) ─────────────
  const diaProf: V2[] = [];
  for (let i = 0; i <= 10; i++) {
    const r = (RC * i) / 10;
    diaProf.push([r, XD - 0.038 * (1 - (r / RC) ** 2)]);
  }
  for (let i = 1; i <= 12; i++) {
    const u = i / 12;
    diaProf.push([RC + (RS - RC) * u, XD - 0.022 * Math.sin(PI * u)]);
  }
  const diaFull: V2[] = [...diaProf, ...diaProf.slice().reverse().map(([r, x]) => [r, x + 0.008] as V2)];
  const diaGeo = lathe(diaFull, 40, PI / 2, PI, 60); // 뒤쪽 반(z ≤ 0)
  diaGeo.rotateZ(-PI / 2); // 단면의 y → x
  const diaG = named(new THREE.Group(), 'diaG');
  setMM(diaG, { kind: 'lever' });
  g.add(diaG);
  // 축 = x 이므로 변형은 x 성분에 준다: 가운데(코일 자리)는 통째로, 테두리는 고정
  const diaPos = diaGeo.getAttribute('position') as THREE.BufferAttribute;
  const diaBase = Float32Array.from(diaPos.array as Float32Array);
  const diaW = new Float32Array(diaPos.count);
  for (let i = 0; i < diaPos.count; i++) {
    const r = Math.hypot(diaBase[3 * i + 1]!, diaBase[3 * i + 2]!);
    diaW[i] = K.clamp((RS - 0.008 - r) / (RS - 0.008 - RC), 0, 1);
  }
  const diaphragm = part(diaG, diaGeo, mDia, 'diaphragm');
  diaphragm.position.y = AY;
  diaphragm.frustumCulled = false;
  // 잘린 면의 진동판 선(진한 파랑) — 같은 식으로 휜다
  const lineN = 40;
  const profX = (r: number): number =>
    r <= RC ? XD - 0.038 * (1 - (r / RC) ** 2) : XD - 0.022 * Math.sin(PI * K.clamp((r - RC) / (RS - RC), 0, 1));
  const diaEdge: { geo: THREE.BufferGeometry; s: number }[] = [];
  [1, -1].forEach((s) => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array((lineN + 1) * 2 * 3);
    const idx: number[] = [];
    for (let i = 0; i < lineN; i++) {
      const a = 2 * i;
      if (s > 0) idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
      else idx.push(a, a + 3, a + 1, a, a + 2, a + 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    const m = part(diaG, geo, paint(0x4f86b8, { roughness: 0.5 }), 'diaCut');
    m.frustumCulled = false;
    diaEdge.push({ geo, s });
  });
  const setDia = (d: number): void => {
    const a = diaPos.array as Float32Array;
    for (let i = 0; i < diaPos.count; i++) a[3 * i] = diaBase[3 * i]! + d * diaW[i]!;
    diaPos.needsUpdate = true;
    diaGeo.computeBoundingBox();
    diaGeo.computeBoundingSphere();
    for (const { geo, s } of diaEdge) {
      const p = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= lineN; i++) {
        const r = (RS * i) / lineN;
        const x = profX(r) + d * K.clamp((RS - 0.008 - r) / (RS - 0.008 - RC), 0, 1);
        p.setXYZ(2 * i, x, AY + s * r, 0.001);
        p.setXYZ(2 * i + 1, x + 0.009, AY + s * r, 0.001);
      }
      p.needsUpdate = true;
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
    }
  };

  // ───────────── 코일(진동판에 붙어 통째로 움직인다) ─────────────
  const coilG = named(new THREE.Group(), 'coilG');
  setMM(coilG, { kind: 'lever' });
  g.add(coilG);
  const formerProf = tubeProfile(0.097, 0.104, XD - 0.008, XD + 0.132, 0.001);
  part(coilG, halfX(formerProf, true), mFormer, 'former');
  part(coilG, cutFace(formerProf), mFormer, 'formerCut');
  const turns: THREE.BufferGeometry[] = [];
  const turnDots: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const x = XD + 0.022 + i * 0.02;
    const t = new THREE.TorusGeometry(0.1135, 0.0095, 10, 40, PI);
    t.rotateZ(-PI / 2);
    t.rotateY(PI / 2);
    t.translate(x, AY, 0);
    turns.push(t);
    for (const s of [1, -1]) {
      const c = new THREE.CircleGeometry(0.0095, 16);
      c.translate(x, AY + s * 0.1135, 0.0008);
      turnDots.push(c);
    }
  }
  const coil = part(coilG, merge(turns), mCopper, 'coil');
  part(coilG, merge(turnDots), mLead, 'coilCut');
  // 코일 끝 → 단자(휘는 가는 선)
  const leadGeo = new THREE.CylinderGeometry(0.005, 0.005, 1, 8);
  leadGeo.translate(0, 0.5, 0);
  const leads = [1, -1].map((s) => {
    const m = part(diaG, leadGeo, mLead, 'lead');
    return { m, s };
  });
  const up = v3(0, 1, 0);
  const tmpA = v3(0, 0, 0);
  const tmpB = v3(0, 0, 0);
  const setLeads = (d: number): void => {
    for (const { m, s } of leads) {
      tmpA.set(XD + 0.022 + d, AY + s * 0.1135, WZ);
      tmpB.set(XD + 0.03, AY + s * 0.195, WZ);
      tmpB.sub(tmpA);
      const len = tmpB.length();
      m.position.copy(tmpA);
      m.quaternion.setFromUnitVectors(up, tmpB.divideScalar(len));
      m.scale.set(1, len, 1);
    }
  };

  // ───────────── 탁상 거치대 ─────────────
  const holdG = block('deskStand');
  setMM(holdG, { kind: 'block' });
  const base = lathe(
    [[0, 0.18], [0.4, 0.18], [0.42, 0.195], [0.42, 0.225], [0.405, 0.243], [0.36, 0.25], [0.09, 0.27], [0.065, 0.3], [0, 0.3]],
    56
  );
  base.translate(0.16, 0, 0);
  part(holdG, base, mStandPaint, 'standBase');
  const stem = lathe(rodProfile(0.038, 0.29, AY - 0.27, 0.004, 0.004), 28);
  stem.translate(0.16, 0, 0);
  part(holdG, stem, mBand, 'standStem');
  const nut = lathe(tubeProfile(0.035, 0.062, 0.52, 0.575, 0.008), 8);
  nut.translate(0.16, 0, 0);
  part(holdG, nut, mIron, 'standNut');
  const joint = new THREE.SphereGeometry(0.055, 24, 16);
  joint.translate(0.16, AY - 0.275, 0);
  part(holdG, joint, mStandPaint, 'standJoint');
  // 손잡이를 물어 주는 C 자 집게(위가 트임). 뒤쪽 반과 앞쪽 반
  const clipHalf = (back: boolean): THREE.BufferGeometry => {
    // 모양 좌표 (u, v) → rotateY(π/2) 뒤 u = −z, v = y
    const shape = back ? annularSector(handleR(0.11) + 0.001, handleR(0.11) + 0.036, -PI / 2, PI * 0.2) : annularSector(handleR(0.11) + 0.001, handleR(0.11) + 0.036, PI * 0.8, PI * 1.5);
    const geo = extrude(shape, 0.11, 0.008, 32);
    geo.rotateY(PI / 2);
    geo.translate(0.16, AY, 0);
    return geo;
  };
  part(holdG, clipHalf(true), mStandPaint, 'clipBack');
  const clipF = part(holdG, clipHalf(false), mStandPaint, 'clipFront');

  // ───────────── 케이블 마개와 케이블 ─────────────
  const cableG = block('cable');
  setMM(cableG, { kind: 'block' });
  part(cableG, fullX(tubeProfile(0.128, 0.166, 0.879, 0.94, 0.006)), mAlu, 'plugSleeve');
  part(cableG, fullX(rodProfile(0.166, 0.94, 1.06, 0, 0.02)), mAlu, 'plugBody');
  const relief: V2[] = [[0, 1.055], [0.11, 1.055], [0.11, 1.075], [0.09, 1.085], [0.1, 1.1], [0.078, 1.11], [0.088, 1.125], [0.066, 1.135], [0.076, 1.15], [0.052, 1.19], [0, 1.19]];
  part(cableG, fullX(relief, 32), mRub, 'plugRelief');
  const cablePts = [v3(1.18, AY, 0), v3(1.27, AY - 0.012, 0), v3(1.355, 0.9, 0), v3(1.375, 0.65, 0), v3(1.39, 0.43, 0), v3(1.45, 0.362, 0), v3(1.515, 0.36, 0)];
  part(cableG, pipe(cablePts, 0.038, 64, 14), mRub, 'cableLine');

  // ───────────── 증폭기가 든 스피커 ─────────────
  const ampG = block('amp');
  setMM(ampG, { kind: 'block' });
  const SX = 1.8;
  const SY = 0.54;
  {
    const outer = roundedRect(1.5, 0.18, 2.1, 0.9, 0.05);
    outer.holes.push(new THREE.Path(roundedRect(1.535, 0.215, 2.065, 0.865, 0.03).getPoints(8).reverse()));
    const wall = extrude(outer, 0.32, 0.006, 8);
    wall.translate(0, 0, -0.05);
    part(ampG, wall, mAmp, 'ampWall');
    const backP = extrude(roundedRect(1.5, 0.18, 2.1, 0.9, 0.05), 0.03, 0.006, 8);
    backP.translate(0, 0, -0.222);
    part(ampG, backP, mAmp, 'ampBack');
    const baffleS = roundedRect(1.5, 0.18, 2.1, 0.9, 0.05);
    const h = new THREE.Path();
    h.absarc(SX, SY, 0.19, 0, TAU, true);
    baffleS.holes.push(h);
    const baffle = extrude(baffleS, 0.042, 0.008, 48);
    baffle.translate(0, 0, 0.129);
    part(ampG, baffle, paint(0x42505e, { roughness: 0.55 }), 'ampBaffle');
    const trim = lathe(tubeProfile(0.188, 0.215, 0.145, 0.168, 0.008), 48);
    trim.rotateX(PI / 2);
    trim.translate(SX, SY, 0);
    part(ampG, trim, mBand, 'speakerTrim');
    const mag = lathe(rodProfile(0.085, -0.212, 0.03, 0, 0.012), 32);
    mag.rotateX(PI / 2);
    mag.translate(SX, SY, 0);
    part(ampG, mag, mIron, 'speakerMagnet');
    for (const [kx, kc] of [[1.64, 0xf2b619], [1.82, 0xeef1f4]] as const) {
      const kn = lathe([[0, 0.894], [0.05, 0.894], [0.05, 0.915], [0.042, 0.95], [0.036, 0.956], [0, 0.956]], 24);
      kn.translate(kx, 0, 0);
      part(ampG, kn, plastic(0x23262b), 'ampKnob');
      const mk = extrude(roundedRect(-0.005, -0.004, 0.005, 0.04, 0.004), 0.006, 0.001);
      mk.rotateX(PI / 2);
      mk.translate(kx, 0.957, 0);
      part(ampG, mk, paint(kc), 'ampKnobMark');
    }
  }
  // 콘(가장자리 고정, 가운데가 앞뒤로)
  const coneProf: V2[] = [[0, 0.108], [0.03, 0.104], [0.055, 0.084], [0.065, 0.078], [0.155, 0.128], [0.168, 0.146], [0.18, 0.15], [0.192, 0.135]];
  const cone = flexSkin(coneProf, 0.155, 0.19, 48, null);
  const coneG = named(new THREE.Group(), 'coneG');
  setMM(coneG, { kind: 'lever' });
  g.add(coneG);
  const coneMesh = part(coneG, cone.geo, mCone, 'speakerCone');
  coneMesh.rotation.x = PI / 2;
  coneMesh.position.set(SX, SY, 0);

  // ───────────── 소리 마루(파란 둥근 띠) ─────────────
  const waveG = block('waveG');
  setMM(waveG, { kind: 'flow' });
  const arcPts: THREE.Vector3[] = [];
  for (let i = -12; i <= 12; i++) {
    const a = (i / 12) * 0.62;
    arcPts.push(v3(0.34 * (Math.cos(a) - 1), 0.34 * Math.sin(a), 0));
  }
  const arcGeo = pipe(arcPts, 0.016, 40, 8);
  const mSound = glow(0x2f8fe8, 0.85);
  const arcs: THREE.Mesh[] = [];
  for (let i = 0; i < K.WAVES; i++) {
    const a = part(waveG, arcGeo, mSound, `soundBar${i}`);
    a.castShadow = false;
    arcs.push(a);
  }

  // ───────────── 전기 신호(주황 점 물결) ─────────────
  const sigG = block('sigG');
  setMM(sigG, { kind: 'flow' });
  const sigCurve = new THREE.CatmullRomCurve3(
    [v3(XD + 0.04, AY + 0.238, 0), v3(-0.9, AY + 0.236, 0), v3(-0.76, AY + 0.17, 0), v3(-0.56, AY, 0), v3(-0.2, AY, 0), v3(0.4, AY, 0), v3(1.0, AY, 0), ...cablePts],
    false,
    'catmullrom',
    0.1
  );
  const SIG_N = 150;
  const sigLen = sigCurve.getLength();
  const sigP: THREE.Vector3[] = [];
  const sigNm: THREE.Vector3[] = [];
  for (let i = 0; i < SIG_N; i++) {
    const u = i / (SIG_N - 1);
    sigP.push(sigCurve.getPointAt(u));
    const tn = sigCurve.getTangentAt(u);
    sigNm.push(v3(-tn.y, tn.x, 0).normalize());
  }
  const sigMat = glow(0xf08c1e, 0.9);
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 10, 8), sigMat, SIG_N);
  beads.name = 'sigBeads';
  beads.userData.noAO = true;
  beads.frustumCulled = false;
  sigG.add(beads);
  const mtx = new THREE.Matrix4();

  // ───────────── 스피커에서 나가는 큰 소리 ─────────────
  const outG = block('outG');
  setMM(outG, { kind: 'flow' });
  const ringGeo = new THREE.TorusGeometry(0.19, 0.011, 8, 56);
  const outs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = part(outG, ringGeo, mSound, `soundOut${i}`);
    r.castShadow = false;
    outs.push(r);
  }

  // ───────────── 지시선 끝 표식 ─────────────
  const tWave = addTip('t_wave', g, -1.66, AY + 0.1, 0.02); // 띠가 지나가는 자리
  const gp = sph(0.95, 0.45);
  const tGrille = addTip('t_grille', grilleB, gp.x, gp.y, gp.z);
  const tDia = addTip('t_diaphragm', coreG, XD - 0.012, AY + 0.165, 0.004);
  const tCoil = addTip('t_coil', coil, XD + 0.082, AY - 0.1135, 0.012);
  const tN = addTip('t_n', pole, XD + 0.08, AY + 0.035, 0.006);
  const tS = addTip('t_s', poleS, XD + 0.082, AY - 0.18, 0.006);
  const tWire = addTip('t_wire', wireTop, 0.3, AY + 0.04, WZ + 0.01);
  const tAmp = addTip('t_amp', ampG, 2.02, 0.905, 0.1);

  // ───────────── 이름표 ─────────────
  interface TagDef { st: number; text: string; target: THREE.Object3D; k: number; x: number; y: number; z: number }
  const TAGS: TagDef[] = [
    { st: 0, text: '소리', target: tWave, k: 0.7, x: -1.72, y: 1.42, z: 0.2 },
    { st: 0, text: '마이크 망', target: tGrille, k: 0.7, x: -0.8, y: 1.66, z: 0.2 },
    { st: 0, text: '증폭기', target: tAmp, k: 0.7, x: 1.88, y: 1.3, z: 0.2 },
    { st: 1, text: '진동판', target: tDia, k: 0.17, x: XD - 0.14, y: AY + 0.25, z: 0.1 },
    { st: 1, text: '코일', target: tCoil, k: 0.17, x: XD - 0.08, y: AY - 0.26, z: 0.1 },
    { st: 1, text: 'N 극', target: tN, k: 0.17, x: XD + 0.25, y: AY + 0.26, z: 0.1 },
    { st: 1, text: 'S 극', target: tS, k: 0.17, x: XD + 0.25, y: AY - 0.26, z: 0.1 },
    { st: 2, text: '출력 전선', target: tWire, k: 0.55, x: 0.25, y: 1.55, z: 0.1 },
    { st: 2, text: '증폭기', target: tAmp, k: 0.55, x: 1.82, y: 1.3, z: 0.2 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    w.add(leaderTo(sp, d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let sndV = 50;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let blend: { e: number; t0: number } | null = null;
  let curE = 0;

  const apply = (): void => {
    let e: number;
    let k = 1; // 조작 → 자동으로 이어지기(0: 조작 값, 1: 자동)
    if (manual) {
      e = sndV / 100;
    } else if (blend === null) {
      e = K.env(tm);
    } else {
      k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) blend = null;
      e = blend === null ? K.env(tm) : K.env(tm) + (blend.e - K.env(tm)) * (1 - k);
    }
    curE = e;
    const fixed = manual || blend !== null ? e : null; // 마루·신호의 세기가 시각과 무관한 때

    const d = K.vibX(e, tm);
    setDia(d);
    coilG.position.x = d;
    setLeads(d);

    const ws = K.waves(tm, fixed);
    for (let i = 0; i < arcs.length; i++) {
      const w = ws[i]!;
      const a = arcs[i]!;
      a.visible = w.on;
      a.position.set(w.x, AY, 0.012);
      a.scale.set(1, 0.4 + 0.6 * w.amp, 0.6 + 0.6 * w.amp);
    }

    for (let i = 0; i < SIG_N; i++) {
      const s = (i / (SIG_N - 1)) * sigLen;
      const tr = tm - s / K.SIG_V;
      const er = fixed ?? K.env(tr);
      // 캡슐 둘레(처음 0.3칸)에서는 작게 — 코일·자석을 덮지 않게
      const p = sigP[i]!;
      // 몸통 속에서만 크게 물결치고, 케이블에서는 선에 붙어 간다
      const amp = 0.012 + 0.073 * K.smooth((s - 0.4) / 0.35) * (1 - K.smooth((p.x - 0.7) / 0.25));
      const off = amp * K.signalV(er, tr);
      const n = sigNm[i]!;
      const show = K.signalOn(er) ? 1 : 0;
      mtx.makeScale(show, show, show);
      mtx.setPosition(p.x + n.x * off, p.y + n.y * off, p.x > 0.9 ? 0.042 : 0.02);
      beads.setMatrixAt(i, mtx);
    }
    beads.instanceMatrix.needsUpdate = true;

    const td = tm - K.SPK_DELAY;
    const es = fixed ?? K.env(td);
    cone.set(1.1 * K.vibX(es, td));
    for (let i = 0; i < outs.length; i++) {
      const u = K.mod(td * K.FREQ * 0.5 + i / outs.length, 1);
      const eo = fixed ?? K.env(td - u / (K.FREQ * 0.5));
      const r = outs[i]!;
      r.visible = K.signalOn(eo);
      const sc = 0.55 + 0.9 * u;
      const th = 0.4 + 0.9 * eo * (1 - 0.6 * u);
      r.scale.set(sc, sc, th);
      r.position.set(SX, SY, 0.19 + 0.42 * u);
    }

    for (let i = 0; i < TAGS.length; i++) {
      wraps[i]!.visible = TAGS[i]!.st === stage && (TAGS[i]!.text !== '소리' || arcs.some((a) => a.visible));
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    const open = stage > 0;
    frontG.visible = !open;
    clipF.visible = !open;
    foam.visible = !open;
    grilleB.material = open ? mWirePale : mWire; // 속을 볼 때 뒤쪽 망은 옅게(주제를 가리지 않게)
    cutG.visible = open;
    coreG.visible = open;
    diaG.visible = open;
    coilG.visible = open;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const e = curE;
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '소리 세기', value: `${(e * 100).toFixed(0)}%` });
    out.push({ label: '떨림', value: `${Math.round((Math.abs(K.vibX(e, tm)) / K.AMP) * 100)}%` });
    out.push({ label: '신호', value: K.signalOn(e) ? '나감' : '없음' });
    const phase = manual ? '소리 조절 중' : c < 1.2 ? '커지는 중' : c < 2 ? '큰 소리' : c < 3.2 ? '작아지는 중' : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '소리가 둥근 망을 지나 마이크 속으로 들어가요.',
      '진동판에 붙은 코일이 자석 사이에서 움직여요.',
      '움직인 코일에 전기 신호가 생겨 증폭기로 나가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '파란 띠는 소리(공기 압력), 주황 점 물결은 전기 신호를 그려 본 거예요.' });
    out.push({ label: '메모', value: '속을 볼 때는 앞쪽 반을 잘라 내고 스펀지를 뺐어요. 오른쪽 상자는 증폭기가 든 스피커예요.' });
    out.push({ label: '메모', value: '실물의 떨림은 아주 작고 빨라서 크고 천천히 그렸어요. 진동판은 가장자리가 고정되고 가운데가 코일과 함께 움직여요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '소리가 둥근 망을 지나 마이크 속으로 들어가요.', view: { pos: [-2.15, 1.95, 3.5], target: [-0.1, 0.8, 0] } },
      { id: 'vib', label: '떨림', hint: '진동판에 붙은 코일이 자석 사이에서 움직여요.', view: { pos: [XD + 0.23, AY + 0.13, 0.76], target: [XD + 0.07, AY, 0] } },
      { id: 'signal', label: '신호', hint: '움직인 코일에 전기 신호가 생겨 증폭기로 나가요.', view: { pos: [-1.1, 1.7, 3.45], target: [0.2, 0.82, 0] } }
    ],
    setStage,
    controls: [{ id: 'sound', label: '소리', min: 0, max: 100, step: 5, value: 50, unit: '%' }],
    presets: [
      { label: '조용', values: { sound: 0 } },
      { label: '보통', values: { sound: 50 } },
      { label: '크게', values: { sound: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'sound') return;
      manual = true;
      blend = null;
      sndV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (!stopped()) blend = { e: sndV / 100, t0: tm };
      else blend = null;
      manual = false;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: { pos: [-2.15, 1.95, 3.5], target: [-0.1, 0.8, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
