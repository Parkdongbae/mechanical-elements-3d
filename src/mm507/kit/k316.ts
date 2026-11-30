// 316번 수은 보상 진자 전용 키트 — 진자(허브·막대·나사산 고리), 수은 단지(유리·수은·중심 고리·뚜껑·죔쇠·너트), 온도계.
// 온도(시간표)만 입력, 막대 늘음·수은 높이·중심은 식. 설계표 docs/mm507-sheets/316.md
import * as THREE from 'three';
import { brass, darkSteel, glass, paint, steel, wood } from '../../models/materials';
import { hexPrism, lathe, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';

export const D2R = Math.PI / 180;

export const K316 = {
  P: [0, 3.10] as V2,
  ZP: 0.05,
  LA0: 1.42, // 10℃ 막대 길이(매달림~뚜껑 밑면)
  DLA: 0.06, // 30℃ 까지의 막대 늘음(과장)
  H0: 0.76, // 10℃ 수은 기둥 높이
  DH: 0.12, // 30℃ 까지의 수은 늘음(= 막대 늘음의 2배 → 중심 불변)
  R_IN: 0.275, // 유리 안벽 반지름
  BOT: -1.17, // 단지 안쪽 바닥(단지 좌표)
  AMP: 2.5, // 흔들림 크기(°)
  PERIOD: 12 // 온도 주기(s)
} as const;
const K = K316;

const ss = (x: number): number => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

/** 온도 시간표(주기 12 s) — 10℃ ↔ 30℃ */
export function temp316(t: number): number {
  const u = ((t % K.PERIOD) + K.PERIOD) % K.PERIOD;
  if (u < 2) return 10;
  if (u < 5) return 10 + 20 * ss((u - 2) / 3);
  if (u < 7) return 30;
  if (u < 10) return 30 - 20 * ss((u - 7) / 3);
  return 10;
}

export interface State316 {
  T: number;
  theta: number;
  psi: number;
  La: number;
  h: number;
  cY: number;
}

/** 상태: 막대 길이 La·수은 높이 h 는 θ 에 비례. 수은 중심(세계 y, ψ=0)은 늘 0.89 */
export function state316(t: number): State316 {
  const T = temp316(t);
  const theta = (T - 10) / 20;
  const psi = K.AMP * Math.sin(Math.PI * t);
  const La = K.LA0 + K.DLA * theta;
  const h = K.H0 + K.DH * theta;
  const cY = K.P[1] - La + K.BOT + h / 2;
  return { T, theta, psi, La, h, cY };
}

export interface Jar316 extends THREE.Group {
  userData: {
    glass: THREE.Mesh;
    mercury: THREE.Mesh;
    cgRing: THREE.Mesh;
    cap: THREE.Mesh;
    update: (h: number) => void;
  };
}

/** 단지 그룹(원점 A = 뚜껑 밑면 = 목 테 윗면): 유리·수은·중심 고리·뚜껑·죔쇠·너트 */
export function jar316(): Jar316 {
  const g = new THREE.Group() as Jar316;

  // 유리 단지: 바깥벽 → 목 테 → 안벽 → 바닥(몸통 두께 0.025, 바닥 0.03)
  const glassPts: V2[] = [
    [0, -1.20],
    [0.26, -1.20],
    [0.30, -1.16],
    [0.30, -0.22],
    [0.20, -0.12],
    [0.20, -0.02],
    [0.215, -0.02],
    [0.215, 0],
    [0.17, 0],
    [0.17, -0.12],
    [K.R_IN, -0.245],
    [K.R_IN, K.BOT],
    [0, K.BOT]
  ];
  const glassM = mesh(lathe(glassPts, 72), glass(0xdff0ff, 0.25));
  glassM.name = 'jarGlass';
  g.add(glassM);

  // 수은(밝은 은색): 막대 구멍 0.031, 안벽과 0.001 틈. 매 프레임 scale.y = h
  const mercury = mesh(lathe(tubeProfile(0.031, K.R_IN - 0.001, 0, 1, 0), 72), steel());
  mercury.name = 'mercury';
  mercury.position.y = K.BOT;
  mercury.scale.y = K.H0;
  g.add(mercury);

  // 무게 중심 고리: 유리 바깥면(0.30)에 닿는 빨간 띠. 매 프레임 y = BOT + h/2
  const ringGeo = new THREE.TorusGeometry(0.306, 0.006, 8, 64);
  ringGeo.rotateX(Math.PI / 2);
  const cgRing = mesh(ringGeo, paint(0xd03020));
  cgRing.name = 'cgRing';
  cgRing.position.y = K.BOT + K.H0 / 2;
  g.add(cgRing);

  // 뚜껑(막대에 물림): y 0 ~ 0.05
  const cap = mesh(lathe(tubeProfile(0.031, 0.22, 0, 0.05, 0.004)), brass());
  cap.name = 'jarCap';
  g.add(cap);

  for (const sx of [-1, 1]) {
    // 죔쇠: 안쪽 면 ±0.20 = 목 바깥, 위는 뚜껑 속, 아래 −0.10 까지
    const clamp = mesh(new THREE.BoxGeometry(0.04, 0.15, 0.10), brass());
    clamp.name = sx > 0 ? 'clampR' : 'clampL';
    clamp.position.set(sx * 0.22, -0.025, 0);
    g.add(clamp);
    // 죔 나사: 죔쇠 바깥면 ±0.24 에서 ±0.27 까지, 머리는 바깥
    const screwGeo = lathe(rodProfile(0.015, 0, 0.03, 0, 0.004), 16);
    screwGeo.rotateZ((-sx * Math.PI) / 2); // +Y → ±X
    const screw = mesh(screwGeo, steel());
    screw.name = 'clampScrew';
    screw.position.set(sx * 0.24, -0.06, 0);
    g.add(screw);
  }

  // 아래 너트(steel): 뚜껑 밑면에 닿아 단지 무게를 받음. y −0.06 ~ 0
  const lowerNut = mesh(hexPrism(0.10, 0.06, true, true, 0.031), steel());
  lowerNut.name = 'lowerNut';
  lowerNut.position.y = -0.03;
  g.add(lowerNut);

  // T 너트(brass): 뚜껑 윗면에 닿음. y 0.05 ~ 0.11
  const tNut = mesh(hexPrism(0.10, 0.06, true, true, 0.031), brass());
  tNut.name = 'tNut';
  tNut.position.y = 0.08;
  g.add(tNut);
  // 왼쪽 팔 + 둥근 손잡이(판화의 공)
  const armGeo = lathe(rodProfile(0.015, 0, 0.15, 0, 0), 16);
  armGeo.rotateZ(-Math.PI / 2); // +Y → +X
  const arm = mesh(armGeo, brass());
  arm.name = 'tArm';
  arm.position.set(-0.20, 0.08, 0); // x −0.20 → −0.05
  g.add(arm);
  const knob = mesh(new THREE.SphereGeometry(0.04, 24, 16), brass());
  knob.name = 'tKnob';
  knob.position.set(-0.22, 0.08, 0);
  g.add(knob);

  const update = (h: number): void => {
    mercury.scale.y = h;
    cgRing.position.y = K.BOT + h / 2;
  };
  update(K.H0);
  g.userData = { glass: glassM, mercury, cgRing, cap, update };
  return g;
}

export interface Pendulum316 extends THREE.Group {
  userData: {
    rod: THREE.Mesh;
    jar: Jar316;
    update: (st: State316) => void;
  };
}

/** 진자 그룹(원점 = 매달림점 P): 허브·막대(나사산 고리 포함)·단지 그룹 */
export function pendulum316(): Pendulum316 {
  const g = new THREE.Group() as Pendulum316;

  // 허브(세계 z 0.02 ~ 0.08)
  const hubGeo = lathe(tubeProfile(0.026, 0.07, -0.03, 0.03, 0.004), 48);
  hubGeo.rotateX(Math.PI / 2);
  const hub = mesh(hubGeo, steel());
  hub.name = 'pendulumHub';
  g.add(hub);

  // 막대: 위 끝 y +0.05(허브 속) → 아래 −2.49. 매 프레임 scale.y = La/1.42 (원점이 P, 아래로만 늘어남)
  const rodGeo = lathe(rodProfile(0.03, -2.49, 0.05, 0, 0), 24);
  const rod = mesh(rodGeo, steel());
  rod.name = 'pendulumRod';
  g.add(rod);

  // 나사산 표시: y −1.20 ~ −1.42 를 0.02 마다(막대 자식 — 함께 늘어남, 고리 두께 변화는 무시)
  for (let i = 0; i <= 11; i++) {
    const trGeo = new THREE.TorusGeometry(0.031, 0.004, 6, 24);
    trGeo.rotateX(Math.PI / 2);
    const tr = mesh(trGeo, steel());
    tr.position.y = -1.20 - 0.02 * i;
    rod.add(tr);
  }

  // 단지 그룹: 나사산 구간(진자 −1.20~−1.42 = 단지 +0.22~0)에 너트·뚜껑이 물림
  const jar = jar316();
  jar.position.y = -K.LA0;
  g.add(jar);

  const update = (st: State316): void => {
    rod.scale.y = st.La / K.LA0;
    jar.position.y = -st.La;
    jar.userData.update(st.h);
  };
  update(state316(0));
  g.userData = { rod, jar, update };
  return g;
}

export interface Thermo316 extends THREE.Group {
  userData: { column: THREE.Mesh };
}

/** 온도계(고정) — 판·유리관·구·기둥(name thermoColumn)·눈금(0~40℃, 5℃ 마다) */
export function thermometer316(): Thermo316 {
  const g = new THREE.Group() as Thermo316;
  const x = -1.65;
  const plate = mesh(new THREE.BoxGeometry(0.24, 1.95, 0.02), wood(0xefe6cf));
  plate.position.set(x, 1.42, -0.29);
  g.add(plate);
  const tube = mesh(lathe(tubeProfile(0.018, 0.025, 0.62, 2.30, 0), 24), glass());
  tube.position.set(x, 0, -0.255); // 관 뒷면 −0.28 = 판 앞면
  g.add(tube);
  const bulb = mesh(new THREE.SphereGeometry(0.05, 24, 16), paint(0xd03020));
  bulb.position.set(x, 0.58, -0.255);
  g.add(bulb);
  const col = mesh(lathe(rodProfile(0.016, 0, 1, 0, 0), 20), paint(0xd03020));
  col.name = 'thermoColumn';
  col.position.set(x, 0.62, -0.255);
  col.scale.y = 0.04 * 10;
  g.add(col);
  for (let T = 0; T <= 40; T += 5) {
    const tk = mesh(new THREE.BoxGeometry(0.06, 0.006, 0.003), darkSteel());
    tk.position.set(x - 0.07, 0.62 + 0.04 * T, -0.2785);
    g.add(tk);
  }
  g.userData = { column: col };
  return g;
}
