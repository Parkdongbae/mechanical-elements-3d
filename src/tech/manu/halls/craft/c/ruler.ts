// craft-ruler 치수와 자 — 뒤: 기장 낱알을 늘어놓아 한 척(100알)을 만드는 판(실제의 3배), 앞: 책상 하나를 길이가 다른 자로 재기(책상과 자는 서로 같은 비율).
// 낱알 하나 = 34.48 cm ÷ 100(체험 모형의 셈). 책상 길이 92.4 cm 는 체험용 숫자.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, canvasTex, el, rng } from '../common';
import { RULER, X_RULER as X, fill } from '../data';
import { Asker, DEV, Lab, Todo, addRow, bar, picks, setText, show, turnAsk, type Bar, type Frame, type Picks } from '../kit';
import { COL, box, cylX, join, paint } from '../mech';
import { Dots } from '../props';

const CHI = 34.48;
/** 기장 한 알 = m(3배) */
const G = (CHI / 100 / 100) * 3;
const L0 = -0.62;
const BY = 0.62;
const BZ = -0.28;
/** 책상: 실제 길이 그대로 1 cm = 0.0128 m */
const CM = 0.0128;
const DW = X.desk * CM;
const DY = 0.3;
const DZ = 0.32;
const MAXN = 120;
const HUES = [0x4a7ac0, 0xe0a040];

class RulerLab extends Lab {
  private grains: Dots;
  private chi: THREE.Mesh;
  private pipe: THREE.Mesh;
  private pipeTag: THREE.Mesh;
  private chiTag: THREE.Mesh;
  private unit: THREE.InstancedMesh;
  private sec = 0;
  private n = 0;
  /** 틈을 두고 놓은 낱알(잠깐 보였다가 치워진다) */
  private loose = 0;
  private looseT = 0;
  private gap = 0;
  private r = -1;
  private seen = new Set<number>();
  private got = [false, false, false];
  private rnd: number[];
  private ask = turnAsk(X.ask, 3, 0);
  private bad = -1;
  private ui: { sec: Picks; box: HTMLElement[]; gap: Picks; count: Bar; check: HTMLElement; rul: Picks; ask: Asker; todo: Todo; tip: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, RULER, X);
    const len = MAXN * G + 0.06;
    const still: THREE.BufferGeometry[] = [paint(box(len, 0.03, 0.2, L0 + (MAXN * G) / 2, BY - 0.02, BZ), COL.woodDark)];
    for (const s of [0.08, 0.92]) still.push(paint(box(0.06, BY - 0.035, 0.16, L0 + MAXN * G * s, (BY - 0.035) / 2, BZ), COL.woodDark));
    // 책상
    still.push(paint(box(DW, 0.035, 0.34, 0, DY - 0.0175, DZ), COL.woodDark));
    for (const x of [-1, 1]) for (const z of [-1, 1]) still.push(paint(box(0.045, DY - 0.035, 0.045, x * (DW / 2 - 0.04), (DY - 0.035) / 2, DZ + z * 0.13), COL.woodDark));
    f.still(still);
    // 판의 눈금: 한 알마다 가는 금, 열 알마다 굵은 금
    const tex = canvasTex(2048, 128, (g) => {
      g.fillStyle = '#efe2c2';
      g.fillRect(0, 0, 2048, 128);
      g.fillStyle = '#4b3520';
      for (let i = 0; i <= MAXN; i++) g.fillRect((i / MAXN) * 2044, i % 10 ? 96 : 64, i % 10 ? 2 : 5, 64);
    });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(MAXN * G, 0.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    strip.position.set(L0 + (MAXN * G) / 2, BY - 0.0035, BZ + 0.045);
    f.g.add(strip);
    this.grains = new Dots(f.g, MAXN + 12, G * 0.5, COL.gold, { lit: true, seg: 12 });
    const r = rng(8);
    this.rnd = Array.from({ length: MAXN + 12 }, () => (r() - 0.5) * 0.004);
    // 한 척이 되면 나타나는 자, 아흔 알 길이의 율관
    this.chi = f.solid(join([paint(box(100 * G, 0.022, 0.05, 50 * G, 0, 0), COL.brass), ...Array.from({ length: 9 }, (_, i) => paint(box(0.004, 0.024, 0.03, (i + 1) * 10 * G, 0, 0.0105), COL.black))]), L0, BY + 0.008, BZ - 0.06);
    this.pipe = f.solid(join([paint(cylX(0.026, 90 * G, 45 * G, 0, 0, 24), COL.bamboo), ...[0.18, 0.5, 0.82].map((k) => paint(cylX(0.029, 0.01, 90 * G * k, 0, 0, 24), COL.wood)), paint(cylX(0.019, 0.002, 90 * G + 0.001, 0, 0, 20), COL.black)]), L0, BY + 0.115, BZ - 0.06);
    f.still([0.1, 0.8].map((k) => paint(box(0.02, 0.1, 0.05, L0 + 90 * G * k, BY + 0.045, BZ - 0.06), COL.wood)));
    const tag = X.labels;
    this.pipeTag = f.tag(f.g, tag.pipe, L0 + 45 * G, BY + 0.2, BZ - 0.02);
    this.chiTag = f.tag(f.g, tag.chi, L0 + 100 * G + 0.17, BY + 0.06, BZ - 0.0);
    f.label(tag.grain, L0 + 0.12, BY - 0.08, BZ + 0.12);
    f.label(tag.desk, -DW / 2 + 0.12, DY - 0.1, DZ + 0.19);
    // 책상 위에 이어 놓는 자(한 척마다 색이 번갈아)
    this.unit = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.014, 0.05), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), 6);
    this.unit.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, DY, DZ), 1);
    for (let i = 0; i < 6; i++) this.unit.setColorAt(i, new THREE.Color(HUES[i % 2]!));
    f.g.add(this.unit);
    DEV.report[RULER.id] = () => ({ sec: this.sec, n: this.n, gap: this.gap, r: this.r, seen: [...this.seen], got: this.got, done: this.done, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const sec = picks(b, 'sec', X.parts, 0, (i) =>
      this.act(() => {
        this.sec = i;
        this.res?.set('', '');
        this.sync();
      }, true)
    );
    const box0 = [0, 1].map(() => {
      const d = el('div');
      b.appendChild(d);
      return d;
    });
    const gap = picks(box0[0]!, 'gap', X.gap, 0, (i) =>
      this.act(() => {
        this.gap = i;
        this.res?.set('', '');
        this.sync();
      })
    );
    const main = 'mk-btn mk-btn-primary';
    addRow(box0[0]!, btn(X.ten, 'ten', () => this.act(() => this.add(10)), main), btn(X.one, 'one', () => this.act(() => this.add(1))), btn(X.back, 'back', () => this.act(() => this.add(-10))));
    const check = addRow(box0[0]!, btn(X.check, 'check', () => this.act(() => this.verify()), main));
    const count = bar(box0[0]!, X.count);
    const tip = el('p', 'crf-tip', X.pick);
    box0[1]!.appendChild(tip);
    const rul = picks(box0[1]!, 'rul', X.rulers.map((q) => q.name), -1, (i) => this.act(() => this.measure(i)));
    const ask = new Asker(box0[1]!, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { sec, box: box0, gap, count, check, rul, ask, todo, tip };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.sec = this.n = this.gap = this.loose = 0;
    this.r = this.bad = -1;
    this.seen.clear();
    this.got = [false, false, false];
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.sec.set(this.sec);
    u.box.forEach((d, i) => show(d, i === this.sec));
    u.gap.set(this.gap);
    show(u.check, !this.easy && !this.got[0]);
    show(u.count.root, this.easy || this.got[0]!);
    u.count.set(this.n / 100, fill(X.countText, { 수: this.n, 촌: (this.n / 10).toFixed(this.n % 10 ? 1 : 0) }), 'rgba(201,150,46,.8)');
    u.rul.set(this.r);
    u.rul.buttons.forEach((b, i) => b.classList.toggle('good', this.seen.has(i) && i !== this.r));
    const asking = this.sec === 1 && this.got[1]!;
    u.ask.show(asking ? this.ask : null, this.got[2] ? this.ask.ok : [], this.bad);
    this.got.forEach((g, i) => u.todo.set(i, g));
    setText(u.tip, this.got[1] ? '' : X.pick);
  }
  private add(k: number): void {
    if (this.got[0]) {
      this.res?.set('info', k > 0 ? X.more : X.kept);
      return;
    }
    this.loose = 0;
    if (k > 0 && this.gap) {
      this.loose = k;
      this.looseT = 0;
      this.res?.set('bad', X.gapBad);
      return;
    }
    const most = this.easy ? 100 : MAXN;
    const was = this.n;
    this.n = Math.max(0, Math.min(most, this.n + k));
    this.sync();
    if (!this.easy) {
      if (k > 0 && was === MAXN) this.res?.set('info', X.over);
      else this.res?.set('', '');
      return;
    }
    if (this.n === 100) this.made();
    else if (k > 0 && was < 90 && this.n >= 90) this.res?.set('info', X.tell90);
    else if (k > 0 && was < 10 && this.n >= 10) this.res?.set('info', X.tell10);
    else this.res?.set('', '');
  }
  private verify(): void {
    if (this.n === 100) this.made();
    else this.res?.set('bad', this.n > 100 ? X.over : X.less);
  }
  private made(): void {
    this.got[0] = true;
    this.sync();
    this.after(this.easy ? X.full : `${X.full} ${X.told90}`);
  }
  private measure(i: number): void {
    this.r = i;
    this.seen.add(i);
    const q = X.rulers[i]!;
    const text = fill(X.measured, { 자: q.name, 길이: q.cm, 쓰임: q.use, 수: (X.desk / q.cm).toFixed(1) });
    const all = [1, 3, 4].every((k) => this.seen.has(k));
    if (all && !this.got[1]) {
      this.got[1] = true;
      this.sync();
      this.after(`${text} ${X.differ}`);
      return;
    }
    this.sync();
    this.res?.set('info', text);
  }
  private answer(i: number): void {
    const good = this.ask.ok.includes(i);
    this.bad = good ? -1 : i;
    if (good) this.got[2] = true;
    this.sync();
    if (good) this.after(this.ask.why[i]!);
    else this.res?.set('bad', this.ask.why[i]!);
  }
  private after(text: string): void {
    if (this.got.every(Boolean)) this.finish(`${text} ${X.ok}`);
    else this.res?.set('info', text);
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [];
    for (let i = 0; i < 10; i++) s.push([0.4 + i * 0.6, () => this.add(10)]);
    if (!this.easy) s.push([7, () => this.verify()]);
    s.push([
      10,
      () => {
        this.sec = 1;
        this.res?.set('', '');
        this.sync();
      }
    ]);
    [3, 1, 4].forEach((r, i) => s.push([10.8 + i * 2.4, () => this.measure(r)]));
    s.push([19.6, () => this.answer(this.ask.ok[0]!)]);
    return s;
  }

  tick(dt: number, _t: number): void {
    const n = this.open ? this.n : 100;
    if (this.loose) {
      this.looseT += dt;
      if (this.looseT > 2.6) this.loose = 0;
    }
    let k = 0;
    const put = (x: number, i: number): void => this.grains.put(k++, L0 + x, BY + G * 0.3, BZ - 0.02 + this.rnd[i]!, 0.86, i % 2 ? 0xe8b83c : 0xd89c28, 0.7, 1);
    for (let i = 0; i < n; i++) put((i + 0.5) * G, i);
    for (let i = 0; i < this.loose; i++) if (n + i * 1.8 + 1 < MAXN + 8) put((n + 1 + i * 1.8) * G, i);
    this.grains.show(k);
    const full = !this.open || this.got[0]!;
    const ninety = full || (this.easy && n >= 90);
    this.chi.visible = this.chiTag.visible = full;
    this.pipe.visible = this.pipeTag.visible = ninety;
    // 책상 위의 자: 끝에서 끝까지 이어 놓고, 마지막 자는 책상 끝까지만 색을 칠한다
    const q = this.open ? this.r : 3;
    let c = 0;
    if (q >= 0) {
      const u = X.rulers[q]!.cm;
      const m = new THREE.Matrix4();
      for (let at = 0; at < X.desk - 0.05; at += u) {
        const w = Math.min(u, X.desk - at) * CM;
        m.makeScale(w - 0.004, 1, 1).setPosition(-DW / 2 + at * CM + w / 2, DY + 0.008, DZ + 0.07);
        this.unit.setMatrixAt(c++, m);
      }
    }
    this.unit.count = c;
    this.unit.visible = c > 0;
    this.unit.instanceMatrix.needsUpdate = true;
  }
}

export function buildRuler(f: Frame): Part {
  const l = new RulerLab(f);
  l.mount({ dist: 1.95, h: 1.55, look: 0.34, notes: X.notes, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
