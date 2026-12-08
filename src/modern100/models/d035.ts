// 035 전기를 되찾는 브레이크 — 달릴 때는 전지 → 모터 → 바퀴, 속도를 줄일 때는 달리던 바퀴가 모터를 돌려 전기를 만든다(도는 방향은 그대로, 전류·토크·에너지 흐름만 반대).
// 설계표 docs/modern100-sheets/035.md · 식은 kit/k035.ts, 모터(쇠 틀·코일·자석)는 kit/k034.ts. 모든 움직임은 시각 t 만의 닫힌 식(주기 14초, 조작 없음).
// 좌표: 오른쪽 +x, 위 +y, 보는 사람 쪽 +z. 차의 앞은 오른쪽(+x). 각은 +x 가 0°, 시계 반대 방향이 +(바퀴·모터는 시계 방향이라 각이 줄어든다).
// 크기: 0단계는 길이 약 4 m 인 차를 3.7 단위로(1 단위 ≈ 1.1 m), 1단계 바퀴는 0단계의 약 2배, 2단계 모터 하나는 1단계 모터 통의 2배.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, meshAngle, setMM, spurGear, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k035';
import * as M from '../kit/k034';

const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const GREEN = 0x2fae5a;
const ORANGE = 0xf08c1e;
const RED = 0xe03a2e;
const YELLOW = 0xf2b619;
const SKY = 0x35b6d6;
const MODULE = 0.028;

// ───────────── 화살표(로컬 +x 로 0 에서 시작, 깊이 검사 끔) ─────────────
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  coneL0: number;
}
function makeArrow(mat: THREE.Material, name: string, rod = 0.018, coneR = 0.05, coneL = 0.1): Arrow {
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(rod, rod, 1, 10);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(coneR, coneL, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(coneL / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head, coneL0: coneL };
}
/** 시작점 (x, y, z), 방향각 ang(rad, z 축 둘레), 길이 len */
function putArrow(a: Arrow, x: number, y: number, z: number, ang: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.set(0, 0, ang);
  const cl = Math.min(a.coneL0, 0.55 * len);
  const sl = len - cl;
  a.shaft.scale.x = Math.max(0.001, sl);
  a.head.position.x = sl;
  a.head.scale.setScalar(cl / a.coneL0);
}

/** 굽은 화살표: 중심 원점, 반지름 r, a0 → a1(도). a1 < a0 이면 시계 방향, 아니면 시계 반대 방향. 끝에 접선 방향 원뿔 */
function curvedArrow(mat: THREE.Material, r: number, a0: number, a1: number, name: string): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const sgn = a1 > a0 ? 1 : -1;
  const headL = 0.15;
  const headR = 0.06;
  const aEnd = a1 * DEG - (sgn * headL * 0.9) / r;
  const lo = Math.min(a0 * DEG, aEnd);
  const hi = Math.max(a0 * DEG, aEnd);
  const arc = extrude(annularSector(r - 0.02, r + 0.02, lo, hi), 0.014, 0.004, 24);
  const tx = -sgn * Math.sin(aEnd);
  const ty = sgn * Math.cos(aEnd);
  const head = new THREE.ConeGeometry(headR, headL, 16);
  head.rotateZ(-Math.PI / 2);
  head.rotateZ(Math.atan2(ty, tx));
  head.translate(Math.cos(aEnd) * r + (tx * headL) / 2, Math.sin(aEnd) * r + (ty * headL) / 2, 0);
  for (const gg of [arc, head]) {
    const m = mesh(gg, mat);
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

/** 지시선이 닿을 보이지 않는 작은 삼각형(늘 보이는 그 부품의 면 위에 둔다) */
function makeTip(name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

/** 아래쪽 호에 맞춘 받침 판: 세계 x0~x1, y 0.18~원 (cx, cy, 반지름 rr) 아래 호, z 0~zd */
function saddleGeo(cx: number, cy: number, rr: number, x0: number, x1: number, zd: number, zOff = 0): THREE.BufferGeometry {
  const pts: V2[] = [[x0, 0.18], [x1, 0.18]];
  const n = Math.round((x1 - x0) / 0.04);
  for (let s = n; s >= 0; s--) {
    const x = x0 + ((x1 - x0) * s) / n;
    pts.push([x, cy - Math.sqrt(rr * rr - (x - cx) * (x - cx))]);
  }
  const g = extrude(shapeFrom(pts), zd, 0, 2);
  g.translate(0, 0, zOff + zd / 2);
  return g;
}

/** z 축 관(구멍 있는 원통): 반지름 rIn ~ rOut, z0 ~ z1 */
function zTube(rIn: number, rOut: number, z0: number, z1: number, segs = 48): THREE.BufferGeometry {
  const gg = lathe(tubeProfile(rIn, rOut, z0, z1, 0), segs);
  gg.rotateX(Math.PI / 2);
  return gg;
}
/** z 축 고리 판: 반지름 rIn ~ rOut, z0 ~ z1, 구멍 holes = [x, y, r][] */
function zRing(rIn: number, rOut: number, z0: number, z1: number, segs = 64, holes: [number, number, number][] = []): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  s.holes.push(circlePath(0, 0, rIn));
  for (const [hx, hy, hr] of holes) s.holes.push(circlePath(hx, hy, hr));
  const g = extrude(s, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 기어 하나: 이와 살의 색만 바꾸고 허브와 노란 표시는 남긴다. 축 구멍은 축의 반지름에 맞춘 얇은 부싱으로 채운다. 중심 z */
function makeGear(teeth: number, width: number, spokes: number, color: number, axleR: number, zc: number, name: string): THREE.Group {
  const grp = spurGear(teeth, MODULE, { width, spokes });
  const body = paint(color, { roughness: 0.45 });
  const parts = spokes > 0 ? [grp.children[0] as THREE.Mesh, grp.children[2] as THREE.Mesh] : [grp.children[0] as THREE.Mesh];
  for (const m of parts) {
    (m.material as THREE.Material).dispose();
    m.material = body;
  }
  (parts[0] as THREE.Mesh).name = name + 'Body';
  const rp = (teeth * MODULE) / 2;
  const bore = Math.max(0.024, rp * 0.14);
  const half = spokes > 0 ? width / 2 + 0.018 : width / 2;
  const bush = named(mesh(zTube(axleR, bore, -half, half, 32), paint(0xf4f1e6, { roughness: 0.5 })), name + 'Bushing');
  bush.castShadow = false;
  grp.add(bush);
  grp.name = name;
  grp.position.z = zc;
  return grp;
}

interface WheelSpec {
  rIn: number;
  rOut: number;
  z0: number;
  z1: number;
  /** 허브 안·바깥 반지름과 z 범위 */
  hubIn: number;
  hubOut: number;
  hz0: number;
  hz1: number;
  /** 살: 폭과 z 범위 */
  spW: number;
  sz0: number;
  sz1: number;
  /** 노란 공기 꼭지: 각(도), 반지름 범위, 폭, 앞면 위 두께 */
  vAng: number;
  vr0: number;
  vr1: number;
  vW: number;
  vT: number;
}
/** 타이어 + 허브 + 살 5개 + 공기 꼭지. 원점이 바퀴의 가운데(z 는 절대 좌표) */
function buildWheel(name: string, x: number, y: number, sp: WheelSpec): THREE.Group {
  const grp = named(new THREE.Group(), name);
  grp.position.set(x, y, 0);
  const tire = named(mesh(zRing(sp.rIn, sp.rOut, sp.z0, sp.z1, 96), paint(0x27313a, { roughness: 0.8, metalness: 0 })), name + 'Tire');
  const matRim = paint(0xe3e9ed, { roughness: 0.45, metalness: 0.3 });
  const hub = named(mesh(zTube(sp.hubIn, sp.hubOut, sp.hz0, sp.hz1, 40), matRim), name + 'Hub');
  const spokes: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k++) {
    const b = boxGeo(sp.hubOut - 0.004, sp.rIn + 0.003, -sp.spW / 2, sp.spW / 2, sp.sz0, sp.sz1);
    b.rotateZ((k * 72 + 18) * DEG);
    spokes.push(b);
  }
  const spk = named(mesh(merge(spokes), matRim), name + 'Spokes');
  const vg = boxGeo(sp.vr0, sp.vr1, -sp.vW / 2, sp.vW / 2, sp.z1, sp.z1 + sp.vT);
  vg.rotateZ(sp.vAng * DEG);
  const valve = named(mesh(vg, paint(YELLOW, { roughness: 0.5, metalness: 0 })), name + 'Valve');
  valve.castShadow = false;
  grp.add(tire, hub, spk, valve);
  return grp;
}

export default function buildD035(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  const flat = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = false;
    m.receiveShadow = false;
    setMM(m, { kind: 'flow' });
    return m;
  };
  const aMat = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const arrGreen = aMat(GREEN);
  const arrOrange = aMat(ORANGE);
  const arrYellow = aMat(YELLOW);
  const arrBlue = aMat(BLUE);
  const arrSky = aMat(SKY);

  const lookG = named(new THREE.Group(), 'look');
  const energyG = named(new THREE.Group(), 'energy');
  const torqueG = named(new THREE.Group(), 'torque');
  g.add(lookG, energyG, torqueG);

  const matRoad = paint(0x59666f, { roughness: 0.85, metalness: 0 });
  const matWhite = paint(0xf4f7f9, { roughness: 0.6, metalness: 0 });
  const matMotor = paint(0x8fa3b0, { roughness: 0.5, metalness: 0.4 });
  const matBattery = paint(BLUE);
  const matInv = paint(0x5b6b76);
  const matBase = paint(0x4f6678);

  // ═════════════ 0단계: 차의 겉모습 ═════════════
  lookG.add(named(mesh(boxGeo(-2.12, 2.12, 0.18, 0.3, -0.28, 0.75), matRoad), 'road0'));
  const markGeo0 = boxGeo(-0.5, 0.5, 0.3, 0.304, 0.7, 0.74);
  const marks0: THREE.Mesh[] = [];
  for (let k = 0; k < 6; k++) {
    const m = named(mesh(markGeo0, matWhite), `roadMark0_${k}`);
    m.castShadow = false;
    marks0.push(m);
    lookG.add(m);
  }
  {
    const pts: V2[] = [[-1.85, 0.48], [1.85, 0.48], [1.85, 0.85], [1.45, 1.05], [0.95, 1.12], [0.45, 1.72], [-0.85, 1.75], [-1.35, 1.15], [-1.85, 1.05]];
    const sh = shapeFrom(pts);
    sh.holes.push(circlePath(1.15, 0.62, 0.041), circlePath(-1.15, 0.62, 0.041));
    const bg = extrude(sh, 0.65, 0, 2);
    bg.translate(0, 0, 0.175);
    lookG.add(named(mesh(bg, paint(0x5fa8a0, { roughness: 0.45, metalness: 0.2 })), 'carBody'));
    const matGlass = paint(0x27465b, { roughness: 0.3, metalness: 0.1 });
    const w1 = extrude(shapeFrom([[-1.17, 1.12], [-0.76, 1.58], [-0.18, 1.58], [-0.18, 1.12]]), 0.008, 0, 2);
    w1.translate(0, 0, 0.504);
    const w2 = extrude(shapeFrom([[-0.08, 1.12], [-0.08, 1.58], [0.36, 1.56], [0.7, 1.12]]), 0.008, 0, 2);
    w2.translate(0, 0, 0.504);
    const win = named(mesh(merge([w1, w2]), matGlass), 'carWindows');
    win.castShadow = false;
    lookG.add(win);
  }
  lookG.add(named(mesh(boxGeo(-0.75, 0.35, 0.52, 0.68, 0.5, 0.52), matBattery), 'carBattery'));
  {
    const cells: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 4; k++) cells.push(boxGeo(-0.62 + 0.26 * k, -0.54 + 0.26 * k, 0.55, 0.65, 0.52, 0.524));
    const cm = named(mesh(merge(cells), matWhite), 'carBatteryCells');
    cm.castShadow = false;
    lookG.add(cm);
  }
  lookG.add(named(mesh(cylGeo('z', 0.17, 0.5, 0.54, 0.55, 0.72, 48), matMotor), 'carMotor'));
  // 지시선 끝: 전지 앞면 중앙(흰 눈금 사이)
  lookG.add(makeTip('carBatteryTip', -0.2, 0.6, 0.5204));
  const wheelSpec0: WheelSpec = { rIn: 0.22, rOut: 0.32, z0: 0.52, z1: 0.7, hubIn: 0.041, hubOut: 0.085, hz0: 0.55, hz1: 0.67, spW: 0.04, sz0: 0.56, sz1: 0.66, vAng: 35, vr0: 0.25, vr1: 0.3, vW: 0.03, vT: 0.008 };
  const frontWheel = buildWheel('frontWheel', 1.15, 0.62, wheelSpec0);
  const rearWheel = buildWheel('rearWheel', -1.15, 0.62, { ...wheelSpec0, vAng: 215 });
  lookG.add(frontWheel, rearWheel);
  lookG.add(named(mesh(cylGeo('z', 0.04, 0.48, 0.72, 1.15, 0.62, 24), steel()), 'frontAxle'));
  lookG.add(named(mesh(cylGeo('z', 0.04, 0.48, 0.72, -1.15, 0.62, 24), steel()), 'rearAxle'));
  const speedArrow = makeArrow(arrBlue, 'speedArrow', 0.022, 0.06, 0.12);
  lookG.add(speedArrow.grp);
  const pushF0 = makeArrow(arrGreen, 'roadPushForward0', 0.02, 0.055, 0.11);
  const pushB0 = makeArrow(arrOrange, 'roadPushBack0', 0.02, 0.055, 0.11);
  lookG.add(pushF0.grp, pushB0.grp);

  // ═════════════ 1단계: 전지 ↔ 모터 ↔ 바퀴 ═════════════
  const W = { x: 1.45, y: 0.92 };
  const Mc = { x: 0.8185, y: 1.1498 };
  const A = { x: 0.1871, y: 1.3797 };
  const AXIS_Z = 0.62;
  energyG.add(named(mesh(boxGeo(0.75, 2.15, 0.18, 0.32, -0.28, 0.35), matRoad), 'road1'));
  const markGeo1 = boxGeo(-0.5, 0.5, 0.32, 0.324, 0.28, 0.32);
  const marks1: THREE.Mesh[] = [];
  for (let k = 0; k < 7; k++) {
    const m = named(mesh(markGeo1, matWhite), `roadMark1_${k}`);
    m.castShadow = false;
    marks1.push(m);
    energyG.add(m);
  }
  const wheelSpec1: WheelSpec = { rIn: 0.42, rOut: 0.6, z0: -0.22, z1: 0.1, hubIn: 0.05, hubOut: 0.14, hz0: -0.16, hz1: 0.04, spW: 0.06, sz0: -0.14, sz1: -0.02, vAng: 40, vr0: 0.46, vr1: 0.56, vW: 0.05, vT: 0.008 };
  const driveWheel = buildWheel('driveWheel', W.x, W.y, wheelSpec1);
  energyG.add(driveWheel);
  energyG.add(named(mesh(cylGeo('z', 0.05, -0.3, AXIS_Z, W.x, W.y, 24), steel()), 'wheelAxle'));

  // 모터 통(앞 뚜껑에 축 구멍 r 0.032)과 받침
  {
    const cg = zRing(0.032, 0.44, -0.28, 0.12, 96);
    cg.translate(A.x, A.y, 0);
    energyG.add(named(mesh(cg, matMotor), 'motorCase'));
    energyG.add(named(mesh(saddleGeo(A.x, A.y, 0.44, -0.1, 0.48, 0.28, -0.2), matBase), 'motorFoot'));
    energyG.add(named(mesh(cylGeo('z', 0.03, -0.28, 0.34, A.x, A.y, 24), steel()), 'motorShaft'));
  }
  energyG.add(named(mesh(cylGeo('z', 0.03, -0.3, 0.5, Mc.x, Mc.y, 24), steel()), 'midAxle'));

  // 감속 기어 둘(16 → 32, 16 → 32)은 z 층이 다르다: 첫째 z 0.27, 둘째 z 0.43
  const gearA = makeGear(16, 0.1, 0, 0xeef2f4, 0.03, 0.27, 'gearMotor');
  gearA.position.set(A.x, A.y, 0.27);
  const midG = named(new THREE.Group(), 'midGears');
  midG.position.set(Mc.x, Mc.y, 0);
  const gearMidBig = makeGear(32, 0.1, 4, ORANGE, 0.03, 0.27, 'gearMidBig');
  const gearMidSmall = makeGear(16, 0.1, 0, ORANGE, 0.03, 0.43, 'gearMidSmall');
  midG.add(gearMidBig, gearMidSmall);
  const gearWheel = makeGear(32, 0.1, 4, GREEN, 0.05, 0.43, 'gearWheel');
  gearWheel.position.set(W.x, W.y, 0.43);
  energyG.add(gearA, midG, gearWheel);

  // 전지: 눈금(흰 배경 + 하늘색 막대)
  energyG.add(named(mesh(boxGeo(-2.1, -1.35, 0.6, 1.6, -0.22, 0.28), matBattery), 'battery'));
  energyG.add(named(mesh(merge([boxGeo(-2.03, -1.89, 0.18, 0.6, -0.1, 0.15), boxGeo(-1.56, -1.42, 0.18, 0.6, -0.1, 0.15)]), paint(0x4a5964)), 'batteryLegs'));
  {
    const bg = named(mesh(boxGeo(-1.95, -1.5, 0.7, 1.5, 0.28, 0.288), matWhite), 'gaugeBack');
    bg.castShadow = false;
    energyG.add(bg);
  }
  const gaugeGeo = boxGeo(-0.225, 0.225, -0.5, 0.5, 0.288, 0.296);
  const gauge = named(mesh(gaugeGeo, paint(0x8fd3f5, { roughness: 0.5, metalness: 0 })), 'gauge');
  gauge.castShadow = false;
  energyG.add(gauge);

  // 전류 바꿈 장치 · 받침 · 선
  energyG.add(named(mesh(boxGeo(-1.1, -0.6, 1.05, 1.7, -0.15, 0.28), matInv), 'inverter'));
  energyG.add(named(mesh(boxGeo(-0.97, -0.73, 0.18, 1.05, -0.1, 0.2), paint(0x4a5964)), 'inverterStand'));
  {
    const fins: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 4; k++) fins.push(boxGeo(-1.04 + 0.12 * k, -0.98 + 0.12 * k, 1.12, 1.62, 0.28, 0.296));
    const fm = named(mesh(merge(fins), paint(0x7f909b)), 'inverterFins');
    fm.castShadow = false;
    energyG.add(fm);
  }
  const wire = (x0: number, x1: number, y: number, z: number, color: number, name: string): THREE.Mesh =>
    named(mesh(cylGeo('x', 0.018, x0, x1, y, z, 16), paint(color, { roughness: 0.5, metalness: 0 })), name);
  energyG.add(wire(-1.35, -1.1, 1.45, 0.1, 0xd8362f, 'dcWireRed'), wire(-1.35, -1.1, 1.25, 0.1, 0x1b1d21, 'dcWireBlack'));
  const acY = [1.5, 1.38, 1.26];
  ['acWireA', 'acWireB', 'acWireC'].forEach((nm, p) => {
    const xEnd = A.x - Math.sqrt(0.44 * 0.44 - (acY[p]! - A.y) * (acY[p]! - A.y));
    energyG.add(wire(-0.6, xEnd + 0.006, acY[p]!, -0.02, M.PHASE_COLORS[p]!, nm));
  });

  // 마찰 브레이크: 원판(바퀴 축과 함께 돎)·패드 둘·받침 판
  const discG = named(new THREE.Group(), 'discG');
  discG.position.set(W.x, W.y, 0);
  {
    const holes: [number, number, number][] = [];
    for (let k = 0; k < 6; k++) holes.push([0.18 * Math.cos((k * 60 + 15) * DEG), 0.18 * Math.sin((k * 60 + 15) * DEG), 0.03]);
    discG.add(named(mesh(zRing(0.05, 0.3, 0.55, 0.59, 72, holes), paint(0x9da8b0, { roughness: 0.4, metalness: 0.5 })), 'brakeDisc'));
  }
  energyG.add(discG);
  const matPad = paint(ORANGE, { roughness: 0.6, metalness: 0.1 });
  const padRear = named(mesh(boxGeo(1.35, 1.55, 0.61, 0.8, 0.51, 0.535), matPad), 'padRear');
  const padFront = named(new THREE.Group(), 'padFront');
  padFront.add(named(mesh(boxGeo(1.35, 1.55, 0.61, 0.8, 0.605, 0.63), matPad), 'padFrontPlate'));
  padFront.add(named(mesh(cylGeo('z', 0.035, 0.63, 0.72, 1.45, 0.655, 24), steel()), 'piston'));
  energyG.add(padRear, padFront);
  {
    const s = new THREE.Shape();
    s.moveTo(1.3, 0.18);
    s.lineTo(1.6, 0.18);
    s.lineTo(1.6, 0.7);
    s.lineTo(1.3, 0.7);
    s.closePath();
    s.holes.push(circlePath(1.45, 0.655, 0.038));
    const plate = extrude(s, 0.09, 0, 24);
    plate.translate(0, 0, 0.695);
    energyG.add(named(mesh(merge([plate, boxGeo(1.35, 1.55, 0.57, 0.61, 0.505, 0.74)]), paint(0x4f6678, { roughness: 0.5, metalness: 0.4 })), 'caliper'));
  }

  // 지시선 끝(늘 보이는 면 위의 보이지 않는 삼각형): 오른쪽 타이어 앞면, 가운데 큰 기어의 테 앞면
  energyG.add(makeTip('wheelTip', W.x + 0.55 * Math.cos(50 * DEG), W.y + 0.55 * Math.sin(50 * DEG), 0.1004));
  energyG.add(makeTip('caliperTip', 1.34, 0.44, 0.7404));
  energyG.add(makeTip('batteryTip', -1.72, 0.65, 0.2804));
  energyG.add(makeTip('gearTip', Mc.x + 0.36 * Math.cos(50 * DEG), Mc.y + 0.36 * Math.sin(50 * DEG), 0.3204));

  // 에너지 막대: 틀(흰색) + 전지 파랑 B · 운동 초록 K · 열 빨강 H (가운데 y 2.74 기준으로 접힌다)
  const barG = named(new THREE.Group(), 'energyBar');
  barG.position.set(0, 2.74, 0);
  barG.add(named(mesh(boxGeo(-1.86, 1.86, -0.18, 0.18, -0.3, -0.27), matWhite), 'energyFrame'));
  const barGeo = boxGeo(0, 1, -0.12, 0.12, -0.27, -0.22);
  const barCols = [BLUE, GREEN, RED];
  const barNames = ['barBattery', 'barKinetic', 'barHeat'];
  const barParts = barCols.map((c, i) => {
    const m = named(mesh(barGeo, paint(c, { roughness: 0.5, metalness: 0 })), barNames[i]!);
    m.castShadow = false;
    barG.add(m);
    return m;
  });
  energyG.add(barG);
  // 이름표 옆의 작은 색 네모(막대와 같은 색)
  const swatches = barCols.map((c, i) => {
    const m = flat(named(mesh(boxGeo(-0.04, 0.04, -0.04, 0.04, -0.2, -0.196), new THREE.MeshBasicMaterial({ color: c })), `swatch${i}`));
    m.renderOrder = 4;
    energyG.add(m);
    return m;
  });

  // 에너지 길의 점(전기 노랑 → 운동 초록): 점 25개를 같은 길에 q 간격으로 놓고 지나간 거리만큼 옮긴다
  const PATH: [number, number][] = [[-1.72, 1.35], [-0.85, 1.38], [A.x, A.y], [Mc.x, Mc.y], [W.x, W.y], [W.x, 0.32]];
  const segLen: number[] = [];
  let pathLen = 0;
  for (let k = 0; k + 1 < PATH.length; k++) {
    const l = Math.hypot(PATH[k + 1]![0] - PATH[k]![0], PATH[k + 1]![1] - PATH[k]![1]);
    segLen.push(l);
    pathLen += l;
  }
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false });
  dotMat.toneMapped = false;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 12, 8), dotMat, K.DOT_N);
  dots.name = 'energyDots';
  dots.userData.noAO = true;
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  dots.renderOrder = 7;
  setMM(dots, { kind: 'flow' });
  const colYellow = new THREE.Color(0xf2b619);
  const colGreen = new THREE.Color(GREEN);
  for (let i = 0; i < K.DOT_N; i++) dots.setColorAt(i, colYellow);
  energyG.add(dots);
  const dm = new THREE.Object3D();
  const putDots = (dist: number): void => {
    const wrap = K.DOT_N * K.Q;
    for (let i = 0; i < K.DOT_N; i++) {
      const p = K.modPos(i * K.Q + dist, wrap);
      if (p > pathLen) {
        dm.position.set(0, 0, 0.82);
        dm.scale.setScalar(1e-4);
      } else {
        let rest = p;
        let k = 0;
        while (k < segLen.length - 1 && rest > segLen[k]!) {
          rest -= segLen[k]!;
          k++;
        }
        const u = rest / segLen[k]!;
        const x = PATH[k]![0] + (PATH[k + 1]![0] - PATH[k]![0]) * u;
        const y = PATH[k]![1] + (PATH[k + 1]![1] - PATH[k]![1]) * u;
        dm.position.set(x, y, 0.82);
        dm.scale.setScalar(Math.max(1e-4, K.cl(Math.min(p, pathLen - p) / 0.05)));
        dots.setColorAt(i, x < A.x ? colYellow : colGreen);
      }
      dm.updateMatrix();
      dots.setMatrixAt(i, dm.matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
  };

  const battArrow = makeArrow(arrYellow, 'batteryCurrent', 0.02, 0.055, 0.11);
  const pushF1 = makeArrow(arrGreen, 'roadPushForward1', 0.02, 0.055, 0.11);
  const pushB1 = makeArrow(arrOrange, 'roadPushBack1', 0.02, 0.055, 0.11);
  energyG.add(battArrow.grp, pushF1.grp, pushB1.grp);

  // ═════════════ 2단계: 같은 방향으로 도는 두 모터 ═════════════
  const SC2 = 0.62;
  const CY2 = 1.75;
  interface Motor {
    grp: THREE.Group;
    st: M.Stator;
    rot: M.Rotor;
    cur: Arrow[];
    field: Arrow;
    turn: THREE.Group;
    push: THREE.Group;
    cx: number;
  }
  const mkMotor = (pre: string, cx: number, pushArrow: THREE.Group): Motor => {
    const grp = named(new THREE.Group(), pre + 'Motor');
    grp.position.set(cx, CY2, 0);
    grp.scale.setScalar(SC2);
    const st = M.buildStator(pre);
    const rot = M.buildRotor(pre);
    grp.add(st.group, rot.group);
    // 회전축의 뒤쪽을 뒤판(z −0.30)까지 늘인다
    grp.add(named(mesh(cylGeo('z', M.R.rotorIn, -0.3 / SC2, -0.299, 0, 0, 48), steel()), pre + 'axleBack'));
    torqueG.add(grp);
    torqueG.add(named(mesh(saddleGeo(cx, CY2, M.R.yokeOut * SC2, cx - 0.5, cx + 0.5, 0.31), matBase), pre + 'Saddle'));
    const cur: Arrow[] = [];
    for (let k = 0; k < 6; k++) {
      const a = makeArrow(arrYellow, `${pre}currentArrow${k}`, 0.016, 0.045, 0.1);
      cur.push(a);
      grp.add(a.grp);
    }
    const field = makeArrow(arrGreen, `${pre}fieldArrow`, 0.025, 0.07, 0.14);
    grp.add(field.grp);
    const turn = curvedArrow(arrSky, 0.82, 110, 70, pre + 'turnArrow');
    turn.position.set(cx, CY2, 0.34);
    torqueG.add(turn);
    pushArrow.position.set(cx, CY2, 0.34);
    torqueG.add(pushArrow);
    return { grp, st, rot, cur, field, turn, push: pushArrow, cx };
  };
  const mL = mkMotor('L_', -1.05, curvedArrow(arrOrange, 0.82, 290, 250, 'L_driveArrow'));
  const mR = mkMotor('R_', 1.05, curvedArrow(arrOrange, 0.82, 250, 290, 'R_brakeArrow'));

  // ═════════════ 이름표 ═════════════
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const labRoot = named(new THREE.Group(), 'tags');
  g.add(labRoot);
  interface Lab {
    lg: THREE.Group;
    st: number;
    vis?: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, pos: [number, number, number], target: string | null, o: { still?: boolean; vis?: () => boolean } = {}): THREE.Group => {
    const lg = named(new THREE.Group(), `label${st}_${text}`);
    lg.scale.setScalar(k);
    lg.position.set(...pos);
    const sp = tag(text, v3(0, 0, 0));
    if (o.still) sp.userData.leaderStill = true;
    lg.add(leaderTo(sp, target === null ? noLeader : target));
    labRoot.add(lg);
    labs.push({ lg, st, vis: o.vis });
    return lg;
  };

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const D = K.newDrive();
  const curL: [number, number, number] = [0, 0, 0];
  const curR: [number, number, number] = [0, 0, 0];
  const fwd = (): boolean => D.fDir > 0;
  const back = (): boolean => D.fDir < 0;

  // ───────────── 조작 상태 ─────────────
  // 「가속」「브레이크」 페달 0~100% → 힘(가속도)을 정하고 빠르기·거리·에너지는 자동 움직임과 같은 식(K = 68v², 85%·75%)을 시간 걸음으로 이어서 푼다.
  // 「자동으로 보기」는 발을 뗀 것으로 보고 같은 브레이크 식으로 멈춘 뒤 막대를 접었다 되돌려(자동의 13~14초와 같게) 주기의 처음(c = 0)으로 잇는다.
  // 각·길 표시·에너지 점은 지나온 거리 s 와 점 거리 dist 에서만 나오므로 이어서 세면 거꾸로 돌지 않고, 잇는 자리의 s·dist 는 모양이 같은 주기로 더한다.
  const man = K.newMan();
  let simOn = false; // 조작 걸음이 그림을 정함(조작 중이거나 자동으로 돌아가는 중)
  let manual = false;
  let accVal = 0;
  let brkVal = 0;
  let sOff = 0;
  let distOff = 0;
  let c2Off = 0;
  let lastSpeed = 1;
  const SUB = 1 / 60;
  const handover = (): void => {
    simOn = false;
    manual = false;
    sOff = K.modPos(man.s, K.S_PERIOD);
    distOff = K.modPos(man.dist, K.DIST_WRAP);
    c2Off = K.modPos(man.c2, K.PERIOD);
    tm = 0;
  };
  const advance = (span: number): void => {
    if (!(span > 0)) return;
    const n = Math.min(900, Math.max(1, Math.ceil(span / SUB)));
    const h = span / n;
    for (let i = 0; i < n; i++) {
      K.stepMan(man, h);
      if (!manual && man.ret && man.fold >= 1) {
        handover();
        return;
      }
    }
  };

  // 0단계
  addLab(0, '앞바퀴', 0.9, [1.85, 1.2, 0.7], 'frontWheel', { still: true });
  addLab(0, '전지', 0.9, [-0.2, 0.12, 0.85], 'carBatteryTip');
  addLab(0, '모터', 0.85, [0.35, 1.0, 0.65], 'carMotor');
  addLab(0, '차의 빠르기', 0.9, [0.1, 2.3, 0.2], null, { vis: () => D.v >= 0.02 });
  addLab(0, '길이 앞으로 미는 힘', 0.85, [1.2, 0.1, 0.85], null, { vis: fwd });
  addLab(0, '길이 뒤로 미는 힘', 0.85, [1.2, 0.1, 0.85], null, { vis: back });
  // 1단계
  const lbl1 = [
    addLab(1, '전지에 있는 에너지', 0.75, [-1.35, 3.02, -0.1], null),
    addLab(1, '차의 운동 에너지', 0.75, [0.1, 3.02, -0.1], null),
    addLab(1, '열로 나간 에너지', 0.75, [1.5, 3.02, -0.1], null)
  ];
  // 이름표 왼쪽의 색 네모: 앱이 이름표 크기를 키울 수 있으므로 지금 이름표의 실제 너비를 읽어 맞춘다
  const placeSwatches = (): void => {
    lbl1.forEach((lg, i) => {
      const sp = lg.children[0] as THREE.Sprite;
      const w = sp.scale.x * lg.scale.x;
      swatches[i]!.position.set(lg.position.x - w / 2 - 0.07, 2.96, 0);
    });
  };
  addLab(1, '전지', 0.8, [-1.72, 0.4, 0.4], 'batteryTip');
  addLab(1, '전류 바꿈 장치', 0.75, [-0.85, 2.0, 0.3], 'inverter');
  addLab(1, '모터 겸 발전기', 0.75, [0.12, 2.12, 0.3], 'motorCase', { still: true });
  addLab(1, '감속 기어', 0.75, [1.02, 1.92, 0.6], 'gearTip', { still: true });
  addLab(1, '바퀴', 0.8, [1.98, 1.72, 0.4], 'wheelTip', { still: true });
  addLab(1, '마찰 브레이크', 0.75, [0.85, 0.12, 0.75], 'caliperTip');
  addLab(1, '길이 앞으로 미는 힘', 0.75, [1.9, 0.12, 0.5], null, { vis: fwd });
  addLab(1, '길이 뒤로 미는 힘', 0.75, [1.9, 0.12, 0.5], null, { vis: back });
  // 2단계
  addLab(2, '달릴 때: 전기를 써요', 0.85, [-1.05, 3.02, 0.2], null);
  addLab(2, '줄일 때: 전기를 만들어요', 0.85, [1.05, 3.02, 0.2], null);
  addLab(2, '도는 방향(하늘)', 0.75, [0, 2.68, 0.3], null);
  addLab(2, '같은 쪽으로 돌리는 힘', 0.75, [-1.05, 0.5, 0.3], null);
  addLab(2, '반대로 막는 힘', 0.75, [1.05, 0.5, 0.3], null);
  addLab(2, '자기장(초록)', 0.7, [0, 1.02, 0.3], null);
  addLab(2, '전류 방향(노랑)', 0.7, [0, 0.78, 0.3], null);
  const nsLabs = [mL, mR].map((m, i) => ({
    cx: m.cx,
    n: addLab(2, 'N', 0.56, [m.cx + 0.215, CY2, 0.4], null),
    s: addLab(2, 'S', 0.56, [m.cx - 0.215, CY2, 0.4], null),
    i
  }));

  // ───────────── 그리기 ─────────────
  const setMarks = (marks: THREE.Mesh[], gap: number, len: number, roll: number, k0: number, lo: number, hi: number): void => {
    const off = K.modPos(roll, gap);
    marks.forEach((m, j) => {
      const cx = (k0 + j) * gap - off;
      const a = Math.max(cx - len / 2, lo);
      const b = Math.min(cx + len / 2, hi);
      m.visible = b - a > 0.002;
      if (m.visible) {
        m.position.x = (a + b) / 2;
        m.scale.x = b - a;
      }
    });
  };
  const showPush = (f: Arrow, b: Arrow, x: number, y: number, z: number): void => {
    f.grp.visible = D.fDir > 0;
    b.grp.visible = D.fDir < 0;
    if (D.fDir > 0) putArrow(f, x, y, z, 0, D.fLen);
    if (D.fDir < 0) putArrow(b, x, y, z, Math.PI, D.fLen);
  };

  const updateLook = (): void => {
    setMarks(marks0, K.GAP0, 0.4, K.roll0(D.s), -2, -2.1, 2.1);
    const a0 = K.wheelAngle0(D.s);
    frontWheel.rotation.z = a0;
    rearWheel.rotation.z = a0;
    speedArrow.grp.visible = D.v >= 0.02;
    if (speedArrow.grp.visible) putArrow(speedArrow, -0.25, 2.07, 0.2, 0, 0.75 * D.v);
    showPush(pushF0, pushB0, 1.15, 0.31, 0.8);
  };

  const updateEnergy = (): void => {
    setMarks(marks1, K.GAP1, 0.18, K.roll1(D.s), 1, 0.75, 2.15);
    const aW = K.wheelAngle1(D.s);
    const a1 = K.MOTOR_RATIO * aW;
    const a2 = meshAngle([A.x, A.y], 16, a1, [Mc.x, Mc.y], 32);
    const a4 = meshAngle([Mc.x, Mc.y], 16, a2, [W.x, W.y], 32);
    driveWheel.rotation.z = aW;
    discG.rotation.z = aW;
    gearA.rotation.z = a1;
    midG.rotation.z = a2;
    gearWheel.rotation.z = a4;
    // 마찰 패드: 서로 0.015 다가가 원판에 닿는다
    padRear.position.z = 0.015 * D.pad;
    padFront.position.z = -0.015 * D.pad;
    // 에너지 막대와 전지 눈금: 같은 B·K·H 에서
    const vals = [D.B, D.K, D.H];
    let x0 = -1.8;
    for (let i = 0; i < 3; i++) {
      const len = (3.6 * vals[i]!) / 100;
      barParts[i]!.visible = len > 1e-6;
      barParts[i]!.position.x = x0;
      barParts[i]!.scale.x = Math.max(1e-6, len);
      x0 += len;
    }
    barG.visible = D.bar >= 0.01;
    barG.scale.y = Math.max(0.001, D.bar);
    const gh = (0.8 * D.B) / 100;
    gauge.visible = D.bar >= 0.01 && gh > 1e-6;
    gauge.position.set(-1.725, 0.7 + gh / 2, 0);
    gauge.scale.set(Math.max(0.001, D.bar), Math.max(1e-6, gh), 1);
    putDots(D.dist);
    battArrow.grp.visible = D.iDir !== 0;
    if (D.iDir !== 0) putArrow(battArrow, -1.225 - (D.iDir * D.iLen) / 2, 1.8, 0.3, D.iDir > 0 ? 0 : Math.PI, D.iLen);
    showPush(pushF1, pushB1, W.x, 0.33, 0.4);
    placeSwatches();
  };

  const updateTorque = (): void => {
    const th = K.rotorAngle(simOn ? man.c2 : D.c + c2Off);
    const WL = K.fieldL(th);
    const WR = K.fieldR(th);
    K.phaseCurrents(WL, curL);
    K.phaseCurrents(WR, curR);
    const sides: [Motor, number, [number, number, number]][] = [[mL, WL, curL], [mR, WR, curR]];
    for (const [m, Wf, cur] of sides) {
      M.setStatorCurrents(m.st, cur[0], cur[1], cur[2]);
      m.rot.group.rotation.z = th;
      for (let k = 0; k < 6; k++) {
        const p = M.PHASE_OF_TOOTH[k]!;
        const i = cur[p]!;
        const a = m.cur[k]!;
        const show = Math.abs(i) >= 0.05;
        a.grp.visible = show;
        if (!show) continue;
        const [dx, dy] = M.frontCurrentDir(p);
        const s = i > 0 ? 1 : -1;
        const L = 0.5 * Math.abs(i);
        const cx = M.R.coilMid * Math.cos(M.TOOTH_DEG[k]! * DEG);
        const cy = M.R.coilMid * Math.sin(M.TOOTH_DEG[k]! * DEG);
        putArrow(a, cx - (s * dx * L) / 2, cy - (s * dy * L) / 2, 0.66, Math.atan2(s * dy, s * dx), L);
      }
      putArrow(m.field, -0.48 * Math.cos(Wf), -0.48 * Math.sin(Wf), 0.58, Wf, 0.96);
    }
    nsLabs.forEach((l) => {
      const nx = 0.215 * Math.cos(th);
      const ny = 0.215 * Math.sin(th);
      l.n.position.set(l.cx + nx, CY2 + ny, 0.4);
      l.s.position.set(l.cx - nx, CY2 - ny, 0.4);
    });
  };

  const apply = (): void => {
    if (simOn) K.fillMan(man, D);
    else {
      K.drive(tm, D);
      D.s += sOff;
      D.dist += distOff;
    }
    if (stage === 0) updateLook();
    else if (stage === 1) updateEnergy();
    else updateTorque();
    for (const l of labs) l.lg.visible = l.st === stage && (l.vis ? l.vis() : true);
  };

  const setStage = (n: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(n)));
    lookG.visible = stage === 0;
    energyG.visible = stage === 1;
    torqueG.visible = stage === 2;
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const r = Math.round;
  const doing = ['멈춤', '전지의 전기로 빨라짐', '전류 0: 그대로 달림', '전기를 되찾으며 느려짐', '마찰 브레이크로 멈춤', '멈춤'];
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const wait = D.c >= 13;
    const mixed = simOn && D.ph === K.PH.regen && man.af > 0.003;
    if (stage === 0 || stage === 1) {
      if (wait) {
        out.push({ label: '지금 하는 일', value: '다음 되풀이를 준비 중' });
      } else {
        out.push({ label: '차의 빠르기', value: `${r(60 * D.v)}km/h` });
        out.push({ label: '지금 하는 일', value: mixed ? '되찾기와 마찰 브레이크를 함께 씀' : doing[D.ph]! });
        if (stage === 1) {
          out.push({ label: '전지에 있는 에너지', value: `${r(D.B)}칸` });
          out.push({ label: '차의 운동 에너지', value: `${r(D.K)}칸` });
          out.push({ label: '열로 나간 에너지', value: `${100 - r(D.B) - r(D.K)}칸` });
        }
      }
    } else {
      out.push({ label: '도는 방향', value: '두 모터 모두 시계 방향' });
      out.push({ label: '달릴 때와 줄일 때 코일의 전류', value: '크기는 같고 방향은 반대' });
      out.push({ label: '자기장과 자석의 각', value: '90°(왼쪽은 앞, 오른쪽은 뒤)' });
    }
    let principle: string;
    if (stage === 0) principle = '달릴 때는 길이 앞바퀴를 앞으로 밀고, 느려질 때는 뒤로 밀어요. 바퀴가 도는 방향은 그대로예요.';
    else if (stage === 2) principle = '왼쪽에서는 자기장이 자석보다 도는 쪽으로 앞서 회전을 도와요. 오른쪽에서는 전류가 반대라 자기장이 자석 뒤에 있고 회전을 막아요. 전류를 흘려보내지 않으면 두 힘 모두 0이에요.';
    else if (D.ph === K.PH.coast) principle = '모터가 돌고 있어도 전류가 흐르지 않으면 회전을 막는 힘이 생기지 않아요. 이 모형은 공기와 길의 저항도 빼서 속력이 그대로예요.';
    else if (mixed) principle = '바퀴가 모터를 돌려 만든 전류를 전지로 보내 회전을 막고, 그것만으로 모자란 몫은 마찰 브레이크가 맡아요. 운동 에너지가 줄어든 만큼 전지의 에너지와 열이 늘어요.';
    else if (D.ph === K.PH.regen) principle = '바퀴가 모터를 돌려 전기를 만들고, 그 전류를 전지로 보내면 회전을 막는 힘이 생겨요. 운동 에너지가 줄어든 만큼 전지의 에너지와 열이 늘어요.';
    else if (D.ph === K.PH.brake) principle = '패드가 도는 원판을 눌러 생긴 마찰로 멈춰요. 남은 운동 에너지는 전지로 가지 않고 열이 돼요.';
    else principle = '달릴 때는 전지의 에너지가 운동 에너지와 열로 바뀌어요. 바뀐 에너지를 모두 더하면 늘 100칸이에요.';
    if (manual) {
      out.push({ label: '가속 페달', value: `${r(accVal)}%` });
      out.push({ label: '브레이크 페달', value: `${r(brkVal)}%` });
      out.push({
        label: '조작',
        value:
          stage === 2
            ? '이 단계의 두 모터는 페달과 관계없이 같은 빠르기로 돌려 견줘요.'
            : '페달을 밟은 만큼 힘이 생기고 빠르기는 그 힘이 쌓여 바뀌어요. 두 페달을 함께 밟으면 브레이크가 먼저라 가속은 무시해요. 세게 밟으면 되찾는 힘이 낼 수 있는 몫(전류로 흘려보내는 만큼)을 넘는 부분과 12km/h보다 느릴 때를 마찰 브레이크가 맡아요. 발을 떼면 저항을 뺀 모형이라 같은 빠르기로 달려요. 쓸 에너지 100칸의 전지 몫이 다 떨어지면 더 빨라지지 않고, 「자동으로 보기」를 누르면 처음의 100칸으로 돌아가요.'
      });
    } else if (simOn) {
      out.push({ label: '조작', value: '발을 뗐어요. 브레이크로 멈춘 뒤 자동 움직임으로 돌아가요.' });
    }
    out.push({ label: '원리', value: principle });
    if (stage < 2) out.push({ label: '메모', value: '차 대신 길의 표시를 움직였어요. 공기와 길의 저항은 뺐어요. 발을 떼면 바로 전기를 되찾는 차도 있어요. 실제 차는 전기를 되찾는 제동과 마찰 브레이크를 함께 쓰기도 해요.' });
    if (stage === 1) out.push({ label: '메모', value: '100칸은 이번에 쓸 에너지이고 전지 전체의 양이 아니에요. 85%와 75%는 계산을 보여 주려고 정한 값이에요. 가속과 되찾기의 전류 화살표 길이는 저마다의 최댓값에 맞춰서 둘의 크기를 바로 비교할 수 없어요. 바퀴와 모터는 실제보다 천천히 돌고, 부품마다 크기 배율이 달라요. 4배 감속은 보기이고 브레이크는 잘 보이게 기어 앞에 그렸어요. 되풀이 끝에는 막대를 접었다가 처음으로 되돌려요.' });
    if (stage === 2) out.push({ label: '메모', value: '모터는 「에너지의 길」 단계보다 2배로 크게 그렸어요. 같은 빠르기일 때를 견주려고 일정하게 돌렸지만, 실제로 힘이 생기면 속력이 변해요. 자기장과 자석의 각 90°는 같은 전류로 큰 힘을 내는 보기예요. 이때에도 전류 바꿈 장치가 전류를 조절해요.' });
    out.push({ label: '메모', value: '전지가 거의 가득 찼거나 너무 차갑고 뜨거울 때, 아주 천천히 달리거나 급히 멈출 때는 전기를 되찾는 힘이 줄거나 모자랄 수 있어요. 그래서 마찰 브레이크도 꼭 필요해요.' });
    return out;
  };

  const views = [
    { pos: [0.9, 1.75, 5.1] as [number, number, number], target: [0, 1.14, 0] as [number, number, number] },
    { pos: [0.35, 2.0, 5.45] as [number, number, number], target: [0, 1.66, 0] as [number, number, number] },
    { pos: [0.1, 1.95, 5.2] as [number, number, number], target: [0, 1.7, 0.1] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '속도를 올릴 때와 줄일 때, 길이 앞바퀴에 주는 힘의 방향을 견주어 보세요.', view: views[0]! },
      { id: 'energy', label: '에너지의 길', hint: '전류가 0일 때는 막는 힘도 없어요. 속도를 줄이면 에너지 점이 전지로 돌아가고, 막대의 일부는 열이 돼요.', view: views[1]! },
      { id: 'torque', label: '막는 힘의 비밀', hint: '두 모터는 같은 쪽으로 돌아요. 전류와 자기장이 반대가 되면 힘이 회전을 막아요.', view: views[2]! }
    ],
    setStage,
    controls: [
      { id: 'acc', label: '가속 페달', min: 0, max: 100, step: 1, value: 0, unit: '%' },
      { id: 'brk', label: '브레이크 페달', min: 0, max: 100, step: 1, value: 0, unit: '%' }
    ],
    presets: [
      { label: '달리기', values: { acc: 70, brk: 0 } },
      { label: '살살 멈추기', values: { acc: 0, brk: 30 } },
      { label: '세게 멈추기', values: { acc: 0, brk: 100 } },
      { label: '발 떼기', values: { acc: 0, brk: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'acc' && id !== 'brk') return;
      if (!simOn) {
        K.startMan(D, man, D.c + c2Off);
        simOn = true;
      }
      manual = true;
      man.ret = false;
      const val = Math.max(0, Math.min(100, v));
      if (id === 'acc') {
        accVal = val;
        man.acc = val / 100;
      } else {
        brkVal = val;
        man.brk = val / 100;
      }
      // 멈춘 채로 페달을 바꿔도 힘·패드가 바로 그림에 나타나게 한다
      if (lastSpeed <= 0) K.settlePad(man);
      apply();
    },
    resetControls(): void {
      if (!simOn) return;
      manual = false;
      accVal = 0;
      brkVal = 0;
      man.acc = 0;
      man.brk = 0;
      man.ret = true;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      const span = dt * speed;
      if (simOn) advance(span);
      else tm += span;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      labRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
