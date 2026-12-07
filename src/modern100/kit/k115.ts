// 115 전기 면도기의 왕복 날 — 식(three 없이). 모터 각 φ 와 치우친 거리 e 가 정해지면 핀의 자리와 흔들 받침(속날)의 자리가 하나로 정해진다.
// 설계표 docs/modern100-sheets/115.md · x 가 왕복 방향, y 위, z 앞. 모터 축은 (x 0, z 0).

/** 치우친 거리(핀과 모터 축 사이)의 자동 값과 조작 범위 */
export const E_AUTO = 0.1;
export const E_MIN = 0.06;
export const E_MAX = 0.14;
/** 모터가 1초에 반 바퀴 — 주기 2초 */
export const OMEGA = Math.PI;
export const DEG = Math.PI / 180;
/** 속날 사이 간격(한 번 갈 때 지나가는 날의 수를 셈할 때) */
export const BLADE_PITCH = 0.06;

/** 자동 움직임의 모터 각(시각만의 식) */
export function motorAngle(t: number): number {
  return OMEGA * t;
}

/** 핀의 세계 자리 (x, z): 크랭크 묶음 rotation.y = φ, 핀 로컬 (e, ·, 0) → (e cosφ, −e sinφ) */
export function pinXZ(phi: number, e: number): [number, number] {
  return [e * Math.cos(phi), -e * Math.sin(phi)];
}

/** 흔들 받침·속날 묶음의 x — 핀의 옆 움직임만 받는다 */
export function sliderX(phi: number, e: number): number {
  return e * Math.cos(phi);
}

/** 한 번 갈 때(왕복 거리 2e) 지나가는 날의 수 */
export function bladesPerStroke(e: number): number {
  return (2 * e) / BLADE_PITCH;
}

/** 각(라디안)을 0~360 도로 */
export function deg360(rad: number): number {
  const d = (rad / DEG) % 360;
  return d < 0 ? d + 360 : d;
}

// ───────────── 그물 겉날(굽은 판, 중심 (z 0, y FOIL_CY), 축 x) ─────────────
export const FOIL_CY = 2.1;
export const FOIL_RIN = 0.29;
export const FOIL_ROUT = 0.3;
/** 겉날이 퍼진 각(세로에서 ±, 도). +각이 +z(앞) 쪽 */
export const FOIL_TH = 50;
/** 겉날이 끝벽 속으로 묻히는 x(끝 판까지 포함) */
export const FOIL_XEND = 0.645;
/** 구멍 줄의 x 중심: −.60 + .05 j (j 0~24), 반폭 .015 */
export const HOLE_N = 25;
export const HOLE_HX = 0.015;
export function holeX(j: number): number {
  return -0.6 + 0.05 * j;
}
/** 구멍 칸의 각 중심(도): −40 + 8 i (i 0~10), 반각 2.5° */
export const HOLE_NTH = 11;
export const HOLE_HTH = 2.5;
export function holeTh(i: number): number {
  return -40 + 8 * i;
}

/** 구멍 줄 사이의 살(리브) x 구간들 — 모든 각에 걸쳐 이어진 살 */
export function foilRibs(): [number, number][] {
  const out: [number, number][] = [[-FOIL_XEND, holeX(0) - HOLE_HX]];
  for (let j = 0; j + 1 < HOLE_N; j++) out.push([holeX(j) + HOLE_HX, holeX(j + 1) - HOLE_HX]);
  out.push([holeX(HOLE_N - 1) + HOLE_HX, FOIL_XEND]);
  return out;
}

/** 구멍 줄(x 구간)들 */
export function holeColumns(): [number, number][] {
  const out: [number, number][] = [];
  for (let j = 0; j < HOLE_N; j++) out.push([holeX(j) - HOLE_HX, holeX(j) + HOLE_HX]);
  return out;
}

/** 구멍 줄 안에서 구멍 사이에 남은 각 구간(도)을 [thMin, thMax] 로 자른 것 */
export function solidTh(thMin: number, thMax: number): [number, number][] {
  const raw: [number, number][] = [[-FOIL_TH, holeTh(0) - HOLE_HTH]];
  for (let i = 0; i + 1 < HOLE_NTH; i++) raw.push([holeTh(i) + HOLE_HTH, holeTh(i + 1) - HOLE_HTH]);
  raw.push([holeTh(HOLE_NTH - 1) + HOLE_HTH, FOIL_TH]);
  const out: [number, number][] = [];
  for (const [a, b] of raw) {
    const lo = Math.max(a, thMin);
    const hi = Math.min(b, thMax);
    if (hi - lo > 1e-6) out.push([lo, hi]);
  }
  return out;
}

/** 겉날 위의 한 점: x, 세로에서 잰 각 th(도, +z 쪽이 +), 반지름 r → (x, y, z) */
export function foilPoint(x: number, thDeg: number, r: number): [number, number, number] {
  const t = thDeg * DEG;
  return [x, FOIL_CY + r * Math.cos(t), r * Math.sin(t)];
}

// ───────────── 속날(판 모양 y·z 평면, 중심 (z 0, y FOIL_CY)) ─────────────
export const BLADE_R_IN = 0.25;
export const BLADE_R_EDGE = 0.278;
export const BLADE_R_OUT = 0.288;
export const BLADE_TH = 45;
export const BLADE_LEG = 0.04;
/** 속날 판의 두께(x) */
export const BLADE_T = 0.012;
export const BLADE_N = 15;
export function bladeX(k: number): number {
  return -0.42 + BLADE_PITCH * k;
}

// ───────────── 자르는 자리 단계: 털(크게 그림) ─────────────
// 털은 겉날 꼭대기 구멍 줄(각 0°) 가운데로 들어오고, 겉날 안쪽 면(y 2.39) 밑으로 끝이 내려온다.
// 속날 판이 털에 닿는 순간 겉날 안쪽 면에서 잘리고(밑 토막은 그 날에 밀려 떨어짐), 날이 지나가면 털 끝이 다시 내려온다.
// 모든 값은 모터 각 φ 와 치우친 거리 e 만의 식 — 같은 φ(한 바퀴 차이 포함)이면 그림이 같다.
/** 털의 x(구멍 줄 x 중심 −.60 + .05j 중 j 9·12·15) */
export const HAIR_X = [-0.15, 0, 0.15];
/** 털 반지름(크게 그림 — 구멍 반각 2.5° 의 z 반폭 .0127 안) */
export const HAIR_R = 0.012;
/** 털이 잘리는 높이 = 겉날 안쪽 면 꼭대기 */
export const HAIR_CUT_Y = FOIL_CY + FOIL_RIN;
/** 겉날 밑으로 내려오는 털 끝의 가장 긴 길이 */
export const HAIR_LMAX = 0.045;
/** 잘린 뒤 털 끝이 다 내려오기까지(초, 자동 빠르기 기준) */
export const HAIR_GROW = 0.15;
/** 잘린 토막이 보이는 시간(초)과 떨어지는 가속(그림용) */
export const PIECE_LIFE = 0.35;
export const PIECE_FALL = 1.2;
/** 털 중심과 속날 판 중심이 이보다 가까우면 닿아 있다 */
export const HAIR_W = HAIR_R + BLADE_T / 2;

/** φ 에서 털(x = xh)에 닿아 있는 속날 번호(없으면 −1) */
export function bladeOnHair(xh: number, phi: number, e: number): number {
  const s = sliderX(phi, e);
  for (let k = 0; k < BLADE_N; k++) if (Math.abs(bladeX(k) + s - xh) < HAIR_W) return k;
  return -1;
}

/** (lo, hi] 안에서 속날 판의 면이 털 가장자리를 지나는 각들(오름차순) */
export function hairBoundaries(xh: number, e: number, lo: number, hi: number): number[] {
  const out: number[] = [];
  const TAU = 2 * Math.PI;
  for (let k = 0; k < BLADE_N; k++) {
    for (const sg of [-1, 1]) {
      const d = xh - bladeX(k) + sg * HAIR_W;
      if (Math.abs(d) >= e) continue;
      const a = Math.acos(d / e);
      for (let n = Math.floor(lo / TAU) - 1; n <= Math.ceil(hi / TAU) + 1; n++) {
        for (const c of [a, -a]) {
          const p = c + TAU * n;
          if (p > lo && p <= hi) out.push(p);
        }
      }
    }
  }
  return out.sort((x, y) => x - y);
}

const smooth01 = (u: number): number => {
  const c = Math.max(0, Math.min(1, u));
  return c * c * (3 - 2 * c);
};
/** 잘린 뒤 tau 초가 지났을 때 겉날 밑으로 내려온 털 끝의 길이 */
export function hairGrow(tau: number): number {
  return HAIR_LMAX * smooth01(tau / HAIR_GROW);
}

export interface HairPiece {
  /** 토막 길이 */
  len: number;
  /** 자른 속날 번호와 그 날의 어느 쪽 면에 붙어 밀려가는지(±1) */
  k: number;
  side: number;
  /** 잘린 뒤 지난 시간(초) */
  age: number;
}
export interface HairState {
  /** 겉날 안쪽 면 밑으로 내려온 털 끝의 길이(0 = 막 잘림) */
  stub: number;
  /** 막 잘려 떨어지는 토막(없으면 null) */
  piece: HairPiece | null;
}

/** 털 하나의 모습: φ 와 e 만의 닫힌 식(모터가 앞으로 돌아 φ 에 왔다고 보고 지난 두 바퀴를 살핀다) */
export function hairState(xh: number, phi: number, e: number): HairState {
  const TAU = 2 * Math.PI;
  const p = ((phi % TAU) + TAU) % TAU;
  const bs = hairBoundaries(xh, e, p - 2 * TAU, p);
  if (bs.length === 0) return { stub: HAIR_LMAX, piece: null };
  const on = bladeOnHair(xh, p, e) >= 0;
  const stub = on ? 0 : hairGrow((p - bs[bs.length - 1]!) / OMEGA);
  let piece: HairPiece | null = null;
  for (let i = bs.length - 1; i >= 0; i--) {
    const b = bs[i]!;
    const k = bladeOnHair(xh, b + 1e-7, e);
    if (k < 0) continue; // 날이 털에서 떠나는 자리
    const age = (p - b) / OMEGA;
    if (age < PIECE_LIFE && i > 0) {
      const len = hairGrow((b - bs[i - 1]!) / OMEGA);
      const side = Math.sign(xh - (bladeX(k) + sliderX(b, e))) || 1;
      if (len > 0.004) piece = { len, k, side, age };
    }
    break;
  }
  return { stub, piece };
}
