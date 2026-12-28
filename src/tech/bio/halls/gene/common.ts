// 유전자와 생명 윤리의 관 공통 도우미 — 구역 a·b·c·d·e 와 ★ recomb 가 함께 쓴다.
// 본보기 관(src/tech/bio/halls/body/common.ts)의 것을 옮겨 쓴다 — 같은 이름의 도우미는 같은 일을 한다(쓰지 않는 것은 뺐다).
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 index.ts 에서 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다.
// 창 꾸밈 클래스는 「gn-」 로 시작한다(다른 관과 겹치지 않게).

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { BRIGHT } from '../../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { sfx } from '../../../../musk/kit/audio';
import { sixCard } from '../../../shared/sixCard';
import { photoFigure, photoFrame, photosFor } from '../../../shared/photo';
import { BIO_PHOTOS } from '../../photos';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { PHOTO_SKIP, PHOTO_SMALL, type StationText } from './data';

/** 이 관에 거는 사진(제목에 값 표 채택 줄에 없는 때가 든 것은 뺀다 — data.ts 의 PHOTO_SKIP) */
const PHOTOS = BIO_PHOTOS.filter((p) => !PHOTO_SKIP.includes(p.id));

/** 관 주제색: 보라 + 옅은 보라(registry 의 gene 색과 같다) */
export const GENE_COLOR = 0x8a5ac0;
export const GENE_2 = 0xece0f8;
/** 구역 색: A 보라 → B 주황 → C 풀빛 → D 파랑 → E 장밋빛 */
export const A_COLOR = 0x8a5ac0;
export const B_COLOR = 0xd87a34;
export const C_COLOR = 0x3a9f7e;
export const D_COLOR = 0x3f7fd0;
export const E_COLOR = 0xc0587e;
/** 두 가닥의 색: 한 가닥 남빛 · 짝 가닥 호박빛 · 끼워 넣는 유전자 초록 */
export const STRAND = 0x3a62b8;
export const STRAND2 = 0xd99a2b;
export const GENE = 0x35a060;
/** 「잘 맞아요」 초록 */
export const OK_GREEN = 0x3fbf6a;

/** 같은 이름 재질을 하나로(합치기용) */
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
  /** 움직이지 않는 메시를 넣는 묶음(주인이 build 끝에 합친다) */
  statics: THREE.Group;
  bright: boolean;
  M: ReturnType<typeof shared>;
}

const std = (color: number | THREE.Color, metalness: number, roughness: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, metalness, roughness });

/** 어두운 모드에서만 색을 낮춘다(어두운 모드는 화면을 밝게 올려 그려서 밝은 면이 하얗게 날아간다) */
export function dimIf(hex: number, bright: boolean, k = 0.62): THREE.Color {
  const col = new THREE.Color(hex);
  return bright ? col : col.multiplyScalar(k);
}

function shared(P: Palette, bright: boolean) {
  return {
    plinth: P.get('gn:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1d2024, rough: 0.4 }))),
    plinthTop: P.get('gn:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x121417, 0.3, 0.3))),
    glow: P.get('gn:glow', () => emissive(GENE_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('gn:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('gn:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('gn:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    glowD: P.get('gn:glowD', () => emissive(D_COLOR, bright ? 2.0 : 3.2)),
    glowE: P.get('gn:glowE', () => emissive(E_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('gn:frame', () => darkMetal({ color: 0x2a2d31, rough: 0.45 })),
    lamp: P.get('gn:lamp', () => emissive(0xffe9c4, bright ? 2.4 : 3.6)),
    wood: P.get('gn:wood', () => std(dimIf(0x7a4a2a, bright), 0, 0.6)),
    woodDark: P.get('gn:woodDark', () => std(dimIf(0x4a2c1a, bright), 0, 0.6)),
    steelDark: P.get('gn:steelDark', () => std(dimIf(0x4a5057, bright), 0.6, 0.45)),
    /** 유리(그릇·창·뚜껑) */
    glass: P.get('gn:glass', () => new THREE.MeshStandardMaterial({ color: dimIf(0xbfdde4, bright, 0.35), metalness: 0.05, roughness: 0.1, transparent: true, opacity: bright ? 0.3 : 0.18, depthWrite: false })),
    /** 색이 여럿인 덩어리(꼭짓점 색 — kit 의 paint 로 칠해 한 번에 그린다) */
    vc: P.get('gn:vc', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(bright ? 1 : 0.34), vertexColors: true, roughness: 0.68, side: THREE.DoubleSide })),
    /** 되풀이 물체(InstancedMesh)에 색을 하나씩 줄 때 */
    inst: P.get('gn:inst', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(bright ? 1 : 0.42), roughness: 0.55 }))
  };
}

export function makeCtx(kit: HallKit, name = 'gn:statics', P = new Palette()): Ctx {
  const statics = new THREE.Group();
  statics.name = name;
  kit.root.add(statics);
  return { kit, P, statics, bright: kit.bright, M: shared(P, kit.bright) };
}

/** 메시 하나를 정적 묶음에 */
export function addStatic(c: Ctx, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  c.statics.add(m);
  return m;
}

/** 둥근 받침(정적 묶음). 윗면 높이 h */
export function roundPlinth(c: Ctx, x: number, z: number, r: number, h: number, collide = true, glow?: THREE.Material): void {
  const e = Math.min(0.06, h * 0.2);
  const prof = [
    [0, 0],
    [r - 0.06, 0],
    [r - 0.06, 0.08],
    [r, 0.1],
    [r, h - e],
    [r - e, h],
    [0, h]
  ].map(([a, b]) => new THREE.Vector2(a!, b!));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), c.M.plinth);
  body.position.set(x, 0, z);
  body.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.CircleGeometry(r - e - 0.01, 40), c.M.plinthTop);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, h + 0.003, z);
  top.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.06, 0.016, 6, 56), glow ?? c.M.glow);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.05, z);
  c.statics.add(body, top, ring);
  if (collide) c.kit.collider.addCircle(x, z, r + 0.12);
}

/** 네모 받침(정적 묶음). 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h. 둘레 아래에 구역색 빛 띠 */
export function boxPlinth(c: Ctx, x: number, z: number, hw: number, hd: number, h: number, glow?: THREE.Material): void {
  const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, h - 0.1, hd * 2), c.M.plinth);
  body.position.set(x, 0.08 + (h - 0.1) / 2, z);
  body.receiveShadow = true;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 0.1, 0.08, hd * 2 - 0.1), c.M.frame);
  foot.position.set(x, 0.04, z);
  const top = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.02, 0.03, hd * 2 + 0.02), c.M.plinthTop);
  top.position.set(x, h - 0.015, z);
  top.receiveShadow = true;
  c.statics.add(body, foot, top);
  for (const [w, d, ox, oz] of [
    [hw * 2 - 0.1, 0.02, 0, hd - 0.05],
    [hw * 2 - 0.1, 0.02, 0, -hd + 0.05],
    [0.02, hd * 2 - 0.1, hw - 0.05, 0],
    [0.02, hd * 2 - 0.1, -hw + 0.05, 0]
  ] as const) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), glow ?? c.M.glow);
    s.position.set(x + ox, 0.07, z + oz);
    c.statics.add(s);
  }
  c.kit.collider.addBox(x, z, hw + 0.1, hd + 0.1);
}

/** 네모 받침 전시대의 반 너비·반 깊이·윗면 높이 */
export const TOP_W = 1.3;
export const TOP_D = 0.8;
export const TOP_H = 0.8;
/** 자리(slot)에 받침을 짓고 윗면 높이를 돌려준다. 전시대 윗면 y 는 이 값을 쓴다 */
export function plinthFor(c: Ctx, s: Slot, glow?: THREE.Material): number {
  boxPlinth(c, s.pos[0], s.pos[1], TOP_W, TOP_D, TOP_H, glow);
  return TOP_H;
}

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export function smooth(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
/** 값 v 를 목표 to 로 부드럽게(속도 k) */
export const ease = (v: number, to: number, dt: number, k = 4): number => v + (to - v) * (1 - Math.exp(-k * dt));

/** 결정적 난수(같은 모양이 매번 나오게) */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ───────── 글자 이름표 ─────────

type TagItem = { text: string; pos: [number, number, number]; yaw?: number; pitch?: number; color?: number };

/** 여러 이름표를 한 텍스처 아틀라스로(그리기 호출 1). items 의 pos 는 group 좌표, 판은 +z 를 본다(yaw 로 돌림). 한 면만 그린다 */
export function tagSheet(items: TagItem[], h: number): THREE.Mesh {
  const px = 56;
  const rowH = px + 30;
  const cv = document.createElement('canvas');
  const g0 = cv.getContext('2d')!;
  g0.font = `800 ${px}px ${FONT}`;
  const W = 2048;
  const widths = items.map((it) => Math.min(W, Math.ceil(g0.measureText(it.text).width) + 48));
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
    g.fillStyle = 'rgba(20,22,25,0.9)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? GENE_COLOR);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#f3f5f7';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(it.text, p.x + 24, p.y + rowH / 2 + 2);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const geos: THREE.BufferGeometry[] = [];
  const hh = h * (rowH / px);
  items.forEach((it, i) => {
    const p = place[i]!;
    const ww = (hh * p.w) / rowH;
    const geo = new THREE.PlaneGeometry(ww, hh);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.x + uv.getX(k) * p.w) / W, 1 - (p.y + (1 - uv.getY(k)) * rowH) / Hc);
    if (it.pitch) geo.rotateX(-it.pitch);
    if (it.yaw) geo.rotateY(it.yaw);
    geo.translate(...it.pos);
    geos.push(geo);
  });
  const merged = mergeIndexed(geos);
  const m = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.FrontSide, toneMapped: false }));
  m.renderOrder = 5;
  return m;
}

/** 이름표 모으기: 정적 이름표는 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'gn:tags'): THREE.Mesh | null {
    if (!this.items.length) return null;
    const m = tagSheet(this.items, this.h);
    m.name = name;
    parent.add(m);
    this.items = [];
    return m;
  }
}

function mergeIndexed(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let n = 0;
  let ni = 0;
  for (const g of list) {
    n += g.attributes.position!.count;
    ni += g.index!.count;
  }
  const pos = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const nor = new Float32Array(n * 3);
  const idx = new Uint32Array(ni);
  let o = 0;
  let oi = 0;
  for (const g of list) {
    const cnt = g.attributes.position!.count;
    pos.set(g.attributes.position!.array as Float32Array, o * 3);
    uv.set(g.attributes.uv!.array as Float32Array, o * 2);
    nor.set(g.attributes.normal!.array as Float32Array, o * 3);
    const gi = g.index!.array;
    for (let k = 0; k < gi.length; k++) idx[oi + k] = gi[k]! + o;
    o += cnt;
    oi += gi.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** 캔버스 텍스처 하나 만들기 */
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

/** 그림판(캔버스로 그리고 다시 그릴 수 있는 판). 앞면 +z, 가운데가 원점. 조명을 받지 않는 재질이라 밝은/어두운 모드 모두 그린 색 그대로 읽힌다 */
export class Board {
  readonly mesh: THREE.Mesh;
  readonly g: CanvasRenderingContext2D;
  readonly tex: THREE.CanvasTexture;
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
  }
  /** 처음 그림도 부르는 쪽이 한 번 불러 준다(그림이 쓰는 상태를 다 만든 뒤) */
  redraw(): void {
    this.g.clearRect(0, 0, this.pw, this.ph);
    this.draw(this.g, this.pw, this.ph);
    this.tex.needsUpdate = true;
  }
}

/** 그림판 글 한 줄(너비 max 를 넘으면 글자를 줄인다) */
export function txt(g: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, col = '#ffffff', al: CanvasTextAlign = 'left', wt = 800, max = 0): void {
  let s = size;
  g.font = `${wt} ${s}px ${FONT}`;
  while (max && s > 12 && g.measureText(t).width > max) g.font = `${wt} ${--s}px ${FONT}`;
  g.fillStyle = col;
  g.textAlign = al;
  g.textBaseline = 'middle';
  g.fillText(t, x, y);
}

/** 버리기(체험 중 따로 만든 것) */
export function disposeTree(o: THREE.Object3D): void {
  o.traverse((n) => (n as THREE.Mesh).geometry?.dispose());
  o.removeFromParent();
}

// ───────── 체험 카메라 ─────────

type View = { pos: [number, number, number]; target: [number, number, number] };

/** 체험 카메라 맞춤: 좁은(세로) 화면에서는 전시물이 잘리지 않게 더 멀리 두고, 방 밖(벽 뒤)으로 나가면 같은 거리를 지키며 위로 올린다 */
export function fitView(v: View): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.7 : 1.3;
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
    const up = Math.sqrt(Math.max(0.25, D * D - horiz * horiz));
    py = ty + Math.max(py - ty, Math.min(up, horiz * Math.tan((42 * Math.PI) / 180)));
    py = Math.min(py, 5.2);
  }
  return { pos: [px, py, pz], target: v.target };
}

// ───────── 체험 창 도우미(DOM) ─────────

const SL_CSS = `
.gn-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.gn-row .mk-btn{flex:1 1 auto;margin:0}
.gn-host{display:flex;flex-direction:column;gap:9px}
.gn-host>*{margin-top:0;margin-bottom:0}
.gn-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.gn-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.gn-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.gn-res.info{display:block;background:rgba(125,136,148,.16);border:1px solid rgba(160,172,186,.6)}
.gn-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.85}
.gn-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(242,194,48,.14);border:1px solid rgba(242,194,48,.5)}
.gn-tip:empty{display:none}
.gn-pick{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.gn-pick button,.gn-why button{border-radius:9px;border:1px solid rgba(140,150,162,.65);background:rgba(125,136,148,.12);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:6px 7px;line-height:1.3}
.gn-pick button{flex:1 1 30%;min-height:38px}
.gn-pick.col button{flex:1 1 100%;text-align:left}
.gn-pick button.sel{background:rgba(242,194,48,.32);border-color:#f2c230}
.gn-pick button.done{opacity:.55;border-color:rgba(110,210,140,.75);cursor:default}
.gn-pick button.bad,.gn-why button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3);box-shadow:0 0 0 2px rgba(255,106,80,.5)}
.gn-pick button.good,.gn-why button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.28)}
.gn-why{display:flex;flex-direction:column;gap:5px;margin:6px 0}
.gn-why button{text-align:left;min-height:36px}
.gn-state{margin:4px 0;font-size:13.5px;font-weight:800;line-height:1.45;opacity:.9}
.gn-state:empty{display:none}
.gn-bar{position:relative;height:20px;border-radius:9px;background:rgba(128,128,128,.22);margin:4px 0;overflow:hidden}
.gn-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:9px;transition:width .35s}
.gn-bar b{position:absolute;left:8px;top:0;font-size:12px;line-height:20px;font-weight:900;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.45)}
.gn-in{width:100%;box-sizing:border-box;min-height:58px;border-radius:9px;border:1px solid rgba(140,150,162,.65);background:rgba(125,136,148,.12);color:inherit;font:inherit;font-size:14px;padding:8px;resize:vertical}
.gn-hide{display:none!important}
.gn-ltr{display:flex;align-items:center;gap:5px;margin:4px 0}
.gn-ltr>span{flex:0 0 92px;font-size:13px;font-weight:800;line-height:1.3}
.gn-ltr button{flex:1 1 0;min-height:36px;border-radius:9px;border:1px solid rgba(140,150,162,.65);background:rgba(125,136,148,.12);color:inherit;font-weight:900;font-size:14px;cursor:pointer;padding:4px 0}
.gn-ltr button.sel{background:rgba(242,194,48,.32);border-color:#f2c230}
.gn-ltr button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3)}
.gn-ltr button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.28)}
.gn-seq{display:flex;flex-wrap:wrap;gap:6px 2px;padding-bottom:4px}
.gn-seq i{font-style:normal;font-weight:900;font-size:11.5px;line-height:17px;width:15px;text-align:center;border-radius:4px}
.gn-two{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:6px 0;align-items:stretch}
.gn-two>div{display:flex;flex-direction:column;gap:6px;border-radius:11px;border:1px solid rgba(140,150,162,.55);background:rgba(125,136,148,.1);padding:8px}
.gn-two b{font-size:13.5px;font-weight:900}
.gn-two button{flex:1 1 50%;text-align:left;border-radius:9px;border:1px solid rgba(140,150,162,.5);background:rgba(125,136,148,.1);color:inherit;font:inherit;font-size:13px;font-weight:700;line-height:1.45;cursor:pointer;padding:7px 8px}
.gn-two button.sel{background:rgba(242,194,48,.28);border-color:#f2c230}
.gn-ask{margin:7px 0;padding:9px 10px;border-radius:10px;font-size:14.5px;font-weight:900;line-height:1.45;background:rgba(192,88,126,.18);border:1px solid rgba(214,130,160,.6)}
@media (max-width:760px){.gn-pick button{font-size:12px;min-height:34px}.gn-ltr>span{flex-basis:78px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.biogene = '1';
  s.textContent = SL_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** 단추 하나(data-k 를 달아 검증 스크립트가 누른다) */
export function btn(text: string, k: string, onClick: () => void, cls = 'mk-btn'): HTMLButtonElement {
  const b = el('button', cls, text);
  b.type = 'button';
  b.dataset.k = k;
  b.addEventListener('click', onClick);
  return b;
}

export interface ResultLine {
  el: HTMLElement;
  set(kind: 'ok' | 'bad' | 'info' | '', text: string): void;
  kind(): string;
}
/** 결과 줄(ok 성공 · bad 실패 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): ResultLine {
  const d = el('div', 'gn-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      k = kind;
      d.className = `gn-res ${kind}`;
      d.dataset.kind = kind;
      d.textContent = text;
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad') sfx('wrong');
      // 결과 글이 창 아래에 가려 있으면 보이는 데까지만 굴린다
      if (kind && text) requestAnimationFrame(() => d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    },
    kind: () => k
  };
}

/** 사진 액자 위 제목 묶음 — index.ts 가 끝에 한 번 flush 한다(그리기 호출 1) */
export const PHOTO_TAGS = new TagBag(0.036);

/** 창 안 사진 칸(사진 표에 이 전시대 사진이 있을 때만) */
function photosInto(parent: HTMLElement, stationId: string): void {
  for (const p of photosFor(PHOTOS, stationId)) {
    const f = photoFigure('bio', p, p.title);
    if (!f) continue;
    if (PHOTO_SMALL.includes(p.id)) f.style.maxWidth = '46%';
    parent.appendChild(f);
  }
}

/**
 * 전시대 곁에 사진 액자 하나 세우기(photos.ts 의 id 로 고른다). 액자 앞면이 통로를 보게 slot.yaw 로 돌리고, 받침 윗면 높이 top 위에 쇠 다리 둘로 세운다.
 * lx = 전시물 가운데에서 옆으로(+ 는 보는 사람의 오른쪽), lz = 앞뒤(+ 는 통로 쪽), y = 액자 가운데 높이(윗면에서). 사진이 없으면 null.
 */
export function photoStand(c: Ctx, s: Slot, top: number, id: string, o: { lx: number; lz?: number; y: number; width: number }): THREE.Group | null {
  const p = PHOTOS.find((q) => q.id === id);
  const fr = photoFrame('bio', p, { width: o.width, bright: c.bright, frameColor: 0x8a5a34 });
  if (!fr || !p) return null;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const { lx, width: w } = o;
  const lz = o.lz ?? -0.62;
  const y = top + o.y;
  fr.position.set(s.pos[0] + lx * fz + lz * fx, y, s.pos[1] - lx * fx + lz * fz);
  fr.rotation.y = s.yaw;
  c.kit.root.add(fr);
  if (p.w && p.h) {
    PHOTO_TAGS.add(p.title, [fr.position.x, y + w / (p.w / p.h) / 2 + 0.085 + w * 0.045, fr.position.z], { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
    // 테와 바탕은 정적 묶음으로 옮겨 함께 합친다(액자마다 그리기 호출 둘을 아낀다)
    fr.updateMatrixWorld(true);
    const [frame, back] = fr.children as THREE.Mesh[];
    for (const [m, key] of [[frame, 'gn:photoFrame'], [back, 'gn:photoBack']] as [THREE.Mesh | undefined, string][]) {
      if (!m) continue;
      const own = m.material as THREE.Material;
      m.material = c.P.get(key, () => own.clone());
      own.dispose();
      m.removeFromParent();
      m.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      c.statics.add(m);
    }
  }
  const legH = y - top + 0.04;
  for (const sx of [-w * 0.36, w * 0.36]) {
    const bx = lx + sx;
    const bz = lz - 0.032;
    addStatic(c, new THREE.CylinderGeometry(0.011, 0.011, legH, 8), c.M.steelDark, s.pos[0] + bx * fz + bz * fx, top + legH / 2, s.pos[1] - bx * fx + bz * fz);
  }
  return fr;
}

// ───────── 전시대 ─────────

/** 전시대 하나를 지은 결과(index 가 모아 update·dispose 를 부른다) */
export interface Part {
  update?(dt: number, t: number): void;
  dispose?(): void;
}

/** 전시대 짓는 함수의 꼴: slot 자리·반지름 안에 짓고, slot.id 로 전시대 하나만 단다 */
export type StationBuilder = (c: Ctx, slot: Slot, tags: TagBag) => Part;

export interface ExpSpec {
  title: string;
  line: string;
  /** 설명 문단(조작 칸 아래) */
  desc: string[];
  view: View;
  /** 조작 칸 짓기(설명 글 위에 온다) */
  build(x: ExperienceCtx, p: ExpPanel): void;
  /** 설명 글 아래에 더 붙일 것(여섯 물음 카드·사진 칸 등) */
  after?(x: ExperienceCtx, p: ExpPanel): void;
  /** 바꾼 것을 모두 되돌린다 */
  exit?(): void;
  orbit?: [number, number];
}

/**
 * 대신 켜 두는 빈 점 조명 — 체험에 들어가면 키트가 걷는 사람(손전등 점 조명 하나를 단다)을 숨긴다. 그러면 장면의 점 조명 수가 바뀌어
 * 모든 재질의 셰이더를 처음부터 다시 엮느라 화면이 멈춘다. 사람을 숨기는 동안 세기 0 인 점 조명을 대신 켜서 수를 그대로 둔다.
 */
const ghostLamps = new WeakMap<THREE.Object3D, THREE.PointLight>();
export function holdLamp(root: THREE.Object3D, on: boolean): void {
  let l = ghostLamps.get(root);
  if (!l) {
    l = new THREE.PointLight(0xffffff, 0, 5, 2);
    l.name = 'gn:ghostLamp';
    l.position.set(0, -50, 0);
    l.visible = false;
    root.add(l);
    ghostLamps.set(root, l);
  }
  l.visible = on;
}

/** 조작 칸을 짓는 체험(제목 → build → 설명 → after, 카메라 맞춤) */
export class Exp implements Experience {
  private on = false;
  private root: THREE.Object3D | null = null;
  constructor(private s: ExpSpec) {}
  enter(x: ExperienceCtx): void {
    ensureCss();
    this.on = true;
    this.root = x.kit.root;
    holdLamp(this.root, true);
    x.panel.title(this.s.title, this.s.line);
    this.s.build(x, x.panel);
    if (this.s.desc.length) x.panel.text(this.s.desc);
    this.s.after?.(x, x.panel);
    x.focus(fitView(this.s.view));
    if (this.s.orbit) x.setOrbitLimits(this.s.orbit[0], this.s.orbit[1]);
  }
  update(): void {}
  exit(): void {
    if (!this.on) return;
    this.on = false;
    if (this.root) holdLamp(this.root, false);
    this.s.exit?.();
  }
  isOpen(): boolean {
    return this.on;
  }
}

/** 여섯 물음 카드·함께 알아 둘 것·더 보기·사진 칸을 창에 붙인다(전시대 공통 글 STATIONS 에서) */
export function infoInto(p: ExpPanel, t: StationText, color: number): void {
  if (t.six) sixCard(p.body, t.six, { mode: 'tabs', color });
  if (t.also) {
    const a = el('p', 'tm-six-also');
    a.append(el('b', '', '함께 알아 둘 것'), el('span', '', t.also));
    p.body.appendChild(a);
  }
  photosInto(p.body, t.id);
  if (t.more) p.text(t.more, 'mk-exp-note');
}

export const ZONE_GLOW: Record<Slot['zone'], 'glowA' | 'glowB' | 'glowC' | 'glowD' | 'glowE'> = { A: 'glowA', B: 'glowB', C: 'glowC', D: 'glowD', E: 'glowE' };
export const ZONE_COLOR: Record<Slot['zone'], number> = { A: A_COLOR, B: B_COLOR, C: C_COLOR, D: D_COLOR, E: E_COLOR };
