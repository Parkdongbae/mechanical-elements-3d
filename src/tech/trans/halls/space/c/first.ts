// space-nuri-first 3단이 일찍 꺼지면 — 뒤판: 시간과 빠르기 그래프, 앞: 높이 700 km 에서 엔진이 꺼진 뒤의 길(orbit.ts 의 셈 그대로, 지구와 같은 비율).
// 빠르기 = 7.5 × (시간 ÷ 521)^1.35 — 빨라지는 모습은 체험용 식이고, 값 표에 있는 것은 521초·475초·초속 7.5 km 셋뿐이다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT } from '../../../../../musk/kit/text';
import { Board, type Part, btn, el, photoStand } from '../common';
import { FIRST, X_FIRST as X, fill } from '../data';
import { Asker, DEV, Lab, Todo, addRow, bar, setText, show, type Bar, type Frame } from '../kit';
import { COL, box, cylY, join, paint } from '../mech';
import { fly, lowest, placeAt, RE, type Flight } from '../orbit';
import { Dots, flame, northGlobe } from '../props';

const H = 700;
const PLAN = 521;
const EARLY = 475;
const GOAL = 7.5;
const V = (t: number): number => GOAL * (Math.max(0, t) / PLAN) ** 1.35;
/** 0.05 안쪽이면 목표에 닿은 것으로(화면에는 0.1 자리까지 보인다) */
const OK = GOAL - 0.05;
const R = 0.33;
const K = R / RE;
const EX = 0.58;
const EY = 0.6;
const EZ = 0.02;
/** 그래프 판 */
const BX = -0.5;
const BW = 1.2;
const BH = 0.94;
const PW = 768;
const PH = 602;
const RISE = 4.2;
const RATE = 980;
const PER = 150;

class FirstLab extends Lab {
  private board: Board;
  private ship: THREE.Group;
  private fire: THREE.Mesh;
  private dots: Dots;
  private endMark: THREE.Mesh;
  private cut = EARLY;
  /** −1 서 있음 · 그 밖 = 발사 뒤 초(보이는 시간) */
  private t = -1;
  private path: Flight | null = null;
  private goal: Flight;
  private along = 0;
  private lines: number[] = [];
  private shown = 0;
  private got = [false, false];
  private asked = false;
  private over = false;
  private idle = 0;
  private ui: { cut: { set(v: number): void }; star: HTMLElement; speed: Bar; todo: Todo; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, FIRST, X);
    const { c } = f;
    this.board = new Board(PW, PH, BW, BH, (g, w, h) => this.paintBoard(g, w, h));
    this.board.mesh.position.set(BX, 0.72, -0.24);
    f.g.add(this.board.mesh);
    f.solid(join([paint(box(BW + 0.06, BH + 0.06, 0.03, BX, 0.72, -0.262), COL.dark), ...[-1, 1].map((s) => paint(box(0.035, 0.24, 0.035, BX + s * 0.45, 0.12, -0.262), COL.steel)), paint(cylY(0.17, 0.03, EX, 0.015, EZ - 0.08, 32), COL.dark), paint(cylY(0.022, EY - R + 0.04, EX, (EY - R + 0.04) / 2, EZ - 0.08, 16), COL.steel)]));
    const e = northGlobe(c, R, 56);
    e.root.position.set(EX, EY, EZ);
    e.spin.rotation.y = 0.6;
    f.g.add(e.root);
    this.goal = fly(GOAL, false, H);
    // 작은 3단 로켓(앞 = +y)
    this.ship = new THREE.Group();
    this.ship.add(new THREE.Mesh(join([paint(cylY(0.013, 0.05, 0, 0.0, 0, 16), COL.white), paint(new THREE.ConeGeometry(0.013, 0.026, 16).translate(0, 0.038, 0), COL.blue)]), c.M.vc));
    this.fire = flame(c, this.ship, 0.01, 0.05);
    this.fire.position.y = -0.025;
    f.g.add(this.ship);
    this.dots = new Dots(f.g, PER * 2, 0.0045, 0xffffff);
    this.endMark = f.solid(paint(new THREE.SphereGeometry(0.012, 16, 10), COL.gold), EX, EY + (RE + H) * K, EZ + 0.02);
    f.label(X.labels.end, EX + 0.02, EY + (RE + H) * K + 0.1, EZ + 0.02);
    this.goalTag = f.tag(f.g, X.labels.goal, EX, EY - (RE + H) * K - 0.09, EZ + 0.05);
    DEV.report[FIRST.id] = () => ({ cut: this.cut, v: V(this.cut), 가장낮은곳: Math.round(lowest(H, V(this.cut))), t: this.t, end: this.path?.end, got: this.got, ship: this.ship.position.toArray(), result: this.res?.kind() });
    DEV.report[`${FIRST.id}:dry`] = () => [400, 475, 500, 512, 514, 517, 519, 521].map((t) => ({ 초: t, v: Math.round(V(t) * 1000) / 1000, 낮은곳: Math.round(lowest(H, V(t))), 끝: fly(V(t), false, H).end }));
  }
  private goalTag: THREE.Mesh;

  /** 그래프: 가로 0~560초, 세로 0~8 km/s */
  private paintBoard(g: CanvasRenderingContext2D, w: number, h: number): void {
    const L = X.labels;
    const x = (t: number): number => 70 + (t / 560) * (w - 100);
    const y = (v: number): number => h - 66 - (v / 8.4) * (h - 150);
    g.fillStyle = '#fbfaff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2b3060';
    g.font = `900 34px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(L.graph, 26, 36);
    g.strokeStyle = '#8a90b4';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x(0), y(8.2));
    g.lineTo(x(0), y(0));
    g.lineTo(x(556), y(0));
    g.stroke();
    // 목표 줄
    g.strokeStyle = '#2f9a5c';
    g.lineWidth = 4;
    g.setLineDash([14, 9]);
    g.beginPath();
    g.moveTo(x(0), y(GOAL));
    g.lineTo(x(550), y(GOAL));
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#23784a';
    g.font = `800 28px ${FONT}`;
    g.fillText(L.target, x(0) + 14, y(GOAL) - 22);
    // 때 표시: 475 는 쉬움·보통 모두, 521 은 쉬움(별)에서만
    g.textAlign = 'center';
    const tick = (t: number, s: string, col: string, dx: number): void => {
      g.strokeStyle = col;
      g.lineWidth = 2.5;
      g.setLineDash([6, 7]);
      g.beginPath();
      g.moveTo(x(t), y(0));
      g.lineTo(x(t), y(V(t)));
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = col;
      g.fillText(s, x(t) + dx, y(0) + 26);
    };
    tick(EARLY, L.early, '#c0502c', -10);
    if (this.easy || this.over) tick(PLAN, L.plan, '#23784a', 14);
    g.fillStyle = '#5a608a';
    g.fillText('0', x(0), y(0) + 26);
    g.textAlign = 'right';
    g.fillText(L.time, w - 14, y(0) - 20);
    // 지난 선들과 지금 선
    const curve = (to: number, col: string, wide: number): void => {
      if (to <= 0) return;
      g.strokeStyle = col;
      g.lineWidth = wide;
      g.lineJoin = 'round';
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const t = (to * i) / 60;
        if (i) g.lineTo(x(t), y(V(t)));
        else g.moveTo(x(t), y(V(t)));
      }
      g.stroke();
      g.fillStyle = col;
      g.beginPath();
      g.arc(x(to), y(V(to)), wide * 1.6, 0, 7);
      g.fill();
    };
    for (const q of this.lines) curve(q, 'rgba(122,106,224,.35)', 5);
    curve(this.shown, '#e0702a', 8);
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const cut = p.slider({ label: X.cut, min: 400, max: PLAN, value: EARLY, ends: X.ends as [string, string], format: (v) => fill(X.fmt, { 수: v }), onInput: (v) => this.act(() => this.aim(v), true) });
    cut.input.dataset.k = 'cut';
    const star = el('p', 'spc-tip', X.star);
    b.appendChild(star);
    addRow(b, btn(X.go, 'go', () => this.act(() => this.go(), true), 'mk-btn mk-btn-primary'), btn(X.real, 'real', () => this.act(() => this.real(), true)));
    const speed = bar(b, X.bar, [0.93, 0.95], 'rgba(47,154,92,.95)');
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { cut, star, speed, todo, ask };
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.cut.set(this.cut);
    show(u.star, this.easy);
    setText(u.star, X.star);
    this.got.forEach((v, i) => u.todo.set(i, v));
  }
  protected reset(): void {
    this.cut = this.open ? 440 : EARLY;
    this.t = -1;
    this.landed = false;
    this.path = null;
    this.lines = [];
    this.shown = 0;
    this.got = [false, false];
    this.asked = false;
    this.over = false;
    this.ui?.ask.show(null);
    this.sync();
    this.board.redraw();
  }
  protected closed(): void {
    this.ui = null;
  }
  private get flying(): boolean {
    return this.t >= 0 && !this.landed;
  }
  private landed = false;
  private say(kind: 'info' | 'bad' | '', text: string): void {
    if (!this.done) this.res?.set(kind, text);
  }
  private aim(v: number): void {
    if (this.flying) this.say('info', X.busy);
    else this.cut = v >= 519 ? PLAN : v; // 519·520초는 화면에 똑같이 7.5 로 보이므로 521초에 붙인다
    this.sync();
  }
  private real(): void {
    if (this.flying) return this.say('info', X.busy);
    this.cut = EARLY;
    this.sync();
    this.say('info', X.cutNow);
  }
  private go(): void {
    if (this.flying) return this.say('info', X.busy);
    this.say('', '');
    this.launch();
  }
  private launch(): void {
    if (this.shown > 0) {
      this.lines.unshift(this.shown);
      this.lines.length = Math.min(2, this.lines.length);
    }
    this.t = 0;
    this.shown = 0;
    this.along = 0;
    this.landed = false;
    this.path = fly(V(this.cut), false, H);
  }
  private end(): void {
    this.landed = true;
    if (!this.open) return;
    const v = V(this.cut);
    const txt = { 수: v.toFixed(1) };
    if (this.cut === EARLY) this.got[0] = true;
    if (v >= OK) this.got[1] = true;
    this.sync();
    const both = this.got[0]! && this.got[1]!;
    const now = v >= OK ? X.ok : this.path?.end === 'ground' ? fill(X.short, txt) : fill(X.almost, txt);
    if (this.done) return;
    if (!both) return this.say(v >= OK ? 'info' : 'bad', now);
    if (this.easy) this.finish(X.okAll);
    else {
      this.say('info', now);
      if (!this.asked) {
        this.asked = true;
        this.ui?.ask.show(X.ask);
      }
    }
  }
  private answer(i: number): void {
    const good = X.ask.ok.includes(i);
    this.ui?.ask.show(X.ask, good ? [i] : [], good ? -1 : i);
    if (good) {
      this.over = true;
      this.board.redraw();
      this.finish(`${X.ask.why[i]!} ${X.okAll}`);
    } else this.res?.set('bad', X.ask.why[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    const at = (v: number) => (): void => {
      this.cut = v;
      this.sync();
      this.res?.set('', '');
      this.launch();
    };
    const out: [number, () => void][] = [[0.5, at(EARLY)], [9.5, at(PLAN)]];
    if (!this.easy) out.push([22, () => this.answer(0)]);
    return out;
  }
  tick(dt: number, time: number): void {
    if (!this.open) {
      this.idle += dt;
      if (this.t < 0 || (this.landed && this.idle > 3)) {
        this.cut = this.cut === EARLY && this.t >= 0 ? PLAN : EARLY;
        if (this.cut === EARLY) this.lines = [];
        this.launch();
        this.idle = 0;
      } else if (!this.landed) this.idle = 0;
    }
    const rise = (RISE * this.cut) / PLAN;
    if (this.t >= 0) {
      this.t += dt;
      const s = Math.min(this.cut, (this.t / RISE) * PLAN);
      if (Math.abs(s - this.shown) > 5 || (s === this.cut && this.shown !== s)) {
        this.shown = s;
        this.board.redraw();
      }
      if (this.t > rise && this.path) {
        this.along += dt * RATE;
        if (this.along >= this.path.time) {
          if (!this.landed) this.end();
          if (this.path && this.path.end !== 'ground') this.along %= this.path.time;
          else this.along = this.path.time;
        }
      }
    }
    // 로켓 자리: 빨라지는 동안에는 엔진이 꺼질 자리로 다가간다(오르는 길은 단순하게), 꺼진 뒤에는 셈한 길
    const up = this.t >= 0 && this.t <= rise;
    const top = (RE + H) * K;
    let x = 0;
    let y = top;
    let head = Math.PI / 2;
    if (this.t < 0 || up) {
      const q = this.t < 0 ? 0 : this.t / rise;
      const w = -0.62 * (1 - q) ** 1.4; // 땅에서 떠나는 자리(오른쪽)에서 맨 위로
      const r = (RE + H * Math.min(1, 1.25 * q - 0.25 * q * q)) * K;
      x = -Math.sin(w) * r;
      y = Math.cos(w) * r;
      head = w + (Math.PI / 2) * Math.min(1, q * 1.5);
    } else if (this.path) {
      const a = placeAt(this.path, this.along);
      const b = placeAt(this.path, Math.min(this.path.time, this.along + 8));
      x = a[0] * K;
      y = a[1] * K;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      head = dx || dy ? Math.atan2(-dx, dy) : this.ship.rotation.z;
    }
    this.ship.position.set(EX + x, EY + y, EZ + 0.02);
    this.ship.rotation.z = head;
    this.fire.visible = up;
    this.fire.scale.y = 0.85 + 0.2 * Math.sin(time * 41);
    let n = 0;
    for (let i = 0; i < PER; i += 2) {
      const [px, py] = placeAt(this.goal, (i / PER) * this.goal.time);
      this.dots.put(n++, EX + px * K, EY + py * K, EZ, 0.8, 0x35b06a);
    }
    if (this.path && this.t > rise)
      for (let i = 0; i < PER; i++) {
        const t = (i / (PER - 1)) * this.path.time;
        if (!this.landed && t > this.along) break;
        const [px, py] = placeAt(this.path, t);
        this.dots.put(n++, EX + px * K, EY + py * K, EZ + 0.012, 1, 0xffb03a);
      }
    this.dots.show(n);
    this.endMark.visible = true;
    this.goalTag.visible = true;
    const now = this.t < 0 ? 0 : V(Math.min(this.cut, (this.t / RISE) * PLAN));
    this.ui?.speed.set(now / 8, fill(X.kms, { 수: now.toFixed(1) }), now >= OK ? 'rgba(60,170,100,.85)' : 'rgba(224,138,60,.8)');
  }
}

export function buildFirst(f: Frame): Part {
  const l = new FirstLab(f);
  l.mount({ dist: 2.4, h: 0.6, look: 0.66, lookX: -0.06, notes: X.notes, bubbleY: 2.5 });
  photoStand(f.c, f.slot, 0, { lx: 1.75, lz: -0.75, y: 1.5, width: 0.75, index: 0 });
  photoStand(f.c, f.slot, 0, { lx: -1.95, lz: -0.75, y: 1.4, width: 1.1, index: 1 });
  return { update: (dt, t) => l.update(dt, t) };
}
