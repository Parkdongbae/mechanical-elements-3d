// ★ wood-geojung-game 「거중기로 돌 들기」 — 셋째 구역 북쪽 마당(큰 거중기 모형 진열) + 전용 장면 체험.
// 단계(고정도르래 → 움직도르래 하나 → 둘 → 거중기) → 줄 거는 방법 → 사람 수 → 당기기. 같은 돌을 들며 힘 · 당긴 줄 · 일을 막대로 견준다.
// 판정은 sim.ts, 장면은 scene.ts, 글은 labs.ts 의 X_CRANE. 단추는 들어올 때 한 번만 짓고 글과 상태만 바꾼다. 다 끝낸 뒤에도 다시 들어 볼 수 있다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { compileThen } from '../../../../shared/compileThen';
import { type Ctx, type Part, C_COLOR, btn, ease, el, ensureCss, infoInto, light, resultLine, tableInto } from '../common';
import { CRANE, CRANE_CARDS, UI, fill } from '../data';
import { STONE } from '../force';
import { CutKeep, DEV, Script, TITLES, bar, blinkOnly, cards, cutNote, demoOver, picks, setText, show, slide, type Bar, type Picks, type Slide, type Step } from '../kit';
import { X_CRANE as X } from '../labs';
import { COL, box, cylY, join, paint, personG } from '../mech';
import { DX, LIFT, Rig, frameG, winchG } from '../c/crane';
import { ROOM_H, YARD_BACK, YARD_FRONT, YARD_W, YARD_X, type Slot } from '../zone';
import { CraneScene, ORIGIN, S } from './scene';
import { dry, force, need, rises, strands, verdict, type Verdict } from './sim';

const COUNT = ['', '한', '두', '세', '네'];

export function buildYard(c: Ctx, s: Slot): Part {
  // ── 관 안 마당: 큰 거중기 모형 ──
  const bz = (YARD_BACK + YARD_FRONT) / 2;
  const root = new THREE.Group();
  root.name = 'wd:yard';
  root.position.set(YARD_X, 0, bz);
  c.kit.root.add(root);
  const K = 2.55;
  const d = YARD_FRONT - YARD_BACK;
  const base = join([
    paint(box(YARD_W, 0.08, d, 0, 0.04, 0), COL.soil),
    ...[-1, 1].flatMap((k) => [paint(box(YARD_W, 0.12, 0.12, 0, 0.06, k * (d / 2 - 0.06)), COL.stoneDark), paint(box(0.12, 0.12, d - 0.24, k * (YARD_W / 2 - 0.06), 0.06, 0), COL.stoneDark)]),
    // 쌓아 둔 돌
    paint(box(0.8, 0.45, 0.55, -2.4, 0.305, -1.5), COL.stoneLight),
    paint(box(0.7, 0.4, 0.5, -1.5, 0.28, -1.6), COL.stone),
    paint(box(0.7, 0.4, 0.5, -2.05, 0.73, -1.52), COL.stone),
    paint(cylY(0.05, 0.9, 2.9, 0.53, -1.7, 10), COL.woodDark)
  ]);
  c.painted.push(base.translate(YARD_X, 0, bz));
  const men: THREE.BufferGeometry[] = [];
  for (const k of [-1, 1]) for (const z of [-0.24, 0.24]) men.push(...personG(0.42, z > 0 ? COL.person : COL.person2, k * (DX + 0.25), z));
  c.painted.push(join([...frameG(), ...winchG(), ...men]).scale(K, K, K).translate(YARD_X, 0.08, bz));
  const m = new THREE.Group();
  m.scale.setScalar(K);
  m.position.y = 0.08;
  root.add(m);
  const rig = new Rig(c, m, true);
  const yard = (t: number): void => {
    const h = LIFT * (0.5 - 0.5 * Math.cos(t * 0.35));
    rig.draw({ sides: 2, n: 4, lift: [h, h] });
  };
  yard(0);
  c.kit.collider.addBox(YARD_X, bz, YARD_W / 2, d / 2);
  light(c, [YARD_X, 5.4, YARD_FRONT + 1.8], [YARD_X, 1.4, bz], { intensity: 150, angle: 0.62, shadow: true, hang: ROOM_H });
  TITLES.add(CRANE.title, [YARD_X, 0.3, YARD_FRONT + 0.03], { yaw: 0, color: C_COLOR });

  const scene = new CraneScene(c);
  c.kit.root.add(scene.group);
  const exp = new CraneExp(scene);
  c.kit.station({ id: CRANE.id, title: CRANE.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.0, verb: CRANE.verb, experience: exp, desc: CRANE.desc });
  let frames = 0;
  let gone = false;
  DEV.report[`${CRANE.id}:dry`] = dry;
  return {
    update(dt, t) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warm(c, scene, () => !gone && !exp.isOpen());
      if (!exp.isOpen() && c.kit.camera.position.distanceTo(root.position) < 20) yard(t);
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
function warm(c: Ctx, scene: CraneScene, alive: () => boolean): void {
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
      console.warn('[wood] warm', e);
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

interface Ui {
  how: HTMLElement;
  stages: Picks;
  goal: HTMLElement;
  rigs: Picks[];
  one: Slide;
  both: Slide;
  speed: Slide[];
  need: HTMLElement;
  pull: HTMLButtonElement;
  bars: Bar[];
  table: HTMLElement;
}

class CraneExp implements Experience {
  private x: ExperienceCtx | null = null;
  private easy = true;
  private stage = 0;
  private rig = -1;
  private people = 1;
  private speed = [2, 1];
  private did = [false, false, false, false];
  private running = false;
  private v: Verdict = 'ok';
  /** 돌이 오른 정도(왼쪽 · 오른쪽, 0~1) */
  private k: [number, number] = [0, 0];
  /** 당긴 뒤 흐른 시간(오르지 않을 때 멈추는 때를 잰다) */
  private pulled = 0;
  /** 끝까지 올린 돌이 그대로 있나 */
  private held = false;
  private time = 0;
  private demoed = false;
  private script = new Script();
  private cut = new CutKeep();
  private res: ReturnType<typeof resultLine> | null = null;
  private ui: Ui | null = null;

  constructor(private s: CraneScene) {
    DEV.report[CRANE.id] = () => ({ easy: this.easy, stage: this.stage, rig: this.rig, people: this.people, speed: this.speed, did: this.did, running: this.running, v: this.v, k: this.k, held: this.held, res: this.res?.kind() });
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
    p.title(CRANE.title, CRANE.line);
    this.easy = true;
    p.choices([...UI.levels], (i) => {
      this.easy = i === 0;
      const [was, ended] = [this.demoed, demoOver(this.res)];
      this.restart();
      if (was && this.res) cutNote(this.res, ended);
    });
    const how = el('p', 'mk-exp-note', X.easy);
    b.appendChild(how);
    const stages = picks(b, 'stage', X.stages, 0, (i) => this.act(() => this.setStage(i)), X.stageHead);
    stages.buttons.forEach((q) => (q.style.flex = '1 1 45%'));
    const goal = el('p', 'wdh-tip', X.goal[0]!);
    b.appendChild(goal);
    const rigs = X.rigs.map((t, s) => picks(b, `rig${s}-`, t, -1, (i) => this.act(() => this.setRig(i)), X.rigHead));
    const people = (max: number, key: string, f: string): Slide => slide(p, key, { label: X.people, min: 1, max, value: 1, format: (v) => fill(f, { 수: v }), onInput: (v) => this.act(() => this.setPeople(v)) });
    const one = people(8, 'people', X.peopleFmt);
    const both = people(4, 'both', X.peopleBoth);
    const speed = X.speeds.map((label, i) => slide(p, `speed${i}`, { label, min: 1, max: 3, value: this.speed[i]!, format: (v) => fill(X.speedFmt, { 수: v }), onInput: (v) => this.act(() => this.setSpeed(i, v)) }));
    const needEl = el('p', 'mk-exp-note');
    b.appendChild(needEl);
    const pull = btn(X.pull[0]!, 'pull', () => this.act(() => this.pull()), 'mk-btn mk-btn-primary');
    b.appendChild(pull);
    const bars = X.bars.map((t) => bar(b, t));
    this.res = resultLine(b);
    const r2 = el('div', 'wdh-row');
    r2.append(
      btn(UI.demo, 'demo', () => this.demo()),
      btn(UI.reset, 'reset', () => this.restart())
    );
    b.appendChild(r2);
    const table = el('div');
    b.appendChild(table);
    const n = el('p', 'mk-exp-note');
    for (const q of [...X.notes, '초록색 줄이 돌을 받치는 줄이고, 노란 화살표가 돌의 무게예요']) n.append(noteEl(q), ' ');
    b.appendChild(n);
    p.text(CRANE.desc);
    cards(b, CRANE_CARDS);
    infoInto(p, CRANE, C_COLOR);
    this.ui = { how, stages, goal, rigs, one, both, speed, need: needEl, pull, bars, table };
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
    const k = asp < 0.7 ? 1.95 : asp < 1.3 ? 1.5 : 1.28;
    const cx = ORIGIN.x + 0.5; // 여덟 사람이 선 줄 끝까지 창에 가리지 않게
    const cy = 0.72 * S;
    this.x?.focus({ pos: [cx + 0.5 * k, cy + 0.75 * k, ORIGIN.z + 4.3 * k], target: [cx, cy, ORIGIN.z] }, 0.8);
    this.x?.setOrbitLimits(1.4, 10);
  }

  /** 사람의 조작: 시범의 모습이면 처음으로 되돌린 뒤 한다. 당기는 동안은 잠근다 */
  private act(f: () => void): void {
    if (this.demoed) {
      const ended = demoOver(this.res);
      this.restart();
      f();
      this.cut.start(this.res, ended);
    } else if (this.running) this.res?.set('info', X.busy);
    else {
      f();
      this.cut.again(this.res);
    }
    this.sync();
  }
  private restart(): void {
    this.script.stop();
    this.cut.stop();
    this.demoed = false;
    this.did = [false, false, false, false];
    this.stage = 0;
    this.fresh();
    this.res?.set('', '');
    this.sync();
  }
  private fresh(): void {
    this.rig = -1;
    this.people = 1;
    this.speed = [2, 1];
    this.rest();
  }
  /** 돌을 내려놓는다 */
  private rest(): void {
    this.running = false;
    this.held = false;
    this.pulled = 0;
  }
  private setStage(i: number): void {
    this.stage = i;
    this.k = [0, 0];
    this.fresh();
    this.res?.set('', '');
  }
  private setRig(i: number): void {
    this.rig = i;
    this.rest();
    this.k = [0, 0];
    this.res?.set('info', X.rigTell[this.stage]![i]!);
  }
  private setPeople(v: number): void {
    this.people = v;
    this.rest();
    this.res?.set('', '');
  }
  private setSpeed(i: number, v: number): void {
    this.speed[i] = v;
    this.rest();
    this.res?.set('', '');
  }
  private pull(): void {
    if (this.rig < 0) return void this.res?.set('info', X.pickRig);
    this.rest();
    this.k = [0, 0];
    this.v = verdict(this.stage, this.rig, this.people, !this.easy);
    this.running = true;
    this.res?.set('info', X.pulling);
  }
  private get tilting(): boolean {
    return this.stage === 3 && this.speed[0] !== this.speed[1];
  }
  private arrive(): void {
    this.running = false;
    const { stage, rig, v } = this;
    if (v === 'hand') return void this.res?.set('bad', X.hand);
    if (v === 'few') return void this.res?.set('bad', X.few[stage]!);
    if (v === 'fewWrong') return void this.res?.set('bad', fill(X.fewWrong, { 힘: force(stage, rig), 가닥: COUNT[strands(stage, rig)]! }));
    if (this.tilting) return void this.res?.set('bad', X.tilt[this.speed[0]! > this.speed[1]! ? 0 : 1]!);
    this.held = true;
    if (v === 'wrongRig') return void this.res?.set('info', X.wrongRig[stage]!);
    if (v === 'many') return void this.res?.set('info', X.many);
    this.did[stage] = true;
    const text = X.up[stage]!;
    const all = this.did.every(Boolean);
    if (this.demoed) this.res?.set('info', this.script.left ? text : `${text} ${X.allOk} ${UI.demoEnd}`);
    else if (all) this.res?.set('ok', `${text} ${X.allOk}`);
    else this.res?.set('info', `${text} ${stage < 3 && !this.did[stage + 1] ? X.next : X.left}`);
  }
  private sync(): void {
    const u = this.ui;
    if (!u) return;
    const { stage, rig } = this;
    const four = stage === 3;
    setText(u.how, this.easy ? X.easy : X.normal);
    u.stages.buttons.forEach((q, i) => {
      q.className = `${i === stage ? 'sel ' : ''}${this.did[i] ? 'good' : ''}`.trim();
      q.setAttribute('aria-pressed', String(i === stage));
    });
    setText(u.goal, X.goal[stage]!);
    u.rigs.forEach((q, i) => {
      show(q.root, i === stage);
      q.set(rig);
    });
    show(u.one.el, !four);
    show(u.both.el, four);
    u.one.set(Math.min(8, this.people));
    u.both.set(Math.min(4, this.people));
    u.speed.forEach((q, i) => {
      show(q.el, four);
      q.set(this.speed[i]!);
    });
    const tell = rig >= 0 && strands(stage, rig) > 0;
    setText(u.need, this.easy && tell ? fill(four ? X.needBoth : X.need, { 수: need(stage, rig) }) : X.needNormal);
    setText(u.pull, X.pull[four ? 1 : 0]!);
    // 쉬움: 다음에 누를 것이 반짝인다(다 끝낸 뒤와 시범에서는 끈다)
    const hint = this.easy && !this.demoed && !this.running && !this.did.every(Boolean);
    const nextStage = this.did.indexOf(false);
    const ready = rig === 1 && this.people >= need(stage, rig) && !this.tilting && !this.held;
    blinkOnly([...u.stages.buttons, u.pull], !hint ? null : this.did[stage] && this.held ? u.stages.buttons[nextStage] : ready ? u.pull : null);
    // 표: 해낸 단계만
    const rows = this.did.map((d, i) => (d ? [X.stages[i]!, String(strands(i, 1)), fill(X.barFmt, { 수: force(i, 1) }), fill(X.barFmt, { 수: strands(i, 1) }), fill(X.barFmt, { 수: STONE })] : null)).filter((r) => r !== null);
    if (u.table.dataset.n !== String(this.did)) {
      u.table.dataset.n = String(this.did);
      u.table.replaceChildren();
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
    const s: Step[] = [];
    let t = 0.6;
    for (let i = 0; i < 4; i++) {
      s.push([t, T(() => this.setStage(i))], [t + 1.2, T(() => this.setRig(1))], [t + 3.0, T(() => this.setPeople(need(i, 1)))]);
      if (i === 3) s.push([t + 3.6, T(() => this.setSpeed(0, 1))]);
      s.push([t + 4.4, T(() => this.pull())]);
      t += 4.4 + this.span(i) + 3.2;
    }
    this.script.start(s);
    this.sync();
  }
  /** 돌을 끝까지 올리는 데 걸리는 시간 */
  private span(stage: number): number {
    return 2.6 + stage * 0.5;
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
    if (this.running) {
      this.pulled += dt;
      const up = rises(this.v);
      const v = dt / this.span(this.stage);
      if (up) {
        const f = this.tilting ? this.speed.map((q) => q / Math.max(...this.speed)) : [1, 1];
        this.k = [Math.min(1, this.k[0] + v * f[0]!), Math.min(1, this.k[1] + v * f[1]!)];
      }
      const stop = !up ? this.pulled > 1.6 : this.tilting ? Math.abs(this.k[0] - this.k[1]) > 0.24 : this.k[0] >= 1;
      if (stop) {
        this.arrive();
        this.sync();
      }
    } else if (!this.held && this.res?.kind() !== 'bad') this.k = [ease(this.k[0], 0, dt, 6), ease(this.k[1], 0, dt, 6)];
  }
  private draw(): void {
    const { stage, rig } = this;
    this.s.draw({ stage, rig, people: this.people, k: this.k, busy: this.running }, this.time);
    const u = this.ui;
    if (!u) return;
    // 막대: 힘은 줄을 건 대로, 줄과 일은 돌이 오른 만큼
    const on = rig >= 0 && strands(stage, rig) > 0;
    const n = on ? strands(stage, rig) : 0;
    const k = (this.k[0] + this.k[1]) / 2;
    const F = on ? force(stage, rig) : 0;
    const f1 = (v: number): string => String(Math.round(v * 10) / 10);
    u.bars[0]!.set(F / STONE, on ? fill(X.barFmt, { 수: F }) : '', 'rgba(224,160,48,.75)');
    u.bars[1]!.set((n * k) / STONE, on ? fill(X.barPart, { 수: f1(n * k), 끝: n }) : '', 'rgba(154,120,200,.75)');
    u.bars[2]!.set(on ? k : 0, on ? fill(X.barPart, { 수: f1(STONE * k), 끝: STONE }) : '', 'rgba(42,157,143,.75)');
  }
}
