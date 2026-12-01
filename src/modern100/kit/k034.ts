// 034 전기차 모터의 도는 자기장 — 쇠 틀·이(여섯)·코일(여섯)·자석 회전자를 만드는 함수와 자기장 식.
// 35번(전기를 되찾는 브레이크)도 이 파일을 불러 쓴다: 크기는 반환한 그룹의 scale 로, 색은 opts 로 바꾼다. 34번의 무대·이름표는 여기에 두지 않는다.
// 좌표(로컬): 축이 원점, 앞(보는 사람 쪽)이 +z, 쇠의 두께는 z 0~0.50. 각은 +x 가 0°, 시계 반대 방향이 +.
// 코일 묶음의 축: A 0°, B 120°, C 240°. 이는 0·60·120·180·240·300° 에 여섯(저마다 따로 된 재질).
// 부호 약속(바꾸지 않는다): 전류 i > 0 이면 자기장은 그 묶음의 축 방향. 축 쪽(앞쪽) 이의 안쪽 끝이 S, 반대쪽(축 + 180°) 이의 안쪽 끝이 N.
// 앞쪽(+z) 코일 가로 부분의 전류 방향 = (축 방향) × (+z). 같은 묶음의 두 코일은 같다. i < 0 이면 모두 반대.
import * as THREE from 'three';
import { paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from './k001b';

export const DEG = Math.PI / 180;

/** 색(설계표) */
export const COL = {
  rest: 0xaab4bc,
  north: 0xd8362f,
  south: 0x2f7fd8,
  yoke: 0x8e9ba5,
  liner: 0xf3ead0,
  coilA: 0xf08c1e,
  coilB: 0xe06aa8,
  coilC: 0x35b6d6,
  groove: 0x4a3a2a,
  needle: 0xf4f7f9,
  mark: 0xf2b619
} as const;
export const PHASE_COLORS = [COL.coilA, COL.coilB, COL.coilC] as const;

/** 코일 묶음 A·B·C 의 축 각(도) */
export const AXIS_DEG = [0, 120, 240] as const;
/** k 번째 이(60°·k)의 각(도) */
export const TOOTH_DEG = [0, 60, 120, 180, 240, 300] as const;
/** k 번째 이에 감긴 묶음(0 = A, 1 = B, 2 = C): 0°·180° → A, 60°·240° → C, 120°·300° → B */
export const PHASE_OF_TOOTH = [0, 2, 1, 0, 2, 1] as const;
/** k 번째 코일의 이름(뒤 글자 0 = 축 쪽(앞쪽) 코일, 1 = 짝). C 의 짝은 60° 의 coilC1 */
export const COIL_NAME = ['coilA0', 'coilC1', 'coilB0', 'coilA1', 'coilC0', 'coilB1'] as const;

/** 치수 */
export const R = { yokeIn: 1.22, yokeOut: 1.42, shoeIn: 0.56, shoeOut: 0.7, rotorIn: 0.12, rotorOut: 0.52, coilMid: 0.95 } as const;
export const THICK = 0.5;
/** 회전자와 이의 안쪽 끝 사이의 틈 */
export const GAP = R.shoeIn - R.rotorOut;
/** 자석이 자기장을 뒤따르는 각 */
export const LAG = 30 * DEG;
/** 합친 자기장의 크기(한 묶음 최대 크기 = 1) */
export const B_SUM = 1.5;

// ───────────── 식 ─────────────
/** 전류가 되풀이되는 빠르기 f(번/초)의 화면 각속도(rad/초): 200배 느리게 */
export const omega = (f: number): number => (2 * Math.PI * f) / 200;
/** 세 전류: i_A = cos W, i_B = cos(W − 120°), i_C = cos(W − 240°) */
export function currents(W: number): [number, number, number] {
  return [Math.cos(W - AXIS_DEG[0] * DEG), Math.cos(W - AXIS_DEG[1] * DEG), Math.cos(W - AXIS_DEG[2] * DEG)];
}
/** 세 자기장의 합(벡터) = Σ i_j·(cos 축, sin 축) = 1.5·(cos W, sin W) */
export function sumField(i: readonly [number, number, number]): [number, number] {
  let x = 0;
  let y = 0;
  for (let p = 0; p < 3; p++) {
    x += i[p]! * Math.cos(AXIS_DEG[p]! * DEG);
    y += i[p]! * Math.sin(AXIS_DEG[p]! * DEG);
  }
  return [x, y];
}
/** 자석 N극의 각: 합친 자기장보다 30° 뒤 */
export const rotorAngle = (W: number): number => W - LAG;
/** 자석 m(θ)과 자기장 B(W)의 외적 z 성분(크기 1): sin(W − θ). 양수 = 시계 반대 방향 = 도는 쪽 */
export const torqueZ = (theta: number, W: number): number => Math.cos(theta) * Math.sin(W) - Math.sin(theta) * Math.cos(W);
/** 앞쪽(+z) 코일 가로 부분의 전류 방향(단위, i > 0): 축 × (+z) = (sin α, −cos α) */
export function frontCurrentDir(phase: number): [number, number] {
  const a = AXIS_DEG[phase]! * DEG;
  return [Math.sin(a), -Math.cos(a)];
}
/** k 번째 이의 안쪽 끝이 N 쪽(+)인지 S 쪽(−)인지와 세기: 축 쪽 이는 −i, 짝은 +i */
export function toothNorth(k: number, i: readonly [number, number, number]): number {
  const p = PHASE_OF_TOOTH[k]!;
  const front = TOOTH_DEG[k] === AXIS_DEG[p];
  return front ? -i[p]! : i[p]!;
}

// ───────────── 모양 ─────────────
export interface StatorOpts {
  rest?: number;
  north?: number;
  south?: number;
  coil?: readonly [number, number, number];
}
export interface Stator {
  group: THREE.Group;
  yoke: THREE.Mesh;
  teeth: THREE.Mesh[];
  coils: THREE.Mesh[];
  liners: THREE.Mesh[];
  grooves: THREE.Mesh[];
  colors: { rest: THREE.Color; north: THREE.Color; south: THREE.Color };
}

/** 이 하나(축이 +x): 막대(x 0.69 ~ 반지름 1.22 의 호)와 안쪽 끝 annularSector(0.56, 0.70, ±23°)를 겹침 0.01 로 합친 것. z 0~0.50, 각 deg 로 돌림 */
function toothGeo(deg: number): THREE.BufferGeometry {
  const pts: V2[] = [[0.69, -0.15]];
  for (let s = 0; s <= 8; s++) {
    const y = -0.15 + (0.3 * s) / 8;
    pts.push([Math.sqrt(R.yokeIn * R.yokeIn - y * y), y]);
  }
  pts.push([0.69, 0.15]);
  const bar = extrude(shapeFrom(pts), THICK, 0, 2);
  const shoe = extrude(annularSector(R.shoeIn, R.shoeOut, -23 * DEG, 23 * DEG), THICK, 0, 24);
  const g = merge([bar, shoe]);
  g.translate(0, 0, THICK / 2);
  g.rotateZ(deg * DEG);
  return g;
}

/** 코일 하나(축이 +x): x 0.76~1.14 의 네모 고리. 바깥 y ±0.28·z −0.13~0.63, 안쪽 y ±0.16·z −0.01~0.51 */
function coilGeo(deg: number): THREE.BufferGeometry {
  const g = merge([
    boxGeo(0.76, 1.14, -0.16, 0.16, 0.51, 0.63),
    boxGeo(0.76, 1.14, -0.16, 0.16, -0.13, -0.01),
    boxGeo(0.76, 1.14, 0.16, 0.28, -0.13, 0.63),
    boxGeo(0.76, 1.14, -0.28, -0.16, -0.13, 0.63)
  ]);
  g.rotateZ(deg * DEG);
  return g;
}

/** 코일 앞면의 전류 방향(축에 수직)으로 긴 홈 줄 네 개 */
function grooveGeo(deg: number): THREE.BufferGeometry {
  const g = merge([0.8, 0.9, 1.0, 1.1].map((x) => boxGeo(x - 0.005, x + 0.005, -0.27, 0.27, 0.63, 0.632)));
  g.rotateZ(deg * DEG);
  return g;
}

/** 절연 종이(이의 목을 감싼다): x 0.76~1.14, y ±(0.15~0.16), z 0~0.50 */
function linerGeo(deg: number): THREE.BufferGeometry {
  const g = merge([boxGeo(0.76, 1.14, 0.15, 0.16, 0, THICK), boxGeo(0.76, 1.14, -0.16, -0.15, 0, THICK)]);
  g.rotateZ(deg * DEG);
  return g;
}

/**
 * 쇠 틀 고리·이 여섯·절연 종이·코일 여섯(+홈 줄)을 만든다. 이름은 prefix + (statorYoke, tooth0~5, coilA0 …, slotLiner0~5).
 * 회전자는 buildRotor. 이의 색과 코일의 빛은 setStatorCurrents 로 바꾼다.
 */
export function buildStator(prefix: string, opts: StatorOpts = {}): Stator {
  const group = named(new THREE.Group(), `${prefix}stator`);
  const colors = {
    rest: new THREE.Color(opts.rest ?? COL.rest),
    north: new THREE.Color(opts.north ?? COL.north),
    south: new THREE.Color(opts.south ?? COL.south)
  };
  const coilCols = opts.coil ?? PHASE_COLORS;

  const ring = new THREE.Shape();
  ring.absarc(0, 0, R.yokeOut, 0, Math.PI * 2, false);
  ring.holes.push(circlePath(0, 0, R.yokeIn));
  const yg = extrude(ring, THICK, 0, 96);
  yg.translate(0, 0, THICK / 2);
  const yoke = named(mesh(yg, paint(COL.yoke, { roughness: 0.5, metalness: 0.4 })), `${prefix}statorYoke`);
  group.add(yoke);

  const teeth: THREE.Mesh[] = [];
  const coils: THREE.Mesh[] = [];
  const liners: THREE.Mesh[] = [];
  const grooves: THREE.Mesh[] = [];
  const linerMat = paint(COL.liner, { roughness: 0.8, metalness: 0 });
  const grooveMat = paint(COL.groove, { roughness: 0.7, metalness: 0 });
  for (let k = 0; k < 6; k++) {
    const deg = TOOTH_DEG[k]!;
    const p = PHASE_OF_TOOTH[k]!;
    const tooth = named(mesh(toothGeo(deg), paint(COL.rest, { roughness: 0.5, metalness: 0.4 })), `${prefix}tooth${k}`);
    (tooth.material as THREE.MeshPhysicalMaterial).color.copy(colors.rest);
    teeth.push(tooth);
    liners.push(named(mesh(linerGeo(deg), linerMat), `${prefix}slotLiner${k}`));
    const cm = paint(coilCols[p]!, { roughness: 0.55, metalness: 0.2 });
    cm.emissive = new THREE.Color(coilCols[p]!);
    cm.emissiveIntensity = 0;
    const coil = named(mesh(coilGeo(deg), cm), `${prefix}${COIL_NAME[k]}`);
    coils.push(coil);
    const gr = named(mesh(grooveGeo(deg), grooveMat), `${prefix}${COIL_NAME[k]}Grooves`);
    gr.castShadow = false;
    gr.receiveShadow = false;
    gr.userData.mm = { kind: 'flow' };
    grooves.push(gr);
    group.add(tooth, liners[k]!, coil, gr);
  }
  return { group, yoke, teeth, coils, liners, grooves, colors };
}

const _c = new THREE.Color();
/** 세 전류로 이의 극 색(N 빨강·S 파랑을 |i| 만큼 섞음)과 코일의 빛(0.45·|i|)을 바꾼다 */
export function setStatorCurrents(st: Stator, iA: number, iB: number, iC: number): void {
  const i: [number, number, number] = [iA, iB, iC];
  for (let k = 0; k < 6; k++) {
    const nn = toothNorth(k, i);
    const m = st.teeth[k]!.material as THREE.MeshPhysicalMaterial;
    _c.copy(nn >= 0 ? st.colors.north : st.colors.south);
    m.color.copy(st.colors.rest).lerp(_c, Math.min(1, Math.abs(nn)));
    const cm = st.coils[k]!.material as THREE.MeshPhysicalMaterial;
    cm.emissiveIntensity = 0.45 * Math.abs(i[PHASE_OF_TOOTH[k]!]!);
  }
}

export interface Rotor {
  group: THREE.Group;
  northHalf: THREE.Mesh;
  southHalf: THREE.Mesh;
  needle: THREE.Mesh;
  shaft: THREE.Mesh;
  mark: THREE.Mesh;
}

/** 자석 회전자: 반지름 0.12~0.52 의 반 고리 둘(+x 쪽 N 빨강, −x 쪽 S 파랑), 흰 바늘, 회전축(z −0.30~0.60)과 노란 줄. group.rotation.z = θr */
export function buildRotor(prefix: string, opts: StatorOpts = {}): Rotor {
  const group = named(new THREE.Group(), `${prefix}magnetRotor`);
  const half = (a0: number, a1: number, color: number, name: string): THREE.Mesh => {
    const g = extrude(annularSector(R.rotorIn, R.rotorOut, a0 * DEG, a1 * DEG), THICK, 0, 32);
    g.translate(0, 0, THICK / 2);
    return named(mesh(g, paint(color, { roughness: 0.45, metalness: 0.2 })), `${prefix}${name}`);
  };
  const northHalf = half(-90, 90, opts.north ?? COL.north, 'rotorNorth');
  const southHalf = half(90, 270, opts.south ?? COL.south, 'rotorSouth');
  const needle = named(mesh(boxGeo(0.38, 0.5, -0.02, 0.02, THICK, THICK + 0.008), paint(COL.needle, { roughness: 0.5, metalness: 0 })), `${prefix}rotorNeedle`);
  const shaft = named(mesh(cylGeo('z', R.rotorIn, -0.3, 0.6, 0, 0, 48), steel()), `${prefix}motorShaft`);
  const mark = named(mesh(boxGeo(0, 0.11, -0.02, 0.02, 0.6, 0.608), paint(COL.mark, { roughness: 0.5, metalness: 0 })), `${prefix}shaftMark`);
  needle.castShadow = false;
  mark.castShadow = false;
  group.add(northHalf, southHalf, needle, shaft, mark);
  return { group, northHalf, southHalf, needle, shaft, mark };
}
