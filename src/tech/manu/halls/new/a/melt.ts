// new-melt 녹여 쌓기 — 앞이 트인 녹여 쌓는 기계. 실패에 감긴 재료 실이 노즐로 들어가 녹아 나오고, 노즐은 정한 길을 따라 움직인다.
// 방금 짜낸 층은 밝은 주황(말랑함)에서 짙은 색(굳음)으로 식는다. 굳기 전에 쌓으면 아래층이 눌려 무너지고, 굳은 뒤에는 그 위에 다음 층을 올린다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, el, lerp } from '../common';
import { MELT, UI, X_MELT as X, fill } from '../data';
import { DEV, Lab, Lamp, Moves, addRow, bar, blinkOnly, picks, type Bar, type Frame, type Picks } from '../kit';
import { COL, Ray, frameG, join, pbox, type V2 } from '../mech';
import { Bead, Layered, circlePath, headG, polyPath, spoolG } from '../print';

const END = 6;
const H = 0.034;
const W = 0.042;
const BED = 0.12;
const COOL_T = 2.6;
const HOT = new THREE.Color(0xffa02e);
const SET = new THREE.Color(0xb9581a);
const STAR: V2[] = Array.from({ length: 10 }, (_, i): V2 => {
  const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
  const r = i % 2 ? 0.085 : 0.17;
  return [Math.cos(a) * r, Math.sin(a) * r];
});
const PATHS: V2[][] = [circlePath(0.14), polyPath([[-0.13, -0.13], [0.13, -0.13], [0.13, 0.13], [-0.13, 0.13]]), polyPath(STAR, 5)];

class MeltLab extends Lab {
  private mv = new Moves();
  private path = 0;
  private heat = 0;
  private heating = false;
  private n = 0;
  /** 맨 위층이 식은 정도 0~1 */
  private cool = 1;
  private lines: { bead: Bead; m: THREE.Mesh; stack: Layered; sm: THREE.Mesh }[];
  private mat: THREE.MeshStandardMaterial;
  private head: THREE.Mesh;
  private rail: THREE.Mesh;
  private thread: Ray;
  private lamp: Lamp;
  private at: [number, number, number] = [0, 0, 0];
  private pathP: Picks | null = null;
  private heatB: HTMLButtonElement | null = null;
  private pushB: HTMLButtonElement | null = null;
  private tempB: Bar | null = null;
  private coolB: Bar | null = null;
  private wasKey = '';
  /** 쌓은 층이 있을 때만 보이는 이름표 */
  private layerTag: THREE.Mesh;

  constructor(f: Frame) {
    super(f, MELT, X);
    f.still(join([
      ...frameG(0.86, 0.96, 0.56, 0.035, COL.steel),
      pbox(COL.steelDark, 0.4, 0.04, 0.4, 0, 0.07, 0),
      pbox(COL.bed, 0.5, 0.03, 0.46, 0, BED - 0.015, 0),
      // 실패를 거는 기둥
      pbox(COL.steelDark, 0.03, 0.72, 0.03, -0.78, 0.36, -0.1),
      pbox(COL.steelDark, 0.2, 0.03, 0.2, -0.78, 0.015, -0.1),
      ...spoolG(0.15, 0.09, COL.melt).map((g) => g.translate(-0.78, 0.72, -0.02))
    ]));
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: 0xff7a10, emissiveIntensity: 0 });
    this.lines = PATHS.map((pts) => {
      const bead = new Bead(pts, W, H * 0.96, 0xffffff);
      const m = new THREE.Mesh(bead.geo, this.mat);
      m.castShadow = true;
      f.g.add(m);
      const stack = new Layered(Array.from({ length: END }, (_, i) => [new Bead(pts, i % 2 ? W : W * 0.97, H * 0.94, SET.getHex()).geo.translate(0, i * H, 0)]));
      const sm = f.solid(stack.geo, 0, BED, 0);
      return { bead, m, stack, sm };
    });
    this.head = f.solid(headG(1.15));
    this.rail = f.solid(join([pbox(COL.steelDark, 0.84, 0.028, 0.03, 0, 0.13, -0.06), pbox(COL.dark, 0.05, 0.05, 0.08, -0.43, 0.13, -0.05), pbox(COL.dark, 0.05, 0.05, 0.08, 0.43, 0.13, -0.05)]));
    this.lamp = new Lamp(this.head, 0.011, 0.035, 0.15, 0.042);
    this.thread = new Ray(f.g, 0.005, COL.melt);
    const L = X.labels;
    f.label(L.spool, -0.78, 0.5, 0.09);
    // 기계 앞 기둥에 가리지 않게 기둥보다 앞에 둔다
    f.tag(this.head, L.nozzle, 0.2, -0.0, 0.36);
    f.label(L.bed, 0.0, 0.055, 0.31);
    this.layerTag = f.tag(f.g, L.layer, -0.24, BED + 0.05, 0.31);
    DEV.report[MELT.id] = () => ({ 층: this.n, 노즐: +this.heat.toFixed(2), 식음: +this.cool.toFixed(2), 길: this.path, busy: this.mv.busy, 시범: this.script.on, res: this.res?.kind() });
  }

  protected build(p: ExpPanel): void {
    p.body.appendChild(el('p', 'mnw-sec', X.path));
    this.pathP = picks(p.body, 'path', X.paths, 0, (i) => this.act(() => this.setPath(i)));
    this.heatB = btn(X.heat, 'heat', () => this.act(() => this.warm()));
    this.pushB = btn(X.extrude, 'push', () => this.act(() => this.push()), 'mk-btn mk-btn-primary');
    addRow(p.body, this.heatB, this.pushB);
    this.tempB = bar(p.body, X.temp);
    this.coolB = bar(p.body, X.coolBar);
  }
  protected closed(): void {
    this.pathP = null;
    this.heatB = this.pushB = null;
    this.tempB = this.coolB = null;
  }
  protected reset(): void {
    this.mv.clear();
    this.path = 0;
    this.heat = 0;
    this.heating = false;
    this.n = 0;
    this.cool = 1;
    this.at = [0.2, BED + 0.3, 0.1];
    this.pose();
    this.draw();
  }
  private pose(): void {
    this.lines.forEach((l, i) => {
      l.m.visible = false;
      l.m.scale.set(1, 1, 1);
      l.stack.upTo(l.sm, i === this.path ? Math.max(0, this.n - 1) : 0);
    });
    if (this.n > 0) {
      const l = this.lines[this.path]!;
      l.m.position.set(0, BED + (this.n - 1) * H, 0);
      l.bead.progress(l.m, 1);
    }
  }
  private setPath(i: number): void {
    if (this.n || this.mv.busy) return this.res?.set('info', X.locked);
    this.path = i;
    this.draw();
  }
  private warm(): void {
    if (this.heating) return this.res?.set('info', this.heat < 1 ? X.goalHeating : X.hot);
    this.heating = true;
    this.res?.set('', '');
    this.draw();
  }
  private push(): void {
    if (this.mv.busy) return this.res?.set('info', UI.wait);
    if (this.heat < 1) return this.res?.set('bad', X.badCold);
    const soft = this.n > 0 && this.cool < 1;
    const l = this.lines[this.path]!;
    if (soft) return this.collapse();
    this.res?.set('info', X.pushing);
    // 굳은 층은 쌓인 것으로 넘기고, 새 층을 그 위에서 시작한다
    l.stack.upTo(l.sm, this.n);
    const y = BED + this.n * H;
    const from: [number, number, number] = [...this.at];
    const [x0, z0] = l.bead.at(0);
    l.m.visible = false;
    this.mv.add(0.4, (k) => (this.at = [lerp(from[0], x0, k), lerp(from[1], y + H, k), lerp(from[2], z0, k)]));
    this.mv.add(2.0, (k) => {
      l.m.position.set(0, y, 0);
      l.bead.progress(l.m, k);
      this.cool = 0;
      const [x, z] = l.bead.at(k);
      this.at = [x, y + H, z];
    }, () => {
      this.n++;
      this.res?.set('', '');
      this.draw();
    });
    this.mv.add(0.3, (k) => (this.at[1] = y + H + 0.05 * k), () => {
      this.draw();
    });
    this.draw();
  }
  /** 말랑한 층 위에 눌러 쌓으면 아래층이 납작하게 퍼진다 */
  private collapse(): void {
    const l = this.lines[this.path]!;
    const y = BED + (this.n - 1) * H;
    const [x0, z0] = l.bead.at(0);
    const from: [number, number, number] = [...this.at];
    this.res?.set('', '');
    this.mv.add(0.35, (k) => (this.at = [lerp(from[0], x0, k), lerp(from[1], y + H * 1.6, k), lerp(from[2], z0, k)]));
    this.mv.add(1.2, (k) => {
      const [x, z] = l.bead.at(k * 0.6);
      this.at = [x, y + H * (1.6 - 0.6 * k), z];
      l.m.scale.set(1 + 0.16 * k, 1 - 0.62 * k, 1 + 0.16 * k);
    }, () => this.res?.set('bad', X.badSoft));
    this.mv.add(1.4, () => undefined, () => {
      this.n--;
      this.cool = 1;
      this.at = [0.2, BED + this.n * H + 0.2, 0.1];
      this.pose();
      this.draw();
    });
    this.draw();
  }
  private draw(): void {
    if (!this.open) return;
    this.pathP?.set(this.path);
    const last = this.n >= END;
    if (!this.easy) this.todo(fill(X.free, { 수: this.n, 끝: END }));
    else if (!this.mv.busy) this.todo(!this.heating ? X.goalHeat : this.heat < 1 ? X.goalHeating : this.cool < 1 && this.n ? X.goalWait : last ? '' : fill(X.goalPush, { 수: this.n + 1, 끝: END }));
    blinkOnly([this.heatB, this.pushB], this.easy && !this.mv.busy && !last ? (!this.heating ? this.heatB : this.heat >= 1 && this.cool >= 1 ? this.pushB : null) : null);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [[0.3, () => this.setPath(2)], [0.8, () => this.warm()]];
    for (let i = 0; i < END; i++) out.push([3 + i * 5.6, () => this.push()]);
    return out;
  }
  tick(dt: number): void {
    this.mv.step(dt);
    if (this.heating && this.heat < 1) this.heat = Math.min(1, this.heat + dt / 1.6);
    if (!this.mv.busy && this.n && this.cool < 1) {
      this.cool = Math.min(1, this.cool + dt / COOL_T);
      if (this.cool >= 1 && this.n >= END) this.finish(X.done);
    }
    const [x, y, z] = this.at;
    this.head.position.set(x, y, z);
    this.rail.position.set(0, y, z);
    this.thread.set([-0.68, 0.83, -0.02], [x, y + 0.24, z]);
    this.layerTag.visible = this.n > 0;
    this.mat.color.copy(HOT).lerp(SET, this.cool);
    this.mat.emissiveIntensity = 0.35 * (1 - this.cool);
    if (!this.open) return;
    this.lamp.set(this.heating ? (this.heat >= 1 ? 0xff4a20 : 0xffb040) : null);
    this.tempB?.set(this.heat, X.temps[!this.heating ? 0 : this.heat < 1 ? 1 : 2]!, 'rgba(226,96,48,.8)');
    this.coolB?.set(this.n ? this.cool : 0, this.n ? (this.easy || this.cool >= 1 ? X.cools[this.cool >= 1 ? 1 : 0]! : '') : X.cools[2]!, 'rgba(90,140,200,.8)');
    const key = `${this.mv.busy}|${this.heat >= 1}|${this.cool >= 1}|${this.done}`;
    if (key !== this.wasKey) {
      this.wasKey = key;
      this.draw();
    }
  }
}

export function buildMelt(f: Frame): Part {
  const l = new MeltLab(f);
  l.mount({ dist: 2.3, h: 0.8, look: 0.42, lookX: -0.1, notes: ['exp', X.note], bubbleY: 2.25 });
  return { update: (dt, t) => l.update(dt, t) };
}
