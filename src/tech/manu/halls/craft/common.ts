// 장인의 관 공통 도우미 — 짜임은 우주의 관(src/tech/trans/halls/space/common.ts)과 같다(같은 이름은 같은 일).
// 막대·원기둥 같은 꼴은 mech.ts, 나무 인형·점 무리·그릇 꼴은 props.ts, 베틀은 weave/loom.ts, 받침 위 좌표·체험 창 뼈대는 kit.ts 에 있다.
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 index.ts 에서 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다.
// 창 꾸밈 클래스는 「crf-」 로 시작한다(다른 관과 겹치지 않게).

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
import { MANU_PHOTOS } from '../../photos';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { PHOTO_SKIP, PHOTO_TITLE, UI, type LinkText, type StationText } from './data';

/** 이 관에서 거는 사진(걸지 않는 것은 빼고, 제목은 data.ts 의 것으로 바꾼다) */
const PHOTOS = MANU_PHOTOS.filter((p) => !PHOTO_SKIP.includes(p.id)).map((p) => (PHOTO_TITLE[p.id] ? { ...p, title: PHOTO_TITLE[p.id]! } : p));

/** 관 주제색: 청자 비색 + 옅은 비색(registry 의 craft 색과 같다) */
export const CRAFT_COLOR = 0x3f9a84;
export const CRAFT_2 = 0xd6efe6;
/** 구역 색: A 쪽빛 → B 비색 → C 치자 노랑 → D 놋쇠 밤색 */
export const A_COLOR = 0x4a7ac0;
export const B_COLOR = 0x3f9a84;
export const C_COLOR = 0xc9962e;
export const D_COLOR = 0xb8683a;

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

/** 어두운 모드에서만 색을 낮춘다(어두운 모드는 화면을 밝게 올려 그려서 밝은 색이 하얗게 날아간다) */
export function dimIf(hex: number, bright: boolean, k = 0.62): THREE.Color {
  const col = new THREE.Color(hex);
  return bright ? col : col.multiplyScalar(k);
}

function shared(P: Palette, bright: boolean) {
  const glow = (name: string, color: number) => P.get(name, () => emissive(color, bright ? 2.0 : 3.2));
  return {
    plinth: P.get('craft:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1d2024, rough: 0.4 }))),
    plinthTop: P.get('craft:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x121417, 0.3, 0.3))),
    glow: glow('craft:glow', CRAFT_COLOR),
    glowA: glow('craft:glowA', A_COLOR),
    glowB: glow('craft:glowB', B_COLOR),
    glowC: glow('craft:glowC', C_COLOR),
    glowD: glow('craft:glowD', D_COLOR),
    frame: P.get('craft:frame', () => darkMetal({ color: 0x2a2d31, rough: 0.45 })),
    can: P.get('craft:can', () => darkMetal({ color: 0x141618 })),
    lens: P.get('craft:lens', () => emissive(0xfff1dc, 6)),
    lamp: P.get('craft:lamp', () => emissive(0xffe6b8, bright ? 2.8 : 4.4)),
    steel: P.get('craft:steel', () => std(dimIf(0xa3abb3, bright, 0.75), 0.65, 0.4)),
    steelDark: P.get('craft:steelDark', () => std(0x4a5057, 0.6, 0.45)),
    navy: P.get('craft:navy', () => std(dimIf(0x3d4a5c, bright, 0.75), 0.35, 0.5)),
    orange: P.get('craft:orange', () => std(dimIf(0xe0702a, bright, 0.7), 0.3, 0.45)),
    brass: P.get('craft:brass', () => std(dimIf(0xd0a350, bright, 0.8), 0.7, 0.36)),
    wood: P.get('craft:wood', () => std(dimIf(0xa9753f, bright, 0.8), 0.0, 0.66)),
    woodDark: P.get('craft:woodDark', () => std(0x5f3f23, 0.0, 0.62)),
    paper: P.get('craft:paper', () => std(dimIf(0xf0ead8, bright, 0.75), 0.0, 0.85)),
    /** 꼭짓점 색 재질(움직이는 덩어리 하나 = 그리기 호출 1) */
    vc: P.get('craft:vc', () => new THREE.MeshStandardMaterial({ color: bright ? 0xffffff : 0xd0d0d0, vertexColors: true, metalness: 0.08, roughness: 0.62 })),
    /** 꼭짓점 색 재질 가운데 쇠붙이·유약처럼 번들거리는 것 */
    vcShine: P.get('craft:vcShine', () => new THREE.MeshStandardMaterial({ color: bright ? 0xffffff : 0xd0d0d0, vertexColors: true, metalness: 0.45, roughness: 0.3 })),
    /** 힘 화살표(빛나는 재질 — 밝은/어두운 모드 모두 색이 읽힌다): 붉음 = 눌림, 푸름 = 당김 */
    push: P.get('craft:push', () => new THREE.MeshStandardMaterial({ color: 0xe04a34, emissive: 0xe04a34, emissiveIntensity: bright ? 0.45 : 1.0, roughness: 0.5 })),
    pull: P.get('craft:pull', () => new THREE.MeshStandardMaterial({ color: 0x3f7fe0, emissive: 0x3f7fe0, emissiveIntensity: bright ? 0.45 : 1.0, roughness: 0.5 })),
    /** 움직임을 알려 주는 화살표(힘이 아님) */
    way: P.get('craft:way', () => new THREE.MeshStandardMaterial({ color: 0xf2b430, emissive: 0xf2b430, emissiveIntensity: bright ? 0.45 : 1.0, roughness: 0.5 })),
    /** 유리(증기 관·물통) */
    glass: P.get('craft:glass', () => new THREE.MeshStandardMaterial({ color: 0x9fc4e4, transparent: true, opacity: 0.26, roughness: 0.15, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }))
  };
}

export function makeCtx(kit: HallKit, name = 'craft:statics'): Ctx {
  const P = new Palette();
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

/** 자리(slot) 꼴대로 네모 받침을 짓고 윗면 높이를 돌려준다(h 가 0 이면 받침 없음). 둘레 아래에 구역색 빛 띠. 전시물은 이 높이 위에 놓는다 */
export function plinthFor(c: Ctx, s: Slot, glow: THREE.Material = c.M.glow): number {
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

/** 천장 네모 등판의 빛나는 면 */
export const emissiveCeil = (bright: boolean): THREE.Material => emissive(0xfff4e2, bright ? 1.5 : 1.3);

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). hang = 매다는 천장 높이(등 몸통에서 여기까지 봉을 세움) */
export function light(c: Ctx, from: [number, number, number], to: [number, number, number], o: { color?: number; intensity?: number; angle?: number; shadow?: boolean; hang?: number } = {}): THREE.SpotLight {
  // 어두운 모드는 화면 밝기를 올려 그리므로 빛을 줄인다
  const s = new THREE.SpotLight(o.color ?? 0xf4f1ea, (o.intensity ?? 160) * (c.kit.bright ? 2.2 : 1.25), 0, o.angle ?? 0.3, 0.5, 2);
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
  return s;
}

export function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const clamp01 = (v: number): number => clamp(v, 0, 1);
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

type TagItem = { text: string; pos: [number, number, number]; yaw?: number; color?: number };

/** 여러 이름표를 한 텍스처 아틀라스로(그리기 호출 1). 판은 +z 를 본다(yaw 로 돌림). 한 면만 그린다(뒤에서 글자가 뒤집혀 보이지 않게) */
export function tagSheet(items: TagItem[], h: number): THREE.Mesh {
  // 좁은 세로 화면에서는 체험 카메라가 1.7배 멀리 서므로(fitView) 작은 이름표를 키운다. 긴 사진 제목(0.036)은 옆 모형에 가리지 않을 만큼만
  if (h < 0.06 && window.innerWidth / Math.max(1, window.innerHeight) < 0.7) h *= h < 0.04 ? 1.2 : 1.45;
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
    g.fillStyle = 'rgba(20,22,25,0.98)'; // 밝은 바탕 위에서도 흰 글자가 또렷하게
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? CRAFT_COLOR);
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

/** 그림판(캔버스로 그리고 다시 그릴 수 있는 판). 앞면 +z, 가운데가 원점. 조명을 받지 않는 재질이라 밝은/어두운 모드 모두 그린 색 그대로 읽힌다 */
export class Board {
  readonly mesh: THREE.Mesh;
  readonly g: CanvasRenderingContext2D;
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
  redraw(): void {
    this.g.clearRect(0, 0, this.pw, this.ph);
    this.draw(this.g, this.pw, this.ph);
    this.tex.needsUpdate = true;
  }
}

// ───────── 힘 화살표 ─────────

const UP = new THREE.Vector3(0, 1, 0);
const SHAFT = new THREE.CylinderGeometry(1, 1, 1, 10);
const HEAD = new THREE.ConeGeometry(1, 1, 14);

/** 3D 화살표 하나(몸통 + 머리, 머리가 to 쪽). set 으로 다시 놓는다 */
export class Arrow3 {
  readonly group = new THREE.Group();
  private shaft: THREE.Mesh;
  private head: THREE.Mesh;
  constructor(mat: THREE.Material, private r = 0.02) {
    this.shaft = new THREE.Mesh(SHAFT, mat);
    this.head = new THREE.Mesh(HEAD, mat);
    this.group.add(this.shaft, this.head);
  }
  set(from: THREE.Vector3, to: THREE.Vector3): void {
    const d = to.clone().sub(from);
    const len = d.length();
    this.group.visible = len > 0.012;
    if (!this.group.visible) return;
    d.divideScalar(len);
    const r = this.r;
    const headL = Math.min(r * 4.2, len * 0.6);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d);
    this.shaft.position.copy(from).addScaledVector(d, (len - headL) / 2);
    this.shaft.quaternion.copy(q);
    this.shaft.scale.set(r, Math.max(1e-4, len - headL), r);
    this.head.position.copy(from).addScaledVector(d, len - headL / 2);
    this.head.quaternion.copy(q);
    this.head.scale.set(r * 2.6, headL, r * 2.6);
  }
}

// ───────── 체험 카메라 ─────────

export type View = { pos: [number, number, number]; target: [number, number, number] };

/** 체험 카메라 맞춤: 좁은(세로) 화면에서는 전시물이 잘리지 않게 더 멀리 두고, 방 밖(벽 뒤)으로 나가면 같은 거리를 지키며 위로 올린다 */
export function fitView(v: View, wide = 1): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.7 * wide : 1.3;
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

/** 전시물 앞(통로 쪽)에서 내려다보는 시점: slot 의 yaw 쪽으로 dist 만큼, 높이 h */
export function slotView(s: Slot, top: number, dist = 2.6, h = 1.5): View {
  const [x, z] = s.pos;
  return { pos: [x + Math.sin(s.yaw) * dist, top + h, z + Math.cos(s.yaw) * dist], target: [x, top + 0.35, z] };
}

// ───────── 체험 창 도우미(DOM) ─────────

const CSS = `
.crf-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.crf-row .mk-btn{flex:1 1 auto;margin:0}
.crf-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.crf-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.crf-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.crf-res.info{display:block;background:rgba(125,136,148,.16);border:1px solid rgba(160,172,186,.6)}
.crf-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.85}
.crf-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(242,194,48,.14);border:1px solid rgba(242,194,48,.5)}
.crf-tip:empty{display:none}
.crf-pick{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.crf-pick button,.crf-order button{border-radius:9px;border:1px solid rgba(140,150,162,.65);background:rgba(125,136,148,.12);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:6px 7px;line-height:1.3}
.crf-pick button{flex:1 1 30%;min-height:38px}
.crf-pick button.sel{background:rgba(242,194,48,.32);border-color:#f2c230}
.crf-pick button.done{opacity:.5;border-color:rgba(110,210,140,.75);cursor:default}
.crf-pick button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3);box-shadow:0 0 0 2px rgba(255,106,80,.5)}
.crf-pick button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.28)}
.crf-blink{animation:crfBlink 1s ease-in-out infinite}
@keyframes crfBlink{0%,100%{box-shadow:0 0 0 0 rgba(242,194,48,0)}50%{box-shadow:0 0 0 4px rgba(242,194,48,.85)}}
.crf-order{display:flex;flex-direction:column;gap:4px;margin:6px 0}
.crf-order>div{display:grid;grid-template-columns:26px 1fr 42px 42px;gap:5px;align-items:center;font-weight:800;font-size:14px;padding:3px 6px;border-radius:9px;background:rgba(125,136,148,.12);border:1px solid transparent}
.crf-order>div.on{background:rgba(242,194,48,.3);border-color:#f2c230}
.crf-order>div.fix{opacity:.75}
.crf-order button{min-height:32px}
.crf-order button:disabled{opacity:.25;cursor:default}
.crf-more{display:flex;flex-direction:column;gap:5px;margin:4px 0}
.crf-more button{display:flex;gap:8px;align-items:center;justify-content:space-between;text-align:left;border-radius:9px;border:1px solid rgba(80,125,215,.7);background:rgba(63,111,208,.16);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:7px 10px;min-height:36px}
.crf-more button::after{content:'→';opacity:.7}
.crf-bins{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0}
.crf-bins button{border-radius:10px;border:2px dashed rgba(160,165,180,.7);background:rgba(150,160,180,.1);color:inherit;font-size:13px;font-weight:800;cursor:pointer;min-height:56px;padding:6px;line-height:1.35}
.crf-bins small{display:block;font-weight:700;opacity:.8}
.crf-bins button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3)}
.crf-bar{position:relative;height:18px;border-radius:9px;background:rgba(128,128,128,.22);margin:4px 0;overflow:hidden}
.crf-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:9px}
.crf-bar u{position:absolute;top:0;bottom:0;background:rgba(90,210,130,.35);border-left:2px solid #5ad282;border-right:2px solid #5ad282}
.crf-bar b{position:relative;font-size:12px;padding-left:8px;line-height:18px;font-weight:900}
.crf-count{margin:4px 0;font-weight:900;font-size:14px}
.crf-bins.three{grid-template-columns:1fr 1fr 1fr}
.crf-bins button.ready{border-color:#f2c230;border-style:solid}
.crf-pick button small{display:block;font-weight:600;opacity:.8;font-size:12px}
.crf-pick button:disabled,.crf-bins button:disabled{cursor:default}
.crf-pick button:disabled:not(.done){opacity:.4;border-style:dashed}
.crf-row .mk-btn:disabled{opacity:.4;cursor:default;background:rgba(125,136,148,.12)!important;color:inherit!important;border:1px dashed rgba(160,165,180,.7)!important;box-shadow:none!important}
.mk-exp-slider.off{opacity:.4;pointer-events:none}
.crf-table{width:100%;border-collapse:collapse;margin:6px 0;font-size:13px;line-height:1.45}
.crf-table caption{text-align:left;font-weight:900;font-size:13.5px;padding:4px 0}
.crf-table th,.crf-table td{border:1px solid rgba(160,172,186,.45);padding:5px 6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
.crf-table th{white-space:nowrap;background:rgba(63,154,132,.2);font-weight:800}
.crf-list{margin:4px 0;padding:0;list-style:none;font-size:13.5px;font-weight:800;line-height:1.5}
.crf-list li{padding:4px 8px;border-radius:8px;background:rgba(125,136,148,.12);margin:3px 0}
.crf-list li::before{content:'○ '}
.crf-list li.on{background:rgba(60,160,90,.2)}
.crf-list li.on::before{content:'● '}
.crf-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin:4px 0;touch-action:none}
.crf-pad button{min-height:42px;border-radius:10px;border:1px solid rgba(140,150,162,.65);background:rgba(125,136,148,.12);color:inherit;font-weight:900;font-size:13px;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none}
.crf-pad button.down{background:rgba(242,194,48,.38);border-color:#f2c230}
.crf-jobs{display:grid;grid-template-columns:1fr auto auto;gap:5px;align-items:center;margin:6px 0;font-weight:800;font-size:13px}
.crf-jobs button{min-height:34px;padding:4px 10px;border-radius:9px;border:1px solid rgba(140,150,162,.65);background:rgba(125,136,148,.12);color:inherit;font-weight:800;font-size:13px;cursor:pointer}
.crf-jobs button.sel{background:rgba(242,194,48,.32);border-color:#f2c230}
.crf-cv{display:block;margin:6px auto;width:100%;max-width:300px;border-radius:8px;border:1px solid rgba(160,172,186,.5)}
.crf-plan{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}
.crf-plan span{padding:4px 7px;border-radius:8px;font-size:12px;font-weight:800;background:rgba(125,136,148,.16);border:1px solid rgba(140,150,162,.5)}
.crf-plan span.on{background:rgba(242,194,48,.38);border-color:#f2c230}
.crf-hud{position:absolute;transform:translateX(-50%);display:flex;gap:14px;align-items:center;padding:8px 14px;border-radius:12px;background:rgba(16,22,34,.9);color:#eef3fb;border:1px solid rgba(110,150,230,.6);pointer-events:none;font-weight:800;font-size:12px;line-height:1.3;text-align:center}
.crf-hud i{display:block;width:20px;height:20px;border-radius:50%;margin:0 auto 3px;background:#39414f;border:2px solid #7f8da5}
.crf-hud i.on{background:#ff5a3c;border-color:#ffd0c4;box-shadow:0 0 10px #ff5a3c}
.crf-hud i.off{background:repeating-linear-gradient(45deg,#39414f 0 4px,#20262f 4px 8px)}
.crf-hud b{display:block;font-size:16px;color:#ffe08a;white-space:nowrap}
.crf-hud hr{width:1px;height:34px;border:0;margin:0;background:rgba(255,255,255,.25)}
@media (max-width:760px){.crf-hud{gap:8px;padding:6px 9px;font-size:11px}.crf-hud b{font-size:13px}.crf-hud i{width:16px;height:16px}.crf-pick button{font-size:12px;min-height:34px}.crf-bins button{min-height:46px;font-size:12px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.craft = '1';
  s.textContent = CSS;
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

export interface Result {
  el: HTMLElement;
  set(kind: 'ok' | 'bad' | 'info' | '', text: string): void;
  kind(): string;
}
/** 결과 줄(ok 성공 · bad 실패 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): Result {
  const d = el('div', 'crf-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      k = kind;
      d.className = `crf-res ${kind}`;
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

/**
 * 전시대 곁에 사진 액자 하나 세우기(사진 표에 그 전시대 사진이 있을 때만). 액자 앞면이 통로를 보게 slot.yaw 로 돌리고,
 * 받침 윗면 높이 top 위에 쇠 다리 둘로 세운다. lx = 전시물 가운데에서 옆으로(+ 는 보는 사람의 오른쪽), lz = 앞뒤(+ 는 통로 쪽).
 */
export function photoStand(c: Ctx, s: Slot, top: number, o: { lx: number; lz: number; y: number; width: number; index?: number }): void {
  const p = photosFor(PHOTOS, s.id)[o.index ?? 0];
  const fr = photoFrame('manu', p, { width: o.width, bright: c.bright, frameColor: 0x6b4a2c });
  if (!fr || !p) return;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const at = (lx: number, lz: number): [number, number] => [s.pos[0] + lx * fz + lz * fx, s.pos[1] - lx * fx + lz * fz];
  const y = top + o.y;
  const [x, z] = at(o.lx, o.lz);
  fr.position.set(x, y, z);
  fr.rotation.y = s.yaw;
  c.kit.root.add(fr);
  // 테와 바탕은 정적 묶음으로 옮겨 함께 합친다(액자마다 그리기 호출 둘을 아낀다). 비율을 이미 아는 사진만
  if (p.w && p.h) {
    fr.updateMatrixWorld(true);
    const [frame, back] = fr.children as THREE.Mesh[];
    for (const [m, key] of [[frame, 'craft:photoFrame'], [back, 'craft:photoBack']] as [THREE.Mesh | undefined, string][]) {
      if (!m) continue;
      const own = m.material as THREE.Material;
      const sharedMat = c.P.get(key, () => own.clone());
      own.dispose();
      m.material = sharedMat;
      m.removeFromParent();
      m.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      c.statics.add(m);
    }
  }
  const [tx, tz] = at(o.lx, o.lz + 0.03);
  PHOTO_TAGS.add(p.title, [tx, y + (o.width * (p.h ?? 3)) / (p.w ?? 4) / 2 + Math.max(0.03, o.width * 0.045) + 0.045, tz], { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
  // 액자 뒤 쇠 다리 둘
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
  /** 좁은 화면에서 더 멀리(곱) */
  wide?: number;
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
    l.name = 'craft:ghostLamp';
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
    x.focus(fitView(this.s.view, this.s.wide));
    if (this.s.orbit) x.setOrbitLimits(this.s.orbit[0], this.s.orbit[1]);
  }
  update(): void {
    // 움직임은 전시대의 update 에서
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

/** 받침 없는 전시대 등록(전시물·받침은 따로 지어 둔다) */
export function addStation(c: Ctx, o: { id: string; title: string; pos: [number, number]; exp: Experience; reach?: number; bubbleY?: number; verb?: string }): void {
  c.kit.station({ id: o.id, title: o.title, pos: o.pos, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: o.reach ?? 3.0, bubbleY: o.bubbleY ?? 2.3, verb: o.verb, experience: o.exp });
}

/** 여섯 물음 카드·함께 알아 둘 것·사진 칸·더 보기를 창에 붙인다(전시대 공통 글에서) */
export function infoInto(p: ExpPanel, t: StationText, color: number): void {
  if (t.six) sixCard(p.body, t.six, { mode: 'tabs', color });
  if (t.also) {
    const a = el('p', 'tm-six-also');
    a.append(el('b', '', UI.also), el('span', '', t.also));
    p.body.appendChild(a);
  }
  for (const ph of photosFor(PHOTOS, t.id)) {
    const f = photoFigure('manu', ph, ph.title);
    if (f) p.body.appendChild(f);
  }
  moreInto(p.body, t.more);
}

/** 「더 보기」 단추들 — 누르면 본편(507 기계 운동·미션·도감)이나 다른 박물관으로 간다 */
function moreInto(parent: HTMLElement, links: readonly LinkText[] | undefined): void {
  if (!links?.length) return;
  parent.appendChild(el('p', 'mk-exp-note', UI.moreHead));
  const box = el('div', 'crf-more');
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
