// 길 모형의 건설 차량: 덤프트럭(짐칸이 기울어지는), 두 바퀴통 롤러. 정점 색을 써서 한 번에 그린다.
// 원점 = 바퀴가 땅에 닿는 점 가운데, +x 가 앞, 바퀴 축은 z. 길이 약 0.86 m(모형), 앞 방향 +x.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** 정점 색을 입힌다(비색인으로 바꿔 합칠 수 있게) */
export function colorGeo(geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.getAttribute('position').count;
  const c = new THREE.Color(hex);
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}

export function box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return colorGeo(g, hex);
}

export function cyl(r: number, len: number, x: number, y: number, z: number, hex: number, axis: 'x' | 'y' | 'z' = 'z', seg = 20): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  else if (axis === 'x') g.rotateZ(Math.PI / 2);
  g.translate(x, y, z);
  return colorGeo(g, hex);
}

/** 옆모습 다각형(x,y)을 z 폭만큼 뽑아낸다(가운데 z=0) */
export function prism(pts: [number, number][], depth: number, z: number, hex: number): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, steps: 1 });
  g.translate(0, 0, z - depth / 2);
  return colorGeo(g, hex);
}

export function mat(rough = 0.55, metal = 0.12): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal });
}

export interface Vehicle {
  group: THREE.Group;
  /** 바퀴 축(회전시킬 것): 앞 + 뒤 */
  axles: THREE.Object3D[];
  /** 앞·뒤 바퀴 접지 x(차 좌표) — 기울기·땅 닿는 점 계산용 */
  wheelX: number[];
  wheelR: number;
  /** 덤프트럭 짐칸 축(없으면 null) */
  bed: THREE.Object3D | null;
  length: number;
}

function wheelPair(r: number, z: number, hubHex = 0xb9bec6): THREE.BufferGeometry {
  const w = r * 0.62;
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    parts.push(cyl(r, w, 0, 0, s * z, 0x1a1b1e));
    parts.push(cyl(r * 0.56, w + 0.012, 0, 0, s * z, hubHex));
    parts.push(box(r * 0.16, r * 1.5, w + 0.018, 0, 0, s * z, 0x6a7078)); // 바퀴 살이 도는 모습이 보이게
  }
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return g;
}

export function dumpTruck(): Vehicle {
  const group = new THREE.Group();
  const R = 0.075;
  const Y = R; // 바퀴 중심 높이
  const W = 0.36;
  const orange = 0xf2a31a;
  const dark = 0x2a2d33;
  const gray = 0x6a7078;
  // 차대 + 운전석
  const body: THREE.BufferGeometry[] = [];
  body.push(box(0.84, 0.045, 0.24, -0.02, Y + 0.075, 0, dark)); // 차대 틀
  body.push(prism([[0.2, 0.0], [0.44, 0.0], [0.44, 0.1], [0.34, 0.26], [0.2, 0.26]], W * 0.82, 0, orange).translate(0, Y + 0.1, 0)); // 운전석(앞유리는 비스듬히)
  // 앞유리: 비탈 위에 얇게 덧댄 판(정점 색)
  const nA: [number, number] = [0.4337, 0.11];
  const nB: [number, number] = [0.3588, 0.23];
  const nx = 0.848 * 0.006;
  const ny = 0.53 * 0.006;
  body.push(prism([nA, nB, [nB[0] + nx, nB[1] + ny], [nA[0] + nx, nA[1] + ny]], W * 0.72, 0, 0x2d4a66).translate(0, Y + 0.1, 0));
  body.push(box(0.055, 0.04, W * 0.9, 0.47, Y + 0.115, 0, dark)); // 범퍼
  // 바퀴 덮개
  for (const [x, w] of [[0.3, 0.17], [-0.2, 0.2], [-0.33, 0.1]] as const) {
    for (const s of [-1, 1]) body.push(box(w, 0.012, 0.045, x, Y + R * 1.12, s * (W / 2 - 0.005), dark));
  }
  const bodyGeo = mergeGeometries(body, false)!;
  body.forEach((p) => p.dispose());
  const bodyMesh = new THREE.Mesh(bodyGeo, mat(0.5, 0.18));
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  // 짐칸(뒤 모서리가 축)
  const bed = new THREE.Group();
  bed.position.set(-0.4, Y + 0.115, 0);
  const bp: THREE.BufferGeometry[] = [];
  bp.push(box(0.6, 0.02, W * 0.9, 0.3, 0.01, 0, gray)); // 바닥
  for (const s of [-1, 1]) bp.push(box(0.6, 0.15, 0.02, 0.3, 0.095, s * (W * 0.45 - 0.01), 0x8a9098));
  bp.push(box(0.02, 0.2, W * 0.9, 0.59, 0.11, 0, 0x8a9098)); // 앞 벽(운전석 쪽, 위로 더 높이)
  bp.push(box(0.02, 0.15, W * 0.9, 0.01, 0.095, 0, 0x7a8088)); // 뒤 문
  const bedGeo = mergeGeometries(bp, false)!;
  bp.forEach((p) => p.dispose());
  const bedMesh = new THREE.Mesh(bedGeo, mat(0.6, 0.2));
  bedMesh.castShadow = true;
  bed.add(bedMesh);
  group.add(bed);

  // 바퀴 축 셋(앞 1, 뒤 2)
  const axles: THREE.Object3D[] = [];
  const wheelX = [0.3, -0.2, -0.33];
  const wm = mat(0.75, 0.05);
  const wg = wheelPair(R, W / 2 - 0.02);
  for (const x of wheelX) {
    const m = new THREE.Mesh(wg, wm);
    m.position.set(x, Y, 0);
    m.castShadow = true;
    group.add(m);
    axles.push(m);
  }
  return { group, axles, wheelX, wheelR: R, bed, length: 0.9 };
}

export function roller(): Vehicle {
  const group = new THREE.Group();
  const R = 0.095;
  const W = 0.34;
  const yellow = 0xf4c20d;
  const body: THREE.BufferGeometry[] = [];
  body.push(box(0.5, 0.1, 0.17, 0, R + 0.1, 0, yellow)); // 본체
  body.push(box(0.2, 0.07, 0.15, -0.18, R + 0.21, 0, 0x2a2d33)); // 엔진 덮개
  // 운전대와 지붕
  body.push(box(0.12, 0.012, 0.2, 0.1, R + 0.42, 0, 0x2a2d33));
  for (const [x, z] of [[0.05, 0.085], [0.05, -0.085], [0.15, 0.085], [0.15, -0.085]] as const) body.push(box(0.012, 0.2, 0.012, x, R + 0.31, z, 0x2a2d33));
  body.push(box(0.07, 0.04, 0.12, 0.1, R + 0.2, 0, 0x3a3f47)); // 의자
  // 바퀴통 연결 팔
  for (const x of [0.22, -0.22]) for (const s of [-1, 1]) body.push(box(0.03, 0.08, 0.016, x, R + 0.02, s * (W / 2 - 0.022), 0x5a6068));
  const bodyGeo = mergeGeometries(body, false)!;
  body.forEach((p) => p.dispose());
  const bodyMesh = new THREE.Mesh(bodyGeo, mat(0.5, 0.18));
  bodyMesh.castShadow = true;
  group.add(bodyMesh);
  // 바퀴통(강철) 둘
  const axles: THREE.Object3D[] = [];
  const drum = (): THREE.BufferGeometry => {
    const parts = [cyl(R, W - 0.05, 0, 0, 0, 0x8a9098), cyl(R * 0.4, W - 0.03, 0, 0, 0, 0x4a4f57), box(R * 0.18, R * 1.9, W - 0.04, 0, 0, 0, 0x5a6068)];
    const g = mergeGeometries(parts, false)!;
    parts.forEach((p) => p.dispose());
    return g;
  };
  const dg = drum();
  const dm = mat(0.35, 0.55);
  for (const x of [0.22, -0.22]) {
    const m = new THREE.Mesh(dg, dm);
    m.position.set(x, R, 0);
    m.castShadow = true;
    group.add(m);
    axles.push(m);
  }
  return { group, axles, wheelX: [0.22, -0.22], wheelR: R, bed: null, length: 0.56 };
}
