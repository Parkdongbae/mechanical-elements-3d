// ★ ctrl-line 「선 따라가는 운반 차량」 — 셋째 구역 북쪽의 길 마당(되먹임으로 계속 도는 차) + 전용 장면 체험.
// 과제 넷: 1 정해 둔 길을 시간표대로 · 2 바뀐 길(시간표 실패 → 센서 보고 고치기) · 3 고치는 세기 맞추기 · 4 상자 앞에서 멈췄다 가기. 쉬움은 맞는 칸이 빛나고, 보통은 규칙도 거꾸로 놓인 채 시작한다.
// 셈과 판정은 sim.ts, 장면은 scene.ts, 글은 data.ts 의 X_LINE. 상자에 닿거나 벽에 부딪히는 장면은 없다 — 그 전에 체험을 멈춘다.

import * as THREE from 'three';
import { programsReady } from '../../../../../musk/kit/lightLoop';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, ensureCss, el, btn, resultLine, infoInto, light, photoStand, C_COLOR } from '../common';
import { LINE, UI, X_LINE as X, fill } from '../data';
import { DEV, Script, TITLES, addRow, picks } from '../kit';
import { YARD_BACK, YARD_FRONT, YARD_W, YARD_X, roofY, type Slot } from '../zone';
import { LineScene, ORIGIN, Rover3D, courseTex } from './scene';
import { BOX_S, COURSES, LAP, PLAN, Rover, V, dry, type Rules } from './sim';

const STEP = 1 / 60;

export function buildLine(c: Ctx, s: Slot): Part {
  // ── 관 안 마당: 낮은 단 위 둥근 길을 차가 스스로 따라간다 ──
  const bz = (YARD_BACK + YARD_FRONT) / 2 + 0.1;
  const root = new THREE.Group();
  root.name = 'ctrl:yard';
  root.position.set(YARD_X, 0.1, bz);
  c.kit.root.add(root);
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    c.statics.add(m);
  };
  put(new THREE.BoxGeometry(6.4, 0.08, 3.5), c.M.plinthTop, YARD_X, 0.055, bz);
  put(new THREE.BoxGeometry(6.5, 0.05, 3.6), c.M.glowC, YARD_X, 0.03, bz);
  const K = 1.2;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 2.3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: courseTex(COURSES[2]!, 5.1, 2.3, 180, { until: LAP }), transparent: true, roughness: 0.9, depthWrite: false }));
  road.position.y = 0.004;
  road.receiveShadow = true;
  const demo = new THREE.Group();
  demo.scale.setScalar(K);
  root.add(demo);
  demo.add(road);
  const car = new Rover3D(c);
  demo.add(car.group);
  const auto = new Rover({ course: 2, mode: 1, gain: 1, floor: true, flip: false, front: false, box: null });
  c.kit.collider.addBox(YARD_X, (YARD_BACK + YARD_FRONT) / 2, YARD_W / 2, (YARD_FRONT - YARD_BACK) / 2);
  light(c, [YARD_X, 5.0, YARD_FRONT + 1.2], [YARD_X, 0.1, bz], { intensity: 120, angle: 0.72, shadow: true, hang: roofY(YARD_X) });
  TITLES.add(LINE.title, [YARD_X, 0.42, bz - 1.72], { yaw: 0, color: C_COLOR });
  photoStand(c, s, 0, { lx: -2.3, lz: YARD_BACK - s.pos[1] + 0.35, y: 1.6, width: 1.3 });

  const scene = new LineScene(c);
  c.kit.root.add(scene.group);
  const exp = new LineExp(scene);
  c.kit.station({ id: LINE.id, title: LINE.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.0, verb: LINE.verb, experience: exp, desc: LINE.desc });
  let frames = 0;
  let gone = false;
  let rms = 0;
  let n = 0;
  DEV.report['ctrl-line:yard'] = () => ({ 어긋남: auto.off, 평균어긋남: Math.sqrt(rms / Math.max(1, n)), 끝: auto.end, ...car.report() });
  // 여러 규칙을 화면 없이 끝까지 돌려 본 결과(검증용)
  DEV.report['ctrl-line:dry'] = () => {
    const base: Rules = { course: 1, mode: 1, gain: 1, floor: true, flip: false, front: false, box: null };
    const go = (r: Partial<Rules>): unknown => dry({ ...base, ...r });
    return {
      시간표A: go({ course: 0, mode: 0 }),
      시간표B: go({ mode: 0 }),
      약함: go({ gain: 0 }),
      알맞음: go({}),
      셈: go({ gain: 2 }),
      센서끔: go({ floor: false }),
      규칙거꾸로: go({ flip: true }),
      상자: go({ front: true, box: BOX_S }),
      앞센서끔: go({ box: BOX_S })
    };
  };
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warm(c, scene, () => !gone && !exp.isOpen());
      if (!exp.isOpen() && c.kit.camera.position.distanceTo(root.position) < 17) {
        const m = Math.max(1, Math.ceil(Math.min(dt, 0.05) / STEP));
        for (let i = 0; i < m; i++) auto.step(Math.min(dt, 0.05) / m);
        if (auto.end) auto.place();
        rms += auto.off * auto.off;
        n++;
        car.show(auto);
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
function warm(c: Ctx, scene: LineScene, alive: () => boolean): void {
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
      console.warn('[ctrl] warm', e);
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
      cam.position.set(ORIGIN.x, 4, ORIGIN.z + 4);
      cam.lookAt(ORIGIN.x, 0, ORIGIN.z);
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
      r.compile(scene.group, c.kit.camera, world);
    } finally {
      root.add(scene.group);
    }
  });
  // three.js 의 compileAsync 는 기다리는 사이에 관을 나가면 버려진 재질을 읽어 오류를 낸다 → 관이 살아 있을 때만 이어서 기다린다
  const poll = (): void => {
    if (!alive()) return;
    if (programsReady(r)) draw();
    else window.setTimeout(poll, 20);
  };
  window.setTimeout(poll, 20);
}

class LineExp implements Experience {
  private x: ExperienceCtx | null = null;
  private task = 0;
  private easy = true;
  private r = new Rover({ course: 0, mode: 1, gain: 1, floor: false, flip: false, front: false, box: null });
  private running = false;
  private solved = [false, false, false, false];
  private near = false;
  private tx = 0;
  private tz = 0;
  private res: ReturnType<typeof resultLine> | null = null;
  private host: HTMLElement | null = null;
  private tasks: ReturnType<typeof picks> | null = null;
  private goal: HTMLElement | null = null;
  private nextB: HTMLButtonElement | null = null;
  private takeB: HTMLButtonElement | null = null;
  private runB: HTMLButtonElement | null = null;
  private viewB: HTMLButtonElement | null = null;
  private plan: HTMLElement[] = [];
  private hud: HTMLElement | null = null;
  private dots: HTMLElement[] = [];
  private speeds: HTMLElement[] = [];
  private box: Element | null = null;
  private script = new Script();
  private sum = 0;
  private cnt = 0;
  constructor(private s: LineScene) {
    DEV.report[LINE.id] = () => ({ ...this.s.rover.report(), rules: { ...this.r.rules }, 과제: this.task, 끝: this.r.end, 어긋남: this.r.off, 평균어긋남: Math.sqrt(this.sum / Math.max(1, this.cnt)), 가장큰어긋남: this.r.widest, 넘어감: this.r.swings, 간곳: this.r.at / this.r.course.total, 상자까지: this.r.gap(), 바퀴: [this.r.vl / V, this.r.vr / V], solved: this.solved, result: this.res?.kind(), err: 0 });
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
    p.title(LINE.title, LINE.line);
    this.easy = true;
    this.near = false;
    p.choices(UI.levels, (i) => {
      this.easy = i === 0;
      this.restart();
    });
    p.text(X.levels, 'mk-exp-note');
    this.tasks = picks(p.body, 'task', X.tasks, 0, (i) => {
      this.script.stop();
      this.toTask(i);
    });
    for (const b of this.tasks.buttons) b.style.flex = '1 1 20%';
    this.goal = el('p', 'ctl-tip');
    this.host = el('div');
    p.body.append(this.goal, this.host);
    this.runB = btn(X.run, 'run', () => {
      this.script.stop();
      if (this.running) this.back();
      else this.run();
    }, 'mk-btn mk-btn-primary');
    this.nextB = btn(X.next, 'next', () => {
      this.script.stop();
      this.toTask(Math.min(3, this.task + 1));
    });
    this.takeB = btn(X.take, 'take', () => {
      this.script.stop();
      this.take();
    }, 'mk-btn mk-btn-primary');
    addRow(p.body, this.runB, this.takeB, this.nextB);
    this.res = resultLine(p.body);
    this.viewB = btn(X.close, 'view', () => {
      this.near = !this.near;
      this.view();
    });
    addRow(p.body, this.viewB);
    addRow(
      p.body,
      btn(UI.demo, 'demo', () => this.demo()),
      btn(UI.reset, 'reset', () => this.restart())
    );
    const n = el('p', 'mk-exp-note');
    n.append(noteEl('exp'), ' ', noteEl('simple'), ` ${X.size}`);
    p.body.appendChild(n);
    p.text(LINE.desc);
    infoInto(p, LINE, C_COLOR);
    // 위쪽 계기: 센서 불 넷 + 두 바퀴 빠르기
    const phone = window.innerWidth < 700;
    this.hud = el('div', 'ctl-hud');
    Object.assign(this.hud.style, { left: phone ? '50%' : 'max(330px, calc(50% - 190px))', top: phone ? '118px' : '12px', maxWidth: '94vw' });
    const H = X.hud;
    this.dots = [H.l, H.c, H.r, H.f].map((t) => {
      const d = el('div');
      const i = el('i');
      d.append(i, document.createTextNode(t));
      this.hud!.appendChild(d);
      return i;
    });
    this.hud.appendChild(el('hr'));
    this.speeds = [H.wl, H.wr].map((t) => {
      const d = el('div');
      const b = el('b');
      d.append(document.createTextNode(t), b);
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
    this.host = this.goal = this.hud = null;
    this.tasks = null;
    this.nextB = this.takeB = this.runB = this.viewB = null;
    this.dots = [];
    this.speeds = [];
    this.plan = [];
    this.running = false;
  }

  private restart(): void {
    this.script.stop();
    this.solved = [false, false, false, false];
    this.tasks?.buttons.forEach((b) => b.classList.remove('good'));
    this.toTask(0);
  }
  private toTask(i: number): void {
    this.task = i;
    // 처음 고른 것은 정답이 아니다
    const n = !this.easy;
    const base: Rules = { course: i ? 1 : 0, mode: 1, gain: 1, floor: true, flip: false, front: false, box: null };
    const first: Partial<Rules>[] = [{ floor: false }, { mode: 0 }, { gain: 0, flip: n }, { box: BOX_S, gain: n ? 2 : 1 }];
    this.r.rules = { ...base, ...first[i]! };
    this.tasks?.set(i);
    if (this.goal) this.goal.textContent = X.goal[i]!;
    this.s.course(this.r.rules.course);
    this.controls();
    this.back();
    this.near = false;
    this.view();
  }
  /** 처음 자리로 되돌리고 결과 글을 지운다 */
  private back(): void {
    this.running = false;
    if (this.task === 3) this.r.rules.box = BOX_S;
    this.r.place();
    this.r.vl = this.r.vr = 0;
    this.sum = this.cnt = 0;
    this.s.clear();
    this.s.box(this.r.rules.box !== null);
    this.s.show(this.r, true);
    this.res?.set('', '');
    this.buttons();
    this.meters();
    if (this.near) this.view();
  }
  private buttons(): void {
    if (this.runB) this.runB.textContent = this.running ? X.stop : X.run;
    if (this.takeB) this.takeB.style.display = this.r.end === 'wait' && this.r.rules.box !== null ? '' : 'none';
    if (this.nextB) this.nextB.style.display = this.solved[this.task] && !this.running && this.task < 3 ? '' : 'none';
  }
  /** 과제에 맞는 고르기 칸 */
  private controls(): void {
    const h = this.host;
    if (!h) return;
    h.textContent = '';
    this.plan = [];
    const R = this.r.rules;
    const pick = (head: string, key: string, items: string[], now: number, right: number, set: (i: number) => void): void => {
      h.appendChild(el('p', 'ctl-sec', head));
      const q = picks(h, key, items, now, (i) => {
        this.script.stop();
        set(i);
        this.controls();
        this.back();
      });
      if (this.easy && now !== right) q.buttons[right]?.classList.add('ctl-blink');
    };
    if (this.task < 2) {
      pick(X.mode, 'mode', X.modes, R.mode, this.task, (i) => (R.mode = i as 0 | 1));
      h.appendChild(el('p', 'mk-exp-note', X.modeSub[R.mode]!));
    }
    if (R.mode === 0) {
      h.appendChild(el('p', 'ctl-sec', X.plan));
      const row = el('div', 'ctl-plan');
      this.plan = PLAN.map((q) => {
        const s = el('span', '', fill(X.planItem, { 일: X.acts[q.act]!, 수: q.t.toFixed(1) }));
        row.appendChild(s);
        return s;
      });
      h.appendChild(row);
      return;
    }
    if (this.task >= 2 && (this.task === 2 || !this.easy)) {
      pick(X.gain, 'gain', X.gains, R.gain, 1, (i) => (R.gain = i as 0 | 1 | 2));
      h.appendChild(el('p', 'mk-exp-note', X.gainSub));
    }
    if (this.task === 2) pick(X.rule, 'rule', X.rules, R.flip ? 1 : 0, 0, (i) => (R.flip = i === 1));
    pick(X.floor, 'floor', X.onoff, R.floor ? 0 : 1, this.task === 0 ? (R.floor ? 0 : 1) : 0, (i) => (R.floor = i === 0));
    if (this.task === 3) pick(X.front, 'front', X.onoff, R.front ? 0 : 1, 0, (i) => (R.front = i === 0));
  }
  private view(): void {
    const x = this.x;
    if (!x) return;
    if (this.viewB) this.viewB.textContent = this.near ? X.whole : X.close;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const tall = asp < 0.7;
    if (this.near) {
      this.tx = this.r.x + 0.15;
      this.tz = -this.r.y;
      const d = tall ? 2.0 : 1.55;
      x.focus({ pos: [ORIGIN.x + this.tx - 0.35 * d, 0.72 * d, ORIGIN.z + this.tz + 0.72 * d], target: [ORIGIN.x + this.tx, 0.05, ORIGIN.z + this.tz] }, 0.9);
    } else {
      // 출발 자리의 차까지 화면에 다 들어오게 조금 왼쪽을 본다
      const d = tall ? 8.8 : asp < 1.3 ? 6.4 : 5.5;
      const cx = ORIGIN.x - 0.12;
      x.focus({ pos: [cx, d * 0.78, ORIGIN.z + d * 0.62], target: [cx, 0, ORIGIN.z] }, 0.8);
    }
    x.setOrbitLimits(0.7, 9);
  }
  private run(): void {
    this.back();
    this.running = true;
    this.buttons();
  }
  private take(): void {
    if (this.r.end !== 'wait') return;
    this.r.rules.box = null;
    this.r.end = '';
    this.s.box(false);
    this.res?.set('', '');
    this.buttons();
  }
  private meters(): void {
    const r = this.r;
    const on = [...r.see, r.seeFront];
    this.dots.forEach((d, i) => {
      const live = i < 3 ? r.rules.floor : r.rules.front;
      d.className = !live ? 'off' : on[i] ? 'on' : '';
    });
    [r.vl, r.vr].forEach((v, i) => this.speeds[i] && (this.speeds[i]!.textContent = fill(X.pct, { 수: String(Math.round((v / V) * 100)).replace('-0', '0').replace('-', '−') })));
    const k = this.running && r.rules.mode === 0 ? r.slot() : -1;
    this.plan.forEach((s, i) => s.classList.toggle('on', i === k));
  }
  private judge(): void {
    const e = this.r.end;
    this.running = false;
    if (e === 'done') {
      if (this.task === 0 && this.r.rules.mode === 1) {
        this.res?.set('info', X.notPlan);
        this.buttons();
        return;
      }
      this.solved[this.task] = true;
      this.tasks?.buttons[this.task]?.classList.add('good');
      this.res?.set('ok', [X.okTask[this.task]!, this.solved.every(Boolean) ? X.allDone : ''].filter(Boolean).join(' '));
    } else this.res?.set('bad', X.fail[e as keyof typeof X.fail]);
    this.buttons();
  }
  private demo(): void {
    this.restart();
    const at: [number, () => void][] = [];
    let t = 0.6;
    const go = (set: Partial<Rules>, dur: number, task?: number): void => {
      if (task !== undefined) {
        at.push([t, () => this.toTask(task)]);
        t += 1;
      }
      at.push(
        [
          t,
          () => {
            Object.assign(this.r.rules, set);
            this.controls();
            this.back();
          }
        ],
        [t + 0.8, () => this.run()]
      );
      t += 0.8 + dur;
    };
    go({ mode: 0 }, 14.5);
    go({ mode: 0 }, 7.5, 1);
    go({ mode: 1 }, 18.5);
    go({ gain: 0, flip: false }, 10.5, 2);
    go({ gain: 2, flip: false }, 9.5);
    go({ gain: 1, flip: false }, 18.5);
    go({ gain: 1, front: true }, 16.5, 3);
    at.push([t, () => this.take()]);
    this.script.start(at);
  }
  update(): void {
    // 움직임은 update2 에서(관의 update 와 같은 걸음으로 한 번만)
  }
  update2(dt0: number): void {
    if (!this.x) return;
    const total = Math.min(dt0, 0.05) * DEV.fast;
    const n = Math.max(1, Math.ceil(total / STEP));
    for (let i = 0; i < n; i++) this.stepBy(total / n);
    if (!this.x) return;
    this.meters();
    // 가까이 보기: 차가 멀어지면 시선을 옮긴다
    if (this.near && this.running && Math.hypot(this.r.x + 0.15 - this.tx, -this.r.y - this.tz) > 0.42) this.view();
    const h = this.hud;
    const b = this.box?.getBoundingClientRect();
    if (h && b && window.innerWidth < 700) h.style.top = b.top < window.innerHeight * 0.3 ? '118px' : `${Math.max(100, b.top - h.offsetHeight - 8)}px`;
  }
  private stepBy(dt: number): void {
    this.script.update(dt);
    if (!this.x || !this.running) return;
    const before = this.r.end;
    this.r.step(dt);
    this.sum += this.r.off * this.r.off;
    this.cnt++;
    this.s.show(this.r, false);
    const e = this.r.end;
    if (e === before) return;
    if (e === 'wait') {
      this.res?.set('info', X.wait);
      this.buttons();
    } else if (e) this.judge();
  }
}
