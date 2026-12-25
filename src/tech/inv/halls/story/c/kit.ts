// 셋째·넷째 구역 공통 도우미(작업자 c/·d/) — 받침 + 모형 묶음 + 전시 조명, 좌표 바꾸기, 앞에서 보는 시점, 작은 모양 만들기.
// 모형 묶음 g 는 받침 윗면 가운데가 원점이고 앞면이 +z 다(slot.yaw 로 돌린다). 이름표는 TagBag 에 바깥 좌표로 모은다.

import * as THREE from 'three';
import { type Ctx, type TagBag, type View, plinthFor, light } from '../common';
import type { Slot } from '../zone';

export interface Stand {
  /** 받침 윗면 높이 */
  top: number;
  /** 앞(통로) 방향 */
  fx: number;
  fz: number;
  /** 모형 묶음(받침 윗면 가운데, 앞 +z) */
  g: THREE.Group;
  /** 모형 좌표 → 바깥 좌표 */
  world(p: [number, number, number]): [number, number, number];
  /** 모형 좌표에 이름표(바깥 좌표로 바꿔 TagBag 에) */
  tag(text: string, p: [number, number, number]): void;
  /** 앞에서 내려다보는 시점(모형 좌표 기준) */
  view(dist: number, h: number, ty: number, tx?: number): View;
}

/** 받침 + 모형 묶음 + 전시 조명(그림자 없음) */
export function stand(c: Ctx, s: Slot, tags: TagBag, glow: THREE.Material, color: number): Stand {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, glow);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  light(c, [x + fx * 2.2, 4.8, z + fz * 2.2], [x, top + 0.4, z], { intensity: 170, angle: 0.42 });
  const rot = new THREE.Matrix4().makeRotationY(s.yaw);
  const world = (p: [number, number, number]): [number, number, number] => {
    const v = new THREE.Vector3(...p).applyMatrix4(rot);
    return [v.x + x, v.y + top, v.z + z];
  };
  return {
    top,
    fx,
    fz,
    g,
    world,
    tag: (text, p) => tags.add(text, world(p), { yaw: s.yaw, color }),
    view: (dist, h, ty, tx = 0) => ({ pos: world([tx, h, dist]), target: world([tx, ty, 0]) })
  };
}

/** 상자(가운데 [x,y,z], 크기 [w,h,d]) */
export function box(mat: THREE.Material, size: [number, number, number], pos: [number, number, number]): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  m.position.set(...pos);
  return m;
}

/** 원기둥(축 방향 'x'|'y'|'z') */
export function cyl(mat: THREE.Material, r: number, len: number, pos: [number, number, number], axis: 'x' | 'y' | 'z' = 'y', seg = 16): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, r, len, seg);
  if (axis === 'x') geo.rotateZ(Math.PI / 2);
  else if (axis === 'z') geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  return m;
}

/** 여러 기하를 하나로(재질이 같은 부품) */
export function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let n = 0;
  let ni = 0;
  const parts = list.map((g) => (g.index ? g : g.toNonIndexed()));
  for (const g of parts) {
    n += g.attributes.position!.count;
    ni += g.index ? g.index.count : g.attributes.position!.count;
  }
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const idx = new Uint32Array(ni);
  let o = 0;
  let oi = 0;
  for (const g of parts) {
    const cnt = g.attributes.position!.count;
    pos.set(g.attributes.position!.array as Float32Array, o * 3);
    nor.set(g.attributes.normal!.array as Float32Array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array as Float32Array, o * 2);
    if (g.index) {
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k++) idx[oi + k] = gi[k]! + o;
      oi += gi.length;
    } else {
      for (let k = 0; k < cnt; k++) idx[oi + k] = o + k;
      oi += cnt;
    }
    o += cnt;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  for (const g of list) g.dispose();
  return out;
}

/** 쉬움 안내 고리(노란 빛, 깜박임) — 눌러야 할 자리를 알려 준다(잘못된 자리는 common 의 Marker 가 붉은 고리로) */
export class Glint {
  readonly mesh: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  constructor(r = 0.08, flat = false) {
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffc850, transparent: true, opacity: 0.9, depthTest: false });
    const geo = new THREE.TorusGeometry(r, r * 0.12, 8, 28);
    if (flat) geo.rotateX(Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    this.mesh.name = 'sr:glint';
  }
  at(parent: THREE.Object3D, pos: [number, number, number]): void {
    parent.add(this.mesh);
    this.mesh.position.set(...pos);
    this.mesh.visible = true;
  }
  hide(): void {
    this.mesh.visible = false;
  }
  update(t: number): void {
    if (!this.mesh.visible) return;
    this.mesh.scale.setScalar(1 + 0.12 * Math.sin(t * 6));
    this.mat.opacity = 0.5 + 0.45 * (0.5 + 0.5 * Math.sin(t * 6));
  }
}

/** 단계 단추 줄(누를 수 있는 단추만 켜고, 눌러야 할 단추는 반짝임, 끝낸 단추는 흐리게) */
export function stepRow(
  parent: HTMLElement,
  labels: string[],
  onClick: (i: number) => void
): { list: HTMLButtonElement[]; mark(on: boolean[], next: number, done: boolean[], blink: boolean): void } {
  const wrap = document.createElement('div');
  wrap.className = 'sr-col';
  const list = labels.map((t, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mk-btn';
    b.textContent = t;
    b.addEventListener('click', () => onClick(i));
    wrap.appendChild(b);
    return b;
  });
  parent.appendChild(wrap);
  return {
    list,
    mark(on, next, done, blink) {
      list.forEach((b, i) => {
        b.disabled = !on[i];
        b.classList.toggle('sr-blink', blink && i === next && !!on[i]);
        b.classList.toggle('sr-done', !!done[i]);
      });
    }
  };
}
