// chip-transistor-how 반도체와 트랜지스터를 뜯어 봐요 — 두 체험.
// ① 불순물 넣기: 실리콘 원자 판에 불순물 원자가 섞이면 움직일 수 있는 전자(파랑)나 빈자리(주황 고리)가 생겨 전기가 더 잘 통한다. 막대 셋으로 도체·절연체와 견줌.
// ② 작은 전류로 큰 전류: 세 겹(엔형–피형–엔형) 조각. 작은 전지 길과 큰 전지 길이 따로 닫혀 있고, 가운데 작은 전류가 큰 전류를 다스린다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, clamp01, ease } from '../common';
import { THOW, X_THOW as X } from '../data';
import { Apart, Asker, DEV, Lab, Lamp, Todo, addRow, apartFlip, bar, flip, picks, setText, show, type Bar, type Flip, type Frame, type Picks } from '../kit';
import { COL, box, cylY, paint, rodG, wireG, type V3 } from '../mech';
import { Boxes, Dots, Path, flowOn } from '../props';

const COLS = 7;
const ROWS = 4;
const DOPED = [9, 19];
const GX = -0.55;
const at = (i: number): [number, number] => [GX - 0.54 + (i % COLS) * 0.18, 0.16 + Math.floor(i / COLS) * 0.18];

class HowLab extends Lab {
  private mode = 0;
  private dope = 0;
  private made = [false, false];
  private asked = false;
  private pick = -1;
  private mid = 0;
  private wave = false;
  private seen = [false, false, false];
  private semi = 0.3;
  private time = 0;
  private ps = 0;
  private pb = 0;
  private apart = new Apart();
  private A = new THREE.Group();
  private B = new THREE.Group();
  private atoms: Dots;
  private free: Dots;
  private rings: THREE.Mesh[] = [];
  private bars: Boxes;
  private small: Dots;
  private big: Dots;
  private lamp: Lamp;
  private pathS: Path;
  private pathB: Path;
  private ui: { mode: Picks; a: HTMLElement; b: HTMLElement; dope: Picks; tell: HTMLElement; ask: Asker; mid: { set(v: number): void }; wave: Flip; s: Bar; g: Bar; todo: Todo; apart: Flip } | null = null;

  constructor(f: Frame) {
    super(f, THOW);
    f.g.add(this.A, this.B);
    // ① 원자 판과 막대 셋
    const bonds: THREE.BufferGeometry[] = [];
    for (let i = 0; i < COLS * ROWS; i++) {
      const [x, y] = at(i);
      if (i % COLS < COLS - 1) bonds.push(paint(rodG([x, y, 0], [x + 0.18, y, 0], 0.006, 6), COL.steel));
      if (i + COLS < COLS * ROWS) bonds.push(paint(rodG([x, y, 0], [x, y + 0.18, 0], 0.006, 6), COL.steel));
    }
    bonds.push(paint(box(1.3, 0.05, 0.2, GX, 0.025, 0), COL.dark), paint(box(1.2, 0.05, 0.3, 0.8, 0.025, 0), COL.dark));
    f.solid(bonds, 0, 0, 0, this.A);
    this.atoms = new Dots(this.A, COLS * ROWS, 0.045, COL.si, { lit: true, seg: 16 });
    this.free = new Dots(this.A, 6, 0.02, 0x3aa0ff);
    const torus = new THREE.TorusGeometry(0.026, 0.008, 8, 20);
    const orange = new THREE.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(torus, orange);
      this.A.add(m);
      this.rings.push(m);
    }
    this.bars = new Boxes(this.A, 3, COL.gold);
    const B = X.bars;
    f.tags(this.A, [
      [B.ins, 0.42, 0.06, 0.22],
      [B.semi, 0.8, 0.06, 0.22],
      [B.con, 1.18, 0.06, 0.22],
      [X.barTell, 0.8, 1.02, 0]
    ]);
    // ② 세 겹 트랜지스터와 두 전지
    const L = X.labels;
    // 이름표는 층의 자식이라 벌려도 따라간다
    const layer = (y: number, h: number, col: number, name: string): THREE.Mesh => {
      const m = f.solid([paint(box(0.42, h, 0.3, 0, h / 2, 0), col)], -0.1, y, 0, this.B);
      f.tags(m, [[name, 0.47, h / 2, 0.16]]);
      return m;
    };
    this.apart.add(layer(0.12, 0.2, COL.n, L.n1), 0, 0, 0);
    this.apart.add(layer(0.325, 0.06, COL.p, L.p), 0, 0.12, 0);
    this.apart.add(layer(0.39, 0.2, COL.n, L.n2), 0, 0.26, 0);
    const cell = (x: number, y: number, w: number, h: number): THREE.BufferGeometry[] => [paint(box(w, h, 0.14, x, y, 0), COL.navy), paint(box(w * 0.5, 0.03, 0.08, x, y + h / 2 + 0.015, 0), COL.red)];
    f.solid(
      [
        paint(box(0.5, 0.1, 0.36, -0.1, 0.05, 0), COL.dark),
        ...cell(-0.95, 0.24, 0.13, 0.14),
        ...cell(0.85, 0.34, 0.2, 0.34),
        ...wireG([[-0.95, 0.33, 0], [-0.95, 0.42, 0], [-0.62, 0.42, 0], [-0.62, 0.355, 0], [-0.3, 0.355, 0]], 0.008, COL.gold),
        ...wireG([[-0.95, 0.17, 0], [-0.95, 0.11, 0], [-0.3, 0.11, 0]], 0.008, COL.steel),
        ...wireG([[0.85, 0.54, 0], [0.85, 0.78, 0], [0.5, 0.78, 0]], 0.012, COL.red),
        ...wireG([[0.36, 0.78, 0], [0.02, 0.78, 0], [0.02, 0.58, 0]], 0.012, COL.red),
        ...wireG([[0.1, 0.11, 0], [0.85, 0.11, 0], [0.85, 0.17, 0]], 0.012, COL.steel),
        paint(cylY(0.05, 0.05, 0.43, 0.77, 0, 20), COL.brass)
      ],
      0,
      0,
      0,
      this.B
    );
    this.lamp = new Lamp(this.B, 0.07, 0.43, 0.86, 0, 0xffe07a);
    const down: V3[] = [[-0.1, 0.355, 0.17], [-0.1, 0.11, 0.17], [-0.3, 0.11, 0.05]];
    // 작은 길: 작은 전지(+) → 가운데 층 → 아래 층 → 작은 전지(−) / 큰 길: 큰 전지(+) → 전구 → 위 층 → 가운데 → 아래 층 → 큰 전지(−)
    this.pathS = new Path([[-0.95, 0.24, 0.08], [-0.95, 0.42, 0.02], [-0.62, 0.42, 0.02], [-0.62, 0.355, 0.02], [-0.32, 0.355, 0.17], ...down, [-0.95, 0.11, 0.02], [-0.95, 0.24, 0.08]]);
    this.pathB = new Path([[0.85, 0.34, 0.1], [0.85, 0.78, 0.02], [0.02, 0.78, 0.02], [0.02, 0.58, 0.17], [0.02, 0.11, 0.17], [0.2, 0.11, 0.02], [0.85, 0.11, 0.02], [0.85, 0.34, 0.1]]);
    this.small = new Dots(this.B, 12, 0.014, 0xffd24a);
    this.big = new Dots(this.B, 40, 0.02, 0xff7a4a);
    f.tags(this.B, [
      [L.lamp, 0.43, 0.98, 0],
      [L.cellS, -0.95, 0.52, 0.05],
      [L.cellB, 0.98, 0.06, 0.2]
    ]);
    DEV.report[THOW.id] = () => ({ mode: this.mode, dope: this.dope, made: this.made, asked: this.asked, mid: this.mid, wave: this.wave, seen: this.seen, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level[this.mode]!;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    this.mode = 0;
    const mode = picks(b, 'mode', X.modes, 0, (i) => this.turn(() => (this.mode = i)));
    const a = document.createElement('div');
    const d = document.createElement('div');
    b.append(a, d);
    const dope = picks(a, 'dope', X.dope, 0, (i) => this.act(() => this.setDope(i), true));
    const tell = document.createElement('p');
    tell.className = 'chp-tip';
    a.appendChild(tell);
    const ask = new Asker(a, 3, (i) => this.stay(() => this.answer(i)));
    const mid = p.slider({ label: X.mid, min: 0, max: 10, step: 1, value: 0, ends: X.ends, onInput: (v) => this.act(() => this.setMid(v), true) });
    mid.input.dataset.k = 'mid';
    d.appendChild(mid.el);
    const wave = flip('wave', X.wave[0]!, X.wave[1]!, () => this.act(() => this.setWave(!this.wave), true));
    const apart = apartFlip(() => this.side(() => (this.apart.on = !this.apart.on)));
    addRow(d, wave.b, apart.b);
    this.ui = { mode, a, b: d, dope, tell, ask, mid, wave, s: bar(d, X.smallBar), g: bar(d, X.bigBar), todo: new Todo(d, X.todo), apart };
  }
  protected closed(): void {
    this.ui = null;
    this.mode = 0;
  }
  protected reset(): void {
    this.dope = 0;
    this.made = [false, false];
    this.asked = false;
    this.pick = -1;
    this.mid = this.open ? (this.mode ? 5 : 0) : 5;
    this.wave = false;
    this.seen = [false, false, false];
    this.apart.on = false;
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.mode.set(this.mode);
    show(u.a, this.mode === 0);
    show(u.b, this.mode === 1);
    u.dope.set(this.dope);
    setText(u.tell, X.tell[this.dope]!);
    u.ask.show(X.ask, this.asked ? X.ask.ok : -1, this.asked ? -1 : this.pick);
    u.mid.set(this.mid);
    u.wave.set(this.wave);
    u.apart.set(this.apart.on);
    u.todo.set(...this.seen);
  }
  // ── ① ──
  private setDope(i: number): void {
    this.dope = i;
    if (i) this.made[i - 1] = true;
    this.sync();
    this.check0('');
  }
  private answer(i: number): void {
    if (this.asked) {
      this.res?.set('info', X.leftDope);
      this.sync();
      return;
    }
    this.pick = i;
    if (i === X.ask.ok) this.asked = true;
    this.sync();
    if (!this.asked) this.res?.set('bad', X.ask.why[i]!);
    else this.check0(X.ask.why[i]!);
  }
  private check0(head: string): void {
    if (this.done) return;
    const both = this.made[0] && this.made[1];
    if (both && this.asked) this.finish(`${head} ${X.okDope}`.trim());
    else if (both) this.res?.set('info', X.leftAsk);
    else if (this.asked) this.res?.set('info', `${head} ${X.leftDope}`.trim());
    else this.res?.set('', '');
  }
  // ── ② ──
  private setMid(v: number): void {
    this.apart.on = false; // 층을 벌려 놓은 채로는 전류가 흐를 수 없으니 모으고 한다
    this.mid = v;
    if (v === 0) this.seen[0] = true;
    else if (this.seen[0]) this.seen[1] = true;
    this.tell1();
  }
  private setWave(v: boolean): void {
    this.apart.on = false;
    this.wave = v;
    this.tell1();
  }
  private tell1(): void {
    if (this.wave && this.mid > 0) this.seen[2] = true;
    this.sync();
    if (this.done) return;
    if (this.seen.every(Boolean)) {
      this.finish(`${this.wave ? X.waveOn : X.on} ${X.okTr}`);
      return;
    }
    if (this.wave) this.res?.set(this.mid ? 'info' : 'bad', this.mid ? X.waveOn : X.waveOff);
    else this.res?.set('info', this.mid ? X.on : X.off);
  }
  protected demoSteps(): [number, () => void][] {
    if (this.mode === 0)
      return [
        [0.8, () => this.setDope(1)],
        [3.8, () => this.setDope(2)],
        [6.8, () => this.answer(1)],
        [8.0, () => undefined]
      ];
    return [
      [0.8, () => this.setMid(0)],
      [3.4, () => this.setMid(6)],
      [6.2, () => this.setWave(true)],
      [10, () => undefined]
    ];
  }
  tick(dt: number, _t: number): void {
    this.time += dt;
    this.apart.tick(dt);
    const m = this.open ? this.mode : 1;
    this.A.visible = m === 0;
    this.B.visible = m === 1;
    if (m === 0) this.tickA(dt);
    else this.tickB(dt);
  }
  private tickA(dt: number): void {
    const d = this.dope;
    for (let i = 0; i < COLS * ROWS; i++) {
      const [x, y] = at(i);
      this.atoms.put(i, x, y, 0, 1, d && DOPED.includes(i) ? (d === 1 ? 0x7a4ad8 : 0x3fae6a) : 0x7f93b4);
    }
    this.atoms.show(COLS * ROWS);
    // 불순물 원자 하나마다 움직일 수 있는 것이 조금 생긴다. 판 안을 천천히 떠돈다
    for (let i = 0; i < 6; i++) {
      const t = this.time * 0.5 + i * 2.1;
      const x = GX + Math.sin(t * 1.1 + i) * 0.5;
      const y = 0.43 + Math.sin(t * 0.83 + i * 1.7) * 0.25;
      this.free.put(i, x, y, 0.07, d === 1 ? 1 : 0);
      this.rings[i]!.visible = d === 2;
      this.rings[i]!.position.set(x, y, 0.07);
    }
    this.free.show(6);
    this.semi = dt ? ease(this.semi, d ? 0.46 : 0.24, dt, 3) : 0.24;
    this.bars.put(0, 0.42, 0.05, 0, 0.2, 0.03, 0.18, 0x8a8f98);
    this.bars.put(1, 0.8, 0.05, 0, 0.2, 0.86 * this.semi, 0.18, d === 1 ? COL.n : d === 2 ? COL.p : COL.si);
    this.bars.put(2, 1.18, 0.05, 0, 0.2, 0.86, 0.18, COL.copper);
    this.bars.show(3);
  }
  private tickB(dt: number): void {
    const gap = this.apart.on;
    const shake = this.wave && this.mid ? Math.sin(this.time * 4) * 0.35 : 0;
    const s = gap ? 0 : clamp01((this.mid / 10) * (1 + shake));
    this.ps += dt * 0.22 * s;
    this.pb += dt * 0.5 * s;
    flowOn(this.small, 0, 12, this.pathS, this.ps, s ? 1 : 0);
    this.small.show(12);
    flowOn(this.big, 0, 40, this.pathB, this.pb, s ? 1 : 0);
    this.big.show(40);
    this.lamp.set(s);
    const u = this.ui;
    if (!u) return;
    u.s.set(s * 0.05, s ? '아주 작아요' : '0', 'rgba(242,194,48,.9)');
    u.g.set(s, s ? (this.wave ? '크게 따라 흔들려요' : '흘러요') : '막혔어요', 'rgba(240,120,74,.85)');
  }
}

export function buildHow(f: Frame): Part {
  const l = new HowLab(f);
  // 두 체험이 함께 쓰는 바닥판
  f.still([paint(box(3.0, 0.02, 1.2, 0, 0.01, 0), COL.black)]);
  l.mount({ dist: 2.65, h: 0.85, look: 0.45, notes: X.notes, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
