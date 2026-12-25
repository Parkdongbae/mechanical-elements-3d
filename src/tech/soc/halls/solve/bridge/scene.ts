// ★ 종이 다리 시험실 장면 — 두 책상과 그 사이, 종이 다리(꼴마다 다시 짓고 처짐만큼 휜다), 시험 추 접시와 추, 처짐 눈금자, 아래 푹신한 깔개,
// 힘 화살표(윗면 눌림 빨강 · 아랫면 당김 파랑), 재료(종이 묶음·테이프·가위와 가위 자리), 뒤 게시판(단계마다 다시 그림).
// 방과 떨어진 곳(ORIGIN)에 지어 두고 체험 때만 isolate 로 보인다. 빛은 장면 안에 따로 둔다.
// 그림 배율: 실제 10 cm → 0.4 m(크게 그림). 처짐도 같은 배율이라 눈금자의 1 cm 는 0.04 m 다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, Arrow3, Board, canvasTex, rigid, tagSheet, C_COLOR, PUSH, PULL, SV_COLOR } from '../common';
import { BRIDGE } from '../data';
import { FONT } from '../../../../../musk/kit/text';
import type { Cfg } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 책상 윗면 높이 */
export const DESK_Y = 1.0;
/** 1 cm 의 그림 길이 */
export const CM = 0.04;
/** 두 책상 사이 반 길이(30 cm 의 반) */
const HALF = 0.6;
/** 다리 반 길이(온 길이 38 cm, 양 끝 4 cm 씩 걸침) */
const REACH = 0.76;
/** 다리 반 폭(폭 10 cm) */
const WZ = 0.2;
const FRAME_H = 0.2;
/** 깔개 윗면(책상 윗면 기준) */
const PAD_Y = -0.19;
/** 깔개에 닿았을 때 처짐(cm) */
export const PAD_SAG = 4.5;

/** 가운데 1 로 둔 휜 꼴(두 끝을 받친 보, 가운데에 힘) */
function shape(x: number): number {
  const u = 1 - Math.min(1, Math.abs(x) / HALF);
  return (3 * u - u * u * u) / 2;
}

type P3 = [number, number, number];

/** 접은 판의 높이(0 = 평평) */
export function foldHeight(c: Cfg): number {
  const n = (c.form === 'fold' ? 1 : 0) + (c.fold ? 1 : 0);
  return n === 0 ? 0 : n === 1 ? 0.08 : 0.12;
}
const framed = (c: Cfg): boolean => c.form === 'box' || c.form === 'truss' || c.tri;

/** 뼈대 막대(선분) 목록 — 3D 관과 도면이 함께 쓴다 */
export function frameLines(c: Cfg): [P3, P3][] {
  const out: [P3, P3][] = [];
  if (c.form === 'arch') for (const x of [-0.36, 0.36]) for (const z of [-WZ + 0.03, WZ - 0.03]) out.push([[x, -0.28 * (x / HALF) ** 2, z], [x, 0, z]]);
  if (!framed(c)) return out;
  const N = 6;
  const dx = 0.24;
  const node = (i: number): number => -0.72 + i * dx;
  for (const z of [-WZ, WZ]) {
    const b = (x: number): P3 => [x, 0.01, z];
    const t = (x: number): P3 => [x, FRAME_H, z];
    for (let i = 0; i < N; i++) out.push([b(node(i)), b(node(i + 1))]);
    if (c.form === 'box') {
      for (let i = 0; i < N; i++) out.push([t(node(i)), t(node(i + 1))]);
      for (let i = 0; i <= N; i++) out.push([b(node(i)), t(node(i))]);
      if (c.tri) for (let i = 0; i < N; i++) out.push(i < N / 2 ? [t(node(i)), b(node(i + 1))] : [b(node(i)), t(node(i + 1))]);
    } else {
      for (let i = 0; i < N; i++) {
        const m = node(i) + dx / 2;
        out.push([b(node(i)), t(m)], [t(m), b(node(i + 1))]);
        if (i < N - 1) out.push([t(m), t(m + dx)]);
        if (c.form === 'truss' && c.tri) out.push([t(m), b(m)]);
      }
    }
  }
  return out;
}

/** 도면에 그릴 판의 선(테두리·접은 선·아치) */
export function deckLines(c: Cfg): [P3, P3][] {
  const out: [P3, P3][] = [];
  const quad = (y: number): void => {
    out.push([[-REACH, y, WZ], [REACH, y, WZ]], [[-REACH, y, -WZ], [REACH, y, -WZ]], [[-REACH, y, -WZ], [-REACH, y, WZ]], [[REACH, y, -WZ], [REACH, y, WZ]]);
  };
  const h = foldHeight(c);
  if (h > 0) {
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const z = -WZ + (i * 2 * WZ) / n;
      const y = i % 2 ? h : 0;
      out.push([[-REACH, y, z], [REACH, y, z]]);
      if (i < n) {
        const z2 = -WZ + ((i + 1) * 2 * WZ) / n;
        const y2 = i % 2 ? 0 : h;
        out.push([[-REACH, y, z], [-REACH, y2, z2]], [[REACH, y, z], [REACH, y2, z2]]);
      }
    }
  } else if (c.form === 'thick') for (const y of [0, 0.012, 0.024]) quad(y);
  else quad(0);
  if (c.form === 'arch') {
    const n = 12;
    for (const z of [-WZ, WZ])
      for (let i = 0; i < n; i++) {
        const a = -HALF + (i * 2 * HALF) / n;
        const b = a + (2 * HALF) / n;
        out.push([[a, -0.28 * (a / HALF) ** 2, z], [b, -0.28 * (b / HALF) ** 2, z]]);
      }
  }
  return out;
}

/** 휘는 메시 하나: 처음 자리를 지녀 두고 처짐만큼 아래로 내린다 */
class Bend {
  readonly mesh: THREE.Mesh;
  private base: Float32Array;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material) {
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.base = (geo.attributes.position!.array as Float32Array).slice();
  }
  set(sag: number): void {
    const a = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const p = a.array as Float32Array;
    for (let i = 0; i < p.length; i += 3) p[i + 1] = this.base[i + 1]! - sag * shape(this.base[i]!);
    a.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

/** 얇은 판(가로로 48 칸) — 아래로 f(x) 만큼 옮김 */
function strip(half: number, thick: number, y: (x: number) => number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(half * 2, thick, WZ * 2, 48, 1, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + y(p.getX(i)));
  return g;
}

function pleat(h: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  const n = 10;
  for (let i = 0; i < n; i++) {
    const z0 = -WZ + (i * 2 * WZ) / n;
    const z1 = z0 + (2 * WZ) / n;
    const ya = i % 2 ? h : 0;
    const yb = i % 2 ? 0 : h;
    const g = new THREE.PlaneGeometry(REACH * 2, 1, 48, 1);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) {
      const up = p.getY(k) > 0;
      p.setXYZ(k, p.getX(k), up ? ya : yb, up ? z0 : z1);
    }
    list.push(g);
  }
  return mergeGeometries(list, false)!;
}

function tube(a: P3, b: P3): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(0.011, 0.011, va.distanceTo(vb), 7, 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()));
  const m = va.add(vb).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

/** 종이 다리 하나(원점 = 두 책상 가운데, 책상 윗면) */
export class PaperBridge {
  readonly group = new THREE.Group();
  private parts: Bend[] = [];
  private tapes: THREE.Mesh | null = null;
  /** 판 윗면 높이(추 접시가 놓이는 곳)와 가장 위 */
  deckTop = 0.006;
  top = 0.006;
  bottom = 0;
  constructor(private c: Ctx) {}
  build(cfg: Cfg | null, stage: 'cut' | 'fold' | 'done'): void {
    for (const p of this.parts) {
      p.mesh.geometry.dispose();
      p.mesh.removeFromParent();
    }
    this.parts = [];
    if (this.tapes) {
      this.tapes.geometry.dispose();
      this.tapes.removeFromParent();
      this.tapes = null;
    }
    if (!cfg) return;
    const paper = this.c.P.get('sv:bridgePaper', () => new THREE.MeshStandardMaterial({ color: 0xfaf6ea, roughness: 0.85, side: THREE.DoubleSide }));
    const tubeM = this.c.P.get('sv:bridgeTube', () => new THREE.MeshStandardMaterial({ color: 0xe9c98a, roughness: 0.8 }));
    const add = (g: THREE.BufferGeometry, m: THREE.Material): void => {
      const b = new Bend(g, m);
      this.parts.push(b);
      this.group.add(b.mesh);
    };
    const h = stage === 'cut' ? 0 : foldHeight(cfg);
    this.deckTop = h > 0 ? h : 0.006;
    if (h > 0) add(pleat(h), paper);
    else if (cfg.form === 'thick') {
      add(mergeGeometries([0, 1, 2].map((i) => strip(REACH - i * 0.012, 0.007, () => 0.004 + i * 0.012)), false)!, paper);
      this.deckTop = 0.032;
    } else add(strip(REACH, 0.005, () => 0.003), paper);
    this.top = this.deckTop;
    this.bottom = 0;
    if (stage !== 'cut') {
      if (cfg.form === 'arch') {
        add(strip(HALF, 0.007, (x) => -0.006 - 0.28 * (x / HALF) ** 2), tubeM);
      }
      const lines = frameLines(cfg);
      if (lines.length) add(mergeGeometries(lines.map(([a, b]) => tube(a, b)), false)!, tubeM);
      if (framed(cfg)) this.top = FRAME_H + 0.011;
    }
    if (stage === 'done') {
      // 양 끝을 책상에 붙인 테이프
      const g = mergeGeometries(
        [-1, 1].flatMap((s) => [-0.12, 0.12].map((z) => new THREE.BoxGeometry(0.16, 0.004, 0.05).translate(s * (REACH + 0.02), h > 0 ? 0.004 : 0.01, z))),
        false
      )!;
      this.tapes = new THREE.Mesh(g, this.c.M.tape);
      this.group.add(this.tapes);
    }
  }
  setSag(cm: number): void {
    for (const p of this.parts) p.set(cm * CM);
  }
}

export interface LabScene {
  group: THREE.Group;
  board: Board;
  bridge: PaperBridge;
  scissors: THREE.Group;
  /** 처짐 cm·추 수·보이기를 받아 접시·추·바늘·화살표를 놓는다 */
  pose(o: { cfg: Cfg | null; sag: number; n: number; drop: number; force: boolean; pan: boolean }): void;
}

/** 가위: 제자리 / 쓰는 자리(왼쪽 책상 종이 옆) */
export const SC_HOME = new THREE.Vector3(1.22,DESK_Y + 0.02, 0.12);
export const SC_USE = new THREE.Vector3(-0.98, DESK_Y + 0.05, 0.36);

function weightGeo(): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.066, 0],
      [0.07, 0.005],
      [0.07, 0.034],
      [0.066, 0.039],
      [0, 0.039]
    ].map(([a, b]) => new THREE.Vector2(a!, b!)),
    20
  );
  return g;
}

export function buildLabScene(c: Ctx): LabScene {
  const M = c.M;
  const L = BRIDGE.labels;
  const g = new THREE.Group();
  g.name = 'sv:labRoom';
  g.position.copy(ORIGIN);
  g.visible = false;
  // ── 방(바닥 타일·뒷벽·옆벽) ──
  const ft = canvasTex(256, 256, (q) => {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        q.fillStyle = (i + j) % 2 ? '#c9c3b6' : '#d3cdc1';
        q.fillRect(i * 64, j * 64, 63, 63);
      }
  });
  ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
  ft.repeat.set(5, 4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 1;
  g.add(floor);
  const st = new THREE.Group();
  const bx = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material): THREE.Mesh => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    st.add(b);
    return b;
  };
  const wall = c.P.get('sv:labWall', () => new THREE.MeshStandardMaterial({ color: 0xdcd3e4, roughness: 0.95 }));
  bx(10, 7, 0.1, 0, 3.5, -1.7, wall); // 세로로 긴 화면에서도 벽 위가 비지 않게 높인다
  for (const s of [-1, 1]) bx(0.1, 7, 6, s * 5, 3.5, 1.2, wall);
  bx(10, 0.9, 0.04, 0, 0.45, -1.63, M.woodLight);
  bx(10, 0.05, 0.07, 0, 0.92, -1.62, M.woodDark);
  // ── 두 책상(서랍 상자 달린 — 아치의 발이 옆면에 닿는다) ──
  for (const s of [-1, 1]) {
    const cx = s * (HALF + 0.65);
    bx(1.3, 0.05, 1.0, cx, DESK_Y - 0.025, 0, M.ply);
    bx(1.3, 0.34, 0.94, cx, DESK_Y - 0.22, 0, M.wood);
    bx(0.5, 0.2, 0.02, cx, DESK_Y - 0.22, 0.475, M.woodLight);
    bx(0.12, 0.02, 0.03, cx, DESK_Y - 0.2, 0.495, M.steelDark);
    for (const lx of [-0.58, 0.58]) for (const lz of [-0.4, 0.4]) bx(0.06, 0.62, 0.06, cx + lx, 0.31, lz, M.steelDark);
  }
  // ── 아래 푹신한 깔개와 받침 상자 ──
  const padTop = DESK_Y + PAD_Y;
  bx(0.44, padTop - 0.1, 0.62, 0, (padTop - 0.1) / 2, 0, M.card);
  bx(0.46, 0.1, 0.64, 0, padTop - 0.05, 0, M.blue);
  // ── 재료(왼쪽 책상 뒤): 종이 묶음·테이프 / 가위 자리(오른쪽 책상) ──
  for (let i = 0; i < 6; i++) bx(0.44, 0.012, 0.32, -1.36 + (i % 2) * 0.012, DESK_Y + 0.008 + i * 0.013, -0.24, i % 2 ? M.paperB : M.paper).rotation.y = (i - 3) * 0.012;
  const roll = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.026, 10, 26), M.yellow);
  roll.rotation.x = Math.PI / 2;
  roll.position.set(-0.94,DESK_Y + 0.028, -0.3);
  st.add(roll);
  bx(0.3, 0.012, 0.36, SC_HOME.x, DESK_Y + 0.006, SC_HOME.z, M.green);
  rigid([st]);
  g.add(st);
  // ── 처짐 눈금자(앞) ──
  const rt = canvasTex(128, 320, (q) => {
    q.fillStyle = '#fffbe9';
    q.fillRect(0, 0, 128, 320);
    // 0.32 m = 8 cm → 1 cm = 40 px, 0 은 위에서 60 px
    q.fillStyle = 'rgba(224,68,58,.18)';
    q.fillRect(0, 60 + 80, 128, 320);
    q.textAlign = 'right';
    q.textBaseline = 'middle';
    for (let k = 0; k <= 12; k++) {
      const y = 60 + k * 20;
      q.fillStyle = k === 4 ? '#d3271c' : '#2a2430';
      q.fillRect(0, y - (k === 4 ? 4 : 1.5), k % 2 ? 26 : 50, k === 4 ? 8 : 3);
      if (k % 2 === 0) {
        q.font = `900 34px ${FONT}`;
        q.fillText(String(k / 2), 112, y);
      }
    }
    q.font = `800 24px ${FONT}`;
    q.fillStyle = '#2a2430';
    q.textAlign = 'center';
    q.fillText('cm', 96, 22);
  });
  const ruler = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.32), new THREE.MeshBasicMaterial({ map: rt, toneMapped: false }));
  ruler.position.set(0.34, DESK_Y + 0.06 - 0.16, WZ + 0.13);
  g.add(ruler);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, DESK_Y + 0.03, 0.02), M.steelDark);
  post.position.set(0.34,(DESK_Y + 0.03) / 2, WZ + 0.115);
  g.add(post);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.008, 0.008).translate(0.17, 0, 0), M.red);
  g.add(needle);
  // ── 게시판 ──
  const board = new Board(1280, 560, 3.2, 1.4, () => undefined);
  board.mesh.position.set(0, 2.32, -1.57);
  g.add(board.mesh);
  const bf = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.5, 0.05), M.woodDark);
  bf.position.set(0, 2.32, -1.61);
  g.add(bf);
  // ── 다리 ──
  const bridge = new PaperBridge(c);
  bridge.group.position.y = DESK_Y;
  g.add(bridge.group);
  // ── 접시·추 ──
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.014, 30), M.purple);
  g.add(pan);
  const weights = new THREE.InstancedMesh(weightGeo(), M.steel, 10);
  weights.count = 0;
  weights.frustumCulled = false;
  g.add(weights);
  // ── 가위(장난감처럼 둥근 끝) ──
  const scissors = new THREE.Group();
  for (const s of [-1, 1]) {
    const blade = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.15, 3, 8), M.steel);
    blade.rotation.set(Math.PI / 2, 0, s * 0.16);
    blade.position.set(s * 0.012, 0.006, -0.08);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 8, 18), M.red);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(s * 0.036, 0.006, 0.05);
    scissors.add(blade, ring);
  }
  rigid([scissors]);
  scissors.position.copy(SC_HOME);
  g.add(scissors);
  // ── 힘 화살표 ──
  const push = [new Arrow3(M.push, 0.011), new Arrow3(M.push, 0.011)];
  const pull = [new Arrow3(M.pull, 0.011), new Arrow3(M.pull, 0.011)];
  for (const a of [...push, ...pull]) g.add(a.group);
  const forceTags = tagSheet(
    [
      { text: L.push, pos: [-0.33, DESK_Y + 0.36, WZ + 0.06], color: PUSH },
      { text: L.pull, pos: [-0.36, DESK_Y - 0.31, WZ + 0.3], color: PULL }
    ],
    0.05
  );
  g.add(forceTags);
  const tags = tagSheet(
    [
      { text: L.desks, pos: [-1.02, DESK_Y - 0.36, 0.53], color: C_COLOR },
      { text: L.paper, pos: [-1.36, DESK_Y + 0.17, -0.2], color: SV_COLOR },
      { text: L.tape, pos: [-0.94, DESK_Y + 0.13, -0.25], color: SV_COLOR },
      { text: L.ruler, pos: [0.62, DESK_Y - 0.2, WZ + 0.31], color: C_COLOR },
      { text: L.safe, pos: [SC_HOME.x, DESK_Y + 0.13, SC_HOME.z - 0.16], color: C_COLOR }
    ],
    0.055
  );
  g.add(tags);
  // ── 빛 ──
  g.add(new THREE.HemisphereLight(0xffffff, 0x8a8078, 1.7));
  const key = new THREE.DirectionalLight(0xfff4e4, 1.7);
  key.position.set(-1.6, 4, 3);
  g.add(key, key.target);

  const m4 = new THREE.Matrix4();
  const pose: LabScene['pose'] = (o) => {
    const s = o.sag * CM;
    bridge.setSag(o.sag);
    const y0 = DESK_Y + bridge.deckTop;
    pan.visible = weights.visible = o.pan;
    pan.position.set(0, y0 - s + 0.007, 0);
    weights.count = o.n;
    for (let i = 0; i < o.n; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const last = i === o.n - 1 ? o.drop * 0.35 : 0;
      m4.makeTranslation(col ? 0.078 : -0.078, y0 - s + 0.014 + row * 0.04 + last, 0);
      weights.setMatrixAt(i, m4);
    }
    weights.instanceMatrix.needsUpdate = true;
    needle.visible = o.pan;
    needle.position.set(0,DESK_Y - s, WZ + 0.14);
    // 화살표: 윗면은 가운데로 마주 보고(눌림), 아랫면은 바깥으로 벌어진다(당김). 아치는 아치를 따라 두 책상 쪽으로 누르는 힘만 보인다
    const on = o.force && !!o.cfg;
    const arch = o.cfg?.form === 'arch';
    const zf = WZ + 0.05;
    const v = (x: number, y: number): THREE.Vector3 => new THREE.Vector3(x, DESK_Y + y - s * shape(x), zf);
    [-1, 1].forEach((d, i) => {
      push[i]!.visible = on;
      pull[i]!.visible = on && !arch;
      if (!on) return;
      if (arch) push[i]!.set(v(d * 0.2, -0.075), v(d * 0.55, -0.29));
      else {
        push[i]!.set(v(d * 0.46, bridge.top + 0.03), v(d * 0.12, bridge.top + 0.03));
        pull[i]!.set(v(d * 0.1, -0.035), v(d * 0.46, -0.035));
      }
    });
    forceTags.visible = on && !arch;
  };
  return { group: g, board, bridge, scissors, pose };
}
