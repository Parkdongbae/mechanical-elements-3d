// new-add-vs-cut 깎을까, 쌓을까 — 왼쪽: 덩어리를 깎는 공구(깎인 만큼 조각이 쌓인다), 오른쪽: 받침판 위에 한 층씩 쌓는 노즐, 가운데 뒤: 블록 100개가 담기는 상자.
// 할 일 셋: 속이 빈 격자(쌓기) → 블록 100개(깎기나 틀) → 쌓은 것의 겉을 깎아 다듬기. 보통은 앞의 두 일 뒤에 까닭을 묻는다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, el, lerp, photoStand, rng } from '../common';
import { ADDCUT, UI, X_ADDCUT as X, fill } from '../data';
import { Asker, DEV, Lab, Moves, addRow, bar, blinkOnly, picks, type Bar, type Frame, type Picks } from '../kit';
import { COL, cylY, join, paint, pbox } from '../mech';
import { Layered, headG, latticeLayers, solidLayers } from '../print';

const CX = -0.72;
const BX = 0.66;
const S = 0.32;
/** 깎기 전 덩어리는 윗면·앞면이 이만큼 크다 */
const EX = 0.05;
const BED = 0.05;
const TZ = 0.08;

class AddCutLab extends Lab {
  private mv = new Moves();
  private shape = 0;
  private count = 0;
  private way = 0;
  private ok = [false, false, false];
  /** 받침판에 쌓여 있는 것(-1 = 없음) */
  private onBed = -1;
  private ask = -1;
  private bad = -1;
  private shapeP: Picks | null = null;
  private countP: Picks | null = null;
  private wayP: Picks | null = null;
  private makeB: HTMLButtonElement | null = null;
  private polishB: HTMLButtonElement | null = null;
  private bars: Bar[] = [];
  private asker: Asker | null = null;
  private vals: [number, number, number] = [0, 0, 0];

  private tool: THREE.Mesh;
  private top: THREE.Mesh;
  private front: THREE.Mesh;
  private chips: THREE.Mesh;
  private chipTag: THREE.Mesh;
  private chipN = 60;
  private head: THREE.Mesh;
  private made: { l: Layered; m: THREE.Mesh; fine: THREE.Mesh }[];
  private tray: Layered;
  private trayM: THREE.Mesh;

  constructor(f: Frame) {
    super(f, ADDCUT, X);
    // 깎는 자리: 물림쇠와 다 깎인 블록(그 위·앞에 깎일 부분을 덧댄다)
    f.still(join([pbox(COL.steelDark, 0.62, 0.04, 0.5, 0, 0.02, 0), pbox(COL.dark, 0.05, 0.1, 0.36, -S / 2 - 0.03, 0.08, 0), pbox(COL.dark, 0.05, 0.1, 0.36, S / 2 + 0.03, 0.08, 0), pbox(COL.steel, S, S, S, 0, 0.04 + S / 2, 0)]), CX, 0, TZ - 0.05);
    this.top = f.solid(pbox(0x8d959e, 1, EX, S + EX, 0.5, 0, 0), CX - S / 2, 0.04 + S + EX / 2, TZ - 0.05 + EX / 2, true);
    this.front = f.solid(pbox(0x8d959e, 1, S, EX, 0.5, 0, 0), CX - S / 2, 0.04 + S / 2, TZ - 0.05 + S / 2 + EX / 2, true);
    this.tool = f.solid(join([paint(cylY(0.035, 0.13, 0, 0.065, 0, 20), COL.brass), paint(cylY(0.05, 0.09, 0, 0.175, 0, 24), COL.steel), paint(cylY(0.075, 0.16, 0, 0.3, 0, 28), COL.dark)]), 0, 0, 0, true);
    const r = rng(5);
    this.chips = f.solid(join(Array.from({ length: this.chipN }, (_, i) => {
      const u = Math.sqrt(r()) * 0.11;
      const a = r() * 6.28;
      return paint(new THREE.TorusGeometry(0.014, 0.0045, 4, 8, 4).rotateX(r() * 3).rotateY(r() * 6).translate(Math.cos(a) * u, 0.012 + (i / this.chipN) * 0.06 * (1 - u / 0.14), Math.sin(a) * u * 0.8), 0x99a1aa);
    })), CX, 0, 0.52, true);
    // 쌓는 자리: 받침판과 노즐이 달린 가로대
    f.still(join([
      pbox(COL.dark, 0.62, 0.03, 0.52, 0, 0.015, 0),
      pbox(COL.bed, 0.52, 0.02, 0.44, 0, 0.04, 0),
      pbox(COL.steel, 0.03, 0.78, 0.03, -0.3, 0.42, -0.24),
      pbox(COL.steel, 0.03, 0.78, 0.03, 0.3, 0.42, -0.24),
      pbox(COL.steel, 0.63, 0.03, 0.03, 0, 0.79, -0.24)
    ]), BX, 0, TZ - 0.05);
    this.head = f.solid(join([headG(1.05), pbox(COL.steelDark, 0.04, 0.04, 0.3, 0, 0.12, -0.17)]));
    const mk = (layers: THREE.BufferGeometry[][], fineL: THREE.BufferGeometry[][]): { l: Layered; m: THREE.Mesh; fine: THREE.Mesh } => {
      const l = new Layered(layers);
      const m = f.solid(l.geo, BX, BED, TZ - 0.05);
      const fine = f.solid(join(fineL.flat()), BX, BED, TZ - 0.05);
      return { l, m, fine };
    };
    this.made = [mk(latticeLayers(S, 14, COL.resin, 0.15), latticeLayers(S * 0.985, 30, COL.resinSoft, 0.14)), mk(solidLayers(S, 16, COL.resin), [[pbox(COL.resinSoft, S * 0.985, S * 0.985, S * 0.985, 0, S * 0.4925, 0)]])];
    // 블록 100개가 담기는 상자(10 × 5 × 2 층)
    f.still(join([pbox(COL.wood, 0.62, 0.02, 0.32, 0, 0.01, 0), pbox(COL.woodDark, 0.62, 0.05, 0.012, 0, 0.035, 0.16), pbox(COL.woodDark, 0.62, 0.05, 0.012, 0, 0.035, -0.16), pbox(COL.woodDark, 0.012, 0.05, 0.32, -0.31, 0.035, 0), pbox(COL.woodDark, 0.012, 0.05, 0.32, 0.31, 0.035, 0)]), -0.03, 0, -0.45);
    this.tray = new Layered(Array.from({ length: 100 }, (_, i) => [pbox(0xb4bcc4, 0.046, 0.046, 0.046, -0.265 + (i % 10) * 0.059, 0.045 + Math.floor(i / 50) * 0.05, -0.115 + (Math.floor(i / 10) % 5) * 0.058)]));
    this.trayM = f.solid(this.tray.geo, -0.03, 0, -0.45, true);
    const L = X.labels;
    f.label(L.block, CX - 0.42, 0.24, TZ + 0.12);
    this.chipTag = f.tag(f.g, L.chips, CX + 0.17, 0.035, 0.58);
    f.label(L.bed, BX, 0.03, 0.42);
    f.tag(this.tool, L.tool, 0.24, 0.28, 0.02);
    f.tag(this.head, L.nozzle, 0.17, 0.02, 0.06);
    photoStand(f.c, f.slot, f.top, { id: 'new-lattice', lx: -1.24, lz: -0.46, y: 0.6, width: 0.34 });
    DEV.report[ADDCUT.id] = () => ({ ok: this.ok.map(Number).join(''), 고름: `${this.shape}${this.count}${this.way}`, 판: this.onBed, 물음: this.ask, busy: this.mv.busy, res: this.res?.kind() });
  }

  protected build(p: ExpPanel): void {
    const sec = (t: string): void => void p.body.appendChild(el('p', 'mnw-sec', t));
    const set = (f: () => void) => (): void => this.act(() => {
      if (this.mv.busy) return this.res?.set('info', UI.wait);
      if (this.ask >= 0) return this.res?.set('info', X.ask);
      f();
      this.draw();
    });
    sec(X.shape);
    this.shapeP = picks(p.body, 'shape', X.shapes, 0, (i) => set(() => (this.shape = i))());
    sec(X.count);
    this.countP = picks(p.body, 'count', X.counts, 0, (i) => set(() => (this.count = i))());
    sec(X.way);
    this.wayP = picks(p.body, 'way', X.ways, 0, (i) => set(() => (this.way = i))());
    this.makeB = btn(X.make, 'make', set(() => this.make()), 'mk-btn mk-btn-primary');
    this.polishB = btn(X.polish, 'polish', set(() => this.polish()));
    addRow(p.body, this.makeB, this.polishB);
    this.asker = new Asker(p.body, 3, (i) => this.act(() => this.answer(i)));
    this.bars = [X.chips, X.added, X.time].map((t) => bar(p.body, t));
  }
  protected closed(): void {
    this.shapeP = this.countP = this.wayP = null;
    this.makeB = this.polishB = null;
    this.asker = null;
    this.bars = [];
  }
  protected reset(): void {
    this.mv.clear();
    this.shape = this.count = this.way = 0;
    this.ok = [false, false, false];
    this.onBed = -1;
    this.ask = this.bad = -1;
    this.vals = [0, 0, 0];
    this.stock(1);
    this.chipsAt(false);
    this.chipsTo(0);
    this.tray.upTo(this.trayM, 0);
    this.bedShow(-1);
    this.home();
    this.draw();
  }
  private home(): void {
    this.tool.position.set(CX + S / 2 + 0.08, 0.04 + S + 0.16, TZ);
    this.head.position.set(BX + 0.12, 0.52, TZ - 0.05);
  }
  /** 깎일 부분이 남은 정도(1 = 그대로) */
  private stock(k: number, k2 = k): void {
    this.top.visible = k > 0.01;
    this.top.scale.x = Math.max(0.01, k) * S;
    this.front.visible = k2 > 0.01;
    this.front.scale.x = Math.max(0.01, k2) * S;
  }
  /** 조각이 쌓이는 자리: 깎는 자리 앞(처음) 또는 받침판 왼쪽 앞(겉을 다듬을 때) */
  private chipsAt(bed: boolean): void {
    const dx = bed ? BX - 0.6 - CX : 0;
    this.chips.position.x = CX + dx;
    this.chipTag.position.x = dx;
  }
  private chipsTo(k: number): void {
    this.chips.visible = this.chipTag.visible = k > 0;
    this.chips.geometry.setDrawRange(0, Math.round(this.chipN * k) * (this.chips.geometry.attributes.position!.count / this.chipN));
  }
  private bedShow(i: number, fine = false): void {
    this.made.forEach((q, k) => {
      q.m.visible = k === i && !fine;
      q.fine.visible = k === i && fine;
      if (k === i) q.l.upTo(q.m, fine ? 0 : q.l.count);
    });
  }
  private task(): number {
    return this.ok.findIndex((v) => !v);
  }
  private goal(): string {
    const t = this.task();
    if (t < 0) return '';
    return X.goals[t === 2 && this.onBed >= 0 ? 3 : t]!;
  }

  private make(): void {
    const { shape, count, way } = this;
    this.res?.set('', '');
    this.vals = [0, 0, 0];
    this.chipsAt(false);
    if (way === 0) {
      if (shape === 0) return this.cutLattice();
      this.cutBlock(count === 1);
    } else {
      // 앞서 깎은 조각과 담은 것은 치운다(막대의 「떼어 낸 조각」과 맞게)
      this.stock(1);
      this.chipsTo(0);
      this.tray.upTo(this.trayM, 0);
      this.stack(count === 1);
    }
  }
  private cutLattice(): void {
    // 공구가 윗면만 깎다가 안쪽으로 들어가지 못하고 멈춘다
    this.stock(1);
    this.mv.add(1.0, (k) => {
      this.cutTop(k);
      this.vals = [0.4 * k, 0, 0.3 * k];
      this.chipsTo(0.4 * k);
    });
    this.mv.add(0.8, (k) => this.tool.position.set(CX, 0.04 + S + 0.004 + 0.1 * (1 - Math.min(1, k * 1.4)), TZ - 0.05), () => {
      this.res?.set('bad', X.badLattice);
      this.home();
      this.draw();
    });
  }
  private cutTop(k: number): void {
    this.stock(1 - k, 1);
    this.tool.position.set(CX + S / 2 - S * k, 0.04 + S, TZ - 0.03 + Math.sin(k * 40) * 0.12);
  }
  private cutBlock(many: boolean): void {
    this.stock(1);
    this.mv.add(1.1, (k) => {
      this.cutTop(k);
      this.vals = [0.5 * k, 0, 0.2 * k];
      this.chipsTo(0.45 * k);
    });
    this.mv.add(0.9, (k) => {
      this.stock(0, 1 - k);
      this.tool.position.set(CX + S / 2 - S * k, 0.04 + 0.02, TZ - 0.05 + S / 2 + 0.036);
      this.vals = [0.5 + 0.3 * k, 0, 0.2 + 0.12 * k];
      this.chipsTo(0.45 + 0.4 * k);
    }, () => this.home());
    if (many)
      this.mv.add(1.6, (k) => {
        this.tray.upTo(this.trayM, k * 100);
        this.vals = [0.8 + 0.2 * k, 0, 0.32 + 0.13 * k];
        this.chipsTo(0.85 + 0.15 * k);
      });
    this.mv.add(0.05, () => undefined, () => {
      if (many) this.pass(1, X.okMany);
      else this.res?.set('info', fill(X.one, { 일: this.goal() }));
      this.draw();
    });
  }
  private stack(many: boolean): void {
    const s = this.shape;
    const q = this.made[s]!;
    this.onBed = s;
    this.bedShow(-1);
    q.m.visible = true;
    this.mv.add(3.0, (k) => {
      const n = k * q.l.count;
      q.l.upTo(q.m, n);
      const y = BED + (Math.ceil(n) / q.l.count) * S;
      this.head.position.set(BX + Math.sin(n * 7) * S * 0.42, y + 0.002, TZ - 0.05 + Math.cos(n * 5) * S * 0.42);
      this.vals = [0, (s ? 0.45 : 0.18) * k, (many ? 0.35 : 0.5) * k];
    });
    if (many)
      this.mv.add(1.8, (k) => {
        // 하나마다 층층이 쌓아야 해서 몇 개밖에 담기지 않는다
        // (상자에 담기는 것은 블록 모형이라 격자일 때는 비워 둔다)
        if (s) this.tray.upTo(this.trayM, 1 + k * 3);
        this.vals = [0, (s ? 0.45 : 0.18) + (s ? 0.5 : 0.3) * k, 0.35 + 0.65 * k];
      });
    this.mv.add(0.3, (k) => (this.head.position.y = lerp(this.head.position.y, 0.52, k)), () => {
      this.home();
      if (s === 0) {
        // 첫 할 일은 격자 「1개」다. 100개를 골랐으면 만들어지기는 해도 할 일을 이룬 것은 아니다
        if (this.ok[0] || many) this.res?.set('info', fill(X.latticeMany, { 일: this.goal() }));
        else this.pass(0, X.okLattice);
      } else if (many) this.res?.set('bad', X.badMany);
      else this.res?.set('info', fill(X.one, { 일: this.goal() }));
      this.draw();
    });
  }
  private polish(): void {
    if (this.onBed < 0) return this.res?.set('bad', X.noStack);
    this.res?.set('', '');
    const y = BED + S;
    const zc = TZ - 0.05;
    // 네모난 겉을 따라 두 바퀴 돈다(모서리를 파고들지 않게 공구 반지름만큼 바깥으로)
    const R = S / 2 + 0.034;
    const round = (u: number): [number, number] => {
      const e = Math.floor(u) % 4;
      const v = lerp(-R, R, u - Math.floor(u));
      return e === 0 ? [R, v] : e === 1 ? [-v, R] : e === 2 ? [-R, -v] : [v, -R];
    };
    // 다듬을 때 나온 조각은 받침판 왼쪽 앞에 모인다
    this.chipsTo(0);
    this.chipsAt(true);
    this.mv.add(0.7, (k) => {
      this.tool.position.set(lerp(CX + S / 2 + 0.08, BX + R, k), y + 0.16 * (1 - k) + Math.sin(k * Math.PI) * 0.2, lerp(TZ, zc - R, k));
      // 노즐은 공구에 닿지 않게 위로 비켜선다
      this.head.position.y = lerp(0.52, 0.8, k);
    });
    this.mv.add(2.4, (k) => {
      const [x, z] = round(Math.min(7.999, k * 8));
      this.tool.position.set(BX + x, lerp(y, BED + 0.02, k), zc + z);
      this.vals = [0.12 * k, this.vals[1], 0.6];
      this.chipsTo(0.2 * k);
    }, () => this.bedShow(this.onBed, true));
    this.mv.add(0.4, (k) => this.tool.position.set(BX + R + 0.08 * k, lerp(BED + 0.02, y + 0.16, k), zc - R));
    this.mv.add(0.7, (k) => {
      this.tool.position.set(lerp(BX + R + 0.08, CX + S / 2 + 0.08, k), y + 0.16 + Math.sin(k * Math.PI) * 0.2, lerp(zc - R, TZ, k));
      this.head.position.y = lerp(0.8, 0.52, k);
    }, () => {
      this.home();
      this.ok[2] = true;
      if (this.task() < 0) this.finish(`${X.polished} ${X.done}`);
      else this.res?.set('ok', X.polished);
      this.draw();
    });
  }
  private pass(i: number, text: string): void {
    const was = this.ok[i];
    this.ok[i] = true;
    this.res?.set('ok', text);
    if (!was && !this.easy) {
      this.ask = i;
      this.bad = -1;
    } else if (this.task() < 0) this.finish(`${text} ${X.done}`);
  }
  private answer(i: number): void {
    if (this.ask < 0) return;
    const q = X.asks[this.ask]!;
    if (i === q.ok) {
      this.ask = this.bad = -1;
      if (this.task() < 0) this.finish(`${q.why[i]} ${X.done}`);
      else this.res?.set('ok', q.why[i]!);
    } else {
      this.bad = i;
      this.res?.set('bad', q.why[i]!);
    }
    this.draw();
  }

  private draw(): void {
    if (!this.open) return;
    this.shapeP?.set(this.shape);
    this.countP?.set(this.count);
    this.wayP?.set(this.way);
    const t = this.task();
    this.asker?.show(this.ask >= 0 ? X.asks[this.ask]! : null, -1, this.bad);
    this.todo(this.ask >= 0 ? X.ask : t < 0 ? '' : fill(X.head, { 수: t + 1 }) + this.goal());
    const want = [[0, 0, 1], [1, 1, 0], [0, 0, 1]][Math.max(0, t)]!;
    const set = [this.shape, this.count, this.way];
    const all = [...(this.shapeP?.buttons ?? []), ...(this.countP?.buttons ?? []), ...(this.wayP?.buttons ?? []), this.makeB, this.polishB];
    let on: HTMLElement | null | undefined = null;
    if (this.easy && !this.mv.busy && t >= 0) {
      if (t === 2 && this.onBed >= 0) on = this.polishB;
      else {
        const k = want.findIndex((v, i) => v !== set[i]);
        on = k < 0 ? this.makeB : [this.shapeP, this.countP, this.wayP][k]?.buttons[want[k]!];
      }
    }
    blinkOnly(all, on);
  }
  protected demoSteps(): [number, () => void][] {
    const pick = (a: number, b: number, w: number) => (): void => {
      [this.shape, this.count, this.way] = [a, b, w];
      this.draw();
    };
    const go = (): void => {
      this.make();
      this.draw();
    };
    // 보통의 물음도 시범이 답한다
    const ans = (): void => {
      if (this.ask >= 0) this.answer(X.asks[this.ask]!.ok);
    };
    return [[0.4, pick(1, 0, 0)], [1, go], [4, pick(0, 0, 1)], [4.8, go], [9.6, ans], [10.6, pick(1, 1, 0)], [11.4, go], [16.6, ans], [17.6, () => this.polish()]];
  }
  tick(dt: number): void {
    this.mv.step(dt);
    if (!this.open) return;
    const [a, b, t] = this.vals;
    const say = (v: number, hi: string, lo: string, no: string): string => (v < 0.02 ? no : v > 0.4 ? hi : lo);
    this.bars[0]?.set(a, say(a, X.much, X.little, X.none), 'rgba(140,150,160,.85)');
    this.bars[1]?.set(b, say(b, X.much, X.little, X.none));
    this.bars[2]?.set(t, t < 0.02 ? '' : t > 0.55 ? X.long : X.short, 'rgba(210,150,60,.8)');
    const bl = this.mv.busy;
    if (bl !== this.was) {
      this.was = bl;
      this.draw();
    }
  }
  private was = false;
}

export function buildAddCut(f: Frame): Part {
  const l = new AddCutLab(f);
  l.mount({ dist: 2.5, h: 1.05, look: 0.3, lookX: 0.0, notes: ['exp', 'simple'], bubbleY: 2.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
