// bot-service 집과 가게의 로봇 — 작은 로봇 여섯을 하는 일에 따라 세 갈래(산업용 · 서비스 · 탐사용)로 나눈다. 보통은 이어서 개인용 서비스 로봇 고르기.
// 로봇마다 하는 일을 짧게 되풀이한다. 바퀴로 가는 것은 간 거리만큼 바퀴가 구른다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, ease, el, photoStand, smooth } from '../common';
import { SERVICE, X_SERVICE as X, fill } from '../data';
import { Asker, DEV, Lab, Sorter, setText, show, turnAsk, type Frame } from '../kit';
import { COL, TAU, ball, box, cylX, cylY, cylZ, join, linkG, paint, rodG } from '../mech';
import { ik } from '../arm';

/** 카드 차례: 청소기 · 산업용 팔 · 농업 · 탐사 · 교육용 · 건설 */
const AT: [number, number, number][] = [[-1.0, 0, 0.4], [0, 0.12, -0.34], [0.86, 0.12, -0.34], [0.95, 0, 0.4], [0, 0, 0.42], [-0.86, 0.12, -0.34]];
const BIN_COL = [0xf0903c, 0x4a8fd6, 0x9a6ad0];
const IDLE = 0xcfc8bd;

class ServiceLab extends Lab {
  private bots: THREE.Group[] = [];
  private anim: ((t: number) => void)[] = [];
  private pads: THREE.InstancedMesh;
  private ring: THREE.Mesh;
  private sel = -1;
  private put = X.cards.map(() => false);
  private ask = false;
  private good: number[] = [];
  private bad = -1;
  private sorter: Sorter | null = null;
  private asker: Asker | null = null;
  private count: HTMLElement | null = null;

  constructor(f: Frame) {
    super(f, SERVICE, X);
    const { c } = f;
    f.S(box(2.9, 0.12, 0.62, 0, 0.06, 0), c.M.navy, 0, 0, -0.36);
    this.pads = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.27, 0.27, 0.012, 44), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 6);
    const m4 = new THREE.Matrix4();
    AT.forEach(([x, y, z], i) => {
      this.pads.setMatrixAt(i, m4.makeTranslation(x, y + 0.006, z));
      const g = new THREE.Group();
      g.position.set(x, y + 0.012, z);
      f.g.add(g);
      this.bots.push(g);
      f.label(X.names[i]!, x, y + (y ? -0.055 : 0.03), z + (y ? 0.315 : 0.3));
    });
    f.g.add(this.pads);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.31, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2c230, side: THREE.DoubleSide }));
    f.g.add(this.ring);
    const mk = (p: THREE.Object3D, ...g: THREE.BufferGeometry[]): THREE.Mesh => {
      const m = new THREE.Mesh(join(g), c.M.vc);
      p.add(m);
      return m;
    };
    const wheel = (r: number, w: number, col: number = COL.black): THREE.BufferGeometry[] => [paint(cylZ(r, w, 0, 0, 0, 24), col), paint(cylZ(r * 0.5, w + 0.006, 0, 0, 0, 16), COL.steel), paint(box(r * 1.6, 0.006, w + 0.004), COL.white), paint(box(0.006, r * 1.6, w + 0.004), COL.white)];
    const [vac, arm, farm, rover, edu, build] = this.bots as [THREE.Group, THREE.Group, THREE.Group, THREE.Group, THREE.Group, THREE.Group];

    // 0 로봇 청소기: 둥근 길을 따라 돈다
    {
      const g = new THREE.Group();
      vac.add(g);
      mk(g, paint(cylY(0.11, 0.04, 0, 0.032, 0, 44), COL.white), paint(cylY(0.112, 0.012, 0, 0.03, 0, 44), COL.dark), paint(cylY(0.03, 0.02, -0.01, 0.06, 0, 24), COL.black), paint(cylY(0.012, 0.006, 0.05, 0.054, 0.03, 16), COL.green), paint(box(0.02, 0.018, 0.1, 0.1, 0.03, 0), COL.black));
      const brush = mk(g, ...[0, 1, 2].map((k) => paint(box(0.05, 0.003, 0.004, 0.025, 0, 0).rotateY((k * TAU) / 3), COL.orange)));
      brush.position.set(0.075, 0.008, 0.07);
      this.anim.push((t) => {
        const a = t * 0.7;
        g.position.set(0.12 * Math.cos(a), 0, 0.12 * Math.sin(a));
        g.rotation.y = -a - Math.PI / 2;
        brush.rotation.y = t * 9;
      });
    }
    // 1 산업용 로봇 팔: 두 곳 사이로 작은 상자를 옮긴다
    {
      const tur = new THREE.Group();
      const up = new THREE.Group();
      const fo = new THREE.Group();
      mk(arm, paint(cylY(0.08, 0.03, 0, 0.015, 0, 32), COL.dark));
      arm.add(tur);
      tur.add(up);
      up.position.y = 0.17;
      up.add(fo);
      fo.position.x = 0.16;
      mk(tur, paint(cylY(0.034, 0.14, 0, 0.1, 0, 26), COL.orange), paint(cylZ(0.036, 0.07, 0, 0.17, 0, 26), COL.orange));
      mk(up, paint(linkG(0.16, 0.044, 0.022, 0.008).translate(0, 0, 0.046), COL.orange), paint(cylZ(0.02, 0.05, 0.16, 0, 0.03, 20), COL.dark));
      mk(fo, paint(linkG(0.12, 0.034, 0.022, 0.007), COL.orange), paint(box(0.02, 0.024, 0.06, 0.13, 0, 0), COL.navy), paint(box(0.04, 0.014, 0.008, 0.155, 0, 0.022), COL.dark), paint(box(0.04, 0.014, 0.008, 0.155, 0, -0.022), COL.dark));
      const cube = mk(arm, paint(box(0.034, 0.034, 0.034), COL.gold));
      this.anim.push((t) => {
        const p = (t % 8) / 4;
        const back = p >= 1;
        const q = p % 1;
        const lift = smooth(0.1, 0.25, q) - smooth(0.75, 0.9, q);
        const turn = smooth(0.25, 0.75, q);
        const w = (back ? 1 - turn : turn) * 1.8 + 0.6;
        const y = 0.02 + 0.1 * lift;
        const [a, e] = ik(0.2, y - 0.17, 0.16, 0.17);
        tur.rotation.y = -w;
        up.rotation.z = a;
        fo.rotation.z = e;
        cube.position.set(0.2 * Math.cos(w), y, 0.2 * Math.sin(w));
        cube.rotation.y = -w;
      });
    }
    // 2 농업 로봇: 이랑 위를 오가며 물을 준다
    {
      const beds = [paint(box(0.44, 0.016, 0.05, 0, 0.008, 0), 0x7a5230)];
      for (let i = 0; i < 5; i++) beds.push(paint(new THREE.ConeGeometry(0.016, 0.04, 10).translate(-0.18 + i * 0.09, 0.034, 0), COL.green));
      mk(farm, ...beds);
      const g = new THREE.Group();
      farm.add(g);
      const b = [paint(box(0.2, 0.03, 0.2, 0, 0.13, 0), COL.green), paint(cylX(0.034, 0.12, -0.02, 0.175, 0, 24), COL.white), paint(cylY(0.006, 0.05, 0.05, 0.1, 0, 10), COL.dark), paint(new THREE.ConeGeometry(0.014, 0.02, 14).translate(0.05, 0.075, 0), COL.dark)];
      for (const x of [-0.08, 0.08]) for (const z of [-0.085, 0.085]) b.push(paint(box(0.014, 0.09, 0.012, x, 0.075, z), COL.dark));
      mk(g, ...b);
      const ws = [-0.08, 0.08].flatMap((x) => [-0.102, 0.102].map((z) => {
        const m = mk(g, ...wheel(0.034, 0.018));
        m.position.set(x, 0.034, z);
        return m;
      }));
      this.anim.push((t) => {
        const x = 0.09 * Math.sin(t * 0.8);
        g.position.x = x;
        for (const w of ws) w.rotation.z = -x / 0.034;
      });
    }
    // 3 바퀴 탐사 로봇: 울퉁불퉁한 땅을 살핀다
    {
      const g = new THREE.Group();
      rover.add(g);
      const b = [paint(box(0.18, 0.04, 0.12, 0, 0.09, 0), COL.cream), paint(box(0.2, 0.008, 0.16, -0.01, 0.116, 0), 0x27467e), paint(cylY(0.007, 0.1, 0.07, 0.16, 0, 12), COL.steel), paint(box(0.03, 0.026, 0.05, 0.075, 0.215, 0), COL.dark)];
      for (const s of [-1, 1]) b.push(paint(rodG([-0.1, 0.034, s * 0.085], [-0.02, 0.08, s * 0.075], 0.006), COL.dark), paint(rodG([0, 0.034, s * 0.085], [-0.02, 0.08, s * 0.075], 0.006), COL.dark), paint(rodG([0.1, 0.034, s * 0.085], [-0.02, 0.08, s * 0.075], 0.006), COL.dark));
      mk(g, ...b);
      const ws = [-0.1, 0, 0.1].flatMap((x) => [-0.1, 0.1].map((z) => {
        const m = mk(g, ...wheel(0.034, 0.026, COL.steel));
        m.position.set(x, 0.034, z);
        return m;
      }));
      mk(rover, ...[[-0.2, 0.17, 0.02], [0.19, -0.17, 0.026], [-0.12, -0.2, 0.018], [0.2, 0.13, 0.016]].map(([x, z, r]) => paint(new THREE.DodecahedronGeometry(r!).translate(x!, r! * 0.6, z!), 0xb0633c)));
      this.anim.push((t) => {
        const x = 0.05 * Math.sin(t * 0.5);
        g.position.x = x;
        for (const w of ws) w.rotation.z = -x / 0.034;
      });
    }
    // 4 교육용 로봇: 두 바퀴로 제자리에서 돌며 그림 카드의 색을 읽는다(얼굴 없음)
    {
      const g = new THREE.Group();
      edu.add(g);
      mk(g, paint(box(0.12, 0.07, 0.11, 0, 0.065, 0), COL.gold), paint(box(0.006, 0.045, 0.08, 0.062, 0.072, 0), COL.black), paint(box(0.002, 0.012, 0.05, 0.066, 0.08, 0), COL.teal), paint(cylY(0.018, 0.02, -0.02, 0.11, 0, 20), COL.red), paint(ball(0.012, 0.05, 0.012, 0), COL.steel), paint(box(0.012, 0.03, 0.02, 0.066, 0.034, 0), COL.navy));
      const ws = [-1, 1].map((s) => {
        const m = mk(g, ...wheel(0.034, 0.016, COL.blue));
        m.position.set(-0.02, 0.034, s * 0.066);
        return m;
      });
      mk(edu, ...[COL.red, COL.green, COL.blue].map((col, i) => paint(box(0.06, 0.003, 0.06).translate(0.165 * Math.cos(-0.7 + i * 0.7), 0.002, 0.165 * Math.sin(-0.7 + i * 0.7)), col)));
      this.anim.push((t) => {
        const a = 0.7 * Math.sin(t * 0.7);
        g.rotation.y = -a;
        // 제자리 회전: 두 바퀴가 서로 반대로 돈다
        ws.forEach((w, i) => (w.rotation.z = ((i ? 1 : -1) * a * 0.066) / 0.034));
      });
    }
    // 5 건설 현장 로봇: 궤도 위의 팔이 벽판에 나사를 조인다
    {
      const b = [paint(box(0.18, 0.05, 0.1, -0.05, 0.07, 0), COL.gold), paint(box(0.08, 0.06, 0.08, -0.08, 0.12, 0), COL.dark), paint(box(0.03, 0.3, 0.26, 0.2, 0.15, 0), COL.wood), paint(box(0.034, 0.01, 0.26, 0.2, 0.1, 0), COL.woodDark), paint(box(0.034, 0.01, 0.26, 0.2, 0.2, 0), COL.woodDark)];
      for (const s of [-1, 1]) b.push(paint(box(0.18, 0.05, 0.03, -0.05, 0.03, s * 0.07), COL.black), paint(cylZ(0.025, 0.03, -0.14, 0.03, s * 0.07, 18), COL.black), paint(cylZ(0.025, 0.03, 0.04, 0.03, s * 0.07, 18), COL.black));
      mk(build, ...b);
      const g = new THREE.Group();
      build.add(g);
      mk(g, paint(box(0.12, 0.024, 0.024, -0.01, 0.17, 0), COL.orange), paint(cylX(0.022, 0.05, 0.06, 0.17, 0, 20), COL.dark));
      mk(build, paint(cylY(0.014, 0.05, -0.05, 0.155, 0, 14), COL.steel));
      const bit = mk(g, paint(cylX(0.006, 0.06, 0, 0, 0, 10), COL.steel), paint(box(0.05, 0.004, 0.012), COL.steel));
      bit.position.set(0.112, 0.17, 0);
      this.anim.push((t) => {
        const p = (t % 4) / 4;
        g.position.x = 0.04 * (smooth(0.15, 0.35, p) - smooth(0.7, 0.9, p));
        bit.rotation.x = p > 0.3 && p < 0.7 ? t * 16 : 0;
      });
    }
    photoStand(c, f.slot, f.top, { lx: -1.36, lz: -0.6, y: 0.52, width: 0.46 });
    photoStand(c, f.slot, f.top, { lx: 1.36, lz: -0.6, y: 0.52, width: 0.46, index: 1 });
    DEV.report[SERVICE.id] = () => ({ sel: this.sel, 나눔: this.put.filter(Boolean).length, 물음: this.ask, 답: this.q.ok, result: this.res?.kind() });
  }
  private get q() {
    return turnAsk(X.ask, 4, 1);
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    this.count = el('p', 'rbt-count');
    p.body.appendChild(this.count);
    this.sorter = new Sorter(p.body, X.cards, X.bins, (i) => this.stay(() => this.pick(i)), (b) => this.stay(() => this.drop(b)), true);
    this.asker = new Asker(p.body, 4, (i) => this.stay(() => this.answer(i)));
  }
  protected reset(): void {
    this.sel = -1;
    this.put = X.cards.map(() => false);
    this.ask = false;
    this.good = [];
    this.bad = -1;
    this.draw();
  }
  protected closed(): void {
    this.sorter = null;
    this.asker = null;
    this.count = null;
  }
  private draw(): void {
    this.sorter?.update(this.easy, this.sel, this.put);
    show(this.sorter?.root ?? null, !this.ask);
    this.asker?.show(this.ask ? this.q : null, this.good, this.bad);
    setText(this.count, fill(X.count, { 수: this.put.filter(Boolean).length }));
    const col = new THREE.Color();
    X.cards.forEach((q, i) => this.pads.setColorAt(i, col.setHex(this.put[i] ? BIN_COL[q.bin]! : IDLE)));
    this.pads.instanceColor!.needsUpdate = true;
  }
  private pick(i: number): void {
    this.sel = this.sel === i ? -1 : i;
    this.res?.set('', '');
    this.draw();
  }
  private drop(b: number): void {
    if (this.sel < 0) {
      this.res?.set('info', X.first);
      return;
    }
    const q = X.cards[this.sel]!;
    if (q.bin !== b) {
      this.res?.set('bad', q.why);
      return;
    }
    this.put[this.sel] = true;
    this.sel = -1;
    if (this.put.every(Boolean)) {
      if (this.easy) this.finish(X.ok);
      else {
        this.ask = true;
        this.res?.set('', '');
      }
    } else this.res?.set('info', fill(X.good, { 이름: q.name, 칸: X.bins[b]![0] }));
    this.draw();
  }
  private answer(i: number): void {
    const q = this.q;
    if (!q.ok.includes(i)) {
      this.bad = i;
      this.res?.set('bad', q.why[i]!);
    } else {
      this.bad = -1;
      if (!this.good.includes(i)) this.good.push(i);
      if (this.good.length === q.ok.length) this.finish(X.okNormal);
      else this.res?.set('info', q.why[i]!);
    }
    this.draw();
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    X.cards.forEach((q, i) => out.push([1 + i * 2, () => this.pick(i)], [2.2 + i * 2, () => this.drop(q.bin)]));
    if (!this.easy) this.q.ok.forEach((a, k) => out.push([14.5 + k * 1.6, () => this.answer(a)]));
    return out;
  }
  tick(dt: number, t: number): void {
    this.anim.forEach((a) => a(t));
    this.ring.visible = this.sel >= 0;
    if (this.sel >= 0) {
      const [x, y, z] = AT[this.sel]!;
      this.ring.position.set(x, y + 0.014, z);
    }
    this.bots.forEach((g, i) => g.scale.setScalar(ease(g.scale.x, i === this.sel ? 1.18 : 1, dt, 8)));
  }
}

export function buildService(f: Frame): Part {
  const l = new ServiceLab(f);
  l.mount({ dist: 3.05, h: 1.25, look: 0.12, notes: ['simple', 'size'] });
  return { update: (dt, t) => l.update(dt, t) };
}
