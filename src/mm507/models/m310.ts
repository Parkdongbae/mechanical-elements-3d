// 310 세 다리 중력 탈진기 — 진자 각만 시간표, 팔 들림과 바퀴 각은 접촉에서(state310).
// 설계표 docs/mm507-sheets/310.md · 부품·접촉 계산은 kit/k310
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { D2R, K310, armL310, armR310, escWheel310, pendulum310, state310, suspension310 } from '../kit/k310';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K310;

export default function buildM310(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  g.add(shaftZ(K.O[0], K.O[1], 0.19, 0.04));

  const wheel = escWheel310();
  wheel.position.set(K.O[0], K.O[1], 0);
  const armR = armR310();
  const armL = armL310();
  const pend = pendulum310();
  pend.position.set(K.S[0], K.S[1], 0);
  g.add(suspension310(), wheel, armR, armL, pend);

  const arrow = rotArrow(0.22, false);
  arrow.position.set(K.O[0], K.O[1], 0.24);
  g.add(arrow);

  g.add(
    leaderTo(tag('세 다리 바퀴', v(-2.0, 0.95, 0.3)), 'escapeWheel'),
    leaderTo(tag('A 팔레트', v(2.05, 1.15, 0.3)), 'palletA'),
    leaderTo(tag('B 팔레트', v(-2.05, 2.1, 0.3)), 'palletB'),
    leaderTo(tag('D 멈춤', v(-2.0, 1.55, 0.3)), 'stopD'),
    leaderTo(tag('E 멈춤', v(2.0, 1.75, 0.3)), 'stopE'),
    leaderTo(tag('추', v(1.25, 0.35, 0.3)), 'bob')
  );

  const matR = armR.userData.armMat as THREE.MeshStandardMaterial;
  const matL = armL.userData.armMat as THREE.MeshStandardMaterial;
  const stopE = armR.userData.stopMat as THREE.MeshStandardMaterial;
  const stopD = armL.userData.stopMat as THREE.MeshStandardMaterial;

  let t = 0;
  let st = state310(0);
  const place = (): void => {
    st = state310(t);
    wheel.rotation.z = st.phi * D2R;
    armL.rotation.z = -st.betaL * D2R;
    armR.rotation.z = st.betaR * D2R;
    pend.rotation.z = st.psi * D2R;
    matR.emissive.setHex(st.pendR ? 0xb36b00 : 0x000000);
    matL.emissive.setHex(st.pendL ? 0xb36b00 : 0x000000);
    stopE.emissive.setHex(st.holder === 'E' ? 0x553300 : 0x000000);
    stopD.emissive.setHex(st.holder === 'D' ? 0x553300 : 0x000000);
  };
  place();

  return {
    group: g,
    view: { pos: [0, 1.75, 6.4], target: [0, 1.75, 0] },
    notes: () => [
      { label: '진자 각', value: st.psi.toFixed(1) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(1) + '°' },
      { label: '오른팔 들림', value: st.betaR.toFixed(2) + '°' },
      { label: '왼팔 들림', value: st.betaL.toFixed(2) + '°' },
      { label: '나아간 다리 수', value: (-st.phi / 120).toFixed(2) },
      { label: '원리', value: '핀이 팔을 조금 들어 멈춤에 바퀴가 걸리고, 진자가 그 팔을 더 들어 풀어 준 뒤 돌아올 때 팔 무게로 진자를 민다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
