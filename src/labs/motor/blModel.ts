// 모터의 원리 — 브러시 없는 모터 3D 모형: 가운데 도는 자석, 둘레에 가만히 있는 코일 셋, 감지기 셋, 제어 회로, 전지
// 코일은 진짜로 감긴 한 줄 길로 만들고, 어느 쪽으로 전류가 흘러야 안쪽 끝이 N극이 되는지는 그 길에서 계산한다.

import * as THREE from 'three';
import { copper, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, merge, tint } from '../../models/parts/geom';
import { COL } from './data';
import { Arrow, BatteryPack, Flow, PACK_HALF, SpinArrow, box, cylZ, disposeTree, pathMaxJump, roundPath, shadowAll, textMat, textSprite, tube, v3, type TagDef } from './parts';
import { BL_COIL_ANGLE, BL_SENSOR_ANGLE, D2R, blState, dirOf, hall, type BlState } from './physics';

const CY = 2.02;
const BASE = 0.1;
const YF = BASE + 0.045;
const TURNS = 5;
const BATT_Z = 2.7;
const PX = [-0.55, 0.55, 0]; // 회로판 단자의 x (코일 1·2·3)
const YB = 0.2; // 회로판 윗면

interface BlCoil {
  /** 회로판 단자 → 코일 → 가운데 잇는 고리까지 */
  path: THREE.Vector3[];
  /** 고리에 닿는 각(앞에서 볼 때 시계 방향) */
  join: number;
  /** 단자에서 고리 쪽으로 전류가 흐를 때 안쪽 끝이 N극이면 true */
  forwardN: boolean;
}

const RJ = Math.hypot(1.24, 0.26);
const ZJ = 0.42;

export class BlModel {
  readonly root = new THREE.Group();
  private readonly rotor = new THREE.Group();
  private readonly mats = {
    body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }),
    core: new THREE.MeshStandardMaterial({ color: 0x7c8794, roughness: 0.5, metalness: 0.35 }),
    copper: copper({ roughness: 0.38 }),
    steel: steel(),
    wire: new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.6 }),
    cable: new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.6 }),
    north: new THREE.MeshStandardMaterial({ color: COL.north, roughness: 0.45 }),
    south: new THREE.MeshStandardMaterial({ color: COL.south, roughness: 0.45 })
  };
  private readonly coils: BlCoil[] = [];
  private readonly shoes: THREE.MeshStandardMaterial[] = [];
  private readonly windMats: THREE.MeshStandardMaterial[] = [];
  private readonly letters: { n: THREE.Sprite; s: THREE.Sprite }[] = [];
  private readonly chips: THREE.InstancedMesh;
  private readonly leds: THREE.InstancedMesh;
  private readonly pack: BatteryPack;
  private readonly flow = new Flow(700);
  private readonly fieldArrow = new Arrow(COL.field, 0.045, 0.9);
  private readonly pull = [new Arrow(COL.force, 0.04), new Arrow(COL.force, 0.04)];
  private readonly plates: THREE.Mesh[] = [];
  private readonly spin = new SpinArrow(1.86, 20, 0.035);
  private psi = -90;
  private volt = 3;
  private reverse = false;
  st: BlState;
  lastPath: number[] = [];

  constructor() {
    this.st = blState(-90, 3, false);
    const root = this.root;
    root.name = 'blMotor';

    // ── 받침 · 회로판 ──
    const boardTint = 0x14734a;
    const fixed = [
      box(4.3, BASE, 4.3, 0, BASE / 2, 1.15, 0xcbb692),
      box(0.9, 0.1, 0.7, 0, BASE + 0.05, 0, 0x8a95a3),
      box(0.5, CY - 1.33 - BASE, 0.4, 0, (CY - 1.33 + BASE) / 2, 0, 0x8a95a3),
      box(0.2, CY - BASE + 0.1, 0.1, 0, (CY + BASE + 0.1) / 2, -0.42, 0x8a95a3),
      box(2.2, 0.05, 0.92, 0.18, YB - 0.025, 1.6, boardTint, 0.04),
      box(0.3, 0.07, 0.3, 1.0, YB + 0.036, 1.5, 0x1f2937, 0.02)
    ];
    for (const x of [-0.8, 1.15]) for (const z of [1.25, 1.95]) fixed.push(box(0.08, YB - BASE - 0.04, 0.08, x, (YB + BASE) / 2 - 0.02, z, 0x9ca3af));
    const hub = cylZ(0.17, -0.5, -0.36);
    hub.translate(0, CY, 0);
    fixed.push(tint(hub, 0x6b7684));
    root.add(new THREE.Mesh(merge(fixed), this.mats.body));

    // ── 고정자 쇠테와 이(쇠 기둥) ──
    const ringS = new THREE.Shape();
    ringS.absarc(0, 0, 1.36, 0, Math.PI * 2, false);
    ringS.holes.push(circlePath(0, 0, 1.17));
    const core = [extrude(ringS, 0.6, 0.012, 64)];
    for (const a of BL_COIL_ANGLE) {
      const t = new THREE.BoxGeometry(0.32, 0.47, 0.5);
      t.translate(0, 0.955, 0);
      core.push(t.rotateZ(-a * D2R));
    }
    const coreM = new THREE.Mesh(merge(core), this.mats.core);
    coreM.position.y = CY;
    root.add(coreM);

    BL_COIL_ANGLE.forEach((a, k) => {
      const m = new THREE.MeshStandardMaterial({ color: 0x9aa4af, roughness: 0.45 });
      this.shoes.push(m);
      const c = (90 - a) * D2R;
      const shoe = new THREE.Mesh(extrude(annularSector(0.66, 0.75, c - 24 * D2R, c + 24 * D2R), 0.56, 0.01, 16), m);
      shoe.position.y = CY;
      root.add(shoe);
      this.buildCoil(k, a);
      const d = dirOf(a);
      const n = textSprite('N', '#ffffff', '#d8362f', 0.3);
      const s = textSprite('S', '#ffffff', '#2468c9', 0.3);
      for (const x of [n, s]) {
        x.position.set(d[0] * 0.74, CY + d[1] * 0.74, 0.5);
        x.renderOrder = 6;
        root.add(x);
      }
      this.letters.push({ n, s });
    });
    const neutral = new THREE.Mesh(new THREE.TorusGeometry(RJ, 0.026, 8, 96), this.mats.copper);
    neutral.position.set(0, CY, ZJ);
    root.add(neutral);

    // ── 회로판 구리 길 ──
    const tr: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++) {
      tr.push(tube(this.boardPath(k, true).map((p) => p.clone().setY(p.y - 0.035)), 0.014, 6));
      tr.push(tube(this.boardPath(k, false).map((p) => p.clone().setY(p.y - 0.035)), 0.014, 6));
    }
    root.add(new THREE.Mesh(merge(tr), this.mats.copper));
    const chipG = new THREE.BoxGeometry(0.15, 0.05, 0.16);
    this.chips = new THREE.InstancedMesh(chipG, new THREE.MeshStandardMaterial({ roughness: 0.5 }), 6);
    const mm = new THREE.Matrix4();
    for (let k = 0; k < 3; k++) {
      this.chips.setMatrixAt(k, mm.makeTranslation(PX[k]! + 0.12, YB + 0.026, 1.44));
      this.chips.setMatrixAt(3 + k, mm.makeTranslation(PX[k]! - 0.12, YB + 0.026, 1.44));
    }
    root.add(this.chips);

    // ── 감지기 셋과 신호선(보라) ──
    this.leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.1, 0.1), new THREE.MeshStandardMaterial({ roughness: 0.5 }), 3);
    BL_SENSOR_ANGLE.forEach((a, k) => {
      const d = dirOf(a);
      mm.makeRotationZ(-a * D2R).setPosition(d[0] * 0.72, CY + d[1] * 0.72, 0.27);
      this.leds.setMatrixAt(k, mm);
    });
    root.add(this.leds);
    const ringPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const d = dirOf(60 + i * 5);
      ringPts.push(v3(d[0] * 0.79, CY + d[1] * 0.79, 0.335));
    }
    const cable = roundPath([v3(0, CY - 0.75, 0.335), v3(0, 0.75, 0.335), v3(0, 0.75, 0.46), v3(0, 0.118, 0.46), v3(1.0, 0.118, 0.56), v3(1.0, 0.118, 1.1), v3(1.0, YB + 0.02, 1.16), v3(1.0, YB + 0.02, 1.36)], 0.05);
    root.add(new THREE.Mesh(merge([tube(ringPts, 0.012, 6), tube(cable, 0.014, 6)]), this.mats.cable));

    // ── 전지와 도선 ──
    this.pack = new BatteryPack(this.mats.body, this.mats.copper);
    this.pack.group.position.set(0, BASE, BATT_Z);
    root.add(this.pack.group);
    root.add(new THREE.Mesh(merge([tube(this.supply(true), 0.028), tube(this.supply(false), 0.028)]), this.mats.wire));

    // ── 회전자(자석) ──
    this.rotor.position.y = CY;
    root.add(this.rotor);
    const half = (up: boolean): THREE.BufferGeometry => {
      const g = extrude(annularSector(0.085, 0.58, up ? 0.012 : Math.PI + 0.012, up ? Math.PI - 0.012 : Math.PI * 2 - 0.012), 0.5, 0.01, 40);
      return g;
    };
    this.rotor.add(new THREE.Mesh(half(true), this.mats.north), new THREE.Mesh(half(false), this.mats.south));
    this.rotor.add(new THREE.Mesh(cylZ(0.08, -0.62, 0.34), this.mats.steel));
    for (const [t, y] of [
      ['N', 0.36],
      ['S', -0.36]
    ] as const) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), textMat(t));
      p.position.set(0, y, 0.257);
      p.userData.noAO = true;
      p.renderOrder = 2;
      this.plates.push(p);
      this.rotor.add(p);
    }

    root.add(this.fieldArrow.group, this.pull[0]!.group, this.pull[1]!.group);
    this.spin.group.position.set(0, CY, 0.1);
    root.add(this.spin.group);
    root.add(this.flow.group);
    shadowAll(root);
    this.configure(3, false);
  }

  /** 이 둘레에 진짜로 감긴 도선 길: 회로판 단자 → 바깥 끝 → 다섯 바퀴 → 안쪽 끝 → 가운데 고리 */
  private buildCoil(k: number, a: number): void {
    const u = dirOf(a);
    const w = [u[1], -u[0]] as const; // 시계 방향 접선
    const at = (r: number, t: number, z: number): THREE.Vector3 => v3(u[0] * r + w[0] * t, CY + u[1] * r + w[1] * t, z);
    const hw = 0.215;
    const hz = 0.31;
    const r0 = 1.11;
    const r1 = 0.82;
    const wind: THREE.Vector3[] = [];
    const N = TURNS * 4 + 1;
    const corner: [number, number][] = [
      [-hw, hz],
      [hw, hz],
      [hw, -hz],
      [-hw, -hz]
    ];
    for (let i = 0; i <= N; i++) {
      const c = corner[i % 4]!;
      wind.push(at(r0 + ((r1 - r0) * i) / N, c[0], c[1]));
    }
    // 감긴 방향: 길이 둘러싼 넓이 벡터가 안쪽(−u)을 향하면, 앞으로 흐를 때 안쪽 끝이 N극(오른손 법칙)
    const area = v3(0, 0, 0);
    const o = at((r0 + r1) / 2, 0, 0);
    for (let i = 1; i < wind.length; i++) area.add(wind[i - 1]!.clone().sub(o).cross(wind[i]!.clone().sub(o)));
    const forwardN = -(area.x * u[0] + area.y * u[1]) > 0;

    const top = at(r0 + 0.02, -hw, 0.5);
    let lead: THREE.Vector3[];
    const x = PX[k]!;
    const end = (fx: number, fz: number): THREE.Vector3[] => [v3(fx, YF, fz), v3(x, YF, fz), v3(x, YF, 1.1), v3(x, YB + 0.05, 1.17), v3(x, YB + 0.05, 1.22)];
    if (k === 0) {
      // 위 코일: 테 바깥을 왼쪽으로 돌아 내려온다
      const arc: THREE.Vector3[] = [];
      for (let i = 0; i <= 14; i++) {
        const d = dirOf(-9 - (81 * i) / 14);
        arc.push(v3(d[0] * 1.6, CY + d[1] * 1.6, 0.5));
      }
      lead = [top, ...arc, v3(-1.75, CY - 0.4, 0.5), v3(-1.75, YF, 0.5), ...end(-1.75, 0.92)];
    } else {
      const out = at(1.6, -hw, 0.5);
      lead = [top, out, v3(out.x, YF, 0.5), ...end(out.x, k === 1 ? 0.92 : 0.72)];
    }
    const leadR = roundPath([...lead].reverse(), 0.08);
    const inner = at(r1 - 0.02, hw + 0.045, ZJ);
    const joinP = at(1.24, 0.26, ZJ);
    const path = [...leadR, ...roundPath([top, ...wind, inner, joinP], 0.035)];
    const m = copper({ roughness: 0.38 });
    this.windMats.push(m);
    this.root.add(new THREE.Mesh(tube(roundPath([top, ...wind, inner, joinP], 0.035), 0.027, 8), m));
    this.root.add(new THREE.Mesh(tube(leadR, 0.026, 8), this.mats.wire));
    this.coils.push({ path, join: a + Math.atan2(0.26, 1.24) / D2R, forwardN });
  }

  /** 회로판 위 길: 위쪽 스위치(전지 + 쪽) 또는 아래쪽 스위치(− 쪽). 전지 쪽 끝부터 단자까지 */
  private boardPath(k: number, plus: boolean): THREE.Vector3[] {
    const x = PX[k]!;
    const y = YB + 0.05;
    if (plus) {
      const c = x + 0.12;
      const up = y + 0.11;
      return [v3(0.72, y, 2.02), v3(0.72, y, 1.86), v3(c, y, 1.86), v3(c, y, 1.78), v3(c, up, 1.74), v3(c, up, 1.62), v3(c, y + 0.03, 1.56), v3(c, y + 0.03, 1.36), v3(x, y, 1.3), v3(x, y, 1.22)];
    }
    const c = x - 0.12;
    return [v3(-0.72, y, 2.02), v3(-0.72, y, 1.68), v3(c, y, 1.68), v3(c, y + 0.03, 1.56), v3(c, y + 0.03, 1.36), v3(x, y, 1.3), v3(x, y, 1.22)];
  }

  private supply(plus: boolean): THREE.Vector3[] {
    const s = plus ? 1 : -1;
    return roundPath([v3(s * (PACK_HALF + 0.03), BASE + BatteryPack.Y, BATT_Z), v3(s * 1.5, BASE + BatteryPack.Y, BATT_Z), v3(s * 1.5, YF, BATT_Z), v3(s * 1.5, YF, 2.3), v3(s * 0.72, YF, 2.3), v3(s * 0.72, YF, 2.12), v3(s * 0.72, YB + 0.05, 2.06), v3(s * 0.72, YB + 0.05, 2.02)], 0.07);
  }

  configure(volt: number, reverse: boolean): void {
    this.volt = volt;
    this.reverse = reverse;
    this.pack.set(Math.round(volt / 1.5), false);
  }

  /** 자석 각 psi(°, 위 = 0, 시계 +) */
  update(psi: number, travel: number): BlState {
    this.psi = psi;
    const st = blState(psi, this.volt, this.reverse);
    this.st = st;
    const on = this.volt > 0;
    this.rotor.rotation.z = -psi * D2R;
    for (const p of this.plates) p.rotation.z = psi * D2R; // 글자는 늘 바로 서 있게
    this.flow.advance(travel * st.current);
    const c = new THREE.Color();
    st.poles.forEach((p, k) => {
      const live = on && p !== 0;
      this.shoes[k]!.color.setHex(live ? (p > 0 ? COL.north : COL.south) : 0x9aa4af);
      this.windMats[k]!.emissive.setHex(live ? 0x7a3300 : 0x000000);
      this.letters[k]!.n.visible = live && p > 0;
      this.letters[k]!.s.visible = live && p < 0;
    });
    const src = this.source(st);
    for (let k = 0; k < 3; k++) {
      this.chips.setColorAt(k, c.setHex(on && k === src.from ? 0xffb020 : 0x1f2937));
      this.chips.setColorAt(3 + k, c.setHex(on && k === src.to ? 0xffb020 : 0x1f2937));
    }
    hall(psi).forEach((h, k) => this.leds.setColorAt(k, c.setHex(on && h ? 0xa78bfa : 0x475569)));
    this.chips.instanceColor!.needsUpdate = true;
    this.leds.instanceColor!.needsUpdate = true;

    this.flow.group.visible = on;
    if (on) {
      this.lastPath = this.buildPath(src.from, src.to);
      this.flow.set([{ pts: this.lastPath }], true);
    } else this.lastPath = [];

    const f = v3(...st.field);
    const fl = f.length();
    f.normalize();
    this.fieldArrow.set(v3(0, CY, 0.46).addScaledVector(f, -0.52), f, on && fl > 0 ? 1.04 : 0);
    const m = dirOf(psi);
    const sgn = Math.sign(st.torque);
    const len = on ? 0.95 * (1 - Math.exp(-Math.abs(st.torque) / 1.3)) : 0;
    this.pull.forEach((a, i) => {
      const k = i ? -1 : 1;
      const p = v3(m[0] * 0.5 * k, CY + m[1] * 0.5 * k, 0.33);
      a.set(p, v3(m[1] * k * sgn, -m[0] * k * sgn, 0), len);
    });
    this.spin.set(st.torque, on);
    return st;
  }

  /** 전류가 들어가는 코일과 나오는 코일(0~2) — 감긴 방향에서 정해진다 */
  private source(st: BlState): { from: number; to: number } {
    const n = st.poles.indexOf(1);
    const s = st.poles.indexOf(-1);
    return this.coils[n]!.forwardN ? { from: n, to: s } : { from: s, to: n };
  }

  private buildPath(from: number, to: number): number[] {
    const out: number[] = [];
    const put = (p: THREE.Vector3): void => void out.push(p.x, p.y, p.z);
    this.supply(true).forEach(put);
    this.boardPath(from, true).forEach(put);
    const a = this.coils[from]!;
    const b = this.coils[to]!;
    a.path.forEach(put);
    let d = b.join - a.join;
    while (d > 180) d -= 360;
    while (d <= -180) d += 360;
    for (let i = 0; i <= 20; i++) {
      const q = dirOf(a.join + (d * i) / 20);
      out.push(q[0] * RJ, CY + q[1] * RJ, ZJ);
    }
    [...b.path].reverse().forEach(put);
    [...this.boardPath(to, false)].reverse().forEach(put);
    [...this.supply(false)].reverse().forEach(put);
    return out;
  }

  tags(): TagDef[] {
    const at =
      (x: number, y: number, z: number) =>
      (o: THREE.Vector3): boolean => {
        o.set(x, y, z);
        return true;
      };
    const coilAt = (k: number): ((o: THREE.Vector3) => boolean) => {
      const d = dirOf(BL_COIL_ANGLE[k]!);
      return at(d[0] * 1.02, CY + d[1] * 1.02, 0.36);
    };
    return [
      { key: 'c1', label: '1번 코일', side: 'above', priority: 1, tone: 'power', at: coilAt(0) },
      { key: 'c2', label: '2번 코일', side: 'right', priority: 1, tone: 'power', at: coilAt(1) },
      { key: 'c3', label: '3번 코일', side: 'left', priority: 1, tone: 'power', at: coilAt(2) },
      {
        key: 'rotor',
        label: '도는 자석',
        side: 'right',
        priority: 1,
        at: (o) => {
          const d = dirOf(this.psi + 180);
          o.set(d[0] * 0.42, CY + d[1] * 0.42, 0.26);
          return true;
        }
      },
      { key: 'sensor', label: '감지기', side: 'below', priority: 2, tone: 'control', at: at(0, CY - 0.72, 0.33) },
      { key: 'board', label: '제어 회로', side: 'right', priority: 1, tone: 'ok', at: at(1.0, YB + 0.07, 1.6) },
      { key: 'battery', label: '전지', side: 'below', priority: 1, at: at(0, BASE + 0.2, BATT_Z + 0.24) },
      { key: 'field', label: '코일이 만든 자기장', side: 'right', priority: 3, tone: 'ok', at: (o) => {
        if (this.volt <= 0) return false;
        const f = v3(...this.st.field).normalize();
        o.set(f.x * 0.5, CY + f.y * 0.5, 0.46);
        return true;
      } }
    ];
  }

  check(): { jump: number; dots: number; ends: number[]; forwardN: boolean[] } {
    const p = this.lastPath;
    return { jump: pathMaxJump(p), dots: this.flow.count, ends: [...p.slice(0, 3), ...p.slice(-3)], forwardN: this.coils.map((c) => c.forwardN) };
  }

  dispose(): void {
    disposeTree(this.root);
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
