// 151 발판 쓰레기통 — 발판 지레의 긴 꼬리가 연결대·밀대를 밀어 올려 뚜껑을 연다(둥근 스테인리스 통).
// 설계표 docs/modern100-sheets/151.md · 식은 kit/k151.ts. 자동 T = 6초, 조작 밟기는 모든 단계에서 위치만으로 그린다.
// 0단계는 온 모습, 1·2단계는 z > 0 반을 뗀 절단(잘린 면 살구색). 뚜껑은 경첩 H 둘레 rotation.z = φ.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { circlePath,extrude, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k151';

const CUT = 0xf2c79b; // 잘린 면 살구색
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** 지시선 끝의 보이지 않는 작은 삼각형(d107 과 같은 방법) */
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

/** z = 0 에서 +z 를 향하는 잘린 면 판 */
function capMesh(shape: THREE.Shape, mat: THREE.Material, name: string): THREE.Mesh {
  const m = named(mesh(new THREE.ShapeGeometry(shape, 24), mat), name);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

/** 회전체(단면 (r, y), 중심 x = cx)의 뒤쪽 반과 z = 0 의 잘린 면 */
function halfRev(prof: V2[], cx: number, mat: THREE.Material, cut: THREE.Material, name: string): THREE.Group {
  const grp = named(new THREE.Group(), `${name}Half`);
  const geo = lathe(prof, 32, Math.PI / 2, Math.PI);
  geo.translate(cx, 0, 0);
  grp.add(named(mesh(geo, mat), name));
  for (const s of [1, -1] as const) grp.add(capMesh(shapeFrom(prof.map(([r, y]) => [cx + s * r, y] as V2)), cut, `${name}Cap${s}`));
  return grp;
}

/** 온 회전체(중심 x = cx) */
function rev(prof: V2[], cx: number, mat: THREE.Material, name: string): THREE.Mesh {
  const geo = lathe(prof, 64);
  geo.translate(cx, 0, 0);
  return named(mesh(geo, mat), name);
}

/** 옆모습(x–y) 윤곽을 z0 ~ z1 두께로 */
function plateZ(shape: THREE.Shape, z0: number, z1: number, c = 0.004): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, 20);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 위에서 본 윤곽(x, −z)을 y0 ~ y1 두께로 */
function plateY(shape: THREE.Shape, y0: number, y1: number, c = 0.004): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, 32);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 축이 z 인 둥근 핀(모따기) */
function pinZ(r: number, z0: number, z1: number, x = 0, y = 0): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, z0, z1, r * 0.3, r * 0.3), 24);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, 0);
  return g;
}

/** 힘 화살표(d107 과 같은 모양) */
function makeArrow(name: string, color: number, dir: 1 | -1): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = named(mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 10), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.036, 1, 12), m), `${name}Head`);
  if (dir < 0) head.geometry.rotateX(Math.PI);
  for (const me of [shaft, head]) {
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}
function setArrow(grp: THREE.Group, len: number): void {
  const h = Math.min(0.07, Math.max(0.02, 0.5 * len));
  const s = Math.max(0.001, len - h);
  const shaft = grp.children[0] as THREE.Mesh;
  const head = grp.children[1] as THREE.Mesh;
  const up = grp.name.endsWith('Up');
  shaft.scale.set(1, s, 1);
  shaft.position.y = (up ? 1 : -1) * (s / 2);
  head.scale.set(1, h, 1);
  head.position.y = (up ? 1 : -1) * (s + h / 2);
}

/** 거리 막대(길이 1 상자를 scale.x 로 늘린다) */
function makeBar(mat: THREE.Material, y: number, z: number): THREE.Group {
  const grp = new THREE.Group();
  grp.name = `bar${y}_${z}`;
  const bar = named(mesh(boxGeo(0, 1, -0.0125, 0.0125, -0.0125, 0.0125), mat), `${grp.name}Line`);
  bar.userData.noAO = true;
  const t0 = named(mesh(boxGeo(-0.008, 0.008, -0.06, 0, -0.008, 0.008), mat), `${grp.name}Tick0`);
  const t1 = named(mesh(boxGeo(-0.008, 0.008, -0.06, 0, -0.008, 0.008), mat), `${grp.name}Tick1`);
  t1.userData.noAO = true;
  t0.userData.noAO = true;
  grp.add(bar, t0, t1);
  grp.position.set(0, y, z);
  setMM(grp, { kind: 'flow' });
  return grp;
}
function setBar(grp: THREE.Group, x0: number, x1: number): void {
  const bar = grp.children[0] as THREE.Mesh;
  bar.scale.x = Math.max(0.001, x1 - x0);
  bar.position.x = x0;
  (grp.children[1] as THREE.Mesh).position.x = x0;
  (grp.children[2] as THREE.Mesh).position.x = x1;
}

/**
 * 신발 모양: x0(앞코) → x1(뒤꿈치) 단면을 이어 만든다. 좌표는 발판 지레의 것(원점 = 받침점).
 * 발판 끝(PAD_END)까지는 밑창이 평평하고, 그 뒤는 발꿈치가 들려 올라간다.
 */
const SHOE_X0 = 0.09;
const SHOE_X1 = 0.99;
const lerpAt = (tbl: V2[], x: number): number => {
  for (let i = 1; i < tbl.length; i++) {
    const [a, va] = tbl[i - 1]!;
    const [b, vb] = tbl[i]!;
    if (x <= b) return va + (vb - va) * K.smooth((x - a) / (b - a));
  }
  return tbl[tbl.length - 1]![1];
};
/** 발꿈치가 들린 높이(볼록한 곡선 — 발판을 뚫지 않는다) */
const heelLift = (x: number): number => {
  const d = Math.max(0, x - K.PAD_END);
  return d < 0.12 ? (d * d * 0.55) / 0.24 : (d - 0.06) * 0.55;
};
/** 끝을 둥글게 닫는 배율 */
const endRound = (x: number): number => {
  const a = Math.min(1, (x - SHOE_X0) / 0.11);
  const b = Math.min(1, (SHOE_X1 - x) / 0.09);
  const q = (v: number): number => Math.sqrt(Math.max(0, 1 - (1 - v) * (1 - v)));
  return Math.max(0.04, q(a) * q(b));
};
const shoeHalfW = (x: number): number => lerpAt([[0.09, 0.125], [0.3, 0.14], [0.6, 0.112], [0.85, 0.128], [0.99, 0.12]], x) * endRound(x);
const shoeUpperH = (x: number): number => lerpAt([[0.09, 0.075], [0.26, 0.095], [0.42, 0.13], [0.62, 0.19], [0.8, 0.165], [0.99, 0.17]], x) * (0.35 + 0.65 * endRound(x));
const SOLE_H = 0.035;
/** 정강이 기울기: 밟은 자세(신발이 13° 더 기운다)에서도 거의 곧게 선 다리로 보이게 */
const LEG_TILT = 2 * DEG;

function shoeLoft(yOf: (x: number) => [number, number], wK: number, pTop: number, pBot: number): THREE.BufferGeometry {
  const NS = 64;
  const NR = 32;
  const pos: number[] = [];
  const idx: number[] = [];
  const pw = (v: number, p: number): number => Math.sign(v) * Math.abs(v) ** p;
  const centers: [number, number][] = [];
  for (let i = 0; i <= NS; i++) {
    const x = SHOE_X0 + ((SHOE_X1 - SHOE_X0) * i) / NS;
    const [y0, h] = yOf(x);
    const w = shoeHalfW(x) * wK;
    centers.push([x, y0 + h / 2]);
    for (let k = 0; k < NR; k++) {
      const a = (k / NR) * TAU;
      const s = Math.sin(a);
      pos.push(x, y0 + h / 2 + (h / 2) * pw(s, s < 0 ? pBot : pTop), w * pw(Math.cos(a), 0.7));
    }
  }
  for (let i = 0; i < NS; i++) {
    for (let k = 0; k < NR; k++) {
      const a = i * NR + k;
      const b = i * NR + ((k + 1) % NR);
      const c = (i + 1) * NR + k;
      const d = (i + 1) * NR + ((k + 1) % NR);
      idx.push(a, d, b, a, c, d);
    }
  }
  for (const [i, flip] of [[0, false], [NS, true]] as const) {
    const ci = pos.length / 3;
    pos.push(centers[i]![0], centers[i]![1], 0);
    for (let k = 0; k < NR; k++) {
      const a = i * NR + k;
      const b = i * NR + ((k + 1) % NR);
      if (flip) idx.push(ci, b, a);
      else idx.push(ci, a, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 발(신발 + 발목). 원점 = 발판 받침점, 밑창 아랫면은 미끄럼 막이 윗면 */
function makeShoe(): THREE.Group {
  const grp = named(new THREE.Group(), 'footG');
  const base = (x: number): number => K.RIB_TOP + heelLift(x);
  grp.add(named(mesh(shoeLoft((x) => [base(x), SOLE_H], 1.04, 0.3, 0.25), plastic(0xe7e1d3, { roughness: 0.55 })), 'shoeSole'));
  const upper = paint(0x33415c, { roughness: 0.6 });
  grp.add(named(mesh(shoeLoft((x) => [base(x) + SOLE_H - 0.006, shoeUpperH(x)], 0.96, 0.75, 0.2), upper), 'shoeUpper'));
  // 끈 네 줄
  const laces: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const x = 0.45 + i * 0.05;
    const y = base(x) + SOLE_H - 0.006 + shoeUpperH(x);
    const g = lathe(rodProfile(0.009, -0.05, 0.05, 0.004, 0.004), 10);
    g.rotateX(Math.PI / 2);
    g.translate(x, y - 0.002, 0);
    laces.push(g);
  }
  grp.add(named(mesh(merge(laces), plastic(0xf4f1ea)), 'shoeLaces'));
  // 발목(양말)과 바짓단: 발꿈치 위에서 뒤쪽 위로
  const ax = 0.84;
  const ay = base(ax) + SOLE_H + shoeUpperH(ax) - 0.05;
  const leg = lathe(rodProfile(0.078, 0, 0.3, 0.02, 0.006), 32);
  leg.rotateZ(LEG_TILT);
  leg.translate(ax, ay, 0);
  grp.add(named(mesh(leg, plastic(0xb9bfc8, { roughness: 0.8 })), 'shoeSock'));
  // 바짓단: 아래가 좁고 위로 갈수록 넓은 다리(위는 막은 면)
  const cuff = lathe([[0, 0.11], [0.098, 0.11], [0.112, 0.125], [0.109, 0.16], [0.104, 0.19], [0.112, 0.28], [0.146, 0.84], [0.136, 0.86], [0, 0.86]], 32);
  cuff.rotateZ(LEG_TILT);
  cuff.translate(ax, ay, 0);
  grp.add(named(mesh(cuff, paint(0x6c7688, { roughness: 0.75 })), 'shoeCuff'));
  return grp;
}

// 통의 치수(세계 좌표): 둥근 통의 중심 x, 바깥 반지름
const CX = -0.335;
const BR = 0.6;

export default function buildD151(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.0, 1.8));

  // ───────────── 재질 ─────────────
  const matBin = steel({ color: 0xf1f4f6, roughness: 0.26, metalness: 0.82 });
  const matBase = plastic(0x2b2f35, { roughness: 0.5 });
  const matFloor = plastic(0x6b737d);
  const matLiner = plastic(0xaeb6be, { roughness: 0.4 });
  const matDark = darkSteel({ color: 0x6f7a84 });
  const matPedal = paint(0xf08c1e);
  const matGrip = rubber({ color: 0x24272b });
  const matLink = paint(0x6fa3d8);
  const matRod = paint(0x2f7fd8);
  const matCut = paint(CUT, { roughness: 0.6 });
  // 잘린 면 판은 절단 입체의 z = 0 면과 같은 자리라 앞으로 당겨 그린다
  matCut.side = THREE.DoubleSide;
  matCut.polygonOffset = true;
  matCut.polygonOffsetFactor = -1;
  matCut.polygonOffsetUnits = -4;

  const fullG = named(new THREE.Group(), 'full');
  const cutG = named(new THREE.Group(), 'cut');
  g.add(fullG, cutG);

  // ───────────── 통: 둥근 스테인리스 몸통 + 위 테 + 검은 받침 테 ─────────────
  const shellProf = tubeProfile(BR - 0.017, BR, 0.4, 1.71, 0.004);
  const rimProf: V2[] = [[BR - 0.022, 1.69], [BR + 0.008, 1.69], [BR + 0.018, 1.705], [BR + 0.018, 1.728], [BR + 0.006, 1.74], [BR - 0.012, 1.74], [BR - 0.022, 1.73], [BR - 0.022, 1.69]];
  const bandProf: V2[] = [[BR - 0.02, 0.4], [BR + 0.012, 0.4], [BR + 0.012, 0.425], [BR, 0.44], [BR - 0.02, 0.44], [BR - 0.02, 0.4]];
  const baseProf: V2[] = [[BR - 0.02, 0.18], [BR + 0.04, 0.18], [BR + 0.052, 0.195], [BR + 0.045, 0.23], [BR + 0.045, 0.37], [BR + 0.012, 0.4], [BR - 0.02, 0.4], [BR - 0.02, 0.18]];
  fullG.add(rev(shellProf, CX, matBin, 'binBack'), rev(rimProf, CX, matBase, 'binRim'), rev(bandProf, CX, matBase, 'binBand'));
  cutG.add(halfRev(shellProf, CX, matBin, matCut, 'binBackC'), halfRev(rimProf, CX, matBase, matCut, 'binRimC'), halfRev(bandProf, CX, matBase, matCut, 'binBandC'));
  // 받침 테: 앞(+x)에 발판 지레가 나오는 홈
  const notch = Math.asin(0.14 / (BR + 0.045));
  {
    const geo = lathe(baseProf, 64, Math.PI / 2 + notch, TAU - 2 * notch);
    const ends = [Math.PI / 2 + notch, Math.PI / 2 - notch].map((a) => {
      const c = new THREE.ShapeGeometry(shapeFrom(baseProf.slice(0, -1)));
      c.rotateY(a - Math.PI / 2);
      return c;
    });
    const all = merge([geo, ...ends]);
    all.translate(CX, 0, 0);
    const m = matBase.clone();
    m.side = THREE.DoubleSide;
    fullG.add(named(mesh(all, m), 'base'));
    // 자른 쪽(z ≤ 0)도 앞 홈은 그대로 비운다(지레가 지나는 길). 잘린 면은 뒤쪽 한 곳, 홈 옆은 막은 면.
    const back = lathe(baseProf, 40, Math.PI / 2 + notch, Math.PI - notch);
    const end = new THREE.ShapeGeometry(shapeFrom(baseProf.slice(0, -1)));
    end.rotateY(notch);
    const half = merge([back, end]);
    half.translate(CX, 0, 0);
    cutG.add(named(mesh(half, m), 'baseC'), capMesh(shapeFrom(baseProf.slice(0, -1).map(([r, y]) => [CX - r, y] as V2)), matCut, 'baseCapBack'));
  }

  // 속 바닥(밀대 구멍) — 지레는 이 바닥 아래에서 움직인다
  const rodLocalX = K.ROD_X - CX;
  const floorShape = new THREE.Shape();
  floorShape.absarc(0, 0, BR - 0.017, 0, TAU, false);
  floorShape.holes.push(circlePath(rodLocalX, 0, 0.042));
  const floorGeo = plateY(floorShape, 0.7, 0.73);
  floorGeo.translate(CX, 0, 0);
  fullG.add(named(mesh(floorGeo, matFloor), 'binFloor'));
  const halfFloor: V2[] = [];
  const RF = BR - 0.017;
  halfFloor.push([RF, 0]);
  for (let i = 1; i <= 40; i++) halfFloor.push([RF * Math.cos((Math.PI * i) / 40), RF * Math.sin((Math.PI * i) / 40)]);
  halfFloor.push([rodLocalX - 0.042, 0]);
  for (let i = 1; i <= 16; i++) halfFloor.push([rodLocalX - 0.042 * Math.cos((Math.PI * i) / 16), 0.042 * Math.sin((Math.PI * i) / 16)]);
  const halfFloorGeo = plateY(shapeFrom(halfFloor), 0.7, 0.73, 0);
  halfFloorGeo.translate(CX, 0, 0);
  cutG.add(named(mesh(halfFloorGeo, matFloor), 'binFloorC'));
  cutG.add(
    capMesh(shapeFrom([[CX - RF, 0.7], [K.ROD_X - 0.042, 0.7], [K.ROD_X - 0.042, 0.73], [CX - RF, 0.73]]), matCut, 'binFloorCapL'),
    capMesh(shapeFrom([[K.ROD_X + 0.042, 0.7], [CX + RF, 0.7], [CX + RF, 0.73], [K.ROD_X + 0.042, 0.73]]), matCut, 'binFloorCapR')
  );

  // 밀대 안내 고리(바닥 부싱 · 뒷벽 받이) — 밀대가 곧게 오르내린다
  const ringAt = (y0: number, y1: number, mat: THREE.Material, name: string): THREE.Mesh => {
    const geo = lathe(tubeProfile(0.022, 0.05, y0, y1, 0.005), 32);
    geo.translate(K.ROD_X, 0, 0);
    return named(mesh(geo, mat), name);
  };
  g.add(ringAt(0.7, 0.765, matDark, 'guideLow'), ringAt(1.38, 1.44, matDark, 'guideUp'));
  const armX0 = CX - BR + 0.012;
  g.add(named(mesh(plateY(roundedRect(armX0, -0.03, K.ROD_X - 0.045, 0.03, 0.006), 1.395, 1.425), matDark), 'guideArm'));

  // 경첩 받이(통 뒤 귀 둘) · 핀
  const [HX, HY] = K.HINGE;
  const earShape = shapeFrom([
    [CX - BR + 0.012, 1.6], [CX - BR + 0.012, 1.688], [CX - BR - 0.012, 1.69], [CX - BR - 0.012, 1.73], [HX + 0.032, 1.74], [HX + 0.032, HY + 0.008],
    [HX + 0.014, HY + 0.032], [HX - 0.014, HY + 0.032], [HX - 0.032, HY + 0.008], [HX - 0.032, 1.7]
  ]);
  earShape.holes.push(circlePath(HX, HY, 0.02));
  // 앞쪽(z > 0) 귀와 핀 머리는 자른 단계에서 벽과 함께 없어진다
  g.add(named(mesh(plateZ(earShape, -0.14, -0.1), matBase), 'hingeEarR'));
  fullG.add(named(mesh(plateZ(earShape, 0.1, 0.14), matBase), 'hingeEarL'));
  fullG.add(named(mesh(merge([pinZ(0.018, -0.165, 0.165, HX, HY), pinZ(0.03, 0.14, 0.17, HX, HY), pinZ(0.03, -0.17, -0.14, HX, HY)]), matDark), 'hingePin'));
  cutG.add(named(mesh(merge([pinZ(0.018, -0.165, 0, HX, HY), pinZ(0.03, -0.17, -0.14, HX, HY)]), matDark), 'hingePinC'));

  // 발판 받침: 받침 테 앞 홈 속의 바닥판 + 귀 둘 + 머리 달린 핀
  const [PX, PY] = K.P;
  const pEar = shapeFrom([[PX - 0.05, 0.204], [PX + 0.05, 0.204],[PX + 0.042, PY + 0.012], [PX + 0.022, PY + 0.04], [PX - 0.022, PY + 0.04], [PX - 0.042, PY + 0.012]]);
  pEar.holes.push(circlePath(PX, PY, 0.015));
  // 받침 테 홈의 양 끝 면(방사 방향)에 꼭 맞는 사다리꼴 바닥판
  const zAt = (x: number): number => (x - CX) * Math.tan(notch) - 0.003;
  const s0 = PX - 0.075;
  const s1 = PX + 0.055;
  const seat = plateY(shapeFrom([[s0, -zAt(s0)], [s1, -zAt(s1)], [s1, zAt(s1)], [s0, zAt(s0)]]), 0.18, 0.205, 0.003);
  g.add(named(mesh(merge([plateZ(pEar, 0.062, 0.094), plateZ(pEar, -0.094, -0.062)]), matBase), 'pedalEars'));
  g.add(named(mesh(seat, matBase), 'pedalSeat'));
  g.add(named(mesh(merge([pinZ(0.0145, -0.11, 0.11, PX, PY), pinZ(0.027, 0.094, 0.115, PX, PY), pinZ(0.027, -0.115, -0.094, PX, PY)]), matDark), 'pedalPin'));

  // ───────────── 발판 지레(받침점 P 둘레로 돈다): 긴 지렛대 + 넓은 발판 ─────────────
  const pedalG = named(new THREE.Group(), 'pedalG');
  pedalG.position.set(PX, PY, 0);
  g.add(pedalG);
  const barShape = stadiumShape(-K.TAIL, 0, 0.11, 0, 0.022);
  barShape.holes.push(circlePath(0, 0, 0.016), circlePath(-K.TAIL, 0, 0.012));
  pedalG.add(named(mesh(plateZ(barShape, -0.02, 0.02), matPedal), 'pedal'));
  const E = K.PAD_END;
  const padShape = shapeFrom([[0.085, -0.035], [0.14, -0.165], [E - 0.03, -0.19], [E, -0.16], [E, 0.16], [E - 0.03, 0.19], [0.14, 0.165], [0.085, 0.035]]);
  pedalG.add(named(mesh(plateY(padShape, -K.PLATE_HALF, K.PLATE_HALF, 0.007), matPedal), 'pedalPad'));
  const ribs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const x = 0.15 + i * 0.045;
    ribs.push(plateY(roundedRect(x, -0.165, x + 0.022, 0.165, 0.009), K.PLATE_HALF - 0.002, K.RIB_TOP, 0.003));
  }
  pedalG.add(named(mesh(merge(ribs), matGrip), 'pedalRibs'));
  pedalG.add(named(mesh(pinZ(0.011, -0.04, 0.04, -K.TAIL, 0), matDark), 'tailPin'));
  const footG = makeShoe();
  g.add(footG);

  // ───────────── 연결대(꼬리 끝 핀 ↔ 밀대 아래 핀) ─────────────
  const linkShape = stadiumShape(0, 0, 0, K.LINK_L, 0.022);
  linkShape.holes.push(circlePath(0, 0, 0.012), circlePath(0, K.LINK_L, 0.012));
  const linkM = named(mesh(merge([plateZ(linkShape, 0.022, 0.034), plateZ(linkShape, -0.034, -0.022)]), matLink), 'link');
  g.add(linkM);

  // ───────────── 밀대 + 가로 롤러(원점 = 아래 핀) ─────────────
  const rodM = named(new THREE.Group(), 'rodG');
  g.add(rodM);
  // 아래 눈은 짧게 — 끝까지 밟아도 바닥 부싱(y 0.70)에 닿지 않는다
  const eye = stadiumShape(0, 0, 0, 0.012, 0.022);
  eye.holes.push(circlePath(0, 0, 0.012));
  const shaft = lathe(rodProfile(K.ROD_R, 0.02, K.ROD_LEN - 0.07, 0.004, 0.004), 24);
  const yoke = plateZ(roundedRect(-0.022, K.ROD_LEN - 0.085, 0.022, K.ROD_LEN - 0.04, 0.008), -0.032, 0.032);
  const prong = stadiumShape(0, K.ROD_LEN - 0.065, 0, K.ROD_LEN, 0.012);
  rodM.add(named(mesh(merge([plateZ(eye, -0.02, 0.02), shaft, yoke, plateZ(prong, 0.022, 0.032), plateZ(prong, -0.032, -0.022)]), matRod), 'rod'));
  rodM.add(named(mesh(pinZ(0.011, -0.04, 0.04), matDark), 'rodPin'));
  const rollerGeo = lathe(tubeProfile(0.01, K.ROLLER_R, -0.02, 0.02, 0.004), 40);
  rollerGeo.rotateX(Math.PI / 2);
  rollerGeo.translate(0, K.ROD_LEN, 0);
  rodM.add(named(mesh(rollerGeo, matBase), 'rodRoller'));
  rodM.add(named(mesh(pinZ(0.01, -0.036, 0.036, 0, K.ROD_LEN), matDark), 'rollerPin'));

  // ───────────── 뚜껑 묶음(경첩 H 둘레 rotation.z = φ): 둥근 돔 + 검은 테 + 속판 ─────────────
  const LC = CX - HX; // 경첩에서 뚜껑 중심까지
  const skirtProf: V2[] = [[BR - 0.012, -0.035], [BR + 0.022, -0.035], [BR + 0.03, -0.022], [BR + 0.03, 0.012], [BR + 0.018, 0.026], [BR - 0.012, 0.026], [BR - 0.012, -0.035]];
  const domeProf: V2[] = [
    [BR + 0.016, 0.026], [BR - 0.01, 0.052], [BR - 0.07, 0.078], [0.44, 0.112], [0.3, 0.137], [0.15, 0.152], [0, 0.157],
    [0, 0.143], [0.15, 0.138], [0.3, 0.123], [0.44, 0.098], [BR - 0.076, 0.063], [BR - 0.02, 0.038], [BR - 0.012, 0.026], [BR + 0.016, 0.026]
  ];
  const linerProf: V2[] = [[0, -K.UNDER], [BR - 0.04, -K.UNDER], [BR - 0.012, -0.012], [BR - 0.012, -0.004], [0, -0.004], [0, -K.UNDER]];
  const socketShape = roundedRect(0.15, -0.078, 0.33, -K.UNDER + 0.004, 0.012);
  /** 경첩 통(축 z) */
  const knuckle = (z0: number, z1: number): THREE.BufferGeometry => {
    const g = lathe(tubeProfile(0.019, 0.034, z0, z1, 0.004), 40);
    g.rotateX(Math.PI / 2);
    return g;
  };
  const lipShape = roundedRect(LC + BR + 0.005, -0.028, LC + BR + 0.075, 0.004, 0.012);
  const mkLid = (full: boolean): THREE.Group => {
    const grp = named(new THREE.Group(), full ? 'lidG' : 'lidGC');
    grp.position.set(HX, HY, 0);
    const parts: [V2[], THREE.Material, string][] = [[domeProf, matBin, 'lid'], [skirtProf, matBase, 'lidRim'], [linerProf, matLiner, 'lidLiner']];
    for (const [prof, mat, name] of parts) grp.add(full ? rev(prof, LC, mat, name) : halfRev(prof, LC, mat, matCut, `${name}C`));
    const z1 = full ? 0.096 : 0;
    grp.add(named(mesh(merge([knuckle(-0.096, z1), plateZ(shapeFrom([[0.02, -0.012], [0.085, -0.028], [0.085, 0.018], [0.02, 0.02]]), -0.096, z1)]), matBase), full ? 'lidHinge' : 'lidHingeC'));
    grp.add(named(mesh(plateZ(lipShape, full ? -0.11 : -0.11, full ? 0.11 : 0, 0.006), matBase), full ? 'lidHandle' : 'lidHandleC'));
    // 받이 통: 속판 아래의 두 가장자리 사이(홈)로 롤러가 오간다
    const rails = full ? [plateZ(socketShape, 0.036, 0.056), plateZ(socketShape, -0.056, -0.036)] : [plateZ(socketShape, -0.056, -0.036)];
    grp.add(named(mesh(merge(rails), matDark), full ? 'socket' : 'socketC'));
    (full ? fullG : cutG).add(grp);
    return grp;
  };
  const lidG = mkLid(true);
  const lidGC = mkLid(false);

  // ───────────── 거리 막대(2 단계) ─────────────
  const barO = makeBar(paint(0xf08c1e), 0.66, 0.17);
  const barB = makeBar(paint(0x2f7fd8), 0.82, 0.17); // 꼬리 끝·연결대 최고 0.68 위
  const barsG = named(new THREE.Group(), 'bars');
  barsG.add(barO, barB);
  g.add(barsG);

  // ───────────── 힘 화살표 ─────────────
  const pushArrow = makeArrow('pushArrow', 0x7a4fd0, -1); // 발이 밟는 힘
  const liftArrow = makeArrow('liftArrowUp', 0x2fae5a, 1); // 밀대가 올리는 힘
  const weightArrow = makeArrow('weightArrow', 0xe03a2e, -1); // 뚜껑 무게
  g.add(pushArrow, liftArrow, weightArrow);

  // ───────────── 지시선 끝 표식 ─────────────
  const at = (r: number, deg: number): [number, number] => [CX + r * Math.cos(deg * DEG), r * Math.sin(deg * DEG)];
  const [bx, bz] = at(BR, 48);
  const tLid0 = addTip('t_lid0', lidG, LC + 0.12, 0.158, 0.12);
  const tLid1 = addTip('t_lid1', lidGC, LC + 0.1, 0.156, -0.02);
  const tBody0 = addTip('t_body0', g, bx, 1.15, bz);
  const tToe0 = addTip('t_toe0', pedalG, 0.25, 0.018, 0.176);
  const tToe2 = addTip('t_toe2', pedalG, 0.305, 0.016, 0.184);
  const tRod1 = addTip('t_rod1', rodM, 0, 0.62, 0.022);
  const tRod2 = addTip('t_rod2', rodM, 0, 0.56, 0.022);
  const tLink1 = addTip('t_link1', linkM, 0, K.LINK_L / 2, 0.036);
  const tTail1 = addTip('t_tail1', pedalG, -0.62, 0.022, 0.02);
  const tTail2 = addTip('t_tail2', pedalG, -K.TAIL, -0.012, 0.042);
  const tSocket1 = addTip('t_socket1', lidGC, 0.17, -0.07, -0.036);
  const tPinStill = addTip('t_pinStill', g, HX, HY, 0.17);
  const tPivotStill = addTip('t_pivotStill', g, PX, PY, 0.132);
  tPinStill.userData.leaderStill = true;
  tPivotStill.userData.leaderStill = true;

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '뚜껑', target: tLid0, k: 0.62, x: 0.35, y: 2.3, z: 0.3 },
    { st: 0, text: '통 몸통', target: tBody0, k: 0.62, x: 0.65, y: 1.35, z: 0.5 },
    { st: 0, text: '발판', target: tToe0, k: 0.62, x: 0.95, y: 0.24, z: 0.6 },
    { st: 0, text: '경첩 핀', target: tPinStill, k: 0.62, x: -1.45, y: 2.05, z: 0.3 },
    { st: 1, text: '밀대', target: tRod1, k: 0.54, x: -0.4, y: 1.18, z: 0.2 },
    { st: 1, text: '연결대', target: tLink1, k: 0.54, x: -1.35, y: 0.82, z: 0.4 },
    { st: 1, text: '지레 꼬리', target: tTail1, k: 0.54, x: -0.5, y: 0.1, z: 0.7 },
    { st: 1, text: '받이 통', target: tSocket1, k: 0.54, x: -1.35, y: 1.95, z: 0.2 },
    { st: 1, text: '뚜껑', target: tLid1, k: 0.54, x: 0.3, y: 2.25, z: 0.2 },
    { st: 1, text: '발판 받침점', target: tPivotStill, k: 0.54, x: 0.5, y: 0.08, z: 0.75 },
    { st: 2, text: '발끝(디딘 곳)', target: tToe2, k: 0.46, x: 1.0, y: 0.08, z: 0.55 },
    { st: 2, text: '발판 받침점', target: tPivotStill, k: 0.46, x: 0.02, y: 0.08, z: 0.65 },
    { st: 2, text: '지레 꼬리 끝', target: tTail2, k: 0.46, x: -0.85, y: 0.08, z: 0.6 },
    { st: 2, text: '연결대', target: tLink1, k: 0.46, x: -1.2, y: 0.66, z: 0.3 },
    { st: 2, text: '밀대', target: tRod2, k: 0.46, x: -1.15, y: 1.1, z: 0.3 },
    { st: 2, text: '주황: 받침점→발끝', target: null, k: 0.44, x: 0.45, y: 1.17, z: 0.17 },
    { st: 2, text: '파랑: 받침점→꼬리 끝', target: null, k: 0.44, x: -0.25, y: 1.0, z: 0.17 }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader151');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = named(new THREE.Group(), `label_${d.st}_${d.text}`);
    const sp = tag(d.text, v3(0, 0, 0));
    w.add(leaderTo(sp, d.target ?? noLeader));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let press = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    u: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curU = 0;

  const apply = (): void => {
    let u: number;
    if (manual) {
      u = press / 100;
    } else if (blend === null) {
      u = K.uAt(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        u = K.uAt(tm);
      } else {
        u = K.uAt(tm) + (blend.u - K.uAt(tm)) * (1 - k);
      }
    }
    curU = u;
    const pose = K.poseOf(u);

    // 발: 조작 중에는 밟기가 0 보다 크면 닿아 있고 0 이면 떠 있다. 자동은 시간표를 따른다.
    let foot: K.Foot = K.footAt(tm);
    if (manual) {
      foot = press > 0 ? { gap: 0, angle: pose.alpha } : { gap: 0.2, angle: 0 };
    } else if (blend !== null) {
      // 조작에서 자동으로 이어질 때: 닿아야 하는 때에는 발판을 따라가고, 떠 있을 때도 발판보다 아래로 기울지 않는다
      const k = K.smooth((tm - blend.t0) / 0.6);
      const gap = foot.gap * k + (blend.u > 0 ? 0 : 0.2) * (1 - k);
      foot = { gap, angle: foot.gap === 0 ? pose.alpha : Math.max(foot.angle, pose.alpha) };
    }
    footG.position.set(PX, PY + foot.gap, 0);
    footG.rotation.z = foot.angle;

    pedalG.rotation.z = pose.alpha;
    linkM.position.set(pose.tail[0], pose.tail[1], 0);
    linkM.rotation.z = pose.linkAngle;
    rodM.position.set(K.ROD_X, pose.pinY, 0);
    lidG.rotation.z = pose.phi;
    lidGC.rotation.z = pose.phi;

    // 힘 화살표
    pushArrow.visible = u > 0.02 && foot.gap < 0.002; // 발을 떼면 미는 힘도 없다
    if (pushArrow.visible) {
      const len = 0.14 + 0.22 * u;
      setArrow(pushArrow, len);
      pushArrow.position.set(pose.toe[0], pose.toe[1] + 0.15 + len, 0); // 화살촉은 신발 위
    }
    liftArrow.visible = stage >= 1 && pose.rise > 0.002 && foot.gap < 0.002;
    if (liftArrow.visible) {
      const len = 0.12 + (0.24 * pose.rise) / K.RISE_MAX;
      setArrow(liftArrow, len);
      liftArrow.position.set(K.ROD_X + 0.11, pose.rollerY - len, 0.06);
    }
    const phiDeg = pose.phi / K.DEG;
    weightArrow.visible = phiDeg > 1 && stage < 2; // 지레 비 단계는 뚜껑이 화면 밖이라 화살표만 잘려 남는다
    if (weightArrow.visible) {
      const len = 0.18 + (0.1 * phiDeg) / 55.7;
      setArrow(weightArrow, len);
      const c = Math.cos(pose.phi);
      const s = Math.sin(pose.phi);
      const lx = CX - K.HINGE[0];
      weightArrow.position.set(K.HINGE[0] + lx * c - 0.06 * s, K.HINGE[1] + lx * s + 0.06 * c, 0);
    }

    // 거리 막대(2 단계): 받침점 → 발끝 / 받침점 → 꼬리 끝
    barsG.visible = stage === 2;
    if (stage === 2) {
      setBar(barO, K.P[0], pose.toe[0]);
      setBar(barB, pose.tail[0], K.P[0]);
    }

    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    fullG.visible = stage === 0;
    cutG.visible = stage >= 1;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const pose = K.poseOf(curU);
    const out: MovementNote[] = [];
    out.push({ label: '밟기', value: `${Math.round(curU * 100)}%` });
    out.push({ label: '발판 각', value: `${(-pose.alpha / K.DEG).toFixed(1)}°` });
    out.push({ label: '뚜껑 열림', value: `${Math.abs(pose.phi / K.DEG).toFixed(1)}°` });
    out.push({ label: '밀대 오름(모형)', value: Math.abs(pose.rise).toFixed(2) });
    out.push({ label: '지레 비(꼬리:발끝)', value: '3.6:1' });
    const principle = [
      '발판 지레의 꼬리가 발끝보다 3.6배 멀어서, 조금 밟아도 꼬리 끝이 크게 올라가요.',
      '꼬리 끝이 연결대를 밀면 밀대가 올라가 뚜껑 받이 통을 떠받쳐요. 뚜껑은 뒤 경첩을 축으로 열려요.',
      '받침점에서 먼 쪽이 더 많이 움직이는 지레라서, 발끝 1 내려가면 꼬리 끝은 3.6 올라가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '발판 지레와 연결대는 통 바닥 아래에 숨어 있어요. 속 보기 단계에서 잘라 보면 보여요.' });
    out.push({ label: '메모', value: '밀대 끝의 가로 롤러가 받이 통 홈을 미끄러지며 밀어요. 실제 제품도 밀대 끝이 홈에서 미끄러져요.' });
    out.push({ label: '메모', value: '발판 각·뚜껑 각·빠르기는 보기 좋게 크게 그렸어요. 뚜껑이 최대 55.7° 까지 열리는 것도 이 모형의 값이에요.' });
    out.push({ label: '메모', value: '연한 살구색 면은 1·2단계에서 통을 앞쪽 반을 잘라 본 잘린 면이에요. 실제 물건에는 없어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '발판을 밟으면 통 속 밀대가 뚜껑을 밀어 올려요. 발판을 떼면 뚜껑이 저절로 내려와요.', view: { pos: [2.04, 2.5, 3.28], target: [0.02, 1.28, 0] } },
      { id: 'inside', label: '속 보기', hint: '반으로 잘라 본 통: 꼬리 끝이 연결대를 밀면 밀대가 올라가 뚜껑 받이 통을 떠받쳐요.', view: { pos: [1.55, 2.4, 4.35], target: [-0.12, 1.28, 0] } },
      { id: 'lever', label: '지레 비', hint: '파랑 막대(꼬리)가 주황(발끝)의 약 3.6배예요. 같이 기울어도 꼬리 끝이 3.6배 크게 움직여요.', view: { pos: [0.75, 1.4, 3.75], target: [-0.12, 0.7, 0] } }
    ],
    setStage,
    controls: [{ id: 'press', label: '밟기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '살짝', values: { press: 35 } },
      { label: '끝까지', values: { press: 100 } },
      { label: '놓기', values: { press: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'press') return;
      manual = true;
      blend = null;
      press = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: press / 100, t0: tm };
        manual = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: { pos: [2.04, 2.5, 3.28], target: [0.02, 1.28, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
