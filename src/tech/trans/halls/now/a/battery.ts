// now-battery 리튬 이온 전지 — 왼쪽부터 음극(흑연 층) · 분리막(작은 구멍) · 양극(금속 산화물 층). 이온은 전해질 속으로, 전자는 위쪽 바깥 전선으로 간다.
// 방전: 이온 음극 → 양극, 전자도 바깥 전선으로 음극 → 양극. 충전: 둘 다 거꾸로. 음극 이온의 양 q(0~1)는 흐를 때만 바뀌고, 다하면 멈춘다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { ease, photoStand, type Part } from '../common';
import { BATTERY, X_BAT as X } from '../data';
import { Asker, DEV, Lab, Todo, bar, picks, type Bar, type Frame, type Picks } from '../kit';
import { COL, box, cylX, cylZ, join, paint, rodG, type V3 } from '../mech';
import { Bulb, Dots, Path, bulbG } from '../props';

const N = 18;
const Y0 = 0.1;
const HH = 0.5;
const DD = 0.44;
const NX = -0.36;
const PX = 0.36;
const TOP = 1.0;

class BatteryLab extends Lab {
  private neg = new THREE.Group();
  private pos = new THREE.Group();
  private film: THREE.Mesh;
  private ions: Dots;
  private els: Dots;
  private wireL: THREE.Mesh;
  private wireR: THREE.Mesh;
  private gap: THREE.Mesh;
  private lamp: THREE.Group;
  private plug: THREE.Mesh;
  private bulb: Bulb;
  private names: THREE.Mesh;
  private ionTags: THREE.Mesh;
  private lampTag: THREE.Mesh;
  private plugTag: THREE.Mesh;
  private run = 0;
  private wire = true;
  private hasFilm = true;
  private apart = false;
  private q = 1;
  private ex = 0;
  private flow = 0;
  private dim = 0;
  private filmY = 0;
  private got = [false, false, false];
  private moved = 0;
  private asked = false;
  private ui: { run: Picks; wire: Picks; film: Picks; apart: Picks; todo: Todo; bar: Bar; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, BATTERY, X);
    const { c } = f;
    f.g.add(this.neg, this.pos);
    const V = (list: THREE.BufferGeometry[], p: THREE.Object3D = f.g): THREE.Mesh => {
      const m = new THREE.Mesh(join(list), c.M.vc);
      p.add(m);
      return m;
    };
    // 그릇(비치는 전해질) — 바닥과 뒤판은 불투명
    V([paint(box(1.7, 0.03, 0.62, 0, 0.055, 0), COL.dark), paint(box(1.7, 0.04, 0.02, 0, 0.09, 0.3), COL.steel), paint(box(1.7, 0.04, 0.02, 0, 0.09, -0.3), COL.steel)]);
    // 음극: 얇은 흑연 층 다섯 + 구리판, 양극: 산화물 층 다섯 + 알루미늄판. 층은 세로로 서 있다
    const layers = (col: number, plate: number, s: number): THREE.BufferGeometry[] => [
      ...Array.from({ length: 5 }, (_, i) => paint(box(0.02, HH, DD, -0.12 + i * 0.06, Y0 + HH / 2, 0), col)),
      paint(box(0.018, HH + 0.06, DD, s * 0.17, Y0 + HH / 2 + 0.03, 0), plate),
      paint(box(0.05, 0.016, DD, s * 0.15, Y0 + 0.006, 0), plate)
    ];
    V(layers(0x4a4f57, COL.copper, -1), this.neg);
    V(layers(0x7a63b8, COL.steel, 1), this.pos);
    // 분리막: 작은 구멍이 난 얇은 판(가로·세로 살로 짓는다)
    const fm: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= 6; i++) fm.push(paint(box(0.014, HH + 0.04, 0.03, 0, Y0 + HH / 2 + 0.02, -DD / 2 + (i * DD) / 6), COL.white));
    for (let i = 0; i <= 7; i++) fm.push(paint(box(0.014, 0.03, DD, 0, Y0 + (i * HH) / 7, 0), COL.white));
    this.film = V(fm);
    this.ions = new Dots(f.g, N * 3, 0.022, 0xffc23a);
    this.els = new Dots(f.g, 40, 0.013, 0x7fd8ff);
    // 바깥 전선: 두 극의 판 위에서 올라가 가운데 전구(또는 충전기)로
    this.wireL = V([paint(rodG([0, 0, 0], [0, 1, 0], 0.012, 10), COL.navy)]);
    this.wireR = V([paint(rodG([0, 0, 0], [0, 1, 0], 0.012, 10), COL.red)]);
    V([paint(rodG([-1.0, TOP, 0], [-0.4, TOP, 0], 0.012), COL.navy), paint(rodG([-0.3, TOP, 0], [-0.1, TOP, 0], 0.012), COL.navy), paint(rodG([0.1, TOP, 0], [1.0, TOP, 0], 0.012), COL.red), paint(box(0.05, 0.05, 0.05, -0.41, TOP, 0), COL.dark), paint(box(0.05, 0.05, 0.05, -0.29, TOP, 0), COL.dark), ...[-1, 1].map((s) => paint(cylZ(0.016, 0.03, s * 1.0, TOP, 0, 14), COL.brass))]);
    this.gap = V([paint(box(0.14, 0.02, 0.024, 0.06, 0, 0), COL.gold)]);
    this.gap.position.set(-0.41, TOP + 0.02, 0);
    // 떠 보이지 않게 뒤에서 받치는 기둥과 가로대
    V([paint(box(0.04, TOP + 0.02, 0.04, -0.8, (TOP + 0.02) / 2, -0.4), COL.steel), paint(box(0.04, TOP + 0.02, 0.04, 0.8, (TOP + 0.02) / 2, -0.4), COL.steel), paint(box(1.64, 0.04, 0.04, 0, TOP + 0.02, -0.4), COL.steel), ...[-0.8, -0.2, 0.2, 0.8].map((x) => paint(rodG([x, TOP + 0.01, -0.4], [x, TOP, 0], 0.008), COL.steel))]);
    this.lamp = new THREE.Group();
    this.lamp.position.set(0, TOP - 0.02, 0);
    f.g.add(this.lamp);
    V([paint(box(0.2, 0.05, 0.12, 0, 0.0, 0), COL.dark), ...bulbG(0.08).map((g) => g.translate(0, 0.02, 0))], this.lamp);
    this.bulb = new Bulb(this.lamp, 0.075, 0, 0.14, 0);
    this.plug = V([paint(box(0.24, 0.2, 0.14, 0, 0.06, 0), COL.teal), paint(box(0.14, 0.07, 0.01, 0, 0.09, 0.072), COL.black), ...[-0.1, 0.1].map((x) => paint(cylX(0.02, 0.05, x, 0.02, 0), COL.brass)), paint(rodG([0, 0.05, -0.07], [0, 0.06, -0.4], 0.02), COL.black)]);
    this.plug.position.set(0, TOP - 0.02, 0);
    const L = X.labels;
    this.names = f.tags(f.g, [[L.neg, -0.62, 0.04, 0.42], [L.film, 0, 0.04, 0.42], [L.pos, 0.62, 0.04, 0.42]]);
    this.ionTags = f.tags(f.g, [[`● ${L.ion}`, 0, 0.7, 0.3], [`● ${L.e}`, 0.62, TOP + 0.1, 0.05]], 0.045);
    this.lampTag = f.tag(f.g, L.lamp, 0, TOP + 0.3, 0.05);
    this.plugTag = f.tag(f.g, L.plug, 0, TOP + 0.24, 0.05);
    DEV.report[BATTERY.id] = () => ({ run: this.run, wire: this.wire, film: this.hasFilm, q: this.q, got: this.got, 전구: this.dim, moved: this.moved, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const run = picks(b, 'run', X.run, 0, (i) => this.act(() => this.setRun(i), true));
    const wire = picks(b, 'wire', X.wire, 0, (i) => this.act(() => this.setWire(i === 0), true));
    const film = picks(b, 'film', X.film, 0, (i) => this.act(() => this.setFilm(i === 0), true));
    const apart = picks(b, 'apart', X.apart, 0, (i) => this.act(() => this.setApart(i === 1), true));
    const q = bar(b, X.bar);
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { run, wire, film, apart, todo, bar: q, ask };
  }
  protected sync(): void {
    this.lamp.visible = this.run !== 2;
    this.plug.visible = this.run === 2;
    this.lampTag.visible = this.lamp.visible;
    this.plugTag.visible = this.plug.visible;
    this.gap.rotation.z = this.wire ? 0 : 0.8;
    this.ionTags.visible = this.easy;
    const u = this.ui;
    if (!u) return;
    u.run.set(this.run);
    u.wire.set(this.wire ? 0 : 1);
    u.film.set(this.hasFilm ? 0 : 1);
    u.apart.set(this.apart ? 1 : 0);
    this.got.forEach((g, i) => u.todo.set(i, g));
  }
  protected reset(): void {
    this.run = this.open ? 0 : 1;
    this.wire = true;
    this.hasFilm = true;
    this.apart = false;
    this.q = 1;
    this.got = [false, false, false];
    this.moved = 0;
    this.asked = false;
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private get flowing(): number {
    if (!this.wire || !this.hasFilm) return 0;
    if (this.run === 1 && this.q > 0) return 1;
    if (this.run === 2 && this.q < 1) return -1;
    return 0;
  }
  private say(t: string, k: 'info' | 'bad' = 'info'): void {
    if (!this.done) this.res?.set(k, t);
  }
  private tell(): void {
    if (!this.hasFilm) this.say(X.noFilm, 'bad');
    else if (this.run === 0) this.say('', 'info');
    else if (!this.wire) this.mark(2, X.cut);
    else if (this.run === 1) this.say(this.q <= 0 ? X.empty : X.using);
    else this.say(this.q >= 1 ? X.full : X.charging);
    if (this.run === 0 && this.hasFilm && !this.done) this.res?.set('', '');
  }
  private setRun(i: number): void {
    this.run = i;
    this.moved = 0;
    this.sync();
    this.tell();
  }
  private setWire(on: boolean): void {
    this.wire = on;
    this.sync();
    this.tell();
  }
  private setFilm(on: boolean): void {
    this.hasFilm = on;
    this.sync();
    this.tell();
  }
  private setApart(on: boolean): void {
    this.apart = on;
    this.sync();
  }
  private mark(i: number, text: string): void {
    if (!this.got[i]) {
      this.got[i] = true;
      this.sync();
    }
    this.say(text);
    if (this.done || !this.got.every(Boolean)) return;
    if (this.easy) this.finish(`${text} ${X.ok}`);
    else if (!this.asked) {
      this.asked = true;
      this.ui?.ask.show(X.ask);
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
      [0.4, () => this.setApart(true)],
      [1.6, () => this.setRun(1)],
      [8, () => this.setWire(false)],
      [11, () => this.setWire(true)],
      [12.5, () => this.setRun(2)]
    ];
    if (!this.easy) out.push([20, () => this.answer(1)]);
    return out;
  }
  tick(dt: number): void {
    const d = this.flowing;
    if (d) {
      this.flow += dt * d;
      this.q = Math.min(1, Math.max(0, this.q - (dt * d) / 9));
      this.moved += dt;
      // 조금만 쓴 뒤라 금방 차거나 비어도 해낸 일로 친다
      const end = d > 0 ? this.q <= 0 : this.q >= 1;
      if (this.open && (this.moved > 3.2 || end)) {
        if (d > 0 && !this.got[0]) this.mark(0, X.using);
        if (d < 0 && !this.got[1]) this.mark(1, X.charging);
      }
      if (this.open && end && !this.shown) this.say(d > 0 ? X.empty : X.full);
    } else if (!this.open) this.run = this.q <= 0 ? 2 : 1; // 멀리서 볼 때는 쓰고 채우기를 되풀이한다
    if (!this.open) this.sync();
    this.dim = ease(this.dim, d > 0 ? 1 : 0, dt, 8);
    this.bulb.set(this.dim);
    this.ex = ease(this.ex, this.apart ? 1 : 0, dt, 4);
    this.filmY = ease(this.filmY, this.hasFilm ? 0 : 1, dt, 4);
    const nx = NX - 0.2 * this.ex;
    const px = PX + 0.2 * this.ex;
    this.neg.position.x = nx;
    this.pos.position.x = px;
    this.film.position.set(0, this.filmY * 0.02, this.filmY * 0.62);
    this.film.rotation.y = this.filmY * 1.2;
    // 바깥 전선의 세로 부분을 판 끝에 맞춘다
    const yp = Y0 + HH + 0.06;
    const put = (m: THREE.Mesh, a: V3, b: V3): void => {
      const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      m.position.set(...a);
      m.scale.set(1, v.length(), 1);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    };
    const ln: V3 = [nx - 0.17, yp, 0];
    const rn: V3 = [px + 0.17, yp, 0];
    put(this.wireL, ln, [-1.0, TOP, 0]);
    put(this.wireR, rn, [1.0, TOP, 0]);
    // 이온: q 만큼은 음극 층 사이에, 나머지는 양극 층 사이에. 흐를 때는 몇 개가 전해질을 건넌다
    let k = 0;
    const seat = (i: number, side: number): V3 => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      return [(side < 0 ? nx : px) - 0.09 + col * 0.06, Y0 + 0.07 + (row % 5) * 0.09, ((row * 7) % 5) * 0.08 - 0.16 + (col % 2) * 0.03];
    };
    const inNeg = this.q * N;
    for (let i = 0; i < N; i++) {
      const w = Math.min(1, Math.max(0, inNeg - i)); // 1 = 음극, 0 = 양극
      const a = seat(i, -1);
      const b = seat(N - 1 - i, 1);
      const t = 1 - w;
      this.ions.put(k++, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
    }
    // 건너는 모습이 이어지게 층과 층 사이에도 흐르는 이온
    if (d) {
      const x0 = nx + 0.14;
      const x1 = px - 0.14;
      for (let i = 0; i < 10; i++) {
        const t = (((i / 10 + this.flow * 0.22) % 1) + 1) % 1;
        // 분리막 살(7줄·8줄) 사이의 구멍을 지난다
        const y = Y0 + ((i * 3) % 7) * (HH / 7) + HH / 14;
        const z = -DD / 2 + ((i % 6) + 0.5) * (DD / 6);
        this.ions.put(k++, x0 + (x1 - x0) * t, y, z, 0.85);
      }
    }
    this.ions.show(k);
    let e = 0;
    if (d) {
      const p = new Path([ln, [-1.0, TOP, 0], [1.0, TOP, 0], rn]);
      for (let i = 0; i < 26; i++) {
        const t = (((i / 26 + (this.flow * 0.3) / p.len) % 1) + 1) % 1;
        const [x, y, z] = p.get(t);
        this.els.put(e++, x, y + 0.012, z + 0.012);
      }
    }
    this.els.show(e);
    this.names.visible = true;
    this.ui?.bar.set(this.q, `${Math.round(this.q * 100)}%`, 'rgba(230,170,50,.85)');
  }
}

export function buildBattery(f: Frame): Part {
  const l = new BatteryLab(f);
  l.mount({ dist: 2.5, h: 0.85, look: 0.58, notes: X.notes });
  photoStand(f.c, f.slot, 0, { lx: 2.3, lz: -0.2, y: 1.35, width: 1.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
