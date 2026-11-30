// 465 시소식 펌프 한 쌍 — 사람이 시소 막대 위에서 좌우로 무게를 옮기면 막대가 ±18° 흔들리고,
// 받침점 양쪽 같은 거리에 달린 펌프 막대 둘이 피스톤 둘을 엇갈려 오르내린다. 내려가는 쪽은 토출 덮개(자홍)가 열려 물을 Y 자 관으로 밀고,
// 올라가는 쪽은 흡입 덮개(주황)가 열려 구덩이 물을 빨아올린다. 두 물이 한 관으로 올라가 오른쪽 위 입에서 거의 끊이지 않고 나와 물받이로 떨어진다.
// 설계표 docs/mm507-sheets/465.md · 키트 kit/k465.ts. 막대 각 θ(t) 하나만 입력, 나머지는 t 만의 닫힌 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import { K465, N_DOTS465, dots465, flowArrow465, makeDots465, outCurve465, person465, posePerson465, pump465, state465 } from '../kit/k465';
import { brass, castIron, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, lathe, merge, mesh, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';

/** 흐림 없는 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/**
 * 물속 부품·물 점을 물보다 나중에 한 번 더 그려 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로.
 * 부품은 본 메시를 불투명으로 남겨 두고(그늘 계산에서 빠지면 뒤쪽 구멍·다리 그늘이 비쳐 보인다) 같은 모양의 겹쳐 그리기만 더한다. 점은 본 메시를 나중에 그린다.
 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  const found = new Set<THREE.Mesh>();
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh === true) found.add(c as THREE.Mesh);
    });
  });
  for (const m of found) {
    const mat = m.material as THREE.Material;
    if (/dot|pocket|bucketAir/i.test(m.name)) {
      mat.transparent = true;
      m.renderOrder = 3;
      continue;
    }
    const over = mat.clone();
    over.transparent = true;
    let twin: THREE.Mesh;
    if (m instanceof THREE.InstancedMesh) {
      const im = new THREE.InstancedMesh(m.geometry, over, m.count);
      im.instanceMatrix = m.instanceMatrix; // 본 메시와 같은 자리표
      im.frustumCulled = false;
      twin = im;
    } else twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 3;
    setMM(twin, { kind: 'flow' }); // 겹쳐 그리기 — 검사·지시선에서 뺀다
    m.add(twin);
  }
}

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const { PY, ROD, XB, ZP } = K465;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 모양을 z0 ~ z1 로 압출(모따기 없음) */
function zExt(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 24 });
  g.translate(0, 0, z0);
  return g;
}

/** z 축 원기둥(z0 ~ z1) */
function zCyl(r: number, z0: number, z1: number, segs = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** (x, −z) 평면 모양을 y0 ~ y1 로 눕혀 압출 */
function yExt(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 24 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

const rect = (x0: number, y0: number, x1: number, y1: number): THREE.Shape =>
  shapeFrom([
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1]
  ]);

export default function buildM465(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 땅 둘 · 구덩이 바닥 · 구덩이 물 ──
  const earth = (): THREE.Material => paint(0x7a6448);
  g.add(
    named(mesh(boxGeo(-1.95, -0.66, 0.18, 0.915, -0.25, 0.55), earth()), 'groundL'),
    named(mesh(boxGeo(0.66, 1.95, 0.18, 0.915, -0.25, 0.55), earth()), 'groundR'),
    // 양 끝을 땅 옆면에 0.005 묻어 면이 겹치지 않게
    named(mesh(boxGeo(-0.665, 0.665, 0.18, 0.21, -0.25, 0.55), earth()), 'pitFloor'),
    named(mesh(boxGeo(-0.657, 0.657, 0.392, 0.4, 0.536, 0.5395), paint(0x1f6fd0)), 'waterLine')
  );
  // 물 묶음 — 물 덩어리와 물 점은 한 묶음(물 속을 지나는 점·잠긴 관은 겹침이 아니다)
  const waters = named(new THREE.Group(), 'waters');
  g.add(waters);
  // 구덩이 물: 흡입관이 지나는 자리에 구멍(관 바깥 0.05 + 0.002)
  const pitShape = shapeFrom([
    [-0.658, -0.54],
    [0.658, -0.54],
    [0.658, 0.24],
    [-0.658, 0.24]
  ]);
  pitShape.holes.push(circlePath(-XB, -ZP, 0.052), circlePath(XB, -ZP, 0.052));
  waters.add(named(mesh(yExt(pitShape, 0.212, 0.4), clearGlass(0x2f8fe0, 0.5)), 'pitWater'));

  // 구덩이 물 뒤를 막는 불투명 물빛 판 · 펌프 뒤 밝은 판(펌프 속이 또렷이 보이게)
  const pitBack = named(mesh(boxGeo(-0.659, 0.659, 0.211, 0.399, -0.249, -0.243), paint(0x7cc0f2)), 'pitBack');
  setMM(pitBack, { kind: 'flow' });
  g.add(pitBack);

  // ── 작업대(앞 널·뒤 널, 가운데 구멍) ──
  const plank = (z0: number, z1: number): THREE.BufferGeometry => {
    const s = rect(-1.0, 1.6, 1.0, 1.74);
    s.holes.push(circlePath(0, PY, 0.028));
    return zExt(s, z0, z1);
  };
  g.add(named(mesh(merge([plank(0.34, 0.46), plank(-0.25, -0.175)]), wood(0x9a7448)), 'platform'));

  // ── 다리 넷과 빗대 넷(한 메시) ──
  const legGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const x0 = sx > 0 ? 0.73 : -0.87;
    const x1 = sx > 0 ? 0.87 : -0.73;
    legGeos.push(boxGeo(x0, x1, 0.915, 1.6, 0.35, 0.45), boxGeo(x0, x1, 0.915, 1.6, -0.245, -0.18));
    // 빗대: 다리 속 0.02 에서 시작해 받침 밑면 안쪽으로
    const pts: V2[] = [
      [sx * 0.75, 1.22],
      [sx * 0.75, 1.3],
      [sx * 0.48, 1.6],
      [sx * 0.41, 1.6]
    ];
    if (sx < 0) pts.reverse();
    legGeos.push(zExt(shapeFrom(pts), 0.36, 0.44), zExt(shapeFrom(pts), -0.24, -0.185));
  }
  g.add(named(mesh(merge(legGeos), wood(0x7a5a3a)), 'legs'));

  // ── 받침 핀 · 굴림 통 둘(고정) ──
  g.add(
    named(mesh(zCyl(0.03, -0.24, 0.472), steel()), 'pivotPin').translateY(PY),
    named(
      mesh(
        merge([
          (() => {
            const a = lathe(tubeProfile(0.0285, 0.05, -0.175, 0.097), 32);
            a.rotateX(Math.PI / 2);
            return a;
          })(),
          (() => {
            const a = lathe(tubeProfile(0.0285, 0.05, 0.203, 0.34), 32);
            a.rotateX(Math.PI / 2);
            return a;
          })()
        ]),
        brass()
      ),
      'spacers'
    ).translateY(PY)
  );

  // ── 막대 묶음(받침점 원점, rotation.z = θ) ──
  const beamGroup = named(new THREE.Group(), 'beamGroup');
  beamGroup.position.set(0, PY, 0);
  g.add(beamGroup);

  const beamShape = rect(-1.36, -0.04, 1.36, 0.04);
  beamShape.holes.push(circlePath(0, 0, 0.032));
  beamGroup.add(
    named(mesh(zExt(beamShape, 0.1, 0.2), paint(0x2f6db5)), 'beam'),
    named(mesh(boxGeo(0.8, 0.95, -0.012, 0.012, 0.198, 0.206), paint(0xf2b619)), 'beamMark')
  );
  for (const s of [-1, 1] as const) {
    const ball = named(mesh(new THREE.SphereGeometry(0.155, 36, 24), castIron()), s < 0 ? 'ballL' : 'ballR');
    ball.position.set(s * 1.45, 0, 0.15);
    beamGroup.add(ball);
  }
  const steps = named(mesh(merge([boxGeo(-0.45, -0.31, 0.038, 0.07, -0.06, 0.2), boxGeo(0.31, 0.45, 0.038, 0.07, -0.06, 0.2)]), wood(0xc09058)), 'steps');
  steps.userData.mm = { point: [0.38, 0.07, 0.04] }; // 연결 검사: 오른발 밑이 닿는 자리
  beamGroup.add(
    steps,
    named(mesh(merge([boxGeo(-0.575, -0.525, -0.03, 0.69, 0.198, 0.278), boxGeo(0.525, 0.575, -0.03, 0.69, 0.198, 0.278)]), darkSteel()), 'uprights')
  );
  const railGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.6, 24);
  railGeo.rotateZ(Math.PI / 2);
  const rail = named(mesh(railGeo, wood(0xb5763a)), 'rail');
  rail.position.set(0, 0.69, 0.26);
  rail.userData.mm = { point: [-0.4, 0, 0] }; // 연결 검사: 왼손이 쥔 자리
  beamGroup.add(rail);
  // 위 핀 둘: 로컬 원점 (∓0.36, 0, 0.24), 원기둥은 원점에서 −0.12 ~ 0.028
  for (const s of [-1, 1] as const) {
    const pin = named(mesh(zCyl(0.016, -0.12, 0.028, 20), steel()), s < 0 ? 'topPinL' : 'topPinR');
    pin.position.set(s * 0.36, 0, ZP);
    beamGroup.add(pin);
  }

  // ── 사람(발·손은 막대 묶음의 자식) ──
  const person = person465();
  g.add(person.group);
  beamGroup.add(person.feet.L, person.feet.R, person.hands.L, person.hands.R);
  person.feet.R.userData.mm = { point: [0, -0.033, 0] }; // 연결 검사: 발 밑면(디딤판 윗면 0.070)

  // ── 펌프 둘, 피스톤 둘, 펌프 막대 둘 ──
  const pumps = { L: pump465('L'), R: pump465('R') };
  g.add(pumps.L.group, pumps.R.group);
  for (const nm of ['L', 'R'] as const) {
    const mv: THREE.Object3D[] = [];
    pumps[nm].group.traverse((o) => {
      if (o.name === 'valveWater' || o.name === `barrelWater${nm}`) mv.push(o);
    });
    // 덮개는 물 속에서 움직이는 부품이라 물 묶음에 함께 둔다. 펌프 그룹은 원점·단위 변환이라 세계 좌표 그대로
    mv.push(pumps[nm].suctionFlap, pumps[nm].deliveryFlap);
    mv.forEach((o) => waters.add(o));
  }

  const pistons = {} as Record<'L' | 'R', THREE.Group>;
  const rods = {} as Record<'L' | 'R', THREE.Mesh>;
  for (const [nm, s] of [['L', -1], ['R', 1]] as const) {
    const pg = named(new THREE.Group(), `piston${nm}`);
    const bodyGeo = new THREE.CylinderGeometry(0.108, 0.108, 0.07, 36);
    bodyGeo.translate(0, -0.06, 0);
    const body = named(mesh(bodyGeo, paint(0xd8432f)), `pistonBody${nm}`);
    const ears = named(
      mesh(
        merge([boxGeo(-0.025, 0.025, -0.028, 0.022, 0.022, 0.036), boxGeo(-0.025, 0.025, -0.028, 0.022, -0.036, -0.022)]),
        steel()
      ),
      `pistonEars${nm}`
    );
    const pin = named(mesh(zCyl(0.016, -0.04, 0.04, 20), steel()), `pistonPin${nm}`);
    pg.add(body, ears, pin);
    pg.position.set(s * XB, 0.8, ZP);
    g.add(pg);
    pistons[nm] = pg;

    const rs = stadiumShape(0, 0, ROD, 0, 0.024);
    rs.holes.push(circlePath(0, 0, 0.018), circlePath(ROD, 0, 0.018));
    const rod = named(mesh(zExt(rs, 0.222, 0.258), steel()), `pumpRod${nm}`);
    g.add(rod);
    rods[nm] = rod;
  }

  // ── 받침 널(구멍 둘) ──
  const shelfShape = shapeFrom([
    [-0.68, -0.43],
    [0.68, -0.43],
    [0.68, -0.05],
    [-0.68, -0.05]
  ]);
  shelfShape.holes.push(circlePath(-XB, -ZP, 0.052), circlePath(XB, -ZP, 0.052));
  g.add(named(mesh(yExt(shelfShape, 0.42, 0.46), wood(0x6a4a2a)), 'pumpShelf'));

  // ── 흡입관 둘(유리) + 속 물 ──
  for (const [nm, s] of [['L', -1], ['R', 1]] as const) {
    const pipe = named(mesh(lathe(tubeProfile(0.037, 0.05, 0.25, 0.462), 32), clearGlass(0xcfe8ff, 0.12)), `suction${nm}`);
    pipe.position.set(s * XB, 0, ZP);
    const wGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.22, 24);
    wGeo.translate(0, 0.362, 0);
    const w = named(mesh(wGeo, clearGlass(0x1f7fe0, 0.65)), `suctionWater${nm}`);
    w.position.set(s * XB, 0, ZP);
    g.add(pipe);
    waters.add(w);
  }

  // ── 갈래 관 둘 · 이음 구 · 이음 관과 테 ──
  for (const [nm, s] of [['L', -1], ['R', 1]] as const) {
    const a = v(s * 0.13, 0.618, ZP);
    const b = v(0, 0.8, ZP);
    const dir = b.clone().sub(a);
    const len = dir.length();
    dir.normalize();
    const geo = lathe(tubeProfile(0.03, 0.04, 0, len), 32);
    const br = named(mesh(geo, clearGlass(0xcfe8ff, 0.06)), `branch${nm}`);
    const wg = new THREE.CylinderGeometry(0.0285, 0.0285, len - 0.05, 24);
    wg.translate(0, (len - 0.05) / 2, 0);
    const bw = named(mesh(wg, clearGlass(0x1f7fe0, 0.6)), `branchWater${nm}`);
    bw.position.copy(a);
    bw.quaternion.setFromUnitVectors(v(0, 1, 0), dir);
    waters.add(bw);
    br.position.copy(a);
    br.quaternion.setFromUnitVectors(v(0, 1, 0), dir);
    g.add(br);
  }
  const junction = named(mesh(new THREE.SphereGeometry(0.055, 28, 20), brass()), 'junction');
  junction.position.set(0, 0.8, ZP);
  const coupling = named(
    mesh(
      merge([
        lathe(tubeProfile(0.03, 0.045, 0.8, 1.0), 32),
        lathe(tubeProfile(0.044, 0.085, 0.87, 0.895), 32),
        lathe(tubeProfile(0.044, 0.085, 0.945, 0.97), 32)
      ]),
      brass()
    ),
    'coupling'
  );
  coupling.position.set(0, 0, ZP);
  g.add(junction, coupling);

  // ── 내보내는 관 · 속 물 · 입 · 조임쇠 ──
  const curve = outCurve465();
  const curveLen = curve.getLength();
  g.add(named(mesh(new THREE.TubeGeometry(curve, 120, 0.035, 14, false), clearGlass(0xcfe8ff, 0.06)), 'outPipe'));
  waters.add(named(mesh(new THREE.TubeGeometry(curve, 120, 0.027, 12, false), clearGlass(0x1f7fe0, 0.65)), 'outPipeWater'));
  const end = curve.getPoint(1);
  const tan = curve.getTangent(1).normalize();
  const mouth = named(mesh(lathe(tubeProfile(0.03, 0.045, -0.04, 0), 32), brass()), 'pipeMouth');
  mouth.position.copy(end);
  mouth.quaternion.setFromUnitVectors(v(0, 1, 0), tan);
  g.add(mouth, named(mesh(boxGeo(0.52, 0.6, 1.64, 1.73, -0.178, -0.16), darkSteel()), 'pipeClamp'));

  // ── 물받이 + 물 ──
  const W = 0.02;
  g.add(
    named(
      mesh(
        merge([
          boxGeo(1.16, 1.9, 0.915, 0.935, -0.25, -0.03),
          boxGeo(1.16, 1.16 + W, 0.935, 1.05, -0.25, -0.03),
          boxGeo(1.9 - W, 1.9, 0.935, 1.05, -0.25, -0.03),
          boxGeo(1.16 + W, 1.9 - W, 0.935, 1.05, -0.25, -0.25 + W),
          boxGeo(1.16 + W, 1.9 - W, 0.935, 1.05, -0.03 - W, -0.03)
        ]),
        wood(0x9a7448)
      ),
      'trough'
    ),
  );
  waters.add(named(mesh(boxGeo(1.182, 1.878, 0.937, 1.0, -0.228, -0.052), clearGlass(0x2f8fe0, 0.6)), 'troughWater'));

  // ── 물 점 82(표시용) · 힘 화살표 둘 ──
  const dotGeo = new THREE.SphereGeometry(0.016, 10, 8);
  const dotMat = glow(0xd8f2ff, 0.6);
  const dotMeshes: THREE.Mesh[] = [];
  for (let j = 0; j < N_DOTS465; j++) {
    const m = named(mesh(dotGeo, dotMat), 'waterDots');
    m.castShadow = false;
    dotMeshes.push(m);
    waters.add(m);
  }
  const dots = makeDots465();

  const pushL = named(flowArrow465([v(-0.95, 2.45, 0.55), v(-0.95, 2.1, 0.55)], 0xd8432f), 'pushL');
  const pushR = named(flowArrow465([v(0.95, 2.45, 0.55), v(0.95, 2.1, 0.55)], 0xd8432f), 'pushR');
  g.add(pushL, pushR);

  // ── 이름표 열(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('지렛대', v(-1.6, 2.45, 0.5)), 'beam'),
    leaderTo(tag('공 추', v(-1.65, 1.15, 0.6)), 'ballL'),
    leaderTo(tag('손잡이', v(-0.95, 2.85, 0.5)), 'rail'),
    leaderTo(tag('사람', v(0.9, 2.95, 0.5)), 'personBody'),
    leaderTo(tag('작업대', v(1.6, 1.45, 0.6)), 'platform'),
    leaderTo(tag('펌프 통', v(-1.3, 0.82, 0.7)), 'barrelRimsL'),
    leaderTo(tag('피스톤', v(1.25, 0.82, 0.7)), 'pistonBodyR'),
    leaderTo(tag('흡입 밸브', v(1.3, 0.42, 0.75)), 'suctionFlapR'),
    leaderTo(tag('토출 밸브', v(-1.25, 0.42, 0.75)), 'deliveryFlapL'),
    leaderTo(tag('나가는 관', v(1.65, 2.6, 0.4)), 'pipeMouth')
  );

  waters.traverse((o) => {
    if (/^(pitWater|suctionWater|outPipeWater|troughWater|waterDots|valveWater|branchWater|barrelWater)/.test(o.name)) setMM(o, { kind: 'flow' });
  });
  crispInWater(g, ['suctionFlapL', 'suctionFlapR', 'deliveryFlapL', 'deliveryFlapR', 'waterDots', 'pistonL', 'pistonR', 'pumpRodL', 'pumpRodR']);

  // ── 자세: 시간 t 만의 결정적 함수 ──
  const apply = (): void => {
    const st = state465(t);
    beamGroup.rotation.z = st.theta;
    for (const [nm, s] of [['L', -1], ['R', 1]] as const) {
      const ps = st[nm];
      pistons[nm].position.y = ps.Y;
      const dx = s * XB - ps.Q[0];
      const dy = ps.Y - ps.Q[1];
      rods[nm].position.set(ps.Q[0], ps.Q[1], 0);
      rods[nm].rotation.z = Math.atan2(dy, dx);
      const pump = pumps[nm];
      const h = ps.Y - 0.097 - 0.482;
      pump.barrelWater.scale.y = h;
      pump.barrelWater.position.y = 0.482 + h / 2;
      pump.suctionFlap.rotation.z = -s * ps.suction;
      pump.deliveryFlap.rotation.z = -s * ps.delivery;
    }
    posePerson465(person, st.theta);
    pushL.visible = st.vR > 0.03;
    pushR.visible = st.vR < -0.03;
    dots465(t, st, curve, curveLen, dots);
    for (let k = 0; k < N_DOTS465; k++) {
      dotMeshes[k]!.position.copy(dots.pos[k]!);
      dotMeshes[k]!.visible = dots.on[k]!;
    }
  };
  apply();

  const verb = (vel: number): string => (vel < -0.02 ? '밀어냄(토출 밸브 열림)' : vel > 0.02 ? '빨아들임(흡입 밸브 열림)' : '방향을 바꿈');
  return {
    group: g,
    view: { pos: [0.1, 1.8, 6.2], target: [0.1, 1.65, 0.15] },
    notes: () => {
      const st = state465(t);
      return [
        { label: '지렛대 각', value: (st.theta / DEG).toFixed(1) + '°' },
        { label: '왼쪽 펌프', value: verb(st.vL) },
        { label: '오른쪽 펌프', value: verb(st.vR) },
        { label: '피스톤 행정', value: '0.22 (막대 ±18°)' },
        {
          label: '메모',
          value: '펌프 막대 둘이 받침점 양쪽 같은 거리에 달려 있어 한쪽 피스톤이 내려가면 다른 쪽은 올라간다. 한쪽이 물을 밀어내는 동안 다른 쪽은 빨아들이므로 물이 거의 끊이지 않는다'
        },
        {
          label: '메모',
          value: '사람은 손잡이를 잡고 몸무게를 좌우로 옮겨 누르기만 하면 된다. 양 끝의 무거운 공은 시소처럼 균형을 이루며 흔들림을 고르게 이어 준다. 관 속 물의 빠르기는 보기 쉽게 줄여 그렸다'
        }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
