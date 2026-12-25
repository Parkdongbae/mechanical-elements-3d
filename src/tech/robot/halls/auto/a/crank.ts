// auto-crank 「돌을 켜는 물레바퀴」 — 위에서 떨어지는 물 → 물레바퀴(축 z) → 앞쪽 크랭크 원판의 핀 → 길이가 변하지 않는 연결봉 → 돌 위에 얹힌 톱틀이 앞뒤로 오감.
// 톱틀 자리는 핀 자리와 연결봉 길이 L 로만 셈한다: xs = 핀x + √(L² − (톱핀y − 핀y)²). 톱이 돌을 켜 들어가면 톱틀이 자기 무게로 내려가고, 연결봉은 그만큼 기운다.
// 고르기: 핀 자리(가운데·가까이·멀리)와 물 세기. 켠 깊이는 톱이 오간 거리의 합에 비례한다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, canvasTex, clamp01, ease, el, photoStand } from '../common';
import { CRANK, X_CRANK as X, fill } from '../data';
import { type Bar, type Frame, Lab, addRow, bar, picks, DEV } from '../kit';
import { COL, TAU, box, cylZ, join, linkG, paint, ringG } from '../mech';

const CX = -0.6;
const CY = 0.5;
const ZW = -0.16;
const ZR = 0.14;
const RW = 0.29;
const PIN = [0, 0.05, 0.095];
const L = 0.5;
/** 톱날 높이: 처음 · 다 켠 뒤 */
const Y0 = 0.402;
const Y1 = 0.205;
/** 톱틀에서 연결봉 핀이 달린 높이(날에서) */
const PY = 0.2;
const FW = 0.6;
const SPEED = [0, 1.7, 3.3, 5.2];
const LIMIT = 11;

class CrankLab extends Lab {
  private pin = 2;
  private water = 2;
  private th = 0.4;
  private om = 0;
  private path = 0;
  private cut = 0;
  private clock = -1;
  private wheel: THREE.Mesh;
  private pins: THREE.Mesh;
  private rod: THREE.Mesh;
  private saw: THREE.Mesh;
  private front: THREE.Mesh;
  private flow: THREE.Mesh;
  private tex: THREE.CanvasTexture;
  private lastX = 0;
  private kp: ReturnType<typeof picks> | null = null;
  private kw: ReturnType<typeof picks> | null = null;
  private bDepth: Bar | null = null;
  private bTime: Bar | null = null;
  private stroke: HTMLElement | null = null;

  constructor(f: Frame) {
    super(f, CRANK, X);
    const M = f.c.M;
    // ── 물레바퀴 + 축 + 크랭크 원판(한 덩어리로 돈다) ──
    const g: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) g.push(paint(ringG(RW - 0.075, RW, 0.014, ZW + s * 0.07), COL.woodDark));
    g.push(paint(new THREE.CylinderGeometry(RW - 0.07, RW - 0.07, 0.13, 40, 1, true).rotateX(Math.PI / 2).translate(0, 0, ZW), COL.wood));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      g.push(paint(box(0.074, 0.008, 0.126, RW - 0.037, 0, ZW).rotateZ(-0.0).rotateZ(a), i ? COL.wood : COL.red));
    }
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.push(paint(box(RW - 0.06, 0.03, 0.02, (RW - 0.06) / 2, 0, ZW + s * 0.05).rotateZ((i / 4) * TAU), COL.woodDark));
    g.push(paint(cylZ(0.05, 0.17, 0, 0, ZW, 24), COL.woodDark), paint(cylZ(0.022, 0.46, 0, 0, -0.13, 20), COL.steel));
    g.push(paint(cylZ(0.13, 0.018, 0, 0, 0.1, 40), COL.bronze), paint(cylZ(0.034, 0.03, 0, 0, 0.1, 20), COL.dark));
    g.push(paint(cylZ(0.008, 0.004, -0.112, 0, 0.11, 12), COL.red));
    this.wheel = f.solid(join(g), CX, CY, 0);
    this.pins = f.solid(join([paint(cylZ(0.011, 0.07, 0, 0, 0.14, 16), COL.steel), paint(cylZ(0.018, 0.008, 0, 0, 0.166, 18), COL.red)]));
    // 연결봉: 핀 구멍 사이 거리 L
    this.rod = f.solid(paint(linkG(L, 0.042, 0.018, 0.0112), COL.blue), 0, 0, ZR);
    // ── 톱틀: 날(아래) · 위 가로대 · 두 옆. 원점 = 왼쪽 옆 막대의 날 높이 ──
    this.saw = f.solid(
      join([
        paint(box(FW + 0.02, 0.022, 0.005, FW / 2, 0.011, 0), COL.steel),
        paint(box(FW + 0.04, 0.026, 0.022, FW / 2, 0.262, 0), COL.wood),
        ...[0, FW].map((x) => paint(box(0.026, 0.27, 0.022, x, 0.135, 0), COL.wood)),
        paint(cylZ(0.011, 0.05, 0, PY, 0.012, 16), COL.steel),
        paint(cylZ(0.018, 0.008, 0, PY, 0.035, 18), COL.red)
      ]),
      0,
      Y0,
      ZR
    );
    // ── 돌: 앞 조각 · 뒤 조각(톱날 두께만큼 틈) + 아직 켜지 않은 가운데는 뒤 조각에 붙어 있다 ──
    const SX0 = 0.03;
    const SX1 = 0.26;
    const top = Y0 - 0.002;
    const slab = (z0: number, z1: number): THREE.BufferGeometry => paint(box(SX1 - SX0, top - Y1, z1 - z0, (SX0 + SX1) / 2, (top + Y1) / 2, (z0 + z1) / 2), 0xc9c2b4);
    this.front = f.solid(slab(ZR + 0.004, ZR + 0.075));
    const back = f.solid(join([slab(ZR - 0.13, ZR - 0.004), paint(box(0.34, 0.03, 0.3, 0.145, Y1 - 0.016, ZR - 0.01), COL.woodDark)]));
    back.name = 'stone';
    // ── 받침 ──
    f.S(box(2.3, 0.03, 0.62, -0.05, 0.015, -0.02), M.woodDark);
    for (const s of [0.0, 0.29]) for (const z of [-0.13, 0.1]) f.S(box(0.035, Y1 - 0.06, 0.035, s, 0.03 + (Y1 - 0.06) / 2, ZR + z), M.wood);
    for (const z of [ZW - 0.13, 0.035]) {
      f.S(box(0.05, CY - 0.05, 0.035, CX, 0.03 + (CY - 0.08) / 2, z), M.wood);
      f.S(ringG(0.0228, 0.045, 0.04), M.brass, CX, CY, z);
    }
    // 톱틀 안내 기둥(앞뒤 두 짝): 톱이 옆으로 눕지 않게
    for (const x of [0.0, 0.3]) {
      for (const z of [-0.024, 0.024]) f.S(box(0.02, 0.72, 0.02, x, 0.39, ZR + z), M.woodLight);
      f.S(box(0.024, 0.02, 0.07, x, 0.755, ZR), M.woodDark);
    }
    // 물길(위 홈통)과 받는 물통
    const ty = CY + RW + 0.06;
    f.S(box(0.62, 0.014, 0.15, CX - 0.34, ty, ZW), M.wood);
    for (const s of [-1, 1]) f.S(box(0.62, 0.05, 0.012, CX - 0.34, ty + 0.018, ZW + s * 0.075), M.wood);
    for (const z of [-0.07, 0.07]) f.S(box(0.03, ty - 0.03, 0.03, CX - 0.56, 0.03 + (ty - 0.03) / 2, ZW + z), M.woodDark);
    f.S(box(0.56, 0.05, 0.2, CX + 0.1, 0.055, ZW), M.stone);
    // ── 물: 홈통 → 바퀴 오른쪽 위 → 바퀴를 따라 내려감 → 아래 물통 ──
    this.tex = canvasTex(64, 128, (q) => {
      q.fillStyle = '#7fc4ea';
      q.fillRect(0, 0, 64, 128);
      for (let i = 0; i < 22; i++) {
        q.fillStyle = i % 2 ? 'rgba(255,255,255,.75)' : 'rgba(60,140,200,.6)';
        q.fillRect((i * 23) % 60, (i * 37) % 128, 5, 16 + ((i * 11) % 22));
      }
    });
    this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping;
    const line: [number, number][] = [
      [CX - 0.64, ty + 0.022],
      [CX - 0.05, ty + 0.022],
      [CX + 0.0, ty + 0.018]
    ];
    for (let a = 76; a >= -58; a -= 9) line.push([CX + (RW + 0.012) * Math.cos((a * Math.PI) / 180), CY + (RW + 0.012) * Math.sin((a * Math.PI) / 180)]);
    line.push([CX + 0.17, 0.09]);
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    let len = 0;
    line.forEach(([x, y], i) => {
      if (i) len += Math.hypot(x - line[i - 1]![0], y - line[i - 1]![1]);
      for (const s of [-1, 1]) {
        pos.push(x, y, ZW + s * 0.055);
        uv.push(s > 0 ? 1 : 0, -len * 3);
      }
      if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    });
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    wg.setIndex(idx);
    wg.computeVertexNormals();
    this.flow = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: this.tex, transparent: true, opacity: 0.85, roughness: 0.2, side: THREE.DoubleSide, forceSinglePass: true }));
    f.g.add(this.flow);
    const B = X.labels;
    f.label(B.wheel, CX - 0.42, 0.24, 0.0);
    f.label(B.crank, CX - 0.24, 0.56, 0.17);
    f.label(B.rod, CX + 0.27, 0.68, 0.18);
    f.label(B.saw, 0.15, 0.83, ZR);
    f.label(B.stone, 0.15, 0.115, ZR + 0.12);
    photoStand(f.c, f.slot, f.top, { lx: 1.02, lz: -0.3, y: 0.62, width: 0.62 });
    DEV.report[CRANK.id] = () => {
      const a = PIN[this.pin]!;
      const [px, py] = [CX + a * Math.cos(this.wheel.rotation.z), CY + a * Math.sin(this.wheel.rotation.z)];
      const [sx, sy] = [this.saw.position.x, this.saw.position.y + PY];
      const e = this.rod.rotation.z;
      return {
        바퀴각도: this.wheel.rotation.z,
        톱자리: sx,
        톱날높이: this.saw.position.y,
        봉길이: Math.hypot(sx - px, sy - py),
        err: Math.hypot(this.rod.position.x + L * Math.cos(e) - sx, this.rod.position.y + L * Math.sin(e) - sy) + Math.hypot(this.rod.position.x - px, this.rod.position.y - py) + Math.abs(Math.hypot(this.pins.position.x - px, this.pins.position.y - py)),
        low: CY - RW
      };
    };
    this.pose();
    this.mount({ dist: 2.6, h: 0.8, look: 0.44 });
  }
  protected build(p: ExpPanel): void {
    p.body.appendChild(el('p', 'at-sec', X.pin));
    this.kp = picks(p.body, 'pin', X.pins, 1, (i) => {
      this.hand();
      this.pin = i;
      this.again();
    });
    p.body.appendChild(el('p', 'at-sec', X.water));
    this.kw = picks(p.body, 'water', X.waters, 1, (i) => {
      this.hand();
      this.water = i;
      this.again();
    });
    addRow(
      p.body,
      btn(X.run, 'run', () => {
        this.hand();
        this.run();
      }, 'mk-btn mk-btn-primary'),
      btn(X.stop, 'stop', () => {
        this.hand();
        this.again();
      })
    );
    this.stroke = el('p', 'at-count');
    p.body.appendChild(this.stroke);
    this.bDepth = bar(p.body, X.depth);
    this.bTime = bar(p.body, X.time);
  }
  protected closed(): void {
    this.kp = this.kw = null;
    this.bDepth = this.bTime = null;
    this.stroke = null;
  }
  private again(): void {
    this.clock = -1;
    this.path = 0;
    this.cut = 0;
    this.res?.set('', '');
    this.kp?.set(this.pin);
    this.kw?.set(this.water);
    if (this.stroke) this.stroke.textContent = `${X.stroke} · ${fill(X.cm, { 수: Math.round(PIN[this.pin]! * 200) })}`;
  }
  private run(): void {
    this.again();
    this.clock = 0;
  }
  protected reset(): void {
    this.pin = this.open ? 1 : 2;
    this.water = this.open ? 1 : 2;
    this.again();
  }
  protected demoSteps(): [number, () => void][] {
    const go = (p: number, w: number) => (): void => {
      this.pin = p;
      this.water = w;
      this.run();
    };
    return [
      [0.4, go(0, 2)],
      [5.4, go(1, 1)],
      [18.5, go(2, 3)]
    ];
  }
  private pose(): void {
    const a = PIN[this.pin]!;
    this.wheel.rotation.z = this.th;
    const px = CX + a * Math.cos(this.th);
    const py = CY + a * Math.sin(this.th);
    this.pins.position.set(px, py, 0);
    const y = Y0 + (Y1 - Y0) * this.cut;
    const dy = y + PY - py;
    const xs = px + Math.sqrt(L * L - dy * dy);
    this.saw.position.set(xs, y, ZR);
    this.rod.position.set(px, py, ZR);
    this.rod.rotation.z = Math.atan2(dy, xs - px);
    this.front.position.z = this.cut >= 1 ? Math.min(0.03, this.front.position.z + 0.0012) : 0;
    this.flow.visible = this.om > 0.06;
  }
  tick(dt: number): void {
    const want = !this.open ? SPEED[1]! : this.clock >= 0 || this.cut >= 1 ? SPEED[this.water]! : 0;
    this.om = ease(this.om, want, dt, 2.4);
    if (this.om < 0.02) this.om = 0;
    this.th -= this.om * dt;
    this.tex.offset.y -= this.om * dt * 0.8;
    this.pose();
    const x = this.saw.position.x;
    const moved = Math.abs(x - this.lastX);
    this.lastX = x;
    if (!this.open || this.clock < 0) return;
    this.clock += dt;
    if (moved < 0.1) this.path += moved;
    // 셈으로 시간 안에 되는 묶음: 쉬움 = 핀 멀리 + 보통 이상, 보통 = 핀 멀리 + 셈
    this.cut = clamp01(this.path / (this.easy ? 1.45 : 2.75));
    this.bDepth?.set(this.cut, fill(X.pct, { 수: Math.round(this.cut * 100) }));
    this.bTime?.set(1 - this.clock / LIMIT, fill(X.sec, { 수: Math.max(0, Math.ceil(LIMIT - this.clock)) }), 'rgba(211,162,60,.8)');
    if (this.cut >= 1) {
      this.clock = -1;
      this.res?.set('ok', X.ok);
    } else if (this.water === 0 && this.clock > 1.6) {
      this.clock = -1;
      this.res?.set('bad', X.dry);
    } else if (this.pin === 0 && this.clock > 4) {
      this.clock = -1;
      this.res?.set('bad', X.center);
    } else if (this.clock >= LIMIT) {
      this.clock = -1;
      this.res?.set('bad', fill(X.slow, { 수: Math.round(this.cut * 100) }));
    }
  }
}

export const buildCrank = (f: Frame): Lab => new CrankLab(f);
