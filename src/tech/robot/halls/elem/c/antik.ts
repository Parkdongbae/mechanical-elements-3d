// elem-antikythera 「바다에서 건진 톱니바퀴」 — 남은 조각을 바탕으로 줄여 그린 모형(실제 톱니 수 아님). 가운데 손잡이 톱니바퀴(이 16)가
// 왼쪽 큰 톱니바퀴(이 48)와 오른쪽 작은 톱니바퀴(이 24)를 함께 돌린다. 손잡이 3바퀴 → 큰 바늘 1바퀴 · 작은 바늘 2바퀴, 둘 다 손잡이와 반대로 돈다.
// 눈금판은 고리 꼴이라 뒤의 톱니바퀴가 보인다. 떼어 보기: 바늘 → 눈금판 → 톱니바퀴 → 상자.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, ease, el, photoStand } from '../common';
import { ANTIK, UI, X_ANTIK as X, fill } from '../data';
import { type Frame, Lab, addRow, picks, DEV, n1 } from '../kit';
import { COL, box, cylZ, gearG, join, meshAngle, meshErr, paint, ringG, TAU, type V2 } from '../mech';

const MOD = 0.012;
const NS = [16, 48, 24] as const;
const R = NS.map((n) => (n * MOD) / 2) as [number, number, number];
const C0: V2 = [0.1, 0.42];
const C1: V2 = [C0[0] - R[0] - R[1], C0[1]];
const C2: V2 = [C0[0] + R[0] + R[2], C0[1]];
const Z_G = 0.02;
const Z_D = 0.085;
const Z_H = 0.105;

class AntikLab extends Lab {
  /** 손잡이가 돈 바퀴(시계 방향이 +) */
  private turn = 0;
  private goalT = 0;
  private pick = 1;
  private running = false;
  private taken = 0;
  private off = [0, 0, 0, 0];
  private gears: THREE.Mesh[] = [];
  private hands: THREE.Mesh[] = [];
  private dial: THREE.Mesh;
  private box: THREE.Mesh;
  private crank: THREE.Mesh;
  private marks: THREE.Mesh[] = [];
  private seg: ReturnType<typeof picks> | null = null;
  private line: HTMLElement | null = null;

  constructor(f: Frame) {
    super(f, ANTIK, X);
    const M = f.c.M;
    // 상자: 뒤판 + 테두리(앞은 열려 있음)
    const x0 = C1[0] - R[1] - 0.05;
    const x1 = C2[0] + R[2] + 0.05;
    const w = x1 - x0;
    const cx = (x0 + x1) / 2;
    const h = 0.72;
    const wood: THREE.BufferGeometry[] = [paint(box(w, h, 0.02, cx, C0[1], -0.06), 0x5e4028)];
    for (const s of [-1, 1]) wood.push(paint(box(w + 0.03, 0.02, 0.13, cx, C0[1] + (s * (h + 0.018)) / 2, -0.005), 0x8a5a30), paint(box(0.02, h, 0.13, cx + (s * (w + 0.018)) / 2, C0[1], -0.005), 0x8a5a30));
    // 축 구멍 자리(뒤판의 청동 받이)
    for (const c of [C0, C1, C2]) wood.push(paint(ringG(0.014, 0.03, 0.012, -0.044, 24).translate(c[0], c[1], 0), COL.bronze));
    this.box = f.solid(join(wood));
    f.S(box(w * 0.7, 0.045, 0.3, cx, 0.0225, 0), M.woodDark);
    // 톱니바퀴 셋(축 포함 — 뒤판 받이에서 눈금판 앞까지)
    [C0, C1, C2].forEach((c, i) => {
      const g = [gearG(NS[i]!, MOD, 0.02, { color: i ? COL.bronze : COL.brass, mark: COL.red, windows: i === 1 ? 4 : 0, hub: 0.022, hubOut: 0.006 })];
      g.push(paint(cylZ(0.0125, 0.155, 0, 0, 0.012, 16), COL.dark));
      this.gears.push(f.solid(join(g), c[0], c[1], Z_G));
    });
    // 눈금판: 고리 둘 + 세움 기둥 + 두 고리를 잇는 띠
    const d: THREE.BufferGeometry[] = [];
    ([[C1, 0.2, 0.262], [C2, 0.088, 0.132]] as [V2, number, number][]).forEach(([c, a, b], k) => {
      d.push(paint(ringG(a, b, 0.006, Z_D, 64).translate(c[0], c[1], 0), COL.brass));
      const n = k ? 12 : 24;
      for (let i = 0; i < n; i++) d.push(paint(box(0.004, i % 3 ? (b - a) * 0.35 : (b - a) * 0.65, 0.002, 0, b - (b - a) * 0.36, Z_D + 0.0045).rotateZ((i / n) * TAU).translate(c[0], c[1], 0), COL.black));
      for (const s of [0.25, 0.75, 1.25, 1.75]) d.push(paint(cylZ(0.006, 0.132, c[0] + (k ? b + 0.03 : b + 0.062) * Math.cos(s * Math.PI), c[1] + (k ? b + 0.03 : b + 0.062) * Math.sin(s * Math.PI), Z_D - 0.069, 10), COL.bronze), paint(box(k ? 0.05 : 0.09, 0.014, 0.005, b + (k ? 0.015 : 0.03), 0, Z_D).rotateZ(s * Math.PI).translate(c[0], c[1], 0), COL.bronze));
    });
    this.dial = f.solid(join(d));
    // 바늘 둘
    [C1, C2].forEach((c, i) => {
      const L = i ? 0.11 : 0.225;
      this.hands.push(f.solid(join([paint(box(0.012, L, 0.005, 0, L / 2, 0), i ? COL.blue : COL.red), paint(new THREE.ConeGeometry(0.014, 0.03, 4).translate(0, L + 0.012, 0), i ? COL.blue : COL.red), paint(cylZ(0.02, 0.012, 0, 0, 0, 18), COL.dark)]), c[0], c[1], Z_H));
      this.marks.push(f.solid(paint(new THREE.ConeGeometry(0.02, 0.035, 3).rotateZ(Math.PI).translate(0, (i ? 0.132 : 0.262) + 0.022, 0), COL.green), c[0], c[1], Z_D + 0.004));
    });
    // 손잡이(가운데 축 앞)
    this.crank = f.solid(join([paint(cylZ(0.012, 0.1, 0, 0, 0.13, 14), COL.dark), paint(box(0.02, 0.1, 0.012, 0, 0.04, 0.18), COL.dark), paint(cylZ(0.013, 0.06, 0, 0.08, 0.215, 16), COL.wood)]), C0[0], C0[1]);
    const L = X.labels;
    f.label(L.gear, C1[0] - 0.02, C1[1] + 0.44, 0.02);
    f.label(L.hand, C1[0] - 0.36, C1[1] + 0.2, 0.12);
    f.label(L.dial, C2[0] + 0.1, C2[1] + 0.24, 0.1);
    f.label(L.handle, C0[0], C0[1] - 0.17, 0.2);
    f.label(L.box, C2[0] + 0.12, 0.1, 0.12);
    photoStand(f.c, f.slot, f.top, { lx: 0.86, lz: -0.3, y: 0.62, width: 0.5 });
    photoStand(f.c, f.slot, f.top, { lx: -0.98, lz: -0.45, y: 0.74, width: 0.38, index: 1 });
    DEV.report[ANTIK.id] = () => {
      const a = this.gears.map((g) => g.rotation.z);
      return { turn: this.turn, angles: a, errBig: meshErr(C0, NS[0], a[0]!, C1, NS[1], a[1]!), errSmall: meshErr(C0, NS[0], a[0]!, C2, NS[2], a[2]!), result: this.res?.kind() };
    };
    this.pose();
    this.mount({ dist: 1.95, h: 0.5, look: 0.44, notes: ['exp', 'simple', X.note] });
  }
  /** 정답 바퀴 수 */
  private get answer(): number {
    return this.easy ? 3 : 2;
  }
  protected build(p: ExpPanel): void {
    p.body.appendChild(el('p', 'em-sec', X.turns));
    this.seg = picks(p.body, 'turns', ['1', '2', '3', '4', '5', '6'], this.pick - 1, (i) => {
      this.hand();
      this.pick = i + 1;
    });
    addRow(
      p.body,
      btn(X.turn, 'turn', () => {
        this.hand();
        this.go();
      }, 'mk-btn mk-btn-primary')
    );
    this.line = el('p', 'em-count');
    p.body.appendChild(this.line);
    p.text(X.opposite, 'mk-exp-note');
    p.body.appendChild(el('p', 'em-sec', X.takeHead));
    addRow(
      p.body,
      btn(UI.explode, 'take', () => {
        this.hand();
        if (this.taken < 4) this.res?.set('info', X.taken[this.taken++]!);
      }),
      btn(UI.rebuild, 'back', () => {
        this.hand();
        this.taken = 0;
        this.res?.set('', '');
      })
    );
  }
  protected closed(): void {
    this.seg = null;
    this.line = null;
  }
  private go(): void {
    this.taken = 0;
    this.turn = 0;
    this.goalT = this.pick;
    this.running = true;
    this.res?.set('', '');
  }
  protected reset(): void {
    this.turn = this.goalT = 0;
    this.pick = 1;
    this.seg?.set(0);
    this.running = false;
    this.taken = 0;
    if (this.line) this.line.textContent = '';
  }
  protected demoSteps(): [number, () => void][] {
    const set = (n: number) => (): void => {
      this.pick = n;
      this.seg?.set(n - 1);
      this.go();
    };
    return [
      [0.4, set(1)],
      [4.4, set(this.answer)]
    ];
  }
  private pose(): void {
    // 시계 방향 = 음의 각도
    const a = -this.turn * TAU;
    const [g0, g1, g2] = this.gears as [THREE.Mesh, THREE.Mesh, THREE.Mesh];
    g0.rotation.z = a;
    g1.rotation.z = meshAngle(C0, NS[0], a, C1, NS[1]);
    g2.rotation.z = meshAngle(C0, NS[0], a, C2, NS[2]);
    this.crank.rotation.z = a;
    // 바늘은 톱니바퀴 축에 붙어 있다(처음 자리 = 위)
    this.hands[0]!.rotation.z = g1.rotation.z - meshAngle(C0, NS[0], 0, C1, NS[1]);
    this.hands[1]!.rotation.z = g2.rotation.z - meshAngle(C0, NS[0], 0, C2, NS[2]);
    const t = this.answer;
    this.marks[0]!.rotation.z = (t * TAU * NS[0]) / NS[1];
    this.marks[1]!.rotation.z = (t * TAU * NS[0]) / NS[2];
    const o = this.off;
    this.hands.forEach((h) => (h.position.z = Z_H + o[0]! * 0.62));
    this.dial.position.z = o[1]! * 0.44;
    this.marks.forEach((m) => (m.position.z = Z_D + 0.004 + o[1]! * 0.44));
    this.gears.forEach((g) => (g.position.z = Z_G + o[2]! * 0.24));
    this.crank.position.z = o[2]! * 0.24;
    this.box.position.z = -o[3]! * 0.16;
  }
  tick(dt: number): void {
    if (!this.open) this.turn += dt * 0.12;
    else if (this.running) {
      this.turn = Math.min(this.goalT, this.turn + dt * 0.7);
      if (this.line) this.line.textContent = fill(X.read, { 손: n1(this.turn), 큰: n1((this.turn * NS[0]) / NS[1]), 작: n1((this.turn * NS[0]) / NS[2]) });
      if (this.turn >= this.goalT) {
        this.running = false;
        const n = this.goalT;
        // 손잡이 세 바퀴마다 두 바늘이 같은 자리로 돌아오므로 세 바퀴 더 돌린 것도 맞다
        if (n >= this.answer && (n - this.answer) % 3 === 0) this.res?.set('ok', X.success);
        else this.res?.set('bad', n < this.answer ? X.less : X.over);
      }
    }
    for (let i = 0; i < 4; i++) this.off[i] = ease(this.off[i]!, this.taken > i ? 1 : 0, dt, 5);
    this.pose();
  }
}

export const buildAntik = (f: Frame): Lab => new AntikLab(f);
