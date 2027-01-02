// 부하 모형이 함께 쓰는 것 (공통 도구 — 모형이 아니므로 기본 내보내기가 없다)
import * as THREE from 'three';
import { mesh } from '../../models/parts/geom';
import { B, C, clamp, ease, grp, M, type Mat, mod, pin, Rope, S, sheave, sign, spray, strut, T, TAU, tr, U, V } from './kit';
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
export function ropeLift(g: THREE.Group, c: Ctx, o: { top: number; x: number; y0: number; travel: number; load: THREE.Group }): { oy: number; pull: boolean; set(s: State): number } {
  const pull = c.ropeIn || (c.inSig.dir < 0 && c.need.dir !== 1);
  const oy = pull ? 150 : 156;
  const r = 17;
  const px = 46;
  const P = new PxPath(20, oy);
  const at = (x: number, y: number): THREE.Group => { const s = sheave((r - 1) * U, M.brass(), 0.12); s.position.copy(P.at(x, y)); g.add(s, C('z', 0.04, 0.36, M.steelD(), P.at(x, y).x, P.at(x, y).y, -0.1)); return s; };
  const p1 = at(pull ? o.x - 3 * r : px, 150 - r);
  const p3 = at(o.x - r, o.top);
  const p2 = pull ? null : at(px, o.top);
  for (const [x, y] of [[pull ? o.x - 3 * r : px, 150 - r], ...(pull ? [] : [[px, o.top]])] as [number, number][]) c.stand(P.at(x, y).x, P.at(x, y).y, -0.24, 'leg', 0.1);
  const rope = new Rope();
  g.add(rope.group);
  let bar: THREE.Group | null = null;
  if (!pull) { bar = grp(g); bar.add(C('x', 0.055, 0.5, M.steel(), 0.25, 0), B(0.12, 0.3, 0.14, M.red(), 0.5, 0.05)); }
  return {
    oy, pull,
    set(s) {
      const up = o.travel * s.p;
      const y = o.y0 - up;
      const path = new PxPath(20, oy);
      if (pull) {
        const x = 20 + (c.ropeIn ? 0 : s.in);
        const a = o.x - 3 * r;
        path.to(x, 150).arc(a, 150 - r, r, 90, 0).arc(o.x - r, o.top, r, 180, 360).to(o.x, y);
      } else {
        bar!.position.x = s.in * U;
        path.to(px + 14 + s.in, 150).arc(px, 150 - r, r, 90, 180).arc(px, o.top, r, 180, 270).arc(o.x - r, o.top, r, 270, 360).to(o.x, y);
      }
      rope.set(path.pts, up * U);
      const q = up / r;
      p1.rotation.z = pull ? q : -q; p3.rotation.z = -q; if (p2) p2.rotation.z = -q;
      const w = P.at(o.x, y); o.load.position.set(w.x, w.y, 0);
      return up;
    }
  };
}

/** 미는(당기는) 막대로 공구를 내리누르는 지레. 입력이 아무리 작아도 지레 상자가 키워서 공구는 끝까지 내려간다.
 * hit = 공구 끝이 닿는 높이(원점 기준), tool = 공구 밑면에서 연결 핀까지의 길이는 여기서 맞춘다 */
export function pressLever(g: THREE.Group, c: Ctx, hit: number, head: (ram: THREE.Group, len: number) => void): { x: number; set(s: State): number } {
  const side = c.ropeIn || (c.inSig.kind === 'lin' && c.inSig.dir < 0) ? -1 : 1;
  const A = 0.72; const L2 = 0.74; const X = 0.52;
  const PY = -side * A;
  const a1 = 0.46; // 지레가 기우는 각(±)
  const lev = grp(g, X, PY);
  lev.add(B(0.13, A + 0.14, 0.09, M.brass(), 0, (side * (A + 0.02)) / 2, 0.14), B(0.98, 0.13, 0.09, M.brass(), 0.43, 0, 0.14), B(0.24, 0.05, 0.012, M.black(), L2 + 0.03, 0, 0.186), C('z', 0.11, 0.2, M.red(), 0, 0, 0.14), C('z', 0.05, 0.5, M.steelD(), 0, 0, 0));
  c.stand(X, PY, -0.2);
  const ram = grp(g, X + L2, 0, 0);
  // 막대는 곧게만 오르내리므로, 막대의 핀은 팔의 긴 홈을 따라 미끄러진다: 팔의 선이 막대 자리(x = X + L2)를 지나는 높이
  const yPin = (a: number): number => PY - L2 * Math.tan(a);
  const len = yPin(a1) - hit; // 연결 핀 → 공구 밑면
  ram.add(C('y', 0.07, len + 0.1, M.chrome(), 0, -len / 2 + 0.1), B(0.2, 0.16, 0.16, M.steelD(), 0, 0), C('z', 0.04, 0.26, M.steel(), 0, 0, 0.1));
  const tool = grp(ram, 0, -len, 0);
  head(tool, len); // len: 공구 밑면에서 연결 핀까지의 높이(공구 머리가 핀·팔과 겹치지 않게 쓰라고 넘긴다)
  // 지레 상자: 작은 움직임을 크게 바꾼다
  // 상자는 얇게 뒤쪽에 둔다: 지레 팔(z 0.095~0.185)이 흔들릴 때 상자 앞을 지나가며 파고들지 않게
  const bx = grp(g, 0.2, 0, -0.03);
  bx.add(B(0.3, 0.34, 0.16, M.iron()), C('z', 0.07, 0.02, M.yellow(), 0, 0, 0.09));
  c.stand(0.2, -0.15, 0, 'leg', 0.12);
  const i1 = C('x', 0.05, 0.5, M.steel(), 0, 0);
  const i2 = strut(0.045, M.steel());
  const pn = pin(0, 0, 0.14, 0.045, 0.16);
  g.add(i1, i2.o, pn);
  return {
    x: X + L2,
    set(s) {
      const lin = c.inSig.kind === 'lin';
      let d = lin ? clamp(s.p, 0, 1) : s.mode !== 'run' ? 0 : (swing(s) + 1) / 2;
      if (s.show === 'weak') d *= lin ? 1 : 0.4;
      const a = -a1 + 2 * a1 * d; // d = 1 일 때 공구가 바닥에 닿는다
      lev.rotation.z = -a;
      const ex = X + side * A * Math.sin(a); const ey = PY + side * A * Math.cos(a);
      pn.position.set(ex, ey, 0.14);
      i1.position.x = s.in * U - 0.05 + 0.0; i1.scale.x = 0.6;
      i2.set(V(0.24, 0, 0.1), V(ex, ey, 0.1)); i2.o.visible = Math.abs(ex - 0.24) > 0.05;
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
