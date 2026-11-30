// 389 편심 래칫 잭 전용 키트 — 상수 K389, 닫힌 식·표 자세(state389), 랙 윤곽, 두 걸쇠(들어 올리는 띠쇠 걸쇠·멈춤 걸쇠), 기둥·받침 형상.
// 설계표 docs/mm507-sheets/389.md 의 치수·표 그대로. 편심 각 θ(t) 하나만 시간표, 걸쇠 각은 접촉 표(랙 윤곽과 겹치지 않는 가장 반시계 각)를 따른다.
import * as THREE from 'three';
import { castIron, paint } from '../../models/materials';
import { circlePath, merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { zExt, zRod } from './k336';

const DEG = Math.PI / 180;

export const K389 = {
  P: 0.1,
  H: 0.09,
  XR: -0.1,
  XT: -0.01,
  RT: 0.014,
  XP: -0.068565,
  S: [0.36, 1.906] as V2,
  E: 0.1,
  LA: 0.62,
  Q: [0.14, 2.4075] as V2,
  LS: 0.290698,
  PHI_E: 2.37107,
  TH_B: 5.681046,
  U_T: 2.810878,
  Y_ENG: 2.31,
  RACK_Y0: 0.855,
  PERIOD: 10
};

/** ψ 표(u°, ψ°) — 들어 올리는 걸쇠, 설계표 3 */
/** φ 표(u°, φ°) — 멈춤 걸쇠, 설계표 4 */
const PSI_TAB: [number, number][] = [[0,138.63],[2,138.94],[4,139.25],[6,139.56],[8,139.87],[10,140.17],[12,140.46],[14,140.76],[16,141.04],[18,141.32],[20,141.6],[22,141.87],[24,142.13],[26,142.39],[28,142.64],[30,142.88],[32,143.12],[34,143.34],[36,143.56],[38,143.77],[40,143.97],[42,144.16],[44,144.34],[46,144.52],[48,144.68],[50,144.83],[52,144.97],[54,145.11],[56,145.23],[58,145.34],[60,145.44],[62,145.53],[64,145.6],[66,145.67],[68,145.66],[70,145.34],[72,145],[74,144.66],[76,144.3],[78,143.92],[80,143.54],[82,143.15],[84,142.75],[86,142.34],[88,141.92],[90,141.5],[92,141.07],[94,140.63],[96,140.19],[98,139.75],[100,139.3],[102,138.85],[104,138.39],[106,137.94],[108,137.48],[110,137.02],[112,136.56],[114,136.11],[116,135.65],[118,135.19],[120,134.74],[122,134.29],[124,133.84],[126,133.39],[128,132.95],[130,132.51],[132,132.08],[134,131.65],[136,131.23],[138,130.81],[140,130.4],[142,130],[144,129.6],[146,129.21],[148,128.82],[150,128.45],[152,128.08],[154,127.72],[156,127.37],[158,127.03],[160,126.7],[162,126.37],[164,126.06],[166,125.76],[168,125.47],[170,125.18],[172,124.91],[174,124.65],[176,124.4],[178,124.17],[180,123.94],[182,123.72],[184,123.52],[186,123.33],[188,123.15],[190,122.99],[192,122.83],[194,122.69],[196,122.57],[198,122.45],[200,122.35],[202,122.26],[204,122.18],[206,122.12],[208,122.07],[210,122.04],[212,122.01],[214,122],[216,122.01],[218,122.02],[220,122.05],[222,122.09],[224,122.15],[226,122.22],[228,122.1],[230,121.95],[232,121.81],[234,121.68],[236,121.56],[238,121.45],[240,121.35],[242,121.26],[244,121.18],[246,121.12],[248,121.07],[250,121.02],[252,120.99],[254,120.97],[256,120.96],[258,120.97],[260,120.98],[262,121.01],[264,121.04],[266,121.09],[268,121.15],[270,121.22],[272,121.3],[274,121.4],[276,121.5],[278,121.62],[280,121.74],[282,121.88],[284,122.03],[286,122.18],[288,122.35],[290,122.54],[292,122.78],[294,123.07],[296,123.42],[298,123.82],[300,124.32],[301.75,125.04],[302,129.98],[304,130.21],[306,130.45],[308,130.7],[310,130.96],[312,131.22],[314,131.49],[316,131.76],[318,132.05],[320,132.33],[322,132.62],[324,132.92],[326,133.22],[328,133.52],[330,133.83],[332,134.14],[334,134.46],[336,134.77],[338,135.09],[340,135.41],[342,135.73],[344,136.06],[346,136.38],[348,136.7],[350,137.03],[352,137.35],[354,137.67],[356,137.99],[358,138.31],[360,138.63]];
const PHI_TAB: [number, number][] = [[0,135.85],[66,135.85],[68,135.73],[70,134.97],[72,134.21],[74,133.44],[76,132.67],[78,131.9],[80,131.13],[82,130.37],[84,129.61],[86,128.85],[88,128.1],[90,127.36],[92,126.62],[94,125.89],[96,125.18],[98,124.47],[100,123.78],[102,123.11],[104,122.44],[106,121.79],[108,121.16],[110,120.55],[112,119.95],[114,119.37],[116,118.82],[118,118.35],[120,118.06],[122,117.94],[124,118.02],[126,118.41],[127.25,119.35],[127.5,129.41],[128,129.31],[130,128.92],[132,128.56],[134,128.22],[136,127.9],[138,127.61],[140,127.34],[142,127.1],[144,126.88],[146,126.68],[148,126.51],[150,126.37],[152,126.25],[154,126.15],[156,126.08],[158,126.04],[160,126.01],[162,126.01],[164,126.03],[166,126.08],[168,126.15],[170,126.24],[172,126.35],[174,126.48],[176,126.64],[178,126.81],[180,127.01],[182,127.22],[184,127.46],[186,127.71],[188,127.98],[190,128.26],[192,128.57],[194,128.89],[196,129.22],[198,129.58],[200,129.94],[202,130.32],[204,130.71],[206,131.12],[208,131.54],[210,131.97],[212,132.41],[214,132.86],[216,133.33],[218,133.8],[220,134.28],[222,134.77],[224,135.27],[226,135.78],[228,135.85],[360,135.85]];


/** 접촉 표 R(손으로 들거나 내릴 때) — d, ψ°, φ° */
const R_TAB: [number, number, number][] = [
  [0, 138.627, 135.853],
  [0.0026, 138.467, 135.513],
  [0.0094, 138.044, 134.615],
  [0.019, 137.447, 133.347],
  [0.03, 136.764, 131.894],
  [0.041, 136.081, 130.442],
  [0.0506, 135.486, 129.174],
  [0.0574, 135.152, 128.277],
  [0.06, 135.074, 127.936]
];

/** 표 (x, y) 선형 보간 — 범위 밖은 끝값 */
function interp(tab: [number, number][], x: number): number {
  if (x <= tab[0]![0]) return tab[0]![1];
  for (let i = 1; i < tab.length; i++) {
    const a = tab[i - 1]!;
    const b = tab[i]!;
    if (x <= b[0]) return b[0] === a[0] ? b[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  }
  return tab[tab.length - 1]![1];
}

function rTab(d: number, k: 1 | 2): number {
  const dd = Math.min(0.06, Math.max(0, d));
  return interp(R_TAB.map((r) => [r[0], r[k]] as [number, number]), dd);
}

const S3 = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return 3 * c * c - 2 * c * c * c;
};
const mix = (a: number, b: number, s: number): number => a + (b - a) * s;

export interface State389 {
  /** 편심 각(rad) */
  theta: number;
  /** 편심 원판 중심 */
  E: V2;
  /** 랙이 쉬는 자리에서 올라간 높이 */
  Yr: number;
  /** 들어 올리는 걸쇠 각(rad) */
  psi: number;
  /** 멈춤 걸쇠 각(rad) */
  phi: number;
  /** 들어 올리는 걸쇠 끝이 이 밑 구석에서 랙을 미는 중 */
  pushing: boolean;
  /** 'lift' 들어 올림(t<6) / 'hand' 손으로 젖히고 내림 */
  phase: 'lift' | 'hand';
}

/** t(초) → 자세. 주기 10 초 */
export function state389(tIn: number): State389 {
  const t = ((tIn % K389.PERIOD) + K389.PERIOD) % K389.PERIOD;
  const { S, E: EC, LA, XP, TH_B, U_T, Y_ENG } = K389;
  const thetaOf = (th: number): { th: number; E: V2 } => ({ th, E: [S[0] + EC * Math.cos(th), S[1] + EC * Math.sin(th)] });
  if (t < 6) {
    const n = Math.min(2, Math.floor(t / 2));
    const uDeg = 180 * (t - 2 * n);
    const { th, E } = thetaOf(TH_B + Math.PI * t);
    const dx = XP - E[0];
    const A = E[1] + Math.sqrt(Math.max(0, LA * LA - dx * dx)) - Y_ENG;
    const u = uDeg * DEG;
    const lift = u <= U_T ? Math.max(0, A) : Math.max(0.1, A);
    const pushing = A > 0 && (u <= U_T || A > 0.1);
    const psi = pushing ? Math.acos(dx / LA) : interp(PSI_TAB, uDeg) * DEG;
    const phi = interp(PHI_TAB, uDeg) * DEG;
    return { theta: th, E, Yr: n * 0.1 + lift, psi, phi, pushing, phase: 'lift' };
  }
  const { th, E } = thetaOf(TH_B + Math.PI * 6);
  let Yr: number;
  let psi: number;
  let phi: number;
  const psiUp = 118.627;
  const phiUp = 111.853;
  if (t < 6.4) {
    Yr = 0.3 + 0.06 * S3((t - 6) / 0.4);
    psi = rTab(Yr - 0.3, 1);
    phi = rTab(Yr - 0.3, 2);
  } else if (t < 6.9) {
    const s = S3((t - 6.4) / 0.5);
    Yr = 0.36;
    psi = mix(135.074, psiUp, s);
    phi = mix(127.936, phiUp, s);
  } else if (t < 9.1) {
    Yr = 0.36 - 0.3 * S3((t - 6.9) / 2.2);
    psi = psiUp;
    phi = phiUp;
  } else if (t < 9.6) {
    const s = S3((t - 9.1) / 0.5);
    Yr = 0.06;
    psi = mix(psiUp, 135.074, s);
    phi = mix(phiUp, 127.936, s);
  } else {
    Yr = 0.06 - 0.06 * S3((t - 9.6) / 0.4);
    psi = rTab(Yr, 1);
    phi = rTab(Yr, 2);
  }
  return { theta: th, E, Yr, psi: psi * DEG, phi: phi * DEG, pushing: false, phase: 'hand' };
}

// ───────────── 형상 ─────────────

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return b;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 랙 윤곽(그룹 좌표, x 는 세계 x 그대로) — 이마다 아랫면 수평·윗면 비탈(끝이 오른쪽 아래), 이 18 */
export function rackOutline389(): V2[] {
  const { XR, XT } = K389;
  const pts: V2[] = [[-0.35, 0], [XR, 0]];
  for (let j = 0; j < 18; j++) {
    const f = 0.069 + 0.1 * j;
    pts.push([XR, f], [XT, f]);
  }
  pts.push([XR, 1.869], [XR, 1.9], [-0.35, 1.9]);
  return pts;
}

/** 랙 몸통(z −0.115 ~ 0.10) */
export function rack389(): THREE.Mesh {
  const outline = rackOutline389();
  const m = named(mesh(zExt(shapeFrom(outline), -0.115, 0.1, 0.002), paint(0xe3e8ee, { metalness: 0.9, roughness: 0.25 })), 'rack');
  m.userData.outline = outline;
  return m;
}

/** 머리 받침(랙 자식, 그룹 좌표) */
export function cup389(): THREE.Mesh {
  const s = shapeFrom([[-0.435, 1.9], [-0.015, 1.9], [0.0675, 2.005], [-0.5175, 2.005]]);
  return named(mesh(zExt(s, -0.18, 0.18, 0.003), paint(0x6f7378)), 'cup');
}

/** 중심선 베지어를 반폭 w0 → w1 로 두른 띠 윤곽(끝은 반원) */
function bandShape(P0: V2, P1: V2, P2: V2, w0: number, w1: number, N = 24): THREE.Shape {
  const L: V2[] = [];
  const R: V2[] = [];
  let tEnd: V2 = [1, 0];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const a = (1 - u) * (1 - u);
    const b = 2 * u * (1 - u);
    const d = u * u;
    const cx = a * P0[0] + b * P1[0] + d * P2[0];
    const cy = a * P0[1] + b * P1[1] + d * P2[1];
    const tx = 2 * (1 - u) * (P1[0] - P0[0]) + 2 * u * (P2[0] - P1[0]);
    const ty = 2 * (1 - u) * (P1[1] - P0[1]) + 2 * u * (P2[1] - P1[1]);
    const l = Math.hypot(tx, ty);
    const nx = -ty / l;
    const ny = tx / l;
    const w = w0 + (w1 - w0) * u;
    L.push([cx + w * nx, cy + w * ny]);
    R.push([cx - w * nx, cy - w * ny]);
    if (i === N) tEnd = [tx / l, ty / l];
  }
  const pts: V2[] = [...L];
  const a0 = Math.atan2(tEnd[0], -tEnd[1]); // 왼쪽 법선 각
  for (let k = 1; k < 10; k++) {
    const a = a0 - (Math.PI * k) / 10;
    pts.push([P2[0] + w1 * Math.cos(a), P2[1] + w1 * Math.sin(a)]);
  }
  pts.push(...R.reverse());
  return shapeFrom(pts);
}

const ARM_L: [V2, V2, V2] = [[0.2, -0.115], [0.446, -0.068], [0.604, -0.004]];
const ARM_S: [V2, V2, V2] = [[0.025, -0.015], [0.139, -0.067], [0.2747, -0.004]];

/** 들어 올리는 걸쇠(띠쇠 고리 + 휜 팔 + 끝 원). 위치 E, rotation.z = ψ. 이름 liftPawl */
export function liftPawl389(): THREE.Mesh {
  const ring = new THREE.Shape();
  ring.absarc(0, 0, 0.24, 0, Math.PI * 2, false);
  ring.holes.push(circlePath(0, 0, 0.187));
  const geo = merge([
    zExt(ring, 0.064, 0.094, 0.002, 64),
    zExt(bandShape(ARM_L[0], ARM_L[1], ARM_L[2], 0.024, 0.011), 0.066, 0.092, 0.001),
    zRod(K389.RT, 0.064, 0.094, 0.001, 0.001, 24).translate(K389.LA, 0, 0)
  ]);
  return named(mesh(geo, paint(0xc8553d)), 'liftPawl');
}

/** 멈춤 걸쇠(보스 + 휜 팔 + 끝 원). 위치 Q, rotation.z = φ. 이름 stopPawl */
export function stopPawl389(): THREE.Mesh {
  const boss = new THREE.Shape();
  boss.absarc(0, 0, 0.03, 0, Math.PI * 2, false);
  boss.holes.push(circlePath(0, 0, 0.012));
  const geo = merge([
    zExt(boss, 0.03, 0.058, 0.002, 40),
    zExt(bandShape(ARM_S[0], ARM_S[1], ARM_S[2], 0.02, 0.011), 0.032, 0.056, 0.001),
    zRod(K389.RT, 0.03, 0.058, 0.001, 0.001, 24).translate(K389.LS, 0, 0)
  ]);
  return named(mesh(geo, paint(0x2f6db5)), 'stopPawl');
}

/** 멈춤 걸쇠 피벗 핀(받침판을 지나 걸쇠 보스까지) + 받침 칼라 + 머리. 원점 = 핀 중심 */
export function pivotPin389(steelMat: THREE.Material): THREE.Mesh {
  const geo = merge([zRod(0.011, -0.11, 0.058, 0, 0, 24), zRod(0.02, 0.019, 0.03, 0, 0, 24), zRod(0.022, 0.058, 0.062, 0.001, 0.001, 24)]);
  return named(mesh(geo, steelMat), 'stopPin');
}

/** 받침판·받침 기둥(좌·우 몸 + 귀 + 뒤 벽)·앞 띠·멈춤 걸쇠 받침판 */
export function column389(): { base: THREE.Mesh; column: THREE.Mesh; strap: THREE.Mesh; stopPlate: THREE.Mesh } {
  const base = named(mesh(box(-1.0, 0.85, 0.18, 0.29, -0.25, 0.1), castIron()), 'jackBase');
  const lp: V2[] = [[-0.355, 2.0175], [-0.4375, 2.0175], [-0.4375, 0.78]];
  for (let i = 1; i <= 12; i++) {
    const a = ((Math.PI / 2) * i) / 12;
    lp.push([-0.85 + 0.4125 * Math.cos(a), 0.78 - 0.49 * Math.sin(a)]);
  }
  lp.push([-0.85, 0.29], [-0.355, 0.29]);
  const left = shapeFrom(lp);
  const rs = new THREE.Shape();
  const S = K389.S;
  rs.moveTo(0.03, 2.0175);
  rs.lineTo(0.1625, 2.0175);
  rs.lineTo(0.1625, S[1] + 0.1);
  rs.lineTo(S[0], S[1] + 0.1);
  rs.absarc(S[0], S[1], 0.1, Math.PI / 2, -Math.PI / 2, true);
  rs.lineTo(0.1625, S[1] - 0.1);
  rs.lineTo(0.1625, 0.78);
  for (let i = 1; i <= 12; i++) {
    const a = ((Math.PI / 2) * i) / 12;
    rs.lineTo(0.575 - 0.4125 * Math.cos(a), 0.78 - 0.49 * Math.sin(a));
  }
  rs.lineTo(0.575, 0.29);
  rs.lineTo(0.03, 0.29);
  rs.closePath();
  const column = named(
    mesh(merge([zExt(left, -0.22, 0.02, 0.002), zExt(rs, -0.22, 0.02, 0.002), box(-0.355, 0.03, 0.29, 2.0175, -0.22, -0.12)]), castIron()),
    'column'
  );
  const strap = named(
    mesh(merge([box(-0.4375, 0.1, 1.95, 2.0175, 0.105, 0.135), box(-0.4375, -0.355, 1.95, 2.0175, 0.02, 0.105), box(0.03, 0.1, 1.95, 2.0175, 0.02, 0.105)]), castIron()),
    'frontStrap'
  );
  const Q = K389.Q;
  const ps = new THREE.Shape();
  ps.moveTo(0.08, 2.0175);
  ps.lineTo(0.22, 2.0175);
  ps.lineTo(0.22, Q[1]);
  ps.lineTo(Q[0] + 0.07, Q[1]);
  ps.absarc(Q[0], Q[1], 0.07, 0, Math.PI, false);
  ps.lineTo(0.08, Q[1]);
  ps.closePath();
  const stopPlate = named(mesh(zExt(ps, -0.12, 0.02, 0.002), castIron()), 'stopPlate');
  return { base, column, strap, stopPlate };
}

/** 편심 축 + 크랭크 부품. 원점 = 편심 축 S, 축 그룹 안(rotation.z = θ) */
export function crankParts389(steelMat: THREE.Material, woodMat: THREE.Material): { shaft: THREE.Mesh; disc: THREE.Mesh; crank: THREE.Mesh; knob: THREE.Mesh } {
  const shaft = named(mesh(zRod(0.05, -0.21, 0.16, 0, 0.002), steelMat), 'eccShaft');
  const dsc = new THREE.Shape();
  dsc.absarc(0, 0, 0.185, 0, Math.PI * 2, false);
  const disc = named(mesh(zExt(dsc, 0.064, 0.094, 0.002, 64), paint(0xd9a63a, { metalness: 0.9, roughness: 0.28 })), 'eccentric');
  disc.position.set(K389.E, 0, 0);
  const bar = zExt(stadiumShape(0, 0, -0.3, 0, 0.025), 0.142, 0.163, 0.001, 24);
  const crank = named(mesh(merge([zRod(0.05, 0.14, 0.165, 0.002, 0.002, 32), bar]), steelMat), 'crank');
  const knob = named(mesh(zRod(0.03, 0.16, 0.3, 0, 0.004, 24), woodMat), 'knob');
  knob.position.set(-0.3, 0, 0);
  return { shaft, disc, crank, knob };
}
