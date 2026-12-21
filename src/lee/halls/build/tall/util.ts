// tall/ 구역 안에서만 쓰는 도우미: 전시대 틀(Disp), 3D 힘 화살표(Arrow3), 정점 색 상자 합치기(colorBoxes), 캔버스 글 여러 줄(para), 둥근 모서리 사각형(rr).
// 주인 파일(../common · ../ui)은 고치지 않고 여기서 덧붙인다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience } from '../../../../musk/types';
import { FONT } from '../../../../musk/kit/text';

export type V3 = [number, number, number];

/** 전시대 하나가 돌려주는 것 */
export interface Disp {
  object: THREE.Object3D;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

const SHAFT = (() => {
  const g = new THREE.CylinderGeometry(1, 1, 1, 10);
  g.translate(0, 0.5, 0);
  return g;
})();
const HEAD = (() => {
  const g = new THREE.ConeGeometry(1, 1, 14);
  g.translate(0, -0.5, 0);
  return g;
})();
SHAFT.userData.keep = true;
HEAD.userData.keep = true;

/** 3D 힘 화살표(굵은 막대 + 머리) — 꼬리 a 에서 벡터 v 만큼. 재질 하나(그리기 호출 둘) */
export class Arrow3 {
  readonly group = new THREE.Group();
  readonly mat: THREE.MeshBasicMaterial;
  private shaft: THREE.Mesh;
  private head: THREE.Mesh;
  private up = new THREE.Vector3(0, 1, 0);
  private tmp = new THREE.Vector3();
  constructor(
    color: number,
    private r = 0.03
  ) {
    this.mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    this.shaft = new THREE.Mesh(SHAFT.clone(), this.mat);
    this.head = new THREE.Mesh(HEAD.clone(), this.mat);
    this.shaft.renderOrder = this.head.renderOrder = 5;
    this.group.add(this.shaft, this.head);
  }
  set(a: V3, v: V3): void {
    this.tmp.set(v[0], v[1], v[2]);
    const len = this.tmp.length();
    if (len < 0.01) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    const hl = Math.min(len * 0.45, this.r * 4.2);
    const dir = this.tmp.normalize();
    this.group.position.set(a[0], a[1], a[2]);
    this.group.quaternion.setFromUnitVectors(this.up, dir);
    this.shaft.scale.set(this.r, Math.max(0.001, len - hl), this.r);
    this.head.scale.set(this.r * 2.4, hl, this.r * 2.4);
    this.head.position.set(0, len, 0);
  }
  show(on: boolean): void {
    this.group.visible = on;
  }
  color(c: number): void {
    this.mat.color.setHex(c);
  }
}

export interface CBox {
  /** 크기 */
  s: V3;
  /** 가운데 */
  p: V3;
  color: number;
  ry?: number;
  rz?: number;
  rx?: number;
  /** 원기둥(반지름 = s[0]/2, 높이 = s[1]) */
  cyl?: boolean;
}

/** 색 정점 상자·원기둥 모음을 한 도형으로(움직이는 모형 하나 = 그리기 호출 하나) */
export function colorBoxes(list: CBox[]): THREE.BufferGeometry {
  const geos = list.map((b) => {
    let g: THREE.BufferGeometry = b.cyl ? new THREE.CylinderGeometry(b.s[0] / 2, b.s[0] / 2, b.s[1], 18) : new THREE.BoxGeometry(...b.s);
    g = g.index ? g.toNonIndexed() : g;
    if (b.rx) g.rotateX(b.rx);
    if (b.rz) g.rotateZ(b.rz);
    if (b.ry) g.rotateY(b.ry);
    g.translate(...b.p);
    const c = new THREE.Color(b.color);
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    return g;
  });
  const out = mergeGeometries(geos, false)!;
  geos.forEach((g) => g.dispose());
  return out;
}

/** 정점 색 재질 */
export function vcMat(rough = 0.55, metal = 0.2): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal });
}

/** 여러 도형을 하나로(속성은 position·normal 만 남김) */
export function mergeList(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const gs = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    return n;
  });
  const out = mergeGeometries(gs, false)!;
  gs.forEach((g) => g.dispose());
  list.forEach((g) => g.dispose());
  return out;
}

/** 두 점 사이 막대 도형(월드 좌표 그대로) */
export function rodGeo(a: V3, b: V3, r: number, seg = 6): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  g.applyQuaternion(q);
  const m = va.clone().addScaledVector(d, 0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

/** 둥근 모서리 사각형 경로 */
export function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** 캔버스 글 여러 줄(너비에 맞춰 띄어쓰기에서 끊기). 다음 줄 y 를 돌려준다 */
export function para(g: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number, px: number, color: string, align: CanvasTextAlign = 'left', weight = 700, lh = 1.3): number {
  g.font = `${weight} ${px}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  let line = '';
  let yy = y;
  for (const w of s.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > maxW && line) {
      g.fillText(line, x, yy);
      yy += px * lh;
      line = w;
    } else line = t;
  }
  if (line) {
    g.fillText(line, x, yy);
    yy += px * lh;
  }
  return yy;
}

/** 결과·까닭 창(체험 층에 띄우는 작은 창) */
export function popup(layer: HTMLElement): HTMLElement {
  const pop = document.createElement('div');
  pop.style.cssText =
    'position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);width:min(460px,88vw);max-height:70vh;overflow:auto;padding:16px 18px;border-radius:16px;background:rgba(12,18,26,.95);color:#fff;font:600 15px/1.55 inherit;z-index:30;display:none;box-shadow:0 8px 30px rgba(0,0,0,.45);border:2px solid #5be07a;pointer-events:auto';
  pop.addEventListener('pointerdown', (e) => e.stopPropagation());
  layer.appendChild(pop);
  return pop;
}

/** 창 안 단추 */
export function popButton(row: HTMLElement, label: string, fn: () => void, primary = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.className = primary ? 'mk-btn mk-btn-primary' : 'mk-btn';
  b.addEventListener('click', fn);
  row.appendChild(b);
  return b;
}

/** 텍스처·도형·재질 버리기 */
export function disposeObj(o: THREE.Object3D): void {
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose();
    const mat = m.material;
    if (mat)
      (Array.isArray(mat) ? mat : [mat]).forEach((x) => {
        const mm = x as THREE.MeshBasicMaterial;
        mm.map?.dispose();
        x.dispose();
      });
  });
}

/** 전시 사이에 나누는 상태(체험 「초고층 올리기」가 열리면 크레인 팔을 남쪽으로 돌려 시야를 비운다) */
export const tallShared = { gameOpen: false };
