// 456 캐리의 회전 펌프 — 고정 원통 안에서 드럼이 시계로 돌고, 드럼 홈의 미끄럼 피스톤 둘이 고정 하트 캠의 홈을 따라 나왔다 들어간다.
// 피스톤이 E 앞에서 쏙 들어가 지나가고 다른 피스톤은 벽에 밀착해 앞의 물을 M 으로 밀어내며 뒤로 L 에서 물을 빨아들인다.
// 드럼 각 a₁(t) = 60° − 60°·t 하나만 시간표, 피스톤 길이는 캠 모양 e(a)에서 나옴. 물 입자는 t 만의 함수.
// 설계표 docs/mm507-sheets/456.md · 키트 kit/k456.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import {
  K456,
  TFALL,
  VD,
  P456,
  arc456,
  bodyShapes456,
  camOffset456,
  flowArrow456,
  flowPos456,
  state456,
  zExt456,
} from '../kit/k456';
import { circlePath, lathe, merge, mesh, pathFrom, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, bronze, castIron, glass, glow, paint, steel, wood } from '../../models/materials';
import { setMM } from '../kit/mm';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const mod = (a: number, m: number): number => ((a % m) + m) % m;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 축이 z 인 원기둥(z0 ~ z1) */
function zCyl(r: number, z0: number, z1: number, segs = 48): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 붙박이 상태 글자 */
function pistonText(e: number): string {
  return e >= 0.1955 ? '벽에 밀착' : e < 0.0005 ? '완전히 들어감' : '들고 나는 중';
}

/** 속 부품이 또렷이 보이는 물·유리: 겉 반사를 없애고 앞쪽 면만 그린다 */
function clearMat(color: number, opacity: number): THREE.Material {
  const m = glass(color, opacity);
  m.side = THREE.FrontSide;
  m.clearcoat = 0;
  m.roughness = 0.6;
  m.envMapIntensity = 0.25;
  return m;
}

/** 물속 부품: 본 메시는 불투명으로 남기고(그늘 계산에서 빠지면 뒤쪽 그늘이 비쳐 보인다) 같은 모양만 물보다 나중에 겹쳐 그린다 */
function overWaterPart(root: THREE.Object3D): void {
  const parts: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) parts.push(o);
  });
  for (const m of parts) {
    const over = (m.material as THREE.Material).clone();
    over.transparent = true;
    const twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 6;
    setMM(twin, { kind: 'flow' }); // 검사·지시선에서 뺀다
    m.add(twin);
  }
}

/** 물 점: 물·유리보다 나중에 그려 제 색 그대로 보이게 한다(깊이 검사는 그대로라 벽 뒤에서는 가려진다) */
function overWater(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.renderOrder = 6;
    const m = o.material as THREE.Material;
    m.transparent = true; // 투명 순서로 보내되 불투명도는 1
  });
}

export default function buildM456(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 몸체 그룹(축 중심 O) ──
  const body = new THREE.Group();
  body.name = 'bodyGroup';
  body.position.set(K456.O[0], K456.O[1], 0);
  g.add(body);

  const S = bodyShapes456();

  // 벽 1·벽 2(무쇠), 뒤판, 앞 유리
  const wall1 = mesh(zExt456(S.wall1, -0.042, 0.24), castIron());
  wall1.name = 'wallMain';
  const wall2 = mesh(zExt456(S.wall2, -0.042, 0.24), castIron());
  wall2.name = 'wallOuter';
  const back = mesh(zExt456(S.outline, -0.08, -0.04), castIron());
  back.name = 'backPlate';
  const front = mesh(zExt456(bodyShapes456().outline, 0.238, 0.27), clearMat(0xcfe8ff, 0.06));
  front.name = 'frontCover';
  front.castShadow = false;
  body.add(wall1, wall2, back, front);

  // E 표시(노랑)
  const ePts: V2[] = [...arc456(0.756, -79.5, -100.5), P456(1.25, -100.5), P456(1.25, -79.5)];
  const abut = mesh(zExt456(shapeFrom(ePts), 0.238, 0.246), paint(0xf2b619));
  abut.name = 'abutment';
  body.add(abut);

  // 물 몸체(고정)
  const water = mesh(zExt456(S.water, -0.036, 0.236), clearMat(0x0878e8, 0.4));
  water.name = 'waterBody';
  water.castShadow = false;
  body.add(water);

  // ── 드럼 묶음 ──
  const drum = new THREE.Group();
  drum.name = 'drumGroup';
  body.add(drum);

  const aO = Math.asin(0.042 / 0.75) / DEG;
  const aI = Math.asin(0.042 / 0.6) / DEG;
  const upper: V2[] = [...arc456(0.75, aO, 180 - aO), ...arc456(0.6, 180 - aI, aI)];
  const lower: V2[] = upper.map(([x, y]) => [x, -y] as V2).reverse();
  const drumB = mesh(merge([zExt456(shapeFrom(upper), 0, 0.2), zExt456(shapeFrom(lower), 0, 0.2)]), brass());
  drumB.name = 'drumB';
  drum.add(drumB);

  const disc = mesh(zCyl(0.75, -0.038, 0.002, 96), paint(0x8a94a0));
  disc.name = 'drumDisc';
  drum.add(disc);

  const axle = mesh(zCyl(0.06, -0.16, 0.34, 32), steel());
  axle.name = 'axleA';
  drum.add(axle);

  const mark = mesh(boxGeo(0.005, 0.052, -0.009, 0.009, 0.338, 0.346), paint(0xd8432f));
  mark.name = 'axleMark';
  mark.castShadow = false;
  drum.add(mark);

  // 피스톤 둘
  const makePiston = (name: string, pinName: string, color: number): THREE.Group => {
    const pg = new THREE.Group();
    pg.name = name;
    const plate = mesh(boxGeo(-0.03, 0.43, -0.04, 0.04, 0.02, 0.18), paint(color));
    plate.name = `${name}Plate`;
    pg.add(plate);
    const pin = mesh(zCyl(0.022, 0.16, 0.236, 24), steel());
    pin.name = pinName;
    pg.add(pin);
    return pg;
  };
  const piston1 = makePiston('piston1', 'pin1', 0xd8432f);
  drum.add(piston1);
  const pistonParent2 = new THREE.Group();
  pistonParent2.name = 'pistonParent2';
  pistonParent2.rotation.z = Math.PI;
  drum.add(pistonParent2);
  const piston2 = makePiston('piston2', 'pin2', 0x2f9e55);
  pistonParent2.add(piston2);

  // ── 하트 캠(고정) ──
  const islandMat = paint(0xf2c230);
  islandMat.transparent = true;
  islandMat.opacity = 0.85;
  const islandShape = shapeFrom(camOffset456(-0.024));
  islandShape.holes.push(circlePath(0, 0, 0.08));
  const camA = mesh(zExt456(islandShape, 0.2, 0.242), islandMat);
  camA.name = 'camA';
  body.add(camA);

  const ringShape = new THREE.Shape();
  ringShape.absarc(0, 0, 0.57, 0, Math.PI * 2, false);
  ringShape.holes.push(pathFrom(camOffset456(0.024)));
  const camRing = mesh(zExt456(ringShape, 0.2, 0.242), clearMat(0xfff0c0, 0.15));
  camRing.name = 'camRing';
  camRing.castShadow = false;
  body.add(camRing);

  // 축받이 둘
  const bushGeos: THREE.BufferGeometry[] = [];
  for (const [y0, y1, ro] of [
    [-0.14, -0.078, 0.11],
    [0.268, 0.3, 0.085],
  ] as const) {
    const bg = lathe(tubeProfile(0.062, ro, y0, y1), 48);
    bg.rotateX(Math.PI / 2);
    bushGeos.push(bg);
  }
  const bushings = mesh(merge(bushGeos), bronze());
  bushings.name = 'bushings';
  body.add(bushings);

  // ── 기둥 둘(세계) ──
  const postL = zExt456(
    shapeFrom([
      [-1.3, 0.18],
      [-1.2, 0.18],
      [-1.2, 1.2236],
      [-1.3, 1.3928],
    ]),
    -0.04,
    0.24
  );
  const postR = zExt456(
    shapeFrom([
      [0.2, 0.18],
      [0.3, 0.18],
      [0.3, 0.6911],
      [0.2, 0.64],
    ]),
    -0.04,
    0.24
  );
  const posts = mesh(merge([postL, postR]), castIron());
  posts.name = 'posts';
  g.add(posts);

  // ── 통 둘(세계) ──
  const woodMat = (): THREE.Material => wood(0x8a6a48);
  const sump = new THREE.Group();
  sump.name = 'sumpTank';
  const sumpBody = mesh(
    merge([
      boxGeo(-1.15, -0.37, 0.18, 0.21, -0.08, 0.34),
      // 앞벽은 관 F 의 앞 유리(z 0.27)보다 앞에
      boxGeo(-1.15, -1.12, 0.21, 0.5, -0.08, 0.34),
      boxGeo(-0.4, -0.37, 0.21, 0.5, -0.08, 0.34),
      // 뒷벽: 관 F 의 뒤판(x −0.956~−0.500, y 0.34 위)이 지나는 자리는 비움
      boxGeo(-1.12, -0.4, 0.21, 0.338, -0.08, -0.05),
      boxGeo(-1.12, -0.96, 0.338, 0.5, -0.08, -0.05),
      boxGeo(-0.497, -0.4, 0.338, 0.5, -0.08, -0.05),
    ]),
    woodMat()
  );
  sumpBody.name = 'sumpTankBody';
  const sumpFrontMat = wood(0x8a6a48);
  sumpFrontMat.transparent = true;
  sumpFrontMat.opacity = 0.2;
  const sumpFront = mesh(boxGeo(-1.12, -0.4, 0.21, 0.5, 0.31, 0.34), sumpFrontMat);
  sumpFront.name = 'sumpTankFront';
  sumpFront.castShadow = false;
  sump.add(sumpBody, sumpFront);
  g.add(sump);
  const sumpWater = mesh(boxGeo(-1.118, -0.402, 0.212, 0.44, -0.048, 0.308), clearMat(0x2f8fe8, 0.6));
  sumpWater.name = 'sumpWater';
  sumpWater.castShadow = false;
  setMM(sumpWater, { kind: 'flow' }); // 관 끝이 잠기는 물(표시용)
  g.add(sumpWater);

  const out = new THREE.Group();
  out.name = 'outTank';
  const outBody = mesh(
    merge([
      boxGeo(1.02, 1.46, 0.18, 0.21, -0.08, 0.28),
      boxGeo(1.02, 1.05, 0.21, 0.9, -0.08, 0.28),
      boxGeo(1.43, 1.46, 0.21, 0.9, -0.08, 0.28),
      boxGeo(1.05, 1.43, 0.21, 0.9, -0.08, -0.05),
    ]),
    woodMat()
  );
  outBody.name = 'outTankBody';
  const outFrontMat = wood(0x8a6a48);
  outFrontMat.transparent = true;
  outFrontMat.opacity = 0.2;
  const outFront = mesh(boxGeo(1.05, 1.43, 0.21, 0.9, 0.25, 0.28), outFrontMat);
  outFront.name = 'outTankFront';
  outFront.castShadow = false;
  out.add(outBody, outFront);
  g.add(out);
  const outWater = mesh(boxGeo(1.052, 1.428, 0.212, 0.75, -0.048, 0.248), clearMat(0x2f8fe8, 0.6));
  outWater.name = 'outWater';
  outWater.castShadow = false;
  g.add(outWater);

  // ── 물 입자 96(앞뒤 두 줄 × 48) ──
  const NP = 48;
  const dotsMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 10, 8), glow(0xe6f7ff, 0.8), NP * 2);
  dotsMesh.name = 'waterDots';
  dotsMesh.castShadow = false;
  dotsMesh.receiveShadow = false;
  dotsMesh.frustumCulled = false;
  setMM(dotsMesh, { kind: 'flow' });
  body.add(dotsMesh);
  const dm = new THREE.Matrix4();
  const dzero = new THREE.Matrix4().makeScale(0, 0, 0);

  // 거위목에서 떨어지는 물줄기(촘촘한 점 — 물 입자와 같은 낙하 식)
  const NF = 12;
  const fallMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 8), glow(0xe6f7ff, 0.8), NF);
  fallMesh.name = 'fallDots';
  fallMesh.castShadow = false;
  fallMesh.frustumCulled = false;
  setMM(fallMesh, { kind: 'flow' });
  body.add(fallMesh);

  // ── 흐름 화살표 넷 ──
  const arcPts = (r: number, a0: number, a1: number, n: number): V2[] => {
    const o: V2[] = [];
    for (let i = 0; i <= n; i++) o.push(P456(r, a0 + ((a1 - a0) * i) / n));
    return o;
  };
  const arrowF = flowArrow456([[-0.378, -1.4], [-0.378, -1.1]], 0.29, 0x1f6fd8);
  arrowF.name = 'arrowF';
  const arrowUp = flowArrow456(arcPts(0.85, 205, 155, 6), 0.29, 0x1f6fd8);
  arrowUp.name = 'arrowUp';
  const arrowDown = flowArrow456(arcPts(0.85, 25, -20, 6), 0.29, 0x1f6fd8);
  arrowDown.name = 'arrowDown';
  const arrowH = flowArrow456([[1.16, 0.25], [1.16, 0.75]], 0.29, 0x1f6fd8);
  arrowH.name = 'arrowH';
  body.add(arrowF, arrowUp, arrowDown, arrowH);

  // 이름표 지시 구(L·M·F·H)
  const marker = (name: string, p: V2): void => {
    const s = mesh(new THREE.SphereGeometry(0.02, 12, 8), glow(0xf2b619, 0.8));
    s.name = name;
    s.castShadow = false;
    s.position.set(p[0], p[1], 0.275);
    body.add(s);
  };
  marker('tagL', P456(1.0, -111.5));
  marker('tagM', P456(1.0, -68.5));
  marker('tagF', [-0.378, -1.25]);
  marker('tagH', [1.16, 0.5]);

  // 회전 화살표(시계)
  const arrow = rotArrow(0.18, false);
  arrow.name = 'rotArrow';
  arrow.position.set(K456.O[0], K456.O[1], 0.36);
  g.add(arrow);

  // 이름표 열(표 그대로)
  g.add(
    leaderTo(tag('A 축', v(-1.85, 2.02, 0.5)), 'axleA'),
    leaderTo(tag('B 드럼', v(-1.75, 2.5, 0.5)), 'drumB'),
    leaderTo(tag('a 하트 캠', v(-1.55, 3.02, 0.5)), 'camA'),
    leaderTo(tag('c 피스톤', v(-0.2, 3.12, 0.5)), 'piston1'),
    leaderTo(tag('c 피스톤', v(-1.95, 1.54, 0.5)), 'piston2'),
    leaderTo(tag('E 막이', v(0.1, 0.3, 0.6)), 'abutment'),
    leaderTo(tag('L 입구', v(-1.85, 1.05, 0.6)), 'tagL'),
    leaderTo(tag('M 출구', v(2.15, 1.35, 0.5)), 'tagM'),
    leaderTo(tag('F 흡입관', v(-1.95, 0.5, 0.6)), 'tagF'),
    leaderTo(tag('H 배출관', v(2.22, 2.1, 0.5)), 'tagH')
  );

  // 원판·축은 불투명 순서에 둔다(뒤판 축 구멍의 그늘이 비쳐 보이지 않게)
  for (const o of [drumB, piston1, piston2]) overWaterPart(o);
  overWater(dotsMesh);
  // 캠은 드럼·피스톤 앞, 투명하게 그 위에
  camRing.renderOrder = 7;
  camA.renderOrder = 7;

  // ── 자세: t 하나에서 매번 다시 계산 ──
  let st = state456(0);
  const apply = (): void => {
    st = state456(t);
    drum.rotation.z = st.a1 * DEG;
    piston1.position.x = st.rho1;
    piston2.position.x = st.rho2;
    for (let n = 0; n < NP; n++) {
      const tau = mod(t - K456.PHASE + 0.25 * n, K456.PERIOD);
      const p = flowPos456(tau);
      for (let k = 0; k < 2; k++) {
        const idx = n * 2 + k;
        if (p === null) {
          dotsMesh.setMatrixAt(idx, dzero);
        } else {
          dm.makeTranslation(p[0], p[1], k === 0 ? 0.06 : 0.14);
          dotsMesh.setMatrixAt(idx, dm);
        }
      }
    }
    dotsMesh.instanceMatrix.needsUpdate = true;
    for (let j = 0; j < NF; j++) {
      const s = TFALL * mod(j / NF + t / TFALL, 1);
      dm.makeTranslation(1.58, 0.9 - VD * s - 4.9 * s * s, 0.1);
      fallMesh.setMatrixAt(j, dm);
    }
    fallMesh.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.95, 6.8], target: [0, 1.74, 0.1] },
    notes: () => [
      { label: '드럼 각', value: mod(60 * t, 360).toFixed(0) + '°' },
      { label: '빨간 피스톤', value: pistonText(st.e1) },
      { label: '초록 피스톤', value: pistonText(st.e2) },
      { label: '메모', value: '피스톤의 핀이 고정된 하트 캠의 홈을 따라가므로, 드럼이 돌면 피스톤이 저절로 나왔다 들어간다' },
      { label: '메모', value: 'E 막이 앞을 지날 때는 피스톤이 쏙 들어가 지나가고, 그동안 다른 피스톤이 방 벽에 붙어 앞의 물을 M 으로 밀어내고 뒤로 L 에서 물을 빨아들인다' },
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
  };
}
