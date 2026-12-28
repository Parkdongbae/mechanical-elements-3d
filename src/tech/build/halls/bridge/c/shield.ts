// bridge-tunnel-why 방패로 파 보기 — 보는 사람은 터널 안에서 앞(−z)의 흙을 본다. 36칸(12 × 3) 틀 앞에 널판이 서 있고, 한 칸씩 떼고 → 조금 파고 → 다시 댄다.
// 다 파면 틀이 앞으로 가고, 틀이 있던 자리에 벽돌 벽을 쌓는다. 지나온 자리의 벽은 속이 보이게 낮게 잘라 그렸다.

import * as THREE from 'three';
import { btn, ease, photoStand, type Part } from '../common';
import { TUNNEL_WHY, fill } from '../data';
import { DEV, Lab, addRow, bar, blinkOnly, type Bar, type Frame } from '../kit';
import { X_SHIELD as X } from '../labs';
import { COL, Rods, ball, box, cylY, join, paint, slab, type V2 } from '../mech';

const COLS = 12;
const N = 36;
const CW = 0.125;
const CH = 0.18;
const W = COLS * CW;
const H = 3 * CH;
/** 한 번에 나아가는 길이 */
const GO = 0.14;
const BACK = -0.1;
/** 파는 차례: 가운데 줄 왼쪽에서부터 */
const ORDER = Array.from({ length: N }, (_, i) => [1, 2, 0][Math.floor(i / COLS)]! * COLS + ((i + 3) % COLS));
const C_BOARD = new THREE.Color(COL.wood);
const C_SOIL = new THREE.Color(COL.soilDark);

/** 아치 입구 둘이 뚫린 벽돌 벽의 구멍 */
const arch = (cx: number): V2[] => {
  const p: V2[] = [[cx - 0.29, 0.05]];
  for (let i = 0; i <= 14; i++) p.push([cx - Math.cos((i / 14) * Math.PI) * 0.29, 0.22 + Math.sin((i / 14) * Math.PI) * 0.25]);
  p.push([cx + 0.29, 0.05]);
  return p;
};

class ShieldLab extends Lab {
  private k = 0;
  private sub = 0;
  private run = -1;
  private pushed = false;
  private walled = false;
  private z = 0;
  private wall = 0;
  private cells: Rods;
  private frame: THREE.Mesh;
  private ring: THREE.Mesh;
  private ui: { acts: HTMLButtonElement[]; bar: Bar } | null = null;

  constructor(f: Frame) {
    super(f, TUNNEL_WHY, X);
    const z0 = -0.62;
    const zf = BACK - 0.02 - GO; // 이번에 팔 흙의 앞면
    const side = 0.3;
    const soil = [
      paint(box(W + side * 2, H + 0.16, zf - z0, 0, (H + 0.16) / 2, (z0 + zf) / 2), COL.soil),
      // 틀 위와 옆의 흙(틀 뒤 끝에서 잘라 속을 보인다)
      paint(box(W + side * 2, 0.16, 0.1 - zf, 0, H + 0.085, (0.1 + zf) / 2), COL.soil),
      ...[-1, 1].map((s) => paint(box(side, H + 0.005, 0.1 - zf, s * (W / 2 + side / 2), H / 2, (0.1 + zf) / 2), COL.soil))
    ];
    // 지나온 자리: 벽돌 바닥과 낮게 자른 벽 셋
    const low = [paint(box(W, 0.05, 0.5, 0, 0.025, 0.35), COL.brick), ...[-W / 2 + 0.06, 0, W / 2 - 0.06].map((x) => paint(box(0.12, 0.1, 0.5, x, 0.1, 0.35), COL.brick))];
    for (let i = 0; i < 6; i++) low.push(paint(box(W + 0.004, 0.004, 0.006, 0, 0.051, 0.13 + i * 0.08), COL.stoneDark));
    f.still(join([...soil, ...low]));
    const water = new THREE.Mesh(box(W + side * 2, 0.12, 0.1 - z0, 0, H + 0.225, (0.1 + z0) / 2), f.c.M.water);
    water.renderOrder = 1;
    f.g.add(water);
    // 주철 틀과 칸마다 한 사람
    const fr: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= COLS; i++) fr.push(paint(box(0.016, H, 0.2, Math.max(-W / 2 + 0.008, Math.min(W / 2 - 0.008, -W / 2 + i * CW)), H / 2, 0), COL.iron));
    for (let j = 0; j <= 3; j++) fr.push(paint(box(W, 0.016, 0.2, 0, Math.max(0.008, Math.min(H - 0.008, j * CH)), 0), COL.dark));
    for (let i = 0; i < N; i++) {
      const [x, y] = [-W / 2 + ((i % COLS) + 0.5) * CW, Math.floor(i / COLS) * CH + 0.016];
      fr.push(paint(cylY(0.016, 0.075, x + 0.025, y + 0.037, 0.045, 8), i % 2 ? COL.person : COL.woodDark), paint(ball(0.015, x + 0.025, y + 0.092, 0.045, 8), 0xe3b48c));
    }
    this.frame = f.solid(join(fr));
    this.cells = new Rods(N * 2, f.c.M.bar, [0, 0.3, -0.2], 1, 8, true);
    f.g.add(this.cells.mesh);
    const pts: V2[] = [[-W / 2, 0], [W / 2, 0], [W / 2, H], [-W / 2, H]];
    const rg = [paint(slab(pts, GO, 0, [arch(-0.375), arch(0.375)]), COL.brick)];
    for (let j = 1; j < 9; j++) for (const x of [-W / 2 + 0.03, 0, W / 2 - 0.03]) rg.push(paint(box(0.06, 0.004, 0.004, x, j * 0.06, GO / 2 + 0.001), COL.stoneDark));
    this.ring = f.solid(join(rg), 0, 0, 0.1 - GO / 2);
    const T = X.labels;
    f.label(T.water, -0.72, H + 0.235, 0.115);
    f.label(T.soil, 0.76, H + 0.1, 0.115);
    f.label(T.frame, -0.93, 0.33, 0.115);
    f.label(T.board, 0.74, 0.33, 0.115);
    f.label(T.wall, 0.55, 0.03, 0.615);
    DEV.report[TUNNEL_WHY.id] = () => ({ k: this.k, sub: this.sub, run: this.run, pushed: this.pushed, walled: this.walled, z: this.z, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement): void {
    // 놓는 차례를 정답 차례로 늘어놓지 않는다
    const acts: HTMLButtonElement[] = [];
    addRow(b, ...[2, 0, 6, 1, 4, 3, 5].map((i) => (acts[i] = btn(X.acts[i]!, `a${i}`, () => this.act(() => this.work(i))))));
    this.ui = { acts, bar: bar(b, X.count) };
  }
  protected reset(): void {
    this.k = this.sub = 0;
    this.run = -1;
    this.pushed = this.walled = false;
  }
  protected closed(): void {
    this.ui = null;
  }
  private work(i: number): void {
    const say = (k: 'info' | 'bad', t: string): void => this.res?.set(k, t);
    if (this.run >= 0) return say('info', X.busy);
    if (this.pushed) {
      if (i !== 5) return say('bad', X.needWall);
      this.walled = true;
      return this.finish(X.ok);
    }
    if (i === 6) return say('bad', X.every);
    if (i === 5) return say('bad', X.needPush);
    if (this.k >= N) {
      if (i !== 4) return say('info', X.allDone);
      this.pushed = true;
      return say('info', X.pushed);
    }
    if (i === 4) return say('bad', X.needAll);
    if (i === 3) {
      if (this.sub) return say('bad', this.sub === 1 ? X.needDig : X.needOn);
      if (this.k < 2) return say('bad', X.needTwo);
      this.run = 0;
      return say('info', X.rest);
    }
    if (i !== this.sub) return say('bad', [X.needOff, X.needDig, X.needOn][this.sub]!);
    if (i < 2) {
      this.sub++;
      return say('info', i ? X.dug : X.off);
    }
    this.sub = 0;
    this.k++;
    say('info', this.k >= N ? X.all : this.k >= 2 ? X.onTwo : X.on);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    const next = this.pushed ? 5 : this.k >= N ? 4 : this.sub ? this.sub : this.k >= 2 ? 3 : 0;
    blinkOnly(u.acts, this.easy && !this.showing && !this.done && this.run < 0 ? u.acts[next] : null);
  }
  protected demoSteps(): [number, () => void][] {
    const list: [number, () => void][] = [];
    for (let c = 0; c < 2; c++) for (let i = 0; i < 3; i++) list.push([0.6 + (c * 3 + i) * 1.4, () => this.work(i)]);
    list.push([9.4, () => this.work(3)], [18.6, () => this.work(4)], [21.6, () => this.work(5)]);
    return list;
  }
  tick(dt: number): void {
    if (this.run >= 0) {
      this.run += dt;
      if (this.run > 0.22) {
        this.run -= 0.22;
        if (++this.k >= N) {
          this.run = -1;
          this.res?.set('info', X.all);
          this.sync();
        }
      }
    }
    this.z = ease(this.z, this.pushed ? -GO : 0, dt, 2.4);
    this.wall = ease(this.wall, this.walled ? 1 : 0, dt, 2.4);
    this.frame.position.z = this.z;
    this.ring.visible = this.wall > 0.02;
    this.ring.scale.y = Math.max(0.02, this.wall);
    // 칸마다: 흙 덩이(파면 사라짐)와 널판(떼면 사라졌다가 판 만큼 앞으로 옮겨 다시 댄다)
    const front = BACK - 0.01;
    ORDER.forEach((cell, i) => {
      const x = -W / 2 + ((cell % COLS) + 0.5) * CW;
      const y = Math.floor(cell / COLS) * CH;
      const isDug = i < this.k || (i === this.k && this.sub === 2);
      const off = i === this.k && this.sub > 0;
      const zp = front - 0.01 - GO / 2;
      if (isDug) this.cells.hide(i);
      else this.cells.set(i, [x, y, zp], [x, y + CH, zp], CW / 1.7, C_SOIL, GO / 1.7);
      if (off) this.cells.hide(N + i);
      else {
        const zb = isDug ? front - GO + 0.006 : front;
        this.cells.set(N + i, [x, y + 0.012, zb], [x, y + CH - 0.012, zb], (CW - 0.022) / 1.7, C_BOARD, 0.014 / 1.7);
      }
    });
    this.ui?.bar.set(this.k / N, fill(X.countFmt, { 수: this.k }), 'rgba(170,130,80,.8)');
  }
}

export function buildShield(f: Frame): Part {
  const lab = new ShieldLab(f);
  photoStand(f.c, f.slot, f.top, { lx: 0, lz: -0.7, y: 1.12, width: 0.5 });
  lab.mount({ dist: 2.35, h: 0.75, look: 0.36, side: 0.3, notes: ['simple', 'size', 'faster'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
