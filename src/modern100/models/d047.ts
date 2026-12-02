// 047 전동차의 집전 팔 — 아래 팔·위 팔·이음 막대·머리 수평 막대가 네 마디로 이어져, 전선의 높이가 바뀌면 함께 접히고 펴진다.
// 용수철이 아래 팔의 짧은 지레를 당겨 닿는 판을 위로 밀고, 전선은 지그재그로 매달려 판의 여러 곳을 쓴다.
// 설계표 docs/modern100-sheets/047.md · 식은 kit/k047.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 12초). 조작은 1단계의 「전선의 높이」 하나.
// 좌표: x 는 달리는 방향, y 는 위, +z 는 보는 쪽. 팔 그룹의 로컬 원점은 주축 A. 0단계는 같은 팔을 0.55 배로 줄여 차 위에 얹는다.
// 크기: 팔과 전선의 높이·기울기·지그재그 폭을 모두 크게 그린 설명 모형이다(실제 배율은 정하지 않는다).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k047';

const DEG = K.DEG;
const PI = Math.PI;
const CUT = 0xf2c79b;
const RED = 0xe03a2e;
const ORANGE = 0xf08c1e;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 윤곽을 압출해 z0 ~ z1 의 판으로 */
function slab(shape: THREE.Shape, z0: number, z1: number, segs = 32): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/**
 * 두 끝이 둥근 막대: 왼쪽 눈(반지름 ra, 중심 (0,0))에서 오른쪽 눈(반지름 rb, 중심 (len,0))까지 반폭 w 인 몸통.
 * 눈이 몸통보다 크면 둘을 한 윤곽으로 잇는다. ha·hb 는 두 눈의 구멍 반지름(0 이면 구멍 없음).
 */
function rodShape(len: number, w: number, ra: number, rb: number, ha = 0, hb = 0): THREE.Shape {
  const da = Math.asin(w / ra);
  const db = Math.asin(w / rb);
  const xa = Math.sqrt(Math.max(0, ra * ra - w * w));
  const xb = Math.sqrt(Math.max(0, rb * rb - w * w));
  const s = new THREE.Shape();
  s.moveTo(xa, -w);
  s.lineTo(len - xb, -w);
  s.absarc(len, 0, rb, -PI + db, PI - db, false);
  s.lineTo(xa, w);
  s.absarc(0, 0, ra, da, 2 * PI - da, false);
  s.closePath();
  if (ha > 0) s.holes.push(circlePath(0, 0, ha));
  if (hb > 0) s.holes.push(circlePath(len, 0, hb));
  return s;
}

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

/** 깊이 검사를 끄고 나중에 그리는 화살표(막대 r 0.015, 원뿔 r 0.045·길이 0.085). 로컬 +x 로 뻗는다 */
const HEAD = 0.085;
interface Arrow {
  grp: THREE.Group;
  set: (len: number) => void;
}
function makeArrow(color: number, name: string, len: number): Arrow {
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(0.015, 0.015, 1, 12);
  sg.rotateZ(-PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.045, HEAD, 16);
  hg.rotateZ(-PI / 2);
  hg.translate(HEAD / 2, 0, 0);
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
  const set = (l: number): void => {
    shaft.scale.x = l - HEAD;
    head.position.x = l - HEAD;
  };
  set(len);
  return { grp, set };
}

/** 전선 관(둘레 8칸): 미리 만든 위치·법선 버퍼를 매 프레임 고쳐 쓴다 */
interface Wire {
  m: THREE.Mesh;
  update: (vt: number, fixedH: number | null) => void;
  fAt: (x: number) => number;
  zAt: (x: number) => number;
  x0: number;
  x1: number;
}
function makeWire(n: number, x0: number, x1: number, mat: THREE.Material, name: string): Wire {
  const R = 8;
  const pos = new Float32Array(n * R * 3);
  const nor = new Float32Array(n * R * 3);
  const idx: number[] = [];
  for (let j = 0; j < n - 1; j++) {
    for (let k = 0; k < R; k++) {
      const a = j * R + k;
      const b = j * R + ((k + 1) % R);
      const c = (j + 1) * R + ((k + 1) % R);
      const d = (j + 1) * R + k;
      idx.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const m = named(mesh(geo, mat), name);
  m.frustumCulled = false;
  const cen = new Float64Array(n * 3);
  const update = (vt: number, fixedH: number | null): void => {
    for (let j = 0; j < n; j++) {
      const x = x0 + ((x1 - x0) * j) / (n - 1);
      cen[j * 3] = x;
      cen[j * 3 + 1] = K.wireF(x + vt, fixedH);
      cen[j * 3 + 2] = K.zig(x + vt);
    }
    for (let j = 0; j < n; j++) {
      const a = Math.max(0, j - 1);
      const b = Math.min(n - 1, j + 1);
      let qx = cen[b * 3]! - cen[a * 3]!;
      let qy = cen[b * 3 + 1]! - cen[a * 3 + 1]!;
      let qz = cen[b * 3 + 2]! - cen[a * 3 + 2]!;
      const ql = Math.hypot(qx, qy, qz);
      qx /= ql;
      qy /= ql;
      qz /= ql;
      // n1 = q × (0,0,1), n2 = q × n1
      let n1x = qy;
      let n1y = -qx;
      const n1l = Math.hypot(n1x, n1y);
      n1x /= n1l;
      n1y /= n1l;
      const n2x = qy * 0 - qz * n1y;
      const n2y = qz * n1x - qx * 0;
      const n2z = qx * n1y - qy * n1x;
      for (let k = 0; k < R; k++) {
        const ph = (k / R) * 2 * PI;
        const c = Math.cos(ph);
        const s = Math.sin(ph);
        const o = (j * R + k) * 3;
        const nx = c * n1x + s * n2x;
        const ny = c * n1y + s * n2y;
        const nz = s * n2z;
        nor[o] = nx;
        nor[o + 1] = ny;
        nor[o + 2] = nz;
        pos[o] = cen[j * 3]! + K.WIRE_R * nx;
        pos[o + 1] = cen[j * 3 + 1]! + K.WIRE_R * ny;
        pos[o + 2] = cen[j * 3 + 2]! + K.WIRE_R * nz;
      }
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute('normal') as THREE.BufferAttribute).needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  };
  const interp = (x: number, off: number): number => {
    const u = Math.min(n - 1, Math.max(0, ((x - x0) / (x1 - x0)) * (n - 1)));
    const j = Math.min(n - 2, Math.floor(u));
    const f = u - j;
    return cen[j * 3 + off]! * (1 - f) + cen[(j + 1) * 3 + off]! * f;
  };
  return { m, update, fAt: (x) => interp(x, 1), zAt: (x) => interp(x, 2), x0, x1 };
}

export default function buildD047(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 재질 ─────────────
  const matNavy = paint(0x27446b);
  const matBlue = paint(0x2f7fd8);
  const matOrange = paint(ORANGE);
  const matTeal = paint(0x12958f);
  const matPink = paint(0xd46a9f);
  const matPlate = paint(0x34414c);
  const matSupport = paint(0x9aa8b3);
  const matHorn = paint(0x7890a2);
  const matBrown = paint(0xb66a45);
  const matCopper = paint(0xc87545, { metalness: 0.5, roughness: 0.38 });
  const matSteel = steel();
  const matCar = paint(0x8fb8d4);
  const matBack = paint(0x40566a);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matRail = paint(0x9aa8b3);
  const matSleeper = paint(0x6e6155);
  const matWhite = paint(0xf4f6f8);
  const matSpringGreen = 0x2fae5a;
  const matBand = glow(0xf2b15b, 0.9);
  matBand.polygonOffset = true;
  matBand.polygonOffsetFactor = -3;
  matBand.polygonOffsetUnits = -3;
  const noShadow = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  };

  // ───────────── 팔 그룹(0단계 0.55 배, 1·2단계 1 배) ─────────────
  const armRoot = named(new THREE.Group(), 'armRoot');
  g.add(armRoot);

  // 밑틀: 바깥 x −1.25~0.35, z −0.30~0.25, 폭 0.12 의 네모 테 + 가운데를 가로지르는 막대
  armRoot.add(
    named(
      mesh(
        merge([
          boxGeo(-1.25, 0.35, -0.42, -0.36, -0.3, -0.18),
          boxGeo(-1.25, 0.35, -0.42, -0.36, 0.13, 0.25),
          boxGeo(-1.25, -1.13, -0.42, -0.36, -0.18, 0.13),
          boxGeo(0.23, 0.35, -0.42, -0.36, -0.18, 0.13),
          boxGeo(-0.06, 0.06, -0.42, -0.36, -0.18, 0.13)
        ]),
        matNavy
      ),
      'baseFrame'
    )
  );
  // 주축 받침 둘(축 구멍은 축보다 0.003 크다)
  {
    const sh = (): THREE.Shape => {
      const s = shapeFrom([
        [-0.05, -0.36],
        [0.05, -0.36],
        [0.05, 0.055],
        [-0.05, 0.055]
      ]);
      s.holes.push(circlePath(0, 0, 0.038));
      return s;
    };
    armRoot.add(named(mesh(merge([slab(sh(), -0.25, -0.2, 24), slab(sh(), 0.2, 0.25, 24)]), matNavy), 'mainBearings'));
  }
  // 이음 막대가 붙는 밑기둥과 C 핀
  armRoot.add(named(mesh(boxGeo(-0.32, -0.24, -0.36, -0.12, -0.29, -0.23), matNavy), 'couplerBase'));
  {
    const m = named(mesh(cylGeo('z', 0.022, -0.288, -0.15, K.C_PT[0], K.C_PT[1], 24), matSteel), 'pinC');
    armRoot.add(m);
  }
  // 용수철을 거는 받침: 두 판 사이(z 0.163~0.197)에 용수철 끝 고리가 들어간다
  armRoot.add(
    named(
      mesh(
        merge([
          boxGeo(-1.17, -1.11, -0.36, -0.24, 0.145, 0.215),
          boxGeo(-1.17, -1.11, -0.24, -0.16, 0.145, 0.163),
          boxGeo(-1.17, -1.11, -0.24, -0.16, 0.197, 0.215)
        ]),
        matNavy
      ),
      'springPost'
    )
  );
  armRoot.add(named(mesh(cylGeo('z', 0.02, 0.147, 0.22, K.S_PT[0], K.S_PT[1], 24), matSteel), 'pinS'));
  // 절연 받침 넷(중간에 테 둘씩): 지붕과 밑틀을 떨어뜨린다
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const [x, z] of [
      [-1.1, -0.2],
      [-1.1, 0.2],
      [0.2, -0.2],
      [0.2, 0.2]
    ] as const) {
      parts.push(cylGeo('y', 0.05, -0.6, -0.42, x, z, 24));
      for (const y of [-0.54, -0.48]) parts.push(cylGeo('y', 0.065, y - 0.009, y + 0.009, x, z, 24));
    }
    armRoot.add(named(mesh(merge(parts), matBrown), 'insulators'));
  }
  // 차 안으로 들어가는 전선과 절연 고리(z 0.235)
  armRoot.add(
    named(
      mesh(merge([cylGeo('x', 0.014, 0.35, 0.62, -0.39, 0.235, 16), cylGeo('y', 0.014, -0.6, -0.39, 0.62, 0.235, 16), new THREE.SphereGeometry(0.014, 16, 12).translate(0.62, -0.39, 0.235)]), matCopper),
      'roofCable'
    )
  );
  {
    const cg = lathe(tubeProfile(0.018, 0.05, -0.6, -0.52, 0), 32);
    cg.translate(0.62, 0, 0.235);
    armRoot.add(named(mesh(cg, matBrown), 'cableCollar'));
  }

  // ───────────── 아래 팔(주축에 붙어 θ 만큼 돈다) ─────────────
  const lowerG = named(new THREE.Group(), 'lowerArmG');
  armRoot.add(lowerG);
  lowerG.add(named(mesh(slab(rodShape(K.LA, 0.045, 0.045, 0.105, 0, 0.042), -0.05, 0.05), matBlue), 'lowerArm'));
  lowerG.add(named(mesh(cylGeo('z', 0.035, -0.25, 0.25, 0, 0, 32), matSteel), 'mainShaft'));
  {
    const lv = slab(rodShape(K.LEV_LEN, 0.025, 0.065, 0.025), 0.1, 0.14, 24);
    const lever = named(mesh(lv, matBlue), 'raiseLever');
    lever.rotation.z = K.LEV_ANG;
    lowerG.add(lever);
  }
  const PLX = K.LEV_LEN * Math.cos(K.LEV_ANG);
  const PLY = K.LEV_LEN * Math.sin(K.LEV_ANG);
  lowerG.add(named(mesh(cylGeo('z', 0.02, 0.102, 0.22, PLX, PLY, 24), matSteel), 'pinP'));
  {
    const fx = K.LA + K.HF * Math.cos(K.KAPPA);
    const fy = K.HF * Math.sin(K.KAPPA);
    lowerG.add(named(mesh(cylGeo('z', 0.016, 0.048, 0.1, fx, fy, 20), matSteel), 'pinF'));
  }

  // ───────────── 위 팔(B 에서 φ) ─────────────
  const upperG = named(new THREE.Group(), 'upperArmG');
  armRoot.add(upperG);
  {
    const longBar = slab(rodShape(K.LC, 0.04, 0.055, 0.05, 0, 0.025), -0.14, -0.06);
    const shortBar = slab(rodShape(K.LE, 0.04, 0.055, 0.05, 0, 0.025), -0.14, -0.06);
    shortBar.rotateZ(PI + K.EPS);
    upperG.add(named(mesh(merge([longBar, shortBar]), matOrange), 'upperArm'));
    upperG.add(named(mesh(cylGeo('z', 0.032, -0.138, 0.05, 0, 0, 28), matSteel), 'pinB'));
  }

  // ───────────── 이음 막대(C 에서 E 쪽) ─────────────
  const rodG = named(new THREE.Group(), 'couplerRodG');
  rodG.position.set(K.C_PT[0], K.C_PT[1], 0);
  armRoot.add(rodG);
  rodG.add(named(mesh(slab(rodShape(K.LROD, 0.0275, 0.04, 0.04, 0.025, 0.025), -0.22, -0.15), matTeal), 'couplerRod'));
  rodG.add(named(mesh(cylGeo('z', 0.022, -0.218, -0.06, K.LROD, 0, 24), matSteel), 'pinE'));

  // ───────────── 머리 수평 막대(F 에서 G 쪽) ─────────────
  const hrodG = named(new THREE.Group(), 'headRodG');
  armRoot.add(hrodG);
  hrodG.add(named(mesh(slab(rodShape(K.HN, 0.018, 0.03, 0.03, 0.019, 0.019), 0.06, 0.1), matPink), 'headRod'));

  // ───────────── 닿는 판(D 에서 τ) ─────────────
  const headG = named(new THREE.Group(), 'headG');
  armRoot.add(headG);
  headG.add(named(mesh(extrude(annularSector(0.12, 0.16, 55 * DEG, 125 * DEG), 1.6, 0, 30), matPlate), 'head'));
  headG.add(
    named(
      mesh(merge([boxGeo(-0.03, 0.03, 0.035, 0.125, -0.05, 0.05), slab(rodShape(K.HG, 0.0225, 0.05, 0.0225), -0.05, 0.05, 24).rotateZ(K.GAMMA)]), matSupport),
      'headSupport'
    )
  );
  headG.add(named(mesh(cylGeo('z', 0.022, -0.14, 0.048, 0, 0, 24), matSteel), 'pinD'));
  {
    const gx = K.HG * Math.cos(K.GAMMA);
    const gy = K.HG * Math.sin(K.GAMMA);
    headG.add(named(mesh(cylGeo('z', 0.016, 0.048, 0.1, gx, gy, 20), matSteel), 'pinG'));
  }
  // 양 끝의 뿔(z ±0.80 → ±1.05, 중심선이 y 0.14 → 0.03 으로 내려감, 두께 0.03)
  {
    const hornGeo = (sgn: number): THREE.BufferGeometry => {
      const hh = 0.0273;
      const pts: V2[] = [
        [-sgn * 0.8, 0.14 - hh],
        [-sgn * 0.8, 0.14 + hh],
        [-sgn * 1.05, 0.03 + hh],
        [-sgn * 1.05, 0.03 - hh]
      ];
      const geo = extrude(shapeFrom(pts), 0.03, 0, 4);
      geo.rotateY(PI / 2);
      return geo;
    };
    headG.add(named(mesh(merge([hornGeo(1), hornGeo(-1)]), matHorn), 'headHorn'));
  }
  // 2단계의 띠: 전선이 스치는 구간(판 윗면 바로 위의 얇은 띠)
  const sweepBand = noShadow(named(mesh(extrude(annularSector(0.161, 0.162, 86 * DEG, 94 * DEG), 0.8, 0, 4), matBand), 'sweepBand'));
  sweepBand.userData.noAO = true;
  setMM(sweepBand, { kind: 'flow' });
  headG.add(sweepBand);

  // ───────────── 밀어 올리는 용수철: S 쪽에서 시작해 P 쪽으로 간다 ─────────────
  const sp = coilSpring('liftSpring', 14, 0.055, 0.014, matSpringGreen);
  const springG = sp.group;
  springG.name = 'liftSpringG';
  armRoot.add(springG);
  {
    // 두 끝의 막대와 작은 고리(핀에 끼운다)
    const hookGeo = new THREE.TorusGeometry(0.027, 0.007, 8, 24);
    const hookMat = paint(matSpringGreen);
    const rodMat = hookMat;
    const hookS = mesh(hookGeo, hookMat);
    hookS.name = 'liftHookS';
    hookS.position.x = -0.04;
    const hookP = mesh(hookGeo, hookMat);
    hookP.name = 'liftHookP';
    const rodS = mesh(cylGeo('x', 0.014, -0.013, 0.005, 0, 0, 12), rodMat);
    rodS.name = 'liftRodS';
    const rodP = mesh(cylGeo('x', 0.014, -0.005, 0.013, 0, 0, 12), rodMat);
    rodP.name = 'liftRodP';
    springG.add(hookS, hookP, rodS, rodP);
    springG.userData.hookP = hookP;
    springG.userData.rodP = rodP;
  }
  const hookP = springG.userData.hookP as THREE.Mesh;
  const rodP = springG.userData.rodP as THREE.Mesh;
  springG.position.z = 0.18;

  // ───────────── 전선과 지지대(팔 그룹의 로컬 좌표) ─────────────
  const matWire = paint(0xc87545, { metalness: 0.5, roughness: 0.38 });
  const wire0 = makeWire(161, K.XL.ride, K.XR.ride, matWire, 'wireRide');
  const wire1 = makeWire(81, K.XL.arm, K.XR.arm, matWire, 'wireArm');
  armRoot.add(wire0.m, wire1.m);

  const postGeo = boxGeo(-0.055, 0.055, 0, 1, -1.41, -1.29);
  const bar1Geo = boxGeo(-0.016, 0.016, -0.016, 0.016, -1.3, -1.15);
  const insGeo = cylGeo('z', 0.045, -1.15, -0.95, 0, 0, 24);
  const bar2Geo = boxGeo(-0.016, 0.016, -0.016, 0.016, 0, 1);
  const hangGeo = boxGeo(-0.009, 0.009, -0.206, 0, -0.009, 0.009);
  interface Pole {
    g: THREE.Group;
    post: THREE.Mesh;
    arm: THREE.Group;
    bar2: THREE.Mesh;
    hang: THREE.Mesh;
    mG: THREE.Material;
    mB: THREE.Material;
  }
  const poles: Pole[] = [];
  for (let j = 0; j < 8; j++) {
    const mG = paint(0x718392);
    const mB = paint(0xb66a45);
    const pg = named(new THREE.Group(), `linePole${j}`);
    const post = mesh(postGeo, mG);
    const arm = new THREE.Group();
    const bar1 = mesh(bar1Geo, mG);
    const ins = mesh(insGeo, mB);
    const bar2 = mesh(bar2Geo, mG);
    bar2.position.z = -0.95;
    const hang = mesh(hangGeo, mG);
    for (const m of [post, bar1, ins, bar2, hang]) m.castShadow = false;
    arm.add(bar1, ins, bar2, hang);
    pg.add(post, arm);
    armRoot.add(pg);
    poles.push({ g: pg, post, arm, bar2, hang, mG, mB });
  }

  // 2단계의 빨간 점: 판과 전선이 실제로 닿는 곳
  const contactMark = noShadow(named(mesh(new THREE.SphereGeometry(0.025, 20, 14), glow(RED, 0.9)), 'contactMark'));
  (contactMark.material as THREE.Material).depthTest = false;
  contactMark.renderOrder = 8;
  contactMark.layers.set(1);
  contactMark.userData.noAO = true;
  setMM(contactMark, { kind: 'arrow' });
  armRoot.add(contactMark);

  // ───────────── 전류의 점 ─────────────
  const NDOT = 160;
  const dotMat = glow(0xf2d348, 0.9);
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 14, 10), dotMat, NDOT);
  dots.name = 'currentDots';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  armRoot.add(dots);
  const flow = K.newFlowPath();
  const dotOut = new Float64Array(NDOT * 4);
  const dm = new THREE.Matrix4();

  // ───────────── 0단계의 차와 전류가 돌아가는 길(세계 좌표) ─────────────
  const carG = named(new THREE.Group(), 'carWorld');
  g.add(carG);
  {
    const slabXZ = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, holes: V2[][] = []): THREE.BufferGeometry => {
      // 위에서 본 윤곽(x, z)을 높이 y0~y1 로 압출
      const s = shapeFrom([
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1]
      ]);
      for (const h of holes) s.holes.push(circlePath(h[0]![0], h[0]![1], h[1]![0]));
      const geo = extrude(s, y1 - y0, 0, 32);
      geo.rotateX(PI / 2);
      geo.translate(0, (y0 + y1) / 2, 0);
      return geo;
    };
    carG.add(named(mesh(boxGeo(-1.7, 1.7, 0.74, 0.82, -0.42, 0.2), matCar), 'carFloor'));
    carG.add(named(mesh(slabXZ(-1.7, 1.7, 1.38, 1.45, -0.42, 0.2, [[[0.641, 0.12925], [0.03, 0]]]), matCar), 'carRoof'));
    carG.add(named(mesh(merge([boxGeo(-1.7, -1.62, 0.82, 1.38, -0.42, 0.2), boxGeo(1.62, 1.7, 0.82, 1.38, -0.42, 0.2)]), matCar), 'carEnds'));
    carG.add(named(mesh(boxGeo(-1.62, 1.62, 0.82, 1.38, -0.42, -0.36), matBack), 'carBackWall'));
    carG.add(named(mesh(boxGeo(0.25, 1.0, 0.82, 1.1, -0.2, 0.2), matNavy), 'carBox'));
    // 앞쪽을 잘라 낸 면(z 0.20)의 살구색 판
    carG.add(
      noShadow(
        named(
          mesh(
            merge([
              boxGeo(-1.7, 1.7, 0.74, 0.82, 0.2, 0.204),
              boxGeo(-1.7, 1.7, 1.38, 1.45, 0.2, 0.204),
              boxGeo(-1.7, -1.62, 0.82, 1.38, 0.2, 0.204),
              boxGeo(1.62, 1.7, 0.82, 1.38, 0.2, 0.204)
            ]),
            matCut
          ),
          'carCutFaces'
        )
      )
    );
    // 차 안의 전선과 상자 앞면의 회로를 나타내는 선
    const cc = (pts: [number, number, number][]): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const cg = new THREE.CylinderGeometry(0.012, 0.012, len, 12);
        const dir = v3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
        cg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir));
        cg.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        parts.push(cg);
        if (i > 0) parts.push(new THREE.SphereGeometry(0.012, 12, 8).translate(a[0], a[1], a[2]));
      }
      return merge(parts);
    };
    carG.add(
      named(
        mesh(
          cc([
            [0.641, 1.45, 0.129],
            [0.641, 1.1, 0.129]
          ]),
          matCopper
        ),
        'carCableTop'
      )
    );
    carG.add(
      named(
        mesh(
          cc([
            [0.25, 0.95, 0.214],
            [-1.05, 0.95, 0.214],
            [-1.05, 0.95, 0.4],
            [-1.05, 0.528, 0.4]
          ]),
          matCopper
        ),
        'carCableSide'
      )
    );
    carG.add(named(mesh(merge([boxGeo(0.25, 0.641, 0.94, 0.96, 0.2, 0.208), boxGeo(0.631, 0.651, 0.95, 1.1, 0.2, 0.208)]), matCopper), 'carBoxCircuit'));
    // 바퀴 받침 기둥(축 구멍 r 0.032) — 차 바닥의 밑면에 붙는다
    const axleY = 0.52807;
    const pillar =(z0: number, z1: number): THREE.BufferGeometry => {
      const s = shapeFrom([
        [-0.05, 0.47],
        [0.05, 0.47],
        [0.05, 0.74],
        [-0.05, 0.74]
      ]);
      s.holes.push(circlePath(0, axleY, 0.032));
      return slab(s, z0, z1, 24);
    };
    for (const x of [-1.05, 1.05]) {
      const pm = named(mesh(merge([pillar(-0.22, -0.16), pillar(0.16, 0.22)]), matNavy), `wheelFrame${x < 0 ? 'L' : 'R'}`);
      pm.position.x = x;
      carG.add(pm);
    }
    // 레일 둘과 침목
    carG.add(named(mesh(merge([boxGeo(-2.1, 2.1, 0.24, 0.36, 0.272, 0.332), boxGeo(-2.1, 2.1, 0.24, 0.36, -0.332, -0.272)]), matRail), 'rails'));
    // 축 끝의 닿는 장치: 고정된 구리색 원기둥(0.345~0.40) — 케이블로 전기 상자에 매달린다
    carG.add(named(mesh(cylGeo('z', 0.052, 0.345, 0.4, -1.05, axleY, 32), matCopper), 'axleCurrentCap'));
    // 바깥 눈에 보이는 바퀴 위의 지시점(돌지 않는 점), 상자 앞면, 레일 바깥면
    tip(carG, 'tipWheel0', -1.16, 0.56, 0.345);
    tip(carG, 'tipBox0', 0.82, 0.88, 0.201);
    tip(carG, 'tipRail0', 1.35, 0.3, 0.333);
  }
  // 바퀴 네 개: 축 하나에 둘(앞·뒤 z)이 붙어 함께 돈다
  const wheelSets: THREE.Group[] = [];
  {
    const axleY = 0.52807;
    const rW = 0.168068;
    for (const x of [-1.05, 1.05]) {
      const wg = named(new THREE.Group(), `wheelSet${x < 0 ? 'L' : 'R'}`);
      wg.position.set(x, axleY, 0);
      const treadGeo = (z0: number, z1: number): THREE.BufferGeometry => cylGeo('z', rW, z0, z1, 0, 0, 48);
      const flangeGeo = (z0: number, z1: number): THREE.BufferGeometry => cylGeo('z', 0.195, z0, z1, 0, 0, 48);
      wg.add(named(mesh(merge([treadGeo(0.27, 0.34), treadGeo(-0.34, -0.27)]), matSteel), 'wheelTread'));
      wg.add(named(mesh(merge([flangeGeo(0.245, 0.27), flangeGeo(-0.27, -0.245)]), matTeal), 'wheelFlange'));
      wg.add(named(mesh(cylGeo('z', 0.03, -0.34, 0.34, 0, 0, 20), matSteel), 'wheelAxle'));
      const spokes: THREE.BufferGeometry[] = [];
      for (const [z0, z1] of [
        [0.34, 0.344],
        [-0.344, -0.34]
      ] as const) {
        for (let k = 0; k < 5; k++) {
          const b = boxGeo(0.065, 0.15, -0.009, 0.009, z0, z1);
          b.rotateZ(k * 72 * DEG);
          spokes.push(b);
        }
      }
      wg.add(noShadow(named(mesh(merge(spokes), matWhite), 'wheelSpokes')));
      if (x < 0) wg.add(noShadow(named(mesh(cylGeo('z', 0.047, 0.34, 0.345, 0, 0, 32), matCopper), 'axleDisc')));
      carG.add(wg);
      wheelSets.push(wg);
    }
  }
  const sleeperGeo = boxGeo(-0.06, 0.06, 0.18, 0.24, -0.42, 0.42);
  const sleepers: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const m = named(mesh(sleeperGeo, matSleeper), `sleeper${i}`);
    m.castShadow = false;
    carG.add(m);
    sleepers.push(m);
  }

  // 1·2단계의 보이는 지붕 조각(전선이 들어가는 자리에 구멍 r 0.052)
  const roofPart = (() => {
    const s = shapeFrom([
      [-1.45, -0.42],
      [1.35, -0.42],
      [1.35, 0.42],
      [-1.45, 0.42]
    ]);
    s.holes.push(circlePath(1.04, 0.235, 0.052));
    const geo = extrude(s, 0.28, 0, 40);
    geo.rotateX(PI / 2);
    geo.translate(0, 0.32, 0);
    return named(mesh(geo, matCar), 'roofPart');
  })();
  g.add(roofPart);

  // ───────────── 화살표(1단계) ─────────────
  const springPull = makeArrow(RED, 'springPull', 0.3);
  const platePush = makeArrow(ORANGE, 'platePush', 0.3);
  platePush.grp.rotation.z = PI / 2;
  // 화살표 위치는 armRoot 로컬 좌표이므로 armRoot 의 자식으로 둔다
  armRoot.add(springPull.grp, platePush.grp);

  // ───────────── 지시선이 닿는 자리(보이는 그 부품의 면 위의 보이지 않는 작은 삼각형) ─────────────
  tip(lowerG, 'tipLower0', 0.5, 0, 0.051);
  tip(lowerG, 'tipLower1', 0.35, 0, 0.051);
  tip(upperG, 'tipUpper1', 0.55, 0.02, -0.059);
  tip(rodG, 'tipRod1', 0.515, 0, -0.149);
  tip(hrodG, 'tipHeadRod1', 1.05, 0, 0.101);
  tip(headG, 'tipHead01', 0.06, 0.125, 0.801);
  tip(headG, 'tipHead2', 0.04, 0.1552, -0.62);
  tip(headG, 'tipBand2', 0, 0.1622, 0.395); // 설계표는 z 0.36. 빨간 점이 z 0.36~0.40 에 올 때 두 지시선이 엇갈려 띠의 앞 끝쪽으로 옮겼다
  tip(armRoot, 'tipInsul', 0.2, -0.51, 0.251);
  const tipWire0 = tip(armRoot, 'tipWire0', 2.1, 1.274, 0);
  const tipWire1 = tip(armRoot, 'tipWire1', 1.05, 1.274, 0);
  const tipWire2 = tip(armRoot, 'tipWire2', 0.95, 1.274, 0);
  const tipContact = tip(armRoot, 'tipContact2', 0, 0, 0);
  tip(springG.getObjectByName('liftSpringEnd') as THREE.Object3D, 'tipSpringEnd', 0.014, 0, 0.0692);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = { height: 50 };
  const ctl = { height: CTL0.height };
  // 자동↔조작 이음(실제 시계 0.5초, smoothstep)
  const nowS = (): number => performance.now() / 1000;
  let bFrom = 0;
  let bTo = 0;
  let bT0 = -10;
  const blendNow = (): number => {
    const u = Math.min(1, Math.max(0, (nowS() - bT0) / 0.5));
    return bFrom + (bTo - bFrom) * u * u * (3 - 2 * u);
  };
  const blendTo = (x: number): void => {
    if (x === bTo) return;
    bFrom = blendNow();
    bTo = x;
    bT0 = nowS();
  };
  const ps = K.newPose();
  const ct = K.newContact();
  let fixedH: number | null = null;
  let vt = 0;
  let force = 1;
  let sLen = 1;

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, place: (w: THREE.Group) => void): void => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target));
    w.scale.setScalar(k);
    tagRoot.add(w);
    labs.push({ w, stage: st, place });
  };
  /** 팔 그룹 로컬 좌표 → 세계 좌표 */
  type N = number | (() => number);
  const nv = (n: N): number => (typeof n === 'number' ? n : n());
  const at = (x: number, y: number, z: number) => (w: THREE.Group): void => {
    w.position.set(x, y, z);
  };
  // 매 프레임 새 객체를 만들지 않도록, 값은 숫자나 숫자를 돌려주는 함수로 받는다
  const atArm = (x: N, y: N, z: N) => (w: THREE.Group): void => {
    const s = armRoot.scale.x;
    w.position.set(armRoot.position.x + s * nv(x), armRoot.position.y + s * nv(y), armRoot.position.z + s * nv(z));
  };
  const wf = (x: number): number => K.wireF(x + vt, fixedH);
  const wz = (x: number): number => K.zig(x + vt);

  // 0단계(배율 0.72). 팔의 좌표 M 은 배율 전
  addLab(0, '집전 팔', 0.72, 'tipLower0', atArm(-1.9, 0.75, 0));
  addLab(0, '닿는 판', 0.72, 'tipHead01', atArm(1.5, () => ps.dy, 0));
  addLab(0, '전선', 0.72, 'tipWire0', atArm(2.45, () => wf(2.45) + 0.28, 0));
  addLab(0, '절연 받침', 0.72, 'tipInsul', at(1.18, 1.62, 0.25));
  addLab(0, '전기 장치와 모터', 0.72, 'tipBox0', at(0.15, 0.6, 0.55));
  addLab(0, '바퀴', 0.72, 'tipWheel0', at(-1.5, 0.62, 0.5));
  addLab(0, '레일', 0.72, 'tipRail0', at(1.35, 0.14, 0.7));
  // 1단계
  addLab(1, '아래 팔', 0.65, 'tipLower1', atArm(0.28, 0.22, 0.1));
  addLab(1, '위 팔', 0.65, 'tipUpper1', atArm(() => (ps.bx + ps.dx) / 2 - 0.3, () => (ps.by + ps.dy) / 2 + 0.28, -0.1));
  addLab(1, '이음 막대', 0.65, 'tipRod1', atArm(-1.28, 0.1, 0));
  addLab(1, '머리 수평 막대', 0.62, 'tipHeadRod1', atArm(0.98, () => ps.gy - 0.22, 0.1));
  addLab(1, '닿는 판', 0.62, 'tipHead01', atArm(0.88, () => ps.dy + 0.04, 0.3));
  addLab(1, '전선', 0.65, 'tipWire1', atArm(1.34, () => wf(1.34) + 0.28, () => wz(1.34)));
  addLab(1, '밀어 올리는 용수철', 0.62, 'tipSpringEnd', atArm(-1.02, -0.66, 0.45));
  addLab(1, '절연 받침', 0.62, 'tipInsul', atArm(0.46, -0.74, 0.5));
  addLab(1, '용수철이 당기는 힘', 0.55, null, atArm(-0.46, -0.4, 0.3));
  addLab(1, '판이 전선을 미는 힘', 0.55, null, atArm(() => ct.hx - 0.46, () => ct.hy + 0.3 * (force / K.FORCE_MID) - 0.04, () => ct.z));
  // 2단계
  addLab(2, '닿는 판', 0.46, 'tipHead2', atArm(0.62, 1.1, -0.86));
  addLab(2, '전선', 0.46, 'tipWire2', atArm(1.02, 1.36, () => wz(1.02) + 0.16));
  addLab(2, '지금 닿는 곳', 0.46, 'tipContact2', atArm(-0.34, 1.36, () => ct.z));
  addLab(2, '전선이 스치는 구간', 0.44, 'tipBand2', atArm(-0.4, 1.1, 0.78));

  // ───────────── 그리기 ─────────────
  const apply = (): void => {
    const t = K.mod(tm, K.PERIOD);
    vt = K.V * t;
    const s = stage;
    const ride = s === 0;
    if (ride) {
      armRoot.position.set(K.ORIGIN0[0], K.ORIGIN0[1], K.ORIGIN0[2]);
      armRoot.scale.setScalar(K.SCALE0);
    } else {
      armRoot.position.set(K.ORIGIN1[0], K.ORIGIN1[1], K.ORIGIN1[2]);
      armRoot.scale.setScalar(1);
    }
    carG.visible = ride;
    roofPart.visible = !ride;
    wire0.m.visible = ride;
    wire1.m.visible = !ride;
    // 자동 ↔ 조작은 0.5초 동안 부드럽게 잇는다(전선 높이가 섞여 넘어가고 팔·용수철은 그 높이를 따라간다)
    const wm = blendNow();
    const active = manual || wm > 0.0001;
    fixedH = active ? K.heightOf(ctl.height) : s === 2 ? K.H_MID : null;
    K.wireBlend.w = active ? wm : 1;
    K.wireBlend.base = s === 2 ? K.H_MID : null;

    K.contact(vt, fixedH, ps, ct);
    const th = ct.theta;
    lowerG.rotation.z = th;
    upperG.position.set(ps.bx, ps.by, 0);
    upperG.rotation.z = ps.phi;
    headG.position.set(ps.dx, ps.dy, 0);
    headG.rotation.z = ps.tau;
    rodG.rotation.z = Math.atan2(ps.ey - K.C_PT[1], ps.ex - K.C_PT[0]);
    hrodG.position.set(ps.fx, ps.fy, 0);
    hrodG.rotation.z = Math.atan2(ps.gy - ps.fy, ps.gx - ps.fx);

    // 용수철: S 쪽에서 시작해 지레 끝 P 에 걸린다(길이는 두 핀 사이 − 0.08)
    const px = K.leverEndX(th);
    const py = K.leverEndY(th);
    const dxs = px - K.S_PT[0];
    const dys = py - K.S_PT[1];
    sLen = Math.hypot(dxs, dys);
    const ux = dxs / sLen;
    const uy = dys / sLen;
    springG.position.x = K.S_PT[0] + 0.04 * ux;
    springG.position.y = K.S_PT[1] + 0.04 * uy;
    springG.rotation.z = Math.atan2(uy, ux);
    const coil = sLen - 0.08;
    sp.set(coil);
    hookP.position.x = coil + 0.04;
    rodP.position.x = coil;
    if (s === 1) force = K.liftForce(th).force;

    // 전선(보이는 것 하나만 고쳐 쓴다)과 지지대
    const w = ride ? wire0 : wire1;
    w.update(vt, fixedH);
    const xl = ride ? K.XL.ride : K.XL.arm;
    const xr = ride ? K.XR.ride : K.XR.arm;
    const yLow = ride ? -2.909091 : -0.88;
    for (let j = 0; j < 8; j++) {
      const p = poles[j]!;
      const xp = K.mod(2.4 * j - vt + 9.6, 19.2) - 9.6;
      const op = K.clamp(Math.min(xp - xl, xr - xp) / 0.25, 0, 1);
      p.g.visible = op > 0;
      if (op <= 0) continue;
      p.g.position.x = xp;
      p.mG.opacity = op;
      p.mG.transparent = op < 0.9999;
      p.mB.opacity = op;
      p.mB.transparent = op < 0.9999;
      p.post.position.y = yLow;
      p.post.scale.y = 2.02 - yLow;
      const fP = w.fAt(xp);
      const zP = w.zAt(xp);
      p.arm.position.y = fP + 0.22;
      p.bar2.scale.z = zP + 0.95;
      p.hang.position.z = zP;
    }

    // 지시점: 움직이는 전선의 같은 자리
    tipWire0.visible = ride; // 0단계에서만 쓰는 지시점(1·2단계에서 전시 영역 밖으로 나가지 않게 숨긴다)
    tipWire0.position.set(2.1, w.fAt(2.1), w.zAt(2.1) + 0.0142);
    tipWire1.position.set(1.3, w.fAt(1.3), w.zAt(1.3) + 0.0142); // 설계표는 x 1.05. 판 이름표의 상자를 선이 지나지 않게 오른쪽으로 옮겼다
    tipWire2.position.set(0.95, w.fAt(0.95) + K.WIRE_R, w.zAt(0.95));

    // 닿는 점(2단계의 빨간 점)과 판 위의 힘 화살표
    contactMark.visible = s === 2;
    contactMark.position.set(ct.hx, ct.hy, ct.z);
    tipContact.position.set(ct.hx, ct.hy + 0.0255, ct.z);
    sweepBand.visible = s === 2;
    springPull.grp.visible = s === 1;
    platePush.grp.visible = s === 1;
    if (s === 1) {
      springPull.grp.position.set(px, py, 0.23);
      springPull.grp.rotation.z = Math.atan2(-uy, -ux);
      platePush.grp.position.set(ct.hx, ct.hy, ct.z);
      platePush.set(0.3 * (force / K.FORCE_MID));
    }

    // 전류의 점: D 를 길의 0 으로 놓고 앞쪽은 음수, 뒤쪽은 양수 길이
    K.buildFlowPath(flow, vt, fixedH, ct, ps, ride);
    const n = K.dotsAt(flow, t, dotOut);
    for (let i = 0; i < n; i++) {
      const sc = dotOut[i * 4 + 3]!;
      dm.makeScale(sc, sc, sc);
      dm.setPosition(dotOut[i * 4]!, dotOut[i * 4 + 1]!, dotOut[i * 4 + 2]!);
      dots.setMatrixAt(i, dm);
    }
    dots.count = n;
    dots.instanceMatrix.needsUpdate = true;

    // 0단계의 바퀴와 침목
    if (ride) {
      const ang = (-0.44 * t) / 0.168068;
      for (const wg of wheelSets) wg.rotation.z = ang;
      for (let i = 0; i < 10; i++) {
        const c = K.mod(0.44 * i - 0.44 * t + 2.2, 4.4) - 2.2;
        sleepers[i]!.visible = Math.abs(c) <= 2.08;
        sleepers[i]!.position.x = c;
      }
    }

    for (const l of labs) {
      l.w.visible = l.stage === s;
      if (l.w.visible) l.place(l.w);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage !== 2 || manual) {
      const pct = Math.round(K.clamp(((ct.f - K.H_LOW) / K.H_SPAN) * 100, 0, 100));
      out.push({ label: '전선의 높이(모형)', value: `${pct}%` });
    }
    if (stage === 1) {
      out.push({ label: '용수철의 길이(가장 길 때 = 100%)', value: `${Math.round((100 * sLen) / K.SPRING_LONG)}%` });
      out.push({ label: '판이 위로 미는 힘(가운데 높이 = 100%)', value: `${Math.round((100 * force) / K.FORCE_MID)}%` });
    }
    if (stage === 2) out.push({ label: '지금 닿는 곳', value: ct.z > 0.05 ? '앞쪽' : ct.z < -0.05 ? '뒤쪽' : '가운데' });
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '노란 점은 전류의 방향이에요. 전류는 전선에서 팔과 차 안을 지나 바퀴와 레일로 이어져요. 지붕과 팔 사이의 절연 받침은 다른 길로 전류가 흐르지 않게 막아요.'
          : stage === 1
            ? '용수철은 아래 팔을 돌려 판을 위로 밀어요. 두 팔이 펴질 때 용수철의 힘과 지레의 길이가 함께 바뀌어, 판이 미는 힘이 크게 달라지지 않아요.'
            : '전선은 판 위를 좌우로 지나가요. 여러 곳에 나눠 닿아서 판의 한곳만 빨리 닳는 일을 줄여요.'
    });
    out.push({
      label: '메모',
      value: '높은 전압의 전선은 만지지 않아도 아주 위험해요. 가까이 가기만 해도 전기가 공기를 건너와 크게 다치거나 목숨을 잃을 수 있어요. 열차 지붕과 전선에 가까이 가지 마세요. 떨어진 전선에도 가까이 가지 말고 어른과 관계 기관에 알려요.'
    });
    out.push({
      label: '메모',
      value: '점은 직류의 + 쪽에서 − 쪽으로 가는 방향이에요. 전자는 반대쪽으로 움직여요. 교류에서는 전류의 방향이 계속 바뀌지만 이어진 전기 길은 필요해요. 점의 빠르기와 차 안의 회로는 실제와 달라요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '차의 보는 쪽을 자르고, 화면 왼쪽 바퀴로 가는 길만 보였어요. 다른 바퀴와 레일로도 전류가 나뉘어 돌아가요. 변전소와 전선을 매다는 줄은 생략했어요.'
          : stage === 1
            ? '가운데 높이에서 판이 위로 미는 힘을 100%로 정했어요. 모형의 팔 무게는 넣고 흔들림과 마찰은 뺐어요. 실제 힘은 차마다 다르고 달리는 동안 바뀌어요.'
            : '전선이 좌우로 움직이는 거리를 크게 그렸어요. 닿는 판은 바꿔 쓰는 부품이에요. 판과 전선의 재료와 모양은 차와 선로에 따라 달라요.'
    });
    return out;
  };

  const views = [
    { pos: [0.35, 2.15, 5.2] as [number, number, number], target: [0, 1.56, -0.05] as [number, number, number] },
    { pos: [0.75, 2.2, 4.65] as [number, number, number], target: [0.05, 1.63, -0.05] as [number, number, number] },
    { pos: [1.4, 4.4, 1.85] as [number, number, number], target: [0.62, 2.28, 0.02] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'ride', label: '전류의 길', hint: '노란 점을 따라가 보세요. 전선과 팔을 지난 전류가 어느 부품으로 돌아가나요?', view: views[0]! },
      { id: 'arms', label: '팔과 용수철', hint: '전선의 높이를 바꿔 보세요. 두 팔이 함께 접히고 펴져도 판이 계속 닿아요.', view: views[1]! },
      { id: 'wear', label: '닿는 곳', hint: '빨간 점이 좌우로 움직여요. 전선을 왜 똑바로 매달지 않았을까요?', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'height', label: '전선의 높이(가장 낮은 곳 = 0, 가장 높은 곳 = 100)', min: 0, max: 100, step: 5, value: CTL0.height, unit: '%' }],
    presets: [
      { label: '낮게', values: { height: 0 } },
      { label: '가운데', values: { height: 50 } },
      { label: '높게', values: { height: 100 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'height') return;
      manual = true;
      blendTo(1);
      ctl.height = K.clamp(value, 0, 100);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      blendTo(0); // 돌아오는 동안은 마지막 조작 높이에서 자동으로 섞여 간다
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
