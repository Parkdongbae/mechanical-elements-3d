// 표준과 적정 기술의 관 공통 도우미 — 주인(index·room·village/·d/quiz.ts)과 전시대 작업자(a/·b/·c/·d/)가 함께 쓴다.
// 이 파일은 주인 몫이다. 작업자는 고치지 말고, 모자라면 자기 폴더에 만들어 쓴다(필요하면 주인에게 보고).
// 본보기: 제조기술 박물관 기계와 공장의 관(src/tech/manu/halls/machine/common.ts · a/base.ts)과 같은 꼴·이름이다.
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 주인이 index.ts 에서 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 frame() 이 준 묶음 g)에 따로 붙인다.
//
// 들어 있는 것:
//   색: SC_COLOR(파랑)·SC_2(옅은 파랑)·구역색 A_COLOR(파랑)·B_COLOR(청록)·C_COLOR(황토)·D_COLOR(회보라)·OK_COLOR(초록)·BAD_COLOR(빨강)·WATER·SKY
//   재질 M: 받침(plinth·plinthTop)·빛 띠(glow·glowA~D)·벽(wall)·강철(steel·steelDark·chrome)·황동(brass)·고무(rubber)·플라스틱(plastic·plasticDark)·
//           나무(wood·woodDark·woodLight)·흙(earth)·풀(grass)·모래(sand)·질그릇(clay·clayDark)·물(water·mud)·유리(glass)·페트병(pet)·종이(paper·paperEdge)·
//           흰 칠(white)·파랑(blue)·초록(green)·빨강(red)·노랑(yellow)·주황(orange)·회색(gray)·검정(black)·신호 빛(sigG·sigY·sigR)
//   지을 때: addStatic·roundPlinth·boxPlinth·plinthFor·light·tag·tagSheet·TagBag·canvasTex·Board·rod·placeRod·disposeTree·collapseKeep·rigid
//            frame(받침 + 모형 묶음 + 이름표 + 조명)·world·frontView·box·cyl·Timeline·hangPhotos(전시대 뒤 사진 액자)
//   전시대: shellStation·infoExp·Exp·addStation·infoInto·photosInto
//   체험 창: ensureCss·el·btn·row·resultLine·levelRow·pickOn·fitView/focusFit·slotView·Marker·setHook
//   계산: smooth·clamp01·lerp·ease·rng
// 창 꾸밈 클래스는 「sc-」 로 시작한다(다른 관의 「mc-」 「cr-」 와 겹치지 않게). CSS 는 SC_CSS 를 ensureCss() 가 한 번 넣는다.
// 전역 `.mk-btn.is-on` 은 쓰지 않고 `.mk-btn.sc-on` 을 쓴다.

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
import { photoFigure, photoFrame, photosFor } from '../../../shared/photo';
import { SOC_PHOTOS } from '../../photos';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { STATIONS, UI, type StationText } from './data';
import { collapseStatics } from '../../../comm/halls/mergePanels';

/** 관 주제색: 파랑 + 옅은 파랑(registry 의 standard 색과 같다) */
export const SC_COLOR = 0x4a6fcc;
export const SC_2 = 0xdde6fb;
/** 구역 색: A 표준 파랑 → B 맞춤 청록 → C 마을 황토 → D 견줌 회보라 */
export const A_COLOR = 0x4a7fd6;
export const B_COLOR = 0x2f9aa8;
export const C_COLOR = 0xc98a3c;
export const D_COLOR = 0x7d6bb8;
/** 맞음·맞지 않음 표시색 */
export const OK_COLOR = 0x3fae5c;
export const BAD_COLOR = 0xe0483a;
export const WATER = 0x4f9ad8;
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
    plinth: P.get('sc:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1c1f26, rough: 0.35 }))),
    plinthTop: P.get('sc:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x14161b, 0.3, 0.25))),
    glow: P.get('sc:glow', () => emissive(SC_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('sc:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('sc:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('sc:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    glowD: P.get('sc:glowD', () => emissive(D_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('sc:frame', () => darkMetal({ color: 0x2b2d33, rough: 0.4 })),
    can: P.get('sc:can', () => darkMetal({ color: 0x151619 })),
    lens: P.get('sc:lens', () => emissive(0xfff4e6, 6)),
    wall: P.get('sc:wall', () => std(bright ? 0xeef1f6 : 0x3a3f4a, 0.0, 0.9)),
    steel: P.get('sc:steel', () => std(bright ? 0x8a9096 : 0x646a70, 0.85, 0.36)),
    steelDark: P.get('sc:steelDark', () => std(0x2b2d30, 0.75, 0.5)),
    chrome: P.get('sc:chrome', () => std(0xd5d9de, 1.0, 0.18)),
    brass: P.get('sc:brass', () => std(0xc9a24a, 0.9, 0.3)),
    rubber: P.get('sc:rubber', () => std(0x222222, 0.0, 0.8)),
    plastic: P.get('sc:plastic', () => std(0xeceff2, 0.0, 0.45)),
    plasticDark: P.get('sc:plasticDark', () => std(0x34383f, 0.0, 0.5)),
    wood: P.get('sc:wood', () => std(0x8a5a32, 0.0, 0.62)),
    woodDark: P.get('sc:woodDark', () => std(0x4e3019, 0.0, 0.6)),
    woodLight: P.get('sc:woodLight', () => std(0xc49a64, 0.0, 0.6)),
    earth: P.get('sc:earth', () => std(bright ? 0xb8915e : 0x7a5c3a, 0.0, 0.95)),
    grass: P.get('sc:grass', () => std(0x7a9a4a, 0.0, 0.9)),
    sand: P.get('sc:sand', () => std(0xd8bf8a, 0.0, 0.95)),
    clay: P.get('sc:clay', () => std(0xb5653a, 0.0, 0.85)),
    clayDark: P.get('sc:clayDark', () => std(0x8a4526, 0.0, 0.85)),
    water: P.get('sc:water', () => new THREE.MeshStandardMaterial({ color: WATER, metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.75, emissive: 0x153a5a, emissiveIntensity: bright ? 0.2 : 0.5 })),
    mud: P.get('sc:mud', () => new THREE.MeshStandardMaterial({ color: 0x8a6a3e, metalness: 0.05, roughness: 0.4, transparent: true, opacity: 0.88 })),
    glass: P.get('sc:glass', () => new THREE.MeshStandardMaterial({ color: 0xcfe2ee, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false })),
    pet: P.get('sc:pet', () => new THREE.MeshStandardMaterial({ color: 0xdff0f6, metalness: 0.0, roughness: 0.1, transparent: true, opacity: 0.35, depthWrite: false })),
    paper: P.get('sc:paper', () => std(0xf6f3ea, 0.0, 0.85)),
    paperEdge: P.get('sc:paperEdge', () => std(0xd9d3c4, 0.0, 0.85)),
    white: P.get('sc:white', () => std(0xf1ede6, 0.05, 0.5)),
    blue: P.get('sc:blue', () => std(0x2f5f9a, 0.35, 0.45)),
    green: P.get('sc:green', () => std(0x2f7a4a, 0.35, 0.45)),
    red: P.get('sc:red', () => std(0xb4462e, 0.3, 0.5)),
    yellow: P.get('sc:yellow', () => std(0xe8b923, 0.2, 0.5)),
    orange: P.get('sc:orange', () => std(0xd9772e, 0.3, 0.5)),
    gray: P.get('sc:gray', () => std(0x8c9097, 0.2, 0.6)),
    black: P.get('sc:black', () => std(0x1b1c1f, 0.2, 0.6)),
    /** 신호 빛(켜진 빛) */
    sigG: P.get('sc:sigG', () => emissive(0x3fe07a, 3)),
    sigY: P.get('sc:sigY', () => emissive(0xffc93a, 3)),
    sigR: P.get('sc:sigR', () => emissive(0xff4a3a, 3)),
    /** 꺼진 빛 */
    sigOff: P.get('sc:sigOff', () => std(0x2a2c30, 0.2, 0.4))
  };
}

/** 구역마다 자기 정적 묶음을 갖도록 name 을 다르게 준다(예: 'sc:b'). 재질 모음을 함께 쓰면(shareP) 끝에서 한 번에 합칠 수 있다 */
export function makeCtx(kit: HallKit, name = 'sc:statics', shareP?: Palette): Ctx {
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

/** 네모 받침(정적 묶음). 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h. 받침 둘레 아래에 빛 띠 */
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

/**
 * 자리(slot) 꼴대로 받침을 짓고 윗면 높이를 돌려준다. 모형은 반드시 이 높이 위에 놓는다(받침에 박히지 않게).
 *   round 둥근(반지름 ≤ 1.1, 높이 0.75) · box 네모(1.6 × 1.0, 높이 0.8) · wide 넓은 탁자(2.6 × 1.2, 높이 0.78) · wall 받침 없음(0)
 * 북쪽 줄(yaw 0)과 남쪽 줄(yaw π)만 쓰므로 반 너비는 x, 반 깊이는 z 다.
 */
export function plinthFor(c: Ctx, s: Slot, glow?: THREE.Material): number {
  const r = Math.min(s.r, 2.4);
  if (s.plinth === 'round') {
    const h = 0.75;
    roundPlinth(c, s.pos[0], s.pos[1], Math.min(1.1, r * 0.6), h, true, glow);
    return h;
  }
  if (s.plinth === 'box') {
    const h = 0.8;
    boxPlinth(c, s.pos[0], s.pos[1], Math.min(0.8, r * 0.4), Math.min(0.5, r * 0.25), h, true, glow);
    return h;
  }
  if (s.plinth === 'wide') {
    const h = 0.78;
    boxPlinth(c, s.pos[0], s.pos[1], Math.min(1.3, r * 0.56), Math.min(0.6, r * 0.27), h, true, glow);
    return h;
  }
  return 0;
}

/** 받침 윗면 크기(반 너비·반 깊이, m) — 모형을 받침 안에 맞출 때 */
export function plinthSize(s: Slot): { hw: number; hd: number } {
  const r = Math.min(s.r, 2.4);
  if (s.plinth === 'round') {
    const rr = Math.min(1.1, r * 0.6);
    return { hw: rr, hd: rr };
  }
  if (s.plinth === 'box') return { hw: Math.min(0.8, r * 0.4), hd: Math.min(0.5, r * 0.25) };
  if (s.plinth === 'wide') return { hw: Math.min(1.3, r * 0.56), hd: Math.min(0.6, r * 0.27) };
  return { hw: 0, hd: 0 };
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
    // 비치지 않게: 조금만 비쳐도 등 아래 흰 탁자 위에서 회색으로 떠 글자가 흐려진다
    g.fillStyle = 'rgb(18,20,26)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? SC_COLOR);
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
export function tag(text: string, h: number, color = SC_COLOR): THREE.Mesh {
  return tagSheet([{ text, pos: [0, 0, 0], color }], h);
}

/** 이름표 모으기: 정적 이름표는 구역마다 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로. 눈높이 글씨는 h 0.09(제목)·0.065(부품) 이상 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'sc:tags'): THREE.Mesh | null {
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

/**
 * 그림판(캔버스로 그리고 다시 그릴 수 있는 판). 앞면 +z, 가운데가 원점. 조명을 받지 않는 재질(toneMapped 끔)이라
 * 밝은/어두운 모드 모두 그린 색 그대로 읽히고 전시 조명 반사로 글이 옅어지지 않는다.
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

// ───────── 전시대 틀(받침 + 모형 묶음 + 이름표 + 조명) ─────────

export interface Frame {
  /** 받침 윗면 높이(plinthFor 가 돌려준 값) */
  top: number;
  /** 앞(통로) 방향 */
  fx: number;
  fz: number;
  /** 모형 묶음(받침 윗면 가운데가 원점, 앞 +z — slot.yaw 로 돌려 둠). 움직이는 것은 여기에 */
  g: THREE.Group;
}

export const ZONE_GLOW: Record<Slot['zone'], 'glowA' | 'glowB' | 'glowC' | 'glowD'> = { A: 'glowA', B: 'glowB', C: 'glowC', D: 'glowD' };
export const ZONE_COLOR: Record<Slot['zone'], number> = { A: A_COLOR, B: B_COLOR, C: C_COLOR, D: D_COLOR };

/** 받침 + 모형 묶음 + 제목·부품 이름표(모형 위 tagY) + 전시 조명 하나 */
export function frame(c: Ctx, s: Slot, tags: TagBag, title: string, part: string | undefined, tagY = 1.3, shadow = false): Frame {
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
  light(c, [x + fx * 2.0, 5.2, z + fz * 2.0], [x, top + 0.45, z], { intensity: 170, angle: 0.42, shadow });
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

/**
 * 전시대 뒤(벽 쪽)에 이 전시대의 사진 액자를 건다(사진 표 SOC_PHOTOS 의 station 이 slot.id 인 것). 사진이 없으면 아무것도 하지 않는다.
 * 액자는 받침 뒤 back m 에 세운 얇은 판 위, 눈높이 y 에 나란히 걸린다(앞 = 통로). 액자는 정적 묶음에 넣지 않는다(사진을 읽은 뒤 비율을 고치므로).
 */
export function hangPhotos(c: Ctx, s: Slot, o: { back?: number; y?: number; width?: number; ids?: string[] } = {}): THREE.Group[] {
  const list = photosFor(SOC_PHOTOS, s.id).filter((p) => !o.ids || o.ids.includes(p.id));
  if (!list.length) return [];
  const back = o.back ?? Math.min(s.r - 0.15, 1.05);
  const W = o.width ?? 0.62;
  const gap = 0.14;
  const n = list.length;
  const [x, z] = s.pos;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  // 옆 방향(앞에서 볼 때 오른쪽 = +x 쪽 회전)
  const rx = Math.cos(s.yaw);
  const rz = -Math.sin(s.yaw);
  const y = o.y ?? 1.72;
  const span = n * W + (n - 1) * gap;
  // 세운 판(정적)
  const bx = x - fx * back;
  const bz = z - fz * back;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(span + 0.24, 1.0, 0.05), c.M.plinth);
  panel.position.set(bx - fx * 0.03, y - 0.02, bz - fz * 0.03);
  panel.rotation.y = s.yaw;
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, y - 0.5, 0.08), c.M.frame);
  leg.position.set(bx - fx * 0.03, (y - 0.5) / 2, bz - fz * 0.03);
  c.statics.add(panel, leg);
  const out: THREE.Group[] = [];
  list.forEach((p, i) => {
    const fr = photoFrame('soc', p, { width: W, bright: c.bright });
    if (!fr) return;
    const off = -span / 2 + W / 2 + i * (W + gap);
    fr.position.set(bx + rx * off, y, bz + rz * off);
    fr.rotation.y = s.yaw;
    c.kit.root.add(fr);
    out.push(fr);
  });
  return out;
}

// ───────── 체험 창 도우미(DOM) ─────────

export const SC_CSS = `
.sc-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.sc-row .mk-btn{flex:1 1 auto;margin:0}
.sc-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.sc-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.sc-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.sc-res.info{display:block;background:rgba(74,111,204,.12);border:1px solid rgba(74,111,204,.5)}
.sc-cv{width:100%;display:block;margin:4px 0;border-radius:8px}
.sc-cards{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0}
.sc-cards .col{display:flex;flex-direction:column;gap:5px}
.sc-cards button,.sc-card{text-align:left;border-radius:9px;border:1px solid rgba(74,111,204,.45);background:rgba(74,111,204,.1);color:inherit;font-size:13px;font-weight:800;padding:7px 8px;cursor:pointer;line-height:1.3;min-height:36px;position:relative}
.sc-cards button.sel,.sc-card.sel{border-color:#4a6fcc;background:rgba(74,111,204,.35)}
.sc-cards button.done,.sc-card.done{opacity:.55;border-color:rgba(110,210,140,.7);background:rgba(60,160,90,.18);cursor:default}
.sc-cards button.bad,.sc-card.bad{border-color:#ff6a50;background:rgba(220,70,50,.25)}
.sc-cards button i,.sc-card i{display:block;font-style:normal;font-size:11px;font-weight:700;opacity:.65;margin-top:2px}
.sc-blink{animation:scBlink 1s ease-in-out infinite}
@keyframes scBlink{0%,100%{box-shadow:0 0 0 0 rgba(255,190,80,0)}50%{box-shadow:0 0 0 4px rgba(255,190,80,.85)}}
.sc-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.8}
.sc-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(255,190,80,.14);border:1px solid rgba(255,190,80,.5)}
.sc-tip:empty{display:none}
.sc-grid2{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:4px 0}
.sc-grid2 .mk-btn{margin:0;min-height:40px}
.sc-grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin:4px 0}
.sc-grid3 .mk-btn{margin:0;min-height:40px;padding:4px}
.mk-btn.sc-on{background:#4a6fcc;color:#fff;border-color:transparent}
.sc-tabs{display:flex;gap:4px;flex-wrap:wrap;margin:4px 0 8px}
.sc-tabs button{flex:1 1 22%;min-height:34px;border-radius:9px;border:1px solid rgba(74,111,204,.5);background:rgba(74,111,204,.08);color:inherit;font-weight:800;font-size:12.5px;cursor:pointer;padding:4px}
.sc-tabs button.on{background:#4a6fcc;color:#fff;border-color:transparent}
.sc-tabs button.done{box-shadow:inset 0 -3px 0 rgba(110,210,140,.9)}
.sc-steps{display:flex;gap:4px;flex-wrap:wrap;margin:4px 0}
.sc-steps button{flex:1 1 18%;min-height:34px;border-radius:9px;border:1px solid rgba(201,138,60,.5);background:rgba(201,138,60,.1);color:inherit;font-weight:800;font-size:12px;cursor:pointer;padding:4px}
.sc-steps button.done{background:rgba(60,160,90,.32)}
.sc-steps button.on{outline:2px solid #ffbe50}
.sc-steps button:disabled{opacity:.4;cursor:default}
.sc-cells{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:4px 0}
.sc-cells div{border-radius:8px;padding:5px 7px;background:rgba(255,255,255,.07);font-size:13px;line-height:1.35}
.sc-cells div b{display:block;font-size:11px;opacity:.7}
.sc-input{width:100%;box-sizing:border-box;border-radius:9px;border:1px solid rgba(74,111,204,.5);background:rgba(0,0,0,.15);color:inherit;font-size:14px;padding:8px;margin:4px 0}
.sc-table{width:100%;border-collapse:collapse;font-size:13px;margin:6px 0}
.sc-table th,.sc-table td{border:1px solid rgba(128,128,128,.35);padding:5px 6px;vertical-align:top;line-height:1.4}
.sc-table th{background:rgba(74,111,204,.18)}
.sc-count{margin:4px 0;font-weight:900;font-size:14px}
@media (max-width:760px){.sc-cards{grid-template-columns:1fr}.sc-cards button,.sc-card{font-size:12px;min-height:32px}.sc-grid2 .mk-btn,.sc-grid3 .mk-btn{min-height:36px;font-size:13px}.sc-tabs button{font-size:11.5px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.standard = '1';
  s.textContent = SC_CSS;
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
  const d = el('div', 'sc-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      k = kind;
      d.className = `sc-res ${kind}`;
      d.textContent = text;
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad') sfx('wrong');
    },
    kind: () => k
  };
}

/** 쉬움/보통 고르기(ExpPanel.choices) + 설명 한 줄 */
export function levelRow(p: ExpPanel, easyText: string, normalText: string, onPick: (easy: boolean) => void, parent?: HTMLElement): void {
  const help = el('p', 'mk-exp-note', easyText);
  const ch = p.choices(UI.levels, (i) => {
    help.textContent = i === 0 ? easyText : normalText;
    onPick(i === 0);
  });
  if (parent) parent.appendChild(ch.el);
  (parent ?? p.body).appendChild(help);
}

/** 탭 줄(한 체험 안의 여러 칸) — 돌려준 set(i) 로 코드에서 바꾼다 */
export function tabRow(parent: HTMLElement, labels: string[], onPick: (i: number) => void, start = 0): { el: HTMLElement; set(i: number): void; done(i: number, on?: boolean): void; buttons: HTMLButtonElement[] } {
  const r = el('div', 'sc-tabs');
  const bs = labels.map((l, i) => {
    const b = el('button', '', l);
    b.type = 'button';
    b.addEventListener('click', () => set(i));
    r.appendChild(b);
    return b;
  });
  const set = (i: number): void => {
    bs.forEach((b, k) => b.classList.toggle('on', k === i));
    onPick(i);
  };
  bs.forEach((b, k) => b.classList.toggle('on', k === start));
  parent.appendChild(r);
  return { el: r, set, done: (i, on = true) => bs[i]?.classList.toggle('done', on), buttons: bs };
}

/** 단추 한 줄 */
export function row(parent: HTMLElement, items: [string, () => void, boolean?][]): HTMLButtonElement[] {
  const r = el('div', 'sc-row');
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

/** 창 안 사진 칸(사진 표에 이 전시대 사진이 있을 때만) */
export function photosInto(parent: HTMLElement, stationId: string): void {
  for (const p of photosFor(SOC_PHOTOS, stationId)) {
    const f = photoFigure('soc', p, p.title);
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

/** 받침 없는 전시대 등록(전시물·받침은 따로 지어 둔다). 전시대 하나에 한 번만 부른다 */
export function addStation(c: Ctx, o: { id: string; title: string; pos: [number, number]; exp?: Experience; desc?: string[]; reach?: number; bubbleY?: number; verb?: string }): void {
  c.kit.station({ id: o.id, title: o.title, pos: o.pos, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: o.reach ?? 2.8, bubbleY: o.bubbleY ?? 2.2, verb: o.verb, experience: o.exp, desc: o.desc });
}

/** 받침 앞(통로 쪽) 전시대 자리 — addStation 의 pos 로 쓴다 */
export function standPos(s: Slot, d = 1.0): [number, number] {
  return [s.pos[0] + Math.sin(s.yaw) * d, s.pos[1] + Math.cos(s.yaw) * d];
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

/**
 * 껍데기 전시대(아직 체험을 붙이지 않은 전시대의 최소 꼴): slot 꼴 받침 + 받침 위 제목 이름표 + 설명 카드.
 * 「준비 중」 같은 글은 보이지 않는다.
 */
export function shellStation(c: Ctx, s: Slot, tags: TagBag): void {
  const t = STATIONS[s.id];
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const color = ZONE_COLOR[s.zone];
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  tags.add(t.title, [s.pos[0] + fx * 0.02, top + 0.34, s.pos[1] + fz * 0.02], { yaw: s.yaw, color });
  if (t.part) tags.add(t.part, [s.pos[0] + fx * 0.02, top + 0.2, s.pos[1] + fz * 0.02], { yaw: s.yaw, color });
  const exp = infoExp(t, slotView(s, top), color);
  addStation(c, { id: s.id, title: t.title, pos: standPos(s, 0.9), exp, reach: 2.6, bubbleY: top + 1.2, verb: t.verb ?? UI.look });
}

/** collapseStatics 는 남길 것을 모르므로, 움직이는 직속 자식을 잠시 떼었다 붙인다(모형 안 정적 부품을 재질별로 합칠 때) */
export function collapseKeep(grp: THREE.Group, keep: THREE.Object3D[]): void {
  const off = keep.filter((o) => o.parent === grp);
  for (const o of off) grp.remove(o);
  collapseStatics(grp);
  for (const o of off) grp.add(o);
}

/** 함께 움직이는 묶음 안의 무늬 없는 부품들을 재질이 달라도 한 메시로 합친다. 따로 움직이거나 숨기거나 재질이 바뀌는 부품은 keep 에 */
export function rigid(groups: THREE.Object3D[], keep: THREE.Object3D[] = []): void {
  for (const g of groups) {
    const off = keep.filter((o) => o.parent === g);
    for (const o of off) g.remove(o);
    collapseStatics(g);
    for (const o of off) g.add(o);
  }
}

/** 실패 자리를 짚는 붉은 고리(깊이 검사 없이 늘 보임, 깜박임). parent 좌표계의 pos 에 놓는다 */
export class Marker {
  readonly mesh: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  constructor(r = 0.08) {
    this.mat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.9, depthTest: false });
    this.mesh = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.16, 8, 28), this.mat);
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    this.mesh.name = 'sc:marker';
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

/** 검증용 체험 훅(개발 중에만): 전시대 체험은 window.__scSt[전시대 id] 에, ★ 는 window.__scVillage */
export function setHook(name: string, h: unknown | null): void {
  if (!import.meta.env.DEV) return;
  const w = window as unknown as Record<string, unknown>;
  if (h) w[name] = h;
  else if (w[name]) delete w[name];
}

/** 전시대 체험 상태 훅: window.__scSt['standard-fit'] = { state(), ... } (개발 중에만) */
export function stationHook(id: string, h: unknown | null): void {
  if (!import.meta.env.DEV) return;
  const w = window as unknown as { __scSt?: Record<string, unknown> };
  w.__scSt ??= {};
  if (h) w.__scSt[id] = h;
  else delete w.__scSt[id];
}
