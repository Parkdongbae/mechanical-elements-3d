// 319번 보상 균형 바퀴 전용 키트 — 주 막대·원판·조정 나사, 안쪽 강·바깥 황동 복합 막대 둘(곡률이 온도에 비례), 추 b·b′, 기준 원.
// 설계표 docs/mm507-sheets/319.md · 온도와 바퀴 흔들림만 시간표, 띠 곡률·추 자리·관성은 식
import * as THREE from 'three';
import { brass, bronze, darkSteel, paint, steel } from '../../models/materials';
import { extrude, lathe, mesh, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';
import { temp317, thermometer317, type Thermo } from './k317';

export const D2R = Math.PI / 180;

export const K319 = {
  O: [0, 1.75] as V2,
  R0: 1.0,
  DK: 0.0848925,
  SB: 1.745329,
  SE: 2.181662,
  T_STEEL: 0.03,
  T_BRASS: 0.04,
  AMP: 20,
  PERIOD: 12
} as const;
const K = K319;

export interface State319 {
  T: number;
  theta: number;
  beta: number;
  kappa: number;
  rb: number;
  inertia: number;
  stiff: number;
}

/** 띠 t 중심선(바퀴 좌표) — 뿌리 (0, 1) 에서 접선 수평, 곡률 κ(아래로 휘어 오른쪽으로 감) */
export function rimC319(kappa: number, s: number): V2 {
  return [Math.sin(kappa * s) / kappa, 1 - 1 / kappa + Math.cos(kappa * s) / kappa];
}
const rimN = (kappa: number, s: number): V2 => [Math.sin(kappa * s), Math.cos(kappa * s)];

export function state319(t: number): State319 {
  const T = temp317(t);
  const theta = (T - 10) / 20;
  const beta = K.AMP * Math.sin(Math.PI * t);
  const kappa = 1 + K.DK * theta;
  const c = rimC319(kappa, K.SB);
  const rb = Math.hypot(c[0], c[1]);
  const inertia = rb * rb;
  return { T, theta, beta, kappa, rb, inertia, stiff: inertia };
}

function stripOutline(kappa: number, a: number, b: number): V2[] {
  const N = 60;
  const at = (s: number, o: number): V2 => {
    const c = rimC319(kappa, s);
    const n = rimN(kappa, s);
    return [c[0] + n[0] * o, c[1] + n[1] * o];
  };
  const pts: V2[] = [];
  for (let i = 0; i <= N; i++) pts.push(at((K.SE * i) / N, b));
  for (let i = N; i >= 0; i--) pts.push(at((K.SE * i) / N, a));
  return pts;
}

function stripGeo(outline: V2[]): THREE.BufferGeometry {
  // z −0.002 ~ 0.062: 주 막대(0~0.06)에 묻히는 뿌리가 막대 면과 같은 높이가 되지 않게 0.002 씩 두껍게
  const geo = extrude(shapeFrom(outline), 0.064, 0.003, 4);
  geo.translate(0, 0, 0.03);
  geo.userData.outline = outline;
  return geo;
}

/** 복합 막대 한 벌 — 강(안쪽, 법선 −0.03~0) · 황동(바깥, 0~+0.04). 매 프레임 κ 로 다시 만든다 */
export function rim319(kappa: number): { steel: THREE.BufferGeometry; brass: THREE.BufferGeometry } {
  return { steel: stripGeo(stripOutline(kappa, -K.T_STEEL, 0)), brass: stripGeo(stripOutline(kappa, 0, K.T_BRASS)) };
}

export interface Balance319 extends THREE.Group {
  userData: { update: (st: State319) => void };
}

/** 균형 바퀴 그룹(원점 = 축 a, 회전은 호출 쪽) */
export function balance319(): Balance319 {
  const g = new THREE.Group() as Balance319;
  // 주 막대(z 0~0.06) + 긴 홈 표시
  const bar = mesh(new THREE.BoxGeometry(0.12, 2.12, 0.06), darkSteel());
  bar.name = 'mainBar';
  bar.position.z = 0.03;
  g.add(bar);
  const groove = mesh(new THREE.BoxGeometry(0.03, 1.5, 0.003), steel());
  groove.position.set(0, 0, 0.0615);
  groove.position.z = 0.061;
  g.add(groove);
  // 가운데 원판 a(z −0.01~0.07)
  const hubGeo = lathe(tubeProfile(0.036, 0.18, -0.01, 0.07, 0.005), 56);
  hubGeo.rotateX(Math.PI / 2);
  const hub = mesh(hubGeo, steel());
  hub.name = 'hubA';
  g.add(hub);
  for (const sx of [-1, 1]) {
    const sg = lathe(rodProfile(0.02, 0, 0.012, 0, 0.002), 20);
    sg.rotateX(Math.PI / 2);
    const sc = mesh(sg, brass());
    sc.position.set(0.11 * sx, 0, 0.068);
    g.add(sc);
  }
  // 조정 나사 둘 — 나사대 0.02(막대 끝 속 0.02) + 머리 0.045
  const screwGeo = (): THREE.BufferGeometry =>
    lathe(
      [
        [0, 1.04],
        [0.02, 1.04],
        [0.02, 1.12],
        [0.045, 1.12],
        [0.045, 1.176],
        [0.041, 1.18],
        [0, 1.18]
      ],
      28
    );
  const sT = mesh(screwGeo(), steel());
  sT.name = 'timingScrewT';
  sT.position.z = 0.03;
  const sBg = screwGeo();
  sBg.scale(1, -1, 1);
  const sB = mesh(sBg, steel());
  sB.name = 'timingScrewB';
  sB.position.z = 0.03;
  g.add(sT, sB);

  // 복합 막대 t(위·오른쪽)과 t′(180° 돌린 것)
  const geos = rim319(1);
  const rimGroup = new THREE.Group();
  const rimGroup2 = new THREE.Group();
  rimGroup2.rotation.z = Math.PI;
  const mk = (grp: THREE.Group, name: string, geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh => {
    const m = mesh(geo, mat);
    m.name = name;
    m.userData.outline = geo.userData.outline;
    grp.add(m);
    return m;
  };
  const rs = mk(rimGroup, 'rimSteelT', geos.steel, steel());
  const rb = mk(rimGroup, 'rimBrassT', geos.brass, brass());
  const rs2 = mk(rimGroup2, 'rimSteelT2', geos.steel, steel());
  const rb2 = mk(rimGroup2, 'rimBrassT2', geos.brass, brass());
  g.add(rimGroup, rimGroup2);

  // 추 b / b′ — 상자 0.20(접선) × 0.16(법선) × 0.10(z −0.02~0.08)
  const mkW = (grp: THREE.Group, name: string): THREE.Group => {
    const w = new THREE.Group();
    const box = mesh(new THREE.BoxGeometry(0.2, 0.16, 0.1), bronze());
    box.name = name;
    box.position.z = 0.03;
    w.add(box);
    const sg = lathe(rodProfile(0.015, 0, 0.032, 0, 0.003), 16);
    sg.rotateZ(-Math.PI / 2);
    const sc = mesh(sg, steel());
    sc.position.set(0.098, 0, 0.03);
    w.add(sc);
    grp.add(w);
    return w;
  };
  const wB = mkW(rimGroup, 'weightB');
  const wB2 = mkW(rimGroup2, 'weightB2');

  const update = (st: State319): void => {
    const ng = rim319(st.kappa);
    for (const m of [rs, rs2]) {
      m.geometry.dispose();
      m.geometry = ng.steel;
      m.userData.outline = ng.steel.userData.outline;
    }
    for (const m of [rb, rb2]) {
      m.geometry.dispose();
      m.geometry = ng.brass;
      m.userData.outline = ng.brass.userData.outline;
    }
    const c = rimC319(st.kappa, K.SB);
    const n = rimN(st.kappa, K.SB);
    for (const w of [wB, wB2]) {
      w.position.set(c[0] + 0.04 * n[0], c[1] + 0.04 * n[1], 0);
      w.rotation.z = -st.kappa * K.SB;
    }
  };
  update(state319(0));
  g.userData = { update };
  return g;
}

/** 기준 원(고정): 10℃ 띠 중심선 자리, 뒤판 앞면에 0.001 박음 */
export function refCircle319(): THREE.Mesh {
  const geo = lathe(tubeProfile(0.995, 1.005, 0, 0.004, 0), 96);
  geo.rotateX(Math.PI / 2);
  const m = mesh(geo, paint(0x8a8f96));
  m.name = 'refCircle';
  m.position.set(K.O[0], K.O[1], -0.301);
  return m;
}

export function thermometer319(): Thermo {
  return thermometer317(-1.7);
}
