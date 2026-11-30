// 483 건식 가스 계량기 전용 키트 — 주름 가죽(Bellows483)·수평 판(slab483)·밸브 윤곽(valveOutline483)·
// 꺾은선 위 점(along483)·흐름 화살표(flowArrow483)·닫힌 식 운동(state483). 설계표 docs/mm507-sheets/483.md 의 식 그대로.
// 크랭크 각 ψ 하나만 시간표이고, 두 위 팔의 흔들림·두 판 자리·네 방 너비는 모두 ψ 에서 매번 다시 계산한다.
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { extrude, mesh } from '../../models/parts/geom';
import { circleIntersect } from './misc';
import { setMM } from './mm';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
export type V2 = [number, number];

export const K483 = {
  /** 크랭크 중심 (x, z) */
  C: [0, 0.46] as V2,
  /** 크랭크 반지름 rc, 위 팔 길이 Lt, 이음 막대 길이 ℓ */
  RC: 0.1073313,
  LT: 0.24,
  LINK: 0.6439876,
  /** 두 세로 축 (x, z) */
  F1: [-0.48, -0.02] as V2,
  F2: [0.48, -0.02] as V2,
  /** 판 막대 깊이 z, 긴 팔 길이 */
  ROD_Z: 0.38,
  ARM: 0.4,
  /** 흔들림 가운데 각(+x 에서 +z 쪽, rad) */
  MID1: Math.PI - Math.atan(2),
  MID2: Math.PI - Math.atan(2) + Math.PI / 2,
  /** t 0 의 크랭크 각 */
  PSI0: Math.PI - Math.atan(2) + Math.PI,
  /** 크랭크 각속도 rad/s (8 초에 한 바퀴) */
  W: 45 * DEG,
  /** 네 밸브 구멍 방위 a b c d (rad) */
  AZ: [Math.PI - Math.atan(2), Math.PI - Math.atan(2) + Math.PI, Math.PI - Math.atan(2) + Math.PI / 2, Math.PI - Math.atan(2) - Math.PI / 2],
  /** 밸브 구멍 반지름 방향 거리 */
  PORT_R: 0.145,
  /** 풀무 가운데 (y, z), 양 끝 반높이·반깊이, 접힌 길이 */
  BY: 1.12,
  BZ: 0.38,
  HH: 0.62,
  HD: 0.33,
  FOLD: 0.28
} as const;

const wrapPi = (a: number): number => {
  let r = a % TAU;
  if (r > Math.PI) r -= TAU;
  if (r <= -Math.PI) r += TAU;
  return r;
};

// ───────────────────────── 주름 가죽 ─────────────────────────

/**
 * 세 직사각형(왼 끝·가운데·오른 끝)의 가까운 두 쌍을 네 변씩 이어 면 여덟 개(삼각형 열여섯)로 만든 주름 가죽.
 * 양 끝은 판이 막는다. setSpan(x, w) 는 가운데 안쪽 접힘 p = √(0.28² − w²/4) 로 다시 계산하고 법선·경계도 갱신한다.
 */
export class Bellows483 {
  readonly geometry = new THREE.BufferGeometry();
  readonly mesh: THREE.Mesh;
  private readonly pos = new Float32Array(16 * 3 * 3);

  constructor(material: THREE.Material) {
    const attr = new THREE.BufferAttribute(this.pos, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', attr);
    this.mesh = mesh(this.geometry, material);
    this.mesh.castShadow = false;
    this.mesh.frustumCulled = false;
  }

  /** 왼 끝 x, 너비 w */
  setSpan(x: number, w: number): void {
    const p = Math.sqrt(Math.max(0, K483.FOLD * K483.FOLD - (w * w) / 4));
    const xs = [x, x + w / 2, x + w];
    const hh = [K483.HH, K483.HH - p, K483.HH];
    const hd = [K483.HD, K483.HD - p, K483.HD];
    // 직사각형 r 의 모서리 c: (y−,z−) (y+,z−) (y+,z+) (y−,z+)
    const corner = (r: number, c: number, o: number): void => {
      const sy = c === 0 || c === 3 ? -1 : 1;
      const sz = c < 2 ? -1 : 1;
      this.pos[o] = xs[r]!;
      this.pos[o + 1] = K483.BY + sy * hh[r]!;
      this.pos[o + 2] = K483.BZ + sz * hd[r]!;
    };
    let o = 0;
    for (let r = 0; r < 2; r++) {
      for (let e = 0; e < 4; e++) {
        const e2 = (e + 1) % 4;
        // A=(r,e) B=(r,e2) C=(r+1,e2) D=(r+1,e)
        const seq: [number, number][] = [
          [r, e],
          [r, e2],
          [r + 1, e2],
          [r, e],
          [r + 1, e2],
          [r + 1, e]
        ];
        for (const [rr, cc] of seq) {
          corner(rr, cc, o);
          o += 3;
        }
      }
    }
    const attr = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    attr.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingBox();
    this.geometry.computeBoundingSphere();
  }
}

// ───────────────────────── 수평 판 · 밸브 윤곽 ─────────────────────────

/** 도형의 u = x, v = −z. extrude 뒤 rotateX(−π/2), y 를 (y0 + y1)/2 로 옮겨 수평 판을 만든다(구멍도 같은 u·v) */
export function slab483(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/**
 * 밸브 덮개 윤곽(로컬 x 가 덮개 방향). outer=true: 반지름 0.205 원의 x ≥ −0.036 부분과 반지름 0.10 원의 합집합 바깥선.
 * false: 반지름 0.175 원의 x ≥ 0.036 부분과 반지름 0.062 원의 합집합 바깥선(덮개 속 구멍). 원호와 직선이 만나는 점은 원의 식으로 구한다.
 */
export function valveOutline483(outer: boolean): THREE.Path {
  const rb = outer ? 0.205 : 0.175;
  const rs = outer ? 0.1 : 0.062;
  const xl = outer ? -0.036 : 0.036;
  const yb = Math.sqrt(rb * rb - xl * xl);
  const ys = Math.sqrt(rs * rs - xl * xl);
  const ab = Math.atan2(yb, xl);
  const asm = Math.atan2(ys, xl);
  const p = new THREE.Path();
  // 큰 원: 반대 방향(−ab → +ab) 반 원호, 바깥 윤곽은 x ≥ xl 쪽
  p.absarc(0, 0, rb, -ab, ab, false);
  p.lineTo(xl, ys);
  // 작은 원: 직선과 만나는 점에서 안쪽(−x 쪽 또는 +x 쪽을 지나는) 원호
  p.absarc(0, 0, rs, asm, TAU - asm, false);
  p.lineTo(xl, -yb);
  p.closePath();
  return p;
}

// ───────────────────────── 점·화살표 ─────────────────────────

/** 꺾은선 path 전체 길이에서 f(0~1) 몫의 점 */
export function along483(path: THREE.Vector3[], f: number): THREE.Vector3 {
  const n = path.length;
  if (n === 1) return path[0]!.clone();
  let total = 0;
  for (let i = 1; i < n; i++) total += path[i]!.distanceTo(path[i - 1]!);
  let s = Math.min(1, Math.max(0, f)) * total;
  for (let i = 1; i < n; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const d = a.distanceTo(b);
    if (s <= d || i === n - 1) return a.clone().lerp(b, d > 1e-12 ? Math.min(1, s / d) : 0);
    s -= d;
  }
  return path[n - 1]!.clone();
}

/** 흐름 화살표: CatmullRom 관(r 0.014) + 끝 접선 방향 원뿔(r 0.042, 길이 0.10, 끝점에 뾰족한 끝). layer 1, noAO, kind 'arrow' */
export function flowArrow483(points: THREE.Vector3[], color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(color, 0.9);
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
  const len = curve.getLength();
  const tubeEnd = Math.max(0.01, 1 - 0.09 / len);
  const pts = Array.from({ length: 33 }, (_, i) => curve.getPoint((i / 32) * tubeEnd));
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), 48, 0.014, 8, false);
  g.add(mesh(tube, mat));
  const end = curve.getPoint(1);
  const tan = curve.getTangent(1).normalize();
  const cone = new THREE.ConeGeometry(0.042, 0.1, 16);
  const m = mesh(cone, mat);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  m.position.copy(end).addScaledVector(tan, -0.05);
  g.add(m);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(g, { kind: 'arrow' });
  return g;
}

// ───────────────────────── 닫힌 식 운동 ─────────────────────────

export interface State483 {
  psi: number;
  P: V2;
  E1: V2;
  E2: V2;
  alpha1: number;
  alpha2: number;
  delta1: number;
  delta2: number;
  x1: number;
  x2: number;
  /** [a, b, c, d] 너비 */
  widths: [number, number, number, number];
  /** [a, b, c, d] 채워지는 중이면 true */
  filling: [boolean, boolean, boolean, boolean];
}

/** 시간 t(초) 만의 함수. 평면은 (x, z), 각은 +x 에서 +z 쪽으로 잰다 */
export function state483(t: number): State483 {
  const psi = K483.PSI0 + K483.W * t;
  const P: V2 = [K483.C[0] + K483.RC * Math.cos(psi), K483.C[1] + K483.RC * Math.sin(psi)];
  const arm = (F: V2, mid: number): { E: V2; alpha: number; delta: number; x: number } => {
    const e = circleIntersect(F, K483.LT, P, K483.LINK, true) ?? [F[0] + K483.LT, F[1]];
    const alpha = Math.atan2(e[1] - F[1], e[0] - F[0]);
    const delta = wrapPi(alpha - mid);
    return { E: [e[0], e[1]], alpha, delta, x: F[0] - K483.ARM * Math.tan(delta) };
  };
  const a1 = arm(K483.F1, K483.MID1);
  const a2 = arm(K483.F2, K483.MID2);
  const widths: [number, number, number, number] = [a1.x + 0.79, -a1.x - 0.17, a2.x - 0.17, 0.79 - a2.x];
  const filling = K483.AZ.map((az) => Math.cos(psi - az) < 0) as [boolean, boolean, boolean, boolean];
  return {
    psi,
    P,
    E1: a1.E,
    E2: a2.E,
    alpha1: a1.alpha,
    alpha2: a2.alpha,
    delta1: a1.delta,
    delta2: a2.delta,
    x1: a1.x,
    x2: a2.x,
    widths,
    filling
  };
}
