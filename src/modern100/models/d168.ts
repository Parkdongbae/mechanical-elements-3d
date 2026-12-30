// 168 스캐너의 읽는 막대 — 평판 스캐너(38×25×5cm, 1cm = 0.075). 설계표 168.md · 식 kit/k168.ts · 소리 없음.
// 단추 → 모터 → 작은 기어·큰 기어 → 도르래 → 톱니 벨트 → 읽는 막대(안내 막대를 타고 감) → 빛 → 화면의 그림.
// x = 막대가 가는 방향, z = 앞, y = 높이. 모든 부품은 root(x −0.4) 안에 있다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, brass, chrome, copper, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k168';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const SHIFT = -0.4; // root 의 x

/** (x, −z) 윤곽을 y0~y1 두께의 판으로 */
function plate(shape: THREE.Shape, y0: number, y1: number, c = 0.006): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, 24, 2);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
/** x0~x1 · z0~z1 둥근 모서리 판 */
const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.01, c = 0.004): THREE.BufferGeometry =>
  plate(roundedRect(x0, -z1, x1, -z0, r), y0, y1, c);
/** 평면 점(x, z) 윤곽 */
const planShape = (pts: [number, number][]): THREE.Shape => shapeFrom(pts.map(([x, z]) => [x, -z] as V2));
/** 세로축 회전체 */
function post(x: number, z: number, y0: number, y1: number, r: number, c = 0.004): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, y0, y1, c, c), 32);
  g.translate(x, 0, z);
  return g;
}
/** x 축 회전체 */
function rodX(x0: number, x1: number, y: number, z: number, r: number, c = 0.004): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, 0, x1 - x0, c, c), 32);
  g.rotateZ(-Math.PI / 2);
  g.translate(x0, y, z);
  return g;
}

/** 이 n 개의 기어 윤곽(이 끝이 각 ph + k·2π/n) */
function gearShape(n: number, m: number, ph: number, bore: number): THREE.Shape {
  const rp = (n * m) / 2;
  const ra = rp + m * 0.9;
  const rf = rp - m * 1.15;
  const step = TAU / n;
  const pts: V2[] = [];
  for (let k = 0; k < n; k++) {
    const c = ph + k * step;
    for (const [da, r] of [
      [-0.34, rf],
      [-0.15, ra],
      [0.15, ra],
      [0.34, rf]
    ] as [number, number][]) {
      pts.push([r * Math.cos(c + da * step), r * Math.sin(c + da * step)]);
    }
  }
  const s = shapeFrom(pts);
  const h = new THREE.Path();
  h.absarc(0, 0, bore, 0, TAU, true);
  s.holes.push(h);
  return s;
}

/** 지시선 끝의 보이지 않는 작은 삼각형 */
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

/** 종이의 그림(화면에도 같은 것이 나온다) */
function drawPicture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 368;
  c.height = 280;
  const q = c.getContext('2d')!;
  q.fillStyle = '#1b2126'; // 뚜껑을 연 채 읽으면 종이가 없는 곳은 어둡다
  q.fillRect(0, 0, 368, 280);
  q.fillStyle = '#fbfaf4';
  q.fillRect(2, 6, 366, 178);
  q.fillStyle = '#8ccaf0';
  q.fillRect(12, 14, 346, 118);
  q.fillStyle = '#6fbf5a';
  q.fillRect(12, 132, 346, 44);
  q.fillStyle = '#ffcf2e';
  q.beginPath();
  q.arc(316, 46, 22, 0, TAU);
  q.fill();
  q.fillStyle = '#f3dfb6';
  q.fillRect(52, 84, 96, 66);
  q.fillStyle = '#d5483b';
  q.beginPath();
  q.moveTo(40, 88);
  q.lineTo(100, 36);
  q.lineTo(160, 88);
  q.closePath();
  q.fill();
  q.fillStyle = '#7a4a2b';
  q.fillRect(88, 112, 26, 38);
  q.fillStyle = '#4a86c5';
  q.fillRect(60, 98, 20, 20);
  q.fillRect(120, 98, 20, 20);
  q.fillStyle = '#7a4a2b';
  q.fillRect(253, 102, 12, 46);
  q.fillStyle = '#2f8f46';
  q.beginPath();
  q.arc(259, 84, 33, 0, TAU);
  q.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export default function buildD168(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(4.15, 2.65);
  stand.position.set(0.12, 0, -0.1);
  g.add(stand);
  const root = new THREE.Group(); // 이름을 붙이지 않는다(전체 상자 안 이름표 경고)
  root.position.x = SHIFT;
  g.add(root);

  // ───────────── 재질 ─────────────
  const matShell = plastic(0x3b4754, { roughness: 0.42 });
  const matTop = plastic(0x56657a, { roughness: 0.36 });
  const matLid = plastic(0x4a586a, { roughness: 0.38 });
  const matTray = plastic(0x9aa6b2, { roughness: 0.6 });
  const matPad = plastic(0xeef0f2, { roughness: 0.85 });
  const matPaper = plastic(0xf6f3ea, { roughness: 0.95 });
  const matGlass = paint(0x9fd8cf, { roughness: 0.12, metalness: 0.1 });
  const matGlint = paint(0xe8fbf8, { roughness: 0.1 });
  const matBar = plastic(0x15181d, { roughness: 0.4 });
  const matCut = paint(0xf2c79b, { roughness: 0.75, metalness: 0 });
  const matRod = chrome();
  const matSteel = steel();
  const matDark = darkSteel();
  const matAlu = aluminum();
  const matPulley = aluminum({ color: 0xd9dee3 });
  const matGear = brass();
  const matBelt = rubber({ color: 0x17191c });
  const matClamp = plastic(0xf08c1e, { roughness: 0.45 });
  const matPcb = plastic(0x1f7a46, { roughness: 0.5 });
  const matChip = plastic(0x202428, { roughness: 0.45 });
  const matRibbon = plastic(0xf2b430, { roughness: 0.5 });
  matRibbon.side = THREE.DoubleSide;
  const matWire = plastic(0x4b5058, { roughness: 0.5 });
  const matCable = rubber({ color: 0x2b2f34 });
  const matCopper = copper();
  const matLens = chrome({ color: 0xbfe3f5 });
  const matLight = glow(0x9dffb0, 1.1);
  const matRay = glow(0x35d860, 1.2);
  const matLedOff = plastic(0x6b756f, { roughness: 0.4 });
  const matButton = paint(0x2f7fd8, { roughness: 0.35 });

  const add = (parent: THREE.Object3D, name: string, geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };
  const group = (name: string, parent: THREE.Object3D = root): THREE.Group => {
    const gr = named(new THREE.Group(), name);
    parent.add(gr);
    return gr;
  };

  // ───────────── 몸통(바닥 통·옆벽·윗틀) ─────────────
  const body = group('body');
  for (const [i, [fx, fz]] of ([[-1.3, -0.82], [1.3, -0.82], [-1.3, 0.82], [1.3, 0.82]] as [number, number][]).entries()) {
    add(body, `foot${i}`, post(fx, fz, 0.18, 0.205, 0.05), matCable);
  }
  add(body, 'trayFloor', slab(-1.42, 1.42, 0.2, 0.23, -0.94, 0.94, 0.08), matTray);
  add(
    body,
    'wallBack',
    plate(planShape([[-1.42, 0.885], [-1.42, -0.86], [-1.34, -0.94], [1.34, -0.94], [1.42, -0.86], [1.42, 0.885], [1.38, 0.885], [1.38, -0.9], [-1.38, -0.9], [-1.38, 0.885]]), 0.228, 0.502),
    matShell
  );
  const wallFront = add(body, 'wallFront', slab(-1.42, 1.42, 0.228, 0.502, 0.88, 0.94, 0.025), matShell);
  // 윗틀(유리 둘레). 앞 띠는 단면 보기에서 치운다
  const top = group('top', body);
  add(
    top,
    'bezel',
    plate(planShape([[-1.42, -0.83], [-1.42, -0.86], [-1.34, -0.94], [1.34, -0.94], [1.42, -0.86], [1.42, 0.072], [1.07, 0.072], [1.07, -0.83], [-1.07, -0.83], [-1.07, 0.072], [-1.42, 0.072]]), 0.5, 0.56),
    matTop
  );
  const topFront = group('topFront', body);
  add(topFront, 'bezelLeft', slab(-1.42, -1.07, 0.5, 0.56, 0.068, 0.835, 0.005), matTop);
  add(topFront, 'bezelRight', slab(1.07, 1.42, 0.5, 0.56, 0.068, 0.835, 0.005), matTop);
  add(topFront, 'bezelFront', slab(-1.42, 1.42, 0.5, 0.56, 0.83, 0.94, 0.03), matTop);
  // 유리판 — 반투명을 쓰지 않아 가장자리(초록빛)와 비침 두 줄만 그린다
  const glassG = group('glassG', body);
  const glassRim = add(
    glassG,
    'glass',
    plate(planShape([[-1.072, -0.832], [1.072, -0.832], [1.072, 0.81], [1.045, 0.81], [1.045, -0.805], [-1.045, -0.805], [-1.045, 0.81], [-1.072, 0.81]]), 0.52, 0.535, 0.002),
    matGlass
  );
  const glassFront = add(glassG, 'glassFront', slab(-1.072, 1.072, 0.52, 0.535, 0.808, 0.832, 0.003, 0.002), matGlass);
  for (const [i, [a, b]] of (
    [
      [[0.66, 0.815], [1.055, 0.42]],
      [[0.84, 0.815], [1.055, 0.6]]
    ] as [[number, number], [number, number]][]
  ).entries()) {
    add(glassG, `glint${i}`, plate(planShape([[a[0], a[1]], [b[0], b[1]], [b[0], b[1] + 0.022], [a[0] + 0.022, a[1]]]), 0.532, 0.536, 0), matGlint);
  }
  const glassCut = add(glassG, 'glassCut', slab(-1.08, 1.08, 0.5205, 0.5345, 0.034, 0.064, 0.002, 0.001), matGlass);

  // 종이(그림 면이 아래)
  const paper = add(body, 'paper', slab(-0.93, 1.0, 0.535, 0.543, -0.825, 0.06, 0.006, 0.001), matPaper);

  // ───────────── 뚜껑(겉모습에서만, 100° 젖힘) ─────────────
  const lid = group('lid', body);
  for (const [i, x] of [-0.95, 0.95].entries()) {
    add(lid, `hingeBase${i}`, slab(x - 0.12, x + 0.12, 0.555, 0.575, -0.952, -0.91, 0.006), matDark);
    add(lid, `hinge${i}`, rodX(x - 0.13, x + 0.13, 0.575, -0.945, 0.022), matSteel);
  }
  const lidPivot = group('lidPivot', lid);
  lidPivot.position.set(0, 0.575, -0.945);
  lidPivot.rotation.x = -100 * (Math.PI / 180);
  add(lidPivot, 'lidShell', slab(-1.42, 1.42, 0, 0.085, 0, 1.88, 0.09, 0.02), matLid);
  add(lidPivot, 'lidPad', slab(-1.14, 1.14, -0.018, 0.002, 0.1, 1.77, 0.05, 0.004), matPad);

  // ───────────── 단추와 불 ─────────────
  add(topFront, 'btnRing', (() => { const r = lathe(tubeProfile(0.046, 0.066, 0.558, 0.57, 0.003), 40); r.translate(-1.2, 0, 0.885); return r; })(), matAlu);
  const button = add(topFront, 'button', post(-1.2, 0.885, 0.555, 0.588, 0.044, 0.008), matButton);
  const ledOn = add(topFront, 'ledOn', post(-1.03, 0.885, 0.555, 0.572, 0.022, 0.006), matLight);
  const ledOff = add(topFront, 'ledOff', post(-1.03, 0.885, 0.555, 0.572, 0.022, 0.006), matLedOff);
  const pressArrow = group('pressArrow', root);
  {
    const m = glow(0x7a4fd0, 0.9);
    const head = new THREE.ConeGeometry(0.06, 0.11, 20);
    head.rotateX(Math.PI);
    head.translate(0, 0.055, 0);
    const shaft = new THREE.CylinderGeometry(0.022, 0.022, 0.16, 16);
    shaft.translate(0, 0.185, 0);
    pressArrow.add(mesh(merge([head, shaft]), m));
    setMM(pressArrow, { kind: 'arrow' });
  }

  // ───────────── 안내 막대 ─────────────
  const inner = group('inner');
  const rodGuide = add(inner, 'guideRod', rodX(-1.4, 1.4, 0.3, 0, 0.028, 0.006), matRod);
  for (const [i, x] of [-1.36, 1.36].entries()) add(inner, `rodSeat${i}`, slab(x - 0.025, x + 0.025, 0.228, 0.29, -0.05, 0.05, 0.008), matDark);

  // ───────────── 도르래·벨트 ─────────────
  const drive = group('drivePulley', inner);
  const idler = group('idlerPulley', inner);
  const mkPulley = (gr: THREE.Group, name: string, x: number): void => {
    gr.position.set(x, 0, K.PZ);
    const prof: V2[] = [
      [0.018, 0.262], [0.084, 0.262], [0.086, 0.266], [0.086, 0.272], [0.0575, 0.277], [0.0575, 0.323],
      [0.086, 0.328], [0.086, 0.334], [0.084, 0.338], [0.018, 0.338], [0.018, 0.262]
    ];
    add(gr, `${name}Wheel`, lathe(prof, 40), matPulley);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      add(gr, `${name}Dot${i}`, post(Math.cos(a) * 0.048, Math.sin(a) * 0.048, 0.336, 0.346, 0.014, 0.003), matChip);
    }
    add(inner, `${name}Axle`, (() => { const s = post(0, 0, 0.228, 0.354, 0.018); s.translate(x, 0, K.PZ); return s; })(), matDark);
  };
  mkPulley(drive, 'drive', K.PX);
  mkPulley(idler, 'idler', -K.PX);
  // 늘어나지 않게 당기는 쪽: 왼쪽 도르래 받침판 + 당김 용수철 + 벽 고리
  add(inner, 'idlerSled', slab(-1.29, -1.17, 0.228, 0.256, 0.34, 0.46, 0.012), matSteel);
  const tension = coilSpring('tensionSpring', 7, 0.016, 0.0045, 0x8f9aa5);
  tension.group.position.set(-1.385, 0.243, K.PZ);
  tension.set(0.1);
  inner.add(tension.group);

  // 톱니 벨트(넓은 면이 도르래 테에)
  {
    const stadium = (r: number): THREE.Shape => {
      const s = new THREE.Shape();
      const v = -K.PZ;
      s.moveTo(-K.PX, v - r);
      s.lineTo(K.PX, v - r);
      s.absarc(K.PX, v, r, -Math.PI / 2, Math.PI / 2, false);
      s.lineTo(-K.PX, v + r);
      s.absarc(-K.PX, v, r, Math.PI / 2, (Math.PI * 3) / 2, false);
      return s;
    };
    const outer = stadium(0.076);
    outer.holes.push(new THREE.Path(stadium(0.064).getPoints(32)));
    add(inner, 'belt', plate(outer, 0.277, 0.323, 0), matBelt);
  }
  const STR = 2 * K.PX;
  const ARC = Math.PI * 0.076;
  const LOOP = 2 * (STR + ARC);
  const TEETH = 120;
  // 이는 벨트의 안쪽 면에 있고 도르래 몸통에 닿는다
  const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.015, 0.045, 0.008), plastic(0x8d969f, { roughness: 0.6 }), TEETH);
  teeth.name = 'beltTeeth';
  teeth.userData.noAO = true;
  teeth.frustumCulled = false;
  inner.add(teeth);
  setMM(teeth, { kind: 'flow' });
  const m4 = new THREE.Matrix4();
  const placeTeeth = (off: number): void => {
    for (let i = 0; i < TEETH; i++) {
      const d = K.mod((i / TEETH) * LOOP + off, LOOP);
      let x: number;
      let z: number;
      let a: number; // +y 둘레 회전
      const r = 0.061;
      if (d < STR) {
        x = -K.PX + d; z = K.PZ - r; a = 0;
      } else if (d < STR + ARC) {
        const t = (d - STR) / ARC * Math.PI;
        x = K.PX + r * Math.sin(t); z = K.PZ - r * Math.cos(t); a = -t;
      } else if (d < 2 * STR + ARC) {
        x = K.PX - (d - STR - ARC); z = K.PZ + r; a = Math.PI;
      } else {
        const t = (d - 2 * STR - ARC) / ARC * Math.PI;
        x = -K.PX - r * Math.sin(t); z = K.PZ + r * Math.cos(t); a = Math.PI - t;
      }
      m4.makeRotationY(a);
      m4.setPosition(x, 0.3, z);
      teeth.setMatrixAt(i, m4);
    }
    teeth.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 감속 기어(큰 것은 도르래와 같은 축) + 모터 ─────────────
  const dGear = 0.5 * (K.GEAR_N + K.PINION_N) * K.GEAR_M;
  add(drive, 'bigGear', plate(gearShape(K.GEAR_N, K.GEAR_M, 0, 0.019), 0.234, 0.258, 0.002), matGear);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    add(drive, `gearDot${i}`, post(Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0.256, 0.261, 0.015, 0.001), matChip);
  }
  const pinion = group('pinion', inner);
  pinion.position.set(K.PX, 0, K.PZ + dGear);
  add(pinion, 'pinionWheel', plate(gearShape(K.PINION_N, K.GEAR_M, (15 * Math.PI) / 180, 0.009), 0.234, 0.258, 0.002), matSteel);
  add(pinion, 'motorShaft', post(0, 0, 0.234, 0.29, 0.011, 0.002), matRod);
  add(pinion, 'pinionKey', slab(-0.004, 0.004, 0.257, 0.264, -0.03, 0.03, 0.002, 0.001), matChip);
  const motorZ = K.PZ + dGear;
  add(inner, 'motorFlange', slab(1.13, 1.335, 0.286, 0.298, 0.488, 0.705, 0.02), matSteel);
  for (const [i, x] of [1.15, 1.315].entries()) add(inner, `motorPost${i}`, post(x, 0.685, 0.228, 0.29, 0.015), matSteel);
  const motor = add(inner, 'motor', slab(1.137, 1.323, 0.296, 0.43, 0.49, 0.676, 0.03, 0.008), matAlu);
  add(inner, 'motorCap', post(K.PX, motorZ, 0.428, 0.452, 0.055, 0.006), matDark);
  add(inner, 'motorTerm', slab(1.19, 1.27, 0.33, 0.37, 0.672, 0.7, 0.006), matChip);
  {
    const path = (pts: [number, number, number][], r: number): THREE.BufferGeometry => {
      const cp = new THREE.CurvePath<THREE.Vector3>();
      for (let i = 1; i < pts.length; i++) cp.add(new THREE.LineCurve3(v3(...pts[i - 1]!), v3(...pts[i]!)));
      return new THREE.TubeGeometry(cp, 160, r, 8, false);
    };
    add(inner, 'motorWire', path([[1.23, 0.345, 0.69], [1.23, 0.239, 0.77], [-0.3, 0.239, 0.77], [-0.3, 0.239, -0.6]], 0.009), matWire);
  }

  // ───────────── 회로판과 USB 단자 ─────────────
  add(inner, 'pcb', slab(-0.46, 0.14, 0.228, 0.246, -0.84, -0.44, 0.02), matPcb);
  add(inner, 'chipA', slab(-0.42, -0.24, 0.245, 0.272, -0.76, -0.58, 0.008), matChip);
  add(inner, 'chipB', slab(-0.19, -0.11, 0.245, 0.264, -0.78, -0.7, 0.006), matChip);
  for (let i = 0; i < 5; i++) add(inner, `cap${i}`, post(-0.4 + i * 0.055, -0.5, 0.244, 0.28, 0.018, 0.004), matCopper);
  add(inner, 'ribbonSocket', slab(-0.04, 0.012, 0.245, 0.262, -0.65, -0.45, 0.004), matPad);
  add(inner, 'usbPort', slab(-0.24, -0.1, 0.235, 0.3, -0.97, -0.83, 0.008), matAlu);

  // ───────────── 납작 전선(막대를 따라 굽은 곳이 굴러간다) ─────────────
  const RY0 = 0.264;
  const RY1 = 0.3595; // 막대 바닥(0.36)에 붙는다
  const RR = (RY1 - RY0) / 2;
  const NL = 4;
  const NA = 12;
  const NP = NL + NA + NL + 1;
  const ribPos = new Float32Array(NP * 2 * 3);
  const ribGeo = new THREE.BufferGeometry();
  ribGeo.setAttribute('position', new THREE.BufferAttribute(ribPos, 3));
  {
    const idx: number[] = [];
    for (let i = 0; i < NP - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    ribGeo.setIndex(idx);
  }
  const ribbon = add(inner, 'ribbon', ribGeo, matRibbon);
  ribbon.frustumCulled = false;
  const ribPoint = (i: number, X: number, b: number): [number, number] => {
    if (i <= NL) return [(b * i) / NL, RY0];
    if (i <= NL + NA) {
      const t = -Math.PI / 2 + (Math.PI * (i - NL)) / NA;
      return [b + RR * Math.cos(t), (RY0 + RY1) / 2 + RR * Math.sin(t)];
    }
    return [b + ((X - b) * (i - NL - NA)) / NL, RY1];
  };
  const setRibbon = (X: number): void => {
    const b = (K.RIBBON_L + X) / 2;
    for (let i = 0; i < NP; i++) {
      const [x, y] = ribPoint(i, X, b);
      ribPos.set([x, y, -0.62, x, y, -0.48], i * 6);
    }
    (ribGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    ribGeo.computeVertexNormals();
    ribGeo.computeBoundingBox();
    ribGeo.computeBoundingSphere();
  };

  // ───────────── 읽는 막대(움직임) — 뒤쪽 반(단면이 남는 쪽)과 앞쪽 반 ─────────────
  const barG = group('barG');
  const barBackG = group('barRear', barG);
  const barFrontG = group('barNear', barG);
  const barShape = planShapeXY([
    [-0.13, 0.36], [0.13, 0.36], [0.13, 0.515], [0.03, 0.515], [0.03, 0.5], [0.11, 0.5], [0.11, 0.378],
    [-0.11, 0.378], [-0.11, 0.5], [-0.095, 0.5], [-0.095, 0.515], [-0.13, 0.515]
  ]);
  const extr = (shape: THREE.Shape, z0: number, z1: number, c = 0): THREE.BufferGeometry => {
    const geo = extrude(shape, z1 - z0, c, 24, 1);
    geo.translate(0, 0, (z0 + z1) / 2);
    return geo;
  };
  const lensShape = planShapeXY([[-0.022, 0.415], [0.022, 0.415], [0.022, 0.505], [-0.022, 0.505]]);
  const ledGuide = new THREE.Shape();
  ledGuide.absarc(-0.075, 0.462, 0.024, 0, TAU, false);
  const webs = [
    planShapeXY([[0.02, 0.44], [0.112, 0.44], [0.112, 0.454], [0.02, 0.454]]),
    planShapeXY([[-0.112, 0.45], [-0.092, 0.45], [-0.092, 0.464], [-0.112, 0.464]])
  ];
  const barHalf = (parent: THREE.Object3D, suf: string, z0: number, z1: number): void => {
    add(parent, `barCase${suf}`, extr(barShape, z0, z1), matBar);
    add(parent, `lens${suf}`, extr(lensShape, z0, z1), matLens);
    add(parent, `lightPipe${suf}`, extr(ledGuide, z0, z1), matPad);
    add(parent, `webA${suf}`, extr(webs[0]!, z0, z1), matBar);
    add(parent, `webB${suf}`, extr(webs[1]!, z0, z1), matBar);
    add(parent, `sensorBoard${suf}`, slab(-0.11, 0.11, 0.376, 0.39, z0, z1, 0.002, 0), matPcb);
    add(parent, `sensor${suf}`, slab(-0.028, 0.028, 0.389, 0.402, z0, z1, 0.002, 0), matGear);
  };
  const ZC = 0.06; // 자르는 자리
  barHalf(barBackG, 'B', -0.8, ZC);
  barHalf(barFrontG, 'F', ZC, 0.8);
  add(barBackG, 'endBack', slab(-0.135, 0.135, 0.358, 0.517, -0.825, -0.798, 0.006, 0.002), matBar);
  add(barFrontG, 'endFront', slab(-0.135, 0.135, 0.358, 0.517, 0.798, 0.825, 0.006, 0.002), matBar);
  for (const [i, z] of [-0.812, 0.812].entries()) {
    add(i === 0 ? barBackG : barFrontG, `glide${i}`, slab(-0.07, 0.07, 0.515, 0.521, z - 0.012, z + 0.012, 0.006, 0.001), matPad);
  }
  // 유리 쪽으로 새어 나오는 빛 줄(읽을 때만)
  const lampB = add(barBackG, 'lampB', slab(-0.07, -0.035, 0.484, 0.518, -0.79, ZC - 0.004, 0.004, 0), matLight);
  const lampF = add(barFrontG, 'lampF', slab(-0.07, -0.035, 0.484, 0.518, ZC + 0.004, 0.79, 0.004, 0), matLight);
  // 안내 막대를 감싼 미끄럼 통 + 목
  add(barBackG, 'sleeve', (() => { const s = lathe(tubeProfile(0.0285, 0.046, -0.09, 0.09, 0.004), 36); s.rotateZ(-Math.PI / 2); s.translate(0, 0.3, 0); return s; })(), matClamp);
  add(barBackG, 'neck', slab(-0.06, 0.06, 0.34, 0.364, -0.03, 0.03, 0.006), matClamp);
  // 벨트 뒤쪽 줄을 무는 집게(앞쪽 반에 붙는다)
  add(
    barFrontG,
    'clamp',
    merge([
      // 막대 양옆으로 조금 나와 있어 위에서도 벨트를 문 자리가 보인다
      slab(-0.19, 0.19, 0.323, 0.34, 0.303, 0.357, 0.006, 0.002),
      slab(-0.06, 0.06, 0.338, 0.364, 0.306, 0.352, 0.006, 0.002),
      slab(-0.19, 0.19, 0.268, 0.325, 0.303, 0.32, 0.004, 0.002),
      slab(-0.19, 0.19, 0.268, 0.325, 0.34, 0.357, 0.004, 0.002)
    ]),
    matClamp
  );
  // 잘린 면과 그 안의 빛길
  const cutG = group('cutFace', barBackG);
  add(cutG, 'cutCase', extr(barShape, ZC, ZC + 0.003), matCut);
  add(cutG, 'cutBoard', slab(-0.108, 0.108, 0.378, 0.39, ZC, ZC + 0.004, 0.001, 0), matPcb);
  add(cutG, 'cutSensor', slab(-0.028, 0.028, 0.39, 0.404, ZC, ZC + 0.006, 0.001, 0), matGear);
  add(cutG, 'cutLens', extr(lensShape, ZC, ZC + 0.005), matLens);
  add(cutG, 'cutPipe', extr(ledGuide, ZC, ZC + 0.005), matPad);
  const ledChip = add(cutG, 'ledChip', slab(-0.087, -0.063, 0.45, 0.474, ZC + 0.004, ZC + 0.012, 0.003, 0), matLight);
  const rays = group('rays', cutG);
  {
    const ray = (a: [number, number], b: [number, number], head: boolean): void => {
      const A = v3(a[0], a[1], ZC + 0.016);
      const B = v3(b[0], b[1], ZC + 0.016);
      const d = B.clone().sub(A);
      const len = d.length();
      const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize());
      const s = new THREE.CylinderGeometry(0.004, 0.004, len, 10);
      s.applyQuaternion(q);
      s.translate((A.x + B.x) / 2, (A.y + B.y) / 2, A.z);
      rays.add(mesh(s, matRay));
      if (head) {
        const h = new THREE.ConeGeometry(0.012, 0.028, 12);
        h.applyQuaternion(q);
        const P = A.clone().lerp(B, 0.62);
        h.translate(P.x, P.y, P.z);
        rays.add(mesh(h, matRay));
      }
    };
    ray([-0.075, 0.468], [0, 0.536], true); // 광원 → 종이
    ray([0, 0.536], [0, 0.404], true); // 종이 → 렌즈 → 센서
    setMM(rays, { kind: 'flow' });
  }

  // ───────────── 화면(읽은 그림이 차오른다) ─────────────
  const monitor = group('monitor');
  monitor.position.set(1.99, 0.18, -0.42);
  monitor.rotation.y = -0.34;
  add(monitor, 'monBase', (() => { const s = lathe(rodProfile(0.24, 0, 0.035, 0.008, 0.012), 48); s.scale(1, 1, 0.75); return s; })(), matDark);
  add(monitor, 'monNeck', slab(-0.06, 0.06, 0.03, 0.4, -0.07, -0.035, 0.012), matDark);
  add(monitor, 'monPanel', (() => { const s = extrude(roundedRect(-0.53, -0.43, 0.53, 0.43, 0.04), 0.06, 0.012, 24, 2); s.translate(0, 0.74, -0.02); return s; })(), matChip);
  const SW = 0.94;
  const SH = 0.715;
  const tex = drawPicture();
  const matScreen = glow(0xffffff, 1);
  matScreen.color.set(0x000000);
  matScreen.emissiveMap = tex;
  const blank = add(monitor, 'screenBlank', new THREE.PlaneGeometry(SW, SH), plastic(0xc3ced6, { roughness: 0.5 }));
  blank.position.set(0, 0.74, 0.012);
  const imgGeo = new THREE.PlaneGeometry(SW, SH);
  const img = add(monitor, 'screenImage', imgGeo, matScreen);
  img.position.set(0, 0.74, 0.0135);
  img.castShadow = false;
  const scanLine = add(monitor, 'screenLine', new THREE.PlaneGeometry(0.014, SH), matRay);
  scanLine.position.set(0, 0.74, 0.015);
  const setScreen = (f: number): void => {
    const u = Math.max(0.0005, Math.min(1, f));
    const p = imgGeo.getAttribute('position') as THREE.BufferAttribute;
    const uv = imgGeo.getAttribute('uv') as THREE.BufferAttribute;
    for (const i of [1, 3]) {
      p.setX(i, -SW / 2 + SW * u);
      uv.setX(i, u);
    }
    p.needsUpdate = true;
    uv.needsUpdate = true;
    img.visible = f > 0.001;
    scanLine.position.x = -SW / 2 + SW * u;
  };

  // ───────────── USB 선과 흐르는 점 ─────────────
  root.updateMatrixWorld(true);
  const monBack = monitor.localToWorld(v3(0, 0.05, -0.15));
  root.worldToLocal(monBack);
  const usbCurve = new THREE.CatmullRomCurve3(
    [v3(-0.17, 0.268, -0.96), v3(-0.14, 0.2, -1.08), v3(0.4, 0.194, -1.14), v3(1.3, 0.194, -1.05), v3(1.85, 0.2, -0.82), monBack],
    false,
    'centripetal'
  );
  add(root, 'usbCable', new THREE.TubeGeometry(usbCurve, 90, 0.014, 10, false), matCable);
  add(root, 'usbPlug', slab(-0.21, -0.13, 0.245, 0.29, -1.0, -0.955, 0.006), matCable);
  const DOTS = 7;
  const dataDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 8), glow(0x37b6ff, 1.2), DOTS);
  dataDots.name = 'dataDots';
  dataDots.userData.noAO = true;
  dataDots.frustumCulled = false;
  setMM(dataDots, { kind: 'flow' });
  root.add(dataDots);
  const usbLen = usbCurve.getLength();
  const tmp = v3(0, 0, 0);
  /** 점: 막대(센서) → 납작 전선 → 회로판 → USB 선 → 화면. 읽는 동안만 */
  const placeDots = (X: number, phase: number): void => {
    const b = (K.RIBBON_L + X) / 2;
    const up = b - X;
    const arc = Math.PI * RR;
    const rib = up + arc + b;
    const total = rib + usbLen;
    for (let i = 0; i < DOTS; i++) {
      const d = K.mod(i / DOTS + phase, 1) * total;
      if (d < up) tmp.set(X + d, RY1 - 0.01, -0.474);
      else if (d < up + arc) {
        const t = Math.PI / 2 - ((d - up) / arc) * Math.PI;
        tmp.set(b + (RR + 0.012) * Math.cos(t), (RY0 + RY1) / 2 + (RR + 0.012) * Math.sin(t), -0.55);
      } else if (d < rib) tmp.set(b - (d - up - arc), RY0 + 0.012, -0.55);
      else {
        usbCurve.getPointAt(Math.min(1, (d - rib) / usbLen), tmp);
        tmp.y += 0.016;
      }
      m4.makeTranslation(tmp.x, tmp.y, tmp.z);
      dataDots.setMatrixAt(i, m4);
    }
    dataDots.instanceMatrix.needsUpdate = true;
  };

  setMM(barG, { kind: 'lever' });

  // ───────────── 지시선 끝 ─────────────
  const ride = group('tagsRide', root);
  const tBar = addTip('t_bar', barFrontG, 0.06, 0.517, 0.5);
  const tClamp = addTip('t_clamp', barFrontG, 0.165, 0.341, 0.33);
  const tPaper = addTip('t_paper', paper, -0.7, 0.544, -0.6);
  const tGlass = addTip('t_glass', glassRim, -1.058, 0.536, 0.45);
  const tImg = addTip('t_img', monitor, 0.3, 0.95, 0.02);
  const tLid = addTip('t_lid', lidPivot, -0.9, -0.02, 1.4);
  const tBelt = addTip('t_belt', inner, -0.55, 0.324, K.PZ + 0.072);
  const tPulley = addTip('t_pulley', idler, 0, 0.35, 0);
  const tMotor = addTip('t_motor', motor, K.PX, 0.433, 0.63);
  const tRod = addTip('t_rod', rodGuide, 0.6, 0.328, 0);
  const tRib = addTip('t_rib', inner, 0.04, RY0 + 0.003, -0.48);
  const tLed = addTip('t_led', cutG, -0.085, 0.462, ZC + 0.014);
  const tLens = addTip('t_lens', cutG, 0.018, 0.47, ZC + 0.008);
  const tSensor = addTip('t_sensor', cutG, 0.024, 0.397, ZC + 0.01);
  // 잘린 면의 종이·유리판 — 막대를 따라가며 가리킨다
  const tPaperCut = addTip('t_paperCut', ride, 0.05, 0.541, ZC + 0.002);
  const tGlassCut = addTip('t_glassCut', ride, -0.12, 0.527, ZC + 0.008);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    pos: [number, number, number];
    ride?: boolean; // 막대를 따라감
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '읽는 막대', target: tBar, k: 0.95, pos: [0.1, 0.66, 1.25], ride: true },
    { st: 0, text: '종이', target: tPaper, k: 0.95, pos: [-1.42, 1.0, -0.5] },
    { st: 0, text: '유리판', target: tGlass, k: 0.95, pos: [-1.62, 0.66, 0.72] },
    { st: 0, text: '읽힌 그림', target: tImg, k: 0.95, pos: [1.95, 1.55, -0.35] },
    { st: 0, text: '뚜껑', target: tLid, k: 0.95, pos: [-1.55, 1.85, -0.9] },
    { st: 1, text: '읽는 막대', target: tBar, k: 0.68, pos: [0.3, 0.82, 0.55], ride: true },
    { st: 1, text: '벨트 집게', target: tClamp, k: 0.68, pos: [0.05, 0.6, 1.0], ride: true },
    { st: 1, text: '벨트', target: tBelt, k: 0.68, pos: [-0.55, 0.45, 1.18] },
    { st: 1, text: '도르래', target: tPulley, k: 0.68, pos: [-1.18, 0.86, 0.45] },
    { st: 1, text: '모터', target: tMotor, k: 0.68, pos: [1.2, 0.75, 0.95] },
    { st: 1, text: '안내 막대', target: tRod, k: 0.68, pos: [0.95, 0.75, -0.5] },
    { st: 1, text: '납작 전선', target: tRib, k: 0.68, pos: [-0.75, 0.72, -0.75] },
    { st: 2, text: '종이', target: tPaperCut, k: 0.16, pos: [0.24, 0.62, 0.1], ride: true },
    { st: 2, text: '유리판', target: tGlassCut, k: 0.16, pos: [-0.26, 0.6, 0.1], ride: true },
    { st: 2, text: '불빛', target: tLed, k: 0.16, pos: [-0.25, 0.46, 0.1], ride: true },
    { st: 2, text: '렌즈', target: tLens, k: 0.16, pos: [0.23, 0.485, 0.1], ride: true },
    { st: 2, text: '센서', target: tSensor, k: 0.16, pos: [0.22, 0.335, 0.12], ride: true }
  ];
  const tagRoot = group('tags', root);
  const rideRoot = ride;
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(...d.pos);
    (d.ride ? rideRoot : tagRoot).add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let barV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    x: number;
    f: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curX = K.XA;
  let curF = 1;
  const fp: [number, number, number] = [0, 0, 0];

  const apply = (): void => {
    const c = K.mod(tm, K.T);
    let x = K.barX(tm);
    let f = K.reveal(tm);
    let light = K.reading(c);
    let press = K.press(c);
    if (manual) {
      f = barV / 100;
      x = K.XA + (K.XB - K.XA) * f;
      light = true;
      press = 0;
    } else if (blend !== null) {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) blend = null;
      else {
        x += (blend.x - x) * (1 - k);
        f += (blend.f - f) * (1 - k);
      }
    }
    curX = x;
    curF = f;
    barG.position.x = x;
    rideRoot.position.x = x;
    const rot = K.pulleyRot(x);
    drive.rotation.y = rot;
    idler.rotation.y = rot;
    pinion.rotation.y = (-rot * K.GEAR_N) / K.PINION_N;
    placeTeeth(x - K.XA);
    setRibbon(x);
    setScreen(f);
    scanLine.visible = light;
    lampB.visible = light;
    lampF.visible = light;
    rays.visible = light;
    ledChip.visible = light;
    dataDots.visible = light && stage !== 2;
    if (light) placeDots(x, tm * 0.45);
    ledOn.visible = light;
    ledOff.visible = !light;
    button.position.y = -0.016 * press;
    pressArrow.visible = !manual && c >= K.PRESS0 && c < K.PRESS1 - 0.05 && stage === 0;
    pressArrow.position.set(-1.2, 0.61 + 0.06 * (1 - press), 0.885);

    // 단계: 0 겉모습 · 1 뚜껑·윗면을 치우고 속 · 2 막대를 잘라 단면
    lid.visible = stage === 0;
    top.visible = stage !== 1;
    topFront.visible = stage === 0; // 앞 띠와 앞쪽 옆 띠(단면 보기에서는 막대를 가린다)
    wallFront.visible = stage !== 2;
    glassG.visible = stage !== 1;
    glassFront.visible = stage === 0;
    glassRim.visible = stage === 0;
    glassG.children.forEach((o) => {
      if (o.name.startsWith('glint')) o.visible = stage === 0;
    });
    glassCut.visible = stage === 2;
    paper.visible = stage !== 1;
    barFrontG.visible = stage !== 2;
    cutG.visible = stage === 2;
    monitor.visible = stage === 0;
    root.getObjectByName('usbCable')!.visible = stage !== 2;

    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '막대 자리', value: `${((curX - K.XA) / K.CM).toFixed(1)}cm` });
    out.push({ label: '읽힌 폭', value: `${((curF * (K.XB - K.XA)) / K.CM).toFixed(1)}cm` });
    const phase = manual
      ? '막대 옮기는 중'
      : c < K.PRESS0
        ? '쉼'
        : c < K.READ0
          ? '단추 누름'
          : c < K.READ1
            ? '읽는 중'
            : c < K.BACK0
              ? '쉼'
              : c < K.BACK1
                ? '돌아오는 중'
                : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '막대가 지나간 자리가 한 줄씩 읽혀요.',
      '도르래가 돌면 벨트가 막대를 끌어요.',
      '막대의 빛이 종이를 비추고 그 줄이 그림이 돼요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 0) {
      out.push({ label: '메모', value: '종이는 그림 면을 아래로 놓아서 위에서는 그림이 안 보여요. 읽은 그림은 옆 화면에 나타나요.' });
      out.push({ label: '메모', value: '화면의 그림은 단추를 눌러 새로 읽기 시작하면 지워지고 다시 차올라요.' });
      out.push({ label: '메모', value: '보라 화살표는 스캔 단추를 누르는 힘이에요.' });
      out.push({ label: '메모', value: '유리판은 반투명 대신 테두리와 비침 줄만 그렸어요.' });
    } else if (stage === 1) {
      out.push({ label: '메모', value: '속을 보이려고 뚜껑과 윗면, 유리판, 종이를 치웠어요.' });
      out.push({ label: '메모', value: '모터의 작은 기어가 큰 기어를 돌려, 느리지만 힘 있게 도르래를 돌려요.' });
      out.push({ label: '메모', value: '파란 점은 읽은 신호가 전선을 따라 가는 것을 나타내요.' });
    } else {
      out.push({ label: '메모', value: '읽는 막대를 가운데에서 잘라 속을 보였어요(살구색이 잘린 면).' });
      out.push({ label: '메모', value: '빛은 보기 쉽게 연두색으로 그렸어요(실물 빛은 흰색에 가까워요).' });
    }
    return out;
  };

  const VIEW0 = { pos: [0.55, 3.7, 4.65] as [number, number, number], target: [0.12, 0.82, -0.15] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '막대가 지나간 자리가 한 줄씩 읽혀요.', view: VIEW0 },
      { id: 'belt', label: '벨트', hint: '도르래가 돌면 벨트가 막대를 끌어요.', view: { pos: [-0.22, 2.75, 2.6], target: [-0.38, 0.28, 0.1] } },
      { id: 'read', label: '읽기', hint: '막대의 빛이 종이를 비추고 그 줄이 그림이 돼요.', view: { pos: [0.13, 0.7, 0.96], target: [0, 0.43, 0.06] } }
    ],
    setStage,
    controls: [{ id: 'bar', label: '막대', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '왼쪽', values: { bar: 0 } },
      { label: '가운데', values: { bar: 50 } },
      { label: '오른쪽', values: { bar: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'bar') return;
      manual = true;
      blend = null;
      barV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        blend = null;
      } else {
        blend = { x: K.XA + (K.XB - K.XA) * (barV / 100), f: barV / 100, t0: tm };
      }
      manual = false;
      apply();
    },
    isManual: () => manual,
    followPoint(): readonly [number, number, number] | null {
      if (stage !== 2) return null;
      fp[0] = curX + SHIFT;
      return fp;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: VIEW0,
    dispose(): void {
      tex.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}

/** 앞에서 본 (x, y) 윤곽 */
function planShapeXY(pts: V2[]): THREE.Shape {
  return shapeFrom(pts);
}
