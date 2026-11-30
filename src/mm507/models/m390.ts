// 390 흔들림을 회전으로 바꾸는 장치 — 레버 끝 반원 A 가 ±15° 흔들리면, 바르게 건 띠 C 는 도르래 1 을 같은 방향으로, 엇건 띠 D 는 도르래 2 를 반대 방향으로 세 배 돌린다.
// 두 도르래는 축에 헐겁고, 각자 핀에 매단 걸쇠가 축에 고정된 래칫 바퀴를 반시계로만 밀어 플라이휠이 늘 한 방향으로 돈다. 밀지 않는 걸쇠는 이 위를 딸깍 미끄러진다.
// 설계표 docs/mm507-sheets/390.md · 키트 kit/k390.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, displayStand, leaderTo, rotArrow, tag } from '../kit';
import {
  K390,
  bandPaths390,
  flywheel390,
  fulcrum390,
  pawl390,
  pieceA390,
  pivotAt390,
  pulley390,
  ratchet390,
  shaft390,
  state390,
  type State390
} from '../kit/k390';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const A = K390.A_PIVOT;
const F = K390.F;

export default function buildM390(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 받침점: 보스 + 핀 a ──
  const { boss: aBoss, pin: aPin } = fulcrum390();
  aBoss.position.set(A[0], A[1], 0);
  aPin.position.set(A[0], A[1], 0);
  g.add(aBoss, aPin);

  // ── 레버 + 반원 A ──
  const { group: leverG } = pieceA390();
  leverG.position.set(A[0], A[1], 0);
  g.add(leverG);

  // ── 플라이휠 축·보스·칼라, 플라이휠 ──
  const { shaft, boss: sBoss, collar } = shaft390();
  for (const o of [shaft, sBoss, collar]) o.position.set(F[0], F[1], 0);
  const flywheel = flywheel390();
  flywheel.position.set(F[0], F[1], 0);
  g.add(shaft, sBoss, collar, flywheel);

  // ── 래칫 바퀴 둘(축에 고정) ──
  const ratchet1 = ratchet390(0.195, 0.235, 'ratchet1');
  const ratchet2 = ratchet390(0.055, 0.095, 'ratchet2');
  ratchet1.position.set(F[0], F[1], 0);
  ratchet2.position.set(F[0], F[1], 0);
  g.add(ratchet1, ratchet2);

  // ── 도르래 1(앞, 몸판 반투명) · 도르래 2(뒤) + 걸쇠 ──
  const pulley1 = pulley390({
    z0: 0.125,
    z1: 0.185,
    flange: 0.01,
    web: [0.15, 0.16],
    webOpacity: 0.35,
    clampZ: 0.155,
    clampH: 0.036,
    pinZ: [0.155, 0.24],
    collarZ: [0.16, 0.195],
    springZ: 0.163,
    pivotDeg: 73
  });
  pulley1.name = 'pulley1';
  pulley1.position.set(F[0], F[1], 0);
  const pulley2 = pulley390({
    z0: -0.025,
    z1: 0.045,
    flange: 0.01,
    web: [0.005, 0.015],
    webOpacity: 1,
    clampZ: 0.01,
    clampH: 0.044,
    pinZ: [0.01, 0.1],
    collarZ: [0.015, 0.055],
    springZ: 0.018,
    pivotDeg: 253
  });
  pulley2.name = 'pulley2';
  pulley2.position.set(F[0], F[1], 0);
  const pawl1 = pawl390(0.195, 0.235);
  pawl1.name = 'pawl1';
  const p1 = pivotAt390(73);
  pawl1.position.set(p1[0], p1[1], 0);
  pulley1.add(pawl1);
  const pawl2 = pawl390(0.055, 0.095);
  pawl2.name = 'pawl2';
  const p2 = pivotAt390(253);
  pawl2.position.set(p2[0], p2[1], 0);
  pulley2.add(pawl2);
  g.add(pulley2, pulley1);

  // ── 띠 C(주황, 열림) · 띠 D(청록, 엇걸림) ──
  const bandC = new Rope(0.01);
  bandC.group.name = 'bandC';
  const bandD = new Rope(0.01);
  bandD.group.name = 'bandD';
  g.add(bandC.group, bandD.group);

  // ── 회전 화살표 · 이름표 ──
  const arrow = rotArrow(0.2, true);
  arrow.position.set(1.05, 2.0, 0.3);
  g.add(arrow);
  g.add(
    leaderTo(tag('a 받침점', v(-0.45, 3.42, 0.3)), 'fulcrumPin'),
    leaderTo(tag('A 반원 조각', v(1.8, 2.35, 0.3)), 'pieceA'),
    leaderTo(tag('B 플라이휠', v(1.55, 0.5, 0.3)), 'flywheel'),
    leaderTo(tag('C 열린 띠', v(1.75, 1.88, 0.3)), 'bandC'),
    leaderTo(tag('D 엇걸린 띠', v(-1.75, 2.15, 0.3)), 'bandD'),
    leaderTo(tag('도르래(띠 C)', v(1.7, 1.38, 0.3)), 'pulley1'),
    leaderTo(tag('도르래(띠 D)', v(-1.7, 1.7, 0.3)), 'pulley2'),
    leaderTo(tag('래칫 바퀴', v(-1.55, 0.8, 0.3)), 'ratchet1Body'),
    leaderTo(tag('걸쇠', v(-1.45, 1.25, 0.3)), 'pawl1'),
    leaderTo(tag('레버', v(1.1, 3.48, 0.3)), 'lever')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State390 = state390(0);
  const apply = (): void => {
    st = state390(t);
    leverG.rotation.z = st.beta;
    pulley1.rotation.z = st.phi1;
    pulley2.rotation.z = st.phi2;
    for (const o of [shaft, collar, flywheel, ratchet1, ratchet2]) o.rotation.z = st.thetaF;
    pawl1.rotation.z = st.chi1;
    pawl2.rotation.z = st.chi2;
    const bp = bandPaths390(st.beta);
    bandC.setPath(bp.C);
    bandD.setPath(bp.D);
  };
  apply();
  for (const [r, c] of [[bandC, 0xff8c1a], [bandD, 0x1fb5c9]] as const) {
    const strand = r.group.children[0] as THREE.Mesh | undefined;
    if (strand) {
      strand.name = r.group.name + 'Strand';
      const m = strand.material as THREE.MeshStandardMaterial;
      m.color.set(c);
      m.roughness = 0.5;
    }
  }

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0, 1.8, 7.6], target: [0, 1.75, 0] },
    notes: () => [
      { label: '레버 각', value: deg(st.beta).toFixed(1) + '°' },
      { label: '미는 걸쇠', value: st.rising ? '도르래 1(띠 C)' : '도르래 2(띠 D)' },
      { label: '도르래 1 / 2', value: deg(st.phi1).toFixed(0) + '° / ' + deg(st.phi2).toFixed(0) + '°' },
      { label: '플라이휠', value: '45 °/s, 늘 반시계' },
      { label: '메모', value: '반원 A 가 흔들리면 바르게 건 띠 C 는 도르래 1 을 같은 방향으로, 엇건 띠 D 는 도르래 2 를 반대 방향으로 세 배 돌린다. 반시계로 도는 도르래의 걸쇠만 래칫을 밀어 플라이휠 축은 한 방향으로 계속 돈다' },
      { label: '메모', value: '판화는 걸쇠 둘을 래칫 하나에 그렸지만 원문대로 래칫 둘로 나누고 앞 도르래를 반투명으로 했다. 플라이휠은 관성 대신 일정한 빠르기로 두고 레버를 일정한 빠르기로 흔든다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
