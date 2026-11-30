// 456 캐리의 회전 펌프 전용 키트 — 피스톤 나온 길이 e(a)·캠 홈 법선 옮김·네 윤곽(벽 둘·바깥·물)·입자 경로·흐름 화살표·상태
// 설계표 docs/mm507-sheets/456.md 의 치수·식 그대로. 좌표는 몸체 그룹 (u, v) — 축 중심 O 가 원점.
import * as THREE from 'three';
import { circlePath, extrude, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { glow } from '../../models/materials';
import { setMM } from './mm';

const DEG = Math.PI / 180;

export const K456 = {
  O: [-0.35, 1.84] as V2, // 축 중심(세계)
  H: 0.196, // 피스톤이 드나드는 길이
  R0: 0.32, // 캠 홈 중심선 최소 반지름
  G: [1.37, 1.05] as V2, // 거위목 중심(몸체 좌표)
  PERIOD: 12, // 입자 되풀이(초)
  PHASE: 0.1244, // 입자 위상(피스톤 사이로 들어오게)
} as const;

/** P(r, a°) */
export const P456 = (r: number, aDeg: number): V2 => [r * Math.cos(aDeg * DEG), r * Math.sin(aDeg * DEG)];

/** 호(r, a0 → a1) 점열, 0.5° 이하 간격, 중심 c */
export function arc456(r: number, a0: number, a1: number, c: V2 = [0, 0]): V2[] {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.5));
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
  }
  return out;
}

/** 이웃한 같은 점 지우기(호 끝과 다음 호 시작이 겹침) */
function dedupe(pts: V2[]): V2[] {
  const out: V2[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (q === undefined || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-9) out.push(p);
  }
  const f = out[0]!;
  const l = out[out.length - 1]!;
  if (out.length > 1 && Math.hypot(f[0] - l[0], f[1] - l[1]) < 1e-9) out.pop();
  return out;
}

/** e(a): 피스톤이 나온 길이(a 는 도, 아무 값) */
export function e456(aDeg: number): number {
  const a = ((((aDeg + 180) % 360) + 360) % 360) - 180;
  const h = K456.H;
  if (a >= -105 && a <= -75) return 0;
  if (a > -75 && a < -35) return (h * (1 - Math.cos((Math.PI * (a + 75)) / 40))) / 2;
  if (a > -145 && a < -105) return (h * (1 - Math.cos((Math.PI * (-105 - a)) / 40))) / 2;
  return h;
}

/** 캠 홈 중심선 반지름 ρ(a) = 피스톤 핀 중심의 반지름 */
export const rho456 = (aDeg: number): number => K456.R0 + e456(aDeg);

/** 중심선 C(a) 를 법선으로 d 만큼 옮긴 1440 점(a 를 0.25° 씩). d > 0 이 바깥 */
export function camOffset456(d: number): V2[] {
  const out: V2[] = [];
  const de = (a: number): number => (e456(a + 0.01) - e456(a - 0.01)) / (0.02 * DEG);
  for (let i = 0; i < 1440; i++) {
    const a = i * 0.25;
    const r = rho456(a);
    const dr = de(a);
    const c = Math.cos(a * DEG);
    const s = Math.sin(a * DEG);
    const tx = dr * c - r * s;
    const ty = dr * s + r * c;
    const L = Math.hypot(tx, ty);
    out.push([r * c + (d * ty) / L, r * s - (d * tx) / L]);
  }
  return out;
}

/** 네 윤곽 — 벽 1·벽 2·바깥(뒤판·앞 유리, 축 구멍 포함)·물 몸체(드럼 구멍 포함) */
export function bodyShapes456(): { wall1: THREE.Shape; wall2: THREE.Shape; outline: THREE.Shape; water: THREE.Shape } {
  const G = K456.G;
  const xL = 1.05 * Math.cos(-122 * DEG);
  const yL = 1.05 * Math.sin(-122 * DEG);
  const B = -1.5;
  const aHigh = Math.atan2(Math.sqrt(1.05 * 1.05 - 1), 1) / DEG; // 17.75°
  const aLow = 234.72;
  const yH = Math.sqrt(1.05 * 1.05 - 1); // 0.3202

  const w1: V2[] = [[-0.6064, B], [-0.5564, B], [xL, yL], ...arc456(0.95, -122, -418), ...arc456(1.05, -58, 0), [1.05, 1.05], ...arc456(0.32, 180, 0, G), [1.69, 0.9], [1.74, 0.9], ...arc456(0.37, 0, 180, G), [1.0, yH], ...arc456(1.05, aHigh, aLow)];

  const w2: V2[] = [[-0.2003, B], [-0.1503, B], ...arc456(1.32, -96.54, 0), [1.32, 1.05], ...arc456(0.05, 180, 0, G), [1.42, 0.9], [1.47, 0.9], ...arc456(0.1, 0, 180, G), ...arc456(1.27, 0, -79), ...arc456(0.754, -79, -101), [-0.2003, -1.0307]];

  const out: V2[] = [[-0.6064, B], [-0.1503, B], ...arc456(1.32, -96.54, 0), [1.32, 1.05], ...arc456(0.05, 180, 0, G), [1.42, 0.9], [1.74, 0.9], ...arc456(0.37, 0, 180, G), [1.0, yH], ...arc456(1.05, aHigh, aLow)];

  const wt: V2[] = [[-0.5564, B], [-0.2003, B], [-0.2003, -1.0307], ...arc456(0.754, -101, -79), ...arc456(1.27, -79, 0), [1.27, 1.05], ...arc456(0.1, 180, 0, G), [1.47, 0.9], [1.69, 0.9], ...arc456(0.32, 0, 180, G), [1.05, 1.05], ...arc456(1.05, 0, -58), ...arc456(0.95, -58, 238), [xL, yL]];

  const outline = shapeFrom(dedupe(out));
  outline.holes.push(circlePath(0, 0, 0.062));
  const water = shapeFrom(dedupe(wt));
  water.holes.push(circlePath(0, 0, 0.752));
  return { wall1: shapeFrom(dedupe(w1)), wall2: shapeFrom(dedupe(w2)), outline, water };
}

/** Shape 를 z0 ~ z1 로 압출 */
export function zExt456(shape: THREE.Shape | THREE.Shape[], z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

// ── 물 입자 경로 ──
const PF0: V2 = [-0.378, -1.46];
const PF1: V2 = [-0.378, -1.0];
const PA_IN = -111.5;
const PA_OUT = -68.5;
const PF2 = P456(0.85, PA_IN);
const PM0 = P456(0.85, PA_OUT);
const PM1 = P456(1.16, -62);
const VF = 0.5;
export const VD = 0.81;
const L0 = Math.hypot(PF1[0] - PF0[0], PF1[1] - PF0[1]);
const L0b = Math.hypot(PF2[0] - PF1[0], PF2[1] - PF1[1]);
const TF = (L0 + L0b) / VF; // 1.3589
const TC = (360 - (PA_OUT - PA_IN)) / 60; // 5.2833
const LD1 = Math.hypot(PM1[0] - PM0[0], PM1[1] - PM0[1]);
const LD2 = 1.16 * 62 * DEG;
const LD3 = 1.05;
const LD4 = 0.21 * Math.PI;
const LD5 = 0.15;
const TD = (LD1 + LD2 + LD3 + LD4 + LD5) / VD; // 4.2528
export const TFALL = (-VD + Math.sqrt(VD * VD + 19.6 * (0.9 - -1.09))) / 9.8; // 0.56

/** 지난 시간 τ(초)에서 입자의 (u, v). 숨김이면 null */
export function flowPos456(tau: number): V2 | null {
  if (tau < 0) return null;
  if (tau < TF) {
    const d = tau * VF;
    if (d < L0) return [PF0[0], PF0[1] + (d / L0) * (PF1[1] - PF0[1])];
    const u = (d - L0) / L0b;
    return [PF1[0] + u * (PF2[0] - PF1[0]), PF1[1] + u * (PF2[1] - PF1[1])];
  }
  let s = tau - TF;
  if (s < TC) return P456(0.85, PA_IN - 60 * s);
  s -= TC;
  if (s < TD) {
    let d = VD * s;
    if (d < LD1) {
      const u = d / LD1;
      return [PM0[0] + u * (PM1[0] - PM0[0]), PM0[1] + u * (PM1[1] - PM0[1])];
    }
    d -= LD1;
    if (d < LD2) return P456(1.16, -62 + (d / 1.16) / DEG);
    d -= LD2;
    if (d < LD3) return [1.16, d];
    d -= LD3;
    if (d < LD4) {
      const a = Math.PI - d / 0.21;
      return [K456.G[0] + 0.21 * Math.cos(a), K456.G[1] + 0.21 * Math.sin(a)];
    }
    d -= LD4;
    return [1.58, 1.05 - d];
  }
  s -= TD;
  if (s < TFALL) return [1.58, 0.9 - VD * s - 4.9 * s * s];
  return null;
}

/** 흐름 화살표 — 점열을 따르는 관 r 0.015 + 끝 원뿔(몸체 그룹 좌표, z 는 호출한 쪽이 정함) */
export function flowArrow456(points: V2[], z: number, color: number): THREE.Group {
  const g = new THREE.Group();
  const pts3 = points.map((p) => new THREE.Vector3(p[0], p[1], z));
  const curve = pts3.length === 2 ? new THREE.LineCurve3(pts3[0]!, pts3[1]!) : new THREE.CatmullRomCurve3(pts3, false, 'centripetal');
  const n = pts3.length === 2 ? 2 : pts3.length * 2;
  const tube = mesh(new THREE.TubeGeometry(curve, n, 0.015, 8, false), glow(color, 0.9));
  tube.castShadow = false;
  g.add(tube);
  const e = pts3[pts3.length - 1]!;
  const q = pts3[pts3.length - 2]!;
  const dir = new THREE.Vector3().subVectors(e, q).normalize();
  const cone = mesh(new THREE.ConeGeometry(0.04, 0.1, 12), glow(color, 0.9));
  cone.castShadow = false;
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  cone.position.copy(e).addScaledVector(dir, 0.04);
  g.add(cone);
  setMM(g, { kind: 'arrow' });
  return g;
}

export interface State456 {
  a1: number;
  a2: number;
  e1: number;
  e2: number;
  rho1: number;
  rho2: number;
}

/** 시간 t(초)만의 함수 — 드럼 각과 두 피스톤 */
export function state456(t: number): State456 {
  const a1 = 60 - 60 * t;
  const a2 = a1 + 180;
  return { a1, a2, e1: e456(a1), e2: e456(a2), rho1: rho456(a1), rho2: rho456(a2) };
}
