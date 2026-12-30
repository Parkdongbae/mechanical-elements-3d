// 190 승강기의 두 짝 문 — 정면(x 오른쪽, y 높이, z 승강장 쪽). 1 = 1 m. 설계표 190.md · 식 k190.ts. 소리 없음.
// 문 위의 톱니 벨트는 고리라서 위 줄과 아래 줄이 반대로 흐른다. 위 줄에 왼문, 아래 줄에 오른문을 물리면
// 모터 하나로 두 문이 동시에 반대쪽으로 미끄러진다. 문 두 짝은 벽 뒤로 들어간다.
// 겉모습은 승강장 벽(문 위 덮개만 떼어 냄), 나머지 단계는 벽을 치우고 승강기 칸 문 장치를 본다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, chrome, copper, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, pathFrom, rodProfile, roundedRect, shapeFrom, sweep, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k190';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const CUT = 0xf2c79b;

function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  t.castShadow = false;
  parent.add(t);
  return t;
}

/** 모서리를 둥글린 판(x0~x1, y0~y1, z0~z1) */
function slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.006, c = 0.003): THREE.BufferGeometry {
  const bev = Math.min(c, (z1 - z0) * 0.3);
  const g = extrude(roundedRect(x0 + bev, y0 + bev, x1 - bev, y1 - bev, r), z1 - z0, bev, 8);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 축이 z 인 회전체(단면 (r, z)) */
function lathZ(profile: V2[], segs = 40): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateX(Math.PI / 2);
  return g;
}

function disc(r: number, z0: number, z1: number, c = 0.003): THREE.BufferGeometry {
  return lathZ(rodProfile(r, z0, z1, c, c), 32);
}

/** 바퀴 두 개를 감은 벨트의 길(반시계). at(u) = 길이 u 자리의 점과 진행 방향 */
function twoWheelPath(c1: V2, r1: number, c2: V2, r2: number): { len: number; at: (u: number) => { x: number; y: number; a: number } } {
  const dx = c2[0] - c1[0];
  const dy = c2[1] - c1[1];
  const D = Math.hypot(dx, dy);
  const phi = Math.atan2(dy, dx);
  const beta = Math.acos((r1 - r2) / D);
  const a1 = phi + beta; // 첫 바퀴 호: a1 → a1 + L1
  const s1 = TAU - 2 * beta;
  const s2 = 2 * beta;
  const line = D * Math.sin(beta);
  const l1 = r1 * s1;
  const l2 = r2 * s2;
  const len = l1 + l2 + 2 * line;
  const on = (c: V2, r: number, a: number): { x: number; y: number; a: number } => ({ x: c[0] + r * Math.cos(a), y: c[1] + r * Math.sin(a), a: a + Math.PI / 2 });
  const lerp = (p: { x: number; y: number }, q: { x: number; y: number }, k: number): { x: number; y: number; a: number } => ({
    x: p.x + (q.x - p.x) * k,
    y: p.y + (q.y - p.y) * k,
    a: Math.atan2(q.y - p.y, q.x - p.x)
  });
  return {
    len,
    at(u: number) {
      let s = ((u % len) + len) % len;
      if (s < l1) return on(c1, r1, a1 + s / r1);
      s -= l1;
      if (s < line) return lerp(on(c1, r1, phi - beta), on(c2, r2, phi - beta), s / line);
      s -= line;
      if (s < l2) return on(c2, r2, phi - beta + s / r2);
      s -= l2;
      return lerp(on(c2, r2, phi + beta), on(c1, r1, a1), s / line);
    }
  };
}

/** 벨트 띠(가운데선에서 ±h, 두께 z0~z1) */
function bandGeo(path: ReturnType<typeof twoWheelPath>, h: number, z0: number, z1: number, n = 400): THREE.BufferGeometry {
  const outer: V2[] = [];
  const inner: V2[] = [];
  for (let i = 0; i < n; i++) {
    const p = path.at((i / n) * path.len);
    // 반시계로 도는 길의 바깥 = 진행 방향의 오른쪽
    const nx = Math.sin(p.a);
    const ny = -Math.cos(p.a);
    outer.push([p.x + nx * h, p.y + ny * h]);
    inner.push([p.x - nx * h, p.y - ny * h]);
  }
  const s = shapeFrom(outer);
  s.holes.push(pathFrom(inner));
  const g = extrude(s, z1 - z0, 0, 4);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 방향 화살표(+x 를 가리킴, 가운데가 원점) */
function arrowGeo(len: number, w: number): THREE.BufferGeometry {
  const h = len / 2;
  const g = extrude(
    shapeFrom([
      [-h, -w * 0.45],
      [h - w * 2, -w * 0.45],
      [h - w * 2, -w * 1.15],
      [h, 0],
      [h - w * 2, w * 1.15],
      [h - w * 2, w * 0.45],
      [-h, w * 0.45]
    ]),
    0.006
  );
  return g;
}

export default function buildD190(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(2.8, 1.5);
  stand.position.z = -0.42;
  g.add(stand);

  // ───────────── 재질 ─────────────
  const matDoor = paint(0xe3e9ee, { roughness: 0.3, metalness: 0.55 });
  const matBrush = paint(0xc3ccd4, { roughness: 0.22, metalness: 0.7 });
  const matReturn = paint(0x6e7984, { roughness: 0.45, metalness: 0.45 });
  const matFrame = paint(0x66727e, { roughness: 0.3, metalness: 0.7 });
  const matWall = paint(0xd8d0c2, { roughness: 0.8, metalness: 0 });
  const matCut = paint(CUT, { roughness: 0.8, metalness: 0 });
  const matCab = paint(0xb98d63, { roughness: 0.55, metalness: 0 });
  const matCabFloor = paint(0x5b5650, { roughness: 0.7, metalness: 0.05 });
  const matMotor = paint(0x3f5a78, { roughness: 0.4, metalness: 0.45 });
  const matBelt = rubber({ color: 0x23262b });
  const matBlue = paint(BLUE, { roughness: 0.4, metalness: 0.2 });
  const matOrange = paint(ORANGE, { roughness: 0.4, metalness: 0.2 });
  const matRail = chrome();
  const matAlu = aluminum();
  const matSteel = steel();
  const matDark = darkSteel();
  const matMark = paint(0xf4f6f8, { roughness: 0.6, metalness: 0 });
  const matRoller = plastic(0xe8e4d8);

  // ───────────── 승강기 칸(문 뒤) ─────────────
  const car = named(new THREE.Group(), 'car');
  mesh(boxGeo(-0.86, 0.86, 0.18, 0.215, -1.0, -0.036), matCabFloor, car);
  mesh(boxGeo(-0.86, 0.86, 0.18, 2.36, -1.04, -1.0), matCab, car);
  mesh(boxGeo(-0.86, -0.82, 0.215, 2.36, -1.0, -0.06), matCab, car);
  mesh(boxGeo(0.82, 0.86, 0.215, 2.36, -1.0, -0.06), matCab, car);
  mesh(boxGeo(-0.86, 0.86, 2.36, 2.38, -1.04, -0.061), matReturn, car);
  // 벽판 이음 줄
  for (const x of [-0.29, 0.29]) mesh(boxGeo(x - 0.004, x + 0.004, 0.22, 2.35, -1.0, -0.996), matFrame, car);
  // 손잡이 난간과 받침
  const railH = mesh(cylGeo('x', 0.022, -0.62, 0.62, 1.12, -0.94), matRail, car);
  railH.name = 'handrail';
  for (const x of [-0.5, 0.5]) mesh(cylGeo('z', 0.012, -1.0, -0.94, x, 1.12), matRail, car);
  mesh(slab(-0.3, 0.3, 2.1, 2.2, -1.0, -0.985, 0.02), glow(0xfff4d8, 0.55), car);
  // 칸 앞벽(문 옆 두 판)과 그 위의 문 장치 기둥
  for (const k of [-1, 1]) {
    mesh(slab(Math.min(k * 0.47, k * 1.11), Math.max(k * 0.47, k * 1.11), 0.215, 2.36, -0.062, -0.034), matReturn, car);
    mesh(slab(Math.min(k * 1.07, k * 1.11), Math.max(k * 1.07, k * 1.11), 2.36, 2.63, -0.074, -0.044), matDark, car);
  }
  setMM(car, { kind: 'block' });
  g.add(car);

  // ───────────── 문턱(문 아래 홈) ─────────────
  const sillShape = shapeFrom([
    [-0.036, 0.18],
    [0.17, 0.18],
    [0.17, 0.215],
    [0.008, 0.215],
    [0.008, 0.195],
    [-0.008, 0.195],
    [-0.008, 0.215],
    [-0.036, 0.215]
  ]);
  const sillGeo = extrude(sillShape, 2.04, 0, 2);
  sillGeo.rotateY(-Math.PI / 2); // 윤곽 x → 세계 +z, 두께 → 세계 x
  const sill = named(mesh(sillGeo, matAlu), 'sill');
  g.add(sill);

  // ───────────── 문틀(승강장 쪽 스테인리스 틀) ─────────────
  const frame = named(new THREE.Group(), 'jamb');
  for (const k of [-1, 1]) mesh(slab(Math.min(k * 0.45, k * 0.51), Math.max(k * 0.45, k * 0.51), 0.215, 2.335, 0.07, 0.185, 0.008, 0.006), matFrame, frame);
  mesh(slab(-0.449, 0.449, 2.28, 2.335, 0.07, 0.185, 0.004, 0.006), matFrame, frame);
  setMM(frame, { kind: 'block' });
  g.add(frame);

  // ───────────── 승강장 벽(겉모습에서만) ─────────────
  const wall = named(new THREE.Group(), 'wall');
  const WZ0 = 0.075;
  const WZ1 = 0.17;
  const HX = 1.14; // 문 위 구멍(덮개를 떼어 낸 자리)
  const HY0 = 2.36;
  const HY1 = 2.99;
  const wallShape = shapeFrom([
    [-1.3, 0.18],
    [-1.02, 0.18], // 문턱이 지나는 자리는 문턱 윗면에서 시작
    [-1.02, 0.215],
    [-0.511, 0.215],
    [-0.511, 2.337],
    [0.511, 2.337],
    [0.511, 0.215],
    [1.02, 0.215],
    [1.02, 0.18],
    [1.3, 0.18],
    [1.3, 3.19],
    [-1.3, 3.19]
  ]);
  wallShape.holes.push(
    pathFrom([
      [-HX, HY0],
      [-HX, HY1],
      [HX, HY1],
      [HX, HY0]
    ])
  );
  const wallGeo = extrude(wallShape, WZ1 - WZ0, 0, 4);
  wallGeo.translate(0, 0, (WZ0 + WZ1) / 2);
  mesh(wallGeo, matWall, wall);
  // 잘린 면(살구색)
  mesh(boxGeo(-HX, HX, HY0 - 0.006, HY0 + 0.001, WZ0, WZ1 + 0.002), matCut, wall);
  mesh(boxGeo(-HX, HX, HY1 - 0.001, HY1 + 0.006, WZ0, WZ1 + 0.002), matCut, wall);
  mesh(boxGeo(-HX - 0.006, -HX + 0.001, HY0, HY1, WZ0, WZ1 + 0.002), matCut, wall);
  mesh(boxGeo(HX - 0.001, HX + 0.006, HY0, HY1, WZ0, WZ1 + 0.002), matCut, wall);
  // 층 표시기
  mesh(slab(-0.2, 0.2, 3.03, 3.16, WZ1, WZ1 + 0.012, 0.015), matDark, wall);
  const lcd = glow(0xff9a3c, 0.9);
  mesh(extrude(shapeFrom([[-0.11, 3.06], [-0.05, 3.06], [-0.08, 3.13]]), 0.006), lcd, wall).position.z = WZ1 + 0.015;
  const seg = (x0: number, x1: number, y0: number, y1: number): void => {
    mesh(boxGeo(x0, x1, y0, y1, WZ1 + 0.012, WZ1 + 0.017), lcd, wall);
  };
  seg(0.04, 0.09, 3.128, 3.14);
  seg(0.04, 0.09, 3.089, 3.101);
  seg(0.04, 0.09, 3.05, 3.062);
  seg(0.078, 0.09, 3.101, 3.128);
  seg(0.078, 0.09, 3.062, 3.089);
  // 부름 단추
  mesh(slab(0.71, 0.87, 1.02, 1.36, WZ1, WZ1 + 0.014, 0.03), matAlu, wall);
  const ringOff = mesh(lathZ([[0.042, 0], [0.056, 0], [0.056, 0.008], [0.05, 0.012], [0.042, 0.008], [0.042, 0]]), matFrame, wall);
  const ringOn = mesh(ringOff.geometry, glow(0xffb02e, 1.2), wall);
  ringOff.position.set(0.79, 1.19, WZ1 + 0.012);
  ringOn.position.copy(ringOff.position);
  ringOn.scale.setScalar(1.03);
  const button = named(mesh(lathZ(rodProfile(0.04, 0, 0.03, 0, 0.008)), matSteel), 'button');
  button.position.set(0.79, 1.19, WZ1 + 0.014);
  wall.add(button);
  const tri = mesh(extrude(shapeFrom([[-0.018, -0.012], [0.018, -0.012], [0, 0.018]]), 0.004), matDark, button);
  tri.position.z = 0.032;
  setMM(wall, { kind: 'block' });
  g.add(wall);

  // ───────────── 문 장치(고정): 보 · 레일 · 풀리 축 · 벨트 · 모터 ─────────────
  const header = named(new THREE.Group(), 'header');
  for (const y of [2.57, 2.615]) mesh(slab(-1.11, 1.11, y, y + 0.016, -0.074, -0.036), matDark, header);
  mesh(slab(-1.11, 1.11, 2.57, 2.631, -0.074, -0.064), matDark, header);
  for (const k of [-1, 1]) {
    // 레일 걸이: 보에서 아래로 내려온 판 + 앞으로 내민 핀
    mesh(slab(Math.min(k * 0.925, k * 0.968), Math.max(k * 0.925, k * 0.968), 2.405, 2.575, -0.036, -0.012), matDark, header);
    mesh(cylGeo('z', 0.011, -0.012, 0.037, k * 0.946, 2.42), matSteel, header);
    // 풀리 축과 너트
    mesh(cylGeo('z', 0.012, -0.064, 0.112, k * K.PX, K.BY), matSteel, header);
    mesh(cylGeo('z', 0.02, 0.112, 0.126, k * K.PX, K.BY, 6), matDark, header);
  }
  const rail = named(mesh(slab(-0.972, 0.972, 2.405, 2.435, 0.037, 0.053, 0.004, 0.003), matRail), 'rail');
  header.add(rail);
  setMM(header, { kind: 'block' });
  g.add(header);

  // 문 벨트(가운데선 = 길이 u, 아래 줄 가운데가 왼쪽 끝으로 가는 시계 방향을 + 로 쓴다)
  const mainPath = twoWheelPath([-K.PX, K.BY], K.BELT_R, [K.PX, K.BY], K.BELT_R);
  const belt = named(mesh(bandGeo(mainPath, 0.004, 0.072, 0.098), matBelt), 'belt');
  g.add(belt);
  const NT = Math.round(K.LOOP / K.PITCH);
  const teeth = new THREE.InstancedMesh(boxGeo(-0.0045, 0.0045, -0.003, 0.003, 0.073, 0.097), matBelt, NT);
  teeth.name = 'beltTeeth';
  const marks = new THREE.InstancedMesh(boxGeo(-0.006, 0.006, -0.0025, 0.0025, 0.098, 0.0995), matMark, Math.floor(NT / 6));
  marks.name = 'beltMarks';
  teeth.frustumCulled = false;
  marks.frustumCulled = false;
  g.add(teeth, marks);

  // 모터(축 = z) + 작은 벨트
  const motor = named(new THREE.Group(), 'motor');
  motor.position.set(K.MOTOR_X, K.MOTOR_Y, 0);
  mesh(lathZ([[0, -0.17], [0.07, -0.17], [0.082, -0.158], [0.082, -0.028], [0.07, -0.014], [0.028, -0.014], [0.028, -0.004], [0, -0.004]]), matMotor, motor);
  const fins: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 18; i++) {
    const f = boxGeo(0.078, 0.094, -0.004, 0.004, -0.15, -0.036);
    f.rotateZ((i / 18) * TAU);
    fins.push(f);
  }
  mesh(merge(fins), matMotor, motor);
  mesh(slab(-0.04, 0.04, 0.088, 0.13, -0.13, -0.06), matDark, motor);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    mesh(disc(0.008, -0.016, -0.008, 0.002), matSteel, motor).position.set(0.052 * Math.cos(a), 0.052 * Math.sin(a), 0);
  }
  setMM(motor, { kind: 'block' });
  g.add(motor);
  // 모터 받침(보 위) · 전선
  const motorFoot = named(mesh(slab(K.MOTOR_X - 0.06, K.MOTOR_X + 0.06, 2.628, K.MOTOR_Y - 0.0935, -0.14, -0.044), matDark), 'motorFoot');
  g.add(motorFoot);
  const wire = (dz: number, mat: THREE.Material): void => {
    const curve = new THREE.CatmullRomCurve3([
      v3(K.MOTOR_X + 0.03, K.MOTOR_Y + 0.11, -0.095 + dz),
      v3(K.MOTOR_X + 0.14, K.MOTOR_Y + 0.14, -0.09 + dz),
      v3(-0.55, 2.76, -0.07 + dz),
      v3(-0.45, 2.632, -0.055 + dz)
    ]);
    const n = 40;
    const pts = curve.getSpacedPoints(n);
    const fr = curve.computeFrenetFrames(n, false);
    const ring: V2[] = [];
    for (let i = 0; i < 8; i++) ring.push([0.007 * Math.cos((i / 8) * TAU), 0.007 * Math.sin((i / 8) * TAU)]);
    g.add(mesh(sweep(pts, fr.normals, fr.binormals, ring, false), mat));
  };
  wire(-0.012, copper());
  wire(0.012, matBelt);
  const drivePath = twoWheelPath([-K.PX, K.BY], K.BIG_R, [K.MOTOR_X, K.MOTOR_Y], K.SMALL_R);
  const driveBelt = named(mesh(bandGeo(drivePath, 0.0035, 0.001, 0.018, 200), matBelt), 'driveBelt');
  g.add(driveBelt);
  const dMarks = new THREE.InstancedMesh(boxGeo(-0.006, 0.006, -0.0025, 0.0025, 0.018, 0.0195), matMark, 10);
  dMarks.frustumCulled = false;
  g.add(dMarks);

  // ───────────── 도는 바퀴 ─────────────
  /** 살이 난 바퀴(둥근 구멍 n 개) */
  const spoked = (r: number, rIn: number, hole: number, n: number, z0: number, z1: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r, 0, TAU, false);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      s.holes.push(circlePath(rIn * Math.cos(a), rIn * Math.sin(a), hole));
    }
    s.holes.push(circlePath(0, 0, 0.0125));
    const geo = extrude(s, z1 - z0, 0.0015, 16);
    geo.translate(0, 0, (z0 + z1) / 2);
    return geo;
  };
  // 문 벨트 풀리: 잇수 16 (홈에 벨트 이가 들어간다)
  const toothed = (): THREE.BufferGeometry => {
    const pts: V2[] = [];
    const step = TAU / K.TEETH;
    for (let i = 0; i < K.TEETH; i++) {
      const c = i * step;
      const push = (r: number, da: number): number => pts.push([r * Math.cos(c + da), r * Math.sin(c + da)]);
      push(0.0445, -0.1);
      push(0.0445, 0.1);
      push(0.0508, 0.12);
      push(0.0508, step - 0.12);
    }
    const s = shapeFrom(pts);
    s.holes.push(circlePath(0, 0, 0.0125));
    const geo = extrude(s, 0.03, 0, 4);
    geo.translate(0, 0, 0.085);
    return geo;
  };
  const toothGeo = toothed();
  const flangeBack = lathZ([[0.0125, 0.064], [0.064, 0.064], [0.064, 0.07], [0.0125, 0.07], [0.0125, 0.064]]);
  const mkPulley = (name: string, px: number): THREE.Group => {
    const pg = named(new THREE.Group(), name);
    pg.position.set(px, K.BY, 0);
    setMM(pg, { kind: 'wheel', axis: 'z' });
    mesh(toothGeo, matAlu, pg);
    mesh(flangeBack, matAlu, pg);
    // 앞 테는 벨트 이가 보이게 살 셋만 둔다
    for (let i = 0; i < 3; i++) {
      const spoke = boxGeo(0.012, 0.042, -0.005, 0.005, 0.1, 0.106);
      spoke.rotateZ((i / 3) * TAU);
      mesh(spoke, matSteel, pg);
    }
    mesh(lathZ([[0.0125, 0.099], [0.02, 0.099], [0.02, 0.109], [0.0125, 0.109], [0.0125, 0.099]]), matSteel, pg);
    mesh(disc(0.007, 0.105, 0.11, 0.0015), glow(0xe0392e, 0.7), pg).position.set(0.033, 0, 0);
    g.add(pg);
    return pg;
  };
  const pulleyL = mkPulley('pulleyL', -K.PX);
  const pulleyR = mkPulley('pulleyR', K.PX);
  const bigWheel = named(mesh(spoked(K.BIG_R - 0.004, 0.045, 0.017, 5, -0.001, 0.02), matSteel), 'bigWheel');
  bigWheel.position.set(-K.PX, K.BY, 0);
  setMM(bigWheel, { kind: 'wheel', axis: 'z' });
  g.add(bigWheel);
  const smallWheel = named(new THREE.Group(), 'smallWheel');
  smallWheel.position.set(K.MOTOR_X, K.MOTOR_Y, 0);
  setMM(smallWheel, { kind: 'wheel', axis: 'z' });
  mesh(disc(K.SMALL_R - 0.0038, -0.002, 0.021, 0.002), matAlu, smallWheel);
  mesh(boxGeo(-0.003, 0.003, -0.019, 0.019, 0.021, 0.024), matDark, smallWheel);
  mesh(disc(0.007, 0.021, 0.029, 0.002), matSteel, smallWheel);
  g.add(smallWheel);

  // ───────────── 두 짝 문(문 뒤판·테·고무 날·아래 안내발) ─────────────
  const mkDoor = (name: string, inner: 1 | -1): THREE.Group => {
    const d = named(new THREE.Group(), name);
    mesh(slab(-0.229, 0.229, 0.219, 2.33, -0.018, 0.018, 0.006, 0.004), matDoor, d);
    // 맞닿는 쪽 고무 날
    mesh(slab(Math.min(inner * 0.216, inner * 0.2295), Math.max(inner * 0.216, inner * 0.2295), 0.23, 2.32, 0.016, 0.0188, 0.001, 0.0005), matBelt, d);
    // 발 닿는 띠 판
    mesh(slab(-0.2, 0.2, 0.25, 0.38, 0.016, 0.0184, 0.004, 0.0008), matReturn, d);
    // 스테인리스 결(세로 줄)
    for (const x of [-0.13, -0.08, 0.09]) mesh(boxGeo(x - 0.005, x + 0.005, 0.42, 2.29, 0.0178, 0.0184), matBrush, d);
    // 문턱 홈에 끼는 안내발
    for (const x of [-0.14, 0.14]) mesh(boxGeo(x - 0.03, x + 0.03, 0.198, 0.221, -0.0055, 0.0055), matDark, d);
    g.add(d);
    return d;
  };
  const panelL = mkDoor('panelL', 1);
  const panelR = mkDoor('panelR', -1);

  // ───────────── 문 걸이(굴림바퀴 2 + 아래 받침 바퀴 2 + 벨트 물림쇠) ─────────────
  const R_ROLL = 0.035;
  // turn = 걸이가 흐른 거리 1 만큼 갈 때 바퀴가 도는 각(레일 위·아래에서 구르는 방향이 반대)
  const rollers: { obj: THREE.Group; turn: number }[] = [];
  const rollerGeo = lathZ([[0.008, 0.0305], [0.042, 0.0305], [0.042, 0.0362], [R_ROLL, 0.0366], [R_ROLL, 0.0534], [0.042, 0.0538], [0.042, 0.059], [0.008, 0.059], [0.008, 0.0305]]);
  const mkHanger = (name: string, runY: number, mat: THREE.Material, side: 1 | -1): THREE.Group => {
    const h = named(new THREE.Group(), name);
    mesh(slab(-0.18, 0.18, 2.3, 2.49, 0.019, 0.03, 0.02, 0.002), mat, h);
    for (const x of [-0.13, -0.045, 0.045, 0.13]) mesh(disc(0.01, 0.029, 0.037, 0.002), matSteel, h).position.set(x, 2.318, 0);
    for (const x of [-0.13, 0.13]) {
      const rg = new THREE.Group();
      rg.position.set(x, 2.435 + R_ROLL, 0);
      setMM(rg, { kind: 'wheel', axis: 'z' });
      mesh(rollerGeo, matRoller, rg);
      mesh(disc(0.011, 0.029, 0.065, 0.002), matDark, rg);
      mesh(boxGeo(-0.003, 0.003, 0.014, 0.031, 0.059, 0.0605), matDark, rg);
      h.add(rg);
      rollers.push({ obj: rg, turn: -side / R_ROLL });
      const up = new THREE.Group();
      up.position.set(x, 2.405 - 0.0185, 0);
      mesh(lathZ([[0.005, 0.038], [0.018, 0.038], [0.018, 0.052], [0.005, 0.052], [0.005, 0.038]], 24), matRoller, up);
      mesh(disc(0.007, 0.029, 0.056, 0.0015), matDark, up);
      h.add(up);
      rollers.push({ obj: up, turn: side / 0.018 });
    }
    // 벨트 물림쇠: 뒤로 올라간 팔 + 벨트를 위아래에서 무는 턱 + 조임 볼트
    mesh(slab(-0.022, 0.022, 2.47, runY + 0.016, 0.0305, 0.047, 0.006), mat, h);
    mesh(boxGeo(-0.032, 0.032, runY + 0.0062, runY + 0.016, 0.047, 0.104), mat, h);
    mesh(boxGeo(-0.032, 0.032, runY - 0.016, runY - 0.0062, 0.047, 0.104), mat, h);
    for (const x of [-0.018, 0.018]) mesh(disc(0.0065, 0.104, 0.11, 0.0012), matSteel, h).position.set(x, runY + 0.011, 0);
    g.add(h);
    return h;
  };
  const hangerL = mkHanger('hangerL', K.BY + K.BELT_R, matBlue, -1); // 위 줄
  const hangerR = mkHanger('hangerR', K.BY - K.BELT_R, matOrange, 1); // 아래 줄

  // ───────────── 방향 화살표(움직일 때만) ─────────────
  const mkArrow = (name: string, color: number, len: number, w: number, parent: THREE.Object3D): THREE.Mesh => {
    const a = named(mesh(arrowGeo(len, w), glow(color, 0.75)), name);
    a.castShadow = false;
    setMM(a, { kind: 'arrow' });
    parent.add(a);
    return a;
  };
  const arrBeltUp = mkArrow('arrowBeltUp', BLUE, 0.22, 0.012, g);
  arrBeltUp.position.set(-0.33, K.BY + 0.026, 0.09);
  const arrBeltLow = mkArrow('arrowBeltLow', ORANGE, 0.22, 0.012, g);
  arrBeltLow.position.set(0.33, K.BY - 0.026, 0.09);
  const arrDoorL = mkArrow('arrowDoorL', BLUE, 0.26, 0.026, panelL);
  arrDoorL.position.set(0.08, 1.7, 0.03);
  const arrDoorR = mkArrow('arrowDoorR', ORANGE, 0.26, 0.026, panelR);
  arrDoorR.position.set(-0.08, 1.7, 0.03);

  // ───────────── 지시선 끝 표식 ─────────────
  const tDoor = addTip('t_door', panelL, 0.17, 1.45, 0.02);
  const tPanelL = addTip('t_panelL', panelL, 0, 1.25, 0.02);
  const tPanelR = addTip('t_panelR', panelR, 0, 1.25, 0.02);
  const tBelt0 = addTip('t_belt', belt, 0.8, K.BY + K.BELT_R, 0.1); // 걸이가 오지 않는 자리
  const tMotor = addTip('t_motor', motor, -0.04, 0.06, -0.01);
  const tPulley = addTip('t_pulley', header, K.PX, K.BY + 0.02, 0.127);
  const tJamb = addTip('t_jamb', frame, 0.48, 0.75, 0.187);
  const tButton = addTip('t_button', wall, 0.79, 1.19, 0.22);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    x: number;
    y: number;
    z: number;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '엘리베이터 문', target: tDoor, k: 1.0, x: -0.87, y: 1.7, z: 0.3 },
    { st: 0, text: '벨트', target: tBelt0, k: 1.0, x: 0.5, y: 2.87, z: 0.3 },
    { st: 0, text: '모터', target: tMotor, k: 1.0, x: -0.36, y: 2.93, z: 0.3 },
    { st: 0, text: '부름 단추', target: tButton, k: 1.0, x: 0.9, y: 0.7, z: 0.3 },
    { st: 1, text: '풀리', target: tPulley, k: 0.65, x: 1.02, y: 2.89, z: 0.32 },
    { st: 1, text: '벨트', target: tBelt0, k: 0.65, x: 0.45, y: 2.89, z: 0.32 },
    { st: 1, text: '모터', target: tMotor, k: 0.65, x: -0.4, y: 2.95, z: 0.32 },
    { st: 2, text: '왼쪽 문', target: tPanelL, k: 0.9, x: -0.4, y: 0.9, z: 0.3 },
    { st: 2, text: '오른쪽 문', target: tPanelR, k: 0.9, x: 0.4, y: 0.9, z: 0.3 },
    { st: 2, text: '문틀', target: tJamb, k: 0.9, x: 0.95, y: 0.42, z: 0.3 }
  ];
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${td.st}_${td.text}`;
    const sp = tag(td.text, v3(0, 0, 0));
    sp.userData.leaderStill = td.text === '풀리'; // 도는 부품: 선 끝을 처음 자리에 둔다
    w.add(leaderTo(sp, td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.x, td.y, td.z);
    g.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let auto = true; // 처음 = 자동 시연, resetControls 로 돌아옴
  let doorV = 50; // 슬라이더 값(0 닫힘 ~ 100 열림)
  let sCur = 0;
  let dir = 0; // +1 여는 중, -1 닫는 중

  const dummy = new THREE.Object3D();
  const place = (im: THREE.InstancedMesh, i: number, x: number, y: number, a: number): void => {
    dummy.position.set(x, y, 0);
    dummy.rotation.set(0, 0, a);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
  };
  // 벨트가 d 만큼 흐르면(위 줄이 왼쪽, 아래 줄이 오른쪽 = 반시계) 반시계 길의 u 도 d 만큼 는다.
  // u0 = 아래 줄 오른쪽 끝(x = +PX)의 길이 자리: 이가 풀리 홈에 맞는 기준
  const u0 = (() => {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < 4000; i++) {
      const u = (i / 4000) * mainPath.len;
      const p = mainPath.at(u);
      const gap = Math.hypot(p.x - K.PX, p.y - (K.BY - K.BELT_R));
      if (gap < bd) {
        bd = gap;
        best = u;
      }
    }
    return best;
  })();

  const apply = (): void => {
    sCur = auto ? K.sOf(tm) : K.sOfControl(doorV);
    const d = sCur * K.TRAVEL; // 벨트가 흐른 길이
    const ang = d / K.BELT_R;
    pulleyL.rotation.z = ang;
    pulleyR.rotation.z = ang;
    bigWheel.rotation.z = ang;
    const driveD = ang * K.BIG_R;
    smallWheel.rotation.z = driveD / K.SMALL_R;
    for (let i = 0; i < NT; i++) {
      const p = mainPath.at(u0 + i * K.PITCH + d);
      const nx = -Math.sin(p.a);
      const ny = Math.cos(p.a); // 안쪽
      place(teeth, i, p.x + nx * 0.0068, p.y + ny * 0.0068, p.a);
      if (i % 6 === 0 && i / 6 < marks.count) place(marks, i / 6, p.x, p.y, p.a);
    }
    teeth.instanceMatrix.needsUpdate = true;
    marks.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < dMarks.count; i++) {
      const p = drivePath.at((i / dMarks.count) * drivePath.len + driveD);
      place(dMarks, i, p.x, p.y, p.a);
    }
    dMarks.instanceMatrix.needsUpdate = true;

    const lx = K.panelLX(sCur);
    const rx = K.panelRX(sCur);
    panelL.position.x = lx;
    panelR.position.x = rx;
    hangerL.position.x = lx;
    hangerR.position.x = rx;
    for (const r of rollers) r.obj.rotation.z = r.turn * d;

    const press = auto ? K.pressOf(tm) : 0;
    button.position.z = WZ1 + 0.014 - press * 0.014;
    const lit = auto && K.lampOf(tm);
    ringOn.visible = lit;
    ringOff.visible = !lit;

    dir = auto ? Math.sign(K.sOf(tm + 0.02) - K.sOf(tm - 0.02)) : 0;
    const moving = dir !== 0;
    arrBeltLow.visible = arrBeltUp.visible = arrDoorL.visible = arrDoorR.visible = moving;
    arrBeltUp.rotation.z = arrDoorL.rotation.z = dir > 0 ? Math.PI : 0;
    arrBeltLow.rotation.z = arrDoorR.rotation.z = dir > 0 ? 0 : Math.PI;

    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      wraps[i]!.visible = td.st === stage;
      if (td.st === 0 && td.text === '엘리베이터 문') {
        // 문을 따라가고, 거의 벽 뒤로 들어가면 숨긴다
        wraps[i]!.position.x = lx - 0.62;
        if (sCur > 0.75) wraps[i]!.visible = false;
      }
      if (td.st === 2 && td.text === '왼쪽 문') wraps[i]!.position.x = lx - 0.24;
      if (td.st === 2 && td.text === '오른쪽 문') wraps[i]!.position.x = rx + 0.24;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    wall.visible = stage === 0;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const phase = auto ? K.phaseOf(tm) : sCur > 0.98 ? '열림' : sCur < 0.02 ? '닫힘' : '고정';
    const out: MovementNote[] = [];
    out.push({ label: '문', value: phase });
    out.push({ label: '열림 정도', value: `${Math.round(sCur * 100)}%` });
    out.push({ label: '벨트 각', value: `${Math.round(((sCur * K.TRAVEL) / K.BELT_R) * (180 / Math.PI))}°` });
    const principle = [
      '벨트가 돌면 두 짝 문이 동시에 열려요.',
      '위 줄과 아래 줄이 서로 반대로 흘러요.',
      '왼문은 왼쪽으로, 오른문은 오른쪽으로 미끄러져요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '벨트와 모터가 보이게 문 위 덮개를 떼어 냈어요.' });
    out.push({ label: '메모', value: '실제로 모터는 승강기 칸 문에 있고, 층의 문은 거기에 걸려 함께 열려요. 여기서는 한 겹만 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '벨트가 돌면 두 짝 문이 동시에 열려요.', view: { pos: [0.9, 2.0, 5.05], target: [0, 1.62, 0] } },
      { id: 'belt', label: '벨트와 풀리', hint: '위 줄과 아래 줄이 서로 반대로 흘러요.', view: { pos: [0.3, 2.72, 2.75], target: [0, 2.47, 0] } },
      { id: 'open', label: '열리고 닫힘', hint: '왼문은 왼쪽으로, 오른문은 오른쪽으로 미끄러져요.', view: { pos: [0.6, 1.9, 4.5], target: [0, 1.5, 0] } }
    ],
    setStage,
    controls: [{ id: 'door', label: '문', min: 0, max: 100, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '닫기', values: { door: 0 } },
      { label: '열기', values: { door: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'door') return;
      auto = false;
      doorV = K.clamp(v, 0, 100);
      apply();
    },
    resetControls(): void {
      // 지금 열린 만큼에서 이어지게 자동 시각을 맞춘다
      if (!auto) tm = K.timeOfS(K.sOfControl(doorV));
      auto = true;
      doorV = 50;
      apply();
    },
    isManual: () => !auto,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.9, 2.0, 5.05], target: [0, 1.62, 0] },
    dispose(): void {
      teeth.dispose();
      marks.dispose();
      dMarks.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
