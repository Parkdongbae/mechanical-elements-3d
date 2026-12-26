// ★ elem-gear 「톱니바퀴로 빠르기와 힘 맞추기」 — 셋째 구역 북쪽의 작업대 마당(겉모습) + 전용 장면 체험.
// 과제 넷: 1 1분에 40바퀴 · 2 30바퀴 같은 방향 · 3 20바퀴 같은 방향 · 4 먼 축(보통은 무거운 짐). 쉬움은 처음 고를 칸이 빛난다.
// 실패: 큰 기어를 모터 쪽에 · 이 크기가 다른 기어 · 방향 틀림 · 먼 축에 기어 한 쌍 · 무거운 짐에 벨트(미끄러짐) + 빠르기가 안 맞음. 셈은 sim.ts, 장면은 scene.ts, 글은 data.ts 의 X_GEAR.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, ensureCss, el, btn, resultLine, infoInto, light, photoStand, C_COLOR } from '../common';
import { GEAR, UI, X_GEAR as X, fill } from '../data';
import { DEV, Script, TITLES, addRow, bar, n1, picks, type Bar } from '../kit';
import { COL, gearG, meshAngle, meshErr, join, paint, cylZ, type V2 } from '../mech';
import { YARD_BACK, YARD_FRONT, YARD_W, YARD_X, type Slot } from '../zone';
import { AY, GearScene, ORIGIN, X0, benchGeo, wheelGeo } from './scene';
import { DIAS, HINT, MOD, RPM, TEETH, solve, type Link, type Mid, type Result, type Setup } from './sim';
import { compileThen } from '../../../../shared/compileThen';

/** 화면 속 모터 빠르기(rad/s) — 실제 바퀴 수보다 천천히 */
const VIS = Math.PI;

export function buildGearYard(c: Ctx, s: Slot): Part {
  const M = c.M;
  // ── 관 안 작업대(움직이는 진열): 12 → 24 → 36, 바퀴 ──
  const bz = -9.7;
  const root = new THREE.Group();
  root.position.set(YARD_X, 0, bz);
  c.kit.root.add(root);
  const b = benchGeo();
  root.add(new THREE.Mesh(join([b.wood, b.metal]), M.vc));
  const c1: V2 = [X0, AY];
  const c2: V2 = [X0 + 18 * MOD, AY];
  const c3: V2 = [c2[0] + 30 * MOD, AY];
  const put = (g: THREE.BufferGeometry, p: V2, z = 0.1): THREE.Mesh => {
    const m = new THREE.Mesh(g, M.vc);
    m.position.set(p[0], p[1], z);
    m.castShadow = true;
    root.add(m);
    return m;
  };
  const o = { hub: 0.045, hubOut: 0.012, mark: COL.red };
  const sh = (): THREE.BufferGeometry => paint(cylZ(0.02, 0.24, 0, 0, -0.03, 18), COL.steel);
  const g1 = put(join([gearG(12, MOD, 0.06, { ...o, color: COL.steel }), sh()]), c1);
  const g2 = put(join([gearG(24, MOD, 0.06, { ...o, color: 0x8fae5c }), sh()]), c2);
  const g3 = put(gearG(36, MOD, 0.06, { ...o, color: COL.brass }), c3);
  const wh = put(wheelGeo(false), c3, 0);
  c.kit.collider.addBox(YARD_X, (YARD_BACK + YARD_FRONT) / 2, YARD_W / 2, (YARD_FRONT - YARD_BACK) / 2);
  light(c, [YARD_X, 5.0, YARD_FRONT + 1.4], [YARD_X, 0.9, bz], { intensity: 95, angle: 0.5, shadow: true });
  TITLES.add(GEAR.title, [YARD_X, 1.98, bz + 0.05], { yaw: 0, color: C_COLOR });
  const ps: Slot = { ...s, pos: [YARD_X, bz] };
  photoStand(c, ps, 0, { lx: -2.45, lz: 0.2, y: 1.35, width: 0.95 });
  photoStand(c, ps, 0, { lx: 2.45, lz: 0.2, y: 1.35, width: 0.95, index: 1 });

  const scene = new GearScene(c);
  c.kit.root.add(scene.group);
  const exp = new GearExp(scene);
  c.kit.station({ id: GEAR.id, title: GEAR.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.6, verb: GEAR.verb, experience: exp, desc: GEAR.desc });
  let frames = 0;
  let gone = false;
  DEV.report['elem-gear:yard'] = () => ({ a: [g1.rotation.z, g2.rotation.z, g3.rotation.z], teeth: [12, 24, 36], err: [meshErr(c1, 12, g1.rotation.z, c2, 24, g2.rotation.z), meshErr(c2, 24, g2.rotation.z, c3, 36, g3.rotation.z)] });
  return {
    update(dt, t) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warm(c, scene, () => !gone && !exp.isOpen());
      if (!exp.isOpen()) {
        g1.rotation.z = -t * 0.9;
        g2.rotation.z = meshAngle(c1, 12, g1.rotation.z, c2, 24);
        g3.rotation.z = wh.rotation.z = meshAngle(c2, 24, g2.rotation.z, c3, 36);
      }
      exp.update2(dt);
    },
    dispose() {
      gone = true;
      exp.exit();
      scene.dispose();
    }
  };
}

/**
 * 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게). 들어가면 x.isolate 가 방과 방의 조명을 숨기므로,
 * 그때와 같은 조명 구성을 한순간 만들어 엮기만 시키고 되돌린다. 엮기가 끝나면 작은 그림판(후처리와 같은 꼴)에 한 번 그려 둔다.
 */
function warm(c: Ctx, scene: GearScene, alive: () => boolean): void {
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
      console.warn('[elem] warm', e);
    } finally {
      r.setRenderTarget(prev);
      rt.dispose();
      for (const [o, v] of saved.reverse()) o.visible = v;
    }
  };
  scene.apply({ task: 3, m: 0, mid: 0, w: 2, link: 1, crossed: false, dm: 0, dw: 2, heavy: false });
  const draw = (): void => {
    if (!alive()) return;
    staged(() => {
      const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 60);
      cam.layers.mask = c.kit.camera.layers.mask;
      cam.position.set(ORIGIN.x, AY + 0.5, ORIGIN.z + 5);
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

class GearExp implements Experience {
  private x: ExperienceCtx | null = null;
  private set: Setup = { task: 0, m: 1, mid: 0, w: 1, link: 0, crossed: false, dm: 1, dw: 1, heavy: false };
  private easy = true;
  private solved = [false, false, false, false];
  private res: ReturnType<typeof resultLine> | null = null;
  private host: HTMLElement | null = null;
  private tasks: ReturnType<typeof picks> | null = null;
  private goal: HTMLElement | null = null;
  private runB: HTMLButtonElement | null = null;
  private nextB: HTMLButtonElement | null = null;
  private force: Bar | null = null;
  private lost: Bar | null = null;
  private expr: HTMLElement | null = null;
  private hud: HTMLElement | null = null;
  private cells: HTMLElement[] = [];
  private box: Element | null = null;
  private running = false;
  private sp = 0;
  private wait = 0;
  private jolt = 0;
  private script = new Script();
  private lastSpan = '';
  constructor(private s: GearScene) {
    DEV.report[GEAR.id] = () => ({ ...this.s.report(), set: { ...this.set }, solve: solve(this.set), running: this.running, solved: this.solved, result: this.res?.kind() });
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
    p.title(GEAR.title, GEAR.line);
    this.easy = true;
    p.choices(UI.levels, (i) => {
      this.easy = i === 0;
      this.restart();
    });
    p.text(X.levels, 'mk-exp-note');
    this.tasks = picks(p.body, 'task', X.tasks, 0, (i) => {
      this.script.stop();
      this.toTask(i);
    });
    this.goal = el('p', 'em-tip');
    p.body.appendChild(this.goal);
    this.host = el('div');
    p.body.appendChild(this.host);
    this.runB = btn(X.run, 'run', () => {
      this.script.stop();
      if (this.running) this.halt();
      else this.run();
    }, 'mk-btn mk-btn-primary');
    this.nextB = btn(X.next, 'next', () => {
      this.script.stop();
      this.toTask(Math.min(3, this.set.task + 1));
    });
    addRow(p.body, this.runB, this.nextB);
    this.res = resultLine(p.body);
    this.expr = el('p', 'em-count');
    p.body.appendChild(this.expr);
    this.force = bar(p.body, X.hud.force);
    this.lost = bar(p.body, X.lost);
    addRow(
      p.body,
      btn(UI.demo, 'demo', () => this.demo()),
      btn(UI.reset, 'reset', () => this.restart())
    );
    p.text(`${X.motorSays} ${X.slow}`, 'mk-exp-note');
    const n = el('p', 'mk-exp-note');
    n.append(noteEl('exp'), ' ', noteEl('simple'));
    p.body.appendChild(n);
    p.text(GEAR.desc);
    infoInto(p, GEAR, C_COLOR);
    // 위쪽 계기
    const phone = window.innerWidth < 700;
    this.hud = el('div', 'em-hud');
    Object.assign(this.hud.style, { left: phone ? '50%' : 'max(290px, calc(50% - 190px))', top: phone ? '118px' : '12px', maxWidth: '94vw' });
    this.cells = [X.hud.motor, X.hud.wheel, X.hud.ratio, X.hud.force].map((t) => {
      const d = el('div', '', t);
      const b = el('b');
      d.appendChild(b);
      this.hud!.appendChild(d);
      return b;
    });
    x.layer.appendChild(this.hud);
    this.box = p.body.closest('.mk-exp');
    this.restart();
  }

  exit(): void {
    if (!this.x) return;
    this.script.stop();
    this.s.group.visible = false;
    this.hud?.remove();
    this.x = null;
    this.res = null;
    this.host = this.goal = this.expr = this.hud = null;
    this.tasks = null;
    this.force = this.lost = null;
    this.runB = this.nextB = null;
    this.cells = [];
    this.running = false;
  }

  private restart(): void {
    this.script.stop();
    this.solved = [false, false, false, false];
    this.tasks?.buttons.forEach((b) => b.classList.remove('good'));
    this.lastSpan = '';
    this.toTask(0);
  }
  private toTask(i: number): void {
    // 처음에는 같은 크기 기어 둘(빠르기가 그대로) — 정답을 미리 보여 주지 않는다
    this.set = { task: i, m: 1, mid: 0, w: 1, link: 0, crossed: false, dm: 1, dw: 1, heavy: i === 3 && !this.easy };
    this.tasks?.set(i);
    this.controls();
    this.changed();
  }
  /** 과제에 맞는 고르기 칸 */
  private controls(): void {
    const h = this.host;
    if (!h) return;
    h.textContent = '';
    const s = this.set;
    if (this.goal) this.goal.textContent = X.goal[s.task]! + (s.heavy ? ` ${X.goalHeavy}` : '');
    const sec = (t: string): void => void h.appendChild(el('p', 'em-sec', t));
    const pick = (key: string, items: string[], cur: number, hint: number, on: (i: number) => void): void => {
      const q = picks(h, key, items, cur, (i) => {
        this.script.stop();
        on(i);
        this.changed();
      });
      if (this.easy && hint >= 0) q.buttons[hint]?.classList.add('em-blink');
    };
    const teeth = TEETH.map((n) => fill(X.teeth, { 수: n }));
    if (s.task < 3) {
      const g = HINT[s.task]!;
      sec(X.motorGear);
      pick('m', teeth, s.m, g.m, (i) => (s.m = i));
      sec(X.midGear);
      pick('mid', X.mids, s.mid, g.mid, (i) => (s.mid = i as Mid));
      sec(X.wheelGear);
      pick('w', [...teeth, X.odd], s.w, g.w, (i) => (s.w = i));
      return;
    }
    sec(X.link);
    pick('link', X.links, s.link, 1, (i) => {
      s.link = i as Link;
      this.controls();
    });
    if (s.link === 1) {
      sec(X.beltKind);
      pick('bk', X.beltKinds, s.crossed ? 1 : 0, 0, (i) => (s.crossed = i === 1));
      sec(X.dMotor);
      pick('dm', DIAS.map(String), s.dm, 0, (i) => (s.dm = i));
      sec(X.dWheel);
      pick('dw', DIAS.map(String), s.dw, 2, (i) => (s.dw = i));
    } else h.appendChild(el('p', 'mk-exp-note', s.link === 2 ? X.chainSays : X.pairSays));
  }
  private changed(): void {
    this.s.apply(this.set);
    this.halt();
    this.res?.set('', '');
    this.nextB && (this.nextB.style.display = 'none');
    this.view();
    this.show(null);
  }
  private view(): void {
    const x = this.x;
    if (!x) return;
    const s = this.set;
    const left = X0 - (s.task === 3 ? 0.35 : TEETH[s.m]! * MOD * 0.5 + 0.05);
    const right = this.s.xw + 0.75;
    const span = Math.max(2.1, right - left);
    const key = `${left.toFixed(2)}|${right.toFixed(2)}`;
    if (key === this.lastSpan) return;
    this.lastSpan = key;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const tall = asp < 0.7;
    const dist = tall ? span * 1.65 + 0.4 : Math.max(2.5, span * 0.98 + 0.55) * (asp < 1.3 ? 1.2 : 1);
    const cx = ORIGIN.x + (left + right) / 2 - 0.05;
    // 좁은 화면은 아래쪽을 창이 가리므로 작업대를 화면 위쪽에 둔다
    const ty = tall ? AY - span * 0.3 : AY - 0.02;
    x.focus({ pos: [cx + 0.18 * dist, ty + 0.2 * dist, ORIGIN.z + dist], target: [cx, ty, ORIGIN.z] }, 0.7);
    x.setOrbitLimits(0.8, 9);
  }
  private run(): void {
    this.running = true;
    this.wait = 1.7;
    this.res?.set('', '');
    if (this.runB) this.runB.textContent = X.stop;
    this.show(solve(this.set));
  }
  private halt(): void {
    this.running = false;
    this.wait = 0;
    if (this.runB) this.runB.textContent = X.run;
  }
  /** 계기 */
  private show(r: Result | null): void {
    const c = this.cells;
    if (c.length < 4) return;
    c[0]!.textContent = fill(X.per, { 수: RPM });
    if (!r) {
      for (const k of [1, 2, 3]) c[k]!.textContent = '—';
      this.force?.set(0, '—');
      this.lost?.set(0, '—');
      if (this.expr) this.expr.textContent = '';
      return;
    }
    const rpm = Math.round(r.rpm);
    c[1]!.textContent = r.rpm > 0 ? `${fill(X.per, { 수: rpm })} · ${r.same ? X.same : X.opp}` : X.zero;
    c[2]!.textContent = n1(r.ratio);
    c[3]!.textContent = r.net > 0 ? fill(X.times, { 수: n1(r.net) }) : '—';
    this.force?.set(r.net / 8, r.net > 0 ? fill(X.times, { 수: n1(r.net) }) : '—');
    this.lost?.set((r.force - r.net) / 8, r.net > 0 ? fill(X.times, { 수: n1(r.force - r.net) }) : '—', 'rgba(150,150,150,.8)');
    if (this.expr) this.expr.textContent = `${X.hud.ratio} ${fill(X.calc, { 식: r.expr, 값: n1(r.ratio) })}`;
  }
  private judge(): void {
    const r = solve(this.set);
    const i = this.set.task;
    if (!r.ok) {
      this.res?.set('bad', fill(X.fail[r.why as keyof typeof X.fail], { 수: Math.round(r.rpm) }));
      if (r.why === 'odd') this.jolt = 1;
      return;
    }
    this.solved[i] = true;
    this.tasks?.buttons[i]?.classList.add('good');
    const base = i < 3 ? X.success : this.set.link === 2 ? X.successChain : X.successBelt;
    const all = this.solved.every(Boolean);
    this.res?.set('ok', [base, i < 3 ? X.antik : '', all ? X.allDone : ''].filter(Boolean).join(' '));
    if (i < 3 && this.nextB) this.nextB.style.display = '';
  }
  private demo(): void {
    this.restart();
    const put = (f: (s: Setup) => void) => (): void => {
      f(this.set);
      this.controls();
      this.changed();
    };
    const run = (): void => this.run();
    const task = (i: number) => (): void => this.toTask(i);
    const heavy = !this.easy;
    this.script.start([
      [0.8, put((s) => void ((s.m = 2), (s.w = 0)))],
      [2.0, run],
      [6.2, put((s) => void ((s.m = 0), (s.w = 2)))],
      [7.4, run],
      [12, task(1)],
      [13, put((s) => void ((s.m = 0), (s.mid = 1), (s.w = 3)))],
      [14.2, run],
      [19, task(2)],
      [20, put((s) => void ((s.m = 0), (s.mid = 3), (s.w = 1)))],
      [21.2, run],
      [26, task(3)],
      [27, put((s) => void ((s.link = 1), (s.dm = 0), (s.dw = 2)))],
      [28.2, run],
      ...(heavy ? ([[33, put((s) => void (s.link = 2))], [34.2, run]] as [number, () => void][]) : [])
    ]);
  }
  update(): void {
    // 움직임은 update2 에서(관의 update 와 같은 걸음으로 한 번만)
  }
  update2(dt0: number): void {
    if (!this.x) return;
    const dt = Math.min(dt0, 0.05) * DEV.fast;
    this.script.update(dt);
    this.sp += ((this.running ? 1 : 0) - this.sp) * (1 - Math.exp(-6 * dt));
    if (this.sp > 0.002) this.s.turn(-VIS * this.sp * dt);
    if (this.jolt > 0) {
      this.jolt = Math.max(0, this.jolt - dt * 1.4);
      this.s.group.position.y = ORIGIN.y + 0.006 * this.jolt * Math.sin(this.jolt * 60);
    }
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) this.judge();
    }
    const h = this.hud;
    const b = this.box?.getBoundingClientRect();
    if (h && b && window.innerWidth < 700) h.style.top = b.top < window.innerHeight * 0.3 ? '118px' : `${Math.max(100, b.top - h.offsetHeight - 8)}px`;
  }
}
