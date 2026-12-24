// 전신관 C 구역 전용 도우미 — 속이 빈 통·꼰 가닥·바닷빛 재질. 화면 글은 두지 않는다(글은 ../data.ts 와 ./text.ts).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ctx } from '../common';

/** 속이 빈 통(축 = x, 가운데가 원점). 바깥 반지름 ro, 안쪽 ri, 길이 len */
export function tubeGeo(ri: number, ro: number, len: number, seg = 28): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, ro, 0, Math.PI * 2, false);
  const h = new THREE.Path();
  h.absarc(0, 0, ri, 0, Math.PI * 2, true);
  s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: seg });
  g.translate(0, 0, -len / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

/** 꼰 가닥(축 = x): 둘레에 n 가닥, 겹이 비틀려 보이게 조금 기울인다 */
export function strandsGeo(n: number, ringR: number, r: number, len: number, lay = 0.12): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const g = new THREE.CylinderGeometry(r, r, len, 8, 1);
    g.rotateZ(Math.PI / 2); // 축 = x
    g.rotateX(lay); // 꼰 자국
    g.translate(0, Math.cos(a) * ringR, Math.sin(a) * ringR);
    list.push(g.toNonIndexed());
  }
  return mergeGeometries(list, false)!;
}

/** 서로 다른 지오메트리를 한 덩이로(색 칸 vertex color 를 줄 수 있다) */
export function mergeColored(parts: { geo: THREE.BufferGeometry; color: number }[]): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
    const col = new THREE.Color(p.color);
    const n = g.attributes.position!.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = col.r;
      a[i * 3 + 1] = col.g;
      a[i * 3 + 2] = col.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    list.push(g);
  }
  return mergeGeometries(list, false)!;
}

/** 바닷빛 재질 모음 */
export function seaMats(c: Ctx) {
  const b = c.bright;
  return {
    hempTar: c.P.get('tgc:hempTar', () => new THREE.MeshStandardMaterial({ color: b ? 0x4a3d2c : 0x3a2f22, roughness: 0.95, metalness: 0 })),
    guttaVC: c.P.get('tgc:guttaVC', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05 })),
    coreVC: c.P.get('tgc:coreVC', () => new THREE.MeshStandardMaterial({ color: 0xc87a45, metalness: 0.9, roughness: 0.3 })),
    ironWire: c.P.get('tgc:ironWire', () => new THREE.MeshStandardMaterial({ color: b ? 0x7b7e82 : 0x676a6e, metalness: 0.8, roughness: 0.38 })),
    rubberWall: c.P.get('tgc:rubberWall', () => new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.75, transparent: true, opacity: 0.62, depthWrite: false })),
    guttaWall: c.P.get('tgc:guttaWall', () => new THREE.MeshStandardMaterial({ color: 0x6a4428, roughness: 0.5, transparent: true, opacity: 0.62, depthWrite: false })),
    water: c.P.get('tgc:water', () => new THREE.MeshStandardMaterial({ color: b ? 0x3f8fb0 : 0x1f6a8a, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.36, depthWrite: false })),
    glass: c.P.get('tgc:glass', () => new THREE.MeshStandardMaterial({ color: 0xbfe0ea, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })),
    deepFloor: c.P.get('tgc:deepFloor', () => new THREE.MeshStandardMaterial({ color: b ? 0x2c627c : 0x0d2634, roughness: 0.4, metalness: 0.15 })),
    deepEdge: c.P.get('tgc:deepEdge', () => new THREE.MeshStandardMaterial({ color: b ? 0x4e8ea8 : 0x1b4a63, roughness: 0.5, metalness: 0.1 })),
    navy: c.P.get('tgc:navy', () => new THREE.MeshStandardMaterial({ color: b ? 0x3e5568 : 0x1a2b3a, roughness: 0.55, metalness: 0.2 })),
    hullDark: c.P.get('tgc:hullDark', () => new THREE.MeshStandardMaterial({ color: 0x23282d, roughness: 0.55, metalness: 0.3 })),
    hullRed: c.P.get('tgc:hullRed', () => new THREE.MeshStandardMaterial({ color: 0x8a2f26, roughness: 0.6, metalness: 0.1 })),
    chimney: c.P.get('tgc:chimney', () => new THREE.MeshStandardMaterial({ color: 0xd8c9a5, roughness: 0.6, metalness: 0.1 })),
    rope: c.P.get('tgc:rope', () => new THREE.MeshStandardMaterial({ color: 0xb59a68, roughness: 0.95, metalness: 0 })),
    cableBlack: c.P.get('tgc:cableBlack', () => new THREE.MeshStandardMaterial({ color: 0x25211c, roughness: 0.8, metalness: 0.1 })),
    sand: c.P.get('tgc:sand', () => new THREE.MeshStandardMaterial({ color: b ? 0xb59a6a : 0x6a5a3c, roughness: 0.9 }))
  };
}

export type SeaMats = ReturnType<typeof seaMats>;

/** 가운데 [x,z] 를 둘러싼 상자 충돌을 만든다(받침 없는 전시물용) */
export function solid(c: Ctx, x: number, z: number, hw: number, hd: number): void {
  c.kit.collider.addBox(x, z, hw, hd);
}

/** 두 점을 잇는 가는 막대를 움직인다(빛줄기용 — 길이 1 짜리 원기둥을 늘려 쓴다) */
export function placeBeam(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.0001, d.length());
  m.position.copy(a).addScaledVector(d, 0.5);
  m.scale.set(1, len, 1);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}

/** 부드럽게 0→1 */
export const sstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 둥근 점 모양(점 구름이 네모로 보이지 않게) */
let dotTex: THREE.CanvasTexture | null = null;
export function dotTexture(): THREE.CanvasTexture {
  if (dotTex) return dotTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.7, 'rgba(255,255,255,0.9)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(cv);
  return dotTex;
}
