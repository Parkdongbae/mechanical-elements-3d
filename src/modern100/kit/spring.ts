// 길이가 바뀌는 코일 용수철(공용) — 로컬 +x 로 뻗고 시작 끝에 고리 `이름End` 가 붙는다.
// set(len) 은 철사 굵기는 그대로 두고 간격만 바꾼다(미리 만든 버퍼를 고쳐 쓴다). 설계표 005 의 코드를 옮긴 것이다.
import * as THREE from 'three';
import { paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';

export function coilSpring(name: string, turns: number, r: number, wire: number, color: number) {
  const PER = 20, RAD = 8, N = turns * PER;
  const pos = new Float32Array((N + 1) * (RAD + 1) * 3), nor = new Float32Array(pos.length);
  const idx: number[] = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < RAD; j++) {
    const a = i * (RAD + 1) + j, b = a + RAD + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const mat = paint(color), coil = mesh(geo, mat), group = new THREE.Group();
  coil.frustumCulled = false; coil.name = name;
  const endGeo = new THREE.TorusGeometry(r, wire, 8, 28);
  endGeo.rotateY(Math.PI / 2); endGeo.translate(wire, 0, 0);
  const end = mesh(endGeo, mat); end.name = name + 'End';
  group.add(coil, end);
  const T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
  let last = -1;
  const set = (len: number): void => {
    if (Math.abs(len - last) < 1e-6) return;
    last = len;
    const dx = (len - 2 * wire) / (turns * 2 * Math.PI);
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * turns * 2 * Math.PI, cy = Math.cos(u), cz = Math.sin(u);
      T.set(dx, -r * cz, r * cy).normalize(); A.set(0, cy, cz); B.crossVectors(T, A);
      for (let j = 0; j <= RAD; j++) {
        const v = (j / RAD) * 2 * Math.PI, c = Math.cos(v), s = Math.sin(v), o = (i * (RAD + 1) + j) * 3;
        const nx = c * A.x + s * B.x, ny = c * A.y + s * B.y, nz = c * A.z + s * B.z;
        nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
        pos[o] = wire + dx * u + wire * nx; pos[o + 1] = r * cy + wire * ny; pos[o + 2] = r * cz + wire * nz;
      }
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute('normal') as THREE.BufferAttribute).needsUpdate = true;
    geo.computeBoundingBox(); geo.computeBoundingSphere();
  };
  return { group, set };
}
