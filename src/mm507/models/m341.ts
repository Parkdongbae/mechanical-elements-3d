// 341 메뚜기 빔 기관 — 빔 한 끝이 아래에서 서 있는 흔들 기둥 A 꼭대기에 매달려 앞뒤로 흔들리고, 벽에 매단 반지름 막대 B 가 빔 가운데 Q 를 잡아
// 피스톤 막대 끝 E 가 곧은 세로선을 따라 오르내린다. 크랭크 각만 시간표, 나머지는 닫힌 식. 설계표 docs/mm507-sheets/341.md · 키트 kit/k341.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { markPin } from '../kit/mm';
import { brass, bronze, castIron, darkSteel, ghost, paint, steel } from '../../models/materials';
import { circlePath, lathe, merge, mesh, rodProfile, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { zExt, zRod, zTube } from '../kit/k336';
import { K341, beam341, link341, pin341, stand341, state341, type State341 } from '../kit/k341';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

export default function buildM341(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const frameMat = paint(0x5b6e7a);
  const [OX, OY] = K341.O;
  const [AX, AY] = K341.A0;
  const [CX, CY] = K341.C;

  // ── 벽(고정): 앞면은 0.255 — 받침판 앞면(0.26)과 같은 높이가 되지 않게 ──
  const wall = mesh(boxGeo(-1.95, -1.78, 2.4, 3.2, -0.3, 0.255), paint(0x8c7b6b));
  wall.name = 'wall';
  g.add(wall);
  for (const y of [2.6, 2.8, 3.0]) {
    const groove = mesh(boxGeo(-0.085, 0.085, -0.006, 0.006, 0.254, 0.258), darkSteel());
    groove.position.set(-1.865, y, 0);
    groove.rotation.z = -30 * DEG;
    g.add(groove);
  }

  // ── 벽 받침판(고정) + O 핀 ──
  const bk: V2[] = [[-1.8, 2.83]];
  for (let i = 0; i <= 12; i++) {
    const a = (-90 + 15 * i) * DEG;
    bk.push([OX + 0.12 * Math.cos(a), OY + 0.12 * Math.sin(a)]);
  }
  bk.push([-1.8, 3.07]);
  const bkShape = shapeFrom(bk);
  bkShape.holes.push(circlePath(OX, OY, 0.032));
  const oBracket = mesh(zExt(bkShape, 0.14, 0.26), frameMat);
  oBracket.name = 'oBracket';
  g.add(oBracket);
  const oPin = pin341(0.14, 0.335, [[0.26, 0.27]]);
  oPin.name = 'oPin';
  oPin.position.set(OX, OY, 0);
  markPin(oPin, [0, 0, 0]);
  g.add(oPin);

  // ── 크랭크 받침·기둥 받침(고정) + A0 핀 ──
  const crankStand = mesh(zExt(stand341(CX, CY, -0.4, 0.08, 0.12, 0.052), -0.08, 0.08), frameMat);
  crankStand.name = 'crankStand';
  const pillarStand = mesh(zExt(stand341(AX, AY, 0.8, 1.23, 0.12, 0.032), -0.08, 0.08), frameMat);
  pillarStand.name = 'pillarStand';
  g.add(crankStand, pillarStand);
  const pinA0 = pin341(-0.08, 0.195, [[0.08, 0.11]]);
  pinA0.name = 'pinA0';
  pinA0.position.set(AX, AY, 0);
  markPin(pinA0, [0, 0, 0]);
  g.add(pinA0);

  // ── 크랭크 묶음 ──
  const crankShaft = new THREE.Group();
  crankShaft.name = 'crankShaft';
  crankShaft.position.set(CX, CY, 0);
  const crankAxle = mesh(merge([zRod(0.05, -0.098, 0.084, 0, 0, 40), zTube(0.048, 0.08, -0.1, -0.08, 0, 40), zTube(0.048, 0.08, 0.08, 0.084, 0, 40)]), steel());
  crankAxle.name = 'crankAxle';
  const hubC = new THREE.Shape();
  hubC.absarc(0, 0, 0.08, 0, Math.PI * 2, false);
  const endC = new THREE.Shape();
  endC.absarc(0.22, 0, 0.06, 0, Math.PI * 2, false);
  const crankArm = mesh(merge([zExt(stadiumShape(0, 0, 0.22, 0, 0.05), 0.084, 0.124, 0, 32), zExt(hubC, 0.086, 0.122, 0, 40), zExt(endC, 0.086, 0.122, 0, 40)]), steel());
  crankArm.name = 'crankArm';
  const crankPin = pin341(0.12, 0.195, [[0.124, 0.13]]);
  crankPin.name = 'crankPin';
  crankPin.position.set(K341.CRANK_R, 0, 0);
  markPin(crankPin, [0, 0, 0]);
  crankShaft.add(crankAxle, crankArm, crankPin);
  markPin(crankShaft, [0, 0, 0]);
  g.add(crankShaft);

  // ── 연결 막대 · 반지름 막대 B · 기둥 A ──
  const conRod = mesh(zExt(link341(K341.ROD_L, 0.08, 0.065), 0.13, 0.17), steel());
  conRod.name = 'conRod';
  const radiusB = mesh(zExt(link341(K341.B_L, 0.08, 0.06), 0.27, 0.31), brass());
  radiusB.name = 'radiusB';
  radiusB.position.set(OX, OY, 0);
  const pillarA = mesh(zExt(link341(K341.PILLAR_L, 0.1, 0.07), 0.11, 0.17), steel());
  pillarA.name = 'pillarA';
  pillarA.position.set(AX, AY, 0);
  g.add(conRod, radiusB, pillarA);

  // ── 빔 묶음 ──
  const beamGroup = new THREE.Group();
  beamGroup.name = 'beamGroup';
  const beam = mesh(beam341(), bronze());
  beam.name = 'beam';
  beamGroup.add(beam);
  g.add(beamGroup);

  // ── 핀 E·Q·R ──
  const pinE = pin341(0.06, 0.285, [[0.14, 0.18]]);
  pinE.name = 'pinE';
  const pinQ = pin341(0.13, 0.335, [[0.17, 0.18], [0.26, 0.27]]);
  pinQ.name = 'pinQ';
  const pinR = pin341(0.11, 0.285, [[0.17, 0.18]]);
  pinR.name = 'pinR';
  for (const p of [pinE, pinQ, pinR]) {
    markPin(p, [0, 0, 0]);
    g.add(p);
  }

  // ── 십자머리 · 피스톤 막대 · 피스톤 ──
  const chShape = shapeFrom([[-0.06, -0.08], [0.06, -0.08], [0.06, 0.06], [-0.06, 0.06]]);
  chShape.holes.push(circlePath(0, 0, 0.032));
  const crossHead = mesh(zExt(chShape, 0.06, 0.14), steel());
  crossHead.name = 'crossHead';
  const pistonRod = mesh(lathe(rodProfile(0.035, -1.22, 0), 32), steel());
  pistonRod.name = 'pistonRod';
  const piston = mesh(lathe(rodProfile(0.268, -0.08, 0, 0.006, 0.006), 64), brass());
  piston.name = 'piston';
  g.add(crossHead, pistonRod, piston);

  // ── 실린더(고정, 축 (−1.45, ·, 0.10)) ──
  const cyl = new THREE.Group();
  cyl.position.set(OX, 0, K341.ZC);
  const cylWall = mesh(lathe(tubeProfile(0.27, 0.3, 0.24, 1.52), 64), ghost(0x9fb4c8, 0.35));
  cylWall.castShadow = false;
  cylWall.name = 'cylinder';
  const cylBottom = mesh(lathe(rodProfile(0.33, 0.18, 0.24, 0, 0.008), 64), castIron());
  cylBottom.name = 'cylBottom';
  const cylTop = mesh(lathe(tubeProfile(0.037, 0.33, 1.52, 1.58, 0.008), 64), castIron());
  cylTop.name = 'cylTop';
  const gland = mesh(lathe(tubeProfile(0.037, 0.07, 1.58, 1.7, 0.006), 48), bronze());
  gland.name = 'gland';
  cyl.add(cylWall, cylBottom, cylTop, gland);
  g.add(cyl);

  // ── 회전 화살표 ──
  const arrow = rotArrow(0.16, true);
  arrow.position.set(0.25, 0.56, 0.25);
  g.add(arrow);

  // ── 이름표 일곱(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('빔', v(0.4, 3.3, 0.7)), 'beam'),
    leaderTo(tag('흔들 기둥 A', v(1.55, 2.1, 0.7)), 'pillarA'),
    leaderTo(tag('반지름 막대 B', v(-1.0, 3.35, 0.7)), 'radiusB'),
    leaderTo(tag('연결 막대', v(0.45, 1.25, 0.7)), 'conRod'),
    leaderTo(tag('크랭크', v(0.7, 0.45, 0.7)), 'crankArm'),
    leaderTo(tag('실린더', v(-0.7, 0.75, 0.7)), 'cylinder'),
    leaderTo(tag('피스톤 막대', v(-0.75, 1.9, 0.7)), 'pistonRod')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State341 = state341(0);
  const apply = (): void => {
    st = state341(t);
    const { theta, P, Q, E, R, phi, alpha, beta, psi } = st;
    crankShaft.rotation.z = theta;
    conRod.position.set(P[0], P[1], 0);
    conRod.rotation.z = beta;
    beamGroup.position.set(OX, E[1], 0);
    beamGroup.rotation.z = phi;
    radiusB.rotation.z = alpha;
    pillarA.rotation.z = psi;
    pinE.position.set(E[0], E[1], 0);
    pinQ.position.set(Q[0], Q[1], 0);
    pinR.position.set(R[0], R[1], 0);
    crossHead.position.set(OX, E[1], 0);
    pistonRod.position.set(OX, E[1] - 0.08, K341.ZC);
    piston.position.set(OX, E[1] - 1.3, K341.ZC);
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.1, 1.8, 5.9], target: [-0.1, 1.7, 0.1] },
    notes: () => [
      { label: '크랭크 각', value: (((st.theta / DEG) % 360 + 360) % 360).toFixed(0) + '°' },
      { label: '피스톤 막대 끝 높이', value: st.E[1].toFixed(3) },
      { label: '빔 기울기', value: (st.phi / DEG).toFixed(1) + '°' },
      { label: '흔들 기둥 기울기', value: (90 - st.psi / DEG).toFixed(1) + '°' },
      { label: '원리', value: '빔 한 끝은 흔들 기둥 A 꼭대기에 매달려 앞뒤로 흔들리고, 반지름 막대 B 가 빔 가운데를 잡아 피스톤 막대 끝 E 가 곧은 세로선을 따라 오르내린다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
