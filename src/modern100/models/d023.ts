// 023 카메라 자동 초점 — 코일에 전류를 흘리면 고정된 자석의 힘으로 렌즈 통이 광축을 따라 움직이고, 앞뒤 판 용수철의 힘과 맞는 자리에서 멈춘다.
// 가까운 꽃을 또렷하게 찍으려면 렌즈가 센서에서 멀어진다(−x). 설계표 docs/modern100-sheets/023.md · 식과 단면은 kit/k023.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 14 초, 조작 없음).
// 좌표: 광축은 x(센서가 +x), 광축 y 1.16 · z 0. 0단계는 온전한 묶음(whole), 1·2단계는 z ≤ 0 반쪽 묶음(half — 열린 쪽이 +z, 카메라 쪽). 음수 scale 없음.
// 자석: 안쪽(r 0.61~0.685)이 N(빨강), 바깥이 S(파랑) → B 는 안쪽을 향한다. 위 단면의 전류는 ⊗(−z), 아래는 ⊙(+z) → 코일이 받는 힘은 −x(센서에서 멀어지는 쪽). 부호를 바꾸지 않는다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glass, glow, paint } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, tint } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k023';

const A = K.AXIS_Y;
const PI = Math.PI;
const DEG = PI / 180;
const CUT = 0xf2c79b;
const NEAR = 0xf08c1e; // 가까운 꽃의 빛
const FAR = 0x2f7fd8; // 먼 산의 빛
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 모양 도우미 ─────────────
/** 단면 (r, x) → 축이 x 방향인 회전체(축 y 1.16). half 면 z ≤ 0 반쪽(φ0 = π/2, φLen = π) */
function latheAxis(profile: K.V2[], half: boolean): THREE.BufferGeometry {
  const g = lathe(profile, 72, half ? PI / 2 : 0, half ? PI : PI * 2);
  g.rotateZ(-PI / 2);
  g.translate(0, A, 0);
  return g;
}

/** 반쪽 회전체의 잘린 면: 단면 윤곽을 위아래 거울로 두 번, z 0~0.004 로 압출 */
function cutCapGeo(profile: K.V2[]): THREE.BufferGeometry {
  const pts = profile.length > 2 && profile[0]![0] === profile[profile.length - 1]![0] && profile[0]![1] === profile[profile.length - 1]![1] ? profile.slice(0, -1) : profile;
  const top = pts.map(([r, x]) => [x, A + r] as [number, number]);
  const bot = pts.map(([r, x]) => [x, A - r] as [number, number]);
  const g = merge([extrude(shapeFrom(top), 0.004, 0, 2), extrude(shapeFrom(bot), 0.004, 0, 2)]);
  g.translate(0, 0, 0.002);
  return g;
}

/** z 0~0.004 의 얇은 잘린 면 상자들 */
function capBoxes(list: readonly [number, number, number, number][]): THREE.BufferGeometry {
  return merge(list.map(([x0, x1, y0, y1]) => boxGeo(x0, x1, y0, y1, 0, 0.004)));
}

/** x0~x1 판: y 0.18~2.14 · z ±0.98, 가운데 광축에 반지름 holeR 구멍(0 이면 막힘). half 면 z −0.98~0 */
function plateGeo(x0: number, x1: number, holeR: number, half: boolean): THREE.BufferGeometry {
  const y0 = 0.18;
  const y1 = 2.14;
  const W = 0.98;
  const s = new THREE.Shape();
  if (half) {
    s.moveTo(0, y0);
    s.lineTo(W, y0);
    s.lineTo(W, y1);
    s.lineTo(0, y1);
    if (holeR > 0) {
      s.lineTo(0, A + holeR);
      s.absarc(0, A, holeR, PI / 2, -PI / 2, true);
    }
    s.closePath();
  } else {
    s.moveTo(-W, y0);
    s.lineTo(W, y0);
    s.lineTo(W, y1);
    s.lineTo(-W, y1);
    s.closePath();
    if (holeR > 0) s.holes.push(circlePath(0, A, holeR));
  }
  const g = extrude(s, x1 - x0, 0, 48); // shape X = −z, Y = y, 압출 = x
  g.rotateY(PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 자석 한 덩이: 반지름 r0~r1, 각 thA~thB(도, +y 에서 −z 쪽으로 잰 각), x0~x1 */
function sectorGeo(r0: number, r1: number, thA: number, thB: number, x0: number, x1: number): THREE.BufferGeometry {
  const g = extrude(annularSector(r0, r1, PI / 2 - thB * DEG, PI / 2 - thA * DEG), x1 - x0, 0, 14);
  g.rotateY(PI / 2);
  g.translate((x0 + x1) / 2, A, 0);
  return g;
}

/** 지시선이 닿는 자리: 부품 면 위의 보이지 않는 작은 삼각형(부품의 자식) */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

// ───────────── 화살표 ─────────────
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}
const CONE_L = 0.09;
function makeArrow(mat: THREE.Material, name: string, rod: number, coneR: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(rod, rod, 1, 10);
  sg.rotateZ(-PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(coneR, CONE_L, 16);
  hg.rotateZ(-PI / 2);
  hg.translate(CONE_L / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head };
}
/** 시작점에서 ±x(dir) 쪽으로 길이 len(촉은 그대로 0.09) */
function putArrowX(a: Arrow, x: number, y: number, z: number, dir: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.set(0, dir > 0 ? 0 : PI, 0);
  const sl = Math.max(0.001, len - CONE_L);
  a.shaft.scale.x = sl;
  a.head.position.x = sl;
}
/** 시작점에서 ±z(dir) 쪽으로 길이 len */
function putArrowZ(a: Arrow, x: number, y: number, z: number, dir: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.set(0, dir > 0 ? -PI / 2 : PI / 2, 0);
  const sl = Math.max(0.001, len - CONE_L);
  a.shaft.scale.x = sl;
  a.head.position.x = sl;
}

// ───────────── 판 용수철의 팔(미리 만든 버퍼의 x 만 고친다) ─────────────
interface Leaf {
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  x0: number;
  station: Uint8Array;
  sgn: Int8Array;
  last: number;
}
function leafArm(k: number, x0: number, mat: THREE.Material, name: string): Leaf {
  const N = K.LEAF.segs;
  const t = K.LEAF.t;
  // 각 칸의 네 모서리: 0 (rLo, −t) · 1 (rHi, −t) · 2 (rHi, +t) · 3 (rLo, +t)
  const P = (i: number, c: number): [number, number, number] => {
    const [r, phi, x] = K.armAt(k, i / N, 0, x0);
    const rLo = Math.max(K.LEAF.r0, r - K.LEAF.half);
    const rHi = Math.min(K.LEAF.r1, r + K.LEAF.half);
    const rc = c === 0 || c === 3 ? rLo : rHi;
    return [x + (c < 2 ? -t : t), A + rc * Math.cos(phi), -rc * Math.sin(phi)];
  };
  const pos: number[] = [];
  const station: number[] = [];
  const sgn: number[] = [];
  const tri = (a: [number, number, number], b: [number, number, number], c: [number, number, number], ia: number[], hint: [number, number, number]): void => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const order = nx * hint[0] + ny * hint[1] + nz * hint[2] >= 0 ? [0, 1, 2] : [0, 2, 1];
    const pts = [a, b, c];
    for (const o of order) {
      pos.push(pts[o]![0], pts[o]![1], pts[o]![2]);
      station.push(ia[o]!);
      sgn.push(ia[o]! >= 100 ? 1 : -1);
    }
  };
  // ia: 칸 번호 + (+x 쪽 모서리면 100 을 더함)
  const quad = (i0: number, c0: number, i1: number, c1: number, i2: number, c2: number, i3: number, c3: number, hint: [number, number, number]): void => {
    const a = P(i0, c0), b = P(i1, c1), c = P(i2, c2), d = P(i3, c3);
    const id = (i: number, cc: number): number => i + (cc >= 2 ? 100 : 0);
    tri(a, b, c, [id(i0, c0), id(i1, c1), id(i2, c2)], hint);
    tri(a, c, d, [id(i0, c0), id(i2, c2), id(i3, c3)], hint);
  };
  for (let i = 0; i < N; i++) {
    const phi = K.armAt(k, (i + 0.5) / N, 0, x0)[1];
    const rad: [number, number, number] = [0, Math.cos(phi), -Math.sin(phi)];
    const hints: [number, number, number][] = [[-1, 0, 0], rad, [1, 0, 0], [0, -rad[1], -rad[2]]];
    for (let e = 0; e < 4; e++) {
      const e2 = (e + 1) % 4;
      quad(i, e, i, e2, i + 1, e2, i + 1, e, hints[e]!);
    }
  }
  const T0 = (() => {
    const a = P(0, 0), b = P(1, 0);
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]] as [number, number, number];
  })();
  const T1 = (() => {
    const a = P(N - 1, 0), b = P(N, 0);
    return [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as [number, number, number];
  })();
  quad(0, 0, 0, 1, 0, 2, 0, 3, T0);
  quad(N, 0, N, 1, N, 2, N, 3, T1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const m = named(mesh(geo, mat), name);
  m.frustumCulled = false;
  return { mesh: m, geo, x0, station: Uint8Array.from(station.map((v) => v % 100)), sgn: Int8Array.from(sgn), last: Number.NaN };
}
const LEAF_XS = new Float64Array(K.LEAF.segs + 1);
function leafSet(l: Leaf, s: number): void {
  if (l.last === s) return;
  l.last = s;
  const N = K.LEAF.segs;
  const attr = l.geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = attr.array as Float32Array;
  for (let i = 0; i <= N; i++) LEAF_XS[i] = l.x0 - s * (1 - K.S(i / N)); // K.armAt 의 x 와 같은 식(팔 번호와 상관없음)
  for (let v = 0; v < l.station.length; v++) arr[v * 3] = LEAF_XS[l.station[v]!]! + l.sgn[v]! * K.LEAF.t;
  attr.needsUpdate = true;
  l.geo.computeVertexNormals();
}

// ───────────── 번진 원 · 빛 도우미 ─────────────
function flowMat(color: number): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, depthTest: false, depthWrite: false });
  m.toneMapped = false;
  return m;
}
function flowMesh(geo: THREE.BufferGeometry, mat: THREE.Material, name: string, order = 6): THREE.Mesh {
  const m = named(new THREE.Mesh(geo, mat), name);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  m.renderOrder = order;
  m.userData.noAO = true;
  return m;
}
function segGeo(r: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, 1, 8);
  g.rotateZ(-PI / 2);
  return g;
}
/** 길이 1 원기둥(광축 x)을 두 점 사이에 놓는다 */
function putSeg(m: THREE.Mesh, x0: number, y0: number, x1: number, y1: number, z: number): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy);
  m.visible = L > 1e-4;
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
  m.rotation.set(0, 0, Math.atan2(dy, dx));
  m.scale.set(Math.max(L, 1e-4), 1, 1);
}

export default function buildD023(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 4.2));

  // ───────────── 재질 ─────────────
  const matCase = paint(0x4f6678);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matSteel = paint(0x77838f);
  const matMag = paint(0xffffff, { roughness: 0.45 });
  matMag.vertexColors = true;
  const matBoard = paint(0x2f8a52);
  const matPlate = paint(0x26303c);
  const matBarrel = paint(0xf2c230);
  const matLens = glass(0x8fd3f5, 0.4);
  const matCoil = paint(0xf08c1e);
  matCoil.emissive.set(0xff9a30);
  matCoil.emissiveIntensity = 0;
  const matLeaf = paint(0x2fae5a);
  const matSym = paint(0x141414);
  matSym.depthTest = false;
  matSym.depthWrite = false;
  const matN = paint(0xd8503f);
  const matS = paint(0x3f7fd0);

  const wholeG = named(new THREE.Group(), 'whole');
  const halfG = named(new THREE.Group(), 'half');
  g.add(wholeG, halfG);

  interface SetParts {
    mover: THREE.Group;
    leaves: Leaf[];
    inner: THREE.Group[]; // 안쪽 고리(움직인다): 앞·뒤
    marks: THREE.Mesh[];
  }

  // ═════════ 한 묶음 만들기(half 면 z ≤ 0 반쪽) ═════════
  const buildSet = (half: boolean): SetParts => {
    const grp = half ? halfG : wholeG;
    const sf = half ? 'H' : 'W';
    const add = <T extends THREE.Object3D>(o: T, parent: THREE.Object3D = grp): T => {
      parent.add(o);
      return o;
    };
    const lathePart = (name: string, profile: K.V2[], mat: THREE.Material, capMat: THREE.Material, parent: THREE.Object3D = grp): THREE.Mesh => {
      const m = add(named(mesh(latheAxis(profile, half), mat), name + sf), parent);
      if (half) {
        const cap = add(named(mesh(cutCapGeo(profile), capMat), name + 'Cut' + sf), parent);
        cap.castShadow = false;
      }
      return m;
    };
    // 바깥 통과 앞뒤 벽
    add(named(mesh(plateGeo(0.28, 1.96, 0.9, half), matCase), 'case' + sf));
    const frontWall = add(named(mesh(plateGeo(0.22, 0.28, 0.5, half), matCase), 'frontWall' + sf));
    add(named(mesh(plateGeo(1.96, 2.04, 0, half), matCase), 'rearWall' + sf));
    if (half) {
      const cap = add(
        named(
          mesh(
            capBoxes([
              [0.28, 1.96, 0.18, A - 0.9],
              [0.28, 1.96, A + 0.9, 2.14],
              [0.22, 0.28, 0.18, A - 0.5],
              [0.22, 0.28, A + 0.5, 2.14],
              [1.96, 2.04, 0.18, 2.14]
            ]),
            matCut
          ),
          'caseCut' + sf
        )
      );
      cap.castShadow = false;
    }
    // 자석 받침
    lathePart('yoke', K.tubeP(K.YOKE.r0, K.YOKE.r1, K.YOKE.x0, K.YOKE.x1), matSteel, matSteel);
    // 자석 넷: 위(+y)에서 −z 쪽으로 잰 각 0°·90°·180°·270° 가 가운데, 저마다 70°
    const ranges: [number, number][] = half ? [[0, 35], [55, 125], [145, 180]] : [[-35, 35], [55, 125], [145, 215], [235, 305]];
    const redGeos = ranges.map(([a, b]) => tint(sectorGeo(K.MAG.rIn, K.MAG.rMid, a, b, K.MAG.x0, K.MAG.x1), 0xd8503f));
    const blueGeos = ranges.map(([a, b]) => tint(sectorGeo(K.MAG.rMid, K.MAG.rOut, a, b, K.MAG.x0, K.MAG.x1), 0x3f7fd0));
    add(named(mesh(merge([...redGeos, ...blueGeos]), matMag), 'magnets' + sf));
    if (half) {
      const capN = add(
        named(
          mesh(
            capBoxes([
              [K.MAG.x0, K.MAG.x1, A + K.MAG.rIn, A + K.MAG.rMid],
              [K.MAG.x0, K.MAG.x1, A - K.MAG.rMid, A - K.MAG.rIn]
            ]),
            matN
          ),
          'magnetNCut' + sf
        )
      );
      const capS = add(
        named(
          mesh(
            capBoxes([
              [K.MAG.x0, K.MAG.x1, A + K.MAG.rMid, A + K.MAG.rOut],
              [K.MAG.x0, K.MAG.x1, A - K.MAG.rOut, A - K.MAG.rMid]
            ]),
            matS
          ),
          'magnetSCut' + sf
        )
      );
      capN.castShadow = false;
      capS.castShadow = false;
      tip(capN, 'tipMagN', 1.04, A + 0.648, 0.0045);
    }
    // 이미지 센서
    const zb: [number, number] = half ? [-0.5, 0] : [-0.5, 0.5];
    const zp: [number, number] = half ? [-0.45, 0] : [-0.45, 0.45];
    const sensor = add(named(mesh(boxGeo(1.9, 1.96, A - 0.5, A + 0.5, zb[0], zb[1]), matBoard), 'sensor' + sf));
    add(named(mesh(boxGeo(1.894, 1.9, A - 0.45, A + 0.45, zp[0], zp[1]), matPlate), 'sensorFace' + sf));
    if (half) {
      const c1 = add(named(mesh(boxGeo(1.9, 1.96, A - 0.5, A + 0.5, 0, 0.004), matBoard), 'sensorCut' + sf));
      const c2 = add(named(mesh(boxGeo(1.894, 1.9, A - 0.45, A + 0.45, 0, 0.004), matPlate), 'sensorFaceCut' + sf));
      c1.castShadow = false;
      c2.castShadow = false;
      tip(c1, 'tipSensor1', 1.93, A + 0.44, 0.0045);
      tip(c1, 'tipSensor2', 1.93, A - 0.42, 0.0045);
    }
    void sensor;

    // 움직이는 묶음(position.x = xL): 렌즈 통 · 렌즈 · 코일
    const mover = add(named(new THREE.Group(), 'mover' + sf));
    const barrel = lathePart('barrel', K.tubeP(K.BARREL.r0, K.BARREL.r1, K.BARREL.x0, K.BARREL.x1), matBarrel, matBarrel, mover);
    const lensP = K.lensP();
    const lens = lathePart('lens', lensP, matLens, matLens, mover);
    const coilParts = K.COIL.xs.map((cx) => {
      const t = new THREE.TorusGeometry(K.COIL.r, K.COIL.tube, 10, 48, half ? PI : PI * 2);
      if (half) {
        t.rotateZ(-PI / 2);
        t.rotateY(PI / 2);
      } else t.rotateY(PI / 2);
      t.translate(cx, A, 0);
      return t as THREE.BufferGeometry;
    });
    add(named(mesh(merge(coilParts), matCoil), 'coil' + sf), mover);
    const marks: THREE.Mesh[] = [];
    if (half) {
      const discs: THREE.BufferGeometry[] = [];
      for (const cx of K.COIL.xs) {
        for (const sy of [-1, 1]) {
          const c = new THREE.CircleGeometry(K.COIL.tube, 16);
          c.translate(cx, A + sy * K.COIL.r, 0.002);
          discs.push(c);
        }
      }
      const coilCut = add(named(mesh(merge(discs), matCoil), 'coilCut' + sf), mover);
      coilCut.castShadow = false;
      tip(coilCut, 'tipCoil', K.COIL.xs[1]!, A - K.COIL.r + 0.019, 0.0035);
      tip(barrel, 'tipBarrel1', -0.2, A + 0.49, 0.0045);
      tip(barrel, 'tipBarrel2', -0.3, A - 0.49, 0.0045);
      tip(lens, 'tipLens', 0, A - 0.4, 0.0045);
      // 전류 방향: 위 셋 ⊗(−z), 아래 셋 ⊙(+z) — 잘린 코일 앞 z 0.006~0.010
      const symMesh = (name: string, geo: THREE.BufferGeometry): THREE.Mesh => {
        const m = named(mesh(geo, matSym), name);
        m.castShadow = false;
        m.renderOrder = 9; // 힘 화살표(8)가 코일 위를 지나도 ⊗·⊙ 이 읽히게 위에 그린다
        m.userData.noAO = true;
        setMM(m, { kind: 'flow' });
        mover.add(m);
        marks.push(m);
        return m;
      };
      const dots = merge(
        K.COIL.xs.map((cx) => {
          const c = new THREE.CircleGeometry(0.01, 14);
          c.translate(cx, A - K.COIL.r, 0.008);
          return c as THREE.BufferGeometry;
        })
      );
      const bars: THREE.BufferGeometry[] = [];
      for (const cx of K.COIL.xs) {
        for (const a of [PI / 4, -PI / 4]) {
          const b = boxGeo(-0.017, 0.017, -0.0035, 0.0035, 0.006, 0.01);
          b.rotateZ(a);
          b.translate(cx, A + K.COIL.r, 0);
          bars.push(b);
        }
      }
      symMesh('markDotBottom', dots);
      symMesh('markCrossTop', merge(bars));
    }

    // 판 용수철: mover 밖(바깥 고리는 고정, 안쪽 고리는 렌즈 통과 같이 움직인다)
    const leaves: Leaf[] = [];
    const inner: THREE.Group[] = [];
    for (const [nm, x0] of [['leafFront', K.LEAF.xFront], ['leafRear', K.LEAF.xRear]] as [string, number][]) {
      const lg = add(named(new THREE.Group(), nm + sf));
      for (let k = 0; k < (half ? 2 : 4); k++) {
        const arm = leafArm(k, x0, matLeaf, `${nm}Arm${k}${sf}`);
        lg.add(arm.mesh);
        leaves.push(arm);
      }
      const ig = add(named(new THREE.Group(), nm + 'InnerRing' + sf), lg);
      const innerP = K.tubeP(0.52, 0.54, x0 - 0.006, x0 + 0.006);
      add(named(mesh(latheAxis(innerP, half), matLeaf), nm + 'Inner' + sf), ig);
      if (half) {
        const c = add(named(mesh(cutCapGeo(innerP), matLeaf), nm + 'InnerCut' + sf), ig);
        c.castShadow = false;
      }
      inner.push(ig);
      const outerP = K.tubeP(0.88, 0.9, x0 - 0.006, x0 + 0.006);
      add(named(mesh(latheAxis(outerP, half), matLeaf), nm + 'Outer' + sf), lg);
      if (half) {
        const c = add(named(mesh(cutCapGeo(outerP), matLeaf), nm + 'OuterCut' + sf), lg);
        c.castShadow = false;
        tip(c, nm === 'leafFront' ? 'tipLeafF' : 'tipLeafR', x0, A + 0.89, 0.0045);
      }
    }
    void frontWall;
    return { mover, leaves, inner, marks };
  };
  const whole = buildSet(false);
  const half = buildSet(true);
  // 0단계 지시선 자리: 앞 벽 앞면의 구멍 둘레(앞 벽은 x 0.22 가 앞면)
  tip(wholeG.getObjectByName('frontWallW')!, 'tipHoleW', 0.2195, A - 0.424, 0.318);

  // ═════════ 화면 ═════════
  const screenG = named(new THREE.Group(), 'screenG');
  g.add(screenG);
  screenG.add(named(mesh(merge([boxGeo(0.35, 1.75, 2.18, 3.08, -0.06, 0), boxGeo(0.95, 1.15, 2.14, 2.18, -0.06, 0)]), paint(0x1d2a36)), 'screen'));

  // ═════════ 꽃(z 로만 움직인다) ═════════
  const flower = named(new THREE.Group(), 'flower');
  g.add(flower);
  {
    const pot = new THREE.CylinderGeometry(0.14, 0.1, 0.3, 28);
    pot.translate(-2.0, 0.33, 0);
    flower.add(named(mesh(pot, paint(0xb8663f, { roughness: 0.7 })), 'flowerPot'));
    const stem = new THREE.CylinderGeometry(0.018, 0.018, 0.67, 10);
    stem.translate(-2.0, 0.795, 0);
    flower.add(named(mesh(stem, paint(0x2f8a52)), 'flowerStem'));
    const petals: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 5; k++) {
      const a = (90 + 72 * k) * DEG;
      const sp = new THREE.SphereGeometry(0.065, 18, 14);
      sp.translate(-2.04, A + 0.1 * Math.sin(a), 0.1 * Math.cos(a));
      petals.push(sp);
    }
    const petalMesh = named(mesh(merge(petals), paint(0xee78a5, { roughness: 0.55 })), 'flowerPetals');
    flower.add(petalMesh);
    const ctr = new THREE.SphereGeometry(0.045, 16, 12);
    ctr.translate(-2.035, A, 0);
    flower.add(named(mesh(ctr, paint(0xffd23a, { roughness: 0.5 })), 'flowerCenter'));
    // 눈에 보이는 꽃잎(앞쪽 위 꽃잎, 카메라 쪽 면) 위의 지시선 자리
    const a4 = (90 + 72 * 4) * DEG;
    const n = v3(0.35, 0.5, 0.8).normalize();
    tip(petalMesh, 'tipPetal', -2.04 + 0.065 * n.x, A + 0.1 * Math.sin(a4) + 0.065 * n.y, 0.1 * Math.cos(a4) + 0.065 * n.z);
  }

  // ═════════ 빛 · 번진 원 · 찍힌 모습(모두 흐름 표시) ═════════
  const matLN = flowMat(NEAR);
  const matLF = flowMat(FAR);
  const matDot = flowMat(NEAR);
  const matBlurN = flowMat(NEAR);
  const matBlurF = flowMat(FAR);
  const rayG = named(new THREE.Group(), 'rays');
  setMM(rayG, { kind: 'flow' });
  g.add(rayG);
  const sg = segGeo(0.009);
  const mkSegs = (mat: THREE.Material, nm: string): THREE.Mesh[] =>
    K.LIGHT_H.map((_, i) => {
      const m = flowMesh(sg, mat, `${nm}${i}`);
      rayG.add(m);
      return m;
    });
  const nearA = mkSegs(matLN, 'nearA');
  const nearB = mkSegs(matLN, 'nearB');
  const farA = mkSegs(matLF, 'farA');
  const farB = mkSegs(matLF, 'farB');
  const ballGeo = new THREE.SphereGeometry(0.025, 14, 10);
  const ballN = flowMesh(ballGeo, matLN, 'focusN');
  const ballF = flowMesh(ballGeo, matLF, 'focusF');
  rayG.add(ballN, ballF);
  const ringN = flowMesh(new THREE.TorusGeometry(0.025, 0.004, 6, 24), matDot, 'focusRing');
  rayG.add(ringN);
  const DOT_PIECES = 10;
  const dotted = new THREE.InstancedMesh(segGeo(0.005), matDot, K.LIGHT_H.length * DOT_PIECES);
  dotted.name = 'focusDotted';
  dotted.castShadow = false;
  dotted.receiveShadow = false;
  dotted.frustumCulled = false;
  dotted.renderOrder = 6;
  dotted.userData.noAO = true;
  rayG.add(dotted);
  // 센서의 번진 원(반쪽 센서이므로 z ≤ 0 반원, 축 x)
  const blurGeo = new THREE.CircleGeometry(1, 36, -PI / 2, PI);
  blurGeo.rotateY(PI / 2);
  const blurMatD = (m: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial => {
    m.side = THREE.DoubleSide;
    return m;
  };
  blurMatD(matBlurN);
  blurMatD(matBlurF);
  const blurN = flowMesh(blurGeo, matBlurN, 'blurN', 5);
  const blurF = flowMesh(blurGeo, matBlurF, 'blurF', 5);
  blurN.position.set(1.8905, A, 0);
  blurF.position.set(1.8905, A, 0);
  rayG.add(blurN, blurF);

  // 화면 속 사진: 빛마다 점 30 개
  const picG = named(new THREE.Group(), 'picture');
  setMM(picG, { kind: 'flow' });
  g.add(picG);
  const dotCircle = new THREE.CircleGeometry(1, 24);
  const mkPic = (dots: K.PicDot[], colors: number[], nm: string): { im: THREE.InstancedMesh; mat: THREE.MeshBasicMaterial; dots: K.PicDot[] } => {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false });
    const im = new THREE.InstancedMesh(dotCircle, mat, dots.length);
    im.name = nm;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    im.userData.noAO = true;
    const col = new THREE.Color();
    dots.forEach((d, i) => {
      col.set(colors[d.tone]!);
      im.setColorAt(i, col);
    });
    picG.add(im);
    return { im, mat, dots };
  };
  const picF = mkPic(K.flowerDots(), [0xff8fbd, 0xffd84f], 'pictureFlower');
  const picM = mkPic(K.mountDots(), [0x8fd0ff, 0x8fd0ff], 'pictureMountain');

  // ═════════ 화살표 ═════════
  const aMat = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const coilArrow = makeArrow(aMat(0xe03a2e), 'coilForceArrow', 0.016, 0.045);
  const leafArrow = makeArrow(aMat(0x167a42), 'leafForceArrow', 0.016, 0.045);
  const pushArrow = makeArrow(aMat(PURPLE), 'pushArrow', 0.016, 0.045);
  g.add(coilArrow.grp, leafArrow.grp, pushArrow.grp);

  // ═════════ 이름표 ═════════
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const st = K.newState();
  interface Lab {
    w: THREE.Group;
    stage: number;
    vis?: () => boolean;
    place?: () => void;
  }
  const labs: Lab[] = [];
  const addLab = (stage: number, text: string, k: number, target: string | null, x: number, y: number, z: number, vis?: () => boolean, place?: (w: THREE.Group) => void): THREE.Group => {
    const w = named(new THREE.Group(), `label${stage}_${text}`);
    const t = tag(text, v3(0, 0, 0));
    // 지시선 없음: 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(target === null ? leaderTo(t, w) : leaderTo(t, target));
    w.scale.setScalar(k);
    w.position.set(x, y, z);
    tagRoot.add(w);
    labs.push({ w, stage, vis, place: place ? () => place(w) : undefined });
    return w;
  };
  // 조작 중(simOn)이면 꽃은 바닥 안(ox ≥ FLOWER_MIN_OX)에 있을 때만 보인다
  let simOn = false;
  const nearOn = (): boolean => st.kN > 0.5 && st.q < 0.02 && (!simOn || st.ox >= K.FLOWER_MIN_OX);
  const farOn = (): boolean => st.kF > 0.5;
  const focusOn = (): boolean => (st.kN > 0.5 && st.xIN <= 1.903) || (st.kF > 0.5 && st.xIF <= 1.903);
  const focusX = (): number => Math.max(1.55, Math.min(1.75, st.kN > 0.5 ? st.xIN : st.xIF));
  const forceOn = (): boolean => st.u >= K.ARROW_MIN;
  // 0단계
  addLab(0, '가까운 꽃', 0.75, 'tipPetal', -1.35, 1.85, 0, nearOn);
  addLab(0, '아주 먼 산에서 온 빛', 0.75, null, -1.35, 1.85, 0, farOn);
  addLab(0, '찍힌 모습', 0.8, 'screen', -0.12, 2.85, 0);
  addLab(0, '카메라 앞 구멍', 0.7, 'tipHoleW', 0.05, 0.55, 1.1);
  // 1단계
  addLab(1, '가까운 꽃', 0.65, 'tipPetal', -1.75, 1.72, 0.1, nearOn);
  addLab(1, '아주 먼 산에서 온 빛', 0.6, null, -1.15, 1.85, 0, farOn);
  addLab(1, '렌즈', 0.6, 'tipLens', 1.0, 0.43, 0.2, undefined, (w) => w.position.x = 1.0 - st.s); // 렌즈 통 아래(렌즈를 가리지 않게)
  addLab(1, '렌즈 통', 0.6, 'tipBarrel1', 0.56, 1.95, 0.1, undefined, (w) => w.position.x = 0.56 - st.s);
  addLab(1, '빛이 모이는 점', 0.6, null, 1.6, 0.93, 0.2, focusOn, (w) => w.position.x = focusX());
  addLab(1, '이미지 센서', 0.6, 'tipSensor1', 1.8, 1.95, 0.1);
  addLab(1, '찍힌 모습', 0.65, 'screen', -0.1, 2.75, 0);
  // 2단계
  addLab(2, '렌즈 통', 0.42, 'tipBarrel2', 0.85, 0.5, 0.1, undefined, (w) => w.position.x = 0.85 - st.s);
  addLab(2, '코일', 0.4, 'tipCoil', 1.38, 0.84, 0.15, undefined, (w) => w.position.x = 1.38 - st.s);
  addLab(2, '자석(안쪽 N)', 0.42, 'tipMagN', 1.04, 2.1, 0.1);
  addLab(2, '앞쪽 판 용수철', 0.38, 'tipLeafF', 0.6, 1.84, 0.1);
  addLab(2, '뒤쪽 판 용수철', 0.38, 'tipLeafR', 1.68, 1.84, 0.1);
  addLab(2, '이미지 센서', 0.4, 'tipSensor2', 1.83, 0.5, 0.12);
  addLab(2, '코일이 받는 힘', 0.36, null, 0.62, 1.5, 0.1, forceOn, (w) => w.position.set(st.xL + 0.1 - K.ARROW_K * st.u - 0.31, 1.707, 0.1));
  addLab(2, '판 용수철의 힘', 0.36, null, 1.62, 1.5, 0.1, forceOn, (w) => w.position.set(K.LEAF.xRear - st.s + K.ARROW_K * st.u + 0.31, 1.707, 0.1));

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  // ───────────── 조작 상태 ─────────────
  // 「거리」: 물체까지의 거리(0 꽃 ~ 100% 아주 먼 산). 물체가 움직이면 빛이 모이는 자리가 바뀌어 사진이 흐려지고, 제어가 잠시 뒤 코일의 전류를 바꾼다.
  // 렌즈는 코일의 힘과 판 용수철의 힘이 같은 자리(s = sN·u, 렌즈의 무게는 아주 작다고 봄)에 있으니, 전류가 시간에 따라 이어져 바뀌면 렌즈도 이어서 움직인다.
  // 조작을 끝내면 물체를 꽃(거리 가까움) 또는 먼 산으로 돌려 놓고 전류까지 맞춘 뒤, 자동 움직임의 같은 모습(c = 0 또는 6.8)으로 잇는다.
  const man = K.newMan();
  let manual = false;
  let lastSpeed = 1;
  const SUB = 1 / 60;
  const handover = (): void => {
    simOn = false;
    manual = false;
    tm = man.v >= 50 ? 6.8 : 0; // c 6.8: 먼 산이 또렷하고 꽃은 치워짐 / c 0: 꽃이 또렷함
  };
  const advance = (span: number): void => {
    if (!(span > 0)) return;
    const n = Math.min(900, Math.max(1, Math.ceil(span / SUB)));
    const h = span / n;
    for (let i = 0; i < n; i++) {
      K.stepMan(man, h);
      if (!manual && K.manSettled(man)) {
        handover();
        return;
      }
    }
  };
  const M4 = new THREE.Matrix4();
  const Q0 = new THREE.Quaternion();
  const V = new THREE.Vector3();
  const SC = new THREE.Vector3();
  const Q = new THREE.Quaternion();
  const EZ = new THREE.Vector3(0, 0, 1);

  const setPic = (p: { im: THREE.InstancedMesh; mat: THREE.MeshBasicMaterial; dots: K.PicDot[] }, k: number, rb: number): void => {
    const R = K.blurR(rb);
    p.mat.opacity = K.blurOpacity(k, rb);
    p.im.visible = p.mat.opacity > 0.004;
    if (!p.im.visible) return;
    for (let i = 0; i < p.dots.length; i++) {
      const d = p.dots[i]!;
      V.set(K.PIC.cx + d.x, K.PIC.cy + d.y, K.PIC.z);
      SC.set(R, R, 1);
      M4.compose(V, Q0, SC);
      p.im.setMatrixAt(i, M4);
    }
    p.im.instanceMatrix.needsUpdate = true;
  };

  const apply = (): void => {
    if (simOn) K.manFill(man, st);
    else K.state(tm, st);
    const { u, s, xL, kN, kF } = st;
    const set = stage === 0 ? whole : half;
    whole.mover.position.x = xL;
    half.mover.position.x = xL;
    matCoil.emissiveIntensity = 0.8 * u;
    // 판 용수철: 보이는 묶음만 다시 계산한다
    for (const leaf of set.leaves) leafSet(leaf, s);
    for (const ig of set.inner) ig.position.x = -s;

    wholeG.visible = stage === 0;
    halfG.visible = stage >= 1;
    screenG.visible = stage <= 1;
    flower.visible = stage <= 1 && (simOn ? st.ox >= K.FLOWER_MIN_OX : st.q < 0.999); // 다 치운 꽃은 숨긴다(먼 산의 빛이 꽃에서 나온 것처럼 보이지 않게)
    rayG.visible = stage <= 1;
    picG.visible = stage <= 1;
    flower.position.z = st.fz;
    flower.position.x = simOn ? Math.min(0, Math.max(K.FLOWER_MIN_OX - K.X_FLOWER, st.ox - K.X_FLOWER)) : 0; // 조작: 물체가 멀어지면 꽃도 같이 뒤로(−x)

    // 빛
    if (stage <= 1) {
      matLN.opacity = kN;
      matLF.opacity = kF;
      matBlurN.opacity = 0.4 * kN;
      matBlurF.opacity = 0.4 * kF;
      matDot.opacity = 0.6 * kN;
      const onN = kN > 0.004;
      const onF = kF > 0.004;
      const clip = stage === 0 ? 0.22 : Infinity;
      /** 선분 (x0,y0)→(x1,y1) 을 x ≤ clip 에서 자른 끝의 y (끝의 x 는 min(x1, clip)) */
      const clipY = (x0: number, y0: number, x1: number, y1: number): number => (x1 <= clip ? y1 : y0 + ((y1 - y0) * (clip - x0)) / (x1 - x0));
      const xe = K.X_SENSOR;
      for (let i = 0; i < K.LIGHT_H.length; i++) {
        const h = K.LIGHT_H[i]!;
        const y = A + h;
        const na = nearA[i]!;
        const nb = nearB[i]!;
        const fa = farA[i]!;
        const fb = farB[i]!;
        na.visible = onN;
        nb.visible = onN && stage === 1;
        fa.visible = onF;
        fb.visible = onF && stage === 1;
        // 물체의 한 점 (ox, A) 에서 렌즈 위 높이 h 로 가는 빛: 화면 왼쪽 끝(−2.1)보다 먼 물체는 −2.1 에서 시작한다(자동 움직임의 꽃은 ox −2.0 이라 같다)
        const ox = st.ox;
        const xs0 = Math.max(ox, K.X_FAR);
        const ys0 = A + (h * (xs0 - ox)) / (xL - ox);
        if (onN) {
          putSeg(na, xs0, ys0, Math.min(xL, clip), clipY(xs0, ys0, xL, y), 0.014);
          if (stage === 1) putSeg(nb, xL, y, xe, K.rayY(h, xL, st.bN, xe), 0.014);
        }
        if (onF) {
          if (simOn) {
            // 조작 중 먼 쪽(파랑) 빛도 같은 물체의 빛이다(거리 90~100% 에서 주황과 겹쳐 바뀐다)
            putSeg(fa, xs0, ys0, Math.min(xL, clip), clipY(xs0, ys0, xL, y), 0.014);
            if (stage === 1) putSeg(fb, xL, y, xe, K.rayY(h, xL, st.bN, xe), 0.014);
          } else {
            putSeg(fa, K.X_FAR, y, Math.min(xL, clip), y, 0.014);
            if (stage === 1) putSeg(fb, xL, y, xe, K.rayY(h, xL, K.F, xe), 0.014);
          }
        }
      }
      // 빛이 모이는 점: 센서 앞이면 공, 센서 뒤면 점선과 속이 빈 고리
      const showN = stage === 1 && onN;
      const ballOn = showN && st.xIN <= 1.903;
      const behind = showN && st.xIN > 1.903;
      ballN.visible = ballOn;
      if (ballOn) ballN.position.set(st.xIN, A, 0.02);
      ballF.visible = stage === 1 && onF;
      if (ballF.visible) ballF.position.set(st.xIF, A, 0.02);
      ringN.visible = behind;
      dotted.visible = behind;
      if (behind) {
        ringN.position.set(st.xIN, A, 0.02);
        for (let i = 0; i < K.LIGHT_H.length; i++) {
          const h = K.LIGHT_H[i]!;
          const y0 = K.rayY(h, xL, st.bN, xe);
          const dx = st.xIN - xe;
          const dy = A - y0;
          const L = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          Q.setFromAxisAngle(EZ, ang);
          for (let j = 0; j < DOT_PIECES; j++) {
            const a0 = j * 0.032;
            const len = Math.max(0, Math.min(0.018, L - a0));
            const mid = a0 + len / 2;
            V.set(xe + (dx / L) * mid, y0 + (dy / L) * mid, 0.02);
            SC.set(Math.max(len, 1e-5), len > 0 ? 1 : 0, len > 0 ? 1 : 0);
            M4.compose(V, Q, SC);
            dotted.setMatrixAt(i * DOT_PIECES + j, M4);
          }
        }
        dotted.instanceMatrix.needsUpdate = true;
      }
      // 센서의 번진 원
      blurN.visible = stage === 1 && onN;
      blurF.visible = stage === 1 && onF;
      blurN.scale.set(1, Math.max(0.02, st.rbN), Math.max(0.02, st.rbN));
      blurF.scale.set(1, Math.max(0.02, st.rbF), Math.max(0.02, st.rbF));
      // 화면 속 사진
      setPic(picF, kN, st.rbN);
      setPic(picM, kF, st.rbF);
    }

    // 꽃을 옮기는 손(보라): 1.5~3.0 은 −z 로, 8.0~9.5 는 +z 로 민다. 촉의 끝이 화분의 면(z ± 0.14)에 닿는다
    let push = 0;
    if (stage <= 1 && !simOn) {
      if (st.c > 1.5 && st.c < 3.0) push = -1;
      else if (st.c > 8.0 && st.c < 9.5) push = 1;
    }
    pushArrow.grp.visible = push !== 0;
    if (push !== 0) putArrowZ(pushArrow, -2.0, 0.45, st.fz - push * 0.49, push, 0.35);

    // 전류 방향 표시와 두 힘(2단계)
    for (const m of half.marks) m.visible = stage === 2 && u > 0.03;
    const fOn = stage === 2 && u >= K.ARROW_MIN;
    coilArrow.grp.visible = fOn;
    leafArrow.grp.visible = fOn;
    if (fOn) {
      const L = K.ARROW_K * u;
      putArrowX(coilArrow, xL + 0.1, 1.707, 0.06, -1, L); // 코일이 받는 힘: −x(센서에서 멀어지는 쪽)
      putArrowX(leafArrow, K.LEAF.xRear - s, 1.707, 0.06, 1, L); // 판 용수철의 힘: +x, 늘 같은 길이
    }

    for (const l of labs) {
      l.place?.();
      l.w.visible = l.stage === stage && (l.vis ? l.vis() : true);
    }
  };

  const setStage = (n: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(n)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const changing = !(st.kN > 0.5 || st.kF > 0.5);
    const rb = st.kN > 0.5 ? st.rbN : st.rbF;
    if (simOn) {
      const dd = K.distOf(man.v);
      out.push({ label: '찍는 물체', value: st.kF > 0.5 ? '아주 먼 산' : st.ox >= K.FLOWER_MIN_OX ? '가까운 꽃' : '꽃보다 멀리 있는 물체' });
      out.push({ label: '물체까지 거리', value: man.v >= 99.5 ? '아주 멀리(끝없이 멀리)' : `가장 가까운 꽃의 ${(dd / K.D_MIN).toFixed(1)}배` });
      out.push({ label: '사진', value: rb < 0.003 ? '또렷함' : '흐림' });
    } else {
      out.push({ label: '찍는 물체', value: st.kN > 0.5 ? '가까운 꽃' : st.kF > 0.5 ? '아주 먼 산' : '물체를 바꾸는 중' });
      out.push({ label: '사진', value: changing ? '기다림' : rb < 0.003 ? '또렷함' : '흐림' });
    }
    out.push({ label: '코일의 전류', value: `${Math.round(100 * st.u)}%` });
    out.push({ label: '렌즈가 앞으로 나온 거리', value: `${Math.round(100 * st.u)}%` });
    if (manual) {
      out.push({
        label: '조작',
        value:
          '물체까지 거리를 바꾸면 빛이 모이는 자리가 달라져 사진이 먼저 흐려져요. 그러면 제어가 코일의 전류를 바꾸고, 코일의 힘과 판 용수철의 힘이 같아지는 자리에서 렌즈가 멈춰요. 이 모형에서는 물체가 가까울수록 전류를 크게 해요. 꽃은 바닥 밖으로 멀어지면 숨기고 빛만 그렸어요.'
      });
    } else if (simOn) {
      out.push({ label: '조작', value: '조작을 끝냈어요. 렌즈가 자리를 찾으면 자동 움직임으로 돌아가요.' });
    }
    if (stage === 2) out.push({ label: '두 힘', value: st.u < 0.01 ? '둘 다 0' : '크기가 같고 방향은 반대' });
    out.push({
      label: '원리',
      value:
        stage <= 1
          ? '가까운 물체의 빛은 더 멀리 가야 모여요. 그래서 렌즈를 센서에서 멀리 옮겨 빛이 센서 위에 모이게 해요.'
          : '전류를 바꾸면 코일의 힘과 판 용수철의 힘이 맞는 자리도 바뀌어요. 렌즈의 무게는 아주 작다고 보았어요.'
    });
    out.push({ label: '메모', value: '카메라를 약 20배로 그리고, 렌즈의 움직임은 더 크고 느리게 그렸어요. 실제 꽃은 이 비율보다 훨씬 멀리 있어요. 다 치운 꽃은 먼 산에서 온 빛과 헷갈리지 않게 숨겼어요.' });
    out.push({ label: '메모', value: '여러 장의 렌즈를 한 장으로 줄였어요. 물체의 한 점에서 온 빛만 그리고, 사진은 바로 세워 보여 줘요.' });
    out.push({ label: '메모', value: '전류가 없을 때 렌즈가 가운데에 있는 제품도 있어요. 초점을 찾으며 앞뒤로 움직이는 과정은 뺐어요.' });
    return out;
  };

  const views = [
    { pos: [-1.85, 2.75, 5.5] as [number, number, number], target: [0, 1.55, -0.1] as [number, number, number] },
    { pos: [0, 2.0, 5.35] as [number, number, number], target: [0, 1.6, 0] as [number, number, number] },
    { pos: [0.95, 1.4, 3.15] as [number, number, number], target: [1.03, 1.18, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '가까운 꽃과 먼 산을 번갈아 찍어요. 화면 속 사진이 흐려졌다 또렷해지는 것을 보세요.', view: views[0]! },
      { id: 'focus', label: '빛 모으기', hint: '빛이 모이는 점과 센서를 비교하세요. 가까운 꽃을 찍을 때 렌즈가 센서에서 멀어져요.', view: views[1]! },
      { id: 'force', label: '힘의 균형', hint: '멈춘 자리에서는 코일의 힘과 판 용수철의 힘이 같아요. 두 화살표의 길이를 비교하세요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'dist', label: '거리', min: 0, max: 100, step: 1, value: 0, unit: '%' }],
    presets: [
      { label: '가까이', values: { dist: 0 } },
      { label: '가운데', values: { dist: 50 } },
      { label: '멀리', values: { dist: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'dist') return;
      if (!simOn) {
        K.state(tm, st);
        K.startMan(man, st);
        simOn = true;
      }
      manual = true;
      man.vT = Math.max(0, Math.min(100, v));
      // 멈춰 있을 때는 값이 바로 듣게, 물체와 전류가 목표에 닿을 때까지 같은 식으로 이어서 푼다
      if (lastSpeed <= 0) advance(8);
      apply();
    },
    resetControls(): void {
      if (!simOn) return;
      manual = false;
      man.vT = man.v >= 50 ? 100 : 0;
      if (lastSpeed <= 0) advance(8);
      else if (K.manSettled(man)) handover();
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      const span = dt * speed;
      if (simOn) advance(span);
      else tm += span;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
