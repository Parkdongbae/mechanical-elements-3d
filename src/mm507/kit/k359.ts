// 359 원시적인 활비비 드릴 전용 키트 — 상수·끈 길이 보존 닫힌 식(축 각)·끈 점열·플라이휠·드릴 날
// 설계표 docs/mm507-sheets/359.md 의 치수·식 그대로. 스핀들 축 x 0, z = ZC.
import * as THREE from 'three';
import { castIron, paint, steel } from '../../models/materials';
import { lathe, mesh } from '../../models/parts/geom';

const PI = Math.PI;

export const K359 = {
  ZC: 0.275,
  A_EYE: 0.45,
  RC: 0.048,
  PITCH: 0.06,
  YH: 1.62,
  YB: 0.92,
  YT: 1.22,
  L_CORD: 0.80722,
  ALPHA_T: 1.463935,
  M: 0.048941,
  QP: 0.009549,
  A_TAN: 0.447433
} as const;

/** 막대 눈 높이 ye → 축 각 크기 |φ| 와 감긴 각 ψ(닫힌 식, 두 경우) */
export function spindleAngle359(ye: number): { absPhi: number; psi: number } {
  const D = K359.YH - ye;
  const c = (0.2025 + 0.002304 + D * D - 0.651604) / 0.0432;
  if (c >= 0.106667) return { absPhi: Math.acos(Math.min(1, c)), psi: 0 };
  const B = K359.L_CORD * K359.M - D * K359.QP;
  const C = 0.651604 - 0.200196 - D * D;
  const psi = (B - Math.sqrt(Math.max(0, B * B - 0.002304 * C))) / 0.002304;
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
  const ye = 0.92 + 0.15 * (1 + Math.cos(PI * t));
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
export function cordPoints359(phi: number, psi: number, s: number, ye: number): THREE.Vector3[] {
  const { ZC, RC, YH, QP, A_EYE } = K359;
  const at = (th: number, y: number): THREE.Vector3 => new THREE.Vector3(RC * Math.cos(th), y, ZC - RC * Math.sin(th));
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
  const plus = strand(0, new THREE.Vector3(A_EYE, ye, ZC));
  const minus = strand(PI, new THREE.Vector3(-A_EYE, ye, ZC));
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

/** 드릴 날(창끝, 이름 drillBit). 윗 자루는 소켓 속(0.61)까지 */
export function drillBit359(): THREE.Mesh {
  const prof: [number, number][] = [
    [0, 0.323],
    [0.03, 0.36],
    [0.036, 0.4],
    [0.012, 0.47],
    [0.012, 0.5],
    [0.025, 0.52],
    [0.025, 0.61],
    [0, 0.61]
  ];
  const m = mesh(lathe(prof, 40), steel());
  m.name = 'drillBit';
  return m;
}
