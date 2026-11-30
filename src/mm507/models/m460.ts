// 460 페어베언의 물푸개 — 기관 빔이 지렛대를 흔들면 연결봉이 큰 국자(물푸개)를 들었다 놓는다.
// 지렛대 각 λ(t) 하나만 시간표, 물푸개 각 β·연결봉·덮개 밸브·속 물은 모두 기하와 t 의 식(설계표 460 · 키트 k460).
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { circleIntersect, displayStand, leaderTo, setMM, tag } from '../kit';
import { clipRect460, flowArrow460 } from '../kit/k460';
import { zExt, zRod } from '../kit/k336';
import { circlePath, merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { brass, castIron, darkSteel, glass, glow, paint, steel } from '../../models/materials';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const frac = (x: number): number => x - Math.floor(x);

const O: V2 = [-1.0, 1.6]; // 돌쩌귀
const L: V2 = [1.25, 2.15]; // 지렛대 굴대
const RS = 1.2; // 돌쩌귀 ↔ 홈 핀 S
const RQ = 0.95; // 굴대 ↔ 홈 핀 Q
const LP = 0.9; // 연결봉 길이
const T = 6;
const WP = 0.7; // 웅덩이 물 면
const WC = 1.03; // 높은 물길 물 면
const SPILL0 = 2.2426; // 턱을 넘기 시작하는 때

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 지렛대 각 λ(rad, + = 왼쪽 끝이 올라감) */
const lam460 = (t: number): number => (4.2321 - 26.351 * Math.cos((2 * Math.PI * t) / T)) * DEG;
const qPos = (l: number): V2 => [L[0] - RQ * Math.cos(l), L[1] + RQ * Math.sin(l)];

/** 물푸개 홈 핀 S(아래쪽 교점) */
function sPos(l: number): V2 {
  const q = qPos(l);
  const a = circleIntersect(O, RS, q, LP, false);
  const b = circleIntersect(O, RS, q, LP, true);
  if (a && b) return a[1] <= b[1] ? a : b;
  return (a ?? b ?? [0, 1]) as V2;
}
/** 물푸개 각 β(rad, + = 오른쪽 끝이 내려감) */
function beta460(t: number): number {
  const s = sPos(lam460(t));
  return Math.atan2(-(s[1] - O[1]), s[0] - O[0]);
}
const dbeta460 = (t: number): number => (beta460(t + 0.005) - beta460(t - 0.005)) / 0.01; // rad/s

/** 물푸개 로컬 → 세계 */
const toWorld = (x: number, y: number, b: number): V2 => {
  const c = Math.cos(b);
  const s = Math.sin(b);
  return [O[0] + x * c + y * s, O[1] - x * s + y * c];
};

// 물푸개 속 물 넓이: 안쪽 직사각을 세계 수평선으로 자른 넓이
const IN = { x0: -0.27, x1: 1.72, y0: -0.28, y1: -0.07 };
const areaAt = (b: number, h: number): number => clipRect460(IN.x0, IN.x1, IN.y0, IN.y1, b, h).area;
const capA = (b: number): number => areaAt(b, toWorld(-0.27, -0.22, b)[1]);
const pitA = (b: number): number => areaAt(b, WP);
const A_REM = capA(-8 * DEG);
const A_MAX = pitA(32 * DEG);

function waterA460(t: number): number {
  const tc = mod(t, T);
  const b = beta460(tc);
  return tc < 3 ? Math.min(A_MAX, capA(b)) : Math.max(A_REM, pitA(b));
}
function level460(t: number, b: number): number {
  const a = waterA460(t);
  let lo = -1;
  let hi = 4;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (areaAt(b, m) < a) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
/** 덮개 밸브 각 φ_v(rad) */
function valve460(t: number, b: number): number {
  const db = dbeta460(t) / DEG; // 도/초
  const y = toWorld(1.51, -0.28, b)[1];
  if (db <= 0 || y >= WP) return 0;
  return 60 * DEG * Math.min(1, db / 12) * Math.min(1, (WP - y) / 0.05);
}

/** 속 부품이 또렷이 보이는 물·유리: 겉 반사를 없애고 앞쪽 면만 그린다 */
function clearMat(color: number, opacity: number): THREE.Material {
  const m = glass(color, opacity);
  m.side = THREE.FrontSide;
  m.clearcoat = 0;
  m.roughness = 0.6;
  m.envMapIntensity = 0.25;
  return m;
}

/** 물속 부품: 본 메시는 불투명으로 남기고(그늘 계산에서 빠지면 뒤쪽 그늘이 비쳐 보인다) 같은 모양만 물보다 나중에 겹쳐 그린다 */
function overWaterPart(root: THREE.Object3D): void {
  const parts: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) parts.push(o);
  });
  for (const m of parts) {
    const over = (m.material as THREE.Material).clone();
    over.transparent = true;
    const twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 6;
    setMM(twin, { kind: 'flow' }); // 검사·지시선에서 뺀다
    m.add(twin);
  }
}

/** 물 점: 물·유리보다 나중에 그려 제 색 그대로 보이게 한다(깊이 검사는 그대로라 벽 뒤에서는 가려진다) */
function overWater(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.renderOrder = 6;
    const m = o.material as THREE.Material;
    m.transparent = true; // 투명 순서로 보내되 불투명도는 1
  });
}

export default function buildM460(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let lamV = 0;
  let betaV = 0;
  let phiV = 0;
  g.add(displayStand());

  // ── 땅(흙빛) ──
  const soil = (): THREE.Material => paint(0x7a6448);
  const bankWall = mesh(boxGeo(-1.95, -1.85, 0.18, 1.15, -0.25, 0.55), soil());
  bankWall.name = 'bankWall';
  const channelBed = mesh(boxGeo(-1.85, -1.15, 0.18, 0.6, -0.25, 0.55), soil());
  channelBed.name = 'channelBed';
  const ridge = mesh(
    zExt(
      shapeFrom([
        [-1.15, 0.18],
        [-0.4, 0.18],
        [-0.4, 0.25],
        [-1.0, 1.15],
        [-1.15, 1.15]
      ]),
      -0.25,
      0.55
    ),
    soil()
  );
  ridge.name = 'ridge';
  const pitFloor = mesh(boxGeo(-0.4, 0.7, 0.18, 0.25, -0.25, 0.55), soil());
  pitFloor.name = 'pitFloor';
  const bankR = mesh(
    zExt(
      shapeFrom([
        [0.7, 0.18],
        [1.95, 0.18],
        [1.95, 1.55],
        [0.85, 1.55],
        [0.7, 0.25]
      ]),
      -0.25,
      0.55
    ),
    soil()
  );
  bankR.name = 'bankR';
  g.add(bankWall, channelBed, ridge, pitFloor, bankR);

  // ── 물(고정) ──
  const channelWater = mesh(boxGeo(-1.848, -1.152, 0.602, WC, -0.24, 0.54), clearMat(0x1478e0, 0.7));
  channelWater.name = 'channelWater';
  // 웅덩이 물: 물푸개 끝이 잠기는 물이라 속이 찬 상자면 '박힘'이 된다 — 두께 없는 판(앞·뒤 단면, 수면)으로
  const pitWater = new THREE.Group();
  pitWater.name = 'pitWater';
  const pitOutline: V2[] = [
    [-0.4, 0.252],
    [0.7, 0.252],
    [0.75, 0.698],
    [-0.697, 0.698]
  ];
  const pitFront = mesh(new THREE.ShapeGeometry(shapeFrom(pitOutline)), clearMat(0x1478e0, 0.3));
  pitFront.name = 'pitWaterFront';
  pitFront.position.z = 0.54;
  const pitBack = mesh(new THREE.ShapeGeometry(shapeFrom(pitOutline)), clearMat(0x1478e0, 0.3));
  pitBack.name = 'pitWaterBack';
  pitBack.position.z = -0.24;
  const topGeo = new THREE.PlaneGeometry(1.447, 0.78);
  topGeo.rotateX(-Math.PI / 2);
  const pitTop = mesh(topGeo, clearMat(0x3a9cf0, 0.62)); // 수면 — 이름표 지시선이 닿을 몸통(0.6 미만은 대상에서 빠짐)
  pitTop.name = 'pitWaterTop';
  pitTop.position.set(0.0265, 0.698, 0.15);
  for (const m of [pitFront, pitBack, pitTop]) m.castShadow = false;
  pitWater.add(pitFront, pitBack, pitTop);
  g.add(channelWater, pitWater);

  // ── 돌쩌귀 받침 판 둘 + 핀 ──
  const brShape = (): THREE.Shape => {
    const s = shapeFrom([
      [-1.13, 1.15],
      [-1.0, 1.15],
      [-0.94, 1.66],
      [-1.06, 1.66]
    ]);
    s.holes.push(circlePath(O[0], O[1], 0.027));
    return s;
  };
  const hingeBracket = mesh(merge([zExt(brShape(), -0.11, -0.07), zExt(brShape(), 0.37, 0.41)]), castIron());
  hingeBracket.name = 'hingeBracket';
  const hingePin = mesh(zRod(0.025, -0.12, 0.42, 0, 0, 24), steel());
  hingePin.name = 'hingePin';
  hingePin.position.set(O[0], O[1], 0);
  g.add(hingeBracket, hingePin);

  // ── 물푸개 묶음(원점 = 돌쩌귀, rotation.z = −β) ──
  const scoop = new THREE.Group();
  scoop.name = 'scoop';
  scoop.position.set(O[0], O[1], 0);
  g.add(scoop);
  const wood = (): THREE.Material => paint(0xd8a050);
  // 바닥판·윗판은 뒤 옆판·앞 옆판 안에 0.01 묻어 같은 자리 면이 겹치지 않게
  const scoopFloor = mesh(merge([boxGeo(-0.298, 1.42, -0.31, -0.28, -0.03, 0.33), boxGeo(1.6, 1.748, -0.31, -0.28, -0.03, 0.33)]), wood());
  scoopFloor.name = 'scoopFloor';
  const scoopTop = mesh(boxGeo(-0.298, 1.748, -0.07, -0.04, -0.03, 0.33), wood());
  scoopTop.name = 'scoopTop';
  const scoopEnd = mesh(boxGeo(1.72, 1.75, -0.28, -0.07, -0.02, 0.32), wood());
  scoopEnd.name = 'scoopEnd';
  const sill = mesh(boxGeo(-0.3, -0.27, -0.28, -0.22, -0.02, 0.32), wood());
  sill.name = 'sill';
  const scoopBack = mesh(boxGeo(-0.3, 1.75, -0.31, -0.04, -0.05, -0.02), wood());
  scoopBack.name = 'scoopBack';
  const scoopFront = mesh(boxGeo(-0.3, 1.75, -0.31, -0.04, 0.32, 0.35), clearMat(0xcfe8ff, 0.08));
  scoopFront.name = 'scoopFront';
  const knGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.4, 24);
  knGeo.rotateX(Math.PI / 2);
  knGeo.translate(0, 0, 0.15);
  const scoopKnuckle = mesh(knGeo, brass());
  scoopKnuckle.name = 'scoopKnuckle';
  const notchShape = shapeFrom([
    [1.0, -0.1],
    [1.45, -0.1],
    [1.45, 0.05],
    [1.0, 0.05]
  ]);
  for (const x of [1.05, 1.2, 1.35]) notchShape.holes.push(circlePath(x, 0, 0.021));
  const scoopNotches = mesh(zExt(notchShape, 0.33, 0.39), darkSteel());
  scoopNotches.name = 'scoopNotches';
  const pinS = mesh(zRod(0.02, 0.332, 0.46, 0, 0, 20), steel());
  pinS.name = 'pinS';
  pinS.position.set(1.2, 0, 0);
  scoop.add(scoopFloor, scoopTop, scoopEnd, sill, scoopBack, scoopFront, scoopKnuckle, scoopNotches, pinS);

  // 덮개 밸브(핀에 매달린 판)
  const valveGroup = new THREE.Group();
  valveGroup.name = 'valveGroup';
  valveGroup.position.set(1.4, -0.28, 0);
  const valveFlap = mesh(boxGeo(0, 0.22, 0, 0.02, -0.015, 0.315), paint(0xd8432f));
  valveFlap.name = 'valveFlap';
  valveGroup.add(valveFlap);
  const valvePin = mesh(zRod(0.012, -0.02, 0.32, 0, 0, 16), steel());
  valvePin.name = 'valvePin';
  valvePin.position.set(1.4, -0.27, 0);
  scoop.add(valveGroup, valvePin);

  // 속 물(매 프레임 새 모양)
  const scoopWater = mesh(new THREE.BufferGeometry(), clearMat(0x0a6ae0, 0.75));
  scoopWater.name = 'scoopWater';
  scoopWater.castShadow = false;
  scoopWater.visible = false;
  scoop.add(scoopWater);

  // ── 연결봉(+x 로 길이 0.9 인 판을 만들어 S 에 두고 Q 쪽으로 돌린다) ──
  const pitman = mesh(zExt(stadiumShape(0, 0, LP, 0, 0.03), 0.4, 0.44), steel());
  pitman.name = 'pitman';
  g.add(pitman);

  // ── 지렛대 묶음(원점 굴대, rotation.z = π − λ) ──
  const leverGroup = new THREE.Group();
  leverGroup.name = 'leverGroup';
  leverGroup.position.set(L[0], L[1], 0);
  g.add(leverGroup);
  const leverShape = shapeFrom([
    [-0.5, -0.06],
    [1.18, -0.045],
    [1.18, 0.045],
    [-0.5, 0.06],
    [-0.56, 0.02],
    [-0.5, 0],
    [-0.56, -0.02]
  ]);
  leverShape.holes.push(circlePath(0, 0, 0.027));
  for (const x of [0.8, 0.95, 1.1]) leverShape.holes.push(circlePath(x, 0, 0.021));
  const lever = mesh(zExt(leverShape, 0.05, 0.25), paint(0x3d5a80));
  lever.name = 'lever';
  const rings: THREE.BufferGeometry[] = [];
  for (const x of [0.8, 0.95, 1.1]) {
    const tg = new THREE.TorusGeometry(0.028, 0.006, 8, 24);
    tg.translate(x, 0, 0.252);
    rings.push(tg);
  }
  const leverNotches = mesh(merge(rings), brass());
  leverNotches.name = 'leverNotches';
  const leverMark = mesh(boxGeo(0.3, 0.4, -0.012, 0.012, 0.249, 0.256), paint(0xd8432f));
  leverMark.name = 'leverMark';
  const pinQ = mesh(zRod(0.02, 0.05, 0.46, 0, 0, 20), steel());
  pinQ.name = 'pinQ';
  pinQ.position.set(RQ, 0, 0);
  leverGroup.add(lever, leverNotches, leverMark, pinQ);

  // ── 받침대 + 굴대 핀 ──
  const pedPlate = (): THREE.Shape => {
    const s = shapeFrom([
      [1.1, 1.6],
      [1.4, 1.6],
      [1.31, 2.21],
      [1.19, 2.21]
    ]);
    s.holes.push(circlePath(L[0], L[1], 0.027));
    return s;
  };
  const pedestal = mesh(merge([boxGeo(1.05, 1.45, 1.55, 1.6, -0.05, 0.35), zExt(pedPlate(), 0, 0.04), zExt(pedPlate(), 0.26, 0.3)]), castIron());
  pedestal.name = 'pedestal';
  const leverPin = mesh(zRod(0.025, -0.01, 0.31, 0, 0, 24), steel());
  leverPin.name = 'leverPin';
  leverPin.position.set(L[0], L[1], 0);
  g.add(pedestal, leverPin);

  // ── 물 점 ──
  const dotGeo = new THREE.SphereGeometry(0.018, 10, 8);
  const dotMat = glow(0xd8f2ff, 0.6);
  const mkDot = (parent: THREE.Object3D): THREE.Mesh => {
    const m = mesh(dotGeo, dotMat);
    m.name = 'waterDots';
    m.castShadow = false;
    m.visible = false;
    parent.add(m);
    return m;
  };
  const spillDots: THREE.Mesh[] = [];
  for (let k = 0; k < 3; k++) for (let j = 0; j < 8; j++) spillDots.push(mkDot(g));
  const inDots: THREE.Mesh[] = [];
  for (let j = 0; j < 8; j++) inDots.push(mkDot(scoop));
  const runDots: THREE.Mesh[] = [];
  for (let j = 0; j < 6; j++) runDots.push(mkDot(scoop));

  // ── 흐름 화살표 둘 ──
  const flowIn = flowArrow460([v(0.55, 0.9, 0.58), v(0.35, 0.72, 0.58)], 0x2f7fd8);
  flowIn.name = 'flowIn';
  const flowOut = flowArrow460([v(-1.3, 1.1, 0.58), v(-1.75, 1.1, 0.58)], 0x2f7fd8);
  flowOut.name = 'flowOut';
  g.add(flowIn, flowOut);

  // ── 이름표 아홉(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('물푸개', v(-1.05, 2.4, 0.6)), 'scoopBack'),
    leaderTo(tag('돌쩌귀', v(-1.65, 1.95, 0.6)), 'hingePin'),
    leaderTo(tag('연결봉', v(-0.45, 1.95, 0.7)), 'pitman'),
    leaderTo(tag('지렛대', v(1.1, 2.95, 0.6)), 'lever'),
    leaderTo(tag('거는 홈', v(-0.45, 2.8, 0.6)), 'leverNotches'),
    leaderTo(tag('밸브', v(0.9, 0.55, 0.75)), 'valveFlap'),
    leaderTo(tag('낮은 물', v(-0.25, 0.35, 0.75)), 'pitWater'),
    leaderTo(tag('높은 물길', v(-1.55, 0.6, 0.75)), 'channelWater'),
    leaderTo(tag('받침대', v(1.62, 1.75, 0.6)), 'pedestal')
  );

  overWaterPart(valveGroup);
  for (const m of [...inDots, ...runDots]) overWater(m);

  // ── 자세: 시간 t 만의 결정적 함수 ──
  const apply = (): void => {
    const l = lam460(t);
    const q = qPos(l);
    const s = sPos(l);
    const b = Math.atan2(-(s[1] - O[1]), s[0] - O[0]);
    const phi = valve460(t, b);
    lamV = l;
    betaV = b;
    phiV = phi;

    leverGroup.rotation.z = Math.PI - l;
    scoop.rotation.z = -b;
    valveGroup.rotation.z = phi;
    pitman.position.set(s[0], s[1], 0);
    pitman.rotation.z = Math.atan2(q[1] - s[1], q[0] - s[0]);

    // 속 물: 세계 수평선 h 로 자른 다각형(로컬). 면 아래 판·바닥판에 0.001 묻히지 않게 안쪽을 0.001 줄여 그린다
    const h = level460(t, b);
    const wp = clipRect460(-0.269, 1.719, -0.279, -0.071, b, h);
    const old = scoopWater.geometry;
    if (wp.pts.length >= 3 && wp.area > 1e-6) {
      scoopWater.geometry = zExt(shapeFrom(wp.pts), -0.018, 0.318);
      scoopWater.visible = true;
    } else {
      scoopWater.geometry = new THREE.BufferGeometry();
      scoopWater.visible = false;
    }
    old.dispose();

    // 로컬 물 면 높이(x 에서). 없으면 null
    const cb = Math.cos(b);
    const sb = Math.sin(b);
    const surfY = (x: number): number | null => {
      const y = (h - O[1] + x * sb) / cb;
      return y > -0.28 ? Math.min(y, -0.07) : null;
    };

    flowIn.visible = phi > 5 * DEG;
    flowOut.visible = mod(t, T) >= SPILL0 && mod(t, T) < 3.3;

    // 쏟는 물 24
    spillDots.forEach((m, idx) => {
      const k = Math.floor(idx / 8);
      const j = idx % 8;
      const tau = 0.4 * frac(j / 8 + k / 24 + t / 0.4);
      const te = t - tau;
      const tm = mod(te, T);
      if (tm < SPILL0 || tm >= 3) {
        m.visible = false;
        return;
      }
      const be = beta460(te);
      const mouth = toWorld(-0.3, -0.22, be);
      const x = mouth[0] + 0.9 * tau * -Math.cos(be);
      const y = mouth[1] + 0.9 * tau * Math.sin(be) - 4.9 * tau * tau;
      m.position.set(x, y, 0.05 + 0.1 * k);
      m.visible = y > WC;
    });

    // 밸브로 들어오는 물 8(물푸개 로컬)
    inDots.forEach((m, j) => {
      if (phi <= 5 * DEG) {
        m.visible = false;
        return;
      }
      const x = 1.45 + 0.04 * (j % 4);
      const yt = surfY(x) ?? -0.28;
      m.position.set(x, -0.4 + (yt + 0.4) * frac(j / 8 + t / 0.5), j < 4 ? 0.08 : 0.22);
      m.visible = true;
    });

    // 물푸개 속에서 턱 쪽으로 흐르는 물 6
    const tc = mod(t, T);
    runDots.forEach((m, j) => {
      const x = 1.5 - 1.8 * frac(j / 6 + t / 1.2);
      const yt = surfY(x);
      const on = tc >= 1.6 && tc < 3 && yt !== null && yt > -0.25 && x > -0.27;
      m.visible = on;
      if (on) m.position.set(x, -0.25, 0.15);
    });
  };
  apply();

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0, 1.7, 6.4], target: [0, 1.35, 0.15] },
    notes: () => [
      { label: '지렛대 각', value: deg(lamV).toFixed(1) + '°' },
      { label: '물푸개 각', value: deg(betaV).toFixed(1) + '°' },
      { label: '밸브', value: phiV > 5 * DEG ? '열림(물이 들어옴)' : '닫힘' },
      { label: '퍼 올리는 높이', value: '0.33 미터(낮은 물 → 높은 물길)' },
      {
        label: '메모',
        value: '물푸개가 내려가 웅덩이에 잠기면 바닥 덮개가 물에 밀려 열리고 물이 들어온다. 올라가면 덮개가 닫히고, 왼쪽으로 기울면 물이 돌쩌귀 쪽 턱을 넘어 높은 물길로 쏟아진다'
      },
      { label: '홈 옮기기', value: '연결봉을 지렛대나 물푸개의 다른 홈에 걸면 흔드는 폭, 곧 퍼 올리는 높이가 달라진다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
