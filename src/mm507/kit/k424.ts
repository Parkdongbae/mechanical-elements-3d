// 424 사각 피스톤 기관 전용 키트 — 상수 K424, 닫힌 식 state424, B 네모 틀 frame424, 증기 점 dots424·placeDots424.
// 설계표 docs/mm507-sheets/424.md 의 치수·식 그대로. 크랭크 각 θ = TH0 + OMEGA·t(주기 4 초) 하나만 시간표.
import * as THREE from 'three';
import { glow, paint } from '../../models/materials';
import { extrude, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';

export type P3 = [number, number, number];
/** 구멍 가로등 [x0, x1, y0, y1] */
export type Rect4 = [number, number, number, number];

export const K424 = {
  /** 주축 b (세계) */
  B: [0, 1.25] as V2,
  /** 크랭크 반지름 */
  R: 0.3,
  /** 90°/s — 주기 4 초 */
  OMEGA: 1.570796,
  /** t = 0 의 크랭크 각 −40°(판화 자세: 손목이 b 의 아래 오른쪽) */
  TH0: -0.698132,
  PERIOD: 4,
  /** B 틀 바깥 반폭 / 속 구멍 반폭 */
  B_HALF: 0.68,
  B_IN: 0.58,
  /** C 반폭 [가로, 세로] */
  C_HALF: [0.577, 0.297] as V2,
  /** 증기 구멍 넷 [x0, x1, y0, y1] */
  PORTS: {
    L: [-1.045, -0.99, 1.0, 1.5],
    R: [0.99, 1.045, 1.0, 1.5],
    T: [-0.24, 0.24, 1.86, 1.91],
    B: [-0.24, 0.24, 0.59, 0.64]
  } as Record<'L' | 'R' | 'T' | 'B', Rect4>
};

// ───────────── 닫힌 식 ─────────────

export interface State424 {
  theta: number;
  /** 손목 a = B 가운데 (B 는 x 만, C 는 원 위 평행 이동) */
  xa: number;
  ya: number;
  /** 빠르기 — 구멍 방향 판정에 쓴다 */
  vx: number;
  vy: number;
  /** 가로·세로 구멍 열림(사점 앞뒤 15° 에서 0→1) */
  fh: number;
  fv: number;
  /** 왼쪽 방에 새 증기(vx > 0) */
  leftFresh: boolean;
  /** 위 방에 새 증기(vy < 0) */
  topFresh: boolean;
}

/** θ(t) 하나만 t 의 함수, 나머지는 전부 닫힌 식(설계표 수치표와 같다) */
export function state424(t: number): State424 {
  const theta = K424.TH0 + K424.OMEGA * t;
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const v = 0.471239; // R·OMEGA
  const vx = -v * s;
  const vy = v * c;
  return {
    theta,
    xa: K424.R * c,
    ya: K424.B[1] + K424.R * s,
    vx,
    vy,
    fh: Math.min(1, Math.abs(s) / 0.2588),
    fv: Math.min(1, Math.abs(c) / 0.2588),
    leftFresh: vx > 0,
    topFresh: vy < 0
  };
}

// ───────────── 가로 피스톤 B ─────────────

/** 모양 하나를 z0 ~ z1 로 압출(가운데 정렬) */
function slab(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  return extrude(shape, z1 - z0, 0, 24).translate(0, 0, (z0 + z1) / 2);
}

/** 가로 피스톤 B — 네모 틀(구멍 있는 판, 파랑). 로컬 y = 세계 y, 모델이 position.x = x_a 를 놓는다 */
export function frame424(): THREE.Mesh {
  const B = K424.B_HALF;
  const I = K424.B_IN;
  const s = shapeFrom([
    [-B, 0.503],
    [B, 0.503],
    [B, 1.997],
    [-B, 1.997]
  ]);
  s.holes.push(pathFrom([[-I, 0.583], [I, 0.583], [I, 1.917], [-I, 1.917]]));
  const m = mesh(slab(s, -0.145, 0.145), paint(0x3f7fd0));
  m.name = 'pistonB';
  return m;
}

// ───────────── 증기 점 ─────────────

const dotGeo424 = new THREE.SphereGeometry(0.022, 14, 10);

/** 증기 점 n 개 — color 0xffffff 면 glow(새 증기), 그 외는 paint(배기 회색).
 *  offs[k] = 점 k 의 줄 옆자리(가로 줄이면 y, 세로 줄이면 x); 없으면 줄 위 비율 자리 */
export function dots424(color: number, n: number, offs?: number[]): { group: THREE.Group; dots: THREE.Mesh[] } {
  const g = new THREE.Group();
  const mat = color === 0xffffff ? glow(0xffffff, 0.9) : paint(color, { roughness: 0.9 });
  const dots: THREE.Mesh[] = [];
  for (let k = 0; k < n; k++) {
    const d = mesh(dotGeo424, mat);
    d.castShadow = false;
    d.receiveShadow = false;
    if (offs) d.userData.off424 = offs[k] ?? 0;
    dots.push(d);
    g.add(d);
  }
  return { group: g, dots };
}

const frac = (x: number): number => x - Math.floor(x);

/** 짧은 직선 길 위 점: s = frac(0.8·t + k/n)(reverse 면 1−s, 배기는 방→구멍), 크기 = f·(처음·끝 15% 에서 0→1→0) */
export function placeDots424(dots: THREE.Mesh[], a: P3, b: P3, t: number, f: number, reverse: boolean): void {
  const n = dots.length;
  const horiz = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]);
  dots.forEach((d, k) => {
    let s = frac(0.8 * t + k / n);
    if (reverse) s = 1 - s;
    const size = f * Math.min(1, s / 0.15, (1 - s) / 0.15);
    if (size < 0.03) {
      d.visible = false;
      return;
    }
    d.visible = true;
    d.scale.setScalar(size);
    const off = d.userData.off424 as number | undefined;
    const u = a[0] + (b[0] - a[0]) * s;
    const w = a[1] + (b[1] - a[1]) * s;
    if (horiz) d.position.set(u, off ?? w, a[2]);
    else d.position.set(off ?? u, w, a[2]);
  });
}
