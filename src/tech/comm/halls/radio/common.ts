// 전파관 공통 도우미 — 주인(room.ts·a/·b/)과 구역 작업자(c/·d/)가 함께 쓴다(전화관 common.ts 와 같은 꼴, 색·재질만 전파관 것).
// Ctx: 키트·재질 모음(Palette)·정적 묶음(statics)·밝은 모드 여부·공통 재질(M).
// 움직이지 않는 것은 c.statics 에 넣는다 — 관을 다 지은 뒤 주인이 index.ts 에서 한 번에 합친다(mergeStatic + collapseStatics).
// 움직이는 것·체험 중 바뀌는 것은 c.kit.root(또는 내 묶음)에 따로 붙인다.
// 재질은 c.M(공통) 또는 c.P.get('이름', …)(같은 이름 = 같은 재질 → 합치기 좋음)으로 얻는다.
// 체험은 Exp(제목 → 조작 칸 → 상태 글 → 여섯 물음 → 설명 → 꼬리표 차례로 창을 채움)와 addStation 으로 단다.
// 전파 물결 그리기: WaveRings(퍼져 나가는 고리), Spark(불꽃 틈의 번쩍임), waveCss(그림판용 물결 선) — 관 전체에서 같은 뜻의 색 WAVE.
// 이 파일은 주인 몫이다. 구역 작업자는 고치지 말고, 모자라면 자기 폴더에 만들어 쓴다.
// 주제색: 진공관 주황 + 크림색. 구역 A 는 1880년대 실험실(나무 탁자·황동 공·유도 코일), B 는 바닷가 무선국(풍파에 바랜 나무·쇠),
// C 는 1920년대 거실의 라디오(호두나무·베이클라이트, 진공관 주황), D 는 1930년대 이후 텔레비전 실험실(검은 철·푸른 화면빛).

import * as THREE from 'three';
import { mergeStatic } from '../../../../musk/kit/merge';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { muskSoundOn } from '../../../../musk/kit/audio';
import { BRIGHT } from '../../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { sixCard, type SixCardHandle, type SixKey, type SixSpec } from '../../../shared/sixCard';
import { noteEl, type NoteKey } from '../../../shared/note';
import { photosFor, photoFrame, photoFigure } from '../../../shared/photo';
import { COMM_PHOTOS } from '../../photos';
import { ROOM_W, ROOM_D } from './zone';
import { TEXT } from './data';

/** 관 주제색(registry 와 같은 진공관 주황) + 크림색 */
export const RADIO_COLOR = 0xe0903a;
export const RADIO_COLOR2 = 0xffd9a0;
/** 박물관 공통 황동색·크림색 */
export const BRASS = 0xc9a24a;
export const CREAM = 0xf3e6c4;
/**
 * 구역 색: A(1880년대 실험실 — 등잔빛 황동) → B(바닷가 무선국 — 바다 청록) → C(1920년대 거실 라디오 — 진공관 주황)
 * → D(텔레비전 — 화면의 푸른빛)
 */
export const A_COLOR = 0xd9a85a;
export const B_COLOR = 0x4f9fa8;
export const C_COLOR = 0xe0903a;
export const D_COLOR = 0x7f9de0;
export const A_LAMP = 0xffd9a0;
export const B_LAMP = 0xe8f2f4;
export const C_LAMP = 0xffd2a0;
export const D_LAMP = 0xdfe8ff;
/** 전류(흐름) 색, 소리(떨림) 색, 전파(물결) 색, 불꽃 색 — 관 전체에서 같은 뜻으로 쓴다 */
export const CURRENT = 0x47c7ff;
export const SOUND = 0xffb347;
export const WAVE = 0xb98cff;
export const SPARK = 0xe8f0ff;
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
    plinth: P.get('rd:plinth', () => (bright ? std(BRIGHT.plinth, 0.45, 0.05) : darkMetal({ color: 0x221a14, rough: 0.35 }))),
    plinthTop: P.get('rd:plinthTop', () => (bright ? std(BRIGHT.plinthTop, 0.3, 0.05) : std(0x120e0b, 0.2, 0.3))),
    /** 짙은 나무(호두나무 빛) — 실험 탁자·라디오 상자 */
    wood: P.get('rd:wood', () => std(0x5a3520, 0.55, 0.05)),
    /** 밝은 나무(받침판·책상) */
    woodLight: P.get('rd:woodLight', () => std(0x9a6a3e, 0.6, 0.03)),
    /** 바닷바람에 바랜 회색 나무(무선국 벽·판자) */
    woodSea: P.get('rd:woodSea', () => std(0x7d7a70, 0.8, 0.02)),
    /** 검은 에보나이트·베이클라이트(수화기·손잡이) */
    ebonite: P.get('rd:ebonite', () => std(0x16120f, 0.28, 0.1)),
    /** 녹슨 쇠(안테나 탑·닻) */
    rust: P.get('rd:rust', () => std(0x6e4a36, 0.75, 0.55)),
    /** 바다 물(흔들리는 판) */
    sea: P.get('rd:sea', () => new THREE.MeshStandardMaterial({ color: bright ? 0x5a96a6 : 0x1d4450, roughness: 0.25, metalness: 0.1 })),
    wave: P.get('rd:wave', () => emissive(WAVE, bright ? 2.0 : 3.0)),
    spark: P.get('rd:spark', () => emissive(SPARK, 6)),
    brass: P.get('rd:brass', () => std(BRASS, 0.3, 0.85)),
    copper: P.get('rd:copper', () => std(0xc87a45, 0.35, 0.85)),
    /** 무쇠·쇳조각 */
    iron: P.get('rd:iron', () => std(0x5d6168, 0.45, 0.75)),
    /** 감은 구리선(코일) */
    coil: P.get('rd:coil', () => std(0xb06a34, 0.4, 0.7)),
    /** 천을 씌운 선(검은 면 피복) */
    cord: P.get('rd:cord', () => std(0x2a2420, 0.7, 0.05)),
    /** 크림색 종이·판 */
    paper: P.get('rd:paper', () => std(CREAM, 0.85, 0)),
    /** 회색 쇠틀 */
    frame: P.get('rd:frame', () => darkMetal({ color: 0x3a342e, rough: 0.4 })),
    glass: P.get('rd:glass', () => new THREE.MeshStandardMaterial({ color: 0xcfe3ea, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false })),
    glow: P.get('rd:glow', () => emissive(RADIO_COLOR, bright ? 2.0 : 3.2)),
    glowA: P.get('rd:glowA', () => emissive(A_COLOR, bright ? 1.8 : 3.0)),
    glowB: P.get('rd:glowB', () => emissive(B_COLOR, bright ? 1.8 : 3.0)),
    glowC: P.get('rd:glowC', () => emissive(C_COLOR, bright ? 1.8 : 3.0)),
    glowD: P.get('rd:glowD', () => emissive(D_COLOR, bright ? 1.8 : 3.0)),
    current: P.get('rd:current', () => emissive(CURRENT, bright ? 2.2 : 3.2)),
    sound: P.get('rd:sound', () => emissive(SOUND, bright ? 2.2 : 3.2)),
    can: P.get('rd:can', () => darkMetal({ color: 0x15110e })),
    lensWarm: P.get('rd:lensWarm', () => emissive(0xffdcae, 6)),
    lensCool: P.get('rd:lensCool', () => emissive(0xe6f2ff, 6)),
    ink: P.get('rd:ink', () => std(0x15110e, 0.6, 0.2)),
    mannequin: P.get('rd:mannequin', () => std(0x6a6258, 0.5, 0.15))
  };
}

/** 구역마다 자기 정적 묶음을 갖도록 name 을 다르게 준다(예: 'radio:c') */
export function makeCtx(kit: HallKit, name = 'radio:statics'): Ctx {
  const P = new Palette();
  const statics = new THREE.Group();
  statics.name = name;
  kit.root.add(statics);
  Board.bright = kit.bright;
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

/** 나무 전시 받침(정적 묶음): 짙은 나무 몸통 + 황동 테 + 윗판. 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h, 돌림 yaw */
export function woodPlinth(c: Ctx, x: number, z: number, hw: number, hd: number, h: number, yaw = 0, collide = true): void {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, h - 0.04, hd * 2), c.bright ? c.M.woodLight : c.M.wood);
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
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), c.bright ? c.M.woodLight : c.M.wood);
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
  // 등이 허공에 떠 보이지 않게 천장까지 매다는 가는 줄(같은 재질이라 합쳐져 그리기 호출이 늘지 않음)
  const top = 7; // 방 높이(zone.ts ROOM_H)
  const y0 = from[1] + 0.2;
  if (top - y0 > 0.1) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, top - y0, 4), c.M.can);
    cord.position.set(from[0], (top + y0) / 2, from[2]);
    c.statics.add(cord);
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

/** 목소리 물결 모형(체험 그림용): 시각 t, 자리 x(0~1), 세기 a(0~1), 높낮이 p(0~1) → −1~1 정도의 값. 두 높이를 섞어 말소리처럼 */
export function voice(t: number, a: number, p: number, phase = 0): number {
  const f = 2.2 + p * 3.2;
  return a * (0.72 * Math.sin((t + phase) * f * Math.PI * 2) + 0.28 * Math.sin((t + phase) * f * 2.7 * Math.PI * 2 + 0.6));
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
  constructor(private h: number, private name = 'radio:tags') {}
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
  /** 밝은 모드면 기본 발광을 낮춘다(크림 바탕이 하얗게 날아가 글자·그래프가 안 보였음). makeCtx 가 정한다. */
  static bright = false;
  readonly mesh: THREE.Mesh;
  readonly g: CanvasRenderingContext2D;
  readonly tex: THREE.CanvasTexture;
  constructor(
    readonly pw: number,
    readonly ph: number,
    w: number,
    h: number,
    private draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
    glow = Board.bright ? 0.22 : 0.85
  ) {
    const cv = document.createElement('canvas');
    cv.width = pw;
    cv.height = ph;
    this.g = cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    // 밝은 방: 조명을 받는 판은 크림 바탕이 바래 선이 옅어진다 → 빛을 받지 않는 판(그린 색 그대로)
    const mat = Board.bright
      ? new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false })
      : new THREE.MeshStandardMaterial({ map: this.tex, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: glow, roughness: 0.6 });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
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

/** 크림색 칠판 바탕(그림판 공통): 크림 종이 + 짙은 나무 테 */
export function creamBack(g: CanvasRenderingContext2D, w: number, h: number, bright: boolean): void {
  g.fillStyle = bright ? '#f6ecd6' : '#201912';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = css(BRASS);
  g.lineWidth = Math.max(6, w * 0.008);
  g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
}
/** 그림판 글자색 */
export const inkCss = (bright: boolean): string => (bright ? '#2a1d12' : '#f6ecd6');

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

/** 넓은 전시물 앞 보기: 오른쪽 체험 창에 가리지 않게 보는 점을 화면 오른쪽으로 off 만큼 옮긴다 */
export function sideView(x: number, y: number, z: number, yaw: number, d: number, dy: number, off: number): View {
  const rx = Math.cos(yaw) * off;
  const rz = -Math.sin(yaw) * off;
  return { pos: [x + rx + Math.sin(yaw) * d, y + dy, z + rz + Math.cos(yaw) * d], target: [x + rx, y, z + rz] };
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
  d.className = 'mk-exp-text rd-status';
  d.setAttribute('role', 'status');
  d.setAttribute('aria-live', 'polite');
  Object.assign(d.style, { borderRadius: '10px', padding: '8px 12px', margin: '6px 0', fontWeight: '700', lineHeight: '1.45', transition: 'background 0.2s' });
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
  b.addEventListener('pointerleave', up);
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
    if (this.s.six) this.six = sixCard(x.panel.body, this.s.six, { mode: 'tabs', start: this.s.sixStart, onShow: this.s.onSix, color: RADIO_COLOR });
    x.panel.text(this.s.desc);
    for (const n of this.s.notes ?? []) addNote(x.panel, n);
    if (this.s.more) x.panel.text(this.s.more, 'mk-exp-note');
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

// ───────── 전파관 전용: 소리(짧은 삑·코일 우는 소리) ─────────

let audio: AudioContext | null = null;
function ac(): AudioContext | null {
  if (!muskSoundOn()) return null;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
    return audio;
  } catch {
    return null;
  }
}

/** 짧은 삑 소리(수화기·받아 적는 기계). 학생이 누를 때만 부른다. 소리를 끈 설정이면 울리지 않는다 */
export function beep(freq = 700, dur = 0.12, vol = 0.12, when = 0): void {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
  g.gain.setValueAtTime(vol, t0 + Math.max(0.01, dur - 0.02));
  g.gain.linearRampToValueAtTime(0, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/** 유도 코일·불꽃이 「치직」 우는 소리(짧게). 소리를 끈 설정이면 울리지 않는다 */
export function buzz(dur = 0.25, vol = 0.06): void {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sawtooth';
  o.frequency.value = 120;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

// ───────── 전파관 전용: 퍼져 나가는 전파 물결 · 불꽃 ─────────

/**
 * 퍼져 나가는 물결 고리(전파를 눈에 보이게 그린 것 — 단순하게 그린 모형). 한 메시(인스턴스 n 개, 그리기 호출 1).
 * 고리는 부모 좌표에서 xz 평면에 눕고(바닥과 나란히) 가운데 center 에서 바깥으로 퍼진다. 고리마다 투명도가 따로라
 * 멀어질수록 옅어진다(멀어지면 약해짐 — 일반 원리). on(true) 로 내보내고, 끄면 이미 나간 고리만 끝까지 퍼진다.
 * tilt 를 주면 세운 고리(yz 평면 등)로 쓸 수 있다: mesh.rotation 을 바꾸면 된다.
 */
export class WaveRings {
  readonly mesh: THREE.InstancedMesh;
  private fade: THREE.InstancedBufferAttribute;
  private age: number[];
  private alive: boolean[];
  private next = 0;
  private acc = 0;
  emitting = false;
  /** 고리 사이 시간(초) */
  every = 0.32;
  /** 퍼지는 빠르기(m/초) */
  speed = 0.9;
  /** 이 반지름에서 다 옅어진다(m) */
  reach = 3.2;
  /** 처음 밝기(0~1) */
  strength = 1;
  /** 고리가 지나지 못하는 반지름(거울처럼 막힐 때) — 없으면 Infinity */
  limit = Infinity;
  /** 셰이더 값: uClip = 그리는 x 범위(메시 자기 좌표, [최소, 최대]) — 거울 뒤쪽을 자를 때 */
  readonly uniforms: { uColor: { value: THREE.Color }; uClip: { value: THREE.Vector2 } };
  constructor(color: number, private n = 10, width = 0.025) {
    const geo = new THREE.RingGeometry(1 - width, 1, 72, 1);
    geo.rotateX(-Math.PI / 2);
    this.fade = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    geo.setAttribute('aFade', this.fade);
    this.uniforms = { uColor: { value: new THREE.Color(color) }, uClip: { value: new THREE.Vector2(-1e4, 1e4) } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader:
        'attribute float aFade; varying float vF; varying float vX; void main(){ vF = aFade; vec4 p = instanceMatrix * vec4(position, 1.0); vX = p.x; gl_Position = projectionMatrix * modelViewMatrix * p; }',
      fragmentShader:
        'uniform vec3 uColor; uniform vec2 uClip; varying float vF; varying float vX; void main(){ if (vF < 0.004 || vX < uClip.x || vX > uClip.y) discard; gl_FragColor = vec4(uColor, vF); }',
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    mat.name = 'rd:waveRings';
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.age = new Array(n).fill(0);
    this.alive = new Array(n).fill(false);
    this.update(0);
  }
  /** 고리 하나를 바로 내보낸다(불꽃 한 번 = 물결 한 번) */
  pulse(): void {
    this.age[this.next] = 0;
    this.alive[this.next] = true;
    this.next = (this.next + 1) % this.n;
  }
  clear(): void {
    this.alive.fill(false);
    this.update(0);
  }
  update(dt: number): void {
    if (this.emitting) {
      this.acc += dt;
      while (this.acc >= this.every) {
        this.acc -= this.every;
        this.pulse();
      }
    } else this.acc = this.every;
    const m = new THREE.Matrix4();
    let vis = 0;
    for (let i = 0; i < this.n; i++) {
      let f = 0;
      let r = 0.0001;
      if (this.alive[i]) {
        this.age[i]! += dt;
        r = 0.04 + this.age[i]! * this.speed;
        if (r > this.reach || r > this.limit) this.alive[i] = false;
        else f = this.strength * Math.pow(1 - r / this.reach, 1.4);
      }
      this.fade.setX(i, f);
      if (f > 0.004) vis++;
      m.makeScale(r, r, r);
      this.mesh.setMatrixAt(i, m);
    }
    this.fade.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = vis > 0;
  }
  /** 그리는 x 범위(메시 자기 좌표) — 거울 뒤를 자를 때 */
  clipX(min: number, max: number): void {
    this.uniforms.uClip.value.set(min, max);
  }
  /** 가운데 r 거리에서의 물결 밝기(0~1) — 체험 판정용(그림과 같은 식) */
  at(r: number): number {
    return r >= this.reach ? 0 : this.strength * Math.pow(1 - r / this.reach, 1.4);
  }
}

/**
 * 불꽃(두 금속 공 사이 틈에서 번쩍이는 지그재그 빛 + 둘레 빛). a → b 사이(부모 좌표). flash() 로 한 번 번쩍, update(dt) 로 사그라짐.
 * 메시 둘(빛줄기·둘레 빛)이며 꺼져 있을 때는 그리지 않는다.
 */
export class Spark {
  readonly group = new THREE.Group();
  private bolt: THREE.Mesh;
  private halo: THREE.Mesh;
  private k = 0;
  private rnd = rng(7);
  constructor(
    c: Ctx,
    private a: THREE.Vector3,
    private b: THREE.Vector3,
    size = 1
  ) {
    this.bolt = new THREE.Mesh(new THREE.BufferGeometry(), c.M.spark);
    const haloMat = c.P.get('rd:sparkHalo', () => new THREE.MeshBasicMaterial({ color: 0xbfd4ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(0.03 * size, 12, 8), haloMat);
    this.halo.position.copy(a).add(b).multiplyScalar(0.5);
    this.halo.renderOrder = 5;
    this.group.add(this.bolt, this.halo);
    this.reshape(size);
    this.group.visible = false;
  }
  private reshape(size: number): void {
    const pts: THREE.Vector3[] = [];
    const n = 5;
    const d = this.b.clone().sub(this.a);
    const len = d.length();
    const side = new THREE.Vector3(0, 1, 0).cross(d).normalize();
    if (side.lengthSq() < 0.1) side.set(1, 0, 0);
    const up = d.clone().cross(side).normalize();
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = this.a.clone().addScaledVector(d, u);
      if (i > 0 && i < n) p.addScaledVector(side, (this.rnd() - 0.5) * len * 0.5).addScaledVector(up, (this.rnd() - 0.5) * len * 0.5);
      pts.push(p);
    }
    this.bolt.geometry.dispose();
    this.bolt.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.2), 16, 0.0035 * size, 4, false);
  }
  flash(strength = 1, size = 1): void {
    this.k = Math.max(this.k, strength);
    this.reshape(size);
  }
  get on(): boolean {
    return this.k > 0.05;
  }
  update(dt: number): void {
    this.k = Math.max(0, this.k - dt * 7);
    this.group.visible = this.k > 0.05;
    const s = 0.6 + this.k * 0.8;
    this.halo.scale.setScalar(s);
  }
}

/**
 * 흐르는 물결 무늬 텍스처(벽 띠·바닥 무늬): 사인 물결 줄 몇 개를 그린 가로로 이어지는 텍스처. 돌려준 texture.offset.x 를 늘리면 흐른다.
 */
export function waveTex(color: number, bright: boolean, rows = 3, w = 1024, h = 128): THREE.CanvasTexture {
  const t = canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    for (let r = 0; r < rows; r++) {
      const cy = ((r + 0.5) / rows) * h;
      const amp = h / rows / 2.8;
      const cycles = 3 + r * 2;
      g.strokeStyle = css(color);
      g.globalAlpha = (bright ? 0.55 : 0.7) * (1 - r * 0.18);
      g.lineWidth = Math.max(2, 5 - r);
      g.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = cy + Math.sin((x / w) * Math.PI * 2 * cycles) * amp;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** 검증 훅(개발 때만): window.__radio[전시대 id] = { 단계 이름: 함수 } — scripts/tech-radio-check.mjs 가 차례로 부른다 */
export function testHook(id: string, steps: Record<string, () => void>): void {
  if (!import.meta.env.DEV) return;
  const w = window as unknown as { __radio?: Record<string, Record<string, () => void>> };
  (w.__radio ??= {})[id] = steps;
}

/** 구역 안 전시 한 개(구역 index.ts 가 모아 Zone 으로 돌려준다) */
export interface Part {
  stations: number;
  update(dt: number, t: number): void;
  dispose?(): void;
}

/** 움직이는 묶음 안의 메시를 재질별로 합쳐 그리기 횟수를 줄인다(keep 은 따로 움직이거나 숨기는 것) */
export function packGroup(g: THREE.Object3D, keep: THREE.Object3D[] = []): void {
  mergeStatic(g, keep);
}
