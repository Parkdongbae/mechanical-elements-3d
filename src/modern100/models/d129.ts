// 129 버스의 밀어 여는 문 — 공기 실린더가 막대로 크랭크를 밀어 돌림 기둥을 돌리고, 기둥의 위·아래 팔이 문짝을 밖으로 내밀며 옆으로 옮긴다.
// 평행 유지 막대가 팔과 평행사변형을 이뤄 문짝은 돌지 않는다. 설계표 docs/modern100-sheets/129.md · 식은 kit/k129.ts.
// 자동 움직임은 시각 t 만의 닫힌 식(T = 10 초). 조작 값은 부드럽게 따라가고(재생 중), 정지 중에는 바로 목표 자세로 간다.
// 좌표는 세계 좌표(x 버스 길이 방향, z + 차 바깥). 기둥·막대 그룹은 rotation.y = −θ, 문짝 그룹은 돌지 않고 (cx, 0, zi)로만 옮긴다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, pathFrom, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k129';
import { MdTone, mdPluck } from '../sound';

const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const SKY = 0x6fc3ff;
const GRAY = 0xb0b8c0;
const GREEN = 0x3aa36b;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;

/** 모양 점들(x, z)로 만든 수평 입체 y0 ~ y1 */
function prismPts(pts: V2[], y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shapeFrom(pts), y1 - y0, 0, 4);
  g.rotateX(Math.PI / 2); // 모양 (x, y) → 세계 (x, ·, z = y)
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 원기둥(축 y) 중심 (cx, cz) */
function cylY(r: number, y0: number, y1: number, cx: number, cz: number, segs = 32): THREE.BufferGeometry {
  return cylGeo('y', r, y0, y1, cx, cz, segs);
}

/** 구멍 있는 원통(축 y) 중심 (cx, cz) */
function tubeY(rIn: number, rOut: number, y0: number, y1: number, cx: number, cz: number, segs = 40): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, y0, y1, 0), segs);
  g.translate(cx, 0, cz);
  return g;
}

/**
 * 굽은 팔 모양(평면 폭 2·hw, 높이 y0~y1): 점들을 잇는 막대 + 꺾인 곳은 둥근 원기둥.
 * 처음과 끝은 trim0·trim1 만큼 줄여 기둥 쪽 통·끝 눈 속에서 끝난다.
 */
function bentBar(pts: V2[], hw: number, y0: number, y1: number, trim0: number, trim1: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 1; i < pts.length; i++) {
    let a = pts[i - 1]!;
    let b = pts[i]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const ux = dx / len;
    const uz = dz / len;
    if (i === 1) a = [a[0] + ux * trim0, a[1] + uz * trim0];
    if (i === pts.length - 1) b = [b[0] - ux * trim1, b[1] - uz * trim1];
    const nx = -uz * hw;
    const nz = ux * hw;
    parts.push(prismPts([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], y0, y1));
  }
  for (let i = 1; i < pts.length - 1; i++) parts.push(cylY(hw, y0, y1, pts[i]![0], pts[i]![1], 20));
  return merge(parts);
}

/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.012, 0.012, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.036, 0.08, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.04, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
  for (const o of [bar, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
  }
  grp.add(bar, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, bar, head };
}

function setArrowLen(a: Arrow, len: number): void {
  const l = Math.max(0.01, len - 0.08);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

/** 길이 비율로 점을 돌려주는 곡선(관 만들기용) */
class PolyCurve extends THREE.Curve<THREE.Vector3> {
  private readonly tmp: K.V3 = [0, 0, 0];
  constructor(private readonly poly: K.Poly) {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    K.polyAt(this.poly, t, this.tmp);
    return target.set(this.tmp[0], this.tmp[1], this.tmp[2]);
  }
}

interface TagDef {
  stages: number[];
  text: string;
  k: number;
  pos: [number, number, number];
  tip: THREE.Object3D;
  parent: THREE.Object3D;
  still?: boolean;
}

export default function buildD129(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.2, 2.0));

  // ───────────── 재질 ─────────────
  const matFloor = paint(0x6b7480);
  const matWall = paint(0xe8ecef, { roughness: 0.55 });
  const matBand = paint(GREEN);
  const matWin = paint(0x33414d, { roughness: 0.3 });
  const matMetal = paint(0x8fa2af, { metalness: 0.3, roughness: 0.4 });
  const matPin = steel();
  const matGuidePin = paint(0x9aa3ad, { metalness: 0.4, roughness: 0.35 });
  const matValve = paint(0x56606a);
  const matMuff = paint(0x27313a);
  const matPipe = paint(0x9aa3ad, { metalness: 0.3, roughness: 0.4 });
  const matHoseOpen = paint(0x5fb4e8);
  const matHoseClose = paint(GRAY);
  const matLeaf = paint(GREEN);
  matLeaf.side = THREE.DoubleSide;
  const matPane = paint(0x8fbfd6, { roughness: 0.2 });
  const matBracket = paint(0x2c8a55);
  const matColumn = paint(0x27313a);
  const matArm = paint(BLUE);
  const matCrank = paint(0x4d5a64);
  const matLink = paint(ORANGE);
  const matCyl = paint(0x5f7d95, { metalness: 0.3, roughness: 0.4 });
  const matRod = steel();
  for (const m of [matHoseOpen, matHoseClose]) m.side = THREE.DoubleSide;

  // ───────────── 고정 부품 ─────────────
  // 버스 바닥(문 구멍 아래도 이어져 문턱이 된다). 설계표는 아래 0.20 이었으나 전시대(0.18)와 닿게 0.18 로 내렸다
  g.add(named(mesh(boxGeo(-1.95, 1.6, 0.18, 0.26, -0.9, 0), matFloor), 'busFloor'));
  // 차 옆벽 z −0.06~0: 문 구멍 x ±0.57, y 0.26~2.50.
  // 위 막이(y 2.50~2.90) 가운데 x −1.05~1.60 은 따로 두어, 위에서 내려다보는 평행 유지 막대 단계에서만 숨긴다(잘린 면은 살구색)
  g.add(
    named(
      mesh(merge([boxGeo(-1.95, -0.57, 0.26, 2.5, -0.06, 0), boxGeo(0.57, 1.6, 0.26, 2.5, -0.06, 0), boxGeo(-1.95, -1.05, 2.5, 2.9, -0.06, 0)]), matWall),
      'busWall'
    )
  );
  const wallTop = named(mesh(boxGeo(-1.05, 1.6, 2.5, 2.9, -0.06, 0), matWall), 'busWallTop');
  g.add(wallTop);
  const wallCut = named(
    mesh(
      merge([boxGeo(-1.05, -0.57, 2.5, 2.506, -0.06, 0), boxGeo(0.57, 1.6, 2.5, 2.506, -0.06, 0), boxGeo(-1.05, -1.044, 2.506, 2.9, -0.06, 0)]),
      paint(0xf2c79b)
    ),
    'wallCut'
  );
  g.add(wallCut);
  g.add(named(mesh(merge([boxGeo(-1.95, -0.57, 1.0, 1.12, 0, 0.005), boxGeo(0.57, 1.6, 1.0, 1.12, 0, 0.005)]), matBand), 'wallBand'));
  g.add(named(mesh(merge([boxGeo(-1.75, -0.8, 1.4, 2.35, 0, 0.005), boxGeo(0.8, 1.45, 1.4, 2.35, 0, 0.005)]), matWin), 'wallWindow'));

  // 아래 받침(기둥이 끼는 통), 위 받침 막대(ㄱ자)와 받침 고리, 막대 고정 핀
  g.add(named(mesh(tubeY(0.035, 0.06, 0.26, 0.33, K.C[0], K.C[1]), matMetal), 'lowerBearing'));
  g.add(
    named(
      mesh(prismPts([[-0.85, -0.37], [-0.45, -0.37], [-0.45, -0.27], [-0.77, -0.27], [-0.77, -0.06], [-0.85, -0.06]], 2.46, 2.5), matMetal),
      'topBeam'
    )
  );
  g.add(named(mesh(tubeY(0.035, 0.055, 2.5, 2.56, K.C[0], K.C[1]), matMetal), 'topBearing'));
  g.add(named(mesh(cylY(0.01, 2.37, 2.46, K.G[0], K.G[1], 16), matGuidePin), 'guidePin'));

  // 실린더 받침(위아래 판 둘 + 받침 핀)
  g.add(
    named(
      // 설계표는 x −1.56~−1.44 였으나 뒤 이음쇠(축 위 .06, r .015)와 위 판이 겹쳐 −1.47 까지로 줄였다(핀 −1.50 에서 .03 씩 남음)
      mesh(merge([boxGeo(-1.56, -1.47, 2.665, 2.68, -0.22, -0.06), boxGeo(-1.56, -1.47, 2.76, 2.775, -0.22, -0.06)]), matMetal),
      'cylBracket'
    )
  );
  g.add(named(mesh(cylY(0.012, 2.665, 2.775, K.PC[0], K.PC[1], 16), matPin), 'cylPin'));

  // 밸브·배기 구멍·공급 관
  g.add(named(mesh(boxGeo(-1.32, -1.12, 2.45, 2.6, -0.14, -0.06), matValve), 'valve'));
  g.add(named(mesh(cylGeo('x', 0.015, -1.36, -1.32, K.MUF_Y, K.SUP_Z, 16), matMuff), 'muffler'));
  g.add(named(mesh(cylY(0.012, 0.26, 2.45, K.SUP_X, K.SUP_Z, 16), matPipe), 'supplyPipe'));

  // 공기 관 둘(굽은 곳을 둥글게). 밸브 쪽 끝은 .01 묻는다
  const hoseGeo = (pts: K.V3[]): { geo: THREE.BufferGeometry; poly: K.Poly } => {
    const body: K.V3[] = pts.map((p) => [p[0], p[1], p[2]]);
    const dense = K.filletPath(body, 0.03, 8);
    const poly = K.polyOf(dense);
    const geo = new THREE.TubeGeometry(new PolyCurve(poly), 96, K.HOSE_R, 12, false);
    return { geo, poly };
  };
  const hoseO = hoseGeo([[-1.27, 2.59, -0.1], ...K.HOSE_OPEN.slice(1)]);
  const hoseC = hoseGeo([[-1.17, 2.59, -0.1], ...K.HOSE_CLOSE.slice(1)]);
  g.add(named(mesh(hoseO.geo, matHoseOpen), 'hoseOpen'));
  g.add(named(mesh(hoseC.geo, matHoseClose), 'hoseClose'));

  // ───────────── 움직이는 부품 ─────────────
  // 문짝(돌지 않는다): 로컬 x ±0.52, y 0.30~2.46, z 0~.05, 창 구멍 x ±0.42, y 1.20~2.30
  const doorG = named(new THREE.Group(), 'doorG');
  g.add(doorG);
  {
    const shape = shapeFrom([[-0.52, 0.3], [0.52, 0.3], [0.52, 2.46], [-0.52, 2.46]]);
    shape.holes.push(pathFrom([[-0.42, 1.2], [-0.42, 2.3], [0.42, 2.3], [0.42, 1.2]]));
    const geo = extrude(shape, 0.05, 0, 4);
    geo.translate(0, 0, 0.025);
    doorG.add(named(mesh(geo, matLeaf), 'doorLeaf'));
    // 문 유리: 창 구멍 속, 안·바깥 면에서 .015 들어간 자리(불투명 — 반투명 판을 겹치면 오목해 보인다)
    doorG.add(named(mesh(boxGeo(-0.42, 0.42, 1.2, 2.3, 0.015, 0.035), matPane), 'doorGlass'));
    const ax = K.PIN_A[0];
    const az = K.PIN_A[1];
    const bx = K.PIN_B[0];
    const bz = K.PIN_B[1];
    doorG.add(named(mesh(merge([boxGeo(-0.055, 0.015, 2.235, 2.275, -0.075, 0), boxGeo(-0.055, 0.015, 0.335, 0.375, -0.075, 0)]), matBracket), 'armBrackets'));
    doorG.add(named(mesh(boxGeo(0.064, 0.134, 2.34, 2.38, -0.093, 0), matBracket), 'guideBracket'));
    doorG.add(
      named(
        mesh(merge([cylY(0.01, 2.25, 2.335, ax, az, 16), cylY(0.01, 0.35, 0.435, ax, az, 16), cylY(0.01, 2.355, 2.43, bx, bz, 16)]), matPin),
        'doorPins'
      )
    );
  }

  // 돌림 기둥 그룹(기둥·위 팔·아래 팔·크랭크는 한 몸): 원점 C, rotation.y = −θ
  const colG = named(new THREE.Group(), 'columnG');
  colG.position.set(K.C[0], 0, K.C[1]);
  g.add(colG);
  colG.add(named(mesh(cylY(0.035, 0.28, 2.665, 0, 0, 24), matColumn), 'column'));
  const armShape = (y0: number, y1: number): THREE.BufferGeometry =>
    merge([
      bentBar(K.ARM_PTS, 0.015, y0, y1, 0.045, 0.027),
      tubeY(0.035, 0.05, y0 - 0.02, y1 + 0.02, 0, 0, 40), // 기둥 쪽 통
      tubeY(0.0105, 0.03, y0, y1, K.L, 0, 32) // 끝 눈(핀이 지나간다)
    ]);
  colG.add(named(mesh(armShape(2.28, 2.32), matArm), 'upperArm'));
  colG.add(named(mesh(armShape(0.38, 0.42), matArm), 'lowerArm'));
  {
    const cx = -K.CRANK;
    colG.add(
      named(
        mesh(
          merge([tubeY(0.035, 0.045, 2.6, 2.66, 0, 0, 24), boxGeo(cx, -0.04, 2.62, 2.65, -0.02, 0.02), cylY(0.02, 2.62, 2.65, cx, 0, 20), cylY(0.012, 2.615, 2.76, cx, 0, 16)]),
          matCrank
        ),
        'crank'
      )
    );
  }

  // 평행 유지 막대 그룹: 원점 G, rotation.y = −θ
  const guideG = named(new THREE.Group(), 'guideG');
  guideG.position.set(K.G[0], 0, K.G[1]);
  g.add(guideG);
  guideG.add(
    named(
      mesh(merge([bentBar(K.ARM_PTS, 0.015, 2.385, 2.415, 0.027, 0.027), tubeY(0.0105, 0.03, 2.385, 2.415, 0, 0, 32), tubeY(0.0105, 0.03, 2.385, 2.415, K.L, 0, 32)]), matLink),
      'guideLink'
    )
  );

  // 공기 실린더: 원점 Pc, 축 방향 u (rotation.y = −ang). 로컬 +x = 축
  const cylG = named(new THREE.Group(), 'cylinderG');
  cylG.position.set(K.PC[0], 0, K.PC[1]);
  g.add(cylG);
  {
    // 통(속이 빈 통: 뒤는 막히고 앞 뚜껑에 막대 구멍)
    const prof: V2[] = [[0, 0.04], [0.035, 0.04], [0.035, 0.59], [0.0128, 0.59], [0.0128, 0.575], [0.031, 0.575], [0.031, 0.055], [0, 0.055], [0, 0.04]];
    const barrel = lathe(prof, 40);
    barrel.rotateZ(-Math.PI / 2);
    barrel.translate(0, 2.72, 0);
    // 뒤 눈 고리(받침 핀에 끼운다)와 통을 잇는 목
    const eye = tubeY(0.0125, 0.03, 2.69, 2.75, 0, 0, 32);
    const neck = cylGeo('x', 0.018, 0.02, 0.045, 2.72, 0, 16);
    cylG.add(named(mesh(merge([barrel, eye, neck]), matCyl), 'cylinder'));
    // 이음쇠 둘(축 위 .06 은 여는 쪽 관, .10 은 닫는 쪽 관)
    cylG.add(named(mesh(merge([cylY(0.015, 2.75, 2.775, 0.06, 0, 16), cylY(0.015, 2.75, 2.775, 0.1, 0, 16)]), matPipe), 'cylFittings'));
    // 앞쪽 공기 관(통 옆 위) + 앞 칸으로 내려가는 짧은 관
    cylG.add(
      named(
        mesh(merge([cylGeo('x', 0.008, K.FRONT_X0, K.FRONT_X1, K.FRONT_Y, 0, 12), cylY(0.008, 2.74, K.FRONT_Y, K.FRONT_X1, 0, 12)]), matPipe),
        'airPipeFront'
      )
    );
  }
  // 피스톤 막대(실린더 자식): 로컬 x 0 ~ 0.55 가 막대, 끝 눈이 크랭크 핀 K 에 끼운다
  const rodG = named(new THREE.Group(), 'rodG');
  cylG.add(rodG);
  rodG.add(
    named(
      mesh(merge([cylGeo('x', 0.012, 0, 0.53, 2.72, 0, 12), cylGeo('x', 0.029, 0, 0.02, 2.72, 0, 24), tubeY(0.0125, 0.025, 2.705, 2.735, 0.55, 0, 24)]), matRod),
      'rod'
    )
  );

  // ───────────── 공기 점·화살표·표시 ─────────────
  const dotGeo = new THREE.SphereGeometry(0.012, 10, 8);
  const matSky = glow(SKY, 1.0);
  const matGrayDot = glow(GRAY, 0.6);
  const makeDots = (name: string, n: number, mat: THREE.Material, parent: THREE.Object3D): THREE.InstancedMesh => {
    const d = new THREE.InstancedMesh(dotGeo, mat, n);
    d.name = name;
    d.castShadow = false;
    d.receiveShadow = false;
    d.frustumCulled = false;
    d.userData.noAO = true;
    setMM(d, { kind: 'flow' });
    parent.add(d);
    return d;
  };
  const matOpenDot = glow(GRAY, 0.6);
  const matCloseDot = glow(SKY, 1.0);
  const matFrontDot = glow(SKY, 1.0);
  const N_SUP = 12;
  const N_OPEN = 12;
  const N_CLOSE = 11;
  const N_EXH = 6;
  const N_FRONT = 5;
  const dotSup = makeDots('airDotsSupply', N_SUP, matSky, g);
  const dotOpen = makeDots('airDotsOpen', N_OPEN, matOpenDot, g);
  const dotClose = makeDots('airDotsClose', N_CLOSE, matCloseDot, g);
  const dotExh = makeDots('airDotsExhaust', N_EXH, matGrayDot, g);
  const dotFront = makeDots('airDotsFront', N_FRONT, matFrontDot, cylG);
  const polyOpenDots = K.polyOf(K.filletPath([[-1.27, 2.585, -0.1], ...K.HOSE_OPEN.slice(1)], 0.03, 8));
  const polyCloseDots = K.polyOf(K.filletPath([[-1.17, 2.585, -0.1], ...K.HOSE_CLOSE.slice(1)], 0.03, 8));
  const M4 = new THREE.Matrix4();
  const P3: K.V3 = [0, 0, 0];
  const setDot = (d: THREE.InstancedMesh, k: number, x: number, y: number, z: number, sc = 1): void => {
    M4.makeScale(sc, sc, sc);
    M4.setPosition(x, y, z);
    d.setMatrixAt(k, M4);
  };

  // 공기가 미는 힘(짙은 하늘 화살표): 실린더 통 앞 끝에서 축 방향 ±
  const airPush = makeArrow('airPush', 0x1e8fd0);
  setArrowLen(airPush, 0.18);
  g.add(airPush.grp);

  // 기둥이 도는 쪽 고리 화살표(흰색): 기둥 둘레 120°, 높이 2.20, 반지름 .09. 위에서 보아 +x → +z(바깥쪽)가 θ 가 커지는 쪽
  const turnG = named(new THREE.Group(), 'columnTurn');
  turnG.position.set(K.C[0], 2.2, K.C[1]);
  g.add(turnG);
  const TURN_A0 = 210 * DEG;
  const TURN_A1 = 330 * DEG;
  const TURN_R = 0.09;
  const matTurn = glow(0xffffff, 0.9);
  matTurn.depthTest = false;
  matTurn.depthWrite = false;
  const turnArc = new THREE.TorusGeometry(TURN_R, 0.006, 8, 40, TURN_A1 - TURN_A0);
  turnArc.rotateX(Math.PI / 2); // 각 a 가 +x → +z 쪽
  const turnArcMesh = named(mesh(turnArc, matTurn), 'columnTurnArc');
  turnArcMesh.rotation.y = -TURN_A0;
  const turnHeadGeo = new THREE.ConeGeometry(0.026, 0.06, 16);
  turnHeadGeo.rotateZ(-Math.PI / 2); // +y → +x
  const turnHead = named(mesh(turnHeadGeo, matTurn), 'columnTurnHead');
  const turnHeadG = new THREE.Group();
  turnHeadG.add(turnHead);
  turnG.add(turnArcMesh, turnHeadG);
  turnG.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh === true) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 8;
    }
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(turnG, { kind: 'arrow' });

  // 평행사변형 선(깊이 검사 끔): C–G 고정된 변, A–B 문짝 쪽 변, C–A 파랑, G–B 주황. 얇은 막대와 꼭짓점 점
  const parG = named(new THREE.Group(), 'parallelLines');
  g.add(parG);
  const barGeo = new THREE.CylinderGeometry(0.007, 0.007, 1, 8);
  barGeo.rotateZ(-Math.PI / 2);
  const parBars: THREE.Mesh[] = [];
  const mkBar = (name: string, color: number): THREE.Mesh => {
    const m = new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false });
    const b = named(new THREE.Mesh(barGeo, m), name);
    b.renderOrder = 9;
    b.castShadow = false;
    b.receiveShadow = false;
    b.layers.set(1);
    b.userData.noAO = true;
    parG.add(b);
    parBars.push(b);
    return b;
  };
  const barCG = mkBar('lineCG', 0x8fa2af);
  const barAB = mkBar('lineAB', GREEN);
  const barCA = mkBar('lineCA', BLUE);
  const barGB = mkBar('lineGB', ORANGE);
  const dotPts: THREE.Mesh[] = [];
  {
    const pg = new THREE.SphereGeometry(0.016, 12, 8);
    for (const nm of ['C', 'G', 'A', 'B']) {
      const m = new THREE.MeshBasicMaterial({ color: 0x27313a, depthTest: false, depthWrite: false });
      const d = named(new THREE.Mesh(pg, m), `corner${nm}`);
      d.renderOrder = 10;
      d.castShadow = false;
      d.receiveShadow = false;
      d.layers.set(1);
      d.userData.noAO = true;
      parG.add(d);
      dotPts.push(d);
    }
  }
  setMM(parG, { kind: 'arrow' });
  const LINE_Y = 2.44;
  const setBar = (b: THREE.Mesh, p: K.V2, q: K.V2): void => {
    const dx = q[0] - p[0];
    const dz = q[1] - p[1];
    const len = Math.hypot(dx, dz);
    b.position.set((p[0] + q[0]) / 2, LINE_Y, (p[1] + q[1]) / 2);
    b.rotation.y = -Math.atan2(dz, dx);
    b.scale.x = Math.max(0.001, len);
  };

  // ───────────── 지시선 자리 ─────────────
  const tipDoor = tipMesh('tipDoor', doorG, 0, 1.0, 0.05);
  const tipWall = tipMesh('tipWall', g, 1.1, 2.55, 0);
  // 문설주는 오른쪽 것(x 0.57 의 안쪽 면)을 가리킨다 — 왼쪽 문설주는 열리는 동안 문짝 뒤에 가린다
  const tipJamb = tipMesh('tipJamb', g, 0.568, 0.8, -0.03);
  const tipSill = tipMesh('tipSill', g, 0.3, 0.26, 0);
  const tipColumn = tipMesh('tipColumn', colG, 0, 1.3, -0.035);
  const tipUpper = tipMesh('tipUpper', colG, 0.08, 2.32, -0.285);
  const tipLower = tipMesh('tipLower', colG, 0.08, 0.42, -0.285);
  // 막대가 꺾인 곳 윗면 — 다 열림에서 막대 끝 쪽은 차 옆벽 바깥(벽 뒤)으로 나가 차 안에서 보이지 않으므로 꺾인 곳을 가리킨다
  const tipLink = tipMesh('tipLink', guideG, 0.14, 2.416, -0.36);
  const tipCrank = tipMesh('tipCrank', colG, -0.06, 2.65, 0);
  const tipCyl = tipMesh('tipCyl', cylG, 0.3, 2.755, 0);
  const tipHose = tipMesh('tipHose', g, -1.35, 2.87, -0.143);
  // 위에서 보면 팔과 막대가 평면에서 겹쳐 서로 가리므로, 이 단계에서는 늘 보이는 평행사변형 선(파랑·주황)의 가운데를 가리킨다
  const tipLink2 = tipMesh('tipLink2', guideG, K.L / 2, 2.44, 0);
  const tipUpper2 = tipMesh('tipUpper2', colG, K.L / 2, 2.44, 0);
  const tipFixed = tipMesh('tipFixed', g, (K.C[0] + K.G[0]) / 2, LINE_Y, (K.C[1] + K.G[1]) / 2);
  const tipSide = tipMesh('tipSide', doorG, (K.PIN_A[0] + K.PIN_B[0]) / 2, LINE_Y, (K.PIN_A[1] + K.PIN_B[1]) / 2);
  const tipColTop = tipMesh('tipColTop', colG, 0, 2.665, 0);
  const tipJamb2 = tipMesh('tipJamb2', g, 0.62, 2.507, -0.03); // 오른쪽 문설주 위 잘린 면

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const TAGS: TagDef[] = [
    { stages: [0], text: '문짝', k: 0.64, pos: [0.2, 1.6, 0.45], tip: tipDoor, parent: doorG },
    { stages: [0], text: '차 옆벽', k: 0.6, pos: [1.1, 2.75, 0.4], tip: tipWall, parent: tagRoot },
    { stages: [0], text: '문설주', k: 0.58, pos: [0.95, 0.8, 0.5], tip: tipJamb, parent: tagRoot },
    { stages: [0], text: '문턱', k: 0.56, pos: [0.35, 0.4, 0.45], tip: tipSill, parent: tagRoot },
    // 차 안 단계는 키 큰 장치 전체를 멀리서 보므로 이름표를 크게(휴대전화에서도 읽히게)
    { stages: [1], text: '돌림 기둥', k: 0.66, pos: [-0.95, 1.3, -0.6], tip: tipColumn, parent: tagRoot },
    { stages: [1], text: '위 팔', k: 0.62, pos: [0.1, 2.05, -0.4], tip: tipUpper, parent: colG },
    { stages: [1], text: '아래 팔', k: 0.62, pos: [0.1, 0.7, -0.4], tip: tipLower, parent: colG },
    { stages: [1], text: '평행 유지 막대', k: 0.6, pos: [0.3, 2.62, -0.35], tip: tipLink, parent: guideG },
    { stages: [1], text: '크랭크', k: 0.62, pos: [-0.35, 2.95, -0.55], tip: tipCrank, parent: tagRoot },
    { stages: [1], text: '공기 실린더', k: 0.62, pos: [-1.2, 3.0, -0.45], tip: tipCyl, parent: tagRoot },
    { stages: [1], text: '여는 쪽 관', k: 0.58, pos: [-1.95, 2.95, -0.3], tip: tipHose, parent: tagRoot },
    // 막대와 팔은 나란히 도므로 이름표를 선의 서로 반대쪽(막대는 로컬 +z, 팔은 로컬 −z)에 두어 어느 자세에서도 겹치지 않게 한다
    { stages: [2], text: '평행 유지 막대', k: 0.5, pos: [K.L / 2, 2.7, 0.32], tip: tipLink2, parent: guideG },
    { stages: [2], text: '위 팔', k: 0.5, pos: [K.L / 2, 2.7, -0.42], tip: tipUpper2, parent: colG },
    { stages: [2], text: '고정된 변', k: 0.46, pos: [-0.15, 2.95, -0.75], tip: tipFixed, parent: tagRoot },
    { stages: [2], text: '문짝 쪽 변', k: 0.46, pos: [0.22, 2.6, 0.4], tip: tipSide, parent: doorG },
    { stages: [2], text: '돌림 기둥', k: 0.46, pos: [-1.0, 2.95, -0.7], tip: tipColTop, parent: tagRoot, still: true },
    { stages: [2], text: '문설주', k: 0.44, pos: [0.62, 2.95, 0.38], tip: tipJamb2, parent: tagRoot }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    w.add(leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    def.parent.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let s = 0; // 지금 열린 정도(0 닫힘 → 1 다 열림)
  let sApplied = 0; // 마지막으로 그린 s
  let manual = false;
  let target = 0; // 조작 목표 s
  let dirManual = -1; // 조작 중 마지막 움직임 방향
  let moveT = -1e9; // 조작 중 s 가 마지막으로 바뀐 시각
  let psiAcc = 0; // 조작 중 공급·배기 점이 쌓은 양
  let psiOff = 0;
  let lastSpeed = -1; // update 를 아직 못 받았으면 −1
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const nowMs = (): number => performance.now();
  const stopped = (): boolean => lastSpeed <= 0 || nowMs() - lastUpd > 250;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let closedFlag = true;
  let openFlag = false;
  let velAbs = 0;
  const tone = new MdTone('brass');

  /** 자동일 때 공급·배기 점이 쌓은 양: 열 때 1, 닫을 때 또 1 */
  const psiAuto = (t: number): number => {
    const u = ((t % K.PERIOD) + K.PERIOD) % K.PERIOD;
    return 2 * Math.floor(t / K.PERIOD) + (u < 6 ? K.sAuto(t) : 2 - K.sAuto(t));
  };
  const psiNow = (): number => (manual ? psiAcc : psiAuto(tm) + psiOff);
  const dirNow = (): number => (manual ? dirManual : K.dirAuto(tm));
  const movingNow = (): boolean => {
    if (!manual) return Math.abs(K.sAuto(tm + 0.01) - K.sAuto(tm - 0.01)) > 1e-4;
    return nowMs() - moveT < 300;
  };

  let cylNow = K.cylAt(0);

  const apply = (): void => {
    const ds = s - sApplied;
    if (Math.abs(ds) > 1e-6) {
      if (manual) {
        psiAcc += Math.abs(ds);
        dirManual = ds > 0 ? 1 : -1;
        moveT = nowMs();
      }
      sApplied = s;
    }
    const th = K.thetaOf(s);
    const dir = dirNow();
    const moving = movingNow();
    const psi = psiNow();
    const door = K.doorAt(s);
    cylNow = K.cylAt(s);

    doorG.position.set(door[0], 0, door[1]);
    colG.rotation.y = -th;
    guideG.rotation.y = -th;
    cylG.rotation.y = -cylNow.ang;
    rodG.position.x = cylNow.ell - 0.55;

    // 공기 점 — 관의 점은 s 만의 식(열 때 앞으로, 닫을 때 거꾸로), 공급·배기는 움직인 양만큼 한쪽으로
    const hs = K.HOSE_GAIN * s;
    // 점은 관(r .012 / .010)보다 조금 굵게 해서 관 겉으로 보이게 한다
    for (let k = 0; k < N_SUP; k++) {
      const f = K.wrap01(k / N_SUP + K.SUP_GAIN * psi);
      setDot(dotSup, k, K.SUP_X, 0.22 + f * 2.25, K.SUP_Z, 1.5);
    }
    for (let k = 0; k < N_OPEN; k++) {
      K.polyAt(polyOpenDots, K.wrap01(k / N_OPEN + hs), P3);
      setDot(dotOpen, k, P3[0], P3[1], P3[2], 1.3);
    }
    for (let k = 0; k < N_CLOSE; k++) {
      K.polyAt(polyCloseDots, K.wrap01(k / N_CLOSE - hs), P3);
      setDot(dotClose, k, P3[0], P3[1], P3[2], 1.3);
    }
    for (let k = 0; k < N_EXH; k++) {
      const f = K.wrap01(k / N_EXH + K.EXH_GAIN * psi);
      setDot(dotExh, k, K.MUF_X0 + f * (K.MUF_X1 - K.MUF_X0), K.MUF_Y, K.SUP_Z, f < 0.55 ? 1 : Math.max(0.05, (1 - f) / 0.45));
    }
    for (let k = 0; k < N_FRONT; k++) {
      const f = K.wrap01(k / N_FRONT - hs);
      setDot(dotFront, k, K.FRONT_X0 + f * (K.FRONT_X1 - K.FRONT_X0), K.FRONT_Y, 0, f > 0.88 ? Math.max(0.05, (1 - f) / 0.12) : 1);
    }
    for (const d of [dotSup, dotOpen, dotClose, dotExh, dotFront]) d.instanceMatrix.needsUpdate = true;
    // 색: 열린 쪽(+)이면 여는 쪽 관이 들어오는 공기(하늘), 닫는 쪽 관이 나가는 공기(회색). 닫힌 쪽(−)이면 반대
    const openIn = dir > 0;
    matOpenDot.color.set(openIn ? SKY : GRAY);
    matOpenDot.emissive.set(openIn ? SKY : GRAY);
    matOpenDot.emissiveIntensity = openIn ? 1.0 : 0.6;
    for (const m of [matCloseDot, matFrontDot]) {
      m.color.set(openIn ? GRAY : SKY);
      m.emissive.set(openIn ? GRAY : SKY);
      m.emissiveIntensity = openIn ? 0.6 : 1.0;
    }

    // 화살표(움직이는 동안만)
    // 화살표는 안쪽 장치를 가리키므로 장치가 벽 뒤에 가려진 첫 단계에서는 보이지 않는다
    const showArrows = moving && stage >= 1;
    airPush.grp.visible = showArrows;
    if (showArrows) {
      const ux = Math.cos(cylNow.ang);
      const uz = Math.sin(cylNow.ang);
      // 통 속 피스톤(막대 뒤 끝, 축 위 ℓ − 0.55)을 공기가 들어온 칸 쪽에서 미는 화살표(통 위에 겹쳐 그린다)
      const piston = cylNow.ell - 0.55;
      const a0 = dir > 0 ? piston - 0.19 : piston + 0.19;
      airPush.grp.position.set(K.PC[0] + a0 * ux, 2.72, K.PC[1] + a0 * uz);
      airPush.grp.rotation.y = -(cylNow.ang + (dir > 0 ? 0 : Math.PI));
    }
    turnG.visible = showArrows;
    if (showArrows) {
      const a = dir > 0 ? TURN_A1 : TURN_A0;
      const tx = -Math.sin(a) * dir;
      const tz = Math.cos(a) * dir;
      turnHeadG.position.set(TURN_R * Math.cos(a), 0, TURN_R * Math.sin(a));
      turnHeadG.rotation.y = -Math.atan2(tz, tx);
    }

    // 평행사변형 선(평행 유지 막대 단계만). 그 단계에서는 위 막이 가운데를 숨기고 잘린 면을 보인다
    parG.visible = stage === 2;
    wallTop.visible = stage !== 2;
    wallCut.visible = stage === 2;
    if (stage === 2) {
      const A = K.pinAWorld(s);
      const B = K.pinBWorld(s);
      setBar(barCG, K.C, K.G);
      setBar(barAB, A, B);
      setBar(barCA, K.C, A);
      setBar(barGB, K.G, B);
      const pts = [K.C, K.G, A, B];
      for (let i = 0; i < 4; i++) dotPts[i]!.position.set(pts[i]![0], LINE_Y, pts[i]![1]);
    }

    for (const { w, def } of wraps) w.visible = def.stages.includes(stage);

    // 정지 중 조작이면 화살표는 잠깐만 보이고 사라진다 — 그때 한 번 더 그린다
    if (manual && moving && timer === null) {
      timer = setTimeout(() => {
        timer = null;
        apply();
      }, 330);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  /** 재생 중 조작 값을 부드럽게 따라간다(빠르기 제한) */
  const follow = (dt: number): void => {
    const diff = target - s;
    if (Math.abs(diff) < 1e-5) {
      s = target;
      return;
    }
    const v = K.clamp(diff * 8, -1.2, 1.2);
    let step = v * dt;
    if (Math.abs(step) > Math.abs(diff)) step = diff;
    s += step;
  };

  // ───────────── 조작 ─────────────
  const setControl = (id: string, v: number): void => {
    if (id !== 'open') return;
    target = K.clamp(v, 0, 100) / 100;
    if (!manual) {
      // 자동에서 조작으로: 지금 보이는 자세·점의 자리에서 이어 간다
      psiAcc = psiAuto(tm) + psiOff;
      dirManual = K.dirAuto(tm);
      manual = true;
    }
    if (stopped()) s = target; // 정지 중이거나 아직 움직인 적이 없으면 바로 목표 자세
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    let doorText = '다 열림';
    if (s < 0.002) doorText = '닫힘 — 옆면과 같은 면';
    else if (s < K.JAMB_S) doorText = '밖으로 나오는 중';
    else if (s < 0.998) doorText = '옆으로 비켜나는 중';
    out.push({ label: '문', value: doorText });
    out.push({ label: '기둥이 돈 각', value: `${(121.08 * s).toFixed(0)}°` });
    out.push({ label: '피스톤 막대가 나온 양', value: `${(1000 * (cylNow.ell - K.ELL0)).toFixed(0)}(모형 단위 ×1000, 최대 209)` });
    out.push({ label: '문짝이 기운 각', value: '0°(평행 유지 막대가 잡아요)' });
    out.push({ label: '기둥을 돌리는 것', value: '공기 실린더 → 크랭크' });
    out.push({
      label: '압축 공기',
      value: movingNow() ? (dirNow() > 0 ? '여는 쪽 관으로 들어가요(막대가 나옴)' : '닫는 쪽 관으로 들어가요(막대가 들어감)') : '멈춤'
    });
    const principle = [
      '닫힌 문은 문 구멍에 꼭 끼어 있어 바로 옆으로 밀 수 없어요. 그래서 먼저 밖으로 나와요.',
      '여는 쪽 관으로 들어온 공기가 피스톤을 밀어 막대가 나와요. 막대가 크랭크를 밀어 기둥이 돌고, 두 팔이 함께 돌아요.',
      '팔과 주황 막대는 길이가 같고 서로 나란히 돌아요. 네 핀이 평행사변형이라 문짝 쪽 변은 늘 고정된 변과 나란해요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 0) {
      out.push({ label: '메모', value: '문을 움직이는 공기 실린더와 돌림 기둥은 차 안 문 옆, 옆벽 뒤에 있어요. 문이 열리면 문 구멍 너머로 파란 팔과 주황 막대가 보여요. 「차 안의 돌림 기둥」에서 자세히 봐요.' });
    }
    if (stage === 1) {
      out.push({ label: '메모', value: '돌림 기둥이 문 옆 차 안쪽에 서 있어서, 밖에서는 문짝 뒤 팔만 보여요. 차 안에서 바깥쪽을 보는 방향이라 다른 단계와 달리 문이 오른쪽으로 열려요.' });
    }
    if (stage === 2) {
      out.push({ label: '메모', value: '차 바깥쪽 위에서 내려다봐요. 문 위쪽 옆벽(위 막이)이 안쪽 부품을 가리므로 이 단계에서만 가운데를 잘라 냈어요(살구색 = 잘린 면). 문짝은 벽과 나란한 띠로 보여요. 선 색: 회색 = 고정된 변, 파랑 = 위 팔, 주황 = 평행 유지 막대, 초록 = 문짝 쪽 변.' });
    }
    out.push({ label: '메모', value: '덮개·고무 띠·끼임 감지·비상 손잡이는 뺐어요. 문 둘레 틈과 열린 문과 차 사이를 보기 쉽게 넓게 그렸어요.' });
    out.push({ label: '메모', value: '문짝 방향을 잡는 방법(평행 막대, 위쪽 안내 레일 등)은 버스마다 달라요. 여기서는 평행 유지 막대 하나로 그렸어요. 실린더와 크랭크도 크게 그렸어요.' });
    out.push({ label: '메모', value: '기둥을 전동기로 돌리는 버스도 있어요. 이 모형은 공기 실린더예요. 하늘색 점은 들어가는 압축 공기, 회색 점은 빠져나가는 공기, 짙은 하늘 화살표는 공기가 피스톤을 미는 쪽, 흰 고리 화살표는 기둥이 도는 쪽이에요(움직이는 동안 차 안 단계부터 보여요).' });
    return out;
  };

  const sndEvents = (dtS: number): void => {
    const closed = s < 0.0005;
    const open = s > 0.9995;
    if (closed && !closedFlag && dtS < 0.5) mdPluck(140, 0.5);
    if (open && !openFlag && dtS < 0.5) mdPluck(330, 0.3);
    closedFlag = closed;
    openFlag = open;
  };

  return {
    group: g,
    stages: [
      {
        id: 'look',
        label: '밖에서 본 문',
        hint: '문은 닫히면 차 옆면에 꼭 맞게 들어앉아요. 열 때는 먼저 밖으로 나온 뒤 옆으로 비켜나요.',
        view: { pos: [-0.3, 1.6, 4.7], target: [-0.35, 1.35, 0.1] }
      },
      {
        id: 'inside',
        label: '차 안의 돌림 기둥',
        hint: '공기 실린더가 크랭크를 밀어 돌림 기둥을 돌려요. 기둥의 위·아래 팔이 문짝을 내밀어요.',
        view: { pos: [0.15, 3.05, -4.1], target: [-0.8, 1.72, -0.1] }
      },
      {
        id: 'top',
        label: '평행 유지 막대',
        hint: '팔과 주황 막대가 평행사변형을 이뤄요. 그래서 문짝은 돌지 않고 늘 차 옆면과 나란해요.',
        view: { pos: [-0.5, 5.7, 0.95], target: [-0.5, 2.45, -0.17] }
      }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'open', label: '열림 (0 닫힘 → 100 다 열림)', min: 0, max: 100, step: 1, value: 0, unit: '%' }],
    presets: [
      { label: '닫힘', values: { open: 0 } },
      { label: '문설주 지남', values: { open: 9 } },
      { label: '반 열림', values: { open: 50 } },
      { label: '다 열림', values: { open: 100 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual) return;
      // 지금 s 와 이어지는 자동 시각으로 옮겨 자세가 튀지 않게 한다(정지 중에도 같다)
      tm = K.tOfS(s, dirManual);
      manual = false;
      s = K.sAuto(tm);
      psiOff = psiAcc - psiAuto(tm);
      sApplied = s;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = nowMs();
      const dtS = dt * speed;
      tm += dtS;
      const before = s;
      if (manual) follow(dtS);
      else s = K.sAuto(tm);
      apply();
      velAbs = dtS > 1e-6 ? Math.abs(s - before) / dtS : 0;
      sndEvents(dtS);
      const r = K.clamp(velAbs / 0.6, 0, 1);
      tone.set(90 + 60 * r, 0.04 * r);
    },
    view: { pos: [-0.3, 1.6, 4.7], target: [-0.35, 1.35, 0.1] },
    dispose(): void {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      tone.dispose();
      g.traverse((o) => {
        const sp = o as THREE.Sprite;
        if (sp.isSprite === true) sp.material.map?.dispose();
      });
    }
  };
}
