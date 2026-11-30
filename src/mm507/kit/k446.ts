// 446 데콜의 진동 물기둥 전용 키트 — 상태 표 풀이(쌓임·무너짐)와 시간 t 만의 함수 state446
// 설계표 docs/mm507-sheets/446.md 의 구동·동작 절 그대로. 움직이는 부품은 없고 물만 움직인다.

export const K446 = { X: 0.25, Z: 0.275, H0: 2.75, Q: 0.1, QF: 2, HM: 0.2348, TB: 2, TC: 0.5, DT: 0.005 };

/** 물줄기 반지름 표의 높이 8 곳(위에서 아래로) */
export const JET_Y: number[] = [2.07, 1.9, 1.7, 1.54, 1.5, 1.4, 1.32, 1.252];
/** 445(열림) 반지름 */
export const JET_R_OPEN: number[] = [0.112, 0.1, 0.105, 0.15, 0.175, 0.225, 0.255, 0.27];
/** 446(원뿔) 반지름 */
export const JET_R_CONE: number[] = [0.112, 0.1375, 0.1675, 0.1915, 0.1975, 0.2125, 0.2245, 0.235];

export const N_SUPPLY = 6;
export const N_TROUGH = 24;
export const N_COLUMN = 18;
export const N_JET = 18;
export const N_CURTAIN = 32;
export const N_TAIL = 20;
export const N_DOTS = N_SUPPLY + N_TROUGH + N_COLUMN + N_JET + N_CURTAIN + N_TAIL;

export interface Dot446 {
  x: number;
  y: number;
  z: number;
  vis: boolean;
}

export interface State446 {
  s: number;
  h: number;
  building: boolean;
  q: number;
  dhdt: number;
  jetRadii: number[];
  surfaceY: number;
  /** 입자 N_DOTS 개 — 순서: supply 6, trough 24, column 18, jet 18, curtain 32, tail 20 */
  dots: Dot446[];
}

interface Table {
  s: Float64Array;
  h: Float64Array;
  b: Uint8Array;
  n: number;
}

let table: Table | null = null;

/** 모델을 만들 때 한 번: s 0, h 0, 쌓임에서 시작해 dt 로 풀고, 무너짐→쌓임으로 바뀐 2 번째~3 번째 칸 사이를 한 주기로 쓴다 */
function buildTable(): Table {
  const { Q, QF, HM, TB, TC, DT } = K446;
  let s = 0;
  let h = 0;
  let b = true;
  const ev: number[] = [];
  const S: number[] = [];
  const H: number[] = [];
  const B: number[] = [];
  for (let i = 0; i < 40000 && ev.length < 4; i++) {
    S.push(s);
    H.push(h);
    B.push(b ? 1 : 0);
    if (b && h >= HM) b = false;
    else if (!b && h <= 1e-9) {
      b = true;
      ev.push(i);
    }
    s = b ? Math.min(1, s + DT / TB) : Math.max(0, s - DT / TC);
    h += DT * Q * (1 - QF * (1 - s));
  }
  const a = ev[2]!;
  const n = ev[3]! - a;
  return { s: Float64Array.from(S.slice(a, a + n)), h: Float64Array.from(H.slice(a, a + n)), b: Uint8Array.from(B.slice(a, a + n)), n };
}

function tab(): Table {
  if (table === null) table = buildTable();
  return table;
}

/** 한 주기(초) */
export function period446(): number {
  return tab().n * K446.DT;
}

const mod = (a: number, m: number): number => ((a % m) + m) % m;
const frac = (x: number): number => x - Math.floor(x);

/** 시간 t 의 (s, h, 쌓임) — 이웃 두 칸을 곧게 이음 */
function sh(t: number): { s: number; h: number; building: boolean } {
  const T = tab();
  const f = mod(t, T.n * K446.DT) / K446.DT;
  const i = Math.min(T.n - 1, Math.floor(f));
  const fr = f - i;
  const j = (i + 1) % T.n;
  return { s: T.s[i]! + (T.s[j]! - T.s[i]!) * fr, h: T.h[i]! + (T.h[j]! - T.h[i]!) * fr, building: T.b[i] === 1 };
}

/** 공급을 1 로 본 나가는 물 */
export function qAt446(t: number): number {
  return K446.QF * (1 - sh(t).s);
}

/** 위 통 물 면 높이: 양 끝은 늘 H0 */
export function surfaceAt446(x: number, h: number): number {
  const c = Math.cos((Math.PI * (x - K446.X)) / 0.57);
  return K446.H0 + h * c * c;
}

/** 지금 s 로 곧게 이은 물줄기 반지름 r(y) */
function jetRadiusAt(y: number, radii: number[]): number {
  if (y >= JET_Y[0]!) return radii[0]!;
  const last = JET_Y.length - 1;
  if (y <= JET_Y[last]!) return radii[last]!;
  for (let k = 0; k < last; k++) {
    const y0 = JET_Y[k]!;
    const y1 = JET_Y[k + 1]!;
    if (y <= y0 && y >= y1) {
      const u = (y0 - y) / (y0 - y1);
      return radii[k]! + (radii[k + 1]! - radii[k]!) * u;
    }
  }
  return radii[last]!;
}

export function state446(t: number): State446 {
  const { X, Z } = K446;
  const { s, h, building } = sh(t);
  const q = K446.QF * (1 - s);
  const radii = JET_R_OPEN.map((r0, k) => (1 - s) * r0 + s * JET_R_CONE[k]!);
  const Y = K446.H0 + h;
  const dots: Dot446[] = [];

  // supplyDots — 공급관 끝에서 떨어지는 점
  for (let j = 0; j < N_SUPPLY; j++) {
    const tau = 0.19 * frac(j / 6 + t / 0.19);
    dots.push({ x: -1.45, y: 2.93 - 4.9 * tau * tau, z: Z, vis: true });
  }
  // troughDots — 저수 물길을 오른쪽으로 흐름
  for (let j = 0; j < N_TROUGH; j++) {
    dots.push({ x: -1.45 + 1.4 * frac(j / 24 + 0.18 * t), y: j % 2 === 0 ? 2.59 : 2.67, z: 0.1 + 0.15 * (j % 3), vis: true });
  }
  // columnDots — 위 통 물 면과 함께 올라감
  for (let j = 0; j < N_COLUMN; j++) {
    const x = 0.03 + 0.11 * (j % 5);
    const y = 2.12 + ((j + 0.5) / 18) * (surfaceAt446(x, h) - 2.16);
    dots.push({ x, y, z: j % 2 === 0 ? 0.1 : 0.45, vis: true });
  }
  // jetDots — 구멍에서 나와 판으로 떨어짐, 나온 때의 q 로 보임 결정
  for (let j = 0; j < N_JET; j++) {
    const tau = 0.29 * frac(j / 18 + t / 0.29);
    const y = 2.03 - 1.2 * tau - 4.9 * tau * tau;
    const a = 2 * Math.PI * j * 0.382;
    const r = 0.6 * jetRadiusAt(y, radii);
    dots.push({ x: X + r * Math.cos(a), y, z: Z + r * Math.sin(a), vis: qAt446(t - tau) > 0.15 });
  }
  // curtainDots — 판 가장자리에서 떨어지는 물막
  for (let j = 0; j < N_CURTAIN; j++) {
    const tau = 0.34 * frac(j / 32 + t / 0.34);
    const y = 1.23 - 0.3 * tau - 4.9 * tau * tau;
    const a = 2 * Math.PI * j * 0.382;
    dots.push({ x: X + 0.275 * Math.cos(a), y, z: Z + 0.275 * Math.sin(a), vis: qAt446(t - tau - 0.29) > 0.15 && y > 0.55 });
  }
  // tailDots — 나가는 물길
  for (let j = 0; j < N_TAIL; j++) {
    dots.push({ x: 0.35 + 1.32 * frac(j / 20 + 0.25 * t), y: 0.46, z: 0.1 + 0.17 * (j % 3), vis: true });
  }

  return { s, h, building, q, dhdt: K446.Q * (1 - q), jetRadii: radii, surfaceY: Y, dots };
}
