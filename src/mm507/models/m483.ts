// 483 건식 가스 계량기 — 풀무 같은 네 방이 번갈아 가스로 채워지며 두 판을 밀고, 두 판의 흔들 팔과 이음 막대가
// 크랭크(밸브 B)를 돌리고, 밸브가 구멍을 드러내거나 덮어 채울 방과 비울 방을 바꾼다. 채운 횟수는 문자판에 센다.
// 설계표 docs/mm507-sheets/483.md · 키트 kit/k483.ts. 크랭크 각 ψ = 296.565° + 45°·t 하나만 시간표, 나머지는 모두 ψ 에서 다시 계산.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { setMM } from '../kit/mm';
import { Bellows483, K483, along483, flowArrow483, slab483, state483, valveOutline483 } from '../kit/k483';
import { brass, castIron, copper, glass, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, lathe, merge, mesh, stadiumShape, tubeProfile } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const frac = (x: number): number => x - Math.floor(x);
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const { C, RC, LINK, F1, F2 } = K483;
const PORTS = K483.AZ;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 세로 원기둥: 반지름 r, y0 ~ y1, 자리 (x, z) */
function cylGeo(r: number, y0: number, y1: number, x: number, z: number, segs = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, segs);
  g.translate(x, (y0 + y1) / 2, z);
  return g;
}

/** 수평 직사각 판의 도형(u = x, v = −z) */
function rectShape(x0: number, x1: number, z0: number, z1: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(x0, -z1);
  s.lineTo(x1, -z1);
  s.lineTo(x1, -z0);
  s.lineTo(x0, -z0);
  s.closePath();
  return s;
}

/** 수평 판 구멍(세계 x, z 로 적는다) */
function holeXZ(x: number, z: number, r: number): THREE.Path {
  return circlePath(x, -z, r);
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 흐름 표시용 반투명 몸 — 안이 보이게 */
function seeThrough<T extends THREE.Material>(m: T, opacity: number): T {
  m.transparent = true;
  m.opacity = opacity;
  m.depthWrite = false;
  (m as unknown as THREE.Material).side = THREE.DoubleSide;
  return m;
}

/** 맑은 유리 — 광택막 없이 아주 옅게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/** 두 점 사이 속 빈 원기둥(양끝 열림) */
function tubeSeg(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 20, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  g.applyQuaternion(q);
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** 꺾은선 관: 마디마다 원기둥, 꺾인 곳에는 같은 지름 구 */
function pipeGeo(pts: THREE.Vector3[], r: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 1; i < pts.length; i++) parts.push(tubeSeg(pts[i - 1]!, pts[i]!, r));
  for (let i = 1; i < pts.length - 1; i++) {
    const s = new THREE.SphereGeometry(r, 16, 12);
    s.translate(pts[i]!.x, pts[i]!.y, pts[i]!.z);
    parts.push(s);
  }
  return merge(parts);
}

/** 가스 점 한 묶음: 한 색, 최대 n 개, 개수는 매 프레임 정함. 점 위에 또렷이 보이도록 반투명 물체 뒤에 그린다 */
class DotSet {
  readonly inst: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private n = 0;
  constructor(name: string, cap: number, color: number, r = 0.014) {
    const mat = glow(color, 0.8);
    mat.transparent = true;
    mat.opacity = 1;
    this.inst = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 12, 8), mat, cap);
    this.inst.name = name;
    this.inst.frustumCulled = false;
    this.inst.castShadow = false;
    this.inst.renderOrder = 3;
    this.inst.count = 0;
    setMM(this.inst, { kind: 'flow' });
  }
  begin(): void {
    this.n = 0;
  }
  push(p: THREE.Vector3): void {
    if (this.n >= this.inst.instanceMatrix.count) return;
    this.m.makeTranslation(p.x, p.y, p.z);
    this.inst.setMatrixAt(this.n++, this.m);
  }
  end(): void {
    this.inst.count = this.n;
    this.inst.instanceMatrix.needsUpdate = true;
  }
}

export default function buildM483(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  const stand = displayStand();
  g.add(stand);

  // ── 바닥 판 · 옆벽 둘(오른쪽에 들어오는 관 구멍) · 아래 뒤판 · 풀무 고정 판 셋 ──
  g.add(named(mesh(boxGeo(-1.1, 1.1, 0.18, 0.24, -0.22, 0.74), wood(0x765037)), 'basePlate'));

  const wallR = new THREE.Shape();
  wallR.moveTo(-0.735, 0.238);
  wallR.lineTo(0.215, 0.238);
  wallR.lineTo(0.215, 2.94);
  wallR.lineTo(-0.735, 2.94);
  wallR.closePath();
  wallR.holes.push(circlePath(-0.2, 2.8, 0.057)); // u = −z, 구멍 중심 z 0.20
  const wallRGeo = new THREE.ExtrudeGeometry(wallR, { depth: 0.13, bevelEnabled: false, curveSegments: 32 });
  wallRGeo.translate(0, 0, -0.065);
  wallRGeo.rotateY(Math.PI / 2);
  wallRGeo.translate(1.035, 0, 0);
  g.add(named(mesh(merge([boxGeo(-1.1, -0.97, 0.238, 2.94, -0.215, 0.735), wallRGeo]), wood(0xa97b4e)), 'sideWalls'));

  g.add(named(mesh(boxGeo(-0.975, 0.975, 0.238, 2.045, -0.245, -0.217), paint(0xe5dfd0)), 'backPlate'));

  g.add(
    named(
      mesh(
        merge([
          boxGeo(-0.972, -0.85, 0.238, 1.8, 0.03, 0.73),
          boxGeo(-0.11, 0.11, 0.238, 1.8, 0.03, 0.73),
          boxGeo(0.85, 0.972, 0.238, 1.8, 0.03, 0.73)
        ]),
        wood(0xd0ad75)
      ),
      'fixedBoards'
    )
  );

  // ── 선반: 윗판(네 구멍) · 아랫판(두 축 구멍) · 오른쪽 막음 · 길 뒤벽 → 속은 왼쪽 관으로 가는 나가는 길 ──
  const upper = rectShape(-0.972, 0.972, -0.216, 0.72);
  upper.holes.push(holeXZ(F1[0], F1[1], 0.024), holeXZ(F2[0], F2[1], 0.024), holeXZ(0, 0.46, 0.045), holeXZ(-0.8, 0.58, 0.052));
  const lower = rectShape(-0.972, 0.972, -0.216, 0.72);
  lower.holes.push(holeXZ(F1[0], F1[1], 0.024), holeXZ(F2[0], F2[1], 0.024));
  g.add(
    named(
      mesh(
        merge([
          slab483(upper, 2.16, 2.2),
          slab483(lower, 2.04, 2.07),
          boxGeo(0.22, 0.25, 2.07, 2.16, 0.28, 0.72),
          boxGeo(-0.97, 0.25, 2.07, 2.16, 0.28, 0.3)
        ]),
        wood(0x765037)
      ),
      'table'
    )
  );
  const pg = mesh(boxGeo(-0.965, 0.22, 2.07, 2.16, 0.712, 0.718), clearGlass(0xcfe8ff, 0.08));
  pg.castShadow = false;
  g.add(named(pg, 'passageGlass'));

  // ── 움직이는 판 둘(막대·혹 포함, 그룹 x 가 x₁·x₂) ──
  const plateMat = paint(0x2d718a);
  const makePlate = (side: 'L' | 'R'): THREE.Group => {
    const p = named(new THREE.Group(), side === 'L' ? 'plateL' : 'plateR');
    p.add(named(mesh(boxGeo(-0.06, 0.06, 0.5, 1.74, 0.05, 0.71), plateMat), `plateBody${side}`));
    p.add(named(mesh(cylGeo(0.018, 0.33, 1.94, 0, 0.38, 20), steel()), `plateRod${side}`));
    p.add(named(mesh(cylGeo(0.045, 1.882, 1.93, 0, 0.38, 32), castIron()), `rodStopTop${side}`));
    p.add(named(mesh(cylGeo(0.035, 0.315, 0.35, 0, 0.38, 32), castIron()), `rodStopBottom${side}`));
    return p;
  };
  const plateL = makePlate('L');
  const plateR = makePlate('R');
  g.add(plateL, plateR);

  // ── 주름 가죽 넷 ──
  const bellowsMat = new THREE.MeshStandardMaterial({
    color: 0x9a5b34,
    roughness: 0.9,
    opacity: 0.65,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    flatShading: true
  });
  const bellows = ['bellowsA', 'bellowsB', 'bellowsC', 'bellowsA2'].map((nm) => {
    const b = new Bellows483(bellowsMat);
    b.mesh.name = nm;
    g.add(b.mesh);
    return b;
  });

  // ── 흔들리는 세로 축 둘 · 아래 받침 · 긴 팔 · 위 팔 · 위 팔 핀 ──
  const footBearings = mesh(
    merge(
      [F1, F2].map(([x, z]) => {
        const l = lathe(tubeProfile(0.0225, 0.055, 0.238, 0.3), 32);
        l.translate(x, 0, z);
        return l;
      })
    ),
    castIron()
  );
  g.add(named(footBearings, 'footBearings'));

  const armShape = (): THREE.Shape => {
    const s = stadiumShape(0, 0, 0.447, 0, 0.075);
    const slot = new THREE.Path();
    slot.absarc(0.4475, 0, 0.0205, -Math.PI / 2, Math.PI / 2, false);
    slot.absarc(0.4, 0, 0.0205, Math.PI / 2, (3 * Math.PI) / 2, false);
    slot.closePath();
    s.holes.push(slot);
    return s;
  };
  const armGeo = (): THREE.BufferGeometry => merge([slab483(armShape(), 0.36, 0.42), slab483(armShape(), 1.82, 1.88)]);

  const makeRocker = (side: 'L' | 'R') => {
    const F = side === 'L' ? F1 : F2;
    const rocker = named(new THREE.Group(), `rocker${side}`);
    rocker.position.set(F[0], 0, F[1]);
    const shaftTop = side === 'L' ? 2.72 : 2.61;
    rocker.add(named(mesh(cylGeo(0.02, 0.242, shaftTop, 0, 0, 24), steel()), `rockShaft${side}`));
    // 긴 팔 위아래: 그룹 회전 −δ, 몸 로컬 +x 를 세계 +z 로(−90°)
    const arms = new THREE.Group();
    const armMesh = named(mesh(armGeo(), brass()), `swingArm${side}`);
    armMesh.rotation.y = -Math.PI / 2;
    arms.add(armMesh);
    rocker.add(arms);
    // 위 팔(파랑) + 핀 + 검사점: 세계 자세 −α
    const lever = new THREE.Group();
    const ly0 = side === 'L' ? 2.685 : 2.57;
    lever.add(named(mesh(slab483(stadiumShape(0, 0, 0.24, 0, 0.03), ly0, ly0 + 0.02), paint(0x2f65b6)), `topLever${side}`));
    const pinY: [number, number] = side === 'L' ? [2.64, 2.71] : [2.57, 2.63];
    lever.add(named(mesh(cylGeo(0.014, pinY[0], pinY[1], 0.24, 0, 20), brass()), `leverPin${side}`));
    const pt = named(new THREE.Object3D(), `leverPoint${side}`);
    pt.position.set(0.24, side === 'L' ? 2.66 : 2.61, 0);
    lever.add(pt);
    rocker.add(lever);
    g.add(rocker);
    return { arms, lever };
  };
  const rockL = makeRocker('L');
  const rockR = makeRocker('R');

  // ── 밸브 자리 · 구멍 그림자 · 밸브 축 받침 · 나눔 상자 ──
  const seatShape = new THREE.Shape();
  seatShape.absarc(C[0], -C[1], 0.21, 0, TAU, false);
  const portXZ = (k: number): [number, number] => [C[0] + K483.PORT_R * Math.cos(PORTS[k]!), C[1] + K483.PORT_R * Math.sin(PORTS[k]!)];
  for (let k = 0; k < 4; k++) seatShape.holes.push(holeXZ(portXZ(k)[0], portXZ(k)[1], 0.032));
  seatShape.holes.push(holeXZ(C[0], C[1], 0.045));
  g.add(named(mesh(slab483(seatShape, 2.198, 2.22), brass()), 'valveSeat'));
  g.add(
    named(
      mesh(
        merge(
          [0, 1, 2, 3].map((k) => {
            const [px, pz] = portXZ(k);
            return cylGeo(0.034, 2.199, 2.203, px, pz, 24);
          })
        ),
        paint(0x202428)
      ),
      'portShadows'
    )
  );

  const ringA = lathe(tubeProfile(0.0205, 0.045, 2.365, 2.385), 32);
  const ringB = lathe(tubeProfile(0.0205, 0.045, 2.45, 2.47), 32);
  ringA.translate(0, 0, C[1]);
  ringB.translate(0, 0, C[1]);
  g.add(
    named(
      mesh(
        merge([
          boxGeo(-0.31, -0.27, 2.198, 2.47, 0.44, 0.48),
          boxGeo(-0.31, -0.039, 2.365, 2.385, 0.44, 0.48),
          boxGeo(-0.31, -0.039, 2.45, 2.47, 0.44, 0.48),
          ringA,
          ringB
        ]),
        paint(0x6f8ba0)
      ),
      'valveBracket'
    )
  );
  g.add(named(mesh(boxGeo(-0.16, 0.16, 1.96, 2.045, 0.42, 0.68), paint(0x4f7391)), 'manifold'));

  // ── 크랭크와 밸브 회전체 ──
  const rotor = named(new THREE.Group(), 'valveRotor');
  rotor.position.set(C[0], 0, C[1]);
  rotor.add(named(mesh(cylGeo(0.018, 2.31, 2.575, 0, 0, 24), steel()), 'valveSpindle'));
  rotor.add(named(mesh(slab483(stadiumShape(0, 0, RC, 0, 0.035), 2.52, 2.55), paint(0xd8432f)), 'crank'));
  rotor.add(named(mesh(cylGeo(0.014, 2.53, 2.7, RC, 0, 20), brass()), 'crankPin'));
  const footShape = new THREE.Shape(valveOutline483(true).getPoints(48));
  footShape.holes.push(new THREE.Path(valveOutline483(false).getPoints(48)));
  rotor.add(named(mesh(slab483(footShape, 2.222, 2.25), paint(0xc7352e)), 'valveFoot'));
  const hood = mesh(slab483(new THREE.Shape(valveOutline483(true).getPoints(48)), 2.248, 2.32), clearGlass(0xe0483f, 0.4));
  hood.castShadow = false;
  setMM(hood, { kind: 'flow' }); // 앞면을 막지 않는 유리처럼 흐름을 읽는 표시용 몸
  rotor.add(named(hood, 'valveHood'));
  rotor.add(named(mesh(cylGeo(0.04, 2.385, 2.4, 0, 0, 32), steel()), 'spindleCollar'));
  const crankPointL = named(new THREE.Object3D(), 'crankPointL');
  crankPointL.position.set(RC, 2.66, 0);
  const crankPointR = named(new THREE.Object3D(), 'crankPointR');
  crankPointR.position.set(RC, 2.61, 0);
  rotor.add(crankPointL, crankPointR);
  g.add(rotor);

  // ── 이음 막대 둘 ──
  const linkShape = (): THREE.Shape => {
    const s = stadiumShape(0, 0, LINK, 0, 0.0225);
    s.holes.push(circlePath(0, 0, 0.0165), circlePath(LINK, 0, 0.0165));
    return s;
  };
  const linkL = named(mesh(slab483(linkShape(), 2.65, 2.67), paint(0x2e8b57)), 'linkL');
  const linkR = named(mesh(slab483(linkShape(), 2.6, 2.62), paint(0x2e8b57)), 'linkR');
  g.add(linkL, linkR);

  // ── 나가는 관(왼쪽) · 들어오는 관(오른쪽) ──
  const outlet = mesh(lathe(tubeProfile(0.048, 0.06, 2.19, 3.1), 40), seeThrough(steel(), 0.65));
  outlet.position.set(-0.8, 0, 0.58);
  outlet.castShadow = false;
  g.add(named(outlet, 'outletPipe'));
  const rimGeo = new THREE.TorusGeometry(0.055, 0.009, 8, 32);
  rimGeo.rotateX(Math.PI / 2);
  const rim = mesh(rimGeo, brass());
  rim.position.set(-0.8, 3.1, 0.58);
  g.add(named(rim, 'outletRim'));

  const inletGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.66, 40, 1, true);
  inletGeo.rotateZ(Math.PI / 2);
  inletGeo.translate(1.15, 2.8, 0.2);
  const inlet = mesh(inletGeo, seeThrough(copper(), 0.65));
  inlet.castShadow = false;
  g.add(named(inlet, 'inletPipe'));
  g.add(named(mesh(boxGeo(1.4, 1.48, 0.18, 2.748, 0.14, 0.26), wood(0x765037)), 'inletPost'));

  // ── 네 방 가스 관(구리, 투명) ──
  const BP = [
    [v(-0.14, 2.0, 0.6), v(-0.91, 2.0, 0.6), v(-0.91, 1.79, 0.6)],
    [v(-0.06, 1.97, 0.6), v(-0.06, 1.79, 0.6)],
    [v(0.06, 1.97, 0.6), v(0.06, 1.79, 0.6)],
    [v(0.14, 2.0, 0.6), v(0.91, 2.0, 0.6), v(0.91, 1.79, 0.6)]
  ];
  BP.forEach((pts, k) => {
    const pm = mesh(pipeGeo(pts, 0.028), seeThrough(copper(), 0.65));
    pm.castShadow = false;
    g.add(named(pm, ['pipeA', 'pipeB', 'pipeC', 'pipeD'][k]!));
  });
  const BPLEN = [0.98, 0.18, 0.18, 0.98];
  const BPN = [7, 3, 3, 7];

  // ── 다이얼 상자 · 문자판 · 눈금 · 바늘 ──
  const dialTop = rectShape(0.42, 0.965, -0.2, 0.4);
  dialTop.holes.push(holeXZ(F2[0], F2[1], 0.024));
  g.add(
    named(
      mesh(
        merge([
          boxGeo(0.42, 0.965, 2.2, 2.5, 0.38, 0.4),
          boxGeo(0.42, 0.44, 2.2, 2.5, -0.2, 0.38),
          boxGeo(0.945, 0.965, 2.2, 2.5, -0.2, 0.38),
          slab483(dialTop, 2.48, 2.5)
        ]),
        paint(0x566573)
      ),
      'dialBox'
    )
  );
  const faceGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.01, 48);
  faceGeo.rotateX(Math.PI / 2);
  faceGeo.translate(0.69, 2.35, 0.403);
  g.add(named(mesh(faceGeo, paint(0xf7f3e6)), 'dialFace'));
  const marks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 10; i++) {
    const a = i * 36 * DEG;
    const m = new THREE.BoxGeometry(0.006, 0.024, 0.003);
    m.rotateZ(-a);
    m.translate(0.69 + 0.113 * Math.sin(a), 2.35 + 0.113 * Math.cos(a), 0.4085);
    marks.push(m);
  }
  g.add(named(mesh(merge(marks), paint(0x202428)), 'dialMarks'));
  const pointer = named(new THREE.Group(), 'dialPointer');
  pointer.position.set(0.69, 2.35, 0.414);
  pointer.add(mesh(boxGeo(-0.006, 0.006, -0.018, 0.098, -0.0025, 0.0025), paint(0xd8261c)));
  g.add(pointer);
  const pinGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.022, 24);
  pinGeo.rotateX(Math.PI / 2);
  pinGeo.translate(0.69, 2.35, 0.409);
  g.add(named(mesh(pinGeo, steel()), 'dialPin'));

  // ── 가스 점(표시용): 방 속 · 방 연결 관 · 들어와 구멍으로 · 덮개 밑을 나가는 · 왼쪽 관으로 나가는 ──
  const ORANGE = 0xff9a1f;
  const PURPLE = 0x9b4fd0;
  const cellIn = new DotSet('cellDotsIn', 120, ORANGE, 0.02);
  const cellOut = new DotSet('cellDotsOut', 120, PURPLE, 0.02);
  const branchIn = new DotSet('branchDotsIn', 20, ORANGE);
  const branchOut = new DotSet('branchDotsOut', 20, PURPLE);
  const inletDots = new DotSet('inletDots', 32, ORANGE);
  const valveDots = new DotSet('valveDots', 28, PURPLE);
  const outletDots = new DotSet('outletDots', 24, PURPLE, 0.018);
  for (const d of [cellIn, cellOut, branchIn, branchOut, inletDots, valveDots, outletDots]) g.add(d.inst);

  const inletPath = (k: number): THREE.Vector3[] => {
    // 밸브 덮개(바깥 반지름 0.205, 윗면 2.32)를 뚫지 않게: 덮개 둘레를 돌아 구멍 위로 가서 곧게 내려감
    const [px, pz] = portXZ(k);
    const y = 2.336;
    const a0 = 32 * DEG;
    let a1 = PORTS[k]!;
    if (a1 - a0 > Math.PI) a1 -= TAU; // b 는 뒤쪽으로
    if (k === 2 && a1 < a0) a1 += TAU; // c 는 앞쪽으로 돌아감
    const pts = [v(1.46, 2.8, 0.2), v(0.75, 2.8, 0.2), v(0.5, 2.62, 0.66)];
    for (let i = 0; i <= 10; i++) {
      const a = a0 + ((a1 - a0) * i) / 10;
      pts.push(v(C[0] + 0.235 * Math.cos(a), y, C[1] + 0.235 * Math.sin(a)));
    }
    pts.push(v(px, y, pz), v(px, 2.225, pz));
    return pts;
  };
  const inletPaths = [0, 1, 2, 3].map(inletPath);
  const valvePath = (k: number): THREE.Vector3[] => {
    const [px, pz] = portXZ(k);
    return [v(px, 2.235, pz), v(0, 2.235, C[1]), v(0, 2.12, C[1])];
  };
  const outletPath = [v(0, 2.115, C[1]), v(-0.8, 2.115, 0.58), v(-0.8, 3.08, 0.58)];

  // ── 화살표(진짜 화살표만 kind 'arrow') ──
  const arrowInlet = flowArrow483([v(1.82, 2.8, 0.2), v(1.53, 2.8, 0.2)], ORANGE);
  arrowInlet.name = 'arrowInlet';
  const arrowOutlet = flowArrow483([v(-0.8, 3.02, 0.68), v(-0.8, 3.22, 0.68)], PURPLE);
  arrowOutlet.name = 'arrowOutlet';
  const turnPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 8; i++) {
    const phi = (-120 + (105 * i) / 8) * DEG;
    turnPts.push(v(0.18 * Math.cos(phi), 2.75, C[1] + 0.18 * Math.sin(phi)));
  }
  const turnArrow = flowArrow483(turnPts, 0xd8362f);
  turnArrow.name = 'turnArrow';
  g.add(arrowInlet, arrowOutlet, turnArrow);

  // 지시선 끝(그려지지 않는 작은 표식): 가죽은 앞으로 나온 가운데 주름, 세로 축은 선반 위로 보이는 곳.
  // 가장 가까운 점을 자동으로 고르면 고정 판·가죽 뒤에 숨은 자리를 가리킨다
  const mark = (name: string, x = 0, y = 0, z = 0): THREE.Mesh => {
    const m = named(new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 4), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), name);
    m.position.set(x, y, z);
    stand.add(m);
    return m;
  };
  const markA = mark('bellowsMarkA');
  const markA2 = mark('bellowsMarkA2');
  mark('shaftMark', F1[0], 2.42, F1[1] + 0.02);

  // ── 이름표 10 ──
  g.add(
    leaderTo(tag('A 풀무', v(-1.75, 1.2, 0.7)), 'bellowsMarkA'),
    leaderTo(tag('A′ 풀무', v(1.78, 1.4, 0.7)), 'bellowsMarkA2'),
    leaderTo(tag('B 밸브', v(-1.8, 1.8, 0.7)), 'valveFoot'),
    leaderTo(tag('움직이는 판', v(-1.72, 0.7, 0.75)), 'plateL'),
    leaderTo(tag('세로 축', v(-1.7, 2.38, 0.7)), 'shaftMark'),
    leaderTo(tag('이음 막대', v(-0.12, 3.32, 0.4)), 'linkL'),
    leaderTo(tag('크랭크', v(1.1, 3.32, 0.4)), 'crank'),
    leaderTo(tag('나가는 관', v(-1.6, 3.25, 0.5)), 'outletPipe'),
    leaderTo(tag('들어오는 관', v(1.85, 2.58, 0.45)), 'inletPipe'),
    leaderTo(tag('다이얼', v(1.8, 2.0, 0.65)), 'dialFace')
  );

  // ── 자세: 시간 t 만의 닫힌 식에서 매번 다시 계산 ──
  const placeLink = (m: THREE.Mesh, E: [number, number], P: [number, number]): void => {
    m.position.set(E[0], 0, E[1]);
    m.rotation.y = -Math.atan2(P[1] - E[1], P[0] - E[0]);
  };
  const sink = new THREE.Vector3();
  const apply = (): void => {
    const st = state483(t);
    rockL.arms.rotation.y = -st.delta1;
    rockL.lever.rotation.y = -st.alpha1;
    rockR.arms.rotation.y = -st.delta2;
    rockR.lever.rotation.y = -st.alpha2;
    plateL.position.x = st.x1;
    plateR.position.x = st.x2;
    const xL = [-0.85, st.x1 + 0.06, 0.11, st.x2 + 0.06];
    for (let k = 0; k < 4; k++) bellows[k]!.setSpan(xL[k]!, st.widths[k]!);
    for (const [m, k] of [[markA, 0], [markA2, 3]] as const) {
      const w = st.widths[k]!;
      const fold = Math.sqrt(Math.max(0, K483.FOLD * K483.FOLD - (w * w) / 4));
      m.position.set(xL[k]! + w / 2, k === 0 ? 1.2 : 1.35, K483.BZ + K483.HD - fold);
    }
    placeLink(linkL, st.E1, st.P);
    placeLink(linkR, st.E2, st.P);
    rotor.rotation.y = -st.psi;

    // 바늘: 오른쪽 세로 축의 반쪽 흔들림만 한 방향으로 전하는 숨은 걸쇠
    const n = Math.floor(t / 8);
    const tc = mod(t, 8);
    const q = tc < 4 ? Math.min(1, Math.max(0, (Math.atan(0.5) - st.delta2) / (2 * Math.atan(0.5)))) : 1;
    pointer.rotation.z = -18 * DEG * (n + q);

    for (const d of [cellIn, cellOut, branchIn, branchOut, inletDots, valveDots, outletDots]) d.begin();
    for (let k = 0; k < 4; k++) {
      const w = st.widths[k]!;
      const fill = st.filling[k]!;
      // 방 속 점 30 — 너비에 비례해 보이는 개수가 늘고 줆
      const vis = Math.floor((30 * w) / 0.51);
      for (let i = 0; i < vis; i++) {
        sink.set(
          xL[k]! + 0.015 + (w - 0.03) * frac(0.754878 * i + 0.3),
          1.12 + 0.3 * (2 * frac(0.56984 * i) - 1),
          0.38 + 0.025 * (2 * frac(0.618034 * i) - 1)
        );
        (fill ? cellIn : cellOut).push(sink);
      }
      // 방 연결 관 점: 채울 때는 방 쪽, 비울 때는 나눔 상자 쪽으로
      for (let j = 0; j < BPN[k]!; j++) {
        const s = mod((BPLEN[k]! * j) / BPN[k]! + 2 * w, BPLEN[k]!);
        (fill ? branchIn : branchOut).push(along483(BP[k]!, s / BPLEN[k]!));
      }
      if (fill) {
        const path = inletPaths[k]!;
        for (let j = 0; j < 12; j++) inletDots.push(along483(path, frac((j + (k % 2) * 0.5) / 12 + 1.1 * w)));
      } else {
        const path = valvePath(k);
        for (let j = 0; j < 7; j++) valveDots.push(along483(path, frac(j / 7 - 2 * w)));
      }
    }
    for (let j = 0; j < 24; j++) outletDots.push(along483(outletPath, frac(j / 24 + t / 2.4)));
    for (const d of [cellIn, cellOut, branchIn, branchOut, inletDots, valveDots, outletDots]) d.end();
    liters = (5 * t) / 8;
    bunch = n;
    angle = mod(45 * t, 360);
  };
  let liters = 0;
  let bunch = 0;
  let angle = 0;
  apply();

  return {
    group: g,
    view: { pos: [0.35, 3.3, 5.8], target: [0.08, 1.62, 0.25] },
    notes: () => [
      { label: '밸브 각', value: angle.toFixed(0) + '°' },
      { label: '네 방을 모두 채운 횟수', value: String(bunch) },
      { label: '지나간 가스', value: liters.toFixed(1) + ' 리터' },
      { label: '메모', value: '주황은 들어오는 가스, 보라는 나가는 가스이다. 두 판의 움직임이 사분의 일 바퀴 어긋나서 늘 한 방 이상이 크랭크를 움직인다' },
      { label: '메모', value: '두 이음 막대가 크랭크를 돌리고, 크랭크에 붙은 밸브 B 가 드러난 방은 채우고 덮인 방은 비운다' },
      { label: '메모', value: '한 바퀴를 5 리터로 정했다. 문자판과 속의 걸쇠, 네 관, 들어오는 관은 보충이며 문자판 바늘 한 바퀴는 100 리터이다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
