// bot-space 화성을 달린 로봇 — 1997년 소저너와 2021년 퍼서비어런스 모형. 단추를 누르고 있는 동안 굴러가 돌 앞에 서서 살피거나 표본을 모은다.
// 바퀴 여섯: 한쪽 세 바퀴 가운데 앞의 둘은 작은 막대(보기)에, 그 막대와 뒷바퀴는 큰 막대(로커)에 달려 있다. 땅 높이에 맞춰 두 막대의 기울기를 풀어
// 세 바퀴가 늘 땅에 닿게 한다(solve). 몸통은 큰 막대와 함께 기운다. 바퀴는 간 거리만큼 구른다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp, ease, el, lerp, photoStand, rng, smooth } from '../common';
import { SPACE, X_SPACE as X } from '../data';
import { Asker, DEV, HoldPad, Lab, addRow, picks, setText, show, turnAsk, type Frame, type Picks } from '../kit';
import { COL, box, cylX, cylY, cylZ, join, paint, rodG, type V2 } from '../mech';

const TZ = 0.22;
const V = 0.24;
/** 비탈판: 착륙선 바닥(높이 DECK)에서 땅까지 */
const RX0 = -1.02;
const RX1 = -0.5;
const DECK = 0.19;

/** 지나가는 길의 땅 높이 */
const G = (x: number): number => 0.045 + 0.016 * Math.sin(5.2 * x + 0.6) + 0.009 * Math.sin(12.5 * x);
const ground = (x: number, ramp: boolean): number => {
  if (!ramp || x > RX1) return G(x);
  if (x < RX0) return DECK;
  return Math.max(G(x), lerp(DECK, G(RX1), (x - RX0) / (RX1 - RX0)));
};

interface Spec {
  /** 바퀴 반지름 */
  r: number;
  /** 뒷바퀴 · 가운데 · 앞바퀴의 가로 자리(몸 기준) */
  wx: [number, number, number];
  /** 큰 막대의 축 자리(바퀴 가운데 높이에서 위로) */
  hp: number;
  /** 작은 막대 축의 높이 */
  hb: number;
  /** 바퀴 사이 반 너비 */
  half: number;
  front: number;
  ramp: boolean;
  rock: number;
  start: number;
}
const SPECS: [Spec, Spec] = [
  { r: 0.036, wx: [-0.1, 0.0, 0.1], hp: 0.06, hb: 0.024, half: 0.09, front: 0.15, ramp: true, rock: 0.72, start: -1.2 },
  { r: 0.052, wx: [-0.17, 0.0, 0.17], hp: 0.11, hb: 0.04, half: 0.15, front: 0.23, ramp: false, rock: 1.12, start: -0.75 }
];
const ROCK_R = 0.07;
/** 돌까지 알맞은 틈 */
const NEAR = 0.035;
const FAR = 0.15;

class Rover {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private bogie = new THREE.Group();
  readonly wheels: THREE.Mesh[] = [];
  readonly arm = new THREE.Group();
  x: number;
  y = 0;
  tr = 0;
  tb = 0;
  /** 바퀴와 땅의 틈(검증용) */
  err: number[] = [0, 0, 0];
  private last: V2[] = [];
  done = false;
  act = 0;
  constructor(f: Frame, readonly s: Spec, big: boolean) {
    this.x = s.start;
    const mk = (p: THREE.Object3D, ...g: THREE.BufferGeometry[]): THREE.Mesh => {
      const m = new THREE.Mesh(join(g), f.c.M.vc);
      m.castShadow = true;
      p.add(m);
      return m;
    };
    const { hp, hb, half, r, wx } = s;
    const mid = (wx[1] + wx[2]) / 2;
    // 원점 = 큰 막대의 축(몸통 옆). 뒷바퀴와 작은 막대 축까지 두 다리가 뻗는다
    const b: THREE.BufferGeometry[] = [];
    for (const q of [-1, 1]) {
      const z = q * (half - 0.022);
      b.push(paint(rodG([0, 0, z], [wx[0], -hp, z], r * 0.17), COL.dark), paint(rodG([0, 0, z], [mid, hb - hp, z], r * 0.17), COL.dark), paint(cylZ(r * 0.3, 0.02, 0, 0, z, 18), COL.steel), paint(cylZ(r * 0.2, 0.05, wx[0], -hp, z + q * 0.012, 14), COL.steel));
    }
    if (big) {
      b.push(paint(box(0.36, 0.07, 0.2, -0.01, 0.055, 0), COL.white), paint(box(0.3, 0.012, 0.24, 0.0, 0.096, 0), 0xc9c2b4), paint(cylX(0.036, 0.09, -0.225, 0.07, 0, 20), 0x59626d));
      for (let i = 0; i < 6; i++) b.push(paint(box(0.08, 0.004, 0.1).rotateX((i * Math.PI) / 6).translate(-0.225, 0.07, 0), COL.dark));
      b.push(paint(cylY(0.012, 0.2, 0.12, 0.2, 0.07, 16), COL.steel), paint(box(0.045, 0.045, 0.1, 0.125, 0.315, 0.07), COL.white), paint(cylX(0.014, 0.012, 0.15, 0.315, 0.05, 16), COL.black), paint(cylX(0.014, 0.012, 0.15, 0.315, 0.09, 16), COL.black), paint(new THREE.CylinderGeometry(0.045, 0.045, 0.008, 6).rotateX(0.5).translate(-0.08, 0.14, -0.05), COL.gold));
    } else {
      b.push(paint(box(0.17, 0.05, 0.13, -0.005, 0.03, 0), COL.gold), paint(box(0.2, 0.008, 0.17, -0.005, 0.062, 0), 0x25457c));
      for (let i = 0; i < 5; i++) b.push(paint(box(0.003, 0.002, 0.17, -0.085 + i * 0.04, 0.067, 0), COL.steel));
      b.push(paint(box(0.2, 0.002, 0.003, -0.005, 0.067, 0), COL.steel), paint(cylY(0.0035, 0.12, -0.085, 0.125, -0.07, 8), COL.steel), paint(box(0.012, 0.014, 0.06, 0.086, 0.035, 0), COL.black));
    }
    mk(this.body, ...b);
    this.group.add(this.body);
    this.bogie.position.set(mid, hb - hp, 0);
    this.body.add(this.bogie);
    const g: THREE.BufferGeometry[] = [];
    for (const q of [-1, 1]) {
      const z = q * (half - 0.022);
      for (const w of [wx[1], wx[2]]) g.push(paint(rodG([0, 0, z], [w - mid, -hb, z], r * 0.15), COL.steel), paint(cylZ(r * 0.2, 0.05, w - mid, -hb, z + q * 0.012, 14), COL.steel));
      g.push(paint(cylZ(r * 0.24, 0.026, 0, 0, z, 16), COL.red));
    }
    mk(this.bogie, ...g);
    for (let i = 0; i < 3; i++) {
      const w: THREE.BufferGeometry[] = [];
      for (const q of [-1, 1]) {
        const z = q * (half + 0.012);
        w.push(paint(new THREE.CylinderGeometry(r, r, 0.04, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0, z), COL.steel), paint(cylZ(r * 0.98, 0.012, 0, 0, z, 28), COL.dark), paint(cylZ(r * 0.3, 0.044, 0, 0, z, 14), COL.steel));
        for (let k = 0; k < 3; k++) w.push(paint(box(r * 1.8, 0.007, 0.018).rotateZ((k * Math.PI) / 3).translate(0, 0, z), COL.white));
        for (let k = 0; k < 14; k++) w.push(paint(box(0.004, 0.006, 0.04).rotateZ((k / 14) * Math.PI * 2).translate(-(r - 0.0015) * Math.sin((k / 14) * Math.PI * 2), (r - 0.0015) * Math.cos((k / 14) * Math.PI * 2), z), COL.black));
      }
      const m = mk(i ? this.bogie : this.body, ...w);
      m.position.set(i ? wx[i]! - mid : wx[0], i ? -hb : -hp, 0);
      this.wheels.push(m);
    }
    if (big) {
      // 표본 모으는 팔: 앞쪽 어깨에서 내린다
      this.arm.position.set(0.17, 0.05, -0.05);
      mk(this.arm, paint(rodG([0, 0, 0], [0.11, 0.05, 0], 0.009), COL.steel), paint(cylZ(0.014, 0.03, 0, 0, 0, 16), COL.dark), paint(cylZ(0.013, 0.03, 0.11, 0.05, 0, 16), COL.dark), paint(rodG([0.11, 0.05, 0], [0.17, -0.01, 0], 0.008), COL.steel), paint(cylY(0.016, 0.05, 0.17, -0.02, 0, 18), COL.dark), paint(cylY(0.006, 0.03, 0.17, -0.055, 0, 10), COL.gold));
      this.body.add(this.arm);
    }
    f.g.add(this.group);
    this.solve();
  }
  private centers(): V2[] {
    const { hp, hb, wx } = this.s;
    const mid = (wx[1] + wx[2]) / 2;
    const rot = (x: number, y: number, a: number): V2 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    const w0 = rot(wx[0], -hp, this.tr);
    const b = rot(mid, hb - hp, this.tr);
    const w1 = rot(wx[1] - mid, -hb, this.tr + this.tb);
    const w2 = rot(wx[2] - mid, -hb, this.tr + this.tb);
    return [
      [this.x + w0[0], this.y + w0[1]],
      [this.x + b[0] + w1[0], this.y + b[1] + w1[1]],
      [this.x + b[0] + w2[0], this.y + b[1] + w2[1]]
    ];
  }
  /** 바퀴 가운데가 있어야 할 높이: 둥근 바퀴가 땅의 어느 점에도 파고들지 않는 가장 낮은 자리 */
  private rest(x: number): number {
    const { r, ramp } = this.s;
    let y = -1;
    for (let k = -8; k <= 8; k++) {
      const d = (k / 8) * r * 0.98;
      y = Math.max(y, ground(x + d, ramp) + Math.sqrt(r * r - d * d));
    }
    return y;
  }
  solve(): void {
    const { wx } = this.s;
    const mid = (wx[1] + wx[2]) / 2;
    for (let i = 0; i < 12; i++) {
      const c = this.centers();
      const e = c.map(([x, y]) => this.rest(x) - y);
      this.err = e;
      const eb = (e[1]! + e[2]!) / 2;
      const dr = (eb - e[0]!) / (mid - wx[0]);
      this.tb += (e[2]! - e[1]!) / (wx[2] - wx[1]) - dr;
      this.tr += dr;
      this.y += e[0]! - dr * wx[0];
    }
    this.group.position.set(this.x, this.y, TZ);
    this.body.rotation.z = this.tr;
    this.bogie.rotation.z = this.tb;
    // 바퀴마다 가운데가 실제로 옮겨 간 거리(비탈에서는 비탈을 따라 잰 거리)만큼 구른다
    this.centers().forEach(([x, y], i) => {
      const old = this.last[i];
      if (old) this.wheels[i]!.rotation.z -= (Math.sign(x - old[0]) * Math.hypot(x - old[0], y - old[1])) / this.s.r;
      this.last[i] = [x, y];
    });
  }
  get gap(): number {
    return this.s.rock - ROCK_R - (this.x + this.s.front);
  }
}

class SpaceLab extends Lab {
  private rovers: Rover[];
  private lander = new THREE.Group();
  private rocks: THREE.Group[] = [];
  private marks: THREE.Mesh[] = [];
  private beam: THREE.Mesh;
  private year = 0;
  private ask = false;
  private bad = -1;
  private pad: HoldPad | null = null;
  private tabs: Picks | null = null;
  private goal: HTMLElement | null = null;
  private actB: HTMLButtonElement | null = null;
  private actRow: HTMLElement | null = null;
  private asker: Asker | null = null;
  /** 시범이 굴리는 방향 */
  private auto = 0;
  private idle = 0;

  constructor(f: Frame) {
    super(f, SPACE, X);
    const { c } = f;
    this.terrain();
    // 착륙선: 펼친 판 셋과 가운데 상자, 비탈판
    const dk = [paint(box(0.42, 0.02, 0.36, RX0 - 0.21, DECK - 0.01, 0), COL.steel), paint(box(0.3, DECK - 0.02, 0.24, RX0 - 0.22, (DECK - 0.02) / 2, 0), COL.gold), paint(box(0.42, 0.012, 0.3, RX0 - 0.21, DECK - 0.05, -0.32).rotateX(0), 0x25457c), paint(cylY(0.008, 0.26, RX0 - 0.36, DECK + 0.12, -0.13, 12), COL.steel), paint(box(0.05, 0.04, 0.05, RX0 - 0.36, DECK + 0.26, -0.13), COL.white)];
    const L = Math.hypot(RX1 - RX0, DECK - G(RX1));
    const a = Math.atan2(G(RX1) - DECK, RX1 - RX0);
    dk.push(paint(box(L, 0.01, 0.27, L / 2, -0.005, 0).rotateZ(a).translate(RX0, DECK, 0), 0xb9b2a4));
    for (const z of [-0.128, 0.128]) dk.push(paint(box(L, 0.014, 0.008, L / 2, 0.004, z).rotateZ(a).translate(RX0, DECK, 0), COL.steel));
    const lm = new THREE.Mesh(join(dk), c.M.vc);
    lm.castShadow = true;
    this.lander.add(lm);
    this.lander.position.z = TZ;
    f.tag(this.lander, X.labels.lander, RX0 - 0.21, 0.13, 0.26, 0.036);
    f.tag(this.lander, X.labels.ramp, -0.72, 0.1, 0.24, 0.036);
    f.g.add(this.lander);
    this.rovers = SPECS.map((s, i) => new Rover(f, s, i === 1));
    f.tag(this.rovers[0]!.group, X.labels.so, 0, 0.21, 0, 0.038);
    f.tag(this.rovers[1]!.group, X.labels.pe, 0, 0.42, 0, 0.038);
    [X.labels.rock, X.labels.core].forEach((t, i) => {
      const s = SPECS[i]!;
      const g = new THREE.Group();
      const geo = new THREE.DodecahedronGeometry(ROCK_R, 1);
      const p = geo.attributes.position!;
      for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) * (i ? 0.8 : 1));
      geo.computeVertexNormals();
      g.add(new THREE.Mesh(paint(geo, i ? 0x8a4a34 : 0x7d5a4a), c.M.vc));
      g.position.set(s.rock, G(s.rock) + ROCK_R * 0.62, TZ - (i ? 0.05 : 0));
      f.tag(g, t, 0, 0.13, 0.03, 0.036);
      f.g.add(g);
      this.rocks.push(g);
      // 쉬움에서 보이는 「여기에 앞바퀴」 표시
      const mx = s.rock - ROCK_R - (NEAR + FAR) / 2 - s.front + s.wx[2];
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, s.half * 2 + 0.12).rotateX(-Math.PI / 2).rotateZ(Math.atan((G(mx + 0.01) - G(mx - 0.01)) / 0.02)), new THREE.MeshBasicMaterial({ color: 0x5ee08a, transparent: true, opacity: 0.85, depthWrite: false }));
      m.position.set(mx, G(mx) + 0.004, TZ);
      f.g.add(m);
      this.marks.push(m);
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.02, 1, 12, 1, true).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8fe0ff, transparent: true, opacity: 0.5, depthWrite: false }));
    this.beam.visible = false;
    f.g.add(this.beam);
    photoStand(c, f.slot, f.top, { lx: -1.3, lz: -0.66, y: 0.6, width: 0.5 });
    photoStand(c, f.slot, f.top, { lx: 1.3, lz: -0.66, y: 0.6, width: 0.5, index: 3 });
    DEV.report[SPACE.id] = () => ({ year: this.year, x: this.now.x, 틈: this.now.gap, 바퀴어긋남: Math.max(...this.now.err.map(Math.abs)), 기울기: [this.now.tr, this.now.tb], done: this.rovers.map((r) => r.done), ask: this.ask, 답: this.q.ok, result: this.res?.kind() });
  }
  private terrain(): void {
    const r = rng(7);
    const nx = 96;
    const nz = 44;
    const geo = new THREE.PlaneGeometry(3.16, 1.56, nx, nz).rotateX(-Math.PI / 2);
    const p = geo.attributes.position!;
    const col = new Float32Array(p.count * 3);
    const a = new THREE.Color(0xb8623a);
    const b = new THREE.Color(0xd28a5c);
    const q = new THREE.Color();
    const w = [r() * 6, r() * 6, r() * 6];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const track = 1 - smooth(0.24, 0.42, Math.abs(z - TZ));
      const wild = 0.06 + 0.035 * Math.sin(3.1 * x + w[0]!) * Math.cos(4.3 * z + w[1]!) + 0.012 * Math.sin(11 * x + 7 * z + w[2]!) + 0.05 * smooth(0.1, -0.75, z);
      const rim = Math.min(smooth(1.58, 1.5, Math.abs(x)), smooth(0.78, 0.71, Math.abs(z)));
      const y = lerp(wild, G(x), track);
      p.setY(i, Math.max(0.004, y * lerp(0.12, 1, rim)));
      q.copy(a).lerp(b, clamp(0.5 + 0.5 * Math.sin(9 * x + 3 * z) * Math.sin(6 * z - 2 * x) + (r() - 0.5) * 0.35, 0, 1));
      col.set([q.r, q.g, q.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, color: this.f.c.bright ? 0xffffff : 0xb8b8b8 }));
    m.receiveShadow = true;
    this.f.g.add(m);
    const stones: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 34; i++) {
      const x = (r() - 0.5) * 2.9;
      const z = i % 3 ? -0.62 + r() * 0.45 : 0.6 + r() * 0.08;
      const s = 0.012 + r() * 0.028;
      stones.push(paint(new THREE.DodecahedronGeometry(s).translate(x, 0.075 + (i % 3 ? 0.012 : -0.02), z), i % 2 ? 0x8f4c30 : 0xa8623f));
    }
    this.f.solid(join(stones));
  }
  private get now(): Rover {
    return this.rovers[this.year]!;
  }
  private get q() {
    return turnAsk(X.ask, 4, 3);
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    this.tabs = picks(p.body, 'year', X.years, 0, (i) =>
      this.act(() => {
        if (this.ask) return;
        this.year = i;
        this.res?.set('', '');
        this.draw();
      }, true)
    );
    this.goal = el('p', 'rbt-tip');
    p.body.appendChild(this.goal);
    this.pad = new HoldPad(p.body, [['back', X.back], null, ['fwd', X.fwd]], () =>
      this.act(() => {
        if (this.res?.kind() !== 'ok') this.res?.set('', '');
      }, true)
    );
    this.actB = btn(X.acts[0]!, 'act', () => this.stay(() => {
      this.auto = 0;
      this.check();
    }),'mk-btn mk-btn-primary');
    this.actRow = addRow(p.body, this.actB);
    this.asker = new Asker(p.body, 4, (i) => this.stay(() => this.answer(i)));
  }
  protected reset(): void {
    this.year = 0;
    this.ask = false;
    this.bad = -1;
    this.auto = 0;
    this.pad?.clear();
    for (const r of this.rovers) {
      r.x = r.s.start;
      r.y = r.tr = r.tb = 0;
      r.done = false;
      r.act = 0;
      r.solve();
    }
    this.draw();
  }
  protected closed(): void {
    this.pad?.dispose();
    this.pad = null;
    this.tabs = null;
    this.goal = this.actB = this.actRow = null;
    this.asker = null;
  }
  private draw(): void {
    this.rovers.forEach((r, i) => (r.group.visible = i === this.year));
    this.rocks.forEach((r, i) => (r.visible = i === this.year));
    this.lander.visible = this.year === 0;
    this.tabs?.set(this.year);
    this.tabs?.buttons.forEach((b, i) => {
      setText(b, X.years[i]! + (this.rovers[i]!.done ? ' ✓' : ''));
      b.classList.toggle('rbt-blink', this.easy && !this.done && this.rovers[1 - i]!.done && !this.rovers[i]!.done && this.year !== i);
    });
    setText(this.goal, X.goals[this.year]!);
    setText(this.actB, X.acts[this.year]!);
    show(this.goal, !this.ask);
    show(this.actRow, !this.ask);
    show(this.pad?.root ?? null, !this.ask);
    this.asker?.show(this.ask ? this.q : null, this.done && this.ask ? this.q.ok : [], this.bad);
  }
  private check(): void {
    const r = this.now;
    if (r.done || r.act > 0) {
      if (r.done) this.res?.set('info', `${X.did[this.year]!} ${X.other.replace('{해}', X.years[1 - this.year]!)}`);
      return;
    }
    if (r.s.ramp && r.x + r.s.wx[0] < RX1) {
      this.res?.set('bad', X.on);
      return;
    }
    if (r.gap > FAR) {
      this.res?.set('bad', X.far);
      return;
    }
    if (r.gap < NEAR) {
      this.res?.set('bad', X.near);
      return;
    }
    r.act = 1e-6;
    this.res?.set('', '');
  }
  private worked(r: Rover): void {
    r.done = true;
    const i = this.rovers.indexOf(r);
    if (this.rovers.every((q) => q.done)) {
      if (this.easy) this.finish(`${X.did[i]!} ${X.ok}`);
      else {
        this.ask = true;
        this.res?.set('info', X.did[i]!);
      }
    } else this.res?.set('info', `${X.did[i]!} ${X.other.replace('{해}', X.years[1 - i]!)}`);
    this.draw();
  }
  private answer(i: number): void {
    if (this.q.ok.includes(i)) {
      this.bad = -1;
      this.finish(X.ok);
    } else {
      this.bad = i;
      this.res?.set('bad', this.q.why[i]!);
    }
    this.draw();
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [
      [1, () => (this.auto = 1)],
      [10, () => this.check()],
      [15, () => { this.year = 1; this.res?.set('', ''); this.draw(); }],
      [16, () => (this.auto = 1)],
      [25, () => this.check()]
    ];
    if (!this.easy) out.push([31, () => this.answer(this.q.ok[0]!)]);
    return out;
  }
  tick(dt: number): void {
    const r = this.now;
    let dir = 0;
    if (this.open) {
      const on = this.pad?.step(dt);
      if (on?.has('fwd')) dir = 1;
      else if (on?.has('back')) dir = -1;
      if (this.auto) {
        dir = 1;
        if (r.gap <= (NEAR + FAR) / 2) dir = this.auto = 0;
      }
    } else if (dt) {
      // 진열: 소저너가 비탈판을 오르내린다
      this.idle = (this.idle + dt) % 26;
      dir = this.idle > 2 && this.idle < 12 ? 1 : this.idle > 14 && this.idle < 25 ? -1 : 0;
      if (dir > 0 && r.gap < 0.09) dir = 0;
    }
    if (r.act > 0) dir = 0;
    if (dir) {
      r.x = clamp(r.x + dir * V * dt, r.s.start, r.s.rock - ROCK_R - r.s.front - 0.015);
      r.solve();
    }
    if (r.act > 0 && !r.done) {
      r.act += dt / 3;
      if (r.act >= 1) this.worked(r);
    }
    const p = this.rovers[1]!;
    const down = p.done ? 0 : smooth(0.05, 0.4, p.act) - smooth(0.7, 0.95, p.act);
    p.arm.rotation.z = ease(p.arm.rotation.z, lerp(0.75, -0.02, down), dt, 10);
    const s = this.rovers[0]!;
    this.beam.visible = this.year === 0 && s.act > 0.05 && s.act < 0.95 && !s.done;
    if (this.beam.visible) {
      const x0 = s.x + 0.095;
      const x1 = s.s.rock - ROCK_R * 0.7;
      this.beam.position.set((x0 + x1) / 2, s.y + 0.035, TZ);
      this.beam.scale.x = x1 - x0;
    }
    this.marks.forEach((m, i) => (m.visible = this.open && this.easy && i === this.year && !this.rovers[i]!.done));
  }
}

export function buildSpace(f: Frame): Part {
  const l = new SpaceLab(f);
  l.mount({ dist: 3.2, h: 1.1, look: 0.14, notes: ['simple', X.size] });
  return { update: (dt, t) => l.update(dt, t) };
}
