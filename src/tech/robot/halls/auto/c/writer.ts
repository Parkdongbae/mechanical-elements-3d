// auto-writer 「글 쓰는 인형」 — 등을 보이고 앉은 인형, 인형이 앉은 상자 속 캠 묶음, 오른쪽 기운 책상 위 종이.
// 글자 획 → 두 마디 팔의 어깨·팔꿈치 각도 → 캠 테(fromPitch)로 거꾸로 구한다. 화면에서는 반대로 간다: 캠이 돌고(Cam.at) → 종동절 높이 → 팔 각도 → 펜 자리 → 그 자리에 잉크.
// 곧, 종이의 글자는 미리 그려 둔 그림이 아니라 캠이 움직인 펜의 자국이다. 첫 글자를 쓰면 캠 묶음이 축을 따라 밀려 둘째 칸의 캠이 종동절 아래로 온다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { ZONE_COLOR, btn, el, photoStand, smooth } from '../common';
import { Cam, dollG, followerG, fromPitch } from '../cam';
import { WRITER, X_WRITER as X, fill } from '../data';
import { type Frame, Lab, LBL, addRow, picks, DEV } from '../kit';
import { COL, TAU, ball, box, cylY, cylZ, join, paint, ringG, rodG, type V2 } from '../mech';

// ───────── 종이 판 좌표: x 오른쪽, y 종이 위쪽, z 종이 앞 ─────────
const O = new THREE.Vector3(0.27, 0.66, -0.12);
const PITCH = (50 * Math.PI) / 180;
const SH: V2 = [-0.17, -0.24];
const GAP = 0.09;
const LA = 0.22;
const SIZE = 0.11;
/** 글자를 쓰는 자리의 가운데(팔 쪽에서는 늘 같은 자리, 종이가 옆으로 밀린다) */
const F: V2 = [0.03, 0.02];
const PW = 0.34;
const PH = 0.2;
const STEP = 0.075;

type Stroke = V2[];
/** 글자 획(가로세로 0~1): 가 · 나 · 무 · 비 */
const GLYPH: Stroke[][] = [
  [[[0, 0.9], [0.5, 0.9], [0.1, 0.1]], [[0.75, 1], [0.75, 0]], [[0.75, 0.5], [1, 0.5]]],
  [[[0, 0.9], [0, 0.15], [0.55, 0.22]], [[0.75, 1], [0.75, 0]], [[0.75, 0.5], [1, 0.5]]],
  [[[0.18, 1], [0.18, 0.58], [0.82, 0.58], [0.82, 1], [0.18, 1]], [[0, 0.36], [1, 0.36]], [[0.5, 0.36], [0.5, 0]]],
  [[[0, 0.9], [0, 0.1], [0.52, 0.1], [0.52, 0.9]], [[0, 0.52], [0.52, 0.52]], [[0.85, 1], [0.85, 0]]]
];
const HOME: V2 = [0, 0.95];

/** 한 바퀴(u 0~1) 동안 펜이 있을 자리와 들림(0 닿음, 1 들림) */
function plan(g: Stroke[]): (u: number) => [number, number, number] {
  const key: { p: V2; up: number; w: number }[] = [{ p: HOME, up: 1, w: 0.25 }];
  let last = HOME;
  const go = (p: V2, up: number, w: number): void => {
    key.push({ p, up, w });
    last = p;
  };
  const d = (a: V2, b: V2): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const s of g) {
    go(s[0]!, 1, 0.12 + d(last, s[0]!) * 0.8);
    go(s[0]!, 0, 0.22);
    for (const p of s.slice(1)) go(p, 0, 0.25 + d(last, p));
    go(last, 1, 0.22);
  }
  go(HOME, 1, 0.12 + d(last, HOME) * 0.8);
  const sum = key.reduce((a, k) => a + k.w, 0);
  return (u) => {
    let t = (((u % 1) + 1) % 1) * sum;
    let prev = { p: HOME, up: 1 };
    for (const k of key) {
      if (t <= k.w) {
        const s = smooth(0, 1, t / k.w);
        return [prev.p[0] + (k.p[0] - prev.p[0]) * s, prev.p[1] + (k.p[1] - prev.p[1]) * s, prev.up + (k.up - prev.up) * s];
      }
      t -= k.w;
      prev = k;
    }
    return [HOME[0], HOME[1], 1];
  };
}
/** 펜 자리 → 어깨·팔꿈치 각도 */
function ik(x: number, y: number): V2 {
  const dx = x - SH[0];
  const dy = y - SH[1];
  const b = Math.acos(Math.min(1, Math.hypot(dx, dy) / (2 * LA)));
  return [Math.atan2(dy, dx) - b, 2 * b];
}
const world = (p: [number, number, number]): V2 => [F[0] + (p[0] - 0.5) * SIZE, F[1] + (p[1] - 0.5) * SIZE];

// ───────── 캠 ─────────
const RHO = 0.007;
const P0 = 0.056;
const RISE = 0.036;
const LIFT = 0.018;
const CY = 0.135;
/** 캠 묶음 안 세 장의 앞뒤 자리, 묶음 사이 거리 */
const CZ = [-0.045, 0, 0.045];
const BLOCK = 0.15;
const PSI = 0.9;
const CC = new THREE.Vector3(0.0, 0, 0.2);
const LEN = 0.44;

interface Glyph {
  cams: Cam[];
}
let A0: V2 = [9, 9];
let A1: V2 = [-9, -9];
function makeGlyphs(): Glyph[] {
  const plans = GLYPH.map(plan);
  A0 = [9, 9];
  A1 = [-9, -9];
  for (const p of plans)
    for (let i = 0; i < 400; i++) {
      const a = ik(...world(p(i / 400)));
      for (const k of [0, 1] as const) {
        A0[k] = Math.min(A0[k], a[k]);
        A1[k] = Math.max(A1[k], a[k]);
      }
    }
  return plans.map((p) => {
    // 캠이 시계 방향으로 u 바퀴 돌면 위쪽 종동절은 캠의 각도 90° + 360°·u 자리를 만난다
    const at = (phi: number): number => (phi - Math.PI / 2) / TAU;
    const joint = (k: 0 | 1) => (phi: number): number => P0 + (RISE * (ik(...world(p(at(phi))))[k] - A0[k])) / (A1[k] - A0[k]);
    const lift = (phi: number): number => P0 + LIFT * p(at(phi))[2];
    return { cams: [joint(0), joint(1), lift].map((q) => new Cam(fromPitch(q, RHO), RHO)) };
  });
}

const WRITE = 6.4;
const SLIDE = 1.1;

class WriterLab extends Lab {
  private slot = [1, 2];
  /** −1 쉼, 0~ 진행 초(관에 들어서면 진열이 바로 쓰기 시작한다) */
  private t = 0;
  private rest = 0;
  private glyphs = makeGlyphs();
  private geos: THREE.BufferGeometry[];
  private blocks: THREE.Mesh[];
  private shaft: THREE.Mesh;
  private carriage = new THREE.Group();
  private rods: THREE.Mesh[];
  private arm1: THREE.Mesh;
  private arm2: THREE.Mesh;
  private sheet: THREE.Mesh;
  private cv: HTMLCanvasElement;
  private tex: THREE.CanvasTexture;
  private last: V2 | null = null;
  private pen: [number, number, number] = [0, 0, 1];
  private ks: ReturnType<typeof picks>[] = [];
  private goalEl: HTMLElement | null = null;
  private paperEl: HTMLElement | null = null;

  constructor(f: Frame) {
    super(f, WRITER, X);
    const M = f.c.M;
    // ── 인형이 앉은 상자(앞이 트임) ──
    const bw = 0.72;
    f.S(box(bw + 0.04, 0.03, 0.5, 0, 0.015, 0.2), M.woodDark);
    f.S(box(bw, 0.024, 0.46, 0, 0.3, 0.2), M.wood);
    for (const s of [-1, 1]) f.S(box(0.024, 0.26, 0.46, (s * (bw - 0.024)) / 2, 0.16, 0.2), M.wood);
    f.S(box(bw - 0.05, 0.26, 0.016, 0, 0.16, -0.02), M.woodLight);
    // ── 캠 묶음(비스듬한 축) ──
    const g = new THREE.Group();
    g.position.copy(CC);
    g.rotation.y = PSI;
    f.g.add(g);
    const mk = (parent: THREE.Object3D, geo: THREE.BufferGeometry, x = 0, y = 0, z = 0): THREE.Mesh => {
      const m = new THREE.Mesh(geo, M.vc);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const cols = [COL.brass, COL.teal, COL.rose];
    this.geos = this.glyphs.map((q) => join(q.cams.map((c, i) => c.geo(0.016, cols[i]!, { hub: 0.014 }).translate(0, 0, CZ[i]!))));
    this.shaft = mk(g, join([paint(cylZ(0.008, 0.6, 0, 0, 0, 16), COL.steel), paint(box(0.05, 0.014, 0.006, 0, 0, 0.303), COL.gold), paint(cylZ(0.011, 0.012, 0, 0, 0.296, 14), COL.dark)]), 0, CY, 0);
    this.carriage.position.y = CY;
    g.add(this.carriage);
    this.blocks = [0, 1].map((k) => mk(this.carriage, this.geos[0]!, 0, 0, -BLOCK * k));
    mk(g, join([-1, 1].flatMap((s) => [paint(ringG(0.0083, 0.018, 0.014, s * 0.27).translate(0, CY, 0), COL.brass), paint(box(0.016, CY - 0.045, 0.012, 0, 0.03 + (CY - 0.045) / 2, s * 0.27), COL.dark)])));
    this.rods = CZ.map((z, i) => mk(g, followerG(RHO, LEN, 0.004, cols[i]!), 0, 0, z));
    // 어깨 상자: 종동절 셋이 아래로 들어가고, 어깨로 이어진다
    const alongX = (z: number): [number, number] => [z * Math.sin(PSI), 0.2 + z * Math.cos(PSI)];
    const top = CY + P0 + LEN;
    const S3 = new THREE.Vector3(SH[0], SH[1], GAP).applyAxisAngle(new THREE.Vector3(1, 0, 0), -PITCH).add(O);
    f.solid(join([
      paint(box(0.05, 0.075, 0.13, 0, 0, 0).rotateY(PSI).translate(0, top + 0.012, 0.2), COL.bronze),
      paint(rodG([0.03, top + 0.012, 0.2], [S3.x, S3.y, S3.z], 0.011, 12), COL.bronze),
      paint(ball(0.03, S3.x, S3.y, S3.z, 18), COL.blue),
      ...CZ.map((z) => paint(new THREE.CylinderGeometry(0.009, 0.009, 0.036, 12, 1, true).translate(alongX(z)[0], 0.312, alongX(z)[1]), COL.brass)),
      // 인형 몸(등을 보임)과 왼팔
      dollG(0.5, COL.blue, COL.woodDark, { sash: COL.cream }).rotateY(Math.PI).translate(0.02, 0.312, 0.06),
      paint(new THREE.CapsuleGeometry(0.018, 0.14, 4, 12).rotateX(-0.9).rotateZ(0.25).translate(-0.06, 0.55, -0.02), COL.blue),
      paint(ball(0.02, -0.075, 0.5, -0.09, 14), COL.skin)
    ]));
    // ── 책상: 기운 판 + 다리 ──
    const desk = new THREE.Group();
    desk.position.copy(O);
    desk.rotation.x = -PITCH;
    f.g.add(desk);
    const cx = F[0];
    mk(desk, join([paint(box(0.56, 0.32, 0.018, cx, 0, -0.014), COL.wood), paint(box(0.56, 0.014, 0.02, cx, -0.153, 0.004), COL.woodDark)]));
    for (const sx of [-0.24, 0.24]) {
      const x = O.x + cx + sx;
      f.S(box(0.026, 0.72, 0.026, x, 0.36, -0.235), M.woodDark);
      f.S(box(0.026, 0.5, 0.026, x, 0.25, -0.05), M.woodDark);
      f.S(box(0.026, 0.02, 0.21, x, 0.12, -0.143), M.woodDark);
    }
    this.cv = document.createElement('canvas');
    this.cv.width = 680;
    this.cv.height = 400;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    // 쓰는 동안 자주 새로 올리므로 줄인 그림(밉맵)은 만들지 않는다
    this.tex.generateMipmaps = false;
    this.tex.minFilter = THREE.LinearFilter;
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false, color: f.c.bright ? 0xffffff : 0xd8d4c8 }));
    this.sheet.position.set(F[0] + STEP, F[1], 0.0);
    desk.add(this.sheet);
    // ── 팔: 어깨 → 팔꿈치 → 펜(종이 앞 GAP 에서 돈다) ──
    this.arm1 = mk(desk, join([paint(new THREE.CapsuleGeometry(0.02, LA - 0.02, 4, 14).rotateZ(Math.PI / 2).translate(LA / 2, 0, 0), COL.blue), paint(ball(0.023, LA, 0, 0, 16), COL.blue)]), SH[0], SH[1], GAP);
    const tip: [number, number, number] = [LA, 0, -GAP + 0.002];
    this.arm2 = mk(this.arm1, join([
      paint(new THREE.CapsuleGeometry(0.016, LA - 0.07, 4, 14).rotateZ(Math.PI / 2).translate(LA / 2 - 0.02, 0, 0), COL.blue),
      paint(cylY(0.018, 0.012, 0, 0, 0, 14).rotateZ(Math.PI / 2).translate(LA - 0.045, 0, 0), COL.cream),
      paint(ball(0.02, LA - 0.018, 0, -0.004, 16), COL.skin),
      // 펜: 끝이 꼭 (LA, 0) 위치
      paint(new THREE.ConeGeometry(0.006, 0.03, 10).rotateX(-Math.PI / 2).translate(tip[0], 0, tip[2] + 0.015), COL.black),
      paint(rodG([tip[0], 0, tip[2] + 0.028], [LA - 0.004, 0, 0.012], 0.0055, 10), COL.gold),
      paint(rodG([LA - 0.004, 0, 0.012], [LA - 0.03, 0.012, 0.1], 0.004, 8), COL.cream)
    ]), LA, 0, 0);
    const L = X.labels;
    const yaw = f.slot.yaw;
    const tag = (t: string, x: number, y: number, z: number): void => LBL.add(t, f.W(x, y, z), { yaw, color: ZONE_COLOR[f.slot.zone] });
    tag(L.doll, -0.17, 0.78, 0.08);
    tag(L.pen, 0.42, 0.92, -0.18);
    tag(L.cams, -0.18, 0.045, 0.46);
    tag(L.paper, 0.52, 0.5, 0.05);
    photoStand(f.c, f.slot, f.top, { lx: -0.86, lz: -0.3, y: 0.62, width: 0.46 });
    photoStand(f.c, f.slot, f.top, { lx: 0.95, lz: -0.3, y: 0.62, width: 0.46, index: 1 });
    DEV.report[WRITER.id] = () => {
      const k = this.phase().k;
      const c = this.glyphs[this.slot[k]!]!.cams;
      const th = this.shaft.rotation.z;
      const p = this.fk();
      const want = world(plan(GLYPH[this.slot[k]!]!)(this.phase().u));
      return {
        캠각도: th,
        종동절: this.rods.map((r) => r.position.y),
        어깨: this.arm1.rotation.z,
        팔꿈치: this.arm2.rotation.z,
        펜: [p[0], p[1], this.pen[2]],
        글자어긋남: this.phase().slide ? 0 : Math.hypot(p[0] - want[0], p[1] - want[1]),
        err: this.phase().slide ? 0 : Math.max(...c.map((q, i) => Math.abs(q.gap(th, 0, this.rods[i]!.position.y - CY)))),
        low: CY - P0 - RISE
      };
    };
    this.setBlocks();
    this.wipe();
    this.pose();
    this.mount({ dist: 2.0, h: 0.86, side: 0.55, look: 0.44, notes: ['exp', 'simple', X.hangul], bubbleY: 2.5 });
  }
  /** 지금 몇째 글자를 쓰는지(k), 캠이 돈 바퀴(u), 묶음이 밀리는 중인지 */
  private phase(): { k: 0 | 1; u: number; slide: number } {
    const t = Math.max(0, this.t);
    if (this.t < 0) return { k: this.rest as 0 | 1, u: 0, slide: 0 };
    if (t < WRITE) return { k: 0, u: t / WRITE, slide: 0 };
    if (t < WRITE + SLIDE) return { k: t < WRITE + SLIDE / 2 ? 0 : 1, u: 0, slide: (t - WRITE) / SLIDE };
    return { k: 1, u: Math.min(1, (t - WRITE - SLIDE) / WRITE), slide: 0 };
  }
  private fk(): V2 {
    const a = this.arm1.rotation.z;
    const b = a + this.arm2.rotation.z;
    return [SH[0] + LA * Math.cos(a) + LA * Math.cos(b), SH[1] + LA * Math.sin(a) + LA * Math.sin(b)];
  }
  private pose(): void {
    const { k, u, slide } = this.phase();
    const th = -TAU * u;
    this.shaft.rotation.z = th;
    for (const b of this.blocks) b.rotation.z = th;
    const s = slide > 0 ? smooth(0.2, 0.8, slide) : k;
    this.carriage.position.z = BLOCK * s;
    // 묶음이 밀리는 동안에는 종동절을 살짝 들어 캠에서 뗀다
    const off = slide > 0 ? RISE * 1.3 * smooth(0, 0.2, slide) * (1 - smooth(0.8, 1, slide)) : 0;
    const c = this.glyphs[this.slot[k]!]!.cams;
    const h = c.map((q) => q.at(th));
    this.rods.forEach((r, i) => (r.position.y = CY + h[i]! + off));
    const a = [0, 1].map((i) => A0[i]! + ((h[i]! - P0) / RISE) * (A1[i]! - A0[i]!));
    this.arm1.rotation.z = a[0]!;
    this.arm2.rotation.z = a[1]!;
    const up = Math.min(1, Math.max(0, (h[2]! - P0) / LIFT));
    this.arm1.position.z = GAP + 0.022 * up;
    this.sheet.position.x = F[0] + STEP * (1 - 2 * s);
    const p = this.fk();
    this.pen = [p[0], p[1], up];
  }
  private wipe(): void {
    const g = this.cv.getContext('2d')!;
    g.fillStyle = '#fbf4e2';
    g.fillRect(0, 0, 680, 400);
    g.strokeStyle = 'rgba(180,140,90,.45)';
    g.lineWidth = 3;
    g.strokeRect(14, 14, 652, 372);
    g.strokeStyle = 'rgba(180,140,90,.35)';
    g.setLineDash([10, 10]);
    for (const s of [-1, 1]) g.strokeRect(340 + s * STEP * 2000 - 130, 70, 260, 260);
    g.setLineDash([]);
    this.last = null;
    this.tex.needsUpdate = true;
  }
  /** 펜이 닿아 있으면 지난 자리에서 여기까지 잉크 */
  private ink(): void {
    const [x, y, up] = this.pen;
    if (up > 0.25) {
      this.last = null;
      return;
    }
    const px = 340 + (x - this.sheet.position.x) * 2000;
    const py = 200 - (y - F[1]) * 2000;
    if (this.last) {
      const g = this.cv.getContext('2d')!;
      g.strokeStyle = '#26324a';
      g.lineWidth = 15;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(...this.last);
      g.lineTo(px, py);
      g.stroke();
      this.tex.needsUpdate = true;
    }
    this.last = [px, py];
  }
  private setBlocks(): void {
    this.blocks.forEach((b, i) => (b.geometry = this.geos[this.slot[i]!]!));
  }
  // 보통에서는 캠 단추의 차례를 섞는다
  private get order(): number[] {
    return this.easy ? [0, 1, 2, 3] : [2, 3, 0, 1];
  }
  private get goal(): number[] {
    return this.easy ? [1, 2] : [1, 3];
  }
  private word(s: number[]): string {
    return s.map((i) => X.glyphs[i]!).join('');
  }
  protected build(p: ExpPanel): void {
    this.goalEl = el('p', 'at-count');
    p.body.appendChild(this.goalEl);
    this.ks = X.slots.map((t, k) => {
      p.body.appendChild(el('p', 'at-sec', t));
      return picks(p.body, `s${k}-`, X.glyphs, 0, (i) => {
        this.hand();
        this.slot[k] = this.order[i]!;
        this.halt();
      });
    });
    addRow(
      p.body,
      btn(X.run, 'run', () => {
        this.hand();
        this.run();
      }, 'mk-btn mk-btn-primary')
    );
    this.paperEl = el('p', 'at-count');
    p.body.appendChild(this.paperEl);
  }
  protected closed(): void {
    this.ks = [];
    this.goalEl = this.paperEl = null;
  }
  private halt(): void {
    this.t = -1;
    this.rest = 0;
    this.setBlocks();
    this.wipe();
    this.res?.set('', '');
    this.ks.forEach((k, i) => k.set(this.order.indexOf(this.slot[i]!)));
    if (this.goalEl) this.goalEl.textContent = `${X.goal} · ${this.word(this.goal)}`;
    if (this.paperEl) this.paperEl.textContent = `${X.paper} · —`;
  }
  private run(): void {
    this.halt();
    this.t = 0;
  }
  protected reset(): void {
    this.slot = this.open ? [0, 0] : [1, 2];
    this.ks.forEach((k) => k.buttons.forEach((b, i) => (b.textContent = this.easy ? X.glyphs[i]! : fill(X.blank, { 수: i + 1 }))));
    this.halt();
    if (!this.open) this.t = 0;
  }
  protected demoSteps(): [number, () => void][] {
    const go = (s: number[]) => (): void => {
      this.slot = [...s];
      this.run();
    };
    const [a, b] = this.goal as [number, number];
    return [
      [0.4, go([b, a])],
      [0.4 + WRITE * 2 + SLIDE + 3, go([a, b])]
    ];
  }
  tick(dt: number): void {
    if (this.t < 0) {
      this.pose();
      return;
    }
    const before = this.t;
    // 펜 자국이 끊기지 않게 한 걸음을 잘게 나눈다
    const n = Math.max(1, Math.ceil(dt / 0.012));
    for (let i = 0; i < n; i++) {
      this.t += dt / n;
      this.pose();
      this.ink();
    }
    if (this.paperEl && this.open) this.paperEl.textContent = `${X.paper} · ${this.word(this.slot.slice(0, this.t > WRITE * 2 + SLIDE ? 2 : this.t > WRITE ? 1 : 0)) || '—'}`;
    const end = WRITE * 2 + SLIDE;
    if (this.open) {
      if (before < end && this.t >= end) {
        this.t = -1;
        this.rest = 1;
        this.pose();
        const got = this.word(this.slot);
        const [a, b] = this.goal as [number, number];
        if (this.slot[0] === a && this.slot[1] === b) this.res?.set('ok', fill(X.ok, { 글: got }));
        else if (this.slot[0] === b && this.slot[1] === a) this.res?.set('bad', fill(X.order, { 글: got }));
        else this.res?.set('bad', fill(X.wrong, { 글: got }));
      }
    } else if (this.t > end + 4) {
      this.wipe();
      this.t = 0;
    }
  }
}

export const buildWriter = (f: Frame): Lab => new WriterLab(f);
