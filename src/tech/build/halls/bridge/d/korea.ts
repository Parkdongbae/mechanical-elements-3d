// bridge-korea 우리나라의 다리·터널·댐 — 작은 모형 다섯과 짝 맞추기. 맞힌 것의 등이 켜진다(초록).
// 한강철교는 값 표에 꼴 이름이 없으므로 화면 글로 꼴을 붙이지 않는다(모형은 옛 사진처럼 여러 교각에 놓은 뼈대).

import * as THREE from 'three';
import { photoStand, type Part } from '../common';
import { KOREA, KOREA_CARDS } from '../data';
import { STAYED, SUSP } from '../force';
import { DEV, Lab, Sorter, cards, type Frame } from '../kit';
import { X_KOREA as X } from '../labs';
import { C_IDLE, COL, Rods, box, join, paint, rodG, slab, type V2 } from '../mech';
import { Span } from '../spans';

/** 모형 자리(왼쪽부터): 한강철교 · 남해대교 · 서해대교 · 인제양양터널 · 소양강댐 */
const AT = [-1.42, -0.7, 0.08, 0.82, 1.46];
/** 모형 자리의 카드 번호 */
const CARD = [2, 3, 0, 4, 1];
const ON = new THREE.Color(0x46d070);
const QUIET = { line: false, hanger: false, tower: false };

class KoreaLab extends Lab {
  private put = X.cards.map(() => false);
  private sel = -1;
  private lamps: Rods;
  private sorter: Sorter | null = null;

  constructor(f: Frame) {
    super(f, KOREA, X);
    const g: THREE.BufferGeometry[] = [paint(box(2.3, 0.02, 1.2, -0.62, 0.01, 0), COL.water), paint(box(1.28, 0.02, 1.2, 1.15, 0.01, 0), COL.grass)];
    // 한강철교: 교각 넷에 놓은 뼈대
    const y = 0.22;
    for (const x of [-0.3, -0.1, 0.1, 0.3]) g.push(paint(box(0.035, y, 0.14, AT[0]! + x, y / 2, 0.1), COL.stone));
    for (let i = 0; i < 6; i++) {
      const x = AT[0]! - 0.3 + i * 0.1;
      for (const z of [0.04, 0.16]) g.push(paint(rodG([x, y, z], [x + 0.05, y + 0.1, z], 0.005, 6), COL.iron), paint(rodG([x + 0.05, y + 0.1, z], [x + 0.1, y, z], 0.005, 6), COL.iron));
    }
    for (const z of [0.04, 0.16]) g.push(paint(box(0.62, 0.01, 0.01, AT[0]!, y, z), COL.iron), paint(box(0.5, 0.01, 0.01, AT[0]!, y + 0.1, z), COL.iron));
    g.push(paint(box(0.64, 0.012, 0.12, AT[0]!, y + 0.004, 0.1), COL.dark));
    // 터널: 산과 두 입구
    const hill: V2[] = [];
    for (let i = 0; i <= 14; i++) hill.push([-0.34 + (i / 14) * 0.68, 0.02 + 0.46 * Math.sin((i / 14) * Math.PI)]);
    const mouth = (cx: number): V2[] => Array.from({ length: 13 }, (_, i) => [cx - Math.cos((i / 12) * Math.PI) * 0.075, 0.06 + Math.sin((i / 12) * Math.PI) * 0.08] as V2);
    g.push(paint(slab(hill, 0.5, 0, [mouth(-0.1), mouth(0.1)]).translate(AT[3]!, 0, 0), COL.green), paint(box(0.5, 0.18, 0.02, AT[3]!, 0.11, -0.2), COL.black));
    for (const x of [-0.1, 0.1]) g.push(paint(box(0.14, 0.008, 0.82, AT[3]! + x, 0.025, 0.16), COL.dark));
    // 댐: 두 산 사이의 넓은 둑과 뒤에 고인 물
    const dam = slab([[-0.24, 0], [0.24, 0], [0.03, 0.26], [-0.03, 0.26]], 0.44).rotateY(-Math.PI / 2);
    g.push(paint(dam.translate(AT[4]!, 0.02, 0.05), COL.stone), paint(box(0.44, 0.2, 0.42, AT[4]!, 0.12, -0.24), COL.water));
    for (const s of [-1, 1]) g.push(paint(slab([[-0.13, 0], [0.13, 0], [s * 0.1, 0.34]], 0.9).translate(AT[4]! + s * 0.27, 0.02, -0.02), COL.green));
    // 남해대교: 케이블 두 끝을 묶는 앵커리지
    for (const s of [-1, 1]) g.push(paint(box(0.08, 0.19, 0.16, AT[1]! + s * 0.33, 0.115, 0.1), COL.concrete));
    f.still(join(g));
    // 움직이지 않는 두 다리: 한 번만 그려 둔다
    [SUSP, STAYED].forEach((shape, i) =>
      new Span(f.c.M, f.g, [AT[i + 1]!, 0.3, 0.1], 0.6).draw({ shape, L: i ? 0.42 : 0.4, y: 0.24, ground: 0.02, ox: AT[i + 1]!, oz: 0.1, d: 0.11, w: 0, lx: 0, k: 0, side: 0.14, lit: QUIET, pairs: false, beads: false }, 0)
    );
    this.lamps = new Rods(5, f.c.M.rod, [0, 0.05, 0.6], 1.9, 16);
    f.g.add(this.lamps.mesh);
    CARD.forEach((c, i) => f.label(X.cards[c]!.name, AT[i]!, 0.075, 0.615));
    DEV.report[KOREA.id] = () => ({ put: this.put, sel: this.sel, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement): void {
    this.sorter = new Sorter(b, X.cards, X.bins, (i) => this.act(() => ((this.sel = i), this.res?.set('', ''))), (k) => this.act(() => this.drop(k)));
  }
  protected reset(): void {
    this.put = X.cards.map(() => false);
    this.sel = -1;
  }
  protected closed(): void {
    this.sorter = null;
  }
  private drop(k: number): void {
    if (this.sel < 0) return void this.res?.set('info', X.pick);
    const i = this.sel;
    if (X.cards[i]!.bin !== k) return void this.res?.set('bad', X.wrong[i]!);
    this.put[i] = true;
    this.sel = -1;
    if (this.put.every(Boolean)) this.finish(`${X.right[i]!} ${X.ok}`);
    else this.res?.set('info', X.right[i]!);
  }
  protected sync(): void {
    this.sorter?.update(this.easy, this.sel, this.put, !this.showing);
  }
  protected demoSteps(): [number, () => void][] {
    return X.cards.flatMap((q, i): [number, () => void][] => [
      [0.6 + i * 2.6, () => (this.sel = i)],
      [1.4 + i * 2.6, () => this.drop(q.bin)]
    ]);
  }
  tick(): void {
    CARD.forEach((c, i) => {
      const x = AT[i]!;
      this.lamps.set(i, [x, 0.021, 0.5], [x, 0.035, 0.5], 0.03, this.put[c] ? ON : C_IDLE);
    });
  }
  protected extra(b: HTMLElement): void {
    cards(b, KOREA_CARDS);
  }
}

export function buildKorea(f: Frame): Part {
  const lab = new KoreaLab(f);
  photoStand(f.c, f.slot, f.top, { lx: -1.0, lz: -0.56, y: 0.98, width: 0.6 });
  photoStand(f.c, f.slot, f.top, { lx: 1.0, lz: -0.56, y: 0.98, width: 0.6, index: 1 });
  lab.mount({ dist: 3.95, h: 1.05, look: 0.3, notes: ['simple', 'size'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
