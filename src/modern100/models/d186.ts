// 186 유압 잭(병 모양 잭) — 손잡이를 위아래로 움직이면 작은 피스톤이 기름을 조금씩 큰 실린더 밑에 밀어 넣고,
// 한 방향 밸브(공+용수철) 둘이 기름이 되돌아가지 못하게 해 큰 피스톤이 차 밑 보를 조금씩 올린다. 릴리스 밸브를 열면 내려온다.
// 설계표 docs/modern100-sheets/186.md · 식 kit/k186.ts. 소리 없음.
// 좌표: x 오른쪽 = 펌프·손잡이, y 위, z 앞. 큰 실린더 축 = y (x 0). 속 보기 단계에서는 z > 0 쪽 반을 떼어 낸다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { chrome, darkSteel, glow, paint, rubber, steel } from '../../models/materials';
import { extrude, hexPrism, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, stadiumShape, threadedRod, tubeProfile, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k186';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const OIL = 0x2f7fd8;
const PURPLE = 0x7a4fd0;
const ORANGE = 0xf08c1e;

/** XY 윤곽을 z0 ~ z1 두께의 판으로 */
function slab(shape: THREE.Shape, z0: number, z1: number, c = 0, segs = 24): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, segs, 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** y 축 회전체의 앞쪽 반(z ≥ 0) 또는 뒤쪽 반(z ≤ 0) */
function half(profile: V2[], front: boolean): THREE.BufferGeometry {
  return lathe(profile, 40, front ? -PI / 2 : PI / 2, PI);
}

/** z 축 원기둥(핀·보스) */
function pinZ(x: number, y: number, r: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, z0, z1, r * 0.25, r * 0.25), 24);
  g.rotateX(PI / 2);
  g.translate(x, y, 0);
  return g;
}

/** x 축 회전체(프로파일의 y → 세계 +x) */
function latheX(profile: V2[], y = 0, z = 0, segs = 32): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateZ(-PI / 2);
  g.translate(0, y, z);
  return g;
}

/** 평평한 사각형(잘린 면·기름 길). z 자리에 앞을 보고 놓는다 */
function face(x0: number, x1: number, y0: number, y1: number, z: number, mat: THREE.Material): THREE.Mesh {
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = false;
  return m;
}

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

/** 화살(+y 방향, 밑동이 원점). 깊이 검사를 끄고 나중에 그린다 */
function arrow(name: string, color: number, len: number, r: number): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.45);
  m.depthTest = false;
  m.depthWrite = false;
  const hl = r * 4.2;
  const shaft = new THREE.CylinderGeometry(r, r, len - hl, 16);
  shaft.translate(0, (len - hl) / 2, 0);
  const head = new THREE.ConeGeometry(r * 2.5, hl, 20);
  head.translate(0, len - hl / 2, 0);
  for (const g of [shaft, head]) {
    const a = new THREE.Mesh(g, m);
    a.renderOrder = 8;
    a.userData.noAO = true;
    grp.add(a);
  }
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** x 방향 길이 1 의 감긴 용수철(scale.x 로 길이를 바꾼다) */
function springGeo(r: number, turns: number, wire: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const n = turns * 16;
  for (let i = 0; i <= n; i++) {
    const a = (i / 16) * PI * 2;
    pts.push(v3(i / n, r * Math.cos(a), r * Math.sin(a)));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, wire, 6, false);
}

export default function buildD186(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(2.3, 0.95);
  stand.position.x = 0.37;
  g.add(stand);

  // ───────────── 재질 ─────────────
  const mRed = paint(0xc63a2f, { roughness: 0.38, metalness: 0.15 });
  const mSteel = steel({ color: 0xaeb8c2, roughness: 0.36 });
  const mDark = darkSteel({ color: 0x565e68, roughness: 0.4 });
  const mLever = darkSteel({ color: 0x39414b, roughness: 0.38 });
  const mChrome = chrome({ color: 0xe8edf2, roughness: 0.14 });
  const mRubber = rubber({ color: 0x1d1f22 });
  const mRam = steel({ color: 0xd5dde4, roughness: 0.3 });
  const mSill = paint(0x9db4c6, { roughness: 0.4, metalness: 0.25 });
  const mHoleDark = paint(0x3a4752, { roughness: 0.7, metalness: 0 });
  const mCut = paint(0xf2c79b, { roughness: 0.8, metalness: 0 });
  const mOil = paint(OIL, { roughness: 0.3, metalness: 0 });
  const mBall = chrome({ color: 0xffd35a, roughness: 0.25 });
  const mDot = glow(0xd9efff, 0.55);

  const fixedG = named(new THREE.Group(), 'jackBody');
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);
  const front = named(new THREE.Group(), 'frontHalf');
  const cut = named(new THREE.Group(), 'cutFaces');
  g.add(front, cut);

  // ───────────── 바닥 덩어리 ─────────────
  const baseShape = (): THREE.Shape => roundedRect(-0.45, 0.18, 0.75, 0.44, 0.045);
  // 겉모습은 한 덩어리, 속 보기 단계는 뒤쪽 반만(이음 자국이 겉에 남지 않게 따로 만든다)
  const baseHalf = named(mesh(slab(baseShape(), -0.33, 0, 0.004), mRed), 'baseBack');
  fixedG.add(baseHalf);
  const baseFull = named(mesh(slab(baseShape(), -0.33, 0.33, 0.024), mRed), 'baseFull');
  fixedG.add(baseFull);
  cut.add(named(face(-0.44, 0.74, 0.19, 0.43, 0.0015, mCut), 'cutBase'));

  // ───────────── 기름 통(바깥 관) · 큰 실린더(안 관) · 머리 너트 ─────────────
  const tubes: [string, V2[], THREE.Material][] = [
    ['reservoir', tubeProfile(K.R_RES_OUT, 0.38, 0.44, 1.5, 0.008), mRed],
    ['mainCyl', tubeProfile(K.R_RAM, K.R_RES_IN, 0.44, 1.49, 0.006), mSteel],
    ['footRing', tubeProfile(0.38, 0.415, 0.44, 0.5, 0.012), mRed],
    ['headCap', [[K.R_RAM, 1.48], [0.4, 1.48], [0.412, 1.492], [0.412, 1.52], [0.398, 1.532], [0.398, 1.548], [0.412, 1.56], [0.412, 1.6], [0.392, 1.62], [K.R_RAM, 1.62], [K.R_RAM, 1.48]], mDark]
  ];
  for (const [name, prof, mat] of tubes) {
    fixedG.add(named(mesh(half(prof, false), mat), name));
    front.add(named(mesh(half(prof, true), mat), `${name}F`));
  }
  for (const s of [-1, 1]) {
    const f = (a: number, b: number, y0: number, y1: number, m: THREE.Material, z: number): void => {
      cut.add(face(Math.min(s * a, s * b), Math.max(s * a, s * b), y0, y1, z, m));
    };
    f(K.R_RES_OUT, 0.38, 0.44, 1.48, mCut, 0.001);
    f(K.R_RAM, K.R_RES_IN, 0.44, 1.48, mCut, 0.001);
    f(K.R_RES_OUT, 0.413, 0.442, 0.498, mCut, 0.001); // 통 밑의 둘레 테
    f(K.R_RAM, 0.41, 1.48, 1.62, mCut, 0.001);
    f(K.R_RAM, 0.205, 1.53, 1.575, mRubber, 0.003); // 큰 피스톤 둘레의 고무 패킹
  }

  // ───────────── 작은 실린더(펌프) + 연결판 받침 ─────────────
  const PX = K.PUMP_X;
  for (const [name, prof] of [
    ['pumpCyl', tubeProfile(K.R_PUMP + 0.001, 0.11, 0.44, 0.66, 0.008)],
    ['pumpGland', tubeProfile(K.R_PUMP + 0.001, 0.094, 0.66, 0.69, 0.006)]
  ] as [string, V2[]][]) {
    const b = half(prof, false);
    b.translate(PX, 0, 0);
    fixedG.add(named(mesh(b, mDark), name));
    const f = half(prof, true);
    f.translate(PX, 0, 0);
    front.add(named(mesh(f, mDark), `${name}F`));
  }
  cut.add(face(PX - 0.11, PX - K.R_PUMP, 0.44, 0.66, 0.001, mCut), face(PX + K.R_PUMP, PX + 0.11, 0.44, 0.66, 0.001, mCut));
  cut.add(face(PX - 0.092, PX - K.R_PUMP, 0.66, 0.688, 0.001, mCut), face(PX + K.R_PUMP, PX + 0.092, 0.66, 0.688, 0.001, mCut));
  const lug = shapeFrom([[0.4, 0.6], [0.5, 0.6], [0.502, 0.65], [0.462, 0.712], [0.43, 0.722], [0.4, 0.705]]);
  fixedG.add(named(mesh(slab(lug, -0.044, 0.044, 0.008), mDark), 'linkLug'));
  fixedG.add(named(mesh(merge([pinZ(K.PIN_B[0], K.PIN_B[1], 0.013, -0.074, 0.074), pinZ(K.PIN_B[0], K.PIN_B[1], 0.022, 0.066, 0.078), pinZ(K.PIN_B[0], K.PIN_B[1], 0.022, -0.078, -0.066)]), mChrome), 'pinB'));

  // ───────────── 속의 기름 길(잘린 면에 그린 단면) ─────────────
  const W = 0.018;
  const seg = (x0: number, y0: number, x1: number, y1: number): THREE.Mesh => face(Math.min(x0, x1) - W, Math.max(x0, x1) + W, Math.min(y0, y1) - W, Math.max(y0, y1) + W, 0.003, mOil);
  const channels = named(new THREE.Group(), 'channels');
  setMM(channels, { kind: 'flow' });
  cut.add(channels);
  // 들어오는 길: 기름 통 → 들어오는 밸브 → 작은 실린더
  channels.add(seg(0.3, 0.44, 0.3, 0.37), seg(0.3, 0.37, 0.36, 0.37), seg(0.505, 0.37, 0.535, 0.37));
  // 나가는 길: 작은 실린더 → 나가는 밸브 → 큰 실린더
  channels.add(seg(0.565, 0.3, 0.565, 0.25), seg(0.425, 0.25, 0.565, 0.25), seg(0.1, 0.25, 0.26, 0.25), seg(0.1, 0.25, 0.1, 0.41));
  // 돌아가는 길: 큰 실린더 → 릴리스 → 기름 통
  channels.add(seg(-0.12, 0.41, -0.12, 0.28), seg(-0.28, 0.28, -0.12, 0.28), seg(-0.28, 0.28, -0.28, 0.44));
  // 밸브 방 둘
  channels.add(face(0.35, 0.52, 0.328, 0.414, 0.0032, mOil), face(0.25, 0.43, 0.206, 0.294, 0.0032, mOil));
  // 큰 실린더 바닥(늘 기름)
  channels.add(face(-K.R_RAM, K.R_RAM, 0.395, 0.442, 0.0034, mOil));
  // 밸브 자리(좁은 목)
  const seat = (x0: number, x1: number, y: number): void => {
    cut.add(face(x0, x1, y + 0.018, y + 0.044, 0.006, mDark), face(x0, x1, y - 0.044, y - 0.018, 0.006, mDark));
  };
  seat(0.352, 0.378, 0.37);
  seat(0.4, 0.428, 0.25);
  // 릴리스 바늘이 들어가 막는 목
  cut.add(face(-0.195, -0.172, 0.291, 0.324, 0.006, mDark), face(-0.195, -0.172, 0.236, 0.269, 0.006, mDark));

  // ───────────── 한 방향 밸브: 공 + 용수철 ─────────────
  const balls = named(new THREE.Group(), 'valves');
  cut.add(balls);
  const mkBall = (name: string, y: number): THREE.Mesh => {
    const b = named(mesh(new THREE.SphereGeometry(0.03, 24, 18), mBall), name);
    b.position.set(0, y, 0.03);
    balls.add(b);
    return b;
  };
  const ballIn = mkBall('ballIn', 0.37);
  const ballOut = mkBall('ballOut', 0.25);
  const sg = springGeo(0.023, 5, 0.0045);
  const springIn = named(mesh(sg, mChrome), 'springIn');
  const springOut = named(mesh(sg, mChrome), 'springOut');
  springIn.position.set(0, 0.37, 0.03);
  springOut.position.set(0, 0.25, 0.03);
  balls.add(springIn, springOut);

  // ───────────── 릴리스 밸브(바늘 나사 + 가로 손잡이) ─────────────
  const release = named(new THREE.Group(), 'releaseValve');
  release.position.set(0, 0.28, 0.02);
  {
    const needle = latheX([[0, -0.6], [0.021, -0.6], [0.021, -0.21], [0.015, -0.2], [0.005, -0.172], [0, -0.17]]);
    release.add(named(mesh(needle, mChrome), 'needle'));
    const th = threadedRod({ rMajor: 0.031, depth: 0.007, pitch: 0.018, y0: -0.43, y1: -0.33, segs: 32, capBottom: true, capTop: true });
    th.rotateZ(-PI / 2);
    release.add(named(mesh(th, mSteel), 'needleThread'));
    const hub = latheX(rodProfile(0.038, -0.66, -0.59, 0.008, 0.008));
    const bar = lathe(rodProfile(0.02, -0.07, 0.07, 0.008, 0.008), 24); // 돌아도 바닥판(0.18)에 닿지 않게
    bar.translate(-0.625, 0, 0);
    release.add(named(mesh(merge([hub, bar]), mLever), 'releaseHandle'));
  }
  g.add(release);
  const gland = hexPrism(0.11, 0.035, true, true, 0.033);
  gland.rotateZ(PI / 2);
  gland.translate(-0.465, 0.28, 0.02);
  fixedG.add(named(mesh(gland, mDark), 'releaseNut'));

  // ───────────── 작은 피스톤(플런저) ─────────────
  const plunger = named(new THREE.Group(), 'plunger');
  plunger.position.x = PX;
  plunger.add(named(mesh(lathe(rodProfile(K.R_PUMP - 0.001, 0, 0.35, 0.008, 0.01), 40), mChrome), 'plungerBody'));
  plunger.add(named(mesh(lathe(tubeProfile(0.05, K.R_PUMP + 0.0005, 0.018, 0.045, 0.004), 40), mRubber), 'plungerSeal'));
  plunger.add(named(mesh(lathe(rodProfile(0.028, 0.34, 0.45, 0, 0.006), 24), mSteel), 'plungerNeck'));
  plunger.add(named(mesh(pinZ(0, 0.45, 0.042, -0.025, 0.025), mSteel), 'plungerEye'));
  g.add(plunger);

  // ───────────── 손잡이(레버) + 연결판 ─────────────
  const leverG = named(new THREE.Group(), 'lever');
  setMM(leverG, { kind: 'lever' });
  for (const z of [-0.036, 0.036]) {
    leverG.add(named(mesh(slab(stadiumShape(0, 0, 0.29, 0, 0.035), z - 0.008, z + 0.008, 0.003), mLever), 'socketPlate'));
  }
  leverG.add(named(mesh(pinZ(0, 0, 0.04, -0.044, 0.044), mLever), 'socketBoss'));
  leverG.add(named(mesh(latheX(tubeProfile(0.031, 0.05, 0.27, 0.56, 0.008)), mLever), 'socket'));
  leverG.add(named(mesh(latheX(rodProfile(0.03, 0.43, 0.92, 0.004, 0)), mSteel), 'handleRod'));
  {
    const prof: V2[] = [[0, 0.86], [0.038, 0.86], [0.044, 0.868]];
    for (let i = 0; i < 5; i++) {
      const x = 0.895 + i * 0.033;
      prof.push([0.044, x], [0.037, x + 0.006], [0.037, x + 0.012], [0.044, x + 0.018]);
    }
    prof.push([0.044, 1.072], [0.032, 1.086], [0, 1.088]);
    leverG.add(named(mesh(latheX(prof), mRubber), 'grip'));
  }
  g.add(leverG);
  const linkG = named(new THREE.Group(), 'link');
  linkG.position.set(K.PIN_B[0], K.PIN_B[1], 0);
  for (const z of [-0.057, 0.057]) linkG.add(mesh(slab(stadiumShape(0, 0, K.LINK, 0, 0.025), z - 0.008, z + 0.008, 0.003), mSteel));
  g.add(linkG);
  const pinF = named(mesh(merge([pinZ(0, 0, 0.012, -0.074, 0.074), pinZ(0, 0, 0.021, 0.066, 0.079), pinZ(0, 0, 0.021, -0.079, -0.066)]), mChrome), 'pinF');
  const pinP = named(mesh(merge([pinZ(0, 0, 0.012, -0.055, 0.055), pinZ(0, 0, 0.021, 0.046, 0.059), pinZ(0, 0, 0.021, -0.059, -0.046)]), mChrome), 'pinP');
  g.add(pinF, pinP);

  // ───────────── 큰 피스톤 + 늘임 나사 + 받침 머리 + 차 밑 보 ─────────────
  const ramG = named(new THREE.Group(), 'ram');
  g.add(ramG);
  ramG.add(named(mesh(lathe(rodProfile(K.R_RAM - 0.004, 0.46, 1.66, 0.012, 0.016), 48), mRam), 'ramBody'));
  ramG.add(named(mesh(lathe(tubeProfile(0.12, K.R_RAM - 0.0005, 0.485, 0.53, 0.006), 48), mRubber), 'ramSeal'));
  ramG.add(named(mesh(threadedRod({ rMajor: 0.095, depth: 0.018, pitch: 0.038, y0: 1.655, y1: 1.81, segs: 48, capTop: true }), mSteel), 'extScrew'));
  ramG.add(named(mesh(lathe([[0, 1.795], [0.11, 1.795], [0.15, 1.825], [0.15, 1.862], [0.14, 1.872], [0, 1.872]], 48), mDark), 'saddle'));
  for (const s of [-1, 1]) {
    const lip = roundedRect(-0.11, 1.868, 0.11, 1.915, 0.012);
    ramG.add(named(mesh(slab(lip, s * 0.044 - 0.022, s * 0.044 + 0.022, 0.005), mDark), 'saddleLip'));
  }
  {
    // 차 밑 보(문턱): 아래로 나온 얇은 날개를 받침 머리의 홈이 물고 있다
    const sillG = named(new THREE.Group(), 'carSill');
    sillG.add(named(mesh(slab(roundedRect(-0.52, 1.873, 0.52, 1.96, 0.008), -0.018, 0.018, 0.003), mSill), 'sillFlange'));
    const sec = roundedRect(-0.13, 1.95, 0.13, 2.14, 0.055);
    const box = extrude(sec, 1.12, 0.008, 24, 2);
    box.rotateY(PI / 2);
    sillG.add(named(mesh(box, mSill), 'sillBox'));
    for (const x of [-0.33, 0, 0.33]) {
      sillG.add(named(mesh(slab(stadiumShape(x - 0.055, 2.045, x + 0.055, 2.045, 0.028), 0.129, 0.132), mHoleDark), 'sillHole'));
    }
    for (const s of [-1, 1]) {
      const end = new THREE.Shape(roundedRect(-0.1, 1.98, 0.1, 2.11, 0.035).getPoints(12));
      const eg = slab(end, -0.001, 0.001);
      eg.rotateY(PI / 2);
      eg.translate(s * 0.561, 0, 0);
      sillG.add(named(mesh(eg, mHoleDark), 'sillEnd'));
    }
    ramG.add(sillG);
  }

  // ───────────── 기름(높이가 바뀐다) ─────────────
  const oilG = named(new THREE.Group(), 'oil');
  setMM(oilG, { kind: 'flow' });
  cut.add(oilG);
  // 기름 통: 높이 1 의 고리 반쪽 + 잘린 면
  const resOil = named(new THREE.Group(), 'resOil');
  resOil.position.y = 0.44;
  resOil.add(mesh(half(tubeProfile(K.R_RES_IN + 0.002, K.R_RES_OUT - 0.002, 0, 1), false), mOil));
  for (const s of [-1, 1]) resOil.add(face(Math.min(s * K.R_RES_IN, s * K.R_RES_OUT), Math.max(s * K.R_RES_IN, s * K.R_RES_OUT), 0, 1, 0.002, mOil));
  oilG.add(resOil);
  // 큰 실린더: 큰 피스톤 밑의 기름
  const cylOil = named(new THREE.Group(), 'cylOil');
  cylOil.position.y = 0.442;
  cylOil.add(mesh(half(rodProfile(K.R_RAM - 0.001, 0, 1), false), mOil));
  cylOil.add(face(-K.R_RAM, K.R_RAM, 0, 1, 0.002, mOil));
  oilG.add(cylOil);
  // 작은 실린더: 플런저 밑의 기름
  const pumpOil = face(PX - K.R_PUMP, PX + K.R_PUMP, 0, 1, 0.0038, mOil);
  pumpOil.position.y = 0.295;
  oilG.add(pumpOil);

  // ───────────── 흐름 점 ─────────────
  const mkPath = (pts: V2[]) => {
    const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i]![0], p[1] - pts[i]![1]));
    const total = lens.reduce((a, b) => a + b, 0);
    return (f: number, out: THREE.Vector3): void => {
      let d = K.mod(f, 1) * total;
      let i = 0;
      while (i < lens.length - 1 && d > lens[i]!) d -= lens[i++]!;
      const k = d / lens[i]!;
      out.set(pts[i]![0] + (pts[i + 1]![0] - pts[i]![0]) * k, pts[i]![1] + (pts[i + 1]![1] - pts[i]![1]) * k, 0.012);
    };
  };
  const mkDots = (name: string, n: number, pts: V2[]) => {
    const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0115, 10, 8), mDot, n);
    inst.name = name;
    inst.userData.noAO = true;
    inst.frustumCulled = false;
    setMM(inst, { kind: 'flow' });
    cut.add(inst);
    const path = mkPath(pts);
    const m4 = new THREE.Matrix4();
    const p = new THREE.Vector3();
    return (phase: number): void => {
      for (let i = 0; i < n; i++) {
        path(i / n + phase, p);
        m4.makeTranslation(p.x, p.y, p.z);
        // 공 자리의 점은 공 뒤에 숨는다
        inst.setMatrixAt(i, m4);
      }
      inst.instanceMatrix.needsUpdate = true;
    };
  };
  const dotsIn = mkDots('dotsIn', 7, [[0.3, 0.55], [0.3, 0.37], [0.55, 0.37], [0.585, 0.335]]);
  const dotsOut = mkDots('dotsOut', 11, [[0.565, 0.31], [0.565, 0.25], [0.1, 0.25], [0.1, 0.45]]);
  const dotsRet = mkDots('dotsRet', 9, [[-0.12, 0.45], [-0.12, 0.28], [-0.28, 0.28], [-0.28, 0.56]]);

  // ───────────── 화살표 ─────────────
  const handDown = arrow('handDown', PURPLE, 0.24, 0.016);
  handDown.rotation.z = PI;
  const handUp = arrow('handUp', PURPLE, 0.24, 0.016);
  const ramUp = arrow('ramForce', ORANGE, 0.4, 0.04);
  ramUp.position.z = 0.2;
  const plDown = arrow('plungerForce', ORANGE, 0.17, 0.013);
  plDown.rotation.z = PI;
  const loadDown = arrow('loadForce', 0xd63a55, 0.34, 0.032);
  loadDown.rotation.z = PI;
  g.add(handDown, handUp, ramUp, plDown, loadDown);
  const turnA = named(new THREE.Group(), 'turnArrow');
  {
    const m = glow(PURPLE, 0.85);
    const arc = new THREE.TorusGeometry(0.135, 0.011, 8, 40, PI * 1.35);
    const tip = new THREE.ConeGeometry(0.03, 0.07, 14);
    const a = PI * 1.35;
    tip.rotateZ(a); // +y → (−sin a, cos a) = 호의 진행 방향
    tip.translate(0.135 * Math.cos(a), 0.135 * Math.sin(a), 0);
    const am = mesh(merge([arc, tip]), m);
    am.rotation.y = PI / 2; // 호가 y-z 평면(축 x)
    am.castShadow = false;
    turnA.add(am);
    turnA.position.set(-0.64, 0.33, 0.02);
    setMM(turnA, { kind: 'arrow' });
    g.add(turnA);
  }

  // ───────────── 지시선 끝 ─────────────
  const tGrip = addTip('t_grip', leverG, 0.96, 0.044, 0);
  const tRam = addTip('t_ram', ramG, 0.05, 1.64, K.R_RAM - 0.004);
  const tRamIn = addTip('t_ramIn', ramG, 0.06, 0.95, K.R_RAM - 0.012);
  const tSill = addTip('t_sill', ramG, -0.4, 2.14, 0.06);
  const tRel = addTip('t_rel', g, -0.625, 0.318, 0.022);
  const tPl = addTip('t_plunger', plunger, 0.03, 0.2, K.R_PUMP);
  const tIn = addTip('t_in', ballIn, 0, 0.012, 0.028);
  const tOut = addTip('t_out', ballOut, 0, -0.012, 0.028);
  // 흐름(기름) 묶음에는 지시선이 닿지 않으므로 통 안쪽 자리의 표식은 몸통에 둔다
  const tRes = addTip('t_res', g, -0.28, 0.9, 0.006);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    pos: [number, number, number];
    /** 따라갈 것: 'ram' 큰 피스톤, 'grip' 손잡이 끝 */
    follow?: 'ram' | 'grip';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '차 밑 보', target: tSill, k: 0.76, pos: [-0.88, 1.9, 0.1], follow: 'ram' },
    { st: 0, text: '큰 피스톤', target: tRam, k: 0.76, pos: [0.74, 1.66, 0.3], follow: 'ram' },
    { st: 0, text: '레버', target: tGrip, k: 0.76, pos: [0.36, -0.04, 0.2], follow: 'grip' },
    { st: 0, text: '릴리스', target: tRel, k: 0.76, pos: [-0.82, 0.72, 0.2] },
    { st: 1, text: '레버', target: tGrip, k: 0.5, pos: [-0.04, -0.25, 0.3], follow: 'grip' },
    { st: 1, text: '작은 피스톤', target: tPl, k: 0.5, pos: [0.98, 0.2, 0.5] },
    { st: 1, text: '들어오는 밸브', target: tIn, k: 0.5, pos: [0.0, 0.74, 0.52] },
    { st: 1, text: '나가는 밸브', target: tOut, k: 0.5, pos: [0.16, 0.05, 0.42] },
    { st: 1, text: '기름 통', target: tRes, k: 0.5, pos: [-0.62, 1.05, 0.2] },
    { st: 2, text: '큰 피스톤', target: tRamIn, k: 0.72, pos: [0.82, 1.3, 0.3] },
    { st: 2, text: '기름 통', target: tRes, k: 0.72, pos: [-0.76, 1.14, 0.2] },
    { st: 2, text: '릴리스', target: tRel, k: 0.72, pos: [-0.78, 0.66, 0.2] },
    { st: 2, text: '작은 피스톤', target: tPl, k: 0.72, pos: [0.98, 0.2, 0.45] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(...d.pos);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  let movedAt = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  // 손 조작 상태
  const M = { q: 0, h: 0, open: 0, rel: 0, dq: 0, cIn: 0, cOut: 0, cRet: 0 };
  let blend: { q: number; open: number; t0: number } | null = null;
  let cur: K.Pose186 = K.state186(0);
  let curTh = 0;

  const manualPose = (): K.Pose186 => {
    const moving = stopped() || performance.now() - movedAt < 350;
    const flow = moving ? 1 : 0;
    const returning = M.rel === 1 && M.h > 0.0005;
    return {
      q: M.q,
      h: M.h,
      open: M.open,
      inlet: M.dq > 1e-4 ? flow : 0,
      outlet: M.dq < -1e-4 ? flow : 0,
      // 릴리스를 연 채 누르면 기름이 그대로 통으로 돌아간다
      ret: returning || (M.rel === 1 && M.dq < -1e-4 && moving) ? 1 : 0,
      cIn: M.cIn,
      cOut: M.cOut,
      cRet: M.cRet,
      phase: returning ? 'down' : M.rel === 1 ? 'open' : 'pump'
    };
  };

  const apply = (): void => {
    let p: K.Pose186;
    if (manual) p = manualPose();
    else {
      p = K.state186(tm);
      if (blend !== null) {
        const k = K.smooth((tm - blend.t0) / 0.6);
        if (k >= 1) blend = null;
        else p = { ...p, q: blend.q + (p.q - blend.q) * k, open: blend.open + (p.open - blend.open) * k };
      }
    }
    cur = p;

    // 손잡이·연결판·플런저
    const L = K.lever(p.q);
    curTh = L.th;
    leverG.position.set(L.F[0], L.F[1], 0);
    leverG.rotation.z = L.th;
    linkG.rotation.z = Math.atan2(L.F[1] - K.PIN_B[1], L.F[0] - K.PIN_B[0]);
    pinF.position.set(L.F[0], L.F[1], 0);
    pinP.position.set(L.P[0], L.P[1], 0);
    plunger.position.y = L.P[1] - 0.45;

    // 큰 피스톤
    ramG.position.y = p.h;

    // 밸브 공과 용수철
    const xi = 0.404 + 0.036 * p.inlet;
    ballIn.position.x = xi;
    springIn.position.x = xi + 0.027;
    springIn.scale.x = 0.52 - (xi + 0.027);
    const xo = 0.374 - 0.036 * p.outlet;
    ballOut.position.x = xo;
    springOut.position.x = 0.25;
    springOut.scale.x = xo - 0.027 - 0.25;

    // 릴리스: 바늘이 돌며 왼쪽으로 물러난다
    release.position.x = -0.04 * p.open;
    release.rotation.x = -p.open * PI * 1.65;

    // 기름 높이
    resOil.scale.y = K.RES_LEVEL - K.RES_DROP * p.h - 0.44;
    cylOil.scale.y = 0.018 + p.h;
    pumpOil.scale.y = Math.max(0.001, L.P[1] - 0.45 - 0.295);
    // 평면은 [0,1] → 자리와 높이
    dotsIn(p.cIn * 0.5);
    dotsOut(p.cOut * 0.5);
    dotsRet(p.cRet * 3);

    // 화살표
    const tipX = L.F[0] + 0.98 * Math.cos(L.th);
    const tipY = L.F[1] + 0.98 * Math.sin(L.th);
    handDown.visible = p.outlet > 0.3;
    handDown.position.set(tipX + 0.01, tipY + 0.31, 0.06);
    handUp.visible = p.inlet > 0.3;
    handUp.position.set(tipX + 0.01, tipY + 0.075, 0.06);
    ramUp.visible = stage === 2 && p.outlet > 0.3 && p.h < K.H_TOP - 1e-4 && p.open < 0.5;
    ramUp.position.set(0, 0.5 + p.h, 0.2);
    plDown.visible = stage === 1 && p.outlet > 0.3;
    plDown.position.set(PX, 0.66 + 0.2 * p.q, 0.12);
    loadDown.visible = stage === 2 && p.ret > 0.3 && p.h > 0.002;
    loadDown.position.set(0, 0.98 + p.h, 0.2);
    const turning =manual ? Math.abs(M.open - M.rel) > 0.02 : p.phase === 'open' || p.phase === 'close';
    turnA.visible = turning;
    turnA.scale.z = p.phase === 'close' || (manual && M.rel === 0) ? -1 : 1;

    front.visible = stage === 0;
    baseFull.visible = stage === 0;
    baseHalf.visible = stage !== 0;
    cut.visible = stage !== 0;

    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      wraps[i]!.visible = d.st === stage;
      if (d.follow === 'ram') wraps[i]!.position.y = d.pos[1] + p.h;
      // 손잡이 끝을 따라가는 이름표: pos 는 끝에서 떨어진 거리
      if (d.follow === 'grip') wraps[i]!.position.set(tipX + d.pos[0], Math.max(0.3, tipY + d.pos[1]), d.pos[2]);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  const enterManual = (): void => {
    if (manual) return;
    const p = cur;
    manual = true;
    blend = null;
    Object.assign(M, { q: p.q, h: p.h, open: p.open, rel: 0, dq: 0, cIn: p.cIn, cOut: p.cOut, cRet: p.cRet });
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const p = cur;
    const out: MovementNote[] = [];
    out.push({ label: '큰 피스톤이 오른 높이', value: `${(p.h * 100).toFixed(0)}mm` });
    out.push({ label: '손잡이 각', value: `${((curTh * 180) / PI).toFixed(0)}°` });
    const valve = p.ret > 0 || p.open > 0.5 ? '릴리스 열림' : p.inlet > 0.3 ? '들어오는 밸브 열림' : p.outlet > 0.3 ? '나가는 밸브 열림' : '모두 닫힘';
    out.push({ label: '밸브', value: valve });
    const principle = [
      '레버를 누를 때마다 큰 피스톤이 조금씩 올라가요. 손을 멈춰도 내려오지 않아요.',
      '올리면 통의 기름을 빨아들이고, 누르면 큰 실린더로 밀어 넣어요. 공 밸브가 거꾸로 가는 길을 막아요.',
      '큰 피스톤은 작은 피스톤보다 지름이 2.5배라 넓이가 약 6배예요. 그래서 약 6배 큰 힘으로 조금씩 올라가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '손잡이는 실제보다 짧게, 속의 기름 길과 밸브는 크고 평평하게 그렸어요.' });
    if (stage !== 0) out.push({ label: '메모', value: '속을 보려고 앞쪽 반을 잘라 냈어요. 살구색은 잘린 면, 파랑은 기름이에요.' });
    out.push({ label: '메모', value: '릴리스 밸브를 열면 차 무게에 눌려 기름이 통으로 돌아가요.' });
    return out;
  };

  const VIEW0 = { pos: [0.57, 1.86, 3.72] as [number, number, number], target: [0.25, 1.24, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '레버를 누를 때마다 큰 피스톤이 조금씩 올라가요.', view: VIEW0 },
      { id: 'pump', label: '펌프', hint: '작은 피스톤이 기름을 밀어 보내요.', view: { pos: [0.66, 1.15, 2.95], target: [0.4, 0.75, 0] } },
      { id: 'jack', label: '유압', hint: '릴리스 밸브를 열면 내려와요.', view: { pos: [0.52, 1.57, 3.6], target: [0.17, 1.17, 0] } }
    ],
    setStage,
    controls: [
      { id: 'grip', label: '손잡이 누르기', min: 0, max: 100, step: 5, value: 100, unit: '%' },
      { id: 'rel', label: '릴리스 열기', min: 0, max: 1, step: 1, value: 0 }
    ],
    presets: [
      { label: '들기', values: { grip: 0 } },
      { label: '누르기', values: { grip: 100 } },
      { label: '열기', values: { rel: 1 } },
      { label: '잠그기', values: { rel: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'grip' && id !== 'rel') return;
      enterManual();
      if (id === 'grip') {
        const q = 1 - K.clamp(v, 0, 100) / 100;
        const dq = q - M.q;
        if (Math.abs(dq) > 1e-6) {
          M.dq = dq;
          movedAt = performance.now();
          if (dq > 0) M.cIn += dq;
          else {
            M.cOut -= dq;
            if (M.rel === 0) M.h = Math.min(K.H_TOP, M.h - dq * K.RISE);
            else M.cRet -= dq * 0.3;
          }
          M.q = q;
        }
      } else {
        M.rel = v >= 0.5 ? 1 : 0;
        M.dq = 0;
        if (stopped()) {
          M.open = M.rel;
          if (M.rel === 1) M.h = 0;
        }
      }
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      // 올라가 있으면 릴리스를 열어 내려오는 장면부터 이어 간다
      tm = M.h > 0.004 ? K.timeOfDescent(M.h) : 0;
      blend = stopped() ? null : { q: M.q, open: M.open, t0: tm };
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      tm += d;
      if (manual && d > 0) {
        M.open += K.clamp(M.rel - M.open, -d * 2, d * 2);
        if (M.rel === 1 && M.open > 0.5 && M.h > 0) {
          const nh = Math.max(0, M.h - (d * K.H_TOP) / 2.5);
          M.cRet += (M.h - nh) / K.H_TOP;
          M.h = nh;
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
