// 128 케이블카의 줄 집게 — 줄은 늘 같은 빠르기로 돈다. 차는 집게의 용수철이 닫는 두 턱으로 줄을 물고 가다가, 역에서는 여는 레일이 누름 바퀴를 눌러
// 턱을 열어 줄을 놓고, 역의 레일에 올라 타이어에 밀려 느리게 간다. 나갈 때는 줄과 같은 빠르기가 된 뒤 레일이 끝나 용수철이 턱을 닫는다.
// 설계표 docs/modern100-sheets/128.md · 식은 kit/k128.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초).
// 좌표: 줄 z 0·y 2.50, x 가 줄이 가는 쪽. 차 묶음(carG)은 줄 높이에 원점을 두고 들림 L 만큼 오른다(차 전체를 집게 가운데에서 키워 나타낸다).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, permuteXYZtoZXY, rboxMesh } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k128';
import { mdPluck } from '../sound';

const DEG = K.DEG;
const PINK = 0xd14fa0;
const ORANGE = 0xf08c1e;
const DARK = 0x27313a;
const YELLOW = 0xe8c25a;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 모양 점들 (z, y) 를 x0 ~ x1 로 늘인 입체 */
function prismX(pts: V2[], x0: number, x1: number): THREE.BufferGeometry {
  const g = extrude(shapeFrom(pts.map(([z, y]): V2 => [y, z])), x1 - x0, 0, 24);
  permuteXYZtoZXY(g);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 막대(양끝 둥근) (z, y) 두 점, 반폭 w 를 x0 ~ x1 로 늘인 입체 */
function barX(z0: number, y0: number, z1: number, y1: number, w: number, x0: number, x1: number): THREE.BufferGeometry {
  const g = extrude(stadiumShape(y0, z0, y1, z1, w), x1 - x0, 0, 24);
  permuteXYZtoZXY(g);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 중심 (zc, yc) 둘레의 호 점들 */
function arcZY(zc: number, yc: number, r: number, a0: number, a1: number, n: number): V2[] {
  const out: V2[] = [];
  for (let k = 0; k <= n; k++) {
    const a = (a0 + ((a1 - a0) * k) / n) * DEG;
    out.push([zc + r * Math.cos(a), yc + r * Math.sin(a)]);
  }
  return out;
}

interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.01, 0.01, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.03, 0.07, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.035, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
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
  setArrowLen({ bar, head }, 0.2);
  return { grp, bar, head };
}

function setArrowLen(a: { bar: THREE.Mesh; head: THREE.Mesh }, len: number): void {
  const l = Math.max(0.01, len - 0.07);
  a.bar.scale.x = l;
  a.head.position.x = l;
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
  parent.add(m);
  return m;
}

/** 역의 레일 윗면 점(x, 윗면 높이) — 설계표의 yR(x) 와 같은 꺾인 선 */
const RAIL_TOP: V2[] = [
  [-1.3, 2.71],
  [-0.95, 2.71],
  [-0.8, 2.74],
  [0.8, 2.74],
  [0.95, 2.71],
  [1.3, 2.71]
];
const railTopAt = (x: number): number => K.yR(x) ?? 2.71;
/** 여는 레일의 아랫면: 누름 바퀴 윗면과 늘 같은 높이 2.71 + L(x) − d(x) */
const openUnder = (x: number): number => 2.71 + K.liftOf(x) - K.pressOf(x);

interface TagDef {
  stages: number[];
  text: string;
  k: number;
  /** 'car' = 차를 따라가는 묶음(차 좌표: x 는 차 가운데 기준, y 는 세계 높이 − 들림), 'world' = 세계 */
  space: 'car' | 'world';
  pos: () => [number, number, number] | null;
  tip: THREE.Object3D | null;
  still?: boolean;
}

export default function buildD128(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.0));

  // ───────────── 재질 ─────────────
  const matSheave = paint(0x8fa2af, { metalness: 0.5, roughness: 0.4 });
  const matRope = paint(0x8a8f94, { metalness: 0.7, roughness: 0.35 });
  const matMark = paint(0xb75c1b);
  const matFrame = paint(0xb8c5ce, { metalness: 0.3 });
  const matRail = paint(0x9aa3ad, { metalness: 0.3 });
  const matOpen = paint(YELLOW);
  const matTire = paint(0x2b2b2b, { metalness: 0, roughness: 0.85 });
  const matHub = paint(0x9aa3ad, { metalness: 0.5 });
  const matGrip = paint(0x4d5a64, { metalness: 0.3 });
  const matMove = paint(ORANGE);
  const matDark = paint(DARK);
  const matHanger = paint(0x8fa2af, { metalness: 0.4 });
  const matCabin = paint(0x2a9d8f);
  const matWin = paint(0x33414d, { roughness: 0.25 });

  // ───────────── 줄과 줄 받침 바퀴 ─────────────
  g.add(named(mesh(cylGeo('x', K.ROPE_R, -2.15, 2.15, K.ROPE_Y, 0, 24), matRope), 'rope'));
  const markGeo = cylGeo('x', 0.036, -0.015, 0.015, 0, 0, 24);
  const marks: THREE.Mesh[] = [];
  for (let i = 0; i < K.MARK_N; i++) {
    const m = named(mesh(markGeo, matMark), 'ropeMark' + i);
    m.castShadow = false;
    m.receiveShadow = false;
    g.add(m);
    marks.push(m);
  }
  {
    // 받침 바퀴: 홈 바닥이 줄 아랫면(2.465)에 닿는다(줄과 같은 중심의 둥근 홈)
    const prof: V2[] = [[0, -0.03]];
    const rAt = (z: number): number => 0.135 - Math.sqrt(0.0355 * 0.0355 - z * z);
    for (let k = 0; k <= 12; k++) {
      const z = -0.03 + (0.06 * k) / 12;
      prof.push([rAt(z), z]);
    }
    prof.push([0, 0.03]);
    const wheels: THREE.BufferGeometry[] = [];
    const parts: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      const w = lathe(prof, 64);
      w.rotateX(Math.PI / 2);
      w.translate(sx * 2.05, 2.365, 0);
      wheels.push(w);
      // 축은 바퀴 앞면(z .03)과 같은 자리에 끝나지 않게 .01 묻는다
      parts.push(merge([cylGeo('y', 0.05, 0.18, 2.42, sx * 2.05, 0.6, 24), cylGeo('z', 0.035, 0.02, 0.6, sx * 2.05, 2.365, 20)]));
    }
    g.add(named(mesh(merge(wheels), matSheave), 'ropeSheaves'));
    for (const pg of parts) g.add(named(mesh(pg, matSheave), 'sheaveSupport'));
  }

  // ───────────── 역의 틀 ─────────────
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(named(mesh(cylGeo('y', 0.05, 0.18, 3.05, sx * 1.35, sz * 0.75, 24), matFrame), 'stationPillar'));
    for (const sz of [-1, 1]) parts.push(boxGeo(-1.4, 1.4, 3.05, 3.1, sz * 0.75 - 0.05, sz * 0.75 + 0.05));
    for (const sx of [-1, 1]) parts.push(boxGeo(sx * 1.35 - 0.05, sx * 1.35 + 0.05, 3.05, 3.1, -0.8, 0.8));
    for (const x of [-1.0, -0.5, 0, 0.5, 1.0]) parts.push(boxGeo(x - 0.03, x + 0.03, 3.05, 3.1, -0.76, 0.76));
    g.add(named(mesh(merge(parts), matFrame), 'stationFrame'));
  }

  // 역의 레일(달리는 바퀴가 올라탄다): z 0.17~0.23, 높이 .08
  {
    const top = RAIL_TOP;
    const pts: V2[] = [...top, ...top.map(([x, y]): V2 => [x, y - 0.08]).reverse()];
    const geo = extrude(shapeFrom(pts), 0.06, 0, 4);
    geo.translate(0, 0, 0.2);
    // 매단 막대는 x ±1.0 의 둘만 둔다(검증에서 고침) — x ±0.5 에도 두면 레일 앞(z .275)에서 타이어 밑을 지나는 마찰판을 가린다
    const rods: THREE.BufferGeometry[] = [geo];
    for (const x of [-1.0, 1.0]) {
      const yt = railTopAt(x);
      rods.push(cylGeo('y', 0.015, yt - 0.07, 3.052, x, 0.275, 12));
      rods.push(boxGeo(x - 0.02, x + 0.02, yt - 0.08, yt - 0.05, 0.225, 0.29));
    }
    g.add(named(mesh(merge(rods), matRail), 'stationRail'));
  }

  // 여는 레일(노랑): z −0.255~−0.195, 아랫면 u(x), 두께 .04
  {
    const N = 260;
    const lo: V2[] = [];
    const hi: V2[] = [];
    for (let k = 0; k <= N; k++) {
      const x = -1.3 + (2.6 * k) / N;
      lo.push([x, openUnder(x)]);
      hi.push([x, openUnder(x) + 0.04]);
    }
    const geo = extrude(shapeFrom([...lo, ...hi.reverse()]), 0.06, 0, 4);
    geo.translate(0, 0, -0.225);
    const parts: THREE.BufferGeometry[] = [geo];
    for (const x of [-1.0, -0.5, 0.5, 1.0]) parts.push(cylGeo('y', 0.015, openUnder(x) + 0.02, 3.052, x, -0.225, 12));
    g.add(named(mesh(merge(parts), matOpen), 'openRail'));
  }

  // ───────────── 밀어 주는 타이어 8개 ─────────────
  {
    // 타이어 축을 거는 두 보(타이어 위, z ±(.075~.085))는 가로 들보 아래에 붙고, 축 자리마다 가는 걸이가 내려온다
    const plates: THREE.BufferGeometry[] = [];
    for (const sz of [-1, 1]) {
      const za = sz > 0 ? 0.075 : -0.085;
      const zb = sz > 0 ? 0.085 : -0.075;
      plates.push(boxGeo(-0.8, 0.8, 2.97, 3.052, za, zb));
      for (let i = 0; i < 8; i++) plates.push(boxGeo(K.tireX(i) - 0.02, K.tireX(i) + 0.02, 2.862, 2.975, za, zb));
    }
    g.add(named(mesh(merge(plates), matFrame), 'tireRack'));
  }
  const tires: THREE.Group[] = [];
  {
    const pts: V2[] = [];
    for (let k = 0; k < K.TIRE_N; k++) {
      const a0 = (k * 360) / K.TIRE_N;
      const P = (r: number, a: number): V2 => [r * Math.cos(a * DEG), r * Math.sin(a * DEG)];
      pts.push(P(0.07, a0 + 1), P(0.07, a0 + 9), P(0.0635, a0 + 10), P(0.0635, a0 + 14));
    }
    const treadGeo = extrude(shapeFrom(pts), 0.1, 0, 4);
    const hubGeo = merge([cylGeo('z', 0.03, -0.053, 0.053, 0, 0, 20), cylGeo('z', 0.015, -0.08, 0.08, 0, 0, 12)]);
    for (let i = 0; i < 8; i++) {
      const tg = named(new THREE.Group(), `tire${i}`);
      tg.position.set(K.tireX(i), 2.88, 0);
      tg.add(named(mesh(treadGeo, matTire), 'tread'), named(mesh(hubGeo, matHub), 'hub'));
      g.add(tg);
      tires.push(tg);
    }
  }

  // ───────────── 차(집게 + 매달개 + 케이블카) ─────────────
  const carG = named(new THREE.Group(), 'car'); // position = (x_g, 2.50 + L, 0), scale = 나타남 크기
  const carIn = named(new THREE.Group(), 'carIn'); // 집게 로컬(세계 높이로 적은 좌표)로 쓰려고 −2.5 내림
  carIn.position.y = -K.ROPE_Y;
  carG.add(carIn);
  g.add(carG);

  // 집게 몸통 윗판 = 마찰판
  carIn.add(named(mesh(boxGeo(-0.15, 0.15, 2.72, 2.78, -0.12, 0.12), matGrip), 'gripTop'));
  // 고정 턱: 줄 둘레 90°~180° 를 감싸는 오목면(반지름 .035, 줄 가운데) — 가운데에 지레가 지나는 틈
  {
    const fj: V2[] = [[-0.1, 2.5], ...arcZY(0, 2.5, 0.035, 180, 90, 20), [0, 2.725], [-0.1, 2.725]];
    carIn.add(named(mesh(merge([prismX(fj, -0.15, -0.03), prismX(fj, 0.03, 0.15)]), matGrip), 'fixedJaw'));
  }
  // 턱 축 받침(두 귀)과 축
  carIn.add(named(mesh(merge([boxGeo(0.1, 0.15, 2.595, 2.725, 0.05, 0.1), boxGeo(-0.15, -0.1, 2.595, 2.725, 0.05, 0.1)]), matGrip), 'pivotBracket'));
  carIn.add(named(mesh(cylGeo('x', 0.012, -0.155, 0.155, K.PIV[1], K.PIV[0], 16), matDark), 'pivotPin'));
  // 용수철 받침(고정 턱 두 조각 사이를 잇는 판)
  carIn.add(named(mesh(boxGeo(-0.05, 0.05, 2.53, 2.55, -0.2, -0.095), matGrip), 'springSeat'));

  // 움직이는 턱·지레·누름 바퀴(한 몸): 턱 축 (z .075, y 2.62) 둘레로 돈다. 아래 좌표는 축 기준
  const jawG = named(new THREE.Group(), 'jawG');
  jawG.position.set(0, K.PIV[1], K.PIV[0]);
  carIn.add(jawG);
  const ZC = -K.PIV[0];
  const YC = K.ROPE_Y - K.PIV[1];
  {
    // 줄 둘레 −20°~50° 를 감싸는 오목 면(닫혔을 때 줄에 맞닿음)
    const sec: V2[] = [...arcZY(ZC, YC, 0.065, -20, 50, 24), ...arcZY(ZC, YC, 0.035, 50, -20, 24)];
    jawG.add(named(mesh(prismX(sec, -0.15, 0.15), matMove), 'movingJaw'));
    // 턱 → 축을 잇는 판(두께 .03), 축 쪽은 둥근 눈
    const a = (40 * DEG);
    jawG.add(named(mesh(barX(ZC + 0.05 * Math.cos(a), YC + 0.05 * Math.sin(a), 0, 0, 0.015, -0.095, 0.095), matMove), 'jawArm'));
    jawG.add(named(mesh(barX(0, 0, -0.3, 0.06, 0.015, -0.015, 0.015), matMove), 'lever'));
  }
  // 누름 바퀴: 축이 z 방향(레일을 따라 x 로 구른다). 지레 끝에 달려 늘 수평으로 있게 턱의 회전을 되돌린다
  const rollerG = named(new THREE.Group(), 'pressRollerG');
  rollerG.position.set(0, 0.06, -0.3);
  jawG.add(rollerG);
  const rollerSpin = named(new THREE.Group(), 'pressRollerSpin');
  rollerG.add(rollerSpin);
  {
    const parts: THREE.BufferGeometry[] = [cylGeo('z', 0.03, -0.025, 0.025, 0, 0, 28)];
    for (let k = 0; k < 3; k++) {
      for (const sz of [-1, 1]) {
        const b = boxGeo(-0.026, 0.026, -0.003, 0.003, sz > 0 ? 0.025 : -0.0275, sz > 0 ? 0.0275 : -0.025);
        b.rotateZ((k * 60 + 15) * DEG);
        parts.push(b);
      }
    }
    rollerSpin.add(named(mesh(merge(parts), matDark), 'pressRoller'));
  }
  // 집게 용수철(분홍): 받침 윗면(z −0.15, y 2.55)에서 위로, 윗끝은 지레 아랫면
  const spring = coilSpring('gripSpring', 4, 0.022, 0.005, PINK);
  spring.group.position.set(0, 2.55, -0.15);
  spring.group.rotation.z = Math.PI / 2;
  carIn.add(spring.group);
  const springEnd = spring.group.getObjectByName('gripSpringEnd') as THREE.Object3D;

  // 달리는 바퀴 둘
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const sx of [-0.1, 0.1]) {
      parts.push(cylGeo('z', 0.04, 0.17, 0.23, sx, 2.75, 28));
      parts.push(cylGeo('z', 0.012, 0.12, 0.235, sx, 2.75, 12));
    }
    carIn.add(named(mesh(merge(parts), matDark), 'runWheels'));
  }
  // 차 매달개: 줄을 비켜 −z 쪽(z −.08)으로 내려온다
  {
    const z0 = -0.11;
    const z1 = -0.05;
    const parts = [
      boxGeo(0.12, 0.425, 2.725, 2.775, z0, z1),
      boxGeo(0.375, 0.425, 2.095, 2.775, z0, z1),
      boxGeo(-0.03, 0.425, 2.095, 2.145, z0, z1),
      boxGeo(-0.03, 0.03, 2.045, 2.145, z0, z1)
    ];
    carIn.add(named(mesh(merge(parts), matHanger), 'hanger'));
  }
  // 케이블카 차
  carIn.add(rboxMesh(-0.3, 0.3, 1.3, 2.05, -0.28, 0.28, 0.08, matCabin, 'cabin', 0.004));
  {
    const wins = [
      boxGeo(-0.22, 0.22, 1.65, 1.95, 0.28, 0.285),
      boxGeo(-0.22, 0.22, 1.65, 1.95, -0.285, -0.28),
      boxGeo(0.3, 0.305, 1.65, 1.95, -0.2, 0.2),
      boxGeo(-0.305, -0.3, 1.65, 1.95, -0.2, 0.2)
    ];
    carIn.add(named(mesh(merge(wins), matWin), 'cabinWindows'));
  }

  // ───────────── 화살표 ─────────────
  const ropeA1 = makeArrow('ropeDir1', 0xffffff);
  const ropeA2 = makeArrow('ropeDir2', 0xffffff);
  ropeA1.grp.position.set(-1.6, 2.58, 0);
  ropeA2.grp.position.set(1.4, 2.58, 0);
  setArrowLen(ropeA1, 0.3);
  setArrowLen(ropeA2, 0.3);
  g.add(ropeA1.grp, ropeA2.grp);
  const springArrow = makeArrow('springForce', PINK);
  springArrow.grp.rotation.z = Math.PI / 2; // 위로
  const railArrow = makeArrow('railForce', DARK);
  railArrow.grp.rotation.z = -Math.PI / 2; // 아래로
  carIn.add(springArrow.grp, railArrow.grp);
  const tireArrow = makeArrow('tireForce', ORANGE);
  g.add(tireArrow.grp);

  // ───────────── 지시선 자리 ─────────────
  const tipRope0 = tipMesh('ropeTip0', g, -1.55, 2.535, 0);
  const tipGrip = tipMesh('gripTip', carIn, 0, 2.78, -0.1);
  const tipCabin = tipMesh('cabinTip', carIn, 0.3, 1.7, 0.12);
  const tipStRail = tipMesh('stationRailTip', g, 0.85, railTopAt(0.85) - 0.0, 0.23);
  const tipOpen = tipMesh('openRailTip', g, -0.95, openUnder(-0.95) + 0.02, -0.195);
  const tipTire4 = tipMesh('tireTip4', g, 0.1, 2.9, 0.054);
  const tipTire1 = tipMesh('tireTip1', g, -0.5, 2.9, 0.054);
  const tipMove = tipMesh('movingJawTip', jawG, 0.1, YC + 0.065 * Math.sin(15 * DEG), ZC + 0.065 * Math.cos(15 * DEG));
  const tipFixed = tipMesh('fixedJawTip', carIn, -0.15, 2.64, -0.05);
  const tipRoller = tipMesh('rollerTip', rollerSpin, 0, 0.0, 0.0285);
  const tipRopeCar = tipMesh('ropeCarTip', g, 0, K.ROPE_Y, K.ROPE_R);
  // 마찰판 앞면 가운데(두 달리는 바퀴 사이 — x ±.1 에 두면 바퀴가 앞을 가린다)
  const tipPlate = tipMesh('plateTip', carIn, 0, 2.775, 0.121);

  // ───────────── 이름표 ─────────────
  const carFollow = named(new THREE.Group(), 'carTags'); // position = (x_g, L, 0)
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(carFollow, tagRoot);
  let cur = K.poseAt(0);
  let stage = 0;
  const fp: [number, number, number] = [0, 0, 0];

  const TAGS: TagDef[] = [
    { stages: [0], text: '도는 줄', k: 0.64, space: 'world', pos: () => [-1.55, 2.95, 0.3], tip: tipRope0 },
    { stages: [0], text: '줄 집게', k: 0.62, space: 'car', pos: () => [-0.3, 3.2, 0.3], tip: tipGrip },
    { stages: [0], text: '케이블카 차', k: 0.64, space: 'car', pos: () => [0.55, 1.43, 0.4], tip: tipCabin },
    { stages: [0], text: '역의 레일', k: 0.6, space: 'world', pos: () => [0.85, 3.35, 0.6], tip: tipStRail },
    { stages: [0], text: '여는 레일', k: 0.6, space: 'world', pos: () => [-0.95, 3.35, -0.4], tip: tipOpen },
    { stages: [0], text: '밀어 주는 타이어', k: 0.6, space: 'world', pos: () => [0.2, 3.45, 0.3], tip: tipTire4, still: true },
    { stages: [1], text: '움직이는 턱', k: 0.16, space: 'car', pos: () => [-0.2, 2.4, 0.2], tip: tipMove },
    { stages: [1], text: '고정 턱', k: 0.16, space: 'car', pos: () => [-0.2, 2.78, 0.1], tip: tipFixed },
    { stages: [1], text: '집게 용수철', k: 0.16, space: 'car', pos: () => [-0.2, 2.43, -0.27], tip: springEnd },
    { stages: [1], text: '누름 바퀴', k: 0.16, space: 'car', pos: () => [-0.2, 2.6, -0.36], tip: tipRoller, still: true },
    { stages: [1], text: '줄', k: 0.16, space: 'car', pos: () => [-0.2, 2.37, 0.12], tip: tipRopeCar },
    {
      stages: [1],
      text: '용수철이 미는 힘',
      k: 0.15,
      space: 'car',
      pos: () => {
        const yTop = K.leverAt(cur.beta, 0.015, -0.15)[1];
        return [-0.2, yTop + 0.01 + 0.08 + 0.6 * (0.1 - cur.len) + 0.07, -0.16];
      },
      tip: null
    },
    {
      stages: [1],
      text: '여는 레일이 누르는 힘',
      k: 0.15,
      space: 'car',
      pos: () => (cur.d > 0.002 ? [-0.2, 2.76, -0.34] : null),
      tip: null
    },
    { stages: [2], text: '밀어 주는 타이어', k: 0.26, space: 'world', pos: () => [-0.5, 3.12, 0.45], tip: tipTire1, still: true },
    // 이름표 자리는 세계 x ±0.6 안에 묶는다(차가 오른쪽 끝으로 가도 4:3 틀 밖으로 잘리지 않게)
    { stages: [2], text: '마찰판(집게 윗면)', k: 0.24, space: 'car', pos: () => [K.clamp(cur.x + 0.3, -0.6, 0.6) - cur.x, 2.62, 0.4], tip: tipPlate },
    { stages: [2], text: '타고 내리는 곳(느림)', k: 0.24, space: 'world', pos: () => (cur.v < 0.5 * K.V ? [0, 2.4, 0.6] : null), tip: null },
    {
      stages: [2],
      text: '타이어가 미는 힘',
      k: 0.22,
      space: 'car',
      pos: () => {
        const m = K.tireMode(cur.x);
        if (m === 'none') return null;
        // 화살표(마찰판 윗면, 차 가운데에서 ±.25) 바로 위, 타이어 앞
        return [m === 'slow' ? -0.12 : 0.12, 2.92, 0.2];
      },
      tip: null
    }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    // 지시선 없음: 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    (def.space === 'car' ? carFollow : tagRoot).add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태: 시각 t 와 조작 값뿐 ─────────────
  let tm = 0; // 자동 시계
  let mt = 0; // 이음 시계(정지 중에는 가지 않는다)
  let lastSpeed = -1;
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않는다 → 마지막 update 뒤 250ms 가 지나면 정지로 본다
  const playing = (): boolean => lastSpeed > 0 && performance.now() - lastUpd <= 250;
  let manual = false;
  let pos = 0;
  // 재생 중 조작·자동 전환은 시각을 BLEND 동안 이어 준다(차·줄 무늬·타이어가 한 번에 튀지 않게). 정지 중에는 바로 바뀐다
  let blend: { e0: number; mt0: number; dur: number } | null = null;
  const baseT = (): number => (manual ? K.tOfPos(pos) : tm);
  const tEff = (): number => {
    let e = 0;
    if (blend !== null) {
      const u = (mt - blend.mt0) / blend.dur;
      if (u >= 1 || u < 0) blend = null;
      else e = blend.e0 * (1 - K.ease(u));
    }
    return baseT() + e;
  };
  const startBlend = (from: number, to: number): void => {
    const e0 = K.wrapDiff(from, to);
    if (!playing() || Math.abs(e0) < 1e-3) {
      blend = null;
      return;
    }
    blend = { e0, mt0: mt, dur: K.clamp(Math.abs(e0) / 5, 0.35, 1.6) };
  };
  let lastD = 0;
  let pendingSound: 0 | 1 | 2 = 0; // 1 = 다 열림, 2 = 다 닫힘

  const flushSound = (): void => {
    if (pendingSound === 1) mdPluck(240, 0.35);
    else if (pendingSound === 2) mdPluck(300, 0.45);
    pendingSound = 0;
  };

  const apply = (): void => {
    const t = tEff();
    const p = K.poseAt(t);
    cur = p;
    const x = p.x;

    // 차
    const vis = p.show > 0.003;
    carG.visible = vis;
    carG.position.set(x, K.ROPE_Y + p.L, 0);
    const sc = Math.max(0.001, p.show);
    carG.scale.set(sc, sc, sc);
    carFollow.position.set(x, p.L, 0);
    carFollow.visible = p.show > 0.6;
    jawG.rotation.x = -p.beta;
    rollerG.rotation.x = p.beta;
    rollerSpin.rotation.z = K.rollerAngle(x);
    spring.set(p.len);
    // 「줄」 이름표의 선 끝: 집게 바로 앞(카메라 쪽) 줄의 윗면 — 세계 좌표라 차의 자리를 더한다
    tipRopeCar.position.set(x - 0.3, K.ROPE_Y + 0.03, 0.018);

    // 줄 무늬
    for (let i = 0; i < K.MARK_N; i++) marks[i]!.position.set(K.markX(i, t), K.ROPE_Y, 0);
    // 타이어
    for (let i = 0; i < 8; i++) tires[i]!.rotation.z = K.tireAngle(i, t);

    // 화살표
    // 「집게가 열리고 닫힘」 단계는 카메라가 줄을 따라 보므로 줄 방향 화살표가 카메라 앞을 가린다 — 그 단계에서는 숨긴다
    ropeA1.grp.visible = stage !== 1;
    ropeA2.grp.visible = stage !== 1;    const showS = stage === 1 && vis;
    springArrow.grp.visible = showS;
    if (showS) {
      const [zz, yy] = K.leverAt(p.beta, 0.015, -0.15);
      springArrow.grp.position.set(0, yy + 0.01, zz);
      setArrowLen(springArrow, 0.08 + 0.6 * (0.1 - p.len));
    }
    const showR = stage === 1 && vis && p.d > 0.002;
    railArrow.grp.visible = showR;
    if (showR) {
      const [rz, ry] = K.rot(p.beta, -0.3, 0.06);
      railArrow.grp.position.set(0, K.PIV[1] + ry + 0.03 + 0.1, K.PIV[0] + rz);
      setArrowLen(railArrow, 0.1);
    }
    const mode = K.tireMode(x);
    const showT = stage === 2 && vis && mode !== 'none';
    tireArrow.grp.visible = showT;
    if (showT) {
      tireArrow.grp.position.set(x, 2.79 + p.L, 0);
      tireArrow.grp.rotation.y = mode === 'slow' ? Math.PI : 0;
      setArrowLen(tireArrow, 0.25);
    }

    // 이름표
    for (const { w, def } of wraps) {
      let on = def.stages.includes(stage);
      if (on) {
        const pp = def.pos();
        if (pp === null) on = false;
        else w.position.set(pp[0], pp[1], pp[2]);
      }
      w.visible = on;
    }

    // 카메라가 따라갈 점
    fp[0] = K.followX(t);

    // 소리: 턱이 다 열리는·다 닫히는 순간(재생 중에만)
    const open = K.pressOf(x) >= 0.06 - 1e-9;
    const closed = p.d <= 1e-9;
    if (playing()) {
      if (lastD < 0.06 - 1e-9 && open && x < 0) pendingSound = 1;
      else if (lastD > 1e-9 && closed && x > 0) pendingSound = 2;
    }
    lastD = p.d;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const eps = 1e-6;
    out.push({ label: '줄 빠르기', value: '늘 같음(100%)' });
    out.push({ label: '차 빠르기', value: `${(100 * cur.v / K.V).toFixed(0)}%` });
    let grip = '줄을 꽉 물음';
    if (cur.d >= 0.06 - eps) grip = '열림 — 줄을 놓음';
    else if (cur.d > eps) grip = cur.x < 0 ? '여는 중' : '닫는 중';
    out.push({ label: '집게', value: grip });
    let carry = '줄';
    if (cur.L > eps) carry = '역의 레일';
    else if (cur.d > eps) carry = cur.x < 0 ? '줄 → 역의 레일로 넘기는 중' : '역의 레일 → 줄로 넘기는 중';
    out.push({ label: '차를 받치는 것', value: carry });
    out.push({ label: '집게 용수철', value: `${(1000 * (0.1 - cur.len)).toFixed(0)}` });
    const principle = [
      '줄은 멈추지 않아요. 차는 역에서 줄을 놓았다가 다시 물어요.',
      '용수철이 늘 턱을 닫아요. 여는 레일이 누름 바퀴를 누를 때만 용수철이 눌리며 턱이 벌어져요.',
      '줄을 놓은 차는 타이어가 밀어요. 줄과 같은 빠르기가 된 뒤에 집게를 닫아야 줄과 미끄러지지 않아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    const arrows = [
      '흰 화살표 = 줄이 가는 방향. 노랑 = 여는 레일',
      '분홍 = 집게 용수철이 미는 힘, 짙은 회색 = 여는 레일이 누르는 힘. 노랑 = 여는 레일(줄 방향 화살표는 카메라가 줄을 따라 보므로 숨겼어요)',
      '주황 = 타이어가 집게 윗판을 미는 힘, 흰 화살표 = 줄이 가는 방향'
    ];
    out.push({ label: '화살표 색', value: arrows[stage]! });
    out.push({ label: '메모', value: '역 안의 길을 곧게 폈고, 줄을 돌리는 큰 바퀴와 타이어를 돌리는 띠는 뺐어요(타이어는 화면 밖에서 줄의 힘을 받아 돌아요).' });
    out.push({
      label: '메모',
      value: '역 안 빠르기(줄의 17%)는 보기 쉽게 정했고 줄과 집게는 차보다 3배쯤 굵게 그렸어요. 차는 오른쪽 끝에서 작아져 사라지고 왼쪽 끝에서 다음 차가 커지며 나타나요(되풀이하려고).'
    });
    if (stage === 1) {
      out.push({
        label: '메모',
        value: '「집게가 열리고 닫힘」 단계는 차 뒤에서 줄이 가는 쪽을 보는 그림이에요(노란 여는 레일이 왼쪽, 역의 레일이 오른쪽). 턱은 줄을 옆에서 물어서, 줄을 따라 보아야 열리고 닫히는 것이 보여요.'
      });
      out.push({
        label: '메모',
        value: '이 단계는 카메라가 차를 따라가요. 차는 가운데에 멈춘 듯 보이고 줄과 역이 지나가요. 차가 끝에서 작아져 사라지는 동안 카메라가 처음 자리로 물러나요.'
      });
    }
    out.push({ label: '메모', value: '실제 줄은 역 안에서 차가 떨어져 나가도록 다른 길로 갈라져요. 여기서는 줄을 곧게 두고 집게가 위로 올라 줄에서 떨어져요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      {
        id: 'look',
        label: '역을 지나는 차',
        hint: '줄은 늘 같은 빠르기로 돌아요. 차는 역에서만 줄을 놓고 느리게 가요.',
        view: { pos: [0.0, 2.75, 4.75], target: [0, 2.1, 0] }
      },
      {
        id: 'grip',
        label: '집게가 열리고 닫힘',
        hint: '노란 여는 레일이 누름 바퀴를 누르면 용수철이 눌리고 턱이 벌어져요. 레일이 끝나면 용수철이 턱을 닫아요.',
        view: { pos: [-0.95, 2.62, -0.04], target: [0, 2.6, -0.06] }
      },
      {
        id: 'tire',
        label: '타이어가 늦추고 빠르게',
        hint: '줄을 놓은 차는 타이어에 밀려요. 들어올 때 늦추고, 나갈 때 줄과 같은 빠르기로 올려요.',
        // 카메라 높이 2.98 은 위 들보 밑면(3.05)보다 낮아 들보가 타이어를 가리지 않고, 마찰판 윗면(2.81)과 달리는 바퀴 위를 넘겨 본다
        view: { pos: [0.0, 2.98, 1.85], target: [0, 2.72, 0] }
      }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'pos', label: '위치 (역 밖 → 역 안 → 역 밖)', min: 0, max: 100, step: 1, value: 0, unit: '%' }],
    presets: [
      // pos → x = −1.6 + 3.2·pos/100: 5 → −1.44(레일 앞), 14 → −1.15(반쯤 열림), 50 → 0, 86 → 1.15(반쯤 닫힘)
      { label: '역 밖', values: { pos: 5 } },
      { label: '여는 곳', values: { pos: 14 } },
      { label: '역 가운데', values: { pos: 50 } },
      { label: '닫는 곳', values: { pos: 86 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pos') return;
      const from = tEff();
      pos = K.clamp(v, 0, 100);
      manual = true;
      startBlend(from, K.tOfPos(pos));
      apply();
      if (playing() && pendingSound !== 0) flushSound();
    },
    resetControls(): void {
      if (!manual) return;
      const from = tEff();
      manual = false;
      startBlend(from, tm);
      apply();
    },
    isManual: () => manual,
    followPoint: () => (stage === 1 ? fp : null),
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      mt += dt * speed;
      apply();
      if (pendingSound !== 0) flushSound();
    },
    view: { pos: [0.0, 2.75, 4.75], target: [0, 2.1, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
