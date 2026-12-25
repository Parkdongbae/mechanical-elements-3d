// 발명 기법의 관 공통 도우미 — 주인(index·room·a/·match/·d/quiz.ts)과 구역 작업자(b/·c/·d/)가 함께 쓴다.
// 이 파일은 주인 몫이다. 구역 작업자는 고치지 말고, 모자라면 자기 폴더에 만들어 쓴다(필요하면 주인에게 보고).
// 본보기는 제조 박물관 기계와 공장의 관(src/tech/manu/halls/machine/common.ts) — 꼴과 이름을 그대로 따르고 앞머리만 「iv」로 바꿨다.
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 주인이 index.ts 에서 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다. 함께 움직이는 묶음은 rigid()/collapseKeep() 으로 한 메시로.
//
// 들어 있는 것:
//   색: IV_COLOR(생각의 주황)·IV_2(옅은 살구)·구역색 A_COLOR(전구 노랑)·B_COLOR(주홍)·C_COLOR(풀빛 초록)·D_COLOR(도면 파랑)·
//       종이 PAPER·코르크 CORK·도면 BLUEPRINT
//   재질 M: 받침(plinth·plinthTop)·빛 띠(glow·glowA~D)·틀(frame)·등(can·lens·bulb)·나무(wood·woodDark·woodLight)·회벽(plaster)·코르크(cork)·
//           종이(paper·card)·먹(ink)·칠(red·yellow·blue·green·orange·white)·강철(steel·steelDark)·놋쇠(brass)·고무(rubber)·유리(glass)·
//           천(cloth)·곰팡이(mold)·불빛(okLamp·badLamp·offLamp)
//   지을 때: addStatic·roundPlinth·boxPlinth·plinthFor·light·tag·tagSheet·TagBag·canvasTex·Board·rod·placeRod·disposeTree·collapseKeep·rigid·
//            box·cyl·frame(받침 + 모형 묶음 + 이름표 + 조명)·world·frontView·photoStand(전시대 사진 액자)
//   전시대: shellStation·infoExp·Exp·addStation·infoInto·photosInto·zoneOf
//   체험 창: ensureCss·el·btn·row·resultLine·levelRow·pickOn·fitView/focusFit·slotView·Marker·Timeline·setHook
//   계산: smooth·clamp01·lerp·ease·rng
// 창 꾸밈 클래스는 「iv-」 로 시작한다(다른 관의 「mc-」「cr-」 와 겹치지 않게). CSS 는 IV_CSS 를 ensureCss() 가 한 번 넣는다.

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
import { noteEl } from '../../../shared/note';
import { photoFigure, photoFrame, photosFor } from '../../../shared/photo';
import { INV_PHOTOS } from '../../photos';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { STATIONS, UI, type StationText } from './data';
import { collapseStatics } from '../../../comm/halls/mergePanels';

/** 관 주제색: 생각의 주황 + 옅은 살구(registry 의 idea 색과 같다) */
export const IV_COLOR = 0xe07b39;
export const IV_2 = 0xfbe3cf;
/** 구역 색: A 전구 노랑 → B 주홍 → C 풀빛 초록 → D 도면 파랑 */
export const A_COLOR = 0xe2a52c;
export const B_COLOR = 0xd9673a;
export const C_COLOR = 0x3f9e6e;
export const D_COLOR = 0x4a78c8;
/** 종이·코르크·도면 바탕 */
export const PAPER = 0xf6efe0;
export const CORK = 0xb98a5a;
export const BLUEPRINT = 0x2d5b9a;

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
    plinth: P.get('iv:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x221d18, rough: 0.35 }))),
    plinthTop: P.get('iv:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x17130f, 0.3, 0.25))),
    glow: P.get('iv:glow', () => emissive(IV_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('iv:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('iv:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('iv:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    glowD: P.get('iv:glowD', () => emissive(D_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('iv:frame', () => darkMetal({ color: 0x2d2b2a, rough: 0.4 })),
    can: P.get('iv:can', () => darkMetal({ color: 0x161514 })),
    lens: P.get('iv:lens', () => emissive(0xfff4e6, 6)),
    /** 알전구(따뜻한 빛) */
    bulb: P.get('iv:bulb', () => emissive(0xffd68a, bright ? 2.2 : 4.2)),
    /** 나무(작업대·선반·징두리 판) */
    wood: P.get('iv:wood', () => std(bright ? 0xa8743f : 0x7a5330, 0.0, 0.62)),
    woodDark: P.get('iv:woodDark', () => std(0x5a3a20, 0.0, 0.6)),
    woodLight: P.get('iv:woodLight', () => std(0xd8b483, 0.0, 0.6)),
    plaster: P.get('iv:plaster', () => std(bright ? 0xf3ead8 : 0x8d8578, 0.0, 0.95)),
    cork: P.get('iv:cork', () => std(CORK, 0.0, 0.95)),
    paper: P.get('iv:paper', () => std(PAPER, 0.0, 0.85)),
    card: P.get('iv:card', () => std(0xfffaf0, 0.0, 0.7)),
    ink: P.get('iv:ink', () => std(0x26221e, 0.1, 0.6)),
    red: P.get('iv:red', () => std(0xc8483a, 0.2, 0.5)),
    yellow: P.get('iv:yellow', () => std(0xf0c040, 0.2, 0.5)),
    blue: P.get('iv:blue', () => std(0x3c6fb4, 0.25, 0.45)),
    green: P.get('iv:green', () => std(0x3f9a5c, 0.25, 0.45)),
    orange: P.get('iv:orange', () => std(IV_COLOR, 0.2, 0.5)),
    white: P.get('iv:white', () => std(0xf3efe8, 0.05, 0.5)),
    steel: P.get('iv:steel', () => std(bright ? 0x8a9096 : 0x646a70, 0.85, 0.36)),
    steelDark: P.get('iv:steelDark', () => std(0x2b2d30, 0.75, 0.5)),
    brass: P.get('iv:brass', () => std(0xc9a24a, 0.9, 0.3)),
    rubber: P.get('iv:rubber', () => std(0x2a2624, 0.0, 0.8)),
    glass: P.get('iv:glass', () => new THREE.MeshStandardMaterial({ color: 0xd6e8f2, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.25, depthWrite: false })),
    cloth: P.get('iv:cloth', () => std(0x5f7fa8, 0.0, 0.92)),
    mold: P.get('iv:mold', () => std(0x6f9a4a, 0.0, 0.9)),
    /** 상자 앞 불(맞음·틀림·꺼짐) */
    okLamp: P.get('iv:okLamp', () => emissive(0x58d878, 3.2)),
    badLamp: P.get('iv:badLamp', () => emissive(0xff5040, 3.2)),
    offLamp: P.get('iv:offLamp', () => std(0x3a3a38, 0.3, 0.4))
  };
}

/** 구역마다 자기 정적 묶음을 갖도록 name 을 다르게 준다(예: 'iv:b'). 재질 모음(shareP)을 함께 쓰면 관 끝에서 한 번에 합칠 수 있다 */
export function makeCtx(kit: HallKit, name = 'iv:statics', shareP?: Palette): Ctx {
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

/** 네모 받침의 반 너비·반 깊이(plinthFor 와 같은 셈) */
export function boxHalf(s: Slot): [number, number] {
  const r = Math.min(s.r, 2.2);
  return [Math.min(1.3, r * 0.62), Math.min(0.8, r * 0.4)];
}

/** 자리(slot) 꼴대로 받침을 짓고 윗면 높이를 돌려준다(껍데기 전시대·작업자 공용). wall 은 받침 없이 0. **전시물은 이 높이 위에 놓는다** */
export function plinthFor(c: Ctx, s: Slot, glow?: THREE.Material): number {
  const r = Math.min(s.r, 2.2);
  if (s.plinth === 'round') {
    const h = 0.75;
    roundPlinth(c, s.pos[0], s.pos[1], Math.min(1.1, r * 0.6), h, true, glow);
    return h;
  }
  if (s.plinth === 'box') {
    const h = 0.8;
    const [hw, hd] = boxHalf(s);
    boxPlinth(c, s.pos[0], s.pos[1], hw, hd, h, true, glow);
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
    s.shadow.camera.far = 22;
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
    g.fillStyle = 'rgba(28,22,18,0.9)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? IV_COLOR);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#f7f1e6';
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
export function tag(text: string, h: number, color = IV_COLOR): THREE.Mesh {
  return tagSheet([{ text, pos: [0, 0, 0], color }], h);
}

/** 이름표 모으기: 정적 이름표는 구역마다 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로 */
/** 구역 제목 이름표 판(iv:a:tags ~ iv:d:tags). 체험 창에 제목이 있으니 체험하는 동안은 감춘다 — 화면 위에서 잘리거나 좁은 화면 단추에 가리지 않게 */
const TITLE_SHEETS = new Map<string, THREE.Mesh>();
function showTitles(on: boolean): void {
  for (const m of TITLE_SHEETS.values()) m.visible = on;
}

export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'iv:tags'): THREE.Mesh | null {
    if (!this.items.length) return null;
    const m = tagSheet(this.items, this.h);
    m.name = name;
    parent.add(m);
    if (/^iv:[a-d]:tags$/.test(name)) TITLE_SHEETS.set(name, m);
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

/** 글을 줄바꿈해 그리기(가운데 맞춤 가능). 돌려주는 값 = 쓴 줄 수 */
export function wrapFill(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, center = false, maxLines = 6): number {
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
  lines.slice(0, maxLines).forEach((l, i) => g.fillText(l, center ? x : x, y + i * lh));
  return Math.min(lines.length, maxLines);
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
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5 /* 둥근 모서리 밖이 검게 남지 않게 */, color: new THREE.Color(1, 1, 1).multiplyScalar(Math.min(1, 0.15 + glow)), toneMapped: false }));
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

/** 상자(가운데 [x,y,z], 크기 [w,h,d]) */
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
    py = Math.min(py, 5.8);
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

export const IV_CSS = `
.iv-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.iv-row .mk-btn{flex:1 1 auto;margin:0}
.iv-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.iv-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.iv-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.iv-res.info{display:block;background:rgba(224,123,57,.12);border:1px solid rgba(224,123,57,.5)}
.iv-res small{display:block;font-weight:700;opacity:.85;margin-top:3px}
.iv-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.8}
.iv-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(255,190,80,.14);border:1px solid rgba(255,190,80,.5)}
.iv-tip:empty{display:none}
.iv-count{margin:4px 0;font-weight:900;font-size:14px}
.mk-btn.iv-on{background:#e07b39;color:#fff;border-color:transparent}
.iv-cards{display:flex;flex-direction:column;gap:5px;margin:6px 0}
.iv-cards button,.iv-pick button,.iv-grid button{border-radius:9px;border:1px solid rgba(224,123,57,.5);background:rgba(224,123,57,.1);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:6px 8px;line-height:1.3;text-align:left;position:relative}
.iv-cards button{min-height:38px}
.iv-cards button small{display:block;font-size:11.5px;font-weight:700;opacity:.75;margin-top:2px}
.iv-cards button em,.iv-grid button em{font-style:normal;font-size:10.5px;font-weight:900;padding:1px 6px;border-radius:7px;margin-right:5px;background:rgba(63,158,110,.3)}
.iv-cards button em.book,.iv-grid button em.book{background:rgba(74,120,200,.3)}
.iv-cards button em.mine{background:rgba(226,165,44,.35)}
.iv-cards button.sel,.iv-pick button.sel,.iv-grid button.sel{border-color:#e07b39;background:rgba(224,123,57,.38)}
.iv-cards button.done{opacity:.5;border-color:rgba(110,210,140,.7);cursor:default}
.iv-cards button.good,.iv-grid button.good,.iv-pick button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.28)}
.iv-cards button.bad,.iv-grid button.bad,.iv-pick button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3);box-shadow:0 0 0 2px rgba(255,106,80,.5)}
.iv-pick{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.iv-pick button{flex:1 1 30%;min-height:40px;text-align:center}
.iv-grid{display:grid;grid-template-columns:5.4em 1fr 1fr;gap:4px;align-items:stretch;margin:4px 0}
.iv-grid b{font-size:13px;display:flex;flex-direction:column;justify-content:center;line-height:1.2}
.iv-grid b small{font-size:10.5px;font-weight:700;opacity:.7}
.iv-grid button{min-height:40px;font-size:12px;text-align:center}
.iv-grid button.none{opacity:.55}
.iv-grid .head{font-size:11.5px;font-weight:900;text-align:center;opacity:.8;align-self:end}
.iv-blink{animation:ivBlink 1s ease-in-out infinite}
@keyframes ivBlink{0%,100%{box-shadow:0 0 0 0 rgba(255,190,80,0)}50%{box-shadow:0 0 0 4px rgba(255,190,80,.85)}}
.iv-steps{display:flex;gap:4px;flex-wrap:wrap;margin:4px 0}
.iv-steps button{flex:1 1 22%;min-height:34px;border-radius:9px;border:1px solid rgba(224,123,57,.5);background:rgba(224,123,57,.1);color:inherit;font-weight:800;font-size:12.5px;cursor:pointer;padding:4px}
.iv-steps button.done{background:rgba(60,160,90,.32)}
.iv-steps button.on{outline:2px solid #ffbe50}
.iv-input{width:100%;box-sizing:border-box;padding:7px 9px;border-radius:9px;border:1px solid rgba(224,123,57,.5);background:rgba(255,255,255,.08);color:inherit;font-size:13.5px;margin:4px 0}
.iv-list{margin:4px 0;padding-left:18px;font-size:13px;line-height:1.5}
@media (max-width:760px){.iv-cards button{font-size:12px;min-height:34px}.iv-grid{grid-template-columns:4.6em 1fr 1fr}.iv-grid button{font-size:11.5px;padding:4px 3px;min-height:36px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.idea = '1';
  s.textContent = IV_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export type ResLine = { el: HTMLElement; set(kind: 'ok' | 'bad' | 'info' | '', text: string, why?: string): void; kind(): string; text(): string };

/** 결과 줄(ok 성공 · bad 실패 · info 안내). why 를 주면 아래 작은 글씨로 「까닭: …」 */
export function resultLine(parent: HTMLElement): ResLine {
  const d = el('div', 'iv-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  let t = '';
  return {
    el: d,
    set(kind, text, why): void {
      const full = why ? `${text}|${why}` : text;
      if (k === kind && t === full) return;
      k = kind;
      t = full;
      d.className = `iv-res ${kind}`;
      d.textContent = text;
      if (why) d.appendChild(el('small', '', `까닭: ${why}`));
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad') sfx('wrong');
    },
    kind: () => k,
    text: () => d.textContent ?? ''
  };
}

/** 쉬움/보통 고르기(ExpPanel.choices) + 설명 한 줄. 돌려준 set 으로 바꿀 수 있다 */
export function levelRow(p: ExpPanel, easyText: string, normalText: string, onPick: (easy: boolean) => void): { set(i: number): void } {
  const help = el('p', 'mk-exp-note', easyText);
  const ch = p.choices(UI.levels, (i) => {
    help.textContent = i === 0 ? easyText : normalText;
    onPick(i === 0);
  });
  p.body.appendChild(help);
  return {
    set(i) {
      ch.set(i);
      help.textContent = i === 0 ? easyText : normalText;
    }
  };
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
  const r = el('div', 'iv-row');
  const out = items.map(([label, f, primary]) => btn(r, label, f, !!primary));
  parent.appendChild(r);
  return out;
}

/** 창 안 사진 칸(사진 표에 이 전시대 사진이 있을 때만) */
export function photosInto(parent: HTMLElement, stationId: string): void {
  for (const p of photosFor(INV_PHOTOS, stationId)) {
    const f = photoFigure('inv', p, p.title);
    if (f) parent.appendChild(f);
  }
}

/**
 * 전시대 사진 액자(사진 표에 이 전시대 사진이 있을 때만): 받침 뒤(통로 반대쪽)에 세운 나무 기둥 위에 나란히 건다.
 * 액자는 사진을 읽은 뒤 비율을 고치므로 정적 묶음이 아니라 kit.root 에 단다(사진 하나 = 그리기 호출 4). 기둥은 정적 묶음.
 * back = 받침 가운데에서 뒤로 얼마나(m), y = 액자 가운데 높이. 돌려주는 값 = 건 사진 수
 */
export function photoStand(c: Ctx, s: Slot, o: { back?: number; y?: number; width?: number; side?: number } = {}): number {
  const list = photosFor(INV_PHOTOS, s.id).slice(0, 2);
  if (!list.length) return 0;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const rx = Math.cos(s.yaw);
  const rz = -Math.sin(s.yaw);
  const back = o.back ?? 1.05;
  const y = o.y ?? 1.95;
  const w = o.width ?? 0.62;
  const gap = w + 0.16;
  const side = o.side ?? 0;
  list.forEach((p, i) => {
    const off = side + (i - (list.length - 1) / 2) * gap;
    const x = s.pos[0] - fx * back + rx * off;
    const z = s.pos[1] - fz * back + rz * off;
    const fr = photoFrame('inv', p, { width: w, bright: c.bright, frameColor: 0x8a5a32 });
    if (!fr) return;
    fr.position.set(x, y, z);
    fr.rotation.y = s.yaw;
    c.kit.root.add(fr);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, y - 0.25, 0.05), c.M.woodDark);
    post.position.set(x - fx * 0.04, (y - 0.25) / 2, z - fz * 0.04);
    c.statics.add(post);
  });
  return list.length;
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
  /** 설명 글 아래에 더 붙일 것(함께 알아 둘 것·사진 칸 등) */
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
    showTitles(false);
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
    showTitles(true);
    this.s.exit?.();
  }
}

/** 받침 없는 전시대 등록(전시물·받침은 따로 지어 둔다) */
export function addStation(c: Ctx, o: { id: string; title: string; pos: [number, number]; exp?: Experience; desc?: string[]; reach?: number; bubbleY?: number; verb?: string }): void {
  c.kit.station({ id: o.id, title: o.title, pos: o.pos, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: o.reach ?? 3.0, bubbleY: o.bubbleY ?? 2.3, verb: o.verb, experience: o.exp, desc: o.desc });
}

/** 함께 알아 둘 것·사진 칸·더 보기를 창에 붙인다(전시대 공통 글 STATIONS 에서) */
export function infoInto(p: ExpPanel, t: StationText): void {
  if (t.also) {
    const a = el('p', 'tm-six-also');
    a.append(el('b', '', '함께 알아 둘 것'), el('span', '', t.also));
    p.body.appendChild(a);
  }
  photosInto(p.body, t.id);
  if (t.more) p.text(t.more, 'mk-exp-note');
}

/** 설명 카드 창(조작 없이 설명·사진). 체험 전시대도 build 로 조작 칸을 덧붙일 수 있다 */
export function infoExp(t: StationText, view: View, o: { build?: (x: ExperienceCtx, p: ExpPanel) => void; note?: 'simple' | 'size' | 'bigger' | 'exp' } = {}): Exp {
  return new Exp({
    title: t.title,
    line: t.line,
    desc: t.desc,
    view,
    orbit: [1.4, 6],
    build: (x, p) => o.build?.(x, p),
    after: (_x, p) => {
      if (o.note) p.body.appendChild(noteEl(o.note));
      infoInto(p, t);
    }
  });
}

export const ZONE_GLOW: Record<Slot['zone'], 'glowA' | 'glowB' | 'glowC' | 'glowD'> = { A: 'glowA', B: 'glowB', C: 'glowC', D: 'glowD' };
export const ZONE_COLOR: Record<Slot['zone'], number> = { A: A_COLOR, B: B_COLOR, C: C_COLOR, D: D_COLOR };

/**
 * 껍데기 전시대(아직 체험을 붙이지 않은 전시대의 최소 꼴): slot 꼴 받침 + 받침 위 제목 이름표 + 설명 카드(설명·함께 알아 둘 것·사진 칸) + 사진 액자.
 * 「준비 중」 같은 글은 보이지 않는다. 퀴즈 전시대(idea-quiz)는 주인이 d/quiz.ts 로 지어 두었다.
 */
export function shellStation(c: Ctx, s: Slot, tags: TagBag): void {
  const t = STATIONS[s.id];
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const color = ZONE_COLOR[s.zone];
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  tags.add(t.title, [s.pos[0] + fx * 0.02, top + 0.34, s.pos[1] + fz * 0.02], { yaw: s.yaw, color });
  if (t.part) tags.add(t.part, [s.pos[0] + fx * 0.02, top + 0.16, s.pos[1] + fz * 0.02], { yaw: s.yaw, color });
  photoStand(c, s);
  const exp = infoExp(t, slotView(s, top));
  addStation(c, { id: s.id, title: t.title, pos: [s.pos[0] + fx * 0.9, s.pos[1] + fz * 0.9], exp, reach: 2.6, bubbleY: top + 1.2, verb: t.verb ?? UI.look });
}

/** 전시대 틀 */
export interface Frame {
  /** 받침 윗면 높이(받침 도우미가 돌려준 값) */
  top: number;
  /** 앞(통로) 방향 */
  fx: number;
  fz: number;
  /** 모형 묶음(받침 윗면 가운데가 원점, 앞 +z — slot.yaw 로 돌렸다) */
  g: THREE.Group;
}

/** 받침 + 모형 묶음 + 제목·종류 이름표(모형 위 tagY) + 전시 조명 + 사진 액자 */
export function frame(c: Ctx, s: Slot, tags: TagBag, title: string, part: string | undefined, tagY = 1.3, o: { shadow?: boolean; photoY?: number } = {}): Frame {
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
  light(c, [x + fx * 2.2, 4.4, z + fz * 2.2], [x, top + 0.4, z], { intensity: 150, angle: 0.44, shadow: o.shadow });
  photoStand(c, s, { y: o.photoY });
  return { top, fx, fz, g };
}

/** 모형 좌표 → 바깥 좌표(카메라 시점용) */
export function world(f: Frame, p: [number, number, number]): [number, number, number] {
  const v = new THREE.Vector3(...p).applyMatrix4(new THREE.Matrix4().makeRotationY(f.g.rotation.y)).add(f.g.position);
  return [v.x, v.y, v.z];
}

/** 앞에서 비스듬히 내려다보는 시점 */
export function frontView(f: Frame, dist: number, h: number, ty: number, side = 0): View {
  return { pos: world(f, [side, h, dist]), target: world(f, [0, ty, 0]) };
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
    this.mesh.name = 'iv:marker';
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

/** 검증용 체험 훅(개발 중에만): 첫째 구역 체험은 window.__ideaA, ★ 작업실은 window.__ideaMatch */
export function setHook(name: string, h: unknown | null): void {
  if (!import.meta.env.DEV) return;
  const w = window as unknown as Record<string, unknown>;
  if (h) w[name] = h;
  else if (w[name]) delete w[name];
}

/** 카드 그림(글자 카드 텍스처 한 칸): 흰 종이 + 위 색 띠 + 글(줄바꿈) */
export function drawCard(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, text: string, color: number, sub = ''): void {
  g.fillStyle = '#fffaf0';
  roundRect(g, x + 2, y + 2, w - 4, h - 4, 14);
  g.fill();
  g.fillStyle = css(color);
  g.fillRect(x + 2, y + 2, w - 4, Math.round(h * 0.1));
  g.fillStyle = '#2a241e';
  g.textAlign = 'center';
  g.textBaseline = 'top';
  let fs = Math.round(h * 0.15);
  g.font = `800 ${fs}px ${FONT}`;
  while (fs > 12 && g.measureText(text).width > (w - 20) * 3) g.font = `800 ${--fs}px ${FONT}`;
  wrapFill(g, text, x + w / 2, y + h * 0.2, w - 22, fs * 1.22, true, 4);
  if (sub) {
    g.font = `700 ${Math.round(h * 0.1)}px ${FONT}`;
    g.fillStyle = css(color);
    g.fillText(sub, x + w / 2, y + h * 0.82);
  }
}
