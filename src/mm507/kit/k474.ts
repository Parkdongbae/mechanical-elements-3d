// 474 헤론의 증기 공 전용 키트 — 상수·관/팔 점목록·증기 점의 닫힌 식
// 설계표 docs/mm507-sheets/474.md 「키트 추가」 절 그대로. 공의 각 θ = OMEGA·t 하나만 시간표.

type P3 = [number, number, number];

export const K474 = {
  /** 공 중심 높이(세계 y) */
  CY: 1.69,
  /** 솥 축선 z */
  ZC: 0.27,
  /** 축 그룹 y 회전(도) — 로컬 +z 가 오른쪽 앞 */
  PSI: 35,
  /** 공 반지름 */
  RB: 0.38,
  /** 공 각속도(rad/s, 72°/초 = 한 바퀴 5초, 앞에서 보아 반시계) */
  OMEGA: 0.4 * Math.PI,
  /** 증기가 뿜어 나가는 속도 */
  VJ: 1.5
} as const;

/** 증기 관 점목록(q = +1 앞) — TubeGeometry 용. 아래 끝 세계 y 0.99(뚜껑에 박힘), 꺾인 끝 z 0.355 */
export const PIPE_PTS474: P3[] = [
  [0, -0.7, 0.455],
  [0, -0.45, 0.455],
  [0, -0.2, 0.455],
  [0, -0.05, 0.455],
  [0, -0.0309, 0.4512],
  [0, -0.0146, 0.4404],
  [0, -0.0038, 0.4241],
  [0, 0, 0.405],
  [0, 0, 0.38],
  [0, 0, 0.355]
];

/** 굽은 팔 점목록 — 로컬 +x 로 나와 끝이 −y 로 직각으로 굽음. 시작 0.365(공에 박힘), 끝 (0.57, −0.14) */
export const ARM_PTS474: P3[] = [
  [0.365, 0, 0],
  [0.45, 0, 0],
  [0.53, 0, 0],
  [0.5453, -0.003, 0],
  [0.5583, -0.0117, 0],
  [0.567, -0.0247, 0],
  [0.57, -0.04, 0],
  [0.57, -0.09, 0],
  [0.57, -0.14, 0]
];

const DEG = Math.PI / 180;
const frac = (x: number): number => x - Math.floor(x);

export interface Jet474 {
  /** 축 그룹 로컬 좌표 */
  x: number;
  y: number;
  /** 나온 뒤 지난 시간(0~0.35) — 크기 scale = 1 + 2.5·tau */
  tau: number;
  /** 세계 높이 CY + y 가 1.06 미만이면 숨김(뚜껑 속으로 들어가지 않게) */
  visible: boolean;
}

/** 뿜는 증기(동작 7): 나온 때의 팔 끝(TX, TY)에서 뿜는 쪽 n 으로 곧게 — 팔 끝 속도 ω·(−TY, TX) 보정 포함 */
export function jet474(t: number, k: number, j: number): Jet474 {
  const { OMEGA, VJ, CY } = K474;
  const tau = 0.35 * frac(j / 8 + t / 0.35);
  const a = OMEGA * (t - tau) + 90 * DEG * k;
  const sa = Math.sin(a);
  const ca = Math.cos(a);
  const TX = 0.57 * ca + 0.14 * sa;
  const TY = 0.57 * sa - 0.14 * ca;
  const nx = sa; // 뿜는 쪽(팔 끝이 굽은 방향)
  const ny = -ca;
  const x = TX + tau * (VJ * nx - OMEGA * TY);
  const y = TY + tau * (VJ * ny + OMEGA * TX);
  return { x, y, tau, visible: CY + y >= 1.06 };
}

/** 관 속 증기(동작 4, 축 그룹 로컬): 수직 구간을 오르다 꺾여 관 끝(로컬 z 0.345)까지 */
export function pipeDot474(t: number, j: number, q: number): P3 {
  const d = 0.8 * frac(j / 8 + 0.75 * t);
  if (d < 0.65) return [0, -0.7 + d, q * 0.455];
  const e = (d - 0.65) / 0.15;
  return [0, -0.05 + 0.05 * Math.min(1, 2 * e), q * (0.455 - 0.11 * Math.max(0, e))];
}

/** 팔 속 증기(동작 6, 팔 하위 그룹 로컬): 곧은 구간 → 끝 굽음 원호 → 끝 고리 밖 */
export function armDot474(t: number, i: number): P3 {
  const d = 0.693 * frac(i / 7 + 0.8 * t);
  if (d < 0.53) return [d, 0, 0];
  if (d < 0.593) {
    const b = (d - 0.53) / 0.04;
    return [0.53 + 0.04 * Math.sin(b), -0.04 + 0.04 * Math.cos(b), 0];
  }
  return [0.57, -0.04 - (d - 0.593), 0];
}
