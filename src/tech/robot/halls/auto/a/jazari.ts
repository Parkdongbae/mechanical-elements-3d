// auto-jazari 「캠으로 움직이는 물시계 인형」 — 한 축에 박힌 캠 셋이 함께 돌며, 볼록한 곳이 위로 오는 차례대로 인형의 팔 · 지레 · 새를 움직인다.
// 캠마다 볼록한 곳의 자리(1·2·3 = 처음에서 1/6, 3/6, 5/6 바퀴 뒤에 위로 옴)를 고르고 한 바퀴 돌려 차례를 견준다. 축은 비스듬히 놓아 캠의 앞면이 셋 다 보인다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, el, photoStand, ease } from '../common';
import { Cam, dollG, followerG, lobeR } from '../cam';
import { JAZARI, X_JAZARI as X, fill } from '../data';
import { type Frame, Lab, LBL, addRow, picks, DEV } from '../kit';
import { ZONE_COLOR } from '../common';
import { COL, TAU, ball, box, cylY, cylZ, handleG, join, lathe, paint, ringG, rodG } from '../mech';

const AY = 0.2;
const RHO = 0.014;
const R0 = 0.07;
const H = 0.055;
const Z = [0.27, 0, -0.27];
const TABLE = 0.42;
const LEN = 0.26;
const PSI = 0.84;
/** 볼록한 곳이 위로 오는 때(바퀴) */
const WHEN = [1 / 6, 3 / 6, 5 / 6];
const GOAL = [[0, 1, 2], [2, 0, 1]];
const YR = AY + R0 + RHO + LEN;
/** 팔·지레의 축에서 종동절까지 가로 거리 */
const ARM = 0.075;

class JazariLab extends Lab {
  private spot = [0, 1, 2];
  private th = 0;
  private sp = 1;
  private left = 0;
  private cams: Cam[];
  private shaft: THREE.Mesh;
  private disks: THREE.Mesh[];
  private rods: THREE.Mesh[];
  private arm: THREE.Mesh;
  private lever: THREE.Mesh;
  private bird: THREE.Mesh;
  private wings: THREE.Mesh;
  private peak: [number, number][] = [];
  private ks: ReturnType<typeof picks>[] = [];
  private line: HTMLElement | null = null;

  constructor(f: Frame) {
    super(f, JAZARI, X);
    const M = f.c.M;
    const g = new THREE.Group();
    g.rotation.y = PSI;
    g.position.x = 0.12;
    f.g.add(g);
    const mk = (geo: THREE.BufferGeometry, x = 0, y = 0, z = 0): THREE.Mesh => {
      const m = new THREE.Mesh(geo, M.vc);
      m.position.set(x, y, z);
      m.castShadow = true;
      g.add(m);
      return m;
    };
    // 캠마다 볼록한 곳은 캠 각도 0 에 두고, 축에 박힌 자리(각도)는 rotation 으로
    this.cams = Z.map(() => new Cam(lobeR(R0, H, 0, 0.9), RHO));
    this.disks = Z.map((z, i) => mk(this.cams[i]!.geo(0.03, [COL.brass, COL.bronze, COL.teal][i]!, { hub: 0.022 }), 0, AY, z));
    this.shaft = mk(join([paint(cylZ(0.012, 0.86, 0, 0, 0, 18), COL.steel), handleG(0.08).translate(0, 0, 0.43)]), 0, AY, 0);
    this.rods = Z.map((z) => mk(followerG(RHO, LEN, 0.008), 0, 0, z));
    // 인형(몸은 움직이지 않음) + 오른팔(어깨에서 돌고, 종동절 끝이 팔을 밀어 올림)
    const body = join([dollG(0.3, COL.blue, COL.red).rotateY(Math.PI / 2 - PSI + 0.35).translate(-ARM - 0.015, TABLE, Z[0]!), paint(cylZ(0.008, 0.05, -ARM, YR, Z[0]!, 12), COL.dark)]);
    mk(body);
    this.arm = mk(join([paint(box(0.13, 0.018, 0.018, 0.055, 0.01, 0), COL.blue), paint(ball(0.014, 0.125, 0.01, 0, 12), COL.skin), paint(rodG([0.125, 0.0, 0], [0.135, 0.08, 0], 0.004, 6), COL.wood), paint(box(0.05, 0.034, 0.003, 0.16, 0.07, 0), COL.red)]), -ARM, YR, Z[0]!);
    // 지레: 받침대 위 축에서 까딱. 왼쪽 끝을 종동절이 밀어 올리면 오른쪽 끝이 내려간다
    this.lever = mk(join([paint(box(0.26, 0.014, 0.026, 0.02, 0.007, 0), COL.wood), paint(cylZ(0.008, 0.04, 0, 0, 0, 12), COL.dark), paint(ball(0.018, 0.14, 0.026, 0, 14), COL.gold)]), ARM, YR, Z[1]!);
    mk(join([paint(box(0.02, YR - TABLE - 0.012, 0.05, 0, (YR - TABLE - 0.012) / 2, 0), COL.woodDark), paint(box(0.07, 0.012, 0.07, 0, 0.006, 0), COL.woodDark)]), ARM, TABLE, Z[1]!);
    // 새: 종동절 끝에 앉아 오르내림, 날개는 올라갈 때 펴진다
    const bz = Z[2]!;
    this.bird = mk(join([paint(new THREE.SphereGeometry(0.045, 20, 14).scale(1.35, 0.85, 0.8).translate(0, 0.045, 0), COL.green), paint(ball(0.026, 0.055, 0.085, 0, 16), COL.green), paint(new THREE.ConeGeometry(0.009, 0.03, 10).rotateZ(-Math.PI / 2).translate(0.092, 0.084, 0), COL.gold), paint(box(0.06, 0.008, 0.03, -0.075, 0.055, 0).rotateZ(0.15), COL.teal), ...[-1, 1].map((s) => paint(ball(0.0045, 0.068, 0.092, s * 0.02, 8), COL.black)), paint(cylY(0.03, 0.01, 0, 0.004, 0, 20), COL.woodDark)]), 0, 0, bz);
    this.wings = mk(join([-1, 1].map((s) => paint(new THREE.SphereGeometry(0.036, 14, 8).scale(1.1, 0.16, 1.2).translate(-0.01, 0, s * 0.045), COL.teal))), 0, 0, bz);
    // 탁자(안내 구멍) · 다리 · 축받이
    const st: THREE.BufferGeometry[] = [paint(box(0.4, 0.024, 0.84, 0.03, TABLE - 0.012, 0), COL.wood), paint(box(0.44, 0.03, 0.9, 0.03, 0.015, 0), COL.woodDark)];
    for (const sx of [-0.15, 0.21]) for (const sz of [-0.39, 0.39]) st.push(paint(box(0.028, TABLE - 0.05, 0.028, sx, 0.03 + (TABLE - 0.054) / 2, sz), COL.woodDark));
    for (const z of [-0.36, 0.36]) st.push(paint(ringG(0.0126, 0.03, 0.022, z).translate(0, AY, 0), COL.brass), paint(box(0.026, AY - 0.055, 0.02, 0, 0.03 + (AY - 0.055) / 2, z), COL.woodDark));
    for (const z of Z) st.push(paint(lathe([[0.0095, -0.03], [0.018, -0.03], [0.018, 0.012], [0.0095, 0.012], [0.0095, -0.03]], 20).translate(0, TABLE, z), COL.brass));
    mk(join(st));
    // 이름표(비스듬한 묶음의 자리를 받침 좌표로)
    const at = (x: number, y: number, z: number): [number, number, number] => [0.12 + x * Math.cos(PSI) + z * Math.sin(PSI), y, -x * Math.sin(PSI) + z * Math.cos(PSI)];
    const tag = (t: string, p: [number, number, number], dx = 0, dy = 0, dz = 0): void => LBL.add(t, f.W(p[0] + dx, p[1] + dy, p[2] + dz), { yaw: f.slot.yaw, color: ZONE_COLOR[f.slot.zone] });
    const B = X.labels;
    tag(B.doll, at(-ARM, 0.79, Z[0]!), -0.02);
    tag(B.lever, at(ARM, 0.7, Z[1]!), -0.09, 0, 0.02);
    tag(B.bird, at(0, 0.74, Z[2]!));
    tag(B.shaft, at(0, 0.075, 0.36), 0.12, 0, 0.12);
    tag(B.cam, at(0, 0.075, Z[1]!), 0.0, 0, 0.16);
    tag(B.follower, at(0, 0.33, (Z[1]! + Z[2]!) / 2), 0.01, 0, 0.12);
    photoStand(f.c, f.slot, f.top, { lx: -0.92, lz: -0.3, y: 0.62, width: 0.46 });
    DEV.report[JAZARI.id] = () => ({
      캠각도: this.shaft.rotation.z,
      종동절: this.rods.map((r) => r.position.y),
      팔: this.arm.rotation.z,
      지레: this.lever.rotation.z,
      err: Math.max(...this.cams.map((c, i) => Math.abs(c.gap(this.disks[i]!.rotation.z, 0, this.rods[i]!.position.y - AY)))),
      low: AY - R0 - H
    });
    this.pose();
    this.mount({ dist: 2.0, h: 0.7, look: 0.42 });
  }
  /** 자리 k 의 캠은 축이 WHEN[k] 바퀴 돌았을 때 볼록한 곳이 위로 온다(축은 시계 방향) */
  private phase(i: number): number {
    return Math.PI / 2 + WHEN[this.spot[i]!]! * TAU;
  }
  protected build(p: ExpPanel): void {
    this.ks = X.rows.map((r, i) => {
      p.body.appendChild(el('p', 'at-sec', r));
      return picks(p.body, `c${i}-`, [1, 2, 3].map((n) => fill(X.spot, { 수: n })), this.spot[i]!, (k) => {
        this.hand();
        this.spot[i] = k;
        this.again();
      });
    });
    addRow(
      p.body,
      btn(X.run, 'run', () => {
        this.hand();
        this.run();
      }, 'mk-btn mk-btn-primary')
    );
    this.line = el('p', 'at-count');
    p.body.appendChild(this.line);
  }
  protected closed(): void {
    this.ks = [];
    this.line = null;
  }
  private seq(list: number[]): string {
    return list.map((i) => X.names[i]!).join(' → ');
  }
  private show(): void {
    if (this.line) this.line.textContent = `${X.goal} · ${this.seq(GOAL[this.easy ? 0 : 1]!)}${this.peak.length ? ` / ${X.order} · ${this.seq(this.peak.map((q) => q[0]))}` : ''}`;
  }
  private again(): void {
    this.left = 0;
    this.th = 0;
    this.sp = 0;
    this.peak = [];
    this.res?.set('', '');
    this.ks.forEach((k, i) => k.set(this.spot[i]!));
    this.show();
  }
  private run(): void {
    this.again();
    this.left = TAU;
  }
  protected reset(): void {
    this.spot = this.open ? [0, 0, 0] : [0, 1, 2];
    this.again();
  }
  protected demoSteps(): [number, () => void][] {
    const go = (s: number[]) => (): void => {
      this.spot = s;
      this.run();
    };
    const g = GOAL[this.easy ? 0 : 1]!;
    const right = [0, 1, 2].map((i) => g.indexOf(i));
    return [
      [0.4, go([0, 0, 1])],
      [7.4, go(right)]
    ];
  }
  private judge(): void {
    const s = this.spot;
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) if (s[a] === s[b]) return this.res?.set('bad', fill(X.same, { 가: X.names[a]!, 나: X.names[b]! }));
    const got = this.peak.map((q) => q[0]);
    const text = this.seq(got);
    if (got.join() !== GOAL[this.easy ? 0 : 1]!.join()) return this.res?.set('bad', fill(X.wrong, { 차례: text }));
    this.res?.set('ok', fill(X.ok, { 차례: text }));
  }
  private pose(): void {
    this.shaft.rotation.z = this.th;
    const y: number[] = [];
    this.disks.forEach((d, i) => {
      d.rotation.z = this.th + this.phase(i);
      y[i] = AY + this.cams[i]!.at(d.rotation.z);
      this.rods[i]!.position.y = y[i]!;
    });
    // 종동절 끝(높이 y + LEN)이 축에서 ARM 떨어진 곳을 받친다 → 기운 각도 = atan(높이 차 ÷ ARM)
    this.arm.rotation.z = Math.atan((y[0]! + LEN - YR) / ARM);
    this.lever.rotation.z = -Math.atan((y[1]! + LEN - YR) / ARM);
    this.bird.position.y = y[2]! + LEN;
    this.wings.position.y = this.bird.position.y + 0.062 + (y[2]! + LEN - YR) * 0.25;
  }
  tick(dt: number): void {
    const on = !this.open || this.left > 0;
    this.sp = ease(this.sp, on ? 1 : 0, dt, 5);
    if (!on && this.sp < 0.02) this.sp = 0;
    let d = (this.open ? 1.25 : 0.9) * this.sp * dt;
    if (this.open && this.left > 0) d = Math.min(d, this.left);
    const old = -this.th / TAU;
    if (!this.open || this.left > 0) this.th -= d;
    this.pose();
    if (!this.open || this.left <= 0) return;
    const now = -this.th / TAU;
    this.spot.forEach((s, i) => {
      if (old < WHEN[s]! && now >= WHEN[s]!) {
        this.peak.push([i, now]);
        this.show();
      }
    });
    this.left -= d;
    if (this.left <= 1e-6) {
      this.left = 0;
      this.judge();
    }
  }
}

export const buildJazari = (f: Frame): Lab => new JazariLab(f);
