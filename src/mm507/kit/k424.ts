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

// ───────────── 분배 밸브·증기 길(사용자 지적으로 추가 — 판화에 없는 보충) ─────────────

export type PortKey = 'L' | 'R' | 'T' | 'B';

/** 밸브 상자 자리: 원점(실린더 바깥 면), 바깥쪽이 로컬 +x 가 되게 돌린 각, 새 증기 구멍의 로컬 y 부호(배기는 반대) */
export const VALVES424: Record<PortKey, { at: V2; rot: number; fresh: 1 | -1 }> = {
  L: { at: [-1.15, 1.25], rot: Math.PI, fresh: -1 },
  R: { at: [1.15, 1.25], rot: 0, fresh: 1 },
  T: { at: [0, 2.1], rot: Math.PI / 2, fresh: -1 },
  B: { at: [0, 0.4], rot: -Math.PI / 2, fresh: 1 }
};

/** 밸브 구멍이 가운데에서 벗어난 거리 = 미끄럼판 행정 */
export const TAP424 = 0.09;
/** 새 증기 관 z(앞층) · 배기 관 z(뒤층) */
export const ZF424 = 0.1;
export const ZE424 = 0;

/** 밸브 상자의 로컬 점(바깥 u, 옆 w) → 기관 좌표 */
export function valvePoint424(k: PortKey, u: number, w: number, z: number): P3 {
  const V = VALVES424[k];
  const c = Math.cos(V.rot);
  const s = Math.sin(V.rot);
  return [V.at[0] + u * c - w * s, V.at[1] + u * s + w * c, z];
}

/** 포트 가운데 */
export function portCenter424(k: PortKey): V2 {
  const [x0, x1, y0, y1] = K424.PORTS[k];
  return [(x0 + x1) / 2, (y0 + y1) / 2];
}

/** 새 증기 길(관 입구 → 밸브 앞) — 겹치는 구간은 모두 같은 점을 지난다 */
const FRESH_PIPE: Record<PortKey, V2[]> = {
  L: [[0.75, 2.95], [0.75, 2.37], [-1.42, 2.37], [-1.42, 1.34]],
  R: [[0.75, 2.95], [0.75, 2.37], [1.42, 2.37], [1.42, 1.34]],
  T: [[0.75, 2.95], [0.75, 2.37], [0.09, 2.37]],
  B: [[0.75, 2.95], [0.75, 2.37], [1.42, 2.37], [1.42, 0.13], [0.09, 0.13]]
};
/** 배기 길(밸브 바로 밖 → 배기관 끝) */
const EXHAUST_PIPE: Record<PortKey, V2[]> = {
  L: [[-1.56, 1.16], [-1.56, 0.8], [-1.85, 0.8], [-1.85, 0]],
  R: [[1.56, 1.16], [1.56, -0.01], [-1.56, -0.01], [-1.56, 0.8], [-1.85, 0.8], [-1.85, 0]],
  T: [[-0.09, 2.51], [-1.56, 2.51], [-1.56, 0.8], [-1.85, 0.8], [-1.85, 0]],
  B: [[-0.09, -0.01], [-1.56, -0.01], [-1.56, 0.8], [-1.85, 0.8], [-1.85, 0]]
};

/** 밸브 구멍 → 밸브 속 → 통로 → 포트. 통로는 앞에 비쳐 보이는 띠(z 0.158) 위로 지난다 */
function inside424(k: PortKey, sign: number, z: number): P3[] {
  const p = portCenter424(k);
  return [
    valvePoint424(k, 0.2, sign * TAP424, z),
    valvePoint424(k, 0.07, sign * TAP424, z),
    valvePoint424(k, 0.07, 0, 0.185),
    [p[0], p[1], 0.185]
  ];
}

export function freshRoute424(k: PortKey): P3[] {
  return [...FRESH_PIPE[k].map(([x, y]): P3 => [x, y, ZF424]), ...inside424(k, VALVES424[k].fresh, ZF424)];
}

export function exhaustRoute424(k: PortKey): P3[] {
  return [...inside424(k, -VALVES424[k].fresh, ZE424).reverse(), ...EXHAUST_PIPE[k].map(([x, y]): P3 => [x, y, ZE424])];
}

/** 분배 밸브 하나: 앞이 트인 상자(바깥벽에 구멍 둘) + 구멍 하나가 난 노란 미끄럼판 + 속 증기 색판.
 *  미끄럼판은 로컬 y 로 ±TAP 움직인다 — 가운데(0)에서는 두 구멍을 모두 막는다 */
export function valve424(k: PortKey): { group: THREE.Group; slide: THREE.Group; steam: THREE.Mesh } {
  type Box6 = [number, number, number, number, number, number];
  const box = (b: Box6): THREE.BufferGeometry =>
    new THREE.BoxGeometry(b[1] - b[0], b[3] - b[2], b[5] - b[4]).translate((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2);
  const V = VALVES424[k];
  const group = new THREE.Group();
  group.name = `valve${k}`;
  group.position.set(V.at[0], V.at[1], 0);
  group.rotation.z = V.rot;
  const caseMat = paint(0x4b535d);
  const walls: Box6[] = [
    [-0.002, 0.18, -0.36, 0.36, -0.06, -0.045],
    [-0.002, 0.18, 0.345, 0.36, -0.045, 0.15],
    [-0.002, 0.18, -0.36, -0.345, -0.045, 0.15],
    [0.16, 0.18, -0.345, -0.125, -0.045, 0.15],
    [0.16, 0.18, -0.055, 0.055, -0.045, 0.15],
    [0.16, 0.18, 0.125, 0.345, -0.045, 0.15]
  ];
  for (const w of walls) {
    const m = mesh(box(w), caseMat);
    m.name = `valveCase${k}`;
    group.add(m);
  }
  const steam = mesh(new THREE.PlaneGeometry(0.12, 0.68), paint(0xffffff));
  steam.name = `valveSteam${k}`;
  steam.position.set(0.063, 0, -0.0425);
  steam.castShadow = false;
  group.add(steam);
  const slide = new THREE.Group();
  slide.name = `slide${k}`;
  const yellow = paint(0xf2b619);
  const bars: Box6[] = [
    [0.128, 0.1585, 0.042, 0.22, -0.03, 0.14],
    [0.128, 0.1585, -0.22, -0.042, -0.03, 0.14],
    [0.128, 0.1585, -0.22, 0.22, -0.0435, -0.03]
  ];
  for (const b of bars) {
    const m = mesh(box(b), yellow);
    m.name = `slideBar${k}`;
    slide.add(m);
  }
  group.add(slide);
  return { group, slide, steam };
}

interface Route424 {
  pts: THREE.Vector3[];
  cum: number[];
  len: number;
}

function route424(pts: P3[]): Route424 {
  const v = pts.map((p) => new THREE.Vector3(...p));
  const cum = [0];
  for (let i = 1; i < v.length; i++) cum.push(cum[i - 1]! + v[i]!.distanceTo(v[i - 1]!));
  return { pts: v, cum, len: cum[cum.length - 1]! };
}

/** 길을 따라 고르게 흐르는 점. 새 증기는 입구에서, 배기는 출구에서 잰 거리를 쓰므로 여러 길이 겹치는 구간에서 점이 정확히 겹친다 */
export function flow424(routes: P3[][], color: number, fromEnd: boolean): { mesh: THREE.InstancedMesh; set: (t: number, f: number[]) => void } {
  const SP = 0.16;
  const SPEED = 0.6;
  const rs = routes.map(route424);
  const cap = rs.reduce((a, r) => a + Math.ceil(r.len / SP) + 1, 0);
  const mat = color === 0xffffff ? glow(0xffffff, 0.9) : paint(color, { roughness: 0.9 });
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.027, 12, 8), mat, cap);
  im.frustumCulled = false;
  im.castShadow = false;
  im.receiveShadow = false;
  const M = new THREE.Matrix4();
  const P = new THREE.Vector3();
  const Q = new THREE.Quaternion();
  const S = new THREE.Vector3();
  return {
    mesh: im,
    set: (t, f) => {
      const u = frac((SPEED * t) / SP);
      let n = 0;
      rs.forEach((r, i) => {
        const open = f[i] ?? 0;
        if (open < 0.03) return;
        for (let k = 0; ; k++) {
          const d = fromEnd ? r.len - (k + 1 - u) * SP : (k + u) * SP;
          if (d < 0 || d > r.len) break;
          const size = open * Math.min(1, d / 0.1, (r.len - d) / 0.1);
          if (size < 0.03) continue;
          let j = 1;
          while (j < r.cum.length - 1 && d > r.cum[j]!) j++;
          const a = r.cum[j - 1]!;
          const b = r.cum[j]!;
          P.lerpVectors(r.pts[j - 1]!, r.pts[j]!, b > a ? (d - a) / (b - a) : 0);
          im.setMatrixAt(n++, M.compose(P, Q, S.setScalar(size)));
        }
      });
      im.count = n;
      im.instanceMatrix.needsUpdate = true;
    }
  };
}
