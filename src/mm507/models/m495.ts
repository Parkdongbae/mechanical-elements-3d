// 495 엔트위슬 유성 기어 — 고정 베벨 A, 축 D 와 함께 돌며 자전하는 B, 헐거운 출력 C(+드럼 C′). D 한 바퀴에 C 두 바퀴.
// 설계표 docs/mm507-sheets/495.md · 키트 kit/k495.ts. 모든 자세는 시간 t 만의 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { bevelGear, displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { K495, state495 } from '../kit/k495';
import { brass, castIron, chrome, darkSteel, paint } from '../../models/materials';
import { lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const PI = Math.PI;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const { Y, Z } = K495;

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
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

function polyGeo(pts: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shapeFrom(pts), { depth: z1 - z0, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, z0);
  return g;
}

/** 베벨 기어 + 색 바꾸기(이 고리·뒷판), 노란 표시는 숨김 */
function colouredBevel(bore: number, color: number): THREE.Group {
  const b = bevelGear(K495.TEETH, K495.MOD, { width: 0.08, spokes: 0, bore });
  const m = paint(color);
  (b.children[0] as THREE.Mesh).material = m;
  (b.children[2] as THREE.Mesh).material = m;
  b.children[3]!.visible = false;
  return b;
}

export default function buildM495(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 바닥판·받침 ──
  g.add(named(mesh(boxGeo(-1.5, 1.1, 0.18, 0.32, 0.02, 0.53), castIron()), 'basePlate'));
  const frameMat = paint(0x46525e);
  const bossL = tubeX(0.061, 0.13, -1.36, -1.18);
  bossL.translate(0, Y, Z);
  const legL = polyGeo([[-1.36, 1.0], [-1.36, 0.8], [-1.26, 0.55], [-1.22, 0.318], [-0.92, 0.318], [-1.05, 0.5], [-1.18, 0.72], [-1.18, 1.0]], 0.205, 0.345);
  g.add(named(mesh(merge([bossL, legL]), frameMat), 'frameL'));
  const bossR = tubeX(0.061, 0.14, 0.422, 0.64);
  bossR.translate(0, Y, Z);
  const postR = polyGeo([[0.5, 1.0], [0.5, 0.55], [0.42, 0.41], [0.28, 0.318], [0.8, 0.318], [0.69, 0.42], [0.62, 0.58], [0.62, 1.0]], 0.165, 0.385);
  g.add(named(mesh(merge([bossR, postR]), frameMat), 'frameR'));

  // ── 기어 A(고정) ──
  const gearA = named(new THREE.Group(), 'gearA');
  gearA.position.set(0.35, Y, Z);
  gearA.rotation.x = -PI / 2;
  setMM(gearA, { axis: 'x' });
  const bevA = colouredBevel(0.062, 0x2f6fb0);
  bevA.rotation.y = -PI / 2;
  gearA.add(bevA);
  g.add(gearA);

  // ── D 묶음: 축·덩이·E·B·풀리·깃 ──
  const shaftD = named(new THREE.Group(), 'shaftD');
  shaftD.position.set(0, Y, Z);
  setMM(shaftD, { axis: 'x' });
  shaftD.add(named(mesh(cylX(0.06, -1.43, 1.02), paint(0xd5dae0)), 'shaftBar'));
  shaftD.add(named(mesh(cylX(0.2, -0.14, 0.14), paint(0x5b3f8c)), 'hubBlock'));
  const pin = new THREE.CylinderGeometry(0.03, 0.03, 0.022, 24);
  pin.rotateX(PI / 2);
  pin.translate(0, 0, 0.201);
  shaftD.add(named(mesh(pin, brass()), 'crossPin'));
  const stud = new THREE.CylinderGeometry(0.042, 0.042, 0.318, 32);
  stud.translate(0, 0.309, 0);
  const cap = new THREE.SphereGeometry(0.042, 32, 12, 0, PI * 2, 0, PI / 2);
  cap.translate(0, 0.468, 0);
  shaftD.add(named(mesh(merge([stud, cap]), chrome()), 'studE'));
  shaftD.add(named(mesh(lathe(tubeProfile(0.042, 0.075, 0.195, 0.336), 40), brass()), 'spacer'));
  shaftD.add(named(mesh(lathe(tubeProfile(0.041, 0.085, 0.43, 0.458), 40), darkSteel()), 'collar'));

  const gearB = named(new THREE.Group(), 'gearB');
  gearB.position.set(0, 0.35, 0);
  setMM(gearB, { axis: 'y' });
  const bevB = colouredBevel(0.044, 0xe8632c);
  bevB.rotation.x = PI / 2;
  gearB.add(bevB);
  gearB.add(named(mesh(boxGeo(0.11, 0.31, 0.0555, 0.0625, -0.024, 0.024), paint(0x14202c)), 'markB')); // 주황 바탕에서 자전이 또렷하게 짙은 남색
  shaftD.add(gearB);

  const pulleyProf: V2[] = [[0.055, 0.74], [0.365, 0.74], [0.377, 0.79], [0.38, 0.86], [0.377, 0.93], [0.365, 0.98], [0.055, 0.98], [0.055, 0.74]];
  const pulleyGeo = lathe(pulleyProf, 64);
  pulleyGeo.rotateZ(-PI / 2);
  shaftD.add(named(mesh(pulleyGeo, paint(0x8a4b22)), 'pulleyRim'));
  const markD = merge([boxGeo(0.979, 0.986, 0.1, 0.34, -0.02, 0.02), boxGeo(0.78, 0.94, 0.374, 0.386, -0.02, 0.02)]);
  shaftD.add(named(mesh(markD, paint(0xf2b619)), 'markD'));
  shaftD.add(named(mesh(boxGeo(-1.424, -1.39, 0.05, 0.27, -0.032, 0.032), paint(0xf2b619)), 'flagD'));
  g.add(shaftD);

  // ── C 묶음: 기어 C + 드럼 C′ + 깃 ──
  const outputC = named(new THREE.Group(), 'outputC');
  outputC.position.set(0, Y, Z);
  setMM(outputC, { axis: 'x' });
  const gearC = named(new THREE.Group(), 'gearC');
  gearC.position.set(-0.35, 0, 0);
  const bevC = colouredBevel(0.062, 0x2fa36b);
  bevC.rotation.y = PI / 2;
  gearC.add(bevC);
  outputC.add(gearC);
  outputC.add(named(mesh(merge([tubeX(0.064, 0.13, -1.12, -0.404), tubeX(0.063, 0.165, -1.155, -1.115)]), paint(0xf0c95a)), 'drumC'));
  outputC.add(named(mesh(boxGeo(-1.1, -0.46, -0.016, 0.016, -0.136, -0.124), paint(0xd8261c)), 'markC'));
  outputC.add(named(mesh(boxGeo(-1.152, -1.118, -0.032, 0.032, -0.285, -0.15), paint(0xd8261c)), 'flagC'));
  g.add(outputC);

  // ── 회전 화살표 ──
  const arrIn = rotArrow(0.24, true);
  arrIn.rotation.y = PI / 2;
  arrIn.position.set(1.16, Y, Z);
  const arrOut = rotArrow(0.3, true);
  arrOut.rotation.y = PI / 2;
  arrOut.position.set(-0.75, Y, Z);
  g.add(arrIn, arrOut);

  // ── 이름표 8 ──
  g.add(
    leaderTo(tag('A 고정 기어', v(0.72, 1.68, 0.4)), 'gearA'),
    leaderTo(tag('B 도는 기어', v(-0.6, 1.84, 0.4)), 'gearB'),
    leaderTo(tag('C 출력 기어', v(-0.64, 0.6, 0.5)), 'gearC'),
    leaderTo(tag('C′ 드럼', v(-0.98, 1.58, 0.4)), 'drumC'),
    leaderTo(tag('D 축', v(-1.62, 0.78, 0.4)), 'shaftBar'),
    leaderTo(tag('E 짧은 축', v(0.2, 1.92, 0.4)), 'studE'),
    leaderTo(tag('입력 풀리', v(1.06, 0.56, 0.5)), 'pulleyRim'),
    leaderTo(tag('받침틀', v(0.3, 0.26, 0.7)), 'frameR')
  );

  let delta = 0;
  const apply = (): void => {
    const s = state495(tm);
    delta = s.delta;
    shaftD.rotation.x = s.delta;
    gearB.rotation.y = s.bRot;
    outputC.rotation.x = s.cRot;
    gearA.rotation.x = s.aRot;
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: 'D(입력)가 돈 바퀴', value: (delta / (2 * PI)).toFixed(2) },
      { label: 'C(출력)가 돈 바퀴', value: ((2 * delta) / (2 * PI)).toFixed(2) + ' — D 의 두 배' },
      { label: '두 배가 되는 까닭', value: 'B 의 공전으로 1 + B 의 자전으로 1' },
      { label: '메모', value: '기어 크기를 바꾸면 C 의 빠르기는 D 의 (1 + A 의 이 수 ÷ C 의 이 수) 배. C 쪽에 힘을 주면 거꾸로 D 가 절반 빠르기로 천천히 돈다' },
      { label: '메모', value: '원문의 "기어 E"는 기어 B 를 잘못 적은 것 — E 는 B 를 받치는 짧은 축. 노란 깃(D)과 빨간 깃(C′)은 빠르기를 견주려는 보충' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.4, 1.85, 3.85], target: [-0.14, 1.02, 0.25] }
  };
}
