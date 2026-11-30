// 507 아주 느린 회전의 기어열 — 팔 m·n 이 한 바퀴 돌 때 E·D 는 +n/2500, H·A 는 −n/2500, C 는 n/25000 만 돈다.
// 설계표 docs/mm507-sheets/507.md · 키트 kit/k507.ts. 모든 자세는 시간 t 만의 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { conic507, flat507, K507, state507 } from '../kit/k507';
import { brass, castIron, darkSteel, paint, steel } from '../../models/materials';
import { lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const PI = Math.PI;
const { ZC, YO } = K507;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** y 축 원기둥(중심선 x = cx, z = 0) */
function cylY(r: number, y0: number, y1: number, cx = 0): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, 48);
  g.translate(cx, (y0 + y1) / 2, 0);
  return g;
}

/** y 축 관 */
function tubeY(rIn: number, rOut: number, y0: number, y1: number): THREE.BufferGeometry {
  return lathe(tubeProfile(rIn, rOut, y0, y1), 48);
}

/** x 축 원기둥 */
function cylX(r: number, x0: number, x1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, 48);
  g.rotateZ(PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** x 축 관(로컬 y → x) */
function tubeX(rIn: number, rOut: number, x0: number, x1: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, x0, x1), 48);
  g.rotateZ(-PI / 2);
  return g;
}

/** 평기어 윗면·밑면의 흰 표시: 반지름 r0~r1, 폭 w, 높이 y0~y1, 로컬 각 psi (x = r cos ψ, z = −r sin ψ) */
function markBox(r0: number, r1: number, w: number, y0: number, y1: number, psi: number): THREE.BufferGeometry {
  const g = boxGeo(r0, r1, y0, y1, -w / 2, w / 2);
  g.rotateY(psi);
  return g;
}

export default function buildM507(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 바닥판 · 고정 축 ──
  g.add(named(mesh(boxGeo(-1.0, 0.72, 0.178, 0.28, 0.02, 0.53), castIron()), 'basePlate'));
  const fixedAxis = new THREE.Group();
  fixedAxis.position.set(0, 0, ZC);
  fixedAxis.add(named(mesh(cylY(0.0125, 0.282, 1.732), paint(0xe4e8ec)), 'shaftMP'));
  fixedAxis.add(named(mesh(cylY(0.05, 0.278, 0.31), darkSteel()), 'shaftFoot'));
  fixedAxis.add(named(mesh(cylY(0.022, 1.7, 1.736), brass()), 'shaftTop'));
  fixedAxis.add(named(mesh(tubeY(0.0115, 0.024, 1.584, 1.598), darkSteel()), 'armCollar'));
  const needleGeo = merge([tubeY(0.0115, 0.022, 1.568, 1.582), boxGeo(-0.004, 0.004, 1.571, 1.579, 0.018, 0.12)]); // 바늘이 흰 선보다 짧아서 선 끝과 나란한지 보인다
  fixedAxis.add(named(mesh(needleGeo, paint(0xd8261c)), 'needle'));
  g.add(fixedAxis);

  const white = (): THREE.Material => paint(0xffffff);

  // ── E·D 묶음(긴 대롱) ──
  const sleeveED = named(new THREE.Group(), 'sleeveED');
  sleeveED.position.set(0, 0, ZC);
  setMM(sleeveED, { axis: 'y' });
  sleeveED.add(named(mesh(tubeY(0.0135, 0.0225, 0.312, 1.565), paint(0x2f6fb0)), 'longSleeve'));
  const gearE = named(flat507({ teeth: 61, module: 0.7 / 110, bore: 0.0215, color: 0x2f6fb0, bodyName: 'gearEBody' }), 'gearE');
  gearE.position.set(0, 1.54, 0);
  gearE.rotation.x = -PI / 2;
  sleeveED.add(gearE);
  sleeveED.add(named(mesh(tubeY(0.0215, 0.036, 1.4755, 1.522), paint(0x2f6fb0)), 'neckE'));
  sleeveED.add(named(mesh(markBox(0.06, 0.193, 0.008, 1.559, 1.562, (31 * PI) / 61), white()), 'markE'));
  sleeveED.add(named(mesh(markBox(0.06, 0.185, 0.006, 1.559, 1.5615, (3 * PI) / 2), white()), 'lineE'));
  const gearD = named(new THREE.Group(), 'gearD');
  gearD.position.set(0, YO, 0);
  gearD.rotation.x = -PI / 2;
  const coneD = conic507({ teeth: 10, delta: Math.atan(0.1), tip: 0.13, root: 0.26, bore: 0.0215, flatBack: false, color: 0x7fb2e5, bodyName: 'gearDBody' });
  coneD.rotation.z = PI / 10;
  gearD.add(coneD);
  sleeveED.add(gearD);
  sleeveED.add(named(mesh(tubeY(0.0215, 0.04, 0.334, 0.352), paint(0x7fb2e5)), 'hubD'));
  sleeveED.add(named(mesh(tubeY(0.0215, 0.032, 1.25, 1.266), darkSteel()), 'collarA'));
  g.add(sleeveED);

  // ── H·A 묶음(짧은 대롱) ──
  const sleeveHA = named(new THREE.Group(), 'sleeveHA');
  sleeveHA.position.set(0, 0, ZC);
  setMM(sleeveHA, { axis: 'y' });
  // A 뒤 허브(1.328~1.346) 속에서 나눈 한 대롱 — 이름표 선이 밖에 보이는 윗부분에 닿게
  sleeveHA.add(mesh(tubeY(0.0235, 0.033, 1.268, 1.337), paint(0xe8632c)));
  sleeveHA.add(named(mesh(tubeY(0.0235, 0.033, 1.337, 1.4735), paint(0xe8632c)), 'shortSleeve'));
  const gearH = named(flat507({ teeth: 51, module: 0.7 / 92, bore: 0.032, color: 0xe8632c, bodyName: 'gearHBody' }), 'gearH');
  gearH.position.set(0, 1.44, 0);
  gearH.rotation.x = -PI / 2;
  sleeveHA.add(gearH);
  sleeveHA.add(named(mesh(markBox(0.06, 0.193, 0.008, 1.418, 1.421, PI / 51), white()), 'markH'));
  const gearA = named(new THREE.Group(), 'gearA');
  gearA.position.set(0, YO, 0);
  gearA.rotation.x = PI / 2;
  const coneA = conic507({ teeth: 10, delta: Math.atan(0.1), tip: 0.13, root: 0.26, bore: 0.032, flatBack: false, color: 0xf0a04b, bodyName: 'gearABody' });
  coneA.rotation.z = PI / 10;
  gearA.add(coneA);
  sleeveHA.add(gearA);
  sleeveHA.add(named(mesh(tubeY(0.032, 0.04, 1.328, 1.346), paint(0xf0a04b)), 'hubA'));
  g.add(sleeveHA);

  // ── C 묶음 ──
  const wheelC = named(new THREE.Group(), 'wheelC');
  wheelC.position.set(0, YO, ZC);
  setMM(wheelC, { axis: 'x' });
  const gearC = named(new THREE.Group(), 'gearC');
  gearC.rotation.y = -PI / 2;
  const coneC = conic507({ teeth: 100, delta: PI / 2 - Math.atan(0.1), tip: 0.13, root: 0.25, bore: 0, flatBack: true, color: 0x2fa36b, bodyName: 'gearCBody' });
  gearC.add(coneC);
  wheelC.add(gearC);
  wheelC.add(named(mesh(cylX(0.432, 0.078, 0.098), paint(0x2fa36b)), 'discC'));
  wheelC.add(named(mesh(boxGeo(0.0745, 0.08, 0.1, 0.4, -0.01, 0.01), white()), 'markC'));
  wheelC.add(named(mesh(cylX(0.09, 0.096, 0.15), darkSteel()), 'hubC'));
  wheelC.add(named(mesh(cylX(0.048, 0.148, 0.178), darkSteel()), 'collarC'));
  wheelC.add(named(mesh(cylX(0.03, 0.09, 0.47), paint(0xe4e8ec)), 'shaftA'));
  wheelC.add(named(mesh(tubeX(0.029, 0.048, 0.382, 0.405), darkSteel()), 'collarOutC'));
  g.add(wheelC);

  // ── C 받침 ──
  const postBoss = tubeX(0.0315, 0.075, 0.18, 0.38);
  postBoss.translate(0, YO, ZC);
  const col: V2[] = [[0.2, 0.278], [0.5, 0.278], [0.42, 0.34], [0.37, 0.46], [0.36, 0.6], [0.36, 0.79], [0.2, 0.79]];
  const colGeo = new THREE.ExtrudeGeometry(shapeFrom(col), { depth: 0.16, bevelEnabled: false, curveSegments: 1 });
  colGeo.translate(0, 0, 0.195);
  g.add(named(mesh(merge([postBoss, colGeo]), paint(0x46525e)), 'postA'));

  // ── 팔 묶음 ──
  const armMN = named(new THREE.Group(), 'armMN');
  armMN.position.set(0, 0, ZC);
  setMM(armMN, { axis: 'y' });
  const XN = -0.35;
  armMN.add(named(mesh(boxGeo(XN, -0.03, 1.645, 1.682, -0.028, 0.028), paint(0x30343a)), 'armBar'));
  armMN.add(named(mesh(tubeY(0.0135, 0.045, 1.6, 1.685), paint(0x30343a)), 'armBossM'));
  armMN.add(named(mesh(cylY(0.06, 1.586, 1.687, XN), paint(0x30343a)), 'armBossN'));
  armMN.add(named(mesh(cylY(0.035, 1.5635, 1.588, XN), brass()), 'collarN'));
  armMN.add(named(mesh(cylY(0.018, 1.388, 1.6, XN), steel()), 'studN'));
  armMN.add(named(mesh(cylY(0.042, 1.39, 1.417, XN), brass()), 'nutN'));
  armMN.add(named(mesh(cylY(0.022, 1.685, 1.8, XN), brass()), 'knob'));

  const planetFG = named(new THREE.Group(), 'planetFG');
  planetFG.position.set(XN, 0, 0);
  setMM(planetFG, { axis: 'y' });
  const gearF = named(flat507({ teeth: 49, module: 0.7 / 110, bore: 0.044, color: 0xf5c451, bodyName: 'gearFBody' }), 'gearF');
  gearF.position.set(0, 1.54, 0);
  gearF.rotation.x = -PI / 2;
  const gearG = named(flat507({ teeth: 41, module: 0.7 / 92, bore: 0.044, color: 0xc08fe8, bodyName: 'gearGBody' }), 'gearG');
  gearG.position.set(0, 1.44, 0);
  gearG.rotation.x = -PI / 2;
  planetFG.add(gearF, gearG);
  planetFG.add(named(mesh(tubeY(0.019, 0.045, 1.419, 1.5615), paint(0xf5c451)), 'barrelFG'));
  planetFG.add(named(mesh(markBox(0.06, 0.155, 0.008, 1.559, 1.562, PI / 49), white()), 'markF'));
  planetFG.add(named(mesh(markBox(0.06, 0.155, 0.008, 1.418, 1.421, PI / 41), white()), 'markG'));
  // 자전을 셀 수 있게 굵은 하얀 띠: F 윗면(이뿌리 안쪽)과 F·G 사이 통의 옆면
  planetFG.add(named(mesh(markBox(0.055, 0.14, 0.022, 1.559, 1.5615, PI / 49), white()), 'bandF'));
  planetFG.add(named(mesh(boxGeo(0.04, 0.048, 1.463, 1.517, -0.01, 0.01), white()), 'bandBarrel'));
  armMN.add(planetFG);
  g.add(armMN);

  // ── 회전 화살표(팔만) ──
  const arr = rotArrow(0.2, true);
  arr.position.set(0, 1.86, ZC);
  arr.rotation.x = -PI / 2;
  g.add(arr);

  // ── 이름표 13 ──
  g.add(
    leaderTo(tag('F', v(-0.82, 1.68, 0.3)), 'gearFBody'),
    leaderTo(tag('G', v(-0.84, 1.44, 0.3)), 'gearGBody'),
    leaderTo(tag('짧은 대롱', v(-0.66, 1.22, 0.3)), 'shortSleeve'),
    leaderTo(tag('A', v(-0.5, 1.03, 0.3)), 'gearABody'),
    leaderTo(tag('긴 대롱', v(-0.58, 0.76, 0.3)), 'longSleeve'),
    leaderTo(tag('D', v(-0.5, 0.54, 0.3)), 'gearDBody'),
    leaderTo(tag('n', v(-0.52, 1.92, 0.3)), 'armBossN'),
    leaderTo(tag('m', v(0.36, 1.92, 0.3)), 'shaftTop'),
    leaderTo(tag('E', v(0.76, 1.66, 0.3)), 'gearEBody'),
    leaderTo(tag('H', v(0.78, 1.42, 0.3)), 'gearHBody'),
    leaderTo(tag('C', v(0.66, 1.16, 0.3)), 'gearCBody'),
    leaderTo(tag('a', v(0.76, 0.92, 0.3)), 'shaftA'),
    leaderTo(tag('p', v(-0.42, 0.06, 0.3)), 'shaftFoot')
  );

  const deg = (r: number): number => (r * 180) / PI;
  let st = state507(0);
  const apply = (): void => {
    st = state507(tm);
    armMN.rotation.y = st.n;
    sleeveED.rotation.y = st.e;
    sleeveHA.rotation.y = st.h;
    wheelC.rotation.x = st.c;
    planetFG.rotation.y = st.fg;
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '팔이 돈 바퀴(입력)', value: (st.n / (2 * PI)).toFixed(2) },
      { label: 'E 바퀴가 돈 각', value: deg(st.e).toFixed(3) + '°' },
      { label: 'H 바퀴가 돈 각', value: deg(st.h).toFixed(3) + '° (E 와 반대)' },
      { label: 'C 바퀴가 돈 각(출력)', value: deg(st.c).toFixed(4) + '°' },
      { label: '느려지는 정도', value: 'C : 팔 = 1 : 25000 (원문과 같음)' },
      { label: '까닭', value: '61×41 = 2501 과 49×51 = 2499 의 작은 차이로 1 : 2500, C 에서 다시 1 : 10' },
      { label: '이 속도로 C 가 한 바퀴 도는 시간', value: '약 20시간 50분' },
      {
        label: '메모',
        value: '잇수는 모두 원문대로(A 10, C 100, D 10, E 61, F 49, G 41, H 51). 판화의 크기 비는 잇수와 달라 잇수를 따름. 빨간 바늘은 고정되어 있고, 그 아래 E 의 흰 선은 팔이 20 바퀴 도는 1분 동안 2.9° 벌어짐.바늘과 손잡이 꼭지는 보충'
      }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [-0.55, 1.95, 2.95], target: [-0.06, 1.02, 0.2] }
  };
}
