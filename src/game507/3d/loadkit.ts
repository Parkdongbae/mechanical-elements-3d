// 부하 모형이 함께 쓰는 것 (공통 도구 — 모형이 아니므로 기본 내보내기가 없다)
import * as THREE from 'three';
import { mesh } from '../../models/parts/geom';
import { B, C, clamp, ease, grp, M, type Mat, mod, plate, Rope, S, sheave, sign, spray, strut, T, TAU, tr, U, V } from './kit';
import { PxPath, transfer } from './shared';
import type { Ctx, State } from './types';

export const COLORS = [0xe2604a, 0xe9b94f, 0x2f9e92, 0x4a8fd0, 0xb58bd6, 0x8fbf78];
export const isV = (c: Ctx): boolean => c.inSig.axis === 'v' && ['rot', 'interm', 'osc'].includes(c.inSig.kind);
export const live = (s: State): boolean => s.mode === 'run' && s.ok;
/** 왕복 운동의 지금 위치 -1(뒤) ~ 1(앞) */
export const swing = (s: State): number => { const h = (s.hi - s.lo) / 2; return h > 0.5 ? clamp((s.in - (s.hi + s.lo) / 2) / h, -1, 1) : 0; };
/** 목표 회전 방향을 알리는 초록 화살표 */
export function goalArrow(g: THREE.Group, c: Ctx, r: number, z: number, flatY?: number): void {
  const d = c.need.dir;
  if (!d) return;
  const m = new THREE.MeshBasicMaterial({ color: 0x2eae62, side: THREE.DoubleSide });
  const q = grp(g, 0, flatY ?? 0, z);
  if (flatY !== undefined) q.rotation.x = -Math.PI / 2;
  const h = grp(q);
  if (d > 0) h.scale.x = -1;
  const sp = 1.7;
  const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 8, 40, sp), m);
  const k = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 14), m);
  k.position.set(Math.cos(sp) * r, Math.sin(sp) * r, 0); k.rotation.z = sp;
  const a = grp(h); a.rotation.z = Math.PI / 2 - sp / 2; a.add(t, k);
}
/** '힘 4' 팻말 */
export const forceSign = (n: number, w = 0.5): THREE.Mesh => sign(tr('힘 {n}', { n: Math.round(n * 10) / 10 }), w, 0.26);
/** 나무 상자 */
export function crate(w: number, h: number, d: number): THREE.Group {
  const g = grp();
  g.add(B(w, h, d, M.wood()));
  const t = Math.min(w, h) * 0.13;
  for (const z of [-1, 1]) for (const y of [-1, 1]) g.add(B(w + 0.02, t, 0.03, M.woodD(), 0, y * (h / 2 - t / 2), (z * d) / 2), B(t, h, 0.03, M.woodD(), y * (w / 2 - t / 2), 0, (z * d) / 2));
  return g;
}
/** 서 있는 곰 인형(높이 ≈ .5) — 몸통 재질을 바꿔 칠한다 */
export function bear(m: Mat): THREE.Group {
  const g = grp();
  g.add(S(0.14, m, 0, 0.15, 0, 1.05), S(0.12, m, 0, 0.36), S(0.05, m, -0.09, 0.46), S(0.05, m, 0.09, 0.46), S(0.045, M.white(), 0, 0.33, 0.1), S(0.055, m, -0.13, 0.2, 0.05), S(0.055, m, 0.13, 0.2, 0.05), S(0.06, m, -0.08, 0.04, 0.08), S(0.06, m, 0.08, 0.04, 0.08));
  for (const x of [-0.045, 0.045]) g.add(S(0.014, M.black(), x, 0.385, 0.11));
  return g;
}
export function doll(m: Mat): THREE.Group {
  const g = grp();
  g.add(C('y', 0.15, 0.28, m, 0, 0.14, 0, 0.05), S(0.1, M.skin(), 0, 0.36), S(0.108, M.hair(), 0, 0.385, -0.02, 0.9));
  for (const x of [-0.035, 0.035]) g.add(S(0.012, M.black(), x, 0.36, 0.1));
  for (const x of [-0.1, 0.1]) { const a = C('y', 0.025, 0.18, M.skin(), x, 0.2); a.rotation.z = x * 6; g.add(a); }
  return g;
}

/** 막대나 줄의 직선 운동 → 도르래를 거쳐 짐이 위로. 2D loads.js 의 ropeLift 와 같은 길(px) */
/** half = 짐의 반폭(px). 당기는 줄일 때 올라가는 줄이 짐 옆을 비켜 가도록 위 도르래를 그만큼 크게 잡는다. tops = 위 도르래들의 x(px) */
export function ropeLift(g: THREE.Group, c: Ctx, o: { top: number; x: number; y0: number; travel: number; load: THREE.Group; half?: number }): { oy: number; pull: boolean; tops: number[]; set(s: State): number } {
  const pull = c.ropeIn || (c.inSig.dir < 0 && c.need.dir !== 1);
  const oy = pull ? 150 : 156;
  const r = 17;
  const px = 46;
  const P = new PxPath(20, oy);
  // 당길 때: 아래 도르래(a)에서 곧게 올라가는 줄이 짐의 왼쪽 끝보다 바깥에 오게 한다(짐이 올라오며 줄·도르래를 파고들지 않게)
  const a0 = pull ? Math.min(o.x - 3 * r, o.x - (o.half ?? 0) - 8 - r) : px;
  const R = pull ? (o.x - a0 - r) / 2 : r; // 위 도르래의 반지름
  const at = (x: number, y: number, rr = r): THREE.Group => { const s = sheave((rr - 1) * U, M.brass(), 0.12); s.position.copy(P.at(x, y)); g.add(s, C('z', 0.04, 0.36, M.steelD(), P.at(x, y).x, P.at(x, y).y, -0.1)); return s; };
  const p1 = at(a0, 150 - r);
  const p3 = at(o.x - R, o.top, R);
  const p2 = pull ? null : at(px, o.top);
  for (const [x, y] of [[a0, 150 - r], ...(pull ? [] : [[px, o.top]])] as [number, number][]) c.stand(P.at(x, y).x, P.at(x, y).y, -0.24, 'leg', 0.1);
  const rope = new Rope();
  g.add(rope.group);
  let bar: THREE.Group | null = null;
  if (!pull) { bar = grp(g); bar.add(C('x', 0.055, 0.5, M.steel(), 0.25, 0), B(0.12, 0.3, 0.14, M.red(), 0.5, 0.05)); }
  // 줄의 길(px). sin = 들어오는 막대가 움직인 거리, y = 짐이 매달린 높이
  const route = (sin: number, y: number): THREE.Vector3[] => {
    const path = new PxPath(20, oy);
    if (pull) path.to(20 + (c.ropeIn ? 0 : sin), 150).arc(a0, 150 - r, r, 90, 0).arc(o.x - R, o.top, R, 180, 360).to(o.x, y);
    else path.to(px + 14 + sin, 150).arc(px, 150 - r, r, 90, 180).arc(px, o.top, r, 180, 270).arc(o.x - r, o.top, r, 270, 360).to(o.x, y);
    return path.pts;
  };
  const cumOf = (pts: THREE.Vector3[]): number[] => { const q = [0]; for (let i = 1; i < pts.length; i++) q.push(q[i - 1]! + pts[i]!.distanceTo(pts[i - 1]!)); return q; };
  const L0 = cumOf(route(0, o.y0)).pop()!;
  // 도르래: [바퀴, 반지름(px), 줄 길에서 감긴 호의 가운데 점 번호, 줄이 길을 따라 앞으로 갈 때 도는 쪽(+ = 반시계)]
  const wheels: [THREE.Group, number, number, number][] = pull ? [[p1, r, 7, 1], [p3, R, 20, -1]] : [[p1, r, 7, -1], [p2!, r, 20, -1], [p3, R, 33, -1]];
  const th = wheels.map(() => 0);
  let pa = 0; let pk = 1;
  return {
    oy, pull, tops: pull ? [o.x - R] : [px, o.x - r],
    set(s) {
      const up = o.travel * s.p;
      const y = o.y0 - up;
      if (bar) bar.position.x = s.in * U;
      const pts = route(s.in, y);
      const cum = cumOf(pts);
      // 그림에서는 막대가 움직인 거리와 짐이 오른 거리가 달라 줄 길이가 변한다. 표식 간격을 그만큼 늘이고 줄여서
      // 줄의 두 끝(막대·앞 칸의 줄 / 짐)에서 표식이 모두 그 끝과 같은 빠르기로 가게 한다
      const a = (pull ? -s.in : s.in) * U; // 들어오는 쪽이 줄을 끌어간 거리
      const k = cum[cum.length - 1]! / (c.ropeIn ? Math.max(0.5, L0 - a) : L0);
      rope.set(pts, c.ropeIn ? -a * k : 0, k); // 줄 시작점이 막대에 묶여 같이 움직이면 표식은 시작점에 붙어 있고, 시작점이 고정(앞 칸의 줄)이면 끌려 들어간 만큼 시작점 쪽으로
      // 도르래는 그 자리를 지나는 표식과 같은 쪽·같은 빠르기로 돈다(지난 프레임부터 표식이 지나간 거리만큼 더한다)
      wheels.forEach(([w, rr, i, dir], j) => {
        const sk = cum[i]!;
        const d = c.ropeIn ? sk - (sk / k + a - pa) * pk : sk - a - ((sk / k) * pk - pa);
        th[j] = s.mode === 'run' ? th[j]! + (dir * d) / (rr * U) : 0;
        w.rotation.z = th[j]!;
      });
      pa = a; pk = k;
      const w = P.at(o.x, y); o.load.position.set(w.x, w.y, 0);
      return up;
    }
  };
}

/** 미는(당기는) 막대로 공구를 내리누르는 ㄱ자 지레.
 * 차례: 들어오는 막대 → 지레 상자(작은 움직임을 키운다) → 미는 막대(끝의 핀이 지레 팔의 긴 홈에 끼워져 있다) → ㄱ자 지레 → 공구 막대(핀이 다른 팔의 홈에).
 * 두 막대는 곧게만 움직이고 지레는 돌기만 하므로, 핀은 홈을 따라 미끄러지며 언제나 끼워진 채로 있다.
 * 밀 때(side +1)는 받침점이 막대 아래, 당길 때(side -1)는 받침점이 막대 위: 어느 쪽이든 공구 쪽 팔이 내려간다.
 * hit = 공구 밑면이 닿는 높이(원점 기준), headTop = 공구 머리의 높이(밑면에서 윗면까지). head 는 밑면을 y = 0 에 놓고 그린다 */
export function pressLever(g: THREE.Group, c: Ctx, hit: number, headTop: number, head: (tool: THREE.Group) => void): { x: number; guides: number[]; set(s: State): number } {
  const pullLin = c.ropeIn || (c.inSig.kind === 'lin' && c.inSig.dir < 0);
  const side = pullLin ? -1 : 1;
  const a1 = 0.33; // 지레가 기우는 각(±)
  const t1 = Math.tan(a1);
  const L2 = 0.78; // 받침점 → 공구 막대
  const S = 2 * L2 * t1; // 공구가 오르내리는 거리
  const clr = 0.3; // 공구 머리 윗면 → 연결 핀: 팔이 기울어도 머리에 닿지 않는 틈
    // 밀 때: 머리가 핀 바로 아래 매달리도록 받침점 높이를 맞춘다. 당길 때: 받침점은 위쪽 정해진 자리
  const A = side > 0 ? clamp(-(hit + headTop + clr + S / 2), 0.45, 0.8) : 0.62; // 받침점 → 미는 막대
  const PY = -side * A;
  const w = A * t1; // 미는 막대 핀이 좌우로 움직이는 거리(±)
  // 지레 상자: 들어오는 막대의 이음쇠가 오가는 자리(밀 때 +0.6 까지)를 비워 두고 놓는다
  const BX0 = pullLin ? 0.16 : 0.62; const BL = 2 * w + 0.08; const BX1 = BX0 + BL;
  const X = BX1 + 0.24 + w; // 받침점
  const RX = X + L2; // 공구 막대
  const AW = 0.075; const zL = 0.14; // 팔 너비의 절반, 지레 판의 z (막대·고리는 z 0 쪽, 판은 그 앞을 지나간다)
  // 지레: 홈 두 개가 뚫린 ㄱ자 판
  const lev = grp(g, X, PY);
  const e1 = A / Math.cos(a1) + 0.12; const e2 = L2 / Math.cos(a1) + 0.12;
  const sh = new THREE.Shape();
  ([[-AW, -side * AW], [e2, -side * AW], [e2, side * AW], [AW, side * AW], [AW, side * e1], [-AW, side * e1]] as [number, number][]).forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  sh.closePath();
  const slot = (x0: number, y0: number, x1: number, y1: number): void => { const h = new THREE.Path(); h.moveTo(x0, y0); h.lineTo(x1, y0); h.lineTo(x1, y1); h.lineTo(x0, y1); h.closePath(); sh.holes.push(h); };
  slot(L2 - 0.055, -0.046, e2 - 0.065, 0.046);
  slot(-0.046, side * (A - 0.055), 0.046, side * (e1 - 0.065));
  lev.add(plate(sh, 0.09, M.brass(), 0, 0, zL), C('z', 0.11, 0.2, M.red(), 0, 0, zL), C('z', 0.05, 0.72, M.steelD(), 0, 0, -0.1));
  c.stand(X, PY, -0.36); // 받침 기둥은 뒤쪽: 작업대 위의 판·띠와 겹치지 않는다
  // 고리(막대 끝의 네모 쇠) + 핀: 핀이 지레 홈을 지난다
  const clevis = (q: THREE.Group): void => { q.add(B(0.2, 0.16, 0.16, M.steelD()), C('z', 0.04, 0.27, M.steel(), 0, 0, 0.105), C('z', 0.06, 0.03, M.steel(), 0, 0, 0.215)); };
  // 공구 막대
  const yPin = (a: number): number => PY - L2 * Math.tan(a);
  const LEN = yPin(a1) - hit; // 연결 핀 → 공구 밑면
  const ram = grp(g, RX, 0, 0);
  clevis(ram);
  const guides: number[] = [];
  let rodTop = 0.1;
  if (side > 0) { const gy = yPin(-a1) + 0.3; guides.push(gy); rodTop = gy + 0.16 - yPin(a1); } // 안내 고리는 핀 위쪽: 막대가 핀 위로 길게 올라가 고리에 끼워진다
  else guides.push(hit + headTop + S + 0.16, Math.min(yPin(a1) - 0.32, 0.1)); // 안내 고리 둘은 머리와 핀 사이
  ram.add(C('y', 0.07, LEN - headTop + rodTop + 0.04, M.chrome(), 0, (rodTop - LEN + headTop - 0.04) / 2));
  const tool = grp(ram, 0, -LEN, 0);
  head(tool);
  // 지레 상자
  const bx = grp(g, (BX0 + BX1) / 2, 0, -0.13);
  bx.add(B(BL, 0.34, 0.5, M.iron()), B(BL - 0.1, 0.03, 0.4, M.steelD(), 0, 0.18, 0), C('z', 0.07, 0.02, M.yellow(), 0, 0, 0.255), T('x', 0.055, 0.1, 0.07, M.brass(), -BL / 2 - 0.02, 0, 0.13), T('x', 0.055, 0.1, 0.07, M.brass(), BL / 2 + 0.02, 0, 0.13));
  c.stand((BX0 + BX1) / 2, -0.15, -0.32, 'leg', 0.12);
  const i1 = strut(0.05, M.steel()); // 들어오는 막대: 이음쇠 → 상자 속
  const Lo = X - w - BX0 - 0.04; // 미는 막대: 상자 속 → 고리. 길이가 변하지 않는다
  const out = grp(g, X, 0, 0);
  out.add(C('x', 0.05, Lo, M.steel(), -Lo / 2, 0));
  clevis(out);
  g.add(i1.o);
  const o0 = V(); const o1 = V((BX0 + BX1) / 2, 0, 0);
  return {
    x: RX, guides,
    set(s) {
      const lin = c.inSig.kind === 'lin';
      let d = lin ? clamp(s.p, 0, 1) : s.mode !== 'run' ? 0 : (swing(s) + 1) / 2;
      if (s.show === 'weak') d *= lin ? 1 : 0.4;
      const a = -a1 + 2 * a1 * d; // d = 1 일 때 공구가 바닥에 닿는다
      lev.rotation.z = -a;
      out.position.x = X + side * A * Math.tan(a);
      i1.set(o0.set(Math.min(s.in * U, BX0 - 0.02), 0, 0), o1);
      ram.position.y = yPin(a);
      return d;
    }
  };
}
/** 한 번 누를 때마다 1씩 센다 */
export function counter(): (t: number, d: number, ok: boolean) => { n: number; at: number } {
  const r = { n: 0, at: -9 };
  let armed = true;
  let last = -1;
  return (t, d, ok) => {
    if (t === 0 || t < last) { r.n = 0; r.at = -9; armed = true; }
    last = t;
    if (ok && armed && d > 0.88) { armed = false; r.n++; r.at = t; }
    if (d < 0.35) armed = true;
    return r;
  };
}
/** 부딪힐 때 잠깐 보이는 빨간 선 */
export function burst(r = 0.55): { o: THREE.Group; set(on: boolean): void } {
  const o = grp();
  for (let i = 0; i < 8; i++) { const h = grp(o); h.rotation.y = (i * TAU) / 8; const b = B(0.2, 0.035, 0.035, M.red(), r, 0.08); b.rotation.z = 0.35; b.castShadow = false; h.add(b); }
  return { o, set: (on) => { o.visible = on; } };
}
/** 떨어지거나 튀는 알갱이: 중심(x,y,z)에서 넓이 w, 높이 up, 떨어지는 깊이 dn */
export const scatter = (n: number, color: number, rate: number, x: number, y: number, z: number, w: number, up: number, dn: number, size = 0.035, op = 1): ReturnType<typeof spray> =>
  spray(n, color, rate, (u, k, p) => { const a = k * TAU * 5; p.set(x + Math.cos(a) * w * (0.3 + u), y + up * u * 2 * (1 - u * 0.5) - dn * u * u, z + Math.sin(a) * w * (0.3 + u)); return size; }, op);
/** 둥근 나무·쇠 기둥 다리 네 개 */
export function legs(c: Ctx, x: number, r: number, y: number, z = 0, w = 0.12): void { for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) c.stand(x + a * r, y, z + b * r, 'leg', w); }
export const ring = (r: number, t: number, m: Mat): THREE.Mesh => mesh(new THREE.TorusGeometry(r, t, 10, 48), m);
export { mod, T };
/** 되돌아오는 실패(leak): 0 → .55 → 0 을 되풀이한다 */
export const back = (t: number): number => { const u = mod(t, 2.2) / 2.2; return 0.55 * (u < 0.5 ? ease(u * 2) : 1 - ease(u * 2 - 1)); };
export const falling = (t: number): boolean => mod(t, 2.2) >= 1.1;
/** 크게 외치는 말(가득!·출발~!). 평소에는 숨어 있다 */
export function shout(ko: string, w: number, x: number, y: number, z = 0, fg = '#1f8a4c'): THREE.Mesh { const q = sign(tr(ko), w, 0.36, '#fffdf7', fg); q.position.set(x, y, z); q.visible = false; return q; }
/** 비스듬히 아래에 있는 축으로 1:1 로 넘기는 벨트 */
export function beltTo(g: THREE.Group, x: number, y: number, z: number, r = 0.18): (a: number) => void {
  const h = grp(g); h.rotation.z = Math.atan2(y, x);
  return transfer(h, Math.hypot(x, y), z, r);
}
