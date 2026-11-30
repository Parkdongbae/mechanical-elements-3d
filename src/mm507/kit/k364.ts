// 364 직각 축 간헐 회전 전용 키트 — 상수 K364·홈 가운데 면 식(grooveEta364)·돌기 열둘 메시(drumRibs364)·구동 바퀴(driveWheel364)·자세(state364)
// 설계표 docs/mm507-sheets/364.md 의 치수·식 그대로. 큰 바퀴 각은 작은 바퀴 각 하나에서 닫힌 식으로 나온다.
import * as THREE from 'three';
import { creased, lathe, merge, mesh, rodProfile, type V2 } from '../../models/parts/geom';
import { brass, darkSteel, paint, steel } from '../../models/materials';

const DEG = Math.PI / 180;

export const K364 = {
  W: [-0.72, 1.45] as V2,
  ZC: 0.275,
  XD: 0.17855,
  KK: 0.898551,
  RC: 0.4,
  RRO: 0.035,
  ROLL_IN: 0.36,
  ROLL_OUT: 0.44,
  RD: 0.5,
  RG: 0.44,
  RM: 0.475,
  P: 30 * DEG,
  H: 0.038,
  T15: Math.tan(15 * DEG),
  BAND: [1.19, 1.71] as V2,
  N_GROOVE: 12,
  N_ROLLER: 8,
  OMEGA: 30 * DEG
};

const smooth = (u: number): number => {
  const c = Math.min(1, Math.max(0, u));
  return 3 * c * c - 2 * c * c * c;
};

/** 홈 k 가운데 면의 각 η_c(ρ, y) — 곧은 아래(η = −kP) · S 자 가운데 · 곧은 위(η = −(k+1)P) */
export function grooveEta364(rho: number, y: number, k: number): number {
  const ta = (y - K364.W[1]) / (K364.KK - rho);
  return -k * K364.P - K364.P * smooth((ta / K364.T15 + 1) / 2);
}

const LAYERS = [0.44, 0.46, 0.48, 0.5];
const NY = 130;

/** 홈 k 의 왼쪽(w 작은 쪽)·오른쪽 벽을 공통 y 격자 위의 η 로 — [층][격자] */
function wallEta(k: number, left: boolean): number[][] {
  const out: number[][] = [];
  const yLo = 1.15;
  const yHi = 1.75;
  const step = 0.004;
  const cnt = Math.round((yHi - yLo) / step) + 1;
  for (const rho of LAYERS) {
    const ys: number[] = [];
    const es: number[] = [];
    for (let i = 0; i < cnt; i++) {
      const y = yLo + i * step;
      const e = 0.0005;
      const m = (rho * grooveEta364(rho, y + e, k) - rho * grooveEta364(rho, y - e, k)) / (2 * e);
      const s = Math.sqrt(1 + m * m);
      const wc = rho * grooveEta364(rho, y, k);
      if (left) {
        ys.push(y + (K364.H * m) / s);
        es.push((wc - K364.H / s) / rho);
      } else {
        ys.push(y - (K364.H * m) / s);
        es.push((wc + K364.H / s) / rho);
      }
    }
    // 공통 격자에 선형 보간
    const row: number[] = [];
    let j = 0;
    for (let i = 0; i <= NY; i++) {
      const yg = K364.BAND[0] + ((K364.BAND[1] - K364.BAND[0]) * i) / NY;
      while (j < ys.length - 2 && ys[j + 1]! < yg) j++;
      const f = (yg - ys[j]!) / (ys[j + 1]! - ys[j]!);
      row.push(es[j]! * (1 - f) + es[j + 1]! * f);
    }
    out.push(row);
  }
  return out;
}

/** 돌기 열둘(황동, 한 메시 `drumRibs`) — 그룹 좌표: 점 = (−ρ·cos η, y, ρ·sin η). 벽 곡선은 userData.outline */
export function drumRibs364(): THREE.Mesh {
  const pos: number[] = [];
  const yAt = (i: number): number => K364.BAND[0] + ((K364.BAND[1] - K364.BAND[0]) * i) / NY;
  const P3 = (rho: number, eta: number, y: number): THREE.Vector3 => new THREE.Vector3(-rho * Math.cos(eta), y, rho * Math.sin(eta));
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, out: (cen: THREE.Vector3) => THREE.Vector3): void => {
    const cen = a.clone().add(b).add(c).add(d).multiplyScalar(0.25);
    const n = b.clone().sub(a).cross(d.clone().sub(a));
    // 퇴화(너비 0) 삼각형 대비 — 반대 대각선도 본다
    const n2 = c.clone().sub(b).cross(a.clone().sub(b));
    if (n.lengthSq() < n2.lengthSq()) n.copy(n2);
    const flip = n.dot(out(cen)) < 0;
    const tri = flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d];
    for (const p of tri) pos.push(p.x, p.y, p.z);
  };
  const radial = (c: THREE.Vector3): THREE.Vector3 => new THREE.Vector3(c.x, 0, c.z);
  const tang = (sg: number) => (c: THREE.Vector3): THREE.Vector3 => {
    const eta = Math.atan2(c.z, -c.x);
    const rho = Math.hypot(c.x, c.z);
    return new THREE.Vector3(sg * rho * Math.sin(eta), 0, sg * rho * Math.cos(eta));
  };
  const up = (): THREE.Vector3 => new THREE.Vector3(0, 1, 0);
  const down = (): THREE.Vector3 => new THREE.Vector3(0, -1, 0);
  const inward = (c: THREE.Vector3): THREE.Vector3 => radial(c).multiplyScalar(-1);

  const left: number[][][] = [];
  const right: number[][][] = [];
  for (let k = 0; k <= K364.N_GROOVE; k++) {
    left.push(wallEta(k, true));
    right.push(wallEta(k, false));
  }
  const outline: number[][] = [];
  for (let k = 0; k < K364.N_GROOVE; k++) {
    const hi = left[k]!; // 홈 k 의 왼쪽 벽 = η 큰 쪽
    const lo = right[k + 1]!; // 홈 k+1 의 오른쪽 벽 = η 작은 쪽
    const NT = LAYERS.length - 1;
    for (let i = 0; i < NY; i++) {
      const y0 = yAt(i);
      const y1 = yAt(i + 1);
      // 윗면(ρ 0.50)
      const lt = NT;
      for (let s = 0; s < 6; s++) {
        const f0 = s / 6;
        const f1 = (s + 1) / 6;
        const e00 = lo[lt]![i]! + (hi[lt]![i]! - lo[lt]![i]!) * f0;
        const e01 = lo[lt]![i]! + (hi[lt]![i]! - lo[lt]![i]!) * f1;
        const e10 = lo[lt]![i + 1]! + (hi[lt]![i + 1]! - lo[lt]![i + 1]!) * f0;
        const e11 = lo[lt]![i + 1]! + (hi[lt]![i + 1]! - lo[lt]![i + 1]!) * f1;
        quad(P3(0.5, e00, y0), P3(0.5, e01, y0), P3(0.5, e11, y1), P3(0.5, e10, y1), radial);
        // 밑면(ρ 0.44) — 안쪽을 보는 면
        const b00 = lo[0]![i]! + (hi[0]![i]! - lo[0]![i]!) * f0;
        const b01 = lo[0]![i]! + (hi[0]![i]! - lo[0]![i]!) * f1;
        const b10 = lo[0]![i + 1]! + (hi[0]![i + 1]! - lo[0]![i + 1]!) * f0;
        const b11 = lo[0]![i + 1]! + (hi[0]![i + 1]! - lo[0]![i + 1]!) * f1;
        quad(P3(0.44, b00, y0), P3(0.44, b01, y0), P3(0.44, b11, y1), P3(0.44, b10, y1), inward);
      }
      // 벽 둘 — 반지름 층을 잇는다
      for (let l = 0; l < NT; l++) {
        quad(P3(LAYERS[l]!, hi[l]![i]!, y0), P3(LAYERS[l + 1]!, hi[l + 1]![i]!, y0), P3(LAYERS[l + 1]!, hi[l + 1]![i + 1]!, y1), P3(LAYERS[l]!, hi[l]![i + 1]!, y1), tang(1));
        quad(P3(LAYERS[l]!, lo[l]![i]!, y0), P3(LAYERS[l + 1]!, lo[l + 1]![i]!, y0), P3(LAYERS[l + 1]!, lo[l + 1]![i + 1]!, y1), P3(LAYERS[l]!, lo[l]![i + 1]!, y1), tang(-1));
      }
    }
    // 위아래 끝 판
    for (const [i, dir] of [[0, down], [NY, up]] as const) {
      const y = yAt(i);
      for (let l = 0; l < NT; l++) {
        for (let s = 0; s < 6; s++) {
          const f0 = s / 6;
          const f1 = (s + 1) / 6;
          const e = (ll: number, f: number): number => lo[ll]![i]! + (hi[ll]![i]! - lo[ll]![i]!) * f;
          quad(P3(LAYERS[l]!, e(l, f0), y), P3(LAYERS[l + 1]!, e(l + 1, f0), y), P3(LAYERS[l + 1]!, e(l + 1, f1), y), P3(LAYERS[l]!, e(l, f1), y), dir);
        }
      }
    }
    outline.push(hi[NT]!.slice(), lo[NT]!.slice());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const c = creased(g, 36);
  c.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(c.getAttribute('position').count * 2), 2));
  const m = mesh(c, brass());
  m.name = 'drumRibs';
  m.userData.outline = outline;
  return m;
}

/** 구동 바퀴 묶음(그룹 `driveGroup`, 원점 = 작은 바퀴 중심) — 원판 `driveWheel`·스터드 여덟·롤러 여덟 `roller0` … `roller7`·앞 너트 */
export function driveWheel364(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'driveGroup';
  // 원판 + 통(구멍 0.04) — 한 회전체
  const prof: V2[] = [
    [0.04, -0.05],
    [0.08, -0.05],
    [0.08, -0.03],
    [0.3, -0.03],
    [0.3, 0.03],
    [0.08, 0.03],
    [0.08, 0.05],
    [0.04, 0.05],
    [0.04, -0.05]
  ];
  const discGeo = lathe(prof, 64);
  discGeo.rotateX(Math.PI / 2);
  const disc = mesh(discGeo, paint(0x4f8fc0));
  disc.name = 'driveWheel';
  // 앞 너트(darkSteel) — 축 끝(z 0.33 월드)을 덮는다
  const nutGeo = lathe(rodProfile(0.06, 0.05, 0.058, 0, 0.002), 32);
  nutGeo.rotateX(Math.PI / 2);
  const nut = mesh(nutGeo, darkSteel());
  nut.name = 'driveNut';
  g.add(disc, nut);
  // 스터드 여덟 — 원판 테 속 0.29 에서 롤러 속 0.37 까지(롤러 안에서 끝나 끝면이 겹치지 않음)
  const studGeos: THREE.BufferGeometry[] = [];
  for (let j = 0; j < K364.N_ROLLER; j++) {
    const sg = lathe(rodProfile(0.015, 0.29, 0.37), 20);
    sg.rotateZ(-Math.PI / 2);
    sg.rotateZ(j * 45 * DEG);
    studGeos.push(sg);
  }
  const studs = mesh(merge(studGeos), steel());
  studs.name = 'studs';
  g.add(studs);
  // 롤러 여덟(스터드에 고정)
  const rollMat = paint(0xd8432f);
  for (let j = 0; j < K364.N_ROLLER; j++) {
    const rg = lathe(rodProfile(K364.RRO, K364.ROLL_IN, K364.ROLL_OUT, 0, 0.003), 32);
    rg.rotateZ(-Math.PI / 2);
    rg.rotateZ(j * 45 * DEG);
    const r = mesh(rg, rollMat);
    r.name = `roller${j}`;
    g.add(r);
  }
  return g;
}

export interface State364 {
  thetaW: number;
  n: number;
  alpha: number;
  u: number;
  psi: number;
  activeRoller: number;
}

/** 자세 — 작은 바퀴 각 θ_w = 30°·t 하나에서 큰 바퀴 각 ψ 가 닫힌 식으로 나온다 */
export function state364(t: number): State364 {
  const thetaW = K364.OMEGA * t;
  const n = Math.floor((thetaW + Math.PI / 8) / (Math.PI / 4));
  const alpha = thetaW - (n * Math.PI) / 4;
  const u = Math.min(1, Math.max(0, (Math.tan(alpha) / K364.T15 + 1) / 2));
  const psi = (Math.PI / 6) * (n + 3 * u * u - 2 * u * u * u);
  const activeRoller = (((-n) % 8) + 8) % 8;
  return { thetaW, n, alpha, u, psi, activeRoller };
}
