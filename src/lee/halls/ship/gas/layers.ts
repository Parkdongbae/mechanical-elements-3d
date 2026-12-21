// 화물창 벽 층 모양(화물창 체험·두 겹 막 비교가 함께 쓴다). 모두 x 방향 두께, 가운데가 원점, 액체 쪽 = −x.
// 1차 막(주름진 금속 판 — 액체 쪽으로 볼록한 큰 주름·작은 주름이 엇갈린다), 단열 패널(거품 덩어리 + 앞뒤 합판), 2차 막(얇은 복합 소재 판),
// 인바 막(평평한 띠를 세운 가장자리로 이은 판), 단열 상자(합판 상자 속 알갱이), 선체(철판 + 바깥 보강재).

import * as THREE from 'three';
import { ColorBag } from './bag';

export type LayerKind = 'p' | 'i' | 's' | 'hull' | 'invar' | 'box';

/** 주름진 판(액체 쪽 −x 로 주름이 솟는다). 높이 h(y) · 깊이 d(z) · 판 두께 t · 주름 높이 amp · 큰 주름 간격 pitch */
export function corrugated(h: number, d: number, t: number, amp: number, pitch: number, seg = 4): THREE.BufferGeometry {
  const ny = Math.max(8, Math.round((h / pitch) * 12));
  const nz = Math.max(8, Math.round((d / pitch) * 12));
  const g = new THREE.PlaneGeometry(d, h, nz, ny);
  // 평면(xy) → yz 평면, 앞면이 −x 를 보게
  g.rotateY(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const bump = (v: number, per: number, w: number): number => {
    const f = (((v / per) % 1) + 1) % 1;
    const dd = Math.abs(f - 0.5) * 2; // 0 가운데 → 1 가장자리
    const x = Math.max(0, 1 - dd / w);
    return x * x * (3 - 2 * x);
  };
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const z = p.getZ(i);
    const big = Math.max(bump(y + h / 2, pitch, 0.32), bump(z + d / 2, pitch, 0.32));
    const small = Math.max(bump(y + h / 2 + pitch / 2, pitch, 0.18), bump(z + d / 2 + pitch / 2, pitch, 0.18)) * 0.5;
    p.setX(i, -t / 2 - amp * Math.max(big, small));
  }
  g.computeVertexNormals();
  void seg;
  return g;
}

/** 층 하나를 한 메시(꼭짓점 색)로. 두께 t, 높이 h, 깊이 d */
export function layerGeo(kind: LayerKind, t: number, h: number, d: number): THREE.BufferGeometry {
  const bag = new ColorBag();
  if (kind === 'p') {
    bag.add(new THREE.BoxGeometry(t * 0.3, h, d), 0xb9c2cb, [t * 0.35, 0, 0]);
    bag.add(corrugated(h, d, t * 0.3, t * 0.7, Math.min(0.34, h / 6)), 0xd4dbe2, [t * 0.35, 0, 0]);
  } else if (kind === 'i') {
    // 거품(노란빛) + 액체 쪽·바깥쪽 합판 + 줄눈
    bag.add(new THREE.BoxGeometry(t * 0.82, h, d), 0xe6cf7c, [0, 0, 0]);
    bag.add(new THREE.BoxGeometry(t * 0.09, h, d), 0xb8875a, [-t * 0.455, 0, 0]);
    bag.add(new THREE.BoxGeometry(t * 0.09, h, d), 0xb8875a, [t * 0.455, 0, 0]);
    for (let k = 1; k < 3; k++) bag.add(new THREE.BoxGeometry(t * 0.84, 0.012, d + 0.004), 0xc9b067, [0, -h / 2 + (h * k) / 3, 0]);
  } else if (kind === 's') {
    bag.add(new THREE.BoxGeometry(t * 0.6, h, d), 0x7b8a86, [0, 0, 0]);
    bag.add(new THREE.BoxGeometry(t * 0.2, h, d), 0xa9b5b0, [-t * 0.4, 0, 0]);
    bag.add(new THREE.BoxGeometry(t * 0.2, h, d), 0xa9b5b0, [t * 0.4, 0, 0]);
  } else if (kind === 'invar') {
    bag.add(new THREE.BoxGeometry(t * 0.35, h, d), 0xa7acb6, [t * 0.3, 0, 0]);
    // 세운 가장자리(띠를 잇는 곳) — 액체 쪽으로 솟은 가는 등
    const n = Math.max(2, Math.round(d / 0.22));
    for (let k = 0; k <= n; k++) bag.add(new THREE.BoxGeometry(t * 0.7, h, 0.016), 0xc3c8d0, [-t * 0.1, 0, -d / 2 + (d * k) / n]);
  } else if (kind === 'box') {
    bag.add(new THREE.BoxGeometry(t, h, d), 0xd7c9a6, [0, 0, 0]);
    bag.add(new THREE.BoxGeometry(t * 0.08, h, d), 0xa87a4c, [-t * 0.46, 0, 0]);
    bag.add(new THREE.BoxGeometry(t * 0.08, h, d), 0xa87a4c, [t * 0.46, 0, 0]);
    for (let k = 1; k < 4; k++) bag.add(new THREE.BoxGeometry(t * 0.92, 0.014, d + 0.004), 0xa87a4c, [0, -h / 2 + (h * k) / 4, 0]);
    for (let k = 1; k < 3; k++) bag.add(new THREE.BoxGeometry(t * 0.92, h, 0.014), 0xa87a4c, [0, 0, -d / 2 + (d * k) / 3]);
  } else {
    bag.add(new THREE.BoxGeometry(t * 0.55, h, d), 0x8b95a1, [-t * 0.22, 0, 0]);
    // 바깥 보강재(세로 띠)
    const n = Math.max(2, Math.round(d / 0.3));
    for (let k = 0; k < n; k++) bag.add(new THREE.BoxGeometry(t * 0.45, h, 0.03), 0x737d89, [t * 0.27, 0, -d / 2 + (d * (k + 0.5)) / n]);
  }
  const m = bag.mesh(new THREE.MeshBasicMaterial());
  const geo = m.geometry;
  (m.material as THREE.Material).dispose();
  return geo;
}

/** 층 재질(꼭짓점 색 + 온도 빛을 얹을 발광) */
export function layerMat(kind: LayerKind): THREE.MeshStandardMaterial {
  const metal = kind === 'p' || kind === 'invar' || kind === 'hull';
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: metal ? 0.32 : 0.8, metalness: metal ? 0.55 : 0.02, emissive: 0x000000 });
}
