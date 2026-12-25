// 캠 도우미 — 캠 테(축에서 테까지 거리)를 주면, 굴림대가 달린 종동절이 테에 꼭 닿아 있는 높이를 셈한다.
// 약속: 캠 축은 z, 각도 +는 앞에서 볼 때 반시계. 캠 자신의 각도 a 에서 테까지 거리가 r(a). 캠이 th 만큼 돌아 있을 때 방향 dir(보통 위 = 90°)에 있는 종동절은
// 캠의 a = dir − th 자리와 만난다. 화면의 종동절 높이는 늘 at(th, dir) 로만 놓는다 — 손으로 짠 움직임을 섞지 않는다(그래야 테에서 뜨거나 박히지 않는다).

import * as THREE from 'three';
import { COL, TAU, cylZ, join, lathe, paint, rodG, type V2 } from './mech';

const N = 720;
const wrap = (a: number): number => ((a % TAU) + TAU) % TAU;

export class Cam {
  /** 테의 점(캠 좌표). 계단 벽에는 점을 촘촘히 더 넣는다 */
  readonly pts: V2[] = [];
  /** 굴림대 가운데까지 거리의 가장 작은 값·큰 값 */
  readonly lo: number;
  readonly hi: number;
  /** 반시계로 돌리면 걸리는 자리가 있는 캠(달팽이)에서, 굴림대가 벽에 닿는 캠 각도(없으면 −1) */
  readonly jam: number;
  private tab = new Float32Array(N * 2);

  constructor(
    r: (a: number) => number,
    readonly rho: number,
    /** 각도 0 에 계단 벽이 있는가 */
    readonly step = false
  ) {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      const q = r(a);
      this.pts.push([q * Math.cos(a), q * Math.sin(a)]);
    }
    if (step) {
      const [r0, r1] = [r(0), r(TAU - 1e-6)];
      for (let k = 1; k <= 24; k++) this.pts.push([r0 + ((r1 - r0) * (25 - k)) / 24, -1e-5]);
    }
    const M = this.tab.length;
    let lo = 9;
    let hi = 0;
    for (let j = 0; j < M; j++) {
      const phi = (j / M) * TAU;
      const [c, s] = [Math.cos(phi), Math.sin(phi)];
      let best = 0;
      for (const [x, y] of this.pts) {
        const across = -x * s + y * c;
        if (across > rho || across < -rho) continue;
        const along = x * c + y * s;
        if (along > 0) best = Math.max(best, along + Math.sqrt(rho * rho - across * across));
      }
      this.tab[j] = best;
      lo = Math.min(lo, best);
      hi = Math.max(hi, best);
    }
    this.lo = lo;
    this.hi = hi;
    this.jam = step ? Math.asin(rho / (r(0) + rho)) : -1;
  }

  /** 캠이 th 만큼 돌아 있을 때 방향 dir 의 굴림대 가운데까지 거리 */
  at(th: number, dir = Math.PI / 2): number {
    const M = this.tab.length;
    const u = (wrap(dir - th) / TAU) * M;
    const i = Math.floor(u);
    const f = u - i;
    return this.tab[i % M]! * (1 - f) + this.tab[(i + 1) % M]! * f;
  }

  /** 검사: 굴림대 가운데(캠 축 기준, 세상 방향)가 테에서 떨어진 거리 − 굴림대 반지름(0 이면 꼭 닿음, 음수면 박힘) */
  gap(th: number, x: number, y: number): number {
    const [c, s] = [Math.cos(-th), Math.sin(-th)];
    const [px, py] = [x * c - y * s, x * s + y * c];
    let d = 9;
    for (let i = 0; i < this.pts.length; i++) {
      const [ax, ay] = this.pts[i]!;
      d = Math.min(d, Math.hypot(ax - px, ay - py));
    }
    return d - this.rho;
  }

  /** 캠 모양(색칠한 기하, 두께 가운데 z = 0) */
  geo(t: number, color: number, o: { hub?: number; mark?: boolean } = {}): THREE.BufferGeometry {
    const out: THREE.Vector2[] = [];
    this.pts.forEach(([x, y], i) => {
      if (i >= N || i % 4 === 0 || (this.step && i > N - 3)) out.push(new THREE.Vector2(x, y));
    });
    const hub = o.hub ?? 0.02;
    const g = [paint(new THREE.ExtrudeGeometry(new THREE.Shape(out), { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2), color), paint(cylZ(hub, t + 0.024, 0, 0, 0, 20), COL.dark)];
    if (o.mark !== false) {
      // 도는 것이 보이게: 축에서 가장 먼 곳을 가리키는 점
      let m: V2 = [0, 0];
      for (const p of this.pts) if (Math.hypot(...p) > Math.hypot(...m)) m = p;
      const k = 1 - 0.022 / Math.hypot(...m);
      g.push(paint(cylZ(0.008, 0.004, m[0] * k, m[1] * k, t / 2 + 0.002, 12), COL.red));
    }
    return join(g);
  }
}

/** 원판 캠: 반지름 R 인 둥근 판, 축이 가운데서 e 만큼 비껴 있음 */
export const discR = (R: number, e: number) => (a: number): number => e * Math.cos(a) + Math.sqrt(R * R - (e * Math.sin(a)) ** 2);
/** 달걀꼴 캠: 거의 쉬다가 폭 w(rad) 안에서 한 번 h 만큼 볼록 */
export const eggR = (r0: number, h: number, w = Math.PI * 0.62) => (a: number): number => {
  const d = Math.abs(((a + Math.PI) % TAU) - Math.PI);
  return r0 + (d < w ? (h * (1 + Math.cos((Math.PI * d) / w))) / 2 : 0);
};
/** 하트 캠: 반 바퀴 동안 고르게 커지고 반 바퀴 동안 고르게 작아짐 */
export const heartR = (r0: number, h: number) => (a: number): number => r0 + h * (1 - Math.abs(a / Math.PI - 1));
/** 달팽이 캠: 한 바퀴 동안 고르게 커지다가 계단 */
export const snailR = (r0: number, h: number) => (a: number): number => r0 + (h * a) / TAU;
/** 볼록한 곳 하나(자리 c, 반폭 w) */
export const lobeR = (r0: number, h: number, c: number, w: number) => (a: number): number => {
  const d = Math.abs(((a - c + Math.PI * 3) % TAU) - Math.PI);
  return r0 + (d < w ? (h * (1 + Math.cos((Math.PI * d) / w))) / 2 : 0);
};

/** 굴림대 가운데가 가야 할 거리 p(φ) 로부터 캠 테(반지름)를 거꾸로 구한다 */
export function fromPitch(p: (phi: number) => number, rho: number): (a: number) => number {
  const M = 1440;
  const P = Array.from({ length: M }, (_, i) => p((i / M) * TAU));
  return (a) => {
    const j0 = Math.round((wrap(a) / TAU) * M);
    let best = 9;
    for (let k = -60; k <= 60; k++) {
      const q = P[(j0 + k + M) % M]!;
      const d = ((j0 + k) / M) * TAU - wrap(a);
      const s = q * Math.sin(d);
      if (Math.abs(s) >= rho) continue;
      best = Math.min(best, q * Math.cos(d) - Math.sqrt(rho * rho - s * s));
    }
    return best;
  };
}

/** 위로 뻗은 종동절: 굴림대 가운데가 원점, 위 끝이 y = len */
export function followerG(rho: number, len: number, r: number, color = COL.steel): THREE.BufferGeometry {
  return join([
    paint(cylZ(rho, 0.022, 0, 0, 0, 24), COL.brass),
    paint(cylZ(rho * 0.35, 0.04, 0, 0, 0, 12), COL.dark),
    paint(rodG([0, rho * 1.25, 0], [0, len, 0], r, 14), color),
    ...[-1, 1].map((s) => paint(rodG([0, 0, s * 0.017], [0, rho * 2, s * 0.004], 0.0045, 8), color))
  ]);
}

/** 작은 인형 하나(발이 y = 0, 키 h, 앞 = +z). 팔은 넣지 않는다 */
export function dollG(h: number, coat: number, hat: number, o: { sash?: number; wide?: number } = {}): THREE.BufferGeometry {
  const w = (o.wide ?? 1) * h;
  return join([
    paint(lathe([[0.001, 0], [w * 0.2, 0], [w * 0.19, h * 0.05], [w * 0.13, h * 0.42], [w * 0.115, h * 0.6], [w * 0.05, h * 0.66], [0.001, h * 0.66]], 28), coat),
    paint(cylZ(w * 0.012, w * 0.02, 0, h * 0.5, w * 0.12, 8), COL.gold),
    paint(lathe([[w * 0.131, h * 0.38], [w * 0.142, h * 0.4], [w * 0.138, h * 0.45], [w * 0.124, h * 0.46]], 28), o.sash ?? COL.gold),
    paint(new THREE.SphereGeometry(h * 0.125, 20, 14).translate(0, h * 0.77, 0), COL.skin),
    ...[-1, 1].map((s) => paint(new THREE.SphereGeometry(h * 0.014, 8, 6).translate(s * h * 0.045, h * 0.785, h * 0.118), COL.black)),
    paint(lathe([[h * 0.17, h * 0.835], [h * 0.172, h * 0.85], [h * 0.1, h * 0.86], [h * 0.085, h * 0.97], [0.001, h]], 28), hat)
  ]);
}
