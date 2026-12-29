// wood-gudeul-game 구들의 불길과 연기 길 — 고래의 기울기·부넘기·바람막이·개자리를 맞추고 불을 지핀다.
// 연기가 굴뚝 밖까지 이어지고, 방바닥이 아랫목부터 데워진 뒤 방 안 공기가 따뜻해진다. 빠진 것이 있으면 그것만 말한다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, clamp01, ease, type Part } from '../common';
import { GAME } from '../data';
import { DEV, Lab, Todo, addRow, bar, blinkOnly, setText, show, slide, type Bar, type Frame, type Slide, type Step } from '../kit';
import { X_GAME as X } from '../labs';
import { Beads, COL, ball, join, paint } from '../mech';
import { FLOOR, Gudeul } from './gudeul';

const WARM = new THREE.Color(0xf6b27a);
type Fault = '' | 'slopeBad' | 'slopeFlat' | 'noBu' | 'noWind' | 'noPit';

class FireLab extends Lab {
  private m: Gudeul;
  private slope = 2;
  private has = [false, false, false];
  /** 불을 지핀 뒤 흐른 시간(−1 = 불 없음) */
  private burn = -1;
  private told = false;
  private reach = 0;
  private air = 0;
  private rise: Beads;
  private ui: { todo: Todo; slope: Slide; parts: HTMLButtonElement[]; fire: HTMLButtonElement; floor: Bar; air: Bar } | null = null;

  constructor(f: Frame) {
    super(f, GAME, X);
    this.m = new Gudeul(f, [0, 1, 2, 3, 4]);
    // 바닥에 앉은 사람
    f.still(join([paint(new THREE.CapsuleGeometry(0.07, 0.12, 4, 12).translate(0.45, FLOOR + 0.19, -0.15), COL.person), paint(ball(0.058, 0.45, FLOOR + 0.39, -0.15), COL.skin), paint(new THREE.CapsuleGeometry(0.045, 0.2, 4, 10).rotateZ(Math.PI / 2).translate(0.45, FLOOR + 0.046, -0.07), COL.dark)]));
    this.rise = new Beads(40, f.c.M.mist, [0, 0.9, 0], 1.4, 0.026);
    f.g.add(this.rise.mesh);
    const L = X.labels;
    f.tags(f.g, [[L.fire, -1.2, 0.51, 0.46], [L.chim, 1.2, 1.14, 0.5], [L.warm, -0.7, 0.62, 0.3]]);
    DEV.report[GAME.id] = () => ({ slope: this.slope, has: this.has, burn: this.burn, reach: this.reach, floor: this.floorHeat(), air: this.air, fault: this.fault(), done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const todo = new Todo(b, X.todo);
    const slope = slide(p, 'slope', { label: X.slope, min: 0, max: 4, value: 2, format: (v) => X.slopeText[v]!, ends: X.slopeEnds, onInput: (v) => this.act(() => this.change(() => (this.slope = v))) });
    const parts = X.parts.map((_, i) => btn('', `part${i}`, () => this.act(() => this.change(() => (this.has[i] = !this.has[i])))));
    addRow(b, ...parts);
    const fire = btn(X.fire, 'fire', () => this.act(() => this.light()), 'mk-btn mk-btn-primary');
    b.appendChild(fire);
    this.ui = { todo, slope, parts, fire, floor: bar(b, X.floor), air: bar(b, X.air) };
  }
  protected reset(): void {
    this.slope = 2;
    this.has = [false, false, false];
    this.out();
    this.reach = 0;
    this.air = 0;
    this.m.heat.fill(0);
    // 창이 닫혀 있을 때는 다 놓은 모습으로 진열한다
    if (!this.open) {
      this.slope = 3;
      this.has = [true, true, true];
      this.burn = 60;
      this.told = true;
      this.reach = 1;
      this.m.heat.fill(0.85);
    }
  }
  protected closed(): void {
    this.ui = null;
  }
  private out(): void {
    this.burn = -1;
    this.told = false;
  }
  /** 구들을 고친다. 불을 지핀 뒤였으면 불을 끈다 */
  private change(f: () => void): void {
    const lit = this.burn >= 0;
    f();
    this.out();
    this.res?.set('info', lit ? X.out : X.fixed);
  }
  /** 가장 먼저 눈에 띄는 흠 하나 */
  private fault(): Fault {
    if (this.slope < 2) return 'slopeBad';
    if (this.slope === 2) return 'slopeFlat';
    const i = this.has.indexOf(false);
    return i < 0 ? '' : (['noBu', 'noWind', 'noPit'] as const)[i]!;
  }
  private light(): void {
    if (this.burn >= 0 && !this.told) return void this.res?.set('info', X.busy);
    this.burn = 0;
    this.told = false;
    this.reach = 0;
    this.res?.set('info', this.fault() ? X.runBad : X.run);
  }
  private floorHeat(): number {
    return this.m.heat.reduce((a, b) => a + b, 0) / this.m.heat.length;
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.slope.set(this.slope);
    u.parts.forEach((q, i) => {
      const [on, off] = i === 2 ? X.dig : X.put;
      setText(q, `${X.parts[i]!} ${this.has[i] ? off! : on!}`);
      q.setAttribute('aria-pressed', String(this.has[i]));
      q.style.background = this.has[i] ? 'rgba(60,160,90,.3)' : '';
    });
    show(u.todo.root, this.easy);
    const did = [this.slope > 2, ...this.has, this.burn >= 0];
    u.todo.set(did);
    const next = this.easy && !this.showing && !this.done ? did.indexOf(false) : -1;
    blinkOnly([u.slope.el, ...u.parts, u.fire], next < 0 ? null : [u.slope.el, ...u.parts, u.fire][next]);
  }
  protected demoSteps(): Step[] {
    const put = (i: number) => (): void => this.change(() => (this.has[i] = true));
    return [
      [0.6, () => this.light()],
      [5.6, () => this.change(() => (this.slope = 3))],
      [7.2, put(0)],
      [8.6, put(1)],
      [10.0, put(2)],
      [11.6, () => this.light()],
      // 다 데워질 때까지 시범을 이어 둔다(마지막 걸음은 아무 일도 하지 않는다)
      [28.0, () => undefined]
    ];
  }
  tick(dt: number, t: number): void {
    const { m } = this;
    m.slope = this.slope;
    [m.hasBu, m.hasWind, m.hasPit] = this.has as [boolean, boolean, boolean];
    m.place();
    const lit = this.burn >= 0;
    const f = this.fault();
    const back = f === 'slopeBad' || f === 'slopeFlat';
    if (lit) {
      this.burn += dt;
      this.reach = Math.min(1, this.reach + dt / 3);
    } else this.reach = ease(this.reach, 0, dt, 3);
    // 방바닥: 불기운이 지나간 칸부터 데워진다. 흠이 있으면 덜 데워진다
    const top = !lit ? 0 : back ? 0 : f === 'noBu' ? 0.35 : f === 'noWind' ? 0.45 : f === 'noPit' ? 0.7 : 0.95;
    m.heat.forEach((h, i) => {
      const u = i / m.heat.length;
      const come = this.reach > 0.2 + u * 0.45;
      const to = f === 'noBu' ? top * (i % 4 < 2 ? 1.4 : 0.3) : top * (1 - 0.18 * u);
      m.heat[i] = ease(h, come ? to : 0, dt, lit ? 0.42 : 0.8);
    });
    this.air = ease(this.air, lit && this.floorHeat() > 0.45 ? 1 : 0, dt, lit ? 0.4 : 0.8);
    if (lit && !this.told) {
      if (f && this.burn > 3.6) {
        this.told = true;
        this.res?.set('bad', X[f]);
        this.sync();
      } else if (!f && this.floorHeat() > 0.7 && this.air > 0.72) {
        this.told = true;
        this.finish(X.ok);
        this.sync();
      }
    }
    m.smoke(t, lit ? this.reach : 0, back);
    m.flame.visible = lit;
    m.flame.scale.setScalar((back && lit ? 0.7 : 1) * (1 + 0.08 * Math.sin(t * 9)));
    m.tint();
    // 바닥에서 올라오는 따뜻한 기운
    this.rise.begin();
    if (this.air > 0.08)
      for (let i = 0; i < 26; i++) {
        const u = (t * 0.16 + i * 0.137) % 1;
        this.rise.put([-0.85 + ((i * 0.618) % 1) * 1.8, FLOOR + 0.04 + u * 0.5, -0.32 + ((i * 0.37) % 1) * 0.55], WARM, this.air * (1 - u) * 1.2);
      }
    this.rise.end();
    const word = (v: number): string => X.floorText[v > 0.7 ? 2 : v > 0.12 ? 1 : 0]!;
    const fl = this.floorHeat();
    this.ui?.floor.set(clamp01(fl / 0.88), word(fl), 'rgba(230,120,50,.8)');
    this.ui?.air.set(this.air, word(this.air), 'rgba(236,170,110,.8)');
  }
}

export function buildFire(f: Frame): Part {
  const lab = new FireLab(f);
  lab.mount({ dist: 3.3, h: 1.1, look: 0.62, side: -1.2, notes: ['불길·연기·열의 빠르기와 색은 이해를 돕는 그림이에요', 'faster', 'simple', '고래의 기울기는 실제보다 크게 그렸어요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
