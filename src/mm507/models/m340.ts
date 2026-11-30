// 340 흔들 기둥 평행 운동 — 빔 D·C 의 받침점 B 가 F 를 축으로 살짝 흔들리는 기둥 꼭대기에 있고,
// 벽의 반지름 막대 E·A 가 그 흔들림을 정해 C(피스톤 이음점)가 곧은 세로선을 따라 오르내린다. D 아래는 펌프.
// 빔 각만 시간표, 기둥 각은 닫힌 식. 설계표 docs/mm507-sheets/340.md · 키트 kit/k340.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { markPin } from '../kit/mm';
import { brass, bronze, castIron, ghost, paint, steel } from '../../models/materials';
import { circlePath, lathe, mesh, rodProfile, shapeFrom, stadiumShape, tubeProfile } from '../../models/parts/geom';
import { zExt, zHex, zRod, zTube, postShape } from '../kit/k336';
import { K340, beam340, link340, state340, taperArm340, type State340 } from '../kit/k340';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 세로 축 실린더 한 벌(고정). 벽 반투명·덮개 둘 어두운 쇠·누르개 청동 */
function vertCyl(x: number, zc: number, rIn: number, rCap: number, ht: number, glandOut: number, wallName: string, prefix: string): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, zc);
  const wall = mesh(lathe(tubeProfile(rIn, rIn + 0.02, 0.22, ht), 64), ghost(0x9fb4c8, 0.35));
  wall.castShadow = false;
  wall.name = wallName;
  const bot = mesh(lathe(rodProfile(rCap, 0.18, 0.22, 0, 0.008), 64), castIron());
  bot.name = prefix + 'Bottom';
  const top = mesh(lathe(tubeProfile(0.032, rCap, ht, ht + 0.04, 0.006), 64), castIron());
  top.name = prefix + 'Top';
  const gl = mesh(lathe(tubeProfile(0.032, glandOut, ht + 0.04, ht + 0.12, 0.004), 48), bronze());
  gl.name = prefix === 'cyl' ? 'gland' : 'pumpGland';
  g.add(wall, bot, top, gl);
  return g;
}

export default function buildM340(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const frameMat = paint(0x5b6e7a);
  const [FX, FY] = K340.F;
  const [EX, EY] = K340.E;

  // ── 기둥 받침(고정) + F 핀 ──
  const standShape = postShape(-0.5, -0.08, 0.18, FX, FY, 0.12, -0.17);
  standShape.holes.push(circlePath(FX, FY, 0.056));
  const pillarStand = mesh(zExt(standShape, -0.12, -0.02), frameMat);
  pillarStand.name = 'pillarStand';
  g.add(pillarStand);
  const pinF = new THREE.Group();
  pinF.name = 'pinF';
  pinF.position.set(FX, FY, 0);
  pinF.add(
    mesh(zRod(0.054, -0.12, 0.102, 0, 0, 40), steel()),
    mesh(zTube(0.054, 0.08, -0.02, 0, 0, 40), steel()),
    mesh(zHex(0.12, 0.08, 0.105, 0.054), steel())
  );
  g.add(pinF);

  // ── 흔들 기둥 B·F ──
  const pillarGroup = new THREE.Group();
  pillarGroup.name = 'pillarGroup';
  pillarGroup.position.set(FX, FY, 0);
  const pillarShape = shapeFrom(taperArm340(K340.LPIL, 0.15, 0.13));
  pillarShape.holes.push(circlePath(0, 0, 0.056), circlePath(K340.LPIL, 0, 0.056));
  const pillar = mesh(zExt(pillarShape, 0, 0.08), paint(0x8a9aa6));
  pillar.name = 'pillar';
  pillarGroup.add(pillar);
  markPin(pillarGroup, [0, 0, 0]);
  g.add(pillarGroup);

  // ── B 핀 ──
  const pinB = new THREE.Group();
  pinB.name = 'pinB';
  pinB.add(
    mesh(zRod(0.054, 0, 0.222, 0, 0, 40), steel()),
    mesh(zTube(0.054, 0.08, 0.08, 0.12, 0, 40), steel()),
    mesh(zHex(0.12, 0.2, 0.225, 0.054), steel())
  );
  markPin(pinB, [0, 0, 0]);
  g.add(pinB);

  // ── 빔 D·C(bronze) ──
  const beamGroup = new THREE.Group();
  beamGroup.name = 'beamGroup';
  const beam = mesh(zExt(beam340(), 0.12, 0.2), bronze());
  beam.name = 'beam';
  beamGroup.add(beam);
  g.add(beamGroup);

  // ── 벽·벽 귀 E·E 핀 ──
  g.add(
    (() => {
      const w = mesh(new THREE.BoxGeometry(0.12, 2.72, 0.31), frameMat);
      w.position.set(1.44, 1.54, 0.055);
      w.name = 'wall';
      return w;
    })()
  );
  const bracketShape = stadiumShape(EX, EY, 1.4, EY, 0.14);
  bracketShape.holes.push(circlePath(EX, EY, 0.027));
  const wallBracket = mesh(zExt(bracketShape, 0.21, 0.25), frameMat);
  wallBracket.name = 'wallBracket';
  g.add(wallBracket);
  const pinE = new THREE.Group();
  pinE.name = 'pinE';
  pinE.position.set(EX, EY, 0);
  pinE.add(mesh(zRod(0.025, 0.21, 0.312, 0, 0, 24), steel()), mesh(zHex(0.05, 0.29, 0.315, 0.025), steel()));
  markPin(pinE, [0, 0, 0]);
  g.add(pinE);

  // ── 반지름 막대 E·A(brass) + A 핀 ──
  const radiusRod = mesh(zExt(link340(K340.RE), 0.25, 0.29), brass());
  radiusRod.name = 'radiusRod';
  g.add(radiusRod);
  const pinA = new THREE.Group();
  pinA.name = 'pinA';
  pinA.add(
    mesh(zRod(0.025, 0.095, 0.312, 0, 0, 24), steel()),
    mesh(zHex(0.05, 0.095, 0.12, 0), steel()),
    mesh(zTube(0.025, 0.04, 0.2, 0.25, 0, 24), steel()),
    mesh(zHex(0.05, 0.29, 0.315, 0.025), steel())
  );
  markPin(pinA, [0, 0, 0]);
  g.add(pinA);

  // ── 십자머리·십자머리 핀 ──
  const crossHead = mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12).translate(0, 0, 0.01), steel());
  crossHead.name = 'crossHead';
  g.add(crossHead);
  const crossPin = new THREE.Group();
  crossPin.name = 'crossPin';
  crossPin.add(
    mesh(zRod(0.025, 0.07, 0.222, 0, 0, 24), steel()),
    mesh(zTube(0.025, 0.045, 0.07, 0.12, 0, 32), steel()),
    mesh(zHex(0.05, 0.2, 0.225, 0.025), steel())
  );
  markPin(crossPin, [0, 0, 0]);
  g.add(crossPin);

  // ── 피스톤 막대·피스톤·실린더 ──
  const pistonRod = mesh(lathe(rodProfile(0.03, 0, 1.544), 32), steel());
  pistonRod.name = 'pistonRod'; // y C.y−1.602 ~ C.y−0.058
  g.add(pistonRod);
  const piston = mesh(lathe(rodProfile(0.198, 0, 0.06, 0.006, 0.006), 64), brass());
  piston.name = 'piston';
  g.add(piston);
  g.add(vertCyl(K340.X0, K340.ZC, 0.2, 0.25, 1.09, 0.07, 'cylinder', 'cyl'));

  // ── D 핀·펌프 막대·플런저 머리·G 핀·플런저·펌프 통 ──
  const pinD = new THREE.Group();
  pinD.name = 'pinD';
  pinD.add(
    mesh(zRod(0.025, 0.045, 0.222, 0, 0, 24), steel()),
    mesh(zHex(0.05, 0.045, 0.07, 0), steel()),
    mesh(zTube(0.025, 0.04, 0.11, 0.12, 0, 24), steel()),
    mesh(zHex(0.05, 0.2, 0.225, 0.025), steel())
  );
  markPin(pinD, [0, 0, 0]);
  g.add(pinD);
  const pumpShape = stadiumShape(0, 0, K340.LR, 0, 0.07);
  pumpShape.holes.push(circlePath(0, 0, 0.027), circlePath(K340.LR, 0, 0.027));
  const pumpRod = mesh(zExt(pumpShape, 0.07, 0.11), steel());
  pumpRod.name = 'pumpRod';
  g.add(pumpRod);
  const pumpHead = mesh(new THREE.BoxGeometry(0.14, 0.1, 0.12).translate(0, 0, 0.01), steel());
  pumpHead.name = 'pumpHead';
  g.add(pumpHead);
  const pinG = new THREE.Group();
  pinG.name = 'pinG';
  pinG.add(mesh(zRod(0.025, 0.07, 0.132, 0, 0, 24), steel()), mesh(zHex(0.05, 0.11, 0.135, 0.025), steel()));
  markPin(pinG, [0, 0, 0]);
  g.add(pinG);
  const plungerRod = mesh(lathe(rodProfile(0.03, 0, 0.782), 24), steel());
  plungerRod.name = 'plunger'; // y G.y−0.83 ~ G.y−0.048
  g.add(plungerRod);
  const plungerDisc = mesh(lathe(rodProfile(0.098, 0, 0.04, 0.004, 0.004), 48), steel());
  plungerDisc.name = 'plungerDisc';
  g.add(plungerDisc);
  g.add(vertCyl(K340.XG, K340.ZC, 0.1, 0.15, 0.96, 0.06, 'pumpBarrel', 'pump'));

  // ── 이름표 여덟(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('빔 D·C', v(-1.95, 3.2, 0.4)), 'beam'),
    leaderTo(tag('기둥 B·F', v(-0.45, 3.2, 0.4)), 'pillar'),
    leaderTo(tag('반지름 막대 E·A', v(1.45, 3.2, 0.4)), 'radiusRod'),
    leaderTo(tag('피스톤 막대', v(2.18, 1.8, 0.4)), 'pistonRod'),
    leaderTo(tag('실린더', v(2.2, 0.75, 0.4)), 'cylinder'),
    leaderTo(tag('펌프 막대', v(-2.45, 1.8, 0.4)), 'pumpRod'),
    leaderTo(tag('받침 E', v(2.3, 2.65, 0.4)), 'wallBracket'),
    leaderTo(tag('펌프', v(-2.45, 0.7, 0.4)), 'pumpBarrel'),
    // 판화 글자 — 점마다 따로 가리킴(사용자 지적: F·A·C 자리가 헷갈림)
    leaderTo(tag('D', v(-1.85, 2.75, 0.4)), 'pinD'),
    leaderTo(tag('B', v(-0.05, 2.8, 0.4)), 'pinB'),
    leaderTo(tag('F', v(-0.75, 0.62, 0.4)), 'pinF'),
    leaderTo(tag('A', v(0.3, 2.85, 0.4)), 'pinA'),
    leaderTo(tag('C', v(0.62, 1.95, 0.4)), 'crossPin'),
    leaderTo(tag('E', v(1.55, 2.0, 0.4)), 'pinE')
  );

  // ── 자세 ──
  let st: State340 = state340(0);
  const apply = (): void => {
    st = state340(t);
    const { phi, psi, B, A, C, D, G } = st;
    pillarGroup.rotation.z = Math.PI / 2 - psi;
    pinB.position.set(B[0], B[1], 0);
    beamGroup.position.set(B[0], B[1], 0);
    beamGroup.rotation.z = phi;
    pinA.position.set(A[0], A[1], 0);
    radiusRod.position.set(EX, EY, 0);
    radiusRod.rotation.z = Math.atan2(A[1] - EY, A[0] - EX);
    crossHead.position.set(K340.X0, C[1], 0);
    crossPin.position.set(K340.X0, C[1], 0);
    pistonRod.position.set(K340.X0, C[1] - 1.602, K340.ZC);
    piston.position.set(K340.X0, C[1] - 1.66, K340.ZC);
    pinD.position.set(D[0], D[1], 0);
    pumpRod.position.set(G[0], G[1], 0);
    pumpRod.rotation.z = Math.atan2(D[1] - G[1], D[0] - G[0]);
    pumpHead.position.set(G[0], G[1], 0);
    pinG.position.set(G[0], G[1], 0);
    plungerRod.position.set(K340.XG, G[1] - 0.83, K340.ZC);
    plungerDisc.position.set(K340.XG, G[1] - 0.87, K340.ZC);
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.1, 1.55, 6.9], target: [-0.1, 1.55, 0.1] },
    notes: () => [
      { label: '빔 각', value: ((st.phi * 180) / Math.PI).toFixed(1) + '°' },
      { label: '기둥 각', value: ((st.psi * 180) / Math.PI).toFixed(2) + '°' },
      { label: 'C 높이', value: st.C[1].toFixed(3) },
      { label: '곧은 선 편차', value: (st.C[0] - K340.X0).toFixed(4) + ' (최대 0.0002)' },
      { label: '원리', value: '빔이 기울면 반지름 막대가 A 를 붙잡아 기둥 꼭대기 B 를 옆으로 조금 옮기고, 그만큼 C 의 호가 펴져 곧게 오르내린다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
