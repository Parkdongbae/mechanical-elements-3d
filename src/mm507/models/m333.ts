// 333 특수한 평행 운동 — 스콧 러셀(메뚜기) 직선 기구. 빔 각 β 하나로 모든 자세가 정해지고(state333),
// 빔 왼쪽 끝 L 이 고정 축 G1 위 세로선을 따라 곧게 오르내린다. 설계표 docs/mm507-sheets/333.md 그대로.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, shaftZ, tag } from '../kit';
import { K333, beam333, flatLink333, state333, zExt, zRod, zTube, type State333 } from '../kit/k333';
import { bronze, brass, castIron, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, lathe, merge, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = 180 / Math.PI;

/** 축 몸통 메시에 이름 — 위치 원점이 축 (x, y, 0)에 오도록 몸통 지오메트리의 z 이동을 지오메트리로 옮긴다(검사가 이름의 세계 위치를 씀) */
function nameBody(shaft: THREE.Group, name: string): void {
  const body = shaft.children[0] as THREE.Mesh;
  body.geometry.translate(0, 0, body.position.z);
  body.position.z = 0;
  body.name = name;
}

export default function buildM333(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const [g1x, g1y] = K333.G1;
  const [g2x, g2y] = K333.G2;

  // ── 고정 축 G1·G2 (뒤판 보스에서 나온 축, 끝 너트가 막대를 앞에서 막음) ──
  // shaftZ 의 너트는 z1 −0.9r ~ z1 에 앉으므로 z1 = 너트 앞면(설계표 너트 z 범위 0.040~0.067 / 0.082~0.109)
  const axleG1 = shaftZ(g1x, g1y, 0.067, 0.03);
  nameBody(axleG1, 'axleG1');
  const axleG2 = shaftZ(g2x, g2y, 0.109, 0.03);
  nameBody(axleG2, 'axleG2');
  g.add(axleG1, axleG2);

  // ── 납작 막대 넷 ──
  const link = (name: string, len: number, hw: number, eye: number, h0: number, h1: number, z0: number, z1: number, mat: THREE.Material): THREE.Mesh => {
    const m = mesh(zExt(flatLink333(len, hw, eye, h0, h1), z0, z1, 0.004), mat);
    m.name = name;
    g.add(m);
    return m;
  };
  const radiusLink = link('radiusLink', 1.1, 0.035, 0.05, 0.032, 0.027, 0, 0.04, steel()); // G1 → B
  const paraLower = link('paraLower', 1.1, 0.03, 0.045, 0.027, 0.032, 0, 0.04, brass()); // M2 → G2
  const rockerR = link('rockerR', 0.85, 0.035, 0.05, 0.032, 0.027, 0.042, 0.082, steel()); // G2 → R
  const paraLink = link('paraLink', 0.85, 0.03, 0.045, 0.027, 0.027, 0.042, 0.082, brass()); // B → M2
  // 세로 링크 가운데 장식 고리(판화의 가운데 핀 자리 — 관절 아님)
  const collar = mesh(zRod(0.045, 0.036, 0.088, 0.003, 0.003), darkSteel());
  collar.name = 'paraCollar';
  collar.position.set(0.425, 0, 0);
  paraLink.add(collar);

  // ── 빔 ──
  const beam = mesh(zExt(beam333(), 0.084, 0.144, 0.008), paint(0x7a8a96));
  beam.name = 'beam';
  const ring = mesh(zTube(0.06, 0.13, 0.143, 0.148, 0.002), darkSteel()); // 앞면 통 고리 표시
  ring.name = 'beamRing';
  beam.add(ring);
  g.add(beam);

  // ── 핀 (반지름 0.025, 머리 반지름 0.04 두께 0.015) — 몸통은 머리 속으로 0.002 파고듦 ──
  const pin = (name: string, x: number, y: number, zb0: number, zb1: number, hf0: number, hb1: number): THREE.Group => {
    const p = new THREE.Group();
    p.name = name;
    p.position.set(x, y, 0);
    const body = mesh(zRod(0.025, zb0 - 0.002, zb1 + 0.002), steel());
    const headF = mesh(zRod(0.04, hf0, hf0 + 0.015, 0.002, 0.002), steel());
    const headB = mesh(zRod(0.04, hb1 - 0.015, hb1, 0.002, 0.002), steel());
    p.add(body, headF, headB);
    g.add(p);
    return p;
  };
  const pinB = pin('pinB', 0, 0, 0, 0.144, 0.146, 0);
  const pinR = pin('pinR', 0, 0, 0.042, 0.144, 0.146, 0.042);
  const pinL = pin('pinL', 0, 0, 0.084, 0.186, 0.188, 0.084);
  const pinM2 = pin('pinM2', 0, 0, 0, 0.082, 0.084, 0);

  // ── 곧은 막대(핀 L 에 꿰임) + 안내 부시·받침 + 곧은 선 표시 ──
  const rodGeo = lathe(rodProfile(0.02, -K333.ROD_LEN, -0.045, 0.004, 0), 24);
  rodGeo.translate(0, 0, 0.166);
  const eyeShape = new THREE.Shape();
  eyeShape.absarc(0, 0, 0.045, 0, Math.PI * 2, false);
  eyeShape.holes.push(circlePath(0, 0, 0.027));
  const straightRod = mesh(merge([rodGeo, zExt(eyeShape, 0.146, 0.186, 0.003)]), steel());
  straightRod.name = 'straightRod';
  g.add(straightRod);

  const rodBush = mesh(lathe(tubeProfile(0.022, 0.05, 1.42, 1.56, 0.003), 40), bronze());
  rodBush.name = 'rodBush';
  rodBush.position.set(K333.X_LINE, 0, 0.166);
  g.add(rodBush);
  const bracket = mesh(new THREE.BoxGeometry(0.07, 0.08, 0.422), castIron()); // z −0.30 ~ 0.122
  bracket.name = 'bushBracket';
  bracket.position.set(K333.X_LINE, 1.49, (-0.3 + 0.122) / 2);
  g.add(bracket);
  const trackLine = mesh(new THREE.BoxGeometry(0.008, 1.75, 0.009), paint(0xd8362f)); // z −0.301 ~ −0.292
  trackLine.name = 'trackLine';
  trackLine.position.set(K333.X_LINE, (0.7 + 2.45) / 2, (-0.301 - 0.292) / 2);
  g.add(trackLine);

  // ── 이름표 일곱(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('빔', v(0.75, 2.3, 0.35)), 'beam'),
    leaderTo(tag('곧은 막대', v(-1.85, 2.2, 0.35)), 'straightRod'),
    leaderTo(tag('안내 부시', v(-1.85, 1.5, 0.35)), 'rodBush'),
    leaderTo(tag('고정 축', v(-1.85, 0.92, 0.35)), 'axleG1'),
    leaderTo(tag('반지름 막대', v(-0.85, 0.42, 0.35)), 'radiusLink'),
    leaderTo(tag('흔들 막대', v(1.6, 1.1, 0.35)), 'rockerR'),
    leaderTo(tag('평행 링크', v(1.5, 0.4, 0.35)), 'paraLower')
  );

  const place = (m: THREE.Object3D, a: [number, number], b: [number, number]): void => {
    m.position.set(a[0], a[1], 0);
    m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
  };
  let st: State333 = state333(0);
  const apply = (): void => {
    st = state333(t);
    beam.position.set(st.B[0], st.B[1], 0);
    beam.rotation.z = -st.beta;
    place(radiusLink, K333.G1, st.B);
    place(paraLower, st.M2, K333.G2);
    place(rockerR, K333.G2, st.R);
    place(paraLink, st.B, st.M2);
    pinB.position.set(st.B[0], st.B[1], 0);
    pinR.position.set(st.R[0], st.R[1], 0);
    pinL.position.set(st.L[0], st.L[1], 0);
    pinM2.position.set(st.M2[0], st.M2[1], 0);
    straightRod.position.set(K333.X_LINE, st.L[1], 0);
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.1, 1.45, 5.7], target: [-0.1, 1.45, 0] },
    notes: () => [
      { label: '빔 각', value: (st.beta * DEG).toFixed(1) + '°' },
      { label: '막대 끝 높이', value: st.L[1].toFixed(3) },
      { label: '링크 점 L 의 곧은 선 편차', value: (st.delta * 1000).toFixed(2) + ' /1000 (가장 클 때 0.85/1000, 폭 1.7/1000)' },
      { label: '판화 비율이면', value: '편차 폭 9.3/1000 — 흔들 막대 축을 옮겨 1.7/1000 로 줄임' },
      { label: '원리', value: '반지름 막대·빔 반쪽 둘의 길이가 같아, 빔 오른쪽 끝이 가로로 움직이면 왼쪽 끝은 고정 축 위 세로선을 따라 곧게 움직인다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
