// 360 흔들림에서 연속 회전 — 빔 오른쪽 활 머리가 오르내리며 줄로 드럼(축에 헐겁게)을 돌리고, 드럼에 달린 폴이 축에 고정된 래칫 이를 밀어
// 플라이휠을 한 방향으로 돌린다. 되돌아올 때 드럼만 거꾸로 돌고 폴은 비탈을 딸깍 미끄러진다(되감기 추가 드럼을 되감음).
// 설계표 docs/mm507-sheets/360.md · 키트 kit/k360.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, arcPoints, displayStand, leaderTo, rotArrow, tag, weight } from '../kit';
import { ratchetWheel } from '../kit/gear6';
import { zRod, zTube } from '../kit/k336';
import { K360, beam360, drum360, flywheel360, pawl360, pawlPin360, post360, spring360, state360, type State360 } from '../kit/k360';
import { brass, castIron, paint, rubber, steel, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const P = K360.P;
const F = K360.F;
const ZM = 0.0375; // 주 줄·공 줄 z
const ZR = 0.1025; // 되감기 줄 z
const CORD_COLOR = 0x6b4a2a;

export default function buildM360(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 기둥 · 빔 핀 ──
  const post = mesh(post360(), wood(0x7a5a3a));
  post.name = 'post';
  g.add(post);
  const pinGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.193, 24);
  pinGeo.rotateX(Math.PI / 2);
  pinGeo.translate(0, 0, (-0.11 + 0.083) / 2);
  const pinHead = new THREE.CylinderGeometry(0.045, 0.045, 0.012, 32);
  pinHead.rotateX(Math.PI / 2);
  pinHead.translate(0, 0, 0.089);
  const beamPin = mesh(merge([pinGeo, pinHead]), steel());
  beamPin.name = 'beamPin';
  beamPin.position.set(P[0], P[1], 0);
  g.add(beamPin);

  // ── 흔들 빔 ──
  const beam = mesh(beam360(), wood(0xb08850));
  beam.name = 'beam';
  beam.position.set(P[0], P[1], 0);
  const lugGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.015, 16);
  lugGeo.rotateX(Math.PI / 2);
  for (const [nm, a] of [['lugR', 24], ['lugL', 156]] as const) {
    const lug = mesh(lugGeo.clone(), steel());
    lug.name = nm;
    lug.position.set(K360.RA * Math.cos(a * DEG), K360.RA * Math.sin(a * DEG), 0.0375);
    beam.add(lug);
  }
  g.add(beam);

  // ── 플라이휠 축 · 보스 · 칼라 · 너트 ──
  const flyShaft = mesh(merge([zRod(0.045, -0.3, 0.235, 0, 0.003), zRod(0.06, 0.211, 0.235, 0.002, 0.002), zRod(0.07, -0.115, -0.002, 0.002, 0.002)]), steel());
  flyShaft.name = 'flyShaft';
  flyShaft.position.set(F[0], F[1], 0);
  const boss = mesh(zTube(0.046, 0.1, -0.3, -0.22, 0.003), castIron());
  boss.name = 'shaftBoss';
  boss.position.set(F[0], F[1], 0);
  g.add(flyShaft, boss);

  // ── 플라이휠(노란 표시) ──
  const flywheel = mesh(flywheel360(), castIron());
  flywheel.name = 'flywheel';
  flywheel.position.set(F[0], F[1], 0);
  const mark = mesh(new THREE.BoxGeometry(0.08, 0.04, 0.01), paint(0xf2b619));
  mark.name = 'flywheelMark';
  mark.position.set(1.125 * Math.cos(Math.PI / 4) - 0.02, 1.125 * Math.sin(Math.PI / 4) - 0.02, -0.125);
  mark.rotation.z = Math.PI / 4;
  flywheel.add(mark);
  g.add(flywheel);

  // ── 드럼(헐겁게) + 감긴 줄 묶음 + 폴 ──
  const drum = mesh(drum360(), brass());
  drum.name = 'drum';
  drum.position.set(F[0], F[1], 0);
  const coilMat = rubber().clone();
  coilMat.color.set(CORD_COLOR);
  for (const [nm, z] of [['coilMain', ZM], ['coilRewind', ZR]] as const) {
    const coil = mesh(new THREE.TorusGeometry(K360.RD, 0.013, 10, 96), coilMat);
    coil.name = nm;
    coil.position.z = z;
    drum.add(coil);
  }
  const pawl = mesh(pawl360(), paint(0xc8553d));
  pawl.name = 'pawl';
  pawl.position.set(K360.PAWL_PIVOT[0], K360.PAWL_PIVOT[1], 0);
  const pivotPin = mesh(pawlPin360(), steel());
  pivotPin.name = 'pawlPin';
  pivotPin.position.copy(pawl.position);
  const spring = mesh(spring360(), steel());
  spring.name = 'pawlSpring';
  spring.position.copy(pawl.position);
  drum.add(pawl, pivotPin, spring);
  g.add(drum);

  // ── 래칫 바퀴(축에 고정) ──
  const ratchet = ratchetWheel(16, 0.25, 0.2, 0.06, 0.05);
  ratchet.name = 'ratchet';
  ratchet.position.set(F[0], F[1], 0.18);
  const ratchetBody = ratchet.children[0] as THREE.Mesh;
  ratchetBody.name = 'ratchetBody';
  ratchet.userData.outline = (() => {
    const out: [number, number][] = [];
    for (let k = 0; k < 16; k++) {
      const a = k * K360.Q;
      out.push([0.2 * Math.cos(a), 0.2 * Math.sin(a)], [0.25 * Math.cos(a), 0.25 * Math.sin(a)]);
    }
    return out;
  })();
  g.add(ratchet);

  // ── 줄 셋 · 공 · 되감기 추 ──
  const mainRope = new Rope(0.012);
  mainRope.group.name = 'mainCordRope';
  const ballRope = new Rope(0.01);
  ballRope.group.name = 'ballCordRope';
  const rewindRope = new Rope(0.008);
  rewindRope.group.name = 'rewindCordRope';
  g.add(mainRope.group, ballRope.group, rewindRope.group);

  const ball = mesh(new THREE.SphereGeometry(0.13, 32, 24), paint(0x2f6db5));
  ball.name = 'ball';
  const ballRing = mesh(new THREE.TorusGeometry(0.02, 0.006, 10, 24), steel());
  ballRing.name = 'ballRing';
  ballRing.position.y = 0.13; // 고리 중심 = 공 꼭대기, 고리 꼭대기 = 줄 끝
  ball.add(ballRing);
  g.add(ball);

  const wt = weight(0.12, 0.18);
  wt.name = 'rewindWeight';
  const wtRing = 0.18 / 2 + 0.12 * 0.1 + 0.12 * 0.16; // 추 중심 → 고리 꼭대기(줄 끝)
  g.add(wt);

  // ── 회전 화살표 · 이름표 ──
  const arrow = rotArrow(0.2, true);
  arrow.position.set(1.3, 2.3, 0);
  g.add(arrow);
  g.add(
    leaderTo(tag('흔들 빔', v(-1.2, 3.12, 0.3)), 'beam'),
    leaderTo(tag('드럼', v(1.4, 1.95, 0.3)), 'drum'),
    leaderTo(tag('래칫 바퀴', v(1.3, 1.2, 0.3)), 'ratchetBody'),
    leaderTo(tag('폴', v(0.02, 2.12, 0.3)), 'pawl'),
    leaderTo(tag('플라이휠', v(1.45, 0.55, 0.3)), 'flywheel'),
    leaderTo(tag('줄', v(1.3, 2.55, 0.3)), 'mainCord'),
    leaderTo(tag('공 손잡이', v(-1.75, 0.95, 0.3)), 'ball'),
    leaderTo(tag('되감기 추', v(0.05, 0.38, 0.3)), 'rewindWeight'),
    leaderTo(tag('기둥', v(-1.25, 0.45, 0.3)), 'post')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State360 = state360(0);
  const apply = (): void => {
    st = state360(t);
    beam.rotation.z = st.beta;
    drum.rotation.z = st.thetaD;
    flyShaft.rotation.z = st.thetaF;
    flywheel.rotation.z = st.thetaF;
    ratchet.rotation.z = st.thetaF;
    pawl.rotation.z = st.chi;

    // 주 줄: 빔 오른쪽 머리 원호(시계로) → 수직 → 드럼 오른쪽 접점
    const main = arcPoints(P, K360.RA, 24 * DEG + st.beta, 0, ZM);
    main.push(v(P[0] + K360.RA, F[1], ZM));
    mainRope.setPath(main);
    // 공 줄: 왼쪽 머리 원호(반시계로) → 수직 → 공 고리
    const bc = arcPoints(P, K360.RA, 156 * DEG + st.beta, Math.PI, ZM);
    bc.push(v(P[0] - K360.RA, st.yBall, ZM));
    ballRope.setPath(bc);
    ball.position.set(P[0] - K360.RA, st.yBall - 0.15, ZM);
    // 되감기 줄과 추
    rewindRope.setPath([v(P[0] + K360.RA, F[1], ZR), v(P[0] + K360.RA, st.yW, ZR)]);
    wt.position.set(P[0] + K360.RA, st.yW - wtRing, ZR);
  };
  apply();
  for (const [r, nm] of [[mainRope, 'mainCord'], [ballRope, 'ballCord'], [rewindRope, 'rewindCord']] as const) {
    const strand = r.group.children[0];
    if (strand) {
      strand.name = nm;
      const m = (strand as THREE.Mesh).material as THREE.MeshStandardMaterial;
      m.color.set(CORD_COLOR);
    }
  }

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0.2, 1.75, 6.4], target: [-0.15, 1.62, 0] },
    notes: () => [
      { label: '빔 각', value: deg(st.beta).toFixed(1) + '°' },
      { label: '드럼 − 래칫', value: deg(st.rho).toFixed(1) + '°' },
      { label: '폴', value: Math.abs(st.rho) < 1e-9 && st.tc <= K360.T1 ? '미는 중' : '미끄러짐' },
      { label: '플라이휠', value: '33.75 °/s, 늘 같은 방향' },
      { label: '메모', value: '빔 오른쪽 머리가 올라가면 줄이 드럼을 반시계로 돌리고, 드럼의 폴이 래칫 이를 밀어 플라이휠을 돌린다. 빔이 내려갈 때는 드럼만 거꾸로 돌고 폴은 이 위를 미끄러져(딸깍) 플라이휠은 계속 돈다' },
      { label: '메모', value: '빔이 되돌아올 때 드럼을 되감는 것이 판화에 없어 작은 추를 더했다. 플라이휠은 관성 계산 없이 일정한 빠르기로 두고, 빔 시간표를 폴이 미는 동안 드럼 빠르기와 같게 맞췄다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
