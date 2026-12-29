// space-orbit-throw 궤도란 무엇일까요 — 북극 위에서 본 지구와, 높이 200 km 에서 던진 공의 길. 길은 orbit.ts 의 셈 그대로이고 지구와 같은 비율로 그린다.
// 옆으로 던지기 = 왼쪽(지구가 도는 쪽). 공에 늘 지구 가운데 쪽 중력 화살표가 붙는다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Arrow3, Board, type Part, btn, clamp, photoStand, rng } from '../common';
import { THROW, X_THROW as X, fill } from '../data';
import { Asker, DEV, Lab, addRow, picks, setText, show, type Frame, type Picks } from '../kit';
import { COL, box, cylY, cylZ, join, paint } from '../mech';
import { circular, fly, groundRange, H0, lowest, placeAt, RE, type Flight } from '../orbit';
import { Dots, northGlobe } from '../props';

const R = 0.4;
const K = R / RE;
const CY = 0.76;
const CZ = -0.08;
const PER = 110;
const KEEP = 4;
const HUES = [0xffd23a, 0x7fd3ff, 0xff9ad0, 0x9df0b0];
/** 한 바퀴(약 5,300초)를 5.5초로 */
const RATE = 960;

class ThrowLab extends Lab {
  private spin: THREE.Group;
  private ball: THREE.Mesh;
  private pull: Arrow3;
  private dots: Dots;
  private mark: THREE.Mesh;
  private dir = 0;
  private v = 3;
  private cur: Flight | null = null;
  private time = 0;
  private rate = RATE;
  /** 지난 길(가장 최근 것이 앞) */
  private past: Flight[] = [];
  private asked = false;
  private orbiting = false;
  private hue = 0;
  private idle = 0;
  private demoV = [3, 6, 7.8];
  private ui: { dir: Picks; sp: { set(v: number): void }; star: HTMLElement; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, THROW, X);
    const { c } = f;
    // 별이 보이는 뒤판(점으로 그린 길이 잘 보이게 어둡게)
    const back = new Board(1024, 860, 2.4, 2.02, (g, w, h) => {
      const q = rng(29);
      g.fillStyle = '#1a2148';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 230; i++) {
        g.fillStyle = `rgba(255,255,255,${0.25 + q() * 0.5})`;
        g.beginPath();
        g.arc(q() * w, q() * h, 0.7 + q() * 1.4, 0, 7);
        g.fill();
      }
    });
    back.mesh.position.set(0, 1.02, -0.6);
    f.g.add(back.mesh);
    f.solid(paint(box(2.46, 2.08, 0.03, 0, 1.04, -0.62), COL.dark));
    const e = northGlobe(c, R);
    this.spin = e.spin;
    e.root.position.set(0, CY, CZ);
    f.g.add(e.root);
    // 지구를 받치는 대: 뒤에서 받친다
    f.solid(join([paint(cylY(0.2, 0.03, 0, 0.015, CZ - 0.1, 36), COL.dark), paint(cylY(0.025, CY - R + 0.02, 0, (CY - R + 0.02) / 2, CZ - 0.1, 18), COL.steel), paint(cylZ(0.05, 0.02, 0, CY - R + 0.02, CZ - 0.1, 18), COL.steel)]));
    // 던지는 곳: 아주 높은 산(있을 수 없는 높이)
    f.solid(paint(new THREE.ConeGeometry(0.022, H0 * K + 0.012, 18).translate(0, CY + R + (H0 * K) / 2 - 0.006, CZ), 0x8a7a5a));
    this.ball = f.solid(paint(new THREE.SphereGeometry(0.017, 18, 12), COL.red));
    // 화살표는 지구 가운데 쪽으로 뻗어 지구 속에 묻히므로 지구보다 나중에, 가려지지 않게 그린다
    this.pull = new Arrow3(
      c.P.get('space:pull', () => new THREE.MeshBasicMaterial({ color: 0xff8a3c, depthTest: false, depthWrite: false, transparent: true, toneMapped: false })),
      0.0075
    );
    this.pull.group.traverse((o) => (o.renderOrder = 6));
    f.g.add(this.pull.group);
    this.dots = new Dots(f.g, PER * KEEP, 0.0058, 0xffffff);
    this.mark = f.solid(join([paint(cylZ(0.004, 0.07, 0, 0, 0, 8), COL.white), paint(new THREE.SphereGeometry(0.012, 14, 10).translate(0, 0, 0.035), COL.gold)]));
    f.label(X.labels.from, 0.36, CY + R + 0.07, CZ + 0.02);
    f.label(X.labels.north, 0, 0.09, CZ + 0.32);
    DEV.report[THROW.id] = () => ({
      셈: { '7.8 둥근 길': circular(H0), '7.7 가장 낮은 곳': lowest(H0, 7.7), '7.8 가장 낮은 곳': lowest(H0, 7.8) },
      v: this.v, dir: this.dir, 나는중: !!this.cur, end: this.cur?.end ?? this.past[0]?.end, 거리: this.past[0] ? groundRange(this.past[0]) : 0, ball: this.ball.position.toArray(), result: this.res?.kind()
    });
    this.dry = [1, 3, 5, 7, 7.7, 7.8, 8.5].map((v) => {
      const q = fly(v);
      return { v, end: q.end, 거리: Math.round(groundRange(q)), 시간: q.time, 높이: Math.round(q.top) };
    });
    DEV.report[`${THROW.id}:dry`] = () => ({ 옆: this.dry, 위: [3, 5, 8.5].map((v) => fly(v, true).top) });
  }
  private dry: unknown;

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const dir = picks(b, 'dir', X.dir, 0, (i) => this.set(() => (this.dir = i)));
    const sp = p.slider({ label: X.speed, min: 1, max: 8.5, step: 0.1, value: 3, ends: X.ends as [string, string], format: (v) => fill(X.fmt, { 수: v.toFixed(1) }), onInput: (v) => this.set(() => (this.v = v)) });
    sp.input.dataset.k = 'speed';
    const star = p.text(X.star, 'mk-exp-note');
    addRow(b, btn(X.go, 'go', () => this.act(() => this.go(), true), 'mk-btn mk-btn-primary'), btn(X.clear, 'clear', () => this.act(() => this.wipe(), true)));
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { dir, sp, star, ask };
  }
  private set(f: () => void): void {
    this.act(() => {
      if (this.cur && !this.orbiting) this.res?.set('info', X.busy);
      else f();
      this.sync();
    }, true);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.dir.set(this.dir);
    u.sp.set(this.v);
    show(u.star, this.easy);
    setText(u.star.querySelector('p'), X.star);
  }
  protected reset(): void {
    this.dir = 0;
    this.v = 3;
    this.cur = null;
    this.past = [];
    this.asked = false;
    this.orbiting = false;
    this.hue = 0;
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private wipe(): void {
    if (this.cur && !this.orbiting) {
      this.res?.set('info', X.busy);
      return;
    }
    this.past = [];
    this.cur = null;
    this.orbiting = false;
    if (!this.asked || this.done) this.res?.set('', '');
  }
  private go(): void {
    if (this.cur && !this.orbiting) {
      this.res?.set('info', X.busy);
      return;
    }
    this.res?.set('', '');
    this.launch(this.v, this.dir === 1);
  }
  private launch(v: number, up: boolean): void {
    if (this.cur) this.keep(this.cur);
    this.orbiting = false;
    this.cur = fly(v, up);
    this.hue++;
    this.time = 0;
    // 짧은 길은 천천히, 긴 길은 한 바퀴 5.5초쯤으로
    this.rate = this.cur.end === 'orbit' ? RATE : clamp(this.cur.time / 1.6, 150, RATE);
  }
  private keep(q: Flight): void {
    this.past.unshift(q);
    this.past.length = Math.min(this.past.length, KEEP - 1);
  }
  private landed(): void {
    const q = this.cur!;
    if (q.end === 'orbit') {
      this.orbiting = true;
      const long = lowest(H0, this.v) >= H0 - 1 && this.v > circular(H0) + 0.05 ? ` ${X.long}` : '';
      if (this.done) this.res?.set('ok', `${X.ok}${long}`);
      else if (this.easy) this.finish(`${X.ok}${long}`);
      else {
        this.res?.set('info', `${X.ok}${long}`);
        if (!this.asked) {
          this.asked = true;
          this.ui?.ask.show(X.ask);
        }
      }
      return;
    }
    this.keep(q);
    this.cur = null;
    if (q.end === 'back') this.res?.set('bad', fill(X.back, { 수: round(q.top) }));
    else {
      const d = groundRange(q);
      this.res?.set('bad', fill(d > 9000 ? X.near : X.hit, { 수: round(d) }));
    }
  }
  private answer(i: number): void {
    const good = X.ask.ok.includes(i);
    this.ui?.ask.show(X.ask, good ? [i] : [], good ? -1 : i);
    if (good) this.finish(X.ask.why[i]!);
    else this.res?.set('bad', X.ask.why[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    const at = (v: number) => (): void => {
      this.v = v;
      this.sync();
      this.res?.set('', '');
      this.launch(v, false);
    };
    const out: [number, () => void][] = [[0.4, at(3)], [3.4, at(5)], [6.4, at(7)], [10.4, at(7.8)]];
    if (!this.easy) out.push([18, () => this.answer(1)]);
    return out;
  }
  private put(q: V, o: THREE.Object3D, z = 0): void {
    o.position.set(q[0] * K, CY + q[1] * K, CZ + z);
  }
  tick(dt: number): void {
    if (!this.open) {
      // 진열: 3 → 6 → 7.8 로 차례로 던진다
      this.idle += dt;
      if (!this.cur || (this.orbiting && this.idle > 14)) {
        if (this.idle > 1.2) {
          if (this.past.length >= 2 || this.orbiting) {
            this.past = [];
            this.cur = null;
            this.orbiting = false;
          }
          this.launch(this.demoV[this.past.length] ?? 7.8, false);
          this.idle = 0;
        }
      }
    }
    // 지구 자전은 셈에서 뺐으므로 지구 그림도 돌리지 않는다
    this.spin.rotation.y = 0.6;
    const c = this.cur;
    if (c) {
      this.time += dt * this.rate;
      if (this.time >= c.time) {
        if (!this.orbiting) {
          if (this.open) this.landed();
          else if (c.end === 'orbit') this.orbiting = true;
          else {
            this.keep(c);
            this.cur = null;
            this.idle = 0;
          }
        }
        if (this.orbiting) this.time %= c.time;
      }
    }
    const pos: V = this.cur ? placeAt(this.cur, this.time) : this.past[0] && this.open && this.past[0].end === 'ground' ? this.past[0].pts[this.past[0].pts.length - 1]! : [0, RE + H0];
    this.put(pos, this.ball);
    // 중력 화살표: 공에서 지구 가운데 쪽으로
    const r = Math.hypot(pos[0], pos[1]);
    const w = this.ball.position;
    const L = 0.13;
    this.pull.set(new THREE.Vector3(w.x, w.y, w.z + 0.05), new THREE.Vector3(w.x - (pos[0] / r) * L, w.y - (pos[1] / r) * L, w.z + 0.05));
    this.pull.group.visible = !!this.cur;
    // 닿은 자리
    const last = this.past[0];
    const hit = !this.cur && last?.end === 'ground' ? last.pts[last.pts.length - 1]! : null;
    this.mark.visible = !!hit;
    if (hit) this.put(hit, this.mark, 0.0);
    // 길 점: 지금 길은 지난 데까지, 지난 길은 모두
    let n = 0;
    const trace = (q: Flight, till: number, hue: number): void => {
      for (let i = 0; i < PER; i++) {
        const t = (i / (PER - 1)) * q.time;
        if (t > till) break;
        const [x, y] = placeAt(q, t);
        this.dots.put(n++, x * K, CY + y * K, CZ + 0.004, 1, HUES[hue % HUES.length]!);
      }
    };
    if (this.cur) trace(this.cur, this.orbiting ? Infinity : this.time, this.hue);
    this.past.forEach((q, i) => trace(q, Infinity, this.hue - i - (this.cur ? 1 : 0) + HUES.length * 2));
    this.dots.show(n);
  }
}
type V = [number, number];
/** 화면에 쓸 어림수: 100 km 단위(1,000 km 를 넘으면 쉼표) */
const round = (v: number): string => (Math.round(v / 100) * 100).toLocaleString('ko-KR');

export function buildThrow(f: Frame): Part {
  const l = new ThrowLab(f);
  l.mount({ dist: 2.6, h: 0.95, look: 0.88, lookX: 0, notes: X.notes, bubbleY: 2.6 });
  photoStand(f.c, f.slot, 0, { lx: 2.15, lz: -0.75, y: 1.5, width: 1.25, index: 0 });
  return { update: (dt, t) => l.update(dt, t) };
}
