// 306 세 다리 추 탈진기 — 진자 판의 S자 구멍 안에서 갈고리 다리 셋 바퀴가 위·아래 팔레트에 번갈아 걸린다. 설계표 docs/mm507-sheets/306.md · 부품·식은 kit/k306
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { D2R, K306, escWheel306, pendulum306, state306, suspension306 } from '../kit/k306';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K306;

export default function buildM306(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [ox, oy] = K.O;
  const [cx, cy] = K.C;

  const wheel = escWheel306();
  wheel.position.set(ox, oy, 0);
  const pend = pendulum306();
  pend.position.set(cx, cy, 0);
  g.add(shaftZ(ox, oy, 0.1, 0.04), suspension306(cx, cy), wheel, pend);

  const arrow = rotArrow(0.25, false);
  arrow.position.set(ox, oy, 0.2);
  g.add(arrow);

  g.add(
    leaderTo(tag('탈진 바퀴', v(-2.1, 2.6, 0.3)), 'escapeWheel'),
    leaderTo(tag('위 팔레트', v(2.1, 2.6, 0.3)), 'palletUp'),
    leaderTo(tag('아래 팔레트', v(-2.15, 1.75, 0.3)), 'palletLow'),
    leaderTo(tag('추 판', v(2.1, 1.75, 0.3)), 'palletPlate'),
    leaderTo(tag('매단 곳', v(-1.05, 3.2, 0.3)), 'suspension')
  );

  const wMat = wheel.userData.mat as THREE.MeshStandardMaterial;
  const mUp = pend.userData.matUp as THREE.MeshStandardMaterial;
  const mLow = pend.userData.matLow as THREE.MeshStandardMaterial;

  let t = 0;
  let st = state306(0);
  const place = (): void => {
    st = state306(t);
    pend.rotation.z = st.psi * D2R;
    wheel.rotation.z = st.phi * D2R;
    mUp.emissive.setHex(st.holder === 'up' ? 0xb36b00 : 0x000000);
    mLow.emissive.setHex(st.holder === 'low' ? 0xb36b00 : 0x000000);
    wMat.emissive.setHex(st.justDropped ? 0x553300 : 0x000000);
  };
  place();

  return {
    group: g,
    view: { pos: [0, 1.65, 6.6], target: [0, 1.65, 0] },
    notes: () => [
      { label: '진자 각', value: st.psi.toFixed(1) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(1) + '°' },
      { label: '걸린 팔레트', value: st.holder === 'up' ? '위 턱 — 위에서 오른쪽으로 가는 다리를 막음' : '아래 턱 — 아래에서 왼쪽으로 가는 다리를 막음' },
      { label: '나아간 다리 수', value: (-st.phi / 120).toFixed(2) },
      { label: '메모', value: '판이 오른쪽으로 가면 위 턱이 다리를 놓고, 다음 다리가 아래 턱에 걸린다 — 왼쪽으로 가면 반대' },
      { label: '메모', value: '걸려 있는 동안에도 턱이 다리를 밀었다 놓았다 해서 바퀴가 앞뒤로 조금씩 움직인다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
