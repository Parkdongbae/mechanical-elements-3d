// ★ now-logistics 「물류 체제 잇기」 — 셋째 구역 북쪽 컨테이너 마당(기중기가 상자를 옮기는 진열) + 전용 장면 체험.
// 쉬움·보통: 다섯 요소를 제자리에 놓고 보내기 → 없는 요소에서 멈추거나, 40시간 안에 닿는지 견줌. 택배의 길·물류 센터 안: 차례대로 잇기.
// 셈은 sim.ts, 장면은 scene.ts, 글은 data.ts 의 X_LOGI. 조작 칸은 들어올 때 한 번만 짓고 글과 상태만 바꾼다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { compileThen } from '../../../../shared/compileThen';
import { type Ctx, type Part, C_COLOR, btn, el, ensureCss, infoInto, light, resultLine } from '../common';
import { LOGI, UI, X_LOGI as X, fill } from '../data';
import { DEV, Script, TITLES, addRow, bar, picks, setText, show, type Bar, type Picks } from '../kit';
import { COL, join } from '../mech';
import { Crane, containerG, liftPath, truckAxles, truckG, wheelG } from '../props';
import { ROOM_H, YARD_BACK, YARD_FRONT, YARD_W, YARD_X, type Slot } from '../zone';
import { LogiScene, ORIGIN, TY, type Look } from './scene';
import { INFO, PROMISE, RIDE, SHIP, TRAIN, TRUCK, dry, plan, type Plan } from './sim';

/** 화면에 놓는 단추 차례(정답 차례로 늘어놓지 않는다) */
const WAY_ORDER = [2, 4, 0, 3, 1];
const IN_ORDER = [3, 1, 4, 0, 2];
const ITEM_ORDER = [4, 1, 3, 0, 2];

export function buildLogi(c: Ctx, s: Slot): Part {
  // ── 관 안 마당: 컨테이너 더미와 문 모양 기중기, 기다리는 화물차 ──
  const bz = (YARD_BACK + YARD_FRONT) / 2;
  const root = new THREE.Group();
  root.name = 'now:yard';
  root.position.set(YARD_X, 0, bz);
  c.kit.root.add(root);
  const [L, H, W] = [1.7, 0.72, 0.68];
  const list: THREE.BufferGeometry[] = [];
  const put = (x: number, y: number, z: number, col: number): void => {
    list.push(...containerG(L, H, W, col).map((g) => g.translate(x, y, z)));
  };
  const cols = [COL.orange, 0x3a86d8, COL.gold, COL.green, COL.teal, 0x8a68d8];
  [-2.45, -0.6].forEach((x, i) => {
    for (const [j, z] of [-1.45, -0.72].entries()) for (let k = 0; k < (i + j) % 2 + 1; k++) put(x, 0.02 + k * (H + 0.004), z, cols[(i * 2 + j * 3 + k) % 6]!);
  });
  put(-2.45, 0.02, 0.62, cols[5]!);
  list.push(...truckG(L, W, 0.16, COL.red).map((g) => g.translate(1.6, 0, 0.62)));
  for (const x of truckAxles(L, W)) for (const z of [-1, 1]) list.push(...wheelG(0.16, 0.1).map((g) => g.translate(1.6 + x, 0.16, 0.62 + z * W * 0.4)));
  const yard = new THREE.Mesh(join(list), c.M.vc);
  yard.castShadow = yard.receiveShadow = true;
  root.add(yard);
  const moving = new THREE.Mesh(join(containerG(L, H, W, COL.orange)), c.M.vc);
  moving.castShadow = true;
  root.add(moving);
  const lane = new THREE.Group();
  lane.position.z = 0.62;
  root.add(lane);
  const crane = new Crane(c, lane, { x0: -3.3, x1: 3.3, h: 2.9, d: 1.5, w: W * 0.9, lens: [L] });
  const A: [number, number] = [-0.45, 0.02 + H];
  const B: [number, number] = [1.6, 0.16 * 2.1 + H];
  list.length = 0;
  let q = 0.3;
  let back = false;
  const demo = (dt: number): void => {
    q += dt / 9;
    if (q > 1.25) {
      q = 0;
      back = !back;
    }
    const [a, b] = back ? [B, A] : [A, B];
    const p = liftPath(Math.min(1, q), a, b, 2.45);
    crane.set(p.x, p.y);
    const [x, y] = p.held ? [p.x, p.y] : p.put ? b : a;
    moving.position.set(x, y - H, 0.62);
  };
  demo(0);
  c.kit.collider.addBox(YARD_X, bz, YARD_W / 2, (YARD_FRONT - YARD_BACK) / 2);
  light(c, [YARD_X, 5.2, YARD_FRONT + 1.8], [YARD_X, 0.9, bz], { intensity: 140, angle: 0.62, shadow: true, hang: ROOM_H });
  TITLES.add(LOGI.title, [YARD_X, 0.3, YARD_FRONT - 0.3], { yaw: 0, color: C_COLOR });

  const scene = new LogiScene(c);
  c.kit.root.add(scene.group);
  const exp = new LogiExp(scene);
  c.kit.station({ id: LOGI.id, title: LOGI.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.0, verb: LOGI.verb, experience: exp, desc: LOGI.desc });
  let frames = 0;
  let gone = false;
  DEV.report[`${LOGI.id}:dry`] = dry;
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
function warm(c: Ctx, scene: LogiScene, alive: () => boolean): void {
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
      console.warn('[now] warm', e);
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
      cam.lookAt(ORIGIN.x, 1.0, ORIGIN.z);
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

interface Ui {
  how: HTMLElement;
  world: HTMLElement;
  items: HTMLButtonElement[];
  bins: HTMLButtonElement[];
  binGot: HTMLElement[];
  box: Picks;
  legs: HTMLElement;
  leg: Picks[];
  clock: Bar;
  way: HTMLElement;
  wayB: HTMLButtonElement[];
  inside: HTMLElement;
  inB: HTMLButtonElement[];
}

class LogiExp implements Experience {
  private x: ExperienceCtx | null = null;
  /** 0 쉬움 · 1 보통 · 2 택배의 길 · 3 물류 센터 안 */
  private level = 0;
  private put = [false, false, false, false, false];
  private sel = -1;
  private container = true;
  private legs = [SHIP, TRAIN, TRUCK];
  private plan: Plan | null = null;
  private i = 0;
  private t = 0;
  private running = false;
  private home = false;
  private n = 0;
  private step = 1;
  private time = 0;
  private demoed = false;
  private done = false;
  private doneText = '';
  private script = new Script();
  private res: ReturnType<typeof resultLine> | null = null;
  private ui: Ui | null = null;

  constructor(private s: LogiScene) {
    DEV.report[LOGI.id] = () => ({ level: this.level, put: this.put, sel: this.sel, container: this.container, legs: this.legs, running: this.running, 차례: this.plan?.phases[this.i]?.kind, 멈춤: this.plan?.stop, hours: this.hours(), total: this.plan?.total, home: this.home, n: this.n, done: this.done, result: this.res?.kind() });
  }
  isOpen(): boolean {
    return !!this.x;
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    // 빈 점 조명(holdLamp)은 켜지 않는다 — isolate 가 방의 조명을 모두 숨긴다
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    const b = p.body;
    p.title(LOGI.title, LOGI.line);
    this.level = 0;
    p.choices(X.levels, (i) => {
      this.level = i;
      this.restart();
    });
    const how = el('p', 'mk-exp-note', X.how[0]!);
    b.appendChild(how);
    // ① 다섯 요소
    const world = el('div');
    b.appendChild(world);
    world.appendChild(el('p', 'nwl-count', X.goal));
    const row = el('div', 'nwl-pick');
    const items: HTMLButtonElement[] = [];
    for (const i of ITEM_ORDER) {
      const q = btn('', `item${i}`, () => this.act(() => this.pickItem(i)), '');
      q.append(el('span', '', X.items[i]!.name), el('small', '', X.items[i]!.hint));
      row.appendChild(q);
      items[i] = q;
    }
    world.appendChild(row);
    const grid = el('div', 'nwl-bins');
    const binGot: HTMLElement[] = [];
    const bins = X.bins.map(([t, sub], k) => {
      const q = btn('', `bin${k}`, () => this.act(() => this.drop(k)), '');
      const g = el('small');
      q.append(el('span', '', t), el('small', '', sub), g);
      binGot.push(g);
      grid.appendChild(q);
      return q;
    });
    world.appendChild(grid);
    const boxP = picks(world, 'box', X.box, 0, (i) => this.act(() => this.setBox(i === 0)));
    const legs = el('div');
    world.appendChild(legs);
    const leg = X.legHead.map((t, i) => {
      legs.appendChild(el('p', 'nwl-sec', t));
      return picks(legs, `leg${i}-`, X.ride, -1, (k) => this.act(() => this.setLeg(i, k)));
    });
    addRow(world, btn(X.go, 'go', () => this.act(() => this.go()), 'mk-btn mk-btn-primary'));
    const clock = bar(world, X.clock, [PROMISE / 60 - 0.004, PROMISE / 60 + 0.004], 'rgba(47,154,92,.95)');
    // ② 택배의 길  ③ 물류 센터 안
    const chain = (names: readonly string[], order: readonly number[], key: string): [HTMLElement, HTMLButtonElement[]] => {
      const d = el('div', 'nwl-pick');
      const out: HTMLButtonElement[] = [];
      for (const i of order) {
        const q = btn(names[i]!, `${key}${i}`, () => this.act(() => this.link(i)), '');
        q.style.flex = '1 1 45%';
        d.appendChild(q);
        out[i] = q;
      }
      b.appendChild(d);
      return [d, out];
    };
    const [way, wayB] = chain(X.way.names, WAY_ORDER, 'way');
    const [inBox, inB] = chain(X.inside.names, IN_ORDER, 'in');
    const inside = el('div');
    inBox.replaceWith(inside);
    inside.append(inBox, el('p', 'nwl-tip', X.inside.robot));
    this.res = resultLine(b);
    addRow(
      b,
      btn(UI.demo, 'demo', () => this.demo()),
      btn(UI.reset, 'reset', () => this.restart())
    );
    const n = el('p', 'mk-exp-note');
    for (const q of X.notes) n.append(noteEl(q), ' ');
    b.appendChild(n);
    p.text(LOGI.desc);
    infoInto(p, LOGI, C_COLOR);
    this.ui = { how, world, items, bins, binGot, box: boxP, legs, leg, clock, way, wayB, inside, inB };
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
    this.plan = null;
    this.running = false;
  }

  private view(): void {
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const d = asp < 0.7 ? 1.95 : asp < 1.3 ? 1.5 : 1.22;
    const cx = ORIGIN.x;
    const cy = TY + 0.2;
    this.x?.focus({ pos: [cx, cy + 1.35 * d, ORIGIN.z + 3.5 * d], target: [cx, cy, ORIGIN.z] }, 0.8);
    this.x?.setOrbitLimits(1.2, 9);
  }

  /** 사람의 조작: 시범의 모습이면 처음으로 되돌린 뒤 한다. 가는 중에는 잠근다 */
  private act(f: () => void): void {
    if (this.demoed) {
      this.restart();
      f();
      if (this.res?.kind() === '') this.res.set('info', UI.demoCut);
      this.sync();
      return;
    }
    if (this.done) this.res?.set('ok', `${this.doneText} ${UI.again}`);
    else if (this.running) this.res?.set('info', X.busy);
    else f();
    this.sync();
  }
  private restart(): void {
    this.script.stop();
    this.demoed = false;
    this.done = false;
    this.put = [false, false, false, false, false];
    this.sel = -1;
    this.container = true;
    this.legs = this.level === 1 ? [-1, -1, -1] : [SHIP, TRAIN, TRUCK];
    this.n = 0;
    this.step = 1;
    this.rest();
    this.res?.set('', '');
    this.sync();
  }
  /** 물건을 공장 앞에 되돌린다 */
  private rest(): void {
    this.plan = null;
    this.i = 0;
    this.t = 0;
    this.running = false;
    this.home = false;
  }
  private pickItem(i: number): void {
    this.rest();
    if (this.put[i]) {
      this.put[i] = false;
      this.sel = -1;
      this.res?.set('info', fill(X.taken, { 이름: X.items[i]!.name }));
      return;
    }
    this.sel = this.sel === i ? -1 : i;
    this.res?.set('', '');
  }
  private drop(k: number): void {
    this.rest();
    if (this.sel < 0) {
      this.res?.set('info', X.pick);
      return;
    }
    if (this.sel !== k) {
      this.res?.set('bad', X.wrong[this.sel]!);
      return;
    }
    this.put[k] = true;
    this.sel = -1;
    this.res?.set('info', fill(X.placed, { 이름: X.items[k]!.name }));
  }
  private setBox(on: boolean): void {
    this.rest();
    this.container = on;
    this.res?.set('', '');
  }
  private setLeg(i: number, k: number): void {
    this.rest();
    if (i === 0 && k !== SHIP) return void this.res?.set('bad', fill(X.legNo.sea, { 탈것: X.ride[k]! }));
    if (i > 0 && k === SHIP) return void this.res?.set('bad', X.legNo.land);
    if (i === 2 && k !== TRUCK) return void this.res?.set('bad', X.legNo.home);
    this.legs[i] = k;
    this.res?.set(i === 1 && k === TRUCK ? 'info' : '', i === 1 && k === TRUCK ? X.truckNote : '');
  }
  private go(): void {
    this.rest();
    this.sel = -1;
    this.res?.set('', '');
    if (this.put[RIDE] && this.legs.some((v) => v < 0)) {
      this.res?.set('info', X.legPick);
      return;
    }
    this.plan = plan(this.put, this.container, this.legs[1]!);
    if (!this.plan.phases.length) this.halt();
    else this.running = true;
  }
  private halt(): void {
    this.running = false;
    const p = this.plan!;
    if (p.stop) {
      this.res?.set('bad', X.stop[p.stop]);
      return;
    }
    this.home = true;
    if (p.total <= PROMISE) {
      const sum = fill(X.sum, { 길: p.ride, 짐: p.lift, 쉼: p.wait });
      this.finish(`${fill(X.ok, { 수: p.total })} (${sum})`);
      return;
    }
    const why = [this.put[INFO] ? '' : X.lateInfo, this.container ? '' : X.lateBox].filter(Boolean).join(' ');
    this.res?.set('bad', `${fill(X.late, { 수: p.total })} ${why}`);
  }
  private link(i: number): void {
    const T = this.level === 2 ? X.way : X.inside;
    if (i < this.n) {
      this.res?.set('info', X.already);
      return;
    }
    if (i > this.n) {
      this.res?.set('bad', T.why[this.n]!);
      return;
    }
    this.n++;
    this.step = 0;
    if (this.n === 5) this.finish(`${T.tell[i]!} ${T.ok}`);
    else this.res?.set('info', T.tell[i]!);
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
  private sync(): void {
    const u = this.ui;
    if (!u) return;
    setText(u.how, X.how[this.level]!);
    show(u.world, this.level < 2);
    show(u.legs, this.level === 1);
    show(u.way, this.level === 2);
    show(u.inside, this.level === 3);
    u.items.forEach((b, i) => {
      b.className = this.put[i] ? 'good' : i === this.sel ? 'sel' : '';
      b.setAttribute('aria-pressed', String(!!this.put[i]));
    });
    const hint = this.level === 0 && !this.demoed;
    u.bins.forEach((b, k) => {
      b.className = `${this.sel >= 0 ? 'ready' : ''}${hint && this.sel === k ? ' nwl-blink' : ''}`.trim();
      setText(u.binGot[k]!, this.put[k] ? `● ${X.items[k]!.name}` : '');
    });
    u.box.set(this.container ? 0 : 1);
    u.leg.forEach((q, i) => q.set(this.legs[i]!));
    [u.wayB, u.inB].forEach((list) => list.forEach((b, i) => (b.className = i < this.n ? 'good' : '')));
  }

  private demo(): void {
    this.restart();
    this.demoed = true;
    const S = (f: () => void) => (): void => {
      f();
      this.sync();
    };
    const list: [number, () => void][] = [];
    if (this.level >= 2) for (let i = 0; i < 5; i++) list.push([0.7 + i * 2.2, S(() => this.link(i))]);
    else {
      let t = 0.6;
      for (const i of [RIDE, 0, 1, 2]) {
        list.push([t, S(() => this.pickItem(i))], [t + 0.7, S(() => this.drop(i))]);
        t += 1.5;
      }
      if (this.level === 1) for (const [i, k] of [[0, SHIP], [1, TRAIN], [2, TRUCK]] as const) list.push([(t += 0.5), S(() => this.setLeg(i, k))]);
      list.push([t + 0.6, S(() => this.go())]);
      t += 0.6 + 17.5;
      list.push([t, S(() => this.pickItem(INFO))], [t + 0.8, S(() => this.drop(INFO))], [t + 1.8, S(() => this.go())]);
    }
    this.sync();
    this.script.start(list);
  }

  private hours(): number {
    if (!this.plan) return 0;
    let h = 0;
    this.plan.phases.forEach((p, i) => (h += i < this.i ? p.hours : i === this.i ? p.hours * Math.min(1, this.t / p.sec) : 0));
    return h;
  }
  update(): void {
    // 움직임은 update2 에서(관의 update 와 같은 걸음으로 한 번만)
  }
  update2(dt0: number): void {
    if (!this.x) return;
    const total = Math.min(dt0, 0.05) * DEV.fast;
    const n = Math.max(1, Math.ceil(total / 0.02));
    for (let i = 0; i < n && this.x; i++) this.stepBy(total / n);
    if (this.x) this.draw();
  }
  private stepBy(dt: number): void {
    this.script.update(dt);
    this.time += dt;
    this.step = Math.min(1, this.step + dt / 1.7);
    if (!this.running || !this.plan) return;
    this.t += dt;
    const p = this.plan.phases[this.i]!;
    if (this.t < p.sec) return;
    if (this.i + 1 < this.plan.phases.length) {
      this.t = 0;
      this.i++;
    } else {
      this.t = p.sec;
      this.halt();
      this.sync();
    }
  }
  private draw(): void {
    const ph = this.plan?.phases[this.i] ?? null;
    const h = this.hours();
    const look: Look = { level: this.level, put: this.put, container: this.container, land: this.legs[1]!, phase: ph, k: ph ? Math.min(1, this.t / ph.sec) : 0, stop: this.plan?.stop ?? '', home: this.home, hours: h, n: this.n, step: this.step };
    this.s.draw(look, this.time);
    this.ui?.clock.set(h / 60, fill(X.hours, { 수: Math.round(h) }), h > PROMISE + 0.01 ? 'rgba(210,80,60,.8)' : 'rgba(224,138,60,.8)');
  }
}
