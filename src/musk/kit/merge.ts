// 그리기 호출 줄이기: 움직이지 않는 메시들을 재질별로 한 메시로 합친다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * root 아래(keep 에 든 물체와 그 자손은 빼고) 같은 재질을 쓰는 메시를 하나로 합친다.
 * 합친 메시는 root 의 자식으로 들어가고(root 좌표), 원래 메시는 빠진다. root 의 변환은 그대로 둔다.
 */
export function mergeStatic(root: THREE.Object3D, keep: THREE.Object3D[] = []): void {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const keepSet = new Set(keep);
  const buckets = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; shadow: boolean; receive: boolean; order: number }>();
  const drop: THREE.Mesh[] = [];
  const visit = (o: THREE.Object3D): void => {
    if (keepSet.has(o)) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material) && o !== root && m.visible) {
      const mat = m.material as THREE.Material;
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g = keepAttrs(g);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      const b = buckets.get(mat) ?? { geos: [], shadow: false, receive: false, order: m.renderOrder };
      b.geos.push(g);
      b.shadow ||= m.castShadow;
      b.receive ||= m.receiveShadow;
      buckets.set(mat, b);
      drop.push(m);
    }
    for (const c of [...o.children]) visit(c);
  };
  for (const c of [...root.children]) visit(c);
  for (const [mat, b] of buckets) {
    if (b.geos.length < 2) {
      b.geos.forEach((g) => g.dispose());
      // 하나뿐이면 원래 메시를 그대로 둔다
      const only = drop.findIndex((m) => m.material === mat);
      if (only >= 0) drop.splice(only, 1);
      continue;
    }
    const merged = mergeGeometries(b.geos, false);
    b.geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = b.shadow;
    mesh.receiveShadow = b.receive;
    mesh.renderOrder = b.order;
    root.add(mesh);
  }
  for (const m of drop) {
    if (buckets.get(m.material as THREE.Material)?.geos) {
      m.removeFromParent();
      m.geometry.dispose();
    }
  }
}

/** 합치려면 속성 구성이 같아야 한다: position·normal·uv 만 남긴다(없으면 채운다) */
function keepAttrs(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  out.setAttribute('position', pos);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  out.setAttribute('normal', g.getAttribute('normal'));
  const uv = g.getAttribute('uv') ?? new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2);
  out.setAttribute('uv', uv);
  return out;
}
