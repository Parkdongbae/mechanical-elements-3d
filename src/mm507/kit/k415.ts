// 415 딕슨의 방향 바꿈 간헐 회전 래칫 전용 키트 — 상수 K415, 시간표(tau415·eps415), 닫힌 식 바퀴 각(psi415),
// 끈 길이 일정 조건의 걸쇠 각 이분법(pawlAngles415), 끈 경로(cordPath415), 자세(state415), T 꼴 레버·걸쇠·작은 크랭크 형상.
// 설계표 docs/mm507-sheets/415.md 의 치수·식 그대로(면 겹침을 피하려 핀·와셔·허브 고리의 시작 z 를 0.002~0.02 안쪽으로 묻음).
import * as THREE from 'three';
import { brass, castIron, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, merge, mesh, type V2 } from '../../models/parts/geom';
import { zExt, zRod, zTube } from './k336';
import { setMM } from './mm';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

const C0: V2 = [0, 1.7];
const HB0: V2 = [-0.2, 0.02];
const HC0: V2 = [0.2, 0.02];
const R_RIM0 = 1.05;
const R_NOSE0 = 0.035;
const PAWL_L0 = 0.83;
const QE0: V2 = [0, 0.32];
const RHO_E0 = 0.12;
const ATT0 = 0.55;

/** 닿을 때 코 원 중심이 테 안쪽에서 떨어진 반지름(코 반지름 + 틈 0.001 만큼 안쪽) */
const R_CONTACT = R_RIM0 - R_NOSE0 - 0.001;

/** C 걸쇠 닿음 각(라디안): |HC + l·u(φ)| = R_CONTACT 의 해 */
function contactPhiC(): number {
  const k = (R_CONTACT * R_CONTACT - (HC0[0] * HC0[0] + HC0[1] * HC0[1]) - PAWL_L0 * PAWL_L0) / (2 * PAWL_L0);
  const base = Math.atan2(HC0[1], HC0[0]);
  return base + Math.acos(k / Math.hypot(HC0[0], HC0[1]));
}
const PHI_C0 = contactPhiC();
const PHI_B0 = Math.PI - PHI_C0;

const att = (H: V2, phi: number): V2 => [H[0] + ATT0 * Math.cos(phi), H[1] + ATT0 * Math.sin(phi)];
const crankPin = (eps: number): V2 => [QE0[0] + RHO_E0 * Math.cos(eps), QE0[1] + RHO_E0 * Math.sin(eps)];

/** 끈 길이 — ε = 0 에서 B 가 120° 로 팽팽한 길이 */
const CORD_L0 = (() => {
  const a = att(HB0, 120 * DEG);
  const q = crankPin(0);
  return Math.hypot(q[0] - a[0], q[1] - a[1]);
})();

export const K415 = {
  C: C0,
  R_RIM: R_RIM0,
  R_NOSE: R_NOSE0,
  PAWL_L: PAWL_L0,
  HB: HB0,
  HC: HC0,
  PHI_C: PHI_C0,
  PHI_B: PHI_B0,
  QE: QE0,
  RHO_E: RHO_E0,
  ATT: ATT0,
  CORD_L: CORD_L0,
  LAMBDA: 15 * DEG,
  ROD_L: 1.5,
  PIN_A: 0.82,
  SLIDER_Y: 0.88,
  PERIOD: 16,
  POST_B: [-0.55, -0.05] as V2,
  POST_C: [0.55, -0.05] as V2,
  SPRING_AT: 0.3,
  CORD_Z: -0.035,
  SPRING_Z: -0.07
};

// ───────────── 시간표 ─────────────

const wrap16 = (t: number): number => ((t % 16) + 16) % 16;

/** 흔들림 위상 τ — 방향을 바꾸는 동안(u 7~8, 15~16) 멈춤 */
export function tau415(t: number): number {
  const u = wrap16(t);
  if (u <= 7) return u;
  if (u <= 8) return 7;
  if (u <= 15) return u - 1;
  return 14;
}

const smooth = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** 작은 크랭크 E 의 핀 각 — 레버가 멈춘 동안만 반 바퀴 */
export function eps415(t: number): number {
  const u = wrap16(t);
  if (u < 7.1) return 0;
  if (u < 7.9) return Math.PI * smooth((u - 7.1) / 0.8);
  if (u < 15.1) return Math.PI;
  if (u < 15.9) return Math.PI * (1 - smooth((u - 15.1) / 0.8));
  return 0;
}

/** 바퀴 D 각(라디안) — 접촉 규칙의 닫힌 식 */
export function psi415(t: number): number {
  const ta = tau415(t);
  const step = (x: number): number => {
    const n = Math.min(3, Math.floor(x / 2 + 1e-12));
    const f = x - 2 * n;
    return 30 * n + (f <= 1 + 1e-12 ? 15 * (1 - Math.cos(Math.PI * x)) : 30);
  };
  if (ta <= 7) return step(ta) * DEG;
  return (120 - step(ta - 7)) * DEG;
}

// ───────────── 걸쇠 각(끈 길이 일정) ─────────────

export interface PawlAngles415 {
  phiB: number;
  phiC: number;
  contactB: boolean;
  contactC: boolean;
}

/** 크랭크 핀 각 ε → 걸쇠 각. 끈은 스프링이 당겨 늘 팽팽하거나 닿아서 느슨하다 */
export function pawlAngles415(eps: number): PawlAngles415 {
  const Q = crankPin(eps);
  const dist = (H: V2, phi: number): number => {
    const a = att(H, phi);
    return Math.hypot(Q[0] - a[0], Q[1] - a[1]);
  };
  const L = CORD_L0;
  let phiB = PHI_B0;
  let contactB = true;
  if (dist(HB0, PHI_B0) > L) {
    contactB = false;
    let lo = 90 * DEG;
    let hi = PHI_B0;
    for (let i = 0; i < 50; i++) {
      const m = (lo + hi) / 2;
      if (dist(HB0, m) <= L) lo = m;
      else hi = m;
    }
    phiB = lo;
  }
  let phiC = PHI_C0;
  let contactC = true;
  if (dist(HC0, PHI_C0) > L) {
    contactC = false;
    let lo = PHI_C0;
    let hi = 90 * DEG;
    for (let i = 0; i < 50; i++) {
      const m = (lo + hi) / 2;
      if (dist(HC0, m) <= L) hi = m;
      else lo = m;
    }
    phiC = hi;
  }
  return { phiB, phiC, contactB, contactC };
}

/** 끈 경로(레버 로컬 xy): 팽팽하면 곧은 두 점, 느슨하면 아래로 처진 꺾임 한 점이 든 세 점 */
export function cordPath415(Q: V2, A: V2, L: number): V2[] {
  const dx = A[0] - Q[0];
  const dy = A[1] - Q[1];
  const d = Math.hypot(dx, dy);
  if (d >= L - 1e-6) return [Q, A];
  const s = Math.sqrt(Math.max(0, (L / 2) ** 2 - (d / 2) ** 2));
  let nx = dy / d;
  let ny = -dx / d;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  return [Q, [(Q[0] + A[0]) / 2 + s * nx, (Q[1] + A[1]) / 2 + s * ny], A];
}

// ───────────── 자세 ─────────────

export interface State415 {
  t: number;
  tau: number;
  lam: number;
  eps: number;
  psi: number;
  phiB: number;
  phiC: number;
  contactB: boolean;
  contactC: boolean;
  /** E 끈 핀(레버 로컬) */
  Q: V2;
  /** 끈 고리(레버 로컬) */
  AB: V2;
  AC: V2;
  /** 연결 막대 아래 핀 P(세계), 미끄럼 핀 S(세계) */
  P: V2;
  S: V2;
}

export function state415(t: number): State415 {
  const tau = tau415(t);
  const lam = -K415.LAMBDA * Math.cos(Math.PI * tau);
  const eps = eps415(t);
  const { phiB, phiC, contactB, contactC } = pawlAngles415(eps);
  const Q = crankPin(eps);
  const P: V2 = [C0[0] + K415.PIN_A * Math.sin(lam), C0[1] - K415.PIN_A * Math.cos(lam)];
  const dy = K415.SLIDER_Y - P[1];
  const S: V2 = [P[0] + Math.sqrt(K415.ROD_L * K415.ROD_L - dy * dy), K415.SLIDER_Y];
  return { t, tau, lam, eps, psi: psi415(t), phiB, phiC, contactB, contactC, Q, AB: att(HB0, phiB), AC: att(HC0, phiC), P, S };
}

// ───────────── 형상 ─────────────

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

const arcPts = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): V2[] => {
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
};

/** 레버 판 윤곽(로컬, 반시계) */
export function leverOutline415(): V2[] {
  const p: V2[] = [];
  p.push(...arcPts(0, -0.82, 0.07, 180, 360, 12));
  p.push([0.07, -0.24], [0.12, -0.2], [0.56, -0.2], [0.62, -0.17], [0.65, -0.1], [0.64, -0.02], [0.58, -0.05]);
  p.push(...arcPts(0, 0, 0.24, -12, 78, 9));
  p.push([0.05, 0.2348], [0.05, 0.32]);
  p.push(...arcPts(0, 0.32, 0.05, 0, 180, 10));
  p.push([-0.05, 0.2348]);
  p.push(...arcPts(0, 0, 0.24, 102, 192, 9));
  p.push([-0.58, -0.05], [-0.64, -0.02], [-0.65, -0.1], [-0.62, -0.17], [-0.56, -0.2], [-0.12, -0.2], [-0.07, -0.24]);
  return p;
}

export interface Lever415 {
  /** 원점 = 바퀴 축 C, rotation.z = λ */
  group: THREE.Group;
  plate: THREE.Mesh;
}

/** T 꼴 레버 판(황동) + 허브 고리 + 걸쇠 핀 둘 + 아래 핀 + E 핀 + 스프링 기둥 둘 */
export function lever415(): Lever415 {
  const group = new THREE.Group();
  group.name = 'leverA';
  const pts = leverOutline415();
  const shape = new THREE.Shape();
  shape.moveTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i]![0], pts[i]![1]);
  shape.closePath();
  shape.holes.push(circlePath(0, 0, 0.057));
  const plate = named(mesh(zExt(shape, -0.14, -0.1, 0, 12), brass()), 'lever');
  plate.userData.outline = pts;
  const hubRing = named(mesh(zTube(0.056, 0.11, -0.165, -0.135, 0, 48), brass()), 'leverHub');

  const pinGeos: THREE.BufferGeometry[] = [];
  for (const h of [HB0, HC0]) {
    pinGeos.push(zRod(0.016, -0.12, -0.045, 0, 0.002, 20).translate(h[0], h[1], 0));
    pinGeos.push(zRod(0.03, -0.102, -0.09, 0.002, 0, 24).translate(h[0], h[1], 0));
  }
  const pawlPins = named(mesh(merge(pinGeos), steel()), 'pawlPins');

  const lowerPin = named(
    mesh(merge([zRod(0.02, -0.12, 0.07, 0, 0, 24).translate(0, -K415.PIN_A, 0), zRod(0.03, 0.066, 0.075, 0.002, 0.002, 24).translate(0, -K415.PIN_A, 0)]), steel()),
    'lowerPin'
  );
  const pinE = named(mesh(zRod(0.012, -0.12, -0.015, 0, 0.002, 16).translate(QE0[0], QE0[1], 0), steel()), 'pinE');
  const posts = named(
    mesh(merge([K415.POST_B, K415.POST_C].map((p) => zRod(0.012, -0.12, -0.06, 0, 0.002, 16).translate(p[0], p[1], 0))), steel()),
    'springPosts'
  );
  group.add(plate, hubRing, pawlPins, lowerPin, pinE, posts);
  return { group, plate };
}

/** 걸쇠 윤곽(로컬 x 가 코 쪽): 핀 쪽 둥근 끝 0.045, 반폭 0.035 막대, 코 반원 0.035 */
function pawlShape415(): THREE.Shape {
  const hw = 0.035;
  const rb = 0.045;
  const xe = Math.sqrt(rb * rb - hw * hw);
  const a = Math.asin(hw / rb);
  const s = new THREE.Shape();
  s.moveTo(xe, -hw);
  s.lineTo(K415.PAWL_L, -hw);
  s.absarc(K415.PAWL_L, 0, hw, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(xe, hw);
  s.absarc(0, 0, rb, a, TAU - a, false);
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.017));
  return s;
}

export interface Pawl415 {
  /** 원점 = 걸쇠 핀, rotation.z = φ */
  group: THREE.Group;
  body: THREE.Mesh;
}

/** 걸쇠(경기장 꼴 판 z −0.09 ~ −0.05) + 끈 고리 핀(로컬 (0.55, 0)) */
export function pawl415(color: number, name: string): Pawl415 {
  const group = named(new THREE.Group(), name + 'Group');
  const body = named(mesh(zExt(pawlShape415(), -0.09, -0.05, 0.001, 24), paint(color)), name);
  const ring = named(mesh(zRod(0.01, -0.06, -0.025, 0, 0.001, 16).translate(ATT0, 0, 0), steel()), name + 'Ring');
  setMM(body, { point: [ATT0, 0, K415.CORD_Z] });
  group.add(body, ring);
  return { group, body };
}

export interface CrankE415 {
  /** 원점 = E 핀 자리 (0, 0.32), rotation.z = ε */
  group: THREE.Group;
  arm: THREE.Mesh;
}

/** 작은 크랭크 E — 팔(z −0.045 ~ −0.025) + 끈 핀(로컬 (0.12, 0)) + 나무 손잡이 꼭지(로컬 (−0.02, 0)) */
export function crankE415(): CrankE415 {
  const group = named(new THREE.Group(), 'crankEGroup');
  const s = new THREE.Shape();
  s.moveTo(-0.01, -0.02);
  s.lineTo(0.15, -0.02);
  s.lineTo(0.15, 0.02);
  s.lineTo(-0.01, 0.02);
  s.absarc(-0.01, 0, 0.02, Math.PI / 2, (3 * Math.PI) / 2, false);
  s.closePath();
  const arm = named(mesh(zExt(s, -0.045, -0.025, 0.001, 16), steel({ color: 0xe8edf3 })), 'crankE');
  setMM(arm, { point: [RHO_E0, 0, K415.CORD_Z] });
  const cordPin = named(mesh(zRod(0.012, -0.043, -0.015, 0, 0.001, 16).translate(RHO_E0, 0, 0), steel()), 'cordPinE');
  const knob = named(mesh(zRod(0.018, -0.03, 0.03, 0, 0.003, 20).translate(-0.02, 0, 0), paint(0x7a4a2a)), 'crankKnob');
  group.add(arm, cordPin, knob);
  return { group, arm };
}

/** 바퀴 D 그룹(원점 = 바퀴 축 C, rotation.z = Ψ) — 테·가장자리 띠·판·허브·흰 표시 */
export function wheelD415(): THREE.Group {
  const g = named(new THREE.Group(), 'wheelD');
  const rim = named(mesh(zTube(1.05, 1.17, -0.2, 0, 0, 96), paint(0x4a4f55, { roughness: 0.5 })), 'rimD');
  const band = named(mesh(zTube(1.165, 1.2, -0.19, -0.01, 0.004, 96), brass()), 'rimBand');
  // 정면을 보는 큰 원판은 CylinderGeometry — 반지름 1.06 은 테 안쪽에 0.01 묻음, 뒤 −0.198
  const webGeo = new THREE.CylinderGeometry(1.06, 1.06, 0.028, 96);
  webGeo.rotateX(Math.PI / 2);
  webGeo.translate(0, 0, -0.184);
  const web = named(mesh(webGeo, paint(0x5a6068, { roughness: 0.55 })), 'webD');
  const hub = named(mesh(zTube(0.056, 0.1, -0.22, -0.172, 0.002, 48), paint(0x5a6068, { roughness: 0.55 })), 'hubD');
  const white = paint(0xf4f1e6, { roughness: 0.6 });
  const rimMarks: THREE.BufferGeometry[] = [];
  for (const a of [90, 210, 330]) {
    const b = new THREE.BoxGeometry(0.1, 0.04, 0.008);
    b.translate(1.11, 0, 0.002);
    b.rotateZ(a * DEG);
    rimMarks.push(b);
  }
  const rm = named(mesh(merge(rimMarks), white), 'rimMarks');
  const webMarks: THREE.BufferGeometry[] = [];
  for (const a of [30, 150, 270]) {
    const b = new THREE.BoxGeometry(0.5, 0.03, 0.006);
    b.translate(0.65, 0, -0.169);
    b.rotateZ(a * DEG);
    webMarks.push(b);
  }
  const wm = named(mesh(merge(webMarks), white), 'webMarks');
  g.add(rim, band, web, hub, rm, wm);
  return g;
}

/** 바퀴 축(강철 + 앞 덮개 너트 + 뒤 보스) — 고정. [축, 너트, 보스] */
export function axle415(): THREE.Mesh[] {
  const shaft = named(mesh(zRod(0.055, -0.29, -0.095, 0, 0.002, 32).translate(C0[0], C0[1], 0), steel()), 'shaftD');
  const nut = named(mesh(zRod(0.075, -0.102, -0.09, 0.003, 0.003, 32).translate(C0[0], C0[1], 0), darkSteel()), 'shaftNut');
  const boss = named(mesh(zRod(0.12, -0.3, -0.222, 0, 0.004, 40).translate(C0[0], C0[1], 0), castIron()), 'shaftBoss');
  return [shaft, nut, boss];
}

/** 연결 막대(원점 = 아래 핀 P, +x = 미끄럼 핀 S 쪽, 길이 1.50, 폭 0.05, z 0.035 ~ 0.065) */
export function rod415(): THREE.Mesh {
  const hw = 0.025;
  const rr = 0.04;
  const L = K415.ROD_L;
  const xe = Math.sqrt(rr * rr - hw * hw);
  const a = Math.atan2(hw, xe);
  const s = new THREE.Shape();
  s.moveTo(xe, -hw);
  s.lineTo(L - xe, -hw);
  s.absarc(L, 0, rr, -(Math.PI - a), Math.PI - a, false);
  s.lineTo(xe, hw);
  s.absarc(0, 0, rr, a, TAU - a, false);
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.021), circlePath(L, 0, 0.021));
  return named(mesh(zExt(s, 0.035, 0.065, 0.001, 24), steel()), 'rod');
}

/** 고정 안내(위·아래 레일, 뒤판에 붙음) + 밑 받침 기둥 + 미끄럼 토막(원점 = 핀 S)과 핀 */
export function guide415(): { guide: THREE.Mesh; post: THREE.Mesh; slider: THREE.Group } {
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
    const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return b;
  };
  const guide = named(mesh(merge([box(1.15, 1.95, 0.94, 0.97, -0.3, 0), box(1.15, 1.95, 0.79, 0.82, -0.3, 0)]), castIron()), 'guide');
  const post = named(mesh(box(1.5, 1.6, 0.18, 0.8, -0.3, -0.2), castIron()), 'guidePost');
  const slider = named(new THREE.Group(), 'sliderGroup');
  const block = named(mesh(box(-0.08, 0.08, -0.058, 0.058, -0.02, 0.03), brass()), 'slider');
  const pin = named(mesh(merge([zRod(0.02, 0.02, 0.07, 0, 0, 24), zRod(0.03, 0.066, 0.075, 0.002, 0.002, 24)]), steel()), 'sliderPin');
  slider.add(block, pin);
  return { guide, post, slider };
}
