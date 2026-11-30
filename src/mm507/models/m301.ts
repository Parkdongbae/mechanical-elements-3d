// 301 쌍바퀴 탈진기(옆모습) — 300 과 같은 기구를 왼쪽 옆(앞으로 30° 돌린 시점)에서 본 모습.
// 설계표 docs/mm507-sheets/301.md · 부품·접촉 계산·움직임은 kit/k300 을 그대로 쓴다(새 부품 없음).
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { D2R, K300, axlePosts300, escWheels300, pallet300, state300 } from '../kit/k300';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K300;

export default function buildM301(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [wx, wy] = K.WC;

  // 바퀴 묶음(앞·뒤 바퀴 + 허브 관 + 태엽통)과 팔레트 묶음, 축·받침 — 300 과 같은 장면
  const wheels = escWheels300();
  wheels.position.set(wx, wy, 0);
  const pallet = pallet300();
  g.add(shaftZ(wx, wy, 0.33, 0.04), axlePosts300(), wheels, pallet);

  const arrow = rotArrow(0.22, true);
  arrow.position.set(-0.75, 2.45, 0.32);
  g.add(arrow);

  // 이름표 5 — 설계표 이름표 표의 자리 그대로, leaderTo 로 해당 부품을 가리킨다
  g.add(
    leaderTo(tag('앞 바퀴', v(1.57, 2.38, 0.75)), 'frontWheel'),
    leaderTo(tag('뒤 바퀴', v(-0.89, 2.42, -0.2)), 'backWheel'),
    leaderTo(tag('팔레트', v(1.81, 0.81, 0.75)), 'pallet'),
    leaderTo(tag('팔레트 축', v(1.88, 1.59, 0.75)), 'palletAxle'),
    leaderTo(tag('진자', v(1.62, 0.31, 0.7)), 'pendulumRod')
  );

  const mF = wheels.userData.matFront as THREE.MeshStandardMaterial;
  const mB = wheels.userData.matBack as THREE.MeshStandardMaterial;
  const mP = pallet.userData.matPallet as THREE.MeshStandardMaterial;
  const phi0 = state300(0).phi;

  let t = 0;
  let st = state300(0);
  const place = (): void => {
    st = state300(t);
    wheels.rotation.z = st.phi * D2R;
    pallet.rotation.x = -st.psi * D2R;
    mF.emissive.setHex(st.holder === 'front' ? 0x553300 : 0x000000);
    mB.emissive.setHex(st.holder === 'back' ? 0x553300 : 0x000000);
    mP.emissive.setHex(st.justDropped ? 0xb36b00 : 0x000000);
  };
  place();

  return {
    group: g,
    // 왼쪽 옆에서 앞으로 30° 돌린 약간 위 — 판화 301 처럼 두 바퀴가 세로 판 둘로 보인다
    view: { pos: [-3.0, 2.2, 1.9], target: [0.1, 1.72, 0.1] },
    notes: () => [
      { label: '진자 각', value: st.psi.toFixed(1) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(1) + '°' },
      { label: '걸린 바퀴', value: st.holder === 'front' ? '앞 바퀴(팔레트 앞쪽이 올라감)' : '뒤 바퀴(팔레트 뒤쪽이 올라감)' },
      { label: '나아간 이 수', value: ((st.phi - phi0) / K.PITCH).toFixed(2) },
      { label: '메모', value: '300 과 같은 기구를 옆에서 본 모습 — 팔레트(반원 판)가 앞뒤로 기울며 앞 바퀴와 뒤 바퀴의 이를 번갈아 막는다' },
      { label: '메모', value: '뒤 바퀴의 이는 앞 바퀴 이 사이(반 칸)에 있어서, 한 바퀴를 놓으면 다른 바퀴가 반 칸만 돌고 걸린다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
