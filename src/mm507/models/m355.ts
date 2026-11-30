// 355 자이로스코프 — 빠르게 도는 원판이 든 고리를 한쪽 핀 끝만 기둥 잔에 얹어도 떨어지지 않고 기둥 둘레를 돈다(세차).
// 세차 각속도는 시간표가 아니라 식 Ω = m·g·r ÷ (I·ω) 에서. 화면 자전만 실제의 1/25.
// 설계표 docs/mm507-sheets/355.md · 키트 kit/k355.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K355, gyro355, pillar355, state355 } from '../kit/k355';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM355(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand(), pillar355());

  const gyro = gyro355();
  const diskSpin = gyro.getObjectByName('diskSpin') as THREE.Group;
  // 원판 축 끝 바깥의 작은 자전 화살표(세차 묶음 자식)
  const spinArrow = rotArrow(0.2, true);
  spinArrow.position.set(0.5, K355.YR, 0);
  spinArrow.rotation.y = Math.PI / 2;
  gyro.add(spinArrow);
  g.add(gyro);

  // 세차 화살표(기둥 위, 눕힘 — 위에서 보아 반시계)
  const precArrow = rotArrow(0.4, true);
  precArrow.rotation.x = -Math.PI / 2;
  precArrow.position.set(K355.P[0], 1.25, K355.P[2]);
  g.add(precArrow);

  g.add(
    leaderTo(tag('원판 C', v(0.55, 1.22, 0.5)), 'diskRim'),
    leaderTo(tag('고리 A', v(0.58, 0.42, 0.5)), 'ringA'),
    leaderTo(tag('핀 F', v(-0.6, 1.2, 0.5)), 'pintleF'),
    leaderTo(tag('기둥 G', v(-0.62, 0.42, 0.5)), 'pillarG'),
    leaderTo(tag('원판 축', v(0.6, 0.82, 0.5)), 'spindle')
  );

  let psi = 0;
  const apply = (): void => {
    const st = state355(t);
    psi = st.psi;
    gyro.rotation.y = st.psi;
    diskSpin.rotation.x = st.spin;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.05, 1.15, 2.25], target: [0, 0.72, 0.275] },
    notes: () => [
      { label: '세차 각', value: ((((psi * 180) / Math.PI) % 360 + 360) % 360).toFixed(0) + '°' },
      { label: '세차 Ω', value: 'm·g·r ÷ (I·ω) = 22.7 × 9.81 × 0.260 ÷ (0.298 × 150) = 1.30 rad/s' },
      { label: '학생 메모', value: '원판을 두 배 빠르게 돌리면 세차는 절반으로 느려진다' },
      { label: '화면', value: '원판 자전은 실제(초당 24 바퀴)의 1/25 빠르기로 그렸다' },
      { label: '원리', value: '중력이 고리를 기울이려는 돌림힘이 회전축을 옆으로 돌려, 떨어지는 대신 기둥 둘레를 돈다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
