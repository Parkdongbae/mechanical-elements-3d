// 396 리드의 앵커·레버 탈진기 — 밸런스가 한 방향으로 받는 충격은 레버를 거치고, 반대 방향 충격은 바퀴 이가 밸런스 롤러의 충격 팔레트를 곧바로 민다.
// 밸런스 각만 시간표, 레버 각은 롤러 핀–포크 기하, 바퀴 각은 이끝–팔레트·C 접촉. 설계표 docs/mm507-sheets/396.md · 부품·계산은 kit/k396
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { D2R, K396, axles396, balance396, bankPins396, escWheel396, lever396, state396 } from '../kit/k396';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K396;

export default function buildM396(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [wx, wy] = K.W;
  const [ox, oy] = K.O;
  const [lx, ly] = K.L;

  const wheel = escWheel396();
  wheel.position.set(wx, wy, 0);
  const balance = balance396();
  balance.position.set(ox, oy, 0);
  const lever = lever396();
  lever.position.set(lx, ly, 0);
  g.add(axles396(), bankPins396(), wheel, balance, lever);

  const arrow = rotArrow(0.25, false);
  arrow.position.set(wx, wy, 0.13);
  g.add(arrow);

  g.add(
    leaderTo(tag('밸런스 바퀴', v(-1.55, 3.12, 0.3)), 'balanceRim'),
    leaderTo(tag('포크', v(-0.4, 3.12, 0.3)), 'leverFork'),
    leaderTo(tag('탈진 바퀴', v(0.7, 3.12, 0.3)), 'escapeWheel'),
    leaderTo(tag('위 팔레트', v(1.7, 2.55, 0.3)), 'palletA'),
    leaderTo(tag('레버', v(1.85, 2.05, 0.3)), 'leverArm'),
    leaderTo(tag('멈춤 핀', v(1.8, 1.4, 0.3)), 'bankPins'),
    leaderTo(tag('아래 팔레트', v(1.4, 0.62, 0.3)), 'palletB'),
    leaderTo(tag('충격 팔레트', v(-0.25, 0.45, 0.3)), 'palletC'),
    leaderTo(tag('롤러 핀', v(-1.6, 0.45, 0.3)), 'rollerPin')
  );

  const mA = lever.userData.mA as THREE.MeshPhysicalMaterial;
  const mB = lever.userData.mB as THREE.MeshPhysicalMaterial;
  const forkMat = lever.userData.forkMat as THREE.MeshStandardMaterial;
  const cMat = balance.userData.cMat as THREE.MeshPhysicalMaterial;
  const pinMat = balance.userData.pinMat as THREE.MeshStandardMaterial;

  let t = 0;
  let st = state396(0);
  const place = (): void => {
    st = state396(t);
    balance.rotation.z = st.psi * D2R;
    lever.rotation.z = st.lam * D2R;
    wheel.rotation.z = st.phi * D2R;
    mA.emissive.setHex(st.holder === 'A' ? 0xb36b00 : 0x000000);
    mB.emissive.setHex(st.holder === 'B' ? 0xb36b00 : st.holder === 'L' ? 0x806000 : 0x000000);
    forkMat.emissive.setHex(st.holder === 'L' ? 0x553300 : 0x000000);
    cMat.emissive.setHex(st.holder === 'C' ? 0x661010 : 0x000000);
    pinMat.emissive.setHex(st.engaged ? 0x664400 : 0x000000);
  };
  place();

  return {
    group: g,
    view: { pos: [0, 1.75, 5.4], target: [0, 1.75, 0] },
    notes: () => [
      { label: '밸런스 각', value: st.psi.toFixed(0) + '°' },
      { label: '레버 각', value: st.lam.toFixed(2) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(1) + '°' },
      {
        label: '충격',
        value: st.holder === 'C' ? '바퀴 이가 충격 팔레트를 곧바로 밂(크로노미터)' : st.holder === 'L' ? '바퀴 이가 아래 팔레트를 밀고 레버가 핀을 밂' : '없음 — 잠김'
      },
      { label: '메모', value: '밸런스가 반시계로 지날 때는 바퀴 이가 롤러의 충격 팔레트를 곧바로 밀고, 시계로 지날 때는 아래 팔레트의 비스듬한 면을 밀어 레버를 거쳐 민다' },
      { label: '메모', value: '충격 한 번마다 바퀴는 한 번 풀리고 한 번 잠긴다 — 크로노미터 쪽 16°, 레버 쪽 14°' },
      { label: '메모', value: '판화에 안 보이는 충격 롤러를 밸런스 축에 더했다(바퀴 쪽으로 루비 팔레트가 나옴)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
