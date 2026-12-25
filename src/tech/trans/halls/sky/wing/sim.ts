// ★ 날개 바람 시험 흉내 계산(체험용, R-05·R-07).
// 1) 흐름선: 주코프스키 날개(원을 날개 꼴로 바꾸는 사상)의 퍼텐셜 흐름 + 쿠타 조건(뒤끝에서 흐름이 매끈하게 떠남).
//    원 평면 ζ 의 복소 퍼텐셜 w(ζ) = U[(ζ−μ)e^{−iα} + a²e^{iα}/(ζ−μ)] + iΓ/(2π)·ln(ζ−μ), 날개 평면 z = ζ + 1/ζ.
//    Γ = 4πaU·sin(α + β) — 뒤끝(ζ = 1)이 정체점이 되게 정한 순환. 흐름선은 날개 평면에서 길이 걸음(RK2)으로 따라가고,
//    화면에는 바람이 왼쪽에서 오른쪽으로 곧게 오도록 −α 만큼 돌려 그린다(날개가 받음각만큼 머리를 든 모습).
//    점마다 걸린 시간도 모아 두어 연기 점을 같은 때에 놓아 보내면 윗면 점이 먼저 뒤끝에 닿는다(T2-147).
//    날개가 흐름을 아래로 꺾는 모습(T2-142)이 화면 끝까지 이어지게, 뒤끝 뒤에는 양력에 비례하는 내리흐름 기울기를 더한다(체험용 — 날개 끝이 있는 실제 날개처럼).
// 2) 양력·항력 계수(체험용 숫자): 위아래가 같은 날개는 양력 계수 = 2π × 받음각(라디안)(얇은 날개 이론, 5도 → 약 0.55, 10도 → 약 1.1),
//    위가 볼록한 날개는 받음각 0도에서도 양력이 조금 생기게 약 2.3도 앞당긴다(T2-151). 13도부터 늘어남이 둔해져 15도쯤 가장 크고,
//    그 뒤로는 흐름이 떨어져 갑자기 줄어든다(실속 각 15도 — 체험용, STALL_NOTE). 항력은 양력이 클수록 늘고 실속하면 크게 는다.

export type Shape = 'cam' | 'sym';
export const STALL = 15;
const D2R = Math.PI / 180;

/** 날개 꼴 상수: 두께 EPS, 볼록함 F(위가 볼록한 날개만) */
const EPS = 0.1;
const F_CAM = 0.045;

interface Cx {
  re: number;
  im: number;
}
const cx = (re: number, im: number): Cx => ({ re, im });
const add = (a: Cx, b: Cx): Cx => cx(a.re + b.re, a.im + b.im);
const sub = (a: Cx, b: Cx): Cx => cx(a.re - b.re, a.im - b.im);
const mul = (a: Cx, b: Cx): Cx => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const div = (a: Cx, b: Cx): Cx => {
  const d = b.re * b.re + b.im * b.im || 1e-12;
  return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};
const csqrt = (a: Cx): Cx => {
  const r = Math.hypot(a.re, a.im);
  const re = Math.sqrt(Math.max(0, (r + a.re) / 2));
  const im = Math.sign(a.im || 1) * Math.sqrt(Math.max(0, (r - a.re) / 2));
  return cx(re, im);
};
const cexp = (t: number): Cx => cx(Math.cos(t), Math.sin(t));
const abs = (a: Cx): number => Math.hypot(a.re, a.im);

export interface Foil {
  mu: Cx;
  a: number;
  beta: number;
}

export function foil(shape: Shape): Foil {
  const f = shape === 'cam' ? F_CAM : 0;
  const mu = cx(-EPS, f);
  const a = Math.hypot(1 + EPS, f);
  const beta = Math.atan2(f, 1 + EPS);
  return { mu, a, beta };
}

/** 날개 단면 윤곽(날개 평면 좌표, 앞끝 ≈ −2, 뒤끝 = 2) */
export function outline(shape: Shape, n = 120): [number, number][] {
  const { mu, a } = foil(shape);
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const z0 = add(mu, cx(a * Math.cos(t), a * Math.sin(t)));
    const z = add(z0, div(cx(1, 0), z0));
    pts.push([z.re, z.im]);
  }
  return pts;
}

/** 날개 평면 점 z 에서의 흐름 속도(U = 1) */
function velocity(F: Foil, alpha: number, gam: number, z: Cx): Cx | null {
  // ζ = (z ± √(z² − 4)) / 2 — 원 바깥 쪽 뿌리
  const s = csqrt(sub(mul(z, z), cx(4, 0)));
  const z1 = mul(add(z, s), cx(0.5, 0));
  const z2 = mul(sub(z, s), cx(0.5, 0));
  const zeta = abs(sub(z1, F.mu)) >= abs(sub(z2, F.mu)) ? z1 : z2;
  const q = sub(zeta, F.mu);
  if (abs(q) < F.a * 0.999) return null;
  const ea = cexp(-alpha);
  const eb = cexp(alpha);
  // dw/dζ = e^{−iα} − a²e^{iα}/q² + iΓ/(2π q)
  let dw = sub(ea, div(mul(cx(F.a * F.a, 0), eb), mul(q, q)));
  dw = add(dw, div(cx(0, gam / (2 * Math.PI)), q));
  const dz = sub(cx(1, 0), div(cx(1, 0), mul(zeta, zeta)));
  if (abs(dz) < 1e-6) return null;
  const w = div(dw, dz); // u − iv
  return cx(w.re, -w.im);
}

export interface Streamline {
  /** 화면 좌표(바람 → +x), 날개 평면 단위 */
  x: Float32Array;
  y: Float32Array;
  /** 걸린 시간(U = 1) */
  t: Float32Array;
  n: number;
  /** 윗면을 지나는 흐름선인가 */
  upper: boolean;
  /** 앞쪽 시작 높이 */
  y0: number;
}

export interface FlowOpts {
  shape: Shape;
  alphaDeg: number;
  seeds: number[];
  x0: number;
  x1: number;
  /** 뒤끝 뒤 내리흐름 기울기(양력 계수에 곱함) */
  downwash: number;
  cl: number;
}

const MAXP = 420;
const DS = 0.06;

/** 흐름선 모두 따라가기(받음각·꼴이 바뀔 때만 다시 부른다) */
export function traceAll(o: FlowOpts): { lines: Streamline[]; te: [number, number]; le: [number, number] } {
  const F = foil(o.shape);
  // 쿠타 조건이 정한 순환(받음각이 아주 크면 날개 꼴만 보이고 실속은 화면에서 따로 그린다)
  const alpha = o.alphaDeg * D2R;
  const gam = 4 * Math.PI * F.a * Math.sin(alpha + F.beta);
  const ca = Math.cos(alpha);
  const sa = Math.sin(alpha);
  // 화면 ← 날개 평면: −α 회전 / 날개 평면 ← 화면: +α 회전
  const toScr = (z: Cx): [number, number] => [z.re * ca + z.im * sa, -z.re * sa + z.im * ca];
  const toWing = (x: number, y: number): Cx => cx(x * ca - y * sa, x * sa + y * ca);
  const te = toScr(cx(2, 0));
  const le = toScr(cx(-2 - 4 * EPS * EPS, 0));
  const lines: Streamline[] = [];
  const one = (y0: number): Streamline => {
    const xs = new Float32Array(MAXP);
    const ys = new Float32Array(MAXP);
    const ts = new Float32Array(MAXP);
    let z = toWing(o.x0, y0);
    let n = 0;
    let tt = 0;
    let upper = false;
    let decided = false;
    while (n < MAXP) {
      const [sx, sy] = toScr(z);
      xs[n] = sx;
      ys[n] = sy;
      ts[n] = tt;
      n++;
      if (sx > o.x1) break;
      if (!decided && z.re > -0.2) {
        upper = z.im > 0;
        decided = true;
      }
      const v1 = velocity(F, alpha, gam, z);
      if (!v1) break;
      const s1 = abs(v1);
      if (s1 < 1e-5) break;
      const mid = add(z, mul(cx(v1.re / s1, v1.im / s1), cx(DS / 2, 0)));
      const v2 = velocity(F, alpha, gam, mid);
      if (!v2) break;
      const s2 = abs(v2);
      if (s2 < 1e-5) break;
      z = add(z, mul(cx(v2.re / s2, v2.im / s2), cx(DS, 0)));
      tt += DS / Math.max(0.05, s2);
    }
    // 뒤끝 뒤 내리흐름: 뒤끝 높이에 가까운 흐름선일수록 많이
    const slope = Math.tan(o.downwash * o.cl);
    for (let i = 0; i < n; i++) {
      const dx = xs[i]! - te[0];
      if (dx <= 0) continue;
      const w = Math.exp(-Math.abs(ys[i]! - te[1]) / 2.6);
      ys[i] = ys[i]! - slope * dx * w * Math.min(1, dx / 1.5);
    }
    if (!decided) upper = y0 > te[1];
    return { x: xs, y: ys, t: ts, n, upper, y0 };
  };
  for (const y0 of o.seeds) {
    // 정체점(앞끝)에 꼭 맞아 멈춘 흐름선은 조금 비켜 다시 따라간다(흐름선이 끝까지 이어지게)
    let l = one(y0);
    for (let k = 1; k <= 3 && l.x[l.n - 1]! < o.x1 - 0.1; k++) l = one(y0 + 0.05 * k);
    lines.push(l);
  }
  return { lines, te, le };
}

// ───── 계수(체험용) ─────

export function alpha0(shape: Shape): number {
  return shape === 'cam' ? 2.3 : 0;
}

/** 양력 계수(체험용). wob 는 실속 뒤 흔들림(시간) */
export function cl(shape: Shape, a: number, wob = 0): number {
  const a0 = alpha0(shape);
  const lin = (d: number): number => 2 * Math.PI * (d + a0) * D2R;
  const k = (2 * Math.PI * D2R) / 4;
  if (a <= 13) return lin(a);
  if (a <= STALL) return lin(a) - k * (a - 13) * (a - 13);
  const peak = lin(STALL) - k * 4;
  const t = Math.min(1, Math.max(0, (a - STALL) / 2));
  const drop = t * t * (3 - 2 * t);
  return peak * (1 - 0.42 * drop) - 0.012 * Math.max(0, a - 17) + wob * Math.min(1, (a - STALL) / 1.5) * 0.06;
}

export function clMax(shape: Shape): number {
  return cl(shape, STALL);
}

/** 항력 계수(체험용) */
export function cd(shape: Shape, a: number): number {
  const c = cl(shape, Math.min(a, STALL));
  let d = 0.02 + 0.045 * c * c;
  if (a > STALL) {
    const t = Math.min(1, (a - STALL) / 4);
    d += 0.22 * t + 0.02 * (a - STALL);
  }
  return d;
}

/** 실속 정도(0 = 붙어 흐름, 1 = 많이 떨어짐) */
export function stallness(a: number): number {
  const t = Math.min(1, Math.max(0, (a - STALL) / 4));
  return a > STALL ? 0.25 + 0.75 * t : 0;
}
