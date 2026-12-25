// 첫째 구역(a/) 전시대 둘이 함께 쓰는 작은 도우미: 지오메트리 놓기·합치기, 불꽃·토기 꼴, 구역 재질.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { world, type Ctx, type Frame } from '../common';

/** 지오메트리를 옮기고 돌리고 늘려 돌려준다(합치기 전 준비) */
export function put(geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  geo.applyMatrix4(m);
  return geo;
}

/** 지오메트리 여럿을 하나로(색인 있는 것과 없는 것이 섞여도 됨) */
export function join(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
    return n;
  });
  const out = mergeGeometries(flat, false)!;
  flat.forEach((g) => g.dispose());
  return out;
}

/** 밑이 원점인 원뿔(키울 때 밑을 지킨다) */
export function cone(r: number, h: number, seg = 8): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(r, h, seg);
  g.translate(0, h / 2, 0);
  return g;
}

/** 불꽃: 가운데 한 개 + 둘레 n 개(밑이 원점) */
export function flameGeo(rad: number, n: number, h: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [put(cone(rad * 0.55 + 0.02, h * 1.25, 7), 0, 0, 0)];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    list.push(put(cone(0.032, h * (0.7 + 0.25 * ((i * 7) % 3) * 0.5), 6), Math.cos(a) * rad, 0, Math.sin(a) * rad, Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18));
  }
  return join(list);
}

/** 빗살무늬 토기 꼴(밑이 뾰족하고 아가리가 벌어진 항아리, 밑이 원점) */
export function potGeo(s = 1): THREE.BufferGeometry {
  const pts = [
    [0.0, 0.0],
    [0.02, 0.006],
    [0.05, 0.04],
    [0.078, 0.095],
    [0.084, 0.135],
    [0.07, 0.17],
    [0.074, 0.19],
    [0.064, 0.19],
    [0.058, 0.17],
    [0.0, 0.14]
  ].map(([a, b]) => new THREE.Vector2(a! * s, b! * s));
  return new THREE.LatheGeometry(pts, 18);
}

/** 이 구역 전용 재질(이름 cg:a:) */
export function aMats(c: Ctx) {
  const std = (color: number, metal: number, rough: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, ...extra });
  const P = c.P;
  return {
    flake: P.get('cg:a:flake', () => std(0xc9c0aa, 0, 0.8)),
    polished: P.get('cg:a:polished', () => std(0xa9b4b0, 0.05, 0.35)),
    ground: P.get('cg:a:ground', () => std(c.bright ? 0x7a5a38 : 0x5e4429, 0, 1)),
    ash: P.get('cg:a:ash', () => std(0x2c2926, 0, 1)),
    grass: P.get('cg:a:grass', () => std(c.bright ? 0x7b9a54 : 0x4d6a38, 0, 0.95)),
    tilled: P.get('cg:a:tilled', () => std(0x5e4129, 0, 1)),
    road: P.get('cg:a:road', () => std(0xc8aa7a, 0, 1)),
    trunk: P.get('cg:a:trunk', () => std(0x5a3d22, 0, 0.9)),
    fur: P.get('cg:a:fur', () => std(0x946a42, 0, 0.9)),
    steamM: () => new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, roughness: 1, depthWrite: false })
  };
}

/** 모형 전체가 창 왼쪽에 오도록 가운데를 옆으로 민 시점(오른쪽은 조작 창이 덮는다) */
export function wideView(f: Frame, dist: number, h: number, ty: number, shift: number): { pos: [number, number, number]; target: [number, number, number] } {
  return { pos: world(f, [shift, h, dist]), target: world(f, [shift, ty, 0]) };
}
