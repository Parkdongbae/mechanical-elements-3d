// 2D 엔진(engine.js 3절 '운동 계산')과 같은 규칙으로 '위치 값' 을 칸에서 칸으로 흘려 보낸다.
// 부품의 motion·maxIn, 부하의 travel, 클러치 주기는 2D 정의를 그대로 부르므로 3D 모형은 2D draw 와 같은 state 를 받는다.
import type { Assignment, G507Api, Level, Pos, Signal, SimResult } from './g507';
import type { State } from './types';

const PI = Math.PI;
const TAU = PI * 2;
export const AMP = 28; // 왕복 기본 진폭(px)
export const LINPX = 40; // 속도 1·1rad 에 해당하는 직선 거리(px)
const ROTARY: Record<string, boolean> = { rot: true, interm: true, osc: true };
export const isRot = (s: Signal | null | undefined): boolean => !!s && !!ROTARY[s.kind];
export const isRod = (s: Signal | null | undefined): boolean => !!s && (s.kind === 'lin' || s.kind === 'recip');
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const ease = (u: number): number => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };

export const partAt = (l: Level, a: Assignment, i: number): string | null => { const c = l.chain[i]!; return c.part ?? (c.slot ? a[c.slot] : undefined) ?? null; };

/** 그리기용 신호: 정답과 상관없이 모든 칸을 이어진 것처럼 본 값 (engine.js displayChain) */
export function displayChain(G: G507Api, level: Level, a: Assignment): { ins: Signal[]; outs: (Signal | null)[]; rej: boolean[] } {
  let s: Signal | null = G.simulate(level, a).signals[0]!;
  const ins: Signal[] = [];
  const outs: (Signal | null)[] = [s];
  const rej: boolean[] = [];
  level.chain.forEach((_, i) => {
    const id = partAt(level, a, i);
    const P = id ? G.parts[id] : undefined;
    if (!P) { ins.push(s ?? G.sig({ kind: 'none' })); rej.push(false); s = null; outs.push(null); return; }
    const bad = s !== null && !P.accepts.includes(s.kind);
    const inS: Signal = !s || bad ? G.sig({ kind: P.accepts[0]! }) : s;
    const r = P.transform(inS, { level, index: i });
    s = !r || r.fail ? inS : G.sig(r);
    if (s.kind === 'none') s = null;
    rej.push(bad); ins.push(inS); outs.push(s);
  });
  return { ins, outs, rej };
}

class Drive {
  private mems: Record<string, number>[] = [];
  private clock = 0;
  private cb: number | undefined;
  constructor(private readonly G: G507Api, private readonly level: Level, private readonly a: Assignment, private readonly sim: SimResult, private readonly upto: number) { this.reset(); }
  reset(): void { this.mems = [{}, ...this.level.chain.map(() => ({}))]; this.clock = 0; this.cb = undefined; }
  step(dq: number, t?: number): Pos[] {
    const { G, sim } = this;
    this.clock += dq;
    let clk = this.clock;
    let d = dq;
    const s = sim.signals[0]!;
    const src = G.sources[this.level.source]!;
    let r: number | Pos;
    if (src.motion) r = src.motion(this.clock, { out: s, dt: dq, mem: this.mems[0]! });
    else if (isRot(s)) r = s.dir * s.speed * this.clock;
    else if (s.kind === 'recip') { const ph = s.speed * this.clock - PI / 2; r = { x: AMP * Math.cos(ph), phase: ph }; }
    else r = (s.kind === 'lin' ? s.dir : 1) * s.speed * LINPX * this.clock;
    let p: Pos = typeof r === 'number' ? { x: r, phase: isRot(s) ? r : s.speed * this.clock } : r;
    const out = [p];
    for (let i = 0; i < this.upto; i++) {
      const a = sim.signals[i]!;
      const b = sim.signals[i + 1]!;
      const P = G.parts[partAt(this.level, this.a, i)!]!;
      const m = this.mems[i + 1]!;
      const x = p.x;
      let ph = p.phase;
      if (P.clutch && sim.ok && t !== undefined) { // 붙은 만큼만 회전을 넘긴다
        const g = G.kit.clutchGain(t);
        m.y = (m.y ?? 0) + (x - (m.px ?? x)) * g;
        m.px = x;
        r = m.y;
        this.cb = (this.cb ?? clk - d) + d * g;
        clk = this.cb;
        d *= g;
      } else if (P.motion) r = P.motion(x, { in: a, out: b, phase: ph, dt: d, mem: m });
      else if (isRot(a) && isRot(b)) r = (x * (b.speed * b.dir)) / (a.speed * a.dir);
      else if (a.kind === b.kind) r = { x: x * (b.speed / a.speed) * (b.kind === 'lin' ? b.dir * a.dir : 1), phase: ph };
      else if (b.kind === 'recip') { ph = b.speed * clk - PI / 2; r = { x: AMP * Math.cos(ph), phase: ph }; }
      else r = (isRot(b) ? b.dir : b.kind === 'lin' ? b.dir * LINPX : LINPX) * b.speed * clk;
      p = typeof r === 'number' ? { x: r, phase: isRot(b) ? r : isRot(a) ? x : ph } : r;
      out.push(p);
    }
    return out;
  }
}

/** 한 번의 작동: 매 프레임 step(dt) 을 부르면 각 단계의 위치가 나온다 (engine.js plan + frame) */
export class Runner {
  readonly upto: number;
  t = 0;
  pos: Pos[];
  /** 직선 운동이 처음으로 돌아가는 순간 잠깐 0→1→0 */
  fade = 0;
  private readonly drive: Drive;
  private readonly n: number;
  private w: number;
  private end = Infinity;
  lo = 0;
  hi = 0;
  private limit = 0;
  private q = 0;
  private hold = 0;
  private readonly rest: Pos[];

  constructor(G: G507Api, level: Level, a: Assignment, readonly sim: SimResult) {
    const n = (this.n = level.chain.length);
    const upto = (this.upto = sim.ok || sim.failAt === n ? n : sim.failAt);
    let vmax = 0;
    let vmin = 1e9;
    let lin = false;
    const sg = sim.signals;
    for (let i = 0; i <= upto; i++) {
      const s = sg[i]!;
      if (s.kind === 'lin') lin = true;
      if (isRot(s) || s.kind === 'recip') { vmax = Math.max(vmax, s.speed); vmin = Math.min(vmin, s.speed); }
    }
    this.w = Math.min(vmax ? Math.min(10 / vmax, Math.max(2.4, 0.6 / vmin)) : 2.4, 7);
    const d = (this.drive = new Drive(G, level, a, sim, upto));
    const lims: number[] = [];
    for (let i = 0; i < upto; i++) { const m = G.parts[partAt(level, a, i)!]!.maxIn; lims.push((typeof m === 'function' ? m(sg[i]!) : m) || Infinity); }
    lims.push((upto === n && G.loads[level.load]!.travel) || Infinity);
    if (lin && upto === n && sim.failAt === n && sim.show === 'reverse') lims[upto] = 18;
    if (lin) {
      let q = 0;
      let x = d.step(0);
      const x0 = x.map((v) => v.x);
      for (let hit = false; !hit && q < 200;) {
        q += 0.02;
        x = d.step(0.02);
        for (let i = 0; i <= upto; i++) if (sg[i]!.kind !== 'recip' && Math.abs(x[i]!.x - x0[i]!) >= lims[i]!) hit = true;
      }
      this.w = vmax ? clamp(q / 3.4, 0.3, 11 / vmax) : clamp(q / 3.4, 0.3, 6);
      if (q / this.w > 5.5) { d.reset(); d.step(0); q = 5.5 * this.w; x = d.step(q); }
      this.end = q;
      this.limit = Math.abs(x[upto]!.x - x0[upto]!) || 1;
    }
    if (sg[upto]?.kind === 'recip') {
      d.reset();
      let lo = 1e9;
      let hi = -1e9;
      const sp = Math.max(sg[upto]!.speed, 1 / 64);
      for (let i = 0; i <= 240; i++) { const v = d.step(i ? TAU / sp / 240 : 0)[upto]!.x; lo = Math.min(lo, v); hi = Math.max(hi, v); }
      this.lo = lo;
      this.hi = hi;
    }
    d.reset();
    this.rest = this.pos = d.step(0);
  }

  step(dt: number): void {
    const { sim } = this;
    this.t += dt;
    const t = this.t;
    const stuck = !sim.ok && !sim.mismatch && (sim.show === 'jam' || sim.show === 'weak');
    const rate = stuck ? (t < 0.45 ? 0.7 : t < 2.6 ? Math.cos(t * 40) * 0.5 : 0) : ease(t / 0.5 + 0.12); // 조금 돌다 걸림
    let dq = this.w * rate * dt;
    if (this.end < Infinity) { // 직선 운동은 끝까지 가면 잠시 멈췄다가 처음부터 다시
      if (this.q + dq >= this.end) { dq = this.end - this.q; this.hold += dt; }
      if (this.hold > 1.5) { this.drive.reset(); this.q = 0; this.hold = 0; dq = 0; this.fade = 0.5; }
    }
    this.q += dq;
    this.pos = this.drive.step(dq, t);
    this.fade = Math.max(0, this.fade - dt);
  }

  /** 단계 i(0 = 동력원, 1..n = 칸, n+1 = 부하)의 그림 상태 */
  state(i: number, dt: number, mem: Record<string, number>, recipIn: boolean, rest: Pos[]): State {
    const { sim, n, pos, upto } = this;
    const fail = !sim.ok && sim.failAt === i - 1;
    const dead = !sim.ok && i - 1 > sim.failAt;
    const stuck = fail && !!sim.mismatch;
    const zero: Pos = { x: 0, phase: 0 };
    const at = (k: number): Pos => (k <= upto ? pos[k] : rest[k]) ?? zero;
    const xo = at(i);
    const xi = i === 0 ? xo : stuck ? zero : at(i - 1);
    const s: State = { in: xi.x, out: i > n ? 0 : xo.x, phase: xi.phase, outPhase: xo.phase, dt, mem, p: 0, lo: 0, hi: 0, mode: !dead && !stuck ? 'run' : 'idle', ok: sim.ok, show: fail ? sim.show : '' };
    if (i === n + 1) {
      if (recipIn) { s.lo = -AMP; s.hi = AMP; }
      if (upto === n) {
        if (sim.signals[n]!.kind === 'recip') { s.lo = this.lo; s.hi = this.hi; }
        if (this.limit) {
          s.p = Math.abs(pos[n]!.x - this.rest[n]!.x) / this.limit;
          if (sim.show === 'reverse') s.p *= -0.15;
          if (sim.show === 'weak') s.p = Math.min(s.p, 0.06);
        }
        if (sim.show === 'leak' && s.p) { const u = (this.t % 2.2) / 2.2; s.p = u < 0.5 ? ease(u * 2) * 0.55 : 0.55 * (1 - ease(u * 2 - 1)); }
      }
    }
    return s;
  }
}

/** 작동 전 자세: 모든 칸이 이어져 있다고 보고 기준 각 0 에서의 위치 */
export function restPose(G: G507Api, level: Level, a: Assignment, d: ReturnType<typeof displayChain>): Pos[] {
  const one = (x: number, s: Signal): Pos => (s.kind === 'recip' ? { x, phase: -PI / 2 } : { x, phase: 0 });
  const s0 = d.outs[0]!;
  const r0 = G.sources[level.source]!.motion?.(0, { out: s0, dt: 0, mem: {} }) ?? 0;
  const out: Pos[] = [typeof r0 === 'number' ? one(r0, s0) : r0];
  level.chain.forEach((_, i) => {
    const id = partAt(level, a, i);
    const b = d.outs[i + 1];
    if (!id || !b) { out.push({ x: 0, phase: 0 }); return; }
    const p = d.rej[i] ? { x: 0, phase: 0 } : out[i]!;
    const P = G.parts[id]!;
    const r = P.motion && !P.clutch ? P.motion(p.x, { in: d.ins[i]!, out: b, phase: p.phase, dt: 0, mem: {} }) : isRot(b) || b.kind !== d.ins[i]!.kind ? 0 : p;
    out.push(typeof r === 'number' ? (b.kind === 'recip' && !P.motion ? one(0, b) : { x: r, phase: isRot(b) ? r : p.phase }) : r);
  });
  return out;
}
