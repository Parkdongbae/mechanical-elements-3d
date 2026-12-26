// ctrl-intro 「스스로 맞추는 기계」 — 왼쪽 세탁기는 여섯 불이 정한 차례대로 켜지고(시퀀스), 오른쪽 에어컨은 온도 막대가 목표 줄을 넘으면 바람을 내고 내려가면 멈춘다(피드백).
// 체험: 카드 다섯 장을 시퀀스 칸과 피드백 칸에 나누기. 보통은 이름만 보고 나누고 끝에 물음 하나.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, ease, el } from '../common';
import { INTRO, X_INTRO as X, fill } from '../data';
import { type Frame, Lab, DEV } from '../kit';
import { COL, TAU, box, cylX, cylY, cylZ, join, paint } from '../mech';
import { drumGeo, washerGeo } from './washer';

const WX = -0.62;
const AX = 0.42;
/** 여섯 걸음마다 걸리는 시간(초)과 통이 도는 빠르기 */
const STEP = 1.9;
const SPIN = [0, 0.5, 2.6, 2, 9, 0];
const GOAL = 0.5;

class IntroLab extends Lab {
  private drum: THREE.Mesh;
  private lamps: THREE.InstancedMesh;
  private water: THREE.Mesh;
  private fan: THREE.Mesh;
  private wind: THREE.Mesh;
  private col: THREE.Mesh;
  private light: THREE.Mesh;
  private clock = 0;
  /** 방 온도(0~1, 목표 0.5) */
  private temp = 0.72;
  private cooling = true;
  private fanW = 0;
  private card = -1;
  private put: boolean[] = [];
  private asked = false;
  private host: HTMLElement | null = null;
  private count: HTMLElement | null = null;
  private lit = -1;

  constructor(f: Frame) {
    super(f, INTRO, X);
    const M = f.c.M;
    // ── 세탁기: 몸통(앞이 트인 둥근 창) ──
    f.solid(washerGeo(), WX, 0, 0);
    this.drum = f.solid(drumGeo(), WX, 0.27, 0.04);
    // 물: 통 아래에 고인 물(활꼴)
    const seg = new THREE.Shape();
    seg.absarc(0, 0, 0.15, Math.PI * 1.13, Math.PI * 1.87, false);
    seg.closePath();
    this.water = new THREE.Mesh(new THREE.ExtrudeGeometry(seg, { depth: 0.16, bevelEnabled: false, curveSegments: 20 }), M.glass);
    this.water.position.set(WX, 0.27, -0.02);
    f.g.add(this.water);
    this.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 14, 10), new THREE.MeshBasicMaterial({ toneMapped: false }), 6);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 6; i++) {
      this.lamps.setMatrixAt(i, m4.makeTranslation(WX - 0.17 + i * 0.068, 0.535, 0.2));
      this.lamps.setColorAt(i, new THREE.Color(0x4a5568));
    }
    this.lamps.frustumCulled = false;
    f.g.add(this.lamps);

    // ── 에어컨: 세운 판에 단 몸통, 앞이 트여 날개 원통과 모터가 보인다 ──
    f.S(box(1.24, 0.03, 0.42, AX, 0.015, -0.02), M.navy);
    f.S(box(1.2, 0.95, 0.03, AX, 0.505, -0.2), M.paper);
    f.solid(
      join([
        paint(box(0.7, 0.02, 0.2, 0, 0.2, 0), COL.white),
        paint(box(0.7, 0.2, 0.012, 0, 0.1, -0.095), 0xcfd6de),
        ...[-1, 1].map((s) => paint(box(0.02, 0.2, 0.2, s * 0.35, 0.1, 0), COL.white)),
        paint(box(0.7, 0.05, 0.012, 0, 0.175, 0.095), COL.white),
        paint(box(0.012, 0.18, 0.16, -0.2, 0.09, 0), 0xcfd6de),
        paint(cylX(0.05, 0.1, -0.275, 0.09, 0, 24), COL.orange),
        paint(box(0.012, 0.03, 0.14, 0.3, 0.02, 0), COL.steel),
        // 제어 장치(판 위 작은 상자)와 모터·온도 센서를 잇는 전선 — 전류가 갔다가 돌아오게 두 가닥씩(닫힌 길)
        paint(box(0.17, 0.11, 0.05, 0.02, -0.26, -0.07), COL.navy),
        paint(box(0.236, 0.009, 0.009, -0.183, -0.28, -0.05), COL.red),
        paint(box(0.009, 0.351, 0.009, -0.2965, -0.109, -0.05), COL.red),
        paint(box(0.206, 0.009, 0.009, -0.168, -0.25, -0.05), COL.dark),
        paint(box(0.009, 0.321, 0.009, -0.2665, -0.094, -0.05), COL.dark),
        paint(box(0.17, 0.009, 0.009, 0.19, -0.248, -0.075), COL.red),
        paint(box(0.17, 0.009, 0.009, 0.19, -0.272, -0.075), COL.dark),
        // 온도 센서
        paint(cylZ(0.026, 0.03, 0.29, -0.26, -0.08, 20), COL.dark),
        paint(cylZ(0.015, 0.034, 0.29, -0.26, -0.078, 16), COL.green)
      ]),
      AX - 0.14,
      0.68,
      -0.06
    );
    const fg: THREE.BufferGeometry[] = [paint(cylX(0.01, 0.62, -0.05, 0, 0, 14), COL.steel)];
    for (let i = 0; i < 10; i++) fg.push(paint(box(0.46, 0.028, 0.004, 0.06, 0.05, 0).rotateX((i / 10) * TAU), i ? COL.blue : COL.gold));
    for (const x of [-0.165, 0.285]) fg.push(paint(cylX(0.064, 0.006, x, 0, 0, 28), COL.steel));
    this.fan = f.solid(join(fg), AX - 0.14, 0.77, -0.06);
    // 바람: 아래로 흐르는 파란 줄(켜졌을 때만)
    const w: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      w.push(paint(box(0.016, 0.1, 0.006, -0.12 + i * 0.075, 0, 0), 0x5aa8f0), paint(new THREE.ConeGeometry(0.02, 0.035, 8).rotateX(Math.PI).translate(-0.12 + i * 0.075, -0.065, 0), 0x5aa8f0));
    }
    this.wind = f.solid(join(w), AX - 0.14, 0.6, 0.02);
    // 온도 막대: 대롱 · 빨간 기둥 · 초록 목표 줄
    const TX = AX + 0.44;
    f.S(box(0.1, 0.72, 0.012, TX, 0.5, -0.178), M.steelDark);
    this.col = f.solid(paint(cylY(0.018, 1, 0, 0.5, 0, 18), COL.red), TX, 0.21, -0.15);
    f.solid(join([paint(new THREE.SphereGeometry(0.034, 20, 14), COL.red), paint(box(0.13, 0.012, 0.012, 0, 0.02 + 0.6 * GOAL, 0.012), COL.green)]), TX, 0.19, -0.145);
    this.light = f.solid(paint(new THREE.SphereGeometry(0.016, 14, 10), COL.gold), AX - 0.06, 0.445, -0.1);
    const B = X.labels;
    f.label(B.washer, WX, 0.69, 0.1);
    f.label(B.aircon, AX - 0.3, 1.02, -0.12);
    f.label(B.motor, AX - 0.55, 0.61, 0.06);
    f.label(B.ctrl, AX - 0.16, 0.31, -0.12);
    f.label(B.sensor, AX + 0.18, 0.31, -0.12);
    f.label(B.goal, TX + 0.13, 0.21 + 0.6 * GOAL, -0.12);
    DEV.report[INTRO.id] = () => ({ 걸음: this.lit, 온도: this.temp, 바람: this.cooling, 넣음: this.put.filter(Boolean).length, err: 0, low: 0.03 });
    this.reset();
    this.mount({ dist: 2.6, h: 0.62, look: 0.5, notes: ['simple'] });
  }
  protected build(p: ExpPanel): void {
    this.host = el('div');
    p.body.appendChild(this.host);
    this.count = el('p', 'ctl-count');
    p.body.appendChild(this.count);
  }
  protected closed(): void {
    this.host = this.count = null;
  }
  protected reset(): void {
    this.card = -1;
    this.put = X.cards.map(() => false);
    this.asked = false;
    this.draw();
  }
  private draw(): void {
    const h = this.host;
    if (!h) return;
    h.textContent = '';
    if (this.asked) {
      h.appendChild(el('p', 'ctl-tip', X.ask));
      const row = el('div', 'ctl-pick');
      X.answers.forEach((t, i) =>
        row.appendChild(
          btn(t, `ans${i}`, () => {
            this.hand();
            this.answer(i);
          }, '')
        )
      );
      h.appendChild(row);
    } else {
      const row = el('div', 'ctl-pick');
      X.cards.forEach((q, i) => {
        const b = btn('', `card${i}`, () => {
          this.hand();
          this.choose(i);
        }, this.put[i] ? 'done' : i === this.card ? 'sel' : '');
        b.style.flex = this.easy ? '1 1 45%' : '1 1 30%';
        b.appendChild(el('span', '', q.name));
        if (this.easy) {
          const s = el('small', '', q.hint);
          Object.assign(s.style, { display: 'block', fontWeight: '600', opacity: '.8', fontSize: '12px' });
          b.appendChild(s);
        }
        b.disabled = this.put[i]!;
        row.appendChild(b);
      });
      h.appendChild(row);
      const bins = el('div', 'ctl-bins');
      X.bins.forEach((t, k) => {
        const b = btn(t, `bin${k}`, () => {
          this.hand();
          this.drop(k === 1);
        }, '');
        b.appendChild(el('small', '', X.binSub[k]!));
        const got = X.cards.filter((q, i) => this.put[i] && q.fb === (k === 1)).map((q) => q.name);
        if (got.length) b.appendChild(el('small', '', got.join(' · ')));
        bins.appendChild(b);
      });
      h.appendChild(bins);
    }
    if (this.count) this.count.textContent = fill(X.count, { 수: this.put.filter(Boolean).length });
  }
  private choose(i: number): void {
    this.card = i;
    this.res?.set('', '');
    this.draw();
  }
  private drop(fb: boolean): void {
    const q = X.cards[this.card];
    if (!q) {
      this.res?.set('info', X.first);
      return;
    }
    if (q.fb !== fb) {
      this.res?.set('bad', fill(q.fb ? X.toFb : X.toSeq, { 이름: q.name }));
      return;
    }
    this.put[this.card] = true;
    this.card = -1;
    if (this.put.every(Boolean)) {
      if (this.easy) this.res?.set('ok', X.ok);
      else {
        this.asked = true;
        this.res?.set('', '');
      }
    } else this.res?.set('info', fill(X.good, { 이름: q.name }));
    this.draw();
  }
  private answer(i: number): void {
    this.res?.set(i ? 'ok' : 'bad', i ? X.okNormal : X.askBad);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [
      [0.5, () => this.choose(1)],
      [1.4, () => this.drop(false)],
      [5.2, () => this.drop(true)]
    ];
    let t = 7;
    X.cards.forEach((q, i) => {
      if (i === 1) return;
      out.push([t, () => this.choose(i)], [t + 0.8, () => this.drop(q.fb)]);
      t += 2.2;
    });
    if (!this.easy) out.push([t + 1.5, () => this.answer(1)]);
    return out;
  }
  tick(dt: number): void {
    this.clock += dt;
    const n = Math.floor(this.clock / STEP) % 6;
    if (n !== this.lit) {
      this.lit = n;
      for (let i = 0; i < 6; i++) this.lamps.setColorAt(i, new THREE.Color(i === n ? 0xffc93c : i < n ? 0x4fa868 : 0x4a5568));
      this.lamps.instanceColor!.needsUpdate = true;
    }
    this.drum.rotation.z -= SPIN[n]! * dt;
    this.water.visible = n >= 1 && n <= 3;
    // 에어컨: 방은 저절로 더워지고, 목표보다 뜨거우면 바람을 낸다
    if (this.temp > GOAL + 0.12) this.cooling = true;
    else if (this.temp < GOAL - 0.06) this.cooling = false;
    this.temp += (this.cooling ? -0.07 : 0.05) * dt;
    this.fanW = ease(this.fanW, this.cooling ? 11 : 0, dt, 2.5);
    this.fan.rotation.x += this.fanW * dt;
    this.wind.visible = this.cooling;
    this.wind.position.y = 0.61 - ((this.clock * 0.16) % 0.07);
    this.light.visible = this.cooling;
    this.col.scale.y = 0.6 * this.temp;
  }
}

export const buildIntro = (f: Frame): Lab => new IntroLab(f);
