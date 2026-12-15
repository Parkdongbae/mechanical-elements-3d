// 엠블럼 없는 일반 형태의 전기차 차체(직접 만든 곡면): 단면을 이어 만든 아래 차체 + 유리 캐빈 + 바퀴.
// 원점 = 바닥 가운데, +x 가 앞, +y 위, 1 = 1 m. 키 1.54 m, 길이 4.6 m, 폭 1.86 m.

import * as THREE from 'three';
import { Bag, C } from './parts';

interface Sec {
  x: number;
  yb: number;
  yt: number;
  w: number;
}

const sp = (v: number, e: number): number => Math.sign(v) * Math.pow(Math.abs(v), e);

/** 단면(초타원)을 x 방향으로 이은 곡면 */
export function loft(secs: Sec[], n: number, M = 28): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const e = 2 / n;
  for (const s of secs) {
    const cy = (s.yb + s.yt) / 2;
    const hh = Math.max(0.002, (s.yt - s.yb) / 2);
    for (let i = 0; i < M; i++) {
      const a = (i / M) * Math.PI * 2;
      pos.push(s.x, cy + hh * sp(Math.sin(a), e), Math.max(0.001, s.w) * sp(Math.cos(a), e));
    }
  }
  for (let k = 0; k < secs.length - 1; k++)
    for (let i = 0; i < M; i++) {
      const a = k * M + i;
      const b = k * M + ((i + 1) % M);
      const c = (k + 1) * M + i;
      const d = (k + 1) * M + ((i + 1) % M);
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export interface CarParts {
  body: THREE.Mesh;
  wheelR: number;
  frontAxle: number;
  rearAxle: number;
  track: number;
  /** 충전구(차 좌표) */
  port: THREE.Vector3;
}

export function buildCarBody(bodyMat: THREE.Material, color: number): CarParts {
  const b = new Bag();
  // 아래 차체
  b.geo(
    loft(
      [
        { x: -2.3, yb: 0.34, yt: 0.7, w: 0.2 },
        { x: -2.22, yb: 0.28, yt: 0.96, w: 0.7 },
        { x: -1.9, yb: 0.24, yt: 1.0, w: 0.88 },
        { x: -1.0, yb: 0.2, yt: 0.95, w: 0.93 },
        { x: 0.0, yb: 0.2, yt: 0.92, w: 0.93 },
        { x: 1.0, yb: 0.2, yt: 0.88, w: 0.92 },
        { x: 1.7, yb: 0.22, yt: 0.8, w: 0.88 },
        { x: 2.12, yb: 0.28, yt: 0.7, w: 0.76 },
        { x: 2.3, yb: 0.36, yt: 0.58, w: 0.3 }
      ],
      3.4
    ),
    color
  );
  // 바퀴 · 휠 하우스 · 등
  const wr = 0.34;
  const axles = [1.38, -1.42];
  for (const ax of axles)
    for (const s of [-1, 1]) {
      b.cyl(wr + 0.075, 0.012, 'z', ax, wr, s * 0.936, 0x0c0e11, 28); // 바퀴 구멍 어둠
      b.cyl(wr, 0.24, 'z', ax, wr, s * 0.82, C.rubber, 28);
      b.cyl(wr * 0.68, 0.25, 'z', ax, wr, s * 0.82, 0xcfd6de, 24);
      b.cyl(wr * 0.2, 0.27, 'z', ax, wr, s * 0.82, 0x6c7580, 10);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        b.cyl(0.03, 0.27, 'z', ax + Math.cos(a) * 0.17, wr + Math.sin(a) * 0.17, s * 0.82, 0x6c7580, 6);
      }
    }
  // 앞뒤 등(밝은 띠)
  b.rbox(0.05, 0.06, 0.5, 0.02, 2.27, 0.62, 0.46, 0xf6fbff);
  b.rbox(0.05, 0.06, 0.5, 0.02, 2.27, 0.62, -0.46, 0xf6fbff);
  b.rbox(0.05, 0.07, 1.4, 0.02, -2.27, 0.9, 0, 0xd33b3b);
  b.rbox(0.06, 0.12, 0.8, 0.03, 2.28, 0.4, 0, 0x1d2228);
  // 문 선 · 손잡이(옆면)
  for (const s of [-1, 1]) {
    b.box(0.012, 0.56, 0.01, -0.5, 0.82, s * 0.936, 0x20262d);
    b.box(0.012, 0.56, 0.01, 0.55, 0.82, s * 0.926, 0x20262d);
    b.rbox(0.18, 0.025, 0.02, 0.01, -0.15, 0.95, s * 0.94, 0x20262d);
    b.rbox(0.07, 0.07, 0.015, 0.02, 1.0, 0.98, s * 0.93, 0x20262d); // 거울
  }
  // 충전구 뚜껑(뒤 오른쪽 옆면)
  const port = new THREE.Vector3(-1.62, 0.8, -0.936);
  b.cyl(0.062, 0.014, 'z', port.x, port.y, port.z, 0x151a20, 20);
  b.cyl(0.044, 0.016, 'z', port.x, port.y, port.z - 0.002, 0x2b3440, 16);
  // 유리 캐빈(옆면은 어두운 유리, 윗면은 몸 색 지붕)
  b.geoSplit(
    loft(
      [
        { x: -1.4, yb: 0.92, yt: 1.3, w: 0.52 },
        { x: -1.0, yb: 0.94, yt: 1.47, w: 0.69 },
        { x: -0.2, yb: 0.94, yt: 1.5, w: 0.73 },
        { x: 0.5, yb: 0.92, yt: 1.42, w: 0.7 },
        { x: 0.98, yb: 0.9, yt: 1.26, w: 0.58 }
      ],
      2.6
    ),
    color,
    0x1b2733,
    0.62
  );
  const body = b.mesh(bodyMat)!;
  return { body, wheelR: wr, frontAxle: axles[0]!, rearAxle: axles[1]!, track: 0.82, port };
}
