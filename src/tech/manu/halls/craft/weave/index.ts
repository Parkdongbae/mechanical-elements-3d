// ★ craft-loom-game 「베틀로 옷감 짜기」 — 첫째 구역 북쪽 멍석 마당(짜는 사람이 앉은 베틀 진열) + 전용 장면 체험.
// 차례: 끌신으로 틈을 벌림 → 북을 넣음 → 바디로 침 → 끌신을 바꿔 다른 틈. 틈·엮임·부품의 움직임은 loom.ts, 장면은 scene.ts, 글은 data.ts 의 X_WEAVE.
// 끌신을 놓은 때에도 비거미가 벌려 둔 틈(B)이 있으므로 첫 줄은 어느 틈으로 넣어도 된다. 틈이 없는 것은 부티끈이 느슨할 때뿐이다.
// 단추는 들어올 때 한 번만 짓고 글과 상태만 바꾼다. 움직이는 동안 누른 것은 하나까지 이어서 한다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { compileThen } from '../../../../shared/compileThen';
import { sfx } from '../../../../../musk/kit/audio';
import { type Ctx, type Part, A_COLOR, btn, clamp01, ease, el, ensureCss, infoInto, light, resultLine } from '../common';
import { UI, WEAVE, X_WEAVE as X, fill } from '../data';
import { DEV, Script, TITLES, addRow, addStill, bar, setText, show, type Bar } from '../kit';
import { COL, box, cylY, join, paint } from '../mech';
import { bake, dropTree } from '../props';
import { YARD_BACK, YARD_FRONT, YARD_W, YARD_X, type Slot } from '../zone';
import { Loom, REST, type LoomPose, type Shed } from './loom';
import { ORIGIN, WeaveScene } from './scene';

const GOAL = [8, 12];
const T_FLY = 1.15;
const T_BEAT = 0.85;

export function buildWeave(c: Ctx, s: Slot): Part {
  // ── 관 안 마당: 짜는 사람이 앉은 베틀(움직이지 않는 진열이라 한 덩어리로 굳힌다) ──
  const bz = (YARD_BACK + YARD_FRONT) / 2;
  const loom = new Loom(c, false);
  const rows: Shed[] = Array.from({ length: 9 }, (_, i) => (i % 2 ? 'B' : 'A'));
  loom.set({ ...REST, foot: 1, rows, beat: 0.15 });
  const geo = bake(loom.g);
  dropTree(loom.g);
  const K = 1.35;
  addStill(geo.scale(K, K, K).rotateY(-Math.PI / 2).translate(YARD_X - 0.4, 0.02, bz));
  const deco: THREE.BufferGeometry[] = [paint(box(1.3, 0.42, 0.6, -2.4, 0.21, -1.4), COL.woodDark), paint(cylY(0.22, 0.26, 2.55, 0.13, 1.1, 28), COL.bamboo)];
  [COL.cream, COL.weft, COL.warpQ, COL.warpP].forEach((k, i) => deco.push(paint(new THREE.CylinderGeometry(0.1, 0.1, 0.52, 24).rotateX(Math.PI / 2).translate(-2.8 + i * 0.26, 0.52, -1.4), k)));
  for (const [x, z, k] of [[2.46, 1.06, COL.yarn], [2.64, 1.06, COL.weft], [2.55, 1.2, COL.warpP]] as const) deco.push(paint(new THREE.SphereGeometry(0.09, 18, 12).translate(x, 0.3, z), k));
  addStill(join(deco).translate(YARD_X, 0, bz));
  c.kit.collider.addBox(YARD_X, bz, YARD_W / 2, (YARD_FRONT - YARD_BACK) / 2);
  light(c, [YARD_X, 5.0, YARD_FRONT + 1.8], [YARD_X, 1.0, bz], { intensity: 120, angle: 0.62, shadow: true, hang: 5.75 });
  TITLES.add(WEAVE.title, [YARD_X, 0.24, YARD_FRONT - 0.3], { yaw: 0, color: A_COLOR });

  const scene = new WeaveScene(c);
  c.kit.root.add(scene.group);
  const exp = new WeaveExp(scene);
  c.kit.station({ id: WEAVE.id, title: WEAVE.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.0, verb: WEAVE.verb, experience: exp, desc: WEAVE.desc });
  let frames = 0;
  let gone = false;
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warm(c, scene, () => !gone && !exp.isOpen());
      exp.step(dt);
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
function warm(c: Ctx, scene: WeaveScene, alive: () => boolean): void {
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
      console.warn('[craft] warm', e);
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
      cam.position.set(ORIGIN.x + 3.4, 2.0, ORIGIN.z + 0.6);
      cam.lookAt(ORIGIN.x, 0.8, ORIGIN.z - 0.3);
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

type Act = 'tie' | 'foot' | 'buk' | 'badi';
/** 움직이는 중인 일: fly 북이 지나감 · back 같은 틈이라 되돌아감 · jam 틈이 없어 걸림 · beat 바디 */
type Move = 'fly' | 'back' | 'jam' | 'beat' | '';

class WeaveExp implements Experience {
  private x: ExperienceCtx | null = null;
  private level = 0;
  private p: LoomPose = { ...REST };
  private rows: Shed[] = [];
  private footTo = 0;
  private slackTo = 0;
  private move: Move = '';
  private t = 0;
  private next: Act | null = null;
  private demoed = false;
  private done = false;
  private doneText = '';
  private script = new Script();
  private res: ReturnType<typeof resultLine> | null = null;
  private cv: CanvasRenderingContext2D | null = null;
  private ui: { how: HTMLElement; shed: HTMLElement; rows: Bar; b: Record<Act, HTMLButtonElement>; tieRow: HTMLElement } | null = null;

  constructor(private s: WeaveScene) {
    DEV.report[WEAVE.id] = () => ({ level: this.level, foot: this.p.foot, 틈: this.shed(), slack: this.p.slack, rows: this.rows.join(''), loose: this.p.loose, move: this.move, side: this.p.side, fly: this.p.fly, beat: this.p.beat, done: this.done, result: this.res?.kind(), ...this.s.loom.info });
  }
  isOpen(): boolean {
    return !!this.x;
  }
  private get goal(): number {
    return GOAL[this.level]!;
  }
  private shed(): Shed {
    return this.footTo ? 'A' : 'B';
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    // 빈 점 조명(holdLamp)은 켜지 않는다 — isolate 가 방의 조명을 모두 숨긴다
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    const b = p.body;
    p.title(WEAVE.title, WEAVE.line);
    this.level = 0;
    p.choices(X.levels, (i) => {
      this.level = i;
      this.restart();
    });
    const how = el('p', 'mk-exp-note', X.how[0]!);
    b.appendChild(how);
    p.text(X.goal);
    const big = 'mk-btn mk-btn-primary';
    const tie = btn(X.tie, 'tie', () => this.act('tie'), big);
    const tieRow = addRow(b, tie);
    const foot = btn(X.foot[0]!, 'foot', () => this.act('foot'), big);
    const buk = btn(X.buk, 'buk', () => this.act('buk'), big);
    const badi = btn(X.badi, 'badi', () => this.act('badi'), big);
    addRow(b, foot, buk, badi);
    const shed = el('p', 'mk-exp-note');
    b.appendChild(shed);
    const rows = bar(b, X.rows);
    this.res = resultLine(b);
    const cv = el('canvas', 'crf-cv');
    cv.width = 600;
    cv.height = 250;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', X.top);
    b.appendChild(cv);
    this.cv = cv.getContext('2d');
    b.appendChild(el('p', 'mk-exp-note', X.top));
    addRow(
      b,
      btn(UI.demo, 'demo', () => this.demo()),
      btn(UI.reset, 'reset', () => this.restart())
    );
    const n = el('p', 'mk-exp-note');
    for (const q of X.notes) n.append(noteEl(q), ' ');
    b.appendChild(n);
    p.text(WEAVE.desc);
    infoInto(p, WEAVE, A_COLOR);
    this.ui = { how, shed, rows, b: { tie, foot, buk, badi }, tieRow };
    this.restart();
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const d = asp < 0.7 ? 1.75 : asp < 1.3 ? 1.3 : 1;
    const at = new THREE.Vector3(0, 0.74, -0.3);
    x.focus({ pos: [ORIGIN.x + at.x + 2.75 * d, at.y + 0.85 * d, ORIGIN.z + at.z + 0.75 * d], target: [ORIGIN.x + at.x, at.y, ORIGIN.z + at.z] }, 0.8);
    x.setOrbitLimits(1.1, 6);
  }

  exit(): void {
    if (!this.x) return;
    this.script.stop();
    this.s.group.visible = false;
    this.x = null;
    this.res = null;
    this.ui = null;
    this.cv = null;
    this.next = null;
    this.move = '';
  }

  private restart(): void {
    this.script.stop();
    this.demoed = false;
    this.done = false;
    this.rows = [];
    this.footTo = 0;
    this.slackTo = this.level ? 1 : 0;
    this.p = { ...REST, slack: this.slackTo };
    this.move = '';
    this.next = null;
    this.res?.set('', '');
    this.sync();
    this.s.draw(this.p);
  }
  /** 사람의 조작: 시범의 모습이면 처음으로 되돌린 뒤 한다 */
  private act(a: Act): void {
    if (this.demoed) {
      this.restart();
      this.run(a);
      const bad = this.res?.kind() === 'bad';
      this.res?.set(bad ? 'bad' : 'info', bad ? `${UI.demoCutShort} ${this.res!.el.textContent}` : UI.demoCut);
      return;
    }
    if (this.done) {
      this.res?.set('ok', `${this.doneText} ${UI.again}`);
      return;
    }
    // 북이나 바디가 움직이는 동안 누른 것은 하나까지 이어서 한다
    if (this.move) {
      this.next = a;
      return;
    }
    this.run(a);
  }
  private run(a: Act): void {
    const last = this.p.loose ?? this.rows[this.rows.length - 1];
    if (a === 'tie') {
      this.slackTo = 0;
      this.say(X.say.tie);
    } else if (a === 'foot') {
      this.footTo = this.footTo ? 0 : 1;
      if (this.slackTo) this.res?.set('bad', X.bad.slackFoot);
      else this.say(this.footTo ? X.say.pull : X.say.free);
    } else if (a === 'buk') {
      if (this.slackTo) this.start('jam');
      else if (this.p.loose) this.res?.set('bad', X.bad.loose);
      else this.start(last === this.shed() ? 'back' : 'fly');
    } else if (!this.p.loose) this.res?.set('bad', X.bad.empty);
    else this.start('beat');
    this.sync();
  }
  private say(t: string): void {
    this.res?.set('info', t);
  }
  private start(m: Move): void {
    this.move = m;
    this.t = 0;
    if (m === 'fly' || m === 'back') sfx('whoosh');
  }
  private end(): void {
    this.move = '';
    this.t = 0;
    this.p.fly = 0;
    this.p.beat = 0;
    this.p.bad = false;
    this.sync();
    const n = this.next;
    this.next = null;
    if (n && !this.done) this.run(n);
  }
  private sync(): void {
    const u = this.ui;
    if (!u) return;
    setText(u.how, X.how[this.level]!);
    show(u.tieRow, this.level === 1);
    setText(u.b.tie, this.slackTo ? X.tie : X.tied);
    u.b.tie.disabled = !this.slackTo;
    setText(u.b.foot, X.foot[this.footTo]!);
    setText(u.shed, this.slackTo ? X.shed[2]! : X.shed[this.footTo ? 0 : 1]!);
    u.rows.set(this.rows.length / this.goal, fill(X.count, { 수: this.rows.length, 끝: this.goal }), 'rgba(74,122,192,.75)');
    const last = this.rows[this.rows.length - 1];
    // 쉬움: 다음에 누를 단추가 반짝인다(시범 중에도 어느 단추인지 보인다)
    const want: Act | '' = this.level || this.done ? '' : this.p.loose ? 'badi' : last === this.shed() || (!last && !this.footTo) ? 'foot' : 'buk';
    for (const k of ['foot', 'buk', 'badi'] as const) u.b[k].classList.toggle('crf-blink', k === want);
    this.top();
  }
  /** 위에서 본 엮임: 아래가 먼저 짠 줄. 틈 A 의 씨실은 노란 날실 아래·초록 날실 위로 */
  private top(): void {
    const g = this.cv;
    if (!g) return;
    const W = 600;
    const H = 250;
    g.fillStyle = '#2b2620';
    g.fillRect(0, 0, W, H);
    const n = 14;
    const dx = W / n;
    const rh = (H - 16) / this.goal;
    const hex = (v: number): string => `#${v.toString(16).padStart(6, '0')}`;
    const warp = (i: number, y0: number, y1: number): void => {
      g.fillStyle = hex(i % 2 ? COL.warpQ : COL.warpP);
      g.fillRect(i * dx + dx * 0.24, y0, dx * 0.52, y1 - y0);
    };
    for (let i = 0; i < n; i++) warp(i, 0, H);
    const all = [...this.rows, ...(this.p.loose ? [this.p.loose] : [])];
    all.forEach((k, j) => {
      const loose = j >= this.rows.length;
      const y = H - 8 - (j + 1) * rh - (loose ? rh * 0.55 : 0);
      if (y < -rh) return;
      g.fillStyle = hex(COL.weft);
      g.fillRect(4, y + rh * 0.16, W - 8, rh * 0.68);
      for (let i = 0; i < n; i++) if ((k === 'A') === (i % 2 === 0)) warp(i, y, y + rh);
    });
    if (!all.length) {
      g.fillStyle = 'rgba(20,16,10,0.82)';
      g.fillRect(W / 2 - 150, H / 2 - 26, 300, 52);
      g.fillStyle = '#fff4dc';
      g.font = '800 26px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(X.topEmpty, W / 2, H / 2);
    }
  }
  private finish(): void {
    const text = `${X.ok[this.level]!} ${X.after}`;
    if (this.demoed) return;
    this.done = true;
    this.doneText = text;
    this.next = null;
    this.res?.set('ok', text);
  }

  private demo(): void {
    this.restart();
    this.demoed = true;
    const D = X.demo;
    const list: [number, () => void][] = [];
    let t = 0.4;
    if (this.level) {
      list.push([t, () => this.run('tie')]);
      t += 2.2;
    }
    const one = (a: Act, text: string | null, wait: number): void => {
      list.push([
        t,
        () => {
          this.run(a);
          if (text) this.say(text);
        }
      ]);
      t += wait;
    };
    for (let k = 0; k < 2; k++) {
      const f = k ? 0.7 : 1;
      one('foot', D[0]!, 2.4 * f);
      one('buk', D[1]!, 2.6 * f);
      one('badi', D[2]!, 2.2 * f);
      one('foot', D[3]!, 2.4 * f);
      one('buk', D[4]!, 2.6 * f);
      one('badi', D[5]!, 2.2 * f);
    }
    list.push([t, () => this.say(UI.demoEnd)]);
    this.script.start(list);
  }

  update(): void {
    // 움직임은 step 에서(관의 update 와 같은 걸음으로 한 번만)
  }
  step(dt0: number): void {
    if (!this.x) return;
    const total = Math.min(dt0, 0.05) * DEV.fast;
    const n = Math.max(1, Math.ceil(total / 0.02));
    for (let i = 0; i < n && this.x; i++) this.stepBy(total / n);
    if (this.x) this.s.draw(this.p);
  }
  private stepBy(dt: number): void {
    this.script.update(dt);
    const p = this.p;
    p.foot = ease(p.foot, this.footTo, dt, 7);
    if (Math.abs(p.foot - this.footTo) < 0.002) p.foot = this.footTo;
    p.slack = ease(p.slack, this.slackTo, dt, 5);
    if (Math.abs(p.slack - this.slackTo) < 0.002) p.slack = this.slackTo;
    p.rows = this.rows;
    if (!this.move) return;
    // 틈이 다 벌어지기를 기다렸다가 북을 넣는다
    if (this.t === 0 && (this.move === 'fly' || this.move === 'back') && Math.abs(p.foot - this.footTo) > 0.04) return;
    this.t += dt;
    const t = this.t;
    if (this.move === 'fly') {
      p.fly = clamp01(t / T_FLY);
      if (t >= T_FLY) {
        p.side = p.side > 0 ? -1 : 1;
        p.loose = this.shed();
        if (!this.demoed) this.say(X.say.buk);
        this.end();
      }
    } else if (this.move === 'back') {
      // 같은 틈: 건너갔다가(붉은 씨실로 보임) 도로 빼낸다
      p.fly = t < T_FLY ? t / T_FLY : t < T_FLY + 1.1 ? 1 : clamp01(1 - (t - T_FLY - 1.1) / T_FLY);
      p.bad = t > T_FLY * 0.9 && t < T_FLY + 1.2;
      if (t > T_FLY && this.res?.el.textContent !== X.bad.same) this.res?.set('bad', X.bad.same);
      if (t >= 2 * T_FLY + 1.1) this.end();
    } else if (this.move === 'jam') {
      p.fly = 0.2 * Math.sin(Math.PI * clamp01(t / 0.9));
      if (t > 0.4 && this.res?.el.textContent !== X.bad.none) this.res?.set('bad', X.bad.none);
      if (t >= 0.9) this.end();
    } else if (this.move === 'beat') {
      const was = p.beat;
      p.beat = t < T_BEAT * 0.4 ? t / (T_BEAT * 0.4) : t < T_BEAT * 0.55 ? 1 : clamp01(1 - (t - T_BEAT * 0.55) / (T_BEAT * 0.45));
      if (was < 1 && p.beat >= 1 && p.loose) {
        this.rows.push(p.loose);
        p.loose = null;
        sfx('step');
        if (!this.demoed) this.say(X.say.badi);
        if (this.rows.length >= this.goal) this.finish();
        this.sync();
      }
      if (t >= T_BEAT) this.end();
    }
  }
}
