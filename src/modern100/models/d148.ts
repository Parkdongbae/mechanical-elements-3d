// 148 뒤로 당겼다 놓는 장난감 차 — 뒤로 밀면 바퀴가 기어로 태엽을 감고, 놓으면 흔들 기어가 다른 길로 옮겨 가 태엽이 바퀴를 앞으로 돌린다.
// 설계표 docs/modern100-sheets/148.md · 식은 kit/k148.ts. 자동 움직임은 시각만의 닫힌 식(T = 12 초).
// 차 묶음 car 의 위치 (x, .18 + 들림, 0). 차 로컬 y 는 바닥에서 재고 +x 가 앞, 기어 축은 로컬 z.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, roundedRect, shapeFrom } from '../../models/parts/geom';
import { involuteOutline } from '../../models/parts/gears';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k148';
import { MdTone, mdPluck } from '../sound';

const DEG = K.DEG;
const TAU = K.TAU;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const YEL = 0xf2b619;
const NAVY = 0x27313a;
const PLATE = 0xd8dee3;
const GRN = 0x2fae5a;
const BLUE = 0x2f7fd8;
const ORG = 0xf08c1e;
const ORG2 = 0xf5a54a;
const HAND = 0x7a4fd0;
const GREY = 0x56606a; // 감기는 쪽 화살표(설계표 0x7d8a96 은 연한 판 위에서 잘 안 보여 짙게)
/**
 * 0단계 구도: 당긴 거리와 달린 거리를 한 화면에서 비교해야 하므로 카메라는 따라가지 않는다. 가운데를 움직이는 범위의 가운데
 * (x −.82 — 어느 단계든 뒤끝 X0 − d − .52 와 앞끝 X0 + d − 2ε + .52 의 가운데)에 두고, 6단계로 당겨도 4:3 안에 들게 했다(검증).
 */
const VIEW0: { pos: [number, number, number]; target: [number, number, number] } = { pos: [-0.82, 1.35, 3.0], target: [-0.82, 0.52, 0] };

/** 모양(차 로컬 x·y)을 z0~z1 두께로 */
function slab(shape: THREE.Shape, z0: number, z1: number, segs = 32): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 원 구멍(가운데 cx, cy) */
function holeAt(cx: number, cy: number, r: number, n = 40): THREE.Path {
  const p = new THREE.Path();
  p.absarc(cx, cy, r, 0, TAU, true);
  void n;
  return p;
}

/** 둥근 홈(가운데 (cx, cy) 둘레의 호 rMid, 반폭 hw, 각 a0 → a1) */
function slotAt(cx: number, cy: number, rMid: number, hw: number, a0: number, a1: number): THREE.Path {
  const p = new THREE.Path();
  p.absarc(cx, cy, rMid + hw, a0, a1, false);
  p.absarc(cx + rMid * Math.cos(a1), cy + rMid * Math.sin(a1), hw, a1, a1 + Math.PI, false);
  p.absarc(cx, cy, rMid - hw, a1, a0, true);
  p.absarc(cx + rMid * Math.cos(a0), cy + rMid * Math.sin(a0), hw, a0 + Math.PI, a0 + TAU, false);
  p.closePath();
  return p;
}

/** 이 하나의 가운데가 로컬 +x 를 향하는 기어(축 z, 두께 z0~z1, 구멍 bore) */
function gearGeo(teeth: number, bore: number, z0: number, z1: number): THREE.BufferGeometry {
  const rp = (teeth * K.MODULE) / 2;
  const shape = shapeFrom(involuteOutline(teeth, rp + K.MODULE, rp - 1.25 * K.MODULE, 0));
  shape.holes.push(holeAt(0, 0, bore));
  return slab(shape, z0, z1, 24);
}

/** 고리(축 z, 가운데 원점) */
function ringZ(rIn: number, rOut: number, z0: number, z1: number, segs = 40): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, 0, TAU, false);
  s.holes.push(holeAt(0, 0, rIn));
  return slab(s, z0, z1, segs);
}

/** +x 방향 곧은 화살표(깊이 검사 끔) */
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
  const headG = new THREE.ConeGeometry(0.042, 0.09, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.045, 0, 0);
  const bar = named(mesh(barG, m), `${name}Bar`);
  const head = named(mesh(headG, m), `${name}Head`);
  for (const o of [bar, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
  }
  grp.add(bar, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const a = { grp, bar, head };
  setArrowLen(a, 0.3);
  return a;
}
function setArrowLen(a: Arrow, len: number): void {
  const l = Math.max(0.01, len - 0.09);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

/** 굽은 화살표(가운데 원점, 반지름 r, 호 50°~150°). ccw 면 150° 쪽, 아니면 50° 쪽에 화살촉 */
function curvedArrow(name: string, color: number, r: number, ccw: boolean): THREE.Group {
  const g = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const a0 = 50 * DEG;
  const a1 = 150 * DEG;
  const s = new THREE.Shape();
  s.absarc(0, 0, r + 0.012, a0, a1, false);
  s.absarc(0, 0, r - 0.012, a1, a0, true);
  const arc = named(mesh(slab(s, -0.005, 0.005, 24), m), `${name}Arc`);
  const ae = ccw ? a1 : a0;
  const tx = ccw ? -Math.sin(ae) : Math.sin(ae);
  const ty = ccw ? Math.cos(ae) : -Math.cos(ae);
  const hg = new THREE.ConeGeometry(0.035, 0.08, 16);
  hg.rotateZ(Math.atan2(ty, tx) - Math.PI / 2);
  hg.translate(r * Math.cos(ae) + tx * 0.03, r * Math.sin(ae) + ty * 0.03, 0);
  const head = named(mesh(hg, m), `${name}Head`);
  for (const o of [arc, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    o.layers.set(1);
    o.userData.noAO = true;
  }
  g.add(arc, head);
  setMM(g, { kind: 'arrow' });
  return g;
}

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
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

export default function buildD148(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.0));

  // ───────────── 재질 ─────────────
  const matRoad = paint(0xb8c2ca, { roughness: 0.8, metalness: 0 });
  const matWhite = paint(0xffffff, { roughness: 0.6, metalness: 0 });
  const matShell = paint(YEL);
  const matWin = paint(NAVY, { roughness: 0.3 });
  const matTire = paint(NAVY, { roughness: 0.85, metalness: 0 });
  const matSteel = steel();
  const matPlate = paint(PLATE, { roughness: 0.6, metalness: 0.1 });
  const matPlateD = paint(PLATE, { roughness: 0.6, metalness: 0.1 });
  matPlateD.side = THREE.DoubleSide;
  // 「태엽」 단계: 기어를 가리는 가운데 판과 앞 판을 비쳐 보이게 한다(판이 있다는 것만 알 수 있게)
  const matPlateGhost = paint(PLATE, { roughness: 0.6, metalness: 0.1 });
  matPlateGhost.transparent = true;
  matPlateGhost.opacity = 0.16;
  matPlateGhost.depthWrite = false;
  matPlateGhost.side = THREE.DoubleSide;
  const matGa = paint(0x56606a);
  const matArm = paint(0x8fd18a);
  const gearMat = (c: number): THREE.MeshPhysicalMaterial => {
    const m = paint(c, { roughness: 0.45 });
    m.emissive.set(c);
    m.emissiveIntensity = 0;
    return m;
  };
  const matW = gearMat(GRN);
  const matPs = gearMat(BLUE);
  const matI = gearMat(ORG);
  const matCs = gearMat(ORG);
  const matCb = gearMat(ORG2);
  const matDrum = paint(0x9aa6b0, { metalness: 0.6, roughness: 0.35 });
  matDrum.side = THREE.DoubleSide;
  const matSpring = paint(0x5d7088, { metalness: 0.5, roughness: 0.4 });
  matSpring.side = THREE.DoubleSide;

  // ───────────── 길과 당길 자리(세계) ─────────────
  {
    const road = named(mesh(boxGeo(-2.1, 2.1, 0.18, 0.182, -0.45, 0.45), matRoad), 'road');
    road.castShadow = false;
    g.add(road);
    const dash: THREE.BufferGeometry[] = [];
    for (let x = -2.0; x < 2.0; x += 0.3) dash.push(boxGeo(x, x + 0.15, 0.182, 0.1835, -0.012, 0.012));
    const d = named(mesh(merge(dash), matWhite), 'roadDash');
    d.castShadow = false;
    g.add(d);
  }
  const pullMark = named(mesh(boxGeo(-0.01, 0.01, 0.18, 0.184, -0.4, 0.4), matWhite), 'pullMark');
  pullMark.castShadow = false;
  g.add(pullMark);
  const pullTip = tipMesh('pullTip', g, 0, 0.184, 0.4);

  // ───────────── 차 ─────────────
  const car = named(new THREE.Group(), 'car');
  g.add(car);

  // 몸통(0단계만)
  const shellG = named(new THREE.Group(), 'shellG');
  car.add(shellG);
  {
    const wall = roundedRect(-0.52, -0.27, 0.52, 0.27, 0.05);
    wall.holes.push(roundedRect(-0.5, -0.25, 0.5, 0.25, 0.03) as unknown as THREE.Path);
    const toY = (geo: THREE.BufferGeometry, y0: number, y1: number): THREE.BufferGeometry => {
      geo.rotateX(Math.PI / 2); // 모양 y → 세계 z, 두께 → y
      geo.translate(0, (y0 + y1) / 2, 0);
      return geo;
    };
    const walls = toY(extrude(wall, 0.36, 0, 12), 0.2, 0.56);
    const top = toY(extrude(roundedRect(-0.52, -0.27, 0.52, 0.27, 0.05), 0.02, 0, 12), 0.56, 0.58);
    const cabin = rboxGeo(-0.25, 0.15, 0.58, 0.76, -0.22, 0.22, 0.04);
    shellG.add(named(mesh(merge([walls, top, cabin]), matShell), 'shell'));
    const wins = [
      boxGeo(-0.21, 0.11, 0.62, 0.73, 0.22, 0.226),
      boxGeo(-0.21, 0.11, 0.62, 0.73, -0.226, -0.22),
      boxGeo(0.15, 0.156, 0.62, 0.73, -0.18, 0.18),
      boxGeo(-0.256, -0.25, 0.62, 0.73, -0.18, 0.18)
    ];
    shellG.add(named(mesh(merge(wins), matWin), 'cabinWindows'));
    // 앞 축 받침: 옆벽 안쪽 면에 붙는다(설계표보다 높이·폭을 늘림 — 제작 결과)
    const br: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape();
      sh.moveTo(0.26, 0.12);
      sh.lineTo(0.34, 0.12);
      sh.lineTo(0.34, 0.24);
      sh.lineTo(0.26, 0.24);
      sh.closePath();
      sh.holes.push(holeAt(0.3, 0.16, 0.02));
      br.push(slab(sh, s > 0 ? 0.18 : -0.25, s > 0 ? 0.25 : -0.18, 24));
    }
    shellG.add(named(mesh(merge(br), matShell), 'axleBrackets'));
  }

  // 바퀴(뒤·앞), 뒷바퀴 축에 바퀴 기어
  // 바퀴 한 짝(s = +1 오른쪽 z+, −1 왼쪽 z−): 타이어와 흰 바퀴통·살
  const nearR: THREE.Object3D[] = []; // z+ 쪽(1단계에서 기어를 가린다)
  const nearL: THREE.Object3D[] = []; // z− 쪽(2단계에서 태엽을 가린다)
  const addWheel = (parent: THREE.Group, pre: string, s: number): void => {
    const w = named(new THREE.Group(), `${pre}Wheel${s > 0 ? 'R' : 'L'}`);
    w.add(named(mesh(cylGeo('z', 0.16, s > 0 ? 0.28 : -0.36, s > 0 ? 0.36 : -0.28, 0, 0, 48), matTire), `${pre}Tire${s > 0 ? 'R' : 'L'}`));
    w.add(
      named(
        mesh(merge([cylGeo('z', 0.08, s > 0 ? 0.36 : -0.365, s > 0 ? 0.365 : -0.36, 0, 0, 32), boxGeo(0.0, 0.14, -0.0125, 0.0125, s > 0 ? 0.36 : -0.368, s > 0 ? 0.368 : -0.36)]), matWhite),
        `${pre}Hub${s > 0 ? 'R' : 'L'}`
      )
    );
    parent.add(w);
    (s > 0 ? nearR : nearL).push(w);
  };
  const rearG = named(new THREE.Group(), 'rearAxleG');
  rearG.position.set(K.GA[0], K.GA[1], 0);
  car.add(rearG);
  addWheel(rearG, 'rear', 1);
  addWheel(rearG, 'rear', -1);
  rearG.add(named(mesh(cylGeo('z', 0.02, -0.37, 0.37, 0, 0, 20), matSteel), 'rearAxle'));
  rearG.add(named(mesh(gearGeo(10, 0.02, 0.03, 0.055), matGa), 'Ga'));
  const frontG = named(new THREE.Group(), 'frontAxleG');
  frontG.position.set(0.3, 0.16, 0);
  car.add(frontG);
  addWheel(frontG, 'front', 1);
  addWheel(frontG, 'front', -1);
  frontG.add(named(mesh(cylGeo('z', 0.02, -0.37, 0.37, 0, 0, 20), matSteel), 'frontAxle'));

  // 기어 상자 판
  const [AX, AY] = K.GA;
  const [PX, PY] = K.PS;
  const plateShape = (holes: THREE.Path[]): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(-0.47, 0.04);
    s.lineTo(0.13, 0.04);
    s.lineTo(0.13, 0.56);
    s.lineTo(-0.47, 0.56);
    s.closePath();
    s.holes.push(...holes);
    return s;
  };
  const backPlate = named(mesh(slab(plateShape([holeAt(AX, AY, 0.02), holeAt(PX, PY, 0.025)]), -0.15, -0.14), matPlate), 'backPlate');
  const midPlate = named(mesh(slab(plateShape([holeAt(AX, AY, 0.02), holeAt(PX, PY, 0.035)]), -0.015, -0.005), matPlate), 'midPlate');
  const frontPlate = named(
    mesh(slab(plateShape([holeAt(AX, AY, 0.02), slotAt(AX, AY, K.ARM, 0.011, K.PSI_B, K.PSI_A)]), 0.065, 0.075), matPlate),
    'frontPlate'
  );
  car.add(backPlate, midPlate, frontPlate);
  // 홈 판(1·2단계에 앞판 대신)
  const slotPlate = (() => {
    const band = new THREE.Shape();
    band.absarc(AX, AY, 0.14, 22 * DEG, 72 * DEG, false);
    band.absarc(AX, AY, 0.1, 72 * DEG, 22 * DEG, true);
    band.closePath();
    band.holes.push(slotAt(AX, AY, K.ARM, 0.011, K.PSI_B, K.PSI_A));
    // 띠의 22° 끝에서 아래로 내린 기둥 + 아래 가로대 + 바퀴 축 고리와 아래 살(기어가 맞물리는 자리를 가리지 않게 — 제작 결과)
    const c22 = Math.cos(22 * DEG);
    const s22 = Math.sin(22 * DEG);
    const down = shapeFrom([
      [AX + 0.1 * c22, AY + 0.1 * s22],
      [AX + 0.14 * c22, AY + 0.14 * s22],
      [AX + 0.14 * c22, 0.04],
      [AX + 0.1 * c22, 0.04]
    ]);
    const bottom = shapeFrom([
      [AX - 0.02, 0.04],
      [AX + 0.14 * c22, 0.04],
      [AX + 0.14 * c22, 0.07],
      [AX - 0.02, 0.07]
    ]);
    const hub = new THREE.Shape();
    hub.absarc(AX, AY, 0.035, 0, TAU, false);
    hub.holes.push(holeAt(AX, AY, 0.02));
    const spoke = shapeFrom([
      [AX - 0.01, 0.06],
      [AX + 0.01, 0.06],
      [AX + 0.01, AY - 0.033],
      [AX - 0.01, AY - 0.033]
    ]);
    // 심대 끝을 무는 판(판 윗변까지 기둥)
    const disc = new THREE.Shape();
    disc.absarc(PX, PY, 0.03, 0, TAU, false);
    const col = shapeFrom([
      [PX - 0.02, PY],
      [PX + 0.02, PY],
      [PX + 0.02, 0.56],
      [PX - 0.02, 0.56]
    ]);
    return named(
      mesh(merge([band, down, bottom, hub, spoke, disc, col].map((s) => slab(s, 0.065, 0.075))), matPlateD),
      'slotPlate'
    );
  })();
  car.add(slotPlate);
  // 2단계에 뒤판 대신 남기는 띠: 심대를 무는 고리 + 판 위 귀퉁이(−.47, .56)로 비스듬히 올라가는 띠(검증에서 가로대를 바꿈 —
  // 가로대는 태엽 가운데를 좌우로 가렸다. 비스듬한 띠는 한쪽만, 북 걸이(90°)와도 35° 떨어져 지난다)
  const backStrap = (() => {
    const ex = -0.47;
    const ey = 0.56;
    const L = Math.hypot(ex - PX, ey - PY);
    const ux = (ex - PX) / L;
    const uy = (ey - PY) / L;
    const hw = 0.025;
    const t0 = 0.034; // 심대 구멍(.025) 밖, 고리(.04) 안에서 시작
    const band = new THREE.Shape();
    const a0: K.V2 = [PX + ux * t0 + uy * hw, PY + uy * t0 - ux * hw]; // +x 쪽 가장자리 → 판 윗변(y .56)에서 끝
    const a1: K.V2 = [PX + ux * t0 - uy * hw, PY + uy * t0 + ux * hw]; // −x 쪽 가장자리 → 판 뒷변(x −.47)에서 끝
    const tT = (ey - a0[1]) / uy;
    const tB = (ex - a1[0]) / ux;
    band.moveTo(a0[0], a0[1]);
    band.lineTo(a0[0] + ux * tT, a0[1] + uy * tT);
    band.lineTo(ex, ey);
    band.lineTo(a1[0] + ux * tB, a1[1] + uy * tB);
    band.lineTo(a1[0], a1[1]);
    band.closePath();
    const ring = new THREE.Shape();
    ring.absarc(PX, PY, 0.04, 0, TAU, false);
    ring.holes.push(holeAt(PX, PY, 0.02499));
    return named(mesh(merge([slab(band, -0.15, -0.14), slab(ring, -0.15, -0.14, 40)]), matPlateD), 'backStrap');
  })();
  car.add(backStrap);

  // 흔들 팔(뒷축 둘레) + 핀
  const armG = named(new THREE.Group(), 'swingArmG');
  armG.position.set(AX, AY, 0);
  car.add(armG);
  {
    const ring = new THREE.Shape();
    ring.absarc(0, 0, 0.035, 0, TAU, false);
    ring.holes.push(holeAt(0, 0, 0.02));
    const bar = shapeFrom([
      [0.03, -0.02],
      [K.ARM, -0.02],
      [K.ARM, 0.02],
      [0.03, 0.02]
    ]);
    const boss = new THREE.Shape();
    boss.absarc(K.ARM, 0, 0.02, 0, TAU, false);
    boss.holes.push(holeAt(K.ARM, 0, 0.01));
    armG.add(named(mesh(merge([slab(ring, 0.058, 0.064), slab(bar, 0.058, 0.064), slab(boss, 0.058, 0.064)]), matArm), 'swingArm'));
    armG.add(named(mesh(cylGeo('z', 0.01, 0.03, 0.075, K.ARM, 0, 16), matSteel), 'swingPin'));
  }
  // 흔들 기어(돌지 않는 받침 wHold 에 둔다 — 지시선 끝이 함께 돌지 않게)
  const wHold = named(new THREE.Group(), 'wHold');
  car.add(wHold);
  const W = named(mesh(gearGeo(10, 0.01, 0.03, 0.055), matW), 'W');
  wHold.add(W);
  tipMesh('wTip', wHold, 0.0, 0.035, 0.055);

  // 태엽 북 기어 + 속 빈 축, 태엽 북, 심대
  const psG = named(new THREE.Group(), 'psG');
  psG.position.set(PX, PY, 0);
  car.add(psG);
  psG.add(named(mesh(merge([gearGeo(10, 0.025, 0.0, 0.055), ringZ(0.025, 0.035, -0.02, 0.0)]), matPs), 'Ps'));
  const drumG = named(new THREE.Group(), 'drumG');
  drumG.position.set(PX, PY, 0);
  car.add(drumG);
  {
    const prof: [number, number][] = [
      [0.025, -0.03],
      [0.118, -0.03],
      [0.118, -0.13],
      [0.13, -0.13],
      [0.13, -0.02],
      [0.025, -0.02],
      [0.025, -0.03]
    ];
    const cup = lathe(prof, 64);
    cup.rotateX(Math.PI / 2); // 축 y → z
    const hook = boxGeo(-0.009, 0.009, 0.108, 0.1185, -0.12, -0.04);
    drumG.add(named(mesh(merge([cup, hook]), matDrum), 'drum'));
  }
  car.add(named(mesh(cylGeo('z', 0.025, -0.155, 0.065, PX, PY, 24), matSteel), 'arbor'));

  // 사이 기어, 달리는 길 기어(한 몸), 짧은 핀
  const iG = named(new THREE.Group(), 'iG');
  iG.position.set(K.IC[0], K.IC[1], 0);
  car.add(iG);
  iG.add(named(mesh(gearGeo(20, 0.012, 0.0, 0.025), matI), 'I'));
  const cG = named(new THREE.Group(), 'cG');
  cG.position.set(K.CC[0], K.CC[1], 0);
  car.add(cG);
  cG.add(named(mesh(merge([gearGeo(10, 0.012, 0.0, 0.025), ringZ(0.012, 0.03, 0.025, 0.03, 24)]), matCs), 'Cs'));
  cG.add(named(mesh(gearGeo(20, 0.012, 0.03, 0.055), matCb), 'Cb'));
  car.add(named(mesh(merge([cylGeo('z', 0.012, -0.005, 0.028, K.IC[0], K.IC[1], 16), cylGeo('z', 0.012, -0.005, 0.065, K.CC[0], K.CC[1], 16)]), matSteel), 'gearPins'));

  // 태엽: 미리 만든 버퍼(u 400칸, 칸마다 꼭짓점 8 개 — 바깥·안·두 옆면)
  const NU = 400;
  const sprPos = new Float32Array((NU + 1) * 8 * 3);
  const sprNrm = new Float32Array((NU + 1) * 8 * 3);
  const sprGeo = new THREE.BufferGeometry();
  sprGeo.setAttribute('position', new THREE.BufferAttribute(sprPos, 3));
  sprGeo.setAttribute('normal', new THREE.BufferAttribute(sprNrm, 3));
  {
    const idx: number[] = [];
    for (let i = 0; i < NU; i++) {
      for (let f = 0; f < 4; f++) {
        const a = i * 8 + f * 2;
        const b = (i + 1) * 8 + f * 2;
        idx.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
    sprGeo.setIndex(idx);
  }
  const spring = named(mesh(sprGeo, matSpring), 'spring');
  spring.position.set(PX, PY, 0);
  spring.frustumCulled = false;
  car.add(spring);
  let sprTheta = -1;
  const setSpring = (th: number): void => {
    if (Math.abs(th - sprTheta) < 1e-5) return;
    sprTheta = th;
    const { p, a } = K.springParams(th);
    const ht = 0.003;
    const z0 = -0.12;
    const z1 = -0.04;
    for (let i = 0; i <= NU; i++) {
      const u = i / NU;
      const [r, ang] = K.springPoint(u, th, p, a);
      const [r2, ang2] = K.springPoint(Math.min(1, u + 0.001), th, p, a);
      const [r1, ang1] = K.springPoint(Math.max(0, u - 0.001), th, p, a);
      const tx = r2 * Math.cos(ang2) - r1 * Math.cos(ang1);
      const ty = r2 * Math.sin(ang2) - r1 * Math.sin(ang1);
      const tl = Math.hypot(tx, ty) || 1;
      // 바깥쪽 법선(진행 방향의 오른쪽이 바깥: 반시계로 감기므로)
      const nx = ty / tl;
      const ny = -tx / tl;
      const cx = r * Math.cos(ang);
      const cy = r * Math.sin(ang);
      const ox = cx + nx * ht;
      const oy = cy + ny * ht;
      const ix = cx - nx * ht;
      const iy = cy - ny * ht;
      const base = i * 24;
      const put = (k: number, x: number, y: number, z: number, ax: number, ay: number, az: number): void => {
        sprPos[base + k * 3] = x;
        sprPos[base + k * 3 + 1] = y;
        sprPos[base + k * 3 + 2] = z;
        sprNrm[base + k * 3] = ax;
        sprNrm[base + k * 3 + 1] = ay;
        sprNrm[base + k * 3 + 2] = az;
      };
      put(0, ox, oy, z0, nx, ny, 0); // 바깥 면
      put(1, ox, oy, z1, nx, ny, 0);
      put(2, ix, iy, z1, -nx, -ny, 0); // 안 면
      put(3, ix, iy, z0, -nx, -ny, 0);
      put(4, ox, oy, z1, 0, 0, 1); // 앞 옆면
      put(5, ix, iy, z1, 0, 0, 1);
      put(6, ix, iy, z0, 0, 0, -1); // 뒤 옆면
      put(7, ox, oy, z0, 0, 0, -1);
    }
    sprGeo.getAttribute('position').needsUpdate = true;
    sprGeo.getAttribute('normal').needsUpdate = true;
    sprGeo.computeBoundingSphere();
  };

  // ───────────── 화살표 ─────────────
  const hand = makeArrow('handArrow', HAND);
  car.add(hand.grp);
  const unwind = curvedArrow('springArrow', GRN, 0.16, false);
  const windA = curvedArrow('windArrow', GREY, 0.16, true);
  car.add(unwind, windA);
  for (const a of [unwind, windA]) a.position.set(PX, PY, -0.17);
  const unwindTip: K.V2 = [PX + 0.16 * Math.cos(50 * DEG), PY + 0.16 * Math.sin(50 * DEG)];
  const windTip: K.V2 = [PX + 0.16 * Math.cos(150 * DEG), PY + 0.16 * Math.sin(150 * DEG)];

  // ───────────── 지시선 자리 ─────────────
  tipMesh('roofTip', car, 0.0, 0.76, 0.1);
  tipMesh('rearWheelTip', car, -0.3, 0.16, 0.366);
  tipMesh('gaTip', car, -0.3, 0.1, 0.055);
  tipMesh('psTip', car, -0.36, 0.41, 0.055);
  tipMesh('cbTip', car, 0.06, 0.22, 0.055);
  tipMesh('slotTip', car, AX + 0.136 * Math.cos(50 * DEG), AY + 0.136 * Math.sin(50 * DEG), 0.075);
  tipMesh('springTip', car, -0.21, 0.36, -0.12);
  tipMesh('drumTip', car, PX + 0.125 * Math.cos(150 * DEG), PY + 0.125 * Math.sin(150 * DEG), -0.13);
  tipMesh('arborTip', car, PX, PY, -0.155);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    k: number;
    pos: [number, number, number];
    target: string | null;
    dyn?: 'pull' | 'push' | 'liftHand' | 'unwind' | 'wind';
    world?: boolean;
  }
  const TAGS: TagDef[] = [
    // 0단계: 차가 당긴 자리(화면 왼쪽 끝)까지 가도 잘리지 않게 이름표를 차 위·옆면 앞에 둔다(검증)
    { stage: 0, text: '장난감 차', k: 0.62, pos: [0.4, 1.02, 0.35], target: 'roofTip' },
    { stage: 0, text: '뒷바퀴', k: 0.58, pos: [-0.2, 0.43, 0.45], target: 'rearWheelTip' },
    { stage: 0, text: '당길 자리', k: 0.52, pos: [0, 0.45, 0.55], target: 'pullTip', dyn: 'pull', world: true },
    { stage: 0, text: '손이 미는 힘', k: 0.52, pos: [0, 0, 0], target: null, dyn: 'push' },
    { stage: 0, text: '손이 드는 힘', k: 0.52, pos: [0, 0, 0], target: null, dyn: 'liftHand' },
    { stage: 1, text: '바퀴 기어', k: 0.48, pos: [-0.46, 0.06, 0.35], target: 'gaTip' },
    { stage: 1, text: '흔들 기어', k: 0.48, pos: [0.02, 0.05, 0.4], target: 'wTip' },
    { stage: 1, text: '태엽 북 기어(감는 길)', k: 0.46, pos: [-0.24, 0.645, 0.35], target: 'psTip' },
    { stage: 1, text: '달리는 길 기어', k: 0.46, pos: [0.06, 0.5, 0.35], target: 'cbTip' },
    { stage: 1, text: '흔들 팔과 홈', k: 0.44, pos: [-0.4, 0.26, 0.4], target: 'slotTip' },
    { stage: 2, text: '태엽', k: 0.48, pos: [-0.04, 0.3, -0.3], target: 'springTip' },
    { stage: 2, text: '태엽 북', k: 0.46, pos: [-0.62, 0.22, -0.3], target: 'drumTip' },
    { stage: 2, text: '심대(고정)', k: 0.44, pos: [-0.22, 0.1, -0.3], target: 'arborTip' },
    { stage: 2, text: '태엽이 푸는 쪽', k: 0.44, pos: [unwindTip[0] + 0.06, unwindTip[1] + 0.13, -0.17], target: null, dyn: 'unwind' },
    { stage: 2, text: '태엽이 감기는 쪽', k: 0.44, pos: [windTip[0] - 0.06, windTip[1] + 0.15, -0.17], target: null, dyn: 'wind' }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    (def.world === true ? g : car).add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const sched = new K.Schedule();
  let ctlK = K.K_AUTO;
  let manual = false;
  let everUpd = false;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 뒤 250ms 가 지나면 정지로 본다
  const stopped = (): boolean => !everUpd || lastSpeed === 0 || performance.now() - lastUpd > 250;
  const fp: [number, number, number] = [K.X0, 0, 0];
  const ga = K.gearAngles(0, K.PSI_B, 0);
  const cur = { n: 0, c: 0, k: K.K_AUTO, d: K.dOf(K.K_AUTO), pose: K.poseAt(0, K.dOf(K.K_AUTO)), markK: K.K_AUTO };

  const apply = (): void => {
    const n = Math.floor(tm / K.T);
    const c = tm - n * K.T;
    const k = sched.k(n);
    const d = K.dOf(k);
    const p = K.poseAt(c, d);
    cur.n = n;
    cur.c = c;
    cur.k = k;
    cur.d = d;
    cur.pose = p;
    cur.markK = c < 3.15 ? k : sched.k(n + 1);

    car.position.set(p.x, 0.18 + p.lift, 0);
    const phi = K.wheelAngle(sched.phi(n), p.xg);
    K.gearAngles(phi, p.psi, p.theta, ga);
    rearG.rotation.z = ga.ga;
    frontG.rotation.z = ga.ga;
    armG.rotation.z = p.psi;
    wHold.position.set(ga.wc[0], ga.wc[1], 0);
    W.rotation.z = ga.w;
    psG.rotation.z = ga.ps;
    // 흔들 기어가 옮겨 가는 동안은 짐 없는 북 기어 길이 이에 밀려 조금 돈다(ga.th = Θ + δ, k148 swingDelta)
    drumG.rotation.z = ga.th;
    iG.rotation.z = ga.i;
    cG.rotation.z = ga.cs;
    setSpring(ga.th);

    // 쓰는 길 빛내기
    const winding = p.psi >= K.PSI_A - 1e-9;
    const running = p.phase === 'run' && p.psi <= K.PSI_B + 1e-9 && p.theta > 1e-4;
    const E = 0.35;
    matW.emissiveIntensity = winding || running ? E : 0;
    matPs.emissiveIntensity = winding || running ? E : 0;
    matI.emissiveIntensity = running ? E : 0;
    matCs.emissiveIntensity = running ? E : 0;
    matCb.emissiveIntensity = running ? E : 0;

    // 단계별 보이기
    shellG.visible = stage === 0;
    frontPlate.visible = stage !== 1;
    frontPlate.material = stage === 2 ? matPlateGhost : matPlate;
    midPlate.material = stage === 2 ? matPlateGhost : matPlate;
    slotPlate.visible = stage === 1;
    backPlate.visible = stage !== 2;
    backStrap.visible = stage === 2;
    for (const o of nearR) o.visible = stage !== 1;
    for (const o of nearL) o.visible = stage !== 2;

    // 손 화살표: 0단계는 지붕 위, 속 보기 단계는 기어 상자 뒤쪽 높이(화면 안에 들게)
    hand.grp.visible = p.hand !== 0;
    const hx = stage === 0 ? 0.1 : -0.47; // 속 보기 단계: 꼬리가 기어 상자 판의 뒤 모서리에 닿게(판은 몸통에 붙어 있다)
    const hy = stage === 0 ? 0.84 : 0.5;
    if (p.hand === 1) {
      hand.grp.position.set(hx, hy, 0);
      hand.grp.rotation.z = Math.PI;
      setArrowLen(hand, stage === 0 ? 0.35 : 0.25);
    } else if (p.hand === 2) {
      hand.grp.position.set(hx - 0.15, hy - 0.04, 0);
      hand.grp.rotation.z = Math.PI / 2;
      setArrowLen(hand, stage === 0 ? 0.3 : 0.22);
    } else if (p.hand === 3) {
      hand.grp.position.set(hx, hy + 0.02, 0);
      hand.grp.rotation.z = Math.PI;
      setArrowLen(hand, stage === 0 ? 0.3 : 0.22);
    } else if (p.hand === 4) {
      hand.grp.position.set(hx - 0.15, hy + (stage === 0 ? 0.26 : 0.18), 0);
      hand.grp.rotation.z = -Math.PI / 2;
      setArrowLen(hand, stage === 0 ? 0.3 : 0.22);
    }
    // 태엽 화살표(태엽 단계)
    const showUnwind = stage === 2 && running;
    const showWind = stage === 2 && winding && p.phase !== 'release' && (p.phase === 'push' ? p.theta > 1e-4 : true);
    unwind.visible = showUnwind;
    windA.visible = showWind && p.phase === 'push';

    // 당길 자리
    const mx = K.X0 - K.dOf(cur.markK);
    pullMark.position.x = mx;
    pullTip.position.x = mx;

    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (def.dyn === 'pull') w.position.set(mx, 0.3, 0.85);
      else if (def.dyn === 'push') {
        w.position.set(-0.3, 0.98, 0);
        vis = vis && p.hand === 1;
      } else if (def.dyn === 'liftHand') {
        // 옮길 때(가로 화살표)는 화살표 바로 위, 들고 내릴 때(세로 화살표)는 화살표 왼쪽
        if (p.hand === 3) w.position.set(stage === 0 ? -0.25 : -0.58, stage === 0 ? 1.0 : 0.64, 0);
        else w.position.set(stage === 0 ? -0.42 : -0.95, stage === 0 ? 0.98 : 0.6, 0);
        vis = vis && (p.hand === 2 || p.hand === 3 || p.hand === 4);
      } else if (def.dyn === 'unwind') vis = vis && showUnwind;
      else if (def.dyn === 'wind') vis = vis && windA.visible;
      w.visible = vis;
    }

    fp[0] = p.x;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  /** k 를 언제부터 쓸지: 기다릴 때(c < .5)·정지 중 놓기 전(c < 3.15)이면 이번 고리, 그 밖은 다음 고리 */
  const schedule = (k: number): void => {
    const n = Math.floor(tm / K.T);
    const c = tm - n * K.T;
    if (c < 0.5 || (stopped() && c < 3.15)) sched.set(k, n);
    else sched.set(k, n + 1);
  };
  let settleT0 = 0;
  let settleBusy = false;
  const settle = (): void => {
    const n = Math.floor(tm / K.T);
    const c = tm - n * K.T;
    const pending = c < 3.15 && sched.k(n) !== ctlK;
    if (!pending) {
      settleBusy = false;
      return;
    }
    if (stopped()) {
      // 조작한 직후(또는 0.25초 안)에 정지했으면 이번 당김에 바로 쓴다
      sched.set(ctlK, n);
      settleBusy = false;
      apply();
      return;
    }
    if (performance.now() - settleT0 < 1200) setTimeout(settle, 300);
    else settleBusy = false;
  };
  const armSettle = (): void => {
    settleT0 = performance.now();
    if (settleBusy) return;
    settleBusy = true;
    setTimeout(settle, 280);
  };

  const setControl = (id: string, v: number): void => {
    if (id !== 'pull') return;
    ctlK = Math.round(K.clamp(v, K.K_MIN, K.K_MAX));
    manual = true;
    schedule(ctlK);
    if (!stopped()) armSettle();
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const phaseText: Record<K.Phase, string> = {
    wait: '기다림',
    push: '손이 뒤로 밂',
    hold: '손이 붙잡음',
    release: '손을 놓음',
    run: '달림',
    stop: '멈춤',
    lift: '손이 들어 올림',
    carry: '손이 들어 옮김',
    lower: '손이 내려놓음'
  };
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const p = cur.pose;
    const d = cur.d;
    out.push({ label: '당긴 거리', value: `${d.toFixed(2)} (${cur.k}단계)` });
    out.push({ label: '태엽이 감긴 양', value: `${(p.theta / TAU).toFixed(2)}바퀴 (이번 최대 ${(p.thetaW / TAU).toFixed(2)}바퀴)` });
    out.push({ label: '달린 거리', value: `${(2 * (d - K.EPS)).toFixed(2)} (당긴 거리의 ${((2 * (d - K.EPS)) / d).toFixed(1)}배)` });
    let path = '쉼(흔들 기어는 달리는 길 쪽)';
    if (p.psi >= K.PSI_A - 1e-9) path = '감는 길 (바퀴 1바퀴 = 태엽 1바퀴)';
    else if (p.psi > K.PSI_B + 1e-9) path = '옮기는 중 (힘이 아직 어느 길로도 가지 않아요)';
    else if (p.phase === 'run') path = '달리는 길 (태엽 1바퀴 = 바퀴 2바퀴)';
    out.push({ label: '쓰는 기어 길', value: path });
    out.push({ label: '지금', value: phaseText[p.phase] });
    if (ctlK !== cur.k && cur.c >= 0.5) out.push({ label: '다음 당김', value: `${ctlK}단계 (차가 처음 자리에서 기다릴 때부터 써요)` });
    const principle = [
      '뒤로 밀 때 한 손의 일이 태엽에 에너지로 모여요. 놓으면 그 에너지로 바퀴가 앞으로 돌아요.',
      '흔들 기어는 바퀴 기어가 도는 쪽을 따라 그 둘레를 돌아요. 바퀴가 거꾸로 돌면 감는 길에, 앞으로 돌면 달리는 길에 물려요.',
      '감을수록 태엽이 안쪽으로 조여지며 에너지가 모여요. 다 풀리면 차가 멈춰요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '색', value: '보라 화살표는 손의 힘이에요. 빛나는 기어가 지금 힘을 옮기는 길이에요. 초록 굽은 화살표는 태엽이 푸는 쪽, 회색은 감기는 쪽이에요.' });
    out.push({ label: '메모', value: '손바닥만 한 차(길이 약 10cm)를 크게 그렸어요. 기어를 크게, 잇수를 적게 그렸어요. 두 길의 비율 1:2 는 모형 값이고 제품마다 달라요.' });
    out.push({ label: '메모', value: '흔들 기어에는 작은 마찰 용수철이 있어 흔들 팔을 바퀴 기어가 도는 쪽으로 끌고 가요. 이 용수철과 다 감기면 미끄러지는 장치, 바퀴 고무는 그리지 않았어요. 바퀴는 미끄러지지 않는다고 보았어요. 다 달리면 손이 차를 들어 처음 자리에 돌려놓아요.' });
    if (stage === 1) out.push({ label: '메모', value: '기어가 보이게 차 몸통, 앞 판, 이쪽 바퀴 둘을 치웠어요(실제로는 축 끝에 붙어 함께 돌아요). 앞 판은 흔들 팔의 핀이 지나는 홈 둘레와 심대를 무는 부분만 남겼어요. 흔들 기어가 옮겨 가는 동안은 짐이 없는 쪽 기어가 이에 밀려 살짝 돌아요.' });
    if (stage === 2) out.push({ label: '메모', value: '뒤에서 본 그림이라 기어와 태엽이 앞에서와 반대로 도는 것처럼 보여요. 태엽이 보이게 몸통, 뒤 판, 이쪽 바퀴 둘을 치우고, 심대를 붙드는 비스듬한 띠만 남겼어요.' });
    return out;
  };

  // ───────────── 소리 ─────────────
  const tone = new MdTone('brass');
  let prevPsi = K.PSI_B;
  const snd = (dt: number, speed: number): void => {
    const p = cur.pose;
    const play = speed > 0 && dt > 0 && dt * speed < 0.5;
    if (play) {
      const v = Math.abs(p.v);
      if (p.phase === 'run') tone.set(80 + 300 * v, 0.3 * Math.min(1, v / 0.6));
      else if (p.phase === 'push') tone.set(60 + 200 * v, 0.15 * Math.min(1, v / 0.3));
      if (prevPsi < K.PSI_A - 1e-9 && p.psi >= K.PSI_A - 1e-9) mdPluck(900, 0.15);
      if (prevPsi > K.PSI_B + 1e-9 && p.psi <= K.PSI_B + 1e-9) mdPluck(900, 0.15);
    }
    prevPsi = p.psi;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '당겼다 놓기', hint: '차를 뒤로 밀면 태엽이 감기고, 놓으면 태엽이 풀리며 달려요. 당긴 거리와 달린 거리를 비교해 보세요.', view: VIEW0 },
      { id: 'gears', label: '두 기어 길', hint: '감을 때는 초록 흔들 기어가 파란 북 기어에, 달릴 때는 주황 큰 기어에 물려요. 빛나는 기어가 지금 쓰는 길이에요.', view: { pos: [-0.07, 0.64, 1.0], target: [-0.17, 0.47, 0] } },
      { id: 'spring', label: '태엽', hint: '태엽은 감기면 안쪽으로 조여지고, 풀리면 바깥으로 넓어져요. 뒤에서 보아서 앞에서와 반대로 도는 것처럼 보여요.', view: { pos: [-0.62, 0.66, -0.86], target: [-0.31, 0.52, -0.08] } }
    ],
    setStage,
    hasSound: true,
    followPoint: () => (stage === 0 ? null : fp),
    controls: [{ id: 'pull', label: '당김 거리(단계)', min: K.K_MIN, max: K.K_MAX, step: 1, value: K.K_AUTO, unit: '단계' }],
    presets: [
      { label: '짧게', values: { pull: 2 } },
      { label: '가운데', values: { pull: 4 } },
      { label: '길게', values: { pull: 6 } }
    ],
    setControl,
    resetControls(): void {
      ctlK = K.K_AUTO;
      manual = false;
      schedule(ctlK);
      if (!stopped()) armSettle();
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      everUpd = true;
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
      snd(dt, speed);
    },
    view: VIEW0,
    dispose(): void {
      tone.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
