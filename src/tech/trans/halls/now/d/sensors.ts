// now-sensors 스스로 길을 보는 자동차 — 왼쪽의 차(앞 = 오른쪽)가 길 위의 사람·앞차·표지판을 본다. 카메라 = 빛(노랑 부채꼴), 레이더 = 전파(파랑 물결), 라이다 = 레이저(보라 점).
// 날씨마다의 세기 PLAN(0 못 씀 · 1 흐릿함 · 2 또렷함): 모양과 거리를 따로 센다. 모양·거리가 모두 2 가 되면 알아낸 것.
// 비와 안개에서는 흐릿한 모양 둘(카메라·라이다)이 모여 2 가 되고, 거리는 레이더가 맡는다(체험용 기준).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { el, type Part, btn } from '../common';
import { SENSE, TEXT, X_SENSE as X, fill } from '../data';
import { Asker, DEV, Lab, Todo, addRow, picks, setText, show, type Frame, type Picks } from '../kit';
import { COL, ball, box, cylY, cylZ, join, paint, rodG } from '../mech';
import { Dots, personG, smallCar } from '../props';

/** [카메라, 레이더, 라이다] 의 모양 / 거리 세기 — 날씨: 맑은 낮, 밤, 비와 안개, 강한 역광 */
const SHAPE = [[2, 0, 2], [1, 0, 2], [1, 0, 1], [1, 0, 2]];
const DIST = [[0, 2, 2], [0, 2, 2], [0, 2, 1], [0, 2, 2]];
/** 그 날씨에 약한 감지기 */
const WEAK = [[], [0], [0, 2], [0]];
const EYE: [number, number, number][] = [[-0.98, 0.47, 0], [-0.72, 0.2, 0], [-1.12, 0.58, 0]];
const HUE = [0xffd24a, 0x4fa8ff, 0xb98cff];
/** 볼 것: 사람 · 앞차 · 표지판(가운데 자리) */
const SEEN: [number, number, number][] = [[0.25, 0.22, 0.26], [0.95, 0.16, 0.0], [0.6, 0.5, -0.34]];

class SenseLab extends Lab {
  private beams: Dots[];
  private rain: Dots;
  private veil: THREE.Mesh;
  private veilM: THREE.MeshBasicMaterial;
  private sun: THREE.Mesh;
  private marks: THREE.Group;
  private spin: THREE.Mesh;
  private weather = 0;
  private on = [false, false, false];
  private look = -1;
  private seen: { shape: number; dist: number } | null = null;
  private got = [false, false, false, false];
  private asked = false;
  private flow = 0;
  private ui: { weather: Picks; sens: HTMLButtonElement[]; tips: HTMLElement[]; todo: Todo; rows: HTMLElement[]; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, SENSE, X);
    const { c } = f;
    const road: THREE.BufferGeometry[] = [paint(box(3.1, 0.02, 1.4, 0, 0.01, 0), COL.dark), paint(box(3.06, 0.006, 0.74, 0, 0.023, 0), 0x565e66), paint(box(3.06, 0.02, 0.26, 0, 0.03, 0.51), 0xb9b3a4), paint(box(3.06, 0.02, 0.26, 0, 0.03, -0.51), 0x86a878)];
    for (let i = 0; i < 7; i++) road.push(paint(box(0.24, 0.004, 0.02, -1.35 + i * 0.45, 0.027, 0.2), COL.white));
    f.solid(join(road));
    // 우리 차: 길이 0.9. 카메라(앞유리 위)·레이더(앞 범퍼)·라이다(지붕 위 통)
    f.solid(
      join([
        ...smallCar(0.9, COL.teal).map((g) => g.translate(-1.15, 0.026, 0)),
        paint(box(0.05, 0.035, 0.09, EYE[0]![0] - 0.02, EYE[0]![1] - 0.1, 0), COL.gold),
        paint(box(0.02, 0.05, 0.14, EYE[1]![0] + 0.01, EYE[1]![1] - 0.04, 0), COL.blue),
        paint(cylY(0.05, 0.03, -1.17, 0.4, 0, 20), COL.dark),
        paint(box(0.09, 0.05, 0.14, -1.275, 0.4, 0), COL.violet)
      ])
    );
    this.spin = f.solid(join([paint(cylY(0.042, 0.05, 0, 0, 0, 20), COL.black), paint(box(0.02, 0.03, 0.03, 0.04, 0, 0), 0xb98cff)]), -1.17, 0.44, 0);
    const [p, k, s] = SEEN;
    f.solid(
      join([
        ...personG(0.38, COL.orange).map((g) => g.translate(p![0], 0.04, p![2] + 0.12)),
        ...smallCar(0.62, COL.red).map((g) => g.translate(k![0], 0.026, k![2] - 0.04)),
        paint(cylY(0.012, 0.6, s![0], 0.32, s![2] - 0.12, 10), COL.steel),
        paint(cylZ(0.1, 0.012, s![0], 0.6, s![2] - 0.11, 28).rotateY(0), COL.red),
        paint(cylZ(0.076, 0.016, s![0], 0.6, s![2] - 0.11, 28), COL.white),
        ...[-0.9, 0.1, 1.3].flatMap((x) => [paint(cylY(0.018, 0.2, x, 0.14, -0.55, 8), COL.woodDark), paint(ball(0.11, x, 0.3, -0.55, 12), 0x4f8f56)])
      ])
    );
    this.beams = HUE.map((h, i) => new Dots(f.g, 70, i === 2 ? 0.009 : 0.011, h));
    this.rain = new Dots(f.g, 150, 0.006, 0xcfe4f4, 0.8);
    this.veilM = new THREE.MeshBasicMaterial({ color: 0x0a1230, transparent: true, opacity: 0, depthWrite: false });
    this.veil = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.95, 1.4).translate(0, 0.51, 0), this.veilM);
    this.veil.renderOrder = 4;
    f.g.add(this.veil);
    this.sun = new THREE.Mesh(join([paint(new THREE.CircleGeometry(0.13, 32), 0xfff2b0), ...Array.from({ length: 10 }, (_, i) => paint(box(0.09, 0.016, 0.004, 0.2, 0, 0).rotateZ((i * Math.PI) / 5), 0xffe07a))]), c.P.get('now:sun', () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide })));
    this.sun.position.set(1.42, 0.92, -0.3);
    f.g.add(this.sun);
    // 해를 받치는 가는 막대(떠 있지 않게)
    const pole = f.solid(paint(rodG([1.42, 0.03, -0.32], [1.42, 0.86, -0.32], 0.008), COL.steel));
    pole.name = 'sunPole';
    this.sun.userData.pole = pole;
    // 알아낸 것 둘레의 네모 테
    this.marks = new THREE.Group();
    f.g.add(this.marks);
    const ring: THREE.BufferGeometry[] = [];
    const frame = (x: number, y: number, z: number, w: number, h: number): void => {
      for (const d of [-1, 1]) ring.push(paint(box(w, 0.012, 0.012, x, y + (d * h) / 2, z), 0x5eea8a), paint(box(0.012, h, 0.012, x + (d * w) / 2, y, z), 0x5eea8a));
    };
    frame(p![0], 0.24, p![2] + 0.22, 0.22, 0.46);
    frame(k![0], 0.15, 0.13, 0.72, 0.34);
    frame(s![0], 0.6, s![2] - 0.08, 0.27, 0.27);
    this.marks.add(new THREE.Mesh(join(ring), c.P.get('now:mark', () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }))));
    const L = X.labels;
    f.tags(f.g, [[L.person, p![0], 0.045, 0.72], [L.car, k![0], 0.045, 0.72], [L.sign, s![0], 0.8, -0.4]], 0.045);
    f.tags(f.g, [[L.cam, -0.72, 0.56, 0.05], [L.radar, -0.62, 0.045, 0.72], [L.lidar, -1.18, 0.6, 0.05], [L.brain, -1.42, 0.5, 0.05]], 0.042);
    DEV.report[SENSE.id] = () => ({ weather: this.weather, on: this.on, seen: this.seen, got: this.got, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const weather = picks(b, 'weather', X.weather, 0, (i) => this.act(() => this.setWeather(i), true));
    const row = el('div', 'nwl-pick');
    const tips: HTMLElement[] = [];
    const sens = X.sensors.map((t, i) => {
      const q = btn('', `sensor${i}`, () => this.act(() => this.flip(i), true), '');
      const tip = el('small', '', X.weak);
      q.append(el('span', '', t), tip);
      tips.push(tip);
      row.appendChild(q);
      return q;
    });
    b.appendChild(row);
    addRow(b, btn(X.look, 'look', () => this.act(() => this.scan(), true), 'mk-btn mk-btn-primary'));
    const rows = X.row.map(() => {
      const q = el('p', 'nwl-count');
      b.appendChild(q);
      return q;
    });
    const todo = new Todo(b, X.todo);
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { weather, sens, tips, todo, rows, ask };
  }
  protected extra(p: ExpPanel): void {
    const t = el('table', 'nwl-table');
    t.appendChild(el('caption', '', TEXT.levels.title));
    for (const [a, q] of TEXT.levels.rows) {
      const r = el('tr');
      r.append(el('th', '', a), el('td', '', q));
      t.appendChild(r);
    }
    p.body.appendChild(t);
  }
  protected sync(): void {
    const w = this.weather;
    this.veilM.opacity = [0, 0.5, 0.34, 0][w]!;
    this.veilM.color.setHex(w === 1 ? 0x0a1230 : 0xc8d2da);
    this.veil.visible = w === 1 || w === 2;
    this.sun.visible = w === 0 || w === 3;
    (this.sun.userData.pole as THREE.Object3D).visible = this.sun.visible;
    this.sun.scale.setScalar(w === 3 ? 1.7 : 0.8);
    this.marks.visible = !!this.seen && this.seen.shape >= 2 && this.seen.dist >= 2;
    const u = this.ui;
    if (!u) return;
    u.weather.set(w);
    u.sens.forEach((b, i) => {
      b.classList.toggle('sel', this.on[i]!);
      b.setAttribute('aria-pressed', String(this.on[i]));
      show(u.tips[i]!, this.easy && WEAK[w]!.includes(i as never));
    });
    const word = (v: number): string => (v >= 2 ? X.yes : v === 1 ? X.half : X.no);
    [this.seen?.dist, this.seen?.shape].forEach((v, i) => setText(u.rows[i]!, v === undefined ? `${X.row[i]} —` : `${X.row[i]} — ${word(v)}`));
    this.got.forEach((g, i) => u.todo.set(i, g));
  }
  protected reset(): void {
    this.weather = 0;
    this.on = this.open ? [true, false, false] : [true, true, true];
    this.look = -1;
    this.seen = null;
    this.got = [false, false, false, false];
    this.asked = false;
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private clearSeen(): void {
    this.seen = null;
    this.look = -1;
    if (!this.done) this.res?.set('', '');
  }
  private setWeather(i: number): void {
    this.weather = i;
    this.clearSeen();
    this.sync();
  }
  private flip(i: number): void {
    this.on[i] = !this.on[i];
    this.clearSeen();
    this.sync();
  }
  private scan(): void {
    this.clearSeen();
    if (!this.on.some(Boolean)) {
      if (!this.done) this.res?.set('bad', X.none);
      return;
    }
    this.look = 0;
    this.sync();
  }
  private judge(): void {
    const w = this.weather;
    const sum = (t: number[][]): number => Math.min(2, t[w]!.reduce((a, v, i) => a + (this.on[i] ? v : 0), 0));
    this.seen = { shape: sum(SHAPE), dist: sum(DIST) };
    this.sync();
    if (this.done) return;
    if (this.seen.shape >= 2 && this.seen.dist >= 2) {
      this.got[w] = true;
      this.sync();
      const text = w === 2 ? X.fog : fill(X.got, { 날씨: X.weather[w]! });
      this.res?.set('info', text);
      if (!this.got.every(Boolean)) return;
      if (this.easy) this.finish(`${text} ${X.ok}`);
      else if (!this.asked) {
        this.asked = true;
        this.ui?.ask.show(X.ask);
      }
      return;
    }
    const why: string[] = [];
    if (this.seen.shape < 2) {
      if (this.on[0] && w === 1) why.push(X.bad.camDark);
      if (this.on[0] && w === 3) why.push(X.bad.camSun);
      if (this.on[0] && w === 2) why.push(X.bad.camFog);
      if (this.on[2] && w === 2) why.push(X.bad.lidarFog);
      if (!why.length) why.push(X.bad.radar);
    }
    if (this.seen.dist < 2) why.push(this.on[2] ? X.bad.lidarFog : X.bad.dist);
    this.res?.set('bad', `${[...new Set(why)].join(' ')} ${X.more}`);
  }
  private answer(i: number): void {
    const good = X.ask.ok.includes(i);
    this.ui?.ask.show(X.ask, good ? [i] : [], good ? -1 : i);
    if (good) this.finish(X.ask.why[i]!);
    else this.res?.set('bad', X.ask.why[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    const set = (a: boolean[]) => (): void => {
      this.on = [...a];
      this.clearSeen();
      this.sync();
    };
    const out: [number, () => void][] = [[0.6, set([true, true, false])], [1.2, () => this.scan()]];
    [1, 2, 3].forEach((w) => {
      const t = 1 + w * 5;
      out.push([t, () => this.setWeather(w)], [t + 0.8, set(w === 2 ? [true, true, true] : [false, true, true])], [t + 1.4, () => this.scan()]);
    });
    if (!this.easy) out.push([22, () => this.answer(2)]);
    return out;
  }
  tick(dt: number): void {
    this.flow += dt;
    this.spin.rotation.y += dt * 9;
    if (this.look >= 0) {
      this.look += dt;
      if (this.look > 1.7) {
        this.look = -1;
        this.judge();
      }
    }
    const w = this.weather;
    const live = this.look >= 0 || !this.open;
    this.beams.forEach((d, i) => {
      let n = 0;
      if (live && this.on[i]) {
        const [ex, ey, ez] = EYE[i]!;
        const weak = WEAK[w]!.includes(i as never);
        SEEN.forEach((t, q) => {
          for (let k = 0; k < 20; k++) {
            // 카메라는 빛이 물체에서 들어오기만 한다. 전파·레이저는 갔다가 되돌아온다
            const a = (k / 20 + this.flow * 0.5) % 1;
            const s = i === 0 ? 1 - a : a < 0.5 ? a * 2 : 2 - a * 2;
            if (weak && (i === 0 ? s > 0.45 && k % 2 : s > 0.55)) continue;
            const wob = i === 1 ? 0.018 * Math.sin(s * 40) : 0;
            const side = i === 0 ? 0 : a < 0.5 ? 0.012 : -0.012;
            d.put(n++, ex + (t[0] - 0.05 - ex) * s, ey + (t[1] - ey) * s + wob + side, ez + (t[2] - ez) * s + (q - 1) * 0.0);
          }
        });
      }
      d.show(n);
    });
    let r = 0;
    if (w === 2)
      for (let i = 0; i < 150; i++) {
        const y = 0.95 - ((i * 0.137 + this.flow * 0.9) % 0.92);
        this.rain.put(r++, -1.5 + ((i * 0.377) % 3), y, -0.65 + ((i * 0.233) % 1.3));
      }
    this.rain.show(r);
  }
}

export function buildSensors(f: Frame): Part {
  const l = new SenseLab(f);
  l.mount({ dist: 3.3, h: 0.95, look: 0.38, notes: X.notes, wide: 1.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
