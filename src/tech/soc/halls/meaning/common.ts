// 기술이란 관 공통 도우미 — 주인(index·room·sort/·c/quiz.ts)과 전시대 작업자(a/·b/·c/)가 함께 쓴다(본보기: 제조 박물관 기계와 공장의 관 common.ts).
// 이 파일은 주인 몫이다. 작업자는 고치지 말고, 모자라면 자기 폴더에 만들어 쓴다(필요하면 주인에게 보고).
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 주인이 index.ts 에서 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다. 함께 움직이는 묶음은 rigid() 로 한 메시로 합친다.
//
// 들어 있는 것:
//   색: MN_COLOR(주황 갈색)·MN_2·구역색 A_COLOR(토기 주황)·B_COLOR(남색)·C_COLOR(초록)·과학 SCI(파랑)·기술 TECH(주황)·좋은 영향 GOOD·나쁜 영향 BAD
//   재질 M: 받침(plinth·plinthTop)·빛 띠(glow·glowA~C)·틀(frame)·회벽(plaster)·토기빛(terra)·나무(wood·woodDark·woodLight)·돌(stone)·흙(clay)·구운 흙(pot)·
//           불(fire)·황동(brass)·강철(steel)·무쇠(iron)·종이(paper)·흰 칠(white)·검정(black)·유리(glass)·고무(rubber)·과학(sci)·기술(tech)·좋음(good)·나쁨(bad)·
//           빨강(red)·노랑(yellow)·초록(green)·파랑(blue)·연기(smoke)
//   지을 때: addStatic·roundPlinth·boxPlinth·plinthFor·light(전시 조명)·tag·tagSheet·TagBag·canvasTex·Board(다시 그리는 그림판)·rod·placeRod·disposeTree·rigid·collapseKeep
//   전시대: shellStation(받침 + 이름표 + 설명 카드)·infoExp·Exp·addStation·infoInto·photosInto(창 안 사진 칸)·photoOn(3D 액자)
//   체험 창: ensureCss·el·btn·resultLine·levelRow(쉬움/보통)·cardGrid(카드 고르기 → 칸 누르기)·pickOn·fitView/focusFit·slotView·Marker·Timeline·setHook
//   계산: smooth·clamp01·lerp·ease·rng
// 창 꾸밈 클래스는 「mn-」 로 시작한다(다른 관과 겹치지 않게). CSS 는 MN_CSS 를 ensureCss() 가 한 번 넣는다. 재질 이름은 「mn:」 로 시작한다.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { BRIGHT } from '../../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { sfx } from '../../../../musk/kit/audio';
import { sixCard } from '../../../shared/sixCard';
import { noteEl } from '../../../shared/note';
import { findPhoto, photoFigure, photoFrame, photosFor } from '../../../shared/photo';
import { SOC_PHOTOS } from '../../photos';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { STATIONS, UI, type StationText } from './data';
import { collapseStatics } from '../../../comm/halls/mergePanels';

/** 관 주제색(registry 의 meaning 색과 같다) */
export const MN_COLOR = 0xc8733a;
export const MN_2 = 0xf7e0cc;
/** 구역 색: A 토기 주황 → B 남색(과학과 기술) → C 초록(영향) */
export const A_COLOR = 0xc8733a;
export const B_COLOR = 0x5a6fc8;
export const C_COLOR = 0x3f9a6a;
/** 과학(왜 그럴까) 파랑 · 기술(어떻게 만들까) 주황 */
export const SCI = 0x3f86d0;
export const TECH = 0xe08a2a;
/** 좋은 영향 초록 · 나쁜 영향 붉은 주황 */
export const GOOD = 0x3fa060;
export const BAD = 0xd0623a;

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

const std = (color: number, metalness: number, roughness: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, metalness, roughness });

function shared(P: Palette, bright: boolean) {
  return {
    plinth: P.get('mn:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x201d1a, rough: 0.35 }))),
    plinthTop: P.get('mn:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x16130f, 0.3, 0.25))),
    glow: P.get('mn:glow', () => emissive(MN_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('mn:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('mn:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('mn:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('mn:frame', () => darkMetal({ color: 0x2d2b2a, rough: 0.4 })),
    can: P.get('mn:can', () => darkMetal({ color: 0x161514 })),
    lens: P.get('mn:lens', () => emissive(0xfff4e6, 6)),
    plaster: P.get('mn:plaster', () => std(bright ? 0xf2ebe0 : 0x7d776e, 0.0, 0.95)),
    /** 토기빛(벽 아래 띠·소품) */
    terra: P.get('mn:terra', () => std(bright ? 0xb8683c : 0x6e3e26, 0.0, 0.9)),
    wood: P.get('mn:wood', () => std(0x8a5a32, 0.0, 0.62)),
    woodDark: P.get('mn:woodDark', () => std(0x4e3019, 0.0, 0.6)),
    woodLight: P.get('mn:woodLight', () => std(0xc49a64, 0.0, 0.6)),
    /** 돌·흙·구운 흙 */
    stone: P.get('mn:stone', () => std(0x8d8a84, 0.0, 0.88)),
    clay: P.get('mn:clay', () => std(0x9a7452, 0.0, 0.95)),
    pot: P.get('mn:pot', () => std(0xb5653a, 0.0, 0.8)),
    /** 가마 불(빛나는 주황) */
    fire: P.get('mn:fire', () => emissive(0xff8a2a, bright ? 2.4 : 3.6)),
    brass: P.get('mn:brass', () => std(0xc9a24a, 0.9, 0.3)),
    steel: P.get('mn:steel', () => std(bright ? 0x8a9096 : 0x646a70, 0.85, 0.36)),
    iron: P.get('mn:iron', () => std(bright ? 0x3d4240 : 0x2e3230, 0.65, 0.55)),
    paper: P.get('mn:paper', () => std(0xf3ead6, 0.0, 0.88)),
    white: P.get('mn:white', () => std(0xf1ede6, 0.05, 0.5)),
    black: P.get('mn:black', () => std(0x1b1a19, 0.2, 0.6)),
    glass: P.get('mn:glass', () => new THREE.MeshStandardMaterial({ color: 0xcfe2ee, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.25, depthWrite: false })),
    rubber: P.get('mn:rubber', () => std(0x222222, 0.0, 0.8)),
    sci: P.get('mn:sci', () => std(SCI, 0.15, 0.5)),
    tech: P.get('mn:tech', () => std(TECH, 0.15, 0.5)),
    good: P.get('mn:good', () => std(GOOD, 0.15, 0.5)),
    bad: P.get('mn:bad', () => std(BAD, 0.15, 0.5)),
    red: P.get('mn:red', () => std(0xb4462e, 0.3, 0.5)),
    yellow: P.get('mn:yellow', () => std(0xe8b923, 0.2, 0.5)),
    green: P.get('mn:green', () => std(0x2f7a4a, 0.3, 0.5)),
    blue: P.get('mn:blue', () => std(0x2f5f9a, 0.3, 0.5)),
    smoke: P.get('mn:smoke', () => new THREE.MeshStandardMaterial({ color: 0x6d6a66, roughness: 1, transparent: true, opacity: 0.7, depthWrite: false }))
  };
}

/** 구역마다 자기 정적 묶음을 갖도록 name 을 다르게 준다(예: 'mn:a'). 재질 모음은 함께 쓴다(shareP) */
export function makeCtx(kit: HallKit, name = 'mn:statics', shareP?: Palette): Ctx {
  const P = shareP ?? new Palette();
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

/** 네모 받침(정적 묶음). 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h */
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

/** 자리(slot) 꼴대로 받침을 짓고 윗면 높이를 돌려준다. wall·none 은 받침 없이 0. 받침 윗면 y 는 늘 이 값을 쓴다 */
export function plinthFor(c: Ctx, s: Slot, glow?: THREE.Material): number {
  const r = Math.min(s.r, 2.2);
  if (s.plinth === 'round') {
    const h = 0.8;
    roundPlinth(c, s.pos[0], s.pos[1], Math.min(1.1, r * 0.6), h, true, glow);
    return h;
  }
  if (s.plinth === 'box') {
    const h = 0.8;
    // 네모 받침은 앞(통로) 쪽 깊이가 얕아 손이 닿는다. 회전은 yaw 가 0 또는 π 라 폭·깊이가 그대로다
    boxPlinth(c, s.pos[0], s.pos[1], Math.min(1.3, r * 0.62), Math.min(0.8, r * 0.38), h, true, glow);
    return h;
  }
  return 0;
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). 그림자 조명은 주인만 쓴다 */
export function light(
  c: Ctx,
  from: [number, number, number],
  to: [number, number, number],
  o: { color?: number; intensity?: number; angle?: number; shadow?: boolean } = {}
): THREE.SpotLight {
  const color = o.color ?? 0xfff0dc;
  const angle = o.angle ?? 0.3;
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

type TagItem = { text: string; pos: [number, number, number]; yaw?: number; pitch?: number; color?: number; scale?: number };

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
    g.fillStyle = 'rgba(20,18,18,0.9)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? MN_COLOR);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#f4f2ea';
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
    const geo = new THREE.PlaneGeometry(ww * (it.scale ?? 1), hh * (it.scale ?? 1));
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

/** 이름표 한 줄 */
export function tag(text: string, h: number, color = MN_COLOR): THREE.Mesh {
  return tagSheet([{ text, pos: [0, 0, 0], color }], h);
}

/** 이름표 모으기: 정적 이름표는 구역마다 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number; scale?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'mn:tags'): THREE.Mesh | null {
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

/** 그림판(캔버스로 그리고 다시 그릴 수 있는 판). 앞면 +z, 가운데가 원점. 조명을 받지 않는 재질이라 반사로 글이 옅어지지 않는다 */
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

/** 글 여러 줄 감싸 쓰기(캔버스) — 돌려준 값은 쓴 줄 수 */
export function wrapText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number, maxLines = 6): number {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  lines.slice(0, maxLines).forEach((l, i) => g.fillText(l, x, y + i * lineH));
  return Math.min(lines.length, maxLines);
}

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

/** 막대 메시를 두 점 사이로 다시 놓기(원래 길이 len0) */
export function placeRod(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, len0 = 1): void {
  const d = b.clone().sub(a);
  const len = d.length();
  m.position.copy(a).add(b).multiplyScalar(0.5);
  if (len > 1e-6) m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.scale.set(1, len / len0, 1);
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

// ───────── 체험 카메라 ─────────

export type View = { pos: [number, number, number]; target: [number, number, number] };

/** 체험 카메라 맞춤: 좁은(세로) 화면에서는 더 멀리 두고, 방 밖(벽 뒤)으로 나가면 같은 거리를 지키며 위로 올린다 */
export function fitView(v: View): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.7 : 1.3;
  const [tx, ty, tz] = v.target;
  let px = tx + (v.pos[0] - tx) * k;
  let py = ty + (v.pos[1] - ty) * k;
  let pz = tz + (v.pos[2] - tz) * k;
  const D = Math.hypot(px - tx, py - ty, pz - tz);
  const zMax = ROOM_D / 2 - 0.7;
  const xMax = ROOM_W / 2 - 0.7;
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

export const MN_CSS = `
.mn-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.mn-row .mk-btn{flex:1 1 auto;margin:0}
.mn-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.mn-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.mn-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.mn-res.info{display:block;background:rgba(200,115,58,.12);border:1px solid rgba(200,115,58,.5)}
.mn-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.8}
.mn-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(255,190,80,.14);border:1px solid rgba(255,190,80,.5)}
.mn-tip:empty{display:none}
.mn-cards{display:flex;flex-direction:column;gap:5px;margin:4px 0}
.mn-cards button,.mn-bins button,.mn-chips button{border-radius:9px;border:1px solid rgba(200,115,58,.5);background:rgba(200,115,58,.1);color:inherit;font-weight:800;font-size:13.5px;cursor:pointer;padding:7px 9px;line-height:1.35;text-align:left;position:relative}
.mn-cards button.sel,.mn-chips button.sel{background:rgba(200,115,58,.42);border-color:#e0904a}
.mn-cards button.done{opacity:.5;border-color:rgba(110,210,140,.7);cursor:default}
.mn-cards button.bad,.mn-bins button.bad,.mn-chips button.bad{border-color:#ff6a50;background:rgba(220,70,50,.28);box-shadow:0 0 0 2px rgba(255,106,80,.45)}
.mn-cards button small{display:block;font-size:11.5px;font-weight:700;opacity:.7;margin-top:2px}
.mn-bins{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:5px;margin:4px 0}
.mn-bins button{min-height:54px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;text-align:center}
.mn-bins button small{font-size:11px;font-weight:700;opacity:.72}
.mn-bins button em{font-style:normal;font-size:11.5px;font-weight:900;color:#ffb27a}
.mn-bins button.good{border-color:rgba(110,210,140,.8);background:rgba(60,160,90,.25)}
.mn-bins button.blink,.mn-cards button.blink{animation:mnBlink 1s ease-in-out infinite}
@keyframes mnBlink{0%,100%{box-shadow:0 0 0 0 rgba(255,190,80,0)}50%{box-shadow:0 0 0 4px rgba(255,190,80,.85)}}
.mn-chips{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.mn-chips button{flex:1 1 30%;min-height:38px;text-align:center}
.mn-chips button.used{opacity:.4}
.mk-btn.mn-on{background:#c8733a;color:#fff;border-color:transparent}
.mn-count{margin:4px 0;font-weight:900;font-size:14px}
.mn-rule{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.55;background:rgba(90,111,200,.14);border:1px solid rgba(90,111,200,.5)}
.mn-rule b{display:block;font-size:12.5px;opacity:.8}
.mn-rule .s{color:#7fb6f0;font-weight:900}
.mn-rule .t{color:#f0aa5a;font-weight:900}
.mn-input{width:100%;box-sizing:border-box;margin:4px 0;padding:7px 9px;border-radius:9px;border:1px solid rgba(200,115,58,.5);background:rgba(0,0,0,.15);color:inherit;font-size:14px}
@media (max-width:760px){.mn-cards button{font-size:12.5px;padding:6px 7px}.mn-bins button{min-height:46px;font-size:12px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.socMeaning = '1';
  s.textContent = MN_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export type ResLine = { el: HTMLElement; set(kind: 'ok' | 'bad' | 'info' | '', text: string): void; kind(): string; text(): string };

/** 결과 줄(ok 성공 · bad 실패 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): ResLine {
  const d = el('div', 'mn-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      k = kind;
      d.className = `mn-res ${kind}`;
      d.textContent = text;
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad') sfx('wrong');
    },
    kind: () => k,
    text: () => d.textContent ?? ''
  };
}

/** 쉬움/보통 고르기(ExpPanel.choices) + 설명 한 줄 */
export function levelRow(p: ExpPanel, easyText: string, normalText: string, onPick: (easy: boolean) => void): { set(i: number): void } {
  const help = el('p', 'mk-exp-note', easyText);
  const ch = p.choices(UI.levels, (i) => {
    help.textContent = i === 0 ? easyText : normalText;
    onPick(i === 0);
  });
  p.body.appendChild(help);
  return { set: (i) => ch.set(i) };
}

/** 창 단추 하나(mk-btn) — 부모에 붙여 돌려준다 */
export function btn(parent: HTMLElement, label: string, onClick: () => void, primary = false): HTMLButtonElement {
  const b = el('button', primary ? 'mk-btn mk-btn-primary' : 'mk-btn', label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  parent.appendChild(b);
  return b;
}

/** 단추 한 줄 */
export function row(parent: HTMLElement, items: [string, () => void, boolean?][]): HTMLButtonElement[] {
  const r = el('div', 'mn-row');
  const out = items.map(([label, f, primary]) => btn(r, label, f, !!primary));
  parent.appendChild(r);
  return out;
}

/** 창 안 사진 칸(사진 표에 이 전시대 사진이 있을 때만) */
export function photosInto(parent: HTMLElement, stationId: string): void {
  for (const p of photosFor(SOC_PHOTOS, stationId)) {
    const f = photoFigure('soc', p, p.title);
    if (f) parent.appendChild(f);
  }
}

/** 3D 액자(사진 표에 있을 때만 — 없으면 null). 액자는 사진을 읽은 뒤 비율을 고치므로 statics 에 넣지 말고 kit.root 에 단다 */
export function photoOn(c: Ctx, photoId: string, width: number): THREE.Group | null {
  const p = findPhoto(SOC_PHOTOS, photoId);
  return p ? photoFrame('soc', p, { width, bright: c.bright }) : null;
}

/** 체험 중 화면을 눌러 물체 맞히기: 캔버스 클릭(끌기 아님) → 광선 → targets 중 맞은 것. 돌려준 함수를 부르면 듣기를 멈춘다 */
export function pickOn(c: Ctx, targets: THREE.Object3D[], onHit: (hit: THREE.Intersection, all: THREE.Intersection[]) => void): () => void {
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
    const all = ray.intersectObjects(targets, true);
    if (all[0]) onHit(all[0], all);
  };
  elc.addEventListener('pointerdown', pd);
  elc.addEventListener('pointerup', pu);
  return () => {
    elc.removeEventListener('pointerdown', pd);
    elc.removeEventListener('pointerup', pu);
  };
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

// ───────── 전시대 ─────────

/** 전시대 하나를 지은 결과(구역 index 가 모아 update·dispose 를 부른다) */
export interface Part {
  update?(dt: number, t: number): void;
  dispose?(): void;
}

/** 전시대 짓는 함수의 꼴: slot 자리·반지름 안에 짓고, slot.id 로 전시대 하나만 단다 */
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

/** 조작 칸을 짓는 체험(제목 → build → 설명 → after → 꼬리 글, 카메라 맞춤) */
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
    this.s.exit?.();
  }
}

/** 받침 없는 전시대 등록(전시물·받침은 따로 지어 둔다) */
export function addStation(c: Ctx, o: { id: string; title: string; pos: [number, number]; exp?: Experience; desc?: string[]; reach?: number; bubbleY?: number; verb?: string }): void {
  c.kit.station({ id: o.id, title: o.title, pos: o.pos, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: o.reach ?? 2.8, bubbleY: o.bubbleY ?? 2.2, verb: o.verb, experience: o.exp, desc: o.desc });
}

/** 여섯 물음 카드·함께 알아 둘 것·사진 칸·더 보기를 창에 붙인다(전시대 공통 글 STATIONS 에서) */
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

/** 설명 카드 창(조작 없이 설명·여섯 물음·사진) */
export function infoExp(t: StationText, view: View, color: number, o: { build?: (x: ExperienceCtx, p: ExpPanel) => void; note?: 'simple' | 'size' | 'exp' } = {}): Exp {
  return new Exp({
    title: t.title,
    line: t.line,
    desc: t.desc,
    view,
    orbit: [1.4, 6],
    build: (x, p) => o.build?.(x, p),
    after: (_x, p) => {
      if (o.note) p.body.appendChild(noteEl(o.note));
      infoInto(p, t, color);
    }
  });
}

export const ZONE_GLOW: Record<Slot['zone'], 'glowA' | 'glowB' | 'glowC'> = { A: 'glowA', B: 'glowB', C: 'glowC' };
export const ZONE_COLOR: Record<Slot['zone'], number> = { A: A_COLOR, B: B_COLOR, C: C_COLOR };

/**
 * 껍데기 전시대(아직 체험을 붙이지 않은 전시대의 최소 꼴): slot 꼴 받침 + 받침 위 제목 이름표 + 설명 카드.
 * tags 를 주면 이름표를 거기 모으고(구역이 한 번 flush), 없으면 따로 단다.
 */
export function shellStation(c: Ctx, s: Slot, tags?: TagBag): void {
  const t = STATIONS[s.id];
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const color = ZONE_COLOR[s.zone];
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const tpos: [number, number, number] = [s.pos[0] + fx * 0.02, top + 0.32, s.pos[1] + fz * 0.02];
  if (tags) tags.add(t.title, tpos, { yaw: s.yaw, color });
  else {
    const m = tag(t.title, 0.09, color);
    m.position.set(...tpos);
    m.rotation.y = s.yaw;
    c.kit.root.add(m);
  }
  const exp = infoExp(t, slotView(s, top), color);
  addStation(c, { id: s.id, title: t.title, pos: [s.pos[0] + fx * 0.9, s.pos[1] + fz * 0.9], exp, reach: 2.6, bubbleY: top + 1.2, verb: t.verb ?? UI.look });
}

/** collapseStatics 는 남길 것을 모르므로, 움직이는 직속 자식을 잠시 떼었다 붙인다 */
export function collapseKeep(grp: THREE.Group, keep: THREE.Object3D[]): void {
  const off = keep.filter((o) => o.parent === grp);
  for (const o of off) grp.remove(o);
  collapseStatics(grp);
  for (const o of off) grp.add(o);
}

/**
 * 그리기 호출 줄이기: 함께 움직이는(또는 서 있는) 묶음 안의 무늬 없는 부품들을 재질이 달라도 한 메시로 합친다(collapseStatics).
 * 묶음 자체는 돌거나 옮겨져도 되지만, 그 바로 아래 부품이 따로 움직이거나 숨겨지거나 재질이 바뀌면 안 된다 — 그런 부품은 keep 에 넣는다.
 */
export function rigid(groups: THREE.Object3D[], keep: THREE.Object3D[] = []): void {
  for (const g of groups) {
    const off = keep.filter((o) => o.parent === g);
    for (const o of off) g.remove(o);
    collapseStatics(g);
    for (const o of off) g.add(o);
  }
}

/** 고장·실패 자리를 짚는 붉은 고리(깊이 검사 없이 늘 보임, 깜박임). parent 좌표계의 pos 에 놓는다 */
export class Marker {
  readonly mesh: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  constructor(r = 0.08) {
    this.mat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.9, depthTest: false });
    this.mesh = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.16, 8, 28), this.mat);
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    this.mesh.name = 'mn:marker';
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
    const k = 1 + 0.18 * Math.sin(t * 7);
    this.mesh.scale.setScalar(k);
    this.mat.opacity = 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(t * 7));
  }
}

/** 검증용 체험 훅(개발 중에만): ★ 는 window.__socMeaning, 전시대는 window.__mnA·__mnB·__mnC */
export function setHook(name: string, h: unknown | null): void {
  if (!import.meta.env.DEV) return;
  const w = window as unknown as Record<string, unknown>;
  if (h) w[name] = h;
  else if (w[name]) delete w[name];
}
