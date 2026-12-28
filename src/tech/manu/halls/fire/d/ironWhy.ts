// fire-iron-why 쇠는 왜 필요했을까 — 돌 도구 · 청동 도구 · 쇠 도구가 세 줄로 놓여 있고, 누른 재료의 도구가 앞으로 나온다.
// 도구는 모두 나무 자루를 단 일 도구(도끼·낫·괭이·끌). 쇠 도구 곁에 원료인 철광석과 숯을 둔다. 자루는 받침 나무에 걸쳐 놓여 뜨지 않는다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, ease, photoStand } from '../common';
import { IRONWHY, X_IRONWHY as X } from '../data';
import { DEV, Lab, picks, type Frame, type Picks } from '../kit';
import { COL, box, join, lumps, paint, plate, rock, rodG, type V2 } from '../shape';

/** 자루(누운 막대) 끝에 달린 도구들 — 자루 길이 방향 = z(손잡이 = +z), 바닥 y = 0. 모두 두 받침 나무 위(높이 0.035)에 놓인다 */
const Y = 0.05;
const grip = (x: number): THREE.BufferGeometry => paint(rodG([x, Y, -0.16], [x, Y, 0.24], 0.015, 12), COL.wood);
const tie = (x: number, z: number): THREE.BufferGeometry[] => [0, 1, 2].map((i) => paint(new THREE.TorusGeometry(0.019, 0.004, 6, 14).translate(x, Y, z + (i - 1) * 0.011), COL.rope));

/** 도끼: 머리가 자루를 가로지른다(날 = −x) */
function axe(x: number, color: number, edge: number, rough: boolean): THREE.BufferGeometry[] {
  const head: V2[] = [[-0.12, -0.05], [-0.13, 0], [-0.12, 0.05], [0.03, 0.028], [0.05, 0], [0.03, -0.028]];
  const blade: V2[] = [[-0.12, -0.05], [-0.13, 0], [-0.12, 0.05], [-0.098, 0.046], [-0.098, -0.046]];
  const flat = (p: V2[], t: number): THREE.BufferGeometry => plate(p, t).rotateX(-Math.PI / 2).translate(x, Y + 0.022, -0.13);
  const out = [grip(x), ...tie(x, -0.1), ...tie(x, -0.16), paint(flat(head, rough ? 0.034 : 0.024), color), paint(flat(blade, rough ? 0.036 : 0.026), edge)];
  return out;
}
/** 낫: 자루 끝에서 옆으로 굽은 날 */
function sickle(x: number, color: number, curve: number, t: number): THREE.BufferGeometry[] {
  const pts: V2[] = [];
  const N = 12;
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    pts.push([-0.2 * s, 0.03 + curve * Math.sin(s * Math.PI * 0.8) * 0.06]);
  }
  for (let i = N; i >= 0; i--) {
    const s = i / N;
    pts.push([-0.2 * s, 0.03 + curve * Math.sin(s * Math.PI * 0.8) * 0.06 - 0.042 * (1 - s * 0.75)]);
  }
  return [grip(x), ...tie(x, -0.15), paint(plate(pts, t).rotateX(-Math.PI / 2).translate(x, Y + 0.018, -0.14), color)];
}
/** 괭이: 넓은 날이 자루 끝에서 아래로 꺾인다(누운 자세라 날이 옆으로 눕는다) */
function hoe(x: number, color: number): THREE.BufferGeometry[] {
  const p: V2[] = [[-0.03, 0.03], [0.03, 0.03], [0.036, -0.03], [0.07, -0.12], [-0.07, -0.12], [-0.036, -0.03]];
  return [grip(x), paint(box(0.062, 0.046, 0.055, x, Y, -0.16), color), paint(plate(p, 0.014).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(x, Y + 0.002, -0.21), color)];
}
/** 끌: 곧은 날 */
function chisel(x: number, color: number): THREE.BufferGeometry[] {
  return [paint(rodG([x, Y, 0.05], [x, Y, 0.2], 0.018, 12), COL.wood), paint(box(0.03, 0.012, 0.2, x, Y, -0.05), color)];
}
const rest = (w: number): THREE.BufferGeometry[] => [paint(box(w, 0.035, 0.035, 0, 0.0175, -0.08), COL.woodDark), paint(box(w, 0.035, 0.035, 0, 0.0175, 0.16), COL.woodDark)];

const XS = [-0.92, 0, 0.92];

class WhyIron extends Lab {
  private pick = 3;
  private p: Picks | null = null;
  private k = [0, 0, 0];
  private g: THREE.Mesh[];
  constructor(f: Frame) {
    super(f, IRONWHY, X);
    const sets = [
      [...rest(0.5), ...axe(-0.1, COL.stone, 0xb8bdbf, true), ...sickle(0.17, COL.stoneDark, 0.4, 0.012)],
      [...rest(0.5), ...axe(-0.1, COL.bronze, 0xdcbc6a, false), ...chisel(0.14, COL.bronze)],
      [...rest(0.6), ...hoe(-0.18, COL.iron), ...sickle(0.1, COL.iron, 1.1, 0.008), ...axe(0.28, COL.iron, 0xb9c0c4, false)]
    ];
    this.g = sets.map((s, i) => f.solid(join(s), XS[i]!, 0, -0.16));
    f.still(join([
      ...lumps(9, 0.26, 0.16, 0.042, COL.ore, 21, 0.03).map((g) => g.translate(0.72, 0, 0.44)),
      ...lumps(12, 0.24, 0.15, 0.032, COL.charcoal, 35, 0.03).map((g) => g.translate(1.12, 0, 0.44)),
      paint(rock(0.05, 0.035, 0.045, 77, 0.12, 1).translate(0.56, 0.028, 0.47), COL.oreRaw)
    ]));
    const L = X.labels;
    [L.stone, L.bronze, L.iron].forEach((t, i) => f.tag(this.g[i]!, t, 0, 0.032, 0.31));
    f.label(L.ore, 0.72, 0.03, 0.56);
    f.label(L.coal, 1.12, 0.03, 0.56);
    photoStand(f.c, f.slot, f.top, { lx: 0, lz: -0.52, y: 0.62, width: 0.62 });
    DEV.report[IRONWHY.id] = () => ({ pick: this.pick, 앞으로: this.k.map((v) => +v.toFixed(2)) });
  }
  protected build(p: ExpPanel): void {
    this.p = picks(p.body, 'see', X.picks, 3, (i) => this.act(() => this.go(i)));
    this.p.buttons.forEach((b) => (b.style.flex = '1 1 45%'));
  }
  private go(i: number): void {
    this.pick = i;
    this.p?.set(i);
    this.res?.set('info', X.say[i]!);
  }
  protected reset(): void {
    this.pick = 3;
    this.p?.set(3);
  }
  protected closed(): void {
    this.p = null;
  }
  protected demoSteps(): [number, () => void][] {
    return [0, 1, 2, 3].map((i) => [0.4 + i * 4, () => this.go(i)]);
  }
  tick(dt: number): void {
    this.k = this.k.map((v, i) => ease(v, this.pick === i ? 1 : this.pick === 3 ? 0.35 : 0, dt, 5));
    this.g.forEach((m, i) => {
      const k = this.k[i]!;
      // 쇠 도구 앞에는 원료 더미가 있어 조금만 나온다
      m.position.z = -0.2 + k * (i === 2 ? 0.1 : 0.32);
      m.scale.setScalar(0.92 + 0.16 * k);
    });
  }
}

export function buildIronWhy(f: Frame): Part {
  const l = new WhyIron(f);
  l.mount({ dist: 2.45, h: 1.35, look: 0.14, notes: ['simple', 'size'], bubbleY: 2.0 });
  return { update: (dt, t) => l.update(dt, t) };
}
