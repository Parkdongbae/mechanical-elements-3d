// 139 병 채움 줄의 별 바퀴 — 식(three 없음). 설계표 docs/modern100-sheets/139.md
// 평면 각 α 는 +x 에서 +z 쪽으로 잰다(점 = 중심 + r·(cos α, sin α), 묶음 rotation.y = −α). 병 하나에 τ = 2.5 초, 그림은 10 초(4칸)마다 같아진다.
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const TAU_S = 2.5;
export const PERIOD = 10;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** 도 → 평면 방향 (cos, sin) */
export const dir = (aDeg: number): V2 => [Math.cos(aDeg * DEG), Math.sin(aDeg * DEG)];

/** 병 사이 간격(호의 길이) */
export const PITCH = 0.3;
/** 피치 반지름: 별 바퀴 8칸, 회전대 20칸 — 호의 길이가 모두 .30 */
export const RS = (8 * PITCH) / (2 * Math.PI);
export const RC = (20 * PITCH) / (2 * Math.PI);
/** 두 바퀴 중심 사이(= 홈 피치 원이 닿는 거리) */
export const D_CS = RS + RC;
/** 회전대 중심 */
export const C: V2 = [0.35, 0];
const d150 = dir(150);
const d210 = dir(210);
/** 별 바퀴 1(회전대에서 150°)·2(210°) 중심 */
export const S1: V2 = [C[0] + D_CS * d150[0], C[1] + D_CS * d150[1]];
export const S2: V2 = [C[0] + D_CS * d210[0], C[1] + D_CS * d210[1]];
/** 병 가운데가 지나는 두 곧은 길의 z(넣는 줄 +, 내보내는 줄 −) */
export const Z_IN = S1[1] - RS;
export const Z_OUT = S2[1] + RS;
/** 넣는 줄에서 병 가운데 자리의 기준 x(u = 0) — u = 3 에서 별 바퀴 1 의 집는 점에 정확히 이어진다 */
export const X_E = S1[0] - 0.84;
/** 넘김 점(별 바퀴 1 → 회전대, 회전대 → 별 바퀴 2) */
export const T1: V2 = [C[0] + RC * d150[0], C[1] + RC * d150[1]];
export const T2: V2 = [C[0] + RC * d210[0], C[1] + RC * d210[1]];

/** 병 칸 수 */
export const NB = 30;
/** 칸 j 의 차례 값 */
export const uOf = (w: number, j: number): number => w - Math.floor(w) + j - 2;
export const wOf = (t: number): number => t / TAU_S;

const U_A = 3;
const U_B = 13 / 3;
const U_C = 21;
const U_D = 67 / 3;
/** 이 밖에서는 병을 숨긴다(탁자 끝 x −2.05) */
export const U_LO = (-2.05 - X_E) / 0.24;
export const U_HI = U_D + (S1[0] + 2.05) / PITCH;

/** 차례 값 u 의 병 자리와 있는 토막(0 넣는 줄 앞, 1 나사 구간, 2 곧은 길, 3 별 바퀴 1, 4 회전대, 5 별 바퀴 2, 6 내보내는 줄) */
export function bottleAt(u: number, out: { x: number; z: number; part: number }): void {
  if (u < 0) {
    out.x = X_E + 0.24 * u;
    out.z = Z_IN;
    out.part = 0;
  } else if (u < 2) {
    out.x = X_E + 0.24 * u + 0.015 * u * u;
    out.z = Z_IN;
    out.part = 1;
  } else if (u < U_A) {
    out.x = X_E + 0.54 + PITCH * (u - 2);
    out.z = Z_IN;
    out.part = 2;
  } else if (u < U_B) {
    const d = dir(-90 + 45 * (u - U_A));
    out.x = S1[0] + RS * d[0];
    out.z = S1[1] + RS * d[1];
    out.part = 3;
  } else if (u < U_C) {
    const d = dir(150 - 18 * (u - U_B));
    out.x = C[0] + RC * d[0];
    out.z = C[1] + RC * d[1];
    out.part = 4;
  } else if (u < U_D) {
    const d = dir(30 + 45 * (u - U_C));
    out.x = S2[0] + RS * d[0];
    out.z = S2[1] + RS * d[1];
    out.part = 5;
  } else {
    out.x = S1[0] - PITCH * (u - U_D);
    out.z = Z_OUT;
    out.part = 6;
  }
}

export const visibleU = (u: number): boolean => u >= U_LO && u <= U_HI;

/** 채움: 회전대에서 u 5.5 → 19 사이 0 → 1 */
export const fillOf = (u: number): number => clamp((u - 5.5) / 13.5, 0, 1);

/** 바퀴 각(도, 홈 가운데 — 한 칸 더해도 같은 모양) */
export const star1Deg = (w: number): number => -90 + 45 * (w - 3);
export const carouselDeg = (w: number): number => 150 - 18 * (w - U_B);
export const star2Deg = (w: number): number => 30 + 45 * (w - 21);
/** 주 모터 작은 기어(이 15): 큰 기어(−18°/칸)와 반대로 72°/칸 */
export const motorGearDeg = (w: number): number => 72 * (w - U_B);
/** 나사 rotation.x */
export const screwRot = (w: number): number => -Math.PI / 2 - 2 * Math.PI * w;

/** 나사 날개 곡선의 축 위치 X(v) */
export function screwX(v: number): number {
  if (v < 0) return X_E + 0.24 * v;
  if (v < 2) return X_E + 0.24 * v + 0.015 * v * v;
  return X_E + 0.54 + PITCH * (v - 2);
}
/** 날개 위가 나사 바로 위(+y)를 지나는 곳 중 x 가 [xa, xa + 한 피치) 에 드는 곳의 x (나사 로컬 각 2πv + π, 세계 각 = 로컬 + rotation.x) */
export function bladeTopX(w: number, xa: number): number {
  let best = screwX(w + 0.75 - 6);
  for (let m = -6; m <= 7; m++) {
    const x = screwX(w + 0.75 + m);
    if (x >= xa) {
      best = x;
      break;
    }
  }
  return best;
}

/** 넣는 줄 띠 무늬(+x, 간격 .16, 8칸) · 내보내는 줄 띠 무늬(−x, 간격 .20, 6칸) — 10 초에 정확히 칸 수만큼 간다 */
export const BELT_IN_N = 8;
export const BELT_OUT_N = 6;
export const beltInMark = (k: number, t: number): number => -2.12 + ((((k * 0.16 + (0.32 * t) / TAU_S) % 1.28) + 1.28) % 1.28);
export const beltOutMark = (k: number, t: number): number => -0.84 - ((((k * 0.2 + (0.3 * t) / TAU_S) % 1.2) + 1.2) % 1.2);

/** 기어 */
export const GEAR_M = 0.1 / Math.PI;
export const Z_BIG = 60;
export const Z_STAR = 24;
export const Z_MOTOR = 15;
export const RP_MOTOR = (Z_MOTOR * GEAR_M) / 2;
export const MOTOR_X = C[0] + RC + RP_MOTOR;

/**
 * 홈 달린 원판의 바깥 둘레(위에서 본 모양, 반시계): 반지름 rOut 의 원판에서 피치 반지름 rp 에 가운데가 있는 반지름 rs 의 홈 원 n 개를 빼 낸 것.
 * 홈 원이 둘레를 뚫고 나가 입 벌린 홈이 된다. 홈 가운데 각은 ph + 360/n·k (도).
 */
export function notchedDisc(rOut: number, rp: number, rs: number, n: number, ph: number, seg = 8): V2[] {
  const dEl = Math.acos((rOut * rOut + rp * rp - rs * rs) / (2 * rOut * rp)); // 홈 원과 둘레가 만나는 각(홈 가운데에서 ±)
  const pts: V2[] = [];
  const step = (2 * Math.PI) / n;
  for (let k = 0; k < n; k++) {
    const a = ph * DEG + k * step; // 홈 k 의 가운데
    // 홈 k 의 둘레 입구 앞쪽 점에서 뒤쪽 점까지 홈 원의 안쪽 호
    const alpha = Math.abs(Math.atan2(-rOut * Math.sin(dEl), rOut * Math.cos(dEl) - rp));
    const total = 2 * Math.PI - 2 * alpha;
    for (let s = 0; s <= seg * 4; s++) {
      const psi = -alpha - (total * s) / (seg * 4);
      const lx = rp + rs * Math.cos(psi);
      const ly = rs * Math.sin(psi);
      pts.push([lx * Math.cos(a) - ly * Math.sin(a), lx * Math.sin(a) + ly * Math.cos(a)]);
    }
    // 둘레 호: 홈 k 의 뒤쪽 점(a + dEl) → 홈 k+1 의 앞쪽 점(a + step − dEl)
    const a0 = a + dEl;
    const a1 = a + step - dEl;
    const m = Math.max(2, Math.ceil(((a1 - a0) / DEG) / 3));
    for (let s = 1; s < m; s++) {
      const aa = a0 + ((a1 - a0) * s) / m;
      pts.push([rOut * Math.cos(aa), rOut * Math.sin(aa)]);
    }
  }
  return pts;
}

/** 위에서 본 홈 가운데 사이 현 길이 */
export const chord = (r: number, deg: number): number => 2 * r * Math.sin((deg * DEG) / 2);
