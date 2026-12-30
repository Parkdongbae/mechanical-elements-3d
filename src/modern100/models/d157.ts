// 157 종이 구멍 뚫개(2공 펀치) — 종이를 끼우고 손잡이 지레를 누르면 둥근 칼 둘이 종이를 받침 판 구멍으로 따내고, 용수철이 되돌린다.
// 설계표 docs/modern100-sheets/157.md · 식은 kit/k157.ts. 자동 T = 9초, 조작 누르기는 모든 단계에서 된다. 소리 없음.
// x = 앞뒤(+x 손잡이 쪽), y = 높이, z = 좌우. 1 = 약 7.3cm. 「칼과 종이」 단계는 앞쪽 칼 가운데(z = +0.55)에서 잘라 속을 보인다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { coilSpring } from '../kit/spring';
import { aluminum, chrome, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k157';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const HOLE_R = K.HOLE_R;
const BOSS_R = 0.125;  // 칼집 앞뒤 반너비
const BOSS_Z = 0.11;   // 칼집 좌우 반너비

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

/** 둥근 모서리 사각형의 점(겹치는 점 없음 — 모따기 압출이 터지지 않게) */
function rr(x0: number, y0: number, x1: number, y1: number, r: number, n = 8): V2[] {
  const out: V2[] = [];
  const corner = (cx: number, cy: number, a0: number): void => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (Math.PI / 2) * (i / n);
      out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  corner(x1 - r, y0 + r, -Math.PI / 2);
  corner(x1 - r, y1 - r, 0);
  corner(x0 + r, y1 - r, Math.PI / 2);
  corner(x0 + r, y0 + r, Math.PI);
  return out;
}

/** (x, z) 평면의 윤곽을 y0~y1 로 세운 판. 윤곽의 둘째 값은 세계 z */
function slab(outline: V2[], y0: number, y1: number, holes: [number, number, number][] = [], c = 0): THREE.BufferGeometry {
  const s = shapeFrom(outline.map(([x, z]) => [x, -z] as V2));
  for (const [x, z, r] of holes) s.holes.push(circlePath(x, -z, r));
  const g = extrude(s, y1 - y0, c, 40);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** (x, y) 옆모습 윤곽을 z0~z1 로 밀어낸 것 */
function side(outline: V2[], z0: number, z1: number, c = 0.008): THREE.BufferGeometry {
  const g = extrude(shapeFrom(outline), z1 - z0, c, 32);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** z = PIN_Z 에서 자른 두 쪽의 윤곽(칼 구멍의 반원 홈이 있다) */
function halfOutline(x0: number, x1: number, zEnd: number, r: number, sd: -1 | 1, hole: number): V2[] {
  const Z = K.PIN_Z;
  const pts: V2[] = [];
  const c = Math.min(r, Math.abs(zEnd - Z) / 2);
  // 잘린 변(z = Z) 을 x0 → x1 로 가며 반원 홈을 판다
  pts.push([x0, Z]);
  if (hole > 0) {
    for (let i = 0; i <= 20; i++) {
      const a = Math.PI - (Math.PI * i) / 20;
      pts.push([K.PIN_X + hole * Math.cos(a), Z + sd * hole * Math.sin(a)]);
    }
  }
  pts.push([x1, Z]);
  // 바깥쪽 둥근 모서리 둘
  for (let i = 0; i <= 8; i++) {
    const a = (Math.PI / 2) * (i / 8);
    pts.push([x1 - c + c * Math.cos(a), zEnd - sd * c + sd * c * Math.sin(a)]);
  }
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI / 2 + (Math.PI / 2) * (i / 8);
    pts.push([x0 + c + c * Math.cos(a), zEnd - sd * c + sd * c * Math.sin(a)]);
  }
  return pts;
}

/** z 방향 원기둥(모따기) */
function rodZ(r: number, z0: number, z1: number, x: number, y: number, c = 0.008, segs = 32): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, z0, z1, c, c), segs);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, 0);
  return g;
}

/** 잘린 면(살구색 얇은 판) — x0~x1, y0~y1, z = PIN_Z */
function face(x0: number, x1: number, y0: number, y1: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, K.PIN_Z + 0.001);
  return g;
}

/** 힘 화살표(몸통·촉을 따로 두고 길이를 scale 로 정한다) */
function makeArrow(name: string, color: number): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = named(mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 12), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.05, 1, 16), m), `${name}Head`);
  for (const me of [shaft, head]) {
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}
function setArrow(grp: THREE.Group, len: number): void {
  const h = Math.min(0.09, Math.max(0.02, 0.5 * len));
  const s = Math.max(0.001, len - h);
  const shaft = grp.children[0] as THREE.Mesh;
  const head = grp.children[1] as THREE.Mesh;
  shaft.scale.set(1, s, 1);
  shaft.position.y = s / 2;
  head.scale.set(1, h, 1);
  head.position.y = s + h / 2;
}

export default function buildD157(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.8, 2.8));
  const Z = K.PIN_Z;

  // ───────────── 재질 ─────────────
  const matBase = paint(0x3d4652, { roughness: 0.45, metalness: 0.45 });
  const matTray = plastic(0x8fa0b0, { roughness: 0.45 });
  const matLever = paint(0xd8362f, { roughness: 0.38, metalness: 0.25 });
  const matGrip = rubber({ color: 0x23262b, roughness: 0.75 });
  const matPin = chrome({ roughness: 0.18 });
  const matSteel = steel();
  const matPaper = paint(0xf6f5ee, { roughness: 0.85, metalness: 0 });
  matPaper.clearcoat = 0;
  const matChip = paint(0xffffff, { roughness: 0.85, metalness: 0 });
  matChip.clearcoat = 0;
  const matInk = paint(0x8b95a5, { roughness: 0.9, metalness: 0 });
  matInk.clearcoat = 0;
  const matRuler = aluminum();
  const matMark = paint(0x2a2f36, { roughness: 0.6, metalness: 0 });
  const matCut = paint(0xf2c79b, { roughness: 0.75, metalness: 0 });
  matCut.clearcoat = 0;
  matCut.side = THREE.DoubleSide;

  /** 「칼과 종이」 단계에 치우는 앞쪽 조각들 / 그때만 보이는 잘린 면 */
  const front: THREE.Object3D[] = [];
  const cuts: THREE.Object3D[] = [];
  const addFront = <T extends THREE.Object3D>(o: T): T => {
    front.push(o);
    g.add(o);
    return o;
  };

  /** 온 조각은 평소에, 뒤쪽 반 조각은 「칼과 종이」에서만 — 평소 화면에 자른 자리의 이음 줄이 생기지 않는다 */
  const split = (name: string, whole: THREE.BufferGeometry, back: THREE.BufferGeometry, mat: THREE.Material): void => {
    addFront(named(mesh(whole, mat), name));
    const h = named(mesh(back, mat), `${name}Half`);
    cuts.push(h);
    g.add(h);
  };

  // ───────────── 바닥 통(종이 조각 받이) — 바닥 + 둘레 벽 ─────────────
  {
    const ring = shapeFrom(rr(-0.72, -0.86, 0.72, 0.86, 0.12));
    ring.holes.push(new THREE.Path(rr(-0.66, -0.8, 0.66, 0.8, 0.07).map(([x, y]) => new THREE.Vector2(x, y))));
    const wall = extrude(ring, 0.36 - K.FLOOR, 0.006, 32);
    wall.rotateX(-Math.PI / 2);
    wall.translate(0, (0.36 + K.FLOOR) / 2, 0);
    split(
      'tray',
      merge([slab(rr(-0.72, -0.86, 0.72, 0.86, 0.12), 0.18, K.FLOOR), wall]),
      merge([
        slab(halfOutline(-0.72, 0.72, -0.86, 0.12, -1, 0), 0.18, K.FLOOR),
        slab([[-0.72, -0.8], [-0.66, -0.8], [-0.66, Z], [-0.72, Z]], K.FLOOR, 0.36),
        slab([[0.66, -0.8], [0.72, -0.8], [0.72, Z], [0.66, Z]], K.FLOOR, 0.36),
        slab(rr(-0.72, -0.86, 0.72, -0.8, 0.028), K.FLOOR, 0.36)
      ]),
      matTray
    );
  }
  // 통 앞벽의 손잡이 홈(당겨 빼서 비운다)
  addFront(named(mesh(slab(rr(0.72, -0.26, 0.75, 0.26, 0.012), 0.24, 0.3, [], 0.006), matGrip), 'trayPull'));

  // ───────────── 받침 판(다이) — 칼 구멍 둘 ─────────────
  const pinHoles: [number, number, number][] = [[K.PIN_X, -Z, HOLE_R], [K.PIN_X, Z, HOLE_R]];
  split(
    'pad',
    slab(rr(-0.72, -0.86, 0.72, 0.86, 0.16), 0.36, K.DIE_TOP, pinHoles, 0.01),
    slab(halfOutline(-0.72, 0.72, -0.86, 0.16, -1, HOLE_R), 0.36, K.DIE_TOP, [[K.PIN_X, -Z, HOLE_R]], 0.01),
    matBase
  );

  // ───────────── 종이 끝이 닿는 뒷벽 · 칼 안내판 · 안내 통 ─────────────
  split(
    'backstop',
    slab([[-0.03, -0.8], [K.STOP_X, -0.8], [K.STOP_X, 0.8], [-0.03, 0.8]], K.DIE_TOP, 0.52),
    slab([[-0.03, -0.8], [K.STOP_X, -0.8], [K.STOP_X, Z], [-0.03, Z]], K.DIE_TOP, 0.52),
    matBase
  );
  split(
    'guide',
    slab(rr(-0.03, -0.8, 0.43, 0.8, 0.09), 0.52, 0.6, pinHoles, 0.01),
    slab(halfOutline(-0.03, 0.43, -0.8, 0.09, -1, HOLE_R), 0.52, 0.6, [[K.PIN_X, -Z, HOLE_R]], 0.01),
    matBase
  );
  // 칼집 — 칼을 곧게 세워 주는 두툼한 토막(용수철이 그 위에 선다)
  {
    const x0 = K.PIN_X - BOSS_R;
    const x1 = K.PIN_X + BOSS_R;
    const block = (z: number): THREE.BufferGeometry => slab(rr(x0, z - BOSS_Z, x1, z + BOSS_Z, 0.05), 0.6, K.BOSS_TOP, [[K.PIN_X, z, HOLE_R]], 0.012);
    split('boss', merge([block(-Z), block(Z)]), merge([block(-Z), slab(halfOutline(x0, x1, Z - BOSS_Z, 0.05, -1, HOLE_R), 0.6, K.BOSS_TOP, [], 0.012)]), matBase);
  }
  // 두 기둥 밑을 잇는 뒷등(몸통이 한 덩어리)
  {
    const prof: V2[] = [[-0.7, K.DIE_TOP - 0.002], [-0.44, K.DIE_TOP - 0.002], [-0.48, 0.54], [-0.54, 0.58], [-0.66, 0.58], [-0.7, 0.54]];
    split('spine', side(prof, -0.71, 0.71, 0.012), side(prof, -0.71, Z, 0.012), matBase);
  }

  // 잘린 면
  {
    const x = K.PIN_X;
    const geo = merge([
      face(-0.72, 0.72, 0.18, K.FLOOR),
      face(-0.72, -0.66, K.FLOOR, 0.36),
      face(0.66, 0.72, K.FLOOR, 0.36),
      face(-0.72, x - HOLE_R, 0.36, K.DIE_TOP),
      face(x + HOLE_R, 0.72, 0.36, K.DIE_TOP),
      face(-0.03, K.STOP_X, K.DIE_TOP, 0.52),
      face(-0.03, x - HOLE_R, 0.52, 0.6),
      face(x + HOLE_R, 0.43, 0.52, 0.6),
      face(x - BOSS_R, x - HOLE_R, 0.6, K.BOSS_TOP),
      face(x + HOLE_R, x + BOSS_R, 0.6, K.BOSS_TOP),
      face(-0.7, -0.45, K.DIE_TOP, 0.575)
    ]);
    const m = named(mesh(geo, matCut), 'cutFace');
    m.castShadow = false;
    cuts.push(m);
    g.add(m);
  }

  // ───────────── 받침점 기둥 둘 · 축 ─────────────
  {
    const [px, py] = K.P;
    const pts: V2[] = [[-0.7, K.DIE_TOP], [-0.28, K.DIE_TOP], [-0.34, 0.58]];
    for (let i = 0; i <= 16; i++) {
      const a = (Math.PI * i) / 16;
      pts.push([px + 0.11 * Math.cos(a), py + 0.11 * Math.sin(a)]);
    }
    pts.push([-0.69, 0.56]);
    const s = shapeFrom(pts);
    s.holes.push(circlePath(px, py, 0.042));
    for (const [z, name] of [[-0.74, 'column'], [0.74, 'column2']] as const) {
      const geo = extrude(s, 0.07, 0.01, 32);
      geo.translate(0, 0, z);
      const post = named(mesh(geo, matBase), name);
      if (z > 0) addFront(post);
      else g.add(post);
    }
    g.add(named(mesh(merge([
      rodZ(0.042, -0.8, 0.8, px, py),
      rodZ(0.068, -0.808, -0.776, px, py, 0.012),
      rodZ(0.068, 0.776, 0.808, px, py, 0.012)
    ]), matSteel), 'pivotPin'));
    // 기둥을 받침 판에 박은 못 머리
    for (const [z, name] of [[-0.815, 'rivet'], [0.815, 'rivet2']] as const) {
      const r = lathe([[0, 0], [0.032, 0], [0.028, 0.01], [0.018, 0.018], [0, 0.021]], 24);
      r.translate(-0.5, K.DIE_TOP, z);
      const head = named(mesh(r, matSteel), name);
      if (z > 0) addFront(head);
      else g.add(head);
    }
  }

  // ───────────── 종이 맞춤 자(받침 판 옆에서 뽑아 쓴다. 턱에 종이 옆 가장자리를 댄다) ─────────────
  {
    const bar = slab(rr(0.45, 0.855, 0.62, 1.44, 0.015), 0.4, 0.438, [], 0.004);
    // 자가 끼워지는 ㄷ자 홈(아래 턱 + 양옆 볼)
    g.add(named(mesh(merge([
      slab(rr(0.41, 0.855, 0.66, 0.91, 0.012), 0.37, 0.4, [], 0.003),
      slab(rr(0.41, 0.855, 0.45, 0.91, 0.01), 0.4, 0.44, [], 0.003),
      slab(rr(0.62, 0.855, 0.66, 0.91, 0.01), 0.4, 0.44, [], 0.003)
    ]), matBase), 'rulerSlot'));
    const stop = slab(rr(0.42, K.PAPER_HZ, 0.65, K.PAPER_HZ + 0.065, 0.025), 0.4, 0.54, [], 0.01);
    g.add(named(mesh(merge([bar, stop]), matRuler), 'ruler'));
    const marks: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 11; i++) {
      const z = 1.11 + i * 0.03;
      const long = i % 5 === 0;
      marks.push(slab([[long ? 0.47 : 0.54, z], [0.605, z], [0.605, z + 0.007], [long ? 0.47 : 0.54, z + 0.007]], 0.438, 0.4395));
    }
    g.add(named(mesh(merge(marks), matMark), 'rulerMarks'));
  }

  // ───────────── 종이 두 장(구멍 없는 것 / 뚫린 것을 바꿔 보인다) + 글줄 ─────────────
  const paperG = named(new THREE.Group(), 'paperG');
  g.add(paperG);
  const paperParts: { m: THREE.Mesh; plain: THREE.BufferGeometry; holed: THREE.BufferGeometry }[] = [];
  {
    const X0 = K.STOP_X;
    const X1 = X0 + K.PAPER_W;
    const W = K.PAPER_HZ;
    for (const [i, name] of [[0, 'paper1'], [1, 'paper2']] as const) {
      const y0 = K.DIE_TOP + i * 0.008;
      const y1 = y0 + 0.008;
      // 위 장은 살짝 짧게 — 두 장임이 보이게
      const x1 = X1 - i * 0.035;
      const back: V2[] = [[X0, -W], [x1, -W], [x1, Z], [X0, Z]];
      const fr: V2[] = [[X0, Z], [x1, Z], [x1, W], [X0, W]];
      const plainB = slab(back, y0, y1);
      const holedB = slab(halfOutline(X0, x1, -W, 0.004, -1, HOLE_R), y0, y1, [[K.PIN_X, -Z, HOLE_R]]);
      const plainF = slab(fr, y0, y1);
      const holedF = slab(halfOutline(X0, x1, W, 0.004, 1, HOLE_R), y0, y1);
      const mb = named(mesh(plainB, matPaper), name);
      const mf = named(mesh(plainF, matPaper), `${name}Front`);
      paperG.add(mb, mf);
      front.push(mf);
      paperParts.push({ m: mb, plain: plainB, holed: holedB }, { m: mf, plain: plainF, holed: holedF });
    }
    // 글줄(인쇄된 종이) — 구멍 쪽 여백은 비운다
    const inkB: THREE.BufferGeometry[] = [];
    const inkF: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 13; i++) {
      const z = -0.84 + i * 0.14;
      const end = i % 4 === 3 ? 1.02 : 1.38;
      const line = slab([[0.4, z - 0.012], [end, z - 0.012], [end, z + 0.012], [0.4, z + 0.012]], K.PAPER_TOP, K.PAPER_TOP + 0.001);
      (z < Z ? inkB : inkF).push(line);
    }
    const ib = named(mesh(merge(inkB), matInk), 'paperInk');
    const jf = named(mesh(merge(inkF), matInk), 'paperInkFront');
    ib.castShadow = false;
    jf.castShadow = false;
    paperG.add(ib, jf);
    front.push(jf);
  }

  // ───────────── 종이 조각: 통에 쌓인 것 + 방금 따낸 것 둘 ─────────────
  const chipGeo = lathe(rodProfile(0.045, 0, K.CHIP_H, 0.002, 0.002), 32);
  // 반으로 자른 조각(z ≤ 0 쪽 반원) — 잘라 본 면에 걸친 조각이 허공으로 튀어나오지 않게
  const chipHalf = slab(Array.from({ length: 17 }, (_, i) => [0.045 * Math.cos((Math.PI * i) / 16), -0.045 * Math.sin((Math.PI * i) / 16)] as V2), 0, K.CHIP_H);
  {
    // [x, z, 층] — 칼 바로 아래에는 4층(맨 위가 방금 떨어진 조각이 앉는 자리)
    const spots: [number, number, number][] = [];
    for (const s of [1, -1]) {
      const c = s * Z;
      for (let k = 0; k < 4; k++) spots.push([K.PIN_X, c, k]);
      spots.push(
        [0.18, c - 0.06, 0], [0.32, c - 0.05, 0], [0.19, c + 0.05, 0], [0.33, c + 0.04, 0],
        [0.2, c - 0.04, 1], [0.3, c + 0.03, 1], [0.27, c - 0.05, 2],
        [0.09, c - s * 0.17, 0], [0.44, c - s * 0.13, 0], [0.34, c - s * 0.24, 0]
      );
    }
    const put = (name: string, geo: THREE.BufferGeometry, list: [number, number, number][]): THREE.InstancedMesh => {
      const inst = new THREE.InstancedMesh(geo, matChip, list.length);
      inst.name = name;
      const m4 = new THREE.Matrix4();
      list.forEach(([x, z, k], i) => {
        m4.makeTranslation(x, K.FLOOR + k * K.CHIP_H, z);
        inst.setMatrixAt(i, m4);
      });
      inst.receiveShadow = true;
      g.add(inst);
      return inst;
    };
    // 온 더미는 평소에, 「칼과 종이」에서는 자른 자리(z = PIN_Z)보다 앞의 조각을 빼고 가운데 조각은 반으로 자른다
    front.push(put('chips', chipGeo, spots));
    cuts.push(put('chipsBack', chipGeo, spots.filter(([, z]) => z <= Z - 0.045)));
    cuts.push(put('chipsCut', chipHalf, spots.filter(([, z]) => z === Z)));
  }
  const scrap = named(mesh(chipGeo, matChip), 'scrap');
  const scrap2 = named(mesh(chipGeo, matChip), 'scrap2');
  g.add(scrap, scrap2);

  // ───────────── 지레 묶음(leverG — 받침점 둘레 rotation.z) ─────────────
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.position.set(K.P[0], K.P[1], 0);
  g.add(leverG);
  {
    const u = -K.UNDER;
    // 한 장의 쇠판을 둥글게 눌러 만든 손잡이 지레 — 뒤 경첩에서 부풀었다가 앞으로 매끈하게 내려간다
    const curve = new THREE.SplineCurve(
      [[1.14, -0.01], [1.0, 0.045], [0.78, 0.095], [0.52, 0.125], [0.28, 0.11], [0.12, 0.07], [0.07, 0.02]].map(([x, y]) => new THREE.Vector2(x, y))
    );
    const arc: V2[] = curve.getPoints(48).map((p) => [p.x, p.y] as V2);
    const shell = side([[0.07, u], [1.12, u], ...arc], -0.67, 0.67, 0.004);
    // 눌러 찍은 보강 줄 둘
    const beads = [-0.34, 0.34].map((z) =>
      side([...arc.slice(9, 40).map(([x, y]) => [x, y + 0.014] as V2), ...arc.slice(9, 40).reverse().map(([x, y]) => [x, y - 0.004] as V2)], z - 0.025, z + 0.025, 0.006)
    );
    const hinge: THREE.BufferGeometry[] = [];
    for (const [z0, z1] of [[-0.7, -0.42], [-0.16, 0.16], [0.42, 0.7]] as const) {
      const t = lathe(tubeProfile(0.042, 0.072, z0, z1, 0.008), 40);
      t.rotateX(Math.PI / 2);
      hinge.push(t);
    }
    // 아래로 접은 양옆 벽 — 앞으로 갈수록 깊어진다(칼 머리 목 바깥 z ±.66). 윗면 곡선과 한 장
    const wall: V2[] = [[0.07, u], [0.14, -0.062], [0.9, -0.125], [1.02, -0.125], [1.12, -0.05], ...arc];
    const walls = [side(wall, -0.7, -0.665, 0.006), side(wall, 0.665, 0.7, 0.006)];
    leverG.add(named(mesh(merge([shell, ...beads, ...hinge, ...walls]), matLever), 'lever'));
    // 앞 가장자리를 감싼 고무 손잡이(둥근 입술) + 미끄럼 막이 홈
    const grip = slab(rr(1.02, -0.75, 1.36, 0.75, 0.13), -0.07, 0.07, [], 0.055);
    leverG.add(named(mesh(grip, matGrip), 'gripPad'));
    const ridges: THREE.BufferGeometry[] = [];
    for (const x of [1.13, 1.2, 1.27]) ridges.push(slab(rr(x - 0.012, -0.55, x + 0.012, 0.55, 0.011), 0.064, 0.078, [], 0.004));
    leverG.add(named(mesh(merge(ridges), matGrip), 'gripRidges'));
  }

  // ───────────── 둥근 칼 둘(세로로만 미끄럼) — 오목한 날 · 머리 목 · 둥근 머리 ─────────────
  const pins: THREE.Mesh[] = [];
  {
    const L = K.PIN_LEN;
    const r = K.PIN_R;
    const C = 0.09;
    const prof: V2[] = [[0, 0.02], [r - 0.004, 0], [r, 0.003], [r, L - K.COLLAR_H], [C - 0.008, L - K.COLLAR_H], [C, L - K.COLLAR_H + 0.008], [C, L - 0.008], [C - 0.008, L], [r, L]];
    for (let i = 1; i <= 8; i++) {
      const a = ((Math.PI / 2) * i) / 8;
      prof.push([r * Math.cos(a), L + r * Math.sin(a)]);
    }
    const geo = lathe(prof, 40);
    for (const [z, name] of [[Z, 'tube'], [-Z, 'tube2']] as const) {
      const m = named(mesh(geo, matPin), name);
      m.position.set(K.PIN_X, K.tipY(0), z);
      pins.push(m);
      g.add(m);
    }
  }

  // ───────────── 되돌림 용수철 둘(칼에 감아 안내 통 위에) ─────────────
  const springs = [['spring', Z], ['spring2', -Z]].map(([name, z]) => {
    const s = coilSpring(name as string, 4, 0.076, 0.01, 0x2fae5a);
    s.group.rotation.z = Math.PI / 2;
    s.group.position.set(K.PIN_X, K.BOSS_TOP, z as number);
    g.add(s.group);
    return s;
  });

  // ───────────── 힘 화살표(손의 힘 = 보라, 용수철 = 초록) ─────────────
  const pressArrow = makeArrow('pressArrow', 0x7a4fd0); // 손잡이를 누르는 힘(−y)
  pressArrow.rotation.z = Math.PI;
  g.add(pressArrow);
  const returnArrow = makeArrow('returnArrow', 0x2fae5a); // 용수철이 올리는 힘(+y)
  g.add(returnArrow);
  const paperArrow = makeArrow('paperArrow', 0x7a4fd0); // 손이 종이를 옮기는 힘
  g.add(paperArrow);

  // ───────────── 지시선 끝 ─────────────
  const tHandle = addTip('t_handle', leverG, 1.2, 0.078, 0.45);
  const tLever = addTip('t_lever', leverG, 0.55, 0.146, 0.25);
  const tTube = addTip('t_tube', pins[0]!, 0.06, K.PIN_LEN - 0.02, 0.068);
  const tTubeCut = addTip('t_tubeCut', pins[0]!, 0.0, 0.04, K.PIN_R + 0.002);
  // 용수철 묶음은 rotation.z = π/2 — 로컬 +x 가 위, 로컬 +y 가 세계 −x
  const tSpring = addTip('t_spring', springs[0]!.group, 0.05, 0, 0.088);
  const tPivot = addTip('t_pivot', g, K.P[0], K.P[1], 0.81);
  const tPad = addTip('t_pad', g, -0.2, 0.4, 0.86);
  const tPaper = addTip('t_paper', paperG, 0.8, K.PAPER_TOP, -0.6);
  const tPaperCut = addTip('t_paperCut', paperG, 0.56, K.PAPER_TOP, 0.2);
  const tHole = addTip('t_hole', g, K.PIN_X + HOLE_R + 0.01, 0.4, Z + 0.002);
  const tScrap = addTip('t_scrap', g, 0.2, K.FLOOR + 0.02, Z - 0.02);
  const tTray = addTip('t_tray', g, -0.3, 0.27, 0.86);
  const tTrayCut = addTip('t_trayCut', g, 0.69, 0.3, Z + 0.002);
  const tRuler = addTip('t_ruler', g, 0.54, 0.45, 1.3);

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
    { st: 0, text: '손잡이', target: tHandle, k: 0.6, x: 1.05, y: 1.65, z: 0.2 },
    { st: 0, text: '둥근 칼', target: tTube, k: 0.6, x: 0.0, y: 1.75, z: 0.55 },
    { st: 0, text: '용수철', target: tSpring, k: 0.6, x: -0.8, y: 1.6, z: 0.6 },
    { st: 0, text: '받침 판', target: tPad, k: 0.6, x: -1.05, y: 0.7, z: 1.1 },
    { st: 0, text: '바닥 통', target: tTray, k: 0.6, x: -1.05, y: 0.22, z: 1.3 },
    { st: 0, text: '종이 맞춤 자', target: tRuler, k: 0.6, x: 0.45, y: 0.22, z: 1.85 },
    { st: 0, text: '종이', target: tPaper, k: 0.6, x: 1.25, y: 1.0, z: -0.85 },
    { st: 1, text: '받침점', target: tPivot, k: 0.5, x: -0.85, y: 1.45, z: 0.8 },
    { st: 1, text: '지레', target: tLever, k: 0.5, x: -0.05, y: 1.6, z: 0.5 },
    { st: 1, text: '용수철', target: tSpring, k: 0.5, x: -0.95, y: 0.72, z: 1.0 },
    { st: 1, text: '손잡이', target: tHandle, k: 0.5, x: 0.9, y: 1.6, z: 0.5 },
    { st: 2, text: '둥근 칼', target: tTubeCut, k: 0.4, x: -0.22, y: 0.82, z: 0.75 },
    { st: 2, text: '종이', target: tPaperCut, k: 0.4, x: 0.66, y: 0.73, z: 0.3 },
    { st: 2, text: '구멍', target: tHole, k: 0.4, x: -0.25, y: 0.55, z: 0.85 },
    { st: 2, text: '종이 조각', target: tScrap, k: 0.4, x: -0.25, y: 0.22, z: 1.1 },
    { st: 2, text: '바닥 통', target: tTrayCut, k: 0.4, x: 0.85, y: 0.14, z: 0.75 }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: THREE.Group[] = TAGS.map((d) => {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let press = 0;
  let punched = false; // 조작 중: 한 번이라도 끝까지 내려가 뚫렸는가
  let curU = 0;
  let curDu = 0;
  const gripRestY = K.gripTop(0)[1];
  const tipRestY = K.tipY(0);

  const apply = (): void => {
    const u = manual ? press / 100 : K.uAt(tm);
    curDu = u - curU;
    curU = u;
    const c = K.mod(tm, K.T);
    leverG.rotation.z = K.leverAngle(u) * K.DEG;
    const tip = K.tipY(u);
    for (const p of pins) p.position.y = tip;
    const slen = K.springLen(u);
    for (const s of springs) s.set(slen);

    // 종이와 조각(조작 중에는 종이를 끼운 채로 둔다)
    const holed = manual ? punched : K.punchedAt(c);
    for (const p of paperParts) p.m.geometry = holed ? p.holed : p.plain;
    const [dx, dy] = manual ? [0, 0] : K.paperPose(c);
    paperG.position.set(dx, dy, 0);
    paperG.visible = dy < K.HIDE_DY;
    // 따낸 조각: 칼 끝 아래에 붙어 내려갔다가 통의 조각 더미에 떨어진다. 뚫기 전에는 아직 종이의 한 부분이라 따로 보이지 않는다
    const show = manual ? punched && u >= K.U_CUT : c >= K.C_CUT && c < K.C_LAND;
    const cy = manual ? tip - K.CHIP_H : K.chipY(c);
    scrap.visible = show;
    scrap2.visible = show;
    scrap.position.set(K.PIN_X, cy, Z);
    scrap2.position.set(K.PIN_X, cy, -Z);

    // 화살표: 자동은 시간표로(정지 중 단계를 바꿔도 그대로), 조작 중에는 움직인 방향으로
    pressArrow.visible = manual ? curDu > 1e-4 : c > 1.5 && c < 2.7;
    if (pressArrow.visible) {
      const grip = K.gripTop(u);
      const len = 0.22 + 0.1 * u;
      setArrow(pressArrow, len);
      pressArrow.position.set(grip[0], grip[1] + len + 0.01, 0.3); // 촉이 손잡이 윗면에 닿는다
    }
    returnArrow.visible = manual ? curDu < -1e-4 : c > 3.5 && c < 4.5;
    if (returnArrow.visible) {
      setArrow(returnArrow, 0.18 + 0.08 * (1 - u));
      returnArrow.position.set(K.PIN_X - 0.17, K.BOSS_TOP + slen - 0.14, Z + 0.1);
    }
    // 손이 종이를 밀어 넣고(0~1.2) 빼고(4.7~5.7) 가져가고(6.8~7.8) 새로 놓는다(7.8~9)
    const edge = K.STOP_X + K.PAPER_W + dx;
    const push = !manual && c > 0 && c < 1.2;
    const pull = !manual && c > 4.7 && c < 5.7;
    const lift = !manual && c > 6.8 && c < 9;
    paperArrow.visible = push || pull || (lift && paperG.visible);
    if (paperArrow.visible) {
      setArrow(paperArrow, 0.28);
      paperArrow.rotation.z = push ? Math.PI / 2 : pull ? -Math.PI / 2 : c < 7.8 ? 0 : Math.PI;
      const ax = push ? edge + 0.28 : pull ? edge - 0.05 : edge - 0.15;
      const ay = K.PAPER_TOP + dy + (lift ? (c < 7.8 ? 0.02 : 0.3) : 0.04);
      paperArrow.position.set(ax, ay, 0.15);
    }

    // 종이를 가져가 화면 밖에 있는 동안에는 종이 이름표를 숨긴다
    for (let i = 0; i < TAGS.length; i++) {
      const isPaper = TAGS[i]!.text === '종이';
      wraps[i]!.visible = TAGS[i]!.st === stage && (!isPaper || dy < 0.25);
      if (isPaper) wraps[i]!.position.x = TAGS[i]!.x + (TAGS[i]!.st === 2 ? 0.4 : 1) * dx; // 이름표가 종이를 따라간다(가까이 보는 단계는 덜)
    }
    const cutaway = stage === 2;
    for (const o of front) o.visible = !cutaway;
    for (const o of cuts) o.visible = cutaway;
    scrap.geometry = cutaway ? chipHalf : chipGeo;
    g.getObjectByName('ruler')!.visible = !cutaway;
    g.getObjectByName('rulerMarks')!.visible = !cutaway;
    g.getObjectByName('rulerSlot')!.visible = !cutaway;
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
    const out: MovementNote[] = [];
    out.push({ label: '손잡이 내려온 거리', value: (gripRestY - K.gripTop(u)[1]).toFixed(3) });
    out.push({ label: '칼 내려온 거리', value: (tipRestY - K.tipY(u)).toFixed(3) });
    out.push({ label: '지레 비', value: '1.51:1 (칼의 힘)' });
    out.push({ label: '용수철 길이', value: K.springLen(u).toFixed(3) });
    const phase = manual
      ? curDu > 1e-4
        ? '누르는 중'
        : curDu < -1e-4
          ? '돌아오는 중'
          : u > 0.98
            ? '누른 상태'
            : u < 0.02
              ? '쉼'
              : '멈춤'
      : c > 1.5 && c < 2.7
        ? '누르는 중'
        : c >= 2.7 && c < 3.5
          ? '누른 상태'
          : c >= 3.5 && c < 4.5
            ? '돌아오는 중'
            : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '손잡이를 누르면 지레가 받침점 둘레로 돌아 둥근 칼을 내려요.',
      '칼이 받침점에서 가까워서 칼이 누르는 힘은 손의 1.51배예요.',
      '손을 떼면 용수철이 지레를 밀어 올려 처음 자리로 돌아와요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '종이는 두 장만 그렸어요. 뚫은 종이는 빠지고 새 종이가 앞에서 들어와요.' });
    out.push({ label: '메모', value: '용수철을 실물보다 굵고 길게 그렸어요. 초록은 용수철이에요.' });
    out.push({ label: '메모', value: '속을 볼 때는 앞쪽을 잘라 냈어요(살구색 면). 각도와 용수철 길이는 모형 값이에요.' });
    return out;
  };

  const VIEW0 = { pos: [2.73, 2.23, 2.68] as [number, number, number], target: [0.48, 0.55, 0.1] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 누르면 지레가 돌아 둥근 칼이 내려와 종이에 구멍을 내요.', view: VIEW0 },
      { id: 'lever', label: '지레', hint: '손잡이가 받침점에서 칼보다 멀어요. 그래서 칼이 누르는 힘이 손보다 1.51배 커져요.', view: { pos: [0.63, 1.36, 3.0], target: [0.2, 0.82, 0.2] } },
      { id: 'cut', label: '칼과 종이', hint: '손을 떼면 용수철이 지레를 밀어 올리고, 따낸 조각은 바닥 통에 쌓여요.', view: { pos: [0.62, 1.12, 2.55], target: [0.22, 0.56, 0.5] } }
    ],
    setStage,
    controls: [{ id: 'press', label: '누르기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '놓기', values: { press: 0 } },
      { label: '반', values: { press: 50 } },
      { label: '끝까지', values: { press: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'press') return;
      if (!manual) punched = K.punchedAt(K.mod(tm, K.T));
      manual = true;
      press = Math.max(0, Math.min(100, v));
      if (press / 100 >= K.U_CUT) punched = true;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      // 같은 눌림·같은 종이 상태인 시각에서 자동을 이어 간다(순간 이동 없음)
      tm = Math.floor(tm / K.T) * K.T + K.resumeAt(press / 100, punched);
      manual = false;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
      for (const p of paperParts) {
        p.plain.dispose();
        p.holed.dispose();
      }
    }
  };
}
