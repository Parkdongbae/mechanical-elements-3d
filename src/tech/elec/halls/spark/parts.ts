// 전시대 모형에 되풀이해 쓰는 회로 부품: 칼 스위치, 숫자 전류계, 바늘 전류계, 전구. 모두 받침 좌표(Frame)에 짓고 움직이는 것만 돌려준다.

import * as THREE from 'three';
import { type Ctx, type Frame, Readout, boxG, cylG, mergeGeos, rigid, rodG, ease, canvasTex } from './common';

/** 칼 스위치(왼쪽 x−w/2 가 경첩, 오른쪽이 닿는 곳). set(true) = 닫힘 */
export class Knife {
  private g = new THREE.Group();
  private to = 0;
  private k = 0;
  constructor(c: Ctx, f: Frame, x: number, z: number, w = 0.2) {
    f.S(boxG(w + 0.12, 0.025, 0.1, x, 0.0125, z), c.M.woodDark);
    f.S(mergeGeos([boxG(0.02, 0.05, 0.03, x - w / 2, 0.05, z), boxG(0.02, 0.045, 0.03, x + w / 2, 0.047, z)]), c.M.brass);
    this.g.position.set(x - w / 2, 0.065, z);
    this.g.add(rigid([[boxG(w + 0.02, 0.008, 0.016, w / 2, 0, 0), c.M.copper], [cylG(0.012, 0.012, 0.07, w + 0.005, 0, 0, 10), c.M.black]]));
    f.g.add(this.g);
  }
  set(on: boolean): void {
    this.to = on ? 1 : 0;
  }
  update(dt: number): void {
    this.k = ease(this.k, this.to, dt, 12);
    this.g.rotation.z = (1 - this.k) * 0.85;
  }
}

/** 숫자 전류계(앞면 +z). 전선은 상자 양옆 아래 단자(x ± 0.1, y 0.05)로 들어간다 */
export function digitalMeter(c: Ctx, f: Frame, x: number, z: number): Readout {
  f.S(boxG(0.26, 0.2, 0.12, x, 0.1, z), c.M.cream);
  f.S(boxG(0.28, 0.02, 0.14, x, 0.21, z), c.M.woodDark);
  f.S(mergeGeos([cylG(0.016, 0.016, 0.03, x - 0.14, 0.035, z, 10), cylG(0.016, 0.016, 0.03, x + 0.14, 0.035, z, 10)]), c.M.brass);
  const r = new Readout(0.22, 0.11);
  r.mesh.position.set(x, 0.125, z + 0.061);
  f.g.add(r.mesh);
  return r;
}

/** 바늘 전류계(0 이 가운데). value −1 ~ 1 */
export class NeedleMeter {
  private n: THREE.Mesh;
  private v = 0;
  value = 0;
  constructor(c: Ctx, f: Frame, x: number, y: number, z: number) {
    f.S(boxG(0.26, 0.24, 0.09, x, y, z), c.M.woodDark);
    const mat = c.P.get('spark:dial', () => {
      const tex = canvasTex(256, 220, (g) => {
        g.fillStyle = '#f7f0df';
        g.fillRect(0, 0, 256, 220);
        g.strokeStyle = '#2a2112';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(128, 190, 140, -Math.PI * 0.8, -Math.PI * 0.2);
        g.stroke();
        for (let i = -5; i <= 5; i++) {
          const a = -Math.PI / 2 + (i / 5) * 0.85;
          const r0 = i === 0 ? 112 : 124;
          g.lineWidth = i === 0 ? 7 : 4;
          g.beginPath();
          g.moveTo(128 + Math.cos(a) * r0, 190 + Math.sin(a) * r0);
          g.lineTo(128 + Math.cos(a) * 140, 190 + Math.sin(a) * 140);
          g.stroke();
        }
        g.fillStyle = '#2a2112';
        g.font = '900 34px sans-serif';
        g.textAlign = 'center';
        g.fillText('0', 128, 36);
      });
      return new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    });
    f.S(new THREE.PlaneGeometry(0.23, 0.2).translate(x, y, z + 0.046), mat);
    this.n = new THREE.Mesh(mergeGeos([boxG(0.007, 0.125, 0.004, 0, 0.0625, 0), new THREE.CylinderGeometry(0.012, 0.012, 0.008, 14).rotateX(Math.PI / 2)]), c.M.red);
    this.n.position.set(x, y - 0.073, z + 0.054);
    f.g.add(this.n);
  }
  update(dt: number): void {
    this.v = ease(this.v, this.value, dt, 14);
    this.n.rotation.z = -Math.max(-1, Math.min(1, this.v)) * 0.8;
  }
}

/** 전구(받침 위). 두 단자는 x ± 0.05·k, y 0.05. set(밝기 0~1) */
export class Bulb {
  private fm: THREE.MeshStandardMaterial;
  private hm: THREE.MeshBasicMaterial;
  constructor(c: Ctx, f: Frame, readonly x: number, readonly z: number, readonly k = 1, readonly y = 0) {
    f.S(cylG(0.1 * k, 0.11 * k, 0.05, x, y, z), c.M.woodDark);
    f.S(cylG(0.045 * k, 0.045 * k, 0.07 * k, x, y + 0.05, z), c.M.brass);
    const cy = this.cy;
    f.S(new THREE.SphereGeometry(0.1 * k, 24, 18).scale(1, 1.18, 1).translate(x, cy, z), c.M.glass);
    f.S(mergeGeos([rodG([x - 0.022 * k, y + 0.05 + 0.06 * k, z], [x - 0.035 * k, cy - 0.01, z], 0.004, 6), rodG([x + 0.022 * k, y + 0.05 + 0.06 * k, z], [x + 0.035 * k, cy - 0.01, z], 0.004, 6)]), c.M.steel);
    this.fm = new THREE.MeshStandardMaterial({ color: 0x33271a, emissive: 0xffb040, emissiveIntensity: 0, roughness: 0.8 });
    const fil = new THREE.Mesh(new THREE.TorusGeometry(0.035 * k, 0.005 * k, 6, 20, Math.PI).translate(x, cy - 0.01, z), this.fm);
    this.hm = new THREE.MeshBasicMaterial({ color: c.bright ? 0xff9c0a : 0xffc860, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.094 * k, 20, 14).scale(1, 1.16, 1).translate(x, cy, z), this.hm);
    halo.renderOrder = 2; // 유리보다 나중에 그려야 불빛이 유리 빛에 묻히지 않는다
    f.g.add(fil, halo);
  }
  get cy(): number {
    return this.y + 0.05 + 0.17 * this.k;
  }
  set(v: number): void {
    this.fm.emissiveIntensity = v * 9;
    this.hm.opacity = Math.max(0, v - 0.04) * 0.75;
  }
}
