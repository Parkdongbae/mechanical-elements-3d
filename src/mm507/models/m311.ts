// 311 겹 세 다리 중력 탈진기 — 진자 각만 시간표, 팔레트 각과 바퀴 각은 접촉에서(state311).
// 설계표 docs/mm507-sheets/311.md · 부품·접촉 계산은 kit/k311
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { D2R, K311, frame311, palletL311, palletR311, pendulum311, state311, wheels311 } from '../kit/k311';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K311;

export default function buildM311(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  g.add(frame311());

  const wheel = wheels311();
  wheel.position.set(K.W[0], K.W[1], 0);
  const palR = palletR311();
  const palL = palletL311();
  const pend = pendulum311();
  pend.position.set(K.S[0], K.S[1], 0);
  g.add(wheel, palR, palL, pend);

  const arrow = rotArrow(0.28, true);
  arrow.position.set(K.W[0], K.W[1], 0.24);
  g.add(arrow);

  g.add(
    leaderTo(tag('플라이', v(-1.3, 3.05, 0.3)), 'fly'),
    leaderTo(tag('E 멈치', v(-1.45, 2.55, 0.3)), 'stopE'),
    leaderTo(tag('a 뒤 바퀴', v(-1.4, 1.15, 0.3)), 'backWheel'),
    leaderTo(tag('진자', v(-1.2, 0.45, 0.3)), 'pendulumBob'),
    leaderTo(tag('D 멈치', v(1.45, 2.55, 0.3)), 'stopD'),
    leaderTo(tag('A 앞 바퀴', v(1.4, 1.15, 0.3)), 'frontWheel'),
    leaderTo(tag('들기 핀', v(1.35, 0.55, 0.3)), 'liftPins')
  );

  const liftMat = wheel.userData.liftMat as THREE.MeshStandardMaterial;
  const stopD = palR.userData.stopMat as THREE.MeshStandardMaterial;
  const stopE = palL.userData.stopMat as THREE.MeshStandardMaterial;
  const pinR = palR.userData.pinMat as THREE.MeshStandardMaterial;
  const pinL = palL.userData.pinMat as THREE.MeshStandardMaterial;

  let t = 0;
  let st = state311(0);
  const place = (): void => {
    st = state311(t);
    wheel.rotation.z = st.phi * D2R;
    palR.rotation.z = st.uR * D2R;
    palL.rotation.z = -st.uL * D2R;
    pend.rotation.z = st.theta * D2R;
    stopD.emissive.setHex(st.hold === 'D' ? 0xb36b00 : 0x000000);
    stopE.emissive.setHex(st.hold === 'E' ? 0xb36b00 : 0x000000);
    pinR.emissive.setHex(st.pushR ? 0x204080 : 0x000000);
    pinL.emissive.setHex(st.pushL ? 0x204080 : 0x000000);
    liftMat.emissive.setHex(st.justDropped ? 0x553300 : 0x000000);
  };
  place();

  return {
    group: g,
    view: { pos: [0, 1.67, 4.9], target: [0, 1.67, 0] },
    notes: () => [
      { label: '진자 각', value: st.theta.toFixed(2) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(0) + '°' },
      { label: '막는 멈치', value: st.hold === 'D' ? 'D — 앞 바퀴 다리' : 'E — 뒤 바퀴 다리' },
      { label: '오른쪽 팔레트', value: st.uR.toFixed(2) + '°' },
      { label: '왼쪽 팔레트', value: st.uL.toFixed(2) + '°' },
      { label: '메모', value: '들기 핀이 팔레트를 1.6° 들어 두고, 진자는 그 자리에서 팔레트를 만나 바깥으로 데려갔다가 멈춤 핀(0°)까지 함께 내려온다 — 내려온 만큼이 진자가 받는 힘이라 바퀴 힘이 흔들려도 진자 힘은 늘 같다' },
      { label: '메모', value: '멈치 면은 팔레트 축을 중심으로 한 원호라 진자가 팔레트를 더 밀어도 바퀴는 꼼짝 않는다 — 한 번 오갈 때 바퀴 120°' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
