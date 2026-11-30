// 320번 끝없는 사슬 보조 동력 전용 키트 — 시간표·줄 길이 보존·걸쇠 따라가기·부품
// 설계표 docs/mm507-sheets/320.md 의 수치·식 그대로(허브가 림보다 0.02 더 나오는 것만 z 자리 보정).
import * as THREE from 'three';
import { darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, mesh, roundedRect, rodProfile, tubeProfile, type V2 } from '../../models/parts/geom';
import { pulley } from './pulley';
import { tagArc } from './mm';

export const K320 = {
  CP_RATCHET: [-0.55, 2.78] as V2,
  CP_GO: [0.3, 2.78] as V2,
  X_SMALL: -0.72,
  X_BIG: 0.185,
  R: 0.31,
  RW: 0.14,
  Z_BACK: -0.08,
  Z_FRONT: 0.08,
  YW0: 1.5,
  YW_SMALL0: 1.75,
  S1_0: 4.527948,
  S2_0: 3.624847,
  OMEGA: ((150 * Math.PI) / 180) / 16,
  WIND: 158,
  NET: 150,
  Q: [-0.017429, 0.336606] as V2,
  T0: [-0.085833, 0.148668] as V2,
  PAWL_L: 0.2,
  Z_TEETH: 12,
  RT: 0.22,
  RR: 0.17,
  A0: 121,
  PERIOD: 16
} as const;
const K = K320;
const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const ss = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

// ── 구동 표 ──
export function phases320(t: number): { phiP: number; phip: number; winding: boolean } {
  const n = Math.floor(t / K.PERIOD);
  const u = t - K.PERIOD * n;
  let q: number;
  if (u < 10) q = 0;
  else if (u < 14) q = K.WIND * ss((u - 10) / 4);
  else if (u < 14.3) q = K.WIND - (K.WIND - K.NET) * ss((u - 14) / 0.3);
  else q = K.NET;
  return { phiP: K.OMEGA * t, phip: (n * K.NET + q) * DEG, winding: u >= 10 && u < 14.3 };
}

// ── 줄 기하(부호 반지름 접선 + 호) ──
interface Circ {
  c: V2;
  r: number;
  ccw: boolean;
  z: number;
}
function tangent(A: Circ, B: Circ): [V2, V2] {
  const sA = A.ccw ? 1 : -1;
  const sB = B.ccw ? 1 : -1;
  const dx = B.c[0] - A.c[0];
  const dy = B.c[1] - A.c[1];
  const D = Math.hypot(dx, dy);
  const k = (A.r * sA - B.r * sB) / D;
  const th = Math.atan2(dy, dx) + Math.asin(k);
  const tx = Math.cos(th);
  const ty = Math.sin(th);
  return [
    [A.c[0] + A.r * sA * ty, A.c[1] - A.r * sA * tx],
    [B.c[0] + B.r * sB * ty, B.c[1] - B.r * sB * tx]
  ];
}
const angAt = (p: V2, c: V2): number => Math.atan2(p[1] - c[1], p[0] - c[0]);
/** 원 위 a0 → a1 을 감는 방향으로 도는 각(0~2π) */
function sweepAng(a0: number, a1: number, ccw: boolean): number {
  let d = ccw ? (a1 - a0) % TAU : (a0 - a1) % TAU;
  if (d < 0) d += TAU;
  return d;
}

interface Layout {
  p: Circ;
  w: Circ;
  P: Circ;
  W: Circ;
  b: [V2, V2];
  a: [V2, V2];
  d: [V2, V2];
  c: [V2, V2];
}
function layout(Yw: number, YW: number): Layout {
  const p: Circ = { c: K.CP_RATCHET, r: K.R, ccw: true, z: K.Z_BACK };
  const w: Circ = { c: [K.X_SMALL, Yw], r: K.RW, ccw: true, z: K.Z_FRONT };
  const P: Circ = { c: K.CP_GO, r: K.R, ccw: false, z: K.Z_FRONT };
  const W: Circ = { c: [K.X_BIG, YW], r: K.R, ccw: false, z: K.Z_BACK };
  return { p, w, P, W, b: tangent(p, w), a: tangent(w, P), d: tangent(P, W), c: tangent(W, p) };
}

export function ropeSections320(YW: number, Yw: number): { S1: number; S2: number; wrapBig: number; wrapSmall: number } {
  const L = layout(Yw, YW);
  const top = Math.PI / 2;
  const dz = K.Z_FRONT - K.Z_BACK;
  const len3 = (s: [V2, V2]): number => Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1], dz);
  const len2 = (s: [V2, V2]): number => Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]);
  const aW = sweepAng(angAt(L.d[1], L.W.c), angAt(L.c[0], L.W.c), false);
  const S1 =
    L.P.r * sweepAng(top, angAt(L.d[0], L.P.c), false) +
    len3(L.d) +
    L.W.r * aW +
    len2(L.c) +
    L.p.r * sweepAng(angAt(L.c[1], L.p.c), top, true);
  const aw = sweepAng(angAt(L.b[1], L.w.c), angAt(L.a[0], L.w.c), true);
  const S2 =
    L.p.r * sweepAng(top, angAt(L.b[0], L.p.c), true) +
    len3(L.b) +
    L.w.r * aw +
    len2(L.a) +
    L.P.r * sweepAng(angAt(L.a[1], L.P.c), top, false);
  return { S1, S2, wrapBig: (aW * 180) / Math.PI, wrapSmall: (aw * 180) / Math.PI };
}

/** 3D 닫힌 경로 480 점(호 길이로 고르게 다시 나눔). 호 위 점에는 감긴 바퀴 꼬리표를 단다 */
export const LOOP_N = 480;
export function loop320(Yw: number, YW: number): THREE.Vector3[] {
  const L = layout(Yw, YW);
  type Piece = { len: number; at: (s: number) => [number, number, number]; arc?: Circ; wheel?: string };
  const pieces: Piece[] = [];
  const arcPiece = (C: Circ, p0: V2, p1: V2, wheel: string): Piece => {
    const a0 = angAt(p0, C.c);
    const d = sweepAng(a0, angAt(p1, C.c), C.ccw);
    const sg = C.ccw ? 1 : -1;
    return {
      len: C.r * d,
      arc: C,
      wheel,
      at: (s) => {
        const a = a0 + (sg * s) / C.r;
        return [C.c[0] + C.r * Math.cos(a), C.c[1] + C.r * Math.sin(a), C.z];
      }
    };
  };
  const strandPiece = (s: [V2, V2], z0: number, z1: number): Piece => {
    const len = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1], z1 - z0);
    return {
      len,
      at: (u) => {
        const f = len > 0 ? u / len : 0;
        return [s[0][0] + (s[1][0] - s[0][0]) * f, s[0][1] + (s[1][1] - s[0][1]) * f, z0 + (z1 - z0) * f];
      }
    };
  };
  pieces.push(arcPiece(L.p, L.c[1], L.b[0], 'pulleyRatchet'));
  pieces.push(strandPiece(L.b, K.Z_BACK, K.Z_FRONT));
  pieces.push(arcPiece(L.w, L.b[1], L.a[0], 'pulleySmall'));
  pieces.push(strandPiece(L.a, K.Z_FRONT, K.Z_FRONT));
  pieces.push(arcPiece(L.P, L.a[1], L.d[0], 'pulleyP'));
  pieces.push(strandPiece(L.d, K.Z_FRONT, K.Z_BACK));
  pieces.push(arcPiece(L.W, L.d[1], L.c[0], 'pulleyW'));
  pieces.push(strandPiece(L.c, K.Z_BACK, K.Z_BACK));
  let total = 0;
  for (const pc of pieces) total += pc.len;
  const out: THREE.Vector3[] = [];
  const groups = pieces.map(() => [] as THREE.Vector3[]);
  let k = 0;
  let base = 0;
  for (let i = 0; i < LOOP_N; i++) {
    const s = (i * total) / LOOP_N;
    while (k < pieces.length - 1 && s >= base + pieces[k]!.len) {
      base += pieces[k]!.len;
      k++;
    }
    const q = pieces[k]!.at(Math.min(s - base, pieces[k]!.len));
    const v = new THREE.Vector3(q[0], q[1], q[2]);
    out.push(v);
    groups[k]!.push(v);
  }
  pieces.forEach((pc, i) => {
    if (pc.arc) tagArc(groups[i]!, { c: [pc.arc.c[0], pc.arc.c[1], pc.arc.z], r: pc.arc.r, ccw: pc.arc.ccw, wheel: pc.wheel!, src: 'loop320' });
  });
  return out;
}

// ── 래칫 윤곽·걸쇠 따라가기 ──
export function ratchetOutline320(): [number, number][] {
  const pts: [number, number][] = [];
  for (let k = 0; k < K.Z_TEETH; k++) {
    const aj = K.A0 + 30 * k;
    for (let i = 0; i <= 30; i++) {
      const a = aj + i;
      const r = K.RR + ((K.RT - K.RR) * (aj + 30 - a)) / 30;
      pts.push([r * Math.cos(a * DEG), r * Math.sin(a * DEG)]);
    }
  }
  return pts;
}

const TV: V2 = [K.T0[0] - K.Q[0], K.T0[1] - K.Q[1]];
function tipAt(sigmaDeg: number): V2 {
  const s = sigmaDeg * DEG;
  const c = Math.cos(s);
  const sn = Math.sin(s);
  return [K.Q[0] + c * TV[0] - sn * TV[1], K.Q[1] + sn * TV[0] + c * TV[1]];
}
const cross = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
function segHit(p0x: number, p0y: number, p1x: number, p1y: number, q0x: number, q0y: number, q1x: number, q1y: number): boolean {
  const d1 = cross(p0x, p0y, p1x, p1y, q0x, q0y);
  const d2 = cross(p0x, p0y, p1x, p1y, q1x, q1y);
  const d3 = cross(q0x, q0y, q1x, q1y, p0x, p0y);
  const d4 = cross(q0x, q0y, q1x, q1y, p1x, p1y);
  return d1 * d2 <= 0 && d3 * d4 <= 0;
}

let pawlCache: Float32Array | null = null;
const PAWL_DT = 0.002;
export function pawlTable320(): Float32Array {
  if (pawlCache) return pawlCache;
  const base = ratchetOutline320();
  const n = base.length;
  const px = new Float64Array(n);
  const py = new Float64Array(n);
  const phipAt = (u: number): number => {
    if (u < 10) return 0;
    if (u < 14) return K.WIND * ss((u - 10) / 4);
    if (u < 14.3) return K.WIND - (K.WIND - K.NET) * ss((u - 14) / 0.3);
    return K.NET;
  };
  const hit = (sd: number): boolean => {
    const t = tipAt(sd);
    const x0 = K.Q[0];
    const y0 = K.Q[1];
    const minx = Math.min(x0, t[0]) - 0.01;
    const maxx = Math.max(x0, t[0]) + 0.01;
    const miny = Math.min(y0, t[1]) - 0.01;
    const maxy = Math.max(y0, t[1]) + 0.01;
    for (let i = 0; i < n; i++) {
      const j = i + 1 === n ? 0 : i + 1;
      const ax = px[i]!;
      const ay = py[i]!;
      const bx = px[j]!;
      const by = py[j]!;
      if ((ax < minx && bx < minx) || (ax > maxx && bx > maxx) || (ay < miny && by < miny) || (ay > maxy && by > maxy)) continue;
      if (segHit(x0, y0, t[0], t[1], ax, ay, bx, by)) return true;
    }
    return false;
  };
  const follow = (sp0: number): number => {
    let sp = sp0;
    let lo: number;
    let hi: number;
    if (hit(sp)) {
      while (hit(sp) && sp > -60) sp -= 0.02;
      lo = sp;
      hi = sp + 0.02;
    } else {
      while (!hit(sp) && sp < 3) sp += 0.02;
      if (sp >= 3) return 3;
      lo = sp - 0.02;
      hi = sp;
    }
    for (let i = 0; i < 25; i++) {
      const m = (lo + hi) / 2;
      if (hit(m)) hi = m;
      else lo = m;
    }
    return lo;
  };
  const steps = Math.round((14.3 - 10) / PAWL_DT) + 1;
  const tab = new Float32Array(steps);
  let sp = 0;
  for (let k = 0; k < steps; k++) {
    const u = 10 + k * PAWL_DT;
    const ph = phipAt(u) * DEG;
    const c = Math.cos(ph);
    const s = Math.sin(ph);
    for (let i = 0; i < n; i++) {
      const [x, y] = base[i]!;
      px[i] = c * x - s * y;
      py[i] = s * x + c * y;
    }
    sp = follow(sp);
    tab[k] = sp;
  }
  tab[steps - 1] = 0;
  pawlCache = tab;
  return tab;
}

export interface State320 {
  phiP: number;
  phip: number;
  YW: number;
  Yw: number;
  phiW: number;
  phiw: number;
  sigma: number;
  winding: boolean;
}
function solveY(f: (y: number) => number, target: number): number {
  let lo = 0.5;
  let hi = 2.4;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (f(m) < target) hi = m;
    else lo = m;
  }
  return (lo + hi) / 2;
}
export function state320(t: number): State320 {
  const { phiP, phip, winding } = phases320(t);
  const YW = solveY((y) => ropeSections320(y, K.YW_SMALL0).S1, K.S1_0 + K.R * (phiP - phip));
  const Yw = solveY((y) => ropeSections320(K.YW0, y).S2, K.S2_0 + K.R * (phip - phiP));
  const phiW = (phiP + phip) / 2;
  const phiw = (K.R * (phiP + phip)) / (2 * K.RW);
  let sigma = 0;
  if (winding) {
    const tab = pawlTable320();
    const u = t - K.PERIOD * Math.floor(t / K.PERIOD);
    const f = (u - 10) / PAWL_DT;
    const i0 = Math.min(tab.length - 2, Math.max(0, Math.floor(f)));
    const fr = Math.min(1, Math.max(0, f - i0));
    sigma = tab[i0]! * (1 - fr) + tab[i0 + 1]! * fr;
  }
  return { phiP, phip, YW, Yw, phiW, phiw, sigma, winding };
}

// ── 부품 ──
function disc(geo: THREE.BufferGeometry, mat: THREE.Material, z: number): THREE.Mesh {
  geo.rotateX(Math.PI / 2);
  const m = mesh(geo, mat);
  m.position.z = z;
  return m;
}

/** p 그룹: 도르래 + 래칫 + 노란 표시. 원점 = 도르래 중심(세계 z −0.08), rotation.z = φ_p */
export function ratchetPulley320(): THREE.Group {
  const g = new THREE.Group();
  const pul = pulley(0.3, { width: 0.1, spokes: 4, hub: 0.035 });
  pul.name = 'pulleyRatchet';
  g.add(pul);
  // 래칫: 세계 z −0.03~0.00 → 로컬 0.05~0.08
  const outline = ratchetOutline320();
  const shape = new THREE.Shape();
  outline.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  shape.holes.push(circlePath(0, 0, 0.036));
  const rw = mesh(extrude(shape, 0.03, 0, 4), paint(0xc0392b)); // 빨강 — 황동 도르래와 구분(사용자 지적)
  rw.name = 'ratchetWheel';
  rw.position.z = 0.065;
  rw.userData.outline = outline;
  g.add(rw);
  // 노란 표시: 래칫 앞면에 붙임
  const mk = mesh(new THREE.BoxGeometry(0.12, 0.02, 0.002), paint(0xf2b619));
  mk.position.set(0.1, 0, 0.081);
  g.add(mk);
  return g;
}

/** 고정 부품: 걸쇠 팔(p 축 원판 + 띠 + 걸쇠 축 핀)과 걸쇠. 팔 그룹 원점 = p 중심(세계 z 0), 걸쇠는 userData.pawl */
export function pawl320(): THREE.Group {
  const g = new THREE.Group();
  const mat = steel();
  // 원판(축에 핀 고정)
  const discGeo = lathe(tubeProfile(0.035, 0.06, 0.003, 0.023, 0), 40);
  g.add(disc(discGeo, mat, 0));
  // 띠: 원판 둘레(0.045)에서 Q 까지, 끝은 둥글게
  const qx = K.Q[0];
  const qy = K.Q[1];
  const L = Math.hypot(qx, qy);
  const ang = Math.atan2(qy, qx);
  const s0 = 0.045;
  const hw = 0.02;
  const band = new THREE.Shape();
  band.moveTo(s0, -hw);
  band.lineTo(L, -hw);
  band.absarc(L, 0, hw, -Math.PI / 2, Math.PI / 2, false);
  band.lineTo(s0, hw);
  band.closePath();
  const bandGeo = extrude(band, 0.018, 0, 16);
  bandGeo.rotateZ(ang);
  const bandM = mesh(bandGeo, mat);
  bandM.position.z = 0.013;
  g.add(bandM);
  // 걸쇠 축 핀(뒤쪽은 걸쇠 층까지)
  const pinGeo = lathe(rodProfile(0.012, -0.029, 0.025, 0.002, 0.002), 20);
  const pin = disc(pinGeo, mat, 0);
  pin.position.set(qx, qy, 0);
  g.add(pin);
  // 걸쇠: 원점 Q, 끝 T0, 쐐기 + Q 둘레 원(구멍 0.0125)
  const e = Math.atan2(TV[1], TV[0]);
  const Ln = Math.hypot(TV[0], TV[1]);
  const rc = 0.025;
  const yEdge = 0.0175 * (1 - 0.0193 / Ln);
  const aE = Math.atan2(yEdge, 0.0193);
  const pts: V2[] = [[Ln, 0]];
  pts.push([0.0193, yEdge]);
  const aSpan = TAU - 2 * aE;
  for (let i = 1; i < 28; i++) {
    const a = aE + (aSpan * i) / 28;
    pts.push([rc * Math.cos(a), rc * Math.sin(a)]);
  }
  pts.push([0.0193, -yEdge]);
  const cs = Math.cos(e);
  const sn = Math.sin(e);
  const shape = new THREE.Shape();
  pts.forEach(([x, y], i) => {
    const wx = cs * x - sn * y;
    const wy = sn * x + cs * y;
    if (i === 0) shape.moveTo(wx, wy);
    else shape.lineTo(wx, wy);
  });
  shape.closePath();
  shape.holes.push(circlePath(0, 0, 0.0125));
  const pw = mesh(extrude(shape, 0.026, 0, 6), steel());
  pw.name = 'clickPawl';
  pw.position.set(qx, qy, -0.015);
  g.add(pw);
  g.userData.pawl = pw;
  return g;
}

/** 아래 도르래 묶음. 원점 = 도르래 중심의 (x, y) 쪽, z 0. 도르래는 userData.pulley, 돌지 않는 띠쇠·핀·추는 같은 묶음 */
export function hangingPulley320(big: boolean): THREE.Group {
  const g = new THREE.Group();
  const st = steel();
  if (big) {
    const pul = pulley(0.3, { width: 0.1, spokes: 4, hub: 0.035 });
    pul.name = 'pulleyW';
    pul.position.z = -0.08;
    g.add(pul);
    // 핀: 뒤 머리(허브 뒷면 −0.15 바로 뒤) + 구멍 0.035 에 0.034
    const pinGeo = lathe(
      [[0, -0.1615], [0.05, -0.1615], [0.05, -0.1515], [0.034, -0.1515], [0.034, 0.014], [0, 0.014]],
      28
    );
    g.add(disc(pinGeo, st, 0));
    // 띠쇠(허브 앞면 −0.01 바로 앞) — 위 끝 +0.03, 아래 끝 −0.43
    const strap = mesh(new THREE.BoxGeometry(0.07, 0.46, 0.02), st);
    strap.name = 'strapW';
    strap.position.set(0, 0.03 - 0.23, 0.001);
    g.add(strap);
    // 큰 추: 윗면 −0.40, 0.70 × 0.45 × 0.20, z −0.18~0.02
    const wt = mesh(extrude(roundedRect(-0.35, -0.225, 0.35, 0.225, 0.02), 0.2, 0.012), darkSteel());
    wt.name = 'weightW';
    wt.position.set(0, -0.4 - 0.225, -0.08);
    const mk = mesh(new THREE.BoxGeometry(0.56, 0.022, 0.003), paint(0xf2b619));
    mk.position.set(0, 0, 0.1005);
    wt.add(mk);
    g.add(wt);
  } else {
    const pul = pulley(0.13, { width: 0.1, spokes: 0, hub: 0.025 });
    pul.name = 'pulleySmall';
    pul.position.z = 0.08;
    g.add(pul);
    // 핀(허브 구멍 0.026 에 0.025, 허브 0.01~0.15 를 지나 띠쇠까지)
    g.add(disc(lathe(rodProfile(0.025, 0.02, 0.175, 0, 0.003), 24), st, 0));
    // 띠쇠(허브 앞면 0.15 바로 앞) — 위 끝 +0.02, 아래 끝 −0.22
    const strap = mesh(new THREE.BoxGeometry(0.05, 0.24, 0.02), st);
    strap.name = 'strapSmall';
    strap.position.set(0, 0.02 - 0.12, 0.1615);
    g.add(strap);
    // 작은 추: 윗면 −0.20, 0.20 × 0.30 × 0.15, z 0.03~0.18
    const wt = mesh(extrude(roundedRect(-0.1, -0.15, 0.1, 0.15, 0.015), 0.15, 0.01), darkSteel());
    wt.name = 'weightSmall';
    wt.position.set(0, -0.2 - 0.15, 0.105);
    const mk = mesh(new THREE.BoxGeometry(0.16, 0.018, 0.003), paint(0xf2b619));
    mk.position.set(0, 0, 0.0755);
    wt.add(mk);
    g.add(wt);
  }
  g.userData.pulley = g.getObjectByName(big ? 'pulleyW' : 'pulleySmall');
  return g;
}
