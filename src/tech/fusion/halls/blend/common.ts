// 합쳐서 새로워지는 기술의 관 공통 도우미 — 구역 a·b·c·d 와 ★ card 가 함께 쓴다.
// 에너지 박물관 renew 관(common.ts)의 것을 옮겨 쓴다 — 같은 이름의 도우미는 같은 일을 한다.
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 index.ts 에서 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다.
//
// 들어 있는 것:
//   색: BLEND_COLOR·BLEND_2, 구역색 A~D_COLOR, 신호 SIGNAL
//   색칠 재질: 색마다 재질을 따로 만들지 않고 paint(기하, 색) 이 색판(작은 그림 한 장)의 자리를 uv 에 적는다 → M.paint(칠)·M.metal(쇠붙이)·M.glowing(빛남)·M.ribbon(띠, 양면) 넷으로
//             모든 색을 그린다. 색이 달라도 한 덩어리로 합쳐져 그리기 호출이 적다
//   재질 M: 받침·빛 띠·쇠·나무·유리·물
//   지을 때: addStatic·roundPlinth·boxPlinth·plinthFor·light(전시 조명)·tag·tagSheet·TagBag(이름표 모으기)·canvasTex·Board(다시 그리는 그림판)·photoWall(벽 사진 액자)
//   그림판: arrow2d(그림판 위 화살표)
//   전시대: Exp(조작 칸 짓기)·infoInto(여섯 물음·함께 알아 둘 것·사진·더 보기)·photosInto
//   체험 창: ensureCss·el·btn·resultLine·levelRow(쉬움/보통)·pickOn(화면 눌러 맞히기)·fitView/focusFit(좁은 화면 카메라 맞춤)·slotView·holdLamp
//   계산: smooth·clamp01·lerp·ease·rng
// 창 꾸밈 클래스는 「bl-」 로 시작한다(다른 관의 것과 겹치지 않게). 전역 .mk-btn.is-on 대신 .mk-btn.bl-on.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { lightCone } from '../../../../musk/kit/fx';
import { LAYER_NO_REFLECT } from '../../../../musk/kit/env';
import { BRIGHT } from '../../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { sfx } from '../../../../musk/kit/audio';
import { sixCard } from '../../../shared/sixCard';
import { photoFigure, photoFrame, photosFor } from '../../../shared/photo';
import { FUSION_PHOTOS } from '../../photos';
import { FUSION_BANDS, type BandKey } from '../../registry';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { UI, type Mix, type StationText } from './data';

/** 관 주제색: 장밋빛 + 옅은 분홍(registry 의 blend 색과 같다) */
export const BLEND_COLOR = 0xc8507e;
export const BLEND_2 = 0xf8dfe9;
/** 구역 색(다섯 갈래 색과 헷갈리지 않게 장밋빛 둘레의 색) */
export const A_COLOR = 0xc8507e;
export const B_COLOR = 0x2f9aa6;
export const C_COLOR = 0xb0683a;
export const D_COLOR = 0x5a6fc0;
/** 정보 신호의 색(흐르는 점) */
export const SIGNAL = 0x35d0c0;
/** 다섯 갈래의 색·이름(로비 「꼬이는 띠」와 같은 것 — registry 의 FUSION_BANDS) */
export const BAND: Record<BandKey, { name: string; color: number }> = Object.fromEntries(FUSION_BANDS.map((b) => [b.key, { name: b.name, color: b.color }])) as Record<BandKey, { name: string; color: number }>;
export type { BandKey };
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

/** 기하에 색을 칠한다(색판의 자리를 uv 에 적는다). M.paint·M.metal·M.glowing·M.ribbon 과 함께 쓴다 */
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

/** 어두운 모드에서만 색을 낮춘다(어두운 모드는 화면을 밝게 올려 그려서 밝은 콘크리트가 하얗게 날아간다) */
export function dimIf(hex: number, bright: boolean, k = 0.62): THREE.Color {
  const col = new THREE.Color(hex);
  return bright ? col : col.multiplyScalar(k);
}

function shared(P: Palette, bright: boolean) {
  return {
    plinth: P.get('bl:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1d2024, rough: 0.4 }))),
    plinthTop: P.get('bl:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x121417, 0.3, 0.3))),
    /** 칠·쇠붙이·빛남·띠(양면) — 색은 paint() 로 */
    paint: P.get('bl:paint', () => new THREE.MeshStandardMaterial({ map: swatchTex(), color: bright ? 0xffffff : 0xb4b4b4, roughness: 0.6, metalness: 0 })),
    metal: P.get('bl:metal', () => new THREE.MeshStandardMaterial({ map: swatchTex(), color: bright ? 0xffffff : 0xc4c4c4, roughness: 0.36, metalness: 0.65 })),
    glowing: P.get('bl:glowing', () => new THREE.MeshBasicMaterial({ map: swatchTex(), toneMapped: false })),
    ribbon: P.get('bl:ribbon', () => new THREE.MeshStandardMaterial({ map: swatchTex(), color: bright ? 0xffffff : 0xc0c0c0, emissive: 0xffffff, emissiveMap: swatchTex(), emissiveIntensity: bright ? 0.12 : 0.22, roughness: 0.55, side: THREE.DoubleSide })),
    glow: P.get('bl:glow', () => emissive(BLEND_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('bl:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('bl:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('bl:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    glowD: P.get('bl:glowD', () => emissive(D_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('bl:frame', () => darkMetal({ color: 0x2a2d31, rough: 0.45 })),
    can: P.get('bl:can', () => darkMetal({ color: 0x141618 })),
    lens: P.get('bl:lens', () => emissive(0xfff1dc, 6)),
    lamp: P.get('bl:lamp', () => emissive(0xffe2b0, bright ? 2.6 : 4.2)),
    wood: P.get('bl:wood', () => std(dimIf(0xb98a5a, bright, 0.7), 0.0, 0.66)),
    woodDark: P.get('bl:woodDark', () => std(bright ? 0x7a553a : 0x4c3626, 0.0, 0.62)),
    steelDark: P.get('bl:steelDark', () => std(dimIf(0x4a5057, bright), 0.6, 0.45)),
    water: P.get('bl:water', () => new THREE.MeshStandardMaterial({ color: 0xbfe4f8, metalness: 0.1, roughness: 0.06, transparent: true, opacity: 0.72 })),
    glass: P.get('bl:glass', () => new THREE.MeshStandardMaterial({ color: 0xcfe2ea, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.24, depthWrite: false })),
    /** 흐르는 신호 점 */
    signal: P.get('bl:signal', () => new THREE.MeshBasicMaterial({ color: SIGNAL, toneMapped: false }))
  };
}

/** 구역마다 자기 정적 묶음을 갖도록 name 을 다르게 준다(예: 'bl:b'). 재질 모음 P 를 함께 쓰면 끝에 한 묶음으로 합칠 수 있다 */
export function makeCtx(kit: HallKit, name = 'bl:statics', P = new Palette()): Ctx {
  const statics = new THREE.Group();
  statics.name = name;
  kit.root.add(statics);
  return { kit, P, statics, bright: kit.bright, M: shared(P, kit.bright) };
}

/** 메시 하나를 정적 묶음에 */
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

/** 네모 받침(정적 묶음). 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h. 둘레 아래에 구역색 빛 띠. yaw 로 돌릴 수 있다(0 또는 π 면 그대로) */
export function boxPlinth(c: Ctx, x: number, z: number, hw: number, hd: number, h: number, collide = true, glow?: THREE.Material): void {
  const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, h - 0.1, hd * 2), c.M.plinth);
  body.position.set(x, 0.08 + (h - 0.1) / 2, z);
  body.receiveShadow = true;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 0.1, 0.08, hd * 2 - 0.1), c.M.frame);
  foot.position.set(x, 0.04, z);
  const top = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.02, 0.03, hd * 2 + 0.02), c.M.plinthTop);
  top.position.set(x, h - 0.015, z);
  top.receiveShadow = true;
  if (h > 0.11) c.statics.add(body);
  c.statics.add(foot, top);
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

/** 자리(slot) 꼴대로 받침을 짓고 윗면 높이를 돌려준다(껍데기 전시대·작업자 공용). wall 은 받침 없이 0. 전시대 윗면 y 는 이 값을 쓴다 */
export function plinthFor(c: Ctx, s: Slot, glow?: THREE.Material): number {
  const r = Math.min(s.r, 2.2);
  if (s.plinth === 'round') {
    const h = 0.75;
    roundPlinth(c, s.pos[0], s.pos[1], Math.min(1.1, r * 0.6), h, true, glow);
    return h;
  }
  if (s.plinth === 'box') {
    const h = 0.8;
    boxPlinth(c, s.pos[0], s.pos[1], Math.min(1.3, r * 0.62), Math.min(0.8, r * 0.4), h, true, glow);
    return h;
  }
  return 0;
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). 그림자 조명은 주인만 쓴다 */
export function light(
  c: Ctx,
  from: [number, number, number],
  to: [number, number, number],
  o: { color?: number; intensity?: number; angle?: number; cone?: number; shadow?: boolean } = {}
): THREE.SpotLight {
  const color = o.color ?? 0xf4f1ea;
  const angle = o.angle ?? 0.3;
  // 어두운 모드는 화면 밝기를 올려 그리므로 같은 세기면 밝은 콘크리트가 하얗게 날아간다 — 어두운 모드에서는 빛을 줄인다
  const s = new THREE.SpotLight(color, (o.intensity ?? 160) * (c.kit.bright ? 2.2 : 1.25), 0, angle, 0.5, 2);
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
  if (o.cone && !c.kit.bright) {
    const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const len = d.length();
    const cone = lightCone(len, Math.tan(angle) * len * 0.9, color, o.cone, 0.1);
    cone.position.set(...from);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
    cone.layers.set(LAYER_NO_REFLECT);
    c.kit.root.add(cone);
  }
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

/** 여러 이름표를 한 텍스처 아틀라스로(그리기 호출 1). items 의 pos 는 group 좌표, 판은 +z 를 본다(yaw 로 돌림). 한 면만 그린다(뒤에서 글자가 뒤집혀 보이지 않게) */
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
    g.fillStyle = css(it.color ?? BLEND_COLOR);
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
  m.renderOrder = 3;
  return m;
}

/** 이름표 한 줄 */
export function tag(text: string, h: number, color = BLEND_COLOR): THREE.Mesh {
  return tagSheet([{ text, pos: [0, 0, 0], color }], h);
}

/** 이름표 모으기: 정적 이름표는 구역마다 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'bl:tags'): THREE.Mesh | null {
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
  const g = cv.getContext('2d')!;
  draw(g);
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

/** 전시물 앞(통로 쪽)에서 내려다보는 시점: slot 의 yaw 쪽으로 dist 만큼, 높이 h */
export function slotView(s: Slot, top: number, dist = 2.6, h = 1.5): View {
  const [x, z] = s.pos;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  return { pos: [x + fx * dist, top + h, z + fz * dist], target: [x, top + 0.35, z] };
}

// ───────── 체험 창 도우미(DOM) ─────────

export const SL_CSS = `
.bl-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.bl-row .mk-btn{flex:1 1 auto;margin:0}
.bl-host{display:flex;flex-direction:column;gap:9px}
.bl-host>*{margin-top:0;margin-bottom:0}
.bl-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.bl-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.bl-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.bl-res.info{display:block;background:rgba(125,136,148,.16);border:1px solid rgba(160,172,186,.6)}
.bl-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.85}
.bl-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(242,194,48,.14);border:1px solid rgba(242,194,48,.5)}
.bl-tip:empty{display:none}
.bl-pick{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.bl-pick button,.bl-why button,.bl-grid button{border-radius:9px;border:1px solid rgba(140,150,162,.65);background:rgba(125,136,148,.12);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:6px 7px;line-height:1.3}
.bl-pick button{flex:1 1 30%;min-height:38px}
.bl-pick button.sel,.bl-grid button.sel{background:rgba(242,194,48,.32);border-color:#f2c230}
.bl-pick button.done,.bl-grid button.done{opacity:.5;border-color:rgba(110,210,140,.75);cursor:default}
.bl-pick button.bad,.bl-grid button.bad,.bl-why button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3);box-shadow:0 0 0 2px rgba(255,106,80,.5)}
.bl-pick button.good,.bl-grid button.good,.bl-why button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.28)}
.bl-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;margin:4px 0}
.bl-grid button{min-height:38px;font-size:12.5px}
.bl-why{display:flex;flex-direction:column;gap:5px;margin:6px 0}
.bl-why button{text-align:left;min-height:36px}
.bl-why p{margin:0;font-size:13px;font-weight:800}
.bl-blink{animation:blBlink 1s ease-in-out infinite}
@keyframes blBlink{0%,100%{box-shadow:0 0 0 0 rgba(242,194,48,0)}50%{box-shadow:0 0 0 4px rgba(242,194,48,.85)}}
.mk-btn.bl-on{background:#a83b66;color:#fff;border-color:transparent}
.bl-state{margin:4px 0;font-size:13.5px;font-weight:800;line-height:1.45;opacity:.9}
.bl-bar{position:relative;height:20px;border-radius:9px;background:rgba(128,128,128,.22);margin:4px 0;overflow:hidden}
.bl-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:9px;transition:width .35s}
.bl-bar b{position:absolute;left:8px;top:0;font-size:12px;line-height:20px;font-weight:900;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.45)}
.bl-count{margin:4px 0;font-weight:900;font-size:14px}
.bl-mix{margin:2px 0 6px;padding:7px 10px;border-radius:10px;background:rgba(125,136,148,.13)}
.bl-mix p{margin:3px 0;font-size:13px;line-height:1.45}
.bl-mix b{display:block;font-size:11.5px;opacity:.75}
.bl-chips{display:flex;gap:4px;flex-wrap:wrap}
.bl-chip{color:#fff;font-weight:900;font-size:11.5px;padding:2px 9px;border-radius:9px;text-shadow:0 1px 2px rgba(0,0,0,.55)}
.bl-in{width:100%;box-sizing:border-box;min-height:44px;resize:vertical;border-radius:9px;border:1px solid rgba(140,150,162,.75);background:rgba(125,136,148,.1);color:inherit;font:inherit;font-size:14px;padding:7px 9px;margin:4px 0}
.bl-list{margin:4px 0;padding:0;list-style:none;font-size:13px;font-weight:700;line-height:1.5}
.bl-list li{padding:4px 8px;margin:3px 0;border-radius:8px;background:rgba(125,136,148,.13)}
@media (max-width:760px){.bl-grid button{min-height:34px;font-size:11.5px;padding:4px}.bl-pick button{font-size:12px;min-height:34px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.fublend = '1';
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

/** 결과 줄(ok 성공 · bad 실패 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): { el: HTMLElement; set(kind: 'ok' | 'bad' | 'info' | '', text: string): void; kind(): string } {
  const d = el('div', 'bl-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      k = kind;
      d.className = `bl-res ${kind}`;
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

/** 사진 액자 위 제목 묶음 — index.ts 가 끝에 한 번 flush 한다(그리기 호출 1) */
export const PHOTO_TAGS = new TagBag(0.075);

/** 이 관에 걸지 않는 사진 — 앞의 것은 기기 앞면에 상표와 회사 이름이 또렷하고, 뒤의 것은 사람 손과 특정 제품이 가운데에 크게 보인다(README 「걸지 않은 사진」) */
const SKIP_PHOTO = new Set(['blend-phone-simon', 'blend-trio-watch']);
/** 위쪽을 이만큼(높이의 몫) 가리고 보이는 사진 — 원본에 영문·숫자 글자 띠가 있다. 파일은 그대로 두고 화면에서만 가린다 */
const CROP_TOP: Record<string, number> = { 'blend-nature-lotus-sem': 98 / 903 };
const photosOf = (stationId: string): ReturnType<typeof photosFor> =>
  photosFor(FUSION_PHOTOS, stationId)
    .filter((p) => !SKIP_PHOTO.has(p.id))
    .map((p) => (CROP_TOP[p.id] && p.h ? { ...p, h: Math.round(p.h * (1 - CROP_TOP[p.id]!)) } : p));

/** 창 안 사진 칸(사진 표에 이 전시대 사진이 있을 때만 — 없으면 아무것도 넣지 않는다) */
export function photosInto(parent: HTMLElement, stationId: string): void {
  for (const p of photosOf(stationId)) {
    const f = photoFigure('fusion', p, p.title);
    const img = f?.querySelector('img');
    if (img && CROP_TOP[p.id]) {
      img.style.objectFit = 'cover';
      img.style.objectPosition = '50% 100%';
    }
    if (f) parent.appendChild(f);
  }
}

/**
 * 전시대 뒤 벽에 사진 액자 하나 걸기(사진 표에 그 id 가 있을 때만). 앞면이 통로를 본다.
 * lx = 전시물 가운데에서 옆으로(+ 는 보는 사람의 오른쪽), y = 사진 가운데 높이, h = 사진 높이.
 * 그리기 호출 약 2(테는 정적 묶음). 사진이 없으면 아무것도 하지 않고 null.
 */
export function photoWall(c: Ctx, s: Slot, id: string, o: { lx?: number; y?: number; h?: number } = {}): THREE.Group | null {
  const p = photosOf(s.id).find((q) => q.id === id);
  const width = (o.h ?? 1.0) * (p?.w && p.h ? p.w / p.h : 4 / 3);
  const fr = photoFrame('fusion', p, { width, bright: c.bright, frameColor: 0x9a6a48, creditH: 0.05 });
  if (!fr) return null;
  const cut = CROP_TOP[id];
  if (cut) {
    // 사진 판(액자 묶음의 셋째)의 위쪽 끝이 사진의 (1 − cut) 높이를 가리키게
    const uv = (fr.children[2] as THREE.Mesh).geometry.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (1 - cut));
  }
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const lx = o.lx ?? 0;
  const lz = -(ROOM_D / 2 - Math.abs(s.pos[1]) - 0.16);
  const y = o.y ?? 2.5;
  fr.position.set(s.pos[0] + lx * fz + lz * fx, y, s.pos[1] - lx * fx + lz * fz);
  fr.rotation.y = s.yaw;
  c.kit.root.add(fr);
  // 사진 제목(액자 위) — 작은 이름표 묶음에 모은다
  if (p?.w && p.h) {
    const ht = (o.h ?? 1.0) / 2 + 0.13;
    PHOTO_TAGS.add(p.title, [s.pos[0] + lx * fz + lz * fx, y + ht, s.pos[1] - lx * fx + lz * fz], { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
  }
  // 테와 바탕은 정적 묶음으로 옮겨 함께 합친다(액자마다 그리기 호출 둘을 아낀다). 비율을 이미 아는 사진만
  if (p?.w && p.h) {
    fr.updateMatrixWorld(true);
    const [frame, back] = fr.children as THREE.Mesh[];
    const mats: [THREE.Mesh | undefined, string][] = [[frame, 'bl:photoFrame'], [back, 'bl:photoBack']];
    for (const [m, key] of mats) {
      if (!m) continue;
      const own = m.material as THREE.Material;
      const shared = c.P.get(key, () => own.clone());
      own.dispose();
      m.material = shared;
      m.removeFromParent();
      m.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      c.statics.add(m);
    }
  }
  return fr;
}

/**
 * 체험 중 화면을 눌러 물체 맞히기: 캔버스 클릭(끌기 아님) → 광선 → targets 중 맞은 것.
 * 돌려준 함수를 부르면 듣기를 멈춘다(exit 에서).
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

/** 전시대 하나를 지은 결과(구역 index 가 모아 update·dispose 를 부른다) */
export interface Part {
  update?(dt: number, t: number): void;
  dispose?(): void;
}

/** 전시대 짓는 함수의 꼴(README 「구역 껍데기 약속」): slot 자리·반지름 안에 짓고, slot.id 로 전시대 하나만 단다 */
export type StationBuilder = (c: Ctx, slot: Slot, tags: TagBag) => Part;

/** 구역의 Part 들을 하나의 Zone 으로 묶는다 */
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
  /** 첫머리 두 줄: 무엇과 무엇을 합쳤나 → 무엇을 할 수 있게 됐나 */
  mix?: Mix;
  /** 설명 문단(조작 칸 아래) */
  desc: string[];
  /** 꼬리 글(작은 글씨) */
  note?: string;
  view: View;
  /** 조작 칸 짓기(설명 글 위에 온다) */
  build(x: ExperienceCtx, p: ExpPanel): void;
  update?(dt: number, t: number): void;
  /** 설명 글 아래에 더 붙일 것(여섯 물음 카드·사진 칸 등) */
  after?(x: ExperienceCtx, p: ExpPanel): void;
  /** 바꾼 것을 모두 되돌린다 */
  exit?(): void;
  orbit?: [number, number];
}

/**
 * 대신 켜 두는 빈 점 조명 — 체험에 들어가면 키트가 걷는 사람(손전등 점 조명 하나를 단다)을 숨긴다. 그러면 장면의 점 조명 수가 바뀌어
 * 모든 재질의 셰이더를 처음부터 다시 엮느라 첫 체험을 열 때 화면이 몇 초 멈췄다. 사람을 숨기는 동안 세기 0 인 점 조명을 대신 켜서 수를 그대로 둔다.
 * (아치와 돔의 관과 같은 처리 — 전용 장면 체험도 들어갈 때 켜고 나올 때 끈다)
 */
const ghostLamps = new WeakMap<THREE.Object3D, THREE.PointLight>();
export function holdLamp(root: THREE.Object3D, on: boolean): void {
  let l = ghostLamps.get(root);
  if (!l) {
    l = new THREE.PointLight(0xffffff, 0, 5, 2);
    l.name = 'bl:ghostLamp';
    l.position.set(0, -50, 0);
    l.visible = false;
    root.add(l);
    ghostLamps.set(root, l);
  }
  l.visible = on;
}

/** 조작 칸을 짓는 체험(제목 → build → 설명 → after → 꼬리 글, 카메라 맞춤) */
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
    if (this.s.note) x.panel.text(this.s.note, 'mk-exp-note');
    focusFit(x, this.s.view);
    if (this.s.orbit) x.setOrbitLimits(this.s.orbit[0], this.s.orbit[1]);
  }
  update(dt: number, t: number): void {
    if (this.on) this.s.update?.(dt, t);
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
  const box = el('div', 'bl-mix');
  const row = el('div', 'bl-chips');
  for (const k of m.bands) {
    const s = el('span', 'bl-chip', BAND[k].name);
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
