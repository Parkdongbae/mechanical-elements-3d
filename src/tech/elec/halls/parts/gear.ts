// 전시대와 ★ 이 함께 쓰는 회로 부품 모형(첫 관 ../spark/parts.ts 를 바탕으로 넓힘): 칼 스위치, 숫자 계기, 전구, 발광 다이오드, 고정·가변 저항기, 건전지.
// 부품은 host(움직이지 않는 것은 put, 움직이는 것은 dyn)에 짓는다. 길이 방향은 x, 두 단자는 x ± H(아래 상수), 전선 높이 WY.
// 불빛은 부르는 쪽이 매 프레임 set() 한다 — 서서히 꺼지는 꾸밈을 두지 않아, 회로가 끊긴 프레임부터 바로 꺼진다.

import * as THREE from 'three';
import { type Ctx, type Frame, type P3, Readout, batteryParts, boxG, cylG, ease, mergeGeos, rigid, rodG, wireG } from './common';

export interface Host {
  dyn: THREE.Object3D;
  put(geo: THREE.BufferGeometry, mat: THREE.Material): void;
}
export const hostOf = (f: Frame): Host => ({ dyn: f.g, put: (g, m) => f.S(g, m) });

/** 전선 높이 */
export const WY = 0.05;
/** 부품 두 단자의 반 간격 */
export const LED_H = 0.12;
export const RES_H = 0.16;
export const VAR_H = 0.14;
export const KNIFE_H = 0.1;

const cylX = (r: number, len: number, x: number, y: number, z: number, seg = 18): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2).translate(x, y, z);

/** 칼 스위치(왼쪽이 경첩). want = 닫으려는가, closed = 날이 닿아 정말 이어졌는가 */
export class Knife {
  private g = new THREE.Group();
  private k = 0;
  want = false;
  constructor(c: Ctx, h: Host, readonly x: number, readonly z: number, y = 0) {
    const w = KNIFE_H * 2;
    h.put(boxG(w + 0.12, 0.025, 0.1, x, y + 0.0125, z), c.M.pcbDark);
    h.put(mergeGeos([boxG(0.02, 0.05, 0.03, x - w / 2, y + 0.045, z), boxG(0.02, 0.045, 0.03, x + w / 2, y + 0.043, z)]), c.M.brass);
    this.g.position.set(x - w / 2, y + 0.065, z);
    this.g.add(rigid([[boxG(w + 0.02, 0.008, 0.016, w / 2, 0, 0), c.M.copper], [cylG(0.012, 0.012, 0.07, w + 0.005, 0, 0, 10), c.M.black]]));
    h.dyn.add(this.g);
  }
  get closed(): boolean {
    return this.want && this.k > 0.98;
  }
  /** 바로 그 자리로(처음 꼴로 되돌릴 때) */
  snap(on: boolean): void {
    this.want = on;
    this.k = on ? 1 : 0;
  }
  update(dt: number): void {
    this.k = this.want ? Math.min(1, this.k + dt * 5) : ease(this.k, 0, dt, 12);
    this.g.rotation.z = (1 - this.k) * 0.85;
  }
}

/** 숫자 계기(앞면 +z). 전선은 상자 양옆 단자(x ± 0.14, y 0.05)로 들어간다 */
export function digitalMeter(c: Ctx, h: Host, x: number, z: number, y = 0): Readout {
  h.put(boxG(0.26, 0.2, 0.12, x, y + 0.1, z), c.M.white);
  h.put(boxG(0.28, 0.02, 0.14, x, y + 0.21, z), c.M.pcb);
  h.put(mergeGeos([cylG(0.016, 0.016, 0.03, x - 0.14, y + 0.035, z, 10), cylG(0.016, 0.016, 0.03, x + 0.14, y + 0.035, z, 10)]), c.M.brass);
  const r = new Readout(0.22, 0.11, '#a8f0b8');
  r.mesh.position.set(x, y + 0.125, z + 0.061);
  h.dyn.add(r.mesh);
  return r;
}

/** 부품 옆에 세운 작은 값 이름표 */
export function valueTag(h: Host, x: number, y: number, z: number, w = 0.2): Readout {
  const r = new Readout(w, w * 0.36, '#ffe08a');
  r.mesh.position.set(x, y, z);
  r.mesh.rotation.x = -0.35;
  h.dyn.add(r.mesh);
  return r;
}

/** 전구. 묶음 g 하나(떼고 옮길 수 있다). 두 단자는 x ± 0.12, y 0.05 */
export class Bulb {
  readonly g = new THREE.Group();
  private fm: THREE.MeshStandardMaterial;
  private hm: THREE.MeshBasicMaterial;
  static readonly CY = 0.24;
  constructor(c: Ctx, parent: THREE.Object3D, x: number, z: number, k = 1) {
    const M = c.M;
    this.g.position.set(x, 0, z);
    this.g.scale.setScalar(k);
    this.g.add(
      rigid([
        [mergeGeos([cylG(0.1, 0.11, 0.05, 0, 0, 0)]), M.pcbDark],
        [mergeGeos([cylG(0.045, 0.045, 0.07, 0, 0.05, 0), rodG([-0.13, WY, 0], [-0.1, WY - 0.005, 0], 0.012, 6), rodG([0.13, WY, 0], [0.1, WY - 0.005, 0], 0.012, 6)]), M.brass],
        [mergeGeos([rodG([-0.022, 0.11, 0], [-0.035, 0.23, 0], 0.004, 6), rodG([0.022, 0.11, 0], [0.035, 0.23, 0], 0.004, 6)]), M.steel]
      ])
    );
    this.fm = new THREE.MeshStandardMaterial({ color: 0x33271a, emissive: 0xffb040, emissiveIntensity: 0, roughness: 0.8 });
    this.hm = new THREE.MeshBasicMaterial({ color: c.bright ? 0xffa200 : 0xd88a10, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    // 불빛은 유리 바로 바깥에 나중에 그린다(안쪽에 두면 유리에 덮여 희뿌옇게 보인다)
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.103, 18, 12).scale(1, 1.18, 1).translate(0, Bulb.CY, 0), this.hm);
    glow.renderOrder = 3;
    this.g.add(
      new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.005, 6, 18, Math.PI).translate(0, 0.23, 0), this.fm),
      glow,
      new THREE.Mesh(new THREE.SphereGeometry(0.1, 22, 16).scale(1, 1.18, 1).translate(0, Bulb.CY, 0), M.glass)
    );
    parent.add(this.g);
  }
  set(v: number): void {
    this.fm.emissiveIntensity = v * 9;
    this.hm.opacity = Math.max(0, v - 0.02) * 0.7;
    this.hm.visible = this.hm.opacity > 0.005;
  }
  /** 전류가 지나는 길(로컬 −x → +x) */
  static path(): P3[] {
    return [[-0.12, WY, 0], [-0.03, 0.12, 0], [-0.035, 0.23, 0], [0, 0.265, 0], [0.035, 0.23, 0], [0.03, 0.12, 0], [0.12, WY, 0]];
  }
}

/** 발광 다이오드. 긴 다리(+, 빨간 줄이 감긴 쪽)가 로컬 +x. 돌리면 g.rotation.y = π */
export class Led {
  readonly g = new THREE.Group();
  private lens: THREE.MeshStandardMaterial;
  private halo: THREE.MeshBasicMaterial;
  constructor(c: Ctx, parent: THREE.Object3D, x: number, z: number, o: { k?: number; color?: number } = {}) {
    const M = c.M;
    const col = o.color ?? 0xff2a18;
    this.g.position.set(x, 0, z);
    this.g.scale.setScalar(o.k ?? 1);
    this.g.add(
      rigid([
        [mergeGeos([wireG([[LED_H, WY, 0], [0.05, WY + 0.005, 0], [0.026, 0.09, 0], [0.026, 0.2, 0]], 0.007), wireG([[-LED_H, WY, 0], [-0.05, WY + 0.005, 0], [-0.026, 0.09, 0], [-0.026, 0.2, 0]], 0.007)]), M.lead],
        [mergeGeos([cylG(0.013, 0.013, 0.012, 0.026, 0.105, 0, 10), cylG(0.013, 0.013, 0.012, 0.026, 0.13, 0, 10)]), M.red],
        [mergeGeos([cylG(0.018, 0.022, WY + 0.012, LED_H, 0, 0, 12), cylG(0.018, 0.022, WY + 0.012, -LED_H, 0, 0, 12)]), M.brass]
      ])
    );
    this.lens = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(c.bright ? 0.22 : 0.2), emissive: col, emissiveIntensity: 0, roughness: 0.25, transparent: true, opacity: 0.9 });
    this.halo = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.g.add(
      new THREE.Mesh(mergeGeos([cylG(0.055, 0.055, 0.08, 0, 0.18, 0, 22), new THREE.SphereGeometry(0.055, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.26, 0), cylG(0.064, 0.064, 0.014, 0, 0.175, 0, 22)]), this.lens),
      new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14).translate(0, 0.25, 0), this.halo)
    );
    parent.add(this.g);
  }
  set(v: number): void {
    this.lens.emissiveIntensity = v > 0 ? 0.35 + v * 4.6 : 0;
    this.halo.opacity = v > 0 ? 0.04 + v * 0.24 : 0;
  }
  /** 전류가 지나는 길(로컬 +x → −x) */
  static path(): P3[] {
    return [[LED_H, WY, 0], [0.05, WY + 0.01, 0], [0.026, 0.09, 0], [0.026, 0.21, 0], [-0.026, 0.21, 0], [-0.026, 0.09, 0], [-0.05, WY + 0.01, 0], [-LED_H, WY, 0]];
  }
}

/** 고정 저항기의 조각들(단자 ± RES_H). 값은 이름표로 읽는다(색 띠는 읽지 않는다 — 몸통은 한 가지 색) */
function resistorParts(M: Ctx['M']): [THREE.BufferGeometry, THREE.Material][] {
  return [
    [mergeGeos([cylX(0.032, 0.15, 0, 0.075, 0), cylX(0.04, 0.045, -0.065, 0.075, 0), cylX(0.04, 0.045, 0.065, 0.075, 0)]), M.cream],
    [mergeGeos([wireG([[-RES_H, WY, 0], [-0.115, 0.075, 0], [-0.08, 0.075, 0]], 0.007), wireG([[RES_H, WY, 0], [0.115, 0.075, 0], [0.08, 0.075, 0]], 0.007)]), M.lead],
    [mergeGeos([cylG(0.018, 0.022, WY + 0.012, RES_H, 0, 0, 12), cylG(0.018, 0.022, WY + 0.012, -RES_H, 0, 0, 12)]), M.brass]
  ];
}
/** 바꿔 끼우거나 숨기는 저항기 */
export const resistorMesh = (c: Ctx): THREE.Group => rigid(resistorParts(c.M));
/** 늘 그 자리에 있는 저항기(정적 묶음 — 그리기 호출이 늘지 않는다) */
export function fixedResistor(c: Ctx, f: Frame, x: number, y: number, z: number, k = 1, rot = 0): void {
  for (const [g, m] of resistorParts(c.M)) f.S(g.scale(k, k, k).rotateY(rot).translate(x, y, z), m);
}
/** 늘 그 자리에 있는 건전지 한 줄(+ 쪽이 로컬 +x, 가운데 [x,y,z]) — 정적 묶음 */
export function fixedCells(c: Ctx, f: Frame, n: number, x: number, y: number, z: number): void {
  for (const [g, m] of batteryParts(c.M, n, x, y, z, CELL_L, CELL_R)) f.S(g, m);
}
/** 고정 저항기 위를 지나는 길(로컬 −x → +x) */
export const RES_PATH: P3[] = [[-RES_H, WY, 0], [-0.1, 0.1, 0], [-0.085, 0.127, 0], [0.085, 0.127, 0], [0.1, 0.1, 0], [RES_H, WY, 0]];

/** 가변 저항기(단자 ± VAR_H). turn(0~1) 로 손잡이를 돌린다 */
export class VarRes {
  readonly g = new THREE.Group();
  private knob: THREE.Group;
  constructor(c: Ctx, parent: THREE.Object3D, x: number, z: number) {
    const M = c.M;
    this.g.position.set(x, 0, z);
    this.g.add(
      rigid([
        [cylG(0.088, 0.092, 0.06, 0, 0, 0, 28), M.pcb],
        [cylG(0.08, 0.08, 0.012, 0, 0.06, 0, 28), M.lead],
        [mergeGeos([cylG(0.018, 0.022, WY + 0.012, VAR_H, 0, 0, 12), cylG(0.018, 0.022, WY + 0.012, -VAR_H, 0, 0, 12), rodG([-VAR_H, WY, 0], [-0.085, WY, 0], 0.008, 6), rodG([VAR_H, WY, 0], [0.085, WY, 0], 0.008, 6)]), M.brass]
      ])
    );
    this.knob = rigid([
      [cylG(0.05, 0.056, 0.055, 0, 0.072, 0, 20), M.black],
      [boxG(0.012, 0.006, 0.05, 0, 0.13, -0.022), M.yellow]
    ]);
    this.g.add(this.knob);
    parent.add(this.g);
  }
  turn(k: number): void {
    this.knob.rotation.y = 2.3 - k * 4.6;
  }
  /** 앞쪽 둘레를 도는 길(로컬 −x → +x) */
  static path(): P3[] {
    const p: P3[] = [[-VAR_H, WY, 0]];
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI - (i / 8) * Math.PI;
      p.push([Math.cos(a) * 0.1, 0.055, Math.sin(a) * 0.1]);
    }
    p.push([VAR_H, WY, 0]);
    return p;
  }
}

export const CELL_L = 0.24;
export const CELL_R = 0.05;
/** 건전지 한 개(+ 쪽이 로컬 +x, 가운데 [0,0,0]) */
export function cell(c: Ctx): THREE.Group {
  return rigid(batteryParts(c.M, 1, 0, 0, 0, CELL_L, CELL_R));
}

/** 길의 점들을 옮기고 돌린다(rot = y 축 회전) */
export function moved(path: P3[], x: number, z: number, rot = 0, y = 0): P3[] {
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  return path.map(([px, py, pz]) => [x + px * cs + pz * sn, py + y, z - px * sn + pz * cs]);
}
export const reversed = (p: P3[]): P3[] => [...p].reverse();
