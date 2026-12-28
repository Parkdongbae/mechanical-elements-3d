// chip-transistor-who 트랜지스터가 태어났어요 — 다섯 장의 카드를 일어난 차례대로 놓는다. 놓을 때마다 모형이 바뀐다:
// 점접촉 트랜지스터가 신호를 키움 → 시연 등 → 세 겹 구조의 구상 그림 → 알림 등 → 실제 세 겹 조각.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Board, type Part, photoStand } from '../common';
import { TWHO, X_TWHO as X } from '../data';
import { Apart, DEV, Lab, Lamp, Order, addRow, apartFlip, type Flip, type Frame } from '../kit';
import { COL, box, cylY, paint } from '../mech';
import { Boxes } from '../props';

const N = 20;

class WhoLab extends Lab {
  private n = 0;
  private bad = -1;
  private time = 0;
  private lamps: Lamp[] = [];
  private waves: Boxes;
  private plan: Board;
  private three: THREE.Mesh;
  private apart = new Apart();
  private ui: { o: Order; apart: Flip } | null = null;

  constructor(f: Frame) {
    super(f, TWHO);
    const { c } = f;
    f.still([
      // 점접촉 트랜지스터 받침: 놋쇠 판
      paint(box(0.62, 0.05, 0.4, -0.2, 0.025, 0.05), COL.brass),
      paint(box(0.06, 0.62, 0.06, -0.46, 0.34, -0.1), COL.dark),
      paint(box(0.34, 0.05, 0.06, -0.32, 0.63, -0.1), COL.dark),
      // 세 겹 조각 자리
      paint(cylY(0.2, 0.06, 0.66, 0.03, 0.05, 36), COL.dark),
      // 차례 등 다섯
      paint(box(1.3, 0.05, 0.09, 0.2, 0.025, 0.55), COL.black)
    ]);
    // 게르마늄 판 · 쐐기 · 금 접점 둘
    this.apart.add(f.solid([paint(box(0.34, 0.09, 0.26, 0, 0.045, 0), COL.ge)], -0.2, 0.05, 0.05), 0, 0, 0.0);
    const tri = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.17, 0.3), new THREE.Vector2(-0.17, 0.3)]);
    const wedge = new THREE.ExtrudeGeometry(tri, { depth: 0.14, bevelEnabled: false }).translate(0, 0, -0.07);
    this.apart.add(f.solid([paint(wedge, 0xe9f0f4), paint(cylY(0.018, 0.16, 0, 0.38, 0, 12), COL.steel)], -0.2, 0.145, 0.05), 0, 0.26, 0);
    const a = Math.atan2(0.3, 0.17);
    for (const s of [-1, 1]) {
      // 쐐기 옆면을 따라 내려온 얇은 금박: 끝이 게르마늄에 닿고, 두 끝 사이는 아주 좁다
      const foil = box(0.35, 0.008, 0.1, 0.175, 0, 0).rotateZ(a).translate(0.008, 0, 0);
      if (s < 0) foil.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));
      if (s < 0) {
        const ix = foil.index!;
        for (let i = 0; i < ix.count; i += 3) {
          const t = ix.getX(i);
          ix.setX(i, ix.getX(i + 2));
          ix.setX(i + 2, t);
        }
        foil.computeVertexNormals();
      }
      this.apart.add(f.solid([paint(foil, COL.gold)], -0.2, 0.142, 0.05), s * 0.22, 0.1, 0);
    }
    this.three = f.solid([paint(box(0.12, 0.2, 0.2, -0.09, 0.1, 0), COL.n), paint(box(0.05, 0.2, 0.2, 0, 0.1, 0), COL.p), paint(box(0.12, 0.2, 0.2, 0.09, 0.1, 0), COL.n), ...[-0.1, 0, 0.1].map((x) => paint(cylY(0.008, 0.16, x, 0.27, 0, 8), COL.steel))], 0.66, 0.06, 0.05);
    this.plan = new Board(420, 300, 0.56, 0.4, (g, w, h) => {
      g.fillStyle = '#f4efe0';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#3a5a9a';
      g.lineWidth = 5;
      g.setLineDash([14, 9]);
      for (const [x, ww] of [[80, 110], [190, 40], [230, 110]] as const) g.strokeRect(x, 110, ww, 110);
      g.setLineDash([]);
      for (const x of [135, 210, 285]) {
        g.beginPath();
        g.moveTo(x, 110);
        g.lineTo(x, 50);
        g.stroke();
      }
      g.strokeStyle = '#c9bfa4';
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
    });
    this.plan.mesh.position.set(0.66, 0.68, -0.25);
    f.g.add(this.plan.mesh);
    f.still([...[0.45, 0.87].map((x) => paint(cylY(0.01, 0.5, x, 0.25, -0.262, 8), COL.dark)), paint(box(0.58, 0.42, 0.01, 0.66, 0.68, -0.262), COL.woodDark)]);
    for (let i = 0; i < 5; i++) this.lamps.push(new Lamp(f.g, 0.03, -0.3 + i * 0.25, 0.07, 0.55, 0xffc24a));
    this.waves = new Boxes(f.g, N * 2, COL.gold, { basic: true });
    photoStand(c, f.slot, f.top, { lx: -1.12, lz: -0.35, y: 0.66, width: 0.72 });
    const L = X.labels;
    f.label(L.wedge, 0.12, 0.42, 0.2);
    f.label(L.gold, -0.62, 0.32, 0.2);
    f.label(L.ge, -0.2, 0.02, 0.32);
    // 아직 놓지 않은 것의 이름표가 먼저 보이지 않게, 그림과 조각의 자식으로 단다
    f.tags(this.plan.mesh, [[L.plan, 0, 0.26, 0.01]]);
    f.tags(this.three, [[L.three, 0.06, -0.005, 0.27]]);
    f.label(L.small, -1.18, 0.02, 0.45);
    f.label(L.big, 1.24, 0.02, 0.45);
    DEV.report[TWHO.id] = () => ({ n: this.n, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const o = new Order(p.body, 'ord', X.cards, X.mix, (i) => this.act(() => this.pick(i)));
    const apart = apartFlip(() => this.side(() => (this.apart.on = !this.apart.on)));
    addRow(p.body, apart.b);
    this.ui = { o, apart };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.n = 0;
    this.bad = -1;
    this.apart.on = false;
    this.sync();
  }
  protected sync(): void {
    this.ui?.o.set(this.n, this.bad, this.easy && !this.showing, this.easy);
    this.ui?.apart.set(this.apart.on);
  }
  private pick(i: number): void {
    this.bad = -1;
    if (i < this.n) this.res?.set('info', X.already);
    else if (i > this.n) {
      this.bad = i;
      this.res?.set('bad', X.wrong[this.n]!);
    } else {
      this.n++;
      if (this.n === 5) this.finish(`${X.tell[i]!} ${X.ok}`);
      else this.res?.set('info', X.tell[i]!);
    }
    this.sync();
  }
  protected demoSteps(): [number, () => void][] {
    return [0, 1, 2, 3, 4].map((i) => [0.7 + i * 2.6, () => this.pick(i)]);
  }
  tick(dt: number, _t: number): void {
    this.time += dt;
    this.apart.tick(dt);
    const n = this.open ? this.n : 5;
    this.lamps.forEach((l, i) => l.set(i < n ? 1 : 0));
    this.plan.mesh.visible = n >= 3;
    this.three.visible = n >= 5;
    const on = n >= 1 && !this.apart.on;
    for (let i = 0; i < N; i++) {
      const s = Math.sin(i * 0.9 - this.time * 5);
      this.waves.put(i, -1.42 + (i * 0.46) / (N - 1), 0, 0.3, 0.014, on ? 0.055 + 0.018 * s : 0.01, 0.03, 0xffc24a);
      this.waves.put(N + i, 1.0 + (i * 0.46) / (N - 1), 0, 0.3, 0.014, on ? 0.22 + 0.16 * s : 0.01, 0.03, 0x4aa8ff);
    }
    this.waves.show(N * 2);
  }
}

export function buildWho(f: Frame): Part {
  const l = new WhoLab(f);
  l.mount({ dist: 2.7, h: 0.95, look: 0.42, notes: X.notes, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
