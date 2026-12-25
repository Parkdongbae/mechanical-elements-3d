// 대량 생산의 관 공통 도우미 — 주인(index·room·a/·line/)과 구역 작업자(b/·c/·d/)가 함께 쓴다(기계와 공장의 관 common.ts 를 본뜸).
// 이 파일은 주인 몫이다. 구역 작업자는 고치지 말고, 모자라면 자기 폴더에 만들어 쓴다(필요하면 주인에게 보고).
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 주인이 index.ts 에서 한 번에 합친다(mergeStatic + collapseStatics).
// 구역마다 makeCtx(kit, 'ms:b', c.P) 처럼 재질 모음(shareP)을 함께 써서, 같은 이름 재질이 관 전체에 한 벌이 되게 한다.
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다. 함께 움직이는 묶음은 rigid() 로 한 메시로 줄인다.
//
// 들어 있는 것:
//   색: MS_COLOR(강철 청회색)·MS_2(옅은 청회색)·구역색 A_COLOR(쇳물 주황)·B_COLOR(강판 파랑)·C_COLOR(흐름 노랑)·D_COLOR(우리 땅 초록)·
//       쇳물 MOLTEN·불꽃 FLAME·창빛 SKY
//   재질 M: 받침(plinth·plinthTop)·빛 띠(glow·glowA~D)·콘크리트(concrete)·강판(sheet)·철골 칠(girder)·무쇠(iron·ironDark)·강철(steel·steelDark·chrome)·
//           내화 벽돌(fireBrick)·쇳물(molten)·달군 쇠(hot)·슬래그(slag)·석탄(coal)·철광석(ore)·노랑 칠(yellow)·붉은 칠(red)·파랑(blue)·초록(green)·
//           고무(rubber)·컨베이어 띠(belt)·플라스틱(plastic·plasticRed)·알루미늄(alu)·황동(brass)·구리(copper)·나무(wood·woodDark)·
//           유리(glass)·종이(paper)·흰 칠(white)·기름(oil)
//   지을 때: addStatic·roundPlinth·boxPlinth·plinthFor·light(전시 조명)·tag·tagSheet·TagBag(이름표 모으기)·canvasTex·Board(다시 그리는 그림판)·
//           rod·placeRod·disposeTree·collapseKeep·rigid·hangPhoto(사진 액자)
//   전시대: shellStation(받침 + 이름표 + 설명 카드)·infoExp·Exp(조작 칸 짓기)·addStation·infoInto·photosInto
//   체험 창: ensureCss·el·btn·resultLine·levelRow(쉬움/보통)·pickOn·fitView/focusFit·slotView·Marker·setHook
//   계산: smooth·clamp01·lerp·ease·rng
// 창 꾸밈 클래스는 「ms-」 로 시작한다(다른 관의 「mc-」「cr-」 와 겹치지 않게). CSS 는 MS_CSS 를 ensureCss() 가 한 번 넣는다.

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
import { noteEl } from '../../../shared/note';
import { photoFigure, photoFrame, photosFor } from '../../../shared/photo';
import { MANU_PHOTOS } from '../../photos';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { STATIONS, UI, type StationText } from './data';
import { collapseStatics } from '../../../comm/halls/mergePanels';

/** 관 주제색: 강철 청회색 + 옅은 청회색(registry 의 mass 색과 같다) */
export const MS_COLOR = 0x6a7f96;
export const MS_2 = 0xdde5ee;
/** 구역 색: A 쇳물 주황 → B 강판 파랑 → C 흐름 노랑 → D 우리 땅 초록 */
export const A_COLOR = 0xe0702e;
export const B_COLOR = 0x4a8fc8;
export const C_COLOR = 0xd9a92a;
export const D_COLOR = 0x3f9f74;
/** 쇳물·불꽃·톱니 지붕 창빛 */
export const MOLTEN = 0xff8a2a;
export const FLAME = 0xfff1c4;
export const SKY = 0xe9f2ff;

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
    plinth: P.get('ms:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1c1f22, rough: 0.35 }))),
    plinthTop: P.get('ms:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x121417, 0.3, 0.25))),
    glow: P.get('ms:glow', () => emissive(MS_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('ms:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('ms:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('ms:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    glowD: P.get('ms:glowD', () => emissive(D_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('ms:frame', () => darkMetal({ color: 0x2b2e31, rough: 0.4 })),
    can: P.get('ms:can', () => darkMetal({ color: 0x151617 })),
    lens: P.get('ms:lens', () => emissive(0xfff4e6, 6)),
    /** 콘크리트·강판 벽·철골 칠 */
    concrete: P.get('ms:concrete', () => std(bright ? 0xc4c2bc : 0x5a5955, 0.0, 0.9)),
    sheet: P.get('ms:sheet', () => std(bright ? 0xb7c0c8 : 0x4f565d, 0.45, 0.55)),
    girder: P.get('ms:girder', () => std(bright ? 0x5b7088 : 0x3c4a5a, 0.5, 0.5)),
    /** 무쇠(전로 통·고로) */
    iron: P.get('ms:iron', () => std(bright ? 0x3d4144 : 0x2e3134, 0.65, 0.55)),
    ironDark: P.get('ms:ironDark', () => std(0x1e2022, 0.6, 0.6)),
    /** 강철(롤러·축·판) */
    steel: P.get('ms:steel', () => std(bright ? 0x8a9096 : 0x646a70, 0.85, 0.36)),
    steelDark: P.get('ms:steelDark', () => std(0x2b2d30, 0.75, 0.5)),
    chrome: P.get('ms:chrome', () => std(0xd5d9de, 1.0, 0.18)),
    /** 내화 벽돌(전로 안벽)·쇳물·달군 쇠·슬래그·석탄·철광석 */
    fireBrick: P.get('ms:fireBrick', () => std(0xb98a5a, 0.0, 0.9)),
    molten: P.get('ms:molten', () => new THREE.MeshStandardMaterial({ color: MOLTEN, emissive: 0xff6a10, emissiveIntensity: bright ? 1.6 : 2.6, roughness: 0.4 })),
    hot: P.get('ms:hot', () => new THREE.MeshStandardMaterial({ color: 0xd2502a, emissive: 0xc43a10, emissiveIntensity: bright ? 0.9 : 1.6, roughness: 0.5 })),
    slag: P.get('ms:slag', () => std(0x6b6258, 0.1, 0.9)),
    coal: P.get('ms:coal', () => std(0x1a1a1c, 0.1, 0.75)),
    ore: P.get('ms:ore', () => std(0x7a3e2a, 0.2, 0.85)),
    /** 칠 */
    yellow: P.get('ms:yellow', () => std(0xe8b923, 0.2, 0.5)),
    red: P.get('ms:red', () => std(0xb4462e, 0.3, 0.5)),
    blue: P.get('ms:blue', () => std(0x2f5f9a, 0.35, 0.45)),
    green: P.get('ms:green', () => std(0x2f7a4a, 0.35, 0.45)),
    rubber: P.get('ms:rubber', () => std(0x222222, 0.0, 0.8)),
    /** 컨베이어 띠(검은 고무) */
    belt: P.get('ms:belt', () => std(0x2a2b2d, 0.0, 0.75)),
    plastic: P.get('ms:plastic', () => std(0xf2f0ea, 0.0, 0.35)),
    plasticRed: P.get('ms:plasticRed', () => std(0xd2463a, 0.0, 0.35)),
    alu: P.get('ms:alu', () => std(0xb9bec4, 0.85, 0.32)),
    brass: P.get('ms:brass', () => std(0xc9a24a, 0.9, 0.3)),
    copper: P.get('ms:copper', () => std(0xc87a45, 0.85, 0.35)),
    wood: P.get('ms:wood', () => std(0x8a5a32, 0.0, 0.62)),
    woodDark: P.get('ms:woodDark', () => std(0x4e3019, 0.0, 0.6)),
    glass: P.get('ms:glass', () => new THREE.MeshStandardMaterial({ color: 0xcfe2ee, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false })),
    paper: P.get('ms:paper', () => std(0xf1e6cc, 0.0, 0.85)),
    white: P.get('ms:white', () => std(0xf1ede6, 0.05, 0.5)),
    oil: P.get('ms:oil', () => std(0x1d1a14, 0.4, 0.2))
  };
}

/** 구역마다 자기 정적 묶음을 갖도록 name 을 다르게 준다(예: 'ms:b'). shareP 로 재질 모음을 함께 쓴다 */
export function makeCtx(kit: HallKit, name = 'ms:statics', shareP?: Palette): Ctx {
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

/** 네모 받침(정적 묶음). 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h. 받침 둘레 아래에 구역색 빛 띠 */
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

/** 자리(slot) 꼴대로 받침을 짓고 윗면 높이를 돌려준다(껍데기 전시대·작업자 공용). wall 은 받침 없이 0. 전시물은 이 높이 위에 놓는다 */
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

/** h = 이 이름표만의 글자 높이(없으면 판의 높이) */
type TagItem = { text: string; pos: [number, number, number]; yaw?: number; pitch?: number; color?: number; h?: number };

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
    g.fillStyle = 'rgba(18,20,22,0.9)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? MS_COLOR);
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
  items.forEach((it, i) => {
    const p = place[i]!;
    const hh = (it.h ?? h) * (rowH / px);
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

/** 이름표 한 줄 */
export function tag(text: string, h: number, color = MS_COLOR): THREE.Mesh {
  return tagSheet([{ text, pos: [0, 0, 0], color }], h);
}

/** 이름표 모으기: 정적 이름표는 구역마다 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number; h?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'ms:tags'): THREE.Mesh | null {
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
    py = Math.min(py, 6.6);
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

export const MS_CSS = `
.ms-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.ms-row .mk-btn{flex:1 1 auto;margin:0}
.ms-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.ms-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.ms-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.ms-res.info{display:block;background:rgba(106,127,150,.16);border:1px solid rgba(140,165,195,.6)}
.ms-cv{width:100%;display:block;margin:4px 0;border-radius:8px}
.ms-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.8}
.ms-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(255,190,80,.14);border:1px solid rgba(255,190,80,.5)}
.ms-tip:empty{display:none}
.ms-count{margin:4px 0;font-weight:900;font-size:14px}
.ms-blink{animation:msBlink 1s ease-in-out infinite}
@keyframes msBlink{0%,100%{box-shadow:0 0 0 0 rgba(255,190,80,0)}50%{box-shadow:0 0 0 4px rgba(255,190,80,.85)}}
.mk-btn.ms-on{background:#6a7f96;color:#fff;border-color:transparent}
.ms-grid2{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:4px 0}
.ms-grid2 .mk-btn{margin:0;min-height:40px}
.ms-cards{display:flex;flex-wrap:wrap;gap:5px;margin:4px 0}
.ms-cards button{flex:1 1 30%;text-align:left;border-radius:9px;border:1px solid rgba(140,165,195,.55);background:rgba(106,127,150,.14);color:inherit;font-size:12.5px;font-weight:800;padding:6px 7px;cursor:pointer;line-height:1.3;min-height:40px;position:relative}
.ms-cards button small{display:block;font-size:11px;font-weight:700;opacity:.72}
.ms-cards button.sel{border-color:#e8b923;background:rgba(232,185,35,.3)}
.ms-cards button.used{opacity:.42}
.ms-slots{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin:4px 0}
.ms-slots button{min-height:66px;border-radius:9px;border:1px solid rgba(140,165,195,.55);background:rgba(106,127,150,.1);color:inherit;font-weight:800;font-size:12px;cursor:pointer;padding:4px;line-height:1.25;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:2px}
.ms-slots button b{font-size:12.5px}
.ms-slots button small{font-size:11px;font-weight:700;opacity:.8}
.ms-slots button em{font-style:normal;font-size:11.5px;font-weight:900;color:#ffcf6a}
.ms-slots button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.25)}
.ms-slots button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3);box-shadow:0 0 0 2px rgba(255,106,80,.5)}
.ms-steps{display:flex;gap:4px;flex-wrap:wrap;margin:4px 0}
.ms-steps button{flex:1 1 22%;min-height:36px;border-radius:9px;border:1px solid rgba(140,165,195,.55);background:rgba(106,127,150,.12);color:inherit;font-weight:800;font-size:12.5px;cursor:pointer;padding:4px}
.ms-steps button.done{background:rgba(60,160,90,.32)}
.ms-steps button.on{outline:2px solid #ffbe50}
.ms-pick{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.ms-pick button{flex:1 1 22%;min-height:38px;border-radius:9px;border:1px solid rgba(140,165,195,.55);background:rgba(106,127,150,.12);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:5px 6px}
.ms-pick button.sel{background:rgba(106,127,150,.5);border-color:#9fb6cf}
.ms-pick button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3)}
.ms-pick button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.3)}
@media (max-width:760px){.ms-slots button{min-height:58px;font-size:11.5px}.ms-cards button{font-size:12px;min-height:36px}.ms-grid2 .mk-btn{min-height:36px;font-size:13px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.mass = '1';
  s.textContent = MS_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export type ResLine = { el: HTMLElement; set(kind: 'ok' | 'bad' | 'info' | '', text: string): void; kind(): string };

/** 조작 창 안에서 보이지 않는 칸을 보일 만큼만 창 안쪽을 민다(바깥 쪽은 건드리지 않는다) */
export function reveal(e: HTMLElement): void {
  const box = e.closest<HTMLElement>('.mk-exp-body');
  if (!box) return;
  const a = box.getBoundingClientRect();
  const b = e.getBoundingClientRect();
  if (!b.height) return;
  if (b.bottom > a.bottom - 8) box.scrollTop += b.bottom - a.bottom + 8;
  else if (b.top < a.top + 8) box.scrollTop -= a.top + 8 - b.top;
}

/** 결과 줄(ok 성공 · bad 실패 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): ResLine {
  const d = el('div', 'ms-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      const before = k;
      k = kind;
      d.className = `ms-res ${kind}`;
      d.textContent = text;
      // 결과가 창 아래에 숨어 「눌러도 아무 일이 없다」로 보이지 않게(숫자만 바뀌는 안내 글에는 움직이지 않는다)
      if (text && (kind !== 'info' || before !== 'info')) reveal(d);
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad') sfx('wrong');
    },
    kind: () => k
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
  return ch;
}

/** 단추 한 줄 */
export function row(parent: HTMLElement, items: [string, () => void, boolean?][]): HTMLButtonElement[] {
  const r = el('div', 'ms-row');
  const out = items.map(([label, f, primary]) => {
    const b = el('button', primary ? 'mk-btn mk-btn-primary' : 'mk-btn', label);
    b.type = 'button';
    b.addEventListener('click', f);
    r.appendChild(b);
    return b;
  });
  parent.appendChild(r);
  return out;
}

/** 창 단추 하나(mk-btn) — 부모에 붙여 돌려준다 */
export function btn(parent: HTMLElement, label: string, onClick: () => void, primary = false): HTMLButtonElement {
  const b = el('button', primary ? 'mk-btn mk-btn-primary' : 'mk-btn', label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  parent.appendChild(b);
  return b;
}

/** 창 안 사진 칸(사진 표에 이 전시대 사진이 있을 때만 — 없으면 아무것도 넣지 않는다) */
export function photosInto(parent: HTMLElement, stationId: string): void {
  for (const p of photosFor(MANU_PHOTOS, stationId)) {
    const f = photoFigure('manu', p, p.title);
    if (f) parent.appendChild(f);
  }
}

/** 전시대 id 에 딸린 사진 첫 장을 3D 액자로 건다(사진 표에 없으면 null). 가운데 [x, y, z], 앞면 방향 yaw */
export function hangPhoto(c: Ctx, station: string, pos: [number, number, number], yaw: number, width = 0.8): THREE.Group | null {
  const p = photosFor(MANU_PHOTOS, station)[0];
  const fr = photoFrame('manu', p, { width, bright: c.bright, frameColor: 0x8a98a8 });
  if (!fr) return null;
  fr.position.set(...pos);
  fr.rotation.y = yaw;
  c.kit.root.add(fr);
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
  c.kit.station({ id: o.id, title: o.title, pos: o.pos, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: o.reach ?? 3.0, bubbleY: o.bubbleY ?? 2.3, verb: o.verb, experience: o.exp, desc: o.desc });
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

/** 설명 카드 창(조작 없이 설명·여섯 물음·사진). 체험 전시대도 build 로 조작 칸을 덧붙일 수 있다 */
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

/**
 * 껍데기 전시대(아직 체험을 붙이지 않은 전시대의 최소 꼴): slot 꼴 받침 + 받침 위 제목 이름표 + 설명 카드(여섯 물음·함께 알아 둘 것·사진 칸).
 * 「준비 중」 같은 글은 보이지 않는다. 사진 표에 그 전시대 사진이 있으면 받침 뒤에 작은 액자를 세운다.
 * tags 를 주면 이름표를 거기 모으고(구역이 한 번 flush), 없으면 따로 단다.
 */
export function shellStation(c: Ctx, s: Slot, tags?: TagBag): void {
  const t = STATIONS[s.id];
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const color = ZONE_COLOR[s.zone];
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const tpos: [number, number, number] = [s.pos[0] + fx * 0.02, top + 0.32, s.pos[1] + fz * 0.02];
  const ppos: [number, number, number] = [tpos[0], top + 0.15, tpos[2]];
  if (tags) {
    tags.add(t.title, tpos, { yaw: s.yaw, color });
    if (t.part) tags.add(t.part, ppos, { yaw: s.yaw, color });
  } else {
    const m = tag(t.title, 0.09, color);
    m.position.set(...tpos);
    m.rotation.y = s.yaw;
    c.kit.root.add(m);
    if (t.part) {
      const q = tag(t.part, 0.06, color);
      q.position.set(...ppos);
      q.rotation.y = s.yaw;
      c.kit.root.add(q);
    }
  }
  hangPhoto(c, s.id, [s.pos[0] - fx * 0.55, top + 0.95, s.pos[1] - fz * 0.55], s.yaw, 0.7);
  const exp = infoExp(t, slotView(s, top), color);
  addStation(c, { id: s.id, title: t.title, pos: [s.pos[0] + fx * 0.9, s.pos[1] + fz * 0.9], exp, reach: 2.6, bubbleY: top + 1.2, verb: t.verb ?? UI.look });
}

/** collapseStatics 는 남길 것을 모르므로, 움직이는 직속 자식을 잠시 떼었다 붙인다(모형 안 정적 부품을 재질별로 합칠 때) */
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
    this.mesh.name = 'ms:marker';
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

/** 검증용 체험 훅(개발 중에만): 첫째 구역 체험은 window.__msA, ★ 조립 라인은 window.__massLine */
export function setHook(name: string, h: unknown | null): void {
  if (!import.meta.env.DEV) return;
  const w = window as unknown as Record<string, unknown>;
  if (h) w[name] = h;
  else if (w[name]) delete w[name];
}
