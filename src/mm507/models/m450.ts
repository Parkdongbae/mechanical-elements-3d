// 450 보통 압상 펌프 — 속찬 피스톤이 오르내리며 흡입 밸브(빨강)로 물을 빨아들이고, 내릴 때 출구 밸브(주황)로 밀어 올림관·주둥이·물탱크로 보낸다.
// 피스톤 밑면 높이 pb 하나만 시간표, 손잡이·흔들 고리·밸브 각·수위·물 점은 모두 t 만의 식(키트 k450).
// 설계표 docs/mm507-sheets/450.md · 정면 단면을 앞뒤로 민 상자꼴(뒤판 + 단면 벽 + 앞 유리)
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, markPin, setMM, tag } from '../kit';
import { zExt, zRod } from '../kit/k336';
import { K450, state450, type Dot450 } from '../kit/k450';
import { circlePath, lathe, merge, mesh, rodProfile, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, castIron, glass, glow, paint, rubber, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 밑면이 y 0 인 단위 상자(scale 로 크기, position 으로 자리) */
function unitBox(): THREE.BufferGeometry {
  return boxGeo(-0.5, 0.5, 0, 1, 0, 1);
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
  const g = zExt(s, -th / 2, th / 2); // 압출 깊이 방향 = 모양 평면에 수직
  g.rotateX(Math.PI / 2); // 모양의 y → z, 깊이 → −y
  g.translate(0, y0 + th / 2, 0);
  return g;
}

/** 직선 막대(점 a → b, z 고정) */
function armRod(a: V2, b: V2, r: number, z: number, mat: THREE.Material): THREE.Mesh {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const m = mesh(lathe(rodProfile(r, 0, len, r * 0.3, r * 0.3), 20), mat);
  m.position.set(a[0], a[1], z);
  m.quaternion.setFromUnitVectors(v3(0, 1, 0), v3(b[0] - a[0], b[1] - a[1], 0).normalize());
  return m;
}

/** 위가 열린 직육면체 단면 물 점(구) */
function dotSet(n: number, name: string): { group: THREE.Group; place: (d: Dot450[]) => void } {
  const geo = new THREE.SphereGeometry(0.018, 12, 10);
  const mat = glow(0xd8f2ff, 0.6);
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
    place: (d: Dot450[]): void => {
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

/** 흐름 화살표: 시작점 base 에서 위(+y)로 길이 len — 원기둥 r 0.012 + 원뿔 r 0.035 × 0.08 */
function flowArrow(name: string, len: number): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  setMM(g, { kind: 'arrow' });
  const mat = glow(0x2f7fd8, 0.9);
  const shaftLen = len - 0.08;
  const shaft = new THREE.CylinderGeometry(0.012, 0.012, shaftLen, 16);
  shaft.translate(0, shaftLen / 2, 0);
  const head = new THREE.ConeGeometry(0.035, 0.08, 20);
  head.translate(0, shaftLen + 0.04, 0);
  const m = mesh(merge([shaft, head]), mat);
  m.name = `${name}Body`;
  m.castShadow = false;
  g.add(m);
  return g;
}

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

export default function buildM450(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  const iron = castIron();
  const waterMat = (op: number): THREE.Material => clearGlass(0x2f8fe0, op);
  /** 물·점·화살표는 흐름 표시(겹침 검사에서 빠짐) */
  const flow = <T extends THREE.Object3D>(o: T): T => setMM(o, { kind: 'flow' });
  const Z0 = 0.003;
  const Z1 = 0.277;

  // ── 뒤 기둥 · 뒤판 · 앞 유리 ──
  g.add(named(mesh(boxGeo(-0.05, 0.05, 0.18, 2.4, -0.25, -0.03), wood(0x7a5a3a)), 'post'));
  const outline: V2[] = [
    [-0.93, 0.85], [0.28, 0.85], [0.28, 0.9], [0.25, 0.9], [0.25, 2.46], [-0.25, 2.46], [-0.25, 1.17], [-0.59, 1.17],
    [-0.59, 1.47], [-0.65, 1.56], [-0.65, 2.88], [-0.87, 2.88], [-0.87, 2.84], [-1.4, 2.7466], [-1.4, 2.5766],
    [-0.87, 2.67], [-0.87, 1.56], [-0.93, 1.47]
  ];
  g.add(named(mesh(zExt(shapeFrom(outline), -0.03, 0), paint(0xc8ccd2)), 'backPlate'));
  g.add(named(mesh(zExt(shapeFrom(outline), 0.28, 0.29), clearGlass(0xcfe8ff, 0.03)), 'frontGlass'));

  // ── 단면 벽(무쇠, z 0 ~ 0.28) ──
  const wall = (name: string, polys: V2[][]): void => {
    g.add(named(mesh(merge(polys.map((p) => zExt(shapeFrom(p), 0, 0.28))), iron), name));
  };
  wall('bodyWallL', [[[-0.59, 1.12], [-0.22, 1.12], [-0.22, 2.46], [-0.25, 2.46], [-0.25, 1.17], [-0.59, 1.17]]]);
  wall('bodyWallR', [[[0.22, 0.9], [0.25, 0.9], [0.25, 2.46], [0.22, 2.46]]]);
  wall('passageEnd', [[[-0.93, 0.9], [-0.9, 0.9], [-0.9, 1.12], [-0.93, 1.12]]]);
  wall('chamberWallL', [[[-0.93, 1.17], [-0.9, 1.17], [-0.9, 1.45], [-0.84, 1.53], [-0.87, 1.56], [-0.93, 1.47]]]);
  wall('chamberWallR', [[[-0.62, 1.17], [-0.59, 1.17], [-0.59, 1.47], [-0.65, 1.56], [-0.68, 1.53], [-0.62, 1.45]]]);
  wall('mainWallL', [
    [[-0.87, 1.56], [-0.84, 1.53], [-0.84, 2.7], [-0.87, 2.7]],
    [[-0.87, 2.81], [-0.84, 2.81], [-0.84, 2.85], [-0.87, 2.85]]
  ]);
  wall('mainWallR', [[[-0.68, 1.53], [-0.65, 1.56], [-0.65, 2.85], [-0.68, 2.85]]]);
  wall('mainCap', [[[-0.87, 2.85], [-0.65, 2.85], [-0.65, 2.88], [-0.87, 2.88]]]);
  wall('spoutPlates', [
    [[-0.87, 2.7], [-1.4, 2.6066], [-1.4, 2.5766], [-0.87, 2.67]],
    [[-0.87, 2.81], [-1.4, 2.7166], [-1.4, 2.7466], [-0.87, 2.84]]
  ]);

  // ── 밑 자리판(흡입 구멍)·출구 자리판 ──
  g.add(named(mesh(platWithHole(-0.93, 0.28, 0, 0.28, 0, 0.14, 0.08, 0.85, 0.05), iron), 'seatPlate'));
  g.add(named(mesh(platWithHole(-0.93, -0.59, 0, 0.28, -0.76, 0.14, 0.07, 1.12, 0.05), iron), 'outletSeat'));

  // ── 흡입관(반투명 0.6 이상이라야 지시선 대상) ──
  const pipe = mesh(lathe(tubeProfile(0.08, 0.095, 0.3, 0.85), 48), glass(0xcfe8ff, 0.62));
  pipe.name = 'suctionPipe';
  pipe.position.set(0, 0, 0.14);
  g.add(pipe);

  // ── 밸브 둘 ──
  const makeValve = (px: number, py: number, len: number, kx0: number, kx1: number, flapColor: number, prefix: string): THREE.Group => {
    const vg = new THREE.Group();
    vg.name = `${prefix}Valve`;
    vg.position.set(px, py, 0);
    vg.add(named(mesh(boxGeo(0, len, -0.009, 0.006, 0.012, 0.268), paint(flapColor)), `${prefix}Flap`));
    vg.add(named(mesh(boxGeo(kx0, kx1, 0.006, 0.036, 0.06, 0.22), brass()), `${prefix}Knob`));
    g.add(vg);
    const pin = mesh(zRod(0.008, -0.002, 0.282), steel());
    pin.name = `${prefix}Pin`;
    pin.position.set(px, py, 0);
    g.add(pin);
    return vg;
  };
  const suctionValve = makeValve(-0.105, 0.909, 0.2, 0.075, 0.125, 0xd8432f, 'suction');
  const outletValve = makeValve(-0.865, 1.179, 0.19, 0.07, 0.12, 0xe07b1f, 'outlet');

  // ── 피스톤 묶음(원점 = 피스톤 밑면 높이 pb) ──
  const pistonGroup = new THREE.Group();
  pistonGroup.name = 'pistonGroup';
  g.add(pistonGroup);
  pistonGroup.add(named(mesh(boxGeo(-0.215, 0.215, 0, 0.2, 0.004, 0.276), brass()), 'piston'));
  pistonGroup.add(
    named(
      mesh(merge([boxGeo(-0.2195, -0.215, 0.06, 0.14, 0.004, 0.276), boxGeo(0.215, 0.2195, 0.06, 0.14, 0.004, 0.276)]), rubber({ color: 0x3b2a1e })),
      'packing'
    )
  );
  const rodM = mesh(lathe(rodProfile(0.025, 0.2, 1.3), 32), steel());
  rodM.name = 'pumpRod';
  rodM.position.set(0, 0, 0.14);
  pistonGroup.add(rodM);
  pistonGroup.add(markPin(named(mesh(boxGeo(-0.03, 0.03, 1.3, 1.38, 0.12, 0.298), steel()), 'rodHead'), [0, 1.35, 0]));

  // ── 흔들 고리 귀(오른 끝이 실린더 왼벽 속) · 흔들 고리 ──
  const [Qx, Qy] = K450.Q;
  const lugShape = new THREE.Shape();
  lugShape.moveTo(-0.24, 2.28);
  lugShape.lineTo(-0.24, 2.4);
  lugShape.lineTo(Qx, Qy + 0.04);
  lugShape.absarc(Qx, Qy, 0.04, Math.PI / 2, (3 * Math.PI) / 2, false);
  lugShape.lineTo(-0.24, 2.28);
  g.add(markPin(named(mesh(zExt(lugShape, 0.22, 0.258), iron), 'linkLug'), [Qx, Qy, 0]));

  const link = new THREE.Group();
  link.name = 'link';
  link.position.set(Qx, Qy, 0);
  link.add(mesh(zExt(stadiumShape(0, 0, K450.LINK, 0, 0.05), 0.26, 0.298), steel()));
  g.add(link);

  // ── 핀 셋(메시 자리 = 핀 중심, z 범위는 지오메트리에서) ──
  const pinQ = named(mesh(zRod(0.012, 0.22, 0.3), steel()), 'pinQ');
  pinQ.position.set(Qx, Qy, 0);
  const pinA = named(mesh(zRod(0.012, 0.255, 0.348), steel()), 'pinA');
  const pinP = named(mesh(zRod(0.012, 0.118, 0.348), steel()), 'pinP');
  g.add(pinQ, pinA, pinP);

  // ── 손잡이(원점 P, x 축 = A → P) ──
  const handle = new THREE.Group();
  handle.name = 'handle';
  g.add(handle);
  const hMat = paint(0x3d5a80);
  const HZ = 0.323;
  const hp: V2[] = [
    [0, 0],
    [0.2482, 0.0285],
    [0.5563, -0.0674],
    [0.8179, -0.2999],
    [1.0359, -0.6342],
    [1.1842, -0.9626]
  ];
  const aPt: V2 = [-K450.ARM, 0];
  handle.add(armRod(aPt, hp[0]!, 0.022, HZ, hMat));
  for (let i = 0; i < hp.length - 1; i++) handle.add(armRod(hp[i]!, hp[i + 1]!, i >= 1 ? 0.028 : 0.022, HZ, hMat)); // 손으로 쥐는 쪽은 판화처럼 굵게
  handle.add(armRod(hp[hp.length - 1]!, [1.2261, -1.0504], 0.028, HZ, hMat)); // 마지막 점 → 손잡이 공(공이 떠 보이지 않게)
  const joint = new THREE.SphereGeometry(0.028, 20, 14);
  for (let i = 1; i < hp.length; i++) {
    const s = mesh(joint, hMat);
    s.position.set(hp[i]![0], hp[i]![1], HZ);
    handle.add(s);
  }
  const eye = zRod(0.035, 0.301, 0.345);
  for (const p of [aPt, hp[0]!]) {
    const e = mesh(eye, hMat);
    e.position.set(p[0], p[1], 0);
    handle.add(e);
  }
  const knob = named(mesh(new THREE.SphereGeometry(0.06, 28, 20), hMat), 'handleKnob');
  knob.position.set(1.2261, -1.0504, HZ);
  handle.add(knob);

  // ── 물탱크 · 받침 팔 · 우물 통 ──
  const cisternBody = merge([
    boxGeo(-1.85, -1.35, 2.2, 2.23, -0.02, 0.3),
    boxGeo(-1.85, -1.82, 2.23, 2.55, -0.02, 0.3),
    boxGeo(-1.38, -1.35, 2.23, 2.55, -0.02, 0.3),
    boxGeo(-1.82, -1.38, 2.23, 2.55, -0.02, 0.01)
  ]);
  g.add(named(mesh(cisternBody, wood(0x9a7448)), 'cistern'));
  g.add(named(mesh(boxGeo(-1.82, -1.38, 2.23, 2.55, 0.27, 0.3), clearGlass(0xcfe8ff, 0.06)), 'cisternFront'));
  g.add(
    named(
      mesh(
        zExt(
          shapeFrom([
            [-0.85, 2.0],
            [-0.85, 2.2],
            [-1.85, 2.2],
            [-1.85, 2.17],
            [-0.95, 2.0]
          ]),
          0.1,
          0.18
        ),
        iron
      ),
      'cisternBracket'
    )
  );
  const wellBody = merge([
    boxGeo(-0.4, 0.4, 0.18, 0.21, -0.02, 0.48),
    boxGeo(-0.37, 0.37, 0.21, 0.7, -0.02, 0.01),
    boxGeo(-0.4, -0.37, 0.21, 0.7, -0.02, 0.48),
    boxGeo(0.37, 0.4, 0.21, 0.7, -0.02, 0.48)
  ]);
  g.add(named(mesh(wellBody, wood(0x8a6a48)), 'well'));
  g.add(named(mesh(boxGeo(-0.37, 0.37, 0.21, 0.7, 0.45, 0.48), clearGlass(0xcfe8ff, 0.06)), 'wellFront'));

  // ── 물 ──
  g.add(flow(named(mesh(boxGeo(-0.368, 0.368, 0.212, 0.6, 0.012, 0.448), waterMat(0.6)), 'wellWater')));
  g.add(flow(named(mesh(boxGeo(-1.818, -1.382, 2.232, 2.45, 0.012, 0.268), waterMat(0.6)), 'cisternWater')));
  const pw = new THREE.CylinderGeometry(0.078, 0.078, 0.6, 40);
  pw.translate(0, 0.6, 0.14);
  const pipeWater = flow(named(mesh(pw, waterMat(0.6)), 'pipeWater'));
  pipeWater.renderOrder = 2; // 흡입관 겉보다 나중에 그려 속의 물이 또렷하게
  g.add(pipeWater);

  const waterCyl = flow(named(mesh(unitBox(), waterMat(0.6)), 'waterCyl'));
  waterCyl.position.set(0, 0.901, Z0);
  g.add(waterCyl);

  const outHole = new THREE.CylinderGeometry(0.068, 0.068, 0.05, 32);
  outHole.translate(-0.76, 1.145, 0.14);
  g.add(flow(named(mesh(merge([boxGeo(-0.898, -0.219, 0.902, 1.118, Z0, Z1), outHole]), waterMat(0.6)), 'waterPassage')));

  const waterHigh = new THREE.Group();
  waterHigh.name = 'waterHigh';
  flow(waterHigh);
  g.add(waterHigh);
  waterHigh.add(
    mesh(
      zExt(
        shapeFrom([
          [-0.898, 1.172],
          [-0.622, 1.172],
          [-0.622, 1.449],
          [-0.682, 1.532],
          [-0.838, 1.532],
          [-0.898, 1.449]
        ]),
        Z0,
        Z1
      ),
      waterMat(0.6)
    )
  );
  const riserWater = mesh(unitBox(), waterMat(0.6));
  riserWater.name = 'riserWater';
  riserWater.position.set(-0.76, 1.532, Z0);
  waterHigh.add(riserWater);

  // 주둥이 물: 평행사변형 기둥(꼭짓점 8 개를 매 프레임 갱신)
  const spGeo = new THREE.BufferGeometry();
  const spPos = new Float32Array(36 * 3);
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const spoutWater = flow(named(mesh(spGeo, waterMat(0.6)), 'spoutWater'));
  spoutWater.frustumCulled = false;
  g.add(spoutWater);
  const setSpout = (h: number): void => {
    const e = 0.002; // 아랫판 윗면에서 살짝 뜨게
    const q: V2[] = [
      [-0.87, 2.7 + e],
      [-1.4, 2.6066 + e],
      [-1.4, 2.6066 + e + h],
      [-0.87, 2.7 + e + h]
    ];
    const P: number[][] = [];
    for (const z of [Z0, Z1]) for (const p of q) P.push([p[0], p[1], z]);
    // 면 6 개(사각형) → 삼각형 12 개
    const quads = [
      [0, 1, 2, 3],
      [4, 7, 6, 5],
      [0, 4, 5, 1],
      [1, 5, 6, 2],
      [2, 6, 7, 3],
      [3, 7, 4, 0]
    ];
    let k = 0;
    for (const f of quads) {
      for (const idx of [f[0]!, f[1]!, f[2]!, f[0]!, f[2]!, f[3]!]) {
        const p = P[idx]!;
        spPos[k++] = p[0]!;
        spPos[k++] = p[1]!;
        spPos[k++] = p[2]!;
      }
    }
    spGeo.attributes.position!.needsUpdate = true;
    spGeo.computeVertexNormals();
    spGeo.computeBoundingSphere();
  };

  // ── 물 점 넷 ──
  const pipeDots = dotSet(6, 'pipeDots');
  const cylDots = dotSet(12, 'cylDots');
  const outDots = dotSet(20, 'outDots');
  const fallDots = dotSet(6, 'fallDots');
  g.add(pipeDots.group, cylDots.group, outDots.group, fallDots.group);

  // ── 흐름 화살표 셋(z 0.32 — 앞 유리 앞) ──
  const arrowSuction = flowArrow('arrowSuction', 0.25);
  arrowSuction.position.set(0.15, 0.48, 0.32);
  const arrowOutlet = flowArrow('arrowOutlet', 0.3);
  arrowOutlet.position.set(-0.55, 1.75, 0.32);
  const arrowPiston = flowArrow('arrowPiston', 0.16);
  g.add(arrowSuction, arrowOutlet, arrowPiston);

  crispInWater(g, ['suctionValve', 'suctionPin', 'outletValve', 'outletPin', 'pistonGroup', 'pipeDots', 'cylDots', 'outDots', 'fallDots']);

  // ── 이름표 열(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('손잡이', v3(1.75, 1.35, 0.5)), 'handleKnob'),
    leaderTo(tag('흔들 고리', v3(-0.7, 3.18, 0.5)), 'link'),
    leaderTo(tag('물탱크', v3(-1.75, 2.95, 0.5)), 'cistern'),
    leaderTo(tag('올림관', v3(-1.6, 1.9, 0.5)), 'mainWallL'),
    leaderTo(tag('출구 밸브', v3(-1.62, 1.52, 0.5)), 'outletFlap'),
    leaderTo(tag('밸브 방', v3(-1.6, 1.15, 0.5)), 'chamberWallL'),
    leaderTo(tag('흡입관', v3(-1.6, 0.65, 0.5)), 'suctionPipe'),
    leaderTo(tag('우물', v3(-1.6, 0.3, 0.6)), 'well'),
    leaderTo(tag('피스톤', v3(1.05, 0.8, 0.5)), 'piston'),
    leaderTo(tag('흡입 밸브', v3(1.05, 0.42, 0.5)), 'suctionFlap')
  );

  // ── 자세: 시간 t 만의 결정적 함수 ──
  let cur = state450(0);
  const setArrow = (a: THREE.Group, show: boolean, up: boolean, base: THREE.Vector3): void => {
    a.visible = show;
    if (!show) return;
    a.position.copy(base);
    a.rotation.z = up ? 0 : Math.PI;
  };
  const apply = (): void => {
    const s = state450(t);
    cur = s;
    pistonGroup.position.set(0, s.pb, 0);
    suctionValve.rotation.z = s.phiS * DEG;
    outletValve.rotation.z = s.phiO * DEG;

    link.rotation.z = s.lambda;
    pinA.position.set(s.A[0], s.A[1], 0);
    pinP.position.set(s.P[0], s.P[1], 0);
    handle.position.set(s.P[0], s.P[1], 0);
    handle.rotation.z = s.psi;

    // 수위
    waterCyl.scale.set(0.436, Math.max(0.001, s.pb - 0.001 - 0.901), Z1 - Z0);
    riserWater.scale.set(0.156, Math.max(0.001, s.L - 1.532), Z1 - Z0);
    const hSp = 0.05 * s.q;
    if (s.q < 0.02) spoutWater.visible = false;
    else {
      spoutWater.visible = true;
      setSpout(hSp);
    }

    pipeDots.place(s.pipeDots);
    cylDots.place(s.cylDots);
    outDots.place(s.outDots);
    fallDots.place(s.fallDots);

    // 화살표
    setArrow(arrowSuction, s.v > 0.02, true, v3(0.15, 0.48, 0.32));
    setArrow(arrowOutlet, s.v < -0.02, true, v3(-0.55, 1.75, 0.32));
    const pUp = s.v > 0;
    setArrow(arrowPiston, Math.abs(s.v) >= 0.02, pUp, v3(0.33, pUp ? s.pb + 0.1 : s.pb + 0.1 + 0.16, 0.32));
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.1, 1.8, 6.0], target: [-0.1, 1.68, 0.14] },
    notes: () => [
      { label: '피스톤', value: cur.v > 0.02 ? '올라감(빨아들임)' : cur.v < -0.02 ? '내려감(밀어냄)' : '멈춤' },
      { label: '흡입 밸브', value: cur.phiS > 1 ? '열림' : '닫힘' },
      { label: '출구 밸브', value: cur.phiO > 1 ? '열림' : '닫힘' },
      { label: '올림관 물', value: cur.phiO > 1 ? '올라가는 중' : '덮개가 붙듦' },
      {
        label: '메모',
        value:
          '피스톤이 속이 차 있어 물이 지나가지 못한다. 올릴 때는 흡입 밸브로 물을 빨아들이고, 내릴 때는 흡입 밸브가 닫혀 물이 옆 물길로 밀려 나가 출구 밸브를 열고 올림관으로 올라간다. 미는 힘으로 보내므로 아무리 멀고 높은 곳에도 보낼 수 있다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
