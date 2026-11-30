// 391 두 랙으로 왕복을 회전으로 — 피스톤이 오르내리면 추 달린 두 랙이 번갈아 톱니바퀴를 문다.
// 왼쪽 랙 A 는 올라갈 때, 오른쪽 랙 A1 은 내려갈 때 일하고, 일하지 않는 랙은 핀이 홈의 바깥 길로 가서 바퀴에서 비켜난다.
// 위 끝에서 팔꿈치 레버 C 와 용수철 d 가 오른쪽 랙의 핀을 홈 위 모서리 너머 안쪽 길로 넘겨 준다.
// 설계표 docs/mm507-sheets/391.md · 키트 kit/k391.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, spurGear, tag } from '../kit';
import { coilSpring } from '../kit/gear2';
import { K391, groovePlate391, leverParts391, link391, rack391, state391, zCyl391, type State391 } from '../kit/k391';
import { castIron, darkSteel, ghost, glass, paint, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, rodProfile, roundedRect, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const ZC = -0.1; // 실린더·피스톤 막대 z

export default function buildM391(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const G = K391.G;

  // ── 톱니바퀴(놋쇠)와 축(뒤판 보스에서 나옴, 바퀴와 함께 돎) ──
  const gear = spurGear(K391.Z, K391.M, { width: 0.08, spokes: 4 });
  gear.name = 'gear';
  (gear.children[0] as THREE.Mesh).name = 'gearBody';
  gear.position.set(G[0], G[1], 0);
  const axle = shaftZ(G[0], G[1], 0.08, 0.04);
  axle.name = 'gearAxle';
  g.add(axle, gear);

  // ── 안내 홈 둘(고정) ──
  g.add(groovePlate391('L'), groovePlate391('R'));

  // ── 랙 A(왼쪽) · A1(오른쪽) ──
  const rackL = rack391('L');
  const rackR = rack391('R');
  g.add(rackL, rackR);

  // ── 크로스헤드 · 핀 a 둘 · 피스톤 막대 · 피스톤 ──
  const crossGeo = extrude(roundedRect(-0.46, -0.04, 0.46, 0.04, 0.012), 0.08, 0.006, 12);
  crossGeo.translate(0, 0, -0.1);
  const crosshead = mesh(crossGeo, darkSteel());
  crosshead.name = 'crosshead';
  const pinAL = mesh(zCyl391(0.025, -0.145, 0.06, 0, 0, 0.003, 0.004, 24), steel());
  pinAL.name = 'pinAL';
  const pinAR = mesh(zCyl391(0.025, -0.145, 0.06, 0, 0, 0.003, 0.004, 24), steel());
  pinAR.name = 'pinAR';
  const rodGeo = lathe(rodProfile(0.03, 0, 0.625), 24);
  rodGeo.translate(0, 0, 0);
  const rod = mesh(rodGeo, steel());
  rod.name = 'pistonRod';
  rod.position.set(0, 0, ZC);
  const pistonGeo = lathe(rodProfile(0.118, 0, 0.06, 0.004, 0.004), 48);
  const piston = mesh(pistonGeo, paint(0xd8432f));
  piston.name = 'piston';
  piston.position.set(0, 0, ZC);
  g.add(crosshead, pinAL, pinAR, rod, piston);

  // ── 실린더(투명) · 덮개(무쇠) ──
  const cylGeo = lathe(tubeProfile(0.12, 0.15, 0.238, 0.813), 56);
  const cylinder = mesh(cylGeo, glass(0xcfe8ff, 0.3));
  cylinder.name = 'cylinder';
  cylinder.position.set(0, 0, ZC);
  cylinder.castShadow = false;
  const covers = merge([
    lathe(rodProfile(0.15, 0.178, 0.24, 0, 0.004), 56),
    lathe(
      [
        [0.031, 0.811],
        [0.15, 0.811],
        [0.15, 0.851],
        [0.05, 0.851],
        [0.05, 0.88],
        [0.031, 0.88],
        [0.031, 0.811]
      ],
      56
    )
  ]);
  const cylCovers = mesh(covers, castIron());
  cylCovers.name = 'cylCovers';
  cylCovers.position.set(0, 0, ZC);
  g.add(cylinder, cylCovers);

  // ── 실린더 속 증기 둘(높이 1 짜리를 scale.y 로) ──
  const steamBelowMat = ghost(0xffffff, 0.2);
  const steamAboveMat = ghost(0xffffff, 0.2);
  const steamBelow = mesh(lathe(rodProfile(0.117, 0, 1), 48), steamBelowMat);
  steamBelow.name = 'steamBelow';
  steamBelow.castShadow = false;
  steamBelow.position.set(0, 0.238, ZC);
  const steamAbove = mesh(lathe(tubeProfile(0.032, 0.117, 0, 1), 48), steamAboveMat);
  steamAbove.name = 'steamAbove';
  steamAbove.castShadow = false;
  steamAbove.position.set(0, 0.7, ZC);
  g.add(steamBelow, steamAbove);

  // ── 팔꿈치 레버 C · 굴대 · 굴대 받침 · 짧은 막대 · 용수철 d · 고정 기둥 ──
  const F = K391.F;
  const AD = K391.AD;
  const leverG = new THREE.Group();
  leverG.name = 'leverCGroup';
  leverG.position.set(F[0], F[1], 0);
  const { body: leverBody, kPin } = leverParts391();
  leverG.add(leverBody, kPin);
  g.add(leverG);
  const pivot = mesh(zCyl391(0.025, -0.3, 0.106, F[0], F[1], 0, 0.003, 24), steel());
  pivot.name = 'leverPivot';
  const bracketGeo = new THREE.BoxGeometry(0.1, 0.13, 0.13);
  bracketGeo.translate(F[0], 3.145, -0.245);
  const bracket = mesh(bracketGeo, castIron());
  bracket.name = 'leverBracket';
  const link = link391();
  const spring = coilSpring(0.015, 0.004, 10);
  spring.name = 'springD';
  const springPost = mesh(zCyl391(0.03, -0.31, 0.1, AD[0], AD[1], 0, 0.003, 24), castIron());
  springPost.name = 'springPost';
  g.add(pivot, bracket, link, spring, springPost);

  // ── 회전 화살표(바퀴 둘레, 시계) ──
  const arrow = rotArrow(0.45, false);
  arrow.position.set(G[0], G[1], 0.1);
  g.add(arrow);

  // ── 이름표 열둘 ──
  g.add(
    leaderTo(tag('랙 A', v(-1.6, 1.75, 0.3)), 'rackL'),
    leaderTo(tag('랙 A1', v(1.6, 1.55, 0.3)), 'rackR'),
    leaderTo(tag('톱니바퀴', v(1.7, 2.15, 0.3)), 'gearBody'),
    leaderTo(tag('안내 홈 b', v(-1.75, 3.0, 0.3)), 'grooveL'),
    leaderTo(tag('안내 홈 b', v(1.85, 2.7, 0.3)), 'grooveR'),
    leaderTo(tag('용수철 d', v(1.75, 3.25, 0.3)), 'springD'),
    leaderTo(tag('팔꿈치 레버 C', v(-0.3, 3.35, 0.3)), 'leverC'),
    leaderTo(tag('핀 a', v(-1.3, 0.7, 0.3)), 'pinAL'),
    leaderTo(tag('핀 a', v(1.25, 0.55, 0.3)), 'pinAR'),
    leaderTo(tag('추', v(-1.65, 1.15, 0.3)), 'weightL'),
    leaderTo(tag('추', v(0.6, 0.98, 0.3)), 'weightR'),
    leaderTo(tag('피스톤 막대', v(-0.55, 0.3, 0.3)), 'pistonRod')
  );

  // ── 자세: 시간 하나에서 닫힌 식으로 매번 다시 계산 ──
  let st: State391 = state391(0);
  const WHITE = 0xffffff;
  const GRAY = 0x8a8a8a;
  const apply = (): void => {
    st = state391(t);
    const yc = st.yc;
    gear.rotation.z = st.phi;
    axle.rotation.z = st.phi;
    rackL.position.set(-K391.PIN_A_X, yc, 0);
    rackL.rotation.z = st.aL;
    rackR.position.set(K391.PIN_A_X, yc, 0);
    rackR.rotation.z = -st.aR;
    crosshead.position.y = yc;
    pinAL.position.set(-K391.PIN_A_X, yc, 0);
    pinAR.position.set(K391.PIN_A_X, yc, 0);
    rod.position.y = yc - 0.66;
    piston.position.y = yc - 0.69;

    // 증기: 아래 = 0.238 ~ 피스톤 아랫면 + 0.003, 위 = 피스톤 윗면 − 0.003 ~ 0.813
    steamBelow.scale.y = yc - 0.69 + 0.003 - 0.238;
    const topY = yc - 0.63 - 0.003;
    steamAbove.position.y = topY;
    steamAbove.scale.y = 0.813 - topY;
    if (st.phase === 0) {
      steamBelowMat.color.setHex(WHITE);
      steamBelowMat.opacity = 0.45;
      steamAboveMat.color.setHex(GRAY);
      steamAboveMat.opacity = 0.25;
    } else if (st.phase === 2) {
      steamBelowMat.color.setHex(GRAY);
      steamBelowMat.opacity = 0.25;
      steamAboveMat.color.setHex(WHITE);
      steamAboveMat.opacity = 0.45;
    } else {
      steamBelowMat.color.setHex(GRAY);
      steamBelowMat.opacity = 0.2;
      steamAboveMat.color.setHex(GRAY);
      steamAboveMat.opacity = 0.2;
    }

    // 레버·짧은 막대·용수철
    leverG.rotation.z = st.lambda;
    link.position.set(st.K[0], st.K[1], 0);
    link.rotation.z = Math.atan2(st.Q[1] - st.K[1], st.Q[0] - st.K[0]);
    const lx = F[0] - st.D[0];
    const ly = F[1] - st.D[1];
    const ll = Math.hypot(lx, ly);
    const sx0 = st.D[0] + (0.01 * lx) / ll; // 레버 짧은 팔 끝 속으로 0.01
    const sy0 = st.D[1] + (0.01 * ly) / ll;
    spring.position.set(sx0, sy0, 0.085);
    spring.rotation.z = Math.atan2(AD[1] - sy0, AD[0] - sx0);
    spring.scale.x = Math.hypot(AD[0] - sx0, AD[1] - sy0);
  };
  apply();

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0.1, 1.95, 6.6], target: [0.1, 1.95, 0] },
    notes: () => {
      const tc = st.tc;
      return [
        { label: '피스톤', value: tc < 2.4 ? '올라감 ↑' : tc < 3.0 ? '위 끝(랙 바뀜)' : tc < 5.4 ? '내려감 ↓' : '아래 끝(랙 바뀜)' },
        { label: '바퀴를 무는 랙', value: tc < 2.4 ? '왼쪽 랙 A' : tc >= 3.0 && tc < 5.4 ? '오른쪽 랙 A1' : '없음(바뀌는 중)' },
        { label: '톱니바퀴', value: (-deg(st.phi)).toFixed(0) + '°, 늘 시계' },
        { label: '메모', value: '왼쪽 랙은 올라갈 때, 오른쪽 랙은 내려갈 때 톱니바퀴를 문다. 일하지 않는 랙은 핀이 홈의 바깥 길로 가서 바퀴에서 비켜난다' },
        { label: '메모', value: '팔꿈치 레버 C 와 용수철 d 가 오른쪽 랙의 핀을 홈 위 모서리 너머 안쪽 길로 넘겨 준다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
