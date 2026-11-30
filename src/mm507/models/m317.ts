// 317 복합 막대 보상 진자 — 황동(아래)·강(위)을 붙인 복합 막대는 더워지면 위로 휘어 추 W 둘을 올리고,
// 진자 막대는 늘어 큰 추 M 이 내려간다. 두 효과가 맞아 진동 중심(빨간 표시)은 그대로.
// 온도와 흔들림만 시간표, 막대 늘음·곡률·W 높이·무게 중심은 식. 설계표 docs/mm507-sheets/317.md · 부품은 kit/k317
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, shaftZ, tag } from '../kit';
import { darkSteel, paint } from '../../models/materials';
import { lathe, mesh, tubeProfile } from '../../models/parts/geom';
import { D2R, K317, pendulum317, state317, thermometer317 } from '../kit/k317';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K317;

export default function buildM317(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [px, py] = K.P;

  // 매달림 축(뒤판 보스) + 사이 관(darkSteel, 고정)
  const spacerGeo = lathe(tubeProfile(0.026, 0.045, -0.202, 0.019, 0), 40);
  spacerGeo.rotateX(Math.PI / 2);
  const spacer = mesh(spacerGeo, darkSteel());
  spacer.position.set(px, py, 0);
  g.add(shaftZ(px, py, 0.105, 0.025), spacer);

  const pend = pendulum317();
  pend.position.set(px, py, K.ZP);
  g.add(pend);

  // 진동 중심 표시선(고정, 뒤판 앞면에 0.002 박음)
  const line = mesh(new THREE.BoxGeometry(0.45, 0.014, 0.006), paint(0xd03020));
  line.name = 'centerLine';
  line.position.set(0.775, K.CG_Y, -0.298);
  g.add(line);

  const thermo = thermometer317();
  g.add(thermo);

  g.add(
    leaderTo(tag('진자 막대', v(0.75, 2.65, 0.3)), 'pendulumRod'),
    leaderTo(tag('복합 막대 C', v(-0.7, 2.4, 0.3)), 'barBrass'),
    leaderTo(tag('추 W', v(1.4, 2.25, 0.3)), 'weightWR'),
    leaderTo(tag('추 M', v(0.95, 0.85, 0.3)), 'bobM'),
    leaderTo(tag('진동 중심선', v(1.4, 1.2, 0.3)), 'centerLine'),
    leaderTo(tag('온도계', v(-1.65, 2.75, 0.3)), 'thermoColumn')
  );

  const col = thermo.userData.column;
  let t = 0;
  let st = state317(0);
  const place = (): void => {
    st = state317(t);
    pend.rotation.z = st.psi * D2R;
    pend.userData.update(st);
    col.scale.y = 0.04 * st.T;
  };
  place();

  return {
    group: g,
    view: { pos: [-0.3, 1.85, 5.6], target: [-0.3, 1.85, 0] },
    notes: () => [
      { label: '온도', value: st.T.toFixed(1) + '℃' },
      { label: '막대 길이(매달림~C)', value: st.Lc.toFixed(3) },
      { label: '추 W 높이(C 기준)', value: st.yW.toFixed(3) },
      { label: '진동 중심 높이', value: st.cgY.toFixed(3) + ' (그대로)' },
      { label: '메모', value: '황동이 아래라 더우면 막대가 위로 휘어 추 W 를 올린다 — 막대가 늘어 M 이 내려간 만큼 전체 중심이 다시 올라간다' },
      { label: '메모', value: '늘음과 휨은 보이게 과장했다(막대 약 170배). W 하나를 M 의 1/4 로 두어 W 가 막대 늘음의 3배만큼 오르게 골랐다. 막대·복합 막대 질량은 셈에서 뺐다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
