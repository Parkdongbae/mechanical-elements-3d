// 436 죵발 터빈 전용 키트 — 굽은 날개(curvedBlade436)·흐름 화살표(flowArrow436)·닫힌 식 운동(state436)
// 설계표 docs/mm507-sheets/436.md 의 치수·식 그대로. 바퀴 각 하나만 시간표, 물 입자는 모두 t 만의 식.
import * as THREE from 'three';

export const K436 = {
  AX: -0.55,
  ZC: 0.275,
  RM: 0.38,
  RHO_G: 0.3464,
  TOP_G: 1.23,
  BOT_G: 0.93,
  PIPE_LEN: 1.87574,
  T25: Math.tan((25 * Math.PI) / 180)
};

/** 안내 날개 윤곽 [Δφ rad, y] — 위 끝 수직, 아래 끝 60° 눕힘 */
export const GUIDE: [number, number][] = [
  [0.0, 1.23],
  [0.00499, 1.1938],
  [0.01992, 1.158],
  [0.04462, 1.123],
  [0.07881, 1.0891],
  [0.12213, 1.0568],
  [0.1741, 1.0264],
  [0.23415, 0.9982],
  [0.30162, 0.9726],
  [0.37578, 0.9497],
  [0.4558, 0.93]
];

/** 바퀴 버킷 윤곽 [Δφ rad, y] — ")" 꼴 */
export const RUNNER: [number, number][] = [
  [0.0, 0.92],
  [0.05036, 0.8937],
  [0.09058, 0.8649],
  [0.11988, 0.8343],
  [0.1377, 0.8025],
  [0.14367, 0.77],
  [0.1377, 0.7375],
  [0.11988, 0.7057],
  [0.09058, 0.6751],
  [0.05036, 0.6463],
  [0.0, 0.62]
];

/**
 * 굽은 날개: 윤곽 점 [Δφ, y] 마다 안 반지름 rIn · 바깥 반지름 rOut, 두 옆면 Δφ ± thick/(2r) 의 네 꼭짓점을
 * (r·sin φ, y, r·cos φ) 에 놓고 이웃 점끼리 안·바깥·두 옆면 사각형 + 두 끝 마개로 닫은 덩어리. 축선 원점 기준.
 */
export function curvedBlade436(prof: [number, number][], rIn: number, rOut: number, thick: number): THREE.BufferGeometry {
  const n = prof.length;
  // 점 하나의 네 꼭짓점: 0 = (안, −), 1 = (안, +), 2 = (바깥, +), 3 = (바깥, −)
  const corner = (i: number, c: number): THREE.Vector3 => {
    const [dphi, y] = prof[i]!;
    const r = c < 2 ? rIn : rOut;
    const sign = c === 0 || c === 3 ? -1 : 1;
    const phi = dphi + (sign * thick) / (2 * r);
    return new THREE.Vector3(r * Math.sin(phi), y, r * Math.cos(phi));
  };
  const pos: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, inside: THREE.Vector3): void => {
    // 바깥(inside 에서 멀어지는 쪽)이 앞면이 되게 감는 방향을 맞춘다
    const n1 = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    const mid = new THREE.Vector3().add(a).add(b).add(c).multiplyScalar(1 / 3).sub(inside);
    if (n1.dot(mid) < 0) [b, c] = [c, b];
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, inside: THREE.Vector3): void => {
    tri(a, b, c, inside);
    tri(a, c, d, inside);
  };
  for (let i = 0; i < n - 1; i++) {
    const a = [0, 1, 2, 3].map((c) => corner(i, c));
    const b = [0, 1, 2, 3].map((c) => corner(i + 1, c));
    const ctr = new THREE.Vector3();
    [...a, ...b].forEach((p) => ctr.add(p));
    ctr.multiplyScalar(1 / 8);
    for (let c = 0; c < 4; c++) {
      const c2 = (c + 1) % 4;
      quad(a[c]!, a[c2]!, b[c2]!, b[c]!, ctr);
    }
  }
  // 두 끝 마개: 이웃 점 쪽이 안
  const cap = (i: number, j: number): void => {
    const a = [0, 1, 2, 3].map((c) => corner(i, c));
    const inside = new THREE.Vector3();
    [0, 1, 2, 3].forEach((c) => inside.add(corner(j, c)));
    inside.multiplyScalar(0.25);
    quad(a[0]!, a[1]!, a[2]!, a[3]!, inside);
  };
  cap(0, 1);
  cap(n - 1, n - 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/** 흐름 화살표: CatmullRom 관 + 끝 접선 방향 원뿔(r 0.04, 길이 0.10). layer 1 · noAO */
export function flowArrow436(points: THREE.Vector3[], color: number, r = 0.015): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0 });
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, r, 8, false), mat);
  g.add(tube);
  const end = curve.getPoint(1);
  const tan = curve.getTangent(1).normalize();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 16), mat);
  cone.position.copy(end).addScaledVector(tan, -0.02);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  g.add(cone);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  return g;
}

const frac = (x: number): number => x - Math.floor(x);

function dphiGuide(y: number): number {
  const K = K436;
  if (y >= K.TOP_G) return 0;
  if (y <= K.BOT_G) return GUIDE[GUIDE.length - 1]![0];
  const u = Math.asin((K.TOP_G - y) / K.RHO_G);
  return (K.RHO_G * (1 - Math.cos(u))) / K.RM;
}

export const CASING_LANES = [0, 1, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15];
export const N_CASING = CASING_LANES.length * 5; // 70
export const N_PIPE = 21;

export interface State436 {
  theta: number;
  dots: THREE.Vector3[];
}

/** 시간 t(초) 만의 닫힌 식 */
export function state436(t: number): State436 {
  const K = K436;
  const dots: THREE.Vector3[] = [];
  for (const i of CASING_LANES) {
    for (let j = 0; j < 5; j++) {
      const y = 2.2 - 2.0 * frac(j / 5 + i / 16 + t / 4.0);
      const phi = (i * 22.5 + 11.25) * (Math.PI / 180) + dphiGuide(y);
      dots.push(new THREE.Vector3(K.AX + K.RM * Math.sin(phi), y, K.ZC + K.RM * Math.cos(phi)));
    }
  }
  for (let k = 0; k < 3; k++) {
    const zk = [0.2, 0.275, 0.35][k]!;
    for (let j = 0; j < 7; j++) {
      const s = frac(j / 7 + k / 21 + (0.5 * t) / K.PIPE_LEN) * K.PIPE_LEN;
      dots.push(new THREE.Vector3(1.65 - 0.906308 * s, 2.8367 - 0.422618 * s, zk));
    }
  }
  return { theta: (Math.PI / 2) * t, dots };
}
