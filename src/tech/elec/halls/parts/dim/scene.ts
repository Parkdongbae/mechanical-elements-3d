// ★ 밝기 견주기 회로 모형(마당 겉모습과 전용 장면이 함께 쓴다) + 전용 장면.
// 한 바퀴: 전지(+ 오른쪽) → 스위치 → 오른쪽 전선 → 전류계 → 가변 저항기 → 고정 저항기 → 발광 다이오드(긴 다리가 오른쪽) → 왼쪽 전선 → 전지 −.
// 전류는 스위치 날이 닿은 때에만 흐른다(rig.live). 부품을 바꾸면 부르는 쪽이 스위치를 끈다.

import * as THREE from 'three';
import { type Ctx, type P3, BeadPool, Board, Flow, type Readout, tagSheet, boxG, cylG, wireG, mergeGeos, rigid, canvasTex, B_COLOR } from '../common';
import { STATIONS, SYM } from '../data';
import { KNIFE_H, Knife, LED_H, Led, RES_H, RES_PATH, VAR_H, VarRes, WY, cell, digitalMeter, moved, resistorMesh, reversed, valueTag } from '../gear';
import { type SymItem, schem } from '../sym';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { collapseStatics } from '../../../../comm/halls/mergePanels';
import { CELLS, FIXED, I_MAX, type Setup, current, mA } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 110);
/** 책상 윗면 높이(전용 장면) */
export const DESK = 1.0;

const BZ = -0.22;
const FZ = 0.36;
const CX = -0.32;
const TN = CX - 0.44;
const TP = CX + 0.44;
const CY = 0.105;
const KX = 0.5;
const AX = 0.64;
const VX = 0.27;
const RX = -0.11;
const LX = -0.53;
const EX = 0.92;

export class Rig {
  readonly group = new THREE.Group();
  readonly fixed = new THREE.Group();
  readonly flow: Flow;
  readonly knife: Knife;
  readonly set: Setup = { cell: 1, fixed: 1, varr: 0, rev: false };
  /** 지금 전류가 흐르는가 */
  live = false;
  private cells: THREE.Group[] = [];
  private res: THREE.Group;
  private bare: THREE.Mesh;
  private vr: VarRes;
  private led: Led;
  private meter: Readout;
  private tagR: Readout;
  private tagV: Readout;
  private board: Board;
  private key = '';

  constructor(c: Ctx, pool: BeadPool, beadR: number) {
    const M = c.M;
    const put = (g: THREE.BufferGeometry, m: THREE.Material): void => {
      this.fixed.add(new THREE.Mesh(g, m));
    };
    const host = { dyn: this.group, put };
    put(boxG(2.06, 0.02, 0.98, 0, 0.01, 0.07), M.pcb);
    // 전지 자리
    put(mergeGeos([boxG(0.8, 0.05, 0.36, CX, 0.03, BZ - 0.01), boxG(0.8, 0.08, 0.02, CX, 0.045, BZ - 0.19)]), M.black);
    put(mergeGeos([TN, TP].map((x) => cylG(0.02, 0.026, CY, x, 0.01, BZ, 14))), M.brass);
    CELLS.forEach((k) => {
      const g = new THREE.Group();
      const half = k.par ? 0.12 : k.n * 0.12;
      for (let i = 0; i < k.n; i++) {
        const b = cell(c);
        b.position.set(CX + (k.par ? 0 : (i - (k.n - 1) / 2) * 0.24), CY, BZ + (k.par ? (i ? 0.075 : -0.075) : 0));
        g.add(b);
      }
      const lead = [-1, 1].flatMap((d) => {
        const x = CX + d * (half + (k.par ? 0.013 : 0));
        const out = [wireG([[CX + d * 0.44, CY, BZ], [x, CY, BZ]], 0.01)];
        if (k.par) out.push(boxG(0.014, 0.05, 0.22, x, CY, BZ));
        return out;
      });
      g.add(rigid([[mergeGeos(lead), M.copper]]));
      this.group.add(g);
      this.cells.push(g);
    });
    this.knife = new Knife(c, host, KX, BZ, 0.02);
    this.meter = digitalMeter(c, host, AX, FZ, 0.01);
    this.vr = new VarRes(c, this.group, VX, FZ);
    this.vr.g.position.y = 0.01;
    this.res = resistorMesh(c);
    this.res.position.set(RX, 0.01, FZ);
    this.bare = new THREE.Mesh(mergeGeos([wireG([[RX - RES_H, WY + 0.01, FZ], [RX + RES_H, WY + 0.01, FZ]], 0.012), cylG(0.018, 0.022, 0.06, RX - RES_H, 0.01, FZ, 12), cylG(0.018, 0.022, 0.06, RX + RES_H, 0.01, FZ, 12)]), M.wire);
    this.group.add(this.res, this.bare);
    this.led = new Led(c, this.group, LX, FZ);
    this.led.g.position.y = 0.01;
    this.tagR = valueTag(host, RX, 0.055, FZ + 0.13, 0.2);
    this.tagV = valueTag(host, VX, 0.055, FZ + 0.13, 0.2);
    const y = WY + 0.01;
    const w1: P3[] = [[TP, CY, BZ], [TP + 0.1, y, BZ], [KX - KNIFE_H, 0.075, BZ]];
    const w2: P3[] = [[KX + KNIFE_H, 0.075, BZ], [EX, y, BZ], [EX, y, FZ], [AX + 0.14, y, FZ]];
    const w3: P3[] = [[AX - 0.14, y, FZ], [VX + VAR_H, y, FZ]];
    const w4: P3[] = [[VX - VAR_H, y, FZ], [RX + RES_H, y, FZ]];
    const w5: P3[] = [[RX - RES_H, y, FZ], [LX + LED_H, y, FZ]];
    const w6: P3[] = [[LX - LED_H, y, FZ], [-EX, y, FZ], [-EX, y, BZ], [TN - 0.08, y, BZ], [TN, CY, BZ]];
    put(mergeGeos([w1, w2, w3, w4, w5, w6].map((w) => wireG(w, 0.012))), M.wire);
    const ext: P3[] = [...w1, [KX - KNIFE_H, 0.095, BZ], [KX + KNIFE_H, 0.095, BZ], ...w2, ...w3, ...moved(reversed(VarRes.path()), VX, FZ, 0, 0.01)];
    this.makePath = () => {
      const bare = this.set.fixed === 0;
      const k = CELLS[this.set.cell]!;
      const half = k.par ? 0.1 : k.n * 0.12 - 0.02;
      const bz = k.par ? BZ + 0.075 : BZ;
      return [...ext, ...w4, ...(bare ? [] : moved(reversed(RES_PATH), RX, FZ, 0, 0.01)), ...w5, ...moved(Led.path(), LX, FZ, 0, 0.01), ...w6, [CX - half, CY + 0.056, bz], [CX + half, CY + 0.056, bz]];
    };
    this.flow = new Flow(pool, 48, this.makePath(), null, beadR);
    this.board = new Board(1024, 400, 1.6, 0.625, (g, W, H) => {
      g.fillStyle = c.bright ? '#f6faf4' : '#d3dbd2';
      g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(208,154,28,.9)';
      g.lineWidth = 12;
      g.strokeRect(6, 6, W - 12, H - 12);
      const s = this.set;
      const fix: SymItem = s.fixed === 0 ? { k: 'wire', a: 50 } : { k: 'res', name: SYM.res };
      const n = CELLS[s.cell]!;
      schem(
        g,
        90,
        92,
        W - 90,
        H - 92,
        {
          top: n.par ? [{ k: 'battery', name: SYM.battery }, { k: this.knife.want ? 'swClosed' : 'swOpen', name: SYM.sw }] : [{ k: 'battery', n: n.n, name: SYM.battery, a: 52 }, { k: this.knife.want ? 'swClosed' : 'swOpen', name: SYM.sw }],
          bottom: [{ k: 'box', name: SYM.meter, a: 58 }, { k: 'var', name: SYM.varr }, fix, { k: 'led', name: SYM.led, rev: s.rev, lit: this.live ? Math.min(1, current(s) / I_MAX) : 0 }]
        },
        { live: this.live, a: 52, fs: 29, lw: 7, arrow: current(s) / I_MAX }
      );
      if (n.par) {
        // 나란히 이은 둘째 전지
        g.save();
        g.translate(90 + (W - 180) / 4, 36);
        g.strokeStyle = g.fillStyle = '#24483a';
        g.lineWidth = 7;
        const a = 26;
        for (const [x, h] of [[-8, 11], [8, 20]] as const) {
          g.lineWidth = x < 0 ? 12 : 7;
          g.beginPath();
          g.moveTo(x, -h);
          g.lineTo(x, h);
          g.stroke();
        }
        g.lineWidth = 7;
        for (const d of [-1, 1]) {
          g.beginPath();
          g.moveTo(d * 8, 0);
          g.lineTo(d * (a + 58), 0);
          g.lineTo(d * (a + 58), 56);
          g.stroke();
        }
        g.restore();
      }
    });
    this.board.mesh.position.set(0, 0.66, -0.55);
    this.group.add(this.board.mesh);
    put(boxG(1.66, 0.68, 0.03, 0, 0.66, -0.57), M.steel);
    put(mergeGeos([-0.6, 0.6].map((x) => boxG(0.04, 0.36, 0.04, x, 0.18, -0.58))), M.steel);
    this.sync();
  }
  private makePath: () => P3[];

  /** 고른 부품에 맞춰 모형을 바꾼다 */
  sync(): void {
    const s = this.set;
    this.cells.forEach((g, i) => (g.visible = i === s.cell));
    this.res.visible = s.fixed > 0;
    this.bare.visible = s.fixed === 0;
    this.vr.turn(s.varr / 1000);
    this.led.g.rotation.y = s.rev ? Math.PI : 0;
    this.tagR.set(`${FIXED[s.fixed]!.toLocaleString('en-US')} Ω`);
    this.tagV.set(`${s.varr.toLocaleString('en-US')} Ω`);
    const key = `${s.cell}|${s.fixed === 0}`;
    if (key !== this.key) {
      this.key = key;
      this.flow.setPath(this.makePath());
    }
  }
  update(dt: number): void {
    this.knife.update(dt);
    const i = this.knife.closed ? current(this.set) : 0;
    this.live = i > 0;
    this.led.set(i / I_MAX);
    this.meter.set(this.live ? mA(i) : '0 mA');
    this.flow.run(dt, this.live ? 0.03 + i * 0.017 : 0);
    const s = this.set;
    this.board.sync([s.cell, s.fixed, s.rev, this.knife.want, this.live, Math.round(i)].join());
  }
}

export interface DimScene {
  group: THREE.Group;
  rig: Rig;
}

export const rigTags = (y: number, z0 = 0): { text: string; pos: P3; color: number }[] => {
  const L = STATIONS['parts-dim'].labels;
  return [
    { text: L.battery!, pos: [CX, y + 0.05, z0 + BZ + 0.2], color: B_COLOR },
    { text: L.sw!, pos: [KX, y + 0.045, z0 + BZ + 0.13], color: B_COLOR },
    { text: L.meter!, pos: [AX, y + 0.275, z0 + FZ], color: B_COLOR },
    { text: L.varr!, pos: [VX + 0.02, y + 0.03, z0 + FZ + 0.2], color: B_COLOR },
    { text: L.fixed!, pos: [RX - 0.06, y + 0.03, z0 + FZ + 0.2], color: B_COLOR },
    { text: L.led!, pos: [LX, y + 0.045, z0 + FZ + 0.12], color: B_COLOR }
  ];
};

export function buildDimScene(c: Ctx): DimScene {
  const group = new THREE.Group();
  group.name = 'parts:dimScene';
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
        gr.addColorStop(0, c.bright ? '#d5e8d8' : '#24382c');
        gr.addColorStop(1, c.bright ? '#94b79c' : '#0e1611');
        g.fillStyle = gr;
        g.fillRect(0, 0, 512, 256);
        g.strokeStyle = c.bright ? 'rgba(255,255,255,.25)' : 'rgba(120,190,140,.1)';
        for (let x = 0; x < 512; x += 16) g.strokeRect(x, -2, 0.01, 260);
        for (let y = 0; y < 256; y += 16) g.strokeRect(-2, y, 520, 0.01);
      }),
      fog: false,
      toneMapped: false
    })
  );
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 16).rotateX(-Math.PI / 2).translate(0, 0, 3), new THREE.MeshStandardMaterial({ color: c.bright ? 0x8fb498 : 0x1f3026, roughness: 0.85 }));
  group.add(wall, floor);
  const pool = new BeadPool(group, c.bright, 48);
  const rig = new Rig(c, pool, 0.0145);
  pool.mesh.position.y = DESK;
  rig.group.position.y = DESK;
  rig.fixed.position.y = DESK;
  st.add(rig.fixed);
  group.add(rig.group);
  mergeStatic(st);
  collapseStatics(st);
  group.add(tagSheet(rigTags(DESK), 0.038));
  const key = new THREE.SpotLight(0xfff6ea, c.bright ? 90 : 55, 0, 0.6, 0.6, 2);
  key.position.set(-1.4, 4.4, 3.2);
  key.target.position.set(0, DESK, 0);
  if (c.kit.quality === 'high') {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
  }
  group.add(key, key.target, new THREE.HemisphereLight(0xf4fff6, 0x5f8a6a, c.bright ? 1.5 : 0.75));
  for (const o of [st, rig.group])
    o.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (!mesh.isMesh || (mesh.material as THREE.Material).transparent) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
  return { group, rig };
}
