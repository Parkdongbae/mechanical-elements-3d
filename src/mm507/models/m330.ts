// 330 연장 피스톤 막대 안내 — 피스톤 막대를 위로 길게 늘여 실린더 중심선 위의 안내 A 안에서 미끄러지게 하고,
// 연결 막대 아래를 두 갈래로 벌려 늘인 막대가 그 사이로 지나간다(판화 330번).
// 크랭크 각만 일정 회전, 십자머리 높이 X·막대 기울기 β 는 닫힌 식. 설계표 docs/mm507-sheets/330.md · 키트 kit/k330.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { markPin } from '../kit/mm';
import { K330, forkRod330, state330, zExt, zHex, zRod, zTube, type State330 } from '../kit/k330';
import { brass, bronze, castIron, darkSteel, ghost, paint, steel } from '../../models/materials';
import { circlePath, circlePts, hexPrism, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

export default function buildM330(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 고정: 축 보스(뒤판에 붙음, 축 0.05 ↔ 구멍 0.052) ──
  const shaftBoss = mesh(zTube(0.052, 0.12, -0.30, -0.20, 0, 48), darkSteel());
  shaftBoss.name = 'shaftBoss';
  shaftBoss.position.set(K330.C[0], K330.C[1], 0);
  g.add(shaftBoss);

  // ── 크랭크 묶음: 축·원판(황동)·플라이휠 테·바퀴살·크랭크 핀 ──
  const crank = new THREE.Group();
  crank.name = 'crankShaft';
  crank.position.set(K330.C[0], K330.C[1], 0);
  const axle = mesh(zRod(0.05, -0.30, -0.165, 0, 0.006, 40), steel());
  axle.name = 'crankAxle'; // z -0.30~-0.165 — 원판 앞면(-0.155)과 같은 자리면 면이 겹쳐 지글거려 안쪽으로 묻음(사용자 지적)
  const disc = mesh(zExt(shapeFrom(circlePts(0.30, 48)), -0.195, -0.155), brass());
  disc.name = 'crankDisc'; // 크랭크 원판 반지름 0.30
  const rim = mesh(zTube(0.87, 0.95, -0.195, -0.155, 0.01, 64), castIron());
  rim.name = 'flywheelRim'; // 플라이휠 겸 테, 바깥 반지름 0.95
  const rimMark = mesh(new THREE.BoxGeometry(0.10, 0.03, 0.006), paint(0xf2b619));
  rimMark.name = 'flywheelMark'; // 테 앞면 노란 표시
  rimMark.position.set(0.91, 0, -0.152);
  const spokeGeos: THREE.BufferGeometry[] = [];
  for (const deg of [45, 135, 225, 315]) {
    const b = new THREE.BoxGeometry(0.59, 0.08, 0.03); // r 0.29~0.88, 폭 0.08, z -0.19~-0.16
    b.translate((0.29 + 0.88) / 2, 0, -0.175);
    b.rotateZ((deg * Math.PI) / 180);
    spokeGeos.push(b);
  }
  const spokes = mesh(merge(spokeGeos), castIron());
  spokes.name = 'flywheelSpokes';
  const cPin = new THREE.Group();
  cPin.name = 'crankPin'; // 원점 = 로컬 (0.22, 0, 0)
  cPin.position.set(K330.CRANK_R, 0, 0);
  cPin.add(
    mesh(zRod(0.03, -0.155, 0.055, 0, 0, 24), steel()), // 핀 몸통
    mesh(zTube(0.03, 0.05, -0.155, -0.032, 0, 32), steel()), // 받침 고리 — 외가닥 뒷면(-0.03) 앞 틈 0.002
    mesh(zHex(0.06, 0.03, 0.055, 0.03), steel()) // 너트 — 외가닥 앞면(0.03)에 닿음
  );
  markPin(cPin, [0, 0, 0]);
  crank.add(axle, disc, rim, rimMark, spokes, cPin);
  g.add(crank);

  // ── 연결 막대 묶음: 갈래 둘·크라운·외가닥(원점 = 십자머리 핀 축, rotation.z = −β) ──
  const conRod = new THREE.Group();
  conRod.name = 'conRod';
  conRod.add(forkRod330());
  g.add(conRod);

  // ── 십자머리(상자 x ±0.06, y ±0.05, 구멍 0.03, z ±0.09) ──
  const headShape = shapeFrom([
    [-0.06, -0.05],
    [0.06, -0.05],
    [0.06, 0.05],
    [-0.06, 0.05]
  ]);
  headShape.holes.push(circlePath(0, 0, 0.03));
  const crossHead = mesh(zExt(headShape, -0.09, 0.09), steel());
  crossHead.name = 'crossHead';
  g.add(crossHead);

  // ── 십자머리 핀: z ±0.165, 너트 둘(갈래 바깥 면 ±0.145에 닿음) ──
  const xPin = new THREE.Group();
  xPin.name = 'crossPin';
  xPin.add(
    mesh(zRod(0.03, -0.165, 0.165, 0, 0, 24), steel()),
    mesh(zHex(0.06, 0.145, 0.165, 0.03), steel()),
    mesh(zHex(0.06, -0.165, -0.145, 0.03), steel())
  );
  markPin(xPin, [0, 0, 0]);
  g.add(xPin);

  // ── 피스톤 막대 전체(십자머리를 따라 X 로) ──
  const pistonRod = mesh(lathe(rodProfile(0.03, 0, 0.62), 32), steel());
  pistonRod.name = 'pistonRod'; // 아래 막대: y X−0.67 ~ X−0.05
  g.add(pistonRod);
  const rodUpper = mesh(lathe(rodProfile(0.03, 0, 0.62, 0, 0.008), 32), steel());
  rodUpper.name = 'rodUpper'; // 늘인 막대: y X+0.05 ~ X+0.67, 위 끝 모따기 0.008
  g.add(rodUpper);
  const piston = mesh(lathe(rodProfile(0.178, 0, 0.06, 0.006, 0.006), 64), brass());
  piston.name = 'piston'; // y X−0.73 ~ X−0.67
  g.add(piston);

  // ── 실린더(고정, 축 x 0 z 0): 벽 반투명 + 밑·위 덮개 + 볼트 6 + 누르개 ──
  const cylMat = ghost(0x9fb4c8, 0.35);
  const cyl = mesh(lathe(tubeProfile(0.18, 0.22, 0.22, 0.76), 64), cylMat);
  cyl.castShadow = false;
  cyl.name = 'cylinder'; // 피스톤 0.178 ↔ 벽 0.18
  const cylBottom = mesh(lathe(rodProfile(0.24, 0.18, 0.22, 0, 0.008), 64), castIron());
  cylBottom.name = 'cylBottom';
  const cylTop = mesh(lathe(tubeProfile(0.032, 0.24, 0.76, 0.80, 0.008), 64), castIron());
  cylTop.name = 'cylTop'; // 막대 구멍 0.032
  const gland = mesh(lathe(tubeProfile(0.032, 0.065, 0.80, 0.90, 0.006), 40), bronze());
  gland.name = 'gland'; // 누르개
  const boltGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const b = hexPrism(0.034, 0.02, true, true, 0);
    const a = (k * Math.PI) / 3;
    b.translate(0.21 * Math.cos(a), 0.81, 0.21 * Math.sin(a)); // 반지름 0.21, y 0.80~0.82
    boltGeos.push(b);
  }
  const cylBolts = mesh(merge(boltGeos), castIron());
  cylBolts.name = 'cylBolts';
  g.add(cyl, cylBottom, cylTop, gland, cylBolts);

  // ── 고정: 안내 A(청동, y 1.48~1.62) + 안내 팔 + 기둥 ──
  const guideA = mesh(lathe(tubeProfile(0.032, 0.08, 1.48, 1.62, 0.006), 40), bronze());
  guideA.name = 'guideA'; // 늘인 막대 0.03 ↔ 구멍 0.032
  g.add(guideA);
  const guideArm = box(0.079, 0.55, 1.50, 1.60, -0.05, 0.05, castIron(), 'guideArm'); // 안내 A ↔ 기둥, 갈래 사이(z ±0.05)로
  const column = new THREE.Group();
  column.name = 'column';
  column.add(box(0.55, 0.71, 0.18, 1.80, -0.08, 0.08, castIron(), 'columnBody'), box(0.52, 0.74, 1.80, 1.85, -0.10, 0.10, castIron(), 'columnCap'));
  g.add(guideArm, column);

  // ── 회전 화살표 ──
  const arr = rotArrow(0.2, true);
  arr.position.set(-0.62, 2.95, 0.1);
  g.add(arr);

  // ── 이름표 일곱(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('크랭크 원판', v(-1.30, 3.05, 0.35)), 'crankDisc'),
    leaderTo(tag('갈래 연결 막대', v(-1.15, 1.75, 0.35)), 'prongF'),
    leaderTo(tag('십자머리 핀', v(-1.05, 1.10, 0.35)), 'crossPin'),
    leaderTo(tag('실린더', v(-0.95, 0.45, 0.35)), 'cylinder'),
    leaderTo(tag('늘인 피스톤 막대', v(0.95, 2.75, 0.35)), 'rodUpper'),
    leaderTo(tag('안내 A', v(1.25, 2.05, 0.35)), 'guideA'),
    leaderTo(tag('기둥', v(1.30, 1.05, 0.35)), 'column')
  );

  let st: State330 = state330(0);
  const apply = (): void => {
    st = state330(t);
    crank.rotation.z = st.theta;
    conRod.position.y = st.X;
    conRod.rotation.z = -st.beta;
    crossHead.position.y = st.X;
    xPin.position.y = st.X;
    pistonRod.position.y = st.X - K330.ROD_EXT;
    rodUpper.position.y = st.X + 0.05;
    piston.position.y = st.X - 0.73;
  };
  apply();

  return {
    group: g,
    view: { pos: [2.4, 2.1, 4.5], target: [0.05, 1.65, 0] }, // 오른쪽 28° 비낀 정면 — 갈래 사이로 늘인 막대가 보이게
    notes: () => {
      const deg = ((((st.theta * 180) / Math.PI) % 360) + 360) % 360;
      return [
        { label: '크랭크 각', value: deg.toFixed(0) + '°' },
        { label: '십자머리 높이', value: st.X.toFixed(3) },
        { label: '연결 막대 기울기', value: ((st.beta * 180) / Math.PI).toFixed(1) + '°' },
        { label: '늘인 막대 끝 ↔ 크라운 틈', value: st.crownGap.toFixed(3) },
        {
          label: '원리',
          value: '막대를 위로 늘여 안내 A 와 아래 누르개 두 곳에서 곧게 잡는다 — 연결 막대 아래가 두 갈래라 늘인 막대가 그 사이를 지나간다'
        }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
