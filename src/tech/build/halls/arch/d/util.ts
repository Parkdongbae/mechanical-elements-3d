// 넷째 구역(d/) 공용 도우미 — 기하 합치기, 흐르는 물 재질, 처음부터·시범 단추, 개발용 상태 창구.
// common.ts 는 주인 몫이라 고치지 않고, 넷째 구역에서만 쓰는 것을 여기에 둔다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, canvasTex, el } from '../common';
import { UI } from '../data';
import type { Slot } from '../zone';

/** 색인이 있든 없든 하나로 합친다(자리·이름·그림 좌표만 남긴다). 합친 뒤 원래 기하는 버린다 */
export function mergeAll(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
    g.dispose();
    return n;
  });
  const out = mergeGeometries(flat, false);
  for (const g of flat) g.dispose();
  return out ?? new THREE.BufferGeometry();
}

/** 부품 하나: 이름(key) · 재질 · 기하. 체험 중에는 부품마다 메시로, 평소에는 같은 재질끼리 합쳐 그린다(그리기 호출을 줄이려고) */
export interface PartDef {
  key: string;
  mat: THREE.Material;
  geo: THREE.BufferGeometry;
}

/** 부품 목록을 묶음 하나로 짓는다. split 이면 부품마다 메시(이름으로 찾음), 아니면 재질별로 합친다 */
export function assemble(defs: PartDef[], split: boolean): { group: THREE.Group; mesh: Map<string, THREE.Mesh> } {
  const group = new THREE.Group();
  const mesh = new Map<string, THREE.Mesh>();
  if (split) {
    for (const d of defs) {
      const m = new THREE.Mesh(d.geo, d.mat);
      m.name = d.key;
      group.add(m);
      mesh.set(d.key, m);
    }
  } else {
    const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const d of defs) {
      const a = by.get(d.mat) ?? [];
      a.push(d.geo);
      by.set(d.mat, a);
    }
    for (const [mat, list] of by) group.add(new THREE.Mesh(mergeAll(list), mat));
  }
  return { group, mesh };
}

/** 상자 기하를 가운데 (x,y,z)에 놓아 돌려준다 */
export function boxG(w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

/** 흐르는 물 재질: 앞쪽(+z)으로 흐르는 옅은 줄무늬. 켜진 빛에 관계없이 색이 읽히는 재질 */
export function flowMat(c: Ctx, repX = 1, repY = 3): { mat: THREE.MeshBasicMaterial; tex: THREE.CanvasTexture } {
  const tex = canvasTex(128, 256, (g) => {
    g.fillStyle = '#4a9bc4';
    g.fillRect(0, 0, 128, 256);
    g.fillStyle = 'rgba(210,240,255,0.7)';
    const seeds = [
      [14, 10, 5, 62],
      [58, 90, 5, 78],
      [100, 30, 5, 56],
      [34, 150, 5, 70],
      [82, 176, 5, 64],
      [118, 120, 4, 40]
    ];
    for (const [x, y, w, h] of seeds) {
      g.beginPath();
      g.roundRect(x!, y!, w!, h!, 3);
      g.fill();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1, 1, 1).multiplyScalar(c.bright ? 1 : 0.78) });
  return { mat, tex };
}

/** 전시대 앞(통로 쪽) 눈높이 시점: dist 만큼 앞, 받침 윗면에서 h 위, 바라보는 곳은 받침 윗면에서 ty 위 */
export function viewOf(s: Slot, top: number, dist: number, h: number, ty: number, side = 0): { pos: [number, number, number]; target: [number, number, number] } {
  const [x, z] = s.pos;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  // side: 전시물 왼쪽(−)·오른쪽(+)으로 비껴 서는 양(모형의 좌우 기준)
  return { pos: [x + side * fz + fx * dist, top + h, z - side * fx + fz * dist], target: [x, top + ty, z] };
}

/** 고르기 단추 묶음(.mk-exp-seg)의 단추마다 data-k = 머리글자 + 번호 를 단다(검증에서 실제 마우스로 누르려고) */
export function tagSeg(seg: Element | null, prefix: string): void {
  seg?.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.dataset.k = `${prefix}${b.dataset.i}`));
}

/** 누르면 처음 상태로 돌려 주는 단추(data-k = reset) */
export function resetBtn(_p: ExpPanel, onReset: () => void): HTMLButtonElement {
  const b = el('button', 'mk-btn', UI.reset);
  b.type = 'button';
  b.dataset.k = 'reset';
  b.addEventListener('click', onReset);
  return b;
}

/** 시범 보기 단추(data-k = demo) */
export function demoBtn(onDemo: () => void): HTMLButtonElement {
  const b = el('button', 'mk-btn', UI.demo);
  b.type = 'button';
  b.dataset.k = 'demo';
  b.addEventListener('click', onDemo);
  return b;
}

/** 단추 하나(data-k 를 달아 검증에서 누를 수 있게) */
export function kBtn(k: string, text: string, onClick: () => void, cls = 'mk-btn'): HTMLButtonElement {
  const b = el('button', cls, text);
  b.type = 'button';
  b.dataset.k = k;
  b.addEventListener('click', onClick);
  return b;
}

/** 개발 모드에서만: 검증 스크립트가 읽는 상태 창구(window.__archD[id]) */
export function exposeState(id: string, get: () => unknown): () => void {
  if (!import.meta.env.DEV) return () => {};
  const w = window as unknown as { __archD?: Record<string, () => unknown> };
  w.__archD ??= {};
  w.__archD[id] = get;
  return () => {
    if (w.__archD && w.__archD[id] === get) delete w.__archD[id];
  };
}
