// 309 머지 중력 탈진기 — 두 축 C 의 팔레트 A·B(추 달림), 포크 핀 P·Q 사이를 지나는 진자. 진자 각만 시간표, 나머지는 접촉.
// 설계표 docs/mm507-sheets/309.md · 부품·접촉 계산은 kit/k309
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { K309, armA309, armB309, escWheel309, pendulum309, pivots309, state309 } from '../kit/k309';

const D2R = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K309;

export default function buildM309(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());

  const wheel = escWheel309();
  wheel.position.set(K.O[0], K.O[1], 0);
  const armB = armB309();
  armB.position.set(K.CL[0], K.CL[1], 0);
  const armA = armA309();
  armA.position.set(K.CR[0], K.CR[1], 0);
  const pend = pendulum309();
  pend.position.set(K.S[0], K.S[1], 0);
  g.add(shaftZ(K.O[0], K.O[1], 0.133, 0.04), pivots309(), wheel, armB, armA, pend);

  const arrow = rotArrow(0.25, false);
  arrow.position.set(0, 1.5, 0.28);
  g.add(arrow);

  g.add(
    leaderTo(tag('탈진 바퀴', v(-1.95, 0.85, 0.3)), 'escapeWheel'),
    leaderTo(tag('A 팔레트', v(1.95, 2.0, 0.3)), 'palletA'),
    leaderTo(tag('B 팔레트', v(-1.95, 2.0, 0.3)), 'palletB'),
    leaderTo(tag('P 핀', v(1.75, 0.5, 0.3)), 'pinP'),
    leaderTo(tag('Q 핀', v(-1.75, 0.5, 0.3)), 'pinQ'),
    leaderTo(tag('C 회전축', v(1.25, 3.15, 0.3)), 'pivotC')
  );

  const armMatA = armA.userData.matArm as THREE.MeshStandardMaterial;
  const armMatB = armB.userData.matArm as THREE.MeshStandardMaterial;
  const palMatA = armA.userData.matPallet as THREE.MeshStandardMaterial;
  const palMatB = armB.userData.matPallet as THREE.MeshStandardMaterial;

  let t = 0;
  let st = state309(0);
  const place = (): void => {
    st = state309(t);
    wheel.rotation.z = st.phi * D2R;
    armB.rotation.z = -st.betaB * D2R;
    armA.rotation.z = st.betaA * D2R;
    pend.rotation.z = st.psi * D2R;
    // 진자에 얹혀 들린 팔레트: 들림이 홈(1.8°)을 넘었거나, 홈에 걸려 있지 않은데 진자가 받치는 동안
    const liftA = st.betaA > K.BL + 1e-3 || (st.holder !== 'A' && st.betaA > 1e-3);
    const liftB = st.betaB > K.BL + 1e-3 || (st.holder !== 'B' && st.betaB > 1e-3);
    armMatA.emissive.setHex(liftA ? 0xb36b00 : 0x000000);
    armMatB.emissive.setHex(liftB ? 0xb36b00 : 0x000000);
    palMatA.emissive.setHex(st.holder === 'A' ? 0x553300 : 0x000000);
    palMatB.emissive.setHex(st.holder === 'B' ? 0x553300 : 0x000000);
  };
  place();

  return {
    group: g,
    view: { pos: [0, 1.75, 6.2], target: [0, 1.75, 0] },
    notes: () => [
      { label: '진자 각', value: st.psi.toFixed(1) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(1) + '°' },
      { label: 'A 들림', value: st.betaA.toFixed(2) + '°' },
      { label: 'B 들림', value: st.betaB.toFixed(2) + '°' },
      { label: '나아간 이 수', value: (-st.phi / 18).toFixed(2) },
      { label: '원리', value: '진자는 걸려 있던 팔레트를 조금 더 들어 바퀴를 풀고, 돌아올 때 그 팔레트를 맨 아래까지 데리고 내려간다 — 팔레트 무게가 진자를 민다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
