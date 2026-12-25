// auto-jagyeong-now 「자격루 ③ 지금 남은 것」 — 그때(모두 또렷) / 지금(물그릇만 또렷, 나머지는 흐린 자취). 부품을 「지금 전해요 / 전하지 않아요」 두 칸에 나눈다.
// 보통은 남은 물그릇을 언제 다시 만들었는지도 맞힌다. 개수와 크기는 글에 적지 않는다(판정 3).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, el, photoStand } from '../common';
import { dollG } from '../cam';
import { NOTE_JAGYEONG, NOW, X_NOW as X, fill } from '../data';
import { type Frame, Lab, picks, DEV } from '../kit';
import { COL, ball, box, cylY, cylZ, join, paint, rodG } from '../mech';
import { HIT, TILT, hangerG, instrumentG, jarG, strikerG, type Instrument } from './parts';

const CXX = -0.32;
/** 물을 받는 긴 통 둘의 자리(CXX 에서) */
const TX = [0.2, 0.38];

class NowLab extends Lab {
  private view = 0;
  private pick = -1;
  private placed: number[] = [-1, -1, -1, -1, -1];
  private ghost: THREE.Mesh;
  private solid: THREE.Mesh;
  private rod: THREE.Mesh;
  private rodGhost: THREE.Mesh;
  private year = false;
  private kv: ReturnType<typeof picks> | null = null;
  private kp: ReturnType<typeof picks> | null = null;
  private bins: HTMLButtonElement[] = [];
  private yearBox: HTMLElement | null = null;
  private ky: ReturnType<typeof picks> | null = null;
  private t = 0;

  constructor(f: Frame) {
    super(f, NOW, X);
    const M = f.c.M;
    f.S(box(2.14, 0.03, 0.8, -0.09, 0.015, 0), M.woodDark);
    // ── 물그릇 부분(지금도 전함, RV1-032): 큰 그릇 하나 · 작은 그릇 둘 · 긴 통 둘. 물이 아래로만 흐르게 큰 그릇 > 작은 그릇 > 통 차례로 낮아진다 ──
    const jars = [
      paint(box(0.42, 0.68, 0.4, CXX - 0.42, 0.37, -0.16), COL.stone),
      paint(box(0.3, 0.5, 0.26, CXX - 0.06, 0.28, -0.03), COL.stone),
      jarG(0.155, 0.22, false, 0x7d6a48).translate(CXX - 0.42, 0.71, -0.16),
      jarG(0.068, 0.12, false, 0x7d6a48).translate(CXX - 0.135, 0.53, -0.02),
      jarG(0.068, 0.12, false, 0x7d6a48).translate(CXX + 0.01, 0.53, -0.02),
      // 큰 그릇 → 작은 그릇 둘, 작은 그릇 → 긴 통 하나씩
      paint(rodG([CXX - 0.29, 0.745, -0.11], [CXX - 0.14, 0.685, -0.03], 0.007, 10), COL.bronze),
      paint(rodG([CXX - 0.29, 0.745, -0.14], [CXX + 0.0, 0.68, -0.04], 0.007, 10), COL.bronze),
      paint(rodG([CXX - 0.125, 0.55, 0.03], [CXX - 0.1, 0.547, 0.075], 0.006, 10), COL.bronze),
      paint(rodG([CXX - 0.1, 0.547, 0.075], [CXX + 0.185, 0.488, 0.05], 0.006, 10), COL.bronze),
      paint(rodG([CXX + 0.06, 0.55, -0.04], [CXX + 0.365, 0.488, -0.015], 0.006, 10), COL.bronze),
      ...TX.flatMap((x) => [
        paint(cylY(0.066, 0.44, CXX + x, 0.25, 0.02, 32), 0x7d6a48),
        paint(cylY(0.056, 0.004, CXX + x, 0.4715, 0.02, 32), COL.black),
        ...[0.05, 0.24, 0.45].map((y) => paint(new THREE.TorusGeometry(0.066, 0.006, 8, 32).rotateX(Math.PI / 2).translate(CXX + x, y, 0.02), COL.bronze))
      ])
    ];
    f.solid(join(jars)).name = 'jars';
    // ── 그때만 있던 부분: 잣대 · 구슬 길 · 인형 · 종·북·징 ──
    const kinds: Instrument[] = ['bell', 'drum', 'gong'];
    const rest = (): THREE.BufferGeometry =>
      join([
        paint(box(0.06, 0.95, 0.02, CXX + 0.29, 0.505, -0.2), COL.woodDark),
        paint(rodG([CXX + 0.26, 0.86, -0.17], [0.7, 0.7, -0.17], 0.012, 10), COL.brass),
        // 구슬을 막고 있는 걸쇠
        paint(box(0.008, 0.05, 0.02, CXX + 0.426, 0.846, -0.17), COL.red),
        ...[0, 1, 2].map((i) => paint(ball(0.018, CXX + 0.3 + i * 0.05, 0.878 - i * 0.012, -0.17, 14), COL.gold)),
        paint(box(0.62, 0.3, 0.42, 0.62, 0.18, -0.02), COL.wood),
        ...[0, 1, 2].flatMap((i) => {
          const x = 0.4 + i * 0.19;
          return [
            dollG(0.27, [COL.teal, COL.blue, COL.rose][i]!, COL.black).translate(x, 0.33, 0.06),
            hangerG(kinds[i]!, 0.09).scale(0.8, 0.8, 0.8).translate(x + 0.055 + HIT[0] * 0.8, 0.402, 0.11),
            instrumentG(kinds[i]!).scale(0.8, 0.8, 0.8).translate(x + 0.055 + HIT[0] * 0.8, 0.402, 0.11),
            strikerG(-0.1, 0.14, [COL.teal, COL.blue, COL.rose][i]!).rotateZ(-TILT).scale(0.62, 0.8, 0.8).translate(x + 0.045, 0.495, 0)
          ];
        })
      ]);
    const gm = new THREE.MeshStandardMaterial({ color: f.c.bright ? 0x8fa6b4 : 0x7f98a8, transparent: true, opacity: 0.16, depthWrite: false, roughness: 0.9 });
    const g = rest();
    this.solid = f.solid(g);
    this.ghost = new THREE.Mesh(g, gm);
    this.ghost.visible = false;
    const rg = join(TX.map((x) => paint(box(0.018, 0.4, 0.018, CXX + x, 0.2, 0.02), COL.cream)).concat(TX.map((x) => paint(cylZ(0.007, 0.16, CXX + x, 0.4, -0.02, 10), COL.brass))));
    this.rod = f.solid(rg);
    this.rodGhost = new THREE.Mesh(rg, gm);
    this.rodGhost.visible = false;
    f.g.add(this.ghost, this.rodGhost);
    const L = X.labels;
    f.label(L.jar, CXX - 0.42, 1.02, -0.05);
    f.label(L.treasure, CXX + 0.02, 0.07, 0.3);
    photoStand(f.c, f.slot, f.top, { lx: 1.08, lz: -0.2, y: 0.62, width: 0.44 });
    photoStand(f.c, f.slot, f.top, { lx: -1.2, lz: 0.06, y: 0.6, width: 0.34, index: 1 });
    DEV.report[NOW.id] = () => ({ 보기: this.view, 잣대: this.rod.position.y, low: 0.03 + Math.min(0, this.rod.position.y - 0.2), 놓은칸: [...this.placed] });
    this.mount({ dist: 2.65, h: 0.9, look: 0.46, notes: [NOTE_JAGYEONG] });
  }
  protected build(p: ExpPanel): void {
    this.kv = picks(p.body, 'view', X.views, 0, (i) => {
      this.hand();
      this.see(i);
      this.res?.set('info', i ? X.now : X.then);
    });
    this.kp = picks(p.body, 'part', X.parts, -1, (i) => {
      this.hand();
      if (this.placed[i]! >= 0) {
        this.show();
        return;
      }
      this.pick = i;
      this.show();
    });
    const row = el('div', 'at-bins');
    this.bins = X.bins.map((t, k) => btn(t, `bin${k}`, () => {
      this.hand();
      this.put(k);
    }, ''));
    row.append(...this.bins);
    p.body.appendChild(row);
    this.yearBox = el('div');
    this.yearBox.appendChild(el('p', 'at-sec', X.yearAsk));
    this.ky = picks(this.yearBox, 'year', X.years, -1, (i) => {
      this.hand();
      this.answer(i);
    });
    p.body.appendChild(this.yearBox);
  }
  protected closed(): void {
    this.kv = this.kp = this.ky = null;
    this.bins = [];
    this.yearBox = null;
  }
  private see(i: number): void {
    this.view = i;
    this.kv?.set(i);
    this.solid.visible = this.rod.visible = i === 0;
    this.ghost.visible = this.rodGhost.visible = i === 1;
  }
  private show(): void {
    this.kp?.buttons.forEach((b, i) => {
      b.classList.toggle('sel', i === this.pick);
      b.classList.toggle('done', this.placed[i]! >= 0);
      b.setAttribute('aria-pressed', String(i === this.pick));
    });
    this.bins.forEach((b, k) => {
      const list = X.parts.filter((_, i) => this.placed[i] === k);
      b.textContent = `${X.bins[k]}${list.length ? ` — ${list.join(', ')}` : ''}`;
      b.classList.toggle('good', list.length > 0);
      b.classList.remove('bad');
    });
    if (this.yearBox) this.yearBox.style.display = this.year ? '' : 'none';
  }
  private put(k: number): void {
    const i = this.pick;
    if (i < 0) return this.res?.set('info', X.pickFirst);
    const right = i === 0 ? 0 : 1;
    if (k !== right) {
      this.bins[k]?.classList.add('bad');
      return this.res?.set('bad', i === 0 ? X.keep : fill(X.lost, { 이름: X.parts[i]! }));
    }
    this.placed[i] = k;
    this.pick = -1;
    this.see(1);
    const all = this.placed.every((v) => v >= 0);
    if (all && !this.easy) this.year = true;
    this.show();
    if (all && this.easy) this.res?.set('ok', X.ok);
    else this.res?.set('info', fill(X.right, { 이름: X.parts[i]!, 곳: X.bins[k]! }) + (this.year ? ` ${X.yearAsk}` : ''));
  }
  private answer(i: number): void {
    this.ky?.set(i);
    this.res?.set(i ? 'ok' : 'bad', i ? X.ok : X.yearBad);
  }
  protected reset(): void {
    this.pick = -1;
    this.placed = [-1, -1, -1, -1, -1];
    this.year = false;
    this.ky?.set(-1);
    this.see(0);
    this.show();
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [[0.4, () => (this.see(1), this.res?.set('info', X.now))]];
    X.parts.forEach((_, i) => {
      s.push([2.4 + i * 1.8, () => ((this.pick = i), this.show())], [3.3 + i * 1.8, () => this.put(i === 0 ? 0 : 1)]);
    });
    if (!this.easy) s.push([12.6, () => this.answer(1)]);
    return s;
  }
  tick(dt: number): void {
    this.t += dt;
    // 진열 중에는 그때와 지금을 번갈아 보인다. 그때에는 물이 차며 잣대가 천천히 오르내린다
    if (!this.open) {
      const v = this.t % 14 < 8 ? 0 : 1;
      if (v !== this.view) this.see(v);
    }
    const y = 0.2 + 0.1 * (1 - Math.cos(this.t * 0.6));
    this.rod.position.y = y;
    this.rodGhost.position.y = 0.2;
  }
}

export const buildNow = (f: Frame): Lab => new NowLab(f);
