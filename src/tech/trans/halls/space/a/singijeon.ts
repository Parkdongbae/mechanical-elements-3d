// space-singijeon 신기전을 뜯어 봐요 — 뒤: 대신기전 전체 모습(막대 5.2 m 를 0.44 배로), 가운데: 약통 단면(실제 길이), 앞: 날아간 거리 자, 오른쪽: 화차에 얹는 틀(100개 구멍, 7층).
// 앞 = −x(왼쪽). 약통은 막대의 앞쪽 끝에, 작은 날개는 뒤쪽 끝에 붙는다. 가스는 약통 뒤의 구멍에서 +x 로 나간다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp01, el, lerp, photoStand, smooth } from '../common';
import { SINGI, X_SINGI as X, fill } from '../data';
import { Asker, DEV, Lab, Todo, addRow, picks, setText, type Frame, type Picks } from '../kit';
import { COL, box, cylX, cylZ, join, paint, rodG } from '../mech';
import { Dots, flame } from '../props';

/** 전체 모습의 배율과 자리 */
const K = 0.44;
const LEN = 5.2 * K;
const NOSE = -1.42;
const FULL_Y = 1.02;
const FULL_Z = -0.5;
/** 약통 단면(실제 길이 68 cm, 안지름 6 cm, 구멍 3.7 cm) */
const TL = 0.68;
const RI = 0.031;
const RO = 0.047;
const RH = 0.0185;
const TX = -1.0;
const TY = 0.42;
const TZ = -0.1;
/** 거리 자: 1,000 m = 2.3 m. 던진 곳 x 는 오른쪽 끝(왼쪽으로 날아간다) */
const RX = 0.72;
const RL = 2.05;
const RZ = 0.6;
const RANGE = [1150, 150, 100];
/** 화차 틀: 실제 길이 1.1 m·높이 40 cm 를 0.62 배로 */
const FX = 1.2;
const FY = 0.42;
const FZ = -0.12;
const PITCH = 0.0425;
/** 크기(대·중·소)마다의 막대 길이 비 — 5.2 m · 1.4 m · 1.0 m */
const SIZE = [1, 1.4 / 5.2, 1.0 / 5.2];

class SingiLab extends Lab {
  private full = new THREE.Group();
  private stickM: THREE.Mesh;
  private stickS: THREE.Mesh;
  private plug: THREE.Mesh;
  private powder: THREE.Mesh;
  private gas: Dots;
  private spark: THREE.Mesh;
  private mini: THREE.Mesh;
  private trail: Dots;
  private tubes: THREE.InstancedMesh;
  private size = 0;
  private hole = 0;
  private stick = 0;
  private layers = 0;
  private flown = false;
  private asked = false;
  private t = -1;
  private idle = 0;
  private ui: { size: Picks; hole: Picks; stick: Picks; todo: Todo; row: HTMLButtonElement[]; count: HTMLElement; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, SINGI, X);
    const { c } = f;
    // 받침대 둘과 전체 모습
    const post: THREE.BufferGeometry[] = [];
    for (const x of [NOSE + 0.75, NOSE + 1.75]) {
      post.push(paint(cylZ(0.05, 0.03, x, 0.015, FULL_Z), COL.dark), paint(rodG([x, 0, FULL_Z], [x, FULL_Y - 0.035, FULL_Z], 0.011), COL.dark), paint(box(0.05, 0.016, 0.06, x, FULL_Y - 0.03, FULL_Z), COL.dark));
    }
    for (const x of [TX + 0.12, TX + TL - 0.12]) post.push(paint(box(0.05, TY - RO, 0.07, x, (TY - RO) / 2, TZ - 0.02), COL.dark));
    post.push(paint(box(RL + 0.2, 0.012, 0.12, RX - RL / 2, 0.006, RZ), COL.navy));
    for (const m of [100, 150, 1000]) post.push(paint(box(0.008, 0.016, 0.12, RX - (m / 1000) * RL * 0.94, 0.012, RZ), COL.gold));
    f.solid(join(post));
    const R = 0.0135; // 막대 굵기(보이게 조금 굵게)
    // 막대는 뒤로 길게: 앞 끝 0, 뒤 끝 +LEN
    this.stickM = new THREE.Mesh(join([paint(cylX(R, LEN, LEN / 2, 0, 0, 14), COL.bamboo), ...Array.from({ length: 11 }, (_, i) => paint(cylX(R * 1.18, 0.008, 0.2 + i * 0.19, 0, 0, 14), 0x9c8544))]), c.M.vc);
    const tl = TL * K;
    const tr = RO * K;
    const tube = [paint(cylX(tr, tl, 0.05 + tl / 2, R + tr, 0, 24), COL.paper), paint(new THREE.ConeGeometry(tr, 0.05, 24).rotateZ(Math.PI / 2).translate(0.025, R + tr, 0), COL.woodDark)];
    for (const k of [0.15, 0.5, 0.85]) tube.push(paint(cylX(tr * 1.08, 0.014, 0.05 + tl * k, R + tr, 0, 24), COL.red));
    this.full.add(this.stickM, new THREE.Mesh(join(tube), c.M.vc));
    const fins = new THREE.Mesh(join([0, 1, 2].map((i) => paint(new THREE.BoxGeometry(0.14, 0.055, 0.004).translate(LEN - 0.09, 0.04, 0).rotateX((i * Math.PI * 2) / 3), COL.red))), c.M.vc);
    this.stickM.add(fins);
    this.full.position.set(NOSE, FULL_Y, FULL_Z);
    f.g.add(this.full);
    // 약통 단면: 앞쪽(+z)을 잘라 속이 보이는 종이 원통. 뒤 = +x 끝에 구멍 뚫린 막음
    const half = (r0: number, r1: number, x0: number, x1: number): THREE.BufferGeometry =>
      new THREE.LatheGeometry([[r0, x0], [r1, x0], [r1, x1], [r0, x1], [r0, x0]].map(([a, b]) => new THREE.Vector2(a, b)), 28, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2);
    const cut = [paint(half(RI, RO, 0, TL), COL.paper), paint(half(0.0002, RI, 0, 0.03), COL.woodDark), paint(half(RH, RI, TL - 0.03, TL), COL.woodDark)];
    f.solid(join(cut), TX, TY, TZ);
    this.stickS = f.solid(join([paint(cylX(0.026, 1.02, 0.42, 0, 0, 20), COL.bamboo)]), TX, TY - RO - 0.027, TZ);
    // 잘린 면이 보는 사람 쪽(+z)을 보게 뒤쪽 반만 남긴다 — 화약도 반 원기둥
    this.powder = f.solid(paint(new THREE.CylinderGeometry(RI * 0.97, RI * 0.97, 1, 24, 1, false, Math.PI / 2, Math.PI).translate(0, 0.5, 0).rotateZ(-Math.PI / 2), COL.powder), TX + 0.03, TY, TZ);
    this.plug = f.solid(paint(cylX(RH * 1.25, 0.05, 0, 0, 0, 20), COL.red), TX + TL + 0.012, TY, TZ);
    this.spark = flame(c, f.g, 0.022, 0.09);
    this.spark.rotation.z = Math.PI / 2;
    this.gas = new Dots(f.g, 60, 0.011, COL.flame, 0.8);
    // 거리 자 위를 나는 작은 신기전
    this.mini = f.solid(join([paint(cylX(0.006, 0.26, 0.13, 0, 0, 10), COL.bamboo), paint(cylX(0.013, 0.07, 0.045, 0.016, 0, 14), COL.red), paint(box(0.03, 0.035, 0.003, 0.245, 0.01, 0), COL.red)]));
    this.trail = new Dots(f.g, 48, 0.006, COL.gold);
    // 화차 틀: 나무 상자(앞이 트임)와 통 100개
    const w = PITCH * 15 + 0.05;
    const h = PITCH * 7 + 0.03;
    const d = 0.24;
    const crate = [
      paint(box(w, 0.02, d, 0, -0.01, 0), COL.woodDark),
      paint(box(w, 0.02, d, 0, h + 0.01, 0), COL.woodDark),
      paint(box(w, h, 0.012, 0, h / 2, -d / 2 - 0.006), COL.wood)
    ];
    for (const s of [-1, 1]) crate.push(paint(box(0.02, h + 0.04, d, s * (w / 2 + 0.01), h / 2, 0), COL.woodDark), paint(box(0.03, FY - 0.02, 0.18, s * (w / 2 - 0.05), -(FY - 0.02) / 2 - 0.02, 0), COL.dark));
    crate.push(paint(box(w * 0.8, 0.03, 0.05, 0, -FY * 0.62, 0), COL.dark));
    f.solid(join(crate), FX - 0.06, FY, FZ);
    // 통 하나: 바깥 통 + 속 구멍(어두운 앞면)
    const tg = join([paint(cylZ(PITCH * 0.47, d - 0.02, 0, 0, 0, 16), COL.wood), paint(new THREE.RingGeometry(PITCH * 0.25, PITCH * 0.47, 16).translate(0, 0, d / 2 - 0.008), 0xd8a868), paint(new THREE.CircleGeometry(PITCH * 0.26, 16).translate(0, 0, d / 2 - 0.0085), 0x20160e)]);
    this.tubes = new THREE.InstancedMesh(tg, c.M.vc, 100);
    const mt = new THREE.Matrix4();
    let n = 0;
    for (let r = 0; r < 7; r++) {
      const m = r ? 15 : 10;
      for (let i = 0; i < m; i++) this.tubes.setMatrixAt(n++, mt.makeTranslation(FX - 0.06 + (i - (m - 1) / 2) * PITCH, FY + 0.01 + PITCH * (r + 0.5), FZ));
    }
    this.tubes.frustumCulled = false;
    f.g.add(this.tubes);
    const L = X.labels;
    f.label(L.fin, NOSE + LEN - 0.1, FULL_Y + 0.12, FULL_Z);
    f.label(L.stick, NOSE + 1.35, FULL_Y + 0.07, FULL_Z);
    f.label(L.tube, TX + 0.2, TY + 0.1, TZ);
    f.label(L.powder, TX + 0.12, TY - 0.13, TZ + 0.08);
    f.label(L.hole, TX + TL + 0.12, TY + 0.1, TZ);
    f.label(L.rack, FX - 0.06, FY + h + 0.09, FZ + 0.1);
    f.label(L.m100, RX - 0.0, 0.12, RZ - 0.12);
    f.label(L.m1000, RX - RL * 0.94, 0.12, RZ - 0.12);
    DEV.report[SINGI.id] = () => ({ t: this.t, layers: this.layers, flown: this.flown, size: this.size, 막대끝: NOSE + LEN, mini: this.mini.position.toArray(), result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const pick = (key: string, items: readonly string[], set: (i: number) => void): Picks => picks(b, key, items, 0, (i) => this.act(() => this.t < 0 ? (set(i), this.sync()) : this.res?.set('info', X.busy)));
    const size = pick('size', X.size, (i) => (this.size = i));
    const hole = pick('hole', X.hole, (i) => (this.hole = i));
    const stick = pick('stick', X.stick, (i) => (this.stick = i));
    addRow(b, btn(X.fire, 'fire', () => this.act(() => this.fire()), 'mk-btn mk-btn-primary'));
    b.appendChild(el('p', 'spc-sec', X.rackHead));
    const row = X.row.map((t, i) => btn(t, `row${i}`, () => this.act(() => this.add(i ? 15 : 10))));
    addRow(b, ...row);
    const count = el('p', 'mk-exp-note');
    b.appendChild(count);
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { size, hole, stick, todo, row, count, ask };
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.size.set(this.size);
    u.hole.set(this.hole);
    u.stick.set(this.stick);
    u.todo.set(0, this.flown);
    u.todo.set(1, this.layers === 7);
    const need = this.layers ? 1 : 0;
    u.row.forEach((b, i) => b.classList.toggle('mk-btn-primary', this.easy && this.layers < 7 && i === need));
    setText(u.count, this.layers ? fill(X.count, { 층: this.layers, 수: 10 + (this.layers - 1) * 15 }) : X.empty);
  }
  protected reset(): void {
    this.size = this.hole = this.stick = 0;
    this.layers = 0;
    this.flown = this.asked = false;
    this.t = -1;
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private fire(): void {
    if (this.t >= 0) {
      this.res?.set('info', X.busy);
      return;
    }
    this.res?.set('', '');
    this.t = 0;
  }
  private add(n: number): void {
    if (this.layers === 7) {
      this.res?.set('info', this.asked ? X.fullAsk : X.fullAlready);
      return;
    }
    if (n !== (this.layers ? 15 : 10)) {
      this.res?.set('bad', this.layers ? X.wrongN : X.wrong0);
      return;
    }
    this.layers++;
    this.res?.set('', '');
    if (this.layers === 7) {
      this.res?.set('info', X.full);
      this.check();
    }
    this.sync();
  }
  private check(): void {
    if (!this.flown || this.layers < 7) return;
    if (this.easy) this.finish(X.ok);
    else if (!this.asked) {
      this.asked = true;
      this.res?.set('info', X.ok);
      this.ui?.ask.show(X.ask);
    }
  }
  private answer(i: number): void {
    const good = X.ask.ok.includes(i);
    this.ui?.ask.show(X.ask, good ? [i] : [], good ? -1 : i);
    if (good) this.finish(X.ask.why[i]!);
    else this.res?.set('bad', X.ask.why[i]!);
  }
  private land(): void {
    this.t = -1;
    if (this.hole === 1) this.res?.set('bad', X.shut);
    else if (this.stick === 1) this.res?.set('bad', X.loose);
    else {
      this.flown = true;
      this.res?.set('info', [X.flew, X.far[this.size]!, this.layers < 7 ? X.flown : ''].join(' ').trim());
      this.check();
    }
    this.sync();
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [[0.8, () => this.fire()]];
    for (let i = 0; i < 7; i++) out.push([6.2 + i * 0.6, () => this.add(i ? 15 : 10)]);
    if (!this.easy) out.push([12, () => this.answer(0)]);
    return out;
  }
  tick(dt: number): void {
    // 진열: 스스로 한 번씩 태워 보인다(틀은 다 찬 모습)
    let t = this.t;
    let burnOn = t >= 0;
    if (!this.open) {
      this.idle = (this.idle + dt) % 9;
      t = this.idle - 2;
      burnOn = t >= 0 && t < 5;
    } else if (this.t >= 0) {
      this.t += dt;
      if (this.t > 5) this.land();
      t = this.t;
      burnOn = t >= 0;
    }
    const shut = this.open && this.hole === 1;
    const loose = this.open && this.stick === 1;
    const go = burnOn && !shut;
    // 화약은 뒤(구멍 쪽)부터 앞으로 타 들어간다
    const burn = go ? smooth(0.2, 2.4, t) : 0;
    const left = Math.max(0.02, 1 - 0.95 * burn);
    this.powder.scale.x = (TL - 0.06) * left;
    this.powder.visible = left > 0.06;
    this.plug.visible = shut;
    this.stickM.visible = this.stickS.visible = !loose;
    const s = this.open ? SIZE[this.size]! : 1;
    // 전체 모습: 크기에 맞춰 줄이고(앞 끝 고정), 태우는 동안 조금 앞으로 나간다
    const k = Math.max(s, 0.19);
    this.full.scale.setScalar(k === 1 ? 1 : k * 1.0);
    const push = go ? 0.16 * smooth(0.4, 1.6, t) * (1 - smooth(4.2, 5, t)) : 0;
    this.full.position.x = NOSE + (1 - k) * 0.55 - push;
    this.full.rotation.z = loose && go ? 0.12 * Math.sin(t * 9) * smooth(0.3, 0.8, t) : 0;
    this.full.position.y = FULL_Y + (loose && go ? 0.03 : 0);
    const on = go && t > 0.2 && t < 2.4;
    this.spark.visible = on;
    if (on) {
      const x = TX + 0.03 + (TL - 0.06) * left;
      this.spark.position.set(x, TY, TZ + 0.004);
      this.spark.scale.set(1, 0.8 + 0.25 * Math.sin(t * 40), 1);
    }
    // 가스: 구멍을 지나 +x 로 퍼진다
    let n = 0;
    if (go)
      for (let i = 0; i < 60; i++) {
        const q = (t * 1.6 + i / 60) % 1;
        const born = t - q / 1.6;
        if (born < 0.25 || born > 2.4) continue;
        const a = i * 2.4;
        const r = 0.012 + 0.09 * q * q;
        this.gas.put(n++, TX + TL + q * 0.62, TY + Math.sin(a) * r, TZ + Math.cos(a) * r, 0.6 + 1.6 * q);
      }
    this.gas.show(n);
    // 거리 자 위의 작은 신기전(왼쪽으로)
    const range = (Math.min(RANGE[this.open ? this.size : 0]!, 1150) / 1000) * RL * 0.94;
    const span = loose ? Math.min(range * 0.25, 0.12) : range;
    const u = go ? clamp01((t - 0.6) / (this.size === 0 || !this.open ? 3.2 : 1.6)) : 0;
    const hgt = Math.min(0.42, Math.max(0.09, span * 0.25));
    const at = (q: number): [number, number] => [RX - span * q, 0.03 + hgt * 4 * q * (1 - q)];
    const [x, y] = at(u);
    const flying = u > 0 && u < 1;
    this.mini.position.set(x, y, RZ);
    const slope = (hgt * 4 * (1 - 2 * u)) / Math.max(span, 0.01);
    this.mini.rotation.z = flying ? -Math.atan(slope) + (loose ? Math.sin(t * 14) * 0.9 : 0) : 0;
    const ms = this.open ? lerp(0.55, 1, clamp01((s - 0.19) / 0.81)) : 1;
    this.mini.scale.setScalar(ms);
    let m = 0;
    if (go && u > 0) for (let i = 0; i < 48; i++) if (i / 47 <= u) this.trail.put(m++, ...at(i / 47), RZ);
    this.trail.show(m);
    this.tubes.count = this.open ? (this.layers ? 10 + (this.layers - 1) * 15 : 0) : 100;
  }
}

export function buildSingi(f: Frame): Part {
  const l = new SingiLab(f);
  l.mount({ dist: 3.45, h: 0.85, look: 0.55, lookX: 0, notes: X.notes, wide: 1.1 });
  photoStand(f.c, f.slot, 0, { lx: -2.35, lz: -0.55, y: 1.45, width: 1.0, index: 0 });
  photoStand(f.c, f.slot, 0, { lx: 2.35, lz: -0.55, y: 1.45, width: 0.95, index: 1 });
  return { update: (dt, t) => l.update(dt, t) };
}
