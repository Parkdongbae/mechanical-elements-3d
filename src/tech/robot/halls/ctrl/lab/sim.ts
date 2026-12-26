// ★ 선 따라가는 운반 차량의 셈(그림 없음) — 길(곧은 곳과 굽은 곳), 바닥 센서 셋, 바퀴 빠르기 정하기, 두 바퀴 차의 움직임, 판정.
// 좌표: 위에서 내려다본 평면 [x, y](x = 오른쪽, y = 화면 위쪽). 각도 h = 0 이면 오른쪽을 보고, 반시계 방향이 +(왼쪽으로 도는 쪽).
// 규칙(값 표 R-03): 왼쪽 센서가 선을 보면 선이 차의 왼쪽 → 왼쪽(안쪽) 바퀴 = 바깥 바퀴 × 세기(약함 0.8 · 알맞음 0 · 셈 −0.5). 가운데만 보면 두 바퀴 같은 빠르기.
//   시간표대로 = 정해 둔 길(A)에 맞춘 바퀴 빠르기를 정해 둔 시간만큼 차례로. 센서를 보지 않는다.
//   앞 센서가 앞쪽 0.1 안에서 상자를 보면 두 바퀴를 멈추고, 치우면 다시 간다.

export type P2 = [number, number];

/** 두 바퀴 사이 거리 · 바퀴 반지름 · 축에서 바닥 센서까지 · 센서 사이 · 선 반 너비 · 축에서 차 앞 끝까지 */
export const TRACK = 0.26;
export const WHEEL_R = 0.06;
export const SENSE_X = 0.2;
export const SENSE_Y = 0.055;
export const LINE_HALF = 0.036;
export const NOSE = 0.25;
/** 바깥 바퀴가 바닥에서 나아가는 빠르기(m/초) */
export const V = 0.5;
/** 재고 나서 바퀴가 바뀌기까지 걸리는 시간 · 모터가 따라오는 시간(초) */
const LAG = 0.08;
const MOTOR = 0.05;
/** 「흔들려요」로 끝내기까지 좌우로 크게 오간 횟수 */
const SWINGS = 14;
/** 앞 센서가 상자를 알아채는 거리 */
export const FRONT = 0.1;
/** 상자 반 너비(선을 따라) */
export const BOX_HALF = 0.11;

export const GAIN = [0.8, 0, -0.5] as const;

interface Seg {
  /** 곧은 길이 또는 반지름(+ 왼쪽, − 오른쪽)과 각도 */
  len?: number;
  r?: number;
  deg?: number;
}

export interface Course {
  pts: P2[];
  /** 점마다 처음부터 잰 길이 */
  s: number[];
  /** 점마다 길의 방향 */
  h: number[];
  total: number;
  segs: Seg[];
}

const STEP = 0.01;

export function makeCourse(start: P2, segs: Seg[]): Course {
  let [x, y] = start;
  let h = 0;
  const pts: P2[] = [[x, y]];
  const s = [0];
  const hs = [0];
  let total = 0;
  for (const g of segs) {
    const L = g.len ?? (Math.abs(g.r!) * g.deg! * Math.PI) / 180;
    const k = g.len ? 0 : 1 / g.r!;
    const n = Math.max(1, Math.round(L / STEP));
    for (let i = 0; i < n; i++) {
      const d = L / n;
      const m = h + (k * d) / 2;
      x += d * Math.cos(m);
      y += d * Math.sin(m);
      h += k * d;
      total += d;
      pts.push([x, y]);
      s.push(total);
      hs.push(h);
    }
  }
  return { pts, s, h: hs, total, segs };
}

/** 정해 둔 길과 모양이 바뀐 길 */
export const COURSES: Course[] = [
  makeCourse([-2.45, -0.25], [{ len: 1.1 }, { r: 1.5, deg: 45 }, { len: 0.25 }, { r: -0.42, deg: 115 }, { len: 0.45 }, { r: 0.42, deg: 70 }, { len: 1.05 }]),
  makeCourse([-2.45, 0.25], [{ len: 1.1 }, { r: -1.5, deg: 45 }, { len: 0.25 }, { r: 0.42, deg: 115 }, { len: 0.6 }, { r: -0.42, deg: 70 }, { len: 0.95 }]),
  // 관 안 마당의 둥근 길(한 바퀴 = LAP, 스무 바퀴를 이어 붙여 끝없이 도는 것처럼 보인다)
  makeCourse([-1.5, -0.95], Array.from({ length: 20 }, () => [{ len: 3 }, { r: 0.95, deg: 180 }, { len: 3 }, { r: 0.95, deg: 180 }]).flat())
];
/** 마당 길 한 바퀴 길이 */
export const LAP = 6 + 2 * Math.PI * 0.95;
/** 상자가 놓이는 자리(길 끝에서 거꾸로) */
export const BOX_S = COURSES[1]!.total - 0.5;

/** 시간표 한 칸: 걸리는 시간 · 왼 바퀴 · 오른 바퀴 · 하는 일(0 앞으로, 1 왼쪽으로, 2 오른쪽으로) */
export interface Slot {
  t: number;
  l: number;
  r: number;
  act: 0 | 1 | 2;
}
/** 정해 둔 길(A)에 맞춘 시간표 */
export const PLAN: Slot[] = COURSES[0]!.segs.map((g) => {
  if (g.len) return { t: g.len / V, l: V, r: V, act: 0 };
  const R = Math.abs(g.r!);
  const inner = (V * (R - TRACK / 2)) / (R + TRACK / 2);
  const t = ((g.deg! * Math.PI) / 180) * ((R + TRACK / 2) / V);
  return g.r! > 0 ? { t, l: inner, r: V, act: 1 } : { t, l: V, r: inner, act: 2 };
});

export interface Rules {
  course: 0 | 1 | 2;
  /** 0 시간표대로 · 1 센서 보고 고치기 */
  mode: 0 | 1;
  gain: 0 | 1 | 2;
  /** 바닥 센서 */
  floor: boolean;
  /** 선이 왼쪽이면 왼쪽으로(맞음) / 거꾸로 */
  flip: boolean;
  front: boolean;
  /** 상자가 있는 자리(길 위 길이, 없으면 null) */
  box: number | null;
}

export type End = '' | 'done' | 'plan' | 'weak' | 'strong' | 'blind' | 'flip' | 'front' | 'wait';

export class Rover {
  x = 0;
  y = 0;
  h = 0;
  /** 바퀴가 돈 각도(왼쪽·오른쪽) */
  wl = 0;
  wr = 0;
  /** 지금 바퀴 빠르기(m/초) */
  vl = 0;
  vr = 0;
  see: [boolean, boolean, boolean] = [false, false, false];
  seeFront = false;
  end: End = '';
  t = 0;
  /** 선에서 벗어난 거리(차축 가운데, 왼쪽이 +) · 센서 자리에서 · 지금까지 간 길 */
  off = 0;
  at = 0;
  /** 좌우로 크게 오간 횟수와 폭 */
  swings = 0;
  widest = 0;
  private cmd: [number, number, number][] = [];
  private last: [number, number] = [0, 0];
  private side = 0;
  private peak = 0;
  private lost = 0;
  private still = 0;

  constructor(public rules: Rules) {
    this.place();
  }
  get course(): Course {
    return COURSES[this.rules.course]!;
  }
  /** 길의 처음에 놓는다 */
  place(s = 0): void {
    const c = this.course;
    const i = this.index(s);
    [this.x, this.y] = c.pts[i]!;
    this.h = c.h[i]!;
    this.vl = this.vr = 0;
    this.t = this.off = this.lost = this.still = 0;
    this.swings = this.widest = this.side = this.peak = 0;
    this.at = s;
    this.cmd = [];
    this.last = [V, V];
    this.end = '';
    this.sense();
  }
  private index(s: number): number {
    const c = this.course;
    return Math.max(0, Math.min(c.pts.length - 1, Math.round((s / c.total) * (c.pts.length - 1))));
  }
  /** 가장 가까운 길 자리: [거리(왼쪽이 +), 길이, 번호] */
  near(px: number, py: number, wide = false): [number, number, number] {
    const c = this.course;
    const i0 = this.index(this.at);
    const w = wide ? c.pts.length : 70;
    let best = 1e9;
    let k = i0;
    for (let i = Math.max(0, i0 - w); i <= Math.min(c.pts.length - 1, i0 + w); i++) {
      const p = c.pts[i]!;
      const d = (p[0] - px) ** 2 + (p[1] - py) ** 2;
      if (d < best) {
        best = d;
        k = i;
      }
    }
    const p = c.pts[k]!;
    const hh = c.h[k]!;
    const side = -Math.sin(hh) * (px - p[0]) + Math.cos(hh) * (py - p[1]);
    return [Math.sign(side || 1) * Math.sqrt(best), c.s[k]!, k];
  }
  /** 차 좌표(앞, 왼쪽) → 평면 */
  world(f: number, l: number): P2 {
    return [this.x + f * Math.cos(this.h) - l * Math.sin(this.h), this.y + f * Math.sin(this.h) + l * Math.cos(this.h)];
  }
  /** 센서 셋 [왼쪽, 가운데, 오른쪽]과 앞 센서 */
  sense(): void {
    const on = [SENSE_Y, 0, -SENSE_Y].map((l) => {
      const [px, py] = this.world(SENSE_X, l);
      return Math.abs(this.near(px, py)[0]) <= LINE_HALF;
    }) as [boolean, boolean, boolean];
    this.see = this.rules.floor ? on : [false, false, false];
    this.seeFront = this.rules.front && this.gap() <= FRONT;
  }
  /** 차 앞 끝에서 상자 앞면까지(없으면 아주 큼) */
  gap(): number {
    const b = this.rules.box;
    if (b === null) return 1e9;
    const [px, py] = this.world(NOSE, 0);
    return b - BOX_HALF - this.near(px, py)[1];
  }
  /** 제어 장치가 정한 두 바퀴 빠르기 */
  private decide(): [number, number] {
    const r = this.rules;
    if (r.mode === 0) {
      let t = this.t;
      for (const q of PLAN) {
        if (t < q.t) return [q.l, q.r];
        t -= q.t;
      }
      return [0, 0];
    }
    if (!r.floor) return [V, V];
    const [a, , b] = this.see;
    const inner = V * GAIN[r.gain]!;
    if (a && !b) this.last = r.flip ? [V, inner] : [inner, V];
    else if (b && !a) this.last = r.flip ? [inner, V] : [V, inner];
    else if (this.see[1]) this.last = [V, V];
    return this.last;
  }
  /** 지금 시간표의 몇째 칸인가 */
  slot(): number {
    let t = this.t;
    for (let i = 0; i < PLAN.length; i++) {
      if (t < PLAN[i]!.t) return i;
      t -= PLAN[i]!.t;
    }
    return PLAN.length;
  }
  step(dt: number): void {
    if (this.end && this.end !== 'wait') {
      this.vl = this.vr = 0;
      return;
    }
    this.sense();
    const blocked = this.gap() <= FRONT;
    let [l, r] = this.decide();
    if (this.seeFront) [l, r] = [0, 0];
    this.cmd.push([this.t, l, r]);
    while (this.cmd.length > 1 && this.cmd[1]![0] <= this.t - (this.rules.mode ? LAG : 0)) this.cmd.shift();
    const c = this.cmd[0]!;
    // 앞 센서로 멈출 때는 바로 멈춘다(두 바퀴에 바로 전기를 끊음)
    const goL = this.seeFront ? 0 : c[1];
    const goR = this.seeFront ? 0 : c[2];
    const k = 1 - Math.exp(-dt / MOTOR);
    this.vl += (goL - this.vl) * k;
    this.vr += (goR - this.vr) * k;
    const v = (this.vl + this.vr) / 2;
    const w = (this.vr - this.vl) / TRACK;
    const mid = this.h + (w * dt) / 2;
    this.x += v * dt * Math.cos(mid);
    this.y += v * dt * Math.sin(mid);
    this.h += w * dt;
    this.wl += (this.vl * dt) / WHEEL_R;
    this.wr += (this.vr * dt) / WHEEL_R;
    this.t += dt;
    this.judge(dt, blocked);
  }
  private judge(dt: number, blocked: boolean): void {
    const r = this.rules;
    const [d, s] = this.near(this.x, this.y);
    this.off = d;
    if (Math.abs(d) < 0.3) this.at = s;
    // 좌우로 오간 폭: 센서 자리의 어긋남이 양쪽으로 번갈아 커지는 횟수
    const [px, py] = this.world(SENSE_X, 0);
    const e = this.near(px, py)[0];
    this.widest = Math.max(this.widest, Math.abs(e));
    if (Math.abs(e) > 0.05 && Math.sign(e) !== this.side) {
      this.side = Math.sign(e);
      this.swings++;
    }
    this.peak = Math.max(this.peak, Math.abs(e));
    if (r.box !== null && blocked) {
      if (!r.front) {
        this.end = 'front';
        this.vl = this.vr = 0;
        return;
      }
      this.end = Math.abs(this.vl) + Math.abs(this.vr) < 0.02 ? 'wait' : '';
      return;
    }
    if (this.end === 'wait') this.end = '';
    if (r.mode === 1 && r.floor && !r.flip && r.gain === 2 && this.swings >= SWINGS) {
      this.end = 'strong';
      return;
    }
    this.lost = Math.abs(d) > 0.24 ? this.lost + dt : 0;
    if (this.lost > 0.25) {
      this.end = r.mode === 0 ? 'plan' : !r.floor ? 'blind' : r.flip ? 'flip' : r.gain === 0 ? 'weak' : 'strong';
      return;
    }
    if (this.at >= this.course.total - 0.28) {
      this.end = 'done';
      return;
    }
    // 시간표가 끝났는데 도착하지 못함
    if (r.mode === 0 && this.slot() >= PLAN.length) this.still += dt;
    if (this.still > 0.6) this.end = 'plan';
  }
}

/** 처음부터 끝까지 미리 돌려 본 결과(검증용) */
export function dry(rules: Rules, dt = 1 / 60, limit = 40): { end: End; t: number; widest: number; swings: number; rms: number; at: number } {
  const r = new Rover(rules);
  let q = 0;
  let n = 0;
  while (r.t < limit && (!r.end || r.end === 'wait')) {
    r.step(dt);
    q += r.off * r.off;
    n++;
    if (r.end === 'wait' && r.vl === 0) break;
    if (r.end === 'wait') break;
  }
  return { end: r.end, t: r.t, widest: r.widest, swings: r.swings, rms: Math.sqrt(q / Math.max(1, n)), at: r.at / r.course.total };
}
