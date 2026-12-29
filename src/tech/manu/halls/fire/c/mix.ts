// fire-bronze-mix 구리에 주석을 섞어요 — 왼쪽: 재료 덩이 셋, 가운데: 화덕 위 도가니(녹은 금속의 빛깔이 섞는 양에 따라 바뀐다), 오른쪽: 굳힌 막대를 두 받침에 걸치고 가운데를 돌망치로 친다.
// 주석이 적으면 휘고, 알맞으면 그대로, 너무 많으면 두 조각이 난다. 눈금은 칸으로만(주석 몇 %가 정답이라는 뜻이 아니다).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp01, el, lerp } from '../common';
import { MIX, X_MIX as X, fill } from '../data';
import { Flame, Glow, Stream } from '../fx';
import { DEV, Lab, Moves, addRow, bar, blinkOnly, picks, type Bar, type Frame, type Picks } from '../kit';
import { COL, Slab, box, hammer, join, lumps, paint } from '../shape';
import { HEARTH_H, crucibleGeo, hearthGeo, lipAt, meltGeo, meltMat } from './crucible';

/** 알맞은 칸 */
const LO = 4;
const HI = 6;
const MAX = 10;
const BX = 0.86;
const LEN = 0.42;

const TONES: [number, number][] = [[0, 0xc0603a], [0.4, 0xbf8436], [0.62, 0xd2ab55], [1, 0xd6d9dc]];
function tone(k: number): THREE.Color {
  for (let i = 0; i + 1 < TONES.length; i++) {
    const [a, ca] = TONES[i]!;
    const [b, cb] = TONES[i + 1]!;
    if (k <= b) return new THREE.Color(ca).lerp(new THREE.Color(cb), (k - a) / (b - a));
  }
  return new THREE.Color(0xd6d9dc);
}

class MixLab extends Lab {
  private mv = new Moves();
  private tin = 0;
  private lead = 0;
  private flame: Flame;
  private melt: THREE.Mesh;
  private meltMat: THREE.MeshStandardMaterial;
  private slabs = [new Slab(24), new Slab(12), new Slab(12)];
  private rods: THREE.Mesh[];
  private rodMat: THREE.MeshStandardMaterial;
  private pot: THREE.Group;
  private stream: Stream;
  private mold: Glow;
  private ham: THREE.Mesh;
  private bend = 0;
  private snap = 0;
  private shownBar = false;
  private slider: { input: HTMLInputElement; set(v: number): void } | null = null;
  private leadP: Picks | null = null;
  private testB: HTMLButtonElement | null = null;
  private hardB: Bar | null = null;
  private meltB: Bar | null = null;
  private bandEl: HTMLElement | null = null;

  constructor(f: Frame) {
    super(f, MIX, X);
    // 화덕: 앞이 트인 흙 화덕, 위에 도가니가 얹힌다
    f.still(join([
      hearthGeo(),
      // 재료 덩이
      ...lumps(7, 0.24, 0.2, 0.05, COL.copper, 31, 0.03).map((g) => g.translate(-1.2, 0, 0.02)),
      ...lumps(5, 0.2, 0.16, 0.038, COL.tin, 47, 0.02).map((g) => g.translate(-0.84, 0, 0.02)),
      ...lumps(3, 0.14, 0.12, 0.032, COL.lead, 58).map((g) => g.translate(-0.56, 0, 0.02)),
      // 시험대 받침 둘
      paint(box(0.05, 0.11, 0.16, BX - 0.17, 0.055, 0.02), COL.stoneDark),
      paint(box(0.05, 0.11, 0.16, BX + 0.17, 0.055, 0.02), COL.stoneDark)
    ]));
    this.flame = new Flame(f.g, 6, 0.24, 0.2, 0.17, 4);
    this.flame.mesh.position.set(0, 0.03, 0);
    this.pot = new THREE.Group();
    f.g.add(this.pot);
    const pm = new THREE.Mesh(crucibleGeo(), f.c.M.vc);
    pm.castShadow = true;
    this.pot.add(pm);
    this.meltMat = meltMat();
    this.melt = new THREE.Mesh(meltGeo(), this.meltMat);
    this.pot.add(this.melt);
    this.stream = new Stream(f.g, 0.009, 0xffa040);
    // 막대 틀(윗면이 트인 돌 틀)
    f.still(join([paint(box(0.5, 0.04, 0.14, 0, 0.02, 0), COL.stone), paint(box(0.5, 0.025, 0.035, 0, 0.052, 0.052), COL.stone), paint(box(0.5, 0.025, 0.035, 0, 0.052, -0.052), COL.stone), paint(box(0.03, 0.025, 0.07, 0.235, 0.052, 0), COL.stone), paint(box(0.03, 0.025, 0.07, -0.235, 0.052, 0), COL.stone)]), 0.34, 0, 0.46);
    this.mold = new Glow(f.g, paint(box(LEN + 0.01, 0.016, 0.066), COL.bronze), true, 0xff6a20);
    this.mold.mesh.position.set(0.34, 0.05, 0.46);
    this.rodMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.55 });
    this.rods = this.slabs.map((s) => {
      const m = new THREE.Mesh(s.geo, this.rodMat);
      m.castShadow = true;
      f.g.add(m);
      return m;
    });
    this.ham = f.solid(hammer(COL.stoneDark, 0.34, 0.045, 0.036));
    const L = X.labels;
    f.label(L.copper, -1.2, 0.03, 0.26);
    f.label(L.tin, -0.84, 0.03, 0.4);
    f.label(L.lead, -0.56, 0.03, 0.26);
    f.label(L.pot, 0, 0.41, -0.02);
    f.label(L.hearth, -0.02, 0.03, 0.34);
    f.label(L.bar, BX, 0.03, 0.24);
    DEV.report[MIX.id] = () => ({ tin: this.tin, lead: this.lead, bend: this.bend, snap: this.snap, busy: this.mv.busy, res: this.res?.kind() });
  }
  protected build(p: ExpPanel): void {
    this.slider = p.slider({ label: X.tin, min: 0, max: MAX, value: 0, ends: [X.few, X.many], format: (v) => fill(X.cell, { 수: v }), onInput: (v) =>
      this.act(() => {
        if (this.mv.busy) {
          this.slider?.set(this.tin);
          return;
        }
        this.tin = v;
        this.slider?.set(v);
        // 끄는 동안 여러 번 불리므로 「시범을 멈추고」 알림은 지우지 않는다
        if (this.res?.kind() !== 'info') this.res?.set('', '');
        this.show();
        this.draw();
      }) });
    this.slider.input.dataset.k = 'tin';
    // 알맞은 칸 띠(쉬움에서만)
    const band = el('div', 'mfr-bar');
    const u = el('u');
    Object.assign(u.style, { left: `${((LO - 0.4) / MAX) * 100}%`, width: `${((HI - LO + 0.8) / MAX) * 100}%` });
    band.append(u);
    band.style.height = '10px';
    p.body.appendChild(band);
    this.bandEl = band;
    this.leadP = picks(p.body, 'lead', X.lead, 0, (i) =>
      this.act(() => {
        if (this.mv.busy) return;
        this.lead = i;
        this.res?.set('', '');
        this.draw();
      })
    );
    this.testB = btn(X.test, 'test', () => this.act(() => this.test()), 'mk-btn mk-btn-primary');
    addRow(p.body, this.testB);
    this.hardB = bar(p.body, X.hard);
    this.meltB = bar(p.body, X.melt);
    p.body.appendChild(el('p', 'mk-exp-note', X.note));
  }
  protected reset(): void {
    this.mv.clear();
    this.tin = 0;
    this.lead = 0;
    this.slider?.set(0);
    this.show();
    this.draw();
  }
  protected closed(): void {
    this.slider = null;
    this.leadP = null;
    this.testB = this.bandEl = null;
    this.hardB = this.meltB = null;
  }
  /** 붓기 전 자리로 */
  private show(): void {
    this.shownBar = false;
    this.bend = this.snap = 0;
    this.pot.position.set(0, HEARTH_H, 0);
    this.pot.rotation.z = 0;
    this.stream.hide();
    this.mold.mesh.visible = false;
    this.melt.visible = true;
    this.ham.position.set(BX + 0.36, 0.05, 0.3);
    this.ham.rotation.set(0, 0.5, 0);
    this.place();
  }
  /** 막대(휘거나 두 조각) */
  private place(): void {
    const c = tone(this.tin / MAX);
    this.meltMat.color.copy(c);
    this.rodMat.color.copy(c);
    (this.mold.mesh.material as THREE.MeshStandardMaterial).color.copy(c);
    const broke = this.snap > 0;
    this.rods[0]!.visible = this.shownBar && !broke;
    this.rods[1]!.visible = this.rods[2]!.visible = this.shownBar && broke;
    const t = 0.011;
    this.slabs[0]!.shape(LEN, () => 0.03, () => t, (s) => -this.bend * Math.max(0, 1 - Math.abs(s - 0.5) / 0.4) ** 1.2 * 0.075);
    this.rods[0]!.position.set(BX, 0.11 + t, 0.02);
    [-1, 1].forEach((k, i) => {
      const s = this.slabs[i + 1]!;
      s.shape(LEN / 2, () => 0.03, () => t);
      const m = this.rods[i + 1]!;
      // 받침 위 끝을 축으로 안쪽이 떨어진다
      const a = this.snap * 0.5;
      m.rotation.z = k * a;
      m.position.set(BX + k * (LEN / 4 + 0.012), 0.11 + t - Math.sin(a) * 0.066, 0.02);
    });
  }
  private test(): void {
    if (this.mv.busy) return;
    this.show();
    this.res?.set('', '');
    const from = new THREE.Vector3(0, HEARTH_H, 0);
    const over = new THREE.Vector3(0.12, 0.27, 0.46);
    this.mv.add(0.9, (k) => {
      this.pot.position.lerpVectors(from, over, k);
      this.pot.position.y += Math.sin(k * Math.PI) * 0.1;
    });
    // 기울여 붓는다: 높은 도가니에서 낮은 틀로
    this.mv.add(1.1, (k) => {
      this.pot.rotation.z = -1.15 * Math.min(1, k * 2.2);
      const on = k > 0.3 && k < 0.95;
      if (on) {
        const [lx, ly] = lipAt(-this.pot.rotation.z);
        this.stream.set(over.x + lx, over.y + ly, 0.05, 0.46);
      } else this.stream.hide();
      this.mold.mesh.visible = k > 0.35;
      this.mold.mesh.scale.set(Math.max(0.05, clamp01((k - 0.35) / 0.55)), 1, 1);
      this.mold.set(1);
      if (k > 0.9) this.melt.visible = false;
    });
    this.mv.add(0.8, (k) => {
      this.pot.rotation.z = -1.15 * (1 - k);
      this.pot.position.lerpVectors(over, from, k);
      this.pot.position.y += Math.sin(k * Math.PI) * 0.08;
      this.mold.set(1 - k);
    }, () => {
      this.melt.visible = true;
    });
    // 굳은 막대를 받침 위로
    this.mv.add(0.8, (k) => {
      this.mold.mesh.visible = false;
      this.shownBar = true;
      this.place();
      const r = this.rods[0]!;
      const y = r.position.y;
      r.position.set(lerp(0.34, BX, k), lerp(0.05, y, k) + Math.sin(k * Math.PI) * 0.14, lerp(0.46, 0.02, k));
    }, () => this.place());
    const h0 = this.ham.position.clone();
    const top = new THREE.Vector3(BX, 0.36, 0.02);
    this.mv.add(0.6, (k) => {
      this.ham.position.lerpVectors(h0, top, k);
      this.ham.rotation.set(0, 0.5 * (1 - k), 0);
    });
    const soft = this.tin < LO;
    const hard = this.tin > HI;
    const hit = 0.11 + 0.022 + 0.036;
    this.mv.add(0.18, (k) => (this.ham.position.y = lerp(0.36, hit, k * k)));
    this.mv.add(0.25, (k) => {
      if (soft) this.bend = k * (1 - this.tin / (LO + 1));
      if (hard) this.snap = Math.max(0.001, k);
      this.ham.position.y = hit - (soft ? this.bend * 0.075 : 0) + (soft || hard ? 0 : k * 0.05);
      this.place();
    });
    this.mv.add(0.6, (k) => {
      const y0 = hit;
      this.ham.position.set(lerp(BX, h0.x, k), lerp(y0, h0.y, k) + Math.sin(k * Math.PI) * 0.2, lerp(0.02, h0.z, k));
      this.ham.rotation.set(0, 0.5 * k, 0);
    }, () => this.judge());
    this.draw();
  }
  private judge(): void {
    if (this.tin < LO) this.res?.set('bad', X.low);
    else if (this.tin > HI) this.res?.set('bad', X.high);
    else if (!this.lead) this.res?.set('bad', X.noLead);
    else this.finish(X.done);
    this.draw();
  }
  private draw(): void {
    if (!this.open) return;
    this.leadP?.set(this.lead);
    if (this.bandEl) this.bandEl.style.display = this.easy ? '' : 'none';
    const k = this.tin / MAX;
    this.hardB?.set(0.18 + 0.75 * k, '', 'rgba(110,150,190,.85)');
    this.meltB?.set((this.tin === 0 ? 1085 : lerp(1040, 890, k)) / 1300, X.meltSay[this.tin < 2 ? 0 : 1]!, 'rgba(232,110,50,.8)');
    let on: HTMLElement | null = null;
    if (this.easy && !this.mv.busy && !this.done) {
      if (this.tin >= LO && this.tin <= HI) on = this.lead ? this.testB : this.leadP!.buttons[1]!;
    }
    blinkOnly([this.testB, ...this.leadP!.buttons], on);
  }
  protected demoSteps(): [number, () => void][] {
    const to = (v: number, l: number) => (): void => {
      this.tin = v;
      this.lead = l;
      this.slider?.set(v);
      this.show();
      this.draw();
    };
    return [[0.4, to(1, 1)], [1.2, () => this.test()], [9, to(9, 1)], [9.8, () => this.test()], [17.6, to(5, 1)], [18.4, () => this.test()]];
  }
  tick(dt: number): void {
    this.mv.step(dt);
    this.flame.set(0.9);
    this.flame.update(dt);
  }
}

export function buildMix(f: Frame): Part {
  const l = new MixLab(f);
  l.mount({ dist: 2.7, h: 1.05, look: 0.18, notes: ['exp', 'simple'], bubbleY: 2.0 });
  return { update: (dt, t) => l.update(dt, t) };
}
