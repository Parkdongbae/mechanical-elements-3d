// ★ 회로 모형 셋 + 전용 장면.
//   RigA: 전지 3 V(+ 오른쪽) → 스위치 → 전류계 → 저항기(또는 빈 자리를 이은 전선) → 발광 다이오드 → 전지 −.
//   RigB: 교류 전원 → 스위치 → 다이오드 자리(전선 · 순방향 · 거꾸로) → 저항기(짐). 마당 겉모습에도 쓴다.
//   RigC: 다이오드 넷을 마름모로. 교류는 마름모 바깥(왼쪽·오른쪽 꼭짓점), 저항기는 마름모 안(앞 → 뒤로 늘 한 방향).
// 전류는 스위치 날이 닿은 때에만 흐르고, 막힌 반 바퀴 동안에는 알갱이가 하나도 없다.

import * as THREE from 'three';
import { type Ctx, type P3, type TagItem, BeadPool, Board, Flow, Scope, type Readout, tagSheet, boxG, cylG, wireG, mergeGeos, rigid, canvasTex, gridPaper, C_COLOR } from '../common';
import { E_DIO as E, STATIONS, SYM } from '../data';
import { AC_H, DIO_H, DIO_PATH, KNIFE_H, Knife, LED_H, Led, RES_H, RES_PATH, WY, acFace, acParts, digitalMeter, diodeParts, fixed, fixedCells, moved, resistorParts, reversed } from '../gear';
import { HOT, INK, type SymItem, arrowHead, dot, line, schem, symAt, text } from '../sym';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { collapseStatics } from '../../../../comm/halls/mergePanels';
import { I_MAX, type Seat, type SetA, V_AC, currentA, outOf } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 110);
/** 책상 윗면 높이(전용 장면) */
export const DESK = 1.0;

const L = STATIONS['semi-diode'].labels;
const B = 0.02;
const y = WY + B;
const BZ = -0.22;
const FZ = 0.36;
const EX = 0.92;

abstract class Rig {
  readonly group = new THREE.Group();
  readonly fixed = new THREE.Group();
  readonly knife: Knife;
  live = false;
  protected put = (g: THREE.BufferGeometry, m: THREE.Material): void => {
    this.fixed.add(new THREE.Mesh(g, m));
  };
  constructor(protected c: Ctx, kx: number, kz: number, d0: number, d1: number) {
    this.put(boxG(2.06, B, d1 - d0, 0, B / 2, (d0 + d1) / 2), c.M.pcb);
    this.knife = new Knife(c, { dyn: this.group, put: this.put }, kx, kz, B);
  }
  protected stand(b: Board, x: number, w: number, h: number): void {
    b.mesh.position.set(x, 0.34 + h / 2, -0.62);
    this.group.add(b.mesh);
    this.put(boxG(w + 0.04, h + 0.04, 0.03, x, 0.34 + h / 2, -0.64), this.c.M.steel);
    this.put(mergeGeos([-1, 1].map((s) => boxG(0.035, 0.34, 0.035, x + s * w * 0.38, 0.17, -0.65))), this.c.M.steel);
  }
  abstract tags(): TagItem[];
}

export class RigA extends Rig {
  readonly set: SetA = { rev: false, res: true };
  readonly flow: Flow;
  private res: THREE.Object3D;
  private bare: THREE.Object3D;
  private led: Led;
  private meter: Readout;
  private board: Board;
  private paths: [P3[], P3[]];
  private static BX = -0.35;
  private static KX = 0.45;
  private static AX = 0.58;
  private static RX = 0.1;
  private static LX = -0.44;
  constructor(c: Ctx, pool: BeadPool) {
    super(c, RigA.KX, BZ, -0.42, 0.56);
    const { BX, KX, AX, RX, LX } = RigA;
    const M = c.M;
    fixedCells(c, this.put, 2, BX, BZ, 0.11);
    this.meter = digitalMeter(c, { dyn: this.group, put: this.put }, AX, FZ, B);
    this.res = rigid(resistorParts(M));
    this.res.position.set(RX, B, FZ);
    this.bare = rigid([[wireG([[RX - RES_H, y, FZ], [RX + RES_H, y, FZ]], 0.012), M.wire], [mergeGeos([-1, 1].map((d) => cylG(0.018, 0.022, 0.06, RX + d * RES_H, B, FZ, 12))), M.brass]]);
    this.led = new Led(c, this.group, LX, FZ);
    this.led.g.position.y = B;
    this.group.add(this.res, this.bare);
    const w1: P3[] = [[BX + 0.24, 0.11, BZ], [BX + 0.34, y, BZ], [KX - KNIFE_H, 0.075, BZ]];
    const w2: P3[] = [[KX + KNIFE_H, 0.075, BZ], [EX, y, BZ], [EX, y, FZ], [AX + 0.14, y, FZ]];
    const w3: P3[] = [[AX - 0.14, y, FZ], [RX + RES_H, y, FZ]];
    const w4: P3[] = [[RX - RES_H, y, FZ], [LX + LED_H, y, FZ]];
    const w5: P3[] = [[LX - LED_H, y, FZ], [-EX, y, FZ], [-EX, y, BZ], [BX - 0.34, y, BZ], [BX - 0.24, 0.11, BZ]];
    this.put(mergeGeos([w1, w2, w3, w4, w5].map((w) => wireG(w, 0.012))), M.wire);
    const a: P3[] = [...w1, [KX - KNIFE_H, 0.1, BZ], [KX + KNIFE_H, 0.1, BZ], ...w2, ...w3];
    const z: P3[] = [...w4, ...moved(Led.path(), LX, FZ, 0, B), ...w5, [BX - 0.22, 0.166, BZ], [BX + 0.22, 0.166, BZ]];
    this.paths = [[...a, ...z], [...a, ...moved(reversed(RES_PATH), RX, FZ, 0, B), ...z]];
    this.flow = new Flow(pool, 48, this.paths[1], null, 0.0145);
    this.board = new Board(1024, 400, 1.6, 0.625, (g, W, H) => {
      gridPaper(g, W, H, c.bright, C_COLOR);
      const r: SymItem = this.set.res ? { k: 'res', name: SYM.res } : { k: 'wire' };
      schem(
        g,
        100,
        96,
        W - 100,
        H - 96,
        {
          top: [{ k: 'battery', n: 2, name: SYM.battery }, { k: this.knife.want ? 'swClosed' : 'swOpen', name: SYM.sw }],
          bottom: [{ k: 'box', name: SYM.meter, a: 74 }, r, { k: 'led', name: SYM.led, rev: this.set.rev, lit: this.live ? currentA(this.set) / I_MAX : 0 }]
        },
        { live: this.live, a: 54, fs: 32, lw: 7 }
      );
    });
    this.stand(this.board, 0, 1.6, 0.625);
    this.sync();
  }
  sync(): void {
    this.res.visible = this.set.res;
    this.bare.visible = !this.set.res;
    this.led.g.rotation.y = this.set.rev ? Math.PI : 0;
    this.flow.setPath(this.paths[this.set.res ? 1 : 0]);
  }
  update(dt: number): void {
    this.knife.update(dt);
    const i = this.knife.closed ? currentA(this.set) : 0;
    this.live = i > 0;
    this.led.set(i / I_MAX);
    this.meter.set(`${i} mA`);
    this.flow.run(dt, this.live ? 0.2 : 0);
    this.board.sync([this.set.rev, this.set.res, this.knife.want, this.live].join());
  }
  tags(): TagItem[] {
    const { BX, KX, AX, RX, LX } = RigA;
    return [
      { text: L.battery!, pos: [BX, 0.05, BZ + 0.13], color: C_COLOR },
      { text: L.sw!, pos: [KX, 0.045, BZ + 0.13], color: C_COLOR },
      { text: L.meter!, pos: [AX, 0.045, FZ + 0.12], color: C_COLOR },
      { text: L.res!, pos: [RX, 0.045, FZ + 0.12], color: C_COLOR },
      { text: L.led!, pos: [LX, 0.045, FZ + 0.12], color: C_COLOR }
    ];
  }
}

export class RigB extends Rig {
  seat: Seat = 1;
  v = 0;
  out = 0;
  readonly flow: Flow;
  readonly scope: Scope;
  private seats: THREE.Object3D[];
  private board: Board;
  private paths: [P3[], P3[]];
  private static BX = -0.35;
  private static KX = 0.45;
  private static SX = 0.36;
  private static LX = -0.34;
  constructor(c: Ctx, pool: BeadPool, beadR: number) {
    super(c, RigB.KX, BZ, -0.42, 0.56);
    const { BX, KX, SX, LX } = RigB;
    const M = c.M;
    for (const [g, m] of acParts(M)) this.put(g.translate(BX, B, BZ), m);
    this.group.add(acFace(BX, B, BZ));
    fixed(this.put, resistorParts(M), LX, B, FZ);
    const wire = rigid([[wireG([[-DIO_H, WY, 0], [DIO_H, WY, 0]], 0.012), M.wire], [mergeGeos([-1, 1].map((d) => cylG(0.018, 0.022, 0.06, d * DIO_H, 0, 0, 12))), M.brass]]);
    const fw = rigid(diodeParts(M));
    fw.rotation.y = Math.PI;
    const bw = rigid(diodeParts(M));
    this.seats = [wire, fw, bw];
    for (const o of this.seats) {
      o.position.set(SX, B, FZ);
      this.group.add(o);
    }
    const w1: P3[] = [[BX + AC_H, y, BZ], [KX - KNIFE_H, 0.075, BZ]];
    const w2: P3[] = [[KX + KNIFE_H, 0.075, BZ], [EX, y, BZ], [EX, y, FZ], [SX + DIO_H, y, FZ]];
    const w3: P3[] = [[SX - DIO_H, y, FZ], [LX + RES_H, y, FZ]];
    const w4: P3[] = [[LX - RES_H, y, FZ], [-EX, y, FZ], [-EX, y, BZ], [BX - AC_H, y, BZ]];
    this.put(mergeGeos([w1, w2, w3, w4].map((w) => wireG(w, 0.012))), M.wire);
    const a: P3[] = [...w1, [KX - KNIFE_H, 0.1, BZ], [KX + KNIFE_H, 0.1, BZ], ...w2];
    const z: P3[] = [...w3, ...moved(reversed(RES_PATH), LX, FZ, 0, B), ...w4];
    this.paths = [[...a, ...z], [...a, ...moved(reversed(DIO_PATH), SX, FZ, 0, B), ...z]];
    this.flow = new Flow(pool, 48, this.paths[1], null, beadR);
    this.board = new Board(880, 560, 0.96, 0.61, (g, W, H) => {
      gridPaper(g, W, H, c.bright, C_COLOR);
      const d: SymItem = this.seat ? { k: 'diode', rev: this.seat === 2, name: SYM.diode } : { k: 'wire' };
      schem(
        g,
        90,
        130,
        W - 90,
        H - 130,
        { top: [{ k: 'ac', name: SYM.ac }, { k: this.knife.want ? 'swClosed' : 'swOpen', name: SYM.sw }], bottom: [d, { k: 'res', name: SYM.res }] },
        { live: this.live, back: this.out < 0, a: 66, fs: 40, lw: 8 }
      );
    });
    this.stand(this.board, -0.52, 0.96, 0.61);
    this.scope = new Scope(c, 0.98, 0.61, C_COLOR, [E.scope.in, E.scope.out], '0');
    this.stand(this.scope.board, 0.52, 0.98, 0.61);
    this.sync();
  }
  sync(): void {
    this.seats.forEach((o, i) => (o.visible = i === this.seat));
    this.flow.setPath(this.paths[this.seat ? 1 : 0]);
  }
  /** v = 지금 교류 전압(V) */
  update(dt: number, v: number): void {
    this.knife.update(dt);
    this.v = v;
    this.out = this.knife.closed ? outOf(v, this.seat) : 0;
    this.live = this.out !== 0;
    this.flow.run(dt, (this.out / V_AC) * 0.55);
    this.scope.push(dt, v / V_AC, this.out / V_AC);
    this.board.sync([this.seat, this.knife.want, Math.sign(this.out)].join());
  }
  tags(): TagItem[] {
    const { BX, KX, SX, LX } = RigB;
    return [
      { text: L.ac!, pos: [BX, 0.045, BZ + 0.15], color: C_COLOR },
      { text: L.sw!, pos: [KX, 0.045, BZ + 0.13], color: C_COLOR },
      { text: L.diode!, pos: [SX, 0.045, FZ + 0.12], color: C_COLOR },
      { text: L.load!, pos: [LX, 0.045, FZ + 0.12], color: C_COLOR }
    ];
  }
}

export class RigC extends Rig {
  out = 0;
  readonly flows: [Flow, Flow];
  readonly scope: Scope;
  private board: Board;
  private sign = 0;
  private static D = 0.42;
  private static CZ = 0.24;
  private static BX = -0.3;
  private static KX = 0.4;
  private static AZ = -0.42;
  constructor(c: Ctx, pool: BeadPool) {
    super(c, RigC.KX, RigC.AZ, -0.56, 0.8);
    const { D, CZ, BX, KX, AZ } = RigC;
    const M = c.M;
    for (const [g, m] of acParts(M)) this.put(g.scale(1, 0.9, 1).translate(BX, B, AZ), m);
    this.group.add(acFace(BX, B - 0.012, AZ));
    const yy = y;
    const nL: P3 = [-D, yy, CZ];
    const nR: P3 = [D, yy, CZ];
    const nT: P3 = [0, yy, CZ - D];
    const nB: P3 = [0, yy, CZ + D];
    // 다이오드 넷: 앞 꼭짓점으로 들어가고 뒤 꼭짓점에서 나온다
    const edges: [P3, P3][] = [[nL, nB], [nR, nB], [nT, nL], [nT, nR]];
    const legs = edges.map(([a, b]) => {
      const mx = (a[0] + b[0]) / 2;
      const mz = (a[2] + b[2]) / 2;
      const rot = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
      fixed(this.put, diodeParts(M), mx, B, mz, 1, rot);
      const p = moved(DIO_PATH, mx, mz, rot, B);
      this.put(mergeGeos([wireG([a, p[0]!], 0.012), wireG([p[p.length - 1]!, b], 0.012)]), M.wire);
      return [a, ...p, b];
    });
    const LEN = RES_H;
    fixed(this.put, resistorParts(M), 0, B, CZ, 1, Math.PI / 2);
    this.put(mergeGeos([wireG([nB, [0, yy, CZ + LEN]], 0.012), wireG([[0, yy, CZ - LEN], nT], 0.012)]), M.wire);
    this.put(mergeGeos([nL, nR, nT, nB].map((p) => new THREE.SphereGeometry(0.026, 14, 10).translate(...p))), M.brass);
    const load: P3[] = [nB, ...moved(RES_PATH, 0, CZ, Math.PI / 2, B), nT];
    const right: P3[] = [[BX + AC_H, yy, AZ], [KX - KNIFE_H, 0.075, AZ]];
    const right2: P3[] = [[KX + KNIFE_H, 0.075, AZ], [0.86, yy, AZ], [0.86, yy, CZ], nR];
    const left: P3[] = [nL, [-0.86, yy, CZ], [-0.86, yy, AZ], [BX - AC_H, yy, AZ]];
    this.put(mergeGeos([right, right2, left].map((w) => wireG(w, 0.012))), M.wire);
    const goR: P3[] = [...right, [KX - KNIFE_H, 0.1, AZ], [KX + KNIFE_H, 0.1, AZ], ...right2];
    // 오른쪽이 + 인 반 바퀴 / 왼쪽이 + 인 반 바퀴
    const pos: P3[] = [...goR, ...legs[1]!, ...load, ...legs[2]!, ...left];
    const neg: P3[] = [...reversed(left), ...legs[0]!, ...load, ...legs[3]!, ...reversed(goR)];
    this.flows = [new Flow(pool, 48, pos, null, 0.0145), new Flow(pool, 48, neg, null, 0.0145)];
    this.board = new Board(880, 560, 0.96, 0.61, (g, W, H) => {
      gridPaper(g, W, H, c.bright, C_COLOR);
      g.strokeStyle = g.fillStyle = INK;
      g.lineWidth = 8;
      g.lineJoin = g.lineCap = 'round';
      const cx = W / 2;
      const cy = H / 2 + 46;
      const d = 170;
      const s = this.sign;
      // 교류는 위쪽 바깥
      const ya = 70;
      line(g, cx - d, cy, cx - 330, cy, cx - 330, ya, cx - 50, ya);
      line(g, cx + 50, ya, cx + 330, ya, cx + 330, cy, cx + d, cy);
      symAt(g, { k: 'ac', name: SYM.ac }, cx, ya, { a: 50, fs: 34, dx: 160, dy: 36 });
      const n: Record<string, [number, number]> = { L: [cx - d, cy], R: [cx + d, cy], T: [cx, cy - d], B: [cx, cy + d] };
      const seg = (a: string, b: string, on: boolean): void => {
        const [ax, ay] = n[a]!;
        const [bx, by] = n[b]!;
        const ang = Math.atan2(by - ay, bx - ax);
        const len = Math.hypot(bx - ax, by - ay);
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2;
        const k = 50;
        line(g, ax, ay, mx - Math.cos(ang) * k, my - Math.sin(ang) * k);
        line(g, mx + Math.cos(ang) * k, my + Math.sin(ang) * k, bx, by);
        symAt(g, { k: 'diode' }, mx, my, { a: k, rot: ang });
        if (on) {
          g.fillStyle = HOT;
          arrowHead(g, ax + Math.cos(ang) * len * 0.16, ay + Math.sin(ang) * len * 0.16, ang, 16);
          g.fillStyle = INK;
        }
      };
      seg('L', 'B', s < 0);
      seg('R', 'B', s > 0);
      seg('T', 'L', s > 0);
      seg('T', 'R', s < 0);
      line(g, cx, cy + d, cx, cy + 60);
      line(g, cx, cy - 60, cx, cy - d);
      symAt(g, { k: 'res' }, cx, cy, { a: 60, rot: Math.PI / 2 });
      text(g, SYM.res, cx + 26, cy, 28, INK, 'left');
      g.fillStyle = INK;
      for (const p of Object.values(n)) dot(g, p[0], p[1], 10);
      if (s) {
        g.fillStyle = HOT;
        arrowHead(g, cx, cy + d * 0.62, -Math.PI / 2, 20);
        arrowHead(g, cx, cy - d * 0.6, -Math.PI / 2, 20);
        arrowHead(g, cx + 330, (ya + cy) / 2, (s * Math.PI) / 2, 18);
        arrowHead(g, cx - 330, (ya + cy) / 2, (-s * Math.PI) / 2, 18);
      }
    });
    this.stand(this.board, -0.52, 0.96, 0.61);
    this.scope = new Scope(c, 0.98, 0.61, C_COLOR, [E.scope.in, E.scope.out], '0');
    this.stand(this.scope.board, 0.52, 0.98, 0.61);
  }
  update(dt: number, v: number): void {
    this.knife.update(dt);
    const on = this.knife.closed;
    this.out = on ? Math.abs(v) : 0;
    this.live = this.out > 0;
    this.sign = on ? Math.sign(v) : 0;
    const sp = (this.out / V_AC) * 0.55;
    this.flows[0].run(dt, this.sign > 0 ? sp : 0);
    this.flows[1].run(dt, this.sign < 0 ? sp : 0);
    this.scope.push(dt, v / V_AC, this.out / V_AC);
    this.board.sync(String(this.sign));
  }
  tags(): TagItem[] {
    const { BX, KX, CZ, AZ, D } = RigC;
    return [
      { text: L.ac!, pos: [BX, 0.045, AZ + 0.15], color: C_COLOR },
      { text: L.sw!, pos: [KX, 0.045, AZ + 0.13], color: C_COLOR },
      { text: L.d1!, pos: [0.52, 0.045, CZ + 0.38], color: C_COLOR },
      { text: L.load!, pos: [0, 0.045, CZ + D + 0.1], color: C_COLOR }
    ];
  }
}

export interface DiodeScene {
  group: THREE.Group;
  a: RigA;
  b: RigB;
  c3: RigC;
  show(i: number): void;
}

export function buildDiodeScene(c: Ctx): DiodeScene {
  const group = new THREE.Group();
  group.name = 'semi:diodeScene';
  group.position.copy(ORIGIN);
  group.visible = false;
  c.kit.root.add(group);
  const M = c.M;
  const st = new THREE.Group();
  group.add(st);
  st.add(new THREE.Mesh(boxG(3.4, 0.08, 1.9, 0, DESK - 0.04, 0), M.cream));
  for (const x of [-1.5, 1.5]) for (const z of [-0.8, 0.8]) st.add(new THREE.Mesh(boxG(0.1, DESK - 0.08, 0.1, x, (DESK - 0.08) / 2, z), M.grey));
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 12).translate(0, 4, -4.2),
    new THREE.MeshBasicMaterial({
      map: canvasTex(512, 256, (g) => {
        const gr = g.createRadialGradient(256, 130, 20, 256, 128, 300);
        gr.addColorStop(0, c.bright ? '#d3e6f2' : '#22333f');
        gr.addColorStop(1, c.bright ? '#8fb4c8' : '#0c1419');
        g.fillStyle = gr;
        g.fillRect(0, 0, 512, 256);
      }),
      fog: false,
      toneMapped: false
    })
  );
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 16).rotateX(-Math.PI / 2).translate(0, 0, 3), new THREE.MeshStandardMaterial({ color: c.bright ? 0x8aaec2 : 0x1c2c36, roughness: 0.85 }));
  group.add(wall, floor);
  const pool = new BeadPool(group, c.bright, 48 * 4);
  pool.mesh.position.y = DESK;
  const rigs = [new RigA(c, pool), new RigB(c, pool, 0.0145), new RigC(c, pool)] as const;
  const holders = rigs.map((r) => {
    const g = new THREE.Group();
    g.position.y = DESK;
    mergeStatic(r.fixed);
    collapseStatics(r.fixed);
    g.add(r.fixed, r.group, tagSheet(r.tags(), 0.038));
    group.add(g);
    g.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (!mesh.isMesh || (mesh.material as THREE.Material).transparent) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
    return g;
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
  group.add(key, key.target, new THREE.HemisphereLight(0xf2faff, 0x5a7c8c, c.bright ? 1.5 : 0.75));
  return { group, a: rigs[0], b: rigs[1], c3: rigs[2], show: (i) => holders.forEach((h, k) => (h.visible = k === i)) };
}
