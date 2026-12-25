// 4행정 기관 단면 모형(★ 엔진 시험실과 「4행정 기관을 뜯어 봐요」가 함께 쓴다).
// 모형 좌표(단위 m, 크기 1): 크랭크축 가운데가 원점, 위 = +y, 앞(보는 쪽) = +z. 실린더는 앞 반쪽을 잘라 유리판으로 덮었다.
//   크랭크 반지름 R = 0.18, 연결봉 길이 L = 0.55 → 피스톤 핀 높이 y = R cosθ + √(L² − R² sin²θ)(θ = 0 이 위 끝).
//   실린더 안 y 0.30 ~ 0.86(머리 아래 면), 머리 0.86 ~ 1.0, 캠 가운데 1.17. 흡기 밸브는 왼쪽(−x), 배기 밸브는 오른쪽(+x).
// 캠은 크랭크와 함께 돌되 더 느리게 돈다(크랭크 쪽 작은 톱니 → 두 배 큰 캠 톱니, 벨트). 캠 둘레는 네 칸(행정마다 한 칸)이고,
// 칸마다 「혹」을 보이거나 숨겨 그 행정에 밸브를 열지 정한다(setCams). 혹이 밸브를 밀면 밸브가 열린다.
// 기체는 점 하나(Points)로: 실린더 안 점 개수 = 기체 양, 점이 피스톤과 머리 사이에 고루 퍼지므로 눌리면 촘촘해진다. 흡기관·배기관 점은 흐름을 따라 움직인다.
// 2행정 모드(twoStroke): 밸브·캠·톱니·벨트를 숨기고 실린더 벽의 작은 구멍(왼쪽 들어오는 구멍, 오른쪽 나가는 구멍)을 보인다.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { MIX, BURN, SPENT, placeRod, rng } from '../common';
import { emissive } from '../../../../../musk/kit/mats';

export const R = 0.18;
export const L = 0.55;
export const Y_HEAD = 0.86;
export const BORE = 0.16;
const CAM_Y = 1.17;
const CAM_R = 0.035;
const LOBE = 0.03;
const VX = 0.075;
const LIFT = 0.045;
/** 피스톤 핀 높이(크랭크 각 θ, rad) */
export function pinY(th: number): number {
  const s = Math.sin(th);
  return R * Math.cos(th) + Math.sqrt(L * L - R * R * s * s);
}
/** 피스톤 윗면 높이 */
export const crownY = (th: number): number => pinY(th) + 0.07;
export const CROWN_BOT = crownY(Math.PI);
/** 실린더 안 부피 비(0 = 위 끝의 연소실만, 1 = 아래 끝) — 연소실을 넣은 값 */
export function volume(th: number): number {
  return (Y_HEAD - crownY(th)) / (Y_HEAD - CROWN_BOT);
}
export const V_MIN = volume(0);

export type Valve = 'in' | 'ex' | 'shut';
export type StrokePart = 'piston' | 'inValve' | 'exValve' | 'plug' | 'crank' | null;
export type GasKind = 'mix' | 'burn' | 'spent' | 'none';

const N_CYL = 130;
const N_PIPE = 36;

/** 흡기관 길(바깥 → 밸브), 배기관 길(밸브 → 바깥) */
const IN_PATH = [new THREE.Vector3(-0.62, 1.04, 0), new THREE.Vector3(-0.22, 1.04, 0), new THREE.Vector3(-VX, 0.9, 0)];
const EX_PATH = [new THREE.Vector3(VX, 0.9, 0), new THREE.Vector3(0.22, 1.04, 0), new THREE.Vector3(0.62, 1.04, 0)];
function along(path: THREE.Vector3[], s: number, out: THREE.Vector3): THREE.Vector3 {
  const seg = path.length - 1;
  const lens: number[] = [];
  let tot = 0;
  for (let i = 0; i < seg; i++) {
    const l = path[i]!.distanceTo(path[i + 1]!);
    lens.push(l);
    tot += l;
  }
  let d = Math.min(1, Math.max(0, s)) * tot;
  for (let i = 0; i < seg; i++) {
    if (d <= lens[i]! || i === seg - 1) return out.copy(path[i]!).lerp(path[i + 1]!, Math.min(1, d / lens[i]!));
    d -= lens[i]!;
  }
  return out.copy(path[seg]!);
}

/** 연소실·흐름을 그리는 데 쓰는 기체 상태(sim 이 채운다) */
export interface GasView {
  /** 실린더 안 기체 양(0~1, 1 = 아래 끝에서 가득) */
  m: number;
  kind: GasKind;
  /** 타는 정도(0~1, 색 섞기) */
  burn: number;
  /** 흡기관 흐름(+ 들어감, − 되밀림), 배기관 흐름(+ 나감, − 빨려 듦) — 한 틀 동안 옮길 거리 비 */
  flowIn: number;
  flowEx: number;
  /** 흡기관·배기관 안 기체 종류(흐를 때 색) */
  inKind: GasKind;
  exKind: GasKind;
  /** 배기관에 기체가 차 있는 정도(0~1) */
  exFill: number;
}

export class FourStrokeModel {
  readonly group = new THREE.Group();
  /** 움직이지 않는 부품(합쳐도 되는 것) */
  readonly fixed = new THREE.Group();
  readonly glass: THREE.Group;
  readonly piston = new THREE.Group();
  readonly rodMesh: THREE.Mesh;
  readonly crank = new THREE.Group();
  readonly flywheel = new THREE.Group();
  readonly inValve = new THREE.Group();
  readonly exValve = new THREE.Group();
  /** 떼어 보기가 옮기는 밸브 받침(안쪽 밸브는 열림만 움직인다) */
  readonly inHold = new THREE.Group();
  readonly exHold = new THREE.Group();
  readonly plug = new THREE.Group();
  readonly cams: THREE.Group[] = [];
  readonly camGears: THREE.Group[] = [];
  private lobes: THREE.Mesh[][] = [[], []];
  readonly valveParts = new THREE.Group();
  readonly ports = new THREE.Group();
  readonly gas: THREE.Points;
  private gasPos: Float32Array;
  private gasCol: Float32Array;
  private seeds: { u: number; a: number; v: number }[] = [];
  private pipeS: number[] = [];
  private offIn = 0;
  private offEx = 0;
  private spark: THREE.Mesh;
  private sparkT = 0;
  private mark: THREE.Mesh;
  private arrow: THREE.Group;
  private markOn: StrokePart = null;
  private markT = 0;
  private glow: THREE.Mesh;
  private glowMat: THREE.MeshBasicMaterial;
  /** 지금 크랭크 각(rad) */
  th = 0;
  /** 밸브를 떼어 냈는지(떼어 보기) */
  inValveOut = false;
  plugOut = false;
  twoStroke = false;
  private camPlan: [boolean, boolean][] = [
    [true, false],
    [false, false],
    [false, false],
    [false, true]
  ];
  private extraLift: [number, number] = [0, 0];

  constructor(c: Ctx, o: { scale?: number; gas?: boolean } = {}) {
    const M = c.M;
    const P = c.P;
    const g = this.group;
    g.scale.setScalar(o.scale ?? 1);
    g.add(this.fixed);
    const iron = P.get('car:engIron', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8a8f96 : 0x6e737a, metalness: 0.75, roughness: 0.42, side: THREE.DoubleSide }));
    const inner = P.get('car:engInner', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xb7bcc2 : 0x8d9299, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide }));
    const cut = P.get('car:engCut', () => new THREE.MeshStandardMaterial({ color: CUT, metalness: 0.2, roughness: 0.6 }));
    // 실린더 뒤 반쪽 + 잘린 면 두 줄
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(BORE + 0.005, BORE + 0.005, Y_HEAD - 0.3, 28, 1, true, Math.PI / 2, Math.PI), inner);
    shell.position.y = (Y_HEAD + 0.3) / 2;
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(BORE + 0.05, BORE + 0.05, Y_HEAD - 0.3, 28, 1, true, Math.PI / 2, Math.PI), iron);
    outer.position.y = shell.position.y;
    this.fixed.add(shell, outer);
    for (const s of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.045, Y_HEAD - 0.3, 0.012), cut);
      rim.position.set(s * (BORE + 0.028), shell.position.y, 0.0);
      this.fixed.add(rim);
    }
    // 냉각 핀(뒤 반쪽 바깥)
    for (let k = 0; k < 5; k++) {
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(BORE + 0.09, BORE + 0.09, 0.016, 28, 1, false, Math.PI / 2, Math.PI), iron);
      fin.position.y = 0.38 + k * 0.1;
      this.fixed.add(fin);
    }
    // 머리(뒤 반쪽 덩어리) + 잘린 앞면
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.17), iron);
    head.position.set(0, Y_HEAD + 0.07, -0.12);
    const headCut = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.01), cut);
    headCut.position.set(0, Y_HEAD + 0.07, -0.033);
    this.fixed.add(head, headCut);
    // 흡기관·배기관(투명 관) + 관 끝 테
    const pipeMat = P.get('car:engPipe', () => new THREE.MeshStandardMaterial({ color: 0xd8ecff, metalness: 0.1, roughness: 0.1, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
    const inTint = P.get('car:engInTint', () => new THREE.MeshStandardMaterial({ color: MIX, roughness: 0.5, transparent: true, opacity: 0.18, depthWrite: false }));
    const exTint = P.get('car:engExTint', () => new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.5, transparent: true, opacity: 0.18, depthWrite: false }));
    for (const [path, tint] of [
      [IN_PATH, inTint],
      [EX_PATH, exTint]
    ] as const) {
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i]!;
        const b = path[i + 1]!;
        const len = a.distanceTo(b);
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, len + 0.03, 14, 1, true), pipeMat);
        placeRod(t, a, b, len + 0.03);
        t.scale.set(1, 1, 1);
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.004, len, 0.03), tint);
        placeRod(band, a, b, len);
        band.scale.set(1, 1, 1);
        this.fixed.add(t, band);
      }
      const end = path === IN_PATH ? path[0]! : path[path.length - 1]!;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 16), M.steelDark);
      ring.position.copy(end);
      ring.rotation.y = Math.PI / 2;
      this.fixed.add(ring);
    }
    // 실린더 앞 유리판(떼어 볼 수 있음)
    this.glass = new THREE.Group();
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(BORE + 0.02, BORE + 0.02, Y_HEAD - 0.3, 24, 1, true, -Math.PI / 2, Math.PI), P.get('car:engGlass', () => new THREE.MeshStandardMaterial({ color: 0xe4f2ff, metalness: 0.05, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })));
    gl.position.y = (Y_HEAD + 0.3) / 2;
    const glTop = new THREE.Mesh(new THREE.TorusGeometry(BORE + 0.02, 0.006, 4, 24, Math.PI), M.chrome);
    glTop.rotation.x = Math.PI / 2;
    glTop.rotation.z = Math.PI;
    glTop.position.y = Y_HEAD - 0.005;
    const glBot = glTop.clone();
    glBot.position.y = 0.305;
    this.glass.add(gl, glTop, glBot);
    g.add(this.glass);
    // 피스톤(머리 + 고리 둘 + 핀)
    const pist = new THREE.Mesh(new THREE.CylinderGeometry(BORE - 0.004, BORE - 0.004, 0.12, 24), M.alu);
    pist.position.y = 0.01;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(BORE - 0.006, BORE - 0.004, 0.012, 24), P.get('car:engCrown', () => new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.4 })));
    crown.position.y = 0.064;
    this.piston.add(pist, crown);
    for (const y of [0.04, 0.02]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(BORE - 0.003, 0.004, 4, 28), M.steelDark);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      this.piston.add(ring);
    }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 10), M.chrome);
    pin.rotation.x = Math.PI / 2;
    this.piston.add(pin);
    g.add(this.piston);
    // 연결봉(길이 1 막대를 두 점 사이로)
    this.rodMesh = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1, 0.03), M.steel);
    this.rodMesh.position.z = 0.03;
    g.add(this.rodMesh);
    // 크랭크(팔 + 무게추 + 크랭크 핀) — 원점에서 z 축으로 돈다
    const web = new THREE.Mesh(new THREE.BoxGeometry(0.08, R + 0.05, 0.03), M.steelDark);
    web.position.set(0, R / 2, 0.0);
    const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 20, 1, false, Math.PI / 2 + 0.6, Math.PI - 1.2), M.steelDark);
    cw.rotation.x = Math.PI / 2;
    const cpin = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.09, 10), M.chrome);
    cpin.rotation.x = Math.PI / 2;
    cpin.position.set(0, R, 0.03);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.66, 12), M.chrome);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = -0.12;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.02), M.red);
    handle.position.set(0, -0.07, 0.22);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 10), M.red);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0, -0.14, 0.26);
    this.crank.add(web, cw, cpin, shaft, handle, knob);
    g.add(this.crank);
    // 플라이휠(뒤쪽, 바퀴살 넷 + 칠한 표시)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.035, 8, 36), M.steelDark);
    this.flywheel.add(rim);
    for (let k = 0; k < 4; k++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.02), M.steel);
      sp.rotation.z = (k * Math.PI) / 4 + Math.PI / 8;
      this.flywheel.add(sp);
    }
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.075), M.red);
    dot.position.set(0, 0.29, 0);
    this.flywheel.add(dot);
    this.flywheel.position.z = -0.3;
    g.add(this.flywheel);
    // 크랭크실(뒤판 + 바닥 받침)
    const caseBack = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.66, 0.04), iron);
    caseBack.position.set(0, 0.0, -0.4);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.7), M.steelDark);
    base.position.set(0, -0.32, -0.14);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.2), iron);
    neck.position.set(0, 0.3, -0.1);
    this.fixed.add(caseBack, base, neck);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), M.steelDark);
      leg.position.set(s * 0.33, -0.16, -0.4);
      const brg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12), M.steelDark);
      brg.rotation.x = Math.PI / 2;
      brg.position.set(0, 0, s < 0 ? -0.38 : -0.2);
      this.fixed.add(leg, brg);
    }
    // 밸브 둘(머리 접시 + 줄기 + 용수철)
    const spring = P.get('car:engSpring', () => new THREE.MeshStandardMaterial({ color: 0x5aa0d8, metalness: 0.6, roughness: 0.35 }));
    for (const [grp, x] of [
      [this.inValve, -VX],
      [this.exValve, VX]
    ] as const) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.03, 0.016, 18), x < 0 ? P.get('car:valveIn', () => new THREE.MeshStandardMaterial({ color: 0x6fb2ee, metalness: 0.7, roughness: 0.3 })) : P.get('car:valveEx', () => new THREE.MeshStandardMaterial({ color: 0xd88a5a, metalness: 0.7, roughness: 0.3 })));
      disc.position.y = Y_HEAD - 0.008;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, CAM_Y - CAM_R - Y_HEAD, 8), M.chrome);
      stem.position.y = (CAM_Y - CAM_R + Y_HEAD) / 2;
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 10, 1, true), spring);
      coil.position.y = 1.06;
      grp.add(disc, stem, coil);
      grp.position.x = x;
      grp.position.z = 0.0;
      const hold = x < 0 ? this.inHold : this.exHold;
      hold.add(grp);
      this.valveParts.add(hold);
      // 밸브 자리(머리 아래 면의 테)
      const seat = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 4, 18), cut);
      seat.rotation.x = Math.PI / 2;
      seat.position.set(x, Y_HEAD, 0);
      this.fixed.add(seat);
    }
    // 캠 둘(바탕 원 + 네 칸 혹) + 캠 톱니 + 크랭크 톱니 + 벨트
    for (const [k, x] of [
      [0, -VX],
      [1, VX]
    ] as const) {
      const cam = new THREE.Group();
      cam.position.set(x, CAM_Y, 0);
      const baseC = new THREE.Mesh(new THREE.CylinderGeometry(CAM_R, CAM_R, 0.03, 18), M.steelDark);
      baseC.rotation.x = Math.PI / 2;
      cam.add(baseC);
      for (let s = 0; s < 4; s++) {
        const lobe = new THREE.Mesh(lobeGeo(((90 * s + 45) * Math.PI) / 180), k === 0 ? P.get('car:lobeIn', () => new THREE.MeshStandardMaterial({ color: 0x4f8fd8, metalness: 0.5, roughness: 0.4 })) : P.get('car:lobeEx', () => new THREE.MeshStandardMaterial({ color: 0xd8743f, metalness: 0.5, roughness: 0.4 })));
        cam.add(lobe);
        this.lobes[k]!.push(lobe);
      }
      const camShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8), M.chrome);
      camShaft.rotation.x = Math.PI / 2;
      camShaft.position.z = -0.12;
      cam.add(camShaft);
      this.cams.push(cam);
      this.valveParts.add(cam);
      const gear = gearMesh(0.07, 24, M.brass);
      const gg = new THREE.Group();
      gg.add(gear);
      gg.position.set(x, CAM_Y, -0.25);
      this.camGears.push(gg);
      this.valveParts.add(gg);
    }
    const cg = gearMesh(0.035, 12, M.brass);
    cg.position.z = -0.25;
    this.crank.add(cg);
    const belt = P.get('car:belt', () => new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 }));
    for (const [a, b] of [
      [new THREE.Vector3(-0.035, 0, -0.25), new THREE.Vector3(-VX - 0.07, CAM_Y, -0.25)],
      [new THREE.Vector3(0.035, 0, -0.25), new THREE.Vector3(VX + 0.07, CAM_Y, -0.25)],
      [new THREE.Vector3(-VX, CAM_Y + 0.072, -0.25), new THREE.Vector3(VX, CAM_Y + 0.072, -0.25)]
    ] as const) {
      const len = a.distanceTo(b);
      const bm = new THREE.Mesh(new THREE.BoxGeometry(0.008, len, 0.022), belt);
      placeRod(bm, a, b, len);
      bm.scale.set(1, 1, 1);
      this.valveParts.add(bm);
    }
    g.add(this.valveParts);
    // 점화 플러그(흰 사기 + 쇠 머리 + 전극)
    const cer = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.11, 12), M.white);
    cer.position.y = Y_HEAD + 0.2;
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 6), M.chrome);
    hex.position.y = Y_HEAD + 0.13;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.03, 6), M.chrome);
    tip.position.y = Y_HEAD - 0.005;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 8), M.red);
    cap.position.y = Y_HEAD + 0.27;
    this.plug.add(cer, hex, tip, cap);
    this.plug.position.z = 0.0;
    g.add(this.plug);
    this.spark = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), P.get('car:spark', () => emissive(0xfff3b0, 6)));
    this.spark.position.set(0, Y_HEAD - 0.02, 0);
    this.spark.visible = false;
    g.add(this.spark);
    // 2행정 모드의 벽 구멍(왼쪽 들어오는 구멍 · 오른쪽 나가는 구멍)
    const holeMat = P.get('car:hole', () => new THREE.MeshBasicMaterial({ color: 0x111111 }));
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.09), holeMat);
      h.position.set(s * (BORE + 0.006), s < 0 ? 0.45 : 0.49, -0.04);
      this.ports.add(h);
      const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10, 1, true), pipeMat);
      duct.rotation.z = Math.PI / 2;
      duct.position.set(s * (BORE + 0.12), s < 0 ? 0.45 : 0.49, -0.02);
      this.ports.add(duct);
    }
    this.ports.visible = false;
    g.add(this.ports);
    // 연소실 빛(색 채움): 피스톤 위 기체 색을 옅게 덮는 원기둥
    this.glowMat = new THREE.MeshBasicMaterial({ color: MIX, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    this.glow = new THREE.Mesh(new THREE.CylinderGeometry(BORE - 0.01, BORE - 0.01, 1, 20, 1, false, Math.PI / 2, Math.PI), this.glowMat);
    this.glow.renderOrder = 2;
    g.add(this.glow);
    // 붉은 고리(실패 표시) + 붉은 화살표(피스톤 실제 움직임)
    this.mark = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 6, 32), P.get('car:mark', () => emissive(0xff3b2a, 3)));
    this.mark.visible = false;
    g.add(this.mark);
    this.arrow = new THREE.Group();
    const am = P.get('car:mark', () => emissive(0xff3b2a, 3));
    const shaftA = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.01), am);
    const headA = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 3), am);
    headA.position.y = 0.14;
    this.arrow.add(shaftA, headA);
    this.arrow.position.set(BORE + 0.2, 0.6, 0.05);
    this.arrow.visible = false;
    g.add(this.arrow);
    // 기체 점
    const N = N_CYL + N_PIPE * 2;
    this.gasPos = new Float32Array(N * 3);
    this.gasCol = new Float32Array(N * 3);
    const r = rng(17);
    for (let i = 0; i < N_CYL; i++) this.seeds.push({ u: Math.sqrt(r()) * (BORE - 0.025), a: Math.PI * (0.05 + r() * 0.9), v: r() });
    for (let i = 0; i < N_PIPE; i++) this.pipeS.push((i + r() * 0.6) / N_PIPE);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.gasPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.gasCol, 3));
    const pm = new THREE.PointsMaterial({ size: 0.036 * (o.scale ?? 1), vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, sizeAttenuation: true });
    this.gas = new THREE.Points(geo, pm);
    this.gas.frustumCulled = false;
    this.gas.renderOrder = 3;
    this.gas.visible = o.gas !== false;
    g.add(this.gas);
    this.setAngle(0);
  }

  /** 캠 혹 보이기: plan[행정] = [흡기 열림, 배기 열림] */
  setCams(plan: [boolean, boolean][]): void {
    this.camPlan = plan.map((p) => [p[0], p[1]] as [boolean, boolean]);
    for (let k = 0; k < 2; k++) this.lobes[k]!.forEach((l, s) => (l.visible = !!this.camPlan[s]?.[k]));
  }

  /** 밸브를 억지로 조금 더 열기(되밀림 보이기 등) */
  setExtraLift(inn: number, ex: number): void {
    this.extraLift = [inn, ex];
  }

  /** 지금 열린 정도(0~1): 행정 칸 안에서 사인 꼴로 열렸다 닫힘 */
  lift(th: number): [number, number] {
    const deg = (((th * 180) / Math.PI) % 720 + 720) % 720;
    const s = Math.min(3, Math.floor(deg / 180));
    const f = (deg - s * 180) / 180;
    const k = Math.sin(Math.PI * f);
    const p = this.camPlan[s] ?? [false, false];
    return [p[0] ? k : 0, p[1] ? k : 0];
  }

  setAngle(th: number): void {
    this.th = th;
    const py = pinY(th);
    this.piston.position.set(0, py, 0);
    const cp = new THREE.Vector3(R * Math.sin(th), R * Math.cos(th), 0.03);
    this.crank.rotation.z = -th;
    this.flywheel.rotation.z = -th;
    placeRod(this.rodMesh, cp, new THREE.Vector3(0, py, 0.03), 1);
    for (const cam of this.cams) cam.rotation.z = -th / 2;
    for (const gg of this.camGears) gg.rotation.z = -th / 2;
    const [li, le] = this.twoStroke ? [0, 0] : this.lift(th);
    this.inValve.position.y = -LIFT * Math.min(1, li + this.extraLift[0]);
    this.exValve.position.y = -LIFT * Math.min(1, le + this.extraLift[1]);
    if (this.inValveOut) this.inValve.visible = false;
    const top = crownY(th);
    this.glow.scale.y = Math.max(0.001, Y_HEAD - top);
    this.glow.position.y = (Y_HEAD + top) / 2;
    if (this.markOn === 'piston') this.mark.position.set(0, py + 0.02, 0.0);
  }

  /** 2행정 모형으로 바꾸기 */
  setTwoStroke(on: boolean): void {
    this.twoStroke = on;
    this.valveParts.visible = !on;
    this.ports.visible = on;
    this.setAngle(this.th);
  }

  /** 붉은 고리로 부품 표시 */
  setMark(p: StrokePart, arrowDir: 0 | 1 | -1 = 0): void {
    this.markOn = p;
    this.markT = 0;
    this.mark.visible = !!p;
    this.mark.rotation.set(Math.PI / 2, 0, 0);
    this.mark.scale.setScalar(1);
    if (p === 'piston') this.mark.position.set(0, pinY(this.th) + 0.02, 0);
    const at = (x: number, y: number, z: number, k: number): void => {
      this.mark.position.set(x, y, z);
      this.mark.scale.setScalar(k);
    };
    if (p === 'inValve') at(-VX, Y_HEAD + 0.02, 0, 0.6);
    if (p === 'exValve') at(VX, Y_HEAD + 0.02, 0, 0.6);
    if (p === 'plug') at(0, Y_HEAD + 0.13, 0, 0.45);
    if (p === 'crank') {
      at(0, 0, 0.05, 1.2);
      this.mark.rotation.set(0, 0, 0);
    }
    this.arrow.visible = arrowDir !== 0;
    this.arrow.rotation.z = arrowDir < 0 ? Math.PI : 0;
  }

  /** 불꽃 한 번 */
  fire(): void {
    if (this.plugOut) return;
    this.sparkT = 0.25;
  }

  /** 기체 그리기(sim 이 준 값) + 반짝임 */
  update(dt: number, gv: GasView | null, t: number): void {
    if (this.sparkT > 0) {
      this.sparkT -= dt;
      this.spark.visible = this.sparkT > 0 && Math.sin(t * 90) > -0.3;
      this.spark.scale.setScalar(1.6 + Math.random() * 1.2);
    } else this.spark.visible = false;
    if (this.mark.visible) {
      this.markT += dt;
      (this.mark.material as THREE.MeshStandardMaterial).emissiveIntensity = 2 + Math.sin(this.markT * 8) * 1.5;
    }
    if (!gv || !this.gas.visible) {
      this.glowMat.opacity = 0;
      return;
    }
    const top = crownY(this.th);
    const col = new THREE.Color();
    const kindCol = (k: GasKind, burn: number): THREE.Color => {
      if (k === 'mix') return col.setHex(MIX);
      if (k === 'burn') return col.setHex(BURN).lerp(tmpC.setHex(FIRE_HOT), Math.max(0, 0.5 - burn));
      if (k === 'spent') return col.setHex(SPENT);
      return col.setHex(0x000000);
    };
    // 실린더 안
    const n = Math.round(Math.min(1, Math.max(0, gv.m)) * N_CYL);
    const cc = kindCol(gv.kind, gv.burn);
    const flick = gv.kind === 'burn' ? 0.15 : 0;
    for (let i = 0; i < N_CYL; i++) {
      const s = this.seeds[i]!;
      const o = i * 3;
      if (i < n) {
        const y = top + 0.008 + s.v * Math.max(0.004, Y_HEAD - top - 0.02);
        this.gasPos[o] = Math.cos(s.a) * s.u * (i % 2 ? 1 : -1);
        this.gasPos[o + 1] = y;
        this.gasPos[o + 2] = Math.sin(s.a) * s.u * 0.9 + 0.01;
        const f = 1 - flick * Math.random();
        this.gasCol[o] = cc.r * f;
        this.gasCol[o + 1] = cc.g * f;
        this.gasCol[o + 2] = cc.b * f;
      } else {
        this.gasPos[o + 1] = -50;
      }
    }
    // 흡기관(늘 혼합기가 차 있다, 흐를 때만 움직임)
    this.offIn += gv.flowIn * dt;
    this.offEx += gv.flowEx * dt;
    const v = new THREE.Vector3();
    const inc = kindCol(gv.inKind, 1).clone();
    for (let i = 0; i < N_PIPE; i++) {
      const o = (N_CYL + i) * 3;
      const s = (((this.pipeS[i]! + this.offIn) % 1) + 1) % 1;
      along(IN_PATH, s, v);
      this.gasPos[o] = v.x;
      this.gasPos[o + 1] = v.y + Math.sin(i * 7.1) * 0.012;
      this.gasPos[o + 2] = v.z + Math.cos(i * 3.3) * 0.012;
      this.gasCol[o] = inc.r;
      this.gasCol[o + 1] = inc.g;
      this.gasCol[o + 2] = inc.b;
    }
    const exc = kindCol(gv.exKind, 1).clone();
    for (let i = 0; i < N_PIPE; i++) {
      const o = (N_CYL + N_PIPE + i) * 3;
      const s = (((this.pipeS[i]! + this.offEx) % 1) + 1) % 1;
      if (this.twoStroke || s > gv.exFill) {
        this.gasPos[o + 1] = -50;
        continue;
      }
      along(EX_PATH, s, v);
      this.gasPos[o] = v.x;
      this.gasPos[o + 1] = v.y + Math.sin(i * 5.3) * 0.012;
      this.gasPos[o + 2] = v.z + Math.cos(i * 2.7) * 0.012;
      this.gasCol[o] = exc.r;
      this.gasCol[o + 1] = exc.g;
      this.gasCol[o + 2] = exc.b;
    }
    if (this.twoStroke) {
      for (let i = 0; i < N_PIPE; i++) this.gasPos[(N_CYL + i) * 3 + 1] = -50;
    }
    const geo = this.gas.geometry;
    (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    // 연소실 색 채움
    this.glowMat.color.copy(kindCol(gv.kind, gv.burn));
    const dens = gv.m / Math.max(0.05, volume(this.th));
    // 타는 기체는 범례의 주황이 또렷하게(부피가 커져도 옅어지지 않게) 진하게 채운다
    this.glowMat.opacity = gv.kind === 'none' || gv.m < 0.02 ? 0 : gv.kind === 'burn' ? 0.85 - 0.15 * gv.burn : Math.min(0.55, 0.12 * Math.min(3, dens));
  }
}

const CUT = 0xb89a6a;
const FIRE_HOT = 0xffe27a;
const tmpC = new THREE.Color();

/** 캠 혹 한 칸(바탕 원 밖으로 솟은 둥근 혹, XY 평면, 두께 z) — 방향 ang 은 −y 에서 시계 반대 방향 */
function lobeGeo(ang: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  const w = (34 * Math.PI) / 180;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = ang - w + (2 * w * i) / 12;
    const k = Math.cos(((i - 6) / 6) * (Math.PI / 2));
    const rr = CAM_R * 0.9 + LOBE * k;
    pts.push(new THREE.Vector2(Math.sin(a) * rr, -Math.cos(a) * rr));
  }
  sh.moveTo(0, 0);
  for (const p of pts) sh.lineTo(p.x, p.y);
  sh.lineTo(0, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.028, bevelEnabled: false });
  geo.translate(0, 0, -0.014);
  return geo;
}

/** 톱니바퀴(평면 톱니 판, 앞면 +z) */
function gearMesh(r: number, teeth: number, mat: THREE.Material): THREE.Mesh {
  const sh = new THREE.Shape();
  const n = teeth * 2;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = i % 2 ? r : r * 0.84;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) sh.moveTo(x, y);
    else sh.lineTo(x, y);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, r * 0.25, 0, Math.PI * 2, true);
  sh.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: false });
  geo.translate(0, 0, -0.007);
  return new THREE.Mesh(geo, mat);
}
