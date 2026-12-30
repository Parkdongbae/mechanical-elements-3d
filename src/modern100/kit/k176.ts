// 176 닻 감는 장치 — 식(three 없음). 설계표 docs/modern100-sheets/176.md
// 손 크랭크가 축을 돌리면 홈 바퀴(5홈)의 이가 눕힌 링크를 걸어 사슬을 끌어 오고,
// 같은 축의 멈춤 톱니바퀴(30이)와 멈춤쇠가 닻 무게에 의한 뒤돌림을 막는다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}
const D = Math.PI / 180;

// ───────────── 홈 바퀴와 사슬 ─────────────
export const CX = -0.35; // 축(바퀴 중심) x
export const CY = 1.66; // 축 높이
export const RP = 0.2; // 사슬 이음점이 도는 반지름(정10각형의 바깥 반지름)
export const PITCH = 2 * RP * Math.sin(18 * D); // 링크 안 길이 = 이음점 사이 = 0.1236
export const WIRE = 0.034; // 사슬 쇠막대 굵기
export const LINK_W = 0.1; // 링크 바깥 폭
export const N_LINKS = 33;

// ───────────── 끝단 도르래(선미 롤러) ─────────────
export const ROLL_R = 0.125; // 이음점이 도는 반지름
export const WRAP_END = 75; // 바퀴에서 사슬이 떠나는 각(도) — 오른쪽으로 15° 내려간다
const WT = { x: CX + RP * Math.cos(WRAP_END * D), y: CY + RP * Math.sin(WRAP_END * D) };
export const ROLL_X = 0.78; // 닻이 배 뒤판에 부딪히지 않게 밖으로 내민다
const PX = ROLL_X + ROLL_R * Math.cos(WRAP_END * D);
const PY = WT.y - (PX - WT.x) * Math.tan((90 - WRAP_END) * D);
export const ROLL_Y = PY - ROLL_R * Math.sin(WRAP_END * D);
export const HANG_X = ROLL_X + ROLL_R; // 닻이 매달리는 x

export const DROP_X = CX - RP; // 배 속으로 내려가는 사슬의 x
export const FLOOR_Y = 0.47; // 사슬 창고 바닥에 놓인 사슬의 높이
const BEND = 0.09;
const UP = 0.07;

// ───────────── 사슬 길(s 는 창고 끝에서 닻 쪽으로 늘어난다) ─────────────
interface P2 {
  x: number;
  y: number;
}
type Seg = { len: number; at: (u: number) => P2 };
const line = (a: P2, b: P2): Seg => ({
  len: Math.hypot(b.x - a.x, b.y - a.y),
  at: (u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u })
});
const arc = (cx: number, cy: number, r: number, a0: number, a1: number): Seg => ({
  len: r * Math.abs(a1 - a0) * D,
  at: (u) => {
    const a = (a0 + (a1 - a0) * u) * D;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  }
});
const LEFT_END = -1.16;
const SEGS: Seg[] = [
  line({ x: -0.78, y: FLOOR_Y + 2 * UP }, { x: LEFT_END, y: FLOOR_Y + 2 * UP }), // 창고 윗줄
  arc(LEFT_END, FLOOR_Y + UP, UP, 90, 270), // 되꺾임
  line({ x: LEFT_END, y: FLOOR_Y }, { x: DROP_X - BEND, y: FLOOR_Y }), // 창고 아랫줄
  arc(DROP_X - BEND, FLOOR_Y + BEND, BEND, -90, 0),
  line({ x: DROP_X, y: FLOOR_Y + BEND }, { x: DROP_X, y: CY }), // 배 속에서 올라옴
  arc(CX, CY, RP, 180, WRAP_END), // 홈 바퀴에 감김
  line(WT, { x: PX, y: PY }), // 바퀴 → 롤러
  arc(ROLL_X, ROLL_Y, ROLL_R, WRAP_END, 0), // 롤러를 넘음
  line({ x: HANG_X, y: ROLL_Y }, { x: HANG_X, y: -1 }) // 닻 쪽으로 늘어짐
];
const START: number[] = [];
{
  let s = 0;
  for (const g of SEGS) {
    START.push(s);
    s += g.len;
  }
}
/** 바퀴 감김이 시작하는 s */
export const S_WRAP = START[5]!;

export function pathPoint(s: number): P2 {
  let i = SEGS.length - 1;
  while (i > 0 && s < START[i]!) i--;
  const g = SEGS[i]!;
  const u = (s - START[i]!) / g.len;
  return g.at(i === 0 ? u : i === SEGS.length - 1 ? u : clamp(u, 0, 1));
}

/** s 에서 거리(현) PITCH 만큼 앞(dir=1) 또는 뒤(dir=-1)의 s */
function step(s: number, dir: 1 | -1): number {
  const a = pathPoint(s);
  let lo = PITCH * 0.98;
  let hi = PITCH * 1.25;
  for (let k = 0; k < 26; k++) {
    const m = (lo + hi) / 2;
    const b = pathPoint(s + dir * m);
    if (Math.hypot(b.x - a.x, b.y - a.y) < PITCH) lo = m;
    else hi = m;
  }
  return s + dir * lo;
}

// ───────────── 감기 ─────────────
export const CLICK = 12; // 멈춤 톱니 한 칸(도)
export const TH_MAX = 240; // 다 감았을 때 축이 돈 각(도) = 20칸
/** 감지 않았을 때 닻이 매달린 높이(마지막 이음점) */
export const TOP0 = 0.4;
const S_END0 = START[8]! + (ROLL_Y - TOP0);
const S0 = S_END0 - N_LINKS * PITCH;

export interface Chain {
  /** 이음점 N+1 개의 x, y (0 = 창고 끝, N = 닻) */
  x: Float32Array;
  y: Float32Array;
}
export const newChain = (): Chain => ({ x: new Float32Array(N_LINKS + 1), y: new Float32Array(N_LINKS + 1) });

/** 축이 th(도, 감는 쪽 +) 돌았을 때 모든 이음점 — 바퀴 위의 이음점은 정10각형 꼭짓점에 앉는다 */
export function chainAt(th: number, out: Chain): void {
  // 감김 구간 (144°,180°] 에 있는 꼭짓점을 기준 이음점으로 삼는다
  const phi = 180 - mod(-th, 36);
  const sRef = S_WRAP + RP * (180 - phi) * D;
  // 36° 감을 때마다 같은 자리에 오는 이음점 번호가 하나씩 커진다
  const k = K0 + Math.ceil(th / 36 - 1e-9);
  const s = new Array<number>(N_LINKS + 1);
  s[k] = sRef;
  for (let i = k + 1; i <= N_LINKS; i++) s[i] = step(s[i - 1]!, 1);
  for (let i = k - 1; i >= 0; i--) s[i] = step(s[i + 1]!, -1);
  for (let i = 0; i <= N_LINKS; i++) {
    const p = pathPoint(s[i]!);
    out.x[i] = p.x;
    out.y[i] = p.y;
  }
}
/** th=0 에서 감김 시작점에 있는 이음점 번호 */
export const K0 = Math.round((S_WRAP - S0) / PITCH);

// ───────────── 멈춤 톱니바퀴와 멈춤쇠 ─────────────
export const TEETH = 30;
export const R_TIP = 0.172;
export const R_ROOT = 0.145;
/** th=0 에서 톱니의 곧은 면 각(도) — 멈춤쇠 코 바로 위에 선다 */
export const FACE0 = 122.9;
export const NOSE = 0.007;
export const CONTACT = 120; // 멈춤쇠 코가 닿는 각(도)
export const PAWL_L = 0.15;
const R_SEAT = R_ROOT + NOSE + 0.001;
/** 멈춤쇠 축(바퀴 중심 기준) */
export const PIVOT = {
  x: R_SEAT * Math.cos(CONTACT * D) + PAWL_L * Math.cos(30 * D),
  y: R_SEAT * Math.sin(CONTACT * D) + PAWL_L * Math.sin(30 * D)
};

/** 톱니 윤곽의 반지름(톱니바퀴에 붙은 각, 도): 곧은 면에서 바깥 끝, 각이 커질수록 뿌리로 비스듬히 내려간다 */
export function toothR(a: number): number {
  return R_TIP - (R_TIP - R_ROOT) * (mod(a - FACE0, CLICK) / CLICK);
}

function blocked(beta: number, th: number): boolean {
  const px = PIVOT.x + PAWL_L * Math.cos(beta * D);
  const py = PIVOT.y + PAWL_L * Math.sin(beta * D);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = px + NOSE * Math.cos(a);
    const y = py + NOSE * Math.sin(a);
    if (Math.hypot(x, y) < toothR(Math.atan2(y, x) / D - th) - 0.0002) return true;
  }
  return false;
}

/** 멈춤쇠가 제 무게로 톱니에 내려앉은 각(도, 축에서 코를 보는 방향) */
export function pawlSeat(th: number): number {
  let lo = 190;
  let hi = lo;
  while (hi < 240 && !blocked(hi, th)) {
    lo = hi;
    hi += 0.5;
  }
  for (let k = 0; k < 14; k++) {
    const m = (lo + hi) / 2;
    if (blocked(m, th)) hi = m;
    else lo = m;
  }
  return lo;
}
export const LIFT_DEG = 24; // 손으로 젖힌 각

// ───────────── 자동 이야기(12초) ─────────────
export const T = 12;
export const TH_PULL = 250; // 손으로 감는 끝(다 감은 240° 보다 조금 더)
export interface State {
  th: number;
  lift: number; // 0 물림 ~ 1 젖힘
  hand: boolean; // 손이 크랭크를 잡고 힘을 주는가
  lifting: boolean; // 멈춤쇠를 손으로 젖히는 중
  phase: 'rest' | 'wind' | 'release' | 'hold' | 'take' | 'lift' | 'lower' | 'drop';
}
export function auto(t: number): State {
  const c = mod(t, T);
  const st = (th: number, lift: number, hand: boolean, phase: State['phase']): State => ({ th, lift, hand, lifting: phase === 'lift', phase });
  if (c < 1) return st(0, 0, false, 'rest');
  if (c < 6) return st(TH_PULL * smooth((c - 1) / 5), 0, true, 'wind');
  if (c < 6.6) {
    const u = clamp((c - 6) / 0.4, 0, 1);
    return st(TH_PULL - (TH_PULL - TH_MAX) * u * u, 0, false, 'release');
  }
  if (c < 8) return st(TH_MAX, 0, false, 'hold');
  if (c < 8.5) return st(TH_MAX + 7 * smooth((c - 8) / 0.5), 0, true, 'take');
  if (c < 9) return st(TH_MAX + 7, smooth((c - 8.5) / 0.5), true, 'lift');
  if (c < 11.5) return st((TH_MAX + 7) * (1 - smooth((c - 9) / 2.5)), 1, true, 'lower');
  return st(0, 1 - smooth((c - 11.5) / 0.4), false, 'drop');
}
/** 감는 구간에서 각이 th 가 되는 시각(주기 안) */
export function windTime(th: number): number {
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 30; k++) {
    const m = (lo + hi) / 2;
    if (TH_PULL * smooth(m) < th) lo = m;
    else hi = m;
  }
  return 1 + 5 * lo;
}
