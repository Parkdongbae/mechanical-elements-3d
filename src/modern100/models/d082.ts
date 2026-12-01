// 082 열쇠와 핀 자물쇠 — 열쇠의 비탈이 길이가 다른 아래 핀을 밀어 올리고, 용수철이 위 핀을 눌러 내린다.
// 두 핀이 만나는 자리가 다섯 쌍 모두 속 통의 경계에 맞으면 속 통(과 걸림 팔)이 돈다. 설계표 docs/modern100-sheets/082.md · 식은 kit/k082.ts.
// 좌표(자물쇠 로컬): 축은 x, 속 통 중심 y 0, 위가 +y, 앞이 +z. 열쇠는 왼쪽에서 +x 로 들어간다. 시각만의 닫힌 식(T = 15 초).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { creased, lathe, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k082';
import { coilSpring } from '../kit/spring';
import { DEG, boxGeo, named } from '../kit/k001b';

const PI = Math.PI;
const BODY = 0x71889a;
const PLUG = 0x8fc7b8;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const CUT = 0xf2c79b;
const HAND = 0x7a4fd0;
const SPRING_FORCE = 0x187b4a;
const SHEAR = 0xd4308c;
const BLOCK = 0xe03a2e;
const RB = 0.506; // 몸통 구멍 반지름
const HOLE = 0.084; // 핀 구멍 반지름
const Y_BLK = Math.sqrt(0.64 - 0.09); // 몸통 윗덩이가 둥근 몸에서 나오는 높이 0.7416
const Y_EDGE = -0.2219; // 열쇠 홈 가장자리

/** 중심 (cx, cy), 반지름 r 의 호(라디안)를 n 칸으로 나눈 점(양 끝 포함) */
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): V2[] => {
  const p: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return p;
};

/** 2D 윤곽(구멍 포함)을 z0 ~ z1 로 압출 — 주름 법선 전 */
function prismZRaw(outline: V2[], holes: V2[][], z0: number, z1: number): THREE.BufferGeometry {
  const s = shapeFrom(outline);
  for (const h of holes) s.holes.push(pathFrom(h));
  const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, z0);
  return g;
}
const prismZ = (outline: V2[], holes: V2[][], z0: number, z1: number): THREE.BufferGeometry => creased(prismZRaw(outline, holes, z0, z1), 40);
/** yz 단면 (u = −z, y) 을 x0 ~ x1 로 압출 */
function prismX(outline: V2[], holes: V2[][], x0: number, x1: number): THREE.BufferGeometry {
  const g = prismZ(outline, holes, 0, x1 - x0);
  g.rotateY(PI / 2);
  g.translate(x0, 0, 0);
  return g;
}
/** 위에서 본 xz 모양 (x, v = −z) 을 y0 ~ y1 로 압출(lift 가 있으면 위쪽 꼭짓점을 옮긴 뒤 주름 법선) */
function prismY(outline: V2[], holes: V2[][], y0: number, y1: number, lift?: (z: number) => number): THREE.BufferGeometry {
  const g = prismZRaw(outline, holes, 0, y1 - y0);
  g.rotateX(-PI / 2);
  g.translate(0, y0, 0);
  if (lift) {
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > y1 - 1e-6) pos.setY(i, lift(pos.getZ(i)));
  }
  return creased(g, 40);
}

/** 몸통의 바깥 윤곽(반지름 0.80 의 둥근 몸 + 위의 네모 덩이), (u, y) */
const bodyOuter = (): V2[] => {
  const a68 = Math.atan2(Y_BLK, 0.3);
  return [[0.3, Y_BLK], [0.3, 1.6], [-0.3, 1.6], [-0.3, Y_BLK], ...arc(0, 0, 0.8, PI - a68, 2 * PI + a68, 96).slice(1, -1)];
};
const circleLoop = (r: number, n = 64): V2[] => arc(0, 0, r, 0, 2 * PI, n).slice(0, -1);
const rectLoop = (u0: number, u1: number, y0: number, y1: number): V2[] => [[u0, y0], [u1, y0], [u1, y1], [u0, y1]];

/** 아래 핀: 온 바퀴 회전체. 윗면은 속 통 축을 중심으로 한 반지름 0.50 의 구면 */
function lowerPinGeo(L: number): THREE.BufferGeometry {
  const p: V2[] = [[0, 0], [K.TIP_FLAT, 0], [K.PIN_R, (K.PIN_R - K.TIP_FLAT) * K.TB], [K.PIN_R, L - 0.0064]];
  for (let k = 1; k <= 6; k++) {
    const r = K.PIN_R * (1 - k / 6);
    p.push([r, L - 0.5 + Math.sqrt(0.25 - r * r)]);
  }
  return lathe(p, 28);
}

/** 보이지 않는 작은 삼각형(지시선 대상 점) */
const TIP_GEO = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
const TIP_MAT = new THREE.MeshBasicMaterial({ visible: false });
function tipAt(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(new THREE.Mesh(TIP_GEO, TIP_MAT), name);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** +x 방향 화살표(0 에서 len 까지). 막대 r 0.018 · 원뿔 r 0.05 길이 0.10, s 배 */
function makeArrow(len: number, color: number, name: string, s = 1): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const hl = 0.1 * s;
  const sl = Math.max(0.01, len - hl);
  const sg = new THREE.CylinderGeometry(0.018 * s, 0.018 * s, sl, 12);
  sg.rotateZ(-PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.05 * s, hl, 16);
  hg.rotateZ(-PI / 2);
  hg.translate(len - hl / 2, 0, 0);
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

/** 납작하게 굽은 화살표: 반지름 r, 각 a0 → a1(도, 수학 방향). 카메라(+z)에서 세모로 보인다 */
function curvedArrow(r: number, a0: number, a1: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sg = Math.sign(a1 - a0);
  const w = 0.011;
  const hw = 0.035;
  const hl = 5;
  const ae = a1 - sg * hl;
  const P = (rr: number, a: number): V2 => [rr * Math.cos(a * DEG), rr * Math.sin(a * DEG)];
  const pts: V2[] = [];
  const nn = 24;
  for (let i = 0; i <= nn; i++) pts.push(P(r + w, a0 + ((ae - a0) * i) / nn));
  pts.push(P(r + hw, ae), P(r, a1), P(r - hw, ae));
  for (let i = nn; i >= 0; i--) pts.push(P(r - w, a0 + ((ae - a0) * i) / nn));
  const m = mesh(prismZRaw(pts, [], -0.006, 0.006), mat);
  m.castShadow = false;
  m.receiveShadow = false;
  m.renderOrder = 8;
  grp.add(m);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

export default function buildD082(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 2.6));

  // ───────────── 재질 ─────────────
  const matBody = plastic(BODY, { grain: false, roughness: 0.45 });
  const matPlug = plastic(PLUG, { grain: false, roughness: 0.4 });
  const matPin = paint(BLUE, { roughness: 0.35, metalness: 0.2 });
  const matDriver = paint(ORANGE, { roughness: 0.35, metalness: 0.2 });
  const matGood = paint(0xe2b33f, { roughness: 0.3, metalness: 0.4 });
  const matBad = paint(0xb9a5d6, { roughness: 0.3, metalness: 0.4 });
  const matArm = plastic(0xd85a4d, { grain: false, roughness: 0.45 });
  const matDoor = plastic(0xa9b7c1, { grain: false, roughness: 0.5 });
  const matFrame = plastic(0x6f8290, { grain: false, roughness: 0.5 });
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matBack = plastic(0x45545f, { grain: false, roughness: 0.6 });
  const matStand = plastic(0x566b79, { grain: false, roughness: 0.6 });
  const shade = (m: THREE.Mesh): THREE.Mesh => {
    m.castShadow = false;
    return m;
  };

  // ───────────── 자물쇠(0·1 단계) ─────────────
  const lock = named(new THREE.Group(), 'lock');
  lock.position.set(1.06, 1.38, 0);
  lock.scale.setScalar(0.8);
  g.add(lock);
  const turn = named(new THREE.Group(), 'turn'); // rotation.x = +φ
  lock.add(turn);

  // 0 단계에서만 / 1 단계에서만 보이는 것
  const only0 = named(new THREE.Group(), 'only0');
  const only1 = named(new THREE.Group(), 'only1');
  const turn0 = named(new THREE.Group(), 'turn0');
  const turn1 = named(new THREE.Group(), 'turn1');
  lock.add(only0, only1);
  turn.add(turn0, turn1);

  // 바깥 몸통
  {
    // 0 단계: 온전한 몸통(r 0.506 의 구멍을 뚫음)
    only0.add(named(mesh(prismX(bodyOuter(), [circleLoop(RB, 96)], -1, 1.2), matBody), 'lockBodyFull'));

    // 1 단계: 앞쪽 절반(z ≤ 0). 위에서 본 모양에 반원 홈 다섯, 뚜껑, yz 다각형
    const top: V2[] = [[-1, 0]];
    for (const xi of K.XI) {
      top.push([xi - HOLE, 0]);
      top.push(...arc(xi, 0, HOLE, PI, 0, 20).slice(1, -1));
      top.push([xi + HOLE, 0]);
    }
    top.push([1.2, 0], [1.2, 0.3], [-1, 0.3]);
    const aBore = Math.atan2(Math.sqrt(RB * RB - HOLE * HOLE), HOLE);
    const a68 = Math.atan2(Y_BLK, 0.3);
    const yz: V2[] = [[0, -0.8], ...arc(0, 0, 0.8, -PI / 2, a68, 48).slice(1), [0.3, 0.506], [HOLE, 0.506], [HOLE, Math.sqrt(RB * RB - HOLE * HOLE)], ...arc(0, 0, RB, aBore, -PI / 2, 48).slice(1)];
    only1.add(
      named(
        mesh(merge([prismY(top, [], 0.506, 1.5), boxGeo(-1, 1.2, 1.5, 1.6, -0.3, 0), prismX(yz, [], -1, 1.2)]), matBody),
        'lockBody'
      )
    );
    // 잘린 면(살구색): 구멍 사이의 네모 여섯, 뚜껑, 아래쪽. 구멍은 덮지 않는다
    const cuts: THREE.BufferGeometry[] = [];
    const xs: number[] = [-1];
    for (const xi of K.XI) xs.push(xi - HOLE, xi + HOLE);
    xs.push(1.2);
    for (let k = 0; k < xs.length; k += 2) cuts.push(boxGeo(xs[k]!, xs[k + 1]!, 0.506, 1.5, 0, 0.003));
    cuts.push(boxGeo(-1, 1.2, 1.5, 1.6, 0, 0.003), boxGeo(-1, 1.2, -0.8, -0.506, 0, 0.003));
    only1.add(shade(named(mesh(merge(cuts), matCut), 'lockCut')));
  }

  // 속 통
  {
    // 0 단계: 온전한 속 통(r 0.50)과 테(r 0.60). 열쇠 홈은 x 전체로 뚫린 네모 구멍
    const slot = rectLoop(-0.05, 0.05, -0.4, 0.13);
    turn0.add(named(mesh(merge([prismX(circleLoop(0.5, 96), [slot], -1, 1.2), prismX(circleLoop(0.6, 96), [slot], -1.06, -1)]), matPlug), 'plugFull'));

    // 1 단계: 뒤쪽 절반(z ≤ 0). ① 둥근 조각 ② 홈 아래 ③ 홈 벽 ④ 핀 구멍의 가장자리 ⑤ 위쪽(윗면은 둥글게)
    const th0 = Math.acos(0.12 / 0.5);
    const p1: V2[] = arc(0, 0, 0.5, -th0, th0, 48);
    const p2: V2[] = [...arc(0, 0, 0.5, -PI / 2, -th0, 8), [0.12, -0.4], [0, -0.4]];
    const grooveEdge: V2[] = [[-1, 0.05]];
    const aA = Math.atan2(0.05, -Math.sqrt(HOLE * HOLE - 0.0025));
    const aB = Math.atan2(0.05, Math.sqrt(HOLE * HOLE - 0.0025));
    for (const xi of K.XI) {
      const w = Math.sqrt(HOLE * HOLE - 0.0025);
      grooveEdge.push([xi - w, 0.05], ...arc(xi, 0, HOLE, aA, aB, 20).slice(1, -1), [xi + w, 0.05]);
    }
    grooveEdge.push([1.2, 0.05], [1.2, 0.12], [-1, 0.12]);
    const upper: V2[] = [[-1, 0]];
    for (const xi of K.XI) upper.push([xi - HOLE, 0], ...arc(xi, 0, HOLE, PI, 0, 20).slice(1, -1), [xi + HOLE, 0]);
    upper.push([1.2, 0], [1.2, 0.12], [-1, 0.12]);
    const rim: V2[] = [...arc(0, 0, 0.6, -PI / 2, PI / 2, 48), [0, 0.13], [0.05, 0.13], [0.05, -0.4], [0, -0.4]];
    turn1.add(
      named(
        mesh(
          merge([
            prismX(p1, [], -1, 1.2),
            prismX(p2, [], -1, 1.2),
            prismX(rectLoop(0.05, 0.12, -0.4, Y_EDGE), [], -1, 1.2),
            prismY(grooveEdge, [], Y_EDGE, 0.13),
            prismY(upper, [], 0.13, 0.5, (z) => Math.sqrt(0.25 - z * z)),
            prismX(rim, [], -1.06, -1)
          ]),
          matPlug
        ),
        'plugHalf'
      )
    );
  }

  // 열쇠(turn 의 자식, x = −off). 손잡이 위 가장자리에 보이지 않는 점
  const keyHolder = named(new THREE.Group(), 'keyHolder');
  turn.add(keyHolder);
  const keyGeo = (key: K.KeyId): THREE.BufferGeometry => {
    const v = K.keyVertices(key);
    const outline: V2[] = [...v, [1.079, -0.4], [-1.06, -0.4]];
    return merge([
      prismZ(outline, [], -0.045, 0.045),
      prismZ(arc(-1.34, -0.1, 0.28, 0, 2 * PI, 48).slice(0, -1), [circleLoop(0.08, 24).map(([x, y]): V2 => [x - 1.34, y - 0.1])], -0.055, 0.055),
      boxGeo(-1.16, -1.06, -0.45, 0.25, -0.055, 0.055)
    ]);
  };
  const goodKey = named(mesh(keyGeo(1), matGood), 'goodKey');
  const badKey = named(mesh(keyGeo(2), matBad), 'badKey');
  keyHolder.add(goodKey, badKey);
  tipAt('keyTip', keyHolder, -1.34, 0.179, 0);

  // 걸림 팔(turn 의 자식): r 0.56 의 원판과 아래로 가는 팔을 한 윤곽으로
  {
    const yc = Math.sqrt(0.56 * 0.56 - 0.14 * 0.14);
    // (−0.14, −yc) 에서 시계 방향으로 돌아 (0.14, −yc) 까지 — 팔 쪽이 아닌 긴 호
    const aS = Math.atan2(-yc, -0.14) + 2 * PI;
    const aE = Math.atan2(-yc, 0.14);
    const outline: V2[] = [[0.14, -yc], [0.14, -1.25], [-0.14, -1.25], [-0.14, -yc], ...arc(0, 0, 0.56, aS, aE, 96).slice(1, -1)];
    turn.add(named(mesh(prismX(outline, [], 1.2, 1.26), matArm), 'camArm'));
    tipAt('camTip', turn, 1.23, -0.86, 0.141);
  }

  // 문과 문틀(0 단계는 온전한 것, 1 단계는 z ≤ 0 쪽 절반과 잘린 면)
  {
    const doorFull = prismX(rectLoop(-1.3, 1.3, -1.5, 1.8), [bodyOuter()], -0.94, -0.8);
    only0.add(named(mesh(doorFull, matDoor), 'doorFull'));
    const a68 = Math.atan2(Y_BLK, 0.3);
    const half: V2[] = [[0, -1.5], [1.3, -1.5], [1.3, 1.8], [0, 1.8], [0, 1.6], [0.3, 1.6], [0.3, Y_BLK], ...arc(0, 0, 0.8, a68, -PI / 2, 48).slice(1, -1), [0, -0.8]];
    only1.add(named(mesh(prismX(half, [], -0.94, -0.8), matDoor), 'doorHalf'));
    only1.add(shade(named(mesh(merge([boxGeo(-0.94, -0.8, -1.5, -0.8, 0, 0.003), boxGeo(-0.94, -0.8, 1.6, 1.8, 0, 0.003)]), matCut), 'doorCut')));
    only0.add(named(mesh(boxGeo(1.02, 1.18, -1.5, -0.9, -0.5, 0.5), matFrame), 'frameFull'));
    only1.add(named(mesh(boxGeo(1.02, 1.18, -1.5, -0.9, -0.5, 0), matFrame), 'frameHalf'));
    only1.add(shade(named(mesh(boxGeo(1.02, 1.18, -1.5, -0.9, 0, 0.004), matCut), 'frameCut')));
  }

  // 아래 핀·위 핀·용수철(1 단계)
  const lowPins: THREE.Mesh[] = [];
  const drivers: THREE.Mesh[] = [];
  const springs: { group: THREE.Group; set: (len: number) => void }[] = [];
  const driverGeo = new THREE.CylinderGeometry(K.PIN_R, K.PIN_R, K.DRIVER, 28);
  driverGeo.translate(0, K.DRIVER / 2, 0);
  const lowGeos = K.LI.map((L) => lowerPinGeo(L));
  K.XI.forEach((xi, i) => {
    const lp = named(mesh(lowGeos[i]!, matPin), `keyPin${i}`);
    turn1.add(lp);
    lowPins.push(lp);
    const dp = named(mesh(driverGeo, matDriver), `driverPin${i}`);
    only1.add(dp);
    drivers.push(dp);
    const sp = coilSpring(`pinSpring${i}`, 6, 0.055, 0.01, GREEN);
    sp.group.rotation.z = PI / 2;
    only1.add(sp.group);
    springs.push(sp);
    void xi;
  });
  tipAt('driverPin0Tip', drivers[0]!, 0, 0.23, 0.081);
  tipAt('keyPin4Tip', lowPins[4]!, 0, K.LI[4]! - 0.0064, 0.08);
  tipAt('plugCutTip', turn1, 1.05, 0.499, 0.001);

  // 고정된 지시선 점
  tipAt('lockBodyTip', only0, 0.2, 1.601, 0.1);
  tipAt('plugRimTip', only0, -1.061, 0.2, 0.5);
  tipAt('doorTip', only0, -0.941, -0.9, 1.0);
  tipAt('frameTip', only0, 1.1, -1.2, 0.501);
  tipAt('bodyCutTip', only1, 1.05, 1.2, 0.005);
  tipAt('shearTip', only1, 1.15, 0.503, 0.005);
  tipAt('camDiscTip', only1, 1.23, -0.1, 0.551);
  tipAt('frameCutTip', only1, 1.1, -1.2, 0.004);

  // 경계선과 걸린 곳의 고리(깊이 검사를 끈다)
  const flowMat = (c: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, toneMapped: false, depthTest: false, depthWrite: false });
  const flowMesh = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 6;
    m.userData.noAO = true;
    setMM(m, { kind: 'flow' });
    return m;
  };
  const matShear = flowMat(SHEAR);
  const matBlock = flowMat(BLOCK);
  const ringGeo = (r: number, w: number): THREE.BufferGeometry => new THREE.RingGeometry(r - w / 2, r + w / 2, 64);
  const shearLine = flowMesh(named(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.012), matShear), 'shearLine'));
  shearLine.position.set(0.1, 0.503, 0.004);
  only1.add(shearLine);
  const blockRings1: THREE.Mesh[] = [];
  for (const [k, xi] of [[3, 0], [4, 0.36]] as const) {
    const rg = flowMesh(named(new THREE.Mesh(ringGeo(0.15, 0.01), matBlock), `blockRing1_${k}`));
    rg.position.set(xi, 0.5, 0.1);
    only1.add(rg);
    blockRings1.push(rg);
    tipAt(`ringTip${k}`, only1, xi, 0.65, 0.1);
  }

  // ───────────── 두 핀 자리의 단면(2 단계) ─────────────
  const sections = named(new THREE.Group(), 'sections');
  g.add(sections);
  interface Slice {
    root: THREE.Group;
    plug: THREE.Group;
    keySlice: THREE.Mesh;
    low: THREE.Mesh;
    driver: THREE.Mesh;
    spring: { group: THREE.Group; set: (len: number) => void };
    shear: THREE.Mesh;
    block: THREE.Mesh;
    pin: number;
    arrow: THREE.Group;
  }
  const slices: Slice[] = [];
  {
    const aN = Math.atan2(Math.sqrt(0.25 - HOLE * HOLE), HOLE);
    const aBore = Math.atan2(Math.sqrt(RB * RB - HOLE * HOLE), HOLE);
    const yN = Math.sqrt(0.25 - HOLE * HOLE);
    const bodyHole: V2[] = [[HOLE, 1.5], [-HOLE, 1.5], ...arc(0, 0, RB, PI - aBore, 2 * PI + aBore, 96)];
    const plugOutline: V2[] = [
      [HOLE, yN], [HOLE, Y_EDGE], [0.05, Y_EDGE], [0.05, -0.4], [-0.05, -0.4], [-0.05, Y_EDGE], [-HOLE, Y_EDGE], [-HOLE, yN],
      ...arc(0, 0, 0.5, PI - aN, 2 * PI + aN, 96).slice(1, -1)
    ];
    const stand: V2[] = [[-0.3, -1.02], [0.3, -1.02], [0.3, -Y_BLK], ...arc(0, 0, 0.8, -PI / 2 + Math.atan2(0.3, Y_BLK), -PI / 2 - Math.atan2(0.3, Y_BLK), 24).slice(1, -1), [-0.3, -Y_BLK]];
    const bodyGeo = prismZ(bodyOuter(), [bodyHole], -0.3, 0);
    const backGeo = prismZ(bodyOuter(), [], -0.34, -0.3);
    const standGeo = prismZ(stand, [], -0.34, 0);
    const plugGeo = prismZ(plugOutline, [], -0.26, 0);
    const unitKey = new THREE.BoxGeometry(0.09, 1, 0.259);
    unitKey.translate(0, 0.5, -0.1295);
    const ringShear = ringGeo(0.503, 0.012);
    const ringBlock = ringGeo(0.17, 0.01);
    ([[2, -0.95], [3, 0.95]] as const).forEach(([pin, cx], si) => {
      const root = named(new THREE.Group(), `slice${si}`);
      root.position.set(cx, 1.2, 0);
      sections.add(root);
      root.add(named(mesh(bodyGeo, matCut), `bodySlice${si}`));
      root.add(named(mesh(backGeo, matBack), `sliceBack${si}`));
      root.add(named(mesh(standGeo, matStand), `sliceStand${si}`));
      const plug = named(new THREE.Group(), `plugSliceG${si}`); // rotation.z = −φ
      root.add(plug);
      plug.add(named(mesh(plugGeo, matPlug), `plugSlice${si}`));
      const keySlice = named(new THREE.Mesh(unitKey, matGood), `keySlice${si}`);
      keySlice.castShadow = false;
      plug.add(keySlice);
      const low = named(mesh(lowGeos[pin]!, matPin), `secKeyPin${si}`);
      plug.add(low);
      const driver = named(mesh(driverGeo, matDriver), `secDriverPin${si}`);
      root.add(driver);
      const spring = coilSpring(`secSpring${si}`, 6, 0.055, 0.01, GREEN);
      spring.group.rotation.z = PI / 2;
      root.add(spring.group);
      const shear = flowMesh(named(new THREE.Mesh(ringShear, matShear), `shearRing${si}`));
      shear.position.z = 0.004;
      root.add(shear);
      const block = flowMesh(named(new THREE.Mesh(ringBlock, matBlock), `blockRing2_${si}`));
      block.position.set(0, 0.5, 0.1);
      root.add(block);
      // 지시선 점
      tipAt(`secDriverTip${si}`, driver, 0.056, 0.23, 0.057);
      tipAt(`secLowTip${si}`, low, 0.056, K.LI[pin]! - 0.12, 0.057);
      tipAt(`secKeyTip${si}`, plug, 0.02, -0.32, 0);
      tipAt(`secBodyTip${si}`, root, -0.25, 1.0, 0.001);
      tipAt(`secPlugTip${si}`, root, 0.35 * Math.cos(-PI / 4), 0.35 * Math.sin(-PI / 4), 0.001);
      tipAt(`secShearTip${si}`, root, 0.503 * Math.cos(-10 * DEG), 0.503 * Math.sin(-10 * DEG), 0.004);
      tipAt(`secRingTip${si}`, root, si === 0 ? -0.17 : 0.17, 0.5, 0.1);
      // 용수철이 핀을 누르는 힘(초록, 아래로). 0.6 배
      const arrow = makeArrow(0.2, SPRING_FORCE, `springPush${si}`, 0.6);
      arrow.rotation.z = -PI / 2;
      const holder = new THREE.Group();
      holder.name = `springPushH${si}`;
      holder.add(arrow);
      root.add(holder);
      slices.push({ root, plug, keySlice, low, driver, spring, shear, block, pin, arrow: holder });
    });
  }
  // 도는 쪽을 보이는 굽은 화살표(왼쪽 조각)
  const secTurnFwd = curvedArrow(0.9, 205, 165, HAND, 'sectionTurn');
  const secTurnRev = curvedArrow(0.9, 165, 205, HAND, 'sectionTurnBack');
  slices[0]!.root.add(secTurnFwd, secTurnRev);

  // ───────────── 손의 화살표(0·1 단계) ─────────────
  const keyPushIn = makeArrow(0.45, HAND, 'keyPush');
  const keyPushOut = makeArrow(0.45, HAND, 'keyPullOut');
  const keyTurnDown = makeArrow(0.5, HAND, 'keyTurn');
  const keyTurnUp = makeArrow(0.5, HAND, 'keyTurnBack');
  const holderOf = (a: THREE.Group, rz: number): THREE.Group => {
    const h = new THREE.Group();
    h.name = a.name + 'H';
    h.rotation.z = rz;
    h.add(a);
    lock.add(h);
    return h;
  };
  const hPushIn = holderOf(keyPushIn, 0);
  const hPushOut = holderOf(keyPushOut, PI);
  const hTurnDown = holderOf(keyTurnDown, -PI / 2);
  const hTurnUp = holderOf(keyTurnUp, PI / 2);
  hTurnDown.position.set(-1.34, 0.25, 0.42);
  hTurnUp.position.set(-1.34, -0.25, 0.42);

  // ───────────── 이름표 ─────────────
  const L = (x: number, y: number, z: number): [number, number, number] => [1.06 + 0.8 * x, 1.38 + 0.8 * y, 0.8 * z];
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    scale: number;
    target: string | null;
    /** 열쇠가 덜 들어간 만큼(×배) 따라간다 */
    follow?: number;
    cond?: 'noTurn' | 'turning' | 'block' | 'hand' | 'keyShown';
  }
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const TAGS: TagDef[] = [
    // 0 단계 7
    { stage: 0, text: '바깥 몸통', pos: L(0.2, 2.15, 0), scale: 0.8, target: 'lockBodyTip' },
    { stage: 0, text: '속 통 앞면', pos: L(-1.35, 1.1, 0.6), scale: 0.8, target: 'plugRimTip' },
    { stage: 0, text: '열쇠', pos: L(-1.5, -0.85, 0), scale: 0.8, target: 'keyTip', follow: 1 },
    { stage: 0, text: '문(일부)', pos: L(-1.0, -1.35, 1.6), scale: 0.8, target: 'doorTip' },
    { stage: 0, text: '문틀(일부)', pos: L(1.45, -1.75, 0.6), scale: 0.8, target: 'frameTip' },
    { stage: 0, text: '걸림 팔', pos: L(1.75, -0.25, 0), scale: 0.8, target: 'camTip', cond: 'noTurn' },
    { stage: 0, text: '손의 힘', pos: L(-1.9, 0.62, 0), scale: 0.6, target: null, follow: 0.95, cond: 'hand' },
    // 1 단계 12
    { stage: 1, text: '열쇠', pos: L(-1.36, -0.75, 0), scale: 0.62, target: 'keyTip', follow: 1 },
    { stage: 1, text: '손의 힘', pos: L(-2.0, 0.45, 0), scale: 0.5, target: null, follow: 0.97, cond: 'hand' },
    { stage: 1, text: '용수철', pos: L(-1.35, 1.4, 0), scale: 0.62, target: 'pinSpring0End' },
    { stage: 1, text: '위 핀', pos: L(-1.42, 0.98, 0), scale: 0.62, target: 'driverPin0Tip' },
    { stage: 1, text: '아래 핀', pos: L(1.62, 0.36, 0.2), scale: 0.62, target: 'keyPin4Tip' },
    { stage: 1, text: '속 통', pos: L(1.62, -0.1, 0), scale: 0.62, target: 'plugCutTip' },
    { stage: 1, text: '바깥 몸통', pos: L(1.52, 1.4, 0), scale: 0.62, target: 'bodyCutTip' },
    { stage: 1, text: '속 통의 경계', pos: L(1.5, 0.84, 0.1), scale: 0.5, target: 'shearTip' },
    { stage: 1, text: '걸림 팔', pos: L(1.62, -0.72, 0), scale: 0.62, target: 'camDiscTip' },
    { stage: 1, text: '문틀(일부)', pos: L(0.5, -1.35, 0), scale: 0.62, target: 'frameCutTip' },
    { stage: 1, text: '너무 낮음', pos: L(-0.3, 1.82, 0.1), scale: 0.55, target: 'ringTip3', cond: 'block' },
    { stage: 1, text: '너무 높음', pos: L(0.7, 1.82, 0.1), scale: 0.55, target: 'ringTip4', cond: 'block' },
    // 2 단계 12
    { stage: 2, text: '3번째 핀 자리', pos: [-0.95, 2.99, 0], scale: 0.55, target: null },
    { stage: 2, text: '4번째 핀 자리', pos: [0.95, 2.99, 0], scale: 0.55, target: null },
    { stage: 2, text: '용수철', pos: [0, 2.6, 0], scale: 0.5, target: 'secSpring0End' },
    { stage: 2, text: '위 핀', pos: [0, 2.12, 0], scale: 0.5, target: 'secDriverTip0' },
    { stage: 2, text: '아래 핀', pos: [0, 1.62, 0], scale: 0.5, target: 'secLowTip0' },
    { stage: 2, text: '열쇠', pos: [0, 0.86, 0], scale: 0.5, target: 'secKeyTip0', cond: 'keyShown' },
    { stage: 2, text: '바깥 몸통', pos: [-1.72, 2.2, 0], scale: 0.5, target: 'secBodyTip0' },
    { stage: 2, text: '속 통', pos: [1.8, 1.78, 0], scale: 0.5, target: 'secPlugTip1' },
    { stage: 2, text: '속 통의 경계', pos: [0, 1.33, 0.1], scale: 0.42, target: 'secShearTip0' },
    { stage: 2, text: '함께 도는 쪽', pos: [-1.75, 1.68, 0.1], scale: 0.42, target: null, cond: 'turning' },
    { stage: 2, text: '너무 낮음', pos: [-1.65, 1.92, 0.1], scale: 0.46, target: 'secRingTip0', cond: 'block' },
    { stage: 2, text: '너무 높음', pos: [1.65, 1.98, 0.1], scale: 0.46, target: 'secRingTip1', cond: 'block' }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const tagWraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = named(new THREE.Group(), `tagWrap_${d.stage}_${d.text}`);
    w.add(leaderTo(tag(d.text, new THREE.Vector3(0, 0, 0)), d.target === null ? noLeader : d.target));
    w.position.set(...d.pos);
    w.scale.set(d.scale, d.scale, 1);
    tagRoot.add(w);
    tagWraps.push(w);
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const ctl = { key: 1 as K.KeyId };
  const P = K.pose(0, 1);

  const setStageVis = (): void => {
    lock.visible = stage < 2;
    sections.visible = stage === 2;
    only0.visible = stage === 0;
    only1.visible = stage === 1;
    turn0.visible = stage === 0;
    turn1.visible = stage === 1;
    for (let i = 0; i < TAGS.length; i++) tagWraps[i]!.visible = TAGS[i]!.stage === stage;
  };

  const apply = (): void => {
    const c = K.mod(tm, K.T);
    const h = K.mod(c, 7.5);
    const key: K.KeyId = manual ? ctl.key : c < 7.5 ? 1 : 2;
    K.pose(h, key, P);
    const off = P.off;
    const phi = P.phi;
    const blockOn = key === 2 && off < 1e-6;
    goodKey.visible = key === 1;
    badKey.visible = key === 2;

    if (stage < 2) {
      keyHolder.position.x = -off;
      turn.rotation.x = phi * DEG;
      if (stage === 1) {
        for (let i = 0; i < 5; i++) {
          const y = P.y[i]!;
          const xi = K.XI[i]!;
          lowPins[i]!.position.set(xi, y, 0);
          drivers[i]!.position.set(xi, y + K.LI[i]!, 0);
          springs[i]!.group.position.set(xi, y + K.LI[i]! + K.DRIVER, 0);
          springs[i]!.set(P.spring[i]!);
        }
        for (const rg of blockRings1) rg.visible = blockOn;
      }
    } else {
      for (const s of slices) {
        const y = P.y[s.pin]!;
        s.plug.rotation.z = -phi * DEG;
        s.low.position.set(0, y, 0);
        s.driver.position.set(0, y + K.LI[s.pin]!, 0);
        s.spring.group.position.set(0, y + K.LI[s.pin]! + K.DRIVER, 0);
        s.spring.set(P.spring[s.pin]!);
        const kt = K.K(K.XI[s.pin]! + off, key);
        s.keySlice.visible = kt > -0.395;
        s.keySlice.scale.y = Math.max(0.001, kt + 0.4);
        s.keySlice.position.y = -0.4;
        s.keySlice.material = key === 1 ? matGood : matBad;
        s.block.visible = blockOn;
        // 위 핀 윗면에서 시작해 아래로(스프링 위에 그리면 같은 초록이라 보이지 않아 핀 위에 그린다)
        s.arrow.position.set(0, y + K.LI[s.pin]! + K.DRIVER, 0.12);
      }
      const turnFwd = key === 1 && h > 3.2 && h < 4.0;
      const turnBack = key === 1 && h > 4.6 && h < 5.4;
      secTurnFwd.visible = turnFwd;
      secTurnRev.visible = turnBack;
    }

    // 손의 화살표(0·1 단계)
    const pushIn = h > 0.3 && h < 2.9;
    const pushOut = h > 5.5 && h < 7.3;
    const turnDown = key === 1 && h > 3.2 && h < 4.0;
    const turnUp = key === 1 && h > 4.6 && h < 5.4;
    hPushIn.visible = stage < 2 && pushIn;
    hPushOut.visible = stage < 2 && pushOut;
    hTurnDown.visible = stage < 2 && turnDown;
    hTurnUp.visible = stage < 2 && turnUp;
    hPushIn.position.set(-1.75 - off, 0.3, 0.1);
    hPushOut.position.set(-1.3 - off, 0.3, 0.1);
    const handOn = pushIn || pushOut || turnDown || turnUp;

    // 이름표
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      const w = tagWraps[i]!;
      if (d.follow !== undefined) w.position.x = d.pos[0] - 0.8 * d.follow * off;
      if (d.stage !== stage) continue;
      let vis = true;
      if (d.cond === 'noTurn') vis = phi < 0.5;
      else if (d.cond === 'turning') vis = phi > 0.5;
      else if (d.cond === 'block') vis = blockOn;
      else if (d.cond === 'hand') vis = handOn;
      else if (d.cond === 'keyShown') vis = slices[0]!.keySlice.visible;
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    setStageVis();
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const good = P.key === 1;
    out.push({ label: '열쇠', value: good ? '맞는 열쇠' : '틀린 열쇠' });
    const inPlace = P.off < 1e-6;
    out.push({
      label: '속 통',
      value: P.phi > 89.9 ? '90° 돌아감' : P.phi > 0.1 ? '도는 중' : inPlace && good ? '돌 수 있음' : inPlace ? '두 핀에 걸려 돌지 않음' : '핀에 걸려 있음'
    });
    if (stage === 0) {
      out.push({ label: '걸림 팔', value: P.phi < 0.1 ? '문틀 뒤에 걸림' : P.phi > 89.9 ? '문틀에서 벗어남' : '움직이는 중' });
    } else {
      // 움직이는 중에 잠깐 맞아도 센다
      if (stage === 1) out.push({ label: '경계에 맞은 핀', value: `${K.matchCount(P)}/5쌍` });
      else {
        for (const [pin, nm] of [[2, '3번째 핀이 만나는 자리'], [3, '4번째 핀이 만나는 자리']] as const) {
          const s = K.matchState(P.meet[pin]!);
          out.push({ label: nm, value: s === 0 ? '경계와 맞음' : s < 0 ? '경계보다 낮음' : '경계보다 높음' });
        }
      }
    }
    const principle = [
      '맞는 열쇠는 속 통을 돌릴 수 있게 하고, 속 통은 뒤쪽의 걸림 팔을 돌려요. 걸림 팔이 문틀에서 벗어나면 잠금이 풀려요.',
      '열쇠의 비탈은 핀을 밀어 올리고, 용수철은 핀을 눌러 내려요. 아래 핀의 길이가 서로 달라서, 그 길이에 맞는 열쇠만 다섯 자리를 한 줄로 맞춰요.',
      '너무 낮으면 주황 위 핀이 속 통으로 들어가요. 너무 높으면 파란 아래 핀이 몸통으로 들어가요. 한 핀이라도 걸치면 돌 수 없어요. 모두 맞으면 아래 핀은 함께 돌고, 위 핀은 속 통의 둥근 겉면에 얹혀 몸통에 남아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '핀과 열쇠의 높낮이를 크게 그리고 느리게 보였어요. 실제 자물쇠는 핀의 수와 모양, 돌리는 쪽과 빗장의 모양이 제품마다 달라요.' });
    out.push({ label: '메모', value: '틀린 열쇠는 걸린 자리를 보여 줄 뿐, 억지로 돌리지 않아요. 열쇠가 바뀔 때 바꿔 드는 손은 생략했어요.' });
    const stageMemo = [
      '문과 문틀은 일부만 그렸어요. 문을 여는 장면은 뺐어요.',
      '앞쪽 절반을 잘랐어요. 속 통이 돌면 남아 있던 뒤쪽 절반이 위로 와요. 실제 속 통은 둥글게 이어져 있어요.',
      '핀이 있는 자리에서 자른 두 조각을 나란히 놓았어요. 초록 화살표는 용수철이 핀을 누르는 힘이에요. 실제로는 앞뒤로 이어진 한 자물쇠예요.'
    ];
    out.push({ label: '메모', value: stageMemo[stage]! });
    return out;
  };

  const views = [
    { pos: [-2.2, 2.6, 5.1] as [number, number, number], target: [-0.1, 1.36, 0] as [number, number, number] },
    { pos: [-0.1, 2.0, 5.55] as [number, number, number], target: [0, 1.4, 0] as [number, number, number] },
    { pos: [0, 1.75, 4.55] as [number, number, number], target: [0, 1.6, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '맞는 열쇠를 돌리면 걸림 팔도 함께 돌아요. 문틀 뒤에서 벗어나는 것을 보세요.', view: views[0]! },
      { id: 'pins', label: '핀의 높이', hint: '열쇠가 들어갈 때 핀들이 오르내려요. 파란 핀과 주황 핀이 만나는 자리를 분홍 선과 비교해 보세요.', view: views[1]! },
      { id: 'section', label: '두 핀 비교', hint: '맞는 열쇠면 파란 핀만 속 통과 함께 돌아요. 틀린 열쇠면 왼쪽은 낮고 오른쪽은 높아서 경계에 걸쳐요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'key', label: '열쇠 고르기(1 = 맞는 열쇠, 2 = 틀린 열쇠)', min: 1, max: 2, step: 1, value: 1 }],
    presets: [
      { label: '맞는 열쇠', values: { key: 1 } },
      { label: '틀린 열쇠', values: { key: 2 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'key') return;
      manual = true;
      ctl.key = v >= 1.5 ? 2 : 1;
      apply();
    },
    resetControls(): void {
      manual = false;
      ctl.key = 1;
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
