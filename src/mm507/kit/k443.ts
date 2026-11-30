// 443 아르키메데스 나사 수차 — 기운 축 좌표와 물 입자 위치(시간 t 만의 닫힌 식)
// 설계표 docs/mm507-sheets/443.md 「동작」 그대로. 세계 좌표 = W + a·u − r·cosφ·n + (0, 0, r·sinφ)
export const K443 = {
  W: [1.02, 0.78, 0.25] as const, // 원판 가운데
  U: [-0.766044, 0.642788, 0] as const, // 축 방향(아래 → 위)
  N: [0.642788, 0.766044, 0] as const, // 축에 수직, 위를 봄
  A0: -0.38, // 통 아래 끝
  A1: 2.32, // 통 위 끝
  PITCH: 0.3, // 나선 한 바퀴의 축 길이
  RH: 0.085, // 나선 중심선 반지름
  TURNS: 9,
  RHO_RATE: Math.PI / 2, // 통 각속도(rad/s) — 한 바퀴 4 초
  PHI_M: Math.asin((Math.tan((40 * Math.PI) / 180) * 0.3) / (2 * Math.PI * 0.085)), // 물이 고이는 세계 각
  MOUTH_A: 2.35, // 위쪽 입(통로 끝) 의 축 위치
} as const;

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const frac = (x: number): number => x - Math.floor(x);

export type P3 = [number, number, number];

/** 점 (a, r, φ) 의 세계 자리 — φ 는 회전까지 더한 각 */
export function pt443(a: number, r: number, phi: number): P3 {
  const { W, U, N } = K443;
  const c = r * Math.cos(phi);
  return [W[0] + a * U[0] - c * N[0], W[1] + a * U[1] - c * N[1], W[2] + r * Math.sin(phi)];
}

/** 각을 −π ~ π 로 */
const wrapPi = (x: number): number => ((((x + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

/** 위쪽 입이 쏟는 때인가(입이 낮은 쪽 ±60°) — 시각 t */
export function pouring443(t: number): boolean {
  const rho = K443.RHO_RATE * t;
  return Math.abs(wrapPi(Math.PI + rho - K443.PHI_M)) <= 60 * DEG;
}

export interface Dot443 {
  p: P3;
  vis: boolean;
}

export interface State443 {
  rho: number;
  pouring: boolean;
  helix: Dot443[]; // 45
  fall: Dot443[]; // 12
  river: Dot443[]; // 30
  spout: Dot443[]; // 8
}

const DELTAS = [-40, -20, 0, 20, 40].map((d) => d * DEG);
const RIVER_X = [0.5, 0.85, 1.2, 1.55, 1.85];
const RIVER_Y = [0.35, 0.6];

/** 강물 점이 통·원판 속(돌며 물을 담는 몸 안)에 들어가는가 — 그때는 숨긴다 */
function insideBody(p: P3): boolean {
  const { W, U, N } = K443;
  const dx = p[0] - W[0];
  const dy = p[1] - W[1];
  const a = dx * U[0] + dy * U[1];
  const k = dx * N[0] + dy * N[1];
  const dz = p[2] - W[2];
  const rr = Math.hypot(k, dz);
  if (a > -0.45 && a < 2.4 && rr < 0.15) return true; // 통
  if (Math.abs(a) < 0.04 && rr < 0.4) return true; // 원판
  return false;
}

export function state443(t: number): State443 {
  const { A0, A1, PITCH, RH, PHI_M, MOUTH_A, RHO_RATE } = K443;
  const rho = RHO_RATE * t;
  const L = A1 - A0; // 2.70
  const helix: Dot443[] = [];
  for (let k = 0; k < K443.TURNS; k++) {
    const ak = A0 + frac((((Math.PI - PHI_M + rho) * PITCH) / TAU + PITCH * k) / L) * L;
    for (const d of DELTAS) {
      const a = ak - (d * PITCH) / TAU;
      helix.push({ p: pt443(a, RH, PHI_M + d), vis: a >= A0 && a <= A1 });
    }
  }

  const fall: Dot443[] = [];
  const TAU_F = 0.34;
  for (let j = 0; j < 12; j++) {
    const tau = TAU_F * frac(j / 12 + t / TAU_F);
    const te = t - tau;
    const on = pouring443(te);
    const s = pt443(MOUTH_A, RH, Math.PI + RHO_RATE * te);
    const y = s[1] - 4.9 * tau * tau + 0.25 * tau * K443.U[1];
    fall.push({
      p: [s[0] + 0.25 * tau * K443.U[0], y, s[2]],
      vis: on && y > 1.78,
    });
  }

  const river: Dot443[] = [];
  for (let line = 0; line < 10; line++) {
    const x = RIVER_X[line >> 1]!;
    const y = RIVER_Y[line & 1]!;
    for (let j = 0; j < 3; j++) {
      const z = -0.23 + 1.0 * frac(j / 3 + line / 30 + 0.75 * t);
      const p: P3 = [x, y, z];
      river.push({ p, vis: !insideBody(p) });
    }
  }

  const spout: Dot443[] = [];
  for (let j = 0; j < 8; j++) {
    spout.push({ p: [-1.4 - 0.54 * frac(j / 8 + t / 2), 1.77, 0.24 + 0.06 * (j % 2)], vis: true });
  }
  return { rho, pouring: pouring443(t), helix, fall, river, spout };
}
