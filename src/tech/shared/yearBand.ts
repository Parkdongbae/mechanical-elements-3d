// 바닥 연도 띠·주제 띠와 전시대 사이 「그래서 → 다음」 바닥 화살표(docs/tech-museum-prd.md 1절 — 관의 방은 서쪽에서 동쪽으로 시간이 흐른다).
// 쓰는 법(관 build 안에서, 움직이지 않으므로 statics 묶음에 넣어 mergeStatic 해도 된다):
//   statics.add(yearBand({ x: -8, length: 10, year: '1840', text: '모스가 특허를 받았어요', color: COLOR, bright: kit.bright }));
//       → x = −8 자리에 방을 가로지르는(z 방향) 띠. 서쪽에서 동쪽(+x)을 보며 걸을 때 글이 바로 읽힌다
//   statics.add(yearBand({ x: 4, length: 10, text: '소리를 싣다', color, bright }));   // 연도 없는 주제 띠
//   statics.add(floorArrow([-6, 0], [-2, 0], { color, bright, label: '그래서 → 다음' }));   // 바닥 화살표(from → to, 평면 좌표)
// 띠는 바닥(y = 0.012)에 눕힌 판 하나(그리기 호출 1), 화살표는 판 하나 + 글이 있으면 하나 더.
// 띠 글은 관 data.ts 에서 가져온다(여기에는 글을 두지 않는다 — 화살표 기본 글 「그래서 → 다음」 만).

import * as THREE from 'three';
import { FONT, css } from '../../musk/kit/text';

const FLOOR_Y = 0.012;

export interface YearBandOpts {
  /** 띠 가운데 자리 */
  x?: number;
  z?: number;
  /** 띠 길이 m(방 너비만큼) */
  length: number;
  /** 띠 폭 m(기본 0.9) */
  width?: number;
  /** 큰 연도(없으면 주제 띠) */
  year?: string;
  /** 연도 옆 글(한 줄) */
  text: string;
  color: number;
  bright: boolean;
  /** 띠가 뻗는 방향(기본 'z' — 시간이 x 로 흐르는 방을 가로지른다) */
  along?: 'x' | 'z';
  /** 'z' 띠에서 글 위쪽이 가리키는 방향(기본 +x = 동쪽, 서쪽에서 걸어오며 읽음) */
  facing?: 1 | -1;
}

function floorMat(tex: THREE.Texture, bright: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  if (!bright) {
    m.emissive.set(0xffffff);
    m.emissiveMap = tex;
    m.emissiveIntensity = 0.35;
  }
  return m;
}

/** 바닥 연도 띠(또는 연도 없는 주제 띠) */
export function yearBand(o: YearBandOpts): THREE.Mesh {
  const L = o.length;
  const Wd = o.width ?? 0.9;
  const px = 256; // 1 m = 256 px(가로는 2048 을 넘지 않게 줄인다)
  const cw = Math.min(4096, Math.round(L * px));
  const ch = Math.round((cw / L) * Wd);
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const g = c.getContext('2d')!;
  const col = css(o.color);
  // 바탕: 주제색 엷게 + 가장자리 두 줄
  g.fillStyle = o.bright ? 'rgba(255,250,238,0.78)' : 'rgba(18,15,10,0.72)';
  g.fillRect(0, 0, cw, ch);
  g.fillStyle = col;
  g.fillRect(0, 0, cw, ch * 0.06);
  g.fillRect(0, ch * 0.94, cw, ch * 0.06);
  g.textBaseline = 'middle';
  const ink = o.bright ? '#2a2112' : '#f6ecd4';
  const yearPx = ch * 0.56;
  let x = ch * 0.5;
  if (o.year) {
    g.font = `900 ${yearPx}px ${FONT}`;
    g.fillStyle = col;
    g.fillText(o.year, x, ch * 0.53);
    x += g.measureText(o.year).width + ch * 0.4;
    g.fillStyle = col;
    g.fillRect(x - ch * 0.22, ch * 0.25, ch * 0.05, ch * 0.5);
  }
  let size = ch * 0.34;
  g.font = `800 ${size}px ${FONT}`;
  const room = cw - x - ch * 0.4;
  const w = g.measureText(o.text).width;
  if (w > room) {
    size *= room / w;
    g.font = `800 ${size}px ${FONT}`;
  }
  g.fillStyle = ink;
  g.fillText(o.text, x, ch * 0.52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(L, Wd), floorMat(tex, o.bright));
  m.rotation.x = -Math.PI / 2;
  // 판의 글 가로(+u)는 판의 +x. 'z' 띠: 판을 돌려 글이 z 로 뻗고 글 위쪽이 facing(+x) 쪽
  if ((o.along ?? 'z') === 'z') m.rotation.z = (o.facing ?? 1) === 1 ? -Math.PI / 2 : Math.PI / 2;
  m.position.set(o.x ?? 0, FLOOR_Y, o.z ?? 0);
  m.receiveShadow = true;
  m.userData.noAO = true;
  m.name = 'tech:yearband';
  return m;
}

export interface FloorArrowOpts {
  color: number;
  bright: boolean;
  /** 화살표 옆 글(기본 「그래서 → 다음」, '' 이면 글 없음) */
  label?: string;
  /** 화살표 폭 m(기본 0.36) */
  width?: number;
}

/** 전시대 사이 바닥 화살표(from → to, 평면 좌표 [x, z]) */
export function floorArrow(from: [number, number], to: [number, number], o: FloorArrowOpts): THREE.Group {
  const g = new THREE.Group();
  g.name = 'tech:arrow';
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return g;
  const w = o.width ?? 0.36;
  const head = Math.min(len * 0.4, w * 1.4);
  // 모양: +x 로 뻗는 화살표(꼬리 0 → 머리 len), 가운데 y = 0
  const s = new THREE.Shape();
  s.moveTo(0, -w * 0.22);
  s.lineTo(len - head, -w * 0.22);
  s.lineTo(len - head, -w * 0.5);
  s.lineTo(len, 0);
  s.lineTo(len - head, w * 0.5);
  s.lineTo(len - head, w * 0.22);
  s.lineTo(0, w * 0.22);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s);
  geo.rotateX(-Math.PI / 2); // 모양 y → −z
  const mat = new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.5, metalness: 0.2, transparent: true, opacity: o.bright ? 0.85 : 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  if (!o.bright) {
    mat.emissive.set(o.color);
    mat.emissiveIntensity = 0.6;
  }
  const arrow = new THREE.Mesh(geo, mat);
  arrow.userData.noAO = true;
  g.add(arrow);
  const label = o.label ?? '그래서 → 다음';
  if (label) {
    const c = document.createElement('canvas');
    const g2 = c.getContext('2d')!;
    const size = 64;
    g2.font = `800 ${size}px ${FONT}`;
    c.width = Math.ceil(g2.measureText(label).width + 24);
    c.height = Math.ceil(size * 1.3);
    g2.font = `800 ${size}px ${FONT}`;
    g2.textBaseline = 'middle';
    g2.fillStyle = o.bright ? '#2a2112' : '#f6ecd4';
    g2.fillText(label, 12, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const th = w * 0.55;
    const tw = (th * c.width) / c.height;
    const k = Math.min(1, (len - head - 0.05) / tw);
    const t = new THREE.Mesh(new THREE.PlaneGeometry(tw * k, th * k), floorMat(tex, o.bright));
    t.rotation.x = -Math.PI / 2;
    // 화살표 옆(오른쪽 = 모양 −y = +z 쪽)에 꼬리부터
    t.position.set((tw * k) / 2 + 0.04, 0.001, w * 0.5 + (th * k) / 2 + 0.04);
    t.userData.noAO = true;
    g.add(t);
  }
  g.position.set(from[0], FLOOR_Y + 0.002, from[1]);
  g.rotation.y = -Math.atan2(dz, dx);
  return g;
}
