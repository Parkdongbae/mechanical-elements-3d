// car-chassis 「자동차의 다섯 부분, 자전거의 동력 전달」 — 넓은 네모 받침 위에 뼈대만 남긴 차(섀시)와 자전거를 나란히 놓았다(둘 다 앞이 왼쪽, 힘이 왼쪽에서 오른쪽으로 간다).
// 다섯 부분을 색으로 가른다: 동력 발생 노랑 · 동력 전달 주황 · 조향 초록 · 제동 빨강 · 구동 바퀴 파랑(CHASSIS.colors). 이름표는 늘 붙어 있는 길잡이 그림이다. 값 표 T2-038 ~ T2-044.
// 체험(탭 셋): 「다섯 부분 짝 맞추기」·「힘이 가는 길 잇기」(기관 → 변속기 → 추진축 → 차동 기어 → 구동 바퀴)·「자전거와 견주기」(페달 → 크랭크 → 체인 → 스프로킷 → 뒷바퀴).
//   쉬움: 고른 부분이 깜박이고 칸마다 첫 글자가 보인다. 보통: 깜박임·글자 없음.
//   실패 보기: 조향↔제동 맞바꿈(까닭 글)·그 밖 틀린 짝, 길 순서 틀림, 길이 끊긴 채 힘 보내기, 체인 없이 페달 밟기(페달만 헛돎), 체인까지만 놓고 밟기.
//   「시범 보기」는 없다(힘 보내 보기가 시범을 겸한다). 모형 아래 「차체 씌워 보기」로 겉모양을 씌우고 벗긴다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, infoInto, light, boxPlinth, tagSheet, focusFit, B_COLOR } from '../common';
import { CHASSIS, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type Piece, pc, BOX, BALL, cylZ, cylX, rodP, bakeMesh, bakeGeo, bakeMat, gearPieces, Marker, ensureBCss, tabs, levels, btn, pairGame, orderGame, CYL } from './kit';

const C = CHASSIS;
const COL = C.colors;
const FRAME = 0x3a3d42;
const BLACK = 0x1c1c1e;
const STEEL = 0x9aa0a8;
const BIKE = 0x6d7a8a;

/** 차 모형 단위(받침 위에서 SC 배로 키운다). 앞이 왼쪽(−x), 보는 사람 쪽이 +z */
const SC = 1.38;
const CAR_X = 0.553;
const WR = 0.25;
const XF = -1.5;
const XR = -0.1;
const P_ENGINE: [number, number, number] = [-1.38, 0.62, 0];
const P_TRANS: [number, number, number] = [-0.87, 0.44, 0];
const P_SHAFT: [number, number, number] = [-0.47, 0.36, 0];
const P_DIFF: [number, number, number] = [XR, WR, 0];
const P_WHEEL: [number, number, number] = [XR, WR, 0.5];
const PATH = [P_ENGINE, P_TRANS, P_SHAFT, P_DIFF, P_WHEEL];
/** 짝 맞추기 번호 순서: 동력 발생 · 동력 전달 · 구동 바퀴 · 조향 · 제동(차 모형 단위) */
const SPOT: [number, number, number][] = [P_ENGINE, [-0.62, 0.42, 0], [XR, WR, 0.52], [-0.95, 0.86, 0.22], [XF, WR, 0.47]];
const SPOT_R = [0.3, 0.3, 0.3, 0.17, 0.18];
/** 자전거 부품 자리(자전거 단위: 페달 · 크랭크 · 체인 · 스프로킷 · 뒷바퀴) */
const BIKE_SPOT: [number, number, number][] = [
  [1.35, 0.1, 0.12],
  [1.35, 0.28, 0.1],
  [1.6, 0.27, 0.07],
  [1.85, 0.26, 0.08],
  [1.85, 0.26, 0.0]
];
const BIKE_R = [0.08, 0.1, 0.2, 0.08, 0.3];
const BIKE_SC = 0.76;
const BIKE_X = 0.38;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  // 자전거와 나란히 놓으려고 받침을 넓게(자리 r 2.2 안: 반 너비 2.0 · 반 깊이 0.9 → 모서리 2.19)
  const top = 0.8;
  boxPlinth(c, x, z, 2.0, 0.9, top, true, c.M.glowB);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = new THREE.Group();
  g.position.set(x, top + 0.004, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const TINT = 0xa8a8a8;
  const mat = bakeMat(c, 0.3, 0.6, TINT);
  // 차 모형 묶음(차 단위 → 받침 위 SC 배)
  const cg = new THREE.Group();
  cg.position.x = CAR_X;
  cg.scale.setScalar(SC);
  g.add(cg);
  const DARK = 0x55504a;
  const LIGHT_Y = 0xf6e3a0;
  const LIGHT_O = 0xf4c08e;

  // ── 뼈대와 다섯 부분(움직이지 않는 것) ──
  const st: Piece[] = [];
  // 뼈대: 긴 옆 틀 둘 + 가로 틀 넷
  for (const zz of [-0.3, 0.3]) st.push(pc(BOX(2.0, 0.05, 0.04), FRAME, -0.85, 0.3, zz));
  for (const xx of [-1.78, -1.18, -0.62, 0.08]) st.push(pc(BOX(0.04, 0.04, 0.6), FRAME, xx, 0.3, 0));
  // 동력 발생(노랑): 기관 몸통 + 선 실린더 넷 + 실린더 머리 덮개 + 점화 플러그 + 앞 풀리 + 기름통 + 앞 식힘판(라디에이터)
  st.push(pc(BOX(0.46, 0.2, 0.28), COL.engine, -1.38, 0.44, 0));
  st.push(pc(BOX(0.36, 0.06, 0.22), DARK, -1.38, 0.31, 0));
  for (let k = 0; k < 4; k++) {
    const cx = -1.55 + k * 0.113;
    st.push(pc(CYL(0.05, 0.16, 16), LIGHT_Y, cx, 0.62, 0));
    st.push(pc(CYL(0.012, 0.05, 6), 0xeeeeee, cx, 0.75, 0.07));
  }
  st.push(pc(BOX(0.46, 0.045, 0.16), COL.engine, -1.38, 0.72, -0.03));
  st.push(cylX(0.07, 0.03, DARK, -1.63, 0.4, 0, 18));
  st.push(pc(BOX(0.04, 0.3, 0.42), COL.engine, -1.8, 0.48, 0));
  for (let k = 0; k < 6; k++) st.push(pc(BOX(0.046, 0.012, 0.4), DARK, -1.8, 0.37 + k * 0.045, 0));
  // 동력 전달(주황): 클러치 집(종 모양) + 변속기 상자(옆이 열려 기어가 보임) + 변속 막대 + 차동 기어 집(둥근 집) + 뒤 차축 통
  st.push(cylX(0.13, 0.14, COL.drive, -1.08, 0.44, 0, 20, 0.1));
  st.push(pc(BOX(0.3, 0.18, 0.17), COL.drive, -0.87, 0.44, -0.01));
  for (const gp of gearPieces(14, 0.055, 0.02, LIGHT_O, DARK, DARK)) {
    gp.at.premultiply(new THREE.Matrix4().makeTranslation(-0.93, 0.44, 0.085));
    st.push(gp);
  }
  for (const gp of gearPieces(9, 0.036, 0.02, 0xd9d4cc, DARK, DARK)) {
    gp.at.premultiply(new THREE.Matrix4().makeRotationZ(0.17).premultiply(new THREE.Matrix4().makeTranslation(-0.835, 0.44, 0.085)));
    st.push(gp);
  }
  st.push(rodP([-0.86, 0.53, 0], [-0.9, 0.72, 0], 0.012, BLACK, 6));
  st.push(pc(BALL(0.03, 10), BLACK, -0.9, 0.73, 0));
  // 차동 기어 집: 가운데가 불룩한 둥근 집 + 뒤 덮개 + 추진축이 들어가는 코
  st.push(pc(BALL(0.14, 20), COL.drive, XR, WR, 0, 0, 0, 0, 1, 1, 0.85));
  st.push(cylX(0.11, 0.03, LIGHT_O, XR + 0.12, WR, 0, 22));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    st.push(pc(BALL(0.011, 6), DARK, XR + 0.137, WR + Math.cos(a) * 0.085, Math.sin(a) * 0.085));
  }
  st.push(cylX(0.05, 0.1, COL.drive, XR - 0.17, WR + 0.03, 0, 14, 0.065));
  for (const zz of [-1, 1]) st.push(rodP([XR, WR, zz * 0.1], [XR, WR, zz * 0.44], 0.032, COL.drive, 12));
  // 조향(초록): 운전대(바퀴살 셋) + 기둥 + 조향 상자 + 아래 팔 + 앞쪽 끌개 막대 + 두 앞바퀴를 잇는 막대 + 바퀴 쪽 팔
  st.push(pc(new THREE.TorusGeometry(0.12, 0.016, 8, 28), COL.steer, -0.95, 0.86, 0.22, 0, 0.5, 0, 1, 1, 1));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5;
    const off = new THREE.Vector3(Math.cos(a) * 0.115, Math.sin(a) * 0.115, 0).applyEuler(new THREE.Euler(0, 0.5, 0));
    st.push(rodP([-0.95, 0.86, 0.22], [-0.95 + off.x, 0.86 + off.y, 0.22 + off.z], 0.01, COL.steer, 5));
  }
  st.push(rodP([-0.95, 0.86, 0.22], [-1.4, 0.36, 0.24], 0.018, COL.steer));
  st.push(pc(BOX(0.1, 0.09, 0.09), COL.steer, -1.42, 0.34, 0.24));
  st.push(rodP([-1.42, 0.3, 0.24], [-1.44, 0.19, 0.3], 0.014, COL.steer, 6));
  st.push(rodP([-1.44, 0.19, 0.3], [XF - 0.13, 0.19, 0.3], 0.013, COL.steer, 6));
  st.push(rodP([XF - 0.13, 0.19, -0.42], [XF - 0.13, 0.19, 0.42], 0.013, COL.steer, 6));
  for (const zz of [-1, 1]) {
    st.push(rodP([XF, WR, zz * 0.43], [XF - 0.13, 0.19, zz * 0.42], 0.012, COL.steer, 6));
    st.push(rodP([XF, WR - 0.06, zz * 0.43], [XF, WR + 0.06, zz * 0.43], 0.02, COL.steer, 8));
  }
  // 앞 굴대(뼈대와 같은 쇠)
  st.push(rodP([XF, WR, -0.41], [XF, WR, 0.41], 0.02, STEEL));
  for (const zz of [-1, 1]) st.push(rodP([XF, WR, zz * 0.2], [XF + 0.04, 0.3, zz * 0.3], 0.014, FRAME, 5));
  // 제동(빨강): 네 바퀴 안쪽의 원판 + 원판을 집는 집게(캘리퍼)
  for (const [wx, zz] of [
    [XF, -1],
    [XF, 1],
    [XR, -1],
    [XR, 1]
  ] as const) {
    st.push(cylZ(0.135, 0.018, COL.brake, wx, WR, zz * 0.455, 24));
    st.push(cylZ(0.05, 0.024, 0x8a2a20, wx, WR, zz * 0.455, 12));
    st.push(pc(BOX(0.08, 0.06, 0.05), 0x8a2a20, wx + 0.05, WR + 0.11, zz * 0.455, 0, 0, -0.5));
  }
  const body = bakeMesh(c, st, 0.3, 0.6, TINT);
  cg.add(body);

  // 추진축(도는 부품): 변속기 뒤에서 차동 기어의 코까지 긴 축, 두 끝에 이음매
  const shaftA = new THREE.Vector3(-0.72, 0.42, 0);
  const shaftB = new THREE.Vector3(XR - 0.22, WR + 0.035, 0);
  const shaftLen = shaftA.distanceTo(shaftB);
  const shaft = new THREE.Group();
  shaft.position.copy(shaftA).add(shaftB).multiplyScalar(0.5);
  shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), shaftB.clone().sub(shaftA).normalize());
  const shaftMesh = new THREE.Mesh(
    bakeGeo([
      pc(CYL(0.026, shaftLen - 0.04, 12), COL.drive),
      pc(CYL(0.034, 0.03, 10), DARK, 0, shaftLen / 2 - 0.02, 0),
      pc(CYL(0.034, 0.03, 10), DARK, 0, -shaftLen / 2 + 0.02, 0),
      pc(BOX(0.01, shaftLen * 0.7, 0.062), 0xffffff, 0, 0, 0)
    ]),
    mat
  );
  shaft.add(shaftMesh);
  cg.add(shaft);

  // 바퀴: 구동 바퀴(뒤, 파랑 테)와 앞바퀴(회색 테). 굵은 타이어 + 테 + 바큇살 다섯(안쪽 브레이크 원판이 비쳐 보인다)
  const wheelP = (rim: number): Piece[] => {
    const ps: Piece[] = [pc(new THREE.TorusGeometry(WR - 0.045, 0.048, 12, 36), BLACK), pc(new THREE.TorusGeometry(WR - 0.095, 0.014, 6, 30), rim)];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.3;
      ps.push(rodP([0, 0, 0], [Math.cos(a) * (WR - 0.1), Math.sin(a) * (WR - 0.1), 0], 0.016, rim, 6));
    }
    ps.push(cylZ(0.045, 0.07, rim, 0, 0, 0, 12));
    return ps;
  };
  const pair = (rim: number): Piece[] => {
    const out: Piece[] = [];
    for (const zz of [-0.505, 0.505])
      for (const p of wheelP(rim)) {
        p.at.premultiply(new THREE.Matrix4().makeTranslation(0, 0, zz));
        out.push(p);
      }
    return out;
  };
  const rearW = new THREE.Mesh(bakeGeo(pair(COL.wheel)), mat);
  rearW.position.set(XR, WR, 0);
  const frontW = new THREE.Mesh(bakeGeo(pair(0xb9bec6)), mat);
  frontW.position.set(XF, WR, 0);
  cg.add(rearW, frontW);

  // 차체(겉모양): 투명하게 씌우고 벗긴다
  const shell = new THREE.Mesh(
    bakeGeo([pc(BOX(2.05, 0.28, 0.96), 0xc8d4e4, -0.85, 0.58, 0), pc(BOX(0.95, 0.32, 0.9), 0xc8d4e4, -0.5, 0.88, 0), pc(BOX(0.55, 0.12, 0.96), 0xc8d4e4, -1.58, 0.78, 0)]),
    new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false, roughness: 0.3, metalness: 0.1 })
  );
  shell.visible = false;
  shell.renderOrder = 2;
  cg.add(shell);

  // ── 자전거(오른쪽 반): 앞이 왼쪽 ──
  const bg = new THREE.Group();
  bg.position.x = BIKE_X;
  bg.scale.setScalar(BIKE_SC);
  g.add(bg);
  const BWR = 0.26;
  const BX = { f: 0.85, r: 1.85, bb: 1.35 };
  const bk: Piece[] = [];
  for (const zz of [-0.045, 0.045]) {
    bk.push(rodP([BX.f, BWR, zz], [0.93, 0.74, zz], 0.011, BIKE));
    bk.push(rodP([BX.r, BWR, zz], [BX.bb, 0.28, zz * 0.3], 0.01, BIKE));
    bk.push(rodP([BX.r, BWR, zz], [1.47, 0.72, zz * 0.3], 0.01, BIKE));
  }
  bk.push(rodP([0.93, 0.7, 0], [1.47, 0.72, 0], 0.014, BIKE));
  bk.push(rodP([0.93, 0.64, 0], [BX.bb, 0.28, 0], 0.016, BIKE));
  bk.push(rodP([1.47, 0.72, 0], [BX.bb, 0.28, 0], 0.014, BIKE));
  bk.push(rodP([0.93, 0.74, 0], [0.9, 0.86, 0], 0.012, BLACK));
  bk.push(rodP([0.9, 0.86, -0.13], [0.9, 0.86, 0.13], 0.011, BLACK));
  bk.push(pc(BOX(0.2, 0.04, 0.08), BLACK, 1.5, 0.8, 0));
  bk.push(rodP([1.47, 0.72, 0], [1.5, 0.78, 0], 0.012, BIKE));
  bk.push(rodP([BX.f, BWR, -0.05], [BX.f, BWR, 0.05], 0.012, STEEL));
  for (const p of spokeWheel2(BWR)) {
    p.at.premultiply(new THREE.Matrix4().makeTranslation(BX.f, BWR, 0));
    bk.push(p);
  }
  bg.add(new THREE.Mesh(bakeGeo(bk), mat));
  // 페달·크랭크·앞 스프로킷(함께 돈다)
  const crank = new THREE.Mesh(
    bakeGeo([
      pc(new THREE.TorusGeometry(0.1, 0.012, 6, 28), STEEL, 0, 0, 0.07),
      cylZ(0.095, 0.01, 0x7d848c, 0, 0, 0.07, 28),
      rodP([0, 0, 0.1], [0.18, 0, 0.1], 0.014, STEEL),
      rodP([0, 0, -0.1], [-0.18, 0, -0.1], 0.014, STEEL),
      pc(BOX(0.1, 0.02, 0.07), BLACK, 0.2, 0, 0.12),
      pc(BOX(0.1, 0.02, 0.07), BLACK, -0.2, 0, -0.12),
      cylZ(0.022, 0.26, STEEL, 0, 0, 0, 8)
    ]),
    mat
  );
  crank.position.set(BX.bb, 0.28, 0);
  bg.add(crank);
  // 뒷바퀴 + 뒤 스프로킷
  const rwP = spokeWheel2(BWR);
  rwP.push(cylZ(0.045, 0.02, STEEL, 0, 0, 0.07, 14));
  const bikeRear = new THREE.Mesh(bakeGeo(rwP), mat);
  bikeRear.position.set(BX.r, BWR, 0);
  bg.add(bikeRear);
  // 체인(앞 스프로킷과 뒤 스프로킷을 잇는 위·아래 줄)
  const chainM = new THREE.Mesh(
    bakeGeo([rodP([BX.bb, 0.28 + 0.1, 0.07], [BX.r, BWR + 0.045, 0.07], 0.008, BLACK, 5), rodP([BX.bb, 0.28 - 0.1, 0.07], [BX.r, BWR - 0.045, 0.07], 0.008, BLACK, 5)]),
    mat
  );
  bg.add(chainM);

  // ── 힘이 가는 길(켜지는 막대들) ──
  const pathGeo = bakeGeo(PATH.slice(0, -1).map((p, i) => rodP(p, PATH[i + 1]!, 0.026, 0xffffff, 8)));
  const SEGV = pathGeo.attributes.position!.count / (PATH.length - 1);
  const pathMesh = new THREE.Mesh(pathGeo, new THREE.MeshBasicMaterial({ color: 0xffe27a, depthTest: false }));
  pathMesh.renderOrder = 4;
  pathMesh.geometry.setDrawRange(0, 0);
  cg.add(pathMesh);

  // ── 이름표(늘 붙어 있다) ──
  const L = C.labels;
  const car: [string, [number, number, number], [number, number, number], number][] = [
    [L.engine, [-1.62, 1.16, 0.12], [-1.44, 0.77, 0.03], COL.engine],
    [L.steer, [-0.9, 1.36, 0.22], [-0.95, 0.98, 0.22], COL.steer],
    [L.drive, [-0.42, 1.12, 0.12], [-0.86, 0.54, 0.06], COL.drive],
    [L.wheel, [0.02, 0.9, 0.52], [XR - 0.02, WR + 0.19, 0.53], COL.wheel],
    [L.brake, [-1.3, 0.12, 0.66], [XF + 0.06, WR + 0.02, 0.47], COL.brake]
  ];
  /** 동력 전달 이름표에서 차동 기어 집으로 가는 둘째 선 */
  const driveLead2: [[number, number, number], [number, number, number]] = [
    [-0.42, 1.12, 0.12],
    [XR - 0.02, WR + 0.13, 0.05]
  ];
  const carLabels = tagSheet(
    car.map(([t, p, , col]) => ({ text: t, pos: p, color: col })),
    0.068
  );
  const carLead = bakeMesh(
    c,
    [...car.map(([, p, q, col]) => rodP(p, q, 0.005, col, 4)), rodP(driveLead2[0], driveLead2[1], 0.005, COL.drive, 4), ...car.map(([, , q, col]) => pc(BALL(0.014, 8), col, ...q))],
    0,
    0.6
  );
  cg.add(carLabels, carLead);
  const bl: [string, [number, number, number], [number, number, number]][] = [
    [L.pedal, [1.1, 0.14, 0.5], [1.5, 0.27, 0.12]],
    [L.crank, [1.35, 1.12, 0.4], [1.35, 0.28, 0.1]],
    [L.front, [0.95, 1.12, 0.4], [1.33, 0.32, 0.08]],
    [L.chain, [1.55, 1.0, 0.4], [1.6, 0.36, 0.07]],
    [L.rear, [1.7, 1.12, 0.4], [1.85, 0.26, 0.08]],
    [L.rearWheel, [2.0, 0.78, 0.4], [1.95, 0.4, 0.0]]
  ];
  const bikeLabels = tagSheet(
    bl.map(([t, p]) => ({ text: t, pos: p, color: B_COLOR })),
    0.072
  );
  const bikeLead = bakeMesh(
    c,
    bl.map(([, p, q]) => rodP(p, q, 0.004, 0xffd27a, 4)),
    0,
    0.6
  );
  bikeLabels.visible = false;
  bikeLead.visible = false;
  bg.add(bikeLabels, bikeLead);
  const marker = new Marker(cg);
  const markerB = new Marker(bg);
  const pulse = new Marker(cg, 0xfff2a8);
  tags.add(C.title, [x + fx * 0.02, top + 2.3, z + fz * 0.02], { yaw: s.yaw, color: B_COLOR });
  tags.add(C.part, [x + fx * 0.02, top + 2.18, z + fz * 0.02], { yaw: s.yaw, color: B_COLOR });
  // 체험 카메라: 차를 크게(앞 두 탭), 자전거를 크게(셋째 탭)
  g.updateMatrixWorld(true);
  const W = (lx: number, ly: number, lz: number): [number, number, number] => {
    const v = g.localToWorld(new THREE.Vector3(lx, ly, lz));
    return [v.x, v.y, v.z];
  };
  /** 넓은 화면은 오른쪽 창에 가리지 않게 차를 조금 왼쪽에 둔다 */
  const viewCar = (): { pos: [number, number, number]; target: [number, number, number] } => {
    const wide = innerWidth > innerHeight * 1.2;
    return { pos: W(wide ? -0.25 : -0.6, 1.95, 3.9), target: W(wide ? -0.3 : -0.6, 0.55, 0) };
  };
  const VIEW_BIKE = { pos: W(1.42, 1.05, 2.1), target: W(1.42, 0.36, 0) };
  light(c, [x + fx * 2.6, 5.4, z + fz * 2.6], [x, top + 0.5, z], { intensity: 120, angle: 0.5 });

  // ── 상태 ──
  let easy = true;
  let tab = 0;
  let bodyOn = false;
  let res: ReturnType<typeof resultLine> | null = null;
  let placed = 0;
  let bikePlaced = 0;
  let drive = 0; // 힘이 가는 동안 남은 초(길 위의 알갱이)
  let pedalT = 0; // 페달 밟는 동안 남은 초
  let pedalGo = false;
  let ang = 0;
  let angB = 0;
  let angC = 0;
  let pulseT = 0;
  let pairG: ReturnType<typeof pairGame> | null = null;
  let pathG: ReturnType<typeof orderGame> | null = null;
  let bikeG: ReturnType<typeof orderGame> | null = null;
  let flash = 0;

  const setPath = (k: number): void => {
    pathMesh.geometry.setDrawRange(0, Math.max(0, Math.min(PATH.length - 1, k)) * SEGV);
  };
  const resetAll = (): void => {
    marker.hide();
    markerB.hide();
    pulse.hide();
    placed = 0;
    bikePlaced = 0;
    drive = 0;
    pedalT = 0;
    pedalGo = false;
    setPath(0);
    chainM.visible = true;
    pairG?.reset();
    pathG?.reset();
    bikeG?.reset();
    res?.set('', '');
  };
  const markAt = (p: [number, number, number], r: number, bike = false): void => {
    (bike ? markerB : marker).show(...p, r);
    flash = 1.2;
  };

  const exp = new Exp({
    title: C.title,
    line: C.line,
    desc: C.desc,
    get view() {
      return viewCar();
    },
    orbit: [1.4, 5.2],
    build: (xc: ExperienceCtx, p) => {
      ensureBCss();
      const bb = btn(p.body, C.x.bodyOn, () => {
        bodyOn = !bodyOn;
        shell.visible = bodyOn;
        bb.textContent = bodyOn ? C.x.bodyOff : C.x.bodyOn;
      });
      tabs(p, C.x.tabs, (i, host) => {
        if (tab !== i) focusFit(xc, i === 2 ? VIEW_BIKE : viewCar());
        tab = i;
        resetAll();
        bikeLabels.visible = i === 2;
        bikeLead.visible = i === 2;
        const helps: [string, string] = i === 0 ? [C.x.pairEasy, C.x.pairNormal] : i === 1 ? [C.x.pathHint, C.x.pathNormal] : [C.bike.easy, C.bike.normal];
        levels(p, host, UI.levels, helps, easy, (e) => {
          easy = e;
          resetAll();
          pathG?.refresh();
          bikeG?.refresh();
        });
        host.appendChild(el('p', 'mk-exp-note', i === 0 ? C.car.how : i === 1 ? C.x.pathHow : C.bike.how));
        res = resultLine(host);
        if (i === 0) {
          pairG = pairGame(host, {
            parts: C.car.parts,
            jobs: C.car.jobs,
            answer: [0, 1, 4, 2, 3],
            order: [3, 0, 4, 2, 1],
            why: (pa, jo) => ((pa === 3 && jo === 3) || (pa === 4 && jo === 2) ? C.car.failSteer : C.car.failOther),
            onSelect: (pa) => {
              if (pa !== null && easy) marker.show(...SPOT[pa]!, SPOT_R[pa]!);
              else marker.hide();
            },
            onResult: (k, t) => res?.set(k, t),
            allDone: () => {
              marker.hide();
              res?.set('ok', C.car.success);
              drive = 2.5;
            }
          });
        } else if (i === 1) {
          const nm = C.x.pathCards;
          pathG = orderGame(host, {
            order: nm,
            cards: [2, 0, 4, 1, 3],
            hint: () => easy,
            onPlace: (k) => {
              placed = k + 1;
              setPath(placed - 1);
              markAt(PATH[k]!, 0.14);
              res?.set('info', `${placed} / ${nm.length}`);
            },
            onWrong: () => res?.set('bad', C.x.pathFail)
          });
          const row = el('div', 'cr-row');
          btn(
            row,
            C.x.pathRun,
            () => {
              if (placed < nm.length) {
                res?.set('bad', C.x.pathBroken);
                return;
              }
              marker.hide();
              res?.set('ok', C.x.pathSuccess);
              drive = 3.6;
              pulseT = 0;
            },
            true
          );
          btn(row, UI.reset, () => resetAll());
          host.appendChild(row);
        } else {
          bikeG = orderGame(host, {
            order: C.bike.order,
            cards: C.bike.cards.map((t) => C.bike.order.indexOf(t)),
            hint: () => easy,
            onPlace: (k) => {
              bikePlaced = k + 1;
              if (k === 2) chainM.visible = true;
              markAt(BIKE_SPOT[k]!, BIKE_R[k]!, true);
              res?.set('info', `${bikePlaced} / 5`);
            },
            // 체인 자리(3번째)에서 체인을 건너뛰고 스프로킷·뒷바퀴를 고르면 체인이 없을 때 생기는 일을 알려 준다
            onWrong: (k, n) => res?.set('bad', n === 2 && k > 2 ? C.bike.failChain : C.bike.failOrder)
          });
          chainM.visible = false;
          const row = el('div', 'cr-row');
          btn(
            row,
            C.bike.pedal,
            () => {
              markerB.hide();
              pedalT = 2.6;
              pedalGo = bikePlaced >= 5;
              if (bikePlaced < 3) res?.set('bad', C.bike.failChain);
              else if (bikePlaced < 5) res?.set('bad', C.bike.failOrder);
              else res?.set('ok', C.bike.success);
            },
            true
          );
          btn(row, UI.reset, () => {
            resetAll();
            chainM.visible = false;
          });
          host.appendChild(row);
        }
      });
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'));
      p.body.appendChild(n);
    },
    after: (_x, p) => infoInto(p, STATIONS[C.id], B_COLOR),
    exit: () => {
      resetAll();
      shell.visible = false;
      bodyOn = false;
      bikeLabels.visible = false;
      bikeLead.visible = false;
      chainM.visible = true;
    }
  });
  if (import.meta.env.DEV) {
    const w = window as unknown as { __carB?: Record<string, unknown> };
    (w.__carB ??= {}).chassis = { state: () => ({ tab, easy, placed, bikePlaced, pedalT, pedalGo, drive, kind: res?.kind() }) };
  }
  c.kit.station({ id: C.id, title: C.title, pos: [x + fx * 1.35, z + fz * 1.35], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.0, bubbleY: top + 2.45, verb: UI.look, experience: exp, desc: C.desc });

  return {
    update(dt) {
      marker.update(dt);
      markerB.update(dt);
      pulse.update(dt);
      if (flash > 0) {
        flash -= dt;
        if (flash <= 0 && tab !== 0) {
          marker.hide();
          markerB.hide();
        }
      }
      const driving = drive > 0;
      if (driving) drive -= dt;
      ang += (driving ? 7 : 0.3) * dt;
      angC += (driving ? 12 : 0.6) * dt;
      rearW.rotation.z = ang;
      frontW.rotation.z = ang;
      shaftMesh.rotation.y = angC;
      body.position.y = driving ? Math.sin(angC * 1.6) * 0.004 : 0;
      if (driving && tab === 1) {
        pulseT += dt;
        const u = Math.min(1, pulseT / 3.2) * (PATH.length - 1);
        const k = Math.min(PATH.length - 2, Math.floor(u));
        const f = u - k;
        const a = PATH[k]!;
        const b = PATH[k + 1]!;
        pulse.show(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, 0.06);
      } else if (!driving) pulse.hide();
      if (pedalT > 0) {
        pedalT -= dt;
        angB += 6 * dt;
      }
      crank.rotation.z = angB;
      const rear = pedalT > 0 && pedalGo ? 1 : 0;
      bikeRear.rotation.z += rear * 4.5 * dt;
    },
    dispose() {
      exp.exit();
      marker.dispose();
      markerB.dispose();
      pulse.dispose();
    }
  };
}

/** 자전거 바퀴(굴대 z): 테 + 타이어 + 가는 바큇살 */
function spokeWheel2(R: number): Piece[] {
  const ps: Piece[] = [pc(new THREE.TorusGeometry(R, 0.016, 6, 32), BLACK), pc(new THREE.TorusGeometry(R - 0.02, 0.006, 4, 28), STEEL)];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    ps.push(rodP([0, 0, k % 2 ? 0.012 : -0.012], [Math.cos(a) * (R - 0.02), Math.sin(a) * (R - 0.02), 0], 0.0035, STEEL, 3));
  }
  ps.push(cylZ(0.02, 0.06, STEEL, 0, 0, 0, 8));
  return ps;
}
