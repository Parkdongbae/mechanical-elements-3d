// 163 노트북의 식힘 날개 — 식(three 없음). 설계표 docs/modern100-sheets/163.md
// 팬은 계속 1080°/초로 돌고, 열 점 3개는 칩 → 파이프 → 날개 경로를 0.25칸/초로 되풀이 이동한다. 소리 없음.
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const FAN_DEG_PER_S = 1080;  // 팬 각속도(도/초) — 3 회전/초
export const DOT_SPEED = 0.25;      // 열 점 속도(칸/초)
export const PIPE_Y = 0.384;        // 파이프 중심 y(칸)
export const PIPE_R = 0.022;        // 파이프 반지름(칸)
export const DOT_R = 0.006;         // 열 점 반지름(칸)
export const DOT_Y = PIPE_Y + PIPE_R + DOT_R; // 열 점 중심 y — 파이프 위 면에 접한다
export const LOOP_PERIOD = 2.0673;  // 경로 주기(초) — 검산값

/** 열 점 경로: 칩 위 → 파이프 → 날개 안 위로 */
export const PATH: [number, number][] = [
  [-0.1, 0.412],
  [0.34, 0.412],
  [0.4, 0.46]
];
export const PATH_LEN = PATH.reduce((s, p, i) => (i === 0 ? 0 : s + Math.hypot(p[0] - (PATH[i - 1] as [number, number])[0], p[1] - (PATH[i - 1] as [number, number])[1])), 0);

/** 경로 위 길이 s(칸) → 점 */
export function pathPoint(s: number): [number, number] {
  let d = mod(s, PATH_LEN);
  for (let i = 1; i < PATH.length; i++) {
    const a = PATH[i - 1] as [number, number];
    const b = PATH[i] as [number, number];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= seg) {
      const k = d / seg;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    }
    d -= seg;
  }
  return PATH[PATH.length - 1] as [number, number];
}
/** 팬 각(도) — 계속 반시계 */
export const fanAngle = (t: number): number => mod(FAN_DEG_PER_S * t, 360);
/** 열 점 i(0~2) 의 자리 — 주기 PATH_LEN/DOT_SPEED 로 되풀이 (경로 y = 점 중심) */
export function dotPos(t: number, i: number): [number, number] {
  return pathPoint(DOT_SPEED * t + (i * PATH_LEN) / 3);
}
