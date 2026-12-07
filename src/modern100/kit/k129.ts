// 129 버스의 밀어 여는 문 — 식(three 없음). 설계표 docs/modern100-sheets/129.md
// 좌표: 위에서 본 평면 x = 버스 길이 방향, z + = 차 바깥. 각은 +x 에서 +z 쪽으로 잰다. 도는 그룹은 rotation.y = −θ.
export const DEG = Math.PI / 180;
export type V2 = [number, number];
export type V3 = [number, number, number];

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** 부드러운 걸음 S(x) = x²(3 − 2x) */
export const S = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};

/** S 의 거꾸로(0~1 → 0~1) */
export function invS(s: number): number {
  let lo = 0;
  let hi = 1;
  const v = clamp(s, 0, 1);
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (S(m) < v) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

// ───────────── 구동(시각만의 식, T = 10 초) ─────────────
export const PERIOD = 10;

/** 자동 열린 정도 s(0 닫힘 → 1 다 열림) */
export function sAuto(t: number): number {
  const u = ((t % PERIOD) + PERIOD) % PERIOD;
  if (u < 1) return 0;
  if (u < 3.5) return S((u - 1) / 2.5);
  if (u < 6) return 1;
  if (u < 8.5) return 1 - S((u - 6) / 2.5);
  return 0;
}

/** 자동 움직임의 방향: 열기 시작(1초)부터 닫기 시작(6초) 앞까지는 열린 쪽(+1), 나머지는 닫힌 쪽(−1) */
export function dirAuto(t: number): number {
  const u = ((t % PERIOD) + PERIOD) % PERIOD;
  return u >= 1 && u < 6 ? 1 : -1;
}

/** 지금 s 와 이어지는 자동 시각(열리는 중이었으면 열기 구간, 닫히는 중이었으면 닫기 구간) */
export function tOfS(s: number, dir: number): number {
  const v = clamp(s, 0, 1);
  if (v < 0.0005) return 0;
  if (v > 0.9995) return 3.5;
  return dir >= 0 ? 1 + 2.5 * invS(v) : 6 + 2.5 * invS(1 - v);
}

// ───────────── 링크 ─────────────
export const L = 0.6288;
export const TH0 = 20 * DEG;
export const WSWEEP = 121.08 * DEG;
/** 돌림 기둥 축 */
export const C: V2 = [-0.6108, -0.31];
/** 평행 유지 막대 고정 핀 = C + d */
export const DV: V2 = [0.1187, -0.0179];
export const G: V2 = [C[0] + DV[0], C[1] + DV[1]];
/** 문짝 로컬(안쪽 면 z 0) 팔 끝 핀 A, 막대 끝 핀 B = A + d */
export const PIN_A: V2 = [-0.02, -0.045];
export const PIN_B: V2 = [PIN_A[0] + DV[0], PIN_A[1] + DV[1]];
/** 위·아래 팔·평행 유지 막대의 굽은 모양(로컬 평면 x, z) */
export const ARM_PTS: V2[] = [
  [0, 0],
  [0.027, -0.21],
  [0.138, -0.364],
  [L, 0]
];

export const thetaOf = (s: number): number => TH0 + WSWEEP * s;

/** 문짝 그룹 원점 (cx, zi): 문 가운데, 안쪽 면 */
export function doorAt(s: number): V2 {
  const th = thetaOf(s);
  return [L * (Math.cos(th) - Math.cos(TH0)), -0.05 + L * (Math.sin(th) - Math.sin(TH0))];
}

/** 팔 끝 핀 A·막대 끝 핀 B 의 세계 자리 */
export function pinAWorld(s: number): V2 {
  const th = thetaOf(s);
  return [C[0] + L * Math.cos(th), C[1] + L * Math.sin(th)];
}
export function pinBWorld(s: number): V2 {
  const th = thetaOf(s);
  return [G[0] + L * Math.cos(th), G[1] + L * Math.sin(th)];
}

/** 문 앞 모서리(열리는 쪽, 문 가운데에서 −0.52)가 문설주(x −0.57)를 지나는 s */
export const JAMB_S = (() => {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (doorAt(m)[0] - 0.52 > -0.57) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
})();

// ───────────── 크랭크와 실린더 ─────────────
export const CRANK = 0.12;
/** 실린더 받침 핀 */
export const PC: V2 = [-1.5, -0.18];

/** 크랭크 핀 K 의 세계 자리 */
export function crankPin(s: number): V2 {
  const th = thetaOf(s) + Math.PI;
  return [C[0] + CRANK * Math.cos(th), C[1] + CRANK * Math.sin(th)];
}

export interface Cyl {
  /** 받침 핀에서 크랭크 핀까지(피스톤 막대 끝 눈까지) */
  ell: number;
  /** 실린더 축 방향(평면 각) */
  ang: number;
}
export function cylAt(s: number): Cyl {
  const k = crankPin(s);
  const dx = k[0] - PC[0];
  const dz = k[1] - PC[1];
  return { ell: Math.hypot(dx, dz), ang: Math.atan2(dz, dx) };
}
export const ELL0 = cylAt(0).ell;

// ───────────── 공기 관(굽은 곳을 둥글게 한 점열) ─────────────
/** 꺾인 선(점 여러 개)의 굽은 곳을 반지름 r 로 둥글게 한 점열(이차 곡선) */
export function filletPath(pts: V3[], r: number, n = 8): V3[] {
  const out: V3[] = [pts[0]!];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const c = pts[i + 1]!;
    const lab = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const lbc = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]);
    const ra = Math.min(r, lab / 2);
    const rc = Math.min(r, lbc / 2);
    const p0: V3 = [b[0] + ((a[0] - b[0]) * ra) / lab, b[1] + ((a[1] - b[1]) * ra) / lab, b[2] + ((a[2] - b[2]) * ra) / lab];
    const p1: V3 = [b[0] + ((c[0] - b[0]) * rc) / lbc, b[1] + ((c[1] - b[1]) * rc) / lbc, b[2] + ((c[2] - b[2]) * rc) / lbc];
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      const w0 = (1 - u) * (1 - u);
      const w1 = 2 * u * (1 - u);
      const w2 = u * u;
      out.push([w0 * p0[0] + w1 * b[0] + w2 * p1[0], w0 * p0[1] + w1 * b[1] + w2 * p1[1], w0 * p0[2] + w1 * b[2] + w2 * p1[2]]);
    }
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

export interface Poly {
  pts: V3[];
  /** 누적 길이 */
  cum: number[];
  len: number;
}
export function polyOf(pts: V3[]): Poly {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return { pts, cum, len: cum[cum.length - 1]! };
}

/** 길이 비율 f(0~1) 의 점 */
export function polyAt(p: Poly, f: number, out: V3): V3 {
  const d = clamp(f, 0, 1) * p.len;
  let i = 1;
  while (i < p.pts.length - 1 && p.cum[i]! < d) i++;
  const a = p.pts[i - 1]!;
  const b = p.pts[i]!;
  const seg = p.cum[i]! - p.cum[i - 1]!;
  const u = seg > 1e-9 ? (d - p.cum[i - 1]!) / seg : 0;
  out[0] = a[0] + (b[0] - a[0]) * u;
  out[1] = a[1] + (b[1] - a[1]) * u;
  out[2] = a[2] + (b[2] - a[2]) * u;
  return out;
}

/** 여는 쪽 관: 밸브 윗면(2.60, 아래로 .01 묻음) → 실린더 뒤 이음쇠 */
export const HOSE_OPEN: V3[] = [
  [-1.27, 2.6, -0.1],
  [-1.27, 2.86, -0.1],
  [-1.441, 2.86, -0.193],
  [-1.441, 2.765, -0.193]
];
/** 닫는 쪽 관: 밸브 윗면 → 실린더 이음쇠(축 위 .10) */
export const HOSE_CLOSE: V3[] = [
  [-1.17, 2.6, -0.1],
  [-1.17, 2.81, -0.1],
  [-1.402, 2.81, -0.201],
  [-1.402, 2.765, -0.201]
];
export const HOSE_R = 0.01;

// ───────────── 공기 점 ─────────────
export const SUP_X = -1.22;
export const SUP_Z = -0.1;
export const SUP_Y0 = 0.3;
export const SUP_Y1 = 2.43;
export const MUF_X0 = -1.3;
export const MUF_X1 = -1.64;
export const MUF_Y = 2.52;
/** 관 위 점이 열린 정도 1 만큼 움직일 때 가는 둘레 비율 */
export const HOSE_GAIN = 1.0;
/** 공급·배기 점이 s 가 |Δs| 만큼 바뀔 때 가는 둘레 비율 */
export const SUP_GAIN = 0.3;
export const EXH_GAIN = 0.9;
/** 앞쪽 공기 관(실린더 로컬 x) */
export const FRONT_X0 = 0.1;
export const FRONT_X1 = 0.53;
export const FRONT_Y = 2.765;

/** 점의 둘레 위치(0~1, 되돌이) */
export const wrap01 = (v: number): number => ((v % 1) + 1) % 1;

/** 문 앞 모서리와 문설주 사이 x 틈(문이 벽 두께 z −0.06~0 에 걸친 동안 가장 좁은 값) */
export function jambGap(s: number): number {
  return doorAt(s)[0] - 0.52 + 0.57;
}
