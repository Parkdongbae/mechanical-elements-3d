// 차 속 부품: 전기차(바닥 배터리·앞뒤 모터·인버터·전선·뼈대)와 수소전기차(스택·수소 탱크 셋·작은 배터리·모터·배관).
// 겉을 벗겼을 때만 보인다(SuvModel.inner). 한 묶음 메시 + 배터리 칸(인스턴스) + 흐르는 점으로 그리기 호출을 줄인다.

import * as THREE from 'three';
import { FlowDots } from '../../../../musk/kit/fx';
import { Bag, vcMat } from './bag';
import type { SuvModel } from './suv';

export const C_BATT = 0x2c7be5;
export const C_MOTOR = 0xff8a3d;
export const C_INV = 0xffc14d;
export const C_CABLE = 0xff6a2a;
export const C_STEEL = 0xb8c0cc;
export const C_FRAME = 0x4b5563;
export const C_H2 = 0x8fd0ff;
const C_CELL_ON = 0x35f0c0;
const C_CELL_OFF = 0x2a4a6e;

export interface InnerRig {
  /** 흐르는 점(전기·수소) */
  flows: FlowDots[];
  /** 배터리 칸 불 켜기(0~1). 전기차만 */
  setCharge(k: number): void;
  /** 흐름 켜고 끄기 */
  setFlow(on: boolean): void;
  update(dt: number): void;
  dispose(): void;
}

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function line(pts: THREE.Vector3[]): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.2);
}

/** 전기차 속: 평평한 배터리 + 앞뒤 모터 + 인버터 + 전선 + 스케이트보드 뼈대(frame: 뼈대까지 그릴지) */
export function fillEvInner(m: SuvModel, frame: boolean): InnerRig {
  const { zf, zr, R, wx } = m.dims;
  const bag = new Bag();
  // 배터리 틀(납작한 판)
  bag.box(1.56, 0.05, 2.3, 0, 0.215, 0, 0x2f3742);
  for (const sx of [-1, 1]) bag.box(0.05, 0.12, 2.3, sx * 0.755, 0.24, 0, 0x2f3742);
  for (const sz of [-1, 1]) bag.box(1.56, 0.12, 0.05, 0, 0.24, sz * 1.125, 0x2f3742);
  // 모터·인버터·축
  for (const za of [zf, zr]) {
    const sgn = za > 0 ? 1 : -1;
    bag.cylC(0.13, 0.4, 'x', 0, R, za, C_MOTOR, 20);
    bag.cylC(0.075, 0.04, 'x', 0.215, R, za, 0xffd0a0, 16);
    bag.cylC(0.075, 0.04, 'x', -0.215, R, za, 0xffd0a0, 16);
    bag.cylC(0.026, wx * 2 - 0.3, 'x', 0, R, za, C_STEEL, 8);
    bag.box(0.38, 0.14, 0.26, 0, 0.5, za + sgn * 0.0, C_INV);
    // 인버터 ↔ 배터리 전선
    bag.rod(V(0, 0.5, za - sgn * 0.13), V(0, 0.4, sgn * 1.1), 0.022, C_CABLE);
  }
  if (frame) {
    // 스케이트보드 뼈대: 옆 대들보·앞뒤 가로대·바퀴 연결 팔·완충기
    for (const sx of [-1, 1]) bag.box(0.08, 0.1, zf - zr + 0.5, sx * 0.64, 0.27, 0, C_FRAME);
    for (const za of [zf, zr]) {
      bag.box(1.34, 0.07, 0.3, 0, 0.45, za + (za > 0 ? 0.12 : -0.12), C_FRAME);
      for (const sx of [-1, 1]) {
        bag.rod(V(sx * 0.5, 0.42, za + 0.18), V(sx * (wx - 0.02), R + 0.02, za), 0.022, C_STEEL);
        bag.rod(V(sx * 0.5, 0.42, za - 0.18), V(sx * (wx - 0.02), R + 0.02, za), 0.022, C_STEEL);
        bag.rod(V(sx * 0.72, 0.8, za), V(sx * (wx - 0.1), R + 0.1, za + 0.05), 0.032, 0xe0e6ee);
      }
    }
  }
  const body = bag.mesh(vcMat(0.45, 0.35));
  if (body) m.inner.add(body);
  // 배터리 칸 12개(2열 × 6줄): 충전하면 아래부터 불이 켜진다
  const cell = new THREE.InstancedMesh(new THREE.BoxGeometry(0.66, 0.09, 0.34), new THREE.MeshBasicMaterial({ color: 0xffffff }), 12);
  const col = new THREE.Color();
  for (let i = 0; i < 12; i++) {
    const row = i >> 1;
    const side = i & 1 ? 1 : -1;
    cell.setMatrixAt(i, new THREE.Matrix4().makeTranslation(side * 0.37, 0.3, -0.96 + row * 0.385));
    cell.setColorAt(i, col.set(C_BATT));
  }
  cell.instanceMatrix.needsUpdate = true;
  m.inner.add(cell);
  const setCharge = (k: number): void => {
    for (let i = 0; i < 12; i++) {
      const row = i >> 1;
      const on = (row + 0.5) / 6 <= k + 1e-6;
      cell.setColorAt(i, col.set(on ? C_CELL_ON : k > 0 ? C_CELL_OFF : C_BATT));
    }
    cell.instanceColor!.needsUpdate = true;
  };
  setCharge(0);

  // 전기가 흐르는 점: 배터리 → 인버터 → 모터(앞·뒤)
  const flows: FlowDots[] = [];
  for (const za of [zf, zr]) {
    const sgn = za > 0 ? 1 : -1;
    const f = new FlowDots(line([V(0.1, 0.38, sgn * 0.9), V(0.1, 0.45, sgn * 1.15), V(0.06, 0.5, za - sgn * 0.14), V(0.02, R + 0.1, za - sgn * 0.02)]), { count: 16, color: 0xffa24d, size: 0.05, speed: 0.7 });
    m.inner.add(f);
    flows.push(f);
  }
  return rig(m, flows, setCharge, [cell.geometry, cell.material as THREE.Material, ...(body ? [body.geometry] : [])]);
}

/** 수소전기차 속: 스택(셀 판 겹침)·수소 탱크 셋·작은 배터리·앞 모터·배관 */
export function fillFcevInner(m: SuvModel): InnerRig {
  const { zf, R } = m.dims;
  const bag = new Bag();
  // 연료전지 스택(앞): 셀 판을 쌓은 모양
  const sx0 = 0;
  const sz0 = zf + 0.1;
  bag.box(0.56, 0.4, 0.06, sx0, 0.52, sz0 - 0.3, 0x3f4a58);
  bag.box(0.56, 0.4, 0.06, sx0, 0.52, sz0 + 0.3, 0x3f4a58);
  for (let i = 0; i < 12; i++) bag.box(0.5, 0.34, 0.03, sx0, 0.55, sz0 - 0.24 + i * 0.044, i % 2 ? 0x7fd36a : 0x3fa84a);
  // 앞 모터 + 변속 상자
  bag.cylC(0.12, 0.38, 'x', 0, R, zf - 0.02, C_MOTOR, 20);
  bag.cylC(0.026, m.dims.wx * 2 - 0.3, 'x', 0, R, zf - 0.02, C_STEEL, 8);
  bag.box(0.3, 0.14, 0.24, 0, 0.5, zf - 0.38, C_INV);
  // 수소 탱크: 가운데 긴 것 + 뒤 가로로 둘
  const tank = 0x2c6f9a;
  bag.cylC(0.16, 1.5, 'z', 0, 0.38, -0.1, tank, 20);
  bag.sphere(0.16, 0, 0.38, 0.65, C_STEEL, 1, 1, 0.6);
  bag.sphere(0.16, 0, 0.38, -0.85, C_STEEL, 1, 1, 0.6);
  for (const z of [-1.3, -1.75]) {
    bag.cylC(0.15, 1.16, 'x', 0, 0.5, z, tank, 20);
    bag.sphere(0.15, 0.58, 0.5, z, C_STEEL, 0.6, 1, 1);
    bag.sphere(0.15, -0.58, 0.5, z, C_STEEL, 0.6, 1, 1);
  }
  // 작은 배터리(뒷좌석 밑)
  bag.box(0.7, 0.12, 0.42, 0, 0.58, -0.78, C_BATT);
  // 배관(수소 = 하늘색, 전기 = 주황)
  bag.rod(V(0, 0.4, 0.7), V(0, 0.46, 1.15), 0.02, C_H2);
  bag.rod(V(0, 0.46, 1.15), V(0, 0.5, sz0 - 0.34), 0.02, C_H2);
  bag.rod(V(0, 0.5, -1.3), V(0, 0.4, -0.85), 0.02, C_H2);
  bag.rod(V(0.14, 0.52, sz0 - 0.32), V(0.1, 0.5, zf - 0.38), 0.022, C_CABLE);
  bag.rod(V(-0.18, 0.5, zf - 0.4), V(-0.18, 0.56, -0.75), 0.02, C_CABLE);
  const body = bag.mesh(vcMat(0.4, 0.4));
  if (body) m.inner.add(body);
  const flows: FlowDots[] = [];
  const h2 = new FlowDots(line([V(0, 0.4, -1.3), V(0, 0.38, -0.2), V(0, 0.42, 0.9), V(0, 0.5, sz0 - 0.34)]), { count: 22, color: 0x5fb8ff, size: 0.05, speed: 0.8 });
  const el = new FlowDots(line([V(0.14, 0.52, sz0 - 0.32), V(0.1, 0.52, zf - 0.38), V(0.02, R + 0.12, zf - 0.04)]), { count: 8, color: 0xffa24d, size: 0.05, speed: 0.6 });
  m.inner.add(h2, el);
  flows.push(h2, el);
  return rig(m, flows, () => {}, body ? [body.geometry] : []);
}

function rig(m: SuvModel, flows: FlowDots[], setCharge: (k: number) => void, owned: (THREE.BufferGeometry | THREE.Material)[]): InnerRig {
  void m;
  return {
    flows,
    setCharge,
    setFlow(on: boolean): void {
      flows.forEach((f) => (f.visible = on));
    },
    update(dt: number): void {
      for (const f of flows) if (f.visible) f.update(dt);
    },
    dispose(): void {
      owned.forEach((o) => o.dispose());
      flows.forEach((f) => {
        f.geometry.dispose();
        (f.material as THREE.Material).dispose();
      });
    }
  };
}
