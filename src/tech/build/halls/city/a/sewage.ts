// city-sewage 쓴 물을 처리해 돌려보내요 — 여섯 칸을 차례대로 잇고, 공기를 켜고, 하수를 흘려 강까지 보낸 다음 걸러 낸 둘의 쓰임을 고른다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, type Part } from '../common';
import { SEWAGE } from '../data';
import { AskRun, DEV, Lab, Order, addRow, blinkOnly, setText, show, type Frame, type Step } from '../kit';
import { X_SEWAGE as X } from '../labs';
import { Beads, COL, box, cylX, join, paint, pathLen, type V3 } from '../mech';
import { TankRow, type Kind } from './tanks';

const KINDS: Kind[] = ['sand', 'settle', 'air', 'settle', 'filter', 'dose'];
const CLEANNESS = [0, 0.18, 0.4, 0.75, 0.92, 1];
const X0 = -1.38;
const X1 = 1.32;
const DIRTY = new THREE.Color(0xb98a58);
const PURE = new THREE.Color(0xe9fffb);

class SewageLab extends Lab {
  private row: TankRow;
  private air = false;
  /** 0 잇는 중 · 1 흐르는 중 · 2 강에 닿음 · 3 공기 없이 실패 */
  private phase = 0;
  private t = 0;
  private beads: Beads;
  private side: THREE.Mesh[];
  private order: Order | null = null;
  private asks = new AskRun(X.asks);
  private path: V3[];
  private ui: { air: HTMLButtonElement; run: HTMLButtonElement } | null = null;

  constructor(f: Frame) {
    super(f, SEWAGE, X);
    this.row = new TankRow(f, f.g, X.tanks.map((name, i) => ({ name, kind: KINDS[i]!, clean: CLEANNESS[i]! })), COL.sewage, COL.clean, X0, X1);
    // 하수관(왼쪽, 높은 데서 들어온다)과 강(오른쪽, 가장 낮다)
    const y0 = this.row.base(0) + 0.42;
    f.still(
      join([
        paint(cylX(0.075, 0.5, X0 - 0.2, y0, 0.1, 22), COL.concreteDark),
        paint(cylX(0.055, 0.51, X0 - 0.2, y0, 0.1, 22), 0x4a3a28),
        paint(box(0.1, y0 - 0.06, 0.16, X0 - 0.32, (y0 - 0.06) / 2, 0.1), COL.concreteDark),
        paint(box(0.62, 0.02, 1.16, 1.67, 0.01, 0), COL.soil),
        paint(box(0.5, 0.012, 1.16, 1.71, 0.024, 0), COL.clean),
        paint(box(0.24, 0.02, 0.16, X1 + 0.1, 0.2, 0.14), COL.concrete),
        paint(box(0.03, 0.19, 0.16, X1 + 0.2, 0.1, 0.14), COL.concrete)
      ])
    );
    f.label(X.labels.pipe, X0 - 0.25, y0 + 0.16, 0.2);
    f.label(X.labels.river, 1.72, 0.14, 0.52);
    const p: V3[] = [[X0 - 0.42, y0, 0.2], [X0 + 0.06, y0, 0.2]];
    for (let i = 0; i < 6; i++) p.push([this.row.cx(i) - 0.12, this.row.base(i) + 0.37, 0.18], [this.row.cx(i) + 0.12, this.row.base(i) + 0.37, 0.18]);
    p.push([X1 + 0.04, 0.24, 0.16], [X1 + 0.23, 0.22, 0.16], [X1 + 0.3, 0.05, 0.16], [1.85, 0.05, 0.4]);
    this.path = p;
    this.beads = new Beads(70, f.c.M.rod, [0, 0.4, 0.2], 2.4, 0.02);
    f.g.add(this.beads.mesh);
    // 걸러 낸 것의 갈 곳(맞히면 나타난다)
    this.side = [
      [X.labels.p, this.row.cx(4), 0x9ac06a],
      [X.labels.gas, this.row.cx(1) + 0.1, 0xf0b24a]
    ].map(([text, x, col]) => {
      const m = f.solid(join([paint(box(0.26, 0.2, 0.2, x as number, 0.72, -0.42), col as number), paint(box(0.05, 0.64, 0.05, x as number, 0.32, -0.42), COL.steel)]));
      f.tags(m, [[text as string, x as number, 0.91, -0.3]]);
      return m;
    });
    DEV.report[SEWAGE.id] = () => ({ n: this.order?.n, air: this.air, phase: this.phase, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, _p: ExpPanel): void {
    this.order = new Order(b, 'tank', X.tanks, X.mix, (i) => this.act(() => this.put(i)), X.head);
    const air = btn(X.air[0]!, 'air', () => this.act(() => this.setAir(!this.air)));
    const run = btn(X.run, 'run', () => this.act(() => this.go()), 'mk-btn mk-btn-primary');
    addRow(b, air, run);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.ui = { air, run };
  }
  protected closed(): void {
    this.ui = null;
    this.order = null;
  }
  protected reset(): void {
    this.order?.reset();
    this.asks.reset();
    this.air = !this.open;
    this.phase = this.open ? 0 : 2;
    this.t = this.open ? 0 : 99;
  }
  private put(i: number): void {
    const o = this.order!;
    if (o.pick(i)) return void this.res?.set('info', X.tell[i]!);
    const w = X.wrong;
    this.res?.set('bad', o.n === 0 ? X.first : i === 5 && o.n >= 4 ? w.dose : i >= 4 ? w.late : i === 3 ? w.settle2 : w.air);
  }
  private setAir(on: boolean): void {
    this.air = on;
    if (this.phase === 1 || this.phase === 3) this.phase = 0;
    // 이미 강까지 보낸 뒤에 공기를 끄면 다시 흘려 봐야 한다
    if (this.phase === 2) {
      this.phase = 0;
      this.asks.reset();
    }
    this.res?.set('info', X.airTell[on ? 1 : 0]!);
  }
  private go(): void {
    if (!this.order!.over) return void this.res?.set('bad', X.notYet);
    this.phase = 1;
    this.t = 0;
    this.asks.reset();
    this.res?.set('info', X.running);
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (!r.ok) this.res?.set('bad', r.why);
    else if (this.asks.over) this.finish(`${r.why} ${X.done}`);
    else this.res?.set('info', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    const hint = this.easy && !this.showing && !this.done;
    const o = this.order!;
    o.update(hint, !this.showing);
    setText(u.air, X.air[this.air ? 1 : 0]!);
    blinkOnly([u.air, u.run], !hint || !o.over || this.phase === 1 || this.phase === 2 ? null : this.air ? u.run : u.air);
    this.asks.view(this.phase === 2 && !this.done);
    show(o.root, !this.done && !(o.over && this.phase === 2));
  }
  protected demoSteps(): Step[] {
    const s: Step[] = X.tanks.map((_, i): Step => [0.6 + i * 2.4, () => this.put(i)]);
    s.push([15.4, () => this.setAir(true)], [17.4, () => this.go()], [27.5, () => this.answer(1)], [30.5, () => this.answer(0)]);
    return s;
  }
  tick(dt: number, t: number): void {
    const n = this.open ? (this.order?.n ?? 0) : 6;
    this.row.draw(dt, t, { n, run: 0, air: this.air });
    const asked = this.open ? this.asks.i : 2;
    this.side[0]!.visible = asked > 0;
    this.side[1]!.visible = asked > 1;
    this.beads.begin();
    if (this.phase > 0) {
      this.t += dt;
      const total = pathLen(this.path);
      // 공기가 없으면 공기 통까지만 간다
      const stop = this.air ? total : total * 0.5;
      const go = Math.min(stop, this.t * 0.45);
      this.beads.flow(this.path, t, 0.13, 0.4, DIRTY, Math.min(go, total * 0.5));
      if (go > total * 0.5) {
        const half = cut(this.path, total * 0.5);
        this.beads.flow(half, t, 0.13, 0.4, PURE, go - total * 0.5);
      }
      if (this.phase === 1 && go >= stop) {
        this.phase = this.air ? 2 : 3;
        if (this.air) this.res?.set('info', X.river);
        else this.res?.set('bad', X.noAir);
        this.sync();
      }
    }
    this.beads.end();
  }
}

/** 꺾은선 길에서 처음부터 d 만큼 잘라 낸 나머지 */
function cut(p: readonly V3[], d: number): V3[] {
  for (let k = 0; k + 1 < p.length; k++) {
    const l = pathLen([p[k]!, p[k + 1]!]);
    if (d < l) {
      const u = d / l;
      const at = [0, 1, 2].map((q) => p[k]![q]! + (p[k + 1]![q]! - p[k]![q]!) * u) as V3;
      return [at, ...p.slice(k + 1)];
    }
    d -= l;
  }
  return [p[p.length - 1]!];
}

export function buildSewage(f: Frame): Part {
  const lab = new SewageLab(f);
  lab.mount({ dist: 4.15, h: 1.4, look: 0.42, notes: ['simple', 'size', '물 색은 맑은 정도를 나타낸 그림 표현이에요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
