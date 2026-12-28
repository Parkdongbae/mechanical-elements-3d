// craft-hanji 한지를 떠요 — 가운데: 종이물 통과 대나무 발(사람이 발틀을 잡고 뜨고 흔든다), 왼쪽: 닥나무에서 섬유까지의 다섯 모습과 발 위의 섬유를 크게 본 판, 오른쪽: 압착 판과 말림판.
// 앞뒤로 흔들면 섬유가 앞뒤로, 좌우로 흔들면 좌우로 눕는 것으로 단순하게 그렸다. 두 쪽이 섞여야 고르게 얽힌다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Board, type Part, btn, ease, el, lerp, rng, smooth } from '../common';
import { HANJI, X_HANJI as X, fill } from '../data';
import { DEV, Lab, Order, Todo, addRow, bar, picks, setText, show, type Bar, type Frame, type Picks } from '../kit';
import { COL, box, cylX, cylY, join, paint, rodG, type V3 } from '../mech';
import { Doll, potG, water } from '../props';

/** 통: 가운데 x·z, 안 반 너비·깊이, 물 높이 */
const VX = -0.02;
const VZ = 0.12;
const VW = 0.46;
const VD = 0.3;
const WY = 0.36;
/** 발틀 반 너비·깊이 */
const FW = 0.3;
const FD = 0.2;
const REST = 0.62;
type Did = 'mix' | 'dip' | 'fb' | 'lr' | 'press' | 'dry' | '';
const TIME: Record<Exclude<Did, ''>, number> = { mix: 1.6, dip: 2, fb: 1.5, lr: 1.5, press: 2, dry: 1.6 };

class HanjiLab extends Lab {
  private frame = new THREE.Group();
  private wet: THREE.Mesh;
  private sheet: THREE.Mesh;
  private plate: THREE.Mesh;
  private dried: THREE.Mesh;
  private stir: THREE.Mesh;
  private samples: THREE.Mesh[];
  private board: Board;
  private drawn = '';
  private doll: Doll;
  private sec = 0;
  private mixed = false;
  private dipped = false;
  private fb = 0;
  private lr = 0;
  private pressed = false;
  private hung = false;
  private doing: Did = '';
  private t = 0;
  private got = [false, false];
  private bad = -1;
  private idle = 0;
  private ui: { sec: Picks; box: HTMLElement[]; todo: Todo; ord: Order; b: Record<Exclude<Did, ''>, HTMLButtonElement>; even: Bar; tip: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, HANJI, X);
    const { c } = f;
    const still: THREE.BufferGeometry[] = [];
    // 종이물 통
    const t = 0.03;
    still.push(paint(box(VW * 2 + t * 2, 0.03, VD * 2 + t * 2, VX, 0.1, VZ), COL.woodDark));
    for (const s of [-1, 1]) {
      still.push(paint(box(t, 0.34, VD * 2 + t * 2, VX + s * (VW + t / 2), 0.27, VZ), COL.wood), paint(box(VW * 2, 0.34, t, VX, 0.27, VZ + s * (VD + t / 2)), COL.wood));
      for (const z of [-1, 1]) still.push(paint(box(0.06, 0.09, 0.06, VX + s * VW, 0.045, VZ + z * VD), COL.woodDark));
    }
    // 압착 판: 아래 판과 두 기둥
    still.push(paint(box(0.5, 0.1, 0.4, 0.93, 0.05, 0.1), COL.woodDark), ...[-1, 1].map((s) => paint(box(0.035, 0.5, 0.06, 0.93 + s * 0.23, 0.35, 0.1), COL.wood)), paint(box(0.5, 0.04, 0.06, 0.93, 0.61, 0.1), COL.wood));
    // 말림판(뒤로 기운 널)과 받침
    const dry = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(-0.22).translate(1.44, 0.36, -0.12);
    still.push(paint(dry(box(0.46, 0.68, 0.025)), COL.bamboo), paint(rodG([1.44, 0.6, -0.2], [1.44, 0.0, -0.42], 0.016), COL.woodDark));
    // 섬유 그림판의 다리
    for (const x of [-1.42, -0.88]) still.push(paint(box(0.03, 0.62, 0.03, x, 0.31, -0.5), COL.woodDark));
    still.push(paint(box(0.7, 0.52, 0.025, -1.15, 0.86, -0.5), COL.woodDark));
    // 다섯 모습을 놓는 낮은 단
    still.push(paint(box(1.02, 0.05, 0.3, -1.06, 0.025, 0.42), COL.wood));
    f.still(still);
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(VW * 2, VD * 2).rotateX(-Math.PI / 2), water(c));
    ws.position.set(VX, WY, VZ);
    f.g.add(ws);
    // 발틀: 나무 테 + 대나무 발(가는 살)
    const fr: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) fr.push(paint(box(0.024, 0.03, FD * 2 + 0.048, s * (FW + 0.012), 0, 0), COL.woodDark), paint(box(FW * 2, 0.03, 0.024, 0, 0, s * (FD + 0.012)), COL.woodDark));
    for (let i = 0; i < 26; i++) fr.push(paint(cylX(0.0042, FW * 2, 0, -0.004, -FD + ((i + 0.5) * FD * 2) / 26, 6), COL.bamboo));
    for (const x of [-0.2, -0.07, 0.07, 0.2]) fr.push(paint(box(0.004, 0.003, FD * 2, x, 0.001, 0), COL.black));
    this.frame.add(new THREE.Mesh(join(fr), c.M.vc));
    f.g.add(this.frame);
    const pulp = c.P.get('craft:pulp', () => new THREE.MeshStandardMaterial({ color: 0xfaf6e8, roughness: 0.9, transparent: true, opacity: 0.86 }));
    this.wet = new THREE.Mesh(box(FW * 2 - 0.004, 0.006, FD * 2 - 0.004, 0, 0.0045, 0), pulp);
    this.frame.add(this.wet);
    this.sheet = new THREE.Mesh(box(0.38, 0.006, 0.28), pulp);
    f.g.add(this.sheet);
    this.plate = f.solid(join([paint(box(0.4, 0.03, 0.32), COL.wood), paint(cylY(0.022, 0.3, 0, 0.165, 0, 16), COL.dark)]));
    this.dried = new THREE.Mesh(box(0.38, 0.54, 0.003).rotateX(-0.22).translate(1.44, 0.364, -0.1035), new THREE.MeshStandardMaterial({ color: COL.paper, roughness: 0.95 }));
    f.g.add(this.dried);
    this.stir = f.solid(join([paint(cylY(0.012, 0.62, 0, 0.31, 0, 12), COL.wood), paint(box(0.09, 0.05, 0.012, 0, 0.02, 0), COL.wood)]));
    this.doll = new Doll(f.g, c, 0.95, COL.cream, true);
    // 뒤에 서서 앞을 보게: 인형은 −z 를 보므로 묶음을 돌린다
    const back = new THREE.Group();
    back.rotation.y = Math.PI;
    f.g.add(back);
    back.add(...this.doll.parts);
    // 닥나무 → 섬유 다섯 모습
    const S = (list: THREE.BufferGeometry[], i: number): THREE.Mesh => f.solid(join(list), -1.46 + i * 0.2, 0.05, 0.42);
    this.samples = [
      S([0, 1, 2, 3].map((i) => paint(rodG([-0.05 + i * 0.03, 0.012 + (i % 2) * 0.02, -0.12], [-0.03 + i * 0.022, 0.014 + (i % 2) * 0.02, 0.12], 0.011, 10), COL.woodDark)), 0),
      S([0, 1, 2].map((i) => paint(box(0.03, 0.006, 0.22, -0.045 + i * 0.045, 0.005 + i * 0.002, 0), 0x3f2e20)), 1),
      S([0, 1, 2].map((i) => paint(box(0.03, 0.006, 0.22, -0.045 + i * 0.045, 0.005 + i * 0.002, 0), 0xe9dfc0)), 2),
      S([paint(potG([[0.05, 0], [0.075, 0.03], [0.082, 0.09]], 0.008, 26), COL.dark), paint(cylY(0.07, 0.004, 0, 0.07, 0, 24), 0xcdbb8a), paint(box(0.08, 0.008, 0.02, 0.01, 0.075, 0.01), 0xe9dfc0)], 3),
      S([paint(new THREE.SphereGeometry(1, 20, 12).scale(0.072, 0.04, 0.072).translate(0, 0.036, 0), 0xf6f0dc), ...Array.from({ length: 12 }, (_, i) => paint(rodG([Math.cos(i) * 0.05, 0.05, Math.sin(i) * 0.05], [Math.cos(i * 1.7) * 0.09, 0.012, Math.sin(i * 1.7) * 0.09], 0.002, 5), 0xf6f0dc))], 4)
    ];
    // 발 위의 섬유를 크게 본 판
    this.board = new Board(512, 384, 0.66, 0.48, (g, w, h) => this.drawFibre(g, w, h));
    this.board.mesh.position.set(-1.15, 0.86, -0.486);
    f.g.add(this.board.mesh);
    const L = X.labels;
    f.label(L.zoom, -1.15, 1.17, -0.48);
    f.label(L.vat, VX, 0.22, VZ + VD + 0.06);
    f.label(L.press, 0.93, 0.72, 0.14);
    f.label(L.dry, 1.44, 0.8, -0.14);
    this.frameTag = f.tag(f.g, L.frame, 0, 0, 0);
    DEV.report[HANJI.id] = () => ({ sec: this.sec, mixed: this.mixed, dipped: this.dipped, fb: this.fb, lr: this.lr, pressed: this.pressed, doing: this.doing, 손모자람: this.doll.miss, got: this.got, done: this.done, result: this.res?.kind() });
  }
  private frameTag: THREE.Mesh;

  private drawFibre(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = '#c9b06a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#a8904c';
    for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 3);
    const has = !this.open || this.dipped;
    if (!has) return;
    const r = rng(17);
    const fb = this.open ? this.fb : 2;
    const lr = this.open ? this.lr : 2;
    const all = fb + lr;
    g.lineCap = 'round';
    for (let i = 0; i < 210; i++) {
      const x = r() * w;
      const y = r() * h;
      const q = r();
      const j = (r() - 0.5) * 0.7;
      // 흔들기 전에는 뭉친 채로 드문드문
      const a = all === 0 ? r() * Math.PI : (q < fb / all ? Math.PI / 2 : 0) + j;
      const L = 34 + r() * 34;
      if (all === 0 && i > 60) break;
      g.strokeStyle = r() < 0.5 ? 'rgba(255,253,244,0.95)' : 'rgba(236,228,204,0.95)';
      g.lineWidth = 4 + r() * 3;
      g.beginPath();
      g.moveTo(x - Math.cos(a) * L, y - Math.sin(a) * L);
      g.quadraticCurveTo(x + (r() - 0.5) * 16, y + (r() - 0.5) * 16, x + Math.cos(a) * L, y + Math.sin(a) * L);
      g.stroke();
    }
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
    const bx = [0, 1].map(() => {
      const d = el('div');
      b.appendChild(d);
      return d;
    });
    const tip = el('p', 'crf-tip', X.cardTip);
    bx[0]!.appendChild(tip);
    const ord = new Order(bx[0]!, X.cards, X.mix, (i) => this.act(() => this.card(i)));
    const mk = (k: Exclude<Did, ''>, text: string): HTMLButtonElement => btn(text, k, () => this.act(() => this.press(k)), 'mk-btn mk-btn-primary');
    const u = { mix: mk('mix', X.mixBtn), dip: mk('dip', X.dip), fb: mk('fb', X.fb), lr: mk('lr', X.lr), press: mk('press', X.press), dry: mk('dry', X.dry) };
    addRow(bx[1]!, u.mix, u.dip);
    addRow(bx[1]!, u.fb, u.lr);
    addRow(bx[1]!, u.press, u.dry);
    const even = bar(bx[1]!, X.even);
    this.ui = { sec, box: bx, todo, ord, b: u, even, tip };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.sec = 0;
    this.mixed = this.dipped = this.pressed = this.hung = false;
    this.fb = this.lr = 0;
    this.doing = '';
    this.got = [false, false];
    this.bad = -1;
    this.ui?.ord.set(0);
    this.sync();
  }
  private get even(): number {
    return (Math.min(2, this.fb) + Math.min(2, this.lr)) / 4;
  }
  protected sync(): void {
    const key = [this.open, this.dipped, this.fb, this.lr].join();
    if (key !== this.drawn) {
      this.drawn = key;
      this.board.redraw();
    }
    const u = this.ui;
    if (!u) return;
    u.sec.set(this.sec);
    u.box.forEach((d, i) => show(d, i === this.sec));
    this.got.forEach((g, i) => u.todo.set(i, g));
    u.ord.set(u.ord.n, this.bad, this.easy);
    setText(u.tip, this.got[0] ? '' : X.cardTip);
    const next: Did = !this.easy || this.doing || this.got[1] ? '' : !this.mixed ? 'mix' : this.pressed ? 'dry' : !this.dipped ? 'dip' : this.fb < 2 && this.fb <= this.lr ? 'fb' : this.lr < 2 ? 'lr' : 'press';
    for (const k of Object.keys(u.b) as Exclude<Did, ''>[]) u.b[k].classList.toggle('crf-blink', k === next);
    u.even.set(this.even, `${Math.round(this.even * 100)} %`, 'rgba(63,154,132,.8)');
  }
  private card(i: number): void {
    const o = this.ui?.ord;
    if (!o || i < o.n) return;
    if (i !== o.n) {
      this.bad = i;
      this.sync();
      this.res?.set('bad', X.cardBad[o.n]!);
      return;
    }
    this.bad = -1;
    o.set(o.n + 1);
    this.sync();
    if (o.n === X.cards.length) this.win(0, X.cardOk);
    else this.res?.set('', '');
  }
  private win(i: number, text: string): void {
    this.got[i] = true;
    this.sync();
    if (this.got.every(Boolean)) this.finish(`${text} ${X.ok}`);
    else this.res?.set('info', `${text} ${fill(X.next, { 일: X.parts[1 - i]! })}`);
  }
  private press(k: Exclude<Did, ''>): void {
    if (this.doing) return;
    const bad = (t: string): void => void this.res?.set('bad', t);
    const info = (t: string): void => void this.res?.set('info', t);
    if (this.got[1]) return info(X.already);
    if (k === 'mix' && this.mixed) return info(X.already);
    if (k !== 'mix' && !this.mixed) return bad(X.noMix);
    if (this.pressed && k !== 'dry') return info(X.wet);
    if (k === 'dip' && this.dipped) return info(this.even === 1 ? X.enough : this.even ? X.few : X.dipped);
    if ((k === 'fb' || k === 'lr' || k === 'press') && !this.dipped) return bad(X.noDip);
    if ((k === 'fb' || k === 'lr') && this.even === 1) return info(X.enough);
    if (k === 'press') {
      if (this.fb + this.lr === 0) return bad(X.noShake);
      if (this.fb === 0 || this.lr === 0) {
        // 한쪽으로만 누운 종이는 걷어 내고 새로 뜬다
        this.dipped = false;
        this.fb = this.lr = 0;
        this.sync();
        return bad(X.oneWay);
      }
      if (this.even < 1) return info(X.few);
    }
    if (k === 'dry' && !this.pressed) return bad(this.dipped ? X.noPress : X.noDip);
    this.doing = k;
    this.t = 0;
    this.res?.set('', '');
    this.sync();
  }
  private ended(): void {
    const d = this.doing;
    this.doing = '';
    if (d === 'mix') {
      this.mixed = true;
      this.res?.set('info', X.mixed);
    } else if (d === 'dip') {
      this.dipped = true;
      this.res?.set('info', X.dipped);
    } else if (d === 'fb' || d === 'lr') {
      this[d]++;
      this.res?.set('info', this.even === 1 ? X.enough : this.fb && this.lr ? X.both : X.shook[d === 'fb' ? 0 : 1]!);
    } else if (d === 'press') {
      this.pressed = true;
      this.dipped = false;
      this.res?.set('info', X.pressed);
    } else {
      this.hung = true;
      this.win(1, X.sheet);
    }
    this.sync();
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [];
    for (let i = 0; i < 5; i++) s.push([0.5 + i * 1.1, () => this.card(i)]);
    s.push([
      7.4,
      () => {
        this.sec = 1;
        this.res?.set('', '');
        this.sync();
      }
    ]);
    let t = 8;
    for (const k of ['mix', 'dip', 'fb', 'lr', 'fb', 'lr', 'press', 'dry'] as const) {
      s.push([t, () => this.press(k)]);
      t += TIME[k] + 0.7;
    }
    return s;
  }

  tick(dt: number, _t: number): void {
    let d = this.doing;
    let t = this.t;
    let wet = this.dipped;
    if (!this.open) {
      this.idle = (this.idle + dt) % 9;
      const q = this.idle;
      d = q < 2 ? 'dip' : q > 2.6 && q < 4.1 ? 'fb' : q > 4.6 && q < 6.1 ? 'lr' : '';
      t = d === 'dip' ? q : d === 'fb' ? q - 2.6 : q - 4.6;
      wet = q > 1 && q < 8;
    } else if (d) {
      this.t += dt;
      t = this.t;
      if (t >= TIME[d]) {
        this.ended();
        d = '';
        wet = this.dipped;
      }
    }
    // 발틀: 뜰 때는 앞을 숙여 물에 담갔다가 들어 올린다
    let y = REST;
    let tilt = 0;
    let dx = 0;
    let dz = 0;
    if (d === 'dip') {
      const k = smooth(0, 0.8, t) - smooth(1.1, 1.8, t);
      y = lerp(REST, WY - 0.03, k);
      tilt = 0.35 * Math.sin(Math.PI * smooth(0, 1.0, t));
      if (t > 1.0) wet = true;
    } else if (d === 'fb' || d === 'lr') {
      const a = Math.sin((t / TIME.fb) * Math.PI * 6) * 0.055 * Math.min(1, t * 4) * Math.min(1, (TIME.fb - t) * 4);
      if (d === 'fb') dz = a;
      else dx = a;
      tilt = d === 'fb' ? a * 1.6 : 0;
    }
    this.frame.position.set(VX + dx, y, VZ + dz);
    this.frame.rotation.set(tilt, 0, d === 'lr' ? -dx * 1.4 : 0);
    this.frameTag.position.set(VX + 0.17, Math.max(y, 0.5) + 0.08, VZ + FD + 0.05);
    this.wet.visible = wet || (d === 'press' && t < 0.15);
    // 압착: 뜬 종이를 판 사이에 놓고 위 판을 내린다
    const pr = d === 'press';
    this.sheet.visible = (pr && t >= 0.15) || (this.open && this.pressed && !this.hung && !(d === 'dry' && t > 0.2));
    this.sheet.position.set(0.93, 0.106, 0.1);
    const down = pr ? smooth(0.3, 0.9, t) - smooth(1.5, 2, t) : 0;
    this.plate.position.set(0.93, lerp(0.42, 0.126, down), 0.1);
    this.dried.visible = !this.open || this.hung || (d === 'dry' && t > 0.2);
    const mixing = d === 'mix';
    this.stir.visible = mixing;
    const sx = VX + 0.3 + Math.cos(t * 7) * 0.09;
    const sz = VZ - 0.02 + Math.sin(t * 7) * 0.12;
    this.stir.position.set(sx, 0.2, sz);
    // 사람: 통 뒤에 서서 두 손으로 발틀의 양옆을 잡는다(섞을 때 왼손은 막대를 잡음)
    const grip = (s: number): V3 => [VX + dx + s * (FW + 0.03), y + 0.02 - (d === 'lr' ? -dx * 1.4 * s * FW : 0), VZ + dz - 0.15];
    const L = (v: V3): V3 => [-v[0], v[1], -v[2]];
    const right: V3 = mixing ? [sx, 0.8, sz - 0.02] : grip(1);
    // 발틀이 내려갈수록 허리를 더 굽힌다
    this.doll.set({ hip: [-VX, 0.8, 0.4], lean: 0.52 + Math.max(0, REST - y) * 1.5,hands: [L(right), L(grip(-1))], feet: [[-0.13, 0.05, 0.4], [0.13, 0.05, 0.46]] });
    const n = this.open ? (this.ui?.ord.n ?? 0) : 5;
    this.samples.forEach((m, i) => {
      const s = dt ? ease(m.scale.x, i < n ? 1 : 0.001, dt, 9) : i < n ? 1 : 0.001;
      m.scale.setScalar(s);
      m.visible = s > 0.02;
    });
  }
}

export function buildHanji(f: Frame): Part {
  const l = new HanjiLab(f);
  l.mount({ dist: 3.3, h: 0.95, look: 0.55, lookX: -0.08, notes: X.notes, bubbleY: 2.6, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
