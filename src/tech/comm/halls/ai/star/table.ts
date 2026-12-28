// ★ 가르침 탁자의 모형 — 격자 판(가로 = 너비 0~30, 앞에서 뒤로 = 높이 0~20), 본보기 카드 열두 장의 컵·접시, 새 물건 여섯, 가운데 점 핀 둘, 가르는 빛 막대, 틀림·맞음 고리.
// 새 물건은 가는 기둥 위에 올려 본보기와 겹치지 않게 한다(같은 자리에 가까운 것이 많다).

import * as THREE from 'three';
import { Board, ease } from '../common';
import { X_TEACH as X } from '../data';
import type { Frame } from '../kit';
import { CARDS, GH, GW, NEWS, SPOON, centre, type Model, type WH } from '../logic';
import { COL, ball, box, coneY, cylY, paint } from '../mech';
import { CM, RING, Rings, Rods, Ware } from '../props';
import { FONT } from '../../../../../musk/kit/text';

/** 격자 한 칸(m) */
const U = 0.14;
const TOP = 0.05;
const POLE = 0.1;
const gx = (w: number): number => (w - GW / 2) * U;
const gz = (h: number): number => (GH / 2 - h) * U;

export interface TableLook {
  /** 카드가 서 있나 */
  on: boolean[];
  /** 틀린 카드(붉은 고리) */
  bad: number[];
  line: readonly [WH, WH] | null;
  pins: Model | null;
  tests: { k: number; ok: boolean }[] | null;
  spoon: number;
  /** 두 쪽을 옅은 색으로 나누어 보이나 */
  split: boolean;
}

export class TeachTable {
  private ware: Ware;
  private rings: Rings;
  private poles: Rods;
  private line: Rods;
  private spoon: THREE.Mesh;
  private pins: [THREE.Mesh, THREE.Mesh];
  private board: Board;
  private lineTag: THREE.Mesh;
  private size = CARDS.map(() => 1);
  private look: TableLook | null = null;
  private drawn = '';

  constructor(f: Frame) {
    const W = GW * U;
    const D = GH * U;
    f.still([
      paint(box(W + 0.36, 0.04, D + 0.36, 0, 0.02, 0), COL.navy),
      ...[-1, 1].flatMap((s) => [paint(box(W + 0.36, 0.05, 0.05, 0, 0.045, s * (D / 2 + 0.16)), COL.brass), paint(box(0.05, 0.05, D + 0.36, s * (W / 2 + 0.16), 0.045, 0), COL.brass)])
    ]);
    this.board = new Board(f.g, 1536, Math.round((1536 * (D + 0.17)) / (W + 0.24)), W + 0.24, D + 0.17, [0, TOP - 0.004, 0], (g, w, h) => this.paintGrid(g, w, h), true);
    this.ware = new Ware(f.c, f.g, CARDS.length + NEWS.length);
    this.rings = new Rings(f.g, CARDS.length + NEWS.length + 1);
    this.poles = new Rods(f.g, NEWS.length + 1, 0x7a74b8);
    this.line = new Rods(f.g, 1, 0xff3f7a);
    const s = CM * 1.6;
    this.spoon = f.solid([paint(new THREE.SphereGeometry(SPOON[0] * s * 0.5, 20, 12).scale(1, 0.3, 1.35), COL.steel), paint(box(0.012, 0.008, 0.15, 0, 0.004, 0.1), COL.steel), paint(cylY(0.012, 0.008, 0, 0.004, 0.175, 12), COL.steel)]);
    this.spoon.visible = false;
    const pin = (color: number): THREE.Mesh => f.solid([paint(coneY(0.02, 0.002, 0.34, 0, 0.17, 0, 14), COL.dark), paint(ball(0.055, 0, 0.38, 0, 20), color), paint(cylY(0.04, 0.006, 0, 0.004, 0, 24), color)]);
    this.pins = [pin(COL.cup), pin(COL.plate)];
    f.tags(this.pins[0], [[X.labels.cupPin, 0, 0.5, 0]], 0.058);
    f.tags(this.pins[1], [[X.labels.platePin, 0, 0.5, 0]], 0.058);
    this.lineTag = f.tags(f.g, [[X.labels.line, 0, 0, 0]], 0.058);
  }

  private paintGrid(g: CanvasRenderingContext2D, w: number, h: number): void {
    const px = w / (GW * U + 0.24);
    const Xp = (x: number): number => (x * U + 0.12) * px;
    const Yp = (y: number): number => ((GH - y) * U + 0.085) * px;
    g.fillStyle = '#f6f4ff';
    g.fillRect(0, 0, w, h);
    const l = this.look;
    if (l?.line && l.split) {
      // 선의 두 쪽을 옅은 색으로(컵 쪽 파랑 · 접시 쪽 주황)
      g.save();
      g.beginPath();
      g.rect(Xp(0), Yp(GH), Xp(GW) - Xp(0), Yp(0) - Yp(GH));
      g.clip();
      g.fillStyle = '#fbe0c6';
      g.fillRect(0, 0, w, h);
      const [a, b] = l.line;
      const [ax, ay, bx, by] = [Xp(a[0]), Yp(a[1]), Xp(b[0]), Yp(b[1])];
      const [dx, dy] = [bx - ax, by - ay];
      const n = Math.hypot(dx, dy) || 1;
      const [ux, uy] = [dx / n, dy / n];
      // 컵 쪽: 너비가 좁고 높은 쪽(왼쪽 위)
      let [nx, ny] = [-uy, ux];
      const side = (Xp(0) - ax) * nx + (Yp(GH) - ay) * ny;
      if (side < 0 || (side === 0 && ny > 0)) [nx, ny] = [-nx, -ny];
      const F = 4000;
      g.fillStyle = '#cfe8f7';
      g.beginPath();
      g.moveTo(ax - ux * F, ay - uy * F);
      g.lineTo(bx + ux * F, by + uy * F);
      g.lineTo(bx + ux * F + nx * F, by + uy * F + ny * F);
      g.lineTo(ax - ux * F + nx * F, ay - uy * F + ny * F);
      g.fill();
      g.restore();
    }
    for (let x = 0; x <= GW; x++) {
      g.strokeStyle = x % 5 ? 'rgba(110,104,170,0.22)' : 'rgba(80,72,160,0.6)';
      g.lineWidth = x % 5 ? 1.5 : 3;
      g.beginPath();
      g.moveTo(Xp(x), Yp(0));
      g.lineTo(Xp(x), Yp(GH));
      g.stroke();
    }
    for (let y = 0; y <= GH; y++) {
      g.strokeStyle = y % 5 ? 'rgba(110,104,170,0.22)' : 'rgba(80,72,160,0.6)';
      g.lineWidth = y % 5 ? 1.5 : 3;
      g.beginPath();
      g.moveTo(Xp(0), Yp(y));
      g.lineTo(Xp(GW), Yp(y));
      g.stroke();
    }
    g.fillStyle = '#2e2a66';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 34px ${FONT}`;
    for (let x = 0; x <= GW; x += 5) g.fillText(String(x), Xp(x), Yp(0) + 16);
    for (let y = 5; y <= GH; y += 5) g.fillText(String(y), Xp(0) - 21, Yp(y) + (y === GH ? 14 : 0));
    g.font = `900 40px ${FONT}`;
    g.fillText(`${X.axis.x}(cm) →`, Xp(17.5), Yp(0) - 26);
    g.save();
    g.translate(Xp(0) + 30, Yp(17));
    g.rotate(-Math.PI / 2);
    g.fillText(`${X.axis.y}(cm) →`, 0, 0);
    g.restore();
    // 카드 자리(아직 놓지 않은 것은 빈 동그라미)
    for (const c of CARDS) {
      g.strokeStyle = c.kind === 'cup' ? '#2f8fc4' : '#d0742e';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(Xp(c.at[0]), Yp(c.at[1]), 11, 0, 7);
      g.stroke();
    }
  }

  draw(l: TableLook, dt: number): void {
    this.look = l;
    const key = JSON.stringify([l.line, l.split]);
    if (key !== this.drawn) {
      this.drawn = key;
      this.board.redraw();
    }
    CARDS.forEach((c, i) => {
      this.size[i] = dt ? ease(this.size[i]!, l.on[i] ? 1 : 0, dt, 9) : l.on[i] ? 1 : 0;
      const s = this.size[i]!;
      const [x, z] = [gx(c.at[0]), gz(c.at[1])];
      if (s > 0.03) this.ware.put(i, c.kind, c.at, x, TOP + (1 - s) * 0.3, z, s);
      else this.ware.hide(i);
      if (l.bad.includes(i)) this.rings.put(i, x, TOP + 0.01, z, Math.max(0.075, (c.at[0] * CM) / 2 + 0.03), RING.bad);
      else this.rings.hide(i);
    });
    NEWS.forEach((q, i) => {
      const at = CARDS.length + i;
      const t = l.tests?.[i];
      const [x, z] = [gx(q.at[0]), gz(q.at[1])];
      if (!t || t.k <= 0) {
        this.ware.hide(at);
        this.rings.hide(at);
        this.poles.hide(i);
        return;
      }
      const k = Math.min(1, t.k);
      this.ware.put(at, q.kind, q.at, x, TOP + POLE + (1 - k) * 0.5, z, 1);
      // 고리는 판 위에 둔다 — 비스듬히 보아도 선의 어느 쪽에 놓였는지 어긋나 보이지 않게
      if (k >= 1) this.rings.put(at, x, TOP + 0.012, z, (q.at[0] * CM) / 2 + 0.035, t.ok ? RING.good : RING.bad);
      else this.rings.hide(at);
      this.poles.put(i, [x, TOP, z], [x, TOP + POLE, z], 0.008);
    });
    const sp = l.spoon >= 0;
    this.spoon.visible = sp;
    const [sx, sz] = [gx(SPOON[0]), gz(SPOON[1])];
    const last = CARDS.length + NEWS.length;
    if (sp) {
      this.spoon.position.set(sx, TOP + POLE + 0.02 + (1 - l.spoon) * 0.5, sz);
      this.poles.put(NEWS.length, [sx, TOP, sz], [sx, TOP + POLE, sz], 0.008);
      this.rings.put(last, sx, TOP + 0.012, sz, 0.075, RING.pick);
    } else {
      this.poles.hide(NEWS.length);
      this.rings.hide(last);
    }
    this.lineTag.visible = !!l.line;
    if (l.line) {
      const [a, b] = l.line;
      this.line.put(0, [gx(a[0]), TOP + 0.02, gz(a[1])], [gx(b[0]), TOP + 0.02, gz(b[1])], 0.018);
      // 이름표는 선의 오른쪽 끝 가까이에(선이 움직이면 함께 움직인다)
      const [p, q] = a[0] > b[0] ? [a, b] : [b, a];
      const k = 0.1;
      this.lineTag.position.set(gx(p[0] + (q[0] - p[0]) * k) - 0.1, TOP + 0.09, gz(p[1] + (q[1] - p[1]) * k));
    } else this.line.hide(0);
    (['cup', 'plate'] as const).forEach((k, i) => {
      const m = this.pins[i]!;
      m.visible = !!l.pins;
      if (l.pins) {
        const [x, y] = centre(l.pins, k);
        m.position.set(gx(x), TOP, gz(y));
      }
    });
    this.ware.flush();
    this.rings.flush();
    this.poles.flush();
    this.line.flush();
  }
}
