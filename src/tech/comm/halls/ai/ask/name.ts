// ai-name 이름이 퍼진 여름과 두 번의 겨울 — 굽이도는 길에 표지 열 개. 표지를 누르면 빛나는 공이 그 앞으로 가고 글이 보인다. 아래 카드 다섯 장은 이른 차례로 놓는다.
// 길의 높이는 모두 같다(관심의 크기를 숫자로 확인하지 못했으므로 높낮이로 나타내지 않는다). 겨울로 꼽는 두 곳만 길이 희다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, ease } from '../common';
import { NAME, X_NAME as X } from '../data';
import { DEV, Lab, Order, head, picks, type Frame, type Picks } from '../kit';
import { COL, ball, box, coneY, cylY, paint, rodG, type V3 } from '../mech';
import { Dots, Path } from '../props';

const N = X.signs.length;
/** 표지 자리(길을 따라 두 줄로 굽이돈다) */
const AT: V3[] = X.signs.map((_, i) => {
  const row = i < 5 ? 0 : 1;
  const k = row ? 9 - i : i;
  return [-1.8 + k * 0.9, 0, row ? 0.38 : -0.42];
});
const ROAD: V3[] = [[-2.15, 0.035, -0.42], ...AT.slice(0, 5).map(([x, , z]) => [x, 0.035, z] as V3), [2.1, 0.035, -0.3], [2.1, 0.035, 0.26], ...AT.slice(5).map(([x, , z]) => [x, 0.035, z] as V3), [-2.15, 0.035, 0.38]];

class NameLab extends Lab {
  private at = -1;
  private seen = X.signs.map(() => false);
  private n = 0;
  private bad = -1;
  private k = 0;
  private path = new Path(ROAD);
  private stops: number[];
  private ball: THREE.Mesh;
  private lamps: Dots;
  private ui: { signs: Picks; order: Order } | null = null;

  constructor(f: Frame) {
    super(f, NAME);
    // 길 위 표지까지의 비율
    this.stops = AT.map((p) => {
      let best = 0;
      let d = 1e9;
      for (let i = 0; i <= 400; i++) {
        const q = this.path.get(i / 400);
        const e = Math.hypot(q[0] - p[0], q[2] - p[2]);
        if (e < d) [d, best] = [e, i / 400];
      }
      return best;
    });
    const road: THREE.BufferGeometry[] = [];
    for (let i = 0; i + 1 < ROAD.length; i++) {
      const [a, b] = [ROAD[i]!, ROAD[i + 1]!];
      road.push(paint(rodG([a[0], 0.012, a[2]], [b[0], 0.012, b[2]], 0.105, 16).scale(1, 0.2, 1), 0x7a74b8));
      road.push(paint(cylY(0.105, 0.024, b[0], 0.012, b[2], 24), 0x7a74b8));
    }
    // 겨울: 흰 길과 눈 언덕, 눈 앉은 나무
    for (const i of X.winter) {
      const [x, , z] = AT[i]!;
      road.push(paint(box(0.62, 0.012, 0.21, x, 0.03, z), COL.snow));
      for (const [dx, dz, r] of [[-0.26, -0.2, 0.07], [0.12, -0.24, 0.09], [0.3, 0.17, 0.06]] as const) road.push(paint(ball(r, 0, 0, 0, 14).scale(1.5, 0.6, 1).translate(x + dx, 0.0, z + dz), COL.snow));
      road.push(paint(cylY(0.012, 0.08, x + 0.3, 0.04, z - 0.2, 8), COL.woodDark), paint(coneY(0.004, 0.07, 0.16, x + 0.3, 0.15, z - 0.2, 12), 0x5b8a78), paint(coneY(0.004, 0.045, 0.07, x + 0.3, 0.215, z - 0.2, 12), COL.snow));
    }
    f.still([
      paint(box(4.4, 0.012, 1.6, 0, 0.004, 0), 0xcfe0c4),
      ...road,
      // 표지 기둥
      ...AT.flatMap(([x, , z]) => [paint(cylY(0.012, 0.3, x, 0.15, z - 0.13, 10), COL.steel), paint(cylY(0.035, 0.02, x, 0.02, z - 0.13, 16), COL.dark)])
    ]);
    X.signs.forEach((s, i) => {
      const [x, , z] = AT[i]!;
      f.label(s.y, x, 0.35, z - 0.12);
      if (X.winter.includes(i)) f.label(X.winterTag, x - 0.2, 0.12, z + 0.16);
    });
    this.lamps = new Dots(f.g, N, 0.03, 0x8a90a0);
    this.ball = f.solid([paint(ball(0.06, 0, 0.06, 0, 24), COL.gold), paint(cylY(0.066, 0.01, 0, 0.06, 0, 24), COL.violet)]);
    DEV.report[NAME.id] = () => ({ at: this.at, seen: this.seen.filter(Boolean).length, n: this.n, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel): void {
    const b = p.body;
    head(b, X.signHead);
    const signs = picks(b, 'sign', X.signs.map((s) => s.y), (i) => this.act(() => this.go(i), true), '18%');
    head(b, X.orderHead);
    this.ui = { signs, order: new Order(b, 'step', X.cards, X.mix, (i) => this.act(() => this.put(i))) };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.at = -1;
    this.seen = X.signs.map(() => !this.open);
    this.n = 0;
    this.bad = -1;
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.signs.set(this.at, this.seen);
    u.order.set(this.n, this.bad, false, this.easy);
  }
  protected busy(): boolean {
    return this.at >= 0 && Math.abs(this.k - this.stops[this.at]!) > 0.01;
  }
  private go(i: number): void {
    this.at = i;
    this.bad = -1; // 표지를 다시 읽으면 틀린 카드 표시를 지운다
    this.seen[i] = true;
    this.res?.set('info', `${X.signs[i]!.y} — ${X.signs[i]!.t}`);
  }
  private put(i: number): void {
    this.bad = -1;
    if (i < this.n) return void this.res?.set('info', X.already);
    if (i > this.n) {
      this.bad = i;
      return void this.res?.set('bad', X.wrong[i]!);
    }
    this.n++;
    if (this.n === X.cards.length) this.finish(X.ok);
    else this.res?.set('info', X.put[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    return [...X.signs.map((_, i) => [0.6 + i * 2.4, () => this.go(i)] as [number, () => void]), [0.6 + N * 2.4, () => undefined]];
  }
  tick(dt: number, t: number): void {
    // 창이 닫혀 있으면 공이 길을 천천히 따라간다
    if (!this.open) this.k = (t * 0.03) % 1;
    else if (dt) this.k = ease(this.k, this.at < 0 ? 0 : this.stops[this.at]!, dt, 3.2);
    this.ball.position.set(...this.path.get(this.k));
    this.ball.position.y = 0.02;
    AT.forEach(([x, , z], i) => this.lamps.put(i, x, 0.42, z - 0.13, i === this.at ? 1.5 : 1, i === this.at ? 0xffc21a : this.seen[i] ? 0xf0b040 : 0x8a90a0));
    this.lamps.flush();
  }
}

export function buildName(f: Frame): Part {
  const lab = new NameLab(f);
  lab.mount({ dist: 3.75, h: 2.0, look: 0.12, notes: X.notes, wide: 1.15, bubbleY: 2.0 });
  return { update: (dt, t) => lab.update(dt, t) };
}
