// 442 물 푸는 항아리 수차 전용 키트 — 항아리 윤곽·부피 계산(jarVolume)·속 물 모양(jarWaterGeometry)·담는 양 V(e) 표
// 설계표 docs/mm507-sheets/442.md 의 치수·식 그대로(「동작」 2·3). 공용 키트는 고치지 않는다.
import * as THREE from 'three';
import { lathe, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;

export const K442 = {
  C: [0, 1.78] as V2, // 바퀴 중심
  NJ: 16, // 항아리 수
  RJ: 1.15, // 항아리 중심 반지름
  ZJ: 0.12, // 항아리 중심 z
  OMEGA_DEG: 24 // θ = 24°·t (반시계 +)
};

/** 항아리 축 방향(입 쪽)과 중심 — 각 α(rad)는 바퀴 묶음 좌표 */
export function jarAxis442(alpha: number): THREE.Vector3 {
  return new THREE.Vector3(-0.5 * Math.sin(alpha), 0.5 * Math.cos(alpha), 0.866025);
}
export function jarCenter442(alpha: number): THREE.Vector3 {
  return new THREE.Vector3(K442.RJ * Math.cos(alpha), K442.RJ * Math.sin(alpha), K442.ZJ);
}

// ───────────── 항아리 바깥·안쪽 윤곽(축 방향 a, 반지름) ─────────────
const OUTER: V2[] = [
  [0, -0.2],
  [0.055, -0.2],
  [0.085, -0.13],
  [0.09, -0.03],
  [0.075, 0.07],
  [0.045, 0.14],
  [0.045, 0.24]
];
const INNER: V2[] = [
  [0.037, 0.24],
  [0.037, 0.14],
  [0.067, 0.07],
  [0.082, -0.03],
  [0.077, -0.13],
  [0.0525, -0.19],
  [0, -0.19]
];

/** 항아리 겉 + 안쪽을 이은 하나의 lathe. 축은 +y(바닥 −, 입 +), 입(0.24)은 열려 있다 */
export function jarGeometry442(segs = 32): THREE.BufferGeometry {
  return lathe([...OUTER, ...INNER].map(([r, a]) => [r, a] as V2), segs);
}

// ───────────── 속 부피 ─────────────
const NS = 44;
const A0 = -0.19;
const A1 = 0.24;
const DW = (A1 - A0) / NS;
/** (a, 안쪽 반지름) — 선형 보간용 */
const RI: [number, number][] = [
  [-0.19, 0.0525],
  [-0.13, 0.077],
  [-0.03, 0.082],
  [0.07, 0.067],
  [0.14, 0.037],
  [0.24, 0.037]
];
function innerR(a: number): number {
  for (let i = 1; i < RI.length; i++) {
    const p = RI[i - 1]!;
    const q = RI[i]!;
    if (a <= q[0] || i === RI.length - 1) {
      const u = Math.min(1, Math.max(0, (a - p[0]) / (q[0] - p[0])));
      return p[1] + (q[1] - p[1]) * u;
    }
  }
  return 0;
}

/** 원판(반지름 r)에서 위쪽 좌표 d 이하로 물이 찼을 때 젖은 넓이 */
function wetArea(r: number, d: number): number {
  if (d <= -r) return 0;
  if (d >= r) return Math.PI * r * r;
  return r * r * Math.acos(-d / r) + d * Math.sqrt(r * r - d * d);
}

/** 항아리 중심에서 잰 물 높이 level, 입 높이각 phi(rad)일 때 속 물 부피(44칸 합) */
export function jarVolume(level: number, phi: number): number {
  const s = Math.sin(phi);
  const c = Math.cos(phi);
  let vol = 0;
  for (let i = 0; i < NS; i++) {
    const a = A0 + DW * (i + 0.5);
    const r = innerR(a);
    vol += wetArea(r, (level - a * s) / c) * DW;
  }
  return vol;
}

/** 속 부피 전체 */
export const JAR_FULL = jarVolume(10, 0);

/** 입 턱의 높이(항아리 중심 기준) */
export const lipLevel442 = (phi: number): number => 0.24 * Math.sin(phi) - 0.037 * Math.cos(phi);

/** 담을 수 있는 양 cap(φ) — 입 턱 아래 부피 ÷ 속 부피 전체 */
export function jarCap442(phi: number): number {
  return jarVolume(lipLevel442(phi), phi) / JAR_FULL;
}

/** 부피 몫 frac 가 되는 물 높이 L — 이분법 40번(턱을 넘으면 L = L_lip) */
export function jarLevelFor442(frac: number, phi: number): number {
  const lip = lipLevel442(phi);
  let lo = -0.3;
  let hi = lip;
  if (jarVolume(hi, phi) / JAR_FULL <= frac) return hi;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (jarVolume(mid, phi) / JAR_FULL < frac) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// ───────────── 항아리 입 높이각과 담는 양 V(e) ─────────────
/** 입 높이각 φ(e) (rad) — e 는 도 */
export const phi442 = (eDeg: number): number => Math.asin(0.5 * Math.cos(eDeg * DEG));

const E_OUT = 297.4; // 입이 강물에서 나옴
const STEP = 0.5;
let TABLE: Float64Array | null = null;
let V_OUT = 0;
function table(): Float64Array {
  if (TABLE) return TABLE;
  const n = Math.round((540 - E_OUT) / STEP) + 2;
  const t = new Float64Array(n);
  let m = Infinity;
  for (let i = 0; i < n; i++) {
    m = Math.min(m, jarCap442(phi442(E_OUT + i * STEP)));
    t[i] = m;
  }
  V_OUT = t[0]!;
  TABLE = t;
  return t;
}

/** V(e) — 속 부피에 대한 몫. e 는 도(아무 값) */
export function vOf442(eDeg: number): number {
  const tb = table();
  const e = ((eDeg % 360) + 360) % 360;
  if (e > 180 && e <= 262) return 0;
  if (e > 262 && e < E_OUT) return (V_OUT * (e - 262)) / (E_OUT - 262);
  const x = (e >= E_OUT ? e - E_OUT : e + 360 - E_OUT) / STEP;
  const i = Math.min(tb.length - 2, Math.floor(x));
  const u = x - i;
  return tb[i]! * (1 - u) + tb[i + 1]! * u;
}

/** dV/de 의 부호만 — 줄어드는 중이면 true (쏟는 중) */
export function pouring442(eDeg: number): boolean {
  return vOf442(eDeg) > 0.005 && vOf442(eDeg + 0.25) - vOf442(eDeg - 0.25) < -1e-6;
}

// ───────────── 속 물 모양 ─────────────
const NK = 24;
const END = 0.0015; // 양 끝을 항아리 안쪽 바닥·입에서 살짝 떼어 같은 면 겹침을 막는다

/**
 * 항아리 속 물 지오메트리. 좌표계: 축 = +y(입 쪽), 원판 안의 "위" = +x.
 * level = 항아리 중심에서 잰 물 높이, phi = 입 높이각. 축 위 높이 = a·sin φ 이므로 원판 안에서 물이 차는 위치 d = (L − a·sin φ)/cos φ.
 * 44칸 × 24점 lathe 점을 min(v, d) 로 누르고(원판 안 코드 위치로 모음) 물 면은 늘 수평. into 를 주면 그 지오메트리를 다시 채운다.
 */
export function jarWaterGeometry(level: number, phi: number, into?: THREE.BufferGeometry): THREE.BufferGeometry {
  const s = Math.sin(phi);
  const c = Math.cos(phi);
  const rings = NS + 1;
  const nv = rings * NK + 2;
  const pos = new Float32Array(nv * 3);
  const put = (idx: number, v: number, a: number, w: number): void => {
    pos[idx * 3] = v;
    pos[idx * 3 + 1] = a;
    pos[idx * 3 + 2] = w;
  };
  const squash = (r: number, d: number, v: number, w: number): [number, number] => {
    if (d <= -r) return [-r, 0];
    if (v > d) {
      const hw = Math.sqrt(Math.max(0, r * r - d * d));
      return [d, Math.max(-hw, Math.min(hw, w))];
    }
    return [v, w];
  };
  for (let i = 0; i < rings; i++) {
    const a = A0 + END + ((A1 - A0 - 2 * END) * i) / NS;
    const r = 0.985 * innerR(a);
    const d = (level - a * s) / c;
    for (let j = 0; j < NK; j++) {
      const ang = (j / NK) * Math.PI * 2;
      const [v, w] = squash(r, d, r * Math.cos(ang), r * Math.sin(ang));
      put(i * NK + j, v, a, w);
    }
  }
  // 양 끝 뚜껑 중심
  const aLo = A0 + END;
  const aHi = A1 - END;
  const [v0, w0] = squash(0.985 * innerR(aLo), (level - aLo * s) / c, 0, 0);
  const [v1, w1] = squash(0.985 * innerR(aHi), (level - aHi * s) / c, 0, 0);
  put(rings * NK, v0, aLo, w0);
  put(rings * NK + 1, v1, aHi, w1);

  let geo = into;
  if (!geo || !geo.getIndex()) {
    const idx: number[] = [];
    for (let i = 0; i < NS; i++) {
      for (let j = 0; j < NK; j++) {
        const p = i * NK + j;
        const q = i * NK + ((j + 1) % NK);
        idx.push(p, q, p + NK, q, q + NK, p + NK);
      }
    }
    for (let j = 0; j < NK; j++) {
      idx.push(rings * NK, ((j + 1) % NK), j);
      const b = NS * NK;
      idx.push(rings * NK + 1, b + j, b + ((j + 1) % NK));
    }
    geo = geo ?? new THREE.BufferGeometry();
    geo.setIndex(idx);
  }
  const old = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (old && old.count === nv) {
    (old.array as Float32Array).set(pos);
    old.needsUpdate = true;
  } else {
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}
