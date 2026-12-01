// 090 자판기의 나선 밀대 — 닫힌 식 모음(three 없음). 설계표 docs/modern100-sheets/090.md 의 구동 절이 원본.
// T=12초 주기. c=mod(t,12), 나선이 돈 정도 n=S((c−1.2)/3) — 1.2~4.2초에 정확히 한 바퀴.

export const T = 12;
export const P = 0.5; // 나선 피치(철사 한 칸)
export const C0 = -0.138558; // 나선 중심선 식의 상수
export const HELIX_R = 0.42; // 중심 반지름(철사 반지름 .022는 모델 쪽)
export const HELIX_Y = 1.802; // 축 중심 y (z는 0)
export const L = 0.92; // 과자 상자 높이
export const E_X = 0.4; // 선반 끝 x
export const E_Y = 1.36; // 선반 윗면 y
export const DROP_T = 3.46679; // 앞 상자 중심이 선반 끝을 지나는 시각
export const BIN_FLOOR = 0.375813; // 통 바닥 y

export const mod = (x: number, n: number): number => ((x % n) + n) % n;
/** 부드러운 이음(0~1로 자른 x²(3−2x)) */
export const S = (x: number): number => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};
export const cyc = (t: number): number => mod(t, T);
/** 나선이 돈 정도 0~1(한 바퀴). 4.2초 뒤에는 1로 유지 */
export const turnN = (t: number): number => S((cyc(t) - 1.2) / 3);

/** 나선 중심선의 로컬 점(helix 그룹 기준, 축은 (y,z)=(0,0)). 각 ψ는 위에서 앞(+z)으로 커진다 */
export const helixLocal = (psi: number): [number, number, number] => [
  C0 + (P * psi) / (2 * Math.PI),
  HELIX_R * Math.cos(psi),
  HELIX_R * Math.sin(psi),
];

/** 뒤쪽 세 과자의 중심 x. j=0~2. 나선과 함께 nP만큼 나아간다 */
export const rearSnackX = (j: number, n: number): number => -1.525 + j * P + n * P;
/** 떨어지기 전 앞 과자의 중심 x */
export const frontRestX = (n: number): number => -0.025 + n * P;
export const SNACK_Y = 1.82; // 서 있는 상자의 중심 y
export const SNACK_Z = -0.16; // 놓인 상자의 중심 z

/** 새 과자(채우기) 자세. r=듦, m=옮김, d=내림. c<8이면 숨김 */
export interface SnackPose {
  x: number;
  y: number; // 중심 y
  z: number;
  rotZ: number;
  s: number;
  visible: boolean;
}
export const newSnackPose = (c: number): SnackPose => {
  const r = S((c - 8) / 0.9);
  const m = S((c - 8.9) / 0.9);
  const d = S((c - 9.8) / 1.1);
  const bottom = 0.9 + 1.44 * r - 0.98 * d;
  return { x: -1.525, y: bottom + L / 2, z: -1.1 + 0.94 * m, rotZ: 0, s: 1, visible: c >= 8 };
};

// ── 맨 앞 과자: 기울기(0~t1) → 낙하(t1~t1+t2) → 놓임 ──
const T1 = 0.62;
const GRAV = 14; // 모형용 중력값
const K_ = Math.sqrt((3 * GRAV) / (2 * L)); // 4.777669
const D_ = Math.cosh(K_ * T1) - 1;
const PHI1 = Math.PI / 6; // 기울기 끝 각 30°
const W1 = ((Math.PI / 6) * K_ * Math.sinh(K_ * T1)) / D_; // 2.774387
const T2 = Math.PI / 3 / W1; // 0.377452
const Q_ = 0.06; // 선반 끝에서의 미끄러짐
// 기울기 끝 중심과 빠르기(식 끝값에서 계산)
const CX1 = E_X + Q_ * Math.cos(PHI1) + (L / 2) * Math.sin(PHI1); // .681962
const CY1 = E_Y - Q_ * Math.sin(PHI1) + (L / 2) * Math.cos(PHI1); // 1.728372
const VX1 = (-Q_ * Math.sin(PHI1) + (L / 2) * Math.cos(PHI1)) * W1; // 1.022006
const VY1 = (-Q_ * Math.cos(PHI1) - (L / 2) * Math.sin(PHI1)) * W1; // −.782270
export const LAND_X = CX1 + VX1 * T2; // 1.067719
export const LAND_Y = CY1 + VY1 * T2 - (GRAV / 2) * T2 * T2; // .435813

/** 맨 앞 과자의 자세. 3.46679초 전에는 nP만큼 밀리고, 뒤에는 기울어 떨어져 통 바닥에 놓인다 */
export const frontSnackPose = (t: number): SnackPose => {
  const c = cyc(t);
  const n = turnN(t);
  const out: SnackPose = { x: 0, y: 0, z: SNACK_Z, rotZ: 0, s: 1, visible: true };
  if (c < DROP_T) {
    out.x = frontRestX(n);
    out.y = SNACK_Y;
    return out;
  }
  const tau = c - DROP_T;
  if (tau < T1) {
    const phi = PHI1 * ((Math.cosh(K_ * tau) - 1) / D_);
    const q = Q_ * (1 - (1 - tau / T1) * (1 - tau / T1));
    out.x = E_X + q * Math.cos(phi) + (L / 2) * Math.sin(phi);
    out.y = E_Y - q * Math.sin(phi) + (L / 2) * Math.cos(phi);
    out.rotZ = -phi;
    return out;
  }
  const u = Math.min(T2, tau - T1);
  if (tau < T1 + T2) {
    out.x = CX1 + VX1 * u;
    out.y = CY1 + VY1 * u - (GRAV / 2) * u * u;
    out.rotZ = -(PHI1 + W1 * u);
    return out;
  }
  // 놓인 뒤: 꺼내기(5.8~6.7) → 오른쪽 끝을 고정한 채 작아져 사라짐(6.7~7.2) → 숨김
  if (c < 7.2) {
    const pull = 0.66 * S((c - 5.8) / 0.9);
    if (c < 6.7) {
      out.x = LAND_X + pull;
    } else {
      const s = 1 - S((c - 6.7) / 0.5);
      out.x = 2.187719 - 0.46 * s;
      out.s = s;
    }
  } else {
    out.visible = false;
  }
  out.y = LAND_Y;
  out.rotZ = -Math.PI / 2;
  return out;
};

/** 이름표 철사점의 x(앞쪽 90° 철사). n=.5에서 한 칸 뒤 철사로 옮겨 감 */
export const wireTipX = (n: number): number => C0 + P * (0.25 + n - (n < 0.5 ? 2 : 3));

/** 빨간 표시 이름표 점(표시 중심 x −.91의 철사 위) */
export const markPoint = (n: number): [number, number, number] => {
  const psi = ((-0.91 - C0) * 2 * Math.PI) / P - 2 * Math.PI * n;
  return [-0.91, HELIX_Y + HELIX_R * Math.cos(psi), HELIX_R * Math.sin(psi)];
};

/** 한 바퀴 원판의 반지름. α는 위=0°, 앞(+z)=90°, 차이는 −180~180°로 맞춘다 */
export const discR = (alphaDeg: number): number => {
  let d = mod(alphaDeg - 90, 360);
  if (d > 180) d -= 360;
  return 0.18 + 0.05 * (1 - S(Math.abs(d) / 25));
};

/** 돌기가 단추를 누른 정도 0~1. dist=min(n,1−n) */
export const bumpDist = (n: number): number => Math.min(n, 1 - n);
/** 단추 뒤쪽 끝의 z(눌리면 .23, 아니면 .18) */
export const buttonZ = (n: number): number => 0.18 + 0.05 * (1 - S(Math.min(1, (360 * bumpDist(n)) / 25)));

/** 꺼내는 문의 열림 각(라디안). 5.4~5.8 열고 7.3~7.8 닫는다 */
export const doorAngle = (t: number): number => {
  const c = cyc(t);
  return (80 * (Math.PI / 180)) * (S((c - 5.4) / 0.4) - S((c - 7.3) / 0.5));
};
