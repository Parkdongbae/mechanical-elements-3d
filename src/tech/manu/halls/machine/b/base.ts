// 둘째·넷째 구역 공통 도우미(작업자 b/): 구역색 전시대 틀, 한 덩이로 합치는 묶음(Blob), 톱니바퀴 꼴, 납작 벨트 띠(넓은 면이 풀리 테를 감싼다).
// 모형 묶음 g 는 받침 윗면 가운데가 원점이고 앞면이 +z(slot.yaw 로 돌린다).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type TagBag, plinthFor, light } from '../common';
import type { Slot } from '../zone';

export { box, cyl, Timeline, row, world } from '../a/base';

export interface Frame {
  top: number;
  fx: number;
  fz: number;
  g: THREE.Group;
}

/** 받침 + 모형 묶음 + 제목 이름표 + 전시 조명(그림자 없음). glow 는 구역색 받침 빛 띠 */
export function frameZ(c: Ctx, s: Slot, tags: TagBag, title: string, part: string | undefined, tagY: number, glow: THREE.Material, color: number): Frame {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, glow);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  tags.add(title, [x + fx * 0.02, top + tagY, z + fz * 0.02], { yaw: s.yaw, color });
  if (part) tags.add(part, [x + fx * 0.02, top + tagY - 0.12, z + fz * 0.02], { yaw: s.yaw, color });
  light(c, [x + fx * 2.2, 5.0, z + fz * 2.2], [x, top + 0.55, z], { intensity: 190, angle: 0.46 });
  return { top, fx, fz, g };
}

/** 모형 좌표 → 바깥 좌표(카메라 시점용) */
export function toWorld(f: Frame, p: [number, number, number]): [number, number, number] {
  const v = new THREE.Vector3(...p).applyMatrix4(new THREE.Matrix4().makeRotationY(f.g.rotation.y)).add(f.g.position);
  return [v.x, v.y, v.z];
}

export function viewOf(f: Frame, dist: number, h: number, ty: number, side = 0, tx = 0): { pos: [number, number, number]; target: [number, number, number] } {
  return { pos: toWorld(f, [side, h, dist]), target: toWorld(f, [tx, ty, 0]) };
}

/** 여러 모양을 한 덩이 메시로(움직이는 부품 한 개 = 그리기 호출 1) */
export class Blob {
  private gs: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, pos: [number, number, number] = [0, 0, 0], rot: [number, number, number] = [0, 0, 0]): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    g.rotateX(rot[0]);
    g.rotateY(rot[1]);
    g.rotateZ(rot[2]);
    g.translate(...pos);
    this.gs.push(g);
    return this;
  }
  box(size: [number, number, number], pos: [number, number, number], rot: [number, number, number] = [0, 0, 0]): this {
    return this.add(new THREE.BoxGeometry(...size), pos, rot);
  }
  /** 원기둥(축 'x'|'y'|'z') */
  cyl(r: number, len: number, pos: [number, number, number], axis: 'x' | 'y' | 'z' = 'y', seg = 16, r2?: number): this {
    const geo = new THREE.CylinderGeometry(r2 ?? r, r, len, seg);
    return this.add(geo, pos, axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0]);
  }
  mesh(mat: THREE.Material): THREE.Mesh {
    const geo = mergeGeometries(this.gs, false)!;
    this.gs.forEach((g) => g.dispose());
    this.gs = [];
    return new THREE.Mesh(geo, mat);
  }
}

/** 톱니바퀴 한 장(축 = z, 두께 w, 피치 반지름 r) */
export function toothed(r: number, teeth: number, w: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  const n = teeth * 2;
  const rr = [r * 0.88, r * 1.06];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const rad = rr[i % 2]!;
    const p0 = [Math.cos(a0 + 0.12 * (Math.PI / n)) * rad, Math.sin(a0 + 0.12 * (Math.PI / n)) * rad];
    const p1 = [Math.cos(a1 - 0.12 * (Math.PI / n)) * rad, Math.sin(a1 - 0.12 * (Math.PI / n)) * rad];
    if (i === 0) sh.moveTo(p0[0]!, p0[1]!);
    else sh.lineTo(p0[0]!, p0[1]!);
    sh.lineTo(p1[0]!, p1[1]!);
  }
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 2 });
  geo.translate(0, 0, -w / 2);
  return geo;
}

/** 바큇살 바퀴(축 = z) — Blob 에 더한다 */
export function spokes(b: Blob, r: number, n: number, tr: number, pos: [number, number, number] = [0, 0, 0]): void {
  b.add(new THREE.TorusGeometry(r, tr, 6, 32), pos);
  for (let k = 0; k < n; k++) b.add(new THREE.CylinderGeometry(tr * 0.5, tr * 0.5, r * 2, 5), pos, [0, 0, (k * Math.PI) / n]);
  b.cyl(tr * 1.6, tr * 5, pos, 'z', 10);
}

// ───────── 납작 벨트 ─────────

export interface BeltSpec {
  /** 두 풀리 가운데(평면 좌표 u, v) */
  c1: [number, number];
  r1: number;
  c2: [number, number];
  r2: number;
  /** 엇걸기 */
  crossed?: boolean;
  /** 벨트 두께·폭(폭 방향 = 풀리 축 방향) */
  thick: number;
  width: number;
  /** 느슨해서 처진 정도(m) */
  sag?: number;
  /** 평면 좌표 (u, v, w=폭 방향) → 3D */
  map: (u: number, v: number, w: number) => [number, number, number];
  /** 폭 방향 위치 0 = 가운데 */
  w0?: number;
}

const TAU = Math.PI * 2;
const norm = (a: number): number => ((a % TAU) + TAU) % TAU;

function arcPts(cx: number, cy: number, r: number, b0: number, b1: number, through: number, n: number): [number, number][] {
  const rel1 = norm(b1 - b0);
  const relT = norm(through - b0);
  const delta = relT <= rel1 ? rel1 : rel1 - TAU;
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = b0 + (delta * i) / n;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

/** 두 풀리를 감은 납작 벨트 띠(넓은 면이 풀리 테에 닿고, 폭 방향이 풀리 축 방향). 사이 길이 L 에 맞춰 닫힌 띠를 만든다 */
export function beltGeometry(s: BeltSpec): { geo: THREE.BufferGeometry; length: number } {
  const th = s.thick;
  const r1 = s.r1 + th / 2;
  const r2 = s.r2 + th / 2;
  const dx = s.c2[0] - s.c1[0];
  const dy = s.c2[1] - s.c1[1];
  const L = Math.hypot(dx, dy);
  const theta = Math.atan2(dy, dx);
  const cr = s.crossed === true;
  const a = Math.acos(Math.min(1, Math.max(-1, cr ? (r1 + r2) / L : (r1 - r2) / L)));
  const aP = theta + a;
  const aM = theta - a;
  const s2 = cr ? -1 : 1;
  const P = (alpha: number, k: number): [number, number] => (k === 1 ? [s.c1[0] + Math.cos(alpha) * r1, s.c1[1] + Math.sin(alpha) * r1] : [s.c2[0] + Math.cos(alpha) * r2 * s2, s.c2[1] + Math.sin(alpha) * r2 * s2]);
  const A1 = P(aP, 1);
  const A2 = P(aP, 2);
  const B1 = P(aM, 1);
  const B2 = P(aM, 2);
  const pts: [number, number][] = [];
  const straight: boolean[] = [];
  const push = (list: [number, number][], isLine = false): void => {
    for (const p of list) {
      pts.push(p);
      straight.push(isLine);
    }
  };
  const line = (p: [number, number], q: [number, number], sagK: number): [number, number][] => {
    const out: [number, number][] = [];
    const n = 12;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - (s.sag ?? 0) * sagK * 4 * t * (1 - t)]);
    }
    return out;
  };
  // 중간 지점이 u = 0 이 되게 A 줄에서 시작
  push(line(A1, A2, 1), true);
  // 풀리 2 둘레: 풀리 1 에서 먼 쪽을 지난다
  const b2a = Math.atan2(A2[1] - s.c2[1], A2[0] - s.c2[0]);
  const b2b = Math.atan2(B2[1] - s.c2[1], B2[0] - s.c2[0]);
  push(arcPts(s.c2[0], s.c2[1], r2, b2a, b2b, theta, 18).slice(0, -1));
  push(line(B2, B1, 1), true);
  const b1a = Math.atan2(B1[1] - s.c1[1], B1[0] - s.c1[0]);
  const b1b = Math.atan2(A1[1] - s.c1[1], A1[0] - s.c1[0]);
  push(arcPts(s.c1[0], s.c1[1], r1, b1a, b1b, theta + Math.PI, 18).slice(0, -1));
  const N = pts.length;
  // 길이와 위치(u 0~1), 엇걸 때는 두 줄이 폭 방향으로 살짝 어긋나 겹치지 않게
  const cum: number[] = [0];
  for (let i = 1; i <= N; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i % N]![0] - pts[i - 1]![0], pts[i % N]![1] - pts[i - 1]![1]));
  const len = cum[N]!;
  const tex = 0.16; // 무늬 한 칸 길이(m)
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const hw = s.width / 2;
  const w0 = s.w0 ?? 0;
  const off = (i: number): number => (cr && straight[i] ? th * 0.7 : 0);
  const pushV = (p: [number, number], n: [number, number], t: number, w: number, i: number, u: number, v: number): void => {
    const q = s.map(p[0] + n[0] * t, p[1] + n[1] * t, w + w0);
    void i;
    pos.push(q[0], q[1], q[2]);
    uv.push(u, v);
  };
  // 엇걸기: 곧은 두 줄이 겹치는 자리에서 서로 반대쪽으로 살짝 밀어 한 줄이 위로 지나가게 한다
  const strip = (tA: number, wA: number, tB: number, wB: number): void => {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const p = pts[i % N]!;
      const pn = pts[(i + 1) % N]!;
      const pp = pts[(i + N - 1) % N]!;
      let tx = pn[0] - pp[0];
      let ty = pn[1] - pp[1];
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      const n: [number, number] = [-ty, tx];
      const e = off(i % N);
      const u = cum[i]! / tex;
      pushV(p, n, tA + e, wA, i, u, 0);
      pushV(p, n, tB + e, wB, i, u, 1);
    }
    for (let i = 0; i < N; i++) {
      const k = base + i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  };
  // 넓은 면 둘(안쪽·바깥쪽)과 좁은 옆면 둘
  strip(th / 2, -hw, th / 2, hw);
  strip(-th / 2, hw, -th / 2, -hw);
  strip(-th / 2, -hw, th / 2, -hw);
  strip(th / 2, hw, -th / 2, hw);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return { geo, length: len };
}

/** 벨트 무늬(가죽 색 바탕에 가로 이음 선) */
export function beltTexture(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 32;
  const g = cv.getContext('2d')!;
  draw(g, 64, 32);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
