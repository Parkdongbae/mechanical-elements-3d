// 385 무게로 문 닫는 토글 — 문에 붙은 소켓과 문틀(벽 위) 소켓에 세로 핀이 꽂혀 돌고, 두 핀 머리의 막대 둘이 ∧ 로 이어져 이음에 추가 매달린다.
// 문을 열면 두 핀이 가까워져 ∧ 가 접히며 추가 오르고, 놓으면 추가 내려가며 ∧ 를 펴 핀 사이를 넓혀 문을 닫는다.
// 설계표 docs/mm507-sheets/385.md · 키트 kit/k385.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K385, doorParts385, frameSocket385, hinge385, setToggle385, state385, swivelPin385, toggle385, wall385, type State385 } from '../kit/k385';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

export default function buildM385(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 벽(문틀) · 경첩 · 틀 소켓 ──
  g.add(wall385(), hinge385(), frameSocket385());

  // ── 문 그룹(경첩 축에서 도는) ──
  const doorG = new THREE.Group();
  doorG.name = 'doorGroup';
  doorG.position.set(K385.H[0], 0, K385.H[1]);
  const dp = doorParts385();
  doorG.add(dp.door, dp.frames, dp.knuckles, dp.leaves, dp.knob, dp.socket);
  g.add(doorG);

  // ── 세로 핀 둘 · 토글 묶음 ──
  const pinF = swivelPin385(-1);
  pinF.name = 'pinF';
  pinF.position.set(K385.F[0], 0, K385.F[1]);
  const pinD = swivelPin385(1);
  pinD.name = 'pinD';
  const tog = toggle385();
  g.add(pinF, pinD, tog);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('문짝', v(1.1, 1.25, 0.55)), 'door'),
    leaderTo(tag('벽(문틀)', v(-1.3, 1.25, 0.1)), 'wall'),
    leaderTo(tag('틀 핀', v(-1.55, 2.75, 0.0)), 'pinF'),
    leaderTo(tag('문 핀', v(1.05, 2.45, 0.4)), 'pinD'),
    leaderTo(tag('토글 막대', v(-0.85, 3.2, 0.0)), 'linkF'),
    leaderTo(tag('무게 추', v(0.55, 2.95, 0.4)), 'weight'),
    leaderTo(tag('경첩', v(-1.15, 0.55, 0.2)), 'hinge')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State385 = state385(0);
  const apply = (): void => {
    st = state385(t);
    doorG.rotation.y = -st.theta;
    pinD.position.set(st.D[0], 0, st.D[1]);
    pinD.rotation.y = -st.alpha;
    pinF.rotation.y = -st.alpha;
    tog.position.set(st.M[0], 0, st.M[1]);
    tog.rotation.y = -st.alpha;
    setToggle385(tog, st.d, st.h);
  };
  apply();

  return {
    group: g,
    view: { pos: [0.7, 2.8, 5.0], target: [-0.15, 1.85, 0.1] },
    notes: () => [
      { label: '문 각', value: (st.theta / DEG).toFixed(1) + '°' },
      { label: '핀 사이 거리', value: st.d.toFixed(3) },
      { label: '추 높이(닫힘 기준)', value: '+' + (st.h - 0.1562).toFixed(3) },
      { label: '상태', value: st.tc < 0.6 || st.tc >= 5.8 ? '닫힘' : st.tc < 2.2 ? '여는 중 — 추가 오름' : st.tc < 3.0 ? '붙들고 있음' : '추가 닫는 중' },
      { label: '메모', value: '문을 열면 문 핀이 틀 핀 쪽으로 다가와(경첩 너머 벽에 틀 핀) 토글이 접히고 추가 올라간다. 놓으면 추가 내려가며 토글을 펴 두 핀 사이를 넓히고 그 힘으로 문이 닫힌다' },
      { label: '메모', value: '판화에는 토글만 있어 문·벽·소켓 자리는 원문대로 보충했다. 두 핀은 소켓 안에서 돌아 토글이 늘 두 핀을 잇는 세로 평면에 놓인다. 닫히는 빠르기는 시간표로 두었다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
