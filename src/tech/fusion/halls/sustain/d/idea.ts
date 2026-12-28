// sustain-idea 「나의 지속가능한 융합 아이디어와 5년 뒤」 — 문제 카드 하나 + 서로 다른 기술 모형 둘을 가운데 무대에서 합치고, 「5년 뒤 내 생활」을 한 줄로 남긴다.
// 맞고 틀림은 없고, 적은 글은 저장하지 않는다(창을 닫으면 사라진다).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT, css } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import { Board, D_COLOR, btn, ease, el, wrapText } from '../common';
import { IDEA, X_IDEA as X, fill, josa } from '../data';
import { COL, TAU, type V3, ball, box, cylX, cylY, join, lathe, paint, rodG, tubeG } from '../geo';
import { Deck, type Frame, Lab, DEV, addRow } from '../kit';

/** 기술 모형 여섯: 센서 · 사물 인터넷 · 인공지능 · 로봇 · 3D 프린터 · 드론(바닥 y = 0, 키 0.2 안팎) */
const techG = (i: number): THREE.BufferGeometry => {
  if (i === 0) return join([paint(box(0.13, 0.05, 0.09, 0, 0.025, 0), COL.teal), ...[-1, 1].map((s) => paint(cylY(0.024, 0.035, s * 0.032, 0.066, 0, 22), COL.steel)), ...[-1, 1].map((s) => paint(cylY(0.018, 0.037, s * 0.032, 0.067, 0, 20), COL.dark))]);
  if (i === 1) return join([paint(box(0.15, 0.035, 0.1, 0, 0.018, 0), COL.white), ...[-1, 1].map((s) => paint(rodG([s * 0.055, 0.03, -0.03], [s * 0.07, 0.17, -0.04], 0.006, 10), COL.dark)), ...[0.045, 0.075, 0.105].map((r) => paint(new THREE.TorusGeometry(r, 0.006, 8, 24, Math.PI / 2).rotateZ(Math.PI / 4).translate(0, 0.06, 0), COL.blue)), paint(ball(0.012, 0, 0.066, 0, 14), COL.blue)]);
  if (i === 2) {
    const g = [paint(box(0.14, 0.03, 0.14, 0, 0.09, 0), COL.navy), paint(box(0.075, 0.034, 0.075, 0, 0.092, 0), COL.gold)];
    for (let k = 0; k < 4; k++) for (const s of [-1, 0, 1]) g.push(paint(rodG([s * 0.04, 0.09, 0.07], [s * 0.04, 0.0, 0.092], 0.005, 6).rotateY((k * Math.PI) / 2), COL.steel));
    return join(g);
  }
  if (i === 3) return join([paint(cylY(0.055, 0.04, 0, 0.02, 0, 26), COL.dark), paint(rodG([0, 0.04, 0], [-0.03, 0.13, 0], 0.018, 14), COL.orange), paint(ball(0.024, -0.03, 0.13, 0, 16), COL.dark), paint(rodG([-0.03, 0.13, 0], [0.07, 0.18, 0], 0.014, 14), COL.orange), paint(ball(0.018, 0.07, 0.18, 0, 14), COL.dark), ...[-1, 1].map((s) => paint(box(0.008, 0.045, 0.014, 0.07 + s * 0.016, 0.145, 0), COL.steel))]);
  if (i === 4) return join([paint(box(0.16, 0.02, 0.13, 0, 0.01, 0), COL.dark), ...[-1, 1].map((s) => paint(box(0.014, 0.19, 0.02, s * 0.073, 0.1, -0.03), COL.steel)), paint(box(0.16, 0.014, 0.02, 0, 0.195, -0.03), COL.steel), paint(cylX(0.005, 0.15, 0, 0.14, -0.03, 10), COL.steel), paint(box(0.035, 0.035, 0.035, 0.01, 0.14, -0.015), COL.red), paint(new THREE.ConeGeometry(0.008, 0.02, 12).rotateX(Math.PI).translate(0.01, 0.113, -0.012), COL.gold), paint(lathe([[0, 0.02], [0.03, 0.02], [0.022, 0.05], [0.03, 0.085], [0.024, 0.085], [0.016, 0.05], [0, 0.03]], 26), COL.leaf)]);
  const out = [paint(box(0.07, 0.03, 0.05, 0, 0.07, 0), COL.white), paint(ball(0.014, 0, 0.055, 0.025, 14), COL.dark), ...[-1, 1].map((s) => paint(tubeG([[s * 0.025, 0.06, 0.03], [s * 0.035, 0.02, 0.04], [s * 0.035, 0.005, 0.0], [s * 0.035, 0.02, -0.04], [s * 0.025, 0.06, -0.03]], 0.004, 24, 6), COL.dark))];
  for (const a of [-1, 1]) for (const b of [-1, 1]) out.push(paint(rodG([a * 0.02, 0.075, b * 0.015], [a * 0.075, 0.09, b * 0.06], 0.006, 8), COL.dark), paint(cylY(0.007, 0.02, a * 0.075, 0.1, b * 0.06, 12), COL.steel), paint(box(0.085, 0.003, 0.01).rotateY(0.6 * a * b).translate(a * 0.075, 0.111, b * 0.06), COL.red));
  return join(out);
};

const HOME = (i: number): V3 => [-0.85 + i * 0.34, 0.03, 0.44];
const STAGE: V3 = [-0.52, 0.2, -0.12];

class IdeaLab extends Lab {
  private prob = -1;
  private tech: number[] = [];
  private mixed = false;
  private line = -1;
  private kept = '';
  private models: THREE.Mesh[];
  private halo: THREE.Mesh;
  private board: Board;
  private k = 0;
  private t = 0;
  private pD: Deck | null = null;
  private tD: Deck | null = null;
  private lD: Deck | null = null;
  private input: HTMLInputElement | null = null;
  private mixB: HTMLButtonElement | null = null;

  constructor(f: Frame) {
    super(f, IDEA, X);
    const M = f.c.M;
    f.S(box(2.2, 0.03, 0.24, 0, 0.015, 0.44), M.woodLight);
    f.S(cylY(0.3, 0.05, 0, 0.025, 0, 44), M.woodDark, STAGE[0], 0, STAGE[2]);
    f.S(cylY(0.24, 0.09, 0, 0.095, 0, 44), M.paper, STAGE[0], 0, STAGE[2]);
    f.S(new THREE.TorusGeometry(0.24, 0.008, 8, 48).rotateX(Math.PI / 2), M.olive, STAGE[0], 0.14, STAGE[2]);
    this.halo = new THREE.Mesh(join([0, 1, 2].map((i) => new THREE.TorusGeometry(0.21, 0.007, 8, 48, TAU / 3 - 0.35).rotateX(Math.PI / 2).rotateY((i * TAU) / 3))), M.on);
    this.halo.position.set(STAGE[0], 0.17, STAGE[2]);
    f.g.add(this.halo);
    this.models = X.techs.map((_, i) => f.solid(techG(i), ...HOME(i)));
    // 아이디어 카드 판
    this.board = new Board(900, 640, 0.98, 0.697, (g, w, h) => this.drawCard(g, w, h));
    this.board.mesh.position.set(0.46, 0.47, -0.2);
    f.g.add(this.board.mesh);
    f.S(box(1.04, 0.757, 0.03, 0.46, 0.47, -0.22), M.woodDark);
    for (const s of [-1, 1]) f.S(box(0.05, 0.12, 0.16, 0.46 + s * 0.4, 0.06, -0.22), M.woodDark);
    X.techs.forEach((t, i) => f.label(t, HOME(i)[0], 0.05, 0.6));
    DEV.report[IDEA.id] = () => ({ 문제: this.prob, 기술: this.tech, 합침: this.mixed, 남김: this.kept, err: 0 });
    this.reset();
    this.mount({ dist: 2.35, h: 0.95, look: 0.36, notes: ['simple'] });
  }
  private drawCard(g: CanvasRenderingContext2D, w: number, h: number): void {
    const B = X.board;
    g.fillStyle = '#fbf6ea';
    g.fillRect(0, 0, w, h);
    g.fillStyle = css(D_COLOR);
    g.fillRect(0, 0, w, 96);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.font = `900 52px ${FONT}`;
    g.fillText(B.head, 36, 50);
    const rows: [string, string][] = [
      [B.p, this.prob >= 0 ? X.problems[this.prob]! : ''],
      [B.t, this.tech.map((i) => X.techs[i]!).join(' + ')],
      [B.l, this.kept]
    ];
    let y = 146;
    rows.forEach(([a, t]) => {
      g.fillStyle = css(D_COLOR);
      g.font = `900 34px ${FONT}`;
      g.fillText(a, 36, y + 24);
      g.fillStyle = t ? '#2c2430' : '#a89aa4';
      g.font = `800 42px ${FONT}`;
      wrapText(g, t || B.none, 190, y + 24, w - 226, 52, 4);
      y += 122;
    });
  }
  protected build(p: ExpPanel): void {
    const head = (i: number): void => void p.body.appendChild(el('p', 'ssn-sec', X.heads[i]!));
    head(0);
    this.pD = new Deck(p.body, 'prob', 3, this.act((i: number) => this.pickProb(i)), 'one');
    X.problems.forEach((t, i) => this.pD!.set(i, { text: t }));
    head(1);
    this.tD = new Deck(p.body, 'tech', 6, this.act((i: number) => this.pickTech(i)));
    X.techs.forEach((t, i) => this.tD!.set(i, { text: t }));
    this.mixB = btn(X.mix, 'mix', this.act(() => this.mix()), 'mk-btn mk-btn-primary');
    addRow(p.body, this.mixB);
    head(2);
    this.lD = new Deck(p.body, 'line', 3, this.act((i: number) => this.pickLine(i)), 'one');
    X.lines.forEach((t, i) => this.lD!.set(i, { text: t }));
    const inp = el('input', 'ssn-in');
    inp.type = 'text';
    inp.maxLength = 40;
    inp.placeholder = X.place;
    inp.setAttribute('aria-label', X.place);
    inp.dataset.k = 'own';
    // 끝난 시범을 비우는 일은 글을 적기 전(칸을 누를 때)에 한다 — 적은 글이 지워지지 않게
    inp.addEventListener('focus', () => this.touch());
    inp.addEventListener('input', () => {
      this.line = -1;
      this.paint();
    });
    for (const ev of ['keydown', 'keyup'] as const) inp.addEventListener(ev, (e) => (e.key !== 'Escape' ? e.stopPropagation() : undefined));
    this.input = inp;
    p.body.appendChild(inp);
    addRow(p.body, btn(X.keep, 'keep', this.act(() => this.keep()), 'mk-btn mk-btn-primary'));
    const n = el('p', 'mk-exp-note');
    n.appendChild(noteEl(X.priv));
    p.body.appendChild(n);
  }
  protected closed(): void {
    this.pD = this.tD = this.lD = null;
    this.input = null;
    this.mixB = null;
  }
  protected reset(): void {
    this.prob = this.line = -1;
    this.tech = [];
    this.mixed = false;
    this.kept = '';
    if (this.input) this.input.value = '';
    this.paint();
    this.board.redraw();
  }
  private paint(): void {
    const e = this.easy;
    X.problems.forEach((_, i) => this.pD?.set(i, { cls: this.prob === i ? 'sel' : '', blink: e && this.prob < 0 }));
    X.techs.forEach((_, i) => this.tD?.set(i, { cls: this.tech.includes(i) ? 'sel' : '', blink: e && this.prob >= 0 && this.tech.length < 2 && !this.tech.includes(i) }));
    this.mixB?.classList.toggle('ssn-blink', e && this.prob >= 0 && this.tech.length === 2 && !this.mixed);
    this.lD?.show(e);
    X.lines.forEach((_, i) => this.lD?.set(i, { cls: this.line === i ? 'sel' : '', blink: this.mixed && !this.kept && this.line < 0 && !this.input?.value }));
  }
  /** 문제나 기술을 바꾸면 합친 것을 푼다(적은 줄은 그대로 둔다) */
  private change(): void {
    this.mixed = false;
    this.kept = '';
    this.board.redraw();
    this.paint();
  }
  private pickProb(i: number): void {
    this.prob = i;
    this.res?.set('', '');
    this.change();
  }
  private pickTech(i: number): void {
    if (this.tech.includes(i)) {
      this.tech = this.tech.filter((v) => v !== i);
      this.res?.set('', '');
    } else if (this.tech.length === 2) {
      const out = X.techs[this.tech[0]!]!;
      this.tech = [this.tech[1]!, i];
      this.res?.set('info', fill(X.third, { 이름: out, 을: josa(out, '을', '를') }));
    } else {
      this.tech = [...this.tech, i];
      this.res?.set('', '');
    }
    this.change();
  }
  private mix(): void {
    if (this.prob < 0) this.res?.set('bad', X.noProblem);
    else if (this.tech.length < 2) this.res?.set('bad', fill(X.noTech, { 수: this.tech.length }));
    else {
      const [a, b] = this.tech.map((i) => X.techs[i]!) as [string, string];
      this.mixed = true;
      this.res?.set('info', fill(X.mixed, { 가: a, 와: josa(a, '과', '와'), 나: b, 을: josa(b, '을', '를') }));
    }
    this.paint();
  }
  private pickLine(i: number): void {
    this.line = i;
    if (this.input) this.input.value = '';
    this.paint();
  }
  private keep(): void {
    const t = this.input?.value.trim() || (this.line >= 0 ? X.lines[this.line]! : '');
    if (!this.mixed) this.res?.set('bad', X.needMix);
    else if (!t) this.res?.set('bad', X.needLine);
    else {
      this.kept = t;
      this.res?.set('ok', X.ok);
      this.board.redraw();
    }
    this.paint();
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.8, () => this.pickProb(2)],
      [2.2, () => this.pickTech(0)],
      [3.6, () => this.mix()],
      [6.4, () => this.pickTech(1)],
      [8, () => this.mix()],
      [12, () => {
        // 보통에서는 고르기 칸이 없으므로 적는 칸에 보기를 넣는다
        if (this.easy) this.pickLine(1);
        else if (this.input) this.input.value = X.lines[1]!;
        this.paint();
      }],
      [14, () => this.keep()]
    ];
  }
  tick(dt: number): void {
    this.t += dt;
    const pair = this.open ? this.tech : [Math.floor(this.t / 8) % 6, (Math.floor(this.t / 8) + 1 + (Math.floor(this.t / 48) % 4)) % 6];
    const mixed = this.open ? this.mixed : this.t % 8 > 2 && this.t % 8 < 7.4;
    this.k = ease(this.k, mixed ? 1 : 0, dt, 3);
    this.models.forEach((m, i) => {
      const n = pair.indexOf(i);
      const h = HOME(i);
      // 고른 둘은 무대로 올라가고, 합치면 가까이 모여 함께 돈다
      const a = this.t * 0.7 * this.k + (n ? 0 : Math.PI);
      const r = 0.155 - 0.01 * this.k; // 돌 때 두 모형이 서로 파고들지 않는 거리
      const to: V3 = n < 0 ? h : [STAGE[0] + r * Math.cos(a), STAGE[1] - 0.05 + 0.07 * this.k, STAGE[2] + r * Math.sin(a) * this.k];
      const v = n < 0 ? 6 : 7;
      m.position.set(ease(m.position.x, to[0], dt, v), ease(m.position.y, to[1], dt, v), ease(m.position.z, to[2], dt, v));
      m.scale.setScalar(ease(m.scale.x, n < 0 ? 1 : 1.12, dt, 6));
    });
    this.halo.visible = this.k > 0.05;
    this.halo.scale.setScalar(Math.max(0.05, this.k));
    this.halo.rotation.y -= dt * 0.9;
  }
}

export const buildIdea = (f: Frame): Lab => new IdeaLab(f);
