// 499 부르동 압력계 전용 키트 — 상수 K499, 관 다각형, 결정적 상태 state499(t), 유체 점 dots499
// 설계표 docs/mm507-sheets/499.md 「해석」「구동」「동작」 그대로. 모두 시간 t(압력 Q) 만의 함수.
import { involuteOutline } from '../../models/parts/gears';
import type { V2 } from '../../models/parts/geom';

export type P3 = [number, number, number];

const DEG = Math.PI / 180;

export const K499 = {
  O: [0, 2.02] as V2, // 통 가운데
  N: [0, 1.36] as V2, // 바늘 축
  S: [0, 1.108] as V2, // 부채꼴 핀
  YC: 2.96, // 관 시작(토막 C) 높이
  R: 0.89, // 압력 0 일 때 관 반지름
  PH0: 161 * DEG,
  LUG: 0.05, // 관 끝에서 끝 핀까지
  B: 0.1, // 부채꼴 가운데 핀 → 위·꼬리 핀
  L1: 0.2782, // 왼쪽 링크
  L2: 0.34112, // 오른쪽 링크
  E1K: 0.02651, // 왼쪽 반의 펴짐 / 압력
  SIG0: -20.8 * DEG, // 압력 0 의 부채꼴 각
  RATIO: 2.5,
  PIN0: 142 * DEG, // 작은 기어·바늘 로컬 각
  PERIOD: 16
} as const;

/** 한쪽 관의 길이(늘 같음) */
export const LH499 = K499.R * K499.PH0;

const s_ = (u: number): number => {
  const x = Math.min(1, Math.max(0, u));
  return x - Math.sin(2 * Math.PI * x) / (2 * Math.PI);
};

/** 압력 Q(0~1, 1 = 10 기압) */
export function q499(t: number): number {
  const tc = ((t % 16) + 16) % 16;
  return 0.256 * s_((tc - 1) / 2.5) + 0.744 * s_((tc - 5) / 3) - 0.5 * s_((tc - 9.5) / 2) - 0.5 * s_((tc - 12.5) / 3);
}

/** 관 끝 핀 자리와 감긴 각 φ'(rad). side +1 오른쪽, −1 왼쪽 */
export function tubeEnd499(e: number, side: 1 | -1): { x: number; y: number; phi: number } {
  const Rp = K499.R * (1 + e);
  const ph = LH499 / Rp;
  const x = Rp * Math.sin(ph) + K499.LUG * Math.cos(ph);
  const y = K499.YC - Rp * (1 - Math.cos(ph)) - K499.LUG * Math.sin(ph);
  return { x: side * x, y, phi: ph };
}

/** 관 가운데 선의 호 길이 s 점(dr = 가운데 선에서 바깥 쪽 거리) */
export function tubePoint499(e: number, side: 1 | -1, s: number, dr = 0): V2 {
  const Rp = K499.R * (1 + e);
  const a = s / Rp;
  const r = Rp + dr;
  return [side * r * Math.sin(a), K499.YC - Rp + r * Math.cos(a)];
}

/** 관(또는 홈) 다각형: 반지름 R'+halfW 로 s = 0~sEnd 를 40 등분(41 점), 되돌아오는 R'−halfW 41 점 */
export function tubeShape499(e: number, side: 1 | -1, halfW: number, sEnd: number): V2[] {
  const pts: V2[] = [];
  const n = 40;
  for (let i = 0; i <= n; i++) pts.push(tubePoint499(e, side, (sEnd * i) / n, halfW));
  for (let i = n; i >= 0; i--) pts.push(tubePoint499(e, side, (sEnd * i) / n, -halfW));
  return pts;
}

/** 부채꼴 몸 윤곽(반시계): 인벌류트 윤곽에서 가운데 각이 48°~132° 인 점 + 아래 몸체 */
export function sector499(): V2[] {
  const out = involuteOutline(30, 0.192, 0.165, Math.PI / 30);
  const ang = (p: V2): number => {
    const a = Math.atan2(p[1], p[0]) / DEG;
    return a < 0 ? a + 360 : a;
  };
  const inRange = (p: V2): boolean => {
    const a = ang(p);
    return a >= 48 && a <= 132;
  };
  // 윤곽은 반시계 — 48°~132° 구간이 시작하는 점부터 차례로 모은다
  let start = 0;
  for (let i = 0; i < out.length; i++) {
    const prev = out[(i + out.length - 1) % out.length]!;
    if (inRange(out[i]!) && !inRange(prev)) {
      start = i;
      break;
    }
  }
  const pts: V2[] = [];
  for (let k = 0; k < out.length; k++) {
    const p = out[(start + k) % out.length]!;
    if (!inRange(p)) break;
    pts.push(p);
  }
  pts.push([-0.11, 0.11], [-0.05, 0.03], [-0.04, -0.02], [-0.025, -0.1]);
  for (const d of [210, 240, 270, 300, 330]) pts.push([0.025 * Math.cos(d * DEG), -0.1 + 0.025 * Math.sin(d * DEG)]);
  pts.push([0.025, -0.1], [0.04, -0.02], [0.05, 0.03], [0.11, 0.11]);
  return pts;
}

export interface State499 {
  Q: number;
  e1: number;
  e2: number;
  sigma: number; // rad (반시계 +)
  E1: V2;
  E2: V2;
  phi1: number;
  phi2: number;
  P1: V2;
  P2: V2;
  psi: number; // 바늘 축 묶음 각(rad)
  pointerDeg: number; // 바늘 세계 각(°)
}

export function state499(t: number): State499 {
  const Q = q499(t);
  const e1 = K499.E1K * Q;
  const en1 = tubeEnd499(e1, -1);
  const [sx, sy] = K499.S;
  const dx = en1.x - sx;
  const dy = en1.y - sy;
  const rho = Math.hypot(dx, dy);
  const B = K499.B;
  const K = (dx * dx + dy * dy + B * B - K499.L1 * K499.L1) / (2 * B);
  const sigma = Math.atan2(-dx, dy) - Math.acos(Math.min(1, Math.max(-1, K / rho)));
  const P1: V2 = [sx - B * Math.sin(sigma), sy + B * Math.cos(sigma)];
  const P2: V2 = [sx + B * Math.sin(sigma), sy - B * Math.cos(sigma)];
  // 오른쪽 반의 펴짐: |E2(e2) − P2| = L2 (이분법)
  let lo = -0.005;
  let hi = 0.06;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    const en = tubeEnd499(mid, 1);
    const d = Math.hypot(en.x - P2[0], en.y - P2[1]);
    if (d < K499.L2) lo = mid;
    else hi = mid;
  }
  const e2 = (lo + hi) / 2;
  const en2 = tubeEnd499(e2, 1);
  const psi = -K499.RATIO * (sigma - K499.SIG0);
  return {
    Q,
    e1,
    e2,
    sigma,
    E1: [en1.x, en1.y],
    E2: [en2.x, en2.y],
    phi1: en1.phi,
    phi2: en2.phi,
    P1,
    P2,
    psi,
    pointerDeg: K499.PIN0 / DEG + psi / DEG
  };
}

// ── 유체 점 ──
const SUPPLY: P3[] = [
  [0, 0.2, -0.05],
  [0, 0.9, -0.05],
  [0, 0.985, -0.17],
  [0.14, 1.1, -0.17],
  [0.1, 2.95, -0.17],
  [0, 2.96, -0.008]
];
const SEG: number[] = [];
let supplyLen = 0;
for (let i = 1; i < SUPPLY.length; i++) {
  const a = SUPPLY[i - 1]!;
  const b = SUPPLY[i]!;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  SEG.push(l);
  supplyLen += l;
}
export const SUPPLY_LEN499 = supplyLen;
export const NDOT499 = 52;
const LT = supplyLen + LH499;

function supplyAt(d: number): P3 {
  let rem = d;
  for (let i = 0; i < SEG.length; i++) {
    const l = SEG[i]!;
    if (rem <= l || i === SEG.length - 1) {
      const a = SUPPLY[i]!;
      const b = SUPPLY[i + 1]!;
      const u = Math.min(1, Math.max(0, rem / l));
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    }
    rem -= l;
  }
  return SUPPLY[0]!;
}

export interface Dot499 {
  pos: P3;
  visible: boolean;
}

/** 길 하나(side −1 왼쪽, +1 오른쪽)의 점 52 개. e = 그쪽 관의 펴짐 */
export function dots499(Q: number, e: number, side: 1 | -1): Dot499[] {
  const out: Dot499[] = [];
  const nq = 26 + 26 * Q;
  for (let n = 0; n < NDOT499; n++) {
    const d = (LT * (n + 0.5)) / nq;
    if (d > LT) {
      out.push({ pos: [0, 0, 0], visible: false });
    } else if (d < LH499) {
      const s = LH499 - d;
      if (s > 2.44) {
        out.push({ pos: [0, 0, 0], visible: false });
      } else {
        const p = tubePoint499(e, side, s);
        out.push({ pos: [p[0], p[1], -0.008], visible: true });
      }
    } else {
      const p = supplyAt(LT - d);
      out.push({ pos: [p[0] + side * 0.012, p[1], p[2]], visible: true });
    }
  }
  return out;
}
