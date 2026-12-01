// 094 롤러코스터의 세 겹 바퀴 — 위·옆·아래 바퀴가 둥근 레일을 감싸고, 힘을 받는 바퀴는 빠르기와 길의 모양에 따라 바뀐다.
// 설계표 docs/modern100-sheets/094.md · 길과 빠르기는 kit/k094.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초).
// 좌표: 0단계 길은 위에서 보면 왼쪽으로 돈다. 차의 로컬은 +x 오른쪽 R, +y 위쪽 U, −z 앞쪽 T.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { lathe, merge, mesh, sweep, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k094';
import { boxGeo, cylGeo, named } from '../kit/k001b';

const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const FRAME = 0x485b6c;
const CAR = 0xd8483d;
const RAIL = 0xc7d3dc;
const FORCE = 0xe03a2e;
const WEIGHT = 0x27313a;
const CUT = 0xf2c79b;
const YELLOW = 0xf2c230;
const WHITE = 0xf4f6f8;

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 작은 도우미 ─────────────
/** 보이지 않는 작은 삼각형 — 이름표 지시선이 닿는 자리 */
function tipAt(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

const circ = (cn: number, cb: number, r: number, n = 10): V2[] => {
  const a: V2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n;
    a.push([cn + r * Math.cos(t), cb + r * Math.sin(t)]);
  }
  return a;
};

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  g: THREE.Group;
  shaft: THREE.Mesh;
  cone: THREE.Mesh;
  set(len: number): void;
}
function makeArrow(color: number, name: string, len: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.016, 0.016, 1, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.045, 0.09, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(0.045, 0, 0);
  const shaft = mesh(sg, mat);
  const cone = mesh(hg, mat);
  for (const m of [shaft, cone]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const set = (l: number): void => {
    shaft.scale.x = Math.max(0.001, l - 0.09);
    cone.position.x = l - 0.09;
  };
  set(len);
  return { g: grp, shaft, cone, set };
}

// ───────────── 바퀴 ─────────────
/** 바퀴 한 개: 축 y, 반지름 r, 폭 w. 옆면에 90° 마다 12° 폭의 흰 띠 4개를 면을 나누어 칠한다 */
function wheelGeo(r: number, w: number, col: number): THREE.BufferGeometry {
  const seg = 60;
  const base = new THREE.CylinderGeometry(r, r, w, seg, 1, false).toNonIndexed();
  const pos = base.getAttribute('position') as THREE.BufferAttribute;
  const nor = base.getAttribute('normal') as THREE.BufferAttribute;
  const c0 = new THREE.Color(col);
  const c1 = new THREE.Color(WHITE);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i + 2 < pos.count; i += 3) {
    let side = true;
    let cx = 0;
    let cz = 0;
    for (let k = 0; k < 3; k++) {
      if (Math.abs(nor.getY(i + k)) > 0.5) side = false;
      cx += pos.getX(i + k);
      cz += pos.getZ(i + k);
    }
    let white = false;
    if (side) {
      const th = (Math.atan2(cx, cz) + 2 * Math.PI) % (2 * Math.PI);
      const kk = Math.floor(th / ((2 * Math.PI) / seg));
      white = (kk + 1) % 15 < 2;
    }
    const c = white ? c1 : c0;
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = c.r;
      colors[(i + k) * 3 + 1] = c.g;
      colors[(i + k) * 3 + 2] = c.b;
    }
  }
  base.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return base;
}

const wheelMat = (col: number): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, emissive: new THREE.Color(col), emissiveIntensity: 0 });

interface Truck {
  group: THREE.Group;
  top: THREE.Group[];
  bot: THREE.Group[];
  sideL: THREE.Group[];
  sideR: THREE.Group[];
  mTop: THREE.MeshStandardMaterial;
  mBot: THREE.MeshStandardMaterial;
  mSideL: THREE.MeshStandardMaterial;
  mSideR: THREE.MeshStandardMaterial;
}

export default function buildD094(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 4.2));

  // ───────────── 재질 ─────────────
  const matRail = plastic(RAIL, { grain: false });
  const matHill = plastic(ORANGE, { grain: false });
  const matTurn = plastic(GREEN, { grain: false });
  const matSpine = plastic(0x8a98a6, { grain: false });
  const matTie = plastic(0x9aa7b3, { grain: false });
  const matPost = plastic(0x6f7d8a, { grain: false });
  const matFrame = plastic(FRAME, { grain: false });
  const matCar = paint(CAR, { roughness: 0.5, metalness: 0 });
  // 큰 차는 힘 화살표(빨강)와 겹쳐 보이므로 더 진한 붉은색으로 칠한다
  const matCarBig = paint(0xa8322a, { roughness: 0.5, metalness: 0 });
  const matYellow = paint(YELLOW, { roughness: 0.5, metalness: 0 });
  const matChain = plastic(0x2c3743, { grain: false });
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matTube = plastic(RAIL, { grain: false });
  const matBar = plastic(0x9aa7b3, { grain: false });

  const fr = K.newFrame();
  const tmpM = new THREE.Matrix4();
  const tmpV1 = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  const tmpV3 = new THREE.Vector3();
  const tmpR = new THREE.Vector3();
  const tmpU = new THREE.Vector3();
  const tmpT = new THREE.Vector3();
  const tmpS = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();

  // ═════════════ 0단계 ride ═════════════
  const ride = named(new THREE.Group(), 'ride');
  g.add(ride);

  interface Samp {
    pts: THREE.Vector3[];
    ns: THREE.Vector3[];
    bs: THREE.Vector3[];
  }
  const sampleRun = (i0: number, i1: number): Samp => {
    const out: Samp = { pts: [], ns: [], bs: [] };
    for (let i = i0; i <= i1; i++) {
      const p = K.pieces[i]!;
      const n = p.kind === 'S' ? Math.max(2, Math.ceil(p.len / 0.1) + 1) : Math.min(80, Math.max(24, Math.ceil(p.len / 0.02) + 1));
      for (let k = i === i0 ? 0 : 1; k < n; k++) {
        K.frameIn(i, (p.len * k) / (n - 1), fr);
        out.pts.push(v3(fr.x, fr.y, fr.z));
        out.ns.push(v3(fr.ux, fr.uy, fr.uz));
        out.bs.push(v3(fr.rx, fr.ry, fr.rz));
      }
    }
    return out;
  };

  // 레일: 중심에서 R 쪽으로 ±.075, 원 단면 r .014. 가운데 언덕만 주황, 왼쪽 굽은 길은 초록
  const RUNS: [number, number, number][] = [
    [0, 1, 0],
    [2, 2, 1],
    [3, 6, 0],
    [7, 7, 2],
    [8, 8, 0],
    [9, 9, 2],
    [10, 14, 0],
    [15, 15, 2],
    [16, 20, 0],
    [21, 21, 2]
  ];
  const railGeos: THREE.BufferGeometry[][] = [[], [], []];
  for (const [i0, i1, c] of RUNS) {
    const sp = sampleRun(i0, i1);
    for (const sg of [-1, 1]) railGeos[c]!.push(sweep(sp.pts, sp.ns, sp.bs, circ(0, sg * 0.075, 0.014, 10), false, true));
  }
  const rideRails = named(new THREE.Group(), 'rideRails');
  rideRails.add(named(mesh(merge(railGeos[0]!), matRail), 'rideRailsGray'));
  rideRails.add(named(mesh(merge(railGeos[1]!), matHill), 'rideRailsHill'));
  rideRails.add(named(mesh(merge(railGeos[2]!), matTurn), 'rideRailsTurn'));
  ride.add(rideRails);

  // 등뼈: U 쪽 −.055, r .022 — 길 전체를 한 바퀴 이은 관
  {
    const NS = Math.round(K.L / 0.015);
    const pts: THREE.Vector3[] = [];
    const ns: THREE.Vector3[] = [];
    const bs: THREE.Vector3[] = [];
    for (let i = 0; i < NS; i++) {
      K.frameAt((K.L * i) / NS, fr);
      pts.push(v3(fr.x, fr.y, fr.z));
      ns.push(v3(fr.ux, fr.uy, fr.uz));
      bs.push(v3(fr.rx, fr.ry, fr.rz));
    }
    ride.add(named(mesh(sweep(pts, ns, bs, circ(-0.055, 0, 0.022, 8), true, false), matSpine), 'rideSpine'));
  }

  // 가로대: 0.22 마다 R 쪽 길이 .16, 두께 .020 — 등뼈 윗면과 레일 밑면을 잇는다
  {
    const ties: THREE.BufferGeometry[] = [];
    const nTie = Math.floor(K.L / 0.22) + 1;
    for (let k = 0; k < nTie; k++) {
      K.frameAt(k * 0.22, fr);
      tmpM.makeBasis(tmpR.set(fr.rx, fr.ry, fr.rz), tmpU.set(fr.ux, fr.uy, fr.uz), tmpT.set(-fr.tx, -fr.ty, -fr.tz));
      tmpM.setPosition(fr.x - 0.024 * fr.ux, fr.y - 0.024 * fr.uy, fr.z - 0.024 * fr.uz);
      ties.push(new THREE.BoxGeometry(0.16, 0.02, 0.02).applyMatrix4(tmpM));
    }
    ride.add(named(mesh(merge(ties), matTie), 'rideTies'));
  }

  // 받침: r .025 — 바닥에서 등뼈 관의 중심까지. 고리는 바깥쪽 기둥과 막대로 받친다
  {
    const posts: THREE.BufferGeometry[] = [];
    for (const s of [0.2, 1.027, 2.25, 5.5, 6.22, 7.7, 9.16, 10.8, 11.6, 12.4, 13.29, 14.6, 15.4, 16.45]) {
      K.frameAt(s, fr);
      const cx = fr.x - 0.055 * fr.ux;
      const cy = fr.y - 0.055 * fr.uy;
      const cz = fr.z - 0.055 * fr.uz;
      const h = cy - 0.18;
      posts.push(new THREE.CylinderGeometry(0.025, 0.025, h, 12).translate(cx, 0.18 + h / 2, cz));
    }
    posts.push(new THREE.CylinderGeometry(0.035, 0.035, 1.37 - 0.18, 16).translate(0.85, (0.18 + 1.37) / 2, 1.02));
    posts.push(boxGeo(0.82, 0.88, 1.315, 1.37, 1.02, 1.6));
    ride.add(named(mesh(merge(posts), matPost), 'ridePosts'));
  }

  // 올림 사슬: s 9.99~12.59 의 등뼈 위 작은 짙은 조각 20개(차와 같은 빠르기). 15초에 정수 칸 움직이게 간격을 맞췄다
  const CH_D = (K.VL * K.TT) / 72;
  const CH_LEN = 20 * CH_D;
  const chain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.038, 0.05), matChain, 20);
  chain.name = 'liftChain';
  chain.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  chain.frustumCulled = false;
  ride.add(chain);

  // 속도 줄이는 노란 상자: 등뼈에서 레일 높이까지 세운 작은 상자(차와 닿지 않는다)
  {
    const blocks: THREE.BufferGeometry[] = [];
    for (let k = 30; k <= 39; k++) {
      K.frameAt(k * 0.22 + 0.11, fr);
      tmpM.makeBasis(tmpR.set(fr.rx, fr.ry, fr.rz), tmpU.set(fr.ux, fr.uy, fr.uz), tmpT.set(-fr.tx, -fr.ty, -fr.tz));
      tmpM.setPosition(fr.x - 0.0215 * fr.ux, fr.y - 0.0215 * fr.uy, fr.z - 0.0215 * fr.uz);
      blocks.push(new THREE.BoxGeometry(0.06, 0.037, 0.04).applyMatrix4(tmpM));
    }
    ride.add(named(mesh(merge(blocks), matYellow), 'slowBlocks'));
  }

  // 작은 차: U 쪽 .056~.165, R 쪽 ±.09, 앞뒤 ±.14. 위 바퀴 넷(r .020·폭 .025, R 쪽 ±.075·앞뒤 ±.085·U .034)
  const tinyCar = named(new THREE.Group(), 'tinyCar');
  tinyCar.matrixAutoUpdate = false;
  {
    tinyCar.add(named(mesh(boxGeo(-0.09, 0.09, 0.056, 0.165, -0.14, 0.14), matCar), 'tinyCarBody'));
    tinyCar.add(named(mesh(boxGeo(-0.091, 0.091, 0.0555, 0.1655, -0.1405, -0.116), matYellow), 'tinyCarBand'));
    const wg = new THREE.CylinderGeometry(0.02, 0.02, 0.025, 16).rotateZ(Math.PI / 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const w = mesh(wg, matFrame);
      w.position.set(sx * 0.075, 0.034, sz * 0.085);
      w.name = `tinyWheel_${sx}_${sz}`;
      tinyCar.add(w);
    }
  }
  ride.add(tinyCar);

  // 0단계 이름표 자리(보이지 않는 작은 삼각형)
  const tipRide: Record<string, THREE.Mesh> = {};
  {
    K.frameAt(11.25, fr);
    tipRide.lift = tipAt('tipLift', ride, fr.x - 0.055 * fr.ux, fr.y - 0.055 * fr.uy, fr.z + 0.0225 - 0.055 * fr.uz);
    K.frameAt(1.027, fr);
    tipRide.hill = tipAt('tipHill', ride, fr.x + 0.075 * fr.rx + 0.014 * fr.ux, fr.y + 0.075 * fr.ry + 0.014 * fr.uy, fr.z + 0.075 * fr.rz + 0.014 * fr.uz);
    const lp = K.pieces[K.IDX.loop]!;
    K.frameIn(K.IDX.loop, 0, fr);
    // a = 170° 가 되는 길이 u 를 찾는다
    let lo = 0;
    let hi = lp.len;
    for (let it = 0; it < 50; it++) {
      const mid = (lo + hi) / 2;
      if (K.loopA(mid) < 170 * K.DEG) lo = mid;
      else hi = mid;
    }
    K.frameIn(K.IDX.loop, lo, fr);
    tipRide.loop = tipAt('tipLoop', ride, fr.x + 0.089 * fr.rx, fr.y + 0.089 * fr.ry, fr.z + 0.089 * fr.rz);
    K.frameAt(6.22, fr);
    tipRide.turn = tipAt('tipTurn', ride, fr.x + 0.075 * fr.rx + 0.014 * fr.ux, fr.y + 0.075 * fr.ry + 0.014 * fr.uy, fr.z + 0.075 * fr.rz + 0.014 * fr.uz);
    K.frameAt(34 * 0.22 + 0.11, fr);
    tipRide.slow = tipAt('tipSlow', ride, fr.x - 0.02 * fr.rx - 0.0029 * fr.ux, fr.y - 0.02 * fr.ry - 0.0029 * fr.uy, fr.z - 0.02 * fr.rz - 0.0029 * fr.uz);
  }

  // ═════════════ 공통 함수 makeTruck(k) ═════════════
  const gTop = wheelGeo(0.26, 0.22, BLUE).rotateZ(Math.PI / 2);
  const gSide = wheelGeo(0.16, 0.16, GREEN);
  const gBot = wheelGeo(0.16, 0.22, ORANGE).rotateZ(Math.PI / 2);

  // 바퀴 틀: 안장판·바깥 기둥·축·작은 판·들보·차 받침
  const frameGeo = (): THREE.BufferGeometry => {
    const gs: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      const xa = (a: number, b: number): [number, number] => (sx > 0 ? [a, b] : [-b, -a]);
      gs.push(boxGeo(...xa(0.99, 1.47), 0.2, 0.28, -0.58, 0.58)); // 안장판
      gs.push(boxGeo(...xa(1.41, 1.47), -0.42, 0.2, -0.06, 0.06)); // 바깥 기둥
      gs.push(cylGeo('x', 0.03, ...xa(0.72, 1.41), -0.38, 0, 16)); // 아래 축
      for (const sz of [-1, 1]) {
        gs.push(cylGeo('x', 0.035, ...xa(0.69, 1.05), 0.42, sz * 0.42, 16)); // 위 축
        gs.push(boxGeo(...xa(0.99, 1.05), 0.2, 0.5, sz * 0.42 - 0.04, sz * 0.42 + 0.04)); // 작은 판
        gs.push(cylGeo('y', 0.03, -0.1, 0.2, sx * 1.21, sz * 0.42, 16)); // 옆 축
      }
      gs.push(boxGeo(...xa(0.22, 0.38), 0.28, 0.74, -0.08, 0.08)); // 차 받침
    }
    gs.push(boxGeo(-0.99, 0.99, 0.2, 0.28, -0.12, 0.12)); // 들보
    return merge(gs);
  };
  const carGeo = (): THREE.BufferGeometry =>
    merge([
      boxGeo(-0.75, 0.75, 0.74, 0.82, -0.7, 0.45), // 바닥
      boxGeo(0.68, 0.75, 0.82, 1.17, -0.7, 0.45), // 오른쪽 벽
      boxGeo(-0.75, -0.68, 0.82, 1.17, -0.7, 0.45), // 왼쪽 벽
      boxGeo(-0.68, 0.68, 0.82, 1.12, -0.7, -0.63), // 앞 벽
      boxGeo(-0.68, 0.68, 0.82, 1.12, 0.38, 0.45) // 뒤 벽
    ]);
  const gFrame = frameGeo();
  const gCar = carGeo();
  const gBar = cylGeo('x', 0.035, -0.69, 0.69, 1.1, -0.46, 16);

  const makeTruck = (k: number, tag0: string): Truck => {
    const grp = named(new THREE.Group(), `truck_${tag0}`);
    grp.scale.setScalar(k);
    const mTop = wheelMat(BLUE);
    const mBot = wheelMat(ORANGE);
    const mSideL = wheelMat(GREEN);
    const mSideR = wheelMat(GREEN);
    const T: Truck = { group: grp, top: [], bot: [], sideL: [], sideR: [], mTop, mBot, mSideL, mSideR };
    const pivot = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, name: string): THREE.Group => {
      const pv = named(new THREE.Group(), `${name}_pivot`);
      pv.position.set(x, y, z);
      const m = named(mesh(geo, mat), name);
      m.castShadow = false;
      pv.add(m);
      grp.add(pv);
      return pv;
    };
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        T.top.push(pivot(gTop, mTop, sx * 0.85, 0.42, sz * 0.42, `topWheel_${tag0}_${sx}_${sz}`));
        (sx < 0 ? T.sideL : T.sideR).push(pivot(gSide, sx < 0 ? mSideL : mSideR, sx * 1.21, 0, sz * 0.42, `sideWheel_${tag0}_${sx}_${sz}`));
      }
      T.bot.push(pivot(gBot, mBot, sx * 0.85, -0.38, 0, `botWheel_${tag0}_${sx}`));
    }
    grp.add(named(mesh(gFrame, matFrame), `wheelFrame_${tag0}`));
    grp.add(named(mesh(gCar, matCarBig), `carBody_${tag0}`));
    grp.add(named(mesh(gBar, matYellow), `safetyBar_${tag0}`));
    return T;
  };

  // ═════════════ 1단계 close ═════════════
  const close = named(new THREE.Group(), 'close');
  g.add(close);
  const truck1 = makeTruck(1, 't1');
  const truck1Holder = named(new THREE.Group(), 'truck1Holder'); // 움직이는 몸체(위로 δ, 옆으로 λ). 회전하지 않는다
  truck1Holder.add(truck1.group);
  close.add(truck1Holder);
  {
    // 실제 레일: x ±.85, y 1.05, z −1.50~.80. 바깥 r .16, 안쪽 r .11의 관, 앞의 잘린 면은 살구색
    for (const sx of [-1, 1]) {
      const tg = lathe(tubeProfile(0.11, 0.16, -1.5, 0.8, 0), 48).rotateX(Math.PI / 2);
      const m = named(mesh(tg, matTube), `closeRail_${sx}`);
      m.position.set(sx * 0.85, 1.05, 0);
      close.add(m);
      const ring = named(mesh(new THREE.RingGeometry(0.11, 0.16, 48), matCut), `closeRailCut_${sx}`);
      ring.castShadow = false;
      ring.position.set(sx * 0.85, 1.05, 0.801);
      close.add(ring);
    }
    // 중앙 등뼈와 받침 둘
    close.add(named(mesh(cylGeo('z', 0.12, -1.5, 0.8, 0, 0.87, 32), matSpine), 'closeSpine'));
    close.add(named(mesh(merge([boxGeo(-0.12, 0.12, 0.18, 0.75, -1.4, -1.25), boxGeo(-0.12, 0.12, 0.18, 0.75, 0.57, 0.72)]), matPost), 'closePosts'));
  }
  // 가로대 다섯 개
  const bars: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const m = named(mesh(boxGeo(-0.7, 0.7, 0.99, 1.11, -0.05, 0.05), matBar), `closeCrossbar${i}`);
    close.add(m);
    bars.push(m);
  }
  // 1단계 이름표 자리
  const tip1: Record<string, THREE.Mesh> = {};
  tip1.car = tipAt('tipCar1', truck1.group, -0.55, 1.0, 0.451);
  tip1.top = tipAt('tipTop1', truck1.group, -0.85, 0.58, 0.627);
  tip1.bot = tipAt('tipBot1', truck1.group, 0.74, -0.38, 0.08);
  tip1.side = tipAt('tipSide1', truck1.group, 1.321, 0.03, 0.535);
  tip1.rail = tipAt('tipRail1', close, -0.715, 1.05, 0.801);
  tip1.frame = tipAt('tipFrame1', truck1.group, 1.38, 0.24, 0.581);

  // 1단계 화살표(차의 좌표로 본 방향)
  const arrTop: Arrow[] = [];
  const arrBot: Arrow[] = [];
  for (const sx of [-1, 1]) {
    const a = makeArrow(FORCE, `topPush_${sx}`, 0.34);
    a.g.position.set(sx * 0.85, 1.21, 0.7);
    a.g.rotation.z = Math.PI / 2;
    close.add(a.g);
    arrTop.push(a);
    const b = makeArrow(FORCE, `botPush_${sx}`, 0.34);
    b.g.position.set(sx * 0.85, 0.89, 0.2);
    b.g.rotation.z = -Math.PI / 2;
    close.add(b.g);
    arrBot.push(b);
  }
  const arrSide = makeArrow(FORCE, 'sidePush', 0.34);
  arrSide.g.position.set(-1.01, 1.05, 0.62);
  arrSide.g.rotation.z = Math.PI;
  close.add(arrSide.g);

  // ═════════════ 2단계 invert ═════════════
  const invert = named(new THREE.Group(), 'invert');
  g.add(invert);
  const ARC_C: [number, number][] = [
    [-1, 0.35],
    [1, 0.35]
  ];
  const arcPoint = (cx: number, cy: number, rad: number, phi: number, z: number): THREE.Vector3 => v3(cx + rad * Math.sin(phi), cy + rad * Math.cos(phi), z);
  for (const [cx, cy] of ARC_C) {
    const NP = 57;
    const pts: THREE.Vector3[] = [];
    const ns: THREE.Vector3[] = [];
    const bs: THREE.Vector3[] = [];
    const build = (rad: number, z: number, profile: V2[], name: string): void => {
      pts.length = 0;
      ns.length = 0;
      bs.length = 0;
      for (let i = 0; i < NP; i++) {
        const phi = (-42 + (84 * i) / (NP - 1)) * K.DEG;
        pts.push(arcPoint(cx, cy, rad, phi, z));
        ns.push(v3(Math.sin(phi), Math.cos(phi), 0));
        bs.push(v3(0, 0, 1));
      }
      invert.add(named(mesh(sweep(pts, ns, bs, profile, false, true), name.startsWith('invertSpine') ? matSpine : matRail), name));
    };
    for (const sz of [-1, 1]) build(1.25, sz * 0.357, circ(0, 0, 0.0672, 12), `invertRail_${cx}_${sz}`);
    build(1.3256, 0, circ(0, 0, 0.045, 10), `invertSpine_${cx}`);
    // 가로대: 14° 마다 레일의 안쪽 옆면을 잇는다(등뼈 안쪽 면에도 닿는다)
    const ties: THREE.BufferGeometry[] = [];
    for (let d = -42; d <= 42; d += 14) {
      const phi = d * K.DEG;
      const m = new THREE.Matrix4().makeBasis(v3(0, 0, 1), v3(Math.sin(phi), Math.cos(phi), 0), v3(-Math.cos(phi), Math.sin(phi), 0));
      m.setPosition(cx + 1.26 * Math.sin(phi), cy + 1.26 * Math.cos(phi), 0);
      ties.push(new THREE.BoxGeometry(0.6, 0.07, 0.04).applyMatrix4(m));
    }
    invert.add(named(mesh(merge(ties), matTie), `invertTies_${cx}`));
    // 받침: 두 레일의 각 끝에 r .05
    const posts: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = cx + sx * 1.25 * Math.sin(42 * K.DEG);
      const py = cy + 1.25 * Math.cos(42 * K.DEG);
      const h = py - 0.18;
      posts.push(new THREE.CylinderGeometry(0.05, 0.05, h, 16).translate(px, 0.18 + h / 2, sz * 0.357));
    }
    invert.add(named(mesh(merge(posts), matPost), `invertPosts_${cx}`));
  }
  const truckF = makeTruck(0.42, 'fast');
  const truckS = makeTruck(0.42, 'slow');
  invert.add(truckF.group, truckS.group);
  {
    // 오른쪽 길의 앞쪽 레일, φ +24°, 안쪽 앞면
    const phi = 24 * K.DEG;
    const rx = Math.sin(phi);
    const ry = Math.cos(phi);
    const nx = -0.5 * rx;
    const ny = -0.5 * ry;
    const nz = 1;
    const nl = Math.hypot(nx, ny, nz);
    tipAt('tipInvertRail', invert, 1 + 1.25 * rx + (0.0672 * nx) / nl, 0.35 + 1.25 * ry + (0.0672 * ny) / nl, 0.357 + (0.0672 * nz) / nl);
  }
  const arrW: Arrow[] = [];
  const arrF: Arrow[] = [];
  for (let i = 0; i < 2; i++) {
    const w = makeArrow(WEIGHT, `weight_${i}`, 0.28);
    w.g.rotation.z = -Math.PI / 2;
    invert.add(w.g);
    arrW.push(w);
    const f = makeArrow(FORCE, `railPush_${i}`, 0.28);
    invert.add(f.g);
    arrF.push(f);
  }

  // ───────────── 이름표 ─────────────
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  type Role = 'none' | 'top1' | 'bot1' | 'side1' | 'descF' | 'descS' | 'wF' | 'wS' | 'fF' | 'fS' | 'carF' | 'carS';
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    target: THREE.Object3D | string;
    scale: number;
    role: Role;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '끌어 올리는 길', pos: [0.2, 1.75, -1.75], target: tipRide.lift!, scale: 0.7, role: 'none' },
    { stage: 0, text: '빠른 언덕', pos: [-0.5, 1.12, 1.75], target: tipRide.hill!, scale: 0.7, role: 'none' },
    { stage: 0, text: '고리', pos: [0.85, 1.55, 1.6], target: tipRide.loop!, scale: 0.7, role: 'none' },
    { stage: 0, text: '굽은 길', pos: [2.05, 0.72, 1.55], target: tipRide.turn!, scale: 0.7, role: 'none' },
    { stage: 0, text: '차 속도를 줄이는 길', pos: [1.45, 0.32, -0.3], target: tipRide.slow!, scale: 0.7, role: 'none' },
    { stage: 0, text: '주황 길: 아래 바퀴에 힘', pos: [-0.6, 0.22, 2.0], target: noLeader, scale: 0.7, role: 'none' },
    { stage: 0, text: '초록 길: 옆 바퀴에도 힘', pos: [0.5, 0.22, 2.0], target: noLeader, scale: 0.7, role: 'none' },
    { stage: 1, text: '차', pos: [-1.05, 2.25, 0.4], target: tip1.car!, scale: 0.5, role: 'none' },
    { stage: 1, text: '위 바퀴', pos: [-1.42, 1.82, 0.5], target: tip1.top!, scale: 0.5, role: 'none' },
    { stage: 1, text: '아래 바퀴', pos: [0.4, 0.78, 0.3], target: tip1.bot!, scale: 0.5, role: 'none' },
    { stage: 1, text: '옆 바퀴', pos: [1.68, 1.22, 0.5], target: tip1.side!, scale: 0.5, role: 'none' },
    { stage: 1, text: '둥근 레일', pos: [-0.35, 0.98, 0.8], target: tip1.rail!, scale: 0.5, role: 'none' },
    { stage: 1, text: '바퀴 틀', pos: [1.62, 1.58, 0.4], target: tip1.frame!, scale: 0.5, role: 'none' },
    { stage: 1, text: '위 바퀴를 미는 힘', pos: [0.48, 1.6, 0.72], target: noLeader, scale: 0.45, role: 'top1' },
    { stage: 1, text: '아래 바퀴를 미는 힘', pos: [0.43, 0.5, 0.2], target: noLeader, scale: 0.45, role: 'bot1' },
    { stage: 1, text: '옆 바퀴를 미는 힘', pos: [-1.42, 0.8, 0.62], target: noLeader, scale: 0.45, role: 'side1' },
    { stage: 2, text: '빠른 차', pos: [-1, 2.3, 0], target: noLeader, scale: 0.65, role: 'none' },
    { stage: 2, text: '느린 차', pos: [1, 2.3, 0], target: noLeader, scale: 0.65, role: 'none' },
    { stage: 2, text: '둥근 레일', pos: [2.05, 1.72, 0], target: 'tipInvertRail', scale: 0.58, role: 'none' },
    { stage: 2, text: '위 바퀴에 힘', pos: [-1, 0.42, 0.4], target: noLeader, scale: 0.62, role: 'descF' },
    { stage: 2, text: '아래 바퀴에 힘', pos: [1, 0.42, 0.4], target: noLeader, scale: 0.62, role: 'descS' },
    { stage: 2, text: '무게', pos: [0, 0, 0.55], target: noLeader, scale: 0.55, role: 'wF' },
    { stage: 2, text: '무게', pos: [0, 0, 0.55], target: noLeader, scale: 0.55, role: 'wS' },
    { stage: 2, text: '레일이 미는 힘', pos: [0, 0, 0.55], target: noLeader, scale: 0.55, role: 'fF' },
    { stage: 2, text: '레일이 미는 힘', pos: [0, 0, 0.55], target: noLeader, scale: 0.55, role: 'fS' }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: THREE.Group[] = [];
  const roleWrap = new Map<Role, THREE.Group>();
  for (const d of TAGS) {
    const w = named(new THREE.Group(), `tagWrap_${d.stage}_${d.text}`);
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.position.set(...d.pos);
    w.scale.set(d.scale, d.scale, 1);
    tagRoot.add(w);
    wraps.push(w);
    if (d.role !== 'none') roleWrap.set(d.role, w);
  }

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const s1 = K.newS1();
  let sNow0 = 0;
  const cars = [
    { truck: truckF, arc: K.FAST, c: ARC_C[0]!, wA: arrW[0]!, fA: arrF[0]!, wW: 'wF' as Role, fW: 'fF' as Role, dW: 'descF' as Role, vis: false, phi: 0 },
    { truck: truckS, arc: K.SLOW, c: ARC_C[1]!, wA: arrW[1]!, fA: arrF[1]!, wW: 'wS' as Role, fW: 'fS' as Role, dW: 'descS' as Role, vis: false, phi: 0 }
  ];

  const setTruckGlow = (T: Truck, top: boolean, bot: boolean, sideL: boolean): void => {
    T.mTop.emissiveIntensity = top ? 0.55 : 0;
    T.mBot.emissiveIntensity = bot ? 0.55 : 0;
    T.mSideL.emissiveIntensity = sideL ? 0.55 : 0;
    T.mSideR.emissiveIntensity = 0;
  };

  const updateRide = (t: number): void => {
    const s = K.sAt0(t);
    sNow0 = s;
    // 위 바퀴 앞뒤(±.085)가 굽은 길과 이음매에서도 레일에 닿도록, 앞바퀴·뒤바퀴 중심(레일 점 + U·.034)을 잇는 선으로 차를 놓는다
    K.frameAt(s + 0.085, fr);
    tmpV1.set(fr.x + 0.034 * fr.ux, fr.y + 0.034 * fr.uy, fr.z + 0.034 * fr.uz);
    tmpU.set(fr.ux, fr.uy, fr.uz);
    K.frameAt(s - 0.085, fr);
    tmpV2.set(fr.x + 0.034 * fr.ux, fr.y + 0.034 * fr.uy, fr.z + 0.034 * fr.uz);
    tmpU.add(tmpV3.set(fr.ux, fr.uy, fr.uz));
    tmpT.subVectors(tmpV1, tmpV2).normalize();
    tmpU.addScaledVector(tmpT, -tmpU.dot(tmpT)).normalize();
    tmpR.crossVectors(tmpT, tmpU);
    tmpT.negate();
    tmpM.makeBasis(tmpR, tmpU, tmpT);
    tmpV1.add(tmpV2).multiplyScalar(0.5).addScaledVector(tmpU, -0.034);
    tmpM.setPosition(tmpV1);
    tinyCar.matrix.copy(tmpM);
    tinyCar.matrixWorldNeedsUpdate = true;
    // 올림 사슬
    const base = (K.VL * K.TT * K.mod(t, K.T_LOOP)) / K.T_LOOP;
    for (let i = 0; i < 20; i++) {
      const u = K.mod(base + CH_D * i, CH_LEN);
      const f = K.smooth(Math.min(u, CH_LEN - u) / 0.06);
      K.frameAt(9.99 + u, fr);
      tmpM.makeBasis(tmpR.set(fr.rx, fr.ry, fr.rz), tmpU.set(fr.ux, fr.uy, fr.uz), tmpT.set(-fr.tx, -fr.ty, -fr.tz));
      tmpM.scale(tmpS.setScalar(Math.max(f, 1e-4)));
      tmpM.setPosition(fr.x - 0.014 * fr.ux, fr.y - 0.014 * fr.uy, fr.z - 0.014 * fr.uz);
      chain.setMatrixAt(i, tmpM);
    }
    chain.instanceMatrix.needsUpdate = true;
  };

  const updateClose = (t: number): void => {
    K.stage1(t, s1);
    truck1Holder.position.set(s1.lam, 1.05 + s1.delta, 0);
    for (const w of truck1.top) w.rotation.x = -s1.D1 / 0.26;
    for (const w of truck1.bot) w.rotation.x = s1.botRoll / 0.16;
    for (const w of truck1.sideL) w.rotation.y = -s1.sideRoll / 0.16;
    for (const w of truck1.sideR) w.rotation.y = 0;
    setTruckGlow(truck1, s1.top, s1.bot, s1.side);
    for (const a of arrTop) a.g.visible = s1.top;
    for (const a of arrBot) a.g.visible = s1.bot;
    arrSide.g.visible = s1.side;
    roleWrap.get('top1')!.visible = stage === 1 && s1.top;
    roleWrap.get('bot1')!.visible = stage === 1 && s1.bot;
    roleWrap.get('side1')!.visible = stage === 1 && s1.side;
    // 가로대: 길을 따라 +z 로 간다. z −1.45~.75 밖은 자른다
    for (let i = 0; i < 5; i++) {
      const zc = -1.5 + K.mod(s1.D1 + 0.5 * i, 2.5);
      const a = Math.max(-1.45, zc - 0.05);
      const b = Math.min(0.75, zc + 0.05);
      const m = bars[i]!;
      if (b - a < 1e-4) m.visible = false;
      else {
        m.visible = true;
        m.scale.z = (b - a) / 0.1;
        m.position.z = (a + b) / 2;
      }
    }
  };

  const updateInvert = (t: number): void => {
    const p = K.mod(t, K.T_LOOP);
    for (let ci = 0; ci < 2; ci++) {
      const car = cars[ci]!;
      let u = -1;
      for (const w of K.ARC_WINDOWS) {
        if (w.arc !== car.arc) continue;
        const uu = p - w.p0;
        if (uu >= 0 && uu <= car.arc.T) u = uu;
      }
      const grp = car.truck.group;
      const vis = u >= 0;
      car.vis = vis;
      grp.visible = vis;
      car.wA.g.visible = vis;
      car.fA.g.visible = vis;
      roleWrap.get(car.wW)!.visible = vis && stage === 2;
      roleWrap.get(car.fW)!.visible = vis && stage === 2;
      roleWrap.get(car.dW)!.visible = vis && stage === 2;
      if (!vis) continue;
      const phi = K.arcPhi(car.arc, u);
      car.phi = phi;
      const sc = K.smooth(u / K.ARC_FADE) * K.smooth((car.arc.T - u) / K.ARC_FADE);
      if (sc < 1e-3) grp.visible = false;
      // 차가 작아지면 힘도 함께 숨긴다(화살표만 남지 않게)
      if (sc < 0.6) {
        car.wA.g.visible = false;
        car.fA.g.visible = false;
        roleWrap.get(car.wW)!.visible = false;
        roleWrap.get(car.fW)!.visible = false;
        roleWrap.get(car.dW)!.visible = false;
      }
      const sp = Math.sin(phi);
      const cp = Math.cos(phi);
      const [cx, cy] = car.c;
      tmpR.set(0, 0, 1);
      tmpU.set(-sp, -cp, 0);
      tmpT.set(cp, -sp, 0); // −T
      tmpM.makeBasis(tmpR, tmpU, tmpT);
      tmpQ.setFromRotationMatrix(tmpM);
      grp.quaternion.copy(tmpQ);
      grp.position.set(cx + car.arc.q * sp, cy + car.arc.q * cp, 0);
      grp.scale.setScalar(0.42 * sc);
      // 바퀴: 위 바퀴는 레일 위를 구르고, 닿은 아래 바퀴도 구른다
      const roll = (K.ARC_R * (K.ARC_DEG * K.DEG - phi)) / 0.42;
      const N = K.arcN(car.arc.c, phi);
      for (const w of car.truck.top) w.rotation.x = -roll / 0.26;
      for (const w of car.truck.bot) w.rotation.x = N < 0 ? roll / 0.16 : 0;
      setTruckGlow(car.truck, N > 0, N < 0, false);
      // 화살표: 무게와 레일이 미는 힘(같은 배율, 옆으로 벌렸다)
      const bx = cx + 0.95 * sp;
      const by = cy + 0.95 * cp;
      car.wA.g.position.set(bx + 0.16, by, 0.55);
      car.wA.set(0.28);
      const dx = N > 0 ? -sp : sp; // N > 0 이면 U = −(sin φ, cos φ)
      const dy = N > 0 ? -cp : cp;
      const len = 0.28 * Math.abs(N);
      // 레일이 미는 힘은 힘을 받는 바퀴가 레일에 닿는 높이에서 시작한다(빠른 차는 레일 아래쪽, 느린 차는 위쪽)
      const fr = K.ARC_R + (N > 0 ? -0.0672 : 0.0672);
      const fx = cx + fr * sp - 0.13;
      const fy = cy + fr * cp;
      car.fA.g.position.set(fx, fy, 0.55);
      car.fA.g.rotation.z = Math.atan2(dy, dx);
      car.fA.set(len);
      roleWrap.get(car.wW)!.position.set(bx + 0.16 + 0.18, by - 0.28, 0.55);
      roleWrap.get(car.fW)!.position.set(fx + dx * len - 0.3, fy + dy * len, 0.55);
    }
  };

  const setStageVis = (): void => {
    ride.visible = stage === 0;
    close.visible = stage === 1;
    invert.visible = stage === 2;
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      wraps[i]!.visible = d.stage === stage && d.role === 'none';
    }
  };
  const apply = (): void => {
    if (stage === 0) updateRide(tm);
    else if (stage === 1) updateClose(tm);
    else updateInvert(tm);
    // 힘 이름표는 setStageVis 가 꺼 둔 채 각 단계 갱신이 켠다
    if (stage !== 1) for (const r of ['top1', 'bot1', 'side1'] as Role[]) roleWrap.get(r)!.visible = false;
    if (stage !== 2) for (const r of ['wF', 'wS', 'fF', 'fS', 'descF', 'descS'] as Role[]) roleWrap.get(r)!.visible = false;
  };
  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    setStageVis();
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const roadLabel = (name: K.RoadName): string =>
    ({ straight: '곧은 길', valley: '골짜기', hill: '빠른 언덕', loop: '고리', turn: '굽은 길', slow: '속도를 줄이는 길', lift: '끌어 올리는 길', down: '내리막' })[name];
  const fN = K.newFrame();
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage === 0) {
      const f = K.forces(sNow0, fN);
      out.push({ label: '지금 있는 길', value: roadLabel(K.pieces[fN.piece]!.name) });
      out.push({ label: '힘을 받는 바퀴', value: f.N < 0 ? '아래 바퀴' : f.Q > 1e-6 ? '위 바퀴와 옆 바퀴' : '위 바퀴' });
    } else if (stage === 1) {
      const idx = K.pieceIndexAt(s1.sMod);
      out.push({ label: '지금 있는 길', value: roadLabel(K.pieces[idx]!.name) });
      const ph = s1.phase;
      out.push({
        label: '힘을 받는 바퀴',
        value:
          ph === 'topToBot'
            ? '위 바퀴에서 아래 바퀴로 바뀌는 중'
            : ph === 'botToTop'
              ? '아래 바퀴에서 위 바퀴로 바뀌는 중'
              : ph === 'bot'
                ? '아래 바퀴'
                : ph === 'sideMove'
                  ? '위 바퀴, 옆 바퀴는 닿거나 떨어지는 중'
                  : ph === 'side'
                    ? '위 바퀴와 옆 바퀴'
                    : '위 바퀴'
      });
    } else {
      out.push({ label: '꼭대기에서의 v²/(g·r)', value: '빠른 차 2.40 / 느린 차 0.25' });
      out.push({ label: '힘을 받는 바퀴', value: '빠른 차는 위 바퀴 / 느린 차는 아래 바퀴' });
      out.push({ label: '꼭대기에서 레일이 미는 쪽', value: '빠른 차는 아래쪽 / 느린 차는 위쪽' });
    }
    const principle = [
      '차는 곧게 가려 하고 레일은 차의 방향을 바꿔요. 빠른 언덕에서는 무게만으로 부족해, 레일이 아래 바퀴를 거쳐 차를 더 아래로 밀어요. 굽은 길에서는 옆 바퀴를 굽은 길의 안쪽으로 밀어요.',
      '위·옆·아래 바퀴가 세 방향에서 레일을 감싸요. 필요한 힘의 방향이 바뀌면 힘을 받는 바퀴도 바뀌어요. 이 그림에서는 옆 바퀴가 레일의 바깥쪽에 있어, 왼쪽으로 돌면 왼쪽 레일의 옆 바퀴가 닿아요.',
      '고리 꼭대기에서 빠른 차는 무게만으로 원을 따라 돌기에 모자라요. 그래서 위 바퀴가 레일을 누르고, 레일은 차를 더 아래로 밀어요. 느린 차는 무게가 남아서 아래 바퀴가 차를 받쳐요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '차의 빠르기는 높이에서 계산했지만 마찰과 공기 저항은 뺐어요. 실제 차는 점점 느려져요. 작은 길에서 힘을 크게 과장했어요.' });
    out.push({
      label: '메모',
      value: '실제 고리는 위가 좁은 물방울 모양이 많아요. 실제 길은 서서히 휘고, 굽은 길은 안쪽으로 기울여 힘을 줄여요. 놀이기구에서는 안전바를 확인하고 직원의 안내를 따르세요.'
    });
    const stageMemo = [
      '작은 차의 옆 바퀴와 아래 바퀴는 생략했어요. 노란 장치가 차를 다시 처음 빠르기로 줄인 뒤 사슬이 끌어 올려요. 사슬의 걸쇠와 속도를 줄이는 장치의 속은 뺐어요.',
      '차와 함께 가며 본 그림이라 차는 제자리에 있고 레일의 가로대가 움직여요. 실제 길과 차는 굽거나 기울지만 모두 펴서 바퀴와 레일을 비교해요. 끌어 올리는 길은 건너뛰고 나머지 길을 느리게 봐요. 바퀴 크기에 맞춘 길의 움직임도 실제보다 작아요. 바퀴의 틈은 크게 그렸어요. 화살표 길이는 힘의 크기가 아니에요. 옆 바퀴가 안쪽인 차도 있어요.',
      '서로 다른 빠르기의 짧은 부분을 5배 느리게 보여요. 두 차가 이어서 달리는 것은 아니에요. 무게와 레일의 힘은 같은 배율로 그리고, 겹치지 않게 옆으로 벌렸어요. 차는 길의 시작과 끝에서 나타나고 사라져요.'
    ];
    out.push({ label: '메모', value: stageMemo[stage]! });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'ride', label: '한 바퀴', hint: '주황 길에서는 아래 바퀴가, 초록 길에서는 위 바퀴와 옆 바퀴가 힘을 받아요. 고리에서는 어떨까요?', view: { pos: [1.5, 4.15, 5.1], target: [0, 0.72, 0.05] } },
      { id: 'wheels', label: '세 바퀴', hint: '빛나는 바퀴가 힘을 받아요. 빠른 언덕에서 위 바퀴가 떨어진 뒤 아래 바퀴가 닿는지 보세요.', view: { pos: [0.1, 1.95, 4.25], target: [0, 1.31, 0] } },
      { id: 'inverted', label: '거꾸로 비교', hint: '두 차 모두 거꾸로 지나가요. 빨간 화살표의 방향과 빛나는 바퀴를 비교해 보세요.', view: { pos: [0, 1.45, 4.9], target: [0, 1.13, 0] } }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [1.5, 4.15, 5.1], target: [0, 0.72, 0.05] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
