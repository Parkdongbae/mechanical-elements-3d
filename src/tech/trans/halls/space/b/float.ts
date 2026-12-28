// space-float 정거장에서 떠 있는 까닭 — 왼쪽: 저울 위에 공을 얹은 상자(우주선)를 붙잡았다가 놓거나 옆으로 던진다. 오른쪽: 작은 지구와 지금 상자가 있는 곳.
// 저울 눈금 = 상자가 공을 떠받치는 힘 ÷ 공의 무게 = (중력 − 상자가 아래로 빨라지는 정도) ÷ 중력. 함께 떨어질 때 0, 받아 멈출 때는 1 보다 크다.
// 중력 화살표는 언제나 그대로다(궤도에서는 지구 가운데 쪽으로 방향만 돈다).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Arrow3, Board, type Part, btn, ease, rng } from '../common';
import { FLOAT, X_FLOAT as X } from '../data';
import { Asker, DEV, Lab, Todo, addRow, bar, follow, setText, show, type Bar, type Frame } from '../kit';
import { COL, ball, box, cylY, join, paint, TAU } from '../mech';
import { clear, northGlobe } from '../props';

/** 낙하 틀 가운데 x, 상자 바닥의 높은 자리·받기 시작하는 자리·멈춘 자리 */
const TX = -0.5;
const Y0 = 1.27;
const Y1 = 0.52;
const Y2 = 0.07;
/** 느리게 보여 주는 중력(m/s²)과 받아 멈출 때의 느려짐 */
const GR = 0.7;
const BRAKE = (GR * (Y0 - Y1)) / (Y1 - Y2);
/** 상자 크기, 저울 윗면, 공 반지름 */
const BW = 0.44;
const BH = 0.42;
const SCALE_Y = 0.09;
const BR = 0.06;
/** 작은 지구 */
const EX = 0.74;
const EY = 0.66;
const ER = 0.27;
const EO = 0.37;
const LAP = 8;

type State = keyof typeof X.state;

class FloatLab extends Lab {
  private crate = new THREE.Group();
  private ball: THREE.Mesh;
  private needle: THREE.Mesh;
  private rails: THREE.Mesh;
  private pad: THREE.Mesh;
  private back: Board;
  private arrow: Arrow3;
  private little: Arrow3;
  private mark: THREE.Mesh;
  private here: THREE.Mesh;
  private stateTags: Record<'ball' | 'box', THREE.Mesh>;
  private state: State = 'hold';
  private y = Y0;
  private v = 0;
  private t = 0;
  private lift = 0;
  private reading = 1;
  private arrows = true;
  private got = [false, false, false];
  private asked = false;
  private idle = 0;
  private starry = false;
  private ui: { arrow: HTMLButtonElement; say: HTMLElement; scale: Bar; todo: Todo; box: HTMLElement; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, FLOAT, X);
    const { c } = f;
    this.back = new Board(384, 672, 1.06, 1.85, (g, w, h) => {
      const q = rng(9);
      if (this.starry) {
        g.fillStyle = '#141a3a';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 130; i++) {
          g.fillStyle = `rgba(255,255,255,${0.35 + q() * 0.6})`;
          g.beginPath();
          g.arc(q() * w, q() * h, 0.8 + q() * 1.7, 0, 7);
          g.fill();
        }
        return;
      }
      g.fillStyle = '#dfe9f4';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#b9cbe0';
      for (let i = 1; i < 12; i++) g.fillRect(0, (i * h) / 12, w, 3);
    });
    this.back.mesh.position.set(TX, 0.95, -0.38);
    f.g.add(this.back.mesh);
    f.solid(join([paint(box(1.14, 1.91, 0.03, TX, 0.955, -0.402), COL.dark), paint(cylY(0.17, 0.03, EX, 0.015, -0.12, 32), COL.dark), paint(cylY(0.022, EY - ER + 0.04, EX, (EY - ER + 0.04) / 2, -0.12, 16), COL.steel)]));
    this.rails = f.solid(join([...[-1, 1].map((s) => paint(box(0.03, 1.84, 0.03, TX + s * (BW / 2 + 0.05), 0.92, -0.06), COL.steel)), paint(box(BW + 0.2, 0.05, 0.08, TX, 1.83, -0.06), COL.navy)]));
    this.pad = f.solid(join([paint(box(BW + 0.02, 0.03, 0.3, 0, -0.015, 0), COL.orange), paint(box(0.1, 0.012, 0.1, 0, -0.036, 0), COL.dark)]));
    // 상자: 테·바닥·저울(눈금판)·앞이 트인 투명 옆면
    const e: THREE.BufferGeometry[] = [paint(box(BW, 0.025, 0.34, 0, 0.0125, 0), COL.navy), paint(box(BW, 0.025, 0.34, 0, BH - 0.0125, 0), COL.navy), paint(box(BW - 0.02, BH - 0.04, 0.012, 0, BH / 2, -0.164), 0x8fa6c8)];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) e.push(paint(box(0.022, BH, 0.022, sx * (BW / 2 - 0.011), BH / 2, sz * 0.159), COL.navy));
    // 저울: 받침·접시·앞 눈금판(0 이 왼쪽, 3 이 오른쪽)
    e.push(paint(box(0.2, 0.05, 0.18, 0, 0.05, 0), COL.steel), paint(cylY(0.1, 0.014, 0, SCALE_Y - 0.007, 0, 30), COL.white));
    e.push(paint(new THREE.CylinderGeometry(0.075, 0.075, 0.01, 30, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, 0.02, 0.182), COL.white));
    for (let i = 0; i <= 3; i++) e.push(paint(box(0.005, i % 3 ? 0.013 : 0.02, 0.004, 0, 0.062, 0).rotateZ(Math.PI / 2 - 0.2 - (i * (Math.PI - 0.4)) / 3).translate(0, 0.02, 0.189), i === 0 ? COL.red : COL.dark));
    this.crate.add(new THREE.Mesh(join(e), c.M.vc));
    const pane = new THREE.Mesh(join([-1, 1].map((s) => paint(box(0.006, BH - 0.05, 0.3, s * (BW / 2 - 0.006), BH / 2, 0), 0xffffff))), clear(c));
    this.crate.add(pane);
    this.needle = new THREE.Mesh(paint(box(0.007, 0.062, 0.004, 0, 0.031, 0), COL.red), c.M.vc);
    this.needle.position.set(0, 0.02, 0.193);
    this.ball = new THREE.Mesh(join([paint(ball(BR, 0, 0, 0, 26), COL.gold), ...[-1, 1].map((s) => paint(ball(0.0085, s * 0.021, 0.014, BR * 0.92, 10), COL.black)), paint(box(0.03, 0.005, 0.005, 0, -0.014, BR * 0.965), COL.black)]), c.M.vc);
    this.crate.add(this.needle, this.ball);
    f.g.add(this.crate);
    this.arrow = new Arrow3(c.M.push, 0.011);
    this.little = new Arrow3(c.M.push, 0.007);
    f.g.add(this.arrow.group, this.little.group);
    const eg = northGlobe(c, ER, 48);
    eg.root.position.set(EX, EY, -0.1);
    eg.spin.rotation.y = 0.6;
    f.g.add(eg.root);
    // 도는 길(가는 고리)과 상자 표시
    f.solid(paint(new THREE.TorusGeometry(EO, 0.0035, 8, 72), COL.violet), EX, EY, -0.1);
    this.mark = f.solid(paint(box(0.05, 0.05, 0.05), COL.gold));
    this.here = f.tag(f.g, X.labels.here, 0, 0, 0);
    this.stateTags = { ball: f.tag(f.g, X.labels.ball, 0, 0, 0), box: f.tag(f.g, X.labels.box, 0, 0, 0) };
    f.label(X.labels.earth, EX, 0.12, 0.05);
    DEV.report[FLOAT.id] = () => ({ state: this.state, 눈금: this.reading, 화살표: this.arrow.group.visible, 공뜬높이: this.lift, 상자: this.crate.position.toArray(), got: this.got, 멈출때눈금: 1 + BRAKE / GR, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const boxE = document.createElement('div');
    b.appendChild(boxE);
    const todo = new Todo(boxE, X.todo);
    addRow(b, btn(X.hold, 'hold', () => this.act(() => this.hold(), true)), btn(X.drop, 'drop', () => this.act(() => this.drop(), true), 'mk-btn mk-btn-primary'));
    addRow(b, btn(X.throw, 'throw', () => this.act(() => this.toss(), true)));
    const arrow = btn(X.g[0]!, 'arrow', () => this.act(() => this.turnArrow(), true));
    addRow(b, arrow);
    const say = document.createElement('p');
    say.className = 'spc-count';
    b.appendChild(say);
    const scale = bar(b, X.scale);
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { arrow, say, scale, todo, box: boxE, ask };
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    setText(u.arrow, this.arrows ? X.g[0]! : X.g[1]!);
    this.got.forEach((v, i) => u.todo.set(i, v));
    show(u.box, this.easy);
  }
  protected reset(): void {
    this.go('hold');
    // 쉬움에서는 숨겨 두고 스스로 켜 보게 한다(진열·보통에서는 보인다)
    this.arrows = !this.open || !this.easy;
    this.got = [false, false, false];
    this.asked = false;
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private go(s: State): void {
    this.state = s;
    this.t = 0;
    if (s === 'hold' || s === 'orbit') {
      this.y = Y0;
      this.v = 0;
    }
    if (s === 'hold') this.lift = 0;
    const starry = s === 'orbit';
    if (starry !== this.starry) {
      this.starry = starry;
      this.back.redraw();
    }
  }
  private get moving(): boolean {
    return this.state === 'fall' || this.state === 'stop';
  }
  private say(kind: 'info' | 'bad', text: string): void {
    // 끝낸 뒤에는 끝낸 글을 지우지 않는다
    if (!this.done) this.res?.set(kind, text);
  }
  private hold(): void {
    if (this.moving) return this.say('info', X.busy);
    if (this.state === 'hold') return this.say('info', X.already);
    this.go('hold');
    this.say('info', X.held);
  }
  private drop(): void {
    if (this.moving) return this.say('info', X.busy);
    if (this.state !== 'hold') return this.say('bad', X.needHold);
    this.go('fall');
    this.say('info', '');
  }
  private toss(): void {
    if (this.moving) return this.say('info', X.busy);
    if (this.state !== 'hold') return this.say('bad', X.needHold);
    this.go('orbit');
    this.say('info', '');
  }
  private turnArrow(): void {
    this.arrows = !this.arrows;
    this.sync();
    if (this.arrows && this.easy && !this.got[1] && this.state !== 'fall' && this.state !== 'orbit') this.say('info', X.arrowLate);
  }
  /** 해낸 일 하나(처음일 때만 알린다). 다 했으면 끝낸다 */
  private mark1(i: number, text: string): void {
    const fresh = !this.got[i];
    this.got[i] = true;
    this.sync();
    const all = this.easy ? this.got.every(Boolean) : this.got[0]! && this.got[2]!;
    if (!all) return this.say('info', text);
    if (this.done) return;
    if (this.easy) this.finish(`${text} ${X.ok}`);
    else {
      this.say('info', text);
      if (fresh && !this.asked) {
        this.asked = true;
        this.ui?.ask.show(X.ask);
      }
    }
  }
  private answer(i: number): void {
    const good = X.ask.ok.includes(i);
    this.ui?.ask.show(X.ask, good ? [i] : [], good ? -1 : i);
    if (good) this.finish(X.ask.why[i]!);
    else this.res?.set('bad', X.ask.why[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [
      [0.4, () => ((this.arrows = true), this.sync())],
      [1.4, () => this.drop()],
      [6.2, () => this.hold()],
      [7.8, () => this.toss()]
    ];
    if (!this.easy) out.push([15, () => this.answer(1)]);
    return out;
  }
  tick(dt: number): void {
    this.t += dt;
    if (!this.open) {
      // 진열: 붙잡기 → 놓기 → 멈춤을 되풀이
      this.idle += dt;
      if (this.state === 'hold' && this.t > 2) this.go('fall');
      else if (this.state === 'rest' && this.t > 2) this.go('hold');
    }
    if (this.state === 'fall') {
      this.v += GR * dt;
      this.y -= this.v * dt;
      if (this.open && this.arrows && this.t > 0.4 && !this.got[1]) this.mark1(1, X.arrow);
      if (this.y <= Y1) {
        this.state = 'stop';
        this.t = 0;
        if (this.open) this.mark1(0, X.fell);
      }
    } else if (this.state === 'stop') {
      this.v = Math.max(0, this.v - BRAKE * dt);
      this.y -= this.v * dt;
      if (this.v <= 0 || this.y <= Y2) {
        this.y = Y2;
        this.v = 0;
        this.state = 'rest';
        this.t = 0;
      }
    } else if (this.state === 'orbit' && this.open) {
      if (this.arrows && this.t > 0.8 && !this.got[1]) this.mark1(1, X.arrow);
      if (this.t > 2.6 && this.t - dt <= 2.6) this.mark1(2, X.orbit);
    }
    const free = this.state === 'fall' || this.state === 'orbit';
    // 떠 있는 공은 상자 안에서 천천히 떠다닌다(저울이 밀던 만큼만 살짝 오른다)
    this.lift = free ? Math.min(0.1, this.lift + 0.045 * dt) : Math.max(0, this.lift - (0.5 + this.lift * 3) * dt);
    const want = free ? 0 : this.state === 'stop' ? 1 + BRAKE / GR : 1;
    this.reading = ease(this.reading, want, dt, 14);
    if (free && this.reading < 0.01) this.reading = 0;
    this.crate.position.set(TX, this.y, 0);
    this.ball.position.set(this.state === 'orbit' ? 0.05 * Math.sin(this.t * 0.7) : 0, SCALE_Y + BR + this.lift, 0.03);
    this.ball.rotation.z = this.state === 'orbit' ? 0.35 * Math.sin(this.t * 0.5) : this.ball.rotation.z * (1 - Math.min(1, dt * 6));
    this.needle.rotation.z = Math.PI / 2 - 0.2 - (this.reading * (Math.PI - 0.4)) / 3;
    this.rails.visible = this.state !== 'orbit';
    this.pad.visible = this.state !== 'orbit';
    this.pad.position.set(TX, Math.min(this.state === 'hold' ? Y0 : Y1, this.y), 0);
    if (this.state === 'fall') this.pad.position.y = Y1;
    // 중력 화살표: 궤도에서는 지구 가운데 쪽으로(왼쪽으로 돌아가므로 화살표도 돈다)
    const a = this.state === 'orbit' ? ((this.t - 0.3) / LAP) * TAU : 0;
    const th = Math.max(0, a);
    const dx = Math.sin(th);
    const dy = -Math.cos(th);
    const w = new THREE.Vector3(TX + this.ball.position.x, this.y + this.ball.position.y, 0.2);
    this.arrow.set(w, w.clone().add(new THREE.Vector3(dx * 0.24, dy * 0.24, 0)));
    this.arrow.group.visible = this.arrows;
    const orb = this.state === 'orbit';
    this.mark.visible = orb;
    this.here.visible = orb;
    this.mark.position.set(EX - Math.sin(th) * EO, EY + Math.cos(th) * EO, -0.1);
    const m = this.mark.position;
    this.little.set(new THREE.Vector3(m.x, m.y, -0.05), new THREE.Vector3(m.x + dx * 0.13, m.y + dy * 0.13, -0.05));
    this.little.group.visible = orb && this.arrows;
    this.here.position.set(EX, EY + EO + 0.12, -0.02);
    follow(this.stateTags.box, this.f.g, this.crate, 0, BH + 0.12, 0.1);
    this.stateTags.ball.position.set(TX + this.ball.position.x, this.y + this.ball.position.y + BR + 0.045, 0.22);
    const u = this.ui;
    if (u) {
      setText(u.say, X.state[this.state]);
      u.scale.set(this.reading / 3, this.reading.toFixed(1), this.reading < 0.05 ? 'rgba(90,170,230,.8)' : undefined);
    }
  }
}

export function buildFloat(f: Frame): Part {
  const l = new FloatLab(f);
  l.mount({ dist: 2.65, h: 0.7, look: 0.86, lookX: 0.04, notes: X.notes, bubbleY: 2.7 });
  return { update: (dt, t) => l.update(dt, t) };
}
