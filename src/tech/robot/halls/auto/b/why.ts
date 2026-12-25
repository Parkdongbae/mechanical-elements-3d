// auto-jagyeong-why 「자격루 ① 밤의 시각을 누가 알리나」 — 보루각 축소 모형 안에 물그릇·긴 통·잣대, 오른쪽에 지키는 사람.
// 사람이 지키면: 잣대의 금이 화살표에 닿을 때 단추를 눌러야 종을 친다(이르거나 늦으면 까닭). 자격루에 맡기면: 금이 닿을 때마다 구슬이 떨어져 안쪽 인형이 스스로 친다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { ZONE_COLOR, btn, clamp01, el, tagSheet } from '../common';
import { dollG } from '../cam';
import { NOTE_JAGYEONG, WHY, X_WHY as X, fill } from '../data';
import { type Bar, type Frame, Lab, addRow, bar, picks, DEV } from '../kit';
import { COL, ball, box, cylX, cylY, join, paint, rodG } from '../mech';
import { HIT, SPOON, TILT, glassMat, hangerG, instrumentG, jarG, strikerG, waterMat, type Instrument } from './parts';

const FX = -0.72;
const ZF = -0.02;
const T0 = 0.08;
const T1 = 0.495;
const WF = 0.12;
/** 뜨개가 물에 잠긴 깊이(잣대의 원점 = 물 겉면) */
const DRAFT = 0.022;
const RISE = 0.36;
/** 금이 화살표에 닿는 오름 */
const MARK = [0.1, 0.21, 0.32];
const ARROW = 0.64;
const FL = 0.06;
const DX = [-0.32, 0.05, 0.42];
const KIND: Instrument[] = ['bell', 'drum', 'gong'];
const H = 0.3;
const SH = FL + 0.18;
const SHX = 0.05;
const ZB = -0.12;
const ZA = 0.14;
const SWING = 0.3;
const FALL = 0.22;
/** 지키는 사람 */
const MX = 0.98;

class WhyLab extends Lab {
  private who = 1;
  /** −1 이면 밤이 아님(관에 들어서면 진열이 바로 움직이게 0 에서 시작) */
  private t = 0;
  /** 밤이 끝난 뒤 잣대가 머무는 오름 */
  private hold = 0;
  private told = [0, 0, 0];
  private hitAt = [-9, -9, -9];
  private man = -9;
  private clock = 0;
  private count = 0;
  private done = [false, false];
  private rod: THREE.Mesh;
  private water: THREE.Mesh;
  private stream: THREE.Mesh;
  private arms: THREE.Mesh[];
  private balls: THREE.Mesh[];
  private guard: THREE.Group;
  private guardArm: THREE.Mesh;
  private bell: THREE.Mesh;
  private kw: ReturnType<typeof picks> | null = null;
  private bNight: Bar | null = null;
  private bHits: Bar | null = null;

  constructor(f: Frame) {
    super(f, WHY, X);
    const M = f.c.M;
    // ── 보루각: 돌단 · 붉은 기둥 · 뒷벽 · 기와지붕 ──
    f.S(box(1.72, FL, 0.8, -0.2, FL / 2, 0), M.stone);
    const roofM = f.c.P.get('auto:roof', () => new THREE.MeshStandardMaterial({ color: 0x4a5560, roughness: 0.8 }));
    const redM = f.c.P.get('auto:redWood', () => new THREE.MeshStandardMaterial({ color: 0xa8432e, roughness: 0.6 }));
    const eave = 0.98;
    for (const x of [-1.0, -0.47, 0.07, 0.6]) for (const z of [-0.33, 0.33]) if (z < 0 || x === -1.0 || x === 0.6) f.S(cylY(0.024, eave - FL, x, (eave + FL) / 2, z, 16), redM);
    f.S(box(1.6, eave - FL - 0.12, 0.015, -0.2, (eave + FL) / 2, -0.335), f.c.M.paper);
    f.S(box(1.66, 0.07, 0.03, -0.2, eave - 0.06, 0.33), M.woodDark);
    f.S(box(1.66, 0.05, 0.72, -0.2, eave, 0), redM);
    const roof = new THREE.BoxGeometry(2.0, 0.24, 1.06, 24, 3, 1);
    const p = roof.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const k = p.getY(i) / 0.24 + 0.5;
      const c = 1 - Math.pow(k, 0.72);
      const u = p.getX(i) / 1.0;
      // 처마 끝이 살짝 들리고 용마루로 좁아지는 꼴
      p.setXYZ(i, p.getX(i) * (0.7 + 0.3 * c), p.getY(i) + (1 - k) * 0.05 * u * u * Math.abs(u), p.getZ(i) * (0.06 + 0.94 * c));
    }
    roof.computeVertexNormals();
    f.S(roof, roofM, -0.2, eave + 0.145, 0);
    f.S(box(1.46, 0.05, 0.06, -0.2, eave + 0.28, 0), roofM);
    f.label(X.labels.hall, -0.2, eave - 0.06, 0.39);
    // ── 물그릇 · 긴 통 · 화살표(움직이지 않음) ──
    f.solid(join([
      // 물그릇은 통보다 높이 있다(물이 아래로 흘러 들게)
      jarG(0.12, 0.2).translate(-0.9, 0.55, -0.13),
      ...[-1, 1].flatMap((a) => [-1, 1].map((b) => paint(box(0.02, 0.474, 0.02, -0.9 + a * 0.08, FL + 0.237, -0.13 + b * 0.08), COL.wood))),
      paint(box(0.22, 0.016, 0.22, -0.9, 0.542, -0.13), COL.wood),
      paint(rodG([-0.8, 0.585, -0.1], [FX - 0.035, T1 + 0.05, ZF - 0.01], 0.007, 10), COL.brass),
      paint(cylY(0.07, 0.02, FX, T0 - 0.01, ZF, 28), COL.woodDark),
      paint(new THREE.TorusGeometry(0.055, 0.005, 8, 30).rotateX(Math.PI / 2).translate(FX, T1, ZF), COL.brass),
      // 화살표와 기둥
      paint(cylY(0.008, ARROW - FL + 0.04, FX + 0.16, (ARROW + FL) / 2 + 0.02, ZF, 12), COL.dark),
      paint(new THREE.ConeGeometry(0.026, 0.07, 18).rotateZ(Math.PI / 2).translate(FX + 0.055, ARROW, ZF), COL.red),
      paint(cylX(0.008, 0.08, FX + 0.12, ARROW, ZF, 10), COL.red)
    ]));
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, T1 - T0, 30, 1, true), glassMat());
    tube.position.set(FX, (T0 + T1) / 2, ZF);
    tube.renderOrder = 2;
    const wm = waterMat();
    this.water = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.051, 1, 28).translate(0, 0.5, 0), wm);
    this.water.position.set(FX, T0, ZF);
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0055, 1, 8).translate(0, -0.5, 0), wm);
    this.stream.position.set(FX - 0.035, T1 + 0.04, ZF - 0.01);
    f.g.add(tube, this.water, this.stream);
    // 뜨개는 DRAFT 만큼 물에 잠겨 있다. 자의 위 끝은 첫 금 조금 위(다 떠올라도 처마에 닿지 않는 길이)
    const [low, high] = [0.04 - DRAFT, ARROW - WF - MARK[0]! + 0.012];
    this.rod = f.solid(join([paint(cylY(0.04, 0.04, 0, 0.02 - DRAFT, 0, 24), COL.wood), paint(box(0.034, high - low, 0.012, 0, (high + low) / 2, 0), COL.cream),...MARK.map((m) => paint(box(0.036, 0.012, 0.014, 0, ARROW - WF - m, 0), COL.red))]), FX, WF, ZF);
    // ── 안쪽 인형 셋(자격루가 알릴 때만 움직임) ──
    const coats = [COL.teal, COL.blue, COL.rose];
    f.solid(join(DX.flatMap((x, i) => [
      dollG(H, coats[i]!, COL.black).translate(x, FL, 0.09),
      hangerG(KIND[i]!, SH + HIT[1] - FL).translate(x + SHX + HIT[0], SH + HIT[1], ZA),
      instrumentG(KIND[i]!).translate(x + SHX + HIT[0], SH + HIT[1], ZA),
      paint(box(0.012, SH - FL, 0.012, x + SHX, (SH + FL) / 2, ZB + 0.024), COL.dark),
      // 구슬이 내려오는 홈통(잣대 쪽 긴 상자에서 갈라짐)
      paint(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 16, 1, true).translate(x + SHX - SPOON * Math.cos(TILT), 0.56, ZB), COL.brass),
      paint(ball(0.02, x + SHX - SPOON * Math.cos(TILT), 0.71, ZB, 12), COL.brass)
    ]).concat([
      // 홈통을 뒷벽에 붙드는 받침쇠 셋
      ...[-0.6, -0.17, 0.29].map((x) => paint(box(0.014, 0.014, 0.21, x, 0.72, ZB - 0.105), COL.dark)),
      paint(cylX(0.018, 1.0, -0.17, 0.72, ZB, 14), COL.brass), paint(rodG([-0.66, 0.72, ZB], [FX + 0.02, 0.74, ZF - 0.02], 0.012, 10), COL.brass)])));
    this.arms = DX.map((x, i) => f.solid(strikerG(ZB, ZA, coats[i]!), x + SHX, SH, 0));
    const bg = paint(ball(0.014, 0, 0, 0, 16), COL.gold);
    this.balls = DX.map((_, i) => f.solid(i ? bg.clone() : bg));
    // ── 지키는 사람 + 큰 종 + 등 ──
    this.guard = new THREE.Group();
    this.guard.position.set(MX, 0, 0.05);
    f.g.add(this.guard);
    const mh = 0.5;
    const body = new THREE.Mesh(dollG(mh, 0x5f7d9c, COL.black, { sash: COL.cream }).rotateY(-0.5), M.vc);
    this.guardArm = new THREE.Mesh(join([paint(new THREE.CapsuleGeometry(0.02, 0.1, 4, 12).translate(0, -0.06, 0), 0x5f7d9c), paint(ball(0.02, 0, -0.13, 0, 14), COL.skin), paint(rodG([0, -0.13, 0], [0, -0.23, 0], 0.006, 8), COL.wood), paint(ball(0.02, 0, -0.24, 0, 14), COL.red)]), M.vc);
    this.guardArm.position.set(0.08, mh * 0.6, 0.06);
    const lamp = new THREE.Mesh(join([paint(box(0.05, 0.07, 0.05, 0, 0.045, 0), 0xffd98a), paint(box(0.06, 0.01, 0.06, 0, 0.005, 0), COL.woodDark), paint(new THREE.ConeGeometry(0.05, 0.035, 4).rotateY(Math.PI / 4).translate(0, 0.098, 0), COL.woodDark)]), M.vc);
    lamp.position.set(-0.16, 0, 0.16);
    this.guard.add(body, this.guardArm, lamp);
    f.solid(hangerG('bell', 0.32).scale(1.0, 1.0, 1.0), MX + 0.205, 0.32, 0.11);
    this.bell = f.solid(instrumentG('bell').scale(1.15, 1.15, 1.15).translate(0, -0.12, 0), MX + 0.2, 0.44, 0.11);
    const L = X.labels;
    f.label(L.jar, -0.92, 0.45, 0.12);
    f.label(L.rod, FX + 0.02, 0.8, 0.06);
    f.label(L.bell, DX[0]! + 0.17, 0.03, 0.43);
    f.label(L.drum, DX[1]! + 0.17, 0.03, 0.43);
    f.label(L.gong, DX[2]! + 0.15, 0.03, 0.43);
    // 사람과 함께 나타나고 사라지는 이름표
    this.guard.add(tagSheet([{ text: L.man, pos: [0, 0.6, 0], color: ZONE_COLOR[f.slot.zone] }], 0.05));
    DEV.report[WHY.id] = () => ({ 잣대: this.rod.position.y, 물높이: T0 + this.water.scale.y, err: Math.abs(this.rod.position.y - T0 - this.water.scale.y), low: Math.min(...this.balls.map((b) => (b.visible ? b.position.y - 0.014 : FL)), FL), 팔: this.arms.map((a) => a.rotation.z), 사람팔: this.guardArm.rotation.z, 알린수: this.count, 다음금: MARK.map((m) => this.rod.position.y - WF - m) });
    this.pose(0);
    this.mount({ dist: 2.65, h: 0.7, look: 0.5, notes: ['exp', NOTE_JAGYEONG] });
  }
  protected build(p: ExpPanel): void {
    this.kw = picks(p.body, 'who', X.who, 0, (i) => {
      this.hand();
      this.who = i;
      this.stop();
    });
    addRow(
      p.body,
      btn(X.start, 'start', () => {
        this.hand();
        this.begin();
      }, 'mk-btn mk-btn-primary'),
      btn(X.tell, 'tell', () => {
        this.hand();
        this.tell();
      })
    );
    this.bNight = bar(p.body, X.night);
    this.bHits = bar(p.body, X.hits);
    p.body.appendChild(el('span'));
  }
  protected closed(): void {
    this.kw = null;
    this.bNight = this.bHits = null;
  }
  private get night(): number {
    return !this.open ? 16 : this.easy ? 15 : 10;
  }
  private get tol(): number {
    return this.easy ? 0.022 : 0.014;
  }
  private rise(): number {
    return this.t < 0 ? this.hold : Math.min(RISE, (RISE * this.t) / this.night);
  }
  private stop(): void {
    this.t = -1;
    this.hold = 0;
    this.count = 0;
    this.told = [0, 0, 0];
    this.hitAt = [-9, -9, -9];
    this.res?.set('', '');
  }
  private begin(): void {
    this.stop();
    this.t = 0;
  }
  private tell(): void {
    if (this.t < 0 || this.rise() >= RISE) return this.res?.set('info', X.notYet);
    if (this.who === 1) return this.res?.set('info', X.auto);
    this.man = this.clock;
    const r = this.rise();
    const k = this.told.findIndex((v) => v === 0);
    if (k < 0 || r < MARK[k]! - this.tol) return this.res?.set('bad', X.early);
    this.told[k] = 1;
    this.count++;
    this.res?.set('info', `${X.hits} · ${fill(X.count, { 수: this.count })}`);
  }
  protected reset(): void {
    this.who = this.open ? 0 : 1;
    this.kw?.set(this.who);
    this.done = [false, false];
    this.stop();
    if (!this.open) this.t = 0;
  }
  protected demoSteps(): [number, () => void][] {
    const N = this.night;
    const at = (m: number): number => 0.5 + (N * m) / RISE;
    return [
      [0.5, () => ((this.who = 0), this.kw?.set(0), this.begin())],
      [at(MARK[0]! - 0.05), () => this.tell()],
      ...MARK.map((m): [number, () => void] => [at(m), () => this.tell()]),
      [N + 4, () => ((this.who = 1), this.kw?.set(1), this.begin())]
    ];
  }
  private pose(dt: number): void {
    this.clock += dt;
    const r = this.rise();
    this.rod.position.y = WF + r;
    this.water.scale.y = Math.max(0.02, WF + r - T0);
    this.stream.visible = this.t >= 0 && r < RISE;
    this.stream.scale.y = T1 + 0.04 - (WF + r);
    this.guard.visible = this.who === 0;
    DX.forEach((x, i) => {
      const v = this.clock - this.hitAt[i]! - FALL;
      const down = clamp01(v / SWING);
      const back = clamp01((v - SWING - 0.5) / 0.5);
      const phi = this.hitAt[i]! < -5 ? -TILT : -TILT + 2 * TILT * (v > 0 ? down * down : 0) - 2 * TILT * back * back * (3 - 2 * back);
      this.arms[i]!.rotation.z = phi;
      const b = this.balls[i]!;
      const sx = x + SHX;
      const seat = (a: number): [number, number] => [sx - SPOON * Math.cos(a) - 0.018 * Math.sin(a), SH - SPOON * Math.sin(a) + 0.018 * Math.cos(a)];
      // 굴러떨어진 구슬은 밤이 끝날 때까지 바닥에 남는다
      b.visible = this.hitAt[i]! > -5;
      if (v < 0) {
        const e = seat(-TILT);
        const k = clamp01(1 + v / FALL);
        b.position.set(e[0], 0.44 + (e[1] - 0.44) * k * k, ZB);
      } else if (v < SWING + 0.12) b.position.set(...seat(phi), ZB);
      else {
        const e = seat(TILT);
        const k = clamp01((v - SWING - 0.12) / 0.22);
        b.position.set(e[0] - 0.03 * k, e[1] + (FL + 0.014 - e[1]) * k * k, ZB);
      }
    });
    // 사람 팔: 뒤로 젖혔다가 종을 친다
    const m = this.clock - this.man;
    const s = m < 0.22 ? (m / 0.22) ** 2 : Math.max(0, 1 - (m - 0.22) / 0.5);
    this.guardArm.rotation.z = -0.35 + 0.78 * (m >= 0 && m < 0.8 ? s : 0);
    const h = m - 0.22;
    this.bell.rotation.z = h > 0 && h < 3 ? 0.12 * Math.exp(-2 * h) * Math.sin(h * 11) : 0;
  }
  tick(dt: number): void {
    if (this.t >= 0) {
      this.t += dt;
      const r = this.rise();
      MARK.forEach((m, i) => {
        if (this.told[i]) return;
        // 구슬이 떨어지는 시간만큼 앞서 풀리는 것이 아니라, 금이 닿으면 풀린다
        if (this.who === 1) {
          if (r >= m) {
            this.told[i] = 1;
            this.count++;
            this.hitAt[i] = this.clock;
          }
        } else if (r > m + this.tol) {
          this.told[i] = 2;
          this.res?.set('bad', X.late);
        }
      });
      if (this.t >= this.night + 1.6) {
        if (!this.open) {
          this.stop();
          this.t = 0;
        } else {
          this.t = -1;
          this.hold = RISE;
          const good = this.count === 3;
          if (good) this.done[this.who] = true;
          if (!good) this.res?.set('bad', fill(X.humanBad, { 수: this.count }));
          else this.res?.set('ok', this.done[0] && this.done[1] ? X.both : this.who ? X.autoOk : X.humanOk);
          this.told = [1, 1, 1];
        }
      }
    }
    this.pose(dt);
    if (!this.open) return;
    if (this.t >= 0) this.bNight?.set(this.t / this.night, `${Math.round(clamp01(this.t / this.night) * 100)}%`);
    this.bHits?.set(this.count / 3, fill(X.count, { 수: this.count }));
  }
}

export const buildWhy = (f: Frame): Lab => new WhyLab(f);
