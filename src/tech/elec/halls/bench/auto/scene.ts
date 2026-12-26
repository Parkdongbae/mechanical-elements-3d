// ★ bench-auto 전용 장면 — 책상 하나 위에 회로판 넷(단계마다 하나만 보인다).
//   A 회로 잇기: 건전지 홀더 · 스위치 · 저항기 100 Ω · 발광 다이오드(선은 체험하는 사람이 잇는다)
//   B 직렬과 병렬: 전지 쪽 단자 둘(P = 스위치를 지난 +, N = 전류계를 지난 −)과 전구 둘
//   I 가까이 오면 돈다: 적외선 센서 모듈 → 모터 드라이버 → 기어 모터(건전지 셋 4.5 V)
//   D 어두우면 켜진다: 빛 센서와 가변 저항기로 나눈 전압 → 트랜지스터 → 저항기 · 발광 다이오드(3 V)
// 전류는 모두 rig.ts(net.ts 셈)가 맡는다. 센서가 반응하는지는 부르는 쪽(index.ts)이 정해 가지를 이어 준다.

import * as THREE from 'three';
import { type Ctx, type P3, type TagItem, BeadPool, Board, type Readout, boxG, canvasTex, cylG, cylX, gridPaper, mergeGeos, rigid, rodG, tagsIn, C_COLOR } from '../common';
import { E_AUTO as E, STATIONS, SYM } from '../data';
import { type Host, LDR_PATH, VarRes, WY, fixed, ldrParts, motorParts, moved, transistorParts } from '../gear';
import { Rig, type Wire, groupHost } from '../rig';
import { HOT, INK, arrowHead, dot, line, symAt, text, transistor } from '../sym';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { collapseStatics } from '../../../../comm/halls/mergePanels';

export const ORIGIN = new THREE.Vector3(0, 0, 110);
export const DESK = 1.0;
const Y = WY + 0.02;
const L = STATIONS['bench-auto'].labels;

export interface Unit {
  g: THREE.Group;
  rig: Rig;
  /** 손으로 이을 수 있는 단자 */
  pads: string[];
  /** 처음부터 이어져 있는 선 */
  base: Wire[];
  tags: TagItem[];
}
const tag = (text: string, x: number, z: number, y = 0.045): TagItem => ({ text, pos: [x, y, z], color: C_COLOR });

const join = (st: THREE.Group): void => {
  mergeStatic(st);
  collapseStatics(st);
};

/** 두 단자를 잇는 점퍼선의 길: 사이에 부품이 놓인 같은 줄이면 앞이나 뒤로 돌아간다 */
export function route(rig: Rig, a: string, b: string): P3[] {
  const p = rig.terms[a]!;
  const q = rig.terms[b]!;
  const flat = Math.abs(p[2] - q[2]) < 0.1 && Math.abs(p[0] - q[0]) > 0.35;
  const bow = flat ? (a === 'P' || b === 'P' ? -0.24 : 0.2) : 0;
  const n = 14;
  return Array.from({ length: n + 1 }, (_, i): P3 => {
    const t = i / n;
    const s = Math.sin(t * Math.PI);
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + s * (flat ? 0.03 : 0.08), p[2] + (q[2] - p[2]) * t + bow * Math.pow(s, 0.6)];
  });
}

/** 회로 A 의 부품(마당 겉모습에도 쓴다) */
export function partsA(c: Ctx, h: Host, pool: BeadPool, o: { frame?: THREE.Matrix4; r?: number; speed?: number } = {}): Rig {
  h.put(boxG(2.1, 0.02, 0.98, 0, 0.01, 0.16), c.M.pcb);
  const rig = new Rig(c, h, { pool, cap: 140, ...o });
  rig.cells('bat', 2, 0, 0.44, SYM.battery);
  rig.knife('sw', 0.68, -0.08, SYM.sw);
  rig.res('res', 0, -0.08, 100, SYM.res);
  rig.led('led', -0.68, -0.08, SYM.led);
  return rig;
}
/** 알맞게 이은 꼴의 하나(시범·마당) */
export const WIRES_A: [string, string][] = [['bat.b', 'sw.b'], ['sw.a', 'res.b'], ['res.a', 'led.a'], ['led.b', 'bat.a']];
export const tagsA = (): TagItem[] => [
  tag(L.battery!, 0, 0.6),
  tag(E.pin.plus, 0.36, 0.54),
  tag(E.pin.minus, -0.36, 0.54),
  tag(L.sw!, 0.68, 0.08),
  tag(L.res!, 0, 0.08),
  tag(L.led!, -0.76, 0.2),
  tag(E.pin.long, -0.44, -0.24)
];

function unitA(c: Ctx, parent: THREE.Object3D, pool: BeadPool): Unit {
  const h = groupHost(parent, join);
  const rig = partsA(c, h, pool);
  h.close();
  return { g: h.g, rig, pads: ['bat.a', 'bat.b', 'sw.a', 'sw.b', 'res.a', 'res.b', 'led.a', 'led.b'], base: [], tags: tagsA() };
}

export interface UnitB extends Unit {
  meter: Readout;
}
function unitB(c: Ctx, parent: THREE.Object3D, pool: BeadPool): UnitB {
  const h = groupHost(parent, join);
  h.put(boxG(2.36, 0.02, 1.02, 0, 0.01, 0.14), c.M.pcb);
  const rig = new Rig(c, h, { pool, cap: 200, iRef: 0.15 });
  rig.cells('bat', 2, 0, 0.48, SYM.battery);
  rig.knife('sw', 0.68, 0.48, SYM.sw);
  const meter = rig.meter('M', -0.72, 0.48, SYM.meter);
  rig.bulb('a', -0.38, -0.06, 10, SYM.lampA);
  rig.bulb('b', 0.38, -0.06, 10, SYM.lampB);
  const X = 1.02;
  rig.node('P', [X, Y, -0.06]);
  rig.node('N', [-X, Y, -0.06]);
  h.put(mergeGeos([-1, 1].map((d) => cylG(0.024, 0.03, WY + 0.012, d * X, 0.02, -0.06, 14))), c.M.brass);
  const base: Wire[] = [
    { a: 'bat.b', b: 'sw.a', path: [[0.33, Y, 0.48], [0.58, Y, 0.48]] },
    { a: 'sw.b', b: 'P', path: [[0.78, Y, 0.48], [X, Y, 0.48], [X, Y, -0.06]] },
    { a: 'N', b: 'M.a', path: [[-X, Y, -0.06], [-X, Y, 0.48], [-0.86, Y, 0.48]] },
    { a: 'M.b', b: 'bat.a', path: [[-0.58, Y, 0.48], [-0.33, Y, 0.48]] }
  ];
  h.close();
  return {
    g: h.g,
    rig,
    meter,
    base,
    pads: ['P', 'N', 'a.a', 'a.b', 'b.a', 'b.b'],
    tags: [tag(L.battery!, 0, 0.63), tag(L.sw!, 0.68, 0.63), tag(L.meter!, -0.72, 0.6), tag(L.a!, -0.38, 0.12), tag(L.b!, 0.38, 0.12), tag(E.pin.plus, X + 0.11, -0.04), tag(E.pin.minus, -X - 0.11, -0.04)]
  };
}
export const SERIES: [string, string][] = [['P', 'b.b'], ['b.a', 'a.b'], ['a.a', 'N']];
export const PARALLEL: [string, string][] = [['P', 'a.b'], ['P', 'b.b'], ['a.a', 'N'], ['b.a', 'N']];

/** 손과 센서 사이 1 cm 의 모형 길이, 0 cm 자리 */
const CM = 0.0148;
const HX0 = -0.66;
export interface UnitI extends Unit {
  /** 손까지 거리(cm), 감도(cm), 신호, 도는가 */
  pose(dt: number, dist: number, sens: number, sig: boolean, run: boolean): void;
}
function unitI(c: Ctx, parent: THREE.Object3D, pool: BeadPool): UnitI {
  const M = c.M;
  const h = groupHost(parent, join);
  h.put(boxG(2.16, 0.02, 1.16, 0.46, 0.01, 0.08), M.pcb);
  h.put(boxG(0.84, 0.02, 0.34, -1.04, 0.01, 0.06), M.pcbDark);
  const rig = new Rig(c, h, { pool, cap: 220, iRef: 0.1 });
  rig.cells('bat', 3, -0.02, -0.4, SYM.battery);
  rig.knife('sw', 0.72, -0.4, SYM.sw);
  // 적외선 센서 모듈: 두 눈이 왼쪽(손 쪽)을 본다
  const SX = -0.34;
  const SZ = 0.08;
  h.put(boxG(0.5, 0.02, 0.4, SX, 0.045, SZ + 0.05), M.green);
  h.put(mergeGeos([-0.07, 0.07].map((z) => cylX(0.038, 0.1, SX - 0.24, 0.1, SZ + z, 18))), M.black);
  h.put(boxG(0.14, 0.05, 0.1, SX - 0.1, 0.08, SZ), M.dark);
  h.put(boxG(0.09, 0.05, 0.09, SX + 0.09, 0.08, SZ), M.blue);
  const knob = rigid([[cylG(0.03, 0.03, 0.02, 0, 0, 0, 18), M.white], [boxG(0.008, 0.006, 0.05, 0, 0.022, 0), M.red]]);
  knob.position.set(SX + 0.09, 0.105, SZ);
  const lampM = new THREE.MeshStandardMaterial({ color: 0x1d4a22, emissive: 0x38ff62, emissiveIntensity: 0 });
  const lamp = new THREE.Mesh(boxG(0.03, 0.02, 0.03, SX + 0.2, 0.065, SZ - 0.08), lampM);
  // 모터 드라이버
  const RX = 0.46;
  h.put(boxG(0.56, 0.02, 0.44, RX, 0.045, 0.1), M.blue);
  h.put(boxG(0.18, 0.05, 0.16, RX, 0.08, 0.06), M.black);
  const pin = (n: string, x: number, z: number): void => {
    rig.node(n, [x, Y, z]);
    h.put(cylG(0.016, 0.02, 0.05, x, 0.03, z, 12), M.brass);
  };
  const PZ = 0.32;
  pin('ir.p', SX - 0.2, PZ);
  pin('ir.g', SX, PZ);
  pin('ir.s', SX + 0.2, PZ);
  pin('dr.s', RX - 0.2, PZ);
  pin('dr.g', RX, PZ);
  pin('dr.p', RX + 0.2, PZ);
  pin('D+', RX + 0.2, -0.08);
  pin('D-', RX - 0.2, -0.08);
  pin('O1', RX + 0.24, 0.05);
  pin('O2', RX + 0.24, 0.17);
  // 기어 모터(+x 쪽 축에 톱니바퀴)
  const MX = 1.12;
  const MZ = 0.11;
  fixed(h.put, motorParts(M), MX, 0.02, MZ);
  const wheel = rigid([
    [mergeGeos([cylX(0.1, 0.03, 0, 0, 0, 30), ...Array.from({ length: 16 }, (_, i) => boxG(0.03, 0.03, 0.024, 0, 0.108, 0).rotateX((i / 16) * Math.PI * 2))]), M.gold],
    [boxG(0.034, 0.012, 0.15, 0, 0, 0), M.red]
  ]);
  wheel.position.set(MX + 0.2, 0.13, MZ);
  // 손과 자
  h.put(boxG(0.78, 0.006, 0.09, HX0 - 0.375, 0.024, 0.27), M.cream);
  const hand = rigid([[mergeGeos([boxG(0.04, 0.17, 0.15, 0, 0, 0), ...[-0.056, -0.019, 0.019, 0.056].map((z, i) => boxG(0.034, [0.11, 0.13, 0.13, 0.1][i]!, 0.03, 0, 0.085 + [0.055, 0.065, 0.065, 0.05][i]!, z)), boxG(0.034, 0.1, 0.03, 0, 0.02, 0.095)]), M.skin]]);
  const mark = rigid([[mergeGeos([boxG(0.008, 0.012, 0.12, 0, 0, 0), new THREE.ConeGeometry(0.018, 0.04, 10).rotateX(-Math.PI / 2).translate(0, 0.004, 0.08)]), M.red]]);
  h.dyn.add(knob, lamp, wheel, hand, mark);
  // 눈금 숫자
  const ruler = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 0.09).rotateX(-Math.PI / 2).translate(HX0 - 0.375, 0.0285, 0.27),
    new THREE.MeshBasicMaterial({
      toneMapped: false,
      map: canvasTex(1040, 120, (g) => {
        g.fillStyle = c.bright ? '#fbf5e4' : '#cfc8b6';
        g.fillRect(0, 0, 1040, 120);
        g.strokeStyle = '#2b2238';
        const px = 1040 / 0.78;
        for (let v = 0; v <= 50; v += 5) {
          const x = 1040 - (0.015 + v * CM) * px;
          g.lineWidth = v % 10 ? 3 : 6;
          line(g, x, 0, x, v % 10 ? 28 : 44);
          if (v % 10 === 0) text(g, String(v), x, 82, 50, '#2b2238');
        }
      })
    })
  );
  h.dyn.add(ruler);
  // 가지: 전원 → 드라이버 → 전동기, 센서 전원, 신호
  const top = 0.075;
  rig.add({ id: 'din', k: 'link', a: 'D+', b: 'O1', off: true }, [[RX + 0.2, Y, -0.08], [RX + 0.2, top, -0.02], [RX + 0.24, Y, 0.05]]);
  rig.add({ id: 'mo', k: 'res', a: 'mo.a', b: 'mo.b', r: 45 }, moved([[-0.13, WY, -0.05], [-0.1, 0.12, -0.035], [-0.02, 0.2, 0], [-0.1, 0.12, 0.035], [-0.13, WY, 0.05]], MX, MZ, 0, 0.02));
  rig.add({ id: 'dout', k: 'link', a: 'O2', b: 'D-' }, [[RX + 0.24, Y, 0.17], [RX + 0.12, top, 0.2], [RX - 0.14, top, 0.16], [RX - 0.2, Y, -0.08]]);
  rig.add({ id: 'dp', k: 'link', a: 'D+', b: 'dr.p' }, [[RX + 0.2, Y, -0.08], [RX + 0.14, top, 0.1], [RX + 0.2, Y, PZ]]);
  rig.add({ id: 'dg', k: 'link', a: 'dr.g', b: 'D-' }, [[RX, Y, PZ], [RX - 0.08, top, 0.22], [RX - 0.17, top, 0.1], [RX - 0.2, Y, -0.08]]);
  rig.add({ id: 'dsig', k: 'res', a: 'dr.s', b: 'D-', r: 4700 }, [[RX - 0.2, Y, PZ], [RX - 0.24, top, 0.12], [RX - 0.2, Y, -0.08]]);
  rig.add({ id: 'ir', k: 'res', a: 'ir.p', b: 'ir.g', r: 1000, off: true }, [[SX - 0.2, Y, PZ], [SX - 0.1, 0.11, SZ], [SX, Y, PZ]]);
  rig.add({ id: 'isig', k: 'link', a: 'ir.p', b: 'ir.s', off: true }, [[SX - 0.2, Y, PZ], [SX - 0.1, 0.11, SZ], [SX + 0.16, 0.07, SZ + 0.08], [SX + 0.2, Y, PZ]]);
  const base: Wire[] = [
    { a: 'bat.b', b: 'sw.a', path: [[0.43, Y, -0.4], [0.62, Y, -0.4]] },
    { a: 'sw.b', b: 'D+', path: [[0.82, Y, -0.4], [0.96, Y, -0.4], [0.96, Y, -0.22], [RX + 0.2, Y, -0.22], [RX + 0.2, Y, -0.08]] },
    { a: 'D-', b: 'bat.a', path: [[RX - 0.2, Y, -0.08], [RX - 0.2, Y, -0.24], [-0.6, Y, -0.24], [-0.6, Y, -0.4], [-0.47, Y, -0.4]] },
    { a: 'O1', b: 'mo.a', path: [[RX + 0.24, Y, 0.05], [MX - 0.13, Y, MZ - 0.05]] },
    { a: 'mo.b', b: 'O2', path: [[MX - 0.13, Y, MZ + 0.05], [RX + 0.24, Y, 0.17]] }
  ];
  h.close();
  let spin = 0;
  return {
    g: h.g,
    rig,
    base,
    pads: ['ir.p', 'ir.g', 'ir.s', 'dr.s', 'dr.g', 'dr.p'],
    tags: [
      tag(L.battery!, -0.02, -0.3, 0.13),
      tag(L.sw!, 1.1, -0.38),
      tag(L.ir!, SX - 0.02, -0.12, 0.05),
      tag(L.driver!, RX + 0.02, -0.12, 0.13),
      tag(L.motor!, MX + 0.08, 0.27),
      tag(L.ruler!, HX0 - 0.36, 0.4),
      ...(['p', 'g', 's'] as const).map((k, i) => tag(E.pin[k], SX - 0.2 + i * 0.2, PZ - 0.1, 0.115)),
      ...(['s', 'g', 'p'] as const).map((k, i) => tag(E.pin[k], RX - 0.2 + i * 0.2, PZ - 0.1, 0.115))
    ],
    pose(dt, dist, sens, sig, run) {
      hand.position.set(HX0 - 0.02 - dist * CM, 0.13, 0.08);
      mark.position.set(HX0 - sens * CM, 0.035, 0.19);
      knob.rotation.y = 2.2 - ((sens - 2) / 28) * 4.4;
      lampM.emissiveIntensity = sig ? 4 : 0;
      if (run) spin += dt * 4;
      wheel.rotation.x = spin;
    }
  };
}
/** 센서와 드라이버를 잇는 세 선이 겹치지 않게: 안쪽(신호)일수록 앞으로 덜 나온다 */
export function pinRoute(rig: Rig, a: string, b: string): P3[] {
  const p = rig.terms[a]!;
  const q = rig.terms[b]!;
  const out = 0.09 + Math.abs(p[0] - q[0]) * 0.16;
  const n = 14;
  return Array.from({ length: n + 1 }, (_, i): P3 => {
    const t = i / n;
    const s = Math.pow(Math.sin(t * Math.PI), 0.5);
    return [p[0] + (q[0] - p[0]) * t, p[1] + s * 0.05, p[2] + s * out];
  });
}

export interface UnitD extends Unit {
  /** 자리를 바로잡았는가, 밝기 0~100, 기준 */
  seat(ok: boolean): void;
  pose(light: number, th: number): void;
}
function unitD(c: Ctx, parent: THREE.Object3D, pool: BeadPool): UnitD {
  const M = c.M;
  const h = groupHost(parent, join);
  h.put(boxG(2.5, 0.02, 1.16, 0.06, 0.01, 0.03), M.pcb);
  const rig = new Rig(c, h, { pool, cap: 150 });
  const ZR = -0.42;
  const ZG = 0.48;
  rig.cells('bat', 2, -0.62, ZR, SYM.battery);
  rig.knife('sw', 0.02, ZR, SYM.sw);
  const CX = 0.34;
  // 앞뒤로 놓인 두 자리: b 끝이 뒤(+ 줄), a 끝이 앞(접지 줄)
  rig.add({ id: 'up', k: 'res', a: 'J', b: 'U', r: 2000 }, moved(LDR_PATH, CX, -0.2, Math.PI / 2, 0.02));
  rig.add({ id: 'dn', k: 'res', a: 'G1', b: 'J3', r: 2000 }, moved(LDR_PATH, CX, 0.24, Math.PI / 2, 0.02));
  const ldr = rigid(ldrParts(M));
  ldr.rotation.y = Math.PI / 2;
  h.dyn.add(ldr);
  const vr = new VarRes(c, h.dyn, 0, 0);
  vr.g.rotation.y = Math.PI / 2;
  // 트랜지스터: 왼쪽 베이스 · 가운데 컬렉터 · 오른쪽 이미터
  const TX = 0.68;
  const TZ = 0.04;
  const legs: [P3, P3, P3] = [[-0.13, WY, 0], [0, WY, -0.12], [0.13, WY, 0.06]];
  fixed(h.put, transistorParts(M, legs, 1.15), TX, 0.02, TZ);
  rig.node('B', [TX - 0.13, Y, TZ]);
  rig.node('C', [TX, Y, TZ - 0.12]);
  rig.node('E', [TX + 0.13, Y, TZ + 0.06]);
  rig.add({ id: 'tr', k: 'link', a: 'C', b: 'E', off: true }, [[TX, Y, TZ - 0.12], [TX, 0.21, TZ], [TX + 0.04, 0.18, TZ + 0.02], [TX + 0.13, Y, TZ + 0.06]]);
  rig.add({ id: 'be', k: 'res', a: 'B', b: 'E', r: 10000, off: true }, [[TX - 0.13, Y, TZ], [TX - 0.04, 0.18, TZ + 0.02], [TX + 0.04, 0.18, TZ + 0.02], [TX + 0.13, Y, TZ + 0.06]]);
  rig.res('res', 1.16, -0.24, 100, SYM.res, Math.PI / 2);
  rig.led('led', 0.94, -0.08, SYM.led);
  rig.node('R', [CX, Y, ZR]);
  rig.node('GJ', [CX, Y, ZG]);
  rig.node('GE', [TX + 0.13, Y, ZG]);
  const base: Wire[] = [
    { a: 'bat.b', b: 'sw.a', path: [[-0.29, Y, ZR], [-0.08, Y, ZR]] },
    { a: 'sw.b', b: 'R', path: [[0.12, Y, ZR], [CX, Y, ZR]] },
    { a: 'R', b: 'U', path: [[CX, Y, ZR], [CX, Y, -0.34]] },
    { a: 'R', b: 'res.b', path: [[CX, Y, ZR], [1.16, Y, ZR], [1.16, Y, -0.4]] },
    { a: 'J', b: 'B', path: [[CX, Y, -0.06], [CX, Y, TZ], [TX - 0.13, Y, TZ]] },
    { a: 'J', b: 'J3', path: [[CX, Y, -0.06], [CX, Y, 0.1]] },
    { a: 'G1', b: 'GJ', path: [[CX, Y, 0.38], [CX, Y, ZG]] },
    { a: 'res.a', b: 'led.a', path: [[1.16, Y, -0.08], [1.06, Y, -0.08]] },
    { a: 'led.b', b: 'C', path: [[0.82, Y, -0.08], [TX, Y, -0.08]] },
    { a: 'E', b: 'GE', path: [[TX + 0.13, Y, TZ + 0.06], [TX + 0.13, Y, ZG]] },
    { a: 'GE', b: 'GJ', path: [[TX + 0.13, Y, ZG], [CX, Y, ZG]] },
    { a: 'GJ', b: 'bat.a', path: [[CX, Y, ZG], [-1.08, Y, ZG], [-1.08, Y, ZR], [-0.95, Y, ZR]] }
  ];
  // 빛 센서 위의 등과 그늘 판
  const cone = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false });
  const lampG = new THREE.Group();
  lampG.add(rigid([[mergeGeos([new THREE.CylinderGeometry(0.03, 0.08, 0.09, 22).translate(0, 0.5, 0), rodG([0, 0.54, 0], [-0.3, 0.62, 0], 0.01), rodG([-0.3, 0.62, 0], [-0.3, 0, 0], 0.012), cylG(0.07, 0.08, 0.02, -0.3, 0, 0, 22)]), M.steel]]), new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.33, 24, 1, true).translate(0, 0.29, 0), cone));
  h.dyn.add(lampG);
  const card = rigid([[boxG(0.24, 0.012, 0.24, 0, 0, 0), M.dark], [boxG(0.012, 0.03, 0.24, -0.12, 0, 0), M.yellow]]);
  h.dyn.add(card);
  h.close();
  let lz = 0.24;
  let ldrTag: THREE.Mesh | null = null;
  let vrTag: THREE.Mesh | null = null;
  return {
    g: h.g,
    rig,
    base,
    pads: [],
    tags: [tag(L.battery!, -0.62, -0.26), tag(L.sw!, -0.13, -0.28), tag(L.tr!, TX + 0.24, TZ + 0.24), tag(SYM.res, 1.32, -0.18), tag(L.led!, 1.02, 0.06), tag(E.pin.ground, -0.7, 0.58), tag(E.pin.rail, 0.66, -0.57)],
    seat(ok) {
      ldrTag ??= tagsIn(h.g, [tag(L.ldr!, 0, 0.0)], 0.038);
      vrTag ??= tagsIn(h.g, [tag(L.vr!, 0, 0.0)], 0.038);
      lz = ok ? 0.24 : -0.2;
      const vz = ok ? -0.2 : 0.24;
      ldr.position.set(CX, 0.02, lz);
      vr.g.position.set(CX, 0.02, vz);
      lampG.position.set(CX, 0.02, lz);
      ldrTag.position.set(CX - 0.5, 0, lz + 0.12);
      vrTag.position.set(CX - 0.5, 0, vz + 0.12);
    },
    pose(light, th) {
      cone.opacity = 0.05 + (light / 100) * 0.4;
      vr.turn(th / 100);
      // 그늘 판이 밝기만큼 비켜난다
      // 왼쪽 앞으로 비켜난다: 트랜지스터를 덮지 않고 등 기둥도 지나지 않게
      card.position.set(CX + 0.02 - (light / 100) * 0.24, 0.24, lz + (light / 100) * 0.28);
    }
  };
}

export interface AutoScene {
  group: THREE.Group;
  a: Unit;
  b: UnitB;
  i: UnitI;
  d: UnitD;
  boards: Board[];
  /** 그림판에 줄 상태 */
  look: { sig: boolean; run: boolean; pins: Record<string, string>; ok: boolean };
  show(k: 0 | 1 | 2 | 3): void;
}

export function buildAutoScene(c: Ctx): AutoScene {
  const group = new THREE.Group();
  group.name = 'bench:autoScene';
  group.position.copy(ORIGIN);
  group.visible = false;
  c.kit.root.add(group);
  const M = c.M;
  const st = new THREE.Group();
  group.add(st);
  st.add(new THREE.Mesh(boxG(3.4, 0.08, 1.9, 0, DESK - 0.04, 0), M.plinthTop));
  for (const x of [-1.5, 1.5]) for (const z of [-0.8, 0.8]) st.add(new THREE.Mesh(boxG(0.1, DESK - 0.08, 0.1, x, (DESK - 0.08) / 2, z), M.grey));
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 12).translate(0, 4, -4.2),
    new THREE.MeshBasicMaterial({
      map: canvasTex(512, 256, (g) => {
        const gr = g.createRadialGradient(256, 130, 20, 256, 128, 300);
        gr.addColorStop(0, c.bright ? '#ece3f6' : '#33283f');
        gr.addColorStop(1, c.bright ? '#b3a0cc' : '#120d18');
        g.fillStyle = gr;
        g.fillRect(0, 0, 512, 256);
      }),
      fog: false,
      toneMapped: false
    })
  );
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 16).rotateX(-Math.PI / 2).translate(0, 0, 3), new THREE.MeshStandardMaterial({ color: c.bright ? 0xa694bd : 0x272030, roughness: 0.85 }));
  group.add(wall, floor);
  const pool = new BeadPool(group, c.bright, 760);
  pool.mesh.position.y = DESK;
  const hold = new THREE.Group();
  hold.position.y = DESK;
  group.add(hold);
  const a = unitA(c, hold, pool);
  const b = unitB(c, hold, pool);
  const i = unitI(c, hold, pool);
  const d = unitD(c, hold, pool);
  d.seat(true);
  const units: Unit[] = [a, b, i, d];
  const look: AutoScene['look'] = { sig: false, run: false, pins: {}, ok: true };
  const BH = 0.72;
  const mk = (u: Unit, x: number, w: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void): Board => {
    const bd = new Board(1024, Math.round((1024 * BH) / w), w, BH, (g, W, H) => {
      gridPaper(g, W, H, c.bright, C_COLOR);
      draw(g, W, H);
    });
    bd.mesh.position.set(x, 0.3 + BH / 2, -0.72);
    u.g.add(bd.mesh);
    const fr = rigid([[mergeGeos([boxG(w + 0.04, BH + 0.04, 0.03, x, 0.3 + BH / 2, -0.74), ...[-1, 1].map((s) => boxG(0.035, 0.32, 0.035, x + s * w * 0.38, 0.16, -0.75))]), M.steel]]);
    u.g.add(fr);
    return bd;
  };
  const flat = (cx: number, kx: number, z0: number, z1: number, y0: number, y1: number) => (x: number, z: number): [number, number] => [512 + (x - cx) * kx, y0 + ((z - z0) / (z1 - z0)) * (y1 - y0)];
  const boards = [
    mk(a, 0, 1.76, (g, _W, H) => a.rig.plan(g, flat(0, 500, -0.08, 0.44, 100, H - 90), { a: 56, fs: 28, name: { led: [0, -58], sw: [0, -56], res: [0, -46], bat: [0, 64] } })),
    mk(b, 0, 1.76, (g, _W, H) => b.rig.plan(g, flat(0, 430, -0.06, 0.48, 150, H - 80), { a: 50, fs: 25, name: { bat: [0, 58], sw: [0, 42] } })),
    mk(i, 0.2, 1.9, (g, _W, H) => {
      const hot = look.run;
      g.lineWidth = 6;
      g.strokeStyle = g.fillStyle = INK;
      const top = 62;
      const yb = 206;
      symAt(g, { k: 'battery', n: 3, name: SYM.battery }, 330, top, { a: 60, fs: 24, dx: -68, dy: 32 });
      symAt(g, { k: i.rig.knives.sw!.want ? 'swClosed' : 'swOpen', name: SYM.sw }, 560, top, { a: 54, fs: 24, dy: 40 });
      line(g, 390, top, 506, top);
      line(g, 614, top, 690, top, 690, yb - 58);
      line(g, 270, top, 230, top, 230, 134, 530, 134, 530, yb - 58);
      const box = (x: number, w: number, s: string, lit: boolean): void => {
        g.fillStyle = lit ? 'rgba(255,190,60,.55)' : '#ffffff';
        g.fillRect(x - w / 2, yb - 58, w, 100);
        g.strokeRect(x - w / 2, yb - 58, w, 100);
        text(g, s, x, yb - 8, 27, INK, 'center', w - 16);
      };
      box(250, 236, L.ir!, look.sig);
      box(610, 250, L.driver!, hot);
      symAt(g, { k: 'motor', name: L.motor }, 880, yb - 8, { a: 60, fs: 24, dy: 68 });
      line(g, 735, yb - 36, 820, yb - 36, 820, yb - 8);
      line(g, 735, yb + 24, 940, yb + 24, 940, yb - 8);
      // 세 선: 센서 전원·접지·신호 ↔ 드라이버 신호·접지·전원
      const sx: Record<string, number> = { 'ir.p': 170, 'ir.g': 250, 'ir.s': 330, 'dr.s': 530, 'dr.g': 610, 'dr.p': 690 };
      const nm: Record<string, string> = { p: E.pin.p, g: E.pin.g, s: E.pin.s };
      for (const k in sx) {
        g.fillStyle = INK;
        dot(g, sx[k]!, yb + 42, 8);
        text(g, nm[k.split('.')[1]!]!, sx[k]! + (k[0] === 'i' ? -30 : 30), yb + 60, 20, INK);
      }
      Object.entries(look.pins).forEach(([p, q]) => {
        const yy = H - 26 - (3 - Math.abs(sx[p]! - sx[q]!) / 180) * 18;
        g.strokeStyle = p === 'ir.s' && look.sig ? HOT : INK;
        line(g, sx[p]!, yb + 42, sx[p]!, yy, sx[q]!, yy, sx[q]!, yb + 42);
      });
      g.strokeStyle = INK;
      if (hot) {
        g.fillStyle = HOT;
        arrowHead(g, 455, top, 0, 15);
        arrowHead(g, 690, 105, Math.PI / 2, 15);
        arrowHead(g, 380, 134, Math.PI, 15);
        arrowHead(g, 784, yb - 36, 0, 14);
        arrowHead(g, 850, yb + 24, Math.PI, 14);
      }
    }),
    mk(d, 0.1, 1.9, (g, _W, H) => {
      g.lineWidth = 6;
      g.strokeStyle = g.fillStyle = INK;
      const y0 = 48;
      const y1 = H - 40;
      const m = (y0 + y1) / 2;
      const on = d.rig.I('tr') > 0;
      symAt(g, { k: 'battery', n: 2, name: SYM.battery }, 90, m, { rot: -Math.PI / 2, a: 56, fs: 24, dx: 46, dy: 0, align: 'left' });
      line(g, 90, m - 56, 90, y0, 200, y0);
      symAt(g, { k: d.rig.knives.sw!.want ? 'swClosed' : 'swOpen', name: SYM.sw }, 250, y0, { a: 50, fs: 24, dy: 36 });
      line(g, 300, y0, 880, y0, 880, y0 + 14);
      const CX = 420;
      const h1 = (m - y0) / 2;
      const up = look.ok ? 'var' : 'ldr';
      for (const [k, y] of [[up, y0 + h1], [up === 'var' ? 'ldr' : 'var', m + h1]] as const) {
        symAt(g, { k, name: k === 'ldr' ? SYM.ldr : SYM.vr }, CX, y, { rot: Math.PI / 2, a: Math.min(52, h1), fs: 24, dx: -42, dy: 0, align: 'right' });
      }
      line(g, CX, y0, CX, y0 + h1 - Math.min(52, h1));
      line(g, CX, y0 + h1 + Math.min(52, h1), CX, m + h1 - Math.min(52, h1));
      line(g, CX, m + h1 + Math.min(52, h1), CX, y1);
      const r = 40;
      const tx = 600;
      transistor(g, tx, m, r);
      text(g, SYM.tr, tx + 54, m + 4, 24, INK, 'left');
      line(g, CX, m, tx - 1.6 * r, m);
      const ex = tx + 0.42 * r;
      line(g, ex, m + 1.6 * r, ex, y1);
      const ly = m - 1.6 * r;
      symAt(g, { k: 'led', name: SYM.led, lit: on ? 0.6 : 0 }, 735, ly, { rot: Math.PI, a: 50, fs: 23, dy: -44, dx: 0 });
      line(g, ex, ly, 685, ly);
      line(g, 785, ly, 880, ly);
      symAt(g, { k: 'res', name: SYM.res }, 880, (y0 + 14 + ly) / 2, { rot: Math.PI / 2, a: (ly - y0 - 14) / 2, fs: 24, dx: 30, dy: 0, align: 'left' });
      line(g, ex, y1, 90, y1, 90, m + 56);
      dot(g, CX, y0, 8);
      dot(g, CX, m, 8);
      dot(g, CX, y1, 8);
      if (on) {
        g.fillStyle = HOT;
        arrowHead(g, 650, y0, 0, 15);
        arrowHead(g, 830, ly, Math.PI, 14);
        arrowHead(g, 250, y1, Math.PI, 15);
      }
    })
  ];
  units.forEach((u) => {
    tagsIn(u.g, u.tags, 0.038);
    u.g.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (!mesh.isMesh || (mesh.material as THREE.Material).transparent) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
  });
  mergeStatic(st);
  collapseStatics(st);
  st.traverse((m) => {
    (m as THREE.Mesh).receiveShadow = true;
  });
  const key = new THREE.SpotLight(0xfff6ea, c.bright ? 90 : 55, 0, 0.6, 0.6, 2);
  key.position.set(-1.4, 4.4, 3.2);
  key.target.position.set(0, DESK, 0);
  if (c.kit.quality === 'high') {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
  }
  group.add(key, key.target, new THREE.HemisphereLight(0xf8f2ff, 0x6d5c84, c.bright ? 1.5 : 0.75));
  return {
    group,
    a,
    b,
    i,
    d,
    boards,
    look,
    show: (k) =>
      units.forEach((u, j) => {
        u.g.visible = j === k;
        if (j !== k) u.rig.hide();
      })
  };
}
