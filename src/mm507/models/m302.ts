// 302 균형 바퀴 탈진기 — 세운 축 왕관 바퀴의 이 앞에서 밸런스(막대+공 둘)의 두 팔레트가 번갈아 이를 막는다.
// 밸런스 각만 시간표(18°·sin πt), 바퀴 각은 이 끝 모서리와 팔레트 닿는 곳의 접촉에서 계산. 설계표 docs/mm507-sheets/302.md · 부품·접촉은 kit/k302
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { D2R, K302, balance302, brackets302, crownWheel302, state302 } from '../kit/k302';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM302(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());

  const brackets = brackets302();
  const crown = crownWheel302();
  crown.position.set(0, 0, K302.ZD);
  const bal = balance302();
  bal.position.set(K302.C[0], K302.C[1], 0);
  g.add(...brackets.children, crown, bal); // 받침 묶음은 풀어서 넣는다(큰 묶음 상자가 이름표 자리를 덮지 않게)

  g.add(
    leaderTo(tag('C 밸런스', v(-1.05, 2.3, 0.3)), 'balanceRod'),
    leaderTo(tag('A 팔레트', v(1.05, 1.95, 0.3)), 'palletA'),
    leaderTo(tag('B 팔레트', v(-1.05, 1.75, 0.3)), 'palletB'),
    leaderTo(tag('D 탈진 바퀴', v(-1.02, 1.2, 0.3)), 'crownWheel'),
    leaderTo(tag('랜턴 피니언', v(1.08, 0.92, 0.3)), 'lanternPinion')
  );

  const wheelMat = crown.userData.wheelMat as THREE.MeshStandardMaterial;
  const mA = bal.userData.matA as THREE.MeshStandardMaterial;
  const mB = bal.userData.matB as THREE.MeshStandardMaterial;
  const phi0 = state302(0).phi;

  let t = 0;
  let st = state302(0);
  const place = (): void => {
    st = state302(t);
    bal.rotation.z = st.psi * D2R;
    crown.rotation.y = st.phi * D2R;
    mA.emissive.setHex(st.holder === 'A' ? 0xb36b00 : 0x000000);
    mB.emissive.setHex(st.holder === 'B' ? 0xb36b00 : 0x000000);
    wheelMat.emissive.setHex(st.justDropped ? 0x553300 : 0x000000);
  };
  place();

  return {
    group: g,
    view: { pos: [0, 2.0, 3.7], target: [0, 1.45, 0.25] },
    notes: () => [
      { label: '밸런스 각', value: st.psi.toFixed(1) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(1) + '°' },
      { label: '닿은 팔레트', value: st.holder === 'A' ? 'A(오른쪽)' : 'B(왼쪽)' },
      { label: '나아간 이 수', value: ((st.phi - phi0) / 24).toFixed(2) },
      { label: '메모', value: 'D 는 왕관 바퀴 — 세운 축에 붙은 둥근 띠라서 앞에서 보면 가로 막대처럼 보이고, 앞쪽 이들은 오른쪽으로 지나간다' },
      { label: '메모', value: '이가 팔레트 비탈을 밀어 밸런스를 흔들어 주고, 잡힌 동안에는 밸런스가 더 흔들리며 바퀴를 조금 뒤로 민다(되튐)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
