// 도르래와 거중기의 공유 모형 — 네 발 달린 틀, 위 가로대, 아래 가로대와 돌, 양쪽 감는 틀, 그리고 줄.
// 줄 걸기 전시대 · ★ 마당과 전용 장면이 함께 쓴다. 줄은 늘 한 평면(z = 0)에 있고, 돌을 받치는 가닥은 곧게 선다.
//
// 꼴의 약속(한 쪽 s 의 줄):
//   가닥 k(0부터)의 x = x0 + s·2R·k, 도르래 j(1부터)의 가운데 x = x0 + s·(2j−1)·R.
//   n 이 짝수면 줄 끝이 위 가로대의 고리에 걸리고 j 홀수 = 아래 도르래, 짝수 = 위 도르래. n = 1 이면 줄 끝이 짐에 묶이고 도르래는 위 하나.
//   짐이 h 오르면 j 번째 도르래는 j·h/R 만큼 돌고, 감는 틀에는 n·h 의 줄이 감긴다.
// 줄의 매듭 표시는 줄 끝에서 잰 길이가 늘 같은 자리에 놓이므로, 가닥마다 다른 빠르기로 움직이는 것이 그대로 보인다.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { Beads, C_ROPE, COL, Rods, TAU, box, cylZ, join, paint, pathAt, pathLen, rodG, slab, type V3 } from '../mech';

export const R = 0.055;
const H0 = 0.03;
/** 위 도르래 · 아래 도르래(놓여 있을 때)의 높이, 올릴 수 있는 높이 */
export const UY = 1.17;
export const LY0 = 0.52;
export const LIFT = 0.42;
/** 감는 틀의 자리 */
export const DX = 0.98;
export const DY = 0.34;
/** 돌을 받치는 가닥의 색 */
export const C_STRAND = new THREE.Color(0x3fb56c);
const C_KNOT = new THREE.Color(0x6b4a2c);
const RT = 0.0085;

/** 홈 파인 도르래(축 = z). 도는 것이 보이게 네 곳에 점을 둔다 */
export function wheelG(r: number): THREE.BufferGeometry {
  const g = [paint(cylZ(r - RT, 0.02, 0, 0, 0, 24), COL.woodDark)];
  for (const s of [-1, 1]) {
    g.push(paint(cylZ(r + 0.007, 0.007, 0, 0, s * 0.0135, 24), COL.woodLight));
    for (let i = 0; i < 4; i++) g.push(paint(cylZ(r * 0.16, 0.003, Math.cos((i * TAU) / 4) * r * 0.6, Math.sin((i * TAU) / 4) * r * 0.6, s * 0.0185, 10), i ? COL.woodDark : COL.white));
  }
  g.push(paint(cylZ(r * 0.2, 0.05, 0, 0, 0, 12), COL.iron));
  return join(g);
}

/** 네 발 달린 틀과 위 가로대(발바닥 y = 0) */
export function frameG(): THREE.BufferGeometry[] {
  const g: THREE.BufferGeometry[] = [paint(box(1.42, 0.06, 0.09, 0, 1.4, 0), COL.woodDark)];
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) g.push(paint(rodG([s * 0.6, 1.37, k * 0.035], [s * 0.7, 0, k * 0.32], 0.026, 12), COL.wood));
    g.push(paint(box(0.04, 0.04, 0.5, s * 0.683, 0.22, 0), COL.woodDark));
    // 위 가로대를 매단 쇠띠
    g.push(paint(box(0.03, 0.09, 0.05, s * 0.3, 1.325, 0), COL.iron));
  }
  // 위 가로대: 도르래를 사이에 끼우는 두 널과 위의 이음 나무
  for (const k of [-1, 1]) g.push(paint(box(1.06, 0.05, 0.018, 0, UY, k * 0.036), COL.woodLight), ...[-0.5, 0.5].map((x) => paint(box(0.03, 0.055, 0.018, x, UY + 0.0525, k * 0.036), COL.woodLight)));
  g.push(paint(box(1.06, 0.03, 0.09, 0, UY + 0.095, 0), COL.woodLight));
  g.push(paint(box(0.09, 0.025, 0.03, 0, UY + 0.0675, 0), COL.iron)); // 줄 끝을 거는 쇠고리 자리
  return g;
}

/** 감는 틀의 받침 둘(움직이지 않는 것) */
export function winchG(): THREE.BufferGeometry[] {
  const g: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) g.push(paint(slab([[-0.09, 0], [0.09, 0], [0.03, DY - 0.03], [-0.03, DY - 0.03]], 0.03).translate(s * DX, 0, k * 0.13), COL.wood));
    g.push(paint(box(0.05, 0.03, 0.23, s * DX, 0.06, 0), COL.woodDark));
  }
  return g;
}

/** 얼레(축 = z, 가운데 = 원점): 줄 감는 통과 손잡이 살 */
function drumG(): THREE.BufferGeometry {
  const g = [paint(cylZ(R - RT, 0.22, 0, 0, 0, 20), COL.woodDark), paint(cylZ(0.03, 0.42, 0, 0, 0, 14), COL.iron)];
  for (const s of [-1, 1]) {
    g.push(paint(cylZ(R + 0.03, 0.012, 0, 0, s * 0.105, 24), COL.woodLight));
    for (let i = 0; i < 2; i++) g.push(paint(box(0.36, 0.022, 0.018, 0, 0, s * 0.19 + (i ? 0.018 : 0)).rotateZ((i * Math.PI) / 2), COL.wood));
  }
  return join(g);
}

export interface Pose {
  /** 줄을 당기는 쪽의 수(1 = 오른쪽 하나, 2 = 좌우) */
  sides: 1 | 2;
  /** 한 쪽의 받치는 가닥 수(1 · 2 · 4), 0 = 줄 없음 */
  n: number;
  /** 지난 도르래 수(줄 걸기 도중). 없으면 모두 지났다 */
  pass?: number;
  /** 줄이 감는 틀(또는 손)에 닿았나 */
  to?: boolean;
  /** 왼쪽 · 오른쪽이 오른 높이 */
  lift: [number, number];
  /** 당기는 손의 자리들(sides 1) */
  hands?: readonly V3[];
}

export class Rig {
  readonly root = new THREE.Group();
  readonly stone: THREE.Mesh;
  private bar: THREE.Mesh;
  private wheels: THREE.InstancedMesh;
  private drums: THREE.InstancedMesh | null = null;
  private rope: Rods;
  private knots: Beads;
  private m = new THREE.Matrix4();
  private hide = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(c: Ctx, parent: THREE.Object3D, winch: boolean) {
    const M = c.M;
    parent.add(this.root);
    const add = (geo: THREE.BufferGeometry): THREE.Mesh => {
      const q = new THREE.Mesh(geo, M.vc);
      this.root.add(q);
      return q;
    };
    // 아래 가로대(너비 1 로 짓고 늘인다): 두 널과 아래 이음
    this.bar = add(join([...[-1, 1].map((k) => paint(box(1, 0.05, 0.018, 0, 0, k * 0.036), COL.woodLight)), ...[-0.485, 0.485].flatMap((x) => [-1, 1].map((k) => paint(box(0.03, 0.06, 0.018, x, -0.055, k * 0.036), COL.woodLight))), paint(box(1, 0.026, 0.09, 0, -0.098, 0), COL.woodLight)]));
    // 돌과 돌을 맨 줄(원점 = 아래 가로대의 도르래 높이)
    const st: THREE.BufferGeometry[] = [paint(box(0.44, 0.25, 0.3, 0, -0.355, 0), COL.stone)];
    for (const x of [-0.13, 0.13]) {
      st.push(paint(box(0.018, 0.012, 0.324, x, -0.224, 0), COL.rope), paint(box(0.018, 0.012, 0.324, x, -0.486, 0), COL.rope));
      for (const k of [-1, 1]) st.push(paint(box(0.018, 0.25, 0.012, x, -0.355, k * 0.156), COL.rope));
      st.push(paint(rodG([x, -0.22, 0], [x * 0.3, -0.111, 0], 0.009, 8), COL.rope));
    }
    this.stone = add(join(st));
    this.wheels = new THREE.InstancedMesh(wheelG(R), M.vc, 8);
    this.wheels.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.2);
    this.root.add(this.wheels);
    if (winch) {
      this.drums = new THREE.InstancedMesh(drumG(), M.vc, 2);
      this.drums.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, DY, 0), 1.4);
      this.root.add(this.drums);
    }
    this.rope = new Rods(190, M.bar, [0, 0.8, 0], 2.4);
    this.knots = new Beads(110, M.bar, [0, 0.8, 0], 2.4, 0.0125);
    this.root.add(this.rope.mesh, this.knots.mesh);
  }

  /** 아래 가로대의 높이(기울기까지) */
  static low(p: Pose, x = 0): number {
    const [a, b] = p.lift;
    return LY0 + (a + b) / 2 + (x * (b - a)) / 0.6;
  }

  /** 감는 틀의 얼레를 보일까 */
  setDrums(on: boolean): void {
    if (this.drums) this.drums.visible = on;
  }

  draw(p: Pose): void {
    const { sides, n, lift } = p;
    const [a, b] = lift;
    const mid = (a + b) / 2;
    const tilt = Math.atan((b - a) / 0.6);
    this.stone.position.y = this.bar.position.y = LY0 + mid;
    this.stone.rotation.z = this.bar.rotation.z = tilt;
    this.bar.scale.x = sides === 2 ? 0.8 : Math.max(0.16, 2 * ((n - 1) * R + 0.085));
    // 도르래
    let w = 0;
    const put = (x: number, y: number, ang: number): void => {
      this.wheels.setMatrixAt(w++, this.m.makeRotationZ(ang).setPosition(x, y, 0));
    };
    const each = sides === 2 ? [-1, 1] : [1];
    for (const s of each) {
      const h = s < 0 ? a : b;
      const count = sides === 2 ? 4 : n;
      const x0 = sides === 2 ? s * H0 : -(n - 1) * R;
      for (let j = 1; j <= count; j++) {
        const up = n === 1 && sides === 1 ? true : j % 2 === 0;
        const x = x0 + s * (2 * j - 1) * R;
        const turn = n === 1 ? (sides === 1 || j === 4 ? h / R : 0) : n === count ? (j * h) / R : 0;
        put(x, up ? UY : Rig.low(p, x), (up ? -1 : 1) * s * turn);
      }
    }
    while (w < 8) this.wheels.setMatrixAt(w++, this.hide);
    this.wheels.instanceMatrix.needsUpdate = true;
    if (this.drums) {
      [-1, 1].forEach((s, i) => this.drums!.setMatrixAt(i, this.m.makeRotationZ((-s * n * (s < 0 ? a : b)) / R).setPosition(s * DX, DY, 0)));
      this.drums.instanceMatrix.needsUpdate = true;
    }
    // 줄
    this.rope.begin();
    this.knots.begin();
    if (n > 0) for (const s of each) this.side(p, s);
    this.rope.end();
    this.knots.end();
  }

  private side(p: Pose, s: number): void {
    const { sides, n } = p;
    const pass = p.pass ?? n;
    const to = p.to ?? true;
    const x0 = sides === 2 ? s * (n === 1 ? H0 + 6 * R : H0) : -s * (n - 1) * R;
    const all: V3[] = [];
    let x = x0;
    const start: V3 = n === 1 ? [x, Rig.low(p, x) - 0.085, 0] : [x, UY + 0.055, 0];
    all.push(start);
    let from = start;
    for (let j = 1; j <= pass; j++) {
      const up = n === 1 || j % 2 === 0;
      const cx = x0 + s * (2 * j - 1) * R;
      const cy = up ? UY : Rig.low(p, cx);
      const at: V3 = [x, cy, 0];
      this.rope.line([from, at], RT, C_STRAND);
      all.push(at);
      // 마지막 위 도르래에서는 감는 틀(손) 쪽으로 닿는 자리까지만 감는다
      let end = 1;
      const last = j === n && to;
      let next: V3[] = [];
      if (last) {
        const q: V3 = p.hands ? p.hands[0]! : [s * DX, DY, 0];
        const [dx, dy] = [q[0] - cx, q[1] - cy];
        const d = Math.hypot(dx, dy);
        // 바깥·위쪽에 닿는 접선이 도르래에 닿는 방향의 x(감는 틀은 도르래와 반지름이 같아 접선이 두 가운데를 잇는 선과 나란하다)
        let nx: number;
        if (p.hands) {
          nx = Math.cos(Math.atan2(dy, dx) + s * Math.acos(R / d));
          next = [...p.hands];
        } else {
          nx = (-s * dy) / d;
          const u0 = Math.acos(Math.max(-1, Math.min(1, -s * nx))) / Math.PI;
          for (let i = 0; i <= 8; i++) {
            const u = u0 + ((1.7 - u0) * i) / 8;
            next.push([q[0] - s * R * Math.cos(Math.PI * u), q[1] + R * Math.sin(Math.PI * u), 0]);
          }
        }
        end = Math.acos(Math.max(-1, Math.min(1, -s * nx))) / Math.PI;
      }
      const arc: V3[] = [at];
      for (let i = 1; i <= 8; i++) {
        const u = (end * i) / 8;
        arc.push([cx - s * R * Math.cos(Math.PI * u), cy + (up ? 1 : -1) * R * Math.sin(Math.PI * u), 0]);
      }
      arc.push(...next);
      this.rope.line(arc, RT, C_ROPE);
      all.push(...arc.slice(1));
      from = arc[arc.length - 1]!;
      x = cx + s * R;
    }
    // 걸다 만 줄 끝
    if (pass < n || !to) {
      const down = pass % 2 === 0;
      const [ex, ey] = from;
      const tail: V3[] = down ? [from, [ex, ey - 0.26, 0]] : [from, [ex, ey + 0.09, 0], [ex + s * 0.025, ey + 0.115, 0], [ex + s * 0.05, ey + 0.09, 0], [ex + s * 0.055, ey - 0.02, 0]];
      this.rope.line(tail, RT, C_ROPE);
      all.push(...tail.slice(1));
    }
    const L = pathLen(all);
    for (let d = 0.07; d < L; d += 0.11) this.knots.put(pathAt(all, d), C_KNOT, 1);
  }
}

/** 땅에 놓인 줄 뭉치(당겨 온 줄) */
export const coilG = (x: number, z = 0): THREE.BufferGeometry[] => [0, 1, 2].map((i) => paint(new THREE.TorusGeometry(0.07 - i * 0.012, 0.009, 6, 24).rotateX(Math.PI / 2).translate(x, 0.01 + i * 0.016, z), COL.rope));
/** 축 = x 인 홈 파인 도르래(녹로) */
export const wheelX = (r: number): THREE.BufferGeometry => wheelG(r).rotateY(Math.PI / 2);