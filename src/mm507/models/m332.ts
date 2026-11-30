// 332 선박용 측면 레버 평행 운동 — 측면 레버가 축 A 에서 ±9° 흔들면 와트 링크(레버 P1 + 반지름 막대 F·C + C·D 막대)가
// C·D 막대 위 한 점을 곧게 움직이고, 평행사변형(P1–P2–E–D)이 그 움직임을 k = 2.016 배로 키워 십자머리 E 를 곧게 오르내린다.
// 레버 각만 일정 주기 왕복, 링크 자세는 원 교점 닫힌 식. 설계표 docs/mm507-sheets/332.md · 키트 kit/k332.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, shaftZ, tag } from '../kit';
import { markPin } from '../kit/mm';
import { bronze, brass, castIron, darkSteel, ghost, paint, steel } from '../../models/materials';
import { lathe, merge, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';
import { zExt } from '../kit/k326';

type V2 = [number, number];
import { K332, arrowUp332, flatLink332, leverShape332, pin332, state332, type State332 } from '../kit/k332';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 상자 x0..x1, y0..y1, z0..z1 */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

/** y 축 회전체(y 가 절대 높이)를 (x, 0, z) 에 놓는다 */
function turned(profile: V2[], mat: THREE.Material, name: string, x: number, z: number, segs = 64): THREE.Mesh {
  const m = mesh(lathe(profile, segs), mat);
  m.name = name;
  m.position.set(x, 0, z);
  return m;
}

/** 길이 방향이 +x 인 납작 막대 지오메트리(+y 로 만든 것을 돌림) */
function barX(len: number, halfW: number, eyeR: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = zExt(flatLink332(len, halfW, eyeR, [0, len]), z0, z1, 0.002);
  g.rotateZ(-Math.PI / 2);
  return g;
}

export default function buildM332(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const XC = K332.X0;
  const ZC = 0.11;
  const [AX, AY] = K332.A;
  const [FX, FY] = K332.F;

  // ── 고정: 레버 축(뒤판 보스 + 앞 너트; 너트 뒷면 0.582 — 레버 앞면 0.58 과 0.002) ──
  const leverShaft = shaftZ(AX, AY, 0.636, 0.06);
  leverShaft.name = 'leverShaft';
  g.add(leverShaft);

  // ── 측면 레버(밝은 회청) + 앞면 보스 고리 표시 ──
  const sideLever = mesh(zExt(leverShape332(), 0.5, 0.58, 0.005, 24), paint(0x7a8a96));
  sideLever.name = 'sideLever';
  sideLever.position.set(AX, AY, 0);
  const ringGeo = lathe(tubeProfile(0.12, 0.27, 0.578, 0.584), 48);
  ringGeo.rotateX(Math.PI / 2);
  const ring = mesh(ringGeo, darkSteel());
  ring.name = 'leverBossRing';
  sideLever.add(ring);
  g.add(sideLever);

  // ── 링크 막대 넷(층: 측면 막대·C·D 막대 0.582~0.622 / 반지름·평행 막대 0.624~0.664) ──
  const linkCD = mesh(zExt(flatLink332(2.24, 0.03, 0.045, [0, 1.695, 2.24]), 0.582, 0.622, 0.002), steel());
  linkCD.name = 'linkCD';
  const sideRod = mesh(zExt(flatLink332(2.24, 0.035, 0.05, [0, 2.24]), 0.582, 0.622, 0.002), steel());
  sideRod.name = 'sideRod';
  const radiusBar = mesh(barX(1.695, 0.025, 0.045, 0.624, 0.664), brass());
  radiusBar.name = 'radiusBar';
  const parallelBar = mesh(barX(0.907, 0.025, 0.045, 0.624, 0.664), brass());
  parallelBar.name = 'parallelBar';
  g.add(linkCD, sideRod, radiusBar, parallelBar);

  // ── 핀(원점 = 핀 축의 (x, y), 그룹은 z 0) ──
  const mkPin = (name: string, geo: THREE.BufferGeometry): THREE.Group => {
    const p = new THREE.Group();
    p.name = name;
    p.add(mesh(geo, steel()));
    markPin(p, [0, 0, 0]);
    g.add(p);
    return p;
  };
  const pinP1 = mkPin('pinP1', pin332(0.5, 0.666, 0.681));
  const pinP2 = mkPin('pinP2', pin332(0.5, 0.666, 0.681));
  const pinC = mkPin('pinC', pin332(0.567, 0.666, 0.681, [0.567, 0.58]));
  const pinD = mkPin('pinD', pin332(0.567, 0.666, 0.681, [0.567, 0.58]));
  const pinF = mkPin('pinF', pin332(0.56, 0.666, 0.681));
  const crossPin = mkPin('crossPin', pin332(0.188, 0.666, 0.686));
  pinF.position.set(FX, FY, 0);

  // ── 고정: F 받침 기둥(상자 + 머리 원기둥 한 메시) ──
  const postHead = new THREE.CylinderGeometry(0.06, 0.06, 0.082, 32).rotateX(Math.PI / 2).translate(FX, FY, 0.581);
  const postBody = new THREE.BoxGeometry(0.08, 2.11, 0.082).translate(FX, (0.18 + 2.29) / 2, 0.581);
  const fPost = mesh(merge([postBody, postHead]), paint(0x5b6e7a));
  fPost.name = 'fPost';
  g.add(fPost);

  // ── 십자머리·피스톤 막대·피스톤(y = E.y) ──
  const crossHead = mesh(new THREE.BoxGeometry(0.16, 0.18, 0.16), steel());
  crossHead.name = 'crossHead';
  g.add(crossHead);
  const pistonRod = mesh(lathe(rodProfile(0.035, 0, 1.407, 0.006, 0.006), 32), steel());
  pistonRod.name = 'pistonRod';
  g.add(pistonRod);
  const piston = mesh(lathe(rodProfile(0.258, 0, 0.08, 0.006, 0.006), 64), brass());
  piston.name = 'piston';
  g.add(piston);

  // ── 실린더(고정, 반투명 벽) — 끝면이 겹치지 않게 벽을 0.002 씩 이웃 부품 속으로 ──
  const ghostWall = mesh(lathe(tubeProfile(0.26, 0.3, 0.978, 1.722), 64), ghost(0x9fb4c8, 0.35));
  ghostWall.name = 'cylinder';
  ghostWall.position.set(XC, 0, ZC);
  g.add(ghostWall);
  g.add(
    turned(tubeProfile(0.037, 0.35, 1.72, 1.8, 0.008), castIron(), 'cylTop', XC, ZC),
    turned(tubeProfile(0.037, 0.08, 1.798, 1.9, 0.006), bronze(), 'gland', XC, ZC, 48),
    turned(rodProfile(0.33, 0.92, 0.98, 0, 0.008), castIron(), 'cylBottom', XC, ZC),
    box(0.6, 1.04, 0.18, 0.922, -0.07, 0.29, castIron(), 'cylStand')
  );

  // ── 왕복 쌍화살(운동 방향) ──
  const arrows = new THREE.Group();
  arrows.name = 'recipArrows';
  const a1 = arrowUp332(0.24);
  const a2 = arrowUp332(0.24);
  a1.position.x = -0.06;
  a2.position.x = 0.06;
  arrows.add(a1, a2);
  g.add(arrows);

  // ── 이름표 여덟(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('평행 막대 E·D', v(-1.3, 3.1, 0.78)), 'parallelBar'),
    leaderTo(tag('반지름 막대 F·C', v(-1.4, 2.62, 0.78)), 'radiusBar'),
    leaderTo(tag('C·D 막대', v(-1.35, 2.05, 0.78)), 'linkCD'),
    leaderTo(tag('측면 레버', v(-1.4, 1.15, 0.78)), 'sideLever'),
    leaderTo(tag('십자머리 E', v(1.65, 3.1, 0.78)), 'crossHead'),
    leaderTo(tag('피스톤 막대', v(1.75, 2.62, 0.78)), 'pistonRod'),
    leaderTo(tag('측면 막대', v(1.75, 1.4, 0.78)), 'sideRod'),
    leaderTo(tag('실린더', v(1.75, 0.85, 0.78)), 'cylinder')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State332 = state332(0);
  const apply = (): void => {
    st = state332(t);
    const rot = Math.atan2(st.u[1], st.u[0]) - Math.PI / 2;
    sideLever.rotation.z = st.phi;
    pinP1.position.set(st.P1[0], st.P1[1], 0);
    pinP2.position.set(st.P2[0], st.P2[1], 0);
    pinC.position.set(st.C[0], st.C[1], 0);
    pinD.position.set(st.D[0], st.D[1], 0);
    crossPin.position.set(XC, st.E[1], 0);
    linkCD.position.set(st.P1[0], st.P1[1], 0);
    linkCD.rotation.z = rot;
    sideRod.position.set(st.P2[0], st.P2[1], 0);
    sideRod.rotation.z = rot;
    radiusBar.position.set(FX, FY, 0);
    radiusBar.rotation.z = Math.atan2(st.C[1] - FY, st.C[0] - FX);
    parallelBar.position.set(st.D[0], st.D[1], 0);
    parallelBar.rotation.z = st.phi;
    const ey = st.E[1];
    crossHead.position.set(XC, ey, ZC);
    pistonRod.position.set(XC, ey - 1.492, ZC);
    piston.position.set(XC, ey - 1.57, ZC);
    const vy = state332(t + 0.01).E[1] - state332(t - 0.01).E[1];
    arrows.position.set(1.05, ey, 0.7);
    arrows.rotation.z = vy >= 0 ? 0 : Math.PI;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.05, 1.72, 6.3], target: [0.05, 1.72, 0] },
    notes: () => [
      { label: '레버 각', value: ((st.phi * 180) / Math.PI).toFixed(1) + '°' },
      { label: '십자머리 높이', value: st.E[1].toFixed(3) },
      { label: '링크 점 E 의 곧은 선 편차', value: (st.delta * 1000).toFixed(3) + ' /1000 (편차 폭 0.025/1000)' },
      { label: '판화 비율이면', value: '편차 폭 3.0/1000 — AP1 을 0.80 에서 0.893 으로 맞춤' },
      { label: '원리', value: '레버와 반지름 막대가 반대쪽에서 흔들려 C·D 막대 위 한 점이 곧게 움직이고, 평행사변형이 그 움직임을 k = 2.016 만큼 키워 십자머리 E 에 옮긴다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
