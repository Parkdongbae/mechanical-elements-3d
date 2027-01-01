// 여러 묶음이 함께 쓰는 벨트·풀리
import * as THREE from 'three';
import { mesh } from '../../models/parts/geom';
import { Belt, openBeltPath } from '../../mm507/kit/belt';
import { bevelGear } from '../../mm507/kit/gear';
import { B, C, grp, M, type Mat, plate, T, U } from './kit';
import { PAINT, flatPulley } from './util';

export const BT = 0.026; // 벨트 두께
export function openBelt(D: number, r1: number, r2: number, z: number, width: number, marks = 10): Belt {
  const path = openBeltPath([0, 0], r1 + BT / 2, [D, 0], r2 + BT / 2, 22).map((p) => new THREE.Vector3(p[0], p[1], z));
  return new Belt(path, { style: 'flat', width, thickness: BT, marks, widthDirs: path.map(() => new THREE.Vector3(0, 0, 1)) });
}
/** 1:1 로 옆 축에 넘겨 주는 청록 벨트(축이 같은 자리에서 끝나는 부품이 다음 칸으로 나가는 길). 반환: 각(시계 +)을 주는 함수 */
export function transfer(g: THREE.Group, D: number, z: number, r = 0.22): (a: number) => void {
  const a = flatPulley(r, 0.16, PAINT.teal, z);
  const b = flatPulley(r, 0.16, PAINT.teal, z);
  b.position.x = D;
  const belt = openBelt(D, r, r, z, 0.11, 8);
  g.add(a, b, belt.group);
  return (x) => { a.rotation.z = b.rotation.z = -x; belt.setOffset(-x * (r + BT / 2)); };
}

/** 미끄럼 안내: 위·아래 레일 사이로 블록이 x 방향으로 오간다 */
export function guide(g: THREE.Group, c: { stand(x: number, y: number, z: number, k?: 'post' | 'leg', w?: number): void }, x0: number, x1: number, y = 0, h = 0.34, z = 0): void {
  const m = M.iron();
  const cx = (x0 + x1) / 2;
  g.add(B(x1 - x0, 0.06, 0.24, m, cx, y + h / 2, z), B(x1 - x0, 0.06, 0.24, m, cx, y - h / 2, z), B(x1 - x0, h, 0.04, m, cx, y, z - 0.15));
  for (const x of [x0 + 0.1, x1 - 0.1]) c.stand(x, y - h / 2, z - 0.04, 'leg', 0.1);
}
/** 막대를 잡아 주는 베어링 블록 */
export function bushing(g: THREE.Group, c: { stand(x: number, y: number, z: number, k?: 'post' | 'leg', w?: number): void }, x: number, y = 0, z = 0, r = 0.07): void {
  g.add(T('x', r, r + 0.11, 0.2, M.iron(), x, y, z));
  c.stand(x, y - r - 0.08, z, 'leg', 0.12);
}
/** 균형추가 달린 크랭크 원판. 핀은 +x 쪽 반지름 R 에 */
export function crankDisc(r: number, R: number, body: Mat, pinTo: number): THREE.Group {
  const q = grp();
  const w = new THREE.Shape();
  w.absarc(0, 0, r * 0.9, Math.PI * 0.62, Math.PI * 1.38, false);
  w.absarc(0, 0, r * 0.42, Math.PI * 1.38, Math.PI * 0.62, true);
  q.add(C('z', r, 0.1, body), plate(w, 0.06, M.redD(), 0, 0, 0.07), C('z', 0.11, 0.2, M.steelD()), C('z', 0.055, pinTo + 0.05, M.steel(), R, 0, (pinTo + 0.05) / 2), B(r * 0.5, 0.05, 0.02, M.yellow(), r * 0.45, 0, 0.056));
  return q;
}

/** 2D 그림의 px 좌표(y 아래)로 줄 길을 그리는 도구. flip 이면 좌우를 뒤집는다(폭 200) */
export class PxPath {
  readonly pts: THREE.Vector3[] = [];
  constructor(private readonly ox: number, private readonly oy: number, private readonly flip = false) {}
  at(x: number, y: number, z = 0): THREE.Vector3 { return new THREE.Vector3(((this.flip ? 200 - x : x) - this.ox) * U, (this.oy - y) * U, z); }
  to(x: number, y: number, z = 0): this { this.pts.push(this.at(x, y, z)); return this; }
  /** 가운데(x,y), 반지름 r, 각 a0→a1(도, 화면에서 시계 방향 +) */
  arc(x: number, y: number, r: number, a0: number, a1: number, z = 0): this {
    for (let i = 0; i <= 12; i++) { const a = ((a0 + ((a1 - a0) * i) / 12) * Math.PI) / 180; this.to(x + r * Math.cos(a), y + r * Math.sin(a), z); }
    return this;
  }
}

/** 세운 축으로 들어온 회전을 눕힌 축으로 꺾는 작은 베벨기어 한 쌍. 나가는 축은 (0, r, r) 에서 앞으로 */
export function turnV(g: THREE.Group, r = 0.24): { y: number; z: number; set(a: number): void } {
  const N = 12;
  const mk = (m: Mat): THREE.Group => { const q = bevelGear(N, (2 * r) / N, { width: 0.11, bore: 0.05 }); q.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = m; }); q.add(C('z', 0.08, 0.14, M.steelD(), 0, 0, -0.08)); return q; };
  const a = mk(M.red());
  const b = mk(M.brass());
  const low = grp(g);
  low.rotation.x = -Math.PI / 2;
  low.add(a);
  const f = grp(g, 0, r, r);
  f.rotation.y = Math.PI;
  f.add(b);
  g.add(C('z', 0.05, 0.5, M.steel(), 0, r, r + 0.25));
  return { y: r, z: r, set: (x) => { a.rotation.z = -x; b.rotation.z = x + Math.PI / N; } };
}
/** 물통(위가 열린 나무 통). x0..x1, 바닥 y0, 물높이 yw, 깊이 d */
export function tub(x0: number, x1: number, y0: number, h: number, d: number, yw: number, m: Mat = M.wood()): THREE.Group {
  const g = grp();
  const cx = (x0 + x1) / 2;
  const w = x1 - x0;
  const t = 0.06;
  g.add(B(w, t, d, m, cx, y0 + t / 2), B(t, h, d, m, x0 + t / 2, y0 + h / 2), B(t, h, d, m, x1 - t / 2, y0 + h / 2), B(w, h, t, m, cx, y0 + h / 2, -d / 2 + t / 2));
  const gl = B(w - 2 * t, h, 0.03, M.glass(), cx, y0 + h / 2, d / 2);
  const wt = B(w - 2 * t, yw - t, d - 2 * t, M.water(), cx, y0 + t + (yw - t) / 2);
  gl.castShadow = wt.castShadow = false;
  g.add(wt, gl, B(w + 0.04, 0.07, 0.05, m, cx, y0 + 0.03, d / 2 + 0.01));
  return g;
}
/** 네모 모서리가 뾰족하지 않은 유리 통(축 x) */
export function glassTube(r: number, x0: number, x1: number, y = 0, z = 0): THREE.Group {
  const g = grp();
  const s = mesh(new THREE.CylinderGeometry(r + 0.01, r + 0.01, x1 - x0, 40, 1, true).rotateZ(Math.PI / 2), M.glass());
  s.position.set((x0 + x1) / 2, y, z);
  s.castShadow = false;
  g.add(s);
  for (const x of [x0, x1]) g.add(T('x', r * 0.3, r + 0.08, 0.08, M.steelD(), x, y, z));
  return g;
}
/** 들어오는 값이 커지는 중(+1)인지 작아지는 중(-1)인지를 부드럽게 따라간다(밸브 그림용) */
export function trend(): (x: number, dt: number) => number {
  let last: number | null = null;
  let v = 0;
  return (x, dt) => { const d = last === null ? 0 : x - last; last = x; if (dt) v += ((Math.abs(d) < 0.02 ? 0 : d > 0 ? 1 : -1) - v) * Math.min(1, dt * 14); return v; };
}
/** 세로로 오르내리는 막대(axis v)를 좌우 움직임으로 바꾸는 꺾인 지레. side 1: 올라가면 오른쪽. 반환값은 다음 막대의 x(units)와 높이 y */
export function elbow(g: THREE.Group, c: { stand(x: number, y: number, z: number, k?: 'post' | 'leg', w?: number): void }, side: 1 | -1): { y: number; at(px: number): number } {
  const L = 34 * U;
  const S = L * 0.65;
  const r = grp(g, L, 0, 0);
  const s = new THREE.Shape();
  const w = 0.07;
  const k = -side; // 세로 팔이 향하는 쪽(2D 그림은 y 아래)
  s.moveTo(-L - w, w); s.lineTo(w, w);
  if (k < 0) { s.lineTo(w, -S - w); s.lineTo(-w, -S - w); s.lineTo(-w, -w); s.lineTo(-L - w, -w); } else { s.lineTo(w, S + w); s.lineTo(-w, S + w); s.lineTo(-w, w); s.lineTo(-L - w, w); }
  s.closePath();
  const shape = k < 0 ? s : (() => { const q = new THREE.Shape(); q.moveTo(-L - w, -w); q.lineTo(w, -w); q.lineTo(w, S + w); q.lineTo(-w, S + w); q.lineTo(-w, w); q.lineTo(-L - w, w); q.closePath(); return q; })();
  r.add(plate(shape, 0.09, M.red(), 0, 0, 0.1), C('z', 0.05, 0.4, M.steelD()), C('z', 0.04, 0.2, M.steelD(), -L, 0, 0.1), C('z', 0.04, 0.2, M.steelD(), 0, k * S, 0.1));
  c.stand(L, 0, -0.2);
  return { y: k * S, at: (px) => { const a = Math.asin(Math.max(-0.95, Math.min(0.95, (px * U) / L))); r.rotation.z = -a; return L + side * S * Math.sin(a); } };
}
/** 들어온 회전을 (D, y) 에 있는 가로축으로 1:1 벨트로 넘긴다. 세운 축이면 먼저 베벨기어로 눕힌다 */
export function topDrive(g: THREE.Group, v: boolean, D: number, y: number, z = 0.52): (a: number) => void {
  let t: ReturnType<typeof turnV> | null = null;
  if (v) {
    const r = 0.24;
    const q = grp(g, 0, y - r, 0);
    g.add(C('y', 0.055, y - r, M.steel(), 0, (y - r) / 2));
    t = turnV(q, r);
  } else g.add(C('z', 0.055, z, M.steel(), 0, 0, z / 2));
  const b = grp(g, 0, y, 0);
  const set = transfer(b, D, z, 0.2);
  return (a) => { t?.set(a); set(a); };
}
