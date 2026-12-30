// 187 레미콘 차의 도는 통 — 식(three 없음). 설계표 docs/modern100-sheets/187.md
// 통은 입구(뒤)가 들리게 13° 기울어 있다. 섞는 방향(+)으로 돌면 나선 날개가 콘크리트를 막힌 앞쪽(낮은 쪽)으로 밀고,
// 반대(−)로 돌면 같은 날개가 콘크리트를 뒤쪽 입구(높은 쪽)까지 끌어올려 밀어낸다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** a 에서 b 로 갈 때 0 → 1 (부드럽게) */
export const ramp = (v: number, a: number, b: number): number => {
  const u = clamp((v - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

export const DEG = Math.PI / 180;
export const TILT = 13; // 통 축 기움(도) — 뒤(입구)가 높다
export const P0: [number, number] = [-0.78, 0.92]; // 통 축의 앞 끝(막힌 쪽)
export const LEN = 1.75; // 통 길이
export const WALL = 0.022; // 통 두께

/** 통 바깥 윤곽의 마디(축 거리 s, 반지름 r) */
const KNOTS: [number, number][] = [
  [0, 0.17],
  [0.05, 0.24],
  [0.2, 0.33],
  [0.45, 0.41],
  [0.65, 0.43],
  [0.9, 0.42],
  [1.15, 0.37],
  [1.4, 0.3],
  [1.6, 0.235],
  [1.75, 0.19]
];
/** 마디를 매끈한 곡선(단조 3차)으로 이은 바깥 윤곽 — 통이 각져 보이지 않게 */
export const PROFILE: [number, number][] = ((): [number, number][] => {
  const n = KNOTS.length;
  const d = KNOTS.slice(1).map((p, i) => (p[1] - KNOTS[i]![1]) / (p[0] - KNOTS[i]![0]));
  const m = KNOTS.map((_, i) => {
    if (i === 0) return d[0]!;
    if (i === n - 1) return d[n - 2]!;
    const a = d[i - 1]!;
    const b = d[i]!;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  const out: [number, number][] = [KNOTS[0]!];
  for (let i = 0; i + 1 < n; i++) {
    const [s0, r0] = KNOTS[i]!;
    const [s1, r1] = KNOTS[i + 1]!;
    const h = s1 - s0;
    for (let j = 1; j <= 5; j++) {
      const u = j / 5;
      const u2 = u * u;
      const u3 = u2 * u;
      out.push([s0 + h * u, (2 * u3 - 3 * u2 + 1) * r0 + (u3 - 2 * u2 + u) * h * m[i]! + (3 * u2 - 2 * u3) * r1 + (u3 - u2) * h * m[i + 1]!]);
    }
  }
  return out;
})();

export function radiusAt(s: number): number {
  const p = PROFILE;
  if (s <= p[0]![0]) return p[0]![1];
  for (let i = 1; i < p.length; i++) {
    if (s <= p[i]![0]) {
      const a = p[i - 1]!;
      const b = p[i]!;
      return lerp(a[1], b[1], (s - a[0]) / (b[0] - a[0]));
    }
  }
  return p[p.length - 1]![1];
}

/** 통 좌표(축 거리 s, 축에서 위로 yl)의 화면 좌표 (x, y) */
export function toWorld(s: number, yl: number): [number, number] {
  const c = Math.cos(TILT * DEG);
  const sn = Math.sin(TILT * DEG);
  return [P0[0] + s * c - yl * sn, P0[1] + s * sn + yl * c];
}

/** 나선 날개: 날개 각 φ = HELIX_K·s + 날개 번호·π + 통 각 (축 +x 둘레 오른쪽 감기) */
export const HELIX_K = (Math.PI * 4) / 1.64;
export const BLADE_S0 = 0.06;
export const BLADE_S1 = 1.7;

export const T = 16; // 자동 시연 주기(초)
export const SPEED_MIX = 60; // 섞기 회전 속도(도/초)
export const SPEED_OUT = 90; // 내보내기 회전 속도(도/초)

/** 자동 시연 회전 속도의 꺾은선 (시각, 도/초) */
const KEYS: [number, number][] = [
  [0, SPEED_MIX],
  [7.4, SPEED_MIX],
  [8.2, 0],
  [8.7, 0],
  [9.2, -SPEED_OUT],
  [13.9, -SPEED_OUT],
  [14.5, 0],
  [15.1, 0],
  [T, SPEED_MIX]
];

export function autoSpeed(t: number): number {
  const ph = ((t % T) + T) % T;
  for (let i = 1; i < KEYS.length; i++) {
    const a = KEYS[i - 1]!;
    const b = KEYS[i]!;
    if (ph <= b[0]) return lerp(a[1], b[1], (ph - a[0]) / (b[0] - a[0]));
  }
  return SPEED_MIX;
}

/** 0 ~ u 초 사이에 돈 각(도) */
function integral(u: number): number {
  let sum = 0;
  for (let i = 1; i < KEYS.length; i++) {
    const a = KEYS[i - 1]!;
    const b = KEYS[i]!;
    if (u <= a[0]) break;
    const end = Math.min(u, b[0]);
    const vEnd = lerp(a[1], b[1], (end - a[0]) / (b[0] - a[0]));
    sum += ((a[1] + vEnd) / 2) * (end - a[0]);
  }
  return sum;
}
const PER_CYCLE = integral(T);

/** 자동 시연 누적 통 각(도) — 시각만의 식 */
export function autoAngle(t: number): number {
  const n = Math.floor(t / T);
  return n * PER_CYCLE + integral(t - n * T);
}

export interface State187 {
  level: number; // 통 안 콘크리트 양 0~1
  chute: number; // 홈통 0 접힘 ~ 1 내림
  pile: number; // 거푸집에 받은 양 0~1
  loading: boolean; // 공장에서 싣는 중
  pouring: boolean; // 홈통으로 나오는 중
}

/** 자동 시연: 싣기(0.2~3.2) → 가며 섞기 → 홈통 내리기 → 내보내기(9.2~13.8) → 홈통 올리기 */
export function autoState(t: number): State187 {
  const ph = ((t % T) + T) % T;
  const load = ramp(ph, 0.2, 3.2);
  const out = clamp((ph - 9.2) / 4.6, 0, 1);
  return {
    level: load * (1 - out),
    chute: ramp(ph, 7.6, 8.8) * (1 - ramp(ph, 14.1, 15.3)),
    pile: out * (1 - ramp(ph, 14.6, 15.9)),
    loading: ph > 0.2 && ph < 3.2,
    pouring: ph > 9.25 && ph < 13.8
  };
}

/** 조작 dir(−100 내보내기 ~ +100 섞기)의 회전 속도(도/초) */
export function speedOf(dir: number): number {
  return (dir / 100) * SPEED_OUT;
}

/** 콘크리트 윗면 높이(화면 y). 0 이면 통 바닥보다 낮아 보이지 않는다 */
export function surfaceY(level: number): number {
  return 0.63 + 0.39 * Math.pow(clamp(level, 0, 1), 0.8);
}
