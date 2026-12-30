// 160 벌어지는 스패너 — 엄지 나사를 돌리면 나사산이 아래턱 자루의 톱니를 밀어 턱 사이가 벌어지고 좁아진다.
// 설계표 docs/modern100-sheets/160.md · 식은 kit/k160.ts. 자동 T = 6초, 조작 조이기는 모든 단계에서 자세만 바꾼다.
// 머리 좌표 (u, v): u = 입 바깥쪽, v = 턱이 미끄러지는 방향. headG 의 로컬 x = u, z = −v, 손잡이는 22.5° 꺾여 있다.
// 너트는 입에 미리 물려 두었다. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, bronze, darkSteel, glow, paint, steel, wood } from '../../models/materials';
import { extrude, hexPrism, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, threadedRod, trapezoidThread, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k160';

const DEG = Math.PI / 180;

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// 높이(y): 머리 0.23~0.37(아래판·속층·윗덮개), 손잡이 0.24~0.36
const Y0 = 0.23;
const Y1 = 0.265;
const Y2 = 0.335;
const Y3 = 0.37;
const YC = 0.3; // 엄지 나사 축 높이

/** (u, v) 모양을 y0 ~ y1 두께의 판으로 (shape y = v → 로컬 z = −v) */
function plate(shape: THREE.Shape, y0: number, y1: number, c = 0.008): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, 24, 2);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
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

/** 입(위턱 면·목 바닥)과 위턱·머리 등 — 머리 판의 공통 윤곽. lower 는 아래 가장자리를 그리는 함수 */
function headOutline(lower: (s: THREE.Shape) => void, throatTop: [number, number][]): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.752, -0.125); // 목 아래
  s.bezierCurveTo(-0.66, -0.17, -0.62, -0.325, -0.49, -0.34);
  lower(s);
  for (const [u, v] of throatTop) s.lineTo(u, v);
  // 위턱 끝 → 머리 등 → 목 위
  s.lineTo(0.175, 0.15);
  s.quadraticCurveTo(0.23, 0.152, 0.225, 0.2);
  s.bezierCurveTo(0.19, 0.34, 0.0, 0.45, -0.22, 0.44);
  s.bezierCurveTo(-0.47, 0.43, -0.53, 0.17, -0.648, 0.125);
  s.closePath();
  return s;
}

/** 덮개(아래판·윗덮개): 목 바닥 u −.19, 엄지 나사 창 */
function coverShape(): THREE.Shape {
  const s = headOutline(
    (p) => {
      p.lineTo(-0.215, -0.34);
      p.quadraticCurveTo(-0.19, -0.338, -0.19, -0.31);
    },
    [
      [-0.19, 0.12],
      [-0.175, 0.145],
      [-0.16, 0.15]
    ]
  );
  const w = new THREE.Path();
  const u0 = K.WORM_U - 0.093;
  const u1 = K.WORM_U + 0.091;
  const v0 = K.WORM_V - K.WORM_HALF - 0.003;
  const v1 = K.WORM_V + K.WORM_HALF + 0.003;
  const r = 0.012;
  w.moveTo(u0 + r, v0);
  w.lineTo(u1 - r, v0);
  w.quadraticCurveTo(u1, v0, u1, v0 + r);
  w.lineTo(u1, v1 - r);
  w.quadraticCurveTo(u1, v1, u1 - r, v1);
  w.lineTo(u0 + r, v1);
  w.quadraticCurveTo(u0, v1, u0, v1 - r);
  w.lineTo(u0, v0 + r);
  w.quadraticCurveTo(u0, v0, u0 + r, v0);
  s.holes.push(w);
  return s;
}

/** 속층: 아래턱 자루가 미끄러지는 홈(u −.315 ~ 목 바닥, 위 끝 v .19)과 엄지 나사 창 */
function slotShape(): THREE.Shape {
  const u0 = K.WORM_U - 0.093;
  const v0 = K.WORM_V - K.WORM_HALF - 0.003;
  const v1 = K.WORM_V + K.WORM_HALF + 0.003;
  return headOutline(
    (p) => {
      p.lineTo(-0.315, -0.343);
      p.lineTo(-0.315, v0);
      p.lineTo(u0, v0);
      p.lineTo(u0, v1);
      p.lineTo(-0.315, v1);
      p.lineTo(-0.315, 0.19);
    },
    [
      [-0.183, 0.19],
      [-0.183, 0.15]
    ]
  );
}

/** 아래턱(입에 닿는 뭉치). 아래턱 면 v = −NUT_AF/2 (slide 0) */
function jawShape(): THREE.Shape {
  const f = -K.NUT_AF / 2;
  const s = new THREE.Shape();
  s.moveTo(-0.187, f);
  s.lineTo(0.175, f);
  s.quadraticCurveTo(0.23, f - 0.002, 0.222, f - 0.045);
  s.bezierCurveTo(0.19, -0.29, 0.05, -0.34, -0.08, -0.342);
  s.lineTo(-0.155, -0.342);
  s.quadraticCurveTo(-0.187, -0.34, -0.187, -0.31);
  s.closePath();
  return s;
}

/** 아래턱 자루와 톱니(u −.31 ~ −.18). 잇골 가운데가 slide 0 에서 나사산과 맞도록 */
function rackShape(): THREE.Shape {
  const p = K.PITCH;
  const tip = K.WORM_U + (K.WORM_R - K.WORM_DEPTH) + 0.004;
  const root = K.WORM_U + K.WORM_R + 0.004;
  // 나사산 산 가운데 = WORM_V + .75p + k·p → 이 가운데 = WORM_V + .25p + k·p
  const c0 = K.WORM_V + 0.25 * p;
  const pts: V2[] = [[-0.178, -0.33], [-0.178, 0.178], [root, 0.178]];
  for (let k = 4; k >= -3; k--) {
    const c = c0 + k * p;
    pts.push([root, c + 0.28 * p], [tip, c + 0.1 * p], [tip, c - 0.1 * p], [root, c - 0.28 * p]);
  }
  pts.push([root, -0.33]);
  return shapeFrom(pts);
}

/** 손잡이 윤곽(손잡이 좌표: x 0 = 목, −x = 끝) */
function handlePts(): V2[] {
  const top: V2[] = [];
  const add = (a: V2, b: V2, c: V2, d: V2): void => {
    const cur = new THREE.CubicBezierCurve(new THREE.Vector2(...a), new THREE.Vector2(...b), new THREE.Vector2(...c), new THREE.Vector2(...d));
    for (const q of cur.getPoints(16).slice(top.length === 0 ? 0 : 1)) top.push([q.x, q.y]);
  };
  add([0, 0.135], [-0.25, 0.098], [-0.6, 0.098], [-0.9, 0.122]);
  add([-0.9, 0.122], [-1.05, 0.135], [-1.07, 0.178], [-1.21, 0.178]);
  const out: V2[] = [...top];
  for (let i = 1; i < 24; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / 24;
    out.push([-1.21 + 0.178 * Math.cos(a), 0.178 * Math.sin(a)]);
  }
  for (let i = top.length - 1; i >= 0; i--) out.push([top[i]![0], -top[i]![1]]);
  return out;
}

const HOLE_X = -1.22;
const HOLE_R = 0.072;

function hangHole(): THREE.Path {
  const h = new THREE.Path();
  h.absarc(HOLE_X, 0, HOLE_R, 0, Math.PI * 2, true);
  return h;
}

/** 손잡이 가운데의 들어간 홈(I 단면) */
function groovePath(): THREE.Path {
  const p = new THREE.Path();
  p.moveTo(-0.14, 0.064);
  p.bezierCurveTo(-0.3, 0.046, -0.7, 0.05, -0.92, 0.072);
  p.absarc(-0.92, 0, 0.072, Math.PI / 2, Math.PI * 1.5, false);
  p.bezierCurveTo(-0.7, -0.05, -0.3, -0.046, -0.14, -0.064);
  p.absarc(-0.14, 0, 0.064, -Math.PI / 2, Math.PI / 2, false);
  return p;
}

export default function buildD160(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.2, 1.9));

  // ───────────── 재질 ─────────────
  const matBody = steel({ color: 0xc2cbd4, roughness: 0.36, metalness: 0.9 });
  const matGroove = darkSteel({ color: 0x78838f, roughness: 0.5 });
  const matJaw = steel({ color: 0x6f94c4, roughness: 0.36, metalness: 0.85 });
  const matWorm = bronze({ color: 0xc07f35, roughness: 0.34, metalness: 0.9 });
  const matNut = darkSteel({ color: 0x565b62, roughness: 0.38, metalness: 0.85 });
  const matPlate = aluminum({ color: 0xdfe3e6, roughness: 0.6, metalness: 0.45 });
  const matCut = paint(0xf2c79b, { roughness: 0.75, metalness: 0 });
  const matRest = wood(0x8a5f3c);

  const headG = named(new THREE.Group(), 'wrench');
  headG.position.set(0.86, 0, -0.12);
  headG.rotation.y = K.HEAD_TILT * DEG;
  g.add(headG);

  // ───────────── 머리(고정 위턱) ─────────────
  const bodyHead = named(mesh(merge([plate(coverShape(), Y0, Y1), plate(slotShape(), Y1 - 0.001, Y2 + 0.001, 0)]), matBody), 'bodyHead');
  headG.add(bodyHead);
  const headCover = named(mesh(plate(coverShape(), Y2, Y3, 0.01), matBody), 'headCover');
  headG.add(headCover);
  // 나사 단계: 윗덮개를 치우고 속층의 잘린 면을 살구색으로
  const cutFace = named(mesh(plate(slotShape(), Y2 + 0.001, Y2 + 0.004, 0), matCut), 'cutFace');
  headG.add(cutFace);
  // 엄지 나사의 축 핀과 핀 머리(머리 아래 가장자리로 나온다)
  {
    const len = 0.42;
    const pin = lathe(rodProfile(0.019, 0, len, 0.004, 0.004), 24);
    const cap = lathe(rodProfile(0.034, -0.014, 0.004, 0.008, 0), 32);
    const geo = merge([pin, cap]);
    geo.rotateX(-Math.PI / 2); // 축 y → +v
    geo.translate(K.WORM_U, YC, 0.344);
    headG.add(named(mesh(geo, matNut), 'wormPin'));
  }

  // ───────────── 손잡이(머리와 한 몸 — I 단면과 걸이 구멍) ─────────────
  const handleF = named(new THREE.Group(), 'handleFrame');
  handleF.position.set(-0.7, 0, 0);
  handleF.rotation.y = -K.HEAD_TILT * DEG;
  headG.add(handleF);
  const hp = handlePts();
  {
    const core = shapeFrom(hp);
    core.holes.push(hangHole());
    const rim = (): THREE.Shape => {
      const s = shapeFrom(hp);
      s.holes.push(hangHole(), groovePath());
      return s;
    };
    const handle = named(mesh(merge([plate(core, 0.272, 0.328, 0), plate(rim(), 0.24, 0.273, 0.012), plate(rim(), 0.327, 0.36, 0.012)]), matBody), 'handle');
    handleF.add(handle);
    // 홈 바닥
    const floor = new THREE.Shape(groovePath().getPoints(24));
    handleF.add(named(mesh(plate(floor, 0.327, 0.3295, 0), matGroove), 'grooveFloor'));
    // 걸이 구멍 테
    const ring = new THREE.Shape();
    ring.absarc(HOLE_X, 0, HOLE_R + 0.035, 0, Math.PI * 2, false);
    ring.holes.push(hangHole());
    handleF.add(named(mesh(plate(ring, 0.355, 0.368, 0.005), matBody), 'holeRim'));
  }
  // 손잡이를 받치는 나무 토막
  {
    const rest = plate(roundedRect(-1.02, -0.17, -0.86, 0.17, 0.03), 0.18, 0.24, 0.01);
    handleF.add(named(mesh(rest, matRest), 'rest'));
  }

  // ───────────── 아래턱(움직임 — slide 만큼 −v) ─────────────
  const moveJaw = named(mesh(plate(jawShape(), 0.24, 0.36, 0.012), matJaw), 'moveJaw');
  headG.add(moveJaw);
  moveJaw.add(named(mesh(plate(rackShape(), 0.27, 0.33, 0.003), matJaw), 'rackT'));

  // ───────────── 엄지 나사(축 = v, 피치 = 톱니 간격) ─────────────
  const worm = named(new THREE.Group(), 'worm');
  worm.position.set(K.WORM_U, YC, -K.WORM_V);
  {
    const th = trapezoidThread(0.3, 0.2);
    const geo = threadedRod({
      rMajor: K.WORM_R,
      depth: K.WORM_DEPTH,
      pitch: K.PITCH,
      y0: -K.WORM_HALF,
      y1: K.WORM_HALF,
      segs: 64,
      profile: th.profile,
      uSamples: th.uSamples,
      capBottom: true,
      capTop: true
    });
    geo.rotateX(-Math.PI / 2); // 나사 축 y → +v(로컬 −z)
    worm.add(named(mesh(geo, matWorm), 'wormDisc'));
    // 널링: 나사산 마루를 따라 낸 잔홈(손가락이 미끄러지지 않게). 나선을 따라 놓아 마루 위에만 있다
    const notch = new THREE.BoxGeometry(0.006, 0.003, 0.014);
    const perTurn = 16;
    const spots: [number, number][] = []; // [각(+v 둘레 th), 축 위치]
    for (let k = -3; k <= 2; k++) {
      for (let i = 0; i < perTurn; i++) {
        const th = (i / perTurn) * Math.PI * 2;
        const y = (k + 0.5) * K.PITCH + (K.PITCH * th) / (Math.PI * 2);
        if (Math.abs(y) < K.WORM_HALF - 0.014) spots.push([th, y]);
      }
    }
    const inst = new THREE.InstancedMesh(notch, matNut, spots.length);
    const m4 = new THREE.Matrix4();
    spots.forEach(([th, y], i) => {
      // 나사 지오메트리(rotateX −90°) 뒤의 자리: (r sin th, r cos th, −y). 상자 local y = 반지름 방향
      m4.makeRotationZ(-th);
      m4.setPosition(Math.sin(th) * (K.WORM_R - 0.0004), Math.cos(th) * (K.WORM_R - 0.0004), -y);
      inst.setMatrixAt(i, m4);
    });
    inst.name = 'wormKnurl';
    worm.add(inst);
  }
  headG.add(worm);

  // ───────────── 볼트·와셔·너트(고정)와 조이는 쇠판 ─────────────
  {
    const p = plate(roundedRect(-0.262, -0.5, 0.36, 0.48, 0.07), 0.18, 0.23, 0.01);
    headG.add(named(mesh(p, matPlate), 'workPlate'));
    for (const [i, v] of [-0.42, 0.39].entries()) {
      const s = hexPrism(0.07, 0.025, false, true);
      s.translate(0.28, 0.2425, -v);
      headG.add(named(mesh(s, matNut), `plateScrew${i}`));
    }
    headG.add(named(mesh(lathe([[0.1, 0.23], [0.183, 0.23], [0.186, 0.233], [0.186, 0.2365], [0.183, 0.2395], [0.1, 0.2395], [0.1, 0.23]], 48), matPlate), 'washer'));
  }
  const nut = named(mesh(hexPrism(K.NUT_AF, 0.1305, true, true, 0.098), matNut), 'nut');
  nut.position.set(0, 0.30475, 0);
  nut.rotation.y = Math.PI / 2; // 낀폭면이 ±v
  headG.add(nut);
  {
    const bolt = threadedRod({ rMajor: 0.097, depth: 0.014, pitch: 0.034, y0: 0.2395, y1: 0.52, segs: 48, chamfer1: true, capBottom: true, capTop: true });
    headG.add(named(mesh(bolt, matBody), 'bolt'));
  }

  // ───────────── 화살표 ─────────────
  // 엄지 나사 회전: 나사 위를 넘는 굽은 화살(돌리는 쪽 끝에만 촉)
  const rotA = named(new THREE.Group(), 'rotArrow');
  const rotHeads: THREE.Mesh[] = [];
  {
    const m = glow(0x7a4fd0, 0.9); // 손의 힘 = 보라
    m.depthTest = false;
    m.depthWrite = false;
    const R = 0.17;
    const a0 = 40 * DEG;
    const a1 = 140 * DEG;
    const arc = new THREE.TorusGeometry(R, 0.012, 8, 40, a1 - a0);
    arc.rotateZ(a0);
    rotA.add(mesh(arc, m));
    for (const [a, sg] of [
      [a1, 1],
      [a0, -1]
    ] as [number, number][]) {
      const t = v3(-Math.sin(a) * sg, Math.cos(a) * sg, 0);
      const head = new THREE.ConeGeometry(0.036, 0.075, 16);
      head.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), t));
      head.translate(R * Math.cos(a) + t.x * 0.035, R * Math.sin(a) + t.y * 0.035, 0);
      const hm = mesh(head, m);
      rotA.add(hm);
      rotHeads.push(hm);
    }
    rotA.position.set(K.WORM_U, YC, -K.WORM_V);
    rotA.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
      o.renderOrder = 8;
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(rotA, { kind: 'arrow' });
    headG.add(rotA);
  }
  // 아래턱 이동 방향(±v)
  const jawArrow = named(new THREE.Group(), 'jawArrow');
  {
    const m = glow(0x2f7fd8, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    const shaft = new THREE.CylinderGeometry(0.014, 0.014, 0.13, 12);
    shaft.translate(0, -0.035, 0);
    const head = new THREE.ConeGeometry(0.04, 0.08, 16);
    head.translate(0, 0.07, 0);
    jawArrow.add(mesh(shaft, m), mesh(head, m));
    jawArrow.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
      o.renderOrder = 8;
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(jawArrow, { kind: 'arrow' });
    headG.add(jawArrow);
  }

  // ───────────── 지시선 끝 표식 ─────────────
  const tHandle = addTip('t_handle', handleF, -0.55, 0.36, -0.092);
  const tUpper = addTip('t_upper', headG, 0.02, Y3, -0.3);
  const tUpperCut = addTip('t_slot', headG, -0.33, Y2 + 0.004, -0.12);
  const tMove = addTip('t_move', moveJaw, 0.07, 0.36, 0.26);
  const tWorm = addTip('t_worm', headG, K.WORM_U, YC + K.WORM_R, -K.WORM_V - 0.03);
  const tRack = addTip('t_rack', moveJaw, -0.23, 0.33, -0.09);
  const tNut = addTip('t_nut', headG, 0.13, 0.372, 0.02);
  const tGap = addTip('t_gap', headG, 0.19, 0.3, 0);

  // ───────────── 이름표 ─────────────
  headG.updateMatrixWorld(true);
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    pos: [number, number, number];
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '손잡이', target: tHandle, k: 0.6, pos: [-0.75, 0.6, -0.22] },
    { st: 0, text: '위턱', target: tUpper, k: 0.6, pos: [0.7, 0.66, -0.72] },
    { st: 0, text: '아래턱', target: tMove, k: 0.6, pos: [0.82, 0.5, 0.62] },
    { st: 0, text: '엄지 나사', target: tWorm, k: 0.6, pos: [0.12, 0.55, 0.5] },
    { st: 1, text: '엄지 나사', target: tWorm, k: 0.46, pos: [0.08, 0.55, 0.36] },
    { st: 1, text: '아래턱의 이', target: tRack, k: 0.46, pos: [0.98, 0.62, -0.33] },
    { st: 1, text: '홈', target: tUpperCut, k: 0.46, pos: [0.2, 0.62, -0.36] },
    { st: 1, text: '아래턱', target: tMove, k: 0.46, pos: [1.22, 0.64, 0.38] },
    { st: 2, text: '위턱', target: tUpper, k: 0.5, pos: [0.38, 0.66, -0.55] },
    { st: 2, text: '아래턱', target: tMove, k: 0.5, pos: [1.25, 0.55, 0.38] },
    { st: 2, text: '너트', target: tNut, k: 0.5, pos: [1.36, 0.62, -0.06] },
    { st: 2, text: '턱 사이', target: tGap, k: 0.5, pos: [1.34, 0.66, -0.4] }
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

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let turn = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    u: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curU = 0;
  let curDu = 0;
  let dir = 0; // 화살표 방향(+1 조임, −1 벌림, 0 멈춤)

  const apply = (): void => {
    let u: number;
    if (manual) {
      u = turn / 100;
    } else if (blend === null) {
      u = K.uAt(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        u = K.uAt(tm);
      } else {
        u = K.uAt(tm) + (blend.u - K.uAt(tm)) * (1 - k);
      }
    }
    curDu = u - curU;
    curU = u;
    const s = K.slide(u);
    moveJaw.position.z = s;
    worm.rotation.z = -K.wormAngle(u) * K.DEG; // +v 축 둘레 θ

    // 자동에서는 시각으로, 조작 중에는 마지막 변화로 방향을 정한다
    if (!manual && blend === null) {
      const c = K.mod(tm, K.T);
      dir = c > 0.02 && c < 1.48 ? 1 : c > 3.52 && c < 4.98 ? -1 : 0;
    } else {
      dir = Math.abs(curDu) > 1e-4 ? Math.sign(curDu) : 0;
    }
    rotA.visible = dir !== 0;
    rotHeads[0]!.visible = dir > 0;
    rotHeads[1]!.visible = dir < 0;
    jawArrow.visible = dir !== 0;
    jawArrow.rotation.x = dir > 0 ? -Math.PI / 2 : Math.PI / 2; // 조일 때 +v(로컬 −z)
    jawArrow.position.set(0.29, 0.37, 0.25 + s);

    headCover.visible = stage !== 1;
    cutFace.visible = stage === 1;
    bodyHead.visible = true;

    for (let i = 0; i < TAGS.length; i++) {
      wraps[i]!.visible = TAGS[i]!.st === stage;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const u = curU;
    const c = K.mod(tm, K.T);
    const s = K.slide(u);
    const out: MovementNote[] = [];
    out.push({ label: '턱 사이', value: K.jawGap(u).toFixed(3) });
    out.push({ label: '나사 각', value: `${K.wormAngle(u).toFixed(0)}°` });
    out.push({ label: '아래턱 밀린 거리', value: s.toFixed(3) });
    const phase = manual
      ? curDu > 1e-4
        ? '조여지는 중'
        : curDu < -1e-4
          ? '풀리는 중'
          : u > 0.98
            ? '조인 상태'
            : u < 0.02
              ? '열림'
              : '멈춤'
      : c < 1.5
        ? '조여지는 중'
        : c < 3.5
          ? '조인 상태'
          : c < 5
            ? '풀리는 중'
            : '열림';
    out.push({ label: '단계', value: phase });
    const principle = [
      '엄지 나사의 이가 아래턱의 이를 물어 홈 안을 밀어요.',
      '회전이 직선 미끄럼으로 바뀌어 턱 사이가 벌어지고 좁아져요.',
      '두 턱의 면이 서로 나란해서 너트의 마주 보는 두 면에 넓게 닿아 꽉 조여요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '너트는 입에 미리 물려 두었어요 — 넣고 빼는 장면은 뺐어요.' });
    out.push({ label: '메모', value: '나사가 한 바퀴 돌면 아래턱이 톱니 한 칸만큼 움직여요. 나사 단계에서는 속을 보이려고 머리의 윗덮개를 치웠어요.' });
    out.push({ label: '메모', value: '스패너를 약 15배로 크게 그렸어요. 톱니와 나사산은 크고 적게 그렸고, 움직이는 거리는 모형 값이에요.' });
    return out;
  };

  const VIEW0 = { pos: [0.33, 2.28, 1.6] as [number, number, number], target: [0.1, 0.27, -0.05] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '엄지 나사를 돌리면 아래턱이 홈 안을 미끄러져 턱 사이가 벌어지고 좁아져요.', view: VIEW0 },
      { id: 'worm', label: '나사', hint: '나사의 이가 아래턱의 이를 물어요. 회전이 직선 미끄럼으로 바뀌는 거예요.', view: { pos: [0.75, 1.75, 0.85], target: [0.62, 0.3, -0.02] } },
      { id: 'jaw', label: '턱과 너트', hint: '두 턱의 면은 서로 나란해서 너트의 마주 보는 두 면에 딱 맞게 닿아요.', view: { pos: [1.35, 1.8, 1.05], target: [0.82, 0.3, -0.08] } }
    ],
    setStage,
    controls: [{ id: 'turn', label: '조이기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '벌리기', values: { turn: 0 } },
      { label: '반', values: { turn: 50 } },
      { label: '조이기', values: { turn: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'turn') return;
      manual = true;
      blend = null;
      turn = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: turn / 100, t0: tm };
        manual = false;
      }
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
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
