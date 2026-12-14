// 운전 체험 효과: 타이어 자국(인스턴스 띠, 고리 버퍼), 충전 케이블(기둥 → 차 충전구) + 흐르는 전기 점.

import * as THREE from 'three';
import { FlowDots } from '../../../kit/fx';

const UP_Z = new THREE.Vector3(0, 0, 1);

export class SkidMarks {
  readonly mesh: THREE.InstancedMesh;
  private last: (THREE.Vector3 | null)[] = [];
  private next = 0;
  private used = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private c = new THREE.Vector3();
  private d = new THREE.Vector3();

  constructor(private max = 900) {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2); // 바닥에 눕힘: 길이 방향 = z
    const mat = new THREE.MeshBasicMaterial({ color: 0x0c0c0d, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.name = 'drive-skid';
  }

  /** 바퀴 k 의 닿는 점 p. on = 자국을 남기는 중 */
  add(k: number, p: THREE.Vector3, on: boolean, width = 0.24): void {
    const last = this.last[k];
    if (!on) {
      this.last[k] = null;
      return;
    }
    if (!last) {
      this.last[k] = p.clone();
      return;
    }
    this.d.subVectors(p, last);
    const len = this.d.length();
    if (len < 0.35) return;
    if (len > 3) {
      last.copy(p);
      return;
    }
    this.c.addVectors(p, last).multiplyScalar(0.5);
    this.q.setFromUnitVectors(UP_Z, this.d.normalize());
    this.s.set(width, 1, len + 0.04);
    this.m.compose(this.c, this.q, this.s);
    this.mesh.setMatrixAt(this.next, this.m);
    this.next = (this.next + 1) % this.max;
    this.used = Math.min(this.max, this.used + 1);
    this.mesh.count = this.used;
    this.mesh.instanceMatrix.needsUpdate = true;
    last.copy(p);
  }

  clear(): void {
    this.used = 0;
    this.next = 0;
    this.mesh.count = 0;
    this.last = [];
  }
}

/** 충전 케이블: 늘어진 곡선 관 + 전기 점(기둥 → 차) */
export class ChargeCable {
  readonly group = new THREE.Group();
  private tube: THREE.Mesh | null = null;
  private dots: FlowDots | null = null;
  constructor(private mat: THREE.Material) {
    this.group.name = 'drive-cable';
  }
  show(from: THREE.Vector3, to: THREE.Vector3): void {
    this.hide();
    const mid = from.clone().add(to).multiplyScalar(0.5);
    mid.y = Math.min(from.y, to.y) - 0.35;
    const curve = new THREE.CatmullRomCurve3([from.clone(), from.clone().lerp(mid, 0.5).setY(from.y - 0.25), mid, to.clone().lerp(mid, 0.4), to.clone()]);
    this.tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.035, 8), this.mat);
    this.tube.castShadow = true;
    this.group.add(this.tube);
    this.dots = new FlowDots(curve, { count: 18, color: 0x5fd7ff, size: 0.14, speed: 1.6 });
    this.group.add(this.dots);
  }
  update(dt: number): void {
    this.dots?.update(dt);
  }
  hide(): void {
    if (this.tube) {
      this.tube.geometry.dispose();
      this.group.remove(this.tube);
      this.tube = null;
    }
    if (this.dots) {
      this.dots.geometry.dispose();
      (this.dots.material as THREE.Material).dispose();
      this.group.remove(this.dots);
      this.dots = null;
    }
  }
  get shown(): boolean {
    return !!this.tube;
  }
}
