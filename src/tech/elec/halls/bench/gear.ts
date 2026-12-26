// 전시대와 ★ 이 함께 쓰는 회로 부품 모형(전자의 시대 관 ../semi/gear.ts 를 옮겨 적고 이 관의 부품을 더했다):
// 칼 스위치, 숫자 계기, 전구(받침에서 뺄 수 있음), 발광 다이오드, 저항기, 가변 저항기, 다이오드, 트랜지스터, 빛 센서, 전동기, 건전지, 교류 전원 상자, 점퍼선.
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
/** 발광 다이오드 몸통의 자리(짧은 다리 쪽으로 치우쳐 긴 다리가 길게 보인다) */
const LED_X = -0.04;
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

/** 전구. 묶음 g 하나. 두 단자는 x ± 0.12, y 0.05. pull(true) 면 전구만 받침에서 빠져 앞에 놓인다(받침과 단자는 남는다) */
export class Bulb {
  readonly g = new THREE.Group();
  private top = new THREE.Group();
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
        [mergeGeos([new THREE.CylinderGeometry(0.056, 0.056, 0.03, 20, 1, true).translate(0, 0.065, 0), rodG([-0.13, WY, 0], [-0.1, WY - 0.005, 0], 0.012, 6), rodG([0.13, WY, 0], [0.1, WY - 0.005, 0], 0.012, 6)]), M.brass]
      ]),
      this.top
    );
    this.top.add(
      rigid([
        [mergeGeos([cylG(0.045, 0.045, 0.07, 0, 0.05, 0)]), M.steel],
        [mergeGeos([rodG([-0.022, 0.11, 0], [-0.035, 0.23, 0], 0.004, 6), rodG([0.022, 0.11, 0], [0.035, 0.23, 0], 0.004, 6)]), M.steel]
      ])
    );
    this.fm = new THREE.MeshStandardMaterial({ color: 0x33271a, emissive: 0xffb040, emissiveIntensity: 0, roughness: 0.8 });
    this.hm = new THREE.MeshBasicMaterial({ color: c.bright ? 0xffa200 : 0xd88a10, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    // 불빛은 유리 바로 바깥에 나중에 그린다(안쪽에 두면 유리에 덮여 희뿌옇게 보인다)
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.103, 18, 12).scale(1, 1.18, 1).translate(0, Bulb.CY, 0), this.hm);
    glow.renderOrder = 3;
    this.top.add(
      new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.005, 6, 18, Math.PI).translate(0, 0.23, 0), this.fm),
      glow,
      new THREE.Mesh(new THREE.SphereGeometry(0.1, 22, 16).scale(1, 1.18, 1).translate(0, Bulb.CY, 0), M.glass)
    );
    parent.add(this.g);
  }
  /** 받침에서 빼 앞에 눕힌다 / 다시 끼운다 */
  pull(out: boolean): void {
    this.top.position.set(out ? 0.1 : 0, out ? 0.105 : 0, out ? 0.13 : 0);
    this.top.rotation.z = out ? -Math.PI / 2 : 0;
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
    /** free = 단자 기둥 없이 두 다리만 아래로(꽂기 전의 부품. 긴 다리가 더 내려온다) */
    o: { k?: number; color?: number; free?: boolean } = {}
  ) {
    const M = c.M;
    const m = o.free ? 0 : LED_X;
    this.g.position.set(x, 0, z);
    this.g.scale.setScalar(o.k ?? 1);
    // 두 다리의 길이가 다르게 보이게: 회로에서는 몸통이 짧은 다리 쪽에 서서 긴 다리가 더 뻗고, 꽂기 전에는 긴 다리가 더 내려온다
    const legs: P3[][] = o.free
      ? [[[LED_H, -0.07, 0], [LED_H, 0.075, 0], [0.026, 0.1, 0], [0.026, 0.2, 0]], [[-LED_H, 0.02, 0], [-LED_H, 0.075, 0], [-0.026, 0.1, 0], [-0.026, 0.2, 0]]]
      : [[[LED_H, WY, 0], [m + 0.05, WY + 0.005, 0], [m + 0.026, 0.09, 0], [m + 0.026, 0.2, 0]], [[-LED_H, WY, 0], [m - 0.04, WY + 0.005, 0], [m - 0.026, 0.09, 0], [m - 0.026, 0.2, 0]]];
    const bits: Bits = [
      [mergeGeos(legs.map((p) => wireG(p, 0.007))), M.lead],
      [mergeGeos([cylG(0.013, 0.013, 0.012, m + 0.026, 0.115, 0, 10), cylG(0.013, 0.013, 0.012, m + 0.026, 0.138, 0, 10)]), M.red]
    ];
    if (!o.free) bits.push([mergeGeos([cylG(0.018, 0.022, WY + 0.012, LED_H, 0, 0, 12), cylG(0.018, 0.022, WY + 0.012, -LED_H, 0, 0, 12)]), M.brass]);
    this.g.add(rigid(bits));
    this.lens = new THREE.MeshStandardMaterial({ emissiveIntensity: 0, roughness: 0.25, transparent: true, opacity: 0.9 });
    this.halo = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.tint(o.color ?? 0xff2a18);
    this.g.add(
      new THREE.Mesh(mergeGeos([cylG(0.055, 0.055, 0.08, 0, 0.18, 0, 22), new THREE.SphereGeometry(0.055, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.26, 0), cylG(0.064, 0.064, 0.014, 0, 0.175, 0, 22)]).translate(m, 0, 0), this.lens),
      new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14).translate(m, 0.25, 0), this.halo)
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
    const m = LED_X;
    return [[LED_H, WY, 0], [m + 0.05, WY + 0.01, 0], [m + 0.026, 0.09, 0], [m + 0.026, 0.21, 0], [m - 0.026, 0.21, 0], [m - 0.026, 0.09, 0], [m - 0.04, WY + 0.01, 0], [-LED_H, WY, 0]];
  }
}

export type Bits = [THREE.BufferGeometry, THREE.Material][];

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

export const VAR_H = 0.14;
/** 가변 저항기(단자 ± VAR_H). turn(0~1) 로 손잡이를 돌린다 */
export class VarRes {
  readonly g = new THREE.Group();
  private knob: THREE.Group;
  constructor(c: Ctx, parent: THREE.Object3D, x: number, z: number, k = 1) {
    const M = c.M;
    this.g.position.set(x, 0, z);
    this.g.scale.setScalar(k);
    this.g.add(
      rigid([
        [cylG(0.088, 0.092, 0.06, 0, 0, 0, 28), M.blue],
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
}
/** 가변 저항기의 앞쪽 둘레를 도는 길(로컬 −x → +x) */
export const VAR_PATH: P3[] = [[-VAR_H, WY, 0], ...Array.from({ length: 9 }, (_, i): P3 => [Math.cos(Math.PI - (i / 8) * Math.PI) * 0.1, 0.055, Math.sin(Math.PI - (i / 8) * Math.PI) * 0.1]), [VAR_H, WY, 0]];

export const LDR_H = 0.14;
/** 빛 센서의 조각들(단자 ± LDR_H, 위를 보는 둥근 판에 구불구불한 띠) */
export function ldrParts(M: Ctx['M']): Bits {
  const snake: P3[] = [];
  for (let i = 0; i < 6; i++) {
    const x = -0.045 + i * 0.018;
    const z = 0.045 - Math.abs(i - 2.5) * 0.007;
    snake.push([x, 0.123, i % 2 ? z : -z], [x, 0.123, i % 2 ? -z : z]);
  }
  return [
    [cylG(0.075, 0.075, 0.03, 0, 0.09, 0, 26), M.cream],
    [wireG(snake, 0.0045), M.red],
    [mergeGeos([-1, 1].map((d) => wireG([[d * LDR_H, WY, 0], [d * 0.04, WY, 0], [d * 0.04, 0.1, 0]], 0.007))), M.lead],
    [mergeGeos([-1, 1].map((d) => cylG(0.018, 0.022, 0.062, d * LDR_H, 0, 0, 12))), M.brass]
  ];
}
export const LDR_PATH: P3[] = [[-LDR_H, WY, 0], [-0.05, WY + 0.01, 0], [-0.045, 0.133, 0], [0.045, 0.133, 0], [0.05, WY + 0.01, 0], [LDR_H, WY, 0]];

/** 트랜지스터(판에 세운 꼴). legs = 왼쪽·가운데·오른쪽 다리가 닿는 자리(어느 다리가 무엇인지는 부르는 쪽이 정한다) */
export function transistorParts(M: Ctx['M'], legs: [P3, P3, P3], k = 1): Bits {
  const y = 0.19;
  return [
    [mergeGeos([new THREE.CylinderGeometry(0.055 * k, 0.055 * k, 0.11 * k, 20, 1, false, Math.PI / 2, Math.PI).translate(0, y, 0), boxG(0.11 * k, 0.11 * k, 0.026 * k, 0, y, 0.012 * k)]), M.black],
    [mergeGeos(legs.map((p, i) => wireG([p, [(i - 1) * 0.036 * k, 0.1, 0.006], [(i - 1) * 0.036 * k, y - 0.04, 0.006]], 0.006))), M.lead],
    [mergeGeos(legs.map((p) => cylG(0.016, 0.02, p[1] + 0.012, p[0], 0, p[2], 12))), M.brass]
  ];
}

/** 전동기 몸통의 조각들(축 = +x 쪽, 단자 둘은 뒤 [−0.13, WY, ±0.05]) */
export function motorParts(M: Ctx['M'], y = 0.11): Bits {
  return [
    [cylX(0.075, 0.18, 0, y, 0, 28), M.steel],
    [mergeGeos([cylX(0.03, 0.03, 0.1, y, 0, 18), boxG(0.14, y - 0.06, 0.09, 0, (y - 0.06) / 2, 0)]), M.dark],
    [cylX(0.011, 0.12, 0.16, y, 0, 12), M.lead],
    [mergeGeos([-1, 1].map((d) => wireG([[-0.13, WY, d * 0.05], [-0.085, y - 0.02, d * 0.035]], 0.008))), M.brass]
  ];
}

/** 두 점을 잇는 점퍼선의 길: 가운데가 떠오르는 활 */
export function arc(a: P3, b: P3, lift = 0.12, n = 12): P3[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * lift, a[2] + (b[2] - a[2]) * t] as P3;
  });
}

/** 길의 점들을 옮기고 돌린다(rot = y 축 회전) */
export function moved(path: P3[], x: number, z: number, rot = 0, y = 0, k = 1): P3[] {
  const cs = Math.cos(rot) * k;
  const sn = Math.sin(rot) * k;
  return path.map(([px, py, pz]) => [x + px * cs + pz * sn, py * k + y, z - px * sn + pz * cs]);
}
export const reversed = (p: P3[]): P3[] => [...p].reverse();
