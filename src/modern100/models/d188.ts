// 188 알약 세는 원판 — 설계표 docs/modern100-sheets/188.md · 식 k188.ts. 소리 없음.
// 비스듬히 도는 구멍 원판이 낮은 쪽에서 알약을 구멍에 한 알씩 담아 올리고(위에 얹힌 알은 솔이 막는다),
// 밑의 고정 받침판이 뚫린 높은 곳에서 알약이 통으로 떨어져 약병에 담긴다. 한 병 = 구멍 8개.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, copper, darkSteel, paint, plastic, rubber, steel } from '../../models/materials';
import { circlePath, circlePts, extrude, lathe, merge, mesh, pathFrom, rodProfile, roundedRect, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k188';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function put(name: string, geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D): THREE.Mesh {
  const m = mesh(geo, mat, parent);
  m.name = name;
  return m;
}

/** XY 평면 모양(shape x, y)을 눕혀 y0~y1 두께의 판으로. shape y 는 세계 −z 가 된다(방위각 그대로). */
function flat(shape: THREE.Shape, y0: number, y1: number, c = 0.002): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 두 점을 잇는 둥근 막대 */
function bar(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = lathe(rodProfile(r, 0, d.length(), r * 0.25, r * 0.25), 24);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize()));
  g.translate(a.x, a.y, a.z);
  return g;
}

/** 사각 띠 면: 두 줄의 점을 잇는다 */
function strip(a: THREE.Vector3[], b: THREE.Vector3[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const n = a.length;
  for (let i = 0; i < n; i++) {
    pos.push(a[i]!.x, a[i]!.y, a[i]!.z, b[i]!.x, b[i]!.y, b[i]!.z);
    if (i + 1 < n) idx.push(2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // 한 바퀴 닫힌 띠는 이음매의 법선도 고르게(줄이 보이지 않게)
  if (n > 2 && a[0]!.distanceTo(a[n - 1]!) < 1e-6) {
    const N = g.getAttribute('normal') as THREE.BufferAttribute;
    for (let e = 0; e < 2; e++) {
      const v = v3(N.getX(e) + N.getX(2 * n - 2 + e), N.getY(e) + N.getY(2 * n - 2 + e), N.getZ(e) + N.getZ(2 * n - 2 + e)).normalize();
      N.setXYZ(e, v.x, v.y, v.z);
      N.setXYZ(2 * n - 2 + e, v.x, v.y, v.z);
    }
  }
  return g;
}

export default function buildD188(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(1.7, 1.28);
  stand.position.set(0.08, 0, 0.1);
  g.add(stand);

  // ───────────── 재질 ─────────────
  const matDisc = paint(0x2f6fc4, { roughness: 0.38 });
  const matPlate = aluminum();
  const matBed = plastic(0x4a535f, { roughness: 0.7 });
  const matWall = steel({ roughness: 0.42 });
  const matBody = paint(0x8fa3b3, { roughness: 0.5 });
  const matDark = darkSteel();
  const matPill = plastic(0xfbf6e8, { roughness: 0.42 });
  const matBrush = plastic(0x5b3a1e, { roughness: 0.8 });
  const matOrange = paint(0xf08c1e, { roughness: 0.4 });
  const matBottle = paint(0xb8742c, { roughness: 0.3 });
  const matCut = plastic(0xf2c79b, { roughness: 0.7 });
  const matRubber = rubber();
  const matFunnel = steel({ roughness: 0.3 });
  for (const m of [matWall, matBody, matBottle, matCut, matFunnel]) m.side = THREE.DoubleSide;

  // ═════════════ 기울어진 틀(받침판 · 원판 · 벽 · 솔 · 모터) ═════════════
  const tilt = new THREE.Group();
  tilt.name = 'tilt188';
  tilt.position.set(0, K.CY, 0);
  tilt.rotation.z = K.TILT * DEG;
  g.add(tilt);

  // 받침판 — 높은 쪽(방위 0°)이 뚫려 있다
  const plateShape = shapeFrom(circlePts(0.556, 72));
  plateShape.holes.push(circlePath(0, 0, 0.034));
  const slot: V2[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = (-13 + (26 * i) / 12) * DEG;
    slot.push([0.437 * Math.cos(a), 0.437 * Math.sin(a)]);
  }
  for (let i = 12; i >= 0; i--) {
    const a = (-13 + (26 * i) / 12) * DEG;
    slot.push([0.233 * Math.cos(a), 0.233 * Math.sin(a)]);
  }
  plateShape.holes.push(pathFrom(slot));
  // 어두운 판이라 빈 구멍은 검게, 알약이 든 구멍은 희게 보인다
  put('plate', flat(plateShape, K.PLATE_BOT, K.PLATE_TOP, 0.003), matBed, tilt);

  // 도는 원판 — 구멍 8개씩 세 묶음
  const disc = new THREE.Group();
  disc.name = 'disc';
  setMM(disc, { kind: 'wheel', axis: 'y' });
  tilt.add(disc);
  const discShape = shapeFrom(circlePts(K.R_DISC, 96));
  discShape.holes.push(circlePath(0, 0, 0.03));
  for (let gr = 0; gr < 3; gr++) {
    for (const h of K.HOLES) {
      const a = (K.PICK + h.o + K.GROUP * gr) * DEG;
      discShape.holes.push(circlePath(h.r * Math.cos(a), h.r * Math.sin(a), K.HOLE_R));
    }
  }
  put('discPlate', flat(discShape, -K.DISC_HALF, K.DISC_HALF, 0.004), matDisc, disc);
  // 묶음 사이를 가르는 돋움 선 — 도는 것이 보인다
  for (let gr = 0; gr < 3; gr++) {
    const rib = put(`rib${gr}`, flat(roundedRect(0.09, -0.008, 0.235, 0.008, 0.007), K.DISC_HALF - 0.001, K.DISC_HALF + 0.008), matPlate, disc);
    rib.rotation.y = (K.PICK + 95 + K.GROUP * gr) * DEG;
  }
  // 손으로 돌려 빼는 가운데 손잡이
  put('hub', lathe([[0, K.DISC_HALF - 0.002], [0.078, K.DISC_HALF - 0.002], [0.078, 0.036], [0.05, 0.044], [0.046, 0.082], [0.036, 0.092], [0, 0.092]], 48), matDark, disc);
  put(
    'knurls',
    merge([0, 1, 2, 3, 4, 5, 6, 7].map((i) => lathe(rodProfile(0.008, 0.043, 0.08, 0.003, 0.003), 12).translate(0.047 * Math.cos((i / 8) * Math.PI * 2), 0, 0.047 * Math.sin((i / 8) * Math.PI * 2)))),
    matDark,
    disc
  );

  // 둘레 벽 — 알약이 모이는 낮은 쪽·뒤는 높고 앞은 낮다
  const wallH = (psi: number): number => 0.09 + 0.05 * Math.sin(psi) + 0.03 * Math.max(0, -Math.cos(psi));
  {
    const n = 96;
    const ib: THREE.Vector3[] = [];
    const it: THREE.Vector3[] = [];
    const ob: THREE.Vector3[] = [];
    const ot: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const c = Math.cos(a);
      const s = -Math.sin(a);
      const h = wallH(a);
      ib.push(v3(0.536 * c, K.PLATE_TOP, 0.536 * s));
      it.push(v3(0.536 * c, h, 0.536 * s));
      ob.push(v3(0.556 * c, K.PLATE_TOP, 0.556 * s));
      ot.push(v3(0.556 * c, h, 0.556 * s));
    }
    put('wall', merge([strip(ib, it), strip(ot, ob), strip(it, ot)]), matWall, tilt);
    const rim = new THREE.CatmullRomCurve3(it.slice(0, n).map((p) => v3(p.x * 1.019, p.y, p.z * 1.019)), true);
    put('wallRim', new THREE.TubeGeometry(rim, 144, 0.012, 10, true), matWall, tilt);
  }

  // 솔 — 구멍 위에 얹힌 알을 막는다. 벽에 나사로 고정
  const brush = new THREE.Group();
  brush.name = 'brush';
  brush.rotation.y = K.BRUSH_PSI * DEG;
  tilt.add(brush);
  put('brushHolder', flat(roundedRect(0.2, -0.019, 0.548, 0.019, 0.016), 0.055, 0.086, 0.006), matOrange, brush);
  {
    const bristleGeo = lathe(rodProfile(0.0045, 0.022, 0.058), 8);
    const bristles = new THREE.InstancedMesh(bristleGeo, matBrush, 32 * 3);
    bristles.name = 'bristles';
    const m4 = new THREE.Matrix4();
    let k = 0;
    for (let i = 0; i < 32; i++) {
      for (const z of [-0.0095, 0, 0.0095]) bristles.setMatrixAt(k++, m4.makeTranslation(0.225 + i * 0.0095, 0, z));
    }
    bristles.castShadow = true;
    brush.add(bristles);
    put('brushBolt', lathe(rodProfile(0.016, 0.084, 0.1, 0.004, 0.004), 6), matDark, brush).position.x = 0.515;
  }

  // 모터(받침판 밑에 매달림)와 축
  put('motor', lathe(rodProfile(0.085, -0.2, -0.066, 0.012, 0.004), 40), matDark, tilt);
  put('motorCan', lathe(tubeProfile(0.083, 0.089, -0.17, -0.1, 0.002), 40), copper(), tilt);
  put('motorFlange', lathe(tubeProfile(0.03, 0.115, -0.066, K.PLATE_BOT, 0.003), 40), aluminum(), tilt);
  put('shaft', lathe(rodProfile(0.026, -0.07, 0.03, 0.002, 0.004), 24), steel(), tilt);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    put(`screw${i}`, lathe(rodProfile(0.012, -0.076, -0.064, 0.003, 0), 6), steel(), tilt).position.set(0.099 * Math.cos(a), 0, 0.099 * Math.sin(a));
  }

  // ═════════════ 몸통(속에 모터) ═════════════
  const topY = (x: number): number => K.CY + x * Math.tan(K.TILT * DEG) + K.PLATE_BOT / Math.cos(K.TILT * DEG);
  /** phi: atan2(z, x). 앞쪽 = 0~π */
  const bodyHalf = (a0: number, a1: number): THREE.BufferGeometry => {
    const n = 32;
    const ob: THREE.Vector3[] = [];
    const ot: THREE.Vector3[] = [];
    const ib: THREE.Vector3[] = [];
    const it: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      const c = Math.cos(a);
      const s = Math.sin(a);
      ob.push(v3(0.225 * c, 0.178, 0.225 * s));
      ot.push(v3(0.2 * c, topY(0.2 * c), 0.2 * s));
      ib.push(v3(0.208 * c, 0.178, 0.208 * s));
      it.push(v3(0.185 * c, topY(0.185 * c), 0.185 * s));
    }
    return merge([strip(ot, ob), strip(ib, it), strip(it, ot)]);
  };
  put('bodyBack', bodyHalf(Math.PI, Math.PI * 2), matBody, g);
  const bodyFront = put('bodyFront', bodyHalf(0, Math.PI), matBody, g);
  const bodyCuts = new THREE.Group();
  g.add(bodyCuts);
  for (const s of [-1, 1]) {
    const face = put(`bodyCut${s}`, strip([v3(s * 0.208, 0.178, 0), v3(s * 0.185, topY(s * 0.185), 0)], [v3(s * 0.225, 0.178, 0), v3(s * 0.2, topY(s * 0.2), 0)]), matCut, bodyCuts);
    face.castShadow = false;
  }
  // 빠르기 손잡이와 켜짐 등
  const knob = new THREE.Group();
  knob.name = 'knob';
  knob.position.set(0, 0.33, 0.212);
  g.add(knob);
  const knobGeo = lathe([[0, 0], [0.056, 0], [0.056, 0.012], [0.044, 0.018], [0.04, 0.045], [0.032, 0.052], [0, 0.052]], 36);
  knobGeo.rotateX(Math.PI / 2);
  put('knobCap', knobGeo, matDark, knob);
  put('knobMark', extrude(roundedRect(-0.005, 0.008, 0.005, 0.038, 0.004), 0.006, 0.001), matOrange, knob).position.z = 0.054;
  const lamp = put('lamp', new THREE.SphereGeometry(0.015, 16, 10), paint(0x2fbf5f), g);
  lamp.position.set(0.09, 0.39, 0.2);
  const lampSeat = put('lampSeat', bar(v3(0.082, 0.39, 0.175), v3(0.09, 0.39, 0.2), 0.019), matDark, g);
  const knobSeat = put('knobSeat', bar(v3(0, 0.33, 0.19), v3(0, 0.33, 0.214), 0.064), matPlate, g);
  const wire = put(
    'wire',
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v3(0.07, 0.44, 0), v3(0.06, 0.37, 0.07), v3(0.01, 0.33, 0.13), v3(0, 0.33, 0.2)]), 24, 0.008, 8),
    paint(0xd0453a),
    g
  );

  // ═════════════ 내리는 통 ═════════════
  const chuteG = new THREE.Group();
  chuteG.position.set(K.CHUTE_A[0], K.CHUTE_A[1], 0);
  chuteG.rotation.z = K.CHUTE_DEG * DEG;
  g.add(chuteG);
  const L = Math.hypot(K.CHUTE_B[0] - K.CHUTE_A[0], K.CHUTE_B[1] - K.CHUTE_A[1]);
  put('chute', extrude(roundedRect(0, -0.01, L, 0, 0.004), 0.116, 0.002), matFunnel, chuteG);
  const sideShape = (h: number): THREE.Shape => shapeFrom([[0, -0.008], [L, -0.008], [L, h * 0.6], [L - 0.03, h], [0, h]]);
  put('chuteBack', extrude(sideShape(0.062), 0.01, 0.002), matFunnel, chuteG).position.z = -0.057;
  const chuteFront = put('chuteFront', extrude(sideShape(0.024), 0.01, 0.002), matFunnel, chuteG);
  chuteFront.position.z = 0.057;
  put('chuteStop', extrude(roundedRect(-0.008, -0.01, 0.004, 0.075, 0.003), 0.124, 0.002), matFunnel, chuteG);
  put('chuteArm', bar(v3(0.19, 0.47, -0.02), v3(0.37, K.chuteFloor(0.37) - 0.012, -0.02), 0.016), matDark, g);

  // ═════════════ 띠(약병을 나른다) ═════════════
  const beltZ0 = -0.44;
  const beltZ1 = 0.7;
  const belt = put('belt', extrude(roundedRect(beltZ0, K.BELT_TOP - 0.036, beltZ1, K.BELT_TOP, 0.0175), 0.19, 0.003), matRubber, g);
  belt.rotation.y = -Math.PI / 2;
  belt.position.x = K.BOTTLE_X;
  for (const s of [-1, 1]) {
    const rail = put(`rail${s}`, extrude(roundedRect(beltZ0 + 0.02, 0.178, beltZ1 - 0.02, K.BELT_TOP - 0.008, 0.008), 0.018, 0.003), matPlate, g);
    rail.rotation.y = -Math.PI / 2;
    rail.position.x = K.BOTTLE_X + s * 0.103;
    for (const z of [beltZ0 + 0.018, beltZ1 - 0.018]) {
      put(`pin${s}${z > 0 ? 'f' : 'b'}`, bar(v3(K.BOTTLE_X + s * 0.09, K.BELT_TOP - 0.018, z), v3(K.BOTTLE_X + s * 0.118, K.BELT_TOP - 0.018, z), 0.011), matDark, g);
    }
  }
  const stripeN = 11;
  const stripes = new THREE.InstancedMesh(extrude(roundedRect(-0.085, -0.001, 0.085, 0.001, 0.0005), 0.012), matPlate, stripeN);
  stripes.name = 'stripes';
  stripes.position.set(K.BOTTLE_X, K.BELT_TOP + 0.0004, 0);
  g.add(stripes);
  const m4 = new THREE.Matrix4();

  // ═════════════ 약병 셋(앞을 잘라 속이 보인다) ═════════════
  const bottleProfile: V2[] = [
    [0, 0], [0.084, 0], [0.095, 0.012], [0.095, 0.13], [0.07, 0.162], [0.07, 0.198], [0.076, 0.2], [0.076, 0.206],
    [0.062, 0.206], [0.062, 0.162], [0.087, 0.127], [0.087, 0.019], [0.08, 0.015], [0, 0.015]
  ];
  const bottleBody = lathe(bottleProfile, 40, Math.PI / 2, Math.PI);
  // 앞쪽은 바닥과 낮은 턱만 남긴다(앞 알약이 바닥에 놓이게)
  const bottleCup = lathe([[0, 0], [0.084, 0], [0.095, 0.012], [0.095, 0.034], [0.087, 0.034], [0.087, 0.019], [0.08, 0.015], [0, 0.015]], 40, -Math.PI / 2, Math.PI);
  const bottleFace = new THREE.ShapeGeometry(shapeFrom(bottleProfile));
  const pillGeo = lathe([[0, -K.PILL_H / 2], [0.025, -K.PILL_H / 2], [K.PILL_R, -0.008], [K.PILL_R, 0.008], [0.025, K.PILL_H / 2], [0, K.PILL_H / 2]], 24);
  const bottleG: THREE.Group[] = [];
  const bottlePills: THREE.InstancedMesh[] = [];
  for (let j = 0; j < 3; j++) {
    const b = new THREE.Group();
    b.name = `bottle${j}`;
    g.add(b);
    const holderG = new THREE.Group();
    holderG.position.set(K.BOTTLE_X, K.BELT_TOP + 0.0015, 0);
    b.add(holderG);
    put(`bottleShell${j}`, bottleBody.clone(), matBottle, holderG);
    put(`bottleCup${j}`, bottleCup.clone(), matBottle, holderG);
    for (const s of [1, -1]) {
      const f = put(`bottleCut${j}${s > 0 ? 'a' : 'b'}`, bottleFace.clone(), matCut, holderG);
      f.scale.x = s;
      f.castShadow = false;
    }
    const list = new THREE.InstancedMesh(pillGeo, matPill, K.PER_BOTTLE);
    list.name = `bottlePills${j}`;
    list.castShadow = true;
    list.receiveShadow = true;
    const at = new THREE.Matrix4();
    for (let i = 0; i < K.PER_BOTTLE; i++) {
      const q = K.bottleSlot(i);
      list.setMatrixAt(i, at.makeTranslation(q[0], q[1], q[2]));
    }
    b.add(list);
    bottleG.push(b);
    bottlePills.push(list);
  }
  bottleBody.dispose();
  bottleCup.dispose();
  bottleFace.dispose();

  // ═════════════ 알약 통(깔때기) ═════════════
  const FX = -0.325;
  const funnelG = new THREE.Group();
  funnelG.position.set(FX, K.FUNNEL_UP, 0);
  g.add(funnelG);
  const funnelProfile: V2[] = [
    [0.09, 0.7], [0.102, 0.7], [0.182, 0.855], [0.182, 0.925], [0.19, 0.93], [0.19, 0.94], [0.17, 0.94], [0.17, 0.86], [0.09, 0.71], [0.09, 0.7]
  ];
  put('funnel', lathe(funnelProfile, 40, Math.PI / 2, Math.PI), matFunnel, funnelG);
  for (const s of [1, -1]) {
    const f = put(`funnelCut${s > 0 ? 'a' : 'b'}`, new THREE.ShapeGeometry(shapeFrom(funnelProfile.slice(0, -1))), matCut, funnelG);
    f.scale.x = s;
    f.castShadow = false;
  }
  // 통 바닥의 비스듬한 턱(여기에 알약이 쌓이고 앞의 틈으로 하나씩 내려간다)
  const shelf = put('funnelShelf', lathe(tubeProfile(0.05, 0.116, 0.737, 0.747), 40, Math.PI / 2, Math.PI), matPlate, funnelG);
  shelf.name = 'funnelShelf';
  const heap: K.V3[] = [];
  const addRing = (y: number, r: number, degs: number[]): void => {
    for (const d of degs) heap.push([r * Math.cos(d * DEG), y, -r * Math.sin(d * DEG)]);
  };
  addRing(0.765, 0.08, [8, 62, 118, 172]);
  addRing(0.801, 0.1, [20, 62, 105, 150]);
  addRing(0.801, 0.03, [90]);
  addRing(0.837, 0.118, [6, 40, 75, 110, 145, 176]);
  addRing(0.837, 0.045, [30, 150]);
  put('heap', merge(heap.map((q) => pillGeo.clone().translate(q[0], q[1], q[2]))), matPill, funnelG);
  const armY = 0.89 + K.FUNNEL_UP;
  put('post', bar(v3(-0.72, 0.178, -0.14), v3(-0.72, armY + 0.01, -0.14), 0.022), matPlate, g);
  put('postFoot', lathe(rodProfile(0.07, 0.178, 0.205, 0.004, 0.012), 32), matDark, g).position.set(-0.72, 0, -0.14);
  put('postArm', bar(v3(-0.72, armY, -0.14), v3(FX - 0.172, armY, -0.055), 0.018), matPlate, g);
  put('postCollar', bar(v3(-0.72, armY - 0.03, -0.14), v3(-0.72, armY + 0.03, -0.14), 0.034), matDark, g);

  // ═════════════ 알약 ═════════════
  const pillsG = new THREE.Group();
  pillsG.name = 'movingPills';
  g.add(pillsG);
  const makePill = (name: string): THREE.Mesh => put(name, pillGeo, matPill, pillsG);
  const holePills: THREE.Mesh[] = [];
  for (let gr = 0; gr < 3; gr++) for (let k = 0; k < K.PER_BOTTLE; k++) holePills.push(makePill(`holePill${gr}_${k}`));
  const extra = makePill('extraPill');
  const waitA = makePill('waitOuter');
  const waitB = makePill('waitInner');
  // 낮은 쪽 벽에 기대어 쌓인 알약 더미(원판 위, 구멍 줄 바깥)
  const pile: [number, number, number][] = [];
  for (let psi = 134; psi <= 226; psi += 8.4) pile.push([psi, 0.5, K.Y_TOP]);
  for (let psi = 142; psi <= 219; psi += 8.4) pile.push([psi, 0.496, K.Y_TOP + K.PILL_H + 0.001]);
  for (let psi = 155; psi <= 206; psi += 8.4) pile.push([psi, 0.492, K.Y_TOP + 2 * (K.PILL_H + 0.001)]);
  // 움직이지 않는 알약은 한 덩어리로(그리기 수 줄임)
  const still = (list: K.V3[]): THREE.BufferGeometry => merge(list.map((q) => pillGeo.clone().translate(q[0], q[1], q[2])));
  put('pile', still(pile.map(([psi, r, y]) => K.polar(psi, r, y))), matPill, tilt);

  // ═════════════ 지시선 끝 ═════════════
  const anchor = (name: string, parent: THREE.Object3D, p: K.V3): THREE.Mesh => {
    const m = new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    m.name = name;
    m.position.set(p[0], p[1], p[2]);
    parent.add(m);
    return m;
  };
  const tDisc = anchor('tDisc', tilt, K.polar(285, 0.47, 0.022));
  const tHole = anchor('tHole', tilt, K.polar(300, K.R_OUT, 0.022));
  const tPill = anchor('tPill', g, [0, 0, 0]);
  const tSlot = anchor('tSlot', tilt, K.polar(352, 0.43, K.PLATE_BOT));
  const tFunnel = anchor('tFunnel', funnelG, [-0.11, 0.88, -0.14]);
  const tChute = anchor('tChute', chuteG, [L * 0.6, 0.0, 0.058]);
  const tBottle = anchor('tBottle', g, [K.BOTTLE_X + 0.092, 0.28, 0]);
  const tBrush = anchor('tBrush', brush, [0.4, 0.087, 0]);
  const tMotor = anchor('tMotor', tilt, [-0.05, -0.15, 0.07]);

  // ═════════════ 이름표 ═════════════
  const TAGS: { st: number; text: string; to: THREE.Object3D; k: number; at: K.V3 }[] = [
    { st: 0, text: '도는 원판', to: tDisc, k: 0.42, at: [-0.34, 0.3, 0.62] },
    { st: 0, text: '깔때기', to: tFunnel, k: 0.42, at: [-0.68, 1.22, 0] },
    { st: 0, text: '내리는 통', to: tChute, k: 0.42, at: [0.4, 0.34, 0.6] },
    { st: 0, text: '약병', to: tBottle, k: 0.42, at: [0.96, 0.52, 0] },
    { st: 1, text: '구멍', to: tHole, k: 0.3, at: [0.2, 0.52, 0.68] },
    { st: 1, text: '알약', to: tPill, k: 0.3, at: [-0.04, 1.02, -0.35] },
    { st: 1, text: '솔', to: tBrush, k: 0.3, at: [0.4, 1.03, -0.3] },
    { st: 1, text: '깔때기', to: tFunnel, k: 0.3, at: [-0.6, 1.12, 0] },
    { st: 2, text: '받침판', to: tSlot, k: 0.32, at: [0.62, 0.96, 0.1] },
    { st: 2, text: '모터', to: tMotor, k: 0.32, at: [-0.34, 0.27, 0.45] },
    { st: 2, text: '내리는 통', to: tChute, k: 0.32, at: [0.34, 0.31, 0.45] },
    { st: 2, text: '약병', to: tBottle, k: 0.32, at: [0.98, 0.45, 0] }
  ];
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    w.add(leaderTo(sp, d.to));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.at[0], d.at[1], d.at[2]);
    g.add(w);
    wraps.push(w);
  }

  // ═════════════ 상태와 그리기 ═════════════
  let stage = 0;
  let auto = true;
  let spinV = 50;
  let th = 0;

  const place = (m: THREE.Mesh, p: K.PillPose): void => {
    m.visible = p.visible;
    m.position.set(p.p[0], p.p[1], p.p[2]);
    m.rotation.z = p.tilt * DEG;
  };

  const apply = (): void => {
    disc.rotation.y = -th * DEG;
    let best: THREE.Mesh | null = null;
    let bestD = 1e9;
    for (let gr = 0; gr < 3; gr++) {
      for (let k = 0; k < K.PER_BOTTLE; k++) {
        const m = holePills[gr * K.PER_BOTTLE + k]!;
        place(m, K.holePill(th, gr, k));
        const s = K.mod(th - K.HOLES[k]!.o - K.GROUP * gr, 360);
        const d = Math.abs(s - 75);
        if (m.visible && s < 177 && d < bestD) {
          bestD = d;
          best = m;
        }
      }
    }
    if (best) tPill.position.set(best.position.x, best.position.y + 0.018, best.position.z);
    // 빈 구멍 이름표: 앞쪽(방위 300°)에 가장 가까운 빈 구멍
    let hole = 300;
    let holeR = K.R_OUT;
    let hd = 1e9;
    for (let gr = 0; gr < 3; gr++) {
      for (const h of K.HOLES) {
        const psi = K.mod(K.PICK + h.o + K.GROUP * gr - th, 360);
        const d = Math.abs(psi - 300);
        if (d < hd) {
          hd = d;
          hole = psi;
          holeR = h.r;
        }
      }
    }
    const hp = K.polar(hole, holeR, 0.022);
    tHole.position.set(hp[0], hp[1], hp[2]);

    place(extra, K.extraPill(th));
    place(waitA, K.waitOuter(th));
    place(waitB, K.waitInner(th));

    const b = K.bottles(th);
    for (let j = 0; j < 3; j++) {
      bottleG[j]!.position.z = K.SPOT * (j - 1 + b.w);
      const n = j === 0 ? 0 : j === 1 ? b.count : K.PER_BOTTLE;
      bottlePills[j]!.count = n;
      bottlePills[j]!.visible = n > 0;
      // 띠 양 끝: 치운 병은 작아지며 사라지고, 새 병은 커지며 놓인다
      const k = j === 0 ? K.clamp(b.u / 8, 0.02, 1) : j === 2 ? K.clamp((K.GROUP - b.u) / 7, 0.02, 1) : 1;
      bottleG[j]!.scale.setScalar(k);
      bottleG[j]!.position.x = K.BOTTLE_X * (1 - k);
      bottleG[j]!.position.y = (K.BELT_TOP + 0.0015) * (1 - k);
    }
    const travel = K.SPOT * (b.swaps + b.w);
    for (let i = 0; i < stripeN; i++) {
      const z = beltZ0 + 0.03 + K.mod(travel + i * 0.1, stripeN * 0.1);
      stripes.setMatrixAt(i, m4.makeTranslation(0, 0, z));
    }
    stripes.instanceMatrix.needsUpdate = true;

    knob.rotation.z = -((auto ? 50 : spinV) - 100) * 1.35 * DEG;

    const cut = stage === 2;
    bodyFront.visible = !cut;
    bodyCuts.visible = cut;
    for (const o of [knob, knobSeat, lamp, lampSeat, wire]) o.visible = !cut;
    chuteFront.visible = !cut;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  const HINTS = [
    '원판이 돌면 구멍이 알약을 한 알씩 실어요.',
    '구멍 하나에 알약 한 알만 들어가요.',
    '받침판이 뚫린 곳에서 알약이 통으로 떨어져 약병에 담겨요.'
  ];

  const notes = (): MovementNote[] => {
    const b = K.bottles(th);
    return [
      { label: '원판 각', value: `${Math.round(K.mod(th, 360)) % 360}°` },
      { label: '병 속 알', value: `${b.count}알` },
      { label: '나온 알', value: `${K.landed(th)}알` },
      { label: '단계', value: b.u >= K.SWAP_A && b.u < K.SWAP_B ? '병 바꾸는 중' : '담는 중' },
      { label: '원리', value: HINTS[stage]! },
      { label: '메모', value: '구멍은 한 묶음에 8개로 줄였어요. 실제 원판은 구멍이 훨씬 많아요.' },
      { label: '메모', value: '깔때기와 약병, 몸통은 앞쪽을 잘라 속을 보였어요.' },
      { label: '메모', value: '다 찬 병은 띠가 앞으로 나르고, 빈 병이 뒤에서 들어와요. 병을 놓고 치우는 일은 띠 끝에서 병이 커지고 작아지는 것으로 줄여 그렸어요.' }
    ];
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: HINTS[0]!, view: { pos: [0.42, 1.68, 2.24], target: [0.08, 0.48, 0.09] } },
      { id: 'hole', label: '구멍과 알약', hint: HINTS[1]!, view: { pos: [-0.3, 1.8, 1.14], target: [-0.08, 0.64, 0.02] } },
      { id: 'drop', label: '내보내기', hint: HINTS[2]!, view: { pos: [1.05, 0.62, 1.66], target: [0.2, 0.55, 0] } }
    ],
    setStage,
    controls: [{ id: 'spin', label: '돌림', min: 0, max: 200, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '정지', values: { spin: 0 } },
      { label: '빠르게', values: { spin: 150 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'spin') return;
      auto = false;
      spinV = K.clamp(v, 0, 200);
      apply();
    },
    resetControls(): void {
      auto = true;
      spinV = 50;
      apply();
    },
    isManual: () => !auto,
    notes,
    update(dt: number, speed: number): void {
      th += (auto ? K.SPEED : K.speedOf(spinV)) * dt * speed;
      apply();
    },
    view: { pos: [0.42, 1.68, 2.24], target: [0.08, 0.48, 0.09] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
