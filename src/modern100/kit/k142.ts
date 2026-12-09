// 142 해를 따라가는 태양광 판 — 식(three 없음). 설계표 docs/modern100-sheets/142.md
// 동쪽 = +z. 해의 각 φ 는 꼭대기에서 동쪽(+z) 쪽으로 +, 판의 각 ρ 는 축(+x) 둘레의 오른손 회전(판이 동쪽으로 기욺).
// 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초: 낮 9초 + 밤 3초). 조작 m(0 고정 ~ 1 따라감)만 상태이고 update 가 1초에 1씩 목표로 보낸다.
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export const T = 12;
export const DAY = 9;
export const NIGHT = 3;
/** 판이 돌 수 있는 한계(±55°) */
export const LIM = 55 * DEG;
/** 아침 해의 각 80° ~ 저녁 −80° */
export const PHI0 = 80 * DEG;
/** 돌림 축의 높이 */
export const AXIS_Y = 1.1;
/** 웜 기어 이 수. 웜은 한 줄이라 웜 한 바퀴에 바퀴가 1/36 바퀴 돈다 */
export const WORM_N = 36;
/** 웜 중심 y(바퀴 피치 반지름 .216 + 웜 피치 반지름 .05 아래) */
export const WORM_Y = AXIS_Y - 0.216 - 0.05;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => a - b * Math.floor(a / b);
/** 부드러운 걸음 S(u) = u²(3 − 2u) */
export const smooth = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};

/** 낮이면 해의 각 φ(라디안), 밤이면 null */
export function phiAt(t: number): number | null {
  const c = mod(t, T);
  if (c >= DAY) return null;
  return PHI0 - (2 * PHI0 * c) / DAY;
}

/** 따라가는 판의 각 ρ_follow(라디안). 낮은 해를 따라 ±55° 에서 멈추고, 밤에는 평평을 지나 아침 쪽으로 돌아간다 */
export function rhoFollowAt(t: number): number {
  const c = mod(t, T);
  if (c < DAY) return clamp(PHI0 - (2 * PHI0 * c) / DAY, -LIM, LIM);
  return -LIM + 2 * LIM * smooth((c - DAY) / NIGHT);
}

/** 판이 받는 빛(0~1) = max(0, cos(φ − ρ)). 밤(φ = null)은 0 */
export function lightFrac(phi: number | null, rho: number): number {
  return phi === null ? 0 : Math.max(0, Math.cos(phi - rho));
}

/** 평평하게 고정한 판이 받는 빛 */
export function flatFrac(phi: number | null): number {
  return phi === null ? 0 : Math.max(0, Math.cos(phi));
}

/** 해의 자리(세계) — 줄 가운데 쪽 x −0.50(검증에서 −1.90 → −0.50: 0단계에서 저녁 해가 나란한 빛줄기와 어긋나 보여서), 축에서 거리 1.9 */
export const SUN_X = -0.5;
export const SUN_R = 1.55; // 설계표 2.0 → 제작 1.9 → 검증 1.55: 0단계 구도를 조여 PC 화면에서 판을 크게(빛줄기 앞 끝 1.3 바로 바깥)
export function sunPos(phi: number): [number, number, number] {
  return [SUN_X, AXIS_Y + SUN_R * Math.cos(phi), SUN_R * Math.sin(phi)];
}

/** 판 넷의 x 범위(남북 방향 축을 따라) */
export const PANEL_X: readonly (readonly [number, number])[] = [
  [-1.42, -0.77],
  [-0.73, -0.08],
  [0.08, 0.73],
  [0.77, 1.42]
];
/** 판 가운데 x */
export const panelCx = (i: number): number => (PANEL_X[i]![0] + PANEL_X[i]![1]) / 2;

/** 낮 시각 c(0~9 초) ↔ 해의 각 φ */
export const phiOfDay = (c: number): number => PHI0 - (2 * PHI0 * c) / DAY;
export const dayOfPhi = (phi: number): number => clamp(((PHI0 - phi) * DAY) / (2 * PHI0), 0, DAY);
/** 「해 자리」 조작: 아침 6시 ~ 저녁 6시(모형 시각) ↔ 낮 시각 c */
export const H_AM = 6;
export const H_PM = 18;
export const dayOfHour = (h: number): number => (clamp(h, H_AM, H_PM) - H_AM) * (DAY / (H_PM - H_AM));
export const hourOfDay = (c: number): number => H_AM + (c * (H_PM - H_AM)) / DAY;

/**
 * 햇빛(나란한 빛줄기 다발). 판 윗면 가운데(로컬 y RAY_H)를 지나 햇빛에 수직인 방향으로 w 만큼 떨어진 줄.
 * 줄의 점 X(d) = 판 가운데 + w·p + d·s  (s = 해 쪽 단위 벡터, p = (0, −sin φ, cos φ)).
 * 판 면과 만나는 곳: d = w·tan δ, 판 위 로컬 z = w / cos δ (δ = φ − ρ). 그래서 판이 비스듬할수록 같은 간격의 줄이 판 위에서 넓게 퍼지고, 바깥 줄은 판을 비켜 간다.
 */
export const RAY_H = 0.156; // 점 중심의 높이(판 윗면 .13 + 점 반지름 .025 + .001)
export const RAY_HALF = 0.63; // 판 테 안쪽 반폭
export const RAY_GAP = 0.25; // 점 간격
export const RAY_DOTS = 9; // 줄마다 점 수
export const RAY_TAIL = 0.5; // 비켜 간 줄이 판 면을 지나 더 가는 길이(끝에서 작아지며 사라진다)
export interface RayCross {
  /** 판 면과 만나는 d */
  d: number;
  /** 판에 닿는가 */
  hit: boolean;
}
export function rayCross(phi: number, rho: number, w: number, out: RayCross): RayCross {
  const dl = phi - rho;
  const c = Math.cos(dl);
  if (c < 0.05) {
    out.d = -1e9;
    out.hit = false;
    return out;
  }
  out.d = w * Math.tan(dl);
  out.hit = Math.abs(w / c) <= RAY_HALF;
  return out;
}
/**
 * 판을 비켜 간 줄의 끝 d. 판 면을 지나 RAY_TAIL 만큼 더 가되, 바닥(y .22)·돌림 축(r .065)·판 옆 모서리(판 두께 + 점 반지름)에 닿으면 거기서 끝낸다.
 * 줄의 로컬 좌표: y_l(d) = (h − w sin δ) + d cos δ, z_l(d) = w cos δ + d sin δ.
 */
export function rayMissEnd(phi: number, rho: number, w: number): number {
  const dl = phi - rho;
  const c = Math.cos(dl);
  const s = Math.sin(dl);
  const sy = Math.cos(phi);
  const sz = Math.sin(phi);
  const by = AXIS_Y + RAY_H * Math.cos(rho) - sz * w;
  let dEnd = Math.max(-RAY_TAIL, (0.22 - by) / sy);
  // 돌림 축
  const q = w - RAY_H * s;
  if (Math.abs(q) < 0.065) dEnd = Math.max(dEnd, -RAY_H * c + Math.sqrt(0.065 * 0.065 - q * q));
  // 판 슬래브(로컬 y .065~.16, |z| ≤ .675 — 점 반지름만큼 넓힘)에 옆으로 들어가는 곳
  const y0 = RAY_H - w * s;
  const z0 = w * c;
  if (c > 1e-6) {
    let lo = (0.065 - y0) / c;
    let hi = (0.16 - y0) / c;
    if (Math.abs(s) > 1e-9) {
      const a = (-0.675 - z0) / s;
      const b = (0.675 - z0) / s;
      lo = Math.max(lo, Math.min(a, b));
      hi = Math.min(hi, Math.max(a, b));
    } else if (Math.abs(z0) > 0.675) hi = lo - 1;
    if (lo <= hi) dEnd = Math.max(dEnd, hi);
  }
  return dEnd;
}

/** 줄의 k 번째 점이 다발 앞(해 쪽 front)에서 판 쪽으로 온 길이 u(0 ~ RAY_GAP·RAY_DOTS) */
export const rayU = (rt: number, k: number): number => mod(0.5 * rt + RAY_GAP * k, RAY_GAP * RAY_DOTS);

/** 조작 섞음 m 을 목표로 1초에 1 만큼 보낸다 */
export function stepMix(m: number, target: number, dt: number): number {
  const d = target - m;
  const s = Math.abs(dt);
  return Math.abs(d) <= s ? target : m + Math.sign(d) * s;
}

/** 소수 한 자리 글(−0.0 을 막는다) */
export const f0 = (v: number): string => String(Math.round(v) + 0);
export const f1 = (v: number): string => (Math.round(v * 10) / 10 + 0).toFixed(1);

/** 낮 시각 c 를 목표로 부드럽게(지수로) 보낸다. 끝에서 아주 가까우면 붙인다 */
export function stepDay(c: number, target: number, dt: number): number {
  const d = target - c;
  if (Math.abs(d) < 1e-3) return target;
  return c + d * (1 - Math.exp(-4 * Math.abs(dt)));
}
