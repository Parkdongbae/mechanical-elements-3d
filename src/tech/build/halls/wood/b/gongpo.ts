// wood-gongpo 공포 — 기둥 셋 위에 공포의 꼴(없음 · 익공 · 주심포 · 다포)을 끼우고 처마를 앞으로 내민다.
// 공포가 처마 밑의 바깥 도리를 받치고, 그 무게를 기둥으로 모은다. 받칠 수 없으면 처마 끝이 조금 처지고 까닭을 말한다(무너지는 장면 없음).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { ease, photoStand, type Part } from '../common';
import { GONGPO, GONGPO_CARDS, UI, fill } from '../data';
import { AskRun, DEV, Lab, Todo, bar, cards, picks, show, slide, type Bar, type Frame, type Picks, type Slide, type Step } from '../kit';
import { X_GONGPO as X } from '../labs';
import { GONGPO_REACH } from '../force';
import { Arrows, Beads, C_IDLE, C_LOAD, C_WOOD, COL, Rods, box, cylX, cylY, join, paint, slab, type V3 } from '../mech';

/** 모형의 가운데(오른쪽에 사진을 세운다)와 기둥 사이 */
const OX = -0.32;
const GAP = 0.9;
const POSTS = [OX - GAP, OX, OX + GAP];
/** 다포만: 기둥 사이의 공포 자리 */
const BETWEEN = [OX - 0.6, OX - 0.3, OX + 0.3, OX + 0.6];
const LONG = 2.2;
const Z0 = -0.28;
/** 기둥머리 가로 나무(평방) 윗면 */
const HEAD = 0.98;
/** 공포 위(도리 밑) */
const CAP = 1.18;
/** 처마 단계마다 서까래 끝이 나온 거리 */
const OUT = [0.12, 0.34, 0.56, 0.78];
/** 꼴마다 바깥 도리를 받치는 거리(기둥에서) */
const ARM = [0, 0.21, 0.42, 0.42];
/** 기둥 위 도리를 공포보다 이만큼 높인다(지붕이 앞으로 낮아져도 바깥 도리가 공포 끝에 얹히게) */
const RISE = 0.16;
/** 기둥 자리에서 서까래 가운데의 높이 */
const RIDE = CAP + RISE + 0.09;
const N = 17;
const SLOPE = 0.42;
const NONE = 0;
const JU = 2;
const DA = 3;

/** 공포 하나(기둥 가운데 = 원점, y = 0 이 평방 윗면). 조각은 서로 맞닿게만 쌓는다 */
function unit(kind: number, x: number): THREE.BufferGeometry[] {
  const H = CAP - HEAD;
  const g: THREE.BufferGeometry[] = [paint(slab([[-0.045, 0], [0.045, 0], [0.065, 0.05], [-0.065, 0.05]], 0.12), COL.woodLight)];
  if (kind === 1) {
    // 익공: 앞으로 내민 새 날개 꼴 부재 하나
    g.push(paint(slab([[-0.14, 0.05], [0.19, 0.05], [0.29, 0.1], [0.22, H], [-0.14, H]], 0.05).rotateY(-Math.PI / 2), COL.wood));
    // 바깥 도리에 닿는 받침
    g.push(paint(box(0.05, 0.088, 0.05, 0, H + 0.044, ARM[1]!), COL.woodLight));
  } else {
    const h = (H - 0.05) / 2;
    for (let k = 0; k < 2; k++) {
      const y = 0.05 + k * h;
      // 다포는 옆 공포와 부딪치지 않게 좁다
      const w = kind === DA ? 0.18 + k * 0.09 : 0.26 + k * 0.14;
      const arm = 0.24 + k * 0.22;
      // 좌우로 놓는 부재와 앞뒤로 내미는 부재(교차하는 곳은 앞뒤 부재를 끊어 맞댄다)
      g.push(paint(box(w, h * 0.62, 0.05, 0, y + h * 0.31, 0), COL.wood));
      g.push(paint(box(0.05, h * 0.62, arm - 0.025, 0, y + h * 0.31, 0.025 + (arm - 0.025) / 2), COL.woodDark), paint(box(0.05, h * 0.62, 0.12, 0, y + h * 0.31, -0.085), COL.woodDark));
      // 위에 얹는 작은 받침
      for (const [dx, dz] of [[-w / 2 + 0.028, 0], [w / 2 - 0.028, 0], [0, arm - 0.03], [0, 0]] as const) g.push(paint(box(0.055, h * 0.38, 0.055, dx, y + h * 0.81, dz), COL.woodLight));
    }
  }
  return g.map((q) => q.translate(x, 0, 0));
}

class GongpoLab extends Lab {
  private kind = 0;
  private out = 0;
  private did = [false, false, false];
  private reach = OUT[0]!;
  private sag = 0;
  private sets: THREE.Mesh[];
  private tag: THREE.Mesh;
  private rafters: Rods;
  private purlin: THREE.Mesh;
  private roof: THREE.Mesh;
  private arrows: Arrows;
  private beads: Beads;
  private asks = new AskRun(X.asks);
  private ui: { todo: Todo; kind: Picks; out: Slide; count: Bar } | null = null;

  constructor(f: Frame) {
    super(f, GONGPO, X);
    const g: THREE.BufferGeometry[] = [paint(box(2.9, 0.03, 1.3, 0, 0.015, 0), COL.stoneLight)];
    for (const x of POSTS) g.push(paint(cylY(0.09, 0.05, x, 0.055, Z0, 16), COL.stone), paint(cylY(0.055, HEAD - 0.18, x, 0.08 + (HEAD - 0.18) / 2, Z0, 18), COL.wood));
    // 기둥머리를 잇는 가로 나무 둘(창방·평방)
    for (let i = 0; i < 2; i++) g.push(paint(box(GAP, 0.06, 0.05, OX + (i - 0.5) * GAP, HEAD - 0.07, Z0), COL.woodLight));
    g.push(paint(box(2.1, 0.04, 0.14, OX, HEAD - 0.02, Z0), COL.wood));
    // 벽(기둥 사이)
    for (let i = 0; i < 2; i++) g.push(paint(box(GAP - 0.11, HEAD - 0.13, 0.025, OX + (i - 0.5) * GAP, 0.03 + (HEAD - 0.13) / 2, Z0 - 0.01), COL.plaster));
    f.still(join(g));
    const at = (list: THREE.BufferGeometry[]): THREE.Mesh => f.solid(join(list), 0, HEAD, Z0);
    // 없음: 도리를 받치는 짧은 토막만
    this.sets = [
      at(POSTS.map((x) => paint(box(0.09, CAP - HEAD, 0.1, x, (CAP - HEAD) / 2, 0), COL.woodLight))),
      at(POSTS.flatMap((x) => unit(1, x))),
      at(POSTS.flatMap((x) => unit(2, x))),
      at([...POSTS, ...BETWEEN].flatMap((x) => unit(3, x)))
    ];
    // 기둥 위 도리(늘 있다)와 바깥 도리(공포가 받친다)
    f.still(paint(box(LONG - 0.1, 0.04, 0.05, OX, CAP + 0.02, Z0), COL.wood));
    f.still(join(POSTS.map((x) => paint(box(0.07, RISE - 0.04, 0.06, x, CAP + 0.04 + (RISE - 0.04) / 2, Z0), COL.woodLight))));
    f.still(paint(cylX(0.035, LONG, OX, CAP + RISE + 0.035, Z0, 14), COL.woodDark));
    this.purlin = f.solid(paint(cylX(0.026, LONG, OX, 0, 0, 12), COL.woodDark));
    this.rafters = new Rods(N, f.c.M.bar, [0, 1, 0], 2);
    // 지붕은 왼쪽 반만 덮어 서까래와 공포가 보이게 한다
    this.roof = f.solid(paint(box(LONG / 2, 0.03, 1, OX - LONG / 4, 0, 0.5), COL.tile));
    this.arrows = new Arrows(24, f.c.M.rod, [0, 0.8, 0], 2, 0.013);
    this.beads = new Beads(190, f.c.M.rod, [0, 0.7, 0], 2, 0.015);
    f.g.add(this.rafters.mesh, this.arrows.group, this.beads.mesh);
    const L = X.labels;
    f.label(L.post, POSTS[0]! - 0.15, 0.4, Z0 + 0.14);
    this.tag = f.tags(f.g, [[L.gongpo, POSTS[0]! - 0.03, HEAD - 0.06, Z0 + 0.26]]);
    photoStand(f.c, f.slot, f.top, { lx: 1.17, lz: -0.3, y: 0.56, width: 0.54 });
    DEV.report[GONGPO.id] = () => ({ kind: this.kind, out: this.out, did: this.did, ask: this.asks.i, sag: this.sag, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const todo = new Todo(b, X.todo);
    const kind = picks(b, 'kind', X.kinds, 0, (i) => this.act(() => ((this.kind = i), this.look())), X.head);
    const out = slide(p, 'out', { label: X.out, min: 0, max: 3, value: 0, format: (v) => X.outText[v]!, ends: X.outEnds, onInput: (v) => this.act(() => ((this.out = v), this.look())) });
    const count = bar(b, X.count);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.ui = { todo, kind, out, count };
  }
  protected reset(): void {
    this.kind = this.open ? NONE : DA;
    this.out = this.open ? 0 : 3;
    this.did = [false, false, false];
    this.asks.reset();
    if (!this.open) this.reach = OUT[3]!;
  }
  protected closed(): void {
    this.ui = null;
  }
  private get bad(): boolean {
    return this.out > GONGPO_REACH[this.kind]!;
  }
  private look(): void {
    const { kind, out, bad } = this;
    if (out === 0) return void this.res?.set('info', X.zero);
    if (bad) {
      if (kind === NONE && out === 3) this.did[0] = true;
      return void this.res?.set('bad', kind === NONE ? X.none : X.ikFar);
    }
    if (out < 3) return void this.res?.set('info', X.near);
    this.did[kind === JU ? 1 : 2] = true;
    if ((this.easy || this.showing) && this.did.every(Boolean)) return this.finish(X.ok);
    this.res?.set('info', kind === JU ? X.ju : X.da);
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (this.asks.over) this.finish(`${r.why} ${X.ok}`);
    else this.res?.set(r.ok ? 'info' : 'bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    show(u.todo.root, this.easy);
    u.todo.set(this.did);
    u.kind.set(this.kind);
    u.out.set(this.out);
    const n = this.kind === NONE ? 0 : this.kind === DA ? 7 : 3;
    u.count.set(n / 7, fill(X.countFmt, { 수: n }), 'rgba(80,170,110,.7)');
    this.asks.view(!this.easy && !this.showing && this.did[2]!);
  }
  protected demoSteps(): Step[] {
    const kind = (i: number) => (): void => {
      this.kind = i;
      this.look();
    };
    const out = (i: number) => (): void => {
      this.out = i;
      this.look();
    };
    return [[0.6, out(1)], [2.6, out(3)], [6.0, kind(1)], [9.0, kind(JU)], [12.6, kind(DA)]];
  }
  tick(dt: number, t: number): void {
    this.reach = ease(this.reach, OUT[this.out]!, dt, 5);
    this.sag = ease(this.sag, this.bad ? 1 : 0, dt, 4);
    this.sets.forEach((m, i) => (m.visible = i === this.kind));
    this.tag.visible = this.kind !== NONE;
    const arm = ARM[this.kind]!;
    const zp = Z0 + arm;
    const sl = SLOPE;
    // 서까래: 기둥 위 도리에서 앞으로 내려온다. 받칠 곳이 멀면 끝이 조금 처진다
    const yAt = (z: number): number => {
      const d = z - Z0;
      const over = Math.max(0, d - arm);
      return RIDE - sl * d - this.sag * over * over * 0.42;
    };
    const zTip = Z0 + this.reach;
    for (let i = 0; i < N; i++) {
      const x = OX - LONG / 2 + 0.05 + (i * (LONG - 0.1)) / (N - 1);
      const zb = Z0 - 0.3;
      this.rafters.set(i, [x, RIDE + sl * 0.3, zb], [x, yAt(zTip), zTip], 0.02, this.bad ? C_IDLE : C_WOOD);
    }
    this.purlin.visible = this.kind !== NONE && this.reach > arm - 0.02;
    this.purlin.position.set(0, yAt(zp) - 0.048, zp);
    // 지붕 판(서까래 위)
    const a: V3 = [0, RIDE + sl * 0.3 + 0.038, Z0 - 0.3];
    const [ty, tz] = [yAt(zTip) + 0.038, zTip + 0.02];
    this.roof.position.set(...a);
    this.roof.rotation.x = Math.atan2(a[1] - ty, tz - a[2]);
    this.roof.scale.z = Math.hypot(a[1] - ty, tz - a[2]);
    this.arrows.begin();
    this.beads.begin();
    if (this.reach > 0.25 || !this.open) {
      const ze = Z0 + Math.max(0.2, this.reach - 0.08);
      for (const x of [-0.95, -0.57, -0.19, 0.19, 0.57, 0.95].map((q) => OX + q)) this.arrows.add([x, yAt(ze) + 0.32, ze], [x, yAt(ze) + 0.07, ze], C_LOAD);
      for (const x of POSTS) this.arrows.pair([x, 0.2, Z0 + 0.04], [x, 0.76, Z0 + 0.04], -1, 0.06);
      // 무게의 길: 처마 → 바깥 도리 → 공포 → (다포: 가로 나무를 따라) → 기둥 → 땅
      if (!this.bad) {
        const units = this.kind === DA ? [...POSTS, ...BETWEEN] : POSTS;
        const front = Z0 + 0.085;
        for (const x of units) {
          const to = POSTS.reduce((q, p) => (Math.abs(p - x) < Math.abs(q - x) ? p : q));
          const p: V3[] = [[x + 0.04, yAt(ze) + 0.02, ze], [x + 0.04, yAt(Math.min(zp, ze)) - 0.02, Math.min(zp, ze)], [x + 0.04, HEAD + 0.07, front]];
          if (to !== x) p.push([x, HEAD - 0.02, front], [to, HEAD - 0.02, front]);
          p.push([to, 0.08, Z0 + 0.075], [to, 0.04, Z0 + 0.16]);
          this.beads.flow(p, t, 0.07, 0.18);
        }
      }
    }
    this.arrows.end();
    this.beads.end();
  }
  protected extra(b: HTMLElement): void {
    cards(b, GONGPO_CARDS);
  }
}

export function buildGongpo(f: Frame): Part {
  const lab = new GongpoLab(f);
  lab.mount({ dist: 2.95, h: 0.62, look: 0.86, side: 1.0, legend: UI.load, pushOnly: true, notes: ['exp', 'simple', 'size', '지붕은 왼쪽 반만 덮어 속을 보였어요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
