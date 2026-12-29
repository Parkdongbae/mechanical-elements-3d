// 셈 — 물 높이, 흔들림(용수철과 감쇠로 이은 덩어리들), 열 흐름. 그림을 모르는 순수한 함수만 둔다. 식은 README.md 「힘의 셈」.
// 여기 숫자는 모두 체험용이다. 화면에는 막대와 말로만 보이고, 실제 건물의 값으로 읽히는 단위를 붙이지 않는다.

// ───────── 물 ─────────

/** 관으로 이어진 물은 담아 둔 물의 높이까지만 오른다. 수도꼭지가 그보다 낮으면 나온다 */
export const waterReaches = (tankY: number, tapY: number): boolean => tankY > tapY + 0.02;

// ───────── 한 덩어리 흔들림(건물의 주기 재기) ─────────

/** 층수 → 건물의 주기(초, 체험용). 높을수록 천천히 */
export const towerPeriod = (floors: number): number => 0.35 + 0.15 * floors;
/** 땅의 빠르기 손잡이(1 느림 ~ 5 빠름) → 땅 흔들림의 주기(초, 체험용) */
export const groundPeriod = (v: number): number => [2.0, 1.7, 1.4, 1.1, 0.8][v - 1]!;
const ZETA = 0.09;
/** 땅이 고르게 흔들릴 때 건물이 받는 흔들림 ÷ 땅의 흔들림(자리 잡은 뒤) */
export function transmit(T: number, Tg: number, z = ZETA): number {
  const r = T / Tg;
  const c = (2 * z * r) ** 2;
  return Math.sqrt((1 + c) / ((1 - r * r) ** 2 + c));
}
/** 한 덩어리의 흔들림을 시간에 따라: x = 꼭대기의 자리(땅과 함께 재는 자리) */
export class Swing {
  x = 0;
  v = 0;
  reset(): void {
    this.x = this.v = 0;
  }
  step(dt: number, T: number, g: number, gv: number): void {
    const w = (Math.PI * 2) / T;
    this.v += (w * w * (g - this.x) + 2 * ZETA * w * (gv - this.v)) * dt;
    this.x += this.v * dt;
  }
}

// ───────── 층층이 이은 덩어리(지진에 견디는 건물) ─────────

export const FLOORS = 4;
/** 건물에 단 것 */
export interface Frame4 {
  /** 층 사이의 뻣뻣함(맨 뼈대 = 1) */
  stiff: number;
  /** 층 사이의 감쇠 비율 */
  damp: number;
  /** 면진 받침 */
  iso: boolean;
  /** 받침 둘레에 움직일 틈이 있나 */
  gap: boolean;
  /** 옥상의 큰 추 */
  tmd: boolean;
}
/** 맨 뼈대가 흔들리는 시간(초, 체험용) */
export const T_BARE = 1.0;
const ISO_T = 3.2;
const ISO_Z = 0.12;
/** 틈이 없을 때 받침이 움직일 수 있는 거리(체험용) */
export const STOP = 0.012;
const TMD_M = 0.32;
const TMD_Z = 0.12;
/** 4층이 고른 건물의 첫째 흔들림: w = 2·√(k/m)·sin(π/18) */
const K1 = ((Math.PI * 2) / T_BARE / (2 * Math.sin(Math.PI / 18))) ** 2;
const W1 = (Math.PI * 2) / T_BARE;

/** 자리 0 = 받침 위 바닥판, 1~4 = 층, 5 = 옥상의 추. 모두 땅과 함께 재는 자리다 */
export class Chain {
  x = new Float64Array(FLOORS + 2);
  v = new Float64Array(FLOORS + 2);
  /** 옥상이 받는 흔들림(가속도) */
  acc = 0;
  constructor(readonly o: Frame4) {}
  step(dt: number, g: number, gv: number): void {
    const { x, v, o } = this;
    const k = K1 * o.stiff;
    // 층 사이 감쇠: 첫째 흔들림에서 damp 가 되게
    const c = ((2 * o.damp) / (W1 * Math.sqrt(o.stiff))) * k;
    const f = new Float64Array(FLOORS + 2);
    for (let i = 1; i <= FLOORS; i++) {
      const s = k * (x[i - 1]! - x[i]!) + c * (v[i - 1]! - v[i]!);
      f[i]! += s;
      f[i - 1]! -= s;
    }
    if (o.tmd) {
      const w = W1 * 0.86;
      const s = TMD_M * (w * w * (x[FLOORS]! - x[5]!) + 2 * TMD_Z * w * (v[FLOORS]! - v[5]!));
      f[5]! += s;
      f[FLOORS]! -= s;
    }
    if (o.iso) {
      const M = FLOORS + 1;
      const w = (Math.PI * 2) / ISO_T;
      const d = g - x[0]!;
      let s = M * (w * w * d + 2 * ISO_Z * w * (gv - v[0]!));
      // 틈이 없으면 둘레의 벽에 닿아 땅과 함께 움직인다
      if (!o.gap && Math.abs(d) > STOP) s += K1 * 3 * (d - Math.sign(d) * STOP) + 30 * (gv - v[0]!);
      f[0]! += s;
      v[0]! += f[0]! * dt;
      x[0]! += v[0]! * dt;
    } else {
      x[0] = g;
      v[0] = gv;
    }
    for (let i = 1; i <= FLOORS; i++) {
      v[i]! += f[i]! * dt;
      x[i]! += v[i]! * dt;
    }
    this.acc = f[FLOORS]!;
    if (o.tmd) {
      v[5]! += (f[5]! / TMD_M) * dt;
      x[5]! += v[5]! * dt;
    } else {
      x[5] = x[FLOORS]!;
      v[5] = v[FLOORS]!;
    }
  }
}

/** 땅의 흔들림: 두 가락을 섞고 처음과 끝을 부드럽게. [자리, 빠르기] */
export function quake(t: number, amp: number, Tg: number, len: number): [number, number] {
  if (t <= 0 || t >= len) return [0, 0];
  const e = (s: number): number => Math.min(1, s / 1.2, (len - s) / 1.6);
  const w = (Math.PI * 2) / Tg;
  const at = (s: number): number => amp * Math.max(0, e(s)) * (0.82 * Math.sin(w * s) + 0.3 * Math.sin(w * 0.61 * s + 0.7));
  return [at(t), (at(t + 1e-3) - at(t - 1e-3)) / 2e-3];
}

// ───────── 열 ─────────

/** 겨울 집에서 나가는 열(체험용 칸). 벽으로 나가는 열은 단열 두께에 거꾸로 비례한다 */
export function heat(o: { thick: number; gap: boolean; vent: 0 | 1 }): { wall: number; gap: number; vent: number; all: number } {
  const wall = 40 / o.thick;
  const gap = o.gap ? 20 : 0;
  // 창을 열어 바꾸는 공기 = 24, 열 회수 환기 장치는 그 가운데 많은 몫을 되찾는다
  const vent = o.vent ? 6 : 24;
  return { wall, gap, vent, all: wall + gap + vent };
}
