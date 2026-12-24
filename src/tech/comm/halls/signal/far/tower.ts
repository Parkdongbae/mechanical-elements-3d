// 완목 신호탑 모형 부품: 탑 몸통(정적)과 막대·팔 두 개(InstancedMesh 3개로 여러 탑을 한 번에 그려요).
// 모양 = [막대 도, 왼쪽 팔 도, 오른쪽 팔 도]. 막대는 0~135도(45도씩), 팔은 막대 방향에서 45도씩(0~315). 왼쪽 팔은 거울로 같은 방향 뜻.
// 크기는 실제와 달라요(꼬리표를 따로 붙인다).
import * as THREE from 'three';
import type { Ctx } from '../common';
import { mergePieces } from './util';

export type Shape = [number, number, number];
export const BEAM_L = 0.5;
export const ARM_L = 0.2;
export const MAST_TOP = 1.1;
const D2R = Math.PI / 180;

export function beamGeo(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(BEAM_L, 0.06, 0.035);
}
/** 팔: 시작점(축)이 원점, +x 로 뻗음 */
export function armGeo(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(ARM_L, 0.05, 0.026);
  g.translate(ARM_L / 2, 0, 0);
  return g;
}

/** 탑 몸통(정적 묶음에): 돌 받침 + 나무 기둥 + 지붕 + 축 쇠 — 원점은 발 */
export function addTowerBody(c: Ctx, parent: THREE.Object3D, x: number, y: number, z: number, s: number): void {
  const stone = new THREE.Mesh(
    mergePieces([
      { geo: new THREE.BoxGeometry(0.46, 0.4, 0.4), p: [0, 0.2, 0] },
      { geo: new THREE.BoxGeometry(0.5, 0.04, 0.44), p: [0, 0.42, 0] }
    ]),
    c.M.stone
  );
  const wood = new THREE.Mesh(
    mergePieces([
      { geo: new THREE.BoxGeometry(0.08, MAST_TOP - 0.4, 0.08), p: [0, (MAST_TOP + 0.4) / 2 - 0.02, 0] },
      { geo: new THREE.BoxGeometry(0.2, 0.05, 0.14), p: [0, MAST_TOP - 0.06, 0.02] }
    ]),
    c.M.wood
  );
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.46), c.M.roof);
  roof.position.set(0, 0.46, 0);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.02), c.M.stoneDark);
  door.position.set(0, 0.1, 0.205);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), c.M.stoneDark);
  win.position.set(0.14, 0.28, 0.205);
  const g = new THREE.Group();
  g.add(stone, wood, roof, door, win);
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  parent.add(g);
}

/** 막대·팔 여러 탑 — 모양을 바꾸면 부드럽게 돌아가요 */
export class TowerSet {
  readonly group = new THREE.Group();
  private beams: THREE.InstancedMesh;
  private armsL: THREE.InstancedMesh;
  private armsR: THREE.InstancedMesh;
  private cur: Shape[];
  private tgt: Shape[];
  private dirty = true;
  private o = new THREE.Object3D();
  constructor(c: Ctx, private pos: [number, number, number][], private s: number, beamMat?: THREE.Material, armMat?: THREE.Material) {
    const n = pos.length;
    this.beams = new THREE.InstancedMesh(beamGeo(), beamMat ?? c.M.ink, n);
    this.armsL = new THREE.InstancedMesh(armGeo(), armMat ?? c.M.hanji, n);
    this.armsR = new THREE.InstancedMesh(armGeo(), armMat ?? c.M.hanji, n);
    for (const m of [this.beams, this.armsL, this.armsR]) {
      m.frustumCulled = false;
      this.group.add(m);
    }
    this.cur = pos.map(() => [0, 0, 0] as Shape);
    this.tgt = pos.map(() => [0, 0, 0] as Shape);
  }
  get(i: number): Shape {
    return this.tgt[i]!.slice() as Shape;
  }
  set(i: number, sh: Shape, now = false): void {
    this.tgt[i] = [...sh] as Shape;
    if (now) this.cur[i] = [...sh] as Shape;
    this.dirty = true;
  }
  update(dt: number): void {
    const a = 1 - Math.exp(-7 * dt);
    for (let i = 0; i < this.cur.length; i++) {
      const cu = this.cur[i]!;
      const tg = this.tgt[i]!;
      for (let k = 0; k < 3; k++) {
        const d = tg[k]! - cu[k]!;
        if (Math.abs(d) > 0.05) {
          cu[k] = cu[k]! + d * a;
          this.dirty = true;
        } else if (d !== 0) {
          cu[k] = tg[k]!;
          this.dirty = true;
        }
      }
    }
    if (!this.dirty) return;
    this.dirty = false;
    const o = this.o;
    const s = this.s;
    for (let i = 0; i < this.pos.length; i++) {
      const [px, py, pz] = this.pos[i]!;
      const [b, l, r] = this.cur[i]!;
      const px0 = px;
      const py0 = py + MAST_TOP * s;
      const pz0 = pz + 0.07 * s;
      const br = b * D2R;
      o.position.set(px0, py0, pz0);
      o.rotation.set(0, 0, br);
      o.scale.setScalar(s);
      o.updateMatrix();
      this.beams.setMatrixAt(i, o.matrix);
      const ex = Math.cos(br) * (BEAM_L / 2) * s;
      const ey = Math.sin(br) * (BEAM_L / 2) * s;
      o.position.set(px0 + ex, py0 + ey, pz0 + 0.026 * s);
      o.rotation.set(0, 0, br + r * D2R);
      o.updateMatrix();
      this.armsR.setMatrixAt(i, o.matrix);
      o.position.set(px0 - ex, py0 - ey, pz0 + 0.026 * s);
      o.rotation.set(0, 0, br + Math.PI - l * D2R);
      o.updateMatrix();
      this.armsL.setMatrixAt(i, o.matrix);
    }
    for (const m of [this.beams, this.armsL, this.armsR]) m.instanceMatrix.needsUpdate = true;
  }
}

export function sameShape(a: Shape, b: Shape): boolean {
  return a[0] === b[0] && a[1] % 360 === b[1] % 360 && a[2] % 360 === b[2] % 360;
}

/** 팔 모양 그림(작은 캔버스) — 부호책에 모양을 보일 때. 막대는 짙은 선, 팔은 굵은 선 */
export function drawShape(g: CanvasRenderingContext2D, cx: number, cy: number, size: number, sh: Shape, ink: string, arm: string): void {
  const L = size * 0.5;
  const A = size * 0.4;
  const br = (sh[0] * Math.PI) / 180;
  const end = (dir: number, px: number, py: number, len: number): [number, number] => [px + Math.cos(dir) * len, py - Math.sin(dir) * len];
  g.lineCap = 'round';
  g.strokeStyle = ink;
  g.lineWidth = size * 0.07;
  const [rx, ry] = end(br, cx, cy, L / 2);
  const [lx, ly] = end(br + Math.PI, cx, cy, L / 2);
  g.beginPath();
  g.moveTo(lx, ly);
  g.lineTo(rx, ry);
  g.stroke();
  g.strokeStyle = arm;
  g.lineWidth = size * 0.1;
  const [rax, ray] = end(br + (sh[2] * Math.PI) / 180, rx, ry, A);
  const [lax, lay] = end(br + Math.PI - (sh[1] * Math.PI) / 180, lx, ly, A);
  g.beginPath();
  g.moveTo(rx, ry);
  g.lineTo(rax, ray);
  g.moveTo(lx, ly);
  g.lineTo(lax, lay);
  g.stroke();
  g.fillStyle = ink;
  g.beginPath();
  g.arc(cx, cy, size * 0.05, 0, Math.PI * 2);
  g.fill();
}

export function shapeCanvas(sh: Shape, px = 56, bright = true): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = px;
  cv.height = px;
  const g = cv.getContext('2d')!;
  drawShape(g, px / 2, px / 2, px * 0.8, sh, bright ? '#2a1d12' : '#f6ecd6', bright ? '#b8653a' : '#ffb070');
  return cv;
}
