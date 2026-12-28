// ★ new-product-game 「제품 개발 과정」 — 둘째 구역 북쪽 마당의 큰 모형 + 전용 장면 체험.
// 기획(문제·쓰는 사람) → 설계(폭·각도·바닥 두께) → 시제품(층 두께·받침 → 쌓기 → 받침 떼기 → 휴대 전화 올려 보기, 모자라면 되돌아가기) → 생산(개수·방법) → 제품 출시.
// 셈은 sim.ts, 장면은 scene.ts, 글은 data.ts 의 X_GAME. 조작 칸은 들어올 때 한 번만 짓고 글과 상태만 바꾼다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { compileThen } from '../../../../shared/compileThen';
import { type Ctx, type Part, B_COLOR, btn, el, ensureCss, infoInto, light, resultLine } from '../common';
import { GAME, UI, X_GAME as X, X_LAYER, fill } from '../data';
import { DEV, Moves, Script, TITLES, addRow, bar, blinkOnly, picks, setText, show, type Bar, type Picks } from '../kit';
import { COL, join, pbox } from '../mech';
import { headG } from '../print';
import { ROOM_H, YARD_BACK, YARD_FRONT, YARD_W, YARD_X, type Slot } from '../zone';
import { ORIGIN, ProductScene, YARD_HEAD, yardModel } from './scene';
import { FIT_A, FIT_B, FIT_W, Product, ROWS, dry } from './sim';

export function buildProduct(c: Ctx, s: Slot): Part {
  // ── 관 안 마당 ──
  const YZ = (YARD_BACK + YARD_FRONT) / 2 - 0.1;
  const root = new THREE.Group();
  root.name = 'mnew:yard';
  root.position.set(YARD_X, 0, YZ);
  c.kit.root.add(root);
  const big = new THREE.Mesh(yardModel(), c.M.vc);
  big.castShadow = big.receiveShadow = true;
  root.add(big);
  const head = new THREE.Mesh(join([headG(2.4), pbox(COL.steelDark, 2.0, 0.06, 0.07, 0, 0.3, -0.13)]), c.M.vc);
  head.castShadow = true;
  root.add(head);
  c.kit.collider.addBox(YARD_X, (YARD_BACK + YARD_FRONT) / 2, YARD_W / 2, (YARD_FRONT - YARD_BACK) / 2);
  light(c, [YARD_X, 5.2, YARD_FRONT + 1.8], [YARD_X, 1.1, YZ], { intensity: 150, angle: 0.62, shadow: true, hang: ROOM_H });
  TITLES.add(GAME.title, [YARD_X, 0.3, YARD_FRONT - 0.35], { yaw: 0, color: B_COLOR });

  const scene = new ProductScene(c);
  c.kit.root.add(scene.group);
  const exp = new ProductExp(scene);
  c.kit.station({ id: GAME.id, title: GAME.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.0, verb: GAME.verb, experience: exp, desc: GAME.desc });
  let frames = 0;
  let gone = false;
  let t = 0;
  DEV.report['new-product-game:dry'] = dry;
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warm(c, scene, () => !gone && !exp.isOpen());
      if (!exp.isOpen() && c.kit.camera.position.distanceTo(root.position) < 20) {
        t += Math.min(dt, 0.05);
        // 노즐이 지금 층의 길을 따라 오간다(기울어진 판 위)
        head.position.set(YARD_HEAD.x, YARD_HEAD.y + 0.004, Math.sin(t * 1.4) * 0.34);
      }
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
function warm(c: Ctx, scene: ProductScene, alive: () => boolean): void {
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
      console.warn('[new] warm', e);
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
      cam.position.set(ORIGIN.x, 1.9, ORIGIN.z + 4.2);
      cam.lookAt(ORIGIN.x, 1.1, ORIGIN.z);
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

type Slide = { el: HTMLElement; input: HTMLInputElement; set(v: number): void };
type Key = 'planDone' | 'designDone' | 'support' | 'print' | 'remove' | 'test' | 'goBack' | 'produce' | 'release';

class ProductExp implements Experience {
  private x: ExperienceCtx | null = null;
  private sim = new Product();
  private mv = new Moves();
  private script = new Script();
  private easy = true;
  private near = false;
  /** 시범이 채운 상태가 남아 있나 */
  private shown = false;
  private done = false;
  private last = '';
  private res: ReturnType<typeof resultLine> | null = null;
  private goal: HTMLElement | null = null;
  private needP: HTMLElement | null = null;
  private stageP: Picks | null = null;
  private secs: HTMLElement[] = [];
  private probP: Picks | null = null;
  private whoP: Picks | null = null;
  private slides: Slide[] = [];
  private hints: HTMLElement[] = [];
  private layerS: Slide | null = null;
  private b: Partial<Record<Key, HTMLButtonElement>> = {};
  private table: HTMLElement[] = [];
  private tableBox: HTMLElement | null = null;
  private timeB: Bar | null = null;
  private countP: Picks | null = null;
  private wayP: Picks | null = null;
  private viewB: HTMLButtonElement | null = null;
  private wasBusy = false;

  constructor(private s: ProductScene) {
    DEV.report[GAME.id] = () => {
      const q = this.sim;
      return { 단계: q.stage, 문제: q.problem, 누가: q.who, 설계: { ...q.design }, 쌓기: { ...q.setup }, 시제품: q.proto && { ...q.proto }, 모자람: [...q.faults], 통과: q.passed, 되돌림: q.backs, 만듦: q.made, 끝: this.done, busy: this.mv.busy, 시범: this.script.on, res: this.res?.kind() };
    };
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
    const box = p.body;
    p.title(GAME.title, GAME.line);
    this.easy = true;
    this.near = false;
    const how = el('p', 'mk-exp-note', X.levels[0]!);
    p.choices(UI.levels, (i) => {
      this.easy = i === 0;
      setText(how, X.levels[i]!);
      this.restart();
    });
    box.appendChild(how);
    this.stageP = picks(box, 'stage', X.stages, 0, (i) => this.act(() => this.go(i), true), 'mnw-stage');
    this.goal = el('p', 'mnw-tip');
    this.needP = el('p', 'mnw-sec');
    box.append(this.goal, this.needP);
    this.secs = X.stages.map(() => el('div'));
    const [plan, design, proto, make] = this.secs as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
    box.append(...this.secs);
    const head = (to: HTMLElement, t: string): void => void to.appendChild(el('p', 'mnw-sec', t));
    const key = (to: HTMLElement, k: Key, t: string, f: () => void, main = false): HTMLButtonElement => {
      const q = btn(t, k, () => this.act(() => this.free(f)), main ? 'mk-btn mk-btn-primary' : 'mk-btn');
      this.b[k] = q;
      void to;
      return q;
    };
    // 기획
    head(plan, X.problemHead);
    this.probP = picks(plan, 'problem', X.problems, -1, (i) => this.act(() => this.free(() => this.pickProblem(i))));
    for (const q of this.probP.buttons) q.style.flex = '1 1 100%';
    head(plan, X.whoHead);
    this.whoP = picks(plan, 'who', X.who, -1, (i) => this.act(() => this.free(() => this.pickWho(i))));
    addRow(plan, key(plan, 'planDone', X.planDone, () => this.go(1), true));
    // 설계 — 슬라이더는 창의 도우미로 만들고 이 단계의 칸으로 옮긴다
    design.appendChild(el('p', 'mk-exp-note', X.concept));
    const slide = (to: HTMLElement, k: string, o: { label: string; min: number; max: number; step?: number; value: number; format(v: number): string }, f: (v: number) => void): Slide => {
      const q = p.slider({ ...o, onInput: (v) => this.act(() => this.free(() => f(v))) });
      q.input.dataset.k = k;
      to.appendChild(q.el);
      return q;
    };
    const hint = (): void => {
      const h = el('p', 'mk-exp-note');
      design.appendChild(h);
      this.hints.push(h);
    };
    this.hints = [];
    const D = this.sim.design;
    this.slides = [];
    this.slides.push(slide(design, 'width', { label: X.width, min: 40, max: 100, step: 5, value: D.width, format: (v) => fill(X.mm, { 수: v }) }, (v) => this.dim('width', v)));
    hint();
    this.slides.push(slide(design, 'angle', { label: X.angle, min: 45, max: 85, step: 5, value: D.angle, format: (v) => fill(X.deg, { 수: v }) }, (v) => this.dim('angle', v)));
    hint();
    this.slides.push(slide(design, 'base', { label: X.base, min: 2, max: 12, value: D.base, format: (v) => fill(X.mm, { 수: v }) }, (v) => this.dim('base', v)));
    hint();
    addRow(design, key(design, 'designDone', X.designDone, () => this.go(2), true));
    // 시제품
    this.layerS = slide(proto, 'layer', { label: X.layer, min: 1, max: 3, value: 3, format: (v) => fill(X.mm, { 수: (v / 10).toFixed(1) }) }, (v) => this.setup(() => (this.sim.setup.layer = v)));
    addRow(proto, key(proto, 'support', X.support[0]!, () => this.setup(() => (this.sim.setup.support = !this.sim.setup.support))));
    addRow(proto, key(proto, 'print', X.print, () => this.print(), true), key(proto, 'remove', X.remove, () => this.peel()));
    addRow(proto, key(proto, 'test', X.test, () => this.test()), key(proto, 'goBack', X.goBack, () => this.go(1)));
    this.timeB = bar(proto, X.time);
    this.tableBox = el('div', 'mnw-table');
    this.table = X.table.map((t) => {
      const d = el('div', '', t);
      this.tableBox!.appendChild(d);
      return d;
    });
    proto.appendChild(this.tableBox);
    // 생산
    head(make, X.countHead);
    this.countP = picks(make, 'count', X.counts, -1, (i) => this.act(() => this.free(() => this.choose('count', i))));
    head(make, X.wayHead);
    this.wayP = picks(make, 'way', X.ways, -1, (i) => this.act(() => this.free(() => this.choose('way', i))));
    addRow(make, key(make, 'produce', X.produce, () => this.produce(), true), key(make, 'release', X.release, () => this.go(4)));
    this.res = resultLine(box);
    this.viewB = btn(X.view, 'view', () => {
      this.near = !this.near;
      this.view();
    });
    addRow(box, this.viewB);
    addRow(
      box,
      btn(UI.demo, 'demo', () => {
        this.restart();
        this.shown = true;
        this.script.start(this.demoSteps());
      }),
      btn(UI.reset, 'reset', () => this.restart())
    );
    const n = el('p', 'mk-exp-note');
    n.append(noteEl(X.noteDim), ' ', noteEl(X.noteBox), ' ', noteEl(X_LAYER.noteLayer));
    box.appendChild(n);
    for (const d of GAME.desc) p.text(d);
    infoInto(p, GAME, B_COLOR);
    this.restart();
    this.view();
  }

  exit(): void {
    if (!this.x) return;
    this.script.stop();
    this.mv.clear();
    this.s.group.visible = false;
    this.x = null;
    this.res = null;
    this.goal = this.needP = this.tableBox = null;
    this.stageP = this.probP = this.whoP = this.countP = this.wayP = null;
    this.secs = [];
    this.slides = [];
    this.hints = [];
    this.table = [];
    this.layerS = null;
    this.timeB = null;
    this.viewB = null;
    this.b = {};
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    setText(this.viewB, this.near ? X.whole : X.view);
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp < 0.7 ? 1.75 : asp < 1.3 ? 1.3 : 1;
    if (this.near) {
      const q = this.s.focusAt();
      x.focus({ pos: [ORIGIN.x + q + 0.35, 1.45, ORIGIN.z + 1.9 * k], target: [ORIGIN.x + q, 0.95, ORIGIN.z] }, 0.8);
    } else x.focus({ pos: [ORIGIN.x + 0.3, 2.0, ORIGIN.z + 3.9 * k], target: [ORIGIN.x + 0.1, 1.32, ORIGIN.z] }, 0.8);
    x.setOrbitLimits(0.8, 8);
  }

  // ── 상태 ──
  private restart(): void {
    this.script.stop();
    this.mv.clear();
    this.shown = false;
    this.done = false;
    this.last = '';
    this.sim = new Product();
    this.probP?.buttons.forEach((b) => b.classList.remove('bad'));
    this.s.rest();
    this.s.sketch(this.sim.design);
    this.res?.set('', '');
    this.draw();
  }
  /** band = 단계 띠(어느 단계에서나 보인다). 나머지는 그 단계에만 있는 단추와 막대 */
  private act(f: () => void, band = false): void {
    if (this.script.on || this.shown) {
      const cut = this.script.on || !this.done;
      const st = this.sim.stage;
      this.restart();
      // 되돌아간 기획 단계에 없는 단추·막대였으면(예: 「시제품 쌓기」) 멈추기만 하고 하지 않는다
      if (!band && st > 0) {
        this.res?.set('info', cut ? UI.cut : UI.clean);
        this.draw();
        return;
      }
      f();
      const said = this.res?.kind() ? this.res.el.textContent : '';
      if (!this.done) this.res?.set(this.res.kind() === 'bad' ? 'bad' : 'info', [cut ? UI.cut : UI.clean, said].filter(Boolean).join(' '));
      this.draw();
      return;
    }
    if (this.done) {
      this.draw(); // 막대를 끌었으면 제자리로
      this.res?.set('ok', `${this.last} ${UI.again}`);
      return;
    }
    f();
  }
  /** 움직이는 동안에는 기다리게 한다 */
  private free(f: () => void): void {
    if (this.mv.busy) this.res?.set('info', UI.wait);
    else f();
    this.draw();
  }
  private say(kind: 'ok' | 'bad' | 'info' | '', t: string): void {
    this.res?.set(kind, t);
  }
  private pickProblem(i: number): void {
    const q = this.sim;
    if (i !== 0) {
      q.problem = -1;
      this.say('bad', X.problemNo);
      this.probP?.buttons.forEach((b, k) => b.classList.toggle('bad', k === i));
      return;
    }
    this.probP?.buttons.forEach((b) => b.classList.remove('bad'));
    q.problem = 0;
    this.say('', '');
  }
  private pickWho(i: number): void {
    const q = this.sim;
    const old = q.proto && q.who !== i;
    q.who = i;
    this.say('', '');
    if (!old) return;
    // 요구 조건이 바뀌었으니 앞서 통과한 시제품은 쓰지 않는다
    q.proto = null;
    q.faults = [];
    this.s.rest();
    this.s.sketch(q.design);
    this.say('info', X.say.whoChanged);
  }
  private dim(k: 'width' | 'angle' | 'base', v: number): void {
    const q = this.sim;
    const had = q.sameDesign;
    q.design[k] = v;
    this.s.sketch(q.design);
    if (q.proto && had && !q.sameDesign) this.say('info', X.say.changed);
    else if (!q.proto) this.say('', '');
  }
  private setup(f: () => void): void {
    const q = this.sim;
    const had = q.fresh;
    f();
    if (q.proto && had && !q.fresh) this.say('info', X.say.settings);
    else if (!q.proto) this.say('', '');
  }
  private choose(k: 'count' | 'way', i: number): void {
    this.sim[k] = i;
    if (this.sim.made >= 0) {
      // 개수나 방법을 바꾸면 다시 생산한다
      this.sim.made = -1;
      this.s.produce(0);
    }
    this.say('', '');
  }
  /** 단계 띠·단추로 옮겨 가기 */
  private go(i: number): void {
    const q = this.sim;
    const name = X.stages[q.stage]!;
    if (this.mv.busy) {
      this.say('info', UI.wait);
      return this.draw();
    }
    if (i === q.stage) this.say('info', fill(X.no.here, { 이름: name }));
    else if (i < q.stage) {
      if (i === 1 && q.proto) {
        q.backs++;
        this.say('info', q.proto.tested && q.needDesign ? X.say.back : X.say.backFree);
      } else this.say('', '');
      q.stage = i;
      q.made = -1;
      this.s.produce(0);
    } else if (i > q.stage + 1) this.say('bad', fill(X.no.order, { 이름: name }));
    else if (q.stage === 0) {
      if (q.problem < 0) this.say('bad', X.no.problem);
      else if (q.who < 0) this.say('bad', X.no.who);
      else {
        q.stage = 1;
        this.say('ok', X.say.planned);
      }
    } else if (q.stage === 1) {
      q.stage = 2;
      this.say('ok', X.say.designed);
    } else if (q.stage === 2) {
      if (q.passed) {
        q.stage = 3;
        this.say('', '');
      } else this.say('bad', q.fresh && q.proto!.tested ? X.bad.unfixed : X.bad.untested);
    } else if (q.stage === 3) {
      if (q.made < 0) this.say('bad', X.no.release);
      else {
        q.stage = 4;
        this.done = true;
        this.last = [X.done, q.backs ? fill(X.doneBack, { 수: q.backs }) : ''].filter(Boolean).join(' ');
        this.say('ok', this.last);
      }
    }
    this.s.setStage(q.stage);
    this.draw();
  }
  private print(): void {
    const q = this.sim;
    q.print();
    this.say('info', X.say.printing);
    this.s.print(this.mv, q.proto!, () => {
      this.say('info', q.proto!.attached ? X.say.printedS : X.say.printed);
      this.draw();
    });
  }
  private peel(): void {
    const q = this.sim;
    if (!q.proto) return this.say('bad', X.no.noPrint);
    if (!q.proto.attached) return this.say('info', X.no.noSupport);
    this.say('', '');
    this.s.peel(this.mv, () => {
      q.proto!.attached = false;
      this.say('info', X.say.removed);
      this.draw();
    });
  }
  private test(): void {
    const q = this.sim;
    if (!q.proto) return this.say('bad', X.no.noPrint);
    if (q.proto.attached) return this.say('bad', X.no.supportOn);
    if (q.proto.tested) return this.say('info', X.no.tested);
    if (!q.fresh) return this.say('info', q.sameDesign ? X.say.settings : X.say.changed);
    this.say('info', X.say.testing);
    const found = q.test();
    // 결과는 시험이 끝난 뒤에 보인다
    q.proto.tested = false;
    this.s.test(this.mv, q.who, found, () => {
      q.proto!.tested = true;
      if (!found.length) this.say('ok', X.say.pass);
      else this.say('bad', (this.easy ? found : found.slice(0, 1)).map((f) => X.bad[f]).join(' '));
      this.draw();
    });
  }
  private produce(): void {
    const q = this.sim;
    if (q.count < 0) return this.say('bad', X.no.count);
    if (q.way < 0) return this.say('bad', X.no.way);
    if (q.count === 1 && q.way === 0) return this.say('bad', X.bad.many);
    if (q.count === 0 && q.way === 1) return this.say('bad', X.few);
    const n = q.count ? 90 : 10;
    this.say('', '');
    this.mv.add(1.6, (k) => this.s.produce(Math.round(n * k)), () => {
      q.made = q.count;
      this.say('ok', [fill(X.say.made, { 수: X.counts[q.count]! }), q.count ? X.say.some : ''].filter(Boolean).join(' '));
      this.draw();
    });
  }

  private draw(): void {
    if (!this.x) return;
    const q = this.sim;
    const E = this.easy;
    const st = q.stage;
    this.stageP?.set(st);
    this.stageP?.buttons.forEach((b, i) => b.classList.toggle('good', i < st));
    this.secs.forEach((s, i) => show(s, i === st));
    this.probP?.set(q.problem);
    this.whoP?.set(q.who);
    setText(this.needP, q.who >= 0 ? X.need[q.who]! : '');
    show(this.needP, q.who >= 0);
    [q.design.width, q.design.angle, q.design.base].forEach((v, i) => {
      if (this.slides[i] && Number(this.slides[i]!.input.value) !== v) this.slides[i]!.set(v);
    });
    if (this.layerS && Number(this.layerS.input.value) !== q.setup.layer) this.layerS.set(q.setup.layer);
    const [a, b] = FIT_W[Math.max(0, q.who)]!;
    [fill(X.hintW, { a, b }), X.hintA, X.hintB].forEach((t, i) => {
      setText(this.hints[i]!, t);
      show(this.hints[i]!, E);
    });
    const B = this.b;
    setText(B.support ?? null, X.support[q.setup.support ? 1 : 0]!);
    B.support?.setAttribute('aria-pressed', String(q.setup.support));
    // 시험 결과 표: 시험한 시제품이 있을 때만
    const tested = !!q.proto?.tested;
    show(this.tableBox, tested);
    this.table.forEach((d, i) => (d.className = !tested ? '' : ROWS[i]!.some((f) => q.faults.includes(f)) ? 'no' : 'ok'));
    this.timeB?.set(q.proto ? Product.time(q.proto) : 0, '', 'rgba(210,150,60,.8)');
    this.countP?.set(q.count);
    this.wayP?.set(q.way);
    // 할 일과 다음 단추
    const G = X.goals;
    let g = '';
    let on: HTMLElement | null | undefined = null;
    if (st === 0) {
      g = q.problem < 0 ? G.problem : q.who < 0 ? G.who : G.plan;
      on = q.problem < 0 ? this.probP?.buttons[0] : q.who < 0 ? null : B.planDone;
    } else if (st === 1) {
      g = E ? G.design : G.designN;
      const D = q.design;
      on = D.width < a || D.width > b ? this.slides[0]?.input : D.angle < FIT_A[0] || D.angle > FIT_A[1] ? this.slides[1]?.input : D.base < FIT_B[0] || D.base > FIT_B[1] ? this.slides[2]?.input : B.designDone;
    } else if (st === 2) {
      const P = q.proto;
      if (P?.attached) [g, on] = [G.remove, B.remove];
      else if (!P || !q.fresh) [g, on] = [G.print, q.setup.layer > 2 ? this.layerS?.input : B.print];
      else if (!P.tested) [g, on] = [G.test, B.test];
      else if (q.passed) [g, on] = [G.pass, this.stageP?.buttons[3]];
      else if (q.needDesign) [g, on] = [G.fixD, B.goBack];
      else [g, on] = [G.fixP, q.faults.includes('rough') ? this.layerS?.input : B.support];
    } else if (st === 3) {
      g = q.made < 0 ? G.make : G.release;
      on = q.made >= 0 ? B.release : q.count >= 0 && q.way >= 0 ? B.produce : null;
    }
    setText(this.goal, this.done || this.mv.busy ? '' : g);
    blinkOnly([...Object.values(B), ...(this.probP?.buttons ?? []), ...(this.stageP?.buttons ?? []), ...this.slides.map((s) => s.input), this.layerS?.input], E && !this.done && !this.mv.busy ? on : null);
  }

  private demoSteps(): [number, () => void][] {
    const f = (q: () => void) => (): void => {
      q();
      this.draw();
    };
    return [
      [0.6, f(() => this.pickProblem(0))], [1.6, f(() => this.pickWho(0))], [2.8, () => this.go(1)],
      [4, f(() => this.dim('width', 60))], [4.8, f(() => this.dim('angle', 65))], [5.6, f(() => this.dim('base', 6))], [6.8, () => this.go(2)],
      [8, f(() => this.setup(() => (this.sim.setup.layer = 2)))], [9, f(() => this.print())],
      [13.6, f(() => this.test())],
      [20, f(() => this.setup(() => (this.sim.setup.support = true)))], [21.4, f(() => this.print())],
      [26, f(() => this.peel())], [28.2, f(() => this.test())],
      [34, () => this.go(3)], [35.2, f(() => this.choose('count', 1))], [36.2, f(() => this.choose('way', 1))], [37.4, f(() => this.produce())],
      [40.6, () => this.go(4)]
    ];
  }

  update(): void {
    // 움직임은 update2 에서(관의 update 와 같은 걸음으로 한 번만)
  }
  update2(dt0: number): void {
    if (!this.x) return;
    const total = Math.min(dt0, 0.05) * DEV.fast;
    const n = Math.max(1, Math.ceil(total / 0.02));
    for (let i = 0; i < n && this.x; i++) {
      this.script.update(total / n);
      this.mv.step(total / n);
    }
    if (!this.x) return;
    this.s.update();
    if (this.mv.busy !== this.wasBusy) {
      this.wasBusy = this.mv.busy;
      this.draw();
    }
  }
}
