// fire-forge 대장간에서 두드려요 — 화덕에서 달구고(누르고 있기), 모루에서 토막 내고 메로 치고, 날을 세워, 물통에 담갔다가 자루를 박는다.
// 쇠는 달구는 동안 화덕에, 손을 떼면 모루로 돌아온다. 날 세우기와 자루 박기는 식은 채로 한다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, ease, el, lerp, photoStand, smooth } from '../common';
import { FORGE, X_FORGE as X, fill } from '../data';
import { Flame, Flow, Glow } from '../fx';
import { DEV, HoldPad, Lab, Moves, bar, blinkOnly, setText, show, type Bar, type Frame } from '../kit';
import { COL, Slab, box, cylY, hammer, join, lathe, paint, rodG } from '../shape';
import { bellowsGeo, pistonGeo } from './furnace';
import { ANVIL_Y, HEARTH_Y, anvilGeo, hearthBox, hearthCoals, restHammer, strike, tongsGeo, type Hammering } from './tools';

const HX = -0.62;
const AX = 0.08;
const TX = 0.72;
const L0 = 0.44;
const L1 = 0.24;
const TH = 0.012;
const WARM = 0.55;
/** 시범은 이만큼 달아오르면 스스로 멈춘다(시범이 쇠를 못 쓰게 만들지 않게) */
const DEMO_HOT = 0.8;
const OVER = 0.85;
const BURN = 0.985;
const REST = new THREE.Vector3(1.24, 0.045, 0.24);
const BAR_X = -1.02;
const TUB_Y = 0.2;

const blade = (s: number): number => 0.018 + 0.05 * smooth(0.35, 0.9, s);

class ForgeLab extends Lab {
  private mv = new Moves();
  /** 마친 일 수(0~5) */
  private step = 0;
  private hits = 0;
  private glow = 0;
  private hard = 0.3;
  /** 0 = 모루, 1 = 화덕 */
  private at = 0;
  private free = false;
  private lost = 0;
  private demoHeat = false;
  private iron = new Slab(28, COL.iron);
  private ironG: Glow;
  private spare: THREE.Mesh;
  private tongs: THREE.Mesh;
  private grip: THREE.Mesh;
  private ham: Hammering;
  private flame: Flame;
  private coals: Glow;
  private steam: Flow;
  private piston: THREE.Mesh;
  private wind: Flow;
  private blow = 0;
  private pad: HoldPad | null = null;
  private goal: HTMLElement | null = null;
  private steps: HTMLButtonElement[] = [];
  private glowB: Bar | null = null;
  private hardB: Bar | null = null;

  constructor(f: Frame) {
    super(f, FORGE, X);
    f.still(hearthBox(), HX, 0, -0.06);
    f.still(anvilGeo(), AX, 0, 0);
    f.still(bellowsGeo(0, 0.3, 0.2, 0.18, 0.44, 0.105), HX - 0.64, 0, -0.06);
    f.still(join([
      paint(lathe([[0.001, 0], [0.13, 0], [0.155, 0.22], [0.14, 0.22], [0.12, 0.02], [0.001, 0.02]], 26), COL.wood),
      paint(new THREE.TorusGeometry(0.139, 0.006, 6, 30).rotateX(Math.PI / 2).translate(0, 0.06, 0), COL.woodDark),
      paint(new THREE.TorusGeometry(0.152, 0.006, 6, 30).rotateX(Math.PI / 2).translate(0, 0.18, 0), COL.woodDark),
      paint(cylY(0.138, 0.004, 0, TUB_Y - 0.01, 0, 26), COL.water)
    ]), TX, 0, 0.02);
    f.still(join([paint(box(0.04, 0.032, 0.2, -0.14, 0.016, 0), COL.woodDark), paint(box(0.04, 0.032, 0.2, 0.1, 0.016, 0), COL.woodDark)]), REST.x, 0, REST.z);
    this.piston = f.solid(pistonGeo(0.2, 0.18, 0.3), BAR_X, 0.15, -0.06);
    this.coals = new Glow(f.g, hearthCoals(52));
    this.coals.mesh.position.set(HX, 0, -0.06);
    this.flame = new Flame(f.g, 7, 0.27, 0.14, 0.18, 15);
    this.flame.mesh.position.set(HX, HEARTH_Y - 0.02, -0.1);
    this.wind = new Flow(f.g, [[HX - 0.4, 0.13, 0.05], [HX - 0.32, 0.105, 0.0], [HX - 0.19, 0.105, 0.0]], 4, 0x4aa3df, 0.014);
    this.steam = new Flow(f.g, [[TX, TUB_Y + 0.02, 0.02], [TX + 0.05, TUB_Y + 0.16, 0.02], [TX - 0.04, TUB_Y + 0.32, 0.02], [TX + 0.04, TUB_Y + 0.46, 0.02]], 8, 0xd8e4ec, 0.016, 0.8);
    this.ironG = new Glow(f.g, this.iron.geo, true, 0xff4a10);
    const sp = new Slab(6, COL.iron);
    sp.shape(L0 - L1 - 0.01, () => 0.018, () => TH);
    this.spare = f.solid(sp.geo, 0, 0, 0, true);
    this.tongs = f.solid(tongsGeo());
    this.grip = f.solid(paint(rodG([-0.36, 0, 0], [0.05, 0, 0], 0.02, 14, 0.017), COL.wood));
    const h = f.solid(hammer(COL.ironDark, 0.36, 0.036, 0.04));
    this.ham = { mesh: h, rest: new THREE.Vector3(AX + 0.02, 0.04, 0.42), rot: new THREE.Euler(0, 0.1, 0) };
    const L = X.labels;
    f.label(L.hearth, HX, 0.03, 0.18);
    f.label(L.bellows, HX - 0.5, 0.26, 0.05);
    f.label(L.anvil, AX, 0.05, 0.17);
    f.label(L.hammer, AX + 0.2, 0.03, 0.55);
    f.label(L.tub, TX - 0.1, 0.03, 0.24); // 다 만든 연장의 자루에 가리지 않게 왼쪽으로
    photoStand(f.c, f.slot, f.top, { lx: 1.12, lz: -0.42, y: 0.58, width: 0.5 });
    DEV.report[FORGE.id] = () => ({ step: this.step, hits: this.hits, 달아오름: +this.glow.toFixed(2), 자리: +this.at.toFixed(2), 잃음: this.lost, busy: this.mv.busy, res: this.res?.kind() });
  }
  protected build(p: ExpPanel): void {
    this.goal = el('p', 'mfr-tip');
    p.body.appendChild(this.goal);
    this.pad = new HoldPad(p.body, [['heat', X.heat]], () => this.act(() => undefined));
    this.pad.root.style.gridTemplateColumns = '1fr';
    this.glowB = bar(p.body, X.glow, [WARM, OVER]);
    const d = el('div', 'mfr-steps');
    this.steps = X.steps.map((t, i) => btn(t, `st${i}`, () => this.act(() => this.go(i))));
    d.append(...this.steps);
    p.body.appendChild(d);
    this.hardB = bar(p.body, X.hard);
  }
  protected closed(): void {
    this.pad?.dispose();
    this.pad = null;
    this.goal = null;
    this.steps = [];
    this.glowB = this.hardB = null;
  }
  protected reset(): void {
    this.mv.clear();
    this.pad?.clear();
    this.lost = 0;
    this.demoHeat = false;
    this.newIron();
  }
  private newIron(): void {
    this.step = 0;
    this.hits = 0;
    this.glow = 0;
    this.hard = 0.3;
    this.at = 0;
    this.free = false;
    this.steam.on = false;
    restHammer(this.ham);
    this.form();
    this.draw();
  }
  /** 지금 단계의 꼴 */
  private form(p = this.hits / 3): void {
    const cut = this.step >= 1;
    const len = cut ? L1 * (1 + 0.2 * p) : L0;
    const edge = this.step >= 3;
    this.iron.shape(len, (s) => (cut ? lerp(0.018, blade(s), p) : 0.018), (s) => {
      const t = cut ? lerp(TH, lerp(TH, 0.006, s), p) : TH;
      return edge && s > 0.8 ? lerp(t, 0.0012, (s - 0.8) / 0.2) : t;
    });
    this.iron.tint((s) => (edge && s > 0.82 ? 0xc6ccd0 : COL.iron));
    this.spare.visible = cut;
    this.spare.position.set(REST.x - 0.02, 0.032 + TH, REST.z - 0.07);
    this.tongs.visible = this.step < 5;
    this.grip.visible = this.step >= 5;
  }
  private get len(): number {
    return this.step >= 1 ? L1 * (1 + (0.2 * this.hits) / 3) : L0;
  }
  private go(i: number): void {
    if (this.mv.busy) return;
    const say = (k: 'info' | 'bad', t: string): void => this.res?.set(k, t);
    if (i < this.step) return say('info', X.already);
    if (i > this.step) return say('bad', [X.noCut, X.noShape, X.noEdge, X.noQuench][this.step]!);
    const warm = this.glow >= WARM;
    if ((i === 0 || i === 1) && !warm) return say('bad', X.cold);
    if (i === 3 && !warm) return say('bad', X.coldQuench);
    say('info', '');
    // 화덕에 있던 쇠가 모루로 돌아오기를 기다린다
    if (this.at > 0.02) this.mv.add(0.5, () => undefined);
    const hitAt = new THREE.Vector3(AX + 0.03, ANVIL_Y + TH * 2, 0);
    const end = (t: string): void => {
      this.step = i + 1;
      this.form();
      say('info', t);
      this.draw();
    };
    if (i === 0) {
      strike(this.mv, this.ham, hitAt, 0.04, 2, () => undefined);
      this.mv.add(0.1, () => undefined, () => end(X.say[0]!));
    } else if (i === 1) {
      const n = this.hits;
      strike(this.mv, this.ham, hitAt, 0.04, 2, (q, k) => this.form((n + (q + k) / 2) / 3));
      this.mv.add(0.05, () => undefined, () => {
        this.hits = n + 1;
        this.form();
        if (this.hits >= 3) end(X.say[1]!);
        else {
          say('info', X.hitting);
          this.draw();
        }
      });
    } else if (i === 2) {
      // 날 끝을 가볍게 여러 번 다듬는다
      strike(this.mv, this.ham, new THREE.Vector3(AX + 0.09, ANVIL_Y + TH * 2, 0), 0.04, 3, () => undefined);
      this.mv.add(0.05, () => undefined, () => end(X.say[2]!));
    } else if (i === 3) {
      const a = new THREE.Vector3(AX, ANVIL_Y + TH, 0);
      const over = new THREE.Vector3(TX, TUB_Y + 0.3, 0.02);
      const dip = new THREE.Vector3(TX, TUB_Y - 0.03, 0.02);
      const m = this.ironG.mesh;
      this.mv.add(0.1, () => undefined, () => (this.free = true));
      this.mv.add(0.7, (k) => {
        m.position.lerpVectors(a, over, k);
        m.rotation.z = (-Math.PI / 2) * k;
      });
      this.mv.add(0.3, (k) => m.position.lerpVectors(over, dip, k), () => (this.steam.on = true));
      this.mv.add(1.5, (k) => {
        this.glow = Math.min(this.glow, WARM * 1.4 * (1 - k));
        this.hard = lerp(0.3, 0.82, k);
      });
      this.mv.add(0.8, (k) => {
        this.steam.on = k < 0.4;
        m.position.lerpVectors(dip, a, k);
        m.position.y += Math.sin(k * Math.PI) * 0.3;
        m.rotation.z = (-Math.PI / 2) * (1 - k);
      }, () => {
        this.free = false;
        end(X.say[3]!);
      });
    } else {
      this.free = true;
      const m = this.ironG.mesh;
      const a = new THREE.Vector3(AX, ANVIL_Y + TH, 0);
      const b = new THREE.Vector3(REST.x + 0.02, REST.y, REST.z);
      this.tongs.visible = false;
      this.grip.visible = true;
      this.mv.add(0.9, (k) => this.grip.position.set(a.x - this.len / 2 - 0.3 * (1 - k), a.y, a.z));
      this.mv.add(1, (k) => {
        m.position.lerpVectors(a, b, k);
        m.position.y += Math.sin(k * Math.PI) * 0.2;
        this.grip.position.copy(m.position).add(new THREE.Vector3(-this.len / 2, 0, 0));
      }, () => {
        this.step = 5;
        this.finish(X.done);
        this.draw();
      });
    }
    this.draw();
  }
  private draw(): void {
    if (!this.open) return;
    setText(this.goal, fill(X.goal[Math.min(this.step, 4)]!, { 수: this.hits }));
    show(this.goal, !this.done);
    this.steps.forEach((b, i) => b.classList.toggle('done', i < this.step));
    const need = this.step === 0 || this.step === 1 || this.step === 3;
    const E = this.easy && !this.mv.busy && this.step < 5;
    const heatB = this.pad?.root.querySelector('button');
    blinkOnly([...this.steps, heatB], !E ? null : need && this.glow < WARM ? heatB : this.steps[this.step]);
  }
  protected demoSteps(): [number, () => void][] {
    const h = (v: boolean) => (): void => {
      this.demoHeat = v;
    };
    const g = (i: number) => (): void => this.go(i);
    return [
      [0.4, h(true)], [2.7, h(false)], [2.9, g(0)],
      [6, h(true)], [7.6, h(false)], [7.8, g(1)], [10.6, g(1)], [13.2, h(true)], [14.2, h(false)], [14.4, g(1)],
      [17.4, g(2)], [20.6, h(true)], [22.2, h(false)], [22.4, g(3)], [27, g(4)]
    ];
  }
  tick(dt: number): void {
    this.mv.step(dt);
    const on = this.pad?.step(dt);
    const heating = !this.mv.busy && !this.done && this.step < 5 && ((this.demoHeat && this.glow < DEMO_HOT) || !!on?.has('heat'));
    const was = this.glow >= WARM;
    this.at = ease(this.at, heating ? 1 : 0, dt, 9);
    if (heating && this.at > 0.7) this.glow += dt * 0.32;
    else if (!this.free) this.glow = Math.max(0, this.glow - dt * (this.easy ? 0.03 : 0.07));
    if (this.glow >= BURN) {
      // 너무 달군 쇠는 버리고 새 쇠로
      const n = this.lost + 1;
      this.pad?.clear();
      this.newIron();
      this.lost = n;
      this.res?.set('bad', X.over);
    }
    if (was !== this.glow >= WARM) this.draw();
    const m = this.ironG.mesh;
    if (!this.free) {
      m.rotation.z = 0;
      m.position.set(lerp(AX, HX, this.at), lerp(ANVIL_Y + TH, HEARTH_Y + 0.02, this.at) + Math.sin(this.at * Math.PI) * 0.1, lerp(0, -0.03, this.at));
    }
    this.ironG.set(this.glow);
    if (this.tongs.visible) {
      const d = new THREE.Vector3(-this.len / 2 + 0.03, 0, 0.012).applyEuler(m.rotation);
      this.tongs.position.copy(m.position).add(d);
    }
    this.blow += heating ? dt * 5 : 0;
    this.piston.position.x = BAR_X - 0.04 + Math.sin(this.blow) * 0.05;
    this.wind.on = heating && Math.cos(this.blow) > 0;
    this.wind.update(dt, 0.5);
    this.steam.update(dt, 0.3);
    this.coals.set(heating ? 0.95 : 0.5);
    this.flame.set(heating ? 1 : 0.45);
    this.flame.update(dt);
    if (this.open) {
      const g = this.glow;
      this.glowB?.set(g, X.glowSay[g < 0.12 ? 0 : g < WARM ? 1 : g <= OVER ? 2 : 3]!, g > OVER ? 'rgba(224,70,50,.85)' : undefined);
      this.hardB?.set(this.hard, '', 'rgba(110,150,190,.85)');
    }
  }
}

export function buildForge(f: Frame): Part {
  const l = new ForgeLab(f);
  l.mount({ dist: 2.85, h: 1.2, look: 0.2, lookX: 0, notes: ['exp', 'simple'], bubbleY: 2.0 });
  return { update: (dt, t) => l.update(dt, t) };
}
