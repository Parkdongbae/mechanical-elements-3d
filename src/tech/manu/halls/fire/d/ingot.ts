// fire-ingot 덩이쇠와 우리나라의 쇠 — 같은 덩이쇠에서 두 길: 왼쪽 화로·모루(달궈 두드리기), 오른쪽 도가니·틀(녹여 붓기).
// 덩이쇠·연장은 Slab 하나의 꼭짓점을 옮겨 이어서 바뀐다(가운데가 잘록한 판 → 넓게 펴진 날).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp01, el, lerp, smooth } from '../common';
import { INGOT, X_INGOT as X } from '../data';
import { Flame, Glow, Stream } from '../fx';
import { DEV, Lab, Moves, addRow, blinkOnly, setText, show, type Frame } from '../kit';
import { COL, Slab, box, hammer, join, paint, plate, type V2 } from '../shape';
import { HEARTH_H, MELT_Y, crucibleGeo, hearthGeo, lipAt, meltGeo, meltMat } from '../c/crucible';
import { ANVIL_Y, HEARTH_Y, anvilGeo, hearthBox, hearthCoals, restHammer, strike, type Hammering } from './tools';

const LEN = 0.34;
const TH = 0.009;
const HX = -1.12;
const AX = -0.62;
const PX = 1.08;
const MX = 0.42;
const MZ = 0.12;
const MOLD_H = 0.05;
const REST_B = new THREE.Vector3(-0.2, 0.03 + TH, 0.46);
const REST_C = new THREE.Vector3(0.42, 0.03 + TH, 0.46);

/** 덩이쇠: 가운데가 잘록하고 두 끝이 넓다 */
const ingotHalf = (s: number): number => 0.021 + 0.03 * Math.pow(Math.abs(s - 0.5) * 2, 1.5);
/** 두드려 편 연장: 한쪽 끝이 넓게 펴진다 */
const beatHalf = (s: number): number => (s < 0.42 ? 0.021 : 0.021 + 0.066 * smooth(0.42, 0.92, s));
/** 틀의 홈: 도끼 꼴 */
const castHalf = (s: number): number => 0.03 + 0.03 * smooth(0, 1, s) + 0.012 * smooth(0.8, 1, s);
const CLEN = 0.26;

class IngotLab extends Lab {
  private mv = new Moves();
  private path = 0;
  private made = [false, false];
  private order = 0;
  private beats = 0;
  private hot = 0;
  private melted = false;
  private bar = new Slab(30, COL.iron);
  private barG: Glow;
  private tool = new Slab(24, COL.iron);
  private toolG: Glow;
  private done1: THREE.Mesh;
  private doneS = new Slab(30, COL.iron);
  private ham: Hammering;
  private pot = new THREE.Group();
  private melt: THREE.Mesh;
  private stream: Stream;
  private flames: Flame[];
  private coals: Glow;
  private goal: HTMLElement | null = null;
  private b: Record<'heat' | 'beat' | 'melt' | 'pour', HTMLButtonElement> | null = null;

  constructor(f: Frame) {
    super(f, INGOT, X);
    f.still(hearthBox(), HX, 0, -0.06);
    f.still(anvilGeo(), AX, 0, 0);
    f.still(hearthGeo(29), PX, 0, -0.02);
    // 틀: 위가 트인 홈(바닥 판 + 구멍 뚫린 판)
    const hole: V2[] = [];
    for (let i = 0; i <= 16; i++) hole.push([(i / 16 - 0.5) * (CLEN + 0.004), castHalf(i / 16) + 0.002]);
    for (let i = 16; i >= 0; i--) hole.push([(i / 16 - 0.5) * (CLEN + 0.004), -castHalf(i / 16) - 0.002]);
    const r: V2[] = [[-0.18, -0.11], [0.18, -0.11], [0.18, 0.11], [-0.18, 0.11]];
    f.still(join([paint(box(0.36, MOLD_H - 0.022, 0.22, 0, (MOLD_H - 0.022) / 2, 0), COL.stoneDark), paint(plate(r, 0.022, [hole]).rotateX(-Math.PI / 2).translate(0, MOLD_H - 0.011, 0), COL.stone)]), MX, 0, MZ);
    // 묶어 둔 덩이쇠: 열 장씩 끈으로 묶은 두 다발
    const bundle: THREE.BufferGeometry[] = [];
    for (const [bx, bz] of [[-0.12, -0.42], [0.3, -0.42]] as const) {
      for (let i = 0; i < 5; i++) {
        const s = new Slab(16, i % 2 ? COL.iron : COL.ironDark);
        s.shape(LEN, ingotHalf, () => TH);
        bundle.push(s.geo.translate(bx, 0.03 + TH + i * TH * 2.05, bz));
      }
      for (const q of [-0.05, 0.05]) {
        bundle.push(paint(box(0.012, 0.004, 0.07, bx + q, 0.03 + TH * 10.6, bz), COL.rope), paint(box(0.012, TH * 10.6, 0.004, bx + q, 0.03 + TH * 5.2, bz + 0.034), COL.rope));
      }
      bundle.push(paint(box(0.05, 0.03, 0.14, bx - 0.12, 0.015, bz), COL.woodDark), paint(box(0.05, 0.03, 0.14, bx + 0.12, 0.015, bz), COL.woodDark));
    }
    // 다 만든 연장을 올려 두는 받침 나무
    for (const p of [REST_B, REST_C]) bundle.push(paint(box(0.3, 0.03, 0.05, p.x, 0.015, p.z), COL.woodDark));
    f.still(join(bundle));
    this.coals = new Glow(f.g, hearthCoals(41));
    this.coals.mesh.position.set(HX, 0, -0.06);
    this.flames = [new Flame(f.g, 6, 0.26, 0.12, 0.15, 6), new Flame(f.g, 6, 0.24, 0.2, 0.17, 7)];
    this.flames[0]!.mesh.position.set(HX, HEARTH_Y - 0.02, -0.1);
    this.flames[1]!.mesh.position.set(PX, 0.03, -0.02);
    this.barG = new Glow(f.g, this.bar.geo, true, 0xff4a10);
    this.toolG = new Glow(f.g, this.tool.geo, true, 0xff6a20);
    this.done1 = f.solid(this.doneS.geo, REST_B.x, REST_B.y, REST_B.z, true);
    this.doneS.shape(LEN * 1.1, beatHalf, (s) => lerp(TH, 0.004, s));
    const h = f.solid(hammer(COL.ironDark, 0.36, 0.032, 0.036));
    this.ham = { mesh: h, rest: new THREE.Vector3(AX - 0.02, 0.036, 0.42), rot: new THREE.Euler(0, 0.12, 0) };
    f.g.add(this.pot);
    const pm = new THREE.Mesh(crucibleGeo(), f.c.M.vc);
    pm.castShadow = true;
    this.melt = new THREE.Mesh(meltGeo(), meltMat());
    this.pot.add(pm, this.melt);
    this.stream = new Stream(f.g, 0.009, 0xff9a3a);
    const L = X.labels;
    f.label(L.hearth, HX, 0.03, 0.18);
    f.label(L.anvil, AX, 0.05, 0.16);
    f.label(L.mold, MX + 0.24, 0.03, MZ + 0.12);
    f.label(L.pot, PX, 0.34, -0.02);
    f.label(L.bundle, 0.09, 0.03, -0.3);
    f.label(L.waist, -0.12, 0.19, -0.42);
    DEV.report[INGOT.id] = () => ({ path: this.path, made: this.made.map(Number).join(''), beats: this.beats, hot: +this.hot.toFixed(2), melted: this.melted, busy: this.mv.busy, res: this.res?.kind() });
  }
  protected build(p: ExpPanel): void {
    this.goal = el('p', 'mfr-tip');
    p.body.appendChild(this.goal);
    const mk = (k: string, t: string, f: () => void): HTMLButtonElement => btn(t, k, () => this.act(() => !this.mv.busy && f()));
    this.b = { heat: mk('heat', X.heat, () => this.doHeat()), beat: mk('beat', X.beat, () => this.doBeat()), melt: mk('melt', X.melt, () => this.doMelt()), pour: mk('pour', X.pour, () => this.doPour()) };
    addRow(p.body, this.b.heat, this.b.beat);
    addRow(p.body, this.b.melt, this.b.pour);
  }
  protected closed(): void {
    this.goal = null;
    this.b = null;
  }
  protected reset(): void {
    this.mv.clear();
    this.made = [false, false];
    // 보통에서는 어느 연장부터 만들지 번갈아 바뀐다
    this.path = this.easy || !this.open ? 0 : this.order++ % 2;
    this.fresh();
  }
  /** 새 덩이쇠를 모루 위에 */
  private fresh(): void {
    this.beats = 0;
    this.hot = 0;
    this.melted = false;
    this.barG.mesh.visible = true;
    this.barG.mesh.scale.setScalar(1);
    this.barG.mesh.rotation.set(0, 0, 0);
    this.barG.mesh.position.copy(this.onAnvil());
    this.shapeBar(0);
    this.done1.visible = this.made[0]!;
    this.toolG.mesh.visible = this.made[1]!;
    this.tool.shape(CLEN, castHalf, () => TH);
    this.toolG.mesh.position.copy(REST_C);
    this.toolG.set(0);
    this.pot.position.set(PX, HEARTH_H, -0.02);
    this.pot.rotation.set(0, Math.PI, 0);
    this.melt.visible = false;
    this.stream.hide();
    restHammer(this.ham);
    this.draw();
  }
  private onAnvil(): THREE.Vector3 {
    return new THREE.Vector3(AX, ANVIL_Y + TH, 0);
  }
  private shapeBar(k: number): void {
    this.bar.shape(LEN * (1 + 0.1 * k), (s) => lerp(ingotHalf(s), beatHalf(s), k), (s) => lerp(TH, lerp(TH, 0.004, s), k));
  }
  private say(kind: 'info' | 'bad', t: string): void {
    this.res?.set(kind, t);
  }
  private doHeat(): void {
    if (this.path === 1) return this.say('bad', X.wrongHeat);
    if (this.hot > 0.4) return this.say('info', X.hot);
    this.say('info', '');
    const a = this.onAnvil();
    const c = new THREE.Vector3(HX, HEARTH_Y + 0.022, -0.02);
    const h0 = this.hot;
    const go = (p: THREE.Vector3, q: THREE.Vector3) => (k: number): void => {
      this.barG.mesh.position.lerpVectors(p, q, k);
      this.barG.mesh.position.y += Math.sin(k * Math.PI) * 0.14;
    };
    this.mv.add(0.6, go(a, c));
    this.mv.add(1.4, (k) => (this.hot = lerp(h0, 1, k)));
    this.mv.add(0.6, (k) => {
      this.hot = 1;
      go(c, a)(k);
    }, () => {
      this.say('info', X.hotNow);
      this.draw();
    });
    this.draw();
  }
  private doBeat(): void {
    if (this.path === 1) return this.say('bad', X.wrongBeat);
    if (this.hot <= 0.25) return this.say('bad', X.cold);
    this.say('info', '');
    const n = this.beats;
    strike(this.mv, this.ham, new THREE.Vector3(AX + 0.05, ANVIL_Y + TH * 2, 0), 0.036, 2, (i, k) => this.shapeBar((n + (i + k) / 2) / 3));
    this.mv.add(0.05, () => undefined, () => {
      this.beats = n + 1;
      if (this.beats < 3) this.say('info', X.beaten[this.beats - 1]!);
      else this.store(0);
      this.draw();
    });
    this.draw();
  }
  /** 연장이 되면 앞 받침에 놓고 다른 길로 */
  private store(i: number): void {
    const m = i ? this.toolG.mesh : this.barG.mesh;
    const a = m.position.clone();
    const to = i ? REST_C : REST_B;
    this.mv.add(0.9, (k) => {
      this.hot *= 0.97;
      m.position.lerpVectors(a, to, k);
      m.position.y += Math.sin(k * Math.PI) * 0.14;
    }, () => {
      this.made[i] = true;
      const all = this.made.every(Boolean);
      if (!all) this.path = 1 - i;
      this.fresh();
      if (all) {
        this.barG.mesh.visible = false;
        this.finish(X.done);
      } else this.say('info', X.first[i]!);
    });
  }
  private doMelt(): void {
    if (this.path === 0) return this.say('bad', X.wrongMelt);
    if (this.melted) return this.say('info', X.meltNow);
    this.say('info', '');
    const m = this.barG.mesh;
    const a = m.position.clone();
    const up = new THREE.Vector3(PX, HEARTH_H + MELT_Y + 0.2, -0.02);
    this.mv.add(0.8, (k) => {
      m.position.lerpVectors(a, up, k);
      m.position.y += Math.sin(k * Math.PI) * 0.1;
      m.rotation.z = (k * Math.PI) / 2;
    });
    // 도가니 속으로 내려가며 녹는다: 덩이가 줄고 녹은 쇠가 차오른다
    this.mv.add(2, (k) => {
      this.hot = clamp01(k * 2);
      m.scale.set(Math.max(0.05, 1 - k), 1, Math.max(0.3, 1 - k * 0.5));
      m.position.y = HEARTH_H + 0.03 + (LEN / 2) * (1 - k);
      this.melt.visible = k > 0.3;
      this.melt.position.y = -0.07 * (1 - clamp01((k - 0.3) / 0.7));
    }, () => {
      m.visible = false;
      this.melted = true;
      this.hot = 0;
      this.say('info', X.meltNow);
      this.draw();
    });
    this.draw();
  }
  private doPour(): void {
    if (this.path === 0) return this.say('bad', X.wrongPour);
    if (!this.melted) return this.say('bad', X.notMelt);
    this.say('info', '');
    const a = 1.05;
    const [lx, ly] = lipAt(a);
    const from = this.pot.position.clone();
    const over = new THREE.Vector3(MX + lx, MOLD_H + 0.14 - ly, MZ);
    this.mv.add(0.9, (k) => {
      this.pot.position.lerpVectors(from, over, k);
      this.pot.position.y += Math.sin(k * Math.PI) * 0.14;
    });
    this.mv.add(0.4, (k) => (this.pot.rotation.z = -a * k));
    const y0 = MOLD_H - 0.022;
    this.mv.add(1.4, (k) => {
      this.stream.set(MX, MOLD_H + 0.14, y0 + 0.004 + k * 0.012, MZ);
      this.toolG.mesh.visible = true;
      this.toolG.set(1);
      // 바닥부터 차오른다
      const t = Math.max(0.0015, TH * k);
      this.tool.shape(CLEN, castHalf, () => t);
      this.toolG.mesh.position.set(MX, y0 + t, MZ);
      if (k > 0.95) this.melt.visible = false;
    }, () => this.stream.hide());
    this.mv.add(0.8, (k) => {
      this.pot.rotation.z = -a * (1 - Math.min(1, k * 2));
      this.pot.position.lerpVectors(over, from, k);
      this.pot.position.y += Math.sin(k * Math.PI) * 0.14;
    });
    this.mv.add(1.4, (k) => this.toolG.set(1 - k), () => this.store(1));
    this.draw();
  }
  private draw(): void {
    if (!this.open || !this.b) return;
    setText(this.goal, (this.easy ? X.goalEasy : X.goalNormal)[this.path]!);
    show(this.goal, !this.made.every(Boolean));
    let on: HTMLElement | null = null;
    if (this.easy && !this.mv.busy && !this.made.every(Boolean)) {
      if (this.path === 0) on = this.hot > 0.25 ? this.b.beat : this.b.heat;
      else on = this.melted ? this.b.pour : this.b.melt;
    }
    blinkOnly(Object.values(this.b), on);
  }
  protected demoSteps(): [number, () => void][] {
    const go = (f: () => void) => (): void => {
      if (!this.mv.busy) f();
    };
    return [
      [0.4, go(() => this.doHeat())],
      [3.6, go(() => this.doBeat())],
      [6.2, go(() => this.doBeat())],
      [8.8, go(() => this.doBeat())],
      [13, go(() => this.doMelt())],
      [17, go(() => this.doPour())]
    ];
  }
  tick(dt: number): void {
    this.mv.step(dt);
    const was = this.hot > 0.25;
    if (!this.mv.busy) this.hot = Math.max(0, this.hot - dt * 0.05);
    if (was !== this.hot > 0.25) this.draw();
    this.barG.set(this.hot);
    this.coals.set(0.55);
    this.flames.forEach((q) => {
      q.set(0.7);
      q.update(dt);
    });
  }
}

export function buildIngot(f: Frame): Part {
  const l = new IngotLab(f);
  l.mount({ dist: 2.75, h: 1.3, look: 0.16, notes: ['exp', 'simple'], bubbleY: 2.0 });
  return { update: (dt, t) => l.update(dt, t) };
}
