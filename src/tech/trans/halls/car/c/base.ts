// 셋째·넷째 구역(c/·d/) 전시대 공통 도우미 — 받침 위 모형 묶음 만들기, 단순한 부품, 가까이 올 때만 보이는 작은 부품, 전시대 등록.
// 움직이지 않는 것은 fixed 묶음에 넣고 짓기가 끝나면 mergeStatic 으로 합친다(움직이는 부품은 g 에 따로 둔다).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { type Ctx, type Exp, plinthFor, light, tagSheet, resultLine, CAR_COLOR } from '../common';
import { UI } from '../data';
import type { Slot } from '../zone';

export type { ExperienceCtx };

export interface Base {
  s: Slot;
  /** 받침 윗면 높이 */
  top: number;
  /** 받침 가운데에 놓인 묶음(앞 +z, 오른쪽 +x, 위 +y) */
  g: THREE.Group;
  /** 움직이지 않는 부품(끝에 합친다) */
  fixed: THREE.Group;
  /** 가까이 올 때만 보이는 작은 부품 */
  detail: THREE.Group;
  /** 아주 멀 때 대신 보이는 납작한 판(그리기 호출 하나) */
  proxy: THREE.Mesh;
  /** 받침 좌표(옆 lx, 앞 lz) → 방 좌표 */
  W(lx: number, y: number, lz: number): [number, number, number];
  x: number;
  z: number;
  fx: number;
  fz: number;
}

export function makeBase(c: Ctx, s: Slot, glow: THREE.Material): Base {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, glow);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fixed = new THREE.Group();
  const detail = new THREE.Group();
  g.add(fixed, detail);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const zc = s.zone === 'C' ? 0x4fb36a : 0xd9b13a;
  const pm = c.P.get(`car:proxy:${s.zone}`, () => new THREE.MeshStandardMaterial({ color: zc, roughness: 0.6, metalness: 0.1 }));
  const proxy = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 0.8), pm);
  proxy.position.set(x, top + 0.18, z);
  proxy.rotation.y = s.yaw;
  proxy.visible = false;
  c.kit.root.add(proxy);
  return { s, top, g, fixed, detail, proxy, x, z, fx, fz, W: (lx, y, lz) => [x + lx * fz + lz * fx, y, z - lx * fx + lz * fz] };
}

/** 움직이지 않는 부품을 재질별로 합친다(작은 부품 묶음은 따로 합친다) */
export function seal(b: Base): void {
  mergeStatic(b.fixed);
  mergeStatic(b.detail);
}

export function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

/** 원기둥(축이 y). axis 로 'x'·'z' 를 주면 눕힌다 */
export function cyl(r: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, axis: 'x' | 'y' | 'z' = 'y', seg = 16): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.position.set(x, y, z);
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  else if (axis === 'z') m.rotation.x = Math.PI / 2;
  return m;
}

/** 바퀴 하나(타이어 + 휠). 축은 z */
export function wheel(c: Ctx, r: number, w: number): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(r, w, c.M.tire, 0, 0, 0, 'z', 18));
  g.add(cyl(r * 0.52, w * 1.06, c.M.chrome, 0, 0, 0, 'z', 14));
  return g;
}

/** 이름표 판 하나를 묶음에 단다(정적 — 한 번 그린다). items 의 pos 는 받침 좌표 */
export function labels(b: Base, items: { text: string; pos: [number, number, number]; color?: number }[], h = 0.04, parent: THREE.Object3D = b.detail): THREE.Mesh {
  const m = tagSheet(
    items.map((i) => ({ text: i.text, pos: i.pos, color: i.color ?? CAR_COLOR })),
    h
  );
  m.name = 'car:labels';
  parent.add(m);
  return m;
}

/** 전시대 등록 + 조명 */
export function registerStation(c: Ctx, b: Base, exp: Exp, bubbleY: number, title: string, desc: string[]): void {
  light(c, [b.x + b.fx * 2.2, 5.4, b.z + b.fz * 2.2], [b.x, b.top + 0.4, b.z], { intensity: 160, angle: 0.4 });
  c.kit.station({ id: b.s.id, title, pos: [b.x + b.fx * 1.2, b.z + b.fz * 1.2], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY, verb: UI.look, experience: exp, desc });
}

/** 카메라가 멀면 작은 부품을 숨긴다(그리기 호출 아끼기) */
export function lod(c: Ctx, b: Base, near = 9): void {
  const d = c.kit.camera.position.distanceTo(b.g.position);
  const vis = d < near;
  if (b.detail.visible !== vis) b.detail.visible = vis;
  // 아주 멀면(18 m 넘게) 모형 전체를 숨기고 납작한 판 하나만 둔다
  const full = d < FAR;
  if (b.g.visible !== full) {
    b.g.visible = full;
    b.proxy.visible = !full;
  }
}

const FAR = 18;

/** 색을 따로 바꿀 수 있는 재질(공유 재질을 건드리지 않게) */
export function paint(color: number, o: { emissive?: number; metal?: number; rough?: number } = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, emissive: o.emissive ?? 0x000000, emissiveIntensity: 0, metalness: o.metal ?? 0.3, roughness: o.rough ?? 0.5 });
}

/** 결과 줄: 새 글이 뜨면 창 안에서 보이게 굴려 준다 */
export function resultScroll(parent: HTMLElement): ReturnType<typeof resultLine> {
  const r = resultLine(parent);
  const set = r.set;
  r.set = (kind, text) => {
    set(kind, text);
    if (kind) requestAnimationFrame(() => r.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  };
  return r;
}
