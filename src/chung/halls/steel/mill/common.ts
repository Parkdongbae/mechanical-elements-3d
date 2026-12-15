// mill 구역 도우미: 이름표 묶음(그리기 호출 1), 지시선, 캔버스 텍스처, 버리기.
// (조선관 common.ts 의 tagSheet 와 같은 방식 — 다른 관 파일을 가져다 쓰지 않으려고 이 폴더에 둔다)

import * as THREE from 'three';
import { FONT, css, roundRect } from '../../../../musk/kit/text';

export interface TagItem {
  text: string;
  pos: [number, number, number];
  yaw?: number;
  color?: number;
  /** 작은 글(둘째 줄) */
  sub?: string;
}

/** 여러 이름표를 한 텍스처로. 판은 +z 를 본다(yaw 로 돌림) */
export function tagSheet(items: TagItem[], h: number, accent: number): THREE.Mesh {
  const px = 56;
  const subPx = 40;
  const cv = document.createElement('canvas');
  const g0 = cv.getContext('2d')!;
  const widths = items.map((it) => {
    g0.font = `800 ${px}px ${FONT}`;
    let w = g0.measureText(it.text).width;
    if (it.sub) {
      g0.font = `700 ${subPx}px ${FONT}`;
      w = Math.max(w, g0.measureText(it.sub).width);
    }
    return Math.ceil(w) + 52;
  });
  const rowH = (it: TagItem): number => (it.sub ? px + subPx + 40 : px + 30);
  const W = 2048;
  const place: { x: number; y: number; w: number; h: number }[] = [];
  let x = 0;
  let y = 0;
  let lineH = 0;
  items.forEach((it, i) => {
    const w = widths[i]!;
    const hh = rowH(it);
    if (x + w > W) {
      x = 0;
      y += lineH + 4;
      lineH = 0;
    }
    place.push({ x, y, w, h: hh });
    x += w + 4;
    lineH = Math.max(lineH, hh);
  });
  const Hc = 1 << Math.ceil(Math.log2(y + lineH + 4));
  cv.width = W;
  cv.height = Hc;
  const g = cv.getContext('2d')!;
  items.forEach((it, i) => {
    const p = place[i]!;
    g.fillStyle = 'rgba(10,12,16,0.9)';
    roundRect(g, p.x, p.y, p.w, p.h, 16);
    g.fill();
    g.fillStyle = css(it.color ?? accent);
    g.fillRect(p.x, p.y + 10, 7, p.h - 20);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.font = `800 ${px}px ${FONT}`;
    if (it.sub) {
      g.fillText(it.text, p.x + 26, p.y + 14 + px / 2);
      g.font = `700 ${subPx}px ${FONT}`;
      g.fillStyle = '#ffcf8a';
      g.fillText(it.sub, p.x + 26, p.y + 22 + px + subPx / 2);
    } else g.fillText(it.text, p.x + 26, p.y + p.h / 2 + 2);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const geos: THREE.BufferGeometry[] = [];
  items.forEach((it, i) => {
    const p = place[i]!;
    const hh = h * (p.h / (px + 30));
    const ww = (hh * p.w) / p.h;
    const geo = new THREE.PlaneGeometry(ww, hh);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.x + uv.getX(k) * p.w) / W, 1 - (p.y + (1 - uv.getY(k)) * p.h) / Hc);
    if (it.yaw) geo.rotateY(it.yaw);
    geo.translate(...it.pos);
    geos.push(geo);
  });
  const merged = mergeIndexed(geos);
  const m = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 3;
  m.userData.noReflect = true;
  return m;
}

function mergeIndexed(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let n = 0;
  let ni = 0;
  for (const g of list) {
    n += g.attributes.position!.count;
    ni += g.index!.count;
  }
  const pos = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const nor = new Float32Array(n * 3);
  const idx = new Uint32Array(ni);
  let o = 0;
  let oi = 0;
  for (const g of list) {
    const c = g.attributes.position!.count;
    pos.set(g.attributes.position!.array as Float32Array, o * 3);
    uv.set(g.attributes.uv!.array as Float32Array, o * 2);
    nor.set(g.attributes.normal!.array as Float32Array, o * 3);
    const gi = g.index!.array;
    for (let k = 0; k < gi.length; k++) idx[oi + k] = gi[k]! + o;
    o += c;
    oi += gi.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** 지시선 묶음(선분 쌍) */
export function leaders(pairs: [THREE.Vector3, THREE.Vector3][], color = 0xffffff, opacity = 0.75): THREE.LineSegments {
  const pos = new Float32Array(pairs.length * 6);
  pairs.forEach(([a, b], i) => {
    pos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  l.renderOrder = 3;
  return l;
}

/** 캔버스 텍스처 하나 */
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d')!;
  draw(g);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 버리기(체험 중 따로 만든 것) */
export function disposeTree(o: THREE.Object3D): void {
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material;
    if (mat) (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose());
  });
  o.removeFromParent();
}

export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const smooth = (k: number): number => {
  const c = clamp(k, 0, 1);
  return c * c * (3 - 2 * c);
};

/** 사람 인형(크기 비교용, 원점 = 발) */
export function person(mat: THREE.Material, h = 1.7): THREE.Group {
  const g = new THREE.Group();
  const s = h / 1.7;
  const add = (geo: THREE.BufferGeometry, x: number, y: number): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x * s, y * s, 0);
    g.add(m);
  };
  add(new THREE.SphereGeometry(0.11 * s, 12, 10), 0, 1.58);
  add(new THREE.CapsuleGeometry(0.17 * s, 0.42 * s, 4, 10), 0, 1.13);
  add(new THREE.CapsuleGeometry(0.075 * s, 0.7 * s, 4, 8), -0.09, 0.42);
  add(new THREE.CapsuleGeometry(0.075 * s, 0.7 * s, 4, 8), 0.09, 0.42);
  add(new THREE.CapsuleGeometry(0.05 * s, 0.55 * s, 4, 8), -0.24, 1.08);
  add(new THREE.CapsuleGeometry(0.05 * s, 0.55 * s, 4, 8), 0.24, 1.08);
  return g;
}
