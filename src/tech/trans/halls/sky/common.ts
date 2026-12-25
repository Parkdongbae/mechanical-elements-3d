// 하늘의 관 공통 도우미 — 주인(index·room·a/·wing/)과 구역 작업자(b/·c/·d/)가 함께 쓴다(자동차의 관 common.ts 를 본떠 하늘의 관 색·재질로 바꾼 것).
// 이 파일은 주인 몫이다. 구역 작업자는 고치지 말고, 모자라면 자기 폴더에 만들어 쓴다(필요하면 주인에게 보고).
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 주인이 index.ts 에서 구역마다 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다.
//
// 들어 있는 것:
//   색: SKY_COLOR(하늘 파랑)·SKY_2(옅은 하늘)·구역색 A_COLOR(풍선 주황)·B_COLOR(나무 날개 황토)·C_COLOR(바람 하늘색)·D_COLOR(은빛 보라)·
//       공기 색 HOT(데운 공기 주황)·COLD(찬 공기 파랑)·FLOW(흐름선 흰 하늘)·힘 화살표 LIFT(양력 초록)·DRAG(항력 빨강)·WEIGHT(무게 보라)·THRUST(추력 노랑)·
//       불빛 FIRE·형광등 TUBE
//   재질 M: 받침(plinth·plinthTop)·빛 띠(glow·glowA~D)·골진 금속 벽(block·blockDark)·강철(steel·steelDark·chrome)·하늘 칠(red·redDark — 이름은 자동차의 관과 같게 두고 색만 하늘 파랑)·
//           노랑 칠(yellow)·검정 고무(tire·rubber)·활주로(asphalt)·알루미늄(alu)·황동(brass)·구리(copper)·나무(wood·woodDark)·유리(glass)·종이(paper)·
//           천(cloth·clothRed — 날개 천·풍선 천)·불(fire)·흰 칠(white)·파랑 칠(blue)·초록 칠(green)·기름(oil)
//   지을 때: addStatic·roundPlinth·boxPlinth·light(전시 조명)·tag·tagSheet·TagBag(이름표 모으기)·canvasTex·Board(다시 그리는 그림판)·rod·placeRod·disposeTree
//   전시대: shellStation(받침 + 이름표 + 설명 카드 — 아직 체험을 붙이지 않은 전시대의 최소 꼴)·infoExp(여섯 물음 + 설명 + 함께 알아 둘 것 + 사진 칸 창)·
//           Exp(조작 칸 짓기)·addStation(받침 없는 전시대 등록)·plinthFor(slot 꼴 받침)·photosInto(창 안 사진 칸)·holdLamp(체험 중 조명 수 지키기)
//   체험 창: ensureCss·el·resultLine·levelRow(쉬움/보통)·pickOn(화면 눌러 맞히기)·fitView/focusFit(좁은 화면 카메라 맞춤)·slotView
//   계산: smooth·clamp01·lerp·ease·rng
// 창 꾸밈 클래스는 「sk-」 로 시작한다(다른 관의 「st-」「cr-」 와 겹치지 않게).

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
import { photoFigure, photosFor } from '../../../shared/photo';
import { TRANS_PHOTOS } from '../../photos';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { STATIONS, UI, type StationText } from './data';

/** 관 주제색: 하늘 파랑 + 옅은 하늘(registry 의 sky 색과 같다) */
export const SKY_COLOR = 0x4f9ad8;
export const SKY_2 = 0xd4ecff;
/** 구역 색: A 풍선 주황 → B 나무 날개 황토 → C 바람 하늘색 → D 은빛 보라 */
export const A_COLOR = 0xe0703a;
export const B_COLOR = 0xc49a5a;
export const C_COLOR = 0x4fc0e8;
export const D_COLOR = 0x9a8ad8;
/** 공기 색: 데운 공기(주황) · 찬 공기(파랑) · 흐름선(흰 하늘) */
export const HOT = 0xff8a3a;
export const COLD = 0x7fc4ff;
export const FLOW = 0xdff3ff;
/** 힘 화살표 색: 양력 초록 · 항력 빨강 · 무게 보라 · 추력 노랑(관 안 모든 전시대가 같은 색을 쓴다) */
export const LIFT = 0x4fd08a;
export const DRAG = 0xff6a50;
export const WEIGHT = 0xb48cff;
export const THRUST = 0xffc040;
/** 불꽃·형광등 빛 */
export const FIRE = 0xff8a3a;
export const TUBE = 0xeef6ff;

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
    plinth: P.get('sky:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1f1c1b, rough: 0.35 }))),
    plinthTop: P.get('sky:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x151312, 0.3, 0.25))),
    glow: P.get('sky:glow', () => emissive(SKY_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('sky:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('sky:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('sky:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    glowD: P.get('sky:glowD', () => emissive(D_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('sky:frame', () => darkMetal({ color: 0x2d2b2a, rough: 0.4 })),
    can: P.get('sky:can', () => darkMetal({ color: 0x161514 })),
    lens: P.get('sky:lens', () => emissive(0xfff4e6, 6)),
    tube: P.get('sky:tube', () => emissive(TUBE, bright ? 3 : 5)),
    /** 격납고 골진 금속 벽(밝은 회백 · 짙은 회청) */
    block: P.get('sky:block', () => std(bright ? 0xdde3e8 : 0x5e6872, 0.45, 0.55)),
    blockDark: P.get('sky:blockDark', () => std(bright ? 0xa9b3bc : 0x3d454d, 0.45, 0.6)),
    /** 강철(기둥·보·리프트) */
    steel: P.get('sky:steel', () => std(bright ? 0x7d8288 : 0x5d6166, 0.8, 0.4)),
    steelDark: P.get('sky:steelDark', () => std(0x2b2d30, 0.75, 0.5)),
    chrome: P.get('sky:chrome', () => std(0xd5d9de, 1.0, 0.18)),
    /** 하늘 파랑 칠 강철(관 주제색 — 이름은 자동차의 관 도우미와 같게 둔다) */
    red: P.get('sky:red', () => std(SKY_COLOR, 0.35, 0.45)),
    redDark: P.get('sky:redDark', () => std(0x24507a, 0.35, 0.5)),
    /** 천(날개 천·풍선 천) — 옅은 베이지 · 풍선 붉은 무늬 */
    cloth: P.get('sky:cloth', () => new THREE.MeshStandardMaterial({ color: 0xf0e4c8, metalness: 0, roughness: 0.85, side: THREE.DoubleSide })),
    clothRed: P.get('sky:clothRed', () => new THREE.MeshStandardMaterial({ color: 0xc8503a, metalness: 0, roughness: 0.8, side: THREE.DoubleSide })),
    yellow: P.get('sky:yellow', () => std(0xe8b923, 0.2, 0.5)),
    tire: P.get('sky:tire', () => std(0x1a1a1b, 0.0, 0.85)),
    rubber: P.get('sky:rubber', () => std(0x222222, 0.0, 0.8)),
    asphalt: P.get('sky:asphalt', () => std(bright ? 0x5b5d60 : 0x2a2b2d, 0.0, 0.95)),
    alu: P.get('sky:alu', () => std(0xb9bec4, 0.85, 0.32)),
    brass: P.get('sky:brass', () => std(0xc9a24a, 0.9, 0.3)),
    copper: P.get('sky:copper', () => std(0xc87a45, 0.85, 0.35)),
    wood: P.get('sky:wood', () => std(0x7a4f2c, 0.0, 0.62)),
    woodDark: P.get('sky:woodDark', () => std(0x4a2e18, 0.0, 0.58)),
    glass: P.get('sky:glass', () => new THREE.MeshStandardMaterial({ color: 0xcfe2ee, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false })),
    paper: P.get('sky:paper', () => std(0xf1e6cc, 0.0, 0.85)),
    fire: P.get('sky:fire', () => emissive(FIRE, bright ? 2.2 : 3.5)),
    white: P.get('sky:white', () => std(0xf1ede6, 0.05, 0.5)),
    blue: P.get('sky:blue', () => std(0x2f5f9a, 0.35, 0.45)),
    green: P.get('sky:green', () => std(0x2f7a4a, 0.35, 0.45)),
    oil: P.get('sky:oil', () => std(0x1d1a14, 0.4, 0.2))
  };
}

/** 구역마다 자기 정적 묶음을 갖도록 name 을 다르게 준다(예: 'sky:b') */
export function makeCtx(kit: HallKit, name = 'sky:statics'): Ctx {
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

/** 네모 받침(정적 묶음). 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h. 받침 둘레 아래에 노랑·검정 경고 띠를 두른다 */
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

/** 자리(slot) 꼴대로 받침을 짓고 윗면 높이를 돌려준다(껍데기 전시대·작업자 공용). wall 은 받침 없이 0 */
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
    g.fillStyle = 'rgba(20,18,18,0.9)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? SKY_COLOR);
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
  const m = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.FrontSide }));
  m.renderOrder = 3;
  return m;
}

/** 이름표 한 줄 */
export function tag(text: string, h: number, color = SKY_COLOR): THREE.Mesh {
  return tagSheet([{ text, pos: [0, 0, 0], color }], h);
}

/** 이름표 모으기: 정적 이름표는 구역마다 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'sky:tags'): THREE.Mesh | null {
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

/** 그림판(캔버스로 그리고 다시 그릴 수 있는 판). 앞면 +z, 가운데가 원점. 조명을 받지 않는 재질이라 밝은/어두운 모드 모두 그린 색 그대로 읽힌다(어두운 모드의 센 전시 조명에 짙은 판이 희뿌옇게 바래던 것을 막음) */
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

/** 막대 메시를 두 점 사이로 다시 놓기(rod 로 만든 길이 1 막대가 아니어도 된다: 원래 길이 len0) */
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

export const SK_CSS = `
.sk-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.sk-row .mk-btn{flex:1 1 auto;margin:0}
.sk-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.sk-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.sk-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.sk-res.info{display:block;background:rgba(79,154,216,.12);border:1px solid rgba(79,154,216,.5)}
.sk-cv{width:100%;display:block;margin:4px 0;border-radius:8px}
.sk-cards{display:grid;grid-template-columns:1fr 1.6fr;gap:6px;margin:6px 0}
.sk-cards .col{display:flex;flex-direction:column;gap:5px}
.sk-cards button{text-align:left;border-radius:9px;border:1px solid rgba(79,154,216,.45);background:rgba(79,154,216,.1);color:inherit;font-size:13px;font-weight:800;padding:7px 8px;cursor:pointer;line-height:1.3;min-height:36px;position:relative}
.sk-cards button.sel{border-color:#4f9ad8;background:rgba(79,154,216,.35)}
.sk-cards button.done{opacity:.45;border-color:rgba(110,210,140,.7);cursor:default}
.sk-cards button i{position:absolute;right:6px;top:4px;font-style:normal;font-size:11px;opacity:.55}
.sk-blink{animation:skBlink 1s ease-in-out infinite}
@keyframes skBlink{0%,100%{box-shadow:0 0 0 0 rgba(255,190,80,0)}50%{box-shadow:0 0 0 4px rgba(255,190,80,.85)}}
.sk-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.8}
.sk-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(255,190,80,.14);border:1px solid rgba(255,190,80,.5)}
.sk-tip:empty{display:none}
.sk-grid2{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:4px 0}
.sk-grid2 .mk-btn{margin:0;min-height:40px}
.mk-btn.sk-on{background:#4f9ad8;color:#fff;border-color:transparent}
.sk-pick{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.sk-pick button,.sk-slots button,.sk-vrow button{border-radius:9px;border:1px solid rgba(79,154,216,.5);background:rgba(79,154,216,.1);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:5px 6px;line-height:1.25}
.sk-pick button{flex:1 1 22%;min-height:38px}
.sk-pick button.sel,.sk-vrow button.sel{background:rgba(79,154,216,.45);border-color:#7cc0f0}
.sk-pick button.used{opacity:.4}
.sk-slots{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin:4px 0}
.sk-slots button{min-height:60px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
.sk-slots button small{font-size:11px;font-weight:700;opacity:.7}
.sk-slots button em{font-style:normal;font-size:11.5px;font-weight:800;color:#9fd4ff}
.sk-slots button.fill{background:rgba(79,154,216,.32)}
.sk-slots button.bad,.sk-vrow button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3);box-shadow:0 0 0 2px rgba(255,106,80,.5)}
.sk-slots button.good{border-color:rgba(110,210,140,.8);background:rgba(60,160,90,.25)}
.sk-vrow{display:grid;grid-template-columns:5.6em 1fr 1fr 1fr;gap:4px;align-items:center;margin:3px 0}
.sk-vrow b{font-size:13px}
.sk-vrow button{min-height:34px;font-size:12.5px}
.sk-count{margin:4px 0;font-weight:900;font-size:14px}
@media (max-width:760px){.sk-slots button{min-height:52px;font-size:12px}.sk-vrow{grid-template-columns:4.6em 1fr 1fr 1fr}.sk-vrow button{font-size:11.5px;padding:4px 3px}}
.sk-steps{display:flex;gap:4px;flex-wrap:wrap;margin:4px 0}
.sk-steps button{flex:1 1 22%;min-height:34px;border-radius:9px;border:1px solid rgba(79,154,216,.5);background:rgba(79,154,216,.1);color:inherit;font-weight:800;font-size:12.5px;cursor:pointer;padding:4px}
.sk-steps button.done{background:rgba(60,160,90,.32)}
.sk-steps button.on{outline:2px solid #ffbe50}
@media (max-width:760px){.sk-cards button{font-size:12px;min-height:32px}.sk-grid2 .mk-btn{min-height:36px;font-size:13px}}
.sk-cal{display:grid;grid-template-columns:4.4em repeat(6,1fr);gap:3px;margin:4px 0;align-items:stretch}
.sk-cal b{font-size:12px;display:flex;align-items:center}
.sk-cal small{font-size:11.5px;font-weight:800;text-align:center;opacity:.75}
.sk-cal button{min-height:40px;border-radius:8px;border:1px solid rgba(79,154,216,.5);background:rgba(79,154,216,.08);color:inherit;font-weight:800;font-size:11px;cursor:pointer;padding:2px;line-height:1.2}
.sk-cal button.fill{background:rgba(79,154,216,.4)}
.sk-cal button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3)}
.sk-cal button.good{border-color:rgba(110,210,140,.8);background:rgba(60,160,90,.3)}
.sk-stages{display:flex;gap:4px;margin:4px 0}
.sk-stages button{flex:1 1 0;min-height:36px;border-radius:9px;border:1px solid rgba(79,154,216,.5);background:rgba(79,154,216,.1);color:inherit;font-weight:800;font-size:12.5px;cursor:pointer;padding:3px}
.sk-stages button.on{outline:2px solid #7cc0f0;background:rgba(79,154,216,.35)}
.sk-stages button.done::after{content:' ✓';color:#6fdc98}
.sk-live{margin:4px 0;font-size:13.5px;font-weight:800;line-height:1.45}
.sk-live:empty{display:none}
@media (max-width:760px){.sk-cal{grid-template-columns:3.6em repeat(6,1fr)}.sk-cal button{min-height:34px;font-size:10.5px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.sky = '1';
  s.textContent = SK_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** 결과 줄(ok 성공 · bad 실패 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): { el: HTMLElement; set(kind: 'ok' | 'bad' | 'info' | '', text: string): void; kind(): string } {
  const d = el('div', 'sk-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      k = kind;
      d.className = `sk-res ${kind}`;
      d.textContent = text;
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad') sfx('wrong');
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

/** 창 안 사진 칸(사진 표에 이 전시대 사진이 있을 때만 — 없으면 아무것도 넣지 않는다) */
export function photosInto(parent: HTMLElement, stationId: string): void {
  for (const p of photosFor(TRANS_PHOTOS, stationId)) {
    const f = photoFigure('trans', p, p.title);
    if (f) parent.appendChild(f);
  }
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

/**
 * 대신 켜 두는 빈 점 조명 — 체험에 들어가면 키트가 걷는 사람(손전등 점 조명 하나를 단다)을 숨긴다. 그러면 장면의 점 조명 수가 바뀌어
 * 모든 재질의 셰이더를 처음부터 다시 엮느라 첫 체험을 열 때 화면이 몇 초 멈췄다. 사람을 숨기는 동안 세기 0 인 점 조명을 대신 켜서 수를 그대로 둔다.
 */
const ghostLamps = new WeakMap<THREE.Object3D, THREE.PointLight>();
export function holdLamp(root: THREE.Object3D, on: boolean): void {
  let l = ghostLamps.get(root);
  if (!l) {
    l = new THREE.PointLight(0xffffff, 0, 5, 2);
    l.name = 'sky:ghostLamp';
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

export const ZONE_GLOW: Record<Slot['zone'], keyof Ctx['M']> = { A: 'glowA', B: 'glowB', C: 'glowC', D: 'glowD' };
export const ZONE_COLOR: Record<Slot['zone'], number> = { A: A_COLOR, B: B_COLOR, C: C_COLOR, D: D_COLOR };

/**
 * 껍데기 전시대(아직 체험을 붙이지 않은 전시대의 최소 꼴): slot 꼴 받침 + 받침 위 제목 이름표 + 설명 카드(여섯 물음·함께 알아 둘 것·사진 칸).
 * 「준비 중」 같은 글은 보이지 않는다. 퀴즈 전시대(sky-quiz)는 data.ts 의 QUIZ 로 바로 퀴즈 창이 열린다(d/ 가 정한다).
 * tags 를 주면 이름표를 거기 모으고(구역이 한 번 flush), 없으면 따로 단다.
 */
export function shellStation(c: Ctx, s: Slot, tags?: TagBag): void {
  const t = STATIONS[s.id];
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const color = ZONE_COLOR[s.zone];
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const tpos: [number, number, number] = [s.pos[0] + fx * 0.02, top + 0.32, s.pos[1] + fz * 0.02];
  if (tags) {
    tags.add(t.title, tpos, { yaw: s.yaw, color });
  } else {
    const m = tag(t.title, 0.09, color);
    m.position.set(...tpos);
    m.rotation.y = s.yaw;
    c.kit.root.add(m);
  }
  const exp = infoExp(t, slotView(s, top), color);
  addStation(c, { id: s.id, title: t.title, pos: [s.pos[0] + fx * 0.9, s.pos[1] + fz * 0.9], exp, reach: 2.6, bubbleY: top + 1.2, verb: t.verb ?? UI.look });
}

// ───────── 힘 화살표 ─────────

/**
 * 힘 화살표(대 + 머리). 뿌리가 group 의 원점이고 기본 방향은 +y. set(len, dir) 로 길이와 방향을 바꾼다(len 이 아주 작으면 숨긴다).
 * 관 안의 힘 색은 LIFT(양력)·DRAG(항력)·WEIGHT(무게)·THRUST(추력)으로 맞춘다.
 */
export class Arrow {
  readonly group = new THREE.Group();
  readonly mat: THREE.MeshStandardMaterial;
  private shaft: THREE.Mesh;
  private head: THREE.Mesh;
  private dir = new THREE.Vector3(0, 1, 0);
  constructor(
    color: number,
    r = 0.025,
    private headL = 0.12
  ) {
    this.mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.4 });
    const sg = new THREE.CylinderGeometry(r, r, 1, 10);
    sg.translate(0, 0.5, 0);
    const hg = new THREE.ConeGeometry(r * 2.6, 1, 14);
    hg.translate(0, 0.5, 0);
    this.shaft = new THREE.Mesh(sg, this.mat);
    this.head = new THREE.Mesh(hg, this.mat);
    this.group.add(this.shaft, this.head);
  }
  set(len: number, dir?: THREE.Vector3): void {
    if (dir && dir.lengthSq() > 1e-9) {
      this.dir.copy(dir).normalize();
      this.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.dir);
    }
    const L = Math.abs(len);
    this.group.visible = L > 0.015;
    if (!this.group.visible) return;
    const h = Math.min(this.headL, L * 0.6);
    this.shaft.scale.set(1, Math.max(0.001, L - h), 1);
    this.head.position.y = L - h;
    this.head.scale.set(1, h, 1);
  }
  color(c: number): void {
    this.mat.color.setHex(c);
    this.mat.emissive.setHex(c);
  }
}
