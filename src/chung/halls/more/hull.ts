// 배 선체 만들기(전시용 미니어처): 단면 곡선을 길이 방향으로 이어 만든 선형(뱃머리는 뾰족하게 솟고 고물은 평평한 판).
// hullGeo = 윗면이 열린 선체(안이 들여다보이는 단면 전시), sectionShape = 어느 위치의 가로 단면 도형(칸막이·짐 덩어리용), deckShape = 갑판 평면 도형.
// 길이 방향 x(고물 −L/2 → 뱃머리 +L/2), 폭 방향 z, 위 y(용골 0, 갑판 dp). 조선관 hull.ts 와 별개(여기는 짐 싣는 방식 비교용 단순 선형).

import * as THREE from 'three';

export interface HullSpec {
  L: number;
  B: number;
  dp: number;
  /** 바닥이 얼마나 납작한가(작을수록 각진 단면) */
  k?: number;
}

const N = 30;
const M = 18;

/** u(0 = 고물, 1 = 뱃머리)에서의 반폭 배율 0~1 */
export function halfBeamK(u: number): number {
  if (u < 0.1) return 0.62 + 0.38 * Math.sqrt(u / 0.1);
  if (u > 0.8) {
    const t = (u - 0.8) / 0.2;
    return Math.pow(Math.max(0, 1 - Math.pow(t, 2.2)), 0.55);
  }
  return 1;
}

/** 바닥이 올라오는 정도 0~1(뱃머리·고물 끝에서 용골이 갑판 쪽으로) */
function lift(u: number): number {
  const bow = 0.8 * Math.pow(Math.max(0, (u - 0.82) / 0.18), 2);
  const stern = 0.45 * Math.pow(Math.max(0, (0.1 - u) / 0.1), 2);
  return Math.min(0.9, bow + stern);
}

/** 가로 단면 위의 점(φ: −π/2 = 왼쪽 갑판 끝, 0 = 용골, π/2 = 오른쪽 갑판 끝) */
function sectionPoint(s: HullSpec, u: number, phi: number, scale = 1): { z: number; y: number } {
  const k = s.k ?? 0.35;
  const b = (s.B / 2) * halfBeamK(u) * scale;
  const z = b * Math.sin(phi);
  const y0 = s.dp * (1 - Math.pow(Math.abs(Math.cos(phi)), k));
  const l = lift(u);
  const y = y0 + l * (s.dp - y0);
  return { z, y };
}

export function hullGeo(s: HullSpec): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = (u - 0.5) * s.L;
    for (let j = 0; j <= M; j++) {
      const phi = -Math.PI / 2 + (Math.PI * j) / M;
      const p = sectionPoint(s, u, phi);
      pos.push(x, p.y, p.z);
    }
  }
  const W = M + 1;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = i * W + j;
      const b = a + 1;
      const c = a + W;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  // 고물 판(평평한 뒷벽): 가운데 점에서 부채꼴
  const cIndex = pos.length / 3;
  pos.push(-s.L / 2, s.dp * 0.5, 0);
  for (let j = 0; j < M; j++) idx.push(cIndex, j + 1, j);
  idx.push(cIndex, 0, M);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 어느 위치 u 의 가로 단면 도형(x = z 방향, y = 높이), level 보다 높은 곳은 잘라 평평하게 */
export function sectionShape(s: HullSpec, u: number, scale = 0.96, level = s.dp): THREE.Shape {
  const sh = new THREE.Shape();
  for (let j = 0; j <= M; j++) {
    const phi = -Math.PI / 2 + (Math.PI * j) / M;
    const p = sectionPoint(s, u, phi, scale);
    const y = Math.min(level, p.y * scale);
    if (j === 0) sh.moveTo(p.z, y);
    else sh.lineTo(p.z, y);
  }
  sh.closePath();
  return sh;
}

/** 두 위치 사이를 채우는 덩어리(탱크 속 액체·짐 더미). 몸길이 방향 x 로 뻗는다 */
export function volumeBetween(s: HullSpec, u0: number, u1: number, scale: number, level: number): THREE.BufferGeometry {
  const sh = sectionShape(s, (u0 + u1) / 2, scale, level);
  const g = new THREE.ExtrudeGeometry(sh, { depth: (u1 - u0) * s.L, bevelEnabled: false, curveSegments: 4 });
  // 단면(x = z, y) 을 길이 방향으로 세운다: 돌린 뒤 길이는 −x 쪽으로 뻗으므로 앞 끝(u1)에 맞춰 옮긴다
  g.rotateY(-Math.PI / 2);
  g.translate((u1 - 0.5) * s.L, 0, 0);
  return g;
}

/** 칸막이 판 하나 */
export function bulkhead(s: HullSpec, u: number, thick = 0.012): THREE.BufferGeometry {
  const sh = sectionShape(s, u, 0.985);
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false, curveSegments: 4 });
  g.rotateY(-Math.PI / 2);
  g.translate((u - 0.5) * s.L + thick / 2, 0, 0);
  return g;
}

/** 갑판 평면(위에서 본 모양) — y = 0, 호출하는 쪽에서 올린다 */
export function deckGeo(s: HullSpec): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  const n = 24;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const y = (s.B / 2) * halfBeamK(u) * 0.995;
    if (i === 0) sh.moveTo((u - 0.5) * s.L, y);
    else sh.lineTo((u - 0.5) * s.L, y);
  }
  for (let i = n; i >= 0; i--) {
    const u = i / n;
    sh.lineTo((u - 0.5) * s.L, -(s.B / 2) * halfBeamK(u) * 0.995);
  }
  sh.closePath();
  const g = new THREE.ShapeGeometry(sh, 6);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** 갑판 가장자리 난간 턱(좁은 띠) — 열린 선체의 윗 테두리 */
export function rimGeo(s: HullSpec, w = 0.012): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const n = 40;
  for (const side of [-1, 1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const b = (s.B / 2) * halfBeamK(u);
      const x = (u - 0.5) * s.L;
      const y = s.dp + 0.002;
      pos.push(x, y, side * b, x, y, side * (b - w));
    }
    for (let i = 0; i < n; i++) {
      const a = base + i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
