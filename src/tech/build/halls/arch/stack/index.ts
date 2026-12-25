// ★ arch-build 「아치 쌓기」 — 둘째 구역 북쪽 벽 앞의 아치 쌓기 마당(겉모습) + 전용 장면 체험.
// 다섯 단계(창 위 고르기): 1 받침과 홍예틀 세우기 · 2 쐐기 꼴 돌을 양쪽에서 쌓기 · 3 이맛돌 끼우기 · 4 홍예틀 빼기 · 5 같은 폭에서 보와 견주기.
// 쉬움/보통, 「시범 보기」(1~4단계를 차례로 보여 주고 끝에 성공 글).
// 실패: 돌부터 올림(틀 없음) · 맨 위부터 쌓음 · 한쪽만 쌓음 · 맨 위 가운데에 먼저 놓음 · 이맛돌 없이 틀 빼기 · 아주 얇은 받침(네 곳 꺾임) · 네모난 돌.
// 조금 얇은 받침은 세 곳이 벌어지지만 서 있다(알림). 버팀벽·옆 아치를 더하면 얇은 받침에서도 선다.
// 반응은 모두 조용히(돌이 미끄러지거나 내려앉아 돌 사이가 벌어지는 데까지). 힘의 길은 붉은 화살표(짐 → 이맛돌 → 쐐기 꼴 돌 → 받침 → 땅).
// 계산은 sim.ts, 모형은 models.ts, 장면은 scene.ts, 글은 data.ts 의 STACK. 꼬리표 「체험용 숫자예요」「단순하게 그린 모형이에요」.
// 개발 중에는 window.__archStack 으로 상태를 읽고(검증 스크립트), fast 로 시간을 빠르게 돌린다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, ensureCss, el, resultLine, photosInto, holdLamp, light, wedgeGeo, tag, pushPair2d, pullPair2d, B_COLOR, PUSH } from '../common';
import { STACK, UI, FORCE, fill } from '../data';
import type { Slot } from '../zone';
import { YARD_X, YARD_FRONT, YARD_W } from '../zone';
import { buildStackScene, ORIGIN, type StackScene } from './scene';
import { Y0, BEAM_X } from './models';
import { N_STONES, KEY, R_IN, THICK, STEP, canPlace, nextSlot, outcome, gaugeOf, slotOf, stoneOf, type AbutKind, type Shape, type Brace, type Outcome } from './sim';
import { noteEl } from '../../../../shared/note';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

const F = STACK;
type Stage = 0 | 1 | 2 | 3 | 4;

/** 아치 쌓기 마당 겉모습 + 전시대 */
export function buildStackYard(c: Ctx, s: Slot): Part {
  const M = c.M;
  const yx = YARD_X;
  const back = -12.6;
  const zc = (back + YARD_FRONT) / 2 - 0.2;
  const g = new THREE.Group();
  // 마당 가장자리 돌(낮은 연석) — 앞쪽은 들어가는 자리라 가운데를 비운다
  const curb = (w: number, d: number, x: number, z: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), M.stoneDark);
    m.position.set(x, 0.08, z);
    g.add(m);
  };
  curb(0.22, 4.4, yx - YARD_W / 2, back + 2.3);
  curb(0.22, 4.4, yx + YARD_W / 2, back + 2.3);
  curb(2.2, 0.22, yx - YARD_W / 2 + 1.1, YARD_FRONT + 0.1);
  curb(2.2, 0.22, yx + YARD_W / 2 - 1.1, YARD_FRONT + 0.1);
  // 다 쌓은 아치(받침 + 쐐기 꼴 돌 아홉 + 이맛돌) — 크게
  const S = 1.35;
  const ax = yx - 0.6;
  const az = zc;
  const archG: THREE.BufferGeometry[] = [];
  for (let i = 0; i < N_STONES; i++) {
    const a0 = Math.PI - (i + 1) * STEP;
    const w = wedgeGeo(R_IN * S, (R_IN + THICK) * S, a0, a0 + STEP, 0.6, 0.014, 6);
    w.translate(ax, Y0 * S, az);
    if (i !== KEY) archG.push(w);
    else {
      const k = new THREE.Mesh(w, M.stoneLight);
      g.add(k);
    }
  }
  for (const gg of archG) g.add(new THREE.Mesh(gg, M.stone));
  for (const sx of [-1, 1]) {
    const ab = new THREE.Mesh(new THREE.BoxGeometry(0.95 * S, Y0 * S, 0.9), M.stoneDark);
    ab.position.set(ax + sx * (R_IN * S - 0.06 + (0.95 * S) / 2), (Y0 * S) / 2, az);
    g.add(ab);
  }
  // 옆에 세워 둔 홍예틀(나무, 아직 쓰기 전)
  {
    const fx = yx + 2.45;
    const rim = new THREE.Mesh(wedgeGeo(0.82, 0.92, 0, Math.PI, 0.08, 0, 18, false), M.wood);
    rim.position.set(fx, 0.62, back + 1.15);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.1), M.wood);
    tie.position.set(fx, 0.6, back + 1.15);
    g.add(rim, tie);
    for (const dx of [-0.75, 0, 0.75]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.08), M.woodDark);
      leg.position.set(fx + dx, 0.29, back + 1.15);
      g.add(leg);
    }
    for (let k = 1; k < 6; k++) {
      const a = (Math.PI * k) / 6;
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 5), M.wood);
      sp.rotation.z = a - Math.PI / 2;
      sp.position.set(fx + Math.cos(a) * 0.4, 0.62 + Math.sin(a) * 0.4, back + 1.15);
      g.add(sp);
    }
  }
  // 쌓으려고 놓아 둔 쐐기 꼴 돌 더미
  for (let i = 0; i < 5; i++) {
    const w = new THREE.Mesh(wedgeGeo(0.55, 0.85, Math.PI / 2 - 0.17, Math.PI / 2 + 0.17, 0.4, 0, 3), i === 4 ? M.stoneLight : M.stone);
    w.position.set(yx + 1.9 + (i % 3) * 0.42, -0.55 + Math.floor(i / 3) * 0.3, back + 3.15);
    w.rotation.y = 0.2;
    g.add(w);
  }
  g.traverse((o) => o.updateMatrix());
  c.statics.add(g);
  // 마당 이름(북쪽 벽)
  const t = tag(F.yardTag, 0.15, B_COLOR);
  t.position.set(yx, 3.3, -12.86);
  t.name = 'arch:yardTag';
  c.kit.root.add(t);
  c.kit.collider.addBox(yx, (back + YARD_FRONT) / 2 - 0.05, YARD_W / 2 + 0.05, (YARD_FRONT - back) / 2 + 0.05);
  // (빛 기둥(cone)은 위에서 보면 마당 둘레에 점선 고리처럼 보여 두지 않는다)
  light(c, [yx, 4.9, YARD_FRONT + 1.6], [ax, 1.0, az], { intensity: 210, angle: 0.5, shadow: true });

  const scene = buildStackScene(c);
  c.kit.root.add(scene.group);
  const exp = new StackExp(scene);
  // 체험 장면의 빛이 켜진 상태의 그림 프로그램을 미리 지어 둔다(처음 열 때 멈칫하지 않게).
  // compileAsync 는 그리기 차례를 막지 않는다. 그 사이 장면을 잠깐 보이게 두되 화면 밖(z 110)이라 보이지 않는다.
  let warmed = false;
  const warm = (): void => {
    if (warmed || scene.group.visible) return;
    warmed = true;
    scene.group.visible = true;
    const r = c.kit.renderer as THREE.WebGLRenderer & { compileAsync?: (o: THREE.Object3D, cam: THREE.Camera, s?: THREE.Object3D) => Promise<unknown> };
    const done = (): void => {
      if (!exp.isOpen()) scene.group.visible = false;
    };
    try {
      if (r.compileAsync) r.compileAsync(c.kit.scene, c.kit.camera).then(done, done);
      else done();
    } catch {
      done();
    }
  };
  setTimeout(warm, 1800);
  c.kit.station({ id: F.id, title: F.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.6, verb: F.verb, experience: exp, desc: F.desc });
  return {
    update(dt, tt) {
      if (scene.group.visible) scene.update(dt, tt);
    },
    dispose() {
      exp.exit();
    }
  };
}

interface Ui {
  res: ReturnType<typeof resultLine>;
  tip: HTMLElement;
  btns: Record<string, HTMLButtonElement>;
  slots: Map<number, HTMLButtonElement>;
}

type Timer = { at: number; fn: () => void };

class StackExp implements Experience {
  private x: ExperienceCtx | null = null;
  private host: HTMLElement | null = null;
  private hud: HTMLCanvasElement | null = null;
  private hudWrap: HTMLElement | null = null;
  private hudBox: Element | null = null;
  private hudT = 0;
  private stageSeg: HTMLElement | null = null;
  private resultBox: HTMLElement | null = null;
  private ui: Ui | null = null;
  private stage: Stage = 0;
  private easy = true;
  private done = [false, false, false, false, false];
  private demo = false;
  private t = 0;
  private timers: Timer[] = [];
  // 쌓기 상태
  private abut = false;
  private frame = false;
  private placed: boolean[] = new Array(N_STONES).fill(false);
  private kind: AbutKind = 0;
  private shape: Shape = 'wedge';
  private brace: Brace = 0;
  private load = 0;
  private gauge = -1;
  private last: Outcome | '' = '';
  private busy = false;
  private pulledEarly = false;
  private filled = false;
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private s: StackScene) {
    if (import.meta.env.DEV) (window as unknown as { __archStack?: StackExp }).__archStack = this;
  }

  // ───── 검증용 상태 ─────
  state(): Record<string, unknown> {
    const r = this.s.rig;
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      demo: this.demo,
      abut: this.abut,
      frame: this.frame,
      placed: [...this.placed],
      kind: this.kind,
      shape: this.shape,
      brace: this.brace,
      load: this.load,
      gauge: this.gauge,
      outcome: this.last,
      react: r.react,
      reactK: +r.reactK.toFixed(2),
      frameK: +r.frameK.toFixed(2),
      busy: this.busy,
      kind_: this.ui?.res.kind() ?? '',
      text: this.ui?.res.el.textContent ?? '',
      tip: this.ui?.tip.textContent ?? '',
      result: this.resultBox?.textContent ?? ''
    };
  }

  isOpen(): boolean {
    return !!this.x;
  }
  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    holdLamp(x.kit.root, true);
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(F.title, F.line);
    p.choices(F.levels, (i) => {
      this.easy = i === 0;
      this.render();
    });
    const seg = p.choices(F.stages, (i) => {
      this.stage = i as Stage;
      this.render();
    });
    this.stageSeg = seg.el;
    this.host = el('div');
    p.body.appendChild(this.host);
    const row = el('div', 'ar-row');
    const demoB = el('button', 'mk-btn', UI.demo);
    demoB.type = 'button';
    demoB.dataset.k = 'demo';
    demoB.addEventListener('click', () => this.startDemo());
    const resetB = el('button', 'mk-btn', UI.reset);
    resetB.type = 'button';
    resetB.dataset.k = 'resetAll';
    resetB.addEventListener('click', () => this.resetAll());
    row.append(demoB, resetB);
    p.body.appendChild(row);
    this.resultBox = el('div');
    p.body.appendChild(this.resultBox);
    p.text(F.desc);
    const notes = el('p', 'mk-exp-note');
    notes.append(noteEl('simple'), ' ', noteEl('exp'), ' ', noteEl('size'));
    p.body.appendChild(notes);
    p.text(F.also, 'mk-exp-note');
    p.text(F.more, 'mk-exp-note');
    photosInto(p.body, F.id);
    // 화면 위 계기(힘의 색 범례·받침 벌어짐·단계)
    this.hudWrap = el('div');
    Object.assign(this.hudWrap.style, {
      position: 'absolute',
      // 넓은 화면에서는 오른쪽 체험 창을 뺀 칸의 가운데(창과 겹치지 않게)
      left: window.innerWidth < 700 ? '50%' : 'max(290px, calc(50% - 190px))',
      top: window.innerWidth < 700 ? '118px' : '12px',
      transform: 'translateX(-50%)',
      width: 'min(560px, 94vw)',
      padding: '6px 8px',
      borderRadius: '12px',
      background: 'rgba(28,20,14,.86)',
      border: '1px solid rgba(208,138,58,.6)',
      pointerEvents: 'none'
    });
    this.hud = el('canvas');
    this.hud.width = 1120;
    this.hud.height = 150;
    Object.assign(this.hud.style, { width: '100%', display: 'block' });
    this.hudWrap.appendChild(this.hud);
    x.layer.appendChild(this.hudWrap);
    this.hudBox = p.body.closest('.mk-exp');
    this.stage = 0;
    this.easy = true;
    this.resetState();
    this.render();
  }

  exit(): void {
    if (!this.x) return;
    holdLamp(this.x.kit.root, false);
    this.s.group.visible = false;
    this.hudWrap?.remove();
    this.hudWrap = this.hud = null;
    this.x = null;
    this.host = null;
    this.ui = null;
    this.resultBox = null;
    this.demo = false;
    this.timers = [];
    this.s.rig.resetAll();
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const o = ORIGIN;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.75 : 1.3;
    // 넓은 화면은 오른쪽 창에 가리지 않게 과녁을 조금 오른쪽에 둔다(아치가 보이는 칸 가운데에 오게)
    const side = asp >= 1.3 ? 0.35 : 0;
    const beam = this.stage === 4;
    // 5단계는 아치(−2 ~ 2)와 보(BEAM_X ± 1.3)를 함께 담는다
    const tgt: [number, number, number] = [o.x + (beam ? (BEAM_X - 0.7) / 2 + side * 1.9 : side), Y0 + 0.45, o.z];
    if (asp < 0.7) tgt[1] -= 0.75;
    const dist = beam ? 9.8 : asp < 0.7 ? 5.6 : 5.3;
    x.focus({ pos: [tgt[0] + 0.2 * k, tgt[1] + 1.0 * k, tgt[2] + dist * k], target: tgt }, 0.8);
    x.setOrbitLimits(2.0, 12);
  }

  // ───── 상태 ─────

  private resetState(): void {
    this.abut = false;
    this.frame = false;
    this.placed.fill(false);
    this.load = 0;
    this.gauge = -1;
    this.last = '';
    this.busy = false;
    this.pulledEarly = false;
    this.timers = [];
    this.s.rig.resetAll();
  }

  private resetAll(): void {
    this.demo = false;
    this.resetState();
    this.done = [false, false, false, false, false];
    this.stage = 0;
    this.stageSeg?.querySelectorAll('button').forEach((b, i) => b.classList.toggle('is-on', i === 0));
    if (this.resultBox) this.resultBox.innerHTML = '';
    this.render(false);
  }

  /** 앞 단계를 안 했으면 바른 값으로 채운다 */
  private prefill(): boolean {
    let f = false;
    if (this.stage >= 1 && !(this.abut && this.frame)) {
      this.abut = this.frame = true;
      f = true;
    }
    if (this.stage >= 2 && this.placed.some((v, i) => i !== KEY && !v)) {
      for (let i = 0; i < N_STONES; i++) if (i !== KEY) this.placed[i] = true;
      f = true;
    }
    if (this.stage >= 3 && !this.placed[KEY]) {
      this.placed[KEY] = true;
      f = true;
    }
    return f;
  }

  private after(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }

  // ───── 화면 짓기 ─────

  private stageLabels(): void {
    this.stageSeg?.querySelectorAll('button').forEach((b, i) => {
      b.textContent = this.done[i] ? `${F.stages[i]} · ${F.stageDone}` : F.stages[i]!;
    });
  }

  private slotName(i: number): string {
    if (i === KEY) return F.s2.keySlot;
    const { side, k } = slotOf(i);
    return side === 'L' ? F.s2.left[k]! : F.s2.right[k]!;
  }

  private render(withView = true): void {
    const h = this.host;
    if (!h || !this.x) return;
    h.innerHTML = '';
    this.demo = false;
    this.timers = [];
    this.busy = false;
    const rig = this.s.rig;
    if (this.easy && this.stage <= 3) {
      this.kind = 0;
      this.shape = 'wedge';
      this.brace = 0;
    }
    if (this.stage === 4) {
      this.kind = 0;
      this.shape = 'wedge';
      this.brace = 0;
    }
    rig.setKind(this.kind);
    rig.setShape(this.shape);
    rig.brace = this.brace;
    this.filled = this.prefill();
    this.pulledEarly = false;
    this.gauge = -1;
    this.last = '';
    rig.beamOn = false;
    rig.forceOn = false;
    rig.loadLevel = 0;
    rig.blinkStone = -1;
    if (this.stage === 3) this.frame = true;
    rig.snap(this.abut, this.stage === 4 ? false : this.frame, this.placed, this.placed[KEY]!);
    if (this.stage === 4) {
      this.frame = false;
      rig.startReact('stand');
      rig.reactK = 1;
      rig.forceOn = true;
      rig.beamOn = true;
      this.load = 0;
      this.gauge = 0;
    }
    const S = [F.s1, F.s2, F.s3, F.s4, F.s5][this.stage]!;
    const btns: Record<string, HTMLButtonElement> = {};
    h.appendChild(el('div', 'ar-sec', S.title));
    h.appendChild(el('p', '', S.how));
    h.appendChild(el('p', 'mk-exp-note', this.easy ? S.easy : S.normal));
    const ctl = el('div');
    h.appendChild(ctl);
    const tip = el('div', 'ar-tip');
    h.appendChild(tip);
    const res = resultLine(h);
    const ui: Ui = { res, tip, btns, slots: new Map() };
    this.ui = ui;
    if (this.filled && this.stage > 0) h.insertBefore(el('p', 'mk-exp-note', F.filled), ctl);
    const mk = (key: string, label: string, on: () => void, parent: HTMLElement, cls = 'mk-btn'): HTMLButtonElement => {
      const b = el('button', cls, label);
      b.type = 'button';
      b.dataset.k = key;
      b.addEventListener('click', () => {
        if (this.demo) this.stopDemo();
        on();
        this.paint();
      });
      parent.appendChild(b);
      btns[key] = b;
      return b;
    };
    const seg = (title: string, labels: string[], cur: number, onPick: (i: number) => void, key: string): void => {
      ctl.appendChild(el('div', 'ar-sec', title));
      const row = el('div', 'ar-pick');
      labels.forEach((l, i) => {
        const b = mk(`${key}${i}`, l, () => {
          onPick(i);
          row.querySelectorAll('button').forEach((q, j) => q.classList.toggle('sel', j === i));
        }, row, i === cur ? 'sel' : '');
        void b;
      });
      ctl.appendChild(row);
    };
    if (this.stage === 0) {
      if (!this.easy) {
        seg(F.s1.abutTitle, F.s1.abuts, this.kind, (i) => {
          this.kind = i as AbutKind;
          rig.setKind(this.kind);
        }, 'abut');
      }
      const row = el('div', 'ar-row');
      ctl.appendChild(row);
      mk('placeAbut', F.s1.placeAbut, () => this.placeAbut(), row);
      mk('placeFrame', F.s1.placeFrame, () => this.placeFrame(), row);
      const row2 = el('div', 'ar-row');
      ctl.appendChild(row2);
      mk('stoneFirst', F.s1.stoneFirst, () => this.stoneFirst(), row2);
    } else if (this.stage === 1) {
      if (!this.easy) {
        seg(F.s2.shapeTitle, F.s2.shapes, this.shape === 'wedge' ? 0 : 1, (i) => {
          this.shape = i === 0 ? 'wedge' : 'square';
          rig.setShape(this.shape);
          ui.tip.textContent = this.shape === 'square' ? F.s2.square : '';
        }, 'shape');
      }
      // 아치 꼴로 놓은 자리 단추: 맨 위 가운데 / 넷째 / 셋째 / 둘째 / 맨 아래
      const grid = el('div', 'ar-arch');
      ctl.appendChild(grid);
      const cell = (i: number | null): void => {
        if (i === null) {
          grid.appendChild(el('span', 'gap'));
          return;
        }
        const b = mk(`slot${i}`, this.slotName(i), () => this.putStone(i), grid, '');
        ui.slots.set(i, b);
      };
      cell(null);
      cell(KEY);
      cell(null);
      for (let k = 3; k >= 0; k--) {
        cell(stoneOf('L', k));
        cell(null);
        cell(stoneOf('R', k));
      }
      const row = el('div', 'ar-row');
      ctl.appendChild(row);
      mk('clearStones', UI.reset, () => {
        for (let i = 0; i < N_STONES; i++) this.placed[i] = false;
        rig.snap(true, true, this.placed, false);
        ui.res.set('', '');
      }, row);
    } else if (this.stage === 2) {
      const row = el('div', 'ar-row');
      ctl.appendChild(row);
      mk('key', F.s3.key, () => this.putKey(), row, 'mk-btn mk-btn-primary');
      mk('pullEarly', F.s3.pullEarly, () => this.pullEarly(), row);
      const row2 = el('div', 'ar-row');
      ctl.appendChild(row2);
      mk('again', F.s4.again, () => this.frameAgain(), row2);
      mk('goNext', F.s3.goNext, () => this.goNext(), row2);
    } else if (this.stage === 3) {
      if (!this.easy) {
        seg(F.s1.abutTitle, F.s1.abuts, this.kind, (i) => {
          this.kind = i as AbutKind;
          rig.setKind(this.kind);
          this.frameAgain();
        }, 'abut');
        seg(F.s2.shapeTitle, F.s2.shapes, this.shape === 'wedge' ? 0 : 1, (i) => {
          this.shape = i === 0 ? 'wedge' : 'square';
          rig.setShape(this.shape);
          this.frameAgain();
        }, 'shape');
        seg(F.s4.braceTitle, F.s4.braces, this.brace, (i) => {
          this.brace = i as Brace;
          rig.brace = this.brace;
          this.frameAgain();
        }, 'brace');
      }
      const row = el('div', 'ar-row');
      ctl.appendChild(row);
      mk('pull', F.s4.pull, () => this.pull(), row, 'mk-btn mk-btn-primary');
      mk('again', F.s4.again, () => this.frameAgain(), row);
      ctl.appendChild(el('p', 'mk-exp-note', F.s4.path));
    } else {
      seg(F.s5.load, F.s5.loads, this.load, (i) => this.setLoad(i), 'load');
      ctl.appendChild(el('p', 'mk-exp-note', F.s5.archNote));
    }
    this.stageLabels();
    this.paint();
    this.drawHud();
    if (withView) this.view();
  }

  // ───── 1단계 ─────

  private placeAbut(): void {
    if (this.abut) return;
    this.abut = true;
    this.s.rig.abutTo = 1;
    this.check1();
  }

  private placeFrame(): void {
    const u = this.ui!;
    if (this.frame) return;
    if (!this.abut) {
      u.res.set('bad', F.s1.failNoAbut);
      return;
    }
    this.frame = true;
    this.s.rig.frameTo = 1;
    this.check1();
  }

  private check1(): void {
    if (this.abut && this.frame) this.after(0.9, () => this.succeed(0, F.s1.ok));
  }

  private stoneFirst(): void {
    if (this.frame || this.busy) return;
    const rig = this.s.rig;
    this.busy = true;
    rig.stoneTo[0] = 1;
    this.after(0.5, () => {
      rig.startReact('noFrame', 0);
      this.ui?.res.set('bad', F.s1.failNoFrame);
    });
    this.after(2.9, () => {
      rig.clearReact();
      rig.stoneK[0] = rig.stoneTo[0] = 0;
      this.busy = false;
    });
  }

  // ───── 2단계 ─────

  private putStone(i: number): void {
    const u = this.ui!;
    if (this.busy || this.placed[i]) return;
    const rig = this.s.rig;
    const r = canPlace(this.placed, i);
    if (r.ok) {
      this.placed[i] = true;
      rig.stoneTo[i] = 1;
      u.res.set('', '');
      if (this.placed.filter((v, j) => v && j !== KEY).length === 8) this.after(0.55, () => this.succeed(1, F.s2.ok));
      return;
    }
    if (r.why === 'key') {
      u.slots.get(i)?.classList.add('bad');
      u.res.set('bad', F.s2.failKey);
      this.after(1.2, () => u.slots.get(i)?.classList.remove('bad'));
      return;
    }
    this.busy = true;
    u.slots.get(i)?.classList.add('bad');
    rig.stoneTo[i] = 1;
    this.after(0.5, () => {
      if (r.why === 'top') {
        rig.startReact('top', i, r.slideTo ?? -1);
        u.res.set('bad', F.s2.failTop);
      } else {
        rig.startReact('oneSide', i);
        u.res.set('bad', F.s2.failOneSide);
      }
    });
    this.after(2.3, () => {
      rig.clearReact();
      rig.stoneK[i] = rig.stoneTo[i] = 0;
      u.slots.get(i)?.classList.remove('bad');
      this.busy = false;
    });
  }

  // ───── 3단계 ─────

  private putKey(): void {
    if (this.placed[KEY] || this.busy) return;
    if (!this.frame) this.frameAgain();
    this.placed[KEY] = true;
    this.s.rig.stoneTo[KEY] = 1;
    this.after(0.6, () => this.succeed(2, F.s3.ok));
  }

  private pullEarly(): void {
    const u = this.ui!;
    if (this.placed[KEY] || !this.frame || this.busy) return;
    const rig = this.s.rig;
    this.busy = true;
    this.frame = false;
    this.pulledEarly = true;
    rig.frameTo = 0;
    this.after(0.35, () => {
      rig.startReact('noKey');
      u.res.set('bad', F.s3.failNoKey);
    });
    this.after(2.2, () => (this.busy = false));
  }

  private frameAgain(): void {
    const rig = this.s.rig;
    this.timers = [];
    this.busy = false;
    this.frame = true;
    this.pulledEarly = false;
    rig.frameTo = 1;
    rig.clearReact();
    rig.forceOn = false;
    this.gauge = -1;
    this.last = '';
    this.ui?.res.set('', '');
    if (this.stage === 3 && this.ui) this.ui.tip.textContent = '';
  }

  private goNext(): void {
    if (!this.placed[KEY]) {
      this.ui?.res.set('bad', F.s3.failNext);
      return;
    }
    this.stage = 3;
    this.stageSeg?.querySelectorAll('button').forEach((b, i) => b.classList.toggle('is-on', i === 3));
    this.render();
  }

  // ───── 4단계 ─────

  private pull(): void {
    if (!this.frame || this.busy) return;
    const rig = this.s.rig;
    const u = this.ui!;
    this.busy = true;
    this.frame = false;
    rig.frameTo = 0;
    const o = outcome(this.kind, this.shape, this.brace);
    this.after(0.4, () => {
      rig.startReact(o);
      if (o === 'stand' || o === 'wall' || o === 'arch2' || o === 'thin') rig.forceOn = true;
    });
    this.after(1.6, () => {
      this.busy = false;
      this.last = o;
      this.gauge = gaugeOf(o);
      if (o === 'stand') this.succeed(3, F.s4.okThick);
      else if (o === 'wall') this.succeed(3, F.s4.okWall);
      else if (o === 'arch2') this.succeed(3, F.s4.okArch);
      else if (o === 'thin') {
        u.res.set('info', F.s4.okThin);
        u.tip.textContent = F.s4.retry;
      } else {
        u.res.set('bad', o === 'very' ? F.s4.failVery : F.s4.failSquare);
        u.tip.textContent = F.s4.retry;
      }
    });
  }

  // ───── 5단계 ─────

  private setLoad(i: number): void {
    this.load = i;
    this.s.rig.loadLevel = i;
    const u = this.ui!;
    if (i >= 2) {
      u.tip.textContent = F.s5.crack;
      this.succeed(4, F.s5.ok);
    } else {
      u.tip.textContent = '';
      u.res.set('', '');
    }
  }

  // ───── 성공·결과 ─────

  private succeed(stage: number, text: string): void {
    this.ui?.res.set('ok', text);
    if (this.demo) return;
    this.done[stage] = true;
    this.stageLabels();
    this.showResult();
  }

  private showResult(): void {
    const b = this.resultBox;
    if (!b || !this.done.every(Boolean)) return;
    if (b.childElementCount) return;
    const d = el('div', 'ar-res ok');
    d.append(el('b', '', F.resultTitle), el('br'), F.result);
    b.appendChild(d);
  }

  // ───── 시범 ─────

  private startDemo(): void {
    this.stage = 0;
    this.stageSeg?.querySelectorAll('button').forEach((b, i) => b.classList.toggle('is-on', i === 0));
    this.easy = true;
    this.resetState();
    this.render();
    this.demo = true;
    const rig = this.s.rig;
    const u = this.ui!;
    const T = (sec: number, fn: () => void): void => this.after(sec, () => this.demo && fn());
    T(0.1, () => {
      u.tip.textContent = F.demo[0]!;
      this.abut = true;
      rig.abutTo = 1;
    });
    T(1.1, () => {
      this.frame = true;
      rig.frameTo = 1;
    });
    const order = [0, 8, 1, 7, 2, 6, 3, 5];
    T(2.5, () => (u.tip.textContent = F.demo[1]!));
    order.forEach((i, k) =>
      T(2.7 + k * 0.55, () => {
        this.placed[i] = true;
        rig.stoneTo[i] = 1;
      })
    );
    const tk = 2.7 + order.length * 0.55 + 0.4;
    T(tk, () => {
      u.tip.textContent = F.demo[2]!;
      this.placed[KEY] = true;
      rig.stoneTo[KEY] = 1;
    });
    T(tk + 1.0, () => {
      u.tip.textContent = F.demo[3]!;
      this.frame = false;
      rig.frameTo = 0;
    });
    T(tk + 1.5, () => {
      rig.startReact('stand');
      rig.forceOn = true;
    });
    T(tk + 2.8, () => {
      this.demo = false;
      this.gauge = 0;
      this.last = 'stand';
      u.res.set('ok', F.demoDone);
    });
  }

  private stopDemo(): void {
    if (!this.demo) return;
    this.demo = false;
    this.timers = [];
    this.render(false);
  }

  // ───── 매 틀 ─────

  update(dt0: number, t0: number): void {
    if (!this.x || !this.ui) return;
    const dt = Math.min(0.05, dt0) * this.fast;
    this.t += dt;
    if (this.timers.length) {
      const due = this.timers.filter((q) => q.at <= this.t);
      this.timers = this.timers.filter((q) => q.at > this.t);
      for (const q of due) q.fn();
    }
    const sub = Math.max(1, Math.ceil(this.fast));
    for (let i = 0; i < sub; i++) this.s.update(dt / sub, t0);
    this.paint();
    this.hudT -= dt0;
    if (this.hudT <= 0) {
      this.hudT = 0.25;
      this.drawHud();
      this.placeHud();
    }
  }

  /** 좁은 화면: 창이 아래에 있으면 계기를 창 바로 위로 내려 모형을 가리지 않게 */
  private placeHud(): void {
    const wrap = this.hudWrap;
    const box = this.hudBox?.getBoundingClientRect();
    if (!wrap || !box) return;
    if (window.innerWidth >= 700 || box.top < window.innerHeight * 0.3) {
      wrap.style.top = window.innerWidth < 700 ? '118px' : '12px';
      return;
    }
    wrap.style.top = `${Math.max(118, box.top - wrap.offsetHeight - 10)}px`;
  }

  /** 단추 모양(놓인 돌·반짝임·쓸 수 없음) */
  private paint(): void {
    const u = this.ui;
    if (!u) return;
    const b = u.btns;
    const blink = (key: string | null): void => {
      for (const [k, v] of Object.entries(b)) v.classList.toggle('ar-blink', this.easy && !this.demo && k === key);
    };
    const rig = this.s.rig;
    rig.blinkStone = -1;
    if (this.stage === 0) {
      if (b.stoneFirst) b.stoneFirst.disabled = this.frame;
      blink(!this.abut ? 'placeAbut' : !this.frame ? 'placeFrame' : null);
    } else if (this.stage === 1) {
      const nx = nextSlot(this.placed);
      for (const [i, btn] of u.slots) {
        btn.classList.toggle('fill', this.placed[i]!);
        btn.classList.toggle('ar-blink', this.easy && !this.demo && i === nx && !this.busy);
      }
      if (this.easy && !this.busy && nx >= 0) {
        rig.blinkStone = nx;
        const want = fill(F.s2.next, { 자리: this.slotName(nx) });
        if (u.tip.textContent !== want) u.tip.textContent = want;
      } else if (this.easy && nx < 0 && u.tip.textContent?.startsWith(F.s2.next.split('{')[0]!)) u.tip.textContent = '';
      blink(null);
    } else if (this.stage === 2) {
      if (b.again) b.again.style.display = this.pulledEarly ? '' : 'none';
      if (b.pullEarly) b.pullEarly.disabled = this.placed[KEY]! || !this.frame;
      if (b.key) b.key.disabled = this.placed[KEY]!;
      blink(!this.placed[KEY] ? 'key' : 'goNext');
    } else if (this.stage === 3) {
      if (b.pull) b.pull.disabled = !this.frame || this.busy;
      if (b.again) b.again.disabled = this.frame;
      blink(this.frame ? 'pull' : null);
    } else blink(this.load < 2 ? 'load2' : null);
  }

  // ───── 화면 위 계기 ─────

  private drawHud(): void {
    const cv = this.hud;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    const W = cv.width;
    const H = cv.height;
    g.clearRect(0, 0, W, H);
    // 왼쪽: 힘의 색 범례(마주 보는 붉은 화살표 = 눌려요, 벌어지는 푸른 화살표 = 당겨져요)
    pushPair2d(g, 70, 44, 6, 40, css(PUSH), 7);
    g.font = `800 30px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = '#ff7a5c';
    g.fillText(FORCE.push, 142, 46);
    pullPair2d(g, 70, 108, 6, 40, '#5c9cff', 7);
    g.fillStyle = '#7fb4ff';
    g.fillText(FORCE.pull, 142, 110);
    // 가운데: 받침 벌어짐 칸 셋
    const H2 = F.hud;
    g.fillStyle = '#f3e6d4';
    g.font = `800 28px ${FONT}`;
    g.fillText(H2.spread, 300, 34);
    const bw = 190;
    H2.marks.forEach((m, i) => {
      const x = 300 + i * (bw + 12);
      const on = this.gauge === i;
      g.fillStyle = on ? (i === 0 ? 'rgba(80,190,110,.9)' : i === 1 ? 'rgba(230,170,50,.92)' : 'rgba(210,110,40,.95)') : 'rgba(255,255,255,.1)';
      roundRect(g, x, 62, bw, 70, 14);
      g.fill();
      g.fillStyle = on ? '#1b120a' : '#e8dccb';
      g.font = `800 28px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(m, x + bw / 2, 98);
      g.textAlign = 'left';
    });
    // 오른쪽 위: 단계
    g.fillStyle = '#d8b07a';
    g.font = `800 26px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(fill(H2.stage, { 단계: this.stage + 1 }), W - 12, 34);
    g.textAlign = 'left';
  }
}

void YARD_FRONT;
