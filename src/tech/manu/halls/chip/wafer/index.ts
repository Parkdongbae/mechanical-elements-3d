// ★ chip-wafer-game 「회로 새기기」 — 둘째 구역 북쪽 웨이퍼 마당(큰 웨이퍼와 층을 벌린 모형) + 전용 장면 체험.
// 쉬움·보통: 다섯 단계를 차례로 → 「그다음엔?」 세 장 → 칩 하나 완성. 차례가 틀리면 까닭을 알려 주고, 정한 것이 어긋나면 현상한 뒤 드러난 무늬로 알려 준다.
// 셈은 sim.ts, 장면은 scene.ts, 글은 data.ts 의 X_WAFER. 조작 칸은 들어올 때 한 번만 짓고 글과 상태만 바꾼다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { compileThen } from '../../../../shared/compileThen';
import { type Ctx, type Part, B_COLOR, btn, ease, el, ensureCss, infoInto, light, resultLine } from '../common';
import { UI, WAFER, X_WAFER as X } from '../data';
import { DEV, LBL, Order, Script, TITLES, addRow, bar, cutNote, flip, picks, setText, show, type Bar, type Flip, type Picks } from '../kit';
import { COL, box, cylX, cylY, join, paint } from '../mech';
import { waferDisc, waferTex } from '../props';
import { ROOM_H, YARD_BACK, YARD_FRONT, YARD_W, YARD_X, type Slot } from '../zone';
import { ORIGIN, TY, WaferScene, type Look } from './scene';
import { DEVELOP, ETCH, EXPOSE, GOOD, RESIST, dry, verdict, why, type Recipe } from './sim';

const SEC = 2.3;

export function buildWafer(c: Ctx, s: Slot): Part {
  // ── 관 안 마당: 세운 큰 웨이퍼, 층을 벌려 놓은 모형 ──
  const bz = (YARD_BACK + YARD_FRONT) / 2;
  const root = new THREE.Group();
  root.name = 'chip:yard';
  root.position.set(YARD_X, 0, bz);
  c.kit.root.add(root);
  const list: THREE.BufferGeometry[] = [
    paint(box(2.6, 0.24, 1.3, -1.5, 0.12, -0.3), COL.navy),
    paint(cylX(0.07, 1.5, -1.5, 0.33, -0.1, 20), COL.steel),
    ...[-0.75, 0.75].map((x) => paint(cylY(0.05, 2.0, 0, 1.0, 0, 16).rotateX(-0.2).translate(-1.5 + x, 0.2, -0.5), COL.steel)),
    // 층 모형: 아래에서 위로 실리콘 · 산화막 · 감광액(창이 난 모습) · 마스크
    paint(box(2.5, 0.24, 1.6, 1.55, 0.12, 0), COL.navy),
    paint(box(2.0, 0.34, 1.1, 1.55, 0.47, 0), COL.si),
    ...[-0.95, 0.95].flatMap((x) => [-0.5, 0.5].map((z) => paint(cylY(0.02, 1.75, 1.55 + x * 1.1, 1.1, z * 1.25, 10), COL.steel)))
  ];
  const stripes: [number, number][] = [[-0.8, 0.4], [-0.2, 0.4], [0.3, 0.2], [0.75, 0.5]];
  for (const [x, w] of stripes) {
    list.push(paint(box(w, 0.12, 1.1, 1.55 + x, 0.88, 0), COL.oxide), paint(box(w, 0.14, 1.1, 1.55 + x, 1.22, 0), COL.resist), paint(box(w, 0.03, 1.1, 1.55 + x, 1.72, 0), COL.black));
  }
  for (const y of [0.82, 1.15, 1.7]) for (const z of [-0.6, 0.6]) list.push(paint(box(2.12, 0.02, 0.03, 1.55, y - 0.0, z * 1.04), COL.steel));
  const still = new THREE.Mesh(join(list), c.M.vc);
  still.castShadow = still.receiveShadow = true;
  root.add(still);
  const disc = waferDisc(c, 0.98, waferTex(c));
  disc.position.set(-1.5, 1.34, -0.28);
  disc.rotation.x = -0.2;
  root.add(disc);
  const L = X.labels;
  for (const [t, y] of [[L.si, 0.47], [L.oxide, 0.88], [L.resist, 1.22], [L.mask, 1.72]] as const) LBL.add(t, [YARD_X + 1.55, y, bz + 0.7], { color: B_COLOR });
  c.kit.collider.addBox(YARD_X, bz, YARD_W / 2, (YARD_FRONT - YARD_BACK) / 2);
  light(c, [YARD_X, 5.2, YARD_FRONT + 1.8], [YARD_X, 0.9, bz], { intensity: 140, angle: 0.62, shadow: true, hang: ROOM_H });
  TITLES.add(WAFER.title, [YARD_X, 0.36, YARD_FRONT - 0.3], { yaw: 0, color: B_COLOR });

  const scene = new WaferScene(c);
  c.kit.root.add(scene.group);
  const exp = new WaferExp(scene);
  c.kit.station({ id: WAFER.id, title: WAFER.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.0, verb: WAFER.verb, experience: exp, desc: WAFER.desc });
  let frames = 0;
  let gone = false;
  DEV.report[`${WAFER.id}:dry`] = dry;
  return {
    update(dt, t) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warm(c, scene, () => !gone && !exp.isOpen());
      // 큰 웨이퍼가 천천히 기울며 무지갯빛이 달라 보인다
      if (!exp.isOpen()) disc.rotation.y = Math.sin(t * 0.35) * 0.12;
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
function warm(c: Ctx, scene: WaferScene, alive: () => boolean): void {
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
      console.warn('[chip] warm', e);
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
  help: HTMLElement;
  steps: Order;
  tune: HTMLElement;
  kind: Picks;
  dose: { set(v: number): void };
  wave: { set(v: number): void };
  air: Flip;
  dust: Bar;
  nextBox: HTMLElement;
  next: Order;
}

class WaferExp implements Experience {
  private x: ExperienceCtx | null = null;
  private easy = true;
  private n = 0;
  private cur = -1;
  private k = 0;
  private m = 0;
  private mcur = -1;
  private mk = 0;
  private recipe: Recipe = { ...GOOD };
  private air = false;
  private dirt = 0.7;
  private fall = 0;
  /** 이 웨이퍼에서 먼지가 떨어질 단계(그때 공기가 꺼져 있으면) */
  private dustAt = EXPOSE;
  private bad = false;
  private badStep = -1;
  private badNext = -1;
  private time = 0;
  private demoed = false;
  private demoOver = false;
  private done = false;
  private script = new Script();
  private res: ReturnType<typeof resultLine> | null = null;
  private ui: Ui | null = null;

  constructor(private s: WaferScene) {
    DEV.report[WAFER.id] = () => ({ easy: this.easy, n: this.n, cur: this.cur, m: this.m, mcur: this.mcur, recipe: { ...this.recipe }, air: this.air, dustAt: this.dustAt, bad: this.bad, done: this.done, showing: this.demoed, over: this.demoOver, result: this.res?.kind(), text: this.res?.text() });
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
    p.title(WAFER.title, WAFER.line);
    this.easy = true;
    p.choices([...UI.levels], (i) => {
      const cut = this.demoed && !this.demoOver;
      this.easy = i === 0;
      this.restart();
      if (cut) this.res?.set('info', UI.demoCut);
    });
    const how = el('p', '');
    const help = el('p', 'mk-exp-note');
    b.append(how, help);
    const steps = new Order(b, 'step', X.steps, X.mix, (i) => this.act(() => this.step(i)));
    const tune = el('div');
    b.appendChild(tune);
    tune.appendChild(el('p', 'chp-sec', X.kindHead));
    const kind = picks(tune, 'kind', X.kinds, 0, (i) => this.act(() => this.tune('kind', i, RESIST)));
    const dose = p.slider({ label: X.dose, min: 1, max: 10, step: 1, value: 5, ends: X.doseEnds, onInput: (v) => this.act(() => this.tune('dose', v, EXPOSE)) });
    dose.input.dataset.k = 'dose';
    const wave = p.slider({ label: X.wave, min: 1, max: 5, step: 1, value: 5, ends: X.waveEnds, format: () => '', onInput: (v) => this.act(() => this.tune('wave', v, EXPOSE)) });
    wave.input.dataset.k = 'wave';
    tune.append(dose.el, wave.el);
    const air = flip('air', X.air[0]!, X.air[1]!, () => this.act(() => this.setAir(!this.air)));
    addRow(b, air.b, btn(X.fresh, 'fresh', () => this.act(() => this.fresh())));
    const dust = bar(b, X.dust);
    const nextBox = el('div');
    b.appendChild(nextBox);
    nextBox.appendChild(el('p', 'chp-sec', X.nextHead));
    const next = new Order(nextBox, 'next', X.next, X.nextMix, (i) => this.act(() => this.after(i)));
    this.res = resultLine(b);
    addRow(
      b,
      btn(UI.demo, 'demo', () => this.demo()),
      btn(UI.reset, 'reset', () => this.restart())
    );
    const n = el('p', 'mk-exp-note');
    for (const q of X.notes) n.append(noteEl(q), ' ');
    b.appendChild(n);
    p.text(WAFER.desc);
    infoInto(p, WAFER, B_COLOR);
    this.ui = { how, help, steps, tune, kind, dose, wave, air, dust, nextBox, next };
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
  }

  private view(): void {
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const d = asp < 0.7 ? 1.9 : asp < 1.3 ? 1.4 : 1.12;
    const cy = TY + 0.5;
    this.x?.focus({ pos: [ORIGIN.x, cy + 0.85 * d, ORIGIN.z + 3.6 * d], target: [ORIGIN.x, cy, ORIGIN.z] }, 0.8);
    this.x?.setOrbitLimits(1.2, 9);
  }

  /** 사람의 조작: 시범의 모습이면 처음으로 되돌린 뒤 한다 */
  private act(f: () => void): void {
    if (this.demoed) {
      this.restart();
      f();
      cutNote(this.res);
    } else if (this.done) this.res?.set('ok', `${X.ok} ${UI.again}`);
    else f();
    this.sync();
  }
  private restart(): void {
    this.script.stop();
    this.demoed = this.demoOver = this.done = false;
    this.recipe = this.easy ? { ...GOOD } : { kind: 1, dose: 2, wave: 2, dust: false };
    this.air = false;
    this.dirt = 0.7;
    this.wipe();
    this.res?.set('', '');
    this.sync();
  }
  /** 새 웨이퍼(정해 둔 것은 그대로) */
  private wipe(): void {
    this.n = this.m = 0;
    this.cur = this.mcur = -1;
    this.k = this.mk = 0;
    this.fall = 0;
    this.bad = false;
    this.badStep = this.badNext = -1;
    this.recipe.dust = false;
    this.dustAt = this.easy ? EXPOSE : Math.random() < 0.5 ? RESIST : EXPOSE;
  }
  private fresh(): void {
    this.wipe();
    this.res?.set('info', X.freshTell);
  }
  private tune(k: 'kind' | 'dose' | 'wave', v: number, at: number): void {
    this.settle();
    if (this.n > at) {
      this.res?.set('info', X.locked);
      return;
    }
    this.recipe[k] = v;
    if (this.res?.kind() === 'bad') this.res.set('', '');
  }
  private setAir(v: boolean): void {
    this.air = v;
    if (this.easy && v && this.res?.text().includes(X.warn)) this.res.set('', '');
  }
  private step(i: number): void {
    this.settle();
    this.badStep = -1;
    if (this.bad) {
      // 까닭을 함께 남긴다(현상이 끝나기 전에 다음 단계를 누르면 까닭을 읽을 새가 없다)
      const v = verdict(this.recipe);
      this.res?.set('bad', v ? `${X.stuck} ${X.bad[v]}` : X.stuck);
      return;
    }
    if (i < this.n) {
      this.res?.set('info', X.already);
      return;
    }
    if (i > this.n) {
      this.badStep = i;
      this.res?.set('bad', X.wrong[why(i, this.n)]);
      return;
    }
    if (i === this.dustAt && !this.air) this.recipe.dust = true;
    this.cur = i;
    this.k = 0;
    this.res?.set('info', X.tell[i]!);
  }
  private after(i: number): void {
    this.settle();
    this.badNext = -1;
    if (this.n < 5) {
      this.res?.set('info', X.nextEarly);
      return;
    }
    if (i < this.m) {
      this.res?.set('info', X.already);
      return;
    }
    if (i > this.m) {
      this.badNext = i;
      this.res?.set('bad', X.nextWrong[this.m]!);
      return;
    }
    this.mcur = i;
    this.mk = 0;
    this.res?.set('info', X.nextTell[i]!);
  }
  /** 하던 움직임을 바로 끝낸다(다음 단계를 일찍 눌러도 차례가 이어지게) */
  private settle(): void {
    if (this.cur >= 0) this.endStep();
    if (this.mcur >= 0) this.endNext();
  }
  private endStep(): void {
    const i = this.cur;
    this.cur = -1;
    this.k = 0;
    this.n = i + 1;
    if (this.recipe.dust) this.fall = 1;
    if (i === DEVELOP) {
      const v = verdict(this.recipe);
      if (v) {
        this.bad = true;
        this.res?.set('bad', `${X.bad[v]} ${X.retry}`);
      }
    } else if (i === ETCH) this.res?.set('info', `${X.tell[ETCH]!} ${X.carved}`);
    else if (i === RESIST && this.easy && !this.air && !this.demoed) this.res?.set('info', `${X.tell[RESIST]!} ${X.warn}`);
  }
  private endNext(): void {
    const i = this.mcur;
    this.mcur = -1;
    this.mk = 0;
    this.m = i + 1;
    if (this.m < 3) return;
    if (this.demoed) this.res?.set('info', `${X.nextTell[2]!} ${X.ok}`);
    else {
      this.done = true;
      this.res?.set('ok', `${X.nextTell[2]!} ${X.ok}`);
    }
  }
  private sync(): void {
    const u = this.ui;
    if (!u) return;
    const l = this.easy ? 0 : 1;
    setText(u.how, X.how[l]!);
    setText(u.help, this.done ? UI.again : X.help[l]!); // 다 했으면 할 일 글을 남기지 않는다
    const n = this.cur >= 0 ? this.cur + 1 : this.n;
    const m = this.mcur >= 0 ? this.mcur + 1 : this.m;
    const hint = this.easy && !this.demoed && !this.bad;
    u.steps.set(n, this.badStep, hint, this.easy);
    show(u.tune, !this.easy);
    u.kind.set(this.recipe.kind);
    u.dose.set(this.recipe.dose);
    u.wave.set(this.recipe.wave);
    u.air.set(this.air);
    show(u.nextBox, this.n >= 5);
    u.next.set(m, this.badNext, hint, this.easy);
  }

  private demo(): void {
    this.restart();
    this.demoed = true;
    const S = (f: () => void) => (): void => {
      f();
      this.sync();
    };
    const list: [number, () => void][] = [];
    let t = 0.6;
    if (this.easy) {
      // 먼저 공기를 켜지 않아 먼지가 앉는 모습을 보이고, 새 웨이퍼로 다시 한다
      for (const i of [0, 1, 2, 3]) list.push([t, S(() => this.step(i))]), (t += SEC + 0.3);
      t += 3.2;
      list.push([t, S(() => this.fresh())]);
      t += 1;
    } else {
      list.push([t, S(() => this.tune('kind', 0, RESIST))], [t + 0.7, S(() => this.tune('dose', 5, EXPOSE))], [t + 1.4, S(() => this.tune('wave', 5, EXPOSE))]);
      t += 2.2;
    }
    list.push([t, S(() => this.setAir(true))]);
    t += 1.2;
    for (const i of [0, 1, 2, 3, 4]) list.push([t, S(() => this.step(i))]), (t += SEC + 0.4);
    t += 1.2;
    for (const i of [0, 1, 2]) list.push([t, S(() => this.after(i))]), (t += SEC + 1.4);
    this.sync();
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
    if (this.x) this.draw();
  }
  private stepBy(dt: number): void {
    this.script.update(dt);
    this.time += dt;
    this.dirt = ease(this.dirt, this.air ? 0.08 : 0.7, dt, 1.2);
    if (this.recipe.dust && this.fall < 1) this.fall = Math.min(1, this.fall + dt / 0.6);
    if (this.cur >= 0) {
      this.k += dt / SEC;
      if (this.k >= 1) {
        this.endStep();
        this.sync();
      }
    }
    if (this.mcur >= 0) {
      this.mk += dt / (SEC + 0.6);
      if (this.mk >= 1) {
        this.endNext();
        this.sync();
      }
    }
    if (this.demoed && !this.demoOver && !this.script.on && this.cur < 0 && this.mcur < 0) {
      this.demoOver = true;
      this.res?.set('info', `${X.ok} ${UI.demoEnd}`);
    }
  }
  private draw(): void {
    const look: Look = { n: this.n, cur: this.cur, k: this.k, m: this.m, mcur: this.mcur, mk: this.mk, recipe: this.recipe, air: this.air, dirt: this.dirt, fall: this.fall, bad: this.bad, finished: this.done };
    this.s.draw(look, this.time);
    this.ui?.dust.set(this.dirt, this.air ? '적어요' : '많아요', this.air ? 'rgba(80,180,110,.8)' : 'rgba(224,110,70,.8)');
  }
}
