// 문제 해결의 관 공통 도우미 — 주인(index·room·bridge/·d/quiz.ts)과 구역 작업자(a/·b/·c/·d/)가 함께 쓴다(본보기: 제조기술 박물관 기계와 공장의 관 common.ts).
// 이 파일은 주인 몫이다. 구역 작업자는 고치지 말고, 모자라면 자기 폴더에 만들어 쓴다(필요하면 주인에게 보고).
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 주인이 index.ts 에서 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다. 같은 꼴이 여럿인 것은 InstancedMesh 나 rigid() 로 한 번에 그린다.
//
// 들어 있는 것:
//   색: SV_COLOR(보라)·SV_2(옅은 보라)·구역색 A_COLOR(주황)·B_COLOR(하늘)·C_COLOR(초록)·D_COLOR(장미)·PUSH(눌림 빨강)·PULL(당김 파랑)·OK_GREEN·BAD_RED
//   재질 M: 받침(plinth·plinthTop)·빛 띠(glow·glowA~D)·틀(frame)·나무(wood·woodDark·woodLight)·합판(ply)·칠판(chalk)·코르크(cork)·종이(paper·paperB 옅은 색 종이)·
//           골판지(card)·테이프(tape)·강철(steel)·빨강·파랑·노랑·초록·흰 칠·플라스틱(plastic)·고무(rubber)·눌림(push)·당김(pull)·켜짐(on)
//   지을 때: addStatic·roundPlinth·boxPlinth·plinthFor·light(전시 조명)·tag·tagSheet·TagBag(이름표 모으기)·canvasTex·Board(다시 그리는 그림판)·rod·placeRod·
//            disposeTree·collapseKeep·rigid·Arrow3(힘 화살표)·photoAt(3D 사진 액자)
//   전시대: shellStation(받침 + 이름표 + 설명 카드)·infoExp·Exp·addStation·infoInto·photosInto
//   체험 창: ensureCss·el·btn·resultLine·levelRow(쉬움/보통)·pickOn(화면 눌러 맞히기)·fitView/focusFit·slotView·Marker·setHook
//   계산: smooth·clamp01·lerp·ease·rng
// 창 꾸밈 클래스는 「sv-」 로 시작한다. CSS 는 SV_CSS 를 ensureCss() 가 한 번 넣는다(tech.css 는 건드리지 않는다). 재질 이름은 「sv:」.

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

/** 관 주제색: 보라 + 옅은 보라(registry 의 solve 색과 같다) */
export const SV_COLOR = 0x8a58c0;
export const SV_2 = 0xebdff7;
/** 구역 색: A 주황(문제 알아내기) → B 하늘(생각 넓히고 좁히기) → C 초록(그리고 만들기) → D 장미(생각해 보기) */
export const A_COLOR = 0xe08a3c;
export const B_COLOR = 0x3f95d6;
export const C_COLOR = 0x3aa56a;
export const D_COLOR = 0xc85a86;
/** 힘 화살표: 누르는 힘 = 빨강, 당기는 힘 = 파랑(건설 박물관 아치 관과 같은 약속) */
export const PUSH = 0xe0443a;
export const PULL = 0x2f7fe0;
export const OK_GREEN = 0x3fbf6a;
export const BAD_RED = 0xff3a2a;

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
    plinth: P.get('sv:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1f1c22, rough: 0.35 }))),
    plinthTop: P.get('sv:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x151318, 0.3, 0.25))),
    glow: P.get('sv:glow', () => emissive(SV_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('sv:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('sv:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('sv:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    glowD: P.get('sv:glowD', () => emissive(D_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('sv:frame', () => darkMetal({ color: 0x2d2b2e, rough: 0.4 })),
    can: P.get('sv:can', () => darkMetal({ color: 0x161517 })),
    lens: P.get('sv:lens', () => emissive(0xfff4e6, 6)),
    tube: P.get('sv:tube', () => emissive(0xf4f8ff, bright ? 2.2 : 3.6)),
    /** 나무(작업대·책상) */
    wood: P.get('sv:wood', () => std(0xa8794a, 0.0, 0.6)),
    woodDark: P.get('sv:woodDark', () => std(0x5a3a22, 0.0, 0.6)),
    woodLight: P.get('sv:woodLight', () => std(0xd8b484, 0.0, 0.6)),
    /** 합판(작업대 윗면) */
    ply: P.get('sv:ply', () => std(0xe2c99c, 0.0, 0.7)),
    /** 초록 칠판 */
    chalk: P.get('sv:chalk', () => std(bright ? 0x2f5a44 : 0x24463a, 0.0, 0.9)),
    cork: P.get('sv:cork', () => std(0xb98a58, 0.0, 0.95)),
    paper: P.get('sv:paper', () => std(0xf6f2e8, 0.0, 0.85)),
    paperB: P.get('sv:paperB', () => std(0xe9dcc2, 0.0, 0.85)),
    /** 골판지 */
    card: P.get('sv:card', () => std(0xb88a56, 0.0, 0.85)),
    tape: P.get('sv:tape', () => new THREE.MeshStandardMaterial({ color: 0xf0e6b8, roughness: 0.35, transparent: true, opacity: 0.85 })),
    steel: P.get('sv:steel', () => std(bright ? 0x8f969c : 0x6a7076, 0.85, 0.35)),
    steelDark: P.get('sv:steelDark', () => std(0x2e3134, 0.7, 0.5)),
    red: P.get('sv:red', () => std(0xc8463a, 0.1, 0.5)),
    blue: P.get('sv:blue', () => std(0x2f63b0, 0.1, 0.5)),
    yellow: P.get('sv:yellow', () => std(0xe8b923, 0.1, 0.5)),
    green: P.get('sv:green', () => std(0x2f8a52, 0.1, 0.5)),
    purple: P.get('sv:purple', () => std(SV_COLOR, 0.1, 0.5)),
    white: P.get('sv:white', () => std(0xf1eee8, 0.05, 0.5)),
    plastic: P.get('sv:plastic', () => std(0x3a3f48, 0.1, 0.45)),
    rubber: P.get('sv:rubber', () => std(0x222222, 0.0, 0.8)),
    /** 힘 화살표(빛나는 색 — 어두운 방에서도 읽히게) */
    push: P.get('sv:push', () => new THREE.MeshStandardMaterial({ color: PUSH, emissive: PUSH, emissiveIntensity: 0.55, roughness: 0.5 })),
    pull: P.get('sv:pull', () => new THREE.MeshStandardMaterial({ color: PULL, emissive: PULL, emissiveIntensity: 0.55, roughness: 0.5 })),
    /** 켜진 칸(초록 빛) */
    on: P.get('sv:on', () => emissive(OK_GREEN, bright ? 1.6 : 2.6))
  };
}

/** 구역마다 자기 정적 묶음을 갖도록 name 을 다르게 준다(예: 'sv:b') */
export function makeCtx(kit: HallKit, name = 'sv:statics', shareP?: Palette): Ctx {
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
  const top = new THREE.Mesh(new THREE.CircleGeometry(r - e - 0.01, 40), c.M.plinthTop);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, h + 0.003, z);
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

/**
 * 자리(slot) 꼴대로 받침을 짓고 윗면 높이를 돌려준다(껍데기 전시대·작업자 공용). wall 은 받침 없이 0.
 * **전시물은 이 함수가 돌려준 높이 위에 놓는다**(따로 짐작하지 않는다).
 */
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

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). 그림자는 쓰지 않는다 */
export function light(c: Ctx, from: [number, number, number], to: [number, number, number], o: { color?: number; intensity?: number; angle?: number } = {}): THREE.SpotLight {
  const color = o.color ?? 0xfff2e2;
  const angle = o.angle ?? 0.32;
  const s = new THREE.SpotLight(color, (o.intensity ?? 140) * 2.2, 0, angle, 0.5, 2);
  s.position.set(...from);
  s.target.position.set(...to);
  c.kit.root.add(s, s.target);
  const fix = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.24, 12), c.M.can);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), c.M.lens);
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
    // 불투명하게 — 조금이라도 비치면 밝게 빛 받은 흰 받침 앞에서 회색으로 옅어진다
    g.fillStyle = '#16121a';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? SV_COLOR);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#f6f2fa';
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
export function tag(text: string, h: number, color = SV_COLOR): THREE.Mesh {
  return tagSheet([{ text, pos: [0, 0, 0], color }], h);
}

/** 이름표 모으기: 정적 이름표는 구역마다 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로. 글자 높이는 눈높이에서 읽히게 0.09 m 이상 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'sv:tags'): THREE.Mesh | null {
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
 * 그림판(캔버스로 그리고 다시 그릴 수 있는 판). 앞면 +z, 가운데가 원점.
 * 조명을 받지 않는 재질이라 밝은/어두운 모드 모두 그린 색 그대로 읽힌다(판 글이 전시 조명 반사로 옅어지지 않게).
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

/** 판 글 한 장(움직이지 않는 그림판 — 조명을 받지 않음). 앞면 +z */
export function flatBoard(w: number, h: number, pw: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void): THREE.Mesh {
  const ph = Math.round((pw * h) / w);
  return new Board(pw, ph, w, h, draw, 0.85).mesh;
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

// ───────── 힘 화살표(누르는 힘 = 빨강, 당기는 힘 = 파랑) ─────────

const UP = new THREE.Vector3(0, 1, 0);
const A_SHAFT = new THREE.CylinderGeometry(1, 1, 1, 8);
const A_HEAD = new THREE.ConeGeometry(1, 1, 12);

/** 3D 화살표 하나(몸통 + 머리, 머리가 to 쪽). 같은 꼴을 함께 쓴다. set 으로 다시 놓고 visible 로 숨긴다 */
export class Arrow3 {
  readonly group = new THREE.Group();
  private shaft: THREE.Mesh;
  private head: THREE.Mesh;
  constructor(mat: THREE.Material, private r = 0.02) {
    this.shaft = new THREE.Mesh(A_SHAFT, mat);
    this.head = new THREE.Mesh(A_HEAD, mat);
    this.group.add(this.shaft, this.head);
  }
  set(from: THREE.Vector3, to: THREE.Vector3, r = this.r): this {
    const d = to.clone().sub(from);
    const len = d.length();
    if (len < 1e-5) {
      this.group.visible = false;
      return this;
    }
    d.divideScalar(len);
    const headL = Math.min(r * 4.2, len * 0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d);
    this.shaft.position.copy(from).addScaledVector(d, (len - headL) / 2);
    this.shaft.quaternion.copy(q);
    this.shaft.scale.set(r, Math.max(1e-4, len - headL), r);
    this.head.position.copy(from).addScaledVector(d, len - headL / 2);
    this.head.quaternion.copy(q);
    this.head.scale.set(r * 2.6, headL, r * 2.6);
    return this;
  }
  get visible(): boolean {
    return this.group.visible;
  }
  set visible(v: boolean) {
    this.group.visible = v;
  }
}

/** 버리기(체험 중 따로 만든 것) — 화살표 공용 꼴은 버리지 않는다 */
export function disposeTree(o: THREE.Object3D): void {
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.geometry && m.geometry !== A_SHAFT && m.geometry !== A_HEAD) m.geometry.dispose();
  });
  o.removeFromParent();
}

// ───────── 사진 ─────────

/** 3D 사진 액자(사진 표 id 로). 정적 묶음이 아니라 kit.root 에 단다(사진은 늦게 읽혀 합칠 수 없다). 없으면 null */
export function photoAt(c: Ctx, photoId: string, pos: [number, number, number], yaw: number, width = 0.9): THREE.Group | null {
  const f = photoFrame('soc', findPhoto(SOC_PHOTOS, photoId), { width, bright: c.bright, frameColor: 0x8a6fb0 });
  if (!f) return null;
  f.position.set(...pos);
  f.rotation.y = yaw;
  c.kit.root.add(f);
  return f;
}

/** 창 안 사진 칸(사진 표에 이 전시대 사진이 있을 때만) */
export function photosInto(parent: HTMLElement, stationId: string): void {
  for (const p of photosFor(SOC_PHOTOS, stationId)) {
    const f = photoFigure('soc', p, p.title);
    if (f) parent.appendChild(f);
  }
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
    py = Math.min(py, 5.4);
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

export const SV_CSS = `
.sv-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.sv-row .mk-btn{flex:1 1 auto;margin:0}
.sv-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.sv-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.sv-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.sv-res.info{display:block;background:rgba(138,88,192,.14);border:1px solid rgba(160,120,210,.55)}
.sv-cv{width:100%;display:block;margin:4px 0;border-radius:8px;touch-action:none}
.sv-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.85}
.sv-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(255,190,80,.14);border:1px solid rgba(255,190,80,.5)}
.sv-tip:empty{display:none}
.sv-pick{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.sv-pick button,.sv-slots button{border-radius:9px;border:1px solid rgba(160,120,210,.55);background:rgba(138,88,192,.12);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:6px 7px;line-height:1.3;text-align:left}
.sv-pick button{flex:1 1 30%;min-height:38px}
.sv-pick button.sel{background:rgba(138,88,192,.5);border-color:#b48ae0}
.sv-pick button.used{opacity:.38}
.sv-slots{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin:4px 0}
.sv-slots.c2{grid-template-columns:repeat(2,1fr)}
.sv-slots.c4{grid-template-columns:repeat(4,1fr)}
.sv-slots.c6{grid-template-columns:repeat(6,1fr)}
.sv-slots button{min-height:54px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:2px}
.sv-slots button small{font-size:11px;font-weight:800;opacity:.7}
.sv-slots button em{font-style:normal;font-size:12px;font-weight:800;color:#ffcf8a}
.sv-slots button.fill{background:rgba(138,88,192,.3)}
.sv-slots button.bad,.sv-pick button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3)}
.sv-slots button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.25)}
.sv-blink{animation:svBlink 1s ease-in-out infinite}
@keyframes svBlink{0%,100%{box-shadow:0 0 0 0 rgba(255,190,80,0)}50%{box-shadow:0 0 0 4px rgba(255,190,80,.85)}}
.sv-mx{width:100%;border-collapse:collapse;margin:4px 0;font-size:12.5px}
.sv-mx th,.sv-mx td{border:1px solid rgba(160,120,210,.35);padding:3px 4px;text-align:center}
.sv-mx th{font-weight:900;font-size:11.5px}
.sv-mx td:first-child{text-align:left;font-weight:800}
.sv-mx select{background:rgba(20,16,26,.6);color:inherit;border:1px solid rgba(160,120,210,.5);border-radius:6px;font-weight:800;padding:1px 2px}
.sv-in{width:100%;box-sizing:border-box;margin:4px 0;padding:7px 9px;border-radius:9px;border:1px solid rgba(160,120,210,.55);background:rgba(20,16,26,.45);color:inherit;font:inherit;font-size:13.5px}
textarea.sv-in{min-height:46px;resize:vertical}
.sv-steps{display:flex;gap:3px;flex-wrap:wrap;margin:4px 0}
.sv-steps button{flex:1 1 15%;min-height:40px;border-radius:9px;border:1px solid rgba(160,120,210,.55);background:rgba(138,88,192,.1);color:inherit;font-weight:800;font-size:11.5px;cursor:pointer;padding:3px;line-height:1.2}
.sv-steps button.done{background:rgba(60,160,90,.32)}
.sv-steps button.on{outline:2px solid #ffbe50}
.sv-steps button:disabled{opacity:.4;cursor:default}
.sv-count{margin:4px 0;font-weight:900;font-size:14px}
.sv-four{font-size:12px;opacity:.85;margin:2px 0 4px}
.mk-btn.sv-on{background:#8a58c0;color:#fff;border-color:transparent}
@media (max-width:760px){.sv-slots button{min-height:48px;font-size:12px}.sv-slots.c6{grid-template-columns:repeat(3,1fr)}.sv-steps button{font-size:11px;min-height:36px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.solve = '1';
  s.textContent = SV_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

export function el<K extends keyof HTMLElementTagNameMap>(tagName: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tagName);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export type ResLine = { el: HTMLElement; set(kind: 'ok' | 'bad' | 'info' | '', text: string): void; kind(): string; text(): string };

/** 결과 줄(ok 성공 · bad 실패 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): ResLine {
  const d = el('div', 'sv-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      k = kind;
      d.className = `sv-res ${kind}`;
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
  return ch;
}

/** 창 단추 하나(mk-btn) — 부모에 붙여 돌려준다 */
export function btn(parent: HTMLElement, label: string, onClick: () => void, primary = false): HTMLButtonElement {
  const b = el('button', primary ? 'mk-btn mk-btn-primary' : 'mk-btn', label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  parent.appendChild(b);
  return b;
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

/** 함께 알아 둘 것·사진 칸·더 보기를 창에 붙인다(전시대 공통 글 STATIONS 에서) */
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

/** 설명 카드 창(조작 없이 설명·사진). 체험 전시대도 build 로 조작 칸을 덧붙일 수 있다 */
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
 * 껍데기 전시대(아직 체험을 붙이지 않은 전시대의 최소 꼴): slot 꼴 받침 + 받침 위 제목 이름표 + 설명 카드.
 * 「준비 중」 같은 글은 보이지 않는다.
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
    const m = tag(t.title, 0.1, color);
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
 * 그 바로 아래 부품이 따로 움직이거나 숨겨지거나 재질이 바뀌면 안 된다 — 그런 부품은 keep 에 넣는다.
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
    this.mat = new THREE.MeshBasicMaterial({ color: BAD_RED, transparent: true, opacity: 0.9, depthTest: false });
    this.mesh = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.16, 8, 28), this.mat);
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    this.mesh.name = 'sv:marker';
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

/** 검증용 체험 훅(개발 중에만): 구역 체험은 window.__svA·__svB·__svC·__svD, 시험실은 window.__solveBridge */
export function setHook(name: string, h: unknown | null): void {
  if (!import.meta.env.DEV) return;
  const w = window as unknown as Record<string, unknown>;
  if (h) w[name] = h;
  else if (w[name]) delete w[name];
}

/** 그림판에 줄바꿈 글 쓰기(너비 maxW 안에서 낱말 단위로 감싼다). 쓴 줄 수를 돌려준다 */
export function wrapText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number): number {
  const words = text.split(' ');
  let cur = '';
  let n = 0;
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width > maxW && cur) {
      g.fillText(cur, x, y + n * lh);
      n++;
      cur = w;
    } else cur = t;
  }
  if (cur) {
    g.fillText(cur, x, y + n * lh);
    n++;
  }
  return n;
}
