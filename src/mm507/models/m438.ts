// 438 바커의 반동 물레방아 — 홈통의 물이 깔때기 → 속 빈 축 → 가로 팔 끝 구멍으로 뿜어 나오고, 그 반작용으로 팔이 반대쪽(위에서 보아 시계)으로 돈다.
// 팔 각 θ = 0.4·π·t 하나만 시간표, 물 입자는 t 의 닫힌 식. 설계표 docs/mm507-sheets/438.md · 키트 kit/k438.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { castIron, copper, ghost, glass, glow, wood } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, tubeProfile } from '../../models/parts/geom';
import { K438, arrow438, phi438, state438, type State438 } from '../kit/k438';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const { AX, AZ, ARM_Y, ARM_R, NOZ_L } = K438;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 축선 (AX, AZ) 에 세운 회전체(세계 좌표) */
function atAxis(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.translate(AX, 0, AZ);
  return geo;
}

/** 원기둥(축 y)을 y0 ~ y1, 축선 위에 */
function cylAt(r: number, y0: number, y1: number, seg = 48): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, seg);
  g.translate(AX, (y0 + y1) / 2, AZ);
  return g;
}

export default function buildM438(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 물받이 통 · 통 물 · 받침 덩이(고정) ──
  const tub = mesh(atAxis(lathe(tubeProfile(0.5, 0.52, 0.18, 0.42), 64)), wood(0x9a7448));
  tub.name = 'tub';
  const tubFloor = mesh(cylAt(0.5, 0.18, 0.2, 64), wood(0x9a7448));
  tubFloor.name = 'tubFloor';
  const tubWater = mesh(cylAt(0.495, 0.202, 0.36, 64), glass(0x3a8fd8, 0.6));
  tubWater.name = 'tubWater';
  tubWater.castShadow = false;
  const pivotBlock = mesh(boxGeo(-0.53, -0.37, 0.2, 0.5, 0.2, 0.36), castIron());
  pivotBlock.name = 'pivotBlock';
  g.add(tub, tubFloor, tubWater, pivotBlock);

  // ── 도는 묶음(축선이 원점) ──
  const millGroup = new THREE.Group();
  millGroup.name = 'millGroup';
  millGroup.position.set(AX, 0, AZ);
  const cuMat = copper();

  const coneGeo = new THREE.ConeGeometry(0.065, 0.14, 24);
  coneGeo.rotateX(Math.PI);
  coneGeo.translate(0, 0.57, 0);
  const shaftCone = mesh(coneGeo, cuMat);
  shaftCone.name = 'shaftCone';
  const shaft = mesh(lathe(tubeProfile(0.05, 0.065, 0.64, 2.12), 48), ghost(0xc8874a, 0.6));
  shaft.name = 'shaft';
  shaft.castShadow = false;
  const funnel = mesh(lathe([[0.053, 2.12], [0.065, 2.12], [0.2, 2.46], [0.188, 2.46], [0.053, 2.12]], 64), cuMat);
  funnel.name = 'funnel';
  const armHubGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.06, 40);
  armHubGeo.translate(0, 0.95, 0);
  const armHub = mesh(armHubGeo, cuMat);
  armHub.name = 'armHub';
  millGroup.add(shaftCone, shaft, funnel, armHub);

  // 팔 넷 + 분사구 넷 + 화살표
  const jetArrows = new THREE.Group();
  jetArrows.name = 'jetArrows';
  const moveArrows = new THREE.Group();
  moveArrows.name = 'moveArrows';
  const up = v(0, 1, 0);
  for (let k = 0; k < 4; k++) {
    const ph = phi438(k);
    const rh = v(Math.sin(ph), 0, Math.cos(ph));
    const th = v(Math.cos(ph), 0, -Math.sin(ph));
    // 팔: 곧은 관(0.05 ~ 0.38) + 꺾임 구
    const pipe = new THREE.CylinderGeometry(0.025, 0.025, ARM_R - 0.05, 20);
    pipe.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, rh));
    pipe.translate(rh.x * (ARM_R + 0.05) * 0.5, ARM_Y, rh.z * (ARM_R + 0.05) * 0.5);
    const elbow = new THREE.SphereGeometry(0.03, 20, 14);
    elbow.translate(rh.x * ARM_R, ARM_Y, rh.z * ARM_R);
    const arm = mesh(merge([pipe, elbow]), cuMat);
    arm.name = `arm${k}`;
    // 분사구: 속이 보이는 관을 t̂ 쪽으로 눕힘
    const noz = mesh(lathe(tubeProfile(0.012, 0.022, 0, NOZ_L), 20), cuMat);
    noz.name = `nozzle${k}`;
    noz.quaternion.setFromUnitVectors(up, th);
    noz.position.set(rh.x * ARM_R, ARM_Y, rh.z * ARM_R);
    millGroup.add(arm, noz);

    const ja = arrow438(0.18, 0x2f7fd8);
    ja.position.set(ARM_R * rh.x + 0.1 * th.x, ARM_Y + 0.07, ARM_R * rh.z + 0.1 * th.z);
    ja.rotation.y = ph;
    jetArrows.add(ja);
    const ma = arrow438(0.16, 0xd8362f);
    ma.position.set(0.3 * rh.x, ARM_Y + 0.07, 0.3 * rh.z);
    ma.rotation.y = ph + Math.PI;
    moveArrows.add(ma);
  }
  millGroup.add(jetArrows, moveArrows);
  g.add(millGroup);

  // ── 축 속 물 · 깔때기 물(고정) ──
  const waterMat = glass(0x3a8fd8, 0.5);
  const shaftWater = mesh(cylAt(0.046, 0.66, 2.13, 32), waterMat);
  shaftWater.name = 'shaftWater';
  shaftWater.castShadow = false;
  const funnelWater = mesh(atAxis(lathe([[0, 2.13], [0.054, 2.13], [0.1215, 2.3], [0, 2.3]], 48)), waterMat);
  funnelWater.name = 'funnelWater';
  funnelWater.castShadow = false;
  g.add(shaftWater, funnelWater);

  // ── 고리 받침(한 메시) ──
  const bracket = mesh(
    merge([atAxis(lathe(tubeProfile(0.067, 0.1, 2.0, 2.04), 48)), boxGeo(-0.352, 0.17, 2.0, 2.04, 0.255, 0.305), boxGeo(0.14, 0.17, 1.8, 2.04, 0.24, 0.32)]),
    castIron()
  );
  bracket.name = 'bracket';
  g.add(bracket);

  // ── 벽 · 쐐기 ──
  const woodWall = wood(0x8a6a48);
  const wall = mesh(boxGeo(0.17, 0.29, 0.18, 2.8, -0.3, 0.62), woodWall);
  wall.name = 'wall';
  const wedgeGeo = extrude(shapeFrom([[0.17, 2.8], [0.29, 2.8], [0.29, 2.8593], [0.17, 2.8382]]), 0.2);
  wedgeGeo.translate(0, 0, 0.28);
  const wedge = mesh(wedgeGeo, woodWall);
  wedge.name = 'wedge';
  g.add(wall, wedge);

  // ── 홈통(10° 기울임) · 홈통 물 · 기둥 ──
  const LC = 2.2644;
  const chute = new THREE.Group();
  chute.name = 'chute';
  chute.position.set(-0.33, 2.75, 0);
  chute.rotation.z = 10 * DEG;
  const chuteMat = wood(0x7a5a3a);
  chute.add(
    mesh(boxGeo(0, LC, 0, 0.02, 0.18, 0.38), chuteMat),
    mesh(boxGeo(0, LC, 0.02, 0.1, 0.18, 0.2), chuteMat),
    mesh(boxGeo(0, LC, 0.02, 0.1, 0.36, 0.38), chuteMat),
    mesh(boxGeo(LC - 0.02, LC, 0.02, 0.1, 0.2, 0.36), chuteMat)
  );
  const chuteWater = mesh(boxGeo(0.002, LC - 0.022, 0.022, 0.05, 0.202, 0.358), waterMat);
  chuteWater.name = 'chuteWater';
  chuteWater.castShadow = false;
  chute.add(chuteWater);
  const chutePostGeo = extrude(shapeFrom([[1.7, 0.18], [1.8, 0.18], [1.8, 3.1256], [1.7, 3.1079]]), 0.1);
  chutePostGeo.translate(0, 0, 0.28);
  const chutePost = mesh(chutePostGeo, chuteMat);
  chutePost.name = 'chutePost';
  g.add(chute, chutePost);

  // ── 회전 화살표(축 둘레, 위에서 보아 시계) ──
  const rot = rotArrow(0.24, false);
  rot.name = 'rotArrow';
  rot.rotation.x = -Math.PI / 2;
  rot.position.set(AX, 1.25, AZ);
  g.add(rot);

  // ── 물 입자 52 ──
  const dotGeo = new THREE.SphereGeometry(0.02, 12, 8);
  const dotMat = glow(0xd8f2ff, 0.6);
  const mk = (parent: THREE.Object3D, n: number): THREE.Mesh[] => {
    const out: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const m = mesh(dotGeo, dotMat);
      m.name = 'waterDots';
      m.castShadow = false;
      out.push(m);
      parent.add(m);
    }
    return out;
  };
  const pourDots = mk(g, K438.N_POUR);
  const chuteDots = mk(chute, K438.N_CHUTE);
  const shaftDots = mk(g, K438.N_SHAFT);
  const sprayDots = mk(millGroup, 4 * K438.N_SPRAY);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('속 빈 축', v(-1.45, 1.55, 0.5)), 'shaft'),
    leaderTo(tag('깔때기', v(-1.4, 2.45, 0.5)), 'funnel'),
    leaderTo(tag('팔', v(-1.55, 0.95, 0.6)), 'arm2'),
    leaderTo(tag('분사구', v(0.75, 1.15, 0.7)), 'nozzle0'),
    leaderTo(tag('물받이 통', v(0.85, 0.4, 0.85)), 'tub'),
    leaderTo(tag('축 끝 받침', v(-1.4, 0.3, 0.6)), 'pivotBlock'),
    leaderTo(tag('고리 받침', v(0.95, 2.1, 0.6)), 'bracket'),
    leaderTo(tag('물 홈통', v(1.3, 2.75, 0.5)), 'chute'),
    leaderTo(tag('벽', v(0.75, 1.7, 0.7)), 'wall')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State438 = state438(0);
  const put = (ms: THREE.Mesh[], pts: [number, number, number][]): void => {
    ms.forEach((m, i) => { const p = pts[i]; if (p) m.position.set(p[0], p[1], p[2]); });
  };
  const apply = (): void => {
    st = state438(t);
    millGroup.rotation.y = -st.theta;
    put(pourDots, st.pour);
    put(chuteDots, st.chute);
    put(shaftDots, st.shaft);
    put(sprayDots, st.spray);
  };
  apply();

  return {
    group: g,
    view: { pos: [0.15, 2.6, 5.4], target: [0.15, 1.5, 0.28] },
    notes: () => [
      { label: '팔 각', value: ((((st.theta / DEG) % 360) + 360) % 360).toFixed(0) + '°' },
      { label: '물 뿜는 쪽', value: '위에서 보아 반시계(파란 화살표)' },
      { label: '팔이 도는 쪽', value: '위에서 보아 시계(빨간 화살표)' },
      { label: '메모', value: '홈통의 물이 깔때기로 떨어져 속 빈 축을 타고 내려가 가로 팔 끝 구멍으로 뿜어 나온다' },
      { label: '메모', value: '물이 한쪽으로 뿜어 나가면 그 반작용으로 팔은 반대쪽으로 밀려 돈다 — 회전 스프링클러와 같다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
