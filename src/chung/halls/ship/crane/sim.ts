// 골리앗 크레인 물리(단순 모형): 주행(gx, x 방향) · 횡행(tz, z 방향) · 권상(줄 길이 L).
// 매단 짐은 두 방향(x·z)으로 흔들리는 진자다. 받침점(트롤리 활차)이 가속하면 짐은 반대쪽으로 쏠리고,
// 줄이 길수록 느리게(주기 2π√(Le/g)) 흔들린다. 줄을 감는 속도는 흔들림의 크기를 바꾼다(-2·L̇/L·θ̇ 항).
// 단위: m, 초(체험 시간 — 화면에는 TIME_K 배 빠르게 돈다), rad.

export const G = 9.81;

export interface RigLimits {
  /** 활차(받침점) 높이 y */
  pivotY: number;
  gxMin: number;
  gxMax: number;
  tzMin: number;
  tzMax: number;
  Lmin: number;
  Lmax: number;
  /** 최대 속도 m/s(주행·횡행·권상) */
  vG: number;
  vT: number;
  vH: number;
  /** 최대 가속도 m/s² */
  aG: number;
  aT: number;
  aH: number;
}

export interface LoadSpec {
  /** 갈고리 → 짐 무게중심 거리(m) */
  drop: number;
}

/** 조종 입력: -1~1(최대 속도 비율). direct 면 m/s 그대로(시범 조종) */
export interface RigCmd {
  g: number;
  t: number;
  h: number;
}

export class CraneRig {
  gx = 0;
  gv = 0;
  tz = 0;
  tv = 0;
  L = 20;
  lv = 0;
  /** 흔들림 각(x 방향 = 주행 방향, z 방향 = 횡행 방향)과 각속도 */
  thx = 0;
  wx = 0;
  thz = 0;
  wz = 0;
  /** 받침점 가속도(마지막 걸음) */
  ax = 0;
  az = 0;
  /** 흔들림 줄이기(1/초). 보통 모드는 공기 저항 정도, 쉬움 모드는 흔들림 보조 */
  damp = 0.02;
  /** 짐(없으면 갈고리만) */
  drop = 3;
  /** 내려놓아 줄이 늘어진 상태: 주행·횡행·풀기를 막는다 */
  resting = false;

  constructor(readonly lim: RigLimits) {}

  /** 진자 길이(받침점 → 무게중심) */
  get Le(): number {
    return this.L + this.drop;
  }
  /** 한 번 왔다 갔다 하는 시간(작은 흔들림) */
  get period(): number {
    return 2 * Math.PI * Math.sqrt(this.Le / G);
  }

  /** h 초 한 걸음. direct = cmd 가 속도(m/s) */
  step(h: number, cmd: RigCmd, direct = false): void {
    const l = this.lim;
    const gvT = direct ? cmd.g : cmd.g * l.vG;
    const tvT = direct ? cmd.t : cmd.t * l.vT;
    const lvT = direct ? cmd.h : cmd.h * l.vH;
    const g0 = this.gv;
    const t0 = this.tv;
    if (this.resting) {
      // 짐이 받침 위에 놓였다: 줄을 감는 것만 된다(옆으로 끌지 않는다)
      this.gv = this.tv = 0;
    } else {
      this.gv = direct ? gvT : approach(this.gv, gvT, l.aG * h);
      this.tv = direct ? tvT : approach(this.tv, tvT, l.aT * h);
    }
    this.lv = direct ? lvT : approach(this.lv, lvT, l.aH * h);
    if (this.resting && this.lv > 0) this.lv = 0;
    this.gx += this.gv * h;
    this.tz += this.tv * h;
    this.L += this.lv * h;
    // 끝 멈춤(레일·거더 끝, 줄 한계)
    if (this.gx < l.gxMin || this.gx > l.gxMax) {
      this.gx = clamp(this.gx, l.gxMin, l.gxMax);
      this.gv = 0;
    }
    if (this.tz < l.tzMin || this.tz > l.tzMax) {
      this.tz = clamp(this.tz, l.tzMin, l.tzMax);
      this.tv = 0;
    }
    if (this.L < l.Lmin || this.L > l.Lmax) {
      this.L = clamp(this.L, l.Lmin, l.Lmax);
      this.lv = 0;
    }
    this.ax = (this.gv - g0) / h;
    this.az = (this.tv - t0) / h;
    if (this.resting) {
      this.thx = this.thz = this.wx = this.wz = 0;
      return;
    }
    // 받침점이 움직이는 진자(두 방향 따로, 작은 각에서 거의 맞다)
    const Le = this.Le;
    const ldot = this.lv;
    const ax = -(G / Le) * Math.sin(this.thx) - (this.ax / Le) * Math.cos(this.thx) - ((2 * ldot) / Le) * this.wx - this.damp * this.wx;
    const az = -(G / Le) * Math.sin(this.thz) - (this.az / Le) * Math.cos(this.thz) - ((2 * ldot) / Le) * this.wz - this.damp * this.wz;
    this.wx += ax * h;
    this.wz += az * h;
    this.thx += this.wx * h;
    this.thz += this.wz * h;
  }

  /** 무게중심 자리 */
  loadPos(out: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
    const Le = this.Le;
    const sx = Math.sin(this.thx);
    const sz = Math.sin(this.thz);
    out.x = this.gx + Le * sx;
    out.z = this.tz + Le * sz;
    out.y = this.lim.pivotY - Le * Math.sqrt(Math.max(0, 1 - sx * sx - sz * sz));
    return out;
  }
  /** 갈고리 자리 */
  hookPos(out: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
    const sx = Math.sin(this.thx);
    const sz = Math.sin(this.thz);
    out.x = this.gx + this.L * sx;
    out.z = this.tz + this.L * sz;
    out.y = this.lim.pivotY - this.L * Math.sqrt(Math.max(0, 1 - sx * sx - sz * sz));
    return out;
  }
  /** 짐의 수평 속도(m/s) */
  loadHSpeed(): number {
    const Le = this.Le;
    const vx = this.gv + Le * Math.cos(this.thx) * this.wx + this.lv * Math.sin(this.thx);
    const vz = this.tv + Le * Math.cos(this.thz) * this.wz + this.lv * Math.sin(this.thz);
    return Math.hypot(vx, vz);
  }
  /** 크레인에 대한 짐의 흔들림 속도(m/s) — 크레인이 움직여도 흔들림이 없으면 0 */
  swingSpeed(): number {
    const Le = this.Le;
    return Math.hypot(Le * this.wx, Le * this.wz);
  }
  /** 흔들림 각(°) */
  swingDeg(): number {
    return (Math.hypot(this.thx, this.thz) * 180) / Math.PI;
  }
  /** 흔들림 크기(m, 에너지로 본 진폭 — 지금 각과 각속도를 함께 본다) */
  swingAmp(): number {
    const Le = this.Le;
    const w2 = G / Le;
    const ax = Math.sqrt(this.thx * this.thx + (this.wx * this.wx) / w2);
    const az = Math.sqrt(this.thz * this.thz + (this.wz * this.wz) / w2);
    return Math.hypot(ax, az) * Le;
  }
  /** 내려가는 속도(+ = 아래로) */
  get sinkSpeed(): number {
    return this.lv;
  }

  snapshot(): number[] {
    return [this.gx, this.gv, this.tz, this.tv, this.L, this.lv, this.thx, this.wx, this.thz, this.wz];
  }
  restore(s: number[]): void {
    [this.gx, this.gv, this.tz, this.tv, this.L, this.lv, this.thx, this.wx, this.thz, this.wz] = s as [number, number, number, number, number, number, number, number, number, number];
  }
  stopAll(): void {
    this.gv = this.tv = this.lv = 0;
  }
  calm(): void {
    this.thx = this.thz = this.wx = this.wz = 0;
  }
}

export function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}
export function approach(v: number, target: number, step: number): number {
  return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
}

// ───────── 시범 조종: 들기 → 옮기기(흔들림 없는 속도 계획) → 기다리기 → 내리기 ─────────

interface AxisPlan {
  d: number;
  V: number;
  Ta: number;
  cruise: number;
}
function axisPlan(d: number, vmax: number, Ta: number): AxisPlan {
  const ad = Math.abs(d);
  if (ad < 1e-3) return { d: 0, V: 0, Ta, cruise: 0 };
  const V = Math.min(vmax, ad / Ta);
  const cruise = Math.max(0, (ad - V * Ta) / V);
  return { d, V: V * Math.sign(d), Ta, cruise };
}
/** 사다리꼴 속도(가속 Ta → 일정 → 감속 Ta). 가속 시간이 진자 주기와 같으면 끝에서 흔들림이 0 이 된다 */
function axisVel(p: AxisPlan, t: number): number {
  if (!p.V) return 0;
  const { Ta, cruise, V } = p;
  if (t < 0) return 0;
  if (t < Ta) return (V * t) / Ta;
  if (t < Ta + cruise) return V;
  if (t < 2 * Ta + cruise) return V * (1 - (t - Ta - cruise) / Ta);
  return 0;
}
function planEnd(p: AxisPlan): number {
  return p.V ? 2 * p.Ta + p.cruise : 0;
}

export interface PilotTarget {
  x: number;
  z: number;
  /** 무게중심이 자리에 놓였을 때의 높이 */
  y: number;
  /** 옮기는 동안 무게중심이 지나야 할 높이 */
  clearY: number;
}

export type PilotPhase = 'lift' | 'move' | 'settle' | 'lower' | 'done';

export class Autopilot {
  phase: PilotPhase = 'lift';
  private t = 0;
  private px: AxisPlan | null = null;
  private pz: AxisPlan | null = null;
  private tries = 0;
  constructor(private target: PilotTarget) {}

  /** 이번 걸음의 속도 명령(m/s, direct) */
  cmd(r: CraneRig, h: number, loadY: number): RigCmd {
    const tg = this.target;
    const c: RigCmd = { g: 0, t: 0, h: 0 };
    this.t += h;
    if (this.phase === 'lift') {
      const need = tg.clearY - loadY;
      // 줄을 감으면 L 이 준다(h 음수)
      const want = -clamp(need * 0.35, -r.lim.vH, r.lim.vH);
      c.h = approach(r.lv, want, r.lim.aH * h);
      if (Math.abs(need) < 0.15 && Math.abs(r.lv) < 0.06) {
        c.h = 0;
        this.startMove(r);
      }
      return c;
    }
    if (this.phase === 'move') {
      c.g = axisVel(this.px!, this.t);
      c.t = axisVel(this.pz!, this.t);
      if (this.t > Math.max(planEnd(this.px!), planEnd(this.pz!)) + 0.05) {
        this.phase = 'settle';
        this.t = 0;
      }
      return c;
    }
    if (this.phase === 'settle') {
      // 남은 위치 차가 있으면 한 번 더 작게 옮긴다
      const pos = r.loadPos({ x: 0, y: 0, z: 0 });
      const ex = tg.x - pos.x;
      const ez = tg.z - pos.z;
      if (this.t > 0.6 && Math.hypot(ex, ez) > 0.08 && this.tries < 2 && r.swingAmp() < 0.3) {
        this.tries++;
        this.startMove(r);
        return c;
      }
      if (this.t > 1.2 && r.swingAmp() < 0.25) {
        this.phase = 'lower';
        this.t = 0;
      }
      return c;
    }
    if (this.phase === 'lower') {
      // 닿을 때까지 천천히(자리보다 조금 아래를 노려 받침에 닿게 한다)
      const need = loadY - tg.y;
      const want = clamp(need * 0.22, 0.12, r.lim.vH * 0.9);
      c.h = approach(r.lv, need > -0.5 ? want : 0, r.lim.aH * h);
      return c;
    }
    return c;
  }

  private startMove(r: CraneRig): void {
    const pos = r.loadPos({ x: 0, y: 0, z: 0 });
    const Ta = r.period;
    // 짐이 크레인 바로 아래 있다고 보고(흔들림 없음) 받침점 이동 거리 = 짐 이동 거리
    this.px = axisPlan(this.target.x - pos.x, r.lim.vG * 0.9, Ta);
    this.pz = axisPlan(this.target.z - pos.z, r.lim.vT * 0.9, Ta);
    this.phase = 'move';
    this.t = 0;
  }
}
