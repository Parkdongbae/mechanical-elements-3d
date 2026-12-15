// 받침 다각형과 무게중심을 바닥에 그리는 표시(방 안 네 발 로봇·걷기 가르치기 장면이 함께 쓴다).
// 디딘 발들의 볼록 껍질을 반투명 판 + 테두리 띠로, 무게중심은 몸에서 바닥까지 내린 선 + 바닥 점으로.
// 무게중심이 받침 안이면 초록, 밖이면 빨강.

import * as THREE from 'three';
import { hull, supportQuery, type P2 } from './poly';

const MAXP = 8;

export class SupportViz {
  readonly group = new THREE.Group();
  private fill: THREE.Mesh;
  private edge: THREE.Mesh;
  private dot: THREE.Mesh;
  private drop: THREE.Mesh;
  private fillMat: THREE.MeshBasicMaterial;
  private edgeMat: THREE.MeshBasicMaterial;
  private dotMat: THREE.MeshBasicMaterial;
  private footRings: THREE.Mesh[] = [];
  private footMat: THREE.MeshBasicMaterial;
  /** 마지막 계산: 받침 밖으로 나간 거리(안이면 음수) */
  out = -1;
  lastHull: P2[] = [];

  constructor(o: { width?: number; dot?: number; feet?: boolean } = {}) {
    this.group.name = 'support-viz';
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXP * 3 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.fillMat = new THREE.MeshBasicMaterial({ color: 0x3cdc8a, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
    this.fill = new THREE.Mesh(fg, this.fillMat);
    this.fill.frustumCulled = false;
    this.fill.renderOrder = 6;
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXP * 6 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.edgeMat = new THREE.MeshBasicMaterial({ color: 0x3cdc8a, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
    this.edge = new THREE.Mesh(eg, this.edgeMat);
    this.edge.frustumCulled = false;
    this.edge.renderOrder = 7;
    (this.edge.userData as Record<string, number>).w = o.width ?? 0.025;
    this.dotMat = new THREE.MeshBasicMaterial({ color: 0xff4040, transparent: true, depthWrite: false, depthTest: false });
    const dg = new THREE.CircleGeometry(o.dot ?? 0.045, 24);
    dg.rotateX(-Math.PI / 2);
    this.dot = new THREE.Mesh(dg, this.dotMat);
    this.dot.renderOrder = 9;
    const lg = new THREE.CylinderGeometry(0.006, 0.006, 1, 6);
    lg.translate(0, 0.5, 0);
    this.drop = new THREE.Mesh(lg, this.dotMat);
    this.drop.renderOrder = 9;
    this.footMat = new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.9, depthWrite: false });
    if (o.feet)
      for (let i = 0; i < 4; i++) {
        const rg = new THREE.RingGeometry(0.05, 0.075, 24);
        rg.rotateX(-Math.PI / 2);
        const r = new THREE.Mesh(rg, this.footMat);
        r.renderOrder = 8;
        this.footRings.push(r);
        this.group.add(r);
      }
    this.group.add(this.fill, this.edge, this.dot, this.drop);
  }

  /**
   * feet: 발 자리(월드), on: 디딤 여부, com: 몸의 무게중심(월드), y: 바닥 높이, pad: 발바닥 크기
   * comGround: 무게중심 바로 아래 바닥 점(경사면이면 따로 줌)
   */
  update(feet: THREE.Vector3[], on: boolean[], com: THREE.Vector3, y: number, pad = 0.03, comGround?: { x: number; z: number }): void {
    const st: P2[] = [];
    feet.forEach((f, i) => {
      if (on[i]) st.push({ x: f.x, y: f.z });
    });
    const h = hull(st);
    this.lastHull = h;
    const cg = comGround ?? { x: com.x, z: com.z };
    const q = supportQuery(h, { x: cg.x, y: cg.z }, pad);
    this.out = q.out;
    const inside = q.out <= 0;
    const col = inside ? 0x3cdc8a : 0xff5040;
    this.fillMat.color.setHex(col);
    this.edgeMat.color.setHex(col);
    const yy = y + 0.012;
    // 채움(부채꼴 삼각형)
    const fp = this.fill.geometry.attributes.position as THREE.BufferAttribute;
    let n = 0;
    if (h.length >= 3) {
      for (let i = 1; i < h.length - 1 && n < MAXP; i++, n++) {
        fp.setXYZ(n * 3, h[0]!.x, yy, h[0]!.y);
        fp.setXYZ(n * 3 + 1, h[i]!.x, yy, h[i]!.y);
        fp.setXYZ(n * 3 + 2, h[i + 1]!.x, yy, h[i + 1]!.y);
      }
    }
    for (let k = n * 3; k < MAXP * 3; k++) fp.setXYZ(k, 0, -100, 0);
    fp.needsUpdate = true;
    this.fill.geometry.setDrawRange(0, n * 3);
    // 테두리 띠(변마다 사각형 = 삼각형 둘). 두 발이면 선분 하나, 한 발이면 없음
    const ep = this.edge.geometry.attributes.position as THREE.BufferAttribute;
    const w = (this.edge.userData as Record<string, number>).w!;
    let m = 0;
    const segs = h.length >= 3 ? h.length : h.length === 2 ? 1 : 0;
    for (let i = 0; i < segs && m < MAXP; i++, m++) {
      const a = h[i]!;
      const b = h[(i + 1) % h.length]!;
      const dx = b.x - a.x;
      const dz = b.y - a.y;
      const l = Math.hypot(dx, dz) || 1;
      const nx = (-dz / l) * w;
      const nz = (dx / l) * w;
      const y2 = yy + 0.002;
      ep.setXYZ(m * 6, a.x - nx, y2, a.y - nz);
      ep.setXYZ(m * 6 + 1, b.x - nx, y2, b.y - nz);
      ep.setXYZ(m * 6 + 2, b.x + nx, y2, b.y + nz);
      ep.setXYZ(m * 6 + 3, a.x - nx, y2, a.y - nz);
      ep.setXYZ(m * 6 + 4, b.x + nx, y2, b.y + nz);
      ep.setXYZ(m * 6 + 5, a.x + nx, y2, a.y + nz);
    }
    ep.needsUpdate = true;
    this.edge.geometry.setDrawRange(0, m * 6);
    // 무게중심
    this.dotMat.color.setHex(inside ? 0xff3030 : 0xff2020);
    this.dot.position.set(cg.x, yy + 0.004, cg.z);
    this.drop.position.set(cg.x, yy, cg.z);
    this.drop.scale.y = Math.max(0.01, com.y - yy);
    // 발 고리(든 발 = 주황)
    this.footRings.forEach((r, i) => {
      const f = feet[i]!;
      r.visible = !on[i];
      r.position.set(f.x, y + 0.01, f.z);
    });
  }
}
