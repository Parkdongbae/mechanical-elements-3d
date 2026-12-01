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
}

export function newDrive(): Drive {
  return { c: 0, k: 0, q: 0, psi: 0, s: 0, mv: false, theta: 0, alpha: 0, w: 0, px: 0, py: 0 };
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
