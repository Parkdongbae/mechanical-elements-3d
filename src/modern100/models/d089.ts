// 089 수도 계량기 — 좁은 물길의 물이 날개 바깥쪽을 접선 방향으로 밀면, 막힌 판을 사이에 둔 두 자석이 함께 돌아 기어가 숫자 바퀴를 돌린다.
// 설계표 docs/modern100-sheets/089.md · 식·물 점의 길·기어 각은 kit/k089.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초, 조작 없음).
// 좌표: 위에서 본 평면은 (X, Y) = (x, −z). 기어는 부모 rotation.x = −90° 로 로컬 z 를 세계 y 로 바꾸고, 숫자 축의 기어 자식은 rotation.y = +90° 로 (X, Y) = (−z, y).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { bevelGear, floorStand, leaderTo, setMM, spurGear, tag } from '../../mm507/kit';
import { glow, paint, plastic, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { annularSector, circlePath, extrude, lathe, merge, mesh, pathFrom, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, permuteXYZtoZXY } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k089';

const PI = Math.PI;
const DEG = PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const CUT = 0xf2c79b;
const BRASS = 0xb89a52;
const RED_PUSH = 0xe03a2e;
const N_RED = 0xd8432f;

// ───────────── 모양 도우미 ─────────────

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 drivePostTip 와 같은 방법) */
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

/** 위에서 본 다각형 (x, z) 을 y0 ~ y1 로 세운 입체 */
function planPrism(pts: V2[], y0: number, y1: number): THREE.BufferGeometry {
  const geo = extrude(shapeFrom(pts.map(([x, z]) => [x, -z] as V2)), y1 - y0);
  geo.rotateX(-PI / 2);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}

/** 삼각형을 둘로 갈라 재질 0 / 1 의 그룹으로(1 = isCut 인 삼각형: 윗면·잘린 면의 살구색) */
function splitCut(src: THREE.BufferGeometry, isCut: (v: number[][]) => boolean): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src;
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const nr = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const A: number[][] = [[], [], []];
  const B: number[][] = [[], [], []];
  for (let i = 0; i + 2 < p.count; i += 3) {
    const v = [0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]);
    const o = isCut(v) ? B : A;
    for (let k = 0; k < 3; k++) {
      o[0]!.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
      o[1]!.push(nr.getX(i + k), nr.getY(i + k), nr.getZ(i + k));
      o[2]!.push(uv ? uv.getX(i + k) : 0, uv ? uv.getY(i + k) : 0);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute([...A[0]!, ...B[0]!], 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute([...A[1]!, ...B[1]!], 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute([...A[2]!, ...B[2]!], 2));
  const na = A[0]!.length / 3;
  const nb = B[0]!.length / 3;
  if (na > 0) out.addGroup(0, na, 0);
  if (nb > 0) out.addGroup(na, nb, 1);
  if (g !== src) g.dispose();
  return out;
}

const topCap = (y1: number) => (v: number[][]): boolean => v.every((q) => q[1]! > y1 - 1e-5);
const cutFace = (y1: number) => (v: number[][]): boolean =>
  v.every((q) => q[1]! > y1 - 1e-5) || v.every((q) => Math.abs(q[0]!) < 1e-5) || v.every((q) => Math.abs(q[2]!) < 1e-5);

/** 반평면 a·x + b·z + c ≥ 0 쪽만 남긴다(Sutherland–Hodgman) */
function clipHalf(poly: V2[], a: number, b: number, c: number): V2[] {
  const out: V2[] = [];
  const side = (p: V2): number => a * p[0] + b * p[1] + c;
  for (let i = 0; i < poly.length; i++) {
    const P = poly[i]!;
    const Q = poly[(i + 1) % poly.length]!;
    const sp = side(P);
    const sq = side(Q);
    if (sp >= 0) out.push(P);
    if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) {
      const t = sp / (sp - sq);
      out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]);
    }
  }
  return out;
}

/** 점열에서 이웃한 같은 점을 지운다 */
function dedupe(pts: V2[]): V2[] {
  const out: V2[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (q === undefined || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-7) out.push(p);
  }
  const f = out[0]!;
  const l = out[out.length - 1]!;
  if (Math.hypot(f[0] - l[0], f[1] - l[1]) < 1e-7) out.pop();
  return out;
}

const arcPts = (cx: number, cz: number, r: number, a0: number, a1: number, n: number): V2[] => {
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]);
  }
  return out;
};
/** 왼쪽 굽은 길(중심 (−.82, −.66), s = −90° ~ 0°)의 한 벽: 반지름이 r0 에서 r1 로 */
const bendPts = (r0: number, r1: number, n: number): V2[] => {
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const s = -PI / 2 + (PI / 2) * k;
    const r = r0 + (r1 - r0) * k;
    out.push([-0.82 + r * Math.cos(s), -0.66 + r * Math.sin(s)]);
  }
  return out;
};
const mirrorRev = (pts: V2[]): V2[] => pts.map(([x, z]) => [-x, z] as V2).reverse();

// 물이 지나는 길의 두 벽(위에서 본 (x, z))
const ZC = -Math.sqrt(0.49 - 0.62 * 0.62); // −.324962
const nearLeft: V2[] = [[-2.1, -0.8], ...bendPts(0.14, 0.2, 14)];
const nearInner: V2[] = [...nearLeft, ...arcPts(0, 0, 0.7, PI + Math.asin(-ZC / 0.7), -Math.asin(-ZC / 0.7), 40), ...mirrorRev(nearLeft)];
const nearOuter: V2[] = [[-2.1, -0.68], [-0.94, -0.68], ...arcPts(0, 0, 0.94, PI, 0, 48), [0.94, -0.68], [2.1, -0.68]];
const farLeft: V2[] = [[-2.1, -1.12], ...bendPts(0.46, 0.4, 14)];
const farInner: V2[] = [...farLeft, ...arcPts(0, 0, 0.7, -PI + Math.asin(0.56 / 0.7), -Math.asin(0.56 / 0.7), 32), ...mirrorRev(farLeft)];
const NEAR_POLY: V2[] = dedupe([...nearOuter, ...[...nearInner].reverse()]);
const FAR_POLY: V2[] = dedupe([...farInner, [2.1, -1.24], [-2.1, -1.24]]);
const WATER_POLY: V2[] = dedupe([...nearInner, ...[...farInner].reverse()]);
const FLOOR_POLY: V2[] = dedupe([[2.1, -1.24], [-2.1, -1.24], [-2.1, -0.68], [-0.94, -0.68], ...arcPts(0, 0, 0.94, PI, 0, 48), [0.94, -0.68], [2.1, -0.68]]);

/** 반쪽 원기둥(x ≥ 0 이면 sign = 1) y0 ~ y1 */
function halfDiscGeo(sign: 1 | -1, r: number, y0: number, y1: number): THREE.BufferGeometry {
  const pts: V2[] = [];
  const n = 28;
  for (let i = 0; i <= n; i++) {
    const a = (sign > 0 ? -PI / 2 : PI / 2) + (PI * i) / n;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  const geo = extrude(shapeFrom(pts), y1 - y0);
  geo.rotateX(-PI / 2);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}

/** 자석: 반쪽 둘 × 위아래 절반. x ≥ 0 은 위 N 빨강·아래 S 파랑, x < 0 은 반대. 원점 중심 */
function makeMagnet(name: string, y0: number): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const h = 0.08;
  const specs: [1 | -1, number, number, number, string][] = [
    [1, y0, y0 + h / 2, BLUE, 'PosLow'],
    [1, y0 + h / 2, y0 + h, N_RED, 'PosHigh'],
    [-1, y0, y0 + h / 2, N_RED, 'NegLow'],
    [-1, y0 + h / 2, y0 + h, BLUE, 'NegHigh']
  ];
  for (const [sg, a, b, col, nm] of specs) grp.add(named(mesh(halfDiscGeo(sg, 0.3, a, b), paint(col, { grain: false })), `${name}${nm}`));
  setMM(grp, { kind: 'part', fn: 'magnet' });
  return grp;
}

/** 공용 기어의 몸 색을 바꾼다(첫 자식이 몸. 같은 재질을 쓰는 메시를 모두) */
function recolor(g: THREE.Group, color: number): THREE.Group {
  const first = (g.children[0] as THREE.Mesh).material;
  const mat = plastic(color, { grain: false });
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh === true && m.material === first) m.material = mat;
  });
  return g;
}

/** 평기어: 부모 rotation.x = −90° 로 로컬 z → 세계 y. holder 의 y = 기어 가운데 높이 */
function mkSpur(name: string, teeth: number, color: number, yMid: number): { holder: THREE.Group; gear: THREE.Group } {
  const gear = recolor(spurGear(teeth, K.MODULE, { width: 0.12, spokes: 0 }), color);
  gear.name = name;
  const holder = named(new THREE.Group(), `${name}Holder`);
  holder.rotation.x = -PI / 2;
  holder.position.y = yMid;
  holder.add(gear);
  return { holder, gear };
}

/** 윤곽과 구멍으로 만든 판을 로컬 z 로 압출하고 rotateY(+90°) 로 눕힌다. 로컬 (X, Y, Z) = 세계 (−z, y, x). x 가운데 = xc */
function discGeo(outline: V2[], hole: number, thick: number, xc: number): THREE.BufferGeometry {
  const sh = shapeFrom(outline);
  sh.holes.push(circlePath(0, 0, hole));
  const geo = extrude(sh, thick);
  geo.rotateY(PI / 2);
  geo.translate(xc, 0, 0);
  return geo;
}

/** 이가 20개인 기어의 윤곽 — involuteOutline(20, .33, .2625)의 바깥 점을 반지름 .3225 로 낮춘다 */
function outline20(): V2[] {
  return involuteOutline(20, 0.33, 0.2625).map(([x, y]) => {
    const r = Math.hypot(x, y);
    return r > 0.3225 ? ([(x * 0.3225) / r, (y * 0.3225) / r] as V2) : ([x, y] as V2);
  });
}

/** 이가 두 개인 원판의 윤곽 — 같은 20장 윤곽에서 144°~180° 의 두 이(153°, 171°)만 남기고 나머지는 r .2625 원호 */
function outlineTwo(): V2[] {
  const rf = 0.2625;
  const a0 = 144 * DEG;
  const a1 = 180 * DEG;
  const pts: V2[] = [[rf * Math.cos(a0), rf * Math.sin(a0)]];
  for (const p of outline20()) {
    const a = K.mod(Math.atan2(p[1], p[0]), 2 * PI);
    if (a > a0 + 1e-7 && a < a1 - 1e-7) pts.push(p);
  }
  pts.push([rf * Math.cos(a1), rf * Math.sin(a1)]);
  for (let a = 183; a < 144 + 360 - 1; a += 3) pts.push([rf * Math.cos(a * DEG), rf * Math.sin(a * DEG)]);
  return dedupe(pts);
}

/** 한 바퀴의 숫자: 일곱 막대를 둘레의 접선에 놓은 작은 검정 상자들(바퀴마다 한 번 merge) */
function digitsGeo(xc: number): THREE.BufferGeometry {
  const R = 0.364;
  const geos: THREE.BufferGeometry[] = [];
  for (let d = 0; d < 10; d++) {
    for (const ch of K.SEG[d]!) {
      const [dx, v, sx, st] = K.SEG_BOX[ch]!;
      const g = new THREE.BoxGeometry(sx, 0.008, st);
      g.translate(xc + dx, R, 0);
      g.rotateX(36 * d * DEG - v / R);
      geos.push(g);
    }
  }
  return merge(geos);
}

/** 별(꼭짓점 8개): 바깥 r .14·안쪽 r .060, 두께 .02, y0 ~ y0 + .02 */
function starGeo(y0: number): THREE.BufferGeometry {
  const pts: V2[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8;
    const r = i % 2 === 0 ? 0.14 : 0.06;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  const geo = extrude(shapeFrom(pts), 0.02);
  geo.rotateX(-PI / 2);
  geo.translate(0, y0 + 0.01, 0);
  return geo;
}

/** 위에서 본 평면에 눕힌 납작 화살표(꼬리 (0,0)에서 +z 로 len). 두께 .012 */
function flatArrowGeo(len: number): THREE.BufferGeometry {
  const hl = 0.12;
  return planPrism(
    [[-0.025, 0], [0.025, 0], [0.025, len - hl], [0.08, len - hl], [0, len], [-0.08, len - hl], [-0.025, len - hl]],
    -0.006,
    0.006
  );
}

export default function buildD089(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 3.5));

  // ───────────── 재질 ─────────────
  const matBrass = paint(BRASS, { roughness: 0.4 });
  const matCut = paint(CUT, { roughness: 0.6 });
  const matWater = paint(0xa9d8ee, { grain: false });
  matWater.depthWrite = true;
  const matPlate = paint(0xb8c5cc, { metalness: 0.3 });
  const matSteel = steel();
  const matDark = paint(0x35505e, { grain: false });
  const matBracket = paint(0x78909c);
  const matCase = paint(0x8299a5);
  // 숫자판·드럼·숫자·별침은 광택(클리어코트)이 하늘을 비춰 하얗게 날아가므로 무광 재질로 한다
  const matWhite = plastic(0xf4f6f8, { grain: false, roughness: 0.7 });
  const matBlack = plastic(0x202a32, { grain: false, roughness: 0.8 });
  const matStar = plastic(0xd8362f, { grain: false, roughness: 0.6 });

  const B_X = K.B_XY[0];
  const B_Z = -K.B_XY[1];
  const C_X = K.C_XY[0];
  const C_Z = -K.C_XY[1];

  // ═════════════ 몸통(0·1·2단계) ═════════════
  const floorM = named(mesh(planPrism(FLOOR_POLY, 0.18, 0.3), matBrass), 'bodyFloor');
  g.add(floorM);

  const wallsG = named(new THREE.Group(), 'waterBody');
  g.add(wallsG);
  const farBody = named(mesh(splitCut(planPrism(FAR_POLY, 0.3, 0.92), topCap(0.92)), matBrass), 'farBody');
  farBody.material = [matBrass, matCut];
  wallsG.add(farBody);
  const nearPieces: THREE.Mesh[] = [];
  {
    const left = clipHalf(NEAR_POLY, -1, 0, 0);
    const parts: [string, V2[]][] = [
      ['nearBodyLeftBack', dedupe(clipHalf(left, 0, -1, 0))],
      ['nearBodyLeftFront', dedupe(clipHalf(left, 0, 1, 0))],
      ['nearBodyRight', dedupe(clipHalf(NEAR_POLY, 1, 0, 0))]
    ];
    for (const [nm, poly] of parts) {
      const m = named(mesh(splitCut(planPrism(poly, 0.3, 0.92), cutFace(0.92)), matBrass), nm);
      m.material = [matBrass, matCut];
      wallsG.add(m);
      nearPieces.push(m);
    }
  }
  const nearLeftFront = nearPieces[1]!;
  const waterBed = named(mesh(planPrism(WATER_POLY, 0.302, 0.308), matWater), 'waterBed');
  waterBed.castShadow = false;
  setMM(waterBed, { kind: 'flow' });
  waterBed.userData.noAO = true;
  wallsG.add(waterBed);

  // 날개 아래 핀(고정)
  const impPin = named(mesh(cylGeo('y', 0.04, 0.3, 0.34, 0, 0, 16), matSteel), 'impellerPin');
  wallsG.add(impPin);

  // ── 날개 바퀴: θ 로 회전 ──
  const impG = named(new THREE.Group(), 'impellerBlades');
  wallsG.add(impG);
  {
    const blue: THREE.BufferGeometry[] = [];
    for (let k = 1; k < 8; k++) {
      const b = boxGeo(0.15, 0.62, 0.38, 0.84, -0.015, 0.015);
      b.rotateY(k * 45 * DEG);
      blue.push(b);
    }
    impG.add(named(mesh(merge(blue), paint(BLUE, { grain: false })), 'bladesBlue'));
    impG.add(named(mesh(boxGeo(0.15, 0.62, 0.38, 0.84, -0.015, 0.015), paint(ORANGE, { grain: false })), 'bladeFirst'));
    impG.add(named(mesh(cylGeo('y', 0.16, 0.34, 0.86, 0, 0, 32), paint(BLUE, { grain: false })), 'impellerHub'));
    const rim = lathe(tubeProfile(0.54, 0.62, 0.36, 0.38, 0.002), 64);
    impG.add(named(mesh(rim, paint(0x2464a6, { grain: false })), 'impellerRim'));
    impG.add(named(mesh(cylGeo('y', 0.06, 0.86, 0.87, 0, 0, 16), matSteel), 'magnetAxle'));
    impG.add(makeMagnet('lowerMagnet', 0.87));
  }

  // ═════════════ 막힌 판(2단계: 왼쪽 앞 사분의 일은 처음부터 없다) ═════════════
  const plateG = named(new THREE.Group(), 'sealPlateG');
  g.add(plateG);
  {
    const R = 1.62;
    const pts: V2[] = [[0, 0], [0, R], ...arcPts(0, 0, R, PI / 2, -PI, 90).slice(1)];
    // 윗면은 은색 그대로, 잘린 세로면(x = 0, z = 0)만 살구색
    const m = named(
      mesh(splitCut(planPrism(dedupe(pts), 0.98, 1.06), (v) => v.every((q) => Math.abs(q[0]!) < 1e-5) || v.every((q) => Math.abs(q[2]!) < 1e-5)), matPlate),
      'sealPlate'
    );
    m.material = [matPlate, matCut];
    plateG.add(m);
    // 판의 받침 테(r .70~.94, 몸통 벽 윗면 .92 와 판 밑면 .98 사이). 설계표에는 없지만 벽 윗면과 판 사이가 .06 떠 있어 판을 받치는 쪽을 더했다. 판과 같이 왼쪽 앞 사분의 일이 없다
    const ringPts: V2[] = [...arcPts(0, 0, 0.94, PI / 2, -PI, 90), ...arcPts(0, 0, 0.7, -PI, PI / 2, 60)];
    const ring = named(
      mesh(splitCut(planPrism(dedupe(ringPts), 0.92, 0.98), (v) => v.every((q) => Math.abs(q[0]!) < 1e-5) || v.every((q) => Math.abs(q[2]!) < 1e-5)), matBrass),
      'sealPlateSeat'
    );
    ring.material = [matBrass, matCut];
    plateG.add(ring);
  }

  // ═════════════ 기어열(2단계) ═════════════
  const trainG = named(new THREE.Group(), 'gearTrain');
  g.add(trainG);
  // 고정 축받이·핀
  const pinA = named(mesh(cylGeo('y', 0.03, 1.06, 1.09, 0, 0, 16), matSteel), 'plateShortPin');
  trainG.add(pinA);
  for (const [nm, bx, bz] of [['bearingB', B_X, B_Z], ['bearingC', C_X, C_Z]] as const) {
    const m = named(mesh(lathe(tubeProfile(0.026, 0.08, 1.06, 1.18, 0.002), 32), paint(0x6f8291, { grain: false })), nm);
    m.position.set(bx, 0, bz);
    trainG.add(m);
  }

  // A: 위 자석 + 짧은 축 + 이 12개(θA = θ)
  const aSpin = named(new THREE.Group(), 'axisA');
  trainG.add(aSpin);
  aSpin.add(makeMagnet('upperMagnet', 1.09));
  aSpin.add(named(mesh(cylGeo('y', 0.024, 1.17, 1.36, 0, 0, 16), matSteel), 'shaftA'));
  const gA = mkSpur('gearA12', 12, ORANGE, 1.28);
  aSpin.add(gA.holder);

  // B: 이 36개 + 이 12개 + 별침(θB). 아랫부분은 2단계, 윗부분(별침)은 0·2단계에 보인다
  const bSpin = named(new THREE.Group(), 'axisB');
  bSpin.position.set(B_X, 0, B_Z);
  g.add(bSpin);
  const bLow = named(new THREE.Group(), 'axisBLow');
  bSpin.add(bLow);
  bLow.add(named(mesh(cylGeo('y', 0.024, 1.06, 2.5, 0, 0, 16), matSteel), 'shaftB'));
  const gB36 = mkSpur('gearB36', 36, BLUE, 1.28);
  const gB12 = mkSpur('gearB12', 12, ORANGE, 1.52);
  bLow.add(gB36.holder, gB12.holder);
  bLow.add(named(mesh(lathe(tubeProfile(0.024, 0.07056, 1.22, 1.34, 0.002), 40), matSteel), 'hubB36'));
  const bTop = named(new THREE.Group(), 'axisBTop');
  bSpin.add(bTop);
  bTop.add(named(mesh(cylGeo('y', 0.024, 2.5, 2.58, 0, 0, 16), matSteel), 'shaftBTop'));
  const starM = named(mesh(starGeo(2.58), matStar), 'starNeedle');
  bTop.add(starM);

  // C: 이 48개 + 아래쪽 직각 기어(θC, θ/12 + 11.25°)
  const cSpin = named(new THREE.Group(), 'axisC');
  cSpin.position.set(C_X, 0, C_Z);
  trainG.add(cSpin);
  cSpin.add(named(mesh(cylGeo('y', 0.024, 1.06, 1.9, 0, 0, 16), matSteel), 'shaftC'));
  const gC48 = mkSpur('gearC48', 48, BLUE, 1.52);
  cSpin.add(gC48.holder);
  cSpin.add(named(mesh(lathe(tubeProfile(0.024, 0.09408, 1.46, 1.58, 0.002), 40), matSteel), 'hubC48'));
  const bevelLowG = recolor(bevelGear(16, 0.028, { width: 0.08, bore: 0.024 }), ORANGE);
  bevelLowG.name = 'bevelLower';
  const bevelLowHolder = named(new THREE.Group(), 'bevelLowerHolder');
  bevelLowHolder.rotation.x = -PI / 2;
  bevelLowHolder.position.y = 1.876;
  bevelLowHolder.add(bevelLowG);
  cSpin.add(bevelLowHolder);

  // ═════════════ 숫자 바퀴와 자리 올림(0·2·3단계) ═════════════
  const digY = 2.1;
  const digZ = -0.2;
  // 숫자 축: rotation.x = −θ/12(숫자 쪽 직각 기어의 각). 일의 자리 묶음은 그 위에서 72° 더 돈 채 붙어 있다
  const digAxis = named(new THREE.Group(), 'digitAxis');
  digAxis.position.set(0, digY, digZ);
  g.add(digAxis);
  digAxis.add(named(mesh(cylGeo('x', 0.03, -1.24, 0.6, 0, 0, 20), matSteel), 'digitShaft'));
  const bevelDigG = recolor(bevelGear(16, 0.028, { width: 0.08, bore: 0.03 }), BLUE);
  bevelDigG.name = 'bevelDigit';
  const bevelDigHolder = named(new THREE.Group(), 'bevelDigitHolder');
  bevelDigHolder.rotation.y = PI / 2;
  bevelDigHolder.position.x = 0.576;
  bevelDigHolder.add(bevelDigG);
  digAxis.add(bevelDigHolder);

  const drumTube = (x0: number, x1: number): THREE.BufferGeometry => {
    const geo = lathe(tubeProfile(0.032, 0.36, x0, x1, 0.002), 72);
    geo.rotateZ(-PI / 2);
    return geo;
  };
  // 일의 자리
  const onesG = named(new THREE.Group(), 'onesGroup');
  onesG.rotation.x = K.DRUM_OFF;
  digAxis.add(onesG);
  onesG.add(named(mesh(drumTube(0.04, 0.4), matWhite), 'drumOnes'));
  onesG.add(named(mesh(digitsGeo(0.22), matBlack), 'digitsOnes'));
  const discOnes = named(mesh(discGeo(outlineTwo(), 0.032, 0.1, -0.01), paint(ORANGE, { grain: false })), 'discOnes');
  onesG.add(discOnes);
  // 십의 자리
  const tensG = named(new THREE.Group(), 'tensGroup');
  tensG.position.set(0, digY, digZ);
  g.add(tensG);
  tensG.add(named(mesh(drumTube(-0.56, -0.2), matWhite), 'drumTens'));
  tensG.add(named(mesh(digitsGeo(-0.38), matBlack), 'digitsTens'));
  const discTens = named(mesh(discGeo(outlineTwo(), 0.032, 0.1, -0.61), paint(ORANGE, { grain: false })), 'discTens');
  tensG.add(discTens);
  const gear20Tens = named(mesh(discGeo(outline20(), 0.032, 0.1, -0.15), paint(GREEN, { grain: false })), 'gear20Tens');
  setMM(gear20Tens, { kind: 'part', fn: 'gear20' });
  tensG.add(gear20Tens);
  // 백의 자리
  const hundG = named(new THREE.Group(), 'hundredsGroup');
  hundG.position.set(0, digY, digZ);
  g.add(hundG);
  hundG.add(named(mesh(drumTube(-1.16, -0.8), matWhite), 'drumHundreds'));
  hundG.add(named(mesh(digitsGeo(-0.98), matBlack), 'digitsHundreds'));
  const gear20Hund = named(mesh(discGeo(outline20(), 0.032, 0.1, -0.75), paint(GREEN, { grain: false })), 'gear20Hundreds');
  setMM(gear20Hund, { kind: 'part', fn: 'gear20' });
  hundG.add(gear20Hund);

  // 올림 축(고정)과 올림 기어 둘
  const carryG = named(new THREE.Group(), 'carryParts');
  g.add(carryG);
  carryG.add(named(mesh(cylGeo('x', 0.02, -1.24, 0.48, digY, 0.22, 16), matSteel), 'carryShaft'));
  const carryOutline = involuteOutline(8, 0.15, 0.0825, 0);
  const carry1 = named(new THREE.Group(), 'carryGear1');
  carry1.position.set(0, digY, 0.22);
  carry1.add(mesh(discGeo(carryOutline, 0.022, 0.22, -0.08), paint(BLUE, { grain: false })));
  const carry2 = named(new THREE.Group(), 'carryGear2');
  carry2.position.set(0, digY, 0.22);
  carry2.add(mesh(discGeo(carryOutline, 0.022, 0.22, -0.68), paint(BLUE, { grain: false })));
  carryG.add(carry1, carry2);

  // 받침 둘과 뒤쪽 겉통
  const bracketGeo = (x0: number, x1: number, z0: number, z1: number): THREE.BufferGeometry => {
    const sh = shapeFrom([[1.98, z0], [2.22, z0], [2.22, z1], [1.98, z1]]);
    sh.holes.push(circlePath(digY, digZ, 0.034), circlePath(digY, 0.22, 0.024));
    const geo = extrude(sh, x1 - x0);
    permuteXYZtoZXY(geo);
    geo.translate((x0 + x1) / 2, 0, 0);
    return geo;
  };
  const bracketsG = named(new THREE.Group(), 'brackets');
  g.add(bracketsG);
  bracketsG.add(named(mesh(bracketGeo(0.42, 0.48, -1.49, 0.3), matBracket), 'rightBracket'));
  bracketsG.add(named(mesh(bracketGeo(-1.24, -1.18, -0.98, 0.3), matBracket), 'leftBracket'));
  const backCase = (() => {
    const geo = extrude(annularSector(1.55, 1.62, 30 * DEG, 150 * DEG), 1.44, 0, 24);
    geo.rotateX(-PI / 2);
    geo.translate(0, 1.78, 0);
    return named(mesh(geo, matCase), 'backCase');
  })();
  g.add(backCase);

  // ═════════════ 0단계: 겉모습 ═════════════
  const lookG = named(new THREE.Group(), 'lookParts');
  g.add(lookG);
  {
    const skirt = lathe([[0, 0.18], [0.94, 0.18], [0.98, 0.9], [1.62, 0.98], [1.62, 1.06], [0, 1.06]], 72);
    const pipe = cylGeo('x', 0.3, -2.1, 2.1, 0.62, -0.96, 40);
    // 관이 바닥에 얹히도록 아래에 받침 상자(관 안쪽에 들어감)
    const saddle = boxGeo(-2.1, 2.1, 0.18, 0.42, -1.12, -0.8);
    lookG.add(named(mesh(merge([skirt, pipe, saddle]), matBrass), 'bodySkirt'));
    for (const sx of [-1, 1]) {
      const d = cylGeo('x', 0.2, sx > 0 ? 2.098 : -2.104, sx > 0 ? 2.104 : -2.098, 0.62, -0.96, 32);
      lookG.add(named(mesh(d, matDark), sx > 0 ? 'pipeEndRight' : 'pipeEndLeft'));
    }
    const wall = new THREE.Shape();
    wall.absarc(0, 0, 1.62, 0, 2 * PI, false);
    wall.holes.push(circlePath(0, 0, 1.55));
    const wg = extrude(wall, 1.7);
    wg.rotateX(-PI / 2);
    wg.translate(0, 1.91, 0);
    lookG.add(named(mesh(wg, paint(0x345466)), 'caseWall'));
    const dial = new THREE.Shape();
    dial.absarc(0, 0, 1.55, 0, 2 * PI, false);
    dial.holes.push(pathFrom([[-1.22, -0.06], [0.46, -0.06], [0.46, 0.36], [-1.22, 0.36]]), circlePath(K.B_XY[0], K.B_XY[1], 0.035));
    const dg = extrude(dial, 0.04);
    dg.rotateX(-PI / 2);
    dg.translate(0, 2.54, 0);
    lookG.add(named(mesh(dg, matWhite), 'dialPlate'));
    // 유리: 투명도 .10, 반사 없는 얇은 판(광택을 빼야 아래 숫자가 하얗게 가려지지 않는다)
    const glassMat = new THREE.MeshBasicMaterial({ color: 0x4d6a80, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });
    const gl = named(new THREE.Mesh(cylGeo('y', 1.55, 2.66, 2.68, 0, 0, 72), glassMat), 'glassCover');
    gl.castShadow = false;
    gl.receiveShadow = false;
    gl.renderOrder = 3;
    lookG.add(gl);
  }

  // ═════════════ 1단계: 물 점과 힘 화살표 ═════════════
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 14, 10), paint(0x0f65c5, { grain: false }), K.DOT_MAX);
  dots.name = 'waterDots';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  setMM(dots, { kind: 'flow' });
  dots.userData.noAO = true;
  g.add(dots);
  const tmpM = new THREE.Matrix4();
  const pp = { x: 0, z: 0 };

  const arrowM = glow(RED_PUSH, 0.9);
  arrowM.depthTest = false;
  arrowM.depthWrite = false;
  const pushArrow = named(new THREE.Group(), 'waterPush');
  {
    const m = mesh(flatArrowGeo(0.38), arrowM);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    pushArrow.add(m);
    pushArrow.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(pushArrow, { kind: 'arrow' });
    pushArrow.position.set(-0.52, 1.0, -0.62);
    g.add(pushArrow);
  }

  // ───────────── 지시선 끝(tip): 모두 고정된 부모 g 에 둔다 ─────────────
  const tipCarry = addTip('tipCarryGear', g, -0.08, digY, 0.37);
  const tips: [string, number, number, number][] = [
    ['tipDigits0', 0.055, 2.46, -0.2], ['tipStar0', 0.401, 2.602, 0.539], ['tipGlass0', 0.95, 2.682, 1.1],
    ['tipPipeIn0', -2.08, 0.9, -0.85], ['tipPipeOut0', 2.08, 0.9, -0.85],
    ['tipNozzle1', -0.64, 0.922, -0.45], ['tipImpeller1', 0.42, 0.382, 0.42], ['tipMagnet1', 0.2, 0.952, 0.1], ['tipChamber1', -0.58, 0.922, 0.58],
    ['tipImpeller2', -0.3, 0.382, 0.508], ['tipMagnet2', -0.18, 0.91, 0.241], ['tipPlate2', -0.8, 1.02, 0.003], ['tipUpper2', -0.18, 1.13, 0.241],
    ['tipGear2', 0.55, 1.342, 0.87], ['tipBevel2', 0.72, 1.85, -0.016], ['tipDigits2', 0.37, 2.376, 0.033],
    ['tipHund3', -1.13, 2.376, 0.033], ['tipTens3', -0.53, 2.376, 0.033], ['tipOnes3', 0.37, 2.376, 0.033],
    ['tipDisc3', -0.02, 2.327, -0.067], ['tipGear20_3', -0.745, 2.327, -0.067]
  ];
  for (const [nm, x, y, z] of tips) addTip(nm, g, x, y, z);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    target: string | null;
    px: number;
    py: number;
    pz: number;
    k: number;
    /** 흐름이 있을 때만 */
    needsF?: boolean;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '숫자 바퀴', target: 'tipDigits0', px: -1.15, py: 2.98, pz: -0.5, k: 0.66 },
    { stage: 0, text: '별침', target: 'tipStar0', px: 0.95, py: 3.0, pz: -0.5, k: 0.66 },
    { stage: 0, text: '유리 덮개', target: 'tipGlass0', px: 1.3, py: 2.1, pz: 1.75, k: 0.66 },
    { stage: 0, text: '들어오는 관', target: 'tipPipeIn0', px: -2.2, py: 0.5, pz: -0.1, k: 0.66 },
    { stage: 0, text: '나가는 관', target: 'tipPipeOut0', px: 2.2, py: 0.5, pz: -0.1, k: 0.66 },
    { stage: 1, text: '들어오는 물', target: null, px: -1.55, py: 0.95, pz: -1.62, k: 0.62 },
    { stage: 1, text: '나가는 물', target: null, px: 1.55, py: 0.95, pz: -1.62, k: 0.62 },
    { stage: 1, text: '좁은 물길(노즐)', target: 'tipNozzle1', px: -1.5, py: 0.95, pz: -0.2, k: 0.62 },
    { stage: 1, text: '날개 바퀴', target: 'tipImpeller1', px: 1.42, py: 0.95, pz: 0.75, k: 0.62 },
    { stage: 1, text: '아래 자석', target: 'tipMagnet1', px: 1.4, py: 0.95, pz: 0.15, k: 0.62 },
    { stage: 1, text: '날개방', target: 'tipChamber1', px: -1.35, py: 0.95, pz: 0.95, k: 0.62 },
    // 설계표는 (−.95, .95, .55)였으나 화살표에서 멀어, 화살표 몸 바로 왼쪽으로 옮김
    { stage: 1, text: '물이 미는 힘', target: null, px: -1.14, py: 1.0, pz: -0.5, k: 0.56, needsF: true },
    // 설계표는 y .30(바닥 윗면 높이)이라 바닥과 겹쳐 .34 로 올림
    { stage: 2, text: '날개 바퀴', target: 'tipImpeller2', px: -1.25, py: 0.34, pz: 0.9, k: 0.6 },
    { stage: 2, text: '아래 자석', target: 'tipMagnet2', px: -1.35, py: 0.88, pz: 0.5, k: 0.6 },
    { stage: 2, text: '막힌 판', target: 'tipPlate2', px: -1.72, py: 1.28, pz: 0.2, k: 0.6 },
    { stage: 2, text: '위 자석', target: 'tipUpper2', px: -1.0, py: 1.62, pz: 0.6, k: 0.6 },
    { stage: 2, text: '감속 기어', target: 'tipGear2', px: 1.3, py: 0.75, pz: 1.4, k: 0.6 },
    { stage: 2, text: '직각으로 바꾸는 기어', target: 'tipBevel2', px: 1.35, py: 2.75, pz: 0, k: 0.6 },
    { stage: 2, text: '숫자 바퀴', target: 'tipDigits2', px: -0.4, py: 2.9, pz: 0, k: 0.6 },
    { stage: 3, text: '백의 자리 바퀴', target: 'tipHund3', px: -1.1, py: 2.72, pz: -0.1, k: 0.34 },
    { stage: 3, text: '십의 자리 바퀴', target: 'tipTens3', px: -0.38, py: 2.72, pz: -0.1, k: 0.34 },
    { stage: 3, text: '일의 자리 바퀴', target: 'tipOnes3', px: 0.42, py: 2.72, pz: -0.1, k: 0.34 },
    { stage: 3, text: '이가 두 개인 원판', target: 'tipDisc3', px: 0.5, py: 1.8, pz: 0.5, k: 0.34 },
    { stage: 3, text: '이가 20개인 기어', target: 'tipGear20_3', px: -0.98, py: 1.8, pz: 0.5, k: 0.34 },
    { stage: 3, text: '자리 올림 기어', target: 'tipCarryGear', px: -0.22, py: 1.66, pz: 0.6, k: 0.34 }
  ];
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.text}_${td.stage}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target === null ? noLeader : td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.px, td.py, td.pz);
    g.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 자세 ─────────────
  let tm = 0;
  let stage = 0;
  const d = K.newDrive();

  const placeDots = (): void => {
    const s0 = K.dotStart(d.theta);
    for (let j = 0; j < dots.count; j++) {
      const s = s0 + j * K.G;
      const sc = s < K.TOTAL ? K.dotScale(s) : 0;
      if (sc > 0.002) {
        K.pathAt(s, pp);
        tmpM.makeScale(sc, sc, sc);
        tmpM.setPosition(pp.x, 0.74, pp.z);
      } else {
        tmpM.makeScale(0, 0, 0);
        tmpM.setPosition(0, -10, 0);
      }
      dots.setMatrixAt(j, tmpM);
    }
    dots.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 조작: 수도꼭지(연 정도 0~100% → 흐르는 양 0~1) ─────────────
  // 자동에서도 dW/dt = 2f 이다(f 의 오르내림과 S 의 기울기가 같은 모양). 조작에서는 같은 W 를 f 로 이어서 쌓아 거꾸로 돌지 않는다.
  let manual = false;
  let tap = 0;
  let lastSpeed = 0;
  const man = { W: 0, W0: 0, f: 0 };
  const ret = { on: false, f0: 0, t0: 0 };
  const TAU_F = 0.25;
  const RET_D = 0.5;

  const apply = (): void => {
    if (manual) {
      K.fill(man.W, man.f, d);
      d.Wc = man.W - man.W0;
    } else {
      K.drive(tm, d);
      if (ret.on) {
        const x = (tm - ret.t0) / RET_D;
        if (x >= 1) ret.on = false;
        else {
          const r = (1 - x) * (1 - x);
          d.f += (ret.f0 - d.f) * r;
        }
      }
    }
    impG.rotation.y = d.theta;
    aSpin.rotation.y = d.thA;
    bSpin.rotation.y = d.thB;
    cSpin.rotation.y = d.bevelLow;
    gC48.gear.rotation.z = d.thC - d.bevelLow;
    digAxis.rotation.x = d.bevelDig;
    tensG.rotation.x = d.drumTens;
    hundG.rotation.x = d.drumHund;
    carry1.rotation.x = d.carry1;
    carry2.rotation.x = d.carry2;
    // 자리 올림 기어의 tip: 둘레의 이 가운데 앞쪽(+z)에 가장 가까운 것
    const a = (K.mod(d.carry1 / DEG + 22.5, 45) - 22.5) * DEG;
    tipCarry.position.set(-0.08, digY - 0.148 * Math.sin(a), 0.22 + 0.148 * Math.cos(a));
    if (stage === 1) placeDots();
    pushArrow.visible = stage === 1 && d.f > 0.01;
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      wraps[i]!.visible = td.stage === stage && (td.needsF !== true || d.f > 0.01);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    const s = stage;
    lookG.visible = s === 0;
    floorM.visible = s === 1 || s === 2;
    wallsG.visible = s === 1 || s === 2;
    nearLeftFront.visible = s === 1;
    plateG.visible = s === 2;
    trainG.visible = s === 2;
    bLow.visible = s === 2;
    bTop.visible = s === 0 || s === 2;
    bevelDigHolder.visible = s === 2;
    bracketsG.visible = s !== 1;
    carryG.visible = s >= 2;
    backCase.visible = s >= 2;
    discOnes.visible = discTens.visible = gear20Tens.visible = gear20Hund.visible = s >= 2;
    dots.visible = s === 1;
    digAxis.visible = s !== 1;
    tensG.visible = s !== 1;
    hundG.visible = s !== 1;
    apply();
  };
  apply();
  setStage(0);

  const 원리 = [
    '지나가는 물의 양에 따라 날개가 돌아요. 기어가 이 회전을 줄여 숫자를 바꿔요. 별침은 작은 흐름도 알아보기 쉽게 도와줘요.',
    '좁은 물길의 방향은 날개의 중심이 아니라 바깥쪽을 향해요. 그래서 물이 한쪽으로만 날개를 밀어요. 이 모형에서는 흐르는 양이 두 배이면 날개도 두 배로 돌아요. 실제로도 거의 비례하지만, 흐름이 아주 적으면 마찰 때문에 정확도가 낮아질 수 있어요.',
    '막힌 판은 물이 숫자판 쪽으로 가지 못하게 해요. 판을 사이에 둔 두 자석의 반대 극이 서로 당겨 함께 돌아요. 기어는 3배와 4배로 두 번 줄여서, 날개가 12바퀴 돌 때 숫자 쪽 축은 한 바퀴 돌아요.',
    '아래 자리의 두 이는 9에서 0으로 넘어갈 때만 파란 기어를 밀어요. 파란 기어가 90° 돌면 이가 20개인 다음 바퀴는 36°, 곧 10분의 1바퀴 돌아요. 백의 자리도 같은 방법으로 넘어가요.'
  ];
  const memo = [
    '실제보다 숫자가 아주 빨리 넘어가요. 모형은 날개 12바퀴에 숫자 10칸이 넘어가며, 이 값은 실제 물의 양이 아니에요. 물이 한 곳으로 들어오는 건식 계량기를 크게 그렸어요. 여러 곳으로 물이 들어오거나 숫자판까지 물이 닿는 것도 있어요.',
    '물은 방 전체에 가득해요. 점은 앞쪽 반 바퀴의 흐름만 줄여 보여요. 물과 날개의 실제 빠르기는 서로 조금 달라요.',
    '실제로는 웜기어 등을 써서 훨씬 많이 줄여요. 자석의 극 수를 줄였고, 위 자석이 조금 뒤따르는 것은 뺐어요. 판은 실제로 전체가 막혀 있어요.',
    '숫자 세 자리만 보였어요. 쉬는 동안 파란 기어를 붙잡는 둥근 면은 생략했어요. 실제 자리 올림 기어의 이와 모양은 달라요.'
  ];
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '물 흐름(최대 = 100%)', value: `${Math.round(100 * d.f)}%` });
    out.push({ label: '숫자판(모형의 값)', value: String(Math.floor(d.u) % 1000).padStart(3, '0') });
    out.push({ label: manual ? '꼭지를 연 뒤 넘어간 숫자' : '지금까지 이 주기에 넘어간 숫자', value: `${((10 * d.Wc) / K.PER).toFixed(1)}칸` });
    if (stage === 1) out.push({ label: manual ? '꼭지를 연 뒤 날개가 돈 수' : '날개가 이번 주기에 돈 수', value: `${((12 * d.Wc) / K.PER).toFixed(1)}바퀴` });
    if (stage === 2) out.push({ label: '날개와 숫자 쪽 축의 회전', value: '12 : 1' });
    if (stage === 3) {
      out.push({ label: '십의 자리', value: K.mod(d.u, 10) > 9 ? '넘어가는 중' : '기다림' });
      out.push({ label: '백의 자리', value: K.mod(d.z, 10) > 9 ? '넘어가는 중' : '기다림' });
    }
    if (manual) out.push({ label: '조작', value: '수도꼭지를 연 만큼 물이 흘러요. 많이 열수록 날개와 숫자가 빨리 돌고, 잠그면 물 점·날개·숫자가 모두 서요. 숫자는 늘기만 해요.' });
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({ label: '메모', value: memo[0]! });
    if (stage > 0) out.push({ label: '메모', value: memo[stage]! });
    out.push({
      label: '메모',
      value: '집에서 물을 모두 잠갔는데 별침이 돌면 어디에선가 물이 샐 수 있어요. 변기 물통이 채워지는 중은 아닌지도 확인하고, 어른에게 알려 수도를 관리하는 곳에 물어봐요. 계량기를 뜯거나 만지지 마세요. 무거운 뚜껑도 혼자 열지 마세요.'
    });
    return out;
  };

  const views = [
    { pos: [0, 5.55, 4.6], target: [0, 1.4, 0] },
    { pos: [0, 5.15, 2.55], target: [0, 0.6, -0.22] },
    { pos: [-1.5, 3.05, 5.05], target: [0.02, 1.35, -0.05] },
    { pos: [-0.35, 3.72, 2.25], target: [-0.35, 2.1, 0] }
  ] as const;

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '물이 흐를 때 빨간 별침과 숫자가 움직여요. 물이 멈추면 둘도 멈추는지 보세요.', view: { pos: [...views[0].pos], target: [...views[0].target] } },
      { id: 'water', label: '물과 날개', hint: '왼쪽의 좁은 길에서 나온 물이 날개의 바깥쪽을 한 방향으로 밀어요. 물이 나가는 곳까지 따라가 보세요.', view: { pos: [...views[1].pos], target: [...views[1].target] } },
      { id: 'gears', label: '자석과 기어', hint: '막힌 판이 물과 기어를 나눠요. 서로 닿지 않는 두 자석이 어떻게 함께 도는지 보세요.', view: { pos: [...views[2].pos], target: [...views[2].target] } },
      { id: 'carry', label: '자리 올림', hint: '일의 자리가 9에서 0으로 넘어갈 때 주황색 두 이와 파란 기어, 다음 숫자를 차례로 보세요.', view: { pos: [...views[3].pos], target: [...views[3].target] } }
    ],
    setStage,
    controls: [{ id: 'tap', label: '수도꼭지 연 정도', min: 0, max: 100, step: 1, value: 0, unit: '%' }],
    presets: [
      { label: '잠금', values: { tap: 0 } },
      { label: '조금', values: { tap: 30 } },
      { label: '활짝', values: { tap: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'tap') return;
      if (!manual) {
        // 지금 자세에서 이어 간다(W 와 f 를 그대로 물려받는다)
        K.drive(tm, d);
        manual = true;
        ret.on = false;
        man.W = d.W;
        man.W0 = d.W;
        man.f = d.f;
      }
      tap = Math.max(0, Math.min(100, v));
      // 멈춰 있을 때는 바로, 움직이는 중에는 update 가 부드럽게 따라간다
      if (lastSpeed <= 0) man.f = tap / 100;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      // 지금 숫자·각에 닿는 자동 시각으로 옮겨 앞으로만 이어 간다. 흐름 세기만 짧게 부드럽게 맞춘다
      tm = K.timeOfW(man.W);
      ret.on = true;
      ret.f0 = man.f;
      ret.t0 = tm;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      const span = dt * speed;
      if (manual) {
        if (span > 0) {
          const q = tap / 100;
          const e = Math.exp(-span / TAU_F);
          // ∫f dt (f 는 q 로 지수로 다가간다), 그리고 W' = 2f
          man.W += 2 * (q * span + (man.f - q) * TAU_F * (1 - e));
          man.f = q + (man.f - q) * e;
        }
      } else tm += span;
      apply();
    },
    view: { pos: [...views[0].pos], target: [...views[0].target] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
