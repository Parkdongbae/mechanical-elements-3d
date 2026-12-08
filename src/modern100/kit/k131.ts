// 131 수평으로 도는 조립 로봇 — 식(three 없음). 설계표 docs/modern100-sheets/131.md
// 평면 좌표: 세계 (x, z). 각 φ 는 위에서 보아 +x 에서 −z 쪽(반시계)이 +. 팔 그룹 rotation.y = φ.
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** 부드러운 오름 0~1 */
export const sm = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};
/** 뱅뱅(가속 뒤 감속) 0~1 */
export const bang = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x);
};

/** 어깨 축(세계 x, z) · 팔 길이 */
export const S: V2 = [-1.0, -0.25];
export const L1 = 1.0;
export const L2 = 0.8;
/** 부품 받침 A · 꽂는 고정대 B (손끝이 가는 자리) */
export const A: V2 = [0.05, 0.55];
export const B: V2 = [0.25, -0.75];
/** 맨 위 손 높이 · 집을 때(A) · 꽂을 때(B) 손 높이 */
export const YUP = 1.05;
export const YA = 0.75;
export const YB = 0.65;
/** 부품 높이 · 놓였을 때 아래 끝(A 받침 윗면, B 구멍 바닥) · 쥐었을 때 아래 끝이 손 높이보다 낮은 정도 */
export const PEG_H = 0.24;
export const PEG_A = 0.4;
export const PEG_B = 0.3;
export const PEG_DROP = 0.35;
/** 나사가 한 바퀴에 오르는 높이(모형 값) */
export const LEAD = 0.1;
/** 관절 각 범위(도) */
export const J1_MIN = -80;
export const J1_MAX = 60;
export const J2_MIN = -140;
export const J2_MAX = 140;

/** 손끝 (x, z) → 관절 각 [φ1, φ2](라디안). el = +1 팔꿈치 +, −1 팔꿈치 반대 */
export function ik(p: V2, el = 1): V2 {
  const u = p[0] - S[0];
  const w = -(p[1] - S[1]);
  const d2 = u * u + w * w;
  const c2 = clamp((d2 - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
  const t2 = el * Math.acos(c2);
  const t1 = Math.atan2(w, u) - Math.atan2(L2 * Math.sin(t2), L1 + L2 * Math.cos(t2));
  return [t1, t2];
}

/** 관절 각 → 팔꿈치 E · 손끝 T (세계 x, z) */
export function fk(p1: number, p2: number): { E: V2; T: V2 } {
  const ex = S[0] + L1 * Math.cos(p1);
  const ez = S[1] - L1 * Math.sin(p1);
  return { E: [ex, ez], T: [ex + L2 * Math.cos(p1 + p2), ez - L2 * Math.sin(p1 + p2)] };
}

export const JA: V2 = ik(A);
export const JB: V2 = ik(B);

/** 손 높이 · 집게 · 관절의 한 자세 */
export interface Pose {
  p1: number;
  p2: number;
  yF: number;
  /** 집게 닫힘 0(열림) ~ 1(닫힘) */
  g: number;
}

/** 너트 풀리 각(둘째 팔 기준). 내려갈수록 커진다(오른나사, 내려갈 때 위에서 보아 반시계) */
export const psiN = (yF: number): number => (2 * Math.PI * (YUP - yF)) / LEAD;
/** 오르내림 모터 풀리와 너트 풀리의 각 비(벨트 두께 가운데 반지름 .076/.046) */
export const PSI_RATIO = 0.076 / 0.046;

// ───────────── 자동(T = 12초, 반 주기 6초) ─────────────
export const PERIOD = 12;
export const HALF = 6;

/** 하는 일 번호: 0 내려감 · 1 집는 중 · 2 올림 · 3 옮김 · 4 꽂는(놓는) 중 · 5 집게 엶 · 6 올림(빈 손) · 7 기다림 */
export interface Auto extends Pose {
  /** 반 주기 번호 0 | 1 */
  h: number;
  tau: number;
  phase: number;
  /** 부품: 0 집는 곳 P 에 놓임 · 1 집게에 쥠 · 2 놓는 곳 Q 에 놓임 */
  peg: 0 | 1 | 2;
  /** 집는 곳 P · 놓는 곳 Q 의 손 높이 */
  zP: number;
  zQ: number;
  /** 집는 곳 · 놓는 곳이 B 인가 */
  pIsB: boolean;
}

export function autoAt(t: number): Auto {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  const h = c >= HALF ? 1 : 0;
  const tau = c - HALF * h;
  const jp = h === 0 ? JA : JB;
  const jq = h === 0 ? JB : JA;
  const zP = h === 0 ? YA : YB;
  const zQ = h === 0 ? YB : YA;
  let yF = YUP;
  let g = 0;
  let phase = 7;
  let peg: 0 | 1 | 2 = 0;
  if (tau < 0.6) {
    yF = YUP - (YUP - zP) * sm(tau / 0.6);
    phase = 0;
  } else if (tau < 1.0) {
    yF = zP;
    g = sm((tau - 0.6) / 0.4);
    phase = 1;
  } else if (tau < 1.6) {
    yF = zP + (YUP - zP) * sm((tau - 1.0) / 0.6);
    g = 1;
    phase = 2;
  } else if (tau < 3.6) {
    g = 1;
    phase = 3;
  } else if (tau < 4.2) {
    yF = YUP - (YUP - zQ) * sm((tau - 3.6) / 0.6);
    g = 1;
    phase = 4;
  } else if (tau < 4.6) {
    yF = zQ;
    g = 1 - sm((tau - 4.2) / 0.4);
    phase = 5;
  } else if (tau < 5.2) {
    yF = zQ + (YUP - zQ) * sm((tau - 4.6) / 0.6);
    phase = 6;
  }
  if (tau >= 1.0 && tau < 4.2) peg = 1;
  else if (tau >= 4.2) peg = 2;
  const s = sm((tau - 1.6) / 2);
  const p1 = jp[0] + (jq[0] - jp[0]) * s;
  const p2 = jp[1] + (jq[1] - jp[1]) * s;
  return { p1, p2, yF, g, h, tau, phase, peg, zP, zQ, pIsB: h === 1 };
}

/** 부품의 자리 {x, z, 아래 끝 y}. 자동 */
export function autoPeg(a: Auto): { x: number; z: number; y0: number } {
  const P = a.pIsB ? B : A;
  const Q = a.pIsB ? A : B;
  if (a.peg === 0) return { x: P[0], z: P[1], y0: a.pIsB ? PEG_B : PEG_A };
  if (a.peg === 2) return { x: Q[0], z: Q[1], y0: a.pIsB ? PEG_A : PEG_B };
  const T = fk(a.p1, a.p2).T;
  return { x: T[0], z: T[1], y0: a.yF - PEG_DROP };
}

/** 집게가 닫힌 순간(τ = 0.6)을 지날 때마다 1 씩 늘어나는 번호(소리용) */
export const closeId = (t: number): number => Math.floor((t - 0.6) / HALF);

// ───────────── 손으로 조작: 찾아가기 ─────────────
/** 두 관절 변화(도)의 큰 쪽 → 찾아가는 시간(초) */
export const seekTime = (deltaDeg: number): number => 0.5 + 0.8 * Math.sqrt(Math.abs(deltaDeg) / 140);

export interface SeekOut extends Pose {
  /** 끝났나 */
  done: boolean;
  /** 올리고 열는 중인가(관절은 아직) */
  lifting: boolean;
}

/** from 자세에서 관절 목표 (t1, t2)·손 높이 맨 위·집게 열림으로 tau 초 지난 자세. 먼저 올리고 열고(필요할 때만 0.3), 그 뒤 두 관절을 함께 */
export function seekAt(from: Pose, t1: number, t2: number, tau: number, ts: number): SeekOut {
  const needLift = Math.abs(YUP - from.yF) > 1e-4 || from.g > 1e-4;
  const pre = needLift ? 0.3 : 0;
  if (tau >= ts || ts <= 0) return { p1: t1, p2: t2, yF: YUP, g: 0, done: true, lifting: false };
  const u = clamp(tau / ts, 0, 1);
  const xl = pre > 0 ? bang(u / pre) : 1;
  const xj = bang((u - pre) / (1 - pre));
  return {
    p1: from.p1 + (t1 - from.p1) * xj,
    p2: from.p2 + (t2 - from.p2) * xj,
    yF: from.yF + (YUP - from.yF) * xl,
    g: from.g * (1 - xl),
    done: false,
    lifting: u < pre
  };
}

/** 같은 찾아가기의 두 관절 속도(라디안/초). 올리는 중이거나 끝났으면 0 */
export function seekVel(from: Pose, t1: number, t2: number, tau: number, ts: number): V2 {
  const needLift = Math.abs(YUP - from.yF) > 1e-4 || from.g > 1e-4;
  const pre = needLift ? 0.3 : 0;
  if (tau <= 0 || tau >= ts || ts <= 0) return [0, 0];
  const uj = (tau / ts - pre) / (1 - pre);
  if (uj <= 0 || uj >= 1) return [0, 0];
  const dx = (uj < 0.5 ? 4 * uj : 4 * (1 - uj)) / ((1 - pre) * ts);
  return [(t1 - from.p1) * dx, (t2 - from.p2) * dx];
}

/**
 * 새 목표로 다시 찾아갈 때 끊기지 않게 잇는다: 지금 자세 cur 에서 목표 (t1, t2)로, 지금 속도 v 가 목표 쪽이면 그 속도로 출발하는 뱅뱅의 한 점에서 시작.
 * 돌려주는 from·tau0 를 쓰면 seekAt(from, t1, t2, tau0, ts) 가 정확히 cur 이다(손이 이미 맨 위·집게 열림일 때만 뜻이 있다).
 */
export function seekResume(cur: Pose, t1: number, t2: number, v: V2, ts: number): { from: Pose; tau0: number } {
  const d1 = t1 - cur.p1;
  const d2 = t2 - cur.p2;
  const n2 = d1 * d1 + d2 * d2;
  const lifted = Math.abs(YUP - cur.yF) <= 1e-4 && cur.g <= 1e-4;
  const r = n2 > 1e-10 ? (v[0] * d1 + v[1] * d2) / n2 : 0;
  if (!lifted || r <= 0) return { from: { ...cur }, tau0: 0 };
  const q = r * ts;
  // x0 = bang(u0) = 2u0², 속도가 이어지려면 4u0 / ((1 − x0) ts) = r → 2q u0² + 4u0 − q = 0
  const u0 = clamp((Math.sqrt(16 + 8 * q * q) - 4) / (4 * q), 0, 0.5);
  const x0 = 2 * u0 * u0;
  return {
    from: { p1: (cur.p1 - t1 * x0) / (1 - x0), p2: (cur.p2 - t2 * x0) / (1 - x0), yF: cur.yF, g: cur.g },
    tau0: u0 * ts
  };
}

/** 두 관절 변화(도)의 큰 쪽 */
export const dMax = (a: Pose, t1: number, t2: number): number => Math.max(Math.abs(t1 - a.p1), Math.abs(t2 - a.p2)) / DEG;

// ───────────── 모양 식 ─────────────
/** 두 원(중심 x0, 반지름 r0 · 중심 x1, 반지름 r1, 같은 z = 0)을 접선으로 이은 둘레 점열 [x, z] (x1 > x0). 위에서 보아 반시계 */
export function hullPts(x0: number, r0: number, x1: number, r1: number, n = 32): V2[] {
  const d = x1 - x0;
  const th = Math.acos(clamp((r0 - r1) / d, -1, 1));
  const out: V2[] = [];
  for (let k = 0; k <= n; k++) {
    const a = -th + (2 * th * k) / n;
    out.push([x1 + r1 * Math.cos(a), r1 * Math.sin(a)]);
  }
  for (let k = 0; k <= n; k++) {
    const a = th + ((2 * Math.PI - 2 * th) * k) / n;
    out.push([x0 + r0 * Math.cos(a), r0 * Math.sin(a)]);
  }
  return out;
}

// ───────────── 벨트(둘째 팔 로컬 x·z, 두께 가운데 반지름 .076(너트 풀리, x .80)·.046(모터 풀리, x .45)) ─────────────
export const BELT_X1 = 0.8;
export const BELT_X0 = 0.45;
export const BELT_R1 = 0.076;
export const BELT_R0 = 0.046;
const BD = BELT_X1 - BELT_X0;
const BTH = Math.acos((BELT_R0 - BELT_R1) / BD);
const B_ARC1 = BELT_R1 * 2 * BTH;
const B_STR = Math.sqrt(BD * BD - (BELT_R1 - BELT_R0) ** 2);
const B_ARC0 = BELT_R0 * (2 * Math.PI - 2 * BTH);
/** 두께 가운데 둘레 길이(설계표 1.0858) */
export const BELT_LEN = B_ARC1 + 2 * B_STR + B_ARC0;

/** 벨트 위쪽(−z 쪽) 곧은 구간의 가운데 s */
export const BELT_S_TOP = B_ARC1 + B_STR / 2;

export interface BeltPt {
  x: number;
  z: number;
  /** 가는 방향(단위) */
  tx: number;
  tz: number;
  /** 바깥 방향(단위) */
  nx: number;
  nz: number;
}

/** 벨트 둘레 위 s 의 자리·방향. 너트 풀리 위에서 보아 반시계로 감아 돈다(x·z, z = −z′) */
export function beltAt(s: number): BeltPt {
  let q = ((s % BELT_LEN) + BELT_LEN) % BELT_LEN;
  // z′ = −z 로 계산한 뒤 z 로 바꾼다
  const out = (px: number, pzp: number, tx: number, tzp: number, nx: number, nzp: number): BeltPt => ({ x: px, z: -pzp, tx, tz: -tzp, nx, nz: -nzp });
  if (q < B_ARC1) {
    const a = -BTH + q / BELT_R1;
    return out(BELT_X1 + BELT_R1 * Math.cos(a), BELT_R1 * Math.sin(a), -Math.sin(a), Math.cos(a), Math.cos(a), Math.sin(a));
  }
  q -= B_ARC1;
  if (q < B_STR) {
    const tx = -Math.sin(BTH);
    const tz = Math.cos(BTH);
    return out(BELT_X1 + BELT_R1 * Math.cos(BTH) + q * tx, BELT_R1 * Math.sin(BTH) + q * tz, tx, tz, Math.cos(BTH), Math.sin(BTH));
  }
  q -= B_STR;
  if (q < B_ARC0) {
    const a = BTH + q / BELT_R0;
    return out(BELT_X0 + BELT_R0 * Math.cos(a), BELT_R0 * Math.sin(a), -Math.sin(a), Math.cos(a), Math.cos(a), Math.sin(a));
  }
  q -= B_ARC0;
  const tx = Math.sin(BTH);
  const tz = Math.cos(BTH);
  return out(BELT_X0 + BELT_R0 * Math.cos(BTH) + q * tx, -BELT_R0 * Math.sin(BTH) + q * tz, tx, tz, Math.cos(BTH), -Math.sin(BTH));
}

/** 벨트 표시가 나아간 길이(너트 풀리 두께 가운데 반지름 .076 × 풀리 각) */
export const beltShift = (psiNut: number): number => ((BELT_R1 * psiNut) % BELT_LEN + BELT_LEN) % BELT_LEN;

// ───────────── 나선 줄(오른나사) ─────────────
/** 나선 줄이 시작하는 높이(손 높이 위) · 한 바퀴 오름 · 바퀴 수 */
export const HELIX_Y0 = 0.15;
export const HELIX_TURNS = 11;
/** 오르내림 축 반지름 · 나선 줄 중심 반지름 · 줄 굵기 반지름(구멍 반지름 .055 보다 작게) */
export const SHAFT_R = 0.05;
export const HELIX_R = 0.05;
export const HELIX_TUBE = 0.004;
export function helixPt(alpha: number): [number, number, number] {
  return [HELIX_R * Math.cos(alpha), HELIX_Y0 + (LEAD * alpha) / (2 * Math.PI), -HELIX_R * Math.sin(alpha)];
}
