// elem-choose 「어떤 동력 전달 장치를 고를까」 — 작은 모형 여섯(마찰차 · 평 기어 · 베벨 기어 · 웜과 웜 기어 · 벨트 · 체인)이 모두 실제 물림대로 돈다.
// 상황 카드(두 축의 거리·정확함·방향)에 맞는 장치를 고른다. 쉬움 네 상황, 보통 여섯 상황. 고른 모형이 반짝인다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { el } from '../common';
import { CHOOSE, X_CHOOSE as X, fill } from '../data';
import { type Frame, Lab, picks, DEV } from '../kit';
import { Belt, COL, Chain, box, chainErr, cylX, cylY, cylZ, gearG, join, meshAngle, meshErr, paint, pulleyG, ringG, sprocketG, sprocketR, TAU, type V2 } from '../mech';
import { bevelGear } from '../../../../../mm507/kit/gear';
import { wormScrew, wormWheel } from '../../../../../mm507/kit/gear2';

const Y = 0.38;
const XS = [-1.18, -0.71, -0.24, 0.23, 0.7, 1.17];
const Z = 0.1;

/** 본편 부품 묶음에서 모양만 뽑아 한 덩어리로 칠한다 */
function shapeOf(g: THREE.Group, color: number): THREE.BufferGeometry {
  g.updateMatrixWorld(true);
  const out: THREE.BufferGeometry[] = [];
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    out.push(paint(m.geometry.clone().applyMatrix4(m.matrixWorld), color));
    m.geometry.dispose();
    for (const q of Array.isArray(m.material) ? m.material : [m.material]) q.dispose();
  });
  return join(out);
}

class ChooseLab extends Lab {
  private th = 0;
  private i = 0;
  private hot: THREE.MeshStandardMaterial;
  private units: THREE.Mesh[][] = [];
  private spin: ((th: number) => void)[] = [];
  private flash = { i: -1, t: 0 };
  private card: HTMLElement | null = null;
  private cnt: HTMLElement | null = null;
  private seg: ReturnType<typeof picks> | null = null;
  private wait = 0;
  private belt: Belt;

  constructor(f: Frame) {
    super(f, CHOOSE, X);
    const M = f.c.M;
    this.hot = M.vc.clone();
    this.hot.emissive = new THREE.Color(COL.green);
    const add = (u: number, g: THREE.BufferGeometry, x: number, y: number, z = Z): THREE.Mesh => {
      const m = f.solid(g, x, y, z);
      (this.units[u] ??= []).push(m);
      return m;
    };
    const dot = (r: number, z: number): THREE.BufferGeometry => paint(cylZ(0.007, 0.004, r, 0, z, 10), COL.red);
    const shaft = (): THREE.BufferGeometry => paint(cylZ(0.009, 0.2, 0, 0, -0.07, 14), COL.dark);
    // 뒤판(축이 꽂힌 곳, 움직이지 않음)과 받침
    XS.forEach((x, k) => {
      f.S(box(0.43, 0.025, 0.42, x, 0.0125, 0.02), k % 2 ? M.wood : M.woodDark);
      if (k === 2 || k === 3) return;
      f.S(box(0.42, 0.3, 0.025, x, Y, -0.075), M.woodLight);
      for (const s of [-1, 1]) f.S(box(0.03, Y - 0.14, 0.025, x + s * 0.17, (Y - 0.14) / 2 + 0.01, -0.075), M.woodDark);
    });
    // 0 마찰차: 두 테가 맞닿아 있다
    {
      const [a, b] = [0.07, 0.105];
      const x1 = XS[0]! - 0.1;
      const mk = (r: number): THREE.BufferGeometry => join([paint(ringG(r - 0.014, r, 0.035, 0, 40), COL.black), paint(ringG(0.008, r - 0.014, 0.026, 0, 36), COL.brass), shaft(), dot(r * 0.65, 0.0145)]);
      const m1 = add(0, mk(a), x1, Y);
      const m2 = add(0, mk(b), x1 + a + b, Y);
      this.spin.push((t) => {
        m1.rotation.z = t;
        m2.rotation.z = (-t * a) / b;
      });
    }
    // 1 평 기어
    {
      const [n1, n2, mod] = [14, 21, 0.01];
      const c1: V2 = [XS[1]! - 0.1, Y];
      const c2: V2 = [c1[0] + ((n1 + n2) * mod) / 2, Y];
      const m1 = add(1, join([gearG(n1, mod, 0.03, { color: COL.steel, hub: 0.018, windows: 0, mark: COL.red }), shaft()]), c1[0], c1[1]);
      const m2 = add(1, join([gearG(n2, mod, 0.03, { hub: 0.022, windows: 0, mark: COL.red }), shaft()]), c2[0], c2[1]);
      this.spin.push((t) => {
        m1.rotation.z = t;
        m2.rotation.z = meshAngle(c1, n1, t, c2, n2);
      });
      DEV.report['elem-choose:spur'] = () => ({ a: [m1.rotation.z, m2.rotation.z], teeth: [n1, n2], err: meshErr(c1, n1, m1.rotation.z, c2, n2, m2.rotation.z) });
    }
    // 2 베벨 기어: 위 축은 세로, 왼쪽 축은 가로. 꼭짓점(원뿔 끝)이 한 점에서 만난다
    {
      const n = 16;
      const mod = 0.0135;
      const R = (n * mod) / 2;
      const ax = XS[2]! + 0.05;
      const ay = Y - 0.04;
      const mk = (): THREE.BufferGeometry => join([shapeOf(bevelGear(n, mod, { width: 0.065, spokes: 0, bore: 0.026 }), COL.brass), paint(cylZ(0.009, 0.2, 0, 0, -0.09, 14), COL.dark), paint(cylZ(0.026, 0.05, 0, 0, -0.02, 16), COL.dark), paint(box(0.05, 0.012, 0.004, 0.05, 0, -0.052), COL.red)]);
      const pA = new THREE.Group();
      pA.position.set(ax, ay + R, Z);
      pA.rotation.x = Math.PI / 2;
      const pB = new THREE.Group();
      pB.position.set(ax - R, ay, Z);
      pB.rotation.y = Math.PI / 2;
      f.g.add(pA, pB);
      const a = add(2, mk(), 0, 0, 0);
      const b = add(2, mk(), 0, 0, 0);
      pA.add(a);
      pB.add(b);
      this.spin.push((t) => {
        a.rotation.z = t;
        b.rotation.z = -t + Math.PI / n;
      });
      // 축받이: 위 가로대와 왼쪽 기둥
      f.S(box(0.03, 0.62, 0.03, ax + 0.15, 0.32, Z), M.steelDark);
      f.S(box(0.19, 0.03, 0.03, ax + 0.07, 0.615, Z), M.steelDark);
      f.S(cylY(0.02, 0.045, ax, 0.6, Z, 16), M.brass);
      f.S(box(0.03, ay - 0.02, 0.03, ax - 0.275, ay / 2, Z), M.steelDark);
      f.S(cylX(0.02, 0.045, ax - 0.275, ay, Z, 16), M.brass);
    }
    // 3 웜(위, 가로 축)과 웜 기어(아래, 앞뒤 축)
    {
      const nw = 20;
      const mod = 0.0105;
      const rp = (nw * mod) / 2;
      const rw = 0.026;
      const S = TAU / nw;
      const x = XS[3]!;
      const y = Y - 0.06;
      const ww = shapeOf(wormWheel(nw, mod, { width: 0.032, spokes: 5, tanLead: (Math.PI * mod) / (TAU * rw) }), COL.brass);
      const m1 = add(3, join([ww, shaft(), paint(cylZ(0.006, 0.004, rp - 0.022, 0, 0.018, 10), COL.red)]), x, y);
      const m2 = add(3, join([shapeOf(wormScrew(rw - 1.25 * mod, rw + mod, Math.PI * mod, 0.15, { leftHand: true }), COL.steel), paint(cylX(0.009, 0.36, 0, 0, 0, 14), COL.dark), paint(box(0.004, 0.012, 0.005, 0.1815, 0.003, 0), COL.red)]), x, y + rp + rw);
      this.spin.push((t) => {
        m2.rotation.x = t * 3;
        m1.rotation.z = (-t * 3) / nw + Math.PI / 2 - S / 2;
      });
      for (const s of [-1, 1]) {
        f.S(box(0.022, y + rp + rw - 0.02, 0.03, x + s * 0.15, (y + rp + rw - 0.02) / 2, Z), M.steelDark);
        f.S(cylX(0.02, 0.03, x + s * 0.15, y + rp + rw, Z, 16), M.brass);
      }
      f.S(box(0.05, y, 0.025, x, y / 2, -0.05), M.steelDark);
      f.S(cylZ(0.022, 0.03, x, y, -0.05, 16), M.brass);
    }
    // 4 벨트
    {
      const [a, b] = [0.045, 0.075];
      const c1: V2 = [XS[4]! - 0.12, Y];
      const c2: V2 = [XS[4]! + 0.11, Y];
      this.belt = new Belt(c1, a, c2, b, 0.03, 0.005, false, Z);
      f.g.add(this.belt.mesh);
      const m1 = add(4, join([pulleyG(a, 0.038, COL.brass, { mark: COL.red, hub: 0.014 }), shaft()]), c1[0], c1[1]);
      const m2 = add(4, join([pulleyG(b, 0.038, COL.brass, { mark: COL.red, hub: 0.016 }), shaft()]), c2[0], c2[1]);
      const [ra, rb] = [a + 0.0037, b + 0.0037];
      this.spin.push((t) => {
        m1.rotation.z = t;
        m2.rotation.z = (t * ra) / rb;
        this.belt.setTravel(t * ra);
      });
    }
    // 5 체인
    {
      const p = 0.024;
      const [n1, n2] = [12, 18];
      const c1: V2 = [XS[5]! - 0.11, Y];
      const ch = new Chain(M.vc, c1, n1, 0.225, n2, p, 0.007, 0);
      ch.group.position.z = Z;
      f.g.add(ch.group);
      const c2 = ch.center2;
      const m1 = add(5, join([sprocketG(n1, p, 0.0055, COL.brass, { mark: COL.red, hub: 0.014 }), shaft()]), c1[0], c1[1]);
      const m2 = add(5, join([sprocketG(n2, p, 0.0055, COL.brass, { mark: COL.red, hub: 0.016, windows: 0 }), shaft()]), c2[0], c2[1]);
      this.spin.push((t) => {
        m1.rotation.z = t;
        m2.rotation.z = ch.set(t);
      });
      DEV.report['elem-choose:chain'] = () => ({ a: [m1.rotation.z, m2.rotation.z], teeth: [n1, n2], err: [chainErr(ch, c1, n1, sprocketR(n1, p), m1.rotation.z), chainErr(ch, c2, n2, sprocketR(n2, p), m2.rotation.z)] });
    }
    X.devices.forEach((d, k) => f.label(d, XS[k]!, 0.09, 0.26));
    DEV.report[CHOOSE.id] = () => ({ i: this.i, total: this.total(), result: this.res?.kind() });
    this.mount({ dist: 3.05, h: 0.8, look: 0.3, notes: ['simple'] });
  }
  private total(): number {
    return this.easy ? 4 : 6;
  }
  protected build(p: ExpPanel): void {
    this.cnt = el('p', 'em-sec');
    this.card = el('p', 'em-tip');
    p.body.append(this.cnt, this.card);
    this.seg = picks(p.body, 'dev', X.devices, -1, (i) => {
      this.hand();
      this.answer(i);
    });
  }
  protected closed(): void {
    this.card = this.cnt = null;
    this.seg = null;
  }
  private ask(): void {
    const n = this.total();
    if (this.i >= n) return;
    if (this.cnt) this.cnt.textContent = fill(X.count, { 수: this.i + 1, 모두: n });
    if (this.card) this.card.textContent = X.cases[this.i]!.q;
    this.seg?.set(-1);
  }
  private answer(d: number): void {
    if (this.wait > 0 || this.i >= this.total()) return;
    const c = X.cases[this.i]!;
    this.seg?.set(d);
    this.flash = { i: d, t: 1.6 };
    if (d === c.a) {
      this.i++;
      const end = this.i >= this.total();
      this.res?.set('ok', end ? `${c.ok} ${X.success}` : c.ok);
      if (!end) this.wait = 1.7;
      return;
    }
    // 틀린 까닭: 방향 → 거리 → 정확함 차례로 살핀다
    const far = this.i === 2 || this.i === 3;
    const exact = this.i !== 1 && this.i !== 3;
    const isFar = d >= 4;
    const slips = d === 0 || d === 4;
    let why = '';
    if (this.i >= 4 ? !slips : d === 2 || d === 3) why = fill(X.bad.dir, { 방향: X.dirs[d]! });
    else if (this.i >= 4) why = X.bad.slip;
    else if (far && !isFar) why = X.bad.far;
    else if (!far && isFar) why = X.bad.near;
    else if (exact && slips) why = X.bad.slip;
    else why = X.bad.exact;
    this.res?.set('bad', why);
  }
  protected reset(): void {
    this.i = 0;
    this.wait = 0;
    this.ask();
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [[0.6, () => this.answer(0)]];
    for (let k = 0; k < this.total(); k++) s.push([3.4 + k * 3, () => this.answer(X.cases[k]!.a)]);
    return s;
  }
  tick(dt: number): void {
    this.th -= dt * 1.1;
    for (const s of this.spin) s(this.th);
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) this.ask();
    }
    if (this.flash.i >= 0) {
      this.flash.t -= dt;
      this.hot.emissiveIntensity = 0.5 + 0.4 * Math.sin(this.flash.t * 10);
      const on = this.flash.t > 0;
      this.units.forEach((u, k) => u.forEach((m) => (m.material = on && k === this.flash.i ? this.hot : this.f.c.M.vc)));
      if (!on) this.flash.i = -1;
    }
  }
}

export const buildChoose = (f: Frame): Lab => new ChooseLab(f);
