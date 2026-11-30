// 426 두 칸막이 회전 기관 — 실린더 안에 고정 칸막이 D 둘, 허브 C 의 홈에서 반지름 방향으로 미끄러지는 피스톤 A 둘이
// 끝이 늘 벽에 닿은 채 칸막이를 지날 때 홈 속으로 들어간다. 증기는 두 피스톤 뒤에 동시에 작용한다(흰 점 = 들어감, 회색 점 = 나감).
// 사용자 지적: 피스톤이 왜 나오는지 보이게 허브 홈 속에 용수철을 보충했다(넓은 곳에서 펴지고 칸막이에서 눌린다).
// 설계표 docs/mm507-sheets/426.md · 키트 kit/k426.ts. 허브 각 θ = 5° + 60°·t 하나만 시간표, 나머지는 닫힌 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K426, cover426, casingPieces426, chamberFill426, hub426, pipes426, roomDots426, shaft426, springLen426, state426, steamDots426, type State426 } from '../kit/k426';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const WHITE = 0xffffff;
const GRAY = 0x8a8a8a;

export default function buildM426(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());
  g.add(casingPieces426(), shaft426(), pipes426());

  const hub = hub426();
  g.add(hub.group);
  g.add(cover426());

  // 방 채움 넷
  const fSU = chamberFill426(48, true, 'fillSteamUpper');
  const fEU = chamberFill426(48, false, 'fillExUpper');
  const fSL = chamberFill426(48, true, 'fillSteamLower');
  const fEL = chamberFill426(48, false, 'fillExLower');
  const fills = new THREE.Group();
  fills.name = 'chamberFills';
  fills.add(fSU.mesh, fEU.mesh, fSL.mesh, fEL.mesh);
  g.add(fills);

  // 증기 점: 관 넷 + 방 속 둘
  const by = K426.B[1];
  const dInU = steamDots426([[1.7, by + 0.12], [0.585, by + 0.12]], 9, WHITE, 'dotsInUpper');
  const dExU = steamDots426([[-0.585, by + 0.12], [-1.7, by + 0.12]], 9, GRAY, 'dotsExUpper');
  const dInL = steamDots426([[-1.7, by - 0.12], [-0.585, by - 0.12]], 9, WHITE, 'dotsInLower');
  const dExL = steamDots426([[0.585, by - 0.12], [1.7, by - 0.12]], 9, GRAY, 'dotsExLower');
  const roomU = roomDots426('dotsRoomUpper');
  const roomL = roomDots426('dotsRoomLower');
  g.add(dInU.group, dExU.group, dInL.group, dExL.group, roomU.group, roomL.group);

  const arrow = rotArrow(0.35, true);
  arrow.position.set(0, by, 0.17);
  g.add(arrow);

  g.add(
    leaderTo(tag('A 피스톤 1', v(0.05, 2.85, 0.3)), 'pistonA1'),
    leaderTo(tag('A 피스톤 2', v(-0.05, 0.42, 0.3)), 'pistonA2'),
    leaderTo(tag('용수철', v(0.98, 2.62, 0.3)), 'spring1'),
    leaderTo(tag('B 축', v(0.42, 1.3, 0.3)), 'shaftCap'),
    leaderTo(tag('C 허브', v(-0.4, 1.95, 0.3)), 'hub'),
    leaderTo(tag('D 칸막이 왼쪽', v(-1.1, 2.45, 0.3)), 'abutL'),
    leaderTo(tag('D 칸막이 오른쪽', v(1.5, 0.62, 0.3)), 'abutR'),
    leaderTo(tag('위 방 증기', v(1.4, 2.05, 0.3)), 'pipeInUpper'),
    leaderTo(tag('위 방 배기', v(-1.7, 2.05, 0.3)), 'pipeExUpper'),
    leaderTo(tag('아래 방 증기', v(-1.55, 0.95, 0.3)), 'pipeInLower'),
    leaderTo(tag('아래 방 배기', v(1.55, 1.1, 0.3)), 'pipeExLower')
  );

  let st: State426 = state426(0);
  const apply = (): void => {
    st = state426(tm);
    const { phi1, s1, s2, phiU, phiL } = st;
    hub.group.rotation.z = phi1 * DEG;
    hub.piston1.position.x = s1;
    hub.piston2.position.x = -s2;
    hub.spring1.set(s1);
    hub.spring2.set(s2);
    fSU.set(0, phiU);
    fEU.set(phiU, 180);
    fSL.set(180, phiL);
    fEL.set(phiL, 360);
    dInU.place(tm);
    dExU.place(tm);
    dInL.place(tm);
    dExL.place(tm);
    roomU.setRoom(0, phiU, phiU, 180, phiU);
    roomL.setRoom(180, phiL, phiL, 360, phiL);
  };
  apply();

  return {
    group: g,
    notes: () => {
      const th = (((st.theta % 360) + 360) % 360);
      return [
        { label: '허브 각', value: th.toFixed(0) + '°' },
        { label: '피스톤 1 나온 길이', value: (st.s1 + K426.RT - K426.RH).toFixed(2) + ' (칸막이에서 0)' },
        { label: '용수철 1', value: `길이 ${springLen426(st.s1).toFixed(2)} — ${springLen426(st.s1) > 0.5 ? '펴져서 피스톤을 벽까지 밀어냄' : springLen426(st.s1) < 0.35 ? '칸막이에 눌려 짧아짐' : '벽을 따라 길이가 바뀌는 중'}` },
        { label: '위 방', value: '피스톤 뒤에 증기, 앞은 배기' },
        { label: '아래 방', value: '피스톤 뒤에 증기, 앞은 배기' },
        { label: '메모', value: '흰 점은 들어가는 증기, 회색 점은 나가는 증기. 증기가 두 피스톤을 함께 밀어 허브가 반시계로 돈다' },
        { label: '원리', value: '홈 속 용수철이 피스톤을 늘 바깥으로 민다. 방이 넓은 곳에서는 용수철이 펴지며 피스톤이 벽까지 나오고, 칸막이에서는 벽이 피스톤을 밀어 넣어 용수철이 눌린다' },
        { label: '메모', value: '원문과 판화에는 피스톤을 미는 장치가 없어, 이런 기관에 흔히 쓰는 용수철을 보충했다(피스톤도 용수철이 들어가게 두껍게 했다)' },
        { label: '메모', value: '피스톤은 칸막이 D 를 지날 때 홈 속으로 들어간다. 두 피스톤이 동시에 칸막이에 오는 순간은 관성으로 넘긴다' }
      ];
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 1.55, 5.6], target: [0, 1.55, 0] }
  };
}
