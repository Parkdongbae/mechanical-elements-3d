// 357 자이로스코프 조속기(앨번 앤더슨 1858) — 기관이 아래 베벨 기어로 세로축과 틀 H 를 돌리면, 틀에 실린 피니언 I 가 고정 톱니 원 G 위를 굴러
// 축 B′ 를 돌리고 만능 이음을 지나 B 와 무거운 바퀴 A 가 빠르게 돈다(틀의 세 배). 빨라질수록 바퀴가 수직으로 서려 해 B 바깥 끝이 올라가고,
// 막대 C 가 밸브 막대를 밀어 올리며 막대 P·레버 N 이 스프링 L 을 누른다. 설계표 docs/mm507-sheets/357.md · 키트 kit/k357.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { coilSpring, crownGear, displayStand, leaderTo, pulley, rotArrow, spurGear, tag } from '../kit';
import { steel } from '../../models/materials';
import { lathe, merge, mesh } from '../../models/parts/geom';
import {
  K357,
  SPRING_E0,
  casing357,
  cyl357,
  endCollar357,
  frame357,
  frameH357,
  hingeSleeve357,
  leverN357,
  placeRodC357,
  rodC357,
  rodP357,
  setUjoint357,
  shaftB357,
  springEnd357,
  state357,
  ujoint357,
  valveCollar357,
  valveRod357,
  wheelA357
} from '../kit/k357';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const ZC = K357.ZC;
/** 아래 구동: 평기어 피니언의 이가 크라운 이 사이로 들어가는 반 피치(36°/2) 위상 */
const LOW_PHASE = Math.PI / 10;

export default function buildM357(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  g.add(frame357(), casing357());

  // ── 아래 구동(287 과 같은 꼴): 세로축 + 받침 칼라 + 크라운, 입력 가로축·피니언·풀리 ──
  const shaftGeo = lathe(
    [
      [0, 0.28],
      [0.031, 0.28],
      [0.035, 0.284],
      [0.035, 0.358],
      [0.06, 0.358],
      [0.06, 0.4],
      [0.035, 0.4],
      [0.035, 1.501],
      [0.031, 1.505],
      [0, 1.505]
    ],
    48
  );
  const vShaft = mesh(shaftGeo, steel());
  vShaft.name = 'verticalShaft';
  vShaft.position.set(0, 0, ZC);
  const crownLow = crownGear(20, 0.024, { bore: 0.036 });
  crownLow.name = 'crownLow';
  crownLow.rotation.x = -Math.PI / 2;
  crownLow.position.y = 0.55;
  vShaft.add(crownLow);
  g.add(vShaft);

  const inputPinion = new THREE.Group();
  inputPinion.name = 'inputPinion';
  inputPinion.position.set(0.24, 0.7, ZC);
  const ipg = spurGear(10, 0.024, { width: 0.08 });
  ipg.rotation.y = Math.PI / 2;
  inputPinion.add(ipg);
  const inputShaft = mesh(cyl357('x', 0.03, 0.2, 1.12, 0.003, 0.003, 32), steel());
  inputShaft.name = 'inputShaft';
  inputShaft.position.set(0, 0.7, ZC);
  const drivePulley = new THREE.Group();
  drivePulley.name = 'drivePulley';
  drivePulley.position.set(0.85, 0.7, ZC);
  const dp = pulley(0.14, { width: 0.08, flat: true });
  dp.rotation.y = Math.PI / 2;
  drivePulley.add(dp);
  g.add(inputPinion, inputShaft, drivePulley);

  const arrow = rotArrow(0.12, true);
  arrow.rotation.y = Math.PI / 2;
  arrow.position.set(1.18, 0.7, ZC);
  g.add(arrow);

  // ── 고정 톱니 원 G(이가 위) ──
  const gearG = crownGear(30, 0.024, { bore: 0.27 });
  gearG.name = 'gearG';
  // 설계표는 구멍 0.12 + 허브(r 0.12~0.17)인데, 바퀴 A 의 아랫부분이 그 판·허브를 뚫고 지나므로 구멍을 0.27 로 넓히고 허브와(판 위에 뜨게 되는) 표시를 뗀다
  gearG.remove(gearG.children[gearG.children.length - 1]!, gearG.children[gearG.children.length - 2]!);
  gearG.rotation.x = -Math.PI / 2;
  gearG.position.set(0, K357.G_ROOT, ZC);
  g.add(gearG);

  // ── 회전 묶음(틀 H 좌표): 틀·경첩 슬리브·B·바퀴·B′·피니언 I·이음·막대 C·밸브 칼라 ──
  const spinH = new THREE.Group();
  spinH.name = 'spinH';
  spinH.position.set(0, 0, ZC);
  g.add(spinH);
  spinH.add(frameH357());

  const sleeveG = new THREE.Group();
  sleeveG.position.set(0, K357.YO, 0);
  sleeveG.add(hingeSleeve357(), endCollar357());
  spinH.add(sleeveG);

  const bTilt = new THREE.Group();
  bTilt.position.set(0, K357.YO, 0);
  const bRoll = new THREE.Group();
  bRoll.add(shaftB357(), wheelA357());
  bTilt.add(bRoll);
  spinH.add(bTilt);

  // 축 B′ + 피니언 I: 구면 받침 S 둘레로 δ 기울고 자기 축으로 φ_A 돎
  const b1 = new THREE.Group();
  b1.position.set(K357.S[0], K357.S[1], 0);
  const b1Roll = new THREE.Group();
  const shaftB1 = mesh(
    merge([
      cyl357('x', 0.02, -0.025, 0.28, 0.003, 0, 32),
      cyl357('x', 0.03, -0.03, -0.02, 0.003, 0.002, 32),
      // 피니언 구멍(0.024)을 메우는 굴대 마디 — 축과 구멍 사이가 비지 않게
      cyl357('x', 0.0245, 0.02, 0.14, 0, 0, 32)
    ]),
    steel()
  );
  shaftB1.name = 'shaftB1';
  const pinionI = new THREE.Group();
  pinionI.name = 'pinionI';
  pinionI.position.set(0.08, 0, 0);
  const pig = spurGear(10, 0.024, { width: 0.08 });
  pig.rotation.y = Math.PI / 2;
  pinionI.add(pig);
  b1Roll.add(shaftB1, pinionI);
  b1.add(b1Roll);
  spinH.add(b1);

  const uj = ujoint357();
  spinH.add(uj);
  const rodC = rodC357();
  spinH.add(rodC);
  const valveCollarG = valveCollar357();
  spinH.add(valveCollarG);

  // ── 밸브 막대(돌지 않음) ──
  const valveG = valveRod357();
  valveG.position.set(0, 0, ZC);
  g.add(valveG);

  // ── 막대 P · 레버 N · 스프링 L ──
  const rodP = rodP357();
  const leverN = leverN357();
  leverN.position.set(K357.Q[0], K357.Q[1], 0);
  const pinN1 = mesh(merge([cyl357('z', 0.015, ZC + 0.035, ZC + 0.1, 0, 0.002, 20), cyl357('z', 0.022, ZC + 0.097, ZC + 0.105, 0.002, 0.002, 24)]), steel());
  pinN1.name = 'pinN1';
  const pinN2 = mesh(merge([cyl357('z', 0.02, ZC + 0.035, ZC + 0.08, 0, 0.002, 24), cyl357('z', 0.028, ZC + 0.077, ZC + 0.085, 0.002, 0.002, 24)]), steel());
  pinN2.name = 'pinN2';
  g.add(rodP, leverN, pinN1, pinN2);

  const springG = new THREE.Group();
  springG.name = 'springGroup';
  const coil = coilSpring(0.05, 0.012, 12);
  coil.name = 'springL';
  coil.position.x = SPRING_E0;
  const endA = springEnd357(0.05, 0.012, SPRING_E0);
  endA.name = 'springEyeA';
  const endB = springEnd357(0.05, 0.012, SPRING_E0);
  endB.name = 'springEyeB';
  endB.rotation.y = Math.PI;
  springG.add(coil, endA, endB);
  g.add(springG);

  // ── 이름표 12 ──
  g.add(
    leaderTo(tag('바퀴 A', v(1.1, 2.1, 0.3)), 'wheelA'),
    leaderTo(tag('축 B', v(1.2, 1.75, 0.3)), 'shaftB'),
    leaderTo(tag('축 B′', v(-0.85, 1.05, 0.3)), 'shaftB1'),
    leaderTo(tag('피니언 I', v(-0.95, 0.7, 0.3)), 'pinionI'),
    leaderTo(tag('톱니 원 G', v(1.25, 1.4, 0.3)), 'gearG'),
    leaderTo(tag('틀 H', v(1.2, 1.05, 0.3)), 'frameH'),
    leaderTo(tag('막대 C', v(1.1, 2.45, 0.3)), 'rodC'),
    leaderTo(tag('밸브 막대 D', v(1.05, 2.85, 0.3)), 'valveRod'),
    leaderTo(tag('레버 N', v(-1.2, 3.05, 0.3)), 'leverN'),
    leaderTo(tag('막대 P', v(0.05, 3.2, 0.3)), 'rodP'),
    leaderTo(tag('스프링 L', v(-1.7, 1.5, 0.3)), 'springL'),
    leaderTo(tag('구동 풀리', v(1.35, 0.35, 0.3)), 'drivePulley')
  );

  let st = state357(0);
  const apply = (): void => {
    st = state357(t);
    const cb = Math.cos(st.beta);
    const sb = Math.sin(st.beta);
    vShaft.rotation.y = st.psiH;
    spinH.rotation.y = st.psiH;
    inputPinion.rotation.x = st.thetaP + LOW_PHASE;
    inputShaft.rotation.x = st.thetaP;
    drivePulley.rotation.x = st.thetaP;
    // 경첩 둘레로 기우는 묶음(돌지 않음 / B 와 함께 돎)
    sleeveG.rotation.z = -st.beta;
    bTilt.rotation.z = -st.beta;
    b1.rotation.z = st.delta;
    b1Roll.rotation.x = st.phiA;
    bRoll.rotation.x = setUjoint357(uj, st.U, [Math.cos(st.delta), Math.sin(st.delta)], [cb, -sb], st.phiA);
    // 막대 C 와 밸브 칼라·막대
    placeRodC357(rodC, st.E, [K357.XF, st.yF]);
    valveCollarG.position.y = st.yF;
    valveG.position.y = st.yF;
    // 막대 P: D 핀 → n1
    rodP.position.set(0, st.yD, 0);
    rodP.rotation.z = Math.atan2(st.n1[1] - st.yD, st.n1[0]);
    // 레버 N
    leverN.rotation.z = st.nu;
    pinN1.position.set(st.n1[0], st.n1[1], 0);
    pinN2.position.set(st.n2[0], st.n2[1], 0);
    // 스프링 L: n2 ↔ A_L
    const dx = K357.AL[0] - st.n2[0];
    const dy = K357.AL[1] - st.n2[1];
    const len = Math.hypot(dx, dy);
    springG.position.set(st.n2[0], st.n2[1], ZC + 0.068);
    springG.rotation.z = Math.atan2(dy, dx);
    coil.scale.x = len - 2 * SPRING_E0;
    endB.position.x = len;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.3, 2.0, 5.5], target: [-0.15, 1.7, 0.1] },
    notes: () => [
      { label: '틀 빠르기', value: st.omega.toFixed(2) + ' rad/s' },
      { label: '바퀴 A 회전', value: (3 * st.omega).toFixed(2) + ' rad/s' },
      { label: 'B 기울기', value: ((st.beta * 180) / Math.PI).toFixed(1) + '°' },
      { label: '밸브 막대 높이', value: st.yF.toFixed(3) },
      { label: '원리', value: '빠를수록 바퀴가 수직으로 서려는 힘(자이로)이 세져 B 바깥 끝이 올라가고, 막대 C 가 밸브 막대를 밀어 올리며 막대 P·레버 N 이 스프링 L 을 누른다' },
      { label: '참고', value: 'B 기울기 3° ~ 15° 는 크게 과장한 값이다(실제 조속기는 아주 조금 움직임). 기울기는 빠르기 제곱에 비례하게 단순화했다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
