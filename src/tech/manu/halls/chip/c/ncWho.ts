// chip-nc-who 좌표를 사람이 맞추던 때 — 같은 부품을 ① 사람이 점마다 손잡이를 돌려 맞추며 ② 테이프의 숫자대로 잇달아 깎는다. 공구가 지나간 곳만 깎인다.
// 1952년 기계의 짜임은 기록이 뚜렷하지 않아 원리만 보이는 모형이다. 시간은 체험용 숫자.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, canvasTex, ease, el, photoStand } from '../common';
import { NCWHO, X_NCWHO as X, fill } from '../data';
import { DEV, Lab, addRow, bar, flip, picks, setText, type Bar, type Flip, type Frame, type Picks } from '../kit';
import { COL, box, cylX, cylY, cylZ, paint } from '../mech';
import { Boxes } from '../props';

const N = 48;
const LEN = 1.05;
const BX = 0.35;
const BY = 0.14;
const RAW = 0.34;
/** 맞출 점 수와 한 점마다 걸리는 시간(분 · 화면 초) */
const POINTS = [4, 16];
const HAND = { min: 5, sec: 0.6 };
const TAPE = { min: [4, 10], sec: [2.2, 4.2] };

const curve = (part: number, u: number): number => (part ? 0.17 + 0.085 * Math.sin(u * 7.2 + 0.4) + 0.03 * Math.sin(u * 15) : 0.2);

class NcWhoLab extends Lab {
  private way = 0;
  private part = 1;
  private tape = false;
  /** 깎는 진행 0~1(−1 = 쉬는 중) */
  private run = -1;
  private cut = 0;
  private cutPart = 1;
  private minutes = [0, 0];
  private did = [false, false];
  private time = 0;
  private wheelTurn = 0;
  private cols: Boxes;
  private tool: THREE.Group;
  private wheel: THREE.Mesh;
  private strip: THREE.Mesh;
  private tex: THREE.CanvasTexture;
  private spin: THREE.Mesh;
  private ui: { way: Picks; part: Picks; tape: Flip; hand: Bar; tapeB: Bar; pts: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, NCWHO);
    const { c } = f;
    f.still([
      paint(box(1.7, 0.1, 0.62, BX, 0.05, 0), COL.navy),
      paint(box(1.3, 0.04, 0.42, BX, 0.12, 0), COL.steel),
      // 기둥과 가로대
      paint(box(1.7, 0.09, 0.1, BX, 0.92, -0.24), COL.teal),
      ...[-0.8, 0.8].map((x) => paint(box(0.1, 0.86, 0.1, BX + x, 0.5, -0.24), COL.teal)),
      // 테이프 읽는 곳
      paint(box(0.3, 0.3, 0.2, -0.92, 0.72, 0), COL.dark),
      paint(box(0.05, 0.57, 0.05, -0.92, 0.285, -0.05), COL.steel),
      paint(box(0.3, 0.03, 0.26, -0.92, 0.015, 0), COL.dark),
      paint(box(0.2, 0.05, 0.02, -0.92, 0.72, 0.105), COL.gold)
    ]);
    this.cols = new Boxes(f.g, N, 0xc9d2dc);
    this.tool = new THREE.Group();
    f.g.add(this.tool);
    // 공구 몸통과 아래 끝의 둥근 날(끝이 원점)
    // 뒤의 긴 판은 가로대에 붙어 오르내리는 미끄럼판(공구가 어느 높이에 있어도 가로대에 닿아 있다)
    f.solid([paint(box(0.16, 0.26, 0.2, 0, 0.36, -0.08), COL.steel), paint(box(0.1, 0.62, 0.02, 0, 0.54, -0.18), COL.dark), paint(cylY(0.05, 0.08, 0, 0.2, 0, 24), COL.dark)], 0, 0, 0, this.tool);
    this.spin = f.solid([paint(cylY(0.022, 0.16, 0, 0.1, 0, 20), COL.brass), paint(new THREE.SphereGeometry(0.022, 18, 12).translate(0, 0.022, 0), COL.brass), paint(box(0.046, 0.1, 0.008, 0, 0.07, 0), COL.dark)], 0, 0, 0, this.tool);
    // 손잡이
    this.wheel = f.solid([paint(new THREE.TorusGeometry(0.1, 0.014, 10, 32), COL.red), paint(cylX(0.009, 0.19, 0, 0, 0, 10), COL.steel), paint(cylY(0.009, 0.19, 0, 0, 0, 10), COL.steel), paint(cylZ(0.016, 0.1, 0.1, 0, 0.05, 12), COL.black)], BX + 0.6, 0.18, 0.4);
    f.still([paint(cylZ(0.016, 0.12, BX + 0.6, 0.18, 0.34, 12), COL.steel), paint(box(0.08, 0.2, 0.05, BX + 0.6, 0.1, 0.33), COL.steel)]);
    // 구멍 뚫린 테이프(앞면 무늬가 흐른다)
    this.tex = canvasTex(128, 256, (g) => {
      g.fillStyle = '#f0d98a';
      g.fillRect(0, 0, 128, 256);
      g.fillStyle = '#4a4030';
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 6; x++) {
          const on = ((y * 5 + x * 3) % 7) % 2 === 0;
          if (!on && x !== 3) continue;
          g.beginPath();
          g.arc(16 + x * 19, 16 + y * 32, x === 3 ? 4 : 7, 0, 7);
          g.fill();
        }
    });
    this.tex.wrapT = THREE.RepeatWrapping;
    this.tex.repeat.set(1, 3);
    this.strip = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.62), new THREE.MeshBasicMaterial({ map: this.tex, side: THREE.DoubleSide, toneMapped: false }));
    this.strip.position.set(-0.92, 0.72, 0.13);
    f.g.add(this.strip);
    photoStand(c, f.slot, f.top, { lx: -1.16, lz: -0.55, y: 1.4, width: 0.62 });
    const L = X.labels;
    f.label(L.tape, -0.94, 0.34, 0.16);
    f.label(L.reader, -1.26, 0.72, 0.1);
    f.tags(this.tool, [[L.tool, 0.2, 0.36, 0.05]]);
    f.label(L.block, BX - 0.28, 0.06, 0.33);
    f.label(L.wheel, BX + 0.6, 0.34, 0.42);
    DEV.report[NCWHO.id] = () => ({ way: this.way, part: this.part, tape: this.tape, run: this.run, cut: this.cut, minutes: this.minutes, did: this.did, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const way = picks(b, 'way', X.ways, 0, (i) => this.act(() => this.setWay(i)));
    const part = picks(b, 'part', X.parts, 1, (i) => this.act(() => this.setPart(i)));
    const tape = flip('tape', X.tape[0]!, X.tape[1]!, () => this.act(() => this.setTape(!this.tape)));
    addRow(b, tape.b, btn(X.go, 'go', () => this.act(() => this.go()), 'mk-btn mk-btn-primary'));
    const pts = el('p', 'chp-count');
    b.append(pts, el('p', 'chp-sec', X.time));
    this.ui = { way, part, tape, hand: bar(b, X.ways[0]!), tapeB: bar(b, X.ways[1]!), pts };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.way = this.open ? 0 : 1;
    this.part = this.open && !this.easy ? 0 : 1;
    this.tape = this.open ? this.easy : true;
    this.run = -1;
    this.cut = this.open ? 0 : 1;
    this.cutPart = 1;
    this.minutes = [0, 0];
    this.did = [false, false];
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.way.set(this.way);
    u.part.set(this.part);
    u.tape.set(this.tape);
  }
  protected busy(): boolean {
    return this.run >= 0;
  }
  private wait(): boolean {
    if (this.run < 0) return false;
    this.res?.set('info', X.busy);
    this.sync();
    return true;
  }
  private setWay(i: number): void {
    if (this.wait()) return;
    this.way = i;
    this.cut = 0;
    this.res?.set('', '');
    this.sync();
  }
  private setPart(i: number): void {
    if (this.wait()) return;
    if (i !== this.part) this.minutes = [0, 0];
    this.part = i;
    this.cut = 0;
    this.res?.set('', '');
    this.sync();
  }
  private setTape(v: boolean): void {
    if (this.wait()) return;
    this.tape = v;
    this.res?.set('', '');
    this.sync();
  }
  private go(): void {
    if (this.wait()) return;
    if (this.way === 1 && !this.tape) return void this.res?.set('bad', X.noTape);
    this.res?.set('', '');
    this.cut = 0;
    this.cutPart = this.part;
    this.minutes[this.way] = 0;
    this.run = 0;
  }
  private ended(): void {
    this.run = -1;
    const w = this.way;
    if (this.part === 0) {
      this.res?.set('info', w ? X.tapeFlat : X.handFlat);
      return;
    }
    this.did[w] = true;
    if (w === 0) {
      if (this.did[1] && this.easy) this.finish(`${X.hand} ${X.ok}`);
      else this.res?.set('bad', this.easy ? `${X.hand} ${X.leftTape}` : X.hand);
    } else if (this.easy && !this.did[0]) this.res?.set('info', `${X.tapeOk} ${X.leftHand}`);
    else this.finish(X.ok);
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.5, () => this.setPart(1)],
      [0.9, () => this.setWay(0)],
      [1.4, () => this.go()],
      [12.6, () => this.setTape(true)],
      [13.2, () => this.setWay(1)],
      [14, () => this.go()]
    ];
  }
  tick(dt: number, _t: number): void {
    this.time += dt;
    const n = POINTS[this.part]!;
    if (this.run >= 0) {
      const sec = this.way ? TAPE.sec[this.part]! : n * HAND.sec;
      this.run = Math.min(1, this.run + dt / sec);
      this.minutes[this.way] = (this.way ? TAPE.min[this.part]! : n * HAND.min) * this.run;
      if (this.way) this.cut = this.run;
      else {
        // 점마다 멈춰 손잡이를 맞춘 다음 다음 점까지 깎는다
        const q = this.run * n;
        const i = Math.floor(q);
        const r = q - i;
        this.cut = Math.min(1, (i + Math.max(0, (r - 0.6) / 0.4)) / n);
        if (r < 0.6) this.wheelTurn += dt * 7;
      }
      if (this.run >= 1) {
        this.cut = 1;
        this.ended();
      }
    }
    // 재료: 공구가 지나간 칸만 부품 모양으로 깎인다
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N;
      const h = u <= this.cut ? curve(this.cutPart, u) : RAW;
      this.cols.put(i, BX - LEN / 2 + u * LEN, BY, 0, LEN / N + 0.0005, h, 0.3, u <= this.cut ? 0xdfe6ee : 0xa9b4c2);
    }
    this.cols.show(N);
    const rest = this.run < 0;
    const u = Math.min(1, this.cut);
    const y = rest ? 0.42 : curve(this.cutPart, u);
    const tx = BX - LEN / 2 + (rest && this.cut >= 1 ? 1.05 : u) * LEN;
    this.tool.position.x = dt ? ease(this.tool.position.x, tx, dt, 14) : tx;
    this.tool.position.y = dt ? ease(this.tool.position.y, BY + y, dt, 14) : BY + y;
    if (!rest) this.spin.rotation.y += dt * 24;
    this.wheel.rotation.z = -this.wheelTurn;
    this.strip.visible = this.tape;
    if (!rest && this.way) this.tex.offset.y += dt * 0.9;
    const q = this.ui;
    if (!q) return;
    const max = POINTS[1]! * HAND.min;
    q.hand.set(this.minutes[0]! / max, this.minutes[0] ? fill(X.unit, { 수: Math.round(this.minutes[0]!) }) : '', 'rgba(224,110,70,.85)');
    q.tapeB.set(this.minutes[1]! / max, this.minutes[1] ? fill(X.unit, { 수: Math.round(this.minutes[1]!) }) : '', 'rgba(47,154,138,.85)');
    setText(q.pts, fill(X.points, { 수: Math.round(this.cut * n), 모두: n }));
  }
}

export function buildNcWho(f: Frame): Part {
  const l = new NcWhoLab(f);
  l.mount({ dist: 2.7, h: 0.9, look: 0.55, notes: X.notes, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
