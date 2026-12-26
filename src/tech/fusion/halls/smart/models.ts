// 여러 전시대가 함께 쓰는 꼴 — 잎 많은 화분 풀(leafyG), 토마토 포기(tomatoG), 토마토 열매(fruitG), 서 있는 사람 인형(personG), 자동차 짐칸 트럭(truckG).
// 모두 색을 칠한 기하(paint)라 M.paint 로 그린다. 상표·글자 없이 생김새만 살린 단순한 모형이다.

import * as THREE from 'three';
import { paint } from './common';
import { pBall, pBox, pCyl, pRod, type Pt } from './kit';

type G = THREE.BufferGeometry;

/** 잎 한 장(밑동이 원점, +y 로 자라 앞으로 휜다). 앞뒤가 모두 보이게 두 겹 */
export function leafG(len: number, wid: number, hex: number, bend = 0.5): G {
  const n = 5;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const w = Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.08)) * wid * 0.5;
    const y = len * u * (1 - 0.25 * bend * u);
    const z = len * bend * u * u * 0.7;
    pos.push(-w, y, z, 0, y - w * 0.25, z + w * 0.12, w, y, z);
    if (i < n) {
      const a = i * 3;
      idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
      idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const q = g.toNonIndexed();
  q.computeVertexNormals();
  return paint(q, hex);
}

/** 화분에 심은 잎 많은 풀(밑동 x, y, z · 높이 h) */
export function leafyG(x: number, y: number, z: number, h: number, seed = 0): G[] {
  const cols = [0x4fa35c, 0x3f8f4e, 0x6cb86a];
  const out: G[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + seed * 0.7;
    const g = leafG(h * (0.7 + ((i * 5 + seed) % 4) * 0.1), h * 0.32, cols[(i + seed) % 3]!, 0.9);
    g.rotateX(0.18 + (i % 2) * 0.22);
    g.rotateY(a);
    g.translate(x, y, z);
    out.push(g);
  }
  return out;
}

/** 토마토 포기(밑동 가운데가 원점, 높이 h). 버팀 줄기 + 마디마다 잎. fruit 자리는 tomatoSpots 로 */
export function tomatoG(x: number, y: number, z: number, h: number, seed = 0): G[] {
  const out: G[] = [pRod(0x4b8a45, [x, y, z], [x, y + h, z], h * 0.016, 6)];
  const n = Math.max(4, Math.round(h / 0.1));
  for (let i = 1; i <= n; i++) {
    const yy = y + (h * i) / n;
    for (const k of [0, 1]) {
      const g = leafG(h * (0.34 - 0.12 * (i / n)), h * 0.16, i % 2 ? 0x4fa35c : 0x3f8f4e, 1.1);
      g.rotateX(1.0);
      g.rotateY(i * 2.1 + k * Math.PI + seed);
      g.translate(x, yy, z);
      out.push(g);
    }
  }
  return out;
}

/** 토마토 한 알(가운데가 원점) + 꼭지 */
export const fruitG = (hex: number, r: number, x = 0, y = 0, z = 0): G[] => [pBall(hex, r, x, y, z, 1, 0.92, 1), pCyl(0x3f7f3a, r * 0.35, r * 0.18, 'y', x, y + r * 0.92, z, 8)];

/** 서 있는 사람 인형(발바닥 가운데가 원점, 키 h, 앞 = +z). 얼굴 없이 단순하게 */
export function personG(h: number, shirt: number, x = 0, y = 0, z = 0): G[] {
  const k = h;
  const P = (a: number, b: number, c: number): Pt => [x + a * k, y + b * k, z + c * k];
  return [
    pRod(0x3a4a5c, P(-0.06, 0, 0), P(-0.055, 0.45, 0), 0.045 * k, 10),
    pRod(0x3a4a5c, P(0.06, 0, 0), P(0.055, 0.45, 0), 0.045 * k, 10),
    pBox(0x2a333c, 0.075 * k, 0.04 * k, 0.15 * k, ...P(-0.06, 0.02, 0.025)),
    pBox(0x2a333c, 0.075 * k, 0.04 * k, 0.15 * k, ...P(0.06, 0.02, 0.025)),
    pCyl(shirt, 0.105 * k, 0.36 * k, 'y', ...P(0, 0.61, 0), 16, 0.095 * k),
    pBall(shirt, 0.105 * k, ...P(0, 0.79, 0), 1, 0.45, 1),
    pRod(shirt, P(-0.115, 0.78, 0), P(-0.15, 0.56, 0.02), 0.034 * k, 8),
    pRod(shirt, P(0.115, 0.78, 0), P(0.15, 0.56, 0.02), 0.034 * k, 8),
    pRod(0xe8bd97, P(-0.15, 0.56, 0.02), P(-0.145, 0.45, 0.05), 0.026 * k, 8),
    pRod(0xe8bd97, P(0.15, 0.56, 0.02), P(0.145, 0.45, 0.05), 0.026 * k, 8),
    pBall(0xe8bd97, 0.082 * k, ...P(0, 0.92, 0)),
    pBall(0x4a3a2e, 0.086 * k, ...P(0, 0.94, -0.012), 1, 0.85, 1)
  ];
}

/** 짐칸이 열린 작은 트럭(바닥 가운데가 원점, 앞 = +z, 길이 L) */
export function truckG(L: number): G[] {
  const k = L;
  const out: G[] = [
    pBox(0x59666c, 0.36 * k, 0.05 * k, 0.96 * k, 0, 0.16 * k, 0),
    // 짐칸: 바닥·양옆·위(뒤가 열림)
    pBox(0xf4f8f8, 0.42 * k, 0.02 * k, 0.62 * k, 0, 0.2 * k, -0.17 * k),
    pBox(0x3a86d4, 0.02 * k, 0.36 * k, 0.62 * k, -0.2 * k, 0.38 * k, -0.17 * k),
    pBox(0x3a86d4, 0.02 * k, 0.36 * k, 0.62 * k, 0.2 * k, 0.38 * k, -0.17 * k),
    pBox(0x3a86d4, 0.42 * k, 0.02 * k, 0.62 * k, 0, 0.56 * k, -0.17 * k),
    pBox(0x3a86d4, 0.42 * k, 0.36 * k, 0.02 * k, 0, 0.38 * k, 0.13 * k),
    // 운전칸
    pBox(0xf4f8f8, 0.38 * k, 0.24 * k, 0.28 * k, 0, 0.3 * k, 0.33 * k),
    pBox(0xf4f8f8, 0.37 * k, 0.12 * k, 0.2 * k, 0, 0.46 * k, 0.29 * k),
    pBox(0x2b3a48, 0.33 * k, 0.1 * k, 0.012 * k, 0, 0.46 * k, 0.392 * k)
  ];
  for (const x of [-0.18, 0.18]) for (const z of [-0.32, 0.32]) out.push(pCyl(0x22262b, 0.085 * k, 0.07 * k, 'x', x * k, 0.085 * k, z * k, 18), pCyl(0xb9c1c8, 0.04 * k, 0.074 * k, 'x', x * k, 0.085 * k, z * k, 12));
  return out;
}
