// 이동 통신·위성관 공통 도우미 — 주인(room.ts·sky/·nav/)과 구역 작업자(cell/·near/)가 함께 쓴다.
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 주인이 index.ts 에서 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다.
// 재질은 c.M(공통) 또는 c.P.get('이름', …)(같은 이름 = 같은 재질 → 합치기 좋음)으로 얻는다.
// 체험은 Exp(제목 → 조작 칸 → 상태 글 → 여섯 물음 → 설명 → 꼬리표 차례로 창을 채움)와 addStation 으로 단다.
// 이 파일은 주인 몫이다. 구역 작업자는 고치지 말고, 모자라면 자기 폴더에 만들어 쓴다.
// 주제색: 하늘색 + 유리빛(registry). 구역 A 도시 옥상(콘크리트·쇠 안테나, 해 질 녘 빛) → B 어두운 하늘(남색, 별빛) →
// C 길 찾기(청록) → D 지금의 거실·교실(밝은 나무·흰 벽). 받침(boxPlinth)은 짙은 남색 몸통 + 알루미늄 테.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { BRIGHT } from '../../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { sixCard, type SixCardHandle, type SixKey, type SixSpec } from '../../../shared/sixCard';
import { noteEl, type NoteKey } from '../../../shared/note';
import { photosFor, photoFrame, photoFigure } from '../../../shared/photo';
import { COMM_PHOTOS } from '../../photos';
import { ROOM_W, ROOM_D } from './zone';
import { TEXT } from './data';

/** 관 주제색(registry 와 같은 하늘색) + 유리빛 */
export const MOBILE_COLOR = 0x4f9ad8;
export const MOBILE_COLOR2 = 0xd4ecff;
/** 박물관 공통 황동색·크림색 */
export const BRASS = 0xc9a24a;
export const CREAM = 0xf3e6c4;
/** 구역 색: A(도시 옥상 — 해 질 녘 주황) → B(어두운 하늘 — 남색) → C(길 찾기 — 청록) → D(지금의 거실·교실 — 밝은 나무색) */
export const A_COLOR = 0xe39a55;
export const B_COLOR = 0x5b7fe0;
export const C_COLOR = 0x35b9c4;
export const D_COLOR = 0xe8b860;
export const A_LAMP = 0xffd3a6;
export const B_LAMP = 0xc4d6ff;
export const C_LAMP = 0xd6f6ff;
export const D_LAMP = 0xfff0d8;
/** 전파(신호) 색 — 관 전체에서 같은 뜻으로 쓴다 */
export const SIGNAL = 0x6fe0ff;
/** 위성·궤도 색 */
export const ORBIT = 0xffd166;
export const OK_COLOR = 0x4cc47a;
export const BAD_COLOR = 0xe0574a;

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

function shared(P: Palette, bright: boolean) {
  const std = (color: number, rough: number, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  return {
    plinth: P.get('mo:plinth', () => (bright ? std(BRIGHT.plinth, 0.45, 0.05) : darkMetal({ color: 0x18202c, rough: 0.35 }))),
    plinthTop: P.get('mo:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.3, 0.05) : std(0x0c1018, 0.2, 0.3))),
    /** 받침 몸통(짙은 남색 칠) */
    body: P.get('mo:body', () => std(0x1d2a3d, 0.5, 0.15)),
    /** 받침 몸통(밝은 모드 — 옅은 회청색) */
    bodyLight: P.get('mo:bodyLight', () => std(0xc5d0dc, 0.55, 0.1)),
    /** 솔질한 알루미늄(안테나·틀·위성 몸통) */
    alu: P.get('mo:alu', () => std(0xb9c2cc, 0.32, 0.85)),
    /** 흰 칠(접시 안테나·기지국 탑) */
    white: P.get('mo:white', () => std(0xe9edf1, 0.45, 0.1)),
    /** 콘크리트(옥상) */
    concrete: P.get('mo:concrete', () => std(0x8a8d90, 0.9, 0)),
    /** 태양 전지(짙은 남색 유리) */
    solar: P.get('mo:solar', () => std(0x1b2f63, 0.25, 0.6)),
    /** 금빛 덮개(위성 몸통 감싼 막) */
    foil: P.get('mo:foil', () => std(0xd6a640, 0.3, 0.9)),
    /** 거울빛 막(풍선 위성) */
    mirror: P.get('mo:mirror', () => std(0xdfe6ee, 0.08, 1.0)),
    /** 밝은 나무(구역 D 거실·교실 가구) */
    woodLight: P.get('mo:woodLight', () => std(0xb9895a, 0.6, 0.03)),
    wood: P.get('mo:wood', () => std(0x6a4528, 0.55, 0.05)),
    /** 검은 플라스틱·고무 */
    rubber: P.get('mo:rubber', () => std(0x1a1c20, 0.6, 0.05)),
    brass: P.get('mo:brass', () => std(BRASS, 0.3, 0.85)),
    /** 회색 쇠틀 */
    frame: P.get('mo:frame', () => darkMetal({ color: 0x343a42, rough: 0.4 })),
    /** 크림색 종이·판 */
    paper: P.get('mo:paper', () => std(CREAM, 0.85, 0)),
    glass: P.get('mo:glass', () => new THREE.MeshStandardMaterial({ color: 0xcfe3ea, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false })),
    glow: P.get('mo:glow', () => emissive(MOBILE_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('mo:glowA', () => emissive(A_COLOR, bright ? 1.8 : 3.0)),
    glowB: P.get('mo:glowB', () => emissive(B_COLOR, bright ? 1.8 : 3.0)),
    glowC: P.get('mo:glowC', () => emissive(C_COLOR, bright ? 1.8 : 3.0)),
    glowD: P.get('mo:glowD', () => emissive(D_COLOR, bright ? 1.8 : 3.0)),
    signal: P.get('mo:signal', () => emissive(SIGNAL, bright ? 2.2 : 3.2)),
    orbit: P.get('mo:orbit', () => emissive(ORBIT, bright ? 2.0 : 3.0)),
    ok: P.get('mo:ok', () => emissive(OK_COLOR, bright ? 2.0 : 3.0)),
    bad: P.get('mo:bad', () => emissive(BAD_COLOR, bright ? 2.0 : 3.0)),
    can: P.get('mo:can', () => darkMetal({ color: 0x15181e })),
    lensWarm: P.get('mo:lensWarm', () => emissive(0xffdcae, 6)),
    lensCool: P.get('mo:lensCool', () => emissive(0xe6f2ff, 6)),
    ink: P.get('mo:ink', () => std(0x12151a, 0.6, 0.2)),
    mannequin: P.get('mo:mannequin', () => std(0x6a6c72, 0.5, 0.15))
  };
}

/** 구역마다 자기 정적 묶음을 갖도록 name 을 다르게 준다(예: 'mobile:cell') */
export function makeCtx(kit: HallKit, name = 'mobile:statics'): Ctx {
  const P = new Palette();
  const statics = new THREE.Group();
  statics.name = name;
  kit.root.add(statics);
  return { kit, P, statics, bright: kit.bright, M: shared(P, kit.bright) };
}

/** 구역 안 전시 한 개(구역 index 가 모아 Zone 으로 돌려준다) */
export interface Part {
  stations: number;
  update(dt: number, t: number): void;
  dispose?(): void;
}

/** 검증 훅(개발 때만): window.__mobile[전시대 id] = { 단계 이름: 함수 } — 검증 촬영 스크립트가 차례로 부른다 */
export function testHook(id: string, steps: Record<string, () => void>): void {
  if (!import.meta.env.DEV) return;
  const w = window as unknown as { __mobile?: Record<string, Record<string, () => void>> };
  (w.__mobile ??= {})[id] = steps;
}

/** 전시대 그룹 지역 좌표 → 월드 좌표(가운데 [X, Z], 돌림 yaw) */
export function localToWorld(X: number, Z: number, yaw: number, lx: number, ly: number, lz: number): [number, number, number] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [X + lx * c + lz * s, ly, Z - lx * s + lz * c];
}

/** 메시 하나를 정적 묶음에 */
export function addStatic(c: Ctx, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  c.statics.add(m);
  return m;
}

/** 전시 받침(정적 묶음): 짙은 남색 몸통 + 알루미늄 테 + 윗판. 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h, 돌림 yaw */
/** 비스듬한 지도판 밑 쐐기(옆에서 보면 직각 삼각형): 판 가운데 높이 tableY, 기울기 tilt, 판 크기 bw×bh, 판 가운데의 앞뒤 자리 zc(받침 윗면 높이 base) */
export function tableWedge(c: Ctx, X: number, Z: number, yaw: number, tableY: number, tilt: number, bw: number, bh: number, zc: number, base: number): void {
  const zF = zc + Math.cos(tilt) * (bh / 2) - 0.04;
  const zB = zc - Math.cos(tilt) * (bh / 2) + 0.02;
  const yTop = tableY + (zc - zB) * Math.tan(tilt) - 0.045;
  const tri = new THREE.Shape();
  tri.moveTo(zF, base);
  tri.lineTo(zB, base);
  tri.lineTo(zB, yTop);
  tri.closePath();
  const geo = new THREE.ExtrudeGeometry(tri, { depth: bw * 0.9, bevelEnabled: false });
  geo.translate(0, 0, -bw * 0.45);
  const m = new THREE.Mesh(geo, c.bright ? c.M.bodyLight : c.M.body);
  m.position.set(X, 0, Z);
  m.rotation.y = yaw - Math.PI / 2;
  c.statics.add(m);
}

export function boxPlinth(c: Ctx, x: number, z: number, hw: number, hd: number, h: number, yaw = 0, collide = true): void {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, h - 0.04, hd * 2), c.bright ? c.M.bodyLight : c.M.body);
  body.position.y = (h - 0.04) / 2;
  const top = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.06, 0.04, hd * 2 + 0.06), c.M.plinthTop);
  top.position.y = h - 0.02;
  const kick = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.04, 0.08, hd * 2 + 0.04), c.M.ink);
  kick.position.y = 0.04;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.065, 0.025, hd * 2 + 0.065), c.M.brass);
  trim.position.y = h - 0.055;
  g.add(body, top, kick, trim);
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  c.statics.add(g);
  if (collide) {
    const cs = Math.abs(Math.cos(yaw));
    const sn = Math.abs(Math.sin(yaw));
    c.kit.collider.addBox(x, z, hw * cs + hd * sn + 0.1, hw * sn + hd * cs + 0.1);
  }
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
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), c.bright ? c.M.bodyLight : c.M.body);
  body.position.set(x, 0, z);
  const top = new THREE.Mesh(new THREE.CircleGeometry(r - e - 0.01, 40), c.M.plinthTop);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, h + 0.003, z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.06, 0.014, 6, 56), glow ?? c.M.brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.05, z);
  c.statics.add(body, top, ring);
  if (collide) c.kit.collider.addCircle(x, z, r + 0.12);
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). 그림자는 관 전체 3개까지(c.kit.shadowBudget) */
export function light(
  c: Ctx,
  from: [number, number, number],
  to: [number, number, number],
  o: { color?: number; intensity?: number; angle?: number; shadow?: boolean; lens?: 'warm' | 'cool' } = {}
): THREE.SpotLight {
  const color = o.color ?? 0xffe2c0;
  const angle = o.angle ?? 0.32;
  const s = new THREE.SpotLight(color, (o.intensity ?? 160) * (c.bright ? 2.2 : 1.2), 0, angle, 0.5, 2);
  s.position.set(...from);
  s.target.position.set(...to);
  if (o.shadow && c.kit.quality === 'high' && c.kit.shadowBudget > 0) {
    c.kit.shadowBudget--;
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.bias = -0.0004;
    s.shadow.normalBias = 0.03;
    s.shadow.camera.near = 1;
    s.shadow.camera.far = 24;
  }
  c.kit.root.add(s, s.target);
  const fix = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.24, 12), c.M.can);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), o.lens === 'cool' ? c.M.lensCool : c.M.lensWarm);
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -0.121;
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

/** 이름표 한 줄(어두운 바탕 + 글자). 앞면 +z, 판 가운데가 원점. h: 글자 높이(m) */
export function tag(text: string, h: number, color = BRASS): THREE.Mesh {
  return tagSheet([{ text, pos: [0, 0, 0], color }], h);
}

export interface TagItem {
  text: string;
  pos: [number, number, number];
  yaw?: number;
  pitch?: number;
  color?: number;
}

/** 여러 이름표를 한 텍스처 아틀라스로(그리기 호출 1). items 의 pos 는 group 좌표, 판은 +z 를 본다(yaw 로 돌림) */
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
    g.fillStyle = 'rgba(20,14,10,0.9)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? BRASS);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#fbf3e2';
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
  const m = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 3;
  return m;
}

/** 이름표 모으기: 정적 이름표는 구역마다 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number, private name = 'mobile:tags') {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D): THREE.Mesh | null {
    if (!this.items.length) return null;
    const m = tagSheet(this.items, this.h);
    m.name = this.name;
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

/**
 * 그림판(캔버스로 그리고 다시 그릴 수 있는 판). 체험 중 값이 바뀌면 redraw() 를 부른다.
 * 앞면 +z, 가운데가 원점. 발광으로 밝은/어두운 모드 모두 읽힌다.
 */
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
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: this.tex, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: glow, roughness: 0.6 }));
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

/** 크림색 칠판 바탕(그림판 공통): 크림 종이 + 황동 테 */
export function creamBack(g: CanvasRenderingContext2D, w: number, h: number, bright: boolean): void {
  g.fillStyle = bright ? '#f6ecd6' : '#201912';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = css(BRASS);
  g.lineWidth = Math.max(6, w * 0.008);
  g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
}
/** 그림판 글자색 */
export const inkCss = (bright: boolean): string => (bright ? '#2a1d12' : '#f6ecd6');

/** 밤하늘 그림판 바탕(위성·궤도 그림): 짙은 남색 + 하늘색 테. 밝은 모드에서도 우주는 어둡게 둔다(글자는 skyInk) */
export function skyBack(g: CanvasRenderingContext2D, w: number, h: number): void {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#0a1430');
  gr.addColorStop(1, '#101c3c');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = css(MOBILE_COLOR);
  g.lineWidth = Math.max(6, w * 0.008);
  g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
}
/** 밤하늘 그림판 글자색 */
export const SKY_INK = '#eef4ff';

/** 두 점을 잇는 둥근 막대 메시 */
export function rod(a: [number, number, number], b: [number, number, number], r: number, mat: THREE.Material, seg = 8): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return m;
}

/** 사람 인형(키 h m, 원점 = 발) — 크기 비교·말하는 사람 자리(얼굴 없음) */
export function person(mat: THREE.Material, h = 1.65): THREE.Group {
  const g = new THREE.Group();
  const s = h / 1.7;
  const add = (geo: THREE.BufferGeometry, x: number, y: number, z = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x * s, y * s, z * s);
    g.add(m);
  };
  add(new THREE.SphereGeometry(0.11 * s, 12, 10), 0, 1.58);
  add(new THREE.CapsuleGeometry(0.17 * s, 0.42 * s, 4, 10), 0, 1.13);
  add(new THREE.CapsuleGeometry(0.075 * s, 0.7 * s, 4, 8), -0.09, 0.42);
  add(new THREE.CapsuleGeometry(0.075 * s, 0.7 * s, 4, 8), 0.09, 0.42);
  return g;
}

/** 버리기(체험 중 따로 만든 것) */
export function disposeTree(o: THREE.Object3D): void {
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material;
    if (mat) (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose());
  });
  o.removeFromParent();
}

// ───────── 카메라 ─────────

export type View = { pos: [number, number, number]; target: [number, number, number] };

/** 체험 카메라 맞춤: 좁은(세로) 화면에서는 전시물이 잘리지 않게 더 멀리 두고, 방 밖으로 나가면 같은 거리를 지키며 위로 올린다 */
export function fitView(v: View): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.75 : 1.3;
  const [tx, ty, tz] = v.target;
  let px = tx + (v.pos[0] - tx) * k;
  let py = ty + (v.pos[1] - ty) * k;
  let pz = tz + (v.pos[2] - tz) * k;
  const D = Math.hypot(px - tx, py - ty, pz - tz);
  const zMax = ROOM_D / 2 - 0.6;
  const xMax = ROOM_W / 2 - 0.6;
  if (Math.abs(pz) > zMax || Math.abs(px) > xMax) {
    pz = Math.max(-zMax, Math.min(zMax, pz));
    px = Math.max(-xMax, Math.min(xMax, px));
    const horiz = Math.hypot(px - tx, pz - tz);
    const up = Math.sqrt(Math.max(0.25, D * D - horiz * horiz));
    py = ty + Math.max(py - ty, Math.min(up, horiz * Math.tan((42 * Math.PI) / 180)));
    py = Math.min(py, 6.4);
  }
  // 폰(세로 화면)은 창이 아래 절반을 덮으므로 보는 점을 조금 내려 모형이 위쪽 절반에 오게 한다
  const target: [number, number, number] = asp < 0.7 ? [tx, ty - 0.35 * k, tz] : v.target;
  return { pos: [px, py, pz], target };
}

export function focusFit(x: { focus(view: View, dur?: number): void }, v: View, dur?: number): void {
  x.focus(fitView(v), dur);
}

/** 전시물 앞 보기: 전시물 가운데 [x, y, z], 앞면 방향 yaw(0 = +z), 거리 d, 높이 dy */
export function frontView(x: number, y: number, z: number, yaw: number, d: number, dy = 0.8): View {
  return { pos: [x + Math.sin(yaw) * d, y + dy, z + Math.cos(yaw) * d], target: [x, y, z] };
}

// ───────── 체험 창 ─────────

/** 상태 글(성공·실패·안내). set(글, 'ok' | 'bad' | 'info') */
export interface Status {
  el: HTMLElement;
  set(text: string, kind?: 'ok' | 'bad' | 'info'): void;
}

export function statusLine(p: ExpPanel): Status {
  const d = document.createElement('div');
  d.className = 'mk-exp-text mo-status';
  d.setAttribute('role', 'status');
  d.setAttribute('aria-live', 'polite');
  // 글이 한 줄 ↔ 두 줄로 바뀌어도 아래 단추가 덜 밀리게 두 줄 높이를 늘 잡아 둔다
  Object.assign(d.style, { borderRadius: '10px', padding: '8px 12px', margin: '6px 0', fontWeight: '700', lineHeight: '1.45', minHeight: '2.9em', flexShrink: '0', boxSizing: 'content-box', transition: 'background 0.2s' });
  const paint = (kind: 'ok' | 'bad' | 'info'): void => {
    const col = kind === 'ok' ? OK_COLOR : kind === 'bad' ? BAD_COLOR : BRASS;
    d.style.background = `${css(col)}26`;
    d.style.borderLeft = `5px solid ${css(col)}`;
  };
  paint('info');
  p.body.appendChild(d);
  return {
    el: d,
    set(text: string, kind: 'ok' | 'bad' | 'info' = 'info'): void {
      d.textContent = text;
      paint(kind);
    }
  };
}

/** 길게 누르는 단추(누르는 동안 on(true), 떼면 on(false)) */
export function holdButton(p: ExpPanel, label: string, on: (down: boolean) => void): HTMLButtonElement {
  const b = p.button(label, () => {}, true);
  let isDown = false;
  const down = (e: Event): void => {
    e.preventDefault();
    if (isDown) return;
    isDown = true;
    // 누르는 동안 상태 글이 길어져 단추가 밀려나도 손을 뗀 것으로 치지 않게(포인터를 붙잡아 둔다)
    if (e instanceof PointerEvent) {
      try {
        b.setPointerCapture(e.pointerId);
      } catch {
        /* 붙잡지 못해도 동작은 같다 */
      }
    }
    b.classList.add('is-on');
    on(true);
  };
  const up = (): void => {
    if (!isDown) return;
    isDown = false;
    b.classList.remove('is-on');
    on(false);
  };
  b.addEventListener('pointerdown', down);
  b.addEventListener('pointerup', up);
  b.addEventListener('lostpointercapture', up);
  b.addEventListener('pointerleave', (e) => {
    if (!b.hasPointerCapture(e.pointerId)) up();
  });
  b.addEventListener('pointercancel', up);
  b.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') down(e);
  });
  b.addEventListener('keyup', up);
  b.style.touchAction = 'none';
  return b;
}

/** 작은 제목(창 안 칸 나눔) */
export function subHead(p: ExpPanel, text: string): HTMLElement {
  const h = document.createElement('h3');
  h.textContent = text;
  Object.assign(h.style, { font: `800 14px ${FONT}`, margin: '12px 0 4px', opacity: '0.85' });
  p.body.appendChild(h);
  return h;
}

/** 꼬리표 한 줄(창) */
export function addNote(p: ExpPanel, k: NoteKey | string): HTMLElement {
  const n = noteEl(k);
  const wrap = document.createElement('div');
  wrap.style.margin = '4px 0';
  wrap.appendChild(n);
  p.body.appendChild(wrap);
  return n;
}

export interface ExpSpec {
  title: string;
  line: string;
  desc: string[];
  view: View;
  /** 폰(세로 화면) 전용 시점 — 있으면 fitView 를 거치지 않고 그대로 쓴다 */
  viewPhone?: View;
  /** 조작 칸 짓기(제목 바로 아래) */
  build(x: ExperienceCtx, p: ExpPanel): void;
  /** 여섯 물음 카드(조작 칸·설명 사이) */
  six?: SixSpec;
  sixStart?: SixKey;
  onSix?: (k: SixKey) => void;
  /** 설명 뒤 꼬리표들 */
  notes?: (NoteKey | string)[];
  /** 「더 보기」 한 줄 */
  more?: string;
  update?(dt: number, t: number): void;
  /** 바꾼 것을 모두 되돌린다 */
  exit?(): void;
  orbit?: [number, number];
}

/** 전시대 체험: 창을 제목 → 조작 → 여섯 물음 → 설명 → 꼬리표 → 더 보기 차례로 채운다 */
export class Exp implements Experience {
  private on = false;
  six: SixCardHandle | null = null;
  constructor(private s: ExpSpec) {}
  enter(x: ExperienceCtx): void {
    this.on = true;
    x.panel.title(this.s.title, this.s.line);
    this.s.build(x, x.panel);
    if (this.s.six) this.six = sixCard(x.panel.body, this.s.six, { mode: 'tabs', start: this.s.sixStart, onShow: this.s.onSix, color: MOBILE_COLOR });
    x.panel.text(this.s.desc);
    for (const n of this.s.notes ?? []) addNote(x.panel, n);
    if (this.s.more) x.panel.text(this.s.more, 'mk-exp-note');
    // 창 몸통은 세로 flex 라 글이 길어지면 칸이 줄어들며 아래 칸과 겹친다 — 칸은 줄지 않고 아래로 밀리게
    for (const el of Array.from(x.panel.body.children)) (el as HTMLElement).style.flexShrink = '0';
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    if (asp < 0.7 && this.s.viewPhone) x.focus(this.s.viewPhone);
    else focusFit(x, this.s.view);
    if (this.s.orbit) x.setOrbitLimits(this.s.orbit[0], this.s.orbit[1]);
  }
  update(dt: number, t: number): void {
    if (this.on) this.s.update?.(dt, t);
  }
  exit(): void {
    this.on = false;
    this.six = null;
    this.s.exit?.();
  }
}

// ───────── 사진(표에 있는 것만 — 없으면 아무것도 만들지 않는다) ─────────

/** 전시대 id 에 딸린 사진을 3D 액자로 건다(첫 장만). 가운데 [x, y, z], 앞면 방향 yaw. 표에 없으면 null */
export function hangPhoto(c: Ctx, station: string, pos: [number, number, number], yaw: number, width = 0.9): THREE.Group | null {
  const p = photosFor(COMM_PHOTOS, station)[0];
  const fr = photoFrame('comm', p, { width, bright: c.bright });
  if (!fr) return null;
  fr.position.set(...pos);
  fr.rotation.y = yaw;
  c.kit.root.add(fr);
  return fr;
}

/** 전시대 id 에 딸린 사진을 창 안에 모두 붙인다(표에 없으면 아무것도 붙이지 않음) */
export function panelPhotos(p: ExpPanel, station: string): void {
  for (const ph of photosFor(COMM_PHOTOS, station)) {
    const fig = photoFigure('comm', ph);
    if (fig) p.body.appendChild(fig);
  }
}

/** 받침 없는 전시대 등록(전시물은 따로 지어 둔다) */
export function addStation(c: Ctx, o: { id: string; title: string; pos: [number, number]; exp: Experience; reach?: number; bubbleY?: number; verb?: string }): void {
  c.kit.station({ id: o.id, title: o.title, pos: o.pos, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: o.reach ?? 3.0, bubbleY: o.bubbleY ?? 2.2, experience: o.exp, verb: o.verb });
}

/** 쉬움/보통 고르기 단추(창). onPick(0 = 쉬움, 1 = 보통) */
export function levelChoice(p: ExpPanel, onPick: (lv: 0 | 1) => void, start: 0 | 1 = 0): { set(i: number): void } {
  return p.choices([TEXT.ui.easy, TEXT.ui.normal], (i) => onPick(i === 0 ? 0 : 1), start);
}

/**
 * 시범 보기: 단계 목록을 차례로(각 단계 at 초 뒤에) 부른다. 돌려준 stop 으로 멈춘다. update(dt) 를 매 프레임 불러야 한다.
 */
export class Demo {
  private t = 0;
  private i = 0;
  private steps: { at: number; run: () => void }[] = [];
  running = false;
  start(steps: { at: number; run: () => void }[]): void {
    this.steps = steps.slice().sort((a, b) => a.at - b.at);
    this.t = 0;
    this.i = 0;
    this.running = true;
  }
  stop(): void {
    this.running = false;
  }
  update(dt: number): void {
    if (!this.running) return;
    this.t += dt;
    while (this.i < this.steps.length && this.steps[this.i]!.at <= this.t) this.steps[this.i++]!.run();
    if (this.i >= this.steps.length) this.running = false;
  }
}

/**
 * 체험 중 화면을 눌러 물체 맞히기: 캔버스 클릭(끌기 아님) → 광선 → targets 중 맞은 것.
 * 돌려준 함수를 부르면 듣기를 멈춘다(exit 에서).
 */
export function pickOn(c: Ctx, targets: THREE.Object3D[], onHit: (hit: THREE.Intersection) => void, recursive = false): () => void {
  const el = c.kit.renderer.domElement;
  const ray = new THREE.Raycaster();
  let down: [number, number] | null = null;
  const pd = (e: PointerEvent): void => {
    down = [e.clientX, e.clientY];
  };
  const pu = (e: PointerEvent): void => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return;
    down = null;
    const r = el.getBoundingClientRect();
    const v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v, c.kit.camera);
    const hit = ray.intersectObjects(targets, recursive)[0];
    if (hit) onHit(hit);
  };
  el.addEventListener('pointerdown', pd);
  el.addEventListener('pointerup', pu);
  return () => {
    el.removeEventListener('pointerdown', pd);
    el.removeEventListener('pointerup', pu);
  };
}
