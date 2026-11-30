// 312 블록섬 중력 탈진기 — 진자 각만 시간표, 팔레트·바퀴 각은 접촉.
// 설계표 docs/mm507-sheets/312.md · 부품·접촉 계산은 kit/k312
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { D2R, K312, fixed312, palletL312, palletR312, pendulum312, state312, wheels312 } from '../kit/k312';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K312;

export default function buildM312(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  g.add(fixed312());
  g.add(
    shaftZ(K.PL[0], K.PL[1], 0.03, 0.02),
    shaftZ(K.PR[0], K.PR[1], 0.03, 0.02),
    shaftZ(K.W[0], K.W[1], 0.04, 0.04)
  );

  const wheel = wheels312();
  wheel.position.set(K.W[0], K.W[1], 0);
  const palR = palletR312();
  palR.position.set(K.PR[0], K.PR[1], 0);
  const palL = palletL312();
  palL.position.set(K.PL[0], K.PL[1], 0);
  const pend = pendulum312();
  pend.position.set(K.S[0], K.S[1], 0);
  g.add(wheel, palR, palL, pend);

  const arrow = rotArrow(0.3, false);
  arrow.position.set(K.W[0], K.W[1], 0.15);
  g.add(arrow);

  g.add(
    leaderTo(tag('진자', v(-1.3, 2.75, 0.3)), 'pendulumRod'),
    leaderTo(tag('A 멈치', v(-1.5, 1.95, 0.3)), 'stopA'),
    leaderTo(tag('E 포크 핀', v(-1.45, 0.95, 0.3)), 'forkPinE'),
    leaderTo(tag('작은 바퀴', v(-1.45, 0.35, 0.3)), 'smallWheel'),
    leaderTo(tag('F 포크 핀', v(1.45, 2.45, 0.3)), 'forkPinF'),
    leaderTo(tag('B 멈치', v(1.5, 1.75, 0.3)), 'stopB'),
    leaderTo(tag('큰 바퀴', v(1.45, 0.45, 0.3)), 'bigWheel')
  );

  const stopB = palR.userData.matStop as THREE.MeshStandardMaterial;
  const stopA = palL.userData.matStop as THREE.MeshStandardMaterial;
  const pinF = palR.userData.matPin as THREE.MeshStandardMaterial;
  const pinE = palL.userData.matPin as THREE.MeshStandardMaterial;
  const small = wheel.userData.matSmall as THREE.MeshStandardMaterial;

  let t = 0;
  let st = state312(0);
  const place = (): void => {
    st = state312(t);
    wheel.rotation.z = st.phi * D2R;
    palR.rotation.z = st.uR * D2R;
    palL.rotation.z = -st.uL * D2R;
    pend.rotation.z = st.theta * D2R;
    stopB.emissive.setHex(st.hold === 'B' ? 0xb36b00 : 0x000000);
    stopA.emissive.setHex(st.hold === 'A' ? 0xb36b00 : 0x000000);
    pinF.emissive.setHex(st.pushR ? 0x204080 : 0x000000);
    pinE.emissive.setHex(st.pushL ? 0x204080 : 0x000000);
    small.emissive.setHex(st.justDropped ? 0x553300 : 0x000000);
  };
  place();

  return {
    group: g,
    view: { pos: [0, 1.62, 4.9], target: [0, 1.62, 0] },
    notes: () => [
      { label: '진자 각', value: st.theta.toFixed(2) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(0) + '°' },
      { label: '막는 멈치', value: st.hold },
      { label: '오른쪽 팔레트', value: st.uR.toFixed(2) + '°' },
      { label: '왼쪽 팔레트', value: st.uL.toFixed(2) + '°' },
      { label: '작은 바퀴', value: '작은 바퀴가 팔레트를 번갈아 0.5° 들어 두고, 큰 바퀴는 멈치 A·B 에 반 칸씩 번갈아 걸린다' },
      { label: '원리', value: '진자는 포크 핀으로 들린 팔레트를 데려가 멈치를 풀고, 돌아올 때 팔레트가 멈춤 핀까지 진자를 따라 내려오며 늘 같은 힘을 준다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
