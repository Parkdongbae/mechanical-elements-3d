// 칩 한 층 만들기 — 웨이퍼 단면 그림(아주 크게 키운 모형). 칸마다 층을 상자 하나씩, 층 종류마다 InstancedMesh 하나(그리기 호출 6 + 점 1).
// 같은 평면에 면을 포개지 않게: 한 칸 안의 층은 위아래로 이어 쌓고(겹치지 않음), 두께 0 인 층은 크기 0 으로 숨긴다.

import * as THREE from 'three';
import { N, CW, colX, SUB_H, FILM_H, RESIST_H, FILM2_H, DOPE_H, WELL_H, type SecState } from './sim';

/** 단면 앞뒤 깊이(m, 모형) */
export const DZ = 3.2;

export const SEC_COL = {
  base: 0x6f7888,
  well: 0x2e9c84,
  dope: 0xd2509c,
  bad: 0xff3a2a,
  film: 0x8fd0ee,
  resist: 0xe0922a,
  exposed: 0xfff2a8,
  film2: 0xb2a4ff,
  ion: 0xff7ad0
};

/** 화면에 그릴 값(애니메이션 중간값 포함) */
export interface SecDisp {
  film: Float32Array;
  resist: Float32Array;
  exposed: Float32Array;
  doped: Float32Array;
  film2: Float32Array;
  lift: Float32Array;
  ion: Float32Array;
  well: Uint8Array;
  bad: Uint8Array;
}

export function dispFrom(s: SecState): SecDisp {
  return {
    film: s.film.slice(),
    resist: s.resist.slice(),
    exposed: s.exposed.slice(),
    doped: s.doped.slice(),
    film2: s.film2.slice(),
    lift: s.lift.slice(),
    ion: s.ion.slice(),
    well: s.well.slice(),
    bad: new Uint8Array(N)
  };
}

const DOTS_PER = 3;

export class SectionView {
  readonly group = new THREE.Group();
  private base: THREE.InstancedMesh;
  private well: THREE.InstancedMesh;
  private dope: THREE.InstancedMesh;
  private film: THREE.InstancedMesh;
  private resist: THREE.InstancedMesh;
  private film2: THREE.InstancedMesh;
  private dots: THREE.Points;
  private dotOff: Float32Array;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();
  private cA = new THREE.Color(SEC_COL.resist);
  private cB = new THREE.Color(SEC_COL.exposed);
  private cDope = new THREE.Color(SEC_COL.dope);
  private cBad = new THREE.Color(SEC_COL.bad);
  /** 칸마다 맨 윗면 높이(효과가 내려앉을 자리) */
  readonly tops = new Float32Array(N);
  /** 나쁜 칸 깜박임 */
  blink = 0;

  constructor() {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const mk = (color: number, o: { rough?: number; metal?: number; inst?: boolean } = {}): THREE.InstancedMesh => {
      const mat = new THREE.MeshStandardMaterial({ color: o.inst ? 0xffffff : color, roughness: o.rough ?? 0.5, metalness: o.metal ?? 0.05 });
      const im = new THREE.InstancedMesh(box, mat, N);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (o.inst) {
        im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
        for (let i = 0; i < N; i++) im.setColorAt(i, new THREE.Color(color));
      }
      im.frustumCulled = false;
      this.group.add(im);
      return im;
    };
    this.base = mk(SEC_COL.base, { rough: 0.42, metal: 0.35 });
    this.well = mk(SEC_COL.well, { rough: 0.55 });
    this.dope = mk(SEC_COL.dope, { rough: 0.5, inst: true });
    this.film = mk(SEC_COL.film, { rough: 0.25, metal: 0.05 });
    this.resist = mk(SEC_COL.resist, { rough: 0.45, inst: true });
    this.film2 = mk(SEC_COL.film2, { rough: 0.32 });
    // 불순물 원자 점(막에 막힌 것 + 웨이퍼에 들어간 것)
    const n = N * DOTS_PER;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.dots = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: SEC_COL.ion, size: 0.11, sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false })
    );
    this.dots.frustumCulled = false;
    this.dots.renderOrder = 3;
    this.group.add(this.dots);
    this.dotOff = new Float32Array(n * 3);
    let r = 12345;
    const rnd = (): number => {
      r = (r * 1664525 + 1013904223) >>> 0;
      return r / 4294967296;
    };
    for (let i = 0; i < n; i++) {
      this.dotOff[i * 3] = (rnd() - 0.5) * CW * 0.9;
      this.dotOff[i * 3 + 1] = rnd();
      this.dotOff[i * 3 + 2] = (rnd() - 0.5) * (DZ - 0.2);
    }
  }

  private put(im: THREE.InstancedMesh, i: number, x: number, y0: number, y1: number, lift = 0, tilt = 0): void {
    const h = y1 - y0;
    if (h < 0.004) {
      this.m.makeScale(0, 0, 0);
    } else {
      this.p.set(x, (y0 + y1) / 2 + lift, 0);
      this.q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt);
      this.s.set(CW * (tilt ? 0.92 : 1), h, DZ);
      this.m.compose(this.p, this.q, this.s);
    }
    im.setMatrixAt(i, this.m);
  }

  draw(d: SecDisp): void {
    const pos = this.dots.geometry.attributes.position as THREE.BufferAttribute;
    const blinkOn = Math.sin(this.blink * 9) > -0.2;
    for (let i = 0; i < N; i++) {
      const x = colX(i);
      const dd = d.doped[i]! * DOPE_H;
      const w = d.well[i] ? WELL_H : 0;
      // 웨이퍼: 바탕 → 아래층 무늬 → 불순물 자리(위에서 아래로 겹치지 않게)
      this.put(this.base, i, x, -SUB_H, -Math.max(w, dd));
      this.put(this.well, i, x, -w, -Math.min(w, dd));
      this.put(this.dope, i, x, -dd, 0);
      this.dope.setColorAt(i, d.bad[i] && blinkOn ? this.cBad : this.cDope);
      // 막 → 감광액 → 새 막
      const f1 = d.film[i]! * FILM_H;
      this.put(this.film, i, x, 0, f1);
      const r1 = f1 + d.resist[i]! * RESIST_H;
      this.put(this.resist, i, x, f1, r1);
      this.c.copy(this.cA).lerp(this.cB, d.exposed[i]!);
      this.resist.setColorAt(i, this.c);
      const lift = d.lift[i]! * (0.1 + 0.08 * Math.sin(i * 1.7));
      const tilt = d.lift[i]! * 0.12 * Math.sin(i * 2.3);
      const b2 = r1;
      const t2 = b2 + d.film2[i]! * FILM2_H;
      this.put(this.film2, i, x, b2, t2, d.film2[i]! > 0.01 ? lift : 0, d.film2[i]! > 0.01 ? tilt : 0);
      this.tops[i] = d.film2[i]! > 0.01 ? t2 + lift : r1;
      // 점: 막에 막힌 불순물(윗층 윗부분) / 웨이퍼에 들어간 불순물(불순물 자리 속)
      for (let k = 0; k < DOTS_PER; k++) {
        const j = i * DOTS_PER + k;
        const ox = this.dotOff[j * 3]!;
        const oy = this.dotOff[j * 3 + 1]!;
        const oz = this.dotOff[j * 3 + 2]!;
        if (d.ion[i]! > 0.02 && k < Math.ceil(d.ion[i]! * DOTS_PER)) {
          pos.setXYZ(j, x + ox, r1 - 0.04 - oy * 0.14, oz);
        } else if (dd > 0.02) {
          pos.setXYZ(j, x + ox, -dd * (0.1 + 0.8 * oy), oz);
        } else pos.setXYZ(j, 0, -999, 0);
      }
    }
    for (const im of [this.base, this.well, this.dope, this.film, this.resist, this.film2]) im.instanceMatrix.needsUpdate = true;
    if (this.dope.instanceColor) this.dope.instanceColor.needsUpdate = true;
    if (this.resist.instanceColor) this.resist.instanceColor.needsUpdate = true;
    pos.needsUpdate = true;
  }

  /** x 자리의 맨 윗면 높이 */
  topAt(x: number): number {
    const i = Math.max(0, Math.min(N - 1, Math.floor((x + (N * CW) / 2) / CW)));
    return this.tops[i]!;
  }
}
