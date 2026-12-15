// 제철관 주인 구역 공통 도우미: 재질 모으기(합치기용), 정적 묶음, 받침, 조명, 이름표, 달궈진 쇠 재질.
// 움직이지 않는 것은 모두 c.statics 에 넣고 build 끝에 한 번 합친다(mergeStatic) — 그리기 호출을 아끼려고.
// (조선관 common.ts 와 같은 방식.)

import * as THREE from 'three';
import type { HallKit } from '../../../musk/kit/hallkit';
import { darkMetal, emissive } from '../../../musk/kit/mats';
import { lightCone } from '../../../musk/kit/fx';
import { LAYER_NO_REFLECT } from '../../../musk/kit/env';
import { BRIGHT } from '../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../musk/kit/text';

export const STEEL_COLOR = 0xff4a1c;
export const STEEL_COLOR2 = 0xffb347;
export const WARM = 0xffc27a;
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
  statics: THREE.Group;
  bright: boolean;
  M: ReturnType<typeof shared>;
}

function shared(P: Palette, bright: boolean) {
  return {
    plinth: P.get('st:plinth', () => (bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, metalness: 0.05, roughness: 0.45 }) : darkMetal({ color: 0x1d2128, rough: 0.3 }))),
    plinthTop: P.get('st:plinthTop', () =>
      bright ? new THREE.MeshPhysicalMaterial({ color: BRIGHT.plinthTop, metalness: 0.05, roughness: 0.3, clearcoat: 0.6 }) : new THREE.MeshPhysicalMaterial({ color: 0x0e1116, metalness: 0.4, roughness: 0.14, clearcoat: 1 })
    ),
    glow: P.get('st:glow', () => emissive(STEEL_COLOR, bright ? 2.2 : 3.6)),
    glowAmber: P.get('st:glowAmber', () => emissive(STEEL_COLOR2, bright ? 2 : 3.2)),
    frame: P.get('st:frame', () => darkMetal({ color: 0x3a4049, rough: 0.35 })),
    can: P.get('st:can', () => darkMetal({ color: 0x15181d })),
    lens: P.get('st:lens', () => emissive(0xfff1de, 6)),
    lensWarm: P.get('st:lensWarm', () => emissive(0xffc27a, 6)),
    lensCool: P.get('st:lensCool', () => emissive(0xdcefff, 6)),
    /** 구조물 강철(청회색) */
    steel: P.get('st:steel', () => new THREE.MeshStandardMaterial({ color: bright ? 0x7d8794 : 0x69727e, metalness: 0.75, roughness: 0.42 })),
    steelDark: P.get('st:steelDark', () => new THREE.MeshStandardMaterial({ color: bright ? 0x4a525c : 0x3a4048, metalness: 0.7, roughness: 0.5 })),
    /** 칠한 철 구조(안전 주황) */
    paintOrange: P.get('st:paintOrange', () => new THREE.MeshStandardMaterial({ color: 0xd9632a, metalness: 0.35, roughness: 0.55 })),
    paintYellow: P.get('st:paintYellow', () => new THREE.MeshStandardMaterial({ color: 0xe0b020, metalness: 0.3, roughness: 0.55 })),
    concrete: P.get('st:concrete', () => new THREE.MeshStandardMaterial({ color: bright ? 0xb9bcc0 : 0x6e7378, roughness: 0.9 })),
    brick: P.get('st:brick', () => new THREE.MeshStandardMaterial({ color: 0x9c4a30, roughness: 0.85 })),
    ink: P.get('st:ink', () => new THREE.MeshStandardMaterial({ color: 0x15181d, metalness: 0.2, roughness: 0.6 })),
    mannequin: P.get('st:mannequin', () => new THREE.MeshStandardMaterial({ color: 0x5c6878, roughness: 0.45, metalness: 0.2 }))
  };
}

export function makeCtx(kit: HallKit): Ctx {
  const P = new Palette();
  const statics = new THREE.Group();
  statics.name = 'steel:statics';
  kit.root.add(statics);
  return { kit, P, statics, bright: kit.bright, M: shared(P, kit.bright) };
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

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다) */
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
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), o.lens === 'cool' ? c.M.lensCool : o.lens === 'warm' ? c.M.lensWarm : c.M.lens);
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

/** 결정적 난수(같은 모양이 매번 나오게) */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ───────── 달궈진 쇠 ─────────

/** 달아오른 정도(0 식음 ~ 1 아주 뜨거움) → 색(식을수록 노랑 → 주황 → 검붉음 → 회색). 화면용 sRGB 값 */
export function heatColor(h: number, out: THREE.Color): THREE.Color {
  const k = clamp01(h);
  if (k < 0.04) return out.setRGB(0.36, 0.38, 0.42);
  if (k < 0.3) return out.setRGB(lerp(0.36, 0.42, k / 0.3), lerp(0.38, 0.05, k / 0.3), lerp(0.42, 0.02, k / 0.3));
  if (k < 0.6) return out.setRGB(lerp(0.42, 1.0, (k - 0.3) / 0.3), lerp(0.05, 0.3, (k - 0.3) / 0.3), 0.02);
  if (k < 0.85) return out.setRGB(1.0, lerp(0.3, 0.7, (k - 0.6) / 0.25), lerp(0.02, 0.12, (k - 0.6) / 0.25));
  return out.setRGB(1.0, lerp(0.7, 0.95, (k - 0.85) / 0.15), lerp(0.12, 0.6, (k - 0.85) / 0.15));
}

/** 발광 재질 하나(색은 heatColor 로 직접 바꾼다). 밝은 모드에서도 빛나게 크게 */
export function moltenMat(h = 0.8, strength = 2.2): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x120a06, roughness: 0.5, metalness: 0.1 });
  const col = heatColor(h, new THREE.Color());
  m.emissive.copy(col);
  m.emissiveIntensity = strength;
  return m;
}

/** 달아오른 정도 h(0~1.1) → 발광 색(GLSL). 식을수록 노랑 → 주황 → 검붉음 */
export const HEAT_RAMP_GLSL = `
vec3 heatRamp(float h) {
  h = max(h, 0.0);
  vec3 c = vec3(0.45, 0.03, 0.0) * smoothstep(0.04, 0.3, h);
  c = mix(c, vec3(1.7, 0.42, 0.03), smoothstep(0.28, 0.6, h));
  c = mix(c, vec3(2.3, 1.3, 0.22), smoothstep(0.55, 0.85, h));
  c = mix(c, vec3(2.7, 2.3, 1.5), smoothstep(0.82, 1.1, h));
  return c * min(h * 4.0, 1.0) * 0.7;
}`;

/**
 * 알갱이마다 달아오른 정도(aHeat)를 따로 갖는 재질(InstancedMesh 용).
 * 바탕색은 instanceColor, 달아오른 정도는 geometry 의 InstancedBufferAttribute 'aHeat'(0~1).
 */
export function heatInstMat(base = 0xffffff, rough = 0.7): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: base, roughness: rough, metalness: 0.15 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHeat;\nvarying float vHeat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat = aHeat;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHeat;' + HEAT_RAMP_GLSL)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += heatRamp(vHeat);');
  };
  return m;
}

/**
 * 높이에 따라 달아오르는 면(고로 안쪽 벽돌 등). 월드 높이 yHot(낮은 쪽, yHot < yCold)에서 가장 뜨겁고 yCold 로 갈수록 식는다.
 * uWarm(0~1) 이 로의 달아오른 정도.
 */
export function heatSurfaceMat(base: number, yCold: number, yHot: number, uWarm: { value: number }, side: THREE.Side = THREE.FrontSide): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: base, roughness: 0.8, metalness: 0.05, side });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWarm = uWarm;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWarm;\nvarying float vWY;' + HEAT_RAMP_GLSL)
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\nfloat hh = (1.0 - smoothstep(' + yHot.toFixed(2) + ', ' + yCold.toFixed(2) + ', vWY)) * uWarm;\ntotalEmissiveRadiance += heatRamp(hh * 0.95) * 0.9;'
      );
  };
  return m;
}

// ───────── 글자 이름표 ─────────

/**
 * 작은 이름표(어두운 바탕 판 + 글자) — 밝은/어두운 두 모드에서 모두 읽힌다. 앞면 +z, 판 가운데가 원점.
 * h: 글자 높이(m)
 */
export function tag(text: string, h: number, color = STEEL_COLOR): THREE.Mesh {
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

/** 여러 이름표를 한 텍스처 아틀라스로(그리기 호출 1). items 의 pos 는 group 좌표, 판은 +z 를 본다(yaw 로 돌림) */
export function tagSheet(items: { text: string; pos: [number, number, number]; yaw?: number; pitch?: number; color?: number }[], h: number): THREE.Mesh {
  const px = 56;
  const rowH = px + 30;
  const cv = document.createElement('canvas');
  const g0 = cv.getContext('2d')!;
  g0.font = `800 ${px}px ${FONT}`;
  const widths = items.map((it) => Math.ceil(g0.measureText(it.text).width) + 48);
  const W = 1024;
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
    g.fillStyle = 'rgba(10,14,20,0.9)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? STEEL_COLOR);
    g.fillRect(p.x, p.y + 10, 7, rowH - 20);
    g.font = `800 ${px}px ${FONT}`;
    g.fillStyle = '#ffffff';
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
  const merged = mergeGeos(geos);
  const m = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 3;
  return m;
}

function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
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

/** 사람 인형(키 h m, 원점 = 발) — 크기 비교용 */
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

/** 안내대(기울어진 윗판) — 조종대로도 쓴다 */
export function lectern(c: Ctx, x: number, z: number, yaw = 0): void {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 0.26), c.M.plinth);
  post.position.y = 0.475;
  g.add(post);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.46), c.M.plinthTop);
  top.position.set(0, 1.0, 0.02);
  top.rotation.x = -0.35;
  g.add(top);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.012, 0.02), c.M.glowAmber);
  strip.position.set(0, 1.03, 0.235);
  strip.rotation.x = -0.35;
  g.add(strip);
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  c.statics.add(g);
  c.kit.collider.addCircle(x, z, 0.4);
}

/** 옆면 프로필(반지름, 높이) 점들로 돌림체(반쪽 단면 가능). phiStart·phiLength 는 rad */
export function latheOf(prof: [number, number][], seg: number, phiStart = 0, phiLength = Math.PI * 2): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    prof.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
    phiStart,
    phiLength
  );
}

/** 선분 위 한 점이 곡선 반지름(프로필에서 높이 y 일 때의 r) */
export function profileR(prof: [number, number][], y: number): number {
  if (y <= prof[0]![1]) return prof[0]![0];
  for (let i = 1; i < prof.length; i++) {
    const [r1, y1] = prof[i]!;
    const [r0, y0] = prof[i - 1]!;
    if (y <= y1) return y1 === y0 ? r1 : lerp(r0, r1, (y - y0) / (y1 - y0));
  }
  return prof[prof.length - 1]![0];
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

/** 두 점을 잇는 둥근 막대(관·살대) 메시 */
export function rod(a: [number, number, number], b: [number, number, number], r: number, mat: THREE.Material, seg = 8): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return m;
}

/** 빗금(단면) 무늬 텍스처: 가는 비스듬한 선. 단면 그림에서 자른 면을 보이는 데 쓴다 */
let hatchTexCache: THREE.CanvasTexture | null = null;
export function hatchTexture(): THREE.CanvasTexture {
  if (hatchTexCache) return hatchTexCache;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#d3d8de';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#4b535e';
  g.lineWidth = 6;
  for (let i = -128; i < 256; i += 32) {
    g.beginPath();
    g.moveTo(i, 128);
    g.lineTo(i + 128, 0);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.userData.keep = true;
  hatchTexCache = t;
  return t;
}

/**
 * 체험 카메라 맞춤: 좁은(세로) 화면에서는 전시물이 잘리지 않게 더 멀리 두고, 방 밖(벽 뒤)으로 나가면 같은 거리를 지키며 위로 올린다.
 * (조작 칸이 화면 오른쪽·아래를 덮으므로 폰에서는 거리를 더 둔다)
 */
export function fitView(v: { pos: [number, number, number]; target: [number, number, number] }): { pos: [number, number, number]; target: [number, number, number] } {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.7 : 1.3;
  const [tx, ty, tz] = v.target;
  let px = tx + (v.pos[0] - tx) * k;
  let py = ty + (v.pos[1] - ty) * k;
  let pz = tz + (v.pos[2] - tz) * k;
  const D = Math.hypot(px - tx, py - ty, pz - tz);
  const zMax = 13.2;
  const xMax = 20.8;
  if (pz > zMax || Math.abs(px) > xMax) {
    pz = Math.min(pz, zMax);
    px = Math.max(-xMax, Math.min(xMax, px));
    // 벽에 막혀 뒤로 못 물러나면 조금 올라가되, 너무 위에서 내려다보지 않게(내려다보는 각 42° 까지)
    const horiz = Math.hypot(px - tx, pz - tz);
    const up = Math.sqrt(Math.max(0.25, D * D - horiz * horiz));
    py = ty + Math.max(py - ty, Math.min(up, horiz * Math.tan((42 * Math.PI) / 180)));
    py = Math.min(py, 9.0);
  }
  return { pos: [px, py, pz], target: v.target };
}

export function focusFit(x: { focus(view: { pos: [number, number, number]; target: [number, number, number] }, dur?: number): void }, v: { pos: [number, number, number]; target: [number, number, number] }, dur?: number): void {
  x.focus(fitView(v), dur);
}
