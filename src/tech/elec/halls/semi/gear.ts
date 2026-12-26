// 전시대와 ★ 이 함께 쓰는 회로 부품 모형(부품 도감의 관 ../parts/gear.ts 를 옮겨 적고 이 관의 부품을 더했다):
// 칼 스위치, 숫자 계기, 바늘 계기, 전구, 발광 다이오드, 저항기, 다이오드, 건전지, 교류 전원 상자.
// 부품은 host(움직이지 않는 것은 put, 움직이는 것은 dyn)에 짓는다. 길이 방향은 x, 두 단자는 x ± H(아래 상수), 전선 높이 WY.
// 불빛은 부르는 쪽이 매 프레임 set() 한다 — 서서히 꺼지는 꾸밈을 두지 않아, 회로가 끊긴 프레임부터 바로 꺼진다.

import * as THREE from 'three';
import { type Ctx, type Frame, type P3, Readout, batteryParts, boxG, canvasTex, cylG, cylX, ease, mergeGeos, rigid, rodG, wireG } from './common';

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
export const DIO_H = 0.15;
export const KNIFE_H = 0.1;
export const AC_H = 0.2;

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
  const r = new Readout(0.22, 0.11, '#a8f0e0');
  r.mesh.position.set(x, y + 0.125, z + 0.061);
  h.dyn.add(r.mesh);
  return r;
}

/** 바늘 계기(앞면 +z, 숫자 없음). 왼쪽 끝이 0. 단자는 x ± 0.17 */
export class Needle {
  private n: THREE.Mesh;
  private v = 0;
  constructor(c: Ctx, h: Host, x: number, z: number, y = 0) {
    h.put(boxG(0.32, 0.26, 0.12, x, y + 0.13, z), c.M.white);
    h.put(mergeGeos([cylG(0.016, 0.016, 0.03, x - 0.17, y + 0.035, z, 10), cylG(0.016, 0.016, 0.03, x + 0.17, y + 0.035, z, 10)]), c.M.brass);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.2).translate(x, y + 0.145, z + 0.0615),
      new THREE.MeshBasicMaterial({
        toneMapped: false,
        map: canvasTex(280, 200, (g) => {
          g.fillStyle = c.bright ? '#fbfaf2' : '#c9cdc6';
          g.fillRect(0, 0, 280, 200);
          g.strokeStyle = '#1d3038';
          g.lineWidth = 5;
          g.beginPath();
          g.arc(140, 176, 128, Math.PI * 1.2, Math.PI * 1.8);
          g.stroke();
          for (let i = 0; i <= 6; i++) {
            const a = Math.PI * (1.2 + i * 0.1);
            g.beginPath();
            g.moveTo(140 + Math.cos(a) * 128, 176 + Math.sin(a) * 128);
            g.lineTo(140 + Math.cos(a) * 112, 176 + Math.sin(a) * 112);
            g.stroke();
          }
          g.fillStyle = '#1d3038';
          g.beginPath();
          g.arc(140, 176, 10, 0, 7);
          g.fill();
        })
      })
    );
    this.n = new THREE.Mesh(boxG(0.006, 0.12, 0.004, 0, 0.06, 0), c.M.red);
    this.n.position.set(x, y + 0.069, z + 0.066);
    this.n.rotation.z = Needle.ang(0);
    h.dyn.add(face, this.n);
  }
  private static ang(v: number): number {
    return Math.PI * (0.3 - 0.6 * v);
  }
  /** v 0~1. 전류가 0 이면 바늘도 그 프레임에 0 으로 간다(늦게 돌아오는 꾸밈 없음) */
  set(v: number, dt: number): void {
    this.v = v <= 0 ? 0 : ease(this.v, v, dt, 14);
    this.n.rotation.z = Needle.ang(this.v);
  }
}

/** 전구. 묶음 g 하나. 두 단자는 x ± 0.12, y 0.05 */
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
  constructor(
    private c: Ctx,
    parent: THREE.Object3D,
    x: number,
    z: number,
    o: { k?: number; color?: number } = {}
  ) {
    const M = c.M;
    this.g.position.set(x, 0, z);
    this.g.scale.setScalar(o.k ?? 1);
    // 긴 다리는 바깥으로 더 뻗어 있다(두 다리의 길이가 다르게 보이게)
    this.g.add(
      rigid([
        [mergeGeos([wireG([[LED_H, WY, 0], [0.05, WY + 0.005, 0], [0.026, 0.09, 0], [0.026, 0.2, 0]], 0.007), wireG([[-LED_H, WY, 0], [-0.05, WY + 0.005, 0], [-0.026, 0.09, 0], [-0.026, 0.2, 0]], 0.007)]), M.lead],
        [mergeGeos([cylG(0.013, 0.013, 0.012, 0.026, 0.105, 0, 10), cylG(0.013, 0.013, 0.012, 0.026, 0.13, 0, 10)]), M.red],
        [mergeGeos([cylG(0.018, 0.022, WY + 0.012, LED_H, 0, 0, 12), cylG(0.018, 0.022, WY + 0.012, -LED_H, 0, 0, 12)]), M.brass]
      ])
    );
    this.lens = new THREE.MeshStandardMaterial({ emissiveIntensity: 0, roughness: 0.25, transparent: true, opacity: 0.9 });
    this.halo = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.tint(o.color ?? 0xff2a18);
    this.g.add(
      new THREE.Mesh(mergeGeos([cylG(0.055, 0.055, 0.08, 0, 0.18, 0, 22), new THREE.SphereGeometry(0.055, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.26, 0), cylG(0.064, 0.064, 0.014, 0, 0.175, 0, 22)]), this.lens),
      new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14).translate(0, 0.25, 0), this.halo)
    );
    parent.add(this.g);
  }
  /** 빛 색 바꾸기 */
  tint(col: number): void {
    this.lens.color.set(col).multiplyScalar(this.c.bright ? 0.3 : 0.24);
    this.lens.emissive.set(col);
    this.halo.color.set(col);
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

type Bits = [THREE.BufferGeometry, THREE.Material][];

/** 고정 저항기의 조각들(단자 ± RES_H). 색 띠는 읽지 않는다 — 몸통은 한 가지 색 */
export function resistorParts(M: Ctx['M']): Bits {
  return [
    [mergeGeos([cylX(0.032, 0.15, 0, 0.075, 0), cylX(0.04, 0.045, -0.065, 0.075, 0), cylX(0.04, 0.045, 0.065, 0.075, 0)]), M.cream],
    [mergeGeos([wireG([[-RES_H, WY, 0], [-0.115, 0.075, 0], [-0.08, 0.075, 0]], 0.007), wireG([[RES_H, WY, 0], [0.115, 0.075, 0], [0.08, 0.075, 0]], 0.007)]), M.lead],
    [mergeGeos([cylG(0.018, 0.022, WY + 0.012, RES_H, 0, 0, 12), cylG(0.018, 0.022, WY + 0.012, -RES_H, 0, 0, 12)]), M.brass]
  ];
}
/** 고정 저항기 위를 지나는 길(로컬 −x → +x) */
export const RES_PATH: P3[] = [[-RES_H, WY, 0], [-0.1, 0.1, 0], [-0.085, 0.127, 0], [0.085, 0.127, 0], [0.1, 0.1, 0], [RES_H, WY, 0]];

/** 다이오드의 조각들(단자 ± DIO_H). 띠가 있는 쪽(로컬 +x)이 − — 전류는 로컬 −x → +x 로만 지난다 */
export function diodeParts(M: Ctx['M']): Bits {
  return [
    [cylX(0.036, 0.12, 0, 0.078, 0), M.black],
    [cylX(0.0375, 0.022, 0.038, 0.078, 0), M.white],
    [mergeGeos([wireG([[-DIO_H, WY, 0], [-0.105, 0.078, 0], [-0.06, 0.078, 0]], 0.007), wireG([[DIO_H, WY, 0], [0.105, 0.078, 0], [0.06, 0.078, 0]], 0.007)]), M.lead],
    [mergeGeos([cylG(0.018, 0.022, WY + 0.012, DIO_H, 0, 0, 12), cylG(0.018, 0.022, WY + 0.012, -DIO_H, 0, 0, 12)]), M.brass]
  ];
}
/** 다이오드 위를 지나는 길(로컬 −x → +x) */
export const DIO_PATH: P3[] = [[-DIO_H, WY, 0], [-0.09, 0.1, 0], [-0.065, 0.128, 0], [0.065, 0.128, 0], [0.09, 0.1, 0], [DIO_H, WY, 0]];

/** 늘 그 자리에 있는 부품 조각(정적 묶음 — 그리기 호출이 늘지 않는다) */
export function fixed(put: Host['put'], bits: Bits, x: number, y: number, z: number, k = 1, rot = 0): void {
  for (const [g, m] of bits) put(g.scale(k, k, k).rotateY(rot).translate(x, y, z), m);
}

export const CELL_L = 0.24;
export const CELL_R = 0.05;
/** 늘 그 자리에 있는 건전지 한 줄(+ 쪽이 로컬 +x)과 받침 */
export function fixedCells(c: Ctx, put: Host['put'], n: number, x: number, z: number, y = 0.1): void {
  for (const [g, m] of batteryParts(c.M, n, x, y, z, CELL_L, CELL_R)) put(g, m);
  put(boxG(n * CELL_L + 0.04, y - 0.045, 0.12, x, (y - 0.045) / 2 + 0.002, z), c.M.black);
}

/** 교류 전원 상자의 조각들(단자 ± AC_H, 앞면에 물결 그림은 acFace). 알갱이 길은 상자 속을 지난다 */
export function acParts(M: Ctx['M']): Bits {
  return [
    [boxG(0.36, 0.24, 0.14, 0, 0.12, 0), M.blue],
    [boxG(0.38, 0.02, 0.16, 0, 0.245, 0), M.pcbDark],
    [mergeGeos([cylX(0.016, 0.04, -AC_H + 0.005, WY, 0, 10), cylX(0.016, 0.04, AC_H - 0.005, WY, 0, 10)]), M.brass]
  ];
}
/** 교류 전원 상자 앞의 물결 그림 */
export function acFace(x: number, y: number, z: number): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.15).translate(x, y + 0.13, z + 0.072),
    new THREE.MeshBasicMaterial({
      toneMapped: false,
      map: canvasTex(200, 150, (g) => {
        g.fillStyle = '#eef6fa';
        g.fillRect(0, 0, 200, 150);
        g.strokeStyle = '#1d4350';
        g.lineWidth = 9;
        g.beginPath();
        g.arc(100, 75, 58, 0, 7);
        g.stroke();
        g.beginPath();
        for (let i = 0; i <= 24; i++) {
          const px = 64 + i * 3;
          const py = 75 - Math.sin((i / 24) * Math.PI * 2) * 24;
          if (i) g.lineTo(px, py);
          else g.moveTo(px, py);
        }
        g.stroke();
      })
    })
  );
}

/** 길의 점들을 옮기고 돌린다(rot = y 축 회전) */
export function moved(path: P3[], x: number, z: number, rot = 0, y = 0, k = 1): P3[] {
  const cs = Math.cos(rot) * k;
  const sn = Math.sin(rot) * k;
  return path.map(([px, py, pz]) => [x + px * cs + pz * sn, py * k + y, z - px * sn + pz * cs]);
}
export const reversed = (p: P3[]): P3[] => [...p].reverse();
