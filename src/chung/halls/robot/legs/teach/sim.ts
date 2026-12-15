// 「로봇에게 걷기 가르치기」 물리(단순화한 모형) — three.js 없이 돈다(검사 스크립트에서도 돌릴 수 있게).
//
// 평면 좌표: x = 앞(경사면이면 경사면을 따라), y = 왼쪽. 몸무게 중심 높이 H.
// ① 학생이 정한 걸음(한 번에 드는 발, 순서, 보폭, 빠르기)대로 발을 들고 내린다. 디딘 발은 바닥에 붙어 있다.
// ② 받침 = 바닥에 닿은 발들의 볼록 껍질(발바닥 크기만큼 넓힘). 무게중심이 받침 안에 있으면 버틴다.
// ③ 받침 밖으로 나가면 거꾸로 선 진자처럼 기울기가 점점 커진다(선형 역진자: 가속 = g/H × (무게중심 − 받침 안 가장 가까운 점)).
//    빠르게 걸으면 기울기가 커지기 전에 다음 발이 받쳐 준다(움직이며 균형). 기울기가 한계를 넘으면 넘어진다.
// ④ 경사에서는 무게중심의 바로 아래 점이 비탈 아래쪽(뒤)으로 H·tan(경사)만큼 옮겨 간다.
// ⑤ 징검다리에서는 발이 디딤돌 밖을 디디면 빠진다.

import { hull, supportQuery, type P2 } from '../poly';

export type Pair = 'diag' | 'side' | 'fb';
export interface Gait {
  /** 한 번에 드는 발 수 */
  mode: 'one' | 'two';
  /** 두 발씩일 때 묶음 */
  pair: Pair;
  /** 한 발씩일 때 드는 순서(다리 번호 0 왼앞, 1 오른앞, 2 왼뒤, 3 오른뒤) */
  order: number[];
  /** 보폭(m): 한 걸음 주기에 발 하나가 앞으로 옮겨 가는 거리 */
  stride: number;
  /** 빠르기 1~10 */
  speed: number;
}

export type TaskId = 'flat' | 'slope' | 'stones';
export interface Stone {
  /** 0 왼쪽 줄, 1 오른쪽 줄 */
  track: 0 | 1;
  x0: number;
  x1: number;
}
export interface Task {
  id: TaskId;
  /** 걸어야 하는 거리(m) */
  length: number;
  /** 오르막 경사(rad) */
  slope: number;
  /** 디딤돌이 시작되는 곳~끝나는 곳(그 밖은 바닥) */
  gap?: [number, number];
  stones?: Stone[];
}

export interface LevelSpec {
  /** 발바닥 크기(받침을 넓히는 양, m) */
  pad: number;
  /** 넘어지는 기울기 한계(무게중심이 밀려난 거리, m) */
  fall: number;
}

export const LEVELS: LevelSpec[] = [
  { pad: 0.05, fall: 0.2 },
  { pad: 0.025, fall: 0.14 }
];

/** 로봇 치수(모델 quad.ts 와 같은 비례) */
export const GEO = { hx: 0.3, hy: 0.175, H: 0.5 };
const G = 9.81;
const W = Math.sqrt(G / GEO.H);
/** 다리가 닿는 범위(엉덩이에서 발까지 앞뒤 거리 한계) */
const REACH = 0.3;
/** 밀리는 쪽으로 더 내딛는 정도(0 이면 엉덩이 바로 아래) */
const CATCH = 0.8;

/** 다리 번호 → 엉덩이 자리(몸 좌표) */
export const HIP: P2[] = [
  { x: GEO.hx, y: GEO.hy },
  { x: GEO.hx, y: -GEO.hy },
  { x: -GEO.hx, y: GEO.hy },
  { x: -GEO.hx, y: -GEO.hy }
];

export function swingTime(speed: number): number {
  return 0.95 - Math.max(1, Math.min(10, speed)) * 0.075;
}

/** 다리마다 드는 때(주기 안의 0~1)와 든 채로 있는 비율 */
export function phases(g: Gait): { phase: number[]; sigma: number; T: number } {
  const Ts = swingTime(g.speed);
  if (g.mode === 'two') {
    const T = (2 * Ts) / 0.9;
    const A = g.pair === 'diag' ? [0, 3] : g.pair === 'side' ? [0, 2] : [0, 1];
    const phase = [0.5, 0.5, 0.5, 0.5];
    for (const i of A) phase[i] = 0;
    return { phase, sigma: Ts / T, T };
  }
  const T = (4 * Ts) / 0.9;
  const phase = [0, 0, 0, 0];
  g.order.forEach((leg, k) => (phase[leg] = k / 4));
  return { phase, sigma: Ts / T, T };
}

export function bodySpeed(g: Gait): number {
  return g.stride / phases(g).T;
}

export type FailWhy = 'side' | 'front' | 'back' | 'gap' | 'reach' | 'slow';

export interface Frame {
  t: number;
  /** 몸 가운데(무게중심이 몸에 대해 있는 자리) */
  bx: number;
  by: number;
  /** 발: x, y, 들린 높이 비율(0 = 바닥), 바닥에 닿았나, 빠졌나 */
  f: { x: number; y: number; lift: number; on: boolean; sunk: boolean }[];
  /** 무게중심 바로 아래 점(경사 반영) */
  cx: number;
  cy: number;
  /** 받침 밖으로 나간 거리(안이면 음수) */
  out: number;
  /** 몸이 제자리에서 밀려난 거리(앞, 왼쪽) */
  dx: number;
  dy: number;
}

export interface Result {
  ok: boolean;
  why: FailWhy | null;
  /** 간 거리(m) */
  dist: number;
  time: number;
  frames: Frame[];
  /** 넘어질 때 무게중심이 밀려난 방향(몸 좌표) */
  tip: P2;
  /** 넘어진 순간의 받침(볼록 껍질)과 무게중심 */
  failHull: P2[];
  failCom: P2;
  /** 이번 걸음의 몸 속도(m/s) */
  v: number;
}

interface FootS {
  x: number;
  y: number;
  on: boolean;
  sunk: boolean;
  fx: number;
  fy: number;
  tx: number;
  ty: number;
  t0: number;
}

/** 징검다리 위인가 */
function onGround(task: Task, track: 0 | 1, x: number, tol: number): boolean {
  if (!task.stones || !task.gap) return true;
  if (x < task.gap[0] || x > task.gap[1]) return true;
  return task.stones.some((s) => s.track === track && x >= s.x0 - tol && x <= s.x1 + tol);
}

/** 한 번 걸어 보기(결과와 30 Hz 프레임) */
export function simulate(g: Gait, task: Task, levelIdx: number, o: { tMax?: number; frames?: boolean } = {}): Result {
  const lv = LEVELS[levelIdx] ?? LEVELS[0]!;
  const { phase, sigma, T } = phases(g);
  const Ts = sigma * T;
  const v = g.stride / T;
  const beta = 1 - sigma;
  const a = (g.stride * beta) / 2;
  const tMax = o.tMax ?? 90;
  const dt = 1 / 240;
  const shift = GEO.H * Math.tan(task.slope);
  const feet: FootS[] = HIP.map((h) => ({ x: h.x, y: h.y, on: true, sunk: false, fx: h.x, fy: h.y, tx: h.x, ty: h.y, t0: 0 }));
  let dx = 0;
  let dy = 0;
  let vx = 0;
  let vy = 0;
  let t = 0;
  let xb = 0;
  const frames: Frame[] = [];
  let nextFrame = 0;
  let why: FailWhy | null = null;
  let failHull: P2[] = [];
  let failCom: P2 = { x: 0, y: 0 };
  let out = 0;
  // 보폭이 다리가 닿는 범위를 넘으면 시작부터 안 된다
  if (a > REACH) why = 'reach';
  const prevOn = [true, true, true, true];
  const push = (h: P2[], cx: number, cy: number): void => {
    if (!o.frames && o.frames !== undefined) return;
    frames.push({
      t,
      bx: xb + dx,
      by: dy,
      f: feet.map((f) => {
        let lift = 0;
        if (!f.on && !f.sunk) lift = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - f.t0) / Ts)));
        return { x: f.x, y: f.y, lift, on: f.on, sunk: f.sunk };
      }),
      cx,
      cy,
      out,
      dx,
      dy
    });
    void h;
  };
  while (!why && t < tMax) {
    // 1) 발 들기·옮기기·내리기
    const cyc = t / T;
    for (let i = 0; i < 4; i++) {
      const f = feet[i]!;
      const ph = (((cyc - phase[i]!) % 1) + 1) % 1;
      const swinging = ph < sigma;
      if (swinging && f.on && !(t === 0 && false)) {
        // 들기 시작: 내릴 자리 = 내릴 때의 엉덩이 자리 + 앞으로 a
        const tLeft = (sigma - ph) * T;
        f.on = false;
        f.t0 = t - ph * T;
        f.fx = f.x;
        f.fy = f.y;
        // 몸이 밀리고 있으면 그쪽으로 조금 더 내딛는다(밀리는 쪽에 받침을 만든다)
        f.tx = xb + v * tLeft + HIP[i]!.x + dx + a + (CATCH * vx) / W;
        f.ty = HIP[i]!.y + dy + (CATCH * vy) / W;
      }
      if (!f.on) {
        const k = Math.min(1, (t - f.t0) / Ts);
        const e = k * k * (3 - 2 * k);
        f.x = f.fx + (f.tx - f.fx) * e;
        f.y = f.fy + (f.ty - f.fy) * e;
        if (!swinging && k >= 0.999) {
          f.x = f.tx;
          f.y = f.ty;
          f.on = true;
          // 디딘 곳이 디딤돌인가
          if (!onGround(task, i % 2 === 0 ? 0 : 1, f.x, 0)) {
            f.sunk = true;
            f.on = false;
            why = 'gap';
          }
        }
      }
      prevOn[i] = f.on;
    }
    // 2) 받침과 무게중심
    const st = feet.filter((f) => f.on).map((f) => ({ x: f.x, y: f.y }));
    const h = hull(st);
    const cx = xb + dx - shift;
    const cy = dy;
    // 버티려는 힘: 무게중심을 몸 가운데로 되돌리는 쪽으로 누름점(받침 안)을 고른다
    const want = { x: cx + 1.0 * dx + (1.6 / W) * vx, y: cy + 1.0 * dy + (1.6 / W) * vy };
    const q = supportQuery(h, want, lv.pad);
    const c0 = supportQuery(h, { x: cx, y: cy }, lv.pad);
    out = c0.out;
    const ax = W * W * (cx - q.p.x);
    const ay = W * W * (cy - q.p.y);
    vx += ax * dt;
    vy += ay * dt;
    // 바닥 마찰처럼 아주 조금 줄어든다
    vx *= 1 - 0.4 * dt;
    vy *= 1 - 0.4 * dt;
    dx += vx * dt;
    dy += vy * dt;
    xb += v * dt;
    t += dt;
    if (t >= nextFrame) {
      push(h, cx, cy);
      nextFrame += 1 / 30;
    }
    if (Math.hypot(dx, dy) > lv.fall && !why) {
      why = Math.abs(dy) > Math.abs(dx) ? 'side' : dx > 0 ? 'front' : 'back';
    }
    if (why) {
      failHull = h;
      failCom = { x: cx, y: cy };
    }
    if (xb >= task.length) break;
  }
  const ok = !why && xb >= task.length;
  if (!ok && !why) why = 'slow';
  if (why === 'slow' || why === 'reach') {
    const st = feet.filter((f) => f.on).map((f) => ({ x: f.x, y: f.y }));
    failHull = hull(st);
    failCom = { x: xb + dx - shift, y: dy };
  }
  // 마지막 프레임
  push(failHull, xb + dx - shift, dy);
  return { ok, why: ok ? null : why, dist: Math.max(0, Math.min(task.length, xb)), time: t, frames, tip: { x: dx, y: dy }, failHull, failCom, v };
}

// ───────── 과제 ─────────

/** 징검다리: 시범 걸음(대각선 두 발씩·보폭 0.4 m)이 디디는 자리에 돌을 놓는다 */
function stonesFor(gap: [number, number], len: number): Stone[] {
  const r = simulate(DEMO.stones, { id: 'flat', length: len, slope: 0 }, 1, { frames: true });
  const xs: [number[], number[]] = [[], []];
  const last = [true, true, true, true];
  for (const fr of r.frames) {
    fr.f.forEach((f, i) => {
      if (f.on && !last[i]) xs[i % 2 === 0 ? 0 : 1].push(f.x);
      last[i] = f.on;
    });
  }
  const out: Stone[] = [];
  for (const track of [0, 1] as const) {
    const list = xs[track].filter((x) => x > gap[0] - 0.2 && x < gap[1] + 0.2).sort((p, q) => p - q);
    let cur: number[] = [];
    const flush = (): void => {
      if (!cur.length) return;
      const m = cur.reduce((s, x) => s + x, 0) / cur.length;
      out.push({ track, x0: m - STONE, x1: m + STONE });
      cur = [];
    };
    for (const x of list) {
      if (cur.length && x - cur[cur.length - 1]! > 0.12) flush();
      cur.push(x);
    }
    flush();
  }
  return out;
}

/** 디딤돌 반 길이(m) */
export const STONE = 0.15;

/** 과제마다 「시범 보기」 걸음 */
export const DEMO: Record<TaskId, Gait> = {
  flat: { mode: 'two', pair: 'diag', order: [0, 3, 1, 2], stride: 0.25, speed: 8 },
  slope: { mode: 'one', pair: 'diag', order: [0, 3, 1, 2], stride: 0.25, speed: 9 },
  stones: { mode: 'two', pair: 'diag', order: [0, 3, 1, 2], stride: 0.4, speed: 9 }
};

let tasksCache: Task[] | null = null;
export function tasks(): Task[] {
  if (tasksCache) return tasksCache;
  const gap: [number, number] = [1.0, 3.7];
  tasksCache = [
    { id: 'flat', length: 4, slope: 0 },
    { id: 'slope', length: 3.5, slope: (15 * Math.PI) / 180 },
    { id: 'stones', length: 4.4, slope: 0, gap, stones: stonesFor(gap, 4.4) }
  ];
  return tasksCache;
}

// ───────── 자동으로 찾기(넘어지며 점점 나은 걸음 찾기) ─────────

export interface Attempt {
  gait: Gait;
  res: Result;
  /** 이 시도까지 가장 나은 거리 */
  best: number;
}

/** 0~1 고른 수(같은 씨앗이면 같은 순서) */
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

const ORDERS = [
  [0, 1, 2, 3],
  [0, 3, 1, 2],
  [2, 0, 3, 1],
  [0, 2, 1, 3],
  [1, 0, 3, 2],
  [3, 1, 2, 0],
  [0, 1, 3, 2],
  [2, 3, 0, 1]
];

function randomGait(r: () => number): Gait {
  const mode = r() < 0.5 ? 'one' : 'two';
  const pairs: Pair[] = ['diag', 'side', 'fb'];
  return {
    mode,
    pair: pairs[Math.floor(r() * 3)]!,
    order: ORDERS[Math.floor(r() * ORDERS.length)]!.slice(),
    stride: Math.round((0.1 + r() * 0.5) * 20) / 20,
    speed: 1 + Math.floor(r() * 10)
  };
}

function mutate(g: Gait, r: () => number, why: FailWhy | null = null): Gait {
  const n = { ...g, order: g.order.slice() };
  // 디딤돌을 헛디뎌 넘어졌으면 보폭을 바꿔 보는 쪽을 더 자주 고른다(사람이 고쳐 보는 방식과 같게)
  const k = why === 'gap' && r() < 0.6 ? 0.5 : r();
  if (k < 0.3) {
    if (r() < 0.4) n.mode = n.mode === 'one' ? 'two' : 'one';
    else if (n.mode === 'two') n.pair = (['diag', 'side', 'fb'] as Pair[])[Math.floor(r() * 3)]!;
    else n.order = ORDERS[Math.floor(r() * ORDERS.length)]!.slice();
  } else if (k < 0.7) {
    n.stride = Math.round(Math.min(0.6, Math.max(0.1, n.stride + (r() < 0.5 ? -0.05 : 0.05))) * 20) / 20;
  } else n.speed = Math.min(10, Math.max(1, n.speed + (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 2))));
  return n;
}

/** 점수: 끝까지 가면 1 + 빠르기(m/s), 못 가면 간 거리 비율 */
export function score(res: Result, task: Task): number {
  return res.ok ? 1 + res.v : res.dist / task.length;
}

/**
 * 넘어지며 찾기: 처음엔 아무렇게나 해 보고, 그다음은 지금까지 가장 나은 걸음을 조금씩 바꿔 본다(오래 나아지지 않으면 새로 시작).
 * 끝까지 간 걸음을 찾은 뒤에도 정해진 횟수까지 더 빠른 걸음을 찾는다. from 이 있으면 거기서 이어 찾는다.
 */
export function autoSearch(task: Task, levelIdx: number, seed: number, tries = 30, from?: Gait): Attempt[] {
  const r = rng(seed);
  const list: Attempt[] = [];
  // 지금 고쳐 가는 걸음(cur). 여러 번 바꿔도 나아지지 않으면 아무렇게나 새로 시작한다(한곳에 갇히지 않게)
  let cur: Gait | null = from ?? null;
  const r0 = from ? simulate(from, task, levelIdx, { frames: false, tMax: 60 }) : null;
  let curScore = r0 ? score(r0, task) : -1;
  let curWhy: FailWhy | null = r0 ? r0.why : null;
  let stale = 0;
  let bestDist = 0;
  for (let i = 0; i < tries; i++) {
    const fresh = !cur || (!from && i < 3) || stale >= 8 || r() < 0.06;
    const g = fresh ? randomGait(r) : mutate(cur!, r, curWhy);
    const res = simulate(g, task, levelIdx, { frames: true, tMax: 60 });
    const s = score(res, task);
    if (s >= curScore || (fresh && stale >= 8)) {
      cur = g;
      curScore = s;
      curWhy = res.why;
      stale = 0;
    } else stale++;
    bestDist = Math.max(bestDist, res.dist);
    list.push({ gait: g, res, best: bestDist });
  }
  return list;
}

/** 찾은 것 가운데 가장 나은 시도 */
export function bestOf(list: Attempt[], task: Task): Attempt | null {
  let b: Attempt | null = null;
  for (const a of list) if (!b || score(a.res, task) > score(b.res, task)) b = a;
  return b;
}
