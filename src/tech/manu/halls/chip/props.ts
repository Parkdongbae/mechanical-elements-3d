// 반도체와 자동화의 관 공용 조각 — 점 무리(전자·전류·먼지·이온), 상자 무리(층·칸), 꺾인 길, 웨이퍼 그림, 사람 꼴, 문서 상자.
// 무리는 InstancedMesh(무리 하나 = 그리기 호출 하나). 관을 나갈 때 index.ts 가 한꺼번에 버린다.

import * as THREE from 'three';
import { canvasTex, rng, type Ctx } from './common';
import { COL, ball, box, coneY, cylY, paint, type V3 } from './mech';

const TMP = new THREE.Matrix4();
const TC = new THREE.Color();

abstract class Herd {
  readonly mesh: THREE.InstancedMesh;
  constructor(parent: THREE.Object3D, readonly n: number, geo: THREE.BufferGeometry, mat: THREE.Material, color: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    TC.setHex(color);
    TMP.makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, TMP);
      this.mesh.setColorAt(i, TC);
    }
    this.show(0);
    parent.add(this.mesh);
  }
  protected at(i: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, color?: number): void {
    TMP.makeScale(sx, sy, sz).setPosition(x, y, z);
    this.mesh.setMatrixAt(i, TMP);
    if (color !== undefined) this.mesh.setColorAt(i, TC.setHex(color));
  }
  /** 앞의 n 개만 그린다 */
  show(n: number): void {
    this.mesh.count = Math.min(n, this.n);
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** 작은 공 무리. put(i, x, y, z, 크기배수, 색?) 로 놓고 show(n) */
export class Dots extends Herd {
  constructor(parent: THREE.Object3D, n: number, r: number, color: number, o: { opacity?: number; lit?: boolean; seg?: number } = {}) {
    const op = o.opacity ?? 1;
    const q = { color: 0xffffff, transparent: op < 1, opacity: op, depthWrite: op >= 1 };
    super(parent, n, new THREE.SphereGeometry(r, o.seg ?? 8, 6), o.lit ? new THREE.MeshStandardMaterial({ ...q, roughness: 0.55, metalness: 0.15 }) : new THREE.MeshBasicMaterial(q), color);
  }
  put(i: number, x: number, y: number, z: number, s = 1, color?: number): void {
    this.at(i, s, s, s, x, y, z, color);
  }
}

/** 상자 무리(바닥 가운데가 원점인 1×1×1 상자를 늘여 쓴다). 높이가 0 이면 숨는다 */
export class Boxes extends Herd {
  constructor(parent: THREE.Object3D, n: number, color: number, o: { opacity?: number; basic?: boolean } = {}) {
    const op = o.opacity ?? 1;
    const q = { color: 0xffffff, transparent: op < 1, opacity: op, depthWrite: op >= 1 };
    super(parent, n, box(1, 1, 1, 0, 0.5, 0), o.basic ? new THREE.MeshBasicMaterial(q) : new THREE.MeshStandardMaterial({ ...q, roughness: 0.42, metalness: 0.2 }), color);
  }
  put(i: number, x: number, y: number, z: number, w: number, h: number, d: number, color?: number): void {
    const on = h > 1e-4;
    this.at(i, on ? w : 0, on ? h : 0, on ? d : 0, x, y, z, color);
  }
}

/** 꺾인 길 위의 자리(길이로 잰 비율 k = 0~1). 점이 전선을 따라 고르게 흐르게 한다 */
export class Path {
  private at: number[] = [0];
  readonly len: number;
  constructor(readonly pts: readonly V3[]) {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1]!, pts[i]!];
      this.at.push(this.at[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    }
    this.len = this.at[this.at.length - 1]!;
  }
  get(k: number): V3 {
    const d = Math.min(1, Math.max(0, k)) * this.len;
    let i = 1;
    while (i < this.pts.length - 1 && d > this.at[i]!) i++;
    const [a, b] = [this.pts[i - 1]!, this.pts[i]!];
    const q = (d - this.at[i - 1]!) / (this.at[i]! - this.at[i - 1]! || 1);
    return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
  }
}

/** 닫힌 길을 따라 고르게 흐르는 점 놓기(from 번째부터 n 개). phase = 흐른 정도 */
export function flowOn(d: Dots, from: number, n: number, p: Path, phase: number, s = 1, color?: number): void {
  for (let i = 0; i < n; i++) d.put(from + i, ...p.get((((i / n + phase) % 1) + 1) % 1), s, color);
}

/** 칩이 줄지어 있는 웨이퍼 앞면 그림(진열용) */
export function waferTex(c: Ctx, seed = 5): THREE.CanvasTexture {
  const k = c.bright ? 1 : 0.8;
  return canvasTex(1024, 1024, (g) => {
    const r = rng(seed);
    g.fillStyle = `rgb(${60 * k},${74 * k},${104 * k})`;
    g.fillRect(0, 0, 1024, 1024);
    const n = 11;
    const s = 1024 / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const hue = 195 + ((x * 1.4 + y * 2.3) % 9) * 14;
        g.fillStyle = `hsl(${hue},52%,${(40 + r() * 6) * k}%)`;
        g.fillRect(x * s + 5, y * s + 5, s - 10, s - 10);
        // 칩 안의 네모 구역들(글자나 표 없이 무늬만)
        for (let i = 0; i < 7; i++) {
          g.fillStyle = `hsla(${hue + 30 + r() * 60},60%,${(56 + r() * 18) * k}%,0.75)`;
          const w = 12 + r() * 30;
          const h = 10 + r() * 24;
          g.fillRect(x * s + 10 + r() * (s - 20 - w), y * s + 10 + r() * (s - 20 - h), w, h);
        }
      }
  });
}
/** 웨이퍼 원판(앞면 +z, 반지름 r). 앞면은 그림, 옆·뒤는 실리콘 색 */
export function waferDisc(c: Ctx, r: number, tex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CircleGeometry(r * 0.985, 72), c.P.get('chip:waferFace', () => new THREE.MeshStandardMaterial({ map: tex, metalness: 0.35, roughness: 0.32 })));
  face.position.z = Math.max(0.002, r * 0.012);
  const rim = new THREE.Mesh(paint(new THREE.CylinderGeometry(r, r, r * 0.02, 72).rotateX(Math.PI / 2), COL.steel), c.M.vc);
  g.add(face, rim);
  return g;
}

/** 사람 꼴(머리 + 몸 + 다리). 바닥 y = 0, 키 h. suit = 머리까지 덮은 흰 옷 */
export function personG(h: number, color: number, suit = false): THREE.BufferGeometry[] {
  const leg = suit ? color : COL.navy;
  return [
    paint(ball(h * 0.11, 0, h * 0.89, 0, 16), suit ? color : 0xe6b98e),
    ...(suit ? [paint(box(h * 0.13, h * 0.05, h * 0.03, 0, h * 0.9, h * 0.095), COL.dark)] : []),
    paint(coneY(h * 0.1, h * 0.13, h * 0.36, 0, h * 0.6, 0, 16), color),
    ...[-1, 1].flatMap((s) => [paint(cylY(h * 0.05, h * 0.44, s * h * 0.06, h * 0.22, 0, 10), leg), paint(cylY(h * 0.032, h * 0.34, s * h * 0.15, h * 0.6, 0, 10).rotateZ(0), color)])
  ];
}
