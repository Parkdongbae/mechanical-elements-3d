// fire-compare 그때 → 지금(견줌) — 온도 막대 두 줄: 앞줄 그릇 넷(굽는 온도), 뒷줄 금속 넷(녹는 온도). 두 줄이 같은 눈금(높이 = 온도)을 쓴다.
// 막대 위에는 그 온도로 만든 것의 작은 모형. 쉬움 = 눌러 읽기 여덟, 보통 = 막대를 보고 네 물음.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, el, ease } from '../common';
import { COMPARE, X_COMPARE as X, fill } from '../data';
import { Asker, DEV, Lab, picks, setText, show, type Ask, type Frame, type Picks } from '../kit';
import { COL, FLAT, box, join, paint, plate, pot, rock } from '../shape';

/** 1,000 ℃ 의 높이 */
const K = 0.46 / 1000;
const XS = [-1.14, -0.48, 0.18, 0.84];
/** 뒷줄은 앞줄 사이로 보이게 반 칸 옮긴다 */
const XM = [-0.89, -0.17, 0.56, 1.33];
const ZP = 0.26;
const ZM = -0.24;
const POT_COL = [0xc78a5c, 0xb0603c, 0x6f7478, 0xf2f0ea];
const MET_COL = [COL.tin, COL.bronze, COL.copper, COL.iron];

class CompareLab extends Lab {
  private read = new Set<number>();
  private sel = -1;
  private q = 0;
  private bars: THREE.Mesh[] = [];
  private mats: THREE.MeshStandardMaterial[] = [];
  private lift: number[] = [];
  private potP: Picks | null = null;
  private metP: Picks | null = null;
  private asker: Asker | null = null;
  private goal: HTMLElement | null = null;
  private heads: HTMLElement[] = [];
  private bad = -1;
  private wait = 0;

  constructor(f: Frame) {
    super(f, COMPARE, X);
    const all = [...X.pots.map((v, i) => ({ v: v.v, x: XS[i]!, z: ZP, c: 0xe08a4a, n: v.n })), ...X.metals.map((v, i) => ({ v: v.v, x: XM[i]!, z: ZM, c: 0xd0542c, n: v.n }))];
    all.forEach((b, i) => {
      const h = b.v * K;
      const list = [paint(box(0.2, h, 0.16, 0, h / 2, 0), b.c)];
      // 막대 위 모형: 그릇 또는 금속 덩이
      if (i < 4) list.push(pot(FLAT, 0.13, POT_COL[i]!, { seg: 22, inner: i === 3 ? 0xdedbd2 : COL.earthDark }).translate(0, h, 0));
      else if (i === 7) list.push(paint(rock(0.06, 0.04, 0.05, 9, 0.12, 1).translate(0, h + 0.034, 0), MET_COL[i - 4]!));
      else list.push(paint(plate([[-0.07, 0], [0.07, 0], [0.052, 0.045], [-0.052, 0.045]], 0.07).translate(0, h, 0), MET_COL[i - 4]!));
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, emissive: 0xffc060, emissiveIntensity: 0 });
      const mesh = new THREE.Mesh(join(list), m);
      mesh.castShadow = true;
      mesh.position.set(b.x, 0, b.z);
      f.g.add(mesh);
      this.bars.push(mesh);
      this.mats.push(m);
      this.lift.push(0);
      f.label(b.n, b.x, 0.045, b.z + 0.095);
    });
    // 줄 이름과 500 ℃ 마다의 눈금 줄(뒤판)
    const back: THREE.BufferGeometry[] = [paint(box(2.74, 0.78, 0.02, 0.12, 0.39, ZM - 0.16), 0x3c332c)];
    for (const t of [500, 1000, 1500]) {
      back.push(paint(box(2.68, 0.005, 0.004, 0.12, t * K, ZM - 0.148), 0xd8c8b0));
      f.label(`${t.toLocaleString('en-US')} ℃`, -1.36, t * K, ZM - 0.12);
    }
    f.still(join(back));
    f.label(X.fired, -0.15, 0.03, ZP + 0.24);
    f.label(X.melted, 0, 0.83, ZM - 0.14);
    DEV.report[COMPARE.id] = () => ({ read: this.read.size, sel: this.sel, q: this.q, res: this.res?.kind() });
  }
  private item(i: number): { n: string; t: string; say: string } {
    return i < 4 ? X.pots[i]! : X.metals[i - 4]!;
  }
  protected build(p: ExpPanel): void {
    this.goal = el('p', 'mfr-tip');
    p.body.appendChild(this.goal);
    const a = el('p', 'mfr-sec', X.fired);
    p.body.appendChild(a);
    this.potP = picks(p.body, 'pot', X.pots.map((v) => v.n), -1, (i) => this.act(() => this.look(i), true));
    const b = el('p', 'mfr-sec', X.melted);
    p.body.appendChild(b);
    this.metP = picks(p.body, 'met', X.metals.map((v) => v.n), -1, (i) => this.act(() => this.look(i + 4), true));
    for (const q of [...this.potP.buttons, ...this.metP.buttons]) q.style.flex = '1 1 45%';
    this.heads = [a, b];
    this.asker = new Asker(p.body, 4, (i) => this.act(() => this.answer(i)));
  }
  protected closed(): void {
    this.potP = this.metP = null;
    this.asker = null;
    this.goal = null;
    this.heads = [];
  }
  protected override reads(): boolean {
    return this.easy;
  }
  protected reset(): void {
    this.read.clear();
    this.sel = -1;
    this.q = 0;
    this.bad = -1;
    this.wait = 0;
    this.draw();
  }
  private look(i: number): void {
    if (!this.easy) return;
    this.sel = i;
    this.read.add(i);
    const v = this.item(i);
    if (this.read.size === 8 && !this.done) this.finish(`${v.say} ${X.easyDone}`);
    else this.res?.set('info', v.say);
    this.draw();
  }
  private answer(i: number): void {
    if (this.easy || this.wait > 0) return;
    const a = X.asks[this.q]! as Ask;
    if (a.ok.includes(i)) {
      this.res?.set('ok', a.why[i]!);
      this.bad = -1;
      this.wait = 1.8;
    } else {
      this.bad = i;
      this.res?.set('bad', a.why[i]!);
    }
    this.draw();
  }
  private draw(): void {
    if (!this.open) return;
    const E = this.easy;
    setText(this.goal, E ? fill(X.read, { 수: this.read.size }) : fill(X.askNo, { 수: Math.min(4, this.q + 1) }));
    for (const h of this.heads) show(h, E);
    show(this.potP!.row, E);
    show(this.metP!.row, E);
    this.potP!.set(this.sel >= 0 && this.sel < 4 ? this.sel : -1);
    this.metP!.set(this.sel >= 4 ? this.sel - 4 : -1);
    [...this.potP!.buttons, ...this.metP!.buttons].forEach((b, i) => b.classList.toggle('good', this.read.has(i) && this.sel !== i));
    const a = X.asks[Math.min(3, this.q)]! as Ask;
    this.asker!.show(E ? null : a, this.wait > 0 || this.done ? a.ok : [], this.bad);
  }
  protected demoSteps(): [number, () => void][] {
    if (this.easy) return Array.from({ length: 8 }, (_, i): [number, () => void] => [0.4 + i * 2.4, () => this.look(i)]);
    return X.asks.map((a, i): [number, () => void] => [0.8 + i * 3.2, () => this.answer(a.ok[0]!)]);
  }
  tick(dt: number): void {
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) {
        this.wait = 0;
        this.q++;
        if (this.q >= 4) this.finish(X.normalDone);
        else this.res?.set('', '');
        this.draw();
      }
    }
    this.bars.forEach((_, i) => {
      this.lift[i] = ease(this.lift[i]!, this.sel === i ? 1 : 0, dt, 6);
      this.mats[i]!.emissiveIntensity = this.lift[i]! * 0.35;
    });
  }
}

export function buildCompare(f: Frame): Part {
  const l = new CompareLab(f);
  l.mount({ dist: 2.75, h: 1.45, look: 0.36, notes: ['size'], bubbleY: 2.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
