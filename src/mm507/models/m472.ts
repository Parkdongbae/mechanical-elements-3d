// 472 그림쇼 압축공기 해머 — 구동축 하나가 왼쪽 공기 펌프(크랭크)와 오른쪽 미끄럼 밸브(마찰 바퀴 → 눕힌 원판 → 연결 막대)를 함께 움직인다.
// 펌프가 틀 속 탱크에 공기를 눌러 담고, 밸브가 눌린 공기를 피스톤 아래·위로 번갈아 보내 해머가 오르내린다.
// θ(t)=120°·t 하나만 시간표, 나머지는 t 의 닫힌 식 + 해머 주기 해 표(키트 k472). 설계표 docs/mm507-sheets/472.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { setMM } from '../kit/mm';
import { K472, NDOT472, PATH472, POLY472, pathAt472, pathLen472, state472 } from '../kit/k472';
import { circlePath, extrude, lathe, mesh, pathFrom, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, castIron, copper, darkSteel, ghost, glass, glow, paint, rubber, steel } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const clamp = (a: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, a));

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
/** 모양(x, y)을 z0~z1 로 압출 */
function zExt(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
/** 모양(세계 z, y)을 x0~x1 로 압출 */
function xExt(shape: THREE.Shape, x0: number, x1: number): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}
/** 모양(세계 x, z)을 y0~y1 로 눕혀 압출 */
function yExt(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
function rectShape(a0: number, b0: number, a1: number, b1: number): THREE.Shape {
  return shapeFrom([
    [a0, b0],
    [a1, b0],
    [a1, b1],
    [a0, b1]
  ]);
}
function cylX(r: number, x0: number, x1: number, cy = 0, cz = 0, seg = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, seg);
  g.rotateZ(-Math.PI / 2);
  g.translate((x0 + x1) / 2, cy, cz);
  return g;
}
function cylY(r: number, y0: number, y1: number, cx = 0, cz = 0, seg = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, seg);
  g.translate(cx, (y0 + y1) / 2, cz);
  return g;
}
function cylZ(r: number, z0: number, z1: number, cx = 0, cy = 0, seg = 24): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, (z0 + z1) / 2);
  return g;
}
/** x 축 고리 */
function tubeX(rIn: number, rOut: number, x0: number, x1: number, cy: number, cz = 0): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, 0, x1 - x0), 32);
  g.rotateZ(-Math.PI / 2);
  g.translate(x0, cy, cz);
  return g;
}
/** y 축 고리 */
function tubeY(rIn: number, rOut: number, y0: number, y1: number, cx: number, cz = 0): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, y0, y1), 32);
  g.translate(cx, 0, cz);
  return g;
}

/** 반사막 없는 아주 옅은 유리 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.side = THREE.FrontSide;
  m.clearcoat = 0;
  m.roughness = 0.6;
  m.envMapIntensity = 0.25;
  return m;
}

/** 공기 속 부품·점을 공기·유리보다 나중에 그려 색이 묻히지 않게(깊이 비교는 그대로) */
function crispInAir(root: THREE.Object3D, names: string[]): void {
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh !== true) return;
      (m.material as THREE.Material).transparent = true;
      m.renderOrder = 3;
    });
  });
}

const C_LO = new THREE.Color(0x8fd4ff);
const C_HI = new THREE.Color(0xff6a00);
/** 압력에 따른 공기 재질(옅은 하늘빛 → 진주황) */
function airMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0x8fd4ff, roughness: 0.5, metalness: 0, transparent: true, opacity: 0.15, depthWrite: false });
}
function paintAir(m: THREE.MeshStandardMaterial, p: number): void {
  const f = clamp((p - 1) / 0.8, 0, 1);
  m.color.copy(C_LO).lerp(C_HI, f);
  m.opacity = 0.3 + 0.4 * f;
}

export default function buildM472(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const { EY, ZM } = K472;
  const named = <T extends THREE.Object3D>(o: T, name: string, parent: THREE.Object3D = g): T => {
    o.name = name;
    parent.add(o);
    return o;
  };
  const M = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh => named(mesh(geo, mat), name, parent);
  const P = POLY472;

  // ── 뒤판 · 앞 유리 ──
  const outShape = (): THREE.Shape => shapeFrom(P.OUT);
  const backShape = outShape();
  backShape.holes.push(pathFrom(P.HOLE));
  M(zExt(backShape, 0.02, 0.05), paint(0xd5d9de), 'backPlate');
  const glassShape = outShape();
  glassShape.holes.push(pathFrom(P.HOLE), circlePath(0.92, 2.812, 0.041));
  const frontGlass = M(zExt(glassShape, 0.45, 0.46), clearGlass(0xcfe8ff, 0.05), 'frontGlass');
  frontGlass.castShadow = false;

  // ── 단면 틀 다섯 조각(뒤판·유리에 0.002 씩 묻힘) ──
  const frameMat = paint(0x56626e);
  const Z0 = 0.048;
  const Z1 = 0.452;
  M(zExt(shapeFrom(P.M1), Z0, Z1), frameMat, 'frameM1');
  M(zExt(shapeFrom(P.M1b), Z0, Z1), frameMat, 'frameM1b');
  const m2 = shapeFrom(P.M2);
  m2.holes.push(pathFrom(P.HOLE));
  M(zExt(m2, Z0, Z1), frameMat, 'frameM2');
  M(zExt(shapeFrom(P.M3), Z0, Z1), frameMat, 'frameM3');
  M(zExt(shapeFrom(P.M4), Z0, Z1), frameMat, 'frameM4');

  // ── 실린더 · 밸브 상자 부속 ──
  const brassMat = brass();
  M(boxGeo(0.925, 0.931, 2.24, 2.69, 0.455, 0.47), brassMat, 'cylinderB');
  M(boxGeo(1.209, 1.215, 2.24, 2.69, 0.455, 0.47), brassMat, 'cylinderB');
  const gland = rectShape(1.03, 0.05, 1.11, 0.45);
  gland.holes.push(circlePath(1.07, 0.25, 0.03));
  M(yExt(gland, 2.08, 2.16), brass(), 'rodGland');
  M(boxGeo(0.935, 1.06, 2.68, 2.7, 0.06, 0.44), rubber({ color: 0x3b2a1e }), 'bufferPad');
  const exhaust = lathe(tubeProfile(0.028, 0.04, 0, 0.12), 32);
  exhaust.rotateX(Math.PI / 2);
  exhaust.translate(0.92, 2.812, 0.435);
  M(exhaust, copper(), 'exhaustPipe');
  // stemGland: yz 사각(x 0.37~0.50) — 모양 좌표 (z, y)
  const stemGl2 = rectShape(0.05, 2.875, 0.45, 2.955);
  stemGl2.holes.push(circlePath(0.25, 2.915, 0.02));
  M(xExt(stemGl2, 0.37, 0.5), brass(), 'stemGland');

  // ── 펌프 덮개 ──
  const castCol = 0x8a7b6a;
  const cover = rectShape(-1.2, 0.05, -0.72, 0.45);
  cover.holes.push(circlePath(-0.96, 0.25, 0.113), circlePath(-1.1, 0.25, 0.012), circlePath(-0.82, 0.25, 0.012));
  M(yExt(cover, 1.01, 1.07), castIron({ color: castCol }), 'pumpCover');

  // ── 축 베어링 · 심봉 · 받침 고리 · 끝 베어링 ──
  const bear = rectShape(0.07, 2.32, 0.43, 2.75);
  bear.holes.push(circlePath(ZM, EY, 0.036));
  M(xExt(bear, -0.454, -0.185), castIron({ color: castCol }), 'bearing');
  M(cylY(0.03, 2.66, 2.842, K472.XV, ZM), steel(), 'spindle');
  M(cylY(0.045, 2.84, 2.86, K472.XV, ZM), steel(), 'spindleHead');
  const washer = lathe(tubeProfile(0.031, 0.06, 2.75, 2.766), 32);
  washer.translate(K472.XV, 0, ZM);
  M(washer, brass(), 'thrustWasher');
  const tail = rectShape(0.16, 2.45, 0.34, 2.62);
  tail.holes.push(circlePath(ZM, EY, 0.036));
  M(xExt(tail, 0.35, 0.4), castIron({ color: castCol }), 'tailBearing');

  // ── 구동축 묶음 ──
  const shaft = named(new THREE.Group(), 'shaftGroup');
  shaft.position.set(0, EY, ZM);
  M(cylX(0.035, -0.77, 0.395), steel(), 'shaftE', shaft);
  M(cylX(0.33, -0.9, -0.76, 0, 0, 48), paint(0xd8432f), 'crankDisc', shaft);
  M(boxGeo(-0.87, -0.79, -0.03, 0.03, 0.327, 0.333), paint(0xf2b619), 'crankMark', shaft);
  M(cylX(0.025, -1.01, -0.89, 0.15, 0), steel(), 'crankPin', shaft);
  M(cylX(0.04, -1.03, -1.01, 0.15, 0), steel(), 'crankPinHead', shaft);
  M(cylX(0.23, -0.115, -0.065, 0, 0, 48), paint(0xe8a13a), 'frictionWheel', shaft);
  M(boxGeo(-0.066, -0.062, 0.1, 0.2, -0.015, 0.015), paint(0x4a2d12), 'frictionMark', shaft);
  const collarGeo = lathe(
    [
      [0, -0.065],
      [0.1, -0.065],
      [0.1, 0],
      [0.055, 0],
      [0.055, 0.06],
      [0.1, 0.06],
      [0.1, 0.14],
      [0, 0.14]
    ],
    32
  );
  collarGeo.rotateZ(-Math.PI / 2);
  M(collarGeo, darkSteel(), 'collar', shaft);

  // ── 밸브 원판 묶음 ──
  const vdisc = named(new THREE.Group(), 'valveDiscGroup');
  vdisc.position.set(K472.XV, 0, ZM);
  M(cylY(0.3, 2.766, 2.836, 0, 0, 64), paint(0x2f9e6b), 'valveDisc', vdisc);
  M(cylY(0.018, 2.83, 2.95, 0.08, 0), steel(), 'valvePin', vdisc);
  M(cylY(0.03, 2.95, 2.97, 0.08, 0), steel(), 'valvePinHead', vdisc);
  M(boxGeo(0.18, 0.28, 2.835, 2.839, -0.015, 0.015), paint(0xf2b619), 'valveMark', vdisc);

  // ── 펌프 막대 ──
  const rodCol = paint(0xe8c06a);
  const pumpRod = named(new THREE.Group(), 'pumpRod');
  M(cylY(0.026, -1.53, -0.03), rodCol, 'pumpRodBar', pumpRod);
  M(tubeX(0.026, 0.045, -0.025, 0.025, 0), rodCol, 'pumpRodEyeTop', pumpRod);
  M(tubeX(0.016, 0.04, -0.025, 0.025, -1.55), rodCol, 'pumpRodEyeBottom', pumpRod);

  // ── 펌프 피스톤 묶음 ──
  const pumpG = named(new THREE.Group(), 'pumpGroup');
  M(boxGeo(-0.145, 0.145, 0, 0.12, -0.195, 0.195), paint(0x9b5de5), 'pumpPiston', pumpG);
  M(lathe(tubeProfile(0.09, 0.11, 0.12, 0.62), 40), ghost(0xb9a6e0, 0.6), 'trunkD', pumpG);
  M(cylX(0.015, -0.1, 0.1, 0.286, 0), steel(), 'wristPin', pumpG);

  // ── 펌프 덮개 밸브 둘(위쪽 핀에 매달림) ──
  const flapMat = paint(0x15803d);
  const mkFlap = (gname: string, flapName: string, pinName: string, x: number): THREE.Group => {
    const vg = named(new THREE.Group(), gname);
    vg.position.set(x, 0.528, 0);
    M(boxGeo(-0.008, 0.004, -0.102, 0, 0.07, 0.43), flapMat, flapName, vg);
    M(cylZ(0.007, 0.048, 0.452, x, 0.528, 12), steel(), pinName);
    return vg;
  };
  const suctionV = mkFlap('suctionValve', 'suctionFlap', 'suctionPin', -0.704);
  const deliveryV = mkFlap('deliveryValve', 'deliveryFlap', 'deliveryPin', -1.174);

  // ── 밸브 연결 막대 ──
  const blue = paint(0x2468c9);
  const valveRod = named(new THREE.Group(), 'valveRod');
  M(boxGeo(0, 0.5, -0.015, 0.015, -0.018, 0.018), blue, 'valveRodBar', valveRod);
  M(tubeY(0.019, 0.035, -0.015, 0.015, 0), blue, 'valveRodEyeA', valveRod);
  M(tubeY(0.013, 0.028, -0.015, 0.015, 0.5), blue, 'valveRodEyeB', valveRod);

  // ── 밸브 봉 · 미끄럼 밸브 ──
  const valveG = named(new THREE.Group(), 'valveGroup');
  valveG.position.set(0, 0, ZM);
  M(cylY(0.012, 2.878, 2.952, 0, 0, 16), steel(), 'jointPin', valveG);
  const forkMat = darkSteel();
  M(boxGeo(-0.025, 0.06, 2.878, 2.893, -0.03, 0.03), forkMat, 'stemFork', valveG);
  M(boxGeo(-0.025, 0.06, 2.937, 2.952, -0.03, 0.03), forkMat, 'stemFork', valveG);
  M(boxGeo(0.04, 0.06, 2.878, 2.952, -0.03, 0.03), forkMat, 'stemFork', valveG);
  M(cylX(0.018, 0.05, 0.53, 2.915, 0, 16), steel(), 'valveStem', valveG);
  const vpoly: V2[] = [
    [0.51, 2.86],
    [0.59, 2.86],
    [0.59, 2.92],
    [0.89, 2.92],
    [0.89, 2.86],
    [0.97, 2.86],
    [0.97, 2.97],
    [0.51, 2.97]
  ];
  M(zExt(shapeFrom(vpoly), -0.19, 0.19), paint(0x15803d), 'slideValve', valveG);
  // 밸브 안쪽 홈은 늘 배기 구멍과 통하는 낮은 압력 자리(저장 공기 주황이 비치지 않게)
  const cavityMat = new THREE.MeshStandardMaterial({ color: 0xa9d8f2, roughness: 0.6, transparent: true, opacity: 0.95, depthWrite: false });
  const valveCavity = M(boxGeo(0.592, 0.888, 2.861, 2.918, -0.188, 0.188), cavityMat, 'valveCavity', valveG);
  valveCavity.castShadow = false;
  valveCavity.renderOrder = 3;
  setMM(valveCavity, { kind: 'flow' });

  // ── 해머 묶음 ──
  const ham = named(new THREE.Group(), 'hammerGroup');
  ham.position.x = K472.XB;
  ham.position.z = ZM;
  M(boxGeo(-0.135, 0.135, -0.06, 0.06, -0.195, 0.195), paint(0x2468c9), 'pistonA', ham);
  M(cylY(0.028, -0.6, -0.05, 0, 0, 20), steel(), 'hammerRod', ham);
  M(boxGeo(-0.093, 0.093, -0.77, -0.58, -0.1, 0.1), paint(0xb9c3cc), 'hammerHead', ham);

  // ── 모루 · 달군 쇠 ──
  const anvilShape = shapeFrom([
    [0.94, 1.29],
    [1.2, 1.29],
    [1.17, 1.47],
    [0.97, 1.47]
  ]);
  M(zExt(anvilShape, 0.08, 0.42), darkSteel({ color: 0x23272d }), 'anvil');
  M(boxGeo(1.02, 1.12, 1.47, 1.51, 0.03, 0.47), glow(0xff7a1a, 0.7), 'hotBar');

  // ── 공기 몸체(투명, z 0.06~0.44, 색은 압력으로) ──
  const AZ0 = 0.06;
  const AZ1 = 0.44;
  const tankMat = airMaterial();
  const pumpAirMat = airMaterial();
  const upMat = airMaterial();
  const downMat = airMaterial();
  const air = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = M(geo, mat, name);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 1;
    setMM(m, { kind: 'flow' });
    return m;
  };
  air(zExt(shapeFrom(P.airTank), AZ0, AZ1), tankMat, 'airTank');
  air(boxGeo(-1.357, -0.484, 0.263, 0.337, AZ0, AZ1), tankMat, 'airDuct');
  air(boxGeo(-1.357, -1.183, 0.337, 0.947, AZ0, AZ1), tankMat, 'airLeft');
  air(boxGeo(0.503, 1.267, 2.863, 3.017, 0.07, 0.43), tankMat, 'airChest');
  const unit = boxGeo(-0.5, 0.5, -0.5, 0.5, AZ0, AZ1);
  const airPump = air(unit.clone(), pumpAirMat, 'airPump');
  air(boxGeo(-1.107, -0.713, 0.423, 0.54, AZ0, AZ1), pumpAirMat, 'airPocket');
  const airUp = air(unit.clone(), upMat, 'airUp');
  air(boxGeo(1.073, 1.147, 2.7, 2.857, AZ0, AZ1), upMat, 'airPortUp');
  const airDown = air(unit.clone(), downMat, 'airDown');
  air(zExt(shapeFrom(P.airPortDown), AZ0, AZ1), downMat, 'airPortDown');
  const boxSet = (m: THREE.Mesh, x0: number, x1: number, y0: number, y1: number): void => {
    if (y1 - y0 < 0.002) {
      m.visible = false;
      return;
    }
    m.visible = true;
    m.scale.set(x1 - x0, y1 - y0, 1);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
  };

  // ── 공기 점(구 r 0.020, z 0.30) — 표시용, kind 'flow' ──
  const dotGeo = new THREE.SphereGeometry(0.02, 12, 8);
  const inMat = glow(0xffe680, 0.7);
  const outMat = glow(0x8fd0f5, 0.6);
  const mkDots = (n: number, mat: THREE.Material, name: string): THREE.Mesh[] => {
    const a: THREE.Mesh[] = [];
    for (let j = 0; j < n; j++) {
      const m = M(dotGeo, mat, name);
      m.castShadow = false;
      setMM(m, { kind: 'flow' });
      m.visible = false;
      a.push(m);
    }
    return a;
  };
  const dSuction = mkDots(NDOT472.suction, inMat, 'airDotSuction');
  const dDelivery = mkDots(NDOT472.delivery, inMat, 'airDotDelivery');
  const dTank = mkDots(NDOT472.tank, inMat, 'airDotTank');
  const dDown = mkDots(NDOT472.down, inMat, 'airDotDown');
  const dUp = mkDots(NDOT472.up, inMat, 'airDotUp');
  const dEx = mkDots(NDOT472.ex, outMat, 'airDotExhaust');
  const place = (dots: THREE.Mesh[], path: V2[], show: boolean, tt: number, ends?: boolean): void => {
    const L = pathLen472(path);
    dots.forEach((m, j) => {
      m.visible = show;
      if (!show) return;
      const s = mod(j / dots.length + 0.5 * tt, 1);
      if (ends === true) {
        if (s < 0.8) {
          const q = pathAt472(path, (L * s) / 0.8);
          m.position.set(q[0], q[1], 0.3);
        } else {
          const q = path[path.length - 1]!;
          m.position.set(q[0], q[1], 0.3 + (0.5 * (s - 0.8)) / 0.2);
        }
      } else {
        const q = pathAt472(path, L * s);
        m.position.set(q[0], q[1], 0.3);
      }
    });
  };

  // ── 회전 화살표(크랭크 원판 왼쪽, +x 에서 보아 반시계) ──
  const arrow = rotArrow(0.4, true);
  arrow.name = 'rotArrow';
  arrow.rotation.y = Math.PI / 2;
  arrow.position.set(-1.06, EY, ZM);
  g.add(arrow);

  // ── 이름표 열(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('A 피스톤', v3(1.9, 2.2, 0.6)), 'pistonA'),
    leaderTo(tag('B 실린더', v3(1.9, 2.55, 0.6)), 'cylinderB'),
    leaderTo(tag('C 공기 탱크', v3(0.12, 0.62, 0.7)), 'airTank'),
    leaderTo(tag('D 공기 펌프', v3(-1.62, 1.4, 0.6)), 'trunkD'),
    leaderTo(tag('E 구동축', v3(-1.22, 3.24, 0.5)), 'shaftE'),
    leaderTo(tag('미끄럼 밸브', v3(1.8, 3.28, 0.6)), 'slideValve'),
    leaderTo(tag('배기 구멍', v3(1.86, 2.91, 0.6)), 'exhaustPipe'),
    leaderTo(tag('원판 크랭크', v3(-1.75, 2.85, 0.6)), 'crankDisc'),
    leaderTo(tag('마찰 바퀴', v3(0.0, 1.62, 0.7)), 'frictionWheel'),
    leaderTo(tag('밸브 원판', v3(0.05, 3.24, 0.5)), 'valveDisc'),
    leaderTo(tag('흡입 밸브', v3(-0.8, 0.06, 0.85)), 'suctionFlap'),
    leaderTo(tag('송출 밸브', v3(-1.75, 0.98, 0.7)), 'deliveryFlap'),
    leaderTo(tag('해머', v3(1.9, 1.8, 0.6)), 'hammerHead'),
    leaderTo(tag('모루', v3(1.9, 1.42, 0.6)), 'anvil')
  );

  // 피스톤·미끄럼 밸브는 앞면이 공기보다 앞이라 그대로 불투명하게 그린다
  crispInAir(g, [
    'pumpRod',
    'wristPin',
    'suctionValve',
    'deliveryValve',
    'hammerRod',
    'valveStem',
    'airDotSuction',
    'airDotDelivery',
    'airDotTank',
    'airDotDown',
    'airDotUp',
    'airDotExhaust'
  ]);
  for (const d of [...dSuction, ...dDelivery, ...dTank, ...dDown, ...dUp, ...dEx]) {
    d.renderOrder = 4;
    (d.material as THREE.Material).transparent = true;
  }

  // ── 자세: t 하나에서 매번 다시 계산(결정적) ──
  let s = state472(0);
  const apply = (): void => {
    s = state472(t);
    shaft.rotation.x = s.theta;
    vdisc.rotation.y = -s.theta;
    pumpRod.position.set(K472.XP, s.py, s.pz);
    pumpRod.rotation.x = s.delta;
    pumpG.position.set(K472.XP, s.yb, ZM);
    suctionV.rotation.z = -s.phiS;
    deliveryV.rotation.z = -s.phiD;
    valveRod.position.set(s.vx, 2.915, s.vz);
    valveRod.rotation.y = s.gamma;
    valveG.position.x = s.xc;
    ham.position.y = s.ya;
    // 공기 몸체
    paintAir(tankMat, K472.TANK);
    paintAir(pumpAirMat, s.pPump);
    paintAir(upMat, s.pUp);
    paintAir(downMat, s.pDown);
    boxSet(airPump, -1.107, -0.813, 0.54, s.yb);
    boxSet(airUp, 0.933, 1.207, s.ya + 0.06, 2.697);
    boxSet(airDown, 0.933, 1.207, 2.163, s.ya - 0.06);
    // 공기 점
    const moving = Math.abs(s.va) > 0.03;
    place(dSuction, PATH472.suction, s.phiS > 3 * DEG, t);
    place(dDelivery, PATH472.delivery, s.phiD > 3 * DEG, t);
    place(dTank, PATH472.tank, moving, t);
    place(dDown, PATH472.down, s.u > 0.005 && s.va > 0.03, t);
    place(dUp, PATH472.up, s.u < -0.005 && s.va < -0.03, t);
    if (s.u > 0.005 && s.va > 0.03) place(dEx, PATH472.exA, true, t, true);
    else if (s.u < -0.005 && s.va < -0.03) place(dEx, PATH472.exB, true, t, true);
    else place(dEx, PATH472.exA, false, t, true);
  };
  apply();

  return {
    group: g,
    view: { pos: [0.1, 2.35, 5.8], target: [0.1, 1.66, 0.25] },
    notes: () => [
      { label: '구동축', value: mod(120 * t, 360).toFixed(0) + '°' },
      { label: '공기 펌프', value: s.phiS > DEG ? '바깥 공기를 빨아들임' : s.phiD > DEG ? '탱크로 밀어 넣음' : s.vb < 0 ? '공기를 누르는 중' : '남은 공기가 펴지는 중' },
      { label: '펌프 속 압력', value: '대기압의 ' + s.pPump.toFixed(2) + '배 (탱크 1.80배)' },
      { label: '미끄럼 밸브', value: Math.abs(s.u) < 0.005 ? '구멍이 막힘' : s.u > 0 ? '아래로 공기 → 해머를 올림' : '위로 공기 → 해머를 내리침' },
      { label: '해머', value: s.va > 0.03 ? '올라감' : s.va < -0.03 ? '내려침' : s.ya > 2.5 ? '맨 위에 멈춤' : '쇠를 누르고 있음' },
      { label: '메모', value: '증기 대신 눌린 공기로 움직이는 증기 해머와 같다. 속이 빈 틀 전체가 공기 탱크다' },
      { label: '메모', value: '마찰 바퀴를 축 위에서 옮기면 닿는 반지름이 달라져 때리는 빠르기를 바꿀 수 있다. 공기 양을 맞춘 비례는 아니다(탱크 압력은 늘 같다고 두었다)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
  };
}
