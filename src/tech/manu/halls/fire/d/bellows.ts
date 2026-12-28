// fire-bellows 풀무와 쇠 부리는 노 — 왼쪽 풀무 통(앞을 튼 모양), 가운데 바람길, 오른쪽 노 단면.
// 당기면(막이가 왼쪽으로) 위의 흡입구가 열려 공기가 들어오고, 밀면 막이가 공기를 눌러 바람길 → 송풍관 → 숯으로 간다. 흐름은 한쪽으로만 간다.
// 온도는 눈금 없는 연습용 막대: 미는 동안 오르고 쉬면 내려간다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, clamp01, ease, el, photoStand } from '../common';
import { BELLOWS, X_BELLOWS as X, fill } from '../data';
import { Flame, Flow, Glow } from '../fx';
import { DEV, HoldPad, Lab, bar, setText, type Bar, type Frame } from '../kit';
import { COL, box, join, paint } from '../shape';
import { FURN, bed, bellowsGeo, furnaceGeo, pistonGeo } from './furnace';

const X0 = -0.98;
const X1 = -0.44;
const HB = 0.3;
const DB = 0.26;
const FH = 0.74;
const FX = 0.62;
const BLOW = FURN.blow * FH;
const IX = X1 - 0.12;
const TOP = 0.05 + HB;
/** 막이: 다 민 자리·당긴 거리 */
const P0 = X1 - 0.2;
const STROKE = 0.3;
const BAND: [number, number] = [0.5, 0.78];

class BellowsLab extends Lab {
  /** 0 = 다 밀었음, 1 = 다 당겼음 */
  private q = 0;
  private temp = 0;
  private held = 0;
  /** 시범이 스스로 풀무질하나 */
  private auto = 0;
  private piston: THREE.Mesh;
  private inFlap: THREE.Mesh;
  private outFlap: THREE.Mesh;
  private inAir: Flow;
  private outAir: Flow;
  private gas: Flow[];
  private flame: Flame;
  private coal: Glow;
  private pad: HoldPad | null = null;
  private tempB: Bar | null = null;
  private goal: HTMLElement | null = null;
  private say = '';

  constructor(f: Frame) {
    super(f, BELLOWS, X);
    const end = FX - (FURN.rIn + 0.15) * FH;
    f.still(bellowsGeo(X0, X1, HB, DB, end, BLOW));
    f.still(furnaceGeo(FH), FX, 0, 0);
    this.piston = f.solid(pistonGeo(HB, DB, 0.5), P0, 0.05 + HB / 2, 0);
    this.inFlap = f.solid(paint(box(0.1, 0.008, DB * 0.8, 0.05, 0, 0), COL.leather), IX - 0.05, TOP - 0.026, 0);
    this.outFlap = f.solid(paint(box(0.008, 0.075, 0.09, 0, -0.0375, 0), COL.leather), X1 + 0.03, BLOW + 0.034, -0.02);
    this.coal = new Glow(f.g, join(bed(FH, 0.08, 0.62, 95, 0.036, COL.charcoal, 200)));
    this.coal.mesh.position.set(FX, 0, 0);
    this.flame = new Flame(f.g, 6, 0.2, 0.06, 0.2, 13);
    this.flame.mesh.position.set(FX, 0.62 * FH, -0.05);
    this.inAir = new Flow(f.g, [[IX + 0.03, TOP + 0.2, 0.05], [IX, TOP + 0.06, 0.05], [IX - 0.02, TOP - 0.07, 0.06], [IX - 0.05, 0.05 + HB * 0.45, 0.08]], 5, 0x4aa3df, 0.017);
    this.outAir = new Flow(f.g, [[X1 - 0.09, 0.05 + HB * 0.45, 0.08], [X1 - 0.02, BLOW, 0.05], [X1 + 0.12, BLOW, 0.02], [end, BLOW, 0.02], [FX - (FURN.rIn - 0.02) * FH, BLOW, 0.02]], 8, 0x4aa3df, 0.017);
    this.gas = [-0.07, 0.07].map((x) => new Flow(f.g, [[FX + x * 0.6, BLOW + 0.06, 0.05], [FX + x, FH * 0.6, 0.05], [FX + x * 0.8, FH + 0.06, 0.02], [FX + x * 1.2, FH + 0.26, 0]], 6, 0xff8a2a, 0.015));
    const L = X.labels;
    f.label(L.box, (X0 + X1) / 2 - 0.05, 0.03, DB / 2 + 0.07);
    f.label(L.inlet, IX + 0.17, TOP + 0.05, 0.1);
    f.label(L.duct, (X1 + end) / 2, BLOW + 0.1, 0.05);
    f.label(L.tuyere, FX - 0.27, BLOW - 0.1, 0.06);
    f.label(L.furnace, FX - 0.31, FH * 0.75, 0.03);
    f.label(L.coal, FX, 0.03, 0.1);
    f.tag(this.piston, L.disc, 0.02, -HB / 2 + 0.06, DB / 2 + 0.02, 0.042);
    f.tag(this.piston, L.handle, -0.46, 0.075, 0.09, 0.042);
    photoStand(f.c, f.slot, f.top, { lx: 1.24, lz: -0.34, y: 0.62, width: 0.5 });
    DEV.report[BELLOWS.id] = () => ({ q: +this.q.toFixed(2), 온도: +this.temp.toFixed(2), 버틴: +this.held.toFixed(1), 들어옴: this.inAir.on, 나감: this.outAir.on, res: this.res?.kind() });
  }
  private get need(): number {
    return this.easy ? 8 : 15;
  }
  protected build(p: ExpPanel): void {
    this.goal = el('p', 'mfr-tip');
    p.body.appendChild(this.goal);
    this.pad = new HoldPad(p.body, [['pull', X.pull], ['push', X.push]], () => this.act(() => undefined));
    this.pad.root.style.gridTemplateColumns = '1fr 1fr';
    this.tempB = bar(p.body, X.temp, BAND);
  }
  protected closed(): void {
    this.pad?.dispose();
    this.pad = null;
    this.tempB = null;
    this.goal = null;
  }
  protected reset(): void {
    this.q = 0;
    this.temp = 0;
    this.held = 0;
    this.auto = 0;
    this.say = '';
    this.hush = 0;
    this.pad?.clear();
  }
  /** 처음으로 돌린 뒤 지난 시간(초) */
  private hush = 0;
  private tell(kind: 'info' | 'bad', t: string): void {
    if (this.say === t) return;
    // 「시범을 멈추고 처음부터」 알림은 2.5초 동안 덮어쓰지 않는다
    if (this.say === '' && this.hush < 2.5 && this.res?.kind() === 'info') return;
    this.say = t;
    this.res?.set(kind, t);
  }
  protected demoSteps(): [number, () => void][] {
    return [[0.3, () => (this.auto = 1)]];
  }
  tick(dt: number): void {
    const on = this.pad?.step(dt) ?? new Set<string>();
    let v = 0;
    this.hush += dt;
    if (!this.open) {
      // 진열: 천천히 저절로 당겼다 민다
      if (!this.auto) this.auto = 1;
      v = this.auto * 0.45;
      if (this.q >= 1) this.auto = -1;
      if (this.q <= 0 && this.auto < 0) this.auto = 1;
    } else if (this.auto) {
      const rest = this.auto > 0 ? false : this.q <= 0 && this.temp > 0.7;
      if (this.q >= 1) this.auto = -1;
      else if (this.q <= 0 && this.auto < 0 && !rest) this.auto = 1;
      v = rest || this.done ? 0 : this.auto * 1.2;
    } else if (!this.done) {
      if (on.has('pull')) v = 1.2;
      else if (on.has('push')) v = -1.2;
      if ((v > 0 && this.q >= 1) || (v < 0 && this.q <= 0)) this.tell('info', X.end);
    }
    const q0 = this.q;
    this.q = clamp01(q0 + v * dt);
    const moved = (this.q - q0) / Math.max(dt, 1e-4);
    const wind = moved < -0.05 ? 1 : 0;
    this.temp = clamp01(this.temp + (wind * (this.open ? 0.32 : 0.7) - 0.17 * this.temp) * dt);
    const arrows = this.easy || !this.open;
    this.inAir.on = arrows && moved > 0.05;
    this.outAir.on = arrows && wind > 0;
    this.inAir.update(dt, 0.5);
    this.outAir.update(dt, 0.75);
    for (const g of this.gas) {
      g.on = arrows && this.temp > 0.2;
      g.update(dt, 0.12 + this.temp * 0.25);
    }
    this.piston.position.x = P0 - this.q * STROKE;
    this.inFlap.rotation.z = ease(this.inFlap.rotation.z, moved > 0.05 ? -0.75 : 0, dt, 10);
    this.outFlap.rotation.z = ease(this.outFlap.rotation.z, wind ? 0.95 : 0, dt, 10);
    this.flame.set(0.15 + this.temp * 0.85);
    this.flame.update(dt);
    this.coal.set(0.02 + this.temp * 0.85);
    if (!this.open) return;
    const T = this.temp;
    const state = T < 0.15 ? 0 : T < BAND[0] ? 1 : T <= BAND[1] ? 2 : 3;
    this.tempB?.set(T, X.state[state]!, state === 3 ? 'rgba(224,70,50,.85)' : undefined);
    if (this.done) return;
    if (state === 2) this.held += dt;
    setText(this.goal, fill(X.goal, { 수: Math.min(this.need, Math.floor(this.held)), 모두: this.need }));
    if (this.held >= this.need) {
      this.finish(X.done);
      return;
    }
    if (state === 3) this.tell('bad', X.hot);
    else if (moved > 0.05) this.tell('info', X.pulling);
    else if (wind) this.tell('info', X.pushing);
    else if (this.held > 0.5 && state < 2 && !on.size) this.tell('info', X.cold);
  }
}

export function buildBellows(f: Frame): Part {
  const l = new BellowsLab(f);
  l.mount({ dist: 2.75, h: 0.95, look: 0.34, notes: ['exp', 'simple'], bubbleY: 2.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
