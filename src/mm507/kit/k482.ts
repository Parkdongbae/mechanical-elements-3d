// 482 가스 압력 조절기 전용 키트 — 홈이 난 원통 벽(skirt482)·위 홈 테 길(archTube482)·꺾은선 길 자리(along482)·흐름 화살표(flowArrow482)·닫힌 식 운동(state482)
// 설계표 docs/mm507-sheets/482.md 의 식 그대로. 본관 압력 m(t) 하나만 시간표, 나머지는 모두 m 의 식.
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { setMM } from './mm';

export type V2 = [number, number];

const RAD = Math.PI / 180;
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const ease = (s: number): number => s - Math.sin(2 * Math.PI * s) / (2 * Math.PI);

// ───────────── 닫힌 식 ─────────────

/** 본관 압력 m(t) (0 ~ 1) — 주기 12 초 */
export function m482(t: number): number {
  const tc = mod(t, 12);
  if (tc < 2) return 0.15;
  if (tc < 5) return 0.15 + 0.85 * ease((tc - 2) / 3);
  if (tc < 7) return 1;
  if (tc < 10) return 1 - 0.85 * ease((tc - 7) / 3);
  return 0.15;
}

/** 아치 홈(위가 반지름 0.10 반원)의 열린 넓이를 틈 gap 에서 기준(틈 0.22)의 퍼센트로 */
export function notchArea482(gap: number): number {
  const r = 0.1;
  const g = Math.max(0, gap);
  const a = g < r ? r * r * Math.acos((r - g) / r) - (r - g) * Math.sqrt(Math.max(0, 2 * r * g - g * g)) : 0.005 * Math.PI + 0.2 * (g - r);
  return (a / 0.0397) * 100;
}

export interface State482 {
  m: number;
  /** 컵이 떠오른 높이(= 밸브가 내려간 높이) */
  s: number;
  /** 지렛대 각(rad, + 는 오른쪽이 높음) */
  alpha: number;
  /** 홈의 열린 틈 */
  gap: number;
  /** 홈의 열린 넓이(틈 0.22 일 때 100) */
  area: number;
}

export function state482(t: number): State482 {
  const m = m482(t);
  const s = 0.18 * m;
  const alpha = Math.atan((0.09 - s) / 0.3);
  const gap = 0.22 - s;
  return { m, s, alpha, gap, area: notchArea482(gap) };
}

// ───────────── 꺾은선 길 ─────────────

/** 꺾은선 길이의 f(0 ~ 1) 몫 자리 */
export function along482(path: V2[], f: number): V2 {
  const n = path.length;
  let total = 0;
  const seg: number[] = [];
  for (let i = 1; i < n; i++) {
    const l = Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
    seg.push(l);
    total += l;
  }
  let d = Math.min(1, Math.max(0, f)) * total;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i]! || i === seg.length - 1) {
      const u = seg[i]! > 0 ? Math.min(1, d / seg[i]!) : 0;
      const a = path[i]!;
      const b = path[i + 1]!;
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    }
    d -= seg[i]!;
  }
  return path[n - 1]!;
}

// ───────────── 홈이 난 원통 벽 ─────────────

export interface Skirt482 {
  rIn: number;
  rOut: number;
  yTop: number;
  yLow: number;
  yLip: number;
  half: number;
  notches: number[];
  from: number;
  to: number;
}

/**
 * 축이 y 인 얇은 원통 벽. 방위 ψ(도): 점 = (r·cos ψ, y, −r·sin ψ) — 오른쪽 +x 에서 뒤쪽(−z)으로 잰다.
 * 아래 끝 yb(ψ): 가장 가까운 홈 가운데와의 둘레 길이 w = rOut·|Δψ| 가 half 보다 작으면 yLip − half + √(half² − w²), 아니면 yLow.
 */
export function skirt482(o: Skirt482): THREE.BufferGeometry {
  const { rIn, rOut, yTop, yLow, yLip, half, notches, from, to } = o;
  const full = to - from >= 360 - 1e-9;
  const yb = (psi: number): number => {
    let w = Infinity;
    for (const c of notches) {
      let d = mod(psi - c + 180, 360) - 180;
      d = Math.abs(d) * RAD;
      w = Math.min(w, rOut * d);
    }
    return w < half ? yLip - half + Math.sqrt(Math.max(0, half * half - w * w)) : yLow;
  };

  // 방위 표본: 1° 격자 + 홈 옆(w = half)의 바로 안팎 두 점
  const set = new Set<number>();
  const key = (x: number): number => Math.round(x * 1e4) / 1e4;
  const nSeg = Math.max(1, Math.ceil(to - from));
  for (let i = 0; i <= nSeg; i++) set.add(key(from + ((to - from) * i) / nSeg));
  const eps = 0.04;
  const edgeDeg = (half / rOut) / RAD;
  for (const c of notches) {
    for (let k = -2; k <= 2; k++) {
      for (const sgn of [-1, 1]) {
        const e = c + k * 360 + sgn * edgeDeg;
        for (const d of [-eps, eps]) {
          const p = e + d;
          if (p > from + 1e-6 && p < to - 1e-6) set.add(key(p));
        }
      }
    }
  }
  const psis = Array.from(set).sort((a, b) => a - b);
  // 홈 옆 바로 안팎: 안쪽 점은 yLip − half 쪽(아치 시작), 바깥 점은 yLow — yb 가 바로 처리한다
  const n = psis.length;

  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  const P = (r: number, y: number, psi: number): THREE.Vector3 => new THREE.Vector3(r * Math.cos(psi * RAD), y, -r * Math.sin(psi * RAD));
  const hdir = (psi: number): THREE.Vector3 => new THREE.Vector3(-Math.sin(psi * RAD), 0, -Math.cos(psi * RAD));
  const radial = (psi: number): THREE.Vector3 => new THREE.Vector3(Math.cos(psi * RAD), 0, -Math.sin(psi * RAD));

  /** 네 점 a,b,c,d (둘레 순서)로 면 하나. 법선이 expect 쪽이 되게 감는다 */
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, expect: THREE.Vector3): void => {
    const nn = new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(b, a), new THREE.Vector3().subVectors(c, a));
    const nn2 = new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(c, a), new THREE.Vector3().subVectors(d, a));
    nn.add(nn2);
    const base = pos.length / 3;
    const pts = nn.dot(expect) >= 0 ? [a, b, c, d] : [a, d, c, b];
    for (const p of pts) {
      pos.push(p.x, p.y, p.z);
      nrm.push(0, 0, 0);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const m = full ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const p0 = psis[i]!;
    const p1 = full && i === n - 1 ? psis[0]! + 360 : psis[i + 1]!;
    const b0 = yb(p0);
    const b1 = yb(p1);
    const pm = (p0 + p1) / 2;
    // 바깥·안쪽 벽
    quad(P(rOut, b0, p0), P(rOut, b1, p1), P(rOut, yTop, p1), P(rOut, yTop, p0), radial(pm));
    quad(P(rIn, b0, p0), P(rIn, b1, p1), P(rIn, yTop, p1), P(rIn, yTop, p0), radial(pm).negate());
    // 위 테
    quad(P(rIn, yTop, p0), P(rOut, yTop, p0), P(rOut, yTop, p1), P(rIn, yTop, p1), new THREE.Vector3(0, 1, 0));
    // 아래 테 — 옆선 곧음은 바로 안팎 두 점이 만든다. 바깥 법선: 둘레 쪽 h·Δy − y·Δs
    const ds = rOut * (p1 - p0) * RAD;
    const dy = b1 - b0;
    const ex = hdir(pm).multiplyScalar(dy).add(new THREE.Vector3(0, -ds, 0));
    quad(P(rIn, b0, p0), P(rOut, b0, p0), P(rOut, b1, p1), P(rIn, b1, p1), ex);
  }
  if (!full) {
    const capEnd = (psi: number, sign: number): void => {
      const b = yb(psi);
      quad(P(rIn, b, psi), P(rOut, b, psi), P(rOut, yTop, psi), P(rIn, yTop, psi), hdir(psi).multiplyScalar(sign));
    };
    capEnd(from, -1);
    capEnd(to, 1);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * 위 홈 테 길(아래 y0, 반원 가운데 yc − half)을 반지름 r 원통에 감은 관 r 0.010.
 * 길: (−half, y0) → 곧게 위로 (−half, yc − half) → 반지름 half 반원(꼭대기 yc) → (half, yc − half) → (half, y0).
 * 가로 값 w 는 둘레 길이라 ψ = psi0 + w / r (rad). psi0 는 도.
 */
export function archTube482(psi0: number, r: number, half: number, y0: number, yc: number): THREE.BufferGeometry {
  const pts2: V2[] = [];
  const yS = yc - half;
  const step = 0.02;
  for (let y = y0; y < yS - 1e-9; y += step) pts2.push([-half, y]);
  const na = 24;
  for (let k = 0; k <= na; k++) {
    const a = Math.PI - (Math.PI * k) / na;
    pts2.push([half * Math.cos(a), yS + half * Math.sin(a)]);
  }
  for (let y = yS - step; y > y0 + 1e-9; y -= step) pts2.push([half, y]);
  pts2.push([half, y0]);
  const base = psi0 * RAD;
  const pts = pts2.map(([w, y]) => {
    const psi = base + w / r;
    return new THREE.Vector3(r * Math.cos(psi), y, -r * Math.sin(psi));
  });
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0);
  return new THREE.TubeGeometry(curve, 220, 0.01, 8, false);
}

// ───────────── 흐름 화살표 ─────────────

/** 진짜 화살표(kind 'arrow') — 관 r 0.015 + 원뿔(r 0.045, 길이 0.11) */
export function flowArrow482(points: THREE.Vector3[], color: number): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  const mat = glow(color, 0.9);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.015, 8, false), mat));
  const end = curve.getPoint(1);
  const tan = curve.getTangent(1).normalize();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 16), mat);
  cone.position.copy(end).addScaledVector(tan, -0.055);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  g.add(cone);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(g, { kind: 'arrow' });
  return g;
}
