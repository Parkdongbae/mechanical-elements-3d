// 469 온도 차 회전 장치 키트 — 축·점 상수, 나선 날, 자세 행렬, 결정적 동작 상태
// 설계표 docs/mm507-sheets/469.md
import * as THREE from 'three';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const frac = (x: number): number => x - Math.floor(x);
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

const aB = 36 * DEG;
const EB = new THREE.Vector3(Math.cos(aB), -Math.sin(aB), 0);
const EA = new THREE.Vector3(Math.sin(aB), Math.cos(aB), 0);
const NA = new THREE.Vector3(-EA.y, EA.x, 0);
const W = new THREE.Vector3(0.8, 1.4, 0.45);
const J = W.clone().addScaledVector(EB, -1.12);

/** 공기 관 중심선(반지름 0.18 의 4 분 원호 셋) — 조밀한 점 목록 */
function tubeCenterline(): THREE.Vector3[] {
  const R = 0.18;
  const z = 0.45;
  const corners: [number, number][] = [
    [-1.465, 1.2],
    [-1.465, 2.62],
    [1.48, 2.62],
    [1.48, 0.8],
    [1.03, 0.8],
  ];
  const out: THREE.Vector3[] = [];
  const seg = (a: [number, number], b: [number, number]): void => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(L / 0.05));
    for (let i = 0; i < n; i++) out.push(new THREE.Vector3(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, z));
  };
  let cur: [number, number] = corners[0]!;
  for (let k = 1; k < corners.length; k++) {
    const c = corners[k]!;
    const nx = corners[k + 1];
    if (nx === undefined) {
      seg(cur, c);
      break;
    }
    const d0: [number, number] = [c[0] - cur[0], c[1] - cur[1]];
    const l0 = Math.hypot(d0[0], d0[1]);
    d0[0] /= l0;
    d0[1] /= l0;
    const d1: [number, number] = [nx[0] - c[0], nx[1] - c[1]];
    const l1 = Math.hypot(d1[0], d1[1]);
    d1[0] /= l1;
    d1[1] /= l1;
    const p0: [number, number] = [c[0] - d0[0] * R, c[1] - d0[1] * R];
    const p1: [number, number] = [c[0] + d1[0] * R, c[1] + d1[1] * R];
    seg(cur, p0);
    // 원호 중심 = p0 + d1 * R
    const cx = p0[0] + d1[0] * R;
    const cy = p0[1] + d1[1] * R;
    const a0 = Math.atan2(p0[1] - cy, p0[0] - cx);
    let da = Math.atan2(p1[1] - cy, p1[0] - cx) - a0;
    while (da > Math.PI) da -= TAU;
    while (da < -Math.PI) da += TAU;
    const N = 18;
    for (let i = 0; i < N; i++) {
      const a = a0 + (da * i) / N;
      out.push(new THREE.Vector3(cx + Math.cos(a) * R, cy + Math.sin(a) * R, z));
    }
    cur = p1;
  }
  out.push(new THREE.Vector3(1.03, 0.8, z));
  return out;
}

const TUBE: THREE.Vector3[] = tubeCenterline();

export const K469 = {
  W,
  J,
  EA,
  EB,
  NA,
  OMW: -0.8,
  OMS: 1.2,
  PITCH: 0.22,
  TUBE,
} as const;

/** 로컬 Z → z, 로컬 X → x 인 자세 */
export function frame469(z: THREE.Vector3, x: THREE.Vector3): THREE.Quaternion {
  const zz = z.clone().normalize();
  const xx = x.clone().normalize();
  const yy = new THREE.Vector3().crossVectors(zz, xx).normalize();
  const m = new THREE.Matrix4().makeBasis(xx, yy, zz);
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

/**
 * 로컬 Z 둘레의 오른나사 날. 점 (r·cos φ, r·sin φ, h), h = z1 + pitch·φ/(2π), φ ≤ 0 로 z0 까지 내려간다.
 * 위·아래 면, 바깥·안쪽 테, 양 끝 막음. z1 높이에서 각 0°(로컬 X).
 */
export function helicoid469(rIn: number, rOut: number, pitch: number, z0: number, z1: number, thick: number): THREE.BufferGeometry {
  const phiEnd = (TAU * (z0 - z1)) / pitch; // ≤ 0
  const n = Math.max(8, Math.ceil((Math.abs(phiEnd) / TAU) * 64));
  const ht = thick / 2;
  // 단면 네 모서리: 0 안 위, 1 바깥 위, 2 바깥 아래, 3 안 아래
  const corner = (i: number, c: number): [number, number, number] => {
    const phi = (phiEnd * i) / n; // 0 → phiEnd
    const h = z1 + (pitch * phi) / TAU;
    const r = c === 0 || c === 3 ? rIn : rOut;
    const dh = c <= 1 ? ht : -ht;
    return [r * Math.cos(phi), r * Math.sin(phi), h + dh];
  };
  const pos: number[] = [];
  const idx: number[] = [];
  const addStrip = (ca: number, cb: number): void => {
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      pos.push(...corner(i, ca), ...corner(i, cb));
    }
    for (let i = 0; i < n; i++) {
      const a = base + i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  };
  addStrip(0, 1); // 위 면
  addStrip(1, 2); // 바깥 테
  addStrip(2, 3); // 아래 면
  addStrip(3, 0); // 안쪽 테
  // 양 끝 막음
  for (const i of [0, n]) {
    const base = pos.length / 3;
    for (let c = 0; c < 4; c++) pos.push(...corner(i, c));
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export interface Pocket469 {
  s: number;
  visible: boolean;
}
export interface Dot469 {
  x: number;
  y: number;
  z: number;
  warm: boolean;
  size: number;
}
export interface Out469 {
  x: number;
  y: number;
  z: number;
  size: number;
}
export interface State469 {
  wheel: number;
  shaft: number;
  pockets: Pocket469[];
  dots: Dot469[];
  bucket: { e: number; c: number }[];
  out: Out469[];
}

// 공기 입자 길: 아래 시작 점 셋 + 관 중심선 + 상자 속 두 점
const ROUTE: THREE.Vector3[] = [
  new THREE.Vector3(-1.2, 0.8, 0.45),
  new THREE.Vector3(-1.3, 0.95, 0.45),
  new THREE.Vector3(-1.465, 1.15, 0.45),
  ...TUBE,
  new THREE.Vector3(0.85, 0.87, 0.12),
  new THREE.Vector3(0.72, 1.0, 0.02),
];
const ROUTE_CUM: number[] = [0];
for (let i = 1; i < ROUTE.length; i++) ROUTE_CUM.push(ROUTE_CUM[i - 1]! + ROUTE[i]!.distanceTo(ROUTE[i - 1]!));
const LP = ROUTE_CUM[ROUTE_CUM.length - 1]!;
// 오른쪽으로 내려오다 y < 1.58 이 되는 길이
let sWarm = LP;
{
  let pastTop = false;
  for (let i = 0; i < ROUTE.length; i++) {
    const p = ROUTE[i]!;
    if (p.x > 1.4 && p.y > 2.5) pastTop = true;
    if (pastTop && p.x > 1.4 && p.y < 1.58) {
      sWarm = ROUTE_CUM[i]!;
      break;
    }
  }
}

function routePoint(s: number): THREE.Vector3 {
  let lo = 0;
  let hi = ROUTE_CUM.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ROUTE_CUM[mid]! <= s) lo = mid;
    else hi = mid;
  }
  const a = ROUTE[lo]!;
  const b = ROUTE[hi]!;
  const seg = ROUTE_CUM[hi]! - ROUTE_CUM[lo]!;
  const u = seg > 1e-9 ? (s - ROUTE_CUM[lo]!) / seg : 0;
  return a.clone().lerp(b, u);
}

export function state469(t: number): State469 {
  const wheel = K469.OMW * t;
  const shaft = K469.OMS * t;
  // 나사 속 공기 주머니
  const pockets: Pocket469[] = [];
  for (let j = 0; j < 6; j++) {
    const s = 0.5 + mod((j + 0.5) * 0.22 + (0.22 * 1.2 * t) / TAU, 1.32);
    pockets.push({ s, visible: s > 0.56 && s < 1.6 });
  }
  // 관 속 공기 입자
  const dots: Dot469[] = [];
  for (let i = 0; i < 48; i++) {
    const s = frac(i / 48 + (0.45 * t) / LP) * LP;
    const p = routePoint(s);
    const warm = s > sWarm;
    const size = warm ? 1 + 0.35 * ((s - sWarm) / Math.max(1e-6, LP - sWarm)) : 1;
    dots.push({ x: p.x, y: p.y, z: p.z, warm, size });
  }
  // 바퀴 주머니 공기
  const bucket: { e: number; c: number }[] = [];
  for (let k = 0; k < 12; k++) {
    const al = mod(30 * k - ((0.8 * t) * 180) / Math.PI, 360);
    let e = 0;
    if (al >= 250) e = 0;
    else if (al >= 225) e = (250 - al) / 25;
    else if (al >= 140) e = 1;
    else if (al >= 128) e = (al - 128) / 12;
    else e = 0;
    const c = 0.6 + 0.4 * clamp((225 - al) / 85, 0, 1);
    bucket.push({ e, c });
  }
  // 나간 공기
  const out: Out469[] = [];
  for (let j = 0; j < 4; j++) {
    const q = frac(j / 4 + t / 1.2);
    out.push({ x: 0.46 + 0.02 * Math.sin(6 * q + j), y: 1.6 + 0.28 * q, z: 0.05, size: 1 - q });
  }
  return { wheel, shaft, pockets, dots, bucket, out };
}

export { DEG as DEG469 };
