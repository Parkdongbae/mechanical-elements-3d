// ★ steam-engine-game 「증기 기관 움직이기」 — 첫째 구역 북쪽 벽의 벽돌 기관실(겉모습) + 전용 장면 체험.
// 네 단계(창 위 고르기): 1 뉴커먼식 밸브 순서 · 2 와트식 분리 응축기와 복동식 · 3 도는 힘으로 바꾸기 · 4 조속기 달기.
// 쉬움/보통, 단계마다 「시범 보기」(끝에 성공 글), 틀린 순서마다 까닭 글 + 붉은 고리(그 부품). 계산은 sim.ts, 모형은 models.ts, 장면은 scene.ts, 글은 data.ts 의 ENGINE.
// 압력·빠르기·연료 눈금은 체험용(꼬리표 「체험용 숫자예요」), 모형은 「단순하게 그린 모형이에요」.
// 개발 중에는 window.__steamEngine 으로 상태를 읽고(검증 스크립트), fast 로 시간을 빠르게 돌린다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, type Part, canvasTex, ensureCss, el, resultLine, rod, A_COLOR, ST_COLOR, FIRE } from '../common';
import { ENGINE, UI, fill } from '../data';
import type { Slot } from '../zone';
import { buildEngineScene, ORIGIN, type EngineScene } from './scene';
import { Newcomen, WattDouble, Rotary, Governor, type Fail1, type Fail2 } from './sim';
import type { NewcomenPart, WattPart } from './models';
import { noteEl } from '../../../../shared/note';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

const E = ENGINE;
type Stage = 0 | 1 | 2 | 3;

/** 기관실 겉모습 + 전시대 */
export function buildEngineBooth(c: Ctx, s: Slot): Part {
  const bx = s.pos[0];
  const back = -13 + 0.06;
  const front = -7.9;
  const W = 6.2;
  const Hh = 3.9;
  const D = front - back;
  const L = bx - W / 2;
  const M = c.M;
  const facade = new THREE.Group();
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = M.brick): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    facade.add(m);
  };
  // 앞 벽: 가운데 큰 문(2.2 × 2.8), 양옆 높은 창
  const dw = 2.2;
  const dh = 2.8;
  const side = (W - dw) / 2;
  box(side, Hh, 0.3, L + side / 2, Hh / 2, front - 0.15);
  box(side, Hh, 0.3, bx + dw / 2 + side / 2, Hh / 2, front - 0.15);
  box(dw, Hh - dh, 0.3, bx, dh + (Hh - dh) / 2, front - 0.15);
  // 문 둘레 돌 테 + 아치 머리
  box(dw + 0.24, 0.22, 0.34, bx, dh + 0.11, front - 0.15, M.stone);
  for (const sx of [-1, 1]) box(0.14, dh, 0.34, bx + (sx * (dw + 0.1)) / 2, dh / 2, front - 0.15, M.stone);
  // 옆 벽·지붕 처마·돌 기단
  for (const sx of [-1, 1]) box(0.3, Hh, D, bx + (sx * (W - 0.3)) / 2, Hh / 2, (front + back) / 2);
  box(W + 0.4, 0.16, D + 0.4, bx, Hh + 0.08, (front + back) / 2 + 0.1, M.stone);
  box(W + 0.1, 0.35, 0.36, bx, 0.175, front - 0.13, M.stone);
  // 굴뚝(뒤 모서리)
  box(0.7, 6.4 - Hh, 0.7, L + 0.6, Hh + (6.4 - Hh) / 2, back + 0.6, M.brickDark);
  box(0.82, 0.14, 0.82, L + 0.6, 6.4, back + 0.6, M.stone);
  // 벽 밖으로 나온 흔들보 끝 + 펌프 막대 + 갱도 머리(서쪽)
  const bobX = L + 0.9;
  box(0.32, 0.36, 1.7, bobX, 3.2, front + 0.5, M.woodDark);
  facade.add(rod([bobX, 3.0, front + 1.25], [bobX, 0.5, front + 1.25], 0.06, M.wood, 8));
  box(0.9, 0.5, 0.9, bobX, 0.25, front + 1.25, M.stone);
  // 창 안 불빛(따뜻한 빛) + 문 안 어둠 + 아궁이 빛
  // 창: 밝은 화면에서도 나무판으로 보이지 않게 어두운 유리 + 안쪽의 따뜻한 빛 조금 + 쇠 창틀과 가로·세로 창살(여러 칸 유리창)
  const glow = new THREE.MeshStandardMaterial({ color: 0x1d2a33, emissive: c.bright ? 0x9fc2d8 : 0xffb070, emissiveIntensity: c.bright ? 0.32 : 0.85, metalness: 0.3, roughness: 0.15 });
  for (const sx of [-1, 1]) {
    const wx = bx + sx * (dw / 2 + side / 2);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.5), glow);
    win.position.set(wx, 2.3, front + 0.005);
    facade.add(win);
    for (let i = 1; i < 3; i++) box(0.035, 1.5, 0.05, wx - 0.45 + (i * 0.9) / 3, 2.3, front + 0.02, M.ironDark);
    for (let i = 1; i < 4; i++) box(0.9, 0.035, 0.05, wx, 1.55 + (i * 1.5) / 4, front + 0.02, M.ironDark);
    for (const ey of [-1, 1]) box(1.0, 0.06, 0.07, wx, 2.3 + ey * 0.78, front + 0.025, M.ironDark);
    for (const ex of [-1, 1]) box(0.06, 1.6, 0.07, wx + ex * 0.48, 2.3, front + 0.025, M.ironDark);
    box(1.0, 0.08, 0.12, wx, 1.48, front + 0.02, M.stone);
  }
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(dw, dh), new THREE.MeshStandardMaterial({ color: 0x120c08, roughness: 1 }));
  dark.position.set(bx, dh / 2, front - 0.29);
  facade.add(dark);
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.35), M.fire);
  fire.position.set(bx, 0.45, front - 0.27);
  facade.add(fire);
  // 간판
  const signTex = canvasTex(1024, 180, (q) => {
    q.fillStyle = '#1d2a22';
    roundRect(q, 0, 0, 1024, 180, 24);
    q.fill();
    q.strokeStyle = css(ST_COLOR);
    q.lineWidth = 8;
    roundRect(q, 10, 10, 1004, 160, 18);
    q.stroke();
    q.fillStyle = '#f2f4f2';
    q.font = `900 66px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(E.boothTag, 512, 94);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.63), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: c.bright ? 0.5 : 0.9 }));
  sign.position.set(bx + 0.3, Hh - 0.42, front + 0.01);
  facade.add(sign);
  facade.traverse((o) => o.updateMatrix());
  c.statics.add(facade);
  c.kit.collider.addBox(bx, (front + back) / 2, W / 2 + 0.1, D / 2 + 0.05);
  c.kit.collider.addBox(bobX, front + 1.25, 0.5, 0.5);
  // 문 앞 불빛(어두운 모드)
  if (!c.bright) {
    const pl = new THREE.PointLight(FIRE, 40, 6, 1.6);
    pl.position.set(bx, 1.2, front + 0.6);
    c.kit.root.add(pl);
  }

  const scene = buildEngineScene(c);
  c.kit.root.add(scene.group);
  const exp = new EngineExp(scene);
  c.kit.station({ id: E.id, title: E.title, pos: [bx + 0.3, front + 1.4], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.9, verb: E.verb, experience: exp, desc: E.desc });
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
}

class EngineExp implements Experience {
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
  private demoT = 0;
  private demoStep = 0;
  private failT = -1;
  private n = new Newcomen();
  private w = new WattDouble();
  private r = new Rotary();
  private gv = new Governor();
  private wPhi = 0;
  private t = 0;
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;
  private lastLoad = 0.6;
  /** 4단계 두 걸음: 조속기 없이 빨라짐·느려짐을 보고 → 조속기 달고 줄이기·늘리기 */
  private s4 = { offFast: false, offSlow: false, onDown: false, onUp: false };
  private s4Ready = false;
  private ranOk = false;

  constructor(private s: EngineScene) {
    if (import.meta.env.DEV) (window as unknown as { __steamEngine?: EngineExp }).__steamEngine = this;
  }

  // ───── 검증용 상태 ─────
  state(): Record<string, unknown> {
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      demo: this.demo,
      kind: this.ui?.res.kind() ?? '',
      text: this.ui?.res.el.textContent ?? '',
      tip: this.ui?.tip.textContent ?? '',
      n: { p: this.n.p, below: this.n.below, valve: this.n.valve, jet: this.n.jet, strokes: this.n.strokes, fail: this.n.fail },
      w: { p: this.w.p, su: this.w.su, sl: this.w.sl, cu: this.w.cu, cl: this.w.cl, strokes: this.w.strokes, fail: this.w.fail, cond: this.w.cond },
      r: { turns: this.r.turns, stalls: this.r.stalls, running: this.r.running, w: this.r.w },
      g: { w: this.gv.w, load: this.gv.load, on: this.gv.on, steady: this.gv.steadyT },
      result: this.resultBox?.textContent ?? ''
    };
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(E.title, E.line);
    p.choices(E.levels, (i) => {
      this.easy = i === 0;
      this.render();
    });
    const seg = p.choices(E.stages, (i) => {
      this.stage = i as Stage;
      this.render();
    });
    this.stageSeg = seg.el;
    this.host = el('div');
    p.body.appendChild(this.host);
    this.resultBox = el('div');
    p.body.appendChild(this.resultBox);
    p.text(E.desc);
    p.body.appendChild(noteEl('exp'));
    p.body.appendChild(noteEl('simple'));
    p.text(E.model, 'mk-exp-note');
    p.text(E.more, 'mk-exp-note');
    // 화면 위 계기(압력 막대·빠르기 그래프)
    this.hudWrap = el('div');
    Object.assign(this.hudWrap.style, {
      position: 'absolute',
      left: '50%',
      top: window.innerWidth < 700 ? '118px' : '12px',
      transform: 'translateX(-50%)',
      width: 'min(560px, 92vw)',
      padding: '6px 8px',
      borderRadius: '12px',
      background: 'rgba(16,24,19,.86)',
      border: '1px solid rgba(63,154,98,.6)',
      pointerEvents: 'none'
    });
    this.hud = el('canvas');
    this.hud.width = 1120;
    this.hud.height = 220;
    Object.assign(this.hud.style, { width: '100%', display: 'block' });
    this.hudWrap.appendChild(this.hud);
    x.layer.appendChild(this.hudWrap);
    // 좁은 화면: 창이 아래에 있으면 계기를 창 바로 위(바닥이 보이는 빈자리)로 내려 기관을 가리지 않게
    this.hudBox = p.body.closest('.mk-exp');
    this.stage = 0;
    this.easy = true;
    this.render();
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
    this.s.newcomen.mark(null);
    this.s.watt.mark(null);
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const o = ORIGIN;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.42 : 1.2;
    const wide = this.stage !== 0;
    // 넓은 화면은 창이 오른쪽을 덮으므로 과녁을 오른쪽으로 옮겨 기관이 왼쪽 빈자리에 오게 한다
    const side = asp >= 1.3 ? 0.5 : 0;
    const tgt: [number, number, number] = [o.x + side + (wide ? 0.1 : 0), wide ? 1.3 : 1.25, o.z];
    // 좁은 화면은 창이 아래를 덮어 과녁을 낮춘다(기관이 화면 위쪽에)
    if (asp < 0.7) tgt[1] -= 0.25;
    const dist = wide ? 5.6 : 5.0;
    x.focus({ pos: [tgt[0] + 0.6 * k, tgt[1] + 0.8 * k, tgt[2] + dist * k], target: tgt }, 1.0);
    x.setOrbitLimits(2.0, 9);
  }

  // ───── 화면 짓기 ─────

  private stageLabels(): void {
    this.stageSeg?.querySelectorAll('button').forEach((b, i) => {
      b.textContent = this.done[i] ? `${E.stages[i]} · ${E.stageDone}` : E.stages[i]!;
    });
  }

  private render(): void {
    const h = this.host;
    if (!h || !this.x) return;
    h.innerHTML = '';
    this.demo = false;
    this.failT = -1;
    this.s.newcomen.mark(null);
    this.s.watt.mark(null);
    this.s.show(this.stage === 0 ? 'newcomen' : 'watt');
    const btns: Record<string, HTMLButtonElement> = {};
    const S = [E.s1, E.s2, E.s3, E.s4][this.stage]!;
    h.appendChild(el('div', 'st-sec', S.title));
    h.appendChild(el('p', '', S.how));
    h.appendChild(el('p', 'mk-exp-note', this.easy ? S.easy : S.normal));
    const count = el('p', 'st-sec');
    const ctl = el('div');
    h.appendChild(ctl);
    h.appendChild(count);
    const tip = el('div', 'st-tip');
    h.appendChild(tip);
    const res = resultLine(h);
    this.ui = { res, tip, count, btns };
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
    if (this.stage === 0) {
      this.n.reset();
      const g2 = el('div', 'st-grid2');
      ctl.appendChild(g2);
      mk('valve', '', () => this.n.setValve(!this.n.valve), g2);
      mk('jet', '', () => this.n.setJet(!this.n.jet), g2);
    } else if (this.stage === 1) {
      this.w.reset();
      const g2 = el('div', 'st-grid2');
      ctl.appendChild(g2);
      if (this.easy) {
        const f = mk('flip', E.s2.flip, () => this.w.flip(), ctl, 'mk-btn mk-btn-primary');
        f.style.width = '100%';
      } else {
        for (const k of ['su', 'sl', 'cu', 'cl'] as const) mk(k, '', () => this.w.set(k, !this.w[k]), g2);
      }
      const g3 = el('div', 'st-grid2');
      ctl.appendChild(g3);
      mk('airPump', '', () => this.w.set('airPump', !this.w.airPump), g3);
      mk('cool', E.s2.jet, () => this.w.coolCylinder(), g3);
    } else if (this.stage === 2) {
      this.r.reset();
      this.r.link = null;
      this.r.conv = null;
      this.r.fly = false;
      this.ranOk = false;
      const lbl = (t: string): void => {
        ctl.appendChild(el('div', 'st-sec', t));
      };
      lbl(E.s3.link);
      const lr = el('div', 'st-grid2');
      ctl.appendChild(lr);
      E.s3.links.forEach((t, i) =>
        mk(`link${i}`, t, () => {
          this.r.link = i === 0 ? 'chain' : 'parallel';
          this.r.running = false;
        }, lr)
      );
      lbl(E.s3.conv);
      const cr = el('div', 'st-grid2');
      ctl.appendChild(cr);
      E.s3.convs.forEach((t, i) =>
        mk(`conv${i}`, t, () => {
          this.r.conv = i === 0 ? 'crank' : 'sun';
          this.r.running = false;
        }, cr)
      );
      const fr = el('div', 'st-grid2');
      ctl.appendChild(fr);
      mk('fly', '', () => {
        this.r.fly = !this.r.fly;
      }, fr);
      mk('run', UI.run, () => this.run3(), fr, 'mk-btn mk-btn-primary');
    } else {
      this.gv.reset();
      this.lastLoad = 0.6;
      this.s4Ready = false;
      this.s4 = { offFast: false, offSlow: false, onDown: false, onUp: false };
      const p = this.x.panel as ExpPanel;
      const cur = p.body;
      (p as unknown as { body: HTMLElement }).body = ctl;
      p.slider({
        label: E.s4.load,
        min: 20,
        max: 100,
        step: 5,
        value: 60,
        ends: E.s4.loadEnds,
        format: (v) => `${v}`,
        onInput: (v) => {
          if (this.demo) this.stopDemo();
          this.gv.setLoad(v / 100);
        }
      });
      (p as unknown as { body: HTMLElement }).body = cur;
      mk('gov', '', () => {
        this.gv.on = !this.gv.on;
        this.gv.changedFrom = this.gv.load;
        this.gv.changedAt = -1;
        this.s4Ready = false;
        if (!this.demo && this.ui && this.ui.res.kind() !== 'ok') {
          const offDone = this.s4.offFast && this.s4.offSlow;
          this.ui.res.set(this.gv.on && !offDone ? 'info' : '', this.gv.on && !offDone ? E.s4.needOff : '');
          this.s.watt.mark(null);
          this.failT = -1;
        }
      }, ctl, 'mk-btn mk-btn-primary');
      btns.gov!.style.width = '100%';
    }
    const row = el('div', 'st-row');
    h.appendChild(row);
    const d = el('button', 'mk-btn', UI.demo);
    d.type = 'button';
    d.addEventListener('click', () => this.startDemo());
    const rs = el('button', 'mk-btn', UI.reset);
    rs.type = 'button';
    rs.addEventListener('click', () => this.render());
    row.append(d, rs);
    this.stageLabels();
    this.showResult();
    this.view();
    this.paint();
  }

  /** 단추 글·반짝임 */
  private paint(): void {
    const u = this.ui;
    if (!u) return;
    const B = u.btns;
    const blink = (k: string, on: boolean): void => {
      B[k]?.classList.toggle('st-blink', on && this.easy && !this.demo && !this.failed());
    };
    const onOff = (k: string, on: boolean): void => {
      B[k]?.classList.toggle('is-on', on);
    };
    if (this.stage === 0) {
      const n = this.n;
      if (B.valve) B.valve.textContent = n.valve ? E.s1.valveShut : E.s1.valveOpen;
      if (B.jet) B.jet.textContent = n.jet ? E.s1.jetOff : E.s1.jetOn;
      onOff('valve', n.valve);
      onOff('jet', n.jet);
      const ph = n.phase;
      blink('valve', (ph === 'start' && !n.valve && !n.jet) || (ph === 'top' && n.valve));
      blink('jet', (ph === 'shut' && !n.jet) || (ph === 'bottom' && n.jet));
      u.count.textContent = fill(E.words.count, { 수: n.strokes, 목표: this.easy ? 1 : 3 });
    } else if (this.stage === 1) {
      const w = this.w;
      for (const k of ['su', 'sl', 'cu', 'cl'] as const) {
        if (B[k]) B[k]!.textContent = `${E.s2[k]} · ${w[k] ? UI.openShut[0] : UI.openShut[1]}`;
        onOff(k, w[k]);
      }
      if (B.airPump) B.airPump.textContent = `${E.s2.airPump} · ${w.airPump ? UI.onOff[0] : UI.onOff[1]}`;
      onOff('airPump', w.airPump);
      const none = !w.su && !w.sl && !w.cu && !w.cl;
      const down = w.su && w.cl;
      blink('flip', none || (w.atEnd === 'bottom' && down) || (w.atEnd === 'top' && !down));
      u.count.textContent = fill(E.words.trips, { 수: w.trips, 목표: this.easy ? 2 : 3 });
    } else if (this.stage === 2) {
      const r = this.r;
      onOff('link0', r.link === 'chain');
      onOff('link1', r.link === 'parallel');
      onOff('conv0', r.conv === 'crank');
      onOff('conv1', r.conv === 'sun');
      if (B.fly) B.fly.textContent = r.fly ? E.s3.flywheelOff : E.s3.flywheel;
      onOff('fly', r.fly);
      blink('link1', !r.link);
      blink('conv1', !!r.link && !r.conv);
      blink('fly', !!r.link && !!r.conv && !r.fly);
      blink('run', !!r.link && !!r.conv && r.fly && !r.running);
      u.count.textContent = '';
    } else {
      if (B.gov) B.gov.textContent = this.gv.on ? E.s4.govOff : E.s4.govOn;
      onOff('gov', this.gv.on);
      const q = this.s4;
      const offDone = q.offFast && q.offSlow;
      blink('gov', offDone ? !this.gv.on : this.gv.on);
      const mark = (b: boolean, t: string): string => `${b ? '●' : '○'} ${t}`;
      const C = E.s4.checks;
      u.count.style.whiteSpace = 'pre-line';
      u.count.textContent = `${E.s4.checkOff}: ${mark(q.offFast, C[0]!)} · ${mark(q.offSlow, C[1]!)}\n${E.s4.checkOn}: ${mark(q.onDown, C[2]!)} · ${mark(q.onUp, C[3]!)}`;
    }
  }

  private failed(): boolean {
    return this.failT >= 0;
  }

  private showResult(): void {
    const b = this.resultBox;
    if (!b) return;
    b.innerHTML = '';
    if (!this.done.every(Boolean)) return;
    const card = el('div', 'st-res ok');
    card.append(el('b', '', E.resultTitle), el('p', '', E.result));
    card.style.display = 'block';
    b.appendChild(card);
  }

  private succeed(text: string): void {
    const u = this.ui;
    if (!u || u.res.kind() === 'ok') return;
    u.res.set('ok', text);
    if (!this.demo) {
      this.done[this.stage] = true;
      this.stageLabels();
      this.showResult();
    }
  }

  private fail(text: string, part: NewcomenPart | WattPart | null): void {
    const u = this.ui;
    if (!u) return;
    u.res.set('bad', text);
    if (this.stage === 0) this.s.newcomen.mark(part as NewcomenPart | null);
    else this.s.watt.mark(part as WattPart | null);
    this.failT = 0;
  }

  // ───── 3단계: 움직여 보기 ─────

  private run3(): void {
    const r = this.r;
    const u = this.ui;
    if (!u) return;
    this.s.watt.mark(null);
    if (!r.link || !r.conv) {
      u.res.set('info', E.s3.pick);
      return;
    }
    if (r.link === 'chain') {
      r.running = false;
      this.fail(E.s3.failChain, 'chain');
      return;
    }
    if (r.conv === 'crank') {
      r.running = false;
      u.res.set('info', E.s3.infoCrank);
      this.s.watt.mark('crank');
      return;
    }
    r.reset();
    r.running = true;
    this.ranOk = false;
    u.res.set('', '');
  }

  // ───── 시범 ─────

  private startDemo(): void {
    this.render();
    this.demo = true;
    this.demoT = 0;
    this.demoStep = 0;
    if (this.stage === 2) {
      this.r.link = 'parallel';
      this.r.conv = 'sun';
      this.r.fly = false;
      this.r.reset();
      this.r.running = true;
      this.bubble(E.s3.demo[0]!);
    }
    if (this.stage === 3) {
      this.gv.on = false;
      this.bubble(E.s4.demoOff[0]!);
    }
    if (this.stage === 0) this.bubble(`${E.s1.demo[0]} ${E.s1.speed}`);
    if (this.stage === 1) this.bubble(E.s2.demo[0]!);
    this.paint();
  }

  private stopDemo(): void {
    this.demo = false;
  }

  private bubble(t: string): void {
    if (this.ui) this.ui.tip.textContent = t;
  }

  private demoTick(dt: number): void {
    this.demoT += dt;
    if (this.stage === 0) {
      const n = this.n;
      // 12번/분(T1-073)에 가깝게: 오름 ~2초 + 식힘·내림 ~1.5초 + 쉼
      if (!n.valve && !n.jet && n.p < 0.05) n.setValve(true);
      if (n.valve && n.p >= 0.98) {
        n.setValve(false);
        this.demoStep = 1;
        this.demoT = 0;
      }
      if (this.demoStep === 1 && !n.valve && !n.jet && this.demoT > 0.2) {
        n.setJet(true);
        this.bubble(E.s1.demo[1]!);
      }
      if (n.push) this.bubble(E.s1.demo[2]!);
      if (n.jet && n.p <= 0.02 && this.demoStep === 1) {
        this.demoStep = 2;
        this.demoT = 0;
      }
      if (this.demoStep === 2 && this.demoT > 0.4) {
        n.setJet(false);
        this.demoStep = 0;
        if (n.strokes >= 2) {
          this.succeed(E.s1.success);
          this.demo = false;
        }
      }
    } else if (this.stage === 1) {
      const w = this.w;
      if (!w.su && !w.sl && !w.cu && !w.cl) w.flip();
      if (w.atEnd) {
        if (this.demoStep === 0) {
          this.demoStep = 1;
          this.demoT = 0;
        }
        if (this.demoT > 0.35) {
          w.flip();
          this.bubble(E.s2.demo[1]!);
          this.demoStep = 0;
        }
      }
      if (w.strokes >= 4) {
        this.bubble(E.s2.demo[2]!);
        this.succeed(E.s2.success);
        this.demo = false;
      }
    } else if (this.stage === 2) {
      const r = this.r;
      if (this.demoStep === 0 && r.stalls >= 1) {
        this.demoStep = 1;
        this.bubble(E.s3.demo[1]!);
        this.demoT = 0;
      }
      if (this.demoStep === 1 && this.demoT > 2.5) {
        r.fly = true;
        r.reset();
        r.running = true;
        this.demoStep = 2;
        this.bubble(E.s3.demo[2]!);
      }
      if (this.demoStep === 2 && r.turns >= 2) {
        this.succeed(E.s3.success);
        this.demo = false;
      }
    } else {
      // 첫째 걸음(조속기 없이 줄이기 → 늘리기) → 제자리 → 둘째 걸음(조속기 달고 줄이기 → 늘리기)
      const g = this.gv;
      const next = (t: number, f: () => void): void => {
        if (this.demoT > t) {
          f();
          this.demoStep++;
          this.demoT = 0;
          this.paint();
        }
      };
      if (this.demoStep === 0) next(1, () => g.setLoad(0.25));
      // 시범도 두 걸음 확인 줄(●)을 차례로 채운다
      else if (this.demoStep === 1) next(4, () => { this.s4.offFast = true; g.setLoad(0.95); this.bubble(E.s4.demoOff[1]!); });
      else if (this.demoStep === 2) next(4.5, () => { this.s4.offSlow = true; g.setLoad(0.6); });
      else if (this.demoStep === 3) next(3, () => { g.on = true; g.changedAt = -1; this.bubble(E.s4.demoOff[2]!); });
      else if (this.demoStep === 4) next(1.5, () => { g.setLoad(0.25); this.bubble(E.s4.demo[0]!); });
      else if (this.demoStep === 5) next(6, () => { this.s4.onDown = true; g.setLoad(0.95); this.bubble(E.s4.demo[1]!); });
      else if (this.demoStep === 6 && this.demoT > 6) {
        this.s4.onUp = true;
        this.paint();
        this.bubble(E.s4.demo[2]!);
        this.succeed(E.s4.success);
        this.demo = false;
      }
    }
  }

  // ───── 매 틀 ─────

  update(dt0: number): void {
    if (!this.x || !this.ui) return;
    const dt = Math.min(0.05, dt0) * this.fast;
    this.t += dt;
    const sub = Math.max(1, Math.ceil(this.fast));
    for (let i = 0; i < sub; i++) this.tick(dt / sub);
    this.paint();
    this.drawHud();
    this.hudT -= dt0;
    if (this.hudT <= 0) {
      this.hudT = 0.4;
      this.placeHud();
    }
  }

  /** 좁은 화면: 창이 아래에 있으면 계기를 창 바로 위(바닥이 보이는 빈자리)로 내려 기관을 가리지 않게 */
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

  private tick(dt: number): void {
    if (this.demo) this.demoTick(dt);
    // 실패 뒤 3초가 지나면 그 단계 흉내를 처음 자리로(까닭 글은 남김)
    if (this.failT >= 0) {
      this.failT += dt;
      if (this.failT > 3) {
        this.failT = -1;
        if (this.stage === 0) this.n.reset();
        if (this.stage === 1) this.w.reset();
        if (this.stage === 2) this.r.running = false;
        this.s.newcomen.mark(null);
        this.s.watt.mark(null);
      }
    }
    const u = this.ui!;
    if (this.stage === 0) this.tick1(dt, u);
    else if (this.stage === 1) this.tick2(dt, u);
    else if (this.stage === 2) this.tick3(dt, u);
    else this.tick4(dt, u);
  }

  private tick1(dt: number, u: Ui): void {
    const n = this.n;
    const before = n.strokes;
    n.step(dt);
    if (n.fail && this.failT < 0) {
      const F: Record<Fail1, [string, NewcomenPart]> = {
        jetOpen: [E.s1.failJetOpen, 'valve'],
        noJet: [E.s1.failNoJet, 'jet'],
        empty: [E.s1.failEmpty, 'cylinder'],
        short: [E.s1.failShort, 'piston']
      };
      const [txt, part] = F[n.fail];
      this.fail(txt, part);
    }
    if (n.strokes > before && !this.demo) {
      if (n.strokes >= (this.easy ? 1 : 3)) this.succeed(E.s1.success);
    }
    if (this.easy && !this.demo && !n.fail) {
      const T = E.s1.tips;
      const ph = n.phase;
      u.tip.textContent = ph === 'down' ? T.down : ph === 'top' ? T.top : ph === 'shut' ? T.shut : ph === 'bottom' ? T.bottom : n.valve ? T.start : T.start;
    } else if (!this.demo) u.tip.textContent = '';
    this.s.newcomen.set({ p: n.p, valve: n.valve, jet: n.jet, steam: n.steam, push: n.push, water: n.water });
  }

  private tick2(dt: number, u: Ui): void {
    const w = this.w;
    w.step(dt);
    if (w.fail && this.failT < 0) {
      const F: Record<Fail2, [string, WattPart]> = {
        leak: [E.s2.failLeak, w.su && w.cu ? 'cu' : 'cl'],
        stuck: [E.s2.failStuck, 'piston'],
        both: [E.s2.failBoth, 'sl'],
        pump: [E.s2.failPump, 'airPump'],
        cool: [E.s2.failCool, 'cylinder']
      };
      const [txt, part] = F[w.fail];
      this.fail(txt, part);
    }
    if (!this.demo && w.trips >= (this.easy ? 2 : 3)) this.succeed(`${E.s2.success} — ${E.s2.card}`);
    if (this.easy && !this.demo && !w.fail) {
      const T = E.s2.tips;
      const down = w.su && w.cl;
      u.tip.textContent = !w.su && !w.sl && !w.cu && !w.cl ? T.start : w.atEnd === 'bottom' && down ? T.bottomEnd : w.atEnd === 'top' && !down ? T.topEnd : down ? T.down : E.s2.hotNote;
    } else if (!this.demo) u.tip.textContent = '';
    this.s.watt.set({ mode: 'pump', link: 'parallel', p: w.p, su: w.su, sl: w.sl, cu: w.cu, cl: w.cl, top: Math.min(1, w.top), bot: Math.min(1, w.bot), hot: w.hot, throttle: 1, gov: false, fly: false });
  }

  private tick3(dt: number, u: Ui): void {
    const r = this.r;
    const stalls = r.stalls;
    r.step(dt);
    if (r.running && !this.demo) {
      if (!r.fly && r.stalls > stalls && this.failT < 0) {
        this.fail(E.s3.failFly, 'flywheel');
        r.running = false;
      }
      if (r.fly && r.turns >= 2 && !this.ranOk) {
        this.ranOk = true;
        this.succeed(E.s3.success);
      }
    }
    if (this.easy && !this.demo) {
      u.tip.textContent = (!r.link ? E.s3.tipsPick[0] : !r.conv ? E.s3.tipsPick[1] : !r.fly ? E.s3.tipsPick[2] : '') ?? '';
    }
    const up = Math.sin(r.phi) > 0;
    this.s.watt.set({
      mode: 'rotary',
      phi: r.phi,
      link: r.link ?? 'parallel',
      conv: r.conv ?? 'sun',
      fly: r.fly,
      gov: false,
      su: r.running && !up,
      cl: r.running && !up,
      sl: r.running && up,
      cu: r.running && up,
      top: r.running ? (up ? 0.1 : 1) : 0.6,
      bot: r.running ? (up ? 1 : 0.1) : 0.6,
      hot: 1,
      throttle: 1
    });
  }

  private tick4(dt: number, u: Ui): void {
    const g = this.gv;
    g.step(dt);
    this.wPhi += g.w * dt * 1.6;
    const target = Governor.TARGET;
    if (!this.demo) {
      const q = this.s4;
      const before = `${q.offFast}${q.offSlow}${q.onDown}${q.onUp}`;
      // 첫째 걸음: 조속기 없이 일을 줄이면 빨라지고(failOff), 늘리면 느려진다(failOffHeavy) — 빠르기를 지키지 못하는 실패 까닭을 보인다
      if (!g.on && g.changedAt >= 0) {
        if (g.load <= 0.45 && g.w > target * 1.12 && !q.offFast) {
          q.offFast = true;
          this.fail(E.s4.failOff, 'governor');
        }
        if (g.load >= 0.8 && g.w < target * 0.88 && !q.offSlow) {
          q.offSlow = true;
          this.fail(E.s4.failOffHeavy, 'governor');
        }
      }
      const offDone = q.offFast && q.offSlow;
      // 둘째 걸음: 조속기를 단 채 일을 크게 바꾸고 빠르기가 한 값 둘레로 돌아오면 한 칸씩
      if (g.on && offDone && g.changedAt >= 0 && g.t - g.changedAt > 1 && g.steadyT > 1.5) {
        if (g.load <= 0.45 && !q.onDown) q.onDown = true;
        if (g.load >= 0.8 && !q.onUp) q.onUp = true;
        if (q.onDown && q.onUp) this.succeed(E.s4.success);
        else if ((q.onDown || q.onUp) && u.res.kind() !== 'ok') u.res.set('info', E.s4.onHalf);
      }
      if (g.on && offDone && u.res.kind() !== 'ok' && Math.abs(this.lastLoad - g.load) > 0.01) {
        u.res.set('info', E.s4.infoOn);
        this.s.watt.mark(null);
      }
      this.lastLoad = g.load;
      if (`${q.offFast}${q.offSlow}${q.onDown}${q.onUp}` !== before) this.paint();
      if (this.easy) {
        const T = E.s4.tips;
        u.tip.textContent = !g.on ? (offDone ? E.s4.nowOn : E.s4.hint) : !offDone ? E.s4.needOff : g.x > target * 1.03 ? T.fast : g.x < target * 0.97 ? T.slow : g.changedAt >= 0 ? T.steady : E.s4.hint;
      } else u.tip.textContent = !g.on && offDone ? E.s4.nowOn : '';
    }
    void this.s4Ready;
    const up = Math.sin(this.wPhi) > 0;
    this.s.watt.set({
      mode: 'rotary',
      phi: this.wPhi,
      link: 'parallel',
      conv: 'sun',
      fly: true,
      gov: true,
      su: !up,
      cl: !up,
      sl: up,
      cu: up,
      top: up ? 0.1 : 1,
      bot: up ? 1 : 0.1,
      hot: 1,
      throttle: g.throttle,
      spread: g.spread,
      govAngle: (this.s.watt.state.govAngle + g.w * dt * 4) % (Math.PI * 2)
    });
  }

  // ───── 화면 위 계기 ─────

  private drawHud(): void {
    const cv = this.hud;
    if (!cv) return;
    const q = cv.getContext('2d')!;
    const W = cv.width;
    const H = cv.height;
    q.clearRect(0, 0, W, H);
    q.textBaseline = 'middle';
    const bar = (i: number, nBars: number, label: string, v: number, word: string, col: string): void => {
      const bw = (W - 40) / nBars;
      const x = 20 + i * bw;
      q.fillStyle = '#e9f2ec';
      q.font = `800 30px ${FONT}`;
      q.textAlign = 'left';
      q.fillText(label, x, 34);
      q.fillStyle = 'rgba(255,255,255,0.12)';
      roundRect(q, x, 64, bw - 24, 44, 12);
      q.fill();
      q.fillStyle = col;
      roundRect(q, x, 64, Math.max(10, (bw - 24) * Math.min(1, Math.max(0, v))), 44, 12);
      q.fill();
      q.fillStyle = '#e9f2ec';
      q.font = `700 28px ${FONT}`;
      q.fillText(word, x, 146);
    };
    const graph = (hist: number[], max: number, center: number | null, label: string): void => {
      q.fillStyle = '#e9f2ec';
      q.font = `800 28px ${FONT}`;
      q.textAlign = 'left';
      q.fillText(label, 20, 26);
      const gx = 20;
      const gy = 50;
      const gw = W - 40;
      const gh = H - 70;
      q.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(q, gx, gy, gw, gh, 12);
      q.fill();
      if (center !== null) {
        q.strokeStyle = 'rgba(255,220,140,0.8)';
        q.setLineDash([12, 10]);
        q.lineWidth = 3;
        const cy = gy + gh - (center / max) * gh;
        q.beginPath();
        q.moveTo(gx, cy);
        q.lineTo(gx + gw, cy);
        q.stroke();
        q.setLineDash([]);
      }
      q.strokeStyle = '#5fe08f';
      q.lineWidth = 5;
      q.beginPath();
      const n = hist.length;
      hist.forEach((v, i) => {
        const x = gx + gw - ((n - 1 - i) / 300) * gw;
        const y = gy + gh - (Math.min(max, v) / max) * gh;
        if (i === 0) q.moveTo(x, y);
        else q.lineTo(x, y);
      });
      q.stroke();
    };
    const M = E.meters;
    const Wd = E.words;
    if (this.stage === 0) {
      const n = this.n;
      bar(0, 3, M.above, 1 / 1.1, Wd.air, '#9fd3ff');
      bar(1, 3, M.below, n.below / 1.1, n.below > 0.6 ? Wd.steam : Wd.vacuum, n.below > 0.6 ? '#f2f4f2' : '#4a5fa8');
      bar(2, 3, M.water, n.water, '', '#3f86b0');
    } else if (this.stage === 1) {
      const w = this.w;
      const word = (v: number): string => (v > 0.6 ? Wd.steam : v < 0.3 ? Wd.vacuum : '');
      bar(0, 4, M.above, w.top / 1.1, word(w.top), w.top > 0.6 ? '#f2f4f2' : '#4a5fa8');
      bar(1, 4, M.below, w.bot / 1.1, word(w.bot), w.bot > 0.6 ? '#f2f4f2' : '#4a5fa8');
      bar(2, 4, M.cond, 1 - w.cond, w.cond < 0.3 ? Wd.vacuum : '', '#4a5fa8');
      bar(3, 4, M.temp, w.hot, w.hot > 0.5 ? Wd.hot : Wd.cold, w.hot > 0.5 ? '#e0703a' : '#6fa8e0');
    } else if (this.stage === 2) {
      graph(this.r.hist.map((v) => v), 3, null, E.s3.graph);
    } else {
      graph(this.gv.hist, 2.8, Governor.TARGET, E.s4.graph);
      q.fillStyle = '#e9f2ec';
      q.font = `700 24px ${FONT}`;
      q.textAlign = 'right';
      q.fillText(`${E.s4.throttle} ${Math.round(this.gv.throttle * 100)}%`, W - 30, 26);
    }
    void A_COLOR;
  }
}
