// 153 딩동 초인종 — 전자석이 쇠막대를 당겨 짧은 판을 치고, 용수철이 되돌려 긴 판을 친다.
// 설계표 docs/modern100-sheets/153.md · 식은 kit/k153.ts. 자동 T = 6초, 조작 단추는 모든 단계에서 된다.
// 모양: 벽의 챠임 상자 + 마디에서 받친 세로 쇠판 둘 + 감개틀에 구리선을 여러 겹 감은 전자석 + 단추 + 건전지(닫힌 회로).
// 소리: 짧은 판 mdPluck(1310) · 긴 판 mdPluck(870), 세기 0.15.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, brass, chrome, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import { mdPluck } from '../sound';
import type { ModernModel } from '../types';
import * as K from '../kit/k153';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CUT = 0xf2c79b;
const MID = -0.26; // 단추~챠임 전체의 가운데 x
const DROP = 0.3; // 벽 토막이 높아지지 않게 초인종 전체를 내린 높이(식·부품 좌표는 그대로 쓴다)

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

/** 힘 화살표(+Y 로 만들고 돌려 쓴다) */
function makeArrow(name: string, color: number): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = named(mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 12), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.04, 1, 20), m), `${name}Head`);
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
  const h = Math.min(0.08, Math.max(0.02, 0.5 * len));
  const s = Math.max(0.001, len - h);
  const shaft = grp.children[0] as THREE.Mesh;
  const head = grp.children[1] as THREE.Mesh;
  shaft.scale.set(1, s, 1);
  shaft.position.y = s / 2;
  head.scale.set(1, h, 1);
  head.position.y = s + h / 2;
}

/** xy 윤곽을 z0~z1 판으로 */
function slabZ(shape: THREE.Shape, z0: number, z1: number, c = 0.004): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, 20);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** (z, y) 윤곽을 x0~x1 판으로. 윤곽의 x = 세계 z */
function slabX(shape: THREE.Shape, x0: number, x1: number, c = 0.004): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, c, 24);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** (r, x) 단면을 x 축(y = cy, z = cz) 둘레로 돌린 회전체 */
function latheX(profile: V2[], cy: number, cz = 0, segs = 40, phi = Math.PI * 2): THREE.BufferGeometry {
  const g = lathe(profile, segs, 0, phi);
  g.rotateZ(-Math.PI / 2); // y → +x
  g.translate(0, cy, cz);
  return g;
}

/** (r, z) 단면을 z 축((x, y) 지나는) 둘레로 돌린 회전체 */
function latheZ(profile: V2[], x: number, y: number, segs = 40): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateX(Math.PI / 2); // y → +z
  g.translate(x, y, 0);
  return g;
}

/** 앞을 보는 둥근 머리 나사(홈은 따로) */
function screwHead(x: number, y: number, z: number, r: number): THREE.BufferGeometry {
  return latheZ([[0, z], [r, z], [r, z + r * 0.25], [r * 0.8, z + r * 0.55], [r * 0.4, z + r * 0.7], [0, z + r * 0.72]], x, y, 24);
}
function screwSlot(x: number, y: number, z: number, r: number): THREE.BufferGeometry {
  return slabZ(roundedRect(x - r * 0.75, y - r * 0.14, x + r * 0.75, y + r * 0.14, r * 0.1), z + r * 0.6, z + r * 0.78, 0);
}

type P3 = [number, number, number];
const curveOf = (pts: P3[]): THREE.CatmullRomCurve3 => new THREE.CatmullRomCurve3(pts.map((p) => v3(...p)), false, 'catmullrom', 0.08);
const tube = (pts: P3[], r: number): THREE.BufferGeometry => new THREE.TubeGeometry(curveOf(pts), 160, r, 10, false);

export default function buildD153(): ModernModel {
  const g = new THREE.Group();
  // 받침: 바닥판 하나 + 초인종이 붙는 작은 벽 토막(1~150번 형식)
  const stand = floorStand(2.5, 1.0);
  stand.position.x = MID;
  const wallPiece = slabZ(roundedRect(MID - 1.09, 0.18, MID + 1.09, 2.27, 0.015), -0.42, -0.3, 0.012);
  const wallBlock = named(mesh(wallPiece, paint(0xc6ccc6, { roughness: 0.85, metalness: 0 })), 'wallBlock');
  g.add(stand, wallBlock);

  // ───────────── 재질 ─────────────
  const matBase = paint(0x7d93a5, { roughness: 0.6, metalness: 0 });
  const matCover = paint(0xeee6d3, { roughness: 0.38, metalness: 0 });
  const matCut = paint(CUT, { roughness: 0.7, metalness: 0 });
  const matDark = plastic(0x2a2f36);
  const matBar = aluminum({ color: 0xe3e8ec, roughness: 0.28 });
  const matPost = plastic(0x35404a);
  const matPin = chrome({ roughness: 0.2 });
  const matGrommet = rubber();
  // 구리 에나멜선: 밝은 구리색에 하이라이트 띠
  const matCoilWire = steel({ color: 0xe8823a, roughness: 0.26, metalness: 0.85 });
  const matCoilDeep = paint(0x7a3a16, { roughness: 0.6, metalness: 0 });
  const matBobbin = plastic(0x1e2126, { roughness: 0.35 });
  const matYoke = steel({ color: 0x8b96a1, roughness: 0.42 });
  const matRod = darkSteel({ color: 0x66727e, roughness: 0.3 });
  const matCore = steel({ color: 0xc4ccd4, roughness: 0.22 });
  const matTip = plastic(0xf4f1e8, { roughness: 0.35 });
  const matBrass = brass();
  const matCap = paint(0xd8503f, { roughness: 0.3, metalness: 0 });
  const matWireRed = plastic(0xc9342c, { roughness: 0.45 });
  const matWireBlack = plastic(0x23272e, { roughness: 0.45 });

  // ───────────── 바탕판(벽에 붙는 등판) ─────────────
  const BZ = -0.24; // 바탕판 앞면
  const board = named(mesh(slabZ(roundedRect(-0.7, 0.84, 0.7, 2.36, 0.1), -0.3, BZ, 0.014), matBase), 'board');
  const corners: V2[] = [[-0.62, 2.28], [0.62, 2.28], [-0.62, 0.92], [0.62, 0.92]];
  const boardScrews = named(mesh(merge(corners.map(([x, y]) => screwHead(x, y, BZ, 0.028))), matPin), 'boardScrews');
  const boardSlots = named(mesh(merge(corners.map(([x, y]) => screwSlot(x, y, BZ, 0.028))), matDark), 'boardSlots');
  g.add(board, boardScrews, boardSlots);

  // ───────────── 덮개(겉모습 단계: 앞면 가운데를 잘라 속이 보이게) ─────────────
  const cover = named(new THREE.Group(), 'cover');
  const OUT = [-0.76, 0.78, 0.76, 2.42] as const;
  const WIN = [-0.635, 0.875, 0.635, 2.325] as const;
  const rr = (b: readonly [number, number, number, number], d: number, r: number): THREE.Shape =>
    roundedRect(b[0] + d, b[1] + d, b[2] - d, b[3] - d, r);
  const ring = (outer: THREE.Shape, inner: THREE.Shape): THREE.Shape => {
    outer.holes.push(new THREE.Path(inner.getPoints(12).reverse()));
    return outer;
  };
  const wall = named(mesh(slabZ(ring(rr(OUT, 0, 0.17), rr(OUT, 0.03, 0.14)), -0.3, 0.19, 0.006), matCover), 'coverWall');
  const face = named(mesh(slabZ(ring(rr(OUT, 0, 0.17), rr(WIN, 0, 0.1)), 0.19, 0.23, 0.014), matCover), 'coverFace');
  const cutEdge = named(mesh(slabZ(ring(rr(WIN, 0, 0.1), rr(WIN, 0.012, 0.09)), 0.191, 0.226, 0), matCut), 'coverCut');
  // 소리 나는 틈(덮개 앞면 양옆 테두리)
  const slits: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const y = 1.33 + i * 0.07;
    for (const [x0, x1] of [[-0.735, -0.66], [0.66, 0.735]] as const) slits.push(slabZ(roundedRect(x0, y, x1, y + 0.026, 0.012), 0.224, 0.233, 0));
  }
  cover.add(wall, face, cutEdge, named(mesh(merge(slits), matDark), 'coverSlits'));
  g.add(cover);

  // ───────────── 쇠판 둘(넓은 면이 쇠막대를 향한 세로 판, 마디에서 받침) ─────────────
  const barShape = (len: number): THREE.Shape => {
    const s = roundedRect(-K.BAR_W / 2, K.CY - len / 2, K.BAR_W / 2, K.CY + len / 2, 0.022);
    for (const sg of [-1, 1]) s.holes.push(circlePath(0, K.CY + sg * len * (0.5 - K.NODE), 0.024));
    return s;
  };
  const barL = named(mesh(slabX(barShape(K.LBAR_H), K.XL - K.BAR_T, K.XL, 0.006), matBar), 'barL');
  const barR = named(mesh(slabX(barShape(K.SBAR_H), K.XR, K.XR + K.BAR_T, 0.006), matBar), 'barR');
  const posts: THREE.BufferGeometry[] = [];
  const pins: THREE.BufferGeometry[] = [];
  const grom: THREE.BufferGeometry[] = [];
  const postScrews: THREE.BufferGeometry[] = [];
  for (const [len, inner, sg] of [[K.LBAR_H, K.XL, -1], [K.SBAR_H, K.XR, 1]] as const) {
    const outer = inner + sg * K.BAR_T; // 치는 면의 반대쪽
    const p0 = outer + sg * 0.02; // 받침 기둥 안쪽 면
    const p1 = p0 + sg * 0.042;
    for (const s2 of [-1, 1]) {
      const y = K.CY + s2 * len * (0.5 - K.NODE);
      // 바탕판에서 나온 받침 기둥((z, y) 윤곽: 뿌리가 넓고 끝이 둥글다)
      const sh = new THREE.Shape();
      sh.moveTo(BZ, y - 0.06);
      sh.lineTo(-0.1, y - 0.036);
      sh.lineTo(0, y - 0.036);
      sh.absarc(0, y, 0.036, -Math.PI / 2, Math.PI / 2, false);
      sh.lineTo(-0.1, y + 0.036);
      sh.lineTo(BZ, y + 0.06);
      sh.closePath();
      posts.push(slabX(sh, Math.min(p0, p1), Math.max(p0, p1), 0.006));
      // 고무 고리(쇠판과 기둥 사이)와 구멍 속 고무
      const a = Math.min(outer, p0);
      grom.push(latheX(tubeProfile(0.011, 0.038, a, a + 0.02, 0.005), y, 0, 28));
      grom.push(latheX(tubeProfile(0.011, 0.0235, Math.min(inner, outer), Math.max(inner, outer), 0.003), y, 0, 28));
      // 핀: 쇠판 구멍을 지나 머리가 치는 면 쪽에 걸린다
      const h = inner - sg * 0.016;
      pins.push(latheX(rodProfile(0.011, Math.min(inner, p1), Math.max(inner, p1), 0.002, 0.002), y, 0, 20));
      pins.push(latheX(rodProfile(0.028, Math.min(h, inner), Math.max(h, inner), 0.006, 0.006), y, 0, 28));
      postScrews.push(latheX(rodProfile(0.02, Math.min(p1, p1 + sg * 0.012), Math.max(p1, p1 + sg * 0.012), 0.005, 0.005), y, 0, 6));
    }
  }
  const grommets = named(mesh(merge(grom), matGrommet), 'grommets');
  g.add(barL, barR, named(mesh(merge(posts), matPost), 'barPosts'), named(mesh(merge(pins), matPin), 'barPins'), grommets, named(mesh(merge(postScrews), matBrass), 'barNuts'));

  // ───────────── 전자석: 감개틀(보빈) + 여러 겹 구리선 ─────────────
  const CL = K.COIL_L;
  const CR = K.COIL_R;
  const FL = 0.03; // 감개틀 끝 테 두께
  const RF = 0.205; // 끝 테 반지름
  const BORE = 0.056; // 쇠막대가 지나는 구멍
  const x0 = CL + FL;
  const x1 = CR - FL;
  const TURNS = 20;
  const WR = (x1 - x0) / TURNS / 2; // 철사 반지름
  const LAYERS = [0.078, 0.095, 0.112, 0.129, 0.146, 0.163];
  const RO = LAYERS[LAYERS.length - 1]!;
  const turnX = (i: number): number => x0 + WR + i * 2 * WR;
  const bobbinProfile: V2[] = [
    [BORE, CL], [RF - 0.006, CL], [RF, CL + 0.006], [RF, x0 - 0.004], [RF - 0.004, x0], [0.068, x0],
    [0.068, x1], [RF - 0.004, x1], [RF, x1 + 0.004], [RF, CR - 0.006], [RF - 0.006, CR], [BORE, CR], [BORE, CL]
  ];
  const deepProfile: V2[] = [[0.068, x0], [RO - 0.006, x0], [RO - 0.006, x1], [0.068, x1], [0.068, x0]];
  const turnGeo = (arc: number): THREE.BufferGeometry => {
    const list: THREE.BufferGeometry[] = [];
    for (let i = 0; i < TURNS; i++) {
      const t = new THREE.TorusGeometry(RO, WR * 1.02, 8, 56, arc);
      if (arc < Math.PI * 2) t.rotateZ(Math.PI); // 앞 위 1/4 을 비운다
      t.rotateY(Math.PI / 2);
      t.translate(turnX(i), K.CY, 0);
      list.push(t);
    }
    return merge(list);
  };
  // 통짜(겉모습)
  const coilFull = named(new THREE.Group(), 'coilFull');
  coilFull.add(
    named(mesh(turnGeo(Math.PI * 2), matCoilWire), 'coilWire'),
    named(mesh(latheX(deepProfile, K.CY, 0, 48), matCoilDeep), 'coilDeep'),
    named(mesh(latheX(bobbinProfile, K.CY, 0, 48), matBobbin), 'bobbin')
  );
  // 앞 위 1/4 을 잘라 낸 것(속 보기): 잘린 면에 겹겹이 쌓인 철사 단면이 보인다
  const coilCut = named(new THREE.Group(), 'coilCut');
  const CUTPHI = Math.PI * 1.5;
  coilCut.add(
    named(mesh(turnGeo(CUTPHI), matCoilWire), 'coilWireCut'),
    named(mesh(latheX(deepProfile, K.CY, 0, 48, CUTPHI), matCoilDeep), 'coilDeepCut'),
    named(mesh(latheX(bobbinProfile, K.CY, 0, 48, CUTPHI), matBobbin), 'bobbinCut')
  );
  const section = (profile: V2[]): THREE.BufferGeometry => new THREE.ShapeGeometry(shapeFrom(profile.map(([r, x]) => [x, r] as V2)));
  const matCutBobbin = paint(0xf6dcc0, { roughness: 0.7, metalness: 0 });
  matCutBobbin.side = THREE.DoubleSide;
  matCoilDeep.side = THREE.DoubleSide;
  const dots: THREE.BufferGeometry[] = [];
  for (const [prof, mat, nm, off] of [[deepProfile, matCoilDeep, 'cutDeep', 0.001], [bobbinProfile, matCutBobbin, 'cutBobbin', 0.0015]] as const) {
    const front = section(prof);
    front.translate(0, K.CY, off);
    const top = section(prof);
    top.rotateX(Math.PI / 2); // 모양의 y(반지름) → +z
    top.translate(0, K.CY + off, 0);
    coilCut.add(named(mesh(front, mat), `${nm}Front`), named(mesh(top, mat), `${nm}Top`));
  }
  for (const r of LAYERS) {
    for (let i = 0; i < TURNS; i++) {
      const front = new THREE.CircleGeometry(WR * 0.94, 14);
      front.translate(turnX(i), K.CY + r, 0.003);
      const top = new THREE.CircleGeometry(WR * 0.94, 14);
      top.rotateX(-Math.PI / 2);
      top.translate(turnX(i), K.CY + 0.003, r);
      dots.push(front, top);
    }
  }
  // 잘린 철사 끝: 어느 쪽에서 비춰도 밝은 구리색
  coilCut.add(named(mesh(merge(dots), paint(0xf2a35c, { roughness: 0.55, metalness: 0 })), 'cutStrands'));
  g.add(coilFull, coilCut);
  // 감개틀을 바탕판에 고정하는 쇠 띠(뒤쪽)와 나사
  const yoke: THREE.BufferGeometry[] = [];
  const yokeScrews: THREE.BufferGeometry[] = [];
  const yokeSlots: THREE.BufferGeometry[] = [];
  for (const [a, b] of [[CL, x0], [x1, CR]] as const) {
    yoke.push(slabZ(roundedRect(a, K.CY - 0.29, b, K.CY + 0.29, 0.012), BZ, -0.195, 0.004));
    for (const y of [K.CY - 0.255, K.CY + 0.255]) {
      yokeScrews.push(screwHead((a + b) / 2, y, -0.195, 0.015));
      yokeSlots.push(screwSlot((a + b) / 2, y, -0.195, 0.015));
    }
  }
  g.add(
    named(mesh(merge(yoke), matYoke), 'coilPlates'),
    named(mesh(merge(yokeScrews), matPin), 'yokeScrews'),
    named(mesh(merge(yokeSlots), matDark), 'yokeSlots')
  );

  // ───────────── 쇠막대(움직임: 0 자리 = 왼 촉이 긴 판에 닿음, position.x 로 옮긴다) ─────────────
  const rodG = named(new THREE.Group(), 'rodG');
  const at = (a: number): number => K.XL + a;
  const L = K.ROD_LEN;
  const rod = named(
    mesh(merge([latheX(rodProfile(0.026, at(0.06), at(L - 0.06), 0.003, 0.003), K.CY), latheX(rodProfile(0.082, at(0.135), at(0.162), 0.006, 0.006), K.CY)]), matRod),
    'rod'
  );
  // 전자석이 끌어당기는 굵은 쇠심
  const core = named(mesh(latheX(rodProfile(0.05, at(0.3), at(0.66), 0.012, 0.012), K.CY), matCore), 'rodCore');
  const tips = named(
    mesh(
      merge([
        latheX([[0, at(0)], [0.018, at(0.001)], [0.033, at(0.008)], [0.042, at(0.022)], [0.042, at(0.064)], [0.036, at(0.07)], [0, at(0.07)]], K.CY),
        latheX([[0, at(L - 0.07)], [0.03, at(L - 0.07)], [0.036, at(L - 0.064)], [0.036, at(L - 0.024)], [0.03, at(L - 0.008)], [0.016, at(L - 0.001)], [0, at(L)]], K.CY)
      ]),
      matTip
    ),
    'rodTips'
  );
  rodG.add(rod, core, tips);
  g.add(rodG);

  // ───────────── 용수철(오른 끝은 전자석 왼쪽 틀, 왼 끝은 막대 턱을 따라간다) ─────────────
  const spring = coilSpring('spring', 8, 0.072, 0.0065, 0x2fae5a);
  spring.group.position.set(CL, K.CY, 0);
  spring.group.rotation.y = Math.PI; // 로컬 +x → 세계 −x
  spring.set(K.springLen(K.DX_REST));
  g.add(spring.group);

  // ───────────── 단자대와 코일에서 나온 두 가닥 ─────────────
  const TY = 1.1;
  const TA = -0.06;
  const TB = 0.3;
  const term = named(mesh(slabZ(roundedRect(TA - 0.08, TY - 0.06, TB + 0.08, TY + 0.06, 0.022), BZ, -0.165, 0.008), matBobbin), 'terminal');
  const termScrews = named(mesh(merge([TA, TB].map((x) => screwHead(x, TY, -0.165, 0.036))), matBrass), 'termScrews');
  const termSlots = named(mesh(merge([TA, TB].map((x) => screwSlot(x, TY, -0.165, 0.036))), matDark), 'termSlots');
  // 감김의 두 끝: 감개틀 테 바깥에서 나와 단자 나사로
  const leadA: P3[] = [[x0 + 0.01, K.CY - RO, 0.01], [CL - 0.012, K.CY - 0.235, 0.0], [TA - 0.035, 1.27, -0.08], [TA, TY + 0.025, -0.135]];
  const leadB: P3[] = [[x1 - 0.01, K.CY - RO, 0.01], [CR + 0.012, K.CY - 0.235, 0.0], [TB + 0.035, 1.27, -0.08], [TB, TY + 0.025, -0.135]];
  const leads = named(mesh(merge([tube(leadA, 0.013), tube(leadB, 0.013)]), matCoilWire), 'leads');
  g.add(term, termScrews, termSlots, leads);

  // ───────────── 초인종 단추 ─────────────
  const BX = -1.08;
  const BY = 1.52;
  const button = named(mesh(slabZ(stadiumShape(BX, BY - 0.11, BX, BY + 0.11, 0.13), -0.3, -0.24, 0.018), matBrass), 'button');
  const bezel = named(mesh(latheZ([[0.062, -0.24], [0.1, -0.24], [0.096, -0.215], [0.082, -0.2], [0.066, -0.205], [0.062, -0.24]], BX, BY, 48), matPin), 'bezel');
  const bs: V2[] = [[BX, BY + 0.165], [BX, BY - 0.165]];
  const bScrews = named(mesh(merge(bs.map(([x, y]) => screwHead(x, y, -0.24, 0.028))), matPin), 'buttonScrews');
  const bSlots = named(mesh(merge(bs.map(([x, y]) => screwSlot(x, y, -0.24, 0.028))), matDark), 'buttonSlots');
  const buttonCapG = named(new THREE.Group(), 'buttonCapG');
  const cap = named(mesh(latheZ([[0, -0.25], [0.058, -0.25], [0.058, -0.18], [0.05, -0.166], [0.03, -0.157], [0, -0.154]], BX, BY, 40), matCap), 'buttonCap');
  buttonCapG.add(cap);
  const capRing = named(mesh(new THREE.TorusGeometry(0.108, 0.01, 10, 48), glow(0xff5040, 1.4)), 'capRing');
  capRing.position.set(BX, BY, -0.228);
  capRing.visible = false;
  g.add(button, bezel, bScrews, bSlots, buttonCapG, capRing);

  // ───────────── 건전지 두 개(통) ─────────────
  const holder = named(mesh(slabZ(roundedRect(BX - 0.17, 0.64, BX + 0.17, 1.12, 0.03), -0.3, -0.255, 0.008), matBobbin), 'batteryHolder');
  const cellBody: THREE.BufferGeometry[] = [];
  const cellBand: THREE.BufferGeometry[] = [];
  const cellMetal: THREE.BufferGeometry[] = [];
  const CZ = -0.185;
  for (const [x, up] of [[BX - 0.075, 1], [BX + 0.075, -1]] as const) {
    const body = lathe(rodProfile(0.066, 0.71, 1.04, 0.01, 0.01), 40);
    body.translate(x, 0, CZ);
    cellBody.push(body);
    const band = lathe(rodProfile(0.0675, up > 0 ? 0.95 : 0.75, up > 0 ? 1.0 : 0.8, 0.002, 0.002), 40);
    band.translate(x, 0, CZ);
    cellBand.push(band);
    // 볼록한 +극과 평평한 −극
    const nub = lathe(rodProfile(0.022, up > 0 ? 1.035 : 0.688, up > 0 ? 1.062 : 0.715, 0.004, 0.004), 28);
    nub.translate(x, 0, CZ);
    const flat = lathe(rodProfile(0.052, up > 0 ? 0.695 : 1.035, up > 0 ? 0.715 : 1.055, 0.003, 0.003), 32);
    flat.translate(x, 0, CZ);
    cellMetal.push(nub, flat);
  }
  // 두 건전지를 아래에서 잇는 쇠 띠
  cellMetal.push(slabZ(roundedRect(BX - 0.1, 0.665, BX + 0.1, 0.698, 0.012), -0.255, -0.17, 0.003));
  const cells = named(mesh(merge(cellBody), paint(0x2f7fd8, { roughness: 0.35 })), 'battery');
  g.add(holder, cells, named(mesh(merge(cellBand), paint(0xf08c1e, { roughness: 0.35 })), 'batteryBands'), named(mesh(merge(cellMetal), matPin), 'batteryMetal'));

  // ───────────── 회로: 건전지 → 단추 → 전자석 → 건전지 ─────────────
  const WZ = -0.275;
  // 빨간 선 ①: 왼쪽 건전지 + → 단추
  const wBatBtn: P3[] = [[BX - 0.075, 1.06, CZ], [BX - 0.075, 1.13, -0.22], [BX - 0.055, 1.2, WZ], [BX - 0.05, 1.3, WZ]];
  // 빨간 선 ②: 단추 → 왼쪽 단자
  const wBtnTerm: P3[] = [
    [BX + 0.05, 1.3, WZ], [BX + 0.09, 1.21, WZ], [BX + 0.2, 1.18, WZ], [-0.76, 1.15, WZ], [-0.71, 1.04, -0.22],
    [-0.63, 1.0, -0.215], [-0.3, 1.0, -0.215], [-0.13, 1.03, -0.2], [TA, TY - 0.025, -0.135]
  ];
  // 검은 선: 오른쪽 단자 → 오른쪽 건전지 −(위)
  const wTermBat: P3[] = [
    [TB, TY - 0.025, -0.135], [TB - 0.05, 0.95, -0.2], [0.1, 0.875, -0.215], [-0.62, 0.873, -0.215], [-0.74, 0.88, -0.225],
    [-0.82, 0.93, WZ], [-0.85, 1.06, -0.25], [BX + 0.14, 1.11, -0.21], [BX + 0.075, 1.09, CZ], [BX + 0.075, 1.05, CZ]
  ];
  g.add(
    named(mesh(merge([tube(wBatBtn, 0.015), tube(wBtnTerm, 0.015)]), matWireRed), 'wire'),
    named(mesh(tube(wTermBat, 0.015), matWireBlack), 'wireReturn')
  );
  // 전류를 나타내는 점(건전지 + → 단추 → 코일 → 건전지 −)
  const runs = [curveOf(wBatBtn), curveOf(wBtnTerm), curveOf([...leadA].reverse()), curveOf(leadB), curveOf(wTermBat)];
  const lens = runs.map((c) => c.getLength());
  const total = lens.reduce((a, b) => a + b, 0);
  const NDOT = Math.round(total / 0.13);
  const flow = named(new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 12, 10), glow(0xffd23a, 1.2), NDOT), 'currentDots') as THREE.InstancedMesh;
  flow.frustumCulled = false;
  flow.castShadow = false;
  flow.userData.noAO = true;
  setMM(flow, { kind: 'flow' });
  g.add(flow);
  const m4 = new THREE.Matrix4();
  const pt = new THREE.Vector3();
  const setDots = (phase: number): void => {
    for (let i = 0; i < NDOT; i++) {
      let s = K.mod((i / NDOT) * total + phase, total);
      let j = 0;
      while (j < runs.length - 1 && s > lens[j]!) s -= lens[j++]!;
      runs[j]!.getPointAt(K.clamp(s / lens[j]!, 0, 1), pt);
      m4.makeTranslation(pt.x, pt.y, pt.z + 0.012);
      flow.setMatrixAt(i, m4);
    }
    flow.instanceMatrix.needsUpdate = true;
  };
  setDots(0);

  // ───────────── 소리 물결(친 쇠판 옆) ─────────────
  const matWave = glow(0x1d6fe0, 0.8);
  const makeWaves = (name: string, x: number, sg: number): THREE.Group => {
    const grp = named(new THREE.Group(), name);
    for (let i = 0; i < 3; i++) {
      const arc = new THREE.TorusGeometry(0.07 + i * 0.055, 0.009, 8, 32, Math.PI * 0.6);
      arc.rotateZ(sg > 0 ? -Math.PI * 0.3 : Math.PI * 0.7);
      const me = named(mesh(arc, matWave), `${name}${i}`);
      me.castShadow = false;
      me.userData.noAO = true;
      grp.add(me);
    }
    grp.position.set(x, K.CY + 0.2, 0.09);
    setMM(grp, { kind: 'flow' });
    grp.visible = false;
    g.add(grp);
    return grp;
  };
  const waveR = makeWaves('waveR', K.XR + 0.04, 1);
  const waveL = makeWaves('waveL', K.XL - 0.04, -1);

  // ───────────── 힘 화살표 ─────────────
  const magnetArrow = makeArrow('magnetArrow', 0xe03a2e); // 전자석이 당기는 힘(+x)
  magnetArrow.rotation.z = -Math.PI / 2;
  const springArrow = makeArrow('springArrow', 0x1f9e4a); // 용수철이 되돌리는 힘(−x)
  springArrow.rotation.z = Math.PI / 2;
  const pushArrow = makeArrow('pushArrow', 0x7a4fd0); // 손의 힘: 왼쪽 앞에서 단추로
  const pushDir = v3(0.62, -0.1, -0.78).normalize();
  pushArrow.quaternion.setFromUnitVectors(v3(0, 1, 0), pushDir);
  setArrow(pushArrow, 0.24);
  g.add(magnetArrow, springArrow, pushArrow);

  // ───────────── 지시선 끝 표식 ─────────────
  const tRod1 = addTip('t_rod1', rodG, at(0.035), K.CY + 0.042, 0.01);
  const tSpring1 = addTip('t_spring1', spring.group, 0.1, -0.076, 0);
  const tCoil1 = addTip('t_coil1', g, 0.2, K.CY - 0.12, 0.125);
  const t_barR1 = addTip('t_barR1', g, K.XR, K.CY + 0.4, 0.06);
  const t_barL1 = addTip('t_barL1', g, K.XL, K.CY - 0.5, 0.06);
  const tRod2 = addTip('t_rod2', rodG, at(0.035), K.CY - 0.042, 0.01);
  const t_barR2 = addTip('t_barR2', g, K.XR, K.CY - 0.36, 0.06);
  const tBarRStill = addTip('t_barRStill', g, K.XR + 0.02, K.CY + 0.46, 0.076);
  const tBarLStill = addTip('t_barLStill', g, K.XL - 0.02, K.CY + 0.62, 0.076);
  const tCoilStill = addTip('t_coilStill', g, 0.2, K.CY - 0.11, 0.13);
  const tButtonStill = addTip('t_buttonStill', g, BX, BY + 0.11, -0.24);
  const tBattery = addTip('t_battery', g, BX - 0.075, 0.82, CZ + 0.07);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
    /** 화살표와 함께 보이는 이름표 */
    arrow?: 'mag' | 'spr';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '짧은 쇠판(높은 음)', target: tBarRStill, k: 0.55, x: 0.5, y: 2.54, z: 0.2 },
    { st: 0, text: '긴 쇠판(낮은 음)', target: tBarLStill, k: 0.55, x: -0.45, y: 2.54, z: 0.2 },
    { st: 0, text: '전자석', target: tCoilStill, k: 0.55, x: 0.34, y: 0.68, z: 0.3 },
    { st: 0, text: '초인종 단추', target: tButtonStill, k: 0.55, x: -1.14, y: 1.96, z: 0.1 },
    { st: 0, text: '건전지', target: tBattery, k: 0.55, x: -1.04, y: 0.48, z: 0.2 },
    { st: 1, text: '쇠막대', target: tRod1, k: 0.42, x: -0.3, y: 2.02, z: 0.15 },
    { st: 1, text: '전자석', target: tCoil1, k: 0.42, x: 0.36, y: 1.27, z: 0.25 },
    { st: 1, text: '용수철', target: tSpring1, k: 0.42, x: -0.3, y: 1.27, z: 0.2 },
    { st: 1, text: '짧은 쇠판', target: t_barR1, k: 0.42, x: 0.36, y: 2.2, z: 0.1 },
    { st: 1, text: '긴 쇠판', target: t_barL1, k: 0.42, x: -0.34, y: 0.73, z: 0.2 },
    { st: 2, text: '전자석이 당기는 힘', target: null, k: 0.36, x: 0.24, y: 2.01, z: 0.15, arrow: 'mag' },
    { st: 2, text: '용수철이 되돌리는 힘', target: null, k: 0.36, x: -0.28, y: 1.92, z: 0.15, arrow: 'spr' },
    { st: 2, text: '쇠막대', target: tRod2, k: 0.42, x: -0.34, y: 1.29, z: 0.2 },
    { st: 2, text: '짧은 쇠판(딩)', target: t_barR2, k: 0.36, x: 0.36, y: 0.9, z: 0.2 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader153');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const wp = new THREE.Group();
    wp.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    wp.add(leaderTo(sp, d.target ?? noLeader));
    wp.scale.set(d.k, d.k, 1);
    wp.position.set(d.x, d.y, d.z);
    tagRoot.add(wp);
    wraps.push(wp);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let push = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  /** 자동으로 돌아갈 때 잇기 */
  let blend: { u: number; dx: number; t0: number } | null = null;
  /** 재생 중 단추를 끝까지 누르거나 떼면 쇠막대가 한 번 치고 물러난다 */
  let hit: { from: number; to: number; t0: number } | null = null;
  let curU = 0;
  let curDx = K.DX_REST;
  let pendingDing = false;
  let pendingDong = false;

  /** 친 뒤 지난 시간(초). 물결이 없으면 −1 */
  const since = (): [number, number] => {
    if (manual) {
      if (hit === null) return [-1, -1];
      const a = tm - hit.t0 - 0.28;
      return hit.to > 0 ? [a, -1] : [-1, a];
    }
    const c = K.mod(tm, K.T);
    return [c - K.DING_AT, c - K.DONG_AT];
  };
  const setWave = (w: THREE.Group, a: number): void => {
    w.visible = a >= 0 && a < 1.2;
    for (let i = 0; i < 3; i++) w.children[i]!.visible = a >= i * 0.12 && a < 0.7 + i * 0.2;
  };
  /** 맞은 쇠판의 떨림: 쇠막대 반대쪽으로만 흔들려 박히지 않는다 */
  const shake = (a: number): number => (a >= 0 && a < 1.2 ? 0.012 * Math.exp(-3 * a) * Math.abs(Math.sin(Math.PI * 14 * a)) : 0);

  const apply = (): void => {
    let u: number;
    let dx: number;
    if (manual) {
      u = push / 100;
      dx = K.dxStill(u);
      if (hit !== null) {
        const tau = tm - hit.t0;
        if (stopped() || tau >= 1.5) hit = null;
        else if (tau < 0.28) dx = hit.from + (hit.to - hit.from) * (tau / 0.28) ** 2;
        else if (tau < 0.5) dx = hit.to + (dx - hit.to) * K.smooth((tau - 0.28) / 0.22);
      }
    } else {
      u = K.uAt(tm);
      dx = K.dxAt(tm);
      if (blend !== null) {
        const k = K.smooth((tm - blend.t0) / 0.6);
        if (k >= 1) blend = null;
        else {
          u += (blend.u - u) * (1 - k);
          dx += (blend.dx - dx) * (1 - k);
        }
      }
    }
    curU = u;
    curDx = dx;

    rodG.position.x = dx;
    spring.set(K.springLen(dx));
    buttonCapG.position.z = -0.035 * u;
    capRing.visible = K.onAt(u);
    cover.visible = stage === 0;
    coilFull.visible = stage === 0;
    coilCut.visible = stage !== 0;

    flow.visible = K.onAt(u);
    if (flow.visible) setDots(tm * 0.6);

    const [aDing, aDong] = since();
    setWave(waveR, aDing);
    setWave(waveL, aDong);
    barR.position.x = shake(aDing);
    barL.position.x = -shake(aDong);

    pushArrow.visible = u > 0.05;
    if (pushArrow.visible) {
      // 화살 끝이 눌리는 단추 머리에 닿는다
      pushArrow.position.set(BX, BY, -0.154 - 0.035 * u).addScaledVector(pushDir, -0.24);
    }

    magnetArrow.visible = stage === 2 && K.onAt(u);
    if (magnetArrow.visible) {
      setArrow(magnetArrow, 0.24);
      magnetArrow.position.set(0.14 + dx, K.CY + 0.29, 0.08); // 감김 위, 쇠심에서 +x
    }
    const push01 = (dx - K.DX_REST) / (K.DX_HELD - K.DX_REST); // 용수철이 눌린 정도
    springArrow.visible = stage === 2 && push01 > 0.08;
    if (springArrow.visible) {
      setArrow(springArrow, 0.1 + 0.14 * K.clamp(push01, 0, 1));
      springArrow.position.set(at(0.14) + dx, K.CY + 0.14, 0.08); // 막대 턱 위에서 −x
    }

    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      let vis = d.st === stage;
      if (vis && d.arrow === 'mag') vis = magnetArrow.visible;
      if (vis && d.arrow === 'spr') vis = springArrow.visible;
      wraps[i]!.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // 받침을 뺀 모든 것(부품·화살표·이름표)을 한 그룹에 담아 내린다
  const body = named(new THREE.Group(), 'body');
  body.position.y = -DROP;
  for (const child of [...g.children]) if (child !== stand && child !== wallBlock) body.add(child);
  g.add(body);

  /** 지금 울리는 판: 자동은 친 뒤 1.6초, 조작은 끝까지 누름·뗌 */
  const ringing = (): string => {
    if (manual) return K.onAt(curU) ? '짧은 판(딩)' : '긴 판(동)';
    const c = K.mod(tm, K.T);
    if (c >= K.DING_AT && c < K.DING_AT + 1.6) return '짧은 판(딩)';
    if (c >= K.DONG_AT && c < K.DONG_AT + 1.6) return '긴 판(동)';
    return '—';
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '단추', value: `${Math.round(curU * 100)}%` });
    out.push({ label: '막대 위치(왼쪽=0)', value: curDx.toFixed(3) });
    out.push({ label: '용수철 길이', value: K.springLen(curDx).toFixed(3) });
    out.push({ label: '지금 울리는 판', value: ringing() });
    const principle = [
      '단추를 누르면 전자석이 쇠막대를 당겨 짧은 판을 쳐 높은 음이 나요.',
      '전류가 끊기면 전자석이 힘을 잃고, 용수철이 쇠막대를 밀어 긴 판을 쳐요.',
      '쇠판은 짧을수록 빨리 진동해 높은 음이 나요. 긴 판은 낮은 음이에요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '속이 보이도록 덮개 앞면 가운데를 잘라 냈어요. 실제는 쇠판이 덮개 속에 숨어 있어요.' });
    out.push({ label: '메모', value: '노란 점은 전류예요. 건전지에서 단추와 전자석을 지나 돌아와요.' });
    out.push({ label: '메모', value: '당김과 쇠판 떨림, 소리 물결은 보기 좋게 크게 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '단추를 누르고 있으면 쇠막대가 당겨져 짧은 판이 울려요. 떼면 용수철이 되돌려 긴 판을 쳐요.', view: { pos: [0.1, 1.72, 3.1], target: [-0.27, 1.29, 0] } },
      { id: 'plunger', label: '쇠막대와 자석', hint: '전자석에 전류가 흐르면 쇠막대가 끌려 오른쪽 끝이 짧은 판을 쳐요.', view: { pos: [0.3, 1.82, 2.42], target: [-0.19, 1.23, 0] } },
      { id: 'force', label: '힘과 전류', hint: '전류가 끊기면 용수철이 쇠막대를 밀어 왼쪽 끝이 긴 판을 쳐요. 붉은 화살은 자기력, 초록은 용수철이에요.', view: { pos: [0.18, 1.75, 2.45], target: [-0.2, 1.22, 0] } }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'push', label: '단추', min: 0, max: 100, step: 10, value: 0, unit: '%' }],
    presets: [
      { label: '누르기', values: { push: 100 } },
      { label: '놓기', values: { push: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'push') return;
      const next = Math.max(0, Math.min(100, v));
      const wasOn = K.onAt(manual ? push / 100 : curU);
      const isOn = K.onAt(next / 100);
      // 접점이 새로 닿거나 떨어질 때만 막대가 움직여 친다. 상태가 같으면 치던 움직임을 그대로 둔다
      if (stopped()) hit = null;
      else if (isOn !== wasOn) hit = { from: curDx, to: isOn ? K.STROKE : 0, t0: tm };
      manual = true;
      blend = null;
      push = next;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      blend = stopped() ? null : { u: curU, dx: curDx, t0: tm };
      manual = false;
      hit = null;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const prev = tm;
      tm += dt * speed;
      apply();
      // 소리: 자동 재생에서 막대가 판에 닿는 순간
      if (!manual && blend === null && speed > 0) {
        const passed = (atT: number): boolean => Math.floor((tm - atT) / K.T) > Math.floor((prev - atT) / K.T);
        if (passed(K.DING_AT)) pendingDing = true;
        if (passed(K.DONG_AT)) pendingDong = true;
      }
      // 재생 중 조작으로 친 순간
      if (manual && hit !== null && speed > 0 && prev - hit.t0 < 0.28 && tm - hit.t0 >= 0.28) {
        if (hit.to > 0) pendingDing = true;
        else pendingDong = true;
      }
      if (pendingDing) {
        pendingDing = false;
        mdPluck(K.DING_F, 0.15);
      } else if (pendingDong) {
        pendingDong = false;
        mdPluck(K.DONG_F, 0.15);
      }
    },
    view: { pos: [0.1, 1.72, 3.1], target: [-0.27, 1.29, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
