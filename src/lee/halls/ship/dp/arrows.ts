// 힘 화살표(바닥에 누운 납작한 화살표) — 자리 지키기 체험과 힘 더하기 전시대가 함께 쓴다.
// 화살표 하나 = 꼬리 (x, z)에서 (vx, vz) 만큼 가는 벡터. 길이 0 이면 숨긴다. y 는 높이.

import * as THREE from 'three';

export interface Arrow {
  group: THREE.Group;
  /** 꼬리에서 머리까지 벡터를 정한다(월드 xz). width 는 굵기 배율 */
  set(tx: number, tz: number, vx: number, vz: number, y?: number): void;
  setColor(color: number): void;
  show(v: boolean): void;
  readonly mat: THREE.MeshBasicMaterial;
}

const SHAFT = new THREE.BoxGeometry(1, 1, 1);
const HEAD = (() => {
  const g = new THREE.ConeGeometry(0.5, 1, 4);
  g.rotateZ(-Math.PI / 2); // 끝이 +x
  return g;
})();

/** unit: 씬 단위 굵기 기준(shaft 폭 = unit, 머리 길이 = unit × 3.2) */
export function makeArrow(color: number, unit: number, opacity = 1): Arrow {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
  const group = new THREE.Group();
  const shaft = new THREE.Mesh(SHAFT, mat);
  const head = new THREE.Mesh(HEAD, mat);
  group.add(shaft, head);
  group.renderOrder = 6;
  shaft.renderOrder = head.renderOrder = 6;
  return {
    group,
    mat,
    set(tx, tz, vx, vz, y = 0): void {
      const len = Math.hypot(vx, vz);
      if (len < 0.02) {
        group.visible = false;
        return;
      }
      group.visible = true;
      const hl = Math.min(len * 0.5, unit * 3.4);
      const sl = Math.max(0.001, len - hl * 0.9);
      shaft.scale.set(sl, unit * 0.35, unit);
      shaft.position.set(sl / 2, 0, 0);
      head.scale.set(hl, unit * 0.2, unit * 2.4);
      head.position.set(len - hl / 2, 0, 0);
      group.position.set(tx, y, tz);
      group.rotation.y = -Math.atan2(vz, vx);
    },
    setColor(c): void {
      mat.color.setHex(c);
    },
    show(v): void {
      group.visible = v;
    }
  };
}
