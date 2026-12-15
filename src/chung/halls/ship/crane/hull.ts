// 유조선 선체(단순화한 선형): 단면 곡선(평평한 바닥 · 둥근 빌지 · 곧은 옆판)을 배 길이 방향으로 이어 만든다.
// 뒤(선미)는 바닥이 올라가고(프로펠러 자리) 앞(선수)은 줄어들며 둥근 코(구상 선수)가 튀어나온다.
// 블록은 길이 구간 [u0, u1] 을 잘라 만든다. 잘린 끝면은 이중 선체(바깥 판 + 안쪽 판) 고리 모양 단면.
// 좌표(배 자리): u = 길이(0 = 선미 끝 → 앞), v = 높이(0 = 바닥), w = 옆(+ = 오른쪽). 메시는 x = u, y = v, z = w.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const SHIP = { L: 180, B: 32, D: 18, R: 3.4 };
const BULB_TIP = 186;
const INNER_SIDE = 2.0;
const INNER_BOTTOM = 2.4;

const COL = {
  bottom: new THREE.Color(0x8b3a26),
  side: new THREE.Color(0x4a5866),
  deck: new THREE.Color(0x6a7660),
  inner: new THREE.Color(0xb3aca1),
  bulk: new THREE.Color(0x968f85),
  steel: new THREE.Color(0x7d848b),
  white: new THREE.Color(0xe9ebe6),
  glassC: new THREE.Color(0x1d2a36),
  funnel: new THREE.Color(0x2c3238),
  band: new THREE.Color(0xc8452e),
  bottomP: new THREE.Color(0x8b3a26).offsetHSL(0, 0, 0.004),
  sideP: new THREE.Color(0x4a5866).offsetHSL(0, 0, 0.004)
};
const WATERLINE = 7.2;

const clamp = THREE.MathUtils.clamp;

/** 뒤쪽 바닥이 올라간 높이 */
export function bottomV(u: number): number {
  if (u >= 25) return 0;
  if (u <= 9) return 8.4 + (9 - u) * 0.05;
  const k = (25 - u) / 16;
  return 8.4 * (k * k * (3 - 2 * k));
}

/** 가운데 몸통 단면의 반폭(둥근 빌지) */
function midW(v: number): number {
  const { B, R } = SHIP;
  if (v >= R) return B / 2;
  const d = R - v;
  return B / 2 - R + Math.sqrt(Math.max(0, R * R - d * d));
}

/** 반폭 W(u, v) */
export function halfW(u: number, v: number): number {
  const { L, D } = SHIP;
  let w = midW(v);
  if (u < 40) {
    const vb = bottomV(u);
    const s = clamp((v - vb) / Math.max(0.1, D - vb), 0, 1);
    const k = clamp((40 - u) / 40, 0, 1);
    w *= 1 - 0.93 * Math.pow(k, 1.35) * Math.pow(1 - s, 0.85);
    w *= 1 - 0.3 * k * k;
    if (u < 0) w = 0;
  }
  if (u > 136) {
    const s = clamp(v / D, 0, 1);
    const stem = L - 7 * Math.pow(1 - s, 1.3);
    const kk = clamp((u - 136) / (stem - 136), 0, 1);
    w *= kk >= 1 ? 0 : 1 - Math.pow(kk, 1.9 + 1.6 * s);
    // 둥근 코(구상 선수)
    const uc = 177;
    const vc = 4.4;
    const q = 1 - ((u - uc) / 9) ** 2 - ((v - vc) / 3.7) ** 2;
    if (q > 0) w = Math.max(w, 3.1 * Math.sqrt(q));
  }
  return Math.max(0, w);
}

/** 한 단면의 반쪽 점(바닥 가운데 → 바닥 → 빌지 → 옆판 → 갑판 끝) */
export function sectionHalf(u: number): [number, number][] {
  const { D } = SHIP;
  const vb = u > 170 ? 0 : bottomV(u);
  const pts: [number, number][] = [[0, vb]];
  const vs: number[] = [];
  const n = 18;
  for (let i = 0; i < n; i++) {
    // 아래쪽(빌지)에 점을 촘촘히
    const k = i / (n - 1);
    vs.push(vb + (D - vb) * (k < 0.5 ? 0.5 * Math.pow(k * 2, 1.8) : k));
  }
  for (const v of vs) pts.push([halfW(u, v), v]);
  return pts;
}

/** 안쪽 판(이중 선체 안쪽) 반쪽 점 — 아래 가운데 → 옆 → 위(갑판 아래) */
function innerHalf(u: number): [number, number][] {
  const { D } = SHIP;
  const vb = bottomV(u) + INNER_BOTTOM;
  const top = D - 0.9;
  const pts: [number, number][] = [[0, vb]];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const v = vb + ((top - vb) * i) / (n - 1);
    pts.push([Math.max(0.6, halfW(u, Math.max(v, SHIP.R + 0.5)) - INNER_SIDE), v]);
  }
  pts.push([0, top]);
  return pts;
}

/** 삼각형을 모으는 도구(정점 색, 바깥 방향 검사로 뒤집기) */
export class Tris {
  pos: number[] = [];
  col: number[] = [];
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: THREE.Color, out: THREE.Vector3 | null): void {
    const e1 = new THREE.Vector3().subVectors(b, a);
    const e2 = new THREE.Vector3().subVectors(c, a);
    const n = e1.cross(e2);
    if (n.lengthSq() < 1e-10) return;
    if (out && n.dot(out) < 0) [b, c] = [c, b];
    for (const p of [a, b, c]) {
      this.pos.push(p.x, p.y, p.z);
      this.col.push(color.r, color.g, color.b);
    }
  }
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, color: THREE.Color, out: THREE.Vector3 | null): void {
    // a-b 가 한 줄, d-c 가 다음 줄(a→b→c→d 둘레)
    this.tri(a, b, c, color, out);
    this.tri(a, c, d, color, out);
  }
  /** 평면 다각형(구멍 가능)을 THREE.Shape 로 채운다. toWorld 로 (sx, sy) → 3D */
  shape(outer: [number, number][], holes: [number, number][][], toWorld: (x: number, y: number) => THREE.Vector3, color: THREE.Color, out: THREE.Vector3): void {
    const s = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    const g = new THREE.ShapeGeometry(s, 1);
    const p = g.getAttribute('position');
    const idx = g.getIndex();
    const get = (i: number): THREE.Vector3 => toWorld(p.getX(i), p.getY(i));
    if (idx) for (let i = 0; i < idx.count; i += 3) this.tri(get(idx.getX(i)), get(idx.getX(i + 1)), get(idx.getX(i + 2)), color, out);
    else for (let i = 0; i < p.count; i += 3) this.tri(get(i), get(i + 1), get(i + 2), color, out);
    g.dispose();
  }
  box(c: THREE.Vector3, size: THREE.Vector3, color: THREE.Color): void {
    const hx = size.x / 2;
    const hy = size.y / 2;
    const hz = size.z / 2;
    const P = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(c.x + x * hx, c.y + y * hy, c.z + z * hz);
    const faces: [THREE.Vector3, THREE.Vector3[]][] = [
      [new THREE.Vector3(1, 0, 0), [P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1)]],
      [new THREE.Vector3(-1, 0, 0), [P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1)]],
      [new THREE.Vector3(0, 1, 0), [P(-1, 1, -1), P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1)]],
      [new THREE.Vector3(0, -1, 0), [P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)]],
      [new THREE.Vector3(0, 0, 1), [P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)]],
      [new THREE.Vector3(0, 0, -1), [P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), P(1, -1, -1)]]
    ];
    for (const [n, [a, b, cc, d]] of faces) this.quad(a!, b!, cc!, d!, color, n);
  }
  /** 축이 y 인 원기둥(옆면 + 위 뚜껑), 타원 단면 rx·rz */
  cyl(c: THREE.Vector3, rx: number, rz: number, h: number, color: THREE.Color, seg = 16, top = true): void {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2;
      const a1 = ((i + 1) / seg) * Math.PI * 2;
      const p0 = new THREE.Vector3(c.x + Math.cos(a0) * rx, c.y, c.z + Math.sin(a0) * rz);
      const p1 = new THREE.Vector3(c.x + Math.cos(a1) * rx, c.y, c.z + Math.sin(a1) * rz);
      const q0 = p0.clone().setY(c.y + h);
      const q1 = p1.clone().setY(c.y + h);
      const out = new THREE.Vector3(Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2));
      this.quad(p0, p1, q1, q0, color, out);
      if (top) this.tri(q0, q1, new THREE.Vector3(c.x, c.y + h, c.z), color, new THREE.Vector3(0, 1, 0));
    }
  }
  geometry(smooth: boolean): THREE.BufferGeometry {
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (smooth) {
      g = mergeVertices(g, 1e-3);
    }
    g.computeVertexNormals();
    return g;
  }
}

export interface HullPieceOpts {
  /** 잘린 앞뒤 끝에 단면(이중 선체 고리)을 붙인다 */
  capStart?: boolean;
  capEnd?: boolean;
  /** 들어 올림 고리(4곳) */
  lugs?: boolean;
  /** 선미 부속(프로펠러·키·스케그) */
  stern?: boolean;
}

export interface HullPiece {
  geo: THREE.BufferGeometry;
  /** 배 자리 기준 상자(무게중심 = 가운데로 옮기기 전) */
  box: THREE.Box3;
  /** 들어 올림 고리 자리(배 자리) */
  lugs: THREE.Vector3[];
  /** 프로펠러(따로 — 돌리려고) */
  prop?: THREE.BufferGeometry;
  propAt?: THREE.Vector3;
}

function uSamples(u0: number, u1: number): number[] {
  const out: number[] = [];
  let u = u0;
  while (u < u1 - 1e-6) {
    out.push(u);
    const end = u < 44 || u > 132;
    u += end ? 1.5 : 4;
  }
  out.push(u1);
  return out;
}

/** 선체 조각 [u0, u1] */
export function hullPiece(u0: number, u1: number, o: HullPieceOpts = {}): HullPiece {
  const t = new Tris();
  const { D } = SHIP;
  const us = uSamples(u0, u1);
  const secs = us.map((u) => sectionHalf(u));
  const V = (u: number, w: number, v: number): THREE.Vector3 => new THREE.Vector3(u, v, w);
  // 바깥 판(오른쪽·왼쪽)
  for (let i = 0; i < us.length - 1; i++) {
    const ua = us[i]!;
    const ub = us[i + 1]!;
    const A = secs[i]!;
    const Bp = secs[i + 1]!;
    for (let j = 0; j < A.length - 1; j++) {
      const vMid = (A[j]![1] + A[j + 1]![1]) / 2;
      for (const side of [1, -1]) {
        // 왼쪽 판은 색을 아주 조금 달리해 오른쪽과 점이 합쳐지지 않게(가운데 선에서 법선이 서로 지워지지 않게)
        const color = vMid < WATERLINE ? (side > 0 ? COL.bottom : COL.bottomP) : side > 0 ? COL.side : COL.sideP;
        const a = V(ua, side * A[j]![0], A[j]![1]);
        const b = V(ub, side * Bp[j]![0], Bp[j]![1]);
        const c = V(ub, side * Bp[j + 1]![0], Bp[j + 1]![1]);
        const d = V(ua, side * A[j + 1]![0], A[j + 1]![1]);
        // 감는 방향을 직접 정한다(오른쪽: a→b→c 가 바깥을 본다, 왼쪽은 거울이라 반대)
        if (side > 0) {
          t.tri(a, b, c, color, null);
          t.tri(a, c, d, color, null);
        } else {
          t.tri(a, c, b, color, null);
          t.tri(a, d, c, color, null);
        }
      }
    }
  }
  // 갑판
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < us.length - 1; i++) {
    const wa = secs[i]![secs[i]!.length - 1]![0];
    const wb = secs[i + 1]![secs[i + 1]!.length - 1]![0];
    t.quad(V(us[i]!, -wa, D), V(us[i]!, wa, D), V(us[i + 1]!, wb, D), V(us[i + 1]!, -wb, D), COL.deck, up);
  }
  // 선미 끝면(고물 판)
  const full = (h: [number, number][]): [number, number][] => [...h.map(([w, v]) => [w, v] as [number, number]), ...h.slice(1).reverse().map(([w, v]) => [-w, v] as [number, number])];
  if (u0 <= 0.01) {
    const sec = full(secs[0]!);
    t.shape(sec.map(([w, v]) => [w, v]), [], (x, y) => V(u0, x, y), COL.side, new THREE.Vector3(-1, 0, 0));
  }
  // 잘린 끝: 이중 선체 고리 + 3.5 m 안쪽 칸막이
  const cap = (u: number, dir: number): void => {
    const outer = full(sectionHalf(u));
    const ih = innerHalf(u);
    const inner: [number, number][] = [...ih, ...ih.slice(1, -1).reverse().map(([w, v]) => [-w, v] as [number, number])];
    const uc = u - dir * 0.04;
    t.shape(outer, [inner], (x, y) => V(uc, x, y), COL.inner, new THREE.Vector3(dir, 0, 0));
    // 안쪽 판 벽(고리 안쪽 → 칸막이까지)
    const depth = 3.5;
    const ud = uc - dir * depth;
    const cv = (ih[0]![1] + ih[ih.length - 1]![1]) / 2;
    for (let k = 0; k < inner.length; k++) {
      const p = inner[k]!;
      const q = inner[(k + 1) % inner.length]!;
      const a = V(uc, p[0], p[1]);
      const b = V(uc, q[0], q[1]);
      const c = V(ud, q[0], q[1]);
      const d = V(ud, p[0], p[1]);
      const mw = (p[0] + q[0]) / 2;
      const mv = (p[1] + q[1]) / 2;
      t.quad(a, b, c, d, COL.inner, new THREE.Vector3(0, cv - mv, -mw));
    }
    t.shape(inner, [], (x, y) => V(ud, x, y), COL.bulk, new THREE.Vector3(dir, 0, 0));
    // 칸막이의 보강재(세로 줄 몇 개)
    for (const w of [-8, -4, 0, 4, 8]) t.box(new THREE.Vector3(ud + dir * 0.22, (ih[0]![1] + ih[ih.length - 1]![1]) / 2, w), new THREE.Vector3(0.4, ih[ih.length - 1]![1] - ih[0]![1] - 0.4, 0.3), COL.steel);
  };
  if (o.capStart) cap(u0, -1);
  if (o.capEnd) cap(u1, 1);
  // 들어 올림 고리
  const lugs: THREE.Vector3[] = [];
  if (o.lugs) {
    for (const u of [u0 + 3.5, u1 - 3.5]) {
      const wd = halfW(u, D);
      for (const s of [1, -1]) {
        const p = new THREE.Vector3(u, D + 0.5, s * Math.min(wd - 2.5, 11));
        t.box(new THREE.Vector3(p.x, D + 0.35, p.z), new THREE.Vector3(1.2, 0.9, 0.3), COL.steel);
        lugs.push(new THREE.Vector3(p.x, D + 0.75, p.z));
      }
    }
  }
  let prop: THREE.BufferGeometry | undefined;
  let propAt: THREE.Vector3 | undefined;
  if (o.stern) {
    // 스케그(가운데 지느러미) — 바닥이 올라간 곳 아래를 채운다
    for (let u = 9; u < 25; u += 1.5) {
      const vb = bottomV(u + 0.75);
      t.box(new THREE.Vector3(u + 0.75, vb / 2 + 0.3, 0), new THREE.Vector3(1.5, vb + 0.6, 1.6), COL.bottom);
    }
    // 키(러더)
    t.box(new THREE.Vector3(1.8, 4.3, 0), new THREE.Vector3(3.2, 7.4, 0.8), COL.bottom);
    t.box(new THREE.Vector3(1.8, 8.4, 0), new THREE.Vector3(0.6, 1.2, 0.6), COL.steel);
    // 프로펠러(따로)
    const pt = new Tris();
    const hubC = new THREE.Vector3(0, 0, 0);
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * Math.PI * 2;
      const dir = new THREE.Vector3(0, Math.cos(a), Math.sin(a));
      const side = new THREE.Vector3(0, -Math.sin(a), Math.cos(a));
      const r0 = 0.5;
      const r1 = 3.1;
      const wdt = 1.0;
      const p0 = hubC.clone().addScaledVector(dir, r0).addScaledVector(side, -wdt * 0.5).add(new THREE.Vector3(-0.3, 0, 0));
      const p1 = hubC.clone().addScaledVector(dir, r0).addScaledVector(side, wdt * 0.5).add(new THREE.Vector3(0.3, 0, 0));
      const p2 = hubC.clone().addScaledVector(dir, r1).addScaledVector(side, wdt * 0.35).add(new THREE.Vector3(0.15, 0, 0));
      const p3 = hubC.clone().addScaledVector(dir, r1).addScaledVector(side, -wdt * 0.45).add(new THREE.Vector3(-0.15, 0, 0));
      pt.quad(p0, p1, p2, p3, COL.steel, new THREE.Vector3(1, 0, 0));
      pt.quad(p0, p3, p2, p1, COL.steel, new THREE.Vector3(-1, 0, 0));
    }
    prop = pt.geometry(false);
    propAt = new THREE.Vector3(5.6, 4.4, 0);
    // 허브와 축(스케그까지)
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2;
      const a1 = ((i + 1) / 12) * Math.PI * 2;
      const P = (a: number, x: number, r: number): THREE.Vector3 => new THREE.Vector3(x, 4.4 + Math.cos(a) * r, Math.sin(a) * r);
      t.quad(P(a0, 4.7, 0.7), P(a1, 4.7, 0.7), P(a1, 10, 0.45), P(a0, 10, 0.45), COL.steel, new THREE.Vector3(0, Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2)));
    }
  }
  const geo = t.geometry(true);
  geo.computeBoundingBox();
  const box = geo.boundingBox!.clone();
  return { geo, box, lugs, prop, propAt };
}

/** 선교 블록(거주 구역 + 조타실 + 굴뚝) — 배 자리 기준, 바닥이 v = D */
export function deckhouse(): HullPiece {
  const t = new Tris();
  const { D } = SHIP;
  const u0 = 5;
  const u1 = 21;
  const tiers = 5;
  const th = 2.9;
  const w = 12.5;
  let y = D;
  for (let k = 0; k < tiers; k++) {
    const shrink = k === tiers - 1 ? 0 : 0;
    t.box(new THREE.Vector3((u0 + u1) / 2, y + th / 2, 0), new THREE.Vector3(u1 - u0 - shrink, th - 0.02, 2 * w), COL.white);
    // 층 사이 갑판 가장자리(조금 튀어나온 판)
    t.box(new THREE.Vector3((u0 + u1) / 2 + 0.2, y + th - 0.05, 0), new THREE.Vector3(u1 - u0 + 0.9, 0.22, 2 * w + 0.9), COL.white);
    // 창 띠(앞·옆)
    t.box(new THREE.Vector3(u1 + 0.07, y + th * 0.55, 0), new THREE.Vector3(0.12, 0.9, 2 * w - 2), COL.glassC);
    for (const s of [1, -1]) t.box(new THREE.Vector3((u0 + u1) / 2, y + th * 0.55, s * (w + 0.07)), new THREE.Vector3(u1 - u0 - 2, 0.9, 0.12), COL.glassC);
    y += th;
  }
  // 조타실(날개 달린 맨 위 층)
  const bw = 16;
  t.box(new THREE.Vector3(u1 - 3.5, y + 1.6, 0), new THREE.Vector3(7, 3.2, 2 * w - 1), COL.white);
  t.box(new THREE.Vector3(u1 - 2.5, y + 0.12, 0), new THREE.Vector3(5, 0.24, 2 * bw), COL.white); // 날개 바닥
  t.box(new THREE.Vector3(u1 + 0.07, y + 2.0, 0), new THREE.Vector3(0.12, 1.3, 2 * w - 3), COL.glassC);
  for (const s of [1, -1]) {
    t.box(new THREE.Vector3(u1 - 2.5, y + 0.75, s * (bw - 0.1)), new THREE.Vector3(5, 1.2, 0.2), COL.white);
  }
  t.box(new THREE.Vector3(u1 - 3.5, y + 3.35, 0), new THREE.Vector3(7.6, 0.3, 2 * w - 0.4), COL.white);
  // 돛대
  t.box(new THREE.Vector3(u1 - 4, y + 6.5, 0), new THREE.Vector3(0.4, 6, 0.4), COL.white);
  t.box(new THREE.Vector3(u1 - 4, y + 7.6, 0), new THREE.Vector3(0.3, 0.3, 6), COL.white);
  // 굴뚝(뒤쪽, 타원 기둥) + 띠
  const fy = D + tiers * th;
  t.cyl(new THREE.Vector3(u0 + 3.6, fy - 0.2, 0), 3.0, 4.2, 7.6, COL.funnel, 20, true);
  t.cyl(new THREE.Vector3(u0 + 3.6, fy + 3.4, 0), 3.04, 4.24, 1.4, COL.band, 20, false);
  const geo = t.geometry(false);
  geo.computeBoundingBox();
  const box = new THREE.Box3(new THREE.Vector3(u0 - 0.5, D, -w - 0.5), new THREE.Vector3(u1 + 0.5, D + tiers * th, w + 0.5));
  const lugs = [
    new THREE.Vector3(u0 + 2, fy + 0.6, -9),
    new THREE.Vector3(u0 + 2, fy + 0.6, 9),
    new THREE.Vector3(u0 + 7.5, fy + 0.6, -9),
    new THREE.Vector3(u0 + 7.5, fy + 0.6, 9)
  ];
  const lt = new Tris();
  for (const p of lugs) lt.box(new THREE.Vector3(p.x, p.y - 0.25, p.z), new THREE.Vector3(1.0, 0.7, 0.3), COL.steel);
  const lg = lt.geometry(false);
  const merged = mergeTwo(geo, lg);
  return { geo: merged, box, lugs };
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const pa = a.getAttribute('position').array as Float32Array;
  const pb = b.getAttribute('position').array as Float32Array;
  const ca = a.getAttribute('color').array as Float32Array;
  const cb = b.getAttribute('color').array as Float32Array;
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(pa.length + pb.length);
  p.set(pa);
  p.set(pb, pa.length);
  const c = new Float32Array(ca.length + cb.length);
  c.set(ca);
  c.set(cb, ca.length);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeVertexNormals();
  a.dispose();
  b.dispose();
  return g;
}

/** 이음매(용접선) 고리: 단면 둘레를 따라 가는 관 — u 자리, 바깥으로 조금 띄운다 */
export function seamCurve(u: number): THREE.CatmullRomCurve3 {
  const h = sectionHalf(u);
  const pts: THREE.Vector3[] = [];
  const off = 0.18;
  for (const [w, v] of h) pts.push(new THREE.Vector3(u, v - (v < 0.5 ? off : 0), w + off));
  pts.push(new THREE.Vector3(u, SHIP.D + off, h[h.length - 1]![0] * 0.5));
  pts.push(new THREE.Vector3(u, SHIP.D + off, 0));
  pts.push(new THREE.Vector3(u, SHIP.D + off, -h[h.length - 1]![0] * 0.5));
  for (const [w, v] of [...h].reverse()) pts.push(new THREE.Vector3(u, v - (v < 0.5 ? off : 0), -w - off));
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
}

/** 선체 재질(정점 색) */
export function hullMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.62, side: THREE.FrontSide });
}

export const BULB = BULB_TIP;
