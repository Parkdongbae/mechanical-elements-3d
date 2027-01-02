// 모터의 원리 — 직류 모터 3D 모형: 마주 보는 두 자석, 네모 코일, 정류자·브러시, 전지·스위치와 도선
// 좌표: 회전축 = z(앞 = +z, 정류자 쪽), 0°에서 코일 면이 바닥과 나란하다. 전류 길은 전지 + 에서 − 까지 한 줄로 이어 만든다.

import * as THREE from 'three';
import { copper, steel } from '../../models/materials';
import { annularSector, extrude, merge, tint } from '../../models/parts/geom';
import { COL } from './data';
import { Arrow, BatteryPack, Flow, LeftHand, PACK_HALF, SpinArrow, box, cylZ, disposeTree, pathMaxJump, roundPath, shadowAll, textMat, tube, v3, type FlowPath, type TagDef } from './parts';
import { BRUSH_HALF, D2R, coilOffset, dcState, fieldDir, segHalf, stallCurrent, type DcConfig, type DcState, type V3 } from './physics';

const AY = 1.55; // 축 높이
const BASE = 0.1; // 받침판 윗면
const R = 0.8; // 코일 반폭
const RC = 0.36; // 정류자 반지름
const SEG0 = 1.46;
const SEG1 = 1.94;
const WIRE = 0.034;
const LIFT = 0.045; // 전류 점이 금속 겉면에서 떠 있는 거리
const MAG_IN = 1.22;
const MAG_W = 0.53;
const MAG_H = 1.6;
const MAG_D = 1.9;
const BATT_Z = 2.85;

interface CoilPart {
  /** 코일 좌표(변 나 = +x)에서 나쪽 조각 → 나 → 뒤 → 가 → 가쪽 조각 길 */
  path: THREE.Vector3[];
}

export class DcModel {
  readonly root = new THREE.Group();
  private readonly rotor = new THREE.Group();
  private rotorBody: THREE.Group | null = null;
  private feed: THREE.Group | null = null;
  private coils: CoilPart[] = [];
  private cfg: DcConfig;
  private sig = '';
  private th = 0;
  st: DcState;

  private readonly mats = {
    body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }),
    copper: copper({ roughness: 0.38 }),
    steel: steel(),
    wire: new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.6 }),
    brush: new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.85 }),
    frame: new THREE.MeshStandardMaterial({ color: 0xe9edf2, roughness: 0.7 }),
    mark: new THREE.MeshStandardMaterial({ color: COL.mark, roughness: 0.55 }),
    field: new THREE.MeshStandardMaterial({ color: COL.field, emissive: COL.field, emissiveIntensity: 0.35, transparent: true, opacity: 0.7, depthWrite: false, roughness: 0.6 })
  };

  private readonly magnets: { group: THREE.Group; mats: THREE.Material[] }[] = [];
  private readonly fieldG = new THREE.Group();
  private readonly pack: BatteryPack;
  private readonly lever = new THREE.Group();
  private readonly flow = new Flow(700);
  private readonly force: { a: Arrow; b: Arrow }[] = [];
  private readonly spin = new SpinArrow(1.02);
  private readonly hand = new LeftHand();
  private readonly handLine: THREE.Mesh;
  private handOn = false;
  private handI: V3 = [0, 0, 1];
  /** 검사용: 마지막 전류 길(전지 + → −) */
  lastPath: number[] = [];

  /** 브러시 접점에서 전지 끝까지의 도선 길(오른쪽·왼쪽), 접점부터 */
  private wireR: number[] = [];
  private wireL: number[] = [];

  constructor(cfg: DcConfig) {
    this.cfg = { ...cfg };
    this.st = dcState(0, cfg);
    const root = this.root;
    root.name = 'dcMotor';

    // ── 받침판과 자석 받침, 축받이 ──
    const fixed = [
      box(4.9, BASE, 5.2, 0, BASE / 2, 0.85, 0xcbb692, 0.03),
      box(MAG_W + 0.1, AY - MAG_H / 2 - BASE - 0.008, MAG_D * 0.8, -(MAG_IN + MAG_W / 2), (AY - MAG_H / 2 + BASE - 0.008) / 2, 0, 0x8a95a3),
      box(MAG_W + 0.1, AY - MAG_H / 2 - BASE - 0.008, MAG_D * 0.8, MAG_IN + MAG_W / 2, (AY - MAG_H / 2 + BASE - 0.008) / 2, 0, 0x8a95a3)
    ];
    for (const z of [-1.42, 2.24]) {
      fixed.push(box(0.15, AY - BASE - 0.1, 0.13, 0, (AY - 0.1 + BASE) / 2, z, 0x8a95a3));
      fixed.push(box(0.5, 0.08, 0.26, 0, BASE + 0.04, z, 0x8a95a3));
      const ring = cylZ(0.15, z - 0.07, z + 0.07);
      ring.translate(0, AY, 0);
      fixed.push(tint(ring, 0x6b7684));
    }
    // 스위치 받침
    fixed.push(box(0.26, 0.05, 0.74, 2.0, BASE + 0.025, 2.36, 0x374151));
    root.add(new THREE.Mesh(merge(fixed), this.mats.body));

    // ── 자석 ──
    for (const pole of ['N', 'S'] as const) {
      const g = new THREE.Group();
      const m = new THREE.MeshStandardMaterial({ color: pole === 'N' ? COL.north : COL.south, roughness: 0.45 });
      const t = textMat(pole);
      g.add(new THREE.Mesh(box(MAG_W, MAG_H, MAG_D, 0, AY, 0, 0xffffff, 0.04), m));
      const plate = (w: number): THREE.PlaneGeometry => new THREE.PlaneGeometry(w, w);
      const f = plate(0.5);
      f.translate(0, AY + 0.1, MAG_D / 2 + 0.006);
      const b = plate(0.5);
      b.rotateY(Math.PI);
      b.translate(0, AY + 0.1, -MAG_D / 2 - 0.006);
      const tm = new THREE.Mesh(merge([f, b]), t);
      tm.userData.noAO = true;
      tm.renderOrder = 2;
      g.add(tm);
      root.add(g);
      this.magnets.push({ group: g, mats: [m, t] });
    }

    // ── 자기장 화살표(코일 위·아래로 세 줄씩) ──
    const fg: THREE.BufferGeometry[] = [];
    for (const y of [-0.45, 0.45])
      for (const z of [-0.62, 0, 0.62]) {
        const s = new THREE.CylinderGeometry(0.02, 0.02, 2.0, 8);
        s.rotateZ(-Math.PI / 2);
        s.translate(-0.1, y, z);
        const h = new THREE.ConeGeometry(0.07, 0.22, 14);
        h.rotateZ(-Math.PI / 2);
        h.translate(1.0, y, z);
        const h2 = h.clone().translate(-1.55, 0, 0);
        fg.push(s, h, h2);
      }
    const fm = new THREE.Mesh(merge(fg), this.mats.field);
    fm.userData.noAO = true;
    this.fieldG.position.y = AY;
    this.fieldG.add(fm);
    root.add(this.fieldG);

    // ── 전지·스위치 ──
    this.pack = new BatteryPack(this.mats.body, this.mats.copper);
    this.pack.group.position.set(0, BASE, BATT_Z);
    root.add(this.pack.group);
    const posts = merge([2.1, 2.62].map((z) => new THREE.BoxGeometry(0.12, 0.1, 0.07).translate(2.0, BASE + 0.1, z)));
    root.add(new THREE.Mesh(posts, this.mats.copper));
    const blade = new THREE.BoxGeometry(0.07, 0.03, 0.58);
    blade.translate(0, 0, 0.27);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 16).translate(0, 0.1, 0.5), this.mats.brush);
    this.lever.add(new THREE.Mesh(blade, this.mats.copper), knob);
    this.lever.position.set(2.0, BASE + 0.16, 2.09);
    root.add(this.lever);

    // ── 도는 부분 ──
    this.rotor.position.y = AY;
    root.add(this.rotor);

    for (let k = 0; k < 3; k++) {
      const a = new Arrow(COL.force, 0.05);
      const b = new Arrow(COL.force, 0.05);
      this.force.push({ a, b });
      root.add(a.group, b.group);
    }
    this.spin.group.position.set(0, AY, -1.15);
    root.add(this.spin.group);

    root.add(this.hand.group);
    this.handLine = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 8).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.7 }));
    this.handLine.userData.noAO = true;
    root.add(this.handLine);
    root.add(this.flow.group);
    this.setHand(false);
    this.configure(cfg);
  }

  // ───────────────────────── 모양 바꾸기 ─────────────────────────

  configure(cfg: DcConfig): void {
    this.cfg = { ...cfg };
    const sig = `${cfg.coils}|${cfg.turns}|${cfg.commutator}`;
    if (sig !== this.sig) {
      this.sig = sig;
      this.buildRotor();
      this.buildFeed();
      shadowAll(this.root);
    }
    const nx = -fieldDir(cfg)[0]; // N극 쪽
    const x = MAG_IN + MAG_W / 2;
    this.magnets[0]!.group.position.x = nx * x;
    this.magnets[1]!.group.position.x = -nx * x;
    const thick = { weak: 0.75, mid: 1, strong: 1.3 }[cfg.magnet];
    this.fieldG.scale.set(fieldDir(cfg)[0], 1, 1);
    this.mats.field.opacity = Math.min(0.95, 0.68 * thick);
    this.pack.set(Math.round(cfg.volt / 1.5), cfg.battFlip);
    this.lever.rotation.x = cfg.volt > 0 ? 0 : -0.9;
  }

  private buildRotor(): void {
    if (this.rotorBody) {
      this.rotor.remove(this.rotorBody);
      this.rotorBody.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    }
    const g = new THREE.Group();
    this.rotorBody = g;
    this.rotor.add(g);
    this.coils = [];
    const { coils, turns, commutator } = this.cfg;

    g.add(new THREE.Mesh(cylZ(0.07, -1.58, 2.42), this.mats.steel));

    const wires: THREE.BufferGeometry[] = [];
    const frames: THREE.BufferGeometry[] = [];
    const marks: THREE.BufferGeometry[] = [];
    const segs: THREE.BufferGeometry[] = [];
    for (let k = 0; k < coils; k++) {
      const rot = -coilOffset(coils, k) * D2R;
      const path = this.coilPath(k, turns, commutator);
      this.coils.push({ path });
      wires.push(tube(path, WIRE, 9).rotateZ(rot));
      for (const z of [-0.68 - 0.1 * k, 0.56 + 0.1 * k]) {
        const bar = new THREE.BoxGeometry(2 * R - 0.06, 0.07 + 0.09 * (turns - 1), 0.07);
        bar.translate(0, 0, z);
        frames.push(bar.rotateZ(rot), cylZ(0.13, z - 0.045, z + 0.045, 24));
      }
      // 첫 코일의 변 가에 보라 띠(감은 도선마다)
      if (k === 0)
        for (let i = 0; i < turns; i++)
          for (const z of [-0.42, 0.34]) marks.push(cylZ(WIRE + 0.007, z - 0.12, z + 0.12, 14).translate(-R, this.turnY(i, turns), 0));
      if (commutator) {
        const h = segHalf(coils) * D2R;
        for (const c of [0, Math.PI]) {
          const s = extrude(annularSector(0.25, RC, c - h, c + h), SEG1 - SEG0, 0.008, 20);
          s.translate(0, 0, (SEG0 + SEG1) / 2);
          segs.push(s.rotateZ(rot));
          if (k === 0 && c > 0) {
            const m = extrude(annularSector(0.28, RC - 0.03, c - h * 0.6, c + h * 0.6), 0.012, 0, 12);
            m.translate(0, 0, SEG1 + 0.008);
            marks.push(m);
          }
        }
      }
    }
    if (!commutator) {
      for (const [a, b] of [
        [1.46, 1.66],
        [1.74, 1.94]
      ] as const) {
        const ring = new THREE.Shape();
        ring.absarc(0, 0, RC, 0, Math.PI * 2, false);
        const hole = new THREE.Path();
        hole.absarc(0, 0, 0.25, 0, Math.PI * 2, true);
        ring.holes.push(hole);
        segs.push(extrude(ring, b - a, 0.008, 40).translate(0, 0, (a + b) / 2));
      }
    }
    g.add(new THREE.Mesh(merge(wires), this.mats.copper));
    g.add(new THREE.Mesh(merge(frames), this.mats.frame));
    g.add(new THREE.Mesh(merge(marks), this.mats.mark));
    g.add(new THREE.Mesh(merge(segs), this.mats.copper));
    g.add(new THREE.Mesh(cylZ(0.245, SEG0 - 0.05, SEG1 + 0.03), this.mats.brush));
  }

  private turnY(i: number, n: number): number {
    return (i - (n - 1) / 2) * 0.09;
  }

  /** 한 코일의 도선 길: 감은 수만큼 이어 감는다(진짜로 한 줄) */
  private coilPath(k: number, n: number, commutator: boolean): THREE.Vector3[] {
    const zb = -0.9 - 0.11 * k;
    const zf = 0.86 + 0.11 * k;
    const bow = (d: number): number => (d < 0 ? -1 : 1) * (Math.abs(d) + 0.115);
    const d = (i: number): number => this.turnY(i, n);
    const p: THREE.Vector3[] = [v3(0.31, 0, SEG0 - 0.01), v3(0.36, 0, 1.38), v3(R, d(0), 1.2)];
    for (let i = 0; i < n; i++) {
      p.push(v3(R, d(i), zb), v3(0.22, bow(d(i)), zb), v3(-0.22, bow(d(i)), zb), v3(-R, d(i), zb));
      if (i < n - 1) p.push(v3(-R, d(i), zf), v3(-0.22, bow(d(i)), zf), v3(0.22, bow(d(i)), zf), v3(R, d(i + 1), zf));
    }
    p.push(v3(-R, d(n - 1), 1.2));
    if (commutator) p.push(v3(-0.36, 0, 1.38), v3(-0.31, 0, SEG0 - 0.01));
    else p.push(v3(-0.36, 0, 1.38), v3(-0.3, 0, 1.44), v3(-0.3, 0, 1.7), v3(-0.33, 0, 1.745)); // 앞쪽 고리까지(뒤 고리 속을 지나감)
    return roundPath(p, 0.08);
  }

  private brushZ(right: boolean): number {
    return this.cfg.commutator ? 1.7 : right ? 1.56 : 1.84;
  }

  /** 브러시·용수철·기둥·도선(정류자가 있고 없고에 따라 브러시 자리가 달라진다) */
  private buildFeed(): void {
    if (this.feed) {
      this.root.remove(this.feed);
      this.feed.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    }
    const g = new THREE.Group();
    this.feed = g;
    this.root.add(g);
    const brushes: THREE.BufferGeometry[] = [];
    const posts: THREE.BufferGeometry[] = [];
    const wires: THREE.BufferGeometry[] = [];
    const springs: THREE.BufferGeometry[] = [];
    const h = BRUSH_HALF * D2R;
    for (const right of [true, false]) {
      const s = right ? 1 : -1;
      const z = this.brushZ(right);
      // 브러시: 끝은 정류자 둥근 면에 맞춰 오목하고 뒤는 조금 넓다
      const sh = new THREE.Shape();
      const r = RC + 0.002;
      const yt = r * Math.sin(h);
      sh.moveTo(r * Math.cos(h), -yt);
      sh.lineTo(r + 0.12, -0.085);
      sh.lineTo(0.74, -0.085);
      sh.lineTo(0.74, 0.085);
      sh.lineTo(r + 0.12, 0.085);
      sh.lineTo(r * Math.cos(h), yt);
      for (let i = 1; i < 6; i++) {
        const a = h - (2 * h * i) / 6;
        sh.lineTo(r * Math.cos(a), r * Math.sin(a));
      }
      sh.closePath();
      const b = extrude(sh, 0.15, 0, 6);
      if (!right) b.rotateZ(Math.PI);
      b.translate(0, AY, z);
      brushes.push(b);
      // 용수철
      const sp: THREE.Vector3[] = [];
      for (let i = 0; i <= 72; i++) {
        const u = i / 72;
        const a = u * Math.PI * 2 * 5;
        sp.push(v3(s * (0.745 + 0.25 * u), AY + Math.cos(a) * 0.06, z + Math.sin(a) * 0.06));
      }
      springs.push(tube(sp, 0.011, 6));
      posts.push(box(0.14, AY + 0.14 - BASE, 0.2, s * 1.065, (AY + 0.14 + BASE) / 2, z, 0xaab4c0));
      // 도선: 전지 끝 → 바닥 → 기둥 바깥 → 브러시 등
      const yF = BASE + 0.045;
      const yB = BASE + BatteryPack.Y;
      const top = AY + 0.2;
      const toFloor = [v3(s * (PACK_HALF + 0.03), yB, BATT_Z), v3(s * 1.55, yB, BATT_Z), v3(s * 1.55, yF, BATT_Z), v3(s * 2.0, yF, BATT_Z)];
      const up = [v3(s * 2.0, yF, z), v3(s * 1.18, yF, z), v3(s * 1.18, top, z), v3(s * 0.85, top, z), v3(s * 0.64, AY + 0.08, z)];
      let line: THREE.Vector3[];
      if (right) {
        const a = roundPath([...toFloor, v3(2.0, yF, 2.66), v3(2.0, BASE + 0.12, 2.63)], 0.08);
        const c = roundPath([v3(2.0, BASE + 0.12, 2.09), v3(2.0, yF, 2.05), ...up], 0.08);
        wires.push(tube(a, 0.03), tube(c, 0.03));
        line = [...a, v3(2.0, BASE + 0.21, 2.62), v3(2.0, BASE + 0.21, 2.12), ...c]; // 스위치 날 위로 지나간다
      } else {
        line = roundPath([...toFloor, ...up], 0.08);
        wires.push(tube(line, 0.03));
      }
      // 브러시 등을 타고 정류자 겉면까지
      const full = [...line, v3(s * 0.6, AY + 0.085 + LIFT, z), v3(s * 0.49, AY + 0.085 + LIFT, z), v3(s * (RC + LIFT) * Math.cos(0.24), AY + (RC + LIFT) * Math.sin(0.24), z)];
      const arr: number[] = [];
      for (const q of full) arr.push(q.x, q.y, q.z);
      if (right) this.wireR = arr;
      else this.wireL = arr;
    }
    g.add(new THREE.Mesh(merge(brushes), this.mats.brush));
    g.add(new THREE.Mesh(merge(posts), this.mats.body));
    g.add(new THREE.Mesh(merge(springs), this.mats.steel));
    g.add(new THREE.Mesh(merge(wires), this.mats.wire));
  }

  // ───────────────────────── 매 프레임 ─────────────────────────

  setHand(on: boolean): void {
    this.handOn = on;
    this.hand.group.visible = on;
    this.handLine.visible = on;
  }

  /** 카메라와 코일 사이를 가리는 자석을 비쳐 보이게 한다. camX = 카메라 방향의 x 성분(−1~1) */
  setCamera(camX: number): void {
    for (const m of this.magnets) {
      const side = Math.sign(m.group.position.x);
      const hide = Math.min(1, Math.max(0, (side * camX - 0.42) / 0.08));
      const op = 1 - 0.74 * hide;
      for (const x of m.mats) {
        const letter = x instanceof THREE.MeshBasicMaterial;
        x.opacity = op;
        if (!letter && x.transparent !== hide > 0) {
          x.transparent = hide > 0;
          x.depthWrite = hide <= 0;
          x.needsUpdate = true;
        }
      }
    }
  }

  /** 각도 th(°)로 놓고, 전류 점을 travel 만큼(3 V 전류일 때의 거리) 흘린다 */
  update(th: number, travel: number): DcState {
    this.th = th;
    const c = this.cfg;
    const st = dcState(th, c);
    this.st = st;
    this.rotor.rotation.z = -th * D2R;
    this.flow.advance(travel * st.current);
    this.drawFlow(st);
    this.drawForce(st);
    this.spin.set(st.torque, Math.abs(st.shape) > 0.05 && c.volt > 0);
    if (this.handOn) this.drawHand(st);
    return st;
  }

  /** 전지 오른쪽 끝에서 왼쪽 끝까지 이어진 길(전류 방향과 관계없이) */
  private loop(k: number, t: number): { all: number[]; start: number; end: number } {
    const all: number[] = [...this.wireR];
    const rc = RC + LIFT;
    const a0 = 0.24; // 브러시 등에서 정류자로 내려서는 각
    const arc = (from: number, to: number, z: number): void => {
      const n = Math.max(2, Math.ceil(Math.abs(to - from) / 0.12));
      for (let i = 0; i <= n; i++) {
        const a = from + ((to - from) * i) / n;
        all.push(rc * Math.cos(a), AY + rc * Math.sin(a), z);
      }
    };
    const wrap = (a: number, c: number): number => {
      let x = a;
      while (x - c > Math.PI) x -= 2 * Math.PI;
      while (x - c <= -Math.PI) x += 2 * Math.PI;
      return x;
    };
    const tr = t * D2R;
    const angB = -tr;
    const angA = Math.PI - tr;
    const comm = this.cfg.commutator;
    const bRight = comm ? Math.cos(tr) >= 0 : true;
    const first = wrap(bRight ? angB : angA, 0);
    const last = wrap(bRight ? angA : angB, Math.PI);
    const zR = this.brushZ(true);
    const zL = this.brushZ(false);
    const start = all.length;
    arc(a0, first, zR);
    const zIn = comm ? SEG0 - 0.03 : 1.44;
    const zOut = comm ? SEG0 - 0.03 : 1.72;
    all.push(rc * Math.cos(first), AY + rc * Math.sin(first), zIn);
    const path = this.coils[k]!.path;
    const ca = Math.cos(-tr);
    const sa = Math.sin(-tr);
    const put = (p: THREE.Vector3): void => {
      all.push(p.x * ca - p.y * sa, AY + p.x * sa + p.y * ca, p.z);
    };
    if (bRight) for (let i = 0; i < path.length; i++) put(path[i]!);
    else for (let i = path.length - 1; i >= 0; i--) put(path[i]!);
    all.push(rc * Math.cos(last), AY + rc * Math.sin(last), zOut);
    arc(last, Math.PI - a0, zL);
    const end = all.length;
    for (let i = this.wireL.length - 3; i >= 0; i -= 3) all.push(this.wireL[i]!, this.wireL[i + 1]!, this.wireL[i + 2]!);
    return { all, start, end };
  }

  private drawFlow(st: DcState): void {
    const c = this.cfg;
    const on = st.coils.map((k, i) => ({ i, k })).filter((x) => x.k.share > 0);
    on.sort((a, b) => b.k.share - a.k.share);
    const rev = (a: number[]): number[] => {
      const r: number[] = [];
      for (let i = a.length - 3; i >= 0; i -= 3) r.push(a[i]!, a[i + 1]!, a[i + 2]!);
      return r;
    };
    this.flow.group.visible = c.volt > 0;
    if (c.volt <= 0) {
      this.lastPath = [];
      return;
    }
    const paths: FlowPath[] = [];
    if (on.length === 0) {
      // 틈: 길이 끊겨 전류가 멈춘다 — 점을 회색으로 세워 둔다
      const parts = [this.wireR, rev(this.wireL)];
      paths.push(...(c.battFlip ? [{ pts: rev(parts[1]!) }, { pts: rev(parts[0]!) }] : [{ pts: parts[0]! }, { pts: parts[1]! }]));
      this.lastPath = [];
      this.flow.set(paths, false);
      return;
    }
    on.forEach(({ i, k }, n) => {
      const L = this.loop(i, k.t);
      if (n === 0) {
        const all = c.battFlip ? rev(L.all) : L.all;
        this.lastPath = all;
        paths.push({ pts: all });
      } else {
        // 브러시가 두 조각에 걸친 순간: 바깥 도선은 함께 쓰고 둘째 코일 구간만 더 그린다
        const mid = L.all.slice(L.start, L.end);
        const head = c.battFlip ? this.wireL : this.wireR;
        let from = 0;
        for (let j = 3; j < head.length; j += 3) from += Math.hypot(head[j]! - head[j - 3]!, head[j + 1]! - head[j - 2]!, head[j + 2]! - head[j - 1]!);
        paths.push({ pts: c.battFlip ? rev(mid) : mid, from });
      }
    });
    this.flow.set(paths, true);
  }

  /** 힘의 크기 → 화살표 길이(커질수록 천천히 길어진다) */
  private len(f: number): number {
    return f <= 1e-6 ? 0 : 1.3 * (1 - Math.exp(-f / 1.35));
  }

  private readonly tmp = new THREE.Vector3();
  private readonly tmp2 = new THREE.Vector3();

  private drawForce(st: DcState): void {
    this.force.forEach((f, k) => {
      const s = st.coils[k];
      if (!s || s.share <= 0) {
        f.a.group.visible = false;
        f.b.group.visible = false;
        return;
      }
      const t = s.t * D2R;
      for (const [arrow, vec, sx] of [
        [f.a, s.fa, -1],
        [f.b, s.fb, 1]
      ] as const) {
        const mag = Math.hypot(vec[0], vec[1], vec[2]);
        this.tmp2.set(vec[0], vec[1], vec[2]).divideScalar(mag || 1);
        this.tmp.set(sx * R * Math.cos(t), AY - sx * R * Math.sin(t), 0).addScaledVector(this.tmp2, 0.06);
        arrow.set(this.tmp, this.tmp2, this.len(mag));
      }
    });
  }

  /** 왼손: 지금 왼쪽에 와 있는 변의 전류·자기장·힘 */
  private drawHand(st: DcState): void {
    const s = st.coils[0]!;
    const aLeft = Math.cos(s.t * D2R) >= 0;
    if (s.sign !== 0) this.handI = [0, 0, aLeft ? s.sign : -s.sign];
    const pos = v3(-1.6, AY + 1.2, 0.9);
    this.hand.set(pos, this.handI, fieldDir(this.cfg), 0.95);
    const t = s.t * D2R;
    const k = aLeft ? -1 : 1;
    const to = v3(k * R * Math.cos(t), AY - k * R * Math.sin(t), 0.55);
    const from = pos.clone().add(v3(0, -0.15, 0));
    const d = to.sub(from);
    this.handLine.position.copy(from);
    this.handLine.scale.y = d.length();
    this.handLine.quaternion.setFromUnitVectors(v3(0, 1, 0), d.normalize());
  }

  // ───────────────────────── 이름표·검사 ─────────────────────────

  tags(): TagDef[] {
    const at =
      (x: number, y: number, z: number) =>
      (o: THREE.Vector3): boolean => {
        o.set(x, y, z);
        return true;
      };
    const handAt = (tip: THREE.Vector3) => (o: THREE.Vector3): boolean => {
      if (!this.handOn) return false;
      o.copy(tip).applyMatrix4(this.hand.group.matrix);
      return true;
    };
    return [
      {
        key: 'magN',
        label: '자석 N극',
        side: 'above',
        priority: 1,
        at: (o) => {
          o.set(this.magnets[0]!.group.position.x, AY + MAG_H / 2, 0.1);
          return true;
        }
      },
      {
        key: 'magS',
        label: '자석 S극',
        side: 'above',
        priority: 1,
        at: (o) => {
          o.set(this.magnets[1]!.group.position.x, AY + MAG_H / 2, 0.1);
          return true;
        }
      },
      {
        key: 'coil',
        label: '코일(전기자)',
        side: 'above',
        priority: 1,
        at: (o) => {
          // 뒤쪽 가로 도선의 오른쪽 부분
          const t = this.th * D2R;
          const k = Math.cos(t) >= 0 ? 0.5 : -0.5;
          o.set(k * Math.cos(t), AY - k * Math.sin(t), -0.9);
          return true;
        }
      },
      { key: 'comm', label: this.cfg.commutator ? '정류자' : '온전한 고리(정류자 없음)', side: 'below', priority: 1, tone: 'control', at: at(RC * 0.62, AY - RC * 0.62, 1.94) },
      { key: 'brush', label: '브러시', side: 'below', priority: 1, tone: 'control', at: (o) => (o.set(0.62, AY - 0.08, this.brushZ(true) + 0.08), true) },
      { key: 'shaft', label: '회전축', side: 'left', priority: 2, tone: 'shaft', at: at(0.03, AY, 2.42) },
      { key: 'battery', label: '전지', side: 'below', priority: 1, at: at(0, BASE + 0.2, BATT_Z + 0.24) },
      { key: 'switch', label: '스위치', side: 'right', priority: 3, at: at(2.0, BASE + 0.2, 2.4) },
      { key: 'field', label: '자기장', side: 'above', priority: 2, tone: 'ok', at: at(-0.15, AY + 0.45, -0.62) },
      {
        key: 'force',
        label: '힘',
        side: 'left',
        priority: 1,
        tone: 'warn',
        at: (o) => {
          // 위로 향한 힘 화살표 끝(아래로 향한 것은 브러시에 가리기 쉽다)
          let best: { v: V3; x: number; y: number } | null = null;
          for (const s of this.st.coils) {
            if (s.share <= 0.3) continue;
            const t = s.t * D2R;
            for (const [v, sx] of [
              [s.fa, -1],
              [s.fb, 1]
            ] as const) {
              const x = sx * R * Math.cos(t);
              if (v[1] > 0 && !best) best = { v, x, y: AY - sx * R * Math.sin(t) };
            }
          }
          if (!best) return false;
          const m = Math.hypot(...best.v);
          if (m < 1e-6) return false;
          o.set(best.x, best.y + (best.v[1] / m) * (0.06 + this.len(m)) * 0.85, 0);
          return true;
        }
      },
      { key: 'hF', label: '엄지 = 힘', side: 'above', priority: 1, tone: 'warn', at: handAt(this.hand.tip.f) },
      { key: 'hB', label: '검지 = 자기장', side: 'above', priority: 1, tone: 'ok', at: handAt(this.hand.tip.b) },
      { key: 'hI', label: '중지 = 전류', side: 'below', priority: 1, tone: 'control', at: handAt(this.hand.tip.i) }
    ];
  }

  /** 검사용: 전류 길이 이어져 있는지, 길의 방향과 계산의 전류 부호가 같은지 */
  check(): { jump: number; dots: number; ends: number[]; signOk: boolean | null; current: number } {
    const p = this.lastPath;
    let signOk: boolean | null = null;
    if (p.length) {
      // 변 가(첫 코일이 켜져 있을 때)에서 길의 z 방향
      const s = this.st.coils.reduce((a, b) => (b.share > a.share ? b : a));
      const t = s.t * D2R;
      const ax = -R * Math.cos(t);
      const ay = AY + R * Math.sin(t);
      for (let i = 3; i < p.length; i += 3) {
        const mx = (p[i]! + p[i - 3]!) / 2;
        const my = (p[i + 1]! + p[i - 2]!) / 2;
        const dz = p[i + 2]! - p[i - 1]!;
        if (Math.abs(dz) > 1 && Math.hypot(mx - ax, my - ay) < 0.2) signOk = Math.sign(dz) === s.sign;
      }
    }
    return { jump: pathMaxJump(p), dots: this.flow.count, ends: [...p.slice(0, 3), ...p.slice(-3)], signOk, current: stallCurrent(this.cfg) };
  }

  dispose(): void {
    disposeTree(this.root);
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
