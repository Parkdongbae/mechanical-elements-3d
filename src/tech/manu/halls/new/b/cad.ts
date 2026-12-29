// new-cad 설계 도면에서 3차원 모형으로 — 왼쪽: 투명 상자 안의 휴대 전화 거치대와 세 면에 비친 도면(제3각법),
// 상자를 펼치면 평면도는 정면도 위로, 우측면도는 정면도 오른쪽으로 놓인다. 오른쪽: 스케치에서 3차원 프린터까지 일곱 카드의 그림판.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT } from '../../../../../musk/kit/text';
import { type Part, Board, btn, el } from '../common';
import { CAD, UI, X_CAD as X, fill } from '../data';
import { DEV, Lab, Moves, addRow, blinkOnly, picks, show, type Frame, type Picks } from '../kit';
import { COL, join, paint, pbox, plate, type V2 } from '../mech';
import { FRONT, REAR, frontX, ledgeTop, polyList, standPolys, topOf } from '../stand';

const A = 60;
const TB = 6;
const P = standPolys(A, TB);
const POLYS = polyList(P);
/** 1 mm 를 그림에서 */
const K = 0.0038;
const BW = 0.6;
const BH = 0.46;
const BD = 0.46;
const CX = -0.72;
const Y0 = 0.03;
const DEPTH = 70;
const PX = 256;
type G = CanvasRenderingContext2D;

/** 세 도면: 0 정면도(앞에서 = 거치대의 옆모습이 가장 잘 보이는 쪽), 1 평면도, 2 우측면도. 가운데 (0,0), 1 = 1 mm */
function drawView(g: G, i: number): void {
  const line = (pts: V2[], close = true): void => {
    g.beginPath();
    pts.forEach(([x, y], k) => (k ? g.lineTo(x, -y) : g.moveTo(x, -y)));
    if (close) g.closePath();
    g.stroke();
  };
  const D = DEPTH / 2;
  const top = topOf(P);
  if (i === 0) {
    // 합친 꼴의 바깥선만: 조각마다 채우고 테두리를 먼저 그린다
    g.save();
    g.lineWidth = 4.6;
    g.lineJoin = 'round';
    for (const p of POLYS) line(p);
    g.fillStyle = '#ffffff';
    for (const p of POLYS) {
      g.beginPath();
      p.forEach(([x, y], k) => (k ? g.lineTo(x, -y) : g.moveTo(x, -y)));
      g.closePath();
      g.fill();
    }
    g.restore();
    return;
  }
  g.lineWidth = 2.3;
  if (i === 1) {
    // 위에서: 아래쪽이 앞(보는 사람 쪽). 가로는 정면도와 같다
    const left = Math.min(REAR, ...P.rest.map((q) => q[0]));
    line([[left, -D], [FRONT, -D], [FRONT, D], [left, D]]);
    const end = P.lip[1]![0];
    // 기대는 판의 뒤·앞 윗모서리, 턱이 판에 만나는 곳, 턱 끝의 안쪽·바깥쪽
    for (const x of [P.rest[1]![0], P.rest[2]![0], frontX(A, TB, ledgeTop(TB)), end - 4, end])if (x > left + 1 && x < FRONT - 1) line([[x, -D], [x, D]], false);
  } else {
    // 오른쪽에서: 높이는 정면도와 같다
    line([[-D, 0], [D, 0], [D, top], [-D, top]]);
    const ly = ledgeTop(TB);
    for (const y of [TB, ly - 5, ly + 7]) line([[-D, y], [D, y]], false);
  }
}

class CadLab extends Lab {
  private mv = new Moves();
  private put = [false, false, false];
  private sel = -1;
  private open3 = false;
  private flow = 0;
  private bad = -1;
  private faces: { m: THREE.Mesh; g: G; tex: THREE.CanvasTexture; hinge: THREE.Group }[] = [];
  private board: Board;
  private viewP: Picks | null = null;
  private faceB: HTMLButtonElement[] = [];
  private faceSub: HTMLElement[] = [];
  private viewSub: HTMLElement[] = [];
  private unfoldB: HTMLButtonElement | null = null;
  private flowB: HTMLButtonElement[] = [];

  constructor(f: Frame) {
    super(f, CAD, X);
    // 상자 테두리와 받침
    const e: THREE.BufferGeometry[] = [pbox(COL.dark, BW + 0.1, 0.024, BD + 0.1, 0, 0.012, 0)];
    const t = 0.007;
    for (const x of [-1, 1]) for (const z of [-1, 1]) e.push(pbox(COL.steelDark, t, BH, t, (x * BW) / 2, Y0 + BH / 2, (z * BD) / 2));
    for (const y of [0, 1]) {
      for (const z of [-1, 1]) e.push(pbox(COL.steelDark, BW, t, t, 0, Y0 + y * BH, (z * BD) / 2));
      for (const x of [-1, 1]) e.push(pbox(COL.steelDark, t, t, BD, (x * BW) / 2, Y0 + y * BH, 0));
    }
    // 상자 안의 거치대
    const thing = POLYS.map((p) => paint(plate(p, DEPTH).scale(K, K, K).translate(-0.5 * (REAR + FRONT) * K, Y0 + 0.03, 0), COL.resin));
    f.still(join([...e, ...thing]), CX, 0, 0);
    const size: V2[] = [[BW, BH], [BW, BD], [BD, BH]];
    size.forEach(([w, h], i) => {
      const cv = document.createElement('canvas');
      cv.width = PX;
      cv.height = Math.round((PX * h) / w);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
      m.renderOrder = 2;
      const hinge = new THREE.Group();
      hinge.add(m);
      f.g.add(hinge);
      // 경첩: 정면은 그대로, 위쪽 면은 앞 위 모서리, 오른쪽 면은 앞 오른쪽 모서리
      if (i === 0) hinge.position.set(CX, Y0 + BH / 2, BD / 2 + 0.004);
      else if (i === 1) {
        hinge.position.set(CX, Y0 + BH + 0.004, BD / 2 + 0.004);
        m.position.set(0, h / 2, 0);
      } else {
        hinge.position.set(CX + BW / 2 + 0.004, Y0 + BH / 2, BD / 2 + 0.004);
        m.position.set(w / 2, 0, 0);
      }
      this.faces.push({ m, g: cv.getContext('2d')!, tex, hinge });
    });
    // 그림판과 다리
    this.board = new Board(900, 620, 1.0, 0.69, (g, w, h) => this.paintBoard(g, w, h));
    this.board.mesh.position.set(0.72, 0.52, -0.12);
    f.g.add(this.board.mesh);
    f.still(join([pbox(COL.dark, 1.06, 0.75, 0.024, 0, 0.52, -0.014), pbox(COL.steelDark, 0.04, 0.16, 0.04, -0.4, 0.08, -0.01), pbox(COL.steelDark, 0.04, 0.16, 0.04, 0.4, 0.08, -0.01), pbox(COL.steelDark, 0.96, 0.02, 0.2, 0, 0.01, 0)]), 0.72, 0, -0.12);
    f.label(X.labels.box, CX, 0.035, BD / 2 + 0.09);
    DEV.report[CAD.id] = () => ({ 도면: this.put.map(Number).join(''), 고름: this.sel, 펼침: this.open3, 흐름: this.flow, busy: this.mv.busy, 시범: this.script.on, res: this.res?.kind() });
  }

  protected build(p: ExpPanel): void {
    p.body.appendChild(el('p', 'mnw-sec', X.one));
    this.viewP = picks(p.body, 'view', X.views, -1, (i) => this.act(() => this.pick(i)));
    this.viewSub = this.viewP.buttons.map((b, i) => {
      const s = el('small', '', X.viewHint[i]!);
      b.appendChild(s);
      return s;
    });
    const row = el('div', 'mnw-pick');
    this.faceB = X.faces.map(([t, sub], i) => {
      const b = btn(t, `face${i}`, () => this.act(() => this.place(i)), '');
      const s = el('small', '', sub);
      b.appendChild(s);
      this.faceSub.push(s);
      row.appendChild(b);
      return b;
    });
    p.body.appendChild(row);
    this.unfoldB = btn(X.unfold, 'unfold', () => this.act(() => this.unfold()), 'mk-btn mk-btn-primary');
    addRow(p.body, this.unfoldB);
    p.body.appendChild(el('p', 'mnw-sec', X.two));
    const r2 = el('div', 'mnw-pick');
    this.flowB = [];
    for (const i of X.order) {
      const b = btn(X.flow[i]!, `flow${i}`, () => this.act(() => this.next(i)), '');
      this.flowB[i] = b;
      r2.appendChild(b);
    }
    p.body.appendChild(r2);
  }
  protected closed(): void {
    this.viewP = null;
    this.faceB = [];
    this.faceSub = [];
    this.viewSub = [];
    this.unfoldB = null;
    this.flowB = [];
  }
  protected reset(): void {
    this.mv.clear();
    this.put = [false, false, false];
    this.sel = this.bad = -1;
    this.open3 = false;
    this.flow = 0;
    this.fold(0);
    this.faces.forEach((_, i) => this.paintFace(i));
    if (!this.open) {
      // 다가가기 전에는 세 면에 도면이 비친 모습
      this.put = [true, true, true];
      this.faces.forEach((_, i) => this.paintFace(i));
    }
    this.board.redraw();
    this.draw();
  }
  private fold(k: number): void {
    const top = this.faces[1]!;
    const side = this.faces[2]!;
    // 위쪽 면: 눕혀 있다가(뒤로 누움) 앞 위 모서리를 축으로 일어선다. 오른쪽 면: 뒤로 뻗어 있다가 앞면과 나란해진다
    top.hinge.rotation.x = (-Math.PI / 2) * (1 - k);
    side.hinge.rotation.y = (Math.PI / 2) * (1 - k);
  }
  private paintFace(i: number): void {
    const q = this.faces[i]!;
    const { g } = q;
    const w = g.canvas.width;
    const h = g.canvas.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.fillStyle = this.put[i] ? 'rgba(236,243,252,0.9)' : 'rgba(150,190,235,0.16)';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3f7fd6';
    g.lineWidth = 4;
    g.strokeRect(2, 2, w - 4, h - 4);
    if (this.put[i]) {
      g.fillStyle = '#23406e';
      g.font = `800 24px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(X.views[i]!, 10, 9);
      const face = i === 2 ? BD : BW;
      const s = (w / face) * K;
      // 정면도와 우측면도는 바닥이 같은 높이, 정면도와 평면도는 좌우가 같은 자리
      g.translate(w / 2, i === 1 ? h / 2 : h * (1 - 0.03 / BH));
      g.scale(s, s);
      if (i !== 2) g.translate(-0.5 * (REAR + FRONT), 0);
      g.strokeStyle = '#17335f';
      g.lineCap = 'round';
      drawView(g, i);
    }
    q.tex.needsUpdate = true;
  }
  private pick(i: number): void {
    if (this.open3) return this.res?.set('info', X.boxDone);
    if (this.put[i]) return;
    this.sel = i;
    this.bad = -1;
    this.res?.set('', '');
    this.draw();
  }
  private place(face: number): void {
    if (this.open3) return this.res?.set('info', X.boxDone);
    if (this.put.every(Boolean)) return this.res?.set('info', this.mv.busy ? UI.wait : X.goalUnfold);
    if (this.sel < 0) return this.res?.set('info', X.pickFirst);
    const i = this.sel;
    if (i !== face) {
      this.bad = i;
      this.res?.set('bad', X.badView[i]!);
      return this.draw();
    }
    this.put[i] = true;
    this.sel = this.bad = -1;
    this.paintFace(i);
    this.res?.set('info', fill(X.placed, { 이름: X.views[i]!, 면: X.faces[i]![0] }));
    this.draw();
  }
  private unfold(): void {
    if (this.mv.busy) return this.res?.set('info', UI.wait);
    if (this.open3) return this.res?.set('info', X.boxDone);
    if (!this.put.every(Boolean)) return this.res?.set('bad', X.notYet);
    this.res?.set('', '');
    this.mv.add(1.6, (k) => this.fold(k), () => {
      this.open3 = true;
      this.res?.set('info', X.unfolded);
      this.draw();
    });
    this.draw();
  }
  private next(i: number): void {
    if (!this.open3) return this.res?.set('bad', X.boxFirst);
    if (i === this.flow) {
      this.flow++;
      this.bad = -1;
      this.board.redraw();
      if (this.flow >= 7) this.finish(X.done);
      else this.res?.set('info', `${X.flow[i]!}: ${X.say[i]!}`);
    } else {
      // 까닭: 그림 차례 / 설계가 먼저 / STL 이 먼저 / G 코드가 먼저
      this.bad = 10 + i;
      this.res?.set('bad', i === 6 ? X.badCode : i === 5 ? X.badStl : i === 4 ? X.badDesign : X.badSketch);
    }
    this.draw();
  }

  private paintBoard(g: G, w: number, h: number): void {
    g.fillStyle = '#f7f5ef';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#23406e';
    g.font = `900 38px ${FONT}`;
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillText(X.labels.screen, 30, 22);
    // 아래: 일곱 칸
    const cw = (w - 60) / 7;
    for (let i = 0; i < 7; i++) {
      const x = 30 + i * cw;
      const on = i < this.flow;
      g.fillStyle = on ? '#3f7fd6' : '#dfe3ea';
      g.fillRect(x + 3, h - 104, cw - 16, 74);
      g.fillStyle = on ? '#ffffff' : '#8a93a2';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (on) {
        let fs = 25;
        g.font = `800 ${fs}px ${FONT}`;
        const words = X.flow[i]!.split(' ');
        while (fs > 14 && Math.max(...words.map((t) => g.measureText(t).width)) > cw - 22) g.font = `800 ${--fs}px ${FONT}`;
        words.forEach((t, k) => g.fillText(t, x + (cw - 10) / 2, h - 67 + (k - (words.length - 1) / 2) * (fs + 4)));
      } else {
        g.font = `900 30px ${FONT}`;
        g.fillText(String(i + 1), x + (cw - 10) / 2, h - 67);
      }
      if (i < 6) {
        g.fillStyle = '#8a93a2';
        g.beginPath();
        g.moveTo(x + cw - 11, h - 76);
        g.lineTo(x + cw + 1, h - 67);
        g.lineTo(x + cw - 11, h - 58);
        g.fill();
      }
    }
    // 가운데: 마지막에 이은 카드의 그림
    const k = this.flow - 1;
    if (k < 0) return;
    g.save();
    g.translate(w / 2 + 14, h - 150);
    g.scale(3.4, 3.4);
    g.lineJoin = 'round';
    this.picture(g, k);
    g.restore();
  }
  /** 카드 그림(원점 = 바닥 가운데, 위 = −y, 단위 mm) */
  private picture(g: G, k: number): void {
    const ox = 28;
    const oy = -16;
    const path = (p: V2[], dx = 0, dy = 0, wob = 0): void => {
      g.beginPath();
      p.forEach(([x, y], i) => {
        const X0 = x + dx + (wob ? Math.sin(i * 7 + x) * wob : 0);
        const Y = -y + dy + (wob ? Math.cos(i * 5 + y) * wob : 0);
        if (i) g.lineTo(X0, Y);
        else g.moveTo(X0, Y);
      });
      g.closePath();
    };
    g.strokeStyle = '#2b3a55';
    if (k === 0) {
      g.lineWidth = 1;
      for (const w of [1.4, 2.2]) for (const p of POLYS) {
        path(p, 0, 0, w);
        g.stroke();
      }
      return;
    }
    if (k === 2) {
      // 치수를 넣은 세 도면
      g.save();
      g.scale(0.62, 0.62);
      for (const [i, x, y] of [[0, -36, 0], [1, -36, -118], [2, 82, 0]] as const) {
        g.save();
        g.translate(x, y);
        g.strokeStyle = '#17335f';
        drawView(g, i);
        g.restore();
      }
      g.lineWidth = 1.2;
      g.strokeStyle = '#c0452e';
      g.beginPath();
      g.moveTo(REAR - 36, 12);
      g.lineTo(FRONT - 36, 12);
      for (const x of [REAR - 36, FRONT - 36]) {
        g.moveTo(x, 8);
        g.lineTo(x, 16);
      }
      g.stroke();
      g.restore();
      return;
    }
    const solid = (front: string, side: string, stroke = true): void => {
      // 뒤쪽 면을 옮겨 가며 겹쳐 입체로 보이게
      for (let i = 12; i >= 0; i--) {
        g.fillStyle = i ? side : front;
        for (const p of POLYS) {
          path(p, (ox * i) / 12, (oy * i) / 12);
          g.fill();
        }
      }
      if (!stroke) return;
      g.lineWidth = 0.9;
      for (const p of POLYS) {
        path(p);
        g.stroke();
      }
      g.fillStyle = front;
      for (const p of POLYS) {
        path(p);
        g.fill();
      }
    };
    if (k === 1) return solid('#e9edf5', '#c3cbda');
    if (k === 3) return solid('#a98be0', '#6f48b8');
    if (k === 4) {
      solid('#cbb8f0', '#a088cf');
      // 겉을 세모 조각으로
      g.lineWidth = 0.6;
      g.strokeStyle = '#4a2f86';
      for (const p of POLYS) {
        const [a, b, c, d] = p as [V2, V2, V2, V2];
        const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 14));
        for (let i = 0; i < n; i++) {
          const m = (u: number, q: V2, r: V2): V2 => [q[0] + (r[0] - q[0]) * u, q[1] + (r[1] - q[1]) * u];
          const s: V2[] = [m(i / n, a, b), m((i + 1) / n, a, b), m((i + 1) / n, d, c), m(i / n, d, c)];
          path([s[0]!, s[1]!, s[3]!]);
          g.stroke();
          path([s[1]!, s[2]!, s[3]!]);
          g.stroke();
        }
      }
      return;
    }
    // 층으로 나눈 모습(5), 기계가 쌓는 모습(6)
    const part = k === 6 ? 0.62 : 1;
    const top = topOf(P);
    g.save();
    g.beginPath();
    g.rect(-120, -top * part, 260, top * part + 1);
    g.clip();
    solid(k === 6 ? '#f0a050' : '#cbb8f0', k === 6 ? '#c06a1c' : '#a088cf', false);
    g.strokeStyle = 'rgba(60,40,110,.55)';
    g.lineWidth = 0.5;
    for (let y = 0; y < top; y += 3.2) {
      g.beginPath();
      g.moveTo(-70, -y);
      g.lineTo(75, -y);
      g.stroke();
    }
    g.restore();
    if (k === 5) {
      g.strokeStyle = '#c0452e';
      g.lineWidth = 1.4;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        g.moveTo(70, -12 - i * 12);
        g.lineTo(92 + ((i * 17) % 23), -12 - i * 12);
      }
      g.stroke();
    } else {
      g.fillStyle = '#2b2f36';
      g.fillRect(-92, 1, 184, 4);
      const y = -top * part;
      g.fillStyle = '#59616a';
      g.fillRect(-92, y - 26, 184, 5);
      g.fillStyle = '#c49a48';
      g.beginPath();
      g.moveTo(-32, y - 1);
      g.lineTo(-38, y - 11);
      g.lineTo(-26, y - 11);
      g.fill();
      g.fillStyle = '#2b2f36';
      g.fillRect(-42, y - 28, 20, 17);
    }
  }

  private draw(): void {
    if (!this.open) return;
    this.viewP?.buttons.forEach((b, i) => {
      b.className = this.put[i] ? 'done' : i === this.bad ? 'bad' : i === this.sel ? 'sel' : '';
      b.disabled = this.put[i]! && !this.byDemo;
      b.setAttribute('aria-pressed', String(i === this.sel));
    });
    for (const s of [...this.viewSub, ...this.faceSub]) show(s, this.easy);
    this.flowB.forEach((b, i) => {
      b.className = i < this.flow ? 'done' : this.bad === 10 + i ? 'bad' : '';
      b.disabled = i < this.flow && !this.byDemo;
    });
    const n = this.put.filter(Boolean).length;
    this.todo(this.open3 ? fill(X.goalFlow, { 수: this.flow }) : n === 3 ? X.goalUnfold : this.sel >= 0 ? fill(X.goalFace, { 이름: X.views[this.sel]! }) : fill(X.goalView, { 수: n }));
    let on: HTMLElement | null | undefined = null;
    if (this.easy && !this.mv.busy && !this.done) {
      if (this.open3) on = this.flowB[this.flow];
      else if (n === 3) on = this.unfoldB;
      else if (this.sel < 0) on = this.viewP?.buttons[this.put.indexOf(false)];
      else on = this.faceB[this.sel];
    }
    blinkOnly([...(this.viewP?.buttons ?? []), ...this.faceB, this.unfoldB, ...this.flowB], on);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    for (let i = 0; i < 3; i++) out.push([0.5 + i * 1.8, () => this.pick(i)], [1.4 + i * 1.8, () => this.place(i)]);
    out.push([6.2, () => this.unfold()]);
    for (let i = 0; i < 7; i++) out.push([9.4 + i * 1.7, () => this.next(i)]);
    return out;
  }
  tick(dt: number): void {
    this.mv.step(dt);
  }
}

export function buildCad(f: Frame): Part {
  const l = new CadLab(f);
  l.mount({ dist: 2.5, h: 0.75, look: 0.42, notes: ['simple', 'size'], bubbleY: 2.2 });
  return { update: (dt, t) => l.update(dt, t) };
}
