// ★ bridge-build 「다리 놓기」 — 첫째 구역 북쪽 마당(큰 현수교 모형 진열) + 전용 장면 체험.
// 강 → (쉬움) 짐 → 꼴 → 준비 → 짐 건너가기. 모자란 준비가 있으면 그 까닭을 말하고 멈추고, 건너가면 그 꼴의 힘 길을 말한다.
// 판정은 sim.ts, 장면은 scene.ts, 글은 labs.ts 의 X_BUILD. 단추는 들어올 때 한 번만 짓고 글과 상태만 바꾼다. 성공한 뒤에도 다른 꼴을 놓아 볼 수 있다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { compileThen } from '../../../../shared/compileThen';
import { type Ctx, type Part, A_COLOR, btn, clamp01, ease, el, ensureCss, forceLegend, infoInto, light, resultLine } from '../common';
import { BUILD, UI, fill } from '../data';
import { ARCH, STAYED, SUSP, TRUSS, fits, strain } from '../force';
import { DEV, Script, TITLES, bar, cards, cutNote, demoOver, picks, setText, show, type Bar, type Picks } from '../kit';
import { LOADS, X_BUILD as X } from '../labs';
import { COL, box, join, paint } from '../mech';
import { Span, sideL } from '../spans';
import { Loads } from '../a/beam';
import { ROOM_H, YARD_BACK, YARD_FRONT, YARD_W, YARD_X, type Slot } from '../zone';
import { ORIGIN, SPAN_L, SpanScene, TY, type Look } from './scene';
import { NEED, dry, others, stopAt, verdict, type Stop } from './sim';

/** 다리 밖에서 기다리는 거리 */
const OUT = 0.42;

export function buildSpanYard(c: Ctx, s: Slot): Part {
  // ── 관 안 마당: 물 위에 놓은 큰 현수교 모형 ──
  const bz = (YARD_BACK + YARD_FRONT) / 2;
  const root = new THREE.Group();
  root.name = 'br:yard';
  root.position.set(YARD_X, 0, bz);
  c.kit.root.add(root);
  const S = 2.5;
  const L = 1.62;
  const side = sideL(L);
  const m = new THREE.Group();
  m.scale.setScalar(S);
  root.add(m);
  const [w, d] = [YARD_W / S - 0.06, (YARD_FRONT - YARD_BACK) / S - 0.1];
  const base = new THREE.Mesh(
    join([
      paint(box(w, 0.05, d, 0, 0.025, 0), COL.water),
      ...[-1, 1].flatMap((k) => [paint(box(0.5, 0.3, d, k * (w / 2 - 0.25), 0.15, 0), COL.soil), paint(box(0.5, 0.02, d, k * (w / 2 - 0.25), 0.31, 0), COL.grass), paint(box(0.2, 0.16, 0.44, k * (L / 2 + side * 0.86), 0.36, 0), COL.concrete)])
    ]),
    c.M.vc
  );
  base.receiveShadow = true;
  m.add(base);
  const show3 = new Span(c.M, m, [0, 0.5, 0], 1.6);
  const car = new Loads(c.M.vc, m, 0.85);
  const yard = (t: number): void => {
    const lx = 0.42 * L * Math.sin(t * 0.25);
    const top = show3.draw({ shape: SUSP, L, y: 0.42, ground: 0.03, d: 0.28, w: 0.9, lx, k: 0.6 }, t);
    car.set(2, lx, top(lx), 0);
  };
  yard(0);
  c.kit.collider.addBox(YARD_X, bz, YARD_W / 2, (YARD_FRONT - YARD_BACK) / 2);
  light(c, [YARD_X, 5.2, YARD_FRONT + 1.8], [YARD_X, 0.9, bz], { intensity: 140, angle: 0.62, shadow: true, hang: ROOM_H });
  TITLES.add(BUILD.title, [YARD_X, 0.3, YARD_FRONT + 0.03], { yaw: 0, color: A_COLOR });

  const scene = new SpanScene(c);
  c.kit.root.add(scene.group);
  const exp = new SpanExp(scene);
  c.kit.station({ id: BUILD.id, title: BUILD.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.0, verb: BUILD.verb, experience: exp, desc: BUILD.desc });
  let frames = 0;
  let gone = false;
  DEV.report[`${BUILD.id}:dry`] = dry;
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
function warm(c: Ctx, scene: SpanScene, alive: () => boolean): void {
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
      console.warn('[bridge] warm', e);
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
  river: Picks;
  load: Picks;
  shapes: HTMLButtonElement[];
  fits: HTMLElement[];
  prepHead: HTMLElement;
  prep: HTMLButtonElement[];
  go: HTMLButtonElement;
  bar: Bar;
  count: Bar;
}

class SpanExp implements Experience {
  private x: ExperienceCtx | null = null;
  private easy = true;
  private river = 0;
  private load = 1;
  private shape = -1;
  private prep = 0;
  private did = [false, false, false];
  private running = false;
  private stop: Stop = '';
  /** 건너갔다 */
  private home = false;
  private lx = -2;
  private time = 0;
  private look = { off: 0, spread: 0, tower: 0, slip: 0, k: 0 };
  private demoed = false;
  private script = new Script();
  private res: ReturnType<typeof resultLine> | null = null;
  private ui: Ui | null = null;

  constructor(private s: SpanScene) {
    DEV.report[BUILD.id] = () => ({ easy: this.easy, river: this.river, load: this.load, shape: this.shape, prep: this.prep, did: this.did, running: this.running, stop: this.stop, home: this.home, lx: this.lx, k: this.look.k, result: this.res?.kind() });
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
    p.title(BUILD.title, BUILD.line);
    this.easy = true;
    p.choices([...UI.levels], (i) => {
      this.easy = i === 0;
      this.restart();
    });
    const how = el('p', 'mk-exp-note', X.easy);
    b.appendChild(how);
    const river = picks(b, 'river', X.rivers, 0, (i) => this.act(() => this.setRiver(i)), X.riverHead);
    const load = picks(b, 'load', LOADS, 1, (i) => this.act(() => this.setLoad(i)), X.loadHead);
    b.appendChild(el('p', 'brg-sec', X.shapeHead));
    const row = el('div', 'brg-pick');
    const fitEls: HTMLElement[] = [];
    const shapes = X.shapes.map((t, i) => {
      const q = btn('', `shape${i}`, () => this.act(() => this.setShape(i)), '');
      q.style.flex = '1 1 45%';
      const f = el('small', '', `● ${X.fit}`);
      f.style.color = '#4fc47a';
      q.append(el('span', '', t), el('small', '', X.uses[i]!), f);
      fitEls.push(f);
      row.appendChild(q);
      return q;
    });
    b.appendChild(row);
    const prepHead = el('p', 'brg-sec', X.prepHead);
    const prow = el('div', 'brg-row');
    const prep = [0, 1].map((i) => btn('', `prep${i}`, () => this.act(() => this.prepare(i))));
    prow.append(...prep);
    const go = btn(X.go, 'go', () => this.act(() => this.go()), 'mk-btn mk-btn-primary');
    b.append(prepHead, prow, go);
    const gauge = bar(b, X.bar, 0.8);
    const count = bar(b, X.count);
    this.res = resultLine(b);
    const r2 = el('div', 'brg-row');
    r2.append(
      btn(UI.demo, 'demo', () => this.demo()),
      btn(UI.reset, 'reset', () => this.restart())
    );
    b.appendChild(r2);
    forceLegend(b, UI.load);
    const n = el('p', 'mk-exp-note');
    for (const q of X.notes) n.append(noteEl(q), ' ');
    b.appendChild(n);
    p.text(BUILD.desc);
    b.appendChild(el('p', 'brg-sec', X.famousHead));
    cards(b, X.famous.map(([a, t]) => [`${a} `, t] as const));
    infoInto(p, BUILD, A_COLOR);
    this.ui = { how, river, load, shapes, fits: fitEls, prepHead, prep, go, bar: gauge, count };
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
    const k = asp < 0.7 ? 1.75 : asp < 1.3 ? 1.4 : 1.18;
    const cx = ORIGIN.x;
    const cy = TY + 0.42;
    this.x?.focus({ pos: [cx, cy + 0.85 * k, ORIGIN.z + 3.6 * k], target: [cx, cy, ORIGIN.z] }, 0.8);
    this.x?.setOrbitLimits(1.2, 9);
  }

  /** 사람의 조작: 시범의 모습이면 처음으로 되돌린 뒤 한다. 짐이 건너는 동안은 잠근다 */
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
    this.did = [false, false, false];
    this.river = 0;
    this.load = this.easy ? 1 : 2;
    this.shape = -1;
    this.prep = 0;
    this.rest();
    this.res?.set('', '');
    this.sync();
  }
  /** 짐을 둑 위로 되돌린다 */
  private rest(): void {
    this.running = false;
    this.stop = '';
    this.home = false;
    this.lx = -(SPAN_L[this.river]! / 2 + OUT);
  }
  private setRiver(i: number): void {
    this.river = i;
    this.rest();
    this.res?.set('', '');
  }
  private setLoad(i: number): void {
    this.load = i;
    this.rest();
    this.res?.set('', '');
  }
  private setShape(i: number): void {
    this.shape = i;
    this.prep = 0;
    this.rest();
    this.look.tower = 0;
    this.res?.set('info', fill(X.placed[i]!, { 꼴: X.shapes[i]! }));
  }
  private prepare(i: number): void {
    // 시범이 놓은 다리의 준비 단추를 누르면 처음으로 돌아와 다리가 없다
    if (this.shape < 0) return void this.res?.set('info', X.pickShape);
    this.rest();
    if (i > this.prep) return void this.res?.set('bad', X.stop.tower);
    // 이미 케이블 끝까지 묶었으면 「이제 묶어요」라고 하지 않는다
    if (this.prep >= 2) return void this.res?.set('info', X.prep2Done);
    this.prep = Math.max(this.prep, i + 1);
    this.res?.set('info', i ? X.prep2Done : X.prepDone[this.shape]!);
  }
  private go(): void {
    if (this.shape < 0) return void this.res?.set('info', X.pickShape);
    this.rest();
    this.stop = stopAt(this.shape, this.prep, this.river, this.load);
    this.running = true;
    this.res?.set('info', X.crossing);
  }
  /** 짐이 멈출 자리 */
  private get goal(): number {
    const h = SPAN_L[this.river]! / 2;
    if (this.stop === 'tower') return -(h + 0.3);
    if (this.stop === 'heavy') return 0;
    if (this.stop) return -h * 0.45;
    return h + OUT;
  }
  private arrive(): void {
    this.running = false;
    const S = X.shapes[this.shape]!;
    if (this.stop) {
      this.res?.set('bad', this.stop === 'heavy' ? X.heavy[this.shape]! : X.stop[this.stop]);
      return;
    }
    this.home = true;
    const v = verdict(this.shape, this.river);
    if (v === 'big') return void this.res?.set('info', fill(X.big, { 꼴: S }));
    if (v === 'half') return void this.res?.set('info', fill(X.half, { 짐: LOADS[this.load]!, 은: this.load === 0 ? '은' : '는' }));
    this.did[this.river] = true;
    const more = others(this.shape, this.river).map((i) => X.shapes[i]!).join(', ');
    const text = `${fill(X.ok, { 강: X.okRivers[this.river]!, 꼴: S, 길: X.path[this.shape]! })} ${more ? fill(X.others, { 꼴: more }) : ''}`.trim();
    if (this.demoed) this.res?.set('info', `${text} ${UI.demoEnd}`);
    else if (this.easy) this.res?.set('ok', text);
    else if (this.did.every(Boolean)) this.res?.set('ok', `${text} ${X.allOk}`);
    else this.res?.set('info', text);
  }
  private sync(): void {
    const u = this.ui;
    if (!u) return;
    setText(u.how, this.easy ? X.easy : X.normal);
    u.river.set(this.river);
    u.load.set(this.load);
    show(u.load.root, this.easy);
    u.shapes.forEach((q, i) => {
      q.classList.toggle('sel', i === this.shape);
      q.setAttribute('aria-pressed', String(i === this.shape));
      show(u.fits[i]!, this.easy && fits(i, this.river));
    });
    const need = this.shape < 0 ? 0 : NEED[this.shape]!;
    show(u.prepHead, need > 0);
    u.prep.forEach((q, i) => {
      show(q, i < need);
      if (this.shape >= 0) setText(q, i ? X.prep2 : X.prep[this.shape]!);
      q.classList.toggle('sel', i < this.prep);
      q.setAttribute('aria-pressed', String(i < this.prep));
      q.style.background = i < this.prep ? 'rgba(60,160,90,.3)' : '';
    });
    // 쉬움: 다음에 누를 것이 반짝인다. 한 번 성공한 뒤에는 자유롭게 놓아 본다
    const hint = this.easy && !this.demoed && !this.running && !this.did.some(Boolean) && this.shape >= 0;
    u.prep.forEach((q, i) => q.classList.toggle('brg-blink', hint && i === this.prep && i < need));
    u.go.classList.toggle('brg-blink', hint && this.prep >= need && this.stop === '' && !this.home);
    show(u.count.root, !this.easy);
    const n = this.did.filter(Boolean).length;
    u.count.set(n / 3, fill(X.countFmt, { 수: n }), 'rgba(80,170,110,.7)');
  }
  private demo(): void {
    this.restart();
    this.demoed = true;
    const S = (f: () => void) => (): void => {
      f();
      this.sync();
    };
    // 넓은 강: 거더로는 버티지 못하고, 트러스는 빗대를 채우면 건너간다
    this.script.start([
      [0.6, S(() => this.setRiver(1))],
      [1.4, S(() => this.setLoad(2))],
      [2.2, S(() => this.setShape(0))],
      [3.4, S(() => this.go())],
      [9.4, S(() => this.setShape(TRUSS))],
      [11.0, S(() => this.prepare(0))],
      [12.6, S(() => this.go())]
    ]);
    this.sync();
  }
  update(): void {
    // 움직임은 update2 에서(관의 update 와 같은 걸음으로 한 번만)
  }
  update2(dt0: number): void {
    if (!this.x) return;
    const total = Math.min(dt0, 0.05) * DEV.fast;
    const n = Math.max(1, Math.ceil(total / 0.02));
    for (let i = 0; i < n && this.x; i++) this.stepBy(total / n);
    if (this.x) this.draw(total);
  }
  private stepBy(dt: number): void {
    this.script.update(dt);
    this.time += dt;
    const L = SPAN_L[this.river]!;
    if (this.running) {
      const g = this.goal;
      // 멈출 자리 가까이에서는 느려진다
      const v = ((L + OUT * 2) / 5) * (this.stop ? Math.max(0.12, Math.min(1, (g - this.lx) * 4)) : 1);
      this.lx = Math.min(g, this.lx + v * dt);
      if (this.lx >= g - 0.004) {
        this.arrive();
        this.sync();
      }
    }
    const l = this.look;
    const near = this.stop !== '' && this.lx > this.goal - 0.25;
    const prep = this.prep >= 1;
    l.off = ease(l.off, this.shape === TRUSS && !prep ? (near ? 1 : 0.2) : 0, dt, 4);
    l.spread = ease(l.spread, this.shape === ARCH && !prep ? (near ? 1 : 0.2) : 0, dt, 4);
    l.tower = this.shape >= STAYED && prep ? Math.min(1, l.tower + dt / 1.1) : 0;
    l.slip = ease(l.slip, this.shape === SUSP && this.prep === 1 ? (near ? 1 : 0.15) : 0, dt, 4);
    // 휘는 정도: 짐이 가운데로 갈수록 커진다
    const u = clamp01((this.lx + L / 2) / L);
    const on = 4 * u * (1 - u);
    const s = this.shape < 0 ? 0 : strain(this.shape, this.river, this.load);
    l.k = ease(l.k, Math.min(1.35, s) * (0.3 + 0.7 * on), dt, 6);
  }
  private draw(dt: number): void {
    const l = this.look;
    const q: Look = {
      river: this.river,
      shape: this.shape,
      load: this.load,
      lx: this.lx,
      w: [0.35, 0.65, 1][this.load]!,
      k: l.k,
      off: l.off < 0.02 ? 0 : l.off,
      spread: l.spread,
      tower: l.tower,
      tied: this.prep >= 2,
      slip: l.slip,
      beads: true
    };
    this.s.draw(q, dt, this.time);
    const i = this.shape < 0 || (!this.running && !this.home && !this.stop) ? 0 : (this.stop === 'heavy' && !this.running) || l.k > 1 ? 3 : l.k > 0.62 ? 2 : 1;
    this.ui?.bar.set(i ? clamp01(l.k * 0.8) : 0, X.barText[i]!, i === 3 ? 'rgba(214,120,50,.85)' : 'rgba(224,170,60,.8)');
  }
}
