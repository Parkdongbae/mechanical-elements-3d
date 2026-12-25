// 기술과 사회의 관 공통 도우미 — 주인(index·room·chain/·d/quiz)과 구역 작업자(a/·b/·c/·d/)가 함께 쓴다(제조 기계와 공장의 관 common.ts 를 본뜸).
// 이 파일은 주인 몫이다. 구역 작업자는 고치지 말고, 모자라면 자기 폴더에 만들어 쓴다(필요하면 주인에게 보고).
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 주인이 index.ts 에서 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다. 같은 꼴이 여럿이면 InstancedMesh 나 합친 메시로 한 번에 그린다.
//
// 들어 있는 것:
//   색: CG_COLOR(청록)·CG_2·구역색 A_COLOR(흙)·B_COLOR(벽돌)·C_COLOR(전등 호박)·D_COLOR(정보 파랑)·FIRE(불빛)·PAPER_C(종이)·GRAIN(곡식)
//   재질 M: 받침(plinth·plinthTop)·빛 띠(glow·glowA~D)·틀(frame)·흙(earth·clay)·돌(stone·stoneDark)·초가(thatch)·벽돌(brick)·나무(wood·woodDark·woodLight)·
//           무쇠(iron·ironDark)·강철(steel·steelDark)·황동(brass)·구리(copper)·가죽 벨트(leather)·고무(rubber)·칠(red·yellow·green·blue·paint·white)·
//           종이(paper)·먹(ink)·유리(glass)·물(water)·곡식(grain)·불(fire, 빛남)·전구 빛(bulb)·화면(screen)·플라스틱(plastic)
//   지을 때: addStatic·roundPlinth·boxPlinth·plinthFor·light·tag·tagSheet·TagBag·canvasTex·Board·rod·placeRod·disposeTree·collapseKeep·rigid·
//           frame(받침 + 모형 묶음 + 이름표 + 조명)·world·frontView·box·cyl·gear(맞물리는 톱니)·flatBelt(넓은 면이 풀리 테를 감싸는 납작 벨트)·photoWall(3D 사진 액자)
//   전시대: shellStation·infoExp·Exp·addStation·infoInto·photosInto
//   체험 창: ensureCss·el·btn·row·resultLine·levelRow·orderGame(카드 순서 잇기)·pickOn·fitView/focusFit/slotView·Marker·Timeline·setHook
//   계산: smooth·clamp01·lerp·ease·rng
// 재질 이름은 「cg:」, 창 꾸밈 클래스는 「cg-」 로 시작한다. CSS 는 CG_CSS 를 ensureCss() 가 한 번 넣는다(tech.css 는 건드리지 않는다).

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
import { photoFigure, photosFor, photoCredit, photoUrl, licenseOk, type PhotoInfo } from '../../../shared/photo';
import { SOC_PHOTOS } from '../../photos';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { STATIONS, UI, type StationText, type Card } from './data';
import { collapseStatics } from '../../../comm/halls/mergePanels';

/** 관 주제색: 청록 + 옅은 청록(registry 의 change 색과 같다) */
export const CG_COLOR = 0x2a8a76;
export const CG_2 = 0xd3efe7;
/** 구역 색: A 흙 → B 벽돌 → C 전등 호박 → D 정보 파랑 */
export const A_COLOR = 0xb7793f;
export const B_COLOR = 0xa8553a;
export const C_COLOR = 0xd9a520;
export const D_COLOR = 0x3d7fd0;
export const FIRE = 0xff8a2a;
export const PAPER_C = 0xf1e6cc;
export const GRAIN = 0xe0c060;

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
  /** 사진 출처 글 모음(작은 글씨, 관이 끝에서 한 판으로 — photoWall 이 쓴다) */
  credits: TagBag;
}

const std = (color: number, metalness: number, roughness: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, metalness, roughness });

function shared(P: Palette, bright: boolean) {
  return {
    plinth: P.get('cg:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1d2120, rough: 0.35 }))),
    plinthTop: P.get('cg:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x131614, 0.3, 0.25))),
    glow: P.get('cg:glow', () => emissive(CG_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('cg:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('cg:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('cg:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    glowD: P.get('cg:glowD', () => emissive(D_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('cg:frame', () => darkMetal({ color: 0x2b2d2c, rough: 0.4 })),
    can: P.get('cg:can', () => darkMetal({ color: 0x161514 })),
    lens: P.get('cg:lens', () => emissive(0xfff4e6, 6)),
    /** 흙·찰흙(토기) */
    earth: P.get('cg:earth', () => std(bright ? 0x9c7550 : 0x6e5238, 0.0, 0.95)),
    clay: P.get('cg:clay', () => std(0xa8683e, 0.0, 0.85)),
    /** 돌 */
    stone: P.get('cg:stone', () => std(0x8a8478, 0.0, 0.9)),
    stoneDark: P.get('cg:stoneDark', () => std(0x55524c, 0.0, 0.9)),
    /** 초가·풀 지붕 */
    thatch: P.get('cg:thatch', () => std(0xb89a5a, 0.0, 0.95)),
    brick: P.get('cg:brick', () => std(bright ? 0xa8573c : 0x6e3a2a, 0.0, 0.92)),
    wood: P.get('cg:wood', () => std(0x8a5a32, 0.0, 0.62)),
    woodDark: P.get('cg:woodDark', () => std(0x4e3019, 0.0, 0.6)),
    woodLight: P.get('cg:woodLight', () => std(0xc49a64, 0.0, 0.6)),
    iron: P.get('cg:iron', () => std(bright ? 0x3d4240 : 0x2e3230, 0.65, 0.55)),
    ironDark: P.get('cg:ironDark', () => std(0x1e2120, 0.6, 0.6)),
    steel: P.get('cg:steel', () => std(bright ? 0x8a9096 : 0x646a70, 0.85, 0.36)),
    steelDark: P.get('cg:steelDark', () => std(0x2b2d30, 0.75, 0.5)),
    brass: P.get('cg:brass', () => std(0xc9a24a, 0.9, 0.3)),
    copper: P.get('cg:copper', () => std(0xc87a45, 0.85, 0.35)),
    /** 가죽 벨트 */
    leather: P.get('cg:leather', () => std(0x6a3f22, 0.0, 0.7)),
    rubber: P.get('cg:rubber', () => std(0x222222, 0.0, 0.8)),
    red: P.get('cg:red', () => std(0xb4462e, 0.3, 0.5)),
    yellow: P.get('cg:yellow', () => std(0xe8b923, 0.2, 0.5)),
    green: P.get('cg:green', () => std(0x2f7a4a, 0.3, 0.5)),
    blue: P.get('cg:blue', () => std(0x2f5f9a, 0.35, 0.45)),
    paint: P.get('cg:paint', () => std(bright ? 0x5f7a6a : 0x4a5f53, 0.3, 0.55)),
    white: P.get('cg:white', () => std(0xf1ede6, 0.05, 0.5)),
    plastic: P.get('cg:plastic', () => std(0xd8dde2, 0.1, 0.4)),
    paper: P.get('cg:paper', () => std(PAPER_C, 0.0, 0.85)),
    ink: P.get('cg:ink', () => std(0x1a1816, 0.1, 0.4)),
    glass: P.get('cg:glass', () => new THREE.MeshStandardMaterial({ color: 0xcfe2ee, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.25, depthWrite: false })),
    water: P.get('cg:water', () => new THREE.MeshStandardMaterial({ color: 0x4f9ad8, metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.8, emissive: 0x153a5a, emissiveIntensity: bright ? 0.2 : 0.5 })),
    grain: P.get('cg:grain', () => std(GRAIN, 0.0, 0.8)),
    leaf: P.get('cg:leaf', () => std(0x5f8a3a, 0.0, 0.8)),
    /** 불꽃(빛나는 주황) */
    fire: P.get('cg:fire', () => emissive(FIRE, bright ? 2.2 : 3.4)),
    /** 전구 빛(빛나는 노랑) */
    bulb: P.get('cg:bulb', () => emissive(0xffd27a, bright ? 2.4 : 3.6)),
    /** 꺼진 화면 */
    screen: P.get('cg:screen', () => std(0x0e1a22, 0.3, 0.3))
  };
}

/** 구역마다 자기 정적 묶음을 갖도록 name 을 다르게 준다(예: 'cg:b'). 재질 모음(shareP)을 함께 쓰면 끝에서 한 번에 합친다 */
export function makeCtx(kit: HallKit, name = 'cg:statics', shareP?: Palette, credits?: TagBag): Ctx {
  const P = shareP ?? new Palette();
  const statics = new THREE.Group();
  statics.name = name;
  kit.root.add(statics);
  return { kit, P, statics, bright: kit.bright, M: shared(P, kit.bright), credits: credits ?? new TagBag(0.042) };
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
  const top = new THREE.Mesh(new THREE.CircleGeometry(r - e - 0.01, 40), c.M.plinthTop);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, h + 0.003, z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.06, 0.016, 6, 56), glow ?? c.M.glow);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.05, z);
  c.statics.add(body, top, ring);
  if (collide) c.kit.collider.addCircle(x, z, r + 0.12);
}

/** 네모 받침(정적 묶음). 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h. 받침 둘레 아래에 구역색 빛 띠 */
export function boxPlinth(c: Ctx, x: number, z: number, hw: number, hd: number, h: number, collide = true, glow?: THREE.Material): void {
  const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, h - 0.1, hd * 2), c.M.plinth);
  body.position.set(x, 0.08 + (h - 0.1) / 2, z);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 0.1, 0.08, hd * 2 - 0.1), c.M.frame);
  foot.position.set(x, 0.04, z);
  const top = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.02, 0.03, hd * 2 + 0.02), c.M.plinthTop);
  top.position.set(x, h - 0.015, z);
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

/** 받침 크기(slot 꼴): box 는 반 너비·반 깊이, round 는 반지름. 작업자가 받침 위 모형 크기를 맞출 때 쓴다 */
export function plinthSize(s: Slot): { hw: number; hd: number; h: number } {
  const r = Math.min(s.r, 2.2);
  if (s.plinth === 'round') {
    const rr = Math.min(1.1, r * 0.6);
    return { hw: rr, hd: rr, h: 0.75 };
  }
  if (s.plinth === 'box') return { hw: Math.min(1.3, r * 0.62), hd: Math.min(0.8, r * 0.4), h: 0.8 };
  return { hw: 0, hd: 0, h: 0 };
}

/** 자리(slot) 꼴대로 받침을 짓고 윗면 높이를 돌려준다. wall 은 받침 없이 0. 전시대 윗면 y 는 이 값을 쓴다 */
export function plinthFor(c: Ctx, s: Slot, glow?: THREE.Material): number {
  const p = plinthSize(s);
  if (s.plinth === 'round') {
    roundPlinth(c, s.pos[0], s.pos[1], p.hw, p.h, true, glow);
    return p.h;
  }
  if (s.plinth === 'box') {
    // 받침은 slot.yaw 와 상관없이 x 로 길다(북·남 줄 모두 통로와 나란함)
    boxPlinth(c, s.pos[0], s.pos[1], p.hw, p.hd, p.h, true, glow);
    return p.h;
  }
  return 0;
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). 그림자는 주인만 쓴다 */
export function light(c: Ctx, from: [number, number, number], to: [number, number, number], o: { color?: number; intensity?: number; angle?: number; shadow?: boolean } = {}): THREE.SpotLight {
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
    s.shadow.camera.far = 24;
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
export const ease = (v: number, to: number, dt: number, k = 4): number => v + (to - v) * (1 - Math.exp(-k * dt));

/** 결정적 난수 */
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
    g.fillStyle = 'rgba(18,22,21,0.92)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? CG_COLOR);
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
export function tag(text: string, h: number, color = CG_COLOR): THREE.Mesh {
  return tagSheet([{ text, pos: [0, 0, 0], color }], h);
}

/** 이름표 모으기: 정적 이름표는 구역마다 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'cg:tags'): THREE.Mesh | null {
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

/** 그림판(캔버스로 그리고 다시 그릴 수 있는 판). 앞면 +z. 조명을 받지 않는 재질이라 조명 반사로 글이 옅어지지 않는다 */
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

/** 막대(가운데 [x,y,z], 크기 [w,h,d]) */
export function box(mat: THREE.Material, size: [number, number, number], pos: [number, number, number]): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  m.position.set(...pos);
  return m;
}

/** 원기둥(축 방향 'x'|'y'|'z') */
export function cyl(mat: THREE.Material, r: number, len: number, pos: [number, number, number], axis: 'x' | 'y' | 'z' = 'y', seg = 14): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, r, len, seg);
  if (axis === 'x') geo.rotateZ(Math.PI / 2);
  else if (axis === 'z') geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  return m;
}

/**
 * 톱니바퀴(축 = z, 앞뒤 두께 w). 맞물린 두 톱니는 서로 반대로 돌린다: 작은 쪽 각속도 = −큰 쪽 × (큰 잇수 / 작은 잇수).
 * 맞물리는 자리: 두 가운데 사이 = r1 + r2 − 이 높이(r × 0.16 쯤), 한쪽을 반 이만큼 돌려 이와 홈이 엇갈리게 둔다.
 */
export function gear(r: number, teeth: number, w: number, mat: THREE.Material): THREE.Mesh {
  const sh = new THREE.Shape();
  const n = teeth * 2;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = i % 2 ? r : r * 0.84;
    const a0 = a - Math.PI / n / 2;
    const a1 = a + Math.PI / n / 2;
    if (i === 0) sh.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    else sh.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    sh.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, r * 0.18, 0, Math.PI * 2, true);
  sh.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 4 });
  geo.translate(0, 0, -w / 2);
  return new THREE.Mesh(geo, mat);
}

/** 벨트 무늬(가로 줄) — 벨트 메시의 map.offset.x 를 흘리면 벨트가 도는 것이 보인다 */
export function beltTexture(): THREE.CanvasTexture {
  const t = canvasTex(64, 16, (g) => {
    g.fillStyle = '#6a3f22';
    g.fillRect(0, 0, 64, 16);
    g.fillStyle = '#3e2412';
    for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 5, 16);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/**
 * 납작 벨트 꼴(풀리 두 개, 두 축 모두 z 방향, 평면 x-y). 벨트의 넓은 면(폭 width, z 방향)이 풀리 테를 감싼다(두께 thick 은 반지름 쪽).
 * a·b = 풀리 가운데 [x, y], ra·rb = 풀리 반지름(테 바깥). uv 의 u 는 벨트 길이(m) — 벨트 무늬 텍스처의 offset.x 를 흘려 돌게 한다.
 */
export function flatBelt(a: [number, number], ra: number, b: [number, number], rb: number, width: number, thick = 0.008, seg = 24): THREE.BufferGeometry {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const beta = Math.asin(Math.max(-0.99, Math.min(0.99, (ra - rb) / L)));
  const th1 = ang + Math.PI / 2 + beta;
  const pts: { x: number; y: number; nx: number; ny: number }[] = [];
  const spanA = Math.PI - 2 * beta;
  for (let i = 0; i <= seg; i++) {
    const t = th1 + (spanA * i) / seg;
    pts.push({ x: a[0] + Math.cos(t) * ra, y: a[1] + Math.sin(t) * ra, nx: Math.cos(t), ny: Math.sin(t) });
  }
  const th2 = ang - Math.PI / 2 - beta;
  const spanB = Math.PI + 2 * beta;
  for (let i = 0; i <= seg; i++) {
    const t = th2 + (spanB * i) / seg;
    pts.push({ x: b[0] + Math.cos(t) * rb, y: b[1] + Math.sin(t) * rb, nx: Math.cos(t), ny: Math.sin(t) });
  }
  const n = pts.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let len = 0;
  const hw = width / 2;
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n]!;
    if (i > 0) {
      const q = pts[i - 1]!;
      len += Math.hypot(p.x - q.x, p.y - q.y);
    }
    const ox = p.x + p.nx * thick;
    const oy = p.y + p.ny * thick;
    // 바깥 면 두 점 + 안쪽 면 두 점
    pos.push(ox, oy, -hw, ox, oy, hw, p.x, p.y, -hw, p.x, p.y, hw);
    uv.push(len, 0, len, 1, len, 0, len, 1);
  }
  for (let i = 0; i < n; i++) {
    const a0 = i * 4;
    const b0 = (i + 1) * 4;
    // 바깥(법선 밖으로)
    idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
    // 안쪽(법선 안으로)
    idx.push(a0 + 2, a0 + 3, b0 + 2, a0 + 3, b0 + 3, b0 + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ───────── 체험 카메라 ─────────

type View = { pos: [number, number, number]; target: [number, number, number] };

/** 체험 카메라 맞춤: 좁은(세로) 화면에서는 더 멀리, 방 밖으로 나가면 같은 거리를 지키며 위로 올린다 */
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
    py = Math.min(py, 6.2);
  }
  return { pos: [px, py, pz], target: v.target };
}

export function focusFit(x: { focus(view: View, dur?: number): void }, v: View, dur?: number): void {
  x.focus(fitView(v), dur);
}

/** 전시물 앞(통로 쪽)에서 내려다보는 시점 */
export function slotView(s: Slot, top: number, dist = 2.6, h = 1.5): View {
  const [x, z] = s.pos;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  return { pos: [x + fx * dist, top + h, z + fz * dist], target: [x, top + 0.35, z] };
}

// ───────── 체험 창 도우미(DOM) ─────────

export const CG_CSS = `
.cg-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.cg-row .mk-btn{flex:1 1 auto;margin:0}
.cg-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.cg-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.cg-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.cg-res.info{display:block;background:rgba(42,138,118,.14);border:1px solid rgba(42,138,118,.55)}
.cg-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.8}
.cg-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(42,138,118,.12);border:1px solid rgba(42,138,118,.45)}
.cg-tip:empty{display:none}
.cg-count{margin:4px 0;font-weight:900;font-size:14px}
.mk-btn.cg-on{background:#2a8a76;color:#fff;border-color:transparent}
.cg-blink{animation:cgBlink 1s ease-in-out infinite}
@keyframes cgBlink{0%,100%{box-shadow:0 0 0 0 rgba(80,220,190,0)}50%{box-shadow:0 0 0 4px rgba(80,220,190,.85)}}
.cg-slots{display:flex;flex-wrap:wrap;gap:4px;align-items:stretch;margin:6px 0}
.cg-slot{flex:1 1 92px;min-height:54px;border-radius:9px;border:1px dashed rgba(42,138,118,.6);padding:5px 6px;font-size:12.5px;font-weight:800;line-height:1.3;display:flex;flex-direction:column;justify-content:center;position:relative;background:rgba(42,138,118,.05)}
.cg-slot small{font-size:11px;font-weight:700;opacity:.7}
.cg-slot b{position:absolute;right:5px;top:3px;font-size:12px;opacity:.75}
.cg-slot.fill{border-style:solid;background:rgba(60,160,90,.2);border-color:rgba(110,210,140,.75)}
.cg-slot.bad{border-color:#ff6a50;background:rgba(220,70,50,.25);box-shadow:0 0 0 2px rgba(255,106,80,.5)}
.cg-slot.next{border-style:solid;border-color:#2a8a76}
.cg-arrow{align-self:center;font-weight:900;opacity:.6}
.cg-cards{display:flex;flex-direction:column;gap:5px;margin:6px 0}
.cg-cards button{text-align:left;border-radius:9px;border:1px solid rgba(42,138,118,.5);background:rgba(42,138,118,.1);color:inherit;font-size:13px;font-weight:800;padding:7px 30px 7px 9px;cursor:pointer;line-height:1.3;min-height:36px;position:relative}
.cg-cards button small{display:block;font-size:11.5px;font-weight:700;opacity:.75}
.cg-cards button b{position:absolute;right:8px;top:50%;transform:translateY(-50%);font-size:14px;opacity:.8}
.cg-cards button.used{opacity:.35;cursor:default}
.cg-cards button.sel{border-color:#2a8a76;background:rgba(42,138,118,.38)}
.cg-grid2{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:4px 0}
.cg-grid2 .mk-btn{margin:0;min-height:40px}
.cg-grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin:4px 0}
.cg-grid3 .mk-btn{margin:0;min-height:40px}
.cg-pick{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.cg-pick button{flex:1 1 22%;min-height:38px;border-radius:9px;border:1px solid rgba(42,138,118,.5);background:rgba(42,138,118,.1);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:5px 6px;line-height:1.25}
.cg-pick button.sel{background:rgba(42,138,118,.45);border-color:#2a8a76}
.cg-pick button.used{opacity:.4}
.cg-pick button.good{border-color:rgba(110,210,140,.8);background:rgba(60,160,90,.25)}
.cg-pick button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3)}
.cg-in{width:100%;box-sizing:border-box;border-radius:8px;border:1px solid rgba(42,138,118,.5);background:rgba(0,0,0,.15);color:inherit;font:inherit;font-size:13.5px;padding:7px 9px;margin:4px 0}
@media (max-width:760px){.cg-cards button{font-size:12px;min-height:32px}.cg-slot{flex-basis:76px;min-height:46px;font-size:11.5px}.cg-grid2 .mk-btn,.cg-grid3 .mk-btn{min-height:36px;font-size:12.5px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.change = '1';
  s.textContent = CG_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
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
  const r = el('div', 'cg-row');
  const out = items.map(([label, f, primary]) => btn(r, label, f, !!primary));
  parent.appendChild(r);
  return out;
}

export type ResLine = { el: HTMLElement; set(kind: 'ok' | 'bad' | 'info' | '', text: string): void; kind(): string };

/** 결과 줄(ok 성공 · bad 실패 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): ResLine {
  const d = el('div', 'cg-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      k = kind;
      d.className = `cg-res ${kind}`;
      d.textContent = text;
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad') sfx('wrong');
    },
    kind: () => k
  };
}

/** 쉬움/보통 고르기 + 설명 한 줄 */
export function levelRow(p: ExpPanel, easyText: string, normalText: string, onPick: (easy: boolean) => void): { set(i: number): void } {
  const help = el('p', 'mk-exp-note', easyText);
  const ctl = p.choices(UI.levels, (i) => {
    help.textContent = i === 0 ? easyText : normalText;
    onPick(i === 0);
  });
  p.body.appendChild(help);
  return ctl;
}

/** 카드 순서 맞추기에서 쉬움 단계에 보이는 고리 모양(칸과 카드가 같은 모양이면 걸린다) */
const SHAPES = ['●', '▲', '■', '◆', '★', '♥', '♣', '♠', '✚'];

export interface OrderSpec {
  /** 카드들(상자에 보이는 차례는 섞어서 보인다) */
  cards: Card[];
  /** 바른 차례(key) */
  answer: string[];
  /** 쉬움(고리 모양이 보임) */
  easy: boolean;
  /** 카드에 연도를 보일지 */
  showYear: boolean;
  /** 칸 slot 에 key 를 놓으려다 틀렸을 때 까닭(없으면 UI.orderWrong) */
  why?: (key: string, slot: number, placed: string[]) => string;
  onPlace?: (key: string, slot: number) => void;
  onFail?: (key: string, slot: number, reason: string) => void;
  onDone?: () => void;
  /** 섞는 씨앗 */
  seed?: number;
}

export interface OrderGame {
  el: HTMLElement;
  /** 카드 하나를 다음 칸에 놓아 본다(맞으면 true) */
  place(key: string): boolean;
  placed(): string[];
  done(): boolean;
  reset(o?: { easy?: boolean; showYear?: boolean }): void;
}

/**
 * 카드 순서 잇기(창 안): 위에는 칸 줄(→ 로 이어짐), 아래는 카드 상자. 카드를 누르면 다음 빈 칸에 놓아 본다.
 * 맞으면 고리가 걸려 칸이 채워지고, 틀리면 칸이 붉게 깜박이고 카드는 상자로 돌아온다(onFail 로 까닭).
 * 쉬움: 칸과 카드에 같은 고리 모양(●▲■…)이 보인다. 보통: 모양이 없다.
 */
export function orderGame(parent: HTMLElement, spec: OrderSpec): OrderGame {
  const wrap = el('div');
  const slotsEl = el('div', 'cg-slots');
  const cardsEl = el('div', 'cg-cards');
  wrap.append(slotsEl, cardsEl);
  parent.appendChild(wrap);
  let easy = spec.easy;
  let showYear = spec.showYear;
  let placed: string[] = [];
  const r = rng(spec.seed ?? 7);
  const order = spec.cards.map((c) => c.key);
  // 바른 차례와 겹치지 않게 섞는다
  for (let tries = 0; tries < 20; tries++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    if (order.length < 2 || order.some((k, i) => k !== spec.answer[i])) break;
  }
  const byKey = new Map(spec.cards.map((c) => [c.key, c]));
  const slotEls: HTMLElement[] = [];
  const cardBtns = new Map<string, HTMLButtonElement>();
  const shapeOf = (key: string): string => {
    const i = spec.answer.indexOf(key);
    return i < 0 ? '' : SHAPES[i % SHAPES.length]!;
  };
  const paint = (): void => {
    slotEls.forEach((s, i) => {
      const k = placed[i];
      const c = k ? byKey.get(k) : undefined;
      s.className = 'cg-slot' + (c ? ' fill' : i === placed.length ? ' next' : '');
      s.textContent = '';
      if (c) {
        if (showYear && c.year) s.appendChild(el('small', '', c.year));
        s.appendChild(el('span', '', c.text));
      } else s.appendChild(el('small', '', `${i + 1}`));
      if (easy) s.appendChild(el('b', '', SHAPES[i % SHAPES.length]!));
    });
    for (const [k, b] of cardBtns) {
      const c = byKey.get(k)!;
      b.textContent = '';
      if (showYear && c.year) b.appendChild(el('small', '', c.year));
      b.appendChild(el('span', '', c.text));
      const sh = shapeOf(k);
      if (easy && sh) b.appendChild(el('b', '', sh));
      b.classList.toggle('used', placed.includes(k));
      b.disabled = placed.includes(k);
    }
  };
  const build = (): void => {
    slotsEl.textContent = '';
    slotEls.length = 0;
    spec.answer.forEach((_, i) => {
      if (i > 0) slotsEl.appendChild(el('span', 'cg-arrow', '→'));
      const s = el('div', 'cg-slot');
      slotsEl.appendChild(s);
      slotEls.push(s);
    });
    cardsEl.textContent = '';
    cardBtns.clear();
    for (const k of order) {
      const b = el('button');
      b.type = 'button';
      b.dataset.key = k;
      b.addEventListener('click', () => api.place(k));
      cardsEl.appendChild(b);
      cardBtns.set(k, b);
    }
    paint();
  };
  const api: OrderGame = {
    el: wrap,
    place(key) {
      if (placed.length >= spec.answer.length || placed.includes(key)) return false;
      const slot = placed.length;
      if (spec.answer[slot] === key) {
        placed.push(key);
        paint();
        spec.onPlace?.(key, slot);
        if (placed.length === spec.answer.length) spec.onDone?.();
        return true;
      }
      const reason = spec.why?.(key, slot, [...placed]) ?? UI.orderWrong;
      const s = slotEls[slot];
      if (s) {
        s.classList.add('bad');
        setTimeout(() => s.classList.remove('bad'), 900);
      }
      spec.onFail?.(key, slot, reason);
      return false;
    },
    placed: () => [...placed],
    done: () => placed.length === spec.answer.length,
    reset(o) {
      if (o?.easy !== undefined) easy = o.easy;
      if (o?.showYear !== undefined) showYear = o.showYear;
      placed = [];
      paint();
    }
  };
  build();
  return api;
}

/** 창 안 사진 칸(사진 표에 이 전시대 사진이 있을 때만) */
export function photosInto(parent: HTMLElement, stationId: string): void {
  for (const p of photosFor(SOC_PHOTOS, stationId)) {
    const f = photoFigure('soc', p, p.title);
    if (f) parent.appendChild(f);
  }
}

/** 이 전시대의 사진들(사진 표) */
export function stationPhotos(stationId: string): PhotoInfo[] {
  return photosFor(SOC_PHOTOS, stationId).filter((p) => licenseOk(p.license));
}

/**
 * 3D 사진 액자(그리기 호출을 아끼는 꼴 — 공용 photoFrame 과 같은 모양: 테 + 바탕 + 사진 + 아래 「사진: 저작자, 라이선스」).
 * 테·바탕은 정적 묶음(cg:frame·plinthTop 재질로 합쳐짐), 사진은 판 하나(그리기 호출 1), 출처 글은 tags(구역 이름표 한 판)에 넣는다.
 * pos = 액자 가운데, yaw = 앞면이 보는 방향(0 = +z). 사진이 없으면 null.
 */
export function photoWall(c: Ctx, p: PhotoInfo | undefined, pos: [number, number, number], yaw: number, width = 0.8): THREE.Mesh | null {
  if (!p || !licenseOk(p.license)) return null;
  const aspect = p.w && p.h ? p.w / p.h : 4 / 3;
  const W = width;
  const H = W / aspect;
  const bd = Math.max(0.03, W * 0.045);
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const back = new THREE.Mesh(new THREE.BoxGeometry(W + bd * 2, H + bd * 2, 0.04), c.M.frame);
  back.position.set(...pos);
  back.rotation.y = yaw;
  c.statics.add(back);
  const picM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(c.bright ? 0.92 : 0.8), toneMapped: false });
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(W, H), picM);
  pic.position.set(pos[0] + fx * 0.022, pos[1], pos[2] + fz * 0.022);
  pic.rotation.y = yaw;
  pic.name = `cg:photo:${p.id}`;
  pic.visible = false;
  c.kit.root.add(pic);
  new THREE.TextureLoader().load(
    photoUrl('soc', p),
    (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      picM.map = t;
      picM.needsUpdate = true;
      pic.visible = true;
    },
    undefined,
    () => (pic.visible = false)
  );
  // 출처 글(액자 바로 아래 가운데). tags 의 글 높이가 크면 액자 아래로 조금 더 내린다
  const ch = 0.045;
  c.credits.add(photoCredit(p), [pos[0] + fx * 0.025, pos[1] - H / 2 - bd - ch * 0.9, pos[2] + fz * 0.025], { yaw, color: 0x8a8a8a });
  return pic;
}

/**
 * 체험 중 화면을 눌러 물체 맞히기: 캔버스 클릭(끌기 아님) → 광선 → targets 중 맞은 것. 돌려준 함수를 부르면 듣기를 멈춘다(exit 에서).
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

/** 전시대 짓는 함수의 꼴(README 「구역 껍데기 약속」) */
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
  note?: string;
  view: View;
  build(x: ExperienceCtx, p: ExpPanel): void;
  update?(dt: number, t: number): void;
  after?(x: ExperienceCtx, p: ExpPanel): void;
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

/** 받침 없는 전시대 등록 */
export function addStation(c: Ctx, o: { id: string; title: string; pos: [number, number]; exp?: Experience; desc?: string[]; reach?: number; bubbleY?: number; verb?: string }): void {
  c.kit.station({ id: o.id, title: o.title, pos: o.pos, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: o.reach ?? 2.8, bubbleY: o.bubbleY ?? 2.2, verb: o.verb, experience: o.exp, desc: o.desc });
}

/** 여섯 물음 카드·함께 알아 둘 것·사진 칸·더 보기를 창에 붙인다 */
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

export const ZONE_GLOW: Record<Slot['zone'], 'glowA' | 'glowB' | 'glowC' | 'glowD'> = { A: 'glowA', B: 'glowB', C: 'glowC', D: 'glowD' };
export const ZONE_COLOR: Record<Slot['zone'], number> = { A: A_COLOR, B: B_COLOR, C: C_COLOR, D: D_COLOR };

/** 껍데기 전시대(아직 체험을 붙이지 않은 전시대의 최소 꼴): 받침 + 제목 이름표 + 설명 카드 */
export function shellStation(c: Ctx, s: Slot, tags: TagBag): void {
  const t = STATIONS[s.id];
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const color = ZONE_COLOR[s.zone];
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  tags.add(t.title, [s.pos[0] + fx * 0.02, top + 0.32, s.pos[1] + fz * 0.02], { yaw: s.yaw, color });
  if (t.part) tags.add(t.part, [s.pos[0] + fx * 0.02, top + 0.15, s.pos[1] + fz * 0.02], { yaw: s.yaw, color });
  const exp = infoExp(t, slotView(s, top), color);
  addStation(c, { id: s.id, title: t.title, pos: [s.pos[0] + fx * 0.9, s.pos[1] + fz * 0.9], exp, reach: 2.6, bubbleY: top + 1.2, verb: t.verb ?? UI.look });
}

/** 움직이는 직속 자식을 잠시 떼었다 붙이며 묶음 안 정적 부품을 재질별로 합친다 */
export function collapseKeep(grp: THREE.Group, keep: THREE.Object3D[]): void {
  const off = keep.filter((o) => o.parent === grp);
  for (const o of off) grp.remove(o);
  collapseStatics(grp);
  for (const o of off) grp.add(o);
}

/** 함께 움직이는(또는 서 있는) 묶음 안 무늬 없는 부품들을 한 메시로 합친다(keep 은 따로 움직이는 부품) */
export function rigid(groups: THREE.Object3D[], keep: THREE.Object3D[] = []): void {
  for (const g of groups) {
    const off = keep.filter((o) => o.parent === g);
    for (const o of off) g.remove(o);
    collapseStatics(g);
    for (const o of off) g.add(o);
  }
}

/** 받침 + 모형 묶음 + 제목 이름표 + 전시 조명 */
export interface Frame {
  /** 받침 윗면 높이(plinthFor 가 돌려준 값) */
  top: number;
  /** 앞(통로) 방향 */
  fx: number;
  fz: number;
  /** 모형 묶음(받침 윗면 가운데, 앞 +z — slot.yaw 로 돌려 둠) */
  g: THREE.Group;
}

export function frame(c: Ctx, s: Slot, tags: TagBag, title: string, part?: string, tagY = 1.3): Frame {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const color = ZONE_COLOR[s.zone];
  tags.add(title, [x + fx * 0.02, top + tagY, z + fz * 0.02], { yaw: s.yaw, color });
  if (part) tags.add(part, [x + fx * 0.02, top + tagY - 0.14, z + fz * 0.02], { yaw: s.yaw, color });
  light(c, [x + fx * 2.0, 5.0, z + fz * 2.0], [x, top + 0.45, z], { intensity: 170, angle: 0.42 });
  return { top, fx, fz, g };
}

/** 모형 좌표 → 바깥 좌표 */
export function world(f: Frame, p: [number, number, number]): [number, number, number] {
  const v = new THREE.Vector3(...p).applyMatrix4(new THREE.Matrix4().makeRotationY(f.g.rotation.y)).add(f.g.position);
  return [v.x, v.y, v.z];
}

/** 앞에서 비스듬히 내려다보는 시점 */
export function frontView(f: Frame, dist: number, h: number, ty: number, side = 0): View {
  return { pos: world(f, [side, h, dist]), target: world(f, [0, ty, 0]) };
}

/** 고장·실패 자리를 짚는 붉은 고리(깊이 검사 없이 늘 보임, 깜박임) */
export class Marker {
  readonly mesh: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  constructor(r = 0.08) {
    this.mat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.9, depthTest: false });
    this.mesh = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.16, 8, 28), this.mat);
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    this.mesh.name = 'cg:marker';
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

/** 검증용 체험 훅(개발 중에만): 구역 체험은 window.__cgA·__cgB·__cgC·__cgD, ★ 사슬 잇기는 window.__changeChain */
export function setHook(name: string, h: unknown | null): void {
  if (!import.meta.env.DEV) return;
  const w = window as unknown as Record<string, unknown>;
  if (h) w[name] = h;
  else if (w[name]) delete w[name];
}
