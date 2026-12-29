// ★ stone-move 「큰 돌 옮기기」 — 둘째 구역 북쪽 마당(고인돌과 흙 비탈 진열) + 전용 장면 체험.
// 지레로 들기 → 끌어 옮기기 → 비탈로 올리기 → 흙 걷기. 필요한 힘(사람 몫)은 force.ts, 장면은 scene.ts, 글은 labs.ts 의 X_MOVE.
// 힘이 모자라거나 방법이 맞지 않으면 돌은 제자리에 있고(또는 조금 가다 멈추고) 그 까닭을 말한다. 다치거나 무너지는 모습은 그리지 않는다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { compileThen } from '../../../../shared/compileThen';
import { type Ctx, type Part, type View, B_COLOR, btn, clamp01, light, narrowK } from '../common';
import { MOVE, MOVE_CARDS, fill } from '../data';
import { ARMS, DRAG, RAMPS, ROAD, STONE, WAY, haul, leverNeed, rampNeed } from '../force';
import { DEV, Lab, TITLES, Todo, bar, cards, frameOf, picks, setText, show, type Bar, type Hint, type Picks, type Step } from '../kit';
import { X_MOVE as X } from '../labs';
import { COL, box, cylZ, paint, rock, slab } from '../mech';
import { ROOM_H, YARD_BACK, YARD_FRONT, YARD_W, YARD_X, type Slot } from '../zone';
import { MAX, MoveScene, ORIGIN, type Look } from './scene';

type Job = 'lift' | 'haul' | 'pull' | 'try';
interface Ui {
  stages: Todo;
  crew: { input: HTMLInputElement; set(v: number): void };
  parts: HTMLElement[];
  arm: Picks;
  press: HTMLButtonElement;
  road: Picks;
  smooth: HTMLButtonElement;
  way: Picks;
  haul: HTMLButtonElement;
  ramp: Picks;
  top: Picks;
  pull: HTMLButtonElement;
  dig: HTMLButtonElement;
  need: Bar;
  dist: Bar;
}

class MoveLab extends Lab {
  private stage = 0;
  private crew = 8;
  private arm = -1;
  private road: number = ROAD.FLAT;
  private way = -1;
  private ramp = -1;
  private top = -1;
  private dug = 0;
  private lift = 0;
  private gone = 0;
  private pulled = 0;
  private seat = 0;
  /** 지금 하는 일(null 이면 쉰다). 조금 가다 멈추는 일은 to 가 1 보다 작다 */
  private job: { k: Job; t: number; dur: number; to: number; why: string } | null = null;
  private ui: Ui | null = null;

  constructor(
    f: ReturnType<typeof frameOf>,
    readonly s: MoveScene
  ) {
    super(f, MOVE, X);
    DEV.report[MOVE.id] = () => ({ stage: this.stage, crew: this.crew, arm: this.arm, road: this.road, way: this.way, ramp: this.ramp, top: this.top, dug: this.dug, lift: this.lift, haul: this.gone, pull: this.pulled, seat: this.seat, job: this.job?.k ?? '', need: this.need });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const part = (): HTMLElement => {
      const d = document.createElement('div');
      b.appendChild(d);
      const inner = document.createElement('div');
      inner.style.cssText = 'display:flex;flex-direction:column;gap:9px';
      d.appendChild(inner);
      return inner;
    };
    const stages = new Todo(b, X.stages);
    const crew = p.slider({ label: X.crew, min: 4, max: MAX, step: 1, value: this.crew, format: (v) => fill(X.crewFmt, { 수: v }), onInput: (v) => this.act(() => this.setCrew(v)) });
    crew.input.dataset.k = 'crew';
    const go = (to: HTMLElement, text: string, k: string, f: () => void): HTMLButtonElement => {
      const q = btn(text, k, () => this.act(f, false, true), 'mk-btn mk-btn-primary');
      to.appendChild(q);
      return q;
    };
    const a = part();
    const arm = picks(a, 'arm', X.arm, (i) => this.act(() => this.choose(() => (this.arm = i))), X.armHead);
    const press = go(a, X.press, 'press', () => this.doPress());
    const c = part();
    // 둘째·셋째 단계의 고르기는 시범에 끼어들었을 때 첫 단계로 돌아가므로 고른 것을 남기지 않는다(undo)
    const later = (f: () => void) => this.act(() => this.choose(f), false, true);
    const road = picks(c, 'road', X.road, (i) => later(() => (this.road = i)), X.roadHead);
    const flat = btn(X.smooth, 'smooth', () => this.act(() => this.level(), false, true));
    c.appendChild(flat);
    const way = picks(c, 'way', X.way, (i) => later(() => (this.way = i)), X.wayHead);
    const pull1 = go(c, X.haul, 'haul', () => this.doHaul());
    const d = part();
    const ramp = picks(d, 'ramp', X.ramp, (i) => later(() => (this.ramp = i)), X.rampHead);
    const top = picks(d, 'top', X.top, (i) => later(() => (this.top = i)), X.topHead);
    const pull = go(d, X.pull, 'pull', () => this.doPull());
    const e = part();
    const dig = btn(X.dig, 'dig', () => this.act(() => this.doDig(), false, true), 'mk-btn mk-btn-primary');
    e.appendChild(dig);
    this.ui = { stages, crew, parts: [a, c, d, e], arm, press, road, smooth: flat, way, haul: pull1, ramp, top, pull, dig, need: bar(b, X.need), dist: bar(b, '') };
  }
  protected reset(): void {
    this.stage = 0;
    this.crew = this.easy ? 8 : 4;
    this.arm = this.way = this.ramp = this.top = -1;
    this.road = ROAD.FLAT;
    this.dug = 0;
    this.lift = this.gone = this.pulled = this.seat = 0;
    this.job = null;
    this.s.snap();
    this.look();
  }
  protected closed(): void {
    this.ui = null;
  }
  /** 단계마다 카메라가 그 일을 하는 곳을 본다 */
  view(): View {
    const [x, y, d] = ([[-4.1, 0.4, 4.4], [-2.6, 0.4, 5.2], [0.95, 0.4, 6.5], [2.5, 0.35, 3.8]] as const)[this.stage]!;
    const k = narrowK();
    return { pos: [ORIGIN.x + x, 0.35 + d * 0.5 * k, ORIGIN.z + d * k], target: [ORIGIN.x + x, y, ORIGIN.z] };
  }
  private look(): void {
    if (this.open) this.x?.focus(this.view(), 0.9);
  }
  private next(): void {
    this.stage++;
    this.look();
  }
  /** 지금 단계에 필요한 힘(사람 몫). 아직 고르지 않았으면 0 */
  private get need(): number {
    if (this.stage === 0) return this.arm < 0 ? 0 : leverNeed(ARMS[this.arm]!);
    if (this.stage === 1) return this.way < 0 ? 0 : haul(this.road, this.way).need;
    if (this.stage === 2) return this.ramp < 0 || this.top < 0 ? 0 : rampNeed(RAMPS[this.ramp]!, DRAG[this.top]!);
    return 0;
  }
  private setCrew(v: number): void {
    if (this.job) return this.info(X.busy);
    this.crew = v;
    this.res?.set('', '');
  }
  private choose(f: () => void): void {
    if (this.job) return this.info(X.busy);
    const key = (): string => `${this.arm}/${this.road}/${this.way}/${this.ramp}/${this.top}`;
    const was = key();
    f();
    // 이미 고른 것을 다시 누르면 까닭 글을 그대로 둔다
    if (was === key()) return;
    // 조금 가다 멈춘 썰매는 처음 자리로
    if (this.stage === 1) this.gone = 0;
    if (this.stage === 2) this.pulled = 0;
    this.res?.set('', '');
  }
  private run(k: Job, dur: number, to = 1, why = ''): void {
    this.job = { k, t: 0, dur, to, why };
    this.info(X.busy);
  }
  private doPress(): void {
    if (this.job) return this.info(X.busy);
    if (this.arm < 0) return this.info(X.armFirst);
    if (this.need > this.crew) return this.run('try', 1.4, 0, ARMS[this.arm]! <= 1 ? X.armFar : X.armFew);
    this.run('lift', 6.4);
  }
  private level(): void {
    if (this.job) return this.info(X.busy);
    if (this.road !== ROAD.ROUGH) return this.info(X.smoothNo);
    this.road = ROAD.FLAT;
    this.gone = 0;
    this.info(X.smoothed);
  }
  private doHaul(): void {
    if (this.job) return this.info(X.busy);
    if (this.way < 0) return this.info(X.wayFirst);
    this.gone = 0;
    const h = haul(this.road, this.way);
    if (h.stop === 'wetEarth') return this.bad(X.stop.wetEarth);
    if (h.stop) return this.run('haul', 1.8, 0.07, X.stop[h.stop]);
    // 적신 모래에서는 모래가 쌓이지 않는다 — 모자란 것은 사람뿐이다
    if (h.need > this.crew) return this.run('try', 1.4, 0, X.haulFew[this.way === WAY.WET ? 0 : this.road]!);
    this.run('haul', this.way === 0 ? 6.4 : 5);
  }
  private doPull(): void {
    if (this.job) return this.info(X.busy);
    if (this.ramp < 0 || this.top < 0) return this.info(X.rampFirst);
    this.pulled = 0;
    if (this.need > this.crew) return this.run('try', 1.4, 0, this.ramp === 0 ? X.steep : this.top === 2 ? X.rough : this.ramp === 2 ? X.pullLast : X.pullFew);
    this.run('pull', 7.5);
  }
  private doDig(): void {
    if (this.job) return this.info(X.busy);
    if (this.stage < 3) return this.bad(X.early);
    this.dug++;
    if (this.dug === 3) this.complete(X.ok);
    else this.info(X.dug);
  }
  protected sync(): void {
    const u = this.ui!;
    const all = this.dug === 3;
    u.stages.set([0, 1, 2, 3].map((i) => (i < 3 ? this.stage > i : all)));
    if (Number(u.crew.input.value) !== this.crew) u.crew.set(this.crew);
    u.parts.forEach((d, i) => show(d.parentElement!,i === 3 ? this.stage > 1 : i === this.stage));
    u.arm.set(this.arm);
    u.road.set(this.road);
    u.way.set(this.way);
    u.ramp.set(this.ramp);
    u.top.set(this.top);
    show(u.smooth, this.road === ROAD.ROUGH);
    // 일하는 동안에는 눌러도 되지 않는 것이 보이게 잠근다
    const busy = !!this.job && !this.showing;
    u.press.disabled = busy || this.arm < 0;
    u.haul.disabled = busy || this.way < 0;
    u.pull.disabled = busy || this.ramp < 0 || this.top < 0;
    u.dig.disabled = busy || all;
    const n = this.need;
    show(u.need.root, this.stage < 3);
    u.need.set(n / STONE, n ? `${fill(X.needFmt, { 수: n })} / ${X.crew} ${fill(X.crewFmt, { 수: this.crew })}` : '', n > this.crew ? 'rgba(214,120,50,.85)' : 'rgba(80,170,110,.75)');
    const r = this.stage === 0 ? (this.arm < 0 ? 0 : ARMS[this.arm]!) : this.stage === 2 && this.ramp >= 0 ? RAMPS[this.ramp]! : 0;
    show(u.dist.root, r > 0);
    if (r) u.dist.set(r / 8, `${X.dist[this.stage]!} · ${fill(this.stage ? X.distRamp : X.distArm, { 수: r === 0.5 ? '절반' : `${r}배` })}`, 'rgba(155,123,85,.85)');
    setText(u.dig, X.dig);
  }
  protected hint(): Hint | null {
    const u = this.ui!;
    const T = X.tips;
    if (this.job) return null;
    if (this.stage === 3) return [T.dig, u.dig];
    if (this.stage === 0) {
      if (this.arm < 0) return [T.arm, u.arm.buttons[0]];
      return this.need > this.crew ? [T.arm, u.arm.buttons[0]] : [T.press, u.press];
    }
    if (this.stage === 1) {
      if (this.way < 0 || haul(this.road, this.way).stop) return this.road === ROAD.ROUGH ? [T.way, u.smooth] : [T.way, u.way.buttons[this.road === ROAD.SAND ? 3 : 1]];
      return this.need > this.crew ? [T.crew, u.crew.input] : [T.haul, u.haul];
    }
    if (this.ramp < 0) return [T.ramp, u.ramp.buttons[1]];
    if (this.top < 0) return [T.top, u.top.buttons[0]];
    if (this.need <= this.crew) return [T.pull, u.pull];
    if (this.ramp === 0) return [T.ramp, u.ramp.buttons[1]];
    return this.top ? [T.top, u.top.buttons[0]] : [T.crew, u.crew.input];
  }
  protected demoSteps(): Step[] {
    return [
      [0.3, () => (this.crew = 8)],
      [1.0, () => this.choose(() => (this.arm = 3))],
      [2.2, () => this.doPress()],
      [6.4, () => this.choose(() => (this.arm = 0))],
      [7.6, () => this.doPress()],
      [16.4, () => this.choose(() => (this.way = 1))],
      [17.8, () => this.doHaul()],
      [25.4, () => this.choose(() => (this.ramp = 1))],
      [26.6, () => this.choose(() => (this.top = 0))],
      [27.8, () => this.doPull()],
      [40.0, () => this.doDig()],
      [41.6, () => this.doDig()],
      [43.2, () => this.doDig()]
    ];
  }
  private step(dt: number): void {
    const j = this.job;
    if (!j) return;
    j.t += dt;
    const u = clamp01(j.t / j.dur);
    if (j.k === 'lift') this.lift = u;
    else if (j.k === 'haul') this.gone = u * j.to;
    else if (j.k === 'pull') {
      this.pulled = clamp01(u / 0.72);
      this.seat = clamp01((u - 0.74) / 0.26);
    }
    if (u < 1) return;
    this.job = null;
    if (j.why) this.bad(j.why);
    else if (j.k === 'lift') {
      this.next();
      this.info(X.lifted);
    } else if (j.k === 'haul') {
      const text = X.hauled[this.way]!;
      this.next();
      this.info(text);
    } else {
      this.next();
      this.info(X.raised);
    }
    this.refresh();
  }
  tick(dt: number, t: number): void {
    if (!this.open) return;
    this.step(dt);
    const q: Look = {
      stage: this.stage,
      crew: this.crew,
      arm: this.arm,
      lift: this.lift,
      strain: this.job?.k === 'try',
      road: this.road,
      way: this.way,
      haul: this.gone,
      ramp: this.ramp,
      top: this.top,
      pull: this.pulled,
      seat: this.seat,
      dug: this.dug,
      moving: !!this.job && this.job.k !== 'try' && this.seat === 0,
      done: this.dug === 3
    };
    this.s.draw(q, dt, t);
  }
  protected extra(b: HTMLElement): void {
    cards(b, MOVE_CARDS);
  }
}

/** 관 안 마당: 덮개돌을 올리는 흙 비탈과 받침돌, 지레와 굴림대(모두 서 있는 진열) */
function yard(c: Ctx): void {
  const bz = (YARD_BACK + YARD_FRONT) / 2;
  const put = (g: THREE.BufferGeometry): void => void c.painted.push(g.translate(YARD_X, 0, bz));
  const d = YARD_FRONT - YARD_BACK;
  put(paint(box(YARD_W - 0.16, 0.06, d - 0.16, 0, 0.03, 0), COL.grass));
  const G = 0.06;
  const SH = 0.95;
  const XT = 1.95;
  // 받침돌 둘과 덮개돌
  for (const z of [-0.62, 0.62]) put(paint(rock(1.9, SH + 0.1, 0.26, 21, 0.08).translate(XT, G + (SH - 0.1) / 2, z), COL.stoneLight));
  put(paint(rock(2.7, 0.52, 2.0, 22, 0.1).translate(XT, G + SH + 0.26, 0), COL.stone));
  // 흙 비탈(비 4배쯤)과 깔린 통나무
  const [x0, x1] = [-3.2, 0.92];
  put(paint(slab([[x0, G], [x1, G], [x1, G + SH], [x1 - 0.25, G + SH]], -0.95, 0.95), COL.soil));
  const w = x1 - 0.25 - x0;
  for (let i = 1; i < 11; i++) put(paint(cylZ(0.06, 1.7, x0 + (w * i) / 11, G + (SH * i) / 11, 0, 14), i % 2 ? COL.wood : COL.woodDark));
  // 비탈 위의 나무 썰매
  const a = Math.atan2(SH, w);
  const sled = [-0.3, 0.3].map((z) => paint(box(1.3, 0.09, 0.1, 0, 0.045, z), COL.woodDark));
  for (const x of [-0.45, 0, 0.45]) sled.push(paint(box(0.1, 0.05, 0.8, x, 0.11, 0), COL.wood));
  for (const g of sled) put(g.rotateZ(a).translate(x0 + w * 0.46 - Math.sin(a) * 0.05, G + SH * 0.46 + 0.05, 0));
  // 앞쪽: 지레와 받침점, 둘 다 땅에 닿아 있다
  put(paint(slab([[-0.17, 0], [0.17, 0], [0, 0.2]], -0.2, 0.2).translate(-1.9, G, 1.65), COL.stoneDark));
  put(paint(box(2.4, 0.08, 0.1).rotateZ(0.17).translate(-1.12, G + 0.38, 1.65), COL.wood));
  put(paint(rock(0.62, 0.3, 0.5, 25, 0.1).translate(-2.55, G + 0.15, 1.65), COL.stoneDark));
  c.kit.collider.addBox(YARD_X, bz, YARD_W / 2, d / 2);
  light(c, [YARD_X, 5.2, YARD_FRONT + 1.8], [YARD_X, 0.7, bz], { intensity: 140, angle: 0.62, shadow: true, hang: ROOM_H });
  TITLES.add(MOVE.title, [YARD_X, 0.3, YARD_FRONT + 0.03], { yaw: 0, color: B_COLOR });
}

export function buildMoveYard(c: Ctx, slot: Slot): Part {
  yard(c);
  const scene = new MoveScene(c);
  c.kit.root.add(scene.group);
  const lab = new MoveLab(frameOf(c, slot), scene);
  lab.mount({ scene: { group: scene.group, view: () => lab.view(), orbit: [1.2, 11] }, legend: ['push', 'pull', 'load'], notes: ['exp', 'practice'], bubbleY: 2.0 });
  let frames = 0;
  let gone = false;
  return {
    update(dt, t) {
      if (frames < 3 && ++frames === 3 && !lab.open) warm(c, scene, () => !gone && !lab.open);
      lab.update(dt, t);
    },
    dispose() {
      gone = true;
    }
  };
}

/**
 * 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게). 들어가면 x.isolate 가 방과 방의 조명을 숨기므로,
 * 그때와 같은 조명 구성을 한순간 만들어 엮기만 시키고 되돌린다. 엮기가 끝나면 작은 그림판(후처리와 같은 꼴)에 두 번 그려 둔다.
 */
function warm(c: Ctx, scene: MoveScene, alive: () => boolean): void {
  const r = c.kit.renderer;
  const root = c.kit.root;
  const world = c.kit.scene;
  const staged = (f: () => void): void => {
    const saved: [THREE.Object3D, boolean][] = [];
    const put = (o: THREE.Object3D, v: boolean): void => {
      saved.push([o, o.visible]);
      o.visible = v;
    };
    for (const o of root.children) put(o, o === scene.group);
    world.traverse((o) => {
      if ((o as THREE.PointLight).isPointLight && o.visible) put(o, false);
    });
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const prev = r.getRenderTarget();
    try {
      r.setRenderTarget(rt);
      scene.group.traverse((o) => put(o, true));
      f();
    } catch (e) {
      console.warn('[stone] warm', e);
    } finally {
      r.setRenderTarget(prev);
      rt.dispose();
      for (const [o, v] of saved.reverse()) o.visible = v;
    }
  };
  const draw = (): void => {
    if (!alive()) return;
    staged(() => {
      const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 60);
      cam.layers.mask = c.kit.camera.layers.mask;
      cam.position.set(ORIGIN.x, 2.6, ORIGIN.z + 8);
      cam.lookAt(ORIGIN.x, 0.6, ORIGIN.z);
      cam.updateMatrixWorld();
      r.render(world, cam);
      r.render(world, cam);
    });
  };
  staged(() => {
    root.remove(scene.group); // compile 이 장면과 묶음의 조명을 따로 세므로 두 번 세지 않게
    try {
      scene.group.traverse((o) => {
        const q = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (q?.map) r.initTexture(q.map);
      });
      compileThen(r, scene.group, c.kit.camera, world, alive, draw);
    } finally {
      root.add(scene.group);
    }
  });
}
