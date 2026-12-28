// new-fiber-lab 가볍고 센 까닭 — 두 손잡이가 시험편을 좌우로 당긴다(푸른 화살표 = 당김). 시험편·섬유 놓는 법·당기는 방향을 바꿔 버티는 정도를 견준다.
// 당기는 방향은 늘 좌우이고, 「비스듬히·직각」은 섬유가 놓인 방향을 돌려 보여 준다. 시험편은 그림을 입힌 두 토막 — 끊어지면 가운데가 벌어진다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, Arrow3, btn, clamp01, el, rng } from '../common';
import { FLAB, UI, X_FLAB as X, fill } from '../data';
import { Asker, DEV, Lab, Moves, addRow, bar, blinkOnly, picks, show, type Bar, type Frame, type Picks } from '../kit';
import { COL, cylX, join, paint, pbox } from '../mech';

const W = 0.62;
const H = 0.3;
const Y = 0.46;
const PW = 620;
const PH = 300;
/** 가운데 끊어진 금(그림 px, 위 → 아래) */
const CRACK = [[312, 0], [298, 46], [322, 98], [300, 150], [318, 204], [296, 252], [310, 300]] as const;

class FiberLabLab extends Lab {
  private mv = new Moves();
  private piece = 0;
  private lay = 0;
  private dir = 0;
  private tried = new Set<string>();
  private asking = false;
  private bad = -1;
  private level = 0;
  private word = '';
  private g: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private parts: THREE.Mesh[] = [];
  private grips: THREE.Mesh[] = [];
  private arrows: Arrow3[] = [];
  private ps: (Picks | null)[] = [null, null, null];
  private laySec: HTMLElement | null = null;
  private pullB: HTMLButtonElement | null = null;
  private holdB: Bar | null = null;
  private asker: Asker | null = null;

  constructor(f: Frame) {
    super(f, FLAB, X);
    f.still(join([
      pbox(COL.dark, 1.9, 0.05, 0.4, 0, 0.025, 0),
      ...[-1, 1].flatMap((s) => [pbox(COL.steelDark, 0.12, 0.66, 0.2, s * 0.86, 0.38, 0), pbox(COL.steel, 0.16, 0.12, 0.24, s * 0.86, Y, 0)]),
      pbox(COL.steel, 1.7, 0.03, 0.03, 0, 0.72, -0.14)
    ]));
    const cv = document.createElement('canvas');
    cv.width = PW;
    cv.height = PH;
    this.g = cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({ map: this.tex, alphaTest: 0.5, roughness: 0.6, side: THREE.DoubleSide });
    // 왼 토막·오른 토막: 금을 따라 나눈 판(앞뒤 두 면 + 두께는 없는 얇은 시험편)
    [0, 1].forEach((s) => {
      const pts = CRACK.map(([x, y]) => new THREE.Vector2((x / PW - 0.5) * W, (0.5 - y / PH) * H));
      const edge = s ? W / 2 : -W / 2;
      const shape = new THREE.Shape([new THREE.Vector2(edge, H / 2), ...pts, new THREE.Vector2(edge, -H / 2)]);
      const geo = new THREE.ShapeGeometry(shape);
      const p = geo.attributes.position!;
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(0, Y, 0);
      m.castShadow = true;
      f.g.add(m);
      this.parts.push(m);
      const k = s ? 1 : -1;
      this.grips.push(f.solid(join([pbox(COL.dark, 0.1, H + 0.08, 0.07, 0, 0, 0), paint(cylX(0.03, 0.5, k * 0.28, 0, 0), COL.steel)]), 0, Y, 0, true));
    });
    const blue = new THREE.MeshBasicMaterial({ color: COL.pull, toneMapped: false });
    for (let i = 0; i < 2; i++) {
      const a = new Arrow3(blue, 0.018);
      f.g.add(a.group);
      this.arrows.push(a);
    }
    f.label(X.labels.piece, 0, 0.2, 0.06);
    f.label(X.labels.grip, -0.62, 0.12, 0.22);
    DEV.report[FLAB.id] = () => ({ 고름: `${this.piece}${this.lay}${this.dir}`, 해봄: this.tried.size, 정도: +this.level.toFixed(2), 물음: this.asking, busy: this.mv.busy, 시범: this.script.on, res: this.res?.kind() });
  }

  protected build(p: ExpPanel): void {
    const set = (f: () => void): void => this.act(() => {
      if (this.mv.busy) return this.res?.set('info', UI.wait);
      if (this.asking) return this.res?.set('info', X.goalAsk);
      f();
      this.level = 0;
      this.word = '';
      this.res?.set('', '');
      this.whole();
      this.draw();
    });
    p.body.appendChild(el('p', 'mnw-sec', X.piece));
    this.ps[0] = picks(p.body, 'piece', X.pieces, 0, (i) => set(() => (this.piece = i)));
    this.laySec = el('p', 'mnw-sec', X.lay);
    p.body.appendChild(this.laySec);
    this.ps[1] = picks(p.body, 'lay', X.lays, 0, (i) => set(() => (this.lay = i)));
    p.body.appendChild(el('p', 'mnw-sec', X.dir));
    this.ps[2] = picks(p.body, 'dir', X.dirs, 0, (i) => set(() => (this.dir = i)));
    this.pullB = btn(X.pull, 'pull', () => this.act(() => this.pull()), 'mk-btn mk-btn-primary');
    addRow(p.body, this.pullB);
    this.holdB = bar(p.body, X.hold);
    this.asker = new Asker(p.body, 3, (i) => this.act(() => this.answer(i)));
  }
  protected closed(): void {
    this.ps = [null, null, null];
    this.laySec = null;
    this.pullB = null;
    this.holdB = null;
    this.asker = null;
  }
  protected reset(): void {
    this.mv.clear();
    this.piece = this.open ? 0 : 2;
    this.lay = this.dir = 0;
    this.tried.clear();
    this.asking = false;
    this.bad = -1;
    this.level = 0;
    this.word = '';
    this.whole();
    this.draw();
  }
  /** 끊어지기 전 모습으로 */
  private whole(): void {
    this.paint();
    this.pose(0, 0, 0);
  }
  /** 늘어난 정도 s, 벌어진 틈 gap, 화살표 a */
  private pose(s: number, gap: number, a: number): void {
    const st = 1 + s;
    this.parts.forEach((m, i) => {
      const k = i ? 1 : -1;
      m.scale.x = st;
      m.position.x = (k * gap) / 2;
      const x = k * ((W / 2) * st + gap / 2 + 0.015);
      this.grips[i]!.position.x = x;
      const from = new THREE.Vector3(x + k * 0.06, Y + 0.28, 0.08);
      this.arrows[i]!.set(from, from.clone().add(new THREE.Vector3(k * 0.24 * a, 0, 0)));
    });
  }
  private paint(): void {
    const { g } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, PW, PH);
    if (this.piece !== 1) {
      g.fillStyle = this.piece === 0 ? '#e6bd6e' : '#a88a50';
      g.fillRect(0, 0, PW, PH);
    }
    if (this.piece > 0) {
      const ang = [0, Math.PI / 4, Math.PI / 2][this.dir]!;
      const r = rng(9);
      const line = (x0: number, y0: number, x1: number, y1: number, w: number, c: string): void => {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      };
      g.save();
      g.translate(PW / 2, PH / 2);
      const C = ['#22262b', '#343a42'];
      if (this.lay < 2) {
        g.rotate(ang);
        const step = 22;
        for (let i = -20; i <= 20; i++) line(-460, i * step, 460, i * step, 13, C[Math.abs(i) % 2]!);
        if (this.lay === 1)
          for (let i = -20; i <= 20; i++)
            for (let k = -20; k <= 20; k++) if ((i + k) % 2) line(i * step, (k - 0.5) * step, i * step, (k + 0.5) * step, 13, '#4c545e');
      } else {
        // 짧은 섬유는 여러 방향이라 돌려도 비슷하다
        for (let i = 0; i < 420; i++) {
          const x = (r() - 0.5) * (PW + 40);
          const y = (r() - 0.5) * (PH + 40);
          const a = r() * Math.PI + ang;
          line(x - Math.cos(a) * 26, y - Math.sin(a) * 26, x + Math.cos(a) * 26, y + Math.sin(a) * 26, 6, C[i % 2]!);
        }
      }
      g.restore();
    }
    this.tex.needsUpdate = true;
  }
  /** 버티는 정도(0~4)와 까닭 */
  private judge(): [number, string] {
    const { piece, lay, dir } = this;
    const w = X.why;
    if (piece === 0) return [1, w.resin];
    // 섬유만: 힘 받는 쪽으로 놓인 가닥이 있으면 수지만보다 잘 버틴다(수지로 묶은 것보다는 못하다)
    if (piece === 1) return lay === 0 && dir === 0 ? [3, w.fiber] : lay === 1 && dir !== 1 ? [2, w.fiber] : [0, w.loose];
    if (lay === 0) return dir === 0 ? [4, w.best] : dir === 1 ? [2, w.slant] : [1, w.side];
    if (lay === 1) return dir === 1 ? [2, w.wovenSlant] : [3, w.woven];
    return [2, w.short];
  }
  private pull(): void {
    if (this.mv.busy) return this.res?.set('info', UI.wait);
    if (this.asking) return this.res?.set('info', X.goalAsk);
    const [lv, why] = this.judge();
    this.whole();
    this.word = '';
    this.res?.set('info', X.pulling);
    const k1 = (lv + 0.6) / 4.6;
    this.mv.add(1.0 + lv * 0.35, (k) => {
      this.level = k1 * k;
      this.pose((this.piece === 0 ? 0.07 : 0.025) * k, 0, 0.25 + k1 * k);
    });
    this.mv.add(0.3, (k) => this.pose(0.02 * (1 - k), 0.12 * k, (0.25 + k1) * (1 - k)), () => {
      this.word = X.holds[lv]!;
      this.tried.add(this.piece === 0 ? '0' : `${this.piece}${this.lay}${this.dir}`);
      const extra = this.piece === 0 && this.dir ? ` ${X.resinDir}` : '';
      if (lv === 4) {
        if (this.easy) this.finish(`${why} ${X.done}`);
        else {
          this.asking = true;
          this.bad = -1;
          this.res?.set('', '');
        }
      } else this.res?.set('info', this.easy ? `${why}${extra} ${X.moreTry}` : X.moreTry);
      this.draw();
    });
    this.draw();
  }
  private answer(i: number): void {
    if (!this.asking) return;
    const q = X.ask;
    if (i === q.ok) {
      this.asking = false;
      this.finish(`${q.why[i]} ${X.done}`);
    } else {
      this.bad = i;
      this.res?.set('bad', q.why[i]!);
    }
    this.draw();
  }
  private draw(): void {
    if (!this.open) return;
    [this.piece, this.lay, this.dir].forEach((v, i) => this.ps[i]?.set(v));
    // 수지만 있는 시험편에는 놓을 섬유가 없다
    show(this.laySec, this.piece !== 0);
    show(this.ps[1]?.row ?? null, this.piece !== 0);
    this.todo(this.asking ? X.goalAsk : fill(X.goal, { 수: this.tried.size }));
    this.asker?.show(this.asking ? X.ask : null, -1, this.bad);
    blinkOnly([this.pullB], this.easy && !this.mv.busy && !this.done && !this.word ? this.pullB : null);
  }
  protected demoSteps(): [number, () => void][] {
    const put = (a: number, b: number, c: number) => (): void => {
      [this.piece, this.lay, this.dir] = [a, b, c];
      this.level = 0;
      this.word = '';
      this.whole();
      this.draw();
    };
    const go = (): void => this.pull();
    return [[0.4, put(0, 0, 0)], [1, go], [4.4, put(1, 0, 0)], [5, go], [8, put(2, 0, 2)], [8.6, go], [12, put(2, 0, 0)], [12.6, go], [17, () => this.answer(X.ask.ok)]];
  }
  tick(dt: number): void {
    this.mv.step(dt);
    if (!this.open) return;
    this.holdB?.set(clamp01(this.level), this.word, 'rgba(47,116,216,.7)');
  }
}

export function buildFiberLab(f: Frame): Part {
  const l = new FiberLabLab(f);
  l.mount({ dist: 2.3, h: 0.6, look: 0.4, notes: ['exp', X.note], bubbleY: 2.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
