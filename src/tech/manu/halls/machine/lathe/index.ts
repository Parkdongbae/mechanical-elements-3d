// ★ machine-lathe-game 「선반으로 깎기」(주인) — 셋째 구역 북쪽 벽 앞 공작실(x 7.6 ~ 14.0, z −13 ~ −7.9).
// 방 안에는 공작실 겉모습(낮은 벽돌 칸막이·나무 난간·간판·움직이지 않는 선반)만 두고, [E] 로 들어가면 전용 장면(scene.ts, isolate)에서 체험한다.
// 단계: 1 켜기 전 점검(여섯 칸) → 2 회전수 고르기(재료·식·단) → 3 거친 깎기(깊이·이송·길이 방향 깎기) → 4 재고 마무리 깎기(끄고 멈춘 뒤 재기 → 얕은 깎기 → 다시 재기).
// 쉬움: 해야 할 칸이 반짝이고 값이 보인다. 보통: 예상 지름을 고르고, 캘리퍼스 눈금을 스스로 읽는다.
// 실패(모두 「무슨 일이 생겼고 왜」 + 모형 반응, 다치는 장면 없음): 점검 빠뜨림 여섯 · 너무 빠른 단(칼이 붉어짐) · 너무 느린 단 ·
//   너무 깊이(공구가 걸려 멈춤) · 이송이 너무 큼(멈춤) · 예상 지름 틀림 · 너무 깎음(되돌릴 수 없음) · 도는 중에 재기 · 마무리에 큰 이송(겉이 거침) ·
//   마무리 없이 끝내기 · 재지 않고 깎아 치수를 지나침 · 눈금 잘못 읽기.
// 시범 보기는 네 단계를 스스로 마치고 성공으로 끝난다. 앞 단계를 건너뛰면 앞 단계는 바른 값으로 채운다.
// 개발 중에는 window.__machineLathe 로 상태를 읽고(검증 스크립트), fast 로 시간을 빠르게 돌린다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, Marker, canvasTex, ensureCss, el, resultLine, setHook, photosInto, C_COLOR, clamp01, smooth } from '../common';
import { LATHE, UI, fill } from '../data';
import type { Slot } from '../zone';
import { SHOP_X, SHOP_W, SHOP_FRONT } from '../zone';
import { buildLathe, buildLatheScene, workGeometry, ORIGIN, AX, VS, CHUCK_X, BAR_END, CUT_L, NSLICE, CAR_HOME, type LatheScene } from './scene';
import { LatheSim, STEPS, VC, FEEDS, D0, TARGET, TOL, ROUGH_OK, MAX_DEPTH, bestStep, rpmFor, vcFor, passSeconds, vernier, type CutResult } from './sim';
import { Timeline } from '../a/base';
import { noteEl } from '../../../../shared/note';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

const LA = LATHE;
type Stage = 0 | 1 | 2 | 3;
type Power = 'off' | 'on' | 'stopping';
/** 바이트 끝이 가로 이송대 z 에서 얼마나 앞(−z)인지 */
const TIP = 0.023;
/** 한 번 깎는 그림 시간(초, 실제보다 빠름) */
const PASS = 2.6;

/** 공작실 겉모습 + 전시대 */
export function buildLatheShop(c: Ctx, s: Slot): Part {
  const M = c.M;
  const x0 = SHOP_X - SHOP_W / 2;
  const x1 = SHOP_X + SHOP_W / 2;
  const back = -12.95;
  const front = SHOP_FRONT;
  const f = new THREE.Group();
  const bx = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    f.add(m);
  };
  // 낮은 벽돌 칸막이(양옆) + 나무 갓
  for (const x of [x0, x1]) {
    bx(0.24, 1.1, front - back, x, 0.55, (front + back) / 2, M.brick);
    bx(0.3, 0.06, front - back + 0.04, x, 1.13, (front + back) / 2, M.woodDark);
  }
  // 앞 나무 난간(가운데 1.6 m 트임)
  const gap = 1.6;
  const seg = (SHOP_W - gap) / 2;
  for (const sx of [-1, 1]) {
    const cx = SHOP_X + sx * (gap / 2 + seg / 2);
    bx(seg, 0.06, 0.08, cx, 0.95, front, M.wood);
    bx(seg, 0.05, 0.06, cx, 0.5, front, M.wood);
    for (let k = 0; k <= 3; k++) bx(0.07, 1.0, 0.07, cx - seg / 2 + (k * seg) / 3, 0.5, front, M.woodDark);
    c.kit.collider.addBox(cx, front, seg / 2, 0.12);
  }
  for (const x of [x0, x1]) c.kit.collider.addBox(x, (front + back) / 2, 0.16, (front - back) / 2);
  // 간판 기둥 둘 + 간판
  for (const sx of [-1, 1]) bx(0.1, 3.0, 0.1, SHOP_X + sx * (gap / 2 + 0.1), 1.5, front, M.woodDark);
  const signTex = canvasTex(1024, 180, (q) => {
    q.fillStyle = '#231c1a';
    roundRect(q, 0, 0, 1024, 180, 22);
    q.fill();
    q.strokeStyle = css(C_COLOR);
    q.lineWidth = 8;
    roundRect(q, 10, 10, 1004, 160, 16);
    q.stroke();
    q.fillStyle = '#f8f3ef';
    q.font = `900 64px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(LA.shopTag, 512, 94);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.53), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: c.bright ? 0.5 : 0.9 }));
  sign.position.set(SHOP_X, 2.75, front + 0.07);
  f.add(sign);
  // 안: 노란 안전선
  const lineM = c.P.get('mc:safeLine', () => new THREE.MeshStandardMaterial({ color: 0xe8b923, roughness: 0.6 }));
  for (const [w, d, x, z] of [
    [2.4, 0.05, SHOP_X, -9.2],
    [2.4, 0.05, SHOP_X, -11.6],
    [0.05, 2.4, SHOP_X - 1.2, -10.4],
    [0.05, 2.4, SHOP_X + 1.2, -10.4]
  ] as const) bx(w, 0.006, d, x, 0.008, z, lineM);
  f.traverse((o) => o.updateMatrix());
  c.statics.add(f);
  // 움직이지 않는 선반(장면과 같은 꼴)
  const show = buildLathe(c, false);
  show.group.position.set(SHOP_X, 0, -10.4);
  show.group.traverse((o) => o.updateMatrix());
  c.statics.add(show.group);
  c.kit.collider.addBox(SHOP_X, -10.4, 0.8, 0.3);
  // 공작실 안 조명
  const lamp = new THREE.SpotLight(0xfff0dc, 330, 0, 0.5, 0.5, 2);
  lamp.position.set(SHOP_X, 4.6, -8.6);
  lamp.target.position.set(SHOP_X, 1.0, -10.4);
  c.kit.root.add(lamp, lamp.target);

  const scene = buildLatheScene(c);
  c.kit.root.add(scene.group);
  const exp = new LatheExp(scene);
  c.kit.station({ id: LA.id, title: LA.title, pos: [s.pos[0], s.pos[1] + 0.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.4, verb: LA.verb, experience: exp, desc: LA.desc });
  return {
    update(dt, t) {
      if (scene.group.visible) exp.tick(dt, t);
    },
    dispose() {
      exp.exit();
      setHook('__machineLathe', null);
    }
  };
}

type ResLine = { el: HTMLElement; set(kind: 'ok' | 'bad' | 'info' | '', text: string): void; kind(): string };

interface Ui {
  res: ResLine;
  tip: HTMLElement;
}

class LatheExp implements Experience {
  private x: ExperienceCtx | null = null;
  private host: HTMLElement | null = null;
  private hud: HTMLCanvasElement | null = null;
  private hudWrap: HTMLElement | null = null;
  private hudT = 0;
  private stageSeg: HTMLElement | null = null;
  private stageCtl: { set(i: number): void } | null = null;
  private levelCtl: { set(i: number): void } | null = null;
  private resBox: HTMLElement | null = null;
  private ui: Ui | null = null;
  private resKind: 'ok' | 'bad' | 'info' | '' = '';
  private resText = '';
  private stage: Stage = 0;
  private easy = true;
  private done = [false, false, false, false];
  private demo = false;
  private tl = new Timeline();
  private sim = new LatheSim();
  private power: Power = 'off';
  private spin = 0; // 지금 돌기(rad/s, 그림)
  private ang = 0;
  /** 깎는 중 */
  private pass: { t: number; after: number; onEnd: () => void } | null = null;
  private jam = 0;
  private wobble = 0;
  private heat = 0;
  private heatTo = 0;
  private caliperT = 0;
  /** 보통: 깎기 전에 예상 지름을 고르는 중 */
  private asking = false;
  /** 보통: 캘리퍼스 눈금을 읽는 중(값) */
  private reading: number | null = null;
  private prof = new Float32Array(NSLICE).fill(D0 / 2);
  private rough: Float32Array | null = null;
  private profDirty = true;
  private marker = new Marker(0.06);
  private chipN = 0;
  private chipP: THREE.Vector3[] = [];
  private chipV: THREE.Vector3[] = [];
  private chipR: THREE.Euler[] = [];
  private chipLive: boolean[] = [];
  private dummy = new THREE.Object3D();
  private carX = CAR_HOME;
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private s: LatheScene) {
    setHook('__machineLathe', this);
    this.drawGear();
    this.drawDial();
    s.group.add(this.marker.mesh);
  }

  // ───── 검증용 ─────
  state(): Record<string, unknown> {
    const m = this.sim;
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      demo: this.demo,
      power: this.power,
      spin: +this.spin.toFixed(2),
      checks: [...m.checks],
      material: m.material,
      step: m.step,
      rpm: m.rpm,
      d: +m.d.toFixed(3),
      ticks: m.ticks,
      feed: FEEDS[m.feed],
      measured: m.measured,
      finishCuts: m.finishCuts,
      roughSurface: m.roughSurface,
      asking: this.asking,
      reading: this.reading,
      passing: !!this.pass,
      heat: +this.heat.toFixed(2),
      marker: this.marker.mesh.visible,
      kind: this.resKind,
      text: this.resText,
      tip: this.ui?.tip.textContent ?? ''
    };
  }
  /** 검증용: 단계·점검·재료·단·깊이 칸·이송 맞추기 */
  stageTo(i: number): void {
    this.goStage(i as Stage);
  }
  level(i: number): void {
    this.easy = i === 0;
    this.levelCtl?.set(i);
    this.asking = false;
    this.reading = null;
    this.render();
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(LA.title, LA.line);
    this.levelCtl = p.choices(LA.levels, (i) => this.level(i));
    const seg = p.choices(LA.stages, (i) => this.goStage(i as Stage));
    this.stageSeg = seg.el;
    this.stageCtl = seg;
    // 결과 줄을 조작 칸 위에 두어 창을 내리지 않아도 보이게 한다
    this.resBox = el('div');
    p.body.appendChild(this.resBox);
    this.host = el('div');
    p.body.appendChild(this.host);
    p.text(LA.desc);
    const notes = el('p', 'mk-exp-note');
    notes.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('bigger'), ' ', noteEl('faster'));
    p.body.appendChild(notes);
    p.text(LA.note, 'mk-exp-note');
    p.text(LA.more, 'mk-exp-note');
    photosInto(p.body, LA.id); // 사진 표의 「옛 선반」(다른 전시대와 같이 창 안에 출처와 함께)
    // 화면 위 계기(막대 단면·회전수·절삭 속도·깊이·이송·지름·상태)
    this.hudWrap = el('div');
    Object.assign(this.hudWrap.style, {
      position: 'absolute',
      left: '50%',
      top: window.innerWidth < 700 ? '118px' : '12px',
      transform: 'translateX(-50%)',
      width: 'min(600px, 94vw)',
      padding: '6px 8px',
      borderRadius: '12px',
      background: 'rgba(18,22,22,.86)',
      border: '1px solid rgba(69,165,148,.6)',
      pointerEvents: 'none'
    });
    this.hud = el('canvas');
    this.hud.width = 1200;
    this.hud.height = 250;
    Object.assign(this.hud.style, { width: '100%', display: 'block' });
    this.hudWrap.appendChild(this.hud);
    x.layer.appendChild(this.hudWrap);
    this.easy = true;
    this.done = [false, false, false, false];
    this.sim = new LatheSim();
    this.resetVisual();
    this.goStage(0);
    this.view();
  }

  exit(): void {
    if (!this.x) return;
    this.tl.cancel();
    this.s.group.visible = false;
    this.hudWrap?.remove();
    this.hudWrap = this.hud = null;
    this.x = null;
    this.host = null;
    this.ui = null;
    this.resBox = null;
    this.demo = false;
    this.pass = null;
    this.power = 'off';
    this.spin = 0;
    this.marker.hide();
    this.s.caliper.visible = false;
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const o = ORIGIN;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.3 : 1.2;
    // 넓은 화면은 창이 오른쪽을 덮으므로 과녁을 오른쪽으로 옮겨 선반이 왼쪽 빈자리에 오게 한다
    const side = asp >= 1.3 ? 0.42 : 0;
    const tgt: [number, number, number] = [o.x + side - 0.05, AX - 0.02, o.z];
    // 좁은 화면은 창이 아래를 덮어 과녁을 낮춘다(선반이 화면 위쪽에)
    if (asp < 0.7) tgt[1] -= 0.02;
    x.focus({ pos: [tgt[0] + 0.2 * k, tgt[1] + 0.85 * k, tgt[2] + 2.2 * k], target: tgt }, 1.0);
    x.setOrbitLimits(0.7, 4.5);
  }

  // ───── 단계 ─────

  private goStage(i: Stage, fromDemo = false): void {
    if (!fromDemo) this.tl.cancel();
    this.demo = fromDemo;
    this.stage = i;
    this.stageCtl?.set(i);
    this.prefill();
    this.stopNow();
    this.asking = false;
    this.reading = null;
    this.heatTo = 0;
    this.marker.hide();
    this.resKind = '';
    this.resText = '';
    this.render();
  }

  /** 앞 단계를 안 했으면 바른 값으로 채운다 */
  private prefill(): void {
    const m = this.sim;
    if (this.stage >= 1) m.checks.fill(true);
    if (this.stage >= 2 && (m.step !== bestStep(m.material) || !m.speedOk)) {
      m.step = bestStep(m.material);
      m.speedOk = true;
    }
    if (this.stage >= 3 && m.d > ROUGH_OK) {
      m.roughDone();
      this.syncProfile();
    }
    if (this.stage >= 2) m.ticks = 0;
    this.applyItems();
  }

  private stopNow(): void {
    this.power = 'off';
    this.spin = 0;
    this.pass = null;
    this.jam = 0;
    this.carX = CAR_HOME;
    this.drawDial();
  }

  private resetVisual(): void {
    this.chipN = 0;
    this.chipP = [];
    this.chipV = [];
    this.chipR = [];
    this.chipLive = [];
    this.s.chips.count = 0;
    this.heat = this.heatTo = 0;
    this.syncProfile();
    this.applyItems();
  }

  /** 점검 칸에 따라 모형(척 키·렌치)과 보호구 판 */
  private applyItems(): void {
    const c = this.sim.checks;
    this.s.lathe.wrench.visible = !c[4];
    this.s.lathe.key.visible = !c[5];
    this.drawGear();
  }

  /** 단면 꼴을 지금 지름에 맞춘다(깎는 구간만) */
  private syncProfile(): void {
    const r = this.sim.d / 2;
    const fresh = !this.sim.cut;
    for (let i = 0; i < NSLICE; i++) {
      const xx = CHUCK_X + ((BAR_END - CHUCK_X) * i) / (NSLICE - 1);
      this.prof[i] = fresh || xx < CUT_L ? D0 / 2 : r;
    }
    this.rough = this.sim.roughSurface ? this.ripple() : null;
    this.profDirty = true;
  }

  private ripple(): Float32Array {
    const a = new Float32Array(NSLICE);
    for (let i = 0; i < NSLICE; i++) {
      const xx = CHUCK_X + ((BAR_END - CHUCK_X) * i) / (NSLICE - 1);
      a[i] = xx >= CUT_L ? 0.35 * Math.abs(Math.sin(i * 1.7)) : 0;
    }
    return a;
  }

  private stageLabels(): void {
    this.stageSeg?.querySelectorAll('button').forEach((b, i) => {
      b.textContent = this.done[i] ? `${LA.stages[i]} · ${UI.stageDone}` : LA.stages[i]!;
    });
  }

  // ───── 화면 짓기 ─────

  private btn(parent: HTMLElement, label: string, f: () => void, cls = 'mk-btn'): HTMLButtonElement {
    const b = el('button', cls, label);
    b.type = 'button';
    b.addEventListener('click', () => {
      if (this.demo) {
        this.tl.cancel();
        this.demo = false;
      }
      f();
    });
    parent.appendChild(b);
    return b;
  }

  /** 조작 칸을 다시 짓는다(결과 줄 글은 이어 간다) */
  private render(): void {
    const h = this.host;
    if (!h || !this.resBox) return;
    h.innerHTML = '';
    this.resBox.innerHTML = '';
    this.stageLabels();
    const tip = el('div', 'mc-tip');
    if (this.stage === 0) this.renderCheck(h, tip);
    else if (this.stage === 1) this.renderSpeed(h, tip);
    else if (this.stage === 2) this.renderRough(h, tip);
    else this.renderFinish(h, tip);
    h.appendChild(tip);
    const res = resultLine(this.resBox);
    if (this.resKind) {
      res.el.className = `mc-res ${this.resKind}`;
      res.el.textContent = this.resText;
    }
    this.ui = {
      res: {
        el: res.el,
        set: (k, t) => {
          this.resKind = k;
          this.resText = t;
          res.set(k, t);
          // 성공·실패 글은 창을 그 자리로 옮겨 바로 보이게 한다
          if (k === 'ok' || k === 'bad') res.el.scrollIntoView({ block: 'nearest' });
        },
        kind: () => this.resKind
      },
      tip
    };
    const r2 = el('div', 'mc-row');
    this.btn(r2, UI.demo, () => this.startDemo());
    this.btn(r2, UI.reset, () => this.resetAll());
    h.appendChild(r2);
  }

  private say(k: 'ok' | 'bad' | 'info' | '', t: string): void {
    if (this.ui) this.ui.res.set(k, t);
    else {
      this.resKind = k;
      this.resText = t;
    }
  }

  /** 1단계: 켜기 전 점검 */
  private renderCheck(h: HTMLElement, tip: HTMLElement): void {
    const C = LA.check;
    h.appendChild(el('p', 'mk-exp-note', C.how));
    h.appendChild(el('p', 'mk-exp-note', this.easy ? C.easyNote : C.normalNote));
    const grid = el('div', 'mc-steps');
    const first = this.sim.missing();
    C.items.forEach((it, i) => {
      const done = this.sim.checks[i]!;
      const b = this.btn(grid, done ? `✓ ${it.t}` : it.t, () => this.toggleCheck(i), done ? 'done' : '');
      b.style.flex = '1 1 30%';
      if (this.easy && i === first) b.classList.add('mc-blink');
    });
    h.appendChild(grid);
    const r = el('div', 'mc-row');
    const all = first < 0;
    const on = this.btn(r, this.power === 'on' ? LA.rough.power[1]! : C.on, () => (this.power === 'on' ? this.turnOff() : this.checkOn()), 'mk-btn mk-btn-primary');
    if (this.easy && !all && this.power !== 'on') on.disabled = true;
    if (this.easy && all && this.power !== 'on') on.classList.add('mc-blink');
    h.appendChild(r);
    if (this.easy) tip.textContent = first >= 0 ? C.items[first]!.why : '';
  }

  private toggleCheck(i: number): void {
    this.sim.checks[i] = !this.sim.checks[i];
    this.applyItems();
    this.marker.hide();
    this.render();
    if (this.ui && this.easy && this.sim.checks[i]) this.ui.tip.textContent = LA.check.items[i]!.why;
  }

  private checkOn(): void {
    const C = LA.check;
    const m = this.sim.missing();
    if (m < 0) {
      this.turnOn();
      this.done[0] = true;
      this.say('ok', C.ok);
      this.render();
      return;
    }
    // 빠진 칸: 켜지 않거나 곧바로 멈춘다(다치는 장면 없이)
    const L = this.s.lathe;
    if (m === 3) {
      this.power = 'on';
      this.spin = 6;
      this.wobble = 0.9;
      this.tl.add(0.9, () => {
        this.stopNow();
        this.render();
      });
      this.marker.at(this.s.group, [CHUCK_X - 0.02, AX + 0.12, 0.1]);
    } else if (m === 4) {
      this.power = 'on';
      this.spin = 5;
      this.tl.add(0.4, () => {
        this.stopNow();
        this.render();
      });
      this.marker.at(this.s.group, [L.wrench.position.x, L.wrench.position.y + 0.06, 0.04]);
    } else if (m === 5) {
      this.marker.at(this.s.group, [CHUCK_X - 0.04, AX + 0.2, 0.06]);
    } else {
      this.marker.at(this.s.group, [-2.0, 1.75, -2.3]);
    }
    this.say('bad', C.fails[m]!);
    this.render();
  }

  private turnOn(): void {
    if (this.sim.step < 0) this.sim.step = 1;
    this.power = 'on';
    this.marker.hide();
    this.drawDial();
  }

  private turnOff(): void {
    if (this.power === 'on') this.power = 'stopping';
    this.drawDial();
    this.render();
  }

  /** 2단계: 회전수 고르기 */
  private renderSpeed(h: HTMLElement, tip: HTMLElement): void {
    const S = LA.speed;
    const m = this.sim;
    h.appendChild(el('p', 'mk-exp-note', S.how));
    h.appendChild(el('p', 'mk-exp-note', this.easy ? S.easyNote : S.normalNote));
    const r1 = el('div', 'mc-row');
    S.materials.forEach((t, i) => {
      this.btn(r1, `${t} · ${S.bands[i]}`, () => this.pickMaterial(i), i === m.material ? 'mk-btn mk-btn-primary' : 'mk-btn');
    });
    h.appendChild(r1);
    h.appendChild(el('p', 'mk-exp-note', S.word));
    h.appendChild(el('p', 'mc-count', S.formula));
    const [a, b] = VC[m.material]!;
    const v = a === b ? `${a}` : `${a}~${b}`;
    const nIdeal = a === b ? `${Math.round(rpmFor(a, D0))}` : `${Math.round(rpmFor(a, D0))}~${Math.round(rpmFor(b, D0))}`;
    if (this.easy) h.appendChild(el('p', 'mk-exp-note', fill(S.calc, { 재료: S.materials[m.material]!, 속도: v, 회전수: nIdeal })));
    const steps = el('div', 'mc-steps');
    const best = bestStep(m.material);
    STEPS.forEach((_n, i) => {
      const bt = this.btn(steps, `${S.steps[i]} ${S.stepUnit}`, () => this.pickStep(i), i === m.step ? 'on' : '');
      if (this.easy && i === best && m.step !== best) bt.classList.add('mc-blink');
    });
    h.appendChild(steps);
    if (m.step >= 0) h.appendChild(el('p', 'mc-count', fill(S.now, { 속도: Math.round(vcFor(STEPS[m.step]!, D0)) })));
    const r2 = el('div', 'mc-row');
    const set = this.btn(r2, S.set, () => this.setSpeed(), 'mk-btn mk-btn-primary');
    if (m.step < 0) set.disabled = true;
    h.appendChild(r2);
    tip.textContent = this.easy ? `${S.small} ${S.hard}` : '';
  }

  private pickMaterial(i: number): void {
    this.sim.material = i;
    this.sim.speedOk = false;
    this.heatTo = 0;
    this.marker.hide();
    this.say('', '');
    this.render();
  }

  private pickStep(i: number): void {
    this.sim.step = i;
    this.sim.speedOk = false;
    this.drawDial();
    this.render();
  }

  private setSpeed(): void {
    const S = LA.speed;
    const m = this.sim;
    if (m.step < 0) return;
    this.turnOn();
    const best = bestStep(m.material);
    this.marker.hide();
    if (m.step === best) {
      m.speedOk = true;
      this.heatTo = 0;
      this.done[1] = true;
      this.say('ok', S.ok);
    } else if (m.step > best) {
      m.speedOk = false;
      this.heatTo = 1;
      this.marker.at(this.s.group, [this.carX, AX + 0.05, 0.1]);
      this.say('bad', S.fast);
    } else {
      m.speedOk = false;
      this.heatTo = 0;
      this.say('bad', S.slow);
    }
    this.render();
  }

  /** 깊이·이송 조작 줄(3·4단계 공통) */
  private depthRows(h: HTMLElement, finish: boolean): void {
    const R = LA.rough;
    const m = this.sim;
    const pr = el('div', 'mc-row');
    this.btn(pr, R.power[0]!, () => {
      this.turnOn();
      this.render();
    }, this.power === 'on' ? 'mk-btn mk-btn-primary' : 'mk-btn');
    this.btn(pr, R.power[1]!, () => this.turnOff(), this.power !== 'on' ? 'mk-btn mk-btn-primary' : 'mk-btn');
    h.appendChild(pr);
    h.appendChild(el('p', 'mc-count', `${R.depth}: ${fill(R.depthVal, { 깊이: m.depth.toFixed(1), 칸: m.ticks })}`));
    const dr = el('div', 'mc-row');
    this.btn(dr, R.dPlus1, () => this.depthBy(1));
    this.btn(dr, R.dPlus10, () => this.depthBy(10));
    this.btn(dr, R.dMinus, () => this.depthBy(-1));
    this.btn(dr, R.dZero, () => this.depthBy(0));
    h.appendChild(dr);
    h.appendChild(el('p', 'mk-exp-note', R.feed));
    const fr = el('div', 'mc-row');
    R.feeds.forEach((t, i) => {
      const b = this.btn(fr, t, () => this.pickFeed(i), i === m.feed ? 'mk-btn mk-btn-primary' : 'mk-btn');
      if (this.easy && finish && i === 1 && m.feed !== 1) b.classList.add('mc-blink');
    });
    h.appendChild(fr);
    if (this.easy && m.ticks > 0) h.appendChild(el('p', 'mk-exp-note', fill(R.easyHint, { 깊이: m.depth.toFixed(1), 줄음: (2 * m.depth).toFixed(1), 후: (m.d - 2 * m.depth).toFixed(2) })));
  }

  /** 깊이 칸 바꾸기(0 이면 깊이 빼기) */
  depthBy(d: number): void {
    const m = this.sim;
    m.ticks = d === 0 ? 0 : Math.max(0, Math.min(40, m.ticks + d));
    this.asking = false;
    this.render();
  }

  pickFeed(i: number): void {
    this.sim.feed = i;
    this.asking = false;
    this.render();
  }

  /** 3단계: 거친 깎기 */
  private renderRough(h: HTMLElement, tip: HTMLElement): void {
    const R = LA.rough;
    h.appendChild(el('p', 'mk-exp-note', R.how));
    h.appendChild(el('p', 'mk-exp-note', this.easy ? R.easyNote : R.normalNote));
    this.depthRows(h, false);
    const r = el('div', 'mc-row');
    this.btn(r, R.cut, () => this.cut(), 'mk-btn mk-btn-primary');
    this.btn(r, R.newBar, () => this.newBar());
    h.appendChild(r);
    if (this.asking) this.askBox(h);
    tip.textContent = this.easy ? fill(R.dia, { 지름: this.sim.d.toFixed(2) }) : '';
  }

  /** 보통: 예상 지름 고르기(가운데가 맞음) */
  private askBox(h: HTMLElement): void {
    const R = LA.rough;
    const m = this.sim;
    const box = el('div');
    box.appendChild(el('p', 'mc-count', R.ask));
    const d = m.depth;
    const opts = [m.d - d, m.d - 2 * d, m.d - 4 * d];
    const r = el('div', 'mc-row');
    opts.forEach((v, i) => this.btn(r, `${v.toFixed(2)} mm`, () => this.predict(i)));
    box.appendChild(r);
    h.appendChild(box);
  }

  predict(i: number): void {
    const d = this.sim.depth;
    if (i === 1) {
      this.asking = false;
      this.cut(true);
    } else this.say('bad', fill(LA.rough.wrongPredict, { 깊이: d.toFixed(1), 줄음: (2 * d).toFixed(1) }));
  }

  /** 4단계: 재고 마무리 깎기 */
  private renderFinish(h: HTMLElement, tip: HTMLElement): void {
    const F = LA.finish;
    const m = this.sim;
    h.appendChild(el('p', 'mk-exp-note', F.how));
    h.appendChild(el('p', 'mk-exp-note', this.easy ? F.easyNote : F.normalNote));
    h.appendChild(el('p', 'mc-count', F.band));
    const mr = el('div', 'mc-row');
    this.btn(mr, F.measure, () => this.measure(), 'mk-btn mk-btn-primary');
    h.appendChild(mr);
    if (this.reading !== null) this.readBox(h, this.reading);
    h.appendChild(el('p', 'mc-count', m.measured !== null ? fill(F.measured, { 값: m.measured.toFixed(2) }) : this.easy ? fill(LA.rough.dia, { 지름: m.d.toFixed(2) }) : F.hidden));
    this.depthRows(h, true);
    const r = el('div', 'mc-row');
    this.btn(r, LA.rough.cut, () => this.cut(), 'mk-btn mk-btn-primary');
    this.btn(r, F.done, () => this.finishDone());
    this.btn(r, LA.rough.newBar, () => this.newBar());
    h.appendChild(r);
    if (this.asking) this.askBox(h);
    tip.textContent = this.easy ? F.spin : '';
  }

  /** 보통: 버니어 눈금 그림 + 값 고르기(가운데가 맞음) */
  private readBox(h: HTMLElement, v: number): void {
    const F = LA.finish;
    const vr = vernier(v);
    const cv = el('canvas', 'mc-cv');
    cv.width = 900;
    cv.height = 230;
    drawVernier(cv.getContext('2d')!, vr.value, false);
    h.appendChild(cv);
    h.appendChild(el('p', 'mc-count', F.readAsk));
    const opts = [vr.value + 0.5, vr.value, vr.value - 0.04];
    const r = el('div', 'mc-row');
    opts.forEach((o, i) => this.btn(r, `${o.toFixed(2)} mm`, () => this.read(i)));
    h.appendChild(r);
  }

  read(i: number): void {
    const F = LA.finish;
    if (this.reading === null) return;
    const vr = vernier(this.reading);
    if (i === 1) {
      this.sim.measured = vr.value;
      this.reading = null;
      this.say('info', fill(F.read, { 어미: vr.main, 칸: vr.k, 값: vr.value.toFixed(2) }));
      this.render();
    } else this.say('bad', F.wrongRead);
  }

  // ───── 동작 ─────

  cut(predicted = false): void {
    const R = LA.rough;
    const m = this.sim;
    if (this.pass) return this.say('info', R.busy);
    this.marker.hide();
    // 먼저 깎이지 않는 경우
    if (this.power !== 'on') return this.say('bad', R.off);
    if (m.ticks <= 0) return this.say('bad', R.zero);
    if (m.depth > MAX_DEPTH + 1e-9 || FEEDS[m.feed]! > 0.5) {
      const deep = m.depth > MAX_DEPTH + 1e-9;
      this.jamNow();
      this.say('bad', deep ? R.deep : R.bigFeed);
      return;
    }
    if (!this.easy && !predicted && !this.demo) {
      this.asking = true;
      this.resKind = '';
      this.resText = '';
      this.render();
      return;
    }
    const wasMeasured = m.measured !== null;
    const res = m.tryCut(true) as Extract<CutResult, { kind: 'cut' }>;
    const finish = this.stage === 3;
    if (finish) m.finishCuts++;
    const secs = passSeconds(FEEDS[m.feed]!, m.rpm);
    this.render();
    this.say('info', fill(R.pass, { 전: res.before.toFixed(2), 후: res.after.toFixed(2) }));
    this.pass = {
      t: 0,
      after: res.after,
      onEnd: () => {
        const after = res.after;
        // 한 번 깎으면 깊이 칸을 0 으로(다음 깊이는 새로 정한다)
        m.ticks = 0;
        if (finish && res.rough) {
          m.roughSurface = true;
          this.rough = this.ripple();
          this.profDirty = true;
        }
        const mid: [number, number, number] = [(CUT_L + BAR_END) / 2, AX + 0.08, 0.06];
        if (after < TARGET - TOL - 1e-9) {
          this.done[this.stage] = false;
          this.marker.at(this.s.group, mid);
          if (finish && !wasMeasured) this.say('bad', LA.finish.noMeasure);
          else this.say('bad', fill(R.over, { 지름: after.toFixed(2) }));
        } else if (finish && res.rough) {
          this.marker.at(this.s.group, mid);
          this.say('bad', LA.finish.roughFeed);
        } else if (!finish && after <= ROUGH_OK + 1e-9) {
          this.done[2] = true;
          this.say('ok', R.ok);
        } else if (finish) {
          if (after <= TARGET + TOL + 1e-9) this.say('info', LA.finish.needMeasure);
          else this.say('info', fill(LA.finish.notYet, { 지름: after.toFixed(2) }));
        } else {
          this.say('info', `${fill(R.pass, { 전: res.before.toFixed(2), 후: after.toFixed(2) })} ${fill(R.time, { 초: Math.round(secs) })}`);
        }
        this.render();
      }
    };
  }

  private jamNow(): void {
    this.jam = 0.8;
    this.power = 'off';
    this.spin = 0;
    this.marker.at(this.s.group, [this.carX, AX + 0.06, 0.1]);
    this.drawDial();
    this.render();
  }

  newBar(): void {
    this.stopNow();
    // 마무리 단계의 새 막대는 거친 깎기를 마친 막대로 준다(마무리만 다시 연습)
    if (this.stage === 3) this.sim.roughDone();
    else this.sim.newBar();
    this.done[this.stage] = false;
    this.asking = false;
    this.reading = null;
    this.marker.hide();
    this.resetVisual();
    this.resKind = '';
    this.resText = '';
    this.render();
  }

  measure(): void {
    const F = LA.finish;
    if (this.pass) return this.say('info', LA.rough.busy);
    if (this.power === 'on') {
      this.marker.at(this.s.group, [CHUCK_X - 0.02, AX + 0.12, 0.1]);
      return this.say('bad', F.spin);
    }
    if (this.power === 'stopping' || this.spin > 0.05) return this.say('info', F.stopping);
    this.marker.hide();
    this.caliperT = 4;
    const v = vernier(this.sim.d);
    if (this.easy || this.demo) {
      this.sim.measured = v.value;
      this.reading = null;
      this.say('info', fill(F.read, { 어미: v.main, 칸: v.k, 값: v.value.toFixed(2) }));
    } else {
      this.reading = v.value;
      this.resKind = '';
      this.resText = '';
    }
    this.render();
  }

  finishDone(): void {
    const F = LA.finish;
    const m = this.sim;
    if (m.finishCuts === 0) return this.say('bad', F.roughOnly);
    if (m.roughSurface) return this.say('bad', F.roughFeed);
    if (m.measured === null) return this.say('info', F.needMeasure);
    if (Math.abs(m.measured - TARGET) <= TOL + 1e-9) {
      this.done[3] = true;
      this.say('ok', `${fill(F.ok, { 지름: m.measured.toFixed(2) })} ${LA.result}`);
      this.render();
      return;
    }
    if (m.measured > TARGET + TOL) return this.say('info', fill(F.notYet, { 지름: m.measured.toFixed(2) }));
    this.say('bad', fill(LA.rough.over, { 지름: m.measured.toFixed(2) }));
  }

  resetAll(): void {
    this.tl.cancel();
    this.demo = false;
    this.sim = new LatheSim();
    this.done = [false, false, false, false];
    this.stopNow();
    this.resetVisual();
    this.goStage(0);
  }

  /** 시범 보기: 네 단계를 차례로(끝은 성공) */
  startDemo(): void {
    this.resetAll();
    this.demo = true;
    const D = LA.demo;
    const T = this.tl;
    const say = (i: number): void => this.say('info', D[i]!);
    const again = (st: Stage): void => this.goStage(st, true);
    T.add(0.3, () => say(0));
    for (const i of [0, 1, 2]) T.add(0.6, () => this.demoCheck(i));
    T.add(0.6, () => say(1));
    for (const i of [3, 4, 5]) T.add(0.6, () => this.demoCheck(i));
    T.add(0.8, () => this.checkOn());
    T.add(1.6, () => {
      again(1);
      this.sim.material = 0;
      this.sim.step = 2;
      this.render();
      say(2);
    });
    T.add(1.6, () => this.setSpeed());
    T.add(1.8, () => {
      again(2);
      this.turnOn();
      this.sim.feed = 0;
      this.sim.ticks = 10;
      this.render();
      say(3);
    });
    T.add(1.0, () => this.cut());
    T.add(PASS + 0.8, () => {
      // 한 번 깎으면 깊이 칸이 0 으로 돌아가니, 두 번째 거친 깎기 전에 깊이 1 mm 를 다시 넣는다(빠뜨리면 시범 중에 「깊이를 넣지 않으면」 실패 글이 뜨고 3단계가 끝나지 않았음)
      this.sim.ticks = 10;
      this.render();
      say(4);
      this.cut();
    });
    T.add(PASS + 1.0, () => {
      again(3);
      this.turnOn();
      this.turnOff();
      say(5);
    });
    T.add(2.4, () => this.measure());
    T.add(1.6, () => {
      this.turnOn();
      this.sim.feed = 1;
      this.sim.ticks = 5;
      this.render();
      say(6);
    });
    T.add(1.0, () => this.cut());
    T.add(PASS + 0.6, () => {
      this.turnOff();
      say(7);
    });
    T.add(2.4, () => this.measure());
    T.add(1.4, () => {
      this.finishDone();
      if (this.done[3]) this.say('ok', LA.demoDone);
      this.demo = false;
    });
  }

  private demoCheck(i: number): void {
    this.sim.checks[i] = true;
    this.applyItems();
    this.render();
  }

  // 검증용 짧은 이름(window.__machineLathe 에서 call:이름=값)
  check(i: number): void {
    this.toggleCheck(i);
  }
  on(): void {
    if (this.stage === 0) this.checkOn();
    else {
      this.turnOn();
      this.render();
    }
  }
  off(): void {
    this.turnOff();
  }
  material(i: number): void {
    this.pickMaterial(i);
  }
  step(i: number): void {
    this.pickStep(i);
  }
  set(): void {
    this.setSpeed();
  }

  // ───── 움직임 ─────

  update(): void {
    // 움직임은 tick(공작실 Part 가 장면이 보일 때 부른다)
  }

  tick(dt0: number, t: number): void {
    const dt = dt0 * this.fast;
    this.tl.update(dt);
    this.marker.update(t);
    const L = this.s.lathe;
    const m = this.sim;
    // 주축 돌기
    if (this.power === 'stopping') {
      this.spin = Math.max(0, this.spin - dt * 12);
      if (this.spin <= 0.01) {
        this.spin = 0;
        this.power = 'off';
        this.drawDial();
        this.render();
      }
    } else {
      const target = this.power === 'on' ? 6 + (m.rpm / 2000) * 16 : 0;
      this.spin += (target - this.spin) * Math.min(1, dt * 4);
    }
    this.ang += this.spin * dt0;
    L.chuck.rotation.x = this.ang;
    L.work.rotation.x = this.ang;
    L.lamp.emissiveIntensity = this.power === 'on' ? 2.4 : 0;
    // 흔들림(공작물을 단단히 물리지 않음)
    if (this.wobble > 0) {
      this.wobble = Math.max(0, this.wobble - dt);
      L.work.position.y = AX + Math.sin(t * 50) * 0.004;
      L.work.position.z = Math.cos(t * 50) * 0.004;
    } else {
      L.work.position.y = AX;
      L.work.position.z = 0;
    }
    // 깎기
    const rNow = m.d / 2;
    let tipR = this.stage >= 2 ? rNow - m.depth : rNow + 2;
    if (this.pass) {
      const p = this.pass;
      p.t += dt;
      const k = clamp01(p.t / PASS);
      const xStart = BAR_END + 0.03;
      let cutting = false;
      if (k < 0.15) this.carX = CAR_HOME + (xStart - CAR_HOME) * smooth(0, 1, k / 0.15);
      else if (k < 0.85) {
        this.carX = xStart + (CUT_L - xStart) * ((k - 0.15) / 0.7);
        cutting = true;
      } else this.carX = CUT_L + (CAR_HOME - CUT_L) * smooth(0, 1, (k - 0.85) / 0.15);
      tipR = k < 0.85 ? p.after / 2 : p.after / 2 + 2.5;
      if (cutting) {
        for (let i = 0; i < NSLICE; i++) {
          const xx = CHUCK_X + ((BAR_END - CHUCK_X) * i) / (NSLICE - 1);
          if (xx >= this.carX && xx >= CUT_L && this.prof[i]! > p.after / 2) {
            this.prof[i] = p.after / 2;
            this.profDirty = true;
          }
        }
        L.leadTex.offset.x -= dt * 2;
        L.wheelL.rotation.z -= dt * 3;
        if (Math.random() < dt * 30) this.spawnChip(this.carX, p.after / 2);
      }
      if (k >= 1) {
        this.pass = null;
        this.carX = CAR_HOME;
        this.syncProfile();
        p.onEnd();
      }
    } else {
      this.carX += (CAR_HOME - this.carX) * Math.min(1, dt * 4);
    }
    L.carriage.position.x = this.carX;
    L.cross.position.z = Math.max(0, tipR) * VS + TIP;
    L.wheelR.rotation.z = -m.ticks * 0.6;
    // 공구가 걸려 멈춤: 바이트 떨림
    if (this.jam > 0) {
      this.jam = Math.max(0, this.jam - dt);
      L.cross.position.x = Math.sin(t * 70) * 0.004;
    } else L.cross.position.x = 0;
    // 칼 열(너무 빠른 단)
    const ht = this.heatTo > 0 && this.power === 'on' ? 1 : 0;
    this.heat += (ht - this.heat) * Math.min(1, dt * 2);
    L.bitMat.emissiveIntensity = this.heat * 2.4;
    if (this.profDirty) {
      L.work.geometry.dispose();
      L.work.geometry = workGeometry(this.prof, this.rough);
      this.profDirty = false;
    }
    this.chipsStep(dt);
    // 캘리퍼스(잴 때 막대를 문다)
    if (this.caliperT > 0) {
      this.caliperT = Math.max(0, this.caliperT - dt0);
      const cp = this.s.caliper;
      cp.visible = this.caliperT > 0;
      const r = (m.d / 2) * VS;
      cp.position.set((CUT_L + BAR_END) / 2, AX - 0.11, -r - 0.006);
      const open = Math.max(0, this.caliperT - 3.2) * 0.12;
      this.s.caliperJaw.position.z = 2 * r + 0.012 + open;
    } else this.s.caliper.visible = false;
    // 계기
    this.hudT -= dt0;
    if (this.hudT <= 0) {
      this.hudT = 0.1;
      this.drawHud();
    }
  }

  private spawnChip(x: number, r: number): void {
    const n = 90;
    let i = this.chipN < n ? this.chipN++ : -1;
    if (i < 0) i = Math.floor(Math.random() * n);
    this.chipP[i] = new THREE.Vector3(x, AX - 0.005, r * VS + 0.01);
    this.chipV[i] = new THREE.Vector3((Math.random() - 0.3) * 0.25, 0.25 + Math.random() * 0.3, 0.2 + Math.random() * 0.3);
    this.chipR[i] = new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    this.chipLive[i] = true;
    this.s.chips.count = this.chipN;
  }

  private chipsStep(dt: number): void {
    const ch = this.s.chips;
    let any = false;
    for (let i = 0; i < this.chipN; i++) {
      if (!this.chipLive[i]) continue;
      any = true;
      const p = this.chipP[i]!;
      const v = this.chipV[i]!;
      v.y -= 9.8 * dt * 0.5;
      p.addScaledVector(v, dt);
      const r = this.chipR[i]!;
      r.x += dt * 8;
      r.y += dt * 6;
      if (p.y <= 0.845) {
        p.y = 0.845;
        if (Math.abs(p.z) > 0.22) p.z = Math.sign(p.z) * 0.22;
        this.chipLive[i] = false;
      }
      this.dummy.position.copy(p);
      this.dummy.rotation.copy(r);
      this.dummy.updateMatrix();
      ch.setMatrixAt(i, this.dummy.matrix);
    }
    if (any) ch.instanceMatrix.needsUpdate = true;
  }

  // ───── 그림 ─────

  private drawDial(): void {
    const m = this.sim;
    const on = this.power;
    this.s.lathe.dial.setDraw((g, w, h) => {
      g.fillStyle = '#1b1f22';
      g.beginPath();
      g.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#c9d2d8';
      g.lineWidth = 6;
      g.stroke();
      g.font = `800 30px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      STEPS.forEach((n, i) => {
        const a = Math.PI * (0.75 + (i / 3) * 1.5);
        g.fillStyle = i === m.step ? '#ffd27a' : '#e9eef2';
        g.fillText(String(n), w / 2 + Math.cos(a) * 84, h / 2 + Math.sin(a) * 84);
      });
      const a = m.step >= 0 ? Math.PI * (0.75 + (m.step / 3) * 1.5) : Math.PI * 0.6;
      g.strokeStyle = on === 'on' ? '#ff6a3a' : '#9aa4ab';
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(w / 2, h / 2);
      g.lineTo(w / 2 + Math.cos(a) * 50, h / 2 + Math.sin(a) * 50);
      g.stroke();
    });
  }

  private drawGear(): void {
    const c = this.sim.checks;
    const items = LA.check.items.slice(0, 3);
    this.s.gear.setDraw((g, w, h) => {
      g.fillStyle = '#20262a';
      roundRect(g, 0, 0, w, h, 24);
      g.fill();
      g.fillStyle = '#f2f4f5';
      g.font = `900 40px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText(LA.labels.gear, w / 2, 14);
      items.forEach((it, i) => {
        const x = 20 + i * ((w - 40) / 3);
        const bw = (w - 40) / 3 - 14;
        g.fillStyle = c[i] ? 'rgba(60,170,100,.9)' : 'rgba(255,255,255,.12)';
        roundRect(g, x, 76, bw, 160, 18);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = `800 24px ${FONT}`;
        g.textBaseline = 'middle';
        const words = it.t.split(' · ');
        words.forEach((wd, j) => g.fillText(wd, x + bw / 2, 156 + (j - (words.length - 1) / 2) * 32));
      });
    });
  }

  private drawHud(): void {
    const cv = this.hud;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    const W = cv.width;
    const m = this.sim;
    const Hd = LA.hud;
    g.clearRect(0, 0, W, cv.height);
    // 왼쪽: 막대 단면(반지름 쪽을 크게 늘려 그림)
    const px0 = 30;
    const px1 = 640;
    const cyM = 150;
    const sc = 7.5; // px / mm
    const yOf = (r: number): number => cyM - (r - 10) * sc;
    g.fillStyle = '#e8eef0';
    g.font = `800 26px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(Hd.profile, px0, 6);
    g.fillStyle = 'rgba(190,198,206,.9)';
    g.beginPath();
    g.moveTo(px0, cyM + 70);
    for (let i = 0; i < NSLICE; i++) {
      const xx = px0 + ((px1 - px0) * i) / (NSLICE - 1);
      const r = this.prof[i]! + (this.rough ? this.rough[i]! : 0);
      g.lineTo(xx, yOf(r));
    }
    g.lineTo(px1, cyM + 70);
    g.closePath();
    g.fill();
    // 목표 선
    g.setLineDash([10, 8]);
    g.lineWidth = 3;
    g.strokeStyle = '#ffd27a';
    g.beginPath();
    g.moveTo(px0, yOf(TARGET / 2));
    g.lineTo(px1, yOf(TARGET / 2));
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#ffd27a';
    g.font = `800 22px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(Hd.target, px1, yOf(TARGET / 2) + 4);
    // 바이트 자리(삼각형)
    const tx = Math.min(px1 + 30, px0 + ((px1 - px0) * (this.carX - CHUCK_X)) / (BAR_END - CHUCK_X));
    const tr = this.pass ? this.pass.after / 2 : this.stage >= 2 ? m.d / 2 - m.depth : m.d / 2 + 1;
    g.fillStyle = '#e4c25a';
    g.beginPath();
    g.moveTo(tx, yOf(tr));
    g.lineTo(tx - 14, yOf(tr) - 30);
    g.lineTo(tx + 14, yOf(tr) - 30);
    g.closePath();
    g.fill();
    // 오른쪽: 값
    const vx = 690;
    const rows: [string, string][] = [
      [Hd.rpm, m.rpm ? `${m.rpm}` : '—'],
      [Hd.vc, m.rpm ? `${Math.round(vcFor(m.rpm, m.d))} m/분` : '—'],
      [Hd.depth, `${m.depth.toFixed(1)} mm`],
      [Hd.feed, `${FEEDS[m.feed]} mm`],
      [Hd.dia, this.easy ? `${m.d.toFixed(2)} mm` : m.measured !== null ? `${m.measured.toFixed(2)} mm` : '?'],
      ['', Hd.state[this.power === 'on' ? 1 : this.power === 'stopping' ? 2 : 3]!]
    ];
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    rows.forEach(([a, b], i) => {
      const y = 26 + i * 38;
      g.fillStyle = '#9fd8cc';
      g.font = `800 24px ${FONT}`;
      g.fillText(a, vx, y);
      g.fillStyle = i === 5 ? (this.power === 'on' ? '#ff8a5a' : '#bfe8c8') : '#ffffff';
      g.font = `900 28px ${FONT}`;
      g.fillText(b, vx + 190, y);
    });
  }
}

/** 버니어 캘리퍼스 눈금(어미자 mm 눈금 + 아들자 50칸, 아들자 0 = 값 v). mark 면 꼭 맞는 눈금을 짚는다 */
export function drawVernier(g: CanvasRenderingContext2D, v: number, mark: boolean): void {
  const W = g.canvas.width;
  g.fillStyle = '#e9edf0';
  g.fillRect(0, 0, W, g.canvas.height);
  const pxmm = 16; // 1 mm 당 px
  const start = Math.floor(v) - 8;
  const x0 = 60;
  const xOf = (mm: number): number => x0 + (mm - start) * pxmm;
  // 어미자(눈금 1 mm, 10 mm 마다 숫자는 cm)
  g.fillStyle = '#c9ced3';
  g.fillRect(0, 20, W, 90);
  g.strokeStyle = '#1b1f22';
  g.fillStyle = '#1b1f22';
  g.font = `800 22px ${FONT}`;
  g.textAlign = 'center';
  for (let mm = start; xOf(mm) < W; mm++) {
    const x = xOf(mm);
    const len = mm % 10 === 0 ? 46 : mm % 5 === 0 ? 34 : 22;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, 110);
    g.lineTo(x, 110 - len);
    g.stroke();
    if (mm % 10 === 0) g.fillText(String(mm / 10), x, 36);
  }
  // 아들자: 0 이 v, 한 칸 = 0.98 mm(49 mm 를 50칸으로)
  g.fillStyle = '#f7f8f9';
  g.fillRect(xOf(v) - 20, 110, 50 * 0.98 * pxmm + 40, 100);
  const vr = vernier(v);
  for (let k = 0; k <= 50; k++) {
    const x = xOf(v + k * 0.98);
    const len = k % 10 === 0 ? 40 : k % 5 === 0 ? 30 : 20;
    g.strokeStyle = mark && k === vr.k ? '#d8402a' : '#1b1f22';
    g.lineWidth = mark && k === vr.k ? 4 : 2;
    g.beginPath();
    g.moveTo(x, 110);
    g.lineTo(x, 110 + len);
    g.stroke();
    if (k % 10 === 0) {
      g.fillStyle = '#1b1f22';
      g.fillText(String(k / 5), x, 182);
    }
  }
}
