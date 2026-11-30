// 336 선박 측면 레버 평행 운동 배열 전용 키트 — 상수·닫힌 식 운동(state336)·테이퍼 윤곽·링크·핀·실린더·z 축 도우미
// 설계표 docs/mm507-sheets/336.md 의 치수·식 그대로(336.md 「키트 추가」 절). k340 도 여기 도우미를 가져다 쓴다.
import * as THREE from 'three';
import { castIron, bronze, ghost, steel } from '../../models/materials';
import { circlePath, extrude, hexPrism, lathe, mesh, rodProfile, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';

export const K336 = {
  O: [-1.09, 1.11] as V2, // 측면 레버 축
  OQ: 0.8, // 레버 위 Q 까지
  OE: 2.0, // 레버 위 E 까지
  H: 2.0, // 세로 막대·측면 막대 길이
  F: [0.27, 3.125] as V2, // 흔들 축
  RF: 0.605, // 반지름 팔
  PC: 1.2, // 평행 막대
  X0: 0.8665, // 십자머리·피스톤 막대·실린더 축 x
  PHI0: -0.20944,
  AMP: 0.139626,
  PERIOD: 6,
  ZC: 0.08 // 실린더 축 z
};

export interface State336 {
  phi: number; // 레버 각
  Q: V2;
  E: V2;
  P: V2;
  C: V2;
  psi: number; // 흔들 축 팔 각
  beta: number; // 세로 막대·측면 막대 각
}

/** t(초) → 자세. 레버 각만 시간표, 나머지는 원–원 교점 닫힌 식 */
export function state336(t: number): State336 {
  const phi = K336.PHI0 + K336.AMP * Math.sin((2 * Math.PI * t) / K336.PERIOD);
  const ux = Math.cos(phi);
  const uy = Math.sin(phi);
  const Q: V2 = [K336.O[0] + K336.OQ * ux, K336.O[1] + K336.OQ * uy];
  const E: V2 = [K336.O[0] + K336.OE * ux, K336.O[1] + K336.OE * uy];
  // P = 원 (F, RF) 과 원 (Q, H) 의 교점 중 x 가 작은 쪽
  const wx = Q[0] - K336.F[0];
  const wy = Q[1] - K336.F[1];
  const d = Math.hypot(wx, wy);
  const a = (K336.RF * K336.RF - K336.H * K336.H + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, K336.RF * K336.RF - a * a));
  const mx = K336.F[0] + (a * wx) / d;
  const my = K336.F[1] + (a * wy) / d;
  const nx = -wy / d;
  const ny = wx / d;
  const P: V2 = [mx - h * nx, my - h * ny];
  const C: V2 = [P[0] + (E[0] - Q[0]), P[1] + (E[1] - Q[1])];
  const psi = Math.atan2(P[1] - K336.F[1], P[0] - K336.F[0]);
  const beta = Math.atan2(P[1] - Q[1], P[0] - Q[0]);
  return { phi, Q, E, P, C, psi, beta };
}

// ───────────── 윤곽 ─────────────

/** 두 원(원점 r0, (L,0) r1)을 바깥 접선으로 이은 윤곽 점 */
export function taperArm336(L: number, r0: number, r1: number, n = 16): V2[] {
  const al = Math.acos((r0 - r1) / L);
  const pts: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = -al + (2 * al * i) / n;
    pts.push([L + r1 * Math.cos(a), r1 * Math.sin(a)]);
  }
  for (let i = 0; i <= 2 * n; i++) {
    const a = al + ((2 * Math.PI - 2 * al) * i) / (2 * n);
    pts.push([r0 * Math.cos(a), r0 * Math.sin(a)]);
  }
  return pts;
}

/** 이중 테이퍼 윤곽(원점 중심 큰 원 rc, 오른쪽 끝 (LR,0) 작은 원 rR, 왼쪽 끝 (−LL,0) 작은 원 rL) */
export function doubleTaper(LR: number, rR: number, LL: number, rL: number, rc: number): V2[] {
  const aR = Math.acos((rc - rR) / LR);
  const aL = Math.acos((rc - rL) / LL);
  const pts: V2[] = [];
  const arc = (cx: number, r: number, a0: number, a1: number, n: number): void => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([cx + r * Math.cos(a), r * Math.sin(a)]);
    }
  };
  arc(LR, rR, -aR, aR, 16);
  arc(0, rc, aR, Math.PI - aL, 4);
  arc(-LL, rL, Math.PI - aL, Math.PI + aL, 16);
  arc(0, rc, Math.PI + aL, 2 * Math.PI - aR, 4);
  return pts;
}

/** 링크: 양끝 둥근 막대(반폭 0.08) + 구멍 둘 0.027 */
export function link336(L: number): THREE.Shape {
  const s = stadiumShape(0, 0, L, 0, 0.08);
  s.holes.push(circlePath(0, 0, 0.027), circlePath(L, 0, 0.027));
  return s;
}

// ───────────── z 축 도우미 ─────────────

/** 모양을 z0~z1 깊이로 압출 */
export function zExt(shape: THREE.Shape | THREE.Shape[], z0: number, z1: number, c = 0, seg = 24): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, seg);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** z 축 둘레 원통(깊이 z0~z1) */
export function zRod(r: number, z0: number, z1: number, c0 = 0, c1 = 0, segs = 40): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, z0, z1, c0, c1), segs);
  g.rotateX(Math.PI / 2);
  return g;
}

/** z 축 둘레 관 */
export function zTube(rIn: number, rOut: number, z0: number, z1: number, c = 0, segs = 48): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1, c), segs);
  g.rotateX(Math.PI / 2);
  return g;
}

/** 육각 너트·머리 — 축 = z, 깊이 z0~z1 */
export function zHex(af: number, z0: number, z1: number, bore = 0): THREE.BufferGeometry {
  const g = hexPrism(af, z1 - z0, true, true, bore);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 점 열의 연속 중복을 지운다 */
export function dedupe(pts: V2[]): V2[] {
  const out: V2[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-9) out.push(p);
  }
  const f = out[0]!;
  const l = out[out.length - 1]!;
  if (out.length > 1 && Math.hypot(f[0] - l[0], f[1] - l[1]) <= 1e-9) out.pop();
  return out;
}

/** 아래가 넓고 위가 반원인 기둥 윤곽: 아래 두 점 + 위 반원(중심 c, 반지름 r, 오른쪽 아래 점 (xr, yc)) */
export function postShape(xl0: number, xr0: number, y0: number, cx: number, cy: number, r: number, xr: number): THREE.Shape {
  const pts: V2[] = [[xl0, y0], [xr0, y0], [xr, cy]];
  for (let i = 0; i <= 12; i++) {
    const a = (Math.PI * i * 15) / 180;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  pts.push([cx - r, cy]);
  const d = dedupe(pts);
  const s = new THREE.Shape();
  d.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

/** 핀: 반지름 0.025 막대 z0~z1 + 너트 z1~z1+0.025 (막대는 너트 속 0.003 앞까지 이어져 구멍이 비지 않음) */
export function pin336(z0: number, z1: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(zRod(0.025, z0, z1 + 0.022, 0, 0, 24), steel()), mesh(zHex(0.05, z1, z1 + 0.025, 0.025), steel()));
  return g;
}

/** 실린더 한 벌(고정): 벽·밑 덮개·위 덮개·누르개. 축 (x, ·, zc), 위 덮개 안쪽 높이 ht. 이름 설계표 그대로 */
export function cylinder336(x: number, zc: number, ht: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, zc);
  const wall = mesh(lathe(tubeProfile(0.27, 0.29, 0.22, ht), 64), ghost(0x9fb4c8, 0.35));
  wall.castShadow = false;
  wall.name = 'cylinder';
  const bottom = mesh(lathe(rodProfile(0.32, 0.18, 0.22, 0, 0.008), 64), castIron());
  bottom.name = 'cylBottom';
  const top = mesh(lathe(tubeProfile(0.032, 0.32, ht, ht + 0.04, 0.008), 64), castIron());
  top.name = 'cylTop';
  const gland = mesh(lathe(tubeProfile(0.032, 0.07, ht + 0.04, ht + 0.12, 0.006), 48), bronze());
  gland.name = 'gland';
  g.add(wall, bottom, top, gland);
  return g;
}
