// city-bim 컴퓨터 속에 먼저 지어 봐요 — 부재를 눌러 정보를 읽고, 평면도를 뽑고, 배관이 보와 부딪치는 곳을 고친 뒤 미리 지어 본다.
// 도면은 바닥 틀에 눕혀 놓는다(위에서 내려다본 그림). 부딪치는 곳은 주황(붉음은 눌림에만 쓴다).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, type Part } from '../common';
import { BIM, BIM_CARDS } from '../data';
import { AskRun, DEV, Lab, Todo, addRow, blinkOnly, cards, picks, setText, show, slide, type Frame, type Picks, type Slide, type Step } from '../kit';
import { X_BIM as X } from '../labs';
import { Boxes, COL, Rods, box, join, paint, type V3 } from '../mech';

const CZ = -0.38;
const XS = [-0.7, 0, 0.7];
const ZS = [CZ - 0.3, CZ + 0.3];
/** 배관이 지나는 자리(x) */
const PX = 0.35;
const Y0 = 0.1;
const COLH = 0.62;
const BEAM = 0.12;
const PIPE_Y = [0.3, 0.55, 0.66, 0.7];
const TINT = [0xc3c5c4, 0xaeb4ba, 0xd8d3e2, 0x6f9f92, 0xc99a78].map((c) => new THREE.Color(c));
const GLOW = new THREE.Color(0xf2c230);
const CLASH = new THREE.Color(0xff8a1f);
const STAGE = 0.9;

class BimLab extends Lab {
  private sel = -1;
  private read = X.parts.map(() => false);
  private drew = false;
  private planOn = false;
  private pipe = 2;
  private built = false;
  /** 미리 지어 보기의 시간. −1 = 하지 않음 */
  private t = -1;
  private stage = -1;
  private boxes: Boxes;
  private rods: Rods;
  private plan: THREE.Mesh;
  private planTag: THREE.Mesh;
  private clashTag: THREE.Mesh;
  private asks = new AskRun([X.ask]);
  private ui: { tip: HTMLElement; parts: Picks; plan: HTMLButtonElement; pipe: Slide; run: HTMLButtonElement; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, BIM, X);
    // 화면 틀 같은 바탕과 평면도를 눕힐 틀
    f.still(join([paint(box(2.4, 0.03, 1.5, 0, 0.015, 0), COL.dark), ...[-0.8, 0, 0.8].map((z) => paint(box(2.3, 0.004, 0.006, 0, 0.032, z * 0.88), 0x6f6a86)), ...[-1.1, -0.55, 0, 0.55, 1.1].map((x) => paint(box(0.006, 0.004, 1.42, x, 0.032, 0), 0x6f6a86)), paint(box(1.64, 0.03, 0.62, 0, 0.045, 0.4), COL.wood)]));
    const S = 0.85;
    const pz = (z: number): number => 0.4 + (z - CZ) * 0.72;
    const ink = 0x2f3338;
    const g: THREE.BufferGeometry[] = [paint(box(1.56, 0.008, 0.55, 0, 0.066, 0.4), COL.white)];
    for (const x of XS) for (const z of ZS) g.push(paint(box(0.055, 0.004, 0.05, x * S, 0.074, pz(z)), ink));
    g.push(paint(box(1.4 * S, 0.003, 0.02, 0, 0.072, pz(ZS[0]!)), 0x9a6a48), ...[-1, 1].map((k) => paint(box(0.02, 0.003, 0.6 * 0.72, k * 0.7 * S, 0.072, 0.4), 0x9a6a48)));
    // 보는 위에 있으므로 끊어진 선으로
    for (let i = 0; i < 9; i++) g.push(paint(box(0.06, 0.003, 0.007, (-0.62 + i * 0.155) * S, 0.072, pz(ZS[1]!)), ink));
    for (let i = 0; i < 4; i++) g.push(paint(box(0.007, 0.003, 0.05, 0, 0.072, 0.24 + i * 0.105), ink));
    this.plan = f.solid(join(g));
    this.planTag = f.tags(this.plan, [[X.plansTag, 0, 0.06, 0.79]]);
    this.boxes = new Boxes(24, f.c.M.bar, [0, 0.4, CZ], 1.2);
    this.rods = new Rods(8, f.c.M.bar, [0, 0.4, CZ], 1.2, 14);
    f.g.add(this.boxes.mesh, this.rods.mesh);
    this.clashTag = f.tags(f.g, [[X.clashTag, PX, 0.86, ZS[1]! + 0.12]]);
    DEV.report[BIM.id] = () => ({ read: this.read, drew: this.drew, pipe: this.pipe, built: this.built, t: this.t, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const tip = document.createElement('p');
    tip.className = 'cty-tip';
    b.appendChild(tip);
    const parts = picks(b, 'part', X.parts, -1, (i) => this.act(() => this.look(i), true), X.partHead);
    const plan = btn(X.plan[0]!, 'draw', () => this.act(() => this.draw(!this.planOn), true));
    addRow(b, plan);
    const pipe = slide(p, 'pipe', { label: X.pipe, min: 0, max: 3, value: 2, format: (v) => X.pipeText[v]!, onInput: (v) => this.act(() => this.setPipe(v)) });
    const run = btn(X.build, 'build', () => this.act(() => this.go()), 'mk-btn mk-btn-primary');
    b.appendChild(run);
    const todo = new Todo(b, X.todo);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.ui = { tip, parts, plan, pipe, run, todo };
  }
  protected extra(b: HTMLElement): void {
    cards(b, BIM_CARDS);
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.sel = -1;
    this.read = X.parts.map(() => false);
    this.drew = false;
    this.planOn = !this.open;
    this.pipe = this.open ? 2 : 1;
    this.built = false;
    this.t = this.stage = -1;
    this.asks.reset();
  }
  private get todo(): boolean[] {
    return [this.read.filter(Boolean).length >= 3, this.drew, this.pipe === 1, this.built];
  }
  private look(i: number): void {
    this.sel = i;
    this.read[i] = true;
    if (this.done) return void this.res?.set('ok', X.info[i]!);
    this.say(X.info[i]!);
  }
  private draw(on: boolean): void {
    this.planOn = on;
    if (this.done) return void this.res?.set('ok', X.planTell[on ? 1 : 0]!);
    if (on) this.drew = true;
    this.say(X.planTell[on ? 1 : 0]!);
  }
  private setPipe(v: number): void {
    this.pipe = v;
    this.t = -1;
    this.built = false;
    this.asks.reset();
    if (v === 1) this.say(X.clear);
    else this.res?.set('bad', v === 0 ? X.low : X.clashAt);
  }
  private go(): void {
    if (this.pipe !== 1) return void this.res?.set('bad', this.pipe === 0 ? X.tooLow : X.blocked);
    this.t = 0;
    this.stage = -1;
    this.built = false;
    this.sel = -1;
    this.asks.reset();
    this.res?.set('info', X.building);
  }
  /** 알리는 말. 할 일을 모두 해냈으면 쉬움은 마치고, 보통은 물음으로 */
  private say(text: string): void {
    if (!this.todo.every(Boolean)) return void this.res?.set('info', text);
    if (this.easy || this.showing) this.finish(`${text} ${X.done}`);
    else this.res?.set('info', `${text} ${X.askGo}`);
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (r.ok) this.finish(`${r.why} ${X.done}`);
    else this.res?.set('bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    const todo = this.todo;
    const hint = this.easy && !this.showing && !this.done;
    const next = todo.indexOf(false);
    show(u.tip, hint && next >= 0 && this.t < 0);
    setText(u.tip, X.tips[Math.max(0, next)]!);
    u.parts.buttons.forEach((q, i) => {
      q.className = `${i === this.sel ? 'sel ' : ''}${this.read[i] ? 'good' : ''}`.trim();
      q.setAttribute('aria-pressed', String(i === this.sel));
    });
    setText(u.plan, X.plan[this.planOn ? 1 : 0]!);
    u.pipe.set(this.pipe);
    u.todo.set(todo);
    blinkOnly([u.plan, u.run, u.pipe.input, ...u.parts.buttons], !hint || this.t >= 0 ? null : next === 0 ? u.parts.buttons[this.read.indexOf(false)]! : next === 1 ? u.plan : next === 2 ? u.pipe.input : next === 3 ? u.run : null);
    this.asks.view(todo.every(Boolean) && !this.easy && !this.done);
  }
  protected demoSteps(): Step[] {
    return [
      [0.6, () => this.look(0)],
      [2.2, () => this.look(1)],
      [3.8, () => this.look(3)],
      [5.6, () => this.draw(true)],
      [8.0, () => this.go()],
      [10.4, () => this.setPipe(1)],
      [13.0, () => this.go()]
    ];
  }
  tick(dt: number, t: number): void {
    if (this.t >= 0) {
      this.t += dt;
      const s = Math.floor(this.t / STAGE);
      if (s !== this.stage && s < X.stages.length) {
        this.stage = s;
        this.res?.set('info', `${X.building} ${s + 1}. ${X.stages[s]!}`);
      }
      if (this.t > STAGE * X.stages.length + 0.4) {
        this.t = -1;
        this.built = true;
        this.say(X.building.replace('지어 봐요', '지어 봤어요'));
        this.sync();
      }
    }
    const shown = this.t >= 0 ? this.stage : 9;
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    const c = (i: number): THREE.Color => (this.sel === i ? GLOW : TINT[i]!);
    const b = this.boxes;
    b.begin();
    const topY = Y0 + COLH;
    const slabAt = (y: number): void => b.put([0, y, CZ], [1.56, 0.035, 0.74], c(2));
    if (shown >= 0) slabAt(Y0 - 0.035);
    if (shown >= 1) for (const x of XS) for (const z of ZS) b.put([x, Y0 - 0.0175 + COLH / 2, z], [0.075, COLH, 0.075], c(0));
    if (shown >= 2) {
      const y = topY - 0.0175 + BEAM / 2;
      for (const z of ZS) for (const x of [-0.35, 0.35]) b.put([x, y - 0.06, z], [0.625, BEAM, 0.06], c(1));
      for (const x of XS) b.put([x, y - 0.06, CZ], [0.06, BEAM, 0.525], c(1));
      slabAt(topY + 0.0605);
    }
    if (shown >= 4) {
      b.put([0, Y0 - 0.0175 + 0.27, ZS[0]! - 0.055], [1.46, 0.54, 0.025], c(4));
      for (const k of [-1, 1]) b.put([k * 0.755, Y0 - 0.0175 + 0.27, CZ], [0.025, 0.54, 0.62], c(4));
    }
    const y = PIPE_Y[this.pipe]!;
    const clash = this.pipe >= 2 && shown >= 3;
    if (clash) b.put([PX, y, ZS[1]!], [0.13 + 0.03 * pulse, 0.135, 0.085], CLASH);
    b.end();
    this.clashTag.visible = clash;
    this.rods.begin();
    if (shown >= 3) {
      // 방 안쪽에서 올라와 앞쪽 보를 지나 밖으로 내려간다(부딪치는 곳이 앞에서 보이게)
      const p: V3[] = [[PX, Y0, CZ - 0.18], [PX, y, CZ - 0.18], [PX, y, ZS[1]! + 0.14], [PX, 0.03, ZS[1]! + 0.14]];
      this.rods.line(p, 0.028, c(3));
    }
    this.rods.end();
    this.plan.visible = this.planTag.visible = this.planOn;
  }
}

export function buildBim(f: Frame): Part {
  const lab = new BimLab(f);
  lab.mount({ dist: 2.6, h: 1.62, look: 0.3, notes: ['exp', 'simple'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
