// 319 보상 균형 바퀴 — 안쪽 강·바깥 황동 복합 막대 둘이 더우면 안으로 휘어 추 b·b′ 가 축 쪽으로 다가와 관성이 준다.
// 약해진 스프링으로도 같은 빠르기(2 s)로 흔들린다. 온도와 바퀴 흔들림만 시간표, 곡률·추 자리·관성은 식.
// 설계표 docs/mm507-sheets/319.md · 부품은 kit/k319
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, shaftZ, tag } from '../kit';
import { darkSteel } from '../../models/materials';
import { lathe, mesh, tubeProfile } from '../../models/parts/geom';
import { D2R, K319, balance319, refCircle319, state319, thermometer319 } from '../kit/k319';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K319;

export default function buildM319(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [ox, oy] = K.O;

  // 축 a(뒤판 보스) + 뒤 사이 관(darkSteel, 고정)
  const spacerGeo = lathe(tubeProfile(0.036, 0.06, -0.202, -0.011, 0), 40);
  spacerGeo.rotateX(Math.PI / 2);
  const spacer = mesh(spacerGeo, darkSteel());
  spacer.position.set(ox, oy, 0);
  g.add(shaftZ(ox, oy, 0.1025, 0.035), spacer);

  const wheel = balance319();
  wheel.position.set(ox, oy, 0);
  g.add(wheel);

  g.add(refCircle319());
  const thermo = thermometer319();
  g.add(thermo);

  g.add(
    leaderTo(tag('a 주 막대', v(0.95, 3.1, 0.3)), 'mainBar'),
    leaderTo(tag('복합 막대 t', v(1.5, 2.6, 0.3)), 'rimBrassT'),
    leaderTo(tag('추 b', v(1.65, 1.0, 0.3)), 'weightB'),
    leaderTo(tag('추 b′', v(-0.75, 3.05, 0.3)), 'weightB2'),
    leaderTo(tag('조정 나사', v(-1.0, 0.4, 0.3)), 'timingScrewB'),
    leaderTo(tag('기준 원', v(1.3, 0.5, 0.3)), 'refCircle'),
    leaderTo(tag('온도계', v(-1.75, 2.58, 0.3)), 'thermoColumn')
  );

  const col = thermo.userData.column;
  let t = 0;
  let st = state319(0);
  const place = (): void => {
    st = state319(t);
    wheel.rotation.z = st.beta * D2R;
    wheel.userData.update(st);
    col.scale.y = 0.04 * st.T;
  };
  place();

  return {
    group: g,
    view: { pos: [-0.1, 1.75, 5.8], target: [-0.1, 1.75, 0] },
    notes: () => [
      { label: '온도', value: st.T.toFixed(1) + '℃' },
      { label: '추 거리(축에서)', value: st.rb.toFixed(3) },
      { label: '관성', value: (st.inertia * 100).toFixed(1) + ' %' },
      { label: '스프링 세기', value: (st.stiff * 100).toFixed(1) + ' % (더우면 약해짐)' },
      { label: '흔들림 주기', value: '2.00 s (그대로)' },
      { label: '메모', value: '황동이 바깥이라 더우면 띠가 안으로 휘어 추가 축에 가까워진다 — 바퀴가 돌리기 쉬워진 만큼 약해진 스프링으로도 같은 빠르기로 흔들린다' },
      { label: '메모', value: '휨은 보이게 과장했다(관성 −19 %, 실제 스프링 세기 변화의 약 40배). 균형 스프링은 판화에 없어 그리지 않았고, 관성은 두 추만 셈했다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
