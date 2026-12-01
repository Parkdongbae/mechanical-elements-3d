// 063 줄로 굽히는 로봇 손가락 — 식(three 없음, node 로 그대로 검산). 설계표 docs/modern100-sheets/063.md
// 좌표: x 오른쪽, y 위, +z 는 보는 쪽. 각은 라디안. 마디의 로컬 +x 는 끝쪽, −y 는 손바닥쪽이고 관절 각은 rotation.z = −θ (시계 방향) 만 준다.
// 줄을 당기는 힘 u(0~1)가 관절마다 `u·r = τ0 + κ·θ` 로 각을 정한다. 줄 길이 + 감은 길이 W 는 늘 일정하다.
export const DEG = Math.PI / 180;
export const PERIOD = 12;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
/** S(x) = x²(3 − 2x), 0~1 로 자른다 */
export const smooth = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
/** 자동 u: 0.8~5.2초에 올라 5.2~7.2초에 가장 세고, 7.2~11.2초에 내려가 11.2~12.8초(다음 주기 0.8초)에 쉰다 */
export const uAuto = (t: number): number => {
  const c = mod(t, PERIOD);
  return smooth((c - 0.8) / 4.4) - smooth((c - 7.2) / 4.0);
};

// ───────────── 손가락의 치수 ─────────────
export const J1X = -0.62;
export const J1Y = 2.28;
/** 곧은 마디의 길이 L1·L2·L3 */
export const LEN: readonly number[] = [1.0, 0.76, 0.58];
/** 관절 j 의 자리(앞쪽 부품 로컬 x): 손바닥 틀의 J1, 마디 1 의 (1,0), 마디 2 의 (0.76,0) */
export const JX: readonly number[] = [0, 1.0, 0.76];
/** 당김 줄이 감기는 관절 도르래의 줄 중심 반지름 */
export const RC: readonly number[] = [0.13, 0.09, 0.045];
/** 물건이 없을 때 가장 굽은 각 Θ */
export const THMAX: readonly number[] = [48 * DEG, 65 * DEG, 58 * DEG];
/** 굽기 시작하는 힘 u0 */
export const U0: readonly number[] = [0.08, 0.28, 0.5];

// ───────────── 잡을 물건과 닿는 각(정확한 식) ─────────────
export const OBJ_R = 0.48;
export const FLESH = 0.24;
/** 통의 중심과 마디의 중심선 사이 */
export const REACH = OBJ_R + FLESH;
/** 닿는 점의 로컬 x (마디 1·2·3), y 는 −FLESH */
export const CONTACT_X: readonly number[] = [0.6, 0.4, LEN[1]! - 0.4];
/** 닿는 각: 22°, 2·atan(0.40/0.72), 2·atan(0.36/0.72) */
export const TC: readonly number[] = [22 * DEG, 2 * Math.atan(CONTACT_X[1]! / REACH), 2 * Math.atan(CONTACT_X[2]! / REACH)];
/** 닿는 u */
export const UC: readonly number[] = TC.map((t, j) => U0[j]! + ((1 - U0[j]!) * t) / THMAX[j]!);
/** 통의 중심: 마디 1 이 22° 굽었을 때 중심선에서 0.72 떨어진 자리 */
export const OBJ_C: readonly [number, number] = (() => {
  const a = -TC[0]!;
  return [J1X + CONTACT_X[0]! * Math.cos(a) + REACH * Math.sin(a), J1Y + CONTACT_X[0]! * Math.sin(a) - REACH * Math.cos(a)];
})();

// ───────────── 각 ─────────────
/** 물건이 없을 때의 각 */
export function free(u: number, out: number[]): number[] {
  for (let j = 0; j < 3; j++) out[j] = THMAX[j]! * clamp01((u - U0[j]!) / (1 - U0[j]!));
  return out;
}
/** 물건이 있을 때의 각: 닿은 관절은 멈추고 다른 관절은 같은 u 로 계속 굽는다 */
export function held(u: number, out: number[]): number[] {
  free(u, out);
  for (let j = 0; j < 3; j++) out[j] = Math.min(out[j]!, TC[j]!);
  return out;
}
/** 감은 길이 W = Σ r·θ */
export const windOf = (th: readonly number[]): number => RC[0]! * th[0]! + RC[1]! * th[1]! + RC[2]! * th[2]!;
/** 물건이 없을 때 가장 많이 감는 길이 */
export const W_FREE_MAX = windOf(THMAX);

export interface Pose {
  /** 마디 j 의 세계 방향각 a_j = −(θ1 + … + θj) */
  a: number[];
  /** 관절 j(J1, J2, J3)의 세계 좌표 */
  jx: number[];
  jy: number[];
  /** 끝마디 끝 */
  ex: number;
  ey: number;
}
export const newPose = (): Pose => ({ a: [0, 0, 0], jx: [J1X, 0, 0], jy: [J1Y, 0, 0], ex: 0, ey: 0 });
export function pose(th: readonly number[], p: Pose): Pose {
  let a = 0;
  let x = J1X;
  let y = J1Y;
  for (let j = 0; j < 3; j++) {
    a -= th[j]!;
    p.a[j] = a;
    p.jx[j] = x;
    p.jy[j] = y;
    x += LEN[j]! * Math.cos(a);
    y += LEN[j]! * Math.sin(a);
  }
  p.ex = x;
  p.ey = y;
  return p;
}
/** 마디 j 의 로컬 점 (x, y) → 세계 좌표 */
export const toWorldX = (p: Pose, j: number, x: number, y: number): number => p.jx[j]! + x * Math.cos(p.a[j]!) - y * Math.sin(p.a[j]!);
export const toWorldY = (p: Pose, j: number, x: number, y: number): number => p.jy[j]! + x * Math.sin(p.a[j]!) + y * Math.cos(p.a[j]!);

/** 닿는 점 j(마디의 안쪽 고무 살 면)의 세계 좌표 */
export function contactPoint(p: Pose, j: number, out: number[]): number[] {
  out[0] = toWorldX(p, j, CONTACT_X[j]!, -FLESH);
  out[1] = toWorldY(p, j, CONTACT_X[j]!, -FLESH);
  return out;
}
/** 마디가 누르는 힘을 나타내는 화살표의 길이(길이는 힘의 크기가 아니다) */
export const gripLen = (u: number, j: number): number => 0.2 * clamp01((u - UC[j]!) / 0.04);

// ───────────── 줄의 길: 곧은 조각과 감기는 호 ─────────────
/**
 * 두 원(중심 A·B, 반지름 ra·rb)의 안쪽 공통 접선. 줄이 원 아래(진행 방향 왼쪽에 중심)이면 s = +1, 위이면 s = −1.
 * 닿는 점 = 중심 − s·r·n (n = 왼쪽 법선). 점은 r = 0.
 */
export function tanLine(A: readonly number[], ra: number, sa: number, B: readonly number[], rb: number, sb: number) {
  const dx = B[0]! - A[0]!;
  const dy = B[1]! - A[1]!;
  const d = Math.hypot(dx, dy);
  const k = sb * rb - sa * ra;
  const ang = Math.atan2(dy, dx) - Math.asin(k / d);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  const pa: [number, number] = [A[0]! - sa * ra * nx, A[1]! - sa * ra * ny];
  const pb: [number, number] = [B[0]! - sb * rb * nx, B[1]! - sb * rb * ny];
  return { ang, pa, pb, len: Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) };
}

/** 줄 감는 바퀴(손바닥 틀 로컬 중심)와 줄 중심 반지름, 원판 반지름 */
export const DRUM: readonly [number, number] = [-0.95, 0];
export const RD = 0.14;
export const RD_DISC = 0.126;
/** 마디의 작은 바퀴 중심(마디 로컬)과 줄 중심 반지름, 끝마디 줄 고정핀 */
export const IDL: readonly (readonly [number, number])[] = [
  [0.5, 0.125],
  [0.38, 0.11]
];
export const RI = 0.05;
export const RI_DISC = 0.036;
export const ANCH: readonly [number, number] = [0.26, 0.13];
/** 관절 도르래 원판 반지름(줄 중심보다 0.014 작다) */
export const R_DISC: readonly number[] = [0.116, 0.076, 0.031];
export const R_RIM: readonly number[] = [0.145, 0.105, 0.06];
export const CORD_R = 0.014;
export const CORD_Z = 0.12;

/** T0: 손바닥 틀(바퀴 위 → J1 아래), T1a·T1b: 마디 1, T2a·T2b: 마디 2, T3: 마디 3 */
export const T0 = tanLine(DRUM, RD, -1, [0, 0], RC[0]!, 1);
export const T1a = tanLine([0, 0], RC[0]!, 1, IDL[0]!, RI, -1);
export const T1b = tanLine(IDL[0]!, RI, -1, [LEN[0]!, 0], RC[1]!, 1);
export const T2a = tanLine([0, 0], RC[1]!, 1, IDL[1]!, RI, -1);
export const T2b = tanLine(IDL[1]!, RI, -1, [LEN[1]!, 0], RC[2]!, 1);
export const T3 = tanLine([0, 0], RC[2]!, 1, ANCH, 0, 1);
/** 곧은 조각을 부모 순서대로: [부모 마디(0 = 손바닥 틀, 1·2·3 = 마디), 조각] */
export const STRAIGHT = [
  { parent: 0, t: T0 },
  { parent: 1, t: T1a },
  { parent: 1, t: T1b },
  { parent: 2, t: T2a },
  { parent: 2, t: T2b },
  { parent: 3, t: T3 }
] as const;

/** 관절 j 의 호: 앞쪽 부품 로컬에서 앞 조각의 끝(시작각)에서 시계 반대 방향으로 W0[j] − θj */
export const JARC_A0: readonly number[] = [T0.ang - Math.PI / 2, T1b.ang - Math.PI / 2, T2b.ang - Math.PI / 2];
/** 처음 감긴 각 w0 (이웃한 두 조각의 방향 차이) */
export const W0: readonly number[] = [T1a.ang - T0.ang, T2a.ang - T1b.ang, T3.ang - T2b.ang];
/** 작은 바퀴의 위쪽 호: 시작각, 시계 방향 감긴 각 */
export const IDL_A0: readonly number[] = [T1a.ang + Math.PI / 2, T2a.ang + Math.PI / 2];
export const IDL_WRAP: readonly number[] = [T1a.ang - T1b.ang, T2a.ang - T2b.ang];

/** 모터 바퀴의 감긴 호: T0 시작점(바퀴 중심에서 본 방향)에서 시계 반대 방향으로 80° + φ */
export const DRUM_A0 = T0.ang + Math.PI / 2;
export const DRUM_WRAP0 = 80 * DEG;
/** 줄 고정핀의 바퀴 로컬 각 */
export const DRUM_PIN_A = DRUM_A0 + DRUM_WRAP0;
/** 바퀴 회전 φ = W / 0.14 (시계 반대 방향) */
export const drumSpin = (w: number): number => w / RD;

// ───────────── 펴는 용수철과 이음줄 ─────────────
/** 용수철 시작 x(앞쪽 부품 로컬), y, z */
export const SPR_X0: readonly number[] = [-0.62, 0.25, 0.09];
export const SPR_Y = 0.23;
export const SPR_Z = 0.02;
export const SPR_R = 0.045;
export const SPR_WIRE = 0.014;
export const SPR_TURNS = 5;
/** 이음줄이 감기는 부채꼴 겉면의 반지름(펴는 힘의 팔 길이) */
export const SECT_R = 0.23;
export const SPR_REST = 0.17;
/** 용수철 코일의 길이: 0.17 + 0.23θ */
export const springLen = (th: number): number => SPR_REST + SECT_R * th;
/** 이음줄이 감긴 호의 각: 6° + θ(시계 방향), 90° 에서 시작 */
export const SECT_WRAP0 = 6 * DEG;
/** 이음줄의 곧은 길이: 고리 끝(시작 x + 0.17 + 0.23θ + 0.03)에서 관절 x 까지 */
export const HOOK_W = 0.03;
export const linkLen = (j: number, th: number): number => JX[j]! - (SPR_X0[j]! + springLen(th) + HOOK_W);
/** 용수철의 처음 필요한 힘과 한 단위 늘 때 커지는 힘(u = 1 인 줄의 힘 = 1) */
export const SPR_F0: readonly number[] = U0.map((u, j) => (u * RC[j]!) / SECT_R);
export const SPR_K: readonly number[] = THMAX.map((T, j) => ((1 - U0[j]!) * RC[j]!) / T / (SECT_R * SECT_R));

// ───────────── 글 ─────────────
/** 1단계: 움직이기 시작한 관절 */
export const startedText = (u: number): string => (u < U0[0]! ? '없음' : u < U0[1]! ? '뿌리' : u < U0[2]! ? '뿌리·가운데' : '뿌리·가운데·끝');
/** 0·2단계: 물건에 닿은 마디 */
export const touchedText = (u: number): string => (u < UC[0]! ? '없음' : u < UC[1]! ? '뿌리 마디' : u < UC[2]! ? '뿌리 마디·가운데 마디' : '세 마디');
