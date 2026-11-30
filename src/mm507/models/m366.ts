// 366 발판 드릴링 머신 — 크랭크로 가로 축의 큰 베벨 기어를 돌리면 작은 베벨 기어(세로)가 돌고, 그 소매 속 페더가 드릴 축의 홈에 걸려
// 드릴 축이 함께 돈다. 발판 오른쪽 끝을 밟으면 연결 막대가 올라가 위 지레가 기울고, 지레 끝 슬롯의 핀이 드릴 축을 눌러 내린다(용수철이 올림).
// 설계표 docs/mm507-sheets/366.md · 키트 kit/k366.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { bevel200 } from '../kit/k200';
import {
  K366,
  crankArm366,
  crankHandle366,
  crankShaft366,
  drillShaft366,
  frame366,
  pressArrow366,
  pushRod366,
  sleeve366,
  spring366,
  state366,
  swivel366,
  treadle366,
  upperLever366,
  workpiece366,
  type State366
} from '../kit/k366';
import { steel } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';
import { zRod } from '../kit/k336';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K366;

/** 로컬 +Z 가 dir 을 보게 하는 틀(k200 의 coneBevelGear 틀과 같은 규칙) */
const wrapAt = (pos: [number, number, number], dir: THREE.Vector3): THREE.Group => {
  const w = new THREE.Group();
  w.position.set(pos[0], pos[1], pos[2]);
  w.quaternion.setFromUnitVectors(v(0, 0, 1), dir.clone().normalize());
  return w;
};

export default function buildM366(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 틀(고정) ──
  g.add(frame366());

  // ── 큰 베벨 기어(가로 축, 이가 왼쪽) · 큰 기어 축 · 크랭크 ──
  const wL = wrapAt(K.FR_L_POS, v(-1, 0, 0));
  const bevL = bevel200(K.NL, K.M, K.DELTA_L, { face: 0.15, bore: 0.037, hubR: 0.08, driver: true, marker: 'rim' });
  bevL.name = 'bevelLargeG';
  (bevL.children[0] as THREE.Mesh).name = 'bevelLarge';
  wL.add(bevL);
  g.add(wL);

  // 큰 베벨 앞 허브 끝(x = 0.08 − (face·cosδ + 0.05)) 바로 안쪽에서 축이 시작
  const hubFrontX = K.FR_L_POS[0] - (0.15 * Math.cos(K.DELTA_L) + 0.05);
  const crankShaft = crankShaft366(hubFrontX + 0.002);
  crankShaft.position.set(0, K.O[1], K.ZC);
  g.add(crankShaft);
  const crankArm = crankArm366();
  crankArm.position.set(0, K.O[1], K.ZC);
  g.add(crankArm);
  const handle = crankHandle366();
  g.add(handle);

  // ── 작은 베벨 기어(세로 축, 이가 아래) · 소매 ──
  const wS = wrapAt(K.FR_S_POS, v(0, -1, 0));
  const bevS = bevel200(K.NS, K.M, K.DELTA_S, { face: 0.15, bore: 0.062, hubR: 0.09, marker: 'web' });
  bevS.name = 'bevelSmallG';
  (bevS.children[0] as THREE.Mesh).name = 'bevelSmall';
  wS.add(bevS);
  g.add(wS);
  const sleeve = sleeve366();
  g.add(sleeve);

  // ── 드릴 축 · 회전 고리 · 핀 · 용수철 ──
  const drill = drillShaft366();
  drill.position.set(K.XD, K.Y_P0, K.ZC);
  g.add(drill);
  const swivel = swivel366();
  swivel.position.set(K.XD, K.Y_P0, K.ZC);
  g.add(swivel);
  const swivelPin = mesh(zRod(0.02, 0.33, 0.66, 0.002, 0.002), steel());
  swivelPin.name = 'swivelPin';
  g.add(swivelPin);
  const spring = spring366();
  spring.rotation.z = Math.PI / 2; // 로컬 +X → 세계 +Y
  spring.position.set(K.XD, K.COLLAR_TOP + K.WIRE, K.ZC);
  g.add(spring);

  // ── 위 지레 · 받침 핀 ──
  const lever = upperLever366();
  lever.position.set(K.L2[0], K.L2[1], 0);
  g.add(lever);
  const stud = mesh(merge([zRod(0.025, 0.31, 0.62, 0, 0), zRod(0.04, 0.62, 0.66, 0.002, 0.002)]), steel());
  stud.name = 'leverStud';
  stud.position.set(K.L2[0], K.L2[1], 0);
  g.add(stud);

  // ── 연결 막대 · 핀 둘 ──
  const rod = pushRod366();
  g.add(rod);
  const pinT = mesh(zRod(0.016, 0.56, 0.67, 0.002, 0.002), steel());
  pinT.name = 'pinT1';
  const pinL = mesh(zRod(0.016, 0.56, 0.67, 0.002, 0.002), steel());
  pinL.name = 'pinL1';
  g.add(pinT, pinL);

  // ── 발판 · 받침 · 노란 화살표 ──
  const tr = treadle366();
  tr.treadle.position.set(K.T2[0], K.T2[1], 0.6);
  const arrowPress = pressArrow366();
  tr.treadle.add(arrowPress);
  g.add(tr.treadle, tr.stand, tr.pin);

  // ── 공작물 ──
  g.add(workpiece366());

  // ── 회전 화살표 둘 · 이름표 ──
  const arCrank = rotArrow(0.18, true);
  arCrank.rotation.y = -Math.PI / 2; // 로컬 +Z → 세계 −X (크랭크는 +X 둘레로 −θ)
  arCrank.position.set(1.12, 2.0, K.ZC);
  const arDrill = rotArrow(0.12, true);
  arDrill.rotation.x = -Math.PI / 2; // 로컬 +Z → 세계 +Y (φ_D 가 느는 쪽)
  arDrill.position.set(K.XD, 2.62, K.ZC);
  g.add(arCrank, arDrill);

  g.add(
    leaderTo(tag('큰 베벨 기어', v(1.75, 1.6, 0.5)), 'bevelLarge'),
    leaderTo(tag('작은 베벨 기어', v(-2.15, 2.3, 0.5)), 'bevelSmall'),
    leaderTo(tag('드릴 축', v(0.75, 2.8, 0.5)), 'drillShaft'),
    leaderTo(tag('페더 홈', v(0.62, 3.3, 0.5)), 'shaftGroove'),
    leaderTo(tag('크랭크', v(1.8, 2.42, 0.5)), 'crankArm'),
    leaderTo(tag('위 지레', v(-1.95, 3.22, 0.5)), 'upperLever'),
    leaderTo(tag('연결 막대', v(-2.0, 1.45, 0.5)), 'pushRod'),
    leaderTo(tag('발판', v(1.4, 0.45, 0.6)), 'treadle'),
    leaderTo(tag('드릴 날', v(0.95, 1.14, 0.6)), 'drillBit')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State366 = state366(0);
  const apply = (): void => {
    st = state366(t);
    bevL.rotation.z = st.theta;
    crankShaft.rotation.x = -st.theta;
    crankArm.rotation.x = -st.theta;
    handle.position.set(0, K.O[1] + 0.28 * Math.sin(st.theta), K.ZC + 0.28 * Math.cos(st.theta));

    bevS.rotation.z = st.phiS;
    sleeve.rotation.y = st.phiD;
    drill.rotation.y = st.phiD;
    drill.position.y = st.yP;
    swivel.position.y = st.yP;
    swivelPin.position.set(K.XD, st.yP, 0);
    spring.scale.x = st.springLen / K.SPRING_L0;

    lever.rotation.z = st.lambda;
    tr.treadle.rotation.z = st.psi;
    arrowPress.visible = st.s > 0 && st.u > 1 && st.u < 3;

    pinT.position.set(st.T1[0], st.T1[1], 0);
    pinL.position.set(st.L1[0], st.L1[1], 0);
    rod.position.set(st.T1[0], st.T1[1], 0);
    rod.rotation.z = Math.atan2(st.L1[1] - st.T1[1], st.L1[0] - st.T1[0]) - Math.PI / 2;
  };
  apply();

  return {
    group: g,
    view: { pos: [2.1, 2.0, 5.6], target: [-0.02, 1.72, 0.27] },
    notes: () => [
      { label: '크랭크', value: '4 초에 한 바퀴' },
      { label: '드릴 / 크랭크', value: '24 : 14 = 1.71 배' },
      { label: '드릴 내려감', value: st.h.toFixed(3) },
      { label: '발판', value: st.s > 0 && st.u < 5 ? '밟음' : st.u >= 5 && st.u < 7 ? '떼는 중' : '놓음' },
      { label: '메모', value: '큰 베벨 기어가 작은 베벨 기어를 돌리고, 드릴 축은 작은 기어 구멍의 페더가 홈에 걸려 함께 돌면서도 위아래로 미끄러진다. 발판을 밟으면 연결 막대와 위 지레가 축을 눌러 내린다' },
      { label: '메모', value: '발을 떼면 축을 올리는 것이 판화에 없어 용수철을 더했고, 지레 받침점의 받침과 공작물도 더했다. 판화보다 기어를 조금 작게 해 깊이 안에 넣었다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
