// auto-duck 「먹는 것처럼 보인 오리」 — 옆에서 본 기계 오리. 한 축에 캠 둘: 하나는 종동절을 밀어 올려 목을 숙이게 하고, 하나는 미닫이를 밀어 뒤 칸의 구멍을 연다.
// 먹이는 목을 지나 앞 칸에 그대로 쌓이고, 나오는 것은 뒤 칸에 미리 넣어 둔 것이다 — 두 칸은 이어져 있지 않다. 뒤 칸을 비우면 먹어도 아무것도 나오지 않는다.
// 속 짜임은 이 두 칸이 따로라는 것만 보이려는 단순한 모형이다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, clamp01, ease, el, photoStand } from '../common';
import { Cam, followerG, lobeR } from '../cam';
import { DUCK, X_DUCK as X } from '../data';
import { type Frame, Lab, addRow, picks, DEV } from '../kit';
import { COL, TAU, ball, box, cylY, cylZ, handleG, join, paint, ringG, type V2 } from '../mech';

const AX = -0.15;
const AY = 0.17;
const RHO = 0.012;
const R0 = 0.05;
/** 몸통 */
const B: V2 = [0.03, 0.52];
const RX = 0.31;
const RY = 0.17;
const RZ = 0.15;
/** 목 축 · 목을 미는 팔 */
const N: V2 = [-0.2, 0.58];
const ARM = 0.05;
const LEAN = (35 * Math.PI) / 180;
const HA = 2 * ARM * Math.sin(LEAN);
const NECK = 0.25;
const UP = (112 * Math.PI) / 180;
/** 뒤 칸의 물길 x · 미닫이 움직임 */
const CHX = 0.2;
const HB = 0.034;
const PER = 6.5;
const EACH = 4;
const MAX = 12;
const BX = -0.06;

/** 안팎을 뒤집은 기하(껍데기 안쪽 면) */
function flip(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const q = g.index ? g.toNonIndexed() : g;
  const p = q.attributes.position as THREE.BufferAttribute;
  const v = [0, 0, 0];
  for (let i = 0; i < p.count; i += 3) {
    v[0] = p.getX(i);
    v[1] = p.getY(i);
    v[2] = p.getZ(i);
    p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1));
    p.setXYZ(i + 1, v[0]!, v[1]!, v[2]!);
  }
  q.computeVertexNormals();
  return q;
}
/** 미닫이 캠: 볼록한 곳 가운데가 평평해서(반폭 0.36) 알이 다 지나갈 동안 구멍이 열려 있다 */
const holdR = (a: number): number => {
  const d = Math.abs(((a + Math.PI * 3) % TAU) - Math.PI);
  const k = clamp01((1.0 - d) / 0.64);
  return R0 + HB * k * k * (3 - 2 * k);
};
/** 미닫이 세로 막대 자리(굴림대 가운데에서) · 판 높이 */
const POST = CHX - AX - (R0 + RHO) - 0.062;
const PLATE = 0.4615;
const shell = (front: boolean, k = 1): THREE.BufferGeometry => new THREE.SphereGeometry(1, 40, 26, front ? 0 : Math.PI, Math.PI).scale(RX * k, RY * k, RZ * k);

class DuckLab extends Lab {
  private u = 0;
  private go = true;
  private full = true;
  private cover = 1;
  private coverTo = 1;
  private ate = 0;
  private stock = MAX;
  private out = 0;
  private fedFull = false;
  private fedEmpty = false;
  private camA = new Cam(lobeR(R0, HA, 0, 1.15), RHO);
  private camB = new Cam(holdR, RHO);
  /** 캠의 볼록한 곳이 종동절을 만나는 때(바퀴) */
  private uA = 0.24;
  private uB = 0.8;
  private shaft: THREE.Mesh;
  private rodA: THREE.Mesh;
  private slide: THREE.Mesh;
  private neck: THREE.Mesh;
  private lid: THREE.Group;
  private feed: THREE.InstancedMesh;
  private pre: THREE.InstancedMesh;
  private fMat = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.5 });
  private pMat = new THREE.MeshStandardMaterial({ color: 0x4fa860, roughness: 0.5 });
  private kf: ReturnType<typeof picks> | null = null;
  private ka: ReturnType<typeof picks> | null = null;
  private bLid: HTMLButtonElement | null = null;

  constructor(f: Frame) {
    super(f, DUCK, X);
    const M = f.c.M;
    const skin = 0xc9a45c;
    // ── 받침 · 축받이 · 몸을 받치는 기둥 ──
    f.S(box(1.5, 0.03, 0.5, -0.05, 0.015, 0), M.woodDark);
    for (const z of [-0.09, 0.115]) f.S(box(0.03, AY - 0.05, 0.02, AX, 0.03 + (AY - 0.05) / 2, z), M.steelDark);
    for (const z of [-0.09, 0.115]) f.S(ringG(0.0105, 0.022, 0.022), M.brass, AX, AY, z);
    for (const x of [-0.02, 0.27]) f.S(cylY(0.009, B[1] - RY * 0.86 - 0.03, x, 0.03 + (B[1] - RY * 0.86 - 0.03) / 2, -0.05, 12), M.steelDark);
    // 먹이 접시와 다리
    const head: V2 = [N[0] + NECK * Math.cos(UP + 2 * LEAN), N[1] + NECK * Math.sin(UP + 2 * LEAN)];
    const dish: V2 = [head[0] - 0.062, head[1] - 0.075];
    f.S(cylY(0.012, dish[1] - 0.03, dish[0], (dish[1] + 0.03) / 2, 0, 14), M.brass);
    f.S(new THREE.CylinderGeometry(0.062, 0.04, 0.02, 28), M.brass, dish[0], dish[1], 0);
    // 받는 접시(뒤 칸 아래)
    f.S(new THREE.CylinderGeometry(0.075, 0.06, 0.02, 28), M.brass, CHX, 0.042, 0);
    // ── 몸 뒤쪽 껍데기 · 꼬리 · 칸 둘 · 뒤 칸 물길 ──
    const bin = (x: number, w: number, y0: number, h: number, c: number): THREE.BufferGeometry[] => [
      paint(box(w, 0.006, 0.12, x, y0, 0), c),
      paint(box(0.006, h, 0.12, x - w / 2, y0 + h / 2, 0), c),
      paint(box(0.006, h, 0.12, x + w / 2, y0 + h / 2, 0), c),
      paint(box(w, h, 0.006, x, y0 + h / 2, -0.06), c),
      paint(box(w, 0.012, 0.004, x, y0 + 0.006, 0.06), c)
    ];
    f.solid(join([
      paint(shell(false).translate(B[0], B[1], 0), skin),
      paint(flip(shell(false, 0.965)).translate(B[0], B[1], 0), 0x6d5836),
      ...[0, 1, 2].map((i) => paint(box(0.17, 0.012, 0.05, 0, 0, 0).rotateZ(0.42 + i * 0.16).translate(B[0] + RX + 0.03, B[1] + 0.055 + i * 0.022, -0.035 + i * 0.035), i % 2 ? COL.bronze : skin)),
      ...bin(BX, 0.13, 0.455, 0.075, COL.steel),
      // 뒤 칸: 가운데에 아래로 난 구멍(좌우 바닥판 둘)
      ...[-1, 1].map((s) => paint(box(0.05, 0.006, 0.12, CHX + s * 0.042, 0.47, 0), COL.teal)),
      ...[-1, 1].map((s) => paint(box(0.006, 0.09, 0.12, CHX + s * 0.067, 0.515, 0), COL.teal)),
      paint(box(0.134, 0.09, 0.006, CHX, 0.515, -0.06), COL.teal),
      paint(box(0.134, 0.012, 0.004, CHX, 0.476, 0.06), COL.teal),
      ...[-1, 1].map((s) => paint(box(0.004, 0.454 - AY - 0.012, 0.05, CHX + s * 0.017, (0.454 + AY + 0.012) / 2, 0), COL.teal)),
      paint(box(0.038, 0.454 - AY - 0.012, 0.004, CHX, (0.454 + AY + 0.012) / 2, -0.025), COL.teal),
      // 미닫이 길(막대 앞뒤) · 받침 · 배 밑의 틈(세로 막대가 오가는 자리)
      ...[-1, 1].map((s) => paint(box(0.05, 0.028, 0.006, 0.07, AY, -0.03 + s * 0.0105), COL.dark)),
      paint(cylY(0.006, AY - 0.044, 0.07, 0.03 + (AY - 0.044) / 2, -0.03, 10), COL.dark),
      paint(box(0.056, 0.014, 0.018, 0, 0, 0).rotateZ(0.24).translate(AX + R0 + RHO + POST + HB / 2, 0.368, -0.03), COL.dark),
      paint(cylZ(0.008, 0.2, N[0], N[1], 0, 14), COL.dark)
    ]));
    // ── 캠 둘이 박힌 축 + 손잡이 ──
    const pA = Math.PI / 2 + this.uA * TAU;
    const pB = this.uB * TAU;
    this.shaft = f.solid(join([paint(cylZ(0.01, 0.26, 0, 0, 0.02, 16), COL.steel), this.camA.geo(0.018, COL.brass, { hub: 0.016 }).rotateZ(pA).translate(0, 0, 0.02), this.camB.geo(0.018, COL.rose, { hub: 0.016 }).rotateZ(pB).translate(0, 0, -0.03), handleG(0.06, 0.8).translate(0, 0, 0.155)]), AX, AY, 0);
    const len = N[1] - ARM * Math.sin(LEAN) - AY - R0 - RHO;
    this.rodA = f.solid(join([followerG(RHO, len, 0.006), paint(cylY(0.014, 0.006, 0, len, 0, 16), COL.steel)]), AX, 0, 0.02);
    // 미닫이: 왼쪽 굴림대 → 가로 막대 → 세로 막대 → 뒤 칸 바로 아래의 구멍 난 판(원점 = 굴림대 가운데). 판의 구멍이 칸의 구멍과 만나면 열린다
    const hole = CHX - AX - (R0 + RHO) - HB;
    const py = PLATE - AY;
    this.slide = f.solid(join([
      paint(cylZ(RHO, 0.018, 0, 0, 0, 20), COL.brass),
      paint(box(POST - RHO + 0.005, 0.012, 0.012, (POST + 0.005 + RHO) / 2, 0, 0), COL.steel),
      paint(box(0.01, py, 0.01, POST, py / 2, 0), COL.steel),
      paint(box(hole - 0.015 - POST + 0.005, 0.008, 0.066, (hole - 0.02 + POST) / 2, py, 0.03), COL.steel),
      paint(box(0.045, 0.008, 0.066, hole + 0.0375, py, 0.03), COL.steel),
      ...[-1, 1].map((s) => paint(box(0.034, 0.008, 0.004, hole, py, 0.03 + s * 0.031), COL.steel))
    ]), 0, AY, -0.03);
    // ── 목과 머리(강체): 속이 보이는 고리 목 ──
    const ng: THREE.BufferGeometry[] = [paint(cylZ(0.016, 0.03, 0, 0, 0, 18), COL.dark), paint(box(ARM + 0.012, 0.01, 0.012, (ARM + 0.012) / 2, 0, 0.02).rotateZ(-LEAN), COL.steel)];
    const dir = (a: number): V2 => [Math.cos(a), Math.sin(a)];
    const [dx, dy] = dir(UP);
    for (let i = 0; i <= 9; i++) {
      const s = 0.03 + (i / 9) * (NECK - 0.055);
      ng.push(paint(new THREE.TorusGeometry(0.027 - 0.006 * (i / 9), 0.0045, 8, 24).rotateX(Math.PI / 2).rotateZ(UP - Math.PI / 2).translate(dx * s, dy * s, 0), i % 2 ? COL.bronze : skin));
    }
    for (const s of [-1, 1]) ng.push(paint(box(NECK - 0.02, 0.006, 0.006, (NECK - 0.02) / 2, 0, s * 0.024).rotateZ(UP), COL.bronze));
    const [hx, hy] = [dx * NECK, dy * NECK];
    ng.push(paint(new THREE.SphereGeometry(0.044, 24, 16).scale(1.15, 1, 0.9).translate(hx - 0.004, hy, 0), COL.green));
    for (const s of [-1, 1]) ng.push(paint(ball(0.007, hx - 0.026, hy + 0.014, s * 0.034, 10), COL.black));
    // 부리: 목을 숙였을 때 접시를 향하게(머리에서 왼쪽 아래)
    const beak = Math.PI + 0.42 - 2 * LEAN + 0.55;
    ng.push(paint(new THREE.SphereGeometry(0.03, 18, 10).scale(1.5, 0.34, 0.75).translate(0.062, 0, 0).rotateZ(beak).translate(hx, hy, 0), COL.gold));
    this.neck = f.solid(join(ng), N[0], N[1], 0);
    // ── 앞쪽 덮개(위 모서리에서 열림) ──
    this.lid = new THREE.Group();
    this.lid.position.set(B[0], B[1] + RY, 0);
    const lm = new THREE.Mesh(join([paint(shell(true).translate(0, -RY, 0), skin), paint(flip(shell(true, 0.965)).translate(0, -RY, 0), 0x6d5836), paint(new THREE.SphereGeometry(0.11, 22, 12).scale(1.25, 0.62, 0.32).rotateZ(-0.12).translate(0.05, -RY + 0.012, RZ * 0.92), COL.bronze), paint(box(0.12, 0.012, 0.012, 0, 0.002, 0.004), COL.dark)]), M.vc);
    this.lid.add(lm);
    f.g.add(this.lid);
    const grain = new THREE.SphereGeometry(0.0115, 12, 8);
    this.feed = new THREE.InstancedMesh(grain, this.fMat, MAX + EACH);
    this.pre = new THREE.InstancedMesh(grain, this.pMat, MAX);
    this.feed.frustumCulled = this.pre.frustumCulled = false;
    f.g.add(this.feed, this.pre);
    this.dish = dish;
    const Lb = X.labels;
    f.label(Lb.beak, -0.47, 0.86, 0.03);
    f.label(Lb.front, -0.13, 0.36, 0.16);
    f.label(Lb.back, 0.47, 0.22, 0.12);
    f.label(Lb.cam, -0.29, 0.1, 0.17);
    photoStand(f.c, f.slot, f.top, { lx: 0.86, lz: -0.2, y: 0.55, width: 0.6 });
    DEV.report[DUCK.id] = () => {
      const th = this.shaft.rotation.z;
      const tipY = this.neck.position.y + ARM * Math.sin(this.neck.rotation.z - LEAN);
      return {
        축: th,
        종동절: this.rodA.position.y,
        미닫이: this.slide.position.x,
        목: this.neck.rotation.z,
        먹이칸: this.ate,
        뒤칸: this.stock,
        나온것: this.out,
        err: Math.max(Math.abs(this.camA.gap(th + pA, 0, this.rodA.position.y - AY)), Math.abs(this.camB.gap(th + pB, this.slide.position.x - AX, 0)), Math.abs(tipY - (this.rodA.position.y + len))),
        low: AY - R0 - HA
      };
    };
    this.pose(0);
    this.mount({ dist: 2.0, h: 0.68, look: 0.46 });
  }
  private dish: V2 = [0, 0];
  protected build(p: ExpPanel): void {
    addRow(
      p.body,
      btn(X.feed, 'feed', () => {
        this.hand();
        this.feedNow();
      }, 'mk-btn mk-btn-primary'),
      (this.bLid = btn(X.open, 'lid', () => {
        this.hand();
        this.setLid(this.coverTo ? 0 : 1);
      }))
    );
    p.body.appendChild(el('p', 'at-sec', X.fill));
    this.kf = picks(p.body, 'fill', X.fills, 0, (i) => {
      this.hand();
      this.fill(i === 0);
    });
    p.body.appendChild(el('p', 'at-sec', X.ask));
    this.ka = picks(p.body, 'ans', X.answers, -1, (i) => {
      this.hand();
      this.answer(i);
    });
  }
  protected closed(): void {
    this.kf = this.ka = null;
    this.bLid = null;
  }
  private setLid(v: number): void {
    this.coverTo = v;
    if (this.bLid) this.bLid.textContent = v ? X.close : X.open;
  }
  private fill(v: boolean): void {
    if (this.go) this.finish(false);
    this.full = v;
    this.kf?.set(v ? 0 : 1);
    this.stock = v ? MAX : 0;
    this.out = 0;
    this.ate = 0;
    this.res?.set('', '');
  }
  private feedNow(): void {
    if (this.go) return;
    if (this.ate + EACH > MAX) this.ate = 0;
    if (this.full && this.stock < EACH) {
      this.stock = MAX;
      this.out = 0;
    }
    this.u = 0;
    this.go = true;
    this.ka?.set(-1);
    this.res?.set('', '');
  }
  private finish(say = true): void {
    this.go = false;
    this.u = 0;
    if (!say) return;
    this.ate += EACH;
    if (this.stock > 0) {
      this.stock -= EACH;
      this.out += EACH;
    }
    if (!this.open) return;
    if (this.full) this.fedFull = true;
    else this.fedEmpty = true;
    this.res?.set('info', this.full ? X.fed : X.empty);
  }
  private answer(i: number): void {
    this.ka?.set(i);
    if (!this.fedFull && !this.fedEmpty) return this.res?.set('info', X.first);
    if (i === 0) return this.res?.set('bad', X.bad);
    if (!this.easy && !this.fedEmpty) return this.res?.set('info', X.need);
    this.res?.set('ok', X.ok);
  }
  protected reset(): void {
    this.go = !this.open;
    this.u = 0;
    this.full = true;
    this.kf?.set(0);
    this.ka?.set(-1);
    this.ate = 0;
    this.stock = MAX;
    this.out = 0;
    this.fedFull = this.fedEmpty = false;
    this.setLid(this.open ? 0 : 1);
    this.pMat.color.set(this.open && !this.easy ? 0xf2c230 : 0x4fa860);
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.3, () => this.feedNow()],
      [PER + 1.6, () => this.setLid(1)],
      [PER + 3, () => (this.fill(false), this.feedNow())],
      [PER * 2 + 5, () => this.answer(1)]
    ];
  }
  private put(m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, s = 1): void {
    MTX.makeScale(s, s, s).setPosition(x, y, z);
    m.setMatrixAt(i, MTX);
  }
  /** 칸에 쌓인 알갱이 자리(좁은 칸에 네 알씩 줄지어) */
  private heap(x: number, y: number, i: number): [number, number, number] {
    const row = Math.floor(i / 6);
    return [x - 0.034 + (i % 3) * 0.034 + (row % 2) * 0.008, y + 0.0145 + row * 0.021, (Math.floor(i / 3) % 2 ? 0.028 : -0.006) + (row % 2) * 0.004];
  }
  private pose(dt: number): void {
    const th = -this.u * TAU;
    this.shaft.rotation.z = th;
    const yA = AY + this.camA.at(th + Math.PI / 2 + this.uA * TAU);
    this.rodA.position.y = yA;
    this.slide.position.x = AX + this.camB.at(th + this.uB * TAU, 0);
    // 목: 종동절 끝이 팔 끝을 밀어 올린 만큼
    const h = yA - AY - R0 - RHO;
    const a = Math.asin(Math.max(-1, Math.min(1, h / ARM - Math.sin(LEAN)))) + LEAN;
    this.neck.rotation.z = a;
    this.cover = ease(this.cover, this.coverTo, dt, 5);
    this.lid.rotation.x = -1.95 * this.cover;
    // ── 먹이 ──
    const u = this.go ? this.u : 0;
    const head: V2 = [N[0] + NECK * Math.cos(UP + a), N[1] + NECK * Math.sin(UP + a)];
    for (let i = 0; i < MAX; i++) {
      if (i < this.ate) this.put(this.feed, i, ...this.heap(BX, 0.458, i));
      else if (this.go && i < this.ate + EACH) {
        const k = i - this.ate;
        const t = u - this.uA - k * 0.012;
        const dishP: [number, number, number] = [this.dish[0] - 0.02 + (k % 2) * 0.034, this.dish[1] + 0.021, k < 2 ? -0.014 : 0.018];
        if (t < 0) this.put(this.feed, i, ...dishP);
        else if (t < 0.04) this.put(this.feed, i, dishP[0] + (head[0] - dishP[0]) * (t / 0.04), dishP[1] + (head[1] - dishP[1]) * (t / 0.04), dishP[2] * (1 - t / 0.04));
        else {
          // 고개를 든 뒤 목을 따라 내려가 앞 칸으로
          const s = clamp01((t - 0.17) / 0.12);
          const q = clamp01((t - 0.29) / 0.05);
          const e = this.heap(BX, 0.458, i);
          const px = head[0] + (N[0] - head[0]) * s;
          const py = head[1] + (N[1] - head[1]) * s;
          this.put(this.feed, i, px + (e[0] - px) * q, py + (e[1] - py) * q * q, e[2] * q);
        }
      } else if (i < this.ate + EACH) {
        const k = i - this.ate;
        this.put(this.feed, i, this.dish[0] - 0.02 + (k % 2) * 0.034, this.dish[1] + 0.021, k < 2 ? -0.014 : 0.018);
      } else this.put(this.feed, i, 0, -5, 0, 0.001);
    }
    for (let i = MAX; i < MAX + EACH; i++) this.put(this.feed, i, 0, -5, 0, 0.001);
    // ── 미리 넣어 둔 것 ──
    const tray = (n: number): [number, number, number] => [CHX - 0.034 + (n % 3) * 0.034, 0.0635 + Math.floor(n / 9) * 0.019, -0.03 + (Math.floor(n / 3) % 3) * 0.03];
    for (let i = 0; i < MAX; i++) {
      const top = this.stock - 1 - i;
      if (i >= this.stock) {
        const n = this.stock + this.out - 1 - i;
        if (n >= 0 && n < this.out) this.put(this.pre, i, ...tray(n));
        else this.put(this.pre, i, 0, -5, 0, 0.001);
        continue;
      }
      const e = this.heap(CHX, 0.473, i);
      // 가운데 맨 아래 알은 칸의 구멍에 살짝 내려앉아 미닫이 판에 얹혀 있다
      if (i % 3 === 1 && i < 6) e[1] = PLATE + 0.0155;
      const t = u - this.uB + 0.042 - (top % EACH) * 0.012;
      if (!this.go || top >= EACH || t < 0) this.put(this.pre, i, ...e);
      else {
        const d = tray(this.out + top);
        const s = clamp01(t / 0.03);
        const q = clamp01((t - 0.03) / 0.075);
        // 물길 안에서는 곧게 떨어지고, 물길을 벗어난 뒤에야 접시로 퍼진다
        const w = clamp01((q * q - 0.74) / 0.26);
        this.put(this.pre, i, e[0] + (CHX - e[0]) * s + (d[0] - CHX) * w, e[1] + (0.46 - e[1]) * s * s + (d[1] - 0.46) * q * q, e[2] * (1 - s) + d[2] * w);
      }
    }
    this.feed.instanceMatrix.needsUpdate = this.pre.instanceMatrix.needsUpdate = true;
  }
  tick(dt: number): void {
    if (this.go) {
      this.u += dt / PER;
      if (this.u >= 1) {
        this.finish();
        if (!this.open) {
          if (this.stock <= 0) {
            this.stock = MAX;
            this.ate = 0;
            this.out = 0;
          }
          this.go = true;
        }
      }
    }
    this.pose(dt);
  }
}
const MTX = new THREE.Matrix4();

export const buildDuck = (f: Frame): Lab => new DuckLab(f);
