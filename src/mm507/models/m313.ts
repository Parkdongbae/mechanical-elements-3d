// 313 크로노미터 탈진기(현대식) — 밸런스 롤러의 V 가 반시계로 지날 때만 패싱 스프링으로 세로 레버(멈치)를 젖혀 이 하나를 놓고, 풀린 이가 팔레트 P 를 밀어 힘을 돌려준다.
// 설계표 docs/mm507-sheets/313.md · 부품·접촉 계산은 kit/k313
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { D2R, K313, bankE313, block313, detent313, escWheel313, rollers313, state313 } from '../kit/k313';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K313;

export default function buildM313(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [wx, wy] = K.W;
  const [ox, oy] = K.O;
  const [px, py] = K.PD;

  const wheel = escWheel313();
  wheel.position.set(wx, wy, 0);
  const rollers = rollers313();
  rollers.position.set(ox, oy, 0);
  const detent = detent313();
  detent.position.set(px, py, 0);
  g.add(shaftZ(wx, wy, 0.127, 0.04), shaftZ(ox, oy, 0.18, 0.04), block313(), bankE313(), wheel, rollers, detent);

  const a1 = rotArrow(0.3, true);
  a1.position.set(ox, oy, 0.22);
  const a2 = rotArrow(0.3, false);
  a2.position.set(wx, wy, 0.15);
  g.add(a1, a2);

  g.add(
    leaderTo(tag('P 충격 팔레트', v(-1.25, 2.95, 0.3)), 'palletP'),
    leaderTo(tag('탈진 바퀴', v(-1.6, 0.4, 0.3)), 'escapeWheel'),
    leaderTo(tag('V 방출 이', v(1.5, 2.02, 0.3)), 'dischargeTooth'),
    leaderTo(tag('패싱 스프링', v(1.4, 1.62, 0.3)), 'passingSpring'),
    leaderTo(tag('잠금 돌', v(1.3, 1.22, 0.3)), 'lockingStone'),
    leaderTo(tag('E 멈춤 핀', v(1.35, 0.82, 0.3)), 'bankE'),
    leaderTo(tag('D 멈치', v(1.25, 0.4, 0.3)), 'detentLever')
  );

  const sMat = detent.userData.sMat as THREE.MeshPhysicalMaterial;
  const spMat = detent.userData.spMat as THREE.MeshStandardMaterial;
  const spring = detent.userData.spring as THREE.Group;
  const pMat = rollers.userData.pMat as THREE.MeshPhysicalMaterial;

  let t = 0;
  let st = state313(0);
  const place = (): void => {
    st = state313(t);
    rollers.rotation.z = st.psi * D2R;
    detent.rotation.z = -st.delta * D2R;
    spring.rotation.z = st.sigma * D2R;
    wheel.rotation.z = st.phi * D2R;
    sMat.emissive.setHex(st.delta > 0 ? 0xb36b00 : 0x000000);
    pMat.emissive.setHex(st.holder === 'P' ? 0x661010 : 0x000000);
    spMat.emissive.setHex(st.sigma > 0 ? 0x204080 : 0x000000);
  };
  place();

  return {
    group: g,
    view: { pos: [-0.15, 1.62, 5.3], target: [-0.15, 1.62, 0] },
    notes: () => [
      { label: '밸런스 각', value: st.psi.toFixed(0) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(1) + '°' },
      {
        label: '레버',
        value: st.delta > 0 ? '젖혀짐 ' + st.delta.toFixed(2) + '°' : st.sigma > 0 ? '그대로 — 패싱 스프링만 휨 ' + st.sigma.toFixed(2) + '°' : 'E 에 기대 이를 막음'
      },
      { label: '충격', value: st.holder === 'P' ? 'P — 바퀴가 밸런스를 밂' : '없음' },
      { label: '메모', value: 'V 가 화살표 방향으로 지날 때만 스프링이 레버를 밀어 이 하나를 놓는다 — 돌아올 때는 스프링만 휘어 밸런스가 거의 방해받지 않는다' },
      { label: '메모', value: '충격은 팔레트 P 에서만, 밸런스가 한 번 오갈 때 한 번' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
