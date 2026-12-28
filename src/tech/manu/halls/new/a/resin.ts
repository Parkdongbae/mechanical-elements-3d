// new-resin 빛으로 굳혀 쌓기 — 비치는 수지 통, 통 속으로 내려가는 받침판, 위쪽 레이저와 빛을 아래로 꺾는 거울.
// 레이저가 수지 겉면에 층 모양을 그리면 그 층만 굳어 받침판(또는 아래층)에 붙는다. 받침판을 한 칸 내려야 다음 층의 수지가 위를 덮는다.
// 목표 층까지 굳히면 받침판이 올라와 쌓인 모양을 보여 준다(굳지 않은 수지는 통에 남는다).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, lerp, photoStand } from '../common';
import { RESIN, UI, X_RESIN as X, fill } from '../data';
import { DEV, Lab, Moves, addRow, blinkOnly, type Frame } from '../kit';
import { COL, Ray, box, glassMat, join, paint, pbox, plate, type V2 } from '../mech';
import { Bead, Layered } from '../print';

const N = 10;
const H = 0.026;
/** 수지 겉면 높이 */
const SURF = 0.47;
const MIRROR: [number, number, number] = [0, 0.98, 0];
const TWIST = 0.12;
const LOBES: V2[] = Array.from({ length: 73 }, (_, i): V2 => {
  const a = (i / 72) * Math.PI * 2;
  const r = 0.125 * (1 + 0.2 * Math.cos(4 * a));
  return [Math.cos(a) * r, Math.sin(a) * r];
});

class ResinLab extends Lab {
  private mv = new Moves();
  private target = 5;
  /** 굳은 층 수, 지금 층이 굳었나 */
  private n = 0;
  private cured = false;
  private lift = new THREE.Group();
  private stack: Layered;
  private stackM: THREE.Mesh;
  private line: Bead;
  private lineM: THREE.Mesh;
  private beam1: Ray;
  private beam2: Ray;
  private mirror: THREE.Mesh;
  private slider: { input: HTMLInputElement; set(v: number): void } | null = null;
  private laserB: HTMLButtonElement | null = null;
  private downB: HTMLButtonElement | null = null;
  private resin: THREE.MeshStandardMaterial;
  private glass: THREE.MeshStandardMaterial;

  constructor(f: Frame) {
    super(f, RESIN, X);
    // 통 바닥과 테, 뒤 기둥, 위 가로대(레이저·거울이 달린다)
    f.still(join([
      pbox(COL.dark, 0.86, 0.12, 0.6, 0, 0.06, 0),
      ...[-1, 1].flatMap((s) => [pbox(COL.steel, 0.02, 0.4, 0.02, s * 0.36, 0.32, 0.24), pbox(COL.steel, 0.02, 0.4, 0.02, s * 0.36, 0.32, -0.24), pbox(COL.steel, 0.02, 0.02, 0.46, s * 0.36, 0.52, 0)]),
      pbox(COL.steel, 0.7, 0.02, 0.02, 0, 0.52, 0.24),
      pbox(COL.steel, 0.7, 0.02, 0.02, 0, 0.52, -0.24),
      pbox(COL.steelDark, 0.09, 1.1, 0.05, 0, 0.62, -0.32),
      pbox(COL.steelDark, 0.62, 0.05, 0.05, -0.16, 1.14, -0.32),
      pbox(COL.steelDark, 0.04, 0.05, 0.32, 0, 1.14, -0.16),
      pbox(COL.steelDark, 0.04, 0.12, 0.04, 0, 1.08, -0.02),
      pbox(COL.steelDark, 0.04, 0.05, 0.32, -0.42, 1.14, -0.16),
      pbox(COL.steelDark, 0.04, 0.12, 0.04, -0.42, 1.08, 0),
      // 레이저: 눕힌 통(거울 쪽 = +x 로 빛이 나간다)
      paint(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 22).rotateZ(Math.PI / 2).translate(-0.42, 0.98, 0), COL.dark),
      paint(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 16).rotateZ(Math.PI / 2).translate(-0.3, 0.98, 0), COL.brass)
    ]), 0, 0, 0);
    this.resin = glassMat(0x9a6be0, 0.34);
    this.glass = glassMat(0xdfe8f2, 0.16);
    const liquid = new THREE.Mesh(box(0.68, SURF - 0.125, 0.44, 0, 0.125 + (SURF - 0.125) / 2, 0), this.resin);
    liquid.renderOrder = 1;
    const vat = new THREE.Mesh(box(0.71, 0.4, 0.47, 0, 0.32, 0), this.glass);
    vat.renderOrder = 2;
    f.g.add(liquid, vat);
    // 받침판과 팔(뒤 기둥을 따라 오르내린다)
    this.lift.name = 'lift';
    f.g.add(this.lift);
    const arm = new THREE.Mesh(join([pbox(COL.steel, 0.44, 0.014, 0.36, 0, -0.007, 0), pbox(COL.steelDark, 0.05, 0.03, 0.12, 0, -0.022, -0.17), pbox(COL.steelDark, 0.05, 0.5, 0.02, 0, 0.235, -0.215), pbox(COL.steelDark, 0.12, 0.08, 0.09, 0, 0.47, -0.27)]), f.c.M.vc);
    arm.castShadow = true;
    this.lift.add(arm);
    this.stack = new Layered(Array.from({ length: N }, (_, i) => [paint(plate(LOBES.slice(0, -1), H * 0.92).rotateX(-Math.PI / 2).rotateY(i * TWIST).translate(0, (i + 0.5) * H, 0), i % 2 ? COL.resin : 0x9d74e0)]));
    this.stackM = new THREE.Mesh(this.stack.geo, f.c.M.vc);
    this.stackM.castShadow = true;
    this.lift.add(this.stackM);
    this.line = new Bead(LOBES, 0.014, H * 0.94, COL.resin);
    this.lineM = new THREE.Mesh(this.line.geo, f.c.M.vc);
    this.lift.add(this.lineM);
    this.beam1 = new Ray(f.g, 0.005, 0xc9a2ff);
    this.beam2 = new Ray(f.g, 0.005, 0xc9a2ff);
    this.mirror = f.solid(join([pbox(0xe6eef6, 0.11, 0.008, 0.09, 0, 0, 0), pbox(COL.steelDark, 0.11, 0.008, 0.09, 0, 0.008, 0)]), ...MIRROR);
    const L = X.labels;
    f.label(L.vat, -0.6, 0.14, 0.2);
    f.label(L.laser, -0.42, 0.87, 0.06);
    f.label(L.mirror, 0.2, 0.99, 0.02);
    f.tag(this.lift, L.plate, 0.52, 0.0, 0.12);
    photoStand(f.c, f.slot, f.top, { id: 'new-sla-part', lx: 1.12, lz: -0.4, y: 0.34, width: 0.56 });
    photoStand(f.c, f.slot, f.top, { id: 'new-resin-printer', lx: -1.14, lz: -0.4, y: 0.42, width: 0.44 });
    DEV.report[RESIN.id] = () => ({ 층: this.n, 끝: this.target, 굳음: this.cured, 판: +this.lift.position.y.toFixed(3), busy: this.mv.busy, 시범: this.script.on, res: this.res?.kind() });
  }

  protected build(p: ExpPanel): void {
    const q = p.slider({ label: X.target, min: 3, max: N, value: 5, format: (v) => fill(X.layers, { 수: v }), onInput: (v) => this.act(() => this.setTarget(v)) });
    q.input.dataset.k = 'target';
    this.slider = q;
    this.laserB = btn(X.laser, 'laser', () => this.act(() => this.cure()), 'mk-btn mk-btn-primary');
    this.downB = btn(X.down, 'down', () => this.act(() => this.lower()), 'mk-btn mk-btn-primary');
    addRow(p.body, this.laserB, this.downB);
  }
  protected closed(): void {
    this.slider = null;
    this.laserB = this.downB = null;
  }
  protected reset(): void {
    this.mv.clear();
    this.n = 0;
    this.cured = false;
    this.target = 5;
    this.slider?.set(5);
    this.stack.upTo(this.stackM, 0);
    this.lineM.visible = false;
    this.beam1.hide();
    this.beam2.hide();
    this.mirror.rotation.set(0, 0, -Math.PI / 4);
    this.lift.position.y = SURF - H;
    this.draw();
  }
  protected keep(): void {
    this.slider?.set(this.target);
  }
  private setTarget(v: number): void {
    if (this.n || this.mv.busy) {
      this.slider?.set(this.target);
      this.res?.set('info', X.locked);
      return;
    }
    this.target = v;
    this.slider?.set(v);
    this.draw();
  }
  private cure(): void {
    if (this.mv.busy) return this.res?.set('info', UI.wait);
    if (this.cured) return this.res?.set('bad', X.badLaser);
    this.res?.set('info', X.curing);
    const i = this.n;
    this.lineM.rotation.y = i * TWIST;
    this.lineM.position.y = i * H;
    const c = Math.cos(i * TWIST);
    const s = Math.sin(i * TWIST);
    this.mv.add(1.3, (k) => {
      this.line.progress(this.lineM, k);
      const [x, z] = this.line.at(k);
      this.aim(x * c + z * s, -x * s + z * c);
    });
    // 테두리 안을 훑어 채운다
    this.mv.add(0.7, (k) => {
      const r = 0.1 * (1 - k);
      this.aim(Math.cos(k * 40) * r, Math.sin(k * 40) * r);
    }, () => {
      this.beam1.hide();
      this.beam2.hide();
      this.n = i + 1;
      this.cured = true;
      this.stack.upTo(this.stackM, this.n);
      this.lineM.visible = false;
      this.res?.set('', '');
      if (this.n >= this.target) this.rise();
      this.draw();
    });
    this.draw();
  }
  private aim(x: number, z: number): void {
    this.beam1.set([-0.285, MIRROR[1], 0], MIRROR);
    this.beam2.set(MIRROR, [x, SURF, z]);
    // 거울 면의 수직선은 들어오는 빛과 나가는 빛의 한가운데를 가리킨다
    const out = new THREE.Vector3(x, SURF - MIRROR[1], z).normalize();
    const n = out.add(new THREE.Vector3(-1, 0, 0)).normalize();
    this.mirror.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), n);
  }
  private lower(): void {
    if (this.mv.busy) return this.res?.set('info', UI.wait);
    if (!this.cured) return this.res?.set('bad', X.badDown);
    this.res?.set('info', X.lowering);
    const a = this.lift.position.y;
    this.mv.add(0.8, (k) => (this.lift.position.y = a - H * k), () => {
      this.cured = false;
      this.res?.set('', '');
      this.draw();
    });
    this.draw();
  }
  private rise(): void {
    const a = this.lift.position.y;
    this.mv.add(1.8, (k) => (this.lift.position.y = lerp(a, SURF + 0.05, k)), () => {
      this.finish(X.done);
      this.draw();
    });
  }
  private draw(): void {
    if (!this.open) return;
    const end = this.n >= this.target;
    if (end) this.todo('');
    else if (!this.easy) this.todo(fill(X.free, { 수: this.n, 끝: this.target }));
    else if (!this.mv.busy) this.todo(this.cured ? fill(X.goalDown, { 수: this.n }) : fill(X.goalCure, { 수: this.n + 1 }));
    blinkOnly([this.laserB, this.downB], this.easy && !this.mv.busy && !end ? (this.cured ? this.downB : this.laserB) : null);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [[0.3, () => this.setTarget(4)]];
    for (let i = 0; i < 4; i++) {
      out.push([0.8 + i * 3.4, () => this.cure()]);
      if (i < 3) out.push([3.1 + i * 3.4, () => this.lower()]);
    }
    return out;
  }
  tick(dt: number): void {
    this.mv.step(dt);
  }
}

export function buildResin(f: Frame): Part {
  const l = new ResinLab(f);
  l.mount({ dist: 2.55, h: 0.75, look: 0.52, notes: ['exp', X.note], bubbleY: 2.35 });
  return { update: (dt, t) => l.update(dt, t) };
}
