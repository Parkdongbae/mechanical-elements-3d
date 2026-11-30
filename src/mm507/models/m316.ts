// 316 수은 보상 진자 — 더우면 막대가 늘어 단지가 내려가지만 수은이 부풀어 차오르고,
// 수은 무게 중심(진동 중심)은 늘 같은 높이 0.89. 온도와 흔들림만 시간표, 늘음·높이는 식.
// 설계표 docs/mm507-sheets/316.md · 부품은 kit/k316
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, shaftZ, tag } from '../kit';
import { darkSteel, paint } from '../../models/materials';
import { lathe, mesh, tubeProfile } from '../../models/parts/geom';
import { D2R, K316, pendulum316, state316, thermometer316 } from '../kit/k316';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K316;
// 한 변수에서 나온 고정 표시선: 수은 중심(10℃, ψ=0)과 단지 바닥(10℃)
const CG_Y = K.P[1] - K.LA0 + K.BOT + K.H0 / 2; // 0.89
const BASE_Y = K.P[1] - K.LA0 - 1.20; // 0.48

export default function buildM316(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [px, py] = K.P;

  // 매달림 축(뒤판 보스, 끝 너트 0.0826~0.105) + 사이 관(darkSteel, 고정)
  const spacerGeo = lathe(tubeProfile(0.026, 0.045, -0.20, 0.019, 0));
  spacerGeo.rotateX(Math.PI / 2);
  const spacer = mesh(spacerGeo, darkSteel());
  spacer.name = 'spacer';
  spacer.position.set(px, py, 0);
  g.add(shaftZ(px, py, 0.105, 0.025), spacer);

  // 진자 그룹(위치 P·z 0.05, rotation.z = ψ)
  const pend = pendulum316();
  pend.position.set(px, py, K.ZP);
  g.add(pend);

  // 진동 중심 표시선(고정, 뒤판 앞면에 붙음)
  const line = mesh(new THREE.BoxGeometry(0.45, 0.014, 0.006), paint(0xd03020));
  line.name = 'centerLine';
  line.position.set(0.725, CG_Y, -0.297);
  g.add(line);

  // 10℃ 단지 바닥선(고정) — 단지가 내려간 양을 읽게
  const base = mesh(new THREE.BoxGeometry(0.30, 0.010, 0.006), paint(0x8a8f96));
  base.name = 'baseLine10';
  base.position.set(0.65, BASE_Y, -0.297);
  g.add(base);

  const thermo = thermometer316();
  g.add(thermo);

  // 이름표 6 — 이름표 표 그대로
  g.add(
    leaderTo(tag('진자 막대', v(0.85, 2.45, 0.3)), 'pendulumRod'),
    leaderTo(tag('수은 병', v(1.10, 1.55, 0.3)), 'jarGlass'),
    leaderTo(tag('수은', v(1.10, 1.15, 0.3)), 'mercury'),
    leaderTo(tag('진동 중심선', v(1.35, 0.62, 0.3)), 'centerLine'),
    leaderTo(tag('무게 중심', v(-0.92, 0.80, 0.3)), 'cgRing'),
    leaderTo(tag('온도계', v(-1.65, 2.65, 0.3)), 'thermoColumn')
  );

  const col = thermo.userData.column;
  let t = 0;
  let st = state316(0);
  const place = (): void => {
    st = state316(t);
    pend.rotation.z = st.psi * D2R;
    pend.userData.update(st);
    col.scale.y = 0.04 * st.T;
  };
  place();

  return {
    group: g,
    view: { pos: [-0.30, 1.78, 5.6], target: [-0.30, 1.78, 0] },
    notes: () => [
      { label: '온도', value: st.T.toFixed(1) + '℃' },
      { label: '막대 길이(매달림~뚜껑)', value: st.La.toFixed(3) },
      { label: '수은 높이', value: st.h.toFixed(3) },
      { label: '진동 중심 높이', value: st.cY.toFixed(3) + ' (그대로)' },
      { label: '메모', value: '더우면 막대가 늘어 병이 내려가지만 수은이 부풀어 위로 차올라, 수은 덩어리의 중심 높이가 그대로다' },
      { label: '메모', value: '늘음은 보이게 과장했다 — 막대는 실제의 약 180배, 수은은 약 50배. 판화처럼 병에 수은을 가득 채웠기 때문에 두 배율이 다르며, 수은 늘음의 절반이 막대 늘음과 같게 골랐다(유리·막대 질량과 유리 늘음은 셈에서 뺌)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
