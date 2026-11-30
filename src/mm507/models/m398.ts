// 398 삼각 캠으로 간헐 회전 — 왼쪽 원판 C(구동)의 세 잎 홈이 롤러를 밀고 당겨 미끄럼 틀이 좌우로 오가고,
// 연결 막대가 오른쪽 바퀴의 크랭크를 돌린다. 홈 가장 안쪽 20° 는 캠 중심 원호라 그동안 틀·바퀴가 쉰다.
// 설계표 docs/mm507-sheets/398.md · 키트 kit/k398.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { K398, box398, camGroove398, slider398, state398, zCyl, type State398 } from '../kit/k398';
import { castIron, darkSteel, brass, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, stadiumShape, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const [KX, KY] = K398.K;
const [MX, MY] = K398.M;

/** 원판(반지름 r, z0~z1, 구멍 0.047, 선택 구멍들) */
function disc(r: number, z0: number, z1: number, holes: THREE.Path[] = []): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0, Math.PI * 2, false);
  s.holes.push(circlePath(0, 0, 0.047));
  for (const h of holes) s.holes.push(h);
  const geo = extrude(s, z1 - z0, 0, 96);
  geo.translate(0, 0, (z0 + z1) / 2);
  return geo;
}

export default function buildM398(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 축 둘(뒤판에서 나옴) ──
  const camAxle = shaftZ(KX, KY, 0.12, 0.045);
  (camAxle.children[0] as THREE.Mesh).name = 'camAxle';
  const wheelAxle = shaftZ(MX, MY, 0.1, 0.045);
  (wheelAxle.children[0] as THREE.Mesh).name = 'wheelAxle';
  g.add(camAxle, wheelAxle);

  // ── 캠 묶음 ──
  const camG = new THREE.Group();
  camG.name = 'camGroup';
  camG.position.set(KX, KY, 0);
  const camDisc = mesh(disc(0.62, 0, 0.04), steel());
  camDisc.name = 'camDisc';
  const hubGeo = lathe(tubeProfile(0.048, 0.08, 0.002, 0.08), 48);
  hubGeo.rotateX(Math.PI / 2);
  const hub = mesh(hubGeo, darkSteel());
  hub.name = 'camHub';
  const camMark = mesh(box398(-0.05, 0.05, 0.575, 0.605, 0.039, 0.045), paint(0xf2b619));
  camMark.name = 'camMark';
  const groove = camGroove398();
  camG.add(camDisc, hub, camMark, groove);
  g.add(camG);

  // ── 미끄럼 틀 묶음 ──
  const slider = slider398();
  g.add(slider);

  // ── 안내 막대 둘 + 뒤 받침 넷(고정) ──
  const guide = mesh(
    merge([
      box398(-0.62, 0.1, 1.712, 1.76, -0.02, 0.14),
      box398(-0.62, 0.1, 1.44, 1.488, -0.02, 0.14),
      box398(-0.62, -0.54, 1.712, 1.76, -0.3, -0.018),
      box398(0.02, 0.1, 1.712, 1.76, -0.3, -0.018),
      box398(-0.62, -0.54, 1.44, 1.488, -0.3, -0.018),
      box398(0.02, 0.1, 1.44, 1.488, -0.3, -0.018)
    ]),
    castIron()
  );
  guide.name = 'guideBars';
  g.add(guide);

  // ── 연결 막대(길이 1.10 고정 — 왼끝 (0,0), 오른끝 (1.10, 0) 로 만들어 매번 놓는다) ──
  const rodShape = stadiumShape(0, 0, K398.LL, 0, 0.03);
  rodShape.holes.push(circlePath(0, 0, 0.027), circlePath(K398.LL, 0, 0.027));
  const rodGeo = extrude(rodShape, 0.03, 0, 32);
  rodGeo.translate(0, 0, 0.125);
  const conRod = mesh(rodGeo, steel());
  conRod.name = 'conRod';
  g.add(conRod);

  // ── 바퀴 묶음 ──
  const wheelG = new THREE.Group();
  wheelG.name = 'wheelGroup';
  wheelG.position.set(MX, MY, 0);
  const windows: THREE.Path[] = [];
  for (let j = 0; j < 5; j++) windows.push(annularSector(0.24, 0.58, (72 * j + 10) * DEG, (72 * j + 62) * DEG));
  const wheelMat = paint(0x5a8f4a);
  const wheel = mesh(disc(0.7, -0.08, -0.02, windows), wheelMat);
  wheel.name = 'wheel';
  const wheelMark = mesh(box398(-0.05, 0.05, 0.625, 0.655, -0.021, -0.015), paint(0xf2b619));
  wheelMark.name = 'wheelMark';
  const armShape = stadiumShape(0, 0, K398.RC, 0, 0.05);
  armShape.holes.push(circlePath(0, 0, 0.047));
  const armGeo = extrude(armShape, 0.045, 0, 32);
  armGeo.translate(0, 0, -0.025 + 0.0225);
  const crankArm = mesh(armGeo, brass());
  crankArm.name = 'crankArm';
  const crankPin = mesh(merge([zCyl(0.025, -0.022, 0.146, K398.RC, 0, 28), zCyl(0.035, 0.142, 0.15, K398.RC, 0, 32)]), steel());
  crankPin.name = 'crankPin';
  wheelG.add(wheel, wheelMark, crankArm, crankPin);
  g.add(wheelG);

  // ── 회전 화살표(시계) ──
  const arrowC = rotArrow(0.25, false);
  arrowC.position.set(KX, 2.35, 0.1);
  const arrowW = rotArrow(0.2, false);
  arrowW.position.set(MX, 2.42, 0.0);
  g.add(arrowC, arrowW);

  // ── 이름표 여덟 ──
  g.add(
    leaderTo(tag('홈', v(-1.95, 2.45, 0.3)), 'camGroove'),
    leaderTo(tag('C 캠', v(-1.05, 2.62, 0.3)), 'camDisc'),
    leaderTo(tag('미끄럼 틀', v(-0.2, 2.25, 0.3)), 'crosshead'),
    leaderTo(tag('연결 막대', v(0.45, 2.7, 0.3)), 'conRod'),
    leaderTo(tag('크랭크', v(1.55, 2.62, 0.3)), 'crankArm'),
    leaderTo(tag('바퀴', v(1.6, 0.62, 0.3)), 'wheel'),
    leaderTo(tag('안내 막대', v(-0.25, 1.0, 0.3)), 'guideBars'),
    leaderTo(tag('종동 롤러', v(-1.2, 0.62, 0.3)), 'follower')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  const follower = slider.getObjectByName('follower') as THREE.Mesh;
  const rollerMat = follower.material as THREE.MeshPhysicalMaterial;
  let st: State398 = state398(0);
  const apply = (): void => {
    st = state398(t);
    camG.rotation.z = -st.psi * DEG;
    slider.position.x = st.xf;
    wheelG.rotation.z = st.phi * DEG;
    // 크랭크 핀 자리(바퀴 묶음과 같은 변수)에서 연결 막대를 다시 놓는다
    const pcx = MX + K398.RC * Math.cos(st.phi * DEG);
    const pcy = MY + K398.RC * Math.sin(st.phi * DEG);
    conRod.position.set(st.xs, MY, 0);
    conRod.rotation.z = Math.atan2(pcy - MY, pcx - st.xs);
    wheelMat.emissive.setHex(st.dwell ? 0x203a18 : 0x000000);
    rollerMat.emissive.setHex(st.dwell ? 0x401010 : 0x000000);
  };
  apply();

  const mod = (a: number, m: number): number => ((a % m) + m) % m;
  return {
    group: g,
    view: { pos: [-0.07, 1.6, 5.6], target: [-0.07, 1.6, 0] },
    notes: () => [
      { label: '캠 각', value: mod(st.psi, 360).toFixed(0) + '°' },
      { label: '롤러 반지름', value: st.rho.toFixed(3) },
      { label: '바퀴 각', value: mod(-st.phi, 360).toFixed(0) + '°' },
      { label: '상태', value: st.dwell ? '쉼 — 홈 가장 안쪽이 원호' : '바퀴가 도는 중' },
      { label: '메모', value: '세 잎 홈이 롤러를 밀고 당겨 틀이 왕복하고, 연결 막대가 바퀴를 돌린다 — 캠 한 바퀴에 바퀴 세 바퀴' },
      { label: '메모', value: '홈 가장 안쪽 20° 는 캠 중심 원호라 그동안 틀과 바퀴가 쉰다. 쉬는 자리는 크랭크 사점이라, 다시 돌 때 방향은 바퀴의 관성으로 정했다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
