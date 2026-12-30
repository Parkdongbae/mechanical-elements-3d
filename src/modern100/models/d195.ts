// 195 자전거 벨 — 핸들에 조임 띠로 물린 벨. 엄지 손잡이의 부채꼴 기어가 작은 기어 두 단을 거쳐
// 추를 단 팔을 빠르게 돌리고, 바깥으로 벌어진 추가 돔 안쪽 돌기를 잇달아 친다. 손을 떼면 용수철이 되돌린다.
// 설계표 docs/modern100-sheets/195.md 「업그레이드 결과」 · 식은 kit/k195.ts.
// 좌표: x 오른쪽(손잡이 고무 쪽), y 위, z 자전거 탄 사람 쪽(카메라). 벨 속은 bellG 로컬(받침 접시 윗면 y 0, 가운데 축 원점).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, brass, chrome, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import {
  annularSector,
  circlePath,
  circlePts,
  extrude,
  hexPrism,
  lathe,
  loft,
  merge,
  mesh,
  polygonFace,
  rodProfile,
  shapeFrom,
  stadiumShape,
  tubeProfile,
  type V2
} from '../../models/parts/geom';
import { named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k195';

const RAD = K.RAD;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** 위에서 본 각 ψ(도)와 반지름 → (x, z) */
const pol = (r: number, deg: number): V2 => [r * Math.cos(deg * RAD), r * Math.sin(deg * RAD)];

// ───────────── 큰 치수 ─────────────
const BAR_Y = 0.95; //  핸들 관 가운데 높이
const BAR_R = 0.25;
const Y0 = 1.33; //     받침 접시 윗면
const STEM_X = -1.0;
const DOME_A = 0.62; // 돔 안면(반타원) 반지름
const DOME_B = 0.41; // 돔 안면 높이
const DOME_Y = 0.12; // 반타원 가운데 높이
const BOB_Y = 0.219; // 추·돌기 높이
const ARM_LEN = 0.68; // 손잡이 축에서 엄지 판 가운데까지
const TAB_DIR = 70; //  용수철을 거는 귀(놓았을 때)
const TAB_R = 0.14;
const SPRING_Y = 0.132;
const HOOK: V2 = [0.197, 0.496]; // 용수철 고정 핀(받침 접시)

/** 둥근 사각형(겹친 점 없이 — geom 의 roundedRect 는 이음매에 같은 점이 두 번 들어가 모따기를 크게 주면 면이 터진다) */
function rrect(w: number, h: number, r: number, cx = 0, cy = 0): THREE.Shape {
  const pts: V2[] = [];
  for (const [sx, sy, a0] of [
    [1, -1, -90],
    [1, 1, 0],
    [-1, 1, 90],
    [-1, -1, 180]
  ] as [number, number, number][]) {
    for (let k = 0; k <= 10; k++) {
      const [x, y] = pol(r, a0 + 9 * k);
      pts.push([cx + sx * (w / 2 - r) + x, cy + sy * (h / 2 - r) + y]);
    }
  }
  return shapeFrom(pts);
}

/** 위에서 본 모양(X = x, Y = z)을 y0 ~ y1 두께의 판으로 */
function flat(shape: THREE.Shape, y0: number, y1: number, c = 0.004, segs = 32): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, segs, 2);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 위에서 본 평기어(이 끝 모따기). phase: 첫 이의 가운데 각(도) */
function gearGeo(z: number, m: number, bore: number, phase: number, y0: number, y1: number): THREE.BufferGeometry {
  const rp = (m * z) / 2;
  const h = y1 - y0;
  const c = 0.004;
  const s = (rp + m - c) / (rp + m);
  const g = loft(involuteOutline(z, rp + m, rp - 1.25 * m, phase * RAD), [circlePts(bore, 40)], [
    { z: -h / 2, s },
    { z: -h / 2 + c, s: 1 },
    { z: h / 2 - c, s: 1 },
    { z: h / 2, s }
  ]);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 축이 x 인 회전체: 단면 (r, x) */
function latheX(profile: V2[], segs = 48): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 머리가 둥근 핀(축 y) */
function pinGeo(r: number, rHead: number, y0: number, yHead: number, yTop: number): THREE.BufferGeometry {
  return lathe([[0, y0], [r, y0], [r, yHead], [rHead, yHead], [rHead, yTop - 0.006], [rHead - 0.008, yTop], [0, yTop]], 32);
}

/** 돔의 단면(닫힌 고리, 바깥 아래 → 꼭대기 → 안쪽 아래) */
function domeProfile(): V2[] {
  const p: V2[] = [
    [0.622, 0.109],
    [0.643, 0.109],
    [0.65, 0.116],
    [0.65, 0.133],
    [0.644, 0.141]
  ];
  const N = 30;
  const a0 = 0.06;
  const aTop = Math.acos(0.03 / 0.64);
  for (let i = 0; i <= N; i++) {
    const a = a0 + ((aTop - a0) * i) / N;
    p.push([0.64 * Math.cos(a), DOME_Y + 0.43 * Math.sin(a)]);
  }
  const bTop = Math.acos(0.03 / DOME_A);
  for (let i = N; i >= 0; i--) {
    const a = (bTop * i) / N;
    p.push([DOME_A * Math.cos(a), DOME_Y + DOME_B * Math.sin(a)]);
  }
  p.push([0.622, 0.109]);
  return p;
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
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

/** 핸들 관 · 손잡이 고무 · 핸들바 기둥(스템) */
function buildBar(): THREE.Group {
  const g = named(new THREE.Group(), 'barG');
  const matBar = aluminum();
  const bar = named(mesh(latheX(tubeProfile(0.205, BAR_R, -1.34, 1.1, 0.008), 64), matBar), 'bar');
  bar.position.y = BAR_Y;
  g.add(bar);
  // 손잡이 고무: 안쪽 테 + 잔 홈 + 바깥 끝 테
  const p: V2[] = [[BAR_R, 1.0], [0.35, 1.0], [0.36, 1.01], [0.36, 1.045], [0.35, 1.055], [0.325, 1.06]];
  for (let x = 1.075; x < 1.52; x += 0.04) p.push([0.325, x], [0.337, x + 0.006], [0.337, x + 0.024], [0.325, x + 0.03]);
  p.push([0.325, 1.55], [0.355, 1.56], [0.365, 1.575], [0.365, 1.61], [0.345, 1.635], [0, 1.64], [0, 1.1], [BAR_R, 1.1], [BAR_R, 1.0]);
  const grip = named(mesh(latheX(p, 56), rubber({ color: 0x2a2d33, roughness: 0.8 })), 'gripRubber');
  grip.position.y = BAR_Y;
  g.add(grip);

  // 핸들바 기둥: 관을 무는 통 + 목 + 기둥, 아래는 자전거 틀의 머리 관 한 토막
  const matStem = aluminum({ color: 0xaab4be, roughness: 0.4 });
  const sleeve = latheX([[0.252, -0.17], [0.31, -0.17], [0.328, -0.152], [0.328, 0.152], [0.31, 0.17], [0.252, 0.17], [0.252, -0.17]], 64);
  sleeve.translate(STEM_X, BAR_Y, 0);
  const neck = lathe([[0, 0.5], [0.15, 0.5], [0.15, 0.58], [0.165, 0.64], [0.2, 0.69], [0, 0.69]], 48);
  neck.translate(STEM_X, 0, 0);
  g.add(named(mesh(merge([sleeve, neck]), matStem), 'post'));
  // 통을 조이는 볼트(앞쪽)
  const bolt = hexPrism(0.1, 0.045, false, true);
  bolt.rotateX(Math.PI / 2);
  bolt.translate(STEM_X, BAR_Y, 0.345);
  g.add(named(mesh(bolt, darkSteel()), 'postBolt'));
  const head = lathe([[0, 0.18], [0.235, 0.18], [0.235, 0.4], [0, 0.4]], 48);
  head.translate(STEM_X, 0, 0);
  g.add(named(mesh(head, paint(0x7f9cae)), 'headTube'));
  const cup = lathe([[0, 0.395], [0.25, 0.395], [0.262, 0.407], [0.262, 0.43], [0.235, 0.455], [0, 0.455]], 48);
  cup.translate(STEM_X, 0, 0);
  const nut = hexPrism(0.4, 0.06, false, true);
  nut.translate(STEM_X, 0.483, 0);
  g.add(named(mesh(merge([cup, nut]), steel()), 'headNut'));
  setMM(g, { kind: 'block' });
  return g;
}

/** 조임 띠와 벨 다리(핸들 관에 무는 부분) */
function buildClamp(): THREE.Group {
  const g = named(new THREE.Group(), 'clampG');
  // 미끄럼 막이 고무
  const shim = latheX(tubeProfile(BAR_R, 0.263, -0.135, 0.135, 0.003), 64);
  shim.translate(0, BAR_Y, 0);
  g.add(named(mesh(shim, rubber()), 'clampRubber'));
  // 띠: 아래가 터진 고리 + 볼트 귀 둘
  const gap = 5 * RAD;
  const ring = extrude(annularSector(0.263, 0.294, -Math.PI / 2 + gap, 1.5 * Math.PI - gap), 0.2, 0.005, 64);
  const ears: THREE.BufferGeometry[] = [];
  for (const sg of [-1, 1]) {
    const ear = extrude(rrect(0.2, 0.188, 0.05, 0, -0.356), 0.026, 0.005, 16);
    ear.translate(0, 0, sg * 0.038);
    ears.push(ear);
  }
  ring.rotateY(Math.PI / 2);
  const foot = lathe([[0, 0.258], [0.115, 0.258], [0.12, 0.29], [0.15, 0.315], [0.24, 0.335], [0.24, 0.352], [0, 0.352]], 48);
  const strap = merge([ring, ...ears, foot]);
  strap.translate(0, BAR_Y, 0);
  g.add(named(mesh(strap, steel({ color: 0x8d98a3 })), 'strap'));
  // 조임 볼트(앞에 육각 머리, 뒤에 너트)
  const bz = (geo: THREE.BufferGeometry): THREE.BufferGeometry => {
    geo.rotateX(Math.PI / 2);
    return geo;
  };
  const washer = bz(lathe(tubeProfile(0.02, 0.055, 0.051, 0.061, 0.002), 32));
  const headG = hexPrism(0.085, 0.04, false, true);
  headG.translate(0, 0.081, 0);
  const nutG = hexPrism(0.085, 0.04, true, false);
  nutG.translate(0, -0.071, 0);
  const screw = merge([bz(lathe(rodProfile(0.022, -0.12, 0.07, 0.004, 0), 24)), washer, bz(headG), bz(nutG)]);
  screw.translate(0, BAR_Y - 0.385, 0);
  g.add(named(mesh(screw, darkSteel()), 'clampBolt'));
  setMM(g, { kind: 'block' });
  return g;
}

/** 손잡이: 부채꼴 기어 + 팔 + 용수철 귀 + 엄지 판(손잡이 축이 원점, 놓은 자세) */
function buildLever(): THREE.Group {
  const g = named(new THREE.Group(), 'leverG');
  const matLever = paint(0x2f7fd8, { roughness: 0.35, metalness: 0.25 });
  const y0 = 0.058;
  const y1 = 0.09;
  // 맞물림: 반쯤 눌렀을 때 가운데 이가 중간 축을 향한다
  const mid = K.DIR_L + 180 + K.LEVER_MAX / 2;
  const TEETH = 7;
  const all = involuteOutline(K.Z_SEC, K.RP_SEC + K.M1, K.RP_SEC - 1.25 * K.M1, (mid - 30) * RAD);
  const pts = all.slice(0, (all.length / K.Z_SEC) * TEETH);
  const half = 36;
  pts.unshift(pol(K.RP_SEC - 1.25 * K.M1, mid - half));
  pts.push(pol(K.RP_SEC - 1.25 * K.M1, mid + half), pol(0.3, mid + half));
  for (let a = half; a >= -half; a -= 12) pts.push(pol(0.06, mid + a * 1.6));
  pts.push(pol(0.3, mid - half));
  const sec = shapeFrom(pts);
  // 무게를 덜어 낸 창
  const win = new THREE.Path();
  win.absarc(0, 0, 0.275, (mid - 22) * RAD, (mid + 22) * RAD, false);
  win.absarc(0, 0, 0.14, (mid + 18) * RAD, (mid - 18) * RAD, true);
  win.closePath();
  sec.holes.push(win);
  const sector = named(mesh(flat(sec, y0, y1, 0, 24), matLever), 'sector');
  setMM(sector, { kind: 'gear', axis: 'y', teeth: K.Z_SEC, module: K.M1, rp: K.RP_SEC, ra: K.RP_SEC + K.M1, rf: K.RP_SEC - 1.25 * K.M1, width: y1 - y0 });
  g.add(sector);

  // 팔: 축통에서 엄지 판까지 조금씩 가늘어지는 판
  const A = K.ARM_DIR;
  const side = (r: number, w: number, s: number): V2 => {
    const [x, z] = pol(r, A);
    const [nx, nz] = pol(w * s, A + 90);
    return [x + nx, z + nz];
  };
  const arm = shapeFrom([side(0, 0.06, -1), side(0.2, 0.05, -1), side(ARM_LEN, 0.04, -1), side(ARM_LEN, 0.04, 1), side(0.2, 0.05, 1), side(0, 0.06, 1)]);
  const [tx, tz] = pol(TAB_R, TAB_DIR);
  const body = merge([
    flat(arm, y0, y1, 0.004),
    flat(stadiumShape(0, 0, tx, tz, 0.026), y0, y1, 0.004),
    lathe(tubeProfile(0.0225, 0.062, 0.052, 0.096, 0.004), 40)
  ]);
  g.add(named(mesh(body, matLever), 'leverArm'));
  g.add(named(mesh(pinGeo(0.011, 0.018, y1 - 0.004, 0.154, 0.164).translate(tx, 0, tz), steel()), 'springPin'));

  // 엄지 판: 둥근 판 + 미끄럼 막이 줄
  const L = 0.26;
  const W = 0.19;
  const pad = extrude(rrect(L, W, 0.07), 0.056, 0.012, 16, 3);
  const ribs: THREE.BufferGeometry[] = [];
  for (let i = -2; i <= 2; i++) {
    const rib = extrude(stadiumShape(i * 0.04, -0.055, i * 0.04, 0.055, 0.009), 0.02, 0.004, 8);
    rib.translate(0, 0, -0.03);
    ribs.push(rib);
  }
  const padG = merge([pad, ...ribs]);
  padG.rotateX(Math.PI / 2);
  padG.rotateY(-A * RAD);
  const [px, pz] = pol(ARM_LEN, A);
  padG.translate(px, 0.078, pz);
  g.add(named(mesh(padG, plastic(0x23262b, { roughness: 0.5 })), 'thumbPad'));
  return g;
}

interface TagDef {
  st: number;
  text: string;
  target: THREE.Object3D;
  k: number;
  p: [number, number, number];
  still?: boolean;
}

export default function buildD195(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.4, 1.7));
  g.add(buildBar(), buildClamp());

  // ───────────── 재질 ─────────────
  const matDome = brass({ color: 0xe2b450, roughness: 0.13, grain: false });
  const matPlate = steel({ color: 0x9aa5b0, roughness: 0.4 });
  const matPost = steel();
  const matIdler = paint(0xf08c1e, { roughness: 0.35, metalness: 0.25 });
  const matCarrier = steel({ color: 0xb4bec8 });
  const matBob = paint(0xe0392e, { roughness: 0.3, metalness: 0.3 });
  const matCut = paint(0xf2c79b, { roughness: 0.7, metalness: 0 });

  const bellG = named(new THREE.Group(), 'bellG');
  bellG.position.y = Y0;
  g.add(bellG);

  // ───────────── 받침 접시(고정): 접시 + 손잡이가 드나드는 틈이 있는 옆벽 + 축 셋 + 용수철 핀 ─────────────
  {
    const baseG = named(new THREE.Group(), 'baseG');
    const dish = lathe([[0, -0.03], [0.5, -0.03], [0.6, -0.022], [0.612, -0.012], [0.612, 0], [0, 0]], 72);
    const wall = flat(annularSector(0.586, 0.604,60 * RAD, 370 * RAD), -0.004, 0.096, 0.003, 72);
    baseG.add(named(mesh(merge([dish, wall]), matPlate), 'basePlate'));
    const lp = lathe([[0, -0.002], [0.036, -0.002], [0.036, 0.05], [0.021, 0.05], [0.021, 0.098], [0.04, 0.098], [0.04, 0.11], [0.032, 0.118], [0, 0.118]], 32);
    lp.translate(K.LX, 0, K.LZ);
    const ip = pinGeo(0.0185, 0.034, -0.002, 0.106, 0.122);
    ip.translate(K.IX, 0, K.IZ);
    const hp = pinGeo(0.011, 0.018, -0.002, 0.154, 0.164);
    hp.translate(HOOK[0], 0, HOOK[1]);
    baseG.add(named(mesh(merge([lp, ip, hp]), matPost), 'axles'));
    // 가운데 기둥: 추 팔 위에서 굵어져 돔을 받친다
    const post = lathe([[0, -0.002], [0.021, -0.002], [0.021, 0.267], [0.042, 0.273], [0.042, 0.485], [0.075, 0.507], [0.075, 0.523], [0.029, 0.526], [0.029, 0.585], [0, 0.585]], 40);
    baseG.add(named(mesh(post, matPost), 'centerPost'));
    setMM(baseG, { kind: 'block' });
    bellG.add(baseG);
  }

  // ───────────── 돔: 온 돔 / 앞쪽 반을 잘라 낸 돔(잘린 면) ─────────────
  const prof = domeProfile();
  const domeFull = named(mesh(lathe(prof, 96), matDome), 'dome');
  const domeCut = named(new THREE.Group(), 'domeCut');
  {
    // LatheGeometry 는 x = r sin φ, z = r cos φ → φ 90°~270° 가 뒤쪽(z ≤ 0) 반
    domeCut.add(named(mesh(lathe(prof, 64, Math.PI / 2, Math.PI), matDome), 'domeBack'));
    const right = polygonFace(prof.slice(0, -1));
    const left = polygonFace(prof.slice(0, -1).map(([x, y]) => [-x, y] as V2).reverse());
    domeCut.add(named(mesh(merge([right, left]).translate(0, 0, 0.0008), matCut), 'domeCutFace'));
  }
  bellG.add(domeFull, domeCut);
  // 돔 위 너트(둥근 모자 너트)
  {
    const hex = hexPrism(0.13, 0.045, false, true, 0.027);
    hex.translate(0, 0.5725, 0);
    const cap: V2[] = [[0.03, 0.59]];
    for (let i = 0; i <= 10; i++) {
      const a = (Math.PI / 2) * (i / 10);
      cap.push([0.052 * Math.cos(a), 0.592 + 0.05 * Math.sin(a)]);
    }
    bellG.add(named(mesh(merge([hex, lathe(cap, 40)]), chrome({ roughness: 0.16 })), 'capNut'));
  }
  // 돔 안쪽 돌기 둘(돔과 한 몸, 뒤쪽 반에 있어 잘라도 남는다)
  const studGeo = ((): THREE.BufferGeometry => {
    const p: V2[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = (Math.PI / 2) * (i / 10);
      p.push([K.STUD_R * Math.sin(a), K.STUD_R - K.STUD_R * Math.cos(a)]);
    }
    p.push([K.STUD_R, 0.112], [0.052, 0.118], [0.052, 0.13], [0, 0.13]);
    return lathe(p, 32);
  })();
  const flashes: THREE.Mesh[] = [];
  K.STUDS.forEach((dir, i) => {
    const [ux, uz] = pol(1, dir);
    const r0 = K.STUD_C - K.STUD_R;
    const m = named(mesh(i === 0 ? studGeo : studGeo.clone(), brass({ color: 0xe2b450, roughness: 0.2, grain: false })), `stud${i}`);
    m.quaternion.setFromUnitVectors(v3(0, 1, 0), v3(ux, 0, uz));
    m.position.set(ux * r0, BOB_Y, uz * r0);
    bellG.add(m);
    // 맞은 순간의 별 모양 빛
    const star: V2[] = [];
    for (let k = 0; k < 16; k++) star.push(pol(k % 2 === 0 ? 0.1 : 0.042, k * 22.5));
    // 카메라 쪽으로 세우고, 추에 가리지 않게 깊이 검사를 끄고 나중에 그린다
    const fm = glow(0xffc21a, 1.1);
    fm.depthTest = false;
    fm.depthWrite = false;
    const f = named(mesh(extrude(shapeFrom(star), 0.006, 0, 2).rotateX(-34 * RAD), fm), `flash${i}`);
    f.renderOrder = 8;
    f.position.set(ux * r0, BOB_Y + 0.12, uz * r0);
    f.castShadow = false;
    f.receiveShadow = false;
    f.userData.noAO = true;
    setMM(f, { kind: 'flow' });
    bellG.add(f);
    flashes.push(f);
  });

  // ───────────── 손잡이 ─────────────
  const leverG = buildLever();
  leverG.position.set(K.LX, 0, K.LZ);
  bellG.add(leverG);

  // ───────────── 중간 축: 작은 기어 + 큰 기어(한 몸) ─────────────
  const idlerG = named(new THREE.Group(), 'idlerG');
  idlerG.position.set(K.IX, 0, K.IZ);
  {
    const turned = K.idlerDeg(0.5);
    const small = named(mesh(gearGeo(K.Z_P1, K.M1, 0.02, K.DIR_L - turned + 180 / K.Z_P1, 0.048, 0.1), matIdler), 'pinion1');
    setMM(small, { kind: 'gear', axis: 'y', teeth: K.Z_P1, module: K.M1, rp: K.RP_P1, ra: K.RP_P1 + K.M1, rf: K.RP_P1 - 1.25 * K.M1, width: 0.052 });
    const big = named(mesh(gearGeo(K.Z_BIG, K.M2, 0.02, K.DIR_I + 180 - turned, 0.01, 0.046), matIdler), 'bigGear');
    setMM(big, { kind: 'gear', axis: 'y', teeth: K.Z_BIG, module: K.M2, rp: K.RP_BIG, ra: K.RP_BIG + K.M2, rf: K.RP_BIG - 1.25 * K.M2, width: 0.036 });
    idlerG.add(small, big);
  }
  bellG.add(idlerG);

  // ───────────── 추를 단 팔: 작은 기어 + 팔 + 핀 + 헐겁게 꿴 추 둘 ─────────────
  const carrierG = named(new THREE.Group(), 'carrierG');
  const bobs: THREE.Mesh[] = [];
  {
    const phase = K.DIR_I + K.carrierDeg(0.5) + 180 / K.Z_P2;
    const pin2 = named(mesh(gearGeo(K.Z_P2, K.M2, 0.022, phase, 0.006, 0.048), matCarrier), 'pinion2');
    setMM(pin2, { kind: 'gear', axis: 'y', teeth: K.Z_P2, module: K.M2, rp: K.RP_P2, ra: K.RP_P2 + K.M2, rf: K.RP_P2 - 1.25 * K.M2, width: 0.042 });
    carrierG.add(pin2);
    const [ax, az] = pol(K.PIN_R, K.CARRIER0);
    const bar = stadiumShape(-ax, -az, ax, az, 0.036);
    bar.holes.push(circlePath(0, 0, 0.022));
    const parts = [flat(bar, 0.173, 0.195, 0.004), lathe([[0.022, 0.046], [0.036, 0.046], [0.036, 0.15], [0.058, 0.156], [0.058, 0.241], [0.054, 0.245], [0.022, 0.245], [0.022, 0.046]], 40)];
    for (const s of [1, -1]) parts.push(pinGeo(0.019, 0.054, 0.191, 0.245, 0.259).translate(s * ax, 0, s * az));
    carrierG.add(named(mesh(merge(parts), matCarrier), 'carrierArm'));
    for (let k = 0; k < 2; k++) {
      const b = named(mesh(lathe(tubeProfile(0.019 + K.SLACK + 0.001, K.BOB_R, 0.198, 0.24, 0.007), 48), matBob), `bob${k}`);
      carrierG.add(b);
      bobs.push(b);
    }
  }
  bellG.add(carrierG);

  // ───────────── 되돌림 용수철(받침 접시의 핀 ↔ 손잡이의 귀) ─────────────
  const spring = coilSpring('spring', 9, 0.02, 0.0052, 0x2f9e6b);
  spring.group.position.set(HOOK[0], SPRING_Y, HOOK[1]);
  bellG.add(spring.group);
  const tSpring = tip('tipSpring', bellG, 0, 0, 0);

  // ───────────── 엄지로 미는 힘(보라) — 손잡이와 함께 움직인다 ─────────────
  const handG = named(new THREE.Group(), 'thumbForce');
  {
    const m = glow(PURPLE, 0.9);
    const shaft = new THREE.CylinderGeometry(0.02, 0.02, 0.22, 16).translate(0, 0.21, 0);
    const cone = new THREE.ConeGeometry(0.055, 0.1, 24).rotateX(Math.PI).translate(0, 0.05, 0);
    handG.add(mesh(shaft, m), mesh(cone, m));
    const [ox, oz] = pol(1, K.ARM_DIR + 90);
    const [px, pz] = pol(ARM_LEN, K.ARM_DIR);
    handG.quaternion.setFromUnitVectors(v3(0, 1, 0), v3(ox, 0, oz));
    handG.position.set(px + ox * 0.1, 0.078, pz + oz * 0.1);
    handG.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(handG, { kind: 'arrow' });
    leverG.add(handG);
  }

  // ───────────── 지시선 끝 ─────────────
  const tDome = tip('tipDome', bellG, 0.3, 0.496, 0.12);
  const tDomeIn = tip('tipDomeCut', bellG, -0.45, 0.42, 0.002);
  const [padX, padZ] = pol(ARM_LEN, K.ARM_DIR);
  const tPad = tip('tipPad', leverG, padX, 0.114, padZ);
  const [secX, secZ] = pol(0.305, K.DIR_L + 180 + K.LEVER_MAX / 2 - 26);
  const tSector = tip('tipSector', leverG, secX, 0.091, secZ);
  const tPost = tip('tipPost', g, STEM_X, BAR_Y - 0.12, 0.31);
  const tBar = tip('tipBar', g, 0.72, BAR_Y + 0.07, 0.241);
  const tBob = tip('tipBob', bobs[1]!, 0, 0.241, 0.066);
  const tIdler = tip('tipIdler', bellG, K.IX - 0.12, 0.047, K.IZ + 0.09);
  const tSmall = tip('tipSmall', bellG, K.IX - 0.055, 0.101, K.IZ + 0.02);
  const [sx, sz] = pol(K.STUD_C + 0.02, K.STUDS[1]);
  const tStud = tip('tipStud', bellG, sx, BOB_Y + 0.03, sz);

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { st: 0, text: '벨 돔', target: tDome, k: 0.6, p: [0.62, 2.1, 0.1] },
    { st: 0, text: '손잡이', target: tPad, k: 0.6, p: [1.32, 1.78, 0.4] },
    { st: 0, text: '핸들바 기둥', target: tPost, k: 0.6, p: [-0.72, 0.42, 0.75] },
    { st: 1, text: '벨 돔', target: tDomeIn, k: 0.42, p: [-0.78, 1.95, -0.1] },
    { st: 1, text: '추', target: tBob, k: 0.42, p: [0.98, 1.72, 0.0] },
    { st: 1, text: '돔 안쪽 돌기', target: tStud, k: 0.42, p: [0.72, 2.02, -0.3] },
    { st: 1, text: '작은 기어', target: tSmall, k: 0.42, p: [-0.74, 1.62, 0.2] },
    { st: 1, text: '큰 기어', target: tIdler, k: 0.42, p: [-0.66, 1.42, 0.5] },
    { st: 1, text: '부채꼴 기어', target: tSector, k: 0.42, p: [-0.12, 1.3, 0.85] },
    { st: 2, text: '손잡이', target: tPad, k: 0.4, p: [1.12, 1.8, 0.2] },
    { st: 2, text: '스프링', target: tSpring, k: 0.4, p: [0.36, 1.2, 0.85] },
    { st: 2, text: '부채꼴 기어', target: tSector, k: 0.4, p: [-0.12, 1.26, 0.8] },
    { st: 2, text: '핸들바', target: tBar, k: 0.4, p: [0.72, 0.98, 0.7] }
  ];
  const wraps: THREE.Group[] = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    const sp = tag(td.text, v3(0, 0, 0));
    if (td.still === true) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, td.target));
    w.scale.set(td.k * 1.22, td.k * 1.22, 1);
    w.position.set(...td.p);
    g.add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  type Mode = 'auto' | 'manual' | 'return';
  let mode: Mode = 'auto';
  let pCur = 0; //  조작 중의 누름
  let pTgt = 0; //  막대가 정한 누름
  let fling = 0; // 조작 중 추가 벌어진 정도
  let dir = 0; //   추 팔이 도는 쪽(+1 누름, −1 되돌아옴)
  let lastUpd = -1e9;
  let lastSpeed = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  const pressNow = (): number => (mode === 'auto' ? K.pressOf(tm) : pCur);

  const apply = (): void => {
    const p = pressNow();
    const f = mode === 'auto' ? K.flingOf(tm) : fling;
    let d = dir;
    if (mode === 'auto') {
      const e = 1e-3;
      d = Math.sign(K.pressOf(tm + e) - K.pressOf(tm - e));
    }
    // ψ 가 늘어나는 회전 = rotation.y 감소. 손잡이·추 팔은 ψ 가 줄고, 중간 기어는 늘어난다
    leverG.rotation.y = K.leverDeg(p) * RAD;
    idlerG.rotation.y = -K.idlerDeg(p) * RAD;
    carrierG.rotation.y = K.carrierDeg(p) * RAD;
    for (let k = 0; k < 2; k++) {
      const r = K.bobRadius(p, k, f);
      const a = (K.CARRIER0 + 180 * k) * RAD;
      bobs[k]!.position.set(r * Math.cos(a), 0, r * Math.sin(a));
    }
    // 용수철: 고정 핀 → 손잡이 귀
    const ta = (TAB_DIR - K.leverDeg(p)) * RAD;
    const qx = K.LX + TAB_R * Math.cos(ta) - HOOK[0];
    const qz = K.LZ + TAB_R * Math.sin(ta) - HOOK[1];
    const len = Math.hypot(qx, qz);
    spring.set(len);
    spring.group.rotation.y = -Math.atan2(qz, qx);
    tSpring.position.set(HOOK[0] + qx * 0.5, SPRING_Y + 0.025, HOOK[1] + qz * 0.5);

    const inside = stage !== 0;
    domeFull.visible = !inside;
    domeCut.visible = inside;
    for (let s = 0; s < 2; s++) {
      const h = inside ? K.hitGlow(p, s, d) : 0;
      flashes[s]!.visible = h > 0.03;
      flashes[s]!.scale.setScalar(Math.max(0.05, h));
    }
    handG.visible = mode === 'auto' ? K.pushing(tm) : p > 0.01 && pTgt > 0;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  /** 정지 단추를 누르면 update 가 오지 않으므로, 멈춘 것을 알아채면 목표 자세로 바로 간다 */
  const settle = (): void => {
    if (mode === 'auto' || !stopped()) return;
    if (mode === 'return') mode = 'auto';
    else if (pCur === pTgt && fling === 0 && dir === 0) return;
    pCur = pTgt;
    fling = 0;
    dir = 0;
    apply();
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const p = pressNow();
    const out: MovementNote[] = [];
    out.push({ label: '손잡이 각', value: `${Math.round(K.leverDeg(p))}°` });
    out.push({ label: '추가 돈 각', value: `${Math.round(K.carrierDeg(p))}°` });
    out.push({ label: '단계', value: mode === 'auto' ? K.phaseOf(tm) : p > 0.01 ? '누르는 중' : '기다림' });
    const principle = [
      '손잡이를 누르면 벨이 띠링 울려요.',
      '손잡이가 기어로 추를 빠르게 돌리면, 추가 돔 안쪽 돌기를 잇달아 두드려요.',
      '손을 떼면 스프링이 손잡이를 되돌려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 0) out.push({ label: '메모', value: '보라색 화살표 = 엄지로 미는 힘. 핸들바는 한쪽 끝만 잘라서 그렸어요.' });
    else out.push({ label: '메모', value: '보라색 화살표 = 엄지로 미는 힘, 노란 별 = 추가 돌기를 친 순간. 속을 보이려고 돔의 앞쪽 반을 잘라 냈어요.' });
    out.push({ label: '메모', value: '실물보다 크고 느리게 그렸어요. 기어의 개수와 추의 모양은 제품마다 달라요.' });
    return out;
  };

  const VIEW0 = { pos: [0.95, 2.5, 3.5] as [number, number, number], target: [0.12, 1.12, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 누르면 벨이 띠링 울려요.', view: VIEW0 },
      {
        id: 'bell',
        label: '벨 확대',
        hint: '손잡이가 기어로 추를 빠르게 돌리면, 추가 돔 안쪽 돌기를 잇달아 두드려요.',
        view: { pos: [0.38, 2.82, 2.02], target: [0.16, 1.43, 0.08] }
      },
      { id: 'lever', label: '손잡이', hint: '손을 떼면 스프링이 손잡이를 되돌려요.', view: { pos: [0.78, 2.7, 1.9], target: [0.42, 1.4, 0.24] } }
    ],
    setStage,
    controls: [{ id: 'press', label: '누름', min: 0, max: 100, step: 25, value: 0, unit: '%' }],
    presets: [
      { label: '뗌', values: { press: 0 } },
      { label: '누름', values: { press: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'press') return;
      if (mode === 'auto') pCur = K.pressOf(tm);
      pTgt = K.clamp(v, 0, 100) / 100;
      mode = 'manual';
      if (stopped()) {
        pCur = pTgt;
        fling = 0;
        dir = 0;
      }
      apply();
    },
    resetControls(): void {
      if (mode === 'auto') return;
      pTgt = 0;
      mode = stopped() ? 'auto' : 'return';
      apply();
    },
    isManual: () => {
      settle();
      return mode === 'manual';
    },
    followPoint: () => {
      settle();
      return null;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      if (mode !== 'auto') {
        const goal = mode === 'return' ? K.pressOf(tm) : pTgt;
        const step = (Math.abs(dt * speed) * 1.25) / K.PUSH_T;
        const d = goal - pCur;
        const was = pCur;
        pCur = Math.abs(d) <= step ? goal : pCur + Math.sign(d) * step;
        const moved = pCur - was;
        dir = Math.sign(moved);
        fling += ((dir !== 0 ? 1 : 0) - fling) * (1 - Math.exp(-14 * Math.abs(dt)));
        if (dir === 0 && fling < 0.01) fling = 0;
        if (mode === 'return' && pCur === goal) {
          mode = 'auto';
          fling = 0;
        }
      }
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
