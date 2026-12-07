// 102 블라인드의 줄 잠금 — 운동식, 줄의 길, 손으로 조작할 때의 상태 갱신 (three 없이). 설계표 docs/modern100-sheets/102.md
// 화면 단위의 값이며 실제 값이 아니다. 자동 움직임은 시각 t 만의 닫힌 식(T = 16 초).
// 줄 당긴 양 s(= 블라인드가 올라간 양), 핀 자리 u(0 = 홈 바닥, 1 = 물림), 줄 기울기 ψ(음수 = 가운데 쪽 −x).
export const DEG = Math.PI / 180;
export const PERIOD = 16;
export const S_MAX = 1.0;
/** 잠기기 전에 줄이 미끄러져 내려오는 길이(= 핀이 줄과 함께 움직이는 거리) */
export const BACK = 0.12;
/** 줄이 핀에서 떨어지는 기울기(핀이 바닥일 때 줄을 미는 각) */
export const PSI_C = -4 * DEG;
export const PSI_MIN = -12;
export const PSI_MAX = 8;

// ───────────── 큰 잠금(받침 중심 원점의 로컬 좌표) ─────────────
export const PIN_X = 0.48;
export const PIN_Y0 = -0.16;
export const PIN_R = 0.12;
export const BAR_R = 0.3;
export const CORD_R = 0.035;
/** 줄 중심선이 받침 중심에서 떨어진 거리 */
export const CORD_C = BAR_R + CORD_R;
/** 줄이 핀에 닿는 거리 0.30 + 0.07 + 0.12 */
export const TOUCH = BAR_R + 2 * CORD_R + PIN_R;
export const EXIT_Y = -0.57;
export const START_X = -1.6;
export const L1 = -START_X;
/** ④ 의 길이(출구 아래로 늘어진 줄) — 설계표 0.80 을 전시대 윗면(0.18)을 넘지 않게 줄였다 */
export const TAIL = 0.55;
export const STRAND_Z = 0.045;

// ───────────── 0단계 블라인드 ─────────────
export const BAR_Y0 = 1.0;
export const N_SLAT = 12;
export const PULL_X = 1.15;
export const RAIL_Y = 2.86;

export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
/** S(x) = x²(3 − 2x), x 는 0~1 로 자름 */
export const sm = (x: number): number => {
  const v = clamp(x, 0, 1);
  return v * v * (3 - 2 * v);
};

export interface State {
  s: number;
  u: number;
  psi: number;
  /** 0 = 손 화살표 없음, 1 = 큰 화살표(당김), 2 = 작은 화살표(잡고 있음) */
  hand: number;
  /** 지금 무엇이 일어나는가(PHASES 의 번호) */
  phase: number;
}
export const newState = (): State => ({ s: 0, u: 1, psi: 0, hand: 0, phase: 0 });

export const PHASE_TEXT = [
  '잠김: 손을 놓아도 멈춰 있어요',
  '당겨 올림: 핀이 끌려 내려가 풀려요',
  '줄을 잡고 있어요',
  '손을 놓음: 줄이 핀을 끌어 올려 물려요',
  '잠김: 무게가 줄을 당겨도 멈춰 있어요',
  '가운데 쪽으로 기울여 살짝 당김: 핀이 내려가요',
  '줄이 핀에서 떨어져 블라인드가 내려가요',
  '줄을 곧게 되돌리는 중',
  '손을 놓음: 다시 물려요',
  '잠겨서 줄이 따라오지 않아요',
  '핀이 물고 있어서 기울이기만 해서는 내려가지 않아요. 살짝 당겼다 풀어야 해요',
  '손이 줄을 잡고 있어요',
  '처음 자세로 돌아가는 중'
];
export const PH_LOCK = 0;
export const PH_PULL = 1;
export const PH_HOLD = 2;
export const PH_BITE = 3;
export const PH_LOCK2 = 4;
export const PH_TILTPULL = 5;
export const PH_DOWN = 6;
export const PH_STRAIGHT = 7;
export const PH_BITE2 = 8;
export const PH_LOCKED = 9;
export const PH_LOCKTILT = 10;
export const PH_HANDHOLD = 11;
export const PH_RESET = 12;

/** 자동 움직임 */
export function autoAt(t: number, o: State): State {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  const a = sm((c - 1) / 3);
  const b = sm((c - 4.6) / 0.8);
  const d = sm((c - 8) / 0.6);
  const e = sm((c - 9) / 3);
  const f = sm((c - 12.6) / 0.8);
  const g = sm((c - 12) / 0.5);
  o.s = 1.0 * a - BACK * b + BACK * d - 0.88 * e - BACK * f;
  o.psi = -10 * DEG * d * (1 - g);
  if (c < 1) {
    o.u = 1;
    o.hand = 0;
    o.phase = PH_LOCK;
  } else if (c < 4) {
    o.u = Math.max(0, 1 - a / BACK);
    o.hand = 1;
    o.phase = PH_PULL;
  } else if (c < 4.6) {
    o.u = 0;
    o.hand = 1;
    o.phase = PH_HOLD;
  } else if (c < 5.4) {
    o.u = b;
    o.hand = 0;
    o.phase = PH_BITE;
  } else if (c < 8) {
    o.u = 1;
    o.hand = 0;
    o.phase = PH_LOCK2;
  } else if (c < 8.6) {
    o.u = 1 - d;
    o.hand = 1;
    o.phase = PH_TILTPULL;
  } else if (c < 9) {
    o.u = 0;
    o.hand = 2;
    o.phase = PH_TILTPULL;
  } else if (c < 12) {
    o.u = 0;
    o.hand = 2;
    o.phase = PH_DOWN;
  } else if (c < 12.5) {
    o.u = 0;
    o.hand = 2;
    o.phase = PH_STRAIGHT;
  } else if (c < 12.6) {
    o.u = 0;
    o.hand = 0;
    o.phase = PH_STRAIGHT;
  } else if (c < 13.4) {
    o.u = f;
    o.hand = 0;
    o.phase = PH_BITE2;
  } else {
    o.u = 1;
    o.hand = 0;
    o.phase = PH_LOCK;
  }
  return o;
}

// ───────────── 손으로 조작 ─────────────
export interface Man extends State {
  /** 목표: 손이 줄을 당겨 내린 정도(0~S_MAX), 줄 기울기(라디안) */
  tPull: number;
  tTilt: number;
  /** 이번 걸음에 u 가 바뀐 양(핀이 끌려간 방향) */
  du: number;
}
export const newMan = (): Man => ({ ...newState(), tPull: 0, tTilt: 0, du: 0 });

export const RATE_UP = 1.2;
export const RATE_DOWN = 0.6;
export const RATE_TILT = 40 * DEG;

/** dt 초 동안 상태를 한 걸음 */
export function manStep(m: Man, dt: number): void {
  const dp = RATE_TILT * dt;
  m.psi += clamp(m.tTilt - m.psi, -dp, dp);
  m.du = 0;
  const want = m.tPull - m.s;
  if (want > 1e-6) {
    const ds = Math.min(RATE_UP * dt, want);
    m.s += ds;
    const nu = Math.max(0, m.u - ds / BACK);
    m.du = nu - m.u;
    m.u = nu;
    m.phase = PH_PULL;
  } else if (want < -1e-6) {
    if (Math.abs(m.tTilt - m.psi) > 0.5 * DEG) {
      // 손이 아직 줄을 기울이는 중이라 줄을 놓지 않았다
      m.phase = PH_HANDHOLD;
    } else if (!cordFree(m.u, m.psi)) {
      // 줄이 핀에 닿아 있다: 위로 가는 줄이 핀을 끌어 올려 문다
      if (m.u < 1 - 1e-9) {
        const ds = Math.min(RATE_UP * dt, -want, BACK * (1 - m.u));
        m.s -= ds;
        m.u = Math.min(1, m.u + ds / BACK);
        m.du = ds / BACK;
        m.phase = PH_BITE;
      } else {
        m.phase = m.psi <= PSI_C ? PH_LOCKTILT : PH_LOCKED;
      }
    } else {
      // 줄이 핀에서 떨어져 있다: 핀은 제 무게로 홈 바닥까지 내려가고 블라인드가 내려간다
      dropPin(m, dt);
      m.s -= Math.min(RATE_DOWN * dt, -want);
      m.phase = PH_DOWN;
    }
  } else {
    if (m.u > 1e-9 && cordFree(m.u, m.psi)) dropPin(m, dt);
    m.phase = m.u >= 1 - 1e-9 ? PH_LOCK : Math.abs(m.psi) > DEG ? PH_HANDHOLD : PH_HOLD;
  }
  m.s = clamp(m.s, 0, S_MAX);
  m.hand = m.tPull > m.s + 0.002 ? 1 : Math.abs(m.psi) > DEG ? 2 : 0;
}

/** 움직임이 멈출 때까지 한꺼번에(정지 중에 조작해도 바로 화면에 나온다) */
export function manSettle(m: Man): void {
  for (let i = 0; i < 1500; i++) {
    const s0 = m.s;
    const u0 = m.u;
    const p0 = m.psi;
    manStep(m, 1 / 60);
    if (Math.abs(m.s - s0) + Math.abs(m.u - u0) + Math.abs(m.psi - p0) < 1e-9) break;
  }
}

// ───────────── 블라인드 ─────────────
export const barY = (s: number): number => BAR_Y0 + s;
/** 살 i(1~12)의 높이: 위에서 매달린 자리와 아래 막대 위에 쌓인 자리 중 높은 쪽 */
export const slatY = (i: number, yb: number): number => Math.max(2.85 - 0.18 * i, yb + 0.044 + (N_SLAT - i) * 0.02);
export const heightPct = (yb: number): number => Math.round((100 * (yb - 0.51)) / 1.52);

// ───────────── 큰 잠금: 핀과 줄의 길 ─────────────
export const pinY = (u: number): number => PIN_Y0 + 0.12 * u;

/** 줄이 받침을 떠나는 각 φ(받침 중심에서 본 접점의 방향). 핀이 줄을 밀어 받침에 더 감기게 한다 */
export function phiOf(u: number, psi: number): number {
  const yp = pinY(u);
  const D = Math.hypot(PIN_X, yp);
  const th = Math.atan2(yp, PIN_X);
  // 핀이 줄을 물고 있으면(D < TOUCH) 줄은 핀과 받침 사이에 끼어 있어 아래에서 기울여도 빠져나가지 못한다(핀을 뚫고 지나가지 않게)
  if (D < TOUCH) return th;
  return Math.min(psi, th + Math.acos(Math.min(1, TOUCH / D)));
}

/** 줄이 핀에서 떨어져 있는가: 핀이 줄을 물지 않았고(D ≥ TOUCH) 줄이 핀이 미는 각보다 가운데 쪽으로 기울었다.
 *  핀이 바닥(u 0)일 때는 ψ ≤ ψc(−4°)와 같다. 물린 채(u > 0.5)로는 기울여도 줄이 빠지지 않는다 */
export function cordFree(u: number, psi: number): boolean {
  const yp = pinY(u);
  const D = Math.hypot(PIN_X, yp);
  if (D < TOUCH) return false;
  return psi < Math.atan2(yp, PIN_X) + Math.acos(Math.min(1, TOUCH / D)) + 0.05 * DEG;
}

/** 줄에서 떨어진 핀이 제 무게로 홈 바닥으로 내려간다(마찰로 끌리는 것이 아니므로 du 는 0 으로 둔다) */
export const PIN_FALL = 3;
function dropPin(m: Man, dt: number): void {
  m.u = Math.max(0, m.u - PIN_FALL * dt);
}

export interface Cord {
  phi: number;
  psi: number;
  larc: number;
  l3: number;
  /** ③ 의 시작(받침에서 줄이 떠나는 점) */
  x3: number;
  y3: number;
  /** ④ 의 시작(출구 높이) */
  x4: number;
  y4: number;
  /** ④ 의 끝(손잡이 추가 달린 곳) */
  x5: number;
  y5: number;
  total: number;
}
export const newCord = (): Cord => ({ phi: 0, psi: 0, larc: 0, l3: 0, x3: 0, y3: 0, x4: 0, y4: 0, x5: 0, y5: 0, total: 0 });

export function cordOf(u: number, psi: number, o: Cord): Cord {
  const phi = phiOf(u, psi);
  o.phi = phi;
  o.psi = psi;
  o.larc = CORD_C * (Math.PI / 2 - phi);
  o.x3 = CORD_C * Math.cos(phi);
  o.y3 = CORD_C * Math.sin(phi);
  o.l3 = (o.y3 - EXIT_Y) / Math.cos(phi);
  o.x4 = o.x3 + o.l3 * Math.sin(phi);
  o.y4 = EXIT_Y;
  o.x5 = o.x4 + TAIL * Math.sin(psi);
  o.y5 = o.y4 - TAIL * Math.cos(psi);
  o.total = L1 + o.larc + o.l3 + TAIL;
  return o;
}

/** 줄의 길을 따라 a 만큼 간 점의 위치와 방향(out = [x, y, dx, dy]) */
export function cordAt(a: number, c: Cord, out: number[]): void {
  if (a <= L1) {
    out[0] = START_X + a;
    out[1] = CORD_C;
    out[2] = 1;
    out[3] = 0;
    return;
  }
  const a2 = a - L1;
  if (a2 <= c.larc) {
    const th = Math.PI / 2 - a2 / CORD_C;
    out[0] = CORD_C * Math.cos(th);
    out[1] = CORD_C * Math.sin(th);
    out[2] = Math.sin(th);
    out[3] = -Math.cos(th);
    return;
  }
  const a3 = a2 - c.larc;
  if (a3 <= c.l3) {
    out[0] = c.x3 + a3 * Math.sin(c.phi);
    out[1] = c.y3 - a3 * Math.cos(c.phi);
    out[2] = Math.sin(c.phi);
    out[3] = -Math.cos(c.phi);
    return;
  }
  const a4 = a3 - c.l3;
  out[0] = c.x4 + a4 * Math.sin(c.psi);
  out[1] = c.y4 - a4 * Math.cos(c.psi);
  out[2] = Math.sin(c.psi);
  out[3] = -Math.cos(c.psi);
}

/** 줄과 핀 사이의 틈(음수 = 겹침). 줄 ③ 의 중심선과 핀 중심의 거리 − (핀 + 줄 반지름) */
export function gapPinCord(u: number, psi: number): number {
  const c = cordOf(u, psi, tmpCord);
  const yp = pinY(u);
  const dist = PIN_X * Math.cos(c.phi) + yp * Math.sin(c.phi) - CORD_C;
  return dist - (PIN_R + CORD_R);
}
const tmpCord = newCord();
