// 156 채소 물기 털이 — 식(three 없음). 설계표 docs/modern100-sheets/156.md
// 평면 좌표 [x, z](바닥 평면), 높이는 y(전시대 면 0.18). 외통 중심 O, 크랭크 축 C = O + (−0.28, 0).
// 모형 1 칸 ≈ 15cm(외통 바깥 지름 1.75 ≈ 26cm). 손잡이의 큰 기어(30니)가 바구니 축의 작은 기어(10니)를 물려 3배 빨리 돌린다.
// 한 주기 9초: 젖은 채소 → 돌리기 → 최고 속도(물이 날아간다) → 늦추기 → 멈춤 → 물 버리고 새 채소.
export const T = 9;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}
/** S 의 적분 ∫₀ˣ S = x³ − x⁴/2 */
export function integralS(x: number): number {
  const t = clamp(x, 0, 1);
  return t * t * t - (t * t * t * t) / 2;
}

export const O: [number, number] = [0, 0];        // 외통·바구니 중심(평면)
export const C: [number, number] = [-0.28, 0];    // 크랭크(큰 기어) 축
export const MODULE = 0.014;                      // 기어 모듈: 축 사이 = (30 + 10) × 0.014 / 2 = 0.28
export const WMAX = 540;                          // 바구니 최고 빠르기(도/초) = 1.5 회전/초
export const RATIO = 3;                           // 잇수비(바구니가 손잡이보다 3배)
export const HANDLE_R = 0.36;                     // 크랭크 팔 길이(축 → 손잡이 꼭지)
export const BASKET_R = 0.7;                      // 바구니 벽 바깥면
export const WALL_Y0 = 0.335;                     // 외통 벽이 서는 높이(아래 접시는 자르지 않는다)
export const WALL_Y1 = 1.1;                       // 외통 윗면
/** 외통 안면 반지름(위로 갈수록 조금 벌어진다) */
export const bowlRin = (y: number): number => 0.815 + 0.03 * clamp((y - WALL_Y0) / (WALL_Y1 - WALL_Y0), 0, 1);

export const DROP_R = 0.025;                      // 물방울 반지름(잘 보이게 크게)
export const DROP_R0 = BASKET_R + DROP_R;         // 방울이 홈을 막 빠져나온 자리
export const Y_END = 0.3;                         // 벽을 타고 내려온 끝(모인 물 속)
export const DROPS = 12;
export const DROP_CYCLE = 360;                    // 방울 하나의 한 바퀴 = 바구니 360°
export const FLY_PART = 0.4;                      // 그중 날아가는 부분(나머지는 벽을 타고 내려옴)
export const RADIAL = 0.3;                        // 나가는 방향의 바깥 성분(접선 1 에 대해)
export const WET_U = 2 / 3;                       // 이보다 빠를 때 물방울이 새로 나온다
export const POOL_Y0 = 0.262;                     // 모인 물이 없을 때 윗면(바닥 0.255 위 얇은 물기)
export const POOL_Y1 = 0.33;                      // 다 모였을 때 윗면(바구니 아랫면 0.36 아래)

// 시간표(초)
export const T_GO = 1;                            // 돌리기 시작
export const T_TOP = 3;                           // 최고 속도
export const T_SLOW = 5.5;                        // 늦추기 시작
export const T_STOP = 7.5;                        // 멈춤
export const T_RESET = 7.8;                       // 물 버리고 새 채소(부드럽게)

/** 자동: 바구니 빠르기 비(0~1) */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < T_GO) return 0;
  if (c < T_TOP) return smooth((c - T_GO) / (T_TOP - T_GO));
  if (c < T_SLOW) return 1;
  if (c < T_STOP) return 1 - smooth((c - T_SLOW) / (T_STOP - T_SLOW));
  return 0;
}

/** 한 주기에 바구니가 도는 각 */
export const CYCLE_DEG = WMAX * ((T_TOP - T_GO) / 2 + (T_SLOW - T_TOP) + (T_STOP - T_SLOW) / 2);

/** 바구니 누적 각(도) — 닫힌 조각식(주기마다 이어서 쌓인다) */
export function thetaB(t: number): number {
  const c = mod(t, T);
  const base = Math.floor(t / T) * CYCLE_DEG;
  const da = T_TOP - T_GO;
  const dd = T_STOP - T_SLOW;
  if (c < T_GO) return base;
  if (c < T_TOP) return base + WMAX * da * integralS((c - T_GO) / da);
  const a1 = WMAX * (da / 2);
  if (c < T_SLOW) return base + a1 + WMAX * (c - T_TOP);
  const a2 = a1 + WMAX * (T_SLOW - T_TOP);
  if (c < T_STOP) return base + a2 + WMAX * ((c - T_SLOW) - dd * integralS((c - T_SLOW) / dd));
  return base + CYCLE_DEG;
}

/** 손잡이 누적 각(도) — 기어가 맞물린 채 3:1 로 같이 돈다 */
export const thetaH = (t: number): number => thetaB(t) / RATIO;

/** 물방울이 나가는 세기(0~1) — 수치 「물방울」 */
export const dropG = (u: number): number => clamp((u - WET_U) * 3, 0, 1);

/** 자동: 새 방울이 나오는 바구니 각 구간(u > 2/3 안. 끝은 마지막 방울이 다 내려올 수 있게 앞당겼다) */
export const WET_FROM = 180;
export const WET_TO = 2060;
export const wetAuto = (thetaEmit: number): boolean => {
  const a = mod(thetaEmit, CYCLE_DEG);
  return thetaEmit >= 0 && a >= WET_FROM && a <= WET_TO;
};

/** 자동: 채소가 마른 정도(0 젖음 ~ 1 다 털림). 주기 끝에서 새 채소로 0 이 된다 */
export function dryAt(t: number): number {
  const c = mod(t, T);
  const th = c < T_GO ? 0 : mod(thetaB(t) - Math.floor(t / T) * CYCLE_DEG, CYCLE_DEG + 1);
  const d = clamp((th - WET_FROM) / (WET_TO - WET_FROM), 0, 1);
  return c < T_RESET ? d : d * (1 - smooth((c - T_RESET) / (T - T_RESET)));
}

export interface DropPose {
  /** 지금 자리의 세계 각(도) — 평면 x = cos, z = sin */
  psi: number;
  /** 날아가는 곧은 방향(평면 단위 벡터) */
  dx: number;
  dz: number;
  x: number;
  y: number;
  z: number;
  flying: boolean;
  /** 홈을 빠져나온 자리(평면) */
  x0: number;
  z0: number;
  /** 이 방울이 나온 때의 바구니 각 */
  thetaEmit: number;
}

/** 바구니 홈의 높이 두 줄(가운데 띠 위·아래) */
const SLOT_Y = [0.6, 0.66, 0.86, 0.92];

/**
 * k번 방울. 바구니는 rotation.y = +θ 로 돌아 세계 각이 줄어드는 쪽으로 움직인다.
 * 방울은 홈을 빠져나온 순간의 속도(접선 + 조금 바깥)대로 곧게 날아 외통 벽에 닿고, 벽을 타고 내려온다.
 */
export function dropPose(k: number, theta: number): DropPose {
  const off = mod(k * 5, DROPS) / DROPS;
  const s = mod(theta / DROP_CYCLE + off, 1);
  const psiEmit = (360 / DROPS) * k + 5;
  const c = Math.cos(psiEmit * DEG);
  const sn = Math.sin(psiEmit * DEG);
  const n = Math.hypot(1, RADIAL);
  const dx = (sn + RADIAL * c) / n;
  const dz = (-c + RADIAL * sn) / n;
  const sinB = RADIAL / n;
  const y0 = SLOT_Y[k % 4]!;
  const hit = y0 - 0.02;
  const R1 = bowlRin(hit) - DROP_R;
  const len = -DROP_R0 * sinB + Math.sqrt(R1 * R1 - DROP_R0 * DROP_R0 * (1 - sinB * sinB));
  const flying = s < FLY_PART;
  const lam = len * Math.min(1, s / FLY_PART);
  let px = DROP_R0 * c + dx * lam;
  let pz = DROP_R0 * sn + dz * lam;
  const q = flying ? 0 : (s - FLY_PART) / (1 - FLY_PART);
  const y = flying ? y0 - 0.02 * (s / FLY_PART) ** 2 : hit - (hit - Y_END) * q * q;
  if (!flying) {
    // 벽을 타고 내려올 때는 벽의 기울기를 따른다
    const f = (bowlRin(y) - DROP_R) / Math.hypot(px, pz);
    px *= f;
    pz *= f;
  }
  return { psi: Math.atan2(pz, px) / DEG, dx, dz, x: O[0] + px, y, z: O[1] + pz, flying, x0: O[0] + DROP_R0 * c, z0: O[1] + DROP_R0 * sn, thetaEmit: theta - s * DROP_CYCLE };
}
