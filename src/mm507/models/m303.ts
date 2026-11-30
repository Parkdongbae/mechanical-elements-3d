// 303 데드비트(정지) 추 탈진기 — 289 배치의 거울. 진자 각만 시간표, 목발 포크가 핀을 끼고 닻을, 닻의 팔레트가 바퀴를 제어한다.
// 설계표 docs/mm507-sheets/303.md · 부품·접촉 계산은 kit/k303
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { D2R } from '../kit/k289';
import { K303, anchor303, escWheel303, pendulum303, state303 } from '../kit/k303';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K303;

export default function buildM303(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [wx, wy] = K.W;
  const [ax, ay] = K.A_AXIS;
  const [px, py] = K.P;

  const wheel = escWheel303();
  wheel.position.set(wx, wy, 0);
  const anchor = anchor303();
  anchor.position.set(ax, ay, 0);
  const pend = pendulum303();
  pend.position.set(px, py, 0);
  g.add(shaftZ(wx, wy, 0.127, 0.04), shaftZ(ax, ay, 0.207, 0.04), shaftZ(px, py, 0.296, 0.03), wheel, anchor, pend);

  const arrow = rotArrow(0.3, false);
  arrow.position.set(1.15, 2.15, 0.1);
  g.add(arrow);

  g.add(
    leaderTo(tag('D 팔레트', v(-1.4, 2.7, 0.3)), 'palletD'),
    leaderTo(tag('E 팔레트', v(1.4, 2.7, 0.3)), 'palletE'),
    leaderTo(tag('탈진 바퀴', v(-1.45, 1.45, 0.3)), 'escapeWheel'),
    leaderTo(tag('C 목발', v(1.4, 1.55, 0.3)), 'crutch'),
    leaderTo(tag('F 포크 핀', v(1.05, 0.8, 0.3)), 'forkPin'),
    leaderTo(tag('진자', v(-0.85, 0.45, 0.3)), 'pendulumBob')
  );

  const wheelMat = wheel.userData.wheelMat as THREE.MeshStandardMaterial;
  const mD = anchor.userData.matD as THREE.MeshStandardMaterial;
  const mE = anchor.userData.matE as THREE.MeshStandardMaterial;
  const phi0 = state303(0).phi;

  let t = 0;
  let st = state303(0);
  const place = (): void => {
    st = state303(t);
    wheel.rotation.z = st.phi * D2R;
    anchor.rotation.z = st.psi * D2R;
    pend.rotation.z = st.theta * D2R;
    mD.emissive.setHex(st.holder === 'D' ? 0xb36b00 : 0x000000);
    mE.emissive.setHex(st.holder === 'E' ? 0xb36b00 : 0x000000);
    wheelMat.emissive.setHex(st.justDropped ? 0x553300 : 0x000000);
  };
  place();

  return {
    group: g,
    view: { pos: [0, 1.8, 5.2], target: [0, 1.8, 0] },
    notes: () => [
      { label: '진자 각', value: st.theta.toFixed(2) + '°' },
      { label: '닻 각', value: st.psi.toFixed(2) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(2) + '°' },
      { label: '닿은 면', value: st.face === 'lock' ? st.holder + ' 원호 — 바퀴 멈춤' : st.holder + ' 충격면 — 바퀴가 진자를 밂' },
      { label: '나아간 이 수', value: ((phi0 - st.phi) / 12).toFixed(2) },
      { label: '원리', value: 'D 의 바깥 면과 E 의 안쪽 면이 닻 축을 중심으로 한 원호라서, 이가 얹혀 있는 동안 진자가 더 흔들려도 바퀴가 뒤로 밀리지 않는다(되튐 없음)' },
      { label: '진자와 닻', value: '진자는 따로 매달려 있고, 목발 끝 포크가 진자 막대의 핀을 끼고 닻을 함께 흔든다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
