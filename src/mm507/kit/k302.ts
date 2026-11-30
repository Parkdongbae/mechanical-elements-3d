// 302번 균형 바퀴 탈진기 전용 키트 — 세운 축 왕관 바퀴(휜 이)·밸런스(막대·공·팔레트)·받침 셋과 닫힌 접촉 식. 설계표 docs/mm507-sheets/302.md
import * as THREE from 'three';
import { brass, castIron, darkSteel, paint, steel } from '../../models/materials';
import { annularSector, circlePath, creased, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, TAU } from '../../models/parts/geom';
import type { V2 } from '../../models/parts/geom';

export const D2R = Math.PI / 180;

export const K302 = {
  /** 밸런스 축 C (x, y) */
  C: [0, 1.76] as const,
  /** 왕관 바퀴 세운 축의 z */
  ZD: 0.13,
  /** 이끝 높이 = C − D */
  YT: 1.6,
  D: 0.16,
  R1: 0.34,
  R2: 0.38,
  Z: 15,
  PITCH: 24,
  LEAD: 6,
  BACK: 16,
  H: 0.1,
  AMP: 18,
  PERIOD: 2,
  /** 팔레트 꼭짓점(밸런스 묶음 좌표 x, y′) */
  PA: [
    [0.117, -0.08],
    [0.117, -0.148],
    [0.152, -0.172],
    [0.152, -0.08]
  ] as V2[],
  PB: [
    [-0.105, -0.08],
    [-0.105, -0.148],
    [-0.07, -0.172],
    [-0.07, -0.08]
  ] as V2[],
  /** 표 기대값 [t, ψ, φ] */
  EXPECT: [
    [0, 0, 20.7289],
    [0.05, 2.816, 23.7826],
    [0.1, 5.562, 33.4194],
    [0.2, 10.58, 34.9227],
    [0.3, 14.562, 36.6486],
    [0.5, 18, 38.1068],
    [0.8, 10.58, 34.9227],
    [1.0, 0, 33.0869],
    [1.1, -5.562, 32.3722],
    [1.2, -10.58, 37.5665],
    [1.3, -14.562, 36.0482],
    [1.5, -18, 34.7738],
    [1.7, -14.562, 36.0482],
    [2.0, 0, 44.7289],
    [30, 0, 380.7289]
  ] as [number, number, number][]
} as const;
const K = K302;

// ───────────────────────── 접촉 계산 ─────────────────────────

/** 팔레트 꼭짓점을 밸런스 각 ψ(도)만큼 돌린 뒤 이끝 줄 y′ = −D 와 가장 왼쪽 교점이 이루는 바퀴 각. 놓였으면 null. φ = α + 24k */
export function contact302(pallet: 'A' | 'B', k: number, psi: number): number | null {
  const P = pallet === 'A' ? K.PA : K.PB;
  const s = Math.sin(psi * D2R);
  const c = Math.cos(psi * D2R);
  const q = P.map(([x, y]) => [x * c - y * s, x * s + y * c] as V2);
  const yl = -K.D;
  let xc: number | null = null;
  for (let i = 0; i < q.length; i++) {
    const a = q[i]!;
    const b = q[(i + 1) % q.length]!;
    if ((a[1] - yl) * (b[1] - yl) <= 0 && a[1] !== b[1]) {
      const u = (yl - a[1]) / (b[1] - a[1]);
      const x = a[0] + u * (b[0] - a[0]);
      if (xc === null || x < xc) xc = x;
    }
  }
  if (xc === null) return null;
  const rho = xc >= 0 ? K.R2 : K.R1;
  return Math.asin(xc / rho) / D2R + K.PITCH * k;
}

export interface State302 {
  psi: number;
  phi: number;
  holder: 'A' | 'B';
  justDropped: boolean;
}

const bisect = (lo: number, hi: number, f: (t: number) => boolean): number => {
  let a = lo;
  let b = hi;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (f(m)) b = m;
    else a = m;
  }
  return b;
};
const psiOf = (tau: number): number => K.AMP * Math.sin(Math.PI * tau);
/** 놓는 순간 둘(A 를 놓는 τ, B 를 놓는 τ) */
let drops: [number, number] | null = null;
function dropTimes(): [number, number] {
  drops ??= [bisect(0, 0.5, (t) => contact302('A', 0, psiOf(t)) === null), bisect(0.5, 1.5, (t) => contact302('B', 2, psiOf(t)) === null)];
  return drops;
}

export function state302(t: number): State302 {
  const n = Math.floor(t / K.PERIOD + 1e-12);
  const tau = t - n * K.PERIOD;
  const psi = psiOf(tau);
  let a: number | null;
  let holder: 'A' | 'B';
  if (tau < 0.5) {
    a = contact302('A', 0, psi);
    holder = 'A';
    if (a === null) {
      a = contact302('B', 2, psi);
      holder = 'B';
    }
  } else if (tau < 1.5) {
    a = contact302('B', 2, psi);
    holder = 'B';
    if (a === null) {
      a = contact302('A', 1, psi);
      holder = 'A';
    }
  } else {
    a = contact302('A', 1, psi);
    holder = 'A';
  }
  // 설계표대로면 일어나지 않는다(드롭 순간의 수치 경계만) — 반대쪽으로 한 번 더
  if (a === null) {
    holder = holder === 'A' ? 'B' : 'A';
    a = contact302(holder, holder === 'A' ? (tau < 0.5 ? 0 : 1) : 2, psi) ?? 0;
  }
  const [d1, d2] = dropTimes();
  const justDropped = (tau >= d1 && tau < d1 + 0.1) || (tau >= d2 && tau < d2 + 0.1);
  return { psi, phi: a + K.PITCH * n, holder, justDropped };
}

// ───────────────────────── 왕관 이 ─────────────────────────

/** 왕관 이 15개 — 펼친 단면 (α°, y) 삼각형 T(0, 1.60) → L(−6°, 1.50) → B(−16°, 1.50) 을 반지름 0.34·0.38 두 곡면 사이로 채운 휜 기둥 */
function crownTeeth302(): THREE.BufferGeometry {
  const N = 8;
  const yb = K.YT - K.H;
  const P0: V2 = [0, K.YT];
  const P1: V2 = [-K.LEAD, yb];
  const P2: V2 = [-K.BACK, yb];
  const at = (q: V2, rho: number, a0: number): THREE.Vector3 => {
    const a = (a0 + q[0]) * D2R;
    return new THREE.Vector3(rho * Math.sin(a), q[1], rho * Math.cos(a));
  };
  const lerp = (a: V2, b: V2, s: number): V2 => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
  const grid = (i: number, j: number): V2 => [P0[0] + (i / N) * (P1[0] - P0[0]) + (j / N) * (P2[0] - P0[0]), P0[1] + (i / N) * (P1[1] - P0[1]) + (j / N) * (P2[1] - P0[1])];
  const pos: number[] = [];
  for (let k = 0; k < K.Z; k++) {
    const a0 = -K.PITCH * k;
    const tris: THREE.Vector3[][] = [];
    for (const rho of [K.R1, K.R2]) {
      for (let i = 0; i < N; i++) {
        for (let j = 0; i + j < N; j++) {
          tris.push([at(grid(i, j), rho, a0), at(grid(i + 1, j), rho, a0), at(grid(i, j + 1), rho, a0)]);
          if (i + j < N - 1) tris.push([at(grid(i + 1, j), rho, a0), at(grid(i + 1, j + 1), rho, a0), at(grid(i, j + 1), rho, a0)]);
        }
      }
    }
    // 옆면 셋: 앞면(T→L) · 아래면(L→B) · 등면(B→T)
    for (const [ea, eb] of [[P0, P1], [P1, P2], [P2, P0]] as [V2, V2][]) {
      for (let s = 0; s < N; s++) {
        const q0 = lerp(ea, eb, s / N);
        const q1 = lerp(ea, eb, (s + 1) / N);
        const A0 = at(q0, K.R1, a0);
        const A1 = at(q1, K.R1, a0);
        const B0 = at(q0, K.R2, a0);
        const B1 = at(q1, K.R2, a0);
        tris.push([A0, A1, B1], [A0, B1, B0]);
      }
    }
    const cen = new THREE.Vector3();
    let cnt = 0;
    for (const tr of tris) for (const p of tr) (cen.add(p), cnt++);
    cen.divideScalar(cnt);
    for (const tr of tris) {
      const n = tr[1]!.clone().sub(tr[0]!).cross(tr[2]!.clone().sub(tr[0]!));
      const mid = tr[0]!.clone().add(tr[1]!).add(tr[2]!).divideScalar(3).sub(cen);
      const t = n.dot(mid) < 0 ? [tr[0]!, tr[2]!, tr[1]!] : tr;
      for (const p of t) pos.push(p.x, p.y, p.z);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return creased(geo, 40);
}

/** 이 윤곽(userData.outline) — (둘레 길이 = α·0.38, y) 톱날 한 줄 */
function toothOutline302(): V2[] {
  const s = (deg: number): number => deg * D2R * K.R2;
  const yb = K.YT - K.H;
  const out: V2[] = [];
  for (let k = 0; k < K.Z; k++) {
    const a = -K.PITCH * k;
    out.push([s(a), K.YT], [s(a - K.LEAD), yb], [s(a - K.BACK), yb]);
  }
  return out;
}

// ───────────────────────── 왕관 바퀴 묶음 ─────────────────────────

/** 원점 = 세운 축선 위 (0, 0, 0.13), 회전축 = 로컬 Y. 몸통 메시 name `crownWheel`·`crownArbor`·`lanternPinion`·`barrel` */
export function crownWheel302(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'crownGroup';
  const tube = lathe(tubeProfile(K.R1, K.R2, 1.31, 1.5), 96);
  // 바닥 원판: 반지름 0.38, y 1.27~1.312(띠 속에 0.002), 창 4, 축 구멍(축에 0.0005 박힘)
  const disc = new THREE.Shape();
  disc.absarc(0, 0, K.R2, 0, TAU, false);
  for (let j = 0; j < 4; j++) disc.holes.push(annularSector(0.1, 0.3, (90 * j + 15) * D2R, (90 * j + 75) * D2R));
  disc.holes.push(circlePath(0, 0, 0.0295));
  const discGeo = extrude(disc, 0.042, 0, 48);
  discGeo.rotateX(-Math.PI / 2);
  discGeo.translate(0, 1.291, 0);
  const wheelMat = brass();
  const wheel = mesh(merge([tube, discGeo, crownTeeth302()]), wheelMat);
  wheel.name = 'crownWheel';
  wheel.userData.outline = toothOutline302();
  g.add(wheel);
  g.userData.wheelMat = wheelMat;
  // 빨간 표시: 띠 바깥면 α = 0°, y 1.405
  const red = mesh(new THREE.BoxGeometry(0.06, 0.08, 0.004), paint(0xd03020));
  red.position.set(0, 1.405, K.R2 + 0.0015);
  red.name = 'redMark';
  g.add(red);
  // 허브(원판 아래, 칼라 위로 0.002씩 겹침)
  const hub = mesh(lathe(tubeProfile(0.0295, 0.07, 1.208, 1.272), 40), darkSteel());
  hub.name = 'crownHub';
  g.add(hub);
  // 세운 축 + 위 끝 너트
  const arb = mesh(
    lathe(
      [
        [0, 0.5],
        [0.03, 0.5],
        [0.03, 1.308],
        [0.05, 1.308],
        [0.05, 1.36],
        [0, 1.36]
      ],
      40
    ),
    steel()
  );
  arb.name = 'crownArbor';
  g.add(arb);
  // 칼라: 위 받침 윗면(1.18)에 얹힘
  const collar = mesh(lathe(tubeProfile(0.0295, 0.05, 1.18, 1.21), 40), steel());
  collar.name = 'crownCollar';
  g.add(collar);
  // 랜턴 피니언: 원판 둘(brass) + 막대 8(steel, 원판 속에 0.002)
  const pin = mesh(merge([lathe(tubeProfile(0.0295, 0.1, 0.88, 0.9), 48), lathe(tubeProfile(0.0295, 0.1, 1.04, 1.06), 48)]), brass());
  pin.name = 'lanternPinion';
  g.add(pin);
  const bars: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const b = new THREE.CylinderGeometry(0.012, 0.012, 0.144, 14);
    const a = i * 45 * D2R;
    b.translate(0.08 * Math.cos(a), 0.97, 0.08 * Math.sin(a));
    bars.push(b);
  }
  const bar = mesh(merge(bars), steel());
  bar.name = 'lanternBars';
  g.add(bar);
  // 태엽통 + 노란 띠
  const barrel = mesh(lathe(tubeProfile(0.0295, 0.2, 0.62, 0.8), 64), steel());
  barrel.name = 'barrel';
  g.add(barrel);
  const yel = mesh(new THREE.BoxGeometry(0.04, 0.16, 0.004), paint(0xf2b619));
  yel.position.set(0, 0.71, 0.2005);
  yel.name = 'yellowBand';
  g.add(yel);
  return g;
}

// ───────────────────────── 받침 셋 ─────────────────────────

/** 가로 직사각형(x0~x1 × z0~z1)에 둥근 구멍(0, hz, 반지름 hr)을 뚫은 판 → 세계 y y0~y1 */
function slabY(x0: number, x1: number, z0: number, z1: number, hz: number, hr: number, y0: number, y1: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(x0, z0);
  s.lineTo(x1, z0);
  s.lineTo(x1, z1);
  s.lineTo(x0, z1);
  s.closePath();
  s.holes.push(circlePath(0, hz, hr));
  const geo = extrude(s, y1 - y0, 0, 32);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}

/** 아래 받침·위 받침·밸런스 받침(세계 좌표, 뒤판 앞면 −0.30 에서 앞으로) */
export function brackets302(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'brackets302';
  const lowerSolid = new THREE.BoxGeometry(0.1, 0.03, 0.491);
  lowerSolid.translate(0, 0.485, (-0.301 + 0.19) / 2);
  const lower = mesh(merge([slabY(-0.05, 0.05, -0.301, 0.19, K.ZD, 0.032, 0.5, 0.53), lowerSolid]), castIron());
  lower.name = 'lowerBracket';
  g.add(lower);
  const upper = mesh(slabY(-0.05, 0.05, -0.301, 0.19, K.ZD, 0.032, 1.12, 1.18), castIron());
  upper.name = 'upperBracket';
  g.add(upper);
  // 밸런스 받침: 앞쪽 z 0.29~0.39 에 z 방향 막힌 구멍(반지름 0.022)
  const front = new THREE.Shape();
  front.moveTo(-0.04, 1.73);
  front.lineTo(0.04, 1.73);
  front.lineTo(0.04, 1.79);
  front.lineTo(-0.04, 1.79);
  front.closePath();
  front.holes.push(circlePath(0, K.C[1], 0.022));
  const fg = extrude(front, 0.1, 0, 32);
  fg.translate(0, 0, 0.34);
  const back = new THREE.BoxGeometry(0.08, 0.06, 0.591);
  back.translate(0, 1.76, (-0.301 + 0.29) / 2);
  const bal = mesh(merge([fg, back]), castIron());
  bal.name = 'balanceBracket';
  g.add(bal);
  return g;
}

// ───────────────────────── 밸런스 묶음 ─────────────────────────

/** 원점 = C(0, 1.76, 0), 회전축 = 로컬 Z. 몸통 메시 name `balanceArbor`·`palletFork`·`palletA`·`palletB`·`balanceRod`·`balanceBallTop`·`balanceBallBottom` */
export function balance302(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'balanceGroup';
  const Z0 = 0.42;
  const Z1 = 0.53;
  const arbGeo = lathe(
    [
      [0, 0.29],
      [0.02, 0.29],
      [0.02, 0.688],
      [0.035, 0.688],
      [0.035, 0.71],
      [0, 0.71]
    ],
    32
  );
  arbGeo.rotateX(Math.PI / 2);
  const arb = mesh(arbGeo, steel());
  arb.name = 'balanceArbor';
  g.add(arb);
  // 팔레트 받침 허브(원판 + 다리 둘)
  const hubSh = new THREE.Shape();
  hubSh.absarc(0, 0, 0.05, 0, TAU, false);
  hubSh.holes.push(circlePath(0, 0, 0.0195));
  const forkGeos: THREE.BufferGeometry[] = [extrude(hubSh, Z1 - Z0, 0, 32)];
  for (const [ex, ey] of [[0.1345, -0.09], [-0.0875, -0.09]] as V2[]) {
    const L = Math.hypot(ex, ey);
    const ux = ex / L;
    const uy = ey / L;
    const s0 = 0.03;
    const len = L - s0;
    const leg = new THREE.BoxGeometry(0.03, len, Z1 - Z0);
    leg.rotateZ(Math.atan2(uy, ux) - Math.PI / 2);
    leg.translate(ux * (s0 + len / 2), uy * (s0 + len / 2), 0);
    forkGeos.push(leg);
  }
  const fork = merge(forkGeos);
  fork.translate(0, 0, (Z0 + Z1) / 2);
  const forkM = mesh(fork, steel());
  forkM.name = 'palletFork';
  g.add(forkM);
  // 팔레트 둘
  const pallets: THREE.Mesh[] = [];
  for (const [pts, name] of [[K.PA, 'palletA'], [K.PB, 'palletB']] as [V2[], string][]) {
    const m = mesh(extrude(shapeFrom(pts), Z1 - Z0, 0, 4), steel());
    m.position.z = (Z0 + Z1) / 2;
    m.name = name;
    m.userData.outline = pts.map((p) => [p[0], p[1]] as V2);
    g.add(m);
    pallets.push(m);
  }
  g.userData.matA = pallets[0]!.material;
  g.userData.matB = pallets[1]!.material;
  // 보스(막대를 감쌈)
  const bossGeo = lathe(tubeProfile(0.0195, 0.045, 0.61, 0.69), 40);
  bossGeo.rotateX(Math.PI / 2);
  const boss = mesh(bossGeo, steel());
  boss.name = 'balanceBoss';
  g.add(boss);
  // 막대: 폭 0.03, z 0.635~0.665, 위가 왼쪽으로 17° 기움, 양 끝은 공 속(0.06 묻힘)
  const rod = mesh(new THREE.BoxGeometry(0.03, 0.84, 0.03), brass());
  rod.rotation.z = 17 * D2R;
  rod.position.z = 0.65;
  rod.name = 'balanceRod';
  g.add(rod);
  const ang = 107 * D2R;
  const bx = 0.46 * Math.cos(ang);
  const by = 0.46 * Math.sin(ang);
  const top = mesh(new THREE.SphereGeometry(0.1, 40, 24), brass());
  top.position.set(bx, by, 0.65);
  top.name = 'balanceBallTop';
  const bot = mesh(new THREE.SphereGeometry(0.1, 40, 24), brass());
  bot.position.set(-bx, -by, 0.65);
  bot.name = 'balanceBallBottom';
  g.add(top, bot);
  return g;
}
