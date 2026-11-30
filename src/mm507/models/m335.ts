// 335 고정식 빔 기관 평행 운동 — 빔이 O 에서 ±11.5° 흔들면 빔 끝 E 는 호를 그리지만, 빔 O–P 와 반지름 막대 G–N 이
// 뒤 링크 위 한 점을 곧게 움직이고 평행사변형(E–P–N–M)이 k = 1.657 배로 키워 피스톤 점 M 을 곧은 선 위로 오르내린다.
// 빔 각만 일정 주기 왕복, 링크 자세는 원 교점 닫힌 식. 설계표 docs/mm507-sheets/335.md · 키트 kit/k335.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, shaftZ, tag } from '../kit';
import { markPin } from '../kit/mm';
import { bronze, brass, castIron, darkSteel, ghost, paint, steel } from '../../models/materials';
import { circlePath, lathe, merge, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';
import { zExt } from '../kit/k326';
import { pin332 } from '../kit/k332';
import { K335, beam335, dotMarks335, flatLink335, state335, type State335 } from '../kit/k335';

type V2 = [number, number];
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}
function turned(profile: V2[], mat: THREE.Material, name: string, x: number, z: number, segs = 64): THREE.Mesh {
  const m = mesh(lathe(profile, segs), mat);
  m.name = name;
  m.position.set(x, 0, z);
  return m;
}
/** +x 방향 납작 막대(z0~z1) */
function bar(len: number, halfW: number, eyeR: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const g = zExt(flatLink335(len, halfW, eyeR), z0, z1, 0.002);
  g.rotateZ(-Math.PI / 2);
  const m = mesh(g, mat);
  m.name = name;
  return m;
}

export default function buildM335(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const [OX, OY] = K335.O;
  const [GX, GY] = K335.G;
  const XL = K335.X_LINE;
  const ZC = 0.21;

  // ── 고정 축 둘: O(빔), G(반지름 막대) — 너트 뒷면이 막대 앞면과 0.002 ──
  const axleO = shaftZ(OX, OY, 0.116, 0.06);
  axleO.name = 'axleO';
  markPin(axleO, [0, 0, 0]);
  const axleG = shaftZ(GX, GY, 0.1265, 0.025);
  axleG.name = 'axleG';
  markPin(axleG, [0, 0, 0]);
  g.add(axleO, axleG);

  // ── 빔(밝은 회청) + 앞면 통 고리 ──
  const beam = mesh(zExt(beam335(), -0.06, 0.06, 0.008, 24), paint(0x7a8a96));
  beam.name = 'beam';
  beam.position.set(OX, OY, 0);
  const ringGeo = lathe(tubeProfile(0.14, 0.282, 0.058, 0.064), 48);
  ringGeo.rotateX(Math.PI / 2);
  const ring = mesh(ringGeo, darkSteel());
  ring.name = 'beamRing';
  beam.add(ring);
  g.add(beam);

  // ── 막대 넷(층: 반지름 막대 / 주·뒤 링크 / 평행 막대) ──
  const radiusRod = bar(1.605, 0.03, 0.05, 0.062, 0.102, steel(), 'radiusRod');
  const mainLink = bar(0.58, 0.03, 0.05, 0.104, 0.144, steel(), 'mainLink');
  const backLink = bar(0.58, 0.03, 0.05, 0.104, 0.144, steel(), 'backLink');
  const parallelBar = bar(0.694, 0.025, 0.045, 0.146, 0.186, brass(), 'parallelBar');
  g.add(radiusRod, mainLink, backLink, parallelBar);

  // ── 핀(원점 = 핀 축 (x, y)) ──
  const mkPin = (name: string, geo: THREE.BufferGeometry, spacer = false): THREE.Group => {
    const p = new THREE.Group();
    p.name = name;
    p.add(mesh(geo, steel()));
    if (spacer) {
      const sp = lathe(tubeProfile(0.025, 0.045, 0.058, 0.106), 28);
      sp.rotateX(Math.PI / 2);
      p.add(mesh(sp, steel()));
    }
    markPin(p, [0, 0, 0]);
    g.add(p);
    return p;
  };
  const pinE = mkPin('pinE', pin332(-0.075, 0.146, 0.161, [-0.075, -0.062]), true);
  const pinP = mkPin('pinP', pin332(-0.075, 0.146, 0.161, [-0.075, -0.062]), true);
  const pinN = mkPin('pinN', pin332(0.047, 0.188, 0.203, [0.047, 0.06]));
  const pinM = mkPin('pinM', pin332(0.104, 0.232, 0.247));

  // ── 피스톤 막대(눈 원판 + 둥근 막대 한 메시)·피스톤 ──
  const eyeShape = new THREE.Shape();
  eyeShape.absarc(0, 0, 0.045, 0, Math.PI * 2, false);
  eyeShape.holes.push(circlePath(0, 0, 0.027));
  const rodGeo = lathe(rodProfile(0.022, 0, 0.957, 0.004, 0), 32).translate(0, -0.992, 0);
  rodGeo.translate(0, 0, ZC);
  const pistonRod = mesh(merge([zExt(eyeShape, 0.188, 0.232, 0.002), rodGeo]), steel());
  pistonRod.name = 'pistonRod';
  g.add(pistonRod);
  const piston = mesh(lathe(rodProfile(0.168, 0, 0.06, 0.006, 0.006), 48), brass());
  piston.name = 'piston';
  g.add(piston);

  // ── 실린더(고정) ──
  const wall = mesh(lathe(tubeProfile(0.17, 0.2, 0.478, 1.322), 64), ghost(0x9fb4c8, 0.35));
  wall.name = 'cylinder';
  wall.position.set(XL, 0, ZC);
  g.add(wall);
  g.add(
    turned(tubeProfile(0.024, 0.24, 1.32, 1.4, 0.008), castIron(), 'cylTop', XL, ZC),
    turned(tubeProfile(0.024, 0.06, 1.398, 1.48, 0.006), bronze(), 'gland', XL, ZC, 48),
    turned(rodProfile(0.24, 0.4, 0.48, 0, 0.008), castIron(), 'cylBottom', XL, ZC),
    box(-0.69, -0.21, 0.18, 0.402, -0.01, 0.43, castIron(), 'cylStand')
  );

  // ── 빨간 점 표시 ──
  g.add(dotMarks335());

  // ── 이름표 일곱 ──
  g.add(
    leaderTo(tag('빔', v(1.2, 3.1, 0.35)), 'beam'),
    leaderTo(tag('주 링크', v(-1.35, 2.8, 0.35)), 'mainLink'),
    leaderTo(tag('뒤 링크', v(1.05, 1.95, 0.35)), 'backLink'),
    leaderTo(tag('평행 막대', v(1.0, 1.4, 0.35)), 'parallelBar'),
    leaderTo(tag('반지름 막대', v(-1.4, 1.45, 0.35)), 'radiusRod'),
    leaderTo(tag('피스톤 막대', v(0.85, 0.95, 0.35)), 'pistonRod'),
    leaderTo(tag('실린더', v(0.55, 0.45, 0.35)), 'cylinder')
  );

  let st: State335 = state335(0);
  const place = (o: THREE.Object3D, p: V2, q: V2): void => {
    o.position.set(p[0], p[1], 0);
    o.rotation.z = Math.atan2(q[1] - p[1], q[0] - p[0]);
  };
  const apply = (): void => {
    st = state335(t);
    beam.rotation.z = st.psi;
    pinE.position.set(st.E[0], st.E[1], 0);
    pinP.position.set(st.P[0], st.P[1], 0);
    pinN.position.set(st.N[0], st.N[1], 0);
    pinM.position.set(st.M[0], st.M[1], 0);
    place(radiusRod, [GX, GY], st.N);
    place(mainLink, st.E, st.M);
    place(backLink, st.P, st.N);
    place(parallelBar, st.M, st.N);
    pistonRod.position.set(XL, st.M[1], 0);
    piston.position.set(XL, st.M[1] - 1.05, ZC);
  };
  apply();

  return {
    group: g,
    view: { pos: [0.25, 1.7, 6.0], target: [0.25, 1.7, 0] },
    notes: () => [
      { label: '빔 각', value: ((st.psi * 180) / Math.PI).toFixed(1) + '°' },
      { label: '피스톤 점 높이', value: st.M[1].toFixed(3) },
      { label: '피스톤 점 곧은 선 편차', value: (st.delta * 1000).toFixed(2) + ' /1000 (편차 폭 0.29/1000)' },
      { label: '빔 끝 E 의 옆 흔들림', value: '폭 35/1000 — 링크가 이것을 0.29/1000 로 줄임' },
      { label: '판화 비율이면', value: '편차 폭 4.5/1000 — OP 를 1.147 에서 1.056 으로 맞춤' },
      { label: '원리', value: '빔 O–P 와 반지름 막대가 반대쪽에서 흔들려 뒤 링크 위 한 점이 곧게 움직이고, 평행사변형이 그 움직임을 k = 1.657 만큼 키워 피스톤 점 M 에 옮긴다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
