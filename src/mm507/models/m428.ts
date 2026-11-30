// 428 고무 라이닝 회전 기관 — 실린더 안쪽의 호박색 고무 안감 E 가 벽과 고무 사이로 들어온 증기에 밀려 롤러 A 뒤를 곧게 누르고,
// 롤러(세 개)가 팔 끝에서 구르며 주축 B 를 시계로 돌린다. 롤러가 배기 구멍을 지나면 갇힌 증기(회색)가 빠지며 고무가 벽으로 돌아간다.
// 설계표 docs/mm507-sheets/428.md · 키트 kit/k428.ts. 거미 각 θ = 65° − 40°·t 하나만 시간표, 나머지는 닫힌 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import {
  K428,
  basePlate428,
  casingPieces428,
  coverRim428,
  feet428,
  isGray428,
  liningFill428,
  liningRibbon428,
  pipe428,
  roomDots428,
  spiderGroup428,
  state428,
  steamDots428,
  type State428
} from '../kit/k428';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM428(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // 고정 부품: 받침판 · 발 · 몸통(네 조각·뒤판·덮개) · 덮개 받침 테
  g.add(basePlate428(), feet428(), casingPieces428(), coverRim428());

  // 관 넷(구리)
  g.add(
    pipe428('pipeInL', 'L', 1.59),
    pipe428('pipeExL', 'L', 1.41),
    pipe428('pipeExR', 'R', 1.59),
    pipe428('pipeInR', 'R', 1.41)
  );

  // 주축 B(거미와 한 몸으로 돎) · 거미 · 롤러
  const shaft = shaftZ(K428.B[0], K428.B[1], 0.135, 0.06);
  shaft.name = 'shaftB';
  g.add(shaft);
  const { group: spiderG, rollers } = spiderGroup428();
  g.add(spiderG);

  // 고무 안감 띠 · 증기 채움 띠(몸통 안, B 기준 좌표를 B 로 옮긴 그룹)
  const ring = new THREE.Group();
  ring.position.set(K428.B[0], K428.B[1], 0);
  const lining = liningRibbon428();
  const fill = liningFill428();
  const room = roomDots428();
  ring.add(lining.mesh, fill.mesh, room.group);
  g.add(ring);

  // 관 속 증기 점
  const dotsInL = steamDots428([v(-1.65, 1.59, 0), v(-0.85, 1.59, 0)], 7, 0xffffff, 'dotsInL');
  const dotsInR = steamDots428([v(1.65, 1.41, 0), v(0.85, 1.41, 0)], 7, 0xffffff, 'dotsInR');
  const dotsExL = steamDots428([v(-0.85, 1.41, 0), v(-1.65, 1.41, 0)], 7, 0x8a8a8a, 'dotsExL');
  const dotsExR = steamDots428([v(0.85, 1.59, 0), v(1.65, 1.59, 0)], 7, 0x8a8a8a, 'dotsExR');
  g.add(dotsInL.group, dotsInR.group, dotsExL.group, dotsExR.group);

  // 회전 화살표(시계)
  const arrow = rotArrow(0.3, false);
  arrow.position.set(K428.B[0], K428.B[1], 0.18);
  g.add(arrow);

  // 이름표 열
  g.add(
    leaderTo(tag('A 롤러 1', v(0.75, 2.75, 0.3)), 'rollerA1'),
    leaderTo(tag('A 롤러 2', v(-1.55, 2.05, 0.3)), 'rollerA2'),
    leaderTo(tag('A 롤러 3', v(0.95, 0.45, 0.3)), 'rollerA3'),
    leaderTo(tag('B 주축', v(0.1, 1.78, 0.3)), 'shaftB'),
    leaderTo(tag('E 안감 위', v(-0.85, 2.75, 0.3)), 'lining'),
    leaderTo(tag('E 안감 오른쪽', v(1.45, 2.35, 0.3)), 'lining'),
    leaderTo(tag('증기 들어옴 왼쪽', v(-1.45, 1.05, 0.3)), 'pipeInL'),
    leaderTo(tag('증기 들어옴 오른쪽', v(1.4, 1.0, 0.3)), 'pipeInR'),
    leaderTo(tag('배기 오른쪽', v(1.55, 1.95, 0.3)), 'pipeExR'),
    leaderTo(tag('배기 왼쪽', v(-1.5, 0.62, 0.3)), 'pipeExL')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  let st: State428 = state428(0);
  const apply = (): void => {
    st = state428(tm);
    spiderG.rotation.z = st.theta;
    shaft.rotation.z = st.theta;
    for (const r of rollers) r.rotation.z = -K428.SPIN * st.theta;
    lining.set(st.lin.r);
    fill.set(st.lin.r, (phi) => isGray428(st.lin, phi));
    room.place(tm, st);
    dotsInL.place(tm);
    dotsInR.place(tm);
    dotsExL.place(tm);
    dotsExR.place(tm);
  };
  apply();

  return {
    group: g,
    notes: () => {
      const th = ((st.thetaDeg % 360) + 360) % 360;
      return [
        { label: '거미 각', value: th.toFixed(0) + '°' },
        { label: '고무가 가장 깊이 눌린 곳', value: (K428.R_IN - st.minR).toFixed(2) },
        { label: '지금', value: st.mixing ? '롤러가 배기 구멍을 지나며 갇힌 증기가 빠지는 중' : '증기가 고무를 눌러 롤러를 미는 중' },
        { label: '메모', value: '흰 곳은 벽과 고무 사이에 들어온 증기, 회색은 빠지는 증기. 고무가 롤러 뒤를 비스듬히 눌러 롤러가 시계 방향으로 구른다' },
        { label: '메모', value: '롤러 앞쪽 고무는 벽에 붙어 있어 그 사이 증기를 배기 구멍으로 밀어낸다' }
      ];
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 1.55, 5.2], target: [0, 1.55, 0] }
  };
}
