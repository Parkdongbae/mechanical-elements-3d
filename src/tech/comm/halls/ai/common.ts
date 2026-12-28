// 인공지능 관 공통 도우미 — 짜임은 반도체와 자동화의 관(src/tech/manu/halls/chip/common.ts)과 같다(같은 이름은 같은 일). 사진은 쓰지 않는다.
// 막대·원기둥 같은 꼴은 mech.ts, 무리(InstancedMesh)와 컵·접시는 props.ts, 받침 위 좌표·체험 창 뼈대는 kit.ts 에 있다.
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 나 frame.still 에 넣는다 — 관을 다 지은 뒤 index.ts 에서 한 번에 합친다.
// 창 꾸밈 클래스는 「aih-」 로 시작한다(다른 관과 겹치지 않게).

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { BRIGHT } from '../../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { sfx } from '../../../../musk/kit/audio';
import { sixCard } from '../../../shared/sixCard';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { UI, type LinkText, type StationText } from './data';

/** 관 주제색: 남보라 + 옅은 보라(registry 의 ai 색과 같다) */
export const AI_COLOR = 0x5b54c8;
export const AI_2 = 0xd9d4ff;
/** 구역 색: A 물음의 호박빛 → B 본보기의 청록 → C 층층의 남보라 → D 이야기의 살굿빛 붉은색 */
export const A_COLOR = 0xcf8a2e;
export const B_COLOR = 0x2a9a94;
export const C_COLOR = 0x5b54c8;
export const D_COLOR = 0xc65a72;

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
    plinth: P.get('ai:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1b1f26, rough: 0.4 }))),
    plinthTop: P.get('ai:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x11141a, 0.3, 0.3))),
    glowA: glow('ai:glowA', A_COLOR),
    glowB: glow('ai:glowB', B_COLOR),
    glowC: glow('ai:glowC', C_COLOR),
    glowD: glow('ai:glowD', D_COLOR),
    frame: P.get('ai:frame', () => darkMetal({ color: 0x2a2d31, rough: 0.45 })),
    can: P.get('ai:can', () => darkMetal({ color: 0x141618 })),
    lens: P.get('ai:lens', () => emissive(0xf6f5ff, 6)),
    steel: P.get('ai:steel', () => std(dimIf(0xa3abb3, bright, 0.75), 0.65, 0.4)),
    steelDark: P.get('ai:steelDark', () => std(0x4a5057, 0.6, 0.45)),
    /** 꼭짓점 색 재질(움직이는 덩어리 하나 = 그리기 호출 1) */
    vc: P.get('ai:vc', () => new THREE.MeshStandardMaterial({ color: bright ? 0xffffff : 0xd0d0d0, vertexColors: true, metalness: 0.2, roughness: 0.5 })),
    /** 유리 */
    glass: P.get('ai:glass', () => new THREE.MeshStandardMaterial({ color: 0xcfd4ff, transparent: true, opacity: 0.2, roughness: 0.12, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }))
  };
}

export function makeCtx(kit: HallKit): Ctx {
  const P = new Palette();
  const statics = new THREE.Group();
  statics.name = 'ai:statics';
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

/** 자리(slot) 꼴대로 네모 받침을 짓고 윗면 높이를 돌려준다. 둘레 아래에 구역색 빛 띠 */
export function plinthFor(c: Ctx, s: Slot, glow: THREE.Material): number {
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
  const s = new THREE.SpotLight(o.color ?? 0xf4f2ff, (o.intensity ?? 160) * (c.bright ? 2.2 : 1.25), 0, o.angle ?? 0.3, 0.5, 2);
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
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), c.M.lens);
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -0.131;
  fix.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 12), c.M.can), lens);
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

type TagItem = { text: string; pos: [number, number, number]; yaw?: number; color?: number };

/** 여러 이름표를 한 텍스처 아틀라스로(그리기 호출 1). 판은 +z 를 본다(yaw 로 돌림). 한 면만 그린다(뒤에서 글자가 뒤집혀 보이지 않게) */
export function tagSheet(items: TagItem[], h: number): THREE.Mesh {
  // 좁은 세로 화면에서는 체험 카메라가 멀리 서므로(fitView) 작은 이름표를 키운다
  if (h < 0.06 && window.innerWidth / Math.max(1, window.innerHeight) < 0.7) h *= 1.3;
  const px = 56;
  const rowH = px + 30;
  const cv = document.createElement('canvas');
  const g0 = cv.getContext('2d')!;
  g0.font = `800 ${px}px ${FONT}`;
  const W = 2048;
  const place: { x: number; y: number; w: number }[] = [];
  let x = 0;
  let y = 0;
  let wide = 0;
  for (const it of items) {
    const w = Math.min(W, Math.ceil(g0.measureText(it.text).width) + 48);
    if (x + w > W) {
      x = 0;
      y += rowH + 4;
    }
    place.push({ x, y, w });
    x += w + 4;
    wide = Math.max(wide, x);
  }
  const Wc = Math.min(W, 1 << Math.ceil(Math.log2(wide)));
  const Hc = 1 << Math.ceil(Math.log2(y + rowH + 4));
  cv.width = Wc;
  cv.height = Hc;
  const g = cv.getContext('2d')!;
  items.forEach((it, i) => {
    const p = place[i]!;
    g.fillStyle = 'rgba(18,18,32,0.98)'; // 밝은 바탕 위에서도 흰 글자가 또렷하게
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? AI_COLOR);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#f4f3ff';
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
    for (let k = 0; k < uv.count; k++) uvs.push((p.x + uv.getX(k) * p.w) / Wc, 1 - (p.y + (1 - uv.getY(k)) * rowH) / Hc);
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

/** 그림판(다시 그릴 수 있는 판). 앞면 +z, 가운데가 원점. 조명을 받지 않아 밝은/어두운 모드 모두 그린 색 그대로 읽힌다. flat = 위를 보게 눕힘 */
export class Board {
  readonly mesh: THREE.Mesh;
  readonly g: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  constructor(parent: THREE.Object3D, readonly pw: number, readonly ph: number, w: number, h: number, at: [number, number, number], private draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, flat = false) {
    const cv = document.createElement('canvas');
    cv.width = pw;
    cv.height = ph;
    this.g = cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
    this.mesh.position.set(...at);
    if (flat) this.mesh.rotation.x = -Math.PI / 2;
    parent.add(this.mesh);
  }
  redraw(): void {
    this.g.clearRect(0, 0, this.pw, this.ph);
    this.draw(this.g, this.pw, this.ph);
    this.tex.needsUpdate = true;
  }
}

/** 칸 너비에 맞게 줄을 바꾸고, 그래도 넘치면 글자를 줄여 가운데에 쓴다 */
export function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number, o: { size?: number; color?: string; weight?: number; align?: 'left' | 'center' } = {}): void {
  let fs = o.size ?? 60;
  let lines: string[] = [];
  for (; fs > 12; fs -= 2) {
    g.font = `${o.weight ?? 800} ${fs}px ${FONT}`;
    lines = [];
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && g.measureText(next).width > w) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
    if (lines.length * fs * 1.25 <= h && lines.every((l) => g.measureText(l).width <= w)) break;
  }
  g.fillStyle = o.color ?? '#23223a';
  g.textBaseline = 'middle';
  g.textAlign = o.align ?? 'center';
  const x0 = o.align === 'left' ? x : x + w / 2;
  lines.forEach((l, i) => g.fillText(l, x0, y + h / 2 + (i - (lines.length - 1) / 2) * fs * 1.25));
}

// ───────── 체험 카메라 ─────────

export type View = { pos: [number, number, number]; target: [number, number, number] };

/** 체험 카메라 맞춤: 좁은(세로) 화면에서는 더 멀리 두고, 방 밖(벽 뒤)으로 나가면 같은 거리를 지키며 위로 올린다 */
export function fitView(v: View, wide = 1): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.7 * wide : 1.3;
  const [tx, ty, tz] = v.target;
  let px = tx + (v.pos[0] - tx) * k;
  let py = ty + (v.pos[1] - ty) * k;
  let pz = tz + (v.pos[2] - tz) * k;
  const dist = Math.hypot(px - tx, py - ty, pz - tz);
  const zMax = ROOM_D / 2 - 0.8;
  const xMax = ROOM_W / 2 - 0.8;
  if (Math.abs(pz) > zMax || Math.abs(px) > xMax) {
    pz = clamp(pz, -zMax, zMax);
    px = clamp(px, -xMax, xMax);
    const horiz = Math.hypot(px - tx, pz - tz);
    const up = Math.sqrt(Math.max(0.25, dist * dist - horiz * horiz));
    py = ty + Math.max(py - ty, Math.min(up, horiz * Math.tan((42 * Math.PI) / 180)));
  }
  return { pos: [px, Math.min(py, 6.4), pz], target: v.target };
}

// ───────── 체험 창 도우미(DOM) ─────────

const CSS = `
.mk-exp,.mk-modal{--mk-c:#a9a2ff!important}
.aih-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.aih-row .mk-btn{flex:1 1 auto;margin:0}
.aih-row .mk-btn:disabled{opacity:.45;cursor:default;background:rgba(125,136,148,.12)!important;color:inherit!important;border:1px dashed rgba(160,165,180,.7)!important;box-shadow:none!important}
.aih-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.aih-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.aih-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.aih-res.info{display:block;background:rgba(125,136,148,.16);border:1px solid rgba(160,172,186,.6)}
.aih-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(242,194,48,.14);border:1px solid rgba(242,194,48,.5)}
.aih-tip:empty{display:none}
.aih-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.9}
.aih-pick{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.aih-pick button{flex:1 1 30%;min-height:38px;border-radius:9px;border:1px solid rgba(140,150,162,.65);background:rgba(125,136,148,.12);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:6px 7px;line-height:1.3}
.aih-pick button small{display:block;font-weight:600;opacity:.8;font-size:12px}
.aih-pick button.sel{background:rgba(242,194,48,.32);border-color:#f2c230}
.aih-pick button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3);box-shadow:0 0 0 2px rgba(255,106,80,.5)}
.aih-pick button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.28)}
.aih-pick button:disabled{opacity:.45;border-style:dashed;cursor:default}
.aih-blink{animation:aihBlink 1s ease-in-out infinite}
@keyframes aihBlink{0%,100%{box-shadow:0 0 0 0 rgba(242,194,48,0)}50%{box-shadow:0 0 0 4px rgba(242,194,48,.85)}}
.aih-more{display:flex;flex-direction:column;gap:5px;margin:4px 0}
.aih-more button{display:flex;gap:8px;align-items:center;justify-content:space-between;text-align:left;border-radius:9px;border:1px solid rgba(110,102,215,.7);background:rgba(91,84,200,.16);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:7px 10px;min-height:36px}
.aih-more button::after{content:'→';opacity:.7}
.aih-bins{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0}
.aih-bins button{border-radius:10px;border:2px dashed rgba(160,165,180,.7);background:rgba(150,160,180,.1);color:inherit;font-size:13px;font-weight:800;cursor:pointer;min-height:56px;padding:6px;line-height:1.35}
.aih-bins small{display:block;font-weight:700;opacity:.85}
.aih-bins button.ready{border-color:#f2c230;border-style:solid}
.aih-bins button.good{border-color:rgba(110,210,140,.85);border-style:solid;background:rgba(60,160,90,.2)}
.aih-bins button.bad{border-color:#ff6a50;border-style:solid}
.aih-bar{position:relative;height:20px;border-radius:9px;background:rgba(128,128,128,.22);margin:4px 0;overflow:hidden}
.aih-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:9px}
.aih-bar b{display:block;position:relative;font-size:12.5px;padding-left:8px;line-height:20px;font-weight:900;white-space:nowrap}
.aih-list{margin:4px 0;padding:0;list-style:none;font-size:13.5px;font-weight:800;line-height:1.5}
.aih-list li{padding:4px 8px;border-radius:8px;background:rgba(125,136,148,.12);margin:3px 0}
.aih-list li::before{content:'○ '}
.aih-list li.on{background:rgba(60,160,90,.2)}
.aih-list li.on::before{content:'● '}
.aih-list.plain li::before{content:''}
.aih-list.plain li.ng{background:rgba(220,70,50,.2)}
.aih-list.plain li.lit{background:rgba(242,194,48,.34)}
.aih-table{width:100%;border-collapse:collapse;margin:6px 0;font-size:13px;line-height:1.45}
.aih-table caption{text-align:left;font-weight:900;font-size:13.5px;padding:4px 0}
.aih-table th,.aih-table td{border:1px solid rgba(160,172,186,.45);padding:5px 6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
.aih-table th{background:rgba(91,84,200,.2);font-weight:800}
.aih-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:6px auto;width:100%;max-width:190px}
.aih-grid button{min-width:0;min-height:44px;border-radius:8px;border:1px solid rgba(140,150,162,.6);background:rgba(125,136,148,.1);color:inherit;font-size:13px;font-weight:900;cursor:pointer;padding:0}
.aih-grid button.on{background:rgba(242,194,48,.6);border-color:#f2c230}
.aih-two{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0}
.aih-two div{border-radius:10px;border:1px solid rgba(160,165,180,.6);background:rgba(150,160,180,.12);font-size:13.5px;line-height:1.5;padding:8px;min-height:92px}
.aih-two b{display:block;font-size:13px;opacity:.85}
@media (max-width:760px){.aih-pick button{font-size:12px;min-height:34px}.aih-bins button{min-height:46px;font-size:12px}.aih-grid button{min-height:36px}}
`;

/** 이 관의 창 꾸밈(한 번만 넣고, 관을 나갈 때 dropCss 로 뺀다) */
let sheet: HTMLStyleElement | null = null;
export function ensureCss(): void {
  if (sheet || typeof document === 'undefined') return;
  sheet = document.createElement('style');
  sheet.dataset.ai = '1';
  sheet.textContent = CSS;
  document.head.appendChild(sheet);
}
export function dropCss(): void {
  sheet?.remove();
  sheet = null;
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
  text(): string;
}
/** 결과 줄(ok 성공 · bad 실패 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): Result {
  const d = el('div', 'aih-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      const was = k;
      k = kind;
      d.className = `aih-res ${kind}`;
      d.textContent = text;
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad' && was !== 'bad') sfx('wrong');
      // 결과 글이 창 아래에 가려 있으면 보이는 데까지만 굴린다
      if (kind && text) requestAnimationFrame(() => d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    },
    kind: () => k,
    text: () => d.textContent ?? ''
  };
}

/** 표 하나(첫 줄 = 머리) */
export function table(parent: HTMLElement, caption: string, rows: readonly (readonly string[])[]): void {
  const t = el('table', 'aih-table');
  t.appendChild(el('caption', '', caption));
  rows.forEach((r, i) => {
    const tr = el('tr');
    for (const q of r) tr.appendChild(el(i ? 'td' : 'th', '', q));
    t.appendChild(tr);
  });
  parent.appendChild(t);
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
  desc: string[];
  view: View;
  /** 조작 칸 짓기(설명 글 위에 온다) */
  build(x: ExperienceCtx, p: ExpPanel): void;
  /** 설명 글 아래에 더 붙일 것(여섯 물음 카드 등) */
  after?(x: ExperienceCtx, p: ExpPanel): void;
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
    l.name = 'ai:ghostLamp';
    l.position.set(0, -50, 0);
    l.visible = false;
    root.add(l);
    ghostLamps.set(root, l);
  }
  l.visible = on;
}

/** 체험이 열려 있나(사람 대신 빈 등을 켜 둔 동안) */
export function expOpen(root: THREE.Object3D): boolean {
  return !!ghostLamps.get(root)?.visible;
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
    this.root = null;
    this.s.exit?.();
  }
}

/** 여섯 물음 카드·함께 알아 둘 것·더 보기를 창에 붙인다(전시대 공통 글에서) */
export function infoInto(p: ExpPanel, t: StationText, color: number): void {
  if (t.six) sixCard(p.body, t.six, { mode: 'tabs', color });
  if (t.also) {
    const a = el('p', 'tm-six-also');
    a.append(el('b', '', UI.also), el('span', '', t.also));
    p.body.appendChild(a);
  }
  moreInto(p.body, t.more);
}

/** 「더 보기」 단추들 — 누르면 다른 관·박물관으로 간다 */
function moreInto(parent: HTMLElement, links: readonly LinkText[] | undefined): void {
  if (!links?.length) return;
  parent.appendChild(el('p', 'mk-exp-note', UI.moreHead));
  const b = el('div', 'aih-more');
  for (const l of links)
    b.appendChild(
      btn(l.name, `more:${l.route}`, () => {
        location.hash = l.route;
      }, '')
    );
  parent.appendChild(b);
}

export const ZONE_GLOW: Record<Slot['zone'], 'glowA' | 'glowB' | 'glowC' | 'glowD'> = { A: 'glowA', B: 'glowB', C: 'glowC', D: 'glowD' };
export const ZONE_COLOR: Record<Slot['zone'], number> = { A: A_COLOR, B: B_COLOR, C: C_COLOR, D: D_COLOR };
