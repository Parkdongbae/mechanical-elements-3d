// space-nozzle 연료와 산화제, 그리고 노즐 — 앞쪽을 잘라 속이 보이는 액체 로켓 엔진(누워 있음, 가스는 오른쪽 +x 로 나간다).
// 가스 점의 빠르기는 자리마다의 넓이에서 셈한다(넓이–마하수 식, 목에서 소리의 빠르기). 노즐 셋은 가장 좁은 곳의 넓이가 같다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Board, type Part, btn, clamp01, rng } from '../common';
import { NOZZLE, X_NOZZLE as X, fill } from '../data';
import { Asker, DEV, Lab, Todo, addRow, bar, picks, show, type Bar, type Frame, type Picks } from '../kit';
import { COL, box, cylX, cylY, halfShell, join, paint, pipeG, type V2 } from '../mech';
import { Dots, clear } from '../props';

const G = 1.2;
/** 축 높이·앞뒤, 연소실 왼쪽 끝과 오른쪽 끝(노즐이 붙는 곳) */
const AY = 0.47;
const AZ = -0.02;
const C0 = -0.36;
const C1 = 0.06;
const RC = 0.15;
const RT = 0.052;
/** 점이 사라지는 자리 */
const FAR = 1.42;
const WALL = 0.022;
/** 노즐 셋의 안 윤곽(C1 에서 잰 x, 반지름) */
const PROF: V2[][] = [
  [[0, RC], [0.0001, RT], [0.035, RT]],
  [[0, RC], [0.09, 0.118], [0.17, 0.07], [0.22, RT]],
  [[0, RC], [0.08, 0.115], [0.14, 0.064], [0.18, RT], [0.24, 0.07], [0.36, 0.115], [0.5, 0.15], [0.58, 0.162]]
];
const LEN = PROF.map((p) => p[p.length - 1]![0]);

const radius = (k: number, x: number): number => {
  const p = PROF[k]!;
  // 구멍 하나: 판 바로 앞에서 가스가 구멍으로 모여든다
  if (k === 0 && x < 0) return x < -0.07 ? RC : RT + (RC - RT) * (-x / 0.07);
  if (x <= 0) return RC;
  for (let i = 1; i < p.length; i++) if (x <= p[i]![0]) return p[i - 1]![1] + ((p[i]![1] - p[i - 1]![1]) * (x - p[i - 1]![0])) / (p[i]![0] - p[i - 1]![0]);
  return p[p.length - 1]![1];
};
/** 넓이 비 A/A* 에서 마하수(over = 소리보다 빠른 쪽) */
function mach(ratio: number, over: boolean): number {
  if (ratio <= 1.0001) return 1;
  const f = (m: number): number => (1 / m) * ((2 / (G + 1)) * (1 + ((G - 1) / 2) * m * m)) ** ((G + 1) / (2 * (G - 1)));
  let a = over ? 1 : 1e-4;
  let b = over ? 12 : 1;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (f(m) > ratio === over) b = m;
    else a = m;
  }
  return (a + b) / 2;
}
/** 목에서의 소리 빠르기를 1 로 잰 가스의 빠르기 */
const star = (m: number): number => Math.sqrt(((G + 1) / 2) * m * m / (1 + ((G - 1) / 2) * m * m));
/** 자리 x(C1 에서 잼)에서의 가스 빠르기 */
function vel(k: number, x: number): number {
  const over = k === 2 && x > 0.18;
  const r = radius(k, Math.min(x, LEN[k]!));
  return star(mach((r / RT) ** 2, over));
}
const EXIT = PROF.map((_, k) => vel(k, LEN[k]!));

/** 시간 → 자리 표(점을 고르게 내보내기) */
const STEP = 0.02;
const TRACK = PROF.map((_, k) => {
  const out: number[] = [];
  let x = C0 + 0.05 - C1;
  while (x < FAR - C1) {
    out.push(x);
    x += Math.max(0.42, vel(k, x)) * 0.85 * STEP; // 연소실 안은 너무 느려 보이지 않게 조금 빠르게 둔다
  }
  return out;
});
const FLOW = TRACK.map((tr, k) => tr.map((x) => vel(k, x)));

class NozzleLab extends Lab {
  private noz: THREE.Mesh[];
  private oxFluid: THREE.Mesh;
  private oxShell: THREE.Mesh;
  private gas: Dots;
  private drops: Dots;
  private glow: THREE.Mesh;
  private board: Board;
  private kind = 0;
  private oxid = 0;
  private place = 0;
  private t = -1;
  private seen = [false, false, false];
  private asked = false;
  private idle = 0;
  private drawn = 0;
  private ui: { kind: Picks; oxid: Picks; place: Picks; bar: Bar; todo: Todo; todoBox: HTMLElement; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, NOZZLE, X);
    const { c } = f;
    // 뒤판: 공기 있는 곳(하늘) / 공기 없는 곳(별)
    this.board = new Board(1024, 400, 2.9, 1.13, (g, w, h) => {
      const q = rng(5);
      if (this.place) {
        g.fillStyle = '#141a3a';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 170; i++) {
          g.fillStyle = `rgba(255,255,255,${0.35 + q() * 0.6})`;
          g.beginPath();
          g.arc(q() * w, q() * h, 0.8 + q() * 1.9, 0, 7);
          g.fill();
        }
        return;
      }
      const s = g.createLinearGradient(0, 0, 0, h);
      s.addColorStop(0, '#9fcdf0');
      s.addColorStop(1, '#dcf0fb');
      g.fillStyle = s;
      g.fillRect(0, 0, w, h);
      // 공기 알갱이
      for (let i = 0; i < 260; i++) {
        g.fillStyle = 'rgba(70,120,170,0.35)';
        g.beginPath();
        g.arc(q() * w, q() * h, 2.6, 0, 7);
        g.fill();
      }
    });
    this.board.mesh.position.set(0.02, 0.64, -0.56);
    f.g.add(this.board.mesh);
    const base: THREE.BufferGeometry[] = [paint(box(2.96, 1.19, 0.03, 0.02, 0.64, -0.58), COL.dark)];
    // 탱크 둘(왼쪽): 연료는 뒤, 산화제는 앞이 아니라 나란히
    const TX = [-1.24, -0.88];
    const tank = (x: number): THREE.BufferGeometry[] => [paint(cylY(0.145, 0.03, x, 0.075, -0.05, 32), COL.steel), paint(cylY(0.145, 0.03, x, 0.795, -0.05, 32), COL.steel), paint(cylY(0.1, 0.06, x, 0.03, -0.05, 24), COL.dark)];
    for (const x of TX) base.push(...tank(x));
    const col = [COL.fuel, COL.oxid];
    const shells = TX.map((x) => {
      const m = new THREE.Mesh(cylY(0.14, 0.69, x, 0.435, -0.05, 32), clear(c));
      m.renderOrder = 2;
      f.g.add(m);
      return m;
    });
    this.oxShell = shells[1]!;
    const fluid = TX.map((x, i) => f.solid(paint(cylY(0.125, 0.52, x, 0.36, -0.05, 32), col[i]!)));
    this.oxFluid = fluid[1]!;
    // 펌프와 관: 탱크 아래 → 펌프 → 연소실. 연료는 위로, 산화제는 아래로 들어간다
    base.push(paint(cylX(0.075, 0.16, -0.58, 0.2, 0.08, 28), COL.steel), paint(cylX(0.08, 0.03, -0.58, 0.2, 0.08, 28), COL.orange), paint(box(0.18, 0.11, 0.1, -0.58, 0.06, 0.08), COL.dark));
    base.push(
      ...pipeG([[TX[0]!, 0.11, 0.09], [TX[0]!, 0.07, 0.2], [-0.62, 0.07, 0.2], [-0.62, 0.17, 0.12]], 0.014, COL.fuel),
      ...pipeG([[TX[1]!, 0.13, 0.08], [TX[1]!, 0.24, 0.13], [-0.66, 0.24, 0.13]], 0.014, COL.oxid),
      ...pipeG([[-0.55, 0.27, 0.08], [-0.55, AY + 0.07, 0.0], [C0 + 0.01, AY + 0.07, -0.03]], 0.013, COL.fuel),
      ...pipeG([[-0.5, 0.2, 0.08], [-0.43, 0.2, 0.08], [-0.43, AY - 0.07, 0.0], [C0 + 0.01, AY - 0.07, -0.03]], 0.013, COL.oxid)
    );
    base.push(paint(box(0.05, AY - RC - WALL, 0.08, C0 + 0.12, (AY - RC - WALL) / 2, AZ - 0.06), COL.dark));
    f.solid(join(base));
    // 연소실(앞을 잘라 냄)
    const chamber = halfShell([[C0 - WALL, 0], [C0 - WALL, RC + WALL], [C1, RC + WALL]], [[C0, 0], [C0, RC], [C1, RC]], COL.copper, 0xf0b07c);
    f.solid(join(chamber), 0, AY, AZ);
    this.noz = PROF.map((p, k) => {
      const out: V2[] = k === 0 ? [[0, RC + WALL], [0.035, RC + WALL]] : p.map(([x, r]) => [x, r + WALL]);
      const m = f.solid(join(halfShell(out, p, COL.steel, 0xdfe5ea)), C1, AY, AZ);
      return m;
    });
    // 연소실 안의 불빛
    this.glow = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16).scale(0.17, 0.11, 0.04), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }));
    this.glow.position.set((C0 + C1) / 2, AY, AZ - 0.02);
    f.g.add(this.glow);
    this.gas = new Dots(f.g, 170, 0.0125, COL.flame, 0.9);
    this.drops = new Dots(f.g, 24, 0.011, COL.fuel);
    const L = X.labels;
    f.label(L.fuel, TX[0]!, 0.9, 0.02);
    f.label(L.oxid, TX[1]! + 0.02, 0.9, 0.02);
    f.label(L.pump, -0.58, 0.05, 0.2);
    f.label(L.room, (C0 + C1) / 2, AY + RC + 0.09, 0.05);
    this.names = [f.tag(f.g, L.hole, C1 + 0.05, AY - RC - 0.1, 0.06), f.tag(f.g, L.end, C1 + 0.24, AY - RC - 0.1, 0.06), f.tag(f.g, L.throat, C1 + 0.14, AY - RC - 0.1, 0.06)];
    this.out = f.tag(f.g, L.out, C1 + 0.5, AY - RC - 0.1, 0.06);
    DEV.report[NOZZLE.id] = () => ({ t: this.t, 나가는빠르기: EXIT, 넓이비: PROF.map((p) => (p[p.length - 1]![1] / RT) ** 2), kind: this.kind, seen: this.seen, result: this.res?.kind() });
  }
  private names: THREE.Mesh[];
  private out: THREE.Mesh;

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todoBox = document.createElement('div');
    b.appendChild(todoBox);
    const todo = new Todo(todoBox, X.todo);
    const pick = (key: string, items: readonly string[], set: (i: number) => void): Picks =>
      picks(b, key, items, 0, (i) =>
        this.act(() => {
          set(i);
          this.t = -1;
          this.res?.set('', '');
          this.sync();
        })
      );
    const kind = pick('noz', X.kinds, (i) => (this.kind = i));
    const oxid = pick('oxid', X.oxid, (i) => (this.oxid = i));
    const place = pick('place', X.place, (i) => (this.place = i));
    addRow(b, btn(X.fire, 'fire', () => this.act(() => this.fire()), 'mk-btn mk-btn-primary'));
    const v = bar(b, X.bar);
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { kind, oxid, place, bar: v, todo, todoBox, ask };
  }
  protected sync(): void {
    if (this.drawn !== this.place) {
      this.drawn = this.place;
      this.board.redraw();
    }
    const u = this.ui;
    if (!u) return;
    u.kind.set(this.kind);
    u.oxid.set(this.oxid);
    u.place.set(this.place);
    this.seen.forEach((s, i) => u.todo.set(i, s));
    show(u.todoBox, this.easy);
  }
  protected reset(): void {
    this.kind = this.oxid = this.place = 0;
    this.t = -1;
    this.seen = [false, false, false];
    this.asked = false;
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private fire(): void {
    this.res?.set('', '');
    if (this.oxid) {
      this.t = -1;
      this.res?.set('bad', X.noOx[this.place]!);
      return;
    }
    this.t = 0;
  }
  /** 가스가 끝까지 나간 뒤의 알림(불은 계속 탄다) */
  private tell(): void {
    this.seen[this.kind] = true;
    this.sync();
    if (this.easy) {
      if (this.seen.every(Boolean)) this.finish(`${X.res[this.kind]!} ${X.ok}`);
      else this.res?.set('info', X.res[this.kind]!);
      return;
    }
    if (this.kind === 2 && this.place === 1) {
      if (!this.asked) {
        this.asked = true;
        this.ui?.ask.show(X.ask);
      }
      this.res?.set('info', X.ok);
    } else this.res?.set('info', this.kind === 2 ? `${X.res[2]!} ${X.place1}` : X.res[this.kind]!);
  }
  private answer(i: number): void {
    const good = X.ask.ok.includes(i);
    this.ui?.ask.show(X.ask, good ? [i] : [], good ? -1 : i);
    if (good) this.finish(X.ask.why[i]!);
    else this.res?.set('bad', X.ask.why[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    const put = (k: number, p = 0) => (): void => {
      this.kind = k;
      this.place = p;
      this.t = -1;
      this.sync();
    };
    const go = (): void => this.fire();
    const out: [number, () => void][] = [];
    if (this.easy) for (let k = 0; k < 3; k++) out.push([0.3 + k * 5, put(k)], [0.9 + k * 5, go]);
    else out.push([0.3, put(0, 1)], [0.9, go], [5.3, put(2, 1)], [5.9, go], [10.5, () => this.answer(2)]);
    return out;
  }
  tick(dt: number, time: number): void {
    let k = this.kind;
    let t = this.t;
    if (!this.open) {
      this.idle = (this.idle + dt) % 15;
      k = Math.floor(this.idle / 5);
      t = (this.idle % 5) - 0.6;
    } else if (this.t >= 0) {
      const was = this.t;
      this.t += dt;
      if (was < 2.4 && this.t >= 2.4) this.tell();
      t = this.t;
    }
    const on = t >= 0;
    this.noz.forEach((m, i) => (m.visible = i === k));
    this.names.forEach((m, i) => (m.visible = i === k));
    this.out.visible = k === 2;
    this.oxFluid.visible = !this.open || this.oxid === 0;
    this.oxShell.visible = true;
    this.glow.visible = on;
    (this.glow.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.08 * Math.sin(time * 23);
    // 가스 점
    const tr = TRACK[k]!;
    const total = tr.length * STEP;
    let n = 0;
    if (on)
      for (let i = 0; i < 170; i++) {
        const born = (i / 170) * total;
        let age = t - born;
        if (age < 0) continue;
        age %= total;
        const j = Math.min(tr.length - 1, Math.floor(age / STEP));
        const x = tr[j]!;
        const v = FLOW[k]![j]!;
        const past = Math.max(0, x - LEN[k]!);
        const edge = radius(k, Math.min(x, LEN[k]!)) * 0.86 + past * (this.open && this.place ? 0.34 : 0.1);
        const a = i * 2.39996;
        const q = Math.sqrt(((i * 0.618) % 1) * 0.95 + 0.02);
        const fade = 1 - clamp01((x - (FAR - C1 - 0.25)) / 0.25);
        // 앞을 잘라 낸 그림이라 점은 뒤쪽 반과 자른 면 가까이에만 둔다
        this.gas.put(n++, C1 + x, AY + Math.cos(a) * q * edge, AZ - Math.abs(Math.sin(a)) * q * edge * 0.8 + 0.01, 0.9 * fade + 0.05, HEAT[Math.min(HEAT.length - 1, Math.floor((v / 2.2) * HEAT.length))]!);
      }
    this.gas.show(n);
    // 관을 따라 연소실로 들어오는 방울(연료 위, 산화제 아래)
    let m = 0;
    if (on)
      for (let i = 0; i < 24; i++) {
        const q = (t * 1.1 + i / 12) % 1;
        const s = i < 12 ? 1 : -1;
        this.drops.put(m++, C0 + 0.02 + q * 0.13, AY + s * (0.07 - 0.03 * q), AZ + 0.02, 0.8 * (1 - q) + 0.15, s > 0 ? COL.fuel : COL.oxid);
      }
    this.drops.show(m);
    const e = EXIT[k]!;
    this.ui?.bar.set(on ? (e / 2.4) * clamp01(t / 1.2) : 0, on && t > 1.2 ? fill(X.times, { 수: e.toFixed(1) }) : on ? '' : X.off, k === 2 ? 'rgba(242,194,48,.85)' : 'rgba(224,138,60,.8)');
  }
}
/** 빠를수록 짙은 붉은빛에서 밝은 노란빛으로 */
const HEAT = [0xb8482a, 0xd8602c, 0xee8430, 0xf8a63a, 0xffc850, 0xffe382, 0xfff4c0];

export function buildNozzle(f: Frame): Part {
  const l = new NozzleLab(f);
  l.mount({ dist: 2.95, h: 0.8, look: 0.5, lookX: 0, notes: X.notes, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
