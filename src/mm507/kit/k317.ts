// 317번 복합 막대 보상 진자 전용 키트 — 황동·강을 맞붙인 복합 막대(곡률이 온도에 비례), 추 W 둘, 큰 추 M, 진자 막대, 온도계.
// 설계표 docs/mm507-sheets/317.md · 온도(시간표)만 입력, 막대 늘음·곡률·W 높이·무게 중심은 식
import * as THREE from 'three';
import { brass, darkSteel, glass, paint, steel, wood } from '../../models/materials';
import { extrude, hexPrism, lathe, mesh, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';

export const D2R = Math.PI / 180;

export const K317 = {
  P: [0, 3.1] as V2,
  ZP: 0.05,
  LC0: 1.3,
  DLC: 0.05,
  K0: 0.15,
  K1: 0.426464,
  SW: 0.85,
  SE: 0.95,
  MW: 0.25,
  DM: 0.541845,
  CG_Y: 1.457,
  AMP: 2.5,
  PERIOD: 12
} as const;
const K = K317;

const ss = (x: number): number => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

/** 온도 시간표(주기 12 s) */
export function temp317(t: number): number {
  const u = ((t % K.PERIOD) + K.PERIOD) % K.PERIOD;
  if (u < 2) return 10;
  if (u < 5) return 10 + 20 * ss((u - 2) / 3);
  if (u < 7) return 30;
  if (u < 10) return 30 - 20 * ss((u - 7) / 3);
  return 10;
}

export interface State317 {
  T: number;
  theta: number;
  psi: number;
  Lc: number;
  kappa: number;
  yW: number;
  cgRel: number;
  cgY: number;
}

/** 복합 막대 중심선(C 좌표): 가운데 접선 수평인 원호, 곡률 κ */
export function arc317(kappa: number, s: number): V2 {
  return [Math.sin(kappa * s) / kappa, (1 - Math.cos(kappa * s)) / kappa];
}

export function state317(t: number): State317 {
  const T = temp317(t);
  const theta = (T - 10) / 20;
  const psi = K.AMP * Math.sin(Math.PI * t);
  const Lc = K.LC0 + K.DLC * theta;
  const kappa = K.K0 + K.K1 * theta;
  const yW = arc317(kappa, K.SW)[1];
  const cgRel = (-1 * K.DM + 2 * K.MW * yW) / (1 + 2 * K.MW);
  const cgY = K.P[1] - Lc + cgRel;
  return { T, theta, psi, Lc, kappa, yW, cgRel, cgY };
}

/** 두께 [a, b](법선 방향) 띠의 다각형(C 좌표) — 양 끝 반원 마개 포함 */
function stripOutline(kappa: number, a: number, b: number): V2[] {
  const N = 40;
  const h = b - a;
  const mid = (a + b) / 2;
  const nrm = (s: number): V2 => [-Math.sin(kappa * s), Math.cos(kappa * s)];
  const tan = (s: number): V2 => [Math.cos(kappa * s), Math.sin(kappa * s)];
  const at = (s: number, o: number): V2 => {
    const c = arc317(kappa, s);
    const n = nrm(s);
    return [c[0] + n[0] * o, c[1] + n[1] * o];
  };
  const pts: V2[] = [];
  for (let i = 0; i <= N; i++) pts.push(at(-K.SE + (2 * K.SE * i) / N, b));
  const cap = (s: number, p0: number, p1: number): void => {
    const c = at(s, mid);
    const n = nrm(s);
    const tg = tan(s);
    for (let i = 1; i < 8; i++) {
      const ph = ((p0 + ((p1 - p0) * i) / 8) * Math.PI) / 180;
      pts.push([c[0] + (h / 2) * (Math.cos(ph) * n[0] + Math.sin(ph) * tg[0]), c[1] + (h / 2) * (Math.cos(ph) * n[1] + Math.sin(ph) * tg[1])]);
    }
  };
  cap(K.SE, 0, 180);
  for (let i = N; i >= 0; i--) pts.push(at(-K.SE + (2 * K.SE * i) / N, a));
  cap(-K.SE, 180, 360);
  return pts;
}

function stripGeo(outline: V2[]): THREE.BufferGeometry {
  const geo = extrude(shapeFrom(outline), 0.08, 0.003, 4);
  geo.userData.outline = outline;
  return geo;
}

/** 복합 막대 두 띠 — 강(위, 법선 +) · 황동(아래, 법선 −). 매 프레임 κ 로 다시 만든다 */
export function compoundBar317(kappa: number): { steel: THREE.BufferGeometry; brass: THREE.BufferGeometry } {
  return { steel: stripGeo(stripOutline(kappa, 0, 0.022)), brass: stripGeo(stripOutline(kappa, -0.022, 0)) };
}

/** 큰 추 M 윤곽(C 좌표) — 윗면은 둔덕 밑면 속 0.002 */
function bobOutline(): V2[] {
  const top = -0.058;
  const right: V2[] = [[0, top], [0.2, top]];
  const N = 12;
  for (let i = 1; i <= N; i++) {
    const th = ((90 * (1 - i / N)) * Math.PI) / 180;
    right.push([0.2 + 0.2 * Math.cos(th), -0.3 + (top + 0.3) * Math.sin(th)]);
  }
  right.push([0.4, -1.0], [0, -1.0]);
  const left: V2[] = right
    .slice(1, -1)
    .reverse()
    .map(([x, y]) => [-x, y] as V2);
  return [...right.slice(0, -1), ...right.slice(-1), ...left];
}

export interface Pendulum317 extends THREE.Group {
  userData: {
    rod: THREE.Mesh;
    cGroup: THREE.Group;
    barSteel: THREE.Mesh;
    barBrass: THREE.Mesh;
    wR: THREE.Group;
    wL: THREE.Group;
    cgMark: THREE.Mesh;
    update: (st: State317) => void;
  };
}

/** 진자 그룹(원점 = 매달림점 P, 면 z 는 호출 쪽에서 둠): 허브·막대·C 그룹(둔덕·띠·W·M·너트·cgMark) */
export function pendulum317(): Pendulum317 {
  const g = new THREE.Group() as Pendulum317;
  // 허브(z −0.03~0.03)
  const hubGeo = lathe(tubeProfile(0.026, 0.07, -0.03, 0.03, 0.004), 48);
  hubGeo.rotateX(Math.PI / 2);
  const hub = mesh(hubGeo, steel());
  hub.name = 'pendulumHub';
  g.add(hub);
  // 진자 막대: 위 끝 y +0.05 에서 아래로 1.32(scale.y = Lc/1.30)
  const rodGeo = lathe(rodProfile(0.03, 0, 1.32, 0, 0), 24);
  rodGeo.translate(0, -1.32, 0);
  const rod = mesh(rodGeo, steel());
  rod.name = 'pendulumRod';
  rod.position.y = 0.05;
  g.add(rod);

  // C 그룹
  const cg = new THREE.Group();
  g.add(cg);
  const boss = mesh(new THREE.BoxGeometry(0.12, 0.12, 0.1), steel());
  boss.name = 'bossC';
  cg.add(boss);
  const geos = compoundBar317(K.K0);
  const barSteel = mesh(geos.steel, steel());
  barSteel.name = 'barSteel';
  barSteel.userData.outline = geos.steel.userData.outline;
  const barBrass = mesh(geos.brass, brass());
  barBrass.name = 'barBrass';
  barBrass.userData.outline = geos.brass.userData.outline;
  cg.add(barSteel, barBrass);

  const mkW = (name: string): THREE.Group => {
    const w = new THREE.Group();
    const box = mesh(new THREE.BoxGeometry(0.16, 0.14, 0.14), steel());
    box.name = name;
    w.add(box);
    const scr = mesh(lathe(rodProfile(0.015, 0, 0.04, 0.003, 0.003), 16), brass());
    scr.position.y = 0.07 - 0.002; // 상자 윗면(법선 +0.07)에서 0.002 박음
    w.add(scr);
    cg.add(w);
    return w;
  };
  const wR = mkW('weightWR');
  const wL = mkW('weightWL');

  // 큰 추 M(z −0.15~0.15), 윗면 −0.058 = 둔덕 밑면 −0.06 속 0.002
  const bobGeo = extrude(shapeFrom(bobOutline()), 0.3, 0.008, 6);
  const bob = mesh(bobGeo, brass());
  bob.name = 'bobM';
  cg.add(bob);
  // 조정 너트(y −1.06 ~ −0.998)와 나사 토막(−1.12 ~ −0.99)
  const nutGeo = hexPrism(0.12, 0.062, true, true, 0.03);
  const nut = mesh(nutGeo, steel());
  nut.name = 'adjustNut';
  nut.position.y = -1.029;
  cg.add(nut);
  const screw = mesh(lathe(rodProfile(0.031, 0, 0.13, 0.004, 0), 20), steel());
  screw.position.y = -1.12;
  screw.name = 'adjustScrew';
  cg.add(screw);
  // 무게 중심 표시: M 앞면(z 0.15)에 0.002 박은 띠
  const cgMark = mesh(new THREE.BoxGeometry(0.34, 0.014, 0.004), paint(0xd03020));
  cgMark.name = 'cgMark';
  cgMark.position.set(0, -0.34, 0.151);
  cg.add(cgMark);

  const place = (w: THREE.Group, kappa: number, s: number): void => {
    const c = arc317(kappa, s);
    w.position.set(c[0], c[1], 0);
    w.rotation.z = kappa * s;
  };

  const update = (st: State317): void => {
    rod.scale.y = st.Lc / K.LC0;
    cg.position.y = -st.Lc;
    const nb = compoundBar317(st.kappa);
    barSteel.geometry.dispose();
    barBrass.geometry.dispose();
    barSteel.geometry = nb.steel;
    barBrass.geometry = nb.brass;
    barSteel.userData.outline = nb.steel.userData.outline;
    barBrass.userData.outline = nb.brass.userData.outline;
    place(wR, st.kappa, K.SW);
    place(wL, st.kappa, -K.SW);
    cgMark.position.y = st.cgRel;
  };
  update(state317(0));
  g.userData = { rod, cGroup: cg, barSteel, barBrass, wR, wL, cgMark, update };
  return g;
}

export interface Thermo extends THREE.Group {
  userData: { column: THREE.Mesh };
}

/** 온도계(고정) — 판·유리관·구·기둥(name thermoColumn)·눈금. x = 중심 x */
export function thermometer317(x = -1.65): Thermo {
  const g = new THREE.Group() as Thermo;
  const plate = mesh(new THREE.BoxGeometry(0.24, 1.95, 0.02), wood(0xefe6cf));
  plate.position.set(x, 1.42, -0.29);
  g.add(plate);
  const tubeGeo = lathe(tubeProfile(0.018, 0.025, 0.62, 2.3, 0), 24);
  const tube = mesh(tubeGeo, glass());
  tube.position.set(x, 0, -0.255);
  g.add(tube);
  const bulb = mesh(new THREE.SphereGeometry(0.05, 24, 16), paint(0xd03020));
  bulb.position.set(x, 0.58, -0.255);
  g.add(bulb);
  const col = mesh(lathe(rodProfile(0.016, 0, 1, 0, 0), 20), paint(0xd03020));
  col.name = 'thermoColumn';
  col.position.set(x, 0.62, -0.255);
  col.scale.y = 0.04 * 10;
  g.add(col);
  for (let T = 0; T <= 40; T += 5) {
    const tk = mesh(new THREE.BoxGeometry(0.06, 0.006, 0.003), darkSteel());
    tk.position.set(x - 0.07, 0.62 + 0.04 * T, -0.2785 - 0.0005);
    g.add(tk);
  }
  g.userData = { column: col };
  return g;
}
