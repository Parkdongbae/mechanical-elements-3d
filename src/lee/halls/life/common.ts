// 생활 산업관 공통 도우미(주인이 만든다 — 구역 작업자는 가져다 쓰기만 하고 고치지 않는다):
// 재질 모으기(Palette, 합치기용), 정적 묶음(statics), 받침, 전시 조명, 이름표·이름표 묶음, 캔버스 텍스처, 사람 인형, 안내대.
// 움직이지 않는 것은 c.statics 에 넣는다 — index.ts 가 구역을 다 지은 뒤 묶음마다 한 번 합친다(mergeStatic + collapseStatics).
// 합친 뒤에는 재질 값을 바꿔도 겉모습이 바뀌지 않으므로, 색·투명도·위치가 바뀌는 것은 statics 밖(kit.root 아래)에 둔다.
// (정주영 박물관 자동차관·제철관 common.ts 와 같은 방식.)

import * as THREE from 'three';
import type { HallKit } from '../../../musk/kit/hallkit';
import { darkMetal, emissive } from '../../../musk/kit/mats';
import { lightCone } from '../../../musk/kit/fx';
import { LAYER_NO_REFLECT } from '../../../musk/kit/env';
import { BRIGHT } from '../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../musk/kit/text';

/** 생활 산업관 주제색(밀색) · 두 번째 색(설탕 흰색) — registry 와 같은 값 */
export const LIFE_COLOR = 0xd9b26a;
export const LIFE_COLOR2 = 0xf4f1ea;
/** 창업 세대 구역 조명(따뜻한 등) */
export const WARM = 0xffcf94;
/** 다음 세대 구역 조명(중간 색 — 옅은 노랑 흰빛) */
export const MID = 0xffe9cc;
/** 지금 구역 조명(밝고 차가운 색) */
export const COOL = 0xdcefff;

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
  /** 움직이지 않는 것(합쳐진다) */
  statics: THREE.Group;
  bright: boolean;
  M: ReturnType<typeof shared>;
}

function shared(P: Palette, bright: boolean) {
  return {
    plinth: P.get('lf:plinth', () => (bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, metalness: 0.05, roughness: 0.45 }) : darkMetal({ color: 0x1d2128, rough: 0.3 }))),
    plinthTop: P.get('lf:plinthTop', () =>
      bright ? new THREE.MeshPhysicalMaterial({ color: BRIGHT.plinthTop, metalness: 0.05, roughness: 0.3, clearcoat: 0.6 }) : new THREE.MeshPhysicalMaterial({ color: 0x0e1116, metalness: 0.4, roughness: 0.14, clearcoat: 1 })
    ),
    glow: P.get('lf:glow', () => emissive(LIFE_COLOR, bright ? 2.2 : 3.6)),
    glowSoft: P.get('lf:glowSoft', () => emissive(LIFE_COLOR2, bright ? 1.8 : 3)),
    frame: P.get('lf:frame', () => darkMetal({ color: 0x3a4049, rough: 0.35 })),
    can: P.get('lf:can', () => darkMetal({ color: 0x15181d })),
    lens: P.get('lf:lens', () => emissive(0xfff1de, 6)),
    lensWarm: P.get('lf:lensWarm', () => emissive(WARM, 6)),
    lensMid: P.get('lf:lensMid', () => emissive(MID, 6)),
    lensCool: P.get('lf:lensCool', () => emissive(COOL, 6)),
    /** 기기 몸통(로고 없는 무광 검정·짙은 회색·은색) */
    caseBlack: P.get('lf:caseBlack', () => new THREE.MeshStandardMaterial({ color: 0x1b1d21, metalness: 0.25, roughness: 0.55 })),
    caseGrey: P.get('lf:caseGrey', () => new THREE.MeshStandardMaterial({ color: 0x5b616b, metalness: 0.45, roughness: 0.4 })),
    caseSilver: P.get('lf:caseSilver', () => new THREE.MeshStandardMaterial({ color: 0xb9c0c8, metalness: 0.85, roughness: 0.28 })),
    rubber: P.get('lf:rubber', () => new THREE.MeshStandardMaterial({ color: 0x101113, metalness: 0, roughness: 0.85 })),
    /** 꺼진 화면(검은 유리) */
    screenOff: P.get('lf:screenOff', () => new THREE.MeshPhysicalMaterial({ color: 0x07090c, metalness: 0.1, roughness: 0.08, clearcoat: 1 })),
    white: P.get('lf:white', () => new THREE.MeshStandardMaterial({ color: 0xeef1f4, roughness: 0.5 })),
    ink: P.get('lf:ink', () => new THREE.MeshStandardMaterial({ color: 0x15181d, metalness: 0.2, roughness: 0.6 })),
    /** 가전 몸체(아이보리·흰색·나무·고무) */
    cream: P.get('lf:cream', () => new THREE.MeshStandardMaterial({ color: 0xe9e2d0, roughness: 0.5, metalness: 0.05 })),
    appliance: P.get('lf:appliance', () => new THREE.MeshStandardMaterial({ color: 0xe6e9ec, roughness: 0.4, metalness: 0.15 })),
    wood: P.get('lf:wood', () => new THREE.MeshStandardMaterial({ color: bright ? 0x9a6a3e : 0x6e4526, roughness: 0.62, metalness: 0.02 })),
    woodDark: P.get('lf:woodDark', () => new THREE.MeshStandardMaterial({ color: bright ? 0x6c4524 : 0x45291a, roughness: 0.7 })),
    mannequin: P.get('lf:mannequin', () => new THREE.MeshStandardMaterial({ color: 0x5c6878, roughness: 0.45, metalness: 0.2 })),
    /** 공장 기계: 철(칠한 짙은 청회색)·반짝이는 강철·놋쇠·옛 공장 초록 칠 */
    iron: P.get('lf:iron', () => new THREE.MeshStandardMaterial({ color: bright ? 0x59636d : 0x3e464f, metalness: 0.55, roughness: 0.5 })),
    steel: P.get('lf:steel', () => new THREE.MeshStandardMaterial({ color: 0xc3cad2, metalness: 0.85, roughness: 0.3 })),
    brass: P.get('lf:brass', () => new THREE.MeshStandardMaterial({ color: 0xc79a45, metalness: 0.8, roughness: 0.35 })),
    paintGreen: P.get('lf:paintGreen', () => new THREE.MeshStandardMaterial({ color: bright ? 0x5f8f72 : 0x3f6a52, metalness: 0.3, roughness: 0.55 })),
    paintRed: P.get('lf:paintRed', () => new THREE.MeshStandardMaterial({ color: 0xb0463a, metalness: 0.25, roughness: 0.55 })),
    belt: P.get('lf:belt', () => new THREE.MeshStandardMaterial({ color: 0x2b2e33, metalness: 0.05, roughness: 0.85 })),
    glassTank: P.get('lf:glassTank', () => new THREE.MeshPhysicalMaterial({ color: 0xcfe6ef, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false })),
    sack: P.get('lf:sack', () => new THREE.MeshStandardMaterial({ color: bright ? 0xd8c59a : 0xb9a679, roughness: 0.95 })),
    flour: P.get('lf:flour', () => new THREE.MeshStandardMaterial({ color: 0xf3ecd9, roughness: 0.95 })),
    sugarWhite: P.get('lf:sugarWhite', () => new THREE.MeshStandardMaterial({ color: 0xfbfaf6, roughness: 0.55, metalness: 0 })),
    rawSugar: P.get('lf:rawSugar', () => new THREE.MeshStandardMaterial({ color: 0xa8743a, roughness: 0.8 })),
    molasses: P.get('lf:molasses', () => new THREE.MeshStandardMaterial({ color: 0x4a2a12, roughness: 0.35, metalness: 0.05 })),
    woolRaw: P.get('lf:woolRaw', () => new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: 1 })),
    clothRed: P.get('lf:clothRed', () => new THREE.MeshStandardMaterial({ color: 0x8a2b25, roughness: 0.95 })),
    clothBlue: P.get('lf:clothBlue', () => new THREE.MeshStandardMaterial({ color: 0x2e4868, roughness: 0.95 })),
    clothGrey: P.get('lf:clothGrey', () => new THREE.MeshStandardMaterial({ color: 0x7c7a72, roughness: 0.95 }))
  };
}

export function makeCtx(kit: HallKit, name = 'life:statics'): Ctx {
  const P = new Palette();
  const statics = new THREE.Group();
  statics.name = name;
  kit.root.add(statics);
  return { kit, P, statics, bright: kit.bright, M: shared(P, kit.bright) };
}

/** 같은 재질 모음을 쓰되 정적 묶음만 따로인 Ctx(구역마다 하나 — index.ts 가 만들어 넘긴다) */
export function childCtx(c: Ctx, name: string): Ctx {
  const statics = new THREE.Group();
  statics.name = name;
  c.kit.root.add(statics);
  return { ...c, statics };
}

/** 둥근 받침(정적 묶음). 윗면 높이 h */
export function roundPlinth(c: Ctx, x: number, z: number, r: number, h: number, collide = true): void {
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
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), c.M.plinth);
  body.position.set(x, 0, z);
  body.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.CircleGeometry(r - e - 0.01, 48), c.M.plinthTop);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, h + 0.003, z);
  top.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.06, 0.016, 6, 64), c.M.glow);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.05, z);
  c.statics.add(body, top, ring);
  if (collide) c.kit.collider.addCircle(x, z, r + 0.12);
}

/** 네모 받침(정적 묶음). 가운데 [x,z], 반 너비 hw·반 깊이 hd, 윗면 높이 h */
export function boxPlinth(c: Ctx, x: number, z: number, hw: number, hd: number, h: number, collide = true): void {
  // 몸통 윗면(h - 0.02)은 윗판(h - 0.03 ~ h) 속에 묻힌다 — 같은 높이 면이 겹치지 않게. 윗판 윗면 = h
  const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, h - 0.1, hd * 2), c.M.plinth);
  body.position.set(x, 0.08 + (h - 0.1) / 2, z);
  body.receiveShadow = true;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 0.1, 0.08, hd * 2 - 0.1), c.M.frame);
  foot.position.set(x, 0.04, z);
  const top = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.02, 0.03, hd * 2 + 0.02), c.M.plinthTop);
  top.position.set(x, h - 0.015, z);
  top.receiveShadow = true;
  c.statics.add(body, foot, top);
  for (const [w, d, ox, oz] of [
    [hw * 2 - 0.1, 0.02, 0, hd - 0.05],
    [hw * 2 - 0.1, 0.02, 0, -hd + 0.05],
    [0.02, hd * 2 - 0.1, hw - 0.05, 0],
    [0.02, hd * 2 - 0.1, -hw + 0.05, 0]
  ] as const) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), c.M.glow);
    s.position.set(x + ox, 0.07, z + oz);
    c.statics.add(s);
  }
  if (collide) c.kit.collider.addBox(x, z, hw + 0.1, hd + 0.1);
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다). 그림자는 관 전체 3개까지(kit.shadowBudget) */
export function light(
  c: Ctx,
  from: [number, number, number],
  to: [number, number, number],
  o: { color?: number; intensity?: number; angle?: number; cone?: number; shadow?: boolean; lens?: 'warm' | 'mid' | 'cool' } = {}
): THREE.SpotLight {
  const color = o.color ?? 0xffeedd;
  const angle = o.angle ?? 0.3;
  const s = new THREE.SpotLight(color, (o.intensity ?? 160) * 2.2 * (c.bright ? 0.6 : 1), 0, angle, 0.5, 2);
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
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), o.lens === 'cool' ? c.M.lensCool : o.lens === 'mid' ? c.M.lensMid : o.lens === 'warm' ? c.M.lensWarm : c.M.lens);
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -0.131;
  fix.add(can, lens);
  fix.position.set(from[0], from[1] + 0.1, from[2]);
  fix.lookAt(...to);
  fix.rotateX(-Math.PI / 2);
  c.statics.add(fix);
  // 등 통이 공중에 떠 보이지 않게 천장(높이 7 m)까지 가는 매달이 막대
  const top = 7 - 0.02;
  const hb = from[1] + 0.22;
  if (top - hb > 0.05) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - hb, 5), c.M.can);
    rod.position.set(from[0], (top + hb) / 2, from[2]);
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
 * 작은 이름표(어두운 바탕 판 + 글자) — 밝은/어두운 두 모드에서 모두 읽힌다. 앞면 +z, 판 가운데가 원점. h: 글자 높이(m)
 */
export function tag(text: string, h: number, color = LIFE_COLOR): THREE.Mesh {
  const px = 64;
  const cv = document.createElement('canvas');
  const g0 = cv.getContext('2d')!;
  g0.font = `800 ${px}px ${FONT}`;
  const tw = Math.ceil(g0.measureText(text).width);
  cv.width = tw + 56;
  cv.height = px + 36;
  const g = cv.getContext('2d')!;
  g.fillStyle = 'rgba(10,14,20,0.9)';
  roundRect(g, 0, 0, cv.width, cv.height, 18);
  g.fill();
  g.fillStyle = css(color);
  g.fillRect(0, 10, 8, cv.height - 20);
  g.font = `800 ${px}px ${FONT}`;
  g.fillStyle = '#ffffff';
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(text, 30, cv.height / 2 + 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const hh = h * (cv.height / px);
  const m = new THREE.Mesh(new THREE.PlaneGeometry((hh * cv.width) / cv.height, hh), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.renderOrder = 3;
  return m;
}

export interface TagItem {
  text: string;
  pos: [number, number, number];
  yaw?: number;
  pitch?: number;
  color?: number;
}

/** 여러 이름표를 한 텍스처 아틀라스로(그리기 호출 1). items 의 pos 는 묶음 좌표, 판은 +z 를 본다(yaw 로 돌림) */
export function tagSheet(items: TagItem[], h: number): THREE.Mesh {
  const px = 56;
  const rowH = px + 30;
  const cv = document.createElement('canvas');
  const g0 = cv.getContext('2d')!;
  g0.font = `800 ${px}px ${FONT}`;
  const widths = items.map((it) => Math.min(1024, Math.ceil(g0.measureText(it.text).width) + 48));
  const AW = 1024;
  const place: { x: number; y: number; w: number }[] = [];
  let x = 0;
  let y = 0;
  for (const w of widths) {
    if (x + w > AW) {
      x = 0;
      y += rowH + 4;
    }
    place.push({ x, y, w });
    x += w + 4;
  }
  const AH = 1 << Math.ceil(Math.log2(y + rowH + 4));
  cv.width = AW;
  cv.height = AH;
  const g = cv.getContext('2d')!;
  items.forEach((it, i) => {
    const p = place[i]!;
    g.fillStyle = 'rgba(10,14,20,0.9)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? LIFE_COLOR);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    // 칸 폭(그림 폭 1024 px)보다 긴 글은 잘리지 않게 글자를 줄인다
    const tw = g.measureText(it.text).width;
    if (tw > p.w - 32) g.font = `800 ${Math.floor((px * (p.w - 32)) / tw)}px ${FONT}`;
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
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.x + uv.getX(k) * p.w) / AW, 1 - (p.y + (1 - uv.getY(k)) * rowH) / AH);
    if (it.pitch) geo.rotateX(-it.pitch);
    if (it.yaw) geo.rotateY(it.yaw);
    geo.translate(...it.pos);
    geos.push(geo);
  });
  const m = new THREE.Mesh(mergeIndexed(geos), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 3;
  return m;
}

/** 색인 있는 평면 도형들(같은 속성: position·normal·uv)을 하나로 */
export function mergeIndexed(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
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

/** 사람 인형(키 h m, 원점 = 발) — 크기 비교용, 재질 하나 */
export function person(mat: THREE.Material, h = 1.7): THREE.Group {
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
  add(new THREE.CapsuleGeometry(0.05 * s, 0.55 * s, 4, 8), -0.24, 1.08);
  add(new THREE.CapsuleGeometry(0.05 * s, 0.55 * s, 4, 8), 0.24, 1.08);
  return g;
}

/** 안내대(기울어진 윗판) — 벽 전시를 읽는 자리 */
export function lectern(c: Ctx, x: number, z: number, yaw = 0): void {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 0.26), c.M.plinth);
  post.position.y = 0.475;
  g.add(post);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.46), c.M.plinthTop);
  top.position.set(0, 1.0, 0.02);
  top.rotation.x = -0.35;
  g.add(top);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.012, 0.02), c.M.glow);
  strip.position.set(0, 1.03, 0.235);
  strip.rotation.x = -0.35;
  g.add(strip);
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  c.statics.add(g);
  c.kit.collider.addCircle(x, z, 0.4);
}

/** 바닥에 까는 그림 판(그리기 호출 1). 가운데 [x,z], 크기 w×d, 그림 위쪽 = -z(북쪽) */
export function floorDecal(c: Ctx, x: number, z: number, w: number, d: number, tex: THREE.Texture, y = 0.006, opacity = 1): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  m.renderOrder = 1;
  c.kit.root.add(m);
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

/** 두 점 사이 막대 */
export function rod(a: [number, number, number], b: [number, number, number], r: number, mat: THREE.Material, seg = 8): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), seg), mat);
  m.position.copy(va).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

/** 둥근 모서리 판(기기 몸통·화면) — 너비 w, 높이 h, 두께 t, 모서리 반지름 r. 앞면 +z, 가운데가 원점 */
export function roundedSlab(w: number, h: number, t: number, r: number, bevel = 0): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const x0 = -w / 2;
  const y0 = -h / 2;
  const rr = Math.min(r, w / 2, h / 2);
  s.moveTo(x0 + rr, y0);
  s.lineTo(x0 + w - rr, y0);
  s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + rr);
  s.lineTo(x0 + w, y0 + h - rr);
  s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - rr, y0 + h);
  s.lineTo(x0 + rr, y0 + h);
  s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - rr);
  s.lineTo(x0, y0 + rr);
  s.quadraticCurveTo(x0, y0, x0 + rr, y0);
  const b = Math.min(bevel, t / 2.5);
  const geo = new THREE.ExtrudeGeometry(s, { depth: t - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 8 });
  geo.translate(0, 0, -(t - 2 * b) / 2);
  return geo;
}
