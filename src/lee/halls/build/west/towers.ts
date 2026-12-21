// 건설관 건물 모형 셋(주인): 페트로나스 트윈 타워 · 타이베이 101 · 부르즈 할리파 — 실제 높이(값 표 B207·B205·B201)를 80분의 1 로 줄인 모양.
// 겉모습만(층수·세부 치수는 값 표에 없어 쓰지 않는다): 꼴은 실물 비례로 단순화했다. build-heights(주인)와 build-now-merdeka(tall/)가 같은 모형을 쓴다.
// 모든 모형은 바닥(y = 0)에서 시작하고 가운데가 x·z 원점이다. 재질은 c.M 의 것(합치기 쉽게 재질 수를 줄였다).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ctx } from '../common';

/** 줄인 비율(80분의 1) */
export const SCALE = 1 / 80;
/** 건축 높이(m, 값 표) */
export const REAL_H = { petronas: 451.9, taipei: 508, burj: 828, merdeka: 678.9 } as const;
/** 모형 높이(m) */
export const TOWER_H = {
  petronas: REAL_H.petronas * SCALE,
  taipei: REAL_H.taipei * SCALE,
  burj: REAL_H.burj * SCALE,
  merdeka: REAL_H.merdeka * SCALE
} as const;
/** 사람 인형 키(어른 키를 같은 비율로 줄인 값) */
export const PERSON_H = 1.7 * SCALE;

type Parts = { geo: THREE.BufferGeometry; mat: THREE.Material }[];

function at(g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0): THREE.BufferGeometry {
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}
const box = (w: number, h: number, d: number, x: number, y0: number, z: number, ry = 0): THREE.BufferGeometry => at(new THREE.BoxGeometry(w, h, d), x, y0 + h / 2, z, ry);
const cyl = (rt: number, rb: number, h: number, x: number, y0: number, z: number, seg = 16, ry = 0): THREE.BufferGeometry => at(new THREE.CylinderGeometry(rt, rb, h, seg), x, y0 + h / 2, z, ry);

/** 같은 재질끼리 합쳐 메시 묶음(그룹)으로 */
function pack(parts: Parts): THREE.Group {
  const out = new THREE.Group();
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const arr = byMat.get(p.mat) ?? [];
    arr.push(g);
    byMat.set(p.mat, arr);
  }
  for (const [mat, list] of byMat) {
    const merged = mergeGeometries(list, false);
    if (merged) out.add(new THREE.Mesh(merged, mat));
  }
  return out;
}

/** 부르즈 할리파: 세 갈래(Y자) 평면, 위로 갈수록 날개가 하나씩 줄어드는 단, 끝에 가는 첨탑 */
export function makeBurj(c: Ctx): THREE.Group {
  const parts: Parts = [];
  const H = TOWER_H.burj;
  const bodyH = H * 0.58;
  const tiers = 9;
  let y = 0;
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1);
    const th = (bodyH / tiers) * (i === 0 ? 1.25 : 1) * (1 - 0.0 * k);
    const len = 0.46 - 0.34 * k; // 날개 길이(가운데에서 끝까지)
    const wid = 0.24 - 0.12 * k;
    for (let w = 0; w < 3; w++) {
      const a = (w * Math.PI * 2) / 3;
      // 날개: 가운데에서 len 만큼 뻗은 판(가운데 기준 len/2 지점)
      const geo = new THREE.BoxGeometry(len, th, wid);
      geo.translate(len / 2, th / 2, 0);
      geo.rotateY(-a);
      geo.translate(0, y + 0.0006 * w, 0);
      parts.push({ geo, mat: c.M.glassBlue });
    }
    parts.push({ geo: cyl(wid * 0.82, wid * 0.86, th + 0.002, 0, y, 0, 6), mat: c.M.glassBlue });
    // 단 위의 얇은 테(밝은 콘크리트)
    for (let w = 0; w < 3; w++) {
      const a = (w * Math.PI * 2) / 3;
      const rim = new THREE.BoxGeometry(len + 0.01, 0.012, wid + 0.012);
      rim.translate(len / 2, 0.006, 0);
      rim.rotateY(-a);
      rim.translate(0, y + th, 0);
      parts.push({ geo: rim, mat: c.M.concrete });
    }
    y += th;
  }
  // 윗부분(날개가 모두 접힌 가운데 기둥) + 첨탑
  const topH = H * 0.1;
  parts.push({ geo: cyl(0.075, 0.1, topH, 0, y, 0, 12), mat: c.M.glassBlue });
  const spireY = y + topH;
  parts.push({ geo: cyl(0.004, 0.05, H - spireY, 0, spireY, 0, 10), mat: c.M.steel });
  return pack(parts);
}

/** 페트로나스 트윈 타워: 두 탑(여덟 갈래 별꼴 평면, 위로 갈수록 줄어드는 단, 뾰족한 첨탑) + 가운데 이음 다리. 두 탑 가운데가 원점, 동쪽 탑 = +x */
export function makePetronas(c: Ctx): { group: THREE.Group; east: THREE.Group } {
  const H = TOWER_H.petronas;
  const sep = 0.72; // 두 탑 가운데 사이
  const mk = (): THREE.Group => {
    const parts: Parts = [];
    const stage = (side: number, y0: number, y1: number): void => {
      const h = y1 - y0;
      parts.push({ geo: box(side, h, side, 0, y0, 0), mat: c.M.steel });
      parts.push({ geo: box(side, h, side, 0, y0, 0, Math.PI / 4), mat: c.M.steel });
      parts.push({ geo: cyl(side * 0.62, side * 0.62, h * 0.999, 0, y0, 0, 20), mat: c.M.glassBlue });
    };
    stage(0.46, 0, H * 0.58);
    stage(0.38, H * 0.58, H * 0.7);
    stage(0.3, H * 0.7, H * 0.8);
    stage(0.22, H * 0.8, H * 0.87);
    parts.push({ geo: cyl(0.12, 0.14, H * 0.045, 0, H * 0.87, 0, 16), mat: c.M.steel });
    const pin0 = H * 0.915;
    parts.push({ geo: cyl(0.03, 0.11, H * 0.06, 0, pin0, 0, 12), mat: c.M.steel });
    parts.push({ geo: cyl(0.004, 0.03, H - pin0 - H * 0.06, 0, pin0 + H * 0.06, 0, 8), mat: c.M.steel });
    return pack(parts);
  };
  const group = new THREE.Group();
  const w = mk();
  w.position.x = -sep / 2;
  const east = mk();
  east.position.x = sep / 2;
  group.add(w, east);
  // 이음 다리(두 탑 사이, 높이 약 0.38 H)
  const by = H * 0.38;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(sep - 0.42, 0.06, 0.08), c.M.steel);
  bridge.position.set(0, by, 0);
  const bl = new THREE.Mesh(new THREE.BoxGeometry(0.02, by * 0.5, 0.02), c.M.steel);
  const l1 = bl.clone();
  l1.position.set(-0.07, by - 0.17, 0);
  l1.rotation.z = 0.3;
  const l2 = bl.clone();
  l2.position.set(0.07, by - 0.17, 0);
  l2.rotation.z = -0.3;
  group.add(bridge, l1, l2);
  return { group, east };
}

/** 타이베이 101: 아래가 좁고 위가 넓은 여덟 마디가 겹겹이 쌓인 탑 + 아래 받침 + 첨탑 */
export function makeTaipei(c: Ctx): THREE.Group {
  const parts: Parts = [];
  const H = TOWER_H.taipei;
  const podiumH = H * 0.07;
  parts.push({ geo: box(0.5, podiumH, 0.5, 0, 0, 0), mat: c.M.concrete });
  let y = podiumH;
  const segH = H * 0.0875; // 마디 여덟 개
  const rB = 0.27;
  const rT = 0.3;
  for (let i = 0; i < 8; i++) {
    const g = new THREE.CylinderGeometry(rT * 1.06, rB * 1.0, segH, 4);
    g.rotateY(Math.PI / 4);
    g.translate(0, y + segH / 2, 0);
    parts.push({ geo: g, mat: c.M.glassBlue });
    // 마디 사이 띠
    const band = new THREE.CylinderGeometry(rT * 1.08, rT * 1.08, 0.018, 4);
    band.rotateY(Math.PI / 4);
    band.translate(0, y + segH, 0);
    parts.push({ geo: band, mat: c.M.concrete });
    y += segH;
  }
  // 윗부분: 줄어드는 단 셋 + 첨탑
  const tops: [number, number][] = [
    [0.21, H * 0.05],
    [0.15, H * 0.045],
    [0.09, H * 0.04]
  ];
  for (const [r, h] of tops) {
    const g = new THREE.CylinderGeometry(r * 0.95, r, h, 4);
    g.rotateY(Math.PI / 4);
    g.translate(0, y + h / 2, 0);
    parts.push({ geo: g, mat: c.M.glassBlue });
    y += h;
  }
  parts.push({ geo: cyl(0.004, 0.035, H - y, 0, y, 0, 8), mat: c.M.steel });
  return pack(parts);
}
