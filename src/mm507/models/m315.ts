// 315 원뿔 진자 — 가는 철사로 매단 막대가 회전 축 팔 끝 고리에 끼어 끌려 돌며 원뿔을 그린다. 축은 뒤에서 오는 축과 베벨 기어 1:1 로 돈다.
// 설계표 docs/mm507-sheets/315.md · 키트 kit/k315.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { bevelGear, displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K315, arm315, frame315, pendulum315, state315 } from '../kit/k315';
import { steel } from '../../models/materials';
import { mesh } from '../../models/parts/geom';

const PI = Math.PI;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM315(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand(), frame315());

  const pend = pendulum315();
  const arm = arm315();
  const spindle = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.86, 32), steel());
  spindle.name = 'spindle';
  spindle.position.set(0, 0.63, K315.ZC);
  // 원통은 가운데 둘레로 돌려도 모양이 같지만 기어 묶음과 한 몸으로 도는 것을 분명히 하려고 같은 각을 준다
  g.add(pend.spin, arm, spindle);

  // 축 베벨 기어: 같은 회전 묶음 + 안쪽 rotation.x = π/2(이가 아래)
  const gearSpin = new THREE.Group();
  gearSpin.position.set(0, 0.58, K315.ZC);
  const spindleGear = new THREE.Group();
  spindleGear.name = 'spindleGear';
  spindleGear.rotation.x = PI / 2;
  spindleGear.add(bevelGear(12, 0.025, { bore: 0.032 }));
  gearSpin.add(spindleGear);
  g.add(gearSpin);

  // 구동 베벨 기어 + 구동 축(뒤에서 옴)
  const driveGear = new THREE.Group();
  driveGear.name = 'driveGear';
  driveGear.position.set(0, 0.43, 0.13);
  driveGear.add(bevelGear(12, 0.025, { bore: 0.032 }));
  const shaft = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.43, 32).rotateX(PI / 2), steel());
  shaft.name = 'driveShaft';
  shaft.position.z = -0.215;
  driveGear.add(shaft);
  g.add(driveGear);

  const arrow = rotArrow(0.3, false);
  arrow.rotation.x = -PI / 2;
  arrow.position.set(0, 1.12, K315.ZC);
  g.add(arrow);

  g.add(
    leaderTo(tag('가는 철사', v(-1.05, 3.05, 0.3)), 'suspensionWire'),
    leaderTo(tag('진자 막대', v(-1.25, 2.4, 0.3)), 'pendulumRod'),
    leaderTo(tag('추', v(1.1, 1.85, 0.3)), 'pendulumBob'),
    leaderTo(tag('구동 팔', v(1.2, 1.15, 0.3)), 'drivingArm'),
    leaderTo(tag('세운 회전 축', v(-1.3, 0.75, 0.3)), 'spindle'),
    leaderTo(tag('베벨 기어', v(1.2, 0.45, 0.3)), 'spindleGear')
  );

  let chi = 0;
  const apply = (): void => {
    const st = state315(t);
    chi = st.chi;
    const r = (-st.chi * PI) / 180;
    pend.spin.rotation.y = r;
    arm.rotation.y = r;
    spindle.rotation.y = r;
    gearSpin.rotation.y = r;
    driveGear.rotation.z = (st.driveAngle * PI) / 180;
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '회전 각', value: (((chi % 360) + 360) % 360).toFixed(0) + '°' },
      { label: '원뿔 반각', value: '12.6°' },
      { label: '한 바퀴', value: '2.66 초' },
      { label: '원리', value: '추가 반지름 l·sin α 인 원을 각속도 ω 로 돌면 철사(막대) 힘 T 가 위로 T·cos α = m·g, 안으로 T·sin α = m·ω²·l·sin α 를 맡는다 → ω² = g / (l·cos α) = g / h. 매단 점에서 추까지 높이 h 만으로 빠르기가 정해진다' },
      { label: '수치', value: '여기서 h = 1.757 이라(보기 단위 1 m) ω = 2.36 rad/s, 한 바퀴 2.66 초 — 더 빨리 돌리면 h 가 줄어 원뿔이 벌어지고, 느리면 오므라든다' },
      { label: '팔의 일', value: '팔이 반지름 0.48 로 원뿔을 정해 주고 그 원뿔에 맞는 빠르기로 끌어, 진자는 앞뒤로 흔들리지 않고 고르게 돈다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
    view: { pos: [1.2, 2.3, 4.7], target: [0, 1.62, 0.2] }
  };
}
