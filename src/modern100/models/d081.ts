// 081 에스컬레이터의 계단 — 계단마다 위쪽 끝에는 사슬 바퀴, 아래쪽 끝에는 따라가는 바퀴가 있어 서로 다른 레일을 구른다. 두 바퀴 사이의 거리는 늘 같고, 두 레일의 모양이 계단의 기울기를 정한다.
// 설계표 docs/modern100-sheets/081.md · 식은 kit/k081.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초).
// 좌표: 세계 좌표(바닥 윗면 y 0.18). 에스컬레이터는 x 방향으로 오른쪽이 위. 계단의 로컬 원점은 사슬 바퀴 중심이다.
// 크기: 비탈을 짧게, 계단과 바퀴를 크게 그린 설명용 모형이다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { Belt, floorStand, leaderTo, openBeltPath, planar, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, stadiumShape, sweep, type V2 } from '../../models/parts/geom';
import { sprocketOutline } from '../../models/parts/gears';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k081';

const PI = Math.PI;
const TAU = 2 * PI;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const A_ = K.AW;
const B_ = K.BW;
const R2 = 2 * K.R;
/** 움직이는 칸(InstancedMesh)의 메시를 올려 둔 높이 */
const YO = 0.3;

/** 지시선이 닿는 자리: 부품 면 위의 보이지 않는 작은 삼각형 */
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

// ───────────── 모양 도우미 ─────────────
/** xy 평면의 다각형을 z0~z1 로 압출 */
function xy(pts: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const clean: V2[] = [];
  for (const p of pts) {
    const q = clean[clean.length - 1];
    if (q === undefined || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) clean.push(p);
  }
  const f = clean[0]!;
  const l = clean[clean.length - 1]!;
  if (clean.length > 2 && Math.hypot(f[0] - l[0], f[1] - l[1]) < 1e-6) clean.pop();
  const g = extrude(shapeFrom(clean), z1 - z0, 0, 1);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
/** 고리(바깥 r, 안 hole) z0~z1 */
function ringZ(cx: number, cy: number, r: number, hole: number, z0: number, z1: number, segs = 20): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0, TAU, false);
  s.holes.push(circlePath(0, 0, hole));
  const g = extrude(s, z1 - z0, 0, segs);
  g.translate(cx, cy, (z0 + z1) / 2);
  return g;
}
/** 볼록 껍질(반시계) */
function hull(pts: V2[]): V2[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: V2, a: V2, b: V2): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: V2[] = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2]!, lo[lo.length - 1]!, q) <= 0) lo.pop();
    lo.push(q);
  }
  const up: V2[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i]!;
    while (up.length >= 2 && cross(up[up.length - 2]!, up[up.length - 1]!, q) <= 0) up.pop();
    up.push(q);
  }
  lo.pop();
  up.pop();
  return [...lo, ...up];
}
/** 길 f(u) = [x, y, 접선 각]에서 오른쪽 법선 쪽으로 d0~d1 떨어진 띠의 다각형 */
type PF = (u: number) => [number, number, number];
function bandPoly(f: PF, u0: number, u1: number, n: number, d0: number, d1: number): V2[] {
  const lo: V2[] = [];
  const hi: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const [x, y, a] = f(u0 + ((u1 - u0) * i) / n);
    const nx = Math.sin(a);
    const ny = -Math.cos(a);
    lo.push([x + nx * d1, y + ny * d1]);
    hi.push([x + nx * d0, y + ny * d0]);
  }
  return [...hi, ...lo.reverse()];
}
const tmpR = [0, 0];
const rideF =
  (ox: number, oy: number): PF =>
  (u) => {
    K.ride(u, tmpR);
    return [tmpR[0]! + ox, tmpR[1]! + oy, K.rideAngle(u)];
  };
/** 회전한 상자: 중심 (cx, cy), 접선 각 ang, 접선 방향 반길이 hl, 오른쪽 법선 쪽 d0~d1 */
function rbox(cx: number, cy: number, ang: number, hl: number, d0: number, d1: number, z0: number, z1: number): THREE.BufferGeometry {
  const tx = Math.cos(ang);
  const ty = Math.sin(ang);
  const nx = Math.sin(ang);
  const ny = -Math.cos(ang);
  const c = (s: number, d: number): V2 => [cx + tx * s + nx * d, cy + ty * s + ny * d];
  return xy([c(-hl, d0), c(hl, d0), c(hl, d1), c(-hl, d1)], z0, z1);
}
/** x 구간의 윗선 yTop(x)와 아랫선 yBot(x) 사이의 판 */
function xBand(x0: number, x1: number, step: number, yTop: (x: number) => number, yBot: (x: number) => number, z0: number, z1: number): THREE.BufferGeometry {
  const n = Math.max(2, Math.round((x1 - x0) / step));
  const top: V2[] = [];
  const bot: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    top.push([x, yTop(x)]);
    bot.push([x, yBot(x)]);
  }
  return xy([...top, ...bot.reverse()], z0, z1);
}
const both = (f: (z0: number, z1: number) => THREE.BufferGeometry, z0: number, z1: number): THREE.BufferGeometry[] => [f(z0, z1), f(-z1, -z0)];

// ───────────── 계단 한 칸의 모양(로컬 원점 = 사슬 바퀴 중심) ─────────────
const ARC_C: V2 = [0.03, 0.1];
const ARC_RO = 0.294;
const ARC_RI = 0.288;
const ribZ = (k: number): number => -0.336 + 0.056 * k;
function arcBand(yTop: number, yBot: number, n: number): V2[] {
  const ang = (r: number, y: number): number => PI + Math.asin((ARC_C[1] - y) / r);
  const out: V2[] = [];
  const a0 = ang(ARC_RO, yTop);
  const a1 = ang(ARC_RO, yBot);
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([ARC_C[0] + ARC_RO * Math.cos(a), ARC_C[1] + ARC_RO * Math.sin(a)]);
  }
  const b0 = ang(ARC_RI, yTop);
  const b1 = ang(ARC_RI, yBot);
  for (let i = n; i >= 0; i--) {
    const a = b0 + ((b1 - b0) * i) / n;
    out.push([ARC_C[0] + ARC_RI * Math.cos(a), ARC_C[1] + ARC_RI * Math.sin(a)]);
  }
  return out;
}
function treadGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [boxGeo(-0.258, 0.03, 0.078, 0.088, -0.36, 0.36)];
  for (let k = 0; k < 13; k++) parts.push(boxGeo(-0.258, 0.03, 0.088, 0.1, ribZ(k) - 0.013, ribZ(k) + 0.013));
  return merge(parts);
}
function edgeGeo(): THREE.BufferGeometry {
  return merge([boxGeo(-0.257, 0.023, 0.088, 0.101, 0.35, 0.36), boxGeo(-0.257, 0.023, 0.088, 0.101, -0.36, -0.35)]);
}
function frontGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [xy(arcBand(0.088, -0.055, 12), -0.36, 0.36)];
  const teeth = arcBand(0.1, 0.088, 2);
  for (let k = 0; k < 13; k++) parts.push(xy(teeth, ribZ(k) - 0.013, ribZ(k) + 0.013));
  return merge(parts);
}
function cheekGeo(): THREE.BufferGeometry {
  const pts: V2[] = [];
  const y0 = Math.asin((ARC_C[1] - 0.078) / ARC_RI);
  const y1 = Math.asin((ARC_C[1] + 0.055) / ARC_RI);
  for (let i = 0; i <= 12; i++) {
    const a = PI + y0 + ((y1 - y0) * i) / 12;
    pts.push([ARC_C[0] + ARC_RI * Math.cos(a), ARC_C[1] + ARC_RI * Math.sin(a)]);
  }
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24;
    pts.push([-A_ + 0.016 * Math.cos(a), -B_ + 0.016 * Math.sin(a)]);
    pts.push([0.022 * Math.cos(a), 0.022 * Math.sin(a)]);
  }
  pts.push([0.03, 0.078]);
  const h = hull(pts);
  return merge([xy(h, 0.2, 0.235), xy(h, -0.235, -0.2)]);
}
function armGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const [z0, z1] of [
    [0.325, 0.355],
    [-0.355, -0.325]
  ] as const) {
    parts.push(boxGeo(-0.02, 0.02, 0, 0.078, z0, z1));
    parts.push(ringZ(0, 0, 0.022, 0.01, z0, z1, 20));
  }
  return merge(parts);
}
const geoAxle = (): THREE.BufferGeometry => merge([cylGeo('z', 0.01, 0.325, 0.54, 0, 0, 12), cylGeo('z', 0.01, -0.54, -0.325, 0, 0, 12)]);
const geoTrailAxle = (): THREE.BufferGeometry => merge([cylGeo('z', 0.01, 0.235, 0.31, -A_, -B_, 12), cylGeo('z', 0.01, -0.31, -0.235, -A_, -B_, 12)]);
// 바퀴는 축이 지나는 구멍(r 0.010)이 있는 고리로 만든다(축과 부피가 겹치지 않게)
const geoChainWheel = (): THREE.BufferGeometry => merge([ringZ(0, 0, 0.035, 0.01, 0.4, 0.45, 28), ringZ(0, 0, 0.035, 0.01, -0.45, -0.4, 28)]);
const geoTrailWheel = (): THREE.BufferGeometry => merge([ringZ(-A_, -B_, 0.03, 0.01, 0.26, 0.31, 28), ringZ(-A_, -B_, 0.03, 0.01, -0.31, -0.26, 28)]);

// ───────────── 사슬 ─────────────
function linkGeo(zs: [number, number][]): THREE.BufferGeometry {
  const plate = (z0: number, z1: number): THREE.BufferGeometry => {
    const sh = stadiumShape(0, 0, K.PL, 0, 0.015);
    sh.holes.push(circlePath(0, 0, 0.01), circlePath(K.PL, 0, 0.01));
    const g = extrude(sh, z1 - z0, 0, 8);
    g.translate(0, 0, (z0 + z1) / 2);
    return g;
  };
  const list: THREE.BufferGeometry[] = [];
  for (const [a, b] of zs) list.push(plate(a, b), plate(-b, -a));
  return merge(list);
}
function sprocketGeo(): THREE.BufferGeometry {
  const sh = shapeFrom(sprocketOutline(K.NT, K.PL, 0.02, 0));
  sh.holes.push(circlePath(0, 0, 0.255));
  const parts: THREE.BufferGeometry[] = [extrude(sh, 0.014, 0, 48), ringZ(0, 0, 0.08, 0.026, -0.007, 0.007, 36)];
  for (let k = 0; k < 4; k++) parts.push(boxGeo(0.06, 0.27, -0.014, 0.014, -0.007, 0.007).rotateZ((k * PI) / 2));
  return merge(parts);
}

// ───────────── 손잡이 ─────────────
const HN = Math.round(K.HR_L / 0.02);
/** 손잡이 길을 따라 법선 방향 n0~n1(왼쪽이 +), 폭 z0~z1 인 고리 */
function handLoop(n0: number, n1: number, z0: number, z1: number): THREE.BufferGeometry {
  const o = [0, 0];
  const P: V2[] = [];
  for (let i = 0; i < HN; i++) {
    K.hand((K.HR_L * i) / HN, o);
    P.push([o[0]!, o[1]!]);
  }
  const pts: THREE.Vector3[] = [];
  const ns: THREE.Vector3[] = [];
  const bs: THREE.Vector3[] = [];
  for (let i = 0; i < HN; i++) {
    const pr = P[(i - 1 + HN) % HN]!;
    const nx = P[(i + 1) % HN]!;
    const tx = nx[0] - pr[0];
    const ty = nx[1] - pr[1];
    const l = Math.hypot(tx, ty);
    pts.push(v3(P[i]![0], P[i]![1], (z0 + z1) / 2));
    ns.push(v3(-ty / l, tx / l, 0));
    bs.push(v3(0, 0, 1));
  }
  const hw = (z1 - z0) / 2;
  const prof: V2[] = [
    [n0, -hw],
    [n1, -hw],
    [n1, hw],
    [n0, hw]
  ];
  return sweep(pts, ns, bs, prof, true, false);
}

// ───────────── 한 번에 쓰는 임시 값 ─────────────
const TMP_M = new THREE.Matrix4();
const TMP_P = new THREE.Vector3();
const TMP_Q = new THREE.Quaternion();
const ONE = new THREE.Vector3(1, 1, 1);

export default function buildD081(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 2.4));
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const nearG = named(new THREE.Group(), 'nearOnly'); // 0단계에서만 보이는 가까운 쪽 덮개·난간
  g.add(nearG);

  // ───────────── 재질 ─────────────
  const mTread = plastic(0xffffff, { grain: false, roughness: 0.42, metalness: 0.35 });
  const mFront = plastic(0xffffff, { grain: false, roughness: 0.5, metalness: 0.25 });
  const mCheek = plastic(0xffffff, { grain: false, roughness: 0.5, metalness: 0.2 });
  const mEdge = plastic(0xf0c12a, { grain: false, roughness: 0.5 });
  const mAxle = paint(0xc7d1d8, { roughness: 0.3, metalness: 0.7 });
  const mChainWheel = plastic(BLUE, { grain: false, roughness: 0.45 });
  const mTrailWheel = plastic(ORANGE, { grain: false, roughness: 0.45 });
  const mLink = plastic(0x83919c, { grain: false, roughness: 0.5, metalness: 0.3 });
  const mSprR = plastic(0xd8432f, { grain: false, roughness: 0.45 });
  const mSprL = plastic(0x789da7, { grain: false, roughness: 0.45 });
  const mChainRail = plastic(0x8ab9ea, { grain: false, roughness: 0.5 });
  const mTrailRail = plastic(0xf2bd80, { grain: false, roughness: 0.5 });
  const mSupport = plastic(0x6f7f89, { grain: false, roughness: 0.55 });
  const mTruss = plastic(0xa9bac4, { grain: false, roughness: 0.6 });
  const mCover = plastic(0xc3d0d7, { grain: false, roughness: 0.6 });
  const mDeck = plastic(0x8e9fa9, { grain: false, roughness: 0.55 });
  const mSkirt = plastic(0x7b8c97, { grain: false, roughness: 0.5 });
  const mComb = plastic(0xb4c1c9, { grain: false, roughness: 0.55 });
  const mTooth = plastic(0xf1c12f, { grain: false, roughness: 0.5 });
  const mPanelFar = plastic(0xd7e7ee, { grain: false, roughness: 0.45 });
  const mPanelNear = plastic(0xb9d2de, { grain: false, roughness: 0.45 });
  const mHand = plastic(0x273640, { grain: false, roughness: 0.6 });
  const mGuide = plastic(0x5c6b75, { grain: false, roughness: 0.55 });
  const mMark = paint(0xf4f6f8, { roughness: 0.45, metalness: 0 });
  const mMotor = paint(0x425d70, { roughness: 0.45 });
  const mPulley = plastic(0xaab6bd, { grain: false, roughness: 0.45, metalness: 0.3 });
  const mRed = paint(0xd8321f, { roughness: 0.4, metalness: 0 });
  const mWhite = paint(0xf4f6f8, { roughness: 0.45, metalness: 0 });

  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, name: string): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(geo, mat, n);
    im.name = name;
    im.frustumCulled = false;
    im.castShadow = true;
    im.receiveShadow = true;
    im.position.y = YO; // 검사기가 한 칸의 모양 상자를 전시 영역 안에서 보게 한다. 칸의 행렬은 y 에서 YO 를 뺀다
    return im;
  };
  const add =<T extends THREE.Object3D>(o: T, parent: THREE.Object3D = g): T => {
    parent.add(o);
    return o;
  };

  // ───────────── 움직이는 계단 30개 ─────────────
  const stairMeshes: THREE.InstancedMesh[] = [];
  const mkStair = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, colors: [number, number] | null): THREE.InstancedMesh => {
    const im = inst(geo, mat, K.NS, name);
    if (colors !== null) {
      const cb = new THREE.Color(colors[0]);
      const cg = new THREE.Color(colors[1]);
      for (let i = 0; i < K.NS; i++) im.setColorAt(i, i === K.GREEN ? cg : cb);
      im.instanceColor!.needsUpdate = true;
    }
    add(im);
    stairMeshes.push(im);
    return im;
  };
  mkStair(treadGeo(), mTread, 'stepTreads', [0x9babb4, 0x2f9e62]);
  mkStair(edgeGeo(), mEdge, 'stepEdges', null);
  mkStair(frontGeo(), mFront, 'stepFronts', [0x657983, 0x248650]);
  mkStair(cheekGeo(), mCheek, 'innerCheeks', [0x6f8798, 0x41a871]);
  mkStair(armGeo(), mCheek, 'axleArms', [0x6f8798, 0x41a871]);
  mkStair(geoAxle(), mAxle, 'chainWheelAxles', null);
  mkStair(geoTrailAxle(), mAxle, 'trailAxles', null);
  mkStair(geoChainWheel(), mChainWheel, 'chainWheels', null);
  mkStair(geoTrailWheel(), mTrailWheel, 'trailWheels', null);

  // 초록 계단과 같은 자리·회전을 따르는 그룹(지시선 자리와 설명선)
  const greenG = named(new THREE.Group(), 'greenStair');
  g.add(greenG);
  tip(greenG, 'tipTread0', -0.1, 0.102, -0.1);
  tip(greenG, 'tipTread1', -0.1, 0.102, 0.355);
  tip(greenG, 'tipWheelC', 0.025, -0.01, 0.452);
  tip(greenG, 'tipWheelT', -0.195, -0.115, 0.312);
  tip(greenG, 'tipEdge', -0.13, 0.095, 0.361);
  tip(greenG, 'tipRiser', -0.258, 0.045, 0.361);
  const mLine = glow(0xf4d03f, 0.9);
  mLine.depthTest = false;
  mLine.depthWrite = false;
  const wheelLinkGeo = boxGeo(-K.D / 2, K.D / 2, -0.005, 0.005, -0.0015, 0.0015);
  const wheelLink = named(mesh(wheelLinkGeo, mLine), 'wheelLink');
  wheelLink.position.set(-A_ / 2, -B_ / 2, 0.4735);
  wheelLink.rotation.z = Math.atan2(B_, A_);
  wheelLink.renderOrder = 8;
  wheelLink.castShadow = false;
  wheelLink.receiveShadow = false;
  wheelLink.userData.noAO = true;
  setMM(wheelLink, { kind: 'flow' });
  greenG.add(wheelLink);

  // ───────────── 사슬 ─────────────
  const linkEven = inst(linkGeo([[0.482, 0.49], [0.53, 0.538]]), mLink, K.NP / 2, 'chainLinksEven');
  const linkOdd = inst(linkGeo([[0.492, 0.5], [0.52, 0.528]]), mLink, K.NP / 2, 'chainLinksOdd');
  add(linkEven);
  add(linkOdd);
  const pinBarrel = inst(merge([cylGeo('z', 0.02, 0.501, 0.519, 0, 0, 16), cylGeo('z', 0.02, -0.519, -0.501, 0, 0, 16)]), mAxle, K.NP, 'chainPinBarrels');
  const smallIds: number[] = [];
  for (let i = 0; i < K.NP; i++) if (i % 3 !== 0) smallIds.push(i);
  const pinSmall = inst(merge([cylGeo('z', 0.01, 0.48, 0.54, 0, 0, 10), cylGeo('z', 0.01, -0.54, -0.48, 0, 0, 10)]), mAxle, smallIds.length, 'chainPins');
  add(pinBarrel);
  add(pinSmall);

  // ───────────── 톱니바퀴·축·모터 ─────────────
  const sprGeo = sprocketGeo();
  const sprR = named(new THREE.Group(), 'sprocketDrive');
  sprR.position.set(K.X, K.Y2, 0);
  const sprL = named(new THREE.Group(), 'sprocketLower');
  sprL.position.set(-K.X, K.Y1, 0);
  for (const sz of [0.51, -0.51]) {
    const a = mesh(sprGeo, mSprR);
    a.position.z = sz;
    a.name = sz > 0 ? 'driveSprocketFront' : 'driveSprocketBack';
    sprR.add(a);
    const b = mesh(sprGeo, mSprL);
    b.position.z = sz;
    b.name = sz > 0 ? 'lowerSprocketFront' : 'lowerSprocketBack';
    sprL.add(b);
  }
  g.add(sprR, sprL);
  add(named(mesh(merge([cylGeo('z', 0.025, -0.62, 0.62, K.X, K.Y2, 20), cylGeo('z', 0.025, -0.62, 0.62, -K.X, K.Y1, 20)]), mAxle), 'sprocketShafts'));
  {
    const posts: THREE.BufferGeometry[] = [];
    for (const [cx, cy] of [
      [K.X, K.Y2],
      [-K.X, K.Y1]
    ] as const) {
      for (const [z0, z1] of [
        [0.58, 0.62],
        [-0.62, -0.58]
      ] as const) {
        posts.push(boxGeo(cx - 0.04, cx + 0.04, 0.18, cy - 0.05, z0, z1));
        posts.push(ringZ(cx, cy, 0.06, 0.025, z0, z1, 24));
      }
    }
    add(named(mesh(merge(posts), mSupport), 'shaftPosts'));
  }
  // 모터와 구동 띠
  const MX = 1.1;
  const motorG = named(new THREE.Group(), 'driveMotorG');
  motorG.position.set(MX, K.Y2, 0);
  add(motorG);
  add(named(mesh(merge([cylGeo('z', 0.1, 0.06, 0.23, MX, K.Y2, 36), boxGeo(1.18, 1.22, 1.63, 1.69, 0.12, 0.58)]), mMotor), 'driveMotor'));
  motorG.add(named(mesh(cylGeo('z', 0.02, -0.04, 0.06, 0, 0, 14), mAxle), 'motorShaft'));
  const pulleyGeo = (rOut: number, hole: number): THREE.BufferGeometry => {
    const prof: V2[] = [
      [hole, -0.025],
      [rOut, -0.025],
      [rOut, 0.025],
      [hole, 0.025],
      [hole, -0.025]
    ];
    const lg = lathe(prof, 40);
    lg.rotateX(PI / 2);
    const mk = (z: number): THREE.BufferGeometry => boxGeo(rOut * 0.45, rOut * 0.85, -0.006, 0.006, z - 0.0015, z + 0.0015);
    return merge([lg, mk(0.0265), mk(-0.0265)]);
  };
  const motorPulley = named(mesh(pulleyGeo(0.05 - 0.007, 0.02), mPulley), 'motorPulley');
  motorG.add(motorPulley);
  const shaftPulley = named(mesh(pulleyGeo(0.1 - 0.007, 0.025), mPulley), 'shaftPulley');
  shaftPulley.position.set(K.X, K.Y2, 0);
  add(shaftPulley);
  const beltPts = planar(openBeltPath([K.X, K.Y2], 0.1, [MX, K.Y2], 0.05), 0);
  const belt = new Belt(beltPts, { style: 'flat', width: 0.045, thickness: 0.014, marks: 0, widthDirs: beltPts.map(() => v3(0, 0, 1)) });
  belt.group.name = 'driveBelt';
  g.add(belt.group);

  // ───────────── 레일 ─────────────
  {
    const rails: THREE.BufferGeometry[] = [];
    const polys = [bandPoly(rideF(0, 0), 0, K.LR, 160, 0.035, 0.05), bandPoly(rideF(0, -R2), 0, K.LR, 160, 0.035, 0.05)];
    for (const p of polys) rails.push(...both((a, b) => xy(p, a, b), 0.395, 0.455));
    add(named(mesh(merge(rails), mChainRail), 'chainRails'));
    const trails: THREE.BufferGeometry[] = [];
    const tp = [bandPoly(rideF(-A_, -B_), A_, K.LR + A_, 160, 0.03, 0.042), bandPoly(rideF(A_, B_ - R2), -A_, K.LR - A_, 160, 0.03, 0.042)];
    for (const p of tp) trails.push(...both((a, b) => xy(p, a, b), 0.255, 0.315));
    add(named(mesh(merge(trails), mTrailRail), 'trailRails'));
    // 끝의 두 반원(안쪽: 타는 길, 바깥쪽: 돌아오는 길). 같은 z 로 레일에 이어진다
    const gd: THREE.BufferGeometry[] = [];
    const half = (cx: number, cy: number, a0: number, a1: number, r0: number, r1: number, z0: number, z1: number): THREE.BufferGeometry => {
      const gg = extrude(annularSector(r0, r1, a0, a1), z1 - z0, 0, 40);
      gg.translate(cx, cy, (z0 + z1) / 2);
      return gg;
    };
    for (const [z0, z1] of [
      [0.255, 0.315],
      [-0.315, -0.255]
    ] as const) {
      for (const [r0, r1] of [
        [K.RT - 0.042, K.RT - 0.03],
        [K.RT + 0.03, K.RT + 0.042]
      ] as const) {
        gd.push(half(K.X, K.Y2, -PI / 2, PI / 2, r0, r1, z0, z1));
        gd.push(half(-K.X, K.Y1, PI / 2, (3 * PI) / 2, r0, r1, z0, z1));
      }
    }
    add(named(mesh(merge(gd), mTrailRail), 'trailGuides'));
  }
  // 받침(기둥은 세 곳, 받침은 길의 접선을 따라 기운 상자)
  {
    const sup: THREE.BufferGeometry[] = [];
    for (const xk of [-1.2, 0, 1.2]) {
      const ang = K.rideAngleX(xk);
      const yc = K.rideY(xk);
      const zlo = xk === 0 ? 0.255 : 0.395;
      sup.push(...both((a, b) => rbox(xk, yc, ang, 0.02, 0.05, 0.064, a, b), zlo, 0.58));
      sup.push(...both((a, b) => rbox(xk, yc - R2, ang, 0.02, 0.05, 0.064, a, b), 0.395, 0.58));
      const angT = K.rideAngleX(xk + A_);
      const yT = K.rideY(xk + A_) - B_;
      if (xk === 0) sup.push(...both((a, b) => rbox(xk, yT, angT, 0.02, 0.042, 0.05, a, b), 0.255, 0.315));
      else {
        sup.push(...both((a, b) => rbox(xk, yT, angT, 0.02, 0.042, 0.056, a, b), 0.255, 0.58));
        const angR = K.rideAngleX(xk - A_);
        const yR = K.rideY(xk - A_) + B_ - R2;
        sup.push(...both((a, b) => rbox(xk, yR, angR, 0.02, 0.03, 0.042, a, b), 0.315, 0.58));
      }
      const top = yc - 0.057 / Math.cos(ang);
      sup.push(...both((a, b) => boxGeo(xk - 0.02, xk + 0.02, 0.18, top, a, b), 0.58, 0.62));
    }
    add(named(mesh(merge(sup), mSupport), 'railSupports'));
  }

  // ───────────── 틀판·덮개·바닥·빗살판 ─────────────
  const trussTop = (x: number): number => K.rideY(x) + 0.17;
  add(named(mesh(xBand(-2.1, 2.1, 0.02, trussTop, () => 0.18, -0.72, -0.66), mTruss), 'farTruss'));
  add(named(mesh(xBand(-2.1, 2.1, 0.02, trussTop, () => 0.18, 0.66, 0.7), mCover), 'nearCover'), nearG);
  {
    const lowPlate = (z0: number, z1: number): THREE.BufferGeometry => {
      const xs: number[] = [];
      for (let i = 0; i <= 6; i++) xs.push(-1.5 + (0.09 * i) / 6);
      const top: V2[] = [[-2.1, K.LD + 0.036], ...xs.map((x, i): V2 => {
        const t = i / 6;
        const s = t * t * (3 - 2 * t);
        return [x, K.LD + 0.036 - 0.022 * s];
      })];
      const bot: V2[] = top.map((p): V2 => [p[0], p[1] - 0.012]);
      return xy([...top, ...bot.reverse()], z0, z1);
    };
    const upPlate = (z0: number, z1: number): THREE.BufferGeometry => {
      const xs: number[] = [];
      for (let i = 0; i <= 6; i++) xs.push(1.356 + (0.144 * i) / 6);
      const top: V2[] = [...xs.map((x, i): V2 => {
        const t = i / 6;
        const s = t * t * (3 - 2 * t);
        return [x, K.LU + 0.015 + 0.021 * s];
      }), [2.1, K.LU + 0.036]];
      const bot: V2[] = top.map((p): V2 => [p[0], p[1] - 0.012]);
      return xy([...top, ...bot.reverse()], z0, z1);
    };
    add(named(mesh(merge([lowPlate(-0.66, 0.385), upPlate(-0.66, 0.385)]), mComb), 'combPlates'));
    add(named(mesh(merge([lowPlate(0.385, 0.66), upPlate(0.385, 0.66)]), mComb), 'combPlatesNear'), nearG);
    const teeth: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 12; k++) {
      const zc = -0.308 + 0.056 * k;
      teeth.push(boxGeo(-1.41, -1.38, K.LD - 0.006, K.LD + 0.004, zc - 0.008, zc + 0.008));
      teeth.push(boxGeo(1.33, 1.356, K.LU - 0.006, K.LU + 0.004, zc - 0.008, zc + 0.008));
    }
    add(named(mesh(merge(teeth), mTooth), 'combTeeth'));
  }
  // 난간: 먼 쪽은 늘, 가까운 쪽은 0단계만
  const skirtF = (z0: number, z1: number): THREE.BufferGeometry => xBand(-1.41, 1.356, 0.02, (x) => K.rideY(x) + 0.17, (x) => K.rideY(x) + 0.055, z0, z1);
  const deckF = (z0: number, z1: number): THREE.BufferGeometry => xBand(-2.1, 2.1, 0.02, (x) => K.rideY(x) + 0.17, (x) => K.rideY(x) + 0.16, z0, z1);
  const panelF = (z0: number, z1: number): THREE.BufferGeometry => xBand(-1.95, 1.95, 0.02, (x) => K.rideY(x) + 0.634, (x) => K.rideY(x) + 0.17, z0, z1);
  add(named(mesh(skirtF(-0.385, -0.37), mSkirt), 'skirtsFar'));
  add(named(mesh(deckF(-0.66, -0.385), mDeck), 'decksFar'));
  add(named(mesh(panelF(-0.535, -0.505), mPanelFar), 'railPanelsFar'));
  add(named(mesh(skirtF(0.37, 0.385), mSkirt), 'skirtsNear'), nearG);
  add(named(mesh(deckF(0.385, 0.66), mDeck), 'decksNear'), nearG);
  add(named(mesh(panelF(0.505, 0.535), mPanelNear), 'railPanelsNear'), nearG);
  // 손잡이 띠(고리)와 안쪽의 고정된 안내 면, 흰 표시
  add(named(mesh(handLoop(-0.012, 0.012, -0.505, -0.455), mHand), 'handrailsFar'));
  add(named(mesh(handLoop(-0.02, -0.012, -0.505, -0.47), mGuide), 'handrailGuidesFar'));
  add(named(mesh(handLoop(-0.012, 0.012, 0.455, 0.505), mHand), 'handrailsNear'), nearG);
  add(named(mesh(handLoop(-0.02, -0.012, 0.47, 0.505), mGuide), 'handrailGuidesNear'), nearG);
  const markFar = inst(boxGeo(-0.0175, 0.0175, 0.012, 0.016, -0.478, -0.458), mMark, 12, 'handrailMarksFar');
  const markNear = inst(boxGeo(-0.0175, 0.0175, 0.012, 0.016, 0.458, 0.478), mMark, 12, 'handrailMarksNear');
  markFar.castShadow = false;
  markNear.castShadow = false;
  add(markFar);
  add(markNear, nearG);
  // 비상 정지 단추(가까운 바깥 덮개 위)
  {
    add(named(mesh(cylGeo('z', 0.065, 0.7, 0.708, -1.75, 0.95, 32), mWhite), 'stopPlate'), nearG);
    add(named(mesh(cylGeo('z', 0.045, 0.7, 0.735, -1.75, 0.95, 28), mRed), 'stopButton'), nearG);
  }
  tip(nearG, 'tipStop', -1.75, 0.95, 0.737);
  tip(nearG, 'tipHandrail0', -0.15, 2.058, -0.48);
  tip(nearG, 'tipCombL', -1.65, K.LD + 0.037, -0.25);
  // 지시선 자리: 고정된 부품의 면
  // 설계표의 (1.64, 1.375)는 앞쪽 축 기둥 뒤에 가려져 기둥을 가리키는 것처럼 보여, 같은 테(중심에서 0.284) 위의 오른쪽 아래 자리로 옮겼다
  tip(g, 'tipDriveSprocket', 1.841, 1.475, 0.518);
  tip(g, 'tipLowerSprocket', -1.626, 0.94, 0.518);
  tip(g, 'tipChain', 0, 0.8404, 0.539);
  tip(g, 'tipChainRail1', -0.25, 1.286, 0.456);
  tip(g, 'tipCombR', 1.63, K.LU + 0.037, 0.36);
  tip(g, 'tipHandrail1', -1.15, K.LD + 0.55, -0.454);
  tip(g, 'tipMotor', 1.04, 1.66, 0.232);
  tip(g, 'tipRailChain3', -1.28, K.Y1 + K.R - 0.042, 0.456);
  tip(g, 'tipRailTrail3', -1.32, K.Y1 + K.R - B_ - 0.036, 0.316);

  // 3단계 설명선(실제 부품이 아니다)
  const guide3 = named(new THREE.Group(), 'railGuide3');
  g.add(guide3);
  {
    const mPurple = glow(0x8c4ac7, 0.8);
    mPurple.depthTest = false;
    mPurple.depthWrite = false;
    const y0 = K.Y1 + K.R;
    const line = named(mesh(boxGeo(-0.003, 0.003, y0 - B_, y0, 0.487, 0.493), mPurple), 'gapLine');
    const dot = named(mesh(new THREE.SphereGeometry(0.012, 14, 10), mPurple), 'parallelDot');
    dot.position.set(0, K.rideY(0), 0.49);
    line.position.x = -1.28;
    for (const o of [line, dot]) {
      o.renderOrder = 8;
      o.castShadow = false;
      o.receiveShadow = false;
      o.userData.noAO = true;
      setMM(o, { kind: 'flow' });
      guide3.add(o);
    }
  }

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: ((w: THREE.Group) => void) | null;
    show: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, pos: [number, number, number] | ((w: THREE.Group) => void), show: () => boolean = () => true): void => {
    const wr = named(new THREE.Group(), `label${st}_${text}`);
    wr.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? noLeader : target));
    wr.scale.setScalar(k);
    if (Array.isArray(pos)) wr.position.set(pos[0], pos[1], pos[2]);
    tagRoot.add(wr);
    labs.push({ w: wr, stage: st, place: Array.isArray(pos) ? null : pos, show });
  };

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const st = K.newState();
  const follow: [number, number, number] = [0, 0, 0];
  let gx = 0;
  let gy = 0;
  let gphi = 0;
  let gOnRide = false;
  let gFlat = false;
  const flatPhi = (p: number): boolean => p < 1e-3 || p > TAU - 1e-3;
  const rideOk = (xa: number, xb: number): boolean => gOnRide && gFlat && gx >= xa && gx <= xb;
  // 0단계
  addLab(0, '손잡이 띠', 0.85, 'tipHandrail0', [-0.95, 2.45, 0]);
  addLab(0, '계단', 0.85, 'tipTread0', [0.15, 2.75, 0], () => rideOk(-1.3, 1.3));
  addLab(0, '빗살판', 0.85, 'tipCombL', [-2.15, 1.75, -0.6]);
  addLab(0, '비상 정지 단추', 0.85, 'tipStop', [-1.1, 0.4, 1.1]);
  // 1단계
  addLab(1, '구동 톱니바퀴', 0.65, 'tipDriveSprocket', [1.6, 1.0, 0.65]);
  addLab(1, '아래쪽 톱니바퀴', 0.65, 'tipLowerSprocket', [-1.45, 1.36, 0.65]);
  addLab(1, '끄는 사슬', 0.65, 'tipChain', [0.22, 0.62, 0.65]);
  addLab(1, '사슬 바퀴 레일', 0.65, 'tipChainRail1', [0.3, 1.22, 0.65]);
  addLab(1, '계단', 0.65, 'tipTread1', [-0.35, 1.9, 0.4], () => rideOk(-1.3, 1.3));
  addLab(1, '빗살판', 0.65, 'tipCombR', [1.28, 2.42, 0.4]);
  addLab(1, '손잡이 띠', 0.65, 'tipHandrail1', [-1.15, 1.98, -0.4]);
  addLab(1, '모터', 0.65, 'tipMotor', [0.62, 1.48, 0.65]);
  // 2단계: 세 이름표는 계단과 함께 돌아 자리가 바뀌므로, 서로 겹치는 때에는 번호가 큰 쪽을 부드럽게 줄여 숨긴다
  const L2: [string, number, number][] = [
    ['사슬 바퀴', 0.21, -0.17],
    ['따라가는 바퀴', -0.31, -0.15],
    ['계단 윗면', -0.13, 0.19]
  ];
  const l2x = [0, 0, 0];
  const l2y = [0, 0, 0];
  const l2s = [1, 1, 1];
  const smooth = (x: number): number => {
    const v = Math.max(0, Math.min(1, x));
    return v * v * (3 - 2 * v);
  };
  const layout2 = (): void => {
    const th = -gphi;
    const c = Math.cos(th);
    const s = Math.sin(th);
    for (let k = 0; k < 3; k++) {
      const [, lx, ly] = L2[k]!;
      l2x[k] = gx + lx * c - ly * s;
      l2y[k] = gy + lx * s + ly * c;
      l2s[k] = 1;
    }
    for (let b = 1; b < 3; b++) {
      for (let a = 0; a < b; a++) {
        const dx = Math.abs(l2x[a]! - l2x[b]!) - (L2W[a]! + L2W[b]!);
        const dy = Math.abs(l2y[a]! - l2y[b]!) - 2 * L2H;
        l2s[b] = Math.min(l2s[b]!, smooth(Math.max(dx, dy) / 0.05));
      }
    }
  };
  const L2W = L2.map(([t]) => ((0.55 + t.length * 0.14) * 0.3) / 2);
  const L2H = (0.34 * 0.3) / 2;
  L2.forEach(([text], k) => {
    const tg = ['tipWheelC', 'tipWheelT', 'tipEdge'][k]!;
    addLab(2, text, 0.3, tg, (w) => {
      w.position.set(l2x[k]!, l2y[k]!, 0.56);
      w.scale.setScalar(0.3 * Math.max(0.001, l2s[k]!));
      w.visible = l2s[k]! > 0.02;
    });
  });
  // 3단계
  addLab(3, '사슬 바퀴 레일', 0.42, 'tipRailChain3', [-1.32, 0.62, 0.55]);
  addLab(3, '따라가는 바퀴 레일', 0.42, 'tipRailTrail3', [-0.72, 0.5, 0.55]);
  addLab(3, '레일 사이가 넓음', 0.42, null, [-1.3, 1.22, 0.5]);
  addLab(3, '나란한 두 레일', 0.42, null, [-0.12, 0.98, 0.5]);
  addLab(3, '계단 앞면', 0.42, 'tipRiser', [-0.55, 1.62, 0.4], () => rideOk(-1.4, 0.15));

  // ───────────── 그리기 ─────────────
  const apply = (): void => {
    const c = K.mod(tm, K.T);
    const th = K.solve(c, st);
    // 계단 30개
    for (let k = 0; k < K.NS; k++) {
      const hphi = -st.sphi[k]! / 2;
      TMP_Q.set(0, 0, Math.sin(hphi), Math.cos(hphi));
      TMP_P.set(st.sx[k]!, st.sy[k]! - YO, 0);
      TMP_M.compose(TMP_P, TMP_Q, ONE);
      for (const im of stairMeshes) im.setMatrixAt(k, TMP_M);
    }
    for (const im of stairMeshes) im.instanceMatrix.needsUpdate = true;
    // 사슬: 칸 번호 id 의 핀은 j = (id + m) mod 90 번 자리에 있다
    for (let id = 0; id < K.NP; id++) {
      const j = K.slot(id, st.m);
      const jn = K.slot(id + 1, st.m);
      const ang = Math.atan2(st.py[jn]! - st.py[j]!, st.px[jn]! - st.px[j]!);
      TMP_Q.set(0, 0, Math.sin(ang / 2), Math.cos(ang / 2));
      TMP_P.set(st.px[j]!, st.py[j]! - YO, 0);
      TMP_M.compose(TMP_P, TMP_Q, ONE);
      if (id % 2 === 0) linkEven.setMatrixAt(id >> 1, TMP_M);
      else linkOdd.setMatrixAt(id >> 1, TMP_M);
      TMP_M.makeTranslation(st.px[j]!, st.py[j]! - YO, 0);
      pinBarrel.setMatrixAt(id, TMP_M);
    }
    for (let i = 0; i < smallIds.length; i++) {
      const j = K.slot(smallIds[i]!, st.m);
      TMP_M.makeTranslation(st.px[j]!, st.py[j]! - YO, 0);
      pinSmall.setMatrixAt(i, TMP_M);
    }
    linkEven.instanceMatrix.needsUpdate = true;
    linkOdd.instanceMatrix.needsUpdate = true;
    pinBarrel.instanceMatrix.needsUpdate = true;
    pinSmall.instanceMatrix.needsUpdate = true;
    // 톱니바퀴·모터·띠
    sprR.rotation.z = -th;
    sprL.rotation.z = -th;
    shaftPulley.rotation.z = -th;
    motorPulley.rotation.z = -2 * th;
    belt.setOffset(-0.1 * th);
    // 손잡이의 흰 표시
    for (let k = 0; k < 12; k++) {
      const u = (k * K.HR_L) / 12 + (K.HR_L * c) / K.T;
      K.hand(u, tmpR);
      const x = tmpR[0]!;
      const y = tmpR[1]!;
      K.hand(u + 0.01, tmpR);
      const a = Math.atan2(tmpR[1]! - y, tmpR[0]! - x);
      TMP_Q.set(0, 0, Math.sin(a / 2), Math.cos(a / 2));
      TMP_P.set(x, y - YO, 0);
      TMP_M.compose(TMP_P, TMP_Q, ONE);
      markFar.setMatrixAt(k, TMP_M);
      markNear.setMatrixAt(k, TMP_M);
    }
    markFar.instanceMatrix.needsUpdate = true;
    markNear.instanceMatrix.needsUpdate = true;
    // 초록 계단
    gx = st.sx[K.GREEN]!;
    gy = st.sy[K.GREEN]!;
    gphi = st.sphi[K.GREEN]!;
    gOnRide = st.gs >= K.L - K.LR;
    gFlat = flatPhi(gphi);
    greenG.position.set(gx, gy, 0);
    greenG.rotation.z = -gphi;
    follow[0] = gx;
    follow[1] = gy;
    follow[2] = 0;
    // 이름표
    if (stage === 2) layout2();
    for (const l of labs) {
      const on = l.stage === stage && l.show();
      l.w.visible = on;
      if (on && l.place !== null) l.place(l.w);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    nearG.visible = stage === 0;
    wheelLink.visible = stage === 2;
    guide3.visible = stage === 3;
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const phiText = (): string => {
    const p = gphi;
    if (gOnRide && flatPhi(p)) {
      const u = st.gs - (K.L - K.LR);
      return u < K.F || u > K.LR - K.F ? '평평한 곳' : '윗면이 수평인 채 올라감';
    }
    if (Math.abs(p - PI) < 1e-4) return '뒤집혀 돌아오는 중';
    return '레일을 따라 뒤집히는 중';
  };
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage <= 1) {
      out.push({ label: '초록 계단', value: phiText() });
      if (stage === 1) out.push({ label: '계단과 손잡이의 빠르기', value: '1 : 1' });
    } else if (stage === 2) {
      out.push({ label: '두 바퀴 사이의 거리', value: '늘 같음' });
      const pp = gphi > PI ? gphi - TAU : gphi;
      out.push({ label: '윗면의 기울기', value: Math.abs(gphi - PI) < 1e-6 ? '180°(뒤집힘)' : `${Math.round((180 * pp) / PI)}°` });
    } else {
      out.push({ label: '레일의 높이 차', value: '평평한 곳에서 크고 비탈에서는 거의 0' });
      out.push({ label: '타는 동안 계단 윗면', value: '늘 수평' });
    }
    const principle = [
      '계단의 위쪽에는 사슬에 이어진 바퀴가, 아래쪽에는 따라가는 바퀴가 있어요. 서로 다른 레일을 굴러서 비탈에서도 윗면을 수평으로 유지해요.',
      '사슬은 파란 바퀴의 축을 끌고 주황 바퀴는 따라가요. 끝에서는 안내 레일이 계단을 천천히 뒤집어 아래쪽 길로 보내요.',
      '노란 선의 양 끝에는 두 바퀴의 중심이 있어요. 거리는 바뀌지 않지만 레일이 두 중심의 높이를 바꾸면 계단도 기울어요. 타는 동안에는 선의 방향이 그대로예요.',
      '계단을 기울이지 않으려면 두 바퀴가 늘 같은 방향과 거리만큼 떨어져야 해요. 이 모형에서는 끝에서 주황 레일을 낮추고, 비탈에서는 두 레일을 나란히 놓아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '노란 선 안에 서고 손잡이를 잡으세요. 걷거나 뛰지 마세요. 풀린 신발 끈, 부드러운 신발, 긴 옷자락이 틈에 끼지 않게 조심하세요. 손이나 발을 빗살판에 가까이 대지 마세요.' });
    out.push({ label: '메모', value: '사람이 다치거나 끼이면 주위에 알리고 비상 정지 단추를 누르세요. 위급하지 않을 때는 누르지 마세요.' });
    out.push({
      label: '메모',
      value:
        stage <= 1
          ? '비탈을 짧게, 계단을 크게 그렸어요. 끝에서 계단이 돌며 솟는 만큼 바닥판을 높게 했어요. 실제로는 빗살판과 계단 높이를 더 잘 맞춰요. 빗살판에 걸린 물건을 알아채는 스위치가 있는 제품도 있지만 이 그림에서는 뺐어요.'
          : '두 바퀴의 높이와 레일의 간격은 제품마다 달라요. 어떤 구조는 비탈에서 두 레일을 더 벌리고 끝에서 거의 한 줄로 모아요.'
    });
    out.push({
      label: '메모',
      value:
        stage <= 1
          ? '손잡이 띠는 계단과 같은 빠르기로 움직이게 만들어요. 실제로는 닳거나 미끄러져 조금 다를 수 있어요. 손잡이를 움직이는 장치는 생략했어요.'
          : '노란 선과 보라색 표시는 설명하려고 그린 거예요. 바퀴가 스스로 도는 모습은 생략했어요. 바퀴를 누르는 위쪽 레일, 사슬을 당기는 장치와 브레이크도 뺐어요.'
    });
    return out;
  };

  const views = [
    { pos: [-3.95, 2.95, 4.15] as [number, number, number], target: [0, 1.1, 0] as [number, number, number] },
    { pos: [0.15, 2.15, 5.55] as [number, number, number], target: [0, 1.38, 0] as [number, number, number] },
    { pos: [0.08, 0.3, 1.72] as [number, number, number], target: [-0.02, -0.01, 0.25] as [number, number, number] },
    { pos: [-0.62, 1.62, 2.55] as [number, number, number], target: [-0.72, 1.1, 0.3] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '타고 올라가기', hint: '평평하게 나온 계단이 비탈에서는 층이 져요. 꼭대기에서는 다시 평평해져 빗살판으로 들어가요.', view: views[0]! },
      { id: 'loop', label: '속을 한 바퀴', hint: '초록 계단이 한 바퀴 도는 것을 보세요. 사람이 타지 않는 아래쪽에서는 뒤집혀 돌아와요.', view: views[1]! },
      { id: 'follow', label: '계단 하나 따라가기', hint: '노란 선은 파란 바퀴와 주황 바퀴를 이어요. 길이는 늘 같고, 레일이 선의 방향을 정해요.', view: views[2]! },
      { id: 'rails', label: '두 레일의 높이', hint: '왼쪽 평평한 곳에서는 두 레일의 높이가 달라요. 비탈에서는 거의 같은 높이로 나란해져요.', view: views[3]! }
    ],
    setStage,
    notes,
    followPoint(): readonly [number, number, number] | null {
      return stage === 2 ? follow : null;
    },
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
