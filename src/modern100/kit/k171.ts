// 171 주차 브레이크 손잡이 — 식(three 없음). 설계표 docs/modern100-sheets/171.md
// 손잡이를 당기면 손잡이 속 걸쇠가 고정 톱니판의 톱니를 한 칸씩 타고 넘고, 손을 떼면 걸쇠가 톱니에 걸려 그 자리에 남는다.
// 단추를 누르면 해제 막대가 걸쇠를 들어 올려 뒷바퀴 브레이크의 되돌림 용수철이 케이블로 손잡이를 끌어내린다.
export type V2 = [number, number];
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 10; // 자동 주기(초)
export const TH0 = 6; // 내려놓았을 때 손잡이 기울기(도)
export const STEP = 4; // 톱니 한 칸(도)
export const NT = 8; // 톱니 칸 수
export const MAXA = NT * STEP; // 최대 당김 각(도)

export const PIV: V2 = [0, 0.68]; // 손잡이가 도는 축(세계)
/** 아래 좌표는 손잡이 틀(축이 원점, 손잡이가 +x) */
export const PAWL_PIN: V2 = [0.647, 0.021]; // 걸쇠가 도는 핀
export const ROD_Y = 0.11; // 해제 막대(= 손잡이 관) 축 높이
export const ROD_R = ROD_Y - PAWL_PIN[1]; // 걸쇠 핀에서 해제 막대까지
export const CABLE_PT: V2 = [-0.14, -0.24]; // 케이블을 거는 아래 팔 끝
export const LIFT = 0.36; // 단추를 끝까지 눌렀을 때 걸쇠가 들리는 각(rad)

export const rot = (p: V2, a: number): V2 => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];

// ───────────── 걸쇠와 톱니판 ─────────────
const TIP: V2 = [-0.102, -0.136]; // 걸쇠 끝(핀 기준)
const U: V2 = [0.9785, -0.2065]; // 걸쇠 끝에서의 바깥(반지름) 방향
const V: V2 = [0.2065, 0.9785]; // 톱니 도는 방향
const at = (u: number, v: number): V2 => [TIP[0] + U[0] * u + V[0] * v, TIP[1] + U[1] * u + V[1] * v];
const B1 = at(0.05, 0);
const B2 = at(0.04, 0.021);
/** 걸쇠 윤곽(핀 기준, 손잡이 틀) */
export const PAWL_OUTLINE: V2[] = [TIP, B1, [0.012, -0.031], [0.031, -0.012], [0.031, 0.02], [0.022, 0.035], [0.022, 0.125], [-0.022, 0.125], [-0.022, 0.028], [-0.031, 0.004], B2];

/** 걸쇠 끝(손잡이 틀, 축 기준) — 들린 각 al */
export function tipAt(al: number): V2 {
  const r = rot(TIP, al);
  return [PAWL_PIN[0] + r[0], PAWL_PIN[1] + r[1]];
}

const R0 = Math.hypot(tipAt(0)[0], tipAt(0)[1]); // 톱니 골 반지름
const H = 0.024; // 톱니 높이
/** 톱니 높이만큼 걸쇠가 들리는 각 */
const AL_H = (() => {
  let al = 0;
  while (Math.hypot(...tipAt(al)) < R0 + H && al < 0.5) al += 0.001;
  return al;
})();

/** 고정 톱니판 윤곽(축 기준, 세계 방향). 막는 면은 걸쇠 끝이 들리며 지나는 길과 같다 */
export const SECTOR: V2[] = (() => {
  const out: V2[] = [];
  out.push([0.2, -0.45], [0.56, -0.45]);
  for (let k = 0; k <= NT; k++) {
    const base = (TH0 + k * STEP - 0.2) * DEG;
    for (let i = 4; i >= 0; i--) {
      const p = rot(tipAt((AL_H * i) / 4), base);
      out.push([p[0] * 0.998, p[1] * 0.998]);
    }
  }
  const a8 = Math.atan2(out[out.length - 1]![1], out[out.length - 1]![0]);
  out.push([R0 * Math.cos(a8 + 4 * DEG), R0 * Math.sin(a8 + 4 * DEG)]);
  out.push([0.4, 0.3], [0.03, 0.09]);
  for (let i = 1; i <= 8; i++) {
    const a = (70 + i * 20) * DEG;
    out.push([0.09 * Math.cos(a), 0.09 * Math.sin(a)]);
  }
  return out;
})();

export function inside(p: V2, poly: V2[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** 걸쇠에서 톱니에 닿을 수 있는 점들(핀 기준) */
const SAMPLES: V2[] = (() => {
  const out: V2[] = [TIP];
  for (const e of [B1, B2]) for (let i = 1; i <= 6; i++) out.push([TIP[0] + ((e[0] - TIP[0]) * i) / 6, TIP[1] + ((e[1] - TIP[1]) * i) / 6]);
  return out;
})();

/** 손잡이 각 th(도)에서 걸쇠가 톱니에 얹혀 들린 각(rad) */
export function contactLift(th: number): number {
  const a = (TH0 + th) * DEG;
  for (let al = 0; al < LIFT; al += 0.003) {
    let hit = false;
    for (const s of SAMPLES) {
      const r = rot(s, al);
      if (inside(rot([PAWL_PIN[0] + r[0], PAWL_PIN[1] + r[1]], a), SECTOR)) {
        hit = true;
        break;
      }
    }
    if (!hit) return al;
  }
  return LIFT;
}

/** 걸쇠가 잡을 수 있는 가장 가까운 아래 칸(도) */
export const latch = (th: number): number => Math.floor(th / STEP + 1e-6) * STEP;
/** 물린 톱니 칸 수 */
export const teeth = (th: number): number => Math.floor(th / STEP + 1e-6);

// ───────────── 케이블과 뒷바퀴 브레이크 ─────────────
export const STOP: V2 = [-0.54, 0.42]; // 케이블 겉관이 고정되는 곳(세계)
export const DRUM: V2 = [-1.25, 0.69]; // 드럼 중심(세계)
export const ANCHOR_H = 0.34; // 드럼 중심에서 슈 아래 받침점까지
export const PARK_X = -0.2; // 슈 주차 레버(드럼 중심 기준 x)
export const PARK_PIV = 0.3; // 주차 레버 핀 높이
export const PARK_STRUT = 0.13; // 핀에서 버팀 막대까지
export const PARK_LEN = 0.45; // 핀에서 케이블까지
export const GAP = 0.012; // 라이닝과 드럼 사이 틈
export const EPS_MAX = GAP / ANCHOR_H; // 슈가 벌어지는 최대 각(rad)

/** 손잡이 아래 팔 끝(세계) */
export function cableEnd(th: number): V2 {
  const p = rot(CABLE_PT, (TH0 + th) * DEG);
  return [PIV[0] + p[0], PIV[1] + p[1]];
}
const L0 = Math.hypot(cableEnd(0)[0] - STOP[0], cableEnd(0)[1] - STOP[1]);
/** 케이블이 당겨진 길이 */
export const travel = (th: number): number => Math.hypot(cableEnd(th)[0] - STOP[0], cableEnd(th)[1] - STOP[1]) - L0;

/** 슈가 벌어진 각(rad)과 주차 레버 각(rad). 닿은 뒤 남는 당김은 케이블이 늘어나며 받는다 */
export function brakeOf(th: number): { eps: number; beta: number; touch: boolean } {
  const k = (PARK_PIV + ANCHOR_H + (PARK_PIV - PARK_STRUT) + ANCHOR_H) / PARK_STRUT;
  const gain = PARK_LEN * k - (PARK_PIV + ANCHOR_H);
  const eps = clamp(travel(th) / gain, 0, EPS_MAX);
  return { eps, beta: Math.asin(eps * k), touch: eps >= EPS_MAX - 1e-6 };
}

// ───────────── 자동 재생(쓰는 순서) ─────────────
export interface Auto {
  th: number;
  rel: number;
  hand: boolean;
  phase: string;
}
const HOLD = 7 * STEP; // 손을 뗀 뒤 남는 칸
const TOP = HOLD + 2; // 당겨 올리는 끝
/** 1~3.8 당김 · 3.8~4.4 손 떼기 · 4.4~6.2 잠김 · 6.2~6.6 살짝 당김 · 6.6~7 단추 · 7~8.6 내림 · 8.6~9 단추 놓기 */
export function autoState(t: number): Auto {
  const c = mod(t, T);
  const mix = (a: number, b: number, t0: number, t1: number): number => a + (b - a) * smooth((c - t0) / (t1 - t0));
  let th = 0;
  let rel = 0;
  let hand = false;
  let phase = '쉼';
  if (c < 1) phase = '쉼';
  else if (c < 3.8) {
    th = mix(0, TOP, 1, 3.8);
    hand = true;
    phase = '당기는 중';
  } else if (c < 6.2) {
    th = mix(TOP, HOLD, 3.8, 4.4);
    phase = '잠김';
  } else if (c < 7) {
    th = mix(HOLD, TOP, 6.2, 6.6);
    rel = smooth((c - 6.6) / 0.4);
    hand = c < 6.6;
    phase = '놓는 중';
  } else if (c < 8.6) {
    th = mix(TOP, 0, 7, 8.6);
    rel = 1;
    phase = '놓는 중';
  } else if (c < 9) {
    rel = 1 - smooth((c - 8.6) / 0.4);
  }
  return { th, rel, hand, phase };
}
