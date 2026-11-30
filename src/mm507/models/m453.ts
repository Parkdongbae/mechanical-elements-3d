// 453 이중 풀무 펌프 — 시소 지렛대가 두 풀무를 번갈아 늘이고 줄여, 늘어나는 쪽 흡입 덮개(빨강)로 물을 빨아들이고
// 눌리는 쪽 배출 덮개(주황)로 가운데 배출관에 밀어 올려 오른쪽 통에 붓는다.
// 지렛대 각 α(t) 하나만 시간표, 막대·윗판·풀무 높이·덮개·수위·물 점은 모두 t 만의 식(키트 k453).
// 설계표 docs/mm507-sheets/453.md · 정면 단면을 앞뒤로 민 상자꼴(뒤 덮개 + 단면 벽 + 앞 유리)
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import { zExt, zRod } from '../kit/k336';
import {
  BASE_OUTLINE,
  BASE_WALL_HOLE,
  BASE_WALL_PIECES,
  K453,
  RISER_OUTLINE,
  RISER_WALL_PIECES,
  RISER_WATER,
  SEAT_LIPS,
  WATER_BASE,
  state453,
  type Dot453,
  type State453
} from '../kit/k453';
import { circlePath, lathe, merge, mesh, pathFrom, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, castIron, glass, glow, paint, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** x·z 평면 직사각에 원 구멍을 뚫은 판(두께 th, 아랫면 y0) */
function platWithHole(x0: number, x1: number, z0: number, z1: number, cx: number, cz: number, r: number, y0: number, th: number): THREE.BufferGeometry {
  const s = shapeFrom([
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1]
  ]);
  s.holes.push(circlePath(cx, cz, r));
  const g = zExt(s, -th / 2, th / 2);
  g.rotateX(Math.PI / 2);
  g.translate(0, y0 + th / 2, 0);
  return g;
}

/** 여러 다각형(구멍 선택)을 z0~z1 로 눌러 한 덩어리로 */
function polyGeo(pieces: V2[][], z0: number, z1: number, hole?: { piece: number; pts: V2[] }): THREE.BufferGeometry {
  return merge(
    pieces.map((p, i) => {
      const s = shapeFrom(p);
      if (hole && hole.piece === i) s.holes.push(pathFrom(hole.pts));
      return zExt(s, z0, z1);
    })
  );
}

/** 흡입관 벽 조각을 상자 벽에서 떼어 낸다(이름표가 가리킬 몸통) — y 0.3 ~ 0.3959 */
function splitPipe(pieces: V2[][]): { rest: V2[][]; strips: V2[][] } {
  const cut = (p: V2[]): V2[] => {
    const out: V2[] = [];
    for (let i = 0; i < p.length; i++) {
      const q = p[i]!;
      const n = p[i + 1];
      if (q[0] === -0.065 && q[1] === 0.3 && n && n[0] === -0.11 && n[1] === 0.3) {
        out.push([-0.065, 0.3959]);
        i++;
      } else if (q[0] === 0.11 && q[1] === 0.3 && n && n[0] === 0.065 && n[1] === 0.3) {
        out.push([0.065, 0.3959]);
        i++;
      } else out.push(q);
    }
    return out;
  };
  return {
    rest: pieces.map(cut),
    strips: [
      [
        [-0.11, 0.3],
        [-0.065, 0.3],
        [-0.065, 0.3959],
        [-0.11, 0.3959]
      ],
      [
        [0.065, 0.3],
        [0.11, 0.3],
        [0.11, 0.3959],
        [0.065, 0.3959]
      ]
    ]
  };
}

/** 물 점(구) 한 묶음 — 표시용 */
function dotSet(n: number, name: string): { group: THREE.Group; place: (d: Dot453[]) => void } {
  const geo = new THREE.SphereGeometry(0.018, 12, 10);
  const mat = glow(0xf4fbff, 0.8);
  const group = new THREE.Group();
  group.name = name;
  setMM(group, { kind: 'flow' });
  const ms: THREE.Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const m = mesh(geo, mat);
    m.name = `${name}_${i}`;
    m.castShadow = false;
    group.add(m);
    ms.push(m);
  }
  return {
    group,
    place: (d: Dot453[]): void => {
      ms.forEach((m, i) => {
        const p = d[i];
        if (!p || !p.vis) {
          m.visible = false;
          return;
        }
        m.visible = true;
        m.position.set(p.x, p.y, p.z);
      });
    }
  };
}

/** 흐름 화살표: 시작점에서 끝점 방향 — 원기둥 r 0.012 + 원뿔 r 0.035 × 0.08 */
function flowArrow(name: string, from: V2, to: V2, z: number): THREE.Group {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const g = new THREE.Group();
  g.name = name;
  setMM(g, { kind: 'arrow' });
  const shaftLen = len - 0.08;
  const shaft = new THREE.CylinderGeometry(0.012, 0.012, shaftLen, 16);
  shaft.translate(0, shaftLen / 2, 0);
  const head = new THREE.ConeGeometry(0.035, 0.08, 20);
  head.translate(0, shaftLen + 0.04, 0);
  const m = mesh(merge([shaft, head]), glow(0x2f7fd8, 0.9));
  m.name = `${name}Body`;
  m.castShadow = false;
  g.add(m);
  g.position.set(from[0], from[1], z);
  g.rotation.z = Math.atan2(to[1] - from[1], to[0] - from[0]) - Math.PI / 2;
  return g;
}

export default function buildM453(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  const iron = castIron();
  const flow = <T extends THREE.Object3D>(o: T): T => setMM(o, { kind: 'flow' });
  const waterMat = (op = 0.45): THREE.Material => clearMat(0x0878e8, op * 0.8);
  const woodMat = (): THREE.Material => wood(0x8a6a48);

  // ── 상자·배출관: 뒤 덮개 + 앞 유리 ──
  g.add(named(mesh(zExt(shapeFrom(BASE_OUTLINE), -0.2, -0.17), paint(0xd8ecfa)), 'baseBack'));
  g.add(named(mesh(zExt(shapeFrom(BASE_OUTLINE), 0.45, 0.46), clearMat(0xcfe8ff, 0.06)), 'baseGlass'));
  g.add(named(mesh(zExt(shapeFrom(RISER_OUTLINE), -0.2, -0.17), paint(0xd8ecfa)), 'riserBack'));
  g.add(named(mesh(zExt(shapeFrom(RISER_OUTLINE), 0.1, 0.11), clearMat(0xcfe8ff, 0.06)), 'riserGlass'));

  // ── 단면 벽 ──
  const pw = splitPipe(BASE_WALL_PIECES);
  g.add(named(mesh(polyGeo(pw.rest, -0.17, 0.45, { piece: 1, pts: BASE_WALL_HOLE }), iron), 'baseWalls'));
  g.add(named(mesh(polyGeo(pw.strips, -0.17, 0.45), castIron()), 'pipeWalls'));
  g.add(named(mesh(polyGeo(SEAT_LIPS, -0.17, 0.45), iron), 'seatLips'));
  g.add(named(mesh(polyGeo(RISER_WALL_PIECES, -0.17, 0.1), iron), 'riserWalls'));

  // ── 윗판 둘 · 앞쪽 메움판 ──
  g.add(
    named(
      mesh(merge([platWithHole(-0.93, -0.22, -0.17, 0.45, K453.XL, K453.ZC, 0.17, 1.26, 0.045), platWithHole(0.22, 0.93, -0.17, 0.45, K453.XR, K453.ZC, 0.17, 1.26, 0.045)]), iron),
      'topPlates'
    )
  );
  g.add(named(mesh(boxGeo(-0.19, 0.19, 1.26, 1.305, 0.1, 0.45), iron), 'topFill'));

  // ── 다리 둘 · 기둥 판 ──
  g.add(named(mesh(merge([boxGeo(-0.93, -0.83, 0.18, 0.965, -0.17, 0.45), boxGeo(0.83, 0.93, 0.18, 0.965, -0.17, 0.45)]), woodMat()), 'legs'));
  g.add(named(mesh(boxGeo(-0.177, 0.177, 2.05, 3.1, -0.25, -0.2), wood(0x4a3222)), 'post'));

  // ── 지렛대 · 받침 핀 ──
  const lever = named(mesh(boxGeo(-0.7, 1.35, -0.04, 0.04, 0.14, 0.19), paint(0x3d5a80)), 'lever');
  lever.position.set(K453.PIVOT[0], K453.PIVOT[1], 0);
  g.add(lever);
  const pinF = named(mesh(zRod(0.02, -0.22, 0.2), steel()), 'pinF');
  pinF.position.set(K453.PIVOT[0], K453.PIVOT[1], 0);
  g.add(pinF);

  // ── 막대 둘 · 핀 넷 ──
  const rodGeo = zExt(stadiumShape(0, 0, K453.ROD, 0, 0.018), 0.193, 0.223);
  const rodL = named(mesh(rodGeo, steel()), 'rodL');
  const rodR = named(mesh(rodGeo.clone(), steel()), 'rodR');
  const pinL = named(mesh(zRod(0.012, 0.138, 0.227), steel()), 'pinL');
  const pinR = named(mesh(zRod(0.012, 0.138, 0.227), steel()), 'pinR');
  const pinPlateL = named(mesh(zRod(0.01, 0.138, 0.227), steel()), 'pinPlateL');
  const pinPlateR = named(mesh(zRod(0.01, 0.138, 0.227), steel()), 'pinPlateR');
  setMM(rodL, { point: [K453.ROD, 0, 0] }); // 막대 위 끝 = 지렛대 왼쪽 핀
  setMM(rodR, { point: [K453.ROD, 0, 0] }); // 막대 위 끝 = 지렛대 오른쪽 핀
  pinL.position.set(-K453.ARM_L, 0, 0); // 지렛대에 박힌 두 핀 — 지렛대와 함께 돈다
  pinR.position.set(K453.ARM_R, 0, 0);
  lever.add(pinL, pinR);
  g.add(rodL, rodR, pinPlateL, pinPlateR);

  // ── 윗판 · 귀 ──
  const plateGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.05, 56);
  const plateL = named(mesh(plateGeo, paint(0x5a6470)), 'plateL');
  const plateR = named(mesh(plateGeo.clone(), paint(0x5a6470)), 'plateR');
  const lugGeo = boxGeo(-0.03, 0.03, -0.035, 0.03, 0.14, 0.19);
  const lugL = named(mesh(lugGeo, steel()), 'plateLugL');
  const lugR = named(mesh(lugGeo.clone(), steel()), 'plateLugR');
  plateL.position.set(K453.XL, 0, K453.ZC);
  plateR.position.set(K453.XR, 0, K453.ZC);
  g.add(plateL, plateR, lugL, lugR);

  // ── 풀무 받침 고리 둘 ──
  const rings = new THREE.Group();
  rings.name = 'bellowsRings';
  for (const x of [K453.XL, K453.XR]) {
    const r = mesh(lathe(tubeProfile(0.2, 0.28, 1.305, 1.335), 56), brass());
    r.position.set(x, 0, K453.ZC);
    rings.add(r);
  }
  g.add(rings);

  // ── 풀무 둘(주름 단위 높이, scale.y = h) ──
  const crease: V2[] = [];
  for (let i = 0; i <= 12; i++) crease.push([i % 2 === 0 ? 0.23 : 0.29, i / 12]);
  const bellowsMat = (): THREE.Material => {
    const m = paint(0xb4521e);
    m.emissive.set(0xb4521e);
    m.emissiveIntensity = 0.35;
    m.clearcoat = 0;
    m.transparent = true;
    m.opacity = 0.65;
    m.depthWrite = false;
    m.side = THREE.DoubleSide;
    return m;
  };
  const bellowsL = named(mesh(lathe(crease, 56), bellowsMat()), 'bellowsL');
  const bellowsR = named(mesh(lathe(crease, 56), bellowsMat()), 'bellowsR');
  bellowsL.position.set(K453.XL, K453.BELLOWS_Y0, K453.ZC);
  bellowsR.position.set(K453.XR, K453.BELLOWS_Y0, K453.ZC);
  g.add(bellowsL, bellowsR);

  // ── 풀무 속 물 · 고리 구멍 물 · 윗판 구멍 물(한 축) ──
  const unitCyl = (r: number): THREE.BufferGeometry => {
    const c = new THREE.CylinderGeometry(r, r, 1, 48);
    c.translate(0, 0.5, 0);
    return c;
  };
  const bwL = flow(named(mesh(unitCyl(0.222), clearMat(0x1a86ff, 0.82)), 'bellowsWaterL'));
  // 풀무 가죽 다음에 그려 속 물이 파랗게 보이게
  const bwR = flow(named(mesh(unitCyl(0.222), clearMat(0x1a86ff, 0.82)), 'bellowsWaterR'));
  bwL.renderOrder = 2;
  bwR.renderOrder = 2;
  bellowsL.renderOrder = 1;
  bellowsR.renderOrder = 1;
  bwL.position.set(K453.XL, 1.337, K453.ZC);
  bwR.position.set(K453.XR, 1.337, K453.ZC);
  g.add(bwL, bwR);
  for (const [x, nm] of [
    [K453.XL, 'L'],
    [K453.XR, 'R']
  ] as [number, string][]) {
    const rw = new THREE.CylinderGeometry(0.198, 0.198, 0.028, 40);
    rw.translate(x, 1.32, K453.ZC);
    g.add(flow(named(mesh(rw, waterMat()), `ringWater${nm}`)));
    const hw = new THREE.CylinderGeometry(0.168, 0.168, 0.042, 40);
    hw.translate(x, 1.283, K453.ZC);
    g.add(flow(named(mesh(hw, waterMat()), `holeWater${nm}`)));
  }

  // ── 덮개 넷 ──
  const sucMat = paint(0xd8281c);
  const disMat = paint(0xf08020);
  const makeSuction = (name: string, px: number, sgn: number): THREE.Group => {
    const vg = new THREE.Group();
    vg.name = name;
    vg.position.set(px, 1.019, 0);
    const x0 = sgn > 0 ? 0 : -0.235;
    const x1 = sgn > 0 ? 0.235 : 0;
    vg.add(named(mesh(boxGeo(x0, x1, -0.009, 0.006, -0.158, 0.438), sucMat), `${name}Flap`));
    const k0 = sgn > 0 ? 0.09 : -0.14;
    const k1 = sgn > 0 ? 0.14 : -0.09;
    vg.add(named(mesh(boxGeo(k0, k1, 0.006, 0.034, 0.04, 0.24), brass()), `${name}Knob`));
    g.add(vg);
    return vg;
  };
  const makeDischarge = (name: string, px: number, sgn: number): THREE.Group => {
    const vg = new THREE.Group();
    vg.name = name;
    vg.position.set(px, 1.248, 0);
    const x0 = sgn > 0 ? 0 : -0.016;
    const x1 = sgn > 0 ? 0.016 : 0;
    vg.add(named(mesh(boxGeo(x0, x1, -0.226, 0, -0.158, 0.438), disMat), `${name}Flap`));
    const k0 = sgn > 0 ? 0.016 : -0.04;
    const k1 = sgn > 0 ? 0.04 : -0.016;
    vg.add(named(mesh(boxGeo(k0, k1, -0.15, -0.09, 0.04, 0.24), brass()), `${name}Knob`));
    g.add(vg);
    return vg;
  };
  const suctionL = makeSuction('suctionL', -0.615, 1);
  const suctionR = makeSuction('suctionR', 0.615, -1);
  const dischargeL = makeDischarge('dischargeL', -0.19, 1);
  const dischargeR = makeDischarge('dischargeR', 0.19, -1);
  const vpins: THREE.BufferGeometry[] = [];
  for (const [x, y] of [
    [-0.615, 1.019],
    [0.615, 1.019],
    [-0.19, 1.248],
    [0.19, 1.248]
  ] as V2[]) {
    const pg = zRod(0.007, -0.172, 0.452);
    pg.translate(x, y, 0);
    vpins.push(pg);
  }
  g.add(named(mesh(merge(vpins), steel()), 'valvePins'));

  // ── 늘 찬 물 ──
  g.add(flow(named(mesh(zExt(shapeFrom(WATER_BASE), -0.167, 0.447), waterMat()), 'waterBase')));
  g.add(flow(named(mesh(boxGeo(-0.063, 0.063, 0.302, 0.418, -0.167, 0.447), waterMat()), 'pipeWater')));
  g.add(flow(named(mesh(zExt(shapeFrom(RISER_WATER), -0.167, 0.097), waterMat()), 'riserWater')));

  // ── 통 둘 ──
  const wellBody = merge([
    boxGeo(-0.45, 0.45, 0.18, 0.21, -0.24, 0.52),
    boxGeo(-0.45, -0.42, 0.21, 0.44, -0.24, 0.52),
    boxGeo(0.42, 0.45, 0.21, 0.44, -0.24, 0.52),
    boxGeo(-0.42, 0.42, 0.21, 0.44, -0.24, -0.21)
  ]);
  g.add(named(mesh(wellBody, woodMat()), 'well'));
  g.add(named(mesh(boxGeo(-0.42, 0.42, 0.21, 0.44, 0.49, 0.52), glass(0xcfe8ff, 0.25)), 'wellFront'));
  g.add(flow(named(mesh(boxGeo(-0.418, 0.418, 0.212, 0.38, -0.208, 0.488), waterMat()), 'wellWater')));
  const tankBody = merge([
    boxGeo(1.24, 1.9, 0.18, 0.21, -0.24, 0.3),
    boxGeo(1.24, 1.27, 0.21, 0.7, -0.24, 0.3),
    boxGeo(1.87, 1.9, 0.21, 0.7, -0.24, 0.3),
    boxGeo(1.27, 1.87, 0.21, 0.7, -0.24, -0.21)
  ]);
  g.add(named(mesh(tankBody, wood(0x9a7448)), 'tank'));
  g.add(named(mesh(boxGeo(1.27, 1.87, 0.21, 0.7, 0.27, 0.3), glass(0xcfe8ff, 0.25)), 'tankFront'));
  g.add(flow(named(mesh(boxGeo(1.272, 1.868, 0.212, 0.5, -0.208, 0.268), waterMat()), 'tankWater')));

  // ── 물 점 ──
  const pipeDots = dotSet(2, 'pipeDots');
  const forkDotsL = dotSet(6, 'forkDotsL');
  const forkDotsR = dotSet(6, 'forkDotsR');
  const riserDots = dotSet(16, 'riserDots');
  const fallDots = dotSet(10, 'fallDots');
  g.add(pipeDots.group, forkDotsL.group, forkDotsR.group, riserDots.group, fallDots.group);

  // ── 흐름 화살표 다섯 ──
  const arrowSL = flowArrow('arrowSL', [-0.49, 0.75], [-0.53, 0.9], 0.49);
  const arrowSR = flowArrow('arrowSR', [0.49, 0.75], [0.53, 0.9], 0.49);
  const arrowDL = flowArrow('arrowDL', [-0.36, 1.14], [-0.2, 1.14], 0.49);
  const arrowDR = flowArrow('arrowDR', [0.36, 1.14], [0.2, 1.14], 0.49);
  const arrowUp = flowArrow('arrowUp', [0, 1.65], [0, 1.85], 0.13);
  g.add(arrowSL, arrowSR, arrowDL, arrowDR, arrowUp);

  // ── 이름표 아홉(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('지렛대', v3(-1.2, 2.78, 0.5)), 'lever'),
    leaderTo(tag('받침 기둥', v3(-0.75, 3.18, 0.5)), 'post'),
    leaderTo(tag('왼쪽 풀무', v3(-1.6, 2.38, 0.5)), 'bellowsL'),
    leaderTo(tag('오른쪽 풀무', v3(1.95, 1.75, 0.5)), 'bellowsR'),
    leaderTo(tag('흡입 밸브', v3(-1.65, 1.08, 0.5)), 'suctionL'),
    leaderTo(tag('배출 밸브', v3(1.95, 1.2, 0.5)), 'dischargeR'),
    leaderTo(tag('배출관', v3(1.85, 2.33, 0.5)), 'riserWalls'),
    leaderTo(tag('흡입관', v3(-1.45, 0.68, 0.5)), 'pipeWalls'),
    leaderTo(tag('우물', v3(-1.4, 0.28, 0.5)), 'well')
  );

  for (const o of [suctionL, suctionR, dischargeL, dischargeR]) overWaterPart(o);
  for (const o of [pipeDots.group,forkDotsL.group, forkDotsR.group, riserDots.group]) overWater(o);

  // ── 자세: 시간 t 만의 결정적 함수 ──
  let cur: State453 = state453(0);
  const setRod = (rod: THREE.Object3D, x0: number, y0: number, p: V2): void => {
    rod.position.set(x0, y0, 0);
    rod.rotation.z = Math.atan2(p[1] - y0, p[0] - x0);
  };
  const apply = (): void => {
    const s = state453(t);
    cur = s;
    lever.rotation.z = s.alpha;
    setRod(rodL, K453.XL, s.yL, s.PL);
    setRod(rodR, K453.XR, s.yR, s.PR);
    pinPlateL.position.set(K453.XL, s.yL, 0);
    pinPlateR.position.set(K453.XR, s.yR, 0);
    plateL.position.y = s.yL - 0.06;
    plateR.position.y = s.yR - 0.06;
    lugL.position.set(K453.XL, s.yL, 0);
    lugR.position.set(K453.XR, s.yR, 0);
    bellowsL.scale.y = s.hL;
    bellowsR.scale.y = s.hR;
    bwL.scale.y = s.hL - 0.004;
    bwR.scale.y = s.hR - 0.004;

    suctionL.rotation.z = s.phiSL * DEG;
    suctionR.rotation.z = s.phiSR * DEG;
    dischargeL.rotation.z = s.phiDL * DEG;
    dischargeR.rotation.z = s.phiDR * DEG;

    pipeDots.place(s.pipeDots);
    forkDotsL.place(s.forkDotsL);
    forkDotsR.place(s.forkDotsR);
    riserDots.place(s.riserDots);
    fallDots.place(s.fallDots);

    arrowSL.visible = s.wL > 0.02;
    arrowSR.visible = s.wR > 0.02;
    arrowDL.visible = s.wL < -0.02;
    arrowDR.visible = s.wR < -0.02;
    arrowUp.visible = Math.abs(s.wL) > 0.02;
  };
  apply();

  const state = (w: number): string => (w > 0.02 ? '늘어남(빨아들임)' : w < -0.02 ? '눌림(내보냄)' : '방향 바꿈');
  return {
    group: g,
    view: { pos: [0.25, 1.95, 5.9], target: [0.25, 1.66, 0.14] },
    notes: () => [
      { label: '지렛대', value: (cur.alpha / DEG).toFixed(1) + '°' },
      { label: '왼쪽 풀무', value: state(cur.wL) },
      { label: '오른쪽 풀무', value: state(cur.wR) },
      {
        label: '메모',
        value:
          '지렛대가 한쪽 풀무를 늘이면 그쪽 흡입 밸브가 열려 물이 들어온다. 동시에 다른 풀무는 눌리고 그쪽 배출 밸브가 열려 물이 가운데 관으로 올라간다. 지렛대를 반대로 움직이면 두 풀무가 일을 바꾼다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
