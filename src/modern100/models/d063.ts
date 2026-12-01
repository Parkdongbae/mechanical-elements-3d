// 063 줄로 굽히는 로봇 손가락 — 모터 바퀴가 줄 하나를 감으면 세 관절이 굽는다. 어느 관절이 먼저 굽는지는 관절 도르래의 반지름과 용수철의 힘으로 정해진다(이 모형만의 정함).
// 설계표 docs/modern100-sheets/063.md · 식은 kit/k063.ts. 모든 움직임은 시각 t(또는 조작 값 u) 만의 닫힌 식(T = 12초).
// 그룹의 겹침: palm(J1) → seg1(rotation.z = −θ1) → seg2(J2, −θ2) → seg3(J3, −θ3). 앞 관절의 각은 부모로 이미 따라오므로 다시 더하지 않는다.
// 크기: 특정 로봇 손이나 사람 손의 치수가 아닌 설명용 확대 모형이다. 줄과 도르래의 마찰·줄의 늘어남·마디의 무게는 뺐다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, merge, mesh, stadiumShape } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k063';

const PI = Math.PI;
const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 부품 면 위의 보이지 않는 작은 삼각형(지시선이 닿는 자리, 부품의 자식) */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

/** 윤곽을 압출해 z0 ~ z1 의 판으로 */
function slab(shape: THREE.Shape, z0: number, z1: number, segs = 32): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 중심 (cx, cy), 반지름 r 인 원판(구멍 hole 이 있으면 뚫는다) */
function diskShape(cx: number, cy: number, r: number, hole = 0): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(cx, cy, r, 0, 2 * PI, false);
  if (hole > 0) s.holes.push(circlePath(cx, cy, hole));
  return s;
}

/** 두 점 사이의 원기둥(굽지 않은 줄 조각) — 평면 z 에 놓는다 */
function rodBetween(a: readonly number[], b: readonly number[], r: number, z: number, segs = 12): THREE.BufferGeometry {
  const len = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!);
  const ang = Math.atan2(b[1]! - a[1]!, b[0]! - a[0]!);
  const geo = new THREE.CylinderGeometry(r, r, len, segs);
  geo.rotateZ(ang - PI / 2);
  geo.translate((a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2, z);
  return geo;
}

/** 길이만 바꾸는 줄: 로컬 +x 로 0 ~ 1 인 원기둥(scale.x 가 길이) */
function unitRod(r: number, segs = 12): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(r, r, 1, segs);
  geo.rotateZ(-PI / 2);
  geo.translate(0.5, 0, 0);
  return geo;
}

/**
 * 감기는 호의 줄(둘레 8칸): 미리 만든 위치·법선 버퍼를 고쳐 쓰고 양 끝을 막는다.
 * 중심 (cx, cy), 줄 중심 반지름 r, 시작각 a0 에서 da 만큼(ccw 이면 da > 0, 시계 방향이면 da < 0). z 는 줄 중심 높이.
 */
interface ArcTube {
  mesh: THREE.Mesh;
  set: (cx: number, cy: number, r: number, a0: number, da: number) => void;
}
function arcTube(name: string, segs: number, tubeR: number, z: number, ccw: boolean, mat: THREE.Material): ArcTube {
  const RING = 8;
  const nTube = (segs + 1) * RING;
  const nVert = nTube + 2 * (RING + 1);
  const pos = new Float32Array(nVert * 3);
  const nor = new Float32Array(nVert * 3);
  const idx: number[] = [];
  for (let i = 0; i < segs; i++) {
    for (let k = 0; k < RING; k++) {
      const a = i * RING + k;
      const b = (i + 1) * RING + k;
      const c = i * RING + ((k + 1) % RING);
      const d = (i + 1) * RING + ((k + 1) % RING);
      if (ccw) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  }
  for (let cap = 0; cap < 2; cap++) {
    const base = nTube + cap * (RING + 1);
    for (let k = 0; k < RING; k++) {
      const p = base + 1 + k;
      const q = base + 1 + ((k + 1) % RING);
      if ((cap === 0) === ccw) idx.push(base, p, q);
      else idx.push(base, q, p);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const m = named(mesh(geo, mat), name);
  m.frustumCulled = false;
  m.castShadow = false;
  const sgn = ccw ? 1 : -1;
  const last = [NaN, NaN, NaN, NaN, NaN];
  const set = (cx: number, cy: number, r: number, a0: number, da: number): void => {
    if (last[0] === cx && last[1] === cy && last[2] === r && last[3] === a0 && last[4] === da) return;
    last[0] = cx;
    last[1] = cy;
    last[2] = r;
    last[3] = a0;
    last[4] = da;
    for (let i = 0; i <= segs; i++) {
      const a = a0 + (da * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = cx + r * ca;
      const py = cy + r * sa;
      for (let k = 0; k < RING; k++) {
        const ph = (k / RING) * 2 * PI;
        const c = Math.cos(ph);
        const s = Math.sin(ph);
        const o = (i * RING + k) * 3;
        const nx = c * ca;
        const ny = c * sa;
        nor[o] = nx;
        nor[o + 1] = ny;
        nor[o + 2] = s;
        pos[o] = px + tubeR * nx;
        pos[o + 1] = py + tubeR * ny;
        pos[o + 2] = z + tubeR * s;
      }
    }
    // 양 끝 뚜껑: 시작은 진행 방향의 반대, 끝은 진행 방향을 향한다
    for (let cap = 0; cap < 2; cap++) {
      const i = cap === 0 ? 0 : segs;
      const a = a0 + (da * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const tx = (cap === 0 ? -1 : 1) * sgn * -sa;
      const ty = (cap === 0 ? -1 : 1) * sgn * ca;
      const base = nTube + cap * (RING + 1);
      const px = cx + r * ca;
      const py = cy + r * sa;
      const oc = base * 3;
      pos[oc] = px;
      pos[oc + 1] = py;
      pos[oc + 2] = z;
      nor[oc] = tx;
      nor[oc + 1] = ty;
      nor[oc + 2] = 0;
      for (let k = 0; k < RING; k++) {
        const o = (base + 1 + k) * 3;
        const src = (i * RING + k) * 3;
        pos[o] = pos[src]!;
        pos[o + 1] = pos[src + 1]!;
        pos[o + 2] = pos[src + 2]!;
        nor[o] = tx;
        nor[o + 1] = ty;
        nor[o + 2] = 0;
      }
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute('normal') as THREE.BufferAttribute).needsUpdate = true;
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
  };
  return { mesh: m, set };
}

/** 깊이 검사를 끄고 나중에 그리는 화살표: 로컬 +x 로 뻗는다. set(길이) — 원뿔 길이는 min(0.07, 길이·0.5) */
interface Arrow {
  grp: THREE.Group;
  set: (len: number) => void;
}
function makeArrow(color: number, name: string): Arrow {
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(0.013, 0.013, 1, 12);
  sg.rotateZ(-PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.038, 1, 18);
  hg.rotateZ(-PI / 2);
  hg.translate(0.5, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    m.frustumCulled = false;
  }
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const set = (len: number): void => {
    const hl = Math.min(0.07, len * 0.5);
    shaft.scale.x = Math.max(1e-4, len - hl);
    head.scale.x = Math.max(1e-4, hl);
    head.position.x = len - hl;
  };
  set(0.3);
  return { grp, set };
}

/** 관절 도르래: 앞면의 줄이 지나는 원판(z 0.09~0.15)과 줄이 앞뒤로 빠지지 않게 하는 얇은 뒤 테(z 0.085~0.09). 핀이 지나는 r 0.021 의 구멍 */
function pulleyGeo(rDisc: number, rRim: number, cx: number): THREE.BufferGeometry {
  return merge([slab(diskShape(cx, 0, rDisc, 0.021), 0.09, 0.15, 56), slab(diskShape(cx, 0, rRim, 0.021), 0.085, 0.09, 56)]);
}

/** 등 쪽 부채꼴: 고리 r 0.188~0.218(로컬 78~162°), 핀을 두른 고리 r 0.02~0.05, 120° 방향의 팔. z −0.02~0.06 */
function sectorGeo(): THREE.BufferGeometry {
  const ring = annularSector(0.188, 0.218, 78 * DEG, 162 * DEG);
  const hub = diskShape(0, 0, 0.05, 0.02);
  const arm = boxGeo(0.045, 0.19, -0.02, 0.02, -0.02, 0.06);
  arm.rotateZ(120 * DEG);
  return merge([slab(ring, -0.02, 0.06, 48), slab(hub, -0.02, 0.06, 32), arm]);
}

export default function buildD063(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 2.5));

  // ───────────── 재질 ─────────────
  const matPalm = paint(0xb9c6cf);
  const matPalmDark = paint(0x8292a0);
  const matCover = paint(0x5b7f95);
  const matPostGray = paint(0x6f8291);
  const matMotor = paint(0x3f4a54);
  const matBackPost = paint(0x4f6678);
  const matYellow = paint(0xf2b619);
  const matRed = paint(0xd8362f);
  const matSteel = steel();
  const matRubber = paint(0x4a5560, { roughness: 0.88, metalness: 0 });
  const matSeg = [paint(0x2f7fd8), paint(0x62af71), paint(0xf2c94c)];
  const matPulley = paint(0xd5dde2);
  const matCord = paint(0x1b2630, { roughness: 0.55 });
  const matGreen = paint(0x2fae5a);
  const matSector = paint(0x2f8a52);
  const matObject = paint(0xf2dfa0);

  // ───────────── 그룹의 겹침 ─────────────
  const palm = named(new THREE.Group(), 'palm');
  palm.position.set(K.J1X, K.J1Y, 0);
  g.add(palm);
  const seg: THREE.Group[] = [];
  for (let j = 0; j < 3; j++) {
    const s = named(new THREE.Group(), `finger${j + 1}`);
    s.position.set(j === 0 ? 0 : K.LEN[j - 1]!, 0, 0);
    (j === 0 ? palm : seg[j - 1]!).add(s);
    seg.push(s);
  }
  /** 프레임 0 = 손바닥 틀, 1~3 = 마디 */
  const frame: THREE.Group[] = [palm, seg[0]!, seg[1]!, seg[2]!];

  const inner: THREE.Object3D[] = []; // 1·2단계에서만 보이는 줄·바퀴
  const front: THREE.Object3D[] = []; // 0단계에서만 보이는 앞판과 덮개
  const objectParts: THREE.Object3D[] = []; // 0·2단계에서 보이는 물건

  // ───────────── 손바닥 틀(B층 z −0.10~−0.04) ─────────────
  {
    const s = new THREE.Shape();
    s.moveTo(-1.12, -0.28);
    s.lineTo(-0.35, -0.28);
    s.lineTo(-0.35, -0.16);
    s.lineTo(0, -0.16);
    s.absarc(0, 0, 0.16, -PI / 2, PI / 2, false);
    s.lineTo(-0.35, 0.16);
    s.lineTo(-0.35, 0.28);
    s.lineTo(-1.12, 0.28);
    s.closePath();
    s.holes.push(circlePath(0, 0, 0.021));
    s.holes.push(circlePath(K.DRUM[0], K.DRUM[1], 0.036));
    palm.add(named(mesh(slab(s, -0.1, -0.04, 48), matPalm), 'palmPlate'));
  }
  palm.add(named(mesh(boxGeo(-1.12, -0.35, -0.32, -0.28, -0.1, 0.17), matPalmDark), 'palmFloor'));
  {
    const top = named(mesh(boxGeo(-1.12, -0.35, 0.28, 0.32, -0.1, 0.17), matPalmDark), 'palmTop');
    const cover = named(mesh(boxGeo(-1.12, -0.35, -0.32, 0.32, 0.17, 0.2), matCover), 'palmCover');
    palm.add(top, cover);
    front.push(top, cover);
  }
  palm.add(named(mesh(boxGeo(-0.65, -0.62, 0.19, 0.27, -0.04, 0.08), matPostGray), 'springPost1'));
  palm.add(named(mesh(cylGeo('z', 0.36, -0.6, -0.1, K.DRUM[0], K.DRUM[1], 56), matMotor), 'motorBody'));

  // 뒤 받침(손가락의 길보다 뒤): 세계 좌표
  g.add(named(mesh(boxGeo(-1.12, -0.86, 0.18, 2.42, -0.5, -0.24), matBackPost), 'palmPost'));
  g.add(named(mesh(boxGeo(-1.12, -0.86, 2.14, 2.42, -0.24, -0.1), matBackPost), 'postBlock'));

  // ───────────── 줄 감는 모터 바퀴 ─────────────
  const drum = named(new THREE.Group(), 'drumSpin');
  drum.position.set(K.DRUM[0], K.DRUM[1], 0);
  palm.add(drum);
  {
    drum.add(named(mesh(cylGeo('z', K.RD_DISC, 0.09, 0.15, 0, 0, 56), matYellow), 'drumDisc'));
    drum.add(named(mesh(cylGeo('z', 0.035, -0.1, 0.16, 0, 0, 24), matSteel), 'drumAxle'));
    drum.add(named(mesh(boxGeo(0.025, 0.11, -0.012, 0.012, 0.15, 0.154), matRed), 'drumMark'));
    drum.add(named(mesh(cylGeo('z', 0.018, 0.11, 0.15, K.RD * Math.cos(K.DRUM_PIN_A), K.RD * Math.sin(K.DRUM_PIN_A), 20), matSteel), 'drumPin'));
    inner.push(drum);
  }

  // ───────────── 마디 ─────────────
  const LAYER: readonly (readonly [number, number])[] = [
    [-0.16, -0.1],
    [-0.1, -0.04],
    [-0.16, -0.1]
  ];
  const RUBBER_Z: readonly (readonly [number, number])[] = [
    [-0.16, 0.17],
    [-0.1, 0.2],
    [-0.16, 0.17]
  ];
  const RUBBER_X: readonly (readonly [number, number])[] = [
    [0.18, K.LEN[0]! - 0.18],
    [0.18, K.LEN[1]! - 0.18],
    [0.18, K.LEN[2]! - 0.06]
  ];
  const FRONT_Z: readonly (readonly [number, number])[] = [
    [0.17, 0.2],
    [0.2, 0.23],
    [0.17, 0.2]
  ];
  const NM = ['Root', 'Mid', 'End'];
  for (let j = 0; j < 3; j++) {
    const L = K.LEN[j]!;
    const [z0, z1] = LAYER[j]!;
    const sh = stadiumShape(0, 0, L, 0, 0.16);
    if (j < 2) sh.holes.push(circlePath(L, 0, 0.021));
    const parts = [slab(sh, z0, z1, 40)];
    if (j === 0) parts.push(boxGeo(0.17, 0.27, 0.16, 0.28, z0, z1));
    if (j === 1) parts.push(boxGeo(0.01, 0.11, 0.16, 0.28, z0, z1));
    const plate = named(mesh(merge(parts), matSeg[j]!), `${NM[j]}Plate`);
    seg[j]!.add(plate);
    seg[j]!.add(named(mesh(boxGeo(RUBBER_X[j]![0], RUBBER_X[j]![1], -K.FLESH, -0.16, RUBBER_Z[j]![0], RUBBER_Z[j]![1]), matRubber), `${NM[j]}Rubber`));
    // 관절 핀: 뒤 마디와 한 몸으로 돈다
    seg[j]!.add(named(mesh(cylGeo('z', 0.02, -0.19, 0.16, 0, 0, 24), matSteel), `jointPin${j + 1}`));
    // 0단계의 앞판(윤곽은 뒤판과 같다)
    {
      const fp = named(mesh(slab(stadiumShape(0, 0, L, 0, 0.16), FRONT_Z[j]![0], FRONT_Z[j]![1], 40), matSeg[j]!), `${NM[j]}Front`);
      seg[j]!.add(fp);
      front.push(fp);
    }
    // 용수철 받침(자기 판의 앞면에서 z 0.08 까지)
    if (j === 0) seg[j]!.add(named(mesh(boxGeo(0.22, 0.25, 0.19, 0.27, -0.1, 0.08), matPostGray), 'springPost2'));
    if (j === 1) seg[j]!.add(named(mesh(boxGeo(0.06, 0.09, 0.19, 0.27, -0.04, 0.08), matPostGray), 'springPost3'));
    // 마디 속 작은 바퀴(1·2)와 끝마디의 줄 고정핀
    if (j < 2) {
      const [cx, cy] = K.IDL[j]!;
      const w = named(mesh(cylGeo('z', K.RI_DISC, 0.09, 0.15, cx, cy, 32), matPulley), `smallWheel${j + 1}`);
      const ax = named(mesh(cylGeo('z', 0.016, z1, 0.15, cx, cy, 16), matSteel), `smallWheelAxle${j + 1}`);
      seg[j]!.add(w, ax);
      inner.push(w, ax);
    } else {
      const a = named(mesh(cylGeo('z', 0.014, z1, 0.14, K.ANCH[0], K.ANCH[1], 16), matSteel), 'cordAnchorPin');
      seg[j]!.add(a);
      inner.push(a);
    }
  }

  // 관절 도르래(앞쪽 부품에 있고 돌지 않는다)와 등 쪽 부채꼴(뒤 마디의 자식)
  for (let k = 0; k < 3; k++) {
    const pl = named(mesh(pulleyGeo(K.R_DISC[k]!, K.R_RIM[k]!, 0), matPulley), `jointPulley${k + 1}`);
    pl.position.set(K.JX[k]!, 0, 0);
    frame[k]!.add(pl);
    inner.push(pl);
    const sec = named(mesh(sectorGeo(), matSector), `openSector${k + 1}`);
    frame[k + 1]!.add(sec);
    const bead = named(mesh(new THREE.SphereGeometry(0.018, 16, 12), matSteel), `linkBead${k + 1}`);
    bead.position.set(K.SECT_R * Math.cos(84 * DEG), K.SECT_R * Math.sin(84 * DEG), K.SPR_Z);
    frame[k + 1]!.add(bead);
  }

  // ───────────── 당김 줄: 곧은 조각은 부모에 고정, 호는 미리 만든 버퍼를 고쳐 쓴다 ─────────────
  const cordNames = ['cordT0', 'cordT1a', 'cordT1b', 'cordT2a', 'cordT2b', 'cordT3'];
  K.STRAIGHT.forEach((s, i) => {
    const m = named(mesh(rodBetween(s.t.pa, s.t.pb, K.CORD_R, K.CORD_Z), matCord), cordNames[i]!);
    m.castShadow = false;
    frame[s.parent]!.add(m);
    inner.push(m);
  });
  const arcJ: ArcTube[] = [];
  for (let k = 0; k < 3; k++) {
    const a = arcTube(`cordArcJoint${k + 1}`, 24, K.CORD_R, K.CORD_Z, true, matCord);
    frame[k]!.add(a.mesh);
    inner.push(a.mesh);
    arcJ.push(a);
  }
  for (let i = 0; i < 2; i++) {
    const a = arcTube(`cordArcWheel${i + 1}`, 16, K.CORD_R, K.CORD_Z, false, matCord);
    a.set(K.IDL[i]![0], K.IDL[i]![1], K.RI, K.IDL_A0[i]!, -K.IDL_WRAP[i]!);
    seg[i]!.add(a.mesh);
    inner.push(a.mesh);
  }
  const arcDrum = arcTube('cordArcDrum', 24, K.CORD_R, K.CORD_Z, true, matCord);
  palm.add(arcDrum.mesh);
  inner.push(arcDrum.mesh);

  // ───────────── 펴는 용수철 셋과 이음줄(등 쪽) ─────────────
  interface Spr {
    sp: ReturnType<typeof coilSpring>;
    hook: THREE.Mesh;
    link: THREE.Mesh;
    arc: ArcTube;
  }
  const sprs: Spr[] = [];
  for (let k = 0; k < 3; k++) {
    const sp = coilSpring(`openSpring${k + 1}`, K.SPR_TURNS, K.SPR_R, K.SPR_WIRE, 0x2fae5a);
    sp.group.name = `openSpring${k + 1}G`;
    sp.group.position.set(K.SPR_X0[k]!, K.SPR_Y, K.SPR_Z);
    frame[k]!.add(sp.group);
    const hook = named(mesh(boxGeo(0, K.HOOK_W, 0.2, 0.26, -0.01, 0.05), matGreen), `springHook${k + 1}`);
    frame[k]!.add(hook);
    const link = named(mesh(unitRod(0.012, 12), matCord), `springLink${k + 1}`);
    link.position.set(0, K.SPR_Y, K.SPR_Z);
    link.castShadow = false;
    frame[k]!.add(link);
    const arc = arcTube(`springLinkArc${k + 1}`, 12, 0.012, K.SPR_Z, false, matCord);
    frame[k]!.add(arc.mesh);
    sprs.push({ sp, hook, link, arc });
  }

  // ───────────── 잡을 물건(0·2단계) ─────────────
  {
    const ob = named(mesh(cylGeo('z', K.OBJ_R, -0.5, 0.2, K.OBJ_C[0], K.OBJ_C[1], 72), matObject), 'roundObject');
    const op = named(mesh(boxGeo(-0.45, -0.21, 0.18, 1.5, -0.66, -0.5), matPostGray), 'objectPost');
    g.add(ob, op);
    objectParts.push(ob, op);
  }

  // ───────────── 화살표 ─────────────
  const pullArrow = makeArrow(0xe8541e, 'cordPull');
  pullArrow.grp.position.set(-0.3, -0.12, 0.18);
  pullArrow.grp.rotation.z = Math.atan2(0.28421, -0.958762);
  pullArrow.set(0.34);
  palm.add(pullArrow.grp);
  const gripArrows: Arrow[] = [];
  for (let j = 0; j < 3; j++) {
    const a = makeArrow(0xd8362f, `gripForce${j + 1}`);
    g.add(a.grp);
    gripArrows.push(a);
  }

  // ───────────── 지시선이 닿는 자리 ─────────────
  tip(seg[0]!, 'tipFront1', 0.5, -0.06, 0.201);
  tip(seg[1]!, 'tipFront2', 0.38, -0.06, 0.231);
  tip(seg[2]!, 'tipFront3', 0.42, -0.04, 0.201);
  tip(palm, 'tipPalmCover', -1.0, -0.1, 0.201);
  tip(g, 'tipObject', -0.483, 1.088, 0.201);
  tip(palm, 'tipDrum', -1.02, 0.05, 0.151);
  tip(palm, 'tipSpring1', -0.606, 0.23, 0.08);
  tip(palm, 'tipCord', -0.5609, 0.0307, 0.135);
  tip(palm, 'tipPulley1', 0, -0.06, 0.151);
  tip(seg[0]!, 'tipBack1', 0.5, -0.06, -0.098);
  tip(seg[1]!, 'tipBack2', 0.38, -0.06, -0.038);
  tip(seg[2]!, 'tipBack3', 0.42, -0.04, -0.098);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = { pull: 60 };
  const ctl = { pull: CTL0.pull };
  const th = [0, 0, 0];
  const ps = K.newPose();
  const cp = [0, 0];
  let uNow = 0;
  let wind = 0;

  const views = [
    { pos: [0.15, 2.0, 4.75] as [number, number, number], target: [-0.03, 1.45, 0] as [number, number, number] },
    { pos: [0.1, 1.95, 4.75] as [number, number, number], target: [-0.03, 1.45, 0] as [number, number, number] },
    { pos: [0.05, 1.85, 4.6] as [number, number, number], target: [-0.05, 1.56, 0] as [number, number, number] }
  ];

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
    show?: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, place: (w: THREE.Group) => void, show?: () => boolean, still = false): void => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    const sp = leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target);
    if (still) sp.userData.leaderStill = true;
    w.add(sp);
    w.scale.setScalar(k);
    tagRoot.add(w);
    labs.push({ w, stage: st, place, show });
  };
  const at =
    (x: number, y: number, z: number) =>
    (w: THREE.Group): void => {
      w.position.set(x, y, z);
    };
  /** 마디 j(1~3)의 로컬 점 (x, y) → 세계 좌표(z 0.30) */
  const off =
    (j: number, x: number, y: number) =>
    (w: THREE.Group): void => {
      w.position.set(K.toWorldX(ps, j - 1, x, y), K.toWorldY(ps, j - 1, x, y), 0.3);
    };
  // 0단계
  addLab(0, '뿌리 마디', 0.8, 'tipFront1', off(1, 0.45, 0.5));
  addLab(0, '가운데 마디', 0.8, 'tipFront2', off(2, 0.4, 0.62));
  addLab(0, '끝마디', 0.8, 'tipFront3', off(3, 0.4, 0.42));
  addLab(0, '손바닥 틀', 0.8, 'tipPalmCover', at(-1.25, 1.82, 0.3));
  addLab(0, '잡을 물건', 0.8, 'tipObject', at(-0.52, 0.5, 0.4));
  // 1단계
  addLab(1, '줄 감는 모터 바퀴', 0.72, 'tipDrum', at(-1.45, 2.78, 0.3), undefined, true);
  addLab(1, '펴는 용수철', 0.72, 'tipSpring1', at(-0.72, 2.96, 0.3));
  // 설계표는 (−1.35, 1.78). 지시선이 「줄을 당기는 힘」 이름표의 오른쪽 끝을 가로지르지 않게 오른쪽 위로 옮겼다
  addLab(1, '당김 줄', 0.72, 'tipCord', at(-1.1, 1.86, 0.3));
  addLab(1, '관절 도르래', 0.72, 'tipPulley1', at(-0.86, 1.58, 0.3));
  addLab(1, '뿌리 마디', 0.72, 'tipBack1', off(1, 0.42, 0.5));
  addLab(1, '가운데 마디', 0.72, 'tipBack2', off(2, 0.55, 0.58));
  addLab(1, '끝마디', 0.72, 'tipBack3', off(3, 0.45, 0.42));
  addLab(1, '줄을 당기는 힘', 0.5, null, at(-1.4, 2.1, 0.3), () => uNow > 0.15);
  // 2단계
  addLab(2, '줄 감는 모터 바퀴', 0.68, 'tipDrum', at(-1.35, 2.75, 0.3), undefined, true);
  addLab(2, '잡을 물건', 0.68, 'tipObject', at(-0.72, 0.62, 0.4));
  addLab(2, '뿌리 마디', 0.68, 'tipBack1', off(1, 0.45, 0.5));
  addLab(2, '가운데 마디', 0.68, 'tipBack2', off(2, 0.4, 0.6));
  addLab(2, '끝마디', 0.68, 'tipBack3', off(3, 0.42, 0.4));
  addLab(2, '마디가 누르는 힘', 0.62, null, at(-0.43, 1.368, 0.4), () => uNow > 0.53);

  // ───────────── 그리기 ─────────────
  const apply = (): void => {
    const u = manual ? ctl.pull / 100 : K.uAuto(tm);
    uNow = u;
    // 1단계는 물건이 없는 각, 0·2단계는 물건에 닿으면 멈추는 각
    if (stage === 1) K.free(u, th);
    else K.held(u, th);
    K.pose(th, ps);
    for (let j = 0; j < 3; j++) seg[j]!.rotation.z = -th[j]!;
    wind = K.windOf(th);
    const phi = K.drumSpin(wind);
    drum.rotation.z = phi;

    // 줄: 모터 바퀴의 호와 관절의 호만 고쳐 쓴다
    arcDrum.set(K.DRUM[0], K.DRUM[1], K.RD, K.DRUM_A0, K.DRUM_WRAP0 + phi);
    for (let j = 0; j < 3; j++) arcJ[j]!.set(K.JX[j]!, 0, K.RC[j]!, K.JARC_A0[j]!, K.W0[j]! - th[j]!);

    // 용수철·고리·이음줄: 양 끝이 걸린 자리에 붙어 있다
    for (let j = 0; j < 3; j++) {
      const s = sprs[j]!;
      const len = K.springLen(th[j]!);
      s.sp.set(len);
      s.hook.position.x = K.SPR_X0[j]! + len;
      s.link.position.x = K.SPR_X0[j]! + len + K.HOOK_W;
      s.link.scale.x = Math.max(1e-4, K.linkLen(j, th[j]!));
      s.arc.set(K.JX[j]!, 0, K.SECT_R, PI / 2, -(K.SECT_WRAP0 + th[j]!));
    }

    const s0 = stage === 0;
    const s1 = stage === 1;
    const s2 = stage === 2;
    for (const o of inner) o.visible = !s0;
    for (const o of front) o.visible = s0;
    for (const o of objectParts) o.visible = !s1;
    pullArrow.grp.visible = s1 && u > 0.15;
    for (let j = 0; j < 3; j++) {
      const a = gripArrows[j]!;
      const len = K.gripLen(u, j);
      a.grp.visible = s2 && len > 0.02;
      if (a.grp.visible) {
        K.contactPoint(ps, j, cp);
        a.grp.position.set(cp[0]!, cp[1]!, 0.24);
        a.grp.rotation.z = Math.atan2(K.OBJ_C[1] - cp[1]!, K.OBJ_C[0] - cp[0]!);
        a.set(len);
      }
    }

    g.updateMatrixWorld(true);
    for (const l of labs) {
      l.w.visible = l.stage === stage && (l.show === undefined || l.show());
      if (l.w.visible) l.place(l.w);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const degT = (x: number): string => `${Math.round(x / DEG) + 0}°`;
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '줄을 당기는 힘(가장 셀 때 = 100%)', value: `${Math.round(100 * uNow)}%` });
    out.push({ label: '굽은 각(뿌리 / 가운데 / 끝)', value: `${degT(th[0]!)} / ${degT(th[1]!)} / ${degT(th[2]!)}` });
    if (stage !== 0) out.push({ label: '감은 줄(물건 없이 가장 많이 감을 때 = 100%)', value: `${Math.round((100 * wind) / K.W_FREE_MAX)}%` });
    if (stage === 1) out.push({ label: '움직이기 시작한 관절', value: K.startedText(uNow) });
    else out.push({ label: '물건에 닿은 마디', value: K.touchedText(uNow) });
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '한 줄이 세 마디를 함께 움직여요. 뿌리 마디가 먼저 닿아 멈춰도 남은 마디는 물건에 닿을 때까지 굽을 수 있어요.'
          : stage === 1
            ? '각 관절을 굽히는 힘은 줄의 힘과 줄에서 관절까지의 거리로 정해져요. 용수철의 처음 힘을 이기는 관절부터 움직여요. 줄을 풀면 용수철이 다시 펴요.'
            : '물건에 닿은 관절은 막히지만 다른 관절은 움직일 수 있어요. 그래서 줄 하나로도 모양이 다른 물건을 감쌀 수 있어요. 모든 로봇 손가락의 굽는 차례가 같은 것은 아니에요.'
    });
    out.push({ label: '메모', value: '이 모형은 뿌리 관절부터 시작하게 도르래와 용수철을 정했어요. 다른 로봇 손에서는 끝 관절이 먼저 굽거나 여러 관절이 거의 함께 굽을 수도 있어요.' });
    out.push({ label: '메모', value: '손가락을 굽히는 근육은 팔뚝과 손바닥에도 있어요. 실제 손에는 힘줄과 여러 근육이 더 있어요. 이 그림은 로봇 손가락을 크게 줄여 그린 모형이에요.' });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '물건을 뒤 받침에 고정하고 손가락 하나만 보여 줘요. 이 장면만으로 물건을 들 수 있다는 뜻은 아니에요.'
          : stage === 1
            ? '앞판을 떼고 줄이 떨어지지 않게 위아래로 번갈아 지나게 했어요. 줄과 바퀴의 마찰, 도르래의 회전은 뺐어요. 세 용수철은 재료와 처음 힘이 달라요. 조작 값을 바꾸면 천천히 움직이는 중간 장면 없이, 그 힘에서 멈춘 자세를 보여 줘요.'
            : '앞판을 떼고 물건을 뒤 받침에 고정해 손가락 하나만 보여 줘요. 줄과 바퀴의 마찰, 도르래의 회전은 뺐어요. 세 용수철은 재료와 처음 힘이 달라요. 이 장면만으로 물건을 들 수 있다는 뜻은 아니에요. 조작 값을 바꾸면 천천히 움직이는 중간 장면 없이, 그 힘에서 멈춘 자세를 보여 줘요. 빨간 화살표의 길이는 실제 힘의 크기가 아니에요.'
    });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '손가락의 겉모습', hint: '뿌리 마디가 물건에 닿은 뒤에도 가운데 마디와 끝마디가 움직이는 것을 보세요.', view: views[0]! },
      { id: 'cord', label: '줄과 용수철', hint: '한 줄을 감으면 세 관절이 언제 굽기 시작하나요? 초록 용수철이 늘어나는 것도 보세요.', view: views[1]! },
      { id: 'grip', label: '물건에 맞춰 굽기', hint: '닿은 마디는 멈춰요. 남은 마디가 계속 굽어 둥근 통을 감싸는 것을 보세요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'pull', label: '당김힘 크기(가장 셀 때 = 100)', min: 0, max: 100, step: 5, value: CTL0.pull, unit: '%' }],
    presets: [
      { label: '풀기', values: { pull: 0 } },
      { label: '조금 당기기', values: { pull: 50 } },
      { label: '세게 당기기', values: { pull: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pull') return;
      if (!Number.isFinite(v)) return;
      manual = true;
      ctl.pull = Math.min(100, Math.max(0, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      ctl.pull = CTL0.pull;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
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
