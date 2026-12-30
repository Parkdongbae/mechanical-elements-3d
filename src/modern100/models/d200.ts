// 200 깜짝 상자 — 설계표 docs/modern100-sheets/200.md · 식 kit/k200.ts · 소리 없음.
// 용수철 인형을 눌러 넣고 뚜껑을 닫으면 걸쇠가 뚜껑 고리를 잡는다. 손잡이를 돌리면 톱니바퀴의 돌기가 걸쇠를 밀어
// 고리가 풀리고, 눌린 용수철이 펴지며 인형이 뚜껑을 밀고 튀어나온다.
// 조작: 「손잡이 돌리기」. 걸쇠가 풀린 뒤 값을 낮추면 먼저 손으로 눌러 넣고 뚜껑을 닫은 다음 돌린다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel, wood } from '../../models/materials';
import { buildSpurGearMesh } from '../../models/parts/gears';
import { circlePath, extrude, lathe, merge, mesh, roundedRect, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { coilSpring } from '../kit/spring';
import { boxGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k200';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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
  parent.add(m);
  return m;
}

/** (z, y) 평면의 모양을 x0~x1 두께의 판으로(모양의 x = 세계 z) */
function plateX(shape: THREE.Shape, x0: number, x1: number, c = 0.004): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, c, 32);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** (x, y) 평면의 모양을 z0~z1 두께의 판으로 */
function plateZ(shape: THREE.Shape, z0: number, z1: number, c = 0.004): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, 32);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 축이 x 인 둥근 막대(모따기) */
function rodX(r: number, x0: number, x1: number, y: number, z: number, c = 0.004, segs = 32): THREE.BufferGeometry {
  const g = lathe([[0, x0], [r - c, x0], [r, x0 + c], [r, x1 - c], [r - c, x1], [0, x1]], segs);
  g.rotateZ(-Math.PI / 2);
  g.translate(0, y, z);
  return g;
}

/** 별 모양(가운데 0) */
function starShape(r: number, rIn: number, cx = 0, cy = 0): THREE.Shape {
  const pts: V2[] = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : rIn;
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  return shapeFrom(pts);
}

interface Seg {
  k: 'turn' | 'push' | 'lid';
  to: number;
  u: number;
  L0: number;
  lid0: number;
}

export default function buildD200(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(1.5, 1.3));

  // ───────────── 재질 ─────────────
  const matRed = paint(0xd23f36, { roughness: 0.38 });
  const matYellow = paint(0xf2b619, { roughness: 0.34, metalness: 0.25 });
  const matBlue = paint(0x2f6fc4, { roughness: 0.42 });
  const matCut = paint(0xf2c79b, { roughness: 0.7, metalness: 0 });
  const matInside = paint(0xcbb089, { roughness: 0.75, metalness: 0 });
  const matSkin = paint(0xf6d9bd, { roughness: 0.65, metalness: 0 });
  const matWhite = paint(0xf6f3ea, { roughness: 0.55, metalness: 0 });
  const matDark = paint(0x25282e, { roughness: 0.4 });
  const matNose = paint(0xe0262b, { roughness: 0.25 });
  const matHair = paint(0xf07b1c, { roughness: 0.75, metalness: 0 });
  const matSteel = steel();
  const matHandle = wood(0x8a5a34);
  const matLever = paint(0x1f9a6c, { roughness: 0.35, metalness: 0.3 });
  const matCam = paint(0xf08c1e, { roughness: 0.4, metalness: 0.2 });
  const matArrow = glow(0x7a4fd0, 0.9);
  const matPush = glow(0x16805c, 0.9);

  // ───────────── 상자(바닥·네 벽·테두리) ─────────────
  const boxG = named(new THREE.Group(), 'boxG');
  g.add(boxG);
  boxG.add(named(mesh(boxGeo(-0.5, 0.5, 0.18, 0.215, -0.5, 0.5), matInside), 'floorBoard'));

  // 앞 벽(1단계에서는 아래 띠만 남긴다)
  const frontG = named(new THREE.Group(), 'frontG');
  boxG.add(frontG);
  frontG.add(named(mesh(plateZ(roundedRect(-0.5, 0.215, 0.5, 1.18, 0.008), 0.465, 0.5), matRed), 'wallF'));
  frontG.add(named(mesh(plateZ(roundedRect(-0.47, 1.14, 0.47, 1.18, 0.012), 0.498, 0.514), matYellow), 'trimF'));
  {
    const disc = new THREE.Shape();
    disc.absarc(0, 0.69, 0.33, 0, TAU, false);
    frontG.add(named(mesh(plateZ(disc, 0.498, 0.51), matBlue), 'discF'));
    frontG.add(named(mesh(plateZ(starShape(0.28, 0.12, 0, 0.69), 0.508, 0.522), matYellow), 'starF'));
  }
  const frontLow = named(new THREE.Group(), 'frontLowG');
  boxG.add(frontLow);
  frontLow.add(named(mesh(plateZ(roundedRect(-0.5, 0.18, 0.5, 0.27, 0.008), 0.465, 0.5), matRed), 'wallFlow'));
  frontLow.add(named(mesh(boxGeo(-0.47, 0.47, 0.269, 0.274, 0.467, 0.498), matCut), 'cutF'));

  // 뒤·왼 벽
  boxG.add(named(mesh(plateZ(roundedRect(-0.5, 0.18, 0.5, 1.18, 0.008), -0.5, -0.465), matRed), 'wallB'));
  boxG.add(named(mesh(plateX(roundedRect(-0.47, 0.18, 0.47, 1.18, 0.008), -0.5, -0.465), matRed), 'wallL'));
  boxG.add(named(mesh(plateX(roundedRect(-0.47, 1.14, 0.47, 1.18, 0.012), -0.514, -0.498), matYellow), 'trimL'));
  boxG.add(named(mesh(plateX(starShape(0.26, 0.11, 0, 0.68), -0.514, -0.498), matYellow), 'starL'));
  // 모서리 기둥 테
  for (const [x, z] of [[-0.497, -0.497], [0.497, -0.497], [-0.497, 0.497], [0.497, 0.497]] as V2[]) {
    boxG.add(mesh(lathe([[0, 0.18], [0.024, 0.18], [0.03, 0.19], [0.03, 1.17], [0.022, 1.18], [0, 1.18]], 24).translate(x, 0, z), matYellow));
  }

  // 오른 벽(꽉 찬 것: 손잡이 구멍)
  const rightFull = named(new THREE.Group(), 'rightFullG');
  boxG.add(rightFull);
  {
    const s = roundedRect(-0.47, 0.18, 0.47, 1.18, 0.008);
    s.holes.push(circlePath(K.C_CRANK.z, K.C_CRANK.y, 0.02));
    rightFull.add(named(mesh(plateX(s, 0.465, 0.5), matRed), 'wallR'));
    rightFull.add(named(mesh(plateX(roundedRect(-0.47, 1.14, 0.47, 1.18, 0.012), 0.498, 0.514), matYellow), 'trimR'));
    rightFull.add(named(mesh(plateX(starShape(0.16, 0.07, 0.2, 0.52), 0.498, 0.512), matYellow), 'starR'));
    rightFull.add(named(mesh(plateX(starShape(0.09, 0.04, 0.24, 0.93), 0.498, 0.512), matYellow), 'starR2'));
  }
  // 오른 벽을 잘라 낸 모습: 테두리와 축을 받치는 살만 남긴다(잘린 면 살구색)
  const rightCut = named(new THREE.Group(), 'rightCutG');
  boxG.add(rightCut);
  {
    const parts: THREE.BufferGeometry[] = [
      plateX(roundedRect(-0.47, 0.18, 0.47, 0.255, 0.006), 0.465, 0.5),
      plateX(roundedRect(-0.47, 1.14, 0.47, 1.18, 0.006), 0.465, 0.5),
      plateX(stadiumShape(K.C_GEAR.z, 0.24, K.C_GEAR.z, K.C_GEAR.y, 0.022), 0.466, 0.496),
      // 손잡이 축 받침은 위 테두리에서 내린다(톱니가 맞물리는 곳을 가리지 않게)
      plateX(stadiumShape(K.C_CRANK.z, K.C_CRANK.y, K.C_CRANK.z, 1.155, 0.022), 0.467, 0.497),
      plateX(stadiumShape(K.C_GEAR.z, K.C_GEAR.y, K.C_LEVER.z, K.C_LEVER.y, 0.022), 0.468, 0.498),
      plateX(stadiumShape(K.C_LEVER.z, K.C_LEVER.y, 0.43, 0.95, 0.022), 0.467, 0.497),
      plateX(stadiumShape(0.43, 0.95, 0.468, 0.95, 0.022), 0.466, 0.496)
    ];
    rightCut.add(named(mesh(merge(parts), matCut), 'ribsR'));
    for (const c of [K.C_GEAR, K.C_CRANK, K.C_LEVER]) rightCut.add(mesh(rodX(0.05, 0.464, 0.502, c.y, c.z), matCut));
  }
  // 손잡이 축 부싱
  {
    const b = lathe([[0.018, 0.499], [0.055, 0.499], [0.055, 0.522], [0.042, 0.53], [0.018, 0.53], [0.018, 0.499]], 32);
    b.rotateZ(-Math.PI / 2);
    b.translate(0, K.C_CRANK.y, K.C_CRANK.z);
    boxG.add(named(mesh(b, matSteel), 'bushing'));
  }
  // 경첩(상자 쪽)
  boxG.add(named(mesh(merge([rodX(0.022, -0.19, 0.19, K.HINGE.y, K.HINGE.z), boxGeo(-0.19, 0.19, 1.09, 1.19, -0.516, -0.499), rodX(0.009, -0.38, 0.38, K.HINGE.y, K.HINGE.z)]), matSteel), 'hingeBox'));
  // 벽에 박은 축(큰 톱니·걸쇠 지레)과 용수철 걸이 못
  boxG.add(named(mesh(merge([rodX(0.042, 0.366, 0.468, K.C_GEAR.y, K.C_GEAR.z), rodX(0.052, 0.358, 0.37, K.C_GEAR.y, K.C_GEAR.z)]), matSteel), 'gearPin'));
  boxG.add(named(mesh(merge([rodX(0.012, 0.432, 0.468, K.C_LEVER.y, K.C_LEVER.z), rodX(0.026, 0.428, 0.44, K.C_LEVER.y, K.C_LEVER.z)]), matSteel), 'leverPin'));
  boxG.add(named(mesh(merge([rodX(0.012, 0.438, 0.468, 0.95, 0.43), rodX(0.022, 0.43, 0.44, 0.95, 0.43)]), matSteel), 'springPost'));

  // ───────────── 뚜껑(경첩 축 = 뒤 위 모서리) ─────────────
  const lidG = named(new THREE.Group(), 'lidG');
  lidG.position.set(0, K.HINGE.y, K.HINGE.z);
  g.add(lidG);
  {
    const flat = (s: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry => {
      // 모양 (x, -z) 를 눕혀 y0~y1 두께의 판으로
      const geo = extrude(s, y1 - y0, 0.006, 32);
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, (y0 + y1) / 2, 0);
      return geo;
    };
    lidG.add(named(mesh(flat(roundedRect(-0.518, -1.038, 0.518, -0.015, 0.03), -0.015, 0.045), matRed), 'lid'));
    const disc = new THREE.Shape();
    disc.absarc(0, -0.53, 0.33, 0, TAU, false);
    lidG.add(named(mesh(flat(disc, 0.043, 0.056), matBlue), 'lidDisc'));
    lidG.add(named(mesh(flat(starShape(0.28, 0.12, 0, -0.53), 0.054, 0.068), matYellow), 'lidStar'));
    // 뚜껑 쪽 경첩 통(가운데 구멍으로 경첩 핀이 지난다)
    const knuckle = (x0: number, x1: number): THREE.BufferGeometry => {
      const geo = lathe([[0.0092, x0], [0.022, x0], [0.022, x1], [0.0092, x1], [0.0092, x0]], 32);
      geo.rotateZ(-Math.PI / 2);
      return geo;
    };
    // 안쪽 면에도 별(열리면 앞에서 보이는 면)
    lidG.add(named(mesh(flat(starShape(0.24, 0.1, 0, -0.5), -0.026, -0.012), matYellow), 'lidStarIn'));
    lidG.add(
      named(
        mesh(merge([knuckle(-0.36, -0.195), knuckle(0.195, 0.36)]), matSteel),
        'hingeLid'
      )
    );
    // 걸쇠 고리: 뚜껑 밑 귀 + 옆으로 내민 핀
    const py = K.PIN.y - K.HINGE.y;
    const pz = K.PIN.z - K.HINGE.z;
    lidG.add(named(mesh(merge([boxGeo(0.386, 0.412, py - 0.022, -0.012, pz - 0.02, pz + 0.02), boxGeo(0.37, 0.43, -0.024, -0.012, pz - 0.05, pz + 0.05), rodX(K.PIN_R, 0.408, 0.458, py, pz)]), matSteel), 'catch'));
  }

  // ───────────── 손잡이 + 작은 톱니(rotation.x = −손잡이 각) ─────────────
  const crankG = named(new THREE.Group(), 'crankG');
  crankG.position.set(0, K.C_CRANK.y, K.C_CRANK.z);
  setMM(crankG, { kind: 'wheel', axis: 'x' });
  g.add(crankG);
  {
    const pin = buildSpurGearMesh(10, 0.096, 0.036, 0.034, 0x8d98a5);
    pin.geometry.rotateY(-Math.PI / 2);
    pin.geometry.rotateX(-14 * DEG); // 큰 톱니의 이홈을 향해 이가 온다
    pin.position.x = 0.386;
    pin.name = 'pinion';
    crankG.add(pin);
    crankG.add(named(mesh(rodX(0.018, 0.362, 0.6, 0, 0), matSteel), 'crankShaft'));
    crankG.add(named(mesh(rodX(0.03, 0.532, 0.556, 0, 0), matSteel), 'crankCollar'));
    // 팔은 처음에 아래를 향한다
    crankG.add(named(mesh(plateX(stadiumShape(0, 0, 0, -0.22, 0.038), 0.554, 0.586, 0.008), matYellow), 'crankArm'));
    crankG.add(named(mesh(merge([rodX(0.034, 0.548, 0.6, 0, 0, 0.01), rodX(0.017, 0.58, 0.62, -0.22, 0)]), matSteel), 'crankHub'));
    const knob = lathe([[0, 0.606], [0.028, 0.606], [0.034, 0.62], [0.048, 0.66], [0.05, 0.71], [0.044, 0.745], [0.028, 0.762], [0, 0.766]], 32);
    knob.rotateZ(-Math.PI / 2);
    knob.translate(0, -0.22, 0);
    crankG.add(named(mesh(knob, matHandle), 'knob'));
  }

  // ───────────── 큰 톱니 + 돌기(rotation.x = +손잡이 각/3) ─────────────
  const camG = named(new THREE.Group(), 'camG');
  camG.position.set(0, K.C_GEAR.y, K.C_GEAR.z);
  setMM(camG, { kind: 'wheel', axis: 'x' });
  g.add(camG);
  {
    const gear = buildSpurGearMesh(30, 0.256, 0.036, 0.03, 0xd4a94a);
    gear.geometry.rotateY(-Math.PI / 2);
    gear.geometry.rotateX(-8 * DEG);
    gear.position.x = 0.386;
    gear.name = 'bigGear';
    camG.add(gear);
    const pts: V2[] = [];
    for (let i = 0; i < 180; i++) {
      const a = (i / 180) * TAU;
      const r = K.camRadius((i / 180) * 360);
      pts.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    const s = shapeFrom(pts);
    s.holes.push(circlePath(0, 0, 0.043));
    camG.add(named(mesh(plateX(s, 0.4, 0.436, 0.003), matCam), 'cam'));
    // 큰 톱니가 도는 것이 보이는 구멍 점
    const dots: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.6;
      dots.push(rodX(0.018, 0.434, 0.442, 0.095 * Math.sin(a), 0.095 * Math.cos(a), 0.002, 20));
    }
    camG.add(named(mesh(merge(dots), matSteel), 'camRivets'));
  }

  // ───────────── 걸쇠 지레(rotation.x = −θ) + 당기는 용수철 ─────────────
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.position.set(0, K.C_LEVER.y, K.C_LEVER.z);
  g.add(leverG);
  {
    const boss = new THREE.Shape();
    boss.absarc(0, 0, 0.033, 0, TAU, false);
    boss.holes.push(circlePath(0, 0, 0.013));
    const finger = shapeFrom([
      [0.012, 0.29],
      [K.FINGER_TIP.z, 0.29],
      [K.FINGER_TIP.z, 0.297],
      [0.07, 0.322],
      [0.012, 0.322]
    ]);
    const parts = [
      plateX(boss, 0.443, 0.463, 0.002),
      plateX(stadiumShape(0.006, 0.03, 0.03, 0.3, 0.018), 0.444, 0.462),
      plateX(finger, 0.438, 0.462, 0.001),
      plateX(stadiumShape(-0.01, -0.028, K.TAIL.z, K.TAIL.y, 0.018), 0.445, 0.461),
      rodX(K.ROLL_R, 0.402, 0.452, K.TAIL.y, K.TAIL.z, 0.003),
      rodX(0.01, 0.43, 0.466, 0.15, 0.025, 0.002, 16)
    ];
    leverG.add(named(mesh(merge(parts), matLever), 'lever'));
  }
  const pull = coilSpring('pullSpring', 9, 0.017, 0.0045, 0xaab4bf);
  g.add(pull.group);

  // ───────────── 용수철 인형 ─────────────
  boxG.add(named(mesh(lathe([[0, 0.213], [0.17, 0.213], [0.17, 0.232], [0.155, 0.238], [0, 0.238]], 40), matSteel), 'springBase'));
  const fig = coilSpring('figSpring', 8, 0.13, 0.012, 0xb8c2ce);
  fig.group.position.set(0, K.SPRING_Y0, 0);
  fig.group.rotation.z = Math.PI / 2;
  g.add(fig.group);

  const figureG = named(new THREE.Group(), 'figureG');
  figureG.rotation.y = 0.45;
  g.add(figureG);
  figureG.add(named(mesh(lathe([[0, -0.006], [0.145, -0.006], [0.155, 0.01], [0.14, 0.03], [0, 0.03]], 40), matBlue), 'neckPlate'));
  {
    // 주름 목깃 두 겹
    const ruff = (r: number, amp: number, n: number, y0: number, y1: number, ph: number): THREE.BufferGeometry => {
      const pts: V2[] = [];
      for (let i = 0; i < 168; i++) {
        const a = (i / 168) * TAU;
        const rr = r + amp * Math.abs(Math.cos((n * a) / 2 + ph)) - amp;
        pts.push([rr * Math.cos(a), rr * Math.sin(a)]);
      }
      const geo = extrude(shapeFrom(pts), y1 - y0, 0.007, 8);
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, (y0 + y1) / 2, 0);
      return geo;
    };
    figureG.add(named(mesh(ruff(0.232, 0.04, 12, 0.026, 0.056, 0), matWhite), 'ruffLow'));
    figureG.add(named(mesh(ruff(0.195, 0.035, 12, 0.052, 0.082, Math.PI / 2), matYellow), 'ruffTop'));
  }
  const head = named(mesh(new THREE.SphereGeometry(0.18, 40, 28), matSkin), 'head');
  head.position.set(0, 0.245, 0);
  figureG.add(head);
  {
    const ball = (r: number, x: number, y: number, z: number, sz = 1): THREE.BufferGeometry => {
      const geo = new THREE.SphereGeometry(r, 20, 14);
      geo.scale(1, 1, sz);
      geo.translate(x, y, z);
      return geo;
    };
    figureG.add(named(mesh(ball(0.04, 0, 0.245, 0.182), matNose), 'nose'));
    figureG.add(named(mesh(merge([ball(0.022, -0.065, 0.3, 0.163, 0.7), ball(0.022, 0.065, 0.3, 0.163, 0.7)]), matDark), 'eyes'));
    figureG.add(named(mesh(merge([ball(0.03, -0.11, 0.22, 0.137, 0.45), ball(0.03, 0.11, 0.22, 0.137, 0.45)]), matNose), 'cheeks'));
    const smile = new THREE.TorusGeometry(0.07, 0.011, 8, 28, 110 * DEG);
    smile.rotateZ(215 * DEG);
    smile.translate(0, 0.232, 0.165);
    figureG.add(named(mesh(smile, matNose), 'smile'));
    const hair: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      hair.push(ball(0.058, s * 0.17, 0.3, -0.01), ball(0.05, s * 0.18, 0.245, -0.035), ball(0.045, s * 0.15, 0.345, -0.05));
    }
    hair.push(ball(0.06, 0, 0.28, -0.16), ball(0.055, -0.085, 0.3, -0.14), ball(0.055, 0.085, 0.3, -0.14));
    figureG.add(named(mesh(merge(hair), matHair), 'hair'));
    figureG.add(named(mesh(lathe([[0, 0.388], [0.128, 0.388], [0.11, 0.43], [0.07, 0.525], [0.02, 0.62], [0.006, 0.635], [0, 0.636]], 40), matBlue), 'hat'));
    const brim = new THREE.TorusGeometry(0.122, 0.018, 10, 40);
    brim.rotateX(Math.PI / 2);
    brim.translate(0, 0.393, 0);
    figureG.add(named(mesh(brim, matYellow), 'hatBrim'));
    figureG.add(named(mesh(merge([ball(0.045, 0, 0.65, 0), ball(0.018, 0, 0.475, 0.092), ball(0.016, 0, 0.545, 0.058)]), matYellow), 'pompom'));
  }
  const arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const a = named(new THREE.Group(), s < 0 ? 'armL' : 'armR');
    a.position.set(s * 0.1, 0.008, 0);
    const sleeve = lathe([[0, 0], [0.024, 0], [0.034, 0.17], [0, 0.17]], 20);
    sleeve.rotateZ((-s * Math.PI) / 2);
    a.add(mesh(sleeve, matBlue));
    const cuff = new THREE.TorusGeometry(0.03, 0.011, 8, 20);
    cuff.rotateY(Math.PI / 2);
    cuff.translate(s * 0.17, 0, 0);
    a.add(mesh(cuff, matWhite));
    const palm = new THREE.SphereGeometry(0.043, 20, 14);
    palm.scale(1.1, 0.9, 0.75);
    palm.translate(s * 0.208, 0, 0);
    const thumb = new THREE.SphereGeometry(0.019, 12, 10);
    thumb.translate(s * 0.196, 0.038, 0.008);
    a.add(mesh(merge([palm, thumb]), matWhite));
    figureG.add(a);
    arms.push(a);
  }

  // ───────────── 화살표 ─────────────
  const asArrow = (grp: THREE.Group): THREE.Group => {
    grp.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(grp, { kind: 'arrow' });
    return grp;
  };
  /** 아래(−y)를 가리키는 화살표. 끝이 원점 */
  const downArrow = (name: string): THREE.Group => {
    const grp = named(new THREE.Group(), name);
    const bar = new THREE.CylinderGeometry(0.022, 0.022, 0.18, 16);
    bar.translate(0, 0.19, 0);
    const tip = new THREE.ConeGeometry(0.058, 0.11, 20);
    tip.rotateX(Math.PI);
    tip.translate(0, 0.055, 0);
    grp.add(mesh(merge([bar, tip]), matArrow));
    g.add(grp);
    return asArrow(grp);
  };
  const pressFigA = downArrow('pressFig');
  const pressLidA = downArrow('pressLid');
  const turnA = named(new THREE.Group(), 'turnArrow');
  {
    const R = 0.315;
    const a0 = 55 * DEG;
    const a1 = 155 * DEG;
    const arc = new THREE.TorusGeometry(R, 0.015, 8, 40, a1 - a0);
    arc.rotateZ(a0);
    const tip = new THREE.ConeGeometry(0.045, 0.1, 16);
    tip.rotateZ(a1);
    tip.translate(R * Math.cos(a1) - Math.sin(a1) * 0.045, R * Math.sin(a1) + Math.cos(a1) * 0.045, 0);
    const geo = merge([arc, tip]);
    geo.rotateY(-Math.PI / 2); // 평면 x → 세계 z
    geo.translate(0.63, K.C_CRANK.y, K.C_CRANK.z);
    turnA.add(mesh(geo, matArrow));
    g.add(turnA);
    asArrow(turnA);
  }
  const springA = named(new THREE.Group(), 'springForce');
  {
    const bar = new THREE.CylinderGeometry(0.02, 0.02, 0.22, 16);
    bar.translate(0, 0.11, 0);
    const tip = new THREE.ConeGeometry(0.055, 0.11, 20);
    tip.translate(0, 0.275, 0);
    springA.add(mesh(merge([bar, tip]), matPush));
    g.add(springA);
    asArrow(springA);
  }

  // ───────────── 지시선 자리 ─────────────
  const tLid = tipMesh('tipLid', lidG, -0.3, 0.046, 0.85);
  const tBox = tipMesh('tipBox', g, -0.3, 0.4, 0.502);
  const tFig = tipMesh('tipFig', figureG, -0.09, 0.3, 0.158);
  const tSpring = tipMesh('tipSpring', g, -0.142, 0.5, 0);
  // 손잡이 지시선은 돌지 않는 축머리에
  const tCrank = tipMesh('tipCrank', g, 0.621, K.C_CRANK.y, K.C_CRANK.z);
  const tGear = tipMesh('tipGear', g, 0.402, K.C_GEAR.y - 0.22, K.C_GEAR.z - 0.08);
  const tCam = tipMesh('tipCam', g, 0.437, K.C_GEAR.y - 0.09, K.C_GEAR.z + 0.07);
  const tLatch = tipMesh('tipLatch', leverG, 0.464, 0.17, 0.018);
  const tCatch = tipMesh('tipCatch', lidG, 0.458, K.PIN.y - K.HINGE.y, K.PIN.z - K.HINGE.z);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let lastUpd = -1e9;
  let lastSpeed = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  // 조작 상태
  let mCrank = 0;
  let mPop = -1; // 걸쇠가 풀린 뒤 시간(−1 = 닫혀 걸려 있음)
  let queue: Seg[] = [];
  let mTarget = 0;
  let cur: K.Pose200 = K.state200(0);

  const seg = (k: Seg['k'], to = 0): Seg => ({ k, to, u: 0, L0: -1, lid0: 0 });
  const roundBase = (c: number): number => Math.floor((c + 200) / K.CRANK_ROUND) * K.CRANK_ROUND;

  const manualPose = (): K.Pose200 => {
    const head = queue[0];
    const o: K.Pose200 = { crank: mCrank, L: K.L_CLOSED, lid: 0, th: 0, turning: false, pressFig: false, pressLid: false, popU: mPop, phase: '기다림' };
    if (mPop >= 0) {
      o.L = K.popL(mPop);
      o.lid = K.popLid(mPop);
      o.phase = mPop < 0.8 ? '튀어나옴' : '나와 있음';
    }
    if (head?.k === 'push') {
      if (head.L0 < 0) {
        head.L0 = o.L;
        head.lid0 = o.lid;
      }
      o.L = head.L0 + (K.L_CLOSED - head.L0) * K.smooth(head.u);
      o.lid = head.lid0 + (K.LID_MAX - head.lid0) * K.smooth(head.u * 3);
      o.pressFig = true;
      o.phase = '눌러 넣기';
    } else if (head?.k === 'lid') {
      o.L = K.L_CLOSED;
      o.lid = K.closeLid(head.u);
      o.pressLid = true;
      o.phase = '뚜껑 닫기';
    } else if (head?.k === 'turn' && Math.abs(head.to - mCrank) > 0.5) {
      o.turning = true;
      if (mPop < 0) o.phase = '손잡이 돌리기';
    }
    o.th = K.leverOf(o.crank, o.lid);
    return o;
  };

  const stepManual = (d: number): void => {
    if (mPop >= 0) mPop += d;
    const head = queue[0];
    if (!head) return;
    if (head.k === 'turn') {
      const dc = head.to - mCrank;
      const step = 420 * d;
      // 지나가는 도중에 걸쇠가 빠지는 순간을 놓치지 않게 잘게 나눈다
      const n = Math.max(1, Math.ceil(Math.min(Math.abs(dc), step) / 6));
      const each = (Math.sign(dc) * Math.min(Math.abs(dc), step)) / n;
      for (let i = 0; i < n; i++) {
        mCrank += each;
        if (mPop < 0 && K.camTheta(mCrank) >= K.TH_RELEASE) mPop = 0;
      }
      if (Math.abs(head.to - mCrank) < 0.5) {
        mCrank = head.to;
        queue.shift();
      }
    } else {
      head.u += d / (head.k === 'push' ? 1.2 : 1.0);
      if (head.u >= 1) {
        queue.shift();
        if (head.k === 'lid') mPop = -1;
      }
    }
  };

  /** 정지 중이면 도중 자세 없이 목표 자세로 */
  const jump = (): void => {
    queue = [];
    const open = mTarget >= K.CRANK_REL;
    mCrank = roundBase(mCrank) + mTarget;
    mPop = open ? 3 : -1;
  };

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    k: number;
    p: [number, number, number];
    tip: THREE.Object3D;
    still?: boolean;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '뚜껑', k: 0.85, p: [0.78, 1.82, -0.4], tip: tLid },
    { st: 0, text: '인형', k: 0.85, p: [-0.82, 1.78, 0.2], tip: tFig },
    { st: 0, text: '상자', k: 0.85, p: [-0.78, 0.4, 0.7], tip: tBox },
    { st: 0, text: '손잡이', k: 0.85, p: [0.95, 1.15, -0.2], tip: tCrank },
    { st: 1, text: '인형', k: 0.82, p: [-0.75, 1.78, 0.2], tip: tFig },
    { st: 1, text: '용수철', k: 0.82, p: [-0.76, 0.6, 0.5], tip: tSpring },
    { st: 1, text: '뚜껑', k: 0.82, p: [0.78, 1.82, -0.3], tip: tLid },
    { st: 2, text: '손잡이', k: 0.6, p: [0.85, 0.3, -0.5], tip: tCrank },
    { st: 2, text: '톱니바퀴', k: 0.6, p: [0.7, 0.1, -0.04], tip: tGear, still: true },
    { st: 2, text: '돌기', k: 0.6, p: [0.7, 0.2, 0.42], tip: tCam, still: true },
    { st: 2, text: '걸쇠', k: 0.6, p: [0.62, 0.75, 0.74], tip: tLatch },
    { st: 2, text: '뚜껑 고리', k: 0.6, p: [0.62, 1.42, 0.24], tip: tCatch }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps = TAGS.map((def) => {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.st}_${def.text}`;
    const sp = tag(def.text, v3(0, 0, 0));
    if (def.still) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, def.tip));
    w.scale.set(def.k, def.k, 1);
    w.position.set(...def.p);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 그리기 ─────────────
  const xAxis = v3(1, 0, 0);
  const dir = v3(0, 0, 0);
  const apply = (): void => {
    cur = manual ? manualPose() : K.state200(tm);
    const o = cur;
    lidG.rotation.x = -o.lid * DEG;
    crankG.rotation.x = -o.crank * DEG;
    camG.rotation.x = (o.crank / K.RATIO) * DEG;
    leverG.rotation.x = -o.th;

    // 당기는 용수철: 지레의 걸이 → 벽의 못
    const c = Math.cos(o.th);
    const s = Math.sin(o.th);
    const az = K.C_LEVER.z + 0.025 * c - 0.15 * s;
    const ay = K.C_LEVER.y + 0.025 * s + 0.15 * c;
    pull.group.position.set(0.433, ay, az);
    dir.set(0, 0.95 - ay, 0.43 - az);
    pull.set(dir.length());
    pull.group.quaternion.setFromUnitVectors(xAxis, dir.normalize());

    // 인형
    fig.set(o.L);
    figureG.position.y = K.SPRING_Y0 + o.L;
    const k = K.clamp((o.L - K.L_CLOSED) / (K.L_OPEN - K.L_CLOSED), 0, 1.15);
    const ang = (-36 + 30 * k) * DEG;
    arms[0]!.rotation.z = -ang;
    arms[1]!.rotation.z = ang;
    tSpring.position.set(-0.142, K.SPRING_Y0 + o.L * 0.45, 0.02);

    // 화살표
    turnA.visible = o.turning;
    pressFigA.visible = o.pressFig;
    pressFigA.position.set(0, K.SPRING_Y0 + o.L + K.FIG_TOP + 0.02, 0);
    pressLidA.visible = o.pressLid;
    const a = o.lid * DEG;
    // 손이 바깥 면을 미는 자리: 뚜껑에 가리지 않게 오른쪽 옆 모서리 바로 바깥
    const ly = 0.0;
    const lz = 0.86;
    pressLidA.position.set(0.585, K.HINGE.y + lz * Math.sin(a) + ly * Math.cos(a), K.HINGE.z + lz * Math.cos(a) - ly * Math.sin(a));
    pressLidA.rotation.x = -a;
    springA.visible = stage === 1 && o.popU >= 0 && o.popU < 0.55 && !o.pressFig;
    springA.position.set(-0.3, K.SPRING_Y0 + 0.08, 0.25);

    // 보이기
    frontG.visible = stage !== 1;
    frontLow.visible = stage === 1;
    rightFull.visible = stage !== 2;
    rightCut.visible = stage === 2;

    // 뚜껑 지시선: 닫혀 있으면 겉면, 열리면 앞으로 보이는 안쪽 면
    tLid.position.set(0.3, o.lid < 45 ? 0.046 : -0.016, o.lid < 45 ? 0.85 : 0.75);
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      let vis = d.st === stage;
      // 닫힌 상자에서는 인형이 안 보이고, 열린 뚜껑의 고리는 화면 밖이다
      if (d.st === 0 && d.text === '인형' && (o.lid < 40 || o.L < 0.55)) vis = false;
      if (d.text === '뚜껑 고리' && o.lid > 12) vis = false;
      wraps[i]!.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  const settle = (): void => {
    if (manual && queue.length > 0 && stopped()) {
      jump();
      apply();
    }
  };

  const setControl = (id: string, v: number): void => {
    if (id !== 'wind') return;
    mTarget = (K.clamp(v, 0, 100) / 100) * K.CRANK_ROUND;
    if (!manual) {
      // 자동 자세에서 이어받는다
      const o = K.state200(tm);
      mCrank = o.crank;
      mPop = o.popU;
      queue = [];
      if (o.pressFig || o.pressLid) mPop = 3;
      manual = true;
    }
    if (stopped()) {
      jump();
    } else {
      const head = queue[0];
      if (head && head.k !== 'turn') {
        // 눌러 넣고 닫는 중이면 그것을 마저 하고 돌린다
        queue = queue.filter((q) => q.k !== 'turn');
        queue.push(seg('turn', roundBase(mCrank) + mTarget));
      } else if (mTarget >= K.CRANK_REL) {
        queue = [seg('turn', roundBase(mCrank) + mTarget)];
      } else if (mPop >= 0) {
        // 열려 있으면: 돌기를 지나 보낸 뒤 눌러 넣고 닫고, 그다음 값까지 돌린다
        const end = Math.ceil((mCrank - 1) / K.CRANK_ROUND) * K.CRANK_ROUND;
        queue = [seg('turn', end), seg('push'), seg('lid'), seg('turn', end + mTarget)];
      } else {
        queue = [seg('turn', roundBase(mCrank) + mTarget)];
      }
    }
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const o = cur;
    let deg = o.crank % K.CRANK_ROUND;
    if ((o.popU >= 0 || o.pressFig || o.pressLid) && deg < 1 && o.crank > 1) deg = K.CRANK_ROUND;
    const out: MovementNote[] = [];
    out.push({ label: '손잡이가 돈 각', value: `${Math.round(deg)}°` });
    out.push({ label: '뚜껑', value: o.lid < 3 ? '닫힘' : '열림' });
    out.push({ label: '인형', value: o.lid < 3 ? '안' : '밖' });
    out.push({ label: '단계', value: o.phase });
    const principle = [
      '손잡이를 여러 바퀴 돌리면 갑자기 뚜껑이 열리고 인형이 튀어나와요.',
      '눌려 있던 용수철이 펴지며 인형을 밀어 올려요. 손으로 눌러 넣으면 다시 눌려요.',
      '손잡이가 톱니바퀴를 돌리고, 톱니바퀴의 돌기가 걸쇠를 밀어 뚜껑 고리에서 빼요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    const memo = [
      '손잡이는 용수철을 감지 않아요. 용수철은 인형을 눌러 넣고 뚜껑을 닫을 때 눌려요.',
      '속을 보이려고 상자 앞판을 잘라 냈어요. 초록 화살표는 용수철이 미는 힘, 보라색 화살표는 손의 힘이에요.',
      '속을 보이려고 오른쪽 판을 잘라 내고 축을 받치는 살만 남겼어요. 보라색 화살표는 손의 힘이에요.'
    ];
    out.push({ label: '메모', value: memo[stage]! });
    out.push({ label: '메모', value: '음악 통이 함께 든 것도 많지만 여기서는 뺐어요. 톱니 수와 돌리는 바퀴 수는 제품마다 달라요.' });
    return out;
  };

  const VIEW0 = { pos: [2.03, 2.12, 2.9] as [number, number, number], target: [0.03, 1.12, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 여러 바퀴 돌리면 갑자기 뚜껑이 열리고 인형이 튀어나와요.', view: VIEW0 },
      { id: 'pop', label: '인형', hint: '눌려 있던 용수철이 펴지며 인형을 밀어 올려요. 손으로 눌러 넣으면 다시 눌려요.', view: { pos: [1.25, 1.83, 3.33], target: [0, 1.12, 0] } },
      { id: 'crank', label: '손잡이', hint: '손잡이가 톱니바퀴를 돌리고, 톱니바퀴의 돌기가 걸쇠를 밀어 뚜껑 고리에서 빼요.', view: { pos: [3.15, 1.95, 1.3], target: [0.32, 1.13, -0.1] } }
    ],
    setStage,
    controls: [{ id: 'wind', label: '손잡이 돌리기', min: 0, max: 100, step: 25, value: 0, unit: '%' }],
    presets: [
      { label: '닫힘', values: { wind: 0 } },
      { label: '튀어나옴', values: { wind: 100 } }
    ],
    setControl,
    resetControls(): void {
      if (manual) {
        // 지금 자세와 같은 시각에서 자동 시연을 잇는다
        if (mPop >= 0) tm = K.T_REL + 2.2;
        else {
          const c = ((mCrank % K.CRANK_ROUND) + K.CRANK_ROUND) % K.CRANK_ROUND;
          let lo = K.T_TURN0;
          let hi = K.T_REL;
          for (let i = 0; i < 30; i++) {
            const m = (lo + hi) / 2;
            if (K.autoCrank(m) < c) lo = m;
            else hi = m;
          }
          tm = c < 1 ? 0 : lo;
        }
      }
      manual = false;
      queue = [];
      apply();
    },
    isManual: () => {
      settle();
      return manual;
    },
    followPoint: () => {
      settle();
      return null;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      tm += d;
      if (manual) stepManual(Math.abs(d));
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
