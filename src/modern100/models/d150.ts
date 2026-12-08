// 150 스키 신발 잠금 — 용수철이 누르는 턱이 스키 신발 뒤꿈치를 잡고 있다가, 드는 힘이 정한 세기를 넘으면 사점을 넘어 활짝 열려 신발을 놓아 주고,
// 다시 신을 때 뒤꿈치로 발판을 밟으면 사점을 되넘겨 딸깍 닫힌다.
// 설계표 docs/modern100-sheets/150.md · 식은 kit/k150.ts. 자동 움직임은 시각 c = t mod 12 만의 닫힌 식(T = 12 초).
// 조작 칸 둘(모든 단계): 「눈금」(용수철을 누르는 나사) · 「힘」(넘어질 때 드는 힘). 값은 식의 매개변수다.
// 재생 중 조작하면 지금 장면을 부드럽게 접고(잡힌 신발은 0.45초 동안 서 있는 자세로, 빠진 신발은 서둘러 다시 신김)
// 넘어지기 바로 앞(c 2.9)으로 와서 새 값으로 곧 다시 넘어진다. 정지 중 조작은 그 시각의 목표 자세·수치를 바로 보인다.
// 좌표는 세계 좌표(옆에서 본 그림, 스키는 x 방향, 앞 = +z).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import { mdPluck } from '../sound';
import type { ModernModel } from '../types';
import * as K from '../kit/k150';

const DEG = K.DEG;
const TAU = Math.PI * 2;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** 다리 화살표(보라)가 시작하는 신발 점(뒤꿈치 바로 뒤, 신발 옆 가운데 높이 — 들린 신발에서도 화살 끝이 화면 안) */
const LEG_AT: [number, number] = [-0.95, 1.1];
const PJX = K.PJ[0];
const PJY = K.PJ[1];

/** 옆모양(x, y)을 z0 ~ z1 두께의 판으로 */
function slab(shape: THREE.Shape, z0: number, z1: number, segs = 24): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** (z, y) 모양을 x0 ~ x1 두께의 판으로(모양의 x = 세계 z) */
function plateX(shape: THREE.Shape, x0: number, x1: number): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, 0, 24);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

const poly = (pts: V2[], z0: number, z1: number): THREE.BufferGeometry => slab(shapeFrom(pts), z0, z1);

/** 양면 도장 */
const paint2 = (color: number, o: { roughness?: number; metalness?: number } = {}): THREE.MeshPhysicalMaterial => {
  const m = paint(color, o);
  m.side = THREE.DoubleSide;
  return m;
};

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

/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.045, 0.09, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.045, 0, 0);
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
  const a = { grp, bar, head };
  setArrowLen(a, 0.2);
  return a;
}
function setArrowLen(a: { bar: THREE.Mesh; head: THREE.Mesh }, len: number): void {
  const l = Math.max(0.01, len - 0.09);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

/** 지금 점들을 이은 가는 띠(위 아래 ±w) — 버퍼를 고쳐 쓴다 */
function ribbon(n: number): { geo: THREE.BufferGeometry; set: (pts: V2[], w: number, z: number) => void } {
  const pos = new Float32Array(n * 2 * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const idx: number[] = [];
  for (let k = 0; k < n - 1; k++) {
    const a = k * 2;
    const b = (k + 1) * 2;
    idx.push(a, a + 1, b + 1, a, b + 1, b);
  }
  geo.setIndex(idx);
  const nrm = new Float32Array(n * 2 * 3);
  for (let k = 0; k < n * 2; k++) nrm[k * 3 + 2] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  const set = (pts: V2[], w: number, z: number): void => {
    for (let k = 0; k < n; k++) {
      const p = pts[k]!;
      pos[k * 6] = p[0];
      pos[k * 6 + 1] = p[1] - w;
      pos[k * 6 + 2] = z;
      pos[k * 6 + 3] = p[0];
      pos[k * 6 + 4] = p[1] + w;
      pos[k * 6 + 5] = z;
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
  };
  return { geo, set };
}

interface TagDef {
  stages: number[];
  text: string;
  k: number;
  pos: () => [number, number, number];
  target: string | null;
  show?: () => boolean;
}

export default function buildD150(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 1.2));

  // ───────────── 재질 ─────────────
  const matSki = paint2(0x2f7fd8);
  const matRim = aluminum({ color: 0xc9d1d8 });
  const matFix = paint2(0x56606a);
  const matHouse = paint2(0x8a949e);
  const matHouseIn = paint2(0x6d7882);
  const matMark = paint(0x3a3f45);
  const matSteel = steel();
  const matJaw = paint2(0xd8432f);
  const matPlunger = paint2(0xc9ced3);
  const matScrew = paint(0x7d8a96);
  const matNeedle = paint(0xd8432f);
  const matShell = paint2(0xf2b619);
  const matCuff = paint2(0xd9990f);
  const matSole = paint2(0x3a3f45);
  const matBuckle = paint(0xf4f4f0);
  const matPlate = paint2(0xf4f4f0, { roughness: 0.7 });
  const matAxis = paint(0x3a3f45);
  const matDash = paint(0x56606a);
  const matCurve = glow(0x17913f, 1);
  matCurve.side = THREE.DoubleSide;
  const matDot = glow(0xe03a2e, 1);
  const matLine = glow(0x7a4fd0, 1);

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // ───────────── 스키 ─────────────
  {
    const lift = (x: number): number => (x <= 1.8 ? 0 : 0.1 * ((x - 1.8) / 0.3) ** 2);
    const xs: number[] = [];
    for (let k = 0; k <= 10; k++) xs.push(1.8 + (0.3 * k) / 10);
    const bottom: V2[] = [[-2.1, 0.18], ...xs.map((x) => [x, 0.18 + lift(x)] as V2)];
    const top: V2[] = xs.map((x) => [x, 0.24 + lift(x)] as V2).reverse();
    top.push([-2.1, 0.24]);
    const shape = shapeFrom([...bottom, ...top]);
    add(slab(shape, -0.195, 0.195, 32), matSki, 'ski');
    add(merge([slab(shape, 0.195, 0.2, 32), slab(shape, -0.2, -0.195, 32)]), matRim, 'skiRim');
  }

  // ───────────── 앞 발끝 걸이(고정) ─────────────
  add(
    poly(
      [
        [0.95, 0.24],
        [1.45, 0.24],
        [1.45, 0.62],
        [1.18, 0.62],
        [1.18, 0.56],
        [1.062, 0.56],
        [1.062, 0.502],
        [1.112, 0.502],
        [1.112, 0.4],
        [0.95, 0.4]
      ],
      -0.14,
      0.14
    ),
    matFix,
    'toePiece'
  );

  // ───────────── 뒤 바닥판과 신발 받침(고정) ─────────────
  add(
    poly(
      [
        [-1.85, 0.24],
        [-0.75, 0.24],
        [-0.75, 0.4],
        [-0.9, 0.4],
        [-0.9, 0.3],
        [-1.85, 0.3]
      ],
      -0.14,
      0.14
    ),
    matFix,
    'heelBase'
  );

  // ───────────── 뒤꿈치 집(속이 보이게 앞쪽 옆벽은 따로) ─────────────
  const nearG = named(new THREE.Group(), 'houseNear'); // 단계 「집 속」에서 숨긴다
  g.add(nearG);
  {
    // 뒷벽(눈금 나사가 지나는 구멍)
    const back = shapeFrom([
      [-0.12, 0.3],
      [0.12, 0.3],
      [0.12, 0.74],
      [-0.12, 0.74]
    ]);
    back.holes.push(circlePath(0, 0.58, 0.016));
    add(plateX(back, -1.85, -1.835), matHouse, 'houseBack');
    add(boxGeo(-1.835, -1.42, 0.3, 0.315, -0.105, 0.105), matHouse, 'houseFloor');
    add(boxGeo(-1.835, -1.42, 0.725, 0.74, -0.105, 0.105), matHouse, 'houseTop');
    // 앞벽: 위아래 두 띠(턱이 드나드는 트임 y .46~.70)
    add(merge([boxGeo(-1.435, -1.42, 0.315, 0.46, -0.105, 0.105), boxGeo(-1.435, -1.42, 0.7, 0.725, -0.105, 0.105)]), matHouse, 'houseFront');
    // 옆벽(굴대 둘레가 둥글게 앞으로 나온 모양, 굴대 구멍)
    const side = (): THREE.Shape => {
      const rl = 0.07;
      const h = Math.sqrt(rl * rl - 0.02 * 0.02);
      const a1 = Math.atan2(h, -0.02);
      const s = new THREE.Shape();
      s.moveTo(-1.835, 0.3);
      s.lineTo(-1.42, 0.3);
      s.lineTo(-1.42, PJY - h);
      s.absarc(PJX, PJY, rl, -a1, a1, false);
      s.lineTo(-1.42, 0.74);
      s.lineTo(-1.835, 0.74);
      s.closePath();
      s.holes.push(circlePath(PJX, PJY, 0.027));
      return s;
    };
    add(slab(side(), -0.12, -0.105, 40), matHouse, 'houseWallFar');
    add(slab(side(), 0.105, 0.12, 40), matHouse, 'houseWallNear', nearG);
    // 미는 막대 안내 홈(옆벽 안쪽 받침, 막대 몸 폭 ±.055 와 .007 떨어짐)
    add(boxGeo(-1.8, -1.46, 0.5, 0.66, -0.105, -0.062), matHouseIn, 'guideFar');
    add(boxGeo(-1.8, -1.46, 0.5, 0.66, 0.062, 0.105), matHouseIn, 'guideNear', nearG);
  }

  // 눈금 창: 집 앞쪽 옆면 위쪽(눈금 3~10 과 지금 눈금을 가리키는 바늘)
  const needle = named(new THREE.Group(), 'dialNeedle');
  {
    add(boxGeo(-1.76, -1.54, 0.66, 0.72, 0.12, 0.1215), matPlate, 'dialWindow', nearG);
    const ticks: THREE.BufferGeometry[] = [];
    for (let s = K.SET_MIN; s <= K.SET_MAX; s++) {
      const x = -1.72 + (s - K.SET_MIN) * 0.02;
      const long = s === K.SET_MIN || s === K.SET_MAX;
      ticks.push(boxGeo(x - 0.002, x + 0.002, long ? 0.665 : 0.675, 0.7, 0.1215, 0.123));
    }
    add(merge(ticks), matMark, 'dialTicks', nearG);
    needle.add(named(mesh(boxGeo(-0.0035, 0.0035, 0.662, 0.708, 0.1215, 0.125), matNeedle), 'dialNeedleBar'));
    nearG.add(needle);
  }

  // ───────────── 굴대 ─────────────
  add(cylGeo('z', 0.025, -0.13, 0.13, PJX, PJY, 28), matSteel, 'pivot');

  // ───────────── 턱(굴대 둘레로 돈다) ─────────────
  const jawG = named(new THREE.Group(), 'jawG');
  jawG.position.set(PJX, PJY, 0);
  g.add(jawG);
  {
    const parts: THREE.BufferGeometry[] = [];
    // 굴대 둘레 깃(구멍은 굴대가 지난다)
    const hub = new THREE.Shape();
    hub.absarc(0, 0, 0.05, 0, TAU, false);
    hub.holes.push(circlePath(0, 0, 0.026));
    parts.push(slab(hub, -0.1, 0.1, 40));
    // 팔과 입술(입술 밑면이 신발 뒤꿈치 턱을 누른다)
    parts.push(
      poly(
        [
          [0.03, -0.02],
          [0.28, -0.02],
          [0.28, -0.06],
          [0.44, -0.06],
          [0.44, 0.02],
          [0.3, 0.02],
          [0.3, 0.06],
          [0.03, 0.06]
        ],
        -0.098,
        0.098
      )
    );
    // 발판 팔(굴대 둘레에서 발판까지)과 발판
    {
      const A: V2 = [0.028, -0.036];
      const B: V2 = [0.41, -0.215];
      const dx = B[0] - A[0];
      const dy = B[1] - A[1];
      const L = Math.hypot(dx, dy);
      const nx = (-dy / L) * 0.0125;
      const ny = (dx / L) * 0.0125;
      parts.push(
        poly(
          [
            [A[0] + nx, A[1] + ny],
            [B[0] + nx, B[1] + ny],
            [B[0] - nx, B[1] - ny],
            [A[0] - nx, A[1] - ny]
          ],
          -0.098,
          0.098
        )
      );
      parts.push(boxGeo(0.41, 0.45, -0.23, -0.2, -0.1, 0.1));
    }
    // 핀 팔(굴대에서 156° 로 .16)과 핀
    {
      const px = K.B_PIN * Math.cos(K.A0);
      const py = K.B_PIN * Math.sin(K.A0);
      const L = Math.hypot(px, py);
      const nx = (-py / L) * 0.015;
      const ny = (px / L) * 0.015;
      const sx = px * 0.2;
      const sy = py * 0.2;
      parts.push(
        poly(
          [
            [sx + nx, sy + ny],
            [px + nx, py + ny],
            [px - nx, py - ny],
            [sx - nx, sy - ny]
          ],
          -0.055,
          0.055
        )
      );
      parts.push(cylGeo('z', 0.015, -0.058, 0.058, px, py, 20));
    }
    add(merge(parts), matJaw, 'jaw', jawG);
  }

  // ───────────── 미는 막대(집 안에서 x 로만 움직인다) ─────────────
  const plungerG = named(new THREE.Group(), 'plungerG');
  g.add(plungerG);
  add(merge([boxGeo(-0.02, 0, 0.48, 0.68, -0.058, 0.058), boxGeo(-0.1, -0.02, 0.52, 0.64, -0.055, 0.055)]), matPlunger, 'plunger', plungerG);

  // ───────────── 눈금 판·용수철·눈금 나사 ─────────────
  const plateG = named(new THREE.Group(), 'dialPlateG');
  g.add(plateG);
  add(boxGeo(-0.01, 0, 0.48, 0.68, -0.058, 0.058), matScrew, 'dialPlate', plateG);
  const spr = coilSpring('spring', 5, 0.04, 0.006, 0x2fae5a);
  spr.group.name = 'springG';
  spr.group.position.y = 0.58;
  g.add(spr.group);
  const screwG = named(new THREE.Group(), 'screwG');
  screwG.position.set(-1.85, 0.58, 0);
  g.add(screwG);
  const shaft = named(mesh(cylGeo('x', 0.015, 0, 1, 0, 0, 16), matScrew), 'dialScrewShaft');
  screwG.add(shaft);
  const headG = named(new THREE.Group(), 'dialScrewHeadG');
  screwG.add(headG);
  headG.add(named(mesh(cylGeo('x', 0.035, -0.05, 0, 0, 0, 28), matScrew), 'dialScrewHead'));
  headG.add(named(mesh(boxGeo(-0.0535, -0.05, -0.03, 0.03, -0.005, 0.005), matMark), 'dialScrewSlot'));

  // ───────────── 스키 신발(발끝 둘레로 −β, 옮김 dx·dy) ─────────────
  const bootG = named(new THREE.Group(), 'bootG');
  g.add(bootG);
  {
    const sh = (pts: V2[]): V2[] => pts.map(([x, y]) => [x - K.TOE[0], y - K.TOE[1]] as V2);
    add(
      poly(
        sh([
          [-1.0, 0.4],
          [1.06, 0.4],
          [1.1, 0.44],
          [1.1, 0.5],
          [-1.0, 0.5]
        ]),
        -0.16,
        0.16
      ),
      matSole,
      'bootSole',
      bootG
    );
    add(
      poly(
        sh([
          [0.95, 0.5],
          [0.6, 1.3],
          [-0.9, 1.3],
          [-0.9, 0.5]
        ]),
        -0.155,
        0.155
      ),
      matShell,
      'bootShell',
      bootG
    );
    // 위 목(발목 위): 겉껍데기와 조금 다른 색
    add(
      poly(
        sh([
          [0.15, 1.3],
          [0.15, 1.6],
          [-0.85, 1.6],
          [-0.85, 1.3]
        ]),
        -0.15,
        0.15
      ),
      matCuff,
      'bootCuff',
      bootG
    );
    // 버클 둘: 앞 비탈을 가로지르는 띠와 양옆의 걸쇠
    const th = Math.atan2(0.35, 0.8);
    const bk: THREE.BufferGeometry[] = [];
    for (const t of [0.3, 0.68]) {
      const cx = 0.95 - 0.35 * t + Math.cos(th) * 0.012 - K.TOE[0];
      const cy = 0.5 + 0.8 * t + Math.sin(th) * 0.012 - K.TOE[1];
      const b = boxGeo(-0.01, 0.01, -0.035, 0.035, -0.162, 0.162);
      b.rotateZ(th);
      b.translate(cx, cy, 0);
      bk.push(b);
      for (const s of [-1, 1]) {
        const lever = boxGeo(-0.05, 0.03, -0.03, 0.03, 0.0, 0.016);
        lever.translate(-0.09, 0, s > 0 ? 0.152 : -0.168);
        lever.rotateZ(th);
        lever.translate(cx, cy, 0);
        bk.push(lever);
      }
    }
    add(merge(bk), matBuckle, 'bootBuckles', bootG);
  }

  // ───────────── 모멘트 그래프 판 ─────────────
  const graphG = named(new THREE.Group(), 'graphG');
  g.add(graphG);
  add(boxGeo(-2.1, -1.3, 0.8, 1.4, -0.41, -0.39), matPlate, 'graphPlate', graphG);
  add(cylGeo('y', 0.03, 0.18, 0.8, -1.7, -0.4, 20), matFix, 'graphPost', graphG);
  {
    const z0 = -0.389;
    const ax: THREE.BufferGeometry[] = [
      boxGeo(K.G_X0 - 0.004, K.G_X1 + 0.02, K.gy(0) - 0.002, K.gy(0) + 0.002, z0, z0 + 0.002),
      boxGeo(K.G_X0 - 0.002, K.G_X0 + 0.002, 0.83, 1.39, z0, z0 + 0.002)
    ];
    for (const d of [10, 20, 30, 40]) {
      const x = K.gx(d * DEG);
      ax.push(boxGeo(x - 0.002, x + 0.002, K.gy(0) - 0.014, K.gy(0) + 0.014, z0, z0 + 0.002));
    }
    add(merge(ax), matAxis, 'graphAxes', graphG);
    const dash: THREE.BufferGeometry[] = [];
    const xs = K.gx(K.PHC);
    for (let y = 0.84; y < 1.38; y += 0.065) dash.push(boxGeo(xs - 0.003, xs + 0.003, y, y + 0.04, z0 + 0.001, z0 + 0.003));
    add(merge(dash), matDash, 'graphDeadLine', graphG);
  }
  const N_CURVE = 81;
  const curve = ribbon(N_CURVE);
  const curveMesh = named(mesh(curve.geo, matCurve), 'graphCurve');
  curveMesh.castShadow = false;
  curveMesh.receiveShadow = false;
  curveMesh.frustumCulled = false;
  curveMesh.userData.noAO = true;
  setMM(curveMesh, { kind: 'flow' });
  graphG.add(curveMesh);
  const forceLine = named(mesh(boxGeo(K.G_X0, K.G_X1, -0.003, 0.003, -0.38, -0.377), matLine), 'graphForceLine');
  forceLine.castShadow = false;
  forceLine.userData.noAO = true;
  graphG.add(forceLine);
  const dot = named(mesh(new THREE.SphereGeometry(0.02, 16, 12), matDot), 'graphDot');
  dot.castShadow = false;
  dot.userData.noAO = true;
  dot.position.z = -0.372;
  graphG.add(dot);

  // ───────────── 화살표 ─────────────
  const legArrow = makeArrow('legArrow', 0x7a4fd0);
  g.add(legArrow.grp);
  const springArrow = makeArrow('springArrow', 0x2fae5a);
  g.add(springArrow.grp);

  // ───────────── 지시선 끝(보이지 않는 작은 삼각형) ─────────────
  const bl = (x: number, y: number): [number, number] => [x - K.TOE[0], y - K.TOE[1]];
  {
    const [bx, by] = bl(0.2, 1.2);
    tipMesh('tipBoot', bootG, bx, by, 0.155);
  }
  tipMesh('tipLip', jawG, 0.36, -0.02, 0.098);
  tipMesh('tipToe', g, 1.3, 0.55, 0.14);
  tipMesh('tipPivot', g, PJX, PJY, 0.13);
  tipMesh('tipPin', jawG, K.B_PIN * Math.cos(K.A0), K.B_PIN * Math.sin(K.A0), 0.058);
  const tipSpring = tipMesh('tipSpring', spr.group, 0.05, 0, 0.046);
  tipMesh('tipScrew', g, -1.9, 0.58, 0.035);
  tipMesh('tipPedal', jawG, 0.43, -0.215, 0.1);
  tipMesh('tipDead', g, K.gx(K.PHC), 1.38, -0.385);
  const tipCurve = tipMesh('tipCurve', g, -2.0, 1.2, -0.385);
  const tipForce = tipMesh('tipForce', g, K.G_X1, 1.0, -0.38);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  /** 어떤 눈금·힘에서도 신발이 제자리에 서 있는 시각(c 0~1, 2.4~3.5, 9~12) */
  const restSpan = (t: number): boolean => {
    const c = K.mod(t, K.PERIOD);
    return c < 1 || c >= 9 || (c >= 2.4 && c < 3.5);
  };
  /** 넘어지기 바로 앞의 서 있는 시각 — 조작하면 여기로 와서 새 값으로 곧 다시 넘어진다 */
  const C_READY = 2.9;
  const nextReady = (t: number): number => {
    const c = K.mod(t, K.PERIOD);
    const base = t - c;
    return c <= C_READY ? base + C_READY : base + K.PERIOD + C_READY;
  };
  /** 쓰고 있는 값(식에 들어가는 눈금·힘)과 조작 칸이 가리키는 목표 값 */
  const act = { set: K.SET_DEF, lift: K.LIFT_DEF };
  const tgt = { set: K.SET_DEF, lift: K.LIFT_DEF };
  const pending = (): boolean => act.set !== tgt.set || act.lift !== tgt.lift;
  const commit = (): void => {
    act.set = tgt.set;
    act.lift = tgt.lift;
  };
  /** 재생 중 조작: 잡혀 있는 신발은 지금 자세에서 서 있는 자세로 부드럽게 접는다(BLEND_T 초) */
  const BLEND_T = 0.45;
  let blend: { phi: number; F: number; k: number } | null = null;
  /** 재생 중 조작했는데 신발이 빠져 있으면: 신발을 서둘러 다시 신기고(같은 자세의 시각으로 건너뜀) 곧 새 값으로 */
  let hurry = false;
  /** 조작으로 시각을 옮기기 전의 시각 — 그 뒤 update 가 오지 않으면(정지 직후 조작) 되돌려 목표 자세를 바로 보인다 */
  let undo: number | null = null;
  let st: K.St = K.stateAt(0, act.set, act.lift);
  let curveSet = -1;

  const apply = (): void => {
    st = K.stateAt(tm, act.set, act.lift);
    if (blend) {
      // 잡힌 채 서 있는 자세로 접는다: 입술이 늘 신발 뒤꿈치 턱에 얹혀 있게 β = β(φ)
      const w = K.S(blend.k / BLEND_T);
      const ph = blend.phi * (1 - w);
      st.phi = ph;
      st.beta = ph > 0 ? K.betaOfPhi(ph) : 0;
      st.dx = 0;
      st.dy = 0;
      st.F = blend.F * (1 - w);
      st.ax = 0;
      st.ay = 1;
      st.aLen = st.F > 0.05 ? 0.15 + 0.02 * st.F : 0;
      st.phase = st.F > 0.05 ? 'bump' : 'stand';
    }

    // 턱·신발
    jawG.rotation.z = st.phi;
    bootG.position.set(K.TOE[0] + st.dx, K.TOE[1] + st.dy, 0);
    bootG.rotation.z = -st.beta;

    // 미는 막대·눈금 판·용수철·눈금 나사(눈금은 조작 칸의 목표 값을 바로 보인다)
    const fx = K.plungerFront(st.phi);
    plungerG.position.x = fx;
    const px = K.plateX(tgt.set);
    plateG.position.x = px;
    spr.group.position.x = px;
    const len = fx - 0.1 - px;
    spr.set(len);
    tipSpring.position.x = len / 2;
    screwG.position.x = -1.85;
    shaft.scale.x = px - 0.01 + 1.85;
    headG.rotation.x = -tgt.set * 1.1;
    needle.position.x = -1.72 + (tgt.set - K.SET_MIN) * 0.02;

    // 그래프(쓰고 있는 눈금의 곡선)
    if (curveSet !== act.set) {
      curveSet = act.set;
      const pts: V2[] = [];
      for (let k = 0; k < N_CURVE; k++) {
        const ph = (K.PHI_MAX * k) / (N_CURVE - 1);
        pts.push([K.gx(ph), K.gy(K.moment(ph, act.set))]);
      }
      curve.set(pts, 0.0065, -0.381);
      tipCurve.position.y = K.gy(K.moment(((-2.0 - K.G_X0) / (K.G_X1 - K.G_X0)) * K.PHI_MAX, act.set));
    }
    const mNow = K.moment(st.phi, act.set);
    dot.position.set(K.gx(st.phi), K.gy(mNow), -0.372);
    const showF = st.F > 0.05;
    forceLine.visible = showF;
    if (showF) {
      forceLine.position.y = K.gy(st.F * K.L_ARM);
      tipForce.position.y = K.gy(st.F * K.L_ARM);
    }
    graphG.visible = stage === 2;

    // 다리 화살표(보라): 신발 뒤꿈치 위 점에서
    const showLeg = st.aLen > 0;
    legArrow.grp.visible = showLeg;
    if (showLeg) {
      const p = K.bootPt(LEG_AT, st.beta, st.dx, st.dy);
      // 아래·안쪽으로 누르는 화살표는 신발 위에서 시작해 끝이 신발 쪽을 향한다
      const down = st.ay < 0 || st.ax > 0;
      const sx = down ? p[0] - st.ax * st.aLen : p[0];
      const sy = down ? p[1] - st.ay * st.aLen : p[1];
      legArrow.grp.position.set(sx, sy, 0.02);
      legArrow.grp.rotation.z = Math.atan2(st.ay, st.ax);
      setArrowLen(legArrow, st.aLen);
    }
    // 용수철이 미는 힘(초록, 단계 「집 속」만): 막대 앞면에서 +x
    springArrow.grp.visible = stage === 1;
    if (stage === 1) {
      const comp = K.plungerFront(0) - fx;
      const fsp = 10 * tgt.set + K.K_SPR * comp;
      springArrow.grp.position.set(fx, 0.58, 0);
      setArrowLen(springArrow, 0.06 + 0.0012 * fsp);
    }

    // 집 앞쪽(단계 「집 속」에서는 앞쪽 옆벽·안내 홈·눈금 창을 치운다)
    nearG.visible = stage !== 1;

    // 이름표
    for (const { w, def } of wraps) {
      const p = def.pos();
      w.position.set(p[0], p[1], p[2]);
      w.visible = def.stages.includes(stage) && (def.show === undefined || def.show());
    }
  };

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const arrowEnd = (): [number, number] => {
    const p = K.bootPt(LEG_AT, st.beta, st.dx, st.dy);
    return [p[0] + st.ax * st.aLen, p[1] + st.ay * st.aLen];
  };
  const lifting = (): boolean => st.aLen > 0 && (st.phase === 'bump' || st.phase === 'fall' || st.phase === 'out' || st.phase === 'held');
  const pressing = (): boolean => st.aLen > 0 && (st.phase === 'back' || st.phase === 'step');
  const TAGS: TagDef[] = [
    {
      stages: [0],
      text: '스키 신발',
      k: 0.72,
      pos: () => {
        const p = K.bootPt([0.4, 1.9], st.beta, st.dx, st.dy);
        return [p[0], p[1], 0.4];
      },
      target: 'tipBoot'
    },
    { stages: [0], text: '뒤꿈치 턱', k: 0.66, pos: () => [-1.7, 1.15, 0.4], target: 'tipLip' },
    { stages: [0], text: '앞 발끝 걸이', k: 0.64, pos: () => [1.3, 0.95, 0.4], target: 'tipToe' },
    {
      stages: [0],
      text: '다리가 드는 힘',
      k: 0.62,
      pos: () => {
        const e = arrowEnd();
        // 신발을 높이 든 장면에서도 화면 위로 잘리지 않게
        return [e[0] - 0.5, Math.min(e[1] + 0.05, 2.5), 0.1];
      },
      target: null,
      show: lifting
    },
    {
      stages: [0],
      text: '다리가 누르는 힘',
      k: 0.62,
      pos: () => {
        const p = K.bootPt(LEG_AT, st.beta, st.dx, st.dy);
        return [p[0] - 0.5, Math.min(p[1] + 0.2, 2.5), 0.1];
      },
      target: null,
      show: pressing
    },
    { stages: [1], text: '굴대', k: 0.44, pos: () => [-1.25, 0.95, 0.3], target: 'tipPivot' },
    { stages: [1], text: '턱 핀', k: 0.44, pos: () => [-1.62, 1.0, 0.3], target: 'tipPin' },
    { stages: [1], text: '용수철', k: 0.44, pos: () => [-1.8, 0.2, 0.3], target: 'tipSpring' },
    { stages: [1], text: '세기 눈금 나사', k: 0.38, pos: () => [-1.7, 0.8, 0.3], target: 'tipScrew' },
    { stages: [1], text: '밟는 발판', k: 0.42, pos: () => [-0.8, 0.15, 0.3], target: 'tipPedal' },
    { stages: [2], text: '사점', k: 0.44, pos: () => [-1.55, 1.55, -0.35], target: 'tipDead' },
    { stages: [2], text: '용수철이 닫는 힘', k: 0.42, pos: () => [-2.3, 1.3, -0.35], target: 'tipCurve' },
    { stages: [2], text: '다리가 여는 힘', k: 0.42, pos: () => [-1.15, K.gy(st.F * K.L_ARM) + 0.14, -0.35], target: 'tipForce', show: () => st.F > 0.05 }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    // 지시선 없는 이름표: 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 소리 ─────────────
  let evInit = false;
  let lastEvR: number | null = null;
  let lastEvS: number | null = null;
  const events = (): { r: number | null; s: number | null } => {
    if (!st.release) return { r: null, s: null };
    const cr = K.releaseAt(act.set, act.lift);
    return { r: Math.floor((tm - cr) / K.PERIOD), s: Math.floor((tm - K.C_CLICK) / K.PERIOD) };
  };
  /** 시각을 옮기거나 값을 바꾼 뒤: 소리 사건의 기준을 지금에 맞춘다(건너뛴 자리에서 소리가 나지 않게) */
  const resync = (): void => {
    const e = events();
    lastEvR = e.r;
    lastEvS = e.s;
    evInit = true;
  };
  /** 정지 중 조작: 옮긴 시각을 되돌리고, 접기·서두름을 끝내고 목표 값의 그 시각 자세를 바로 보인다 */
  const settleStopped = (): void => {
    if (undo !== null) tm = undo;
    undo = null;
    blend = null;
    hurry = false;
    commit();
    apply();
    resync();
  };
  /** 조작 값이 바뀌었을 때 */
  const changed = (): void => {
    if (stopped()) {
      settleStopped();
      return;
    }
    if (undo === null) undo = tm;
    const c = K.mod(tm, K.PERIOD);
    const out = st.release && c >= st.cr && c < 9;
    if (restSpan(tm)) {
      // 서 있을 때: 바로 쓰고, 넘어지기 바로 앞으로 건너뛴다(같은 서 있는 자세라 튀지 않음)
      commit();
      if (c < 1 || c >= 9) tm = nextReady(tm);
    } else if (out) {
      // 신발이 빠져 있을 때: 지금 값으로 신발을 다시 신긴 뒤 새 값을 쓴다. 들고 있는 장면은 같은 자세의 돌아오는 시각으로 건너뛴다
      hurry = true;
    } else {
      // 신발이 잡힌 채 움직일 때(흔들림·넘어짐·버팀): 지금 자세에서 서 있는 자세로 접고, 곧 새 값으로 다시 넘어진다
      blend = { phi: st.phi, F: st.F, k: 0 };
      commit();
      tm = nextReady(tm);
    }
    hurryJump();
    apply();
    resync();
  };
  /** 서두름: 빠져나가는 장면(c 5~6)·들고 있는 장면(6~7)을 같은 자세의 돌아오는 시각으로 */
  const hurryJump = (): void => {
    if (!hurry) return;
    const c = K.mod(tm, K.PERIOD);
    if (c >= 5 && c < 6) tm += 13 - 2 * c;
    else if (c >= 6 && c < 7) tm += 7 - c;
  };

  // ───────────── 화면 문구 ─────────────
  const phaseText = (): string => (blend ? '새 값으로 다시' : K.phaseText(st, act.set, act.lift));
  const notes = (): MovementNote[] => {
    // 정지 단추를 누른 직후(마지막 update 뒤 0.25초 지남) 남은 조작·접기는 바로 끝낸다
    if ((pending() || blend !== null || hurry || undo !== null) && stopped()) settleStopped();
    const out: MovementNote[] = [];
    const tb = K.table(act.set);
    out.push({ label: '지금', value: phaseText() });
    out.push({ label: '눈금', value: `${act.set}` });
    out.push({ label: '열리기 시작하는 힘', value: tb.fs.toFixed(1) });
    out.push({ label: '풀리는 힘', value: tb.fr.toFixed(1) });
    let fv: string;
    if (st.phase === 'out' || st.phase === 'held' || st.phase === 'back') fv = '다리가 신발을 옮겨요';
    else if (st.phase === 'step') fv = '뒤꿈치로 눌러요';
    else fv = st.F.toFixed(1);
    out.push({ label: '지금 드는 힘', value: fv });
    out.push({ label: '턱이 열린 각', value: `${(st.phi / DEG).toFixed(1)}°` });
    out.push({ label: '결과', value: blend ? '—' : K.resultText(st) });
    out.push({
      label: '견주기',
      value: act.lift >= tb.fr ? `드는 힘 ${act.lift} > 풀리는 힘 ${tb.fr.toFixed(1)} → 풀려요` : `드는 힘 ${act.lift} < 풀리는 힘 ${tb.fr.toFixed(1)} → 버텨요`
    });
    if (pending()) out.push({ label: '다음', value: `눈금 ${tgt.set}, 힘 ${tgt.lift} (신발을 다시 신기면 바로 써요)` });
    const principle = [
      '용수철이 턱을 눌러 신발 뒤꿈치를 잡아요. 정한 힘을 넘으면 놓아 주어 다리를 지켜요.',
      '턱이 열리면 용수철이 더 눌려 닫으려 해요. 핀이 사점을 넘으면 용수철이 오히려 턱을 열어 둬요.',
      '닫는 힘은 조금 열릴 때 가장 크고, 사점에서 0 이 돼요. 그 꼭대기보다 세게 들면 풀려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '눈금과 힘은 모형 값이에요. 실제 눈금은 몸무게와 실력에 맞춘 표로 정해요. 턱이 열리는 각과 용수철이 눌리는 양은 크게 그렸어요.' });
    out.push({ label: '메모', value: '앞 발끝 걸이의 옆 풀림과 스키 멈추개는 뺐어요. 사람은 그리지 않고 다리의 힘만 보라 화살표로 보였어요. 되풀이하려고 신발이 다시 들어와요.' });
    const extra = [
      '눈금 창(바늘)은 집 앞쪽 옆면 위에 있어요. 신발이 빠지면 턱은 열린 채 머물고, 뒤꿈치로 발판을 밟으면 딸깍 닫혀요. 모멘트 그래프는 「사점과 힘」 단계에서만 보여요.',
      '속이 보이게 집의 앞쪽 옆벽과 안내 홈 한쪽을 치웠어요. 초록 화살표는 용수철이 막대를 미는 힘이에요(길이는 모형 값).',
      '초록 곡선은 용수철이 턱을 닫는 힘, 보라 선은 다리가 턱을 여는 힘, 빨간 점은 지금 턱이 열린 각이에요. 가로는 턱이 열린 각 0~40°(눈금 10°마다), 세로는 돌리는 힘(모멘트)이에요.'
    ];
    out.push({ label: '메모', value: extra[stage]! });
    return out;
  };

  const clampSet = (v: number): number => Math.round(K.clamp(v, K.SET_MIN, K.SET_MAX));
  const clampLift = (v: number): number => Math.round(K.clamp(v, K.LIFT_MIN, K.LIFT_MAX));

  return {
    group: g,
    stages: [
      { id: 'look', label: '풀리고 다시 신기', hint: '작은 흔들림에는 턱이 조금 열렸다가 다시 닫혀요. 넘어질 만큼 세게 들리면 턱이 활짝 열려 신발이 빠져요.', view: { pos: [-0.05, 1.7, 5.0], target: [-0.05, 1.2, 0] } },
      { id: 'inside', label: '집 속', hint: '턱이 열리면 핀이 미는 막대를 뒤로 밀어 용수철이 눌려요. 핀이 굴대 높이(사점)를 넘으면 용수철이 거꾸로 턱을 열어요.', view: { pos: [-1.35, 0.8, 1.45], target: [-1.4, 0.56, 0] } },
      { id: 'moment', label: '사점과 힘', hint: '초록 곡선이 용수철이 닫는 힘, 보라 선이 다리가 여는 힘이에요. 보라 선이 곡선 꼭대기를 넘으면 풀려요.', view: { pos: [-1.5, 1.0, 1.95], target: [-1.5, 0.88, -0.15] } }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'setting', label: '눈금 (풀림 세기)', min: K.SET_MIN, max: K.SET_MAX, step: 1, value: K.SET_DEF },
      { id: 'lift', label: '힘 (넘어질 때 드는 힘)', min: K.LIFT_MIN, max: K.LIFT_MAX, step: 1, value: K.LIFT_DEF }
    ],
    presets: [
      { label: '눈금 약하게', values: { setting: 3 } },
      { label: '눈금 보통', values: { setting: 6 } },
      { label: '눈금 세게', values: { setting: 10 } },
      { label: '힘 살짝', values: { lift: 12 } },
      { label: '힘 보통', values: { lift: 20 } },
      { label: '힘 세게', values: { lift: 25 } }
    ],
    setControl(id: string, v: number): void {
      const before = `${tgt.set}/${tgt.lift}`;
      if (id === 'setting') tgt.set = clampSet(v);
      else if (id === 'lift') tgt.lift = clampLift(v);
      else return;
      // 값이 그대로면(같은 값을 다시 보냄) 장면을 다시 시작하지 않는다
      if (`${tgt.set}/${tgt.lift}` === before) {
        apply();
        return;
      }
      changed();
    },
    resetControls(): void {
      const same = tgt.set === K.SET_DEF && tgt.lift === K.LIFT_DEF;
      tgt.set = K.SET_DEF;
      tgt.lift = K.LIFT_DEF;
      if (same) apply();
      else changed();
    },
    isManual: () => tgt.set !== K.SET_DEF || tgt.lift !== K.LIFT_DEF || pending(),
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      undo = null;
      const d = dt * speed; // 되감기(미리보기의 seek)에서는 음수일 수 있다
      if (!evInit) resync();
      const fwd = d > 0 && d < 0.5;
      if (!fwd) {
        // 되감기·건너뛰기: 접기·서두름을 끝내고 시각만으로 다시 계산한다(남은 조작은 다음 서 있을 때)
        blend = null;
        hurry = false;
      }
      tm += d;
      if (blend) {
        blend.k += d;
        if (blend.k >= BLEND_T) blend = null;
      }
      let jumped = false;
      if (fwd && hurry) {
        const t0 = tm;
        hurryJump();
        jumped = tm !== t0;
      }
      if (pending() && restSpan(tm)) {
        commit();
        const c = K.mod(tm, K.PERIOD);
        if (hurry && (c < 1 || c >= 9)) {
          tm = nextReady(tm);
          jumped = true;
        }
        hurry = false;
        apply();
        resync();
      } else if (jumped) {
        apply();
        resync();
      }
      const e = events();
      if (fwd && e.r !== null && lastEvR !== null && e.r !== lastEvR) mdPluck(1400, 0.4);
      if (fwd && e.s !== null && lastEvS !== null && e.s !== lastEvS) mdPluck(1100, 0.5);
      apply();
      lastEvR = events().r;
      lastEvS = events().s;
    },
    view: { pos: [-0.05, 1.7, 5.0], target: [-0.05, 1.2, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
