// 149 도르래 활 — 활 팔 끝의 치우친 캠이 돌며 줄을 내주어, 당길 때 힘이 커졌다가 끝에서 줄어든다.
// 설계표 docs/modern100-sheets/149.md · 식은 kit/k149.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 10 초). 쏘지 않고 천천히 되돌린다.
// 캠이 돈 각은 줄 길이가, 활 팔이 굽은 양은 케이블 길이가 지키도록 푼 표(k149)에서 읽는다. 놓았을 때 줄은 곧게 선다.
// 조작 칸(모든 단계) 「당기기」: 손으로 바꾸면 자동이 멈추고 그 길이로 부드럽게 따라간다. 「자동으로 보기」는 시작 값에서 지금의 자동 값으로 섞어 이어 붙인다.
// 좌표는 그림 좌표(활은 z 0 평면, 화살은 −x 쪽으로 당김). 카메라는 +z 쪽에서 본다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k149';

const DEG = K.DEG;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const PURPLE = 0x7a4fd0;
const GREEN = 0x1fae5a; // 줄 쪽 팔
const YELLOW = 0xf2c418; // 케이블 쪽 팔
const CABLE = 0xd8344c; // 케이블(빨강)
const STRING = 0x22325a; // 활줄(남색)
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** 케이블 z: 위 감는 판의 케이블(A)과 아래 감는 판의 케이블(B). 둘 다 캠 앞, 가운데에서 엇갈린다 */
const ZA = 0.04;
const ZB = 0.052;
const CABLE_R = 0.005;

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

/** 깊이 검사를 끄고 나중에 그리는 표시(화살표·팔 막대) */
function overlay(o: THREE.Object3D): void {
  o.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
    const m = c as THREE.Mesh;
    if (m.isMesh === true) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 8;
    }
  });
}

/** +x 방향 화살표(길이를 바꿀 수 있다) */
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
  const barG = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.045, 0.09, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.045, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
  grp.add(bar, head);
  overlay(grp);
  setMM(grp, { kind: 'arrow' });
  return { grp, bar, head };
}
function setArrowLen(a: Arrow, len: number): void {
  const l = Math.max(0.01, len - 0.09);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

/** 두 점 사이의 곧은 막대(길이 1 짜리 x 방향 원기둥을 늘려 쓴다) */
function setSeg(m: THREE.Object3D, a: K.V2, b: K.V2, z: number): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);
  m.rotation.z = Math.atan2(dy, dx);
  m.scale.set(Math.max(1e-4, Math.hypot(dx, dy)), 1, 1);
}
const unitRod = (r: number): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(r, r, 1, 10);
  g.rotateZ(-Math.PI / 2);
  return g;
};

/** 점열을 따라 늘어나는 가는 관(활줄·케이블). 점 개수가 고정이라 위치만 고쳐 쓴다 */
interface Tube {
  m: THREE.Mesh;
  pos: Float32Array;
  nrm: Float32Array;
  n: number;
  r: number;
  z: number;
}
const TUBE_SIDES = 8;
function makeTube(n: number, r: number, z: number, name: string, mat: THREE.Material): Tube {
  const pos = new Float32Array(n * TUBE_SIDES * 3);
  const nrm = new Float32Array(n * TUBE_SIDES * 3);
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < TUBE_SIDES; j++) {
      const a = i * TUBE_SIDES + j;
      const b = i * TUBE_SIDES + ((j + 1) % TUBE_SIDES);
      const c = (i + 1) * TUBE_SIDES + j;
      const d = (i + 1) * TUBE_SIDES + ((j + 1) % TUBE_SIDES);
      idx.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setIndex(idx);
  const m = named(mesh(geo, mat), name);
  m.frustumCulled = false;
  return { m, pos, nrm, n, r, z };
}
function setTube(t: Tube, pts: K.V2[]): void {
  const n = t.n;
  for (let i = 0; i < n; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[Math.min(n - 1, i + 1)]!;
    let tx = p1[0] - p0[0];
    let ty = p1[1] - p0[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    const nx = -ty;
    const ny = tx;
    const p = pts[i]!;
    for (let j = 0; j < TUBE_SIDES; j++) {
      const ph = (j / TUBE_SIDES) * Math.PI * 2;
      const c = Math.cos(ph);
      const s = Math.sin(ph);
      const o = (i * TUBE_SIDES + j) * 3;
      t.nrm[o] = c * nx;
      t.nrm[o + 1] = c * ny;
      t.nrm[o + 2] = s;
      t.pos[o] = p[0] + t.r * c * nx;
      t.pos[o + 1] = p[1] + t.r * c * ny;
      t.pos[o + 2] = t.z + t.r * s;
    }
  }
  const geo = t.m.geometry;
  (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  (geo.getAttribute('normal') as THREE.BufferAttribute).needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/** 그래프 판 앞면 그림(캔버스): 1000 픽셀 = 세계 1. 판 x −2.20~−1.15, y 2.05~2.85 (x ±2.2 안) */
const PANEL = { x0: -2.2, x1: -1.15, y0: 2.05, y1: 2.85 };
const FONT = '"Malgun Gothic","Noto Sans KR","Apple SD Gothic Neo",sans-serif';
function graphTexture(): THREE.CanvasTexture {
  const W = Math.round((PANEL.x1 - PANEL.x0) * 1000);
  const H = Math.round((PANEL.y1 - PANEL.y0) * 1000);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fbfbf8';
  x.fillRect(0, 0, W, H);
  const px = (wx: number): number => (wx - PANEL.x0) * 1000;
  const py = (wy: number): number => (PANEL.y1 - wy) * 1000;
  // 격자
  x.strokeStyle = '#d9dee3';
  x.lineWidth = 3;
  for (const f of [0.25, 0.5, 0.75, 1]) {
    x.beginPath();
    x.moveTo(px(K.GX0), py(K.graphY(f)));
    x.lineTo(px(K.GX1), py(K.graphY(f)));
    x.stroke();
  }
  for (const u of [0.25, 0.5, 0.75, 1]) {
    x.beginPath();
    x.moveTo(px(K.graphX(u * K.SMAX)), py(K.GY0));
    x.lineTo(px(K.graphX(u * K.SMAX)), py(K.GY1));
    x.stroke();
  }
  // 축
  x.strokeStyle = '#2b2f33';
  x.lineWidth = 6;
  x.beginPath();
  x.moveTo(px(K.GX0) - 4, py(K.GY0));
  x.lineTo(px(K.GX1) + 22, py(K.GY0));
  x.moveTo(px(K.GX0), py(K.GY0) + 4);
  x.lineTo(px(K.GX0), py(K.GY1) - 22);
  x.stroke();
  x.fillStyle = '#2b2f33';
  x.beginPath();
  x.moveTo(px(K.GX1) + 34, py(K.GY0));
  x.lineTo(px(K.GX1) + 12, py(K.GY0) - 11);
  x.lineTo(px(K.GX1) + 12, py(K.GY0) + 11);
  x.fill();
  x.beginPath();
  x.moveTo(px(K.GX0), py(K.GY1) - 34);
  x.lineTo(px(K.GX0) - 11, py(K.GY1) - 12);
  x.lineTo(px(K.GX0) + 11, py(K.GY1) - 12);
  x.fill();
  // 글자
  x.fillStyle = '#2b2f33';
  x.font = `bold 40px ${FONT}`;
  x.textBaseline = 'middle';
  x.textAlign = 'center';
  x.fillText('당긴 거리', (px(K.GX0) + px(K.GX1)) / 2, py(K.GY0) + 36);
  x.save();
  x.translate(px(K.GX0) - 38, (py(K.GY0) + py(K.GY1)) / 2);
  x.rotate(-Math.PI / 2);
  x.fillText('손에 드는 힘', 0, 0);
  x.restore();
  // 눈금 글자는 「당긴 거리」와 같은 줄에(판 아래 끝에서 잘리지 않게)
  x.font = `bold 32px ${FONT}`;
  x.textAlign = 'center';
  x.fillText('0', px(K.GX0), py(K.GY0) + 36);
  x.textAlign = 'right';
  x.fillText('다 당김', px(K.GX1) + 40, py(K.GY0) + 36);
  x.textAlign = 'left';
  x.fillStyle = '#6a737c';
  x.fillText('가장 큰 힘', px(K.GX0) + 14, py(K.GY1) + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 「힘이 줄어든 곳」 글자 띠 그림 */
function bandTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 400;
  c.height = 84;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff4c9';
  x.fillRect(0, 0, 400, 84);
  x.strokeStyle = '#2b2f33';
  x.lineWidth = 5;
  x.strokeRect(2.5, 2.5, 395, 79);
  x.fillStyle = '#2b2f33';
  x.font = `bold 42px ${FONT}`;
  x.textBaseline = 'middle';
  x.textAlign = 'left';
  x.fillText('힘이 줄어든 곳', 18, 44);
  x.beginPath();
  x.moveTo(362, 14);
  x.lineTo(386, 54);
  x.lineTo(338, 54);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface St {
  s: number;
  F: number;
  w: number;
  th: number;
  axU: K.V2;
  axL: K.V2;
  sp: K.StringPose;
  cp: K.CablePose;
  handEnd: number;
}

interface TagDef {
  stage: number;
  text: string;
  k: number;
  pos: (st: St) => [number, number, number];
  target: string | null;
  show?: (st: St) => boolean;
}

export default function buildD149(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 1.4));

  // ───────────── 재질 ─────────────
  const matRiser = paint(0x4b5966, { roughness: 0.5 });
  const matGrip = paint(0x3a3f45, { roughness: 0.85, metalness: 0.02 });
  const matRest = paint(0x8a949e);
  const matLimb = paint(0x2b2f33, { roughness: 0.45 });
  const matAxle = steel();
  const matDot = paint(0xf6f6f2, { roughness: 0.5 });
  const matCam = paint(0xb4bec8, { metalness: 0.5, roughness: 0.35 });
  const matPeg = paint(0x2b2f33);
  const matDisc = paint(0x66727e, { metalness: 0.35, roughness: 0.4 });
  const matString = paint(STRING, { roughness: 0.7 });
  matString.side = THREE.DoubleSide;
  const matCable = paint(CABLE, { roughness: 0.55 });
  matCable.side = THREE.DoubleSide;
  const matShaft = paint(BLUE, { roughness: 0.4 });
  const matVane = paint(ORANGE, { roughness: 0.6 });
  matVane.side = THREE.DoubleSide;
  const matHand = paint(0xe8b896, { roughness: 0.7 });
  const matStand = paint(0x7d8a96);
  const matPanel = paint(0xf2f2ee, { roughness: 0.6 });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // ───────────── 손잡이 몸통 · 화살 받침 · 받침대 ─────────────
  // 몸통은 옆에서 본 매끈한 윤곽을 z −.058~−.024 로 두께를 준 판(화살이 몸통 앞(z 0)으로 지나간다). 손잡이 자리는 위·아래가 굵고
  // 창(화살이 지나는 곳) 둘레는 가늘다. 손잡이 고무는 양면에 붙인 얇은 판. 끝에는 활 팔을 끼우는 받이(z ±.085)
  {
    const sh = new THREE.Shape();
    sh.moveTo(0.45, 1.1);
    sh.lineTo(0.55, 1.1);
    sh.bezierCurveTo(0.585, 1.25, 0.585, 1.45, 0.568, 1.62);
    sh.bezierCurveTo(0.562, 1.66, 0.56, 1.68, 0.56, 1.7);
    sh.lineTo(0.56, 2.0);
    sh.bezierCurveTo(0.566, 2.12, 0.574, 2.25, 0.55, 2.34);
    sh.lineTo(0.45, 2.34);
    sh.bezierCurveTo(0.432, 2.22, 0.468, 2.08, 0.488, 1.98);
    sh.lineTo(0.488, 1.74);
    sh.bezierCurveTo(0.472, 1.67, 0.43, 1.63, 0.42, 1.52);
    sh.bezierCurveTo(0.41, 1.36, 0.43, 1.2, 0.45, 1.1);
    const bev = 0.006;
    const body = new THREE.ExtrudeGeometry(sh, { depth: 0.034 - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.7, bevelOffset: -bev * 0.7, bevelSegments: 3, curveSegments: 24 });
    body.translate(0, 0, -0.058 + bev);
    add(merge([body, rboxGeo(0.45, 0.55, 2.2, 2.34, -0.085, 0.085, 0.03, 0.01), rboxGeo(0.45, 0.55, 1.1, 1.24, -0.085, 0.085, 0.03, 0.01)]), matRiser, 'riser');
    const grip = (z0: number, z1: number): THREE.BufferGeometry => rboxGeo(0.436, 0.566, 1.41, 1.61, z0, z1, 0.004, 0.002);
    add(merge([grip(-0.063, -0.058), grip(-0.024, -0.019)]), matGrip, 'grip');
  }
  add(boxGeo(0.46, 0.52, 1.69, 1.708, -0.026, 0.012), matRest, 'rest');
  add(
    merge([cylGeo('y', 0.03, 0.18, 1.37, 0.45, -0.2, 24), boxGeo(0.42, 0.48, 1.28, 1.34, -0.2, -0.0575)]),
    matStand,
    'bowStand'
  );

  // ───────────── 활 팔(굴대를 따라 굽는다) ─────────────
  const makeLimb = (name: string): { g: THREE.Group; plates: THREE.Mesh[]; bosses: THREE.Mesh[] } => {
    const grp = named(new THREE.Group(), name);
    const plates: THREE.Mesh[] = [];
    const bosses: THREE.Mesh[] = [];
    for (const [z0, z1, side] of [
      [0.06, 0.09, 'F'],
      [-0.09, -0.06, 'B']
    ] as [number, number, string][]) {
      const p = named(mesh(boxGeo(0, 1, -0.025, 0.025, z0, z1), matLimb), `${name}Plate${side}`);
      const b = named(mesh(cylGeo('z', 0.035, z0, z1, 0, 0, 24), matLimb), `${name}Boss${side}`);
      grp.add(p, b);
      plates.push(p);
      bosses.push(b);
    }
    g.add(grp);
    return { g: grp, plates, bosses };
  };
  const limbTop = makeLimb('limbTop');
  const limbBot = makeLimb('limbBot');
  const placeLimb = (l: { g: THREE.Group; plates: THREE.Mesh[]; bosses: THREE.Mesh[] }, root: K.V2, tip: K.V2): void => {
    const dx = tip[0] - root[0];
    const dy = tip[1] - root[1];
    const len = Math.hypot(dx, dy);
    l.g.position.set(root[0], root[1], 0);
    l.g.rotation.z = Math.atan2(dy, dx);
    for (const p of l.plates) p.scale.x = len;
    for (const b of l.bosses) b.position.x = len;
  };

  // ───────────── 굴대 · 캠 · 케이블 감는 판 ─────────────
  const makeAxle = (name: string): THREE.Group => {
    const grp = named(new THREE.Group(), name);
    add(cylGeo('z', 0.012, -0.094, 0.094, 0, 0, 16), matAxle, `${name}Rod`, grp);
    add(cylGeo('z', 0.02, 0.094, 0.0955, 0, 0, 20), matDot, `${name}Dot`, grp);
    g.add(grp);
    return grp;
  };
  const axleTop = makeAxle('axleTop');
  const axleBot = makeAxle('axleBot');

  // 캠: 굴대에서 .08 비켜 단 둥근 판. 뒤쪽 테(r .18)와 몸(r .165) 사이가 줄 홈이다(앞쪽 테는 감긴 줄이 보이게 뺐다).
  // 캠 앞에 케이블 감는 작은 판(r .053, 굴대에서 .04 비켜 닮)이 함께 돈다. ys = 1 위, −1 아래(y 거울)
  const makeCam = (name: string, ys: 1 | -1): THREE.Group => {
    const grp = named(new THREE.Group(), name);
    const cx = K.CAM_OFF * Math.cos(K.CAM_PHI0);
    const cy = ys * K.CAM_OFF * Math.sin(K.CAM_PHI0);
    add(merge([cylGeo('z', K.CAM_R, -0.03, -0.02, cx, cy, 64), cylGeo('z', K.CAM_BODY, -0.02, 0.03, cx, cy, 64)]), matCam, `${name}Wheel`, grp);
    const pa = ys * K.STRING_PEG;
    add(cylGeo('z', 0.011, -0.022, 0.034, cx + K.RS * Math.cos(pa), cy + K.RS * Math.sin(pa), 16), matPeg, `${name}Peg`, grp);
    const dx = K.DISC_OFF * Math.cos(K.DISC_PHI0);
    const dy = ys * K.DISC_OFF * Math.sin(K.DISC_PHI0);
    add(cylGeo('z', K.DISC_BODY, 0.03, 0.058, dx, dy, 40), matDisc, `${name}Disc`, grp);
    const ca = ys * K.CABLE_PEG;
    const zc = ys === 1 ? ZA : ZB;
    add(cylGeo('z', 0.008, zc - 0.006, zc + 0.006, dx + K.RC * Math.cos(ca), dy + K.RC * Math.sin(ca), 12), matPeg, `${name}CablePeg`, grp);
    g.add(grp);
    return grp;
  };
  const camTop = makeCam('camTop', 1);
  const camBot = makeCam('camBot', -1);

  // ───────────── 활줄 · 케이블 ─────────────
  const ARC_N = 48;
  const strUp = makeTube(2 + ARC_N, 0.009, 0, 'stringTop', matString);
  const strLo = makeTube(2 + ARC_N, 0.009, 0, 'stringBot', matString);
  const CAB_N = 40;
  const cabA = makeTube(2 + CAB_N, CABLE_R, ZA, 'cableA', matCable);
  const cabB = makeTube(2 + CAB_N, CABLE_R, ZB, 'cableB', matCable);
  g.add(strUp.m, strLo.m, cabA.m, cabB.m);
  const ptsU: K.V2[] = [];
  const ptsL: K.V2[] = [];
  for (let i = 0; i < 2 + ARC_N; i++) {
    ptsU.push([0, 0]);
    ptsL.push([0, 0]);
  }
  const ptsA: K.V2[] = [];
  const ptsB: K.V2[] = [];
  for (let i = 0; i < 2 + CAB_N; i++) {
    ptsA.push([0, 0]);
    ptsB.push([0, 0]);
  }

  // ───────────── 팔 길이 표시(캠과 케이블 단계): 굴대에서 줄·케이블 곧은 선까지 내린 수선 ─────────────
  const armGrp = named(new THREE.Group(), 'armMarks');
  g.add(armGrp);
  const armMat = (c: number): THREE.MeshBasicMaterial => {
    const m = new THREE.MeshBasicMaterial({ color: c });
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const armS = named(mesh(unitRod(0.008), armMat(GREEN)), 'armString');
  const armC = named(mesh(unitRod(0.008), armMat(YELLOW)), 'armCable');
  const footS = named(mesh(new THREE.SphereGeometry(0.014, 14, 10), armMat(GREEN)), 'armStringFoot');
  const footC = named(mesh(new THREE.SphereGeometry(0.014, 14, 10), armMat(YELLOW)), 'armCableFoot');
  armGrp.add(armS, armC, footS, footC);
  overlay(armGrp);
  setMM(armGrp, { kind: 'arrow' });

  // ───────────── 화살과 손 ─────────────
  const arrowG = named(new THREE.Group(), 'arrow');
  arrowG.position.y = K.NOCK_Y;
  g.add(arrowG);
  add(cylGeo('x', 0.012, 0, 2.02, 0, 0, 14), matShaft, 'arrowShaft', arrowG);
  {
    const tip = new THREE.ConeGeometry(0.02, 0.08, 16);
    tip.rotateZ(-Math.PI / 2);
    tip.translate(2.06, 0, 0);
    add(tip, matAxle, 'arrowHead', arrowG);
    // 깃 세 장: 하나는 뒤(−z), 둘은 위·아래로 비스듬히 — 앞쪽(+z)을 지나는 케이블에 닿지 않게
    const vanes: THREE.BufferGeometry[] = [];
    for (const a of [-90, 30, 150]) {
      const v = new THREE.BoxGeometry(0.15, 0.042, 0.004);
      v.translate(0.125, 0.031, 0);
      v.rotateX(a * DEG);
      vanes.push(v);
    }
    add(merge(vanes), matVane, 'arrowVanes', arrowG);
  }
  const handG = named(new THREE.Group(), 'hand');
  handG.position.y = K.NOCK_Y;
  g.add(handG);
  add(
    merge([
      boxGeo(-0.14, -0.12, -0.12, 0.12, -0.01, 0.01),
      boxGeo(-0.02, 0.004, -0.12, 0.12, -0.01, 0.01),
      boxGeo(-0.14, 0.004, 0.1, 0.12, -0.01, 0.01),
      boxGeo(-0.14, 0.004, -0.12, -0.1, -0.01, 0.01)
    ]),
    matHand,
    'handHook',
    handG
  );
  const handArrow = makeArrow('handArrow', PURPLE);
  handArrow.grp.rotation.y = Math.PI; // −x 쪽
  g.add(handArrow.grp);

  // ───────────── 힘–거리 그래프 판 ─────────────
  const graphTex = graphTexture();
  const bandTex = bandTexture();
  {
    const geo = new THREE.BoxGeometry(PANEL.x1 - PANEL.x0, PANEL.y1 - PANEL.y0, 0.02);
    const front = new THREE.MeshBasicMaterial({ map: graphTex });
    const panel = new THREE.Mesh(geo, [matPanel, matPanel, matPanel, matPanel, front, matPanel]);
    panel.name = 'graphPanel';
    panel.position.set((PANEL.x0 + PANEL.x1) / 2, (PANEL.y0 + PANEL.y1) / 2, -0.3);
    panel.castShadow = true;
    panel.receiveShadow = true;
    g.add(panel);
  }
  add(cylGeo('y', 0.02, 0.18, 2.06, -1.675, -0.3, 16), matStand, 'graphPost');

  const decal = (color: number): THREE.MeshBasicMaterial => {
    const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    m.polygonOffsetUnits = -2;
    return m;
  };
  const flat = (m: THREE.Mesh): THREE.Mesh => {
    m.castShadow = false;
    m.receiveShadow = false;
    m.userData.noAO = true;
    return m;
  };
  // 모인 에너지(곡선 아래 칠한 넓이): 열 140 칸의 띠를 s 에 맞춰 고쳐 쓴다
  const NF = 140;
  const fillPos = new Float32Array((NF + 1) * 2 * 3);
  const fillGeo = new THREE.BufferGeometry();
  fillGeo.setAttribute('position', new THREE.BufferAttribute(fillPos, 3));
  {
    const idx: number[] = [];
    for (let j = 0; j < NF; j++) {
      const a = j * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    fillGeo.setIndex(idx);
  }
  const fillMesh = flat(named(mesh(fillGeo, decal(0xbcd8f2)), 'energyFill'));
  fillMesh.frustumCulled = false;
  g.add(fillMesh);
  let fillS = -1;
  const setFill = (s: number): void => {
    if (Math.abs(s - fillS) < 1e-7) return;
    fillS = s;
    for (let j = 0; j <= NF; j++) {
      const sj = (s * j) / NF;
      const x = K.graphX(sj);
      const o = j * 6;
      fillPos[o] = x;
      fillPos[o + 1] = K.GY0;
      fillPos[o + 2] = K.GZ + 0.002;
      fillPos[o + 3] = x;
      fillPos[o + 4] = K.graphY(K.force(sj));
      fillPos[o + 5] = K.GZ + 0.002;
    }
    (fillGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    fillGeo.computeBoundingBox();
    fillGeo.computeBoundingSphere();
  };
  // 도르래 활 곡선(파랑, 고정)
  {
    const NC = 160;
    const pts: K.V2[] = [];
    for (let j = 0; j <= NC; j++) {
      const s = (K.SMAX * j) / NC;
      pts.push([K.graphX(s), K.graphY(K.force(s))]);
    }
    const pos: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= NC; j++) {
      const p0 = pts[Math.max(0, j - 1)]!;
      const p1 = pts[Math.min(NC, j + 1)]!;
      const tx = p1[0] - p0[0];
      const ty = p1[1] - p0[1];
      const l = Math.hypot(tx, ty) || 1;
      const nx = (-ty / l) * 0.007;
      const ny = (tx / l) * 0.007;
      pos.push(pts[j]![0] + nx, pts[j]![1] + ny, K.GZ + 0.006, pts[j]![0] - nx, pts[j]![1] - ny, K.GZ + 0.006);
      if (j < NC) idx.push(j * 2, j * 2 + 2, j * 2 + 1, j * 2 + 1, j * 2 + 2, j * 2 + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    g.add(flat(named(mesh(geo, decal(BLUE)), 'curveCam')));
  }
  // 보통 활(주황 점선): (0, 0) → (다 당김, 가장 큰 힘)
  {
    const a: K.V2 = [K.graphX(0), K.graphY(0)];
    const b: K.V2 = [K.graphX(K.SMAX), K.graphY(1)];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const total = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ND = 14;
    const dash = total / (2 * ND - 1);
    const parts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < ND; k++) {
      const c = (k * 2 + 0.5) * dash;
      const d = new THREE.BoxGeometry(dash, 0.014, 0.002);
      d.rotateZ(ang);
      d.translate(a[0] + c * Math.cos(ang), a[1] + c * Math.sin(ang), K.GZ + 0.004);
      parts.push(d);
    }
    g.add(flat(named(mesh(merge(parts), decal(ORANGE)), 'curvePlain')));
  }
  // 지금 자리 점
  const dotCam = flat(named(mesh(new THREE.SphereGeometry(0.02, 16, 12), new THREE.MeshBasicMaterial({ color: BLUE })), 'dotCam'));
  const dotPlain = flat(named(mesh(new THREE.SphereGeometry(0.016, 16, 12), new THREE.MeshBasicMaterial({ color: ORANGE })), 'dotPlain'));
  g.add(dotCam, dotPlain);
  // 「힘이 줄어든 곳」 글자 띠(힘이 줄어든 구간에서만)
  const BAND_U = 0.8;
  const band = flat(named(new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.0756), new THREE.MeshBasicMaterial({ map: bandTex })), 'dropBand'));
  band.position.set(-1.405, K.graphY(0.1), K.GZ + 0.009);
  g.add(band);

  // ───────────── 지시선 자리 ─────────────
  const tips: Record<string, THREE.Mesh> = {};
  const tip = (name: string, x: number, y: number, z: number): void => {
    tips[name] = tipMesh(name, g, x, y, z);
  };
  tip('tipRiser', 0.53, 2.15, -0.0235);
  tip('tipCamA', 0, 0, 0.0305);
  tip('tipCamB', 0, 0, 0.0305);
  tip('tipString', 0, 0, 0);
  tip('tipGraph', -1.675, 2.849, -0.3);
  tip('tipAxle', 0, 0, 0.0956);
  tip('tipCable', 0, 0, ZA);
  tip('tipDisc', 0, 0, 0.0585);
  tip('tipLimb', 0, 0, -0.0595);
  tip('tipArmS', 0, 0, 0.031);
  tip('tipArmC', 0, 0, 0.059);
  tip('tipCurve', 0, 0, K.GZ + 0.007);
  tip('tipPlain', 0, 0, K.GZ + 0.005);
  tip('tipFill', 0, 0, K.GZ + 0.003);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const TAGS: TagDef[] = [
    { stage: 0, text: '손잡이 몸통', k: 0.58, pos: () => [1.05, 1.95, 0.3], target: 'tipRiser' },
    { stage: 0, text: '위 캠', k: 0.56, pos: () => [0.85, 3.0, 0.3], target: 'tipCamA' },
    { stage: 0, text: '활줄', k: 0.54, pos: () => [-0.75, 2.5, 0.3], target: 'tipString' },
    { stage: 0, text: '손이 당기는 힘', k: 0.52, pos: (st) => [st.handEnd - 0.1, K.NOCK_Y + 0.12, 0], target: null, show: (st) => st.F >= 0.005 },
    { stage: 0, text: '힘–거리 그래프', k: 0.52, pos: () => [-1.675, 3.05, -0.3], target: 'tipGraph' },
    { stage: 1, text: '캠(치우친 바퀴)', k: 0.34, pos: () => [-0.2, 2.9, 0.2], target: 'tipCamB' },
    { stage: 1, text: '굴대', k: 0.32, pos: () => [0.36, 2.9, 0.2], target: 'tipAxle' },
    { stage: 1, text: '케이블 감는 판', k: 0.32, pos: () => [0.44, 2.79, 0.2], target: 'tipDisc' },
    { stage: 1, text: '케이블', k: 0.32, pos: () => [0.36, 2.36, 0.2], target: 'tipCable' },
    { stage: 1, text: '활 팔', k: 0.32, pos: () => [0.46, 2.52, 0.2], target: 'tipLimb' },
    { stage: 1, text: '줄 쪽 팔', k: 0.32, pos: () => [-0.16, 2.5, 0.2], target: 'tipArmS' },
    { stage: 1, text: '케이블 쪽 팔', k: 0.32, pos: () => [-0.12, 2.38, 0.2], target: 'tipArmC' },
    { stage: 2, text: '도르래 활', k: 0.44, pos: () => [-1.1, 2.95, -0.25], target: 'tipCurve' },
    { stage: 2, text: '보통 활', k: 0.44, pos: () => [-0.9, 2.76, -0.25], target: 'tipPlain' },
    { stage: 2, text: '모인 에너지(넓이)', k: 0.44, pos: () => [-2.05, 1.9, -0.25], target: 'tipFill', show: (st) => st.s >= 0.1 }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 뒤 250ms 가 지나면 정지로 본다(그때 조작은 바로 목표 자세로)
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let manual = false;
  let returning = false;
  const man = { s: 0, target: 0, s0: 0, rt: 0 };
  let timer: ReturnType<typeof setTimeout> | null = null;

  const curS = (): number => {
    const a = K.sAt(tm);
    if (!manual) return a;
    if (returning) return K.blendBack(man.s0, a, man.rt / K.RETURN_T);
    return man.s;
  };
  /** 정지 중이면 도중 자세에 멈추지 않고 목표 자세로 놓는다. 바뀌었으면 true */
  const settle = (): boolean => {
    if (!manual || !stopped()) return false;
    if (returning) {
      manual = false;
      returning = false;
      return true;
    }
    if (man.s !== man.target) {
      man.s = man.target;
      return true;
    }
    return false;
  };
  const guard = (): void => {
    // update 가 안 오는 정지 상태에서도 0.3초 뒤 목표 자세에 놓는다
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      if (settle()) apply();
    }, 300);
  };

  const sp0 = K.stringUpper(0, 0, 0);
  const cur: St = {
    s: 0,
    F: 0,
    w: 0,
    th: 0,
    axU: K.axleUpper(0),
    axL: K.mirrorY(K.axleUpper(0)),
    sp: sp0,
    cp: K.cableUpper(0, 0),
    handEnd: 0
  };

  const mid = (a: K.V2, b: K.V2, t: number): K.V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  // 활 팔 뿌리: 받이 윗면(y 2.34) 위에 판 모서리가 닿게(뒤로 기운 팔이라 판 모서리가 받이에 박히지 않도록 .02 위)
  const LIMB_ROOT_T: K.V2 = [0.5, 2.36];
  const LIMB_ROOT_B: K.V2 = [0.5, 1.08];

  const apply = (): void => {
    settle();
    const s = curS();
    const F = K.force(s);
    const th = K.thetaOf(s);
    const w = K.bendOf(s);
    const axU = K.axleUpper(w);
    const axL = K.mirrorY(axU);
    const sp = K.stringUpper(s, th, w);
    const cp = K.cableUpper(th, w);
    cur.s = s;
    cur.F = F;
    cur.w = w;
    cur.th = th;
    cur.axU = axU;
    cur.axL = axL;
    cur.sp = sp;
    cur.cp = cp;

    // 활 팔·굴대·캠
    placeLimb(limbTop, LIMB_ROOT_T, axU);
    placeLimb(limbBot, LIMB_ROOT_B, axL);
    // 캠을 가까이 보는 단계에서는 앞쪽 활 팔 판(둘 다)을 숨긴다(뒤쪽 판은 남는다)
    for (const l of [limbTop, limbBot]) {
      l.plates[0]!.visible = stage !== 1;
      l.bosses[0]!.visible = stage !== 1;
    }
    axleTop.position.set(axU[0], axU[1], 0);
    axleBot.position.set(axL[0], axL[1], 0);
    camTop.position.set(axU[0], axU[1], 0);
    camTop.rotation.z = th;
    camBot.position.set(axL[0], axL[1], 0);
    camBot.rotation.z = -th;

    // 활줄: 오늬 → 접점 → 캠 홈을 따라 감긴 호 → 못
    ptsU[0] = sp.nock;
    ptsU[1] = sp.tangent;
    for (let k = 1; k <= ARC_N; k++) ptsU[1 + k] = K.arcPoint(sp, k / ARC_N);
    for (let i = 0; i < ptsU.length; i++) ptsL[i] = K.mirrorY(ptsU[i]!);
    setTube(strUp, ptsU);
    setTube(strLo, ptsL);
    // 케이블: 반대쪽 굴대 → 감는 판 접점 → 판 둘레에 감긴 호 → 못
    ptsA[0] = cp.end;
    ptsA[1] = cp.tangent;
    for (let k = 1; k <= CAB_N; k++) ptsA[1 + k] = K.cableArcPoint(cp, k / CAB_N);
    for (let i = 0; i < ptsA.length; i++) ptsB[i] = K.mirrorY(ptsA[i]!);
    setTube(cabA, ptsA);
    setTube(cabB, ptsB);

    // 팔 길이 표시(위 캠만)
    armGrp.visible = stage === 1;
    setSeg(armS, axU, sp.foot, 0);
    footS.position.set(sp.foot[0], sp.foot[1], 0);
    setSeg(armC, axU, cp.foot, ZA);
    footC.position.set(cp.foot[0], cp.foot[1], ZA);

    // 화살과 손
    arrowG.position.x = -s;
    handG.position.x = -s;
    cur.handEnd = -s - 0.16 - (0.1 + 0.3 * F);
    handArrow.grp.position.set(-s - 0.16, K.NOCK_Y, 0);
    setArrowLen(handArrow, 0.1 + 0.3 * F);
    handArrow.grp.visible = F >= 0.005;

    // 그래프
    setFill(s);
    dotCam.position.set(K.graphX(s), K.graphY(F), K.GZ + 0.014);
    dotPlain.position.set(K.graphX(s), K.graphY(K.plainForce(s)), K.GZ + 0.012);
    band.visible = s >= BAND_U * K.SMAX;

    // 지시선 자리
    const rim = (c: K.V2, deg: number, r: number): [number, number] => [c[0] + r * Math.cos(deg * DEG), c[1] + r * Math.sin(deg * DEG)];
    const ra = rim(sp.center, 50, 0.15);
    tips.tipCamA!.position.set(ra[0], ra[1], 0.0305);
    const rb = rim(sp.center, 125, 0.15);
    tips.tipCamB!.position.set(rb[0], rb[1], 0.0305);
    const ms = mid(sp.nock, sp.tangent, 0.5);
    tips.tipString!.position.set(ms[0], ms[1], 0);
    tips.tipAxle!.position.set(axU[0], axU[1], 0.0956);
    const dd = rim(cp.center, 120, 0.045);
    tips.tipDisc!.position.set(dd[0], dd[1], 0.0585);
    const cpt = mid(cp.tangent, cp.end, 0.12);
    tips.tipCable!.position.set(cpt[0], cpt[1], ZA);
    const lp = mid(LIMB_ROOT_T, axU, 0.45);
    tips.tipLimb!.position.set(lp[0], lp[1], -0.0595); // 뒤쪽 판의 앞면
    const as = mid(axU, sp.foot, 0.6);
    tips.tipArmS!.position.set(as[0], as[1], 0.031);
    const ac = mid(axU, cp.foot, 0.6);
    tips.tipArmC!.position.set(ac[0], ac[1], 0.059);
    {
      const sc = K.PEAK_U * K.SMAX;
      tips.tipCurve!.position.set(K.graphX(sc), K.graphY(K.force(sc)), K.GZ + 0.007);
      const sp2 = 0.93 * K.SMAX;
      tips.tipPlain!.position.set(K.graphX(sp2), K.graphY(K.plainForce(sp2)), K.GZ + 0.005);
      const sf = Math.max(0.05, s * 0.55);
      tips.tipFill!.position.set(K.graphX(sf), K.graphY(K.force(sf) * 0.5), K.GZ + 0.003);
    }

    // 이름표
    for (const { w: wrap, def } of wraps) {
      const p = def.pos(cur);
      wrap.position.set(p[0], p[1], p[2]);
      wrap.visible = def.stage === stage && (def.show === undefined || def.show(cur));
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const pct = (v: number): string => `${Math.round(v)}%`;
  const phaseText = (): string => {
    if (manual) return returning ? '자동으로 돌아가는 중' : '조작: 손으로 정한 길이';
    const c = ((tm % K.PERIOD) + K.PERIOD) % K.PERIOD;
    if (c < 0.5 || c >= 9) return '쉬는 중';
    if (c < 3.5) return '당기는 중';
    if (c < 6) return '다 당겨 버티는 중';
    return '천천히 되돌리는 중';
  };
  const RATIO_PLAIN = Math.round((K.EMAX / K.plainEnergy(K.SMAX)) * 10) / 10;
  const HOLD = Math.round(K.force(K.SMAX) * 100);
  const notes = (): MovementNote[] => {
    if (settle()) apply();
    const out: MovementNote[] = [];
    const s = cur.s;
    out.push({ label: '지금', value: phaseText() });
    out.push({ label: '당긴 길이', value: pct((s / K.SMAX) * 100) });
    out.push({ label: '손에 드는 힘', value: `${pct(cur.F * 100)} (가장 큰 힘이 100%)` });
    if (stage !== 2) out.push({ label: '캠이 돈 각', value: `${Math.round(cur.th / DEG)}°` });
    if (stage === 1) {
      out.push({ label: '줄 쪽 팔', value: `${cur.sp.arm.toFixed(2)} (초록 막대, 모형 길이)` });
      out.push({ label: '케이블 쪽 팔', value: `${cur.cp.arm.toFixed(2)} (노란 막대)` });
    }
    if (stage === 2) {
      out.push({ label: '보통 활이면', value: `${pct(K.plainForce(s) * 100)} (같은 가장 큰 힘일 때)` });
      out.push({ label: '모인 에너지', value: `${pct((K.energy(s) / K.EMAX) * 100)} (다 당긴 도르래 활이 100%)` });
      out.push({ label: '보통 활 에너지', value: pct((K.plainEnergy(s) / K.EMAX) * 100) });
    }
    const principle = [
      '당길수록 캠이 돌아, 끝 가까이에서는 손에 드는 힘이 크게 줄어요. 그래서 다 당긴 채 적은 힘으로 버텨요.',
      '캠이 돌며 줄을 풀어 주고 케이블을 감아 활 팔을 굽혀요. 줄 힘 × 줄 쪽 팔 = 케이블 힘 × 케이블 쪽 팔이라, 끝에서 초록이 길고 노랑이 아주 짧아지면 줄에 드는 힘이 작아져요.',
      `그래프 아래 넓이가 손이 한 일이고 활에 모인 에너지예요. 다 당겼을 때 이 모형은 보통 활의 약 ${RATIO_PLAIN}배예요.`
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({
      label: '메모',
      value: `캠은 둥근 판을 굴대에서 비켜 단 모양으로 단순하게 그렸어요. 힘 그래프는 이 캠과 케이블의 길이로 계산한 모형 값이에요(다 당기면 가장 큰 힘의 약 ${HOLD}%). 실제 값은 제품마다 달라요.`
    });
    out.push({ label: '메모', value: '쏘지 않고 천천히 되돌려요. 케이블 지킴대와 조준기는 뺐고, 케이블 끝은 반대쪽 굴대에 바로 맸어요. 활 팔이 굽는 양은 크게 그렸어요.' });
    if (stage === 0) out.push({ label: '메모', value: '보라색 화살표는 사람 손이 당기는 힘이에요. 오른쪽 그래프에서 파랑은 도르래 활, 주황 점선은 보통 활이에요.' });
    if (stage === 1)
      out.push({
        label: '메모',
        value: '위 캠이 잘 보이게 앞쪽 활 팔 판은 숨겼어요(뒤쪽 판이 활 팔을 잡고 있어요). 남색 줄 = 활줄, 빨강 줄 = 케이블, 초록·노랑 막대 = 굴대에서 줄·케이블까지의 팔 길이예요.'
      });
    if (stage === 2) out.push({ label: '메모', value: '파랑 = 도르래 활, 주황 점선 = 보통 활, 연한 파랑 칠 = 지금까지 모인 에너지예요. 힘이 줄어든 곳은 글자 띠로 알려요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '당기기', hint: '줄을 당기면 활 팔 끝의 캠이 돌아요. 끝까지 당기면 손에 드는 힘이 크게 줄어요.', view: { pos: [-0.3, 1.75, 4.5], target: [-0.3, 1.65, 0] } },
      {
        id: 'cam',
        label: '캠과 케이블',
        hint: '캠이 돌며 남색 활줄을 풀고 빨간 케이블을 감아요. 당길수록 초록 막대(줄 쪽 팔)는 길어지고 노란 막대(케이블 쪽 팔)는 짧아져요.',
        view: { pos: [0.1, 2.66, 0.92], target: [0.12, 2.6, 0] }
      },
      { id: 'graph', label: '힘과 에너지', hint: '파란 선이 도르래 활, 주황 점선이 보통 활이에요. 칠한 넓이가 활에 모인 에너지예요.', view: { pos: [-1.46, 2.42, 1.4], target: [-1.5, 2.42, -0.3] } }
    ],
    setStage,
    notes,
    controls: [{ id: 'draw', label: '당기기 (활줄을 당긴 길이)', min: 0, max: 100, step: 1, value: 0, unit: '%' }],
    presets: [
      { label: '안 당김', values: { draw: 0 } },
      { label: '최대 힘', values: { draw: Math.round(K.PEAK_U * 100) } },
      { label: '끝까지', values: { draw: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'draw') return;
      man.s = manual ? curS() : K.sAt(tm);
      manual = true;
      returning = false;
      man.target = K.drawToS(v);
      if (stopped()) man.s = man.target;
      guard();
      apply();
    },
    resetControls(): void {
      if (!manual || returning) return;
      if (stopped()) manual = false;
      else {
        returning = true;
        man.s0 = man.s;
        man.rt = 0;
        guard();
      }
      apply();
    },
    isManual: () => {
      if (settle()) apply();
      return manual && !returning;
    },
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      tm += d;
      const ad = Math.abs(d);
      if (manual) {
        if (returning) {
          man.rt += ad;
          if (man.rt >= K.RETURN_T) {
            manual = false;
            returning = false;
          }
        } else man.s = K.chase(man.s, man.target, ad);
      }
      apply();
    },
    view: { pos: [-0.3, 1.75, 4.5], target: [-0.3, 1.65, 0] },
    dispose(): void {
      if (timer !== null) clearTimeout(timer);
      graphTex.dispose();
      bandTex.dispose();
      g.traverse((o) => {
        const sp = o as THREE.Sprite;
        if (sp.isSprite === true) sp.material.map?.dispose();
      });
    }
  };
}
