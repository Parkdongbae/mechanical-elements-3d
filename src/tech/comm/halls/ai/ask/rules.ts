// ai-rules 규칙으로 시키기 — 물건이 띠 위로 지나가다 규칙 문에서 컵 칸이나 접시 칸으로 갈라진다. 셈은 logic.ts 의 RULES 그대로.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, Board, btn, fitText, lerp, smooth } from '../common';
import { RULE, X_RULE as X } from '../data';
import { DEV, Lab, addRow, head, picks, type Frame, type Picks } from '../kit';
import { NEWS, VASE, byRule, type Kind, type WH } from '../logic';
import { COL, box, coneY, cylY, cylZ, paint, wireG } from '../mech';
import { CM, RING, Rings, Ware } from '../props';

const BELT = 0.26;
const GATE = 0.12;
const START = -1.62;
/** 물건 하나가 지나가는 시간(초) */
const SEC = 1.55;
/** 칸 안의 자리(왼쪽부터) */
const BIN = (k: Kind, i: number): [number, number, number] => [0.56 + i * 0.32, 0.05, k === 'cup' ? -0.36 : 0.36];

const ITEMS: { name: string; at: WH; kind: Kind | null }[] = [...NEWS.map((q) => ({ name: q.name, at: q.at, kind: q.kind })), { name: X.vase, at: VASE, kind: null }];

class RulesLab extends Lab {
  private rule = -1;
  /** 이미 갈라진 물건의 답 */
  private out: Kind[] = [];
  private run = false;
  private k = 0;
  private used = new Set<number>();
  private ware: Ware;
  private vase: THREE.Mesh;
  private rings: Rings;
  private flap: THREE.Mesh;
  private tag: Board;
  private ruler: Board;
  private card: Board;
  private shown = '';
  private ui: { rules: Picks; go: HTMLButtonElement } | null = null;

  constructor(f: Frame) {
    super(f, RULE);
    const bin = (z: number, color: number): THREE.BufferGeometry[] => [
      paint(box(1.36, 0.04, 0.42, 1.04, 0.02, z), color),
      paint(box(1.36, 0.1, 0.02, 1.04, 0.07, z + 0.21), color),
      paint(box(1.36, 0.1, 0.02, 1.04, 0.07, z - 0.21), color),
      paint(box(0.02, 0.1, 0.42, 1.72, 0.07, z), color)
    ];
    f.still([
      // 띠
      paint(box(1.72, 0.03, 0.4, -0.86, BELT - 0.016, 0), COL.dark),
      ...[-1, 1].map((s) => paint(box(1.72, 0.08, 0.02, -0.86, BELT - 0.03, s * 0.21), COL.navy)),
      ...[-1.7, 0].map((x) => paint(cylZ(0.035, 0.4, x, BELT - 0.04, 0, 20), COL.steel)),
      ...[-1.55, -0.15].flatMap((x) => [-0.18, 0.18].map((z) => paint(box(0.05, BELT - 0.06, 0.05, x, (BELT - 0.06) / 2, z), COL.steel))),
      // 규칙 문
      ...[-0.3, 0.3].map((z) => paint(box(0.08, 0.86, 0.08, GATE, 0.43, z), COL.violet)),
      paint(box(0.1, 0.1, 0.72, GATE, 0.88, 0), COL.violet),
      // 칸으로 내려가는 미끄럼판
      ...[-1, 1].map((s) => paint(box(0.36, 0.015, 0.3, 0, 0, 0).rotateZ(-0.42).rotateY(-s * 0.55).translate(0.3, 0.17, s * 0.2), COL.steel)),
      ...bin(-0.36, COL.cup),
      ...bin(0.36, COL.plate),
      // 자 받침
      paint(box(0.05, 0.66, 0.05, -0.6, 0.33, -0.3), COL.steel)
    ]);
    this.ware = new Ware(f.c, f.g, NEWS.length);
    const [vw, vh] = [VASE[0] * CM, VASE[1] * CM];
    this.vase = f.solid([
      paint(coneY(vw * 0.5, vw * 0.28, vh * 0.5, 0, vh * 0.25, 0, 28), 0x5a9a78),
      paint(coneY(vw * 0.2, vw * 0.5, vh * 0.28, 0, vh * 0.64, 0, 28), 0x5a9a78),
      paint(coneY(vw * 0.3, vw * 0.2, vh * 0.22, 0, vh * 0.89, 0, 28), 0x5a9a78),
      paint(cylY(vw * 0.45, vh * 0.05, 0, vh * 0.45, 0, 28), COL.cream),
      ...wireG([[0, vh * 0.9, 0], [0.02, vh * 1.25, 0]], 0.004, COL.green)
    ]);
    this.rings = new Rings(f.g, NEWS.length + 1);
    this.flap = f.solid([paint(box(0.3, 0.16, 0.014, 0.15, 0.08, 0), COL.gold)], GATE + 0.04, BELT - 0.02, 0);
    this.tag = new Board(f.g, 512, 192, 0.5, 0.1875, [0, 0, 0], (g, w, h) => {
      const q = ITEMS[this.out.length];
      g.fillStyle = 'rgba(24,22,46,1)';
      g.fillRect(0, 0, w, h);
      if (!q) return;
      fitText(g, q.name, 10, 6, w - 20, this.easy ? 92 : h - 12, { size: 74, color: '#fff7d8' });
      if (this.easy) fitText(g, `너비 ${q.at[0]} · 높이 ${q.at[1]}`, 10, 100, w - 20, 84, { size: 58, color: '#ffffff' });
    });
    this.ruler = new Board(f.g, 512, 256, 0.56, 0.28, [-0.6, 0.78, -0.27], (g, w, h) => {
      const q = this.run ? ITEMS[this.out.length] : undefined;
      g.fillStyle = '#fbf4d6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#8a6a30';
      for (let i = 0; i <= 26; i++) g.fillRect(8 + i * 19, h - (i % 5 ? 22 : 40), 4, 40);
      fitText(g, q ? `너비 ${q.at[0]} · 높이 ${q.at[1]}` : X.labels.ruler, 10, 20, w - 20, h - 80, { size: 78 });
    });
    this.card = new Board(f.g, 768, 224, 0.92, 0.268, [GATE, 1.09, 0.1], (g, w, h) => {
      g.fillStyle = '#4a43b0';
      g.fillRect(0, 0, w, h);
      fitText(g, this.rule < 0 ? X.labels.gate : `만약 ${X.rules[this.rule]!.replace(/ 컵$/, '')} → 컵, 아니면 → 접시`, 20, 10, w - 40, h - 20, { size: 74, color: '#ffffff' });
    });
    const L = X.labels;
    f.label(L.belt, -1.35, 0.12, 0.25);
    f.label(L.cup, 1.5, 0.2, -0.56);
    f.label(L.plate, 1.5, 0.06, 0.62);
    DEV.report[RULE.id] = () => ({ rule: this.rule, out: this.out, run: this.run, used: [...this.used], done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel): void {
    const b = p.body;
    head(b, X.head);
    const rules = picks(b, 'rule', X.rules, (i) => this.act(() => this.pick(i)), '100%');
    const go = btn(X.go, 'go', () => this.act(() => this.go()), 'mk-btn mk-btn-primary');
    addRow(b, go);
    this.ui = { rules, go };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.rule = this.open ? -1 : 0;
    this.used.clear();
    this.clear();
    if (!this.open) this.out = NEWS.map((q) => byRule(0, q.at));
    this.shown = '';
    this.card.redraw();
  }
  private clear(): void {
    this.out = [];
    this.run = false;
    this.k = 0;
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.rules.set(this.rule, X.rules.map((_, i) => this.used.has(i)));
    u.go.disabled = this.rule < 0;
  }
  protected busy(): boolean {
    return this.run;
  }
  private get total(): number {
    return this.easy ? NEWS.length : ITEMS.length;
  }
  private pick(i: number): void {
    if (this.run) return void this.res?.set('info', X.busy);
    this.rule = i;
    this.clear();
    this.card.redraw();
    this.res?.set('info', X.set);
  }
  private go(): void {
    if (this.rule < 0) return void this.res?.set('info', X.pick);
    if (this.run) return void this.res?.set('info', X.busy);
    this.clear();
    this.run = true;
    this.res?.set('', '');
  }
  private ended(): void {
    this.run = false;
    this.used.add(this.rule);
    const miss = this.rule === 0;
    let say = miss ? X.low : X.all;
    if (!this.easy) say += ` ${this.out[NEWS.length] === 'cup' ? X.vaseCup : X.vasePlate}`;
    if (this.used.size >= 2) this.finish(`${say} ${X.ok}`);
    else this.res?.set(miss ? 'bad' : 'info', `${say} ${X.more}`);
  }
  protected demoSteps(): [number, () => void][] {
    const run = this.total * SEC + 3.6;
    return [
      [0.5, () => this.pick(0)],
      [1.6, () => this.go()],
      [1.6 + run, () => this.pick(1)],
      [2.7 + run, () => this.go()]
    ];
  }
  tick(dt: number, _t: number): void {
    if (this.run) {
      this.k += dt / SEC;
      if (this.k >= 1) {
        this.k = 0;
        this.out.push(byRule(this.rule, ITEMS[this.out.length]!.at));
        if (this.out.length >= this.total) this.ended();
      }
    }
    this.draw();
  }
  private draw(): void {
    const now = this.run ? this.out.length : -1;
    // 지금 물건이 바뀌었을 때만 글을 다시 그린다
    const key = `${now}/${this.easy}`;
    if (key !== this.shown) {
      this.shown = key;
      this.tag.redraw();
      this.ruler.redraw();
    }
    const count = { cup: 0, plate: 0 };
    let turn = 0;
    this.tag.mesh.visible = now >= 0;
    ITEMS.forEach((q, i) => {
      const put = (x: number, y: number, z: number, s = 1): void => {
        if (i < NEWS.length) this.ware.put(i, q.kind!, q.at, x, y, z, s);
        else {
          this.vase.visible = s > 0;
          this.vase.position.set(x, y, z);
        }
      };
      this.rings.hide(i);
      if (i < this.out.length) {
        const k = this.out[i]!;
        const at = BIN(k, count[k]++);
        put(...at);
        this.rings.put(i, at[0], 0.055, at[2], Math.max(0.07, (q.at[0] * CM) / 2 + 0.025), q.kind === null ? RING.pick : q.kind === k ? RING.good : RING.bad);
      } else if (i === now) {
        const k = byRule(this.rule, q.at);
        const at = BIN(k, count[k]);
        const a = smooth(0, 0.62, this.k);
        const b = smooth(0.62, 1, this.k);
        const x = this.k < 0.62 ? lerp(START, GATE, a) : lerp(GATE, at[0], b);
        const y = this.k < 0.62 ? BELT : lerp(BELT, at[1], b);
        const z = this.k < 0.62 ? 0 : lerp(0, at[2], Math.min(1, b * 1.6));
        put(x, y, z);
        this.tag.mesh.position.set(x, y + q.at[1] * CM + 0.33, z + 0.36); // 규칙 문 기둥 앞으로(내려다보아도 물건을 가리지 않게 넉넉히 위로)
        if (this.k > 0.5) turn = k === 'cup' ? 0.6 : -0.6;
      } else put(0, 0, 0, 0);
    });
    this.flap.rotation.y = turn;
    this.ware.flush();
    this.rings.flush();
  }
}

export function buildRules(f: Frame): Part {
  const lab = new RulesLab(f);
  lab.mount({ dist: 3.0, h: 1.75, look: 0.42, notes: X.notes, bubbleY: 2.3 });
  return { update: (dt, t) => lab.update(dt, t) };
}
