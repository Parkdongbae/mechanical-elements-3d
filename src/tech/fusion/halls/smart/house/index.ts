// ★ smart-house 「스마트 팜 온실 조절」 — 셋째 구역 북쪽의 온실 마당(겉모습: 알맞은 규칙으로 하루가 지나간다) + 전용 장면 체험.
// 세 단계: 1 손으로(재고 표와 견주어 손길 고르기) · 2 규칙으로(기준 숫자를 놓고 하루 돌리기) · 3 물까지(흙 수분 규칙 더하기). 띠 안 20시간이 넘으면 성공(체험용 기준).
// 실패마다 까닭: 창과 난방이 겹침 / 한 번만 잼 / 밤에 낮 기준 / 규칙이 없음 / 기준이 높거나 낮음 / 흙이 마름 / 젖음(sim.ts 가 고른다).
// 셈은 sim.ts, 모형과 장면은 rig.ts, 글은 data.ts 의 HOUSE. 개발 중에는 window.__smartHouse 로 상태를 읽고 fast 로 시간을 빠르게 돌린다(검증 스크립트).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, btn, el, ensureCss, infoInto, mixInto, resultLine, tag, C_COLOR } from '../common';
import { HOUSE, STATIONS, UI, fill } from '../data';
import { type Slot, YARD_X, YARD_FRONT, YARD_W } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type Bar, type Seg, SMALL, addRow, bar, chainRow, pickSeg, toggles } from '../kit';
import { HouseRig, ORIGIN, buildHouseScene, type HouseScene } from './rig';
import { PASS, STEPS, type Day, type Rules, isDay, runDay } from './sim';
import { compileThen } from '../../../../shared/compileThen';

const T = STATIONS['smart-house'];
/** 시범과 쉬움에 맞춰 둔 기준. 낮은 두 기준을 2 ℃ 벌린다(1 ℃ 면 식히자마자 난방이 켜진다) */
const GOOD: Rules = [27, 25, 17, 16];
/** 하루를 돌려 보이는 시간(초) */
const RUN_SEC = 9;
const YZ = -9.75;

/** 마당 겉모습 + 전시대 */
export function buildHouseYard(c: Ctx, s: Slot): Part {
  const show = new HouseRig(c);
  show.group.position.set(YARD_X, 0, YZ);
  show.group.remove(show.fixed);
  show.fixed.position.copy(show.group.position);
  c.statics.add(show.fixed);
  c.kit.root.add(show.group);
  for (const [text, p] of HouseRig.tags()) SMALL.bag.add(text, [YARD_X + p[0], p[1], YZ + p[2]], { color: C_COLOR });
  const t = tag(HOUSE.tag, 0.15, C_COLOR);
  t.position.set(YARD_X, 4.02, YZ - 0.95);
  c.kit.root.add(t);
  c.kit.collider.addBox(YARD_X, (-11.9 + YARD_FRONT) / 2 - 0.4, YARD_W / 2 - 0.5, (YARD_FRONT + 11.9) / 2 - 0.4);

  const scene = buildHouseScene(c);
  c.kit.root.add(scene.group);
  const exp = new HouseExp(scene);
  const day = runDay(GOOD, true, 1, true);
  let frames = 0;
  let gone = false;
  let auto = 20;
  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.6, verb: T.verb, experience: exp, desc: T.desc });
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warmScene(c, scene, () => !gone && !exp.isOpen());
      if (exp.isOpen()) return;
      const d = Math.min(dt, 0.1);
      auto = (auto + d * 6) % (STEPS + 24);
      follow(show, day, auto, true);
      show.update(d);
    },
    dispose() {
      gone = true;
      exp.exit();
    }
  };
}

/** 하루 기록의 u 번째 걸음을 모형에 옮긴다 */
function follow(r: HouseRig, day: Day, u: number, water: boolean): void {
  const i = Math.min(STEPS - 1, Math.floor(u));
  const s = day.steps[i]!;
  const v = r.v;
  v.steps = day.steps;
  v.upTo = u;
  v.useWater = water;
  v.h = s.h;
  v.soil = s.soil;
  // 장치가 짧게 껐다 켜지는 것이 깜박임으로 보이지 않게 둘레 걸음까지 본다
  const near = day.steps.slice(Math.max(0, i - 2), i + 3);
  v.vent = near.some((k) => k.vent);
  v.heat = near.some((k) => k.heat);
  // 한때에 함께 켜진 적이 없으면 함께 켜진 것처럼 보이지 않게 지금(또는 바로 앞뒤) 것만 보인다
  if (v.vent && v.heat && !near.some((k) => k.vent && k.heat)) {
    const k = s.vent || s.heat ? s : near.find((q) => q.vent || q.heat)!;
    v.vent = k.vent;
    v.heat = k.heat;
  }
  v.water = near.some((k) => k.water);
  v.sense = u < STEPS;
  if (u >= STEPS) v.vent = v.heat = v.water = false;
}

/** 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게) — 앞 관 card/index.ts 의 방법 그대로 */
function warmScene(c: Ctx, scene: HouseScene, alive: () => boolean): void {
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
      console.warn('[smart] warm', e);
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
      cam.position.set(ORIGIN.x, 2.4, ORIGIN.z + 6);
      cam.lookAt(ORIGIN.x, 1.4, ORIGIN.z);
      cam.updateMatrixWorld();
      // 그림자 프로그램은 바로 앞 틀의 조명 구성으로 엮이므로 두 번 그려야 체험 장면의 것이 나온다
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

class HouseExp implements Experience {
  private x: ExperienceCtx | null = null;
  private host: HTMLElement | null = null;
  private stageSeg: Seg | null = null;
  private res: ReturnType<typeof resultLine> | null = null;
  private chain: ReturnType<typeof chainRow> | null = null;
  private resultBox: HTMLElement | null = null;
  private head: HTMLElement | null = null;
  private rows: HTMLElement | null = null;
  /** 규칙 블록의 글과 켜짐을 지금 값에 맞추는 일들 */
  private paints: (() => void)[] = [];
  private hoursBar: Bar | null = null;
  private table: HTMLElement[] = [];
  private stage = 0;
  private easy = true;
  private done = [false, false, false];
  private demo = false;
  private t = 0;
  private timers: { at: number; fn: () => void }[] = [];
  /** 1단계: 몇째 재기인가 · 답한 뒤 기다리는 중인가 */
  private read = 0;
  private wait = false;
  private rules: Rules = [null, null, null, null];
  /** 보통 2단계에서 스스로 맞춘 규칙(3단계로 잇는다) */
  private kept: { rules: Rules; again: boolean } | null = null;
  private again = true;
  private water = 0;
  private day: Day | null = null;
  private u = 0;
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private s: HouseScene) {
    if (import.meta.env.DEV) (window as unknown as { __smartHouse?: HouseExp }).__smartHouse = this;
  }

  state(): Record<string, unknown> {
    return { open: !!this.x, stage: this.stage, easy: this.easy, done: [...this.done], demo: this.demo, read: this.read, wait: this.wait, rules: [...this.rules], again: this.again, water: this.water, running: !!this.day && this.u < STEPS, hours: this.day?.hours ?? -1, why: this.day?.why ?? '', kind_: this.res?.kind() ?? '', text: this.res?.el.textContent ?? '', result: this.resultBox?.textContent ?? '' };
  }

  isOpen(): boolean {
    return !!this.x;
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(T.title, T.line);
    mixInto(p.body, T.mix);
    pickSeg(p, '', UI.levels, 'lv', (i) => {
      this.easy = i === 0;
      this.render();
    });
    this.stageSeg = pickSeg(p, '', HOUSE.stages, 'stage', (i) => {
      this.stage = i;
      this.render();
    });
    this.host = el('div', 'fs-host');
    p.body.appendChild(this.host);
    addRow(p.body, btn(UI.demo, 'demo', () => this.startDemo()), btn(UI.reset, 'resetAll', () => this.resetAll()));
    this.resultBox = el('div');
    p.body.appendChild(this.resultBox);
    p.text(T.desc);
    const n = el('p', 'mk-exp-note');
    for (const k of [...HOUSE.notes, 'simple', UI.wires, UI.bandNote]) n.append(noteEl(k), ' ');
    p.body.appendChild(n);
    infoInto(p, T, C_COLOR);
    this.stage = 0;
    this.easy = true;
    this.done = [false, false, false];
    this.kept = null;
    this.render();
  }

  exit(): void {
    if (!this.x) return;
    this.s.group.visible = false;
    this.x = null;
    this.host = this.resultBox = this.head = this.rows = null;
    this.res = null;
    this.chain = null;
    this.stageSeg = null;
    this.hoursBar = null;
    this.table = [];
    this.timers = [];
    this.demo = false;
    this.day = null;
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.55 : 1.25;
    x.focus({ pos: [ORIGIN.x + 0.1, 2.1 + 0.4 * k, ORIGIN.z + 5.3 * k], target: [ORIGIN.x, asp < 0.7 ? 1.75 : 1.95, ORIGIN.z - 0.4] }, 0.8);
    x.setOrbitLimits(2.4, 8.4);
  }

  private later(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }

  private resetAll(): void {
    this.done = [false, false, false];
    this.kept = null;
    this.stage = 0;
    this.stageSeg?.set(0);
    if (this.resultBox) this.resultBox.innerHTML = '';
    this.render();
  }

  // ───── 화면 짓기 ─────

  private reads(): (typeof HOUSE.reads)[number][] {
    return HOUSE.reads.filter((r) => !this.easy || r.easy);
  }

  /** 이 단계·난이도의 처음 규칙 */
  private freshRules(): void {
    const e = this.easy;
    if (this.stage === 1) this.rules = e ? [GOOD[0]!, GOOD[1]!, 27, 26] : [null, null, null, null];
    else this.rules = e ? [...GOOD] : [...(this.kept?.rules ?? [null, null, null, null])];
    this.again = e || (this.stage === 2 && !!this.kept?.again);
    this.water = 0;
  }

  private render(): void {
    const h = this.host;
    if (!h) return;
    h.innerHTML = '';
    this.demo = false;
    this.timers = [];
    this.read = 0;
    this.wait = false;
    this.day = null;
    this.u = 0;
    this.freshRules();
    h.appendChild(el('p', '', HOUSE.how[this.stage]));
    h.appendChild(el('p', 'mk-exp-note', this.easy ? HOUSE.easy[this.stage] : HOUSE.normal[this.stage]));
    h.appendChild(this.makeTable());
    this.head = null;
    this.rows = null;
    this.paints = [];
    this.hoursBar = null;
    if (this.stage === 0) {
      this.head = el('p', 'fs-count');
      h.appendChild(this.head);
      addRow(h, ...HOUSE.acts.map((t, i) => btn(t, `act${i}`, () => (this.hand(), this.act(i)))));
      this.chain = chainRow(h);
    } else {
      h.appendChild(el('div', 'fs-sec', HOUSE.ruleTitle));
      this.rows = el('div');
      h.appendChild(this.rows);
      this.makeRules(this.rows);
      addRow(h, btn(HOUSE.run, 'run', () => (this.hand(), this.run()), 'mk-btn mk-btn-primary'));
      this.chain = chainRow(h);
      const b = el('div');
      this.hoursBar = bar(b, HOUSE.bar, '#3fa862');
      h.appendChild(b);
    }
    this.res = resultLine(h);
    this.sync();
    this.stageLabels();
    this.view();
  }

  private makeTable(): HTMLElement {
    const T0 = HOUSE.table;
    const t = el('table', 'fs-table');
    t.appendChild(el('caption', '', T0.title));
    this.table = [
      [T0.day, T0.dayV],
      [T0.night, T0.nightV]
    ].map(([a, b]) => {
      const r = el('tr');
      r.append(el('th', '', a), el('td', '', b));
      t.appendChild(r);
      return r;
    });
    return t;
  }

  private stageLabels(): void {
    this.stageSeg?.el.querySelectorAll('button').forEach((b, i) => (b.textContent = this.done[i] ? `${HOUSE.stages[i]} · ${HOUSE.done}` : HOUSE.stages[i]!));
  }

  /** 창과 모형을 지금 상태에 맞춘다(하루를 돌리는 동안은 update 가 맡는다) */
  private sync(): void {
    const v = this.s.rig.v;
    v.useWater = this.stage === 2;
    if (this.stage === 0) {
      const list = this.reads();
      const r = list[Math.min(this.read, list.length - 1)]!;
      const over = this.read >= list.length;
      if (this.head) this.head.textContent = `${fill(HOUSE.readNo, { 수: Math.min(this.read + 1, list.length), 모두: list.length })} — ${fill(HOUSE.now, { 때: isDay(r.h) ? HOUSE.day : HOUSE.night, 시: r.h, 도: r.t })}`;
      this.table.forEach((q, i) => q.classList.toggle('sel', !over && (i === 0) === isDay(r.h)));
      v.steps = null;
      v.h = r.h;
      v.soil = 0.5;
      v.water = false;
      v.sense = true;
      v.hand = list.slice(0, this.read + 1).map((q, i) => [q.h, q.t, i < this.read || this.wait ? this.settled(q) : null]);
      if (!this.wait) {
        v.vent = v.heat = false;
        if (!over) this.chain?.set(1);
      }
      return;
    }
    v.hand = [];
    if (!this.day) {
      v.steps = null;
      v.h = 6.5;
      v.vent = v.heat = v.water = false;
      v.sense = false;
      v.soil = 0.5;
      this.chain?.set(0);
      this.hoursBar?.set(0);
    }
    this.drawRules();
  }

  /** 알맞게 손본 뒤의 온도 */
  private settled(r: (typeof HOUSE.reads)[number]): number {
    if (r.right === 2) return r.t;
    return isDay(r.h) ? (r.right === 0 ? 27.4 : 25.6) : r.right === 0 ? 17.4 : 15.6;
  }

  private drawRules(): void {
    for (const f of this.paints) f();
  }

  /** 규칙 블록을 한 번만 짓고 값이 바뀌면 글만 고친다 — 다시 지으면 누르고 있던 단추(시범 중)와 글쇠 초점을 잃는다 */
  private makeRules(box: HTMLElement): void {
    this.paints = [];
    const show = (e: HTMLElement, on: boolean): void => void (e.style.display = on ? '' : 'none');
    HOUSE.rules.forEach((a, i) => {
      // 쉬움: 2단계는 낮 규칙, 3단계는 온도 규칙이 모두 맞춰져 있다
      const fixed = this.easy && (this.stage === 2 || i < 2);
      const row = el('div', 'fs-rule');
      const step = (t: string, k: string, name: string, d: number): HTMLButtonElement => {
        const q = btn(t, k, () => {
          this.hand();
          this.touch();
          this.rules[i] = Math.max(5, Math.min(35, (this.rules[i] ?? 20) + d));
          this.sync();
        }, '');
        q.setAttribute('aria-label', name);
        return q;
      };
      const dn = step('−', `dn${i}`, HOUSE.minus, -1);
      const out = el('output');
      out.dataset.k = `val${i}`;
      const up = step('＋', `up${i}`, HOUSE.plus, 1);
      const tail = el('span');
      row.append(el('span', '', a), dn, out, up, tail);
      const sw = btn('', `sw${i}`, () => {
        const had = this.rules[i] !== null;
        this.hand();
        this.touch();
        this.rules[i] = had ? null : 20;
        this.sync();
      }, 'sw');
      if (!this.easy) row.appendChild(sw);
      box.appendChild(row);
      this.paints.push(() => {
        const val = this.rules[i]!;
        const has = val !== null;
        row.classList.toggle('off', !has);
        show(dn, has && !fixed);
        show(out, has);
        show(up, has && !fixed);
        out.textContent = has ? `${val} ℃` : '';
        tail.textContent = `${has ? '' : '… '}${HOUSE.ruleMid[i]} → ${HOUSE.ruleAct[i]}`;
        sw.textContent = has ? HOUSE.off : HOUSE.put;
      });
    });
    const pick = (title: string, labels: string[], key: string, now: () => number, set: (i: number) => void): void => {
      box.appendChild(el('div', 'fs-sec', title));
      const g = toggles(box, labels, key, (i) => {
        this.hand();
        this.touch();
        set(i);
        this.sync();
      });
      this.paints.push(() => g.paint(labels.map((_, i) => i === now())));
    };
    if (!this.easy) pick(HOUSE.again, HOUSE.agains, 'again', () => (this.again ? 1 : 0), (i) => (this.again = i === 1));
    if (this.stage === 2) pick(HOUSE.water, HOUSE.waters, 'water', () => this.water, (i) => (this.water = i));
  }

  /** 규칙을 바꾸면 앞에 돌린 하루와 글을 지운다 */
  private touch(): void {
    this.day = null;
    this.u = 0;
    this.res?.set('', '');
  }

  /** 사용자가 손댔다 — 시범이면 멈추고 이 단계의 처음으로 */
  private hand(): void {
    if (this.demo) this.render();
  }

  // ───── 1단계 ─────

  private act(i: number): void {
    const list = this.reads();
    if (this.wait) return;
    // 시범이나 내 차례가 끝난 뒤에 다시 누르면 첫 번째 재기부터 새로 한다
    if (this.read >= list.length) return this.render();
    const r = list[this.read]!;
    const v = this.s.rig.v;
    if (i !== r.right) {
      const B = HOUSE.handBad;
      const d = isDay(r.h);
      this.chain?.set(1, true);
      this.res?.set('bad', r.right === 2 ? B.fine : r.right === 0 ? (d ? B.hotDay : B.hotNight) : d ? B.coldDay : B.coldNight);
      return;
    }
    this.wait = true;
    this.chain?.set(3);
    this.res?.set('ok', HOUSE.handOk[i]!);
    this.sync();
    v.vent = i === 0;
    v.heat = i === 1;
    this.later(2.6, () => {
      this.wait = false;
      this.read++;
      if (this.read >= list.length) {
        this.sync();
        return this.pass(HOUSE.handDone);
      }
      this.res?.set('', '');
      this.sync();
    });
  }

  // ───── 2·3단계 ─────

  private run(): void {
    this.day = runDay(this.rules, this.again, this.water, this.stage === 2);
    this.u = 0;
    this.res?.set('info', HOUSE.running);
  }

  private judge(): void {
    const d = this.day!;
    const n = Math.floor(d.hours);
    const when = d.day ? HOUSE.day : HOUSE.night;
    const v = { 때: when, 수: n };
    if (d.why === 'ok') {
      this.chain?.set(3);
      return this.pass(fill(this.stage === 2 ? HOUSE.okWater : HOUSE.ok, v));
    }
    this.demo = false;
    this.chain?.set(d.why === 'once' ? 0 : d.why === 'noVent' || d.why === 'noHeat' ? 1 : 1, true);
    this.res?.set('bad', fill(HOUSE.bad[d.why], v));
  }

  private pass(text: string): void {
    const byDemo = this.demo;
    this.demo = false;
    if (!byDemo) this.done[this.stage] = true;
    if (!byDemo && !this.easy && this.stage === 1) this.kept = { rules: [...this.rules], again: this.again };
    this.res?.set('ok', byDemo || this.stage === 2 ? text : `${text} ${HOUSE.stageOk}`);
    this.stageLabels();
    const b = this.resultBox;
    if (b && !b.childElementCount && this.done.every(Boolean)) b.appendChild(el('div', 'fs-res ok', HOUSE.result));
  }

  // ───── 시범(지금 단계) ─────

  private startDemo(): void {
    this.render();
    this.demo = true;
    this.res?.set('info', HOUSE.demo[this.stage]!);
    if (this.stage === 0) {
      this.reads().forEach((r, i) => this.later(1.4 + i * 4, () => this.act(r.right)));
      return;
    }
    const set: (() => void)[] = GOOD.map((g, i) => () => (this.rules[i] = g));
    set.push(() => (this.again = true));
    if (this.stage === 2) set.push(() => (this.water = 1));
    set.forEach((f, i) =>
      this.later(0.8 + i * 0.6, () => {
        f();
        this.sync();
      })
    );
    this.later(1.4 + set.length * 0.6, () => this.run());
  }

  // ───── 매 틀 ─────

  update(dt0: number): void {
    if (!this.x) return;
    const dt = Math.min(0.05, dt0) * this.fast;
    this.t += dt;
    const due = this.timers.filter((q) => q.at <= this.t);
    if (due.length) {
      this.timers = this.timers.filter((q) => q.at > this.t);
      for (const q of due.sort((a, b) => a.at - b.at)) q.fn();
    }
    if (this.day && this.u < STEPS) {
      this.u = Math.min(STEPS, this.u + (dt * STEPS) / RUN_SEC);
      follow(this.s.rig, this.day, this.u, this.stage === 2);
      const v = this.s.rig.v;
      this.chain?.set(v.vent || v.heat || v.water ? 3 : 2);
      const n = this.day.steps.slice(0, Math.floor(this.u)).filter((q) => q.ok).length / 6;
      this.hoursBar?.set(n / 24, fill('{수} / 24', { 수: Math.floor(n) }), n >= PASS ? '#3fa862' : '#4a90c8');
      if (this.u >= STEPS) this.judge();
    }
    this.s.rig.update(dt);
  }
}
