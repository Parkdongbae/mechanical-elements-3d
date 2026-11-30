// 491 캡스턴(닻 감는 기계) 전용 키트 — 걸쇠·톱니 접촉 계산, 상태표, 줄 경로, 톱니 고리·걸쇠·닻·도르래 메시
// 설계표 docs/mm507-sheets/491.md · 키트 추가. 각도는 도(°) 단위로 계산하고 메시에는 라디안으로 쓴다.
import * as THREE from 'three';
import { brass, paint } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { arcPoints } from './rope';
import { markAnchor, setMM } from './mm';

const DEG = Math.PI / 180;

export const K491 = {
  X: -0.55,
  Z: 0.275,
  TEETH: 20,
  VALLEY: 0.95,
  TOOTH_H: 0.05,
  PAWL_R: 0.305,
  PIN_Y: 1.092,
  PAWL_LEN: 0.165,
  NOSE: 0.012,
  ROPE_R: 0.178,
  PITCH: 0.047, // 감긴 줄 겹 간격(줄 지름 0.036 + 틈 0.011)
  ROPE_Y0: 1.745, // 고정쇠 자리 — 맨 위 겹의 높이
  A0: 84.6,
  YA0: 0.72,
  /** 걸쇠 두께의 반(점 검사용) */
  HALF_W: 0.012,
  PERIOD: 16
} as const;

const PITCH_DEG = 360 / K491.TEETH; // 18
const PEAK = K491.VALLEY + K491.TOOTH_H; // 1.00

/** 톱니 높이: 방위각 a(도) — 곧은 면은 18°·k, 그 바로 왼쪽이 골 */
export function toothH491(aDeg: number): number {
  const x = aDeg / PITCH_DEG;
  return PEAK - K491.TOOTH_H * (x - Math.floor(x));
}

/** 걸쇠 아래쪽 점 묶음(핀 기준 2 차원) — 코 원 36 점 + 옆면 18 점 */
function pawlPts(beta: number): V2[] {
  const b = beta * DEG;
  const ux = Math.cos(b);
  const uy = -Math.sin(b);
  const nx = Math.sin(b);
  const ny = Math.cos(b);
  const out: V2[] = [];
  for (let p = 0; p < 360; p += 10) {
    out.push([K491.PAWL_LEN * ux + K491.NOSE * Math.cos(p * DEG), K491.PAWL_LEN * uy + K491.NOSE * Math.sin(p * DEG)]);
  }
  for (let k = 0; k <= 8; k++) {
    const q = K491.PAWL_LEN * (0.45 + (0.55 * k) / 8);
    const w = 0.028 - (0.016 * q) / K491.PAWL_LEN;
    out.push([q * ux + w * nx, q * uy + w * ny]);
    out.push([q * ux - w * nx, q * uy - w * ny]);
  }
  return out;
}

/** 틈 C(α, β) = 걸쇠 점들의 (높이 − 톱니 높이) 최솟값 */
export function pawlGap491(alpha: number, beta: number): number {
  let m = Infinity;
  for (const [x, y] of pawlPts(beta)) {
    const hy = K491.PIN_Y + y;
    for (const d of [-K491.HALF_W, 0, K491.HALF_W]) {
      const a = alpha + Math.atan2(x, K491.PAWL_R + d) / DEG;
      const c = hy - toothH491(a);
      if (c < m) m = c;
    }
  }
  return m;
}

/** 위에서 내려와 처음 닿는 걸쇠 각(도) */
export function pawlTop491(alpha: number): number {
  let b = 20;
  while (b < 80 && pawlGap491(alpha, b + 0.25) >= 0) b += 0.25;
  let lo = b;
  let hi = b + 0.25;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (pawlGap491(alpha, m) >= 0) lo = m;
    else hi = m;
  }
  return lo;
}

/** 가장 깊이 들어가는 걸쇠 각(도) — 못 찾으면 0 에 가까운 값 대신 46.14(한 이에 걸린 각) */
export function pawlDeep491(alpha: number): number {
  let b = 64;
  while (b > 20 && pawlGap491(alpha, b) < 0) b -= 0.25;
  if (b <= 20) return 46.14;
  let lo = b;
  let hi = b + 0.25;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (pawlGap491(alpha, m) >= 0) lo = m;
    else hi = m;
  }
  return lo;
}

export type Seg491 = 'hold' | 'pull' | 'slip' | 'push' | 'lift' | 'unwind' | 'lower';

export interface State491 {
  seg: Seg491;
  /** 몸통 각(도) — 걸쇠 핀의 방위각 */
  alpha: number;
  /** 걸쇠 각(도), 핀에서 수평 오른쪽을 0, 아래로 + */
  beta: number;
  /** 감긴 바퀴 수 */
  n: number;
  /** 줄이 통에서 나가는 높이 */
  ye: number;
  /** 닻 높이 */
  ya: number;
}

const LK = 12.6;
const A0 = LK + 72; // 84.6
const gs = (s: number): number => s - Math.sin(2 * Math.PI * s) / (2 * Math.PI);
/** [시작, 끝, α 처음, α 끝, 이름] */
const SEG: [number, number, number, number, Seg491][] = [
  [0, 0.4, A0, A0, 'hold'],
  [0.4, 2.8, A0, A0 - 66, 'pull'],
  [2.8, 3.3, A0 - 66, A0 - 54, 'slip'],
  [3.3, 4, A0 - 54, A0 - 54, 'hold'],
  [4, 6.4, A0 - 54, A0 - 120, 'pull'],
  [6.4, 6.9, A0 - 120, A0 - 108, 'slip'],
  [6.9, 7.6, A0 - 108, A0 - 108, 'hold'],
  [7.6, 10, A0 - 108, A0 - 174, 'pull'],
  [10, 10.5, A0 - 174, A0 - 162, 'slip'],
  [10.5, 11.3, A0 - 162, A0 - 162, 'hold'],
  [11.3, 11.6, A0 - 162, A0 - 170, 'push'],
  [11.6, 12.1, A0 - 170, A0 - 170, 'lift'],
  [12.1, 15.1, A0 - 170, A0 - 8, 'unwind'],
  [15.1, 15.6, A0 - 8, A0 - 8, 'lower'],
  [15.6, 16, A0 - 8, A0, 'slip']
];

/** 시간 t(초) 만의 결정적 상태 — 주기 16 초 */
export function state491(t: number): State491 {
  const tc = ((t % 16) + 16) % 16;
  let row = SEG[SEG.length - 1]!;
  for (const r of SEG) {
    if (tc < r[1]) {
      row = r;
      break;
    }
  }
  const [t0, t1, x, y, seg] = row;
  const s = Math.min(1, Math.max(0, (tc - t0) / (t1 - t0)));
  const k = seg === 'slip' ? s * s : gs(s);
  const alpha = x + (y - x) * k;
  let beta: number;
  if (seg === 'lift') {
    const d = pawlDeep491(alpha);
    beta = d + (-100 - d) * k;
  } else if (seg === 'lower') {
    const d = pawlDeep491(alpha);
    beta = -100 + (d + 100) * k;
  } else if (seg === 'unwind') {
    beta = -100;
  } else if (seg === 'slip' || seg === 'hold' || seg === 'push' || alpha > x - 4) {
    beta = pawlDeep491(alpha);
  } else {
    beta = pawlTop491(alpha);
  }
  const wind = A0 - alpha; // 처음보다 더 감은 각(도)
  const n = 5 + wind / 360;
  return {
    seg,
    alpha,
    beta,
    n,
    ye: K491.ROPE_Y0 - K491.PITCH * n,
    ya: K491.YA0 + K491.ROPE_R * wind * DEG
  };
}

/** 줄 점: 고정쇠 → 통 둘레 나선 n 바퀴 → 도르래 위 90° → 닻 줄 끝 */
export function ropePath491(alpha: number, ya: number): THREE.Vector3[] {
  const n = 5 + (A0 - alpha) / 360;
  const y0 = K491.ROPE_Y0;
  const ye = y0 - K491.PITCH * n;
  const pts: THREE.Vector3[] = [];
  const N = 216;
  for (let k = 0; k <= N; k++) {
    const a = -360 * n * (1 - k / N) * DEG;
    const y = y0 + ((ye - y0) * k) / N;
    pts.push(new THREE.Vector3(K491.X + K491.ROPE_R * Math.sin(a), y, K491.Z + K491.ROPE_R * Math.cos(a)));
  }
  pts.push(...arcPoints([0.8, 1.37], 0.13, Math.PI / 2, 0, 0.453));
  pts.push(new THREE.Vector3(0.93, ya, 0.453));
  return pts;
}

// ───────────────────────── 메시 ─────────────────────────

/** 둥근 톱니 고리 — 안 r 0.275, 바깥 r 0.345, 밑 y 0.928, 윗면 = toothH491. 닫힌 고리(곧은 면 포함) */
export function crown491(): THREE.Mesh {
  const RI = 0.275;
  const RO = 0.345;
  const YB = 0.928;
  const pos: number[] = [];
  const pt = (r: number, a: number, y: number): THREE.Vector3 => new THREE.Vector3(r * Math.sin(a * DEG), y, r * Math.cos(a * DEG));
  /** 사각형 하나 — 바깥 방향 힌트에 맞춰 감는 순서를 고른다 */
  const quad = (p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, hint: THREE.Vector3): void => {
    const nrm = new THREE.Vector3().crossVectors(p1.clone().sub(p0), p2.clone().sub(p0));
    const q = nrm.dot(hint) >= 0 ? [p0, p1, p2, p0, p2, p3] : [p0, p2, p1, p0, p3, p2];
    for (const v of q) pos.push(v.x, v.y, v.z);
  };
  const CELLS = 6;
  const step = PITCH_DEG / CELLS;
  for (let k = 0; k < K491.TEETH; k++) {
    const aFace = k * PITCH_DEG;
    // 곧은 면: 골(0.95) → 꼭대기(1.00), 왼쪽(방위각이 작은 쪽)을 봄
    const tx = Math.cos(aFace * DEG);
    const tz = -Math.sin(aFace * DEG);
    quad(pt(RI, aFace, K491.VALLEY), pt(RO, aFace, K491.VALLEY), pt(RO, aFace, PEAK), pt(RI, aFace, PEAK), new THREE.Vector3(-tx, 0, -tz));
    for (let j = 0; j < CELLS; j++) {
      const a0 = aFace + j * step;
      const a1 = a0 + step;
      const h0 = PEAK - (K491.TOOTH_H * j) / CELLS;
      const h1 = PEAK - (K491.TOOTH_H * (j + 1)) / CELLS;
      const am = ((a0 + a1) / 2) * DEG;
      const out = new THREE.Vector3(Math.sin(am), 0, Math.cos(am));
      quad(pt(RI, a0, h0), pt(RO, a0, h0), pt(RO, a1, h1), pt(RI, a1, h1), new THREE.Vector3(0, 1, 0)); // 윗면
      quad(pt(RO, a0, YB), pt(RO, a1, YB), pt(RO, a1, h1), pt(RO, a0, h0), out); // 바깥벽
      quad(pt(RI, a0, YB), pt(RI, a1, YB), pt(RI, a1, h1), pt(RI, a0, h0), out.clone().negate()); // 안벽
      quad(pt(RI, a0, YB), pt(RO, a0, YB), pt(RO, a1, YB), pt(RI, a1, YB), new THREE.Vector3(0, -1, 0)); // 밑면
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const mat = paint(0xc9ced6);
  mat.flatShading = true;
  const m = mesh(geo, mat);
  m.name = 'ratchetRing';
  m.position.set(K491.X, 0, K491.Z);
  return m;
}

/** 걸쇠 바깥선: 눈 고리(r 0.035) ∪ 다각형 ∪ 코 원(r 0.012) 를 하나로, 눈 구멍 r 0.0145 */
function pawlShape(): THREE.Shape {
  const RE = 0.035;
  const slope = (0.012 - 0.0263) / (0.165 - 0.018); // 윗 모서리 기울기(음수)
  const line = (x: number): number => 0.0263 + slope * (x - 0.018);
  // 오른쪽에서 왼쪽으로 훑어 윗 모서리선이 눈 고리에 처음 들어가는 x
  let xi = 0.165;
  for (let x = 0.165; x > -0.03; x -= 0.0005) {
    if (x * x + line(x) * line(x) <= RE * RE) {
      xi = x;
      break;
    }
  }
  const ai = Math.atan2(line(xi), xi); // 윗 교점 각
  const s = new THREE.Shape();
  s.moveTo(xi, -line(xi));
  s.lineTo(0.165, -0.012);
  s.absarc(0.165, 0, 0.012, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(xi, line(xi));
  s.absarc(0, 0, RE, ai, 2 * Math.PI - ai, false);
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.0145, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

/** 빨간 걸쇠 그룹(name 'pawl') — 원점 = 걸쇠 핀 자리, 로컬 +x 가 걸쇠 방향. 위치·회전은 모델이 준다 */
export function pawl491(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pawl';
  const body = mesh(extrude(pawlShape(), 0.024, 0, 24), paint(0xd8261c));
  body.name = 'pawlBody';
  g.add(body);
  return g;
}

/** 닻 그룹(name 'anchor') — 원점 = 줄 끝. 매듭은 줄 색, 쇠 부분은 짙은 남색 한 메시 */
export function anchor491(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'anchor';
  const knotMat = paint(0xeadcb0);
  const knot = mesh(new THREE.SphereGeometry(0.026, 20, 14), knotMat);
  knot.name = 'anchorKnot';
  const parts: THREE.BufferGeometry[] = [];
  const ring = new THREE.TorusGeometry(0.03, 0.009, 10, 28);
  ring.translate(0, -0.035, 0);
  parts.push(ring);
  const shank = new THREE.BoxGeometry(0.036, 0.365, 0.032); // z 만 ±0.016 — 팔 호(±0.018)와 앞뒤 면이 같은 자리에 겹치지 않게
  shank.translate(0, (-0.42 - 0.055) / 2, 0);
  parts.push(shank);
  const bar = new THREE.CylinderGeometry(0.012, 0.012, 0.2, 14);
  bar.rotateX(Math.PI / 2);
  bar.translate(0, -0.095, 0);
  parts.push(bar);
  const arm = extrude(annularSector(0.142, 0.178, 200 * DEG, 340 * DEG), 0.036, 0, 24);
  arm.translate(0, -0.26, 0);
  parts.push(arm);
  for (const sx of [-1, 1]) {
    const tri = extrude(
      shapeFrom([
        [sx * 0.13, -0.335],
        [sx * 0.2, -0.335],
        [sx * 0.165, -0.25]
      ]),
      0.05,
      0,
      1
    );
    parts.push(tri);
  }
  const iron = mesh(merge(parts), paint(0x26323d));
  iron.name = 'anchorIron';
  g.add(knot, iron);
  markAnchor(g);
  return g;
}

/** 도르래 그룹(name 'sheave') — 청동 홈 바퀴, 축 z. 위치는 모델이 준다 */
export function sheave491(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'sheave';
  const geo = lathe(
    [
      [0.02, -0.035],
      [0.15, -0.035],
      [0.15, -0.028],
      [0.112, -0.019],
      [0.112, 0.019],
      [0.15, 0.028],
      [0.15, 0.035],
      [0.02, 0.035],
      [0.02, -0.035]
    ],
    72
  );
  geo.rotateX(Math.PI / 2);
  const wheel = mesh(geo, brass());
  wheel.name = 'sheaveWheel';
  g.add(wheel);
  const mark = new THREE.BoxGeometry(0.06, 0.016, 0.006);
  mark.translate(0.07, 0, 0.0365);
  const markMesh = mesh(mark, paint(0xf2b619));
  markMesh.name = 'sheaveMark';
  g.add(markMesh);
  setMM(g, { kind: 'wheel', axis: 'z', r: 0.15, width: 0.07, span: [-0.035, 0.035], rim: 'groove', bottom: 0.112, outer: 0.15 });
  return g;
}
