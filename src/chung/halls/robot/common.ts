// 로보틱스관 주인 구역 공통 도우미: 재질 모으기(합치기용), 정적 묶음, 받침, 조명, 이름표, 캔버스 그림,
// 그리고 관을 다 지은 뒤의 그리기 호출 줄이기(받침 합치기·글자 판 아틀라스·평판 한 번 그리기).
// 움직이지 않는 것은 모두 c.statics 에 넣고 build 끝에 한 번 합친다(mergeStatic).
// (조선관 common.ts·index.ts 와 같은 방식 — 키트로 올리면 좋을 것: Palette·plinth·light·mergeLabels·mergePedestals)

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HallKit } from '../../../musk/kit/hallkit';
import { darkMetal, emissive } from '../../../musk/kit/mats';
import { lightCone } from '../../../musk/kit/fx';
import { LAYER_NO_REFLECT } from '../../../musk/kit/env';
import { BRIGHT } from '../../../musk/kit/theme';
import { FONT, css, roundRect } from '../../../musk/kit/text';

/** 관 주제색: 밝고 차가운 은청색 */
export const ROBOT_COLOR = 0x8fb3d9;
export const ROBOT_COLOR2 = 0xe6f0fb;
/** 진한 강조색(글자·띠) */
export const ROBOT_INK = 0x3d7fc4;
/** 안전 노랑(시험장 경계) */
export const SAFETY = 0xf2c230;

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
    plinth: P.get('rb:plinth', () => (bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, metalness: 0.05, roughness: 0.45 }) : darkMetal({ color: 0x1d2128, rough: 0.3 }))),
    plinthTop: P.get('rb:plinthTop', () =>
      bright ? new THREE.MeshPhysicalMaterial({ color: BRIGHT.plinthTop, metalness: 0.05, roughness: 0.3, clearcoat: 0.6 }) : new THREE.MeshPhysicalMaterial({ color: 0x0e1116, metalness: 0.4, roughness: 0.14, clearcoat: 1 })
    ),
    glow: P.get('rb:glow', () => emissive(0x9fd0ff, bright ? 2.2 : 3.5)),
    frame: P.get('rb:frame', () => darkMetal({ color: 0x3a4049, rough: 0.35 })),
    alu: P.get('rb:alu', () => new THREE.MeshStandardMaterial({ color: 0xc3cbd4, metalness: 0.85, roughness: 0.32 })),
    can: P.get('rb:can', () => darkMetal({ color: 0x15181d })),
    lensCool: P.get('rb:lensCool', () => emissive(0xdcefff, 6))
  };
}

export function makeCtx(kit: HallKit): Ctx {
  const P = new Palette();
  const statics = new THREE.Group();
  statics.name = 'robot:statics';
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
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 56), c.M.plinth);
  body.position.set(x, 0, z);
  body.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.CircleGeometry(r - e - 0.01, 56), c.M.plinthTop);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, h + 0.003, z);
  top.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.06, 0.016, 6, 72), c.M.glow);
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
  if (collide) c.kit.collider.addBox(x, z, hw + 0.1, hd + 0.1);
}

/** 전시 조명(등기구는 정적 묶음으로 합쳐진다) */
export function light(
  c: Ctx,
  from: [number, number, number],
  to: [number, number, number],
  o: { color?: number; intensity?: number; angle?: number; cone?: number; shadow?: boolean; far?: number } = {}
): THREE.SpotLight {
  const color = o.color ?? 0xeef5ff;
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
    s.shadow.camera.far = o.far ?? 16;
  }
  c.kit.root.add(s, s.target);
  const fix = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 12), c.M.can);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), c.M.lensCool);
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
export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const clamp01 = (v: number): number => clamp(v, 0, 1);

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
    g.fillStyle = css(it.color ?? ROBOT_COLOR);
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
  const merged = mergeGeometries(geos, false)!;
  geos.forEach((gg) => gg.dispose());
  const m = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 3;
  return m;
}

/**
 * 띄어쓰기 단위 줄바꿈(한글 낱말이 줄 끝에서 갈라지지 않게). 한 낱말이 줄보다 길 때만 글자 단위로 자른다.
 * 키트 wrapText 는 한글을 글자마다 자르므로, 관 안 캔버스 글은 이것을 쓴다.
 */
export function wordWrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(/ +/).filter((w) => w.length);
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (g.measureText(test).width <= maxW || !line) {
        line = test;
      } else {
        out.push(line);
        line = w;
      }
      // 낱말 하나가 줄보다 길면 글자 단위로 나눈다
      while (g.measureText(line).width > maxW && line.length > 1) {
        let k = line.length - 1;
        while (k > 1 && g.measureText(line.slice(0, k)).width > maxW) k--;
        out.push(line.slice(0, k));
        line = line.slice(k);
      }
    }
    out.push(line);
  }
  return out;
}

let measureCv: CanvasRenderingContext2D | null = null;
/**
 * 키트 패널(kit.panel)에 넘기기 전에 제목·본문을 띄어쓰기 단위로 미리 나눠 줄바꿈(\n)을 넣는다.
 * 키트 panelTexture 와 같은 글꼴·너비(오른쪽 도해 칸이 있으면 512 px, 아니면 884 px)로 잰다.
 */
export function wordPanel<T extends { title: string; body?: string; kicker?: string; draw?: unknown; drawAt?: 'right' | 'bottom'; ratio?: number }>(spec: T): T {
  measureCv ??= document.createElement('canvas').getContext('2d')!;
  const g = measureCv;
  const right = !!spec.draw && (spec.drawAt ?? 'right') === 'right';
  const textW = (right ? 1024 * 0.5 : 1024 - 140) - 4;
  g.font = `900 64px ${FONT}`;
  const tl = wordWrap(g, spec.title, textW);
  let body = spec.body;
  let bl: string[] = [];
  if (body) {
    g.font = `500 34px ${FONT}`;
    bl = wordWrap(g, body, textW);
    body = bl.join('\n');
  }
  // 본문 마지막 줄이 키트의 잘라내기(y > H − 60)에 걸리지 않게 세로 비를 늘린다(도해 칸은 아래로 최소 140 px 남김)
  const y0 = 52 + (spec.kicker ? 44 : 10) + tl.length * 76 + 18;
  const need = bl.length ? y0 + (bl.length - 1) * 50 + 60 + (spec.draw && !right ? 50 + 140 : 0) : 0;
  const ratio0 = spec.ratio ?? 0.62;
  const ratio = Math.max(ratio0, need / 1024);
  if (import.meta.env.DEV && ratio > ratio0 + 1e-3) console.info(`[robot] 패널 「${spec.title}」 세로 비 ${ratio0} → ${ratio.toFixed(3)}`);
  return { ...spec, title: tl.join('\n'), body, ratio };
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

// ───────── 관을 다 지은 뒤 그리기 호출 줄이기(조선관 index.ts 와 같은 방법) ─────────

/** 양면 반투명 평판은 한 번에 그리게(겉모습은 같다) */
export function singlePassFlat(root: THREE.Object3D): void {
  const flat = new Set(['PlaneGeometry', 'ShapeGeometry', 'BufferGeometry', 'CircleGeometry', 'RingGeometry']);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !flat.has(m.geometry.type)) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (mat.transparent && mat.side === THREE.DoubleSide) mat.forceSinglePass = true;
    }
  });
}

/** 키트가 만든 전시대 받침(움직이지 않음)을 같은 재질끼리 관 전체에서 하나로 */
export function mergePedestals(root: THREE.Object3D): void {
  const round = ['LatheGeometry', 'CircleGeometry', 'TorusGeometry', 'TorusGeometry'];
  const square = ['BoxGeometry', 'BoxGeometry', 'BoxGeometry', 'BoxGeometry', 'BoxGeometry', 'BoxGeometry', 'PlaneGeometry'];
  const buckets = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean }>();
  const sig = (m: THREE.Material): string => {
    const s = m as THREE.MeshPhysicalMaterial;
    return [m.type, s.color?.getHex(), s.emissive?.getHex(), s.emissiveIntensity, s.roughness, s.metalness, s.clearcoat ?? 0, s.map ? s.map.uuid : ''].join('/');
  };
  root.updateMatrixWorld(true);
  for (const st of root.children) {
    if (!st.name.startsWith('station:')) continue;
    const ped = st.children[0];
    if (!ped || ped.type !== 'Group' || st.children.length < 2) continue;
    const types = ped.children.map((c) => (c as THREE.Mesh).geometry?.type);
    const same = (want: string[]): boolean => types.length === want.length && types.every((t, i) => t === want[i]);
    if (!same(round) && !same(square)) continue;
    for (const c of [...ped.children]) {
      const m = c as THREE.Mesh;
      const mat = m.material as THREE.Material;
      const k = sig(mat);
      const b = buckets.get(k) ?? { mat, geos: [], cast: false };
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      b.geos.push(g);
      b.cast ||= m.castShadow;
      buckets.set(k, b);
      m.removeFromParent();
      m.geometry.dispose();
      if (b.mat !== mat) mat.dispose();
    }
  }
  const out = new THREE.Group();
  out.name = 'robot:pedestals';
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    b.geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  root.add(out);
}

/** 관 뿌리에 바로 붙은 정적 글자 판(캔버스 그림 반투명 판)을 아틀라스 한 장으로 합친다 */
export function mergeLabels(root: THREE.Object3D): void {
  type Item = { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; cv: HTMLCanvasElement };
  const buckets = new Map<string, Item[]>();
  root.updateMatrixWorld(true);
  for (const o of root.children) {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || !m.visible || m.children.length || m.userData.keepLabel) continue;
    const mat = m.material as THREE.MeshBasicMaterial;
    if (Array.isArray(mat) || mat.type !== 'MeshBasicMaterial' || !mat.transparent || mat.polygonOffset || mat.vertexColors || !mat.map || !m.geometry.attributes.uv) continue;
    const cv = mat.map.image as HTMLCanvasElement;
    if (!(cv instanceof HTMLCanvasElement) || cv.width > 2048 || cv.height > 1024) continue;
    if (mat.map.repeat.x !== 1 || mat.map.repeat.y !== 1 || mat.map.offset.x !== 0 || mat.map.offset.y !== 0) continue;
    const k = [mat.depthWrite, mat.toneMapped, mat.side, mat.color.getHex(), mat.opacity, mat.fog, m.renderOrder, mat.blending].join('/');
    const list = buckets.get(k) ?? [];
    list.push({ mesh: m, mat, cv });
    buckets.set(k, list);
  }
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const AW = 2048;
    const pad = 4;
    let x = 0;
    let y = 0;
    let rowH = 0;
    const place: { x: number; y: number }[] = [];
    for (const it of [...list].sort((a, b) => b.cv.height - a.cv.height)) {
      if (x + it.cv.width + pad > AW) {
        x = 0;
        y += rowH + pad;
        rowH = 0;
      }
      place[list.indexOf(it)] = { x, y };
      x += it.cv.width + pad;
      rowH = Math.max(rowH, it.cv.height);
    }
    const AH = 1 << Math.ceil(Math.log2(y + rowH));
    if (AH > 4096) continue;
    const atlas = document.createElement('canvas');
    atlas.width = AW;
    atlas.height = AH;
    const g = atlas.getContext('2d')!;
    const geos: THREE.BufferGeometry[] = [];
    list.forEach((it, i) => {
      const p = place[i]!;
      g.drawImage(it.cv, p.x, p.y);
      const geo = it.mesh.geometry.clone();
      for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.x + uv.getX(k) * it.cv.width) / AW, 1 - (p.y + (1 - uv.getY(k)) * it.cv.height) / AH);
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, it.mesh.matrixWorld));
      geos.push(geo.index ? geo.toNonIndexed() : geo);
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((gg) => gg.dispose());
    if (!merged) continue;
    const tex = new THREE.CanvasTexture(atlas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const m0 = list[0]!.mat;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: m0.depthWrite, side: m0.side, toneMapped: m0.toneMapped, fog: m0.fog, opacity: m0.opacity, color: m0.color, blending: m0.blending });
    mat.forceSinglePass = true;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = 'robot:labels';
    mesh.renderOrder = list[0]!.mesh.renderOrder;
    mesh.userData.noAO = true;
    root.add(mesh);
    for (const it of list) {
      it.mesh.removeFromParent();
      it.mesh.geometry.dispose();
      it.mat.map?.dispose();
      it.mat.dispose();
    }
  }
}
