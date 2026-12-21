// 배 몸통(선체) 곡면 만들기 — 단면(늑골)을 배 길이 방향으로 이어 붙인다.
// 좌표: x = 배 길이(+x 가 뱃머리), y = 위(용골 밑 0), z = 폭(+z 가 오른쪽 뱃전). 단위 m(모형 크기).
// 가운데 몸통은 거의 네모(둥근 바닥 모서리), 뱃머리·배꼬리로 갈수록 좁아지고 둥글어진다.
// cut 를 주면 그 구간의 오른쪽 반(z > 0)을 잘라 내 속(화물창)이 보이게 하고, 잘린 끝에 막이 판을 붙인다.

import * as THREE from 'three';

export interface HullSpec {
  L: number;
  B: number;
  /** 갑판 높이(용골 밑에서) */
  D: number;
  /** 흘수선 높이 */
  WL: number;
  /** 가운데 몸통 시작·끝(길이 비율 u, −0.5 ~ 0.5) */
  midA: number;
  midB: number;
  /** 배꼬리 끝(가로 끝판) 너비 비율 */
  transom: number;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export class HullShape {
  constructor(public s: HullSpec) {}

  private tf(u: number): number {
    return clamp01((u - this.s.midB) / (0.5 - this.s.midB));
  }
  private ta(u: number): number {
    return clamp01((this.s.midA - u) / (this.s.midA + 0.5));
  }
  /** 갑판 높이의 반 너비 */
  halfW(u: number): number {
    const tf = this.tf(u);
    const ta = this.ta(u);
    let f = 1;
    if (tf > 0) f = Math.pow(Math.max(0, 1 - Math.pow(tf, 2.1)), 0.58);
    if (ta > 0) f = 1 - (1 - this.s.transom) * Math.pow(ta, 1.7);
    return (this.s.B / 2) * f;
  }
  /** 단면 둥글기(클수록 네모) */
  pexp(u: number): number {
    const tf = this.tf(u);
    const ta = this.ta(u);
    if (tf > 0) return lerp(10, 2.1, Math.pow(tf, 0.65));
    if (ta > 0) return lerp(10, 2.6, Math.pow(ta, 0.75));
    return 10;
  }
  /** 바닥(용골) 높이 — 뱃머리 기울기·배꼬리 들림 */
  keel(u: number): number {
    const tf = this.tf(u);
    const ta = this.ta(u);
    if (tf > 0) return this.s.D * 0.86 * Math.pow(tf, 5.5);
    if (ta > 0) return this.s.D * 0.5 * Math.pow(ta, 1.9);
    return 0;
  }
  /** 갑판 높이(뱃머리 쪽이 살짝 올라간다) */
  deck(u: number): number {
    const tf = this.tf(u);
    return this.s.D + this.s.D * 0.07 * tf * tf;
  }
  /** 오른쪽 반 단면의 점(θ 0 = 갑판 끝, π/2 = 용골 가운데) */
  point(u: number, th: number): [number, number] {
    const W = this.halfW(u);
    const p = this.pexp(u);
    const top = this.deck(u);
    const H = top - this.keel(u);
    const c = Math.max(0, Math.cos(th));
    const s = Math.max(0, Math.sin(th));
    return [W * Math.pow(c, 2 / p), top - H * Math.pow(s, 2 / p)];
  }
  /** 높이 y 에서 오른쪽 뱃전까지의 반 너비 */
  widthAt(u: number, y: number): number {
    const W = this.halfW(u);
    const p = this.pexp(u);
    const top = this.deck(u);
    const H = top - this.keel(u);
    const q = (top - y) / H;
    if (q <= 0) return W;
    if (q >= 1) return 0;
    return W * Math.pow(1 - Math.pow(q, p), 1 / p);
  }
}

export interface HullColors {
  bottom: number;
  boot: number;
  side: number;
  deck: number;
  cut: number;
}

/**
 * 선체 껍데기 + 갑판 + 배꼬리 끝판 + (잘라 낸 구간이 있으면) 잘린 끝 막이 판.
 * 꼭짓점 색 있는 비색인 도형을 돌려준다.
 */
export function hullGeometry(h: HullShape, col: HullColors, cut?: { a: number; b: number; hole: number }, N = 120, K = 26): THREE.BufferGeometry {
  const { L, WL } = h.s;
  const pos: number[] = [];
  const clr: number[] = [];
  const cB = new THREE.Color(col.bottom);
  const cT = new THREE.Color(col.boot);
  const cS = new THREE.Color(col.side);
  const cD = new THREE.Color(col.deck);
  const cC = new THREE.Color(col.cut);
  const tri = (a: number[], b: number[], c: number[], color: THREE.Color): void => {
    pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) clr.push(color.r, color.g, color.b);
  };
  const us: number[] = [];
  for (let i = 0; i <= N; i++) {
    // 끝 쪽을 더 촘촘히
    const t = i / N;
    us.push(-0.5 + 0.5 * (1 - Math.cos(Math.PI * t)) * 0.5 + 0.5 * t);
  }
  if (cut) {
    for (const v of [cut.a, cut.b]) if (!us.some((x) => Math.abs(x - v) < 1e-6)) us.push(v);
    us.sort((a, b) => a - b);
  }
  // 단면 점: 갑판 끝 → 띠 위(흘수선 + 검은 띠) → 흘수선 → 용골 가운데, 세 토막으로 나눠 색 경계가 단면마다 같은 줄에 오게
  const band = WL + h.s.D * 0.045;
  const KA = Math.round(K * 0.3);
  const KB = 2;
  const KC = K - KA - KB;
  const thAt = (u: number, y: number): number => {
    const top = h.deck(u);
    const H = top - h.keel(u);
    const p = h.pexp(u);
    const q = Math.min(1, Math.max(0, (top - y) / H));
    return Math.asin(Math.min(1, Math.pow(q, p / 2)));
  };
  const thCache = new Map<number, number[]>();
  const thsOf = (u: number): number[] => {
    let a = thCache.get(u);
    if (a) return a;
    a = [];
    const t1 = thAt(u, band);
    const t2 = Math.max(t1, thAt(u, WL));
    for (let k = 0; k < KA; k++) a.push(t1 * (k / KA));
    for (let k = 0; k < KB; k++) a.push(t1 + (t2 - t1) * (k / KB));
    for (let k = 0; k <= KC; k++) a.push(t2 + (Math.PI / 2 - t2) * Math.pow(k / KC, 0.9));
    thCache.set(u, a);
    return a;
  };
  const P = (u: number, k: number, side: 1 | -1): number[] => {
    const [z, y] = h.point(u, thsOf(u)[k]!);
    return [u * L, y, z * side];
  };
  const inCut = (u: number): boolean => !!cut && u >= cut.a - 1e-6 && u <= cut.b + 1e-6;
  for (let i = 0; i < us.length - 1; i++) {
    const u0 = us[i]!;
    const u1 = us[i + 1]!;
    const um = (u0 + u1) / 2;
    const skipR = inCut(um);
    for (const side of [1, -1] as const) {
      if (side === 1 && skipR) continue;
      for (let k = 0; k < K; k++) {
        const a = P(u0, k, side);
        const b = P(u1, k, side);
        const c = P(u1, k + 1, side);
        const d = P(u0, k + 1, side);
        const color = k < KA ? cS : k < KA + KB ? cT : cB;
        // 바깥을 보는 면(오른쪽 반 기준 감기 방향)
        if (side === 1) {
          tri(a, d, c, color);
          tri(a, c, b, color);
        } else {
          tri(a, c, d, color);
          tri(a, b, c, color);
        }
      }
    }
    // 갑판(가운데 줄 0 기준 두 반)
    const ya = h.deck(u0);
    const yb = h.deck(u1);
    const wa = h.halfW(u0);
    const wb = h.halfW(u1);
    // 잘라 낸 구간은 트렁크(화물창 윗부분) 자리를 비운다
    const z0 = skipR && cut ? -cut.hole : 0;
    tri([u0 * L, ya, z0], [u0 * L, ya, -wa], [u1 * L, yb, -wb], cD);
    tri([u0 * L, ya, z0], [u1 * L, yb, -wb], [u1 * L, yb, z0], cD);
    if (!skipR) {
      tri([u0 * L, ya, 0], [u1 * L, yb, wb], [u0 * L, ya, wa], cD);
      tri([u0 * L, ya, 0], [u1 * L, yb, 0], [u1 * L, yb, wb], cD);
    }
  }
  // 배꼬리 끝판(u = −0.5, 뒤를 본다)
  const capSection = (u: number, sides: (1 | -1)[], facing: 1 | -1, color: THREE.Color | null): void => {
    const x = u * L;
    const top = h.deck(u);
    const ctr = [x, (top + h.keel(u)) / 2, 0];
    for (const side of sides) {
      // 갑판 가운데 → 갑판 끝 → … → 용골 가운데
      const ring: number[][] = [[x, top, 0]];
      for (let k = 0; k <= K; k++) ring.push(P(u, k, side));
      for (let k = 0; k < ring.length - 1; k++) {
        const a = ring[k]!;
        const b = ring[k + 1]!;
        const kk = k - 1;
        const cc = color ?? (kk < KA ? cS : kk < KA + KB ? cT : cB);
        // facing: −1 이면 −x 를 본다
        const flip = (side === 1) === (facing === 1);
        if (flip) tri(ctr, a, b, cc);
        else tri(ctr, b, a, cc);
      }
    }
  };
  capSection(-0.5, [1, -1], -1, null);
  if (cut) {
    capSection(cut.a, [1], -1, cC);
    capSection(cut.b, [1], 1, cC);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(clr, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * 화물창 안쪽 반 단면(왼쪽 반, z ≤ 0): 가운데 바닥 → 아래 모서리 → 옆 → 위 모서리(갑판 높이 yD 에서 트렁크 벽) → 트렁크 꼭대기 가운데. (z, y)
 * a: 옆벽까지 반 너비, c1: 아래 모서리 크기, tw: 트렁크 안쪽 반 너비, y1: 트렁크 꼭대기.
 */
export function tankHalf(a: number, y0: number, yD: number, y1: number, c1: number, tw: number): [number, number][] {
  const yU = yD - (a - tw);
  return [
    [0, y0],
    [-(a - c1), y0],
    [-a, y0 + c1],
    [-a, yU],
    [-tw, yD],
    [-tw, y1],
    [0, y1]
  ];
}

/**
 * 반 단면 다각형을 x0~x1 로 늘인 안쪽 면(화물창 벽 안쪽, 안을 본다) + 두 끝 벽. 무늬 uv: u = 길이 m / rep, v = 둘레 m / rep.
 */
export function tankShell(poly: [number, number][], x0: number, x1: number, rep: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  let acc = 0;
  for (let i = 0; i < poly.length - 1; i++) {
    const [za, ya] = poly[i]!;
    const [zb, yb] = poly[i + 1]!;
    const len = Math.hypot(zb - za, yb - ya);
    const v0 = acc / rep;
    const v1 = (acc + len) / rep;
    acc += len;
    const A = [x0, ya, za];
    const B = [x1, ya, za];
    const C = [x1, yb, zb];
    const D = [x0, yb, zb];
    // 안쪽을 보게(가운데 쪽)
    pos.push(...A, ...B, ...C, ...A, ...C, ...D);
    const u0 = 0;
    const u1 = (x1 - x0) / rep;
    uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  }
  // 끝 벽 둘(x0 은 +x 를, x1 은 −x 를 본다)
  for (const [x, dir] of [
    [x0, 1],
    [x1, -1]
  ] as const) {
    let cz = 0;
    let cy = 0;
    for (const [z, y] of poly) {
      cz += z;
      cy += y;
    }
    cz /= poly.length;
    cy /= poly.length;
    for (let i = 0; i < poly.length; i++) {
      const [za, ya] = poly[i]!;
      const [zb, yb] = poly[(i + 1) % poly.length]!;
      if (dir === 1) pos.push(x, cy, cz, x, yb, zb, x, ya, za);
      else pos.push(x, cy, cz, x, ya, za, x, yb, zb);
      uv.push(cz / rep, cy / rep, zb / rep, yb / rep, za / rep, ya / rep);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** 다각형을 높이 lv 아래만 남긴다(액체 단면) */
export function clipBelow(p: [number, number][], lv: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    const ia = a[1] <= lv;
    const ib = b[1] <= lv;
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (lv - a[1]) / (b[1] - a[1]);
      out.push([a[0] + (b[0] - a[0]) * t, lv]);
    }
  }
  return out;
}

/** (z, y) 다각형을 x0~x1 로 늘인 덩어리(액체) */
export function prism(poly: [number, number][], x0: number, x1: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  poly.forEach(([z, y], i) => (i ? sh.lineTo(-z, y) : sh.moveTo(-z, y)));
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false });
  // 도형 좌표 (−z, y, 깊이) → (x, y, z): 깊이 축을 x 로
  g.rotateY(Math.PI / 2);
  g.translate(x0, 0, 0);
  return g;
}
