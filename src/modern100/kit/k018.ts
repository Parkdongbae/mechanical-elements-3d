// 018 쇼핑 카트의 바퀴 — 시각 t 만의 닫힌 식(three 를 쓰지 않는 순수 계산). 설계표 docs/modern100-sheets/018.md.
// 평면 좌표 X = x, Y = −z(반시계 +). 각 a 방향은 세계에서 (cos a, 0, −sin a), 그룹의 rotation.y = a 와 같다.
// 카트는 돌지 않고 삼각형 길(한 다리 4초)을 따라 움직이고, 갈래는 축 둘레로 α = ψ + π + θ 로 돈다.

export const PERIOD = 12;
export const LEG_T = 4;
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** 시작과 끝이 부드러운 0 → 1 */
export const S = (u: number): number => u - Math.sin(TAU * u) / TAU;

/** 크기 한 벌 — e·R·L 만 주고 T₀(고정점)과 W(한 다리의 구른 거리)는 만들 때 계산한다 */
export interface Cfg {
  /** 비껴난 거리 */
  e: number;
  /** 바퀴 반지름 */
  R: number;
  /** 한 다리의 길이 */
  L: number;
  /** 다리 시작의 T = tan(θ/2) */
  T0: number;
  /** 한 다리가 끝날 때까지 구른 거리 */
  W: number;
}

/** θ₀ = −120° + 다리 끝의 θ 를 40번 되풀이해 고정점을 찾는다(다리마다 T₀ 가 같아야 이어진다) */
export function makeCfg(e: number, R: number, L: number): Cfg {
  let th0 = -120 * DEG;
  for (let i = 0; i < 40; i++) th0 = -120 * DEG + 2 * Math.atan(Math.tan(th0 / 2) * Math.exp(-L / e));
  const T0 = Math.tan(th0 / 2);
  const T1 = T0 * Math.exp(-L / e);
  return { e, R, L, T0, W: L + e * Math.log((1 + T1 * T1) / (1 + T0 * T0)) };
}

export interface Drive {
  /** 한 주기 안의 시각 0~12 */
  c: number;
  /** 다리 번호 0~2 */
  k: number;
  /** 다리 안의 시각 0~4 */
  q: number;
  /** 민 방향(0°·120°·240°) */
  psi: number;
  /** 이 방향으로 민 거리 */
  s: number;
  /** 미는 중(화살표를 보이는 때) */
  mv: boolean;
  /** 축 바로 뒤에서 벗어난 각(0 이 바로 뒤, 음수) */
  theta: number;
  /** 갈래의 세계 각 = swivel 의 rotation.y */
  alpha: number;
  /** 바퀴가 구른 거리(누적) */
  w: number;
  /** 축의 평면 자리 (X, Y) — 세계 자리는 (px, 0, −py) */
  px: number;
  py: number;
  /** 비껴나지 않은(주황) 바퀴가 구른 몫: −(X 로 간 거리)/R 를 이어 더한 값 */
  rb: number;
}

export function newDrive(): Drive {
  return { c: 0, k: 0, q: 0, psi: 0, s: 0, mv: false, theta: 0, alpha: 0, w: 0, px: 0, py: 0, rb: 0 };
}

/** −π ~ π 로 접는다 */
export const wrapPi = (a: number): number => a - TAU * Math.floor((a + Math.PI) / TAU);

/** 학생이 정한 방향으로 미는 동안의 시작 상태(밀기 시작 순간의 상태를 이어 받는다) */
export interface ManBase {
  px: number;
  py: number;
  alpha: number;
  w: number;
  rb: number;
  /** 밀기 시작 시각 */
  t0: number;
}

/** 단계마다 카트(축)가 화면에서 움직이는 상자(평면 |X| ≤ bx, |Y| ≤ by). 넘어서 간 만큼은 카트가 아니라 바닥 무늬가 흐른다 */
export const BOUND: readonly (readonly [number, number])[] = [
  [0.8, 0.8],
  [0.95, 0.75],
  [0.55, 0.8]
];
/** 밀기 시작 후 속도가 0 에서 일정해지기까지 걸리는 시간 */
export const MAN_RAMP = 1;

/**
 * 학생이 정한 방향 ψ 로 계속 밀 때의 움직임(자동 움직임과 같은 식 dθ/ds = −sin θ / e, ẇ = ṡ·cos θ).
 * 시작 상태 b 의 각에서 θ₀ = α − ψ − π 를 이어 받아 T = T₀·exp(−s/e), θ = 2·atan(T). 시각 t 와 b, ψ 만으로 정해진다.
 * 민 거리 s 는 속도가 0 에서 V = L/4 까지 1초 동안 늘고 그 뒤는 일정하다(자리는 제한 없이 이어지고, 화면에 그리는 쪽에서 상자로 자른다).
 */
export function manDrive(t: number, cfg: Cfg, b: ManBase, psi: number, out: Drive): Drive {
  const tau = Math.max(0, t - b.t0);
  const g = tau < MAN_RAMP ? (tau * tau) / (2 * MAN_RAMP) : tau - MAN_RAMP / 2;
  const s = (cfg.L / 4) * g;
  const lim = Math.PI - 0.05; // 바퀴가 바로 앞(θ = ±180°)이면 힘이 0 이라 돌지 않으므로 조금 비껴 놓는다
  const th0 = Math.max(-lim, Math.min(lim, wrapPi(b.alpha - psi - Math.PI)));
  const T0 = Math.tan(th0 / 2);
  const T = T0 * Math.exp(-s / cfg.e);
  const theta = 2 * Math.atan(T);
  const cp = Math.cos(psi);
  out.c = 0;
  out.k = 0;
  out.q = tau;
  out.psi = psi;
  out.s = s;
  out.mv = true;
  out.theta = theta;
  out.alpha = psi + Math.PI + theta;
  out.w = b.w + s + cfg.e * Math.log((1 + T * T) / (1 + T0 * T0));
  out.px = b.px + s * cp;
  out.py = b.py + s * Math.sin(psi);
  out.rb = b.rb - (s * cp) / cfg.R;
  return out;
}

/** 자동 움직임으로 돌아올 때, 직접 움직이던 상태에서 자동 상태로 부드럽게 잇는다(sm 0 → 1). 바퀴 무늬는 5칸마다 같으므로 그만큼씩 접는다 */
export function blendDrive(
  out: Drive,
  from: { px: number; py: number; alpha: number; w: number; rb: number },
  cfg: Cfg,
  sm: number
): Drive {
  const k = 1 - sm;
  const per = (TAU * cfg.R) / 5;
  const fold = (d: number): number => d - per * Math.round(d / per);
  out.px = from.px * k + out.px * sm;
  out.py = from.py * k + out.py * sm;
  out.alpha += wrapPi(from.alpha - out.alpha) * k;
  out.w += fold(from.w - out.w) * k;
  out.rb += fold((from.rb - out.rb) * cfg.R) / cfg.R * k;
  out.theta = wrapPi(out.alpha - out.psi - Math.PI);
  return out;
}

/** 삼각형 길의 꼭짓점(평면). V₀ = (−L/2, −h), V₁ = (L/2, −h), V₂ = (0, h), h = L√3/4 */
export function legCorner(cfg: Cfg, k: number): [number, number] {
  const h = (cfg.L * Math.sqrt(3)) / 4;
  const v: [number, number][] = [
    [-cfg.L / 2, -h],
    [cfg.L / 2, -h],
    [0, h]
  ];
  return v[k]!;
}

/** s 에서의 T = tan(θ/2) */
export const Tof = (cfg: Cfg, s: number): number => cfg.T0 * Math.exp(-s / cfg.e);

/** 시각 t(초)만으로 정해지는 움직임. out 을 채워 돌려준다 */
export function drive(t: number, cfg: Cfg, out: Drive): Drive {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  const k = Math.min(2, Math.floor(c / LEG_T));
  const q = c - LEG_T * k;
  const psi = (k * TAU) / 3;
  const s = cfg.L * S(clamp01((q - 0.8) / 3.0));
  const T = Tof(cfg, s);
  const theta = 2 * Math.atan(T);
  const w = k * cfg.W + s + cfg.e * Math.log((1 + T * T) / (1 + cfg.T0 * cfg.T0));
  const [vx, vy] = legCorner(cfg, k);
  out.c = c;
  out.k = k;
  out.q = q;
  out.psi = psi;
  out.s = s;
  out.mv = q > 0.85 && q < 3.75;
  out.theta = theta;
  out.alpha = psi + Math.PI + theta;
  out.w = w;
  out.px = vx + s * Math.cos(psi);
  out.py = vy + s * Math.sin(psi);
  out.rb = -(out.px + cfg.L / 2) / cfg.R;
  return out;
}

/** 한 주기의 길: 다리마다 s 를 60등분한 점(평면 X, Y, 닫힌 고리). contact 이면 닿는 점(축에서 e 만큼 α 쪽) */
export function cyclePath(cfg: Cfg, contact: boolean): [number, number][] {
  const out: [number, number][] = [];
  const N = 60;
  for (let k = 0; k < 3; k++) {
    const psi = (k * TAU) / 3;
    const [vx, vy] = legCorner(cfg, k);
    for (let i = 0; i < N; i++) {
      const s = (cfg.L * i) / N;
      const alpha = psi + Math.PI + 2 * Math.atan(Tof(cfg, s));
      const px = vx + s * Math.cos(psi);
      const py = vy + s * Math.sin(psi);
      out.push(contact ? [px + cfg.e * Math.cos(alpha), py + cfg.e * Math.sin(alpha)] : [px, py]);
    }
  }
  return out;
}
