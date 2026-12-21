// 생활 산업관 창업 세대 구역 — 기계 만들기 도우미(주인). 틀·통·관·벨트를 실물 비례로 쌓고, 줄지어 흐르는 물건(ItemFlow)을 돌린다.
// 움직이지 않는 부품은 부모(g)에 `c.statics` 를 주면 구역을 다 지은 뒤 재질별로 합쳐진다. 움직이는 부품은 kit.root 아래 그룹에 둔다.

import * as THREE from 'three';
import type { Ctx } from '../common';

export type V3 = [number, number, number];

/** 가운데 (x,y,z), 크기 w×h×d 상자 */
export function box(g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

/** 세운 원기둥(위 반지름 rt, 아래 rb, 높이 h, 가운데 y) */
export function cylV(g: THREE.Object3D, mat: THREE.Material, rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 24, open = false): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

/** x 축 방향 눕힌 원기둥(롤러 축 방향이 z 일 때는 cylZ) */
export function cylX(g: THREE.Object3D, mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, seg = 20): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.rotation.z = Math.PI / 2;
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

/** z 축 방향 눕힌 원기둥(롤러 — 축이 벨트 폭 방향) */
export function cylZ(g: THREE.Object3D, mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, seg = 20): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

export function sph(g: THREE.Object3D, mat: THREE.Material, r: number, x: number, y: number, z: number, seg = 14): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

/** 두 점 사이 막대 */
export function rodBetween(g: THREE.Object3D, mat: THREE.Material, a: V3, b: V3, r: number, seg = 8): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), seg), mat);
  m.position.copy(va).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.add(m);
  return m;
}

/** 꺾인 관(점들을 잇는 막대 + 모서리 공) */
export function pipe(g: THREE.Object3D, mat: THREE.Material, pts: V3[], r = 0.045): void {
  for (let i = 0; i < pts.length - 1; i++) rodBetween(g, mat, pts[i]!, pts[i + 1]!, r, 8);
  for (let i = 1; i < pts.length - 1; i++) sph(g, mat, r * 1.02, ...pts[i]!, 8);
}

/** 관 모양 곡선(꺾임을 살짝 둥글게 — 흐르는 점이 따라가는 길) */
export function pipeCurve(pts: V3[]): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(...p)),
    false,
    'catmullrom',
    0.02
  );
}

/** 기계 아래 받침 틀: 가로 x0~x1, 가운데 z, 깊이 d, 윗면 높이 h (다리 네 개 + 윗판) */
export function stand(c: Ctx, g: THREE.Object3D, x0: number, x1: number, z: number, d: number, h: number, top?: THREE.Material): void {
  const w = x1 - x0;
  const cx = (x0 + x1) / 2;
  box(g, top ?? c.M.iron, w, 0.06, d, cx, h - 0.03, z);
  for (const sx of [x0 + 0.07, x1 - 0.07]) for (const sz of [z - d / 2 + 0.07, z + d / 2 - 0.07]) box(g, c.M.iron, 0.09, h - 0.06, 0.09, sx, (h - 0.06) / 2, sz);
  // 아래 가로대
  for (const sz of [z - d / 2 + 0.07, z + d / 2 - 0.07]) box(g, c.M.iron, w - 0.1, 0.05, 0.05, cx, 0.2, sz);
}

/**
 * 납작 벨트: 두 풀리를 감싼 고리. 넓은 면이 풀리 테를 감싸고 폭 방향 = 풀리 축(z).
 * 정적 부품(벨트 띠 + 풀리 두 개 + 받침 옆판). 가운데 높이 yc, 풀리 반지름 r, 폭 wd.
 */
export function beltLoop(c: Ctx, g: THREE.Object3D, x0: number, x1: number, z: number, yc: number, wd: number, r = 0.1): void {
  const s = new THREE.Shape();
  const t = 0.012;
  const stad = (rr: number, path: THREE.Path | THREE.Shape): void => {
    path.moveTo(x0, yc + rr);
    path.lineTo(x1, yc + rr);
    path.absarc(x1, yc, rr, Math.PI / 2, -Math.PI / 2, true);
    path.lineTo(x0, yc - rr);
    path.absarc(x0, yc, rr, -Math.PI / 2, -Math.PI * 1.5, true);
  };
  stad(r + t, s);
  const hole = new THREE.Path();
  stad(r, hole);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: wd, bevelEnabled: false, curveSegments: 14 });
  geo.translate(0, 0, z - wd / 2);
  const band = new THREE.Mesh(geo, c.M.belt);
  g.add(band);
  for (const px of [x0, x1]) {
    cylZ(g, c.M.steel, r * 0.98, wd + 0.05, px, yc, z, 20);
    cylZ(g, c.M.iron, r * 0.3, wd + 0.2, px, yc, z, 10);
  }
  for (const sz of [z - wd / 2 - 0.05, z + wd / 2 + 0.05]) box(g, c.M.iron, x1 - x0 + 0.1, 0.05, 0.03, (x0 + x1) / 2, yc - r - 0.05, sz);
}

export interface ItemLook {
  sx: number;
  sy: number;
  sz: number;
  col: number;
  yaw?: number;
  /** 바닥에서 띄우는 높이 보정 */
  dy?: number;
  /** false 면 숨김 */
  show?: boolean;
  /** 어느 재질 묶음(mats 번호)으로 그릴지 */
  layer?: number;
}

/**
 * 줄지어 흐르는 물건. x0 → x1 을 지나며 모양(look)이 단계별로 바뀐다. 재질마다 InstancedMesh 하나(그리기 호출 = 재질 수).
 * look(u, i): u 는 0~1 진행, 돌려주는 layer 가 그 물건의 재질. y 는 받침면 높이(물건 바닥).
 */
export class ItemFlow {
  readonly meshes: THREE.InstancedMesh[];
  speed: number;
  paused = false;
  private base = 0;
  private m4 = new THREE.Matrix4();
  private hide = new THREE.Matrix4().makeScale(0, 0, 0);
  private q = new THREE.Quaternion();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();
  private col = new THREE.Color();
  constructor(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mats: THREE.Material[],
    private n: number,
    private x0: number,
    private x1: number,
    private y: number,
    private z: number,
    private look: (u: number, i: number) => ItemLook,
    speed = 0.5
  ) {
    this.meshes = mats.map((m) => {
      const im = new THREE.InstancedMesh(geo, m, n);
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      parent.add(im);
      return im;
    });
    this.speed = speed;
    this.update(0);
  }
  update(dt: number): void {
    if (!this.paused) this.base = (this.base + (dt * this.speed) / (this.x1 - this.x0)) % 1;
    for (let i = 0; i < this.n; i++) {
      const u = (this.base + i / this.n) % 1;
      const L = this.look(u, i);
      const layer = L.layer ?? 0;
      this.p.set(this.x0 + (this.x1 - this.x0) * u, this.y + L.sy / 2 + (L.dy ?? 0), this.z);
      this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, L.yaw ?? 0);
      this.s.set(L.sx, L.sy, L.sz);
      this.m4.compose(this.p, this.q, this.s);
      this.col.setHex(L.col);
      this.meshes.forEach((im, k) => {
        if (k === layer && L.show !== false) {
          im.setMatrixAt(i, this.m4);
          im.setColorAt(i, this.col);
        } else im.setMatrixAt(i, this.hide);
      });
    }
    for (const im of this.meshes) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }
}

/** 단위 상자(ItemFlow 용 — 크기는 look 이 정한다) */
export const UNIT_BOX = (): THREE.BufferGeometry => new THREE.BoxGeometry(1, 1, 1);

/** 세로 줄무늬 천(국수 가락 · 실 줄) 텍스처 */
export function stripeTex(w: number, h: number, stripes: number, a: string, b: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d')!;
  g.fillStyle = a;
  g.fillRect(0, 0, w, h);
  g.fillStyle = b;
  for (let i = 0; i < stripes; i++) g.fillRect((i + 0.35) * (w / stripes), 0, (w / stripes) * 0.3, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 눈금판(막대 계기) 모양 장식 없는 단순 선반 + 자루 더미(소품) */
export function sackPile(c: Ctx, g: THREE.Object3D, x: number, z: number, nx = 2, nz = 2, layers = 2, yaw = 0): void {
  const grp = new THREE.Group();
  for (let l = 0; l < layers; l++)
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < nz; k++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.38), c.M.sack);
        s.position.set((i - (nx - 1) / 2) * 0.64 + (l % 2) * 0.05, 0.1 + l * 0.2, (k - (nz - 1) / 2) * 0.4);
        s.rotation.y = ((i * 7 + k * 3 + l) % 5) * 0.02 - 0.04;
        grp.add(s);
      }
  grp.position.set(x, 0, z);
  grp.rotation.y = yaw;
  g.add(grp);
  c.kit.collider.addBox(x, z, (nx * 0.64) / 2 + 0.05, (nz * 0.4) / 2 + 0.05);
}
