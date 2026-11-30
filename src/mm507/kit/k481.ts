// 481 습식 가스 계량기 전용 키트 — 굽은 칸막이 띠, 칸막이 가운데 선, 씨앗 점, 꺾은선 위 자리, 회전 화살표, 상태 함수
// 설계표 docs/mm507-sheets/481.md
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { mesh, type V2 } from '../../models/parts/geom';
import { setMM } from './mm';

const DEG = Math.PI / 180;

/** 꺾은선을 두께 thick 띠로 — 각 점에서 앞뒤 변 법선의 이등분 방향으로 ±thick/2 ÷ cos(반각), 끝점은 법선 방향 */
export function ribbon481(pts: V2[], thick: number): THREE.Shape {
  const n = pts.length;
  const nrm = (a: V2, b: V2): V2 => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const L = Math.hypot(dx, dy) || 1;
    return [-dy / L, dx / L];
  };
  const left: V2[] = [];
  const right: V2[] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    let off: V2;
    if (i === 0) {
      const m = nrm(p, pts[1]!);
      off = [(m[0] * thick) / 2, (m[1] * thick) / 2];
    } else if (i === n - 1) {
      const m = nrm(pts[i - 1]!, p);
      off = [(m[0] * thick) / 2, (m[1] * thick) / 2];
    } else {
      const a = nrm(pts[i - 1]!, p);
      const b = nrm(p, pts[i + 1]!);
      let mx = a[0] + b[0];
      let my = a[1] + b[1];
      const ml = Math.hypot(mx, my) || 1;
      mx /= ml;
      my /= ml;
      const c = Math.max(0.2, mx * a[0] + my * a[1]);
      off = [(mx * thick) / 2 / c, (my * thick) / 2 / c];
    }
    left.push([p[0] + off[0], p[1] + off[1]]);
    right.push([p[0] - off[0], p[1] - off[1]]);
  }
  const s = new THREE.Shape();
  const all = left.concat(right.reverse());
  all.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

/** 칸막이 가운데 선 40 점(굽은 끝 10, 모서리 1, 턱 6, 바깥 단 1, 테 22) — 드럼 좌표, 칸 0 */
export const PART481: V2[] = (() => {
  const out: V2[] = [];
  const pol = (r: number, deg: number): V2 => [r * Math.cos(deg * DEG), r * Math.sin(deg * DEG)];
  for (let i = 0; i < 10; i++) {
    const phi = 156 - 9 * i;
    const u = (156 - phi) / 81;
    const rho = 0.34 - 0.0422 * u + 0.0956 * u * u;
    out.push(pol(rho, phi));
  }
  const ac = Math.asin(0.38 / 1.0) / DEG;
  out.push([1.0 * Math.cos(ac * DEG), 0.38]);
  for (let i = 1; i <= 6; i++) out.push(pol(1.0, ac + ((-3 - ac) * i) / 6));
  out.push(pol(1.1, -5));
  for (let i = 1; i <= 22; i++) out.push(pol(1.1, -5 - 3.5 * i));
  return out;
})();

/** 칸 속 가스 씨앗 54 쌍(칸 0 좌표) */
export const SEED481: number[] = [
  0.617, -0.6, 0.737, 0.053, 0.497, -0.763, 0.976, -0.273, 0.438, -0.545, 0.916, -0.055, 0.797, -0.382, 0.557, 0.108, 0.647, 0.271, 0.408, -0.98,
  0.886, -0.491, 0.527, -0.327, 0.707, -0.164, 0.467, 0.326, 0.827, -0.092, 0.632, -0.745, 0.871, 0.235, 0.273, -1.017, 0.752, -0.527, 0.512, -0.037,
  0.692, 0.126, 0.452, -0.69, 0.931, -0.2, 0.333, 0.289, 0.572, -0.473, 0.662, -0.309, 0.423, 0.18, 0.782, 0.344, 0.482, -0.4, 0.961, 0.09,
  0.841, -0.237, 0.602, 0.253, 0.625, -0.019, 0.864, -0.346, 0.744, -0.672, 0.505, -0.182, 0.684, -0.454, 0.445, 0.035, 0.804, 0.199, 0.565, -0.618,
  1.043, -0.128, 0.415, -0.593, 0.894, -0.104, 0.774, -0.43, 0.535, 0.06, 0.714, 0.223, 0.595, -0.376, 0.639, -0.213, 0.4, 0.277, 0.759, 0.005,
  0.52, -0.811, 0.999, -0.321, 0.699, -0.648, 0.46, -0.158
];

/** 꺾은선 길이의 f 몫(0~1) 자리와 그 점이 든 구간 번호 */
export function along481(path: V2[], f: number): V2 {
  return alongSeg481(path, f).p;
}

export function alongSeg481(path: V2[], f: number): { p: V2; seg: number } {
  const lens: number[] = [];
  let total = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const L = Math.hypot(path[i + 1]![0] - path[i]![0], path[i + 1]![1] - path[i]![1]);
    lens.push(L);
    total += L;
  }
  let d = Math.min(Math.max(f, 0), 1) * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i]! || i === lens.length - 1) {
      const s = lens[i]! > 0 ? Math.min(d / lens[i]!, 1) : 0;
      const a = path[i]!;
      const b = path[i + 1]!;
      return { p: [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s], seg: i };
    }
    d -= lens[i]!;
  }
  return { p: path[0]!, seg: 0 };
}

/** 빨간 회전 화살표 — CatmullRom 관(r 0.015) + 끝 접선 방향 원뿔(r 0.045, 길이 0.11), kind 'arrow' */
export function flowArrow481(points: THREE.Vector3[], color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(color, 0.9);
  const curve = new THREE.CatmullRomCurve3(points);
  g.add(mesh(new THREE.TubeGeometry(curve, 48, 0.015, 12, false), mat));
  const end = points[points.length - 1]!;
  const tan = curve.getTangent(1).normalize();
  const head = new THREE.ConeGeometry(0.045, 0.11, 18);
  head.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan));
  head.translate(end.x + tan.x * 0.055, end.y + tan.y * 0.055, end.z + tan.z * 0.055);
  g.add(mesh(head, mat));
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(g, { kind: 'arrow' });
  return g;
}

export interface State481 {
  /** 드럼 각(도, 풀어 쓴 값) */
  theta: number;
  /** 칸 k 의 각(도, 0~360) */
  A: number[];
  /** 받는 칸의 각(−28° ~ 62°) */
  Ahat: number;
  /** 지나간 칸 수 */
  N: number;
}

export function state481(t: number): State481 {
  const theta = 30 * t;
  const A = [0, 1, 2, 3].map((k) => (((theta + 90 * k) % 360) + 360) % 360);
  const Ahat = ((((theta + 28) % 90) + 90) % 90) - 28;
  const N = Math.max(0, Math.floor((30 * t + 8.9) / 90));
  return { theta, A, Ahat, N };
}
