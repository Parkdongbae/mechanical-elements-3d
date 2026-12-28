// chip-feedback 감지기와 되먹임 — 컨베이어 위 상자를 목표 자리에 세우고 옆으로 민다.
// 시퀀스 제어는 정해 둔 시간만 움직이고 끝나 밀리면 그대로 어긋난다. 피드백 제어는 센서로 잰 자리를 목표와 견주어 차이가 없어질 때까지 컨베이어를 움직인다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp, el, lerp } from '../common';
import { FEED, X_FEED as X } from '../data';
import { DEV, Lab, addRow, bar, flip, picks, setText, show, type Bar, type Flip, type Frame, type Picks } from '../kit';
import { COL, box, cylY, cylZ, paint } from '../mech';
import { Boxes } from '../props';

const START = -0.62;
const BELT = 0.36;
const BW = 0.18;
const V = 0.34;
const PUSH = 0.2;
const PARK = 0.86;
const at = (k: number): number => lerp(-0.12, 0.46, k / 10);
type Stage = 'ready' | 'move' | 'push' | 'fix' | 'stopped' | 'lost';

class FeedLab extends Lab {
  private kind = 0;
  private goal = 6;
  private sensor = false;
  private stage: Stage = 'ready';
  private x = START;
  private left = 0;
  private pk = 0;
  private from = 0;
  private did = [false, false];
  private belt = 0;
  private time = 0;
  private wait = 0;
  private box: THREE.Mesh;
  private paddle: THREE.Mesh;
  private goalMark: THREE.Mesh;
  private wheel: THREE.Mesh;
  private marks: Boxes;
  private beam: Boxes;
  private ui: { kind: Picks; goal: { set(v: number): void }; sensor: Flip; ring: HTMLElement; ringHead: HTMLElement; spans: HTMLElement[]; err: Bar } | null = null;

  constructor(f: Frame) {
    super(f, FEED);
    f.still([
      // 컨베이어: 옆판 · 다리 · 끝 굴림통
      paint(box(1.7, 0.08, 0.02, 0, BELT - 0.05, 0.19), COL.navy),
      paint(box(1.7, 0.08, 0.02, 0, BELT - 0.05, -0.19), COL.navy),
      paint(box(1.62, 0.02, 0.36, 0, BELT - 0.011, 0), COL.dark),
      paint(box(1.62, 0.02, 0.36, 0, BELT - 0.089, 0), COL.dark),
      ...[-0.81, 0.81].map((x) => paint(cylZ(0.049, 0.36, x, BELT - 0.05, 0, 24), COL.dark)),
      ...[-0.7, 0.7].flatMap((x) => [-0.17, 0.17].map((z) => paint(box(0.05, BELT - 0.09, 0.05, x, (BELT - 0.09) / 2, z), COL.steel))),
      // 미는 판이 매달린 가로대
      paint(box(1.6, 0.05, 0.05, 0.35, 0.92, 0), COL.steel),
      ...[-0.45, 1.13].map((x) => paint(box(0.05, 0.92, 0.05, x, 0.46, -0.27), COL.steel)),
      ...[-0.45, 1.13].map((x) => paint(box(0.05, 0.05, 0.3, x, 0.92, -0.13), COL.steel)),
      // 센서(왼쪽 끝에서 상자까지 거리를 잰다)와 받침
      paint(box(0.1, 0.1, 0.12, -0.98, BELT + 0.1, 0), COL.gold),
      paint(cylY(0.018, BELT + 0.05, -0.98, (BELT + 0.05) / 2, 0, 12), COL.steel),
      paint(box(0.14, 0.02, 0.14, -0.98, 0.01, 0), COL.dark),
      // 제어 장치
      paint(box(0.3, 0.42, 0.22, -1.38, 0.21, 0), COL.dark),
      paint(box(0.2, 0.12, 0.01, -1.38, 0.3, 0.115), 0x9fc4ff),
      // 모터
      paint(cylZ(0.075, 0.14, 0.81, BELT - 0.05, 0.28, 28), COL.teal)
    ]);
    this.wheel = f.solid([paint(cylZ(0.045, 0.03, 0, 0, 0, 24), COL.steel), paint(box(0.07, 0.014, 0.034, 0, 0, 0), COL.red)], 0.81, BELT - 0.05, 0.365);
    this.marks = new Boxes(f.g, 9, 0x8e9bab, { basic: true });
    this.beam = new Boxes(f.g, 1, 0xffb040, { opacity: 0.7, basic: true });
    this.box = f.solid([paint(box(BW, 0.18, 0.2, 0, 0.09, 0), COL.orange), paint(box(BW + 0.002, 0.182, 0.03, 0, 0.09, 0), COL.cream)], START, BELT, 0);
    this.paddle = f.solid([paint(box(0.02, 0.26, 0.2, 0, BELT + 0.17, 0), COL.red), paint(cylY(0.014, 0.32, 0, 0.75, 0, 12), COL.steel), paint(box(0.1, 0.07, 0.07, 0, 0.92, 0), COL.red)], PARK, 0, 0);
    // 목표 자리: 앞 옆판의 세모와 뒤 막대
    this.goalMark = f.solid([paint(new THREE.ConeGeometry(0.045, 0.08, 3).rotateX(0).translate(0, BELT - 0.13, 0.215), COL.green), paint(box(BW + 0.02, 0.012, 0.012, 0, BELT + 0.004, 0.17), COL.green)]);
    const L = X.labels;
    f.tags(this.goalMark, [[L.goal, 0, BELT - 0.22, 0.24]]);
    f.label(L.sensor, -0.98, BELT + 0.24, 0.06);
    f.label(L.brain, -1.38, 0.5, 0.12);
    f.label(L.motor, 0.95, 0.12, 0.36);
    f.label(L.belt, -0.55, 0.18, 0.22);
    f.label(L.push, 0.88, 1.04, 0.04);
    DEV.report[FEED.id] = () => ({ kind: this.kind, goal: this.goal, sensor: this.sensor, stage: this.stage, x: this.x, target: at(this.goal), did: this.did, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const kind = picks(b, 'kind', X.kinds, 0, (i) => this.act(() => this.setKind(i)));
    const goal = p.slider({ label: X.target, min: 0, max: 10, step: 1, value: 6, ends: X.ends, format: () => '', onInput: (v) => this.act(() => this.setGoal(v)) });
    goal.input.dataset.k = 'goal';
    b.appendChild(goal.el);
    const sensor = flip('sensor', X.sensor[0]!, X.sensor[1]!, () => this.act(() => this.setSensor(!this.sensor)));
    addRow(b, sensor.b, btn(X.go, 'go', () => this.act(() => this.go()), 'mk-btn mk-btn-primary'), btn(X.push, 'push', () => this.act(() => this.push())));
    const ringHead = el('p', 'chp-sec');
    const ring = el('div', 'chp-plan');
    const spans = X.ring.map((t, i) => {
      if (i) ring.append('→');
      const s = el('span', '', t);
      ring.appendChild(s);
      return s;
    });
    ring.append(X.ringBack); // 고리가 닫혀 있음을 보인다
    b.append(ringHead, ring);
    this.ui = { kind, goal, sensor, ring, ringHead, spans, err: bar(b, X.err) };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.kind = this.open ? 0 : 1;
    this.goal = 6;
    this.sensor = !this.open || this.easy;
    this.did = [false, false];
    this.home();
    this.sync();
  }
  /** 상자를 컨베이어 처음 자리로 */
  private home(): void {
    this.stage = 'ready';
    this.x = START;
    this.pk = 0;
    this.wait = 0;
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.kind.set(this.kind);
    u.goal.set(this.goal);
    u.sensor.set(this.sensor);
    show(u.sensor.b, !this.easy);
    setText(u.ringHead, this.kind ? X.ringTell : X.seqTell);
    show(u.ring, this.kind === 1);
  }
  protected busy(): boolean {
    return this.stage === 'move' || this.stage === 'push' || this.stage === 'fix';
  }
  private hold(): boolean {
    if (!this.busy()) return false;
    this.res?.set('info', X.busy);
    this.sync();
    return true;
  }
  private setKind(i: number): void {
    if (this.hold()) return;
    this.kind = i;
    this.home();
    this.res?.set('', '');
    this.sync();
  }
  private setGoal(v: number): void {
    if (this.hold()) return;
    this.goal = v;
    this.home();
    this.res?.set('', '');
    this.sync();
  }
  private setSensor(v: boolean): void {
    if (this.hold()) return;
    this.sensor = v;
    this.res?.set('', '');
    // 어긋난 채 멈춘 상자: 센서를 켜면 바로 재어 고친다
    if (v && this.kind === 1 && this.stage === 'lost') {
      this.stage = 'fix';
      this.res?.set('info', X.pushed);
    }
    this.sync();
  }
  private go(): void {
    if (this.hold()) return;
    if (this.kind === 1 && !this.sensor) return void this.res?.set('bad', X.noSense);
    this.home();
    this.res?.set('', '');
    this.stage = 'move';
    this.left = (at(this.goal) - START) / V; // 시퀀스 제어가 정해 둔 시간
  }
  private push(): void {
    if (this.hold()) return;
    if (this.stage === 'ready') return void this.res?.set('info', X.notYet);
    if (this.stage === 'lost') return void this.res?.set('bad', this.kind ? X.noSense : X.seqLost);
    this.stage = 'push';
    this.pk = 0;
    this.from = this.x;
    this.res?.set('', '');
  }
  private pushed(): void {
    if (this.kind === 0) {
      this.stage = 'lost';
      this.did[0] = true;
      if (this.easy && this.did[1]) this.finish(`${X.seqLost} ${X.ok}`);
      else this.res?.set('bad', this.easy ? `${X.seqLost} ${X.leftFb}` : X.seqLost);
    } else if (!this.sensor) {
      this.stage = 'lost';
      this.res?.set('bad', X.noSense);
    } else {
      this.stage = 'fix';
      this.res?.set('info', X.pushed);
    }
  }
  private fixed(): void {
    this.stage = 'stopped';
    this.did[1] = true;
    if (this.easy && !this.did[0]) this.res?.set('info', `${X.ok} ${X.leftSeq}`);
    else this.finish(X.ok);
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [
      [0.6, () => this.go()],
      [5.2, () => this.push()],
      [9.2, () => this.setKind(1)]
    ];
    if (!this.sensor) s.push([10, () => this.setSensor(true)]);
    s.push([10.8, () => this.go()], [16, () => this.push()]);
    return s;
  }
  tick(dt: number, _t: number): void {
    this.time += dt;
    const goal = at(this.goal);
    let v = 0;
    if (this.stage === 'move' && this.kind === 0) {
      const d = Math.min(dt, this.left);
      this.left -= dt;
      v = dt ? (V * d) / dt : 0;
      if (this.left <= 0) {
        this.stage = 'stopped';
        this.res?.set('info', X.seqStop);
      }
    } else if (this.stage === 'move' || this.stage === 'fix') {
      const e = goal - this.x;
      v = clamp(e * 2.6, -V * 0.8, V);
      if (Math.abs(e) < 0.004) {
        if (this.stage === 'fix') this.fixed();
        else {
          this.stage = 'stopped';
          this.res?.set('info', X.fbStop);
        }
      }
    }
    this.x += v * dt;
    this.belt += v * dt;
    // 미는 판: 상자에 닿아 밀고 되돌아간다
    let px = PARK;
    if (this.stage === 'push') {
      const touch = this.from + BW / 2 + 0.01;
      const was = this.pk;
      this.pk += dt;
      const end = touch - PUSH;
      if (this.pk < 0.5) px = lerp(PARK, touch, this.pk / 0.5);
      else if (this.pk < 1.1) {
        px = lerp(touch, end, (this.pk - 0.5) / 0.6);
        this.x = px - BW / 2 - 0.01;
      } else px = lerp(end, PARK, Math.min(1, (this.pk - 1.1) / 0.6));
      if (was < 1.1 && this.pk >= 1.1) this.x = this.from - PUSH;
      if (this.pk >= 1.7) this.pushed();
    }
    // 닫혀 있을 때는 스스로 되풀이해 보인다
    if (!this.open) {
      this.wait += dt;
      if (this.stage === 'ready') this.stage = 'move';
      else if (this.stage === 'stopped' && this.wait > 4) {
        this.wait = 0;
        this.stage = 'push';
        this.pk = 0;
        this.from = this.x;
      }
    }
    this.paddle.position.x = px;
    this.box.position.x = this.x;
    this.goalMark.position.x = goal;
    this.wheel.rotation.z = -this.belt / 0.05;
    for (let i = 0; i < 9; i++) this.marks.put(i, -0.79 + ((((this.belt + i * 0.176) % 1.584) + 1.584) % 1.584), BELT, 0, 0.012, 0.0015, 0.34);
    this.marks.show(9);
    const sees = this.kind === 1 && this.sensor;
    const a = -0.93;
    const e = this.x - BW / 2;
    this.beam.put(0, (a + e) / 2, BELT + 0.1, 0, e - a, sees ? 0.008 : 0, 0.008);
    this.beam.show(1);
    const u = this.ui;
    if (!u) return;
    const run = this.kind === 1 && (this.stage === 'move' || this.stage === 'fix');
    const now = run ? Math.floor(this.time * 3) % 4 : -1;
    u.spans.forEach((s, i) => s.classList.toggle('on', i === now));
    const off = Math.abs(goal - this.x);
    u.err.set(off / 1.1, off < 0.01 ? '없어요' : off < 0.1 ? '조금' : '커요', off < 0.01 ? 'rgba(80,180,110,.85)' : 'rgba(224,110,70,.85)');
  }
}

export function buildFeedback(f: Frame): Part {
  const l = new FeedLab(f);
  l.mount({ dist: 2.6, h: 0.95, look: 0.5, lookX: -0.18, notes: X.notes, wide: 1.2 });
  return { update: (dt, t) => l.update(dt, t) };
}
