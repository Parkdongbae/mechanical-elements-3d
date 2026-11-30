// 461 진자 물받이 홈통 전용 키트 — 닫힌 식 운동(state461)·네모 홈통(gutter461)·상자/국자(box461)·상자 속 물(boxWater461)·흐름 화살표(flowArrow461)
// 설계표 docs/mm507-sheets/461.md 의 치수·식 그대로. 흔들림 각 θ(t) 하나만 시간표, 나머지는 모두 θ 와 t 의 식.
import * as THREE from 'three';
import { paint, glass, brass } from '../../models/materials';
import { merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { zExt } from './k336';

export const DEG461 = Math.PI / 180;

export const K461 = {
  PIVOT_Y: 1.8,
  AMP: 26 * DEG461,
  PERIOD: 6,
  TILT: 16 * DEG461, // 홈통 기울기(가운데 자세)
  W: 0.9, // 상자 x
  H: 0.35528, // 단 간격
  LEN: 1.6725, // 관 길이(위 둘 제외)
  LEN_TOP: 1.4217,
  TAN32: 0.6249,
  IN_DY: 0.4357, // 앞 관 들어오는 구멍: 위 단 높이 + 0.0804 = 이 단 높이 + 0.4357
  OUT_DY: -0.0253, // 나가는 구멍 y 오프셋
  IN_X: 0.819,
  OUT_X: 0.7887
};

/** k 단 높이(묶음 좌표, 축이 원점) */
export const yk461 = (k: number): number => (k - 3) * K461.H;

/** 흔들림 각 θ(rad, 반시계 +) */
export const theta461 = (t: number): number => K461.AMP * Math.sin((2 * Math.PI * t) / K461.PERIOD);

const T1 = (6 / (2 * Math.PI)) * Math.asin(16 / 26); // θ 가 16° 가 되는 때 0.6330
const DUR = 3 - 2 * T1; // 내리막인 동안 1.7340
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const smooth = (x: number): number => {
  const u = Math.min(1, Math.max(0, x));
  return 3 * u * u - 2 * u * u * u;
};

/** v₊(앞 관으로 흐름: 오른쪽 → 왼쪽), v₋(뒤 관으로: 왼쪽 → 오른쪽) — 0 ~ 1 일 때만 흐름 */
export function vp461(t: number): number {
  return (mod(t, 6) - T1) / DUR;
}
export function vm461(t: number): number {
  return (mod(t, 6) - 3 - T1) / DUR;
}

/** 오른쪽 여섯(국자 포함) 물 몫 */
export function fR461(t: number): number {
  const tc = mod(t, 6);
  if (tc < 3) return 1 - smooth(vp461(t) / 0.6);
  return smooth((vm461(t) - 0.4) / 0.6);
}
export const fL461 = (t: number): number => fR461(t + 3);

export interface State461 {
  theta: number;
  vp: number;
  vm: number;
  fR: number;
  fL: number;
  /** 덮개 각(rad, 0 이상) */
  phiR: number;
  phiL: number;
}

export function state461(t: number): State461 {
  const th = theta461(t);
  const deg = th / DEG461;
  const phiR = Math.min(40, 4 * Math.max(0, -deg - 16)) * DEG461;
  const phiL = Math.min(40, 4 * Math.max(0, deg - 16)) * DEG461;
  return { theta: th, vp: vp461(t), vm: vm461(t), fR: fR461(t), fL: fL461(t), phiR, phiL };
}

// ───────────── 네모 홈통 ─────────────

const TUBE_H = 0.045; // 바깥 반높이
const TUBE_IN = 0.035; // 안 반높이

/**
 * 네모 홈통 한 가닥(관 좌표: x 길이, 위 v, 깊이 z). 바닥·지붕·뒤판은 불투명 한 메시(name), 앞은 유리.
 * front = true 면 앞 관(z 0.09 ~ 0.19), 아니면 뒤 관(z −0.04 ~ 0.06).
 * cutIn: 어느 쪽 끝을 상자 벽에 맞춰 비스듬히 자르는가('L' = x 0 끝, 'R' = x len 끝, 'none' = 양 끝 수직).
 */
export function gutter461(front: boolean, len: number, cutIn: 'L' | 'R' | 'none', name: string, color: number): THREE.Group {
  const g = new THREE.Group();
  const z0 = front ? 0.09 : -0.04;
  const z1 = z0 + 0.1;
  const xl = (v: number): number => (cutIn === 'L' ? -K461.TAN32 * v : 0);
  const xr = (v: number): number => (cutIn === 'R' ? len + K461.TAN32 * v : len);
  const band = (va: number, vb: number, za: number, zb: number): THREE.BufferGeometry =>
    zExt(
      shapeFrom([
        [xl(va), va],
        [xr(va), va],
        [xr(vb), vb],
        [xl(vb), vb]
      ] as V2[]),
      za,
      zb
    );
  const body = mesh(
    merge([
      band(-TUBE_H, -TUBE_IN, z0, z1),
      band(TUBE_IN, TUBE_H, z0, z1),
      band(-TUBE_IN, TUBE_IN, z0, z0 + 0.01)
    ]),
    paint(color)
  );
  body.name = name;
  const clear = glass(0xcfe8ff, 0.05); // 반사막을 꺼 속의 물 점이 뿌옇지 않게
  clear.clearcoat = 0;
  clear.roughness = 0.9;
  const front_ = mesh(band(-TUBE_IN, TUBE_IN, z1 - 0.01, z1), clear);
  front_.castShadow = false;
  g.add(body, front_);
  return g;
}

/** 열린 끝 테(황동) — 위 띠·아래 띠, 관 z 범위에서 앞뒤로 0.004 씩 더 나옴 */
export function openRim461(front: boolean, x0: number, x1: number, name: string): THREE.Mesh {
  const z0 = (front ? 0.09 : -0.04) - 0.004;
  const z1 = (front ? 0.19 : 0.06) + 0.004;
  const bx = (va: number, vb: number): THREE.BufferGeometry => {
    const gg = new THREE.BoxGeometry(x1 - x0, vb - va, z1 - z0);
    gg.translate((x0 + x1) / 2, (va + vb) / 2, (z0 + z1) / 2);
    return gg;
  };
  const m = mesh(merge([bx(0.044, 0.054), bx(-0.054, -0.044)]), brass());
  m.name = name;
  return m;
}

// ───────────── 상자 · 국자 ─────────────

function boxG(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, s: 1 | -1): THREE.BufferGeometry {
  const a = s > 0 ? x0 : -x1;
  const b = s > 0 ? x1 : -x0;
  const g = new THREE.BoxGeometry(b - a, y1 - y0, z1 - z0);
  g.translate((a + b) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 상자 안 공간(상자 좌표) — 오른쪽 x' −0.09 ~ 0.11, 왼쪽은 부호 바꿈 */
export const boxInner461 = (side: 1 | -1): { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number } => ({
  x0: side > 0 ? -0.09 : -0.11,
  x1: side > 0 ? 0.11 : 0.09,
  y0: -0.09,
  y1: 0.1,
  z0: -0.03,
  z1: 0.18
});

/**
 * 상자(scoop = false) 또는 국자(scoop = true)의 벽과 앞유리 지오메트리(상자 좌표). side = +1 오른쪽, −1 왼쪽.
 * 안쪽 벽(관이 붙는 쪽)은 두 층: 오른쪽은 나가는 층 = 앞, 들어오는 층 = 뒤. 왼쪽은 반대. 겹치는 면이 없게 조각을 나눠 쌓는다.
 */
export function box461(side: 1 | -1, scoop: boolean): { shell: THREE.BufferGeometry; glass: THREE.BufferGeometry } {
  const s = side;
  const parts: THREE.BufferGeometry[] = [
    boxG(-0.102, 0.122, -0.102, -0.09, -0.03, 0.18, s), // 바닥
    boxG(0.11, 0.122, -0.09, 0.1, -0.03, 0.18, s), // 바깥 벽
    boxG(-0.102, 0.122, -0.102, 0.112, -0.044, -0.03, s) // 뒤판
  ];
  if (!scoop) parts.push(boxG(-0.102, 0.122, 0.1, 0.112, -0.03, 0.18, s)); // 지붕
  const outZ: [number, number] = s > 0 ? [0.075, 0.18] : [-0.03, 0.075];
  const inZ: [number, number] = s > 0 ? [-0.03, 0.075] : [0.075, 0.18];
  parts.push(boxG(-0.102, -0.09, -0.02, 0.1, outZ[0], outZ[1], s)); // 나가는 층: 아래 −0.09 ~ −0.02 가 구멍
  parts.push(boxG(-0.102, -0.09, -0.09, scoop ? 0.1 : 0.0137, inZ[0], inZ[1], s)); // 들어오는 층: 위 0.0137 ~ 0.10 이 구멍(국자는 막음)
  return { shell: merge(parts), glass: boxG(-0.102, 0.122, -0.102, 0.112, 0.18, 0.194, s) };
}

/** 덮개 밸브: 판(상자 좌표 핀 원점 기준) + 핀. 판 z 는 들어오는 층 */
export function flapGeo461(side: 1 | -1): { plate: THREE.BufferGeometry; pin: THREE.BufferGeometry } {
  const z0 = side > 0 ? -0.028 : 0.094;
  const z1 = side > 0 ? 0.056 : 0.178;
  const plate = boxG(-0.005, 0.003, -0.088, 0, z0, z1, side);
  const pin = new THREE.CylinderGeometry(0.005, 0.005, 0.214, 16);
  pin.rotateX(Math.PI / 2);
  pin.translate(0, 0, 0.075);
  return { plate, pin };
}

// ───────────── 상자 속 물 ─────────────

type P2 = [number, number];

function clipHalf(poly: P2[], nx: number, ny: number, m: number): P2[] {
  const out: P2[] = [];
  const f = (p: P2): number => nx * p[0] + ny * p[1] - m;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const fa = f(a);
    const fb = f(b);
    if (fa <= 0) out.push(a);
    if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) {
      const u = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
    }
  }
  return out;
}

export function polyArea461(p: P2[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length]!;
    a += p[i]![0] * q[1] - q[0] * p[i]![1];
  }
  return Math.abs(a) / 2;
}

/**
 * 안 네모(상자 좌표)를 반평면 x'·sin β + y'·cos β ≤ m 으로 자른 다각형 — 넓이가 area 가 되게 이분법 50 번.
 * β = 상자의 세계 각. 물 면은 늘 수평. 넓이가 거의 0 이면 null.
 */
export function boxWater461(side: 1 | -1, beta: number, area: number): P2[] | null {
  if (area < 1e-5) return null;
  const b = boxInner461(side);
  const rect: P2[] = [
    [b.x0, b.y0],
    [b.x1, b.y0],
    [b.x1, b.y1],
    [b.x0, b.y1]
  ];
  const nx = Math.sin(beta);
  const ny = Math.cos(beta);
  let lo = -0.2;
  let hi = 0.2;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (polyArea461(clipHalf(rect, nx, ny, m)) < area) lo = m;
    else hi = m;
  }
  const poly = clipHalf(rect, nx, ny, (lo + hi) / 2);
  return poly.length >= 3 ? poly : null;
}

const PRISM_MAX = 8; // 다각형 꼭짓점 상한

/** 갱신용 다각 기둥 지오메트리(꼭짓점 상한 고정, drawRange 로 줄임) */
export function prismGeo461(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const cap = (2 * (PRISM_MAX - 2) + 2 * PRISM_MAX) * 3;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
  g.setDrawRange(0, 0);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0.075), 0.3);
  return g;
}

/** 볼록 다각형(반시계)을 z0 ~ z1 기둥으로 채운다 */
export function fillPrism461(g: THREE.BufferGeometry, poly: P2[], z0: number, z1: number): void {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  let n = 0;
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number): void => {
    pos.setXYZ(n, x, y, z);
    nor.setXYZ(n, nx, ny, nz);
    n++;
  };
  const m = poly.length;
  for (let i = 1; i < m - 1; i++) {
    // 위 뚜껑(+z)
    push(poly[0]![0], poly[0]![1], z1, 0, 0, 1);
    push(poly[i]![0], poly[i]![1], z1, 0, 0, 1);
    push(poly[i + 1]![0], poly[i + 1]![1], z1, 0, 0, 1);
    // 아래 뚜껑(−z)
    push(poly[0]![0], poly[0]![1], z0, 0, 0, -1);
    push(poly[i + 1]![0], poly[i + 1]![1], z0, 0, 0, -1);
    push(poly[i]![0], poly[i]![1], z0, 0, 0, -1);
  }
  for (let i = 0; i < m; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % m]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const L = Math.hypot(dx, dy) || 1;
    const nx = dy / L;
    const ny = -dx / L;
    push(a[0], a[1], z0, nx, ny, 0);
    push(b[0], b[1], z0, nx, ny, 0);
    push(b[0], b[1], z1, nx, ny, 0);
    push(a[0], a[1], z0, nx, ny, 0);
    push(b[0], b[1], z1, nx, ny, 0);
    push(a[0], a[1], z1, nx, ny, 0);
  }
  g.setDrawRange(0, n);
  pos.needsUpdate = true;
  nor.needsUpdate = true;
}

// ───────────── 흐름 화살표 ─────────────

export function flowArrow461(points: THREE.Vector3[], color: number): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0 });
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.015, 8, false), mat));
  const end = curve.getPoint(1);
  const tan = curve.getTangent(1).normalize();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 16), mat);
  cone.position.copy(end).addScaledVector(tan, -0.02);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  g.add(cone);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  g.userData.mm = { kind: 'arrow' };
  return g;
}
