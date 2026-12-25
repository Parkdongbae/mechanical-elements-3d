// auto-jagyeong-how 「자격루 ② 물이 차면 인형이 친다」 — 물그릇 → 작은 물그릇 → 긴 통의 물이 차오름 → 잣대가 떠올라 높이가 다른 걸쇠를 차례로 젖힘 → 구슬이 길을 굴러 숟가락에 앉음 → 팔이 돌아 종·북·징을 침.
// 화면의 모든 자리는 시각 T 하나의 함수다(물 높이 w(T) → 잣대 → 걸쇠 각도 → 구슬이 풀리는 때 → 구슬 자리 → 팔 각도). 그래서 앞 걸음 없이 뒤 걸음만 움직이는 일이 없다.
// 물 흐름: 일정하면 알리는 사이가 같고, 점점 느려지면 사이가 달라진다(실패 갈래).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, clamp01, el } from '../common';
import { dollG } from '../cam';
import { HOW, NOTE_JAGYEONG, UI, X_HOW as X, fill } from '../data';
import { type Bar, type Frame, Lab, addRow, bar, picks, DEV, n1 } from '../kit';
import { COL, ball, box, cylY, cylZ, join, paint, rodG } from '../mech';
import { HIT, HEAD, SPOON, TILT, ARM, glassMat, hangerG, instrumentG, jarG, jarR, strikerG, waterMat, type Instrument } from './parts';

/** 잣대 자리 · 통 */
const FX = -0.66;
const ZF = -0.115;
const TUBE_R = 0.068;
const TUBE0 = 0.05;
const TUBE1 = 0.56;
/** 물 높이: 처음 · 잣대가 뜨기 시작 */
const W0 = 0.055;
const WF = 0.13;
/** 뜨개가 물에 잠긴 깊이(잣대의 원점 = 물 겉면) · 통이 넘치지 않게 물이 멈추는 높이 */
const DRAFT = 0.024;
const FULL = 0.535;
const BAR0 = 0.655;
/** 걸쇠 축 x · 높이 셋 · 앞뒤 자리 셋 */
const PX = FX + 0.07;
const LY = [0.75, 0.87, 0.99];
const LZ = [-0.08, -0.15, -0.22];
const CLEAR = 0.0483;
const REL = Math.tan((20 * Math.PI) / 180) * 0.07;
/** 인형 */
const DX = [0.2, 0.72, 1.24];
const FLOOR = 0.3;
const SH = 0.51;
const SHX = 0.06;
const ZD = 0.1;
const ZA = 0.155;
const KIND: Instrument[] = ['bell', 'drum', 'gong'];
const BALL = 0.016;
const ROLL = 1.6;
const FALL = 0.2;
const SWING = 0.34;
/** 구슬 길: 시작 x · 끝 x(인형마다) · 끝 높이 */
const CX0 = PX + 0.015;
const cx1 = (i: number): number => DX[i]! + SHX - SPOON * Math.cos(TILT) - 0.045;
const CY1 = 0.655;
const cy0 = (i: number): number => LY[i]! + 0.045;
const chY = (i: number, x: number): number => cy0(i) + ((CY1 - cy0(i)) * (x - CX0)) / (cx1(i) - CX0);
const BS = PX + 0.076;

/** 물 높이 셈 */
const RATE = 0.03;
const [SA, SK] = [0.5, 0.14];
const level = (T: number, steady: boolean): number => Math.min(FULL, W0 + (steady ? RATE * T : SA * (1 - Math.exp(-SK * T))));
const when = (w: number, steady: boolean): number => (steady ? (w - W0) / RATE : -Math.log(1 - (w - W0) / SA) / SK);
/** 잣대 가로대 윗면이 걸쇠에 닿는 물 높이 */
const wTouch = (i: number, up = 0): number => WF + LY[i]! - 0.008 - BAR0 + up;
const tRelease = (i: number, steady: boolean): number => when(wTouch(i, REL), steady);
const tHit = (i: number, steady: boolean): number => tRelease(i, steady) + ROLL + FALL + SWING;
const tEnd = (steady: boolean): number => tHit(2, steady) + 2;

class HowLab extends Lab {
  private T = 0;
  private steady = true;
  /** 여기까지 흐르고 멈춘다 */
  private stopAt = -1;
  private step = 0;
  private linked = false;
  private running = false;
  private drain = 0;
  private taken = 0;
  private after: (() => void) | null = null;
  private gDoll = new THREE.Group();
  private gBall = new THREE.Group();
  private gRod = new THREE.Group();
  private gJar = new THREE.Group();
  private rod: THREE.Mesh;
  private latch: THREE.Mesh[];
  private balls: THREE.Mesh[];
  private arms: THREE.Mesh[];
  private tools: THREE.Mesh[];
  private water: THREE.Mesh;
  private big: THREE.Mesh;
  private small: THREE.Mesh;
  private streams: THREE.Mesh[];
  private ring: THREE.Mesh;
  private ks: ReturnType<typeof picks> | null = null;
  private kf: ReturnType<typeof picks> | null = null;
  private bTime: Bar | null = null;
  private lines: HTMLElement | null = null;

  constructor(f: Frame) {
    super(f, HOW, X);
    const M = f.c.M;
    f.g.add(this.gDoll, this.gBall, this.gRod, this.gJar);
    const mk = (parent: THREE.Object3D, geo: THREE.BufferGeometry, x = 0, y = 0, z = 0, mat: THREE.Material = M.vc): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    // ── 물그릇 두 개와 긴 통 ──
    const jars: THREE.BufferGeometry[] = [jarG(0.16, 0.24, true).translate(-1.26, 0.82, ZF), jarG(0.1, 0.16, true).translate(-0.94, 0.6, ZF)];
    jars.push(paint(rodG([-1.13, 0.85, ZF], [-0.99, 0.835, ZF], 0.009, 12), COL.brass), paint(rodG([-0.86, 0.625, ZF], [FX - 0.036, 0.61, ZF], 0.008, 12), COL.brass));
    jars.push(paint(cylY(TUBE_R + 0.014, 0.02, FX, TUBE0 - 0.01, ZF, 32), COL.woodDark), paint(new THREE.TorusGeometry(TUBE_R, 0.006, 8, 36).rotateX(Math.PI / 2).translate(FX, TUBE1, ZF), COL.brass));
    // 잣대가 쉬는 턱(물이 여기까지 차야 뜬다)
    jars.push(paint(new THREE.TorusGeometry(TUBE_R - 0.006, 0.006, 8, 32).rotateX(Math.PI / 2).translate(FX, WF - DRAFT - 0.006, ZF), COL.brass));
    mk(this.gJar, join(jars));
    mk(this.gJar, new THREE.CylinderGeometry(TUBE_R, TUBE_R, TUBE1 - TUBE0, 36, 1, true), FX, (TUBE0 + TUBE1) / 2, ZF, glassMat()).renderOrder = 2;
    const wm = waterMat();
    this.water = mk(this.gJar, new THREE.CylinderGeometry(TUBE_R - 0.004, TUBE_R - 0.004, 1, 32).translate(0, 0.5, 0), FX, TUBE0, ZF, wm);
    this.big = mk(this.gJar, new THREE.CylinderGeometry(jarR(0.16, 0.7), jarR(0.16, 0.3), 1, 32).translate(0, 0.5, 0), -1.26, 0.836, ZF, wm);
    this.small = mk(this.gJar, new THREE.CylinderGeometry(jarR(0.1, 0.6), jarR(0.1, 0.2), 1, 28).translate(0, 0.5, 0), -0.94, 0.615, ZF, wm);
    this.streams = [mk(this.gJar, new THREE.CylinderGeometry(0.0055, 0.007, 1, 10).translate(0, -0.5, 0), -0.99, 0.832, ZF, wm), mk(this.gJar, new THREE.CylinderGeometry(0.0055, 0.0065, 1, 10).translate(0, -0.5, 0), FX - 0.036, 0.606, ZF, wm)];
    // ── 잣대: 뜨개 + 긴 막대 + 앞뒤로 뻗은 가로대(원점 = 물 겉면, 뜨개는 DRAFT 만큼 잠김) ──
    const top = BAR0 - WF;
    const marks: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 9; k++) marks.push(paint(box(0.017, 0.004, 0.017, 0, 0.12 + k * 0.042, 0), k % 3 ? COL.dark : COL.red));
    this.rod = mk(this.gRod, join([paint(cylY(0.05, 0.05, 0, 0.025 - DRAFT, 0, 28), COL.wood), paint(cylY(0.04, 0.006, 0, 0.053 - DRAFT, 0, 24), COL.red), paint(box(0.014, top - 0.02, 0.014, 0, 0.02 + (top - 0.02) / 2, 0), COL.cream), ...marks, paint(cylZ(0.008, 0.19, 0, top, -0.035, 14), COL.brass)]), FX, WF, ZF);
    // ── 걸쇠 셋: 왼팔을 가로대가 밀어 올리면 오른팔의 턱이 내려가 구슬이 풀린다 ──
    const lg = join([paint(box(0.085, 0.01, 0.01, -0.0425, 0, 0), COL.teal), paint(box(0.104, 0.01, 0.009, 0.052, 0, 0), COL.teal), paint(box(0.008, 0.058, 0.008, 0.1, 0.028, 0), COL.red), paint(cylZ(0.011, 0.014, 0, 0, 0, 16), COL.dark)]);
    this.latch = LZ.map((z, i) => mk(f.g, i ? lg.clone() : lg, PX, LY[i]!, z));
    const bg = join([paint(ball(BALL, 0, 0, 0, 20), COL.gold), paint(new THREE.TorusGeometry(BALL, 0.0016, 6, 20), COL.dark)]);
    this.balls = LZ.map((_, i) => mk(this.gBall, i ? bg.clone() : bg));
    // ── 인형 셋 + 팔 + 악기 ──
    const coats = [COL.teal, COL.blue, COL.rose];
    const dolls = DX.map((x, i) => dollG(0.34, coats[i]!, COL.black).translate(x, FLOOR, ZD));
    this.arms = DX.map((x, i) => mk(this.gDoll, strikerG(LZ[i]!, ZA, coats[i]!), x + SHX, SH, 0));
    const hang = DX.map((x, i) => hangerG(KIND[i]!, SH + HIT[1] - FLOOR).translate(x + SHX + HIT[0], SH + HIT[1], ZA));
    mk(this.gDoll, join([...dolls, ...hang]));
    this.tools = DX.map((x, i) => {
      const hy = [0.12, 0.075, 0.085][i]!;
      return mk(this.gDoll, instrumentG(KIND[i]!).translate(0, -hy, 0), x + SHX + HIT[0], SH + HIT[1] + hy, ZA);
    });
    this.ring = mk(this.gDoll, new THREE.TorusGeometry(0.06, 0.004, 8, 36), 0, 0, 0, new THREE.MeshBasicMaterial({ color: 0xffd05a, transparent: true, opacity: 0, depthWrite: false }));
    this.ring.visible = false;
    // ── 움직이지 않는 틀: 단 · 걸쇠 판 · 구슬 길 · 구슬 받는 칸 ──
    const st: [THREE.BufferGeometry, THREE.Material][] = [];
    const S = (g: THREE.BufferGeometry, m: THREE.Material): void => void st.push([g, m]);
    S(box(3.0, 0.03, 0.66, 0.02, 0.015, -0.03), M.woodDark);
    S(box(0.4, 0.02, 0.34, -1.26, 0.81, ZF), M.wood);
    S(box(0.26, 0.02, 0.26, -0.94, 0.59, ZF), M.wood);
    for (const [x, w, d, h] of [[-1.26, 0.36, 0.3, 0.8], [-0.94, 0.22, 0.22, 0.58]] as const) for (const a of [-1, 1]) for (const b of [-1, 1]) S(box(0.026, h - 0.03, 0.026, x + (a * w) / 2, 0.03 + (h - 0.03) / 2, ZF + (b * d) / 2), M.wood);
    S(box(0.2, 1.1, 0.02, PX + 0.05, 0.03 + 0.55, -0.31), M.woodLight);
    LY.forEach((y, i) => S(cylZ(0.005, LZ[i]! + 0.008 + 0.3, PX, y, (LZ[i]! + 0.008 - 0.3) / 2, 12), M.steelDark));
    LY.forEach((_, i) => {
      const [x0, y0, x1, y1] = [CX0, cy0(i), cx1(i), CY1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      const a = Math.atan2(y1 - y0, x1 - x0);
      const place = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateZ(a).translate((x0 + x1) / 2, (y0 + y1) / 2, LZ[i]!);
      for (const s of [-1, 1]) {
        S(place(box(len, 0.004, 0.013, 0, -0.002, s * 0.0115)), M.brass);
        S(place(box(len, 0.018, 0.003, 0, 0.006, s * 0.0195)), M.brass);
      }
      // 받침 기둥: 왼쪽은 걸쇠 판에, 오른쪽은 인형 단에
      S(box(0.012, 0.012, LZ[i]! + 0.31, CX0 + 0.012, y0 - 0.013, (LZ[i]! - 0.31) / 2), M.steelDark);
      const px = x1 - 0.03;
      S(cylY(0.006, chY(i, px) - 0.008 - FLOOR, px, (chY(i, px) - 0.008 + FLOOR) / 2, LZ[i]!, 10), M.steelDark);
    });
    S(box(1.5, 0.03, 0.56, 0.74, FLOOR - 0.015, -0.03), M.wood);
    for (const x of [0.02, 0.74, 1.46]) for (const z of [-0.28, 0.22]) S(box(0.03, FLOOR - 0.06, 0.03, x, 0.03 + (FLOOR - 0.06) / 2, z), M.woodDark);
    // 구슬 받는 칸(인형 뒤)
    S(box(1.4, 0.03, 0.01, 0.72, FLOOR + 0.015, -0.035), M.woodLight);
    S(box(1.4, 0.05, 0.01, 0.72, FLOOR + 0.025, -0.28), M.woodLight);
    // 어깨 축을 받치는 뒤 기둥
    DX.forEach((x, i) => S(box(0.014, SH - FLOOR + 0.012, 0.014, x + SHX, (SH + FLOOR) / 2 + 0.006, LZ[i]! + 0.028), M.steelDark));
    for (const [g, m] of st) f.S(g, m);
    const L = X.labels;
    f.label(L.jar, -1.26, 1.14, ZF);
    f.label(L.rod, FX - 0.17, 0.98, ZF);
    f.label(L.ball, -0.18, 1.06, -0.2);
    f.label(L.doll, DX[0]!, 0.71, ZD);
    f.label(L.bell, DX[0]! + 0.25, 0.24, 0.27);
    f.label(L.drum, DX[1]! + 0.25, 0.24, 0.27);
    f.label(L.gong, DX[2]! + 0.2, 0.24, 0.27);
    DEV.report[HOW.id] = () => {
      const b = this.balls.map((m) => [m.position.x, m.position.y]);
      return { 시각: this.T, 물높이: TUBE0 + this.water.scale.y, 잣대: this.rod.position.y, 걸쇠: this.latch.map((l) => l.rotation.z), 구슬: b, 팔: this.arms.map((a) => a.rotation.z), 채끝: this.arms.map((a, i) => DX[i]! + SHX + ARM * Math.sin(a.rotation.z) + HEAD - (DX[i]! + SHX + HIT[0])), low: Math.min(TUBE0 - 0.02, ...b.map((q) => q[1]! - BALL)), err: Math.max(0, WF - 0.0001 - this.rod.position.y, this.rod.position.y > WF + 1e-6 ? Math.abs(this.rod.position.y - (TUBE0 + this.water.scale.y)) : 0) };
    };
    this.pose();
    this.mount({ dist: 3.05, h: 1.0, look: 0.56, notes: ['exp', NOTE_JAGYEONG], bubbleY: 2.55 });
  }
  protected build(p: ExpPanel): void {
    this.ks = picks(p.body, 'step', X.steps, -1, (i) => this.press(i));
    p.body.appendChild(el('p', 'at-sec', X.flowHead));
    this.kf = picks(p.body, 'flow', X.flows, 0, (i) => {
      this.hand();
      this.steady = i === 1;
      if (this.linked) this.res?.set('', '');
      this.halt();
      this.T = 0;
    });
    addRow(
      p.body,
      btn(X.run, 'run', () => {
        this.hand();
        this.run();
      }, 'mk-btn mk-btn-primary')
    );
    this.bTime = bar(p.body, X.gap);
    this.lines = el('p', 'at-count');
    p.body.appendChild(this.lines);
    p.body.appendChild(el('p', 'mk-exp-note', X.takeHead));
    addRow(
      p.body,
      btn(UI.explode, 'take', () => {
        this.hand();
        this.halt();
        if (this.taken >= 4) return;
        this.taken++;
        this.res?.set('info', X.taken[this.taken - 1]!);
      }),
      btn(UI.rebuild, 'back', () => {
        this.hand();
        if (!this.taken) return;
        this.taken = 0;
        this.res?.set('info', X.back);
      })
    );
  }
  protected closed(): void {
    this.ks = this.kf = null;
    this.bTime = null;
    this.lines = null;
  }
  private halt(): void {
    this.stopAt = this.T;
    this.running = false;
    this.after = null;
  }
  private hint(): void {
    this.ks?.buttons.forEach((b, i) => {
      const at = X.order.indexOf(i);
      b.classList.toggle('done', at < this.step);
      b.classList.remove('sel');
      b.classList.toggle('at-blink', this.easy && this.open && at === this.step);
    });
  }
  /** 걸음 단추 */
  private press(i: number): void {
    this.hand();
    this.go(i);
  }
  private go(i: number): void {
    this.taken = 0;
    this.hint();
    if (this.after) return this.res?.set('info', X.busy);
    const at = X.order.indexOf(i);
    if (at < this.step) return this.res?.set('info', X.again);
    if (at > this.step) return this.res?.set('bad', X.early[this.step]!);
    if (at === 0) this.T = 0;
    // 걸음은 늘 일정한 흐름으로 보인다
    const goal = [when(WF, true), when(wTouch(0), true), tRelease(0, true) + ROLL + FALL, tHit(0, true) + 1.3][at]!;
    this.running = false;
    this.stepping = true;
    this.stopAt = goal;
    this.res?.set('', '');
    this.after = () => {
      this.step = at + 1;
      this.res?.set(at === 3 ? 'ok' : 'info', at === 3 ? `${X.did[3]} ${X.linked}` : X.did[at]!);
      if (at === 3) this.linked = true;
      this.hint();
    };
  }
  private stepping = false;
  private get flow(): boolean {
    return this.stepping ? true : this.steady;
  }
  private run(): void {
    this.taken = 0;
    if (!this.linked) return this.res?.set('info', X.needSteps);
    this.stepping = false;
    this.T = 0;
    this.running = true;
    this.res?.set('', '');
    this.stopAt = tEnd(this.steady);
    this.after = () => {
      const [a, b] = this.gaps();
      this.running = false;
      if (this.steady) this.res?.set('ok', fill(X.ok, { 가: a }));
      else this.res?.set('bad', fill(X.uneven, { 가: a, 나: b }));
    };
  }
  private gaps(): [string, string] {
    const h = [0, 1, 2].map((i) => tHit(i, this.steady));
    return [n1(h[1]! - h[0]!), n1(h[2]! - h[1]!)];
  }
  protected reset(): void {
    this.T = 0;
    this.stopAt = this.open ? 0 : -1;
    this.after = null;
    this.running = false;
    this.stepping = !this.open;
    this.step = 0;
    this.linked = false;
    this.taken = 0;
    this.drain = 0;
    this.steady = !this.open;
    this.kf?.set(0);
    this.bTime?.set(0, '—');
    if (this.lines) this.lines.textContent = '';
    this.hint();
  }
  protected demoSteps(): [number, () => void][] {
    const flow = (k: number) => (): void => {
      this.kf?.set(k);
      this.steady = k === 1;
      this.run();
    };
    return [
      [0.4, () => this.go(1)],
      [4.2, () => this.go(3)],
      [8.6, () => this.go(2)],
      [12.6, () => this.go(0)],
      [16.4, flow(0)],
      [36, flow(1)]
    ];
  }
  private pose(): void {
    const T = this.T;
    const st = this.flow;
    const D = this.drain;
    // 물을 비울 때(진열 중 되풀이)는 잣대가 내려온다
    const w = D > 0 ? Math.max(W0, level(T, st) - (1 - D) * 0.5) : level(T, st);
    this.water.scale.y = w - TUBE0;
    const y = Math.max(WF, w);
    this.rod.position.y = y;
    const bar = y + BAR0 - WF;
    this.latch.forEach((l, i) => {
      const up = bar + 0.008 - LY[i]!;
      const dn = LY[i]! - (bar - 0.008);
      l.rotation.z = D > 0 ? (dn > 0 && dn < CLEAR ? Math.atan(dn / 0.07) : 0) : up > 0 && up < CLEAR ? -Math.atan(up / 0.07) : 0;
    });
    // 큰 물그릇은 통에 찬 만큼 줄어든다. 작은 물그릇의 물 높이가 그대로면 흐름이 일정하고, 낮아지면 흐름도 느려진다(흐름은 물 높이의 제곱근에 비례)
    this.big.scale.y = 0.17 - 0.2 * (w - W0);
    const rate = st ? 1 : Math.exp(-SK * T);
    this.small.scale.y = 0.012 + 0.09 * rate * rate;
    const flowing = D <= 0 && w < FULL - 1e-6 && (this.open ? T > 0 && (T < this.stopAt - 1e-4 || !!this.after) : true);
    const thick = 0.35 + 0.65 * rate;
    this.streams[0]!.visible = this.streams[1]!.visible = flowing;
    this.streams[0]!.scale.set(thick, 0.832 - 0.615 - this.small.scale.y, thick);
    this.streams[1]!.scale.set(thick, 0.606 - w, thick);
    let ringOn = -1;
    let ringT = 0;
    for (let i = 0; i < 3; i++) {
      const b = this.balls[i]!;
      const t = T - tRelease(i, st);
      const [x1, z] = [cx1(i), LZ[i]!];
      const lift = Math.sqrt(BALL * BALL - 0.005 * 0.005);
      const sx = DX[i]! + SHX;
      let phi = -TILT;
      const seat = (a: number): [number, number] => [sx - SPOON * Math.cos(a) - (0.004 + BALL) * Math.sin(a), SH - SPOON * Math.sin(a) + (0.004 + BALL) * Math.cos(a)];
      if (t < 0 || D > 0) {
        b.position.set(BS, chY(i, BS) + lift, z);
        b.rotation.z = 0;
        if (D > 0) phi = -TILT;
      } else if (t < ROLL) {
        const s = (t / ROLL) ** 2;
        const x = BS + (x1 - BS) * s;
        b.position.set(x, chY(i, x) + lift, z);
        b.rotation.z = -(x - BS) / lift;
      } else {
        const u = t - ROLL;
        if (u < FALL) {
          const k = u / FALL;
          const e = seat(-TILT);
          b.position.set(x1 + (e[0] - x1) * k, CY1 + lift + (e[1] - CY1 - lift) * k * k + 0.02 * k * (1 - k), z);
        } else {
          const v = u - FALL;
          const down = clamp01(v / SWING);
          const back = clamp01((v - SWING - 0.55) / 0.6);
          phi = -TILT + 2 * TILT * down * down - 2 * TILT * back * back * (3 - 2 * back);
          const off = v - SWING - 0.12;
          if (off < 0) b.position.set(...seat(phi), z);
          else {
            // 숟가락이 기울어 구슬이 받는 칸으로 굴러떨어짐
            const e = seat(TILT);
            const k = clamp01(off / 0.24);
            b.position.set(e[0] - 0.045 * k, e[1] + (FLOOR + BALL - e[1]) * k * k, z);
          }
          const h = v - SWING;
          if (h > 0 && h < 1.6) {
            ringOn = i;
            ringT = h;
          }
        }
      }
      this.arms[i]!.rotation.z = phi;
      const h = t - ROLL - FALL - SWING;
      this.tools[i]!.rotation.z = h > 0 && D <= 0 ? 0.13 * Math.exp(-2.4 * h) * Math.sin(h * 11) : 0;
    }
    this.ring.visible = ringOn >= 0;
    if (ringOn >= 0) {
      this.ring.position.set(DX[ringOn]! + SHX + HIT[0] + 0.045, SH + HIT[1], ZA + 0.07);
      this.ring.scale.setScalar(1 + ringT * 0.9);
      (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - ringT / 1.6);
    }
  }
  tick(dt: number): void {
    if (!this.open) {
      if (this.drain > 0) {
        this.drain = Math.max(0, this.drain - dt / 1.6);
        if (this.drain <= 0) this.T = 0;
      } else {
        this.T += dt;
        if (this.T > tEnd(true) + 1) this.drain = 1;
      }
    } else if (this.T < this.stopAt) {
      this.T = Math.min(this.stopAt, this.T + dt);
      if (this.T >= this.stopAt) {
        const f = this.after;
        this.after = null;
        f?.();
      }
    }
    this.pose();
    const g = [this.gDoll, this.gBall, this.gRod, this.gJar];
    g.forEach((o, i) => {
      const off = this.taken > i;
      const y = o.position.y + ((off ? 0.7 : 0) - o.position.y) * (1 - Math.exp(-5 * dt));
      o.position.y = Math.abs(y) < 0.002 && !off ? 0 : y;
      o.visible = !(off && o.position.y > 0.6);
    });
    if (!this.open || !this.running) return;
    const hits = [0, 1, 2].map((i) => tHit(i, this.steady)).filter((h) => this.T >= h);
    const last = hits.length ? this.T - hits[hits.length - 1]! : 0;
    this.bTime?.set(last / 8, hits.length && hits.length < 3 ? fill(X.sec, { 수: n1(last) }) : '—');
    const [a, b] = this.gaps();
    if (this.lines) this.lines.textContent = [`${X.labels.bell} → ${X.labels.drum} ${fill(X.sec, { 수: a })}`, `${X.labels.drum} → ${X.labels.gong} ${fill(X.sec, { 수: b })}`].slice(0, Math.max(0, hits.length - 1)).join(' · ');
  }
}

export const buildHow = (f: Frame): Lab => new HowLab(f);
