// stone-pit-build 움집을 지어 봐요 — 부품 카드 여덟을 차례대로 눌러 짓는다. 이르게 누르면 무엇이 아직 없는지 말한다.
// 이엉은 어디부터 얹을지 묻고(아래에서 위로), 아래층부터 차례로 나타난다.

import * as THREE from 'three';
import { clamp01, ease, type Part } from '../common';
import { HUT } from '../data';
import { DEV, Lab, picks, show, type Frame, type Hint, type Picks, type Step } from '../kit';
import { X_HUT as X } from '../labs';
import { BANDS, DEEP, H, hutGeo } from './hut';

const S = 0.4;
const Y = (DEEP + 0.35) * S;
const Z = 0.52;
/** 파는 깊이(m) */
const DIG = 0.9;
const [PIT, POST, RIDGE, RAFTER, SHORT, LATH, THATCH, DOOR] = [0, 1, 2, 3, 4, 5, 6, 7];
/** 카드를 놓는 순서(차례를 그대로 보이지 않게 섞는다) */
const ORDER = [LATH, POST, THATCH, PIT, RAFTER, DOOR, RIDGE, SHORT] as number[];

class HutLab extends Lab {
  /** 놓은 부품 수(차례대로만 놓인다) */
  private n = 0;
  private ask = false;
  private grow: number[] = [];
  private deep = 0;
  private fill: THREE.Mesh;
  private fire: THREE.Mesh;
  private part: THREE.Mesh[];
  private cuts: number[];
  private tags: THREE.Mesh[];
  private ui: { cards: Picks; from: Picks } | null = null;

  constructor(f: Frame) {
    super(f, HUT, X);
    const g = hutGeo(S);
    this.cuts = g.cuts;
    f.still(g.ground.translate(0, Y, Z));
    this.fill = f.solid(g.fill, 0, Y - DEEP * S, Z);
    this.fire = f.solid(g.hearth, 0, Y, Z);
    this.part = [g.posts, g.ridge, g.rafters, g.short, g.laths, g.thatch, g.door].map((q) => f.solid(q, 0, Y, Z));
    this.grow = this.part.map(() => 0);
    const L = X.labels;
    const h = H * S;
    const z = Z + 0.05;
    // 놓은 부품의 이름표만 보인다
    this.tags = (
      [
        [[L.size, 0.95, Y - 0.07, z], [L.hearth, 0.0, Y - DIG * S - 0.06, z]],
        [[L.post, -0.6, Y - 0.1, z], [L.gap, 0, Y + 0.12, z]],
        [[L.ridge, -0.1, Y + h + 0.03, z + 0.03]],
        [[L.rafter, -1.13, Y + 0.3, z]],
        [[L.short, 0.62, Y + h * 0.66, z + 0.02], [L.high, -0.68, Y + h * 0.66, z + 0.02]],
        [[L.lath, 0.28, Y + 0.46, z]],
        [[L.thatch, -0.86, Y + h * 0.9, z]],
        [[L.door, 1.28, Y + 0.33, z + 0.04]]
      ] as [string, number, number, number][][]
    ).map((list) => f.tags(f.g, list, 0.042));
    DEV.report[HUT.id] = () => ({ n: this.n, ask: this.ask, grow: this.grow, deep: this.deep });
  }
  protected build(b: HTMLElement): void {
    this.ui = {
      cards: picks(b, 'part', ORDER.map((i) => X.parts[i]!), (i) => this.act(() => this.put(ORDER[i]!)), X.head),
      from: picks(b, 'from', X.from, (i) => this.act(() => this.roof(i)), X.fromHead)
    };
    this.ui.cards.buttons.forEach((q) => (q.style.flex = '1 1 22%'));
  }
  protected reset(): void {
    // 창이 닫혀 있으면 다 지은 모습
    this.n = this.open ? 0 : 8;
    this.ask = false;
    this.grow = this.part.map(() => (this.open ? 0 : 1));
    if (!this.open) this.deep = DIG;
  }
  protected closed(): void {
    this.ui = null;
  }
  /** 아직 놓을 수 없는 까닭 */
  private why(i: number): string {
    if (this.n <= PIT) return X.needPit;
    if (i === RIDGE || (i !== POST && this.n <= POST)) return X.needPost;
    if (i === RAFTER) return X.needRidge;
    if (i === SHORT) return X.needRafterFirst;
    if (this.n <= RAFTER) return i === LATH ? X.needRafter : i === THATCH ? X.needLath : X.needRoof;
    if (i === LATH) return X.needShort;
    return i === THATCH ? X.needLath : X.needRoof;
  }
  private put(i: number): void {
    if (i < this.n) return this.info(X.already);
    if (i > this.n) return this.bad(this.why(i));
    if (i === THATCH) {
      this.ask = true;
      return this.info(X.fromAsk);
    }
    this.add();
  }
  private add(): void {
    this.ask = false;
    this.n++;
    if (this.n === 8) this.complete(X.ok);
    else this.info(X.did[this.n - 1]!);
  }
  private roof(i: number): void {
    if (!this.ask) return;
    if (i === 0) return this.bad(X.fromBad);
    this.add();
  }
  protected sync(): void {
    const u = this.ui!;
    u.cards.buttons.forEach((q, k) => {
      const on = ORDER[k]! < this.n;
      q.className = on ? 'done' : this.ask && ORDER[k] === THATCH ? 'sel' : '';
      q.setAttribute('aria-pressed', String(on));
    });
    show(u.from.root, this.ask);
  }
  protected hint(): Hint | null {
    if (this.n > 7) return null;
    return [X.tips[this.n]!, this.ask ? this.ui!.from.buttons[1] : this.ui!.cards.buttons[ORDER.indexOf(this.n)]];
  }
  protected demoSteps(): Step[] {
    const list: Step[] = [];
    let t = 0.8;
    for (let i = 0; i < 8; i++) {
      list.push([t, () => this.put(i)]);
      if (i === THATCH) list.push([(t += 2.0), () => this.roof(1)]);
      t += i === THATCH ? 4.4 : 2.7;
    }
    return list;
  }
  tick(dt: number): void {
    this.deep = ease(this.deep, this.n > PIT ? DIG : 0, dt, 2.6);
    this.fill.scale.y = Math.max(0.001, DEEP - this.deep);
    this.fire.position.y = Y - this.deep * S;
    this.fire.visible = this.n > PIT && this.deep > 0.6;
    this.part.forEach((m, k) => {
      const on = this.n > k + 1;
      // 기둥은 바닥을 다 판 뒤에 선다
      if (!on) this.grow[k] = 0;
      else if (k > 0 || this.deep > DIG - 0.05) this.grow[k] = clamp01(this.grow[k]! + dt / (k + 1 === THATCH ? 2.4 : 0.7));
      const q = this.grow[k]!;
      m.visible = q > 0;
      if (k + 1 === THATCH) m.geometry.setDrawRange(0, this.cuts[Math.min(BANDS, Math.ceil(q * BANDS))]!);
      else m.position.y = Y + (1 - q) * (1 - q) * 0.25;
    });
    this.tags.forEach((m, k) => (m.visible = k ? this.grow[k - 1]! >= 1 && this.n > k : this.fire.visible));
  }
}

export function buildHut(f: Frame): Part {
  const lab = new HutLab(f);
  lab.mount({ dist: 4.1, h: 1.35, look: 0.72, bubbleY: 2.7 });
  return { update: (dt, t) => lab.update(dt, t) };
}
