// 첫째 구역 공통 도우미(주인): 전시대 틀(받침 + 모형 묶음 + 이름표 + 조명), 단추 줄, 실 무늬 텍스처, 바퀴 꼴.
// 모형 묶음 g 는 받침 윗면 가운데가 원점이고 앞면이 +z(slot.yaw 로 돌린다).

import * as THREE from 'three';
import { type Ctx, type TagBag, plinthFor, light, el, canvasTex, A_COLOR } from '../common';
import type { Slot } from '../zone';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface Frame {
  /** 받침 윗면 높이 */
  top: number;
  /** 앞(통로) 방향 */
  fx: number;
  fz: number;
  /** 모형 묶음(받침 윗면 가운데, 앞 +z) */
  g: THREE.Group;
}

/** 받침 + 모형 묶음 + 제목·기둥 이름표(모형 위 tagY) + 전시 조명 */
export function frame(c: Ctx, s: Slot, tags: TagBag, title: string, part: string | undefined, tagY = 1.3): Frame {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowA);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  tags.add(title, [x + fx * 0.02, top + tagY, z + fz * 0.02], { yaw: s.yaw, color: A_COLOR });
  if (part) tags.add(part, [x + fx * 0.02, top + tagY - 0.12, z + fz * 0.02], { yaw: s.yaw, color: A_COLOR });
  light(c, [x + fx * 2.2, 5.0, z + fz * 2.2], [x, top + 0.45, z], { intensity: 170, angle: 0.42, shadow: true });
  return { top, fx, fz, g };
}

/** 모형 좌표 → 바깥 좌표(카메라 시점용) */
export function world(f: Frame, p: [number, number, number]): [number, number, number] {
  const v = new THREE.Vector3(...p).applyMatrix4(new THREE.Matrix4().makeRotationY(f.g.rotation.y)).add(f.g.position);
  return [v.x, v.y, v.z];
}

/** 앞에서 비스듬히 내려다보는 시점 */
export function frontView(f: Frame, dist: number, h: number, ty: number, side = 0): { pos: [number, number, number]; target: [number, number, number] } {
  return { pos: world(f, [side, h, dist]), target: world(f, [0, ty, 0]) };
}

/** 단추 한 줄 */
export function row(parent: HTMLElement, items: [string, () => void, boolean?][]): HTMLButtonElement[] {
  const r = el('div', 'mc-row');
  const out = items.map(([label, f, primary]) => {
    const b = el('button', primary ? 'mk-btn mk-btn-primary' : 'mk-btn', label);
    b.type = 'button';
    b.addEventListener('click', f);
    r.appendChild(b);
    return b;
  });
  parent.appendChild(r);
  return out;
}

/** 꼬인 실 무늬(비스듬한 줄) — offset 을 흘리면 꼬이는 것처럼 보인다 */
export function twistTexture(): THREE.CanvasTexture {
  const t = canvasTex(64, 64, (g) => {
    g.fillStyle = '#f3ead6';
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#c9b48a';
    g.lineWidth = 7;
    for (let k = -64; k < 128; k += 16) {
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + 64, 64);
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 흐르는 솜 무늬(섬유 결) */
export function fiberTexture(): THREE.CanvasTexture {
  const t = canvasTex(128, 32, (g) => {
    g.fillStyle = '#f6f2ea';
    g.fillRect(0, 0, 128, 32);
    g.strokeStyle = 'rgba(170,150,120,.45)';
    g.lineWidth = 1.4;
    for (let k = 0; k < 40; k++) {
      const y = (k * 7.3) % 32;
      const x = (k * 37) % 128;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 26, y + ((k % 3) - 1) * 1.5);
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 바큇살 바퀴(축 = z, 테 반지름 r, 테 굵기 tr, 살 n개) — 한 덩이 */
export function spokedWheel(r: number, tr: number, n: number, mat: THREE.Material, hub = 0.03): THREE.Mesh {
  const geos: THREE.BufferGeometry[] = [new THREE.TorusGeometry(r, tr, 6, 36)];
  for (let k = 0; k < n; k++) {
    const sp = new THREE.CylinderGeometry(tr * 0.45, tr * 0.45, r * 2, 5);
    sp.rotateZ((k * Math.PI) / n);
    geos.push(sp);
  }
  const h = new THREE.CylinderGeometry(hub, hub, tr * 5, 10);
  h.rotateX(Math.PI / 2);
  geos.push(h);
  return new THREE.Mesh(mergeGeometries(geos.map((g) => g.toNonIndexed()), false)!, mat);
}

/** 막대(가운데 [x,y,z], 크기 [w,h,d]) */
export function box(mat: THREE.Material, size: [number, number, number], pos: [number, number, number]): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  m.position.set(...pos);
  return m;
}

/** 원기둥(축 방향 'x'|'y'|'z') */
export function cyl(mat: THREE.Material, r: number, len: number, pos: [number, number, number], axis: 'x' | 'y' | 'z' = 'y', seg = 14): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, r, len, seg);
  if (axis === 'x') geo.rotateZ(Math.PI / 2);
  else if (axis === 'z') geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  return m;
}

/** 시간을 두고 차례로 부르기(체험을 나가면 cancel) */
export class Timeline {
  private q: { at: number; f: () => void }[] = [];
  private t = 0;
  add(after: number, f: () => void): void {
    const last = this.q.length ? this.q[this.q.length - 1]!.at : this.t;
    this.q.push({ at: Math.max(last, this.t) + after, f });
  }
  get busy(): boolean {
    return this.q.length > 0;
  }
  cancel(): void {
    this.q.length = 0;
  }
  update(dt: number): void {
    this.t += dt;
    while (this.q.length && this.q[0]!.at <= this.t) this.q.shift()!.f();
  }
}
