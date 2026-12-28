// sustain-upcycle 「새활용」 — 헌 청바지를 그리고 → 자르고 → 바느질하고·끈을 달아(이 둘은 어느 쪽이 먼저여도 된다) 가방으로 바꾼다.
// 옆에서는 같은 청바지가 원료(풀어낸 실)로 되돌아가 새 천이 되는 재활용 길을 견줘 보인다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { clamp01, ease, el, photoStand, smooth } from '../common';
import { UPCYCLE, X_UP as X } from '../data';
import { COL, box, cylY, join, paint, rodG } from '../geo';
import { Deck, type Frame, Lab, DEV, addRow } from '../kit';
import { btn } from '../common';
import { bagBaseG, bagStrapG, clothRollG, fluffG, jeansG, jeansLegsG, jeansTopG } from '../things';

/** 작업대(새활용) 가운데와 재활용 판 가운데 */
const UX = -0.45;
const RX = 0.6;
const K = 1.7;

class UpLab extends Lab {
  private did = [false, false, false, false];
  private k = [0, 0, 0, 0];
  private rec = false;
  private rt = 0;
  private asked = false;
  private legs: THREE.Mesh;
  private base: THREE.Mesh;
  private strap: THREE.Mesh;
  private line: THREE.Mesh;
  private scis: THREE.Mesh;
  private r: THREE.Mesh[];
  private bag = new THREE.Group();
  private deck: Deck | null = null;
  private recB: HTMLButtonElement | null = null;
  private ans: Deck | null = null;
  private ask: HTMLElement | null = null;
  private idle = 0;

  constructor(f: Frame) {
    super(f, UPCYCLE, X);
    const M = f.c.M;
    f.S(box(1.16, 0.03, 0.86, UX, 0.015, 0.05), M.woodLight);
    f.S(box(0.94, 0.03, 0.86, RX + 0.08, 0.015, 0.05), M.paper);
    // 재단 틀(뒤에 세운 판)
    f.S(box(0.62, 0.92, 0.02, UX, 0.49, -0.16), M.olive);
    f.S(box(0.66, 0.03, 0.05, UX, 0.94, -0.16), M.woodDark);
    // ── 새활용 청바지 → 가방 ──
    this.bag.position.set(UX, 0.06, -0.08);
    this.bag.scale.setScalar(K);
    f.g.add(this.bag);
    f.solid(jeansTopG(), 0, 0, 0, this.bag);
    this.legs = f.solid(jeansLegsG(), 0, 0, 0, this.bag);
    this.base = f.solid(bagBaseG(), 0, 0, 0, this.bag);
    this.strap = f.solid(bagStrapG(), 0, 0, 0, this.bag);
    // 그린 선: 자를 줄(점선)과 끈 자리
    this.line = f.solid(join([...Array.from({ length: 12 }, (_, i) => paint(box(0.013, 0.005, 0.002, -0.115 + i * 0.021, 0.2155, 0.0142), COL.white)), ...[-0.085, 0.085].map((x) => paint(new THREE.TorusGeometry(0.012, 0.0022, 6, 20).translate(x, 0.35, 0.018), COL.white))]), 0, 0, 0, this.bag);
    // 가위(자를 때만 줄을 따라 지나간다)
    const blade = (s: number): THREE.BufferGeometry[] => [paint(box(0.075, 0.008, 0.003, 0.04, 0, s * 0.002).rotateZ(s * 0.24), COL.steel), paint(new THREE.TorusGeometry(0.014, 0.004, 8, 20).translate(-0.03, s * -0.017, 0), COL.red), paint(rodG([0, 0, 0], [-0.02, s * -0.01, 0], 0.003, 6), COL.steel)];
    this.scis = f.solid(join([...blade(1), ...blade(-1)]), 0, 0.2155, 0.03, this.bag);
    // ── 재활용: 청바지 → 풀어낸 원료 → 새 천 ──
    this.r = [f.solid(jeansG(), RX - 0.21, 0.04, 0.02), f.solid(fluffG(), RX + 0.02, 0.034, 0.24), f.solid(clothRollG(), RX + 0.3, 0.034, 0.02)];
    f.solid(join([paint(cylY(0.035, 0.1, 0, 0.05, 0, 18), COL.woodLight), paint(cylY(0.05, 0.012, 0, 0.006, 0, 22), COL.woodDark), paint(cylY(0.05, 0.012, 0, 0.1, 0, 22), COL.woodDark), paint(cylY(0.044, 0.075, 0, 0.052, 0, 22), COL.denim)]), UX + 0.42, 0.03, 0.3);
    const B = X.labels;
    // 물건이 바뀌어도 맞는 말이 되게 길의 이름을 적는다(남은 천 조각이나 원료를 가리지 않는 자리)
    f.label(B.up, UX, 1.03, -0.15);
    f.label(B.re, RX + 0.03, 0.035, 0.485);
    photoStand(f.c, f.slot, 0, { lx: -1.95, lz: -0.55, y: 1.35, width: 1.0, index: 0 });
    photoStand(f.c, f.slot, 0, { lx: 1.95, lz: -0.55, y: 1.35, width: 1.0, index: 3 });
    DEV.report[UPCYCLE.id] = () => ({ 한일: this.did.map(Number), 재활용: this.rec, 때: this.rt, err: 0 });
    this.reset();
    this.mount({ dist: 1.85, h: 0.78, look: 0.45, lookX: 0.05, notes: ['simple'] });
  }
  protected build(p: ExpPanel): void {
    this.deck = new Deck(p.body, 'step', 4, this.act((i: number) => this.doStep(i)), 'two');
    this.recB = btn(X.other, 'recycle', this.act(() => this.other()));
    addRow(p.body, this.recB);
    this.ask = el('p', 'ssn-tip', X.ask);
    p.body.appendChild(this.ask);
    this.ans = new Deck(p.body, 'ans', 3, this.act((i: number) => this.answer(i)), 'one');
    X.answers.forEach((t, i) => this.ans!.set(i, { text: t }));
  }
  protected closed(): void {
    this.deck = this.ans = null;
    this.ask = null;
    this.recB = null;
  }
  protected reset(): void {
    this.did = [false, false, false, false];
    this.rec = this.asked = false;
    this.rt = 0;
    this.idle = 0;
    this.deck?.order(this.easy ? [0, 1, 2, 3] : [3, 1, 0, 2]);
    this.paint();
  }
  private can(i: number): boolean {
    return !this.did[i] && (i === 0 || (i === 1 ? this.did[0]! : this.did[1]!));
  }
  private paint(pick = -1): void {
    X.steps.forEach((t, i) => this.deck?.set(i, { text: t, cls: this.did[i] ? 'good' : '', off: this.did[i]!, blink: this.easy && this.can(i) }));
    const made = this.did.every(Boolean);
    // 가방을 다 만들기 전에는 눌러도 안내만 나오므로 「지금 누를 단추」 색을 칠하지 않는다
    this.recB?.classList.toggle('mk-btn-primary', made);
    this.recB?.classList.toggle('ssn-blink',this.easy && made && !this.rec);
    if (this.ask) this.ask.style.display = this.asked ? '' : 'none';
    this.ans?.show(this.asked);
    X.answers.forEach((_, i) => this.ans?.set(i, { cls: pick === i ? (i === 1 ? 'good' : 'sel') : '' }));
  }
  private doStep(i: number): void {
    if (this.did[i]) return;
    if (!this.can(i)) {
      this.res?.set('bad', this.did[0] ? X.notCut : X.notDesign);
      return;
    }
    this.did[i] = true;
    this.res?.set('info', this.did.every(Boolean) ? X.made : X.did[i]!);
    this.paint();
  }
  private other(): void {
    if (!this.did.every(Boolean)) {
      this.res?.set('bad', X.notYet);
      return;
    }
    this.rec = true;
    this.rt = 0;
    this.asked = false;
    this.res?.set('info', X.otherSub[0]!);
    this.paint();
  }
  private answer(i: number): void {
    if (!this.asked) return;
    this.res?.set(i === 1 ? 'ok' : 'bad', i === 1 ? X.okAsk : X.bad[i]!);
    this.paint(i);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [
      [0.8, () => this.doStep(1)],
      [3.6, () => this.doStep(0)],
      [5.6, () => this.doStep(1)],
      [8.8, () => this.doStep(2)],
      [11, () => this.doStep(3)],
      [14, () => this.other()]
    ];
    // 쉬움에서도 새 천이 다 짜인 뒤에 시범이 끝난다
    out.push([22.5, () => (this.easy ? undefined : this.answer(1))]);
    return out;
  }
  tick(dt: number): void {
    let did = this.did;
    if (!this.open) {
      this.idle = (this.idle + dt) % 16;
      did = [1, 2.5, 5, 7].map((t) => this.idle > t && this.idle < 15);
      this.rt = Math.max(0, this.idle - 4);
    } else if (this.rec && this.rt < 9) {
      const a = this.rt;
      this.rt += dt;
      const over = (t: number): boolean => a < t && this.rt >= t;
      if (over(2.4)) this.res?.set('info', X.otherSub[1]!);
      if (over(4.6)) this.res?.set('info', X.otherSub[2]!);
      if (over(6.6)) {
        this.res?.set('ok', X.compare);
        this.asked = !this.easy;
        this.paint();
      }
    }
    did.forEach((v, i) => (this.k[i] = v ? Math.min(1, this.k[i]! + dt * (i === 1 ? 0.6 : 1.1)) : ease(this.k[i]!, 0, dt, 6)));
    const [k0, k1, k2, k3] = this.k as [number, number, number, number];
    this.line.visible = k0 > 0.03 && k2 < 0.5;
    this.line.scale.x = Math.max(0.01, k0);
    // 가위가 지나간 다음 다리 부분이 아래로 떨어져 나온다
    const cut = clamp01(k1 / 0.65);
    this.scis.visible = k1 > 0.01 && k1 < 0.68 && !!did[1];
    this.scis.position.x = -0.17 + cut * 0.27;
    const fall = smooth(0.65, 1, k1);
    this.legs.position.set(-0.03 * fall, 0.012 * fall, 0.17 * fall);
    this.legs.rotation.x = -1.42 * fall;
    this.legs.scale.x = 1 - 0.45 * k3;
    this.base.visible = k2 > 0.02;
    this.base.scale.x = Math.max(0.01, k2);
    this.strap.visible = k3 > 0.02;
    this.strap.position.y = (1 - k3) * 0.12;
    this.strap.scale.setScalar(Math.max(0.01, 0.6 + 0.4 * k3));
    // 재활용 길: 청바지가 줄며 원료가 쌓이고, 원료가 줄며 새 천이 생긴다
    const rt = this.rec || !this.open ? this.rt : 0;
    const a = smooth(0.6, 2.6, rt);
    const b = smooth(3.2, 5.2, rt);
    const s = [1 - a, a * (1 - b * 0.82), b];
    this.r.forEach((m, i) => {
      m.visible = s[i]! > 0.02;
      m.scale.setScalar(Math.max(0.01, s[i]!) * [1.25, 1.1, 1][i]!);
    });
  }
}

export const buildUpcycle = (f: Frame): Lab => new UpLab(f);
