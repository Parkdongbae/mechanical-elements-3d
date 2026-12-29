// sustain-revisit 「융합 기술로 푸는 지속가능한 문제」 — 작은 온실(흙 센서 → 제어 상자 → 물 펌프, 전선은 늘 두 가닥)이 하는 일 넷을
// 경제·사회·환경 바퀴 가운데 하나에 놓는다. 어느 바퀴든 인정하고, 그렇게 본 까닭을 함께 보여 준다(판단은 보는 사람이).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { ease, el, tagSheet } from '../common';
import { REVISIT, X_REVISIT as X, fill, josa } from '../data';
import { COL, TAU, type V3, ball, box, cylY, cylZ, join, lathe, paint, rodG, tubeG } from '../geo';
import { Deck, type Frame, Lab, DEV } from '../kit';

const W_COL = [0xe39a2e, 0x3d8fc4, 0x4fa860];
const CARD = [COL.blue, COL.gold, COL.red, COL.plum];
/** 온실 가운데 x 와 크기 */
const GX = -0.52;
const GW = 1.36;
const GD = 0.8;
const GH = 0.5;
const WX = [0.5, 0.83, 1.16];
const WR = 0.14;

class RevisitLab extends Lab {
  private card = -1;
  private at = [-1, -1, -1, -1];
  private asked = false;
  private chosen = -1;
  private wheels: THREE.Mesh[];
  private chips: THREE.Mesh[];
  private plants: THREE.InstancedMesh;
  private drops: THREE.InstancedMesh;
  private vent: THREE.Mesh;
  private pad: THREE.Mesh;
  private k = [0, 0, 0, 0];
  private grow = -1;
  private t = 0;
  private deck: Deck | null = null;
  private wheelD: Deck | null = null;
  private chk: Deck | null = null;
  private ask: HTMLElement | null = null;
  private count: HTMLElement | null = null;

  constructor(f: Frame) {
    super(f, REVISIT, X);
    const M = f.c.M;
    const x0 = GX - GW / 2;
    const x1 = GX + GW / 2;
    const ridge = GH + 0.24;
    f.S(box(2.6, 0.012, 1.3, 0, 0.006, 0), M.olive);
    f.S(box(GW, 0.05, GD, GX, 0.037, -0.1), M.woodDark);
    // ── 온실 뼈대와 유리 ──
    const fr: THREE.BufferGeometry[] = [];
    for (const x of [x0, GX, x1]) {
      for (const s of [-1, 1]) fr.push(rodG([x, 0.05, -0.1 + (s * GD) / 2], [x, GH, -0.1 + (s * GD) / 2], 0.011), rodG([x, GH, -0.1 + (s * GD) / 2], [x, ridge, -0.1], 0.011));
    }
    for (const s of [-1, 1]) fr.push(rodG([x0, GH, -0.1 + (s * GD) / 2], [x1, GH, -0.1 + (s * GD) / 2], 0.011));
    fr.push(rodG([x0, ridge, -0.1], [x1, ridge, -0.1], 0.013));
    for (const g of fr) f.S(g, M.paper);
    const slope = Math.atan2(ridge - GH, GD / 2);
    const sl = Math.hypot(ridge - GH, GD / 2);
    const glass = (w: number, h: number, x: number, y: number, z: number, rx: number, ry = 0): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(rx).rotateY(ry).translate(x, y, z), M.glass);
      f.g.add(m);
    };
    glass(GW, GH - 0.05, GX, (GH + 0.05) / 2, -0.1 - GD / 2, 0);
    glass(GW, sl, GX, (GH + ridge) / 2, -0.1 - GD / 4, Math.PI / 2 - slope);
    // 앞쪽 지붕은 왼쪽 반이 여닫는 창
    glass(GW / 2, sl, GX + GW / 4, (GH + ridge) / 2, -0.1 + GD / 4, -(Math.PI / 2 - slope));
    this.vent = new THREE.Mesh(new THREE.PlaneGeometry(GW / 2, sl).translate(0, -sl / 2, 0).rotateX(-(Math.PI / 2 - slope)), M.glass);
    this.vent.position.set(GX - GW / 4, ridge, -0.1);
    f.g.add(this.vent);
    // ── 두둑과 작물 ──
    const beds = [-0.3, 0.06];
    for (const z of beds) f.S(box(GW - 0.16, 0.08, 0.2, GX, 0.1, z), f.c.P.get('sustain:soil', () => new THREE.MeshStandardMaterial({ color: COL.soil, roughness: 0.95 })));
    const leaf = join([
      paint(cylY(0.006, 0.12, 0, 0.06, 0, 8), COL.leaf),
      ...[0, 1, 2, 3, 4].map((i) => paint(new THREE.SphereGeometry(0.036, 12, 8).scale(1.3, 0.35, 0.6).translate(0.035, 0, 0).rotateZ(0.5).rotateY((i / 5) * TAU).translate(0, 0.07 + (i % 2) * 0.035, 0), i % 2 ? COL.leaf : COL.green)),
      ...[0, 1, 2].map((i) => paint(ball(0.015, 0.03 * Math.cos(i * 2.1), 0.06 + i * 0.012, 0.03 * Math.sin(i * 2.1), 12), COL.red))
    ]);
    this.plants = new THREE.InstancedMesh(leaf, M.vc, 14);
    this.plants.frustumCulled = false;
    f.g.add(this.plants);
    // 물 주는 관과 물방울
    for (const z of beds) f.S(new THREE.CylinderGeometry(0.009, 0.009, GW - 0.14, 10).rotateZ(Math.PI / 2), M.steelDark, GX, 0.4, z);
    this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.008, 10, 8), M.water, 28);
    this.drops.frustumCulled = false;
    f.g.add(this.drops);
    // ── 센서 · 제어 상자 · 펌프(전선은 두 가닥씩) ──
    const ctrl: V3 = [x1 - 0.12, 0.3, 0.27];
    const sensor: V3 = [GX - 0.1, 0.17, 0.06];
    const pump: V3 = [x0 + 0.17, 0.05, 0.42];
    const parts = [
      paint(box(0.17, 0.2, 0.05, ...ctrl), COL.white),
      paint(box(0.12, 0.05, 0.006, ctrl[0], ctrl[1] + 0.05, ctrl[2] + 0.027), COL.navy),
      ...[-1, 1].map((s) => paint(cylZ(0.012, 0.01, ctrl[0] + s * 0.035, ctrl[1] - 0.03, ctrl[2] + 0.027, 14), s > 0 ? COL.green : COL.red)),
      paint(cylY(0.01, 0.3, ctrl[0], 0.1, ctrl[2], 10), COL.steel),
      // 흙에 꽂은 센서(다리 둘)
      paint(box(0.05, 0.05, 0.02, ...sensor), COL.teal),
      ...[-1, 1].map((s) => paint(box(0.01, 0.07, 0.006, sensor[0] + s * 0.014, sensor[1] - 0.05, sensor[2]), COL.gold)),
      // 물통과 펌프
      paint(lathe([[0, 0], [0.1, 0], [0.1, 0.16], [0.09, 0.16], [0.09, 0.01], [0, 0.01]], 30).translate(pump[0] - 0.02, 0.012, pump[2]), COL.steel),
      paint(cylY(0.088, 0.005, pump[0] - 0.02, 0.13, pump[2], 28), COL.blue),
      paint(cylY(0.035, 0.08, pump[0] - 0.02, 0.2, pump[2], 22), COL.orange),
      paint(tubeG([[pump[0] - 0.02, 0.24, pump[2]], [pump[0] - 0.02, 0.4, pump[2] - 0.04], [pump[0] - 0.02, 0.4, beds[1]!], [pump[0] - 0.02, 0.4, beds[0]!]], 0.01, 40, 8), COL.steel)
    ];
    const wire = (a: V3, b: V3, c: number, dx: number): void => {
      parts.push(paint(tubeG([a, [(a[0] * 2 + b[0]) / 3, Math.min(a[1], b[1]) - 0.03 + dx, (a[2] + b[2]) / 2 + 0.06], [(a[0] + b[0] * 2) / 3, Math.min(a[1], b[1]) - 0.03 + dx, (a[2] + b[2]) / 2 + 0.08], b], 0.0045, 36, 6), c));
    };
    for (const s of [-1, 1]) {
      const c = s > 0 ? COL.red : COL.black;
      wire([sensor[0] + s * 0.012, sensor[1] + 0.026, sensor[2]], [ctrl[0] - 0.085, ctrl[1] + 0.03 + s * 0.012, ctrl[2]], c, s * 0.012 + 0.03);
      wire([pump[0] + 0.015, 0.21 + s * 0.012, pump[2]], [ctrl[0] - 0.085, ctrl[1] - 0.05 + s * 0.012, ctrl[2]], c, s * 0.012 - 0.03);
    }
    f.solid(join(parts));
    // 멀리서 살피는 화면
    this.pad = new THREE.Mesh(box(0.15, 0.1, 0.008), M.warm);
    this.pad.position.set(0.24, 0.2, 0.5);
    this.pad.rotation.x = -0.5;
    f.g.add(this.pad);
    f.solid(join([paint(box(0.18, 0.13, 0.012), COL.dark), paint(rodG([0, -0.02, -0.01], [0, -0.07, -0.1], 0.008, 8), COL.steel)]), 0.24, 0.196, 0.492).rotation.x = -0.5;
    // ── 세 바퀴 ──
    f.S(box(1.05, 0.05, 0.24, 0.83, 0.037, -0.16), M.woodLight);
    for (const x of WX) f.S(box(0.03, 0.2, 0.05, x, 0.14, -0.2), M.steelDark);
    this.wheels = WX.map((x, i) =>
      f.solid(join([paint(new THREE.TorusGeometry(WR - 0.018, 0.02, 12, 40), COL.black), paint(cylZ(0.032, 0.05, 0, 0, 0, 20), W_COL[i]!), ...[0, 1, 2].map((n) => paint(box((WR - 0.03) * 2, 0.02, 0.022).rotateZ((n * TAU) / 6), W_COL[i]!))]), x, 0.22, -0.14)
    );
    this.chips = X.cards.map((_, i) => f.solid(join([paint(box(0.2, 0.075, 0.02), CARD[i]!), paint(box(0.13, 0.012, 0.004, 0, 0.012, 0.011), COL.white), paint(box(0.09, 0.012, 0.004, -0.02, -0.014, 0.011), COL.white)]), 0.47 + i * 0.235, 0.075, 0.42));
    f.g.add(tagSheet(WX.map((x, i) => ({ text: X.labels.wheels[i]!, pos: [x, 0.05, 0.0] as V3, color: W_COL[i] })), 0.05));
    const B = X.labels;
    f.label(B.farm, GX, ridge + 0.09, -0.1);
    f.label(B.ctrl, ctrl[0] - 0.02, 0.455, 0.3);
    f.label(B.sensor, sensor[0], 0.06, 0.5);
    f.label(B.pump, pump[0], 0.06, 0.6);
    DEV.report[REVISIT.id] = () => ({ 놓은곳: this.at, 카드: this.card, 살펴볼점: this.chosen, err: 0 });
    this.reset();
    this.mount({ dist: 2.6, h: 1.1, look: 0.34, notes: ['simple', X.wires] });
  }
  protected build(p: ExpPanel): void {
    this.deck = new Deck(p.body, 'card', 4, this.act((i: number) => this.choose(i)), 'one');
    this.wheelD = new Deck(p.body, 'wheel', 3, this.act((i: number) => this.place(i)));
    this.count = el('p', 'ssn-count');
    p.body.appendChild(this.count);
    this.ask = el('p', 'ssn-tip', X.ask);
    p.body.appendChild(this.ask);
    this.chk = new Deck(p.body, 'chk', 3, this.act((i: number) => this.check(i)), 'one');
  }
  protected closed(): void {
    this.deck = this.wheelD = this.chk = null;
    this.ask = this.count = null;
  }
  protected reset(): void {
    this.card = this.chosen = -1;
    this.at = [-1, -1, -1, -1];
    this.asked = false;
    this.paint();
  }
  private paint(): void {
    X.cards.forEach((t, i) => this.deck?.set(i, { text: t, sub: this.at[i]! >= 0 ? X.wheels[this.at[i]!]! : '', cls: i === this.card ? 'sel' : this.at[i]! >= 0 ? 'good' : '', blink: this.easy && this.card < 0 && i === this.at.indexOf(-1) }));
    X.wheels.forEach((t, i) => this.wheelD?.set(i, { text: t, blink: this.easy && this.card >= 0 && this.at[this.card]! < 0 }));
    X.checks.forEach((t, i) => this.chk?.set(i, { text: t, cls: this.chosen === i ? 'sel' : '' }));
    if (this.ask) this.ask.style.display = this.asked ? '' : 'none';
    this.chk?.show(this.asked);
    if (this.count) this.count.textContent = fill(X.count, { 수: this.at.filter((v) => v >= 0).length });
  }
  private choose(i: number): void {
    this.card = i;
    this.res?.set('', '');
    this.paint();
  }
  private place(w: number): void {
    const i = this.card;
    if (i < 0) {
      this.res?.set('info', this.at.every((v) => v >= 0) ? X.move : X.first);
      return;
    }
    this.at[i] = w;
    this.card = -1;
    const say = fill(X.placed, { 바퀴: X.wheels[w]!, 말: X.say[i]![w]! });
    if (this.at.every((v) => v >= 0)) {
      if (this.easy) this.res?.set('ok', `${say} ${X.ok}`);
      else {
        this.asked = true;
        this.res?.set(this.chosen >= 0 ? 'ok' : 'info', this.chosen >= 0 ? `${say} ${X.ok}` : say);
      }
    } else this.res?.set('info', say);
    this.paint();
  }
  private check(i: number): void {
    if (!this.asked) return;
    this.chosen = i;
    this.res?.set('ok', `${fill(X.checked, { 점: X.checks[i]!, 을: josa(X.checks[i]!, '을', '를') })} ${X.ok}`);
    this.paint();
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    let t = 0.8;
    [2, 1, 0, 2].forEach((w, i) => {
      out.push([t, () => this.choose(i)], [t + 2.6, () => this.place(w)]);
      t += 6;
    });
    if (!this.easy) out.push([t, () => this.check(0)]);
    return out;
  }
  tick(dt: number): void {
    this.t += dt;
    // 고른 카드가 하는 일을 온실에서 보여 준다(닫혀 있을 때는 차례로)
    const show = this.open ? this.card : Math.floor(this.t / 5) % 4;
    this.k = this.k.map((v, i) => ease(v, i === show ? 1 : 0, dt, 3));
    const m4 = new THREE.Matrix4();
    const [water, watch, crop, warm] = this.k as [number, number, number, number];
    if (Math.abs(crop - this.grow) > 0.002) {
      this.grow = crop;
      for (let i = 0; i < 14; i++) {
        const row = i % 2;
        // 고르게 기르기: 들쭉날쭉한 키가 고르게 맞춰진다
        const s = 0.95 + [0.2, -0.28, 0.02, -0.18, 0.25, -0.1, 0.12][Math.floor(i / 2)]! * (row ? 1 : -1) * (1 - crop) + 0.3 * crop;
        this.plants.setMatrixAt(i, m4.makeRotationY(i * 1.3).scale(new THREE.Vector3(s, s, s)).setPosition(GX - 0.54 + Math.floor(i / 2) * 0.18, 0.14, row ? -0.3 : 0.06));
      }
      this.plants.instanceMatrix.needsUpdate = true;
    }
    this.drops.visible = water > 0.05;
    if (this.drops.visible) {
      for (let i = 0; i < 28; i++) {
        const u = (this.t * 1.1 + i * 0.37) % 1;
        this.drops.setMatrixAt(i, m4.makeScale(water, water * 1.4, water).setPosition(GX - 0.6 + (i % 14) * 0.092, 0.39 - u * u * 0.25, i < 14 ? -0.3 : 0.06));
      }
      this.drops.instanceMatrix.needsUpdate = true;
    }
    this.pad.scale.setScalar(1 + 0.14 * watch * (0.5 + 0.5 * Math.sin(this.t * 5)));
    this.vent.rotation.x = -0.75 * warm;
    // 카드: 앞줄에서 기다리다가 고른 바퀴 위로
    const pile = [0, 0, 0];
    this.chips.forEach((c, i) => {
      const w = this.at[i]!;
      const x = w < 0 ? 0.47 + i * 0.235 : WX[w]!;
      const y = w < 0 ? (i === this.card ? 0.14 : 0.075) : 0.402 + pile[w]!++ * 0.077; // 바퀴 위에 얹고 차곡차곡 쌓는다(허공에 뜨지 않게)
      c.position.set(ease(c.position.x, x, dt, 6), ease(c.position.y, y, dt, 6), ease(c.position.z, w < 0 ? 0.52 : -0.14, dt, 6));
    });
    const n = this.at.filter((v) => v >= 0).length;
    this.wheels.forEach((w, i) => (w.rotation.z -= dt * (pile[i]! ? 0.9 : !this.open || (n === 4 && pile[i]) ? 0.4 : 0)));
  }
}

export const buildRevisit = (f: Frame): Lab => new RevisitLab(f);
