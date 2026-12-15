// 그리기 호출 줄이기: 그림 없는 불투명 금속·무광 재질(색만 다른 것)을 정점 색으로 옮겨 한 메시로 합친다.
// (스페이스X 착륙 구역 index.ts 의 mergeByVertexColor 와 같은 방식 — 키트로 올리면 좋을 것)
// 움직이지 않는 묶음에만 쓴다. 합친 메시는 root 의 자식(root 좌표)으로 들어간다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function collapseColors(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<string, { metal: number; rough: number; geos: THREE.BufferGeometry[] }>();
  const drop: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || !m.visible) return;
    const a = m.material as THREE.MeshStandardMaterial;
    if (a.type !== 'MeshStandardMaterial' || a.map || a.transparent || a.emissive.getHex() !== 0 || a.vertexColors) return;
    // 작은 모형이라 금속성·거칠기를 굵게 묶는다(묶음 수 = 그리기 호출 수)
    const metal = Math.round(a.metalness * 2) / 2;
    const rough = Math.round(a.roughness * 2) / 2;
    const key = `${metal}|${rough}|${a.flatShading ? 1 : 0}`;
    const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    if (!src.getAttribute('normal')) src.computeVertexNormals();
    const g = new THREE.BufferGeometry();
    const pos = src.getAttribute('position') as THREE.BufferAttribute;
    g.setAttribute('position', pos);
    g.setAttribute('normal', src.getAttribute('normal'));
    g.setAttribute('uv', src.getAttribute('uv') ?? new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) col.set([a.color.r, a.color.g, a.color.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const b = buckets.get(key) ?? { metal, rough, geos: [] };
    b.geos.push(g);
    buckets.set(key, b);
    drop.push(m);
  });
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    b.geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: b.metal, roughness: b.rough }));
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  }
  for (const m of drop) {
    m.removeFromParent();
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  }
}
