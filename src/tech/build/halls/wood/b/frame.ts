// wood-frame 한옥의 뼈대와 짓는 차례 — 일곱 일을 차례로 올린다. 기둥은 그렝이질 다섯 걸음으로 주춧돌에 꼭 맞춘다.
// 지붕까지 올리면 무게의 길(노란 구슬)이 서까래 → 도리 → 보 → 기둥 → 주춧돌 → 땅으로 끊기지 않고 흐른다. 3량과 5량을 바꿔 볼 수 있다.

import * as THREE from 'three';
import { btn, ease, el, type Part } from '../common';
import { FRAME, FRAME_CARDS, UI } from '../data';
import { AskRun, DEV, Lab, blinkOnly, cards, picks, show, type Frame, type Picks, type Step } from '../kit';
import { STEPS, X_FRAME as X } from '../labs';
import { Arrows, Beads, C_LOAD, COL, box, cylY, cylZ, join, paint, rodG, slab, type V3 } from '../mech';

const PX = 0.72;
const PZ = 0.5;
const STONE = 0.09;
/** 주춧돌 윗면이 기운 정도(x, z 쪽) */
const TA = 0.32;
const TB = -0.18;
const PR = 0.047;
const BEAM = 0.66;
const BH = 0.09;
const EY = BEAM + BH / 2 + 0.035;
const R3 = 1.14;
const M5: [number, number] = [0.36, 0.91];
const R5 = 1.17;
const TIP = 1.12;

/** 밑면이 기운 기둥(주춧돌 윗면과 꼭 맞는다) */
function postG(x: number, z: number, top: number, flat: boolean): THREE.BufferGeometry {
  const y0 = STONE + (flat ? PR * Math.hypot(TA, TB) : 0);
  const g = new THREE.CylinderGeometry(PR, PR, top - y0, 20).translate(0, (top + y0) / 2, 0);
  if (!flat) {
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < y0 + 1e-4) p.setY(i, STONE + TA * p.getX(i) + TB * p.getZ(i));
    g.computeVertexNormals();
  }
  return paint(g.translate(x, 0, z), COL.wood);
}

/** 윗면이 기운 주춧돌 */
function stoneG(x: number, z: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.105, 0.125, STONE, 9).translate(0, STONE / 2, 0);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > STONE - 1e-4) p.setY(i, STONE + TA * p.getX(i) + TB * p.getZ(i));
  g.computeVertexNormals();
  return paint(g.translate(x, 0.0, z), COL.stone);
}

/** 서까래 하나(두 점은 도리의 가운데): 도리 위에 얹히게 올린다 */
const lift = (a: [number, number], b: [number, number], d: number): [[number, number], [number, number]] => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  const s = ny < 0 ? -1 : 1;
  return [
    [a[0] + nx * d * s, a[1] + ny * d * s],
    [b[0] + nx * d * s, b[1] + ny * d * s]
  ];
};
const along = (a: [number, number], b: [number, number], x: number): [number, number] => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];

class FrameLab extends Lab {
  private step = 0;
  /** 그렝이질 걸음(−1 = 하지 않는 중) */
  private g = -1;
  private kind = 0;
  private drop: number[] = STEPS.map(() => 0);
  private sets: THREE.Group[][] = [];
  private raw: THREE.Mesh;
  private ink: THREE.Mesh;
  private plumb: THREE.Mesh;
  private mark: THREE.Mesh;
  private rawY = 0.25;
  private arrows: Arrows;
  private beads: Beads;
  private asks = new AskRun(X.asks);
  private ui: { steps: Picks; gBox: HTMLElement; g: HTMLButtonElement[]; kind: Picks } | null = null;

  constructor(f: Frame) {
    super(f, FRAME, X);
    f.still(paint(box(3.0, 0.02, 1.66, 0, 0.01, 0), COL.soil));
    const L = X.labels;
    const posts: [number, number][] = [[-PX, -PZ], [PX, -PZ], [-PX, PZ], [PX, PZ]];
    const mk = (list: THREE.BufferGeometry[], tags: [string, number, number, number][] = []): THREE.Group => {
      const q = new THREE.Group();
      q.add(new THREE.Mesh(join(list), f.c.M.vc));
      if (tags.length) f.tags(q, tags);
      f.g.add(q);
      return q;
    };
    const both = (q: THREE.Group): THREE.Group[] => [q, q];
    this.sets[0] = both(mk(posts.map(([x, z]) => stoneG(x, z).translate(0, 0.02, 0)), [[L.stone, PX + 0.32, 0.08, PZ + 0.12]]));
    this.sets[1] = both(mk(posts.map(([x, z]) => postG(x, z, BEAM - BH / 2, false).translate(0, 0.02, 0)), [[L.post, PX + 0.24, 0.42, PZ + 0.08]]));
    this.sets[2] = both(mk([-PZ, PZ].map((z) => paint(box(PX * 2 + 0.2, BH, 0.08, 0, BEAM + 0.02, z), COL.woodLight)), [[L.beam, -0.42, BEAM + 0.02, PZ + 0.1]]));
    // 도리와 마룻대(짧은 기둥까지)
    const Y = 0.02;
    const pur = (x: number, y: number): THREE.BufferGeometry => paint(cylZ(0.035, 1.36, x, y + Y, 0, 14), COL.woodDark);
    const top = BEAM + BH / 2;
    const k3: THREE.BufferGeometry[] = [pur(-PX, EY), pur(PX, EY), pur(0, R3)];
    const k5: THREE.BufferGeometry[] = [pur(-PX, EY), pur(PX, EY), pur(0, R5), pur(-M5[0], M5[1]), pur(M5[0], M5[1])];
    for (const z of [-PZ, PZ]) {
      k3.push(paint(box(0.08, R3 - 0.035 - top, 0.07, 0, (R3 - 0.035 + top) / 2 + Y, z), COL.wood));
      const by = M5[1] - 0.035 - 0.07; // 위쪽 짧은 보의 밑면
      for (const s of [-1, 1]) k5.push(paint(box(0.07, by - top, 0.07, s * M5[0], (by + top) / 2 + Y, z), COL.wood));
      k5.push(paint(box(M5[0] * 2 + 0.14, 0.07, 0.075, 0, by + 0.035 + Y, z), COL.woodLight));
      k5.push(paint(box(0.08, R5 - 0.035 - by - 0.07, 0.07, 0, (R5 - 0.035 + by + 0.07) / 2 + Y, z), COL.wood));
    }
    this.sets[3] = [
      mk(k3, [[L.purlin, PX + 0.24, EY + 0.02, PZ + 0.22], [L.ridge, 0, R3 + 0.15, PZ + 0.22]]),
      mk(k5, [[L.purlin, PX + 0.24, EY + 0.02, PZ + 0.22], [L.ridge, 0, R5 + 0.15, PZ + 0.22], [L.short, 0.0, 0.79, PZ + 0.1]])
    ];
    // 서까래와 지붕
    const eave3 = along([0, R3], [PX, EY], TIP);
    const eave5 = along(M5, [PX, EY], TIP);
    const runs: [[number, number], [number, number]][][] = [[[[0, R3], eave3]], [[[0, R5], M5], [M5, eave5]]];
    this.sets[4] = runs.map((rs) => {
      const g: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 9; i++)
        for (const s of [-1, 1])
          for (const [a, b] of rs) {
            const [p, q] = lift(a, b, 0.054);
            const z = -0.6 + i * 0.15;
            g.push(paint(rodG([s * p[0], p[1] + Y, z], [s * q[0], q[1] + Y, z], 0.018, 8), COL.wood));
          }
      return mk(g, [[L.rafter, -0.86, 0.98, 0.72]]);
    });
    this.sets[5] = runs.map((rs) => {
      const g: THREE.BufferGeometry[] = [];
      for (const s of [-1, 1])
        for (const [a, b] of rs) {
          const [p, q] = lift(a, b, 0.0735);
          const [p2, q2] = lift(a, b, 0.115);
          g.push(paint(slab([[s * p[0], p[1] + Y], [s * q[0], q[1] + Y], [s * q2[0], q2[1] + Y], [s * p2[0], p2[1] + Y]], 0.68, -0.35), COL.tile));
          const [p3, q3] = lift(a, b, 0.118);
          for (let i = 0; i < 6; i++) g.push(paint(rodG([s * p3[0], p3[1] + Y, -0.65 + i * 0.12], [s * q3[0], q3[1] + Y, -0.65 + i * 0.12], 0.02, 8), COL.tileLight));
        }
      const ry = rs[0]![0][1];
      g.push(paint(box(0.12, 0.09, 0.7, 0, ry + 0.145 + Y, -0.35), COL.tileDark));
      return mk(g);
    });
    const wall: THREE.BufferGeometry[] = [paint(box(PX * 2 - 2 * PR, 0.36, 0.03, 0, 0.42 + Y, -PZ), COL.plaster), paint(box(PX * 2 - 2 * PR, 0.03, 0.04, 0, 0.235 + Y, -PZ), COL.woodDark)];
    // 마루: 기둥 사이에 귀틀과 널
    for (const z of [-0.41, 0.41]) wall.push(paint(box(PX * 2 - 0.12, 0.05, 0.06, 0, 0.2, z), COL.woodDark));
    for (const z of [-0.41, 0.41]) for (const x of [-0.5, 0.5]) wall.push(paint(box(0.05, 0.155, 0.05, x, 0.0975, z), COL.woodDark));
    for (let i = 0; i < 10; i++) wall.push(paint(box(0.126, 0.022, 0.86, -0.585 + i * 0.13, 0.236, 0), i % 2 ? COL.wood : COL.woodLight));
    this.sets[6] = both(mk(wall));
    // 그렝이질에서만 보이는 것: 밑이 판판한 긴 기둥 · 가운데 먹선 · 다림줄 · 그은 선
    const S = new THREE.Group();
    f.g.add(S);
    const own = (list: THREE.BufferGeometry[]): THREE.Mesh => {
      const m = new THREE.Mesh(join(list), f.c.M.vc);
      S.add(m);
      return m;
    };
    this.raw = own(posts.map(([x, z]) => postG(x, z, BEAM - BH / 2 + 0.03, true).translate(0, 0.02, 0)));
    this.ink = own(posts.map(([x, z]) => paint(box(0.006, 0.5, 0.004, x, 0.38, z + PR + 0.001), COL.dark)));
    this.plumb = own(posts.flatMap(([x, z]) => [paint(box(0.05, 0.008, 0.01, x + 0.075, 0.6, z + PR), COL.dark), paint(cylY(0.0025, 0.42, x + 0.1, 0.39, z + PR, 6), COL.dark), paint(new THREE.ConeGeometry(0.014, 0.04, 10).rotateX(Math.PI).translate(x + 0.1, 0.17, z + PR), COL.iron)]));
    this.mark = own(posts.map(([x, z]) => {
      // 주춧돌의 높낮이를 옮겨 그린 선(기둥을 감는 기운 고리)
      const g = new THREE.TorusGeometry(PR + 0.0015, 0.0035, 6, 32).rotateX(Math.PI / 2);
      const p = g.attributes.position!;
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + STONE + 0.055 + TA * p.getX(i) + TB * p.getZ(i));
      return paint(g.translate(x, 0, z), COL.dark);
    }));
    this.arrows = new Arrows(26, f.c.M.rod, [0, 0.7, 0], 1.7, 0.012);
    this.beads = new Beads(200, f.c.M.rod, [0, 0.7, 0], 1.7, 0.015);
    f.g.add(this.arrows.group, this.beads.mesh);
    DEV.report[FRAME.id] = () => ({ step: this.step, g: this.g, kind: this.kind, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement): void {
    const steps = picks(b, 'step', STEPS, -1, (i) => this.act(() => this.place(i)), X.head);
    const gBox = el('div');
    gBox.appendChild(el('p', 'wdh-sec', X.gHead));
    const row = el('div', 'wdh-pick');
    const g = X.gSteps.map((t, i) => btn(`${i + 1}. ${t}`, `g${i}`, () => this.act(() => this.scribe(i)), ''));
    g.forEach((q) => (q.style.flex = '1 1 100%'));
    row.append(...g);
    gBox.appendChild(row);
    b.appendChild(gBox);
    const kind = picks(b, 'kind', X.kinds, 0, (i) => this.act(() => this.setKind(i), true), X.kindHead);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.ui = { steps, gBox, g, kind };
  }
  protected reset(): void {
    this.step = this.open ? 0 : STEPS.length;
    this.kind = this.open ? 0 : 1;
    this.g = -1;
    this.rawY = 0.25;
    this.drop = STEPS.map(() => (this.open ? 0.4 : 0));
    this.asks.reset();
  }
  protected closed(): void {
    this.ui = null;
  }
  private setKind(i: number): void {
    this.kind = i;
    this.res?.set('info', (this.step < 4 ? X.kindPlan : X.kindTell)[i]!);
  }
  private place(i: number): void {
    if (this.g >= 0) return void this.res?.set(i <= 1 ? 'info' : 'bad', X.gBusy);
    if (i < this.step) return void this.res?.set('info', X.already);
    if (i > this.step) return void this.res?.set('bad', X.why[i]!);
    if (i === 1) {
      this.g = 0;
      this.res?.set('info', X.gStart);
      return;
    }
    this.up(i);
  }
  private up(i: number): void {
    this.step = i + 1;
    if (this.step < STEPS.length) return void this.res?.set('info', X.placed[i]!);
    if (this.easy || this.showing) this.finish(X.ok);
    else this.res?.set('info', X.ok);
  }
  private scribe(i: number): void {
    // 시범이 만든 모습에서 누르면 처음으로 돌아와 기둥이 없다
    if (this.g < 0) return;
    if (i < this.g) return void this.res?.set('info', X.already);
    if (i > this.g) return void this.res?.set('bad', X.gWrong[this.g + 1 === i ? i : this.g + 1] || X.gWrong[1]!);
    this.g++;
    if (this.g < X.gSteps.length) return void this.res?.set('info', X.gTell[i]!);
    this.g = -1;
    this.drop[1] = 0;
    this.step = 2;
    this.res?.set('info', `${X.gTell[i]!} ${X.placed[1]!}`);
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (this.asks.over) this.finish(`${r.why} ${X.okAsk}`);
    else this.res?.set(r.ok ? 'info' : 'bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.steps.buttons.forEach((q, i) => {
      q.className = i < this.step ? 'good' : i === 1 && this.g >= 0 ? 'sel' : '';
      q.setAttribute('aria-pressed', String(i < this.step));
    });
    show(u.gBox, this.g >= 0);
    u.g.forEach((q, i) => (q.className = i < this.g ? 'good' : ''));
    u.kind.set(this.kind);
    const hint = this.easy && !this.showing && !this.done;
    blinkOnly([...u.steps.buttons, ...u.g], !hint ? null : this.g >= 0 ? u.g[this.g] : u.steps.buttons[this.step]);
    this.asks.view(!this.easy && !this.showing && this.step === STEPS.length);
  }
  protected demoSteps(): Step[] {
    const s: Step[] = [[0.6, () => this.place(0)], [2.0, () => this.place(1)]];
    X.gSteps.forEach((_, i) => s.push([3.6 + i * 1.7, () => this.scribe(i)]));
    let t = 13.0;
    for (let i = 2; i < STEPS.length; i++, t += 1.9) s.push([t, () => this.place(i)]);
    s.push([t + 2.4, () => (this.kind = 1)], [t + 5.5, () => undefined]);
    return s;
  }
  tick(dt: number, t: number): void {
    const { step, g, kind } = this;
    this.sets.forEach((pair, i) => {
      const on = i < step;
      this.drop[i] = on ? ease(this.drop[i]!, 0, dt, 5) : 0.4;
      pair[0]!.visible = pair[1]!.visible = false;
      const q = pair[kind]!;
      q.visible = on;
      q.position.y = this.drop[i]!;
    });
    const S = g >= 0;
    this.rawY = ease(this.rawY, g >= 2 ? 0 : 0.25, dt, 5);
    this.raw.visible = S;
    this.raw.position.y = this.rawY;
    this.ink.visible = g >= 1;
    this.ink.position.y = this.rawY;
    this.plumb.visible = g >= 3;
    this.mark.visible = g >= 4;
    // 무게의 길과 힘의 화살표: 지붕을 덮은 뒤
    const on = step >= 6;
    const y0 = 0.02;
    this.arrows.begin();
    this.beads.begin();
    if (on) {
      const ridge = kind ? R5 : R3;
      for (const s of [-1, 1]) {
        for (const x of [0.25, 0.6, 0.95]) {
          const y = (kind ? (x < M5[0] ? along([0, R5], M5, x) : along(M5, [PX, EY], x)) : along([0, R3], [PX, EY], x))[1] + 0.17;
          this.arrows.add([s * x, y + 0.2, -0.05], [s * x, y + 0.02, -0.05], C_LOAD);
        }
        this.arrows.pair([s * PX, 0.13, PZ + 0.02], [s * PX, 0.58, PZ + 0.02], -1, 0.05);
      }
      // 보: 위는 눌리고(마주 봄) 아래는 당겨진다(벌어짐)
      this.arrows.pair([-0.34, BEAM + 0.055, PZ], [0.34, BEAM + 0.055, PZ], -1, 0.06, 0.8);
      this.arrows.pair([-0.34, BEAM - 0.015, PZ], [0.34, BEAM - 0.015, PZ], 1, 0.06, 0.8);
      const fz = PZ + 0.05;
      for (const s of [-1, 1]) {
        const foot: V3[] = [[s * PX, BEAM + y0, fz], [s * PX, STONE + y0, fz + 0.01], [s * PX, 0.03, fz + 0.09]];
        const P = (x: number, y: number): V3 => [s * x, y + y0, fz];
        if (kind) {
          this.beads.flow([P(0.62, along(M5, [PX, EY], 0.62)[1] + 0.05), P(PX, EY), ...foot], t, 0.075, 0.2);
          this.beads.flow([P(0.12, along([0, R5], M5, 0.12)[1] + 0.05), P(M5[0], M5[1]), P(M5[0], BEAM), ...foot], t, 0.075, 0.2);
        } else {
          this.beads.flow([P(0.3, along([0, R3], [PX, EY], 0.3)[1] + 0.05), P(PX, EY), ...foot], t, 0.075, 0.2);
          this.beads.flow([P(0, ridge), P(0, BEAM), ...foot], t, 0.075, 0.2);
        }
      }
    }
    this.arrows.end();
    this.beads.end();
  }
  protected extra(b: HTMLElement): void {
    cards(b, FRAME_CARDS);
  }
}

export function buildFrame(f: Frame): Part {
  const lab = new FrameLab(f);
  lab.mount({ dist: 2.9, h: 0.95, look: 0.62, side: -0.85, legend: UI.load, notes: ['simple', 'size', '뒤쪽 반만 지붕을 덮어 속을 보였어요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
