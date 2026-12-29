// space-recoil 뒤로 내뿜으면 앞으로 가요 — 바퀴 달린 수레 위의 풍선 또는 물 로켓. 오른쪽(+x)으로 내뿜고 왼쪽(−x)으로 간다.
// 힘 = 양 × 빠르기. 내뿜는 1초 동안 고르게 빨라지고(식: 거리 = 힘·k·t²/2), 다 내보낸 뒤에는 같은 빠르기로 간다(마찰은 뺐다).
// 바닥과 벽을 없애도 수레가 가는 셈은 똑같다. 물 로켓은 누운 통의 아래쪽 끝에 구멍이 있어 물이 공기에 밀려 끝까지 나간다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Arrow3, Board, type Part, btn, clamp01, ease, el, rng, smooth } from '../common';
import { RECOIL, X_RECOIL as X } from '../data';
import { Asker, DEV, Lab, Todo, addRow, bar, picks, show, type Bar, type Frame, type Picks } from '../kit';
import { COL, box, cylX, cylZ, join, paint } from '../mech';
import { Dots } from '../props';

const X0 = 0.72;
const X1 = -1.2;
const WALL = 1.42;
const Z = 0.08;
const WR = 0.05;
/** 수레 짐칸 윗면 높이 */
const DECK = 0.15;
/** 내뿜는 시간(초)과 힘 1 이 만드는 빨라짐(m/s²) */
const BURN = 1;
const ACC = 0.052;
/** 물통: 안 반지름·길이, 통 가운데 높이 */
const TR = 0.088;
const TL = 0.42;
const TY = DECK + 0.13;

/** 누운 통 속의 물(통 축 = x). level 0~1 = 물 높이 / 통 지름. 윗면은 늘 수평 */
class LyingWater {
  readonly geo = new THREE.BufferGeometry();
  private n = 20;
  constructor(private r: number, private len: number) {
    // 양 끝 부채꼴 + 옆면 띠 + 윗면
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.count() * 3), 3));
    this.level(0.5);
  }
  private count(): number {
    return this.n * 6 + this.n * 3 * 2 + 6;
  }
  level(k: number): void {
    const { r, len, n } = this;
    const h = -r + 2 * r * clamp01(k);
    const a = Math.acos(clamp01((-h / r + 1) / 2) * 2 - 1); // 아래에서 잰 반쪽 각
    const p = this.geo.attributes.position as THREE.BufferAttribute;
    let i = 0;
    const put = (x: number, q: number | null): void => {
      if (q === null) p.setXYZ(i++, x, h, 0);
      else p.setXYZ(i++, x, -Math.cos(q) * r, Math.sin(q) * r);
    };
    const L = len / 2;
    for (let s = 0; s < n; s++) {
      const q0 = -a + (2 * a * s) / n;
      const q1 = -a + (2 * a * (s + 1)) / n;
      put(-L, q0), put(L, q0), put(L, q1), put(-L, q0), put(L, q1), put(-L, q1);
      put(-L, null), put(-L, q0), put(-L, q1);
      put(L, null), put(L, q1), put(L, q0);
    }
    put(-L, -a), put(-L, a), put(L, a), put(-L, -a), put(L, a), put(L, -a);
    p.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), len);
  }
}

class RecoilLab extends Lab {
  private cart = new THREE.Group();
  private wheels: THREE.Mesh[] = [];
  private balloon = new THREE.Group();
  private skin: THREE.Mesh;
  private bottle = new THREE.Group();
  private water: LyingWater;
  private waterM: THREE.Mesh;
  private plugs: THREE.Mesh[] = [];
  private ground = new THREE.Group();
  private space: Board;
  /** 바닥이 없는 곳에서 떠 있는 높이 */
  private float = 0;
  private jet: Dots;
  private aOut: Arrow3;
  private aGo: Arrow3;
  private tags: THREE.Mesh[] = [];
  private kind = 0;
  private mouth = 0;
  private place = 0;
  private amount = 2;
  private speed = 2;
  private t = -1;
  /** 다 가서 멈춰 선 모습(다음에 놓거나 설정을 바꾸면 출발 자리로) */
  private parked = false;
  private last = 0;
  private done1 = [false, false, false];
  private asked = false;
  private idle = 0;
  private x = X0;
  private ui: { kind: Picks; mouth: Picks; place: Picks; am: { set(v: number): void }; sp: { set(v: number): void }; force: Bar; todoE: Todo; todoN: Todo; boxE: HTMLElement; boxN: HTMLElement; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, RECOIL, X);
    const { c } = f;
    // 바닥판과 벽(없앨 수 있는 것) — 받침 윗면은 어두운 색이라 바닥판이 사라지면 빈 곳처럼 보인다
    const gm = new THREE.Mesh(
      join([paint(box(2.86, 0.03, 0.62, 0, 0.015, Z), 0xd8cdb8), ...Array.from({ length: 13 }, (_, i) => paint(box(0.008, 0.002, 0.62, -1.3 + i * 0.216, 0.031, Z), 0xa79a80)), paint(box(0.05, 0.72, 0.62, WALL - 0.01, 0.38, Z), 0xb9825a)]),
      c.M.vc
    );
    gm.receiveShadow = true;
    this.ground.add(gm);
    f.g.add(this.ground);
    // 바닥과 벽이 없는 곳: 별이 보이는 뒤판(수레는 받침에서 떠 있다)
    this.space = new Board(1024, 420, 3.2, 1.31,(g, w, h) => {
      const q = rng(17);
      g.fillStyle = '#141a3a';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 190; i++) {
        g.fillStyle = `rgba(255,255,255,${0.35 + q() * 0.6})`;
        g.beginPath();
        g.arc(q() * w, q() * h, 0.8 + q() * 1.9, 0, 7);
        g.fill();
      }
    });
    this.space.mesh.position.set(-0.03, 0.7, -0.45);
    f.g.add(this.space.mesh);
    const g0 = this.cart;
    g0.position.set(X0, 0.03, Z);
    f.g.add(g0);
    const body = [paint(box(0.44, 0.03, 0.2, 0, DECK - 0.03, 0), COL.navy), paint(box(0.36, 0.03, 0.12, 0, DECK - 0.055, 0), COL.dark)];
    for (const x of [-0.14, 0.14]) body.push(paint(cylZ(0.009, 0.25, x, WR, 0, 12), COL.steel), paint(box(0.03, 0.05, 0.14, x, WR + 0.025, 0), COL.dark));
    g0.add(new THREE.Mesh(join(body), c.M.vc));
    for (const x of [-0.14, 0.14]) {
      const w = [-0.115, 0.115].flatMap((z) => [paint(cylZ(WR, 0.022, 0, 0, z, 26), COL.black), paint(cylZ(WR * 0.5, 0.026, 0, 0, z, 18), COL.cream), paint(box(WR * 1.5, 0.01, 0.028, 0, 0, z), COL.red)]);
      const m = new THREE.Mesh(join(w), c.M.vc);
      m.position.set(x, WR, 0);
      g0.add(m);
      this.wheels.push(m);
    }
    // 풍선: 입구가 오른쪽. 크기는 남은 공기만큼
    this.skin = new THREE.Mesh(paint(new THREE.LatheGeometry([[0.0001, -1], [0.3, -0.93], [0.62, -0.72], [0.86, -0.38], [0.94, 0], [0.86, 0.36], [0.6, 0.7], [0.3, 0.96], [0.12, 1.1], [0.1, 1.2]].map(([a, b]) => new THREE.Vector2(a, b)), 32).rotateZ(-Math.PI / 2).translate(-1.2, 0, 0), COL.red), c.M.vc);
    const neck = new THREE.Mesh(join([paint(cylX(0.02, 0.05, 0.215, 0, 0, 18), 0xb23c26), paint(box(0.05, 0.1, 0.06, 0.205, -0.065, 0), COL.steel)]), c.M.vc);
    this.balloon.add(neck, this.skin);
    this.balloon.position.y = DECK + 0.13;
    this.skin.position.x = 0.215;
    g0.add(this.balloon);
    // 물 로켓: 누운 투명 통, 뾰족한 앞, 아래쪽 끝의 구멍
    const shell = new THREE.Mesh(join([cylX(TR + 0.008, TL + 0.01, 0, 0, 0, 32), new THREE.ConeGeometry(TR + 0.008, 0.12, 32, 1, true).rotateZ(Math.PI / 2).translate(-TL / 2 - 0.065, 0, 0)].map((q) => paint(q, 0xffffff))), c.M.glass);
    const hold = new THREE.Mesh(join([-0.12, 0.12].map((x) => paint(box(0.03, 0.05, 0.14, x, -TR - 0.026, 0), COL.orange)).concat(paint(cylX(0.016, 0.06, TL / 2 + 0.03, -TR + 0.018, 0, 18), COL.orange), paint(cylX(TR + 0.012, 0.014, TL / 2 + 0.004, 0, 0, 32), COL.orange))), c.M.vc);
    this.water = new LyingWater(TR, TL);
    this.waterM = new THREE.Mesh(this.water.geo, c.P.get('space:water', () => new THREE.MeshStandardMaterial({ color: 0x3f93d8, transparent: true, opacity: 0.78, roughness: 0.2, depthWrite: false })));
    this.waterM.renderOrder = 1;
    shell.renderOrder = 2;
    this.bottle.add(hold, this.waterM, shell);
    this.bottle.position.y = TY;
    g0.add(this.bottle);
    for (const [p, x, y, r] of [[this.balloon, 0.255, 0, 0.026], [this.bottle, TL / 2 + 0.07, -TR + 0.018, 0.022]] as [THREE.Group, number, number, number][]) {
      const m = new THREE.Mesh(paint(cylX(r, 0.04, x, y, 0, 18), COL.gold), c.M.vc);
      p.add(m);
      this.plugs.push(m);
    }
    this.jet = new Dots(f.g, 110, 0.012, 0xbfe4ff, 0.85);
    this.aOut = new Arrow3(c.M.push, 0.012);
    this.aGo = new Arrow3(
      c.P.get('space:go', () => new THREE.MeshStandardMaterial({ color: 0x39b56a, emissive: 0x39b56a, emissiveIntensity: c.bright ? 0.4 : 0.9, roughness: 0.5 })),
      0.014
    );
    f.g.add(this.aOut.group, this.aGo.group);
    const L = X.labels;
    this.tags = [f.tag(f.g, L.out, 0, 0, 0), f.tag(f.g, L.go, 0, 0, 0), f.tag(this.ground, L.wall, WALL - 0.03, 0.8, Z + 0.1), f.tag(this.ground, L.floor, -1.18, 0.09, Z + 0.33)];
    DEV.report[RECOIL.id] = () => ({ t: this.t, x: this.x, 힘: this.amount * this.speed, 빠르기: this.vel(this.t), 바퀴어긋남: Math.abs(this.wheels[0]!.rotation.z * WR + (this.x - X0)), 할일: this.done1, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const boxE = el('div');
    const boxN = el('div');
    b.append(boxE, boxN);
    const todoE = new Todo(boxE, X.todo);
    const todoN = new Todo(boxN, X.todoN);
    const set = (f: () => void): void =>
      this.act(() => {
        if (this.t >= 0) this.res?.set('info', X.busy);
        else {
          f();
          this.back();
        }
        this.sync();
      });
    const kind = picks(b, 'kind', X.kinds, 0, (i) => set(() => (this.kind = i)));
    const mouth = picks(b, 'mouth', X.mouth, 0, (i) => set(() => (this.mouth = i)));
    const place = picks(b, 'place', X.place, 0, (i) => set(() => (this.place = i)));
    const am = p.slider({ label: X.amount, min: 1, max: 5, value: 2, ends: X.ends as [string, string], onInput: (v) => set(() => (this.amount = v)) });
    const sp = p.slider({ label: X.speed, min: 1, max: 5, value: 2, ends: X.ends2 as [string, string], onInput: (v) => set(() => (this.speed = v)) });
    am.input.dataset.k = 'amount';
    sp.input.dataset.k = 'speed';
    const force = bar(b, X.force);
    addRow(b, btn(X.go, 'go', () => this.act(() => this.go()), 'mk-btn mk-btn-primary'));
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { kind, mouth, place, am, sp, force, todoE, todoN, boxE, boxN, ask };
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.kind.set(this.kind);
    u.mouth.set(this.mouth);
    u.place.set(this.place);
    u.am.set(this.amount);
    u.sp.set(this.speed);
    const F = this.mouth ? 0 : this.amount * this.speed;
    u.force.set(F / 25, String(F));
    show(u.boxE, this.easy);
    show(u.boxN, !this.easy);
    this.done1.forEach((v, i) => u.todoE.set(i, v));
    u.todoN.set(0, this.done1[1]!);
    u.todoN.set(1, this.done1[2]!);
  }
  /** 출발 자리로 되돌린다(새 설정을 고르면) */
  private back(): void {
    this.t = -1;
    this.parked = false;
  }
  protected reset(): void {
    this.kind = this.mouth = this.place = 0;
    this.amount = this.speed = 2;
    this.last = 0;
    this.done1 = [false, false, false];
    this.asked = false;
    this.back();
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private go(): void {
    if (this.t >= 0) {
      this.res?.set('info', X.busy);
      return;
    }
    this.res?.set('', '');
    this.parked = false;
    this.t = 0;
  }
  private get acc(): number {
    return this.mouth ? 0 : this.amount * this.speed * ACC;
  }
  private vel(t: number): number {
    return this.acc * Math.min(BURN, Math.max(0, t - 0.3));
  }
  private dist(t0: number): number {
    const t = Math.max(0, t0 - 0.3);
    const a = this.acc;
    return t < BURN ? (a * t * t) / 2 : (a * BURN * BURN) / 2 + a * BURN * (t - BURN);
  }
  /** 다 갔을 때 */
  private arrive(): void {
    this.t = -1;
    this.parked = !this.mouth;
    if (this.mouth) {
      this.res?.set('bad', X.shut);
      return;
    }
    const F = this.amount * this.speed;
    const cmp = this.last ? (F > this.last ? X.stronger : F < this.last ? X.weaker : X.equal) : '';
    const text = [X.went[this.kind]!];
    this.done1[0] = true;
    if (this.easy) {
      // 처음부터 끝까지 올려 놓았으면 더 키울 수 없으므로 해낸 것으로 본다
      if ((this.last && F > this.last) || F === 25) this.done1[1] = true;
      if (cmp && !(cmp !== X.stronger && this.done1[1])) text.push(cmp);
    } else {
      if (F === 25) this.done1[1] = true;
      if (!this.done1[1]) text.push(X.more);
    }
    if (this.place === 1) {
      this.done1[2] = true;
      text.push(X.same);
    } else if (text.length < 2) text.push(X.coast);
    this.last = F;
    this.sync();
    if (this.easy ? this.done1.every(Boolean) : this.done1[1] && this.done1[2]) {
      if (this.easy) this.finish(X.ok);
      else if (!this.asked) {
        this.asked = true;
        this.res?.set('info', X.ok);
        this.ui?.ask.show(X.ask);
      }
    } else this.res?.set('info', text.join(' '));
  }
  private answer(i: number): void {
    const good = X.ask.ok.includes(i);
    this.ui?.ask.show(X.ask, good ? [i] : [], good ? -1 : i);
    if (good) this.finish(X.ask.why[i]!);
    else this.res?.set('bad', X.ask.why[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    const set = (a: number, s: number, p: number) => (): void => {
      this.back();
      this.amount = a;
      this.speed = s;
      this.place = p;
      this.sync();
    };
    const go = (): void => this.go();
    const out: [number, () => void][] = [[0.4, set(3, 3, 0)], [0.8, go], [7.0, set(5, 5, 0)], [7.6, go], [12.0, set(5, 5, 1)], [12.8, go]];
    if (!this.easy) out.push([18, () => this.answer(1)]);
    return out;
  }
  tick(dt: number): void {
    let t = this.t;
    if (!this.open) {
      // 진열: 풍선 수레가 되풀이해 나아간다
      this.idle = (this.idle + dt) % 9;
      this.amount = this.speed = 4;
      t = this.idle - 1;
    } else if (this.t >= 0) {
      this.t += dt;
      if (this.mouth ? this.t > 1.3 : this.dist(this.t) >= X0 - X1 || this.t > 7) this.arrive();
      t = this.t;
    }
    const run = t >= 0;
    const d = run ? Math.min(this.dist(t), X0 - X1) : this.parked ? X0 - this.x : 0;
    this.x = X0 - d;
    this.float = ease(this.float, this.place ? 0.3 : 0, dt, 9);
    this.cart.position.set(this.x, 0.03 + this.float, Z);
    this.ground.visible = this.place === 0;
    this.space.mesh.visible = this.place === 1;
    for (const w of this.wheels) w.rotation.z = this.place ? 0 : d / WR;
    const out = this.mouth ? 0 : run ? clamp01((t - 0.3) / BURN) : this.parked ? 1 : 0;
    // 풍선: 부피가 줄어든 만큼 작아진다 · 물: 높이가 낮아진다
    this.balloon.visible = this.kind === 0;
    this.bottle.visible = this.kind === 1;
    const full = 0.62 + 0.38 * ((this.amount - 1) / 4);
    this.skin.scale.setScalar(0.17 * Math.cbrt(Math.max(0.05, full * (1 - 0.95 * out))));
    if (this.kind === 1) {
      const lv = (0.25 + 0.4 * ((this.amount - 1) / 4)) * (1 - out);
      this.waterM.visible = lv > 0.02;
      this.water.level(lv);
    }
    for (const m of this.plugs) m.visible = this.mouth === 1;
    // 내뿜은 것: 나온 자리에서 오른쪽으로(벽이 있으면 벽까지, 없으면 멀리)
    const ox = this.kind ? TL / 2 + 0.07 : 0.25;
    const oy = 0.03 + this.float + (this.kind ? TY - TR + 0.018 : DECK + 0.13);
    const v = 0.5 + this.speed * 0.3;
    const end = this.place ? 1.95 : WALL - 0.05;
    let n = 0;
    if (run && !this.mouth) {
      const count = Math.round(22 * this.amount);
      for (let i = 0; i < count; i++) {
        const born = 0.3 + ((i + 0.5) / count) * BURN;
        const age = t - born;
        if (age < 0) continue;
        const x = X0 - this.dist(born) + ox + v * age;
        if (x > end) continue;
        const a = i * 2.39996;
        const r = 0.012 + 0.05 * Math.min(1, age * 0.9);
        const drop = this.kind && !this.place ? 0.16 * age * age : 0; // 바닥이 있는 곳에서는 물방울이 아래로 떨어진다
        const y = oy + Math.sin(a) * r - drop;
        if (this.place === 0 && y < 0.04) continue;
        const k = this.place ? 1 - smooth(1.5, 1.95, x) : 1;
        this.jet.put(n++, x, y, Z + Math.cos(a) * r, (this.kind ? 1 : 0.8) * k, this.kind ? 0x3f93d8 : 0xd9f0ff);
      }
    }
    this.jet.show(n);
    const on = run && !this.mouth && t > 0.3;
    const burning = on && t < 0.3 + BURN;
    const len = 0.1 + 0.3 * ((this.amount * this.speed) / 25);
    const V3 = (x: number, y: number): THREE.Vector3 => new THREE.Vector3(x, y + this.float, Z + 0.17);
    this.aOut.group.visible = this.aGo.group.visible = burning;
    if (burning) {
      this.aOut.set(V3(this.x + 0.26, 0.5), V3(this.x + 0.26 + len, 0.5));
      this.aGo.set(V3(this.x - 0.26, 0.5), V3(this.x - 0.26 - len, 0.5));
    }
    this.tags[0]!.visible = this.tags[1]!.visible = burning;
    this.tags[0]!.position.set(this.x + 0.36, 0.59 + this.float, Z + 0.17);
    this.tags[1]!.position.set(this.x - 0.4, 0.59 + this.float, Z + 0.17);
  }
}

export function buildRecoil(f: Frame): Part {
  const l = new RecoilLab(f);
  l.mount({ dist: 3.1, h: 0.95, look: 0.35, lookX: 0.05, notes: ['exp', 'simple'], wide: 1.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
