// 427 편심축 회전 기관 — 축 B 는 실린더 중심 O 보다 위(편심)에서 돌고, 허브 C 의 구름 패킹 a 를 지나는 피스톤 A 는 O 중심 고리에 붙어 늘 반지름 방향을 지킨다.
// 오른쪽 위 관으로 들어온 증기(흰 점)가 초승달 방을 밀고, 다 쓴 증기(회색 점)는 왼쪽 위 관으로 나간다.
// 설계표 docs/mm507-sheets/427.md · 키트 kit/k427.ts. 허브 각 θ = 145° − 45°·t(시계) 하나만 시간표, 나머지는 닫힌 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import {
  K427,
  base427,
  casing427,
  covers427,
  crescentFill427,
  hub427,
  packing427,
  pipe427,
  piston427,
  roomDots427,
  sh427,
  shaft427,
  state427,
  steamDots427
} from '../kit/k427';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = 180 / Math.PI;

export default function buildM427(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 고정 껍데기 ──
  g.add(base427(), casing427(), covers427(), shaft427(), pipe427(K427.PIPE_X, 'pipeIn'), pipe427(-K427.PIPE_X, 'pipeEx'));

  // ── 움직이는 부품 ──
  const hubG = hub427();
  const pk0 = packing427(0);
  const pk1 = packing427(1);
  pk0.position.set(K427.RP, 0, 0);
  pk1.position.set(-K427.RP, 0, 0);
  hubG.add(pk0, pk1);
  const p0 = piston427(true);
  const p1 = piston427(false);
  g.add(hubG, p0, p1);

  // ── 초승달 채움 셋 + 증기 점 ──
  const fills = [crescentFill427(64, 'fillA'), crescentFill427(64, 'fillB'), crescentFill427(64, 'fillC')];
  const fillG = new THREE.Group();
  fillG.name = "steamFills";
  fillG.add(...fills.map((f) => f.mesh));
  g.add(fillG);
  const dotsIn = steamDots427([v(K427.PIPE_X, 2.95, 0), v(K427.PIPE_X, 2.27, 0)], 6, 0xffffff, 'dotsIn');
  const dotsEx = steamDots427([v(-K427.PIPE_X, 2.27, 0), v(-K427.PIPE_X, 2.95, 0)], 6, 0x8a8a8a, 'dotsEx');
  const room = roomDots427();
  g.add(dotsIn.group, dotsEx.group, room.group);

  // ── 회전 화살표(시계) ──
  const arrow = rotArrow(0.3, false);
  arrow.position.set(K427.B[0], K427.B[1], 0.2);
  g.add(arrow);

  // ── 이름표 9 ──
  g.add(
    leaderTo(tag('A 피스톤 1', v(-1.45, 2.62, 0.3)), 'pistonA1'),
    leaderTo(tag('A 피스톤 2', v(1.45, 0.75, 0.3)), 'pistonA2'),
    leaderTo(tag('a 패킹 1', v(-1.5, 1.95, 0.3)), 'packing0'),
    leaderTo(tag('a 패킹 2', v(1.5, 1.4, 0.3)), 'packing1'),
    leaderTo(tag('B 편심 주축', v(0.55, 1.95, 0.3)), 'shaftCap'),
    leaderTo(tag('C 허브', v(-0.25, 2.3, 0.3)), 'hub'),
    leaderTo(tag('피스톤 고리', v(-0.45, 1.05, 0.3)), 'ring0'),
    leaderTo(tag('증기 들어옴', v(1.4, 2.95, 0.3)), 'pipeIn'),
    leaderTo(tag('배기', v(-1.15, 3.0, 0.3)), 'pipeEx')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  let st = state427(0);
  const apply = (): void => {
    st = state427(tm);
    const { theta, psi, rel, regions } = st;
    hubG.rotation.z = theta;
    pk0.rotation.z = rel[0];
    pk1.rotation.z = Math.PI + rel[1];
    p0.rotation.z = psi[0];
    p1.rotation.z = psi[1];
    regions.forEach((rg, i) => {
      fills[i]!.set(rg.a, rg.b);
      fills[i]!.setKind(rg.kind);
    });
    dotsIn.place(tm, 1);
    dotsEx.place(tm, 1);
    room.place(regions, psi);
  };
  apply();

  return {
    group: g,
    notes: () => {
      const th = (((st.theta * DEG) % 360) + 360) % 360;
      const out0 = K427.R_TIP - sh427(st.psi[0] * DEG);
      return [
        { label: '허브 각', value: th.toFixed(0) + '°' },
        { label: '피스톤 1 이 허브 밖으로', value: out0.toFixed(2) + ' (맨 위 0, 맨 아래 0.30)' },
        { label: '패킹 기울기', value: (st.rel[0] * DEG).toFixed(1) + '°' },
        { label: '메모', value: '축 B 가 실린더 중심 O 보다 위에 있어 허브는 맨 위에서 벽에 닿고, 피스톤은 O 중심 고리에 붙어 늘 벽까지 뻗는다' },
        { label: '메모', value: '흰 점은 들어가는 증기, 회색 점은 나가는 증기. 연한 흰 구역은 갇혀서 부푸는 증기' }
      ];
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 1.62, 5.0], target: [0, 1.62, 0] }
  };
}
