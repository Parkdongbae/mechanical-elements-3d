// 503 베벨 기어 주전 기어열 — 축 A 에 헐겁게 낀 베벨 기어 C(아래)·D(위) 사이에 팔 끝의 작은 베벨 기어 B 가 물린다.
// 팔은 두 바퀴의 평균만큼 돈다(팔 = (C + D)/2). 같이 → D 만 → 반대로, 세 단계를 되풀이.
// 설계표 docs/mm507-sheets/503.md · 키트 kit/k503.ts. 모든 자세는 시간 t 만의 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { bevel503, state503 } from '../kit/k503';
import { brass, castIron, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';

const PI = Math.PI;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const OY = 1.05;
const OZ = 0.275;

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 세로 원기둥(축 y) */
function cylY(r: number, y0: number, y1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, 48);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 가로 원기둥(축 x) */
function cylX(r: number, x0: number, x1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, 48);
  g.rotateZ(PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 세로 관(안, 바깥, a ~ b) */
function tubeY(rIn: number, rOut: number, y0: number, y1: number): THREE.BufferGeometry {
  return lathe(tubeProfile(rIn, rOut, y0, y1), 48);
}

/** C(sign −1)·D(sign +1) 묶음. D 는 C 의 위아래 거울 */
function buildWheel(sign: 1 | -1, name: string, gearName: string, flagName: string, gearColor: number, flagColor: number): THREE.Group {
  const w = named(new THREE.Group(), name);
  w.position.set(0, OY, OZ);
  setMM(w, { axis: 'y' });
  const gear = bevel503(36, Math.atan(2), 0.028, gearColor);
  gear.name = gearName;
  gear.position.set(0, sign * 0.2115, 0);
  gear.rotation.x = sign * (PI / 2);
  w.add(gear);
  const a = (y0: number, y1: number): [number, number] => (sign > 0 ? [y0, y1] : [-y1, -y0]);
  const inner = a(0.08, 0.1285);
  const outer = a(0.2435, 0.273);
  w.add(named(mesh(tubeY(0.028, 0.057, inner[0], inner[1]), brass()), name + 'HubIn'));
  w.add(named(mesh(tubeY(0.028, 0.091, outer[0], outer[1]), brass()), name + 'HubOut'));
  const f1 = a(0.242, 0.262);
  const f2 = a(0.244, 0.3);
  const flag = merge([boxGeo(0.25, 0.475, f1[0], f1[1], -0.018, 0.018), boxGeo(0.455, 0.473, f2[0], f2[1], -0.03, 0.03)]);
  w.add(named(mesh(flag, paint(flagColor)), flagName));
  return w;
}

export default function buildM503(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 바닥판·받침틀 ──
  g.add(named(mesh(boxGeo(-0.72, 0.72, 0.18, 0.3, 0.02, 0.53), castIron()), 'basePlate'));
  const frame = named(new THREE.Group(), 'frame');
  const frameMat = paint(0x46525e);
  frame.add(mesh(merge([boxGeo(-0.68, -0.6, 0.298, 1.582, 0.225, 0.325), boxGeo(0.6, 0.68, 0.298, 1.582, 0.225, 0.325)]), frameMat));
  const beamShape = new THREE.Shape();
  beamShape.moveTo(-0.68, 0.225);
  beamShape.lineTo(0.68, 0.225);
  beamShape.lineTo(0.68, 0.325);
  beamShape.lineTo(-0.68, 0.325);
  beamShape.closePath();
  beamShape.holes.push(circlePath(0, OZ, 0.0275));
  const beamGeo = new THREE.ExtrudeGeometry(beamShape, { depth: 0.12, bevelEnabled: false, curveSegments: 48 });
  beamGeo.rotateX(PI / 2);
  beamGeo.translate(0, 1.7, 0);
  frame.add(mesh(beamGeo, frameMat));
  const bearing = mesh(tubeY(0.0275, 0.07, 0.298, 0.46), brass());
  bearing.position.set(0, 0, OZ);
  frame.add(bearing);
  g.add(frame);

  // ── 팔 묶음: 축 A·팔 통 F·막대·짧은 축·고리·멈춤 고리·B ──
  const arm = named(new THREE.Group(), 'armGroup');
  arm.position.set(0, OY, OZ);
  setMM(arm, { axis: 'y' });
  const shaftMat = paint(0xd5dae0);
  arm.add(named(mesh(cylY(0.026, -0.02, 0.78), shaftMat), 'shaftTop'));
  arm.add(named(mesh(cylY(0.026, -0.748, 0.0), shaftMat), 'shaftBottom'));
  const yellow = paint(0xf2b619);
  arm.add(named(mesh(cylY(0.057, -0.078, 0.078), yellow), 'bossF'));
  arm.add(named(mesh(cylX(0.034, 0.03, 0.216), yellow), 'armBar'));
  arm.add(named(mesh(cylX(0.027, 0.2, 0.512), steel()), 'studG'));
  arm.add(named(mesh(cylX(0.057, 0.214, 0.249), darkSteel()), 'ringIn'));
  arm.add(named(mesh(cylX(0.057, 0.461, 0.487), yellow), 'nutG'));
  arm.add(named(mesh(merge([cylY(0.05, -0.302, -0.276), cylY(0.05, 0.276, 0.302)]), darkSteel()), 'stopRings'));

  const bGroup = named(new THREE.Group(), 'gearBGroup');
  bGroup.position.set(0.423, 0, 0);
  const gearB = bevel503(18, Math.atan(0.5), 0.028, 0xe8632c);
  gearB.name = 'gearB';
  gearB.rotation.y = -PI / 2;
  bGroup.add(gearB);
  bGroup.add(named(mesh(boxGeo(0.032, 0.039, -0.016, 0.016, 0.066, 0.172), paint(0xffffff)), 'markB'));
  arm.add(bGroup);
  g.add(arm);

  // ── C·D 묶음 ──
  const wheelC = buildWheel(-1, 'wheelC', 'gearC', 'flagC', 0x2fa36b, 0xc8ff9a);
  const wheelD = buildWheel(1, 'wheelD', 'gearD', 'flagD', 0x2f6fb0, 0x9fe0ff);
  g.add(wheelC, wheelD);

  // ── 회전 화살표 ──
  const mkArrow = (y: number, ccw: boolean, name: string): THREE.Group => {
    const a = named(new THREE.Group(), name);
    const r = rotArrow(0.2, ccw);
    r.rotation.x = -PI / 2;
    a.add(r);
    a.position.set(0, y, OZ);
    return a;
  };
  const arrD = mkArrow(1.47, true, 'arrowD');
  const arrCccw = mkArrow(0.65, true, 'arrowCccw');
  const arrCcw = mkArrow(0.65, false, 'arrowCcw');
  g.add(arrD, arrCccw, arrCcw);

  // ── 이름표 8 ──
  g.add(
    leaderTo(tag('A 축 위', v(-0.42, 1.84, 0.3)), 'shaftTop'),
    leaderTo(tag('A 축 아래', v(-0.98, 0.52, 0.3)), 'shaftBottom'),
    leaderTo(tag('B 기어', v(0.97, 1.36, 0.3)), 'gearB'),
    leaderTo(tag('C 기어', v(-0.97, 0.8, 0.3)), 'gearC'),
    leaderTo(tag('D 기어', v(-0.97, 1.4, 0.3)), 'gearD'),
    leaderTo(tag('F 팔', v(-0.94, 1.1, 0.3)), 'bossF'),
    leaderTo(tag('G 팔', v(0.94, 1.05, 0.3)), 'nutG'),
    leaderTo(tag('받침틀', v(0.95, 0.62, 0.3)), 'frame')
  );

  let st = state503(0);
  const apply = (): void => {
    st = state503(tm);
    wheelC.rotation.y = st.gamma;
    wheelD.rotation.y = st.delta;
    arm.rotation.y = st.phi;
    bGroup.rotation.x = st.psi;
    arrD.visible = st.moving;
    arrCccw.visible = st.moving && st.phase === 0;
    arrCcw.visible = st.moving && st.phase === 2;
  };
  apply();

  const fix = (x: number): string => (Math.abs(x) < 0.005 ? 0 : x).toFixed(2);
  return {
    group: g,
    notes: () => [
      { label: '지금 단계', value: ['① C 와 D 를 같이 돌림', '② C 는 멈추고 D 만 돌림', '③ C 와 D 를 반대로 돌림'][st.phase]! },
      { label: '이 단계에서 C · D 가 돈 바퀴', value: fix(st.cTurn) + ' · ' + fix(st.dTurn) },
      { label: '팔이 돈 바퀴 = (C + D)÷2', value: fix((st.cTurn + st.dTurn) / 2) },
      { label: 'B 가 팔 위에서 돈 바퀴 = C − D', value: fix(st.cTurn - st.dTurn) },
      { label: '메모', value: '두 바퀴의 회전이 합쳐져 팔은 늘 그 평균만큼 돈다 — 자동차의 차동 장치와 같다. 반대로 팔과 C 를 돌리면 D = 2×팔 − C 로 합쳐진다' },
      { label: '메모', value: '원문에 잇수가 없어 판화의 크기대로 C·D 는 이 36, B 는 이 18 로 했다. 깃발·하얀 이·받침틀은 보충' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.4, 1.7, 3.1], target: [0.02, 0.99, 0.25] }
  };
}
