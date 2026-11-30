// 359 원시적인 활비비 드릴 전용 키트 — 상수·끈 길이 보존 닫힌 식(축 각)·끈 점열·플라이휠·드릴 날
// 설계표 docs/mm507-sheets/359.md 의 치수·식 그대로. 스핀들 축 x 0, z = ZC.
import * as THREE from 'three';
import { castIron, chrome, paint } from '../../models/materials';
import { lathe, mesh } from '../../models/parts/geom';

const PI = Math.PI;

// 끈 감김을 늘리려 구멍 높이 YH 를 1.62 → 1.80 으로 올리고(안내 고리·마개도 0.20 위로), 나선 오름 PITCH 는 0.06 그대로.
// 막대 꼭대기 YT 는 가닥마다 감긴 각이 PSI_MAX(1.5 바퀴)가 되는 높이를 이분법으로 구해 정한다(끈 길이 보존 그대로).
const RC0 = 0.048;
const A_EYE0 = 0.45;
const YH0 = 1.8;
const YB0 = 0.92;
const QP0 = 0.06 / (2 * PI);
const M0 = Math.hypot(RC0, QP0);
const A_TAN0 = Math.sqrt(A_EYE0 * A_EYE0 - RC0 * RC0);
const L0 = Math.hypot(A_EYE0 - RC0, YH0 - YB0);
const PSI_MAX0 = 3 * PI; // 가닥마다 1.5 바퀴

function psiAt(D: number): number {
  const B = L0 * M0 - D * QP0;
  const C = L0 * L0 - A_TAN0 * A_TAN0 - D * D;
  return (B - Math.sqrt(Math.max(0, B * B - RC0 * RC0 * C))) / (RC0 * RC0);
}
function solveDTop(): number {
  let lo = 0.15; // 감김 많음
  let hi = YH0 - YB0 - 0.01; // 감김 적음
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (psiAt(mid) > PSI_MAX0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export const K359 = {
  ZC: 0.275,
  A_EYE: A_EYE0,
  RC: RC0,
  PITCH: 0.06,
  YH: YH0,
  YB: YB0,
  YT: YH0 - solveDTop(),
  L_CORD: L0,
  ALPHA_T: Math.acos(RC0 / A_EYE0),
  M: M0,
  QP: QP0,
  A_TAN: A_TAN0,
  PSI_MAX: PSI_MAX0,
  /** 구멍 깊이: 처음 D0(얕은 자국) → 다섯 주기 만에 D0 + DMAX, 그 뒤 유지 */
  D0: 0.006,
  DMAX: 0.1,
  CYCLES: 4,
  TIP_Y: 0.357
} as const;

/** 시간 t 만의 함수: 구멍 깊이(나무 윗면에서 구멍 바닥까지). 한 주기(4)마다 DMAX/CYCLES 씩 부드럽게 파고든다 */
export function holeDepth359(t: number): number {
  const { D0, DMAX, CYCLES } = K359;
  if (t <= 0) return D0;
  const n = Math.floor(t / 4);
  if (n >= CYCLES) return D0 + DMAX;
  const f = t / 4 - n;
  const e = f * f * (3 - 2 * f);
  return D0 + (DMAX / CYCLES) * (n + e);
}

/** 막대 눈 높이 ye → 축 각 크기 |φ| 와 감긴 각 ψ(닫힌 식, 두 경우) */
export function spindleAngle359(ye: number): { absPhi: number; psi: number } {
  const D = K359.YH - ye;
  const c = (K359.A_EYE * K359.A_EYE + K359.RC * K359.RC + D * D - K359.L_CORD * K359.L_CORD) / (2 * K359.A_EYE * K359.RC);
  if (c >= K359.RC / K359.A_EYE) return { absPhi: Math.acos(Math.min(1, c)), psi: 0 };
  const B = K359.L_CORD * K359.M - D * K359.QP;
  const C = K359.L_CORD * K359.L_CORD - K359.A_TAN * K359.A_TAN - D * D;
  const psi = (B - Math.sqrt(Math.max(0, B * B - K359.RC * K359.RC * C))) / (K359.RC * K359.RC);
  return { absPhi: K359.ALPHA_T + psi, psi };
}

export interface State359 {
  ye: number;
  phi: number;
  psi: number;
  s: number;
  omega: number;
}

function core359(t: number): { ye: number; phi: number; psi: number; s: number } {
  const ye = K359.YB + ((K359.YT - K359.YB) / 2) * (1 + Math.cos(PI * t));
  const { absPhi, psi } = spindleAngle359(ye);
  const u = ((t % 4) + 4) % 4;
  const s = u < 1 || u >= 3 ? 1 : -1;
  return { ye, phi: s * absPhi, psi, s };
}

export function state359(t: number): State359 {
  const c = core359(t);
  const h = 1e-4;
  const omega = (core359(t + h).phi - core359(t - h).phi) / (2 * h);
  return { ...c, omega };
}

/** 끈 점열: E− → 가닥 − → 구멍 출구 − → 출구 + → 가닥 + → E+ */
export function cordPoints359(phi: number, psi: number, s: number, ye: number, dy = 0): THREE.Vector3[] {
  const { ZC, RC, YH, QP, A_EYE } = K359;
  const at = (th: number, y: number): THREE.Vector3 => new THREE.Vector3(RC * Math.cos(th), y - dy, ZC - RC * Math.sin(th));
  const strand = (off: number, eye: THREE.Vector3): THREE.Vector3[] => {
    // 출구 → (나선) → 접점 → 눈
    const pts: THREE.Vector3[] = [at(phi + off, YH)];
    if (psi > 1e-9) {
      const n = Math.max(2, Math.ceil((psi / (2 * PI)) * 48));
      for (let i = 1; i <= n; i++) {
        const tau = (psi * i) / n;
        pts.push(at(phi + off - s * tau, YH - QP * tau));
      }
    }
    pts.push(eye);
    return pts;
  };
  const plus = strand(0, new THREE.Vector3(A_EYE, ye - dy, ZC));
  const minus = strand(PI, new THREE.Vector3(-A_EYE, ye - dy, ZC));
  return [...minus.reverse(), ...plus];
}

/** 플라이휠(둥근 테 원판, 이름 flywheel) + 노란 줄. 로컬 원점 = 스핀들 축, y 는 세계 높이 그대로 */
export function flywheel359(): THREE.Mesh {
  const prof: [number, number][] = [
    [0.039, 0.725],
    [0.445, 0.725]
  ];
  const n = 16;
  for (let i = 1; i < n; i++) {
    const a = -PI / 2 + (PI * i) / n;
    prof.push([0.445 + 0.055 * Math.cos(a), 0.78 + 0.055 * Math.sin(a)]);
  }
  prof.push([0.445, 0.835], [0.039, 0.835]);
  const m = mesh(lathe(prof, 96), castIron());
  m.name = 'flywheel';
  const stripe = mesh(new THREE.BoxGeometry(0.36, 0.006, 0.03), paint(0xf2b619));
  stripe.position.set(0.24, 0.836, 0);
  stripe.castShadow = false;
  m.add(stripe);
  return m;
}

/** 드릴 날(창끝, 이름 drillBit). 끝 원뿔(반지름 0)이 뾰족하게 내려가고, 윗 자루는 소켓 속(0.61)까지. 로컬 y 는 구멍 깊이 0 일 때의 세계 높이 */
export function drillBit359(): THREE.Mesh {
  const t = K359.TIP_Y;
  const prof: [number, number][] = [
    [0, t],
    [0.036, t + 0.1],
    [0.036, t + 0.113],
    [0.012, 0.485],
    [0.012, 0.5],
    [0.025, 0.52],
    [0.025, 0.61],
    [0, 0.61]
  ];
  const m = mesh(lathe(prof, 40, 0, 2 * PI, 60), chrome());
  m.name = 'drillBit';
  return m;
}
