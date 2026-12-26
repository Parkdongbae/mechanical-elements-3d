// ★ fire-gen 「손으로 돌리는 발전기」 — 셋째 구역 북쪽의 발전기 마당(겉모습: 같은 기계가 천천히 돈다) + 전용 장면 체험.
// 네 단계(창 위 고르기): 1 돌려서 켜기(켠 뒤 멈춰 본다) · 2 코일과 자석(빠르기 2칸 그대로) · 3 전구 세 개 5초 · 4 에너지 막대(손이 한 일 = 빛 + 열).
// 실패: 멈춤 · 느림 / 하나만 바꿈 / 모자람 · 손이 지침 · 5초를 못 채움 / 켜지 않고 고름 · 틀린 카드 둘.
// 셈은 sim.ts, 기계와 장면은 scene.ts, 글은 data.ts 의 GEN. 개발 중에는 window.__fireGen 으로 상태를 읽고 fast 로 시간을 빠르게 돌린다(검증 스크립트).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, btn, ease, el, ensureCss, infoInto, photoStand, resultLine, tag, C_COLOR } from '../common';
import { GEN, STATIONS, UI, fill } from '../data';
import { type Slot, YARD_X, YARD_FRONT, YARD_W } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type Bar, type Seg, addRow, bar, pickSeg } from '../kit';
import { AY, Machine, ORIGIN, buildGenScene, type GenScene } from './scene';
import { MAX_SPEED, gen, type GenOut } from './sim';
import { compileThen } from '../../../../shared/compileThen';

const T = STATIONS['fire-gen'];
const HOLD = 5;

/** 발전기 마당 겉모습 + 전시대 */
export function buildGenYard(c: Ctx, s: Slot): Part {
  const z = -9.35;
  const show = new Machine(c, false, false);
  show.group.position.set(YARD_X - 0.1, 0, z);
  show.group.remove(show.fixed);
  show.fixed.position.copy(show.group.position);
  c.statics.add(show.fixed);
  show.setParts(1, 1);
  c.kit.root.add(show.group);
  const t = tag(GEN.tag, 0.15, C_COLOR);
  t.position.set(YARD_X, 3.55, -11.7);
  c.kit.root.add(t);
  photoStand(c, s, 0, { lx: -1.5, lz: -5.4, y: 2.6, width: 0.85, index: 3 });
  photoStand(c, s, 0, { lx: 1.5, lz: -5.4, y: 2.6, width: 0.85, index: 1 });
  c.kit.collider.addBox(YARD_X, (-11.9 + YARD_FRONT) / 2, YARD_W / 2, (YARD_FRONT + 11.9) / 2);

  const scene = buildGenScene(c);
  c.kit.root.add(scene.group);
  const exp = new GenExp(scene);
  let frames = 0;
  let gone = false;
  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.7, verb: T.verb, experience: exp, desc: T.desc });
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warmScene(c, scene, () => !gone && !exp.isOpen());
      if (!exp.isOpen()) show.update(Math.min(dt, 0.1), 1.1, 1, 3);
    },
    dispose() {
      gone = true;
      exp.exit();
    }
  };
}

/**
 * 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게) — 철과 콘크리트의 관 beam/index.ts 의 방법 그대로.
 * 들어간 때와 같은 조명 구성을 한순간 만들어 작은 그림판에 엮고 그린 뒤 곧바로 되돌린다(화면에는 보이지 않는다).
 */
function warmScene(c: Ctx, scene: GenScene, alive: () => boolean): void {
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
      if ((o as THREE.PointLight).isPointLight && o.visible && o !== scene.lamp) put(o, false);
    });
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const prev = r.getRenderTarget();
    try {
      r.setRenderTarget(rt);
      scene.group.traverse((o) => put(o, true));
      f();
    } catch (e) {
      console.warn('[fire] warm', e);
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
      cam.position.set(ORIGIN.x, AY + 1, ORIGIN.z + 7);
      cam.lookAt(ORIGIN.x, AY, ORIGIN.z);
      cam.updateMatrixWorld();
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

type Stage = 0 | 1 | 2 | 3;

class GenExp implements Experience {
  private x: ExperienceCtx | null = null;
  private host: HTMLElement | null = null;
  private stageSeg: Seg | null = null;
  private res: ReturnType<typeof resultLine> | null = null;
  private resultBox: HTMLElement | null = null;
  private stage: Stage = 0;
  private easy = true;
  private done = [false, false, false, false];
  private demo = false;
  private t = 0;
  private timers: { at: number; fn: () => void }[] = [];
  // 조작
  private speed = 0;
  private coil: 0 | 1 = 0;
  private magnet: 0 | 1 = 0;
  private bulbs = 1;
  // 화면에 보이는 값(부드럽게 따라간다)
  private spd = 0;
  private lit = false;
  private held = 0;
  /** 손을 멈춘 뒤 결과를 말하기까지 남은 시간 */
  private pend = 0;
  private tired = 0;
  /** 「5초를 채우지 못했어요」를 지우지 않고 두는 남은 시간 */
  private dropT = 0;
  private sl: { input: HTMLInputElement; set(v: number): void } | null = null;
  private segs: Record<string, Seg> = {};
  private holdB: Bar | null = null;
  private heavyB: Bar | null = null;
  private cards: HTMLButtonElement[] = [];
  private exS: { set(v: number): void } | null = null;
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private s: GenScene) {
    if (import.meta.env.DEV) (window as unknown as { __fireGen?: GenExp }).__fireGen = this;
  }

  state(): Record<string, unknown> {
    const o = this.out(this.speed);
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      demo: this.demo,
      speed: this.speed,
      coil: this.coil,
      magnet: this.magnet,
      bulbs: this.bulbs,
      bright: +o.bright.toFixed(2),
      power: o.power,
      held: +this.held.toFixed(1),
      kind_: this.res?.kind() ?? '',
      text: this.res?.el.textContent ?? '',
      result: this.resultBox?.textContent ?? ''
    };
  }

  isOpen(): boolean {
    return !!this.x;
  }

  private out(speed: number): GenOut {
    return gen({ speed, coil: this.coil, magnet: this.magnet, bulbs: this.bulbs });
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(T.title, T.line);
    pickSeg(p, '', UI.levels, 'lv', (i) => {
      this.easy = i === 0;
      this.render();
    });
    this.stageSeg = pickSeg(p, '', GEN.stages, 'stage', (i) => {
      this.stage = i as Stage;
      this.render();
    });
    this.host = el('div', 'ef-host');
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
    n.append(noteEl('simple'), ' ', noteEl(GEN.share), ' ', noteEl(GEN.flow));
    p.body.appendChild(n);
    infoInto(p, T, C_COLOR);
    this.stage = 0;
    this.easy = true;
    this.done = [false, false, false, false];
    this.render();
  }

  exit(): void {
    if (!this.x) return;
    this.s.group.visible = false;
    this.x = null;
    this.host = this.resultBox = null;
    this.res = null;
    this.stageSeg = this.sl = this.holdB = this.heavyB = this.exS = null;
    this.segs = {};
    this.cards = [];
    this.timers = [];
    this.demo = false;
    this.speed = this.spd = 0;
    this.s.machine.explode = 0;
    this.s.lamp.intensity = 0;
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.75 : 1.25;
    const y = asp < 0.7 ? 1.1 : 2.0;
    x.focus({ pos: [ORIGIN.x + 0.35 * k, y + 0.45 * k, ORIGIN.z + 5.9 * k], target: [ORIGIN.x + 0.05, y, ORIGIN.z] }, 0.8);
    x.setOrbitLimits(2.0, 12);
  }

  private after(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }

  private resetAll(): void {
    this.done = [false, false, false, false];
    this.stage = 0;
    this.stageSeg?.set(0);
    if (this.resultBox) this.resultBox.innerHTML = '';
    this.render();
  }

  // ───── 화면 짓기 ─────

  private render(): void {
    const h = this.host;
    const p = this.x?.panel;
    if (!h || !p) return;
    h.innerHTML = '';
    this.demo = false;
    this.timers = [];
    this.pend = this.held = this.tired = this.dropT = 0;
    this.lit = false;
    this.holdB = this.heavyB = null;
    this.cards = [];
    this.segs = {};
    const st = this.stage;
    this.speed = st === 1 ? 2 : 0;
    this.coil = this.magnet = st === 3 ? 1 : 0;
    this.bulbs = [1, 2, 3, 1][st]!;
    this.s.machine.explode = 0;
    h.appendChild(el('p', '', GEN.how[st]));
    h.appendChild(el('p', 'mk-exp-note', this.easy ? GEN.easy : GEN.normal));
    const move = (e: HTMLElement): HTMLElement => h.appendChild(e);
    const sl = p.slider({
      label: GEN.speed,
      min: 0,
      max: MAX_SPEED,
      step: 1,
      value: this.speed,
      ends: GEN.speedEnds,
      format: (v) => fill(GEN.speedN, { 수: v }),
      onInput: (v) => {
        if (st === 1) return sl.set(2);
        this.hand();
        this.setSpeed(v);
      }
    });
    this.sl = sl;
    sl.input.dataset.k = 'speed';
    if (st === 1) sl.input.disabled = true;
    move(sl.el);
    if (st !== 1) {
      const r = el('div', 'ef-row');
      r.appendChild(btn(GEN.stop, 'stop', () => (this.hand(), this.setSpeed(0))));
      move(r);
    }
    const seg = (key: string, title: string, labels: string[], cur: number, on: (i: number) => void): void => {
      const n0 = p.body.childElementCount;
      this.segs[key] = pickSeg(p, title, labels, key, (i) => (this.hand(), on(i), this.changed()), cur);
      while (p.body.childElementCount > n0) move(p.body.children[n0] as HTMLElement);
    };
    if (st === 1 || st === 2) {
      seg('coil', GEN.coil, GEN.coils, 0, (i) => (this.coil = i as 0 | 1));
      seg('mag', GEN.magnet, GEN.magnets, 0, (i) => (this.magnet = i as 0 | 1));
    }
    if (st === 3) seg('bulb', GEN.bulbs, GEN.bulbsN, 0, (i) => (this.bulbs = i + 1));
    if (st === 2) this.holdB = bar(h, GEN.hold, 'rgba(63,191,106,.8)');
    if (st === 3) {
      this.heavyB = bar(h, GEN.heavy, 'rgba(232,80,44,.75)');
      const box = el('div', 'ef-why');
      this.cards = [1, 0, 2].map((i) => {
        const b = btn(GEN.cards[i]!, `card${i}`, () => (this.hand(), this.card(i, b)), '');
        box.appendChild(b);
        return b;
      });
      h.appendChild(box);
    }
    this.res = resultLine(h);
    if (st === 0) {
      const ex = p.slider({ label: UI.explode, min: 0, max: 1, step: 0.01, value: 0, ends: UI.explodeEnds, format: () => '', onInput: (v) => {
        this.hand();
        if (this.speed > 0) this.setSpeed(0);
        this.pend = 0;
        this.s.machine.explode = v;
      } });
      this.exS = ex;
      move(ex.el);
    } else this.exS = null;
    this.stageLabels();
    this.view();
  }

  private stageLabels(): void {
    this.stageSeg?.el.querySelectorAll('button').forEach((b, i) => (b.textContent = this.done[i] ? `${GEN.stages[i]} · ${GEN.done}` : GEN.stages[i]!));
  }

  /** 사용자가 손댔다 — 시범이면 멈춘다 */
  private hand(): void {
    if (!this.demo) return;
    this.demo = false;
    this.timers = [];
    this.res?.set('', '');
  }

  private setSpeed(v: number): void {
    const was = this.speed;
    this.speed = v;
    this.sl?.set(v);
    if (v > 0) {
      this.s.machine.explode = 0;
      this.exS?.set(0);
    }
    if (this.stage === 0 && v === 0 && was > 0) {
      this.pend = 0;
      if (this.lit) this.succeed(0, GEN.s1ok);
      else this.res?.set('bad', GEN.badStop);
      this.lit = false;
      return;
    }
    this.changed();
  }

  /** 조작이 바뀌었다 — 잠깐 뒤 결과를 말한다 */
  private changed(): void {
    this.pend = 0.8;
    this.tired = 0;
    if (this.stage !== 2 || (this.held === 0 && this.dropT <= 0)) this.res?.set('', '');
    for (const b of this.cards) b.classList.remove('good', 'bad');
  }

  private judge(): void {
    const o = this.out(this.speed);
    const full = o.bright >= 0.999;
    if (this.stage === 0) {
      if (this.speed === 0) return;
      if (full) {
        this.lit = true;
        this.res?.set('info', GEN.s1lit);
      } else {
        this.lit = false;
        this.res?.set('bad', GEN.badSlow);
      }
    } else if (this.stage === 1) {
      if (full) this.succeed(1, GEN.s2ok);
      else if (this.coil || this.magnet) this.res?.set('bad', GEN.badWeak);
    } else if (this.stage === 2) {
      // 5초를 채우다 어두워진 참이면 그 까닭(badDropped)을 덮어쓰지 않는다
      if (this.speed > 0 && !full && this.dropT <= 0 &&this.held === 0 && !(this.speed === MAX_SPEED && !this.coil && !this.magnet)) this.res?.set('bad', GEN.badShort);
    } else if (this.speed === 0) this.res?.set('info', GEN.s4start);
  }

  private card(i: number, b: HTMLButtonElement): void {
    if (this.out(this.speed).bright < 0.45) return void this.res?.set('info', this.speed > 0 ? GEN.s4dim : GEN.s4start);
    for (const q of this.cards) q.classList.remove('good', 'bad');
    b.classList.add(i === 0 ? 'good' : 'bad');
    if (i === 0) this.succeed(3, GEN.s4ok);
    else this.res?.set('bad', GEN.s4bad[i]!);
  }

  private succeed(stage: number, text: string): void {
    this.res?.set('ok', text);
    if (this.demo) return;
    this.done[stage] = true;
    this.stageLabels();
    const b = this.resultBox;
    if (!b || b.childElementCount || !this.done.every(Boolean)) return;
    b.appendChild(el('div', 'ef-res ok', GEN.result));
  }

  // ───── 시범(지금 단계) ─────

  private startDemo(): void {
    this.render();
    this.demo = true;
    const st = this.stage;
    this.res?.set('info', GEN.demo[st]!);
    const set = (sec: number, f: () => void): void =>
      this.after(sec, () => {
        f();
        this.sl?.set(this.speed);
        this.segs.coil?.set(this.coil);
        this.segs.mag?.set(this.magnet);
        this.segs.bulb?.set(this.bulbs - 1);
      });
    const end = (sec: number, text: string): void =>
      this.after(sec, () => {
        this.res?.set('ok', text);
        this.demo = false;
      });
    if (st === 0) {
      for (let i = 1; i <= 4; i++) set(0.4 + i * 0.7, () => (this.speed = i));
      set(5.6, () => (this.speed = 0));
      end(6.6, GEN.s1ok);
    } else if (st === 1) {
      set(1.6, () => (this.coil = 1));
      set(3.6, () => (this.magnet = 1));
      end(5.2, GEN.s2ok);
    } else if (st === 2) {
      set(0.8, () => (this.coil = 1));
      set(1.6, () => (this.magnet = 1));
      set(2.4, () => (this.speed = 3));
    } else {
      set(0.6, () => (this.speed = 3));
      set(3.0, () => (this.bulbs = 2));
      set(5.4, () => (this.bulbs = 3));
      end(8.0, GEN.s4ok);
    }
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
    this.spd = ease(this.spd, this.speed, dt, this.speed < this.spd ? 7 : 4);
    if (Math.abs(this.spd - this.speed) < 0.04) this.spd = this.speed;
    const o = this.out(this.spd);
    if (this.pend > 0 && !this.demo) {
      this.pend -= dt;
      if (this.pend <= 0) this.judge();
    }
    if (this.stage === 2) this.tickHold(dt, o);
    this.heavyB?.set(o.heavy);
    const M = this.s.machine;
    M.setParts(this.coil, this.magnet);
    M.update(dt, this.spd, o.bright, this.bulbs);
    this.s.lamp.intensity = o.bright * o.bright * (6 + this.bulbs * 3);
    this.s.heavyTag(this.stage === 3 && this.bulbs === 3 && o.power > 10);
    this.s.show({ out: o, stage: this.stage, easy: this.easy, speed: this.spd });
  }

  private tickHold(dt: number, o: GenOut): void {
    const full = o.bright > 0.98;
    if (full && this.held < HOLD) {
      this.held = Math.min(HOLD, this.held + dt);
      if (this.held >= HOLD) {
        this.succeed(2, GEN.s3ok);
        this.demo = false;
      }
    } else if (!full && this.held > 0) {
      const fin = this.held >= HOLD;
      this.held = 0;
      if (!fin && !this.demo) {
        this.res?.set('bad', GEN.badDropped);
        this.dropT = 3;
      }
    }
    this.dropT = Math.max(0, this.dropT - dt);
    this.holdB?.set(this.held / HOLD, fill(GEN.holdN, { 수: Math.floor(this.held) }));
    // 약한 자석·적은 코일로 아주 빨리만 돌리면 손이 지친다
    if (!this.demo && this.speed === MAX_SPEED && !this.coil && !this.magnet) {
      this.tired += dt;
      if (this.tired > 1.6) {
        this.tired = 0;
        this.speed = 3;
        this.sl?.set(3);
        this.res?.set('bad', GEN.badTired);
      }
    }
  }
}
