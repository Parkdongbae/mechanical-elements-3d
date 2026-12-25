// ★ 사슬 선반의 3D(주인) — 여섯 줄 선반(뒤판·널빤지·기둥), 카드(두께 있는 판 + 글 한 장), 황동 고리, 앞 탁자의 두 접시 저울, 카드 상자, 한 줄 정리 화살표.
// 같은 꼴을 두 번 짓는다: 방 안 겉모습(buildRoomShelf, 움직이지 않음)과 전용 장면(buildChainScene, isolate 로만 보임).
// 카드 글은 줄마다 따로 그리지 않고 선반 전체를 캔버스 두 장(뒤판·앞 카드)으로 그려 그리기 호출을 아낀다.
// 장면 좌표: 선반 뒤판 앞면 z = 0, 바닥 y = 0, 가운데 x ≈ 0.17. 전용 장면은 ORIGIN 에 놓인다.

import * as THREE from 'three';
import { Board, type Ctx, Marker, box, collapseKeep, cyl, rod, tagSheet, CG_COLOR } from '../common';
import { CHAIN, type Card, type ChainDef } from '../data';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

export const ORIGIN = new THREE.Vector3(0, 0, 130);

// ───────── 칸 짜임 ─────────

/** 한 줄의 칸: 카드와 앞 칸 번호(−1 = 첫 칸), end = 갈래가 여기서 끝남 */
export interface SlotDef {
  card: Card;
  prev: number;
  end?: boolean;
}
export const ROWS: SlotDef[][] = CHAIN.chains.map((d: ChainDef) => {
  const main = d.cards.map((card, i) => ({ card, prev: i - 1 }) as SlotDef);
  if (d.branch) {
    main[main.length - 1]!.end = true;
    d.branch.cards.forEach((card, i) => main.push({ card, prev: i === 0 ? d.branch!.at - 1 : main.length - 1 }));
  }
  return main;
});

const PITCH = 0.86;
const X_SLOT0 = -1.55;
export const CW = 0.74;
export const CH = 0.54;
const ROW_H = 0.64;
const ROW_TOP = 4.85;
export const slotX = (i: number): number => X_SLOT0 + i * PITCH;
export const rowY = (r: number): number => ROW_TOP - r * ROW_H;
const PX0 = -2.88;
const PX1 = 3.22;
const PY1 = ROW_TOP + 0.42;
const PY0 = rowY(5) - 0.36;
const PW = 2048;
const S = PW / (PX1 - PX0);
const PH = Math.round((PY1 - PY0) * S);
const cx = (x: number): number => (x - PX0) * S;
const cy = (y: number): number => (PY1 - y) * S;
/** 카드 앞면 z */
export const CARD_Z = 0.07;
export const RACK_CX = (PX0 + PX1) / 2;

export function wrapLines(g: CanvasRenderingContext2D, text: string, w: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const t = cur ? `${cur} ${word}` : word;
    if (cur && g.measureText(t).width > w) {
      out.push(cur);
      cur = word;
    } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

/** 칸 안에 맞춰 여러 줄 글(가운데) */
export function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number, max: number, color: string, weight = 800): void {
  let fs = max;
  let lines: string[] = [];
  for (; fs > 12; fs--) {
    g.font = `${weight} ${fs}px ${FONT}`;
    lines = wrapLines(g, text, w);
    if (lines.length * fs * 1.2 <= h && lines.every((l) => g.measureText(l).width <= w)) break;
  }
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * fs * 1.2));
}

/** 카드 한 장(색 띠, 연도 막대, 글) */
export function drawCard(g: CanvasRenderingContext2D, card: Card, color: number, x: number, y: number, w: number, h: number): void {
  const col = css(color);
  g.fillStyle = '#fbf4e2';
  g.fillRect(x, y, w, h);
  g.fillStyle = col;
  g.fillRect(x, y, w, h * 0.055);
  let top = h * 0.07;
  if (card.year) {
    const yh = h * 0.23;
    g.fillStyle = '#24312d';
    g.fillRect(x, y + top - 1, w, yh);
    fitText(g, card.year, x + 8, y + top, w - 16, yh, yh * 0.74, '#ffd98a', 900);
    top += yh;
  }
  fitText(g, card.text, x + w * 0.05, y + top, w * 0.9, h - top - h * 0.02, h * 0.2, '#22261f');
}

export interface RackState {
  /** 줄마다 놓인 칸 */
  placed: boolean[][];
  /** 두 접시까지 끝낸 줄 */
  fin: boolean[];
  /** 지금 줄(−1 = 없음) */
  active: number;
  /** 지금 줄의 빈 칸을 밝힘(쉬움) */
  easy: boolean;
}

function drawBack(g: CanvasRenderingContext2D, st: RackState): void {
  g.fillStyle = '#5a3a20';
  g.fillRect(0, 0, PW, PH);
  CHAIN.chains.forEach((d, r) => {
    const y = cy(rowY(r));
    const h = CH * S;
    const col = css(d.color);
    const on = st.active === r;
    g.fillStyle = on ? '#f3e4c4' : '#c9ab80';
    g.fillRect(8, y - h / 2 - 10, PW - 16, h + 20);
    // 줄 이름판
    const lx = cx(PX0) + 16;
    const lw = 0.86 * S;
    g.fillStyle = on ? col : '#2a332f';
    roundRect(g, lx, y - h / 2, lw, h, 16);
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = col;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = `900 56px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(d.no, lx + 14, y - h * 0.24);
    fitText(g, d.name, lx + 12, y - h * 0.08, lw - 24, h * 0.52, 44, '#ffffff', 900);
    if (st.fin[r]) {
      g.fillStyle = '#7ef0a4';
      g.font = `900 52px ${FONT}`;
      g.textAlign = 'right';
      g.fillText('✓', lx + lw - 16, y - h * 0.24);
    }
    // 칸
    ROWS[r]!.forEach((s, i) => {
      const x = cx(slotX(i) - CW / 2);
      const w = CW * S;
      const open = !st.placed[r]![i] && (s.prev < 0 || st.placed[r]![s.prev]);
      g.fillStyle = on && st.easy ? `${col}44` : 'rgba(60,36,16,.28)';
      g.fillRect(x, y - h / 2, w, h);
      g.setLineDash([16, 10]);
      g.lineWidth = on && open ? 9 : 4;
      g.strokeStyle = on && open ? '#d8412a' : on ? col : 'rgba(50,30,12,.6)';
      if (on && open && !st.easy) g.strokeStyle = '#6b4a22';
      g.strokeRect(x + 4, y - h / 2 + 4, w - 8, h - 8);
      g.setLineDash([]);
      g.fillStyle = on ? '#5a3a1a' : 'rgba(60,36,16,.7)';
      g.font = `900 52px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`${i + 1}`, x + w / 2, y);
      // 앞 칸에서 오는 화살표
      const ink = on ? '#3a2410' : 'rgba(50,30,12,.7)';
      if (s.prev === i - 1 && i > 0) {
        g.fillStyle = ink;
        const ax = cx(slotX(i) - PITCH / 2);
        g.beginPath();
        g.moveTo(ax - 12, y - 14);
        g.lineTo(ax + 14, y);
        g.lineTo(ax - 12, y + 14);
        g.fill();
      } else if (s.prev >= 0) {
        // 갈래: 앞 칸 아래에서 옆 칸을 지나 이 칸으로
        const y1 = y + h / 2 + 3;
        const a = cx(slotX(s.prev));
        const b = cx(slotX(i) - CW / 2) - 6;
        g.strokeStyle = '#d8412a';
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(a, y + h / 2 - 4);
        g.lineTo(a, y1);
        g.lineTo(b - 6, y1);
        g.lineTo(b - 6, y + h * 0.3);
        g.stroke();
        g.fillStyle = '#d8412a';
        g.beginPath();
        g.moveTo(b - 16, y + h * 0.36);
        g.lineTo(b + 10, y + h * 0.26);
        g.lineTo(b - 16, y + h * 0.16);
        g.fill();
      }
      if (s.end) {
        g.fillStyle = '#2a332f';
        g.fillRect(cx(slotX(i) + CW / 2) + 4, y - h / 2, 7, h * 0.7);
      }
    });
  });
}

function drawFront(g: CanvasRenderingContext2D, st: RackState, hide: (r: number, i: number) => boolean): void {
  ROWS.forEach((row, r) =>
    row.forEach((s, i) => {
      if (!st.placed[r]![i] || hide(r, i)) return;
      drawCard(g, s.card, CHAIN.chains[r]!.color, cx(slotX(i) - CW / 2), cy(rowY(r) + CH / 2), CW * S, CH * S);
    })
  );
}

const TOTAL = ROWS.reduce((a, b) => a + b.length, 0);
const LINKS = ROWS.flatMap((row, r) => row.map((s, i) => ({ r, i, prev: s.prev })).filter((l) => l.prev >= 0));

/** 선반(뒤판·널빤지·기둥·카드·고리). update 로 고리가 걸리는 모습을 움직인다 */
export class Rack {
  readonly group = new THREE.Group();
  readonly back: Board;
  readonly front: Board;
  private slabs: THREE.InstancedMesh;
  private rings: THREE.InstancedMesh;
  /** 고리마다 걸린 정도 0~1 */
  private ringK = LINKS.map(() => 0);
  /** 날아오는 중이라 아직 그리지 않는 카드 */
  readonly flying = new Set<string>();
  constructor(
    c: Ctx,
    private st: RackState
  ) {
    const w = PX1 - PX0;
    const h = PY1 - PY0;
    this.back = new Board(PW, PH, w, h, (g) => drawBack(g, this.st));
    this.back.mesh.position.set(RACK_CX, (PY0 + PY1) / 2, 0);
    this.front = new Board(PW, PH, w, h, (g) => drawFront(g, this.st, (r, i) => this.flying.has(`${r}:${i}`)));
    const fm = this.front.mesh.material as THREE.MeshBasicMaterial;
    fm.transparent = true;
    fm.alphaTest = 0.5;
    this.front.mesh.position.set(RACK_CX, (PY0 + PY1) / 2, CARD_Z + 0.002);
    this.slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(CW, CH, CARD_Z - 0.01), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.8 }), TOTAL);
    this.slabs.frustumCulled = false;
    this.rings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.085, 0.02, 8, 24), new THREE.MeshStandardMaterial({ color: 0xdcae48, metalness: 0.3, roughness: 0.35 }), LINKS.length);
    this.rings.frustumCulled = false;
    const wood = new THREE.Group();
    for (let r = 0; r <= 6; r++) wood.add(box(c.M.wood, [w + 0.1, 0.035, 0.17], [RACK_CX, r === 0 ? PY1 + 0.01 : rowY(r - 1) - ROW_H / 2 + 0.005, 0.045]));
    for (const x of [PX0 - 0.06, PX1 + 0.06]) wood.add(box(c.M.woodDark, [0.12, PY1 + 0.06, 0.22], [x, (PY1 + 0.06) / 2, 0.03]));
    wood.add(box(c.M.woodDark, [w + 0.24, 0.1, 0.26], [RACK_CX, PY1 + 0.08, 0.04]), box(c.M.woodDark, [w + 0.1, PY0, 0.05], [RACK_CX, PY0 / 2, -0.04]));
    collapseKeep(wood, []);
    this.group.add(this.back.mesh, this.front.mesh, this.slabs, this.rings, wood);
    this.paint(true);
  }
  /** 마지막에 그린 모습(같으면 큰 그림 두 장을 다시 그려 올리지 않는다 — 들어갈 때 화면이 멈추지 않게) */
  private keyBack = '';
  private keyFront = '';
  paint(snapRings = false): void {
    const kb = JSON.stringify([this.st.placed, this.st.fin, this.st.active, this.st.easy]);
    const kf = JSON.stringify([this.st.placed, [...this.flying]]);
    if (kb !== this.keyBack) this.back.redraw();
    if (kf !== this.keyFront) this.front.redraw();
    this.keyBack = kb;
    this.keyFront = kf;
    const m = new THREE.Matrix4();
    let n = 0;
    ROWS.forEach((row, r) =>
      row.forEach((_, i) => {
        const on = this.st.placed[r]![i] && !this.flying.has(`${r}:${i}`);
        m.makeScale(on ? 1 : 0, on ? 1 : 0, on ? 1 : 0).setPosition(slotX(i), rowY(r), CARD_Z / 2);
        this.slabs.setMatrixAt(n++, m);
      })
    );
    this.slabs.instanceMatrix.needsUpdate = true;
    if (snapRings) LINKS.forEach((l, k) => (this.ringK[k] = this.linked(l) ? 1 : 0));
    this.placeRings();
  }
  private linked(l: { r: number; i: number; prev: number }): boolean {
    const p = this.st.placed[l.r]!;
    return p[l.i]! && p[l.prev]! && !this.flying.has(`${l.r}:${l.i}`) && !this.flying.has(`${l.r}:${l.prev}`);
  }
  private placeRings(): void {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    LINKS.forEach((l, k) => {
      const v = this.ringK[k]!;
      const straight = l.prev === l.i - 1;
      const x = slotX(l.i) - PITCH / 2;
      const y = rowY(l.r) + (straight ? 0.12 : -0.2) + (1 - v) * 0.35;
      q.setFromEuler(new THREE.Euler(0.25, 0.45 + (1 - v) * 4, 0));
      const s = v <= 0.001 ? 0 : Math.min(1, v * 1.6);
      m.compose(new THREE.Vector3(x, y, CARD_Z + 0.03 + (1 - v) * 0.3), q, new THREE.Vector3(s, s, s));
      this.rings.setMatrixAt(k, m);
    });
    this.rings.instanceMatrix.needsUpdate = true;
  }
  update(dt: number): void {
    let ch = false;
    LINKS.forEach((l, k) => {
      const to = this.linked(l) ? 1 : 0;
      const v = this.ringK[k]!;
      if (v === to) return;
      this.ringK[k] = to ? Math.min(1, v + dt * 2.6) : 0;
      ch = true;
    });
    if (ch) this.placeRings();
  }
}

// ───────── 앞 탁자: 두 접시 저울 + 카드 상자 ─────────

export const TABLE_Y = 0.36;
export const TABLE_Z = 0.95;
export const PLATE_X = 1.05;
export const BAL_X = 0.1;
export const FIX_X = 2.42;
export const BOX_POS: [number, number, number] = [-2.25, TABLE_Y + 0.2, TABLE_Z];
const BEAM_Y = 1.3;
const HANG = 0.7;

/** 저울 색(반사할 것이 적은 전용 장면에서도 노랗게 보이도록 금속성을 낮춘 황동) */
const gold = (c: Ctx): THREE.Material => c.P.get('cg:gold', () => new THREE.MeshStandardMaterial({ color: 0xdcae48, metalness: 0.25, roughness: 0.4 }));

function tableStatic(c: Ctx, live: boolean): THREE.Group {
  const g = new THREE.Group();
  const M = c.M;
  g.add(box(M.woodLight, [6.0, 0.05, 0.7], [RACK_CX, TABLE_Y - 0.025, TABLE_Z]), box(M.wood, [5.8, TABLE_Y - 0.05, 0.5], [RACK_CX, (TABLE_Y - 0.05) / 2, TABLE_Z - 0.05]));
  // 저울 기둥
  g.add(cyl(gold(c), 0.17, 0.04, [BAL_X, TABLE_Y + 0.02, TABLE_Z], 'y', 28), cyl(gold(c), 0.028, BEAM_Y - TABLE_Y, [BAL_X, (BEAM_Y + TABLE_Y) / 2, TABLE_Z], 'y', 14));
  // 카드 상자 + 꽂힌 카드
  const [bx, , bz] = BOX_POS;
  for (const dz of [-0.15, 0.15]) g.add(box(M.woodDark, [0.66, 0.24, 0.03], [bx, TABLE_Y + 0.12, bz + dz]));
  for (const dx of [-0.32, 0.32]) g.add(box(M.woodDark, [0.03, 0.24, 0.3], [bx + dx, TABLE_Y + 0.12, bz]));
  for (let i = 0; i < 5; i++) {
    const k = box(M.paper, [0.54, 0.34, 0.012], [bx + (i % 2) * 0.03, TABLE_Y + 0.24 + (i % 3) * 0.02, bz - 0.1 + i * 0.045]);
    k.rotation.x = -0.12;
    g.add(k);
  }
  // 고친 일 받침
  g.add(box(M.woodDark, [0.86, 0.05, 0.3], [FIX_X, TABLE_Y + 0.025, TABLE_Z]), box(M.woodDark, [0.8, 0.03, 0.05], [FIX_X, TABLE_Y + 0.065, TABLE_Z + 0.07]));
  if (!live) g.add(balance(c));
  return g;
}

/** 저울의 도는 부분(대 + 두 접시). 원점 = 대의 가운데 */
function balance(c: Ctx): THREE.Group {
  const g = new THREE.Group();
  g.position.set(BAL_X, BEAM_Y, TABLE_Z);
  g.add(box(gold(c), [PLATE_X * 2 + 0.08, 0.035, 0.03], [0, 0, 0]), cyl(gold(c), 0.05, 0.08, [0, 0, 0], 'z', 18));
  for (const s of [-1, 1]) g.add(dish(c, s));
  return g;
}
function dish(c: Ctx, s: number): THREE.Group {
  const d = new THREE.Group();
  d.position.set(s * PLATE_X, 0, 0);
  for (const [x, z] of [
    [-0.4, -0.14],
    [0.4, -0.14],
    [-0.4, 0.14],
    [0.4, 0.14]
  ] as const)
    d.add(rod([0, 0, 0], [x, -HANG, z], 0.007, gold(c), 6));
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.38, 0.045, 32), s < 0 ? c.M.green : c.M.red);
  p.scale.z = 0.42;
  p.position.y = -HANG - 0.02;
  d.add(p);
  return d;
}

const labels = (): { text: string; pos: [number, number, number]; color?: number }[] => [
  { text: CHAIN.goodPlate, pos: [BAL_X - PLATE_X, TABLE_Y - 0.14, TABLE_Z + 0.36], color: 0x2f9a5a },
  { text: CHAIN.badPlate, pos: [BAL_X + PLATE_X, TABLE_Y - 0.14, TABLE_Z + 0.36], color: 0xd0503a },
  { text: CHAIN.fixSlot, pos: [FIX_X, TABLE_Y - 0.14, TABLE_Z + 0.36], color: 0x3d7fd0 },
  { text: CHAIN.box, pos: [BOX_POS[0], TABLE_Y - 0.14, TABLE_Z + 0.36], color: CG_COLOR }
];

/** 방 안 겉모습: 줄마다 첫 카드 둘이 걸린 선반 + 탁자 + 저울(움직이지 않음) */
export function buildRoomShelf(c: Ctx): THREE.Group {
  const g = new THREE.Group();
  const rack = new Rack(c, { placed: ROWS.map((r) => r.map((_, i) => i < 2)), fin: ROWS.map(() => false), active: -1, easy: false });
  g.add(rack.group);
  const t = tableStatic(c, false);
  collapseKeep(t, []);
  g.add(t);
  const tag = tagSheet([{ text: CHAIN.shelfTag, pos: [RACK_CX, PY1 + 0.36, 0.1], color: CG_COLOR }], 0.24);
  g.add(tag);
  return g;
}

export interface PlateView {
  good: string | null;
  bad: string | null;
  fix: string | null;
}

export interface ChainScene {
  group: THREE.Group;
  rack: Rack;
  /** 날아가는 카드 */
  fly: THREE.Group;
  flyBoard: Board;
  setFly(card: Card, color: number): void;
  marker: Marker;
  /** 저울 기울기 목표(−1 왼쪽 무거움 ~ 1 오른쪽 무거움) */
  tilt: number;
  setPlates(v: PlateView): void;
  /** 한 줄 정리 화살표(놓은 글). null 이면 저울을 보임 */
  setSummary(words: string[] | null): void;
  /** 누를 수 있는 접시(이름 good·bad·fix) */
  picks: THREE.Object3D[];
  update(dt: number, t: number): void;
}

export function buildChainScene(c: Ctx, st: RackState): ChainScene {
  const g = new THREE.Group();
  g.name = 'cg:chainRoom';
  g.position.copy(ORIGIN);
  g.visible = false;
  // 배경: 벽 한 장(빛을 받지 않음)과 바닥
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 26), new THREE.MeshBasicMaterial({ color: c.bright ? 0xdfe9e4 : 0x18211e, toneMapped: false }));
  wall.position.set(0, 8, -0.5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: c.bright ? 0xb9a486 : 0x2a241c, toneMapped: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 14.5;
  g.add(wall, floor);
  g.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, c.bright ? 2.4 : 1.7));
  const sun = new THREE.DirectionalLight(0xfff2de, 1.9);
  sun.position.set(-2, 6, 6);
  g.add(sun, sun.target);
  const rack = new Rack(c, st);
  g.add(rack.group);
  const stat = tableStatic(c, true);
  collapseKeep(stat, []);
  g.add(stat);
  // 저울(도는 부분): 대는 기울고 접시는 늘 아래로 매달림
  const beam = new THREE.Group();
  beam.position.set(BAL_X, BEAM_Y, TABLE_Z);
  beam.add(box(gold(c), [PLATE_X * 2 + 0.08, 0.035, 0.03], [0, 0, 0]), cyl(gold(c), 0.05, 0.08, [0, 0, 0], 'z', 18));
  collapseKeep(beam, []);
  const dishes = [-1, 1].map((s) => {
    const d = dish(c, s);
    collapseKeep(d, []);
    g.add(d);
    return d;
  });
  g.add(beam);
  // 접시 위 카드 셋: 한 장짜리 글 판을 나눠 쓴다
  let pv: PlateView = { good: null, bad: null, fix: null };
  const pBoards = (['good', 'bad', 'fix'] as const).map((k) => {
    const b = new Board(512, 296, 0.83, 0.48, (q, w, h) => {
      const text = pv[k];
      if (text) drawCard(q, { key: k, text }, k === 'good' ? 0x2f9a5a : k === 'bad' ? 0xd0503a : 0x3d7fd0, 0, 0, w, h);
    });
    b.mesh.visible = false;
    return b;
  });
  dishes[0]!.add(pBoards[0]!.mesh);
  dishes[1]!.add(pBoards[1]!.mesh);
  for (const b of [pBoards[0]!, pBoards[1]!]) b.mesh.position.set(0, -HANG + 0.25, 0.17); // 접시 줄보다 앞(글이 줄에 가리지 않게)
  pBoards[2]!.mesh.position.set(FIX_X, TABLE_Y + 0.3, TABLE_Z + 0.03);
  g.add(pBoards[2]!.mesh);
  const tags = tagSheet(labels(), 0.105);
  g.add(tags);
  // 누르는 자리(보이지 않는 상자)
  const inv = new THREE.MeshBasicMaterial({ visible: false });
  const picks = (
    [
      ['good', BAL_X - PLATE_X],
      ['bad', BAL_X + PLATE_X],
      ['fix', FIX_X]
    ] as const
  ).map(([name, x]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.5), inv);
    m.position.set(x, 0.78, TABLE_Z);
    m.name = name;
    g.add(m);
    return m;
  });
  // 날아가는 카드
  const fly = new THREE.Group();
  let flyCard: { card: Card; color: number } | null = null;
  const flyBoard = new Board(512, Math.round((512 * CH) / CW), CW, CH, (q, w, h) => {
    if (flyCard) drawCard(q, flyCard.card, flyCard.color, 0, 0, w, h);
  });
  flyBoard.mesh.position.z = 0.032;
  fly.add(flyBoard.mesh, box(c.M.paper, [CW, CH, 0.06], [0, 0, 0]));
  fly.visible = false;
  g.add(fly);
  // 한 줄 정리 화살표
  let words: string[] | null = null;
  const AW = 5.6;
  const AH = 0.98;
  const arrow = new Board(2048, Math.round((2048 * AH) / AW), AW, AH, (q, w, h) => {
    if (!words) return;
    q.fillStyle = '#1f6a5a';
    q.beginPath();
    q.moveTo(0, h * 0.14);
    q.lineTo(w * 0.93, h * 0.14);
    q.lineTo(w * 0.93, 0);
    q.lineTo(w, h / 2);
    q.lineTo(w * 0.93, h);
    q.lineTo(w * 0.93, h * 0.86);
    q.lineTo(0, h * 0.86);
    q.fill();
    const n = CHAIN.summary.length;
    const bw = (w * 0.92) / n;
    for (let i = 0; i < n; i++) {
      const t = words[i];
      q.fillStyle = t ? '#fbf4e2' : 'rgba(255,255,255,.18)';
      roundRect(q, i * bw + 12, h * 0.22, bw - 24, h * 0.56, 14);
      q.fill();
      if (t) fitText(q, t, i * bw + 26, h * 0.22, bw - 52, h * 0.56, 58, '#22261f', 900);
      else fitText(q, `${i + 1}`, i * bw + 26, h * 0.22, bw - 52, h * 0.56, 70, 'rgba(255,255,255,.7)', 900);
    }
  });
  (arrow.mesh.material as THREE.MeshBasicMaterial).transparent = true;
  arrow.mesh.position.set(RACK_CX, 0.92, TABLE_Z + 0.25);
  arrow.mesh.visible = false;
  g.add(arrow.mesh);
  const marker = new Marker(0.24);
  let tiltNow = 0;
  const S2: ChainScene = {
    group: g,
    rack,
    fly,
    flyBoard,
    setFly(card, color) {
      flyCard = { card, color };
      flyBoard.redraw();
    },
    marker,
    tilt: 0,
    setPlates(v) {
      pv = { ...v };
      (['good', 'bad', 'fix'] as const).forEach((k, i) => {
        pBoards[i]!.mesh.visible = !!pv[k];
        if (pv[k]) pBoards[i]!.redraw();
      });
    },
    setSummary(w) {
      words = w ? [...w] : null;
      arrow.mesh.visible = !!w;
      if (w) arrow.redraw();
      beam.visible = !w;
      for (const d of dishes) d.visible = !w;
      tags.visible = !w;
      if (w) for (const b of pBoards) b.mesh.visible = false;
    },
    picks,
    update(dt, t) {
      rack.update(dt);
      marker.update(t);
      tiltNow += (S2.tilt - tiltNow) * (1 - Math.exp(-4 * dt));
      const a = -tiltNow * 0.13;
      beam.rotation.z = a;
      dishes.forEach((d, i) => {
        const s = i ? 1 : -1;
        d.position.set(BAL_X + s * PLATE_X * Math.cos(a), BEAM_Y + s * PLATE_X * Math.sin(a), TABLE_Z);
      });
    }
  };
  return S2;
}
