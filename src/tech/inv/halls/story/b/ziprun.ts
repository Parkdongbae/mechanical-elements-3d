// 지퍼 띠 한 쌍(작업자 b/) — 천 띠 두 줄과 이빨(한 메시)이 미끄개 자리(sx) 뒤쪽에서는 맞물리고 앞쪽에서는 V 꼴로 벌어진다.
// x 가 늘어나는 쪽(오른쪽)이 「위」다. 미끄개가 오른쪽으로 가면 sx 뒤(왼쪽)가 맞물린다. 띠는 한 메시, 이빨은 한 InstancedMesh.

import * as THREE from 'three';

export interface RunOpt {
  x0: number;
  x1: number;
  z: number;
  /** 이빨 간격(x), 이빨 크기 */
  gap: number;
  tooth: [number, number, number];
  /** 띠 너비 */
  tape: number;
  /** V 꼴 벌어짐(기울기)과 가장 벌어진 크기 */
  slope: number;
  open: number;
  tapeMat: THREE.Material;
  toothMat: THREE.Material;
  /** 이빨 대신 쓸 모양(원점 = 이빨 가운데, 맞은편 −z 로 뻗음). 반대쪽 줄은 돌려 놓아 서로 마주 본다. 없으면 상자 이빨 */
  shape?: THREE.BufferGeometry;
}

export class ZipRun {
  readonly group = new THREE.Group();
  readonly teethX: number[] = [];
  readonly side: number[] = [];
  readonly ribbon: THREE.Mesh;
  readonly teeth: THREE.InstancedMesh;
  /** 떼어 낸 이빨 번호(−1 없음)와 떼어 낸 정도(0 제자리 ~ 1 옆 자리) */
  rm = -1;
  rmK = 0;
  aside = new THREE.Vector3(0, 0.03, 0.4);
  private sx = 0;
  private ns: number;
  private dummy = new THREE.Object3D();
  constructor(private o: RunOpt) {
    this.group.position.z = o.z;
    const start = o.x0 + 0.09;
    const n = Math.floor((o.x1 - o.x0 - 0.2) / o.gap);
    for (let i = 0; i < n; i++) {
      this.teethX.push(start + i * o.gap, start + i * o.gap + o.gap / 2);
      this.side.push(-1, 1);
    }
    this.ns = Math.ceil((o.x1 - o.x0) / 0.02);
    const geo = new THREE.BufferGeometry();
    const nv = (this.ns + 1) * 4;
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
    const nor = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) nor[i * 3 + 1] = 1;
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    const idx: number[] = [];
    for (let s = 0; s < 2; s++) {
      const b = s * (this.ns + 1) * 2;
      for (let i = 0; i < this.ns; i++) {
        const a0 = b + i * 2;
        const b0 = a0 + 1;
        const a1 = a0 + 2;
        const b1 = a0 + 3;
        if (s === 0) idx.push(a0, a1, b0, a1, b1, b0);
        else idx.push(a0, b0, a1, a1, b0, b1);
      }
    }
    geo.setIndex(idx);
    this.ribbon = new THREE.Mesh(geo, o.tapeMat);
    this.ribbon.frustumCulled = false;
    this.group.add(this.ribbon);
    this.teeth = new THREE.InstancedMesh(o.shape ?? new THREE.BoxGeometry(...o.tooth), o.toothMat, this.teethX.length);
    this.teeth.frustumCulled = false;
    this.group.add(this.teeth);
    this.set(o.x0 + 0.2);
  }
  /** 미끄개 자리 sx 에서 x 쪽 안쪽 벌어짐 */
  gapAt(x: number): number {
    return x <= this.sx ? 0 : Math.min(this.o.open, (x - this.sx) * this.o.slope);
  }
  get at(): number {
    return this.sx;
  }
  set(sx: number): void {
    this.sx = sx;
    const o = this.o;
    const pos = this.ribbon.geometry.attributes.position as THREE.BufferAttribute;
    for (let s = 0; s < 2; s++) {
      const sg = s === 0 ? -1 : 1;
      const b = s * (this.ns + 1) * 2;
      for (let i = 0; i <= this.ns; i++) {
        const x = o.x0 + ((o.x1 - o.x0) * i) / this.ns;
        const g = this.gapAt(x) + o.tooth[2] * 0.27;
        pos.setXYZ(b + i * 2, x, 0.012, sg * g);
        pos.setXYZ(b + i * 2 + 1, x, 0.012, sg * (g + o.tape));
      }
    }
    pos.needsUpdate = true;
    this.refreshTeeth();
  }
  /** 이빨 하나의 자리(떼어 낸 것은 옆 자리) */
  refreshTeeth(): void {
    const o = this.o;
    const d = this.dummy;
    for (let i = 0; i < this.teethX.length; i++) {
      const x = this.teethX[i]!;
      const sg = this.side[i]!;
      const g = this.gapAt(x);
      const cz = sg * (g + o.tooth[2] * 0.27);
      const ang = g > 0 ? Math.atan(o.slope) * sg * (g < o.open ? 1 : 0) : 0;
      d.position.set(x, 0.012 + o.tooth[1] / 2, cz);
      d.rotation.set(0, -ang + (o.shape && sg < 0 ? Math.PI : 0), 0);
      d.scale.setScalar(1);
      if (i === this.rm && this.rmK > 0) {
        const k = this.rmK;
        d.position.set(x + (this.aside.x - x) * k, d.position.y + (this.aside.y - d.position.y) * k + Math.sin(k * Math.PI) * 0.18, cz + (this.aside.z - cz) * k);
      }
      d.updateMatrix();
      this.teeth.setMatrixAt(i, d.matrix);
    }
    this.teeth.instanceMatrix.needsUpdate = true;
  }
  /** 닫혀(맞물려) 있는 이빨 가운데 x 가 target 에 가장 가까운 왼쪽 이빨 번호 */
  nearestLeft(target: number): number {
    let best = 0;
    let bd = 1e9;
    for (let i = 0; i < this.teethX.length; i++) {
      if (this.side[i] !== -1) continue;
      const dd = Math.abs(this.teethX[i]! - target);
      if (dd < bd) {
        bd = dd;
        best = i;
      }
    }
    return best;
  }
  dispose(): void {
    this.ribbon.geometry.dispose();
    this.teeth.geometry.dispose();
    this.teeth.dispose();
  }
}
