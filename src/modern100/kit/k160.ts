// 160 벌어지는 스패너 — 식(three 없음). 설계표 docs/modern100-sheets/160.md
// 평면도(floorStand 위, 보드 면 y 0.18). 머리가 오른쪽(+x), 손잡이가 왼쪽. 턱이 너트를 x 방향으로 문다.
// 위턱(고정) 끝면 x 0.9285 · 아래턱(움직임) 앞면 x = 0.4955 + 0.05·(1 − u) + 0.676 — 두 면 사이가 너트 낀폭(0.2431)에 닿는다.
// 엄지 나사(위층 y 0.312~0.372 톱니 원판)가 아래턱 위 이(y 0.30~0.312)를 물어 민다: slide = θ_rad·r.
export const T = 6;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const SLIDE_MAX = 0.05;        // 아래턱 미끄럼(조임 때 뒤로)
export const JAW_BACK0 = 0.4955;      // 눌름 때 아래턱 뒤 끝 x
export const JAW_LEN = 0.676;         // 아래턱 길이
export const FIXED_FACE = 0.9285;     // 위턱 끝면 x (너트 왼편 면)
export const NUT_AF = 0.2431;         // 너트 낀폭(x 방향) — u=1 턱 사이와 같다
export const WORM_R = 0.085;          // 엄지 나사 반지름
export const WORM_X = 0.37;           // 엄지 나사 중심 x
export const WORM_Z = -0.155;         // 엄지 나사 중심 z

/** 자동 시간표: c 0~1.5 조여짐 · 1.5~3.5 조인 상태 · 3.5~5 풀림 · 5~6 열림 쉼 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 1.5) return smooth(c / 1.5);
  if (c < 3.5) return 1;
  if (c < 5) return 1 - smooth((c - 3.5) / 1.5);
  return 0;
}

/** 아래턱 슬라이드: u=1 조임 0 · u=0 열림 +0.05 (앞으로 나가 벌어진다) */
export const slide = (u: number): number => SLIDE_MAX * (1 - clamp(u, 0, 1));

/** 엄지 나사 각(도) — rack 물림: slide = θ_rad·r */
export const wormAngle = (u: number): number => (slide(u) / WORM_R) / DEG;

/** 아래턱 앞면 x (너트 오른편 면) */
export const movingFaceX = (u: number): number => JAW_BACK0 + slide(u) + JAW_LEN;

/** 위턱 끝면 x (고정 — 너트 왼편 면) */
export const fixedFaceX = (): number => FIXED_FACE;

/** 턱 사이(x 방향 — 너트 낀폭) */
export const jawGap = (u: number): number => movingFaceX(u) - fixedFaceX();
