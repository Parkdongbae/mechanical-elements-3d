// ★ space-stages 「단 나누어 궤도 오르기」 — 셋째 구역 북쪽 발사 마당(3단 로켓이 천천히 떨어졌다 붙는 진열) + 전용 장면 체험.
// 차례: 단 수·단마다 연료·다 쓴 단 떼기를 정함 → 발사 → 단마다 속도가 더해짐 → 목표(초속 7.8 km)에 닿으면 도는 길, 못 미치면 떨어지는 길 → 까닭 하나 알려 줌.
// 셈은 sim.ts(로켓 식)와 ../orbit.ts(길), 장면은 scene.ts, 글은 data.ts 의 X_ST. 조작 칸은 들어올 때 한 번만 짓고 글과 상태만 바꾼다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { compileThen } from '../../../../shared/compileThen';
import { type Ctx, type Part, C_COLOR, btn, el, ensureCss, infoInto, light, photoStand, resultLine, smooth } from '../common';
import { STAGES, UI, X_ST as X, fill } from '../data';
import { DEV, Script, TITLES, addRow, bar, picks, setText, show, type Bar, type Picks } from '../kit';
import { COL, box, cylY, join, paint } from '../mech';
import { fly, type Flight } from '../orbit';
import { stageG } from '../props';
import { ROOM_H, YARD_BACK, YARD_FRONT, YARD_W, YARD_X, type Slot } from '../zone';
import { ORIGIN, StageScene, type Look } from './scene';
import { FMIN, GAS, TARGET, TOTAL, best, budget, burns, dry, massOf, reached, speed, type Burn } from './sim';

const BURN = 2.3;
const DROP = 1.0;
const RATE = 900;
const START: number[][] = [[40], [30, 30], [20, 20, 20]];

export function buildStages(c: Ctx, s: Slot): Part {
  // ── 관 안 마당: 발사대에 선 3단 로켓 ──
  const bz = (YARD_BACK + YARD_FRONT) / 2;
  const root = new THREE.Group();
  root.name = 'space:yard';
  root.position.set(YARD_X, 0, bz);
  c.kit.root.add(root);
  const V = (list: THREE.BufferGeometry[]): THREE.Mesh => {
    const m = new THREE.Mesh(join(list), c.M.vc);
    m.castShadow = true;
    root.add(m);
    return m;
  };
  const F = 0.62;
  const pad: THREE.BufferGeometry[] = [paint(box(2.2, 0.12, 2.0, 0, F - 0.32, 0), COL.steel), paint(box(2.4, 0.1, 2.2, 0, 0.05, 0), COL.dark)];
  for (const x of [-0.9, 0.9]) for (const z of [-0.8, 0.8]) pad.push(paint(box(0.18, F - 0.38, 0.18, x, F / 2 - 0.1, z), COL.dark));
  for (const a of [0.8, 2.35, 3.95, 5.5]) pad.push(paint(box(0.09, 0.28, 0.09, Math.cos(a) * 0.36, F - 0.13, Math.sin(a) * 0.36), COL.gold));
  for (const x of [-1.05, -0.72]) for (const z of [-0.85, -0.52]) pad.push(paint(box(0.06, 5.0, 0.06, x, F + 2.24, z), COL.red));
  for (let i = 0; i < 9; i++) pad.push(paint(box(0.39, 0.05, 0.39, -0.885, F + 0.1 + i * 0.58, -0.685), COL.red));
  V(pad).receiveShadow = true;
  const st = [V(stageG(0.42, 1.55, 4, COL.white, COL.orange)), V(stageG(0.36, 0.95, 1, COL.white, COL.blue)), V(stageG(0.31, 0.55, 1, COL.white, COL.violet)), V([paint(cylY(0.31, 0.1, 0, 0.05, 0, 36), COL.white), paint(new THREE.LatheGeometry([[0.31, 0], [0.29, 0.2], [0.21, 0.42], [0.1, 0.58], [0.0001, 0.64]].map(([a, b]) => new THREE.Vector2(a, b)), 36).translate(0, 0.1, 0), COL.white), paint(cylY(0.316, 0.04, 0, 0.1, 0, 36), COL.gold)])];
  const H = [0, 1.55, 2.5, 3.05];
  let q = 0;
  const demo = (dt: number): void => {
    q = (q + dt / 14) % 1;
    const k = smooth(0.12, 0.4, q) - smooth(0.62, 0.9, q);
    st.forEach((m, i) => (m.position.y = F + H[i]! + i * 0.34 * k));
  };
  demo(0);
  c.kit.collider.addBox(YARD_X, bz, YARD_W / 2, (YARD_FRONT - YARD_BACK) / 2);
  light(c, [YARD_X, 5.0, YARD_FRONT + 1.8], [YARD_X, 1.9, bz], { intensity: 140, angle: 0.62, shadow: true, hang: ROOM_H });
  photoStand(c, s, 0, { lx: -2.35, lz: -4.6, y: 1.75, width: 1.75, index: 0 });
  photoStand(c, s, 0, { lx: 2.35, lz: -4.6, y: 1.75, width: 1.75, index: 1 });
  TITLES.add(STAGES.title, [YARD_X, 0.3, YARD_FRONT - 0.55], { yaw: 0, color: C_COLOR });

  const scene = new StageScene(c);
  c.kit.root.add(scene.group);
  const exp = new StageExp(scene);
  c.kit.station({ id: STAGES.id, title: STAGES.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.0, verb: STAGES.verb, experience: exp, desc: STAGES.desc });
  let frames = 0;
  let gone = false;
  DEV.report[`${STAGES.id}:dry`] = dry;
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warm(c, scene, () => !gone && !exp.isOpen());
      if (!exp.isOpen() && c.kit.camera.position.distanceTo(root.position) < 20) demo(Math.min(dt, 0.05));
      exp.update2(dt);
    },
    dispose() {
      gone = true;
      exp.exit();
    }
  };
}

/**
 * 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게). 들어가면 x.isolate 가 방과 방의 조명을 숨기므로,
 * 그때와 같은 조명 구성을 한순간 만들어 엮기만 시키고 되돌린다. 엮기가 끝나면 작은 그림판(후처리와 같은 꼴)에 두 번 그려 둔다 — 두 번째에 그림자 셰이더까지 갖춰진다.
 */
function warm(c: Ctx, scene: StageScene, alive: () => boolean): void {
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
      console.warn('[space] warm', e);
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
      cam.position.set(ORIGIN.x, 2.2, ORIGIN.z + 5);
      cam.lookAt(ORIGIN.x, 1.3, ORIGIN.z);
      cam.updateMatrixWorld();
      r.render(world, cam);
      r.render(world, cam);
    });
  };
  staged(() => {
    root.remove(scene.group); // compile 이 장면과 묶음의 조명을 따로 세므로 두 번 세지 않게
    try {
      scene.group.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m?.map) r.initTexture(m.map);
      });
      compileThen(r, scene.group, c.kit.camera, world, alive, draw);
    } finally {
      root.add(scene.group);
    }
  });
}

type Phase = 'ready' | 'burn' | 'drop' | 'coast' | 'end';

class StageExp implements Experience {
  private x: ExperienceCtx | null = null;
  /** 0 쉬움 · 1 보통 · 2 도전 */
  private level = 0;
  private n = 3;
  private fuel: number[] = [...START[2]!];
  private drop = true;
  private phase: Phase = 'ready';
  private i = 0;
  private t = 0;
  private burns: Burn[] = [];
  private path: Flight | null = null;
  private along = 0;
  private up = 0;
  private time = 0;
  private off = [-1, -1, -1];
  private demoed = false;
  private done = false;
  private doneText = '';
  private script = new Script();
  private res: ReturnType<typeof resultLine> | null = null;
  private ui: { count: Picks; countBox: HTMLElement; sliders: { el: HTMLElement; set(v: number): void }[]; drop: Picks; mass: Bar; left: HTMLElement; speed: Bar; made: HTMLElement; how: HTMLElement } | null = null;

  constructor(private s: StageScene) {
    DEV.report[STAGES.id] = () => ({ level: this.level, n: this.n, fuel: this.fuel, 무게: massOf(this.fuel), 뗌: this.drop, 셈한속도: speed(this.fuel, this.drop), 지금속도: this.now(), phase: this.phase, 단: this.i, 길: this.path?.end, up: this.up, off: this.off, done: this.done, result: this.res?.kind() });
  }
  isOpen(): boolean {
    return !!this.x;
  }
  private get flying(): boolean {
    return this.phase !== 'ready' && this.phase !== 'end';
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    // 빈 점 조명(holdLamp)은 켜지 않는다 — isolate 가 방의 조명을 모두 숨긴다
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    const b = p.body;
    p.title(STAGES.title, STAGES.line);
    this.level = 0;
    p.choices(X.levels, (i) => {
      this.level = i;
      this.restart();
    });
    const how = el('p', 'mk-exp-note', X.how[0]!);
    b.appendChild(how);
    p.text(X.goal);
    const countBox = el('div');
    b.appendChild(countBox);
    const count = picks(countBox, 'count', X.counts, 2, (i) => this.act(() => this.setCount(i + 1)));
    const sliders = [0, 1, 2].map((i) => {
      const q = p.slider({ label: fill(X.fuel, { 단: i + 1 }), min: FMIN, max: 88, value: 20, onInput: (v) => this.act(() => this.setFuel(i, v)) });
      q.input.dataset.k = `fuel${i}`;
      return { el: q.el, set: q.set };
    });
    const drop = picks(b, 'drop', X.drop, 0, (i) => this.act(() => this.setDrop(i === 0)));
    const mass = bar(b, X.mass);
    const left = el('p', 'mk-exp-note');
    b.appendChild(left);
    addRow(b, btn(X.go, 'go', () => this.act(() => this.go()), 'mk-btn mk-btn-primary'));
    const k = TARGET / 9;
    const spd = bar(b, X.speed, [k - 0.006, k + 0.006], 'rgba(47,154,92,.95)');
    const made = el('p', 'mk-exp-note');
    b.appendChild(made);
    this.res = resultLine(b);
    addRow(
      b,
      btn(UI.demo, 'demo', () => this.demo()),
      btn(UI.reset, 'reset', () => this.restart())
    );
    const n = el('p', 'mk-exp-note');
    for (const q of X.notes) n.append(noteEl(q), ' ');
    b.appendChild(n);
    p.text(STAGES.desc);
    infoInto(p, STAGES, C_COLOR);
    this.ui = { count, countBox, sliders, drop, mass, left, speed: spd, made, how };
    this.restart();
    this.view();
  }

  exit(): void {
    if (!this.x) return;
    this.script.stop();
    this.s.group.visible = false;
    this.x = null;
    this.res = null;
    this.ui = null;
    this.path = null;
    this.phase = 'ready';
  }

  private view(): void {
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const d = asp < 0.7 ? 1.95 : asp < 1.3 ? 1.35 : 1;
    const cx = ORIGIN.x;
    const cy = 1.32;
    this.x?.focus({ pos: [cx, cy + 0.35 * d, ORIGIN.z + 4.3 * d], target: [cx, cy, ORIGIN.z] }, 0.8);
    this.x?.setOrbitLimits(1.5, 10);
  }

  /** 사람의 조작: 시범의 모습이면 처음으로 되돌린 뒤 한다. 나는 중에는 잠근다 */
  private act(f: () => void): void {
    if (this.demoed) {
      this.restart();
      f();
      // 그 조작이 결과 글을 지웠으면 시범을 멈춘 까닭을 남긴다
      if (this.res?.kind() === '') this.res.set('info', UI.demoCut);
      this.sync();
      return;
    }
    if (this.done) this.res?.set('ok', `${this.doneText} ${UI.again}`);
    else if (this.flying) this.res?.set('info', X.busy);
    else f();
    this.sync();
  }
  private restart(): void {
    this.script.stop();
    this.demoed = false;
    this.done = false;
    this.n = this.level === 0 ? 3 : this.level === 1 ? 1 : 3;
    this.fuel = [...START[this.n - 1]!];
    this.drop = true;
    this.rest();
    this.res?.set('', '');
    this.sync();
  }
  /** 발사대에 다시 세운다 */
  private rest(): void {
    this.phase = 'ready';
    this.i = 0;
    this.t = 0;
    this.up = 0;
    this.burns = [];
    this.path = null;
    this.along = 0;
    this.off = [-1, -1, -1];
  }
  private room(): number {
    return budget(this.n) - this.fuel.reduce((a, b) => a + b, 0);
  }
  private setCount(n: number): void {
    if (this.level === 0) return;
    this.n = n;
    this.fuel = [...START[n - 1]!];
    this.rest();
    this.res?.set('', '');
  }
  private setFuel(i: number, v: number): void {
    const most = Math.floor(this.fuel[i]! + this.room());
    const to = Math.max(FMIN, Math.min(v, most));
    this.fuel[i] = to;
    this.rest();
    if (v > to) this.res?.set('info', X.full);
    // 막대를 끄는 동안 여러 번 불리므로, 시범을 멈췄다는 글은 지우지 않는다
    else if (this.res?.el.textContent !== UI.demoCut) this.res?.set('', '');
  }
  private setDrop(on: boolean): void {
    this.drop = on;
    this.rest();
    this.res?.set('', '');
  }
  private sync(): void {
    const u = this.ui;
    if (!u) return;
    setText(u.how, X.how[this.level]!);
    show(u.countBox, this.level > 0);
    u.count.set(this.n - 1);
    u.sliders.forEach((q, i) => {
      show(q.el, i < this.n);
      q.set(this.fuel[i] ?? FMIN);
    });
    u.drop.set(this.drop ? 0 : 1);
    const m = massOf(this.fuel);
    u.mass.set(m / TOTAL, fill(X.massText, { 수: m.toFixed(1) }), 'rgba(122,106,224,.75)');
    setText(u.left, fill(X.left, { 수: Math.max(0, Math.floor(this.room())) }));
  }

  private go(): void {
    this.res?.set('', '');
    this.rest();
    this.burns = burns(this.fuel, this.drop);
    this.phase = 'burn';
  }
  /** 지금까지 더한 속도 */
  private now(): number {
    if (!this.burns.length) return 0;
    if (this.phase === 'burn') {
      const b = this.burns[this.i]!;
      const f = this.fuel[this.i]!;
      return (this.i ? this.burns[this.i - 1]!.sum : 0) + GAS * Math.log(b.m0 / (b.m0 - f * Math.min(1, this.t / BURN)));
    }
    return this.burns[Math.min(this.i, this.burns.length - 1)]!.sum;
  }
  private finish(text: string): void {
    if (this.demoed) {
      this.res?.set('info', `${text} ${UI.demoEnd}`);
      return;
    }
    this.done = true;
    this.doneText = text;
    this.res?.set('ok', text);
  }
  /** 못 미쳤을 때 알려 줄 까닭 하나 */
  private why(): string {
    const left = Math.floor(this.room());
    if (left > 2) return fill(X.why.room, { 수: left });
    if (this.n === 1) return X.why.one;
    if (!this.drop) return X.why.keep;
    // 연료를 3만큼 옮겨 보아 가장 많이 빨라지는 쪽을 알려 준다
    const v0 = speed(this.fuel, true);
    let top = { gain: 0.005, low: false };
    let any = false;
    for (let a = 0; a < this.n; a++)
      for (let b = 0; b < this.n; b++) {
        if (a === b || this.fuel[a]! - 3 < FMIN) continue;
        const f = [...this.fuel];
        f[a]! -= 3;
        f[b]! += 3;
        const gain = speed(f, true) - v0;
        if (gain > top.gain) {
          top = { gain, low: b < a };
          any = true;
        }
      }
    return any ? (top.low ? X.why.low : X.why.high) : X.why.mix;
  }
  private arrive(): void {
    const v = this.burns[this.burns.length - 1]!.sum;
    const txt = { 수: v.toFixed(1) };
    if (!reached(v)) {
      this.res?.set('bad', `${fill(X.short, txt)} ${this.why()}`);
      return;
    }
    if (this.level === 2) {
      if (this.n === 2) this.finish(fill(X.okBest, txt));
      else this.res?.set('info', fill(X.okMore, txt));
    } else this.finish(`${fill(X.ok, txt)} ${X.after}`);
  }

  private demo(): void {
    this.restart();
    this.demoed = true;
    const n = this.level === 0 ? 3 : 2;
    const put = (f: number[]) => (): void => {
      this.n = n;
      this.fuel = [...f];
      this.rest();
      this.res?.set('', '');
      this.sync();
    };
    const one = n * BURN + (n - 1) * DROP;
    const start = START[n - 1]!;
    const list: [number, () => void][] = [[0.4, put(start)], [1.2, () => this.go()]];
    const t1 = 1.2 + one + 7.5;
    const goal = best(n).fuel;
    for (let k = 1; k <= 5; k++) list.push([t1 + k * 0.25, put(start.map((v, i) => Math.floor(v + ((goal[i]! - v) * k) / 5)))]);
    list.push([t1 + 2.4, () => this.go()]);
    this.script.start(list);
  }

  update(): void {
    // 움직임은 update2 에서(관의 update 와 같은 걸음으로 한 번만)
  }
  update2(dt0: number): void {
    if (!this.x) return;
    const total = Math.min(dt0, 0.05) * DEV.fast;
    const n = Math.max(1, Math.ceil(total / 0.02));
    for (let i = 0; i < n && this.x; i++) this.stepBy(total / n);
    if (this.x) this.show(total);
  }
  private stepBy(dt: number): void {
    this.script.update(dt);
    this.time += dt;
    if (this.phase === 'ready') return;
    this.up = Math.min(1, this.up + dt / 1.5);
    this.t += dt;
    this.off = this.off.map((v) => (v >= 0 ? v + dt : v));
    if (this.phase === 'burn' && this.t >= BURN) {
      this.t = 0;
      if (this.i + 1 < this.n) {
        this.phase = 'drop';
        if (this.drop) this.off[this.i] = 0;
      } else {
        // 짐이 떨어져 나와 길에 들어선다. 못 미친 속도는 땅에 닿는 길로 그린다(화면에 「못 미쳐 떨어졌어요」라고 하므로)
        const v = this.burns[this.n - 1]!.sum;
        this.path = fly(reached(v) ? Math.max(v, TARGET) : Math.min(v, 7.65));
        this.along = 0;
        this.phase = 'coast';
      }
    } else if (this.phase === 'drop' && this.t >= DROP) {
      this.t = 0;
      this.i++;
      this.phase = 'burn';
    } else if (this.phase === 'coast' && this.path) {
      this.along += dt * RATE;
      if (this.along >= this.path.time) {
        this.along = this.path.end === 'orbit' ? this.along % this.path.time : this.path.time;
        this.phase = 'end';
        this.arrive();
      }
    } else if (this.phase === 'end' && this.path?.end === 'orbit') this.along = (this.along + dt * RATE) % this.path.time;
  }
  private show(dt: number): void {
    const v = this.now();
    const dv = this.fuel.map((_, i) => {
      if (!this.burns.length || i > this.i) return 0;
      if (i < this.i) return this.burns[i]!.dv;
      return v - (i ? this.burns[i - 1]!.sum : 0);
    });
    const burnt = (i: number): number => (!this.burns.length || i > this.i ? 1 : i < this.i || this.phase !== 'burn' ? 0 : 1 - Math.min(1, this.t / BURN));
    const look: Look = { fuel: this.fuel, left: this.fuel.map((_, i) => burnt(i)), fire: this.phase === 'burn' ? this.i : -1, off: this.off, dv, up: this.up, v, path: this.path, along: this.along, done: this.phase === 'end' };
    this.s.draw(look, dt, this.time);
    const u = this.ui;
    if (!u) return;
    u.speed.set(v / 9, fill(X.kms, { 수: v.toFixed(1) }), reached(v) ? 'rgba(60,170,100,.85)' : 'rgba(224,138,60,.8)');
    setText(u.made, dv.map((q, i) => (q > 0 ? fill(X.stage, { 단: i + 1, 수: q.toFixed(1) }) : '')).filter(Boolean).join(' · '));
  }
}
