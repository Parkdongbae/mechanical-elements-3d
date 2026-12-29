// ★ city-quake-game 「지진에 견디는 건물」 — 둘째 구역 북쪽 마당(세 방법의 건물이 나란히 흔들리는 진열) + 전용 장면 체험.
// 세기 → 방법 → 부품 → 흔들기. 판정은 sim.ts(처음부터 끝까지 돌린 셈), 장면은 scene.ts, 글은 labs.ts 의 X_GAME.
// 단추는 들어올 때 한 번만 짓고 글과 상태만 바꾼다. 다 끝낸 뒤에도 다시 흔들어 볼 수 있다. 건물이 무너지는 모습은 없다(금까지만).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { compileThen } from '../../../../shared/compileThen';
import { type Ctx, type Part, B_COLOR, btn, clamp01, el, ensureCss, infoInto, light, photoStand, resultLine, tableInto } from '../common';
import { GAME, GAME_CARDS, UI, fill } from '../data';
import { Chain, FLOORS, quake } from '../force';
import { DEV, Script, TITLES, Todo, addRow, bar, blinkOnly, cards, cutNote, demoOver, picks, setText, show, slide, type Bar, type Picks, type Slide, type Step } from '../kit';
import { X_GAME as X } from '../labs';
import { COL, box, join, paint } from '../mech';
import { Tower } from '../b/tower';
import { ROOM_H, YARD_BACK, YARD_FRONT, YARD_W, YARD_X, type Slot } from '../zone';
import { ORIGIN, S, ShakeScene, shown } from './scene';
import { AMP, CRACK1, CRACK2, DT, LEN, START, TG, crackOf, driftOf, dry, frameOf4, run, verdict, type Cfg, type Method, type Out } from './sim';

export function buildYard(c: Ctx, s: Slot): Part {
  // ── 관 안 마당: 세 방법의 건물 ──
  const bz = (YARD_BACK + YARD_FRONT) / 2;
  const root = new THREE.Group();
  root.name = 'ct:yard';
  root.position.set(YARD_X, 0, bz);
  c.kit.root.add(root);
  const d = YARD_FRONT - YARD_BACK;
  c.painted.push(
    join([
      paint(box(YARD_W, 0.1, d, 0, 0.05, 0), COL.concreteDark),
      ...[-1.1, 1.1].map((z) => paint(box(YARD_W - 0.4, 0.05, 0.1, 0, 0.125, z), COL.steel)),
      // 앞에 세운 부품 셋: 면진 받침, 댐퍼, 벽 조각
      paint(box(0.5, 0.03, 0.4, 0, 0.12, 1.75), COL.steel)
    ]).translate(YARD_X, 0, bz)
  );
  const table = new THREE.Mesh(join([paint(box(YARD_W - 0.7, 0.14, 2.9, 0, 0.22, -0.1), COL.soil)]), c.M.vc);
  table.receiveShadow = true;
  root.add(table);
  const spec = { floors: FLOORS, w: 1.45, d: 1.1, h: 0.56, r: 0.045 };
  const X3 = [-2.2, 0, 2.2];
  const towers = X3.map((x) => new Tower(root, c.M.bar, c.M.bar, { ...spec, at: [x, 0.29, -0.1] }));
  for (const t of towers) t.slabs.mesh.castShadow = true;
  const cfgs: Cfg[] = [
    { ...START, method: 1, walls: true, wrap: true },
    { ...START, method: 2, gap: true },
    { ...START, method: 3, damper: true, mass: true }
  ];
  let chains = cfgs.map((q) => new Chain(frameOf4(q)));
  let yt = 0;
  const yard = (dt: number): void => {
    yt += Math.min(dt, 0.05);
    if (yt > 16) {
      yt = 0;
      chains = cfgs.map((q) => new Chain(frameOf4(q)));
    }
    const n = 8;
    let g = 0;
    for (let i = 1; i <= n; i++) {
      const q = quake(yt - ((n - i) / n) * dt, 0.03, 1.0, 11);
      g = q[0];
      for (const k of chains) k.step(dt / n, q[0], q[1]);
    }
    chains.forEach((k, i) => {
      const v = shown(k.x, g);
      const z = (a: number): number => a * 1.6;
      if (!i) table.position.x = z(v.ground);
      towers[i]!.draw({ x: v.x.map(z), ground: z(v.ground), walls: i === 0, brace: i === 0 ? 1 : i === 2 ? 2 : 0, wrap: i === 0, iso: i === 1, mass: i === 2 ? z(v.mass) : undefined });
    });
  };
  yard(0.001);
  c.kit.collider.addBox(YARD_X, bz, YARD_W / 2, d / 2);
  light(c, [YARD_X, 5.4, YARD_FRONT + 1.8], [YARD_X, 1.3, bz], { intensity: 160, angle: 0.72, shadow: true, hang: ROOM_H });
  TITLES.add(GAME.title, [YARD_X, 0.3, YARD_FRONT + 0.03], { yaw: 0, color: B_COLOR });
  X.methods.slice(1).forEach((m, i) => TITLES.add(m, [YARD_X + X3[i]!, 3.1, bz + 0.5], { yaw: 0, color: B_COLOR }));

  photoStand(c, s, 0, { lx: -4.35, lz: -1.6, y: 1.45, width: 0.8 });

  const scene = new ShakeScene(c);
  c.kit.root.add(scene.group);
  const exp = new ShakeExp(scene);
  c.kit.station({ id: GAME.id, title: GAME.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.0, verb: GAME.verb, experience: exp, desc: GAME.desc });
  let frames = 0;
  let gone = false;
  DEV.report[`${GAME.id}:dry`] = dry;
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warm(c, scene, () => !gone && !exp.isOpen());
      if (!exp.isOpen() && c.kit.camera.position.distanceTo(root.position) < 20) yard(Math.max(0.001, Math.min(dt, 0.05)));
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
 * 그때와 같은 조명 구성을 한순간 만들어 엮기만 시키고 되돌린다. 엮기가 끝나면 작은 그림판(후처리와 같은 꼴)에 두 번 그려 둔다.
 */
function warm(c: Ctx, scene: ShakeScene, alive: () => boolean): void {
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
      console.warn('[city] warm', e);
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
      cam.position.set(ORIGIN.x, 2.2, ORIGIN.z + 6);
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
        const q = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (q?.map) r.initTexture(q.map);
      });
      compileThen(r, scene.group, c.kit.camera, world, alive, draw);
    } finally {
      root.add(scene.group);
    }
  });
}

/** 뼈대가 휜 정도와 받침 움직임을 말로 */
const driftWord = (v: number): string => X.big[v < CRACK1 ? 0 : v < CRACK2 ? 1 : v < 0.07 ? 2 : 3]!;
const baseLevel = (v: number): number => (v < 0.014 ? 0 : v < 0.03 ? 1 : 2);
const baseWord = (m: Method, v: number): string => (m === 2 ? X.big[baseLevel(v)]! : X.noBase);

interface Ui {
  how: HTMLElement;
  tip: HTMLElement;
  levels: Picks;
  methods: Picks;
  partHead: HTMLElement;
  parts: HTMLButtonElement[];
  speed: Slide;
  go: HTMLButtonElement;
  bars: Bar[];
  crack: HTMLElement;
  todo: Todo;
  table: HTMLElement;
}

class ShakeExp implements Experience {
  private x: ExperienceCtx | null = null;
  private easy = true;
  private q: Cfg = { ...START, level: 1 };
  private did = [false, false, false, false, false];
  private rows: ((Out & { speed: number }) | null)[] = [null, null, null, null];
  private chain = new Chain(frameOf4(START));
  private running = false;
  private t = 0;
  private g = 0;
  private drift = 0;
  private base = 0;
  private acc = 0;
  private time = 0;
  private out: Out | null = null;
  private demoed = false;
  private script = new Script();
  private res: ReturnType<typeof resultLine> | null = null;
  private ui: Ui | null = null;

  constructor(private s: ShakeScene) {
    DEV.report[GAME.id] = () => ({ easy: this.easy, q: this.q, did: this.did, running: this.running, out: this.out, drift: this.drift, res: this.res?.kind() });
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
    p.title(GAME.title, GAME.line);
    this.easy = true;
    p.choices([...UI.levels], (i) => {
      this.easy = i === 0;
      this.restart();
    });
    const how = el('p', 'mk-exp-note', X.easy);
    const tip = el('p', 'cty-tip');
    b.append(how, tip);
    const levels = picks(b, 'level', X.levels, 1, (i) => this.act(() => this.change({ level: i })), X.levelHead);
    const methods = picks(b, 'method', X.methods, 0, (i) => this.act(() => this.change({ method: i as Method })), X.methodHead);
    methods.buttons.forEach((q) => (q.style.flex = '1 1 45%'));
    const partHead = el('p', 'cty-sec', X.partHead);
    b.appendChild(partHead);
    const parts = [0, 1].map((k) => btn('', `part${k}`, () => this.act(() => this.part(k)), ''));
    const row = el('div', 'cty-pick');
    row.append(...parts);
    b.appendChild(row);
    const speed = slide(p, 'speed', { label: X.speed, min: 1, max: 5, value: 3, format: (v) => X.speedText[v - 1]!, onInput: (v) => this.act(() => this.change({ speed: v })) });
    const go = btn(X.shake, 'shake', () => this.act(() => this.shake()), 'mk-btn mk-btn-primary');
    b.appendChild(go);
    const bars = X.bars.map((t) => bar(b, t));
    const crack = el('p', 'mk-exp-note');
    b.appendChild(crack);
    this.res = resultLine(b);
    addRow(
      b,
      btn(UI.demo, 'demo', () => this.demo()),
      btn(UI.reset, 'reset', () => this.restart())
    );
    const todo = new Todo(b, X.todo);
    const table = el('div');
    b.appendChild(table);
    const n = el('p', 'mk-exp-note');
    for (const k of ['exp', 'simple', '흔들림은 실제보다 크게 그렸어요', '빗대가 붉으면 눌리고 푸르면 당겨지는 때예요']) n.append(noteEl(k), ' ');
    b.appendChild(n);
    p.text(GAME.desc);
    cards(b, GAME_CARDS);
    infoInto(p, GAME, B_COLOR);
    this.ui = { how, tip, levels, methods, partHead, parts, speed, go, bars, crack, todo, table };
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
    this.running = false;
  }
  private view(): void {
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp < 0.7 ? 1.75 : asp < 1.3 ? 1.4 : 1.22;
    const cy = 0.72 * S;
    this.x?.focus({ pos: [ORIGIN.x + 0.7 * k, cy + 0.55 * k, ORIGIN.z + 4.6 * k], target: [ORIGIN.x, cy, ORIGIN.z] }, 0.8);
    this.x?.setOrbitLimits(1.8, 11);
  }

  /** 사람의 조작: 시범의 모습이면 처음으로 되돌린 뒤 한다. 흔들리는 동안은 바꾸지 않는다 */
  private act(f: () => void): void {
    if (this.demoed) {
      const ended = demoOver(this.res);
      this.restart();
      f();
      if (this.res) cutNote(this.res, ended);
    } else if (this.running) this.res?.set('info', X.busy);
    else f();
    this.sync();
  }
  private restart(): void {
    this.script.stop();
    this.demoed = false;
    this.did = [false, false, false, false, false];
    this.rows = [null, null, null, null];
    this.q = { ...START, level: 1 };
    this.still();
    this.res?.set('', '');
    this.sync();
  }
  /** 흔들림을 멈추고 건물을 바로 세운다(금도 지운다 — 새 건물) */
  private still(): void {
    this.running = false;
    this.chain = new Chain(frameOf4(this.q));
    this.t = this.g = this.drift = this.base = this.acc = 0;
    this.out = null;
  }
  private change(p: Partial<Cfg>): void {
    this.q = { ...this.q, ...p };
    this.still();
    this.res?.set('', '');
  }
  private part(k: number): void {
    const { method: m } = this.q;
    if (m === 1) this.change(k ? { wrap: !this.q.wrap } : { walls: !this.q.walls });
    else if (m === 2) this.change({ gap: !this.q.gap });
    else if (m === 3) this.change(k ? { mass: !this.q.mass } : { damper: !this.q.damper });
  }
  private partOn(k: number): boolean {
    const q = this.q;
    return q.method === 1 ? (k ? q.wrap : q.walls) : q.method === 2 ? q.gap : k ? q.mass : q.damper;
  }
  private shake(): void {
    this.still();
    this.running = true;
    this.res?.set('info', X.shaking);
  }
  private get all(): boolean {
    return this.did.every((v, i) => v || (i === 4 && this.easy));
  }
  private arrive(): void {
    this.running = false;
    const { q } = this;
    const o = run(q);
    this.out = o;
    const v = verdict(q, o);
    const T = X.tell;
    /** 같은 땅에서 아무것도 달지 않은 뼈대가 휘는 정도 */
    const plain = (): number => run({ ...q, method: 0 }).drift;
    let good = false;
    let text = '';
    if (v === 'bare' || v === 'bareWeak') text = T[v];
    else if (v === 'noWalls') text = o.crack === 2 ? T.noWalls : T.bareWeak;
    // 벽을 더해 오히려 더 휜 빠르기에서는 「덜 휘었지만」 이라고 하지 않는다
    else if (v === 'noWrap') text = o.crack < 2 ? T.noWrapWeak : o.drift < plain() ? T.noWrap : T.near;
    else if (q.method === 3 && !q.damper && q.mass && o.drift >= plain()) text = T.massNo;
    else if (v === 'stillDeep') text = q.method === 3 && !q.damper ? T.massOnly : T.near;
    else if (v === 'isolate') {
      good = true;
      text = baseLevel(o.base) < 2 ? T.isolateWeak : T.isolate;
    } else if (v === 'resist') {
      good = true;
      text = o.crack ? T.resist : T.resistClean;
    } else {
      good = v === 'damp';
      text = T[v];
    }
    const strong = q.level === 2;
    const was = this.all;
    if (strong && (good || v === 'bare')) {
      this.did[q.method] = true;
      this.rows[q.method] = { ...o, speed: q.speed };
    } else if (good || v === 'bare') text += ` ${X.raise}`;
    if (q.method === 0 && !this.easy && strong) {
      if (q.speed === 3) this.did[4] = true;
      text += ` ${q.speed === 3 ? X.sweepOk : X.sweepNo}`;
    }
    if (this.demoed) this.res?.set('info', this.script.left ? text : `${text} ${X.done} ${UI.demoEnd}`);
    else if (this.all && !was) this.res?.set('ok', `${text} ${X.done}`);
    else if (good || q.method === 0) this.res?.set('info', this.all || !good ? text : `${text} ${X.next}`);
    else this.res?.set('bad', text);
  }
  /** 쉬움에서 다음에 할 일: [글, 누를 단추] */
  private hint(): [string, HTMLElement | null] {
    const u = this.ui!;
    const { q } = this;
    const m = this.did.indexOf(false) as Method;
    const T = X.tips;
    if (q.level !== 2) return [T.level, u.levels.buttons[2]!];
    if (q.method !== m) return [m === 0 ? T.bare : fill(T.method, { 이름: X.methods[m]! }), u.methods.buttons[m]!];
    if (m > 0 && !this.partOn(0)) return [fill(T.part, { 이름: X.parts[m]! }), u.parts[0]!];
    if (m === 1 && !q.wrap) return [fill(T.part, { 이름: X.parts2[1]! }), u.parts[1]!];
    return [m === 0 ? `${T.bare} ${T.go}` : T.go, u.go];
  }
  private sync(): void {
    const u = this.ui;
    if (!u) return;
    const { q } = this;
    setText(u.how, this.easy ? X.easy : X.normal);
    u.levels.set(q.level);
    u.methods.buttons.forEach((b, i) => {
      b.className = `${i === q.method ? 'sel ' : ''}${this.did[i] ? 'good' : ''}`.trim();
      b.setAttribute('aria-pressed', String(i === q.method));
    });
    show(u.partHead, q.method > 0);
    u.parts.forEach((b, k) => {
      const name = (k ? X.parts2 : X.parts)[q.method]!;
      show(b, !!name);
      setText(b, name);
      const on = !!name && this.partOn(k);
      b.className = on ? 'sel' : '';
      b.setAttribute('aria-pressed', String(on));
    });
    show(u.speed.el, !this.easy);
    u.speed.set(q.speed);
    u.todo.set(this.did);
    show(u.todo.root.children[4] as HTMLElement, !this.easy);
    const all = this.all;
    const free = !this.demoed && !this.running;
    const [text, on] = this.easy && !all ? this.hint() : ['', null];
    show(u.tip, !this.demoed);
    setText(u.tip, all ? UI.again : this.easy ? text : this.did.slice(0, 4).every(Boolean) ? X.tips.sweep : X.normalTip);
    blinkOnly([...u.levels.buttons, ...u.methods.buttons, ...u.parts, u.go], free ? on : null);
    setText(u.crack, this.out ? X.cracks[this.out.crack]! : '');
    const key = this.rows.map((r) => (r ? `${r.speed}:${r.drift.toFixed(4)}` : '')).join('|');
    if (u.table.dataset.n !== key) {
      u.table.dataset.n = key;
      u.table.replaceChildren();
      const rows = this.rows.map((r, m) => (r ? [this.easy ? X.methods[m]! : fill(X.tableAt, { 방법: X.methods[m]!, 빠르기: X.speedText[r.speed - 1]! }), driftWord(r.drift), baseWord(m as Method, r.base), X.cracks[r.crack]!] : null)).filter((r) => r !== null);
      if (rows.length) tableInto(u.table, X.tableHead, [X.tableRow, ...rows]);
    }
  }
  private demo(): void {
    this.restart();
    this.demoed = true;
    const T = (f: () => void) => (): void => {
      f();
      this.sync();
    };
    const s: Step[] = [[0.5, T(() => this.change({ level: 2 }))]];
    let t = 1.4;
    const one = (m: Method, parts: number): void => {
      if (m) s.push([t, T(() => this.change({ method: m }))]);
      for (let k = 0; k < parts; k++) s.push([t + 1 + k * 0.9, T(() => this.part(k))]);
      t += m ? 1.2 + parts * 0.9 : 0;
      s.push([t, T(() => this.shake())]);
      t += LEN + 3.6;
    };
    one(0, 0);
    one(1, 2);
    one(2, 1);
    one(3, 2);
    this.script.start(s);
    this.sync();
  }
  update(): void {
    // 움직임은 update2 에서(관의 update 와 같은 걸음으로 한 번만)
  }
  update2(dt0: number): void {
    if (!this.x) return;
    let total = Math.min(dt0, 0.05) * DEV.fast;
    while (total > 1e-6 && this.x) {
      const dt = Math.min(total, 0.02);
      total -= dt;
      this.stepBy(dt);
    }
    if (this.x) this.draw();
  }
  private carry = 0;
  private stepBy(dt: number): void {
    this.script.update(dt);
    this.time += dt;
    if (!this.running) return;
    // 판정과 같은 걸음(DT)으로 돌린다
    this.carry += dt;
    const { q } = this;
    let work = 0;
    while (this.carry >= DT) {
      this.carry -= DT;
      const [g, gv] = quake(this.t, AMP[q.level]!, TG[q.speed - 1]!, LEN);
      this.chain.step(DT, g, gv);
      this.t += DT;
      this.g = g;
      this.drift = Math.max(this.drift, driftOf(this.chain));
      this.base = Math.max(this.base, Math.abs(this.chain.x[0]! - g));
      work = Math.max(work, Math.abs(this.chain.v[2]! - this.chain.v[1]!));
    }
    this.acc += (Math.min(1, work * 6) - this.acc) * Math.min(1, dt * 6);
    if (this.t >= LEN) {
      this.arrive();
      this.sync();
    }
  }
  private draw(): void {
    const { q } = this;
    if (!this.running) {
      // 멈춘 뒤에는 남은 흔들림이 잦아든다
      this.acc *= 0.9;
      const x = this.chain.x;
      for (let i = 0; i < x.length; i++) x[i]! *= 0.93;
      this.g *= 0.93;
    }
    this.s.draw(q, this.chain.x, this.g, crackOf(q, this.drift), this.acc, this.time);
    const u = this.ui;
    if (!u) return;
    u.bars[0]!.set([0.25, 0.6, 1][q.level]!, X.levels[q.level]!, 'rgba(169,130,88,.8)');
    u.bars[1]!.set(clamp01(this.drift / 0.06), this.out ? driftWord(this.out.drift) : '', 'rgba(224,150,60,.8)');
    u.bars[2]!.set(q.method === 2 ? clamp01(this.base / 0.06) : 0, q.method !== 2 ? X.noBase : this.out ? baseWord(2, this.out.base) : '', 'rgba(42,157,143,.75)');
  }
}
