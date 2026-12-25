// 스스로 움직이는 장치의 관 공통 도우미 — 짜임은 기계요소의 관(../elem/common.ts)과 같다(같은 이름은 같은 일).
// 캠·따름쇠·톱니·막대 같은 기계 꼴은 mech.ts, 받침 위 좌표·체험 창 뼈대는 kit.ts 에 있다.
//
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 주인이 index.ts 에서 구역마다 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다.
//
// 들어 있는 것:
//   색: AUTO_COLOR(청록)·AUTO_2·구역색 A_COLOR(황동)·B_COLOR(물빛 파랑)·C_COLOR(연지)·D_COLOR(청록)
//   재질 M: 받침·빛 띠(glow·glowA~D)·나무(wood·woodDark·woodLight)·쇠(steel·steelDark)·황동(brass)·청동(bronze)·돌(stone)·종이(paper)·힘 화살표(push·load)
//           vc = 꼭짓점 색을 쓰는 재질 하나 — 함께 움직이는 덩어리는 색이 여러 가지라도 이 재질 하나로 합쳐 그리기 호출 1
//   지을 때: addStatic·boxPlinth·plinthFor·light·tagSheet·TagBag·canvasTex·disposeTree·wallPhoto(전시대 뒤 벽에 거는 사진)
//   힘 화살표: Arrow3(3D 화살표 하나 — set(from, to)로 다시 놓음)
//   전시대: Exp(조작 칸 짓기)·infoInto(여섯 물음·함께 알아 둘 것·사진·더 보기 단추)
//   체험 창: ensureCss·el·btn·resultLine·levelRow(쉬움/보통)·fitView/focusFit(좁은 화면 카메라 맞춤)·slotView·holdLamp
//   계산: smooth·clamp01·lerp·ease·rng
// 창 꾸밈 클래스는 「at-」 로 시작한다(다른 관의 「ar-」「cr-」 와 겹치지 않게). 전역 .mk-btn.is-on 대신 .mk-btn.at-on.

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
import { photoFigure, photoFrame, photosFor } from '../../../shared/photo';
import { ROBOT_PHOTOS } from '../../photos';
import { ROOM_W, ROOM_D, type Slot } from './zone';
import { UI, type LinkText, type StationText } from './data';

/** 관 주제색: 청록 + 옅은 청록(registry 의 auto 색과 같다) */
export const AUTO_COLOR = 0x1f9a8a;
export const AUTO_2 = 0xcff0ea;
/** 구역 색: A 황동 → B 물빛 파랑 → C 연지 → D 청록 */
export const A_COLOR = 0xd3a23c;
export const B_COLOR = 0x4a90c4;
export const C_COLOR = 0xc0627c;
export const D_COLOR = 0x2fa593;
/** 힘 화살표: 사람이 주는 힘 = 주황, 짐의 무게 = 보랏빛 파랑 */
export const PUSH = 0xe8743c;
export const LOAD = 0x6f7fd8;
/** 「잘 맞아요」 초록 */
export const OK_GREEN = 0x3fbf6a;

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

/** 콘크리트 결(옅은 얼룩·작은 구멍) 텍스처 — 콘크리트 재질 공용 */
export function grainTex(base: [number, number, number], seed: number, pores = true): THREE.CanvasTexture {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
    g.fillRect(0, 0, 256, 256);
    const r = rng(seed);
    for (let i = 0; i < 700; i++) {
      const v = (r() - 0.5) * 22;
      g.fillStyle = `rgba(${Math.round(base[0] + v)},${Math.round(base[1] + v)},${Math.round(base[2] + v)},0.45)`;
      g.fillRect(r() * 256, r() * 256, 1 + r() * 5, 1 + r() * 5);
    }
    if (pores) {
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(40,40,40,${0.18 + r() * 0.2})`;
        g.beginPath();
        g.arc(r() * 256, r() * 256, 0.6 + r() * 1.4, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 어두운 모드에서만 색을 낮춘다(어두운 모드는 화면을 밝게 올려 그려서 밝은 콘크리트가 하얗게 날아간다) */
export function dimIf(hex: number, bright: boolean, k = 0.62): THREE.Color {
  const col = new THREE.Color(hex);
  return bright ? col : col.multiplyScalar(k);
}

function shared(P: Palette, bright: boolean) {
  return {
    plinth: P.get('auto:plinth', () => (bright ? std(BRIGHT.plinth, 0.05, 0.45) : darkMetal({ color: 0x1d2024, rough: 0.4 }))),
    plinthTop: P.get('auto:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.05, 0.3) : std(0x121417, 0.3, 0.3))),
    glow: P.get('auto:glow', () => emissive(AUTO_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('auto:glowA', () => emissive(A_COLOR, bright ? 2.0 : 3.2)),
    glowB: P.get('auto:glowB', () => emissive(B_COLOR, bright ? 2.0 : 3.2)),
    glowC: P.get('auto:glowC', () => emissive(C_COLOR, bright ? 2.0 : 3.2)),
    glowD: P.get('auto:glowD', () => emissive(D_COLOR, bright ? 2.0 : 3.2)),
    frame: P.get('auto:frame', () => darkMetal({ color: 0x2a2d31, rough: 0.45 })),
    can: P.get('auto:can', () => darkMetal({ color: 0x141618 })),
    lens: P.get('auto:lens', () => emissive(0xfff1dc, 6)),
    lamp: P.get('auto:lamp', () => emissive(0xffe2b0, bright ? 2.6 : 4.2)),
    steel: P.get('auto:steel', () => std(dimIf(0xa3abb3, bright, 0.75), 0.65, 0.4)),
    steelDark: P.get('auto:steelDark', () => std(0x4a5057, 0.6, 0.45)),
    brass: P.get('auto:brass', () => std(dimIf(0xd0a350, bright, 0.8), 0.7, 0.36)),
    bronze: P.get('auto:bronze', () => std(dimIf(0xa8763c, bright, 0.8), 0.6, 0.45)),
    wood: P.get('auto:wood', () => std(dimIf(0xa9753f, bright, 0.8), 0.0, 0.66)),
    woodDark: P.get('auto:woodDark', () => std(0x5f3f23, 0.0, 0.62)),
    woodLight: P.get('auto:woodLight', () => std(dimIf(0xd6ad74, bright, 0.7), 0.0, 0.7)),
    stone: P.get('auto:stone', () => new THREE.MeshStandardMaterial({ color: dimIf(0xb4b0a6, bright), map: grainTex([200, 198, 192], 3), roughness: 0.9 })),
    paper: P.get('auto:paper', () => std(dimIf(0xf0e6cf, bright, 0.75), 0.0, 0.85)),
    /** 꼭짓점 색 재질(움직이는 덩어리 하나 = 그리기 호출 1) */
    vc: P.get('auto:vc', () => new THREE.MeshStandardMaterial({ color: bright ? 0xffffff : 0xd0d0d0, vertexColors: true, metalness: 0.42, roughness: 0.42 })),
    /** 힘 화살표(빛나는 재질 — 밝은/어두운 모드 모두 색이 읽힌다) */
    push: P.get('auto:push', () => new THREE.MeshStandardMaterial({ color: PUSH, emissive: PUSH, emissiveIntensity: bright ? 0.45 : 1.0, roughness: 0.5 })),
    load: P.get('auto:load', () => new THREE.MeshStandardMaterial({ color: LOAD, emissive: LOAD, emissiveIntensity: bright ? 0.4 : 0.9, roughness: 0.5 }))
  };
}

/** 구역마다 자기 정적 묶음을 갖도록 name 을 다르게 준다(예: 'auto:b') */
export function makeCtx(kit: HallKit, name = 'auto:statics'): Ctx {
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

/** 네모 받침(정적 묶음). 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h. 둘레 아래에 구역색 빛 띠. yaw 로 돌릴 수 있다(0 또는 π 면 그대로) */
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

/** 자리(slot) 꼴대로 받침을 짓고 윗면 높이를 돌려준다(h 가 0 이면 받침 없음). 전시물은 이 높이 위에 놓는다 */
export function plinthFor(c: Ctx, s: Slot, glow?: THREE.Material): number {
  if (s.h > 0) boxPlinth(c, s.pos[0], s.pos[1], s.half[0], s.half[1], s.h, true, glow);
  return s.h;
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). 그림자 조명은 주인만 쓴다 */
export function light(
  c: Ctx,
  from: [number, number, number],
  to: [number, number, number],
  o: { color?: number; intensity?: number; angle?: number; cone?: number; shadow?: boolean; /** 매다는 천장 높이(등 몸통에서 여기까지 봉을 세움) */ hang?: number } = {}
): THREE.SpotLight {
  const color = o.color ?? 0xf4f1ea;
  const angle = o.angle ?? 0.3;
  // 어두운 모드는 화면 밝기를 올려 그리므로 같은 세기면 밝은 콘크리트가 하얗게 날아간다 — 어두운 모드에서는 빛을 줄인다
  const s = new THREE.SpotLight(color, (o.intensity ?? 160) * (c.kit.bright ? 2.2 : 1.25), 0, angle, 0.5, 2);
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
  if (o.hang) {
    const y0 = from[1] + 0.1;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, o.hang - y0, 8), c.M.can);
    rod.position.set(from[0], (o.hang + y0) / 2, from[2]);
    c.statics.add(rod);
  }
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
    g.fillStyle = 'rgba(20,22,25,0.9)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? AUTO_COLOR);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#f3f5f7';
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
export function tag(text: string, h: number, color = AUTO_COLOR): THREE.Mesh {
  return tagSheet([{ text, pos: [0, 0, 0], color }], h);
}

/** 이름표 모으기: 정적 이름표는 구역마다 add 로 모았다가 flush 로 한 판(그리기 호출 1)으로 */
export class TagBag {
  private items: TagItem[] = [];
  constructor(private h: number) {}
  add(text: string, pos: [number, number, number], o: { yaw?: number; pitch?: number; color?: number } = {}): void {
    this.items.push({ text, pos, ...o });
  }
  flush(parent: THREE.Object3D, name = 'auto:tags'): THREE.Mesh | null {
    if (!this.items.length) return null;
    const m = tagSheet(this.items, this.h);
    m.name = name;
    parent.add(m);
    this.items = [];
    return m;
  }
}

/** 사진 액자 제목 — index.ts 가 한 판으로 */
export const PHOTO_TAGS = new TagBag(0.036);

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
    if (m.geometry && m.geometry !== SHAFT && m.geometry !== HEAD) m.geometry.dispose();
  });
  o.removeFromParent();
}

// ───────── 힘 화살표(판정 공통: 누르는 힘 = 붉은 계열 · 마주 보는 화살표, 당기는 힘 = 푸른 계열 · 벌어지는 화살표) ─────────

const UP = new THREE.Vector3(0, 1, 0);
const SHAFT = new THREE.CylinderGeometry(1, 1, 1, 10);
const HEAD = new THREE.ConeGeometry(1, 1, 14);

/**
 * 3D 화살표 하나(몸통 + 머리, 머리가 to 쪽). 같은 몸통·머리 꼴을 함께 써서 만들기 가볍다. set 으로 다시 놓고, visible 로 숨긴다.
 *   const a = new Arrow3(c.M.push, 0.02); group.add(a.group); a.set(from, to);
 */
export class Arrow3 {
  readonly group = new THREE.Group();
  private shaft: THREE.Mesh;
  private head: THREE.Mesh;
  constructor(mat: THREE.Material, private r = 0.02) {
    this.shaft = new THREE.Mesh(SHAFT, mat);
    this.head = new THREE.Mesh(HEAD, mat);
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
  setMat(mat: THREE.Material): void {
    this.shaft.material = mat;
    this.head.material = mat;
  }
  get visible(): boolean {
    return this.group.visible;
  }
  set visible(v: boolean) {
    this.group.visible = v;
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

export const AT_CSS = `
.at-row{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.at-row .mk-btn{flex:1 1 auto;margin:0}
.at-res{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:800;font-size:14px;line-height:1.45;display:none}
.at-res.ok{display:block;background:rgba(60,160,90,.18);border:1px solid rgba(110,210,140,.6)}
.at-res.bad{display:block;background:rgba(200,70,50,.16);border:1px solid rgba(255,130,110,.6)}
.at-res.info{display:block;background:rgba(125,136,148,.16);border:1px solid rgba(160,172,186,.6)}
.at-sec{margin:8px 0 4px;font-size:13px;font-weight:900;opacity:.85}
.at-tip{margin:6px 0;padding:8px 10px;border-radius:10px;font-size:13.5px;line-height:1.5;background:rgba(242,194,48,.14);border:1px solid rgba(242,194,48,.5)}
.at-tip:empty{display:none}
.at-pick{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.at-pick button,.at-why button,.at-grid button{border-radius:9px;border:1px solid rgba(140,150,162,.65);background:rgba(125,136,148,.12);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:6px 7px;line-height:1.3}
.at-pick button{flex:1 1 30%;min-height:38px}
.at-pick button.sel,.at-grid button.sel{background:rgba(242,194,48,.32);border-color:#f2c230}
.at-pick button.done,.at-grid button.done{opacity:.5;border-color:rgba(110,210,140,.75);cursor:default}
.at-pick button.bad,.at-grid button.bad,.at-why button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3);box-shadow:0 0 0 2px rgba(255,106,80,.5)}
.at-pick button.good,.at-grid button.good,.at-why button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.28)}
.at-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;margin:4px 0}
.at-grid button{min-height:38px;font-size:12.5px}
.at-why{display:flex;flex-direction:column;gap:5px;margin:6px 0}
.at-why button{text-align:left;min-height:36px}
.at-why p{margin:0;font-size:13px;font-weight:800}
.at-blink{animation:atBlink 1s ease-in-out infinite}
@keyframes atBlink{0%,100%{box-shadow:0 0 0 0 rgba(242,194,48,0)}50%{box-shadow:0 0 0 4px rgba(242,194,48,.85)}}
.mk-btn.at-on{background:#1f9a8a;color:#fff;border-color:transparent}
.at-cards{display:flex;flex-direction:column;gap:5px;margin:6px 0}
.at-cards>div{display:grid;grid-template-columns:62px repeat(4,1fr) 38px 38px;gap:5px;align-items:center;font-weight:800;font-size:13px}
.at-cards button{min-height:34px;border-radius:9px;border:1px solid rgba(140,150,162,.65);background:rgba(125,136,148,.12);color:inherit;font-weight:900;cursor:pointer}
.at-cards button i{display:block;width:16px;height:16px;border-radius:50%;margin:0 auto;border:2px solid currentColor;opacity:.45}
.at-cards button.on i{background:#f2c230;border-color:#f2c230;opacity:1}
.at-cards button:disabled{opacity:.25;cursor:default}
.at-goal{display:block;margin:6px auto;border-radius:8px;border:1px solid rgba(160,172,186,.6)}
.at-more{display:flex;flex-direction:column;gap:5px;margin:4px 0}
.at-more button{display:flex;gap:8px;align-items:center;justify-content:space-between;text-align:left;border-radius:9px;border:1px solid rgba(47,165,147,.6);background:rgba(47,165,147,.12);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:7px 10px;min-height:36px}
.at-more button::after{content:'→';opacity:.7}
.at-bins{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0}
.at-bins button{border-radius:10px;border:2px dashed rgba(160,150,130,.7);background:rgba(160,150,130,.1);color:inherit;font-size:13px;font-weight:800;cursor:pointer;min-height:52px;padding:6px;line-height:1.35}
.at-bins button.good{border:2px solid rgba(110,210,140,.85);background:rgba(60,160,90,.22)}
.at-bins button.bad{border-color:#ff6a50;background:rgba(220,70,50,.3)}
.at-hud{position:absolute;transform:translateX(-50%);display:grid;grid-template-columns:repeat(4,auto);gap:4px 16px;padding:8px 14px;border-radius:12px;background:rgba(28,24,16,.88);color:#f6ecd6;border:1px solid rgba(208,163,80,.6);pointer-events:none;font-weight:800;font-size:13px;line-height:1.35;text-align:center}
.at-hud b{display:block;font-size:19px;color:#ffd98a;white-space:nowrap}
@media (max-width:760px){.at-hud{gap:2px 10px;padding:6px 8px;font-size:11px}.at-hud b{font-size:14px}}
.at-bar{position:relative;height:18px;border-radius:9px;background:rgba(128,128,128,.22);margin:4px 0;overflow:hidden}
.at-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:9px;transition:width .35s}
.at-bar b{position:relative;font-size:12px;padding-left:8px;line-height:18px;font-weight:900}
.at-count{margin:4px 0;font-weight:900;font-size:14px}
@media (max-width:760px){.at-grid button{min-height:34px;font-size:11.5px;padding:4px}.at-pick button{font-size:12px;min-height:34px}.at-bins button{min-height:44px;font-size:12px}}
`;

let cssOn = false;
export function ensureCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.auto = '1';
  s.textContent = AT_CSS;
  document.head.appendChild(s);
  cssOn = true;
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

/** 결과 줄(ok 성공 · bad 실패 까닭 · info 안내) */
export function resultLine(parent: HTMLElement): { el: HTMLElement; set(kind: 'ok' | 'bad' | 'info' | '', text: string): void; kind(): string } {
  const d = el('div', 'at-res');
  d.setAttribute('role', 'status');
  parent.appendChild(d);
  let k = '';
  return {
    el: d,
    set(kind, text): void {
      if (k === kind && d.textContent === text) return;
      k = kind;
      d.className = `at-res ${kind}`;
      d.textContent = text;
      if (kind === 'ok') sfx('ok');
      else if (kind === 'bad') sfx('wrong');
      // 결과 글이 창 아래에 가려 있으면 보이는 데까지만 굴린다
      if (kind && text) requestAnimationFrame(() => d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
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
  for (const p of photosFor(ROBOT_PHOTOS, stationId)) {
    const f = photoFigure('robot', p, p.title);
    if (f) parent.appendChild(f);
  }
}

/**
 * 전시대 곁에 사진 액자 하나 세우기(사진 표에 그 전시대 사진이 있을 때만). 액자 앞면이 통로를 보게 slot.yaw 로 돌리고,
 * 받침 윗면 높이 top 위에 쇠 다리 둘로 세운다. lx = 전시물 가운데에서 옆으로(+ 는 보는 사람의 오른쪽), lz = 앞뒤(+ 는 통로 쪽).
 * 그리기 호출 약 4. 사진이 없으면 아무것도 하지 않고 null.
 */
export function photoStand(c: Ctx, s: Slot, top: number, o: { lx?: number; lz?: number; y?: number; width?: number; index?: number } = {}): THREE.Group | null {
  const p = photosFor(ROBOT_PHOTOS, s.id)[o.index ?? 0];
  const fr = photoFrame('robot', p, { width: o.width ?? 0.62, bright: c.bright, frameColor: 0x7a5a30 });
  if (!fr) return null;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const lx = o.lx ?? 0;
  const lz = o.lz ?? -0.4;
  const y = top + (o.y ?? 0.75);
  fr.position.set(s.pos[0] + lx * fz + lz * fx, y, s.pos[1] - lx * fx + lz * fz);
  fr.rotation.y = s.yaw;
  c.kit.root.add(fr);
  // 테와 바탕은 정적 묶음으로 옮겨 함께 합친다(액자마다 그리기 호출 둘을 아낀다). 비율을 이미 아는 사진만
  if (p?.w && p.h) {
    fr.updateMatrixWorld(true);
    const [frame, back] = fr.children as THREE.Mesh[];
    const mats: [THREE.Mesh | undefined, string][] = [[frame, 'auto:photoFrame'], [back, 'auto:photoBack']];
    for (const [m, key] of mats) {
      if (!m) continue;
      const own = m.material as THREE.Material;
      const shared = c.P.get(key, () => own.clone());
      own.dispose();
      m.material = shared;
      m.removeFromParent();
      m.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      c.statics.add(m);
    }
  }
  // 액자 뒤 쇠 다리 둘(정적 묶음)
  // 사진 제목(액자 위) — 한 판으로 모아 그린다(PHOTO_TAGS)
  if (p) {
    const w = o.width ?? 0.62;
    const up = y + (w * (p.h ?? 3)) / (p.w ?? 4) / 2 + Math.max(0.03, w * 0.045) + 0.04;
    PHOTO_TAGS.add(p.title,[s.pos[0] + lx * fz + (lz + 0.03) * fx, up, s.pos[1] - lx * fx + (lz + 0.03) * fz], { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
  }
  const legW = (o.width ?? 0.62) * 0.36;
  const legH = y - top + 0.04;
  for (const sx of [-legW, legW]) {
    const bx = lx + sx;
    const bz = lz - 0.032;
    addStatic(c, new THREE.CylinderGeometry(0.011, 0.011, legH, 8), c.M.steelDark, s.pos[0] + bx * fz + bz * fx, top + legH / 2, s.pos[1] - bx * fx + bz * fz);
  }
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

/**
 * 대신 켜 두는 빈 점 조명 — 체험에 들어가면 키트가 걷는 사람(손전등 점 조명 하나를 단다)을 숨긴다. 그러면 장면의 점 조명 수가 바뀌어
 * 모든 재질의 셰이더를 처음부터 다시 엮느라 첫 체험을 열 때 화면이 몇 초 멈췄다. 사람을 숨기는 동안 세기 0 인 점 조명을 대신 켜서 수를 그대로 둔다.
 * (아치와 돔의 관과 같은 처리 — 전용 장면 체험도 들어갈 때 켜고 나올 때 끈다)
 */
const ghostLamps = new WeakMap<THREE.Object3D, THREE.PointLight>();
export function holdLamp(root: THREE.Object3D, on: boolean): void {
  let l = ghostLamps.get(root);
  if (!l) {
    l = new THREE.PointLight(0xffffff, 0, 5, 2);
    l.name = 'auto:ghostLamp';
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
  isOpen(): boolean {
    return this.on;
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
  moreInto(p.body, t.more);
}

/** 「더 보기」 단추들 — 누르면 본편(507 기계 운동·미션·도감)이나 다른 박물관으로 간다 */
export function moreInto(parent: HTMLElement, links: readonly LinkText[] | undefined): void {
  if (!links?.length) return;
  parent.appendChild(el('p', 'mk-exp-note', UI.moreHead));
  const box = el('div', 'at-more');
  for (const l of links) {
    const b = btn(l.name, `more:${l.route}`, () => {
      location.hash = l.route;
    }, '');
    box.appendChild(b);
  }
  parent.appendChild(box);
}

export const ZONE_GLOW: Record<Slot['zone'], 'glowA' | 'glowB' | 'glowC' | 'glowD'> = { A: 'glowA', B: 'glowB', C: 'glowC', D: 'glowD' };
export const ZONE_COLOR: Record<Slot['zone'], number> = { A: A_COLOR, B: B_COLOR, C: C_COLOR, D: D_COLOR };

