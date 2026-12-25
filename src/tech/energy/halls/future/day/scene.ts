// ★ 마을의 하루 전기 맞추기 — 모형과 전용 장면(산골 마을). 땅 10칸 = 다섯 줄 × 앞뒤 두 칸. 두 칸짜리(수력·원자력·양수)는 한 줄을 앞뒤로 다 쓴다.
// 발전소 → 줄마다 두 가닥 전선 → 앞쪽 큰 전선 → 마을 집 열 채. 켜지는 집 수 = 마을에 닿은 전기 ÷ 쓸 전기.
// 양수 발전소: 남을 때 점이 마을 쪽 전선에서 펌프로 들어가고 물이 올라간다. 모자랄 때 물이 내려오고 점이 마을로 나간다.
// 되풀이 물체는 종류·재질마다 InstancedMesh 하나. 뒤 판에 네 칸 막대(쓸 전기 옆에 만든 전기를 쌓아 올림).

import * as THREE from 'three';
import { type Ctx, Board, TagBag, canvasTex, clamp01, ease, C_COLOR } from '../common';
import { DAY, STATIONS, fill } from '../data';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { FlowDots, LampSet, PROBES, Puffs, type Pt, boxG, cylG, houseG, mergeGeos, pairG, rodG, shift } from '../kit';
import { bladeG, genG, pvMat } from '../power';
import { COST, KINDS, MAX, type Kind, type Mix, type SlotRow, empty, num } from './sim';

type G = THREE.BufferGeometry;
const L = STATIONS['future-pumped'].labels;

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 110);
const COLS = 5;
const DX = 1.45;
const ZB = -1.45;
const BUS = 0.86;
const VZ = 1.42;
const WY = 0.07;
const OFF: Pt = [0.022, 0, 0.022];
const HOUSES = 10;

export const KIND_COLOR: Record<Kind, number> = { solar: 0xffc93a, wind: 0x8fd6ee, hydro: 0x4a90e2, geo: 0xe0714e, fire: 0x9a7565, nuclear: 0xb692e6, pumped: 0x35d0c4 };

type Part = { geos: G[]; mat: THREE.Material };

// ───────── 모형(앞 칸 가운데 원점, 두 칸짜리의 뒤 칸은 z = ZB) ─────────

const pipeG = (p: Pt[], r: number): G[] => p.slice(1).map((q, i) => rodG(p[i]!, q, r, 14));
/** 양수 발전소의 물길(윗 못 → 아랫 못) */
const PUMP_PATH: Pt[] = [
  [0, 1.06, ZB + 0.3],
  [0, 1.02, ZB + 0.48],
  [0, 0.26, -0.26],
  [0, 0.13, 0.02],
  [0, 0.13, 0.24]
];
const POND_Y = 1.0;
const POND_H = 0.26;
const HYDRO_PATH: Pt[] = [
  [-0.2, 0.42, ZB + 0.3],
  [-0.2, 0.2, -0.42],
  [-0.2, 0.1, -0.1],
  [-0.2, 0.08, 0.5]
];

export function pumpedParts(c: Ctx): Part[] {
  const M = c.M;
  const gen = genG(0.32, 0.24, -0.2, 0.13, 0.02);
  const hill = [cylG(0.44, 1.0, 'y', 0, 0.5, ZB, 9, 0.68), cylG(0.24, 0.55, 'y', -0.42, 0.27, ZB + 0.1, 8, 0.42), cylG(0.2, 0.42, 'y', 0.44, 0.2, ZB + 0.12, 8, 0.36)];
  return [
    { geos: hill, mat: M.grass },
    { geos: [cylG(0.43, 0.04, 'y', 0, POND_Y, ZB, 30), boxG(1.0, 0.03, 0.46, 0, 0.03, 0.32)], mat: M.stone },
    { geos: [new THREE.CylinderGeometry(0.42, 0.42, POND_H, 32, 1, true).translate(0, POND_Y + POND_H / 2, ZB), boxG(0.98, 0.2, 0.012, 0, 0.14, 0.54), boxG(0.012, 0.2, 0.44, -0.49, 0.14, 0.32), boxG(0.012, 0.2, 0.44, 0.49, 0.14, 0.32), boxG(0.98, 0.2, 0.012, 0, 0.14, 0.1), ...pipeG(PUMP_PATH, 0.055)], mat: M.glass },
    { geos: [...gen.iron, cylG(0.14, 0.18, 'x', 0.02, 0.24, -0.2, 26)], mat: M.iron },
    { geos: gen.copper, mat: M.copper }
  ];
}

function partsOf(c: Ctx, k: Kind): Part[] {
  const M = c.M;
  if (k === 'pumped') return pumpedParts(c);
  if (k === 'solar') {
    const p = boxG(0.92, 0.03, 0.66, 0, 0, 0);
    p.rotateX(0.62);
    p.translate(0, 0.36, 0);
    return [{ geos: [p], mat: pvMat(c) }, { geos: [-0.32, 0.32].flatMap((x) => [rodG([x, 0, -0.18], [x, 0.48, -0.18], 0.018, 8), rodG([x, 0, 0.2], [x, 0.2, 0.2], 0.018, 8)]), mat: M.steel }];
  }
  if (k === 'wind') return [{ geos: [cylG(0.026, 1.25, 'y', 0, 0.625, 0, 16, 0.05), boxG(0.09, 0.09, 0.22, 0, 1.28, 0.02)], mat: M.white }];
  if (k === 'geo')
    return [
      { geos: [boxG(0.95, 0.04, 0.8, 0, 0.02, 0)], mat: M.heat },
      { geos: [boxG(0.38, 0.32, 0.42, 0.22, 0.2, -0.05)], mat: M.wall },
      { geos: [cylG(0.045, 0.42, 'y', -0.28, 0.23, 0, 16), rodG([-0.28, 0.36, 0], [0.05, 0.3, 0], 0.03, 12), cylG(0.075, 0.03, 'y', -0.28, 0.45, 0, 18)], mat: M.steel }
    ];
  if (k === 'fire')
    return [
      { geos: [boxG(0.6, 0.42, 0.5, -0.12, 0.21, -0.05), cylG(0.065, 1.05, 'y', 0.32, 0.52, -0.12, 20, 0.1)], mat: M.brick },
      { geos: [[-0.3, 0.38], [-0.12, 0.42], [-0.2, 0.32], [0.02, 0.36]].map(([x, z]) => new THREE.IcosahedronGeometry(0.09, 0).translate(x!, 0.06, z!)), mat: M.coal },
      { geos: [boxG(0.64, 0.03, 0.54, -0.12, 0.435, -0.05)], mat: M.roof }
    ];
  if (k === 'hydro') {
    const sh = new THREE.Shape();
    sh.moveTo(-0.05, 0);
    sh.lineTo(0.2, 0);
    sh.lineTo(0.02, 0.72);
    sh.lineTo(-0.05, 0.72);
    sh.closePath();
    const dam = new THREE.ExtrudeGeometry(sh, { depth: 1.2, bevelEnabled: false });
    dam.rotateY(-Math.PI / 2);
    dam.translate(0.6, 0, -0.72);
    const gen = genG(0.24, 0.2, -0.05, 0.12, 0.02);
    return [
      { geos: [dam], mat: M.stone },
      { geos: [boxG(1.18, 0.58, 1.12, 0, 0.29, ZB + 0.12), boxG(0.62, 0.04, 0.72, -0.2, 0.03, 0.2)], mat: M.water },
      { geos: [boxG(0.05, 0.66, 1.16, -0.61, 0.33, ZB + 0.12), boxG(0.05, 0.66, 1.16, 0.61, 0.33, ZB + 0.12), boxG(1.27, 0.66, 0.05, 0, 0.33, ZB - 0.45)], mat: M.grass },
      { geos: [...gen.iron, cylG(0.13, 0.16, 'x', -0.12, 0.2, -0.05, 24)], mat: M.iron },
      { geos: gen.copper, mat: M.copper }
    ];
  }
  // 원자력: 둥근 지붕 건물(원자로) → 증기 관 → 터빈·발전기 건물
  const dome = new THREE.SphereGeometry(0.4, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.translate(0, 0.62, ZB);
  const gen = genG(0.24, 0.24, 0.02, 0.15, 0.02);
  return [
    { geos: [cylG(0.4, 0.62, 'y', 0, 0.31, ZB, 34), dome], mat: M.white },
    { geos: [boxG(0.5, 0.42, 0.5, -0.22, 0.21, -0.1)], mat: M.wall },
    { geos: [...pipeG([[-0.12, 0.5, ZB + 0.36], [-0.12, 0.5, -0.5], [-0.12, 0.34, -0.33]], 0.045), boxG(0.54, 0.03, 0.54, -0.22, 0.435, -0.1)], mat: M.steel },
    { geos: gen.iron, mat: M.iron },
    { geos: gen.copper, mat: M.copper }
  ];
}

const DUM = new THREE.Object3D();

/** 한 종류의 모형 여러 채(재질마다 그리기 호출 하나) */
class Inst {
  readonly meshes: THREE.InstancedMesh[];
  constructor(parts: Part[], private n: number, shadow: boolean) {
    this.meshes = parts.map((p) => {
      const m = new THREE.InstancedMesh(mergeGeos(p.geos), p.mat, n);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = shadow && !(p.mat as THREE.MeshStandardMaterial).transparent;
      return m;
    });
  }
  place(at: Pt[], rot = 0): void {
    for (const m of this.meshes) {
      m.count = Math.min(this.n, at.length);
      m.visible = at.length > 0;
      at.forEach((p, i) => {
        DUM.position.set(...p);
        DUM.rotation.set(0, 0, rot ? rot + i * 0.7 : 0);
        DUM.scale.setScalar(1);
        DUM.updateMatrix();
        m.setMatrixAt(i, DUM.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
  }
}

/** 두 못의 물과 물길을 오가는 점(양수 발전소 하나) */
export class Pump {
  readonly group = new THREE.Group();
  private up: THREE.Mesh;
  private down: THREE.Mesh;
  readonly rise: FlowDots;
  readonly fall: FlowDots;
  private k = 0;
  constructor(c: Ctx) {
    this.up = new THREE.Mesh(cylG(0.4, 1, 'y', 0, 0.5, 0, 30), c.M.water);
    this.up.position.set(0, POND_Y + 0.02, ZB);
    this.down = new THREE.Mesh(boxG(0.95, 1, 0.42, 0, 0.5, 0), c.M.water);
    this.down.position.set(0, 0.045, 0.32);
    this.rise = new FlowDots([...PUMP_PATH].reverse(), 16, 0.032, c.M.drop);
    this.fall = new FlowDots(PUMP_PATH, 16, 0.032, c.M.drop);
    this.group.add(this.up, this.down, this.rise.mesh, this.fall.mesh);
  }
  /** level 0~1 = 윗 못, dir 1 올림 · −1 내림 · 0 쉼 */
  update(dt: number, level: number, dir: number): void {
    this.k = ease(this.k, level, dt, 3);
    this.up.scale.y = Math.max(0.002, this.k * (POND_H - 0.05));
    this.up.visible = this.k > 0.01;
    this.down.scale.y = 0.03 + (1 - this.k) * 0.12;
    this.rise.update(dt, dir > 0 ? 0.6 : 0);
    this.fall.update(dt, dir < 0 ? 0.7 : 0);
  }
}

// ───────── 자리 나누기 ─────────

export interface Spot {
  kind: Kind;
  col: number;
  /** 0 앞 · 1 뒤(두 칸짜리는 0) */
  row: number;
}

/** 두 칸짜리를 왼쪽 줄부터 놓고, 한 칸짜리가 나머지 칸을 앞에서부터 채운다 */
export function layout(m: Mix): Spot[] {
  const out: Spot[] = [];
  let col = 0;
  for (const k of ['pumped', 'hydro', 'nuclear'] as Kind[]) for (let i = 0; i < m[k]; i++) out.push({ kind: k, col: col++, row: 0 });
  const free: [number, number][] = [];
  for (let r = 0; r < 2; r++) for (let q = col; q < COLS; q++) free.push([q, r]);
  for (const k of KINDS) if (COST[k] === 1) for (let i = 0; i < m[k]; i++) {
    const f = free.shift();
    if (f) out.push({ kind: k, col: f[0], row: f[1] });
  }
  return out;
}

const cx = (col: number): number => (col - (COLS - 1) / 2) * DX;
const rz = (row: number): number => (row ? ZB : 0);

// ───────── 장면 ─────────

export interface DayView {
  mix: Mix;
  /** 0 아침 · 1 낮 · 2 저녁 · 3 밤 */
  slot: number;
  cloudy: boolean;
  windy: boolean;
  /** 발전소와 마을이 돌고 있나 */
  run: boolean;
  /** 종류마다 지금 만드나 */
  makes: (k: Kind) => boolean;
  /** 양수: 1 모음 · −1 내보냄 · 0 쉼 */
  dir: number;
  /** 윗 못 0~1 */
  pond: number;
  /** 켜진 집 수 0~10 */
  lit: number;
}

export interface BoardView {
  stage: number;
  title: string;
  rows: SlotRow[] | null;
  /** 몇 칸까지 보여 주나 */
  upTo: number;
  now: number;
  /** 1단계: 넣은 전기·돌려받은 전기 */
  inp: number;
  out: number;
}

export interface DayScene {
  group: THREE.Group;
  update(dt: number, t: number, v: DayView): void;
  show(b: BoardView): void;
}

export function buildDayScene(c: Ctx): DayScene {
  const M = c.M;
  const g = new THREE.Group();
  g.name = 'future:dayScene';
  g.position.copy(ORIGIN);
  g.visible = false;
  const skyT = canvasTex(16, 256, (q) => {
    const gr = q.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#7fbfe8');
    gr.addColorStop(0.42, '#bfe2f5');
    gr.addColorStop(0.52, '#e9f5fb');
    gr.addColorStop(1, '#e9f5fb');
    q.fillStyle = gr;
    q.fillRect(0, 0, 16, 256);
  });
  const skyM = new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, toneMapped: false, fog: false });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 20), skyM));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(19.9, 48).rotateX(-Math.PI / 2), M.grass);
  ground.receiveShadow = true;
  g.add(ground);
  const hills: G[] = [];
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + 0.1 + (i / 8) * (Math.PI - 0.2);
    const h = new THREE.SphereGeometry(3 + (i % 3) * 0.7, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    h.scale(1.3, 0.42 + (i % 2) * 0.12, 0.8);
    h.translate(Math.cos(a) * 15.5, -0.05, Math.sin(a) * 14.5);
    hills.push(h);
  }
  g.add(new THREE.Mesh(mergeGeos(hills), c.P.get('nw:hill', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x6f9c5a : 0x5a8049, roughness: 1 }))));
  const hemi = new THREE.HemisphereLight(0xffffff, 0x9fb48a, c.bright ? 1.7 : 1.25);
  const key = new THREE.DirectionalLight(0xfff0d0, 2.2);
  key.target.position.set(0, 0.3, -0.3);
  if (c.kit.quality === 'high') {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    const k = key.shadow.camera;
    k.left = k.bottom = -5;
    k.right = k.top = 5;
    k.near = 1;
    k.far = 22;
  }
  g.add(hemi, key, key.target);

  // ── 땅 열 칸(밝은 네모) ──
  const plots: G[] = [];
  for (let i = 0; i < COLS; i++) for (const r of [0, 1]) plots.push(boxG(DX - 0.13, 0.014, 1.3, cx(i), 0.007, rz(r)));
  const plot = new THREE.Mesh(mergeGeos(plots), M.soil);
  plot.receiveShadow = true;
  g.add(plot);

  // ── 큰 전선(두 가닥)과 마을 ──
  const xs = Array.from({ length: HOUSES }, (_, i) => (i - (HOUSES - 1) / 2) * 0.66);
  const bus: Pt[] = [[cx(0) + 0.6, WY, BUS], [cx(COLS - 1) + 0.6, WY, BUS]];
  const drop: Pt[] = [[0, WY, BUS], [0, WY, VZ]];
  const line: Pt[] = [[xs[0]!, WY, VZ], [xs[HOUSES - 1]!, WY, VZ]];
  g.add(new THREE.Mesh(mergeGeos([...pairG(bus, 0.012, OFF), ...pairG(drop, 0.012, OFF), ...pairG(line, 0.012, OFF), ...xs.flatMap((x) => [-1, 1].map((k) => rodG([x + k * 0.03, WY, VZ + k * OFF[2]], [x + k * 0.03, 0.14, VZ + 0.24], 0.008)))]), M.copper));
  const hs = xs.map((x) => houseG(0.42, 0.36, 0.4, x, 0, VZ + 0.42));
  const hw = new THREE.Mesh(mergeGeos(hs.map((h) => h.wall)), M.wall);
  const hr = new THREE.Mesh(mergeGeos(hs.map((h) => h.roof)), M.roof);
  hw.castShadow = hr.castShadow = true;
  const win = new LampSet(xs.flatMap((x) => [[x - 0.1, 0.19, VZ + 0.625] as Pt, [x + 0.1, 0.19, VZ + 0.625] as Pt]), boxG(0.12, 0.14, 0.012), 0x3a3f46, 0xffae1a);
  // 지붕 위에서도 켜짐이 보이게 굴뚝 자리에 작은 등
  const cap = new LampSet(xs.map((x) => [x, 0.6, VZ + 0.42] as Pt), new THREE.SphereGeometry(0.045, 14, 10), 0x5b6067, 0xffc21a);
  g.add(hw, hr, win.mesh, cap.mesh);
  const vl = [new FlowDots(shift([[0, WY, VZ], [xs[0]!, WY, VZ]], OFF), 14, 0.026, M.elec), new FlowDots(shift([[0, WY, VZ], [xs[HOUSES - 1]!, WY, VZ]], OFF), 14, 0.026, M.elec)];
  g.add(...vl.map((d) => d.mesh));

  // ── 발전소 모형 ──
  const inst = {} as Record<Kind, Inst>;
  for (const k of KINDS) {
    inst[k] = new Inst(partsOf(c, k), MAX[k], true);
    g.add(...inst[k].meshes);
  }
  const rg: G[] = [cylG(0.035, 0.06, 'z', 0, 0, 0, 16)];
  for (let i = 0; i < 3; i++) {
    const b = bladeG(0.48);
    b.rotateY(-0.6);
    b.rotateZ((i * Math.PI * 2) / 3);
    rg.push(b);
  }
  const rotor = new Inst([{ geos: rg, mat: M.white }], 10, true);
  g.add(...rotor.meshes);
  const pumps = Array.from({ length: MAX.pumped }, () => new Pump(c));
  g.add(...pumps.map((p) => p.group));
  const river = [0, 1].map(() => new FlowDots(HYDRO_PATH, 12, 0.03, M.drop));
  g.add(...river.map((d) => d.mesh));
  const smoke = new Puffs(40, c.P.get('nw:co2puff', () => new THREE.MeshStandardMaterial({ color: 0x6f747c, transparent: true, opacity: 0.6, roughness: 1, depthWrite: false })));
  const steam = new Puffs(5, c.P.get('nw:steam', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: c.bright ? 0.15 : 0.25, transparent: true, opacity: 0.55, roughness: 1, depthWrite: false })));
  g.add(smoke.mesh, steam.mesh);

  // ── 칸마다 전선과 점(칸 번호 = 줄 × 2 + 뒤) ──
  const cellPath = (col: number, row: number): Pt[] => [[cx(col) + 0.36, WY, rz(row)], [cx(col) + 0.6, WY, rz(row)], [cx(col) + 0.6, WY, BUS], [0, WY, BUS], [0, WY, VZ]];
  const wires: THREE.Mesh[] = [];
  const outD: FlowDots[] = [];
  for (let i = 0; i < COLS * 2; i++) {
    const p = cellPath(i >> 1, i % 2);
    const w = new THREE.Mesh(mergeGeos(pairG(p.slice(0, 3), 0.012, OFF)), M.copper);
    const d = new FlowDots(shift(p, OFF), 22, 0.028, M.elec);
    wires.push(w);
    outD.push(d);
    g.add(w, d.mesh);
  }
  // 양수 발전소는 늘 왼쪽 줄부터 놓인다
  const inD = pumps.map((_, i) => new FlowDots(shift([[0, WY, BUS], [cx(i) + 0.6, WY, BUS], [cx(i) + 0.6, WY, 0], [cx(i) + 0.36, WY, 0]], OFF), 20, 0.028, M.elec));
  g.add(...inD.map((d) => d.mesh));

  // ── 해·달·구름 ──
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 20), c.P.get('nw:sun', () => new THREE.MeshBasicMaterial({ color: 0xffc93a, toneMapped: false })));
  const ms = new THREE.Shape();
  ms.absarc(0, 0, 0.36, -1.9, 1.9, false);
  ms.absarc(-0.22, 0, 0.4, 1.25, -1.25, true);
  const moon = new THREE.Mesh(new THREE.ExtrudeGeometry(ms, { depth: 0.05, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: 0xf6e7a8, toneMapped: false, fog: false }));
  const cloudG = mergeGeos(
    [[0, 0, 0.42], [0.5, -0.04, 0.32], [-0.5, -0.05, 0.32], [0.22, 0.18, 0.32], [-0.24, 0.15, 0.3], [0.85, -0.1, 0.2], [-0.85, -0.1, 0.2]].map(([x, y, q]) => {
      const e = new THREE.SphereGeometry(q!, 18, 12);
      e.scale(1, 0.7, 0.8);
      e.translate(x!, y!, 0);
      return e;
    })
  );
  const clouds = new THREE.InstancedMesh(cloudG, new THREE.MeshStandardMaterial({ color: 0xc3cad2, emissive: 0x9aa6b2, emissiveIntensity: 0.3, roughness: 1 }), 4);
  clouds.frustumCulled = false;
  // 바람 줄(셀 때 길고 빠르게, 약할 때 거의 없음)
  const gust = new THREE.InstancedMesh(boxG(1, 0.014, 0.014), c.P.get('nw:gust', () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, toneMapped: false, depthWrite: false })), 9);
  gust.frustumCulled = false;
  g.add(sun, moon, clouds, gust);

  const bag = new TagBag(0.12);
  bag.add(L.land!, [cx(COLS - 1) + 0.1, 0.12, 0.72], { color: C_COLOR });
  bag.add(L.town!, [xs[0]! - 0.05, 0.14, VZ + 0.95], { color: C_COLOR });
  bag.flush(g, 'future:dayTags');
  const pb = new TagBag(0.105);
  pb.add(L.up!, [cx(0) - 0.05, POND_Y + 0.42, ZB + 0.2], { color: C_COLOR });
  pb.add(L.down!, [cx(0) - 0.1, 0.12, 0.63], { color: C_COLOR });
  const pumpTags = pb.flush(g, 'future:dayPumpTags')!;

  // ── 뒤 판 ──
  let bv: BoardView | null = null;
  const board = new Board(1400, 600, 6.4, 2.743, (q, w, h) => {
    q.fillStyle = '#14233a';
    roundRect(q, 0, 0, w, h, 30);
    q.fill();
    if (!bv) return;
    q.textBaseline = 'middle';
    q.textAlign = 'left';
    q.fillStyle = '#ffffff';
    q.font = `900 46px ${FONT}`;
    q.fillText(bv.title, 40, 48);
    if (bv.stage === 0) {
      const row = (y: number, name: string, parts: [number, string][]): void => {
        q.textAlign = 'left';
        q.fillStyle = '#eef4fb';
        q.font = `900 46px ${FONT}`;
        q.fillText(name, 50, y);
        let x = 450;
        for (let i = 0; i < 5; i++) {
          q.strokeStyle = 'rgba(255,255,255,.35)';
          q.lineWidth = 4;
          roundRect(q, 450 + i * 178, y - 60, 162, 120, 14);
          q.stroke();
        }
        for (const [n, col] of parts) {
          for (let i = 0; i < n; i++) {
            q.fillStyle = col;
            roundRect(q, x, y - 60, 162, 120, 14);
            q.fill();
            x += 178;
          }
        }
      };
      row(190, DAY.in1, [[bv.inp, '#ffc629']]);
      row(380, DAY.out1, [[bv.out, '#35d0c4'], ...(bv.out >= 4 ? [[1, '#e8602c'] as [number, string]] : [])]);
      if (bv.out >= 4) {
        q.fillStyle = '#ffb08e';
        q.textAlign = 'center';
        q.font = `900 40px ${FONT}`;
        q.fillText(DAY.heat1, 450 + 4 * 178 + 60, 490);
      }
      return;
    }
    const base = 480;
    const H = 350;
    const rows = bv.rows;
    const max = Math.max(12, ...(rows ?? []).map((r) => Math.max(r.need, r.made + r.back)));
    const u = H / max;
    DAY.slots.forEach((name, i) => {
      const x = 46 + i * 240;
      if (bv!.now === i) {
        q.fillStyle = 'rgba(242,194,48,.16)';
        roundRect(q, x - 14, 88, 226, 492, 16);
        q.fill();
      }
      q.textAlign = 'center';
      q.fillStyle = '#ffffff';
      q.font = `900 42px ${FONT}`;
      q.fillText(name, x + 98, base + 36);
      const r = rows?.[i];
      if (!r) return;
      q.fillStyle = 'rgba(255,255,255,.82)';
      q.fillRect(x + 8, base - r.need * u, 74, r.need * u);
      q.fillStyle = '#17212e';
      q.font = `900 36px ${FONT}`;
      q.fillText(num(r.need), x + 45, base - r.need * u + 26);
      if (i >= bv!.upTo) return;
      let y = base;
      for (const k of KINDS) {
        const v = k === 'pumped' ? r.back : r.by[k];
        if (v <= 0) continue;
        y -= v * u;
        q.fillStyle = css(KIND_COLOR[k]);
        q.fillRect(x + 98, y + 1, 74, v * u - 2);
      }
      q.font = `900 32px ${FONT}`;
      if (r.short > 0) {
        q.strokeStyle = '#ff6a50';
        q.lineWidth = 5;
        q.setLineDash([12, 8]);
        q.strokeRect(x + 100, base - r.need * u, 70, r.short * u);
        q.setLineDash([]);
        q.fillStyle = '#ff9a86';
        q.fillText(`${DAY.short} ${num(r.short)}`, x + 98, base + 82);
      } else if (r.saved > 0 || r.back > 0) {
        q.fillStyle = '#7fe6dd';
        q.fillText(`${r.saved > 0 ? DAY.saved : DAY.back} ${num(r.saved || r.back)}`, x + 98, base + 82);
      } else if (r.waste > 0) {
        q.fillStyle = '#b9c4d0';
        q.fillText(`${DAY.waste} ${num(r.waste)}`, x + 98, base + 82);
      }
    });
    // 색 풀이
    q.textAlign = 'left';
    const leg: [string, string][] = [[DAY.need, 'rgba(255,255,255,.82)'], ...KINDS.map((k) => [k === 'pumped' ? DAY.back : DAY.names[k], css(KIND_COLOR[k])] as [string, string])];
    leg.forEach(([t, col], i) => {
      const y = 116 + i * 58;
      q.fillStyle = col;
      roundRect(q, 1040, y - 18, 36, 36, 8);
      q.fill();
      q.fillStyle = '#eef4fb';
      q.font = `800 36px ${FONT}`;
      q.fillText(t, 1092, y);
    });
  });
  board.mesh.position.set(0, 3.05, -3.9);
  g.add(board.mesh);
  g.add(new THREE.Mesh(mergeGeos([boxG(6.56, 2.9, 0.06, 0, 3.05, -3.95), rodG([-2.4, 0, -3.98], [-2.4, 1.7, -3.98], 0.06, 10), rodG([2.4, 0, -3.98], [2.4, 1.7, -3.98], 0.06, 10)]), M.steelDark));

  // ── 상태 ──
  let v: DayView | null = null;
  let spots: Spot[] = [];
  let mixKey = '';
  const relay = (m: Mix): void => {
    const k = KINDS.map((q) => m[q]).join();
    if (k === mixKey) return;
    mixKey = k;
    spots = layout(m);
    for (const kd of KINDS) inst[kd].place(spots.filter((s) => s.kind === kd).map((s) => [cx(s.col), 0, rz(s.row)]));
    wires.forEach((w) => (w.visible = false));
    for (const s of spots) wires[s.col * 2 + s.row]!.visible = true;
    pumpTags.visible = m.pumped > 0;
    pumps.forEach((p, i) => {
      p.group.visible = m.pumped > i;
      p.group.position.set(cx(i), 0, 0);
    });
    spots.filter((s) => s.kind === 'hydro').forEach((s, i) => river[i]!.mesh.position.set(cx(s.col), 0, 0));
  };
  const makes = (s: Spot | undefined): boolean => !!s && !!v?.run && (s.kind === 'pumped' ? v.dir < 0 : v.makes(s.kind));
  const at = (i: number): Spot | undefined => spots.find((s) => s.col * 2 + s.row === i);
  const has = (i: number): boolean => !!v && v.mix.pumped > i && v.run;
  outD.forEach((d, i) => PROBES.list.push({ name: `day-out${i}`, live: () => makes(at(i)), dots: [d] }));
  river.forEach((d, i) => PROBES.list.push({ name: `day-river${i}`, live: () => !!v?.run && v.mix.hydro > i, dots: [d] }));
  pumps.forEach((p, i) => PROBES.list.push({ name: `day-in${i}`, live: () => has(i) && v!.dir > 0, dots: [inD[i]!, p.rise] }, { name: `day-fall${i}`, live: () => has(i) && v!.dir < 0, dots: [p.fall] }));
  PROBES.list.push(
    { name: 'day-town', live: () => !!v?.run && v.lit > 0, dots: vl, lamps: () => win.lit(HOUSES - 2) || cap.lit(HOUSES / 2 - 1) }
  );

  let rot = 0;
  let spd = 0;
  let sunK = 1;
  let cloudK = 0;
  let gx = 0;
  const dayC = new THREE.Color(1, 1, 1);
  const mornC = new THREE.Color(1.0, 0.93, 0.84);
  const duskC = new THREE.Color(0.86, 0.55, 0.5);
  const nightC = new THREE.Color(0.1, 0.13, 0.27);
  const grayC = new THREE.Color(0.7, 0.73, 0.78);
  const want = new THREE.Color();
  let boardKey = '';
  const api: DayScene = {
    group: g,
    show(b) {
      const k = `${b.stage}|${b.title}|${b.upTo}|${b.now}|${b.inp}|${b.out}|${b.rows ? b.rows.map((r) => [r.made, r.back, r.saved, r.short, ...KINDS.map((q) => r.by[q])].join()).join('/') : ''}`;
      if (k === boardKey) return;
      boardKey = k;
      bv = b;
      board.redraw();
    },
    update(dt, t, view) {
      v = view;
      relay(view.mix);
      // 바람개비
      spd = ease(spd, view.windy ? 3.6 : 0.5, dt, 3);
      rot += spd * dt;
      rotor.place(spots.filter((s) => s.kind === 'wind').map((s) => [cx(s.col), 1.28, rz(s.row) + 0.17]), rot + 0.001);
      // 물·전기
      pumps.forEach((p, i) => {
        p.update(dt, view.pond, has(i) ? view.dir : 0);
        inD[i]!.update(dt, has(i) && view.dir > 0 ? 1.3 : 0);
      });
      river.forEach((d, i) => d.update(dt, view.run && view.mix.hydro > i ? 0.6 : 0));
      outD.forEach((d, i) => d.update(dt, makes(at(i)) ? 1.3 : 0));
      const lit = view.run ? view.lit : 0;
      // 가운데 집부터 양쪽으로 켜지고, 점은 켜진 마지막 집까지만 간다
      const half = [Math.ceil(lit / 2), Math.floor(lit / 2)];
      vl.forEach((d, i) => {
        d.upTo = Math.max(0, (half[i]! - 0.5) / (HOUSES / 2 - 0.5)) + 0.001;
        d.update(dt, half[i]! > 0 ? 1.1 : 0);
      });
      for (let i = 0; i < HOUSES; i++) {
        const mid = HOUSES / 2;
        const on = (i < mid ? mid - i <= half[0]! : i - mid < half[1]!) ? 1 : 0;
        win.set(i * 2, on);
        win.set(i * 2 + 1, on);
        cap.set(i, on);
      }
      const fires = spots.filter((s) => s.kind === 'fire');
      smoke.update(view.run && fires.length > 0, (i) => {
        const s = fires[Math.floor(i / 4)];
        if (!s) return [0, -9, 0, 0];
        const u = (t * 0.3 + (i % 4) / 4 + s.col * 0.13) % 1;
        return [cx(s.col) + 0.32 + u * u * 0.3, 1.08 + u * 0.75, rz(s.row) - 0.12, (0.05 + u * 0.13) * (u > 0.85 ? (1 - u) / 0.15 : 1)];
      });
      const geo = spots.find((s) => s.kind === 'geo');
      steam.update(view.run && !!geo, (i) => {
        const u = (t * 0.35 + i / 5) % 1;
        return [cx(geo!.col) - 0.28 + Math.sin(u * 4) * 0.03, 0.48 + u * 0.5, rz(geo!.row), 0.03 + u * 0.07 * (1 - u * 0.4)];
      });
      // 하늘
      const day = view.slot < 2;
      sunK = ease(sunK, day ? (view.slot ? 1 : 0.35) : 0, dt, 3);
      sun.visible = day;
      sun.position.set(4.9 - view.slot * 0.3, 2.9 + sunK * 1.2, -5.2);
      moon.visible = !day;
      moon.position.set(4.6, 4.1, -5.2);
      cloudK = ease(cloudK, view.cloudy ? 1 : 0, dt, 3);
      clouds.visible = cloudK > 0.02;
      for (let i = 0; i < 4; i++) {
        DUM.position.set([4.55, -4.7, -5.6, 5.5][i]! + Math.sin(t * 0.25 + i) * 0.12, [3.8, 4.2, 3.2, 3.0][i]!, i ? -5.0 : -4.7);
        DUM.rotation.set(0, 0, 0);
        DUM.scale.setScalar(Math.max(0.001, cloudK * [1, 0.8, 0.85, 1][i]!));
        DUM.updateMatrix();
        clouds.setMatrixAt(i, DUM.matrix);
      }
      clouds.instanceMatrix.needsUpdate = true;
      gx += dt * (view.windy ? 2.6 : 0);
      gust.visible = view.windy;
      for (let i = 0; i < 9; i++) {
        const u = (gx * (0.8 + (i % 3) * 0.12) + i * 1.37) % 10;
        // 뒤 판의 글자를 가로지르지 않게 판 아랫변보다 낮게 분다
        DUM.position.set(u - 5, 0.95 + ((i * 0.37) % 0.7), -2.4 + ((i * 0.83) % 2.6));
        DUM.scale.set(0.55 * clamp01(Math.min(u, 10 - u)), 1, 1);
        DUM.rotation.set(0, 0, 0);
        DUM.updateMatrix();
        gust.setMatrixAt(i, DUM.matrix);
      }
      gust.instanceMatrix.needsUpdate = true;
      want.copy(view.slot === 0 ? mornC : view.slot === 1 ? dayC : view.slot === 2 ? duskC : nightC);
      if (view.cloudy) want.lerp(grayC, view.slot < 2 ? 0.75 : 0.25);
      skyM.color.lerp(want, 1 - Math.exp(-3 * dt));
      const L0 = [0.7, 1, 0.3, 0.12][view.slot]! * (view.cloudy ? 0.55 : 1);
      key.intensity = ease(key.intensity, 2.2 * L0, dt, 3);
      hemi.intensity = ease(hemi.intensity, (c.bright ? 1.7 : 1.25) * [0.85, 1, 0.62, 0.42][view.slot]!, dt, 3);
      key.position.set(view.slot === 0 ? -7 : -3.5, view.slot === 0 ? 5 : 9, 5);
    }
  };
  // 모두 멈춘 꼴로 시작한다(들어가기 전에 점이 켜져 있지 않게)
  api.update(0, 0, { mix: empty(), slot: 1, cloudy: false, windy: false, run: false, makes: () => false, dir: 0, pond: 0, lit: 0 });
  return api;
}

/** 줄 하나를 글로: 「저녁 · 쓸 전기 10 · 만든 전기 6 …」 */
export function rowText(r: SlotRow, i: number): string {
  const more = [r.saved > 0 ? `${DAY.saved} ${num(r.saved)}` : '', r.back > 0 ? `${DAY.back} ${num(r.back)}` : '', r.waste > 0 ? `${DAY.waste} ${num(r.waste)}` : '', r.short > 0 ? `${DAY.short} ${num(r.short)}` : ''].filter(Boolean);
  return [fill(DAY.row, { 때: DAY.slots[i]!, 쓸: num(r.need), 만든: num(r.made) }), ...more].join(' · ');
}
