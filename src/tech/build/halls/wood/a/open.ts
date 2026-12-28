// wood-gudeul-build 구들을 뜯어 봐요 — 방바닥 진흙과 구들장을 걷고, 부품 아홉을 눌러 하는 일을 읽는다(보통: 하는 일을 보고 부품 찾기).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { photoStand, type Part } from '../common';
import { BUILD, fill } from '../data';
import { AskRun, DEV, Lab, bar, picks, setText, show, slide, type Bar, type Frame, type Picks, type Slide, type Step } from '../kit';
import { PARTS, X_BUILD as X } from '../labs';
import { Arrows, C_LOAD, type V3 } from '../mech';
import { FLOOR, Gudeul } from './gudeul';

/** 부품을 가리키는 화살표가 닿는 자리(PARTS 차례) */
const SPOT: V3[] = [[-1.15, 0.24, 0.3], [-0.84, 0.31, 0.3], [-0.1, 0.32, 0.3], [0.25, 0.35, 0.2], [-0.35, 0.43, 0.42], [0.2, FLOOR, 0.2], [0.79, 0.35, 0.3], [0.94, 0.2, 0.36], [1.22, 1.24, 0.2]];
/** 「~이에요/~예요」: 끝 글자에 받침이 있으면 「이에요」 */
const isIt = (w: string): string => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '이에요' : '예요');
const CLAY = 5;
const STONES = 4;

class OpenLab extends Lab {
  private m: Gudeul;
  private peel = 0;
  private sel = -1;
  private read = PARTS.map(() => false);
  private bad = -1;
  private at = 0;
  private arrow: Arrows;
  private names: THREE.Mesh;
  private clayTag: THREE.Mesh;
  private stoneTag: THREE.Mesh;
  /** 보통: 하는 일 물음(답은 부품 단추로 고른다) */
  private asks = new AskRun(X.ask.map((q, i) => ({ q, a: PARTS, ok: i, why: PARTS.map((_, k) => (k === i ? X.tell[i]! : fill(X.wrong, { 부품: isIt(PARTS[k]!), 설명: X.tell[k]!.split(' — ')[1]! }))) })));
  private ui: { peel: Slide; tip: HTMLElement; part: Picks; count: Bar } | null = null;

  constructor(f: Frame) {
    super(f, BUILD, X);
    this.m = new Gudeul(f, [3]);
    this.m.place();
    this.arrow = new Arrows(1, f.c.M.rod, [0, 0.6, 0.3], 1.8, 0.016);
    f.g.add(this.arrow.group);
    this.names = f.tags(f.g, [[PARTS[0], -1.2, 0.51, 0.46], [PARTS[1], -0.86, 0.12, 0.45], [PARTS[2], -0.15, 0.12, 0.45], [PARTS[3], 0.32, 0.12, 0.45], [PARTS[6], 0.68, 0.12, 0.45], [PARTS[7], 0.98, 0.12, 0.45], [PARTS[8], 1.46, 1.0, 0.3]]);
    this.clayTag = f.tags(f.g, [[PARTS[CLAY], 0.45, 0.6, 0.45]]);
    this.stoneTag = f.tags(f.g, [[PARTS[STONES], -0.35, 0.41, 0.45]]);
    photoStand(f.c, f.slot, f.top, { lx: -0.2, lz: -0.58, y: 1.78, width: 0.76 });
    DEV.report[BUILD.id] = () => ({ peel: this.peel, sel: this.sel, read: this.read.filter(Boolean).length, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const tip = document.createElement('p');
    tip.className = 'wdh-tip';
    this.ui = {
      peel: slide(p, 'peel', { label: X.peel, min: 0, max: 2, value: 0, format: (v) => X.peelText[v]!, ends: X.peelEnds, onInput: (v) => this.act(() => this.setPeel(v), true) }),
      tip,
      part: null as unknown as Picks,
      count: null as unknown as Bar
    };
    b.appendChild(tip);
    this.ui.part = picks(b, 'part', PARTS, -1, (i) => this.act(() => this.pick(i)), X.head);
    this.ui.count = bar(b, X.count);
  }
  protected reset(): void {
    this.peel = 0;
    this.sel = -1;
    this.bad = -1;
    this.read = PARTS.map(() => false);
    this.asks.reset();
  }
  protected closed(): void {
    this.ui = null;
  }
  private setPeel(v: number): void {
    this.peel = v;
    if (this.sel >= 0 && this.gone(this.sel)) this.sel = -1;
    if (!this.done) this.res?.set('info', X.peelText[v]!);
  }
  private gone(i: number): boolean {
    return (i === CLAY && this.peel >= 1) || (i === STONES && this.peel >= 2);
  }
  private pick(i: number): void {
    if (this.gone(i) && (this.easy || this.showing)) return void this.res?.set('info', X.lifted);
    this.sel = i;
    if (this.easy || this.showing) {
      this.read[i] = true;
      if (this.read.every(Boolean)) this.finish(`${X.tell[i]!} ${X.ok}`);
      else this.res?.set('info', X.tell[i]!);
      return;
    }
    const r = this.asks.pick(i);
    this.bad = r.ok ? -1 : i;
    if (r.ok) this.read[i] = true;
    if (this.asks.over) this.finish(`${r.why} ${X.ok}`);
    else this.res?.set(r.ok ? 'info' : 'bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    this.names.visible = this.easy || this.showing || this.done;
    if (!u) return;
    u.peel.set(this.peel);
    const asking = !this.easy && !this.showing && !this.asks.over;
    show(u.tip, asking);
    setText(u.tip, asking ? X.ask[this.asks.i]! : '');
    u.part.buttons.forEach((q, i) => {
      q.className = i === this.bad ? 'bad' : this.read[i] ? (i === this.sel ? 'sel good' : 'good') : i === this.sel ? 'sel' : '';
      q.setAttribute('aria-pressed', String(i === this.sel));
    });
    const n = this.read.filter(Boolean).length;
    u.count.set(n / 9, `${n} / 9`, 'rgba(80,170,110,.7)');
  }
  protected demoSteps(): Step[] {
    const s: Step[] = PARTS.map((_, i): Step => [0.6 + i * 2.2, () => this.pick(i)]);
    // 진흙까지 읽은 뒤에 차례로 걷어 속을 보인다
    const end = 0.6 + 9 * 2.2;
    s.push([end, () => this.setPeel2(1)], [end + 1.8, () => this.setPeel2(2)]);
    return s;
  }
  /** 시범이 걷을 때는 읽은 글을 그대로 둔다 */
  private setPeel2(v: number): void {
    this.peel = v;
  }
  tick(dt: number, t: number): void {
    const { m } = this;
    m.clay.visible = this.peel < 1;
    m.stones.visible = this.peel < 2;
    this.clayTag.visible = this.names.visible && this.peel < 1;
    this.stoneTag.visible = this.names.visible && this.peel < 2;
    m.smoke(t, 1);
    m.flame.scale.setScalar(1 + 0.08 * Math.sin(t * 9));
    m.heat.forEach((_, i) => (m.heat[i] = 0.9 - 0.035 * i));
    this.at += dt;
    this.arrow.begin();
    if (this.sel >= 0 && this.open) {
      const [x, y, z] = SPOT[this.sel]!;
      const b = 0.02 * Math.sin(this.at * 5);
      this.arrow.add([x, y + 0.3 + b, z + 0.06], [x, y + 0.03 + b, z + 0.02], C_LOAD, 1);
    }
    this.arrow.end();
    m.tint();
  }
}

export function buildOpen(f: Frame): Part {
  const lab = new OpenLab(f);
  lab.mount({ dist: 3.3, h: 1.15, look: 0.72, side: 0.95, notes: ['simple', 'size', '고래의 기울기는 실제보다 크게 그렸어요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
