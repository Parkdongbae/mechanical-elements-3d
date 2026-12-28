// bridge-tunnel-dig 터널 뚫는 차례 — 터널을 길이 방향으로 반 자른 그림(뒤쪽 반만 그려 속이 보인다). 왼쪽 = 지나온 길, 오른쪽 = 팔 땅.
// 편 1 방패 굴착기: 앞면 받치기 → (세그먼트 고리 → 커터헤드 → 잭으로 밀기 → 흙 보내기) × 2. 편 2 산 터널: 아홉 일.
// 잭의 길이 = 가로막(방패에 붙은 판)과 마지막 고리 끝 사이. 고리를 이으면 짧아지고, 방패를 밀면 다시 늘어난다.

import * as THREE from 'three';
import { btn, ease, el, photoStand, type Part } from '../common';
import { DIG_CARDS, TUNNEL_DIG } from '../data';
import { DEV, Lab, addRow, bar, blinkOnly, cards, picks, show, type Bar, type Frame, type Picks } from '../kit';
import { X_DIG as X } from '../labs';
import { Arrows, C_IDLE, COL, Rods, TAU, ball, box, cylX, join, paint, type V2 } from '../mech';

const CY = 0.42;
const R = 0.24;
const X0 = -1.6;
const X1 = 1.6;
/** 고리 하나의 폭 = 한 걸음 */
const ST = 0.18;
/** 처음 커터헤드 앞면의 자리 */
const F0 = 0.15;
const SHIELD = 0.52;
/** 처음 고리가 끝나는 자리 */
const E0 = F0 - 0.4;
const FACE = 0.1;
const SEG = new THREE.Color(COL.steel);
const HOLE = new THREE.Color(COL.black);
const POWDER = new THREE.Color(0xf08a2a);
const BOLT = new THREE.Color(0xd5dbe0);
const MUCK = new THREE.Color(COL.soilDark);
const SLURRY = 0x8a7f86;

/** 뒤쪽 반 고리(축 = x): 안지름 r0, 바깥지름 r1, 각도 a0~a1(−π/2 바닥 ~ 0 뒷벽 ~ π/2 천장), x0 에서 len 만큼 */
function halfRing(r0: number, r1: number, a0: number, a1: number, x0: number, len: number): THREE.BufferGeometry {
  const p: V2[] = [];
  const n = 18;
  for (let i = 0; i <= n; i++) p.push([Math.cos(a0 + ((a1 - a0) * i) / n) * r1, CY + Math.sin(a0 + ((a1 - a0) * i) / n) * r1]);
  for (let i = n; i >= 0; i--) p.push([Math.cos(a0 + ((a1 - a0) * i) / n) * r0, CY + Math.sin(a0 + ((a1 - a0) * i) / n) * r0]);
  return new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b))), { depth: len, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0, 0, 0);
}
/** 뒤쪽 반 덩이(축 = x, 앞은 z = 0 에서 자른 면): x 0~1 */
const halfPlug = (r: number, color: number): THREE.BufferGeometry => paint(halfRing(0, r, -Math.PI / 2, Math.PI / 2, 0, 1), color);
/** 땅 덩이에서 뒤쪽 반 굴을 파낸 것 */
function ground(color: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.36, 0);
  s.lineTo(0.36, 0.86);
  s.lineTo(0, 0.86);
  s.lineTo(0, CY + R);
  for (let i = 1; i <= 24; i++) {
    const a = Math.PI / 2 - (i / 24) * Math.PI;
    s.lineTo(Math.cos(a) * R, CY + Math.sin(a) * R);
  }
  return paint(new THREE.ExtrudeGeometry(s, { depth: X1 - X0, bevelEnabled: false }).rotateY(Math.PI / 2).translate(X0, 0, 0), color);
}
/** 세그먼트 고리: 조각 셋 사이에 틈 */
const segRing = (x0: number): THREE.BufferGeometry[] => [0, 1, 2].map((i) => paint(halfRing(R - 0.04, R - 0.012, -Math.PI / 2 + (i * Math.PI) / 3 + 0.02, -Math.PI / 2 + ((i + 1) * Math.PI) / 3 - 0.02, x0 + 0.004, ST - 0.008), COL.concrete));

class DigLab extends Lab {
  private part = 0;
  // 방패 굴착기
  private face = -1;
  private step = 0;
  private cycle = 0;
  private spin = false;
  private f0 = F0;
  private e = E0;
  private ringK = 0;
  private wheel = 0;
  // 산 터널
  private n = 0;
  private fresh = 0;
  private tbm = new THREE.Group();
  private rock = new THREE.Group();
  private machine = new THREE.Group();
  private head: THREE.Mesh;
  private chamber: THREE.Mesh[];
  private rings: THREE.Mesh[];
  private plug: THREE.Mesh;
  private rods: Rods;
  private wall: THREE.Mesh;
  private pile: THREE.Mesh;
  private loose: THREE.Mesh;
  private dust: THREE.Mesh;
  private shot: THREE.Mesh;
  private invert: THREE.Mesh;
  private lining: THREE.Mesh;
  private bolts: Rods;
  private air: Arrows;
  private ui: { part: Picks; box: HTMLElement[]; face: Picks; tbm: HTMLButtonElement[]; count: Bar; rock: HTMLButtonElement[]; gauge: Bar } | null = null;

  constructor(f: Frame) {
    super(f, TUNNEL_DIG, X);
    const M = f.c.M;
    const put = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material = M.vc): THREE.Mesh => {
      const o = new THREE.Mesh(geo, m);
      g.add(o);
      return o;
    };
    f.g.add(this.tbm, this.rock);
    this.tbm.position.z = this.rock.position.z = 0.1;
    // ── 방패 굴착기 ──
    const old: THREE.BufferGeometry[] = [ground(COL.soil)];
    for (let x = E0 - ST; x > X0 - ST; x -= ST) old.push(...segRing(Math.max(X0, x)));
    old.push(paint(box(E0 - X0 + 0.1, 0.012, 0.12, (E0 + X0) / 2 - 0.05, CY - R + 0.055, -0.07), COL.dark));
    put(this.tbm, join(old));
    this.rings = [0, 1].map((i) => put(this.tbm, join(segRing(E0 + i * ST))));
    this.plug = put(this.tbm, halfPlug(R, COL.soilDark));
    this.tbm.add(this.machine);
    put(this.machine, join([paint(halfRing(R - 0.011, R - 0.001, -Math.PI / 2, Math.PI / 2, -SHIELD, SHIELD - 0.05), COL.iron), paint(halfRing(0, R - 0.012, -Math.PI / 2, Math.PI / 2, -0.17, 0.02), COL.dark), paint(cylX(0.03, 0.12, -0.1, CY, -0.03, 14), COL.steel)]));
    this.chamber = [COL.soilDark, SLURRY].map((q) => put(this.machine, paint(halfRing(0, R - 0.013, -Math.PI / 2, Math.PI / 2, -0.149, 0.1), q)));
    // 커터헤드: 온전한 원판(돌아가는 것이 보이게) — 앞으로 조금 나온다
    const hd: THREE.BufferGeometry[] = [paint(cylX(R - 0.004, 0.018, 0, 0, 0, 40), COL.dark), paint(cylX(0.045, 0.05, 0.01, 0, 0, 20), COL.gold)];
    for (let i = 0; i < 6; i++) hd.push(paint(box(0.034, R - 0.03, 0.03, 0, (R - 0.03) / 2, 0).rotateX((i * TAU) / 6), COL.steel));
    for (let i = 0; i < 18; i++) hd.push(paint(box(0.05, 0.022, 0.018, 0.004, 0.06 + ((i % 3) + 0.5) * 0.055, 0.022).rotateX((Math.floor(i / 3) * TAU) / 6), COL.gold));
    this.head = put(this.machine, join(hd));
    this.head.position.set(-0.025, CY, 0);
    this.rods = new Rods(40, M.bar, [0, CY, 0], 1.7, 10);
    this.tbm.add(this.rods.mesh);
    // ── 산 터널 ──
    const done: THREE.BufferGeometry[] = [ground(COL.rock), paint(halfRing(R - 0.022, R, -Math.PI / 2, Math.PI / 2, X0, FACE - X0), COL.concrete), paint(halfRing(R - 0.05, R - 0.022, -Math.PI / 2, Math.PI / 2, X0, FACE - 0.36 - X0), COL.white)];
    done.push(paint(cylX(0.026, FACE - 0.25 - X0, (FACE - 0.25 + X0) / 2, CY + 0.13, -0.06, 14), COL.gold));
    // 땅이 움직인 정도를 재는 핀
    for (const x of [-0.2, 0]) done.push(paint(ball(0.014, x, CY + R - 0.026, -0.005, 10), COL.green), paint(ball(0.014, x, CY + 0.02, -R + 0.03, 10), COL.green));
    put(this.rock, join(done));
    this.wall = put(this.rock, halfPlug(R, 0x787066));
    const stones: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 16; i++) stones.push(paint(new THREE.DodecahedronGeometry(0.024 + (i % 3) * 0.006, 0).translate(FACE + 0.02 + ((i * 7) % 11) * 0.014, CY - R + 0.03 + (i % 4 === 0 ? 0.035 : 0), -0.02 - ((i * 5) % 7) * 0.014), i % 2 ? COL.rock : COL.stoneDark));
    this.pile = put(this.rock, join(stones));
    this.loose = put(this.rock, join([0, 1, 2].map((i) => paint(new THREE.DodecahedronGeometry(0.026, 0).translate(FACE + 0.04 + i * 0.05, CY + R - 0.022, -0.03 - i * 0.01), COL.stoneDark))));
    this.dust = put(this.rock, join([0, 1, 2, 3, 4].map((i) => paint(ball(0.09 + (i % 2) * 0.03, FACE - 0.1 + i * 0.05, CY - 0.05 + (i % 3) * 0.05, -0.06, 12), 0xffffff))), M.ghost);
    this.dust.renderOrder = 2;
    this.shot = put(this.rock, paint(halfRing(R - 0.022, R, -0.9, Math.PI / 2, FACE, ST), COL.concrete));
    this.invert = put(this.rock, paint(halfRing(R - 0.022, R, -Math.PI / 2, -0.9, FACE, ST), COL.concrete));
    this.lining = put(this.rock, paint(halfRing(R - 0.05, R - 0.022, -Math.PI / 2, Math.PI / 2, FACE - 0.36, 0.36), COL.white));
    this.bolts = new Rods(16, M.bar, [0, CY, 0], 1, 8);
    this.air = new Arrows(6, M.rod, [0, CY, 0], 1, 0.009);
    this.rock.add(this.bolts.mesh, this.air.group);
    const T = X.labels;
    f.tags(this.tbm, [
      [T.head, F0 + 0.13, 0.93, 0.03],
      [T.shield, F0 - 0.33, 0.93, 0.03],
      [T.seg, -0.75, CY + 0.07, 0.03],
      [T.jack, F0 - 0.3, 0.075, 0.03]
    ]);
    f.tags(this.rock, [
      [T.bolt, FACE + 0.12, 0.93, 0.03],
      [T.gauge, -0.42, CY + 0.02, 0.03]
    ]);
    DEV.report[TUNNEL_DIG.id] = () => ({ part: this.part, face: this.face, step: this.step, cycle: this.cycle, front: this.f0, ring: this.e, jack: this.f0 - 0.17 - this.e, n: this.n, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement): void {
    const part = picks(b, 'part', X.parts, 0, (i) => {
      this.part = i;
      this.restart();
    });
    const box2 = [0, 1].map(() => {
      const d = el('div');
      b.appendChild(d);
      return d;
    });
    const face = picks(box2[0]!, 'face', X.face, -1, (i) => this.act(() => this.setFace(i)), X.faceHead);
    const tbm: HTMLButtonElement[] = [];
    addRow(box2[0]!, ...X.tbmOrder.map((i) => (tbm[i] = btn(X.tbm[i]!, `t${i}`, () => this.act(() => this.drive(i))))));
    const count = bar(box2[0]!, X.ringCount);
    const rock: HTMLButtonElement[] = [];
    addRow(box2[1]!, ...X.rockOrder.map((i) => (rock[i] = btn(X.rock[i]!, `r${i}`, () => this.act(() => this.blast(i))))));
    const gauge = bar(box2[1]!, X.gauge, 0.72);
    this.ui = { part, box: box2, face, tbm, count, rock, gauge };
  }
  protected reset(): void {
    this.face = -1;
    this.step = 0;
    this.cycle = 0;
    this.spin = false;
    this.f0 = F0;
    this.e = E0;
    this.ringK = 0;
    this.n = 0;
    this.fresh = 1;
  }
  protected closed(): void {
    this.ui = null;
    this.part = 0;
  }
  private setFace(i: number): void {
    this.face = i;
    this.res?.set('info', X.faceTell[i]!);
  }
  private drive(i: number): void {
    if (this.face < 0) return void this.res?.set('bad', X.needFace);
    if (i !== this.step) return void this.res?.set('bad', X.tbmWhy[this.step]!);
    this.fresh = 0;
    this.step++;
    if (i === 0) this.ringK = 0;
    if (i === 1) this.spin = true;
    if (i === 3) {
      this.spin = false;
      this.step = 0;
      this.cycle++;
      if (this.cycle >= 2) return this.finish(X.tbmOk);
    }
    this.res?.set('info', X.tbmTell[i]!);
  }
  private blast(i: number): void {
    if (i < this.n) return void this.res?.set('info', X.already);
    if (i > this.n) return void this.res?.set('bad', X.rockWhy[this.n]!);
    this.n++;
    this.fresh = 0;
    if (this.n === X.rock.length) this.finish(`${X.rockTell[i]!} ${X.rockOk}`);
    else this.res?.set('info', X.rockTell[i]!);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.part.set(this.part);
    u.box.forEach((d, i) => show(d, i === this.part));
    u.face.set(this.face);
    const hint = this.easy && !this.showing && !this.done;
    blinkOnly(u.face.buttons, null);
    if (hint && this.face < 0) for (const q of u.face.buttons) q.classList.add('brg-blink');
    blinkOnly(u.tbm, hint && this.face >= 0 ? u.tbm[this.step] : null);
    blinkOnly(u.rock, hint ? u.rock[this.n] : null);
    const rings = this.cycle + (this.step > 0 ? 1 : 0);
    u.count.set(Math.min(2, rings) / 2, `${Math.min(2, rings)}`, 'rgba(150,160,170,.7)');
    const g = this.n < 3 ? 0 : this.n === 3 ? 1 : this.n < 7 ? 2 : this.n === 7 ? 3 : 4;
    u.gauge.set([0.04, 0.35, 0.68, 0.3, 0.04][g]!, X.gaugeText[g]!, 'rgba(80,170,110,.8)');
  }
  protected demoSteps(): [number, () => void][] {
    if (this.part === 1) return X.rock.map((_, i) => [0.7 + i * 2.1, () => this.blast(i)]);
    const list: [number, () => void][] = [[0.6, () => this.setFace(0)]];
    for (let q = 0; q < 8; q++) list.push([2.8 + q * 2.2, () => this.drive(q % 4)]);
    return list;
  }
  tick(dt: number, t: number): void {
    this.fresh = Math.min(1, this.fresh + dt / 1.6);
    this.tbm.visible = this.part === 0;
    this.rock.visible = this.part === 1;
    if (this.part === 0) this.tickTbm(dt);
    else this.tickRock(t);
  }
  private tickTbm(dt: number): void {
    const free = !this.open;
    const ringN = this.cycle + (this.step > 0 ? 1 : 0);
    const pushed = this.cycle + (this.step > 2 ? 1 : 0);
    this.f0 = ease(this.f0, F0 + pushed * ST, dt, 2.2);
    this.e = E0 + ringN * ST;
    this.ringK = ease(this.ringK, 1, dt, 3);
    if (this.spin || free) this.wheel += dt * 1.6;
    this.head.rotation.x = this.wheel;
    this.machine.position.x = this.f0;
    this.plug.position.x = this.f0;
    this.plug.scale.x = X1 - this.f0;
    this.chamber.forEach((m, i) => (m.visible = i === (free ? 0 : this.face)));
    this.rings.forEach((m, i) => {
      m.visible = i < ringN;
      // 새 고리는 뒤에서 들어와 제자리에 선다
      m.position.x = i === ringN - 1 && this.step === 1 ? -(1 - this.ringK) * 0.12 : 0;
    });
    let n = 0;
    const b = this.f0 - 0.17;
    const end = this.e - (this.step === 1 ? (1 - this.ringK) * 0.12 : 0);
    for (const a of [-1.2, -0.5, 0.2, 0.9, 1.42]) {
      const [y, z] = [CY + Math.sin(a) * (R - 0.028), -Math.cos(a) * (R - 0.028)];
      this.rods.set(n++, [end, y, z], [b, y, z], 0.007, SEG);
      this.rods.set(n++, [b - 0.075, y, z], [b, y, z], 0.013, HOLE);
    }
    // 깎은 흙: 밀고 나면 방 뒤에 쌓이고, 「뒤로 보내기」를 하면 왼쪽으로 실려 나간다
    const moving = this.step === 0 && this.cycle > 0 && this.fresh < 1;
    const wait = this.step === 3;
    if (wait || moving)
      for (let i = 0; i < 10; i++) {
        const x = this.f0 - 0.22 - (i % 5) * 0.035 - (moving ? this.fresh * 1.5 : 0);
        const y = CY - R + 0.085 + Math.floor(i / 5) * 0.026;
        if (x > X0 + 0.02) this.rods.set(n++, [x - 0.013, y, -0.07 + (i % 3) * 0.012], [x + 0.013, y, -0.07 + (i % 3) * 0.012], 0.016, MUCK);
      }
    this.rods.hideFrom(n);
  }
  private tickRock(t: number): void {
    const n = this.n;
    const k = this.fresh;
    const open = n >= 3;
    this.wall.position.x = open ? FACE + ST : FACE;
    this.wall.scale.x = X1 - this.wall.position.x;
    const out = n === 5 ? k : n > 5 ? 1 : 0;
    this.pile.visible = open && out < 1;
    this.pile.position.x = -out * 1.6;
    this.dust.visible = n === 3 || (n === 4 && k < 1);
    this.dust.scale.setScalar(1);
    this.dust.position.x = n === 4 ? -k * 1.1 : 0.01 * Math.sin(t * 2);
    // 들뜬 돌은 떼어 내면 바닥으로 내려와 치워진다
    this.loose.visible = open && (n < 6 || (n === 6 && k < 1));
    this.loose.position.set(0, n === 6 ? -Math.min(1, k * 2.4) * (2 * R - 0.06) : 0, 0);
    if (n === 6 && k > 0.5) this.loose.position.x = -(k - 0.5) * 3;
    this.shot.visible = n >= 7;
    this.invert.visible = n >= 8;
    this.lining.visible = n >= 9;
    let i = 0;
    const holes = [-0.17, -0.09, 0, 0.09, 0.17];
    if (!open)
      for (const [j, dy] of holes.entries()) {
        const len = ST - 0.02;
        if (n >= 1) this.bolts.set(i++, [FACE, CY + dy, 0.001], [FACE + len * (n === 1 ? Math.max(0.05, k) : 1), CY + dy, 0.001], 0.009, HOLE);
        if (n >= 2) this.bolts.set(i++, [FACE + 0.04, CY + dy, 0.004], [FACE + 0.04 + (len - 0.05) * Math.min(1, k * 1.5 - j * 0.1), CY + dy, 0.004], 0.007, POWDER);
      }
    // 록볼트: 둘레의 바위에 박힌다(자른 면에 보이는 천장 쪽 셋과 이미 박아 둔 것)
    for (const x of [-0.62, -0.44, -0.26, -0.08]) this.bolts.set(i++, [x, CY + R - 0.03, 0.002], [x, CY + R + 0.15, 0.002], 0.006, BOLT);
    if (n >= 7) for (const x of [FACE + 0.04, FACE + 0.14]) this.bolts.set(i++, [x, CY + R - 0.03, 0.002], [x, CY + R - 0.03 + 0.18 * (n === 7 ? k : 1), 0.002], 0.006, BOLT);
    this.bolts.hideFrom(i);
    this.air.begin();
    if (n === 4 && k < 1) for (const y of [0.13, 0.1]) this.air.add([-0.16, CY + y, 0], [0.02, CY + y - 0.02, 0], C_IDLE, 1);
    this.air.end();
  }
  protected extra(b: HTMLElement): void {
    cards(b, DIG_CARDS);
  }
}

export function buildDig(f: Frame): Part {
  const lab = new DigLab(f);
  photoStand(f.c, f.slot, f.top, { lx: 0.75, lz: -0.56, y: 1.22, width: 0.5 });
  lab.mount({ dist: 2.6, h: 0.85, look: 0.45, lookX: -0.05, notes: ['simple', 'size', 'faster'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
