// elem-machine 「기계는 무엇으로 이루어졌나」 — 받침대에 세워 뒷바퀴가 뜬 전기 자전거. 페달 → 크랭크(이 20) → 체인 → 뒤 스프로킷(이 10) → 뒷바퀴가 실제 물림대로 돈다.
// 조작 1: 부품 카드 다섯 장을 입력 · 기능 · 출력 · 몸체 칸에(틀리면 부품마다 까닭). 조작 2: 뒷바퀴 → 체인 → 크랭크 → 페달 차례로 떼어 보기(하나라도 떼면 멈춤).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { el, btn, ease, ELEM_COLOR } from '../common';
import { MACHINE, X_MACHINE as X, UI, fill } from '../data';
import { type Frame, Lab, addRow, picks, DEV } from '../kit';
import { COL, Chain, box, chainErr, cylX, cylZ, join, paint, ringG, rodG, sprocketG, sprocketR } from '../mech';

const P = 0.04;
const N1 = 20;
const N2 = 10;
const BB: [number, number] = [0.04, 0.36];
const RW = 0.3;
const CH_Z = 0.05;

class MachineLab extends Lab {
  private th = 0;
  private chain: Chain;
  private crank: THREE.Mesh;
  private wheel: THREE.Mesh;
  private pedals: THREE.InstancedMesh;
  private frame: THREE.Mesh;
  private hot: THREE.MeshStandardMaterial;
  private speed = 1;
  private off = [0, 0, 0, 0];
  private taken = 0;
  private sel = -1;
  private placed = new Set<number>();
  private flash: { m: THREE.Mesh | THREE.InstancedMesh; t: number }[] = [];
  private cards: ReturnType<typeof picks> | null = null;
  private bins: HTMLButtonElement[] = [];
  private tip: HTMLElement | null = null;

  constructor(f: Frame) {
    super(f, MACHINE, X);
    const M = f.c.M;
    this.hot = M.vc.clone();
    this.hot.emissive = new THREE.Color(ELEM_COLOR);
    this.chain = new Chain(M.vc, BB, N1, 0.45, N2, P, 0.01, Math.PI - 0.04);
    this.chain.group.position.z = CH_Z;
    f.g.add(this.chain.group);
    const [ax, ay] = this.chain.center2;
    // ── 뒷바퀴(살 · 허브 · 톱니 묶음) ──
    const spokes: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      spokes.push(paint(rodG([0.018 * Math.cos(a), 0.018 * Math.sin(a), 0], [(RW - 0.03) * Math.cos(a), (RW - 0.03) * Math.sin(a), 0], 0.0022, 5), i === 0 ? COL.red : COL.steel));
    }
    const wheelG = (): THREE.BufferGeometry[] => [paint(new THREE.TorusGeometry(RW - 0.014, 0.014, 10, 56), COL.black), paint(ringG(RW - 0.036, RW - 0.022, 0.018), COL.steel)];
    this.wheel = f.solid(
      join([
        ...wheelG(),
        ...spokes.map((g) => g.clone()),
        paint(cylZ(0.022, 0.09), COL.dark),
        sprocketG(N2, P, 0.008, COL.brass, { hub: 0.02 }).translate(0, 0, CH_Z),
        sprocketG(13, P, 0.005, COL.steel, { hub: 0.02 }).translate(0, 0, CH_Z - 0.024),
        sprocketG(15, P, 0.005, COL.steel, { hub: 0.02 }).translate(0, 0, CH_Z - 0.034)
      ]),
      ax,
      ay
    );
    // ── 크랭크(앞 스프로킷 + 팔 둘) ──
    this.crank = f.solid(
      join([
        sprocketG(N1, P, 0.008, COL.brass, { hub: 0.024, windows: 5 }).translate(0, 0, CH_Z),
        paint(cylZ(0.013, 0.2), COL.dark),
        paint(box(0.165, 0.02, 0.012, 0.0725, 0, 0.09), COL.steel),
        paint(box(0.165, 0.02, 0.012, -0.0725, 0, -0.09), COL.steel)
      ]),
      BB[0],
      BB[1]
    );
    this.pedals = new THREE.InstancedMesh(join([paint(box(0.075, 0.018, 0.06), COL.red), paint(cylZ(0.006, 0.075), COL.steel)]), M.vc, 2);
    this.pedals.frustumCulled = false;
    f.g.add(this.pedals);
    // ── 몸체(프레임 · 핸들 · 안장 · 앞바퀴 · 배터리) ──
    const fr: THREE.BufferGeometry[] = [];
    const tube = (a: [number, number, number], b: [number, number, number], r: number, col = COL.blue): void => {
      fr.push(paint(rodG(a, b, r, 12), col));
    };
    tube([BB[0], BB[1], 0], [-0.08, 0.76, 0], 0.014);
    tube([-0.068, 0.72, 0], [0.37, 0.735, 0], 0.013);
    tube([BB[0], BB[1], 0], [0.385, 0.665, 0], 0.016);
    tube([0.355, 0.79, 0], [0.392, 0.635, 0], 0.017);
    tube([-0.08, 0.74, 0], [-0.1, 0.84, 0], 0.01, COL.steel);
    for (const s of [-1, 1]) {
      tube([BB[0], BB[1], s * 0.018], [ax, ay, s * 0.072], 0.007);
      tube([-0.072, 0.72, s * 0.016], [ax, ay, s * 0.072], 0.006);
      tube([0.392, 0.64, s * 0.03], [0.51, RW + 0.07, s * 0.03], 0.008);
      tube([0.345, 0.88, 0], [0.33, 0.885, s * 0.17], 0.009, COL.steel);
      tube([0.33, 0.885, s * 0.12], [0.325, 0.887, s * 0.19], 0.014, COL.black);
    }
    tube([0.392, 0.64, -0.034], [0.392, 0.64, 0.034], 0.011);
    tube([0.355, 0.79, 0], [0.345, 0.88, 0], 0.011, COL.steel);
    fr.push(paint(cylZ(0.026, 0.05, BB[0], BB[1], 0), COL.blue));
    for (const s of [-1, 1]) fr.push(paint(cylZ(0.012, 0.012, ax, ay, s * 0.074), COL.dark));
    fr.push(paint(box(0.2, 0.03, 0.1, -0.11, 0.85, 0), COL.black));
    fr.push(paint(box(0.17, 0.055, 0.05).rotateZ(0.725).translate(0.215, 0.565, 0), COL.black));
    // 앞바퀴(이 받침대에서는 돌지 않음)
    const front = [...wheelG(), ...spokes, paint(cylZ(0.016, 0.08), COL.dark)];
    fr.push(join(front).translate(0.51, RW + 0.07, 0));
    // 뒤 브레이크 신발(테 양옆)
    for (const s of [-1, 1]) {
      const bx = ax + 0.2;
      const by = ay + 0.185;
      fr.push(paint(box(0.05, 0.014, 0.01).rotateZ(-0.8).translate(bx, by, s * 0.016), COL.red));
      fr.push(paint(rodG([bx, by, s * 0.018], [ax + 0.215, ay + 0.205, s * 0.045], 0.004, 6), COL.steel));
    }
    this.frame = f.solid(join(fr));
    // ── 받침대(고정) ──
    f.S(box(0.62, 0.03, 0.34, 0.1, 0.015, 0), M.woodDark);
    f.S(rodG([BB[0], 0.02, 0], [BB[0], BB[1] - 0.024, 0], 0.012), M.steelDark);
    f.S(rodG([0.17, 0.02, 0], [0.17, 0.458, 0], 0.012), M.steelDark);
    f.S(cylX(0.004, 0.13, 0.105, 0.2, 0), M.steelDark);
    const L = X.labels;
    f.label(L.wheel, ax - 0.3, ay + 0.34, 0.1);
    f.label(L.gears, ax - 0.14, 0.1, 0.12);
    f.label(L.chain, -0.18, 0.18, 0.16);
    f.label(L.crank, 0.02, 0.05, 0.2);
    f.label(L.pedal, 0.32, 0.17, 0.2);
    f.label(L.frame, 0.12, 0.8, 0.05);
    f.label(L.battery, 0.42, 0.52, 0.12);
    f.label(L.brake, ax + 0.12, ay + 0.28, 0.12);
    DEV.report[MACHINE.id] = () => {
      const w = this.wheel.rotation.z;
      const c = this.crank.rotation.z;
      return {
        crank: c,
        wheel: w,
        teeth: [N1, N2],
        errFront: chainErr(this.chain, BB, N1, sprocketR(N1, P), c),
        errRear: chainErr(this.chain, this.chain.center2, N2, sprocketR(N2, P), w),
        placed: this.placed.size,
        taken: this.taken
      };
    };
    this.pose();
    this.mount({ dist: 2.0, h: 0.85, look: 0.45, notes: ['simple', 'size'] });
  }

  protected build(p: ExpPanel): void {
    this.cards = picks(p.body, 'card', X.parts.map((q) => q.name), -1, (i) => {
      this.hand();
      this.pick(i);
    });
    this.tip = el('p', 'mk-exp-note');
    p.body.appendChild(this.tip);
    const g = el('div', 'em-bins');
    this.bins = X.bins.map((b, i) => {
      const e = btn('', `bin${i}`, () => {
        this.hand();
        this.drop(i);
      }, '');
      e.title = b;
      g.appendChild(e);
      return e;
    });
    p.body.appendChild(g);
    p.body.appendChild(el('p', 'em-sec', X.takeHead));
    addRow(
      p.body,
      btn(UI.explode, 'take', () => {
        this.hand();
        this.take();
      }),
      btn(UI.rebuild, 'back', () => {
        this.hand();
        this.taken = 0;
        this.res?.set('info', X.back);
      })
    );
  }
  protected closed(): void {
    this.cards = null;
    this.bins = [];
    this.tip = null;
  }
  private pick(i: number): void {
    if (this.placed.has(i)) return;
    this.sel = i;
    this.cards?.set(i);
    this.glow(i);
    if (this.tip) this.tip.textContent = this.easy ? `${X.parts[i]!.name} — ${X.parts[i]!.does}` : X.parts[i]!.name;
  }
  private meshOf(i: number): (THREE.Mesh | THREE.InstancedMesh)[] {
    return [[this.pedals], [this.crank], this.chain.group.children as THREE.InstancedMesh[], [this.wheel], [this.frame]][i] as THREE.Mesh[];
  }
  private glow(i: number): void {
    for (const m of this.meshOf(i)) this.flash.push({ m, t: 1.4 });
  }
  private drop(b: number): void {
    if (this.sel < 0) {
      this.res?.set('info', X.pickFirst);
      return;
    }
    const q = X.parts[this.sel]!;
    this.bins.forEach((e) => e.classList.remove('bad'));
    if (q.bin !== b) {
      this.bins[b]?.classList.add('bad');
      this.res?.set('bad', q.why);
      return;
    }
    this.placed.add(this.sel);
    this.cards?.buttons[this.sel]?.classList.add('done');
    this.glow(this.sel);
    this.sel = -1;
    this.cards?.set(-1);
    this.paintBins();
    if (this.placed.size === X.parts.length) this.res?.set('ok', X.success);
    else this.res?.set('info', fill(X.right, { 부품: q.name, 하는: q.does }));
  }
  private paintBins(): void {
    this.bins.forEach((e, i) => {
      const names = X.parts.filter((q, k) => q.bin === i && this.placed.has(k)).map((q) => q.name);
      e.textContent = `${X.bins[i]} — ${X.binDo[i]}${names.length ? ` · ${names.join(', ')}` : ''}`;
      e.classList.toggle('good', names.length > 0);
      e.classList.remove('bad');
    });
  }
  private take(): void {
    if (this.taken >= 4) return;
    this.res?.set('info', X.taken[this.taken]!);
    this.taken++;
  }
  protected reset(): void {
    this.taken = 0;
    this.sel = -1;
    this.placed.clear();
    this.cards?.set(-1);
    this.cards?.buttons.forEach((b) => b.classList.remove('done'));
    if (this.tip) this.tip.textContent = '';
    this.paintBins();
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [
      [0.3, () => this.pick(0)],
      [1.3, () => this.drop(1)]
    ];
    let t = 3.4;
    X.parts.forEach((q, i) => {
      s.push([t, () => this.pick(i)], [t + 0.9, () => this.drop(q.bin)]);
      t += 2.0;
    });
    return s;
  }
  private pose(): void {
    this.crank.rotation.z = this.th;
    this.wheel.rotation.z = this.chain.set(this.th);
    const m = new THREE.Matrix4();
    const z = this.off[3]! * 0.42;
    for (const s of [1, -1]) {
      m.makeTranslation(BB[0] + s * 0.15 * Math.cos(this.th), BB[1] + s * 0.15 * Math.sin(this.th), s * 0.132 + z);
      this.pedals.setMatrixAt(s > 0 ? 0 : 1, m);
    }
    this.pedals.instanceMatrix.needsUpdate = true;
    const [ax] = this.chain.center2;
    this.wheel.position.x = ax - this.off[0]! * 0.34;
    this.chain.group.position.z = CH_Z + this.off[1]! * 0.16;
    this.crank.position.z = this.off[2]! * 0.3;
  }
  tick(dt: number): void {
    this.speed = ease(this.speed, this.taken ? 0 : 1, dt, 5);
    // 앞(오른쪽)으로 나아가는 쪽 = 앞에서 볼 때 시계 방향
    this.th -= dt * 1.5 * this.speed;
    for (let i = 0; i < 4; i++) this.off[i] = ease(this.off[i]!, this.taken > i ? 1 : 0, dt, 5);
    this.pose();
    if (this.flash.length) {
      this.hot.emissiveIntensity = 0.7 + 0.5 * Math.sin(this.flash[0]!.t * 12);
      for (const q of this.flash) {
        q.t -= dt;
        q.m.material = q.t > 0 ? this.hot : this.f.c.M.vc;
      }
      this.flash = this.flash.filter((q) => q.t > 0);
    }
  }
}

export const buildMachine = (f: Frame): Lab => new MachineLab(f);
