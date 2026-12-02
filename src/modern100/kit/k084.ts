// 084 소화기 — 시각만의 닫힌 식(축압식 분말 소화기)·약제·압력·점의 길. 설계표 docs/modern100-sheets/084.md.
// S 는 완만한 계단, I 는 S 의 적분, J(u) = 0.4·I(u/.4) + max(0, u−.4). 모든 값은 시각 t 하나로 정한다.

export const T = 15;
export const DEG = Math.PI / 180;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
const cl = (x: number): number => Math.max(0, Math.min(1, x));
/** 0→1 완만한 계단 */
export const S = (x: number): number => {
  const u = cl(x);
  return u * u * (3 - 2 * u);
};
/** S 의 적분 */
export const I = (x: number): number => {
  const u = cl(x);
  return u * u * u - (u * u * u * u) / 2;
};
/** 흐른 시간 J(u) = 0.4·I(u/.4) + max(0, u−.4) */
const J = (u: number): number => 0.4 * I(u / 0.4) + Math.max(0, u - 0.4);

export interface Drive {
  /** 한 주기 안의 시각 */
  c: number;
  /** 열린 정도 0~1 */
  w: number;
  /** 막대·마개가 아래로 간 거리 = .07w */
  d: number;
  /** 위 손잡이의 각(+반시계). 막대 윗면과 늘 닿게 하는 각 */
  phi: number;
  /** 흐른 시간(끝에 4.8) */
  W: number;
  /** 흐른 거리 = .70W (한 주기에 3.36 = 24칸) */
  q: number;
  /** 새것으로 바뀌는 정도 */
  r: number;
  /** 쓴 정도 */
  B: number;
  /** 가루의 높이(통 바닥 .26 에 더할 값) */
  a: number;
  /** 기체의 높이 */
  g: number;
  /** 진공을 0으로 잰 압력 모형값 */
  P: number;
  /** 압력계 비(처음 1) */
  G: number;
  /** 노즐 각(음수가 아래로) */
  A: number;
  /** 0단계 좌우 각 */
  Y: number;
  /** 안전핀이 앞으로 나간 거리 */
  pz: number;
  /** 안전핀 크기(0 = 숨김) */
  pinS: number;
  /** 불의 크기 */
  F: number;
}

export function newDrive(): Drive {
  return { c: 0, w: 0, d: 0, phi: 0, W: 0, q: 0, r: 0, B: 0, a: 1.1, g: 0.44, P: 9, G: 1, A: -80 * DEG, Y: 0, pz: 0, pinS: 1, F: 1 };
}

/** 시각 t(초)의 자세. sway 는 0단계의 좌우 흔들기(1·2단계는 false) */
export function drive(t: number, out: Drive, sway: boolean): Drive {
  const c = mod(t, T);
  const w = S((c - 4) / 0.4) - S((c - 6.4) / 0.4) + S((c - 7.4) / 0.4) - S((c - 9.8) / 0.4);
  const d = 0.07 * w;
  const phi = Math.acos(0.1 / Math.sqrt((0.1 + d) ** 2 + 0.24 ** 2)) - Math.atan2(0.24, 0.1 + d);
  const W = J(c - 4) - J(c - 6.4) + J(c - 7.4) - J(c - 9.8);
  const r = S((c - 12) / 2);
  const B = (W / 4.8) * (1 - r);
  const a = 1.1 - 0.5 * B;
  const g = 1.54 - a;
  const P = (9 * 0.44) / g;
  const G = (P - 1) / 8;
  out.c = c;
  out.w = w;
  out.d = d;
  out.phi = phi;
  out.W = W;
  out.q = 0.7 * W;
  out.r = r;
  out.B = B;
  out.a = a;
  out.g = g;
  out.P = P;
  out.G = G;
  out.A = -80 * DEG + 44 * DEG * (S((c - 2.6) / 0.8) - S((c - 12) / 0.8));
  out.Y = sway ? 12 * DEG * w * Math.sin((2 * Math.PI * (c - 4)) / 1.2) : 0;
  out.pz = 0.6 * (S((c - 1) / 0.8) - S((c - 13.9) / 0.7));
  out.pinS = 1 - S((c - 1.9) / 0.4) + S((c - 13.4) / 0.4);
  out.F = 1 - W / 4.8 + S((c - 12.6) / 1.2);
  return out;
}

/** 손잡이의 각 φ(d) — drive 의 식과 같다(막대 윗면과 늘 닿는 각) */
export function phiOfD(d: number): number {
  return Math.acos(0.1 / Math.sqrt((0.1 + d) ** 2 + 0.24 ** 2)) - Math.atan2(0.24, 0.1 + d);
}

/**
 * 조작(수동)일 때 약제·압력·불을 정한다. drive 와 같은 식이다.
 * w: 열린 정도, W: 쓴 양(0~4.8), r: 새것으로 바뀐 정도, sw: 바꾸는 장면의 시각(바꾸지 않을 때 0)
 */
export function usedState(out: Drive, w: number, W: number, r: number, sw: number): void {
  const d = 0.07 * w;
  const B = (W / 4.8) * (1 - r);
  const a = 1.1 - 0.5 * B;
  const g = 1.54 - a;
  const P = (9 * 0.44) / g;
  out.w = w;
  out.d = d;
  out.phi = phiOfD(d);
  out.W = W;
  out.r = r;
  out.B = B;
  out.a = a;
  out.g = g;
  out.P = P;
  out.G = (P - 1) / 8;
  out.F = 1 - (W / 4.8) * (1 - S((sw - 0.6) / 1.2));
}

// ───────────── 점의 길(ext 로컬 x,y 와 z). z: 약제 .03 → 속 관 0 → 밸브 방 .03 → 막대 옆 .07 → 나가는 관·노즐 0 ─────────────
export type P3 = [number, number, number];

/** 오른쪽 처음 길 upR — 밸브가 내려간 d 만큼 두 점이 함께 내려가므로 길이는 늘 같다 */
export function upRPoints(d: number): P3[] {
  const yv = 2.3 - d / 2;
  return [
    [0.38, 0.46, 0.03],
    [0.3, 0.33, 0.03],
    [0.12, 0.31, 0.03],
    [0, 0.34, 0],
    [0, 1.95, 0],
    [0.2, 2.07, 0.03],
    [0.2, yv, 0.03],
    [0.07, yv, 0.07],
    [0.07, 2.45, 0.07]
  ];
}

/** tail: (.07,2.45) → (.50,2.45) → r .30 호 → (.80,2.15) → (.80,1.75) → r .25 호 → (1.05,1.50). 90° 호마다 12칸 */
export function tailPoints(): P3[] {
  const pts: P3[] = [];
  const push = (x: number, y: number, z = 0): void => {
    pts.push([x, y, z]);
  };
  push(0.07, 2.45, 0.07);
  push(0.5, 2.45, 0);
  for (let i = 1; i <= 12; i++) {
    const ang = (Math.PI / 2) * (1 - i / 12);
    push(0.5 + 0.3 * Math.cos(ang), 2.15 + 0.3 * Math.sin(ang));
  }
  push(0.8, 1.75);
  for (let i = 1; i <= 12; i++) {
    const ang = Math.PI + (Math.PI / 2) * (i / 12);
    push(1.05 + 0.25 * Math.cos(ang), 1.75 + 0.25 * Math.sin(ang));
  }
  return pts;
}

/** 꺾은선 길이 */
export function pathLen(pts: P3[]): number {
  let L = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    L += Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]);
  }
  return L;
}

/** 꺾은선 위의 점(처음에서 dist 만큼). out 에 x,y,z */
export function pathAt(pts: P3[], dist: number, out: P3): void {
  let rest = Math.max(0, dist);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (rest <= L || i === pts.length - 2) {
      const u = L > 0 ? Math.min(1, rest / L) : 0;
      out[0] = a[0] + (b[0] - a[0]) * u;
      out[1] = a[1] + (b[1] - a[1]) * u;
      out[2] = a[2] + (b[2] - a[2]) * u;
      return;
    }
    rest -= L;
  }
  const last = pts[pts.length - 1]!;
  out[0] = last[0];
  out[1] = last[1];
  out[2] = last[2];
}
