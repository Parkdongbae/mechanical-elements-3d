// wood-geojung-build 거중기 줄 걸기 — 위 가로대 고리에서 시작한 줄을 아래 안쪽 → 위 안쪽 → 아래 바깥쪽 → 위 바깥쪽 도르래로 걸어 양쪽 감는 틀까지 보낸다.
// 왼쪽과 오른쪽을 함께 건다. 다 걸고 감는 틀을 돌리면 여덟 가닥이 함께 줄어들며 돌이 오른다.

import * as THREE from 'three';
import { btn, ease, type Part } from '../common';
import { GBUILD, fill } from '../data';
import { DEV, Lab, bar, blinkOnly, picks, type Bar, type Frame, type Picks, type Step } from '../kit';
import { X_GBUILD as X } from '../labs';
import { COL, box, join, paint } from '../mech';
import { LIFT, LY0, Rig, frameG, winchG } from './crane';

const WINCH = 4;
const TIE = 5;

class ThreadLab extends Lab {
  /** 다음에 지날 곳(0~4), 5 = 다 걸었다 */
  private next = 0;
  private lifting = false;
  private h = 0;
  private rig: Rig;
  private tags: THREE.Mesh[];
  private ui: { stops: Picks; lift: HTMLButtonElement; bar: Bar } | null = null;

  constructor(f: Frame) {
    super(f, GBUILD, X);
    f.still(join([paint(box(2.84, 0.03, 1.2, 0, 0.015, 0), COL.soil), ...[...frameG(), ...winchG()].map((g) => g.translate(0, 0.03, 0))]));
    const root = new THREE.Group();
    root.position.y = 0.03;
    f.g.add(root);
    this.rig = new Rig(f.c, root, true);
    const L = X.labels;
    f.label(L.top, 0, 1.53, 0.06);
    f.label(L.leg, -0.82, 1.12, 0.1);
    f.label(L.winch, 1.13, 0.66, 0.12);
    this.tags = [f.tags(f.g, [[L.low, 0, 0, 0.12]]), f.tags(f.g, [[L.stone, 0, 0, 0.19]])];
    DEV.report[GBUILD.id] = () => ({ next: this.next, lifting: this.lifting, h: this.h, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement): void {
    const stops = picks(b, 'stop', X.stops, -1, (i) => this.act(() => this.go(i)), X.head);
    stops.buttons.forEach((q) => (q.style.flex = '1 1 45%'));
    const lift = btn(X.lift, 'lift', () => this.act(() => this.wind()), 'mk-btn mk-btn-primary');
    b.appendChild(lift);
    this.ui = { stops, lift, bar: bar(b, X.bar) };
  }
  protected reset(): void {
    this.next = this.open ? 0 : 5;
    this.lifting = false;
    this.h = 0;
  }
  protected closed(): void {
    this.ui = null;
  }
  private go(i: number): void {
    const n = this.next;
    if (i < n && i !== TIE) return void this.res?.set('info', X.been);
    if (n > WINCH) return void this.res?.set('info', X.tell[WINCH]!);
    if (i === TIE) return void this.res?.set('bad', X.tie);
    if (i === n) {
      this.next++;
      return void this.res?.set('info', X.tell[i]!);
    }
    if (i === WINCH) return void this.res?.set('bad', X.early);
    this.res?.set('bad', (i - n) % 2 ? X.same : X.far);
  }
  private wind(): void {
    if (this.next <= WINCH) return void this.res?.set('bad', X.noLift);
    this.lifting = true;
    this.res?.set('info', X.done);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.stops.buttons.forEach((q, i) => {
      q.className = i < this.next && i !== TIE ? 'good' : '';
      q.setAttribute('aria-pressed', String(i < this.next && i !== TIE));
    });
    const hint = this.easy && !this.showing && !this.done && !this.lifting;
    blinkOnly([...u.stops.buttons, u.lift], !hint ? null : this.next > WINCH ? u.lift : u.stops.buttons[this.next]);
    const n = Math.min(4, this.next) * 2;
    u.bar.set(n / 8, fill(X.barFmt, { 수: n }), 'rgba(63,181,108,.7)');
  }
  protected demoSteps(): Step[] {
    const s: Step[] = [0, 1, 2, 3, 4].map((i): Step => [0.8 + i * 2.6, () => this.go(i)]);
    s.push([14.2, () => this.wind()], [18.6, () => undefined]);
    return s;
  }
  tick(dt: number, t: number): void {
    if (!this.open) this.h = LIFT * (0.5 - 0.5 * Math.cos(t * 0.4));
    else if (this.lifting) {
      this.h = Math.min(LIFT, this.h + dt * 0.13);
      if (this.h >= LIFT) {
        this.lifting = false;
        this.finish(X.ok);
        this.sync();
      }
    } else if (!this.done && !this.showing) this.h = ease(this.h, 0, dt, 6);
    this.rig.draw({ sides: 2, n: 4, pass: Math.min(4, this.next), to: this.next > WINCH, lift: [this.h, this.h] });
    this.tags[0]!.position.y = LY0 + this.h - 0.135;
    this.tags[1]!.position.y = LY0 + this.h - 0.32;
  }
}

export function buildThread(f: Frame): Part {
  const lab = new ThreadLab(f);
  lab.mount({ dist: 2.75, h: 0.95, look: 0.76, side: -1.0, narrowSide: 1.0, notes: [...X.notes, '초록색 줄이 돌을 받치는 줄이에요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
