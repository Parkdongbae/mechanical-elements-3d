// 437 소용돌이형 수차 전용 키트 — 소용돌이 나선 식(r_i), 기운 버킷(louverBucket437), 화살표, 물 입자 닫힌 식(state437).
// 설계표 docs/mm507-sheets/437.md 의 치수·식 그대로. 바퀴 각 θ = (π/2)·t 하나만 시간표.
import * as THREE from 'three';
import { glow, paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';

const DEG = Math.PI / 180;

export const K437 = {
  /** 바퀴 중심(세계) */
  C: [0, 1.62] as [number, number],
  R_WHEEL: 0.8,
  R_HUB: 0.125,
  OMEGA: Math.PI / 2
};

/** 나선 안쪽 반지름 r_i(α) — α 도(90° → −235° 로 시계 방향, 1.48 → 0.86) */
export const spiralIn437 = (aDeg: number): number => 1.48 - (0.62 * (90 - aDeg)) / 325;
/** 나선 바깥 반지름 */
export const spiralOut437 = (aDeg: number): number => spiralIn437(aDeg) + 0.06;
/** 바퀴 중심 C 에서 반지름 r, 각 α(도) 인 세계 점 */
export const polar437 = (r: number, aDeg: number): [number, number] => [K437.C[0] + r * Math.cos(aDeg * DEG), K437.C[1] + r * Math.sin(aDeg * DEG)];

type P3 = [number, number, number];

// ───────────── 기운 버킷 ─────────────

/** 기운 판 윗면 z_l(a): 시계 쪽 끝 a0 에서 −0.04, 반시계 쪽 끝 a0 + 45° 에서 −0.20 */
const zLouver = (a: number, a0: number): number => -0.04 - (0.16 * (a - a0)) / 45;

/** 꼭짓점 8 개(윗면 4 + 아랫면 4)로 만든 볼록 덩어리 — 면마다 바깥으로 향하게 감는다 */
function prismTris(top: P3[], bot: P3[], out: number[]): void {
  const pts = [...top, ...bot];
  const cx = pts.reduce((s, p) => s + p[0], 0) / 8;
  const cy = pts.reduce((s, p) => s + p[1], 0) / 8;
  const cz = pts.reduce((s, p) => s + p[2], 0) / 8;
  // 사각형 면 여섯 — 꼭짓점 번호: 윗면 0 1 2 3, 아랫면 4 5 6 7
  const quads = [
    [0, 1, 2, 3],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [1, 2, 6, 5],
    [2, 3, 7, 6],
    [3, 0, 4, 7]
  ];
  const tri = (a: P3, b: P3, c: P3): void => {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const mx = (a[0] + b[0] + c[0]) / 3 - cx;
    const my = (a[1] + b[1] + c[1]) / 3 - cy;
    const mz = (a[2] + b[2] + c[2]) / 3 - cz;
    const flip = nx * mx + ny * my + nz * mz < 0;
    const p = flip ? [a, c, b] : [a, b, c];
    for (const q of p) out.push(q[0], q[1], q[2]);
  };
  for (const [i, j, k, l] of quads) {
    tri(pts[i!]!, pts[j!]!, pts[k!]!);
    tri(pts[i!]!, pts[k!]!, pts[l!]!);
  }
}

/**
 * 기운 버킷 한 개 — 바퀴 판 구멍(반지름 rIn ~ rOut, 각 a0 ~ a0 + 45°) 뒤에 붙은 쐐기 상자.
 * 기운 판(두께 0.012)은 시계 쪽 끝 z −0.04 에서 반시계 쪽 끝 −0.20 까지 깊어지고, 안·바깥 볼이 판 밑까지 막는다.
 * 반시계 쪽 끝(a0 + 45°)은 열린 구멍이다. 그룹 원점 = 바퀴 중심, 각은 그룹 안 각(바퀴와 함께 돎).
 */
export function louverBucket437(a0Deg: number, rIn: number, rOut: number): THREE.Group {
  const g = new THREE.Group();
  const N = 10;
  const T = 0.012;
  const e = 0.002; // 판 뒷면에 묻히는 양
  const tris: number[] = [];
  const at = (r: number, aDeg: number, z: number): P3 => [r * Math.cos(aDeg * DEG), r * Math.sin(aDeg * DEG), z];
  for (let k = 0; k < N; k++) {
    const aA = a0Deg + (45 * k) / N;
    const aB = a0Deg + (45 * (k + 1)) / N;
    const zA = zLouver(aA, a0Deg);
    const zB = zLouver(aB, a0Deg);
    // 기운 판: 안·바깥 볼 쪽으로 0.004 파고듦
    prismTris(
      [at(rIn - 0.004, aA, zA), at(rOut + 0.004, aA, zA), at(rOut + 0.004, aB, zB), at(rIn - 0.004, aB, zB)],
      [at(rIn - 0.004, aA, zA - T), at(rOut + 0.004, aA, zA - T), at(rOut + 0.004, aB, zB - T), at(rIn - 0.004, aB, zB - T)],
      tris
    );
    // 안 볼: 반지름 rIn − 0.012 ~ rIn, 바퀴 판 뒷면(−0.04)에 e 묻힘 ~ 기운 판 밑
    prismTris(
      [at(rIn - T, aA, -0.04 + e), at(rIn, aA, -0.04 + e), at(rIn, aB, -0.04 + e), at(rIn - T, aB, -0.04 + e)],
      [at(rIn - T, aA, zA - T), at(rIn, aA, zA - T), at(rIn, aB, zB - T), at(rIn - T, aB, zB - T)],
      tris
    );
    // 바깥 볼: 반지름 rOut ~ rOut + 0.012
    prismTris(
      [at(rOut, aA, -0.04 + e), at(rOut + T, aA, -0.04 + e), at(rOut + T, aB, -0.04 + e), at(rOut, aB, -0.04 + e)],
      [at(rOut, aA, zA - T), at(rOut + T, aA, zA - T), at(rOut + T, aB, zB - T), at(rOut, aB, zB - T)],
      tris
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  geo.computeVertexNormals(); // 비색인 — 면마다 평평하게
  const m = mesh(geo, paint(0xf08c1e, { roughness: 0.5 }));
  m.name = 'louverMesh437';
  g.add(m);
  return g;
}

// ───────────── 화살표 ─────────────

const markLayer = (o: THREE.Object3D): void => {
  o.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
  });
};

/** 곧은 화살표 — 원기둥 r 0.012 + 원뿔 r 0.035 길이 0.06, 로컬 +x 방향, 길이 len(꼬리 → 뿔 끝) */
export function arrow437(len: number, color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(color, 0.9);
  const shaftLen = Math.max(0.01, len - 0.06);
  const shaft = new THREE.CylinderGeometry(0.012, 0.012, shaftLen, 14);
  shaft.rotateZ(-Math.PI / 2);
  shaft.translate(shaftLen / 2, 0, 0);
  g.add(mesh(shaft, mat));
  const head = new THREE.ConeGeometry(0.035, 0.06, 16);
  head.rotateZ(-Math.PI / 2);
  head.translate(len - 0.03 + 0.0, 0, 0);
  g.add(mesh(head, mat));
  markLayer(g);
  return g;
}

/** 점을 지나는 부드러운 관(CatmullRom, r 0.015) + 끝 원뿔 — 흐름 화살표 */
export function flowArrow437(points: THREE.Vector3[], color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(color, 0.9);
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
  const body = new THREE.TubeGeometry(curve, 40, 0.015, 10, false);
  g.add(mesh(body, mat));
  const end = curve.getPoint(1);
  const dir = curve.getTangent(1).normalize();
  const head = new THREE.ConeGeometry(0.045, 0.1, 16);
  const cone = mesh(head, mat);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  cone.position.copy(end).addScaledVector(dir, -0.04); // 뿔 밑이 관 끝 쪽에 묻히게
  g.add(cone);
  markLayer(g);
  return g;
}

// ───────────── 닫힌 식 ─────────────

const frac = (x: number): number => x - Math.floor(x);

export interface State437 {
  theta: number;
  /** 세계 좌표 물 입자 72 개: 관 12, 물길 16, 바퀴 안 16, 분사 20, 나가는 물 8 순서 */
  dots: P3[];
}

/** 그룹 좌표 → 세계(바퀴가 앞에서 보아 시계로 θ 만큼 돌아 있음) */
const toWorld = (lx: number, ly: number, lz: number, th: number): P3 => {
  const c = Math.cos(th);
  const s = Math.sin(th);
  return [lx * c + ly * s, K437.C[1] - lx * s + ly * c, lz];
};

export function state437(t: number): State437 {
  const theta = K437.OMEGA * t;
  const dots: P3[] = [];
  // 1. 관 입자 12
  for (let k = 0; k < 3; k++) {
    const x = [-0.48, -0.31, -0.14][k]!;
    for (let j = 0; j < 4; j++) dots.push([x, 3.22 - 0.7 * frac(j / 4 + k / 12 + t / 1.4), 0.1]);
  }
  // 2. 물길 입자 16(세계 고정, 시계 방향)
  for (let j = 0; j < 16; j++) {
    const a = 90 - 325 * frac(j / 16 + t / 6.0);
    const r = Math.max(0.835, (0.81 + spiralIn437(a)) / 2);
    const [x, y] = polar437(r, a);
    dots.push([x, y, 0.1]);
  }
  // 3. 바퀴 안 입자 16(그룹 좌표 → 세계)
  for (const am of [67.5, -22.5, 247.5, 157.5]) {
    for (let j = 0; j < 4; j++) {
      const p = frac(j / 4 + t / 1.2);
      let r: number;
      let z: number;
      if (p < 0.7) {
        r = 0.78 - (0.46 * p) / 0.7;
        z = 0.1;
      } else {
        r = 0.32;
        z = 0.1 - (0.18 * (p - 0.7)) / 0.3;
      }
      dots.push(toWorld(r * Math.cos(am * DEG), r * Math.sin(am * DEG), z, theta));
    }
  }
  // 4. 분사 입자 20(구멍에서 반시계 접선으로)
  for (const a1 of [90, 0, 270, 180]) {
    const c = Math.cos(a1 * DEG);
    const s = Math.sin(a1 * DEG);
    for (let j = 0; j < 5; j++) {
      const d = 0.45 * frac(j / 5 + t / 0.6);
      dots.push(toWorld(0.32 * c - d * s, 0.32 * s + d * c, -0.12 - (0.1 * d) / 0.45, theta));
    }
  }
  // 5. 나가는 물 8(세계)
  for (let j = 0; j < 8; j++) {
    const tau = 0.3499 * frac(j / 8 + t / 0.9);
    dots.push([-1.55 - 0.4 * tau, 1.0 - 4.9 * tau * tau, -0.17]);
  }
  return { theta, dots };
}
