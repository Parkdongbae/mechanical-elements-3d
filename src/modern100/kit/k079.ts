// 079 자동문 — 시각만의 닫힌 식. 설계표 docs/modern100-sheets/079.md 의 「구동」·「이 달린 띠와 바퀴」 를 그대로 옮긴다.
// 주기 T = 15초. d = 문 한 짝이 열린 거리(0~0.70), P(s) = 띠 길의 점.

/** 0~1 로 자른 매끈한 완급 S(x) = x²(3−2x) */
export const S = (x: number): number => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/** 이 사이 거리(피치) */
export const PITCH = 0.05;
/** 바퀴의 이골 수 */
export const GROOVES = 16;
/** 피치 반지름 rp = 16p/(2π) */
export const RP = (GROOVES * PITCH) / (2 * Math.PI); // 0.1273239545…
/** 띠 한 바퀴 길이 = 4·1.70 + 2π·rp = 정확히 152칸 */
export const LOOP = 152 * PITCH; // 7.60
/** 바퀴 중심 x(±), y */
export const CX = 1.7;
export const CY = 2.72;
/** 곧은 가닥 길이(왼쪽 접점에서 오른쪽 접점까지) */
export const CSTRAIGHT = 2 * CX; // 3.40
/** 굴림 바퀴 반지름(문이 레일 위를 구른다) */
export const ROLL_R = 0.07;

/** 문 한 짝이 열린 거리 d(0~0.70). c = 시각만의 닫힌 식 안의 시각(0~15) */
export const poseD = (c: number): number => {
  if (c < 1.6) return 0;
  if (c < 3.0) return 0.7 * S((c - 1.6) / 1.4); // 열림
  if (c < 7.3) return 0.7; // 열려 있음
  if (c < 7.7) return 0.7 - 0.4375 * (c - 7.3) * (c - 7.3); // 닫히기 시작(끝 0.63)
  if (c < 8.6) return 0.63 - 0.35 * (c - 7.7); // 닫히는 중(8.57초에 알아챔)
  if (c < 8.8) return 0.315 - 0.35 * (c - 8.6) + 0.875 * (c - 8.6) * (c - 8.6); // 멈추는 중(8.8에 속도 0)
  if (c < 8.9) return 0.28; // 멈춤
  if (c < 10.1) return 0.28 + 0.42 * S((c - 8.9) / 1.2); // 다시 열림
  if (c < 12.5) return 0.7; // 열려 있음
  return 0.7 * (1 - S((c - 12.5) / 2.1)); // 닫힘(14.6 뒤 0)
};

/** 사람 표시의 z(앞이 +z, x는 늘 0) */
export const personZ = (c: number): number => {
  if (c < 2) return 1.5 - 0.7 * S((c - 0.4) / 1.6);
  if (c < 6.2) return 0.8 - 2.15 * S((c - 3.1) / 3.1);
  if (c < 10.2) return -1.35 + 0.55 * S((c - 8.1) / 0.8);
  return -0.8 + 2.3 * S((c - 10.2) / 2.4);
};

/** 센서가 알아챘는가(|z| < 1.0) */
export const seenOf = (z: number): boolean => Math.abs(z) < 1.0;

/** 띠 길의 점 P(s): s = mod(s, 7.60), 시계 방향. 회전은 z축(가는 방향이 로컬 +x, 바깥쪽이 로컬 +y) */
export const pathPoint = (s: number): { x: number; y: number; rz: number } => {
  const u = ((s % LOOP) + LOOP) % LOOP;
  if (u < CSTRAIGHT) return { x: -CX + u, y: CY + RP, rz: 0 }; // 위 가닥(+x로 감)
  if (u < CSTRAIGHT + Math.PI * RP) {
    const f = (u - CSTRAIGHT) / RP;
    return { x: CX + RP * Math.sin(f), y: CY + RP * Math.cos(f), rz: -f };
  }
  if (u < 4 * CX + Math.PI * RP) return { x: CX - (u - 2 * CX - Math.PI * RP), y: CY - RP, rz: -Math.PI }; // 아래 가닥(−x로 감)
  const f = (u - (4 * CX + Math.PI * RP)) / RP;
  return { x: -CX - RP * Math.sin(f), y: CY - RP * Math.cos(f), rz: -Math.PI - f };
};

/** 이 k의 길이: s = 0.05k + d (d = 0에서 이·이골 위상이 이미 맞다) */
export const toothS = (k: number, d: number): number => PITCH * k + d;

/** 흰 표시의 이 번호(0.50마다, 마지막 간격만 0.60) */
export const MARK_K: number[] = Array.from({ length: 15 }, (_, i) => 5 + 10 * i);

/** 열림/닫힘 화살표가 보이는 때(초). [열림1, 열림2, 닫힘1, 닫힘2] */
export const ARROW_WINDOWS = {
  open: [
    [1.65, 2.95],
    [8.95, 10.05]
  ],
  close: [
    [7.35, 8.75],
    [12.55, 14.55]
  ]
} as const;

/** 지금 창이 열려 있는가 */
export const inWindows = (c: number, wins: readonly (readonly [number, number])[]): boolean =>
  wins.some(([a, b]) => c >= a && c <= b);
