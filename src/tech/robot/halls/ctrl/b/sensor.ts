// ctrl-sensor 「기계의 감각」 — 뒤에서 본 운반 차량(차의 왼쪽 = 보는 사람의 왼쪽). 앞에 내민 막대에 바닥 센서 셋, 지붕 앞에 앞 센서. 센서가 검은 선 위에 있으면 지붕의 같은 자리 불이 켜진다.
// 쉬움: 차를 옆으로 옮겨 목표와 같은 불 모양 만들기. 보통: 선을 덮개로 가리고 불빛만 보고 선이 어느 쪽인지 맞히기. 불은 늘 센서와 선 사이의 거리로만 정한다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { B_COLOR, btn, clamp, ease, el, tagSheet } from '../common';
import { SENSOR, X_SENSOR as X, fill } from '../data';
import { type Frame, Lab, addRow, DEV } from '../kit';
import { COL, box, cylX, cylY, cylZ, join, paint, ringG } from '../mech';

/** 센서 사이 · 선 반 너비 · 센서 막대 자리 */
const GAP = 0.17;
const HALF = 0.088;
const ZS = -0.26;
const STEP = 0.0425;
const MAX = 0.34;
const FLOOR = 0.03;
/** 덮개 윗면(바닥에서) */
const COVER_TOP = 0.198;
/** 쉬움 목표 차례(0 왼쪽 1 가운데 2 오른쪽) · 보통에서 선이 놓이는 자리 */
const GOALS = [2, 0, 1];
const HIDE = [0, 2, 1, 2, 0, 1];

class SensorLab extends Lab {
  private car = new THREE.Group();
  private lines = new THREE.Group();
  private rear: THREE.Mesh;
  private cover: THREE.Mesh;
  private crate: THREE.Mesh;
  private lamps: THREE.InstancedMesh;
  private beams: THREE.Mesh[];
  private front: THREE.Mesh;
  private wheels: THREE.Mesh[] = [];
  private x = 0;
  private to = 0;
  private lineX = 0;
  private lineTo = 0;
  private boxOn = false;
  private n = 0;
  private turn = 0;
  private see = [false, false, false, false];
  private key = '';
  private host: HTMLElement | null = null;
  private goalT: HTMLElement | null = null;
  private countT: HTMLElement | null = null;
  private boxB: HTMLButtonElement | null = null;
  private idle = 0;

  constructor(f: Frame) {
    super(f, SENSOR, X);
    const M = f.c.M;
    f.S(box(2.04, FLOOR, 1.74, 0, FLOOR / 2, 0), M.paper);
    // 검은 선(앞쪽 · 뒤쪽) — 바닥에 칠한 얇은 판
    f.g.add(this.lines);
    const ink = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.9 });
    const strip = (z0: number, z1: number): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, z1 - z0).rotateX(-Math.PI / 2), ink);
      m.position.set(0, FLOOR + 0.003, (z0 + z1) / 2);
      m.receiveShadow = true;
      this.lines.add(m);
      return m;
    };
    strip(-0.86, -0.1);
    this.rear = strip(-0.1, 0.86);

    // ── 차 ──
    f.g.add(this.car);
    this.car.position.set(0, FLOOR, 0);
    const add = (geo: THREE.BufferGeometry, x = 0, y = 0, z = 0): THREE.Mesh => {
      const m = new THREE.Mesh(geo, M.vc);
      m.position.set(x, y, z);
      m.castShadow = true;
      this.car.add(m);
      return m;
    };
    const b: THREE.BufferGeometry[] = [
      paint(box(0.4, 0.07, 0.46, 0, 0.115, 0.17), COL.blue),
      paint(box(0.44, 0.022, 0.5, 0, 0.162, 0.17), COL.white),
      paint(box(0.4, 0.05, 0.012, 0, 0.115, 0.406), COL.navy),
      // 앞으로 내민 센서 막대
      ...[-1, 1].map((s) => paint(box(0.03, 0.022, 0.24, s * 0.1, 0.105, -0.16), COL.dark)),
      paint(box(GAP * 2 + 0.1, 0.026, 0.06, 0, 0.105, ZS), COL.navy),
      ...[-1, 0, 1].map((k) => paint(cylY(0.022, 0.035, k * GAP, 0.078, ZS, 18), COL.dark)),
      // 지붕 불빛 받침(센서와 같은 자리) — 뒤에서 잘 보이게 비스듬히
      paint(box(GAP * 2 + 0.12, 0.024, 0.09, 0, 0.187, 0.3), COL.dark),
      // 앞 센서 기둥
      paint(cylY(0.014, 0.13, 0, 0.235, -0.02, 14), COL.dark),
      paint(box(0.09, 0.05, 0.05, 0, 0.315, -0.025), COL.navy),
      ...[-1, 1].map((s) => paint(cylZ(0.013, 0.02, s * 0.022, 0.315, -0.055, 14), COL.black)),
      // 앞 굴림 바퀴
      paint(new THREE.SphereGeometry(0.036, 18, 12).translate(0, 0.036, -0.03), COL.steel),
      paint(cylY(0.028, 0.03, 0, 0.075, -0.03, 16), COL.dark),
      paint(cylX(0.012, 0.46, 0, 0.07, 0.26, 14), COL.steel)
    ];
    add(join(b));
    const wheel = (): THREE.BufferGeometry => join([paint(ringG(0.045, 0.07, 0.04), COL.black), paint(cylZ(0.046, 0.032, 0, 0, 0, 24), COL.steel), ...[0, 1, 2].map((i) => paint(box(0.086, 0.012, 0.036, 0, 0, 0).rotateZ((i / 3) * Math.PI), i ? COL.dark : COL.red))]).rotateY(Math.PI / 2);
    for (const s of [-1, 1]) this.wheels.push(add(wheel(), s * 0.245, 0.07, 0.26));
    this.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 18, 12), new THREE.MeshBasicMaterial({ toneMapped: false }), 4);
    const m4 = new THREE.Matrix4();
    [-1, 0, 1].forEach((k, i) => this.lamps.setMatrixAt(i, m4.makeTranslation(k * GAP, 0.208, 0.3)));
    this.lamps.setMatrixAt(3, m4.makeTranslation(0, 0.358, -0.025));
    for (let i = 0; i < 4; i++) this.lamps.setColorAt(i, new THREE.Color(0x4a5568));
    this.lamps.frustumCulled = false;
    this.car.add(this.lamps);
    // 적외선이 닿는 자리를 보이는 빛기둥
    const bm = new THREE.MeshBasicMaterial({ color: 0xff7a5a, transparent: true, opacity: 0.38, depthWrite: false });
    this.beams = [-1, 0, 1].map((k) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.026, 0.056, 16, 1, true).translate(k * GAP, 0.032, ZS), bm);
      this.car.add(m);
      return m;
    });
    this.front = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.012, 0.64, 18, 1, true).rotateX(-Math.PI / 2).translate(0, 0.315, -0.385), bm);
    this.car.add(this.front);
    const B = X.labels;
    const tags = tagSheet(
      [
        { text: B.l, pos: [-0.4, 0.215, 0.33], color: B_COLOR },
        { text: B.c, pos: [0, 0.272, 0.33], color: B_COLOR },
        { text: B.r, pos: [0.4, 0.215, 0.33], color: B_COLOR },
        { text: B.front, pos: [0, 0.44, -0.02], color: B_COLOR }
      ],
      0.042
    );
    this.car.add(tags);
    // 덮개: 앞쪽 바닥과 선을 가린다(센서 막대는 그 아래에서 움직인다)
    this.cover = f.solid(join([paint(box(1.7, 0.016, 0.72, 0, 0.19, -0.5), COL.teal), ...[-1, 1].map((s) => paint(box(0.016, 0.182, 0.72, s * 0.842, 0.091, -0.5), COL.teal)), paint(box(1.7, 0.182, 0.016, 0, 0.091, -0.852), COL.teal), paint(box(1.7, 0.07, 0.012, 0, 0.163, -0.146), COL.gold)]), 0, FLOOR, 0);
    this.crate = f.solid(join([paint(box(0.34, 0.4, 0.13, 0, 0.2, 0), COL.wood), ...[-1, 1].map((s) => paint(box(0.35, 0.03, 0.14, 0, 0.2 + s * 0.17, 0), COL.woodDark))]), 0, FLOOR, -0.8);
    // 선 이름표는 선과 함께 옮기고, 선을 덮으면 함께 감춘다
    this.rear.add(tagSheet([{ text: B.line, pos: [0.24, 0.05, 0.36], color: B_COLOR }], 0.05));
    DEV.report[SENSOR.id] = () => ({ 차: this.x, 선: this.lineX, 불: this.see.slice(), 앞상자: this.boxOn, 맞힘: this.n, err: this.see.slice(0, 3).some((v, i) => v !== Math.abs(this.x + (i - 1) * GAP - this.lineX) <= HALF) ? 1 : 0, low: FLOOR });
    this.reset();
    this.mount({ dist: 2.25, h: 1.25, look: 0.12, notes: ['simple', 'exp'] });
  }
  protected build(p: ExpPanel): void {
    this.host = el('div');
    p.body.appendChild(this.host);
    this.boxB = btn(X.box, 'box', () => {
      this.hand();
      this.toggleBox();
    });
    addRow(p.body, this.boxB);
  }
  protected closed(): void {
    this.host = this.goalT = this.countT = null;
    this.boxB = null;
  }
  protected reset(): void {
    this.n = 0;
    this.turn = 0;
    this.boxOn = false;
    if (this.boxB) this.boxB.textContent = X.box;
    this.controls();
    if (!this.open) {
      this.to = 0;
      this.lineX = this.lineTo = 0;
    } else if (this.easy) {
      this.lineX = this.lineTo = 0;
      this.to = -MAX;
    } else {
      this.to = 0;
      this.hideLine();
      this.lineX = this.lineTo;
    }
    this.texts();
  }
  /** 보통: 다음 자리에 선을 숨긴다 */
  private hideLine(): void {
    this.lineTo = (HIDE[this.turn % HIDE.length]! - 1) * GAP + [0.02, -0.015, 0.01, -0.02][this.turn % 4]!;
  }
  private controls(): void {
    const h = this.host;
    if (!h) return;
    h.textContent = '';
    this.goalT = el('p', 'ctl-tip');
    h.appendChild(this.goalT);
    if (this.easy) {
      const mv = (d: number) => (): void => {
        this.hand();
        this.to = clamp(this.to + d * STEP, -MAX, MAX);
        this.res?.set('', '');
      };
      addRow(h, btn(X.left, 'left', mv(-1)), btn(X.right, 'right', mv(1)));
      addRow(
        h,
        btn(X.check, 'check', () => {
          this.hand();
          this.check();
        }, 'mk-btn mk-btn-primary')
      );
    } else {
      const row = el('div', 'ctl-pick');
      X.sides.forEach((t, i) =>
        row.appendChild(
          btn(t, `side${i}`, () => {
            this.hand();
            this.guess(i);
          }, '')
        )
      );
      h.appendChild(row);
    }
    this.countT = el('p', 'ctl-count');
    h.appendChild(this.countT);
  }
  private texts(): void {
    if (this.goalT) this.goalT.textContent = this.easy ? fill(X.goal, { 센서: X.names[GOALS[Math.min(2, this.n)]!]! }) : X.ask;
    if (this.countT) this.countT.textContent = fill(X.count, { 수: this.n });
  }
  /** 목표 자리에서 불을 셈한다(움직이는 중이어도 멈출 자리 기준) */
  private lit(x: number, line: number): boolean[] {
    return [-1, 0, 1].map((k) => Math.abs(x + k * GAP - line) <= HALF);
  }
  private check(): void {
    if (this.n >= 3) return;
    const on = this.lit(this.to, this.lineTo);
    this.x = this.to;
    const list = on.flatMap((v, i) => (v ? [i] : []));
    const goal = GOALS[this.n]!;
    if (!list.length) this.res?.set('bad', X.noneOn);
    else if (list.length > 1) this.res?.set('bad', X.twoOn);
    else if (list[0] !== goal) this.res?.set('bad', fill(X.otherOn, { 센서: X.names[list[0]!]! }));
    else {
      this.n++;
      this.res?.set(this.n >= 3 ? 'ok' : 'info', this.n >= 3 ? X.ok : fill(X.good, { 센서: X.names[goal]! }));
    }
    this.texts();
  }
  private guess(i: number): void {
    if (this.n >= 3) return;
    const at = this.lit(this.x, this.lineTo).indexOf(true);
    const good = i === at;
    if (good) this.n++;
    if (good) this.res?.set(this.n >= 3 ? 'ok' : 'info', this.n >= 3 ? X.ok : fill(X.good, { 센서: X.names[at]! }));
    else this.res?.set('bad', fill(X.wrong, { 센서: X.names[at]!, 쪽: X.sides[at]! }));
    if (this.n < 3) {
      this.turn++;
      this.hideLine();
      this.lineX = this.lineTo;
    }
    this.texts();
  }
  private toggleBox(): void {
    this.boxOn = !this.boxOn;
    if (this.boxB) this.boxB.textContent = this.boxOn ? X.unbox : X.box;
    this.res?.set('info', this.boxOn ? X.boxOn : X.boxOff);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    if (this.easy) {
      const go = (x: number) => (): void => {
        this.to = x;
        this.res?.set('', '');
      };
      out.push([0.5, () => this.check()], [3, go(-GAP)], [4.4, () => this.check()], [7, go(GAP)], [9, () => this.check()], [11.5, go(0)], [13, () => this.check()]);
      out.push([17, () => this.toggleBox()], [20, () => this.toggleBox()]);
    } else {
      const see = (): number => this.lit(this.x, this.lineTo).indexOf(true);
      out.push([1, () => this.guess((see() + 1) % 3)], [5, () => this.guess(see())], [8.5, () => this.guess(see())], [12, () => this.guess(see())]);
    }
    return out;
  }
  tick(dt: number): void {
    if (!this.open) {
      this.idle += dt;
      this.to = MAX * Math.sin(this.idle * 0.55);
      this.boxOn = this.idle % 12 > 8;
    }
    this.x = ease(this.x, this.to, dt, 6);
    if (Math.abs(this.x - this.to) < 0.0004) this.x = this.to;
    this.lineX = this.lineTo;
    const hidden = this.open && !this.easy;
    this.car.position.x = this.x;
    this.lines.position.x = this.lineX;
    this.rear.visible = !hidden;
    this.cover.visible = hidden;
    this.crate.visible = this.front.visible = this.boxOn;
    // 덮개가 있으면 상자는 덮개 위에 놓인다(덮개를 뚫고 서지 않게)
    this.crate.position.set(this.x, FLOOR + (hidden ? COVER_TOP : 0), -0.78);
    this.see = [...this.lit(this.x, this.lineX), this.boxOn];
    const k = this.see.map(Number).join('');
    if (k !== this.key) {
      this.key = k;
      this.see.forEach((v, i) => this.lamps.setColorAt(i, new THREE.Color(v ? 0xff4a2c : 0x59657a)));
      this.lamps.instanceColor!.needsUpdate = true;
    }
    this.beams.forEach((m) => (m.visible = !hidden));
  }
}

export const buildSensor = (f: Frame): Lab => new SensorLab(f);
