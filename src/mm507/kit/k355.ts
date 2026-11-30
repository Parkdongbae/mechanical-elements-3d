// 355 자이로스코프 전용 키트 — 상수·닫힌 식(state355)·기둥·세차 묶음(고리·베어링·팔·원판 자전 묶음).
// 설계표 docs/mm507-sheets/355.md 의 치수 그대로.
import * as THREE from 'three';
import { brass, castIron, darkSteel, paint, steel } from '../../models/materials';
import { hexPrism, lathe, merge, mesh, rodProfile, tubeProfile, type V2 } from '../../models/parts/geom';

export const K355 = {
  /** 받침점(핀 끝) */
  P: [-0.1, 1.0, 0.275] as [number, number, number],
  A: 0.27,
  YR: -0.06,
  RING_IN: 0.184,
  RING_OUT: 0.196,
  DISK_RO: 0.165,
  DISK_RI: 0.125,
  M: 22.696,
  G_ACC: 9.81,
  RCM: 0.2603,
  INERTIA: 0.29818,
  OMEGA_REAL: 150,
  SLOW: 25,
  OMEGA_P: 1.2958,
  PINTLE_PTS: [
    [0.08, -0.046],
    [0.072, -0.015],
    [0.058, 0.025],
    [0.038, 0.055],
    [0.016, 0.062],
    [0.004, 0.048],
    [0, 0.03]
  ] as V2[]
} as const;

export interface State355 {
  psi: number;
  spin: number;
  omegaP: number;
}

/** t 에서의 자세 — 화면 자전 φs = (ω/25)·t = 6·t, 세차 ψ = Ω·t(Ω = m·g·r ÷ (I·ω), 실제 시간) */
export function state355(t: number): State355 {
  return { psi: K355.OMEGA_P * t, spin: (K355.OMEGA_REAL / K355.SLOW) * t, omegaP: K355.OMEGA_P };
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** y 축 회전체를 x 축 회전체로 눕힘(y→x) */
function alongX(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 기둥 G: 받침·기둥·받침 잔(세계 좌표, 세로 축 (P.x, ·, P.z)) */
export function pillar355(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(K355.P[0], 0, K355.P[2]);
  const base = named(
    mesh(lathe([[0, 0.18], [0.16, 0.18], [0.16, 0.21], [0.1, 0.24], [0.05, 0.28], [0, 0.28]], 64), castIron()),
    'pillarBase'
  );
  const col = named(mesh(lathe(rodProfile(0.03, 0.27, 0.96), 40), steel()), 'pillarG');
  const cup = named(
    mesh(lathe([[0, 0.955], [0.035, 0.955], [0.035, 1.015], [0.02, 1.015], [0, 1.0]], 40), darkSteel()),
    'pivotCup'
  );
  g.add(base, col, cup);
  return g;
}

/** 세차 묶음(원점 = 받침점 P, x = 원판 쪽 수평): 고리·베어링·핀 F 팔·원판 자전 묶음 */
export function gyro355(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'gyroGroup';
  g.position.set(K355.P[0], K355.P[1], K355.P[2]);

  const ring = named(mesh(lathe(tubeProfile(K355.RING_IN, K355.RING_OUT, -0.015, 0.015), 96), steel()), 'ringA');
  ring.position.set(K355.A, K355.YR, 0);

  const brg: THREE.BufferGeometry[] = [];
  for (const [x0, x1] of [[0.068, 0.092], [0.448, 0.472]] as const) {
    brg.push(alongX(lathe(tubeProfile(0.0105, 0.02, x0, x1), 32)).translate(0, K355.YR, 0));
  }
  const bearings = named(mesh(merge(brg), steel()), 'ringBearings');

  const curve = new THREE.CatmullRomCurve3(K355.PINTLE_PTS.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const arm = new THREE.TubeGeometry(curve, 40, 0.008, 8);
  const cone = new THREE.ConeGeometry(0.01, 0.03, 16);
  cone.rotateX(Math.PI);
  cone.translate(0, 0.015, 0);
  const pintle = named(mesh(merge([arm, cone]), steel()), 'pintleF');

  const spin = new THREE.Group();
  spin.name = 'diskSpin';
  spin.position.set(K355.A, K355.YR, 0);
  const rim = named(mesh(alongX(lathe(tubeProfile(K355.DISK_RI, K355.DISK_RO, -0.02, 0.02, 0.004), 96)), brass()), 'diskRim');
  const web = named(mesh(alongX(lathe(tubeProfile(0.022, K355.DISK_RI, -0.005, 0.005), 64)), brass()), 'diskWeb');
  const hub = named(mesh(alongX(lathe(tubeProfile(0.01, 0.022, -0.025, 0.025), 40)), darkSteel()), 'diskHub');
  const spindle = named(
    mesh(alongX(lathe([[0, -0.22], [0.01, -0.202], [0.01, 0.202], [0, 0.202]], 32)), steel()),
    'spindle'
  );
  const nutGeo = alongX(hexPrism(0.03, 0.018, true, true, 0.01));
  nutGeo.translate(0.211, 0, 0);
  const nut = named(mesh(nutGeo, steel()), 'spindleNut');
  const mark = named(mesh(new THREE.BoxGeometry(0.004, 0.03, 0.012), paint(0xf2b619)), 'diskMark');
  mark.position.set(0.022, 0.145, 0);
  spin.add(rim, web, hub, spindle, nut, mark);

  g.add(ring, bearings, pintle, spin);
  return g;
}
