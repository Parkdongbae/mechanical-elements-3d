// ★ 톱니바퀴 작업대의 장면 — 다리 둘에 얹은 구멍 판(구멍 간격 9 cm), 왼쪽 모터, 오른쪽 바퀴 축(바퀴는 판 뒤).
// 기어는 판 앞 두 층(z1 뒤, z2 앞)에 끼운다. 두 겹 기어일 때는 모터 기어와 큰 쪽이 앞층, 작은 쪽과 바퀴 축 기어가 뒤층이라 축이 다른 기어를 지나지 않는다.
// 맞물림 각도는 meshAngle(이가 골에 들어감), 벨트·체인은 mech.ts 의 것을 쓴다. 먼 축(과제 4)의 거리는 체인 마디 수에 맞춘 약 2 m.

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, C_COLOR } from '../common';
import { X_GEAR as X } from '../data';
import { Belt, COL, Chain, box, chainErr, cylZ, gearG, join, meshAngle, meshErr, paint, pulleyG, ringG, sprocketG, sprocketR, TAU, type V2 } from '../mech';
import { FONT, css } from '../../../../../musk/kit/text';
import { COMP, DIAS, MOD, ODD, TEETH, rOf, type Setup } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 축 높이 */
export const AY = 1.0;
/** 모터 축 x */
export const X0 = -1.0;
const Z1 = 0.1;
const Z2 = 0.19;
const GT = 0.06;
const HOLE = 0.09;
const P = 0.05;
const BW = 0.07;
const BTH = 0.008;
/** 벨트 가운데 줄까지의 반지름이 꼭 지름 숫자대로(2·4·6) 되게 풀리 테를 벨트 두께 절반만큼 줄인다 — 그래야 빠르기 비가 화면 숫자(지름의 비)와 같다 */
const pulleyR = (d: number): number => d * 0.05 - BTH / 2 - 0.0012;
const BAR0 = -1.5;
const BAR1 = 1.56;
const WHEEL_R = 0.34;

/** 구멍 판과 다리(작업대 겉모습 — 관 안 진열용으로도 쓴다) */
export function benchGeo(): { wood: THREE.BufferGeometry; metal: THREE.BufferGeometry } {
  const s = new THREE.Shape([new THREE.Vector2(BAR0, -0.06), new THREE.Vector2(BAR1, -0.06), new THREE.Vector2(BAR1, 0.06), new THREE.Vector2(BAR0, 0.06)]);
  for (let x = X0 - HOLE * 4; x < BAR1 - 0.05; x += HOLE) {
    const h = new THREE.Path();
    h.absarc(x, 0, 0.022, 0, TAU, true);
    s.holes.push(h);
  }
  const wood = [paint(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 10 }).translate(0, AY, -0.05), COL.wood)];
  const metal: THREE.BufferGeometry[] = [];
  for (const x of [BAR0 + 0.05, BAR1 - 0.05]) {
    wood.push(paint(box(0.09, AY + 0.02, 0.06, x, (AY + 0.02) / 2, -0.082), 0x8a5a30), paint(box(0.12, 0.06, 0.9, x, 0.03, -0.2), 0x8a5a30));
    metal.push(paint(cylZ(0.016, 0.02, x, AY, 0.008, 14), COL.dark));
  }
  // 뒤쪽 아래 가로대
  wood.push(paint(box(BAR1 - BAR0 - 0.1, 0.07, 0.04, (BAR0 + BAR1) / 2, 0.22, -0.13), 0x8a5a30));
  // 모터: 판 뒤에 붙음
  metal.push(paint(cylZ(0.15, 0.3, X0, AY, -0.24, 32), COL.dark), paint(cylZ(0.11, 0.04, X0, AY, -0.41, 28), COL.steel), paint(box(0.2, 0.1, 0.05, X0, AY, -0.075), COL.steel), paint(box(0.12, 0.07, 0.1, X0, AY + 0.17, -0.24), COL.red));
  for (let i = 0; i < 6; i++) metal.push(paint(ringG(0.15, 0.158, 0.015, 0, 28).translate(X0, AY, -0.34 + i * 0.04), COL.steel));
  return { wood: join(wood), metal: join(metal) };
}

/** 바퀴 축 + 바퀴(판 뒤). 원점 = 축 가운데, 판 앞면이 z=0 */
export function wheelGeo(heavy: boolean): THREE.BufferGeometry {
  const zw = -0.5;
  // 축 앞 끝(z 0.15)은 앞층 기어의 뒷면(z 0.16)보다 뒤에 있어, 두 겹 기어의 큰 쪽이 바퀴 축 앞을 지나도 닿지 않는다
  const g = [paint(cylZ(0.02, 0.74, 0, 0, -0.22, 20), COL.steel), paint(new THREE.TorusGeometry(WHEEL_R - 0.035, 0.035, 12, 48).translate(0, 0, zw), COL.black), paint(ringG(WHEEL_R - 0.09, WHEEL_R - 0.06, 0.05, zw), COL.steel), paint(cylZ(0.05, 0.1, 0, 0, zw, 20), COL.dark), paint(ringG(0.022, 0.05, 0.03, 0.016, 24), COL.dark)];
  for (let i = 0; i < 6; i++) g.push(paint(box(WHEEL_R - 0.1, 0.03, 0.03, (WHEEL_R - 0.05) / 2, 0, zw).rotateZ((i / 6) * TAU), i ? COL.steel : COL.red));
  if (heavy) g.push(paint(cylZ(0.24, 0.12, 0, 0, -0.62, 40), COL.dark), paint(box(0.08, 0.03, 0.004, 0.15, 0, -0.5585), COL.red));
  g.push(paint(box(0.008, 0.026, 0.004, 0, 0.005, 0.151), COL.red));
  return join(g);
}

export class GearScene {
  readonly group = new THREE.Group();
  /** 지금 바퀴 축 x(장면 좌표) */
  xw = 0;
  xm = 0;
  private cache = new Map<string, THREE.BufferGeometry>();
  private gM: THREE.Mesh;
  private gA: THREE.Mesh;
  private gB: THREE.Mesh;
  private gW: THREE.Mesh;
  private midShaft: THREE.Mesh;
  private motorShaft: THREE.Mesh;
  private wheel: THREE.Mesh;
  private heavy: THREE.Mesh;
  private belt: Belt | null = null;
  readonly chain: Chain;
  private tags: Record<string, THREE.Mesh> = {};
  private set: Setup | null = null;
  private th = 0;
  private travel = 0;
  private thw = 0;

  constructor(c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'elem:gearScene';
    const M = c.M;
    // 방: 나무 판 벽과 바닥
    const plank = canvasTex(512, 512, (q) => {
      q.fillStyle = '#8a6a48';
      q.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 4; i++) {
        q.fillStyle = ['#8f6e4b', '#866544', '#92724e', '#836242'][i]!;
        q.fillRect(i * 128 + 2, 0, 124, 512);
        q.strokeStyle = 'rgba(50,30,14,.25)';
        q.lineWidth = 2;
        for (let k = 0; k < 5; k++) {
          q.beginPath();
          q.moveTo(i * 128 + 14 + k * 24, 0);
          q.bezierCurveTo(i * 128 + 24 + k * 22, 170, i * 128 + 6 + k * 25, 340, i * 128 + 16 + k * 23, 512);
          q.stroke();
        }
      }
    });
    plank.wrapS = plank.wrapT = THREE.RepeatWrapping;
    const wm = new THREE.MeshStandardMaterial({ map: plank, color: c.bright ? 0xd8d0c4 : 0x9a948c, roughness: 0.9 });
    const plane = (w: number, h: number, x: number, y: number, z: number, rx: number, ry: number): void => {
      const geo = new THREE.PlaneGeometry(w, h);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * w) / 1.6, (uv.getY(k) * h) / 1.6);
      const m = new THREE.Mesh(geo, wm);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, 0);
      m.receiveShadow = true;
      g.add(m);
    };
    plane(16, 7, 0, 3.5, -2.2, 0, 0);
    plane(16, 14, 0, 0, 4.8, -Math.PI / 2, 0);
    plane(14, 7, -8, 3.5, 4.8, 0, Math.PI / 2);
    plane(14, 7, 8, 3.5, 4.8, 0, -Math.PI / 2);
    const sign = canvasTex(1024, 150, (q) => {
      q.fillStyle = '#2a2116';
      q.fillRect(0, 0, 1024, 150);
      q.fillStyle = css(C_COLOR);
      q.fillRect(0, 0, 14, 150);
      q.fillStyle = '#f6ecd6';
      q.font = `900 66px ${FONT}`;
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.fillText(X.tag, 512, 80);
    });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.35), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false }));
    sm.position.set(0.4, 2.15, -2.18);
    g.add(sm);
    g.add(new THREE.HemisphereLight(0xfff6e8, 0x6a5a48, c.bright ? 2.6 : 1.6));
    const key = new THREE.SpotLight(0xfff2de, c.bright ? 210 : 160, 0, 0.75, 0.6, 2);
    key.position.set(-1.6, 4.6, 4.2);
    key.target.position.set(0, 0.9, 0);
    if (c.kit.quality === 'high') {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
    }
    g.add(key, key.target);
    const b = benchGeo();
    const bench = new THREE.Mesh(join([b.wood, b.metal]), M.vc);
    bench.castShadow = bench.receiveShadow = true;
    g.add(bench);
    this.chain = new Chain(M.vc, [X0, AY], 12, 2.0, 36, P, 0.016, 0);
    this.chain.group.position.z = Z1;
    this.chain.group.visible = false;
    g.add(this.chain.group);
    const mk = (geo: THREE.BufferGeometry): THREE.Mesh => {
      const m = new THREE.Mesh(geo, M.vc);
      m.castShadow = true;
      g.add(m);
      return m;
    };
    this.motorShaft = mk(join([paint(cylZ(0.02, 0.36, 0, 0, 0.1, 20), COL.steel), paint(ringG(0.022, 0.05, 0.03, 0.016, 24), COL.dark), paint(box(0.008, 0.026, 0.004, 0, 0.005, 0.281), COL.red)]));
    this.motorShaft.position.set(X0, AY, 0);
    this.midShaft = mk(join([paint(cylZ(0.02, 0.34, 0, 0, 0.09, 20), COL.steel), paint(ringG(0.022, 0.05, 0.03, 0.016, 24), COL.dark), paint(ringG(0.022, 0.05, 0.02, -0.062, 24), COL.dark)]));
    this.wheel = mk(wheelGeo(false));
    this.heavy = mk(wheelGeo(true));
    this.gM = mk(this.gear(12, 'm'));
    this.gA = mk(this.gear(24, 'i'));
    this.gB = mk(this.gear(12, 'b'));
    this.gW = mk(this.gear(36, 'w'));
    const L = X.labels;
    for (const [k, t] of Object.entries(L)) {
      const m = tagSheet([{ text: t, pos: [0, 0, 0], color: C_COLOR }], 0.062);
      m.visible = false;
      g.add(m);
      this.tags[k] = m;
    }
    // 나머지 모양도 미리 만들어 둔다(고를 때 멈칫하지 않게)
    for (const n of TEETH) {
      this.gear(n, 'm');
      this.gear(n, 'w');
    }
    this.gear(36, 'a');
    this.gear(24, 'a');
    this.gear(0, 'odd');
    for (const d of DIAS) this.pulley(d);
  }
  /** 톱니바퀴 모양(쓰임마다 색이 다름) */
  private gear(n: number, use: 'm' | 'w' | 'i' | 'a' | 'b' | 'odd'): THREE.BufferGeometry {
    const k = `${use}${n}`;
    let g = this.cache.get(k);
    if (!g) {
      const color = { m: COL.steel, w: COL.brass, i: 0x8fae5c, a: COL.bronze, b: COL.bronze, odd: 0xa88ab8 }[use];
      const nn = use === 'odd' ? ODD.n : n;
      const mod = use === 'odd' ? ODD.mod : MOD;
      g = gearG(nn, mod, GT, { color, mark: COL.red, hub: 0.045, hubOut: 0.012 });
      this.cache.set(k, g);
    }
    return g;
  }
  private pulley(d: number): THREE.BufferGeometry {
    const k = `p${d}`;
    let g = this.cache.get(k);
    if (!g) {
      g = pulleyG(pulleyR(d), BW + 0.014, COL.brass, { mark: COL.red, hub: 0.042 });
      this.cache.set(k, g);
    }
    return g;
  }
  private sprocket(n: number): THREE.BufferGeometry {
    const k = `s${n}`;
    let g = this.cache.get(k);
    if (!g) {
      g = sprocketG(n, P, 0.013, COL.brass, { mark: COL.red, hub: 0.042 });
      this.cache.set(k, g);
    }
    return g;
  }

  /** 고른 대로 끼운다 */
  apply(s: Setup): void {
    this.set = { ...s };
    this.th = this.travel = this.thw = 0;
    if (this.belt) {
      this.belt.mesh.removeFromParent();
      this.belt.mesh.geometry.dispose();
      const m = this.belt.mesh.material as THREE.MeshStandardMaterial;
      m.map?.dispose();
      m.dispose();
      this.belt = null;
    }
    const far = s.task === 3;
    const comp = !far && s.mid >= 2;
    this.gA.visible = !far && s.mid > 0;
    this.gB.visible = comp;
    this.midShaft.visible = !far && s.mid > 0;
    this.chain.group.visible = far && s.link === 2;
    this.wheel.visible = !(far && s.heavy);
    this.heavy.visible = far && s.heavy;
    let zM = Z1;
    if (far) {
      this.xw = X0 + this.chain.dist;
      this.xm = 0;
      if (s.link === 1) {
        const [a, b] = [DIAS[s.dm]!, DIAS[s.dw]!];
        this.gM.geometry = this.pulley(a);
        this.gW.geometry = this.pulley(b);
        this.belt = new Belt([X0, AY], pulleyR(a), [this.xw, AY], pulleyR(b), BW, BTH, s.crossed, Z1);
        this.belt.mesh.castShadow = true;
        this.group.add(this.belt.mesh);
      } else if (s.link === 2) {
        this.gM.geometry = this.sprocket(12);
        this.gW.geometry = this.sprocket(36);
      } else {
        this.gM.geometry = this.gear(12, 'm');
        this.gW.geometry = this.gear(36, 'w');
      }
    } else {
      const n1 = TEETH[s.m]!;
      const odd = s.w === 4;
      const rw = odd ? rOf(ODD.n, ODD.mod) + HOLE : rOf(TEETH[s.w]!);
      this.gM.geometry = this.gear(n1, 'm');
      this.gW.geometry = odd ? this.gear(0, 'odd') : this.gear(TEETH[s.w]!, 'w');
      if (comp) {
        const A = COMP[s.mid]!;
        this.xm = X0 + rOf(n1) + rOf(A);
        this.xw = this.xm + rOf(12) + rw;
        this.gA.geometry = this.gear(A, 'a');
        zM = Z2;
      } else if (s.mid === 1) {
        this.xm = X0 + rOf(n1) + rOf(24);
        this.xw = this.xm + rOf(24) + rw;
        this.gA.geometry = this.gear(24, 'i');
      } else {
        this.xm = 0;
        this.xw = X0 + rOf(n1) + rw;
      }
    }
    this.gM.position.set(X0, AY, zM);
    this.gA.position.set(this.xm, AY, comp ? Z2 : Z1);
    this.gB.position.set(this.xm, AY, Z1);
    this.gW.position.set(this.xw, AY, Z1);
    this.midShaft.position.set(this.xm, AY, 0);
    this.wheel.position.set(this.xw, AY, 0);
    this.heavy.position.set(this.xw, AY, 0);
    this.label(s, far, comp);
    this.pose();
  }
  private radius(m: THREE.Mesh): number {
    m.geometry.computeBoundingBox();
    return m.geometry.boundingBox!.max.y;
  }
  private label(s: Setup, far: boolean, comp: boolean): void {
    for (const t of Object.values(this.tags)) t.visible = false;
    const put = (k: string, x: number, y: number, z = 0.3): void => {
      const t = this.tags[k]!;
      t.visible = true;
      t.position.set(x, y, z);
    };
    const rm = this.radius(this.gM);
    const rw = this.radius(this.gW);
    put('motor', X0, AY - rm - 0.09);
    put('wheel', this.xw, AY - Math.max(rw, WHEEL_R) - 0.09);
    if (this.xw + rw < BAR1 - 0.3) put('bar', BAR1 - 0.16, AY + 0.13, 0.03);
    if (!far && s.mid > 0) put(comp ? 'compound' : 'idler', this.xm, AY + this.radius(this.gA) + 0.09);
    if (far && s.link === 1) {
      put('pulley', X0, AY + rm + 0.1);
      put('belt', 0, AY + (s.crossed ? 0.2 : (rm + rw) / 2 + 0.1));
    }
    if (far && s.link === 2) {
      put('sprocket', X0, AY + rm + 0.1);
      put('chain', 0, AY + (rm + rw) / 2 + 0.1);
    }
  }
  /** 모터를 dth 만큼 돌린다(시계 방향이 −). slip 이면 벨트가 미끄러진다 */
  turn(dth: number): void {
    const s = this.set;
    if (!s) return;
    this.th += dth;
    if (this.belt) {
      const ra = DIAS[s.dm]! * 0.05;
      const rb = DIAS[s.dw]! * 0.05;
      const ds = dth * ra * (s.heavy ? 0.12 : 1);
      this.travel += ds;
      this.thw += ((s.crossed ? -1 : 1) * ds) / rb;
    }
    this.pose();
  }
  private pose(): void {
    const s = this.set;
    if (!s) return;
    const th = this.th;
    this.gM.rotation.z = this.motorShaft.rotation.z = th;
    let w = 0;
    if (s.task === 3) {
      if (s.link === 1) {
        this.belt!.setTravel(this.travel);
        w = this.thw;
      } else if (s.link === 2) w = this.chain.set(th);
    } else {
      const c0: V2 = [X0, AY];
      const cm: V2 = [this.xm, AY];
      const cw: V2 = [this.xw, AY];
      const n1 = TEETH[s.m]!;
      const odd = s.w === 4;
      const nw = odd ? 0 : TEETH[s.w]!;
      if (s.mid) {
        const nA = s.mid === 1 ? 24 : COMP[s.mid]!;
        const a = meshAngle(c0, n1, th, cm, nA);
        this.gA.rotation.z = this.gB.rotation.z = this.midShaft.rotation.z = a;
        if (!odd) w = meshAngle(cm, s.mid === 1 ? 24 : 12, a, cw, nw);
      } else if (!odd) w = meshAngle(c0, n1, th, cw, nw);
    }
    this.gW.rotation.z = this.wheel.rotation.z = this.heavy.rotation.z = w;
  }
  /** 검사: 화면 속 물체 각도에서 맞물림 어긋남과 각도를 읽는다 */
  report(): Record<string, unknown> {
    const s = this.set;
    if (!s) return {};
    const c0: V2 = [this.gM.position.x, AY];
    const cm: V2 = [this.gA.position.x, AY];
    const cw: V2 = [this.gW.position.x, AY];
    const err: number[] = [];
    const n1 = TEETH[s.m]!;
    if (s.task === 3) {
      if (s.link === 2) err.push(chainErr(this.chain, c0, 12, sprocketR(12, P), this.gM.rotation.z), chainErr(this.chain, cw, 36, sprocketR(36, P), this.gW.rotation.z));
    } else if (s.mid) {
      const nA = s.mid === 1 ? 24 : COMP[s.mid]!;
      err.push(meshErr(c0, n1, this.gM.rotation.z, cm, nA, this.gA.rotation.z));
      if (s.w < 4) err.push(meshErr(cm, s.mid === 1 ? 24 : 12, (s.mid === 1 ? this.gA : this.gB).rotation.z, cw, TEETH[s.w]!, this.gW.rotation.z));
    } else if (s.w < 4) err.push(meshErr(c0, n1, this.gM.rotation.z, cw, TEETH[s.w]!, this.gW.rotation.z));
    return { motor: this.gM.rotation.z, wheel: (this.heavy.visible ? this.heavy : this.wheel).rotation.z, gearW: this.gW.rotation.z, xw: this.xw, xm: this.xm, dist: this.xw - X0, err, belt: this.belt?.shown() ?? null, lowest: AY - Math.max(this.radius(this.gM), this.radius(this.gW), WHEEL_R) };
  }
  dispose(): void {
    for (const g of this.cache.values()) g.dispose();
    this.cache.clear();
  }
}
