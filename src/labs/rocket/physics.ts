// 에어로켓 — 계산(순수 함수). DOM·three 를 쓰지 않아 node 에서 바로 검사할 수 있다.
// 자리(x)는 모두 「머리 끝에서 뒤로 잰 cm」. 비행 계산은 SI(m, kg, s).
//   무게·무게중심: 부품별 (무게 × 자리) 합 ÷ 전체 무게
//   공력중심: 배로우맨 방법(머리 + 날개), 안정 여유 = (공력중심 − 무게중심) ÷ 몸통 지름
//   출발 속도: 일 = (압력×단면적×효율 − 마찰 − 무게×sin각) × 미는 거리
//   비행: 세로 평면 3자유도(x, y, 기울기) + 옆으로 휨(z), 고정 간격 반암시 오일러

import { K, NOSE_RANGE, FIN_COUNTS, VERDICT_TEXT } from './data';
import type { Design, Diag, FlightResult, Launch, MassPart, Statics, TrajPoint, Verdict } from './types';

const D2R = Math.PI / 180;
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * clamp(t, 0, 1);
const wrapPi = (r: number): number => {
  let x = (r + Math.PI) % (2 * Math.PI);
  if (x < 0) x += 2 * Math.PI;
  return x - Math.PI;
};

/** 머리 옆모습 반지름(끝에서 u cm 떨어진 곳). 머리 밑면 뒤(u > L)는 몸통 반지름 */
export function noseRadius(shape: Design['nose'], L: number, u: number): number {
  const R = K.d / 2;
  if (L <= 0 || u >= L) return R;
  if (u <= 0) return 0;
  switch (shape) {
    case 'hemi':
      return Math.sqrt(Math.max(0, R * R - (R - u) ** 2));
    case 'ogive': {
      const rho = (R * R + L * L) / (2 * R);
      return Math.max(0, Math.sqrt(Math.max(0, rho * rho - (L - u) ** 2)) + R - rho);
    }
    default:
      return (R * u) / L;
  }
}

/** 머리 추(클레이)는 머리 끝부터 안쪽을 채운다 — 채운 길이 u 와 넓이 중심(머리 끝에서 cm) */
export function clayFill(d: Design): { u: number; x: number } {
  const vol = d.clay / K.clayDensity; // cm³
  if (vol <= 0) return { u: 0, x: 0 };
  const L = d.nose === 'flat' ? 0 : d.noseLen;
  const ri = (u: number): number => Math.max(0, noseRadius(d.nose, L, u) - 0.05); // 안쪽 반지름
  const du = 0.02;
  let v = 0;
  let m = 0;
  let u = 0;
  while (v < vol && u < 60) {
    const a = Math.PI * ri(u + du / 2) ** 2;
    const dv = Math.min(a * du, vol - v);
    const step = a > 0 ? dv / a : du;
    v += dv;
    m += dv * (u + step / 2);
    u += step;
  }
  return { u, x: m / Math.max(v, 1e-9) };
}

/** 조작 범위 밖 값·모양에 맞지 않는 머리 길이를 바로잡는다 */
export function fixDesign(d: Design): Design {
  const [n0, n1] = NOSE_RANGE[d.nose];
  const finN = FIN_COUNTS.includes(Math.round(d.finN)) ? Math.round(d.finN) : 3;
  return {
    ...d,
    bodyLen: clamp(d.bodyLen, 15, 40),
    noseLen: clamp(d.noseLen, n0, n1),
    clay: clamp(d.clay, 0, 10),
    finN,
    finSpan: clamp(d.finSpan, 1, 8),
    finRoot: clamp(d.finRoot, 2, 12),
    finPos: clamp(d.finPos, 0, 15),
    finCant: clamp(d.finCant, 0, 10)
  };
}

/** 날개 도형: 끝 길이(Ct)와 앞전 젖힘(m) — 세모는 끝이 뒤쪽 모서리에 오는 직각 세모 */
export function finGeom(d: Design): { cr: number; ct: number; m: number; s: number; area: number; cx: number } {
  const cr = d.finRoot;
  const s = d.finSpan;
  const ct = d.finShape === 'tri' ? 0 : d.finShape === 'rect' ? cr : cr / 2;
  const m = d.finShape === 'rect' ? 0 : cr - ct; // 뒷전은 몸통에 수직, 앞전만 뒤로 젖힌다
  const area = ((cr + ct) / 2) * s;
  // 넓이 중심(뿌리 앞전에서 뒤로)
  const cx = (cr * cr + cr * ct + ct * ct + m * (cr + 2 * ct)) / (3 * (cr + ct));
  return { cr, ct, m, s, area, cx };
}

/** 머리 겉넓이(cm²)·머리 무게중심(머리 끝에서)·공력중심 자리 계수 */
function noseGeom(d: Design, L: number): { area: number; xcg: number; xcpK: number; cn: number; cd: number } {
  const r = K.d / 2;
  const fineness = L / K.d;
  switch (d.nose) {
    case 'flat':
      return { area: Math.PI * r * r, xcg: 0.05, xcpK: 0, cn: 0, cd: K.cdFlat };
    case 'hemi':
      return { area: 2 * Math.PI * r * r, xcg: r * 0.5, xcpK: 0.5, cn: K.cnNose, cd: K.cdHemi };
    case 'cone':
      return { area: Math.PI * r * Math.hypot(r, L), xcg: (2 / 3) * L, xcpK: 2 / 3, cn: K.cnNose, cd: lerp(0.3, 0.22, (fineness - 0.9) / (2.7 - 0.9)) };
    case 'longcone':
      return { area: Math.PI * r * Math.hypot(r, L), xcg: (2 / 3) * L, xcpK: 2 / 3, cn: K.cnNose, cd: lerp(0.18, 0.15, (fineness - 2.7) / (5.5 - 2.7)) };
    default: // 둥근 뾰족(오자이브): 겉넓이는 원뿔보다 조금 크다
      return { area: Math.PI * r * Math.hypot(r, L) * 1.12, xcg: 0.6 * L, xcpK: 0.466, cn: K.cnNose, cd: lerp(0.16, 0.12, (fineness - 1.4) / (5.5 - 1.4)) };
  }
}

export function verdictOf(margin: number): Verdict {
  if (margin < K.bandLow) return 'unstable';
  if (margin < K.bandGood) return 'marginal';
  if (margin <= K.bandOver) return 'good';
  return 'over';
}

/** 설계에서 바로 나오는 값(무게·무게중심·공력중심·항력계수·관성 모멘트) */
export function statics(input: Design): Statics {
  const d = fixDesign(input);
  const dia = K.d;
  const r = dia / 2;
  const L = d.noseLen;
  const total = L + d.bodyLen;
  const aref = Math.PI * r * r; // cm²
  const nose = noseGeom(d, L);
  const fin = finGeom(d);
  const N = d.finN;

  // ── 무게 ──
  const parts: MassPart[] = [];
  const mNose = nose.area * K.film + K.noseTape;
  parts.push({ key: 'nose', m: mNose, x: d.nose === 'flat' ? 0.3 : (nose.xcg * nose.area * K.film + L * K.noseTape) / mNose, len: Math.max(L, 0.6) });
  if (d.clay > 0) {
    const cf = clayFill(d);
    parts.push({ key: 'clay', m: d.clay, x: cf.x, len: cf.u });
  }
  parts.push({ key: 'body', m: K.bodyLin * d.bodyLen, x: L + d.bodyLen / 2, len: d.bodyLen });
  parts.push({ key: 'tail', m: K.bodyFix, x: total - 1, len: 2 });
  const finLe = total - d.finPos - fin.cr;
  if (N > 0) {
    const mFin = N * (fin.area * K.finDensity[d.finMat] + K.finTape);
    parts.push({ key: 'fins', m: mFin, x: finLe + fin.cx, len: fin.cr });
  }
  const mass = parts.reduce((a, p) => a + p.m, 0);
  const cg = parts.reduce((a, p) => a + p.m * p.x, 0) / mass;

  // ── 공력중심(배로우맨) ──
  const cnNose = nose.cn;
  const xNose = nose.xcpK * L;
  let cnFin = 0;
  let xFin = finLe + fin.cr / 2;
  if (N > 0) {
    const lf = Math.hypot(fin.s, fin.m + fin.ct / 2 - fin.cr / 2);
    const interf = 1 + r / (fin.s + r);
    cnFin = (interf * 4 * N * (fin.s / dia) ** 2) / (1 + Math.sqrt(1 + ((2 * lf) / (fin.cr + fin.ct)) ** 2));
    if (N === 2) cnFin *= 0.5; // 2 개는 한 평면만 안정시킨다
    const sumC = fin.cr + fin.ct;
    xFin = finLe + (fin.m * (fin.cr + 2 * fin.ct)) / (3 * sumC) + (sumC - (fin.cr * fin.ct) / sumC) / 6;
  }
  const cnSum = cnNose + cnFin;
  const cp = cnSum > 0 ? (cnNose * xNose + cnFin * xFin) / cnSum : 0;
  const margin = (cp - cg) / dia;

  // ── 항력계수(단면적 기준) ──
  const skin = (K.skin * (Math.PI * dia * d.bodyLen)) / aref;
  const finsCd = N * ((K.finSkin * 2 * fin.area) / aref + (K.finThick[d.finMat] * fin.s * K.finEdge) / aref);
  const cant = (N * fin.area * Math.sin(d.finCant * D2R) ** 2 * K.cantK) / aref;
  const cdParts = { nose: nose.cd, skin, base: K.base, fins: N > 0 ? finsCd : 0, cant: N > 0 ? cant : 0 };
  const cd0 = cdParts.nose + cdParts.skin + cdParts.base + cdParts.fins + cdParts.cant;

  // ── 관성 모멘트(무게중심 기준, 점·막대) ──
  let inertia = 0;
  for (const p of parts) {
    const mk = p.m / 1000;
    const lm = p.len / 100;
    const dx = (p.x - cg) / 100;
    inertia += mk * (lm * lm) / 12 + mk * dx * dx;
  }

  return {
    d: dia, total, noseLen: L, mass, parts, cg, cp, cnNose, xNose, cnFin, xFin, margin,
    verdict: verdictOf(margin), cd0, cdParts, finArea: fin.area, finLe, finSweep: fin.m, finTip: fin.ct, inertia
  };
}

/** 출발 속도(m/s). 빠지지 않으면 fail = 'stuck' */
export function launchSpeed(d0: Design, s: Statics, l: Launch): { v0: number; fail: 'stuck' | null; push: number; force: number; fric: number } {
  const d = fixDesign(d0);
  const A = Math.PI * (K.d / 200) ** 2; // m²
  const P = K.pressure[l.pressure] * 1000; // Pa
  const push = Math.min(d.bodyLen, K.tubeLen) / 100; // m
  // 꽉 감은 몸통은 압력이 높을수록 필름이 부풀어 발사관을 더 세게 조인다(마찰이 압력에 비례)
  const fric = (K.fric0[d.fit] + K.fricPerCm[d.fit] * d.bodyLen) * (d.fit === 'tight' ? K.pressure[l.pressure] / K.pressure.mid : 1);
  const m = s.mass / 1000;
  const force = P * A * K.eff[d.fit];
  const net = force - fric - m * K.g * Math.sin(clamp(l.angle, 10, 85) * D2R);
  const work = net * push;
  if (work <= 0) return { v0: 0, fail: 'stuck', push, force, fric };
  return { v0: Math.sqrt((2 * work) / m), fail: null, push, force, fric };
}

/** 받음각 α 에서 부품별 수직 힘 계수(돌림힘용) — 머리는 앞을 볼 때만, 옆면 흐름은 몸통·날개 넓이 중심에 */
function normalParts(s: Statics, design: Design, a: number): { cn: number; x: number }[] {
  const sa = Math.sin(a);
  const ca = Math.cos(a);
  const out: { cn: number; x: number }[] = [];
  const aref = Math.PI * (s.d / 2) ** 2;
  if (s.cnNose > 0) out.push({ cn: s.cnNose * sa * Math.max(ca, 0), x: s.xNose });
  if (s.cnFin > 0) out.push({ cn: s.cnFin * sa * Math.abs(ca), x: s.xFin });
  // 옆에서 받는 흐름(크게 기울었을 때): 몸통 옆넓이 + 날개 옆넓이(절반이 보인다고 본다)
  const bodyPlan = (s.d * (s.total - s.noseLen * 0.5)) / aref;
  const xBody = s.noseLen * 0.6 + (s.total - s.noseLen) * 0.5 + s.noseLen * 0.4;
  out.push({ cn: K.sideK * bodyPlan * sa * Math.abs(sa), x: xBody });
  if (design.finN > 0) {
    const finPlan = ((design.finN / 2) * s.finArea) / aref;
    out.push({ cn: K.sideK * finPlan * sa * Math.abs(sa), x: s.xFin });
  }
  return out;
}

/** 받음각이 있을 때 더해지는 항력(옆면) */
function sideCd(s: Statics, design: Design, a: number): number {
  const aref = Math.PI * (s.d / 2) ** 2;
  const plan = s.d * s.total * 0.95 + (design.finN > 0 ? (design.finN / 2) * s.finArea : 0);
  return ((plan / aref) * K.sideK) * Math.sin(a) ** 2;
}

/** 돌림 감쇠 계수(속도에 비례하는 부분, SI) — 날개 넓이·지레 길이가 클수록 크다 */
function dampCoef(s: Statics, V: number): number {
  const A = Math.PI * (s.d / 200) ** 2;
  const cg = s.cg / 100;
  const sum = s.cnNose * (s.xNose / 100 - cg) ** 2 + s.cnFin * (s.xFin / 100 - cg) ** 2;
  return 0.5 * K.rho * V * A * sum;
}

/** 빙글 도는 막대가 공기를 휘저어 받는 감쇠(ω|ω| 에 비례, 제자리에서도 작용) */
function spinDrag(s: Statics, design: Design): number {
  const dm = s.d / 100;
  const a = s.cg / 100;
  const b = s.total / 100 - a;
  let k = 0.5 * K.rho * K.sideK * dm * (a ** 4 + b ** 4) / 4;
  if (design.finN > 0) {
    const r = Math.abs(s.xFin - s.cg) / 100;
    k += 0.5 * K.rho * K.sideK * ((design.finN / 2) * s.finArea) / 1e4 * r ** 3;
  }
  return k;
}

export interface SimOpts {
  noAir?: boolean; // 공기 없음(항력·돌림힘 0) — 검사용
  y0?: number; // 출발 높이 m
  v0?: number; // 출발 속도를 직접 줄 때(검사용)
  store?: boolean; // 궤적 점 저장(기본 true)
}

/** 발사 한 번을 끝까지 계산한다(고정 간격 — 프레임률과 무관) */
export function simulate(d0: Design, l: Launch, opts: SimOpts = {}): FlightResult {
  const d = fixDesign(d0);
  const s = statics(d);
  const ls = launchSpeed(d, s, l);
  const store = opts.store !== false;
  const empty: FlightResult = { fail: ls.fail, v0: 0, range: 0, apex: 0, time: 0, side: 0, maxAlpha: 0, flips: 0, tumbled: false, pts: [] };
  const v0 = opts.v0 ?? ls.v0;
  if (opts.v0 === undefined && ls.fail) return empty;

  const m = s.mass / 1000;
  const A = Math.PI * (s.d / 200) ** 2;
  const I = Math.max(s.inertia, 1e-7);
  const ang = clamp(l.angle, 10, 85) * D2R;
  const wind = clamp(l.wind, -5, 5);
  const noAir = !!opts.noAir;
  const N = d.finN;
  const cantS = N > 0 ? Math.sin(d.finCant * D2R) : 0;
  const cantArea = N > 0 ? (N * s.finArea) / (Math.PI * (s.d / 2) ** 2) : 0;
  const kSpin = spinDrag(s, d);

  let x = 0;
  let y = opts.y0 ?? K.padH;
  let z = 0;
  let vx = v0 * Math.cos(ang);
  let vy = v0 * Math.sin(ang);
  let vz = 0;
  let th = ang;
  let w = 0;
  let t = 0;
  let apex = y;
  let maxA = 0;
  let flips = 0;
  let wasBack = false;
  let a = 0;
  const pts: TrajPoint[] = [];
  const dt = K.dt;
  const every = 8; // 60 점/초
  let k = 0;
  if (store) pts.push({ t, x, y, z, th, a: 0 });

  while (t < K.tMax) {
    let ax = 0;
    let ay = -K.g;
    let az = 0;
    let alphaAcc = 0;
    if (!noAir) {
      const rx = vx - wind;
      const ry = vy;
      const rz = vz;
      const V2 = rx * rx + ry * ry + rz * rz;
      const V = Math.sqrt(V2);
      if (V > 1e-6) {
        const vxy = Math.hypot(rx, ry);
        const gam = Math.atan2(ry, rx);
        a = wrapPi(th - gam);
        const q = 0.5 * K.rho * V2;
        // 항력(상대 바람 반대)
        const cd = s.cd0 + sideCd(s, d, a);
        const D = q * A * cd;
        ax += (-D * rx) / V / m;
        ay += (-D * ry) / V / m;
        az += (-D * rz) / V / m;
        // 양력성 수직 힘(세로 평면, 상대 바람에 수직)
        const cnLin = s.cnNose + s.cnFin;
        const Lf = q * A * cnLin * Math.sin(a) * Math.cos(a);
        if (vxy > 1e-6) {
          ax += (Lf * (-ry / vxy)) / m;
          ay += (Lf * (rx / vxy)) / m;
        }
        // 비뚤어진 날개: 옆으로 미는 힘 + 머리를 숙이게 하는 작은 돌림 편향
        az += (q * A * K.cantSide * cantArea * cantS) / m;
        // 돌림힘
        let M = 0;
        for (const p of normalParts(s, d, a)) M -= q * A * p.cn * ((p.x - s.cg) / 100);
        M -= q * A * K.cantPitch * cantArea * cantS * (Math.abs(s.xFin - s.cg) / 100);
        M -= dampCoef(s, V) * w;
        M -= kSpin * w * Math.abs(w);
        alphaAcc = M / I;
      }
    }
    // 반암시 오일러
    vx += ax * dt;
    vy += ay * dt;
    vz += az * dt;
    w += alphaAcc * dt;
    const px = x;
    const py = y;
    x += vx * dt;
    y += vy * dt;
    z += vz * dt;
    th += w * dt;
    t += dt;
    if (noAir) a = 0;
    const absA = Math.abs(a);
    if (absA > maxA) maxA = absA;
    const back = absA > Math.PI / 2;
    if (back && !wasBack) flips++;
    wasBack = back;
    if (y > apex) apex = y;
    if (y <= 0 && vy < 0) {
      const f = py / Math.max(py - y, 1e-9);
      x = px + (x - px) * f;
      t = t - dt + dt * f;
      y = 0;
      if (store) pts.push({ t, x, y, z, th, a });
      break;
    }
    k++;
    if (store && k % every === 0) pts.push({ t, x, y, z, th, a });
  }
  const maxDeg = maxA / D2R;
  return { fail: null, v0, range: x, apex, time: t, side: z, maxAlpha: maxDeg, flips, tumbled: flips > 0 || maxDeg > 60, pts };
}

/** 각도 한꺼번에 시험: 15~75° 를 5° 간격으로 */
export function angleSweep(d: Design, l: Launch): { angle: number; range: number }[] {
  const out: { angle: number; range: number }[] = [];
  for (let ang = 15; ang <= 75; ang += 5) {
    const r = simulate(d, { ...l, angle: ang }, { store: false });
    out.push({ angle: ang, range: r.fail ? 0 : r.range });
  }
  return out;
}

/** 진단 한마디 — 앞의 것이 가장 중요한 까닭 */
export function diagnose(d0: Design, l: Launch, r: FlightResult): Diag[] {
  const d = fixDesign(d0);
  const s = statics(d);
  const out: Diag[] = [];
  if (r.fail === 'stuck') return ['stuck'];
  if (r.tumbled || s.verdict === 'unstable') out.push('tumble');
  else if (s.verdict === 'marginal' && r.maxAlpha > 8) out.push('wobble');
  if (d.finN === 2) out.push('twofin');
  if (d.fit === 'loose') out.push('leak');
  if (d.fit === 'tight') out.push('tight');
  if (d.finCant >= 3 && Math.abs(r.side) > 1) out.push('cant');
  if (d.nose === 'flat') out.push('flat');
  if (s.verdict === 'over' && !out.includes('tumble') && d.nose !== 'flat') {
    if (d.clay >= 4 && s.cnFin < 30) out.push('heavy');
    else out.push('over');
  }
  if (l.angle >= 65) out.push('steep');
  else if (l.angle <= 20) out.push('shallow');
  if (!out.length) out.push('good');
  return out;
}

/** 판정 띠 글 — 「지나치게 안정」은 까닭(날개·추·납작한 머리)에 맞춰 괄호를 바꾼다(오개념 방지) */
export function verdictLabel(d0: Design, s: Statics): string {
  const d = fixDesign(d0);
  if (s.verdict !== 'over') return VERDICT_TEXT[s.verdict];
  if (d.clay >= 3) return '지나치게 안정(머리 추가 무거움)';
  if (d.nose === 'flat') return '지나치게 안정(머리가 납작해 공력중심이 뒤로)';
  if (d.bodyLen >= 35) return '지나치게 안정(몸통이 길어 날개가 멀리 뒤에)';
  return VERDICT_TEXT.over;
}

/** 줄 돌리기 시험: 무게중심에 줄을 매고 일정 속도로 돌릴 때 받음각 α(t)(rad) — 같은 돌림힘 식 */
export function whirl(d0: Design, opts: { V?: number; T?: number; a0?: number } = {}): number[] {
  const d = fixDesign(d0);
  const s = statics(d);
  const V = opts.V ?? 7;
  const T = opts.T ?? 6;
  const A = Math.PI * (s.d / 200) ** 2;
  const I = Math.max(s.inertia, 1e-7);
  const q = 0.5 * K.rho * V * V;
  const kSpin = spinDrag(s, d);
  let a = (opts.a0 ?? 25) * D2R;
  let w = 0;
  const dt = K.dt;
  const out: number[] = [];
  const every = 8;
  for (let i = 0, n = Math.round(T / dt); i <= n; i++) {
    if (i % every === 0) out.push(a);
    let M = 0;
    for (const p of normalParts(s, d, wrapPi(a))) M -= q * A * p.cn * ((p.x - s.cg) / 100);
    M -= dampCoef(s, V) * w;
    M -= kSpin * w * Math.abs(w);
    w += (M / I) * dt;
    a += w * dt;
  }
  return out;
}

/** 지금 설계가 NaN·무한대를 내지 않는지(검사용) */
export function finiteResult(r: FlightResult): boolean {
  if (![r.v0, r.range, r.apex, r.time, r.side, r.maxAlpha].every(Number.isFinite)) return false;
  return r.pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) && Number.isFinite(p.th));
}
