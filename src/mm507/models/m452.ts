// 452 복동 펌프 — 정면 단면 모형(뒤판 + 단면 벽 + 앞 유리). 피스톤이 오르내리는 동안 덮개 넷이 대각선 짝(1·3 / 2·4)으로
// 번갈아 열려 한 왕복에 두 번 물을 보낸다. 설계표 docs/mm507-sheets/452.md · 키트 kit/k452.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { brass, castIron, copper, glass, glow, paint, rubber, steel, wood } from '../../models/materials';
import { extrude, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';
import { setMM } from '../kit/mm';
import { state452, type Dot452, type State452 } from '../kit/k452';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** x0~x1, y0~y1, z0~z1 상자(절대 좌표) */
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 다각형을 z0~z1 깊이로 압출 */
function zExt(shape: THREE.Shape | THREE.Shape[], z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

// 뒤판·앞 유리가 같은 다각형
const SHELL: V2[] = [
  [-0.81, 0.65], [-0.81, 2.69], [-1.15, 2.69], [-1.15, 2.91], [-0.55, 2.91],
  [-0.55, 2.31], [0.74, 2.31], [0.74, 0.3], [0.48, 0.3], [0.48, 0.65]
];

// 단면 벽 다섯 조각(' / ' 구분) — 2·4 번째 조각은 안쪽 구멍(속이 빈 두꺼운 벽)
const WALL1: V2[] = [
  [-0.4, 0.73], [-0.4, 0.7], [0.49, 0.7], [0.49, 0.73], [0.53, 0.73], [0.53, 0.7], [0.53, 0.3],
  [0.48, 0.3], [0.48, 0.65], [-0.81, 0.65], [-0.81, 2.69], [-1.15, 2.69], [-1.15, 2.74],
  [-0.76, 2.74], [-0.76, 2.26], [-0.76, 2.2], [-0.76, 0.7], [-0.44, 0.7], [-0.44, 0.73]
];
const WALL2: V2[] = [
  [-0.6, 2.08], [-0.44, 2.08], [-0.44, 2.11], [-0.4, 2.11], [-0.4, 2.08], [-0.28, 2.08],
  [-0.28, 0.88], [-0.4, 0.88], [-0.4, 0.85], [-0.44, 0.85], [-0.44, 0.88], [-0.6, 0.88]
];
const HOLE2: V2[] = [[-0.325, 0.925], [-0.325, 2.035], [-0.555, 2.035], [-0.555, 0.925]];
const WALL3: V2[] = [
  [-0.4, 2.23], [-0.44, 2.23], [-0.44, 2.26], [-0.6, 2.26], [-0.6, 2.74], [-0.6, 2.86],
  [-0.76, 2.86], [-1.15, 2.86], [-1.15, 2.91], [-0.55, 2.91], [-0.55, 2.31], [-0.04, 2.31],
  [-0.04, 2.26], [-0.4, 2.26]
];
const WALL4: V2[] = [
  [0.49, 0.85], [0.49, 0.88], [0.28, 0.88], [0.28, 2.08], [0.49, 2.08], [0.49, 2.11],
  [0.53, 2.11], [0.53, 2.08], [0.53, 0.88], [0.53, 0.85]
];
const HOLE4: V2[] = [[0.485, 0.925], [0.485, 2.035], [0.325, 2.035], [0.325, 0.925]];
const WALL5: V2[] = [
  [0.69, 0.72], [0.69, 2.26], [0.53, 2.26], [0.53, 2.23], [0.49, 2.23], [0.49, 2.26],
  [0.04, 2.26], [0.04, 2.31], [0.74, 2.31], [0.74, 0.3], [0.69, 0.3], [0.69, 0.7]
];

// waterPorts 네 조각(턱 주위 물)
const PORT_LB: V2[] = [
  [-0.44, 0.878], [-0.44, 0.85], [-0.4, 0.85], [-0.4, 0.878], [-0.282, 0.878], [-0.282, 0.702],
  [-0.4, 0.702], [-0.4, 0.73], [-0.44, 0.73], [-0.44, 0.702], [-0.6, 0.702], [-0.6, 0.878]
];
const PORT_RB: V2[] = [
  [0.49, 0.878], [0.49, 0.85], [0.53, 0.85], [0.53, 0.73], [0.49, 0.73], [0.49, 0.702],
  [0.282, 0.702], [0.282, 0.878]
];
const PORT_LT: V2[] = [
  [-0.44, 2.258], [-0.44, 2.23], [-0.4, 2.23], [-0.4, 2.258], [-0.282, 2.258], [-0.282, 2.082],
  [-0.4, 2.082], [-0.4, 2.11], [-0.44, 2.11], [-0.44, 2.082], [-0.6, 2.082], [-0.6, 2.258]
];
const PORT_RT: V2[] = [
  [0.49, 2.258], [0.49, 2.23], [0.53, 2.23], [0.53, 2.11], [0.49, 2.11], [0.49, 2.082],
  [0.282, 2.082], [0.282, 2.258]
];

// waterB — 왼쪽 통로 + 위 가로 물길
const WATER_B: V2[] = [
  [-0.758, 0.702], [-0.758, 2.742], [-1.15, 2.742], [-1.15, 2.858], [-0.758, 2.858],
  [-0.602, 2.858], [-0.602, 2.742], [-0.602, 0.702]
];

// 덮개 넷: 핀 중심과 몫(1·2 흡입 빨강, 3·4 배출 주황)
const VALVES: { name: string; x: number; y: number; mat: () => THREE.Material }[] = [
  { name: 'valve1', x: 0.49, y: 2.248, mat: () => paint(0xd8432f) },
  { name: 'valve2', x: 0.49, y: 0.868, mat: () => paint(0xd8432f) },
  { name: 'valve3', x: -0.44, y: 0.868, mat: () => paint(0xe07b1f) },
  { name: 'valve4', x: -0.44, y: 2.248, mat: () => paint(0xe07b1f) }
];

/** 흐림 없는 아주 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/** 물속 부품·물 점을 물보다 나중에 그려(불투명 그대로) 밸브·피스톤 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh !== true || m.name.endsWith('Over') || m.children.some((k) => k.name === `${m.name}Over`)) return;
      const mat = m.material as THREE.Material;
      if (/dots|arrow/i.test(o.name)) {
        mat.transparent = true;
        m.renderOrder = 3;
        return;
      }
      // 부품: 본 메시는 불투명으로 남기고(그늘 계산에서 빠지면 뒤쪽 그늘이 비쳐 보인다) 같은 모양만 나중에 겹쳐 그린다
      const over = mat.clone();
      over.transparent = true;
      const twin = new THREE.Mesh(m.geometry, over);
      twin.name = `${m.name}Over`;
      twin.receiveShadow = true;
      twin.renderOrder = 3;
      setMM(twin, { kind: 'flow' }); // 검사·지시선에서 뺀다
      m.add(twin);
    });
  });
}

export default function buildM452(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 뒤 기둥 ──
  const backPost = mesh(boxGeo(-0.05, 0.05, 0.18, 2.2, -0.25, -0.03), wood(0x7a5a3a));
  backPost.name = 'backPost';

  // ── 뒤판 + 앞 유리(같은 다각형) ──
  const backPlate = mesh(zExt(shapeFrom(SHELL), -0.03, 0), paint(0xc8ccd2));
  backPlate.name = 'backPlate';
  const frontGlass = mesh(zExt(shapeFrom(SHELL), 0.28, 0.29), clearGlass(0xcfe8ff, 0.03));
  frontGlass.name = 'frontGlass';
  frontGlass.castShadow = false;

  // ── 단면 벽(턱 포함, 두꺼운 벽은 구멍) ──
  const sh2 = shapeFrom(WALL2);
  sh2.holes.push(pathFrom(HOLE2));
  const sh4 = shapeFrom(WALL4);
  sh4.holes.push(pathFrom(HOLE4));
  const bodyWalls = mesh(
    zExt([shapeFrom(WALL1), sh2, shapeFrom(WALL3), sh4, shapeFrom(WALL5)], 0, 0.28),
    castIron()
  );
  bodyWalls.name = 'bodyWalls';

  // ── 막대 구멍 메움(뚜껑 구멍의 앞·뒤) ──
  const lidFill = mesh(
    merge([boxGeo(-0.04, 0.04, 2.26, 2.31, 0, 0.1), boxGeo(-0.04, 0.04, 2.26, 2.31, 0.18, 0.28)]),
    castIron()
  );
  lidFill.name = 'lidFill';

  // ── 패킹 상자(가운데 구멍 x ±0.04, z 0.10~0.18) ──
  const gland = new THREE.Group();
  gland.name = 'gland';
  gland.add(
    mesh(
      merge([
        boxGeo(-0.15, -0.04, 2.31, 2.43, 0.03, 0.25),
        boxGeo(0.04, 0.15, 2.31, 2.43, 0.03, 0.25),
        boxGeo(-0.18, -0.04, 2.43, 2.46, 0.03, 0.25),
        boxGeo(0.04, 0.18, 2.43, 2.46, 0.03, 0.25),
        boxGeo(-0.04, 0.04, 2.31, 2.46, 0.03, 0.1),
        boxGeo(-0.04, 0.04, 2.31, 2.46, 0.18, 0.25)
      ]),
      brass()
    )
  );

  // ── 피스톤 묶음(위치 (0, pb, 0)) ──
  const pistonGroup = new THREE.Group();
  pistonGroup.name = 'pistonGroup';
  const piston = mesh(boxGeo(-0.275, 0.275, 0, 0.2, 0.004, 0.276), copper());
  piston.name = 'piston';
  const packing = mesh(
    merge([boxGeo(-0.2795, -0.275, 0.06, 0.14, 0.004, 0.276), boxGeo(0.275, 0.2795, 0.06, 0.14, 0.004, 0.276)]),
    rubber({ color: 0x3b2a1e }) // 가죽 띠
  );
  packing.name = 'packing';
  const pumpRod = mesh(boxGeo(-0.035, 0.035, 0.2, 1.58, 0.105, 0.175), steel());
  pumpRod.name = 'pumpRod';
  const rodHandle = mesh(boxGeo(-0.18, 0.18, 1.58, 1.62, 0.1, 0.18), wood(0x7a5a3a));
  rodHandle.name = 'rodHandle';
  pistonGroup.add(piston, packing, pumpRod, rodHandle);

  // ── 덮개 넷 + 핀(고정) ──
  const valveGroups: THREE.Group[] = [];
  for (const vv of VALVES) {
    const vg = new THREE.Group();
    vg.name = vv.name;
    vg.position.set(vv.x, vv.y, 0);
    const lid = mesh(boxGeo(-0.016, 0, -0.156, 0, 0.012, 0.268), vv.mat());
    lid.name = `${vv.name}Lid`;
    const bump = mesh(boxGeo(-0.04, -0.016, -0.1, -0.056, 0.06, 0.22), brass());
    bump.name = `${vv.name}Bump`;
    vg.add(lid, bump);
    g.add(vg);
    valveGroups.push(vg);
    const pinGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.284, 16);
    pinGeo.rotateX(Math.PI / 2);
    pinGeo.translate(0, 0, 0.14);
    const pin = mesh(pinGeo, steel());
    pin.name = 'valvePins';
    pin.position.set(vv.x, vv.y, 0);
    g.add(pin);
  }

  // ── 물(정적) ──
  const waterMat = clearGlass(0x2f8fe0, 0.6);
  const waterA = mesh(boxGeo(0.532, 0.688, 0.302, 2.258, 0.003, 0.277), waterMat);
  waterA.name = 'waterA';
  const waterB = mesh(zExt(shapeFrom(WATER_B), 0.003, 0.277), waterMat);
  waterB.name = 'waterB';
  const waterPorts = mesh(
    zExt([shapeFrom(PORT_LB), shapeFrom(PORT_RB), shapeFrom(PORT_LT), shapeFrom(PORT_RT)], 0.003, 0.277),
    waterMat
  );
  waterPorts.name = 'waterPorts';
  const waterBelow = mesh(new THREE.BoxGeometry(1, 1, 1), waterMat);
  waterBelow.name = 'waterBelow';
  const waterAbove = mesh(new THREE.BoxGeometry(1, 1, 1), waterMat);
  waterAbove.name = 'waterAbove';
  for (const w of [waterA, waterB, waterPorts, waterBelow, waterAbove]) {
    w.castShadow = false;
    setMM(w, { kind: 'flow' }); // 표시용 물
    g.add(w);
  }
  waterBelow.scale.set(0.556, 0.25, 0.274);
  waterBelow.position.set(0, 0.83, 0.14);
  waterAbove.scale.set(0.556, 1.1, 0.274);
  waterAbove.position.set(0, 1.7, 0.14);

  // ── 우물(A 관 아래) ──
  const well = new THREE.Group();
  well.name = 'well';
  const wellWood = wood(0x8a6a48);
  well.add(
    mesh(boxGeo(0.28, 0.94, 0.18, 0.21, -0.07, 0.48), wellWood),
    mesh(boxGeo(0.28, 0.31, 0.21, 0.56, -0.07, 0.48), wellWood),
    mesh(boxGeo(0.91, 0.94, 0.21, 0.56, -0.07, 0.48), wellWood),
    mesh(boxGeo(0.31, 0.91, 0.21, 0.56, -0.07, -0.04), wellWood) // 펌프 뒤판(z −0.03)이 뒷벽을 뚫지 않게 뒤로
  );
  const wellFront = mesh(boxGeo(0.31, 0.91, 0.21, 0.56, 0.45, 0.48), clearGlass(0xcfe8ff, 0.06));
  wellFront.name = 'wellFront';
  wellFront.castShadow = false;
  const wellWater = mesh(boxGeo(0.312, 0.908, 0.212, 0.48, -0.038, 0.448), waterMat);
  wellWater.name = 'wellWater';
  wellWater.castShadow = false;
  well.add(wellFront, wellWater);

  // ── 받는 통(B 끝) ──
  const tank = new THREE.Group();
  tank.name = 'tank';
  const tankWood = wood(0x9a7448);
  tank.add(
    mesh(boxGeo(-1.85, -1.22, 0.18, 0.21, -0.02, 0.48), tankWood),
    mesh(boxGeo(-1.85, -1.82, 0.21, 0.7, -0.02, 0.48), tankWood),
    mesh(boxGeo(-1.25, -1.22, 0.21, 0.7, -0.02, 0.48), tankWood),
    mesh(boxGeo(-1.82, -1.25, 0.21, 0.7, -0.02, 0.01), tankWood)
  );
  const tankFront = mesh(boxGeo(-1.82, -1.25, 0.21, 0.7, 0.45, 0.48), clearGlass(0xcfe8ff, 0.06));
  tankFront.name = 'tankFront';
  tankFront.castShadow = false;
  const tankWater = mesh(boxGeo(-1.818, -1.252, 0.212, 0.5, 0.012, 0.448), waterMat);
  tankWater.name = 'tankWater';
  tankWater.castShadow = false;
  tank.add(tankFront, tankWater);

  // ── 물 입자(가족별 인스턴스) ──
  const mkDots = (name: string, n: number, z: number): THREE.InstancedMesh => {
    const d = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 10, 8), glow(0xd8f2ff, 0.6), n);
    d.name = name;
    d.frustumCulled = false;
    d.castShadow = false;
    d.position.set(0, 0, z);
    setMM(d, { kind: 'flow' }); // 흐름 표시용 점
    g.add(d);
    return d;
  };
  const aDots = mkDots('aDots', 5, 0.07);
  const rightDots = mkDots('rightDots', 12, 0.07);
  const leftDots = mkDots('leftDots', 11, 0.07);
  const bDots = mkDots('bDots', 9, 0.07);
  const cylDots = mkDots('cylDots', 24, 0.07);
  const fallDots = mkDots('fallDots', 10, 0.14);

  // ── 흐름 화살표(왼쪽으로, 유리 앞 z 0.32) ──
  const mkArrow = (name: string, x0: number, y: number): THREE.Group => {
    const a = new THREE.Group();
    a.name = name;
    const mat = glow(0x2f7fd8, 0.9);
    const shaft = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 12), mat);
    shaft.rotation.z = Math.PI / 2; // +Y → −X
    shaft.position.x = -0.04;
    const head = mesh(new THREE.ConeGeometry(0.035, 0.08, 12), mat);
    head.rotation.z = Math.PI / 2;
    head.position.x = -0.12;
    a.add(shaft, head);
    a.position.set(x0, y, 0.32);
    setMM(a, { kind: 'arrow' });
    g.add(a);
    return a;
  };
  const arrow1 = mkArrow('arrow1', 0.36, 2.17);
  const arrow2 = mkArrow('arrow2', 0.36, 0.79);
  const arrow3 = mkArrow('arrow3', -0.3, 0.79);
  const arrow4 = mkArrow('arrow4', -0.3, 2.17);

  // ── 이름표 9(이름표 표 자리 그대로) ──
  g.add(
    leaderTo(tag('A 흡입관', v3(1.4, 1.28, 0.5)), 'bodyWalls'),
    leaderTo(tag('B 배출관', v3(-1.3, 3.08, 0.5)), 'bodyWalls'),
    leaderTo(tag('1', v3(1.05, 2.08, 0.5)), 'valve1'),
    leaderTo(tag('2', v3(1.05, 0.88, 0.5)), 'valve2'),
    leaderTo(tag('3', v3(-0.75, 0.48, 0.5)), 'valve3'),
    leaderTo(tag('4', v3(-0.36, 2.55, 0.5)), 'valve4'),
    leaderTo(tag('피스톤', v3(1.25, 1.68, 0.5)), 'piston'),
    leaderTo(tag('패킹 상자', v3(0.85, 2.93, 0.5)), 'gland'),
    leaderTo(tag('우물', v3(1.4, 0.28, 0.5)), 'well')
  );

  g.add(backPost, backPlate, frontGlass, bodyWalls, lidFill, gland, pistonGroup, well, tank);
  crispInWater(g, ['valve1', 'valve2', 'valve3', 'valve4', 'valvePins', 'pistonGroup', 'aDots', 'rightDots', 'leftDots', 'bDots', 'cylDots', 'fallDots']);

  // ── 자세: t 만의 닫힌 식 ──
  const instMtx = new THREE.Matrix4();
  const instPos = new THREE.Vector3();
  const instSc = new THREE.Vector3();
  const idQuat = new THREE.Quaternion();
  const putDots = (d: THREE.InstancedMesh, dots: Dot452[]): void => {
    for (let j = 0; j < dots.length; j++) {
      const p = dots[j]!;
      instPos.set(p.x, p.y, 0);
      const s = p.visible ? 1 : 0;
      instSc.set(s, s, s);
      instMtx.compose(instPos, idQuat, instSc);
      d.setMatrixAt(j, instMtx);
    }
    d.instanceMatrix.needsUpdate = true;
  };

  let cur: State452 = state452(0);
  const apply = (): void => {
    cur = state452(t);
    pistonGroup.position.y = cur.pb;
    valveGroups.forEach((vg, i) => (vg.rotation.z = cur.phi[i]!));
    waterBelow.scale.y = cur.pb - 0.702;
    waterBelow.position.y = (0.702 + cur.pb) / 2;
    waterAbove.scale.y = 2.258 - cur.pb - 0.2;
    waterAbove.position.y = (cur.pb + 0.2 + 2.258) / 2;
    arrow1.visible = cur.v < -0.03;
    arrow3.visible = cur.v < -0.03;
    arrow2.visible = cur.v > 0.03;
    arrow4.visible = cur.v > 0.03;
    putDots(aDots, cur.aDots);
    putDots(rightDots, cur.rightDots);
    putDots(leftDots, cur.leftDots);
    putDots(bDots, cur.bDots);
    putDots(cylDots, cur.cylDots);
    putDots(fallDots, cur.fallDots);
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '피스톤', value: cur.v > 0.03 ? '올라감' : cur.v < -0.03 ? '내려감' : '방향 바꿈' },
      { label: '물이 들어오는 밸브', value: cur.v > 0.03 ? '아래 흡입 밸브' : cur.v < -0.03 ? '위 흡입 밸브' : '모두 닫힘' },
      { label: '물이 나가는 밸브', value: cur.v > 0.03 ? '위 배출 밸브' : cur.v < -0.03 ? '아래 배출 밸브' : '모두 닫힘' },
      { label: '메모', value: '내려갈 때는 밸브 1 과 3, 올라갈 때는 밸브 2 와 4 가 열린다. 한 번 오르내리는 동안 물을 두 번 보낸다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
    view: { pos: [-0.3, 1.85, 5.6], target: [-0.3, 1.68, 0.14] }
  };
}
