// 185 돌 깨는 턱 분쇄기 — 두 밀판식(블레이크형). 모터 → 벨트 → 편심 축 → 연결봉이 오르내림 →
// 두 밀판이 펴짐 → 움직이는 턱의 아래가 고정 턱 쪽으로 → 돌이 깨짐. 되돌림은 당김 용수철과 턱의 무게.
// 설계표 docs/modern100-sheets/185.md · 식은 kit/k185.ts. x 오른쪽 = 고정 턱·돌이 들어오는 쪽, z 앞 = 보는 쪽. 소리 없음.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import type { MovementNote } from '../../mm507/types';
import { Belt, floorStand, leaderTo, openBeltPath, planar, rotArrow, setMM, tag } from '../../mm507/kit';
import { castIron, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import {
  annularSector, circlePath, extrude, hexPrism, lathe, merge, mesh, pathFrom, rodProfile, roundedRect, shapeFrom, tubeProfile, type V2
} from '../../models/parts/geom';
import { named, rboxGeo } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k185';

const { DEG } = K;
const TAU = Math.PI * 2;
const W = 0.42; // 옆판 안쪽 면(분쇄실 반 폭)
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** z 축 회전체: 프로파일 (r, z) */
function turnZ(p: V2[], segs = 48): THREE.BufferGeometry {
  const g = lathe(p, segs);
  g.rotateX(Math.PI / 2);
  return g;
}
/** x 축 회전체: 프로파일 (r, x) */
function turnX(p: V2[], segs = 32): THREE.BufferGeometry {
  const g = lathe(p, segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}
/** (x, y) 윤곽을 z0 ~ z1 로 */
function slab(s: THREE.Shape, z0: number, z1: number, c = 0.006): THREE.BufferGeometry {
  const g = extrude(s, z1 - z0, c, 24, 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
function move(g: THREE.BufferGeometry, x: number, y: number, z: number): THREE.BufferGeometry {
  g.translate(x, y, z);
  return g;
}
/** 축이 ±x·±z 인 볼트 머리 */
function bolt(axis: 'x' | 'z', x: number, y: number, z: number, af = 0.055): THREE.BufferGeometry {
  const g = hexPrism(af, 0.03, false, true);
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  else g.rotateX(Math.PI / 2);
  return move(g, x, y, z);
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
/** 왼쪽(−1)·오른쪽(+1)으로 열린 반원 홈의 점들: 면 x = cx, 위 → 아래 */
function notch(cx: number, cy: number, r: number, into: number, down = true): V2[] {
  const out: V2[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI / 2 - (Math.PI * i) / 14;
    out.push([cx + into * r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return down ? out : out.reverse();
}

const SEAT_R = 0.036;
const TOG_R = 0.034;

/** 밀판의 옆모습: 양 끝이 둥근 판. 원점 → (len, 0) */
function toggleShape(len: number): THREE.Shape {
  const a = Math.asin(0.021 / TOG_R);
  const p: V2[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = a + ((TAU - 2 * a) * i) / 18;
    p.push([TOG_R * Math.cos(t), TOG_R * Math.sin(t)]);
  }
  for (let i = 0; i <= 18; i++) {
    const t = Math.PI + a + ((TAU - 2 * a) * i) / 18;
    p.push([len + TOG_R * Math.cos(t), TOG_R * Math.sin(t)]);
  }
  return shapeFrom(p);
}

/** 세로 이랑이 난 턱판: 폭 z ±hw, 길이 y 0~len, 이랑 마루가 x = 0, 몸은 −x 쪽 */
function ribbedPlate(len: number, hw: number, thick: number, phase: number): THREE.BufferGeometry {
  const n = 7;
  const p: V2[] = [[-hw, -thick]];
  const pitch = (2 * hw) / n;
  p.push([-hw, phase > 0 ? -0.03 : 0]);
  for (let i = 0; i < n; i++) {
    const z = -hw + pitch * (i + 0.5);
    const hi = phase > 0 ? 0 : -0.03;
    p.push([z - pitch * 0.14, hi], [z + pitch * 0.14, hi]);
    if (i < n - 1) {
      const lo = phase > 0 ? -0.03 : 0;
      p.push([z + pitch * 0.36, lo], [z + pitch * 0.64, lo]);
    }
  }
  p.push([hw, phase > 0 ? -0.03 : 0], [hw, -thick]);
  const g = extrude(shapeFrom(p), len, 0); // 윤곽 (z, x) 를 길이로
  const m = new THREE.Matrix4().makeBasis(v3(0, 0, -1), v3(1, 0, 0), v3(0, -1, 0)); // 모양 x→−z, 모양 y→x, 밀기→−y
  g.applyMatrix4(m);
  return move(g, 0, len / 2, 0);
}

export default function buildD185(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(3.98, 1.7);
  stand.position.x = 0.13;
  g.add(stand);

  // ───────────── 재질 ─────────────
  const matFrame = paint(0x9db1ba, { roughness: 0.5 });
  const matFrameD = paint(0x7f96a1, { roughness: 0.55 });
  const matWheel = castIron({ color: 0x4d565f, roughness: 0.5, metalness: 0.6 });
  const matMov = paint(0x2f7fd8, { roughness: 0.4 });
  const matPlate = steel({ color: 0x9aa4ae, roughness: 0.42, metalness: 0.85, grain: false });
  const matPit = paint(0xf2b619, { roughness: 0.42 });
  const matTog = paint(0x2f9e6b, { roughness: 0.42 });
  const matEcc = paint(0xe0572e, { roughness: 0.4 });
  const matShaft = steel({ color: 0xcdd5dc });
  const matBolt = darkSteel({ color: 0x5c656f });
  const matCut = paint(0xf2c79b, { roughness: 0.75, metalness: 0 });
  const matCon = plastic(0xc9c5bb, { roughness: 0.9 });
  const matRub = rubber({ color: 0x2b2e33 });
  const matMotor = paint(0x3f7fb0, { roughness: 0.45 });
  const matBig = plastic(0x8b7f70, { roughness: 0.92 });
  const matMid = plastic(0xab9b84, { roughness: 0.92 });
  const matBit = plastic(0xc8b795, { roughness: 0.92 });
  for (const m of [matBig, matMid, matBit]) m.flatShading = true;

  const near = named(new THREE.Group(), 'nearSide'); // 겉모습에서만 보이는 앞쪽 부품
  const cutG = named(new THREE.Group(), 'cutFaces');
  g.add(near, cutG);

  // ───────────── 받침 기둥(콘크리트) ─────────────
  const found = named(new THREE.Group(), 'foundation');
  found.add(named(mesh(rboxGeo(-1.03, -0.34, 0.18, 0.55, -0.6, 0.6, 0.03, 0.01), matCon), 'pierRear'));
  for (const s of [-1, 1]) {
    const z0 = s < 0 ? -0.6 : 0.425;
    (s < 0 ? found : near).add(named(mesh(rboxGeo(0.86, 1.24, 0.18, 0.55, z0, z0 + 0.175, 0.03, 0.01), matCon), `pierFront${s}`));
  }
  setMM(found, { kind: 'block' });
  g.add(found);

  // ───────────── 틀: 옆판 둘 · 앞벽 · 뒷벽 · 뒤 밀판 받이 ─────────────
  const frame = named(new THREE.Group(), 'frame');
  setMM(frame, { kind: 'block' });
  g.add(frame);
  const sidePts: V2[] = [[-0.98, 0.55], [1.18, 0.55], [1.18, 1.69], [1.13, 1.74], [-0.44, 1.74], [-0.94, 1.27], [-0.98, 1.2]];
  const housing = (r: number, w: number): THREE.Shape => {
    // 축받이 덮개: 둥근 머리 + 넓은 발(발바닥 y = 0, 구멍 높이 h 는 호출하는 쪽에서)
    const h = r === 0.15 ? 0.16 : 0.12;
    const s = new THREE.Shape();
    s.moveTo(-w, 0);
    s.lineTo(w, 0);
    s.lineTo(w, 0.045);
    s.lineTo(r, 0.06);
    s.lineTo(r, h);
    s.absarc(0, h, r, 0, Math.PI, false);
    s.lineTo(-r, 0.06);
    s.lineTo(-w, 0.045);
    s.closePath();
    return s;
  };
  for (const s of [-1, 1]) {
    const par = s > 0 ? near : frame;
    const zs = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    par.add(named(mesh(slab(shapeFrom(sidePts), ...zs(W, 0.49)), matFrame), `sidePlate${s}`));
    // 바깥 보강 띠: 아래 플랜지, 세로 리브 넷, 위 테
    const ribs: THREE.BufferGeometry[] = [slab(roundedRect(-1.02, 0.55, 1.22, 0.605, 0.01), ...zs(0.488, 0.575))];
    ribs.push(slab(roundedRect(-0.44, 1.675, 1.16, 1.74, 0.01), ...zs(0.488, 0.545)));
    for (const [x, y1] of [[-0.9, 1.24], [-0.36, 1.68], [0.22, 1.68], [0.78, 1.68], [1.13, 1.68]] as V2[]) {
      ribs.push(slab(roundedRect(x - 0.022, 0.6, x + 0.022, y1, 0.008), ...zs(0.488, 0.545)));
    }
    par.add(named(mesh(merge(ribs), matFrameD), `ribs${s}`));
    const bolts: THREE.BufferGeometry[] = [];
    for (const x of [-0.75, -0.55, 0.95, 1.05]) {
      const b = hexPrism(0.05, 0.03, false, true);
      bolts.push(move(b, x, 0.62, s * 0.548));
    }
    // 축받이 둘
    par.add(named(mesh(move(slab(housing(0.15, 0.19), ...zs(0.425, 0.565), 0.01), K.E[0], 1.74, 0), matFrameD), `bearingEcc${s}`));
    par.add(named(mesh(move(slab(housing(0.115, 0.155), ...zs(0.425, 0.565), 0.01), K.PIV[0], 1.74, 0), matFrameD), `bearingPiv${s}`));
    for (const x of [K.E[0] - 0.17, K.E[0] + 0.17, K.PIV[0] + 0.135]) {
      const b = hexPrism(0.034, 0.03, false, true);
      bolts.push(move(b, x, 1.8, s * 0.495));
    }
    par.add(named(mesh(merge(bolts), matBolt), `frameBolts${s}`));
  }
  // 앞벽(고정 턱을 받친다)과 바깥 가로 리브
  {
    const gs = [slab(roundedRect(0.99, 0.6, 1.09, 1.74, 0.006), -W, W, 0.002)];
    for (const y of [0.72, 1.0, 1.28, 1.56]) gs.push(slab(roundedRect(1.085, y - 0.025, 1.17, y + 0.025, 0.008), -W, W, 0.004));
    frame.add(named(mesh(merge(gs), matFrame), 'frontWall'));
    const bs: THREE.BufferGeometry[] = [];
    for (const y of [0.86, 1.14, 1.42]) for (const z of [-0.27, 0, 0.27]) bs.push(bolt('x', 1.105, y, z));
    frame.add(named(mesh(merge(bs), matBolt), 'jawBolts'));
  }
  // 뒷벽: 당김대가 지나는 구멍
  const HOLE: K.P2 = [-0.94, 0.655];
  {
    const s = new THREE.Shape();
    s.moveTo(-W, 0.55);
    s.lineTo(W, 0.55);
    s.lineTo(W, 1.2);
    s.lineTo(-W, 1.2);
    s.closePath();
    s.holes.push(circlePath(0, HOLE[1], 0.036));
    const w = extrude(s, 0.08, 0);
    w.rotateY(Math.PI / 2);
    frame.add(named(mesh(move(w, HOLE[0], 0, 0), matFrame), 'rearWall'));
    // 뒤 밀판 받이(홈이 앞으로 열림)와 틈 맞춤 쐐기
    const seat = shapeFrom([[-0.845, 0.87], [K.R[0], 0.87], ...notch(K.R[0], K.R[1], SEAT_R, -1, false), [K.R[0], 1.09], [-0.845, 1.09]]);
    frame.add(named(mesh(slab(seat, -W, W, 0.003), matFrameD), 'rearSeat'));
    frame.add(named(mesh(slab(shapeFrom([[-0.9, 0.85], [-0.845, 0.85], [-0.845, 1.13], [-0.9, 1.13]]), -W + 0.02, W - 0.02, 0.003), matPlate), 'shim'));
  }
  // 잘린 면(옆판을 떼어 낸 자리)
  for (const [i, r] of [[0.99, 0.6, 1.09, 1.74], [-0.98, 0.55, -0.9, 1.2]].entries()) {
    cutG.add(named(mesh(slab(roundedRect(r[0]! + 0.001, r[1]! + 0.001, r[2]! - 0.001, r[3]! - 0.001, 0.004), W + 0.001, W + 0.005, 0), matCut), `cut${i}`));
  }

  // ───────────── 고정 턱 ─────────────
  const fixJaw = named(mesh(ribbedPlate(0.96, W - 0.012, 0.04, 1), matPlate), 'fixJaw');
  fixJaw.rotation.y = Math.PI; // 이랑이 −x 를 본다
  fixJaw.position.set(K.FIX_X, 0.78, 0);
  frame.add(fixJaw);

  // ───────────── 움직이는 턱(매단 축 둘레로 흔들린다) ─────────────
  const pivShaft = named(new THREE.Group(), 'pivShaft');
  pivShaft.position.set(K.PIV[0], K.PIV[1], 0);
  pivShaft.add(named(mesh(turnZ(rodProfile(0.055, -0.6, 0.41, 0.01, 0.004)), matShaft), 'pivShaftFar'));
  frame.add(pivShaft);
  {
    const n = named(mesh(turnZ(rodProfile(0.055, 0.41, 0.6, 0, 0.01)), matShaft), 'pivShaftNear');
    n.position.set(K.PIV[0], K.PIV[1], 0);
    near.add(n);
  }
  const jaw = named(new THREE.Group(), 'movJaw');
  setMM(jaw, { kind: 'lever' });
  jaw.position.set(K.PIV[0], K.PIV[1], 0);
  g.add(jaw);
  const loc = (p: V2[]): V2[] => p.map(([x, y]) => [x - K.PIV[0], y - K.PIV[1]]);
  {
    const body: V2[] = loc([
      [0.3, 1.955], [0.16, 1.93], [0.138, 1.8], [0.29, 1.27], [0.4, 1.09], [K.J0[0], 1.06],
      ...notch(K.J0[0], K.J0[1], SEAT_R, 1), [K.J0[0], 0.9], [0.43, 0.77], [0.755, 0.77], [0.385, 1.7]
    ]);
    const web = shapeFrom(body);
    web.holes.push(circlePath(0, 0, 0.056));
    const rim = shapeFrom(body);
    rim.holes.push(circlePath(0, 0, 0.056));
    rim.holes.push(pathFrom(loc([[0.235, 1.68], [0.335, 1.66], [0.485, 1.27], [0.36, 1.29]])));
    rim.holes.push(pathFrom(loc([[0.375, 1.22], [0.5, 1.2], [0.625, 0.88], [0.54, 0.86], [0.535, 1.1], [0.44, 1.13]])));
    jaw.add(named(mesh(merge([slab(web, -0.34, 0.34, 0), slab(rim, 0.339, 0.385, 0.006), slab(rim, -0.385, -0.339, 0.006)]), matMov), 'jawBody'));
    jaw.add(named(mesh(turnZ(tubeProfile(0.0555, 0.105, -0.4, 0.4, 0.008)), matMov), 'jawHub'));
    // 턱판(이랑)
    const pl = named(mesh(ribbedPlate(1.0, 0.385, 0.076, -1), matPlate), 'jawPlate');
    pl.position.set(K.F0[0] - K.PIV[0], K.F0[1] - K.PIV[1], 0);
    pl.rotation.z = K.NIP * DEG;
    jaw.add(pl);
    // 당김대를 거는 귀
    const ear = new THREE.Shape();
    ear.moveTo(0.43 - K.PIV[0], 0.79 - K.PIV[1]);
    ear.lineTo(0.43 - K.PIV[0], 0.67 - K.PIV[1]);
    ear.absarc(0.47 - K.PIV[0], 0.67 - K.PIV[1], 0.04, Math.PI, TAU, false);
    ear.lineTo(0.51 - K.PIV[0], 0.79 - K.PIV[1]);
    ear.closePath();
    jaw.add(named(mesh(merge([slab(ear, 0.026, 0.056, 0.004), slab(ear, -0.056, -0.026, 0.004)]), matMov), 'rodEar'));
  }
  const EAR: K.P2 = [0.47 - K.PIV[0], 0.67 - K.PIV[1]];

  // ───────────── 편심 축: 큰 축 + 치우친 원판 + 양쪽 무거운 바퀴 ─────────────
  const ecc = named(new THREE.Group(), 'eccShaft');
  setMM(ecc, { kind: 'wheel', axis: 'z' });
  ecc.position.set(K.E[0], K.E[1], 0);
  g.add(ecc);
  ecc.add(named(mesh(turnZ(rodProfile(0.066, -0.82, 0.25, 0.012, 0)), matShaft), 'shaftFar'));
  const disc = named(mesh(turnZ(rodProfile(0.15, -0.215, 0.215, 0.006, 0.006)), matEcc), 'eccDisc');
  disc.position.x = K.ECC;
  ecc.add(disc);
  const nearRot = named(new THREE.Group(), 'nearWheel');
  ecc.add(nearRot);
  nearRot.add(named(mesh(turnZ(rodProfile(0.066, 0.25, 0.82, 0, 0.012)), matShaft), 'shaftNear'));
  const cutRot = named(mesh(turnZ([[0, 0.2505], [0.064, 0.2505], [0.064, 0.254], [0, 0.254]]), matCut), 'shaftCut');
  ecc.add(cutRot);
  // 축 가운데 점(잘린 면): 도는 중심이 보이게
  const dot = named(mesh(turnZ([[0, 0.254], [0.014, 0.254], [0.014, 0.258], [0, 0.258]], 24), matBolt), 'shaftDot');
  ecc.add(dot);
  const discDot = named(mesh(turnZ([[0, 0.215], [0.013, 0.215], [0.013, 0.2195], [0, 0.2195]], 24), paint(0xffffff)), 'discDot');
  discDot.position.x = K.ECC + 0.075;
  ecc.add(discDot);
  for (const s of [-1, 1]) {
    const zc = s * 0.69;
    const par = s > 0 ? nearRot : ecc;
    const h = 0.08;
    const rim: V2[] = [[0.47, -h], [0.592, -h], [0.6, -h + 0.008]];
    if (s > 0) for (const z of [-0.045, 0, 0.045]) rim.push([0.6, z - 0.02], [0.565, z - 0.011], [0.565, z + 0.011], [0.6, z + 0.02]);
    rim.push([0.6, h - 0.008], [0.592, h], [0.47, h], [0.462, h - 0.008], [0.462, -h + 0.008], [0.47, -h]);
    const gs = [turnZ(rim, 72), turnZ(tubeProfile(0.066, 0.13, -0.09, 0.09, 0.01))];
    for (let i = 0; i < 6; i++) {
      const sp = slab(shapeFrom([[0.12, -0.05], [0.468, -0.034], [0.468, 0.034], [0.12, 0.05]]), -0.028, 0.028, 0.008);
      sp.rotateZ((i * TAU) / 6);
      gs.push(sp);
    }
    gs.push(slab(annularSector(0.33, 0.466, 125 * DEG, 235 * DEG), -0.05, 0.05, 0.008)); // 치우친 무게를 맞추는 추
    const w = named(mesh(merge(gs), matWheel), `flywheel${s}`);
    w.position.z = zc;
    par.add(w);
  }

  // ───────────── 연결봉(위는 편심 원판에 끼운 고리, 아래는 두 밀판의 자리) ─────────────
  const pit = named(new THREE.Group(), 'pitman');
  setMM(pit, { kind: 'lever' });
  g.add(pit);
  {
    const H = -K.PIT_H;
    const w = K.PIT_W;
    const R0 = 0.2;
    const a0 = Math.asin(0.078 / R0);
    const out: V2[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = -Math.PI / 2 + a0 + ((TAU - 2 * a0) * i) / 40;
      out.push([R0 * Math.cos(a), R0 * Math.sin(a)]);
    }
    const body: V2[] = [
      ...out, [-0.066, -0.27], [-0.066, H + 0.16], [-w, H + 0.1], ...notch(-w, H, SEAT_R, 1), [-w, H - 0.06], [-w + 0.02, H - 0.075],
      [w - 0.02, H - 0.075], [w, H - 0.06], ...notch(w, H, SEAT_R, -1, false), [w, H + 0.1], [0.066, H + 0.16], [0.066, -0.27]
    ];
    const web = shapeFrom(body);
    web.holes.push(circlePath(0, 0, 0.152));
    const rim = shapeFrom(body);
    rim.holes.push(circlePath(0, 0, 0.152), pathFrom([[-0.034, -0.27], [0.034, -0.27], [0.034, H + 0.17], [-0.034, H + 0.17]]));
    pit.add(named(mesh(merge([slab(web, -0.155, 0.155, 0), slab(rim, 0.154, 0.2, 0.006), slab(rim, -0.2, -0.154, 0.006)]), matPit), 'pitBody'));
  }

  // ───────────── 두 밀판 ─────────────
  const mkTog = (name: string, len: number): THREE.Mesh => {
    const m = named(mesh(slab(toggleShape(len), -0.2, 0.2, 0.004), matTog), name);
    setMM(m, { kind: 'lever' });
    g.add(m);
    return m;
  };
  const tog1 = mkTog('toggleFront', K.L1);
  const tog2 = mkTog('toggleRear', K.L2);

  // ───────────── 당김대와 당김 용수철(턱을 뒤로 당겨 밀판이 빠지지 않게) ─────────────
  const rod = named(new THREE.Group(), 'pullRod'); // 원점 = 귀의 핀, 로컬 −x 로 뻗는다
  setMM(rod, { kind: 'lever' });
  g.add(rod);
  const ROD_LEN = 1.655;
  {
    rod.add(named(mesh(turnX(rodProfile(0.017, -ROD_LEN, -0.03, 0.004, 0), 24), matShaft), 'rodBar'));
    rod.add(named(mesh(turnZ(tubeProfile(0.0125, 0.034, -0.024, 0.024, 0.003), 32), matShaft), 'rodEye'));
    const nut = hexPrism(0.07, 0.03, true, true);
    nut.rotateZ(Math.PI / 2);
    const wash = turnX(tubeProfile(0.017, 0.06, -ROD_LEN + 0.06, -ROD_LEN + 0.075, 0.002));
    rod.add(named(mesh(merge([move(nut, -ROD_LEN + 0.044, 0, 0), wash]), matBolt), 'rodNut'));
  }
  const earPin = named(mesh(turnZ(rodProfile(0.0125, -0.066, 0.066, 0.003, 0.003), 24), matBolt), 'earPin');
  earPin.position.set(EAR[0], EAR[1], 0);
  jaw.add(earPin);
  const WALL_X = -0.98;
  const spring = coilSpring('pullSpring', 6, 0.045, 0.0085, 0xd8452f);
  setMM(spring.group, { kind: 'spring' });
  g.add(spring.group);
  const cup = named(mesh(turnX(tubeProfile(0.036, 0.075, -0.012, 0, 0.002)), matBolt), 'springCup');
  cup.position.set(WALL_X, HOLE[1], 0);
  frame.add(cup);

  // ───────────── 받이(돌을 밀어 주는 비탈 통) ─────────────
  const feeder = named(new THREE.Group(), 'feeder');
  setMM(feeder, { kind: 'block' });
  feeder.position.set(K.LIP[0], K.LIP[1], 0);
  feeder.rotation.z = K.SLOPE * DEG;
  g.add(feeder);
  {
    const wallS = shapeFrom([[0.03, -0.03], [1.02, -0.03], [1.02, 0.74], [0.6, 0.74], [0.5, 0.52], [0.5, 0.3], [0.03, 0.2]]);
    feeder.add(named(mesh(slab(roundedRect(0, -0.03, 1.02, 0, 0.004), -0.3, 0.3, 0.002), matPlate), 'feedDeck'));
    feeder.add(named(mesh(slab(wallS, -0.325, -0.3, 0.003), matFrameD), 'feedWallFar'));
    // 앞 벽: 돌이 쌓인 통 쪽은 늘 남기고, 낮은 물길 쪽만 겉모습에서 보인다
    const boxS = shapeFrom([[0.5, -0.03], [1.02, -0.03], [1.02, 0.74], [0.6, 0.74], [0.5, 0.52]]);
    const lowS = shapeFrom([[0.03, -0.03], [0.5, -0.03], [0.5, 0.3], [0.03, 0.2]]);
    feeder.add(named(mesh(slab(boxS, 0.3, 0.325, 0), matFrameD), 'feedBoxNear'));
    const nw = named(mesh(slab(lowS, 0.3, 0.325, 0), matFrameD), 'feedWallNear');
    const nearF = named(new THREE.Group(), 'nearFeeder');
    nearF.position.copy(feeder.position);
    nearF.rotation.copy(feeder.rotation);
    nearF.add(nw);
    near.add(nearF);
    feeder.add(named(mesh(slab(roundedRect(1.0, -0.03, 1.025, 0.74, 0.004), -0.3, 0.3, 0.002), matFrameD), 'feedBack'));
    feeder.add(named(mesh(slab(shapeFrom([[0.485, 0.5], [0.5, 0.49], [0.605, 0.735], [0.59, 0.745]]), -0.3, 0.3, 0.001), matFrameD), 'feedGate'));
    // 안에 쌓인 돌(고정)
    const heapK = [K.makeRock(131, [0.27, 0.25, 0.26]), K.makeRock(142, [0.3, 0.24, 0.27])];
    const spots: [number, number, number, number][] = [
      [0.72, 0.56, -0.15, 0.4], [0.73, 0.55, 0.15, 1.7], [0.89, 0.55, -0.02, 2.9], [0.87, 0.58, 0.17, 0.9], [0.87, 0.57, -0.17, 4.0],
      [0.76, 0.68, 0.02, 2.1], [0.88, 0.7, 0.12, 5.1], [0.87, 0.7, -0.13, 3.3]
    ];
    const hs = spots.map(([x, y, z, a], i) => {
      const r = heapK[i % 2]!;
      const c = new ConvexGeometry(r.pts.map((p) => v3(...p)));
      c.rotateY(a);
      return move(c, x, y, z);
    });
    feeder.add(named(mesh(merge(hs), matBig), 'feedHeap'));
  }
  // 받이 버팀대: 앞벽에서 비탈 밑으로
  {
    const gs: THREE.BufferGeometry[] = [];
    const at = (s: number, d: number): V2 => {
      const q = K.rot([s, d], K.SLOPE * DEG);
      return [K.LIP[0] + q[0], K.LIP[1] + q[1]];
    };
    const u = at(0.76, -0.03);
    const u1 = at(0.86, -0.03);
    for (const z of [-0.24, 0.24]) {
      gs.push(slab(shapeFrom([[1.165, 1.24], [1.165, 1.33], u, u1]), z - 0.025, z + 0.025, 0.004));
      gs.push(slab(shapeFrom([[1.03, 1.735], [1.09, 1.735], at(0.17, -0.03), at(0.11, -0.03)]), z - 0.03, z + 0.03, 0.002));
    }
    frame.add(named(mesh(merge(gs), matFrameD), 'feedBracket'));
  }

  // ───────────── 나르는 벨트와 자갈 더미 ─────────────
  const conv = named(new THREE.Group(), 'conveyor');
  setMM(conv, { kind: 'block' });
  g.add(conv);
  const DR = 0.058;
  const convY = K.BELT_TOP - 0.014 - DR;
  const drums: THREE.Mesh[] = [];
  for (const [i, x] of [K.BELT_X0, K.BELT_X1].entries()) {
    const d = named(mesh(turnZ([[0, -0.4], [0.016, -0.4], [0.016, -0.345], [DR, -0.345], [DR, 0.345], [0.016, 0.345], [0.016, 0.4], [0, 0.4]], 36), matPlate), `drum${i}`);
    d.position.set(x, convY, 0);
    setMM(d, { kind: 'wheel', axis: 'z' });
    g.add(d);
    drums.push(d);
  }
  {
    const gs: THREE.BufferGeometry[] = [];
    for (const z of [-0.39, 0.39]) {
      gs.push(slab(roundedRect(K.BELT_X0 - 0.05, convY - 0.028, K.BELT_X1 + 0.045, convY + 0.028, 0.012), z - 0.012, z + 0.012, 0.003));
      for (const x of [0.72, 1.48]) gs.push(slab(roundedRect(x - 0.02, 0.18, x + 0.02, convY, 0.004), z - 0.011, z + 0.011, 0.002));
    }
    conv.add(named(mesh(merge(gs), matFrameD), 'convFrame'));
  }
  const cPath = planar(openBeltPath([K.BELT_X0, convY], DR + 0.007, [K.BELT_X1, convY], DR + 0.007), 0);
  const convBelt = new Belt(cPath, { style: 'flat', width: 0.67, thickness: 0.014, marks: 10, widthDirs: cPath.map(() => v3(0, 0, 1)) });
  convBelt.group.name = 'convBelt';
  g.add(convBelt.group);
  {
    const bitsK = K.BIT;
    const gs: THREE.BufferGeometry[] = [];
    const layers: [number, number, number, number][] = [[0.235, 9, 0.2, 0.19], [0.225, 6, 0.1, 0.3], [0.315, 5, 0.1, 0.2], [0.23, 2, 0.03, 0.1]];
    let k = 0;
    for (const [y, n, rx, rz] of layers) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + y * 9;
        const c = new ConvexGeometry(bitsK[k % 4]!.pts.map((p) => v3(p[0] * 1.05, p[1] * 1.05, p[2] * 1.05)));
        c.rotateY(k * 1.3);
        gs.push(move(c, 1.84 + rx * 0.85 * Math.cos(a), y, rz * 1.35 * Math.sin(a)));
        k++;
      }
    }
    const heap = named(mesh(merge(gs), matBit), 'gravelHeap');
    g.add(heap);
  }

  // ───────────── 모터와 벨트(앞쪽) ─────────────
  const MX = -1.46;
  const MY = 0.47;
  const motor = named(new THREE.Group(), 'motor');
  setMM(motor, { kind: 'block' });
  near.add(motor);
  {
    const fins: V2[] = [];
    const n = 28;
    for (let i = 0; i < n; i++) {
      for (const [f, r] of [[0.0, 0.142], [0.18, 0.168], [0.5, 0.168], [0.68, 0.142]] as V2[]) {
        const a = ((i + f) / n) * TAU;
        fins.push([r * Math.cos(a), r * Math.sin(a)]);
      }
    }
    const body = move(slab(shapeFrom(fins), 0.06, 0.42, 0.002), MX, MY, 0);
    const bells = move(turnZ([[0, -0.03], [0.12, -0.03], [0.165, 0.0], [0.17, 0.065], [0, 0.065]]), MX, MY, 0);
    const bell2 = move(turnZ([[0, 0.415], [0.17, 0.415], [0.165, 0.455], [0.07, 0.5], [0, 0.5]]), MX, MY, 0);
    motor.add(named(mesh(merge([body, bells, bell2]), matMotor), 'motorBody'));
    const feet = [slab(shapeFrom([[MX - 0.17, 0.25], [MX + 0.17, 0.25], [MX + 0.17, 0.275], [MX + 0.1, 0.36], [MX - 0.1, 0.36], [MX - 0.17, 0.275]]), 0.1, 0.38, 0.004)];
    motor.add(named(mesh(merge(feet), matMotor), 'motorFeet'));
    motor.add(named(mesh(slab(roundedRect(MX - 0.075, MY + 0.15, MX + 0.075, MY + 0.235, 0.012), 0.17, 0.31, 0.006), matBolt), 'motorBox'));
    motor.add(named(mesh(rboxGeo(MX - 0.22, MX + 0.22, 0.18, 0.25, 0.03, 0.45, 0.02, 0.008), matCon), 'motorBase'));
  }
  const mp = named(new THREE.Group(), 'motorPulley');
  setMM(mp, { kind: 'wheel', axis: 'z' });
  mp.position.set(MX, MY, 0);
  near.add(mp);
  {
    const prof: V2[] = [[0, 0.61], [0.128, 0.61], [0.135, 0.617]];
    for (const z of [0.645, 0.69, 0.735]) prof.push([0.135, z - 0.02], [0.1, z - 0.011], [0.1, z + 0.011], [0.135, z + 0.02]);
    prof.push([0.135, 0.763], [0.128, 0.77], [0.1, 0.77], [0.095, 0.75], [0.05, 0.75], [0.05, 0.775], [0, 0.775]);
    mp.add(named(mesh(turnZ(prof), matPlate), 'pulleyBody'));
    mp.add(named(mesh(turnZ(rodProfile(0.028, 0.49, 0.8, 0, 0.006), 24), matShaft), 'motorShaft'));
    mp.add(named(mesh(slab(roundedRect(0.058, -0.012, 0.09, 0.012, 0.005), 0.748, 0.756, 0.001), paint(0xf2b619)), 'pulleyMark'));
  }
  const RB = 0.587;
  const RM = 0.122;
  const vPath = openBeltPath(K.E, RB, [MX, MY], RM, 32);
  const vProf: V2[] = [[0.012, -0.017], [0.012, 0.017], [-0.016, 0.0105], [-0.016, -0.0105]];
  const vb: THREE.BufferGeometry[] = [];
  {
    // openBeltPath 는 반시계 진행이라 왼쪽 법선이 안쪽 — 단면의 안쪽이 좁다
    const n = vPath.length;
    for (const z of [0.645, 0.69, 0.735]) {
      const pts: THREE.Vector3[] = [];
      for (const [x, y] of vPath) pts.push(v3(x, y, z));
      const pos: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i < n; i++) {
        const a = vPath[(i - 1 + n) % n]!;
        const b = vPath[(i + 1) % n]!;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const nx = (b[1] - a[1]) / l;
        const ny = -(b[0] - a[0]) / l; // 바깥
        for (const [d, w] of vProf) pos.push(pts[i]!.x + nx * d, pts[i]!.y + ny * d, z + w);
      }
      for (let i = 0; i < n; i++) for (let m = 0; m < 4; m++) {
        const a = i * 4 + m;
        const b = ((i + 1) % n) * 4 + m;
        const c = ((i + 1) % n) * 4 + ((m + 1) % 4);
        const d = i * 4 + ((m + 1) % 4);
        idx.push(a, b, d, b, c, d);
      }
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      q.setIndex(idx);
      q.computeVertexNormals();
      vb.push(q);
    }
  }
  matRub.side = THREE.DoubleSide;
  near.add(named(mesh(merge(vb), matRub), 'driveBelts'));

  // ───────────── 돌 ─────────────
  const hull = (r: K.Rock): THREE.BufferGeometry => new ConvexGeometry(r.pts.map((p) => v3(...p)));
  const rocks = named(new THREE.Group(), 'rocks');
  g.add(rocks);
  // 큰 돌: 나이 BIG_FROM ~ BREAK → 한꺼번에 셋까지. 자리 n 의 돌은 n mod 4
  const bigGeo = K.BIG.map(hull);
  const bigs = [0, 1, 2, 3].map((i) => named(mesh(bigGeo[i % 2]!, matBig), `bigRock${i}`));
  const midGeo = K.MID.map(hull);
  const mids = [0, 1].map((s) => K.MID.map((_, i) => named(mesh(midGeo[i]!, matMid), `midRock${s}_${i}`)));
  const bitGeo = K.BIT.map(hull);
  const bits = [0, 1].map((s) => Array.from({ length: K.BITS }, (_, j) => named(mesh(bitGeo[K.bitRock(j)]!, matBit), `gravel${s}_${j}`)));
  for (const m of [...bigs, ...mids.flat(), ...bits.flat()]) rocks.add(m);
  const put = (m: THREE.Object3D, q: K.Pose): void => {
    m.visible = q.on;
    if (!q.on) return;
    m.position.set(q.x, q.y, q.z);
    m.rotation.z = q.r;
  };

  // ───────────── 화살표 ─────────────
  const straight = (name: string, color: number, len: number): THREE.Group => {
    const a = named(new THREE.Group(), name);
    const m = glow(color, 0.85);
    m.depthTest = false;
    m.depthWrite = false;
    a.add(mesh(move(turnX(rodProfile(0.016, 0, len - 0.09), 16), 0, 0, 0), m), mesh(turnX([[0, len - 0.1], [0.046, len - 0.1], [0, len]], 24), m));
    a.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
      o.renderOrder = 8;
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(a, { kind: 'arrow' });
    g.add(a);
    return a;
  };
  const pitArrow = straight('pitArrow', 0xd8362f, 0.3);
  const jawArrow = straight('jawArrow', 0xd8362f, 0.27);
  const spin = rotArrow(0.3, false);
  spin.name = 'spinArrow';
  g.add(spin);

  // ───────────── 지시선 끝 ─────────────
  const tMovTop = addTip('t_movTop', jaw, 0.42 - K.PIV[0], 1.72 - K.PIV[1], 0.3);
  const tMov = addTip('t_mov', jaw, 0.45 - K.PIV[0], 1.45 - K.PIV[1], 0.386);
  const tFixTop = addTip('t_fixTop', frame, 0.965, 1.74, 0.38);
  const tFix = addTip('t_fix', frame, 0.965, 1.3, 0.409);
  const tEcc = addTip('t_ecc', ecc, K.ECC + 0.09, 0, 0.217);
  const tRod = addTip('t_rod', pit, 0.05, -0.55, 0.201);
  const tTog1 = addTip('t_tog1', tog1, 0.3, 0.01, 0.201);
  const tSpr = addTip('t_spr', rod, -ROD_LEN + 0.095, 0.03, 0.045);
  const tStone = addTip('t_stone', rocks, 0, 0, 0);
  const tStone0 = addTip('t_stone0', feeder, 0.8, 0.8, 0.12);
  const tBits = addTip('t_bits', g, 1.84, 0.32, 0.22);
  const tMot = addTip('t_mot', motor, MX, MY + 0.05, 0.47);
  const tWheel = addTip('t_wheel', g, K.E[0] - 0.44, K.E[1] + 0.29, 0.772);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    pos: [number, number, number];
    still?: boolean;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '모터', target: tMot, k: 0.62, pos: [-1.62, 1.02, 0.5] },
    { st: 0, text: '무거운 바퀴', target: tWheel, k: 0.62, pos: [-1.25, 2.35, 0.7] },
    { st: 0, text: '움직이는 턱', target: tMovTop, k: 0.62, pos: [0.3, 2.62, 0.2] },
    { st: 0, text: '고정 턱', target: tFixTop, k: 0.62, pos: [1.35, 1.35, 0.6] },
    { st: 0, text: '돌', target: tStone0, k: 0.62, pos: [1.25, 2.85, 0.1] },
    { st: 0, text: '자갈', target: tBits, k: 0.62, pos: [1.75, 0.8, 0.5] },
    { st: 1, text: '움직이는 턱', target: tMov, k: 0.45, pos: [0.0, 1.35, 0.5] },
    { st: 1, text: '고정 턱', target: tFix, k: 0.45, pos: [1.38, 1.5, 0.45] },
    { st: 1, text: '돌', target: tStone, k: 0.5, pos: [0.68, 2.02, 0.5] },
    { st: 1, text: '자갈', target: tBits, k: 0.45, pos: [1.68, 0.62, 0.45] },
    { st: 2, text: '편심 축', target: tEcc, k: 0.5, pos: [-0.75, 2.08, 0.45], still: true },
    { st: 2, text: '연결봉', target: tRod, k: 0.5, pos: [-0.72, 1.45, 0.45] },
    { st: 2, text: '밀판', target: tTog1, k: 0.5, pos: [0.2, 1.24, 0.5] },
    { st: 2, text: '움직이는 턱', target: tMov, k: 0.5, pos: [0.62, 2.1, 0.45] },
    { st: 2, text: '당김 용수철', target: tSpr, k: 0.5, pos: [-1.12, 1.02, 0.2] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    if (d.still) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, d.target));
    const k = d.k * [1.25, 1.35, 1.2][d.st]!;
    w.scale.set(k, k, 1);
    w.position.set(...d.pos);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let goal = 0; // 조작이 가리키는 상(앞으로만 간다)
  let ph = 0; // 지금 상
  let jawV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  /** 상 → 벌어진 정도 0~100 */
  const openPct = (p: number): number => (100 * K.mech(p).jaw) / K.JAW_OPEN;
  const closing = (p: number): boolean => K.mod(p, 1) >= K.U_OPEN;
  /** 지금 상에서 앞으로 돌려 벌어진 정도가 v 가 되는 첫 상 */
  const phaseFor = (v: number, wantOpen: boolean): number => {
    // 벌어지는 반 바퀴·닫히는 반 바퀴에서 각각 이분법
    const find = (open: boolean): number => {
      let lo = open ? 0 : K.U_OPEN;
      let hi = open ? K.U_OPEN : 1;
      for (let i = 0; i < 30; i++) {
        const m = (lo + hi) / 2;
        if (openPct(m) < v === open) lo = m;
        else hi = m;
      }
      return (lo + hi) / 2;
    };
    const u = v <= 0 ? 0 : v >= 100 ? K.U_OPEN : find(wantOpen);
    return Math.ceil(goal - u - 1e-6) + u;
  };

  const apply = (): void => {
    if (!manual) ph = tm / K.T;
    const m = K.mech(ph);
    ecc.rotation.z = K.mod(m.phi, TAU);
    pit.position.set(m.c[0], m.c[1], 0);
    pit.rotation.z = m.pit;
    jaw.rotation.z = m.jaw;
    tog1.position.set(m.b2[0], m.b2[1], 0);
    tog1.rotation.z = m.a1;
    tog2.position.set(K.R[0], K.R[1], 0);
    tog2.rotation.z = m.a2;
    // 당김대: 귀의 핀에서 뒷벽 구멍을 지난다
    const e = K.rot(EAR, m.jaw);
    const ex = K.PIV[0] + e[0];
    const ey = K.PIV[1] + e[1];
    const ra = Math.atan2(ey - HOLE[1], ex - HOLE[0]);
    rod.position.set(ex, ey, 0);
    rod.rotation.z = ra;
    // 용수철: 벽의 받침 → 당김대 끝 와셔
    const c = Math.cos(ra);
    const s = Math.sin(ra);
    const d0 = (ex - (WALL_X - 0.012)) / c; // 핀에서 받침까지(당김대를 따라)
    const d1 = ROD_LEN - 0.075;
    spring.group.position.set(ex - d1 * c, ey - d1 * s, 0);
    spring.group.rotation.z = ra;
    spring.set(d1 - d0);
    mp.rotation.z = K.mod((m.phi * RB) / RM, TAU);
    const run = ph * K.T * K.BELT_V;
    for (const d of drums) d.rotation.z = -K.mod(run / (DR + 0.007), TAU);
    convBelt.setOffset(-run); // 윗면이 +x 로 간다
    // 돌
    const n = Math.floor(ph);
    for (const b of bigs) b.visible = false;
    for (let k = n; k <= n + 2; k++) {
      const age = ph - k;
      if (age > K.BIG_FROM) put(bigs[K.mod(k, 4)]!, K.bigPose(K.mod(k, 2), age));
    }
    for (const v of [0, 1]) {
      // 변형 v 의 돌 가운데 살아 있는 것: 나이 BREAK ~ BREAK + 2
      let age = K.mod(ph - v, 2);
      if (age < K.BREAK) age += 2;
      mids[v]!.forEach((o, i) => put(o, K.midPose(v, i, age)));
      bits[v]!.forEach((o, j) => put(o, K.bitPose(v, j, age)));
    }
    // 가운데 돌의 지시선: 방금 들어온 큰 돌, 깨진 뒤에는 그 조각
    {
      const a = K.mod(ph, 1);
      const v = K.mod(n, 2);
      const o = a < K.BREAK ? bigs[K.mod(n, 4)]! : mids[v]![1]!;
      tStone.position.set(o.position.x, o.position.y + 0.05, o.position.z + (a < K.BREAK ? 0.19 : 0.08));
    }

    // 보이기
    const cut = stage > 0;
    near.visible = !cut;
    nearRot.visible = !cut;
    cutG.visible = cut;
    cutRot.visible = cut;
    dot.visible = cut;
    discDot.visible = cut;
    // 화살표: 빠르게 움직이는 동안만
    const u = K.mod(ph, 1);
    const cl = u >= K.U_OPEN;
    const strong = Math.abs(Math.sin(Math.PI * (cl ? (u - K.U_OPEN) / (1 - K.U_OPEN) : u / K.U_OPEN))) > 0.35;
    jawArrow.visible = cut && strong;
    jawArrow.position.set(cl ? 0.44 : 0.72, 1.12, 0.45);
    jawArrow.rotation.z = cl ? 0 : Math.PI;
    pitArrow.visible = stage === 2 && strong;
    pitArrow.position.set(m.c[0] + 0.0, cl ? 1.14 : 1.46, 0.3);
    pitArrow.rotation.z = cl ? Math.PI / 2 : -Math.PI / 2;
    spin.position.set(K.E[0], K.E[1], cut ? 0.3 : 0.82);
    spin.visible = stage !== 1;

    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const m = K.mech(ph);
    const u = K.mod(ph, 1);
    const out: MovementNote[] = [];
    out.push({ label: '턱 각', value: `${Math.abs(m.jaw / DEG).toFixed(1)}°` });
    out.push({ label: '배출 틈', value: `${K.exitGap(ph).toFixed(2)}칸` });
    out.push({ label: '편심', value: `${K.ECC.toFixed(2)}칸` });
    const o = openPct(ph);
    out.push({
      label: '움직임',
      value: o < 1 ? '가장 닫힘' : o > 99 ? '가장 벌어짐' : u >= K.U_OPEN ? '닫히며 돌을 깨요' : '벌어지며 돌이 내려가요'
    });
    const principle = [
      '모터가 벨트로 편심 축을 돌리면, 도는 힘이 턱을 앞뒤로 흔드는 힘으로 바뀌어요.',
      '턱이 닫힐 때 돌이 눌려 깨지고, 벌어질 때 조각이 더 좁은 아래로 내려가 다시 깨져요.',
      '연결봉이 올라가면 꺾인 두 밀판이 펴지며 턱을 아주 세게 밀어요. 내려가면 용수철이 턱을 되돌려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '턱이 흔들리는 폭을 실물보다 몇 배 크게, 도는 빠르기는 훨씬 느리게 그렸어요.' });
    out.push({ label: '메모', value: '속을 보려고 턱·편심 축 단계에서는 앞쪽 옆판과 바퀴, 앞 받침 기둥, 모터를 떼어 냈어요. 살구색은 잘린 면이에요.' });
    out.push({ label: '메모', value: '돌이 깨지는 순간은 미리 만든 조각으로 바꾸어 보여요. 받이의 돌과 자갈 더미는 양이 변하지 않게 그렸어요.' });
    return out;
  };

  const VIEW0 = { pos: [0.95, 2.95, 4.6] as [number, number, number], target: [0.1, 1.32, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '모터가 편심 축을 돌리면 턱이 흔들려요. 큰 돌이 들어가 자갈이 되어 나와요.', view: VIEW0 },
      { id: 'jaw', label: '턱', hint: '두 턱 사이에서 돌이 깨져요. 닫힐 때 깨지고, 벌어질 때 아래로 내려가요.', view: { pos: [1.05, 1.7, 3.15], target: [0.88, 1.17, 0] } },
      { id: 'ecc', label: '편심 축', hint: '치우친 축이 연결봉을 올리면 두 밀판이 펴지며 턱을 밀어요.', view: { pos: [-0.12, 1.65, 2.95], target: [-0.16, 1.28, 0] } }
    ],
    setStage,
    controls: [{ id: 'jaw', label: '턱', min: 0, max: 100, step: 5, value: 50, unit: '%' }],
    presets: [
      { label: '닫힘', values: { jaw: 0 } },
      { label: '보통', values: { jaw: 50 } },
      { label: '활짝', values: { jaw: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'jaw') return;
      const nv = K.clamp(v, 0, 100);
      if (!manual) {
        goal = ph;
        jawV = openPct(ph);
      }
      const open = Math.abs(nv - jawV) < 1e-6 ? !closing(goal) : nv > jawV;
      if (!manual || Math.abs(nv - jawV) > 1e-6) goal = phaseFor(nv, open);
      jawV = nv;
      manual = true;
      if (stopped()) ph = goal;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      tm = ph * K.T; // 지금 자리에서 이어 돈다
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      if (manual) ph = goal - ph < 1e-4 ? goal : ph + (goal - ph) * Math.min(1, dt * 7);
      else tm += dt * speed;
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
