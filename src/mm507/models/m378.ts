// 378 진자 톱 — 세발 틀에 매단 진자가 ±8° 흔들리면 연결 막대가 톱 틀을 좌우로 밀고 당겨, 누운 통나무 홈 바닥을 톱니로 켠다.
// 톱 틀은 롤러로 가로대 위를 구르고, 가로대는 도르래 위로 넘어간 줄과 평형추로 무게를 맞춘다(홈 깊이 고정 — 줄·평형추는 멈춤).
// 설계표 docs/mm507-sheets/378.md · 부품·식은 kit/k378
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, displayStand, leaderTo, pulley, ropeAround, rotArrow, tag, weight } from '../kit';
import { K378, bob378, fork378, gantry378, linkRod378, log378, pendulumRod378, sawFrame378, state378, tripod378, type State378 } from '../kit/k378';
import { zRod, zTube } from '../kit/k336';
import { brass, steel, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const ROPE_COLOR = 0xe8d8a8;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
};

export default function buildM378(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const [px, py] = K378.P0;

  // ── 세발 틀 · 진자 축(축 머리·사이 관) ──
  const tripod = mesh(tripod378(), wood(0x6a4a2e));
  tripod.name = 'tripod';
  g.add(tripod);
  const axle = mesh(merge([zRod(0.03, 0.265, 0.5, 0, 0, 32), zRod(0.05, 0.48, 0.5, 0.004, 0.004, 32), zTube(0.03, 0.05, 0.34, 0.4, 0, 32)]), steel());
  axle.name = 'pivotAxle';
  axle.position.set(px, py, 0);
  g.add(axle);

  // ── 진자(축 둘레 θ) : 막대 · 추 · 핀 C ──
  const pendulumG = new THREE.Group();
  pendulumG.name = 'pendulumG';
  pendulumG.position.set(px, py, 0);
  const rod = mesh(pendulumRod378(), wood(0xb08a5a));
  rod.name = 'pendulumRod';
  const bob = mesh(bob378(), brass());
  bob.name = 'bob';
  const pinC = mesh(zRod(0.018, 0.41, 0.56, 0, 0.003, 24), steel());
  pinC.name = 'pendulumPin';
  pinC.position.set(0, -K378.RC, 0);
  pendulumG.add(rod, bob, pinC);
  g.add(pendulumG);

  // ── 연결 막대 ──
  const link = mesh(linkRod378(), steel());
  link.name = 'linkRod';
  g.add(link);

  // ── 문 모양 틀 · 도르래 갈래 · 도르래 둘 ──
  const gantry = mesh(gantry378(), wood(0x5a3e26));
  gantry.name = 'gantry';
  g.add(gantry);
  const forks = mesh(merge([fork378(-0.54), fork378(1.24)]), steel());
  forks.name = 'pulleyForks';
  g.add(forks);
  const pulleyL = pulley(K378.PULLEY_R, { grooved: true, width: 0.08, spokes: 4 });
  pulleyL.name = 'pulleyL';
  pulleyL.position.set(-0.54, 1.82, 0.3);
  const pulleyR = pulley(K378.PULLEY_R, { grooved: true, width: 0.08, spokes: 4 });
  pulleyR.name = 'pulleyR';
  pulleyR.position.set(1.24, 1.82, 0.3);
  g.add(pulleyL, pulleyR);

  // ── 가로대(멈춤) · 고리 둘 ──
  const crossbar = mesh(box(-0.45, 1.15, 1.46, 1.52, 0.27, 0.32), wood(0x8a6a44));
  crossbar.name = 'crossbar';
  g.add(crossbar);
  for (const [x, nm] of [[-0.41, 'L'], [1.11, 'R']] as const) {
    const ring = mesh(new THREE.TorusGeometry(0.025, 0.007, 10, 28), steel());
    ring.name = 'crossbarRing' + nm;
    ring.position.set(x, 1.552, 0.295);
    g.add(ring);
  }

  // ── 평형추 둘(멈춤) ──
  const cwL = weight(0.12, 0.2);
  cwL.name = 'counterweightL';
  cwL.position.set(-0.67, 1.0, 0.3);
  const cwR = weight(0.12, 0.2);
  cwR.name = 'counterweightR';
  cwR.position.set(1.37, 1.0, 0.3);
  g.add(cwL, cwR);

  // ── 줄 둘(밝은 삼베색, 멈춰 있어 한 번만 경로 설정) ──
  const ropeL = new Rope(0.012);
  ropeL.group.name = 'ropeL';
  ropeL.setPath(ropeAround({ p: [-0.41, 1.584], w: 0.3 }, [{ c: [-0.54, 1.82], r: K378.ROPE_C, ccw: true, w: 0.3 }], { p: [-0.67, 1.1312], w: 0.3 }));
  const ropeR = new Rope(0.012);
  ropeR.group.name = 'ropeR';
  ropeR.setPath(ropeAround({ p: [1.11, 1.584], w: 0.3 }, [{ c: [1.24, 1.82], r: K378.ROPE_C, ccw: false, w: 0.3 }], { p: [1.37, 1.1312], w: 0.3 }));
  for (const [r, nm] of [[ropeL, 'ropeLStrand'], [ropeR, 'ropeRStrand']] as const) {
    const strand = r.group.children[0] as THREE.Mesh | undefined;
    if (strand) {
      strand.name = nm;
      (strand.material as THREE.MeshStandardMaterial).color.set(ROPE_COLOR);
    }
    g.add(r.group);
  }

  // ── 톱 틀 그룹 · 통나무 ──
  const sawG = sawFrame378();
  g.add(sawG);
  const rollerL = sawG.getObjectByName('rollerL');
  const rollerR = sawG.getObjectByName('rollerR');
  g.add(log378());

  // ── 흔들림 화살표 · 이름표 6 ──
  const arrow = rotArrow(0.16, true);
  arrow.position.set(px, py, 0.56);
  g.add(arrow);
  g.add(
    leaderTo(tag('진자 추', v(-1.65, 0.28, 0.7)), 'bob'),
    leaderTo(tag('연결 막대', v(-0.75, 2.45, 0.5)), 'linkRod'),
    leaderTo(tag('톱 틀', v(0.5, 2.45, 0.5)), 'sawFrame'),
    leaderTo(tag('톱날', v(1.12, 0.5, 0.9)), 'sawBlade'),
    leaderTo(tag('통나무', v(-0.25, 0.05, 0.95)), 'log'),
    leaderTo(tag('평형추', v(1.62, 2.45, 0.5)), 'counterweightR')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State378 = state378(0);
  const apply = (): void => {
    st = state378(t);
    pendulumG.rotation.z = st.theta;
    sawG.position.x = st.Xs;
    const a = -st.d / K378.ROLLER_R;
    if (rollerL) rollerL.rotation.z = a;
    if (rollerR) rollerR.rotation.z = a;
    link.position.set((st.C[0] + st.S[0]) / 2, (st.C[1] + st.S[1]) / 2, 0);
    link.rotation.z = Math.atan2(st.S[1] - st.C[1], st.S[0] - st.C[0]);
  };
  apply();

  return {
    group: g,
    view: { pos: [0.3, 2.1, 5.7], target: [-0.15, 1.35, 0.3] },
    notes: () => [
      { label: '진자 흔들림', value: '±8°, 한 번 오가는 데 3.0 s' },
      { label: '톱 행정', value: '0.43(−0.218 ~ +0.214)' },
      { label: '톱 위치', value: st.d.toFixed(3) },
      { label: '메모', value: '세발 틀에 매단 무거운 진자가 흔들리면 연결 막대가 톱 틀을 좌우로 밀고 당겨, 누운 통나무를 일정한 행정으로 켠다. 진자의 관성이 톱질의 힘을 대신한다' },
      { label: '메모', value: '톱 틀은 롤러로 가로대 위를 구르고, 가로대는 도르래 위로 넘어간 줄과 평형추로 무게를 맞춘다. 홈이 깊어지며 톱이 천천히 내려가는 것은 너무 느려 홈 깊이를 고정해 보였다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
