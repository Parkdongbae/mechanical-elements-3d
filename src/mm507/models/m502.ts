// 502 주전 기어열(에피사이클) — 고정 기어 A 위를 팔 C 가 실은 F·E 가 굴러가 D·B 를 팔과 반대로 돌린다(판화 502번 그대로).
// A 고정, 팔 입력 한 바퀴 10 초. 설계표 docs/mm507-sheets/502.md · 키트 kit/k502.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { gear502, K502, state502 } from '../kit/k502';
import { brass, darkSteel, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const K = K502; // xy 배율 1.08 — 기어·축·팔의 반지름과 축 사이를 같은 비로 키움(z 는 그대로)
const OY = 1.755; // 가운데 축 O (세 축 A·D, E·F, B 가 세로선 위). B 이끝이 쓰는 원 1.539 → y 0.216 ~ 3.294
const PY = 0.60 * K; // 팔 안 F·E 축 P (A+F = 20 모듈)
const QY = 1.17 * K; // 팔 안 B 축 Q (E+B = 19 모듈)

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const named = <T extends THREE.Object3D>(o: T, n: string): T => {
  o.name = n;
  return o;
};
/** z축 원기둥(부품 로컬), 반지름에 K 를 곱함, z z0 ~ z1 */
const zCyl = (r: number, z0: number, z1: number): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(r * K, r * K, z1 - z0, 32);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
};
/** z축 관(부품 로컬), 반지름에 K 를 곱함, z z0 ~ z1 */
const zTube = (rIn: number, rOut: number, z0: number, z1: number): THREE.BufferGeometry => {
  const g = lathe(tubeProfile(rIn * K, rOut * K, z0, z1), 48);
  g.rotateX(Math.PI / 2);
  return g;
};

/** 팔 윤곽: 눈 셋(반지름 0.081, 원점·P·Q)을 폭 0.0907 막대로 이은 한 Shape(겹치면 앞면이 지글거림) + 아래 눈 구멍 */
const armShape = (): THREE.Shape => {
  const R = 0.075 * K;
  const end = Math.acos((0.042 * K) / R); // ≈55.94° — 눈 호가 막대 몸통(x ±0.042)에 닿는 각
  const pts: V2[] = [];
  const arc = (cy: number, a0: number, a1: number): void => {
    const n = Math.max(2, Math.round(Math.abs(a1 - a0) / (3 * DEG)));
    for (let k = 0; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n;
      pts.push([Math.cos(a) * R, cy + Math.sin(a) * R]);
    }
  };
  // 오른쪽 반을 아래에서 위로: 아래 눈 −90°→end, 가운데 눈 −end→end, 위 눈 −end→90° (호 사이는 x 0.042 의 곧은 선)
  arc(0, -90 * DEG, end);
  arc(PY, -end, end);
  arc(QY, -end, 90 * DEG);
  for (let i = pts.length - 2; i >= 1; i--) pts.push([-pts[i]![0], pts[i]![1]]); // 왼쪽 반: x 부호를 바꿔 거꾸로
  const s = shapeFrom(pts);
  s.holes.push(circlePath(0, 0, 0.046 * K)); // 고정 축(0.045·K) 구멍은 아래 눈만
  return s;
};

export default function buildM502(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // 고정 받침(뒤판 앞면 z −0.30 에 0.002 묻힘) · 고정 축 · 마개(축 앞 끝 0.235 를 숨김)
  const post = named(mesh(merge([zCyl(0.11, -0.302, -0.062), zCyl(0.44, -0.301, -0.27)]), paint(0xb9c0c7)), 'post'); // 넓은 바닥테는 기어 A 밖으로 보임
  post.position.set(0, OY, 0);
  const stud = named(mesh(zCyl(0.045, -0.10, 0.235), steel()), 'stud');
  stud.position.set(0, OY, 0);
  const cap = named(mesh(zCyl(0.065, 0.219, 0.245), darkSteel()), 'cap');
  cap.position.set(0, OY, 0);
  g.add(post, stud, cap);

  // 기어 A(고정, 짙은 남회색) — 하얀 줄은 반지름 0.10 부터(D 허브 0.080 과 만나지 않게)
  const gearA = gear502(23, 0.044, 0x3d4a58, 0, 0.10);
  gearA.name = 'gearA';
  gearA.position.set(0, OY, -0.020);
  g.add(gearA);

  // 팔 묶음 — rotation.z = φ
  const armC = named(new THREE.Group(), 'armC');
  armC.position.set(0, OY, 0);
  setMM(armC, { axis: 'z' }); // 검사 표식
  g.add(armC);

  // 팔(노랑, 한 메시, z 0.165 ~ 0.215)
  const armBarGeo = extrude(armShape(), 0.05);
  armBarGeo.translate(0, 0, 0.19);
  armC.add(named(mesh(armBarGeo, paint(0xf2b619)), 'armBar'));

  // 팔에 박힌 축 P·Q + 뒤 머리(팔 앞으로 0.007 나온 끝이 판화의 작은 원)
  const pinP = named(mesh(zCyl(0.04, -0.092, 0.222), steel()), 'pinP');
  pinP.position.set(0, PY, 0);
  const pinPHead = named(mesh(zCyl(0.062, -0.094, -0.074), darkSteel()), 'pinPHead');
  pinPHead.position.set(0, PY, 0);
  const pinQ = named(mesh(zCyl(0.036, 0.016, 0.222), steel()), 'pinQ');
  pinQ.position.set(0, QY, 0);
  const pinQHead = named(mesh(zCyl(0.056, 0.014, 0.034), darkSteel()), 'pinQHead');
  pinQHead.position.set(0, QY, 0);
  armC.add(pinP, pinPHead, pinQ, pinQHead);

  // F·E 묶음 — rotation.z = ε. F(주황, 뒤 z −0.020) + E(파랑, 창 다섯으로 F 가 보임, 앞 z 0.095) + 이음 관(한 몸)
  const compoundFE = named(new THREE.Group(), 'compoundFE');
  compoundFE.position.set(0, PY, 0);
  setMM(compoundFE, { axis: 'z' }); // 검사 표식
  const gearF = gear502(17, 0.069, 0xe8632c);
  gearF.name = 'gearF';
  gearF.position.z = -0.020;
  const gearE = gear502(23, 0.069, 0x2f7fd0, 5);
  gearE.name = 'gearE';
  gearE.position.z = 0.095;
  const sleeveFE = named(mesh(zTube(0.041, 0.07, -0.070, 0.161), brass()), 'sleeveFE');
  compoundFE.add(gearF, gearE, sleeveFE);
  armC.add(compoundFE);

  // D 묶음 — 제자리에서 rotation.z = δ (중심이 O 와 같아 공전 없음)
  const gearDGroup = named(new THREE.Group(), 'gearDGroup');
  const gearD = gear502(17, 0.079, 0x2fa36b);
  gearD.name = 'gearD';
  gearD.position.z = 0.095;
  const hubD = named(mesh(zTube(0.046, 0.08, 0.030, 0.161), brass()), 'hubD');
  gearDGroup.add(gearD, hubD);
  armC.add(gearDGroup);

  // B 묶음 — rotation.z = β (팔 둘레를 공전)
  const gearBGroup = named(new THREE.Group(), 'gearBGroup');
  gearBGroup.position.set(0, QY, 0);
  const gearB = gear502(15, 0.061, 0xb0468f);
  gearB.name = 'gearB';
  gearB.position.z = 0.095;
  const hubB = named(mesh(zTube(0.037, 0.062, 0.038, 0.161), brass()), 'hubB');
  gearBGroup.add(gearB, hubB);
  armC.add(gearBGroup);

  // 손잡이(보충) — 나무 몸 + 강철 심, 자리 (0, 0.324), 심은 팔에 0.005 묻힘
  const handle = named(new THREE.Group(), 'handle');
  handle.position.set(0, 0.30 * K, 0);
  handle.add(mesh(zCyl(0.03, 0.25, 0.36), wood(0x8a4b22)));
  handle.add(mesh(zCyl(0.012, 0.21, 0.26), steel()));
  armC.add(handle);

  // 회전 화살표(팔의 방향)
  const arrow = rotArrow(0.52, true);
  arrow.position.set(0, OY, 0.27);
  g.add(arrow);

  // 이름표 여덟(이름표 표 그대로 — 팔·B 가 쓰는 원 바깥 네 구석)
  g.add(
    leaderTo(tag('A 고정 기어', v(-1.52, 0.5, 0.1)), 'gearA'),
    leaderTo(tag('B 끝 기어', v(1.36, 3.06, 0.1)), 'gearB'),
    leaderTo(tag('C 도는 팔', v(-1.4, 3.06, 0.1)), 'armBar'),
    leaderTo(tag('D 출력 기어', v(1.55, 0.5, 0.1)), 'gearD'),
    leaderTo(tag('E 큰 기어', v(-1.8, 2.6, 0.1)), 'gearE'),
    leaderTo(tag('F 작은 기어', v(1.82, 2.6, 0.1)), 'gearF'),
    leaderTo(tag('손잡이', v(-1.85, 1.5, 0.1)), 'handle'),
    leaderTo(tag('고정 받침', v(1.86, 1.15, 0.1)), 'post')
  );

  // 자세: t 하나에서 매번 다시 계산(결정적)
  const apply = (): void => {
    const s = state502(t);
    armC.rotation.z = s.phi;
    compoundFE.rotation.z = s.eps;
    gearDGroup.rotation.z = s.delta;
    gearBGroup.rotation.z = s.beta;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.65, 2.0, 4.9], target: [0.0, 1.74, 0.05] },
    notes: () => {
      const s = state502(t);
      return [
        { label: '팔 C(입력)가 돈 바퀴', value: (s.phi / TAU).toFixed(2) },
        { label: 'E·F 가 돈 바퀴', value: s.turnsFE.toFixed(2) + ' — 팔 × 2.353' },
        { label: 'D 가 돈 바퀴', value: s.turnsD.toFixed(2) + ' — 팔 × 0.830, 반대로' },
        { label: 'B 가 돈 바퀴', value: s.turnsB.toFixed(2) + ' — 팔 × 1.075, 반대로' },
        { label: '잇수(판화에서 셈)', value: 'A 23 · F 17 · E 23 · D 17 · B 15' },
        { label: '메모', value: '여기서는 A 를 고정하고 팔을 돌린다. A 와 팔을 함께 돌리면 D = 1.830×A − 0.830×C, B = 2.075×A − 1.075×C. A 와 D 를 돌리면 팔 C = (529×A − 289×D)÷240 으로 합쳐진다' },
        { label: '메모', value: '원문은 E 가 B 와 물리거나 D 와 물리는 두 경우를 따로 말하지만, 판화에는 둘 다 물려 있어 한 번에 보인다. 손잡이는 보충' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
