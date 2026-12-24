// 전신관 공통 도우미 — 주인(room.ts·b/·office/)과 구역 작업자(a/·c/·d/)가 함께 쓴다.
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 주인이 index.ts 에서 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다.
// 이 파일은 주인 몫이다. 구역 작업자는 고치지 말고, 모자라면 자기 폴더에 만들어 쓴다.
//
// 들어 있는 것:
//   색: TG_COLOR(황동)·TG_CREAM(종이 띠 크림)·구역색 A_COLOR·B_COLOR·C_COLOR·D_COLOR, 전류 빛 CURRENT
//   재질 M: 받침(plinth·plinthTop)·빛 띠(glow·glowA~D)·나무(wood·woodDark)·황동(brass)·구리(copper)·아연(zinc)·쇠(iron)·
//           유리(glassJar)·종이(paper)·먹(ink)·고무(rubber)·구타페르카(gutta)·삼베(hemp)·전류 빛(current)·등 렌즈(lens·lensWarm)
//   지을 때: addStatic·roundPlinth·boxPlinth·deskPlinth(나무 진열대)·light(전시 조명)·tag·tagSheet·TagBag(이름표 모으기)·
//           canvasTex·Board(다시 그리는 그림판)·rod(두 점 잇는 막대)·wire(늘어진 전선)·disposeTree
//   체험: Exp(조작 칸 짓기)·addStation(받침 없는 전시대 등록)·pickOn(화면 눌러 맞히기)·fitView/focusFit(좁은 화면 카메라 맞춤)
//   계산: smooth·clamp01·lerp·ease·rng

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { lightCone } from '../../../../musk/kit/fx';
import { LAYER_NO_REFLECT } from '../../../../musk/kit/env';
import { BRIGHT } from '../../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { ROOM_W, ROOM_D } from './zone';

/** 관 주제색: 황동 + 전신 종이 띠의 크림색 */
export const TG_COLOR = 0xc9a24a;
export const TG_CREAM = 0xf3e6c4;
/** 구역 색: A 전지·구리(구리빛) → B 황동·나무(황동) → C 바다(짙은 청록) → D 퍼져 감(풀빛) */
export const A_COLOR = 0xd08a52;
export const B_COLOR = 0xc9a24a;
export const C_COLOR = 0x4f9ab0;
export const D_COLOR = 0x8fb062;
/** 기름등·촛불 빛 */
export const OIL = 0xffc884;
export const WARM = 0xffdcae;
export const SEA = 0xcfe6ee;
/** 전류가 지나는 길 빛(전선 위를 흐르는 불빛) */
export const CURRENT = 0xffb341;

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
    plinth: P.get('tg:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x221c14, rough: 0.35 }))),
    plinthTop: P.get('tg:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x15110b, 0.3, 0.25))),
    glow: P.get('tg:glow', () => emissive(TG_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('tg:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('tg:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('tg:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    glowD: P.get('tg:glowD', () => emissive(D_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('tg:frame', () => darkMetal({ color: 0x3b3328, rough: 0.4 })),
    can: P.get('tg:can', () => darkMetal({ color: 0x17130e })),
    lens: P.get('tg:lens', () => emissive(0xfff1de, 6)),
    lensWarm: P.get('tg:lensWarm', () => emissive(OIL, 6)),
    /** 나무(책상·받침·전신 기둥) */
    wood: P.get('tg:wood', () => std(0x7a4f2c, 0.0, 0.62)),
    woodDark: P.get('tg:woodDark', () => std(0x4a2e18, 0.0, 0.58)),
    woodLight: P.get('tg:woodLight', () => std(0xa77a4c, 0.0, 0.6)),
    /** 황동(전건·기구 테) */
    brass: P.get('tg:brass', () => std(0xc9a24a, 0.9, 0.3)),
    brassDark: P.get('tg:brassDark', () => std(0x8f6e2c, 0.85, 0.38)),
    copper: P.get('tg:copper', () => std(0xc87a45, 0.85, 0.35)),
    zinc: P.get('tg:zinc', () => std(0xa9b0b6, 0.8, 0.4)),
    iron: P.get('tg:iron', () => std(bright ? 0x6c6f73 : 0x5a5d62, 0.75, 0.45)),
    /** 감은 전선(코일) — 실을 감은 구리선 빛 */
    coil: P.get('tg:coil', () => std(0x9a4f2a, 0.55, 0.45)),
    /** 유리 단지(전지) */
    glassJar: P.get('tg:glassJar', () => new THREE.MeshStandardMaterial({ color: 0xbfd8d0, metalness: 0.1, roughness: 0.12, transparent: true, opacity: 0.38, depthWrite: false })),
    paper: P.get('tg:paper', () => std(TG_CREAM, 0.0, 0.85)),
    ink: P.get('tg:ink', () => std(0x1d1a16, 0.1, 0.7)),
    rubber: P.get('tg:rubber', () => std(0x1b1a18, 0.0, 0.8)),
    gutta: P.get('tg:gutta', () => std(0x5a3a22, 0.05, 0.55)),
    hemp: P.get('tg:hemp', () => std(0x9a8a63, 0.0, 0.9)),
    white: P.get('tg:white', () => std(0xf1ece2, 0.05, 0.5)),
    current: P.get('tg:current', () => emissive(CURRENT, bright ? 2.4 : 3.4))
  };
}

/** 구역마다 자기 정적 묶음을 갖도록 name 을 다르게 준다(예: 'telegraph:a') */
export function makeCtx(kit: HallKit, name = 'telegraph:statics'): Ctx {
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

/**
 * 나무 진열대(1800년대 전신국 책상 꼴: 나무 윗판 + 네 다리 + 앞 가로대). 정적 묶음.
 * 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h, 방향 ry(앞 = +z 를 ry 만큼 돌림).
 */
export function deskPlinth(c: Ctx, x: number, z: number, hw: number, hd: number, h: number, ry = 0, collide = true): void {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.06, hd * 2), c.M.wood);
  top.position.y = h - 0.03;
  g.add(top);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 0.1, 0.14, hd * 2 - 0.1), c.M.woodDark);
  apron.position.y = h - 0.13;
  g.add(apron);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, h - 0.06, 0.07), c.M.woodDark);
      leg.position.set(sx * (hw - 0.08), (h - 0.06) / 2, sz * (hd - 0.08));
      g.add(leg);
    }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 0.16, 0.05, 0.05), c.M.woodDark);
  bar.position.set(0, 0.18, 0);
  g.add(bar);
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  g.updateMatrixWorld(true);
  for (const ch of [...g.children]) {
    ch.applyMatrix4(g.matrixWorld);
    c.statics.add(ch);
  }
  if (collide) {
    const ax = Math.abs(Math.cos(ry)) > 0.5;
    c.kit.collider.addBox(x, z, (ax ? hw : hd) + 0.1, (ax ? hd : hw) + 0.1);
  }
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). 그림자는 관 전체 3개까지(c.kit.shadowBudget, 주인이 쓴다) */
export function light(
  c: Ctx,
  from: [number, number, number],
  to: [number, number, number],
  o: { color?: number; intensity?: number; angle?: number; cone?: number; shadow?: boolean; lens?: 'warm' | 'cool' } = {}
): THREE.SpotLight {
  const color = o.color ?? 0xffe9cc;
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
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), o.lens === 'warm' ? c.M.lensWarm : c.M.lens);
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

/** 이름표 한 줄(어두운 바탕 + 글자). 앞면 +z, 판 가운데가 원점. h: 글자 높이(m) */
export function tag(text: string, h: number, color = TG_COLOR): THREE.Mesh {
  return tagSheet([{ text, pos: [0, 0, 0], color }], h);
}

type TagItem = { text: string; pos: [number, number, number]; yaw?: number; pitch?: number; color?: number };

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
    g.fillStyle = 'rgba(22,16,8,0.9)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? TG_COLOR);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#fff6e0';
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
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'telegraph:tags'): THREE.Mesh | null {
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
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: this.tex, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: glow, roughness: 0.5 }));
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

/** 두 점 사이에 아래로 늘어진 전선(관 메시). sag: 가운데가 처지는 깊이 m */
export function wire(a: [number, number, number], b: [number, number, number], r: number, mat: THREE.Material, sag = 0.1, seg = 16): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  mid.y -= sag * 2;
  const curve = new THREE.QuadraticBezierCurve3(va, mid, vb);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 5, false), mat);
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

/** 체험 카메라 맞춤: 좁은(세로) 화면에서는 전시물이 잘리지 않게 더 멀리 두고, 방 밖(벽 뒤)으로 나가면 같은 거리를 지키며 위로 올린다. */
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

// ───────── 체험 도우미 ─────────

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
  /** 바꾼 것을 모두 되돌린다 */
  exit?(): void;
  orbit?: [number, number];
}

/** 조작 칸을 짓는 체험(제목 → build → 설명 → 꼬리 글, 카메라 맞춤) */
export class Exp implements Experience {
  private on = false;
  constructor(private s: ExpSpec) {}
  enter(x: ExperienceCtx): void {
    this.on = true;
    x.panel.title(this.s.title, this.s.line);
    this.s.build(x, x.panel);
    if (this.s.desc.length) x.panel.text(this.s.desc);
    if (this.s.note) x.panel.text(this.s.note, 'mk-exp-note');
    focusFit(x, this.s.view);
    if (this.s.orbit) x.setOrbitLimits(this.s.orbit[0], this.s.orbit[1]);
  }
  update(dt: number, t: number): void {
    if (this.on) this.s.update?.(dt, t);
  }
  exit(): void {
    this.on = false;
    this.s.exit?.();
  }
}

/** 받침 없는 전시대 등록(전시물·받침은 따로 지어 둔다) */
export function addStation(c: Ctx, o: { id: string; title: string; pos: [number, number]; exp: Experience; reach?: number; bubbleY?: number; verb?: string }): void {
  c.kit.station({ id: o.id, title: o.title, pos: o.pos, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: o.reach ?? 3.0, bubbleY: o.bubbleY ?? 2.3, verb: o.verb, experience: o.exp });
}

/**
 * 체험 중 화면을 눌러 물체 맞히기: 캔버스 클릭(끌기 아님) → 광선 → targets 중 맞은 것.
 * 돌려준 함수를 부르면 듣기를 멈춘다(exit 에서).
 */
export function pickOn(c: Ctx, targets: THREE.Object3D[], onHit: (hit: THREE.Intersection) => void): () => void {
  const el = c.kit.renderer.domElement;
  const ray = new THREE.Raycaster();
  let down: [number, number] | null = null;
  const pd = (e: PointerEvent): void => {
    down = [e.clientX, e.clientY];
  };
  const pu = (e: PointerEvent): void => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    down = null;
    const r = el.getBoundingClientRect();
    const v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v, c.kit.camera);
    const hit = ray.intersectObjects(targets, true)[0];
    if (hit) onHit(hit);
  };
  el.addEventListener('pointerdown', pd);
  el.addEventListener('pointerup', pu);
  return () => {
    el.removeEventListener('pointerdown', pd);
    el.removeEventListener('pointerup', pu);
  };
}
