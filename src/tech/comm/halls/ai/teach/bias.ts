// ai-bias 눈밭의 늑대 — 본보기 여섯 장으로 가르친 뒤 새 장면 네 칸을 시험한다. 답할 때 살핀 곳(배경 바닥 또는 동물)에 불빛이 켜진다. 셈은 logic.ts.
// 늑대와 썰매개는 서 있기만 한다.

import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, Board, ease, fitText, table } from '../common';
import { BIAS, X_BIAS as X } from '../data';
import { Asker, DEV, Lab, head, picks, type Frame, type Picks } from '../kit';
import { BUNDLES, SCENES, lookFor, saysWolf } from '../logic';
import { COL, box, coneY, cylY, join, paint } from '../mech';
import { Boxes, Herd, RING, Rings, animalG } from '../props';

const BACK = BUNDLES[0]!.map((_, i): [number, number] => [-1.35 + i * 0.54, -0.52]);
const FRONT = SCENES.map((_, i): [number, number] => [-1.29 + i * 0.86, 0.3]);
/** 뒷줄 단의 높이 */
const SHELF = 0.58;

class BiasLab extends Lab {
  private b = -1;
  private at = -1;
  private seen = [
    [false, false, false, false],
    [false, false, false, false]
  ];
  private knew = [false, false];
  private badAns = -1;
  private glow = 0;
  private wolves: Herd;
  private dogs: Herd;
  private tiles: Boxes;
  private spots: Rings;
  private wash: Boxes;
  private says: Board[];
  private drawn = '';
  private ui: { packs: Picks; scenes: Picks; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, BIAS);
    f.still([
      // 뒷줄은 앞줄 칸막이에 가리지 않게 단 위에 올린다
      paint(box(3.4, SHELF, 0.5, 0, SHELF / 2, -0.52), 0x8f88c8),
      paint(box(3.44, 0.03, 0.54, 0, SHELF + 0.015, -0.52), COL.brass),
      ...BACK.map(([x, z]) => paint(box(0.5, 0.05, 0.42, x, SHELF + 0.03, z), COL.navy)),
      ...FRONT.flatMap(([x, z]) => [paint(box(0.8, 0.05, 0.66, x, 0.025, z), COL.navy), paint(box(0.8, 0.46, 0.03, x, 0.23, z - 0.33), 0xb8d4ea), ...[-1, 1].map((s) => paint(box(0.03, 0.46, 0.3, x + s * 0.385, 0.23, z - 0.18), COL.navy))]),
      // 장면마다 나무 한 그루(눈밭은 흰 나무)
      ...FRONT.flatMap(([x, z], i) => [paint(cylY(0.018, 0.1, x - 0.24, 0.1, z - 0.2, 10), COL.woodDark), paint(coneY(0.004, 0.09, 0.26, x - 0.24, 0.28, z - 0.2, 14), SCENES[i]!.snow ? 0xdfeaf2 : 0x3f8a50)])
    ]);
    this.tiles = new Boxes(f.g, 10, COL.white);
    this.wash = new Boxes(f.g, 4, 0xffd84a, true);
    this.spots = new Rings(f.g, 4);
    this.wolves = new Herd(f.g, 10, join(animalG(false)), f.c.M.vc);
    this.dogs = new Herd(f.g, 10, join(animalG(true)), f.c.M.vc);
    this.says = SCENES.map((q, i) => {
      const [x, z] = FRONT[i]!;
      const s = new Board(f.g, 512, 160, 0.52, 0.1625, [x, 0.1, z + 0.47], (g, w, h) => {
        const wolf = saysWolf(Math.max(0, this.b), q);
        const ok = wolf === q.wolf;
        g.fillStyle = ok ? '#1e6b38' : '#a53220';
        g.fillRect(0, 0, w, h);
        fitText(g, `「${wolf ? X.wolf : X.dog}」 ${ok ? '○' : '×'}`, 10, 8, w - 20, h - 16, { size: 100, color: '#ffffff' });
      });
      s.mesh.rotation.x = -0.45;
      return s;
    });
    f.label(X.labels.back, 0, SHELF + 0.42, -0.72);
    f.label(X.labels.front, 0, 0.51, -0.02);
    DEV.report[BIAS.id] = () => ({ b: this.b, at: this.at, seen: this.seen, knew: this.knew, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel): void {
    const b = p.body;
    head(b, X.head);
    const packs = picks(b, 'pack', X.bundles, (i) => this.act(() => this.teach(i)), '45%');
    head(b, X.sceneHead);
    const scenes = picks(b, 'scene', X.scenes, (i) => this.act(() => this.look(i)), '45%');
    this.ui = { packs, scenes, ask: new Asker(b, 2, (i) => this.stay(() => this.why(i))) };
  }
  protected override extra(p: ExpPanel): void {
    table(p.body, X.tableHead, X.table);
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.b = this.open ? -1 : 0;
    this.at = -1;
    this.seen = [0, 1].map(() => [false, false, false, false]);
    this.knew = [false, false];
    this.badAns = -1;
  }
  private finished(b: number): boolean {
    return this.seen[b]!.every(Boolean) && (this.easy || this.knew[b]!);
  }
  /** 보통: 네 장면을 다 넣고 아직 까닭을 고르지 않았나 */
  private get asking(): boolean {
    return !this.easy && this.b >= 0 && this.seen[this.b]!.every(Boolean);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.packs.set(this.b, [this.finished(0), this.finished(1)]);
    u.scenes.set(this.at, this.b < 0 ? [] : this.seen[this.b]);
    const right = this.b >= 0 && lookFor(this.b).pick === 'snow' ? 0 : 1;
    u.ask.show(this.asking ? X.ask : null, this.b >= 0 && this.knew[this.b] ? right : -1, this.badAns);
  }
  private teach(i: number): void {
    this.b = i;
    this.at = -1;
    this.badAns = -1;
    this.res?.set('info', this.asking && !this.knew[i] ? X.askNow : X.taught[i]!);
  }
  private look(i: number): void {
    if (this.b < 0) return void this.res?.set('info', X.first);
    this.at = i;
    this.glow = 0;
    this.badAns = -1;
    this.seen[this.b]![i] = true;
    const wolf = saysWolf(this.b, SCENES[i]!);
    const say = this.easy || this.knew[this.b] ? X.say[this.b]![i]! : X.plain(wolf ? X.wolf : X.dog, wolf === SCENES[i]!.wolf);
    const ok = wolf === SCENES[i]!.wolf;
    if (this.asking && !this.knew[this.b]) return void this.res?.set(ok ? 'info' : 'bad', `${say} ${X.askNow}`);
    this.wrap(say, ok);
  }
  private wrap(say: string, ok: boolean): void {
    if (this.finished(0) && this.finished(1)) this.finish(`${say} ${X.ok}`);
    else this.res?.set(ok ? 'info' : 'bad', this.finished(this.b) ? `${say} ${X.other}` : say);
  }
  private why(i: number): void {
    const right = lookFor(this.b).pick === 'snow' ? 0 : 1;
    if (i !== right) {
      this.badAns = i;
      return void this.res?.set('bad', this.b ? X.askNoMix : X.askNo);
    }
    this.badAns = -1;
    this.knew[this.b] = true;
    this.wrap(X.askYes[this.b]!, true);
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.6, () => this.teach(0)],
      [3.6, () => this.look(0)],
      [7.2, () => this.look(1)],
      [11.4, () => this.teach(1)],
      [14.4, () => this.look(1)],
      [18, () => undefined]
    ];
  }
  tick(dt: number, _t: number): void {
    this.glow = dt ? ease(this.glow, 1, dt, 5) : this.glow;
    const put = (i: number, x: number, z: number, snow: boolean, wolf: boolean, size: number, big: boolean): void => {
      const [w, d] = big ? [0.76, 0.6] : [0.46, 0.38];
      const y = big ? 0.05 : SHELF + 0.055;
      this.tiles.put(i, x, y, z, w, 0.02, d, snow ? COL.snow : COL.grass);
      (wolf ? this.wolves : this.dogs).at(i, size, size, size, x, y + 0.02, z + (big ? 0.06 : 0));
      (wolf ? this.dogs : this.wolves).hide(i);
    };
    BACK.forEach(([x, z], i) => {
      const q = this.b >= 0 ? BUNDLES[this.b]![i]! : null;
      if (q) return put(i, x, z, q.snow, q.wolf, 0.72, false);
      this.tiles.put(i, x, SHELF + 0.055, z, 0.46, 0.02, 0.38, 0x8a88a8);
      this.wolves.hide(i);
      this.dogs.hide(i);
    });
    FRONT.forEach(([x, z], i) => put(6 + i, x, z, SCENES[i]!.snow, SCENES[i]!.wolf, 1.15, true));
    // 살핀 곳 불빛: 배경이면 바닥 전체가, 동물이면 동물 둘레가 빛난다
    const lit = this.at >= 0 && (this.easy || this.knew[this.b]!);
    const snow = this.b >= 0 && lookFor(this.b).pick === 'snow';
    FRONT.forEach(([x, z], i) => {
      if (lit && !snow && i === this.at) this.spots.put(i, x + 0.02, 0.09, z + 0.06, 0.26 * (0.7 + 0.3 * this.glow), RING.pick);
      else this.spots.hide(i);
    });
    // 바닥 불빛은 바닥 판 위에 두른 굵은 노란 테(눈밭인지 풀밭인지는 그대로 보이게)
    const [wx, wz] = FRONT[Math.max(0, this.at)]!;
    const T = 0.08 * this.glow;
    [
      [0, -0.26, 0.76, T],
      [0, 0.26, 0.76, T],
      [-0.34, 0, T, 0.6],
      [0.34, 0, T, 0.6]
    ].forEach(([dx, dz, w, d], i) => {
      if (lit && snow) this.wash.put(i, wx + dx!, 0.071, wz + dz!, w!, 0.008, d!);
      else this.wash.hide(i);
    });
    const key = `${this.b}`;
    if (key !== this.drawn) {
      this.drawn = key;
      for (const s of this.says) s.redraw();
    }
    this.says.forEach((s, i) => (s.mesh.visible = this.b >= 0 && this.seen[this.b]![i]!));
    for (const h of [this.tiles, this.wolves, this.dogs, this.spots, this.wash]) h.flush();
  }
}

export function buildBias(f: Frame): Part {
  const lab = new BiasLab(f);
  lab.mount({ dist: 3.45, h: 1.35, look: 0.42, notes: X.notes, bubbleY: 2.3 });
  return { update: (dt, t) => lab.update(dt, t) };
}
