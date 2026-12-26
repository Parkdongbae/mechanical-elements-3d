// 로봇 팔 모형 — 허리(y 축) → 어깨(z 축) → 팔꿈치(z 축) → [손목] → 손끝 도구. 묶음을 차례로 안에 넣어 관절이 떨어질 수 없다(각도만 정하면 끝이 따라온다).
// 좌표: 허리 0 이면 팔은 로컬 x–y 평면에 있고 앞 = +x. 허리 각도는 오른쪽이 +(로컬 +z 쪽)라 rotation.y = −허리. 어깨 0 = 앞으로 수평, + = 위로. 팔꿈치는 위팔에 대한 각도, + = 위로.
// 톱니: 관절마다 모터의 작은 톱니(12)가 관절의 큰 톱니(36)를 돌린다 — 작은 톱니의 각도는 meshAngle 로 맞물려 정한다(반대로, 세 배 빠르게).
// 위팔은 기둥 옆(+z)으로 비켜 있어 아래로 내려도 기둥에 박히지 않고, 아래팔은 다시 가운데 면(z = 0)에서 움직인다.

import * as THREE from 'three';
import type { Ctx } from './common';
import { COL, box, cylX, cylY, cylZ, gearG, join, linkG, meshAngle, meshErr, paint } from './mech';

export type Tool = 'grip' | 'rod' | 'none';

export interface ArmSpec {
  /** 어깨 축 높이 */
  H: number;
  L1: number;
  L2: number;
  /** 굵기 배수(1 = 관절 지름 약 9 cm) */
  u?: number;
  tool?: Tool;
  /** 손목이 있으면 아래팔 끝에서 도구가 따로 돈다. 도구 길이(손목 → 손끝) */
  LT?: number;
  gears?: boolean;
  color?: number;
  color2?: number;
  shadow?: boolean;
  /** 받침 원판 반지름 */
  base?: number;
}

/** 손끝 [x, y](어깨가 원점)에 닿는 [어깨, 팔꿈치] 각도. up = 팔꿈치를 위로. 닿지 않으면 다 편 채 그쪽을 가리킨다 */
export function ik(x: number, y: number, L1: number, L2: number, up = true): [number, number] {
  const d = Math.min(L1 + L2, Math.max(Math.abs(L1 - L2), Math.hypot(x, y)));
  const c = Math.min(1, Math.max(-1, (d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2)));
  const e = Math.acos(c) * (up ? -1 : 1);
  return [Math.atan2(y, x) - Math.atan2(L2 * Math.sin(e), L1 + L2 * Math.cos(e)), e];
}
/** 두 각도의 손끝 자리(어깨가 원점) */
export function fk(a: number, e: number, L1: number, L2: number): [number, number] {
  return [L1 * Math.cos(a) + L2 * Math.cos(a + e), L1 * Math.sin(a) + L2 * Math.sin(a + e)];
}

const N1 = 12;
const N2 = 36;

export class Arm3D {
  readonly group = new THREE.Group();
  readonly turret = new THREE.Group();
  readonly upper = new THREE.Group();
  readonly fore = new THREE.Group();
  /** 도구가 달린 묶음(손목이 없으면 아래팔). 손끝은 tip */
  readonly hand: THREE.Group;
  /** 손끝(잡는 점) */
  readonly tip = new THREE.Object3D();
  readonly u: number;
  readonly LT: number;
  private fingers: THREE.Mesh[] = [];
  private pins: { m: THREE.Mesh; c2: [number, number] }[] = [];
  private err = 0;
  w = 0;
  a = 0;
  e = 0;

  constructor(c: Ctx, readonly s: ArmSpec) {
    const u = (this.u = s.u ?? 1);
    const LT = (this.LT = s.LT ?? 0);
    const main = s.color ?? COL.orange;
    const sub = s.color2 ?? 0x59626d;
    const add = (p: THREE.Object3D, geo: THREE.BufferGeometry): THREE.Mesh => {
      const m = new THREE.Mesh(geo, c.M.vc);
      m.castShadow = !!s.shadow;
      p.add(m);
      return m;
    };
    const gears = s.gears !== false;
    // ★ 에서 팔꿈치가 작업대에 가장 가까울 때(4.8 cm)도 큰 톱니(바깥 반지름 4.55 cm)가 상판을 뚫지 않는 크기
    const m = 0.003 * u;
    const D = (m * (N1 + N2)) / 2;
    const zo = 0.075 * u;
    const zg = 0.112 * u;
    const rb = s.base ?? 0.12 * u;
    const wm = 0.0042 * u;
    const wd = (wm * (N1 + N2)) / 2;

    // ── 받침(돌지 않음) ──
    const base = [paint(cylY(rb, 0.022 * u, 0, 0.011 * u, 0, 40), sub), paint(cylY(rb * 0.86, 0.008 * u, 0, 0.026 * u, 0, 40), COL.dark)];
    for (let i = 0; i < 6; i++) base.push(paint(cylY(0.008 * u, 0.012 * u, rb * 0.92 * Math.cos(i * 1.047 + 0.5), 0.026 * u, rb * 0.92 * Math.sin(i * 1.047 + 0.5), 10), COL.steel));
    if (gears) base.push(paint(cylY(0.026 * u, 0.075 * u, -wd, 0.1 * u, 0, 22), COL.navy), paint(box(0.014 * u, 0.12 * u, 0.05 * u, -wd - 0.03 * u, 0.076 * u, 0), sub));
    add(this.group, join(base));

    // ── 허리와 함께 도는 기둥·어깨 통 ──
    this.group.add(this.turret);
    const H = s.H;
    const tur = [
      paint(cylY(0.045 * u, H - 0.075 * u, 0, (H + 0.055 * u) / 2, 0, 32), main),
      paint(cylY(0.053 * u, 0.02 * u, 0, H * 0.62, 0, 32), COL.dark),
      paint(cylZ(0.05 * u, 0.1 * u, 0, H, 0, 32), main),
      paint(cylZ(0.036 * u, 0.012 * u, 0, H, -0.055 * u, 28), COL.dark),
      paint(cylZ(0.016 * u, 0.13 * u, 0, H, 0.06 * u, 18), COL.steel)
    ];
    if (gears) {
      tur.push(gearG(N2, wm, 0.016 * u, { color: COL.steel, hub: 0.04 * u, windows: 0, mark: COL.red }).rotateX(-Math.PI / 2).translate(0, 0.045 * u, 0));
      // 어깨 모터(기둥에 달려 있다)
      const [mx, my] = [D * Math.cos(3.5), D * Math.sin(3.5)];
      tur.push(paint(cylZ(0.025 * u, 0.13 * u, mx, H + my, 0.022 * u, 24), COL.navy), paint(box(0.05 * u, 0.05 * u, 0.03 * u, mx * 0.6, H + my * 0.6, -0.02 * u), sub));
      const pin = add(this.turret, join([gearG(N1, m, 0.016 * u, { color: COL.gold, hub: 0.006 * u, windows: 0, mark: COL.red }), paint(cylZ(0.006 * u, 0.03 * u, 0, 0, -0.01 * u, 12), COL.steel)]));
      pin.position.set(mx, H + my, zg);
      this.pins.push({ m: pin, c2: [mx, my] });
      const wp = add(this.group, gearG(N1, wm, 0.018 * u, { color: COL.gold, hub: 0.007 * u, windows: 0, mark: COL.red }));
      wp.rotation.order = 'XYZ';
      const holder = new THREE.Group();
      holder.rotation.x = -Math.PI / 2;
      holder.position.set(0, 0.045 * u, 0);
      this.group.add(holder);
      holder.add(wp);
      wp.position.set(-wd, 0, 0);
      this.pins.push({ m: wp, c2: [-wd, 0] });
    }
    add(this.turret, join(tur));

    // ── 위팔 ──
    this.upper.position.set(0, H, 0);
    this.turret.add(this.upper);
    const up = [
      paint(linkG(s.L1, 0.062 * u, 0.036 * u, 0.012 * u).translate(0, 0, zo), main),
      paint(box(s.L1 * 0.55, 0.018 * u, 0.004 * u, s.L1 * 0.5, 0, zo + 0.02 * u), COL.cream),
      // 팔꿈치 축(위팔에서 아래팔 쪽으로 건너간다)
      paint(cylZ(0.03 * u, 0.036 * u, s.L1, 0, 0.038 * u, 26), sub),
      paint(cylZ(0.012 * u, 0.15 * u, s.L1, 0, 0.045 * u, 16), COL.steel)
    ];
    if (gears) {
      up.push(gearG(N2, m, 0.014 * u, { color: COL.steel, hub: 0.018 * u, mark: COL.red }).translate(0, 0, zg));
      up.push(paint(cylZ(0.023 * u, 0.06 * u, s.L1 - D, 0, zg + 0.042 * u, 24), COL.navy), paint(box(0.018 * u, 0.012 * u, 0.09 * u, s.L1 - D - 0.028 * u, 0, zo + 0.045 * u), sub));
      const pin = add(this.upper, gearG(N1, m, 0.016 * u, { color: COL.gold, hub: 0.006 * u, windows: 0, mark: COL.red }));
      pin.position.set(s.L1 - D, 0, zg);
      this.pins.push({ m: pin, c2: [-D, 0] });
    }
    add(this.upper, join(up));

    // ── 아래팔 ──
    this.fore.position.set(s.L1, 0, 0);
    this.upper.add(this.fore);
    const wristed = LT > 0;
    const palm = 0.1 * u;
    const reach = wristed ? s.L2 : s.L2 - palm;
    const fo = [paint(linkG(reach, 0.05 * u, 0.034 * u, 0.008 * u), main), paint(cylZ(0.032 * u, 0.04 * u, 0, 0, 0, 26), COL.dark), paint(box(reach * 0.5, 0.014 * u, 0.004 * u, reach * 0.52, 0, 0.0185 * u), COL.cream)];
    if (gears) fo.push(gearG(N2, m, 0.014 * u, { color: COL.steel, hub: 0.018 * u, mark: COL.red }).translate(0, 0, zg));
    if (wristed) fo.push(paint(cylZ(0.026 * u, 0.056 * u, s.L2, 0, 0, 24), COL.dark));
    add(this.fore, join(fo));

    // ── 손끝 도구: 도구의 앞은 로컬 +x ──
    if (wristed) {
      this.hand = new THREE.Group();
      this.hand.position.set(s.L2, 0, 0);
      this.fore.add(this.hand);
    } else this.hand = this.fore;
    const end = wristed ? LT : s.L2;
    this.tip.position.set(end, 0, 0);
    this.hand.add(this.tip);
    if (s.tool !== 'rod' && s.tool !== 'none') {
      const x0 = end - palm;
      const tl = [paint(box(0.026 * u, 0.034 * u, 0.1 * u, x0 + 0.004 * u, 0, 0), COL.navy)];
      if (wristed) tl.push(paint(cylX(0.016 * u, Math.max(0.01, x0), x0 / 2, 0, 0, 20), COL.steel));
      add(this.hand, join(tl));
      for (const k of [-1, 1]) {
        const f = add(this.hand, join([paint(box(0.094 * u, 0.024 * u, 0.012 * u, x0 + 0.062 * u, 0, 0), COL.dark), paint(box(0.03 * u, 0.026 * u, 0.004 * u, x0 + 0.1 * u, 0, -k * 0.007 * u), 0x9aa4ae)]));
        f.userData.k = k;
        this.fingers.push(f);
      }
      this.grip(1);
    } else if (s.tool === 'rod') {
      add(this.hand, join([paint(cylX(0.02 * u, 0.05 * u, 0.03 * u, 0, 0, 22), COL.navy), paint(cylX(0.0085 * u, LT - 0.05 * u, (LT + 0.05 * u) / 2 - 0.012 * u, 0, 0, 18), COL.steel), paint(new THREE.ConeGeometry(0.0085 * u, 0.024 * u, 18).rotateZ(-Math.PI / 2).translate(LT - 0.012 * u, 0, 0), COL.red)]));
    }
    this.pose(0, 0.9, -1.4);
  }

  /** 집게 벌림 0(다 닫힘) ~ 1(다 벌어짐) */
  grip(k: number, held = 0.016): void {
    const u = this.u;
    for (const f of this.fingers) f.position.z = (f.userData.k as number) * (held * u + 0.009 * u + k * 0.022 * u);
  }

  /** 관절 각도(rad). tilt = 도구가 향하는 각도(로컬 x–y 평면, 손목이 있을 때만. 기본 = 곧게 아래) */
  pose(w: number, a: number, e: number, tilt = -Math.PI / 2): void {
    this.w = w;
    this.a = a;
    this.e = e;
    this.turret.rotation.y = -w;
    this.upper.rotation.z = a;
    this.fore.rotation.z = e;
    if (this.LT > 0) this.hand.rotation.set(0, 0, tilt - a - e);
    if (this.pins.length) {
      const [ps, pw, pe] = this.pins as [{ m: THREE.Mesh; c2: [number, number] }, { m: THREE.Mesh; c2: [number, number] }, { m: THREE.Mesh; c2: [number, number] }];
      const O: [number, number] = [0, 0];
      ps.m.rotation.z = meshAngle(O, N2, a, ps.c2, N1);
      pw.m.rotation.z = meshAngle(O, N2, -w, pw.c2, N1);
      pe.m.rotation.z = meshAngle(O, N2, e, pe.c2, N1);
      this.err = Math.max(meshErr(O, N2, a, ps.c2, N1, ps.m.rotation.z), meshErr(O, N2, -w, pw.c2, N1, pw.m.rotation.z), meshErr(O, N2, e, pe.c2, N1, pe.m.rotation.z));
    }
  }

  /** 손끝을 묶음 좌표 [x, y, z] 로(허리는 저절로). 손목이 있으면 도구는 tilt 쪽을 향한다 */
  reach(x: number, y: number, z: number, up = true, tilt = -Math.PI / 2): [number, number, number] {
    const w = Math.atan2(z, x);
    const r = Math.hypot(x, z) - this.LT * Math.cos(tilt);
    const [a, e] = ik(r, y - this.LT * Math.sin(tilt) - this.s.H, this.s.L1, this.s.L2, up);
    return [w, a, e];
  }

  report(): Record<string, unknown> {
    this.group.updateWorldMatrix(true, true);
    const v = this.tip.getWorldPosition(new THREE.Vector3());
    this.group.worldToLocal(v);
    const deg = (x: number): number => (x * 180) / Math.PI;
    return { 허리: deg(this.w), 어깨: deg(this.a), 팔꿈치: deg(this.e), 손끝: v.toArray(), 톱니어긋남: this.err, 작은톱니: this.pins.map((p) => deg(p.m.rotation.z)) };
  }
}