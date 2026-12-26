// ctrl-sequence 「순서대로 움직이기」 — 앞이 트인 세탁기와 순서판. 세탁기는 순서판의 칸을 왼쪽부터 하나씩 그대로 따른다(재지 않는다).
// 가운데 네 칸의 순서를 바꿔 돌린다. 물·빨래·헹굼의 앞뒤가 어긋나면 그 칸에서 멈추고 까닭을 알려 준다. 보통은 맞춘 뒤 수도를 잠그고 돌려, 물이 없어도 다음 칸으로 넘어가는 것을 본다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { Board, btn, canvasTex, el } from '../common';
import { SEQUENCE, X_SEQ as X, fill } from '../data';
import { type Frame, Lab, addRow, DEV } from '../kit';
import { COL, box, cylX, cylY, join, paint } from '../mech';
import { drumGeo, washerGeo } from '../a/washer';

const WX = -0.55;
const K = 1.18;
const STEP = 2.1;
/** 칸 번호: 1 물 받기 2 빨래 3 헹굼 4 탈수 */
const EASY = [1, 2, 4, 3];
const NORMAL = [4, 3, 2, 1];
const RIGHT = [1, 2, 3, 4];
const SPIN: Record<number, number> = { 2: 2.6, 3: 2, 4: 10 };

class SequenceLab extends Lab {
  private order = [...RIGHT];
  /** 돌리는 중인 칸(0~5) · 그 칸에서 흐른 시간 */
  private at = -1;
  private t = 0;
  private tapOff = false;
  private solved = false;
  private water = 0;
  private wet = false;
  private washed = false;
  private spun = false;
  private stopped = false;
  private drum: THREE.Mesh;
  private pool: THREE.Mesh;
  private stream: THREE.Mesh;
  private knob: THREE.Mesh;
  private board: Board;
  private tex: THREE.CanvasTexture;
  private list: HTMLElement | null = null;
  private dryB: HTMLButtonElement | null = null;
  private w = 0;
  private wait = 0;

  constructor(f: Frame) {
    super(f, SEQUENCE, X);
    const M = f.c.M;
    f.S(box(2.2, 0.03, 0.66, 0, 0.015, 0), M.navy);
    const g = new THREE.Group();
    g.position.set(WX, 0.03, 0);
    g.scale.setScalar(K);
    f.g.add(g);
    const put = (geo: THREE.BufferGeometry, x = 0, y = 0, z = 0): THREE.Mesh => {
      const m = new THREE.Mesh(geo, M.vc);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    put(washerGeo());
    this.drum = put(drumGeo(), 0, 0.27, 0.04);
    const seg = new THREE.Shape();
    seg.absarc(0, 0, 0.15, Math.PI * 1.13, Math.PI * 1.87, false);
    seg.closePath();
    this.pool = new THREE.Mesh(new THREE.ExtrudeGeometry(seg, { depth: 0.16, bevelEnabled: false, curveSegments: 20 }), M.glass);
    this.pool.position.set(0, 0.27, -0.02);
    g.add(this.pool);
    // 수도: 뒤 기둥 → 꼭지 → 세탁기 위 물받이. 물은 위에서 아래로 떨어진다
    const top = 0.03 + 0.61 * K;
    const TX = WX + 0.17;
    f.S(box(0.04, top + 0.26, 0.04, TX, (top + 0.26) / 2 + 0.03, -0.27), M.steelDark);
    f.solid(
      join([
        paint(box(0.036, 0.03, 0.29, TX, top + 0.24, -0.14), COL.steel),
        paint(cylY(0.018, 0.07, TX, top + 0.2, 0.0, 18), COL.steel),
        paint(cylY(0.022, 0.012, TX, top + 0.166, 0.0, 18), COL.brass),
        ...[-1, 1].map((s) => paint(box(0.012, 0.045, 0.11, TX + s * 0.055, top + 0.024, 0), COL.blue)),
        ...[-1, 1].map((s) => paint(box(0.122, 0.045, 0.012, TX, top + 0.024, s * 0.055), COL.blue)),
        paint(box(0.1, 0.006, 0.1, TX, top + 0.005, 0), COL.navy)
      ])
    );
    this.knob = f.solid(join([paint(cylY(0.007, 0.03, 0, 0.015, 0, 10), COL.steel), paint(cylX(0.012, 0.11, 0, 0.034, 0, 14), COL.red)]), TX, top + 0.255, -0.04);
    this.tex = canvasTex(32, 64, (q) => {
      q.fillStyle = '#7fc4ea';
      q.fillRect(0, 0, 32, 64);
      for (let i = 0; i < 9; i++) {
        q.fillStyle = i % 2 ? 'rgba(255,255,255,.75)' : 'rgba(60,140,200,.6)';
        q.fillRect((i * 11) % 28, (i * 23) % 64, 4, 14);
      }
    });
    this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping;
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.15, 14, 1, true), new THREE.MeshStandardMaterial({ map: this.tex, transparent: true, opacity: 0.88, roughness: 0.2 }));
    this.stream.position.set(TX, top + 0.085, 0);
    f.g.add(this.stream);
    // 순서판
    this.board = new Board(1024, 640, 1.12, 0.7, (q, w, h) => this.draw(q, w, h));
    this.board.mesh.position.set(0.52, 0.56, -0.06);
    f.g.add(this.board.mesh);
    f.S(box(1.18, 0.76, 0.024, 0.52, 0.56, -0.075), M.navy);
    for (const s of [-1, 1]) f.S(box(0.04, 0.2, 0.04, 0.52 + s * 0.45, 0.11, -0.08), M.steelDark);
    const B = X.labels;
    f.label(B.drum, WX - 0.05, 0.045 + 0.62 * K, 0.24);
    f.label(B.tap, TX + 0.13, top + 0.27, 0.0);
    f.label(B.board, 0.52, 0.99, -0.04);
    DEV.report[SEQUENCE.id] = () => ({ 순서: this.order.slice(), 칸: this.at, 물: this.water, 수도잠금: this.tapOff, 통: this.drum.rotation.z, err: 0, low: 0.03 });
    this.reset();
    this.mount({ dist: 2.45, h: 0.55, look: 0.52 });
  }
  private get steps(): number[] {
    return [0, ...this.order, 5];
  }
  protected build(p: ExpPanel): void {
    this.list = el('div', 'ctl-order');
    p.body.appendChild(this.list);
    this.dryB = btn(X.tap, 'dry', () => {
      this.hand();
      this.runDry();
    });
    addRow(
      p.body,
      btn(X.run, 'run', () => {
        this.hand();
        this.run(false);
      }, 'mk-btn mk-btn-primary'),
      this.dryB
    );
  }
  protected closed(): void {
    this.list = null;
    this.dryB = null;
  }
  protected reset(): void {
    this.order = [...(this.open ? (this.easy ? EASY : NORMAL) : RIGHT)];
    this.solved = false;
    if (this.dryB) this.dryB.style.display = this.easy ? 'none' : '';
    this.halt();
    this.rows();
  }
  private halt(): void {
    this.at = -1;
    this.t = 0;
    this.water = 0;
    this.wet = this.washed = this.spun = this.stopped = this.tapOff = false;
    this.board.redraw();
  }
  private rows(): void {
    const l = this.list;
    if (!l) return;
    l.textContent = '';
    this.steps.forEach((s, i) => {
      const r = el('div', i === 0 || i === 5 ? 'fix' : '');
      if (i === this.at) r.classList.add('on');
      r.append(el('span', '', String(i + 1)), el('span', '', X.steps[s]!));
      if (i > 0 && i < 5) {
        const mk = (d: number): HTMLButtonElement => {
          const b = btn(d < 0 ? '▲' : '▼', `${d < 0 ? 'up' : 'down'}${i}`, () => {
            this.hand();
            this.swap(i - 1, i - 1 + d);
          }, '');
          b.setAttribute('aria-label', fill(d < 0 ? X.up : X.down, { 칸: X.steps[s]! }));
          b.disabled = i - 1 + d < 0 || i - 1 + d > 3;
          return b;
        };
        r.append(mk(-1), mk(1));
      }
      l.appendChild(r);
    });
  }
  private swap(a: number, b: number): void {
    if (b < 0 || b > 3) return;
    [this.order[a], this.order[b]] = [this.order[b]!, this.order[a]!];
    this.solved = false;
    this.res?.set('', '');
    this.halt();
    this.rows();
  }
  private run(off: boolean): void {
    this.halt();
    this.res?.set('', '');
    this.tapOff = off;
    this.at = 0;
    this.board.redraw();
    this.rows();
  }
  private runDry(): void {
    if (!this.solved) {
      this.res?.set('info', X.needOrder);
      return;
    }
    this.run(true);
  }
  /** 칸에 들어설 때 앞뒤가 맞는지 */
  private wrong(s: number): string {
    if (s === 2 && !this.wet) return X.noWater;
    if (s === 3) {
      if (this.spun) return X.spinFirst;
      if (!this.wet) return X.noWater;
      if (!this.washed) return X.rinseFirst;
    }
    if (s === 4 && !this.washed) return X.spinEarly;
    return '';
  }
  protected demoSteps(): [number, () => void][] {
    const run = (o: number[], off = false) => (): void => {
      this.order = [...o];
      this.run(off);
    };
    const out: [number, () => void][] = [
      [0.5, run(EASY)],
      [14, run(RIGHT)]
    ];
    if (!this.easy) out.push([28.5, () => this.run(true)]);
    return out;
  }
  tick(dt: number): void {
    if (!this.open && this.at < 0) {
      this.wait += dt;
      if (this.wait > 1.5) {
        this.wait = 0;
        this.at = 0;
        this.board.redraw();
      }
    }
    const s = this.at >= 0 ? this.steps[this.at]! : -1;
    const run = this.at >= 0 && !this.stopped;
    const pour = run && !this.tapOff && (s === 1 || (s === 3 && this.t < 0.7));
    this.stream.visible = pour;
    this.knob.rotation.y = this.tapOff ? Math.PI / 2 : 0;
    if (pour) this.tex.offset.y += dt * 2.4;
    if (pour) this.water = Math.min(1, this.water + dt / 1.5);
    if (run && s === 4) this.water = Math.max(0, this.water - dt / 0.8);
    this.pool.visible = this.water > 0.04;
    this.pool.scale.set(1, 0.4 + 0.6 * this.water, 1);
    this.pool.position.y = 0.27 - 0.15 * 0.6 * (1 - this.water);
    const want = run ? (SPIN[s] ?? 0) : 0;
    this.w += (want - this.w) * (1 - Math.exp(-dt * 3));
    this.drum.rotation.z -= this.w * dt;
    if (!run) return;
    this.t += dt;
    if (this.t < STEP) return;
    // 이 칸이 끝났다
    if (s === 1 && !this.tapOff) this.wet = true;
    if (s === 2) this.washed = true;
    if (s === 4) {
      this.spun = true;
      this.wet = false;
    }
    this.t = 0;
    if (this.at >= 5) {
      this.finish();
      return;
    }
    this.at++;
    // 순서가 어긋난 칸에서 멈춘다(수도를 잠갔을 때는 세탁기가 모르므로 그대로 넘어간다)
    const bad = this.open && !this.tapOff ? this.wrong(this.steps[this.at]!) : '';
    if (bad) {
      this.stopped = true;
      this.res?.set('bad', bad);
    }
    this.board.redraw();
    this.rows();
  }
  private finish(): void {
    const dry = this.tapOff;
    this.at = -1;
    this.wet = this.washed = this.spun = false;
    this.water = 0;
    this.board.redraw();
    this.rows();
    if (!this.open) return;
    if (dry) this.res?.set('ok', X.dry);
    else {
      this.solved = true;
      this.res?.set(this.easy ? 'ok' : 'info', this.easy ? X.ok : X.goodRun);
    }
  }
  /** 순서판: 여섯 칸을 두 줄로, 차례 화살표와 지금 칸 */
  private draw(g: CanvasRenderingContext2D, w: number, h: number): void {
    const k = this.f.c.bright ? 1 : 0.8;
    g.fillStyle = '#16233f';
    g.fillRect(0, 0, w, h);
    const bw = 270;
    const bh = 200;
    this.steps.forEach((s, i) => {
      const cx = 60 + bw / 2 + (i % 3) * (bw + 47);
      const cy = 80 + bh / 2 + Math.floor(i / 3) * (bh + 80);
      const on = i === this.at;
      const past = this.at >= 0 && i < this.at;
      g.fillStyle = on ? (this.stopped ? '#ff8a70' : '#ffd23c') : past ? '#3f8a5c' : '#2d4775';
      roundRect(g, cx - bw / 2, cy - bh / 2, bw, bh, 22);
      g.fill();
      g.fillStyle = on ? '#1c1606' : `rgba(238,243,251,${k})`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `800 40px ${FONT}`;
      g.fillText(String(i + 1), cx, cy - 52);
      g.font = `900 62px ${FONT}`;
      g.fillText(X.steps[s]!, cx, cy + 24);
      g.fillStyle = '#8fb0ec';
      if (i % 3 < 2) {
        g.beginPath();
        g.moveTo(cx + bw / 2 + 8, cy - 18);
        g.lineTo(cx + bw / 2 + 38, cy);
        g.lineTo(cx + bw / 2 + 8, cy + 18);
        g.fill();
      }
    });
    // 첫 줄 끝 → 둘째 줄 처음
    g.strokeStyle = g.fillStyle = '#8fb0ec';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(829, 284);
    g.lineTo(829, 320);
    g.lineTo(195, 320);
    g.lineTo(195, 338);
    g.stroke();
    g.beginPath();
    g.moveTo(175, 334);
    g.lineTo(215, 334);
    g.lineTo(195, 356);
    g.fill();
  }
}

export const buildSequence = (f: Frame): Lab => new SequenceLab(f);
