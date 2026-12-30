// 163 노트북의 식힘 날개 — 칩의 열이 구리 판 → 납작한 구리 열 관 → 구리 날개 묶음으로 옮겨가고,
// 옆의 납작한 원심 팬이 위·아래 구멍으로 공기를 받아 날개 사이를 지나 노트북 옆 바람 구멍으로 내보낸다.
// 설계표 docs/modern100-sheets/163.md 「업그레이드 결과」 · 식 kit/k163.ts. 소리 없음.
// 좌표: x 오른쪽(바람 구멍 쪽), y 위, z 앞(보는 쪽). 전시대 윗면 y 0.18.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, chrome, copper, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { circlePath, circlePts, extrude, lathe, merge, mesh, rodProfile, shapeFrom, sweep, tubeProfile, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k163';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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

/** 둥근 모서리 사각형 점열(반시계, 겹친 점 없음) */
function rrPts(x0: number, y0: number, x1: number, y1: number, r: number): V2[] {
  const pts: V2[] = [];
  for (const [cx, cy, a0] of [
    [x1 - r, y0 + r, -90],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, 90],
    [x0 + r, y0 + r, 180]
  ] as [number, number, number][]) {
    for (let k = 0; k <= 6; k++) pts.push([cx + r * Math.cos((a0 + 15 * k) * DEG), cy + r * Math.sin((a0 + 15 * k) * DEG)]);
  }
  return pts;
}

/** 위에서 본 모양(X = x, Y = −z)을 y0 ~ y1 판으로. (dx, dz) 만큼 옮긴다 */
function flat(shape: THREE.Shape, y0: number, y1: number, c = 0.004, dx = 0, dz = 0): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, 40);
  g.rotateX(-Math.PI / 2);
  g.translate(dx, (y0 + y1) / 2, dz);
  return g;
}

/** 세계 (x0~x1, z0~z1) 둥근 모서리 판 */
function slab(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, r: number, c = 0.004): THREE.BufferGeometry {
  return flat(shapeFrom(rrPts(x0, -z1, x1, -z0, r)), y0, y1, c);
}

/** 세로 회전체(기둥·나사 머리) */
function post(x: number, z: number, r: number, y0: number, y1: number, c = 0.004, segs = 24): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, y0, y1, c, c), segs);
  g.translate(x, 0, z);
  return g;
}

/** 십자 홈이 있는 납작 나사 머리: 머리와 홈(따로) */
function screw(x: number, z: number, y: number, heads: THREE.BufferGeometry[], slots: THREE.BufferGeometry[]): void {
  heads.push(post(x, z, 0.028, y, y + 0.018, 0.007));
  slots.push(slab(x - 0.018, x + 0.018, z - 0.004, z + 0.004, y + 0.016, y + 0.0195, 0.003, 0));
  slots.push(slab(x - 0.004, x + 0.004, z - 0.018, z + 0.018, y + 0.016, y + 0.0195, 0.003, 0));
}

/** 바람 화살표(오른쪽으로 눕힘) */
function makeWindArrow(name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(0x2f7fd8, 0.7);
  const shaft = named(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 16), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.046, 0.09, 20), m), `${name}Head`);
  shaft.position.y = 0.07;
  head.position.y = 0.185;
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.userData.noAO = true;
    o.castShadow = false;
  });
  setMM(grp, { kind: 'arrow' });
  grp.rotation.z = -Math.PI / 2;
  return grp;
}

export default function buildD163(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.4, 2.1));

  // ───────────── 재질 ─────────────
  const matTray = paint(0xaab4bd, { roughness: 0.55, metalness: 0.35 });
  const matWall = aluminum();
  const matDark = plastic(0x161a1f);
  const matBoard = paint(0x1d5a44, { roughness: 0.55, metalness: 0.05 });
  const matTrace = paint(0x3f8a68, { roughness: 0.5, metalness: 0.2 });
  // 열에 따라 붉게 달아오르는 재질은 복사해서 쓴다
  const hot = <T extends THREE.MeshStandardMaterial>(m: T): T => {
    const c = m.clone() as T;
    c.emissive.set(0xff3a14);
    c.emissiveIntensity = 0;
    return c;
  };
  const matPkg = hot(paint(0x6d7a50, { roughness: 0.6, metalness: 0.05 }));
  const matDie = hot(paint(0x1a2027, { roughness: 0.12, metalness: 0.5 }));
  const matIc = plastic(0x23262b, { roughness: 0.45 });
  const matPlate = hot(copper({ color: 0xa9603a, roughness: 0.45 }));
  const matPipe = copper({ color: 0xd9844f, roughness: 0.26 });
  const matFin = hot(copper({ color: 0xdc9c6c, roughness: 0.34 }));
  const matCase = plastic(0x2b3138, { roughness: 0.42 });
  const matBlade = plastic(0x9fb0bf, { roughness: 0.4 });
  const matHub = plastic(0x3a434d, { roughness: 0.3 });
  const matCut = paint(0xf2c79b, { roughness: 0.6, metalness: 0 });
  const matScrew = steel();
  const matSlot = darkSteel();

  const heads: THREE.BufferGeometry[] = [];
  const slots: THREE.BufferGeometry[] = [];

  // ───────────── 노트북 밑판(낮은 쟁반) ─────────────
  const base = named(new THREE.Group(), 'base');
  g.add(base);
  mesh(slab(-1.35, 1.2, -0.8, 0.8, 0.18, 0.215, 0.12, 0.008), matTray, base);
  // 테두리(뒤·왼쪽·앞)
  mesh(
    merge([
      slab(-1.35, 1.158, -0.8, -0.765, 0.212, 0.3, 0.015, 0.006),
      slab(-1.35, -1.315, -0.77, 0.77, 0.212, 0.3, 0.015, 0.006),
      slab(-1.35, 1.158, 0.765, 0.8, 0.212, 0.245, 0.015, 0.006)
    ]),
    matWall,
    base
  );
  // 팬 아래 공기 구멍(밑판의 긴 홈)
  const grill: THREE.BufferGeometry[] = [];
  for (let k = -3; k <= 3; k++) {
    const half = Math.sqrt(0.23 * 0.23 - (k * 0.062) ** 2);
    grill.push(slab(K.FAN_X - half, K.FAN_X + half, K.FAN_Z + k * 0.062 - 0.014, K.FAN_Z + k * 0.062 + 0.014, 0.213, 0.217, 0.012, 0));
  }
  mesh(merge(grill), matDark, base);
  // 모서리 나사 기둥
  const bosses: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[-1.283, 0.72], [1.04, 0.69], [1.04, -0.69], [-1.283, -0.72]] as V2[]) {
    bosses.push(post(x, z, 0.05, 0.212, 0.25, 0.006));
    screw(x, z, 0.248, heads, slots);
  }
  mesh(merge(bosses), matWall, base);

  // 오른쪽 옆벽: 세로 바람 구멍
  const vent = named(new THREE.Group(), 'vent');
  g.add(vent);
  const wall: THREE.BufferGeometry[] = [
    slab(1.155, 1.2, -0.78, 0.78, 0.212, 0.265, 0.01),
    slab(1.155, 1.2, -0.78, -0.19, 0.262, 0.5, 0.01),
    slab(1.155, 1.2, 0.52, 0.78, 0.262, 0.5, 0.01),
    slab(1.155, 1.2, -0.19, 0.52, 0.45, 0.5, 0.01)
  ];
  for (let k = 1; k < 9; k++) {
    const z = -0.19 + (0.71 * k) / 9;
    wall.push(slab(1.16, 1.195, z - 0.012, z + 0.012, 0.262, 0.452, 0.008, 0.003));
  }
  mesh(merge(wall), matWall, vent);

  // ───────────── 회로 기판 한 토막 ─────────────
  const board = named(new THREE.Group(), 'board');
  g.add(board);
  const boardShape = shapeFrom([
    [-1.25, -0.68], [-0.25, -0.68], [-0.25, 0.34], [0.7, 0.34], [0.7, 0.73], [-1.25, 0.73]
  ]);
  mesh(flat(boardShape, 0.255, 0.28, 0.005), matBoard, board);
  const standoffs: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[-1.17, -0.64], [-1.17, 0.6], [-0.34, 0.6], [0.6, -0.66]] as V2[]) {
    standoffs.push(post(x, z, 0.035, 0.213, 0.257));
    screw(x, z, 0.278, heads, slots);
  }
  mesh(merge(standoffs), matWall, board);
  // 구리 배선 줄
  const traces: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k++) {
    const z = 0.02 + k * 0.03;
    traces.push(slab(-1.16, -0.62 - k * 0.04, z, z + 0.008, 0.279, 0.282, 0.003, 0));
    traces.push(slab(-0.62 - k * 0.04 - 0.008, -0.62 - k * 0.04, -0.2, z + 0.008, 0.279, 0.282, 0.003, 0));
  }
  mesh(merge(traces), matTrace, board);
  // 메모리 칩 · 연결 단자 · 작은 부품
  mesh(merge([slab(-1.12, -0.9, 0.24, 0.5, 0.278, 0.325, 0.012), slab(-0.82, -0.6, 0.24, 0.5, 0.278, 0.325, 0.012), slab(-0.52, -0.33, 0.26, 0.5, 0.278, 0.32, 0.012)]), matIc, board);
  // 칩의 납땜 다리(좌우)와 1번 핀 점
  const icLegs: THREE.BufferGeometry[] = [];
  const dot1: THREE.BufferGeometry[] = [];
  for (const [x0, x1, z0] of [[-1.12, -0.9, 0.24], [-0.82, -0.6, 0.24], [-0.52, -0.33, 0.26]] as [number, number, number][]) {
    for (let k = 0; k < 8; k++) {
      const z = z0 + 0.025 + k * ((0.5 - z0 - 0.05) / 7);
      icLegs.push(slab(x0 - 0.022, x0 + 0.004, z - 0.007, z + 0.007, 0.279, 0.29, 0.002, 0));
      icLegs.push(slab(x1 - 0.004, x1 + 0.022, z - 0.007, z + 0.007, 0.279, 0.29, 0.002, 0));
    }
    dot1.push(post(x0 + 0.03, z0 + 0.035, 0.011, 0.318, 0.327, 0.002, 12));
  }
  mesh(merge(icLegs), matScrew, board);
  mesh(merge(dot1), aluminum(), board);
  mesh(slab(-0.5, -0.32, -0.16, -0.06, 0.278, 0.335, 0.008), plastic(0xd9d3bd), board);
  const capGeo = post(0, 0, 0.018, 0, 0.03, 0.005, 16);
  const caps: V2[] = [];
  for (let k = 0; k < 9; k++) caps.push([-1.12 + k * 0.095, 0.62]);
  for (let k = 0; k < 6; k++) caps.push([-1.17, -0.52 + k * 0.075]);
  for (let k = 0; k < 5; k++) caps.push([-0.34, -0.62 + k * 0.001 + (k > 2 ? 0.32 + (k - 3) * 0.075 : k * 0.075)]);
  const capInst = new THREE.InstancedMesh(capGeo, aluminum(), caps.length);
  capInst.name = 'caps';
  const mtx = new THREE.Matrix4();
  caps.forEach(([x, z], i) => capInst.setMatrixAt(i, mtx.makeTranslation(x, 0.278, z)));
  capInst.castShadow = true;
  board.add(capInst);

  // ───────────── 칩 ─────────────
  const chip = named(new THREE.Group(), 'chip');
  g.add(chip);
  mesh(slab(K.CHIP_X - 0.23, K.CHIP_X + 0.23, K.CHIP_Z - 0.21, K.CHIP_Z + 0.21, 0.278, 0.32, 0.02, 0.006), matPkg, chip);
  mesh(slab(K.CHIP_X - 0.11, K.CHIP_X + 0.11, K.CHIP_Z - 0.11, K.CHIP_Z + 0.11, 0.318, 0.35, 0.008), matDie, chip);
  const smd: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    for (const x of [K.CHIP_X - 0.2, K.CHIP_X + 0.2]) {
      const z = K.CHIP_Z - 0.14 + k * 0.056;
      smd.push(slab(x - 0.012, x + 0.012, z - 0.018, z + 0.018, 0.319, 0.335, 0.004, 0.002));
    }
  }
  mesh(merge(smd), matScrew, chip);

  // ───────────── 칩 위 구리 판과 누름 팔 ─────────────
  const plate = named(new THREE.Group(), 'spreader');
  g.add(plate);
  const plateFull = named(mesh(slab(K.CHIP_X - 0.155, K.CHIP_X + 0.155, K.CHIP_Z - 0.155, K.CHIP_Z + 0.155, 0.35, 0.411, 0.035, 0.01), matPlate, plate), 'plateFull');
  // 속 보기: 앞쪽 절반을 떼어 낸 구리 판(잘린 면은 살구색)
  const plateCut = named(new THREE.Group(), 'plateCut');
  plate.add(plateCut);
  mesh(slab(K.CHIP_X - 0.155, K.CHIP_X + 0.155, K.CHIP_Z - 0.155, K.CHIP_Z, 0.35, 0.411, 0.012, 0.004), matPlate, plateCut);
  mesh(slab(K.CHIP_X - 0.152, K.CHIP_X + 0.152, K.CHIP_Z - 0.002, K.CHIP_Z + 0.002, 0.353, 0.408, 0.001, 0), matCut, plateCut);
  const front = named(new THREE.Group(), 'spreaderFront');
  plate.add(front);
  const arms: THREE.BufferGeometry[] = [];
  const legs: THREE.BufferGeometry[] = [];
  const armsF: THREE.BufferGeometry[] = [];
  const legsF: THREE.BufferGeometry[] = [];
  const headsF: THREE.BufferGeometry[] = [];
  const slotsF: THREE.BufferGeometry[] = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as V2[]) {
    const x0 = K.CHIP_X + sx * 0.11;
    const z0 = K.CHIP_Z + sz * 0.11;
    const x1 = K.CHIP_X + sx * 0.3;
    const z1 = K.CHIP_Z + sz * 0.23;
    const ang = Math.atan2(-(z1 - z0), x1 - x0);
    const len = Math.hypot(x1 - x0, z1 - z0);
    const a = flat(shapeFrom(rrPts(-0.03, -0.035, len + 0.04, 0.035, 0.03)), 0.358, 0.372, 0.003);
    a.rotateY(ang);
    a.translate(x0, 0, z0);
    (sz < 0 ? arms : armsF).push(a);
    (sz < 0 ? legs : legsF).push(post(x1, z1, 0.03, 0.278, 0.36));
    screw(x1, z1, 0.37, sz < 0 ? heads : headsF, sz < 0 ? slots : slotsF);
  }
  mesh(merge(arms), matScrew, plate);
  mesh(merge(legs), matSlot, plate);
  mesh(merge(armsF), matScrew, front);
  mesh(merge(legsF), matSlot, front);
  mesh(merge(headsF), matScrew, front);
  mesh(merge(slotsF), matSlot, front);

  // ───────────── 납작한 구리 열 관 ─────────────
  const pipeG = named(new THREE.Group(), 'pipeG');
  g.add(pipeG);
  const line = K.pipeLine(K.CHIP_X - 0.14, K.FIN_Z1 + 0.04, 20);
  const pts = line.map(([x, z]) => v3(x, K.PIPE_Y - 0.001, z));
  const ns = pts.map((_, i) => {
    const t = pts[Math.min(pts.length - 1, i + 1)]!.clone().sub(pts[Math.max(0, i - 1)]!).normalize();
    return v3(0, 1, 0).cross(t).normalize();
  });
  const bs = pts.map(() => v3(0, 1, 0));
  const hw = K.PIPE_W / 2;
  const hh = K.PIPE_H / 2;
  const section: V2[] = [];
  for (let k = 0; k <= 10; k++) section.push([hw - hh + hh * Math.cos((-90 + 18 * k) * DEG), hh * Math.sin((-90 + 18 * k) * DEG)]);
  for (let k = 0; k <= 10; k++) section.push([-(hw - hh) + hh * Math.cos((90 + 18 * k) * DEG), hh * Math.sin((90 + 18 * k) * DEG)]);
  const pipe = named(mesh(sweep(pts, ns, bs, section, false), matPipe), 'pipe');
  pipeG.add(pipe);
  // 양 끝은 눌러 막은 둥근 마감(열 관은 속을 밀봉한 관)
  const endA = new THREE.SphereGeometry(1, 24, 16);
  endA.scale(0.032, hh * 0.96, hw * 0.96);
  endA.translate(K.CHIP_X - 0.14, K.PIPE_Y - 0.001, K.CHIP_Z);
  const endB = new THREE.SphereGeometry(1, 24, 16);
  endB.scale(hw * 0.96, hh * 0.96, 0.032);
  endB.translate(K.PIPE_X, K.PIPE_Y - 0.001, K.FIN_Z1 + 0.04);
  mesh(merge([endA, endB]), matPipe, pipeG);

  // ───────────── 구리 날개 묶음 ─────────────
  const finGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < K.FIN_N; k++) {
    const z = K.finZ(k);
    const f = extrude(shapeFrom(rrPts(K.FIN_X0, K.FIN_Y0, K.FIN_X1, K.FIN_Y1, 0.012)), K.FIN_T, 0.0012, 6);
    f.translate(0, 0, z);
    finGeos.push(f);
  }
  const fins = named(mesh(merge(finGeos), matFin), 'fins');
  g.add(fins);
  // 날개 밑 받침 판과 발
  const finFoot = named(new THREE.Group(), 'finFoot');
  g.add(finFoot);
  mesh(
    merge([
      slab(K.FIN_X0 + 0.02, K.FIN_X1 - 0.02, K.FIN_Z0 - 0.02, K.FIN_Z1 + 0.02, 0.238, 0.252, 0.008, 0.003),
      slab(K.FIN_X0 + 0.04, K.FIN_X1 - 0.04, K.FIN_Z0 - 0.015, K.FIN_Z0 + 0.04, 0.213, 0.24, 0.006, 0.002),
      slab(K.FIN_X0 + 0.04, K.FIN_X1 - 0.04, K.FIN_Z1 - 0.04, K.FIN_Z1 + 0.015, 0.213, 0.24, 0.006, 0.002)
    ]),
    matSlot,
    finFoot
  );

  // ───────────── 원심 팬: 달팽이 덮개 ─────────────
  const inner: V2[] = [[K.OUT_X, K.OUT_Y_HI], [K.R_TONGUE * Math.cos(K.TONGUE_DEG * DEG) + 0.02, K.OUT_Y_HI]];
  for (let a = K.TONGUE_DEG; a <= K.END_DEG; a += 5) inner.push([K.scrollR(a) * Math.cos(a * DEG), K.scrollR(a) * Math.sin(a * DEG)]);
  inner.push([K.OUT_X, K.OUT_Y_LO]);
  const WT = 0.022;
  const outer: V2[] = inner.map((p, i) => {
    const a = inner[Math.max(0, i - 1)]!;
    const b = inner[Math.min(inner.length - 1, i + 1)]!;
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    // 진행 방향(반시계)의 오른쪽 = 바깥
    return [p[0] + (ty / l) * WT, p[1] - (tx / l) * WT];
  });
  outer[0] = [K.OUT_X, K.OUT_Y_HI + WT];
  outer[outer.length - 1] = [K.OUT_X, K.OUT_Y_LO - WT];
  const wallShape = (): THREE.Shape => shapeFrom([...inner, ...[...outer].reverse()]);
  const coverShape = (holeR: number): THREE.Shape => {
    const s = shapeFrom(outer);
    s.holes.push(circlePath(0, 0, holeR));
    return s;
  };
  const casing = named(new THREE.Group(), 'casing');
  g.add(casing);
  mesh(flat(coverShape(0.21), 0.26, 0.272, 0.003, K.FAN_X, K.FAN_Z), matCase, casing);
  mesh(flat(wallShape(), 0.27, 0.411, 0.003, K.FAN_X, K.FAN_Z), matCase, casing);
  // 밑 구멍을 가로지르는 살 3개(축 받침)
  const spokes: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const s = slab(0, 0.215, -0.012, 0.012, 0.261, 0.271, 0.004, 0.001);
    s.rotateY((30 + 120 * k) * DEG);
    s.translate(K.FAN_X, 0, K.FAN_Z);
    spokes.push(s);
  }
  spokes.push(post(K.FAN_X, K.FAN_Z, 0.06, 0.261, 0.284));
  mesh(merge(spokes), matCase, casing);
  // 고정 귀 3개
  const ears: THREE.BufferGeometry[] = [];
  const feet: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[K.FAN_X - 0.32, K.FAN_Z - 0.31],[K.FAN_X - 0.34, K.FAN_Z + 0.35], [K.FAN_X + 0.38, K.FAN_Z + 0.5]] as V2[]) {
    ears.push(flat(shapeFrom(circlePts(0.055, 28)), 0.262, 0.29, 0.005, x, z));
    feet.push(post(x, z, 0.03, 0.213, 0.265));
    screw(x, z, 0.288, heads, slots);
  }
  mesh(merge(ears), matCase, casing);
  mesh(merge(feet), matSlot, casing);
  // 윗덮개(겉모습 단계) · 잘린 면(속 보기)
  const cover = named(mesh(flat(coverShape(0.255), 0.411, 0.425, 0.004, K.FAN_X, K.FAN_Z), matCase), 'fanCover');
  g.add(cover);
  const cut = named(mesh(flat(wallShape(), 0.41, 0.413, 0, K.FAN_X, K.FAN_Z), matCut), 'fanCut');
  g.add(cut);
  // 팬 전선
  const cable = named(
    mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([v3(K.FAN_X - 0.38, 0.33, K.FAN_Z - 0.12), v3(-0.22, 0.34, -0.11), v3(-0.3, 0.33, -0.11), v3(-0.36, 0.31, -0.11)]),
        32,
        0.012,
        10
      ),
      rubber()
    ),
    'cable'
  );
  g.add(cable);

  // ───────────── 팬 날개 바퀴(반시계) ─────────────
  const fanG = named(new THREE.Group(), 'fanG');
  fanG.position.set(K.FAN_X, 0, K.FAN_Z);
  const bladeGeos: THREE.BufferGeometry[] = [];
  const BT = 0.009;
  const one: V2[] = [];
  const two: V2[] = [];
  for (let i = 0; i <= 8; i++) {
    const k = i / 8;
    const r = K.BLADE_R0 - 0.005 + (K.BLADE_R1 - K.BLADE_R0 + 0.005) * k;
    const a = K.BLADE_SWEEP * DEG * k ** 1.3;
    const da = BT / 2 / r;
    one.push([r * Math.cos(a - da), r * Math.sin(a - da)]);
    two.push([r * Math.cos(a + da), r * Math.sin(a + da)]);
  }
  const bladeOutline = shapeFrom([...one, ...two.reverse()]);
  for (let k = 0; k < K.BLADES; k++) {
    const b = flat(bladeOutline, 0.292, 0.388, 0.0015);
    b.rotateY((k * 2 * Math.PI) / K.BLADES);
    bladeGeos.push(b);
  }
  // 날개 뿌리를 잇는 원판
  bladeGeos.push(lathe(rodProfile(0.168, 0.288, 0.302, 0.004, 0.004), 48));
  const fan = named(mesh(merge(bladeGeos), matBlade), 'fan');
  fanG.add(fan);
  mesh(
    lathe(
      [
        [0, 0.3],
        [0.128, 0.3],
        [0.128, 0.372],
        [0.112, 0.392],
        [0, 0.392]
      ],
      48
    ),
    matHub,
    fanG
  );
  const ring = lathe(tubeProfile(0.055, 0.092, 0.39, 0.396, 0.002), 48);
  mesh(ring, chrome({ roughness: 0.3 }), fanG);
  mesh(post(0, 0, 0.022, 0.39, 0.399, 0.003), matScrew, fanG);
  mesh(post(0.074, 0, 0.012, 0.395, 0.399, 0.001, 16), matDark, fanG); // 도는 것이 보이는 점
  mesh(post(0, 0, 0.02, 0.278, 0.302, 0.002, 16), matScrew, fanG); //     회전축: 살 가운데의 축 받침 속으로 들어간다
  setMM(fanG, { kind: 'wheel', axis: 'y' });
  g.add(fanG);

  mesh(merge(heads), matScrew, g).name = 'screwHeads';
  mesh(merge(slots), matSlot, g).name = 'screwSlots';

  // ───────────── 흐름: 열 점 · 날개로 퍼지는 열 · 공기 점 ─────────────
  const flowDots = (name: string, r: number, n: number, mat: THREE.Material): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 12, 10), mat, n);
    im.name = name;
    im.userData.noAO = true;
    im.castShadow = false;
    im.frustumCulled = false;
    setMM(im, { kind: 'flow' });
    g.add(im);
    return im;
  };
  const heat = flowDots('heatDots', 0.024, K.HEAT_N, glow(0xe0261c, 0.6));
  const spreadZ = [2, 6, 10, 14, 18, 21].map((k) => K.finZ(k));
  const spread = flowDots('finHeat', 0.012, spreadZ.length * 2, glow(0xe0261c, 0.6));
  const airMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0 });
  const nAir = K.AIR_PATHS.length * K.AIR_PER_PATH;
  const air = flowDots('airDots', 0.013, nAir, airMat);
  const cool = new THREE.Color(0x2f8fe8);
  const warm = new THREE.Color(0xff8a1e);
  for (let i = 0; i < nAir; i++) air.setColorAt(i, cool);

  // ───────────── 바람 화살표 2 ─────────────
  const wind0 = makeWindArrow('windArrow0');
  wind0.position.set(1.25, 0.34, 0.03);
  const wind1 = makeWindArrow('windArrow1');
  wind1.position.set(1.25, 0.34, 0.33);
  g.add(wind0, wind1);

  // ───────────── 지시선 끝 ─────────────
  const tBase = addTip('t_base', g, -0.85, 0.217, 0.765);
  const tChip = addTip('t_chip', g, K.CHIP_X - 0.19, 0.32, K.CHIP_Z + 0.18);
  const tWind = addTip('t_wind', g, 1.36, 0.385, 0.33);
  const tDie = addTip('t_die', g, K.CHIP_X - 0.04, 0.35, K.CHIP_Z + 0.095);
  const tPipe = addTip('t_pipe', g, -0.25, K.PIPE_Y + hh, K.CHIP_Z);
  const tDot = addTip('t_dot', g, 0, K.PIPE_Y + hh + 0.016, K.CHIP_Z);
  const tFin = addTip('t_fin', g, 1.02, K.FIN_Y1, K.finZ(20));
  const tFan = addTip('t_fan', g, K.FAN_X, 0.4, K.FAN_Z);

  // ───────────── 이름표 ─────────────
  const TAGS: { st: number; text: string; target: THREE.Object3D; k: number; x: number; y: number; z: number }[] = [
    { st: 0, text: '밑판', target: tBase, k: 0.62, x: -1.08, y: 0.32, z: 1.02 },
    { st: 0, text: '칩', target: tChip, k: 0.62, x: -1.25, y: 0.74, z: -0.35 },
    { st: 0, text: '바람', target: tWind, k: 0.62, x: 1.3, y: 0.42, z: 0.95 },
    { st: 1, text: '히트파이프', target: tPipe, k: 0.46, x: -0.27, y: 0.74, z: -0.62 },
    { st: 1, text: '열(점)', target: tDot, k: 0.46, x: 0.34, y: 0.76, z: -0.56 },
    { st: 1, text: '날개', target: tFin, k: 0.46, x: 0.8, y: 0.5, z: 0.8 },
    { st: 1, text: '칩', target: tDie, k: 0.46, x: -0.92, y: 0.66, z: 0.22 },
    { st: 2, text: '팬', target: tFan, k: 0.46, x: 0.34, y: 0.8, z: -0.3 },
    { st: 2, text: '날개', target: tFin, k: 0.46, x: 1.15, y: 0.6, z: 0.6 },
    { st: 2, text: '히트파이프', target: tPipe, k: 0.46, x: -0.1, y: 0.62, z: -0.52 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const one3 = v3(1, 1, 1);
  const quat = new THREE.Quaternion();
  const pos = v3(0, 0, 0);

  let dotShown = false;
  const apply = (): void => {
    fanG.rotation.y = K.fanAngle(tm) * DEG;
    let best = 9;
    dotShown = false;
    for (let i = 0; i < K.HEAT_N; i++) {
      const d0 = K.heatPos(tm, i);
      const s = d0.on ? 1 : 0;
      pos.set(d0.x, K.PIPE_Y + hh + 0.012, d0.z);
      heat.setMatrixAt(i, mtx.compose(pos, quat, one3.set(s, s, s)));
      // 지시선은 곧은 부분을 지나는 점 하나를 따라간다
      const d = d0.x - -0.2;
      if (d0.on && d0.z < K.CHIP_Z + 0.001 && d >= 0 && d < best) {
        best = d;
        dotShown = true;
        tDot.position.set(d0.x, K.PIPE_Y + hh + 0.024, d0.z);
      }
    }
    heat.instanceMatrix.needsUpdate = true;
    // 열 관에서 날개로: 열이 닿은 날개에서만 관 옆 가장자리 → 날개 바깥 끝으로 퍼진다
    for (let i = 0; i < spreadZ.length * 2; i++) {
      const u = K.mod(tm * 0.5 + (i % 2) * 0.5 + Math.floor(i / 2) * 0.17, 1);
      const x0 = K.PIPE_X + hw - 0.01;
      const z = spreadZ[Math.floor(i / 2)]!;
      const s = K.heatAt(tm, K.finS(z)) ? 1.15 - 0.75 * u : 0;
      pos.set(x0 + (K.FIN_X1 - 0.008 - x0) * u, K.FIN_Y1 + 0.006, z);
      spread.setMatrixAt(i, mtx.compose(pos, quat, one3.set(s, s, s)));
    }
    // 달아오름: 칩 → 구리 판 → 날개
    const ch = K.chipHeat(tm);
    matDie.emissiveIntensity = 1.3 * ch;
    matPkg.emissiveIntensity = 0.45 * ch;
    matPlate.emissiveIntensity = 0.3 * ch;
    matFin.emissiveIntensity = 0.22 * K.finWarmth(tm);
    const wind = 0.55 + (0.45 * (K.fanSpeed(tm) - K.FAN_SLOW)) / (K.FAN_FAST - K.FAN_SLOW);
    wind0.scale.set(wind, wind, wind);
    wind1.scale.set(wind, wind, wind);
    spread.instanceMatrix.needsUpdate = true;
    for (let p = 0; p < K.AIR_PATHS.length; p++) {
      for (let i = 0; i < K.AIR_PER_PATH; i++) {
        const a = K.airPos(tm, p, i);
        const n = p * K.AIR_PER_PATH + i;
        pos.set(a.x, a.y, a.z);
        air.setMatrixAt(n, mtx.compose(pos, quat, one3.set(a.fade, a.fade, a.fade)));
        air.setColorAt(n, a.warm ? warm : cool);
      }
    }
    air.instanceMatrix.needsUpdate = true;
    if (air.instanceColor) air.instanceColor.needsUpdate = true;
    cover.visible = stage === 0;
    cut.visible = stage !== 0;
    plateFull.visible = stage !== 1;
    front.visible = stage !== 1;
    plateCut.visible = stage === 1;
    // 열 점이 없을 때는 「열(점)」 이름표를 숨긴다
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage && (TAGS[i]!.text !== '열(점)' || dotShown);
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const fast = K.fanSpeed(tm) > (K.FAN_SLOW + K.FAN_FAST) / 2;
    out.push({ label: '칩', value: K.chipOn(tm) ? '일하며 뜨거워져요' : '쉬고 있어요' });
    out.push({ label: '팬', value: fast ? '빠르게 돌아요' : '천천히 돌아요' });
    out.push({ label: '날개', value: '23장' });
    const principle = [
      '칩의 열이 파이프를 따라 날개 쪽으로 옮겨가요.',
      '여러 장의 날개가 열을 식히는 면적을 넓혀요.',
      '팬 바람이 날개 사이를 지나며 열을 옆으로 내보내요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '파란 점은 팬이 위아래 구멍으로 받은 공기, 주황 점은 열을 받은 공기, 빨간 점은 열이에요.' });
    out.push({ label: '메모', value: '칩이 일하면 열이 생기고 팬이 빨라져요. 쉬면 팬이 다시 느려져요.' });
    out.push({ label: '메모', value: '팬은 실제보다 훨씬 느리게 돌려요. 속 보기에서는 팬 윗덮개와 구리 판 앞쪽을 떼었어요.' });
    out.push({ label: '메모', value: '관 안의 증발·응축은 생략하고 관 위를 이동하는 점으로 줄였어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '칩의 열이 파이프를 따라 날개 쪽으로 옮겨가요.', view: { pos: [-0.06, 2.95, 2.42], target: [0.06, 0.3, 0.05] } },
      { id: 'pipe', label: '속 보기', hint: '빨간 점은 칩의 열이 관을 따라 이동하는 모습이에요.', view: { pos: [0.1, 2.76, 1.82], target: [0.11, 0.36, -0.05] } },
      { id: 'fan', label: '팬과 날개', hint: '팬 바람이 날개 사이를 지나며 열을 옆으로 내보내요.', view: { pos: [0.5, 1.9, 1.2], target: [0.6, 0.36, 0.08] } }
    ],
    setStage,
    controls: [],
    presets: [],
    notes,
    update(_dt: number, _speed: number): void {
      tm += _dt * _speed;
      apply();
    },
    view: { pos: [-0.06, 2.95, 2.42], target: [0.06, 0.3, 0.05] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
