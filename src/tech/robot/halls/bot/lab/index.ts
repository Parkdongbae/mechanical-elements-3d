// ★ bot-arm-lab 「로봇 팔 관절로 상자 옮기기」 — 둘째 구역 북쪽 팔 마당(스스로 상자를 옮기는 팔) + 전용 장면 체험.
// 차례: 상자 A 잡기 → B 에 놓기 → (고르기) 다른 자세 보기 → 상자 C 로 뻗기 → 닿지 않을 때 어떻게 할까(맞는 답 둘).
// 손잡이(슬라이더)는 목표 각도이고, 관절은 목표와 지금의 차이가 없어질 때까지 따라간다. 조작 칸은 들어올 때 한 번만 짓고 글과 상태만 바꾼다.
// 셈은 sim.ts, 장면은 scene.ts, 글은 data.ts 의 X_LAB.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { FONT } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import { compileThen } from '../../../../shared/compileThen';
import { type Ctx, type Part, ensureCss, el, btn, resultLine, infoInto, light, smooth, lerp, B_COLOR } from '../common';
import { LAB, UI, X_LAB as X, fill } from '../data';
import { Asker, DEV, Script, TITLES, addRow, bar, setText, show, type Bar } from '../kit';
import { ROOM_H, YARD_BACK, YARD_FRONT, YARD_W, YARD_X, type Slot } from '../zone';
import { BT, LONG, LabScene, ORIGIN, S, benchGeo, boxGeo } from './scene';
import { A_POS, ArmSim, B_POS, C_POS, HEAVY, KH, L1, L2, LIMIT, PLACE, REACH, SH, START, TOUCH, boxTilt, dry, planOf, solve, tipOf, type Hit, type Pose } from './sim';
import { Arm3D } from '../arm';

const RAD = Math.PI / 180;
const SPEED = [60, 45, 60];
const CW = 300;
const CH = 150;

export function buildArmLab(c: Ctx, s: Slot): Part {
  // ── 관 안 마당: 작업대 위에서 상자를 두 자리 사이로 옮기는 팔 ──
  const bz = (YARD_BACK + YARD_FRONT) / 2 + 0.2;
  const root = new THREE.Group();
  root.name = 'bot:yard';
  root.position.set(YARD_X, 0, bz);
  root.scale.setScalar(1.25);
  c.kit.root.add(root);
  const bench = new THREE.Mesh(benchGeo(-1.1, 1.1, -0.5, 0.85), c.M.vc);
  bench.receiveShadow = true;
  root.add(bench);
  const arm = new Arm3D(c, { H: SH * S, L1: L1 * S, L2: L2 * S, u: 1.6, tool: 'grip', shadow: true });
  arm.group.position.set(0, BT, -0.1);
  root.add(arm.group);
  const crate = new THREE.Mesh(boxGeo(0x5d92c9), c.M.vc);
  crate.castShadow = true;
  root.add(crate);
  c.kit.collider.addBox(YARD_X, (YARD_BACK + YARD_FRONT) / 2, YARD_W / 2, (YARD_FRONT - YARD_BACK) / 2);
  light(c, [YARD_X, 5.0, YARD_FRONT + 1.6], [YARD_X, 1.2, bz], { intensity: 130, angle: 0.62, shadow: true, hang: ROOM_H });
  TITLES.add(LAB.title, [YARD_X, 0.78, YARD_FRONT - 0.55], { yaw: 0, color: B_COLOR });
  // 자리 넷을 되풀이: [평면 각, 거리, 높이, 집게]
  const P0 = solve(36 * Math.cos(0.2), 36 * Math.sin(0.2), KH);
  const P1 = solve(36 * Math.cos(0.2), 36 * Math.sin(0.2), KH + 14);
  const P2 = solve(-34 * Math.cos(0.35), 34 * Math.sin(0.35), KH + 14);
  const P3 = solve(-34 * Math.cos(0.35), 34 * Math.sin(0.35), KH);
  const seq: [Pose, number, number][] = [[P1, 1, 1.2], [P0, 1, 1.0], [P0, 0, 0.5], [P1, 0, 1.0], [P2, 0, 3.0], [P3, 0, 1.0], [P3, 1, 0.5], [P2, 1, 1.0], [P2, 1, 1.0], [P3, 1, 1.0], [P3, 0, 0.5], [P2, 0, 1.0], [P1, 0, 3.0], [P0, 0, 1.0], [P0, 1, 0.5]];
  let k = 0;
  let q = 0;
  let from: Pose = P1;
  let g0 = 1;
  const demo = (dt: number): void => {
    const [to, grip, dur] = seq[k]!;
    q = Math.min(1, q + dt / dur);
    const m = smooth(0, 1, q);
    const p = from.map((v, i) => lerp(v, to[i]!, m)) as Pose;
    arm.pose(p[0] * RAD, p[1] * RAD, p[2] * RAD);
    arm.grip(lerp(g0, grip, m));
    // 상자: 집게를 닫은 뒤부터 다시 열기 전까지 손끝을 따라간다
    const hold = (k >= 3 && k <= 5) || (k >= 11 && k <= 13);
    const at = hold ? p : k < 3 || k > 13 ? P0 : P3;
    const [r, y] = tipOf(at);
    const [x, z] = planOf(at, r);
    crate.position.set(x * S, BT + Math.max(0, y - KH) * S, z * S - 0.1);
    crate.rotation.y = -at[0] * RAD;
    if (q >= 1) {
      from = to;
      g0 = grip;
      q = 0;
      k = (k + 1) % seq.length;
    }
  };
  demo(0);

  const scene = new LabScene(c);
  c.kit.root.add(scene.group);
  const exp = new LabExp(scene);
  c.kit.station({ id: LAB.id, title: LAB.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.0, verb: LAB.verb, experience: exp, desc: LAB.desc });
  let frames = 0;
  let gone = false;
  DEV.report['bot-arm-lab:yard'] = () => arm.report();
  DEV.report['bot-arm-lab:dry'] = dry;
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warm(c, scene, () => !gone && !exp.isOpen());
      if (!exp.isOpen() && c.kit.camera.position.distanceTo(root.position) < 17) demo(Math.min(dt, 0.05));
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
function warm(c: Ctx, scene: LabScene, alive: () => boolean): void {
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
      console.warn('[bot] warm', e);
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
      cam.position.set(ORIGIN.x, 3, ORIGIN.z + 4);
      cam.lookAt(ORIGIN.x, BT, ORIGIN.z);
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

/** 0 상자 A 잡기 · 1 B 에 놓기 · 2 옮긴 뒤 · 3 C 로 뻗는 중 · 4 답 고르기 */
type Step = 0 | 1 | 2 | 3 | 4;
interface Move {
  to: Pose;
  dur: number;
  grip?: number;
  then?: () => void;
}

class LabExp implements Experience {
  private x: ExperienceCtx | null = null;
  private sim = new ArmSim();
  private easy = true;
  private step: Step = 0;
  private near = false;
  private told = '';
  /** 정해 둔 길로 움직이는 중(다른 자세 보기·뻗기·답 보기) */
  private moves: Move[] = [];
  private mFrom: Pose = [...START];
  private mk = 0;
  /** 잡으려고 손끝을 손잡이 가운데로 맞추는 중 */
  private grabbing = false;
  private up = true;
  private shift = 0;
  private shiftTo = 0;
  private got = new Set<number>();
  private bad = -1;
  private script = new Script();
  private res: ReturnType<typeof resultLine> | null = null;
  private goal: HTMLElement | null = null;
  private sliders: { input: HTMLInputElement; set(v: number): void }[] = [];
  private work: HTMLElement | null = null;
  private gripB: HTMLButtonElement | null = null;
  private poseB: HTMLButtonElement | null = null;
  private toCB: HTMLButtonElement | null = null;
  private viewB: HTMLButtonElement | null = null;
  private after: HTMLElement | null = null;
  private asker: Asker | null = null;
  private loadBar: Bar | null = null;
  private gapEl: HTMLElement | null = null;
  private cv: CanvasRenderingContext2D | null = null;
  private drawn = '';

  constructor(private s: LabScene) {
    DEV.report[LAB.id] = () => ({ ...(this.s.useLong ? this.s.long : this.s.arm).report(), step: this.step, 자세: this.sim.cur, 목표: this.sim.to, 잡음: this.sim.held, 틈: this.sim.gap(), B까지: this.sim.toB(), 상자높이: this.sim.boxY, 힘: this.sim.load(), 움직임: this.busy, 답: [...this.got], result: this.res?.kind(), 이동: this.shift });
  }
  isOpen(): boolean {
    return !!this.x;
  }
  private get busy(): boolean {
    return this.sim.moving || this.moves.length > 0 || this.grabbing || Math.abs(this.shift - this.shiftTo) > 0.05;
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    // 빈 점 조명(holdLamp)은 켜지 않는다 — isolate 가 방의 조명을 모두 숨긴다
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(LAB.title, LAB.line);
    this.easy = true;
    this.near = false;
    p.choices(UI.levels, (i) => {
      this.easy = i === 0;
      this.restart();
    });
    p.text(X.levels, 'mk-exp-note');
    this.goal = el('p', 'rbt-tip');
    this.work = el('div');
    p.body.append(this.goal, this.work);
    const names = ['waist', 'shoulder', 'elbow'] as const;
    this.sliders = names.map((n, i) => {
      const q = p.slider({ label: X[n], min: LIMIT[i]![0], max: LIMIT[i]![1], value: START[i]!, ends: X.ends[n], format: (v) => fill(X.deg, { 수: v }).replace('-', '−'), onInput: (v) => this.aim(i, v) });
      q.input.dataset.k = `joint${i}`;
      this.work!.appendChild(q.el);
      return q;
    });
    this.gripB = btn(X.close, 'grip', () => this.act(() => this.toggle()), 'mk-btn mk-btn-primary');
    addRow(this.work, this.gripB);
    this.after = el('div');
    p.body.appendChild(this.after);
    this.poseB = btn(X.pose, 'pose', () => this.later(() => this.other()));
    this.toCB = btn(X.toC, 'toC', () => this.later(() => this.reachC()), 'mk-btn mk-btn-primary');
    addRow(this.after, this.poseB, this.toCB);
    this.asker = new Asker(p.body, 4, (i) => this.later(() => this.answer(i)));
    this.res = resultLine(p.body);
    this.loadBar = bar(p.body, X.load, [HEAVY / REACH, 1], 'rgba(220,70,50,.4)');
    this.gapEl = el('p', 'rbt-count');
    p.body.appendChild(this.gapEl);
    const cv = el('canvas', 'rbt-cv');
    cv.width = CW * 2;
    cv.height = CH * 2;
    p.body.appendChild(cv);
    this.cv = cv.getContext('2d')!;
    this.viewB = btn(X.view, 'view', () => {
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
    p.text(LAB.desc);
    infoInto(p, LAB, B_COLOR);
    this.restart();
    this.view();
  }

  exit(): void {
    if (!this.x) return;
    this.script.stop();
    this.s.group.visible = false;
    this.x = null;
    this.res = null;
    this.goal = this.work = this.after = this.gapEl = null;
    this.gripB = this.poseB = this.toCB = this.viewB = null;
    this.asker = null;
    this.loadBar = null;
    this.cv = null;
    this.sliders = [];
    this.moves = [];
  }

  /** 사람의 조작: 시범 중이면 처음 상태로 되돌린 뒤 한다 */
  private act(f: () => void): void {
    if (this.script.on) this.restart();
    f();
  }
  /** 상자를 옮긴 뒤에만 보이는 단추: 시범 중이면 시범만 멈추고 지금 자리에서 이어 한다. 팔이 움직이는 중이면 기다리라고 알린다 */
  private later(f: () => void): void {
    this.script.stop();
    if (this.busy) this.res?.set('info', X.busy);
    else f();
  }
  private restart(): void {
    this.script.stop();
    this.sim.place();
    this.moves = [];
    this.grabbing = false;
    this.up = true;
    this.shift = this.shiftTo = 0;
    this.s.useLong = false;
    this.got.clear();
    this.bad = -1;
    this.told = '';
    this.toStep(0);
    this.res?.set('', '');
    this.syncSliders();
  }
  private syncSliders(): void {
    this.sliders.forEach((q, i) => q.set(Math.round(this.sim.to[i]!)));
  }
  private toStep(i: Step): void {
    this.step = i;
    setText(this.goal, X.goal[i]!);
    show(this.goal, i !== 4);
    show(this.work, i < 2);
    show(this.after, i === 2);
    const q = this.ask();
    this.asker?.show(i === 4 ? q : null, [...this.got], this.bad);
    setText(this.gripB, i === 1 ? X.openB : X.close);
  }
  private ask() {
    // 화면 차례: 굽히기 · 로봇 옮기기 · 벌리기 · 긴 팔 (맞는 답이 앞에 몰리지 않게)
    const o = ORDER;
    return { q: X.goal[4]!, a: o.map((i) => X.answers[i]!), ok: [1, 3], why: o.map((i) => X.ansWhy[i]!) };
  }
  private aim(i: number, v: number): void {
    this.act(() => {
      if (this.step > 1 || this.grabbing) {
        this.syncSliders();
        return;
      }
      this.sim.aim(i, v);
      this.sliders[i]!.set(v);
      if (this.res?.kind() !== 'ok') this.res?.set('', '');
      this.told = '';
    });
  }

  private toggle(): void {
    const s = this.sim;
    if (this.grabbing || this.step > 1) return;
    if (this.step === 0) {
      if (s.gap() > TOUCH) {
        this.res?.set('info', X.early);
        return;
      }
      this.grabbing = true;
      this.up = s.cur[2] <= 0;
      s.to = solve(...A_POS, KH, this.up);
      s.gripTo = 0;
      this.syncSliders();
      return;
    }
    if (s.moving) s.to = [...s.cur];
    if (s.boxY > 0.4) {
      this.res?.set('info', X.air);
      return;
    }
    if (s.toB() > PLACE) {
      const off = 90 - s.cur[0];
      this.res?.set('bad', Math.abs(off) > 25 ? X.notB : fill(X.nearB, { 글: this.gapText(false) }));
      this.syncSliders();
      return;
    }
    s.held = false;
    s.boxY = 0;
    s.gripTo = 1;
    this.syncSliders();
    this.toStep(2);
    this.res?.set('ok', X.ok);
  }
  /** 손끝에서 목표(상자 A 손잡이 또는 놓을 곳 B)까지 — 허리 각도 · 앞뒤 · 위아래로 나눠 */
  private gapText(height: boolean): string {
    const s = this.sim;
    const [tx, tz] = this.step === 0 ? A_POS : B_POS;
    const [r, y] = tipOf(s.cur);
    const w = Math.atan2(tz, tx) / RAD - s.cur[0];
    const dr = Math.hypot(tx, tz) - r;
    const dy = KH - y;
    const G = X.gapParts;
    const out: string[] = [];
    const near = this.step === 0 ? 1.2 : 2;
    if (Math.abs(w) * RAD * Math.max(10, Math.abs(r)) > near) out.push(fill(w > 0 ? G.right : G.left, { 수: Math.max(1, Math.round(Math.abs(w))) }));
    if (Math.abs(dr) > near) out.push(fill(dr > 0 ? G.near : G.far, { 수: Math.round(Math.abs(dr)) }));
    if (height && Math.abs(dy) > near) out.push(fill(dy > 0 ? G.up : G.down, { 수: Math.round(Math.abs(dy)) }));
    return out.join(', ') || G.ok;
  }

  // ── 옮긴 뒤 ──
  private run(list: Move[]): void {
    this.moves = list;
    this.mFrom = [...this.sim.cur];
    this.mk = 0;
  }
  private other(): void {
    if (this.busy || this.step !== 2) return;
    const now = this.sim.cur[2] <= 0;
    const [r] = tipOf(this.sim.cur);
    const [x, z] = planOf(this.sim.cur, r);
    this.res?.set('', '');
    this.run([
      { to: solve(x, z, KH + 13, now), dur: 1 },
      { to: solve(x, z, KH + 13, !now), dur: 1.8 },
      { to: solve(x, z, KH, !now), dur: 1.1, then: () => this.res?.set('ok', X.poseOk) }
    ]);
  }
  private reachC(): void {
    if (this.busy || this.step !== 2) return;
    this.toStep(3);
    this.res?.set('', '');
    const s = this.sim;
    const up = s.cur[2] <= 0;
    const [r] = tipOf(s.cur);
    const [x, z] = planOf(s.cur, r);
    this.run([
      { to: solve(x, z, KH + 14, up), dur: 0.9 },
      { to: solve(30, 0, KH + 14, up), dur: 1.6 },
      {
        to: solve(...C_POS, KH, up),
        dur: 1.4,
        then: () => {
          this.toStep(4);
          this.res?.set('info', X.short);
        }
      }
    ]);
  }
  private answer(k: number): void {
    if (this.busy || this.step !== 4) return;
    const i = ORDER[k]!;
    if (i > 1) {
      this.bad = k;
      this.toStep(4);
      this.res?.set('bad', X.ansWhy[i]!);
      return;
    }
    this.bad = -1;
    this.got.add(k);
    this.toStep(4);
    const s = this.sim;
    const up = s.cur[2] <= 0;
    this.res?.set('', '');
    this.s.useLong = i === 1;
    this.shiftTo = i === 0 ? 20 : 0;
    // 상자 위로 갔다가 손잡이로 내려간다
    const go = (y: number): Pose => (i === 0 ? solve(C_POS[0] - 20, 0, y, up) : solve(...C_POS, y, up, ...LONG));
    if (i === 1) {
      this.shift = 0;
      s.cur = go(KH + 18);
      s.to = [...s.cur];
    }
    this.run([
      { to: go(KH + 12), dur: 1.4 },
      { to: go(KH), dur: 1, then: () => this.res?.set('ok', [X.ansWhy[i]!, this.got.size === 2 ? X.allOk : X.other].join(' ')) }
    ]);
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    setText(this.viewB, this.near ? X.whole : X.view);
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const d = (asp < 0.7 ? 1.75 : asp < 1.3 ? 1.35 : 1.08) * (this.near ? 0.68 : 1);
    const cx = ORIGIN.x + (this.near ? 0.1 : -0.05);
    x.focus({ pos: [cx + 0.55 * d, BT + 0.42 + 1.15 * d, ORIGIN.z + 2.35 * d], target: [cx, BT + 0.28, ORIGIN.z + 0.05] }, 0.8);
    x.setOrbitLimits(0.8, 6);
  }

  private demo(): void {
    this.restart();
    const s = this.sim;
    const to = (p: Pose): void => {
      s.to = [...p];
      this.syncSliders();
    };
    const up = true;
    const list: [number, () => void][] = [
      [0.6, () => to(solve(...A_POS, KH + 10, up))],
      [3.6, () => to(solve(...A_POS, KH, up))],
      [5.6, () => this.toggle()],
      [7.2, () => to(solve(34, 0, KH + 10, up))],
      [9.2, () => to(solve(0.001, 34, KH + 10, up))],
      [12.2, () => to(solve(...B_POS, KH, up))],
      [14.2, () => this.toggle()],
      [17.5, () => this.other()],
      [25, () => this.reachC()],
      [32.5, () => this.answer(1)],
      [39, () => this.answer(3)]
    ];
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
    if (this.x) this.show();
  }
  private stepBy(dt: number): void {
    this.script.update(dt);
    const s = this.sim;
    const ds = this.shiftTo - this.shift;
    this.shift += Math.sign(ds) * Math.min(Math.abs(ds), dt * 12);
    if (this.moves.length) {
      const m = this.moves[0]!;
      this.mk = Math.min(1, this.mk + dt / m.dur);
      const k = smooth(0, 1, this.mk);
      s.cur = this.mFrom.map((v, i) => lerp(v, m.to[i]!, k)) as Pose;
      s.to = [...s.cur];
      if (this.mk >= 1) {
        this.moves.shift();
        this.mFrom = [...m.to];
        this.mk = 0;
        m.then?.();
      }
      return;
    }
    s.step(dt, this.grabbing);
    if (this.grabbing) {
      if (!s.moving) {
        this.grabbing = false;
        s.held = true;
        this.toStep(1);
        this.res?.set('info', X.held);
        this.told = 'held';
      }
      return;
    }
    if (s.stop) {
      const h = s.stop as Exclude<Hit, ''>;
      s.stop = '';
      this.syncSliders();
      this.res?.set(h === 'boxTable' ? 'info' : 'bad', X[h]);
      this.told = h;
    }
    if (this.step === 0 && s.gap() < TOUCH && this.told !== 'touch' && !this.script.on) {
      this.told = 'touch';
      this.res?.set('info', X.touch);
    }
    if (this.step === 1) {
      const far = Math.abs(tipOf(s.cur)[0]) > HEAVY;
      if (far && this.told !== 'heavy') {
        this.told = 'heavy';
        this.res?.set('info', X.heavy);
      } else if (!far && this.told === 'heavy') {
        // 팔을 접어 가벼워졌으면 지난 알림을 지운다
        this.told = '';
        this.res?.set('', '');
      }
    }
  }
  private show(): void {
    const s = this.sim;
    this.s.pose(s.cur, s.grip, this.shift);
    this.s.putA(s.box, s.boxY, s.held ? -s.cur[0] * RAD : this.s.boxA.rotation.y, s.held ? boxTilt(s.cur) * RAD : 0);
    if (this.step === 0 && !s.held) this.s.boxA.rotation.y = 0;
    this.s.path(this.easy && this.step < 2 && !this.grabbing ? s.cur : null, s.to, SPEED);
    this.s.labels();
    const r = Math.abs(tipOf(s.cur)[0]);
    const k = s.load();
    this.loadBar?.set(k, s.held ? X.loadText[r > HEAVY ? 2 : r < 15 ? 0 : 1]! : X.empty, r > HEAVY ? 'rgba(220,70,50,.85)' : 'rgba(224,138,60,.8)');
    show(this.gapEl, this.easy && this.step < 2);
    if (this.easy && this.step < 2) setText(this.gapEl, fill(this.step === 0 ? X.gap : X.gapB, { 글: this.gapText(true) }));
    this.sketch();
  }
  /** 옆에서 본 그림(왼쪽)과 위에서 본 그림(오른쪽) */
  private sketch(): void {
    const g = this.cv;
    if (!g) return;
    const s = this.sim;
    const key = [...s.cur, s.box[0], s.boxY, this.shift, this.s.useLong, this.step].join();
    if (key === this.drawn) return;
    this.drawn = key;
    const l1 = this.s.useLong ? LONG[0] : L1;
    const l2 = this.s.useLong ? LONG[1] : L2;
    const [r, y] = tipOf(s.cur, l1, l2);
    const ex = l1 * Math.cos(s.cur[1] * RAD);
    const ey = SH + l1 * Math.sin(s.cur[1] * RAD);
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.fillStyle = '#fbf7f0';
    g.fillRect(0, 0, CW, CH);
    g.fillStyle = '#5a4a3a';
    g.font = `800 11px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(X.side, 6, 4);
    g.fillText(X.top, CW / 2 + 6, 4);
    g.strokeStyle = '#d8ccbc';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(CW / 2, 0);
    g.lineTo(CW / 2, CH);
    g.stroke();
    const line = (pts: [number, number][], w: number, col: string): void => {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
      g.stroke();
    };
    const dot = (p: [number, number], rr: number, col: string): void => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(p[0], p[1], rr, 0, 7);
      g.fill();
    };
    // 옆: 팔이 있는 면에서 본 것
    const K = 1.25;
    g.save();
    g.beginPath();
    g.rect(0, 18, CW / 2, CH - 18);
    g.clip();
    const P = (a: number, b: number): [number, number] => [50 + a * K, CH - 14 - b * K];
    line([[0, CH - 13], [CW / 2, CH - 13]], 2, '#b8a894');
    line([P(0, 0), P(0, SH)], 7, '#8a94a0');
    line([P(0, SH), P(ex, ey), P(r, y)], 5, '#e8843c');
    for (const p of [P(0, SH), P(ex, ey)]) dot(p, 4, '#3d4a5c');
    dot(P(r, y), 3.4, '#c8432e');
    // 상자는 팔이 그쪽을 향할 때만 이 면에 보인다
    const boxAt = (p: readonly [number, number], h: number, col: string, tilt = 0): void => {
      const w = Math.atan2(p[1], p[0]) - s.cur[0] * RAD;
      if (Math.abs(Math.sin(w)) * Math.hypot(...p) > 6) return;
      const q = Math.hypot(...p) * Math.cos(w);
      g.save();
      g.translate(...P(q, h + KH));
      g.rotate(-tilt);
      g.fillStyle = col;
      g.fillRect(-3 * K, (KH - 6) * K, 6 * K, 6 * K);
      line([[0, (KH - 6) * K], [0, 0]], 1.5, '#5a4a3a');
      dot([0, 0], 2, '#c8432e');
      g.restore();
    };
    boxAt([s.box[0] - this.shift, s.box[1]], s.boxY, '#5d92c9', s.held ? boxTilt(s.cur) * RAD : 0);
    boxAt([C_POS[0] - this.shift, C_POS[1]], 0, '#e3b23c');
    g.restore();
    // 위: 앞이 위쪽
    g.save();
    g.beginPath();
    g.rect(CW / 2, 18, CW / 2, CH - 18);
    g.clip();
    const Q = (a: number, b: number): [number, number] => [CW * 0.75 + b * 1.25, CH - 40 - a * 1.25];
    const o: [number, number] = [this.shift, 0];
    // 작업대 높이의 상자 손잡이에 닿을 수 있는 자리(어깨보다 25 cm 아래)
    const reach = Math.sqrt((l1 + l2) ** 2 - (SH - KH) ** 2);
    g.fillStyle = 'rgba(232,132,60,.16)';
    g.beginPath();
    g.arc(...Q(...o), reach * 1.25, 0, 7);
    g.fill();
    const mark = (p: readonly [number, number], col: string): void => {
      const [mx, my] = Q(p[0], p[1]);
      g.fillStyle = col;
      g.fillRect(mx - 4, my - 4, 8, 8);
    };
    g.strokeStyle = '#4fa860';
    g.lineWidth = 2;
    const [mx, my] = Q(...B_POS);
    g.strokeRect(mx - 6, my - 6, 12, 12);
    mark(s.box, '#5d92c9');
    mark(C_POS, '#e3b23c');
    const [tx, tz] = planOf(s.cur, r);
    const [qx, qz] = planOf(s.cur, ex);
    line([Q(...o), Q(o[0] + qx, qz), Q(o[0] + tx, tz)], 5, '#e8843c');
    dot(Q(...o), 6, '#3d4a5c');
    dot(Q(o[0] + qx, qz), 3.4, '#3d4a5c');
    dot(Q(o[0] + tx, tz), 3.2, '#c8432e');
    g.restore();
  }
}
/** 답 단추 차례 → X.answers 번호 */
const ORDER = [2, 0, 3, 1];
