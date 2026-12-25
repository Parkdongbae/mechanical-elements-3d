// 셋째·넷째 구역 작업자 도우미(c/·d/ 전시대가 함께 쓴다) — 화면 글은 없다.
//   Frame: 자리(slot) 가운데·yaw 로 「전시대 안쪽 좌표」(x 오른쪽, z 보는 사람 쪽)를 방 좌표로 바꾼다.
//   bake: 방 좌표에 놓인 묶음의 메시를 정적 묶음(c.statics)으로 옮긴다(주인이 재질별로 합친다).
//   Sheet: 캔버스 하나를 여러 판에 나눠 붙인 한 메시(그리기 호출 1, 조명을 받지 않음).
//   Queue: 시범 보기처럼 시간 차례로 부르는 일.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ctx } from '../common';
import type { Slot } from '../zone';

export class Frame {
  readonly X: number;
  readonly Z: number;
  readonly yaw: number;
  readonly fx: number;
  readonly fz: number;
  constructor(s: Slot) {
    this.X = s.pos[0];
    this.Z = s.pos[1];
    this.yaw = s.yaw;
    this.fx = Math.sin(s.yaw);
    this.fz = Math.cos(s.yaw);
  }
  /** 안쪽 좌표 → 방 좌표 */
  w(lx: number, ly: number, lz: number): [number, number, number] {
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    return [this.X + lx * c + lz * s, ly, this.Z - lx * s + lz * c];
  }
  /** 자리 가운데에 놓고 yaw 로 돌린 빈 묶음 */
  group(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(this.X, 0, this.Z);
    g.rotation.y = this.yaw;
    return g;
  }
}

/** g(방 좌표에 놓인 묶음, 부모 없음)의 메시를 모두 c.statics 로 옮긴다 */
export function bake(c: Ctx, g: THREE.Object3D): void {
  g.updateMatrixWorld(true);
  const list: THREE.Mesh[] = [];
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh);
  });
  for (const m of list) {
    const mw = m.matrixWorld.clone();
    m.removeFromParent();
    m.matrix.copy(mw);
    mw.decompose(m.position, m.quaternion, m.scale);
    c.statics.add(m);
  }
}

/** 상자 메시 하나 */
export function box(mat: THREE.Material, size: [number, number, number], pos: [number, number, number], rot: [number, number, number] = [0, 0, 0]): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  return m;
}

/** 원기둥 메시 하나 */
export function cyl(mat: THREE.Material, r: number, h: number, pos: [number, number, number], seg = 16): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.position.set(...pos);
  return m;
}

export interface SheetPanel {
  /** 캔버스 안 자리 [x, y, w, h](px) */
  px: [number, number, number, number];
  /** 판 크기 [너비, 높이](m) */
  size: [number, number];
  /** 판 가운데(묶음 좌표) */
  pos: [number, number, number];
  /** 앞으로 숙임(rad, 양수면 윗변이 뒤로) */
  tilt?: number;
  /** 바닥에 눕힘(앞면이 위를 봄) */
  flat?: boolean;
}

/** 캔버스 하나를 여러 판에 나눠 붙인 한 메시(앞면 +z, flat 이면 위). redraw 로 다시 그린다 */
export class Sheet {
  readonly g: CanvasRenderingContext2D;
  readonly tex: THREE.CanvasTexture;
  readonly mesh: THREE.Mesh;
  constructor(
    readonly pw: number,
    readonly ph: number,
    readonly panels: SheetPanel[]
  ) {
    const cv = document.createElement('canvas');
    cv.width = pw;
    cv.height = ph;
    this.g = cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    const geos = panels.map((p) => {
      const geo = new THREE.PlaneGeometry(p.size[0], p.size[1]);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      const [x, y, w, h] = p.px;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (x + uv.getX(k) * w) / pw, 1 - (y + (1 - uv.getY(k)) * h) / ph);
      if (p.flat) geo.rotateX(-Math.PI / 2);
      else if (p.tilt) geo.rotateX(-p.tilt);
      geo.translate(...p.pos);
      return geo;
    });
    const merged = geos.length > 1 ? mergeGeometries(geos, false)! : geos[0]!;
    this.mesh = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
  }
  redraw(f: (g: CanvasRenderingContext2D) => void): void {
    this.g.clearRect(0, 0, this.pw, this.ph);
    f(this.g);
    this.tex.needsUpdate = true;
  }
  /** 맞은 자리(uv)가 몇 번째 판인지 */
  panelAt(uv: THREE.Vector2 | undefined): number {
    if (!uv) return -1;
    const px = uv.x * this.pw;
    const py = (1 - uv.y) * this.ph;
    return this.panels.findIndex((p) => px >= p.px[0] && px <= p.px[0] + p.px[2] && py >= p.px[1] && py <= p.px[1] + p.px[3]);
  }
  dispose(): void {
    this.tex.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/** 시간 차례로 일 부르기(시범 보기) */
export class Queue {
  private q: { at: number; f: () => void }[] = [];
  private t = 0;
  private end = 0;
  add(delay: number, f: () => void): this {
    this.end = Math.max(this.end, this.t) + delay;
    this.q.push({ at: this.end, f });
    return this;
  }
  get busy(): boolean {
    return this.q.length > 0;
  }
  clear(): void {
    this.q.length = 0;
    this.end = this.t;
  }
  update(dt: number): void {
    this.t += dt;
    while (this.q.length && this.q[0]!.at <= this.t) this.q.shift()!.f();
  }
}

export const hex = (c: number, a = 1): string => {
  const r = (c >> 16) & 255;
  const g = (c >> 8) & 255;
  const b = c & 255;
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
};

/** 캔버스에 글 감싸 쓰기(낱말 단위, 넘치면 글자 단위). 쓴 줄 수 */
export function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines = 9): number {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  const push = (w: string): void => {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width <= maxW || !cur) {
      if (g.measureText(t).width > maxW) {
        // 한 낱말이 너무 길면 글자로 자른다
        let part = '';
        for (const ch of t) {
          if (g.measureText(part + ch).width > maxW && part) {
            lines.push(part);
            part = ch;
          } else part += ch;
        }
        cur = part;
      } else cur = t;
    } else {
      lines.push(cur);
      cur = '';
      push(w);
    }
  };
  for (const w of words) push(w);
  if (cur) lines.push(cur);
  const out = lines.slice(0, maxLines);
  if (lines.length > maxLines) out[maxLines - 1] = out[maxLines - 1]!.slice(0, -1) + '…';
  out.forEach((l, i) => g.fillText(l, x, y + i * lh));
  return out.length;
}
