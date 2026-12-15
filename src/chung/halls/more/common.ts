// 전자·의료관 공통 도우미: 재질 모으기(합치기용), 받침, 조명, 이름표, 캔버스 그림, 사람 인형.
// 움직이지 않는 것은 모두 c.statics 에 넣고 build 끝에 한 번 합친다(mergeStatic) — 그리기 호출을 아끼려고.
// (조선관 ship/common.ts 와 같은 방식. 키트로 올리면 좋을 것: Palette·plinth·light·tagSheet)

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HallKit } from '../../../musk/kit/hallkit';
import { darkMetal, emissive } from '../../../musk/kit/mats';
import { lightCone } from '../../../musk/kit/fx';
import { LAYER_NO_REFLECT } from '../../../musk/kit/env';
import { BRIGHT } from '../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../musk/kit/text';

export const TEAL = 0x14b8a6;
export const TEAL2 = 0x9ff5e6;
export const AMBER = 0xffb347;

/** 방 치수(관 전체가 같은 값을 쓴다) */
export const W = 30;
export const D = 24;
export const H = 6;
/** 「그때」와 「지금」 경계(x) */
export const NOW_X = 10.6;

/** 전시대 윗면 높이(받침을 직접 만드는 곳이 이 값을 읽어 물체를 얹는다) */
export const PH = {
  chip: 0.32,
  mem: 0.22,
  elev: 0.14,
  sea: 0.74,
  see: 0.4,
  asan: 0.5,
  hmm: 0.8,
  quiz: 0.9
};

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

export interface TagItem {
  text: string;
  pos: [number, number, number];
  yaw?: number;
  pitch?: number;
  color?: number;
  /** 글자 높이(m) — 없으면 묶음 기본값 */
  h?: number;
}

export interface Ctx {
  kit: HallKit;
  P: Palette;
  statics: THREE.Group;
  bright: boolean;
  M: ReturnType<typeof shared>;
  /** 이름표 모음(관 전체를 한 장 그림·한 메시로 합친다 — flushTags) */
  tagItems: TagItem[];
}

function shared(P: Palette, bright: boolean) {
  return {
    plinth: P.get('mo:plinth', () => (bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, metalness: 0.05, roughness: 0.45 }) : darkMetal({ color: 0x1d2128, rough: 0.3 }))),
    plinthTop: P.get('mo:plinthTop', () =>
      bright ? new THREE.MeshPhysicalMaterial({ color: BRIGHT.plinthTop, metalness: 0.05, roughness: 0.3, clearcoat: 0.6 }) : new THREE.MeshPhysicalMaterial({ color: 0x0e1116, metalness: 0.4, roughness: 0.14, clearcoat: 1 })
    ),
    glow: P.get('mo:glow', () => emissive(TEAL, bright ? 2.2 : 3.5)),
    glowAmber: P.get('mo:glowAmber', () => emissive(0xff9a3c, bright ? 2 : 3.2)),
    frame: P.get('mo:frame', () => darkMetal({ color: 0x3a4049, rough: 0.35 })),
    steel: P.get('mo:steel', () => new THREE.MeshStandardMaterial({ color: bright ? 0xaeb6bf : 0x8e98a3, metalness: 0.85, roughness: 0.35 })),
    dark: P.get('mo:dark', () => new THREE.MeshStandardMaterial({ color: 0x2c3138, metalness: 0.7, roughness: 0.45 })),
    yellow: P.get('mo:yellow', () => new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.55, metalness: 0.2 })),
    can: P.get('mo:can', () => darkMetal({ color: 0x15181d })),
    lens: P.get('mo:lens', () => emissive(0xfff1de, 6)),
    lensWarm: P.get('mo:lensWarm', () => emissive(0xffc27a, 6)),
    lensCool: P.get('mo:lensCool', () => emissive(0xdcefff, 6))
  };
}

export function makeCtx(kit: HallKit): Ctx {
  const P = new Palette();
  const statics = new THREE.Group();
  statics.name = 'more:statics';
  kit.root.add(statics);
  return { kit, P, statics, bright: kit.bright, M: shared(P, kit.bright), tagItems: [] };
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
    s.shadow.camera.far = 20;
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

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export function smooth(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** 여러 이름표를 한 텍스처 아틀라스로(그리기 호출 1). items 의 pos 는 group 좌표, 판은 +z 를 본다(yaw 로 돌림) */
export function tagSheet(items: TagItem[], h: number): THREE.Mesh {
  const px = 56;
  const rowH = px + 30;
  const cv = document.createElement('canvas');
  const g0 = cv.getContext('2d')!;
  g0.font = `800 ${px}px ${FONT}`;
  const widths = items.map((it) => Math.ceil(g0.measureText(it.text).width) + 48);
  const Wc = 1024;
  const place: { x: number; y: number; w: number }[] = [];
  let x = 0;
  let y = 0;
  for (const w of widths) {
    if (x + w > Wc) {
      x = 0;
      y += rowH + 4;
    }
    place.push({ x, y, w });
    x += w + 4;
  }
  const Hc = 1 << Math.ceil(Math.log2(y + rowH + 4));
  cv.width = Wc;
  cv.height = Hc;
  const g = cv.getContext('2d')!;
  items.forEach((it, i) => {
    const p = place[i]!;
    g.fillStyle = 'rgba(10,14,20,0.9)';
    roundRect(g, p.x, p.y, p.w, rowH, 16);
    g.fill();
    g.fillStyle = css(it.color ?? TEAL);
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
  items.forEach((it, i) => {
    const p = place[i]!;
    const hh = (it.h ?? h) * (rowH / px);
    const ww = (hh * p.w) / rowH;
    const geo = new THREE.PlaneGeometry(ww, hh);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.x + uv.getX(k) * p.w) / Wc, 1 - (p.y + (1 - uv.getY(k)) * rowH) / Hc);
    if (it.pitch) geo.rotateX(-it.pitch);
    if (it.yaw) geo.rotateY(it.yaw);
    geo.translate(...it.pos);
    geos.push(geo);
  });
  const merged = mergeGeometries(geos, false)!;
  geos.forEach((g2) => g2.dispose());
  const m = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 3;
  return m;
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

/** 사람 인형 하나를 한 지오메트리로(키 h m, 원점 = 발) — InstancedMesh 에 쓴다 */
export function personGeo(h = 1.7): THREE.BufferGeometry {
  const s = h / 1.7;
  const parts: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, x: number, y: number): void => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.translate(x * s, y * s, 0);
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    parts.push(g);
  };
  add(new THREE.SphereGeometry(0.11 * s, 12, 10), 0, 1.58);
  add(new THREE.CapsuleGeometry(0.17 * s, 0.42 * s, 4, 10), 0, 1.13);
  add(new THREE.CapsuleGeometry(0.075 * s, 0.7 * s, 4, 8), -0.09, 0.42);
  add(new THREE.CapsuleGeometry(0.075 * s, 0.7 * s, 4, 8), 0.09, 0.42);
  add(new THREE.CapsuleGeometry(0.05 * s, 0.55 * s, 4, 8), -0.24, 1.08);
  add(new THREE.CapsuleGeometry(0.05 * s, 0.55 * s, 4, 8), 0.24, 1.08);
  const out = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return out;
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

/** 부모 좌표계 기준 위치를 정적 묶음에 더하는 도우미: 메시를 만들어 위치·회전을 주고 c.statics 에 넣는다 */
export function addStatic(c: Ctx, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  c.statics.add(m);
  return m;
}

/** 이름표를 모음에 더한다(위치는 parent 좌표 → 세계 좌표로 바꿔 둔다 — parent 는 움직이지 않는 묶음이어야 한다) */
export function addTags(c: Ctx, parent: THREE.Object3D, items: TagItem[], h: number): void {
  parent.updateWorldMatrix(true, false);
  for (const it of items) {
    const w = parent.localToWorld(new THREE.Vector3(...it.pos));
    c.tagItems.push({ ...it, pos: [w.x, w.y, w.z], h: it.h ?? h });
  }
}

/** 모은 이름표를 한 메시로(그리기 호출 1) */
export function flushTags(c: Ctx): void {
  if (!c.tagItems.length) return;
  const m = tagSheet(c.tagItems, 0.07);
  m.name = 'more:tags';
  c.kit.root.add(m);
  c.tagItems.length = 0;
}

/**
 * 그리기 호출 줄이기: root 아래의 움직이지 않는 메시(keep 과 그 자손은 뺀다)를 관 공용 정적 묶음(c.statics)으로 옮긴다.
 * 세계 좌표는 그대로 — 관을 다 지은 뒤 mergeStatic(c.statics) 한 번으로 같은 재질끼리 관 전체에서 합쳐진다.
 */
export function hoist(c: Ctx, root: THREE.Object3D, keep: THREE.Object3D[] = []): void {
  root.updateWorldMatrix(true, true);
  c.statics.updateWorldMatrix(true, false);
  const keepSet = new Set(keep);
  const list: THREE.Mesh[] = [];
  const visit = (o: THREE.Object3D): void => {
    if (keepSet.has(o)) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material) && m.visible) list.push(m);
    for (const ch of o.children) visit(ch);
  };
  visit(root);
  for (const m of list) c.statics.attach(m);
}

export interface View {
  pos: [number, number, number];
  target: [number, number, number];
}

/** 폰(세로 화면)에서는 카메라를 목표에서 더 물러나게 해 큰 전시물이 잘리지 않게 한다 */
export function fitView(v: View): View {
  const aspect = typeof window === 'undefined' ? 1.6 : window.innerWidth / Math.max(1, window.innerHeight);
  if (aspect >= 1) return v;
  const k = Math.min(2.0, 1 + (1 - aspect) * 1.3);
  const t = v.target;
  return { pos: [t[0] + (v.pos[0] - t[0]) * k, t[1] + (v.pos[1] - t[1]) * k * 0.9 + 0.4, t[2] + (v.pos[2] - t[2]) * k], target: t };
}
