// ai-learn 본보기에서 답까지 — 본보기 서랍 · 이름표 · 배우기 상자 · 셈 규칙 판 · 시험 창구를 차례로 움직인 다음, 배운 카드와 새 카드로 시험한다.
// 긴 컵 셋과 작은 접시 셋(묶음 ㉮)으로 배운다. 셈은 logic.ts.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, Board, btn, ease, fitText, lerp, smooth } from '../common';
import { LEARN, X_LEARN as X } from '../data';
import { DEV, Lab, Order, addRow, head, picks, setText, type Frame, type Picks } from '../kit';
import { CARDS, GH, GW, NEWS, SET_A, answer, border, learn } from '../logic';
import { COL, box, cylX, cylY, cylZ, paint } from '../mech';
import { Boxes, RING, Rings, Ware } from '../props';

const PX = [-1.36, -0.7, 0, 0.68, 1.36];
/** 「떼어 보기」 때 옆으로 벌어지는 몫 */
const GAP = 0.1;
const MODEL = learn(SET_A);
/** 카드 한 묶음이 옮겨 가는 시간(초) */
const MOVE = 1.2;
const EACH = 0.55;

class LearnLab extends Lab {
  /** 움직인 부분 수 */
  private n = 0;
  private bad = -1;
  /** 마지막에 누른 부분이 움직인 정도 */
  private k = 1;
  /** 시험: −1 없음, 0 배운 카드, 1 새 카드 */
  private test = -1;
  private tk = 0;
  private did = [false, false];
  private apart = false;
  private gap = 0;
  private spin = 0;
  private groups: THREE.Group[];
  private drawer: THREE.Mesh;
  private drum: THREE.Mesh;
  private shutter: THREE.Mesh;
  private ware: Ware;
  private flags: Boxes;
  private rings: Rings;
  private rule: Board;
  private lineOn = -1;
  private ui: { order: Order; tests: Picks; apart: HTMLButtonElement } | null = null;

  constructor(f: Frame) {
    super(f, LEARN);
    this.groups = PX.map((x) => {
      const g = new THREE.Group();
      g.position.x = x;
      f.g.add(g);
      return g;
    });
    const [g0, g1, g2, g3, g4] = this.groups as [THREE.Group, THREE.Group, THREE.Group, THREE.Group, THREE.Group];
    // 본보기 서랍
    f.solid([paint(box(0.54, 0.46, 0.34, 0, 0.23, -0.34), COL.wood), paint(box(0.46, 0.14, 0.02, 0, 0.35, -0.165), COL.woodDark), paint(box(0.46, 0.14, 0.02, 0, 0.13, -0.165), COL.woodDark), paint(box(0.1, 0.02, 0.03, 0, 0.35, -0.15), COL.brass)], 0, 0, 0, g0);
    this.drawer = f.solid([paint(box(0.48, 0.02, 0.36, 0, 0.05, 0), COL.woodDark), ...[-1, 1].map((s) => paint(box(0.02, 0.1, 0.36, s * 0.23, 0.09, 0), COL.woodDark)), paint(box(0.48, 0.14, 0.02, 0, 0.11, 0.18), COL.wood), paint(box(0.12, 0.025, 0.03, 0, 0.12, 0.2), COL.brass)], 0, 0, -0.3, g0);
    // 이름표: 걸이에 매달린 두 가지 표
    f.solid([paint(box(0.5, 0.03, 0.2, 0, 0.015, -0.34), COL.dark), ...[-0.22, 0.22].map((x) => paint(cylY(0.012, 0.56, x, 0.29, -0.34, 10), COL.steel)), paint(cylX(0.01, 0.46, 0, 0.56, -0.34, 10), COL.steel), ...[0, 1, 2, 3].map((i) => paint(box(0.085, 0.12, 0.008, -0.15 + i * 0.1, 0.48, -0.335), i % 2 ? COL.plate : COL.cup))], 0, 0, 0, g1);
    // 배우기 상자: 도는 통
    f.solid([paint(box(0.56, 0.1, 0.44, 0, 0.05, -0.2), COL.violet), ...[-0.25, 0.25].map((x) => paint(box(0.05, 0.5, 0.12, x, 0.3, -0.2), COL.violet)), paint(box(0.56, 0.05, 0.14, 0, 0.56, -0.2), COL.violet)], 0, 0, 0, g2);
    this.drum = f.solid([paint(cylX(0.16, 0.42, 0, 0, 0, 32), 0x8c86e0), ...[0, 1, 2, 3, 4, 5].map((i) => paint(box(0.4, 0.03, 0.02, 0, 0.16, 0).rotateX((i * Math.PI) / 3), COL.gold))], 0, 0.31, -0.2, g2);
    // 셈 규칙 판
    f.solid([paint(box(0.6, 0.46, 0.03, 0, 0.42, -0.32), COL.navy), ...[-0.2, 0.2].map((x) => paint(box(0.03, 0.2, 0.03, x, 0.1, -0.32), COL.steel)), paint(box(0.5, 0.02, 0.16, 0, 0.01, -0.32), COL.dark)], 0, 0, 0, g3);
    this.rule = new Board(g3, 512, 384, 0.55, 0.4125, [0, 0.42, -0.302], (g, w, h) => this.paintRule(g, w, h));
    // 시험 창구: 창과 가림판, 계수기
    f.solid([paint(box(0.56, 0.62, 0.06, 0, 0.31, -0.32), COL.teal), paint(box(0.4, 0.34, 0.064, 0, 0.3, -0.32), COL.black), paint(box(0.5, 0.02, 0.3, 0, 0.01, -0.16), COL.teal), paint(cylZ(0.03, 0.03, -0.2, 0.55, -0.28, 16), RING.good), paint(cylZ(0.03, 0.03, 0.2, 0.55, -0.28, 16), RING.bad)], 0, 0, 0, g4);
    this.shutter = f.solid([paint(box(0.4, 0.34, 0.012, 0, 0.3, -0.28), COL.steel), ...[0, 1, 2].map((i) => paint(box(0.4, 0.012, 0.016, 0, 0.2 + i * 0.1, -0.28), COL.dark))], 0, 0, 0, g4);
    X.parts.forEach(([t], i) => f.tags(this.groups[i]!, [[t, 0, i === 2 ? 0.68 : 0.72, -0.24]]));
    this.ware = new Ware(f.c, f.g, 6);
    this.flags = new Boxes(f.g, 6, COL.white, true);
    this.rings = new Rings(f.g, 6);
    // 부분 사이 화살표(쉬움에서 차례를 보인다)
    f.still([0, 1, 2, 3].map((i) => paint(new THREE.ConeGeometry(0.04, 0.1, 4).rotateZ(-Math.PI / 2).translate((PX[i]! + PX[i + 1]!) / 2, 0.012, 0.62), COL.gold)));
    DEV.report[LEARN.id] = () => ({ n: this.n, k: this.k, test: this.test, did: this.did, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  private paintRule(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = '#f7f5ff';
    g.fillRect(0, 0, w, h);
    const X0 = (x: number): number => 30 + (x / GW) * (w - 50);
    const Y0 = (y: number): number => h - 30 - (y / GH) * (h - 60);
    g.strokeStyle = '#8b86b8';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(30, 20);
    g.lineTo(30, h - 30);
    g.lineTo(w - 15, h - 30);
    g.stroke();
    if (this.n < 4) return fitText(g, '?', 30, 20, w - 60, h - 60, { size: 150, color: '#b7b2dc' });
    for (const i of SET_A) {
      const c = CARDS[i]!;
      g.fillStyle = c.kind === 'cup' ? '#2f8fc4' : '#e08a4a';
      g.beginPath();
      g.arc(X0(c.at[0]), Y0(c.at[1]), 13, 0, 7);
      g.fill();
    }
    const l = border(MODEL);
    if (!l) return;
    g.strokeStyle = '#c43a6a';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(X0(l[0][0]), Y0(l[0][1]));
    g.lineTo(X0(l[1][0]), Y0(l[1][1]));
    g.stroke();
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel): void {
    const b = p.body;
    const order = new Order(b, 'part', X.parts, X.mix, (i) => this.act(() => this.part(i)));
    head(b, X.testHead);
    const tests = picks(b, 'test', X.tests, (i) => this.act(() => this.start(i)), '45%');
    const apart = btn(X.apart, 'apart', () => {
      this.apart = !this.apart;
      this.sync();
    });
    addRow(b, apart);
    this.ui = { order, tests, apart };
  }
  protected closed(): void {
    this.ui = null;
    this.apart = false;
  }
  protected reset(): void {
    this.n = this.open ? 0 : 5;
    this.bad = -1;
    this.k = 1;
    this.test = -1;
    this.tk = 0;
    this.did = [false, false];
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.order.set(this.n, this.bad, this.easy && !this.showing && !this.done, this.easy);
    u.tests.set(this.test, this.did);
    setText(u.apart, this.apart ? X.together : X.apart);
  }
  protected busy(): boolean {
    return this.k < 1 || (this.test >= 0 && this.tk < 6);
  }
  private part(i: number): void {
    this.bad = -1;
    if (this.busy()) return void this.res?.set('info', X.busy);
    if (i < this.n) return void this.res?.set('info', X.already);
    if (i > this.n) {
      this.bad = i;
      return void this.res?.set('bad', this.easy ? X.wrongEasy : X.wrong);
    }
    this.n++;
    this.k = 0;
    this.res?.set('info', X.tell[i]!);
  }
  private start(i: number): void {
    this.bad = -1;
    if (this.n < 5) return void this.res?.set('info', X.early);
    if (this.busy()) return void this.res?.set('info', X.busy);
    this.test = i;
    this.tk = 0;
    this.res?.set('', '');
  }
  private tested(): void {
    this.did[this.test] = true;
    const both = this.did[0] && this.did[1];
    const say = this.test ? X.fresh : X.old;
    if (both) this.finish(`${say} ${X.ok}`);
    else this.res?.set('info', `${say} ${this.test ? X.freshMore : X.oldMore}`);
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [0, 1, 2, 3, 4].map((i) => [0.6 + i * 2.2, () => this.part(i)]);
    s.push([12, () => this.start(0)], [18.5, () => this.start(1)]);
    return s;
  }
  tick(dt: number, _t: number): void {
    if (this.k < 1) this.k = Math.min(1, this.k + dt / MOVE);
    if (this.test >= 0 && this.tk < 6) {
      this.tk = Math.min(6, this.tk + dt / EACH);
      if (this.tk >= 6) this.tested();
    }
    this.gap = dt ? ease(this.gap, this.apart ? 1 : 0, dt, 5) : this.gap;
    const gx = (i: number): number => PX[i]! * (1 + (this.gap * GAP * 1.4) / 1.36);
    this.groups.forEach((g, i) => (g.position.x = gx(i)));
    if (this.lineOn !== (this.n >= 4 ? 1 : 0)) {
      this.lineOn = this.n >= 4 ? 1 : 0;
      this.rule.redraw();
    }
    const e = smooth(0, 1, this.k);
    const on = (i: number): number => (this.n > i + 1 ? 1 : this.n === i + 1 ? e : 0);
    this.drawer.position.z = -0.3 + 0.28 * on(0);
    if (this.n === 3 && this.k < 1) this.spin += dt * 9;
    this.drum.rotation.x = this.spin;
    this.shutter.position.y = 0.3 * on(4);
    this.shutter.scale.y = 1 - 0.85 * on(4);
    // 카드 여섯: 서랍 → 이름표 → 상자 → 규칙 판 앞 → 창구
    const cards = this.test === 1 ? NEWS : SET_A.map((i) => CARDS[i]!);
    const stage = Math.min(this.n, 4);
    cards.forEach((q, i) => {
      const dx = -0.2 + (i % 3) * 0.2;
      const dz = 0.12 + Math.floor(i / 3) * 0.26;
      const from = Math.max(0, stage - 1);
      let x = lerp(gx(Math.max(0, from - 1)), gx(from), this.n > 4 ? 1 : e) + dx;
      let y = 0.03;
      let z = dz + 0.05;
      let s = this.n ? (this.n === 1 ? e : 1) : 0;
      if (this.n >= 5) x = lerp(gx(3), gx(4), this.n === 5 && this.k < 1 && this.test < 0 ? e : 1) + dx;
      // 배우기 상자로 들어가는 동안 작아졌다가 나온다
      if (this.n === 3 && this.k < 1) {
        y += Math.sin(e * Math.PI) * 0.45;
        z = lerp(z, -0.05, Math.sin(e * Math.PI));
      }
      this.rings.hide(i);
      if (this.test >= 0) {
        const m = this.tk - i;
        if (m <= 0) s = 0;
        else if (m < 1) y += (1 - m) * 0.3;
        else this.rings.put(i, x, 0.035, z, Math.max(0.05, q.at[0] * 0.0045), answer(MODEL, q.at) === q.kind ? RING.good : RING.bad);
      }
      if (s > 0) this.ware.put(i, q.kind, q.at, x, y, z, s * 0.68);
      else this.ware.hide(i);
      // 이름표(파랑 = 컵, 주황 = 접시)
      const f = this.test < 0 ? on(1) : 0;
      this.flags.put(i, x + 0.045, y + q.at[1] * 0.0082 + 0.014, z, 0.05, 0.034 * f, 0.004, q.kind === 'cup' ? COL.cup : COL.plate);
    });
    this.ware.flush();
    this.flags.flush();
    this.rings.flush();
  }
}

export function buildLearn(f: Frame): Part {
  const lab = new LearnLab(f);
  lab.mount({ dist: 3.1, h: 1.35, look: 0.32, notes: X.notes, bubbleY: 2.1 });
  return { update: (dt, t) => lab.update(dt, t) };
}
