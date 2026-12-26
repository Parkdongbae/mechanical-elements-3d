// 똑똑해진 공장·건물·농장의 관 공통 도우미 — 모든 구역과 ★ house 가 함께 쓴다.
// 앞 관(blend/common.ts)의 것을 옮겨 쓴다 — 같은 이름의 도우미는 같은 일을 한다. 이 관에서 바꾼 것: 색, 창 꾸밈 앞머리(「fs-」), 사진 속 상표 가리기(PHOTO_FIX).
//
// 들어 있는 것:
//   색: SMART_COLOR·SMART_2, 구역색 A~D_COLOR, 신호 SIGNAL, 갈래 색 BAND
//   색칠 재질: paint(기하, 색) 이 색판(작은 그림 한 장)의 자리를 uv 에 적는다 → M.paint(칠)·M.metal(쇠붙이)·M.glowing(빛남) 셋으로 모든 색을 그린다
//   지을 때: roundPlinth·boxPlinth·plinthFor·light·tag·tagSheet·TagBag·canvasTex·Board·photoWall
//   체험 창: ensureCss·el·btn·resultLine·levelRow·pickOn·fitView/focusFit·holdLamp·Exp·mixInto·infoInto
//   계산: smooth·clamp01·lerp·ease·rng

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { BRIGHT } from '../../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { sfx } from '../../../../musk/kit/audio';
import { sixCard } from '../../../shared/sixCard';
import { photoFigure, photoFrame, photoUrl, photosFor, type PhotoInfo } from '../../../shared/photo';
import { FUSION_PHOTOS } from '../../photos';
import { FUSION_BANDS, type BandKey } from '../../registry';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { PHOTO_NOTE, UI, type Mix, type StationText } from './data';

/** 관 주제색: 청록 + 옅은 하늘(registry 의 smart 색과 같다) */
export const SMART_COLOR = 0x2a9aa8;
export const SMART_2 = 0xd6f0f2;
/** 구역 색(다섯 갈래 색과 헷갈리지 않게 청록 둘레의 색) */
export const A_COLOR = 0x2a9aa8;
export const B_COLOR = 0x4a78b8;
export const C_COLOR = 0x4f9a5a;
export const D_COLOR = 0x9a6aa8;
/** 정보 신호의 색(흐르는 점) */
export const SIGNAL = 0xffb02e;
/** 다섯 갈래의 색·이름(로비와 같은 것 — registry 의 FUSION_BANDS) */
export const BAND: Record<BandKey, { name: string; color: number }> = Object.fromEntries(FUSION_BANDS.map((b) => [b.key, { name: b.name, color: b.color }])) as Record<BandKey, { name: string; color: number }>;
export type { BandKey };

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
  /** 움직이지 않는 메시를 넣는 묶음(index.ts 가 build 끝에 합친다) */
  statics: THREE.Group;
  bright: boolean;
  M: ReturnType<typeof shared>;
}

const std = (color: number | THREE.Color, metalness: number, roughness: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, metalness, roughness });

// ───────── 색판(색마다 재질을 만들지 않고 uv 로 색을 고른다) ─────────

const SW = 16; // 한 줄 색 수
const swatch = { cv: null as HTMLCanvasElement | null, tex: null as THREE.CanvasTexture | null, at: new Map<number, number>() };

function swatchTex(): THREE.CanvasTexture {
  if (!swatch.tex) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = SW * 4;
    swatch.cv = cv;
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    swatch.tex = t;
  }
  return swatch.tex;
}

/** 기하에 색을 칠한다(색판의 자리를 uv 에 적는다). M.paint·M.metal·M.glowing 과 함께 쓴다 */
export function paint(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const tex = swatchTex();
  let i = swatch.at.get(hex);
  if (i === undefined) {
    i = swatch.at.size;
    swatch.at.set(hex, i);
    const q = swatch.cv!.getContext('2d')!;
    q.fillStyle = css(hex);
    q.fillRect((i % SW) * 4, Math.floor(i / SW) * 4, 4, 4);
    tex.needsUpdate = true;
  }
  const n = g.attributes.position!.count;
  const uv = new Float32Array(n * 2);
  const u = ((i % SW) + 0.5) / SW;
  const v = 1 - (Math.floor(i / SW) + 0.5) / SW;
  for (let k = 0; k < n; k++) {
    uv[k * 2] = u;
    uv[k * 2 + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function shared(P: Palette, bright: boolean) {
  return {
    plinth: P.get('fs:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1d2024, rough: 0.4 }))),
    plinthTop: P.get('fs:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x121417, 0.3, 0.3))),
    /** 칠·쇠붙이·빛남 — 색은 paint() 로 */
    paint: P.get('fs:paint', () => new THREE.MeshStandardMaterial({ map: swatchTex(), color: bright ? 0xffffff : 0xb4b4b4, roughness: 0.6, metalness: 0 })),
    metal: P.get('fs:metal', () => new THREE.MeshStandardMaterial({ map: swatchTex(), color: bright ? 0xffffff : 0xc4c4c4, roughness: 0.36, metalness: 0.55 })),
    glowing: P.get('fs:glowing', () => new THREE.MeshBasicMaterial({ map: swatchTex(), toneMapped: false })),
    glow: P.get('fs:glow', () => emissive(SMART_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('fs:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('fs:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('fs:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    glowD: P.get('fs:glowD', () => emissive(D_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('fs:frame', () => darkMetal({ color: 0x2a2d31, rough: 0.45 })),
    can: P.get('fs:can', () => darkMetal({ color: 0x141618 })),
    lens: P.get('fs:lens', () => emissive(0xfff1dc, 6)),
    lamp: P.get('fs:lamp', () => emissive(0xf2fbff, bright ? 2.4 : 3.6)),
    glass: P.get('fs:glass', () => new THREE.MeshStandardMaterial({ color: 0xcfe8ee, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false })),
    /** 흐르는 신호 점 */
    signal: P.get('fs:signal', () => new THREE.MeshBasicMaterial({ color: SIGNAL, toneMapped: false })),
    /** 물방울·찬 바람 */
    drop: P.get('fs:drop', () => new THREE.MeshBasicMaterial({ color: 0x3f9fe0, toneMapped: false })),
    /** 더운 공기 점 */
    warm: P.get('fs:warm', () => new THREE.MeshBasicMaterial({ color: 0xe8603a, toneMapped: false }))
  };
}

export function makeCtx(kit: HallKit): Ctx {
  const P = new Palette();
  const statics = new THREE.Group();
  statics.name = 'smart:statics';
  kit.root.add(statics);
  return { kit, P, statics, bright: kit.bright, M: shared(P, kit.bright) };
}

/** 둥근 받침(정적 묶음). 윗면 높이 h */
export function roundPlinth(c: Ctx, x: number, z: number, r: number, h: number, glow?: THREE.Material): void {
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
  c.kit.collider.addCircle(x, z, r + 0.12);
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

/** 자리(slot) 꼴대로 받침을 짓고 윗면 높이를 돌려준다. wall 은 받침 없이 0 */
export function plinthFor(c: Ctx, s: Slot, glow?: THREE.Material): number {
  if (s.plinth === 'round') {
    roundPlinth(c, s.pos[0], s.pos[1], Math.min(1.1, s.r * 0.6), 0.75, glow);
    return 0.75;
  }
  if (s.plinth === 'box') {
    boxPlinth(c, s.pos[0], s.pos[1], Math.min(1.3, s.r * 0.62), Math.min(0.8, s.r * 0.4), 0.8, glow);
    return 0.8;
  }
  return 0;
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다) */
export function light(c: Ctx, from: [number, number, number], to: [number, number, number], o: { color?: number; intensity?: number; angle?: number } = {}): THREE.SpotLight {
  // 어두운 모드는 화면 밝기를 올려 그리므로 같은 세기면 밝은 것이 하얗게 날아간다 — 빛을 줄인다
  const s = new THREE.SpotLight(o.color ?? 0xf4f1ea, (o.intensity ?? 160) * (c.kit.bright ? 2.2 : 1.25), 0, o.angle ?? 0.3, 0.5, 2);
  s.position.set(...from);
  s.target.position.set(...to);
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
  return s;
}

export function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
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

/** 여러 이름표를 한 텍스처 아틀라스로(그리기 호출 1). 판은 +z 를 본다(yaw 로 돌림). 한 면만 그린다(뒤에서 글자가 뒤집혀 보이지 않게) */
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
    g.fillStyle = 'rgba(18,26,30,0.9)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? SMART_COLOR);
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
  const hh = h * (rowH / px);
  const n = items.length;
  const pos = new Float32Array(n * 12);
  const uv = new Float32Array(n * 8);
  const nor = new Float32Array(n * 12);
  const idx: number[] = [];
  items.forEach((it, i) => {
    const p = place[i]!;
    const geo = new THREE.PlaneGeometry((hh * p.w) / rowH, hh);
    const a = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < 4; k++) a.setXY(k, (p.x + a.getX(k) * p.w) / W, 1 - (p.y + (1 - a.getY(k)) * rowH) / Hc);
    if (it.pitch) geo.rotateX(-it.pitch);
    if (it.yaw) geo.rotateY(it.yaw);
    geo.translate(...it.pos);
    pos.set(geo.attributes.position!.array as Float32Array, i * 12);
    nor.set(geo.attributes.normal!.array as Float32Array, i * 12);
    uv.set(a.array as Float32Array, i * 8);
    for (const k of geo.index!.array) idx.push(k + i * 4);
    geo.dispose();
  });
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  merged.setIndex(idx);
  const m = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.FrontSide, toneMapped: false }));
  m.renderOrder = 3;
  return m;
}

/** 이름표 한 줄 */
export function tag(text: string, h: number, color = SMART_COLOR): THREE.Mesh {
  return tagSheet([{ text, pos: [0, 0, 0], color }], h);
}

/** 이름표 모으기: 정적 이름표는 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'fs:tags'): THREE.Mesh | null {
    if (!this.items.length) return null;
    const m = tagSheet(this.items, this.h);
    m.name = name;
    parent.add(m);
    this.items = [];
    return m;
  }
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

/** 그림판(다시 그릴 수 있는 판). 앞면 +z, 가운데가 원점. 조명을 받지 않아 밝은/어두운 모드 모두 그린 색 그대로 읽힌다 */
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
    this.redraw();
  }
  redraw(): void {
    this.g.clearRect(0, 0, this.pw, this.ph);
    this.draw(this.g, this.pw, this.ph);
    this.tex.needsUpdate = true;
  }
}

/** 그림판 위 화살표 하나(머리가 (x1,y1)) */
export function arrow2d(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, w = 8, head = 22): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1 - Math.cos(a) * head * 0.8, y1 - Math.sin(a) * head * 0.8);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - Math.cos(a - 0.45) * head, y1 - Math.sin(a - 0.45) * head);
  g.lineTo(x1 - Math.cos(a + 0.45) * head, y1 - Math.sin(a + 0.45) * head);
  g.closePath();
  g.fill();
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
    py = Math.min(py, 5.6);
  }
  return { pos: [px, py, pz], target: v.target };
}

export function focusFit(x: { focus(view: View, dur?: number): void }, v: View, dur?: number): void {
  x.focus(fitView(v), dur);
}

// ───────── 체험 창 도우미(DOM) ─────────

const FS_CSS = `
.fs-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.fs-row .mk-btn{flex:1 1 auto;margin:0}
.fs-host{display:flex;flex-direction:column;gap:9px}
.fs-host>*{margin-top:0;margin-bottom:0}
.fs-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.fs-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.fs-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.fs-res.info{display:block;background:rgba(125,136,148,.16);border:1px solid rgba(160,172,186,.6)}
.fs-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.85}
.fs-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(242,194,48,.14);border:1px solid rgba(242,194,48,.5)}
.fs-tip:empty{display:none}
.fs-why button,.fs-grid button{border-radius:9px;border:1px solid rgba(140,150,162,.65);background:rgba(125,136,148,.12);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:6px 7px;line-height:1.3}
.fs-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;margin:4px 0}
.fs-grid.two{grid-template-columns:1fr 1fr}
.fs-grid button{min-height:38px;font-size:12.5px}
.fs-grid button.sel{background:rgba(242,194,48,.32);border-color:#f2c230}
.fs-grid button.good,.fs-why button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.28)}
.fs-why button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3);box-shadow:0 0 0 2px rgba(255,106,80,.5)}
.fs-why{display:flex;flex-direction:column;gap:5px;margin:6px 0}
.fs-why button{text-align:left;min-height:36px}
.mk-btn.fs-on{background:#1c7480;color:#fff;border-color:transparent}
.fs-count{margin:4px 0;font-weight:900;font-size:14px;line-height:1.45}
.fs-bar{position:relative;height:20px;border-radius:9px;background:rgba(128,128,128,.22);margin:4px 0;overflow:hidden}
.fs-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:9px;transition:width .35s}
.fs-bar b{position:absolute;left:8px;top:0;font-size:12px;line-height:20px;font-weight:900;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.45)}
.fs-mix{margin:2px 0 6px;padding:7px 10px;border-radius:10px;background:rgba(125,136,148,.13)}
.fs-mix p{margin:3px 0;font-size:13px;line-height:1.45}
.fs-mix b{display:block;font-size:11.5px;opacity:.75}
.fs-chips{display:flex;gap:4px;flex-wrap:wrap}
.fs-chip{color:#fff;font-weight:900;font-size:11.5px;padding:2px 9px;border-radius:9px;text-shadow:0 1px 2px rgba(0,0,0,.55)}
.fs-chain{display:flex;align-items:center;gap:4px;margin:6px 0;font-size:12.5px;font-weight:900}
.fs-chain span{flex:1 1 0;text-align:center;padding:5px 2px;border-radius:8px;border:1px solid rgba(140,150,162,.6);opacity:.6}
.fs-chain span.on{opacity:1;background:rgba(60,160,90,.3);border-color:rgba(110,210,140,.85)}
.fs-chain span.stop{opacity:1;background:rgba(220,70,50,.28);border-color:#ff6a50}
.fs-table{width:100%;border-collapse:collapse;margin:4px 0;font-size:13px;font-weight:800}
.fs-table caption{text-align:left;font-size:12px;opacity:.8;padding-bottom:3px}
.fs-table td,.fs-table th{border:1px solid rgba(140,150,162,.55);padding:4px 7px;text-align:center}
.fs-table tr.sel td,.fs-table tr.sel th{background:rgba(242,194,48,.25)}
.fs-rule{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin:4px 0;padding:6px 8px;border-radius:10px;border:1px solid rgba(140,150,162,.6);font-size:13px;font-weight:800;line-height:1.3}
.fs-rule.off{opacity:.7;border-style:dashed}
.fs-rule button{min-width:34px;min-height:34px;border-radius:9px;border:1px solid rgba(140,150,162,.7);background:rgba(125,136,148,.16);color:inherit;font-weight:900;font-size:15px;cursor:pointer}
.fs-rule button.sw{font-size:12.5px;padding:0 9px;margin-left:auto}
.fs-rule output{min-width:46px;text-align:center;font-size:15px;font-weight:900}
.fs-in{width:100%;box-sizing:border-box;min-height:44px;resize:vertical;border-radius:9px;border:1px solid rgba(140,150,162,.75);background:rgba(125,136,148,.1);color:inherit;font:inherit;font-size:14px;padding:7px 9px;margin:4px 0}
@media (max-width:760px){.fs-grid button{min-height:34px;font-size:11.5px;padding:4px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.fusmart = '1';
  s.textContent = FS_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

export function el<K extends keyof HTMLElementTagNameMap>(t: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(t);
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

/** 결과 줄(ok 성공 · bad 실패 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): { el: HTMLElement; set(kind: 'ok' | 'bad' | 'info' | '', text: string): void; kind(): string } {
  const d = el('div', 'fs-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      k = kind;
      d.className = `fs-res ${kind}`;
      d.textContent = text;
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad') sfx('wrong');
      // 결과 글이 창 아래에 가려 있으면 보이는 데까지만 굴린다
      if (kind && text) requestAnimationFrame(() => d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    },
    kind: () => k
  };
}

/** 쉬움/보통 고르기(ExpPanel.choices) + 설명 한 줄 */
export function levelRow(p: ExpPanel, easyText: string, normalText: string, onPick: (easy: boolean) => void): void {
  const help = el('p', 'mk-exp-note', easyText);
  p.choices(UI.levels, (i) => {
    help.textContent = i === 0 ? easyText : normalText;
    onPick(i === 0);
  });
  p.body.appendChild(help);
}

// ───────── 사진 ─────────

/** 사진 액자 위 제목 묶음 — index.ts 가 끝에 한 번 flush 한다(그리기 호출 1) */
export const PHOTO_TAGS = new TagBag(0.075);

/**
 * 화면에서만 고쳐 보이는 사진(파일은 그대로): blur = 상표 글자가 있는 네모들 [x, y, 너비, 높이], crop = 보일 네모 [x0, y0, x1, y1] — 모두 원본 px.
 * 상표 글자는 흐리게 뭉개고, 물건 이름이 늘어선 데와 사람이 든 데는 잘라 낸다(README 「사진」).
 */
const PHOTO_FIX: Record<string, { blur?: [number, number, number, number][]; crop?: [number, number, number, number] }> = {
  'smart-factory-palletizing': { blur: [[704, 404, 38, 62], [568, 572, 48, 34], [344, 138, 38, 28], [254, 96, 40, 24], [690, 300, 62, 46]] },
  'smart-fulfill-autostore': { blur: [[636, 582, 46, 34], [700, 574, 114, 38], [642, 646, 40, 26], [1266, 588, 58, 38], [1366, 584, 68, 30], [1264, 644, 60, 30], [868, 510, 42, 22], [918, 504, 84, 22], [870, 552, 42, 20], [1430, 478, 48, 22], [1428, 514, 46, 20], [108, 482, 110, 18], [970, 454, 100, 16], [508, 460, 102, 14]] },
  'smart-fulfill-miniload': { blur: [[322, 712, 66, 158], [1110, 682, 48, 108], [1350, 690, 36, 76], [1462, 694, 34, 66], [324, 1030, 62, 142]] },
  'smart-fulfill-shuttle': { blur: [[376, 184, 180, 82]] },
  'smart-farm-ifarm': { crop: [0, 354, 1600, 900], blur: [[762, 422, 52, 24]] }
};
const cache = new Map<string, Promise<HTMLCanvasElement>>();
/** 고친 사진 그림판(한 번만 만든다) */
function fixedCanvas(p: PhotoInfo): Promise<HTMLCanvasElement> {
  let r = cache.get(p.id);
  if (!r) {
    r = new Promise((ok, no) => {
      const im = new Image();
      im.onload = () => {
        const f = PHOTO_FIX[p.id]!;
        const [x0, y0, x1, y1] = f.crop ?? [0, 0, im.naturalWidth, im.naturalHeight];
        const cv = document.createElement('canvas');
        cv.width = x1 - x0;
        cv.height = y1 - y0;
        const q = cv.getContext('2d')!;
        q.drawImage(im, -x0, -y0);
        const small = document.createElement('canvas');
        const sq = small.getContext('2d')!;
        for (const [x, y, w, h] of f.blur ?? []) {
          small.width = Math.max(2, Math.round(w / 22));
          small.height = Math.max(2, Math.round(h / 22));
          sq.imageSmoothingQuality = 'high';
          sq.drawImage(im, x, y, w, h, 0, 0, small.width, small.height);
          q.drawImage(small, 0, 0, small.width, small.height, x - x0, y - y0, w, h);
        }
        ok(cv);
      };
      im.onerror = () => no(new Error(p.id));
      im.src = photoUrl('fusion', p);
    });
    cache.set(p.id, r);
  }
  return r;
}
const photosOf = (stationId: string): PhotoInfo[] =>
  photosFor(FUSION_PHOTOS, stationId).map((p) => {
    const k = PHOTO_FIX[p.id]?.crop;
    return k ? { ...p, w: k[2] - k[0], h: k[3] - k[1] } : p;
  });
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** 창 안 사진 칸(사진 표에 이 전시대 사진이 있을 때만) */
function photosInto(parent: HTMLElement, stationId: string): void {
  for (const p of photosOf(stationId)) {
    const f = photoFigure('fusion', p, p.title);
    if (!f) continue;
    const img = f.querySelector('img');
    if (img && PHOTO_FIX[p.id]) {
      img.src = BLANK;
      fixedCanvas(p).then(
        (cv) => (img.src = cv.toDataURL('image/jpeg', 0.86)),
        () => (f.hidden = true)
      );
      f.querySelector('figcaption')?.appendChild(el('small', '', ` · ${PHOTO_NOTE}`));
    }
    parent.appendChild(f);
  }
}

/**
 * 전시대 뒤 벽에 사진 액자 하나 걸기(사진 표에 그 id 가 있을 때만). 앞면이 통로를 본다.
 * lx = 전시물 가운데에서 옆으로(+ 는 보는 사람의 오른쪽), y = 사진 가운데 높이, h = 사진 높이. 그리기 호출 약 2(테는 정적 묶음).
 */
export function photoWall(c: Ctx, s: Slot, id: string, o: { lx?: number; y?: number; h?: number } = {}): void {
  const p = photosOf(s.id).find((q) => q.id === id);
  if (!p?.w || !p.h) return;
  const h = o.h ?? 1.0;
  const fr = photoFrame('fusion', p, { width: (h * p.w) / p.h, bright: c.bright, frameColor: 0x8fa4ac, creditH: 0.05 });
  if (!fr) return;
  const [frame, back, pic] = fr.children as THREE.Mesh[];
  if (PHOTO_FIX[id]) {
    // 원본이 잠깐이라도 보이지 않게 재질을 따로 둔다
    const old = pic!.material as THREE.MeshBasicMaterial;
    const m = new THREE.MeshBasicMaterial({ color: old.color, toneMapped: false });
    pic!.material = m;
    pic!.visible = false;
    fixedCanvas(p).then(
      (cv) => {
        const t = new THREE.CanvasTexture(cv);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        m.map = t;
        m.needsUpdate = true;
        pic!.visible = true;
      },
      () => (fr.visible = false)
    );
  }
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const lx = o.lx ?? 0;
  const lz = -(ROOM_D / 2 - Math.abs(s.pos[1]) - 0.16);
  const y = o.y ?? 2.5;
  fr.position.set(s.pos[0] + lx * fz + lz * fx, y, s.pos[1] - lx * fx + lz * fz);
  fr.rotation.y = s.yaw;
  c.kit.root.add(fr);
  PHOTO_TAGS.add(p.title, [fr.position.x, y + h / 2 + 0.13, fr.position.z], { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
  // 테와 바탕은 정적 묶음으로 옮겨 함께 합친다(액자마다 그리기 호출 둘을 아낀다)
  fr.updateMatrixWorld(true);
  for (const [m, key] of [[frame!, 'fs:photoFrame'], [back!, 'fs:photoBack']] as [THREE.Mesh, string][]) {
    const own = m.material as THREE.Material;
    m.material = c.P.get(key, () => own.clone());
    own.dispose();
    m.removeFromParent();
    m.matrixWorld.decompose(m.position, m.quaternion, m.scale);
    c.statics.add(m);
  }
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
  mix?: Mix;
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
function holdLamp(root: THREE.Object3D, on: boolean): void {
  let l = ghostLamps.get(root);
  if (!l) {
    l = new THREE.PointLight(0xffffff, 0, 5, 2);
    l.name = 'fs:ghostLamp';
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
    if (this.s.mix) mixInto(x.panel.body, this.s.mix);
    this.s.build(x, x.panel);
    if (this.s.desc.length) x.panel.text(this.s.desc);
    this.s.after?.(x, x.panel);
    focusFit(x, this.s.view);
    if (this.s.orbit) x.setOrbitLimits(this.s.orbit[0], this.s.orbit[1]);
  }
  update(): void {
    void 0;
  }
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

/** 첫머리 두 줄(판정 21) + 합쳐진 갈래의 색 띠 */
export function mixInto(parent: HTMLElement, m: Mix): void {
  const box = el('div', 'fs-mix');
  const row = el('div', 'fs-chips');
  for (const k of m.bands) {
    const s = el('span', 'fs-chip', BAND[k].name);
    s.style.background = css(BAND[k].color);
    row.appendChild(s);
  }
  const a = el('p');
  a.append(el('b', '', UI.mixA), el('span', '', m.a));
  const b = el('p');
  b.append(el('b', '', UI.mixB), el('span', '', m.b));
  box.append(row, a, b);
  parent.appendChild(box);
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

export const ZONE_GLOW: Record<Slot['zone'], 'glowA' | 'glowB' | 'glowC' | 'glowD'> = { A: 'glowA', B: 'glowB', C: 'glowC', D: 'glowD' };
export const ZONE_COLOR: Record<Slot['zone'], number> = { A: A_COLOR, B: B_COLOR, C: C_COLOR, D: D_COLOR };
