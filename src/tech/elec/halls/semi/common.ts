// 전자의 시대 관 공통 도우미 — 색·재질, 받침 위 좌표(Frame), 이름표, 그림판, 전선·빛 알갱이(회로), 물결 그림판, 사진 액자, 전시 조명, 체험 틀(StationLab).
// 부품 도감의 관(../parts/common.ts)을 옮겨 적어 이 관에 맞게 고쳤다 — 같은 이름의 도우미는 같은 일을 한다. 다른 점: 도감 카드 대신 여섯 물음, 물결 그림판(Scope), 색 점 묶음(Dots).
//
//   움직이지 않는 것은 c.statics(Frame.S)에 넣는다 — index.ts 가 관을 다 지은 뒤 한 번에 합친다(그리기 호출 몇 번으로 끝난다).
//   함께 움직이는 덩어리는 rigid([[기하, 재질], …]) 로 묶어 그리기 호출 1 로 만든다.
//   이름표는 c.titles(전시대 제목)·c.labels(모형 이름표)에 모았다가 한 판으로.
//   빛 알갱이는 관 전체가 InstancedMesh 하나(BeadPool)를 나눠 쓴다. 닫힌 길(Flow)만 흐른다 — 부르는 쪽이 매 프레임 run(빠르기)를 부르고, 0 이면 그 프레임부터 알갱이가 모두 사라진다.
//   체험: new StationLab(c, spec) 가 창(쉬움/보통 · 조작 칸 · 안내 · 결과 · 시범 보기 · 처음부터 · 설명 · 여섯 물음 · 사진)을 짓는다.
// 창 꾸밈 클래스는 「se-」 로 시작한다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { sfx } from '../../../../musk/kit/audio';
import { noteEl, type NoteKey } from '../../../shared/note';
import { sixCard } from '../../../shared/sixCard';
import { photoFigure, photoFrame, photosFor, type PhotoInfo } from '../../../shared/photo';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { ELEC_PHOTOS } from '../../photos';
import { ROOM_D, ROOM_W, type Slot } from './zone';
import { UI, type StationText } from './data';

/** 관 주제색: 청록 + 옅은 청록(registry 의 semi 색과 같다) */
export const SEMI_COLOR = 0x2a8fa8;
export const SEMI_2 = 0xd3eef4;
/** 구역 색: A 달아오른 주황 → B 청록 → C 파랑 → D 보라 */
export const A_COLOR = 0xd9742c;
export const B_COLOR = 0x2a8fa8;
export const C_COLOR = 0x3f6fd0;
export const D_COLOR = 0x8a5cc4;
export const ZONE_COLOR: Record<Slot['zone'], number> = { A: A_COLOR, B: B_COLOR, C: C_COLOR, D: D_COLOR };
/** 엔형(파랑)·피형(주황) 반도체 조각 색 — 트랜지스터·반도체 전시대가 함께 쓴다 */
export const N_TYPE = 0x4d8fd8;
export const P_TYPE = 0xe2934a;

export type P3 = [number, number, number];
export type View = { pos: P3; target: P3 };

/** 같은 이름 재질을 하나로 */
export class Palette {
  private map = new Map<string, THREE.Material>();
  get<T extends THREE.Material>(name: string, make: () => T): T {
    let m = this.map.get(name);
    if (!m) {
      m = make();
      m.name = name;
      this.map.set(name, m);
    }
    return m as T;
  }
}

export interface Ctx {
  kit: HallKit;
  P: Palette;
  statics: THREE.Group;
  bright: boolean;
  M: ReturnType<typeof shared>;
  titles: TagBag;
  labels: TagBag;
  beads: BeadPool;
}

/** 어두운 모드에서만 색을 낮춘다(어두운 모드는 화면을 밝게 올려 그려서 밝은 색이 날아간다) */
export function dimIf(hex: number, bright: boolean, k = 0.62): THREE.Color {
  const col = new THREE.Color(hex);
  return bright ? col : col.multiplyScalar(k);
}

function shared(P: Palette, bright: boolean) {
  const s = (name: string, color: number, metalness: number, roughness: number, k = 0.7): THREE.MeshStandardMaterial =>
    P.get(`semi:${name}`, () => new THREE.MeshStandardMaterial({ color: dimIf(color, bright, k), metalness, roughness }));
  return {
    plinth: s('plinth', bright ? 0xdbe5ea : 0x262f36, 0.05, 0.5, 1),
    plinthTop: s('plinthTop', bright ? 0xecf2f5 : 0x1e262c, 0.03, 0.6, 1),
    foot: s('foot', 0x24323a, 0.3, 0.5),
    /** 회로 받침판(짙은 청록) */
    pcb: s('pcb', 0x1f6b7c, 0.05, 0.6),
    pcbDark: s('pcbDark', 0x153c48, 0.05, 0.6),
    grey: s('grey', 0xa5b0b6, 0.1, 0.6),
    lead: s('lead', 0xc3c9cc, 0.6, 0.35),
    gold: s('gold', 0xe0b23c, 0.65, 0.3, 0.85),
    silicon: s('silicon', 0x6d7f94, 0.45, 0.3),
    nType: s('nType', N_TYPE, 0.1, 0.45, 0.85),
    pType: s('pType', P_TYPE, 0.1, 0.45, 0.85),
    glowA: P.get('semi:glowA', () => emissive(A_COLOR, bright ? 1.6 : 2.6)),
    glowB: P.get('semi:glowB', () => emissive(B_COLOR, bright ? 1.6 : 2.6)),
    glowC: P.get('semi:glowC', () => emissive(C_COLOR, bright ? 1.6 : 2.6)),
    glowD: P.get('semi:glowD', () => emissive(D_COLOR, bright ? 1.6 : 2.6)),
    lens: P.get('semi:lens', () => emissive(0xf4faff, 5)),
    copper: s('copper', 0xc87533, 0.55, 0.36, 0.85),
    brass: s('brass', 0xcfa24a, 0.6, 0.34),
    steel: s('steel', 0x8e979f, 0.6, 0.4),
    dark: s('dark', 0x2c2f33, 0.3, 0.5),
    black: s('black', 0x17191c, 0.1, 0.6),
    wood: s('wood', 0x9a683a, 0, 0.6),
    cream: s('cream', 0xf1e7d2, 0, 0.7),
    white: s('white', 0xf6f5f1, 0, 0.6),
    red: s('red', 0xc8443a, 0.1, 0.45, 0.85),
    blue: s('blue', 0x3f6fb8, 0.1, 0.45, 0.85),
    green: s('green', 0x4d8a54, 0, 0.7),
    /** 전선(구리빛 — 다른 관의 회로 길과 같은 색) */
    wire: s('wire', 0xb4652a, 0.4, 0.45, 0.85),
    glass: P.get('semi:glass', () => new THREE.MeshStandardMaterial({ color: 0xbfdcea, metalness: 0.15, roughness: 0.06, transparent: true, opacity: 0.2, depthWrite: false }))
  };
}

export function makeCtx(kit: HallKit): Ctx {
  const P = new Palette();
  const statics = new THREE.Group();
  statics.name = 'semi:statics';
  kit.root.add(statics);
  return { kit, P, statics, bright: kit.bright, M: shared(P, kit.bright), titles: new TagBag(0.09), labels: new TagBag(0.05), beads: new BeadPool(kit.root, kit.bright) };
}

// ───────── 셈 ─────────

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const ease = (v: number, to: number, dt: number, k = 4): number => v + (to - v) * (1 - Math.exp(-k * dt));

// ───────── 기하 ─────────

export function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
    g.dispose();
    return n;
  });
  const out = mergeGeometries(flat, false);
  for (const g of flat) g.dispose();
  return out ?? new THREE.BufferGeometry();
}
/** 상자(가운데 x,y,z) */
export function boxG(w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}
/** 세운 원기둥(밑면이 y) */
export function cylG(rt: number, rb: number, h: number, x = 0, y = 0, z = 0, seg = 20): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y + h / 2, z);
}
/** 눕힌 원기둥(축 = x, 가운데 x,y,z) */
export function cylX(r: number, len: number, x: number, y: number, z: number, seg = 20): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2).translate(x, y, z);
}
/** 두 점을 잇는 둥근 막대 */
export function rodG(a: P3, b: P3, r: number, seg = 8): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, va.distanceTo(vb), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()));
  const m = va.add(vb).multiplyScalar(0.5);
  return g.translate(m.x, m.y, m.z);
}
/** 꺾인 전선(마디마다 둥근 이음) */
export function wireG(pts: P3[], r = 0.011): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < pts.length - 1; i++) list.push(rodG(pts[i]!, pts[i + 1]!, r, 7));
  for (const p of pts) list.push(new THREE.SphereGeometry(r * 1.12, 7, 5).translate(...p));
  return mergeGeos(list);
}

/** 함께 움직이는 덩어리 하나(재질이 여럿이어도 그리기 호출 1) */
export function rigid(parts: [THREE.BufferGeometry, THREE.Material][]): THREE.Group {
  const g = new THREE.Group();
  for (const [geo, mat] of parts) g.add(new THREE.Mesh(geo, mat));
  mergeStatic(g);
  collapseStatics(g);
  return g;
}

/** 전지 한 줄(+x 끝이 +). 길이 len, 마디 n 개 */
export function batteryParts(M: Ctx['M'], n: number, x: number, y: number, z: number, len = 0.24, r = 0.05): [THREE.BufferGeometry, THREE.Material][] {
  const body: THREE.BufferGeometry[] = [];
  const cap: THREE.BufferGeometry[] = [];
  const nub: THREE.BufferGeometry[] = [];
  const total = n * len;
  for (let i = 0; i < n; i++) {
    const x0 = x - total / 2 + i * len;
    body.push(cylX(r, len * 0.62, x0 + len * 0.31, y, z));
    cap.push(cylX(r * 1.005, len * 0.3, x0 + len * 0.77, y, z));
    nub.push(cylX(r * 0.4, len * 0.08, x0 + len * 0.96, y, z));
  }
  return [
    [mergeGeos(body), M.dark],
    [mergeGeos(cap), M.brass],
    [mergeGeos(nub), M.steel]
  ];
}

// ───────── 받침 위 좌표 ─────────

/** 로컬 x = 보는 사람의 오른쪽, z = 보는 사람 쪽(통로), y = 받침 윗면에서 위로 */
export interface Frame {
  g: THREE.Group;
  top: number;
  slot: Slot;
  W(lx: number, y: number, lz: number): P3;
  /** 움직이지 않는 메시를 정적 묶음에 */
  S(geo: THREE.BufferGeometry, mat: THREE.Material, lx?: number, ly?: number, lz?: number): void;
  label(text: string, lx: number, y: number, lz: number): void;
  view(dist: number, h: number, ty: number, side?: number, tside?: number): View;
}

export function frameOf(c: Ctx, s: Slot, top: number): Frame {
  const [x, z] = s.pos;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = new THREE.Group();
  g.name = `semi:model:${s.id}`;
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  g.updateMatrixWorld(true);
  const W = (lx: number, y: number, lz: number): P3 => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  const color = ZONE_COLOR[s.zone];
  return {
    g,
    top,
    slot: s,
    W,
    S(geo, mat, lx = 0, ly = 0, lz = 0) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...W(lx, ly, lz));
      m.rotation.y = s.yaw;
      c.statics.add(m);
    },
    label(text, lx, y, lz) {
      c.labels.add(text, W(lx, y, lz), { yaw: s.yaw, color });
    },
    view(dist, h, ty, side = 0, tside = side) {
      return { pos: W(side, h, dist), target: W(tside, ty, 0) };
    }
  };
}

const PLINTH_H = 0.8;
/** 네모 받침 + 앞면 제목 이름표 + 충돌. 윗면 높이를 돌려준다 */
export function plinth(c: Ctx, s: Slot, t: StationText): number {
  const [x, z] = s.pos;
  const h = PLINTH_H;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, 0, z);
    c.statics.add(m);
  };
  add(boxG(s.hw * 2, h - 0.11, s.hd * 2, 0, 0.08 + (h - 0.11) / 2, 0), c.M.plinth);
  add(boxG(s.hw * 2 - 0.1, 0.08, s.hd * 2 - 0.1, 0, 0.04, 0), c.M.foot);
  add(boxG(s.hw * 2 + 0.04, 0.03, s.hd * 2 + 0.04, 0, h - 0.015, 0), c.M.plinthTop);
  const glow = c.M[`glow${s.zone}` as 'glowA'];
  add(mergeGeos([boxG(s.hw * 2 - 0.1, 0.02, 0.02, 0, 0.07, s.hd - 0.045), boxG(s.hw * 2 - 0.1, 0.02, 0.02, 0, 0.07, -s.hd + 0.045)]), glow);
  c.kit.collider.addBox(x, z, s.hw + 0.1, s.hd + 0.1);
  const f = Math.cos(s.yaw);
  const color = ZONE_COLOR[s.zone];
  c.titles.add(t.title, [x, h - 0.24, z + f * (s.hd + 0.012)], { yaw: s.yaw, color });
  if (t.part) c.titles.add(t.part, [x, h - 0.42, z + f * (s.hd + 0.012)], { yaw: s.yaw, color });
  return h;
}

/** 전시 조명(등기구는 정적 묶음으로) */
export function light(c: Ctx, from: P3, to: P3, o: { color?: number; intensity?: number; angle?: number; shadow?: boolean } = {}): void {
  const s = new THREE.SpotLight(o.color ?? 0xfff6ea, (o.intensity ?? 90) * (c.bright ? 1.9 : 1.15), 0, o.angle ?? 0.42, 0.5, 2);
  s.position.set(...from);
  s.target.position.set(...to);
  if (o.shadow && c.kit.quality === 'high' && c.kit.shadowBudget > 0) {
    c.kit.shadowBudget--;
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.bias = -0.0004;
    s.shadow.normalBias = 0.03;
  }
  c.kit.root.add(s, s.target);
  const fix = new THREE.Group();
  fix.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.24, 12), c.M.black));
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), c.M.lens);
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -0.121;
  fix.add(lens);
  fix.position.set(from[0], from[1] + 0.1, from[2]);
  fix.lookAt(...to);
  fix.rotateX(-Math.PI / 2);
  c.statics.add(fix);
}

// ───────── 이름표 ─────────

/** h = 이 이름표만의 글자 높이(없으면 판의 높이) */
export type TagItem = { text: string; pos: P3; yaw?: number; color?: number; h?: number };

/** 여러 이름표를 한 텍스처로(그리기 호출 1). 판은 +z 를 본다(yaw 로 돌림). 한 면만 그린다 */
export function tagSheet(items: TagItem[], h: number): THREE.Mesh {
  const px = 52;
  const rowH = px + 28;
  const cv = document.createElement('canvas');
  const g0 = cv.getContext('2d')!;
  g0.font = `800 ${px}px ${FONT}`;
  // 이름표가 몇 장뿐인 판은 작은 그림으로
  const W = items.length > 4 ? 2048 : 1024;
  const widths = items.map((it) => Math.min(W, Math.ceil(g0.measureText(it.text).width) + 46));
  const place: { x: number; y: number; w: number }[] = [];
  let x = 0;
  let y = 0;
  for (const w of widths) {
    if (x + w > W) {
      x = 0;
      y += rowH + 4;
    }
    place.push({ x, y, w });
    x += w + 4;
  }
  const Hc = 1 << Math.ceil(Math.log2(y + rowH + 4));
  cv.width = W;
  cv.height = Hc;
  const g = cv.getContext('2d')!;
  items.forEach((it, i) => {
    const p = place[i]!;
    g.fillStyle = '#0f1d25';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? SEMI_COLOR);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#f4f9fb';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(it.text, p.x + 24, p.y + rowH / 2 + 2);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const geos = items.map((it, i) => {
    const p = place[i]!;
    const hh = (it.h ?? h) * (rowH / px);
    const geo = new THREE.PlaneGeometry((hh * p.w) / rowH, hh);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.x + uv.getX(k) * p.w) / W, 1 - (p.y + (1 - uv.getY(k)) * rowH) / Hc);
    if (it.yaw) geo.rotateY(it.yaw);
    return geo.translate(...it.pos);
  });
  const m = new THREE.Mesh(mergeGeos(geos), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.FrontSide, toneMapped: false }));
  m.renderOrder = 3;
  return m;
}

export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: P3, o: { yaw?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name: string): void {
    if (!this.items.length) return;
    const m = tagSheet(this.items, this.h);
    m.name = name;
    parent.add(m);
    this.items = [];
  }
}

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 다시 그릴 수 있는 그림판(앞면 +z, 조명을 받지 않음) */
export class Board {
  readonly mesh: THREE.Mesh;
  private g: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  constructor(
    readonly pw: number,
    readonly ph: number,
    w: number,
    h: number,
    private draw: (g: CanvasRenderingContext2D, w: number, h: number) => void
  ) {
    const cv = document.createElement('canvas');
    cv.width = pw;
    cv.height = ph;
    this.g = cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
    this.redraw();
  }
  private key = '';
  /** 상태 글쇠가 바뀐 프레임에만 다시 그린다 */
  sync(key: string): void {
    if (key === this.key) return;
    this.key = key;
    this.redraw();
  }
  redraw(): void {
    this.g.clearRect(0, 0, this.pw, this.ph);
    this.draw(this.g, this.pw, this.ph);
    this.tex.needsUpdate = true;
  }
}

/** 숫자판(전류계 등): 글이 바뀔 때만 다시 그린다 */
export class Readout {
  readonly mesh: THREE.Mesh;
  private b: Board;
  private t = '';
  constructor(w: number, h: number, color = '#ffd98a') {
    this.b = new Board(256, Math.round((256 * h) / w), w, h, (g, W, H) => {
      g.fillStyle = '#10161a';
      g.fillRect(0, 0, W, H);
      g.fillStyle = color;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      let fs = Math.round(H * 0.66);
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 20 && g.measureText(this.t).width > W - 20) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(this.t, W / 2, H / 2 + 2);
    });
    this.mesh = this.b.mesh;
  }
  set(t: string): void {
    if (t === this.t) return;
    this.t = t;
    this.b.redraw();
  }
}

/** 모눈 바탕(회로도·물결 그림판이 함께 쓴다) */
export function gridPaper(g: CanvasRenderingContext2D, W: number, H: number, bright: boolean, color: number): void {
  g.fillStyle = bright ? '#f4f9fb' : '#cfd9de';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(42,143,168,.15)';
  g.lineWidth = 2;
  for (let x = 32; x < W; x += 32) g.strokeRect(x, -5, 0.01, H + 10);
  for (let q = 32; q < H; q += 32) g.strokeRect(-5, q, W + 10, 0.01);
  g.strokeStyle = css(color);
  g.lineWidth = 12;
  g.strokeRect(6, 6, W - 12, H - 12);
}

/** 판을 받침 위에 세운다(뒤판과 다리는 정적 묶음). y = 판 가운데 높이 */
export function standBoard(c: Ctx, f: Frame, b: Board, lx: number, w: number, h: number, o: { y?: number; lz?: number } = {}): void {
  const y = o.y ?? 0.34 + h / 2;
  const lz = o.lz ?? -0.56;
  b.mesh.position.set(lx, y, lz + 0.017);
  f.g.add(b.mesh);
  f.S(boxG(w + 0.05, h + 0.05, 0.03, lx, y, lz), c.M.steel);
  f.S(mergeGeos([-1, 1].map((s) => boxG(0.04, y - h / 2, 0.04, lx + s * w * 0.4, (y - h / 2) / 2, lz - 0.01))), c.M.steel);
}

/** 회로도 판(기호는 sym.ts): 모형 뒤에 세운 밝은 모눈 판. lx = 판 가운데 */
export function schemBoard(c: Ctx, f: Frame, lx: number, w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, o: { y?: number; lz?: number } = {}): Board {
  const pw = 1024;
  const b = new Board(pw, Math.round((pw * h) / w), w, h, (g, W, H) => {
    gridPaper(g, W, H, c.bright, ZONE_COLOR[f.slot.zone]);
    draw(g, W, H);
  });
  standBoard(c, f, b, lx, w, h, o);
  return b;
}

/** 물결 그림판: 위아래 두 칸에 지난 몇 초의 값(−1~1)을 그린다. 재는 동안에만 다시 그린다 */
export class Scope {
  readonly board: Board;
  private a: number[] = [];
  private b: number[] = [];
  private acc = 0;
  private dirty = false;
  names: [string, string];
  static readonly N = 150;
  constructor(
    c: Ctx,
    w: number,
    h: number,
    color: number,
    names: [string, string],
    readonly zeroText: string,
    /** 위아래 두 물결의 색 */
    readonly inks: [string, string] = ['#2f7fc0', '#d8621c']
  ) {
    this.names = names;
    const pw = 768;
    this.board = new Board(pw, Math.round((pw * h) / w), w, h, (g, W, H) => {
      gridPaper(g, W, H, c.bright, color);
      const hh = (H - 24) / 2;
      [this.a, this.b].forEach((list, i) => {
        const y0 = 12 + i * hh;
        const mid = y0 + hh * 0.58;
        const amp = hh * 0.33;
        g.fillStyle = this.inks[i]!;
        g.font = `800 30px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillText(this.names[i]!, 26, y0 + 24);
        g.strokeStyle = 'rgba(20,40,50,.5)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(70, mid);
        g.lineTo(W - 24, mid);
        g.stroke();
        g.fillStyle = '#2b4450';
        g.font = `700 26px ${FONT}`;
        g.fillText(this.zeroText, 30, mid);
        if (!list.length) return;
        g.strokeStyle = this.inks[i]!;
        g.lineWidth = 7;
        g.lineJoin = 'round';
        g.beginPath();
        const dx = (W - 100) / (Scope.N - 1);
        const from = Scope.N - list.length;
        list.forEach((v, k) => {
          const x = 74 + (from + k) * dx;
          if (k) g.lineTo(x, mid - v * amp);
          else g.moveTo(x, mid - v * amp);
        });
        g.stroke();
      });
    });
    this.cam = c.kit.camera;
  }
  private cam: THREE.Camera;
  private at = new THREE.Vector3();
  clear(): void {
    if (!this.a.length) return;
    this.a = [];
    this.b = [];
    this.board.redraw();
  }
  /** 매 프레임. 1초에 50번 값을 적는다(그림판 폭 = 3초) */
  push(dt: number, a: number, b: number): void {
    // 멀리 있는 그림판은 그대로 둔다(그림을 다시 올리는 일을 줄인다)
    if (this.board.mesh.getWorldPosition(this.at).distanceToSquared(this.cam.position) > 100) return;
    this.acc += dt;
    // 한 프레임에 여러 점을 적을 때는 앞 값에서 지금 값까지 고르게 잇는다(물결이 층지지 않게)
    const n = Math.floor(this.acc / 0.02);
    const a0 = this.a[this.a.length - 1] ?? a;
    const b0 = this.b[this.b.length - 1] ?? b;
    for (let i = 1; i <= n; i++) {
      this.a.push(a0 + ((a - a0) * i) / n);
      this.b.push(b0 + ((b - b0) * i) / n);
      this.dirty = true;
    }
    this.acc -= n * 0.02;
    if (this.a.length > Scope.N) {
      this.a.splice(0, this.a.length - Scope.N);
      this.b.splice(0, this.b.length - Scope.N);
    }
    if (this.dirty) {
      this.dirty = false;
      this.board.redraw();
    }
  }
}

// ───────── 빛 알갱이 ─────────

const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

/** 관 전체가 나눠 쓰는 빛 알갱이(그리기 호출 1) */
export class BeadPool {
  readonly mesh: THREE.InstancedMesh;
  private used = 0;
  private m = new THREE.Matrix4();
  constructor(parent: THREE.Object3D, bright: boolean, cap = 600) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshBasicMaterial({ color: bright ? 0xff8a14 : 0xffc04a, toneMapped: false }), cap);
    this.mesh.name = 'semi:beads';
    this.mesh.frustumCulled = false;
    for (let i = 0; i < cap; i++) this.mesh.setMatrixAt(i, HIDE);
    parent.add(this.mesh);
  }
  take(n: number): number {
    const at = this.used;
    this.used += n;
    if (this.used > this.mesh.instanceMatrix.count) throw new Error('beads');
    this.mesh.count = this.used;
    return at;
  }
  put(i: number, p: THREE.Vector3, r: number): void {
    if (r <= 0.0001) this.mesh.setMatrixAt(i, HIDE);
    else this.mesh.setMatrixAt(i, this.m.makeScale(r, r, r).setPosition(p));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 전시대 하나가 쓰는 색 점 묶음(전자·정공 따위, 그리기 호출 1). 부르는 쪽이 매 프레임 at() 으로 자리를 정한다 */
export class Dots {
  readonly mesh: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  constructor(parent: THREE.Object3D, readonly n: number, color: number, private r: number, geo: THREE.BufferGeometry = new THREE.SphereGeometry(1, 12, 9)) {
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color, toneMapped: false }), n);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, HIDE);
    parent.add(this.mesh);
  }
  at(i: number, x: number, y: number, z: number, on = true): void {
    if (on) this.mesh.setMatrixAt(i, this.m.makeScale(this.r, this.r, this.r).setPosition(x, y, z));
    else this.mesh.setMatrixAt(i, HIDE);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 닫힌 길을 도는 빛 알갱이. run(0) 이면 그 프레임부터 하나도 보이지 않는다. 길의 점은 parent(모형 묶음) 좌표 */
export class Flow {
  offset = 0;
  private on = false;
  private drawn = true;
  private pts: THREE.Vector3[] = [];
  private acc: number[] = [];
  private at: number;
  private p = new THREE.Vector3();
  len = 1;
  constructor(
    private pool: BeadPool,
    private n: number,
    path: P3[],
    public frame: THREE.Matrix4 | null,
    private r = 0.02
  ) {
    this.at = pool.take(n);
    this.setPath(path);
  }
  setPath(path: P3[]): void {
    this.pts = path.map((q) => new THREE.Vector3(...q));
    this.pts.push(this.pts[0]!.clone());
    this.acc = [0];
    for (let i = 1; i < this.pts.length; i++) this.acc.push(this.acc[i - 1]! + this.pts[i]!.distanceTo(this.pts[i - 1]!));
    this.len = this.acc[this.acc.length - 1]!;
  }
  /** 길 위 s(m) 자리 */
  point(s: number, out: THREE.Vector3): THREE.Vector3 {
    let v = s % this.len;
    if (v < 0) v += this.len;
    let lo = 0;
    let hi = this.acc.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.acc[mid]! <= v) lo = mid;
      else hi = mid;
    }
    const span = this.acc[hi]! - this.acc[lo]!;
    return out.copy(this.pts[lo]!).lerp(this.pts[hi]!, span > 1e-6 ? (v - this.acc[lo]!) / span : 0);
  }
  /** 매 프레임: 빠르기(m/s, 음수 = 거꾸로) */
  run(dt: number, speed: number): void {
    const on = Math.abs(speed) > 1e-5;
    this.on = on;
    if (!on && !this.drawn) return;
    this.offset = (this.offset + speed * dt) % this.len;
    this.drawn = on;
    for (let i = 0; i < this.n; i++) {
      if (on) {
        this.point(this.offset + (i / this.n) * this.len, this.p);
        if (this.frame) this.p.applyMatrix4(this.frame);
      }
      this.pool.put(this.at + i, this.p, on ? this.r : 0);
    }
  }
  get running(): boolean {
    return this.on;
  }
}

// ───────── 사진 ─────────

/** 상표 글자가 크게 읽혀 걸지 않는 사진(README 「사진」 절) */
const SKIP_PHOTO = new Set(['semi-tube-wd12-tube']);
export const photosOf = (id: string): PhotoInfo[] => photosFor(ELEC_PHOTOS, id).filter((p) => !SKIP_PHOTO.has(p.id));

/** 받침 위 사진 액자(제목 이름표 + 출처 글). lx·lz = 모형 좌표, y = 액자 가운데 높이 */
export function photoStand(c: Ctx, f: Frame, o: { lx: number; lz?: number; y?: number; width?: number; index?: number }): void {
  const p = photosOf(f.slot.id)[o.index ?? 0];
  const width = o.width ?? 0.42;
  const fr = photoFrame('elec', p, { width, bright: c.bright, frameColor: 0x8fa3ac });
  if (!fr || !p?.w || !p.h) return;
  const lz = o.lz ?? -0.6;
  const hh = (width * p.h) / p.w / 2 + 0.035;
  const y = o.y ?? hh + 0.12;
  fr.position.set(...f.W(o.lx, y, lz));
  fr.rotation.y = f.slot.yaw;
  c.kit.root.add(fr);
  fr.updateMatrixWorld(true);
  const [frame, back] = fr.children as THREE.Mesh[];
  for (const [m, mat] of [
    [frame, c.M.steel],
    [back, c.M.white]
  ] as const) {
    if (!m) continue;
    (m.material as THREE.Material).dispose();
    m.material = mat;
    m.removeFromParent();
    m.matrixWorld.decompose(m.position, m.quaternion, m.scale);
    c.statics.add(m);
  }
  // 출처 글 바탕띠: 뒤쪽 벽 무늬와 겹쳐도 읽히게 한다(밝은 방은 어두운 글, 어두운 방은 밝은 글)
  const bd = Math.max(0.03, width * 0.045);
  f.S(boxG(width + bd * 2, 0.07, 0.012, 0, -(width * p.h) / p.w / 2 - bd - 0.035, 0.01), c.bright ? c.M.white : c.M.black, o.lx, y, lz);
  c.labels.add(p.title, f.W(o.lx, y + hh + 0.06, lz + 0.03), { yaw: f.slot.yaw, color: 0x8fa3ac });
  for (const sx of [-width * 0.48, width * 0.48]) f.S(cylG(0.009, 0.009, y - hh + 0.03), c.M.steel, o.lx + sx, 0, lz - 0.03);
}

// ───────── 체험 카메라 ─────────

/** 좁은 화면에서는 더 멀리, 방 밖으로 나가면 위로 올린다 */
export function fitView(v: View): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.4 : 1.3;
  const [tx, ty, tz] = v.target;
  let px = tx + (v.pos[0] - tx) * k;
  let py = ty + (v.pos[1] - ty) * k;
  let pz = tz + (v.pos[2] - tz) * k;
  const D = Math.hypot(px - tx, py - ty, pz - tz);
  const zMax = ROOM_D / 2 - 0.8;
  const xMax = ROOM_W / 2 - 0.8;
  if (Math.abs(pz) > zMax || Math.abs(px) > xMax) {
    pz = Math.max(-zMax, Math.min(zMax, pz));
    px = Math.max(-xMax, Math.min(xMax, px));
    const horiz = Math.hypot(px - tx, pz - tz);
    py = Math.min(5.4, ty + Math.max(py - ty, Math.sqrt(Math.max(0.25, D * D - horiz * horiz))));
  }
  return { pos: [px, py, pz], target: v.target };
}

// ───────── 창 도우미 ─────────

const SE_CSS = `
.se-row{display:flex;gap:6px;flex-wrap:wrap;margin:5px 0}
.se-row .mk-btn{flex:1 1 30%;margin:0;min-height:40px}
.se-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.5;display:none}
.se-res.ok{display:block;background:rgba(60,160,90,.2);border:1px solid rgba(110,210,140,.6)}
.se-res.bad{display:block;background:rgba(200,90,50,.17);border:1px solid rgba(255,150,100,.6)}
.se-res.info{display:block;background:rgba(60,160,190,.15);border:1px solid rgba(110,190,215,.6)}
.se-sec{margin:9px 0 3px;font-size:13px;font-weight:900;opacity:.88}
.se-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(242,194,48,.14);border:1px solid rgba(242,194,48,.5)}
.se-tip:empty{display:none}
.se-pick{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.se-pick button,.se-why button{border-radius:9px;border:1px solid rgba(130,160,175,.65);background:rgba(60,150,180,.1);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:7px 8px;line-height:1.35}
.se-pick button{flex:1 1 28%;min-height:40px}
.se-pick button.sel{background:rgba(242,194,48,.32);border-color:#f2c230}
.se-pick button.done{opacity:.55;border-color:rgba(110,210,140,.75);cursor:default}
.se-why{display:flex;flex-direction:column;gap:5px;margin:6px 0}
.se-why button{text-align:left;min-height:38px}
.se-why button.bad{border-color:#ff8a60;background:rgba(220,90,50,.28)}
.se-why p{margin:0;font-size:13px;font-weight:800}
.se-hint{margin:2px 0 6px}
.se-row .mk-btn:disabled{opacity:.45;cursor:default}
.mk-btn.se-on{background:#35a0ba;color:#04161c;border-color:transparent}
.mk-btn.se-hold{touch-action:none;user-select:none;-webkit-user-select:none}
.se-goal{margin:6px 0;font-weight:900;font-size:15px}
.se-notes{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
@media (max-width:760px){.se-pick button,.se-why button{font-size:12.5px;min-height:36px;padding:5px 6px}.se-row .mk-btn{min-height:36px}}
`;
let cssOn = false;
function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.semi = '1';
  s.textContent = SE_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

// ───────── 체험 틀 ─────────

export interface LabSpec {
  t: StationText;
  color: number;
  view: View;
  /** 돌려 볼 수 있는 거리 */
  orbit?: [number, number];
  how: string[];
  notes: (NoteKey | string)[];
  /** 조작 칸을 짓는다(쉬움/보통을 바꿀 때마다 다시) */
  ui(l: StationLab, host: HTMLElement): void;
  /** 체험을 시작할 때의 처음 꼴(상태와 3D) */
  reset(l: StationLab): void;
  /** 상태에 맞춰 단추 글·눌림을 고친다(단추를 누를 때마다 부른다) */
  paint?(l: StationLab): void;
  /** 시범: l.after 로 차례를 넣는다. 마지막에 l.demoEnd() */
  demo(l: StationLab): void;
  tick?(l: StationLab, dt: number, t: number): void;
  /** 체험 밖에서의 모습(걸어가며 볼 때) */
  idle(): void;
  /** 전용 장면(있으면 방을 숨긴다) */
  isolate?: THREE.Group;
  /** 창이 열린 뒤(화면 위 계기 따위를 붙일 때) */
  opened?(l: StationLab, x: ExperienceCtx): void;
  closed?(): void;
  /** 검증용 상태 */
  state?(): Record<string, unknown>;
}

type Timer = { at: number; fn: () => void };

/**
 * 대신 켜 두는 빈 점 조명 — 체험에 들어가면 키트가 걷는 사람(점 조명 하나)을 숨겨 조명 수가 바뀌고 모든 재질을 다시 엮느라 화면이 멈춘다.
 * 사람을 숨기는 동안 세기 0 인 점 조명을 대신 켜서 수를 그대로 둔다(본보기 관과 같은 처리).
 */
const ghosts = new WeakMap<THREE.Object3D, THREE.PointLight>();
function holdLamp(root: THREE.Object3D, on: boolean): void {
  let l = ghosts.get(root);
  if (!l) {
    l = new THREE.PointLight(0xffffff, 0, 5, 2);
    l.name = 'semi:ghostLamp';
    l.position.set(0, -50, 0);
    l.visible = false;
    root.add(l);
    ghosts.set(root, l);
  }
  l.visible = on;
  // 큰 모형의 이름표는 체험 화면 위쪽에서, 받침 앞면의 제목은 아래쪽에서 잘려 보이므로 체험하는 동안 숨긴다(창에 같은 제목이 있다)
  for (const name of ['semi:giantTags', 'semi:titles']) {
    const tags = root.getObjectByName(name);
    if (tags) tags.visible = !on;
  }
}

export class StationLab implements Experience {
  easy = true;
  demoing = false;
  x: ExperienceCtx | null = null;
  /** 검증용 시간 배속(개발 중만) */
  static fast = 1;
  private res: HTMLElement | null = null;
  private resKind = '';
  private tip: HTMLElement | null = null;
  private hintBox: HTMLElement | null = null;
  private whyBox: HTMLElement | null = null;
  private host: HTMLElement | null = null;
  private how: HTMLElement | null = null;
  private timers: Timer[] = [];
  private t = 0;
  private fails = 0;
  constructor(
    readonly c: Ctx,
    readonly s: LabSpec
  ) {}

  isOpen(): boolean {
    return !!this.x;
  }
  /**
   * 모형을 움직일 때 쓰는 시간 걸음(검증 중에는 배속). 모형을 고치기 바로 앞에 부른다 — 시범의 차례도 여기서 넘겨,
   * 시범이 스위치를 끈 프레임에 불빛·알갱이가 한 프레임 더 남지 않게 한다(체험의 update 는 관의 update 뒤에 불린다).
   */
  step(dt: number): number {
    const d = Math.min(0.05, dt) * (this.x ? StationLab.fast : 1);
    if (this.x) this.runTimers(d);
    return d;
  }
  private runTimers(dt: number): void {
    this.t += dt;
    const due = this.timers.filter((q) => q.at <= this.t).sort((a, b) => a.at - b.at);
    if (!due.length) return;
    this.timers = this.timers.filter((q) => q.at > this.t);
    for (const q of due) q.fn();
    this.s.paint?.(this);
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    const { s, c } = this;
    if (s.isolate) {
      x.isolate(s.isolate);
      s.isolate.visible = true;
    } else holdLamp(c.kit.root, true);
    if (import.meta.env.DEV) (window as unknown as { __semi?: unknown }).__semi = { state: () => this.state(), fast: (v: number) => (StationLab.fast = v) };
    const p = x.panel;
    p.title(s.t.title, s.t.line);
    this.easy = true;
    const lv = p.choices(UI.levels, (i) => {
      this.easy = i === 0;
      this.rebuild();
    });
    lv.el.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.dataset.k = `lv${i}`));
    this.how = el('p', 'mk-exp-note');
    p.body.appendChild(this.how);
    this.host = el('div');
    p.body.appendChild(this.host);
    this.tip = el('div', 'se-tip');
    this.res = el('div', 'se-res');
    this.res.setAttribute('role', 'status');
    this.hintBox = el('div', 'se-hint');
    this.whyBox = el('div');
    p.body.append(this.tip, this.res, this.hintBox, this.whyBox);
    const row = el('div', 'se-row');
    row.append(this.plain(UI.demo, 'demo', () => this.startDemo()), this.plain(UI.reset, 'reset', () => this.rebuild()));
    p.body.appendChild(row);
    p.text(s.t.desc);
    const n = el('div', 'se-notes');
    for (const k of s.notes) n.appendChild(noteEl(k));
    p.body.appendChild(n);
    infoInto(p, s.t, s.color);
    x.focus(s.isolate ? s.view : fitView(s.view));
    if (s.orbit) x.setOrbitLimits(...s.orbit);
    s.opened?.(this, x);
    this.rebuild();
  }

  update(dt0: number, t: number): void {
    if (!this.x) return;
    const dt = Math.min(0.05, dt0) * StationLab.fast;
    // 전용 장면(★)은 모형도 tick 에서 고치므로 여기서 차례를 넘긴다
    if (this.s.isolate) this.runTimers(dt);
    this.s.tick?.(this, dt, t);
  }

  exit(): void {
    if (!this.x) return;
    if (!this.s.isolate) holdLamp(this.c.kit.root, false);
    else this.s.isolate.visible = false;
    this.x = null;
    this.timers = [];
    this.demoing = false;
    this.host = this.res = this.tip = this.how = this.hintBox = this.whyBox = null;
    this.s.closed?.();
    this.s.idle();
  }

  /** 처음 꼴로 되돌린다(단추는 그대로) */
  clear(): void {
    this.timers = [];
    this.demoing = false;
    this.fails = 0;
    this.wipe();
    this.setTip('');
    this.s.reset(this);
    this.s.paint?.(this);
  }
  /** 결과 글과 까닭 고르기를 지운다 */
  wipe(): void {
    this.say('', '');
    if (this.whyBox) this.whyBox.innerHTML = '';
  }

  /** 단추까지 다시 짓는다 */
  rebuild(): void {
    if (!this.host) return;
    this.host.innerHTML = '';
    this.setHow(this.s.how[this.easy ? 0 : 1] ?? '');
    this.s.ui(this, this.host);
    this.clear();
  }

  setHow(text: string): void {
    if (this.how) this.how.textContent = text;
  }

  startDemo(): void {
    this.clear();
    this.demoing = true;
    this.setTip(UI.demoOn);
    this.s.demo(this);
    this.s.paint?.(this);
  }
  demoEnd(): void {
    this.demoing = false;
    this.setTip('');
  }

  after(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }

  private plain(text: string, k: string, fn: () => void, cls = 'mk-btn'): HTMLButtonElement {
    const b = el('button', cls, text);
    b.type = 'button';
    b.dataset.k = k;
    b.addEventListener('click', fn);
    return b;
  }

  /** 조작 단추: 시범 중에 누르면 시범을 멈추고 처음 꼴에서 바로 그 일을 한다 */
  btn(text: string, k: string, fn: () => void, cls = 'mk-btn'): HTMLButtonElement {
    return this.plain(
      text,
      k,
      () => {
        this.touch();
        sfx('blip');
        fn();
        this.s.paint?.(this);
      },
      cls
    );
  }

  /** 누르고 있는 동안만 켜지는 단추(마우스·손가락·글쇠) */
  hold(text: string, k: string, set: (on: boolean) => void): HTMLButtonElement {
    const b = el('button', 'mk-btn se-hold', text);
    b.type = 'button';
    b.dataset.k = k;
    let on = false;
    // 시범 중에 누르면 처음 꼴로 되돌리며 이 단추가 새것으로 바뀐다 — 떼는 신호를 창 전체에서도 받아야 눌린 채로 남지 않는다
    const off = (): void => go(false);
    const go = (v: boolean): void => {
      if (v === on) return;
      if (v) {
        this.touch();
        sfx('blip');
      }
      for (const n of ['pointerup', 'pointercancel', 'keyup', 'blur'] as const) v ? window.addEventListener(n, off) : window.removeEventListener(n, off);
      on = v;
      set(v);
      this.s.paint?.(this);
    };
    b.addEventListener('pointerdown', (e) => {
      try {
        b.setPointerCapture(e.pointerId);
      } catch {
        // 손가락이 이미 떨어진 때
      }
      go(true);
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'] as const) b.addEventListener(n, () => go(false));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        go(true);
      }
    });
    b.addEventListener('keyup', () => go(false));
    return b;
  }

  /** 사람이 조작을 시작했다(시범을 멈춘다) */
  touch(): void {
    if (this.demoing) this.clear();
  }

  row(host: HTMLElement, ...bs: HTMLElement[]): HTMLElement {
    const r = el('div', 'se-row');
    r.append(...bs);
    host.appendChild(r);
    return r;
  }

  /** 하나 고르기 줄. paint 에서 set(i) 로 눌림을 맞춘다. basis = 단추 하나의 너비 */
  pick(host: HTMLElement, title: string, labels: string[], key: string, fn: (i: number) => void, basis = ''): { set(i: number): void; list: HTMLButtonElement[] } {
    if (title) host.appendChild(el('div', 'se-sec', title));
    const r = el('div', 'se-pick');
    const list = labels.map((t, i) => this.btn(t, `${key}${i}`, () => fn(i), ''));
    if (basis) for (const b of list) b.style.flexBasis = basis;
    r.append(...list);
    host.appendChild(r);
    return { list, set: (i) => list.forEach((b, j) => b.classList.toggle('sel', i === j)) };
  }

  setTip(text: string): void {
    if (this.tip) this.tip.textContent = text;
  }

  say(kind: 'ok' | 'bad' | 'info' | '', text: string): void {
    const r = this.res;
    if (!r) return;
    if (this.hintBox && kind !== 'bad') this.hintBox.innerHTML = '';
    if (this.resKind === kind && r.textContent === text) return;
    this.resKind = kind;
    r.className = `se-res ${kind}`;
    r.textContent = text;
    if (kind === 'ok') sfx('ok');
    else if (kind === 'bad') sfx('wrong');
    if (kind && text) requestAnimationFrame(() => r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }
  info(text: string): void {
    this.say('info', text);
  }
  /** 실패: 까닭 한 줄. hint 가 있으면 「무엇을 바꿔 볼까요?」 단추를 붙이고, 두 번째 실패부터는 힌트를 바로 보여 준다 */
  fail(text: string, hint = ''): void {
    if (this.resKind === 'bad' && this.res?.textContent === text) return;
    // 까닭 고르기가 떠 있는데 다시 실패하면 앞의 물음을 거둔다
    if (this.whyBox) this.whyBox.innerHTML = '';
    this.say('bad', text);
    const box = this.hintBox;
    if (!box) return;
    box.innerHTML = '';
    if (!hint) return;
    this.fails++;
    const show = (): void => {
      box.innerHTML = '';
      box.appendChild(el('div', 'se-tip', hint));
    };
    if (this.fails >= 2) show();
    else box.appendChild(this.plain(UI.hint, 'hint', show));
  }
  /** 성공. 보통 단계에서 까닭 카드(choices[0] 이 맞음)가 있으면 그것까지 맞혀야 성공 글이 나온다 */
  win(text: string, why?: string[], whyBad: string[] = [], done?: () => void): void {
    const box = this.whyBox;
    if (this.easy || this.demoing || !why || !box) {
      this.say('ok', text);
      done?.();
      return;
    }
    if (box.childElementCount) {
      if (this.resKind !== 'info') this.info(UI.whyFirst);
      return;
    }
    this.info(UI.whyFirst);
    const w = el('div', 'se-why');
    w.appendChild(el('p', '', UI.why));
    const order = [1, 0, 2].slice(0, why.length);
    for (const i of order) {
      const b = this.plain(
        why[i]!,
        `why${i}`,
        () => {
          if (i === 0) {
            box.innerHTML = '';
            this.say('ok', text);
            done?.();
            this.s.paint?.(this);
          } else {
            b.classList.add('bad');
            b.textContent = `${why[i]} — ${whyBad[i] || UI.whyWrong}`;
            sfx('wrong');
          }
        },
        ''
      );
      w.appendChild(b);
    }
    box.appendChild(w);
    requestAnimationFrame(() => w.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }
  /** 까닭 고르기가 떠 있는가 */
  asking(): boolean {
    return !!this.whyBox?.childElementCount;
  }
  kind(): string {
    return this.resKind;
  }

  state(): Record<string, unknown> {
    return { id: this.s.t.id, open: !!this.x, easy: this.easy, demo: this.demoing, kind: this.resKind, text: this.res?.textContent ?? '', ...this.s.state?.() };
  }
}

/** 여섯 물음 · 함께 알아 둘 것 · 사진 · 더 보기 */
function infoInto(p: ExpPanel, t: StationText, color: number): void {
  sixCard(p.body, t.six, { mode: 'tabs', color });
  if (t.also) {
    const a = el('p', 'tm-six-also');
    a.append(el('b', '', UI.also), el('span', '', t.also));
    p.body.appendChild(a);
  }
  for (const ph of photosOf(t.id)) {
    const f = photoFigure('elec', ph, ph.title);
    if (f) p.body.appendChild(f);
  }
  if (t.more) p.text(t.more, 'mk-exp-note');
}

/** 전시대 등록(받침·모형은 따로 지어 둔다) */
export function register(c: Ctx, f: Frame, lab: StationLab, bubbleY = 1.35): void {
  const s = f.slot;
  const t = lab.s.t;
  const fz = Math.cos(s.yaw);
  c.kit.station({ id: s.id, title: t.title, pos: [s.pos[0], s.pos[1] + fz * (s.hd + 0.3)], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.5, bubbleY: f.top + bubbleY, verb: UI.try, experience: lab, desc: t.desc });
}

export interface Part {
  update?(dt: number, t: number): void;
  dispose?(): void;
}
