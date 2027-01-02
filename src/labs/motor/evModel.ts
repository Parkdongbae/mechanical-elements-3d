// 모터의 원리 — 전기차 구동 모터 3D 모형(테슬라 · 현대모비스): 앞을 잘라 보인 고정자·회전자, 인버터, 기름 길, 감은 선 크게 보기
// 코일에 흐르는 전류의 방향, 극의 자리, 막대 전류, 힘의 방향은 모두 physics.ts 의 계산값으로 그린다.

import * as THREE from 'three';
import { copper, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, merge, pathFrom, tint } from '../../models/parts/geom';
import { COL, type EvRotor } from './data';
import { Arrow, SpinArrow, box, cylZ, disposeTree, roundPath, shadowAll, textSprite, tube, v3, type TagDef } from './parts';
import {
  D2R,
  EV_BARS,
  EV_DELTA,
  EV_PAIRS,
  EV_SLOTS,
  SLOT_H,
  SLOT_W,
  WIRE_R,
  dirOf,
  evBar,
  evCurrents,
  evFieldAngle,
  evRadial,
  evSlots,
  evTorques,
  pinWires,
  roundWires,
  slotFill,
  tangentOf,
  type EvSlot,
  type Three
} from './physics';

export type EvMaker = 'tesla' | 'mobis';
export type EvView = 'all' | 'wire' | 'oil' | 'body';

const CY = 2.0;
const BASE = 0.1;
const ZF = 0.35; // 잘라 낸 앞면
const ZB = -0.7;
const RS = 1.55; // 고정자 바깥
const RR = 0.94; // 회전자 바깥
const PHASE = [COL.phaseU, COL.phaseV, COL.phaseW];
const DROPS = 130;
const GEAR = { x: 1.664, y: -0.35, r1: 0.34, r2: 1.36 }; // 감속기: 작은 기어 → 큰 기어(4배)

/** 감은 선 크게 보기에서 두 홈의 가운데 x */
const SLOT_X = [-1.75, -0.15];
/** 홈 가운데 높이(쇠 덩이가 받침에 앉는다) */
const WIRE_Y = 0.95 + 0.3 + SLOT_H / 2;

/** 이름표를 모형 바깥에 두고 부품까지 잇는 지시선: 도는 N·S 글자를 이름표가 가리지 않게 한다 */
interface Lead {
  inner: (o: THREE.Vector3) => boolean;
  outer: THREE.Vector3;
}
/** 지시선이 끝나는 반지름(도는 글자의 바깥 끝보다 크다) */
const R_LEAD = 1.74;
const MAX_LEAD = 8;

interface Drop {
  /** 나타날 차례까지 남은 시간(−) 또는 나이 */
  age: number;
  a: number;
}

function ringShape(r0: number, r1: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, 0, Math.PI * 2, false);
  s.holes.push(circlePath(0, 0, r0));
  return s;
}

function gearShape(n: number, r: number, hole: number): THREE.Shape {
  const pts: [number, number][] = [];
  const m = r / n;
  for (let i = 0; i < n; i++)
    for (const [f, rr] of [
      [-0.3, r - 1.1 * m],
      [-0.15, r + 0.9 * m],
      [0.15, r + 0.9 * m],
      [0.3, r - 1.1 * m]
    ] as const) {
      const a = ((i + f) / n) * Math.PI * 2;
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  s.holes.push(circlePath(0, 0, hole));
  return s;
}

/** 전류 방향 표시(⊙ 앞으로 나옴 / ⊗ 뒤로 들어감) */
function glyphTexture(out: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(32, 32, 30, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = g.fillStyle = '#111827';
  if (out) {
    g.beginPath();
    g.arc(32, 32, 13, 0, Math.PI * 2);
    g.fill();
  } else {
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(15, 15);
    g.lineTo(49, 49);
    g.moveTo(49, 15);
    g.lineTo(15, 49);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.own = true;
  return t;
}

export class EvModel {
  readonly root = new THREE.Group();
  /** 모터 전체(감은 선 크게 보기에서는 숨긴다) */
  private readonly motor = new THREE.Group();
  private readonly wire = new THREE.Group();
  private readonly rotor = new THREE.Group();
  private readonly fieldG = new THREE.Group();
  private readonly statorLetters: THREE.Sprite[] = [];
  private readonly oilG = new THREE.Group();
  private readonly shell = new THREE.Group();
  private readonly mats = {
    body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }),
    core: new THREE.MeshStandardMaterial({ color: 0x8b96a3, roughness: 0.55, metalness: 0.25 }),
    rotor: new THREE.MeshStandardMaterial({ color: 0xaab3bd, roughness: 0.5, metalness: 0.25 }),
    copper: copper({ roughness: 0.38 }),
    steel: steel(),
    north: new THREE.MeshStandardMaterial({ color: COL.north, roughness: 0.45 }),
    south: new THREE.MeshStandardMaterial({ color: COL.south, roughness: 0.45 }),
    field: new THREE.MeshStandardMaterial({ color: COL.field, emissive: COL.field, emissiveIntensity: 0.4, roughness: 0.6 }),
    mark: new THREE.MeshStandardMaterial({ color: COL.mark, emissive: COL.mark, emissiveIntensity: 0.4, roughness: 0.5 }),
    paint: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
    shell: new THREE.MeshStandardMaterial({ color: 0x7fa6cf, roughness: 0.4, transparent: true, opacity: 0.2, depthWrite: false }),
    glass: new THREE.MeshStandardMaterial({ color: 0xbcd3e6, roughness: 0.25, transparent: true, opacity: 0.35, depthWrite: false }),
    oil: new THREE.MeshStandardMaterial({ color: COL.oil, emissive: COL.oil, emissiveIntensity: 0.35, roughness: 0.25 })
  };
  private readonly phaseMats: THREE.MeshStandardMaterial[] = [];
  private readonly slots: EvSlot[] = evSlots();
  private readonly coils: THREE.InstancedMesh;
  private readonly perSlot: number;
  private readonly tips: THREE.InstancedMesh;
  private readonly outMark: THREE.InstancedMesh;
  private readonly inMark: THREE.InstancedMesh;
  private bars: THREE.InstancedMesh | null = null;
  private barOut: THREE.InstancedMesh | null = null;
  private barIn: THREE.InstancedMesh | null = null;
  private readonly push: Arrow[] = [];
  private readonly ironPush: Arrow[] = [];
  private readonly spin = new SpinArrow(1.84, 17, 0.035);
  private readonly drops: THREE.InstancedMesh;
  private readonly dropS: Drop[] = [];
  private readonly rotorLetters: THREE.Sprite[] = [];
  private leads: Lead[] = [];
  private readonly leadLine: THREE.InstancedMesh;
  private readonly leadDot: THREE.InstancedMesh;
  private readonly gearSpin: SpinArrow[] = [];
  /** 이름표가 켜져 있을 때만 지시선도 보인다 */
  labelsOn = true;
  private rotorNeedle: THREE.Object3D | null = null;
  private readonly gears: THREE.Object3D[] = [];
  private view: EvView = 'all';
  private oil = false;
  private iron = false;
  private feed = 0;
  private readonly m = new THREE.Matrix4();
  private readonly c = new THREE.Color();
  /** 검사용·안내판용 지금 값 */
  st: { i: Three; field: number; rotor: number; torque: number; iron: number } = { i: [1, 0, 0], field: 0, rotor: 0, torque: 0, iron: 0 };

  constructor(
    readonly maker: EvMaker,
    readonly kind: EvRotor
  ) {
    const root = this.root;
    root.name = 'evMotor';
    root.add(this.motor, this.wire);
    const mo = this.motor;

    // ── 받침 ──
    const fixed = [maker === 'mobis' ? box(4.6, BASE, 2.6, 0, BASE / 2, 0.35, 0xcbb692) : box(5.0, BASE, 3.3, 0.35, BASE / 2, 0.05, 0xcbb692)];
    for (const s of [-1, 1]) fixed.push(box(0.34, 0.5, 0.7, s * 0.72, BASE + 0.25, -0.2, 0x6b7684));
    mo.add(new THREE.Mesh(merge(fixed), this.mats.body));

    // ── 고정자 쇠: 홈 서른여섯 ──
    const hole: [number, number][] = [];
    const hw = 0.052;
    for (let j = 0; j < EV_SLOTS; j++) {
      const a = (90 - this.slots[j]!.phi) * D2R;
      const u = [Math.cos(a), Math.sin(a)] as const;
      const at = (r: number, t: number): [number, number] => [u[0] * r + u[1] * t, u[1] * r - u[0] * t];
      hole.push(at(1.05, -hw), at(1.33, -hw), at(1.33, hw), at(1.05, hw));
    }
    const st = new THREE.Shape();
    st.absarc(0, 0, RS, 0, Math.PI * 2, false);
    st.holes.push(pathFrom(hole));
    const core = new THREE.Mesh(extrude(st, ZF - ZB, 0, 72), this.mats.core);
    core.position.set(0, CY, (ZF + ZB) / 2);
    mo.add(core);
    // 잘라 낸 뒤쪽의 코일 끝
    const endTurn = new THREE.Mesh(extrude(ringShape(1.08, 1.31), 0.24, 0.05, 72), this.mats.copper);
    endTurn.position.set(0, CY, ZB - 0.13);
    mo.add(endTurn);

    // ── 홈 속 구리 선(테슬라는 둥근 선 시절 모습, 모비스는 머리핀 선) ──
    const pin = maker === 'mobis';
    const layout: [number, number][] = [];
    if (pin) for (let k = 0; k < 4; k++) layout.push([1.1 + k * 0.064, 0]);
    else for (let k = 0; k < 6; k++) for (const t of [-0.024, 0.024]) layout.push([1.08 + k * 0.045 + (t > 0 ? 0.012 : 0), t]);
    this.perSlot = layout.length;
    const len = ZF - ZB + 0.06;
    const wg = pin ? new THREE.BoxGeometry(0.092, 0.058, len) : cylZ(0.0205, -len / 2, len / 2, 12);
    this.coils = new THREE.InstancedMesh(wg, new THREE.MeshStandardMaterial({ roughness: 0.5 }), EV_SLOTS * this.perSlot);
    const q = new THREE.Quaternion();
    const one = v3(1, 1, 1);
    const Z = v3(0, 0, 1);
    this.slots.forEach((s, j) => {
      const r = dirOf(s.phi);
      const t = tangentOf(s.phi);
      q.setFromAxisAngle(Z, -s.phi * D2R);
      layout.forEach(([rr, tt], k) => this.coils.setMatrixAt(j * this.perSlot + k, this.m.compose(v3(r[0] * rr + t[0] * tt, CY + r[1] * rr + t[1] * tt, ZF + 0.015 - len / 2), q, one)));
    });
    mo.add(this.coils);

    // ── 이 끝(극의 색이 나타나는 곳) ──
    const tipG = extrude(annularSector(0.985, 1.046, (90 - 3.5) * D2R, (90 + 3.5) * D2R), ZF - ZB + 0.03, 0, 6);
    this.tips = new THREE.InstancedMesh(tipG, new THREE.MeshStandardMaterial({ roughness: 0.5 }), EV_SLOTS);
    for (let j = 0; j < EV_SLOTS; j++) this.tips.setMatrixAt(j, this.m.makeRotationZ(-this.tipAngle(j) * D2R).setPosition(0, CY, (ZF + ZB) / 2 + 0.012));
    mo.add(this.tips);

    const glyph = (out: boolean, n: number): THREE.InstancedMesh => {
      const g = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glyphTexture(out), transparent: true, depthWrite: false, toneMapped: false }), n);
      g.userData.noAO = true;
      g.frustumCulled = false;
      g.renderOrder = 3;
      return g;
    };
    this.outMark = glyph(true, EV_SLOTS);
    this.inMark = glyph(false, EV_SLOTS);
    mo.add(this.outMark, this.inMark);

    // ── 도는 자기장: 고정자 N극에서 나와 회전자를 지나 이웃한 S극으로 ──
    const i0 = evCurrents(0);
    const lines: THREE.BufferGeometry[] = [];
    for (let p = 0; p < EV_PAIRS * 2; p++) {
      const a = p * (180 / EV_PAIRS);
      const north = evRadial(i0, a) < 0;
      const l = textSprite(north ? 'N' : 'S', '#ffffff', north ? '#d8362f' : '#2468c9', 0.27);
      const d = dirOf(a);
      l.position.set(d[0] * 1.44, d[1] * 1.44, ZF + 0.2);
      l.renderOrder = 6;
      this.statorLetters.push(l);
      this.fieldG.add(l);
      if (!north) continue;
      for (const s of [-1, 1]) {
        const at = (r: number, off: number): THREE.Vector3 => {
          const v = dirOf(a + s * off);
          return v3(v[0] * r, v[1] * r, ZF + 0.14);
        };
        const pts = [at(1.26, 7), at(0.86, 8)];
        for (let k = 1; k < 8; k++) pts.push(at(0.86 - 0.24 * Math.sin((Math.PI * k) / 8), 8 + (44 * k) / 8));
        pts.push(at(0.86, 52), at(1.1, 53));
        lines.push(tube(roundPath(pts, 0.05), 0.016, 8));
        const cone = (from: THREE.Vector3, to: THREE.Vector3): void => {
          const g = new THREE.ConeGeometry(0.05, 0.14, 14);
          g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), to.clone().sub(from).normalize()));
          lines.push(g.translate(to.x, to.y, to.z));
        };
        cone(at(1.1, 53), at(1.2, 53));
        cone(pts[4]!, pts[5]!);
      }
    }
    const fl = new THREE.Mesh(merge(lines), this.mats.field);
    fl.userData.noAO = true;
    this.fieldG.add(fl, this.needle(1.0, 1.3, this.mats.field));
    this.fieldG.position.y = CY;
    mo.add(this.fieldG);

    this.rotor.position.y = CY;
    mo.add(this.rotor);
    this.buildRotor();
    for (let k = 0; k < EV_PAIRS * 2; k++) {
      const a = new Arrow(COL.force, 0.032);
      const b = new Arrow(COL.iron, 0.032);
      this.push.push(a);
      this.ironPush.push(b);
      mo.add(a.group, b.group);
    }
    this.spin.group.position.set(0, CY, 0);
    if (maker === 'mobis') this.spin.group.rotation.z = 42 * D2R; // 위에는 인버터가 있어 왼쪽 위로 비켜 둔다
    mo.add(this.spin.group);

    const lead = new THREE.MeshBasicMaterial({ color: 0x1e293b, toneMapped: false });
    this.leadLine = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0085, 0.0085, 1, 6).translate(0, 0.5, 0), lead, MAX_LEAD);
    this.leadDot = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 12, 10), lead, MAX_LEAD);
    for (const x of [this.leadLine, this.leadDot]) {
      x.userData.noAO = true;
      x.frustumCulled = false;
      x.count = 0;
      mo.add(x);
    }

    this.buildInverter();
    if (maker === 'mobis') this.buildBody();
    this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.038, 10, 8), this.mats.oil, DROPS);
    this.drops.frustumCulled = false;
    this.drops.userData.noAO = true;
    for (let k = 0; k < DROPS; k++) this.dropS.push({ age: -1, a: 0 });
    this.buildOil();
    this.buildWire();
    shadowAll(root);
    this.setMode('all', false, false);
  }

  private tipAngle(j: number): number {
    return (j * 360) / EV_SLOTS;
  }

  /** 가운데에서 바깥을 가리키는 바늘(위쪽 0°) */
  private needle(r0: number, r1: number, mat: THREE.Material): THREE.Mesh {
    const g = new THREE.BoxGeometry(0.035, r1 - r0 - 0.12, 0.02).translate(0, (r0 + r1 - 0.12) / 2, 0);
    const h = new THREE.ConeGeometry(0.06, 0.14, 3).translate(0, r1 - 0.07, 0);
    h.scale(1, 1, 0.4);
    const m = new THREE.Mesh(merge([g, h]), mat);
    m.position.z = ZF + 0.24;
    m.userData.noAO = true;
    return m;
  }

  // ───────────────────────── 회전자 ─────────────────────────

  private buildRotor(): void {
    const g = this.rotor;
    const hollow = this.maker === 'tesla';
    const front = 0.8;
    const sh = hollow ? extrude(ringShape(0.115, 0.2), front + 1.15, 0.01, 40) : cylZ(0.2, -1.15, front, 40);
    if (hollow) sh.translate(0, 0, (front - 1.15) / 2);
    g.add(new THREE.Mesh(sh, this.mats.steel));
    if (hollow) {
      // 기름이 나오는 구멍 넷
      const h = [0, 1, 2, 3].map((k) => new THREE.CylinderGeometry(0.032, 0.032, 0.02, 14).translate(0, 0.2, 0).rotateZ(-k * 90 * D2R));
      const m = new THREE.Mesh(merge(h), new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.9 }));
      m.position.z = 0.66;
      g.add(m);
    }
    if (this.kind === 'im') {
      // 쇠 원통 + 구리 막대 + 양 끝 고리(앞쪽은 막대가 보이게 쇠를 짧게 잘랐다)
      g.add(new THREE.Mesh(extrude(ringShape(0.201, RR), 0.16 - ZB, 0.01, 72).translate(0, 0, (0.16 + ZB) / 2), this.mats.rotor));
      this.bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.19, 0.4 + 0.78), new THREE.MeshStandardMaterial({ roughness: 0.4 }), EV_BARS);
      for (let k = 0; k < EV_BARS; k++) {
        const r = dirOf((360 * k) / EV_BARS);
        this.bars.setMatrixAt(k, this.m.makeRotationZ(-((360 * k) / EV_BARS) * D2R).setPosition(r[0] * 0.825, r[1] * 0.825, (0.4 - 0.78) / 2));
      }
      g.add(this.bars);
      for (const z of [0.38, -0.8]) g.add(new THREE.Mesh(extrude(ringShape(0.6, 0.745), 0.12, 0.012, 64).translate(0, 0, z), this.mats.copper));
      const mk = (out: boolean): THREE.InstancedMesh => {
        const x = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), (out ? this.outMark : this.inMark).material as THREE.Material, EV_BARS);
        x.userData.noAO = true;
        x.frustumCulled = false;
        x.renderOrder = 3;
        return x;
      };
      this.barOut = mk(true);
      this.barIn = mk(false);
      this.rotorNeedle = this.needle(0.22, 0.97, this.mats.mark);
      g.add(this.barOut, this.barIn, this.rotorNeedle);
      return;
    }
    // 자석 묻은 회전자: 극마다 V 자 구멍 둘, 자석 양 끝에 빈 틈
    const s = new THREE.Shape();
    s.absarc(0, 0, RR, 0, Math.PI * 2, false);
    s.holes.push(circlePath(0, 0, 0.201));
    const red: THREE.BufferGeometry[] = [];
    const blue: THREE.BufferGeometry[] = [];
    const P0 = [0.085, 0.56] as const;
    const P1 = [0.325, 0.8] as const;
    const L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]);
    const d = [(P1[0] - P0[0]) / L, (P1[1] - P0[1]) / L] as const;
    const n = [-d[1], d[0]] as const; // 극 바깥(틈) 쪽
    for (let p = 0; p < EV_PAIRS * 2; p++) {
      const a = p * (180 / EV_PAIRS);
      const ca = Math.cos(a * D2R);
      const sa = Math.sin(a * D2R);
      for (const k of [1, -1]) {
        const at = (along: number, off: number): [number, number] => {
          const x = k * (P0[0] + d[0] * along + n[0] * off);
          const y = P0[1] + d[1] * along + n[1] * off;
          return [x * ca + y * sa, -x * sa + y * ca];
        };
        s.holes.push(pathFrom([at(-0.035, -0.055), at(L + 0.035, -0.055), at(L + 0.035, 0.055), at(-0.035, 0.055)]));
        const slab = (o0: number, o1: number): THREE.BufferGeometry => {
          const q = new THREE.Shape();
          [at(0.03, o0), at(L - 0.03, o0), at(L - 0.03, o1), at(0.03, o1)].forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
          q.closePath();
          return extrude(q, ZF - ZB - 0.02, 0, 1).translate(0, 0, (ZF + ZB) / 2);
        };
        // 짝수 극은 바깥이 N
        (p % 2 ? blue : red).push(slab(0.0005, 0.05));
        (p % 2 ? red : blue).push(slab(-0.05, -0.0005));
      }
      const l = textSprite(p % 2 ? 'S' : 'N', '#ffffff', p % 2 ? '#2468c9' : '#d8362f', 0.17);
      const v = dirOf(a);
      l.position.set(v[0] * 0.8, v[1] * 0.8, ZF + 0.1);
      l.renderOrder = 5;
      this.rotorLetters.push(l);
      g.add(l);
    }
    g.add(new THREE.Mesh(extrude(s, ZF - 0.02 - ZB, 0, 72).translate(0, 0, (ZF - 0.02 + ZB) / 2), this.mats.rotor));
    g.add(new THREE.Mesh(merge(red), this.mats.north), new THREE.Mesh(merge(blue), this.mats.south));
    const nd = this.needle(0.22, 0.97, this.mats.mark);
    nd.rotation.z = (-EV_DELTA / EV_PAIRS) * D2R; // 처음에 자기장 바늘과 나란하게
    this.rotorNeedle = nd;
    g.add(nd);
  }

  // ───────────────────────── 인버터와 세 갈래 전선 ─────────────────────────

  private buildInverter(): void {
    const mo = this.motor;
    const top = this.maker === 'mobis';
    // 모비스: 모터 위에 얹힌 상자 / 테슬라 탭: 받침 위 상자
    const p = top ? v3(0, CY + RS + 0.42, -0.25) : v3(2.25, BASE + 0.3, -0.35);
    if (!top) {
      mo.add(new THREE.Mesh(merge([box(0.85, 0.5, 0.9, p.x, BASE + 0.25, p.z, 0x475569, 0.05), box(0.7, 0.03, 0.74, p.x, BASE + 0.515, p.z, 0x94a3b8, 0.03)]), this.mats.body));
    } else {
      // 속이 비치는 상자 안의 회로판
      mo.add(new THREE.Mesh(merge([box(1.7, 0.05, 0.9, 0, p.y - 0.12, p.z, 0x14734a, 0.03), ...[-0.5, 0, 0.5].map((x) => box(0.3, 0.12, 0.4, x, p.y - 0.03, p.z + 0.1, 0x1f2937, 0.02))]), this.mats.body));
    }
    for (let k = 0; k < 3; k++) {
      const m = new THREE.MeshStandardMaterial({ color: PHASE[k], emissive: PHASE[k], emissiveIntensity: 0, roughness: 0.5 });
      this.phaseMats.push(m);
      let pts: THREE.Vector3[];
      if (top) {
        const x = (k - 1) * 0.5;
        pts = [v3(x, p.y - 0.1, p.z - 0.05), v3(x, p.y - 0.1, ZB - 0.28), v3(x * 0.7, CY + 1.25, ZB - 0.28), v3(x * 0.7, CY + 1.18, ZB - 0.2)];
      } else {
        const a = dirOf(100 + k * 9);
        const z = p.z - 0.22 + k * 0.2;
        pts = [v3(p.x - 0.42, BASE + 0.34, z), v3(p.x - 0.56 - k * 0.07, BASE + 0.34, z), v3(p.x - 0.56 - k * 0.07, CY + a[1] * 1.66, z), v3(p.x - 0.56 - k * 0.07, CY + a[1] * 1.66, ZB - 0.3), v3(a[0] * 1.2, CY + a[1] * 1.2, ZB - 0.3), v3(a[0] * 1.2, CY + a[1] * 1.2, ZB - 0.2)];
      }
      mo.add(new THREE.Mesh(tube(roundPath(pts, 0.1), 0.04, 10), m));
    }
    // 전지에서 오는 직류 두 줄(빨강 +, 검정 −)
    const dc = [-1, 1].map((s) => {
      const pts = top
        ? [v3(-0.8, p.y - 0.1, p.z + s * 0.12), v3(-1.95, p.y - 0.1, p.z + s * 0.12), v3(-1.95 - 0.1 * s, BASE + 0.05, p.z + s * 0.12), v3(-2.15, BASE + 0.05, p.z + s * 0.12)]
        : [v3(p.x + s * 0.14, BASE + 0.14, p.z + 0.44), v3(p.x + s * 0.14, BASE + 0.05, p.z + 0.6), v3(p.x + s * 0.14, BASE + 0.05, 1.7)];
      return tint(tube(roundPath(pts, 0.1), 0.035, 10), s > 0 ? 0xc93a34 : 0x20252c);
    });
    mo.add(new THREE.Mesh(merge(dc), this.mats.body));
  }

  // ───────────────────────── 모비스: 한 몸 구조 ─────────────────────────

  private buildBody(): void {
    const g = this.shell;
    const hz = ZF - ZB + 0.3;
    const parts = [extrude(ringShape(RS + 0.02, RS + 0.09), hz, 0.01, 72).translate(0, CY, ZF - hz / 2)];
    parts.push(box(2.1, 0.5, 1.15, 0, CY + RS + 0.36, -0.25, 0xffffff, 0.08));
    // 감속기 상자: 두 원을 감싼 모양
    const R1 = 0.62;
    const R2 = GEAR.r2 + 0.14;
    const D = Math.hypot(GEAR.x, GEAR.y);
    const th = Math.atan2(GEAR.y, GEAR.x);
    const be = Math.acos((R1 - R2) / D);
    const s = new THREE.Shape();
    s.absarc(0, 0, R1, th + be, th - be + Math.PI * 2, false);
    s.absarc(GEAR.x, GEAR.y, R2, th - be, th + be, false);
    s.closePath();
    parts.push(extrude(s, 0.55, 0.02, 40).translate(0, CY, -1.36));
    const skin = merge(parts);
    g.add(new THREE.Mesh(skin, this.mats.shell));
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(skin, 40), new THREE.LineBasicMaterial({ color: 0x3f6fb0, transparent: true, opacity: 0.55 }));
    edge.userData.noAO = true;
    g.add(edge);
    this.motor.add(g);

    const small = new THREE.Mesh(extrude(gearShape(10, GEAR.r1, 0.19), 0.3, 0.008, 4), this.mats.steel);
    small.position.set(0, CY, -1.36);
    const big = new THREE.Mesh(extrude(gearShape(40, GEAR.r2, 0.13), 0.24, 0.008, 4), this.mats.steel);
    const axle = new THREE.Mesh(cylZ(0.14, -2.0 + 1.36, 0.75 + 1.36, 32), this.mats.steel);
    const bigG = new THREE.Group();
    bigG.add(big, axle);
    bigG.position.set(GEAR.x, CY + GEAR.y, -1.36);
    const shaft = new THREE.Mesh(cylZ(0.185, -1.6, -1.1, 32), this.mats.steel);
    shaft.position.y = CY;
    // 도는 것이 보이게 하는 보라 표시와 도는 방향 화살표(뒤쪽 면)
    small.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.012).translate(0, 0.245, -0.157), this.mats.mark));
    big.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.95, 0.012).translate(0, 0.72, -0.127), this.mats.mark));
    for (const [x, y, rad, half] of [
      [0, CY, 0.52, 42],
      [GEAR.x, CY + GEAR.y, 1.0, 24]
    ] as const) {
      const a = new SpinArrow(rad, half, 0.03);
      a.group.position.set(x, y, -1.72);
      this.gearSpin.push(a);
      this.motor.add(a.group);
    }
    this.gears.push(small, bigG);
    this.motor.add(small, bigG, shaft);
  }

  // ───────────────────────── 기름 길 ─────────────────────────

  private buildOil(): void {
    const g = this.oilG;
    const pan = merge([box(2.5, 0.04, 0.8, 0, BASE + 0.03, 0.78, 0x64748b), ...[-1, 1].map((s) => box(0.05, 0.16, 0.8, s * 1.25, BASE + 0.09, 0.78, 0x64748b)), box(2.5, 0.16, 0.05, 0, BASE + 0.09, 1.19, 0x64748b)]);
    g.add(new THREE.Mesh(pan, this.mats.body));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.05, 0.72).translate(0, BASE + 0.085, 0.79), this.mats.oil));
    if (this.maker === 'tesla') {
      // 기름받이 → 축 속으로 들어가는 길(비치는 관)
      g.add(new THREE.Mesh(tube(roundPath([v3(0, BASE + 0.1, 1.0), v3(0, CY, 1.0), v3(0, CY, 0.81)], 0.12), 0.07, 14), this.mats.glass));
    } else {
      const x = -1.85;
      const pump = [
        new THREE.CylinderGeometry(0.24, 0.24, 0.5, 32).rotateX(Math.PI / 2).translate(x, BASE + 0.34, 0.72),
        new THREE.BoxGeometry(0.4, 0.1, 0.5).translate(x, BASE + 0.05, 0.72),
        new THREE.CylinderGeometry(0.1, 0.1, 0.14, 24).rotateX(Math.PI / 2).translate(x, BASE + 0.34, 1.02)
      ];
      g.add(new THREE.Mesh(merge(pump.map((p) => tint(p, 0x3f6fb0))), this.mats.body));
      g.add(new THREE.Mesh(tube(roundPath([v3(-1.2, BASE + 0.1, 0.72), v3(x + 0.2, BASE + 0.16, 0.72)], 0.05), 0.05, 12), this.mats.glass));
      const arc: THREE.Vector3[] = [v3(x, BASE + 0.5, 0.72), v3(x, CY, 0.72)];
      for (let a = -62; a <= 50; a += 4) {
        const d = dirOf(a);
        arc.push(v3(d[0] * 1.68, CY + d[1] * 1.68, 0.72));
      }
      g.add(new THREE.Mesh(tube(arc, 0.055, 12), this.mats.glass));
      const noz = this.nozzles().map((a) => new THREE.ConeGeometry(0.05, 0.14, 14).rotateX(Math.PI).translate(0, 1.58, 0).rotateZ(-a * D2R).translate(0, CY, 0.72));
      g.add(new THREE.Mesh(merge(noz), this.mats.steel));
    }
    g.add(this.drops);
    this.motor.add(g);
  }

  private nozzles(): number[] {
    return [-48, -24, 0, 24, 48];
  }

  /** 방울 하나의 자리. 나이 0~1 길 들어오기, 1~2 뿌려지기, 2~3 코일을 타고 내려오기, 3~4 떨어지기 */
  private dropPos(d: Drop, k: number, out: THREE.Vector3): boolean {
    const u = d.age;
    if (u < 0) return false;
    const hitR = 1.2;
    let hitA: number;
    if (this.maker === 'tesla') {
      const r0 = 0.2;
      if (u < 1) {
        // 기름받이에서 관을 타고 올라 축 속으로
        const rise = CY - BASE - 0.1;
        const s = u * (rise + 0.34);
        if (s < rise) out.set(0, BASE + 0.1 + s, 1.0);
        else out.set(0, CY, 1.0 - (s - rise));
        return true;
      }
      // 구멍을 떠난 뒤에는 곧게 날아간다: 바깥 쪽 빠르기 + 도는 쪽 빠르기
      const r = dirOf(d.a);
      const t = tangentOf(d.a);
      const side = 0.7;
      const L = (-r0 + Math.sqrt(r0 * r0 - (1 + side * side) * (r0 * r0 - hitR * hitR))) / (1 + side * side);
      const ex = r[0] * (r0 + L) + t[0] * L * side;
      const ey = r[1] * (r0 + L) + t[1] * L * side;
      hitA = Math.atan2(ex, ey) / D2R;
      if (u < 2) {
        const f = (u - 1) * L;
        out.set(r[0] * (r0 + f) + t[0] * f * side, CY + r[1] * (r0 + f) + t[1] * f * side, 0.66 - 0.2 * (u - 1));
        return true;
      }
    } else {
      const n = this.nozzles();
      hitA = n[k % n.length]! + d.a;
      if (u < 1) return false;
      if (u < 2) {
        const a = n[k % n.length]! + d.a * (u - 1);
        const v = dirOf(a);
        const r = 1.5 - (1.5 - hitR) * (u - 1);
        out.set(v[0] * r, CY + v[1] * r, 0.72 - 0.26 * (u - 1));
        return true;
      }
    }
    const s = hitA >= 0 ? 1 : -1;
    const end = s * (180 - (5 + ((k * 37) % 32)));
    const far = Math.abs(hitA) > Math.abs(end) ? hitA : end;
    if (u < 3) {
      const e = (u - 2) * (u - 2) * 0.5 + (u - 2) * 0.5;
      const v = dirOf(hitA + (far - hitA) * e);
      const r = hitR + ((k * 13) % 7) * 0.012;
      out.set(v[0] * r, CY + v[1] * r, 0.46);
      return true;
    }
    const v = dirOf(far);
    const y0 = CY + v[1] * hitR;
    const f = u - 3;
    out.set(v[0] * hitR, y0 + (BASE + 0.12 - y0) * f * f, 0.46 + 0.06 * f);
    return true;
  }

  /** dt = 기름이 움직이는 시간. 테슬라는 축이 돌 때만 뿌려진다 */
  private moveDrops(dt: number, rotor: number): void {
    const p = v3(0, 0, 0);
    let n = 0;
    this.feed += dt;
    const gap = 0.022;
    for (let k = 0; k < DROPS; k++) {
      const d = this.dropS[k]!;
      if (d.age < 0) {
        if (this.feed < gap) continue;
        this.feed -= gap;
        d.age = this.maker === 'mobis' ? 1 : 0;
        d.a = this.maker === 'mobis' ? ((k * 7.3) % 20) - 10 : 0;
      } else {
        const was = d.age;
        const rate = was < 1 ? 1.1 : was < 2 ? 2.2 : was < 3 ? 0.8 : 2.2;
        d.age += dt * rate;
        if (this.maker === 'tesla' && was < 1 && d.age >= 1) d.a = rotor + 90 * (k % 4); // 이 순간의 구멍 자리에서 떠난다
        if (d.age >= 4) d.age = -1;
      }
      if (this.dropPos(d, k, p)) this.drops.setMatrixAt(n++, this.m.makeTranslation(p.x, p.y, p.z));
    }
    this.feed = Math.min(this.feed, gap * 4);
    this.drops.count = n;
    this.drops.instanceMatrix.needsUpdate = true;
  }

  // ───────────────────────── 감은 선 크게 보기(개념 그림) ─────────────────────────

  private buildWire(): void {
    const g = this.wire;
    const y = WIRE_Y;
    const dz = 0.7;
    const w = SLOT_W / 2;
    const h = SLOT_H / 2;
    const iron: THREE.BufferGeometry[] = [];
    const wires: THREE.BufferGeometry[] = [];
    SLOT_X.forEach((x, k) => {
      const s = new THREE.Shape();
      const W = w + 0.22;
      const pts: [number, number][] = [
        [-W, -h - 0.06],
        [-w + 0.14, -h - 0.06],
        [-w + 0.14, -h - 0.01],
        [-w - 0.01, -h - 0.01],
        [-w - 0.01, h + 0.01],
        [w + 0.01, h + 0.01],
        [w + 0.01, -h - 0.01],
        [w - 0.14, -h - 0.01],
        [w - 0.14, -h - 0.06],
        [W, -h - 0.06],
        [W, h + 0.3],
        [-W, h + 0.3]
      ];
      pts.forEach(([px, py], i) => (i ? s.lineTo(px, -py) : s.moveTo(px, -py))); // 홈의 열린 쪽을 위로
      s.closePath();
      iron.push(extrude(s, dz, 0.01, 4).translate(x, y, 0));
      if (k === 0) for (const [px, py] of roundWires()) wires.push(cylZ(WIRE_R, -dz / 2, dz / 2 + 0.06, 28).translate(x + px, y + py, 0));
      else for (const [py, ww, hh] of pinWires()) wires.push(box(ww, hh, dz + 0.06, x, y + py, 0.03, 0xffffff, 0.03).deleteAttribute('color'));
      // 채운 정도 막대
      const f = slotFill(k ? 'pin' : 'round');
      const bx = x + w + 0.37;
      const fr = new THREE.Mesh(new THREE.BoxGeometry(0.15, SLOT_H, 0.1).translate(bx, y, 0.3), this.mats.glass);
      const fill = new THREE.Mesh(new THREE.BoxGeometry(0.12, SLOT_H * f, 0.07).translate(bx, y - h + (SLOT_H * f) / 2, 0.4), new THREE.MeshStandardMaterial({ color: k ? 0x16a34a : 0xf59e0b, roughness: 0.6 }));
      g.add(fr, fill);
    });
    g.add(new THREE.Mesh(merge(iron), this.mats.core));
    // 머리핀 선 하나: 네모 단면을 U 자로 굽힌 모습
    const sec = new THREE.Shape();
    sec.moveTo(-0.07, -0.05);
    sec.lineTo(0.07, -0.05);
    sec.lineTo(0.07, 0.05);
    sec.lineTo(-0.07, 0.05);
    sec.closePath();
    const path = new THREE.CurvePath<THREE.Vector3>();
    const X = 1.55;
    path.add(new THREE.LineCurve3(v3(X - 0.3, 0.951, 0.1), v3(X - 0.3, y + 0.45, 0.1)));
    path.add(new THREE.CubicBezierCurve3(v3(X - 0.3, y + 0.45, 0.1), v3(X - 0.3, y + 0.98, 0.1), v3(X + 0.3, y + 0.98, 0.1), v3(X + 0.3, y + 0.45, 0.1)));
    path.add(new THREE.LineCurve3(v3(X + 0.3, y + 0.45, 0.1), v3(X + 0.3, 0.951, 0.1)));
    wires.push(new THREE.ExtrudeGeometry(sec, { steps: 90, extrudePath: path, bevelEnabled: false }));
    g.add(new THREE.Mesh(merge(wires), new THREE.MeshStandardMaterial({ color: 0xd07a45, roughness: 0.45, metalness: 0.35 })));
    g.add(new THREE.Mesh(merge([box(4.9, BASE, 1.7, -0.2, BASE / 2 + 0.85, 0, 0xcbb692)]), this.mats.body));
  }

  // ───────────────────────── 매 프레임 ─────────────────────────

  setMode(view: EvView, oilStage: boolean, iron: boolean): void {
    this.view = view;
    this.iron = iron;
    this.oil = view === 'oil' || (oilStage && view === 'all');
    const w = view === 'wire';
    this.wire.visible = w;
    this.motor.visible = !w;
    this.oilG.visible = this.oil;
    this.mats.shell.opacity = view === 'body' ? 0.3 : 0.17;
  }

  /** th = 자기장이 돈 각, rotor = 회전자가 돈 각(°, 자석 N극 축 또는 막대 0번), slip = 늦는 비율, dt = 흐른 시간, turning = 도는 중 */
  update(th: number, rotor: number, slip: number, dt: number, turning: boolean): void {
    const i = evCurrents(EV_PAIRS * th);
    const field = evFieldAngle(i, th);
    const im = this.kind === 'im';
    this.rotor.rotation.z = -rotor * D2R;
    this.fieldG.rotation.z = -field * D2R;
    this.gears[0]?.rotation.set(0, 0, -rotor * D2R);
    // 맞물린 큰 기어: 반대로 4분의 1. 이가 골에 들어가게 처음 각을 맞춘다
    if (this.gears[1]) {
      const c = Math.atan2(GEAR.y, GEAR.x);
      const a1 = -rotor * D2R;
      const ph = ((c - a1) / (Math.PI * 2)) * 10; // 작은 기어에서 맞닿는 자리의 이 번호
      this.gears[1].rotation.z = c + Math.PI + ((ph + 0.5) / 40) * Math.PI * 2;
    }

    // 코일 색 = 갈래, 밝기 = 전류의 세기. 표시 = 방향
    let no = 0;
    let ni = 0;
    this.slots.forEach((s, j) => {
      const cur = i[s.phase] * s.sign;
      const k = 0.28 + 0.85 * Math.abs(cur);
      this.c.setHex(PHASE[s.phase]!).multiplyScalar(k);
      for (let w = 0; w < this.perSlot; w++) this.coils.setColorAt(j * this.perSlot + w, this.c);
      const size = 0.115 * Math.sqrt(Math.abs(cur));
      if (size > 0.03) {
        const r = dirOf(s.phi);
        this.m.makeScale(size, size, 1).setPosition(r[0] * 1.2, CY + r[1] * 1.2, ZF + 0.055);
        if (cur > 0) this.outMark.setMatrixAt(no++, this.m);
        else this.inMark.setMatrixAt(ni++, this.m);
      }
    });
    this.outMark.count = no;
    this.inMark.count = ni;
    this.outMark.instanceMatrix.needsUpdate = this.inMark.instanceMatrix.needsUpdate = true;
    this.coils.instanceColor!.needsUpdate = true;
    this.phaseMats.forEach((m, k) => (m.emissiveIntensity = 0.55 * Math.abs(i[k]!)));
    for (let j = 0; j < EV_SLOTS; j++) {
      const b = evRadial(i, this.tipAngle(j)) / 1.5;
      this.c.setHex(0x9aa4af).lerp(new THREE.Color(b > 0 ? COL.south : COL.north), Math.min(1, Math.abs(b) * 1.15));
      this.tips.setColorAt(j, this.c);
    }
    this.tips.instanceColor!.needsUpdate = true;

    const clean = this.oil || this.view === 'body';
    this.fieldG.visible = !clean;
    if (this.rotorNeedle) this.rotorNeedle.visible = !clean;
    let torque = 0;
    let iron = 0;
    if (im) {
      const top = 2.25 * 0.06; // 가장 셀 때
      let bo = 0;
      let bi = 0;
      for (let k = 0; k < EV_BARS; k++) {
        const local = (360 * k) / EV_BARS;
        const s = evBar(i, rotor + local, slip);
        torque += s.torque / EV_BARS;
        const f = Math.min(1, Math.abs(s.current) / (1.5 * 0.05));
        this.bars!.setColorAt(k, this.c.setHex(0x8a4f2c).lerp(new THREE.Color(1.25, 0.85, 0.05), f));
        const r = dirOf(local);
        const size = 0.11 * Math.sqrt(f);
        if (size > 0.03) {
          this.m.makeRotationZ(rotor * D2R).scale(v3(size, size, 1)).setPosition(r[0] * 0.845, r[1] * 0.845, 0.412);
          if (s.current > 0) this.barOut!.setMatrixAt(bo++, this.m);
          else this.barIn!.setMatrixAt(bi++, this.m);
        }
      }
      this.barOut!.count = bo;
      this.barIn!.count = bi;
      this.barOut!.instanceMatrix.needsUpdate = this.barIn!.instanceMatrix.needsUpdate = true;
      this.bars!.instanceColor!.needsUpdate = true;
      // 극마다 전류가 가장 센 막대의 힘
      this.push.forEach((a, p) => {
        const want = field + p * (180 / EV_PAIRS);
        const k = Math.round(((want - rotor) * EV_BARS) / 360);
        const at = rotor + (k * 360) / EV_BARS;
        const f = evBar(i, at, slip).force;
        const m = Math.hypot(...f);
        const r = dirOf(at);
        a.set(v3(r[0] * 0.66, CY + r[1] * 0.66, ZF + 0.2), v3(...f).divideScalar(m || 1), clean ? 0 : 0.3 + 0.25 * Math.min(1, m / top));
      });
      this.ironPush.forEach((a) => (a.group.visible = false));
    } else {
      const t = evTorques(field, rotor);
      torque = t.magnet;
      iron = t.iron;
      const put = (a: Arrow, at: number, f: number, len: number): void => {
        const r = dirOf(at);
        const s = Math.sign(f);
        const d = v3(...tangentOf(at)).multiplyScalar(s);
        a.set(v3(r[0] * 0.95, CY + r[1] * 0.95, ZF + 0.22).addScaledVector(d, -len / 2), d, clean ? 0 : Math.abs(f) > 1e-3 ? len : 0);
      };
      this.push.forEach((a, p) => put(a, rotor + p * 60, t.magnet, 0.2 + 0.24 * Math.abs(t.magnet)));
      this.ironPush.forEach((a, p) => put(a, rotor + 30 + p * 60, this.iron ? t.iron : 0, 0.2 + 0.24 * Math.abs(t.iron)));
    }
    this.st = { i, field, rotor, torque, iron };
    this.spin.set(torque, this.view !== 'wire' && this.view !== 'body' && !this.oil);
    // 맞물린 두 기어는 서로 반대로 돈다
    this.gearSpin.forEach((a, k) => a.set(k ? -torque : torque, this.view === 'body'));
    this.drawLeads();
    if (this.oil) this.moveDrops(this.maker === 'tesla' && !turning ? 0 : dt, rotor);
  }

  private drawLeads(): void {
    let n = 0;
    const p = v3(0, 0, 0);
    const up = v3(0, 1, 0);
    const q = new THREE.Quaternion();
    if (this.labelsOn)
      for (const l of this.leads) {
        if (n >= MAX_LEAD || !l.inner(p)) continue;
        const d = l.outer.clone().sub(p);
        const len = d.length();
        q.setFromUnitVectors(up, d.divideScalar(len));
        this.leadLine.setMatrixAt(n, this.m.compose(p, q, v3(1, len, 1)));
        this.leadDot.setMatrixAt(n++, this.m.makeTranslation(p.x, p.y, p.z));
      }
    this.leadLine.count = this.leadDot.count = n;
    this.leadLine.instanceMatrix.needsUpdate = this.leadDot.instanceMatrix.needsUpdate = true;
  }

  /** 지금 보이는 N·S 글자(검사용) */
  letters(): THREE.Sprite[] {
    if (!this.motor.visible || this.view === 'body') return [];
    return [...(this.fieldG.visible ? this.statorLetters : []), ...this.rotorLetters];
  }

  // ───────────────────────── 이름표·검사 ─────────────────────────

  /** small = 좁은 화면(짧은 이름) */
  tags(small = false): TagDef[] {
    const on = (view: (v: EvView) => boolean, x: number, y: number, z: number) => (o: THREE.Vector3): boolean => {
      if (!view(this.view)) return false;
      o.set(x, y, z);
      return true;
    };
    const motor = (v: EvView): boolean => v === 'all';
    const wire = (v: EvView): boolean => v === 'wire';
    const oil = (): boolean => this.oil;
    const pol = (r: number, a: number): [number, number] => [dirOf(a)[0] * r, CY + dirOf(a)[1] * r];
    const im = this.kind === 'im';
    const top = this.maker === 'mobis';
    this.leads = [];
    /** 모형 바깥 각 a 에 놓고 부품까지 지시선으로 잇는 이름표 */
    const lead = (key: string, label: string, a: number, inner: Lead['inner'], tone: TagDef['tone'] = 'accent'): TagDef => {
      const outer = v3(...pol(R_LEAD, a), ZF);
      this.leads.push({ inner, outer });
      const tmp = v3(0, 0, 0);
      return { key: `out-${key}`, label, side: a < 0 ? 'left' : 'right', priority: 1, tone, at: (o) => inner(tmp) && (o.copy(outer), true) };
    };
    const t: TagDef[] = [
      lead('stator', small ? '고정자' : '고정자(가만히 있음)', -46, on(motor, ...pol(1.5, -52), ZF + 0.01)),
      lead('coil', small ? '코일' : '세 갈래 코일', top ? -72 : -126, on(motor, ...pol(1.2, top ? -76 : -124), ZF + 0.08), 'control'),
      lead('rotor', '회전자(돈다)', 82, on(motor, ...pol(im ? 0.7 : 0.5, 86), im ? 0.45 : ZF)),
      lead(
        'mag',
        im ? '구리 막대' : small ? '묻은 자석' : 'V 자로 묻은 자석',
        61,
        (o) => {
          if (this.view !== 'all') return false;
          // 가장 가까운 극의 자석(또는 막대)을 가리킨다
          const step = im ? 360 / EV_BARS : 60;
          const a = this.st.rotor + Math.round((61 - this.st.rotor) / step) * step;
          const p = im ? pol(0.84, a) : pol(0.72, a + 16);
          o.set(p[0], p[1], im ? 0.43 : ZF);
          return true;
        },
        'power'
      ),
      lead('shaft', top ? '축' : '속 빈 축', top ? -98 : 103, on((v) => v === 'all' || v === 'oil', top ? -0.1 : 0.17, CY - 0.05, 0.8), 'shaft'),
      lead('field', '도는 자기장', 40, (o) => !this.oil && on(motor, ...pol(1.0, 40), ZF + 0.14)(o), 'ok'),
      { key: 'inv', label: small ? '인버터' : '인버터(직류 → 세 갈래 교류)', side: top ? 'above' : 'below', priority: 1, tone: 'control', at: top ? on((v) => v !== 'wire', 0.5, CY + RS + 0.6, 0.3) : on((v) => v === 'all', 2.25, BASE + 0.3, 0.1) },
      { key: 'dc', label: '전지에서 온 직류', side: top ? 'left' : 'above', priority: 2, at: top ? on(motor, -1.95, CY - 1.25, -0.2) : on(motor, 2.25, BASE + 0.08, 1.4) },
      { key: 'w1', label: '둥근 선: 빈틈이 많다', side: 'above', priority: 1, tone: 'warn', at: on(wire, SLOT_X[0]!, WIRE_Y + SLOT_H / 2 + 0.06, 0.3) },
      { key: 'w2', label: '머리핀 선: 빈틈이 적다', side: 'above', priority: 1, tone: 'ok', at: on(wire, SLOT_X[1]!, WIRE_Y + SLOT_H / 2 + 0.06, 0.3) },
      { key: 'w3', label: '머리핀 선 하나(U 자 모양)', side: 'above', priority: 1, tone: 'power', at: on(wire, 1.55, WIRE_Y + 0.88, 0.1) },
      { key: 'w4', label: '홈을 채운 정도(개념 그림)', side: 'below', priority: 1, at: on(wire, SLOT_X[0]! + SLOT_W / 2 + 0.37, WIRE_Y - SLOT_H / 2, 0.44) },
      { key: 'pan', label: '모인 기름', side: 'below', priority: 2, at: on(oil, 0.7, BASE + 0.12, 1.1) }
    ];
    if (top)
      t.push(
        { key: 'gear', label: '감속기', side: 'below', priority: 1, tone: 'ok', at: on(motor, GEAR.x + 0.6, CY + GEAR.y - 1.1, -1.1) },
        { key: 'axle', label: '바퀴로 가는 축', side: 'right', priority: 2, tone: 'shaft', at: on(motor, GEAR.x, CY + GEAR.y, 0.76) },
        { key: 'bMotor', label: '모터', side: 'above', priority: 1, at: on((v) => v === 'body', -RS * 0.77, CY + RS * 0.64, -0.2) },
        { key: 'bSmall', label: '작은 기어(모터 축)', side: 'below', priority: 1, tone: 'warn', at: on((v) => v === 'body', -0.12, CY - 0.27, -1.52) },
        { key: 'bBig', label: '큰 기어(느리고 힘세게)', side: 'below', priority: 1, tone: 'ok', at: on((v) => v === 'body', GEAR.x, CY + GEAR.y - 0.9, -1.5) },
        { key: 'bAxle', label: '바퀴로 가는 축', side: 'above', priority: 1, tone: 'shaft', at: on((v) => v === 'body', GEAR.x, CY + GEAR.y + 0.1, -1.98) },
        { key: 'pump', label: '전동 기름 펌프', side: 'left', priority: 1, tone: 'control', at: on(oil, -1.85, BASE + 0.4, 0.97) },
        lead('spray', small ? '바로 뿌린다' : '코일에 바로 뿌린다', 40, on(oil, ...pol(1.3, 44), 0.6), 'warn')
      );
    else
      t.push(
        { ...lead('oilin', small ? '들어가는 기름' : '축 속으로 들어가는 기름', -126, on(oil, -0.07, CY - 0.75, 1.0), 'control'), side: small ? 'below' : 'left' },
        lead('spray', '도는 힘으로 뿌려진다', 61, on(oil, ...pol(0.62, 61), 0.58), 'warn')
      );
    // 좁은 화면에서는 N·S 글자와 부딪히는 덜 중요한 이름표를 뺀다(바퀴 축은 「한 몸 구조」 보기에 있다)
    return small ? t.filter((x) => x.key !== 'dc' && x.key !== 'axle') : t;
  }

  check(): { drops: number; gear: number[] } {
    return { drops: this.oil ? this.drops.count : 0, gear: this.gears.map((g) => g.rotation.z / D2R) };
  }

  dispose(): void {
    disposeTree(this.root);
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
