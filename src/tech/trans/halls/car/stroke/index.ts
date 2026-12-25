// ★ car-four-stroke 「4행정 순서 맞추기」 — 첫째 구역 북쪽 벽의 엔진 시험실(겉모습) + 전용 장면 체험.
// 네 단계(창 위 고르기): 1 행정 카드 놓기 · 2 밸브 정하기 · 3 압축 끝에 점화 · 4 두 바퀴 돌리기. 쉬움/보통, 「시범 보기」(끝에 성공 글).
// 실패 다섯 가지(차례 틀림 / 흡입 때 흡기 밸브 닫힘 / 압축·폭발 때 밸브 열림(압력이 샘) / 점화가 이르거나 늦음 / 배기 때 배기 밸브 닫힘)마다
// 까닭 글 + 모형 반응(붉은 고리·붉은 화살표·기체 점이 새거나 갇힘·크랭크 되밀림·멈춤)과 화면 위 계기의 붉은 칸.
// 계산은 sim.ts, 모형은 models.ts, 장면은 scene.ts, 글은 data.ts 의 FOUR. 꼬리표 「이상적인 순서를 그린 모형이에요」「체험용 숫자예요」.
// 개발 중에는 window.__carStroke 로 상태를 읽고(검증 스크립트), fast 로 시간을 빠르게 돌린다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, canvasTex, ensureCss, el, resultLine, photosInto, A_COLOR, CAR_COLOR, MIX, BURN, SPENT } from '../common';
import { FOUR, IDEAL, UI, fill } from '../data';
import type { Slot } from '../zone';
import { BOOTH_FRONT, BOOTH_W } from '../zone';
import { buildStrokeScene, ORIGIN, SCALE, CRANK_Y, type StrokeScene } from './scene';
import { Cycle } from './sim';
import type { StrokePart, Valve } from './models';
import { noteEl } from '../../../../shared/note';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

const F = FOUR;
type Stage = 0 | 1 | 2 | 3;
type Mode = 'idle' | 'turn' | 'run' | 'kick' | 'goto';
const RIGHT: Valve[] = ['in', 'shut', 'shut', 'ex'];
/** 점화 구간(압축 행정의 마지막 15분의 1 — 체험용 숫자, R-01) */
const WIN: [number, number] = [348, 360];
const D2R = Math.PI / 180;

/** 엔진 시험실 겉모습 + 전시대 */
export function buildStrokeBooth(c: Ctx, s: Slot): Part {
  const bx = s.pos[0];
  const back = -13 + 0.06;
  const front = BOOTH_FRONT;
  const W = BOOTH_W;
  const Hh = 3.4;
  const D = front - back;
  const M = c.M;
  const facade = new THREE.Group();
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = M.block): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    facade.add(m);
  };
  // 옆 벽(블록)·지붕 판·앞 아래 벽·가운데 강철 문
  for (const sx of [-1, 1]) box(0.3, Hh, D, bx + (sx * (W - 0.3)) / 2, Hh / 2, (front + back) / 2);
  box(W + 0.3, 0.2, D + 0.3, bx, Hh + 0.1, (front + back) / 2 + 0.05, M.steelDark);
  const dw = 1.4;
  const side = (W - 0.6 - dw) / 2;
  for (const sx of [-1, 1]) box(side, 0.95, 0.3, bx + sx * (dw / 2 + side / 2), 0.475, front - 0.15);
  box(W - 0.6, Hh - 2.75, 0.3, bx, 2.75 + (Hh - 2.75) / 2, front - 0.15);
  box(dw, 2.4, 0.08, bx, 1.2, front - 0.1, M.steel);
  box(0.05, 0.3, 0.06, bx + dw / 2 - 0.15, 1.1, front - 0.04, M.chrome);
  // 문 위 노랑·검정 경고 띠
  for (let i = 0; i < 7; i++) box(dw / 7, 0.12, 0.04, bx - dw / 2 + dw / 14 + (i * dw) / 7, 2.5, front - 0.04, i % 2 ? M.rubber : M.yellow);
  // 창(양옆, 안이 보이는 유리) + 창틀
  const winGlass = c.P.get('car:boothGlass', () => new THREE.MeshStandardMaterial({ color: 0x9fc4dc, metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.28, depthWrite: false }));
  for (const sx of [-1, 1]) {
    const wx = bx + sx * (dw / 2 + side / 2);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(side - 0.1, 1.7), winGlass);
    g.position.set(wx, 0.95 + 0.9, front - 0.12);
    facade.add(g);
    box(side, 0.06, 0.32, wx, 0.98, front - 0.15, M.steelDark);
    box(0.06, 1.8, 0.32, wx, 1.85, front - 0.15, M.steelDark);
  }
  // 안쪽: 어두운 뒷벽(빛) + 시험대 위 작은 기관(움직이지 않는 단순한 꼴)
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.6, Hh - 0.2), new THREE.MeshStandardMaterial({ color: 0x23201e, emissive: 0x4a3a30, emissiveIntensity: c.bright ? 0.25 : 0.6, roughness: 0.9 }));
  inner.position.set(bx, Hh / 2, back + 0.02);
  facade.add(inner);
  for (const sx of [-1, 1]) {
    const ix = bx + sx * 1.6;
    box(1.1, 0.06, 0.8, ix, 0.85, front - 1.3, M.steel);
    for (const lx of [-0.48, 0.48]) box(0.05, 0.82, 0.05, ix + lx, 0.41, front - 1.3, M.steelDark);
    box(0.32, 0.5, 0.32, ix, 1.13, front - 1.3, M.steel);
    box(0.4, 0.16, 0.36, ix, 1.46, front - 1.3, M.redDark);
    box(0.5, 0.24, 0.4, ix, 0.98, front - 1.3, M.steelDark);
  }
  // 지붕 위 경광등
  box(0.18, 0.2, 0.18, bx + W / 2 - 0.6, Hh + 0.3, front - 0.4, c.P.get('car:beacon', () => new THREE.MeshStandardMaterial({ color: 0xff9a2a, emissive: 0xff8a1a, emissiveIntensity: c.bright ? 0.8 : 2.0 })));
  // 간판
  const signTex = canvasTex(1024, 160, (q) => {
    q.fillStyle = '#231c1a';
    roundRect(q, 0, 0, 1024, 160, 22);
    q.fill();
    q.strokeStyle = css(A_COLOR);
    q.lineWidth = 8;
    roundRect(q, 10, 10, 1004, 140, 16);
    q.stroke();
    q.fillStyle = '#f8f3ef';
    q.font = `900 60px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(F.boothTag, 512, 84);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.66), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: c.bright ? 0.5 : 0.9 }));
  sign.position.set(bx, Hh - 0.33, front + 0.01);
  facade.add(sign);
  facade.traverse((o) => o.updateMatrix());
  c.statics.add(facade);
  c.kit.collider.addBox(bx, (front + back) / 2, W / 2 + 0.1, D / 2 + 0.05);

  const scene = buildStrokeScene(c);
  c.kit.root.add(scene.group);
  const exp = new StrokeExp(scene);
  c.kit.station({ id: F.id, title: F.title, pos: [bx, front + 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.9, verb: F.verb, experience: exp, desc: F.desc });
  return {
    update(dt, t) {
      if (scene.group.visible) scene.update(dt, t);
    },
    dispose() {
      exp.exit();
    }
  };
}

interface Ui {
  res: ReturnType<typeof resultLine>;
  tip: HTMLElement;
  count: HTMLElement;
  btns: Record<string, HTMLButtonElement>;
  cards: HTMLButtonElement[];
  slots: HTMLButtonElement[];
  vrows: HTMLButtonElement[][];
}

class StrokeExp implements Experience {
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
  private done = [false, false, false, false];
  private demo = false;
  private demoStroke = -1;
  private cy = new Cycle();
  private mode: Mode = 'idle';
  private target = 0;
  private kickTo = 0;
  private t = 0;
  /** 1단계: 구간마다 놓은 카드(0 흡입 · 1 압축 · 2 폭발 · 3 배기), 고른 카드 */
  private placed: (number | null)[] = [null, null, null, null];
  private sel: number | null = null;
  private badSlot = -1;
  /** 2단계: 행정마다 고른 밸브 */
  private valves: (Valve | null)[] = [null, null, null, null];
  private badRow = -1;
  /** 3단계에서 맞춘 점화 각(4단계 쉬움이 쓴다) */
  private sparkAt = 354;
  private sparked = false;
  private finished = false;
  private markPart: StrokePart = null;
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private s: StrokeScene) {
    if (import.meta.env.DEV) (window as unknown as { __carStroke?: StrokeExp }).__carStroke = this;
  }

  // ───── 검증용 상태 ─────
  state(): Record<string, unknown> {
    const c = this.cy;
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      demo: this.demo,
      mode: this.mode,
      kind: this.ui?.res.kind() ?? '',
      text: this.ui?.res.el.textContent ?? '',
      tip: this.ui?.tip.textContent ?? '',
      count: this.ui?.count.textContent ?? '',
      deg: Math.round(c.deg),
      cyc: Math.round(c.cycDeg),
      P: +c.P.toFixed(2),
      m: +c.m.toFixed(3),
      gas: c.kind,
      explosions: c.explosions,
      placed: [...this.placed],
      valves: [...this.valves],
      mark: this.markPart,
      badSlot: this.badSlot,
      badRow: this.badRow,
      result: this.resultBox?.textContent ?? ''
    };
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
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
    this.resultBox = el('div');
    p.body.appendChild(this.resultBox);
    p.text(F.desc);
    const notes = el('p', 'mk-exp-note');
    notes.append(noteEl(IDEAL), ' ', noteEl('exp'), ' ', noteEl('size'));
    p.body.appendChild(notes);
    p.text(F.also, 'mk-exp-note');
    p.text(F.more, 'mk-exp-note');
    photosInto(p.body, F.id);
    // 화면 위 계기(크랭크 눈금판·압력·미는 힘·색 범례)
    this.hudWrap = el('div');
    Object.assign(this.hudWrap.style, {
      position: 'absolute',
      left: '50%',
      top: window.innerWidth < 700 ? '118px' : '12px',
      transform: 'translateX(-50%)',
      width: 'min(600px, 94vw)',
      padding: '6px 8px',
      borderRadius: '12px',
      background: 'rgba(24,18,16,.86)',
      border: '1px solid rgba(224,135,58,.6)',
      pointerEvents: 'none'
    });
    this.hud = el('canvas');
    this.hud.width = 1200;
    this.hud.height = 250;
    Object.assign(this.hud.style, { width: '100%', display: 'block' });
    this.hudWrap.appendChild(this.hud);
    x.layer.appendChild(this.hudWrap);
    this.hudBox = p.body.closest('.mk-exp');
    this.stage = 0;
    this.easy = true;
    this.render();
    this.view();
  }

  exit(): void {
    if (!this.x) return;
    this.s.group.visible = false;
    this.hudWrap?.remove();
    this.hudWrap = this.hud = null;
    this.x = null;
    this.host = null;
    this.ui = null;
    this.resultBox = null;
    this.demo = false;
    this.mode = 'idle';
    this.s.model.setMark(null);
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const o = ORIGIN;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.55 : 1.25;
    // 넓은 화면은 창이 오른쪽을 덮으므로 과녁을 오른쪽으로 옮겨 모형이 왼쪽 빈자리에 오게 한다
    const side = asp >= 1.3 ? 0.5 : 0;
    const tgt: [number, number, number] = [o.x + side, CRANK_Y + 0.66 * SCALE, o.z];
    // 좁은 화면은 창이 아래를 덮어 과녁을 낮춘다(모형이 화면 위쪽에)
    if (asp < 0.7) tgt[1] -= 0.45;
    const dist = 3.5;
    x.focus({ pos: [tgt[0] + 0.5 * k, tgt[1] + 0.3 * k, tgt[2] + dist * k], target: tgt }, 1.0);
    x.setOrbitLimits(1.4, 7);
  }

  // ───── 화면 짓기 ─────

  private stageLabels(): void {
    this.stageSeg?.querySelectorAll('button').forEach((b, i) => {
      b.textContent = this.done[i] ? `${F.stages[i]} · ${F.stageDone}` : F.stages[i]!;
    });
  }

  /** 앞 단계를 안 했으면 바른 값으로 채운다 */
  private prefill(): boolean {
    let filled = false;
    if (this.stage >= 1 && this.placed.some((v, i) => v !== i)) {
      this.placed = [0, 1, 2, 3];
      filled = true;
    }
    if (this.stage >= 2 && this.valves.some((v, i) => v !== RIGHT[i])) {
      this.valves = [...RIGHT];
      filled = true;
    }
    return filled;
  }

  private resetCrank(): void {
    this.cy.reset();
    this.mode = 'idle';
    this.sparked = false;
    this.finished = false;
    this.markPart = null;
    this.badSlot = -1;
    this.badRow = -1;
    this.s.model.setMark(null);
    this.s.model.setExtraLift(0, 0);
    this.applyPlan();
    this.s.model.setAngle(0);
  }

  /** 밸브 계획을 계산·모형(캠 혹)에 넣는다 */
  private applyPlan(): void {
    const m = this.s.model;
    if (this.stage === 0 && !this.demo) {
      this.cy.valves = ['shut', 'shut', 'shut', 'shut'];
      m.setCams([
        [false, false],
        [false, false],
        [false, false],
        [false, false]
      ]);
      m.gas.visible = false;
      return;
    }
    const v = this.stage === 1 && !this.demo ? this.valves.map((q) => q ?? 'shut') : [...RIGHT];
    this.cy.valves = v;
    m.setCams(v.map((q) => [q === 'in', q === 'ex'] as [boolean, boolean]));
    m.gas.visible = true;
  }

  private render(): void {
    const h = this.host;
    if (!h || !this.x) return;
    h.innerHTML = '';
    this.demo = false;
    const filled = this.prefill();
    this.resetCrank();
    const S = [F.s1, F.s2, F.s3, F.s4][this.stage]!;
    const btns: Record<string, HTMLButtonElement> = {};
    h.appendChild(el('div', 'cr-sec', S.title));
    h.appendChild(el('p', '', S.how));
    h.appendChild(el('p', 'mk-exp-note', this.easy ? S.easy : S.normal));
    const ctl = el('div');
    h.appendChild(ctl);
    const count = el('p', 'cr-count');
    h.appendChild(count);
    const tip = el('div', 'cr-tip');
    h.appendChild(tip);
    const res = resultLine(h);
    const ui: Ui = { res, tip, count, btns, cards: [], slots: [], vrows: [] };
    this.ui = ui;
    const mk = (key: string, label: string, on: () => void, parent: HTMLElement, cls = 'mk-btn'): HTMLButtonElement => {
      const b = el('button', cls, label);
      b.type = 'button';
      b.addEventListener('click', () => {
        if (this.demo) this.stopDemo();
        on();
        this.paint();
      });
      parent.appendChild(b);
      btns[key] = b;
      return b;
    };
    const crankRow = (withSpark: boolean): void => {
      const row = el('div', 'cr-row');
      ctl.appendChild(row);
      mk('turn', F.turn, () => this.toggleTurn(), row);
      mk('nudge', F.nudge, () => this.nudge(), row);
      if (withSpark) mk('spark', F.s3.spark, () => this.pressSpark(), row, 'mk-btn mk-btn-primary');
    };
    if (this.stage === 0) {
      h.insertBefore(el('p', 'cr-sec', F.s1.pick), ctl);
      const pick = el('div', 'cr-pick');
      ctl.appendChild(pick);
      F.cards.forEach((t, i) => {
        const b = mk(`card${i}`, t, () => {
          this.sel = this.sel === i ? null : i;
          this.clearFail();
        }, pick, '');
        ui.cards.push(b);
      });
      const grid = el('div', 'cr-slots');
      ctl.appendChild(grid);
      for (let k = 0; k < 4; k++) {
        const b = mk(`slot${k}`, '', () => this.putCard(k), grid, '');
        ui.slots.push(b);
      }
      crankRow(false);
      const row = el('div', 'cr-row');
      ctl.appendChild(row);
      mk('check', F.s1.check, () => this.check1(), row, 'mk-btn mk-btn-primary');
      mk('reset', UI.reset, () => {
        this.placed = [null, null, null, null];
        this.sel = null;
        this.resetCrank();
        ui.res.set('', '');
      }, row);
    } else if (this.stage === 1) {
      F.short.forEach((name, k) => {
        const row = el('div', 'cr-vrow');
        row.appendChild(el('b', '', name));
        const list: HTMLButtonElement[] = [];
        (['in', 'ex', 'shut'] as Valve[]).forEach((v, j) => {
          list.push(mk(`v${k}${v}`, F.s2.choices[j]!, () => {
            this.valves[k] = v;
            this.resetCrank();
            ui.res.set('', '');
          }, row, ''));
        });
        ui.vrows.push(list);
        ctl.appendChild(row);
      });
      const row = el('div', 'cr-row');
      ctl.appendChild(row);
      mk('run', UI.run, () => this.run2(), row, 'mk-btn mk-btn-primary');
      mk('reset', UI.reset, () => {
        this.valves = [null, null, null, null];
        this.resetCrank();
        ui.res.set('', '');
      }, row);
      h.insertBefore(el('p', 'mk-exp-note', F.s2.spark), tip);
    } else if (this.stage === 2) {
      crankRow(true);
      const row = el('div', 'cr-row');
      ctl.appendChild(row);
      mk('reset', UI.reset, () => {
        this.resetCrank();
        ui.res.set('', '');
      }, row);
      h.insertBefore(el('p', 'mk-exp-note', F.s3.window), tip);
    } else {
      const row = el('div', 'cr-row');
      ctl.appendChild(row);
      mk('run', UI.run, () => this.run4(), row, 'mk-btn mk-btn-primary');
      if (!this.easy) mk('spark', F.s4.spark, () => this.pressSpark(), row, 'mk-btn mk-btn-primary');
      mk('reset', UI.reset, () => {
        this.resetCrank();
        ui.res.set('', '');
      }, row);
      h.insertBefore(el('p', 'mk-exp-note', F.s4.fly), tip);
    }
    const drow = el('div', 'cr-row');
    h.appendChild(drow);
    mk('demo', UI.demo, () => this.startDemo(), drow);
    if (filled) tip.textContent = F.filled;
    this.stageLabels();
    this.showResult();
    this.paint();
  }

  /** 단추 상태 다시 칠하기 */
  private paint(): void {
    const u = this.ui;
    if (!u) return;
    const turning = this.mode === 'turn' || this.mode === 'run';
    if (u.btns.turn) u.btns.turn.textContent = this.mode === 'turn' ? F.stop : F.turn;
    if (this.stage === 0) {
      u.cards.forEach((b, i) => {
        b.classList.toggle('sel', this.sel === i);
        b.classList.toggle('used', this.placed.includes(i));
      });
      u.slots.forEach((b, k) => {
        const card = this.placed[k];
        const a = k * 180;
        b.innerHTML = '';
        b.append(el('small', '', fill(F.slot, { 번: k + 1, 시작: a, 끝: a + 180 })));
        b.append(el('span', '', card == null ? F.empty : F.cards[card]!));
        if (this.easy) b.append(el('em', '', k % 2 ? F.up : F.down));
        b.classList.toggle('fill', card != null);
        b.classList.toggle('bad', this.badSlot === k);
        b.classList.toggle('good', this.done[0] && card === k && this.badSlot < 0 && this.ui?.res.kind() === 'ok');
      });
    }
    if (this.stage === 1) {
      const first = this.valves.findIndex((v) => v == null);
      u.vrows.forEach((list, k) => {
        list.forEach((b, j) => {
          const v = (['in', 'ex', 'shut'] as Valve[])[j]!;
          b.classList.toggle('sel', this.valves[k] === v);
          b.classList.toggle('bad', this.badRow === k && this.valves[k] === v);
          b.classList.toggle('cr-blink', this.easy && !this.demo && k === first && v === RIGHT[k]);
        });
      });
    }
    if (u.btns.spark) u.btns.spark.classList.toggle('cr-blink', this.easy && this.stage === 2 && this.inWindow() && !this.sparked);
    if (u.btns.run) u.btns.run.disabled = turning;
    const turns = Math.floor(Math.max(0, this.cy.deg) / 360);
    u.count.textContent = this.stage >= 1 ? fill(F.hud.count, { 바퀴: turns, 번: this.cy.explosions }) : '';
  }

  private clearFail(): void {
    this.badSlot = -1;
    this.badRow = -1;
    this.markPart = null;
    this.s.model.setMark(null);
    this.s.model.setExtraLift(0, 0);
    if (this.ui && this.ui.res.kind() === 'bad') this.ui.res.set('', '');
  }

  // ───── 1단계: 카드 놓기 ─────

  private putCard(k: number): void {
    this.clearFail();
    const cur = this.placed[k];
    if (this.sel == null) {
      if (cur != null) this.placed[k] = null;
      else this.ui?.res.set('info', F.s1.pick);
      return;
    }
    const i = this.sel;
    const was = this.placed.indexOf(i);
    if (was >= 0) this.placed[was] = null;
    this.placed[k] = i;
    this.sel = null;
  }

  private check1(): void {
    const u = this.ui;
    if (!u) return;
    this.clearFail();
    if (this.placed.some((v) => v == null)) {
      u.res.set('info', F.s1.unset);
      return;
    }
    if (this.placed.every((v, k) => v === k)) {
      this.cy.reset();
      this.s.model.setAngle(0);
      this.mode = 'goto';
      this.target = 720;
      this.succeed(F.s1.success);
      return;
    }
    const down = (n: number): boolean => n === 0 || n === 2;
    let k = this.placed.findIndex((v, i) => down(v!) !== down(i));
    let text: string;
    if (k >= 0) text = fill(F.s1.failDir, { 번: k + 1, 방향: down(k) ? F.dirDown : F.dirUp });
    else {
      k = this.placed.findIndex((v, i) => v !== i);
      text = F.s1.failOrder;
    }
    this.badSlot = k;
    // 그 구간 가운데까지 돌려 피스톤의 실제 움직임을 보인다
    this.cy.reset();
    this.s.model.setAngle(0);
    this.mode = 'goto';
    this.target = k * 180 + 90;
    this.fail(text, 'piston', down(k) ? -1 : 1);
  }

  // ───── 크랭크 돌리기(1·3단계) ─────

  private toggleTurn(): void {
    this.clearFail();
    if (this.finished || this.cy.deg >= 715) this.resetCrank();
    this.mode = this.mode === 'turn' ? 'idle' : 'turn';
  }

  private nudge(): void {
    this.clearFail();
    if (this.finished || this.cy.deg >= 715) this.resetCrank();
    this.mode = 'idle';
    this.advance(3, 0.1);
    if (this.stage === 2 && this.ui) this.check3(this.ui, 0, this.cy.cycDeg);
    if (this.stage === 0 && this.cy.deg >= 720) this.advance(720 - this.cy.deg, 0.1);
  }

  private inWindow(): boolean {
    const c = this.cy.cycDeg;
    return c >= WIN[0] - 0.01 && c <= WIN[1] + 0.01;
  }

  /** 점화 단추(3단계·4단계 보통) */
  private pressSpark(): void {
    const u = this.ui;
    if (!u) return;
    if (this.stage === 3 && this.mode !== 'run') {
      u.res.set('info', F.s4.how);
      return;
    }
    if (this.stage === 2 && this.mode === 'idle' && this.cy.deg === 0) {
      u.res.set('info', F.s3.tips.start);
      return;
    }
    if (this.cy.firedThis && this.stage === 3) return;
    const c = this.cy.cycDeg;
    this.s.model.fire();
    if (this.inWindow()) {
      this.cy.spark();
      this.sparked = true;
      this.sparkAt = Math.round(c);
      if (this.stage === 2) {
        this.mode = 'turn';
        u.tip.textContent = F.s3.tips.after;
      }
      return;
    }
    if (c < WIN[0]) {
      // 너무 이름: 올라오는 피스톤을 거꾸로 밀어 크랭크가 되밀린다
      const lit = this.cy.spark();
      this.mode = lit ? 'kick' : 'idle';
      this.kickTo = Math.max(0, this.cy.deg - 30);
      this.fail(F.s3.failEarly, 'plug', 0);
      return;
    }
    // 너무 늦음: 불이 붙어도 세게 밀지 못한다
    this.cy.spark();
    this.sparked = true;
    this.mode = 'goto';
    this.target = Math.min(this.cy.deg + 40, Math.floor(this.cy.deg / 720) * 720 + 430);
    this.fail(F.s3.failLate, 'plug', 0);
  }

  // ───── 2단계: 돌려 보기 ─────

  private run2(): void {
    const u = this.ui;
    if (!u) return;
    if (this.valves.some((v) => v == null)) {
      u.res.set('info', F.s2.unset);
      return;
    }
    this.resetCrank();
    this.mode = 'run';
  }

  // ───── 4단계: 두 바퀴 ─────

  private run4(): void {
    this.resetCrank();
    this.mode = 'run';
    if (this.ui) this.ui.res.set('', '');
  }

  // ───── 성공·실패 ─────

  private succeed(text: string): void {
    const u = this.ui;
    if (!u || u.res.kind() === 'ok') return;
    u.res.set('ok', text);
    u.res.el.scrollIntoView({ block: 'nearest' });
    this.finished = true;
    if (!this.demo) {
      this.done[this.stage] = true;
      this.stageLabels();
      this.showResult();
    }
  }

  private fail(text: string, part: StrokePart, arrow: 0 | 1 | -1): void {
    const u = this.ui;
    if (!u) return;
    u.res.set('bad', text);
    u.res.el.scrollIntoView({ block: 'nearest' });
    this.markPart = part;
    this.s.model.setMark(part, arrow);
    this.finished = true;
    if (this.mode === 'run' || this.mode === 'turn') this.mode = 'idle';
  }

  private showResult(): void {
    const b = this.resultBox;
    if (!b) return;
    b.innerHTML = '';
    if (!this.done.every(Boolean)) return;
    const d = el('div', 'cr-res ok');
    d.append(el('b', '', F.resultTitle), el('br'), F.result);
    b.appendChild(d);
  }

  // ───── 시범 ─────

  private startDemo(): void {
    this.stopDemo();
    this.clearFail();
    this.demo = true;
    this.demoStroke = -1;
    if (this.stage === 0) this.placed = [0, 1, 2, 3];
    if (this.stage === 1) this.valves = [...RIGHT];
    this.cy.reset();
    this.finished = false;
    this.applyPlan();
    this.s.model.setAngle(0);
    this.mode = 'run';
    if (this.ui) this.ui.res.set('', '');
  }

  private stopDemo(): void {
    if (!this.demo) return;
    this.demo = false;
    this.mode = 'idle';
    this.applyPlan();
    if (this.ui) this.ui.tip.textContent = '';
  }

  // ───── 매 틀 ─────

  update(dt0: number, t0: number): void {
    if (!this.x || !this.ui) return;
    const dt = Math.min(0.05, dt0) * this.fast;
    this.t += dt;
    const sub = Math.max(1, Math.ceil(this.fast));
    for (let i = 0; i < sub; i++) this.tick(dt / sub);
    this.s.model.update(dt, this.stage === 0 && !this.demo ? null : this.cy.view(), t0);
    this.paint();
    this.drawHud();
    this.hudT -= dt0;
    if (this.hudT <= 0) {
      this.hudT = 0.4;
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

  /** 크랭크를 d 도 옮기고 모형에 넣는다 */
  private advance(d: number, dt: number): void {
    this.cy.step(d, dt);
    this.s.model.setAngle(this.cy.deg * D2R);
  }

  private speed(): number {
    const c = this.cy.cycDeg;
    if (this.demo) return 55;
    if (this.stage === 0) return 70;
    if (this.stage === 1) return 75;
    const near = c > 300 && c < WIN[1] + 2 && !this.cy.firedThis;
    if (this.stage === 2) return near ? (this.easy ? 10 : 18) : 60;
    // 4단계: 플라이휠로 스스로 돈다(폭발 뒤 빨라지고 압축 때 느려짐)
    if (!this.easy && near) return 20;
    const boost = this.cy.stroke === 2 && this.cy.firedThis ? 1.35 : this.cy.stroke === 1 ? 0.8 : 1;
    return 110 * boost;
  }

  private tick(dt: number): void {
    const u = this.ui!;
    const c = this.cy;
    if (this.mode === 'goto') {
      const d = this.target - c.deg;
      const stepD = Math.sign(d) * Math.min(Math.abs(d), 140 * dt);
      if (Math.abs(d) < 0.01) this.mode = 'idle';
      else this.advance(stepD, dt);
      return;
    }
    if (this.mode === 'kick') {
      const d = this.kickTo - c.deg;
      if (d > -0.01) this.mode = 'idle';
      else this.advance(Math.max(d, -90 * dt), dt);
      return;
    }
    if (this.mode !== 'turn' && this.mode !== 'run') {
      c.step(0, dt);
      return;
    }
    const before = c.cycDeg;
    this.advance(this.speed() * dt, dt);
    const now = c.cycDeg;
    // 저절로 점화(2단계·시범·4단계 쉬움): 압축 행정에서 정한 각을 지나면
    const auto = this.demo || this.stage === 1 || (this.stage === 3 && this.easy);
    const at = this.stage === 3 && this.easy ? this.sparkAt : 354;
    if (auto && !c.firedThis && now >= at && now < at + 40) {
      this.s.model.fire();
      c.spark();
    }
    if (this.demo) {
      if (c.deg >= 720) {
        this.advance(720 - c.deg, dt);
        this.demo = false;
        this.mode = 'idle';
        this.applyPlan();
        u.res.set('ok', F.demoDone);
        u.res.el.scrollIntoView({ block: 'nearest' });
        this.finished = true;
        return;
      }
      const s = c.stroke;
      if (s !== this.demoStroke) {
        this.demoStroke = s;
        u.tip.textContent = F.demo[s]!;
      }
      return;
    }
    if (this.stage === 0) {
      if (this.mode === 'turn' && c.deg >= 720) {
        this.advance(720 - c.deg, dt);
        this.mode = 'idle';
      }
      return;
    }
    if (this.stage === 1) this.check2(u);
    else if (this.stage === 2) this.check3(u, before, now);
    else this.check4(u);
  }

  /** 2단계: 처음 틀린 행정에서 멈추고 까닭 글 */
  private check2(u: Ui): void {
    const c = this.cy;
    const v = c.valves;
    const stopAt = (deg: number, row: number, text: string, part: StrokePart): boolean => {
      if (c.deg < deg) return false;
      this.advance(deg - c.deg, 0.016);
      this.badRow = row;
      this.fail(text, part, 0);
      return true;
    };
    const open = (q: Valve): StrokePart => (q === 'in' ? 'inValve' : 'exValve');
    if (v[0] !== 'in' && stopAt(180, 0, F.s2.failIntake, 'inValve')) return;
    if (v[1] !== 'shut' && stopAt(300, 1, F.s2.failLeakComp, open(v[1]!))) return;
    if (v[2] !== 'shut' && stopAt(450, 2, F.s2.failLeakPower, open(v[2]!))) return;
    if (v[3] !== 'ex' && stopAt(640, 3, F.s2.failExhaust, 'exValve')) return;
    if (c.deg >= 720) {
      this.advance(720 - c.deg, 0.016);
      this.mode = 'idle';
      this.succeed(F.s2.success);
    }
    void u;
  }

  /** 3단계: 점화를 놓치면 멈춤, 맞게 점화했으면 폭발 행정을 지나 성공 */
  private check3(u: Ui, _before: number, now: number): void {
    const c = this.cy;
    if (!this.sparked) {
      if (now > 300 && now < WIN[0]) u.tip.textContent = F.s3.tips.comp;
      else if (now >= WIN[0] && now <= WIN[1]) u.tip.textContent = F.s3.tips.near;
      else if (now < 180) u.tip.textContent = F.s3.tips.start;
      else if (now > WIN[1]) u.tip.textContent = '';
      if (c.deg >= 380) {
        this.mode = 'idle';
        this.fail(F.s3.failMissed, 'plug', 0);
      }
      return;
    }
    if (c.deg >= 540 && u.res.kind() !== 'ok') this.succeed(F.s3.success);
    if (c.deg >= 720) {
      this.advance(720 - c.deg, 0.016);
      this.mode = 'idle';
    }
  }

  /** 4단계: 쉬움 두 바퀴(1 사이클) · 보통 네 바퀴(2 사이클, 사이클마다 직접 점화) */
  private check4(u: Ui): void {
    const c = this.cy;
    const goal = this.easy ? 720 : 1440;
    if (!this.easy) {
      const cyc = c.cycDeg;
      if (cyc > 300 && cyc < WIN[0] && !c.firedThis) u.tip.textContent = F.s3.tips.comp;
      else if (this.inWindow() && !c.firedThis) u.tip.textContent = F.s3.tips.near;
      else if (c.firedThis) u.tip.textContent = F.s3.tips.after;
      else if (cyc > WIN[1]) u.tip.textContent = '';
      if (!c.firedThis && cyc >= 380 && cyc < 540) {
        this.mode = 'idle';
        this.fail(F.s3.failMissed, 'plug', 0);
        return;
      }
    }
    if (c.deg >= goal) {
      this.advance(goal - c.deg, 0.016);
      this.mode = 'idle';
      this.succeed(this.easy ? F.s4.success : F.s4.successNormal);
    }
  }

  // ───── 화면 위 계기 ─────

  private drawHud(): void {
    const cv = this.hud;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    const W = cv.width;
    const H = cv.height;
    g.clearRect(0, 0, W, H);
    const c = this.cy;
    const H2 = F.hud;
    // 눈금판(0~720도, 네 칸)
    const x0 = 20;
    const x1 = W - 20;
    const ty = 46;
    const th = 62;
    const toX = (d: number): number => x0 + ((x1 - x0) * d) / 720;
    g.font = `800 26px ${FONT}`;
    g.fillStyle = '#f3e2d6';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(H2.dial, x0, 20);
    g.textAlign = 'right';
    const stroke = this.stage === 0 && !this.demo ? null : c.stroke;
    g.fillText(fill(H2.angle, { 도: Math.round(c.cycDeg) }) + '  ·  ' + (stroke == null || c.deg <= 0 ? H2.none : fill(H2.stroke, { 행정: F.short[stroke]! })), x1, 20);
    for (let k = 0; k < 4; k++) {
      const a = toX(k * 180) + 3;
      const b = toX(k * 180 + 180) - 3;
      const card = this.stage === 0 && !this.demo ? this.placed[k] : k;
      const bad = (this.stage === 0 && this.badSlot === k) || (this.stage === 1 && this.badRow === k);
      g.fillStyle = bad ? 'rgba(230,70,50,.75)' : card != null ? 'rgba(224,135,58,.28)' : 'rgba(255,255,255,.08)';
      roundRect(g, a, ty, b - a, th, 10);
      g.fill();
      g.fillStyle = '#fff6ee';
      g.font = `800 26px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(card == null ? F.empty : F.short[card]!, (a + b) / 2, ty + th / 2);
    }
    // 점화 구간 띠(쉬움, 3·4단계)
    if (this.easy && this.stage >= 2) {
      g.fillStyle = 'rgba(255,214,80,.95)';
      g.fillRect(toX(WIN[0]), ty - 6, Math.max(4, toX(WIN[1]) - toX(WIN[0])), th + 12);
      g.font = `800 20px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(H2.band, toX(354), ty + th + 22);
    }
    // 지금 자리
    const mx = toX(c.cycDeg);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(mx, ty - 2);
    g.lineTo(mx - 9, ty - 16);
    g.lineTo(mx + 9, ty - 16);
    g.closePath();
    g.fill();
    g.fillRect(mx - 2, ty, 4, th);
    // 압력·미는 힘 막대(로그 눈금 — 체험용)
    const by = 160;
    const bar = (label: string, v: number, col: string, x: number, w: number): void => {
      g.font = `800 22px ${FONT}`;
      g.textAlign = 'left';
      g.fillStyle = '#f3e2d6';
      g.fillText(label, x, by - 16);
      g.fillStyle = 'rgba(255,255,255,.12)';
      roundRect(g, x, by, w, 22, 8);
      g.fill();
      g.fillStyle = col;
      roundRect(g, x, by, Math.max(6, w * Math.min(1, v)), 22, 8);
      g.fill();
    };
    const show = !(this.stage === 0 && !this.demo);
    const pk = show ? Math.log(Math.max(1, c.P)) / Math.log(40) : 0;
    const fk = show ? Math.log(1 + c.push) / Math.log(40) : 0;
    bar(H2.pressure, pk, '#ffb066', x0, 330);
    bar(H2.push, fk, '#ff7a4a', x0 + 360, 330);
    // 색 범례
    const lx = x0 + 730;
    [MIX, BURN, SPENT].forEach((col, i) => {
      const y = 140 + i * 34;
      g.fillStyle = css(col);
      g.beginPath();
      g.arc(lx + 10, y, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f3e2d6';
      g.font = `700 22px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(H2.legend[i]!, lx + 28, y);
    });
    // 카운터
    if (this.stage >= 1 || this.demo) {
      g.font = `900 24px ${FONT}`;
      g.fillStyle = '#ffe1c2';
      g.textAlign = 'left';
      g.fillText(fill(H2.count, { 바퀴: Math.floor(Math.max(0, c.deg) / 360), 번: c.explosions }), x0, 222);
    }
    void CAR_COLOR;
  }
}
