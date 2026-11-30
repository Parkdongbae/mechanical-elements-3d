// 307 세 다리 탈진기 변형 — 긴 다리 끝 갈고리가 D·E 에 걸려 바퀴를 세우고, 작은 충격 이가 A·B 를 밀어 진자에 힘을 준다. 설계표 docs/mm507-sheets/307.md · 부품·식은 kit/k307
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { D2R, K307, escWheel307, pendulum307, state307, suspension306 } from '../kit/k307';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K307;

export default function buildM307(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [ox, oy] = K.O;
  const [cx, cy] = K.C;

  const wheel = escWheel307();
  wheel.position.set(ox, oy, 0);
  const pend = pendulum307();
  pend.position.set(cx, cy, 0);
  g.add(shaftZ(ox, oy, 0.18, 0.04), suspension306(cx, cy), wheel, pend);

  const arrow = rotArrow(0.25, false);
  arrow.position.set(ox, oy, 0.25);
  g.add(arrow);

  g.add(
    leaderTo(tag('세 다리 바퀴', v(-2.2, 2.75, 0.3)), 'escapeWheel'),
    leaderTo(tag('A 팔레트', v(2.15, 2.75, 0.3)), 'palletA'),
    leaderTo(tag('D 멈춤 이', v(-2.2, 2.15, 0.3)), 'stopD'),
    leaderTo(tag('E 멈춤 이', v(2.2, 2.15, 0.3)), 'stopE'),
    leaderTo(tag('B 팔레트', v(-2.05, 0.45, 0.3)), 'palletB'),
    leaderTo(tag('추 판', v(2.0, 0.45, 0.3)), 'pendulumPlate')
  );

  const wMats = wheel.userData.mats as THREE.MeshStandardMaterial[];
  const mA = pend.userData.matA as THREE.MeshStandardMaterial;
  const mB = pend.userData.matB as THREE.MeshStandardMaterial;
  const mD = pend.userData.matD as THREE.MeshStandardMaterial;
  const mE = pend.userData.matE as THREE.MeshStandardMaterial;

  let t = 0;
  let st = state307(0);
  const place = (): void => {
    st = state307(t);
    pend.rotation.z = st.psi * D2R;
    wheel.rotation.z = st.phi * D2R;
    mA.emissive.setHex(st.holder === 'A' ? 0xb36b00 : 0x000000);
    mB.emissive.setHex(st.holder === 'B' ? 0xb36b00 : 0x000000);
    mD.emissive.setHex(st.holder === 'D' ? 0xb36b00 : 0x000000);
    mE.emissive.setHex(st.holder === 'E' ? 0xb36b00 : 0x000000);
    for (const m of wMats) m.emissive.setHex(st.justDropped ? 0x553300 : 0x000000);
  };
  place();

  const now = { E: 'E 에 걸려 멈춤', A: '충격 이가 A 를 밀어 진자에 힘을 줌', D: 'D 에 걸려 멈춤', B: '충격 이가 B 를 밀어 진자에 힘을 줌' } as const;
  return {
    group: g,
    view: { pos: [0, 1.8, 6.8], target: [0, 1.8, 0] },
    notes: () => [
      { label: '진자 각', value: st.psi.toFixed(1) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(1) + '°' },
      { label: '지금', value: now[st.holder] },
      { label: '나아간 다리 수', value: (-st.phi / 120).toFixed(2) },
      { label: '메모', value: '긴 다리 끝 갈고리가 D·E 에 걸려 바퀴를 세우고, 축 가까이 작은 이가 A·B 를 밀어 진자에 힘을 준다' },
      { label: '메모', value: 'D·E 의 닿는 면은 매단 곳을 중심으로 한 원호라서 걸린 동안 바퀴가 꼼짝 않는다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
