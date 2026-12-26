// ctrl-flow 「인식 → 제어 → 구동 → 피드백」 — 뒤 판에 네 칸이 고리로 놓이고, 이은 화살표만 빛난다. 앞의 수레는 이은 대로만 움직인다.
// 고리를 닫으면: 재고(차이) → 정하고 → 차이의 1.25배만큼 움직이고 → 다시 재기를 되풀이해 목표에 닿는다(처음에는 지나쳤다가 되돌아온다).
// 고리가 열려 있으면 한 번만 움직이고 지나친 채 멈춘다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Arrow3, D_COLOR, btn, ease, el, tagSheet } from '../common';
import { FLOW, LOOP4, X_FLOW as X, fill } from '../data';
import { type Frame, Lab, addRow, DEV } from '../kit';
import { COL, TAU, box, cylX, cylY, cylZ, gearG, join, paint, ringG } from '../mech';

/** 네 칸 자리(왼쪽 위 → 오른쪽 위 → 오른쪽 아래 → 왼쪽 아래) */
const CY = 0.66;
const DX = 0.36;
const DY = 0.2;
const AT: [number, number][] = [
  [-DX, CY + DY],
  [DX, CY + DY],
  [DX, CY - DY],
  [-DX, CY - DY]
];
const TW = 0.36;
const TH = 0.22;
const PZ = -0.3;
const X0 = -0.95;
const GOAL = 0.42;
const GAIN = 1.25;
const PHASE = 0.62;
const TZ = 0.36;
const TY = 0.05;

class FlowLab extends Lab {
  /** 누른 차례(닫히면 [0,1,2,3,0]) */
  private seq: number[] = [];
  private x = X0;
  private to = X0;
  private run = false;
  private closed4 = false;
  private phase = 0;
  private t = 0;
  private arrows: Arrow3[];
  private tiles: THREE.InstancedMesh;
  private cart: THREE.Mesh;
  private wheels: THREE.Mesh[];
  private beam: THREE.Mesh;
  private on: THREE.Material;
  private off: THREE.Material;
  private host: HTMLElement | null = null;
  private now: HTMLElement | null = null;
  private key = '';
  private rest = 0;

  constructor(f: Frame) {
    super(f, FLOW, X);
    const M = f.c.M;
    // 뒤 판
    f.S(box(1.36, 0.88, 0.03, 0, CY - 0.02, PZ - 0.02), M.navy);
    f.S(box(1.42, 0.03, 0.2, 0, 0.215, PZ - 0.02), M.steelDark);
    for (const s of [-1, 1]) f.S(box(0.05, 0.2, 0.05, s * 0.55, 0.1, PZ - 0.02), M.steelDark);
    this.tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(TW, TH, 0.03), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 4);
    const m4 = new THREE.Matrix4();
    AT.forEach(([x, y], i) => {
      this.tiles.setMatrixAt(i, m4.makeTranslation(x, y, PZ + 0.012));
      this.tiles.setColorAt(i, new THREE.Color(0x5a7ab8));
    });
    this.tiles.frustumCulled = false;
    f.g.add(this.tiles);
    // 칸마다 하는 일을 보이는 작은 모형: 센서 · 제어 상자 · 모터 · 되돌아오는 고리
    const z = PZ + 0.045;
    const icon = (i: number, g: THREE.BufferGeometry): THREE.BufferGeometry => g.translate(AT[i]![0], AT[i]![1] + 0.03, z);
    const back = new THREE.TorusGeometry(0.036, 0.008, 10, 28, TAU * 0.78);
    f.solid(
      join([
        icon(0, join([paint(cylZ(0.042, 0.03, 0, 0, 0, 28), COL.dark), paint(cylZ(0.024, 0.038, 0, 0, 0, 24), COL.green), paint(cylZ(0.01, 0.042, 0.006, 0.007, 0, 14), COL.white)])),
        icon(1, join([paint(box(0.1, 0.072, 0.03, 0, 0, 0), COL.black), ...[-1, 0, 1].flatMap((k) => [-1, 1].map((s) => paint(box(0.012, 0.014, 0.012, k * 0.03, s * 0.042, 0), COL.steel))), paint(box(0.04, 0.03, 0.034, 0, 0, 0), COL.gold)])),
        icon(2, join([paint(cylX(0.034, 0.075, -0.02, 0, 0.006, 24), COL.blue), paint(cylX(0.007, 0.05, 0.04, 0, 0.006, 12), COL.steel), gearG(10, 0.0065, 0.012, { color: COL.orange, hub: 0.01, windows: 0 }).rotateY(Math.PI / 2).translate(0.058, 0, 0.006)])),
        icon(3, join([paint(back, COL.gold), paint(new THREE.ConeGeometry(0.019, 0.034, 14).rotateZ(0.35).translate(0.036 * Math.cos(TAU * 0.78) + 0.012, 0.036 * Math.sin(TAU * 0.78) - 0.004, 0).rotateZ(0), COL.gold)]))
      ])
    );
    LOOP4.forEach((t, i) => f.label(t, AT[i]![0], AT[i]![1] - 0.065, PZ + 0.035));
    this.on = new THREE.MeshStandardMaterial({ color: 0xffc93c, emissive: 0xffc93c, emissiveIntensity: f.c.bright ? 0.35 : 0.8, roughness: 0.5 });
    this.off = new THREE.MeshStandardMaterial({ color: 0x7c8aa4, roughness: 0.8 });
    this.arrows = AT.map(([x, y], i) => {
      const [u, v] = AT[(i + 1) % 4]!;
      const dx = Math.sign(Math.round((u - x) * 100));
      const dy = Math.sign(Math.round((v - y) * 100));
      const a = new Arrow3(this.off, 0.012);
      a.set(new THREE.Vector3(x + dx * (TW / 2 + 0.02), y + dy * (TH / 2 + 0.015), PZ + 0.03), new THREE.Vector3(u - dx * (TW / 2 + 0.02), v - dy * (TH / 2 + 0.015), PZ + 0.03));
      f.g.add(a.group);
      return a;
    });
    // 길과 목표 표시
    f.S(box(2.36, 0.03, 0.34, 0, 0.015, TZ), M.steelDark);
    for (const s of [-1, 1]) f.S(box(2.3, 0.02, 0.02, 0, 0.04, TZ + s * 0.09), M.steel);
    f.solid(join([paint(box(0.05, 0.012, 0.3, 0, 0.036, 0), COL.green), paint(cylY(0.007, 0.34, 0, 0.2, -0.13, 12), COL.steel), paint(box(0.11, 0.07, 0.006, 0.058, 0.335, -0.13), COL.green)]), GOAL, 0, TZ);
    // 수레: 가운데 센서가 바로 아래 목표 띠를 본다
    this.cart = f.solid(
      join([
        paint(box(0.24, 0.06, 0.15, 0, 0.07, 0), COL.orange),
        paint(box(0.2, 0.014, 0.13, 0, 0.107, 0), COL.white),
        paint(box(0.07, 0.045, 0.07, -0.05, 0.136, 0), COL.navy),
        paint(cylY(0.012, 0.07, 0.05, 0.149, 0, 14), COL.dark),
        paint(cylX(0.02, 0.05, 0.062, 0.19, 0, 18), COL.green),
        ...[-0.075, 0.075].map((x) => paint(cylZ(0.008, 0.2, x, 0.036, 0, 12), COL.steel))
      ]),
      X0,
      TY,
      TZ
    );
    this.wheels = [-0.075, 0.075].map(() => f.solid(join([-1, 1].flatMap((s) => [paint(cylZ(0.036, 0.022, 0, 0, s * 0.09, 24), COL.black), paint(box(0.05, 0.01, 0.025, 0, 0, s * 0.09), COL.gold), paint(ringG(0.03, 0.041, 0.006, s * 0.076), COL.steel)])), 0, TY + 0.036, TZ));
    this.beam = new THREE.Mesh(new THREE.BoxGeometry(1, 0.008, 0.008).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: 0xff7a5a, transparent: true, opacity: 0.75, depthWrite: false }));
    f.g.add(this.beam);
    f.label(X.labels.goal, GOAL + 0.19, 0.335, TZ - 0.13);
    // 수레 이름표는 수레와 함께 움직인다
    this.cart.add(tagSheet([{ text: X.labels.cart, pos: [-0.02, 0.27, 0], color: D_COLOR }], 0.05));
    DEV.report[FLOW.id] = () => ({ 차례: this.seq.slice(), 닫힘: this.closed4, 수레: this.x, 목표: GOAL, 차이: GOAL - this.x, 칸: this.run ? this.phase : -1, err: Math.abs(this.cart.position.x - this.x), low: TY });
    this.reset();
    this.mount({ dist: 2.6, h: 0.72, look: 0.5, notes: ['simple', 'exp'] });
  }
  protected build(p: ExpPanel): void {
    this.host = el('div');
    p.body.appendChild(this.host);
    this.now = el('p', 'ctl-count');
    p.body.appendChild(this.now);
    addRow(
      p.body,
      btn(X.go, 'go', () => {
        this.hand();
        this.go();
      }, 'mk-btn mk-btn-primary'),
      btn(X.undo, 'undo', () => {
        this.hand();
        this.seq.pop();
        this.home();
        this.res?.set('', '');
        this.show();
      })
    );
  }
  protected closed(): void {
    this.host = this.now = null;
  }
  protected reset(): void {
    this.seq = this.open ? [] : [0, 1, 2, 3, 0];
    this.home();
    this.show();
  }
  /** 수레를 처음 자리로 */
  private home(): void {
    this.run = false;
    this.x = this.to = X0;
    this.phase = 0;
    this.t = 0;
    this.closed4 = this.seq.length === 5;
  }
  private show(): void {
    this.paintArrows();
    if (this.now) {
      const names = this.seq.slice(0, 4).map((i) => LOOP4[i]!).join(' → ');
      this.now.textContent = fill(X.now, { 글: this.seq.length ? (this.closed4 ? fill(X.back, { 글: names }) : names) : X.none });
    }
    const h = this.host;
    if (!h) return;
    h.textContent = '';
    const row = el('div', 'ctl-pick');
    const next = this.seq.length < 5 ? this.seq.length % 4 : -1;
    for (const i of this.easy ? [0, 1, 2, 3] : [2, 0, 3, 1]) {
      const b = btn(
        this.easy ? LOOP4[i]! : X.does[i]!,
        `tile${i}`,
        () => {
          this.hand();
          this.press(i);
        },
        this.seq.includes(i) ? 'good' : ''
      );
      b.style.flex = '1 1 45%';
      if (this.easy && i === next) b.classList.add('ctl-blink');
      row.appendChild(b);
    }
    h.appendChild(row);
  }
  private paintArrows(): void {
    // 화살표 i 는 칸 i → i+1. 칸을 둘 눌러야 그 사이 화살표가 이어진다
    this.arrows.forEach((a, i) => a.group.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).material = this.seq.length > i + 1 ? this.on : this.off) : null)));
  }
  private press(i: number): void {
    const n = this.seq.length;
    if (n >= 5) return;
    const want = n % 4;
    if (i !== want) {
      if (n === 0) this.res?.set('bad', X.notStart);
      else if (n === 3 && i === 0) this.res?.set('bad', X.noFeed);
      else this.res?.set('bad', fill(X.order, { 앞: this.name(this.seq[n - 1]!), 뒤: this.name(i) }));
      return;
    }
    this.seq.push(i);
    this.home();
    this.res?.set(this.closed4 ? 'info' : '', this.closed4 ? X.closed : '');
    this.show();
  }
  private name(i: number): string {
    return LOOP4[i]!;
  }
  private go(): void {
    if (this.seq.length < 3) {
      this.res?.set('bad', X.missing);
      return;
    }
    this.home();
    this.run = true;
    this.res?.set('', '');
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    [0, 1, 2, 3].forEach((i, k) => out.push([0.6 + k * 0.7, () => this.press(i)]));
    out.push([4, () => this.go()], [9, () => this.press(0)], [10.2, () => this.go()]);
    return out;
  }
  tick(dt: number): void {
    if (!this.open && !this.run) {
      this.rest += dt;
      if (this.rest > 2.5) {
        this.rest = 0;
        this.home();
        this.run = true;
      }
    }
    const px = this.x;
    this.x = ease(this.x, this.to, dt, 5.5);
    if (Math.abs(this.x - this.to) < 0.0006) this.x = this.to;
    if (this.run) {
      this.t += dt;
      if (this.t > PHASE * (this.phase === 2 ? 1.7 : 1)) {
        this.t = 0;
        this.advance();
      }
    }
    this.cart.position.x = this.x;
    this.wheels.forEach((w, i) => {
      w.position.x = this.x + (i ? 0.075 : -0.075);
      w.rotation.z -= (this.x - px) / 0.036;
    });
    // 재는 빛줄기: 인식과 피드백 때 수레 센서에서 목표까지
    const look = this.run && (this.phase === 0 || this.phase === 3);
    this.beam.visible = look && Math.abs(GOAL - this.x) > 0.02;
    this.beam.position.set(this.x + 0.06, TY + 0.19, TZ);
    this.beam.scale.x = GOAL - this.x - 0.06 || 0.001;
    const k = `${this.run ? this.phase : -1}|${this.seq.length}`;
    if (k !== this.key) {
      this.key = k;
      for (let i = 0; i < 4; i++) this.tiles.setColorAt(i, new THREE.Color(this.run && this.phase === i ? 0xffc93c : this.seq.includes(i) ? 0x3f9a68 : 0x5a7ab8));
      this.tiles.instanceColor!.needsUpdate = true;
    }
  }
  private advance(): void {
    const p = this.phase;
    if (p === 1) this.to = this.x + GAIN * (GOAL - this.x);
    // 이은 데까지만 간다
    if (!this.closed4 && p + 1 >= this.seq.length) {
      this.run = false;
      this.res?.set('bad', this.seq.length < 4 ? X.noFeed : X.open);
      return;
    }
    if (p === 3 && Math.abs(GOAL - this.x) < 0.012) {
      this.run = false;
      this.rest = 0;
      if (this.open) this.res?.set('ok', X.ok);
      return;
    }
    this.phase = (p + 1) % 4;
  }
}

export const buildFlow = (f: Frame): Lab => new FlowLab(f);
