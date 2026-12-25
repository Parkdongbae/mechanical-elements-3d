// ★ wheel-sail-game 돛 맞추기(주인) — 셋째 구역 북쪽 벽 앞 「바다 마당」(x 6.4 ~ 12.8, z −13 ~ −8.0).
// 방 안: 낮은 나무 테두리 연못(물 + 천천히 도는 작은 돛배 + 바람 화살표 판 + 이름 판). 들어가면 x.isolate 로 위에서 보는 바다 장면(scene.ts).
// 조작: 키 손잡이 왼쪽/오른쪽(누르고 있는 동안, ←/→ 키도), 돛줄 미끄럼(0~90°), 띄우기/멈추기, 처음부터, 시범 보기(쉬움 ③).
// 쉬움: 과제 ①②③ + 가기 어려운 쪽 부채꼴 + 힘 화살표 이름표. 보통: 목적지 셋을 차례로, 첫 목적지 뒤 바람이 18° 바뀜, 부채꼴 없음.
// 실패 갈래 다섯(판정 — data.ts SAIL.fail): 정면 멈춤(head) / 45도 안쪽(inside) / 한 방향으로만 감(oneWay) / 키 반대(tiller) / 돛 펄럭임(flap).
// 검증 훅(개발 중): window.__wheelSail — state(), fast, tiller(u), sheet(d), start(), task(i), level(easy), demo(), place(x,z,hDeg).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, addStation, light, rigid, tagSheet, canvasTex, ensureCss, el, btn, resultLine, photosInto, setHook, C_COLOR, WIND, SAILC } from '../common';
import { SAIL, UI, fill } from '../data';
import { POOL_X, POOL_FRONT, POOL_W, ROOM_D, type Slot } from '../zone';
import { FONT } from '../../../../../musk/kit/text';
import { buildSailScene, ORIGIN, type SailScene } from './scene';
import { SailSim, DEG, NO_GO, wrap } from './sim';

const ARRIVE = 1.6;
type FailKey = keyof typeof SAIL.fail;

interface Task {
  start: [number, number, number]; // x, z, 뱃머리(도)
  wind: number; // 바람이 불어오는 쪽(도, −90 = 북쪽)
  buoys: [number, number][];
  sheet: number;
}

const TASKS: Task[] = [
  { start: [0, -8, 0], wind: -90, buoys: [[0, 8]], sheet: 30 },
  { start: [-12, 0, 0], wind: -90, buoys: [[12, 0]], sheet: 30 },
  { start: [0, 9, -40], wind: -90, buoys: [[0, -9]], sheet: 30 }
];
const NORMAL: Task = { start: [-12, 9, -40], wind: -90, buoys: [[-4, -8], [12, -2], [4, 9]], sheet: 30 };
const SHIFT = 18;

// ───────── 방 안 바다 마당(겉모습) ─────────

function buildPool(c: Ctx): { update(dt: number, t: number): void } {
  const M = c.M;
  const x0 = POOL_X - POOL_W / 2;
  const x1 = POOL_X + POOL_W / 2;
  const zb = -ROOM_D / 2 + 0.35;
  const zf = POOL_FRONT;
  const cx = POOL_X;
  const cz = (zb + zf) / 2;
  const w = x1 - x0;
  const d = zf - zb;
  const rimH = 0.42;
  // 나무 테두리(정적)
  for (const [bw, bd, bx, bz] of [
    [w, 0.22, cx, zf - 0.11],
    [w, 0.22, cx, zb + 0.11],
    [0.22, d, x0 + 0.11, cz],
    [0.22, d, x1 - 0.11, cz]
  ] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, rimH, bd), M.wood);
    m.position.set(bx, rimH / 2, bz);
    c.statics.add(m);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.04, 0.05, bd + 0.04), M.woodDark);
    cap.position.set(bx, rimH + 0.025, bz);
    c.statics.add(cap);
  }
  // 물(무늬 한 장)
  const wt = canvasTex(512, 256, (q) => {
    q.fillStyle = '#2f73a3';
    q.fillRect(0, 0, 512, 256);
    q.strokeStyle = 'rgba(255,255,255,.3)';
    q.lineWidth = 3;
    for (let i = 0; i < 40; i++) {
      q.beginPath();
      q.arc((i * 131) % 512, (i * 71) % 256, 12, Math.PI * 1.15, Math.PI * 1.85);
      q.stroke();
    }
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.44, d - 0.44), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.2, metalness: 0.1 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(cx, rimH - 0.08, cz);
  c.kit.root.add(water);
  c.kit.collider.addBox(cx, cz, w / 2 + 0.05, d / 2 + 0.05);
  // 작은 돛배(물 위를 천천히 돎) — 한 메시 + 돛
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.22), M.wood);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 6), M.woodDark);
  mast.position.set(0.12, 0.38, 0);
  hull.position.y = 0.05;
  boat.add(hull, mast);
  rigid([boat]);
  const sailG = new THREE.BufferGeometry();
  sailG.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0.12, 0.12, 0, 0.12, 0.72, 0, -0.26, 0.12, 0]), 3));
  sailG.computeVertexNormals();
  const sail = new THREE.Mesh(sailG, new THREE.MeshStandardMaterial({ color: SAILC, side: THREE.DoubleSide, roughness: 0.8 }));
  boat.add(sail);
  c.kit.root.add(boat);
  // 바람 화살표 판(뒤 벽) + 이름 판
  const wtex = canvasTex(1024, 384, (q) => {
    q.fillStyle = '#1d2a36';
    q.fillRect(0, 0, 1024, 384);
    q.fillStyle = '#' + C_COLOR.toString(16).padStart(6, '0');
    q.fillRect(0, 0, 1024, 12);
    q.fillStyle = '#f3efe6';
    q.font = `900 74px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(SAIL.poolTag, 512, 92);
    q.font = `700 40px ${FONT}`;
    q.fillText(SAIL.line, 512, 176);
    // 바람 화살표(북 → 남) 셋
    q.strokeStyle = '#' + WIND.toString(16).padStart(6, '0');
    q.fillStyle = q.strokeStyle;
    q.lineWidth = 12;
    for (const ax of [300, 512, 724]) {
      q.beginPath();
      q.moveTo(ax, 232);
      q.lineTo(ax, 330);
      q.stroke();
      q.beginPath();
      q.moveTo(ax - 26, 318);
      q.lineTo(ax + 26, 318);
      q.lineTo(ax, 358);
      q.closePath();
      q.fill();
    }
    q.fillStyle = '#f3efe6';
    q.font = `800 38px ${FONT}`;
    q.textAlign = 'left';
    q.fillText(SAIL.labels.wind, 770, 296);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.575), new THREE.MeshBasicMaterial({ map: wtex, toneMapped: false }));
  sign.position.set(cx, 2.55, -ROOM_D / 2 + 0.08);
  c.kit.root.add(sign);
  const tags = tagSheet([{ text: SAIL.title, pos: [cx, rimH + 0.36, zf + 0.02], color: C_COLOR }, { text: SAIL.part, pos: [cx, rimH + 0.2, zf + 0.02], color: C_COLOR }], 0.08);
  tags.name = 'wh:poolTags';
  c.kit.root.add(tags);
  light(c, [cx, 5.6, zf + 1.6], [cx, 0.3, cz], { intensity: 170, angle: 0.42, cone: 0.05 });
  return {
    update(_dt, t) {
      const a = t * 0.25;
      const rx = (w - 1.2) / 2;
      const rz = (d - 1.2) / 2;
      boat.position.set(cx + Math.cos(a) * rx, rimH - 0.08, cz + Math.sin(a) * rz);
      boat.rotation.y = -(a + Math.PI / 2);
      sail.rotation.y = 0.5 * Math.sin(a);
    }
  };
}

// ───────── 체험 ─────────

interface Hud {
  wrap: HTMLElement;
  compass: HTMLCanvasElement;
  lines: HTMLElement;
  labels: Map<string, HTMLElement>;
}

class SailExp implements Experience {
  private x: ExperienceCtx | null = null;
  private sim = new SailSim();
  private easy = true;
  private task = 0;
  private buoy = 0;
  private running = false;
  private failed: FailKey | '' = '';
  private done = false;
  private finished = false;
  private tacks = 0;
  private tacksLeg = 0;
  private prevSide = 0;
  private nogoT = 0;
  private stallT = 0;
  private flapT = 0;
  private wrongT = 0;
  private edgeT = 0;
  private heldL = false;
  private heldR = false;
  private demo = false;
  private demoSide = 1;
  private demoTip = -1;
  fast = 1;
  private trail: [number, number][] = [];
  private trailT = 0;
  private lastResult = '';
  private stars = 0;
  private ui: {
    res: ReturnType<typeof resultLine>;
    tip: HTMLElement;
    goal: HTMLElement;
    tasks: { el: HTMLElement; set(i: number): void };
    taskBox: HTMLElement;
    sheet: { el: HTMLElement; input: HTMLInputElement; set(v: number): void };
    go: HTMLButtonElement;
    demo: HTMLButtonElement;
    L: HTMLButtonElement;
    R: HTMLButtonElement;
  } | null = null;
  private hud: Hud | null = null;
  private keyDown = (e: KeyboardEvent): void => this.onKey(e, true);
  private keyUp = (e: KeyboardEvent): void => this.onKey(e, false);
  private v3 = new THREE.Vector3();

  constructor(private s: SailScene) {}

  private get spec(): Task {
    return this.easy ? TASKS[this.task]! : NORMAL;
  }
  private get target(): [number, number] {
    return this.spec.buoys[Math.min(this.buoy, this.spec.buoys.length - 1)]!;
  }

  state(): unknown {
    const r = this.sim.r;
    const s = this.sim.s;
    return {
      easy: this.easy,
      task: this.task,
      buoy: this.buoy,
      x: +s.x.toFixed(2),
      z: +s.z.toFixed(2),
      h: +(s.h / DEG).toFixed(1),
      v: +s.v.toFixed(3),
      alpha: +r.alpha.toFixed(1),
      side: r.side,
      sheet: this.sim.sheet,
      boom: +r.boom.toFixed(1),
      luff: r.luff,
      wind: +(this.sim.windFrom / DEG).toFixed(1),
      tiller: this.sim.tiller,
      tacks: this.tacks,
      running: this.running,
      failed: this.failed,
      done: this.done,
      finished: this.finished,
      stars: this.stars,
      demo: this.demo,
      result: this.lastResult,
      tip: this.ui?.tip.textContent ?? ''
    };
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(SAIL.title, SAIL.line);
    p.choices(SAIL.levels, (i) => {
      this.easy = i === 0;
      if (this.ui) this.ui.taskBox.style.display = this.easy ? '' : 'none';
      this.reset();
    });
    const taskBox = el('div');
    p.body.appendChild(taskBox);
    const tasks = p.choices(SAIL.tasks, (i) => {
      this.task = i;
      this.reset();
    });
    taskBox.appendChild(tasks.el);
    const goal = el('p', 'mk-exp-note');
    p.body.appendChild(goal);
    // 키 손잡이(누르고 있는 동안)
    const grid = el('div', 'wh-grid2');
    p.body.appendChild(grid);
    const hold = (label: string, side: 'L' | 'R'): HTMLButtonElement => {
      const b = el('button', 'mk-btn', label);
      b.type = 'button';
      const on = (v: boolean): void => {
        if (side === 'L') this.heldL = v;
        else this.heldR = v;
        b.classList.toggle('wh-on', v);
      };
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.setPointerCapture?.(e.pointerId);
        on(true);
      });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => on(false));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      grid.appendChild(b);
      return b;
    };
    const L = hold(SAIL.tillerL, 'L');
    const R = hold(SAIL.tillerR, 'R');
    p.text(SAIL.tillerHelp, 'mk-exp-note');
    const sheet = p.slider({ label: SAIL.sheet, min: 0, max: 90, step: 1, value: 30, ends: SAIL.sheetEnds, format: (v) => fill(SAIL.sheetFmt, { 도: v }), onInput: (v) => (this.sim.sheet = v) });
    const row = el('div', 'wh-row');
    p.body.appendChild(row);
    const go = btn(row, SAIL.start, () => this.toggle(), true);
    btn(row, UI.reset, () => this.reset());
    const demo = btn(row, UI.demo, () => this.startDemo());
    const res = resultLine(p.body);
    const tip = el('div', 'wh-tip');
    p.body.appendChild(tip);
    this.ui = { res, tip, goal, tasks, taskBox, sheet, go, demo, L, R };
    p.text(SAIL.desc);
    const n = el('p', 'mk-exp-note');
    n.append(noteEl('simple'), ' ', noteEl('exp'));
    p.body.appendChild(n);
    p.text(SAIL.also, 'mk-exp-note');
    photosInto(p.body, SAIL.id);
    p.text(SAIL.more, 'mk-exp-note');
    this.buildHud(x);
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    this.easy = true;
    this.task = 0;
    this.reset();
    this.view();
    setHook('__wheelSail', this.hook());
  }

  exit(): void {
    if (!this.x) return;
    this.s.group.visible = false;
    window.removeEventListener('keydown', this.keyDown);
    window.removeEventListener('keyup', this.keyUp);
    this.hud?.wrap.remove();
    for (const l of this.hud?.labels.values() ?? []) l.remove();
    this.hud = null;
    this.ui = null;
    this.x = null;
    this.running = false;
    this.demo = false;
    this.heldL = this.heldR = false;
    setHook('__wheelSail', null);
  }

  private hook(): unknown {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const me = this;
    return {
      state: () => this.state(),
      get fast() {
        return me.fast;
      },
      set fast(v: number) {
        me.fast = v;
      },
      tiller: (u: number) => {
        this.heldL = u < 0;
        this.heldR = u > 0;
      },
      sheet: (d: number) => {
        this.sim.sheet = d;
        this.ui?.sheet.set(d);
      },
      start: () => {
        if (!this.running) this.toggle();
      },
      task: (i: number) => {
        this.task = i;
        this.ui?.tasks.set(i);
        this.reset();
      },
      level: (e: boolean) => {
        this.easy = e;
        this.reset();
      },
      demo: () => this.startDemo(),
      place: (px: number, pz: number, hd: number) => {
        this.sim.s.x = px;
        this.sim.s.z = pz;
        this.sim.s.h = hd * DEG;
      },
      reset: () => this.reset()
    };
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    if (e.key === 'ArrowLeft') this.heldL = down;
    else if (e.key === 'ArrowRight') this.heldR = down;
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const o = ORIGIN;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    // 넓은 화면은 창이 오른쪽을 덮어 바다 가운데를 오른쪽으로 비킨다. 좁은 화면은 창이 아래를 덮어 더 멀리·위에서
    const side = asp >= 1.3 ? 2.2 : 0;
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.75 : 1.35;
    const tgt: [number, number, number] = [o.x + side, 0, o.z + (asp < 0.7 ? -8 : 0.5)];
    x.focus({ pos: [tgt[0], 31 * k, tgt[2] + 15 * k], target: tgt }, 1.0);
    x.setOrbitLimits(8, 60);
  }

  private buildHud(x: ExperienceCtx): void {
    const wrap = el('div');
    const narrow = window.innerWidth < 700;
    Object.assign(wrap.style, {
      position: 'absolute',
      left: narrow ? '50%' : '176px',
      top: narrow ? '108px' : '12px',
      transform: narrow ? 'translateX(-50%)' : 'none',
      display: 'flex',
      gap: '10px',
      alignItems: 'center',
      padding: '8px 12px',
      borderRadius: '12px',
      background: 'rgba(14,24,34,.86)',
      border: `1px solid rgba(63,143,208,.7)`,
      color: '#f2f6fa',
      font: `700 13px ${FONT}`,
      pointerEvents: 'none',
      maxWidth: '94vw',
      zIndex: '2'
    });
    const compass = el('canvas');
    compass.width = 132;
    compass.height = 132;
    Object.assign(compass.style, { width: '66px', height: '66px', flex: '0 0 auto' });
    const lines = el('div');
    Object.assign(lines.style, { lineHeight: '1.5', whiteSpace: 'nowrap' });
    wrap.append(compass, lines);
    x.layer.appendChild(wrap);
    const labels = new Map<string, HTMLElement>();
    const mk = (k: string, text: string, color: string): void => {
      const d = el('div', '', text);
      Object.assign(d.style, {
        position: 'absolute',
        transform: 'translate(-50%,-100%)',
        padding: '2px 7px',
        borderRadius: '8px',
        background: 'rgba(14,20,28,.82)',
        borderLeft: `4px solid ${color}`,
        color: '#f6f3ee',
        font: `800 12.5px ${FONT}`,
        pointerEvents: 'none',
        whiteSpace: 'nowrap'
      });
      x.layer.appendChild(d);
      labels.set(k, d);
    };
    const Lb = SAIL.labels;
    mk('sail', Lb.sail, '#f3ead6');
    mk('mast', Lb.mast, '#c9a24a');
    mk('rudder', Lb.rudder, '#e06050');
    mk('tiller', Lb.tiller, '#c9a24a');
    mk('board', Lb.board, '#6d86b0');
    mk('fwd', Lb.fwd, '#7be38a');
    mk('side', Lb.side, '#ffa64a');
    mk('buoy', Lb.buoy, '#ffd060');
    mk('fan', Lb.fan, '#ff6a5a');
    this.hud = { wrap, compass, lines, labels };
  }

  private reset(): void {
    const t = this.spec;
    this.sim.s = { x: t.start[0], z: t.start[1], h: t.start[2] * DEG, v: 0 };
    this.sim.windFrom = t.wind * DEG;
    this.sim.sheet = t.sheet;
    this.sim.tiller = 0;
    this.ui?.sheet.set(t.sheet);
    this.buoy = 0;
    this.running = false;
    this.failed = '';
    this.done = false;
    this.finished = false;
    this.tacks = 0;
    this.tacksLeg = 0;
    this.nogoT = this.stallT = this.flapT = this.wrongT = this.edgeT = 0;
    this.demo = false;
    this.demoTip = -1;
    this.trail = [];
    this.s.setTrail([]);
    this.stars = 0;
    this.lastResult = '';
    this.sim.read();
    this.prevSide = this.sim.r.side;
    if (this.ui) {
      this.ui.res.set('', '');
      this.ui.tip.textContent = SAIL.info.ready;
      this.ui.goal.textContent = this.easy ? SAIL.taskGoal[this.task]! : SAIL.normalGoal;
      this.ui.go.textContent = SAIL.start;
      this.ui.demo.style.display = this.easy && this.task === 2 ? '' : 'none';
      this.ui.taskBox.style.display = this.easy ? '' : 'none';
    }
    this.placeBuoys();
    this.pose(0);
  }

  private placeBuoys(): void {
    const [bx, bz] = this.target;
    this.s.buoy.position.set(bx, 0, bz);
    const rest = this.spec.buoys.slice(this.buoy + 1);
    this.s.next.forEach((n, i) => {
      const b = rest[i];
      n.visible = !!b && !this.easy;
      if (b) n.position.set(b[0], 0, b[1]);
    });
  }

  private toggle(): void {
    if (this.failed || this.done) this.reset();
    this.running = !this.running;
    if (this.ui) {
      this.ui.go.textContent = this.running ? SAIL.pause : SAIL.start;
      if (this.running) this.ui.tip.textContent = '';
    }
  }

  private startDemo(): void {
    this.easy = true;
    this.task = 2;
    this.ui?.tasks.set(2);
    this.reset();
    this.demo = true;
    this.demoSide = -1;
    this.running = true;
    if (this.ui) this.ui.go.textContent = SAIL.pause;
  }

  private fail(k: FailKey): void {
    this.failed = k;
    this.running = false;
    this.lastResult = SAIL.fail[k];
    this.ui?.res.set('bad', SAIL.fail[k]);
    if (this.ui) {
      this.ui.go.textContent = SAIL.start;
      this.ui.tip.textContent = '';
    }
  }

  private arrive(): void {
    const last = this.buoy >= this.spec.buoys.length - 1;
    if (!last) {
      this.buoy++;
      this.tacksLeg = 0;
      this.sim.windFrom += SHIFT * DEG;
      this.prevSide = this.sim.read().side;
      this.placeBuoys();
      this.ui?.res.set('info', fill(SAIL.info.buoy, { 번: this.buoy }));
      return;
    }
    this.done = true;
    this.running = false;
    this.demo = false;
    if (this.ui) this.ui.go.textContent = SAIL.start;
    const upwindTask = !this.easy || this.task === 2;
    let text = this.easy ? SAIL.ok[this.task]! : SAIL.ok[2]!;
    if (upwindTask) {
      this.stars = this.tacks <= 4 ? 3 : this.tacks <= 7 ? 2 : 1;
      text += ' ' + fill(SAIL.stars, { 별: this.stars, 수: this.tacks }) + ' ' + SAIL.result;
      this.finished = true;
    }
    if (this.demoTip >= 0) text = SAIL.demoDone + ' ' + text;
    this.lastResult = text;
    this.ui?.res.set('ok', text);
    if (this.ui) this.ui.tip.textContent = upwindTask ? SAIL.starRule : '';
  }

  private autopilot(): number {
    const sim = this.sim;
    const [tx, tz] = this.target;
    const r = sim.read();
    // 목적지가 바람에서 몇 도(부호: 오른쪽/왼쪽)인지 — 반대 뱃전으로 가야 더 가까우면 돌린다
    const toT = Math.atan2(tz - sim.s.z, tx - sim.s.x);
    const rel = wrap(toT - sim.windFrom) / DEG;
    if (Math.abs(rel) > 52 && Math.sign(rel) === -this.demoSide) this.demoSide = -this.demoSide;
    if (!sim.upwind(tx, tz) && Math.abs(rel) > 60) {
      // 목적지가 가기 쉬운 쪽이면 곧장
      const err = wrap(toT - sim.s.h) / DEG;
      sim.sheet = Math.round(r.ideal);
      return Math.abs(err) < 3 ? 0 : err > 0 ? -1 : 1;
    }
    const want = sim.windFrom + this.demoSide * 52 * DEG;
    const err = wrap(want - sim.s.h) / DEG;
    sim.sheet = Math.round(Math.max(8, Math.min(r.alpha - 14, r.ideal)));
    this.ui?.sheet.set(sim.sheet);
    return Math.abs(err) < 3 ? 0 : err > 0 ? -1 : 1;
  }

  update(dt0: number, t: number): void {
    if (!this.x) return;
    const dt = Math.min(0.05, dt0) * this.fast;
    const sim = this.sim;
    this.s.update(dt0, t, sim.windFrom, sim.strength);
    if (this.running) {
      // 큰 dt 는 잘게 나눠서
      const n = Math.max(1, Math.ceil(dt / 0.02));
      for (let i = 0; i < n && this.running; i++) this.tick(dt / n);
    }
    this.pose(t);
  }

  private tick(dt: number): void {
    const sim = this.sim;
    const u = this.demo ? this.autopilot() : (this.heldL ? -1 : 0) + (this.heldR ? 1 : 0);
    sim.tiller = u;
    sim.step(dt);
    const r = sim.r;
    const [tx, tz] = this.target;
    // 뱃머리 돌리기(바람 쪽을 지나 뱃전이 바뀜)
    if (r.side !== this.prevSide) {
      if (r.alpha < 90) {
        this.tacks++;
        this.tacksLeg++;
        if (this.ui && !this.demo) this.ui.tip.textContent = SAIL.info.tack;
      }
      this.prevSide = r.side;
    }
    if (this.demo) {
      const tip = r.alpha < NO_GO ? 1 : this.tacks === 0 ? 0 : 2;
      if (tip !== this.demoTip && this.ui) {
        this.demoTip = tip;
        this.ui.tip.textContent = SAIL.demoTips[tip]!;
      }
    }
    // 닿음
    if (Math.hypot(sim.s.x - tx, sim.s.z - tz) < ARRIVE) {
      this.arrive();
      return;
    }
    this.mark(dt); // 자취(시범에서도 — 지그재그 길이 보이게)
    if (this.demo) return;
    // 실패 갈래
    const inNoGo = r.alpha < NO_GO;
    if (inNoGo && u === 0) this.nogoT += dt;
    else this.nogoT = 0;
    if (r.alpha < 20 && sim.s.v < 0.15) this.stallT += dt;
    else this.stallT = 0;
    if (this.nogoT > 1.2) return this.fail(r.alpha < 20 && sim.s.v < 0.15 ? 'head' : 'inside');
    if (this.stallT > 3) return this.fail('head');
    if (inNoGo && u !== 0 && sim.s.v < 0.4 && this.ui) this.ui.tip.textContent = SAIL.info.keepTurning;
    if (!inNoGo && r.luff) this.flapT += dt;
    else this.flapT = 0;
    if (this.flapT > 1.5) return this.fail('flap');
    const up = sim.upwind(tx, tz);
    if (!up) {
      const b = sim.bearing(tx, tz);
      if (Math.abs(b) > 60 && u !== 0 && u * b > 0 && !inNoGo) this.wrongT += dt;
      else if (u === 0 || u * b < 0) this.wrongT = Math.max(0, this.wrongT - dt);
      if (this.wrongT > 0.9) return this.fail('tiller');
    } else this.wrongT = 0;
    if (up && this.tacksLeg === 0 && (Math.abs(sim.crossOffset(tx, tz)) > 9.5 || sim.edge)) return this.fail('oneWay');
    if (sim.edge) {
      this.edgeT += dt;
      if (this.ui && this.edgeT > 0.2) this.ui.tip.textContent = SAIL.info.edge;
    } else this.edgeT = 0;
  }

  private mark(dt: number): void {
    const sim = this.sim;
    this.trailT += dt;
    if (this.trailT > 0.15) {
      this.trailT = 0;
      this.trail.push([sim.s.x, sim.s.z]);
      if (this.trail.length > 400) this.trail.shift();
      this.s.setTrail(this.trail);
    }
  }

  private pose(t: number): void {
    const sim = this.sim;
    const r = sim.read();
    const S = this.s;
    S.boat.position.set(sim.s.x, 0, sim.s.z);
    S.boat.rotation.y = -sim.s.h;
    S.boat.rotation.x = Math.sin(t * 1.7) * 0.02;
    const flap = r.luff || r.alpha < NO_GO;
    const phi = r.boom * DEG + (flap ? Math.sin(t * 22) * 0.12 : 0);
    S.boom.rotation.y = -r.side * phi;
    S.sail.scale.z = 1;
    S.tiller.rotation.y = -sim.tiller * 0.5;
    // 힘 화살표: 앞으로 가는 몫(뱃머리 쪽) · 옆으로 미는 몫(바람이 불어 가는 뱃전 쪽)
    const f = Math.max(0.02, r.fwd);
    const sd = Math.max(0.02, r.side2);
    S.fwd.scale.set(0.5 + f * 2.4, 1, 1);
    S.side.scale.set(0.5 + sd * 2.0, 1, 1);
    S.side.rotation.y = r.side * (Math.PI / 2);
    S.fwd.visible = S.side.visible = r.drive > 0.02;
    S.fan.position.set(sim.s.x, 0, sim.s.z);
    S.fan.rotation.y = -sim.windFrom;
    S.fan.visible = this.easy;
    this.hudPaint(r);
  }

  private hudPaint(r: ReturnType<SailSim['read']>): void {
    const h = this.hud;
    const x = this.x;
    if (!h || !x) return;
    const H = SAIL.hud;
    const sim = this.sim;
    const [tx, tz] = this.target;
    const dist = Math.hypot(sim.s.x - tx, sim.s.z - tz);
    const sideTxt = r.alpha < 20 ? H.head : r.side > 0 ? H.fromRight : H.fromLeft;
    const sailTxt = r.luff || r.alpha < NO_GO ? H.flap : H.fill;
    const rows = [
      `${H.speed} ${(sim.s.v * 2).toFixed(1)} · ${H.left} ${dist.toFixed(0)} m`,
      `${sideTxt} · ${fill(H.angle, { 도: Math.round(r.alpha) })}`,
      `${sailTxt} · ${fill(H.tacks, { 수: this.tacks })}${this.spec.buoys.length > 1 ? ' · ' + fill(H.buoy, { 번: this.buoy + 1, 수: this.spec.buoys.length }) : ''}`
    ];
    const html = rows.join('<br>');
    if (h.lines.innerHTML !== html) h.lines.innerHTML = html;
    // 나침반: 바람이 불어오는 쪽 화살표(위 = 북쪽)
    const g = h.compass.getContext('2d')!;
    g.clearRect(0, 0, 132, 132);
    g.strokeStyle = 'rgba(255,255,255,.5)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(66, 70, 50, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#ff7a60';
    g.font = `900 20px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('북', 66, 10);
    // 바람은 windFrom 쪽에서 가운데로 분다
    const wx = Math.cos(sim.windFrom);
    const wz = Math.sin(sim.windFrom);
    g.strokeStyle = '#9fe3ff';
    g.fillStyle = '#9fe3ff';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(66 + wx * 46, 70 + wz * 46);
    g.lineTo(66 - wx * 18, 70 - wz * 18);
    g.stroke();
    g.beginPath();
    g.moveTo(66 - wx * 34, 70 - wz * 34);
    g.lineTo(66 - wx * 14 - wz * 14, 70 - wz * 14 + wx * 14);
    g.lineTo(66 - wx * 14 + wz * 14, 70 - wz * 14 - wx * 14);
    g.closePath();
    g.fill();
    // 3D 이름표(화면 좌표로)
    const cam = x.kit.camera;
    const rect = x.kit.renderer.domElement.getBoundingClientRect();
    const lay = x.layer.getBoundingClientRect();
    const put = (k: string, obj: THREE.Object3D | THREE.Vector3, show: boolean, dy = 0): void => {
      const d = h.labels.get(k);
      if (!d) return;
      if (!show) {
        d.style.display = 'none';
        return;
      }
      if (obj instanceof THREE.Vector3) this.v3.copy(obj);
      else obj.getWorldPosition(this.v3);
      this.v3.project(cam);
      if (this.v3.z > 1) {
        d.style.display = 'none';
        return;
      }
      d.style.display = '';
      d.style.left = `${rect.left - lay.left + ((this.v3.x + 1) / 2) * rect.width}px`;
      d.style.top = `${rect.top - lay.top + ((1 - this.v3.y) / 2) * rect.height + dy}px`;
    };
    const S = this.s;
    // 부품 이름표는 멈춰 있을 때만, 힘 화살표 이름표는 움직일 때만(겹치지 않게)
    const showParts = this.easy && !this.running && window.innerWidth >= 700;
    const showForce = this.easy && this.running;
    put('sail', S.spots.sail, true);
    put('mast', S.spots.mast, showParts);
    put('rudder', S.spots.rudder, showParts, 26);
    put('tiller', S.spots.tiller, showParts, -4);
    put('board', S.spots.board, showParts, 30);
    const fw = new THREE.Vector3(S.fwd.scale.x * 1.0, 0, 0);
    S.fwd.localToWorld(fw);
    put('fwd', fw, S.fwd.visible && showForce);
    const sw = new THREE.Vector3(S.side.scale.x * 1.0, 0, 0);
    S.side.localToWorld(sw);
    put('side', sw, S.side.visible && showForce, 22);
    put('buoy', S.buoy.position.clone().add(new THREE.Vector3(ORIGIN.x, 1.6, ORIGIN.z)), true);
    const fp = new THREE.Vector3(Math.cos(sim.windFrom) * 5 + sim.s.x + ORIGIN.x, 0.2, Math.sin(sim.windFrom) * 5 + sim.s.z + ORIGIN.z);
    put('fan', fp, this.easy);
  }
}

/**
 * 바다 장면의 그림 프로그램을 미리 지어 둔다(처음 들어갈 때 화면이 1초 가까이 멈추지 않게).
 * 들어가면 x.isolate 가 방(과 방의 조명)을 모두 숨기므로, 그때와 같은 조명 구성을 한순간 만들어 엮기만 시키고 곧바로 되돌린다
 * (엮기를 시키는 일은 그리기 없이 끝나 화면에는 보이지 않는다). 그리기는 후처리용 그림판에 하므로 같은 꼴의 작은 그림판을 물려 둔다.
 */
function warmSail(c: Ctx, scene: SailScene): void {
  const r = c.kit.renderer;
  const root = c.kit.root;
  const world = c.kit.scene;
  const saved: [THREE.Object3D, boolean][] = [];
  const put = (o: THREE.Object3D, v: boolean): void => {
    saved.push([o, o.visible]);
    o.visible = v;
  };
  for (const o of root.children) put(o, o === scene.group);
  // 걷는 사람이 든 보조 조명(체험 중에는 숨는다)
  world.traverse((o) => {
    if ((o as THREE.PointLight).isPointLight && o.visible) put(o, false);
  });
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const prev = r.getRenderTarget();
  try {
    root.remove(scene.group); // compile 이 장면과 묶음의 조명을 따로 세므로 두 번 세지 않게
    r.setRenderTarget(rt);
    scene.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.map) r.initTexture(m.map);
    });
    void r.compileAsync(scene.group, c.kit.camera, world).catch(() => undefined);
  } catch (e) {
    console.warn('[wheel] warm', e);
  } finally {
    r.setRenderTarget(prev);
    rt.dispose();
    root.add(scene.group);
    for (const [o, v] of saved.reverse()) o.visible = v;
  }
}

export function buildSailPool(c: Ctx, s: Slot): Part {
  const pool = buildPool(c);
  const scene = buildSailScene(c);
  c.kit.root.add(scene.group);
  const exp = new SailExp(scene);
  addStation(c, { id: SAIL.id, title: SAIL.title, pos: s.pos, exp, reach: 2.8, bubbleY: 2.4, verb: SAIL.verb, desc: SAIL.desc });
  let frames = 0;
  return {
    update(dt, t) {
      if (frames < 3 && ++frames === 3 && !scene.group.visible) warmSail(c, scene);
      pool.update(dt, t); // 체험 장면은 키트가 체험의 update 로 돌린다
    },
    dispose() {
      exp.exit();
    }
  };
}
