// ★ future-pumped 「양수 발전: 마을의 하루 전기 맞추기」 — 셋째 구역 북쪽 마당(겉모습: 낮에는 물을 올리고 저녁에는 내려 마을을 밝힌다) + 전용 장면 체험.
// 세 단계: 1 물로 모아 두기(5칸 넣고 몇 칸 돌아올지 어림 → 4칸) · 2 맑은 날 하루(땅 10칸에 발전소 놓기) · 3 날씨가 다른 세 날(같은 짜임으로 버티기).
// 실패: 빈 못 내려보내기·어림 틀림 / 땅 넘침·놓을 수 없는 수 / 칸마다 모자람(저녁·흐린 날·바람 약한 날마다 다른 까닭).
// 셈은 sim.ts, 장면은 scene.ts, 글은 data.ts 의 DAY. 개발 중에는 window.__futureDay 로 상태를 읽고 fast 로 시간을 빠르게 돌린다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, btn, el, ensureCss, infoInto, photoStand, resultLine, tag, C_COLOR } from '../common';
import { DAY, STATIONS, UI, fill } from '../data';
import { type Slot, YARD_X, YARD_FRONT, YARD_W } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type Bar, FlowDots, LampSet, PROBES, type Pt, type Seg, addRow, bar, boxG, houseG, mergeGeos, pairG, pickSeg, rodG, shift } from '../kit';
import { type DayScene, type DayView, ORIGIN, Pump, buildDayScene, pumpedParts, rowText } from './scene';
import { BACK, CO2_PER, COST, KINDS, type Kind, LAND, MAX, type Mix, STORE_MAX, type SlotRow, WEATHERS, dayOf, empty, land, makes, num, okDay } from './sim';
import { compileThen } from '../../../../shared/compileThen';

const T = STATIONS['future-pumped'];
/** 하루 한 칸이 걸리는 초 */
const SLOT_SEC = 2;

/** 마당 겉모습 + 전시대 */
export function buildDayYard(c: Ctx, s: Slot): Part {
  const M = c.M;
  const K = 1.75;
  const g = new THREE.Group();
  g.position.set(YARD_X - 1.5, 0, -8.75);
  g.scale.setScalar(K);
  const put = (geos: THREE.BufferGeometry[], mat: THREE.Material): void => {
    const m = new THREE.Mesh(mergeGeos(geos), mat);
    m.position.copy(g.position);
    m.scale.setScalar(K);
    c.statics.add(m);
  };
  for (const p of pumpedParts(c)) put(p.geos, p.mat);
  // 마을 네 채와 두 가닥 전선
  const hx = [1.1, 1.52, 1.94, 2.36];
  const hs = hx.map((x) => houseG(0.32, 0.28, 0.3, x, 0, 0.1));
  put(hs.map((h) => h.wall), M.wall);
  put(hs.map((h) => h.roof), M.roof);
  const wire: Pt[] = [[0.45, 0.2, -0.2], [0.68, 0.05, -0.2], [0.8, 0.05, 0.42], [2.4, 0.05, 0.42]];
  const OFF: Pt = [0.015, 0, 0.015];
  put([...pairG(wire, 0.009, OFF), ...hx.flatMap((x) => [-1, 1].map((k) => rodG([x + k * 0.02, 0.05, 0.42 + k * OFF[2]], [x + k * 0.02, 0.1, 0.25], 0.006)))], M.copper);
  const win = new LampSet(hx.flatMap((x) => [[x - 0.075, 0.15, 0.255] as Pt, [x + 0.075, 0.15, 0.255] as Pt]), boxG(0.09, 0.1, 0.01), 0x3a3f46, 0xffae1a);
  const pump = new Pump(c);
  const elec = new FlowDots(shift(wire, OFF), 16, 0.02, M.elec);
  g.add(pump.group, win.mesh, elec.mesh);
  c.kit.root.add(g);
  const t = tag(DAY.tag, 0.15, C_COLOR);
  t.position.set(YARD_X, 3.35, -11.35);
  c.kit.root.add(t);
  photoStand(c, s, 0, { lx: 1.0, lz: -5.75, y: 2.35, width: 1.15, index: 0 });
  photoStand(c, s, 0, { lx: 2.6, lz: -5.75, y: 2.35, width: 0.85, index: 1 });
  c.kit.collider.addBox(YARD_X, (-11.9 + YARD_FRONT) / 2, YARD_W / 2, (YARD_FRONT + 11.9) / 2);

  const scene = buildDayScene(c);
  c.kit.root.add(scene.group);
  const exp = new DayExp(scene);
  let frames = 0;
  let gone = false;
  let u = 0;
  let lv = 0.4;
  /** 1 올림 · −1 내림 · 0 쉼 */
  let dir = 0;
  PROBES.list.push({ name: 'yard', live: () => dir < 0, dots: [elec, pump.fall], lamps: () => win.lit(0) }, { name: 'yard-up', live: () => dir > 0, dots: [pump.rise] });
  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.7, verb: T.verb, experience: exp, desc: T.desc });
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warmScene(c, scene, () => !gone && !exp.isOpen());
      if (exp.isOpen()) return;
      const d = Math.min(dt, 0.1);
      u = (u + d) % 18;
      dir = u < 8 ? 1 : u < 9 ? 0 : u < 17 ? -1 : 0;
      lv = Math.min(1, Math.max(0, lv + (dir * d) / 8.4));
      pump.update(d, lv, dir);
      elec.update(d, dir < 0 ? 0.7 : 0);
      for (let i = 0; i < 8; i++) win.set(i, dir < 0 ? 1 : 0);
    },
    dispose() {
      gone = true;
      exp.exit();
    }
  };
}

/** 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게) — 앞 관 pv/index.ts 의 방법 그대로 */
function warmScene(c: Ctx, scene: DayScene, alive: () => boolean): void {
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
      console.warn('[future] warm', e);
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
      cam.position.set(ORIGIN.x, 4, ORIGIN.z + 9);
      cam.lookAt(ORIGIN.x, 1, ORIGIN.z);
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

/** 1단계: 0 낮(빈 못) · 1 퍼 올리는 중 · 2 다 올림 · 3 내려보내는 중 · 4 끝 */
type Act = 0 | 1 | 2 | 3 | 4;
const IN = 5;
const OUT = Math.floor(IN * BACK);
const GUESS_EASY = [5, 4, 1];
const GUESS_NORMAL = [1, 2, 3, 4, 5, 6];
const DEMO_DAY: [Kind, number][] = [['solar', 2], ['hydro', 1], ['pumped', 1]];
/** 화력을 넣은 것 · 재생 에너지와 큰 저장 · 원자력을 넣은 것 */
const DEMO_THREE: [Kind, number][][] = [
  [['wind', 2], ['fire', 3], ['pumped', 1]],
  [['solar', 2], ['wind', 2], ['hydro', 1], ['pumped', 2]],
  [['solar', 2], ['hydro', 1], ['nuclear', 1], ['pumped', 1]]
];

class DayExp implements Experience {
  private x: ExperienceCtx | null = null;
  private host: HTMLElement | null = null;
  private stageSeg: Seg | null = null;
  private res: ReturnType<typeof resultLine> | null = null;
  private resultBox: HTMLElement | null = null;
  private stage = 0;
  private easy = true;
  private done = [false, false, false];
  private demo = false;
  /** 셋째 단계 시범을 누른 수 */
  private demoN = 0;
  private t = 0;
  private timers: { at: number; fn: () => void }[] = [];
  // 1단계
  private act: Act = 0;
  private prog = 0;
  private guess = 0;
  private guessB: { n: number; b: HTMLButtonElement }[] = [];
  // 2·3단계
  private mix: Mix = empty();
  private sel: Kind = 'solar';
  private wx = 0;
  /** 하루 보내기: −1 쉼, 0 이상 = 지난 칸(세 날이면 0~12) */
  private run = -1;
  /** 멈춰 선 칸(모자란 칸이나 마지막 밤) — 장면을 그대로 보여 준다 */
  private stop = -1;
  private days: SlotRow[][] = [];
  private kindB = {} as Record<Kind, { name: HTMLButtonElement; add: HTMLButtonElement; sub: HTMLButtonElement; n: HTMLElement }>;
  private landBar: Bar | null = null;
  private info: HTMLElement | null = null;
  private rowsBox: HTMLElement | null = null;
  private wxSeg: Seg | null = null;
  private rowKey = '';
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private s: DayScene) {
    if (import.meta.env.DEV) (window as unknown as { __futureDay?: DayExp }).__futureDay = this;
  }

  state(): Record<string, unknown> {
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      demo: this.demo,
      act: this.act,
      guess: this.guess,
      mix: { ...this.mix },
      land: land(this.mix),
      run: +this.run.toFixed(2),
      stop: this.stop,
      kind_: this.res?.kind() ?? '',
      text: this.res?.el.textContent ?? '',
      result: this.resultBox?.textContent ?? '',
      rows: this.rowsBox?.textContent ?? ''
    };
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
    this.stage = 0;
    this.easy = true;
    this.done = [false, false, false];
    this.mix = empty();
    pickSeg(p, '', UI.levels, 'lv', (i) => {
      this.easy = i === 0;
      this.render();
    });
    this.stageSeg = pickSeg(p, '', DAY.stages, 'stage', (i) => {
      this.stage = i;
      this.render();
    });
    this.host = el('div', 'nw-host');
    p.body.appendChild(this.host);
    addRow(
      p,
      btn(UI.demo, 'demo', () => this.startDemo()),
      btn(UI.reset, 'resetAll', () => this.resetAll())
    );
    this.resultBox = el('div');
    p.body.appendChild(this.resultBox);
    p.text(T.desc);
    const n = el('p', 'mk-exp-note');
    n.append(noteEl('simple'), ' ', noteEl(DAY.note), ' ', noteEl(DAY.noteScale));
    p.body.appendChild(n);
    infoInto(p, T, C_COLOR);
    this.render();
  }

  exit(): void {
    if (!this.x) return;
    // 흐르던 것을 모두 멈춘 꼴로 한 번 그려 둔다(다음에 들어올 때 남지 않게)
    this.run = this.stop = -1;
    this.act = 0;
    this.s.update(0, 0, this.view());
    this.s.group.visible = false;
    this.x = null;
    this.host = this.resultBox = this.info = this.rowsBox = null;
    this.res = null;
    this.stageSeg = this.wxSeg = null;
    this.landBar = null;
    this.guessB = [];
    this.kindB = {} as DayExp['kindB'];
    this.timers = [];
    this.demo = false;
  }

  private look(): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.75 : 1.3;
    x.focus({ pos: [ORIGIN.x, 1.2 + 3.0 * k, ORIGIN.z + 7.6 * k], target: [ORIGIN.x, asp < 0.7 ? 1.6 : 1.35, ORIGIN.z - 0.9] }, 0.8);
    x.setOrbitLimits(3.5, 15);
  }

  private after(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }

  private resetAll(): void {
    this.done = [false, false, false];
    this.stage = 0;
    this.mix = empty();
    this.stageSeg?.set(0);
    this.render();
  }

  /** 앞 짜임의 결과 칸을 지운다(단계·난이도·짜임이 바뀌거나 다시 보낼 때) */
  private clearResult(): void {
    if (this.resultBox) this.resultBox.innerHTML = '';
  }

  // ───── 화면 짓기 ─────

  private render(): void {
    const h = this.host;
    const p = this.x?.panel;
    if (!h || !p) return;
    h.innerHTML = '';
    this.demo = false;
    this.timers = [];
    this.run = this.stop = -1;
    this.days = [];
    this.act = 0;
    this.prog = this.guess = this.wx = 0;
    this.guessB = [];
    this.kindB = {} as DayExp['kindB'];
    this.landBar = null;
    this.info = this.rowsBox = null;
    this.wxSeg = null;
    this.rowKey = '';
    this.clearResult();
    const st = this.stage;
    h.appendChild(el('p', '', DAY.how[st]));
    h.appendChild(el('p', 'mk-exp-note', (this.easy ? DAY.easy : DAY.normal)[st]));
    if (st === 0) this.render1(h);
    else this.render2(h);
    this.res = resultLine(h);
    if (st === 0) this.res.set('info', DAY.s1idle);
    else {
      this.rowsBox = el('div');
      h.appendChild(this.rowsBox);
      this.paintMix();
    }
    this.stageLabels();
    this.look();
  }

  private render1(h: HTMLElement): void {
    const r1 = el('div', 'nw-row');
    r1.appendChild(btn(DAY.pump, 'pump', () => (this.hand(), this.pumpUp()), 'mk-btn mk-btn-primary'));
    h.append(r1, el('div', 'nw-sec', DAY.guess));
    const g = el('div', 'nw-pick');
    this.guessB = (this.easy ? GUESS_EASY : GUESS_NORMAL).map((n) => {
      const b = btn(fill(DAY.guessN, { 수: n }), `g${n}`, () => (this.hand(), this.setGuess(n)), '');
      g.appendChild(b);
      return { n, b };
    });
    h.appendChild(g);
    const r2 = el('div', 'nw-row');
    r2.appendChild(btn(DAY.release, 'release', () => (this.hand(), this.release()), 'mk-btn mk-btn-primary'));
    h.appendChild(r2);
  }

  private render2(h: HTMLElement): void {
    const box = el('div');
    for (const k of KINDS) {
      const row = el('div', 'nw-row');
      row.style.alignItems = 'center';
      row.style.flexWrap = 'nowrap';
      row.style.margin = '3px 0';
      const name = btn(`${DAY.names[k]} · ${fill(DAY.cost, { 수: COST[k] })}`, `kind-${k}`, () => ((this.sel = k), this.paintMix()));
      name.style.textAlign = 'left';
      name.style.flex = '1 1 auto';
      const sub = btn('−', `sub-${k}`, () => (this.hand(), this.change(k, -1)));
      const add = btn('＋', `add-${k}`, () => (this.hand(), this.change(k, 1)));
      sub.setAttribute('aria-label', `${DAY.names[k]} ${DAY.sub}`);
      add.setAttribute('aria-label', `${DAY.names[k]} ${DAY.add}`);
      for (const b of [sub, add]) {
        b.style.flex = '0 0 42px';
        b.style.padding = '7px 0';
      }
      const n = el('b', '', '0');
      n.style.cssText = 'flex:0 0 22px;text-align:center;font-size:15px';
      row.append(name, sub, n, add);
      box.appendChild(row);
      this.kindB[k] = { name, add, sub, n };
    }
    h.appendChild(box);
    const lb = el('div');
    this.landBar = bar(lb, '', '#8a6a48');
    h.appendChild(lb);
    this.info = el('div', 'nw-tip');
    h.appendChild(this.info);
    if (this.stage === 2 && this.easy) {
      const p = this.x!.panel;
      const n0 = p.body.childElementCount;
      this.wxSeg = pickSeg(p, DAY.weather, DAY.weathers, 'wx', (i) => {
        this.hand();
        this.wx = i;
        this.run = this.stop = -1;
        this.res?.set('', '');
      });
      const d = el('div');
      d.append(...[...p.body.children].slice(n0));
      h.appendChild(d);
    }
    const r = el('div', 'nw-row');
    r.appendChild(btn(DAY.run[this.stage]!, 'go', () => (this.hand(), this.go()), 'mk-btn mk-btn-primary'));
    h.appendChild(r);
  }

  private stageLabels(): void {
    this.stageSeg?.el.querySelectorAll('button').forEach((b, i) => (b.textContent = this.done[i] ? `${DAY.stages[i]} · ${DAY.done}` : DAY.stages[i]!));
  }

  /** 사용자가 손댔다 — 시범이면 멈춘다 */
  private hand(): void {
    if (!this.demo) return;
    this.demo = false;
    this.timers = [];
    this.run = this.stop = -1;
    this.res?.set('', '');
  }

  // ───── 1단계 ─────

  private pumpUp(): void {
    if (this.act === 1 || this.act === 2) return;
    this.act = 1;
    this.prog = 0;
    this.res?.set('info', DAY.s1pumping);
  }
  private setGuess(n: number): void {
    this.guess = n;
    this.guessB.forEach((q) => q.b.classList.toggle('sel', q.n === n));
  }
  private release(): void {
    if (this.act === 1 || this.act === 3) return;
    if (this.act !== 2) return void this.res?.set('bad', DAY.s1empty);
    if (!this.guess) return void this.res?.set('info', DAY.s1pick);
    this.act = 3;
    this.prog = 0;
    this.res?.set('info', DAY.s1down);
  }
  private judge1(): void {
    if (this.guess === OUT) return this.succeed(0, DAY.s1ok);
    const w = this.guess > IN ? DAY.s1over : this.guess === IN ? DAY.s1all : DAY.s1low;
    this.res?.set('bad', `${w} ${DAY.s1again}`);
  }

  // ───── 2·3단계 ─────

  private change(k: Kind, d: number): void {
    this.sel = k;
    const next = this.mix[k] + d;
    if (next < 0) return this.paintMix();
    if (d > 0 && next > MAX[k]) {
      this.paintMix();
      return void this.res?.set('bad', DAY.badMax[k] ?? DAY.badLand);
    }
    if (d > 0 && land(this.mix) + COST[k] > LAND) {
      this.paintMix();
      return void this.res?.set('bad', DAY.badLand);
    }
    this.mix[k] = next;
    this.clearResult();
    this.run = this.stop = -1;
    this.days = [];
    this.res?.set('', '');
    this.paintMix();
  }

  private paintMix(): void {
    for (const k of KINDS) {
      const q = this.kindB[k];
      if (!q) continue;
      q.n.textContent = String(this.mix[k]);
      q.name.classList.toggle('nw-on', this.sel === k);
      q.sub.disabled = this.mix[k] <= 0;
    }
    const n = land(this.mix);
    this.landBar?.set(n / LAND, fill(DAY.land, { 수: n }));
    if (this.info) {
      const k = this.sel;
      this.info.innerHTML = '';
      const ln = (a: string, b: string): HTMLElement => {
        const d = el('div');
        d.append(el('b', '', `${a} `), b);
        return d;
      };
      this.info.append(el('b', '', DAY.names[k]), ln(DAY.goodT, DAY.good[k]), ln(DAY.careT, DAY.care[k]), ln(DAY.numT, DAY.nums[k]));
    }
  }

  private go(): void {
    if (!land(this.mix)) return void this.res?.set('info', DAY.first);
    const list = this.stage === 1 ? [0] : [0, 1, 2];
    this.clearResult();
    this.days = list.map((w) => dayOf(this.mix, WEATHERS[w]!));
    this.run = 0;
    this.stop = -1;
    this.say(0);
  }

  private say(i: number): void {
    const w = this.stage === 1 ? 0 : i >> 2;
    this.res?.set('info', fill(DAY.running, { 날씨: DAY.weathers[w]!, 때: DAY.slots[i % 4]! }));
  }

  private failText(w: number, i: number, r: SlotRow): string {
    const v = { 때: DAY.slots[i]!, 수: num(r.short) };
    if (w === 1) return fill(DAY.badCloudy, v);
    if (w === 2) return fill(DAY.badCalm, v);
    if (i === 2) return fill(this.mix.pumped ? DAY.badEvening2 : DAY.badEvening, v);
    return fill(DAY.badSlot, v);
  }

  /** 하루 보내기가 한 칸 넘어갈 때마다 */
  private stepRun(dt: number): void {
    const i0 = Math.floor(this.run);
    const total = this.days.length * 4;
    this.run += dt / SLOT_SEC;
    const i1 = Math.floor(this.run);
    const r0 = this.days[i0 >> 2]![i0 % 4]!;
    // 모자란 칸은 절반쯤 보여 준 뒤 멈춘다
    if (r0.short > 0 && this.run - i0 > 0.6) {
      this.stop = i0;
      this.run = -1;
      if (this.demo) {
        this.demo = false;
        return void this.res?.set('info', DAY.demoEnd);
      }
      return void this.res?.set('bad', this.failText(this.stage === 1 ? 0 : i0 >> 2, i0 % 4, r0));
    }
    if (i1 === i0) return;
    if (i1 >= total) {
      this.stop = total - 1;
      this.run = -1;
      if (okDay(this.days.flat())) this.succeed(this.stage, this.stage === 1 ? DAY.ok2 : DAY.ok3);
      return;
    }
    this.say(i1);
  }

  private succeed(stage: number, text: string): void {
    this.res?.set('ok', text);
    // 시범은 결과만 보여 주고 「됨」 으로 치지 않는다
    if (!this.demo) {
      this.done[stage] = true;
      this.stageLabels();
    }
    this.demo = false;
    const b = this.resultBox;
    if (stage !== 2 || !b) return;
    b.innerHTML = '';
    const m = this.mix;
    const card = el('div', 'nw-res info');
    card.dataset.k = 'result';
    card.append(el('div', '', `${DAY.result}: ${KINDS.filter((k) => m[k]).map((k) => `${DAY.names[k]} ${m[k]}`).join(' · ')}`));
    const sum = (f: (r: SlotRow) => number): number => this.days.flat().reduce((a, r) => a + f(r), 0);
    const waste = sum((r) => r.waste);
    card.append(el('div', '', DAY.resPaid));
    bar(card, DAY.resLand, '#8a6a48').set(land(m) / LAND, `${land(m)} / ${LAND}`);
    bar(card, DAY.resCo2, '#6f747c').set((m.fire * CO2_PER) / 30, String(m.fire * CO2_PER));
    bar(card, DAY.resWaste, '#7b8fa6').set(waste / 80, num(waste));
    // 넣은 것마다 치른 것을 같은 꼴로 한 줄씩(더 좋다·나쁘다는 말하지 않는다)
    if (m.fire) card.append(el('div', '', DAY.paidFire));
    if (m.nuclear) card.append(el('div', '', DAY.paidNuclear));
    const back = sum((r) => r.back);
    if (m.pumped) card.append(el('div', '', fill(DAY.paidPumped, { 곳: m.pumped, 땅: m.pumped * COST.pumped, 받은: num(back), 든: num(back / BACK) })));
    card.append(el('div', '', DAY.resNone));
    card.append(el('div', 'mk-exp-note', DAY.co2Note));
    b.appendChild(card);
  }

  // ───── 시범(지금 단계) ─────

  private startDemo(): void {
    this.mix = empty();
    this.render();
    this.demo = true;
    this.res?.set('info', DAY.demo[this.stage]!);
    if (this.stage === 0) {
      this.after(1.6, () => this.pumpUp());
      this.after(6, () => this.setGuess(OUT));
      this.after(7.2, () => this.release());
      return;
    }
    // 2단계는 저녁에 모자란 짜임(낮에 남는 전기가 못으로 가는 모습), 3단계는 여러 정답을 누를 때마다 번갈아(한 갈래만 보여 주지 않게)
    const list = this.stage === 1 ? DEMO_DAY : DEMO_THREE[this.demoN++ % DEMO_THREE.length]!;
    let at = 1.2;
    for (const [k, n] of list)
      for (let i = 0; i < n; i++) {
        this.after(at, () => {
          this.sel = k;
          this.mix[k]++;
          this.paintMix();
        });
        at += 0.45;
      }
    this.after(at + 0.6, () => this.go());
  }

  // ───── 매 틀 ─────

  private cur(): { w: number; slot: number; row: SlotRow | null; k: number } {
    const i = this.run >= 0 ? Math.floor(this.run) : this.stop;
    if (i < 0) return { w: this.wx, slot: 1, row: null, k: 0 };
    return { w: this.stage === 1 ? 0 : i >> 2, slot: i % 4, row: this.days[i >> 2]?.[i % 4] ?? null, k: this.run >= 0 ? this.run - i : 1 };
  }

  private view(): DayView {
    if (this.stage === 0) {
      const a = this.act;
      const eve = a >= 3;
      return {
        mix: { ...empty(), solar: 4, pumped: 1 },
        slot: eve ? 2 : 1,
        cloudy: false,
        windy: false,
        run: !!this.x,
        makes: (k) => k === 'solar' && !eve,
        dir: a === 1 ? 1 : a === 3 ? -1 : 0,
        pond: (a === 0 || a === 4 ? 0 : a === 1 ? this.prog : a === 2 ? 1 : 1 - this.prog) * (IN / STORE_MAX),
        lit: eve ? (a === 3 ? OUT : 0) : 10
      };
    }
    const { w, slot, row, k } = this.cur();
    const we = WEATHERS[w]!;
    const i = this.run >= 0 ? Math.floor(this.run) : this.stop;
    const before = i >= 0 && slot > 0 ? this.days[i >> 2]![slot - 1]!.pond : 0;
    return {
      mix: this.mix,
      slot,
      cloudy: we.cloudy,
      windy: we.windy,
      run: !!row,
      makes: (q) => makes(q, slot, we) > 0,
      dir: row ? (row.saved > 0 ? 1 : row.back > 0 ? -1 : 0) : 0,
      pond: row ? (before + (row.pond - before) * k) / (STORE_MAX * Math.max(1, this.mix.pumped)) : 0,
      lit: row ? Math.floor(((row.need - row.short) / row.need) * 10 + 1e-6) : 0
    };
  }

  update(dt0: number, t: number): void {
    if (!this.x) return;
    const dt = Math.min(0.05, dt0) * this.fast;
    this.t += dt;
    const due = this.timers.filter((q) => q.at <= this.t);
    if (due.length) {
      this.timers = this.timers.filter((q) => q.at > this.t);
      for (const q of due.sort((a, b) => a.at - b.at)) q.fn();
    }
    if (this.stage === 0 && (this.act === 1 || this.act === 3)) {
      this.prog = Math.min(1, this.prog + dt / 3.4);
      if (this.prog >= 1) {
        this.prog = 0;
        if (this.act === 1) {
          this.act = 2;
          this.res?.set('info', DAY.s1up);
        } else {
          this.act = 4;
          this.judge1();
        }
      }
    }
    if (this.run >= 0) this.stepRun(dt);
    this.s.update(dt, t, this.view());
    this.paintBoard();
  }

  private paintBoard(): void {
    if (this.stage === 0) {
      const a = this.act;
      this.s.show({ stage: 0, title: DAY.board1, rows: null, upTo: 0, now: -1, inp: a === 0 ? 0 : a === 1 ? Math.floor(this.prog * IN) : IN, out: a === 3 ? Math.min(OUT - 1, Math.floor(this.prog * OUT)) : a === 4 ? OUT : 0 });
      return;
    }
    const { w, slot, row } = this.cur();
    const live = this.run >= 0 || this.stop >= 0;
    const rows = live ? this.days[this.stage === 1 ? 0 : w]! : dayOf(this.mix, WEATHERS[w]!);
    const pre = this.easy && land(this.mix) > 0;
    const upTo = live ? slot + 1 : pre ? 4 : 0;
    this.s.show({ stage: this.stage, title: `${DAY.board} · ${DAY.weathers[w]}`, rows, upTo, now: row ? slot : -1, inp: 0, out: 0 });
    const text = rows.slice(0, upTo).map((r, i) => rowText(r, i));
    const key = text.join('|');
    if (key === this.rowKey || !this.rowsBox) return;
    this.rowKey = key;
    this.rowsBox.innerHTML = '';
    text.forEach((q, i) => {
      const e = el('p', 'nw-state', q);
      if (rows[i]!.short > 0) e.style.color = '#e2563c';
      this.rowsBox!.appendChild(e);
    });
    if (this.wxSeg && live) this.wxSeg.set(w);
  }
}
