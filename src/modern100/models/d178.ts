// 178 공기 방석 배(호버크라프트) — 갑판 앞쪽의 띄우는 송풍기가 공기를 갑판 구멍으로 밀어 내려 고무 치마 속에 채워
// 배를 띄우고, 뒤쪽의 큰 미는 프로펠러(덕트 프로펠러 + 방향타)이 배를 앞으로 민다.
// 설계표 docs/modern100-sheets/178.md · 식 kit/k178.ts. 1 = 1 m. +x = 뱃머리, z = 옆. 소리 없음.
// 「송풍기」·「치마」 단계는 배의 앞쪽(+z) 절반을 잘라 속을 보인다(잘린 면 0xf2c79b).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, rubber, steel } from '../../models/materials';
import { extrude, lathe, loft, merge, mesh, roundedRect, shapeFrom, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k178';

const TAU = Math.PI * 2;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const HH = 0.2; // 선체 몸통 두께
const DK = HH + 0.02; // 갑판 윗면(선체 밑면 기준)
const LX = 0.75; // 띄우는 송풍기 축 x
const HOLE = 0.36; // 갑판 구멍 반지름
const TX = -1.12; // 미는 송풍기 x
const TY = DK + 0.6; // 미는 송풍기 축 높이(선체 밑면 기준)

function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

/** +z 쪽 반 윤곽(x, z): 고물 가운데 → 모서리 → 옆 → 둥근 이물 → 이물 끝. 길이로 고르게 N+1 점 */
function halfOutline(N: number): V2[] {
  const raw: V2[] = [[-1.5, 0]];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI - (i / 12) * (Math.PI / 2);
    raw.push([-1.26 + 0.24 * Math.cos(a), 0.51 + 0.24 * Math.sin(a)]);
  }
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI / 2 - (i / 40) * (Math.PI / 2);
    raw.push([0.7 + 0.9 * Math.cos(a), 0.75 * Math.sin(a)]);
  }
  const acc = [0];
  for (let i = 1; i < raw.length; i++) acc.push(acc[i - 1]! + Math.hypot(raw[i]![0] - raw[i - 1]![0], raw[i]![1] - raw[i - 1]![1]));
  const total = acc[acc.length - 1]!;
  const out: V2[] = [];
  let k = 1;
  for (let i = 0; i <= N; i++) {
    const s = (i / N) * total;
    while (k < raw.length - 1 && acc[k]! < s) k++;
    const f = (s - acc[k - 1]!) / Math.max(1e-9, acc[k]! - acc[k - 1]!);
    out.push([raw[k - 1]![0] + (raw[k]![0] - raw[k - 1]![0]) * f, raw[k - 1]![1] + (raw[k]![1] - raw[k - 1]![1]) * f]);
  }
  return out;
}

/** 반쪽 판(윤곽 − 송풍기 구멍 반원). side = +1(앞, z>0) / −1(뒤). inset 만큼 안쪽, y0~y1 */
function halfSlab(out: V2[], side: number, inset: number, y0: number, y1: number, hole: number): THREE.BufferGeometry {
  const pts: V2[] = out.map(([x, z], i) => {
    const [nx, nz] = normalAt(out, i);
    return [x - nx * inset, i === 0 || i === out.length - 1 ? 0 : z - nz * inset];
  });
  pts.push([LX + hole, 0]);
  for (let i = 1; i < 32; i++) {
    const a = (i / 32) * Math.PI;
    pts.push([LX + hole * Math.cos(a), hole * Math.sin(a)]);
  }
  pts.push([LX - hole, 0]);
  // 압출 후 rotateX(−90°): 모양의 y → 세계 −z
  const geo = extrude(shapeFrom(pts.map(([x, z]) => [x, -side * z] as V2)), y1 - y0, 0, 8);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}

/** 윤곽의 바깥 법선(반 윤곽, z>0) */
function normalAt(out: V2[], i: number): V2 {
  if (i === 0) return [-1, 0];
  if (i === out.length - 1) return [1, 0];
  const a = out[i - 1]!;
  const b = out[i + 1]!;
  const tx = b[0] - a[0];
  const tz = b[1] - a[1];
  const l = Math.hypot(tx, tz) || 1;
  return [-tz / l, tx / l];
}

/** 테두리를 따라 도는 둥근 띠(선체 윗모서리의 검은 보호대) */
function railGeo(out: V2[], side: number, y: number, r: number): THREE.BufferGeometry {
  const pts = out.map(([x, z]) => v3(x, y, side * z));
  // 두 반쪽이 틈 없이 만나게 z = 0 을 아주 조금 넘긴다
  pts.unshift(v3(out[0]![0], y, -side * 0.01));
  pts.push(v3(out[out.length - 1]![0], y, -side * 0.01));
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 120, r, 10, false);
}

// ───────────── 치마 ─────────────
const SM = 14; // 단면 나눔
/** 치마 단면: s 0(선체에 붙는 위) → 1(물에 닿는 아래 끝). 바깥으로 튀어나온 거리와 높이 */
function skirtSection(s: number, h: number, u: number, puff: number): V2 {
  const top = h + 0.09;
  const bag = (0.19 + 0.08 * (1 - u)) * puff;
  const o = -0.004 + bag * Math.sin(Math.PI * Math.pow(s, 0.9)) - 0.07 * s * s;
  const y = K.W + (top - K.W) * (1 + Math.cos(Math.PI * s)) * 0.5;
  return [o, y];
}

interface Skirt {
  mesh: THREE.Mesh;
  set: (h: number, u: number) => void;
}
/**
 * 고무 치마 반쪽: 두께가 있는 닫힌 껍질(바깥·안 두 겹 + 양 끝 마개). 잘린 끝(z = 0)은 cut 재질.
 */
function makeSkirt(out: V2[], side: number, mat: THREE.Material, cut: THREE.Material, name: string): Skirt {
  const N = out.length - 1;
  const RN = (SM + 1) * 2; // 한 단면 고리의 점 수(바깥 0→SM, 안 SM→0)
  const TH = 0.018; // 고무 두께
  const pos = new Float32Array(((N + 1) * RN + RN * 2) * 3);
  const idx: number[] = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < RN; j++) {
      const a = i * RN + j;
      const b = a + RN;
      const a1 = i * RN + ((j + 1) % RN);
      const b1 = a1 + RN;
      // 바깥이 앞면이 되게(거울 반쪽은 감는 방향이 반대)
      if (side > 0) idx.push(a, a1, b, b, a1, b1);
      else idx.push(a, b, a1, b, b1, a1);
    }
  }
  const wallCount = idx.length;
  for (let e = 0; e < 2; e++) {
    const base = (N + 1) * RN + e * RN;
    for (let j = 0; j < SM; j++) {
      const o0 = base + j;
      const o1 = base + j + 1;
      const i0 = base + RN - 1 - j;
      const i1 = base + RN - 2 - j;
      idx.push(o0, o1, i0, o1, i1, i0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.addGroup(0, wallCount, 0);
  geo.addGroup(wallCount, idx.length - wallCount, 1);
  const m = named(new THREE.Mesh(geo, [mat, cut]), name);
  m.castShadow = true;
  m.receiveShadow = false; // 얇은 껍질의 자기 그림자 줄무늬(이음매 검은 줄) 방지
  m.frustumCulled = false;
  let lastH = NaN;
  let lastU = NaN;
  const set = (h: number, u: number): void => {
    if (!m.visible || (h === lastH && u === lastU)) return; // 모양이 그대로면 다시 셈하지 않는다
    lastH = h;
    lastU = u;
    for (let i = 0; i <= N; i++) {
      const [x, z] = out[i]!;
      const [nx, nz] = normalAt(out, i);
      // 손가락 주머니: 아래쪽이 올록볼록하다
      const f = Math.pow(Math.abs(Math.sin((Math.PI * 17 * i) / N + Math.PI / 2)), 0.5);
      const sec: V2[] = [];
      for (let j = 0; j <= SM; j++) {
        const s = j / SM;
        const puff = s < 0.35 ? 1 : 1 - (1 - f) * 0.34 * Math.min(1, (s - 0.35) / 0.25);
        sec.push(skirtSection(s, h, u, puff));
      }
      for (let j = 0; j < RN; j++) {
        const jj = j <= SM ? j : RN - 1 - j;
        let [o, y] = sec[jj]!;
        if (j > SM) {
          // 안쪽 면: 단면 곡선에 수직으로 두께만큼 들어간 곳
          const a = sec[Math.max(0, jj - 1)]!;
          const b = sec[Math.min(SM, jj + 1)]!;
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          o += ((b[1] - a[1]) / l) * TH;
          y = Math.max(K.W, y - ((b[0] - a[0]) / l) * TH);
        }
        const zz = side * (i === 0 || i === N ? 0 : z + nz * o);
        pos.set([x + nx * o, y, zz], (i * RN + j) * 3);
        if (i === 0 || i === N) pos.set([x + nx * o, y, zz], ((N + 1) * RN + (i === 0 ? 0 : RN) + j) * 3);
      }
    }
    geo.attributes.position!.needsUpdate = true;
    geo.computeVertexNormals();
    // 두 반쪽이 만나는 z = 0 에서는 법선의 z 를 없애 이음매 줄이 보이지 않게
    const nor = geo.attributes.normal as THREE.BufferAttribute;
    const nv = new THREE.Vector3();
    for (const i of [0, N]) {
      for (let j = 0; j < RN; j++) {
        const k = i * RN + j;
        nv.fromBufferAttribute(nor, k);
        nv.z = 0;
        nv.normalize();
        nor.setXYZ(k, nv.x, nv.y, nv.z);
      }
    }
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  };
  return { mesh: m, set };
}

// ───────────── 송풍기 날개·덕트 ─────────────
/** 비틀린 날개 하나: 뿌리 r0 → 끝 r1 (+z 방향), 송풍기 축은 y */
function bladeGeo(r0: number, r1: number, chord: number, tipChord: number, twist0: number, twist1: number): THREE.BufferGeometry {
  const sec: V2[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    sec.push([Math.cos(a) * 0.5 * chord, Math.sin(a) * 0.011 * (1 + 0.5 * Math.cos(a))]);
  }
  const layers = [];
  for (let k = 0; k <= 8; k++) {
    const f = k / 8;
    const round = k === 8 ? 0.7 : 1;
    layers.push({ z: r0 + (r1 - r0) * f, s: (1 + (tipChord / chord - 1) * f) * round, rot: twist0 + (twist1 - twist0) * f });
  }
  return loft(sec, [], layers);
}

/** 날개 n 장 + 가운데 꼭지(축 y) */
function rotorGeo(n: number, blade: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const b = blade();
    b.rotateY((i / n) * TAU);
    parts.push(b);
  }
  return merge(parts);
}

/** 둥근 입술을 가진 덕트 단면(축 y) */
function ductProfile(rIn: number, rOut: number, y0: number, y1: number): V2[] {
  const c = (rOut - rIn) * 0.4;
  return [
    [rIn, y0],
    [rOut, y0],
    [rOut, y1 - c],
    [rOut - c * 0.35, y1 - c * 0.35],
    [rOut - c, y1],
    [rIn + c * 0.6, y1],
    [rIn, y1 - c * 0.6],
    [rIn, y0]
  ];
}

/** 화살표(+y 방향, 길이 len) */
function arrowGeo(len: number, r: number): THREE.BufferGeometry {
  const shaft = new THREE.CylinderGeometry(r, r, len * 0.55, 10);
  shaft.translate(0, -len * 0.225, 0);
  const head = new THREE.ConeGeometry(r * 2.4, len * 0.45, 14);
  head.translate(0, len * 0.275, 0);
  return merge([shaft, head]);
}
function tubeBetween(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, r, 10, false);
}
/** 둥근 모서리 판(가로 x, 세로 y, 두께 z) */
function slabXY(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r: number, c = 0.008): THREE.BufferGeometry {
  // 겹친 점이 생기지 않게 윤곽을 직접 만든다(모따기 면이 터지지 않게)
  const rr = Math.min(r, (x1 - x0) / 2 - 0.004, (y1 - y0) / 2 - 0.004);
  const pts: V2[] = [];
  for (const [cx, cy, a0] of [[x1 - rr, y0 + rr, -0.5], [x1 - rr, y1 - rr, 0], [x0 + rr, y1 - rr, 0.5], [x0 + rr, y0 + rr, 1]] as const) {
    for (let i = 0; i <= 8; i++) {
      const a = (a0 + i / 16) * Math.PI;
      pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
    }
  }
  const g = extrude(shapeFrom(pts), z1 - z0, c, 8);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

export default function buildD178(): ModernModel {
  const g = new THREE.Group();

  // ───────────── 재질 ─────────────
  const mHull = paint(0xe0512c, { roughness: 0.34 });
  const mDeck = paint(0xd9dee3, { roughness: 0.45 });
  const mSkirt = rubber({ color: 0x2c3138, roughness: 0.7 });
  mSkirt.side = THREE.DoubleSide;
  const mBlack = rubber({ color: 0x25282e, roughness: 0.6 });
  const mSteel = steel();
  const mDuct = paint(0x39434f, { roughness: 0.38 });
  const mBlade = paint(0x2f7fd8, { roughness: 0.35 });
  const mWater = paint(0x3f86b4, { roughness: 0.55, metalness: 0 });
  mWater.clearcoat = 0.25;
  const mFoam = paint(0xcfe8f6, { roughness: 0.6 });
  const mAir = glow(0xffc21f, 0.55);
  const mCut = paint(0xf2c79b, { roughness: 0.8 });
  mCut.side = THREE.DoubleSide;

  // ───────────── 물(배가 놓이는 곳) ─────────────
  const waterG = named(new THREE.Group(), 'water');
  const wg = extrude(roundedRect(-2.1, -1.14, 2.14, 1.14, 0.35), K.W - 0.04, 0.015, 12);
  wg.rotateX(-Math.PI / 2);
  wg.translate(0, (K.W + 0.04) / 2, 0);
  const water = named(mesh(wg, mWater), 'waterSlab');
  water.userData.mmStandPart = true;
  waterG.add(water);
  setMM(waterG, { kind: 'stand' });
  g.add(waterG);
  // 물결(배가 나아가면 뒤로 흐른다)
  const foamG = named(new THREE.Group(), 'foamG');
  setMM(foamG, { kind: 'flow' });
  g.add(foamG);
  const foams: { m: THREE.Mesh; x0: number }[] = [];
  const foamGeo = new THREE.CapsuleGeometry(0.011, 0.2, 3, 8);
  foamGeo.rotateZ(Math.PI / 2);
  foamGeo.scale(1, 0.4, 1);
  const FOAM_Z = [-1.07, -1.0, -0.93, 0.93, 1.0, 1.07];
  for (let i = 0; i < 18; i++) {
    const m = mesh(foamGeo, mFoam);
    m.castShadow = false;
    m.position.set(0, K.W + 0.001, FOAM_Z[i % 6]!);
    foams.push({ m, x0: (i * 1.37) % 3.6 });
    foamG.add(m);
  }

  // ───────────── 선체(반쪽 둘) ─────────────
  const out = halfOutline(96);
  const hullG = named(new THREE.Group(), 'hullG');
  const nearG = named(new THREE.Group(), 'nearHalf'); // 속 보기에서 숨기는 앞쪽 절반
  const farG = named(new THREE.Group(), 'farHalf');
  for (const [grp, side, tagName] of [[farG, -1, 'Far'], [nearG, 1, 'Near']] as const) {
    grp.add(named(mesh(halfSlab(out, side, 0, 0, HH, HOLE), mHull), `hull${tagName}`));
    grp.add(named(mesh(halfSlab(out, side, 0.09, HH - 0.002, DK, HOLE + 0.03), mDeck), `deck${tagName}`));
    grp.add(named(mesh(railGeo(out, side, HH - 0.015, 0.028), mBlack), `rail${tagName}`));
    grp.add(named(mesh(railGeo(out, side, 0.1, 0.012), mDeck), `stripe${tagName}`));
    // 치마를 무는 고정 볼트
    const bolts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 10, 8), mSteel, 22);
    const mtx = new THREE.Matrix4();
    for (let i = 0; i < 22; i++) {
      const k = 3 + Math.round((i * 90) / 21);
      const [x, z] = out[k]!;
      const [nx, nz] = normalAt(out, k);
      mtx.setPosition(x - nx * 0.05, DK + 0.002, side * (z - nz * 0.05));
      bolts.setMatrixAt(i, mtx);
    }
    bolts.name = `bolts${tagName}`;
    grp.add(bolts);
    // 띄우는 송풍기 덕트(반쪽)
    const duct = lathe(ductProfile(HOLE, HOLE + 0.07, DK - 0.004, DK + 0.17), 32, side > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI);
    duct.translate(LX, 0, 0);
    grp.add(named(mesh(duct, mDuct), `liftDuct${tagName}`));
    hullG.add(grp);
  }
  // 덕트의 잘린 면(속 보기)
  const cutG = named(new THREE.Group(), 'cutG');
  hullG.add(cutG);
  for (const [x0, x1] of [[-1.5, LX - HOLE], [LX + HOLE, 1.6]] as const) {
    cutG.add(named(mesh(slabXY(x0, x1, 0, HH, -0.001, 0.003, 0.004, 0), mCut), `cutHull${x0 < 0 ? 'A' : 'B'}`));
  }
  for (const sx of [-1, 1]) {
    cutG.add(mesh(slabXY(LX + sx * HOLE - (sx < 0 ? 0.07 : 0), LX + sx * HOLE + (sx > 0 ? 0.07 : 0), DK, DK + 0.17, -0.001, 0.004, 0.008, 0), mCut));
  }

  // 잘린 보호대·흰 띠의 끝을 막는 원판(빈 관으로 보이지 않게)
  for (const x of [1.6, -1.5]) {
    cutG.add(mesh(new THREE.CircleGeometry(0.028, 24).translate(x, HH - 0.015, 0.004), mBlack), mesh(new THREE.CircleGeometry(0.012, 16).translate(x, 0.1, 0.004), mDeck));
  }

  // ───────────── 띄우는 송풍기(갑판 구멍 속) ─────────────
  const motorG = named(new THREE.Group(), 'liftMotor');
  const motor = lathe(
    [
      [0, 0.005],
      [0.085, 0.005],
      [0.1, 0.025],
      [0.1, 0.13],
      [0.085, 0.15],
      [0.03, 0.155],
      [0.03, 0.25],
      [0, 0.25]
    ],
    32
  );
  motor.translate(LX, 0, 0);
  motorG.add(named(mesh(motor, mSteel), 'motorL'));
  for (let i = 0; i < 3; i++) {
    const a = [0, Math.PI, Math.PI * 1.5][i]!; // 앞쪽(+z)을 비워 둔다(속 보기에서 허공에 뜬 끝이 없게)
    motorG.add(
      named(mesh(tubeBetween(v3(LX + 0.08 * Math.cos(a), 0.07, 0.08 * Math.sin(a)), v3(LX + (HOLE + 0.01) * Math.cos(a), 0.07, (HOLE + 0.01) * Math.sin(a)), 0.02), mSteel), `strut${i}`)
    );
  }
  hullG.add(motorG);
  const liftFan = named(new THREE.Group(), 'liftFan');
  liftFan.position.set(LX, DK + 0.06, 0);
  liftFan.add(named(mesh(rotorGeo(6, () => bladeGeo(0.07, 0.335, 0.15, 0.13, 0.62, 0.36)), mBlade), 'liftBlades'));
  liftFan.add(named(mesh(lathe([[0, -0.05], [0.085, -0.05], [0.09, 0.02], [0.06, 0.07], [0.025, 0.09], [0, 0.093]], 32), mDuct), 'liftHub'));
  hullG.add(liftFan);
  // 덮개 그물(겉모습에서만)
  const grille = named(new THREE.Group(), 'liftGrille');
  const gy = DK + 0.175;
  const grilleGeos: THREE.BufferGeometry[] = [];
  for (const r of [0.14, 0.27, 0.375]) {
    const t = new THREE.TorusGeometry(r, 0.008, 8, 48);
    t.rotateX(Math.PI / 2);
    t.translate(LX, gy, 0);
    grilleGeos.push(t);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    grilleGeos.push(tubeBetween(v3(LX, gy, 0), v3(LX + 0.39 * Math.cos(a), gy, 0.39 * Math.sin(a)), 0.007));
  }
  grille.add(named(mesh(merge(grilleGeos), mSteel), 'grilleWires'));
  hullG.add(grille);

  // ───────────── 조종석(바람막이·손잡이·안장) ─────────────
  const cab = named(new THREE.Group(), 'cockpit');
  // 바람막이: 휜 검푸른 판(불투명)
  const shield = lathe([[0.3, 0], [0.315, 0], [0.265, 0.24], [0.25, 0.24], [0.3, 0]], 24, Math.PI / 2 - 1.05, 2.1);
  shield.translate(-0.05, DK - 0.004, 0);
  const mShield = paint(0x24476b, { roughness: 0.08, metalness: 0.4 });
  mShield.side = THREE.DoubleSide;
  cab.add(named(mesh(shield, mShield), 'windshield'));
  cab.add(named(mesh(tubeBetween(v3(0.1, DK - 0.004, 0), v3(0.03, DK + 0.2, 0), 0.026), mDuct), 'column'));
  cab.add(named(mesh(tubeBetween(v3(0.03, DK + 0.2, -0.17), v3(0.03, DK + 0.2, 0.17), 0.016), mSteel), 'handlebar'));
  for (const sz of [-1, 1]) {
    cab.add(mesh(tubeBetween(v3(0.03, DK + 0.2, sz * 0.11), v3(0.03, DK + 0.2, sz * 0.2), 0.027), mBlack));
  }
  // 안장: 옆모습을 둥글게 밀어낸 걸터앉는 자리 + 검은 방석
  cab.add(named(mesh(slabXY(-0.66, -0.16, DK - 0.004, DK + 0.14, -0.13, 0.13, 0.05, 0.03), mHull), 'seatBase'));
  cab.add(named(mesh(slabXY(-0.68, -0.18, DK + 0.135, DK + 0.21, -0.12, 0.12, 0.035, 0.028), mBlack), 'seatPad'));
  cab.add(named(mesh(slabXY(-0.74, -0.64, DK + 0.14, DK + 0.34, -0.11, 0.11, 0.045, 0.025), mBlack), 'seatBack'));
  hullG.add(cab);

  // ───────────── 미는 송풍기(덕트 프로펠러 + 방향타) ─────────────
  const pushG = named(new THREE.Group(), 'pushG');
  const ringGeo = lathe(
    [
      [0.51, -0.17],
      [0.565, -0.17],
      [0.595, -0.12],
      [0.595, 0.11],
      [0.575, 0.17],
      [0.545, 0.18],
      [0.515, 0.16],
      [0.51, -0.17]
    ],
    56
  );
  ringGeo.rotateZ(-Math.PI / 2); // 축 y → x
  ringGeo.translate(TX, TY, 0);
  pushG.add(named(mesh(ringGeo, mDuct), 'pushDuct'));
  const lip = new THREE.TorusGeometry(0.555, 0.022, 10, 64);
  lip.rotateY(Math.PI / 2);
  lip.translate(TX + 0.17, TY, 0);
  pushG.add(named(mesh(lip, mHull), 'pushLip'));
  for (const sz of [-1, 1]) {
    const foot = slabXY(TX - 0.11, TX + 0.11, DK - 0.004, DK + 0.2, sz * 0.36 - 0.035, sz * 0.36 + 0.035, 0.03);
    pushG.add(named(mesh(foot, mDuct), `pylon${sz}`));
  }
  // 엔진: 덕트 앞쪽 가운데, 세로·가로 버팀대가 잡는다
  const engine = lathe([[0, -0.08], [0.09, -0.08], [0.12, -0.05], [0.12, 0.06], [0.09, 0.1], [0, 0.1]], 32);
  engine.rotateZ(-Math.PI / 2);
  engine.translate(TX + 0.12, TY, 0);
  pushG.add(named(mesh(engine, mSteel), 'pushEngine'));
  const finGeos = [0, 1, 2, 3, 4].map((i) => {
    const fin = new THREE.TorusGeometry(0.123, 0.008, 8, 32);
    fin.rotateY(Math.PI / 2);
    fin.translate(TX + 0.08 + i * 0.028, TY, 0);
    return fin;
  });
  pushG.add(named(mesh(merge(finGeos), mDuct), 'engineFins'));
  pushG.add(named(mesh(tubeBetween(v3(TX + 0.13, DK - 0.01, 0), v3(TX + 0.13, TY, 0), 0.03), mSteel), 'engineLeg'));
  pushG.add(named(mesh(tubeBetween(v3(TX + 0.13, TY, -0.52), v3(TX + 0.13, TY, 0.52), 0.022), mSteel), 'engineBar'));
  const pushFan = named(new THREE.Group(), 'pushFan');
  pushFan.position.set(TX - 0.04, TY, 0);
  const rot = rotorGeo(5, () => bladeGeo(0.08, 0.485, 0.14, 0.09, 0.85, 0.35));
  rot.rotateZ(-Math.PI / 2);
  pushFan.add(named(mesh(rot, mBlade), 'pushBlades'));
  const nose = lathe([[0, -0.09], [0.04, -0.085], [0.085, -0.05], [0.095, 0.05], [0, 0.055]], 32);
  nose.rotateZ(-Math.PI / 2);
  pushFan.add(named(mesh(nose, mHull), 'pushHub'));
  pushG.add(pushFan);
  // 안전 그물(조종석 쪽)
  const guardX = TX + 0.183; // 테두리(입술)에 닿는 자리
  const R = 0.548;
  const guardGeos: THREE.BufferGeometry[] = [];
  for (let i = -4; i <= 4; i++) {
    const d = i * 0.115;
    const half = Math.sqrt(R * R - d * d);
    guardGeos.push(tubeBetween(v3(guardX, TY - half, d), v3(guardX, TY + half, d), 0.006));
  }
  for (const d of [-0.34, -0.17, 0, 0.17, 0.34]) {
    const half = Math.sqrt(R * R - d * d);
    guardGeos.push(tubeBetween(v3(guardX, TY + d, -half), v3(guardX, TY + d, half), 0.006));
  }
  pushG.add(named(mesh(merge(guardGeos), mSteel), 'pushGuard'));
  // 방향타 둘: 덕트 뒤 위아래를 잇는 축에 달린 판
  for (const sz of [-1, 1]) {
    const hz = sz * 0.19;
    const half = Math.sqrt(0.55 * 0.55 - hz * hz);
    const hx = TX - 0.19;
    const post = merge([
      tubeBetween(v3(TX - 0.14, TY - half, hz), v3(hx, TY - half + 0.03, hz), 0.016),
      tubeBetween(v3(TX - 0.14, TY + half, hz), v3(hx, TY + half - 0.03, hz), 0.016),
      tubeBetween(v3(hx, TY - half + 0.03, hz), v3(hx, TY + half - 0.03, hz), 0.017)
    ]);
    pushG.add(named(mesh(post, mSteel), `rudderPost${sz}`));
    pushG.add(named(mesh(slabXY(hx - 0.27, hx - 0.004, TY - half + 0.07, TY + half - 0.07, hz - 0.012, hz + 0.012, 0.09), mHull), `rudder${sz}`));
  }
  hullG.add(pushG);

  // ───────────── 뱃머리 전조등 ─────────────
  for (const sz of [-1, 1]) {
    const lamp = new THREE.SphereGeometry(0.055, 20, 12);
    lamp.scale(1, 0.75, 1);
    lamp.translate(1.3, DK + 0.02, sz * 0.3);
    (sz > 0 ? nearG : farG).add(named(mesh(lamp, mSteel), `lamp${sz}`));
  }
  setMM(hullG, { kind: 'lever' });
  g.add(hullG);

  // ───────────── 치마(반쪽 둘 — 모양이 뜨는 정도에 따라 바뀐다) ─────────────
  const skirtN = halfOutline(136);
  const skirtFar = makeSkirt(skirtN, -1, mSkirt, mCut, 'skirtFar');
  const skirtNear = makeSkirt(skirtN, 1, mSkirt, mCut, 'skirtNear');
  const skirtG = named(new THREE.Group(), 'skirtG');
  skirtG.add(skirtFar.mesh, skirtNear.mesh);
  setMM(skirtG, { kind: 'lever' });
  g.add(skirtG);

  // ───────────── 공기 화살표 ─────────────
  const airG = named(new THREE.Group(), 'airG');
  setMM(airG, { kind: 'flow' });
  g.add(airG);
  const aGeo = arrowGeo(0.16, 0.017);
  const sGeo = arrowGeo(0.11, 0.013);
  const arrow = (geo: THREE.BufferGeometry, dir: THREE.Vector3): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mAir);
    m.quaternion.setFromUnitVectors(v3(0, 1, 0), dir.clone().normalize());
    m.visible = false;
    airG.add(m);
    return m;
  };
  // 빨려 들어가 구멍으로 내려가는 공기
  const downs = [-0.22, -0.11, 0.11, 0.22].flatMap((dx) => [0, 0.5].map((ph) => ({ m: arrow(aGeo, v3(0, -1, 0)), dx, ph })));
  // 치마 속을 퍼져 나가는 공기(이물·고물 쪽)
  const spreads = [-1, 1].flatMap((dir) => [0, 0.333, 0.667].map((ph) => ({ m: arrow(sGeo, v3(dir, 0, 0)), dir, ph })));
  // 선체 밑을 밀어 올리는 공기
  const pushups = [-1.15, -0.7, -0.25, 0.2, 1.3].map((x, i) => ({ m: arrow(sGeo, v3(0, 1, 0)), x, ph: i * 0.23 }));
  // 치마 밑에서 새어 나오는 공기
  const leaks: { m: THREE.Mesh; x: number; z: number; nx: number; nz: number; side: number; ph: number }[] = [];
  for (const side of [-1, 1]) {
    for (const k of [0, 14, 34, 54, 76, 90, 96]) {
      const [x, z] = out[k]!;
      const [nx, nz] = normalAt(out, k);
      if (side < 0 && (k === 0 || k === 96)) continue;
      leaks.push({ m: arrow(sGeo, v3(nx, 0, side * nz)), x, z, nx, nz, side, ph: (k * 0.137 + (side > 0 ? 0.4 : 0)) % 1 });
    }
  }
  // 미는 송풍기 뒤로 나가는 바람
  const washes = [-0.34, 0, 0.34].flatMap((dy, i) => [0, 0.5].map((ph) => ({ m: arrow(aGeo, v3(-1, 0, 0)), dy, dz: dy === 0 ? 0.38 : 0, ph: ph + i * 0.17 })));

  // ───────────── 지시선 끝 표식 ─────────────
  const tHull = addTip('t_hull', nearG, -0.85, 0.15, 0.775);
  const tLift = addTip('t_lift', hullG, LX + 0.3, DK + 0.17, 0.28);
  const tPush = addTip('t_push', pushG, TX + 0.0, TY + 0.6, 0);
  const tSkirt = addTip('t_skirt', g, -0.2, 0.3, 0.93);
  const tDuct = addTip('t_duct', farG, LX + 0.29, DK + 0.17, -0.31);
  const tBlade = addTip('t_blade', liftFan, -0.182, 0.015, 0.105);
  const tHole = addTip('t_hole', hullG, LX + HOLE - 0.005, 0.03, 0);
  const tWall = addTip('t_wall', g, -1.68, 0.36, 0);
  const tAir = addTip('t_air', g, -0.45, 0.3, 0);
  const tGap = addTip('t_gap', g, 1.66, K.W + 0.02, 0);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    p: [number, number, number];
  }
  const TAGS: TagDef[] = [
    // 이름표는 배를 둘러싼 상자 바깥(위·옆·앞)에 둔다
    { st: 0, text: '선체', target: tHull, k: 0.62, p: [-1.18, 0.92, 1.15] },
    { st: 0, text: '송풍기', target: tLift, k: 0.62, p: [0.4, 1.9, 0.1] },
    { st: 0, text: '미는 프로펠러', target: tPush, k: 0.62, p: [-0.35, 1.93, -0.3] },
    { st: 0, text: '치마', target: tSkirt, k: 0.62, p: [-0.55, 0.12, 1.4] },
    { st: 1, text: '덕트', target: tDuct, k: 0.25, p: [1.13, 1.235, 0.86] },
    { st: 1, text: '날개', target: tBlade, k: 0.25, p: [0.67, 1.22, 0.86] },
    { st: 1, text: '구멍', target: tHole, k: 0.25, p: [1.235, 1.075, 0.86] },
    { st: 2, text: '치마 벽', target: tWall, k: 0.47, p: [-1.22, 0.2, 1.08] },
    { st: 2, text: '갇힌 공기', target: tAir, k: 0.47, p: [-0.24, 0.18, 1.08] },
    { st: 2, text: '치마 밑', target: tGap, k: 0.47, p: [1.13, 0.18, 1.08] }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const wraps = TAGS.map((d) => {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    w.add(leaderTo(sp, d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(...d.p);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let liftV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  let liftOff = 0; // 조작 때문에 생긴 날개 각 차이
  let pushOff = 0; // 조작 중에 미는 송풍기가 서 있던 몫
  let distOff = 0; // 조작 중에 배가 서 있던 몫(물결)
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let blend: { u: number; t0: number } | null = null;
  const cur = { u: 0, lift: 0, push: 0 };

  const apply = (): void => {
    let u = K.liftU(tm);
    let lift = K.liftSpeed(tm);
    let push = K.pushSpeed(tm);
    if (manual) {
      u = liftV / 100;
      lift = u;
      push = 0;
    } else if (blend !== null) {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) blend = null;
      else {
        u = u + (blend.u - u) * (1 - k);
        lift = lift + (blend.u - lift) * (1 - k);
        push *= K.clamp((u - 0.9) * 10, 0, 1); // 덜 뜬 채로는 밀지 않는다
      }
    }
    cur.u = u;
    cur.lift = lift;
    cur.push = push;
    const h = K.hullH(u);
    hullG.position.y = h;
    const cut = stage !== 0;
    nearG.visible = !cut;
    skirtNear.mesh.visible = !cut;
    grille.visible = !cut;
    cutG.visible = cut;
    skirtFar.set(h, u);
    skirtNear.set(h, u);

    const liftAng = K.LIFT_RATE * K.liftTurn(tm) + liftOff;
    liftFan.rotation.y = liftAng;
    pushFan.rotation.x = K.PUSH_RATE * K.pushTurn(tm) + pushOff;

    // 물결: 나아간 만큼 뒤로
    const dist = K.glideDist(tm) * 1.6 + distOff;
    for (const f of foams) {
      const x = K.mod(f.x0 - dist, 3.6) - 1.8;
      f.m.position.x = x;
      const edge = K.clamp((1.8 - Math.abs(x)) / 0.3, 0.02, 1);
      f.m.scale.set(edge, 1, 1);
    }

    const phase = K.mod(liftAng * 0.09, 1);
    const gap = h - K.W; // 치마 속 높이
    for (const a of downs) {
      const q = K.mod(phase + a.ph, 1);
      const y0 = h + DK + 0.52;
      const y1 = Math.max(K.W + 0.08, h - 0.04);
      a.m.position.set(LX + a.dx, y0 + (y1 - y0) * q, cut ? 0.02 : -0.02);
      a.m.visible = lift > 0.05;
      a.m.scale.setScalar(0.5 + 0.5 * Math.min(1, lift * 1.5));
    }
    const inside = lift > 0.05 && cut;
    for (const a of spreads) {
      const q = K.mod(phase + a.ph, 1);
      const x1 = a.dir > 0 ? 1.54 : -1.42;
      a.m.position.set(LX + a.dir * 0.2 + (x1 - LX - a.dir * 0.2) * q, K.W + Math.max(0.02, gap * 0.32), 0.03);
      a.m.visible = inside;
      a.m.scale.setScalar(Math.min(1, 0.35 + gap * 4));
    }
    for (const a of pushups) {
      const q = K.mod(phase * 2 + a.ph, 1);
      const s = K.clamp((gap - 0.07) / 0.13, 0, 1);
      a.m.position.set(a.x, h - 0.075 * s - 0.01 + 0.015 * q, 0.04);
      a.m.scale.setScalar(Math.max(0.01, s));
      a.m.visible = inside && s > 0.05;
    }
    for (const a of leaks) {
      const q = K.mod(phase * 1.5 + a.ph, 1);
      const o = 0.14 + 0.24 * q;
      const zz = a.z + a.nz * o;
      a.m.position.set(a.x + a.nx * o, K.W + 0.03, a.side * zz);
      a.m.scale.setScalar(Math.max(0.01, (1 - q * 0.6) * u));
      a.m.visible = u > 0.25 && !(cut && a.side > 0 && zz > 0.01);
    }
    const washPh = K.mod(K.pushTurn(tm) * 0.11, 1);
    for (const a of washes) {
      const q = K.mod(washPh + a.ph, 1);
      a.m.position.set(TX - 0.56 - 0.6 * q, h + TY + a.dy, a.dz);
      a.m.scale.setScalar(Math.max(0.01, push * (1 - q * 0.5)));
      a.m.visible = push > 0.08;
    }
    // 「갇힌 공기」는 치마 속에 공간이 생긴 뒤에만 가리킨다
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage && (TAGS[i]!.text !== '갇힌 공기' || (u > 0.4 && lift > 0.05));
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const HINTS = [
    '송풍기가 공기를 치마 속에 넣으면 배가 떠요.',
    '덕트 날개가 공기를 갑판 구멍으로 밀어 내려요.',
    '치마 밑으로 공기가 새는 만큼 송풍기가 계속 채워 줘요.'
  ];
  const notes = (): MovementNote[] => {
    const h = K.hullH(cur.u);
    const out2: MovementNote[] = [];
    out2.push({ label: '뜬 높이', value: `${(h - K.H0).toFixed(2)}칸` });
    out2.push({ label: '송풍기', value: `${(cur.lift * 100).toFixed(0)}%` });
    out2.push({ label: '단계', value: manual ? '송풍기 조절 중' : K.phase(tm) });
    out2.push({ label: '원리', value: HINTS[stage]! });
    out2.push({ label: '메모', value: '공기를 노란 화살표 몇 개로 줄여 그렸어요.' });
    out2.push({ label: '메모', value: '고무 치마는 단순하게 그리고, 치마 밑은 물에 닿은 채로 그렸어요.' });
    if (stage !== 0) out2.push({ label: '메모', value: '속을 보이려고 배의 앞쪽 절반과 덮개 그물을 숨겼어요.' });
    return out2;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: HINTS[0]!, view: { pos: [2.25, 1.86, 3.1], target: [0.05, 0.68, 0] } },
      { id: 'fan', label: '송풍기', hint: HINTS[1]!, view: { pos: [1.03, 1.44, 1.93], target: [0.72, 0.62, 0] } },
      { id: 'skirt', label: '치마', hint: HINTS[2]!, view: { pos: [0.1, 1.2, 3.85], target: [0.02, 0.62, 0] } }
    ],
    setStage,
    controls: [{ id: 'lift', label: '송풍기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '내려', values: { lift: 0 } },
      { label: '중간', values: { lift: 50 } },
      { label: '뜸', values: { lift: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'lift') return;
      manual = true;
      blend = null;
      liftV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      blend = stopped() ? null : { u: liftV / 100, t0: tm };
      manual = false;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const before = K.liftTurn(tm);
      const pushBefore = K.pushTurn(tm);
      const distBefore = K.glideDist(tm);
      tm += dt * speed;
      // 조작 중에는 띄우는 송풍기만 조작한 빠르기로 돌고, 미는 송풍기와 배는 서 있다
      if (manual) {
        liftOff += K.LIFT_RATE * ((liftV / 100) * dt * speed - (K.liftTurn(tm) - before));
        pushOff -= K.PUSH_RATE * (K.pushTurn(tm) - pushBefore);
        distOff -= 1.6 * (K.glideDist(tm) - distBefore);
      }
      apply();
    },
    view: { pos: [2.25, 1.86, 3.1], target: [0.05, 0.68, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
