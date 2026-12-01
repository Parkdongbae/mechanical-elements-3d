// 013 샤프의 심 물림 — 시각만의 식과 집게 모양 식(three 를 쓰지 않는 순수 자료). 설계표 docs/modern100-sheets/013.md.
// q = 꼭지·심 통·집게가 간 거리, r = 고리가 간 거리, λ(lam) = 심이 간 거리. c = q − r 은 집게가 고리에서 빠져나온 거리다.
// c = 0 일 때만 집게가 심을 물고(심은 집게와 함께 간다), c > 0 이면 놓는다.

export const T = 14;
/** 고리가 가는 거리 */
export const A = 0.2;
/** 집게가 고리보다 더 가는 거리 */
export const C = 0.16;
export const OPEN = A + C;

export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** 시작과 끝이 부드러운 0 → 1 (x 는 0~1 로 자른다) */
export const S = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
export const mod = (t: number, m: number): number => ((t % m) + m) % m;

export interface Drive {
  /** 한 주기 안의 시각 */
  p: number;
  /** 몇 번째 누름인가(0~2 는 세 번, 3 은 마지막) */
  n: number;
  /** 그 누름 안의 시각 */
  x: number;
  fin: boolean;
  q: number;
  r: number;
  lam: number;
  c: number;
  capForce: boolean;
  leadForce: boolean;
  springPush: boolean;
  rubberHold: boolean;
  spread: boolean;
}

export function newDrive(): Drive {
  return { p: 0, n: 0, x: 0, fin: false, q: 0, r: 0, lam: 0, c: 0, capForce: false, leadForce: false, springPush: false, rubberHold: false, spread: false };
}

/** 꼭지·집게 q 와 고리 r — x 는 앞쪽 3초짜리 누름 안의 시각 */
function qrAt(x: number, out: { q: number; r: number }): void {
  if (x < 0.3) {
    out.q = 0;
    out.r = 0;
  } else if (x < 0.8) {
    out.q = A * S((x - 0.3) / 0.5);
    out.r = out.q;
  } else if (x < 1.2) {
    out.q = A + C * S((x - 0.8) / 0.4);
    out.r = A;
  } else if (x < 1.6) {
    out.q = OPEN;
    out.r = A;
  } else if (x < 2.1) {
    const s = S((x - 1.6) / 0.5);
    out.q = OPEN - A * s;
    out.r = A - A * s; // 돌아올 때 고리는 min(q, A) 가 아니라 이 식(c = 0.16 이 그대로 유지됨)
  } else if (x < 2.5) {
    out.q = C * (1 - S((x - 2.1) / 0.4));
    out.r = 0;
  } else {
    out.q = 0;
    out.r = 0;
  }
}

const tmp = { q: 0, r: 0 };

/** 시각 t(초)만으로 정해지는 움직임. out 을 채워 돌려준다 */
export function drive(t: number, out: Drive = newDrive()): Drive {
  const p = mod(t, T);
  out.p = p;
  if (p < 9) {
    const n = Math.floor(p / 3);
    const x = p - 3 * n;
    qrAt(x, tmp);
    out.n = n;
    out.x = x;
    out.fin = false;
    out.q = tmp.q;
    out.r = tmp.r;
    out.lam = x < 0.3 ? n * A : x < 0.8 ? n * A + tmp.q : (n + 1) * A;
    out.capForce = x > 0.15 && x < 1.6;
    out.leadForce = false;
    out.springPush = x > 1.6 && x < 2.5;
    out.rubberHold = out.springPush;
    out.spread = x > 0.8 && x < 1.2;
  } else {
    const x = p - 9;
    // 1.2~3.4 는 다 벌어진 채(심을 넣는 동안), 3.4 부터는 돌아오는 표를 1.8 만큼 당겨 쓴다
    const xe = x <= 1.6 ? x : x < 3.4 ? 1.6 : x - 1.8;
    qrAt(xe, tmp);
    out.n = 3;
    out.x = x;
    out.fin = true;
    out.q = tmp.q;
    out.r = tmp.r;
    out.lam = x < 0.3 ? 3 * A : x < 0.8 ? 3 * A + tmp.q : x < 1.4 ? 4 * A : 4 * A * (1 - S((x - 1.4) / 1.8));
    out.capForce = x > 0.15 && x < 3.4;
    out.leadForce = x > 1.3 && x < 3.2;
    out.springPush = x > 3.4 && x < 4.3;
    out.rubberHold = out.springPush;
    out.spread = x > 0.8 && x < 1.2;
  }
  out.c = out.q - out.r;
  return out;
}

/** 화면에 쓰는 「지금」 글 */
export function nowText(d: Drive): string {
  const { x, fin } = d;
  if (fin && x >= 1.4 && x < 3.2) return '꼭지를 누른 채 심을 넣는 중';
  if (x < 0.3) return '준비';
  if (x < 0.8) return '심과 함께 앞으로';
  if (x < 1.2) return '집게가 벌어지는 중';
  const back0 = fin ? 3.4 : 1.6;
  if (x < back0) return '심을 놓은 채 기다림';
  if (x < back0 + 0.5) return '집게와 고리가 뒤로';
  if (x < back0 + 0.9) return '집게를 다시 조이는 중';
  return '다시 물었음';
}

/** 꼭지를 누른 횟수 */
export function pressCount(d: Drive): number {
  if (!d.fin) return d.n + (d.x >= 0.8 ? 1 : 0);
  return d.p < 9.8 ? 3 : 4;
}

// ───────────── 집게 모양 ─────────────
export const JAW_L = 0.95;
/** 집게 한 갈래가 차지하는 각(중심에서 ±) */
export const JAW_HALF_DEG = 57;
export const JAW_ALPHA_DEG = [0, 120, 240] as const;

/** 바깥 윤곽 R(ξ) */
export function jawR(xi: number): number {
  if (xi <= 0.34) return 0.18;
  if (xi < 0.46) return 0.18 + ((xi - 0.34) / 0.12) * (0.2496 - 0.18);
  if (xi < 0.8) return 0.3 + 0.18 * (xi - 0.74);
  return 0.3108;
}

/** 안쪽 윤곽 */
export function jawRin(xi: number): number {
  if (xi <= 0.58) return 0.09;
  if (xi < 0.62) return 0.09 - ((xi - 0.58) / 0.04) * 0.04;
  return 0.05;
}

/** 외팔보 식으로 줄인 휨 모양 h(u), u = ξ/0.95 (뿌리의 움직임과 기울기는 0) */
export const jawH = (u: number): number => (3 * u * u - u * u * u) / 2;

/** c 만큼 빠져나왔을 때 고리 앞 모서리(ξ = 0.74 − c)에서 벌어짐이 정확히 0.18c 가 되게 하는 크기 */
export function jawW(c: number): number {
  if (c < 1e-9) return 0;
  return (0.18 * c) / jawH((0.74 - c) / JAW_L);
}

/** 고리의 안쪽 원뿔 반지름 — 집게 뿌리에서 잰 자리 ξ (고리는 ξ 0.58 − c ~ 0.74 − c 에 걸침). 범위 밖이면 null */
export function ringInner(xi: number, c: number): number | null {
  const a = 0.58 - c;
  const b = 0.74 - c;
  if (xi < a - 1e-12 || xi > b + 1e-12) return null;
  return 0.3 + 0.18 * (xi - b);
}
