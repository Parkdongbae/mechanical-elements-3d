// now-future-think 앞으로의 수송 수단과 수송과 환경 — 왼쪽부터 버티포트 · 진공에 가까운 관 · 물길과 항구. 짝을 맞추면 수송 수단이 제 길로 가서 움직인다.
// 뒤쪽 그림판은 하는 일(짝 맞추기 · 생각 카드 · 조건 바꿔 보기)에 맞춰 다시 그린다. 생각 카드는 두 쪽을 같은 크기로 놓고, 조건 막대는 결론을 말하지 않는다.
// 막대(체험용): 전기를 만들 때 = 1 → 0.12(석탄·가스 → 바람·햇빛), 한 사람 몫 = 그것 ÷ 타는 사람 수.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { Board, btn, ease, el, lerp, type Part } from '../common';
import { FUTURE, X_FUT as X, fill } from '../data';
import { DEV, Lab, Sorter, addRow, bar, picks, setText, show, type Bar, type Frame, type Picks } from '../kit';
import { COL, ball, box, cylX, cylY, join, paint, rodG, type V3 } from '../mech';
import { clear, hullG } from '../props';

/** 수송 수단이 기다리는 자리(앞쪽)와 제 길에 놓이는 자리. 차례 = 칸 번호(도심 항공 교통 · 하이퍼루프 · 자율 운항 선박) */
const WAIT: V3[] = [[-1.1, 0.1, 0.5], [0, 0.12, 0.5], [1.1, 0.13, 0.5]];
const HOME: V3[] = [[-1.1, 0.42, -0.12], [0, 0.36, -0.12], [1.1, 0.23, -0.12]];

/** 캔버스에 낱말 단위로 줄을 바꿔 쓴다 */
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, lh: number): void {
  let line = '';
  for (const q of text.split(' ')) {
    const next = line ? `${line} ${q}` : q;
    if (g.measureText(next).width > w && line) {
      g.fillText(line, x, y);
      y += lh;
      line = q;
    } else line = next;
  }
  g.fillText(line, x, y);
}

class FutureLab extends Lab {
  private cars: THREE.Group[];
  private rotors: THREE.Mesh[] = [];
  private board: Board;
  private mode = 0;
  private sel = -1;
  private put = [false, false, false];
  private k = [0, 0, 0];
  private card = 0;
  private pick = -1;
  private power = 0;
  private people = 1;
  private t = 0;
  private drawn = '';
  private ui: {
    mode: Picks;
    boxes: HTMLElement[];
    sorter: Sorter;
    title: HTMLElement;
    a: HTMLElement[];
    q: HTMLElement;
    page: HTMLElement;
    choose: Picks;
    said: HTMLElement;
    sliders: { set(v: number): void }[];
    bars: Bar[];
  } | null = null;

  constructor(f: Frame) {
    super(f, FUTURE, X);
    const { c } = f;
    const g: THREE.BufferGeometry[] = [paint(box(3.3, 0.03, 1.36, 0, 0.015, 0.02), COL.dark)];
    // 버티포트: 건물 위의 둥근 이착륙판과 충전 기둥
    g.push(paint(box(0.6, 0.26, 0.44, -1.1, 0.16, -0.12), COL.white), ...[-0.18, 0, 0.18].map((x) => paint(box(0.12, 0.1, 0.45, -1.1 + x, 0.18, -0.12), 0x35506a)), paint(cylY(0.36, 0.03, -1.1, 0.305, -0.12, 40), COL.steel), paint(cylY(0.3, 0.006, -1.1, 0.322, -0.12, 40), COL.violet), paint(cylY(0.26, 0.008, -1.1, 0.323, -0.12, 40), COL.steel));
    g.push(paint(box(0.035, 0.006, 0.2, -1.17, 0.329, -0.12), COL.gold), paint(box(0.035, 0.006, 0.2, -1.03, 0.329, -0.12), COL.gold), paint(box(0.16, 0.006, 0.035, -1.1, 0.329, -0.12), COL.gold), paint(box(0.05, 0.2, 0.05, -0.8, 0.13, 0.18), COL.teal), paint(cylX(0.03, 0.02, -0.8, 0.24, 0.18), COL.gold));
    // 관: 받침 넷과 끝 테(관 몸통은 비치는 재질로 따로)
    for (const x of [-0.42, 0.42]) g.push(paint(box(0.06, 0.2, 0.14, x, 0.13, -0.12), COL.steel));
    for (const x of [-0.56, 0, 0.56]) g.push(paint(new THREE.TorusGeometry(0.145, 0.014, 10, 32).rotateY(Math.PI / 2).translate(x, 0.36, -0.12), COL.steel));
    g.push(paint(box(1.12, 0.014, 0.05, 0, 0.262, -0.12), COL.navy));
    // 물길과 항구(부두와 등대)
    g.push(paint(box(0.98, 0.13, 0.05, 1.1, 0.095, -0.4), 0xb9b3a4), paint(box(0.2, 0.17, 0.56, 1.52, 0.115, -0.12), 0xb9b3a4), paint(cylY(0.035, 0.24, 1.52, 0.32, -0.24, 18), COL.white), paint(cylY(0.04, 0.04, 1.52, 0.46, -0.24, 18), COL.red));
    // 기다리는 자리(낮은 받침)
    for (const x of [-1.1, 0, 1.1]) g.push(paint(box(0.62, 0.03, 0.24, x, 0.045, 0.5), COL.steel));
    f.solid(join(g));
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.12, 32, 1, true).rotateZ(Math.PI / 2), clear(c));
    tube.position.set(0, 0.36, -0.12);
    tube.renderOrder = 2;
    f.g.add(tube);
    const wm = c.P.get('now:water', () => new THREE.MeshStandardMaterial({ color: 0x3f9fd6, transparent: true, opacity: 0.5, roughness: 0.15, metalness: 0.1, depthWrite: false }));
    const water = new THREE.Mesh(box(0.8, 0.14, 0.54, 1.02, 0.1, -0.1), wm);
    water.renderOrder = 1;
    f.g.add(water);
    const V = (list: THREE.BufferGeometry[]): THREE.Group => {
      const q = new THREE.Group();
      q.add(new THREE.Mesh(join(list), c.M.vc));
      f.g.add(q);
      return q;
    };
    const arms: V3[] = [[-0.14, 0.11, -0.14], [0.12, 0.11, -0.14], [-0.14, 0.11, 0.14], [0.12, 0.11, 0.14]];
    this.cars = [
      V([
        paint(ball(0.075, 0.03, 0.05, 0, 22).scale(1.7, 0.9, 0.95), COL.white),
        paint(ball(0.06, 0.08, 0.063, 0, 20).scale(1.2, 0.85, 1), 0x35506a),
        paint(rodG([-0.05, 0.06, 0], [-0.24, 0.09, 0], 0.014), COL.white),
        paint(box(0.05, 0.09, 0.01, -0.24, 0.12, 0), COL.violet),
        ...[-0.14, 0.12].map((x) => paint(rodG([x, 0.095, -0.14], [x, 0.095, 0.14], 0.011), COL.dark)),
        ...arms.map(([x, , z]) => paint(cylY(0.013, 0.03, x, 0.1, z, 12), COL.steel)),
        ...[-0.05, 0.05].map((z) => paint(box(0.18, 0.01, 0.012, 0.02, -0.02, z), COL.black)),
        ...[-0.05, 0.05].flatMap((z) => [-0.04, 0.08].map((x) => paint(cylY(0.005, 0.04, x, 0.0, z, 8), COL.black)))
      ]),
      V([paint(cylX(0.062, 0.26, 0, 0, 0, 24), COL.white), paint(ball(0.062, 0.13, 0, 0, 22).scale(1, 1, 1), COL.violet), paint(ball(0.062, -0.13, 0, 0, 22), COL.violet), paint(box(0.2, 0.03, 0.126, 0, 0.015, 0), 0x35506a), paint(box(0.24, 0.016, 0.05, 0, -0.066, 0), COL.blue)]),
      V([...hullG(0.42, 0.14, 0.05, 0.06, COL.teal, COL.red), paint(box(0.09, 0.07, 0.1, -0.13, 0.095, 0), COL.white), paint(box(0.012, 0.09, 0.012, -0.13, 0.17, 0), COL.steel), paint(box(0.07, 0.014, 0.02, -0.13, 0.215, 0), COL.black), ...[COL.orange, COL.gold, COL.blue].map((k, i) => paint(box(0.075, 0.05, 0.1, -0.02 + i * 0.085, 0.085, 0), k))])
    ];
    for (const [x, y, z] of arms) {
      const m = new THREE.Mesh(join([paint(box(0.17, 0.005, 0.016, 0, 0, 0), COL.navy)]), c.M.vc);
      m.position.set(x, y + 0.01, z);
      this.cars[0]!.add(m);
      this.rotors.push(m);
    }
    const L = X.labels;
    f.tags(f.g, [[L.pad, -1.1, 0.045, 0.72], [L.tube, 0, 0.045, 0.72], [L.sea, 1.1, 0.045, 0.72]], 0.045);
    this.board = new Board(1300, 440, 2.6, 0.88, (q, w, h) => this.draw(q, w, h));
    this.board.mesh.position.set(0, 1.24, -0.55);
    f.g.add(this.board.mesh);
    f.solid(join([paint(box(2.66, 0.94, 0.03, 0, 1.24, -0.572), COL.dark), ...[-1.05, 1.05].map((x) => paint(box(0.05, 0.8, 0.04, x, 0.4, -0.58), COL.steel))]));
    DEV.report[FUTURE.id] = () => ({ mode: this.mode, sel: this.sel, put: this.put, card: this.card, pick: this.pick, power: this.power, people: this.people, 막대: this.bars(), result: this.res?.kind() });
  }
  private bars(): [number, number] {
    const a = lerp(1, 0.12, this.power);
    return [a, a / this.people];
  }
  private draw(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = '#f3f0fb';
    g.fillRect(0, 0, w, h);
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    const ink = '#241c44';
    if (this.mode === 0) {
      const L = X.labels;
      g.fillStyle = ink;
      g.font = `900 54px ${FONT}`;
      g.fillText(X.stage, w / 2, 70);
      [L.uam, L.loop, L.ship].forEach((t, i) => {
        const x = w * (0.17 + i * 0.33);
        g.fillStyle = this.put[i] ? '#2f9a5c' : '#8a68d8';
        roundRect(g, x - 185, 150, 370, 230, 20);
        g.fill();
        g.fillStyle = '#fff';
        g.font = `900 44px ${FONT}`;
        g.fillText(t, x, 220);
        g.font = `800 34px ${FONT}`;
        g.fillText(this.put[i] ? [L.pad, L.tube, L.sea][i]! : '?', x, 310);
      });
      return;
    }
    if (this.mode === 1) {
      const q = X.think[this.card]!;
      g.fillStyle = ink;
      g.font = `900 46px ${FONT}`;
      g.fillText(q.t, w / 2, 48);
      [q.a, q.b].forEach(([t, s], i) => {
        const x0 = 24 + i * (w / 2 - 6);
        const bw = w / 2 - 42;
        g.fillStyle = i ? '#dfeaf8' : '#e4f3ea';
        roundRect(g, x0, 92, bw, h - 112, 18);
        g.fill();
        g.fillStyle = ink;
        g.textAlign = 'left';
        g.font = `900 32px ${FONT}`;
        g.fillText(t!, x0 + 24, 126);
        g.font = `700 ${s!.length > 90 ? 25 : 29}px ${FONT}`;
        wrap(g, s!, x0 + 24, 172, bw - 48, s!.length > 90 ? 33 : 40);
        g.textAlign = 'center';
      });
      return;
    }
    const [a, b] = this.bars();
    [[X.barCar, a, '#8a68d8'], [X.barOne, b, '#3a86d8']].forEach(([t, v, col], i) => {
      const y = 60 + i * 190;
      g.textAlign = 'left';
      g.fillStyle = ink;
      g.font = `900 42px ${FONT}`;
      g.fillText(t as string, 50, y);
      g.fillStyle = '#ddd6f0';
      roundRect(g, 50, y + 40, w - 100, 74, 14);
      g.fill();
      g.fillStyle = col as string;
      roundRect(g, 50, y + 40, (w - 100) * (v as number), 74, 14);
      g.fill();
    });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const mode = picks(b, 'mode', X.modes, 0, (i) => this.act(() => this.setMode(i), true));
    const boxes = [0, 1, 2].map(() => {
      const d = el('div');
      b.appendChild(d);
      return d;
    });
    const sorter = new Sorter(boxes[0]!, X.cards, X.bins, (i) => this.act(() => this.setSel(i)), (k) => this.act(() => this.drop(k)), true);
    // 생각 카드: 두 쪽을 같은 꼴로
    const c1 = boxes[1]!;
    const title = el('p', 'nwl-sec');
    c1.appendChild(title);
    const a: HTMLElement[] = [];
    for (let i = 0; i < 2; i++) {
      const s = el('p', 'nwl-sec');
      const t = el('p', 'mk-exp-note');
      c1.append(s, t);
      a.push(s, t);
    }
    const q = el('p', 'nwl-tip');
    c1.appendChild(q);
    const choose = picks(c1, 'choose', X.choose, -1, (i) => this.act(() => this.setPick(i), true));
    const said = el('p', 'mk-exp-note');
    c1.appendChild(said);
    const page = el('p', 'nwl-count');
    addRow(c1, btn(X.prev, 'prev', () => this.act(() => this.turn(-1), true)), btn(X.next, 'next', () => this.act(() => this.turn(1), true)));
    c1.appendChild(page);
    // 조건 막대
    const s1 = p.slider({ label: X.power, min: 0, max: 100, step: 5, value: 0, ends: X.powerEnds as [string, string], format: () => '', onInput: (v) => this.act(() => this.setCond(v / 100, this.people), true) });
    s1.input.dataset.k = 'power';
    const s2 = p.slider({ label: X.people, min: 1, max: 4, step: 1, value: 1, format: (v) => fill(X.peopleFmt, { 수: v }), onInput: (v) => this.act(() => this.setCond(this.power, v), true) });
    s2.input.dataset.k = 'people';
    const c2 = boxes[2]!;
    c2.append(s1.el, s2.el);
    const bars = [bar(c2, X.barCar), bar(c2, X.barOne)];
    c2.appendChild(el('p', 'nwl-tip', X.cond));
    this.ui = { mode, boxes, sorter, title, a, q, page, choose, said, sliders: [s1, s2], bars };
  }
  protected sync(): void {
    const key = `${this.mode}|${this.put}|${this.card}|${this.power}|${this.people}`;
    if (key !== this.drawn) {
      this.drawn = key;
      this.board.redraw();
    }
    const u = this.ui;
    if (!u) return;
    u.mode.set(this.mode);
    u.boxes.forEach((d, i) => show(d, i === this.mode));
    u.sorter.update(this.easy, this.sel, X.cards.map((q) => this.put[q.bin]!), !this.showing);
    const want = this.easy && this.sel >= 0 && !this.showing ? X.cards[this.sel]!.bin : -1;
    u.sorter.root.querySelectorAll<HTMLElement>('[data-k^="bin"]').forEach((e, i) => e.classList.toggle('nwl-blink', i === want));
    const q = X.think[this.card]!;
    setText(u.title, q.t);
    [q.a[0]!, q.a[1]!, q.b[0]!, q.b[1]!].forEach((t, i) => setText(u.a[i]!, t));
    setText(u.q, q.q);
    setText(u.page, fill(X.page, { 수: this.card + 1 }));
    u.choose.set(this.pick);
    setText(u.said, this.pick >= 0 ? X.chosen : '');
    u.sliders[0]!.set(Math.round(this.power * 100));
    u.sliders[1]!.set(this.people);
    const [a, b] = this.bars();
    u.bars[0]!.set(a, '', 'rgba(138,104,216,.75)');
    u.bars[1]!.set(b, '', 'rgba(58,134,216,.75)');
  }
  protected reset(): void {
    this.mode = 0;
    this.sel = -1;
    this.put = this.open ? [false, false, false] : [true, true, true];
    this.card = 0;
    this.pick = -1;
    this.power = 0;
    this.people = 1;
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private setMode(i: number): void {
    this.mode = i;
    if (!this.done) this.res?.set('', '');
    this.sync();
  }
  private setSel(i: number): void {
    this.sel = i;
    this.res?.set('', '');
    this.sync();
  }
  private drop(k: number): void {
    if (this.sel < 0) {
      this.res?.set('info', X.pick);
      return;
    }
    const q = X.cards[this.sel]!;
    if (q.bin !== k) {
      this.res?.set('bad', X.wrong[q.bin]!);
      return;
    }
    this.put[k] = true;
    this.sel = -1;
    this.sync();
    this.res?.set('info', X.right[k]!);
    // 시범은 생각 카드와 조건 막대까지 이어지므로 여기서 끝났다고 하지 않는다
    if (this.put.every(Boolean) && !this.showing) this.finish(`${X.right[k]!} ${X.ok}`);
  }
  private turn(d: number): void {
    this.card = (this.card + d + X.think.length) % X.think.length;
    this.pick = -1;
    this.sync();
  }
  private setPick(i: number): void {
    this.pick = i;
    this.sync();
  }
  private setCond(k: number, n: number): void {
    this.power = k;
    this.people = n;
    this.sync();
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    X.cards.forEach((q, i) => out.push([0.6 + i * 3, () => this.setSel(i)], [1.6 + i * 3, () => this.drop(q.bin)]));
    out.push([12, () => this.setMode(1)], [16, () => this.turn(1)], [20, () => this.setMode(2)], [21.5, () => this.setCond(0.5, 1)], [23, () => this.setCond(0.5, 3)], [25, () => this.finish(X.seen)]);
    return out;
  }
  tick(dt: number): void {
    this.t += dt;
    this.cars.forEach((m, i) => {
      this.k[i] = ease(this.k[i]!, this.put[i] ? 1 : 0, dt, 2.6);
      const k = this.k[i]!;
      const [a, b] = [WAIT[i]!, HOME[i]!];
      const arc = Math.sin(k * Math.PI) * 0.22;
      const live = Math.max(0, (k - 0.97) / 0.03);
      const s = Math.sin(this.t * 0.7);
      const go = i === 0 ? [0, 0.17 * (0.5 - 0.5 * Math.cos(this.t * 0.8))] : i === 1 ? [0.36 * s, 0] : [-0.06 + 0.1 * s, 0.006 * Math.sin(this.t * 1.7)];
      m.position.set(lerp(a[0], b[0], k) + go[0]! * live, lerp(a[1], b[1], k) + arc + go[1]! * live, lerp(a[2], b[2], k));
    });
    const spin = this.put[0] ? 14 : 0;
    this.rotors.forEach((m, i) => (m.rotation.y += (i === 0 || i === 3 ? -1 : 1) * spin * dt));
  }
}

export function buildFuture(f: Frame): Part {
  const l = new FutureLab(f);
  l.mount({ dist: 3.4, h: 0.8, look: 0.72, notes: X.notes, wide: 1.1, bubbleY: 2.6 });
  return { update: (dt, t) => l.update(dt, t) };
}
