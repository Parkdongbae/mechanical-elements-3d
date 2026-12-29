// 다섯 꼴의 다리를 막대 무리 하나(Rods)·화살표(Arrows)·힘 길 구슬(Beads)로 그린다 — 전시대 여럿과 ★ 가 함께 쓴다.
// 부재마다 색 = 힘의 방향(붉음 눌림 / 푸름 당김), 진하기 = 상대 크기. 구슬 = 짐의 무게가 상판에서 땅까지 가는 길(중간에 끊지 않는다).
// 자리: 다리 가운데가 (ox, oz), 상판 윗면 높이 y, 기초가 닿는 땅 높이 ground. 두 받침(또는 두 주탑)은 x = ±L/2.

import type * as THREE from 'three';
import { ARCH, GIRDER, STAYED, SUSP, TRUSS, alongForce, beamMoment, makeTruss, parab, parabSlope, sideForce, solveTruss, trussLoads, type Truss } from './force';
import { Arrows, Beads, C_IDLE, C_LOAD, Rods, forceColor, type V3 } from './mech';

export interface SpanLook {
  shape: number;
  L: number;
  y: number;
  ground: number;
  ox?: number;
  oz?: number;
  /** 다리 폭 */
  d?: number;
  /** 짐의 무게(0 = 짐 없음 ~ 1)와 자리(−L/2 ~ L/2) */
  w: number;
  lx: number;
  /** 힘든 정도(0 ~). 1 을 넘으면 많이 휜다 */
  k: number;
  /** 거더: 두 끝 사이에 더 세운 교각(x) */
  piers?: readonly number[];
  /** 트러스: 빗대 하나를 뺀 정도(0 온전 ~ 1 칸이 찌그러짐) */
  off?: number;
  /** 아치: 받침이 밀려 벌어진 정도(0 ~ 1) · 아치 높이 */
  spread?: number;
  rise?: number;
  /** 현수교: 케이블 끝이 끌려온 정도(0 ~ 1) */
  slip?: number;
  /** 줄 다리: 주탑이 올라온 정도(0 ~ 1). 다 올라와야 줄이 걸린다 */
  tower?: number;
  /** 줄 다리: 옆 경간 길이 */
  side?: number;
  /** 줄 다리: 힘의 색과 화살표를 켠 부품(없으면 모두 켬) */
  lit?: { line: boolean; hanger: boolean; tower: boolean };
  pairs?: boolean;
  beads?: boolean;
}

export const RODS_N = 170;
const SEG = 20;
/** 트러스의 칸 수 */
export const PANELS = 6;

/** 줄 다리의 주탑 꼭대기까지의 높이(상판에서) */
export const towerH = (shape: number, L: number): number => (shape === STAYED ? 0.3 : 0.24) * L;
/** 줄 다리의 옆 경간 */
export const sideL = (L: number): number => 0.34 * L;

export class Span {
  readonly rods: Rods;
  readonly arrows: Arrows;
  readonly beads: Beads;
  private n = 0;
  private trusses = new Map<string, Truss>();
  /** M.bar = 부재(빛을 받음), M.rod = 화살표와 구슬(빛을 받지 않아 어두운 곳에서도 읽힌다) */
  constructor(M: { bar: THREE.Material; rod: THREE.Material }, parent: THREE.Object3D, at: V3, span: number) {
    this.rods = new Rods(RODS_N, M.bar, at, span, 8, true);
    this.arrows = new Arrows(70, M.rod, at, span);
    this.beads = new Beads(70, M.rod, at, span);
    parent.add(this.rods.mesh, this.arrows.group, this.beads.mesh);
  }
  set visible(on: boolean) {
    this.rods.mesh.visible = on;
    this.arrows.group.visible = on;
    this.beads.mesh.visible = on;
  }
  private rod(a: V3, b: V3, r: number, f: number, rz = r): void {
    if (this.n < this.rods.n) this.rods.set(this.n++, a, b, r, forceColor(f), rz);
  }

  /** 그리고, x 자리 상판 윗면의 높이를 주는 함수를 돌려준다 */
  draw(o: SpanLook, t: number): (x: number) => number {
    this.n = 0;
    this.arrows.begin();
    const paths: V3[][] = [];
    const ox = o.ox ?? 0;
    const oz = o.oz ?? 0;
    const d = o.d ?? 0.24;
    const { L, y } = o;
    const h2 = L / 2;
    const k = Math.min(1, o.k);
    const mag = 0.22 + 0.78 * k;
    const P = (x: number, yy: number, z = 0): V3 => [ox + x, yy, oz + z];
    const pairs = o.pairs !== false;
    const front = d / 2 + 0.03;
    const loadAt = o.lx;
    let top: (x: number) => number = () => y;

    /** 교각 하나: 눌린다. 땅까지 */
    const pier = (x: number, y1: number, f: number, r = 0.034): void => {
      this.rod(P(x, o.ground), P(x, y1), r, -f, (d * 0.8) / 1.7);
      if (pairs) this.arrows.pair(P(x, o.ground), P(x, y1), -f, d * 0.4 + 0.05);
    };

    if (o.shape === GIRDER) {
      const xs = [-h2, ...(o.piers ?? []), h2];
      const th = 0.026;
      const at = (x: number): [number, number, number, number] => {
        let i = 0;
        while (i < xs.length - 2 && x > xs[i + 1]!) i++;
        const [a, b] = [xs[i]!, xs[i + 1]!];
        const l = b - a;
        // 교각을 더 세워 경간이 짧아지면 그만큼(너비의 제곱) 덜 힘들다
        return [a, l, Math.min(1.2, o.k * (l / L) ** 2), (x - a) / l];
      };
      const down = (x: number): number => {
        const [, l, ki, u] = at(x);
        return 0.085 * l * ki * Math.sin(Math.PI * Math.min(1, Math.max(0, u)));
      };
      const ref = beamMoment(1, 0.5, 0.6, 1, 0.5);
      const force = (x: number): number => {
        const [a, l, ki] = at(x);
        const inside = loadAt >= a && loadAt <= a + l ? o.w : 0;
        return Math.min(1, ((0.3 + ki) * beamMoment(1, (x - a) / l, 0.6, inside, (loadAt - a) / l)) / ref);
      };
      for (let i = 0; i < SEG; i++) {
        const [x0, x1] = [-h2 + (i / SEG) * L, -h2 + ((i + 1) / SEG) * L];
        const f = force((x0 + x1) / 2);
        for (const [j, s] of [-1, 0, 1].entries()) {
          const dy = -th * (2 - j) + th * 0.5;
          this.rod(P(x0 - 0.003, y + dy - down(x0)), P(x1 + 0.003, y + dy - down(x1)), th / 1.7, s === 1 ? -f : s === -1 ? f : 0, d / 1.7);
        }
      }
      if (pairs)
        for (let i = 0; i + 1 < xs.length; i++) {
          const m = (xs[i]! + xs[i + 1]!) / 2;
          const q = Math.min(0.32, (xs[i + 1]! - xs[i]!) * 0.36);
          if (force(m) < 0.16) continue;
          this.arrows.pair(P(m - q, y + 0.055 - down(m)), P(m + q, y + 0.055 - down(m)), -1, front, 1.1);
          this.arrows.pair(P(m - q, y - 0.13 - down(m)), P(m + q, y - 0.13 - down(m)), 1, front, 1.1);
        }
      xs.forEach((x) => pier(x, y - th * 2.6, 0.3 + 0.6 * k));
      top = (x) => y - down(x);
      if (o.w > 0) {
        const [a, l] = at(loadAt);
        for (const e of [a, a + l]) paths.push([P(loadAt, top(loadAt), front), P(e, y - 0.05, front), P(e, o.ground, front)]);
      }
    } else if (o.shape === TRUSS) {
      const H = Math.min(0.32, 0.12 + L * 0.075);
      const key = L.toFixed(3);
      let tr = this.trusses.get(key);
      if (!tr) this.trusses.set(key, (tr = makeTruss(PANELS, L, H)));
      const off = o.off ?? 0;
      const gone = tr.diag[3]!;
      const f = solveTruss(tr, trussLoads(tr, L, 0.12, Math.max(0.05, o.w), loadAt + h2), off > 0 ? gone : -1);
      const max = f ? Math.max(...f.map(Math.abs)) : 1;
      const down = (x: number): number => 0.03 * L * k * Math.sin((Math.PI * (x + h2)) / L);
      // 빗대를 뺀 칸(가운데 오른쪽)은 네모가 되어 비스듬히 찌그러진다 — 조금만 기울고 멈춘다
      const at = (i: number): V3 => {
        const [nx, ny] = tr!.nodes[i]!;
        const u = nx / L;
        const drop = off * 0.05 * (u <= 0.5 ? u * 2 : u < 0.67 ? 1 - (u - 0.5) * 3 : (1 - u) * 1.5);
        return P(nx - h2 - (ny > 0 ? off * 0.012 : 0), y + ny - down(nx - h2) - drop);
      };
      const g = (i: number): number => (f ? (f[i]! / max) * mag : 0);
      tr.members.forEach(([a, b], i) => {
        if (off > 0 && i === gone) return;
        const [pa, pb] = [at(a), at(b)];
        for (const s of [-1, 1]) this.rod([pa[0], pa[1], pa[2] + (s * d) / 2], [pb[0], pb[1], pb[2] + (s * d) / 2], 0.0105, g(i));
        if (pairs && Math.abs(g(i)) > 0.28) this.arrows.pair(pa, pb, g(i), front, 0.85);
      });
      for (let i = 0; i < PANELS; i++) {
        const [a, b] = [at(i), at(i + 1)];
        this.rod([a[0], a[1] - 0.012, a[2]], [b[0], b[1] - 0.012, b[2]], 0.007, 0, d / 1.7);
      }
      for (const x of [-h2, h2]) pier(x, y - 0.03, 0.3 + 0.6 * k);
      top = (x) => {
        const u = ((x + h2) / L) * PANELS;
        const i = Math.min(PANELS - 1, Math.max(0, Math.floor(u)));
        return at(i)[1] + (at(i + 1)[1] - at(i)[1]) * (u - i);
      };
      if (o.w > 0 && off <= 0) {
        // 무게의 길: 빗재를 타고 위로, 세로재를 타고 아래로 되풀이해 두 끝 교각으로
        const mid = PANELS / 2;
        const i0 = Math.min(PANELS - 1, Math.max(1, Math.round(((loadAt + h2) / L) * PANELS)));
        for (const s of [-1, 1]) {
          const p: V3[] = [P(loadAt, top(loadAt)), at(tr.low(i0))];
          let i = i0;
          // 가운데를 넘어가는 쪽은 세로재로 올라가 빗재를 타고 내려온다(아래 현재는 옆으로 뻗은 부재라 무게를 나르지 못한다)
          while (s < 0 ? i > mid : i < mid) p.push(at(tr.top(i)), at(tr.low((i += s))));
          const last = s < 0 ? 1 : PANELS - 1;
          if (i === last) p.push(at(tr.top(i)));
          while (i !== last) {
            i += s;
            p.push(at(tr.top(i)));
            if (i !== last) p.push(at(tr.low(i)));
          }
          p.push(at(tr.low(last + s)));
          const e = s * h2;
          p.push(P(e, y - 0.03), P(e, o.ground));
          paths.push(p.map(([a, b, c]) => [a, b, c + front]));
        }
      }
    } else if (o.shape === ARCH) {
      const spread = o.spread ?? 0;
      const rise = (o.rise ?? 0.3 * L) * (1 - 0.1 * spread);
      const half = h2 + spread * 0.05;
      const La = half * 2;
      const crown = y - 0.045 - spread * 0.03;
      const foot = crown - rise;
      const cy = (x: number): number => foot + parab(La, rise, x + half);
      const H = sideForce(1, La, rise);
      const maxF = alongForce(sideForce(1, L, 0.2 * L), 1);
      const down = (x: number): number => 0.012 * L * k * Math.sin((Math.PI * (x + h2)) / L) + (spread * 0.03 * (1 - Math.abs(x) / h2));
      const fa = (x: number): number => -Math.min(1, (alongForce(H, parabSlope(La, rise, x + half)) / maxF) * mag * 1.15);
      for (let i = 0; i < SEG; i++) {
        const [x0, x1] = [-half + (i / SEG) * La, -half + ((i + 1) / SEG) * La];
        this.rod(P(x0, cy(x0)), P(x1, cy(x1)), 0.018, fa((x0 + x1) / 2), (d * 0.86) / 1.7);
        if (pairs && [1, 5, 9, 10, 14, 18].includes(i)) this.arrows.pair(P(x0 - (x1 - x0) * 0.6, cy(x0) - parabSlope(La, rise, x0 + half) * (x1 - x0) * 0.6), P(x1 + (x1 - x0) * 0.6, cy(x1) + parabSlope(La, rise, x1 + half) * (x1 - x0) * 0.6), fa(x0), front, 0.95);
      }
      const cols = 9;
      for (let i = 1; i < cols; i++) {
        const x = -h2 + (i / cols) * L;
        for (const s of [-1, 1]) this.rod(P(x, cy(x), s * d * 0.36), P(x, y - 0.02 - down(x), s * d * 0.36), 0.008, -0.2 - 0.3 * k);
      }
      this.deck(P, -h2, h2, y, d, down);
      // 받침(교대): 두 발이 바깥으로 밀고, 받침이 받는다
      for (const s of [-1, 1]) this.rod(P(s * (half + 0.075), o.ground), P(s * (half + 0.075), foot + 0.09), 0.1, -0.15 - 0.5 * k, (d * 1.25) / 1.7);
      top = (x) => y - down(x);
      if (o.w > 0)
        for (const s of [-1, 1]) {
          const p: V3[] = [P(loadAt, top(loadAt), front), P(loadAt, cy(loadAt), front)];
          for (let i = 1; i <= 10; i++) {
            const x = loadAt + (s * half - loadAt) * (i / 10);
            p.push(P(x, cy(x), front));
          }
          p.push(P(s * (half + 0.08), foot - 0.03, d * 0.63 + 0.02), P(s * (half + 0.1), o.ground, d * 0.63 + 0.02));
          paths.push(p);
        }
    } else {
      const susp = o.shape === SUSP;
      const up = o.tower ?? 1;
      const slip = o.slip ?? 0;
      const side = o.side ?? sideL(L);
      const Ht = towerH(o.shape, L);
      const topY = o.ground + (y + Ht - o.ground) * up;
      const down = (x: number): number => {
        const u = (x + h2) / L;
        if (u <= 0 || u >= 1) return 0;
        return (0.012 * k + 0.05 * slip) * L * Math.sin(Math.PI * u);
      };
      // 주탑: 두 다리와 가로대. 늘 눌린다
      const lit = o.lit ?? { line: true, hanger: true, tower: true };
      const ft = up < 1 || !lit.tower ? 0 : -0.35 - 0.6 * k;
      for (const s of [-1, 1]) {
        for (const q of [-1, 1]) this.rod(P(s * h2, o.ground, q * (d / 2 + 0.025)), P(s * h2, topY, q * (d / 2 + 0.025)), 0.019, ft);
        if (up > 0.98) this.rod(P(s * h2, topY - 0.03, -d / 2), P(s * h2, topY - 0.03, d / 2), 0.014, 0);
        if (pairs && up >= 1) {
          this.arrows.pair(P(s * h2, y + 0.03), P(s * h2, topY - 0.02), ft, d / 2 + 0.09);
          this.arrows.pair(P(s * h2, o.ground), P(s * h2, y - 0.03), ft, d / 2 + 0.09);
        }
      }
      const hung = up >= 1;
      if (hung || o.w > 0) this.deck(P, -h2 - side, h2 + side, y, d, down);
      else for (const s of [-1, 1]) this.rod(P(s * (h2 + side), y - 0.02), P(s * h2, y - 0.02), 0.012, 0, d / 1.7);
      if (hung && susp) {
        const sag = Ht * (0.86 + 0.1 * slip);
        const cy = (x: number): number => topY - 0.01 - parab(L, sag, x + h2);
        const fc = lit.line ? 0.35 + 0.6 * k : 0;
        const N = 16;
        const ax = h2 + side * (0.86 - 0.12 * slip);
        const ay = y - 0.05;
        for (const q of [-1, 1]) {
          const z = (q * d) / 2;
          for (let i = 0; i < N; i++) {
            const [x0, x1] = [-h2 + (i / N) * L, -h2 + ((i + 1) / N) * L];
            this.rod(P(x0, cy(x0), z), P(x1, cy(x1), z), 0.0085, fc);
          }
          for (const s of [-1, 1]) this.rod(P(s * h2, topY - 0.01, z), P(s * ax, ay, z), 0.0085, fc);
          for (let i = 1; i < 12; i++) {
            const x = -h2 + (i / 12) * L;
            this.rod(P(x, cy(x), z), P(x, y - down(x), z), 0.004, lit.hanger ? 0.25 + 0.4 * k : 0);
          }
        }
        if (pairs) {
          for (const i of [2, 12]) {
            const [x0, x1] = [-h2 + (i / N) * L, -h2 + ((i + 2) / N) * L];
            this.arrows.pair(P(x0, cy(x0)), P(x1, cy(x1)), fc, front);
          }
          for (const s of [-1, 1]) this.arrows.pair(P(s * h2, topY - 0.01), P(s * ax, ay), fc, front);
        }
        if (o.w > 0) {
          const i = Math.min(11, Math.max(1, Math.round(((loadAt + h2) / L) * 12)));
          const hx = -h2 + (i / 12) * L;
          for (const s of [-1, 1]) {
            const p: V3[] = [P(loadAt, y, front), P(hx, y - down(hx), front), P(hx, cy(hx), front)];
            for (let j = 1; j <= 8; j++) {
              const x = hx + (s * h2 - hx) * (j / 8);
              p.push(P(x, cy(x), front));
            }
            p.push(P(s * h2, topY, front), P(s * h2, o.ground, front + 0.03));
            paths.push(p);
          }
        }
      } else if (hung) {
        const M = 4;
        const fs = lit.line ? 0.35 + 0.6 * k : 0;
        const hy = (i: number): number => topY - 0.02 - (M - i) * 0.028;
        for (const s of [-1, 1])
          for (let i = 1; i <= M; i++) {
            const xf = s * (h2 - (i / M) * (h2 - 0.03));
            const xb = s * (h2 + (i / M) * side * 0.96);
            for (const q of [-1, 1])
              for (const x of [xf, xb]) this.rod(P(s * h2, hy(i), (q * d) / 2), P(x, y - down(x), (q * d) / 2), 0.0055, fs);
            if (pairs && (i === 2 || i === M)) for (const x of [xf, xb]) this.arrows.pair(P(s * h2, hy(i)), P(x, y - down(x)), fs, front);
          }
        if (o.w > 0)
          for (const s of Math.abs(loadAt) < 0.06 * L ? [-1, 1] : [Math.sign(loadAt)]) {
            const i = Math.min(M, Math.max(1, Math.round(((h2 - Math.abs(loadAt)) / (h2 - 0.03)) * M)));
            const x = s * (h2 - (i / M) * (h2 - 0.03));
            paths.push([P(loadAt, y, front), P(x, y - down(x), front), P(s * h2, hy(i), front), P(s * h2, o.ground, front + 0.03)]);
          }
      }
      // 옆 경간 끝 받침
      for (const s of [-1, 1]) this.rod(P(s * (h2 + side), o.ground), P(s * (h2 + side), y - 0.035), 0.03, 0, (d * 0.8) / 1.7);
      top = (x) => y - down(x);
    }

    // 짐이 누르는 힘(노란 화살표)
    if (o.w > 0 && pairs) this.arrows.add(P(loadAt, top(loadAt) + 0.36, front), P(loadAt, top(loadAt) + 0.19, front), C_LOAD, 1.1 + 0.6 * o.w);
    this.rods.hideFrom(this.n);
    this.arrows.end();
    this.beads.set(o.beads === false ? [] : paths, t);
    return top;
  }

  /** 얇은 상판 */
  private deck(P: (x: number, y: number, z?: number) => V3, a: number, b: number, y: number, d: number, down: (x: number) => number): void {
    for (let i = 0; i < SEG; i++) {
      const [x0, x1] = [a + (i / SEG) * (b - a), a + ((i + 1) / SEG) * (b - a)];
      if (this.n < this.rods.n) this.rods.set(this.n++, P(x0, y - 0.014 - down(x0)), P(x1, y - 0.014 - down(x1)), 0.012, C_IDLE, d / 1.7);
    }
  }
}
