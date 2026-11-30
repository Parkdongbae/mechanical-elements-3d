// 320 끝없는 사슬 보조 동력 — 큰 추 W 가 줄 d 로 가는 도르래 P 를 늘 당기므로, 줄 b 를 당겨 래칫 도르래 p 를 감는 동안에도 시계가 멈추지 않는다.
// 닫힌 줄 하나가 p → 작은 도르래 → P → 큰 도르래 → p 를 지나고, a·c 가 엇갈려 도르래를 앞뒤 두 층에 둔다.
// 설계표 docs/mm507-sheets/320.md · 부품·시간표는 kit/k320
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Belt, displayStand, leaderTo, pulley, rotArrow, shaftZ, tag } from '../kit';
import { K320, hangingPulley320, loop320, pawl320, ratchetPulley320, state320 } from '../kit/k320';
import { darkSteel } from '../../models/materials';
import { lathe, mesh, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const [PX, PY] = K320.CP_RATCHET;
const [GX, GY] = K320.CP_GO;
const DEG = 180 / Math.PI;

export default function buildM320(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ── p 축·P 축(고정) + 뒤 사이 관 ──
  const shaftP = shaftZ(PX, PY, 0.0555, 0.035);
  const tubeP = mesh(
    (() => {
      const geo = lathe(tubeProfile(0.036, 0.06, -0.2, -0.1515, 0), 36);
      geo.rotateX(Math.PI / 2);
      return geo;
    })(),
    darkSteel()
  );
  tubeP.position.set(PX, PY, 0);
  const shaftGo = shaftZ(GX, GY, 0.1835, 0.035);
  const tubeGo = mesh(
    (() => {
      const geo = lathe(tubeProfile(0.036, 0.06, -0.2, 0.0085, 0), 36);
      geo.rotateX(Math.PI / 2);
      return geo;
    })(),
    darkSteel()
  );
  tubeGo.position.set(GX, GY, 0);

  // ── p 그룹(도르래 + 래칫) ──
  const groupP = ratchetPulley320();
  groupP.position.set(PX, PY, K320.Z_BACK);

  // ── 걸쇠 팔·걸쇠(고정) ──
  const arm = pawl320();
  arm.position.set(PX, PY, 0);
  const pawl = arm.userData.pawl as THREE.Mesh;
  const pawlMat = pawl.material as THREE.MeshStandardMaterial;

  // ── P 그룹(가는 도르래 + 거친 면 점 둘) ──
  const groupGo = new THREE.Group();
  groupGo.position.set(GX, GY, K320.Z_FRONT);
  const pulleyGo = ratchetPulleyGo();
  groupGo.add(pulleyGo);
  const dotGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.004, 20);
  dotGeo.rotateX(Math.PI / 2);
  for (const a of [0, Math.PI]) {
    const dot = mesh(dotGeo.clone(), darkSteel());
    dot.position.set(0.25 * Math.cos(a), 0.25 * Math.sin(a), 0.051);
    groupGo.add(dot);
  }

  // ── 아래 도르래 둘(추 포함) ──
  const bigB = hangingPulley320(true);
  const smallB = hangingPulley320(false);
  const pulleyW = bigB.userData.pulley as THREE.Object3D;
  const pulleySmall = smallB.userData.pulley as THREE.Object3D;

  // ── 줄 ──
  const st0 = state320(0);
  const rope = new Belt(loop320(st0.Yw, st0.YW), { style: 'rope', closed: true, marks: 0, ropeR: 0.028 });
  rope.group.name = 'endlessRope';
  rope.group.children[0]!.name = 'ropeStrand';
  ((rope.group.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set(0xf4ecd8); // 밝은 크림색 — 나무 판·황동과 구분(사용자 지적)

  // ── 화살표 ──
  const arrowGo = rotArrow(0.26, false);
  arrowGo.position.set(GX, GY, 0.18);
  const arrowP = rotArrow(0.26, true);
  arrowP.position.set(PX, PY, 0.07);

  g.add(shaftP, tubeP, shaftGo, tubeGo, groupP, arm, groupGo, bigB, smallB, rope.group, arrowGo, arrowP);

  // ── 이름표 7개(이름표 표대로) ──
  g.add(
    leaderTo(tag('p 래칫', v(-1.4, 3.0, 0.3)), 'ratchetWheel'),
    leaderTo(tag('P 도르래', v(1.15, 3.0, 0.3)), 'pulleyP'),
    leaderTo(tag('걸쇠', v(-1.4, 2.5, 0.3)), 'clickPawl'),
    leaderTo(tag('사슬 b', v(-1.4, 2.05, 0.3)), 'ropeStrand'),
    leaderTo(tag('작은 추 w', v(-1.4, 1.05, 0.3)), 'weightSmall'),
    leaderTo(tag('큰 추 W', v(1.25, 0.7, 0.3)), 'weightW'),
    leaderTo(tag('사슬 d', v(1.25, 2.1, 0.3)), 'ropeStrand')
  );

  let t = 0;
  let st = st0;
  const pose = (): void => {
    st = state320(t);
    groupP.rotation.z = st.phip;
    groupGo.rotation.z = -st.phiP;
    bigB.position.set(K320.X_BIG, st.YW, 0);
    smallB.position.set(K320.X_SMALL, st.Yw, 0);
    pulleyW.rotation.z = -st.phiW;
    pulleySmall.rotation.z = st.phiw;
    pawl.rotation.z = st.sigma * (Math.PI / 180);
    pawlMat.emissive.setHex(st.winding ? 0xb36b00 : 0x000000);
    arrowP.visible = st.winding;
    rope.setPath(loop320(st.Yw, st.YW));
  };
  pose();

  return {
    group: g,
    view: { pos: [-0.1, 1.78, 4.4], target: [-0.1, 1.78, 0] },
    notes: () => [
      { label: '단계', value: st.winding ? 'b 를 당겨 감는 중' : '가는 중' },
      { label: '가는 도르래 P', value: (st.phiP * DEG).toFixed(1) + '° (멈추지 않음)' },
      { label: '래칫 도르래 p', value: (st.phip * DEG).toFixed(1) + '°' },
      { label: '큰 추 W 높이', value: st.YW.toFixed(3) },
      { label: 'd 가닥 당김', value: '큰 추의 절반 — 감는 동안에도 그대로' },
      { label: '메모', value: 'b 를 당기면 p 가 걸쇠 밑에서 헛돌고 큰 추는 c 쪽으로 올라간다. 큰 추는 늘 d 로 가는 도르래 P 를 누르므로 시계가 멈추지 않는다' },
      { label: '메모', value: '엇갈리는 가닥 a·c 가 부딪치지 않게 도르래를 앞뒤 두 층에 두었다. 가는 바퀴·치는 바퀴 본체는 그리지 않았다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      pose();
    }
  };
}

function ratchetPulleyGo(): THREE.Group {
  const p = pulley(0.3, { width: 0.1, spokes: 4, hub: 0.035 });
  p.name = 'pulleyP';
  return p;
}
