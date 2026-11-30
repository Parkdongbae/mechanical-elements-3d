// 402번 거니의 쌍균형 바퀴 탈진기 전용 키트 — 289 의 정지 탈진기(바퀴·닻·팔레트·접촉 계산)를 0.5 배로 가져다 쓰고,
// 레버 끝 안쪽·바깥 톱니 부채꼴과 균형 바퀴 둘을 더한다. 설계표 docs/mm507-sheets/402.md
import * as THREE from 'three';
import { brass, darkSteel, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, mesh, shapeFrom, tubeProfile } from '../../models/parts/geom';
import { involuteOutline } from '../../models/parts/gears';
import type { V2 } from './belt';
import { spurGear } from './gear';
import { FACES289, anchorFrameOutline, justDropped, palletOutlines, stateGeneric, wheelOutline } from './k289';

export const D2R = Math.PI / 180;

export const K402 = {
  S: 0.5,
  G_POS: [0.3, 1.7] as V2,
  G_ROT: 57,
  U: [0.416407, 0.653628] as V2,
  L: [-0.392251, 0.946977] as V2,
  W_L: [0, -0.601041] as V2,
  M: 0.025,
  ZP: 10,
  ZS: 72,
  R: 0.9,
  N: 7.2,
  AMP_B: 28.8,
  PERIOD: 2
} as const;
const K = K402;

export function scalePts402(pts: V2[], s: number): V2[] {
  return pts.map(([x, y]) => [x * s, y * s] as V2);
}

const polar = (r: number, deg: number): V2 => [r * Math.cos(deg * D2R), r * Math.sin(deg * D2R)];

/** 윤곽을 z0~z1 로 압출한 판(원점 구멍 선택) */
function slab(outline: V2[], z0: number, z1: number, mat: THREE.Material, holeR = 0): THREE.Mesh {
  const shape = shapeFrom(outline);
  if (holeR > 0) shape.holes.push(circlePath(0, 0, holeR));
  const geo = extrude(shape, z1 - z0, 0, 6);
  geo.translate(0, 0, (z0 + z1) / 2);
  return mesh(geo, mat);
}

/** 축 방향이 z 인 속찬 원기둥(CylinderGeometry) z0~z1 */
function cyl(r: number, z0: number, z1: number, mat: THREE.Material, segs = 48): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  const m = mesh(g, mat);
  m.position.z = (z0 + z1) / 2;
  return m;
}

/** 관(구멍 있는 원통) z0~z1 */
function tubeZ(rIn: number, rOut: number, z0: number, z1: number, mat: THREE.Material): THREE.Mesh {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1), 40);
  g.rotateX(Math.PI / 2);
  return mesh(g, mat);
}

/** 0.5 배 탈진 바퀴 + 허브 칼라 + 빨간 표시 + 태엽통. 원점 = 바퀴 축 */
export function escWheel402(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelGroup';
  const outline = scalePts402(wheelOutline(), K.S);
  const shape = shapeFrom(outline);
  for (let j = 0; j < 4; j++) shape.holes.push(annularSector(0.09, 0.3, (90 * j + 12) * D2R, (90 * j + 78) * D2R));
  shape.holes.push(circlePath(0, 0, 0.021));
  const geo = extrude(shape, 0.06, 0, 8);
  geo.translate(0, 0, 0.03);
  const wmat = brass();
  const wheel = mesh(geo, wmat);
  wheel.name = 'escapeWheel';
  wheel.userData.outline = outline;
  g.add(wheel);
  g.add(tubeZ(0.021, 0.04, 0.058, 0.09, darkSteel()));
  const red = mesh(new THREE.BoxGeometry(0.06, 0.015, 0.004), paint(0xd03020));
  red.position.set(0, 0.33, 0.061);
  g.add(red);
  const barrel = cyl(0.225, -0.19, -0.08, steel(), 64);
  barrel.name = 'barrel';
  g.add(barrel);
  const yel = mesh(new THREE.BoxGeometry(0.15, 0.015, 0.004), paint(0xf2b619));
  yel.position.set(0.125, 0, -0.079);
  g.add(yel);
  g.userData.wheelMat = wmat;
  return g;
}

const BLUE = 0x3f6fb5;

/** 안쪽·바깥 톱니 부채꼴 윤곽(레버 로컬, 각 a0~a1 도). 안쪽: 이가 레버 축 쪽, 바깥: 이가 바깥쪽 */
function segmentOutline(inner: boolean, a0: number, a1: number): V2[] {
  const ring = inner ? involuteOutline(K.ZS, 0.9275, 0.87125, 0) : involuteOutline(K.ZS, 0.925, 0.86875, Math.PI / K.ZS);
  const ang = (p: V2): number => {
    const a = Math.atan2(p[1], p[0]) / D2R;
    return a < 0 ? a + 360 : a;
  };
  const teeth = ring
    .map((p) => ({ p, a: ang(p) }))
    .filter((q) => q.a >= a0 && q.a <= a1)
    .sort((x, y) => x.a - y.a)
    .map((q) => q.p);
  const arc = (r: number, d0: number, d1: number): V2[] => {
    const n = Math.max(2, Math.round(Math.abs(d1 - d0) / 2));
    const o: V2[] = [];
    for (let i = 0; i <= n; i++) o.push(polar(r, d0 + ((d1 - d0) * i) / n));
    return o;
  };
  // 안쪽: 바깥 원호 r 0.98(a0 → a1) → a1 반지름선 → 안쪽 이 줄(a1 → a0) → a0 반지름선
  if (inner) return [...arc(0.98, a0, a1), ...teeth.slice().reverse()];
  // 바깥: 안쪽 원호 r 0.815(a1 → a0) → a0 반지름선 → 바깥 이 줄(a0 → a1) → a1 반지름선
  return [...arc(0.815, a1, a0), ...teeth];
}

/** 톱니 부채꼴 메시 z 0.07~0.10. 이름 segIn / segOut */
export function toothedSegment402(inner: boolean, a0: number, a1: number): THREE.Mesh {
  const outline = segmentOutline(inner, a0, a1);
  const m = slab(outline, 0.07, 0.1, paint(BLUE));
  m.name = inner ? 'segIn' : 'segOut';
  m.userData.outline = outline;
  return m;
}

/** 닻·레버 묶음. 원점 = 레버 축 a, 회전축 z */
export function anchor402(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'anchorGroup';
  const frame = slab(scalePts402(anchorFrameOutline(), K.S), -0.01, 0.07, darkSteel(), 0.021);
  frame.name = 'anchorFrame';
  g.add(frame);
  const po = palletOutlines(false);
  const mK = steel();
  const mH = steel();
  const oK = scalePts402(po.K, K.S);
  const oH = scalePts402(po.H, K.S);
  const pK = slab(oK, -0.02, 0.08, mK);
  pK.name = 'palletK';
  pK.userData.outline = oK;
  const pH = slab(oH, -0.02, 0.08, mH);
  pH.name = 'palletH';
  pH.userData.outline = oH;
  g.add(pK, pH);

  // 레버 B: 허브 원판(r 0.06) + 팔 상자(x ±0.03, y 0~0.83)를 한 윤곽으로
  const blue = paint(BLUE);
  const hs = Math.sqrt(0.06 * 0.06 - 0.03 * 0.03);
  const lev: V2[] = [[0.03, hs], [0.03, 0.83], [-0.03, 0.83], [-0.03, hs]];
  const b0 = Math.atan2(hs, -0.03) / D2R;
  const b1 = Math.atan2(hs, 0.03) / D2R + 360;
  for (let i = 1; i < 24; i++) lev.push(polar(0.06, b0 + ((b1 - b0) * i) / 24));
  const leverB = slab(lev, 0.07, 0.1, blue, 0.021);
  leverB.name = 'leverB';
  g.add(leverB);
  // 이음판: 고리 부채꼴 r 0.815~0.98, 84°~96°, z 0.07~0.102 (부채꼴 원호와 0.002 어긋나게)
  const jg = extrude(annularSector(0.817, 0.978, 84 * D2R, 96 * D2R), 0.032, 0, 8);
  jg.translate(0, 0, 0.086);
  g.add(mesh(jg, blue));

  g.add(toothedSegment402(true, 40, 86), toothedSegment402(false, 94, 145));
  g.userData.matK = mK;
  g.userData.matH = mH;
  return g;
}

/** 균형 바퀴 묶음(원점 = 균형 축, 회전축 z): 테·살 셋·허브·빨간 표시·굴대·칼라·피니언. z0~z1 = 테 뒤·앞 */
export function balance402(color: number, z0: number, z1: number, pinionName: string, rimName: string): THREE.Group {
  const g = new THREE.Group();
  const body = paint(color);
  const rimShape = new THREE.Shape();
  rimShape.absarc(0, 0, 0.55, 0, Math.PI * 2, false);
  rimShape.holes.push(circlePath(0, 0, 0.51));
  const rimGeo = extrude(rimShape, z1 - z0, 0, 64);
  rimGeo.translate(0, 0, (z0 + z1) / 2);
  const rim = mesh(rimGeo, body);
  rim.name = rimName;
  g.add(rim);
  // 살 셋 — 테·허브와 면이 겹치지 않게 앞뒤 0.002 얇게
  for (const d of [90, 210, 330]) {
    const b = new THREE.BoxGeometry(0.485, 0.03, z1 - z0 - 0.004);
    b.translate((0.035 + 0.52) / 2, 0, (z0 + z1) / 2);
    b.rotateZ(d * D2R);
    g.add(mesh(b, body));
  }
  g.add(cyl(0.05, z0 - 0.002, z1 + 0.002, body, 32));
  const mark = mesh(new THREE.BoxGeometry(0.06, 0.04, 0.004), paint(0xd8362f));
  mark.position.set(0, 0.53, z1 + 0.002);
  g.add(mark);
  // 굴대와 앞 칼라
  g.add(tubeZ(0.021, 0.035, z0, 0.07, steel()));
  g.add(tubeZ(0.021, 0.035, 0.1, 0.11, steel()));
  // 피니언 z 0.07~0.10
  const pin = spurGear(K.ZP, K.M, { width: 0.03, spokes: 0 });
  pin.position.z = 0.085;
  const pm = pin.children.find((c): c is THREE.Mesh => c instanceof THREE.Mesh);
  if (pm) pm.name = pinionName;
  g.add(pin);
  return g;
}

export interface State402 {
  betaUp: number;
  betaLow: number;
  psi: number;
  phi: number;
  holder: 'K' | 'H';
  face: 'lock' | 'impulse';
  justDropped: boolean;
}

export function state402(t: number): State402 {
  const betaUp = K.AMP_B * Math.sin(Math.PI * t);
  const s = stateGeneric(FACES289, t);
  return { betaUp, betaLow: -betaUp, psi: betaUp / K.N, phi: s.phi, holder: s.holder, face: s.face, justDropped: justDropped(t) };
}
