// ★ renew-pv 「태양 전지판 맞추기」 — 첫째 구역 북쪽의 마당(겉모습: 하루 동안 해가 지나가고 판이 햇빛을 받는다) + 전용 장면 체험.
// 네 단계: 1 한낮 맞추기(기울기·방향) · 2 하루 모으기(계절 고르고 하루 보내기, 하루 합 95%) · 3 그늘막·먼지·구름 없애기 · 4 밤과 생각 카드.
// 실패: 비스듬함·북쪽·옆쪽 / 너무 눕힘·너무 세움 / 그늘막·먼지·구름이 남음 / 낮에 카드를 고름·틀린 카드 둘.
// 셈은 sim.ts, 장면은 scene.ts, 글은 data.ts 의 PV. 개발 중에는 window.__renewPv 로 상태를 읽고 fast 로 시간을 빠르게 돌린다(검증 스크립트).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, btn, el, ensureCss, infoInto, photoStand, resultLine, tag, A_COLOR } from '../common';
import { PV, STATIONS, UI, fill } from '../data';
import { type Slot, YARD_X, YARD_FRONT, YARD_W } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type Seg, addRow, pickSeg } from '../kit';
import { ORIGIN, PY, Rig, buildPvScene, powerOf, type PvScene, type RigState } from './scene';
import { BEST, GOAL, HOURS, STRAIGHT, dayRows, dayShare, facing, sunDir } from './sim';
import { compileThen } from '../../../../shared/compileThen';

const T = STATIONS['renew-pv'];

/** 마당 겉모습 + 전시대 */
export function buildPvYard(c: Ctx, s: Slot): Part {
  const show = new Rig(c, false, false);
  const K = 0.84;
  show.group.position.set(YARD_X - 0.4, 0, -9.55);
  show.group.scale.setScalar(K);
  show.group.remove(show.fixed);
  show.fixed.position.copy(show.group.position);
  show.fixed.scale.setScalar(K);
  c.statics.add(show.fixed);
  c.kit.root.add(show.group);
  const t = tag(PV.tag, 0.15, A_COLOR);
  t.position.set(YARD_X, 3.55, -11.35);
  c.kit.root.add(t);
  photoStand(c, s, 0, { lx: -2.2, lz: -5.75, y: 2.55, width: 1.0, index: 0 });
  photoStand(c, s, 0, { lx: 2.2, lz: -5.75, y: 2.55, width: 1.0, index: 1 });
  c.kit.collider.addBox(YARD_X, (-11.9 + YARD_FRONT) / 2, YARD_W / 2, (YARD_FRONT + 11.9) / 2);

  const scene = buildPvScene(c);
  c.kit.root.add(scene.group);
  const exp = new PvExp(scene);
  let frames = 0;
  let gone = false;
  let hour = 9;
  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.7, verb: T.verb, experience: exp, desc: T.desc });
  return {
    update(dt, time) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warmScene(c, scene, () => !gone && !exp.isOpen());
      if (exp.isOpen()) return;
      const d = Math.min(dt, 0.1);
      hour += d * 0.55;
      if (hour > 17.6) hour = 6.4;
      show.update(d, { season: 1, hour, tilt: 35, dir: 0, weather: 0, shade: false, dust: false }, time);
    },
    dispose() {
      gone = true;
      exp.exit();
    }
  };
}

/**
 * 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게) — 첫 관 gen/index.ts 의 방법 그대로.
 * 들어간 때와 같은 조명 구성을 한순간 만들어 작은 그림판에 엮고 그린 뒤 곧바로 되돌린다(화면에는 보이지 않는다).
 */
function warmScene(c: Ctx, scene: PvScene, alive: () => boolean): void {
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
      console.warn('[renew] warm', e);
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
      cam.position.set(ORIGIN.x, PY + 1.4, ORIGIN.z + 8);
      cam.lookAt(ORIGIN.x, PY + 0.6, ORIGIN.z);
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

type Slider = { el: HTMLElement; input: HTMLInputElement; set(v: number): void };

class PvExp implements Experience {
  private x: ExperienceCtx | null = null;
  private host: HTMLElement | null = null;
  private stageSeg: Seg | null = null;
  private res: ReturnType<typeof resultLine> | null = null;
  private resultBox: HTMLElement | null = null;
  private more: HTMLElement | null = null;
  private stage = 0;
  private easy = true;
  private done = [false, false, false, false];
  private demo = false;
  private t = 0;
  private timers: { at: number; fn: () => void }[] = [];
  private o: RigState = { season: 1, hour: 12, tilt: 0, dir: 1, weather: 0, shade: false, dust: false };
  /** 하루 보내기: 0 쉼, 아니면 지금 시각(6~18) */
  private run = 0;
  private rows: number[] = HOURS.map(() => -1);
  private night = false;
  private tiltS: Slider | null = null;
  private hourS: Slider | null = null;
  private segs: Record<string, Seg> = {};
  private wipe: HTMLButtonElement | null = null;
  private cards: HTMLButtonElement[] = [];
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private s: PvScene) {
    if (import.meta.env.DEV) (window as unknown as { __renewPv?: PvExp }).__renewPv = this;
  }

  state(): Record<string, unknown> {
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      demo: this.demo,
      ...this.o,
      power: +powerOf(this.o).toFixed(3),
      run: +this.run.toFixed(1),
      day: +dayShare(this.o.season, this.o.tilt, this.o.dir).toFixed(3),
      kind_: this.res?.kind() ?? '',
      text: this.res?.el.textContent ?? '',
      result: this.resultBox?.textContent ?? ''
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
    pickSeg(p, '', UI.levels, 'lv', (i) => {
      this.easy = i === 0;
      this.render();
    });
    this.stageSeg = pickSeg(p, '', PV.stages, 'stage', (i) => {
      this.stage = i;
      this.render();
    });
    this.host = el('div', 'rn-host');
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
    n.append(noteEl('simple'), ' ', noteEl(PV.note), ' ', noteEl(PV.flow));
    p.body.appendChild(n);
    infoInto(p, T, A_COLOR);
    this.stage = 0;
    this.easy = true;
    this.done = [false, false, false, false];
    this.render();
  }

  exit(): void {
    if (!this.x) return;
    this.s.group.visible = false;
    this.x = null;
    this.host = this.resultBox = this.more = null;
    this.res = null;
    this.stageSeg = this.tiltS = this.hourS = null;
    this.segs = {};
    this.cards = [];
    this.wipe = null;
    this.timers = [];
    this.demo = false;
    this.run = 0;
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.55 : 1.25;
    x.focus({ pos: [ORIGIN.x - 0.6 * k, 1.75 + 1.05 * k, ORIGIN.z + 6.9 * k], target: [ORIGIN.x + 0.35, asp < 0.7 ? 0.9 : 1.75, ORIGIN.z] }, 0.8);
    x.setOrbitLimits(3, 13);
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
    this.run = 0;
    this.night = false;
    this.rows = HOURS.map(() => -1);
    this.segs = {};
    this.cards = [];
    this.tiltS = this.hourS = null;
    this.wipe = this.more = null;
    const st = this.stage;
    this.o =
      st === 0
        ? { season: 1, hour: 12, tilt: 0, dir: 1, weather: 0, shade: false, dust: false }
        : st === 1
          ? { season: 1, hour: 6, tilt: 0, dir: 0, weather: 0, shade: false, dust: false }
          : st === 2
            ? { season: 1, hour: 12, tilt: 35, dir: 0, weather: 2, shade: true, dust: true }
            : { season: 1, hour: 12, tilt: 35, dir: 0, weather: 0, shade: false, dust: false };
    this.s.rig.stand(st === 2);
    h.appendChild(el('p', '', PV.how[st]));
    h.appendChild(el('p', 'mk-exp-note', this.easy ? PV.easy : PV.normal));
    const seg = (key: string, title: string, labels: string[], cur: number, on: (i: number) => void): void => {
      const n0 = p.body.childElementCount;
      this.segs[key] = pickSeg(p, title, labels, key, (i) => (this.hand(), on(i)), cur);
      while (p.body.childElementCount > n0) h.appendChild(p.body.children[n0] as HTMLElement);
    };
    if (st === 1)
      seg('season', PV.season, PV.seasons, this.o.season, (i) => {
        this.o.season = i;
        this.clearDay();
      });
    if (st <= 1) {
      const sl = p.slider({
        label: PV.tilt,
        min: 0,
        max: 90,
        step: 5,
        value: this.o.tilt,
        ends: PV.tiltEnds,
        format: (v) => fill(PV.deg, { 수: v }),
        onInput: (v) => {
          this.hand();
          this.o.tilt = v;
          this.clearDay();
        }
      });
      sl.input.dataset.k = 'tilt';
      this.tiltS = sl;
      h.appendChild(sl.el);
      seg('dir', PV.dir, PV.dirs, this.o.dir, (i) => {
        this.o.dir = i;
        this.clearDay();
      });
      const r = el('div', 'rn-row');
      r.appendChild(btn(st ? PV.run : PV.test, 'go', () => (this.hand(), st ? this.startRun() : this.judge1()), 'mk-btn mk-btn-primary'));
      h.appendChild(r);
    }
    if (st === 2) {
      seg('shade', PV.shade, PV.shades, 0, (i) => {
        this.o.shade = i === 0;
        this.judge3('shade');
      });
      const r = el('div', 'rn-row');
      this.wipe = btn(PV.wipe, 'wipe', () => (this.hand(), this.clean()));
      r.appendChild(this.wipe);
      h.appendChild(r);
      seg('wx', PV.weather, PV.weathers, 2, (i) => {
        this.o.weather = i;
        this.judge3('wx');
      });
    }
    if (st === 3) {
      const sl = p.slider({
        label: PV.hour,
        min: 0,
        max: 23,
        step: 1,
        value: 12,
        ends: PV.hourEndsN,
        format: (v) => fill(PV.hourN, { 수: v }),
        onInput: (v) => {
          this.hand();
          this.setHour(v);
        }
      });
      sl.input.dataset.k = 'hour';
      this.hourS = sl;
      h.appendChild(sl.el);
      h.appendChild(el('div', 'rn-sec', UI.think));
      const box = el('div', 'rn-why');
      this.cards = [1, 0, 2].map((i) => {
        const b = btn(PV.cards[i]!, `card${i}`, () => (this.hand(), this.card(i, b)), '');
        box.appendChild(b);
        return b;
      });
      h.appendChild(box);
    }
    this.res = resultLine(h);
    if (st === 1) {
      this.more = el('p', 'rn-tip');
      h.appendChild(this.more);
    }
    this.stageLabels();
    this.view();
  }

  private stageLabels(): void {
    this.stageSeg?.el.querySelectorAll('button').forEach((b, i) => (b.textContent = this.done[i] ? `${PV.stages[i]} · ${PV.done}` : PV.stages[i]!));
  }

  /** 사용자가 손댔다 — 시범이면 멈춘다 */
  private hand(): void {
    if (!this.demo) return;
    this.demo = false;
    this.timers = [];
    this.run = 0;
    this.res?.set('', '');
  }

  /** 1·2단계 조작이 바뀌었다 — 지난 결과와 하루 막대를 지운다 */
  private clearDay(): void {
    this.res?.set('', '');
    if (this.more) this.more.textContent = '';
    if (this.stage !== 1) return;
    this.run = 0;
    this.o.hour = 6;
    this.rows = HOURS.map(() => -1);
  }

  // ───── 판정 ─────

  private judge1(): void {
    const v = facing(sunDir(1, 12), this.o.tilt, this.o.dir);
    if (v >= STRAIGHT) this.succeed(0, PV.s1ok);
    // 거의 누운 판(10° 이하)은 어느 쪽을 봐도 비슷하다 — 방향보다 기울기를 먼저 말한다
    else if (this.o.tilt > 10 && this.o.dir === 2) this.res?.set('bad', PV.north);
    else if (this.o.tilt > 10 && this.o.dir !== 0) this.res?.set('bad', PV.side);
    else this.res?.set('bad', PV.s1tilt);
  }

  private startRun(): void {
    this.rows = HOURS.map(() => -1);
    this.run = 6;
    if (this.more) this.more.textContent = '';
    this.res?.set('info', PV.running);
  }

  private judge2(): void {
    const { season, tilt, dir } = this.o;
    if (dayShare(season, tilt, dir) >= GOAL) {
      this.succeed(1, PV.s2ok[season]!);
      if (this.more) this.more.textContent = PV.s2more;
    } else if (tilt > 10 && dir === 2) this.res?.set('bad', PV.north);
    else if (tilt > 10 && dir !== 0) this.res?.set('bad', PV.side);
    else this.res?.set('bad', tilt < BEST[season]!.tilt ? PV.s2flat : PV.s2steep);
  }

  private clean(): void {
    this.o.dust = false;
    if (this.wipe) {
      this.wipe.disabled = true;
      this.wipe.textContent = PV.wiped;
    }
    this.judge3('wipe');
  }

  private judge3(by: string): void {
    const o = this.o;
    if (by === 'wx' && o.weather === 2) this.res?.set('bad', PV.s3dark);
    else if (o.shade) this.res?.set('bad', PV.s3shade);
    else if (o.dust) this.res?.set('bad', PV.s3dust);
    else if (o.weather) this.res?.set('bad', PV.s3cloud);
    else this.succeed(2, PV.s3ok);
  }

  private setHour(v: number): void {
    this.o.hour = v;
    for (const b of this.cards) b.classList.remove('good', 'bad');
    const day = sunDir(1, v)[1] > 0.01;
    if (!day) this.night = true;
    this.res?.set('info', day ? PV.s4day : PV.s4night);
  }

  private card(i: number, b: HTMLButtonElement): void {
    if (!this.night) return void this.res?.set('info', PV.s4first);
    for (const q of this.cards) q.classList.remove('good', 'bad');
    b.classList.add(i === 0 ? 'good' : 'bad');
    if (i === 0) this.succeed(3, PV.s4ok);
    else this.res?.set('bad', PV.s4bad[i]!);
  }

  private succeed(stage: number, text: string): void {
    this.res?.set('ok', text);
    if (this.demo) {
      this.demo = false;
      return;
    }
    this.done[stage] = true;
    this.stageLabels();
    const b = this.resultBox;
    if (!b || b.childElementCount || !this.done.every(Boolean)) return;
    b.appendChild(el('div', 'rn-res ok', PV.result));
  }

  // ───── 시범(지금 단계) ─────

  private startDemo(): void {
    this.render();
    this.demo = true;
    const st = this.stage;
    this.res?.set('info', PV.demo[st]!);
    const set = (sec: number, f: () => void): void =>
      this.after(sec, () => {
        f();
        this.tiltS?.set(this.o.tilt);
        this.hourS?.set(this.o.hour);
        this.segs.dir?.set(this.o.dir);
        this.segs.season?.set(this.o.season);
        this.segs.shade?.set(this.o.shade ? 0 : 1);
        this.segs.wx?.set(this.o.weather);
      });
    if (st === 0) {
      set(0.8, () => (this.o.dir = 0));
      for (let i = 1; i <= 7; i++) set(1.8 + i * 0.4, () => (this.o.tilt = i * 5));
      set(5.4, () => this.judge1());
    } else if (st === 1) {
      set(0.8, () => ((this.o.season = 0), (this.o.tilt = 10)));
      set(1.8, () => {
        this.rows = HOURS.map(() => -1);
        this.run = 6;
      });
    } else if (st === 2) {
      set(1.4, () => (this.o.shade = false));
      set(3.0, () => {
        this.o.dust = false;
        if (this.wipe) {
          this.wipe.disabled = true;
          this.wipe.textContent = PV.wiped;
        }
      });
      set(4.4, () => (this.o.weather = 1));
      set(6.0, () => (this.o.weather = 0));
      set(7.4, () => this.judge3('demo'));
    } else {
      for (let i = 1; i <= 9; i++) set(0.6 + i * 0.4, () => (this.o.hour = 12 + i));
      this.after(5.0, () => ((this.night = true), this.res?.set('info', PV.s4night)));
      this.after(8.0, () => {
        this.cards[1]?.classList.add('good');
        this.succeed(3, PV.s4ok);
      });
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
    if (this.run > 0) {
      this.run = Math.min(18, this.run + dt * 2.0);
      this.o.hour = this.run;
      const full = dayRows(this.o.season, this.o.tilt, this.o.dir);
      this.rows = HOURS.map((h, i) => (this.run >= h - 0.02 ? full[i]! : -1));
      if (this.run >= 18) {
        this.run = 0;
        this.judge2();
      }
    }
    const now = this.s.rig.update(dt, this.o, this.t);
    this.s.sky(this.s.rig.s.y, this.o.weather);
    this.s.show({ stage: this.stage, easy: this.easy, now, season: this.o.season, rows: this.rows, hour: this.o.hour });
  }
}
