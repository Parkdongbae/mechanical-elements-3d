// 관 공용(halls): 카메라가 천장보다 높이 올라가면(위에서 내려다보는 시점) 천장 높이에 있는 것 — 천장 등·격자·트러스·천장 빛 띠·운반 레일 —
// 과 이름이 '<관>:ceiling' 인 묶음을 숨겨 아래 전시를 가리지 않게 한다. 걷기·체험 시점(카메라가 천장 아래)에서는 그대로 보인다.
// 쓰는 법: build 끝(합치기를 모두 마친 뒤)에 `updaters.push(ceilingHider(kit, ROOM_H))`.

import * as THREE from 'three';
import type { HallKit } from '../../musk/kit/hallkit';

/**
 * @param roomH 방 천장 높이(m)
 * @param minY 이 높이보다 아랫면이 높은 메시만 숨긴다(기본: 천장 − 1.6 m)
 */
export function ceilingHider(kit: HallKit, roomH: number, minY = roomH - 1.6): (dt: number, t: number) => void {
  const list: THREE.Object3D[] = [];
  const box = new THREE.Box3();
  kit.root.updateMatrixWorld(true);
  kit.root.traverse((o) => {
    // 관 방 꾸밈이 따로 묶은 천장 묶음('<관>:ceiling')은 높이와 상관없이 통째로
    if (o.name.endsWith(':ceiling')) {
      list.push(o);
      return;
    }
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    box.setFromObject(m);
    if (!box.isEmpty() && box.min.y >= minY) list.push(m);
  });
  let hidden = false;
  return () => {
    const above = kit.camera.position.y > roomH + 0.2;
    if (above === hidden) return;
    hidden = above;
    for (const o of list) o.visible = !above;
  };
}
