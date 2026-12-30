// 172 가위 모양 차 받침 — 마름모 잭(시저 잭). 크랭크가 가로 나사를 돌리면 양옆 이음이 가운데로 모이고,
// 팔 넷(아래 둘·위 둘)이 일어서며 받침대가 차 문턱을 들어 올린다. 팔 끝 톱니가 맞물려 두 팔이 똑같이 선다.
// 설계표 docs/modern100-sheets/172.md · 식 kit/k172.ts. 1칸 ≈ 20cm. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { brass, chrome, darkSteel, glow, paint, rubber, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, roundedRect, shapeFrom, stadiumShape, trapezoidThread, tubeProfile, rodProfile, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k172';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const HW = 0.055;        // 팔 반폭
const RJ = 0.07;         // 옆 이음 쪽 끝 반지름
const PIN_R = 0.03;      // 핀 반지름
const TOOTH_P = 30;      // 톱니 간격(도) — 피치 반지름 D 에 12이
const R_TIP = K.D + 0.013;
const R_ROOT = K.D - 0.017;
const CRANK_R = 0.22;    // 크랭크 반지름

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
  t.castShadow = false;
  t.receiveShadow = false;
  parent.add(t);
  return t;
}

/** 판: 모양을 z0 ~ z1 두께로(모서리 살짝 깎음) */
function plateZ(shape: THREE.Shape, z0: number, z1: number, c = 0.003): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, 20);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 축이 x 인 회전체: 단면 (r, x) */
function lathX(profile: V2[], segs = 40): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}
/** 축이 z 인 회전체: 단면 (r, z) */
function lathZ(profile: V2[], segs = 32): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateX(Math.PI / 2);
  return g;
}

/** 머리 달린 핀(축 z, 가운데가 원점, 양 끝 머리) */
function pinGeo(z0: number, z1: number, r = PIN_R): THREE.BufferGeometry {
  return lathZ([[0, -z1 - 0.004], [r + 0.012, -z1 - 0.004], [r + 0.016, -z1 + 0.008], [r + 0.016, -z0], [r, -z0], [r, z0], [r + 0.016, z0], [r + 0.016, z1 - 0.008], [r + 0.012, z1 + 0.004], [0, z1 + 0.004]]);
}

/**
 * 팔 옆판 윤곽(팔 로컬: 아래/위 핀 = 원점, 옆 이음 핀 = (L, 0)). 원점 쪽 끝에는 [from, to] 도에 톱니(가운데 a0 + 30k)
 */
function cheekShape(from: number, to: number, a0: number): THREE.Shape {
  const L = K.L;
  const pts: V2[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (-90 + (180 * i) / 16) * DEG;
    pts.push([L + RJ * Math.cos(a), RJ * Math.sin(a)]);
  }
  pts.push([L - 0.13, HW], [0.14, HW]);
  for (let phi = 90; phi <= 270; phi += 1) {
    let r = R_ROOT;
    const c = a0 + TOOTH_P * Math.round((phi - a0) / TOOTH_P);
    if (c >= from && c <= to) {
      const d = Math.abs(phi - c);
      if (d <= 4.4) r = R_TIP;
      else if (d < 8.5) r = R_TIP + ((R_ROOT - R_TIP) * (d - 4.4)) / 4.1;
    }
    pts.push([r * Math.cos(phi * DEG), r * Math.sin(phi * DEG)]);
  }
  pts.push([0.14, -HW], [L - 0.13, -HW]);
  const s = shapeFrom(pts);
  s.holes.push(circlePath(0, 0, PIN_R + 0.001), circlePath(L, 0, PIN_R + 0.001));
  return s;
}

/** 팔 하나: 눌러 만든 ㄷ 모양 강판(옆판 둘 + 바깥쪽 등판 + 옆판의 보강 돋움) */
function buildArm(name: string, zc: number, from: number, to: number, a0: number, outer: 1 | -1, mat: THREE.Material): THREE.Group {
  const g = named(new THREE.Group(), name);
  const shape = cheekShape(from, to, a0);
  const cheeks = merge([plateZ(shape, zc - 0.008, zc + 0.008), plateZ(shape, -zc - 0.008, -zc + 0.008)]);
  g.add(named(mesh(cheeks, mat), `${name}Cheek`));
  const y0 = outer > 0 ? HW - 0.016 : -HW;
  const web = plateZ(roundedRect(0.2, y0, K.L - 0.17, y0 + 0.016, 0.006), -zc, zc);
  g.add(named(mesh(web, mat), `${name}Web`));
  const bead = stadiumShape(0.24, 0, K.L - 0.2, 0, 0.017);
  const beads = merge([plateZ(bead, zc + 0.006, zc + 0.016, 0.004), plateZ(bead, -zc - 0.016, -zc - 0.006, 0.004)]);
  g.add(named(mesh(beads, mat), `${name}Bead`));
  setMM(g, { kind: 'lever' });
  return g;
}

/** 세 줄 오른나사(축 x). 산 간격 LEAD/3, 한 바퀴에 LEAD 나아간다 */
function threadGeo(x0: number, x1: number, rMaj: number, depth: number): THREE.BufferGeometry {
  const pitch = K.LEAD / 3;
  const { profile, uSamples } = trapezoidThread(0.2, 0.25);
  const rows: { x: number; r: number }[] = [];
  for (let k = Math.floor((x0 - K.LEAD) / pitch) - 1; k <= Math.ceil(x1 / pitch); k++) {
    for (const u of uSamples) {
      const xb = (k + u) * pitch;
      if (xb + K.LEAD < x0 || xb > x1) continue;
      rows.push({ x: xb, r: rMaj - depth * (1 - profile(u)) });
    }
  }
  const SEG = 48;
  const pos: number[] = [];
  const idx: number[] = [];
  const n = rows.length;
  for (let i = 0; i <= SEG; i++) {
    const a = (i / SEG) * TAU;
    for (const row of rows) {
      const x = Math.min(x1, Math.max(x0, row.x + (K.LEAD * a) / TAU));
      pos.push(x, row.r * Math.cos(a), row.r * Math.sin(a));
    }
  }
  for (let i = 0; i < SEG; i++) {
    for (let j = 0; j < n - 1; j++) {
      const p = i * n + j;
      const q = (i + 1) * n + j;
      idx.push(p, q, p + 1, q, q + 1, p + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** 크랭크 막대: 점들을 잇되 모서리를 둥글게 */
function bentRod(pts: THREE.Vector3[], r: number, bend: number): THREE.BufferGeometry {
  const path = new THREE.CurvePath<THREE.Vector3>();
  let cur = pts[0]!;
  for (let i = 1; i < pts.length - 1; i++) {
    const c = pts[i]!;
    const a = c.clone().add(cur.clone().sub(c).setLength(bend));
    const b = c.clone().add(pts[i + 1]!.clone().sub(c).setLength(bend));
    path.add(new THREE.LineCurve3(cur, a));
    path.add(new THREE.QuadraticBezierCurve3(a, c, b));
    cur = b;
  }
  path.add(new THREE.LineCurve3(cur, pts[pts.length - 1]!));
  return new THREE.TubeGeometry(path, 120, r, 14, false);
}

export default function buildD172(): ModernModel {
  const g = new THREE.Group();
  // 바닥: 잭과 뒤쪽 바퀴가 함께 놓인 땅 — 차를 들면 바퀴가 바닥에서 뜬다
  const stand = floorStand(1.5, 4.3);
  stand.position.z = -1.72;
  const standShort = floorStand(1.5, 0.9); // 가위 단계(바퀴를 치운 때)
  const stands = named(new THREE.Group(), 'stands');
  setMM(stands, { kind: 'stand' });
  stands.add(stand, standShort);
  g.add(stands);

  // ───────────── 재질 ─────────────
  const matArm = paint(0xc4352b, { roughness: 0.38, metalness: 0.25 });
  const matFrame = darkSteel({ roughness: 0.45 });
  const matPin = chrome({ roughness: 0.22 });
  const matScrew = steel({ roughness: 0.3 });
  const matNut = brass();
  const matCrank = darkSteel({ roughness: 0.35 });
  const matGrip = rubber();
  const matCar = paint(0x8fb3d4, { roughness: 0.3 });
  const matSill = paint(0x6f8598, { roughness: 0.5 });

  // ───────────── 바닥판 + 아래 핀 받이(고정) ─────────────
  const baseG = named(new THREE.Group(), 'baseG');
  {
    const plate = extrude(roundedRect(-0.36, -0.24, 0.36, 0.24, 0.05), 0.025, 0.006, 16);
    plate.rotateX(-Math.PI / 2);
    plate.translate(0, 0.1925, 0);
    baseG.add(named(mesh(plate, matFrame), 'base'));
    // 가장자리를 접어 올린 테
    const rims = [1, -1].map((s) => {
      const r = extrude(roundedRect(-0.3, -0.018, 0.3, 0.018, 0.017), 0.022, 0.006, 8);
      r.translate(0, 0.214, s * 0.215);
      return r;
    });
    baseG.add(named(mesh(merge(rims), matFrame), 'baseRim'));
    // 두 핀 사이는 낮게 파서 맞물린 톱니가 보인다
    const cheek = shapeFrom([[-0.24, 0.2], [0.24, 0.2], [0.16, 0.345], [0.13, 0.375], [0.07, 0.375], [0.045, 0.34], [0.036, 0.255], [-0.036, 0.255], [-0.045, 0.34], [-0.07, 0.375], [-0.13, 0.375], [-0.16, 0.345]]);
    cheek.holes.push(circlePath(-K.D, K.YB, PIN_R + 0.001), circlePath(K.D, K.YB, PIN_R + 0.001));
    baseG.add(named(mesh(merge([plateZ(cheek, 0.094, 0.112), plateZ(cheek, -0.112, -0.094)]), matFrame), 'baseCheek'));
    for (const s of [-1, 1]) {
      const pin = named(mesh(pinGeo(0.112, 0.124), matPin), s < 0 ? 'pinBL' : 'pinBR');
      pin.position.set(s * K.D, K.YB, 0);
      baseG.add(pin);
    }
  }
  setMM(baseG, { kind: 'block' });
  g.add(baseG);

  // ───────────── 팔 넷 ─────────────
  const lowL = buildArm('lowL', 0.078, 180, 260, 0, 1, matArm);
  const lowR = buildArm('lowR', 0.078, 100, 180, 15, -1, matArm);
  const upL = buildArm('upL', 0.1, 100, 180, 0, -1, matArm);
  const upR = buildArm('upR', 0.1, 180, 260, 15, 1, matArm);
  lowL.position.set(-K.D, K.YB, 0);
  lowR.position.set(K.D, K.YB, 0);
  g.add(lowL, lowR, upL, upR);

  // ───────────── 옆 이음: 왼쪽 = 나사 너트, 오른쪽 = 나사 받이 ─────────────
  const joint = (name: string, half: number, mat: THREE.Material): THREE.Group => {
    const j = named(new THREE.Group(), name);
    j.add(named(mesh(lathX(tubeProfile(0.0345, 0.063, -half, half, 0.01)), mat), `${name}Block`));
    const stubs = [1, -1].map((s) => {
      const st = lathZ(rodProfile(PIN_R, 0.045, 0.118, 0, 0.004));
      const head = lathZ(rodProfile(PIN_R + 0.016, 0.11, 0.125, 0.004, 0.006));
      const m = merge([st, head]);
      if (s < 0) m.rotateY(Math.PI);
      return m;
    });
    j.add(named(mesh(merge(stubs), matPin), `${name}Pin`));
    setMM(j, { kind: 'block', axis: 'x' });
    return j;
  };
  const jointL = joint('jointL', 0.07, matNut);
  // 황동 나사 너트: 팔 밖으로 나온 육각 머리 둘
  jointL.add(named(mesh(merge([lathX(tubeProfile(0.035, 0.064, -0.118, -0.07, 0.006), 6), lathX(tubeProfile(0.035, 0.064, 0.07, 0.118, 0.006), 6)]), matNut), 'nutHex'));
  const jointR = joint('jointR', 0.05, matFrame);
  g.add(jointL, jointR);

  // ───────────── 나사 + 크랭크(함께 돈다) — 로컬 원점 = 오른쪽 이음 ─────────────
  const screwG = named(new THREE.Group(), 'screwG');
  {
    screwG.add(named(mesh(threadGeo(-2.045, -0.09, 0.0335, 0.009), matScrew), 'screw'));
    screwG.add(named(mesh(lathX(rodProfile(0.029, -0.095, 0.13, 0, 0.003)), matScrew), 'shank'));
    // 끝 멈춤 고리 · 받이 양쪽 칼라 · 육각 머리
    screwG.add(named(mesh(lathX(rodProfile(0.047, -2.072, -2.038, 0.008, 0.008)), matScrew), 'stopCollar'));
    const collars = merge([lathX(tubeProfile(0.028, 0.05, -0.076, -0.052, 0.006)), lathX(tubeProfile(0.028, 0.05, 0.052, 0.076, 0.006))]);
    screwG.add(named(mesh(collars, matScrew), 'collars'));
    const hex = lathX(rodProfile(0.048, 0.092, 0.132, 0.008, 0.008), 6);
    screwG.add(named(mesh(hex, matScrew), 'head'));
    const eye = named(mesh(new THREE.TorusGeometry(0.032, 0.012, 12, 32), matScrew), 'eye');
    eye.position.set(0.165, 0, 0);
    screwG.add(eye);
    const hook = new THREE.TorusGeometry(0.03, 0.01, 12, 32);
    hook.rotateX(Math.PI / 2);
    hook.translate(0.218, 0, 0);
    screwG.add(named(mesh(hook, matCrank), 'hook'));
    const rod = bentRod([v3(0.246, 0, 0), v3(0.38, 0, 0), v3(0.38, -CRANK_R, 0), v3(0.56, -CRANK_R, 0)], 0.018, 0.045);
    screwG.add(named(mesh(rod, matCrank), 'crankRod'));
    const grip = lathX([[0, 0.425], [0.028, 0.425], [0.036, 0.437], [0.03, 0.455], [0.028, 0.5], [0.031, 0.545], [0.037, 0.565], [0.03, 0.578], [0, 0.578]]);
    grip.translate(0, -CRANK_R, 0);
    screwG.add(named(mesh(grip, matGrip), 'crankGrip'));
  }
  setMM(screwG, { kind: 'shaft', axis: 'x' });
  g.add(screwG);

  // ───────────── 받침대(위 핀에 달림) — 로컬 원점 = 위 핀 높이 ─────────────
  const saddleG = named(new THREE.Group(), 'saddleG');
  {
    const cheek = shapeFrom([[-0.13, -0.055], [-0.052, -0.055], [-0.036, 0.055], [0.036, 0.055], [0.052, -0.055], [0.13, -0.055], [0.19, 0.03], [0.19, 0.118], [-0.19, 0.118], [-0.19, 0.03]]);
    cheek.holes.push(circlePath(-K.D, 0, PIN_R + 0.001), circlePath(K.D, 0, PIN_R + 0.001));
    saddleG.add(named(mesh(merge([plateZ(cheek, 0.114, 0.132), plateZ(cheek, -0.132, -0.114)]), matFrame), 'saddleCheek'));
    const top = extrude(roundedRect(-0.2, -0.135, 0.2, 0.135, 0.03), 0.028, 0.006, 12);
    top.rotateX(-Math.PI / 2);
    top.translate(0, 0.126, 0);
    saddleG.add(named(mesh(top, matFrame), 'saddleTop'));
    // 문턱 이음날을 무는 두 턱(사이 홈)
    const lug = (s: 1 | -1): THREE.BufferGeometry => {
      const sh = shapeFrom([[s * 0.017, 0.138], [s * 0.075, 0.138], [s * 0.052, 0.19], [s * 0.04, 0.196], [s * 0.022, 0.196], [s * 0.017, 0.19]]);
      return plateZ(sh, -0.115, 0.115, 0.004);
    };
    saddleG.add(named(mesh(merge([lug(1), lug(-1)]), matFrame), 'lugs'));
    for (const s of [-1, 1]) {
      const pin = named(mesh(pinGeo(0.132, 0.144), matPin), s < 0 ? 'pinTL' : 'pinTR');
      pin.position.set(s * K.D, 0, 0);
      saddleG.add(pin);
    }
  }
  setMM(saddleG, { kind: 'block' });
  g.add(saddleG);

  // ───────────── 차 옆 아랫부분(이음날 · 문턱 · 문 아랫부분 · 뒤쪽 바퀴집과 바퀴) ─────────────
  // carG = 차 옆모습(겉모습·받침대 단계), carShort = 앞쪽 한 토막만(가위 단계 — 바퀴가 마름모 뒤를 가리지 않게)
  const matCut = paint(0xf2c79b, { roughness: 0.6 });
  const matSeal = rubber();
  const CZ1 = 0.24;                 // 앞쪽 잘린 면
  const YCUT = 1.25;                // 위쪽 잘린 면
  const WR = 1.3;                   // 바퀴 반지름(26cm)
  const WY = 0.18 + WR - K.topY(0); // 내려간 자세에서 바퀴가 바닥에 닿는 높이
  const WZ = -2.3;
  /** 문턱과 문의 앞뒤로 긴 토막 */
  const carSide = (Z0: number, doorEnd: number): THREE.BufferGeometry[] => {
    const flange = plateZ(roundedRect(-0.014, 0.14, 0.014, 0.235, 0.006), Z0 + 0.02, CZ1 - 0.02);
    const sill = new THREE.Shape();
    sill.moveTo(-0.14, 0.222);
    sill.lineTo(0.12, 0.222);
    sill.quadraticCurveTo(0.21, 0.235, 0.22, 0.32);
    sill.lineTo(0.22, 0.4);
    sill.lineTo(-0.16, 0.4);
    sill.lineTo(-0.16, 0.25);
    sill.quadraticCurveTo(-0.158, 0.222, -0.14, 0.222);
    sill.holes.push(new THREE.Path([[-0.13, 0.25], [0.11, 0.25], [0.18, 0.275], [0.192, 0.33], [0.192, 0.374], [-0.13, 0.374]].map(([x, y]) => new THREE.Vector2(x!, y!))));
    const seal = plateZ(roundedRect(-0.14, 0.396, 0.205, 0.434, 0.006), Z0 + 0.005, CZ1 - 0.005);
    // 문: 바깥 철판과 안쪽 판 사이가 빈 통
    const door = new THREE.Shape();
    door.moveTo(-0.15, YCUT);
    door.lineTo(-0.15, 0.43);
    door.lineTo(0.2, 0.43);
    door.quadraticCurveTo(0.29, 0.47, 0.295, 0.58);
    door.quadraticCurveTo(0.31, 0.9, 0.255, YCUT);
    door.lineTo(0.22, YCUT);
    door.quadraticCurveTo(0.273, 0.9, 0.258, 0.59);
    door.quadraticCurveTo(0.254, 0.5, 0.185, 0.466);
    door.lineTo(-0.115, 0.466);
    door.lineTo(-0.115, YCUT);
    door.closePath();
    const molding = plateZ(roundedRect(0.27, 0.62, 0.322, 0.7, 0.02), doorEnd + 0.01, CZ1 - 0.01);
    // 앞쪽 잘린 면(살구색)
    const cut = merge([plateZ(sill, CZ1, CZ1 + 0.008, 0.001), plateZ(door, CZ1, CZ1 + 0.008, 0.001)]);
    return [flange, plateZ(sill, Z0, CZ1, 0.004), seal, plateZ(door, doorEnd, CZ1, 0.004), molding, cut];
  };
  const addSide = (grp: THREE.Group, pre: string, Z0: number, doorEnd: number): void => {
    const p = carSide(Z0, doorEnd);
    grp.add(named(mesh(p[0]!, matSill), `${pre}flange`));
    grp.add(named(mesh(p[1]!, matSill), `${pre}sill`));
    grp.add(named(mesh(p[2]!, matSeal), `${pre}seal`));
    grp.add(named(mesh(p[3]!, matCar), `${pre}door`));
    grp.add(named(mesh(p[4]!, matSeal), `${pre}molding`));
    grp.add(named(mesh(p[5]!, matCut), `${pre}cutFront`));
  };
  const carShort = named(new THREE.Group(), 'carShort');
  addSide(carShort, 's_', -0.46, -0.46);
  setMM(carShort, { kind: 'block' });
  g.add(carShort);

  const carG = named(new THREE.Group(), 'carG');
  {
    addSide(carG, '', -0.92, -0.62);
    const RA = 1.43; // 바퀴집 반지름
    const matSkin = paint(0x8fb3d4, { roughness: 0.3 });
    matSkin.side = THREE.DoubleSide;
    const skinX = (y: number): number => {
      const P: [number, number][] = [[0.25, 0.215], [0.32, 0.226], [0.42, 0.236], [0.48, 0.27], [0.58, 0.296], [0.75, 0.3], [0.9, 0.296], [1.1, 0.279], [YCUT, 0.255]];
      for (let i = 1; i < P.length; i++) {
        const [y1, x1] = P[i]!;
        const [y0, x0] = P[i - 1]!;
        if (y <= y1) return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
      }
      return P[P.length - 1]![1];
    };
    /** 바퀴 앞·뒤의 옆판: 한쪽은 곧은 끝 zEnd, 한쪽은 둥근 바퀴집 가장자리 */
    const fender = (s: 1 | -1, zEnd: number): THREE.BufferGeometry => {
      const pos: number[] = [];
      const idx: number[] = [];
      const NY = 30;
      const NZ = 6;
      for (const inset of [0, 0.03]) {
        const base = pos.length / 3;
        for (let i = 0; i <= NY; i++) {
          const y = 0.25 + ((YCUT - 0.25) * i) / NY;
          const za = WZ + s * Math.sqrt(RA * RA - (y - WY) * (y - WY));
          for (let j = 0; j <= NZ; j++) pos.push(skinX(y) - inset, y, za + ((zEnd - za) * j) / NZ);
        }
        for (let i = 0; i < NY; i++) {
          for (let j = 0; j < NZ; j++) {
            const a = base + i * (NZ + 1) + j;
            const b = a + NZ + 1;
            if (s > 0) idx.push(a, a + 1, b, b, a + 1, b + 1);
            else idx.push(a, b, a + 1, b, b + 1, a + 1);
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    };
    const lip = (s: 1 | -1): THREE.BufferGeometry => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const y = 0.25 + ((YCUT - 0.25) * i) / 20;
        pts.push(v3(skinX(y) - 0.012, y, WZ + s * Math.sqrt(RA * RA - (y - WY) * (y - WY))));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.024, 10, false);
    };
    const ZB = -4.05; // 뒤쪽 잘린 면
    carG.add(named(mesh(fender(1, -0.65), matSkin), 'fenderFront'));
    carG.add(named(mesh(fender(-1, ZB), matSkin), 'fenderRear'));
    carG.add(named(mesh(merge([lip(1), lip(-1)]), matSill), 'archLip'));
    // 바퀴집 안쪽(짙은 판) — 바퀴 앞뒤만
    const matLiner = paint(0x3b434b, { roughness: 0.8 });
    matLiner.side = THREE.DoubleSide;
    const liners = [1, -1].map((s) => {
      const pos: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= 20; i++) {
        const y = 0.27 + ((YCUT - 0.27) * i) / 20;
        const z = WZ + s * Math.sqrt(RA * RA - (y - WY) * (y - WY));
        pos.push(-0.62, y, z, skinX(y) - 0.02, y, z);
        if (i < 20) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    });
    carG.add(named(mesh(merge(liners), matLiner), 'liner'));
    // 차 바닥판(안쪽으로 이어지다 잘림)과 바퀴 축을 받치는 판
    const pan = shapeFrom([[-0.15, CZ1], [-0.42, CZ1], [-0.42, -0.6], [-1.0, -0.92], [-1.0, ZB], [-0.6, ZB], [-0.6, -0.92], [-0.15, -0.92]].map(([x, z]) => [x!, -z!] as V2));
    const panG = extrude(pan, 0.03, 0.004, 4);
    panG.rotateX(-Math.PI / 2);
    panG.translate(0, 0.33, 0);
    carG.add(named(mesh(panG, matSill), 'floorPan'));
    const knee = extrude(roundedRect(-0.22, 0.33, 0.22, WY + 0.2, 0.05), 0.05, 0.006, 8);
    knee.rotateY(Math.PI / 2);
    knee.translate(-0.78, 0, WZ);
    carG.add(named(mesh(knee, matFrame), 'axlePlate'));
    const axle = lathX(rodProfile(0.075, -0.8, -0.3, 0.01, 0.01));
    axle.translate(0, WY, WZ);
    carG.add(named(mesh(axle, matFrame), 'axleStub'));

    // 바퀴(차와 같은 높이에서 위가 잘림)
    const h = YCUT - WY;
    const arcPts = (r: number, rev: boolean): V2[] => {
      const a0 = Math.asin(h / r);
      const a1 = -Math.PI - a0;
      const out: V2[] = [];
      for (let i = 0; i <= 72; i++) {
        const k = rev ? 1 - i / 72 : i / 72;
        const a = a0 + (a1 - a0) * k;
        out.push([r * Math.cos(a), r * Math.sin(a)]);
      }
      return out;
    };
    /** 바퀴 옆모습 윤곽을 x0 ~ x1 두께로 */
    const plateX = (sh: THREE.Shape, x0: number, x1: number, c: number): THREE.BufferGeometry => {
      const geo = extrude(sh, x1 - x0, c, 32);
      geo.rotateY(Math.PI / 2);
      geo.translate((x0 + x1) / 2, WY, WZ);
      return geo;
    };
    const RI = 0.84;
    const ring = (r1: number, r0: number): THREE.Shape => shapeFrom([...arcPts(r1, false), ...arcPts(r0, true)]);
    const tire = merge([
      plateX(ring(WR - 0.022, RI), -0.45, 0.17, 0.01),
      plateX(ring(WR, RI + 0.06), -0.49, -0.3, 0.05),
      plateX(ring(WR, 1.1), -0.27, -0.155, 0.006),
      plateX(ring(WR, 1.1), -0.125, -0.01, 0.006),
      plateX(ring(WR, RI + 0.06), 0.02, 0.21, 0.05)
    ]);
    carG.add(named(mesh(tire, paint(0x3a3f45, { roughness: 0.9 })), 'tire'));
    const matRim = paint(0xd3d9df, { roughness: 0.32, metalness: 0.4 });
    const disc = shapeFrom(arcPts(RI + 0.002, false));
    for (let i = 0; i < 10; i++) {
      const a = (-90 + 36 * i) * DEG;
      if (0.55 * Math.sin(a) + 0.14 > h) continue;
      disc.holes.push(circlePath(0.55 * Math.cos(a), 0.55 * Math.sin(a), 0.115));
    }
    carG.add(named(mesh(merge([plateX(disc, 0.04, 0.085, 0.006), plateX(ring(RI + 0.03, RI - 0.07), 0.06, 0.18, 0.012)]), matRim), 'rim'));
    const capG = lathX([[0, 0.08], [0.24, 0.08], [0.235, 0.12], [0.16, 0.15], [0, 0.158]]);
    capG.translate(0, WY, WZ);
    carG.add(named(mesh(capG, matRim), 'hubCap'));
    const nuts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) {
      const a = (90 + 72 * i) * DEG;
      const n = lathX(rodProfile(0.036, 0.08, 0.125, 0.006, 0.008), 6);
      n.translate(0, WY + 0.33 * Math.sin(a), WZ + 0.33 * Math.cos(a));
      nuts.push(n);
    }
    carG.add(named(mesh(merge(nuts), matPin), 'lugNuts'));
    // 브레이크 원판(바퀴 구멍 사이로 보임)
    const discClip = shapeFrom(arcPts(0.83, false));
    carG.add(named(mesh(plateX(discClip, -0.32, -0.27, 0.004), matFrame), 'brakeDisc'));
    // 위쪽 잘린 면(살구색): 문 두 판 · 바퀴 앞뒤 옆판 · 타이어
    const top = (x0: number, x1: number, z0: number, z1: number, y = YCUT): THREE.BufferGeometry => {
      const c = extrude(roundedRect(x0, -z1, x1, -z0, Math.min(0.008, (x1 - x0) / 3)), 0.008, 0.001, 4);
      c.rotateX(-Math.PI / 2);
      c.translate(0, y + 0.004, 0);
      return c;
    };
    const wo = Math.sqrt(WR * WR - h * h);
    const wi = Math.sqrt(RI * RI - h * h);
    const za = Math.sqrt(RA * RA - h * h);
    carG.add(named(mesh(merge([
      top(-0.15, -0.115, -0.61, CZ1), top(0.22, 0.255, -0.61, CZ1),
      top(0.224, 0.256, WZ + za, -0.65), top(0.224, 0.256, ZB, WZ - za),
      top(-0.47, 0.19, WZ + wi, WZ + wo - 0.01), top(-0.47, 0.19, WZ - wo + 0.01, WZ - wi)
    ]), matCut), 'cutTop'));
  }
  setMM(carG, { kind: 'block' });
  g.add(carG);

  // ───────────── 손이 돌리는 방향 화살표(보라) ─────────────
  const arrowG = named(new THREE.Group(), 'crankArrow');
  setMM(arrowG, { kind: 'arrow' });
  const mkArrow = (dir: 1 | -1): THREE.Group => {
    const grp = new THREE.Group();
    const m = glow(PURPLE, 0.55);
    const R = 0.3;
    const a0 = -70 * DEG;
    const a1 = 75 * DEG;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i++) {
      const a = a0 + ((a1 - a0) * i) / 32;
      pts.push(v3(0, R * Math.cos(a), R * Math.sin(a)));
    }
    const arc = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.016, 10, false), m);
    const head = mesh(new THREE.ConeGeometry(0.048, 0.11, 20), m);
    const a = dir > 0 ? a1 : a0;
    head.position.set(0, R * Math.cos(a), R * Math.sin(a));
    head.quaternion.setFromUnitVectors(v3(0, 1, 0), v3(0, -Math.sin(a) * dir, Math.cos(a) * dir));
    arc.castShadow = false;
    head.castShadow = false;
    grp.add(arc, head);
    return grp;
  };
  const arrowUp = mkArrow(-1);   // 올릴 때: +x 둘레 음의 방향
  const arrowDown = mkArrow(1);
  arrowG.add(arrowUp, arrowDown);
  g.add(arrowG);

  // ───────────── 지시선 끝 ─────────────
  const tCrank = addTip('t_crank', screwG, 0.3, 0.018, 0);
  const tArm = addTip('t_arm', upL, K.L * 0.52, 0, 0.117);
  const tSaddle = addTip('t_saddle', saddleG, -0.17, 0.11, 0.135);
  const tScrew = addTip('t_screw', g, 0, 0, 0);
  const tNut = addTip('t_nut', jointL, -0.105, -0.02, 0.056);
  const tGear = addTip('t_gear', baseG, 0, K.YB + 0.03, 0.088);
  const tSill = addTip('t_sill', carG, -0.145, 0.33, 0.262);

  // ───────────── 이름표(따라다님) ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    at: (p: number) => [number, number, number];
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '크랭크', target: tCrank, k: 0.8, at: (p) => [K.jointX(p) + 0.75, K.jointY(p) + 0.22, 0.1] },
    { st: 0, text: '가위 팔', target: tArm, k: 0.8, at: (p) => [-K.jointX(p) - 0.12, K.topY(p) - 0.02, 0.2] },
    { st: 0, text: '받침대', target: tSaddle, k: 0.8, at: (p) => [-0.62, K.topY(p) + 0.24, 0.2] },
    { st: 0, text: '차 문턱', target: tSill, k: 0.8, at: (p) => [-0.72, K.topY(p) + 0.5, 0.2] },
    { st: 1, text: '나사', target: tScrew, k: 0.5, at: (p) => [0.02, K.jointY(p) + 0.19, 0.36] },
    { st: 1, text: '나사 너트', target: tNut, k: 0.5, at: (p) => [-K.jointX(p) - 0.04, K.jointY(p) - 0.25, 0.2] },
    { st: 1, text: '톱니', target: tGear, k: 0.5, at: () => [0.45, 0.27, 0.35] },
    { st: 2, text: '받침대', target: tSaddle, k: 0.5, at: (p) => [-0.5, K.topY(p) + 0.04, 0.3] },
    { st: 2, text: '차 문턱', target: tSill, k: 0.5, at: (p) => [-0.45, K.topY(p) + 0.46, 0.3] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps = TAGS.map((d) => {
    const w = named(new THREE.Group(), `label_${d.st}_${d.text}`);
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(d.k, d.k, 1);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let crankV = 0;
  let manualDir = 0;
  let manualAt = -1e9;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let blend: { p: number; t0: number } | null = null;
  let curP = 0;
  const follow: [number, number, number] = [0, 0, 0];

  const apply = (): void => {
    let p: number;
    let dir = 0; // 1 올림, −1 내림
    if (manual) {
      p = crankV / 100;
      if (performance.now() - manualAt < 700) dir = manualDir;
    } else {
      p = K.crank(tm);
      const d = K.crank(tm + 0.02) - K.crank(tm - 0.02);
      dir = d > 1e-5 ? 1 : d < -1e-5 ? -1 : 0;
      if (blend !== null) {
        const k = K.smooth((tm - blend.t0) / 0.6);
        if (k >= 1) blend = null;
        else {
          dir = p > blend.p ? 1 : -1;
          p = p + (blend.p - p) * (1 - k);
        }
      }
    }
    curP = p;
    const th = K.thRad(p);
    const xj = K.jointX(p);
    const yj = K.jointY(p);
    const yt = K.topY(p);
    lowL.rotation.z = Math.PI - th;
    lowR.rotation.z = th;
    upL.position.set(-K.D, yt, 0);
    upL.rotation.z = Math.PI + th;
    upR.position.set(K.D, yt, 0);
    upR.rotation.z = -th;
    jointL.position.set(-xj, yj, 0);
    jointR.position.set(xj, yj, 0);
    screwG.position.set(xj, yj, 0);
    screwG.rotation.x = K.screwAngle(p);
    saddleG.position.y = yt;
    carG.position.y = yt;
    carShort.position.y = yt;
    carG.visible = stage !== 1;
    carShort.visible = stage === 1;
    stand.visible = stage !== 1;
    standShort.visible = stage === 1;
    follow[1] = yt;
    tScrew.position.set(0, yj + 0.033, 0);
    arrowG.position.set(xj + 0.48, yj, 0);
    arrowUp.visible = dir > 0;
    arrowDown.visible = dir < 0;
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      const w = wraps[i]!;
      w.visible = d.st === stage;
      const a = d.at(p);
      w.position.set(a[0], a[1], a[2]);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const HINTS = [
    '크랭크를 돌리면 가위가 펴지며 차가 올라가요.',
    '나사가 돌면 양옆 이음이 모여 팔이 일어서요.',
    '받침대가 차를 들어 올려요.'
  ];
  const notes = (): MovementNote[] => {
    const c = K.mod(tm, K.T);
    const phase = manual
      ? '크랭크 조절 중'
      : c < 1 || c >= 7.6
        ? '기다리는 중'
        : c < 4.2
          ? '올리는 중'
          : c < 5.2
            ? '들어 올린 채'
            : '내리는 중';
    return [
      { label: '받침대 높이', value: `${(K.topY(curP) - K.topY(0)).toFixed(2)}칸` },
      { label: '팔 각', value: `${(K.thRad(curP) / DEG).toFixed(1)}°` },
      { label: '옆 이음 이동', value: `${(K.jointX(0) - K.jointX(curP)).toFixed(2)}칸` },
      { label: '단계', value: phase },
      { label: '원리', value: HINTS[stage]! },
      { label: '메모', value: '팔 끝의 톱니가 맞물려 두 팔이 똑같이 일어서요.' },
      { label: '메모', value: stage === 1 ? '차는 문턱 한 토막만 그렸어요.' : '차는 바퀴 하나와 문턱이 있는 옆 아랫부분만 잘라 그렸어요.' },
      { label: '메모', value: '나사산은 굵게, 크랭크 손잡이는 짧게 그렸어요.' }
    ];
  };

  const VIEW0 = { pos: [2.55, 2.1, 4.1] as [number, number, number], target: [0.22, 1.46, -0.25] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: HINTS[0]!, view: VIEW0 },
      { id: 'scissor', label: '가위', hint: HINTS[1]!, view: { pos: [0.45, 1.6, 3.45], target: [0.06, 0.95, 0] } },
      // 3단계는 followPoint(받침대 높이)를 따라간다 — 점이 원점일 때의 구도
      { id: 'top', label: '받침대', hint: HINTS[2]!, view: { pos: [0.95, 0.6, 2.0], target: [0, 0.14, 0] } }
    ],
    setStage,
    controls: [{ id: 'crank', label: '크랭크', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '내림', values: { crank: 0 } },
      { label: '반', values: { crank: 50 } },
      { label: '올림', values: { crank: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'crank') return;
      const next = Math.max(0, Math.min(100, v));
      const prev = manual ? crankV : curP * 100;
      if (next !== prev) {
        manualDir = next > prev ? 1 : -1;
        manualAt = performance.now();
      }
      manual = true;
      blend = null;
      crankV = next;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      blend = stopped() ? null : { p: crankV / 100, t0: tm };
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: VIEW0,
    followPoint: (): readonly [number, number, number] | null => (stage === 2 ? follow : null),
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
