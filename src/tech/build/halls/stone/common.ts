// 흙과 돌의 관 공통 도우미. 돌·화살표 같은 꼴은 mech.ts, 받침 위 좌표와 체험 창 뼈대는 kit.ts, 힘의 셈은 force.ts.
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·칠한 덩어리(painted)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics(한 색 재질) 또는 c.painted(꼭짓점 색)에 넣는다 — 관을 다 지은 뒤 index.ts 에서 한 번에 합친다.
// 재질·묶음 이름은 「st:」, 창 꾸밈 클래스는 「stn-」 로 시작한다(다른 관과 겹치지 않게).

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
import { BUILD_PHOTOS } from '../../photos';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { PHOTO_CAP, UI, type LinkText, type StationText } from './data';

/** 관 주제색(registry 의 stone 색과 같다) */
export const STONE_COLOR = 0x9b7b55;
export const STONE_2 = 0xeee2d0;
/** 구역 색: A 흙빛 → B 돌빛 초록 → C 보라 → D 풀빛. 힘의 색(붉음·푸름)과 겹치지 않게 고른다 */
export const A_COLOR = 0xb98546;
export const B_COLOR = 0x4f9a86;
export const C_COLOR = 0x8f74c4;
export const D_COLOR = 0x7f9a3e;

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
  /** 움직이지 않는 메시를 넣는 묶음(index 가 build 끝에 합친다) */
  statics: THREE.Group;
  /** 꼭짓점 색으로 칠한 움직이지 않는 덩어리들(방 좌표). statics 를 합치는 도우미는 꼭짓점 색을 지우므로 따로 모은다 */
  painted: THREE.BufferGeometry[];
  bright: boolean;
  M: ReturnType<typeof shared>;
}

const std = (color: number | THREE.Color, metalness: number, roughness: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, metalness, roughness });

function shared(P: Palette, bright: boolean) {
  const glow = (name: string, color: number) => P.get(name, () => emissive(color, bright ? 2.0 : 3.2));
  return {
    plinth: P.get('st:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1d2024, rough: 0.4 }))),
    plinthTop: P.get('st:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x121417, 0.3, 0.3))),
    glowA: glow('st:glowA', A_COLOR),
    glowB: glow('st:glowB', B_COLOR),
    glowC: glow('st:glowC', C_COLOR),
    glowD: glow('st:glowD', D_COLOR),
    frame: P.get('st:frame', () => darkMetal({ color: 0x2a2d31, rough: 0.45 })),
    can: P.get('st:can', () => darkMetal({ color: 0x141618 })),
    lens: P.get('st:lens', () => emissive(0xfff1dc, 6)),
    steel: P.get('st:steel', () => std(bright ? 0xb0a797 : 0x7d766a, 0.4, 0.5)),
    steelDark: P.get('st:steelDark', () => std(0x5b5247, 0.4, 0.55)),
    /** 꼭짓점 색 재질(움직이는 덩어리 하나 = 그리기 호출 1) */
    vc: P.get('st:vc', () => new THREE.MeshStandardMaterial({ color: bright ? 0xffffff : 0xd0d0d0, vertexColors: true, metalness: 0.02, roughness: 0.82 })),
    /** 덩어리 무리의 재질(색은 하나마다) */
    many: P.get('st:many', () => new THREE.MeshStandardMaterial({ color: bright ? 0xffffff : 0xcfcfcf, metalness: 0.02, roughness: 0.82 })),
    /** 화살표·구슬 무리의 재질 — 조명이 약한 곳에서도 힘의 색이 읽히게 빛을 받지 않는다 */
    sign: P.get('st:sign', () => new THREE.MeshBasicMaterial({ color: bright ? 0xffffff : 0xe6e6e6, toneMapped: false })),
    water: P.get('st:water', () => new THREE.MeshStandardMaterial({ color: 0x3fb3a8, transparent: true, opacity: 0.72, roughness: 0.2, metalness: 0.05, depthWrite: false }))
  };
}

export function makeCtx(kit: HallKit): Ctx {
  const P = new Palette();
  const statics = new THREE.Group();
  statics.name = 'st:statics';
  kit.root.add(statics);
  return { kit, P, statics, painted: [], bright: kit.bright, M: shared(P, kit.bright) };
}

/** 메시 하나를 정적 묶음에 */
export function addStatic(c: Ctx, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  c.statics.add(m);
  return m;
}

/** 자리(slot) 꼴대로 네모 받침을 짓고 윗면 높이를 돌려준다. 둘레 아래에 구역색 빛 띠 */
export function plinthFor(c: Ctx, s: Slot, glow: THREE.Material): number {
  if (s.h <= 0) return 0;
  const [x, z] = s.pos;
  const [hw, hd] = s.half;
  const h = s.h;
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, dx = 0, dz = 0): void => {
    addStatic(c, geo, mat, x + dx, y, z + dz).receiveShadow = true;
  };
  put(new THREE.BoxGeometry(hw * 2, h - 0.1, hd * 2), c.M.plinth, 0.08 + (h - 0.1) / 2);
  put(new THREE.BoxGeometry(hw * 2 - 0.1, 0.08, hd * 2 - 0.1), c.M.frame, 0.04);
  put(new THREE.BoxGeometry(hw * 2 + 0.02, 0.03, hd * 2 + 0.02), c.M.plinthTop, h - 0.015);
  for (const k of [-1, 1]) {
    put(new THREE.BoxGeometry(hw * 2 - 0.1, 0.02, 0.02), glow, 0.07, 0, k * (hd - 0.05));
    put(new THREE.BoxGeometry(0.02, 0.02, hd * 2 - 0.1), glow, 0.07, k * (hw - 0.05), 0);
  }
  c.kit.collider.addBox(x, z, hw + 0.1, hd + 0.1);
  return h;
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). hang = 매다는 천장 높이 */
export function light(c: Ctx, from: [number, number, number], to: [number, number, number], o: { color?: number; intensity?: number; angle?: number; shadow?: boolean; hang?: number } = {}): void {
  const s = new THREE.SpotLight(o.color ?? 0xfff4e4, (o.intensity ?? 140) * (c.bright ? 2.2 : 1.25), 0, o.angle ?? 0.6, 0.5, 2);
  s.position.set(...from);
  s.target.position.set(...to);
  if (o.shadow && c.kit.quality === 'high' && c.kit.shadowBudget > 0) {
    c.kit.shadowBudget--;
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.bias = -0.0004;
    s.shadow.normalBias = 0.03;
    s.shadow.camera.near = 1;
    s.shadow.camera.far = 26;
  }
  c.kit.root.add(s, s.target);
  const fix = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 12), c.M.can);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), c.M.lens);
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -0.131;
  fix.add(can, lens);
  fix.position.set(from[0], from[1] + 0.1, from[2]);
  fix.lookAt(...to);
  fix.rotateX(-Math.PI / 2);
  c.statics.add(fix);
  if (o.hang) {
    const y0 = from[1] + 0.1;
    addStatic(c, new THREE.CylinderGeometry(0.018, 0.018, o.hang - y0, 8), c.M.can, from[0], (o.hang + y0) / 2, from[2]);
  }
}

export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const clamp01 = (v: number): number => clamp(v, 0, 1);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 값 v 를 목표 to 로 부드럽게(속도 k) */
export const ease = (v: number, to: number, dt: number, k = 4): number => v + (to - v) * (1 - Math.exp(-k * dt));
/** 값 v 를 목표 to 로 고른 빠르기로 */
export const toward = (v: number, to: number, d: number): number => (Math.abs(to - v) <= d ? to : v + Math.sign(to - v) * d);

/** 결정적 난수(같은 모양이 매번 나오게) */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ───────── 글자 이름표 ─────────

export type TagItem = { text: string; pos: [number, number, number]; yaw?: number; color?: number };

/** 여러 이름표를 한 텍스처로(그리기 호출 1). 판은 +z 를 본다(yaw 로 돌림). 한 면만 그린다 */
export function tagSheet(items: TagItem[], h: number): THREE.Mesh {
  // 좁은 세로 화면에서는 체험 카메라가 멀리 서므로(fitView) 작은 이름표를 조금 키운다
  if (h < 0.06 && window.innerWidth / Math.max(1, window.innerHeight) < 0.7) h *= 1.2;
  const px = 56;
  const rowH = px + 30;
  const cv = document.createElement('canvas');
  const g0 = cv.getContext('2d')!;
  g0.font = `800 ${px}px ${FONT}`;
  const W = 2048;
  const place: { x: number; y: number; w: number }[] = [];
  let x = 0;
  let y = 0;
  for (const it of items) {
    const w = Math.min(W, Math.ceil(g0.measureText(it.text).width) + 48);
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
    g.fillStyle = 'rgba(28,23,17,0.98)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? STONE_COLOR);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#f7f3ea';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(it.text, p.x + 24, p.y + rowH / 2 + 2);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const hh = h * (rowH / px);
  items.forEach((it, i) => {
    const p = place[i]!;
    const geo = new THREE.PlaneGeometry((hh * p.w) / rowH, hh);
    if (it.yaw) geo.rotateY(it.yaw);
    geo.translate(...it.pos);
    const o = pos.length / 3;
    pos.push(...geo.attributes.position!.array);
    nor.push(...geo.attributes.normal!.array);
    const uv = geo.attributes.uv!;
    for (let k = 0; k < uv.count; k++) uvs.push((p.x + uv.getX(k) * p.w) / W, 1 - (p.y + (1 - uv.getY(k)) * rowH) / Hc);
    for (const k of geo.index!.array) idx.push(k + o);
    geo.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  out.setIndex(idx);
  const m = new THREE.Mesh(out, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.FrontSide, toneMapped: false }));
  m.renderOrder = 3;
  return m;
}

/** 이름표 모으기: 정적 이름표는 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name: string): void {
    if (!this.items.length) return;
    const m = tagSheet(this.items, this.h);
    m.name = name;
    parent.add(m);
    this.items = [];
  }
  clear(): void {
    this.items = [];
  }
}

/** 사진 액자 제목 — index.ts 가 한 판으로 */
export const PHOTO_TAGS = new TagBag(0.036);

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

// ───────── 체험 카메라 ─────────

export type View = { pos: [number, number, number]; target: [number, number, number] };

/** 화면이 좁을 때 물러서는 곱 */
export function narrowK(): number {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  return asp >= 1.3 ? 1 : asp < 0.7 ? 1.7 : 1.3;
}

/** 체험 카메라 맞춤: 좁은(세로) 화면에서는 더 멀리 두고, 방 밖(벽 뒤)으로 나가면 같은 거리를 지키며 위로 올린다 */
export function fitView(v: View, wide = 1): View {
  const k = narrowK() * (narrowK() > 1.5 ? wide : 1);
  const [tx, ty, tz] = v.target;
  let px = tx + (v.pos[0] - tx) * k;
  let py = ty + (v.pos[1] - ty) * k;
  let pz = tz + (v.pos[2] - tz) * k;
  const D = Math.hypot(px - tx, py - ty, pz - tz);
  const zMax = ROOM_D / 2 - 0.8;
  const xMax = ROOM_W / 2 - 0.8;
  if (Math.abs(pz) > zMax || Math.abs(px) > xMax) {
    pz = clamp(pz, -zMax, zMax);
    px = clamp(px, -xMax, xMax);
    const horiz = Math.hypot(px - tx, pz - tz);
    const up = Math.sqrt(Math.max(0.25, D * D - horiz * horiz));
    py = Math.min(ty + Math.max(py - ty, Math.min(up, horiz * Math.tan((42 * Math.PI) / 180))), 5.3);
  }
  return { pos: [px, py, pz], target: v.target };
}

// ───────── 체험 창 도우미(DOM) ─────────

const CSS = `
.stn-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.stn-row .mk-btn{flex:1 1 auto;margin:0}
.stn-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.stn-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.stn-res.bad{display:block;background:rgba(200,120,40,.18);border:1px solid rgba(255,170,90,.7)}
.stn-res.info{display:block;background:rgba(125,136,148,.16);border:1px solid rgba(160,172,186,.6)}
.stn-sec{margin:8px 0 2px;font-size:13px;font-weight:900;opacity:.85}
.stn-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;font-weight:700;line-height:1.5;background:rgba(242,194,48,.14);border:1px solid rgba(242,194,48,.5)}
.stn-tip:empty{display:none}
.stn-pick{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.stn-pick button{flex:1 1 30%;min-height:38px;border-radius:9px;border:1px solid rgba(140,150,162,.65);background:rgba(125,136,148,.12);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:6px 7px;line-height:1.3}
.stn-pick button.sel{background:rgba(242,194,48,.32);border-color:#f2c230}
.stn-pick button.done{opacity:.6;border-color:rgba(110,210,140,.75)}
.stn-pick button.bad{border-color:#ffae5c;background:rgba(220,130,50,.3)}
.stn-pick button small{display:block;font-weight:600;opacity:.85;font-size:12px}
.stn-blink{animation:stnBlink 1s ease-in-out infinite}
@keyframes stnBlink{0%,100%{box-shadow:0 0 0 0 rgba(242,194,48,0)}50%{box-shadow:0 0 0 4px rgba(242,194,48,.85)}}
.stn-more{display:flex;flex-direction:column;gap:5px;margin:4px 0}
.stn-more button{display:flex;gap:8px;align-items:center;justify-content:space-between;text-align:left;border-radius:9px;border:1px solid rgba(155,123,85,.85);background:rgba(155,123,85,.18);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:7px 10px;min-height:36px}
.stn-more button::after{content:'→';opacity:.7}
.stn-bar{position:relative;height:20px;border-radius:10px;background:rgba(128,128,128,.22);margin:4px 0;overflow:hidden}
.stn-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:10px}
.stn-bar u{position:absolute;top:0;bottom:0;width:3px;background:#f2c230}
.stn-bar b{display:block;position:relative;font-size:12px;padding-left:8px;line-height:20px;font-weight:900}
.stn-list{margin:4px 0;padding:0;list-style:none;font-size:13.5px;font-weight:800;line-height:1.5}
.stn-list li{padding:4px 8px;border-radius:8px;background:rgba(125,136,148,.12);margin:3px 0}
.stn-list li::before{content:'○ '}
.stn-list li.on{background:rgba(60,160,90,.2)}
.stn-list li.on::before{content:'● '}
.stn-legend{display:flex;flex-direction:column;gap:2px;margin:6px 0;font-size:13px;font-weight:800;line-height:1.5}
.stn-legend .push{color:#e8553c}
.stn-legend .pull{color:#5c9cff}
.stn-legend .load{color:#d99a18}
.stn-row .mk-btn:disabled,.mk-exp .mk-btn:disabled{opacity:.4;cursor:default;background:rgba(125,136,148,.12)!important;color:inherit!important;border:1px dashed rgba(160,165,180,.7)!important;box-shadow:none!important}
@media (max-width:760px){.stn-pick button{font-size:12px;min-height:34px}}
`;

export function ensureCss(): void {
  if (document.querySelector('style[data-stone]')) return;
  const s = document.createElement('style');
  s.dataset.stone = '1';
  s.textContent = CSS;
  document.head.appendChild(s);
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

/** 힘의 색 풀이(색 + 화살표 방향 + 낱말) */
export function forceLegend(parent: HTMLElement, which: readonly ('push' | 'pull' | 'load')[]): void {
  const d = el('div', 'stn-legend');
  for (const k of which) d.append(el('span', k, UI[k]));
  parent.appendChild(d);
}

export interface Result {
  el: HTMLElement;
  set(kind: 'ok' | 'bad' | 'info' | '', text: string): void;
  kind(): string;
}
/** 결과 줄(ok 성공 · bad 되지 않는 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): Result {
  const d = el('div', 'stn-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      k = kind;
      d.className = `stn-res ${kind}`;
      d.textContent = text;
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad') sfx('wrong');
      if (kind && text) requestAnimationFrame(() => d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    },
    kind: () => k
  };
}

/** 이 관에서 쓰는 사진. 의궤 쪽(stone-uigwe-page)은 포를 두는 시설을 그린 쪽이라 쓰지 않는다 */
const PHOTOS = BUILD_PHOTOS.filter((p) => p.id !== 'stone-uigwe-page');

/**
 * 전시대 곁에 사진 액자 하나 세우기. 액자 앞면이 통로를 보게 slot.yaw 로 돌리고, 받침 윗면 top 위에 쇠 다리 둘로 세운다.
 * lx = 옆으로(+ 는 보는 사람의 오른쪽), lz = 앞뒤(+ 는 통로 쪽). 제목은 PHOTO_CAP(나라 밖 것임을 밝힘)
 */
export function photoStand(c: Ctx, s: Slot, top: number, o: { lx: number; lz: number; y: number; width: number }): void {
  const p = photosFor(PHOTOS, s.id)[0];
  const fr = photoFrame('build', p, { width: o.width, bright: c.bright, frameColor: 0x5a4a36 });
  if (!fr || !p) return;
  const at = (lx: number, lz: number): [number, number] => [s.pos[0] + lx * Math.cos(s.yaw) + lz * Math.sin(s.yaw), s.pos[1] - lx * Math.sin(s.yaw) + lz * Math.cos(s.yaw)];
  const y = top + o.y;
  const [x, z] = at(o.lx, o.lz);
  fr.position.set(x, y, z);
  fr.rotation.y = s.yaw;
  c.kit.root.add(fr);
  // 테와 바탕은 정적 묶음으로 옮겨 함께 합친다(액자마다 그리기 호출 둘을 아낀다)
  if (p.w && p.h) {
    fr.updateMatrixWorld(true);
    const [frame, back] = fr.children as THREE.Mesh[];
    for (const [m, key] of [[frame, 'st:photoFrame'], [back, 'st:photoBack']] as [THREE.Mesh | undefined, string][]) {
      if (!m) continue;
      const own = m.material as THREE.Material;
      m.material = c.P.get(key, () => own.clone());
      own.dispose();
      m.removeFromParent();
      m.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      c.statics.add(m);
    }
  }
  const [tx, tz] = at(o.lx, o.lz + 0.03);
  const ph = (o.width * (p.h ?? 3)) / (p.w ?? 4);
  PHOTO_TAGS.add(PHOTO_CAP[p.id] ?? p.title, [tx, y + ph / 2 + Math.max(0.03, o.width * 0.045) + 0.045, tz], { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
  const legH = y - top + 0.04;
  for (const k of [-0.36, 0.36]) {
    const [bx, bz] = at(o.lx + k * o.width, o.lz - 0.032);
    addStatic(c, new THREE.CylinderGeometry(0.011, 0.011, legH, 8), c.M.steelDark, bx, top + legH / 2, bz);
  }
}

// ───────── 전시대 ─────────

/** 전시대 하나를 지은 결과(index 가 모아 update·dispose 를 부른다) */
export interface Part {
  update?(dt: number, t: number): void;
  dispose?(): void;
}

/**
 * 대신 켜 두는 빈 점 조명 — 체험에 들어가면 키트가 걷는 사람(손전등 점 조명 하나)을 숨긴다. 그러면 점 조명 수가 바뀌어 모든 재질의
 * 셰이더를 다시 엮느라 화면이 멈춘다. 사람을 숨기는 동안 세기 0 인 점 조명을 대신 켜서 수를 그대로 둔다.
 */
const ghostLamps = new WeakMap<THREE.Object3D, THREE.PointLight>();
function holdLamp(root: THREE.Object3D, on: boolean): void {
  let l = ghostLamps.get(root);
  if (!l) {
    l = new THREE.PointLight(0xffffff, 0, 5, 2);
    l.name = 'st:ghostLamp';
    l.position.set(0, -50, 0);
    l.visible = false;
    root.add(l);
    ghostLamps.set(root, l);
  }
  l.visible = on;
}

export interface ExpSpec {
  title: string;
  line: string;
  desc: string[];
  view: () => View;
  build(x: ExperienceCtx, p: ExpPanel): void;
  after?(x: ExperienceCtx, p: ExpPanel): void;
  exit?(): void;
  orbit: [number, number];
  /** 전용 장면(★) — 방과 방의 조명을 숨기고 이 묶음만 보인다 */
  scene?: THREE.Object3D;
}

/** 조작 칸을 짓는 체험(제목 → build → 설명 → after, 카메라 맞춤) */
export class Exp implements Experience {
  private on = false;
  private root: THREE.Object3D | null = null;
  constructor(private s: ExpSpec) {}
  enter(x: ExperienceCtx): void {
    ensureCss();
    this.on = true;
    if (this.s.scene) {
      x.isolate(this.s.scene);
      this.s.scene.visible = true;
    } else {
      this.root = x.kit.root;
      holdLamp(this.root, true);
    }
    x.panel.title(this.s.title, this.s.line);
    this.s.build(x, x.panel);
    if (this.s.desc.length) x.panel.text(this.s.desc);
    this.s.after?.(x, x.panel);
    x.focus(this.s.view());
    x.setOrbitLimits(this.s.orbit[0], this.s.orbit[1]);
  }
  update(): void {
    // 움직임은 전시대의 update 에서
  }
  exit(): void {
    if (!this.on) return;
    this.on = false;
    if (this.s.scene) this.s.scene.visible = false;
    if (this.root) holdLamp(this.root, false);
    this.root = null;
    this.s.exit?.();
  }
  isOpen(): boolean {
    return this.on;
  }
}

/** 여섯 물음 카드·함께 알아 둘 것·사진 칸·더 보기를 창에 붙인다 */
export function infoInto(p: ExpPanel, t: StationText, color: number): void {
  if (t.six) sixCard(p.body, t.six, { mode: 'tabs', color });
  if (t.also) {
    const a = el('p', 'tm-six-also');
    a.append(el('b', '', UI.also), el('span', '', t.also));
    p.body.appendChild(a);
  }
  for (const ph of photosFor(PHOTOS, t.id)) {
    const f = photoFigure('build', ph, PHOTO_CAP[ph.id] ?? ph.title);
    if (f) p.body.appendChild(f);
  }
  moreInto(p.body, t.more);
}

/** 「더 보기」 단추들 — 누르면 다른 관이나 다른 박물관으로 간다 */
function moreInto(parent: HTMLElement, links: readonly LinkText[] | undefined): void {
  if (!links?.length) return;
  parent.appendChild(el('p', 'mk-exp-note', UI.moreHead));
  const box = el('div', 'stn-more');
  for (const l of links)
    box.appendChild(
      btn(l.name, `more:${l.route}`, () => {
        location.hash = l.route;
      }, '')
    );
  parent.appendChild(box);
}

export const ZONE_GLOW: Record<Slot['zone'], 'glowA' | 'glowB' | 'glowC' | 'glowD'> = { A: 'glowA', B: 'glowB', C: 'glowC', D: 'glowD' };
export const ZONE_COLOR: Record<Slot['zone'], number> = { A: A_COLOR, B: B_COLOR, C: C_COLOR, D: D_COLOR };
