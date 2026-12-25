// 지식재산의 관 공통 도우미 — index·room·구역 폴더(a/·b/·c/·star/)가 함께 쓴다. 꼴은 제조 박물관 기계와 공장의 관(common.ts)을 본떴다.
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — index.ts 가 관 끝에서 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙이고, 함께 움직이는 묶음은 rigid() 로 한 메시로 합친다.
//
// 들어 있는 것:
//   색: RI_COLOR(남보라)·RI_2·구역색 A_COLOR(보라)·B_COLOR(파랑)·C_COLOR(초록)·깃발색 FLAG_COLOR
//   재질 M: 받침·빛 띠·나무(서가)·종이·서류철(남색·붉은 밤색·초록)·놋쇠·잉크·녹색 펠트·유리·흰 칠·강철·붉은 도장·고무
//   지을 때: addStatic·roundPlinth·boxPlinth·plinthFor·light·tagSheet·TagBag·canvasTex·Board·box·cyl·rigid·disposeTree
//   전시대: frame(받침 + 모형 묶음 + 이름표 + 조명)·frontView·addStation·infoInto(함께 알아 둘 것·사진 칸·더 보기)·Exp
//   체험 창: ensureCss·el·btn·row·resultLine·levelRow·tabs·sorter(카드 → 칸 가르기)·noteRow·thoughtBox(적은 생각 남기기)·Marker·setHook·focusFit·Timeline
// 창 꾸밈 클래스는 「ir-」 로 시작한다(다른 관과 겹치지 않게). CSS 는 IR_CSS 를 ensureCss() 가 한 번 넣는다.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { BRIGHT } from '../../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { sfx } from '../../../../musk/kit/audio';
import { noteEl } from '../../../shared/note';
import { photoFigure, photosFor } from '../../../shared/photo';
import { INV_PHOTOS } from '../../photos';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { UI, type StationText } from './data';

/** 관 주제색: 남보라 + 옅은 남보라(registry 의 right 색과 같다) */
export const RI_COLOR = 0x5b6fd6;
export const RI_2 = 0xe1e5fa;
/** 구역 색: A 보라 → B 파랑 → C 초록 */
export const A_COLOR = 0x8a6fd6;
export const B_COLOR = 0x3f8fd6;
export const C_COLOR = 0x35a387;
export const ZONE_COLOR: Record<Slot['zone'], number> = { A: A_COLOR, B: B_COLOR, C: C_COLOR };
/** 권리 깃발 색(특허 · 실용신안 · 디자인 · 상표 · 저작권) */
export const FLAG_COLOR: Record<string, number> = { patent: 0x3f6fd6, utility: 0x2f9e8f, design: 0xd9682f, mark: 0xc9a227, copy: 0xb04fae, ind: 0x3f6fd6 };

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
  statics: THREE.Group;
  bright: boolean;
  M: ReturnType<typeof shared>;
}

const std = (color: number, metalness: number, roughness: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, metalness, roughness });

function shared(P: Palette, bright: boolean) {
  return {
    plinth: P.get('ir:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1c1d24, rough: 0.35 }))),
    plinthTop: P.get('ir:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x14151b, 0.3, 0.25))),
    glow: P.get('ir:glow', () => emissive(RI_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('ir:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('ir:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('ir:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('ir:frame', () => darkMetal({ color: 0x2b2c33, rough: 0.4 })),
    can: P.get('ir:can', () => darkMetal({ color: 0x15161a })),
    lens: P.get('ir:lens', () => emissive(0xfff4e6, 6)),
    lamp: P.get('ir:lamp', () => emissive(0xfff0d8, bright ? 2.2 : 3.6)),
    /** 서가 나무·짙은 나무·옅은 나무 */
    wood: P.get('ir:wood', () => std(bright ? 0x8a5a36 : 0x6a4428, 0.0, 0.6)),
    woodDark: P.get('ir:woodDark', () => std(bright ? 0x4b2f1d : 0x3a2414, 0.0, 0.6)),
    woodLight: P.get('ir:woodLight', () => std(0xc9a274, 0.0, 0.6)),
    /** 종이·서류철 */
    paper: P.get('ir:paper', () => std(0xf2ead6, 0.0, 0.85)),
    folderBlue: P.get('ir:folderBlue', () => std(0x3b4f9a, 0.05, 0.7)),
    folderRed: P.get('ir:folderRed', () => std(0x8a3a32, 0.05, 0.7)),
    folderGreen: P.get('ir:folderGreen', () => std(0x3c6a4e, 0.05, 0.7)),
    brass: P.get('ir:brass', () => std(0xc9a24a, 0.9, 0.3)),
    ink: P.get('ir:ink', () => std(0x1e2238, 0.2, 0.5)),
    felt: P.get('ir:felt', () => std(0x2f5a44, 0.0, 0.9)),
    glass: P.get('ir:glass', () => new THREE.MeshStandardMaterial({ color: 0xd6e4f2, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.25, depthWrite: false })),
    white: P.get('ir:white', () => std(0xf1eee8, 0.05, 0.5)),
    steel: P.get('ir:steel', () => std(bright ? 0x8f959c : 0x666c73, 0.85, 0.35)),
    red: P.get('ir:red', () => std(0xb4382e, 0.2, 0.5)),
    rubber: P.get('ir:rubber', () => std(0x222326, 0.0, 0.8)),
    blue: P.get('ir:blue', () => std(0x3f6fd6, 0.25, 0.45)),
    gray: P.get('ir:gray', () => std(0x7b7f88, 0.3, 0.55))
  };
}

export function makeCtx(kit: HallKit, name = 'ir:statics', shareP?: Palette): Ctx {
  const P = shareP ?? new Palette();
  const statics = new THREE.Group();
  statics.name = name;
  kit.root.add(statics);
  return { kit, P, statics, bright: kit.bright, M: shared(P, kit.bright) };
}

/** 같은 색의 단색 재질(이름이 같으면 하나) */
export function colorMat(c: Ctx, color: number, rough = 0.55, metal = 0.1): THREE.MeshStandardMaterial {
  return c.P.get(`ir:c${color.toString(16)}`, () => std(color, metal, rough));
}

export function addStatic(c: Ctx, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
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
  const top = new THREE.Mesh(new THREE.CircleGeometry(r - e - 0.01, 40), c.M.plinthTop);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, h + 0.003, z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.06, 0.016, 6, 56), glow ?? c.M.glow);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.05, z);
  c.statics.add(body, top, ring);
  if (collide) c.kit.collider.addCircle(x, z, r + 0.12);
}

/** 네모 받침(정적 묶음). 가운데 [x,z], 반 너비 hw·반 깊이 hd(받침의 x·z 축 그대로), 윗면 높이 h */
export function boxPlinth(c: Ctx, x: number, z: number, hw: number, hd: number, h: number, collide = true, glow?: THREE.Material): void {
  const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, h - 0.1, hd * 2), c.M.plinth);
  body.position.set(x, 0.08 + (h - 0.1) / 2, z);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 0.1, 0.08, hd * 2 - 0.1), c.M.frame);
  foot.position.set(x, 0.04, z);
  const top = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.02, 0.03, hd * 2 + 0.02), c.M.plinthTop);
  top.position.set(x, h - 0.015, z);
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
  if (collide) c.kit.collider.addBox(x, z, hw + 0.1, hd + 0.1);
}

/** 자리(slot) 꼴대로 받침을 짓고 윗면 높이를 돌려준다. wall 은 받침 없이 0 */
export function plinthFor(c: Ctx, s: Slot, glow?: THREE.Material): number {
  const r = Math.min(s.r, 2.3);
  if (s.plinth === 'round') {
    const h = 0.8;
    roundPlinth(c, s.pos[0], s.pos[1], Math.min(0.8, r * 0.6), h, true, glow);
    return h;
  }
  if (s.plinth === 'box') {
    const h = 0.82;
    boxPlinth(c, s.pos[0], s.pos[1], Math.min(1.3, r * 0.6), Math.min(0.75, r * 0.36), h, true, glow);
    return h;
  }
  return 0;
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). 그림자는 이 관에서 받침 조명 몇 개만 */
export function light(c: Ctx, from: [number, number, number], to: [number, number, number], o: { color?: number; intensity?: number; angle?: number; shadow?: boolean } = {}): THREE.SpotLight {
  const color = o.color ?? 0xfff0dc;
  const angle = o.angle ?? 0.36;
  const s = new THREE.SpotLight(color, (o.intensity ?? 160) * 2.2, 0, angle, 0.5, 2);
  s.position.set(...from);
  s.target.position.set(...to);
  if (o.shadow && c.kit.quality === 'high' && c.kit.shadowBudget > 0) {
    c.kit.shadowBudget--;
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.bias = -0.0004;
    s.shadow.normalBias = 0.03;
    s.shadow.camera.near = 1;
    s.shadow.camera.far = 20;
  }
  c.kit.root.add(s, s.target);
  const fix = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.24, 12), c.M.can);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), c.M.lens);
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -0.121;
  fix.add(can, lens);
  fix.position.set(from[0], from[1] + 0.1, from[2]);
  fix.lookAt(...to);
  fix.rotateX(-Math.PI / 2);
  c.statics.add(fix);
  return s;
}

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 값 v 를 목표 to 로 부드럽게(속도 k) */
export const ease = (v: number, to: number, dt: number, k = 5): number => v + (to - v) * (1 - Math.exp(-k * dt));

export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ───────── 글자 이름표 ─────────

type TagItem = { text: string; pos: [number, number, number]; yaw?: number; pitch?: number; color?: number };

/** 여러 이름표를 한 텍스처 아틀라스로(그리기 호출 1). 판은 +z 를 본다(yaw 로 돌림). 한 면만 그린다 */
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
    // 비치지 않게(밝은 받침 위에서 뒤가 비쳐 회색으로 떠 보이던 것)
    g.fillStyle = 'rgb(20,20,30)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? RI_COLOR);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#f4f2ee';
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
  const m = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.FrontSide }));
  m.renderOrder = 3;
  return m;
}

/** 이름표 모으기: 구역마다 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'ir:tags'): THREE.Mesh | null {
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

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d')!;
  draw(g);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 그림판(캔버스로 그리고 다시 그릴 수 있는 판). 앞면 +z, 가운데가 원점. 조명을 받지 않는다 */
export class Board {
  readonly mesh: THREE.Mesh;
  readonly g: CanvasRenderingContext2D;
  readonly tex: THREE.CanvasTexture;
  constructor(
    readonly pw: number,
    readonly ph: number,
    w: number,
    h: number,
    private draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
    glow = 0.85
  ) {
    const cv = document.createElement('canvas');
    cv.width = pw;
    cv.height = ph;
    this.g = cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, color: new THREE.Color(1, 1, 1).multiplyScalar(Math.min(1, 0.15 + glow)), toneMapped: false }));
    this.redraw();
  }
  redraw(): void {
    this.g.clearRect(0, 0, this.pw, this.ph);
    this.draw(this.g, this.pw, this.ph);
    this.tex.needsUpdate = true;
  }
  setDraw(f: (g: CanvasRenderingContext2D, w: number, h: number) => void): void {
    this.draw = f;
    this.redraw();
  }
}

/** 캔버스 글 줄바꿈(낱말 단위, 한글은 글자 단위로도) */
export function wrapLines(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const ch of text) {
    const t = cur + ch;
    if (g.measureText(t).width > maxW && cur) {
      const sp = cur.lastIndexOf(' ');
      if (sp > cur.length * 0.5) {
        out.push(cur.slice(0, sp));
        cur = cur.slice(sp + 1) + ch;
      } else {
        out.push(cur);
        cur = ch;
      }
    } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

export function box(mat: THREE.Material, size: [number, number, number], pos: [number, number, number]): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  m.position.set(...pos);
  return m;
}

export function cyl(mat: THREE.Material, r: number, len: number, pos: [number, number, number], axis: 'x' | 'y' | 'z' = 'y', seg = 14): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, r, len, seg);
  if (axis === 'x') geo.rotateZ(Math.PI / 2);
  else if (axis === 'z') geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  return m;
}

/** 깃발 하나(막대 + 천) — 천 재질은 색마다 하나 */
export function flagMesh(c: Ctx, color: number, h = 0.26): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(c.M.steel, 0.006, h, [0, h / 2, 0], 'y', 6));
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.5, h * 0.32), c.P.get(`ir:flag${color.toString(16)}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide, emissive: color, emissiveIntensity: c.bright ? 0.15 : 0.4 })));
  cloth.position.set(h * 0.25, h - h * 0.17, 0);
  g.add(cloth);
  return g;
}

/** 버리기(체험 중 따로 만든 것) */
export function disposeTree(o: THREE.Object3D): void {
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
  });
  o.removeFromParent();
}

/** 함께 움직이는(또는 서 있는) 묶음 안의 무늬 없는 부품을 한 메시로. 따로 움직이는 바로 아래 자식은 keep 에 */
export function rigid(groups: THREE.Object3D[], keep: THREE.Object3D[] = []): void {
  for (const g of groups) {
    const off = keep.filter((o) => o.parent === g);
    for (const o of off) g.remove(o);
    collapseStatics(g);
    for (const o of off) g.add(o);
  }
}

// ───────── 체험 카메라 ─────────

export type View = { pos: [number, number, number]; target: [number, number, number] };

/** 좁은(세로) 화면에서는 더 멀리, 방 밖으로 나가면 같은 거리를 지키며 위로 */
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
    py = Math.min(py, 5.8);
  }
  return { pos: [px, py, pz], target: v.target };
}

export function focusFit(x: { focus(view: View, dur?: number): void }, v: View, dur?: number): void {
  x.focus(fitView(v), dur);
}

// ───────── 전시대 틀 ─────────

export interface Frame {
  top: number;
  fx: number;
  fz: number;
  /** 모형 묶음(받침 윗면 가운데, 앞 +z) */
  g: THREE.Group;
  slot: Slot;
}

/** 받침 + 모형 묶음 + 제목 이름표(모형 위 tagY) + 전시 조명 */
export function frame(c: Ctx, s: Slot, tags: TagBag, title: string, tagY = 1.25, shadow = false): Frame {
  const [x, z] = s.pos;
  const glow = s.zone === 'A' ? c.M.glowA : s.zone === 'B' ? c.M.glowB : c.M.glowC;
  const top = plinthFor(c, s, glow);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  tags.add(title, [x + fx * 0.05, top + tagY, z + fz * 0.05], { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
  light(c, [x + fx * 2.0, 4.9, z + fz * 2.0], [x, top + 0.4, z], { intensity: 160, angle: 0.42, shadow });
  return { top, fx, fz, g, slot: s };
}

/** 모형 좌표 → 바깥 좌표 */
export function world(f: Frame, p: [number, number, number]): [number, number, number] {
  const v = new THREE.Vector3(...p).applyAxisAngle(new THREE.Vector3(0, 1, 0), f.g.rotation.y).add(f.g.position);
  return [v.x, v.y, v.z];
}

/** 모형 좌표(f.g 안)로 만든 움직이지 않는 메시를 정적 묶음(kit.root 좌표)으로 옮겨 넣는다 */
export function toStatic(c: Ctx, f: Frame, ...ms: THREE.Mesh[]): void {
  f.g.updateMatrix();
  for (const m of ms) {
    m.updateMatrix();
    m.applyMatrix4(f.g.matrix);
    c.statics.add(m);
  }
}

/** 앞에서 비스듬히 내려다보는 시점 */
export function frontView(f: Frame, dist: number, h: number, ty: number, side = 0): View {
  return { pos: world(f, [side, h, dist]), target: world(f, [0, ty, 0]) };
}

// ───────── 체험 창 도우미(DOM) ─────────

export const IR_CSS = `
.ir-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.ir-row .mk-btn{flex:1 1 auto;margin:0}
.ir-row .mk-btn:disabled{opacity:.4;cursor:default}
.ir-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.ir-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.ir-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.ir-res.info{display:block;background:rgba(91,111,214,.13);border:1px solid rgba(120,140,230,.55)}
.ir-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.85}
.ir-cards{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.ir-cards button{flex:1 1 40%;text-align:left;border-radius:9px;border:1px solid rgba(120,140,230,.5);background:rgba(91,111,214,.1);color:inherit;font-size:13px;font-weight:800;padding:7px 8px;cursor:pointer;line-height:1.3;min-height:38px}
.ir-cards button.sel{border-color:#8fa0ff;background:rgba(91,111,214,.42)}
.ir-cards button.done{opacity:.42;border-color:rgba(110,210,140,.7);cursor:default}
.ir-cards button.bad{border-color:#ff6a50;background:rgba(220,70,50,.28)}
.ir-bins{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:5px;margin:4px 0}
.ir-bins button{border-radius:10px;border:1px dashed rgba(120,140,230,.7);background:rgba(91,111,214,.06);color:inherit;font-weight:900;font-size:13.5px;cursor:pointer;padding:7px 6px;min-height:62px;display:flex;flex-direction:column;align-items:stretch;gap:3px;text-align:left}
.ir-bins button small{font-size:11.5px;font-weight:700;opacity:.72}
.ir-bins button em{font-style:normal;font-size:12px;font-weight:800;color:#9fe0b4;line-height:1.25}
.ir-bins button.bad{border-color:#ff6a50;background:rgba(220,70,50,.28);border-style:solid}
.ir-bins button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.2);border-style:solid}
.ir-blink{animation:irBlink 1s ease-in-out infinite}
@keyframes irBlink{0%,100%{box-shadow:0 0 0 0 rgba(140,160,255,0)}50%{box-shadow:0 0 0 4px rgba(140,160,255,.85)}}
.ir-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(255,190,80,.12);border:1px solid rgba(255,190,80,.45)}
.ir-tip:empty{display:none}
.ir-path{display:flex;gap:4px;flex-wrap:wrap;margin:6px 0;align-items:stretch}
.ir-path span{flex:1 1 70px;min-height:46px;border-radius:9px;border:1px dashed rgba(120,140,230,.6);padding:4px 5px;font-size:12px;font-weight:800;line-height:1.25;display:flex;flex-direction:column;justify-content:center}
.ir-path span.fill{border-style:solid;background:rgba(91,111,214,.28)}
.ir-path span.flag{border-color:#d6a443;background:rgba(214,164,67,.3)}
.ir-path span small{font-size:10.5px;font-weight:700;opacity:.7}
.ir-note{margin:6px 0 2px;display:flex;gap:6px;flex-wrap:wrap}
.ir-think{width:100%;box-sizing:border-box;min-height:58px;border-radius:9px;border:1px solid rgba(120,140,230,.5);background:rgba(0,0,0,.18);color:inherit;font:inherit;font-size:13.5px;padding:7px 8px;margin:4px 0;resize:vertical}
.ir-q{margin:6px 0;padding:8px 10px;border-radius:10px;border:1px solid rgba(120,140,230,.45);background:rgba(91,111,214,.07)}
.ir-q b{display:block;font-size:13.5px;line-height:1.45;margin-bottom:3px}
.ir-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;margin:4px 0}
.ir-cal button{min-height:32px;border-radius:7px;border:1px solid rgba(120,140,230,.4);background:rgba(91,111,214,.07);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:0}
.ir-cal button.good{background:rgba(60,160,90,.45);border-color:rgba(110,210,140,.9)}
.ir-cal button.bad{background:rgba(220,70,50,.35);border-color:#ff6a50}
.ir-tag{display:inline-block;margin:2px 4px 2px 0;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:800;background:rgba(214,164,67,.2);border:1px solid rgba(214,164,67,.55)}
.mk-btn.ir-on{background:#5b6fd6;color:#fff;border-color:transparent}
@media (max-width:760px){.ir-cards button{font-size:12px;min-height:34px;flex-basis:46%}.ir-bins button{min-height:52px;font-size:12.5px}.ir-path span{flex-basis:56px;font-size:11px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.invRight = '1';
  s.textContent = IR_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export function btn(parent: HTMLElement, label: string, onClick: () => void, primary = false): HTMLButtonElement {
  const b = el('button', primary ? 'mk-btn mk-btn-primary' : 'mk-btn', label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  parent.appendChild(b);
  return b;
}

/** 단추 한 줄 */
export function row(parent: HTMLElement, items: [string, () => void, boolean?][]): HTMLButtonElement[] {
  const r = el('div', 'ir-row');
  const out = items.map(([label, f, primary]) => btn(r, label, f, !!primary));
  parent.appendChild(r);
  return out;
}

export type Result = { el: HTMLElement; set(kind: 'ok' | 'bad' | 'info' | '', text: string): void; kind(): string };

/** 결과 줄(ok 성공 · bad 실패 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): Result {
  const d = el('div', 'ir-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      k = kind;
      d.className = `ir-res ${kind}`;
      d.textContent = text;
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad') sfx('wrong');
    },
    kind: () => k
  };
}

/** 쉬움/보통 고르기 + 설명 한 줄 */
export function levelRow(p: ExpPanel, easyText: string, normalText: string, onPick: (easy: boolean) => void, parent?: HTMLElement): void {
  const help = el('p', 'mk-exp-note', easyText);
  const ch = p.choices(UI.levels, (i) => {
    help.textContent = i === 0 ? easyText : normalText;
    onPick(i === 0);
  });
  if (parent) parent.append(ch.el, help);
  else p.body.appendChild(help);
}

/** 탭(체험 ㄱ·ㄴ): 이름 줄 + 탭마다 칸. 돌려준 칸에 조작을 짓는다 */
export function tabs(p: ExpPanel, names: string[], onPick?: (i: number) => void): [HTMLElement, HTMLElement] {
  const panes = [el('div'), el('div')] as [HTMLElement, HTMLElement];
  p.choices(names, (i) => {
    panes.forEach((d, k) => (d.style.display = k === i ? '' : 'none'));
    onPick?.(i);
  });
  for (const d of panes) p.body.appendChild(d);
  panes.forEach((d, k) => (d.style.display = k === 0 ? '' : 'none'));
  return panes;
}

/** 꼬리표 줄(NOTE 낱말 또는 보기 표시 글) */
export function noteRow(parent: HTMLElement, keys: string[]): HTMLElement {
  const n = el('p', 'ir-note');
  for (const k of keys) n.appendChild(noteEl(k));
  parent.appendChild(n);
  return n;
}

/** 보기 표시 알약(교과서의 보기 · 지어낸 보기예요) */
export function tagPill(text: string): HTMLElement {
  return el('span', 'ir-tag', text);
}

const THINK_KEY = 'tech-inv-right-thoughts-v1';

/** 적은 생각 남기기(정답 없는 질문) — 이 기기의 localStorage 에만 */
export function thoughtBox(parent: HTMLElement, key: string, placeholder: string, savedText: string, saveLabel: string): HTMLTextAreaElement {
  const ta = el('textarea', 'ir-think');
  ta.placeholder = placeholder;
  let store: Record<string, string> = {};
  try {
    store = JSON.parse(localStorage.getItem(THINK_KEY) || '{}') as Record<string, string>;
  } catch {
    store = {};
  }
  ta.value = store[key] ?? '';
  parent.appendChild(ta);
  const msg = el('p', 'mk-exp-note');
  const b = el('button', 'mk-btn', saveLabel);
  b.type = 'button';
  b.addEventListener('click', () => {
    store[key] = ta.value.trim();
    try {
      localStorage.setItem(THINK_KEY, JSON.stringify(store));
      msg.textContent = savedText;
    } catch {
      msg.textContent = '';
    }
  });
  parent.append(b, msg);
  return ta;
}

// ───────── 카드 → 칸 가르기(여러 전시대가 함께 쓴다) ─────────

export interface SortBin {
  id: string;
  label: string;
  hint?: string;
  /** 쉬움에서 보이는 빈칸 수 */
  slots?: number;
}
export interface SortCard {
  id: string;
  label: string;
  /** 받는 칸(빈 배열 = 어디에도 들어가지 않는 카드) */
  ok: string[];
}
export interface SorterOpts {
  bins: SortBin[];
  cards: SortCard[];
  /** 카드를 칸에 놓을 때: 맞으면 null(또는 맞은 글), 틀리면 까닭 글 */
  judge(card: SortCard, bin: SortBin): { ok: boolean; text: string };
  /** 칸에 들어간 카드가 다 찼을 때 */
  onDone(): void;
  onPlace?(card: SortCard, bin: SortBin, ok: boolean): void;
  /** 틀린 카드를 「다 본 카드」로 치울지(어디에도 들어가지 않는 카드) */
  retireWrong?: (card: SortCard) => boolean;
  res: Result;
  hintMode?: 'always' | 'easy' | 'button';
}
export interface Sorter {
  el: HTMLElement;
  setEasy(e: boolean): void;
  reset(): void;
  place(cardId: string, binId: string): void;
  done(): boolean;
  state(): { placed: Record<string, string>; retired: string[]; sel: string };
}

/** 카드를 고르고 칸을 눌러 놓는 조작. 맞으면 칸 안에 카드 이름이 남고, 틀리면 되돌아오며 까닭이 뜬다 */
export function sorter(parent: HTMLElement, o: SorterOpts, labels: { pick: string; left: string; meaning: string }): Sorter {
  const wrap = el('div');
  const cardsEl = el('div', 'ir-cards');
  const binsEl = el('div', 'ir-bins');
  const leftEl = el('p', 'mk-exp-note');
  wrap.append(cardsEl, binsEl, leftEl);
  parent.appendChild(wrap);
  let easy = true;
  let showHint = false;
  let sel = '';
  const placed: Record<string, string> = {};
  const retired = new Set<string>();
  const cardBtn = new Map<string, HTMLButtonElement>();
  const binBtn = new Map<string, { b: HTMLButtonElement; small: HTMLElement; em: HTMLElement }>();
  const need = o.cards.filter((c) => c.ok.length > 0);
  const paint = (): void => {
    for (const c of o.cards) {
      const b = cardBtn.get(c.id)!;
      b.classList.toggle('sel', sel === c.id);
      b.classList.toggle('done', !!placed[c.id] || retired.has(c.id));
      b.disabled = !!placed[c.id] || retired.has(c.id);
    }
    for (const bn of o.bins) {
      const x = binBtn.get(bn.id)!;
      const inside = o.cards.filter((c) => placed[c.id] === bn.id).map((c) => c.label);
      x.em.textContent = inside.join(' · ');
      const hintOn = o.hintMode === 'always' || (o.hintMode === 'button' ? showHint || easy : easy);
      const parts: string[] = [];
      if (bn.hint && hintOn) parts.push(bn.hint);
      if (easy && bn.slots) parts.push(fillN(labels.left, bn.slots - inside.length));
      x.small.textContent = parts.join(' · ');
    }
    const left = need.filter((c) => !placed[c.id]).length;
    // 칸 수를 세는 상자가 있으면 빈칸 수, 아니면 어디에도 들지 않는 카드까지 센 남은 카드 수
    const shown = o.bins.some((b) => b.slots) ? left : o.cards.filter((c) => !placed[c.id] && !retired.has(c.id)).length;
    leftEl.textContent = left ? fillN(labels.left, shown) : '';
  };
  for (const c of o.cards) {
    const b = el('button', '', c.label);
    b.type = 'button';
    b.addEventListener('click', () => {
      sel = sel === c.id ? '' : c.id;
      paint();
    });
    cardBtn.set(c.id, b);
    cardsEl.appendChild(b);
  }
  for (const bn of o.bins) {
    const b = el('button');
    b.type = 'button';
    const t = el('span', '', bn.label);
    const small = el('small');
    const em = el('em');
    b.append(t, small, em);
    b.addEventListener('click', () => api.place(sel, bn.id));
    binBtn.set(bn.id, { b, small, em });
    binsEl.appendChild(b);
  }
  if (o.hintMode === 'button') {
    const hb = el('button', 'mk-btn', labels.meaning);
    hb.type = 'button';
    hb.addEventListener('click', () => {
      showHint = !showHint;
      paint();
    });
    wrap.insertBefore(hb, binsEl);
  }
  const flash = (b: HTMLElement, cls: string): void => {
    b.classList.add(cls);
    setTimeout(() => b.classList.remove(cls), 900);
  };
  const api: Sorter = {
    el: wrap,
    setEasy(e) {
      easy = e;
      paint();
    },
    reset() {
      sel = '';
      for (const k of Object.keys(placed)) delete placed[k];
      retired.clear();
      paint();
    },
    place(cardId, binId) {
      const card = o.cards.find((c) => c.id === cardId);
      const bin = o.bins.find((b) => b.id === binId);
      if (!bin) return;
      if (!card) {
        o.res.set('info', labels.pick);
        return;
      }
      if (placed[card.id] || retired.has(card.id)) return;
      const r = o.judge(card, bin);
      const x = binBtn.get(bin.id)!;
      if (r.ok) {
        placed[card.id] = bin.id;
        sel = '';
        flash(x.b, 'good');
        o.res.set('info', r.text);
      } else {
        flash(x.b, 'bad');
        flash(cardBtn.get(card.id)!, 'bad');
        if (o.retireWrong?.(card)) {
          retired.add(card.id);
          sel = '';
        }
        o.res.set('bad', r.text);
      }
      o.onPlace?.(card, bin, r.ok);
      paint();
      if (r.ok && api.done()) o.onDone();
    },
    done: () => need.every((c) => !!placed[c.id]),
    state: () => ({ placed: { ...placed }, retired: [...retired], sel })
  };
  paint();
  return api;
}

function fillN(s: string, n: number): string {
  return s.replace('{수}', String(n));
}

/** 시간을 두고 차례로 부르기(체험을 나가면 cancel) */
export class Timeline {
  private q: { at: number; f: () => void }[] = [];
  private t = 0;
  add(after: number, f: () => void): void {
    const last = this.q.length ? this.q[this.q.length - 1]!.at : this.t;
    this.q.push({ at: Math.max(last, this.t) + after, f });
  }
  get busy(): boolean {
    return this.q.length > 0;
  }
  cancel(): void {
    this.q.length = 0;
  }
  update(dt: number): void {
    this.t += dt;
    while (this.q.length && this.q[0]!.at <= this.t) this.q.shift()!.f();
  }
}

/** 창 안 사진 칸(사진 표에 이 전시대 사진이 있을 때만) */
export function photosInto(parent: HTMLElement, stationId: string): void {
  for (const p of photosFor(INV_PHOTOS, stationId)) {
    const f = photoFigure('inv', p, p.title);
    if (f) parent.appendChild(f);
  }
}

/** 함께 알아 둘 것·사진 칸·더 보기를 창에 붙인다 */
export function infoInto(p: ExpPanel, t: StationText): void {
  if (t.also) {
    const a = el('p', 'tm-six-also');
    a.append(el('b', '', '함께 알아 둘 것'), el('span', '', t.also));
    p.body.appendChild(a);
  }
  photosInto(p.body, t.id);
  if (t.more) p.text(t.more, 'mk-exp-note');
}

/**
 * 화면 눌러 물체 맞히기: 캔버스 클릭(끌기 아님) → 광선 → targets 중 맞은 것.
 * 돌려준 함수를 부르면 듣기를 멈춘다.
 */
export function pickOn(c: Ctx, targets: THREE.Object3D[], onHit: (hit: THREE.Intersection) => void): () => void {
  const elc = c.kit.renderer.domElement;
  const ray = new THREE.Raycaster();
  let down: [number, number] | null = null;
  const pd = (e: PointerEvent): void => {
    down = [e.clientX, e.clientY];
  };
  const pu = (e: PointerEvent): void => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    down = null;
    const r = elc.getBoundingClientRect();
    const v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v, c.kit.camera);
    const hit = ray.intersectObjects(targets, true)[0];
    if (hit) onHit(hit);
  };
  elc.addEventListener('pointerdown', pd);
  elc.addEventListener('pointerup', pu);
  return () => {
    elc.removeEventListener('pointerdown', pd);
    elc.removeEventListener('pointerup', pu);
  };
}

// ───────── 전시대 ─────────

export interface Part {
  update?(dt: number, t: number): void;
  dispose?(): void;
}

export type StationBuilder = (c: Ctx, slot: Slot, tags: TagBag) => Part;

export function zoneOf(parts: Part[], stations: number): { stations: number; update(dt: number, t: number): void; dispose(): void } {
  return {
    stations,
    update(dt, t) {
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
    }
  };
}

export interface ExpSpec {
  title: string;
  line: string;
  desc: string[];
  view: View;
  build(x: ExperienceCtx, p: ExpPanel): void;
  update?(dt: number, t: number): void;
  after?(x: ExperienceCtx, p: ExpPanel): void;
  exit?(): void;
  orbit?: [number, number];
}

/** 조작 칸을 짓는 체험(제목 → build → 설명 → after, 카메라 맞춤) */
export class Exp implements Experience {
  private on = false;
  constructor(private s: ExpSpec) {}
  enter(x: ExperienceCtx): void {
    ensureCss();
    this.on = true;
    x.panel.title(this.s.title, this.s.line);
    this.s.build(x, x.panel);
    if (this.s.desc.length) x.panel.text(this.s.desc);
    this.s.after?.(x, x.panel);
    focusFit(x, this.s.view);
    if (this.s.orbit) x.setOrbitLimits(this.s.orbit[0], this.s.orbit[1]);
  }
  update(dt: number, t: number): void {
    if (this.on) this.s.update?.(dt, t);
  }
  exit(): void {
    if (!this.on) return;
    this.on = false;
    this.s.exit?.();
  }
}

/** 받침 없는 전시대 등록(전시물·받침은 따로 지어 둔다) — 전시대 하나에 한 번만 */
export function addStation(c: Ctx, o: { id: string; title: string; pos: [number, number]; exp?: Experience; desc?: string[]; reach?: number; bubbleY?: number; verb?: string }): void {
  c.kit.station({ id: o.id, title: o.title, pos: o.pos, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: o.reach ?? 2.6, bubbleY: o.bubbleY ?? 2.2, verb: o.verb ?? UI.try, experience: o.exp, desc: o.desc });
}

/** 받침 앞 전시대 등록 자리(통로 쪽) */
export function frontPos(f: Frame, d = 1.2): [number, number] {
  return [f.slot.pos[0] + f.fx * d, f.slot.pos[1] + f.fz * d];
}

/** 잘못된 곳을 짚는 붉은 고리(깊이 검사 없이 늘 보임, 깜박임) */
export class Marker {
  readonly mesh: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  constructor(r = 0.08) {
    this.mat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.9, depthTest: false });
    this.mesh = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.16, 8, 28), this.mat);
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    this.mesh.name = 'ir:marker';
  }
  at(parent: THREE.Object3D, pos: [number, number, number], faceY = 0): void {
    parent.add(this.mesh);
    this.mesh.position.set(...pos);
    this.mesh.rotation.set(0, faceY, 0);
    this.mesh.visible = true;
  }
  hide(): void {
    this.mesh.visible = false;
  }
  update(t: number): void {
    if (!this.mesh.visible) return;
    this.mesh.scale.setScalar(1 + 0.18 * Math.sin(t * 7));
    this.mat.opacity = 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(t * 7));
  }
}

/** 검증용 체험 훅(개발 중에만): window.__invRight 에 전시대별 상태 함수를 모은다 */
const HOOK: Record<string, unknown> = {};
export function setHook(id: string, h: unknown | null): void {
  if (!import.meta.env.DEV) return;
  if (h) HOOK[id] = h;
  else delete HOOK[id];
  const w = window as unknown as Record<string, unknown>;
  const base: Record<string, unknown> = {
    get fast() {
      return (HOOK.__fast as number) ?? 1;
    },
    set fast(v: number) {
      HOOK.__fast = v;
    },
    open: () => Object.keys(HOOK).filter((k) => !k.startsWith('__')),
    state: () => {
      const k = Object.keys(HOOK).find((x) => !x.startsWith('__'));
      const s = k ? (HOOK[k] as { state(): unknown }).state() : null;
      return s;
    },
    call: (name: string, arg?: unknown) => {
      for (const [k, v] of Object.entries(HOOK)) {
        if (k.startsWith('__')) continue;
        const f = (v as Record<string, unknown>)[name];
        if (typeof f === 'function') return (f as (a?: unknown) => unknown)(arg);
      }
      return undefined;
    }
  };
  // 열린 전시대 훅의 함수를 바로 부를 수 있게(검증 스크립트 call:이름=값)
  for (const [k, v] of Object.entries(HOOK)) {
    if (k.startsWith('__')) continue;
    for (const [name, f] of Object.entries(v as Record<string, unknown>)) if (typeof f === 'function' && name !== 'state' && !(name in base)) base[name] = f;
  }
  w.__invRight = base;
}

/** 배속(검증용) */
export function fastK(): number {
  return import.meta.env.DEV ? ((HOOK.__fast as number) ?? 1) : 1;
}
