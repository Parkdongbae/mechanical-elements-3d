// 첫째 구역 공통 도우미(주인): 전시대 틀(받침 + 모형 묶음 + 이름표 + 조명), 바깥 좌표, 앞에서 보는 시점, 상자·원기둥.
// 모형 묶음 g 는 받침 윗면 가운데가 원점이고 앞면이 +z(slot.yaw 로 돌린다). 받침 윗면 높이는 plinthFor 가 돌려준 값을 쓴다.

import * as THREE from 'three';
import { type Ctx, type TagBag, type View, plinthFor, light, A_COLOR } from '../common';
import type { Slot } from '../zone';

export interface Frame {
  /** 받침 윗면 높이(plinthFor 가 돌려준 값) */
  top: number;
  /** 앞(통로) 방향 */
  fx: number;
  fz: number;
  /** 모형 묶음(받침 윗면 가운데, 앞 +z) */
  g: THREE.Group;
}

/** 받침 + 모형 묶음 + 제목 이름표(모형 위 tagY) + 전시 조명 */
export function frame(c: Ctx, s: Slot, tags: TagBag, title: string, tagY = 1.2): Frame {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowA);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  tags.add(title, [x + fx * 0.02, top + tagY, z + fz * 0.02], { yaw: s.yaw, color: A_COLOR });
  light(c, [x + fx * 2.2, 4.8, z + fz * 2.2], [x, top + 0.4, z], { intensity: 170, angle: 0.42, shadow: true });
  return { top, fx, fz, g };
}

/** 모형 좌표 → 바깥 좌표 */
export function world(f: Frame, p: [number, number, number]): [number, number, number] {
  const v = new THREE.Vector3(...p).applyMatrix4(new THREE.Matrix4().makeRotationY(f.g.rotation.y)).add(f.g.position);
  return [v.x, v.y, v.z];
}

/** 모형 좌표 이름표(바깥 좌표로 바꿔 TagBag 에) */
export function tagAt(tags: TagBag, f: Frame, s: Slot, text: string, p: [number, number, number], color = A_COLOR): void {
  tags.add(text, world(f, p), { yaw: s.yaw, color });
}

/** 앞에서 비스듬히 내려다보는 시점 */
export function frontView(f: Frame, dist: number, h: number, ty: number, side = 0, tx = 0): View {
  return { pos: world(f, [side + tx, h, dist]), target: world(f, [tx, ty, 0]) };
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

/** 단계 단추 줄(눌러야 할 단추 반짝임·끝낸 단추 흐리게) */
export function stepButtons(parent: HTMLElement, labels: string[], onClick: (i: number) => void): { list: HTMLButtonElement[]; mark(next: number, done: boolean[], blink: boolean): void } {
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
    mark(next, done, blink) {
      list.forEach((b, i) => {
        b.classList.toggle('sr-blink', blink && i === next);
        b.classList.toggle('sr-done', !!done[i]);
      });
    }
  };
}
