// ★ auto-lab 「캠과 링크로 오토마타 움직이기」 — 넷째 구역 북쪽의 작업대 마당(겉모습) + 전용 장면 체험.
// 과제 넷: 1 천천히 들다 뚝(달팽이 캠·방향) · 2 두 번 끄덕(기어 24 → 12) · 3 빙글 돌며 끄덕(베벨 기어) · 4 날개 크게(4절 링크, 주동절 길이). 쉬움은 처음 고를 칸이 빛난다.
// 셈은 sim.ts, 장면은 scene.ts, 글은 data.ts 의 X_LAB. 「돌리기」는 손잡이 한 바퀴이고, 걸리면 그 자리에서 멈춘다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { FONT } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, ensureCss, el, btn, resultLine, infoInto, light, smooth, D_COLOR } from '../common';
import { LAB, UI, X_LAB as X, fill } from '../data';
import { DEV, Script, TITLES, addRow, picks } from '../kit';
import { TAU } from '../mech';
import { vaultY } from '../room';
import { YARD_BACK, YARD_FRONT, YARD_W, YARD_X, type Slot } from '../zone';
import { BT, CamBox, LabScene, ORIGIN, WingBoard, deskGeo } from './scene';
import { BARS, HINT, camTurn, solve, swing, type Setup } from './sim';
import { compileThen } from '../../../../shared/compileThen';

/** 손잡이 한 바퀴에 걸리는 시간(초) */
const TURN = 6;
const GW = 300;
const GH = 110;

export function buildLabYard(c: Ctx, s: Slot): Part {
  // ── 관 안 작업대(움직이는 진열) ──
  const bz = -9.7;
  const root = new THREE.Group();
  root.name = 'auto:yard';
  root.position.set(YARD_X, 0, bz);
  c.kit.root.add(root);
  root.add(new THREE.Mesh(deskGeo(3.4), c.M.vc));
  const demo = new CamBox(c);
  demo.group.position.set(-0.85, BT, 0);
  demo.group.scale.setScalar(1.25);
  const wing = new WingBoard(c);
  wing.group.position.set(0.85, BT, 0);
  wing.group.scale.setScalar(1.25);
  root.add(demo.group, wing.group);
  // 관 안에서는 큰 덩어리(인형·상자·날개)만 그림자를 드리운다(그리기 호출을 아낌)
  for (const q of [demo.group, wing.group])
    q.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.computeBoundingSphere();
      m.castShadow = m.geometry.boundingSphere!.radius > 0.17;
    });
  demo.apply({ task: 2, cam: 2, gear: 2, guide: 0, dir: 0, bar: 1 });
  c.kit.collider.addBox(YARD_X, (YARD_BACK + YARD_FRONT) / 2, YARD_W / 2, (YARD_FRONT - YARD_BACK) / 2);
  light(c, [YARD_X, 5.0, YARD_FRONT + 1.4], [YARD_X, 1.2, bz], { intensity: 95, angle: 0.5, shadow: true, hang: vaultY(YARD_FRONT + 1.4) });
  TITLES.add(LAB.title, [YARD_X, 2.42, bz + 0.05], { yaw: 0, color: D_COLOR });

  const scene = new LabScene(c);
  c.kit.root.add(scene.group);
  const exp = new LabExp(scene);
  c.kit.station({ id: LAB.id, title: LAB.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.6, verb: LAB.verb, experience: exp, desc: LAB.desc });
  let frames = 0;
  let gone = false;
  DEV.report['auto-lab:yard'] = () => ({ 상자: demo.report(), 날개: wing.report() });
  return {
    update(dt, t) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warm(c, scene, () => !gone && !exp.isOpen());
      if (!exp.isOpen()) {
        demo.pose(-t * 0.9, 0);
        wing.pose(-t * 1.1);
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
 * 그때와 같은 조명 구성을 한순간 만들어 엮기만 시키고 되돌린다. 엮기가 끝나면 작은 그림판(후처리와 같은 꼴)에 한 번 그려 둔다.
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
      console.warn('[auto] warm', e);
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
      cam.position.set(ORIGIN.x, BT + 0.8, ORIGIN.z + 5);
      cam.lookAt(ORIGIN.x, BT + 0.3, ORIGIN.z);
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

class LabExp implements Experience {
  private x: ExperienceCtx | null = null;
  private set: Setup = { task: 0, cam: 0, gear: 0, guide: 0, dir: 0, bar: 0 };
  private easy = true;
  private solved = [false, false, false, false];
  private res: ReturnType<typeof resultLine> | null = null;
  private host: HTMLElement | null = null;
  private tasks: ReturnType<typeof picks> | null = null;
  private goal: HTMLElement | null = null;
  private nextB: HTMLButtonElement | null = null;
  private graph: HTMLCanvasElement | null = null;
  private graphT: HTMLElement | null = null;
  private hud: HTMLElement | null = null;
  private names: Text[] = [];
  private cells: HTMLElement[] = [];
  private box: Element | null = null;
  /** 손잡이가 돈 각도(크기) · 멈출 자리 · 걸림 여부 */
  private hand = 0;
  private running = false;
  private stop = TAU;
  private stuck = false;
  private jolt = 0;
  private lo = 0;
  private hi = 0;
  private trace: [number, number][] = [];
  private script = new Script();
  constructor(private s: LabScene) {
    DEV.report[LAB.id] = () => ({ ...this.s.report(), set: { ...this.set }, solve: solve(this.set), 손잡이바퀴: this.hand / TAU, 걸림: this.stuck, solved: this.solved, result: this.res?.kind() });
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
    p.title(LAB.title, LAB.line);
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
    this.goal = el('p', 'at-tip');
    p.body.appendChild(this.goal);
    this.host = el('div');
    p.body.appendChild(this.host);
    this.nextB = btn(X.next, 'next', () => {
      this.script.stop();
      this.toTask(Math.min(3, this.set.task + 1));
    });
    addRow(
      p.body,
      btn(X.run, 'run', () => {
        this.script.stop();
        this.run();
      }, 'mk-btn mk-btn-primary'),
      this.nextB
    );
    this.res = resultLine(p.body);
    this.graphT = el('p', 'mk-exp-note');
    this.graph = el('canvas', 'at-goal');
    this.graph.width = GW * 2;
    this.graph.height = GH * 2;
    Object.assign(this.graph.style, { width: '100%', maxWidth: `${GW}px` });
    this.graph.setAttribute('role', 'img');
    p.body.append(this.graphT, this.graph);
    addRow(
      p.body,
      btn(UI.demo, 'demo', () => this.demo()),
      btn(UI.reset, 'reset', () => this.restart())
    );
    const n = el('p', 'mk-exp-note');
    n.append(noteEl('exp'), ' ', noteEl('simple'), ` ${X.size}`);
    p.body.appendChild(n);
    p.text(LAB.desc);
    const more = el('p', 'tm-six-also');
    more.append(el('b', '', X.moreHead), el('span', '', X.more));
    p.body.appendChild(more);
    infoInto(p, LAB, D_COLOR);
    // 위쪽 계기
    const phone = window.innerWidth < 700;
    this.hud = el('div', 'at-hud');
    Object.assign(this.hud.style, { left: phone ? '50%' : 'max(290px, calc(50% - 190px))', top: phone ? '118px' : '12px', maxWidth: '94vw' });
    this.names = [];
    this.cells = [0, 1, 2, 3].map(() => {
      const d = el('div');
      const t = document.createTextNode('');
      const b = el('b');
      d.append(t, b);
      this.names.push(t);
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
    this.host = this.goal = this.hud = this.graphT = null;
    this.graph = null;
    this.tasks = null;
    this.nextB = null;
    this.cells = [];
    this.names = [];
    this.running = false;
  }

  private restart(): void {
    this.script.stop();
    this.solved = [false, false, false, false];
    this.tasks?.buttons.forEach((b) => b.classList.remove('good'));
    this.toTask(0);
  }
  private toTask(i: number): void {
    // 처음 고른 것은 정답이 아니다. 보통은 안내 구멍도 스스로 끼운다
    this.set = { task: i, cam: i === 1 ? 1 : 0, gear: 0, guide: this.easy ? 0 : 1, dir: 0, bar: 0 };
    this.tasks?.set(i);
    this.controls();
    this.changed();
    this.view();
  }
  /** 과제에 맞는 고르기 칸 */
  private controls(): void {
    const h = this.host;
    if (!h) return;
    h.textContent = '';
    const s = this.set;
    if (this.goal) this.goal.textContent = X.goal[s.task]!;
    const hint = HINT[s.task]!;
    const pick = (head: string, key: 'cam' | 'gear' | 'guide' | 'dir' | 'bar', items: string[]): void => {
      h.appendChild(el('p', 'at-sec', head));
      const q = picks(h, key, items, s[key], (i) => {
        this.script.stop();
        s[key] = i;
        if (key === 'cam') this.controls();
        this.changed();
      });
      if (this.easy && hint[key] !== undefined && hint[key] !== s[key]) q.buttons[hint[key]!]?.classList.add('at-blink');
    };
    if (s.task === 3) {
      pick(X.bar, 'bar', X.bars);
      h.appendChild(el('p', 'mk-exp-note', X.barSays));
    } else {
      pick(X.cam, 'cam', X.cams);
      h.appendChild(el('p', 'mk-exp-note', X.camSize[s.cam]!));
      pick(X.gear, 'gear', X.gears);
      pick(X.guide, 'guide', X.guides);
    }
    pick(X.dir, 'dir', X.dirs);
  }
  private changed(): void {
    this.s.apply(this.set);
    this.halt();
    this.res?.set('', '');
    if (this.nextB) this.nextB.style.display = 'none';
    const link = this.set.task === 3;
    [X.hud, X.hudLink].forEach((q, k) => {
      if ((k === 1) === link) [q.hand, q.cam, q.lift, q.body].forEach((t, i) => this.names[i] && (this.names[i]!.data = t));
    });
    if (this.graphT) this.graphT.textContent = link ? X.graphWing : X.graph;
    this.sample();
    this.show();
    this.plot();
  }
  private view(): void {
    const x = this.x;
    if (!x) return;
    const link = this.set.task === 3;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const tall = asp < 0.7;
    const dist = (link ? 1.65 : 1.6) * (tall ? 1.35 : asp < 1.3 ? 1.2 : 1);
    const cy = BT + (link ? 0.44 : 0.42);
    // 좁은 화면은 틀이 이미 창 위쪽으로 옮겨 주므로 조금만 더 올린다(위쪽 단추에 가리지 않게)
    const ty = tall ? cy - dist * 0.03 : cy;
    x.focus({ pos: [ORIGIN.x + 0.3 * dist, ty + 0.26 * dist, ORIGIN.z + 0.92 * dist], target: [ORIGIN.x, ty, ORIGIN.z] }, 0.7);
    x.setOrbitLimits(0.7, 6);
  }
  private halt(): void {
    this.running = false;
    this.stuck = false;
    this.hand = 0;
    this.trace = [];
    this.lo = 1e9;
    this.hi = -1e9;
    this.jolt = 0;
  }
  private get sign(): number {
    return this.set.dir ? 1 : -1;
  }
  private run(): void {
    this.s.apply(this.set);
    this.halt();
    this.res?.set('', '');
    if (this.nextB) this.nextB.style.display = 'none';
    const j = this.set.task === 3 ? this.s.wing.jamAt(this.sign) : this.s.box.jamAt();
    this.stop = Math.min(TAU, j);
    this.stuck = j < TAU;
    this.running = true;
  }
  /** 지금 높이(또는 날개 각도)를 읽어 폭과 그래프에 */
  private sample(): void {
    const v = this.set.task === 3 ? (this.s.wing.psi * 180) / Math.PI : this.s.box.lift();
    this.lo = Math.min(this.lo, v);
    this.hi = Math.max(this.hi, v);
    this.trace.push([this.hand / TAU, v]);
  }
  private show(): void {
    const c = this.cells;
    if (c.length < 4) return;
    const s = this.set;
    const done = this.hand / TAU;
    const way = (k: number): string => (k < 0 ? X.cw : X.ccw);
    const n = (v: number): string => fill(X.turn, { 수: v.toFixed(1) });
    c[0]!.textContent = `${n(done)} · ${way(this.sign)}`;
    const k = s.task === 3 ? this.sign : camTurn(s);
    const jammed = this.stuck && this.hand >= this.stop - 1e-6;
    c[1]!.textContent = jammed ? X.stuck : `${n(done * Math.abs(k))} · ${way(k)}`;
    const span = this.hand > 0 ? Math.max(0, this.hi - this.lo) : 0;
    c[2]!.textContent = s.task === 3 ? fill(X.deg, { 수: Math.round(span) }) : String(Math.round(span));
    c[3]!.textContent = s.task === 3 ? (jammed ? X.stuck : X.swing) : s.gear === 2 ? X.spin : X.still;
  }
  /** 손잡이 한 바퀴 동안의 높이 그래프 */
  private plot(): void {
    const cv = this.graph;
    const g = cv?.getContext('2d');
    if (!cv || !g) return;
    const [w, h] = [cv.width, cv.height];
    const link = this.set.task === 3;
    const [y0, y1] = link ? [-110, 70] : [0, 22];
    const px = (t: number): number => 16 + t * (w - 32);
    const py = (v: number): number => h - 16 - ((v - y0) / (y1 - y0)) * (h - 32);
    g.fillStyle = '#10201e';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(207,240,234,.22)';
    g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      g.beginPath();
      g.moveTo(px(i / 4), 12);
      g.lineTo(px(i / 4), h - 12);
      g.stroke();
    }
    if (link && this.hand > 0) {
      g.fillStyle = 'rgba(242,194,48,.18)';
      g.fillRect(px(0), py(this.hi), px(1) - px(0), py(this.lo) - py(this.hi));
    }
    // 캠 과제: 오르내려야 할 높이(작은 캠은 선에 닿지 못하는 것이 보인다). 달팽이 캠은 굴림대가 계단 구석에 꼭 닿지 못해 19 쯤이라 18 로 긋는다
    if (!link) {
      const GOAL = 18;
      g.strokeStyle = g.fillStyle = '#7fe0b0';
      g.lineWidth = 3;
      g.setLineDash([12, 10]);
      g.beginPath();
      g.moveTo(px(0), py(GOAL));
      g.lineTo(px(1), py(GOAL));
      g.stroke();
      g.setLineDash([]);
      g.font = `700 24px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(fill(X.graphGoal, { 수: GOAL }), px(0) + 6, py(GOAL) + 6);
    }
    g.strokeStyle = '#f2c230';
    g.lineWidth = 6;
    g.lineJoin = 'round';
    g.beginPath();
    this.trace.forEach(([t, v], i) => g[i ? 'lineTo' : 'moveTo'](px(t), py(v)));
    g.stroke();
    const e = this.trace[this.trace.length - 1];
    if (e) {
      g.fillStyle = '#ff7a50';
      g.beginPath();
      g.arc(px(e[0]), py(e[1]), 9, 0, TAU);
      g.fill();
    }
  }
  private judge(): void {
    const r = solve(this.set);
    const i = this.set.task;
    if (!r.ok) {
      this.res?.set('bad', fill(X.fail[r.why as keyof typeof X.fail], { 수: Math.round(swing(BARS[this.set.bar]!).deg) }));
      return;
    }
    this.solved[i] = true;
    this.tasks?.buttons[i]?.classList.add('good');
    this.res?.set('ok', [X.okTask[i]!, X.ok, this.solved.every(Boolean) ? X.allDone : ''].filter(Boolean).join(' '));
    if (i < 3 && this.nextB) this.nextB.style.display = '';
  }
  private demo(): void {
    this.restart();
    const put = (s: Partial<Setup>) => (): void => {
      Object.assign(this.set, s);
      this.controls();
      this.changed();
    };
    const run = (): void => this.run();
    const task = (i: number) => (): void => this.toTask(i);
    const L = TURN + 3.4;
    const at: [number, () => void][] = [];
    let t = 0.6;
    const go = (s: Partial<Setup>, first?: number): void => {
      if (first !== undefined) {
        at.push([t, task(first)]);
        t += 1;
      }
      at.push([t, put(s)], [t + 1, run]);
      t += 1 + L;
    };
    go({ cam: 3, dir: 1, guide: 0 });
    go({ cam: 3, dir: 0, guide: 0 });
    go({ cam: 0, gear: 1, guide: 0 }, 1);
    go({ cam: 0, gear: 2, guide: 0 }, 2);
    go({ bar: 2 }, 3);
    go({ bar: 1 });
    this.script.start(at);
  }
  update(): void {
    // 움직임은 update2 에서(관의 update 와 같은 걸음으로 한 번만)
  }
  update2(dt0: number): void {
    if (!this.x) return;
    const total = Math.min(dt0, 0.05) * DEV.fast;
    const n = Math.max(1, Math.ceil(total / 0.03));
    for (let i = 0; i < n; i++) this.stepBy(total / n);
    const h = this.hud;
    const b = this.box?.getBoundingClientRect();
    if (h && b && window.innerWidth < 700) h.style.top = b.top < window.innerHeight * 0.3 ? '118px' : `${Math.max(100, b.top - h.offsetHeight - 8)}px`;
  }
  private stepBy(dt: number): void {
    this.script.update(dt);
    if (!this.x) return;
    if (this.running) {
      // 처음과 끝은 부드럽게
      const e = this.hand / TAU;
      const v = 0.35 + 0.65 * Math.min(smooth(-0.02, 0.08, e), 1);
      this.hand = Math.min(this.stop, this.hand + ((TAU * dt) / TURN) * v);
      this.place(1);
      this.sample();
      this.show();
      this.plot();
      if (this.hand >= this.stop) {
        this.running = false;
        if (this.stuck) this.jolt = 1;
        this.judge();
      }
    }
    if (this.jolt > 0) {
      this.jolt = Math.max(0, this.jolt - dt * 1.2);
      this.s.group.position.y = ORIGIN.y + 0.004 * this.jolt * Math.sin(this.jolt * 60);
    }
  }
  private place(shake: number): void {
    const a = this.sign * this.hand;
    if (this.set.task === 3) this.s.wing.pose(a);
    else this.s.box.pose(a, shake);
  }
}
