// 423 루트의 이중 부채꼴 기관 — 위·아래 부채꼴 피스톤 B 가 각자 축 둘레로 흔들리고, 두 연결봉이 같은 크랭크 핀 D 를 민다.
// 흡입 밸브 a(마개)가 크랭크와 같이 돌며 새 증기를 위·아래 방 바깥쪽에 번갈아 넣고, 다 쓴 증기는 가운데 빈 곳으로 빼 왼쪽 배기 관으로 보낸다.
// 설계표 docs/mm507-sheets/423.md · 키트 kit/k423.ts. 크랭크 각 φ(t) 하나만 시간표, 나머지는 닫힌 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Belt, displayStand, leaderTo, openBeltPath, planar, pulley, rotArrow, tag } from '../kit';
import {
  K423,
  PATHS,
  backCover423,
  casing423,
  chamber423,
  crank423,
  exhaustPipe423,
  legs423,
  moveDots423,
  passages423,
  pivot423,
  plug423,
  plugExhaust423,
  rod423,
  setArrowOpacity423,
  state423,
  steamDots423,
  steamInlet423,
  valveShaft423,
  vane423,
  vaneArrow423
} from '../kit/k423';
import { paint } from '../../models/materials';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = 180 / Math.PI;
const D2R = Math.PI / 180;

export default function buildM423(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 고정 껍데기 ──
  g.add(legs423(), casing423(), passages423(), backCover423(), pivot423(K423.P1, 'pivot1'), pivot423(K423.P2, 'pivot2'));
  g.add(steamInlet423(), plugExhaust423(), exhaustPipe423());

  // ── 움직이는 부품 ──
  const crank = crank423();
  const vaneU = vane423(true);
  const vaneL = vane423(false);
  const plug = plug423();
  const valveShaft = valveShaft423();
  // 연결봉 길이는 설계표 값(0.95·0.80). 위 B 의 핀 → 크랭크 핀 방향으로 매 프레임 놓는다
  const rodU = rod423(K423.C1, 0x3f7fd0, 0.17, 0.21, 'rodUpper');
  const rodL = rod423(K423.C2, 0x2e9e6a, 0.12, 0.16, 'rodLower');
  const chU = chamber423('chamberUpper');
  const chL = chamber423('chamberLower');
  g.add(crank, vaneU, vaneL, plug, valveShaft, rodU, rodL, chU.mesh, chL.mesh);

  // ── 풀리 둘 · 벨트(뒤쪽, 1:1) ──
  const crankPulley = pulley(0.12, { flat: true, width: 0.05, spokes: 0, hub: 0.047 });
  crankPulley.name = 'crankPulley';
  crankPulley.position.set(K423.D[0], K423.D[1], -0.195);
  const valvePulley = pulley(0.12, { flat: true, width: 0.05, spokes: 0, hub: 0.042 });
  valvePulley.name = 'valvePulley';
  valvePulley.position.set(K423.AV[0], K423.AV[1], -0.195);
  // 허브는 풀리 면 안쪽에서 끝나게(뒤 덮개 보스 −0.165 와 겹치지 않게) 짧게
  (crankPulley.children[1] as THREE.Mesh).scale.z = 0.6;
  (valvePulley.children[1] as THREE.Mesh).scale.z = 0.6;
  g.add(crankPulley, valvePulley);
  const belt = new Belt(planar(openBeltPath([K423.D[0], K423.D[1]], 0.126, [K423.AV[0], K423.AV[1]], 0.126), -0.195), {
    style: 'flat',
    width: 0.04,
    thickness: 0.012
  });
  belt.group.name = 'belt';
  (belt.group.children[0] as THREE.Mesh).material = paint(0xf08c1e, { roughness: 0.55 });
  g.add(belt.group);

  // ── 방향 화살표 둘 · 회전 화살표 ──
  const arrowU = vaneArrow423('arrowUpper');
  const arrowL = vaneArrow423('arrowLower');
  g.add(arrowU, arrowL);
  const rot = rotArrow(0.2, false);
  rot.position.set(K423.D[0], K423.D[1], 0.24);
  g.add(rot);

  // ── 증기 점 다섯 길 ──
  const inD = steamDots423('dotsIn', true, 5);
  const admUD = steamDots423('admU', true, 8);
  const exUD = steamDots423('exU', false, 8);
  const admLD = steamDots423('admL', true, 8);
  const exLD = steamDots423('exL', false, 8);
  g.add(inD.group, admUD.group, exUD.group, admLD.group, exLD.group);

  // ── 이름표 10 ──
  g.add(
    leaderTo(tag('B 위 피스톤', v(-0.55, 2.4, 0.4)), 'vaneUpper'),
    leaderTo(tag('B 아래 피스톤', v(0.1, 0.62, 0.4)), 'vaneLower'),
    leaderTo(tag('D 크랭크', v(-0.75, 1.8, 0.4)), 'crankArm'),
    leaderTo(tag('a 흡입 밸브', v(1.35, 2.55, 0.4)), 'valvePlug'),
    leaderTo(tag('위 연결봉', v(-1.75, 2.75, 0.4)), 'rodUpper'),
    leaderTo(tag('아래 연결봉', v(1.45, 1.45, 0.4)), 'rodLower'),
    leaderTo(tag('증기 들어옴', v(0.95, 3.15, 0.4)), 'steamInlet'),
    leaderTo(tag('배기', v(-1.95, 2.3, 0.4)), 'exhaustPipe'),
    leaderTo(tag('밸브 벨트', v(1.55, 1.95, 0.4)), 'belt'),
    leaderTo(tag('배기 공간', v(-1.7, 0.85, 0.4)), 'plugExhaust')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  let st = state423(0);
  const setRod = (rod: THREE.Mesh, Q: [number, number], K: [number, number]): void => {
    rod.position.set(Q[0], Q[1], 0);
    rod.rotation.z = Math.atan2(K[1] - Q[1], K[0] - Q[0]);
  };
  const placeArrow = (arrow: THREE.Group, P: [number, number], a: number, da: number, push: boolean): void => {
    const rho = 0.75;
    arrow.position.set(P[0] + rho * Math.cos(a), P[1] + rho * Math.sin(a), 0.25);
    // B 에 수직: α 가 줄면 시계 쪽(sin a, −cos a), 늘면 반시계 쪽(−sin a, cos a)
    arrow.rotation.z = da < 0 ? a - Math.PI / 2 : a + Math.PI / 2;
    arrow.visible = Math.abs(da) * DEG >= 2;
    setArrowOpacity423(arrow, push ? 1 : 0.35);
  };
  const apply = (): void => {
    st = state423(tm);
    const { phi, K, a1, a2, Q1, Q2, beta, fU, fL, da1, da2, pushU, pushL } = st;
    crank.rotation.z = phi;
    crankPulley.rotation.z = phi;
    vaneU.rotation.z = a1;
    vaneL.rotation.z = a2;
    setRod(rodU, Q1, K);
    setRod(rodL, Q2, K);
    plug.rotation.z = beta;
    valveShaft.rotation.z = beta;
    valvePulley.rotation.z = beta;
    belt.setOffset(0.126 * (phi - K423.PHI0));
    // 방 색판(바깥쪽 방만)
    chU.set(K423.P1[0], K423.P1[1], 0.13, 1.39, a1 + 1.5 * D2R, 90.5 * D2R, fU > 0.5);
    chL.set(K423.P2[0], K423.P2[1], 0.13, 1.21, a2 + 1.5 * D2R, 270.5 * D2R, fL > 0.5);
    placeArrow(arrowU, K423.P1, a1, da1, pushU);
    placeArrow(arrowL, K423.P2, a2, da2, pushL);
    // 증기 점(시간 t 만의 함수)
    moveDots423(inD.dots, PATHS.dotsIn, tm, 1);
    moveDots423(admUD.dots, PATHS.admU, tm, fU);
    moveDots423(exUD.dots, PATHS.exU, tm, 1 - fU);
    moveDots423(admLD.dots, PATHS.admL, tm, fL);
    moveDots423(exLD.dots, PATHS.exL, tm, 1 - fL);
  };
  apply();

  return {
    group: g,
    notes: () => {
      const ph = ((((st.phi * DEG) % 360) + 360) % 360).toFixed(0) + '°';
      const word = (push: boolean): string => (push ? '증기가 바깥쪽에서 민다 (미는 행정)' : '크랭크가 되돌림 — 바깥쪽 증기는 가운데로 빠짐');
      return [
        { label: '크랭크 각', value: ph },
        { label: '위 B', value: word(st.pushU) },
        { label: '아래 B', value: word(st.pushL) },
        { label: '밸브 a', value: '위 통로 ' + (100 * st.fU).toFixed(0) + '% 새 증기 · 아래 통로 ' + (100 * st.fL).toFixed(0) + '% 새 증기' },
        { label: '사점 없음', value: '미는 행정이 위 214°·아래 225° 라 크랭크 한 바퀴 어디서나 적어도 한 B 가 민다 (둘이 같이 미는 각 79°)' },
        { label: '메모', value: '밸브를 돌리는 벨트·풀리와 마개 속 두 방은 판화에 없어 보충했다(뒤 덮개 반투명). 원문은 약 3분의 2, 모형은 약 60%' }
      ];
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [-0.15, 1.7, 6.2], target: [-0.15, 1.65, 0] }
  };
}
