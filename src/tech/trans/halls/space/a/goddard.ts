// space-goddard 액체 연료 로켓을 날렸어요 — 왼쪽: 액체 로켓의 원리 모형(부품 다섯을 관으로 잇는다), 오른쪽: 1926년에 난 길(높이 12.5 m · 거리 56 m 를 같은 비율로).
// 이을 길: 연료 탱크–펌프, 산화제 탱크–펌프, 펌프–연소실, 연소실–노즐. 0 연료 · 1 산화제 · 2 펌프 · 3 연소실 · 4 노즐.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp01, el } from '../common';
import { GODDARD, X_GOD as X, fill } from '../data';
import { DEV, Lab, Lamp, addRow, picks, setText, type Frame, type Picks } from '../kit';
import { COL, ball, box, coneY, cylY, cylZ, join, paint, pipeG, type V3 } from '../mech';
import { Dots, bell, clear, flame } from '../props';

const CX = -1.0;
const MZ = -0.1;
/** 부품 자리(가운데) */
const AT: [number, number][] = [[CX - 0.24, 1.02], [CX + 0.24, 1.02], [CX, 0.62], [CX, 0.38], [CX, 0.2]];
const LINKS = ['02', '12', '23', '34'] as const;
type Link = (typeof LINKS)[number];
/** 관이 지나는 길(점을 흘려보내는 데에도 쓴다) */
const PATH: Record<Link, V3[]> = {
  '02': [[AT[0]![0], 0.84, MZ], [AT[0]![0], 0.62, MZ], [CX - 0.09, 0.62, MZ]],
  '12': [[AT[1]![0], 0.84, MZ], [AT[1]![0], 0.62, MZ], [CX + 0.09, 0.62, MZ]],
  '23': [[CX, 0.57, MZ], [CX, 0.45, MZ]],
  '34': [[CX, 0.31, MZ], [CX, 0.25, MZ]]
};
/** 날아간 길: 1 m = 0.0286 m */
const M = 1.6 / 56;
const LX = -0.06;
const LZ = 0.1;
const FLY = 5;

/** 길 위의 자리(0~1) */
function along(p: V3[], k: number): V3 {
  const seg = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1], q[2] - p[i]![2]));
  let d = k * seg.reduce((a, b) => a + b, 0);
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i]! || i === seg.length - 1) {
      const t = clamp01(d / seg[i]!);
      const a = p[i]!;
      const b = p[i + 1]!;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
    d -= seg[i]!;
  }
  return p[0]!;
}

class GoddardLab extends Lab {
  private pipes: Record<Link, THREE.Mesh>;
  private lamps: Lamp[];
  private flow: Dots;
  private trail: Dots;
  private fire0: THREE.Mesh;
  private rocket = new THREE.Group();
  private fireR: THREE.Mesh;
  private fuel: THREE.Mesh[];
  private got = new Set<Link>();
  private sel = -1;
  private t = -1;
  private idle = 0;
  private h = 0;
  private ui: { parts: Picks; tip: HTMLElement; height: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, GODDARD, X);
    const { c } = f;
    const g: THREE.BufferGeometry[] = [paint(box(1.12, 1.36, 0.03, CX, 0.7, MZ - 0.22), COL.navy), paint(box(1.18, 0.03, 0.12, CX, 0.015, MZ - 0.18), COL.dark)];
    // 탱크 받침과 뚜껑
    for (const i of [0, 1]) {
      const [x] = AT[i]!;
      g.push(paint(cylY(0.125, 0.025, x, 0.855, MZ, 30), COL.steel), paint(cylY(0.125, 0.025, x, 1.185, MZ, 30), COL.steel), paint(ball(0.03, x, 1.2, MZ, 14), COL.steel), paint(box(0.05, 0.05, 0.2, x, 0.87, MZ - 0.12), COL.dark));
    }
    // 펌프: 둥근 몸과 날개 바퀴
    g.push(paint(cylZ(0.095, 0.1, CX, 0.62, MZ, 32), COL.steel), paint(cylZ(0.07, 0.012, CX, 0.62, MZ + 0.052, 30), COL.dark), paint(cylZ(0.016, 0.03, CX, 0.62, MZ + 0.06, 16), COL.gold), paint(box(0.05, 0.05, 0.16, CX, 0.62, MZ - 0.13), COL.dark));
    for (let i = 0; i < 6; i++) g.push(paint(box(0.05, 0.012, 0.012, 0.035, 0, 0).rotateZ((i * Math.PI) / 3).translate(CX, 0.62, MZ + 0.06), COL.white));
    // 연소실과 노즐
    g.push(paint(cylY(0.085, 0.13, CX, 0.38, MZ, 30), COL.copper), paint(cylY(0.09, 0.015, CX, 0.44, MZ, 30), COL.dark), paint(cylY(0.09, 0.015, CX, 0.32, MZ, 30), COL.dark), paint(box(0.04, 0.05, 0.16, CX, 0.38, MZ - 0.14), COL.dark));
    g.push(paint(bell(0.1, 0.13).translate(CX, 0.25, MZ), COL.steel), paint(box(0.04, 0.03, 0.14, CX, 0.23, MZ - 0.12), COL.dark));
    // 오른쪽: 들판 띠와 눈금, 떠난 곳의 받침틀, 내려앉은 곳
    const FW = 56 * M;
    g.push(paint(box(FW + 0.24, 0.014, 0.5, LX + FW / 2, 0.007, LZ), 0x7ea862), paint(box(0.16, 0.004, 0.42, LX + FW, 0.016, LZ), 0x5f8a4c));
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) g.push(paint(ball(0.016, LX + FW - 0.06 + j * 0.06, 0.024, LZ - 0.16 + i * 0.08, 10), 0x9fcf7a));
    g.push(paint(cylZ(0.006, 0.12, LX, 0.12, LZ, 8), COL.dark));
    for (const s of [-1, 1]) g.push(paint(box(0.008, 0.13, 0.008, LX - 0.03, 0.075, LZ + s * 0.05), COL.dark), paint(box(0.008, 0.13, 0.008, LX + 0.03, 0.075, LZ + s * 0.05), COL.dark));
    g.push(paint(box(0.012, 12.5 * M + 0.02, 0.012, LX + FW / 2, (12.5 * M + 0.02) / 2 + 0.014, LZ - 0.2), COL.dark), paint(box(0.09, 0.012, 0.012, LX + FW / 2, 12.5 * M + 0.014, LZ - 0.2), COL.gold));
    f.solid(join(g));
    this.fuel = [0, 1].map((i) => f.solid(paint(cylY(0.108, 0.28, 0, 0.14, 0, 30), i ? COL.oxid : COL.fuel), AT[i]![0], 0.87, MZ));
    for (const i of [0, 1]) {
      const m = new THREE.Mesh(cylY(0.118, 0.31, AT[i]![0], 1.02, MZ, 30), clear(c));
      m.renderOrder = 2;
      f.g.add(m);
    }
    const pipe = (k: Link, color: number, r: number): THREE.Mesh => f.solid(join(pipeG(PATH[k], r, color)));
    this.pipes = { '02': pipe('02', COL.fuel, 0.018), '12': pipe('12', COL.oxid, 0.018), '23': pipe('23', COL.gold, 0.022), '34': f.solid(join([paint(coneY(0.05, 0.05, 0.075, CX, 0.28, MZ, 24), COL.gold)])) };
    this.lamps = AT.map(([x, y], i) => new Lamp(f.g, 0.02, x + (i < 2 ? (i ? 0.16 : -0.16) : i === 2 ? 0.0 : 0.14), i === 2 ? y + 0.13 : y, MZ + 0.05, 0xffd23a, 0x59606c));
    this.flow = new Dots(f.g, 48, 0.012, 0xffffff);
    this.trail = new Dots(f.g, 70, 0.0065, COL.gold);
    this.fire0 = flame(c, f.g, 0.055, 0.12);
    this.fire0.position.set(CX, 0.13, MZ);
    // 날아가는 작은 로켓
    this.rocket.add(new THREE.Mesh(join([paint(cylY(0.012, 0.09, 0, 0.045, 0, 16), COL.white), paint(new THREE.ConeGeometry(0.012, 0.03, 16).translate(0, 0.105, 0), COL.red), paint(bell(0.012, 0.018), COL.dark)]), c.M.vc));
    this.fireR = flame(c, this.rocket, 0.009, 0.05);
    this.fireR.position.y = -0.016;
    f.g.add(this.rocket);
    f.label(X.names[0]!, AT[0]![0], 1.28, MZ);
    f.label(X.names[1]!, AT[1]![0], 1.28, MZ);
    f.label(X.names[2]!, CX + 0.25, 0.54, MZ + 0.06);
    f.label(X.names[3]!, CX + 0.3, 0.4, MZ + 0.04);
    f.label(X.names[4]!, CX + 0.25, 0.2, MZ + 0.04);
    f.label(X.labels.top, LX + FW / 2, 12.5 * M + 0.1, LZ - 0.18);
    f.label(X.labels.far, LX + FW / 2, 0.05, LZ + 0.27);
    f.label(X.labels.field, LX + FW - 0.12, 0.13, LZ - 0.14);
    DEV.report[GODDARD.id] = () => ({ got: [...this.got], sel: this.sel, t: this.t, 높이: this.h, rocket: this.rocket.position.toArray(), result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const tip = el('p', 'spc-tip');
    b.appendChild(tip);
    const parts = picks(b, 'part', X.names, -1, (i) => this.act(() => this.press(i)));
    addRow(b, btn(X.fire, 'fire', () => this.act(() => this.fire()), 'mk-btn mk-btn-primary'));
    const height = el('p', 'spc-count');
    b.appendChild(height);
    this.ui = { parts, tip, height };
  }
  /** 남은 길에서 이 부품과 이을 수 있는 짝 */
  private mates(i: number): number[] {
    return LINKS.filter((k) => !this.got.has(k) && k.includes(String(i))).map((k) => Number(k.replace(String(i), '')));
  }
  protected sync(): void {
    for (const k of LINKS) this.pipes[k].visible = this.got.has(k) || !this.open;
    const flying = this.t >= 0;
    AT.forEach((_, i) => {
      const hot = this.open && this.easy && !this.done && !flying && (this.sel < 0 ? this.mates(i).length > 0 : this.mates(this.sel).includes(i));
      this.lamps[i]!.set(hot || (this.open && i === this.sel), i === this.sel ? 0x5ee08a : 0xffd23a);
      this.ui?.parts.buttons[i]!.classList.toggle('spc-blink', hot);
    });
    const u = this.ui;
    if (!u) return;
    u.parts.set(this.sel);
    setText(u.tip, this.got.size === 4 ? X.all : this.sel < 0 ? X.first : fill(X.second, { 이름: X.names[this.sel]! }));
  }
  protected reset(): void {
    this.got.clear();
    this.sel = -1;
    this.t = -1;
    this.landed = false;
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private landed = false;
  private press(i: number): void {
    if (this.t >= 0) {
      this.res?.set('info', X.busy);
      return;
    }
    this.landed = false;
    if (this.got.size === 4) {
      this.res?.set('info', X.all);
      return;
    }
    if (this.sel < 0 || this.sel === i) {
      this.sel = this.sel === i ? -1 : i;
      this.res?.set('', '');
      this.sync();
      return;
    }
    const k = [this.sel, i].sort().join('');
    this.sel = -1;
    if (!(LINKS as readonly string[]).includes(k)) this.res?.set('bad', X.bad[k]!);
    else if (this.got.has(k as Link)) this.res?.set('info', X.have);
    else {
      this.got.add(k as Link);
      this.res?.set('info', this.got.size === 4 ? X.all : X.linked);
    }
    this.sync();
  }
  private fire(): void {
    if (this.t >= 0) {
      this.res?.set('info', X.busy);
      return;
    }
    const has = (k: Link): boolean => this.got.has(k);
    this.sel = -1;
    this.sync();
    const miss = !has('02') && !has('12') ? X.miss.both : !has('02') ? X.miss.fuel : !has('12') ? X.miss.oxid : !has('23') ? X.miss.room : !has('34') ? X.miss.nozzle : '';
    if (miss) {
      this.res?.set('bad', miss);
      return;
    }
    this.res?.set('', '');
    this.t = 0;
    this.sync();
  }
  protected demoSteps(): [number, () => void][] {
    const p = (i: number) => (): void => this.press(i);
    return [[0.5, p(0)], [1.3, p(2)], [2.2, p(1)], [3.0, p(2)], [3.9, p(2)], [4.7, p(3)], [5.6, p(3)], [6.4, p(4)], [7.6, () => this.fire()]];
  }
  tick(dt: number): void {
    let t = this.t;
    if (!this.open) {
      this.idle = (this.idle + dt) % 10;
      t = this.idle - 2;
      if (t > FLY) t = -1;
      this.landed = this.idle > 2 + FLY;
    } else if (this.t >= 0) {
      this.t += dt;
      if (this.t >= FLY) {
        this.t = -1;
        this.landed = true;
        this.finish(X.ok);
        this.sync();
      }
      t = this.t;
    }
    const on = t >= 0;
    const u = on ? clamp01(t / FLY) : this.landed ? 1 : 0;
    // 길: 처음에는 거의 곧게 오르다 옆으로 눕는다(단순한 포물선 꼴)
    const x = 56 * u ** 1.25;
    const q = x / 56;
    this.h = 12.5 * 4 * q * (1 - q);
    const slope = (12.5 * 4 * (1 - 2 * q)) / 56;
    const start = Math.max(0, 1 - q / 0.06);
    this.rocket.position.set(LX + x * M, 0.03 + this.h * M + 0.05 * (1 - q), LZ);
    const dir = Math.atan2(1, slope); // 위에서 오른쪽으로 기운 각
    this.rocket.rotation.z = this.landed && !on ? -Math.PI / 2 : -dir * (1 - start * start);
    if (this.landed && !on) this.rocket.position.y = 0.028;
    this.fireR.visible = on && q < 0.45;
    this.fire0.visible = on && q < 0.45;
    this.fire0.scale.y = 0.85 + 0.2 * Math.sin(t * 37);
    let m = 0;
    if (on || this.landed) for (let i = 0; i < 70; i++) {
      const k = i / 69;
      if (k <= q) this.trail.put(m++, LX + 56 * k * M, 0.03 + 12.5 * 4 * k * (1 - k) * M + 0.05 * (1 - k), LZ);
    }
    this.trail.show(m);
    // 관 속을 흐르는 연료와 산화제
    let n = 0;
    if (on && q < 0.45)
      for (const [j, k] of (['02', '12', '23'] as const).entries())
        for (let i = 0; i < 9; i++) {
          const p = along(PATH[k], (t * 0.9 + i / 9) % 1);
          this.flow.put(n++, p[0], p[1], p[2] + 0.024, 1, j === 0 ? 0xffc08a : j === 1 ? 0xbfeaff : i % 2 ? 0xffc08a : 0xbfeaff);
        }
    this.flow.show(n);
    const left = 1 - 0.75 * clamp01(q / 0.45);
    for (const v of this.fuel) v.scale.y = left;
    if (this.ui) setText(this.ui.height, fill(X.height, { 수: this.h.toFixed(1) }));
  }
}

export function buildGoddard(f: Frame): Part {
  const l = new GoddardLab(f);
  l.mount({ dist: 3.4, h: 0.9, look: 0.62, lookX: 0.04, notes: X.notes, wide: 1.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
