// 전기와 물류의 관 공용 조각 — 점 무리(전류·이온·물), 바퀴, 비치는 차 껍데기, 컨테이너, 화물차·기차·배, 문 모양 기중기.
// 달리는 것은 모두 x 를 따라 가고, 앞은 +x 다. 바퀴 축 = z. 간 거리 d 만큼 굴릴 때는 rotation.z = −d / 반지름(roll).

import * as THREE from 'three';
import { type Ctx } from './common';
import { COL, ball, box, coneY, cylY, cylZ, join, paint, rodG, type V2, type V3 } from './mech';

const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const TMP = new THREE.Matrix4();
const TC = new THREE.Color();

/** 작은 공 무리. put(i, x, y, z, 크기배수, 색?) 로 놓고 show(n) 으로 앞의 n 개만 그린다(그리기 호출 하나) */
export class Dots {
  readonly mesh: THREE.InstancedMesh;
  constructor(parent: THREE.Object3D, readonly n: number, r: number, color: number, opacity = 1) {
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), m, n);
    this.mesh.frustumCulled = false;
    TC.setHex(color);
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, HIDE);
      this.mesh.setColorAt(i, TC);
    }
    this.mesh.count = 0;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }
  put(i: number, x: number, y: number, z: number, s = 1, color?: number): void {
    TMP.makeScale(s, s, s).setPosition(x, y, z);
    this.mesh.setMatrixAt(i, TMP);
    if (color !== undefined) this.mesh.setColorAt(i, TC.setHex(color));
  }
  show(n: number): void {
    this.mesh.count = Math.min(n, this.n);
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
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

/** 바퀴(축 z, 원점 = 가운데). 바퀴살이 있어 구르는 것이 보인다 */
export function wheelG(r: number, w: number, rim = COL.white): THREE.BufferGeometry[] {
  const out = [paint(cylZ(r, w, 0, 0, 0, 32), COL.black), paint(cylZ(r * 0.66, w * 1.06, 0, 0, 0, 28), COL.dark)];
  for (let i = 0; i < 3; i++) out.push(paint(box(r * 1.24, r * 0.16, w * 1.14).rotateZ((i * Math.PI) / 3), rim));
  out.push(paint(cylZ(r * 0.17, w * 1.2, 0, 0, 0, 14), COL.steel));
  return out;
}
/** 레일 위 바퀴(안쪽 테가 있는 쇠바퀴) */
export function railWheelG(r: number, w: number, x = 0, z = 0, side = 1): THREE.BufferGeometry[] {
  const out = [paint(cylZ(r, w, x, 0, z, 26), COL.steel), paint(cylZ(r * 1.16, w * 0.3, x, 0, z - side * w * 0.6, 26), COL.dark)];
  for (let i = 0; i < 2; i++) out.push(paint(box(r * 1.5, r * 0.2, w * 1.1).rotateZ((i * Math.PI) / 2).translate(x, 0, z), COL.dark));
  return out;
}
/** 간 거리만큼 구른다(+x 로 갈 때 앞에서 보아 시계 방향) */
export function roll(m: THREE.Object3D, dist: number, r: number): void {
  m.rotation.z = -(dist / r);
}

/** 비치는 껍데기(속의 부품이 보이게) */
export const clear = (c: Ctx, name = 'now:clear', color = 0xdbeaf2, opacity = 0.26): THREE.Material =>
  c.P.get(name, () => new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.3, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));

/** 옆모습 윤곽(xy)을 z 로 밀어낸 꼴(가운데가 z = 0) */
export function extrude(pts: readonly V2[], depth: number): THREE.BufferGeometry {
  return new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}
/** 승용차 옆모습(길이 1, 앞 = +x, 바닥 y = 0). s 로 키운다 */
export const carShape = (s: number): V2[] =>
  (
    [
      [-0.5, 0.0],
      [0.5, 0.0],
      [0.5, 0.1],
      [0.47, 0.15],
      [0.27, 0.185],
      [0.13, 0.31],
      [-0.2, 0.32],
      [-0.4, 0.2],
      [-0.5, 0.17]
    ] as V2[]
  ).map(([x, y]) => [x * s, y * s]);

/** 작은 승용차(속은 보이지 않는 꼴). 앞 = +x, 바퀴 바닥이 y = 0. 길이 s */
export function smallCar(s: number, color: number): THREE.BufferGeometry[] {
  const r = s * 0.085;
  const out = [paint(extrude(carShape(s), s * 0.36).translate(0, r * 0.9, 0), color), paint(extrude([[0.105, 0.2], [0.02, 0.29], [-0.18, 0.295], [-0.33, 0.2]].map(([x, y]) => [x! * s, y! * s] as V2), s * 0.368).translate(0, r * 0.9, 0), 0xbfdcea)];
  for (const x of [-0.29, 0.29]) out.push(paint(cylZ(r, s * 0.38, x * s, r, 0, 20), COL.black), paint(cylZ(r * 0.5, s * 0.386, x * s, r, 0, 16), COL.steel));
  return out;
}

/** 컨테이너(가운데 아래가 원점). 길이 l(x) · 높이 h · 너비 w. 옆면 골, 끝문, 모서리 걸쇠 자리 여덟 */
export function containerG(l: number, h: number, w: number, color: number, casting: number = COL.gold): THREE.BufferGeometry[] {
  const out = [paint(box(l * 0.985, h * 0.97, w * 0.94, 0, h / 2, 0), color)];
  const n = Math.max(3, Math.round(l / (w * 0.36)));
  for (let i = 0; i < n; i++) {
    const x = -l / 2 + ((i + 0.5) * l) / n;
    out.push(paint(box((l / n) * 0.42, h * 0.8, w * 0.985, x, h / 2, 0), color));
  }
  const e = w * 0.1;
  for (const y of [e / 2, h - e / 2]) for (const z of [-1, 1]) out.push(paint(box(l * 0.99, e * 0.8, e * 0.8, 0, y, z * (w / 2 - e / 2)), color));
  // 끝문: 두 짝과 세로 걸쇠 막대(+x 끝)
  out.push(paint(box(0.004, h * 0.84, 0.006, l / 2 - 0.002, h / 2, 0), COL.dark));
  for (const z of [-0.3, -0.12, 0.12, 0.3]) out.push(paint(cylY(w * 0.018, h * 0.86, l / 2 + 0.002, h / 2, z * w, 8), COL.steel));
  for (const x of [-1, 1]) for (const y of [e / 2, h - e / 2]) for (const z of [-1, 1]) out.push(paint(box(e * 1.25, e * 1.05, e * 1.15, x * (l / 2 - e * 0.55), y, z * (w / 2 - e * 0.5)), casting));
  return out;
}

/** 화물차 바탕(운전칸 + 짐 받침 틀). 앞 = +x, 바퀴 바닥 y = 0. 짐 받침 가운데가 x = 0, 받침 윗면 높이 = r*2.1. 길이 l = 짐 받침 길이 */
export function truckG(l: number, w: number, r: number, color: number): THREE.BufferGeometry[] {
  const y = r * 2.1;
  const cab = l / 2 + w * 0.55;
  return [
    paint(box(l + w * 0.4, r * 0.35, w * 0.5, w * 0.15, y - r * 0.18, 0), COL.dark),
    paint(box(w * 0.62, w * 0.98, w * 0.94, cab, r * 0.9 + w * 0.49, 0), color),
    paint(box(0.006, w * 0.36, w * 0.8, cab + w * 0.312, r * 0.9 + w * 0.7, 0), 0xbfdcea),
    paint(box(w * 0.3, w * 0.3, w * 0.95, cab + w * 0.08, r * 0.9 + w * 0.7, 0), 0xbfdcea)
  ];
}
/** 화물차 바퀴 자리(x) */
export const truckAxles = (l: number, w: number): number[] => [-l * 0.38, -l * 0.38 + w * 0.42, l / 2 + w * 0.55];

/** 배 옆모습 몸통(가운데 x = 0, 물에 뜬 높이 0 에서 아래 draft · 위 free). 앞 = +x */
export function hullG(l: number, w: number, draft: number, free: number, color: number, low: number): THREE.BufferGeometry[] {
  const top: V2[] = [[-l / 2, 0], [l / 2 - w * 0.2, 0], [l / 2 + w * 0.32, free], [-l / 2 - w * 0.06, free]];
  const bot: V2[] = [[-l / 2 + w * 0.2, -draft], [l / 2 - w * 0.55, -draft], [l / 2 - w * 0.2, 0], [-l / 2, 0]];
  return [paint(extrude(top, w), color), paint(extrude(bot, w), low)];
}

/** 레일 둘과 침목(x 방향, 윗면이 y = 0). gap = 두 레일 사이 */
export function trackG(l: number, gap: number, n: number, y = 0): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const z of [-1, 1]) out.push(paint(box(l, 0.014, 0.014, 0, y - 0.007, (z * gap) / 2), COL.steel));
  for (let i = 0; i < n; i++) out.push(paint(box(0.03, 0.012, gap * 1.5, -l / 2 + ((i + 0.5) * l) / n, y - 0.02, 0), COL.woodDark));
  return out;
}

/** 전구(유리 공 + 꼭지). 원점 = 꼭지 아래 */
export function bulbG(r: number): THREE.BufferGeometry[] {
  return [paint(cylY(r * 0.42, r * 0.7, 0, r * 0.35, 0, 18), COL.brass), paint(cylY(r * 0.5, r * 0.12, 0, r * 0.72, 0, 18), COL.dark)];
}
/** 켜고 끄는 전구 유리 */
export class Bulb {
  readonly mesh: THREE.Mesh;
  private m: THREE.MeshBasicMaterial;
  constructor(parent: THREE.Object3D, r: number, x: number, y: number, z: number) {
    this.m = new THREE.MeshBasicMaterial({ color: 0x8d949c, transparent: true, opacity: 0.75, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), this.m);
    this.mesh.position.set(x, y, z);
    parent.add(this.mesh);
  }
  set(k: number): void {
    this.m.color.setHex(0x8d949c).lerp(TC.setHex(0xffd45a), k);
    this.m.opacity = 0.6 + 0.38 * k;
  }
}

const mesh = (c: Ctx, parent: THREE.Object3D, list: THREE.BufferGeometry[]): THREE.Mesh => {
  const m = new THREE.Mesh(join(list), c.M.vc);
  parent.add(m);
  return m;
};

/**
 * 문 모양 기중기 — 다리 넷 위의 두 들보를 짐수레(트롤리)가 x 로 오가고, 줄 넷에 매단 걸쇠 틀이 오르내린다.
 * set(x, y): 걸쇠 틀의 자리. y = 틀 아랫면(상자 윗면)의 높이. lens = 걸쇠 틀의 길이들(use 로 고른다)
 */
export class Crane {
  readonly group = new THREE.Group();
  private trolley: THREE.Mesh;
  private ropes: THREE.Mesh;
  private frames: THREE.Mesh[];
  private top: number;
  constructor(c: Ctx, parent: THREE.Object3D, o: { x0: number; x1: number; y0?: number; h: number; d: number; w: number; lens: number[]; color?: number; legs?: number[] }) {
    const { x0, x1, h, d, w } = o;
    const y0 = o.y0 ?? 0;
    const t = Math.max(0.018, h * 0.03);
    const color = o.color ?? COL.navy;
    const list: THREE.BufferGeometry[] = [];
    for (const z of [-1, 1]) {
      list.push(paint(box(x1 - x0 + t, t * 1.2, t, (x0 + x1) / 2, h, (z * d) / 2), color));
      for (const x of o.legs ?? [x0, x1]) list.push(paint(box(t, h - y0, t, x, (h + y0) / 2, (z * d) / 2), color), paint(box(t * 2.2, t * 0.7, t * 1.8, x, y0 + t * 0.35, (z * d) / 2), COL.dark));
    }
    for (const x of o.legs ?? [x0, x1]) list.push(paint(box(t, t, d, x, h, 0), color));
    mesh(c, this.group, list);
    this.top = h + t * 0.6;
    this.trolley = mesh(c, this.group, [paint(box(w * 0.9, t * 1.1, d + t, 0, 0, 0), COL.gold), paint(box(w * 0.5, t * 1.6, w * 0.5, 0, t * 1.1, 0), COL.dark)]);
    const r: THREE.BufferGeometry[] = [];
    for (const x of [-1, 1]) for (const z of [-1, 1]) r.push(paint(cylY(0.0035, 1, x * w * 0.3, -0.5, z * w * 0.3, 6), COL.black));
    this.ropes = mesh(c, this.group, r);
    this.frames = o.lens.map((l) => {
      const g = [paint(box(l, t * 0.7, w * 0.3, 0, t * 0.75, 0), COL.gold), paint(box(w * 0.7, t, w * 0.7, 0, t * 1.2, 0), COL.gold)];
      for (const x of [-1, 1]) {
        g.push(paint(box(w * 0.12, t * 0.7, w, x * (l / 2 - w * 0.06), t * 0.75, 0), COL.gold));
        for (const z of [-1, 1]) g.push(paint(box(w * 0.09, t * 0.8, w * 0.09, x * (l / 2 - w * 0.06), t * 0.2, z * w * 0.45), COL.red));
      }
      return mesh(c, this.group, g);
    });
    parent.add(this.group);
    this.use(0);
  }
  use(i: number): void {
    this.frames.forEach((f, k) => (f.visible = k === i));
  }
  set(x: number, y: number): void {
    this.trolley.position.set(x, this.top, 0);
    const lo = y + 0.02;
    this.ropes.position.set(x, this.top, 0);
    this.ropes.scale.y = Math.max(0.001, this.top - lo);
    for (const f of this.frames) f.position.set(x, y, 0);
  }
}

/** 기중기가 짐 하나를 옮기는 한 차례의 자리(k = 0~1): 위에서 내려가 잡고, 올려, 옆으로, 내려놓고, 다시 올라간다 */
export function liftPath(k: number, a: V2, b: V2, high: number): { x: number; y: number; held: boolean; put: boolean } {
  const s = (p: number, q: number): number => {
    const t = Math.min(1, Math.max(0, (k - p) / (q - p)));
    return t * t * (3 - 2 * t);
  };
  if (k < 0.2) return { x: a[0], y: high + (a[1] - high) * s(0, 0.2), held: false, put: false };
  if (k < 0.38) return { x: a[0], y: a[1] + (high - a[1]) * s(0.2, 0.38), held: true, put: false };
  if (k < 0.66) return { x: a[0] + (b[0] - a[0]) * s(0.38, 0.66), y: high, held: true, put: false };
  if (k < 0.84) return { x: b[0], y: high + (b[1] - high) * s(0.66, 0.84), held: true, put: false };
  return { x: b[0], y: b[1] + (high - b[1]) * s(0.84, 1), held: false, put: true };
}

/** 사람 꼴(머리 + 몸 + 다리). 바닥 y = 0, 키 h */
export function personG(h: number, color: number): THREE.BufferGeometry[] {
  return [paint(ball(h * 0.11, 0, h * 0.89, 0, 16), 0xe6b98e), paint(coneY(h * 0.1, h * 0.13, h * 0.36, 0, h * 0.6, 0, 16), color), paint(cylY(h * 0.05, h * 0.44, 0, h * 0.22, h * 0.06, 10), COL.navy), paint(cylY(h * 0.05, h * 0.44, 0, h * 0.22, -h * 0.06, 10), COL.navy)];
}

/** 집 꼴. 바닥 y = 0, 너비 w */
export function houseG(w: number, wall: number, roof: number): THREE.BufferGeometry[] {
  return [
    paint(box(w, w * 0.62, w * 0.8, 0, w * 0.31, 0), wall),
    paint(extrude([[-w * 0.6, 0], [w * 0.6, 0], [0, w * 0.42]], w * 0.92).translate(0, w * 0.62, 0), roof),
    paint(box(w * 0.2, w * 0.36, 0.006, -w * 0.18, w * 0.18, w * 0.402), COL.woodDark),
    paint(box(w * 0.22, w * 0.2, 0.006, w * 0.22, w * 0.36, w * 0.402), 0xbfdcea)
  ];
}

/** 공장 꼴(톱니 지붕). 바닥 y = 0, 너비 w */
export function factoryG(w: number, wall: number, roof: number): THREE.BufferGeometry[] {
  const out = [paint(box(w, w * 0.45, w * 0.7, 0, w * 0.225, 0), wall), paint(box(w * 0.24, w * 0.3, 0.006, w * 0.26, w * 0.15, w * 0.352), COL.dark)];
  for (let i = 0; i < 3; i++) out.push(paint(extrude([[0, 0], [w / 3, 0], [0, w * 0.2]], w * 0.7).translate(-w / 2 + (i * w) / 3, w * 0.45, 0), roof));
  for (let i = 0; i < 2; i++) out.push(paint(box(w * 0.18, w * 0.13, 0.006, -w * 0.32 + i * w * 0.26, w * 0.26, w * 0.352), 0xbfdcea));
  return out;
}

/** 두 가닥 전선(나란히 dz 만큼 떨어짐) */
export function pairG(pts: readonly V3[], dz: number, r: number, a: number, b: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const [s, col] of [[1, a], [-1, b]] as const)
    for (let i = 1; i < pts.length; i++) {
      const p: V3 = [pts[i - 1]![0], pts[i - 1]![1], pts[i - 1]![2] + (s * dz) / 2];
      const q: V3 = [pts[i]![0], pts[i]![1], pts[i]![2] + (s * dz) / 2];
      out.push(paint(rodG(p, q, r, 10), col), paint(ball(r, ...q, 10), col));
    }
  return out;
}

/**
 * 아래로 지나가는 길(제자리에서 달리는 모습을 보일 때). 윗면이 y = 0, x 방향 길이 w · 깊이 d. go(dist) = 차가 +x 로 간 거리(길은 −x 로 흐른다)
 */
export class Road {
  readonly mesh: THREE.Mesh;
  private tex: THREE.CanvasTexture;
  private cell: number;
  constructor(parent: THREE.Object3D, w: number, d: number, kind: 'road' | 'rail' | 'grid', gap = 0.2) {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 256;
    const g = cv.getContext('2d')!;
    this.cell = kind === 'road' ? 0.5 : kind === 'rail' ? 0.12 : 0.3;
    if (kind === 'road') {
      g.fillStyle = '#4b535c';
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#e9edf0';
      g.fillRect(0, 10, 256, 8);
      g.fillRect(0, 238, 256, 8);
      g.fillStyle = '#ffd35a';
      g.fillRect(40, 122, 140, 12);
    } else if (kind === 'rail') {
      g.fillStyle = '#b9b2a6';
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#6d5a48';
      const k = Math.min(1, (gap * 1.5) / d);
      g.fillRect(70, 128 - 128 * k, 90, 256 * k);
    } else {
      g.fillStyle = '#cfe6dc';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#5f9c86';
      g.lineWidth = 10;
      g.strokeRect(0, 0, 256, 256);
    }
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping;
    this.tex.repeat.set(w / this.cell, kind === 'grid' ? d / this.cell : 1);
    this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.9 }));
    this.mesh.receiveShadow = true;
    parent.add(this.mesh);
  }
  /** x 로 간 거리, (바닥 눈금이면) 안쪽 −z 로 간 거리 */
  go(x: number, z = 0): void {
    this.tex.offset.set((x / this.cell) % 1, (z / this.cell) % 1);
  }
}
