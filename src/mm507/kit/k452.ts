// 452 복동 펌프 전용 키트 — 결정적 상태 state452(t): 피스톤 높이·속도, 덮개 각 넷, 누적 올림·내림, 물 입자 자리.
// 설계표 docs/mm507-sheets/452.md 의 식 그대로. pb(t) 하나만 시간표, 주기 4 초(0~2 올라감, 2~4 내려감).

const D2R = Math.PI / 180;
const OPEN = -35 * D2R; // 덮개 여는 각 — 아래 끝이 왼쪽으로 기움
const PERIOD = 4; // 주기(초)
const STROKE = 0.70; // 행정
const FRAC = (x: number): number => x - Math.floor(x);
const clamp01 = (x: number): number => Math.min(Math.max(x, 0), 1);

/** 피스톤 밑면 높이 0.95~1.65 */
export function pb452(t: number): number {
  return 0.95 + 0.35 * (1 - Math.cos((Math.PI * t) / 2));
}

/** 피스톤 속도(위로 +), 최대 0.5498 */
export function v452(t: number): number {
  return 0.35 * (Math.PI / 2) * Math.sin((Math.PI * t) / 2);
}

/** 입자 길(꺾은선)과 총 길이 */
interface Path452 {
  pts: readonly (readonly [number, number])[];
  len: number;
}
const PATH_A: Path452 = { pts: [[0.61, 0.34], [0.61, 0.74]], len: 0.4 };
const PATH_RIGHT: Path452 = { pts: [[0.61, 0.78], [0.61, 2.17], [0.56, 2.17]], len: 1.44 };
const PATH_LEFT: Path452 = { pts: [[-0.68, 0.79], [-0.68, 2.1]], len: 1.31 };
const PATH_B: Path452 = { pts: [[-0.68, 2.17], [-0.68, 2.8], [-1.12, 2.8]], len: 1.07 };

/** 길에서 호장거리 s(길이로 나눈 나머지)의 점 */
function at(p: Path452, s: number): [number, number] {
  let d = ((s % p.len) + p.len) % p.len;
  for (let i = 1; i < p.pts.length; i++) {
    const a = p.pts[i - 1]!;
    const b = p.pts[i]!;
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= seg) return [a[0] + ((b[0] - a[0]) * d) / seg, a[1] + ((b[1] - a[1]) * d) / seg];
    d -= seg;
  }
  const e = p.pts[p.pts.length - 1]!;
  return [e[0], e[1]];
}

export interface Dot452 {
  x: number;
  y: number;
  visible: boolean;
}

export interface State452 {
  /** 피스톤 밑면 높이 */
  pb: number;
  /** 피스톤 속도(위로 +) */
  v: number;
  /** 덮개 1~4 각(rad) — 닫힘 0, 열림 −35° */
  phi: [number, number, number, number];
  /** 누적 올림 · 누적 내림 */
  U: number;
  Dd: number;
  aDots: Dot452[];
  rightDots: Dot452[];
  leftDots: Dot452[];
  bDots: Dot452[];
  cylDots: Dot452[];
  fallDots: Dot452[];
}

/** 452 상태 — 동작 절의 모든 값과 입자 자리. t 만의 닫힌 식(역회전·긴 시간 안전). */
export function state452(t: number): State452 {
  const pb = pb452(t);
  const v = v452(t);
  const phi: [number, number, number, number] = [
    OPEN * clamp01(-v / 0.12), // 1 위 흡입 — 내려갈 때
    OPEN * clamp01(v / 0.12), // 2 아래 흡입 — 올라갈 때
    OPEN * clamp01(-v / 0.12), // 3 아래 배출 — 내려갈 때
    OPEN * clamp01(v / 0.12), // 4 위 배출 — 올라갈 때
  ];
  const n = Math.floor(t / PERIOD);
  const tc = t - PERIOD * n;
  const U = n * STROKE + (tc < 2 ? pb - 0.95 : STROKE);
  const Dd = n * STROKE + (tc < 2 ? 0 : 1.65 - pb);
  const Y = U + Dd;
  const down = v < -0.03; // 내려가는 중 — 밸브 1·3 길만 흐름

  const aDots: Dot452[] = []; // 우물 → A 관 아래, 언제나 흐름
  for (let j = 0; j < 5; j++) {
    const [x, y] = at(PATH_A, (j * 0.4) / 5 + 3.5 * Y);
    aDots.push({ x, y, visible: true });
  }
  const rightDots: Dot452[] = []; // A 관 → 밸브 1, 내려갈 때만
  for (let j = 0; j < 12; j++) {
    const [x, y] = at(PATH_RIGHT, (j * 1.44) / 12 + 3.5 * Dd);
    rightDots.push({ x, y, visible: down });
  }
  const leftDots: Dot452[] = []; // 밸브 3 → B 관, 내려갈 때만
  for (let j = 0; j < 11; j++) {
    const [x, y] = at(PATH_LEFT, (j * 1.31) / 11 + 3.5 * Dd);
    leftDots.push({ x, y, visible: down });
  }
  const bDots: Dot452[] = []; // B 관 → 통, 언제나 흐름
  for (let j = 0; j < 9; j++) {
    const [x, y] = at(PATH_B, (j * 1.07) / 9 + 3.5 * Y);
    bDots.push({ x, y, visible: true });
  }
  const cylDots: Dot452[] = []; // 실린더 안, 피스톤과 함께 움직임
  for (const x of [-0.16, 0.16]) {
    for (let j = 0; j < 6; j++) {
      const y = pb - 0.06 - 0.1 * j;
      cylDots.push({ x, y, visible: y > 0.73 });
    }
    for (let j = 0; j < 6; j++) {
      const y = pb + 0.26 + 0.1 * j;
      cylDots.push({ x, y, visible: y < 2.23 });
    }
  }
  const fallDots: Dot452[] = []; // B 주둥이에서 통으로 떨어지는 물줄기
  for (let j = 0; j < 10; j++) {
    const tau = 0.6791 * FRAC(j / 10 + t / 0.6791);
    const ve = v452(t - tau);
    fallDots.push({ x: -1.15 - 0.4 * tau, y: 2.76 - 4.9 * tau * tau, visible: Math.abs(ve) > 0.06 });
  }
  return { pb, v, phi, U, Dd, aDots, rightDots, leftDots, bDots, cylDots, fallDots };
}
