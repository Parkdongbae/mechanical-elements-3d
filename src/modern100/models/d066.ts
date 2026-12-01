// 066 3D 프린터 — 노즐은 x·z 로, 바닥판은 y 로만 움직이고, 톱니 롤러가 민 실의 부피만큼 줄이 나온다.
// 설계표 docs/modern100-sheets/066.md · 식은 kit/k066.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초).
// 좌표: x = 좌우, y = 높이, z = 앞뒤(+z 가 카메라 쪽). headGroup 은 (nx, 0, nz), beamGroup 은 (0, 0, nz), bedGroup 의 y 는 바닥판 윗면.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, markAnchor, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, stadiumShape, threadedRod, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, boxMesh, cylGeo, cylMesh, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k066';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const CUT = 0xf2c79b;
const GX = -(K.RG + K.RF); // 톱니 롤러 중심 x
const IX = K.RG + K.RF; // 누름 바퀴 중심 x
const GY = 2.36;

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 drivePostTip 와 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): void {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
}

/** 평평한 면(위치 z) */
function flatFace(pts: V2[], z: number): THREE.BufferGeometry {
  const g = new THREE.ShapeGeometry(shapeFrom(pts));
  g.translate(0, 0, z);
  return g;
}

/** 닫힌 (r, y) 단면(첫 점 = 끝 점)을 z = 0 으로 자른 면: 오른쪽과 거울상 왼쪽 */
function cutFaceOf(profile: V2[]): THREE.BufferGeometry {
  const pts = profile.slice(0, -1);
  const a = flatFace(pts, 0.002);
  const b = flatFace(
    pts.map(([r, y]) => [-r, y] as V2).reverse(),
    0.002
  );
  return merge([a, b]);
}

/** 납작한 화살표(아래로 향한다). 카메라에서 세모로 보인다 */
function makeDownArrow(): THREE.Group {
  const grp = named(new THREE.Group(), 'bedDownArrow');
  const m = glow(0x55b9e8, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const pts: V2[] = [
    [-0.0125, 0],
    [0.0125, 0],
    [0.0125, -0.06],
    [0.04, -0.06],
    [0, -0.13],
    [-0.04, -0.06],
    [-0.0125, -0.06]
  ];
  const geo = new THREE.ExtrudeGeometry(shapeFrom(pts), { depth: 0.01, bevelEnabled: false });
  geo.translate(0, 0, -0.005);
  const a = mesh(geo, m);
  a.castShadow = false;
  a.receiveShadow = false;
  a.renderOrder = 8;
  grp.add(a);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 줄 한 네모의 닫힌 길(80칸). side 0 왼쪽, 1 오른쪽(거울상, 음수 scale 을 쓰지 않는다). 시작 단면만 막는다 */
function beadLoop(side: number): THREE.BufferGeometry {
  const N = K.NCELL;
  const R = K.HL / 2;
  const cxp = K.W / 2 - R;
  const M = 16;
  const pu: number[] = [];
  const pv: number[] = [];
  const pc: number[] = [];
  const ps: number[] = [];
  for (let k = 0; k < 8; k++) {
    const th = -Math.PI / 2 + (k * Math.PI) / 7;
    pu.push(cxp + R * Math.cos(th));
    pv.push(R + R * Math.sin(th));
    pc.push(Math.cos(th));
    ps.push(Math.sin(th));
  }
  for (let k = 0; k < 8; k++) {
    const th = Math.PI / 2 + (k * Math.PI) / 7;
    pu.push(-cxp + R * Math.cos(th));
    pv.push(R + R * Math.sin(th));
    pc.push(Math.cos(th));
    ps.push(Math.sin(th));
  }
  // 단면 중심과 변마다의 방향
  const cxs: number[] = [];
  const czs: number[] = [];
  const tmp = [0, 0];
  for (let i = 0; i <= N; i++) {
    K.squareLocal(i === N ? 1 : (i * K.CELL) / K.SQ_LEN, tmp);
    cxs.push(side === 0 ? tmp[0]! : -tmp[0]!);
    czs.push(tmp[1]!);
  }
  const dx: number[] = [];
  const dz: number[] = [];
  for (let i = 0; i < N; i++) {
    const ax = cxs[i + 1]! - cxs[i]!;
    const az = czs[i + 1]! - czs[i]!;
    const L = Math.hypot(ax, az);
    dx.push(ax / L);
    dz.push(az / L);
  }
  // 단면 i 의 옆 방향(모서리는 √2 배 비스듬히)
  const lx: number[] = [];
  const lz: number[] = [];
  for (let i = 0; i <= N; i++) {
    const a = i === 0 ? 0 : i - 1;
    const b = i === N ? N - 1 : i;
    lx.push(-dz[a]! + -dz[b]!);
    lz.push(dx[a]! + dx[b]!);
    if (a === b || (Math.abs(dx[a]! - dx[b]!) < 1e-9 && Math.abs(dz[a]! - dz[b]!) < 1e-9)) {
      lx[i] = -dz[b]!;
      lz[i] = dx[b]!;
    }
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const tri = (a: number[], b: number[], c: number[], na: number[], nb: number[], nc: number[]): void => {
    const ux = b[0]! - a[0]!;
    const uy = b[1]! - a[1]!;
    const uz = b[2]! - a[2]!;
    const wx = c[0]! - a[0]!;
    const wy = c[1]! - a[1]!;
    const wz = c[2]! - a[2]!;
    const gx = uy * wz - uz * wy;
    const gy = uz * wx - ux * wz;
    const gz = ux * wy - uy * wx;
    const mx = na[0]! + nb[0]! + nc[0]!;
    const my = na[1]! + nb[1]! + nc[1]!;
    const mz = na[2]! + nb[2]! + nc[2]!;
    const flip = gx * mx + gy * my + gz * mz < 0;
    const order = flip ? [a, c, b] : [a, b, c];
    const ordN = flip ? [na, nc, nb] : [na, nb, nc];
    for (let q = 0; q < 3; q++) {
      pos.push(order[q]![0]!, order[q]![1]!, order[q]![2]!);
      nor.push(ordN[q]![0]!, ordN[q]![1]!, ordN[q]![2]!);
    }
  };
  const ring = (i: number): number[][] => {
    const out: number[][] = [];
    for (let m = 0; m < M; m++) out.push([cxs[i]! + lx[i]! * pu[m]!, pv[m]!, czs[i]! + lz[i]! * pu[m]!]);
    return out;
  };
  // 시작 단면 막기
  {
    const r0 = ring(0);
    const nn = [-dx[0]!, 0, -dz[0]!];
    for (let m = 1; m < M - 1; m++) tri(r0[0]!, r0[m]!, r0[m + 1]!, nn, nn, nn);
  }
  // 칸마다 16 개의 면(칸마다 법선을 따로 둔다)
  for (let i = 0; i < N; i++) {
    const A = ring(i);
    const B = ring(i + 1);
    const nx = -dz[i]!;
    const nz = dx[i]!;
    const nm: number[][] = [];
    for (let m = 0; m < M; m++) nm.push([nx * pc[m]!, ps[m]!, nz * pc[m]!]);
    for (let m = 0; m < M; m++) {
      const m1 = (m + 1) % M;
      tri(A[m]!, A[m1]!, B[m1]!, nm[m]!, nm[m1]!, nm[m1]!);
      tri(A[m]!, B[m1]!, B[m]!, nm[m]!, nm[m1]!, nm[m]!);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}
/** 시작 단면을 막는 삼각형이 14 개(꼭짓점 42 개), 한 칸이 32 개(꼭짓점 96 개) */
const CAP_VERTS = 42;
const CELL_VERTS = 96;

/** 이 벨트의 이(톱니) 하나의 모양과 배치 */
interface TeethSpec {
  im: THREE.InstancedMesh;
  n: number;
  len: number;
  hide: boolean[];
}

export default function buildD066(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.0, 3.0));

  // ───────────── 재질 ─────────────
  const matBase = paint(0x53616d, { roughness: 0.55, metalness: 0.1 });
  const matPost = paint(0x8293a1, { roughness: 0.5, metalness: 0.1 });
  const matSteel = steel();
  const matSteelPlain = steel({ grain: false });
  const matMotor = paint(0x3f4a54, { roughness: 0.5, metalness: 0.2 });
  const matYellow = paint(0xf2b619, { roughness: 0.5, metalness: 0 });
  const matBelt = plastic(0x364451, { grain: false, roughness: 0.8 });
  const matTooth = plastic(0x0d1215, { grain: false, roughness: 0.9 });
  const matBeam = paint(0x2f7fd8, { roughness: 0.5, metalness: 0.05 });
  const matBlue = plastic(0x2f7fd8, { grain: false, roughness: 0.5 });
  const matOrange = paint(0xf08c1e, { roughness: 0.5, metalness: 0 });
  const matBedTop = plastic(0x34424d, { grain: false, roughness: 0.95 });
  const matWhite = paint(0xf4f6f8, { roughness: 0.4, metalness: 0 });
  const matTeal = paint(0x47a7a1, { roughness: 0.5, metalness: 0.05 });
  const matTealDark = paint(0x318984, { roughness: 0.5, metalness: 0.05 });
  const matMelt = paint(0xff8a3c, { roughness: 0.4, metalness: 0 });
  const matBlock = paint(0xd7804d, { roughness: 0.45, metalness: 0.6 });
  const matHeater = paint(0xd8362f, { roughness: 0.5, metalness: 0 });
  const matBrass = paint(0xe1ac3f, { roughness: 0.3, metalness: 0.7 });
  const matCold = paint(0xd5dde2, { roughness: 0.4, metalness: 0.5 });
  const matBreak = steel({ color: 0xb8c4cb, grain: false });
  const matFan = paint(0x536b79, { roughness: 0.5, metalness: 0.1 });
  const matCutFace = paint(CUT, { roughness: 0.6, metalness: 0 });
  const noShade = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  };

  const add = <T extends THREE.Object3D>(p: THREE.Object3D, o: T): T => {
    p.add(o);
    return o;
  };

  // ───────────── 바깥 틀·기둥·앞뒤 안내 레일 ─────────────
  add(
    g,
    named(
      mesh(
        merge([
          boxGeo(-1.5, 1.5, 0.18, 0.24, 0.94, 1.1),
          boxGeo(-1.5, 1.5, 0.18, 0.24, -1.1, -0.94),
          boxGeo(-1.5, -1.34, 0.18, 0.24, -0.94, 0.94),
          boxGeo(1.34, 1.5, 0.18, 0.24, -0.94, 0.94)
        ]),
        matBase
      ),
      'baseFrame'
    )
  );
  add(g, boxMesh(-1.47, -1.37, 0.24, 1.7, 0.87, 0.97, matPost, 'cornerPostFL'));
  add(g, boxMesh(1.37, 1.47, 0.24, 1.7, 0.87, 0.97, matPost, 'cornerPostFR'));
  add(g, boxMesh(-1.47, -1.37, 0.24, 1.7, -0.97, -0.87, matPost, 'cornerPostBL'));
  add(g, boxMesh(1.37, 1.47, 0.24, 1.7, -0.97, -0.87, matPost, 'cornerPostBR'));
  add(g, boxMesh(-1.37, 1.37, 1.6, 1.7, -0.97, -0.87, matPost, 'rearCross'));
  add(g, boxMesh(-1.48, -1.36, 1.7, 1.78, -1.15, 1.0, matSteel, 'railL'));
  add(g, boxMesh(1.36, 1.48, 1.7, 1.78, -1.15, 1.0, matSteel, 'railR'));
  // 높이 모터와 안내봉의 받침(설계표에 없던 얇은 판: 봉과 모터가 baseFrame 에 이어지게)
  add(g, boxMesh(-0.62, 0.98, 0.24, 0.27, -1.07, -0.77, matBase, 'rearFoot'));

  // ───────────── 앞뒤 모터와 벨트(왼쪽) ─────────────
  add(g, cylMesh('x', 0.13, -1.54, -1.36, 1.93, -1.02, matMotor, 'motorZ', 40));
  add(g, boxMesh(-1.48, -1.36, 1.78, 1.8, -1.1, -0.94, matBase, 'motorZMount'));
  add(g, cylMesh('x', 0.02, -1.6, -1.54, 1.93, -1.02, matSteelPlain, 'zShaftBack', 16));
  add(g, boxMesh(-1.54, -1.42, 1.78, 1.99, 0.8, 0.9, matBase, 'zPulleySupport'));
  add(g, cylMesh('x', 0.02, -1.6, -1.54, 1.93, 0.85, matSteelPlain, 'zAxleFront', 16));
  const zPulleys: THREE.Group[] = [];
  for (const zc of [-1.02, 0.85]) {
    const pg = named(new THREE.Group(), zc < 0 ? 'zPulleyBack' : 'zPulleyFront');
    pg.position.set(-1.58, 1.93, zc);
    pg.add(named(mesh(cylGeo('x', 0.07, -0.02, 0.02, 0, 0, 40), matYellow), 'zPulleyRim'));
    pg.add(noShade(named(mesh(cylGeo('x', 0.011, 0.02, 0.024, 0.04, 0, 12), matWhite), 'zPulleyDot')));
    g.add(pg);
    zPulleys.push(pg);
  }
  // 벨트(닫힌 길: 폭 0.04, 두께 0.012, 아래쪽 가닥 1.854(겉면 1.848))
  const beltGeo = (c0: number, c1: number, yc: number): THREE.BufferGeometry => {
    const outer = stadiumShape(c0, yc, c1, yc, 0.082);
    outer.holes.push(stadiumShape(c0, yc, c1, yc, 0.07));
    return extrude(outer, 0.04, 0, 24);
  };
  {
    const bg = beltGeo(-1.02, 0.85, 1.93);
    bg.rotateY(-Math.PI / 2);
    bg.translate(-1.58, 0, 0);
    add(g, named(mesh(bg, matBelt), 'zBelt'));
  }

  // ───────────── 좌우 이동 틀(beamGroup: z = nz) ─────────────
  const beamG = named(new THREE.Group(), 'beamGroup');
  g.add(beamG);
  add(beamG, boxMesh(-1.34, 1.34, 1.8, 1.92, -0.42, -0.31, matBeam, 'beam'));
  add(beamG, boxMesh(-1.5, -1.34, 1.78, 1.92, -0.46, -0.27, matBeam, 'beamEndL'));
  add(beamG, boxMesh(1.34, 1.5, 1.78, 1.92, -0.46, -0.27, matBeam, 'beamEndR'));
  // 벨트 풀리 받침(축 구멍을 뚫는다)
  for (const sx of [-1, 1]) {
    const sh = shapeFrom([
      [sx * 1.13, 1.92],
      [sx * 1.27, 1.92],
      [sx * 1.27, 2.12],
      [sx * 1.13, 2.12]
    ]);
    sh.holes.push(circlePath(sx * 1.2, 2.02, 0.021));
    const sg = extrude(sh, 0.11, 0, 24);
    sg.translate(0, 0, -0.365);
    add(beamG, named(mesh(sg, matBeam), sx < 0 ? 'pulleySupportL' : 'pulleySupportR'));
  }
  add(beamG, cylMesh('z', 0.12, -0.64, -0.42, -1.2, 2.02, matMotor, 'motorX', 40));
  const xPulleys: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    add(beamG, cylMesh('z', 0.02, -0.42, -0.26, sx * 1.2, 2.02, matSteelPlain, sx < 0 ? 'xAxleL' : 'xAxleR', 16));
    const pg = named(new THREE.Group(), sx < 0 ? 'xPulleyL' : 'xPulleyR');
    pg.position.set(sx * 1.2, 2.02, -0.28);
    pg.add(named(mesh(cylGeo('z', 0.07, -0.02, 0.02, 0, 0, 40), matYellow), 'xPulleyRim'));
    pg.add(noShade(named(mesh(cylGeo('z', 0.011, 0.02, 0.024, 0.04, 0, 12), matWhite), 'xPulleyDot')));
    beamG.add(pg);
    xPulleys.push(pg);
  }
  {
    const bg = beltGeo(-1.2, 1.2, 2.02);
    bg.translate(0, 0, -0.28);
    add(beamG, named(mesh(bg, matBelt), 'xBelt'));
  }
  add(beamG, boxMesh(-1.6, -1.5, 1.82, 1.848, -0.4, -0.33, matSteelPlain, 'zBeltClamp'));

  // 벨트의 이(톱니): 길이를 정수로 나눈 간격, 집게 둘레는 숨긴다
  const toothGeoX = new THREE.BoxGeometry(0.012, 0.008, 0.03);
  const toothGeoZ = new THREE.BoxGeometry(0.03, 0.008, 0.012);
  const makeTeeth = (name: string, geo: THREE.BufferGeometry, a0: number, a1: number, halfClamp: number): TeethSpec => {
    const len = K.loopLen(a0, a1, 0.086);
    const n = Math.round(len / 0.1);
    const im = new THREE.InstancedMesh(geo, matTooth, n);
    im.name = name;
    im.frustumCulled = false;
    im.castShadow = false;
    im.receiveShadow = false;
    const hide: boolean[] = [];
    for (let i = 0; i < n; i++) {
      const d = ((i + 0.5) * len) / n;
      const dd = Math.min(d, len - d);
      hide.push(dd < halfClamp + 0.008);
    }
    return { im, n, len, hide };
  };
  const teethZ = makeTeeth('zBeltTeeth', toothGeoZ, -1.02, 0.85, 0.035);
  const teethX = makeTeeth('xBeltTeeth', toothGeoX, -1.2, 1.2, 0.08);
  teethZ.im.position.set(-1.58, 1.93, -0.085);
  teethX.im.position.set(0, 2.02, -0.28);
  g.add(teethZ.im);
  beamG.add(teethX.im);
  const mT = new THREE.Matrix4();
  const mZero = new THREE.Matrix4().makeScale(0, 0, 0);
  const lp = [0, 0, 0, 0];
  const placeTeeth = (T: TeethSpec, a0: number, a1: number, yc: number, shift: number, c0: number, axisZ: boolean, fixed: number, oq: number): void => {
    for (let i = 0; i < T.n; i++) {
      if (T.hide[i] === true) {
        T.im.setMatrixAt(i, mZero);
        continue;
      }
      K.loopAt(shift + c0 + ((i + 0.5) * T.len) / T.n, a0, a1, yc, 0.086, lp);
      if (axisZ) {
        mT.makeRotationX(Math.atan2(lp[2]!, lp[3]!));
        mT.setPosition(fixed, lp[1]! - yc, lp[0]! - oq);
      } else {
        mT.makeRotationZ(Math.atan2(lp[3]!, lp[2]!) - Math.PI / 2);
        mT.setPosition(lp[0]! - oq, lp[1]! - yc, fixed);
      }
      T.im.setMatrixAt(i, mT);
    }
    T.im.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 바닥판과 높이 나사 ─────────────
  const bedG = named(new THREE.Group(), 'bedGroup');
  g.add(bedG);
  {
    const bg = new THREE.BoxGeometry(1.9, 0.06, 1.24);
    bg.translate(0, -0.03, 0);
    const bp = new THREE.Mesh(bg, [matOrange, matOrange, matBedTop, matOrange, matOrange, matOrange]);
    bp.castShadow = true;
    bp.receiveShadow = true;
    bp.name = 'bedPlate';
    bedG.add(bp);
  }
  add(
    bedG,
    named(
      mesh(merge([boxGeo(-0.55, -0.45, -0.12, -0.06, -0.8, 0.5), boxGeo(0.45, 0.55, -0.12, -0.06, -0.8, 0.5), boxGeo(-0.6, 0.92, -0.12, -0.06, -0.84, -0.76)]), matBase),
      'bedFrame'
    )
  );
  // 안내봉(고정)과 그것을 감싼 고리, 나사의 너트
  for (const sx of [-1, 1]) {
    add(g, cylMesh('y', 0.03, 0.27, 1.6, sx * 0.5, -0.92, matSteel, sx < 0 ? 'guideRodL' : 'guideRodR', 20));
    const ring = named(mesh(lathe(tubeProfile(0.032, 0.08, -0.16, -0.02, 0), 40), matSteelPlain), sx < 0 ? 'guideRingL' : 'guideRingR');
    ring.position.set(sx * 0.5, 0, -0.92);
    bedG.add(ring);
  }
  {
    const prof: V2[] = [
      [0.05, -0.16],
      [0.08, -0.16],
      [0.08, -0.02],
      [0.05, -0.02],
      [0.05, -0.03],
      [0.056, -0.0475],
      [0.05, -0.065],
      [0.05, -0.075],
      [0.056, -0.0925],
      [0.05, -0.11],
      [0.05, -0.12],
      [0.056, -0.1375],
      [0.05, -0.155]
    ];
    prof.push(prof[0]!);
    const nut = named(mesh(lathe(prof, 40), matSteelPlain), 'liftNut');
    nut.position.set(0.8, 0, -0.92);
    bedG.add(nut);
  }
  const screw = named(new THREE.Group(), 'liftScrew');
  screw.position.set(0.8, 0, -0.92);
  g.add(screw);
  screw.add(
    named(
      mesh(threadedRod({ rMajor: 0.048, depth: 0.012, pitch: K.PITCH, y0: 0.36, y1: 1.6, segs: 48, chamfer0: true, chamfer1: true, capBottom: true, capTop: true }), matSteel),
      'threadedRod'
    )
  );
  add(g, cylMesh('y', 0.15, 0.27, 0.36, 0.8, -0.92, matMotor, 'motorY', 40));

  // ───────────── 쌓이는 줄과 완성품 ─────────────
  const printG = named(new THREE.Group(), 'printGroup');
  bedG.add(printG);
  const beadBase = [beadLoop(0), beadLoop(1)];
  const beads: THREE.Mesh[][] = [[], [], []]; // [층][옆]
  const beadGeos: THREE.BufferGeometry[] = [];
  for (let j = 0; j < 3; j++) {
    for (let side = 0; side < 2; side++) {
      const bgeo = new THREE.BufferGeometry();
      bgeo.setAttribute('position', beadBase[side]!.getAttribute('position'));
      bgeo.setAttribute('normal', beadBase[side]!.getAttribute('normal'));
      bgeo.boundingSphere = beadBase[side]!.boundingSphere;
      bgeo.boundingBox = beadBase[side]!.boundingBox;
      beadGeos.push(bgeo);
      const m = named(new THREE.Mesh(bgeo, matBlue), `bead${j}${side === 0 ? 'L' : 'R'}`);
      m.castShadow = true;
      m.receiveShadow = true;
      m.position.set(side === 0 ? -K.CX : K.CX, K.HL * j, 0);
      m.visible = false;
      printG.add(m);
      beads[j]![side] = m;
    }
  }

  // ───────────── 노즐 머리(headGroup: (nx, 0, nz)) ─────────────
  const headG = named(new THREE.Group(), 'headGroup');
  g.add(headG);
  // 좌우 이동 틀 위에서 미끄러지는 받침과 벨트 집게, 뒤판
  add(headG, boxMesh(-0.3, 0.3, 1.8, 1.92, -0.31, -0.24, matBeam, 'headSlide'));
  add(headG, boxMesh(-0.08, 0.08, 1.92, 1.938, -0.3, -0.24, matSteelPlain, 'xBeltClamp'));
  {
    const sh = shapeFrom([
      [-0.4, 1.72],
      [0.62, 1.72],
      [0.62, 2.7],
      [-0.4, 2.7]
    ]);
    sh.holes.push(circlePath(GX, GY, 0.035));
    const pg = extrude(sh, 0.04, 0.003, 24);
    pg.translate(0, 0, -0.22);
    add(headG, named(mesh(pg, matPost), 'plate'));
  }
  // 실 모터와 톱니 롤러
  add(headG, cylMesh('z', 0.15, -0.5, -0.24, GX, GY, matMotor, 'extruderMotor', 40));
  const gearG = named(new THREE.Group(), 'driveGear');
  gearG.position.set(GX, GY, 0);
  headG.add(gearG);
  {
    const pts: V2[] = [];
    const rRoot = 0.142;
    for (let i = 0; i < 30; i++) {
      const a = (i * TAU) / 30;
      const da = (Math.PI / 180) * 1;
      const P = (r: number, d: number): V2 => [r * Math.cos(a + d * da), r * Math.sin(a + d * da)];
      pts.push(P(rRoot, -5.2), P(K.RG, -2.4), P(K.RG, 2.4), P(rRoot, 5.2));
    }
    const sh = shapeFrom(pts);
    sh.holes.push(circlePath(0, 0, 0.03));
    gearG.add(named(mesh(extrude(sh, 0.12, 0.004, 16), matOrange), 'driveGearTeeth'));
    gearG.add(named(mesh(cylGeo('z', 0.03, -0.24, 0.07, 0, 0, 20), matSteelPlain), 'driveAxle'));
    gearG.add(noShade(named(mesh(boxGeo(0.034, 0.13, -0.006, 0.006, 0.06, 0.064), matWhite), 'driveGearMark')));
  }
  // 누름 바퀴와 팔, 용수철
  const idlerG = named(new THREE.Group(), 'idlerWheel');
  idlerG.position.set(IX, GY, 0);
  headG.add(idlerG);
  {
    const prof: V2[] = [
      [0.025, -0.06],
      [0.06, -0.06],
      [0.06, -0.05],
      [0.11, -0.05],
      [0.11, -0.06],
      [K.RG, -0.06],
      [K.RG, 0.06],
      [0.11, 0.06],
      [0.11, 0.05],
      [0.06, 0.05],
      [0.06, 0.06],
      [0.025, 0.06],
      [0.025, -0.06]
    ];
    const wg = lathe(prof, 48);
    wg.rotateX(Math.PI / 2);
    idlerG.add(named(mesh(wg, matTeal), 'idlerWheelBody'));
    idlerG.add(named(mesh(cylGeo('z', 0.025, -0.17, 0.07, 0, 0, 20), matSteelPlain), 'idlerAxle'));
    idlerG.add(noShade(named(mesh(cylGeo('z', 0.012, 0.06, 0.064, 0.13, 0, 14), matWhite), 'idlerDot')));
  }
  add(headG, cylMesh('z', 0.025, -0.2, -0.08, 0.33, 2.16, matSteelPlain, 'idlerPin', 20));
  {
    const bar = (x0: number, y0: number, x1: number, y1: number, holes: [number, number][], name: string): THREE.Mesh => {
      const sh = stadiumShape(x0, y0, x1, y1, 0.035);
      for (const [hx, hy] of holes) sh.holes.push(circlePath(hx, hy, 0.026));
      const geo = extrude(sh, 0.06, 0.002, 12);
      geo.translate(0, 0, -0.13);
      return named(mesh(geo, matTealDark), name);
    };
    add(headG, bar(0.33, 2.16, IX, GY, [[0.33, 2.16], [IX, GY]], 'idlerArmLower'));
    add(headG, bar(IX, GY, 0.29, 2.6, [[IX, GY]], 'idlerArmUpper'));
  }
  add(headG, boxMesh(0.58, 0.62, 2.53, 2.67, -0.2, -0.07, matBase, 'springPost'));
  const spring = coilSpring('idlerSpring', 4, 0.045, 0.012, 0x2fae5a);
  spring.group.name = 'idlerSpringGroup';
  spring.group.position.set(0.58, 2.6, -0.13);
  spring.group.rotation.y = Math.PI;
  spring.set(0.255);
  headG.add(spring.group);
  {
    const end = spring.group.getObjectByName('idlerSpringEnd');
    if (end) markAnchor(end);
  }
  // 식히는 통 둘레의 팬
  {
    const sh = shapeFrom([
      [-0.16, 1.78],
      [0.2, 1.78],
      [0.2, 2.06],
      [-0.16, 2.06]
    ]);
    sh.holes.push(circlePath(0, 1.92, 0.135));
    const fg = extrude(sh, 0.06, 0.002, 32);
    fg.rotateY(Math.PI / 2);
    fg.translate(0.23, 0, 0);
    add(headG, named(mesh(fg, matFan), 'coolFan'));
    add(headG, cylMesh('x', 0.03, 0.2, 0.28, 1.92, 0, matFan, 'coolFanHub', 16));
    add(headG, boxMesh(0.26, 0.28, 1.91, 1.93, 0, 0.15, matFan, 'coolFanStrut'));
  }
  const fanRotor = named(new THREE.Group(), 'coolFanBlades');
  fanRotor.position.set(0.23, 1.92, 0);
  headG.add(fanRotor);
  {
    const bl: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 5; k++) {
      const b = boxGeo(-0.012, 0.012, 0.03, 0.13, -0.0225, 0.0225);
      b.rotateX((k * TAU) / 5);
      bl.push(b);
    }
    fanRotor.add(named(mesh(merge(bl), matFan), 'fanBlades'));
  }
  // 실과 녹은 플라스틱(온 원통)
  add(headG, cylMesh('y', K.RF, 1.6, 2.82, 0, 0, matBlue, 'filament', 32));
  add(headG, named(mesh(lathe([[0, 1.2], [0.044, 1.2], [0.044, 1.24], [K.RF, 1.3], [K.RF, 1.6], [0, 1.6]], 32), matMelt), 'melt'));
  const markMeshes: THREE.Mesh[] = [];
  for (let j = 0; j < 7; j++) {
    const m = noShade(named(mesh(cylGeo('y', K.RF + 0.0015, -0.005, 0.005, 0, 0, 24), matWhite), `filamentMark${j}`));
    headG.add(m);
    markMeshes.push(m);
  }
  const meltDrop = noShade(named(mesh(cylGeo('y', 0.065, 1.13, 1.2, 0, 0, 32, 0.044), matMelt), 'meltDrop'));
  headG.add(meltDrop);
  // 열 부분(0·1단계는 온 모양, 2단계는 앞쪽 z > 0 의 절반을 자른 모양)
  const headFull = named(new THREE.Group(), 'hotFull');
  const headCut = named(new THREE.Group(), 'hotCut');
  headG.add(headFull, headCut);
  const coldProfile: V2[] = [
    [0.074, 1.7],
    [0.11, 1.7]
  ];
  for (const y of [1.72, 1.82, 1.92, 2.02, 2.1]) coldProfile.push([0.11, y], [0.2, y], [0.2, y + 0.035], [0.11, y + 0.035]);
  coldProfile.push([0.11, 2.14], [0.074, 2.14], [0.074, 1.7]);
  const breakProfile = tubeProfile(0.074, 0.09, 1.6, 1.7, 0);
  const nozzleProfile: V2[] = [
    [0.045, 1.2],
    [0.08, 1.2],
    [0.12, 1.3],
    [0.12, 1.36],
    [0.074, 1.36],
    [0.074, 1.3],
    [0.045, 1.24],
    [0.045, 1.2]
  ];
  const HP = Math.PI / 2;
  const lathePair = (prof: V2[], mat: THREE.Material, name: string): void => {
    headFull.add(named(mesh(lathe(prof, 48), mat), name));
    const half = named(mesh(lathe(prof, 48, HP, Math.PI), mat), name + 'Half');
    headCut.add(half);
    headCut.add(noShade(named(new THREE.Mesh(cutFaceOf(prof), matCutFace), name + 'CutFace')));
  };
  lathePair(coldProfile, matCold, 'coldTube');
  lathePair(breakProfile, matBreak, 'heatBreak');
  lathePair(nozzleProfile, matBrass, 'nozzle');
  {
    const full = shapeFrom([
      [-0.17, -0.14],
      [0.17, -0.14],
      [0.17, 0.14],
      [-0.17, 0.14]
    ]);
    full.holes.push(circlePath(0, 0, 0.074));
    const fg = extrude(full, 0.24, 0, 32);
    fg.rotateX(-Math.PI / 2);
    fg.translate(0, 1.48, 0);
    headFull.add(named(mesh(fg, matBlock), 'heatBlock'));
    const half = new THREE.Shape();
    half.moveTo(-0.17, 0);
    half.lineTo(-0.074, 0);
    half.absarc(0, 0, 0.074, Math.PI, 0, true);
    half.lineTo(0.17, 0);
    half.lineTo(0.17, 0.14);
    half.lineTo(-0.17, 0.14);
    half.closePath();
    const hg = extrude(half, 0.24, 0, 32);
    hg.rotateX(-Math.PI / 2);
    hg.translate(0, 1.48, 0);
    headCut.add(named(mesh(hg, matBlock), 'heatBlockHalf'));
    const face = merge([
      flatFace([[0.074, 1.36], [0.17, 1.36], [0.17, 1.6], [0.074, 1.6]], 0.002),
      flatFace([[-0.17, 1.36], [-0.074, 1.36], [-0.074, 1.6], [-0.17, 1.6]], 0.002)
    ]);
    headCut.add(noShade(named(new THREE.Mesh(face, matCutFace), 'heatBlockCutFace')));
  }
  add(headG, boxMesh(-0.21, -0.17, 1.4, 1.56, -0.12, 0.1, matHeater, 'heater'));

  // 흐름의 점(깊이 검사 켬)
  const mkDots = (name: string, color: number, n: number, rad: number): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), paint(color, { grain: false, roughness: 0.4, metalness: 0 }), n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    setMM(im, { kind: 'flow' });
    im.userData.noAO = true;
    im.userData.rad = rad;
    headG.add(im);
    return im;
  };
  const meltDots = mkDots('meltDots', 0xffe14a, 5, 0.018);
  const airDots = mkDots('airDots', 0x8ed3f5, 12, 0.016);
  const mD = new THREE.Matrix4();
  const putDot = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, s: number): void => {
    const sc = s > 0.01 ? s * (im.userData.rad as number) : 0;
    mD.makeScale(sc, sc, sc);
    mD.setPosition(x, y, z);
    im.setMatrixAt(i, mD);
  };

  // ───────────── 화살표 ─────────────
  const arrow = makeDownArrow();
  g.add(arrow);

  // ───────────── 이름표 ─────────────
  const parents: Record<string, THREE.Object3D> = { head: headG, beam: beamG, world: g, bed: bedG, print: printG };
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  // tip: [부모, x, y, z] — 지시선이 닿는 자리(보이지 않는 작은 삼각형)
  interface TagDef {
    stage: number;
    text: string;
    parent: string;
    pos: [number, number, number];
    scale: number;
    tip: [string, number, number, number] | null;
    /** 이름표를 쓰는 조건(없으면 단계만 맞으면 보임) */
    when?: 'stack' | 'lower';
    leaderObj?: string;
  }
  const RFT = K.RF + 0.001;
  const TAGS: TagDef[] = [
    { stage: 0, text: '플라스틱 실', parent: 'head', pos: [0.62, 2.86, 0], scale: 0.85, tip: ['head', 0, 2.75, RFT] },
    { stage: 0, text: '좌우 이동 틀', parent: 'beam', pos: [0.85, 2.3, -0.3], scale: 0.85, tip: ['beam', 1.1, 1.921, -0.35] },
    { stage: 0, text: '앞뒤 안내 레일', parent: 'world', pos: [-1.15, 1.28, 1.15], scale: 0.85, tip: ['world', -1.42, 1.74, 1.001] },
    { stage: 0, text: '오르내리는 바닥판', parent: 'bed', pos: [0.3, -0.42, 0.95], scale: 0.85, tip: ['bed', 0.3, -0.03, 0.621] },
    { stage: 0, text: '뜨거운 노즐', parent: 'head', pos: [-0.58, 1.5, 0.35], scale: 0.85, tip: ['head', 0, 1.33, 0.121] },
    { stage: 1, text: '높이 나사', parent: 'world', pos: [1.18, 1.3, -0.87], scale: 0.5, tip: ['world', 0.8, 1.45, -0.869] },
    { stage: 1, text: '뜨거운 노즐', parent: 'head', pos: [-0.36, 1.42, 0.15], scale: 0.5, tip: ['head', 0, 1.33, 0.121] },
    { stage: 1, text: '쌓인 층', parent: 'bed', pos: [0, -0.02, 0.72], scale: 0.5, tip: ['print', -0.42, 0.035, 0.266], when: 'stack' },
    { stage: 1, text: '오르내리는 바닥판', parent: 'bed', pos: [-0.72, -0.2, 0.72], scale: 0.5, tip: ['bed', -0.6, -0.03, 0.621] },
    { stage: 1, text: '바닥판이 내려감', parent: 'bed', pos: [0.78, -0.24, 0.72], scale: 0.5, tip: null, when: 'lower' },
    { stage: 2, text: '플라스틱 실', parent: 'head', pos: [-0.36, 2.78, 0.1], scale: 0.45, tip: ['head', 0, 2.75, RFT] },
    { stage: 2, text: '톱니 롤러', parent: 'head', pos: [-0.62, 2.5, 0.1], scale: 0.45, tip: ['head', -0.27, 2.4, 0.061] },
    { stage: 2, text: '누름 바퀴', parent: 'head', pos: [0.66, 2.3, 0.1], scale: 0.45, tip: ['head', 0.27, 2.34, 0.061] },
    { stage: 2, text: '누르는 용수철', parent: 'head', pos: [0.6, 2.82, 0.1], scale: 0.45, tip: null, leaderObj: 'idlerSpringEnd' },
    { stage: 2, text: '식히는 통', parent: 'head', pos: [0.52, 1.98, 0.15], scale: 0.45, tip: ['head', 0.09, 1.97, 0.003] },
    { stage: 2, text: '가열 덩어리', parent: 'head', pos: [-0.52, 1.5, 0.15], scale: 0.45, tip: ['head', -0.12, 1.48, 0.003] },
    { stage: 2, text: '뜨거운 노즐', parent: 'head', pos: [0.46, 1.28, 0.15], scale: 0.45, tip: ['head', 0.1, 1.33, 0.003] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: THREE.Group[] = [];
  TAGS.forEach((td, idx) => {
    let target: THREE.Object3D | string = noLeader;
    if (td.tip !== null) {
      const nm = `tip${idx}`;
      // 2단계 이름표의 끝 자리는 2단계에서 보이는 자른 면 쪽 그룹에 둔다
      const par = td.stage === 2 && td.tip[0] === 'head' && td.tip[3] < 0.01 ? headCut : parents[td.tip[0]]!;
      addTip(nm, par, td.tip[1], td.tip[2], td.tip[3]);
      target = nm;
    } else if (td.leaderObj !== undefined) target = td.leaderObj;
    const w = named(new THREE.Group(), `tagWrap_${td.stage}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), target));
    w.position.set(...td.pos);
    w.scale.set(td.scale, td.scale, 1);
    parents[td.parent]!.add(w);
    wraps.push(w);
  });

  // ───────────── 상태와 자세 ─────────────
  let tm = 0;
  let stage = 0;
  const st = K.newState();
  const fp: [number, number, number] = [0, 0, 0];

  const apply = (): void => {
    K.state(tm, st);
    const { nx, nz, drop, feed } = st;
    headG.position.set(nx, 0, nz);
    beamG.position.z = nz;
    const bedTop = K.BED0 - drop;
    bedG.position.y = bedTop;
    screw.rotation.y = (TAU * drop) / K.PITCH;
    fp[0] = nx;
    fp[2] = nz;

    // 벨트 풀리와 이
    const zr = -nz / K.PULLEY_R;
    for (const p of zPulleys) p.rotation.x = zr;
    const xr = nx / K.PULLEY_R;
    for (const p of xPulleys) p.rotation.z = xr;
    placeTeeth(teethZ, -1.02, 0.85, 1.93, nz, 0.655, true, 0, -0.085);
    placeTeeth(teethX, -1.2, 1.2, 2.02, nx, 1.2, false, 0, 0);

    // 실을 미는 톱니 롤러와 누름 바퀴(되감으면 둘 다 거꾸로)
    gearG.rotation.z = -feed / K.RG;
    idlerG.rotation.z = feed / K.RG;
    fanRotor.rotation.x = TAU * K.mod(tm, K.T);
    for (let j = 0; j < 7; j++) {
      const y = K.markY(feed, j);
      const f = K.edgeFade(y - 1.6, 1.2, 0.04);
      const m = markMeshes[j]!;
      m.position.y = y;
      m.visible = f > 0.02;
      m.scale.set(1, Math.max(0.05, f), 1);
    }
    meltDrop.visible = st.printing;

    // 쌓이는 줄
    printG.scale.setScalar(Math.max(1e-4, st.scale));
    printG.visible = st.scale > 0.001;
    for (let j = 0; j < 3; j++) {
      for (let side = 0; side < 2; side++) {
        const n = K.cells(st, j, side);
        const m = beads[j]![side]!;
        m.visible = n > 0;
        m.geometry.setDrawRange(0, n > 0 ? CAP_VERTS + n * CELL_VERTS : 0);
      }
    }

    // 2단계의 점
    const s2 = stage === 2;
    meltDots.visible = s2;
    airDots.visible = s2;
    if (s2) {
      for (let j = 0; j < 5; j++) {
        const y = K.meltY(feed, j);
        putDot(meltDots, j, 0, y, K.RF + 0.004, K.edgeFade(1.585 - y, 0.3, 0.03));
      }
      meltDots.instanceMatrix.needsUpdate = true;
      for (let r = 0; r < 2; r++) {
        for (let j = 0; j < 6; j++) {
          const d = K.mod(0.28 * tm + 0.14 * (j + 0.5 * r), 0.84);
          putDot(airDots, r * 6 + j, 0.47 - d, r === 0 ? 1.87 : 1.97, 0.11, K.edgeFade(d, 0.84, 0.05));
        }
      }
      airDots.instanceMatrix.needsUpdate = true;
    }

    // 화살표(바닥판이 내려가는 동안, 1단계)
    const aOn = stage === 1 && st.lowering;
    arrow.visible = aOn;
    arrow.position.set(0.78, bedTop - 0.03, 0.65);

    // 이름표
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      let on = td.stage === stage;
      if (on && td.when === 'stack') on = st.pl > 0 && st.scale > 0.5;
      if (on && td.when === 'lower') on = st.lowering;
      wraps[i]!.visible = on;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    headFull.visible = stage < 2;
    headCut.visible = stage === 2;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const PHASE = [
    '준비',
    '노즐을 첫 자리로 옮기는 중',
    '왼쪽 네모를 짜는 중',
    '실을 되감는 중',
    '노즐을 옮기는 중',
    '실을 다시 미는 중',
    '오른쪽 네모를 짜는 중',
    '바닥판을 내리는 중',
    '',
    '출력을 마침',
    '노즐을 비켜 놓는 중',
    '완성한 모양 보기',
    '완성한 작품을 치우는 중',
    '빈 바닥판을 올리는 중'
  ];
  const 원리 = [
    '노즐은 이동 틀과 안내 레일을 따라 좌우와 앞뒤로 움직여요. 이 모형에서는 바닥판이 높이를 맡아요. 다른 프린터는 움직이는 부분이 다를 수 있어요.',
    '한 줄은 앞의 줄 위에 놓여요. 층이 끝나면 노즐과 새 줄 사이를 맞추기 위해 바닥판이 층 높이만큼 내려가요. 그래서 이미 쌓은 줄을 뚫지 않아요.',
    '누름 바퀴와 톱니 롤러가 실을 붙잡아 밀어요. 실은 식히는 통과 좁은 목을 지나 뜨거운 곳에서 녹아요. 미끄러지지 않는다고 보면 넣은 실의 부피와 나온 줄의 부피가 같아요.'
  ];
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const c = st.c;
    out.push({ label: '지금 쌓는 층', value: c < 0.5 || c >= 14.6 ? '준비' : c > 10.86 ? '완성' : `${st.k + 1} / 3번째` });
    out.push({ label: '지금', value: PHASE[st.ph]! });
    if (stage >= 1) {
      out.push({ label: '넣은 실의 길이(모형)', value: `${Math.max(0, st.feed).toFixed(2)}칸` });
      out.push({ label: '나온 줄의 길이(모형)', value: `${st.pl.toFixed(2)}칸` });
    }
    if (stage === 2) out.push({ label: '실의 단면 / 줄의 단면', value: '2배' });
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({
      label: '메모',
      value: `${stage === 2 ? '앞쪽 절반을 잘라 속을 보여 줘요. 실을 감아 둔 바퀴, 안쪽 온도 센서와 전선은 뺐어요. ' : ''}노즐, 실과 줄은 크게 그렸고 한 층의 시간은 짧게 줄였어요. 주황색은 녹은 곳을 알아보라고 칠한 색이에요. 같은 플라스틱이 식으면 파란 줄이 돼요.`
    });
    out.push({
      label: '메모',
      value:
        stage < 2
          ? '이 모형은 노즐이 좌우·앞뒤로, 바닥판이 위아래로 움직여요. 노즐이 위아래로 움직이거나 바닥판이 앞뒤로 움직이는 구조도 있어요. 완성품이 작아져 사라지고 바닥판이 돌아오는 것은 되풀이를 위한 장면이에요. 실제로는 사람이 식힌 뒤 떼어 내요.'
          : '이 모형은 실의 단면을 줄의 단면의 두 배로 크게 했어요. 롤러가 미끄러지지 않고, 되감으면 바로 나오지 않는다고 보았어요. 실제로는 실이 조금 늦게 나오거나 흘러내릴 수 있어요.'
    });
    out.push({
      label: '메모',
      value: '첫 층은 바닥에 잘 붙어야 해요. 아래가 비고 크게 튀어나온 곳은 임시 받침이 필요할 수 있어요. 노즐과 바닥판이 뜨거우니 만지지 말고, 나오는 공기를 밖으로 내보내게 환기하고 안내를 지키세요. 식은 뒤에 물건을 떼세요.'
    });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '세 방향', hint: '좌우와 앞뒤로 움직이는 것, 위아래로 움직이는 것을 구별하세요. 세 층을 쌓는 것도 보세요.', view: { pos: [1.6, 2.75, 5.35], target: [-0.1, 1.5, -0.05] } },
      { id: 'layers', label: '한 층씩 쌓기', hint: '층이 끝날 때마다 바닥판이 한 줄의 높이만큼 내려가는지 보세요. 옮겨 갈 때 줄은 나오지 않아요.', view: { pos: [0.35, 2.1, 2.95], target: [0, 1.0, 0] } },
      { id: 'extrude', label: '실 밀어 넣기', hint: '톱니 롤러와 누름 바퀴가 실을 잡아 밀어요. 다른 곳으로 갈 때는 실이 조금 위로 되감겨요.', view: { pos: [0.3, 2.3, 2.75], target: [0.03, 1.95, 0] } }
    ],
    setStage,
    notes,
    followPoint(): readonly [number, number, number] | null {
      return stage === 2 ? fp : null;
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [1.6, 2.75, 5.35], target: [-0.1, 1.5, -0.05] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
      for (const b of beadGeos) b.dispose();
      for (const b of beadBase) b.dispose();
      teethZ.im.dispose();
      teethX.im.dispose();
    }
  };
}
