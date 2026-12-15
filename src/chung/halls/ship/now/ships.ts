// 배 모형 세 종류 — 1974년 유조선, LNG 운반선, 컨테이너선. 선체는 곡면(hull.ts), 갑판 위는 작은 조각.
// 길이 비례만 쓰고 숫자는 화면에 적지 않는다. 원점 = 배 가운데, 바닥(용골) y = 0, +x 가 이물.

import * as THREE from 'three';
import { Bag, addHull, hullMaterial, type HullSpec } from './hull';

export type ShipKind = 'tanker' | 'lng' | 'container';

export interface ShipModel {
  group: THREE.Group;
  L: number;
  B: number;
  D: number;
  /** 물선 높이(용골 기준) */
  waterY: number;
  /** 배 위 높이(용골 기준, 가장 높은 곳) */
  height: number;
  /** 갑판 위 이어지는 곳 y */
  deckY: number;
  /** 연돌(굴뚝) 가운데 x */
  funnelX: number;
  /** 몇 번째 부분이 선체인지(색칠한 한 메시) */
  hull: THREE.Mesh;
}

/** 실물 길이에 대한 폭·깊이 비(근사). 숫자는 화면에 쓰지 않는다 */
const SPEC: Record<ShipKind, (L: number) => HullSpec> = {
  tanker: (L) => ({
    L,
    B: L * 0.155,
    D: L * 0.081,
    draftK: 0.64,
    bowStart: 0.9,
    bowP: 2.4,
    sternEnd: 0.1,
    sternP: 2.2,
    transom: 0.55,
    bilgeN: 7,
    bowN: 3,
    flare: 0.03,
    sheer: 0.035,
    rake: 0.008,
    bottomRise: 0.1,
    bulb: 0.17,
    colors: { under: 0x8c3b25, top: 0x2b3138, deck: 0x6f736c }
  }),
  lng: (L) => ({
    L,
    B: L * 0.158,
    D: L * 0.088,
    draftK: 0.46,
    bowStart: 0.85,
    bowP: 2.1,
    sternEnd: 0.14,
    sternP: 2,
    transom: 0.45,
    bilgeN: 5.2,
    bowN: 2.3,
    flare: 0.1,
    sheer: 0.05,
    rake: 0.018,
    bottomRise: 0.12,
    bulb: 0.2,
    colors: { under: 0x9c3d2c, top: 0xe3ebf2, deck: 0x7e8a96 }
  }),
  container: (L) => ({
    L,
    B: L * 0.138,
    D: L * 0.082,
    draftK: 0.5,
    bowStart: 0.78,
    bowP: 1.9,
    sternEnd: 0.17,
    sternP: 1.8,
    transom: 0.55,
    bilgeN: 4.6,
    bowN: 2.1,
    flare: 0.22,
    sheer: 0.05,
    rake: 0.032,
    bottomRise: 0.1,
    bulb: 0.23,
    colors: { under: 0x8f3a2a, top: 0x1d3c5e, deck: 0x6b7480 }
  })
};

export const BOX_COLORS = [0xc0392b, 0x2e6da4, 0xe0a030, 0x2c8c7a, 0xd9dde2, 0x4b4f9c, 0xb35a2c, 0x7d8a99];

/** 작은 모형은 잔 부품을 줄인다(detail 0~1) */
export function buildShip(kind: ShipKind, L: number, detail = 1): ShipModel {
  const s = SPEC[kind](L);
  const bag = new Bag();
  const h = addHull(bag, s, detail > 0.5 ? 44 : 30);
  const group = new THREE.Group();
  group.name = `ship-${kind}`;
  const WHITE = 0xeef1f4;
  const GLASS = 0x1b2733;
  const DD = s.D * (1 + s.sheer * 0);
  let top = DD;
  let funnelX = 0;
  const tiers = (cx: number, count: number, w: number, d: number, th: number, color: number, y0: number): number => {
    let y = y0;
    for (let i = 0; i < count; i++) {
      const k = 1 - i * 0.06;
      bag.box(d * k, th, w * k, cx, y, 0, color);
      // 창 띠(앞면에서 살짝 튀어나옴)
      if (detail > 0.5) bag.box(0.004 * L, th * 0.34, w * k * 0.9, cx + (d * k) / 2, y + th * 0.4, 0, GLASS);
      y += th;
    }
    return y;
  };
  if (kind === 'tanker') {
    const cx = -0.5 * L + 0.085 * L;
    const y = tiers(cx, 4, s.B * 0.62, 0.075 * L, 0.0145 * L, WHITE, DD);
    bag.box(0.022 * L, 0.012 * L, s.B * 0.86, cx + 0.01 * L, y - 0.0145 * L, 0, WHITE);
    funnelX = cx - 0.018 * L;
    bag.cyl(0.011 * L, 0.012 * L, 0.04 * L, cx - 0.018 * L, y, 0, 0x7d3a2a);
    top = y + 0.04 * L;
    // 긴 갑판: 관(파이프)·검은 구멍 줄
    if (detail > 0.3) {
      for (const z of [-1, 1]) bag.pipe(0.0035 * L, 0.7 * L, 0.04 * L, DD + 0.006 * L, z * s.B * 0.1, 0xb9bec2, 8);
      bag.box(0.012 * L, 0.006 * L, s.B * 0.5, 0.05 * L, DD, 0, 0xb9bec2);
      for (let i = 0; i < 9; i++) bag.box(0.026 * L, 0.004 * L, s.B * 0.2, -0.28 * L + i * 0.075 * L, DD, 0, 0x3f4a52);
    }
    bag.box(0.03 * L, 0.012 * L, s.B * 0.4, 0.4 * L, DD + 0.004 * L, 0, 0x7d8a96);
    bag.cyl(0.002 * L, 0.003 * L, 0.05 * L, 0.38 * L, DD, 0, 0xcfd4d8, 8);
  } else if (kind === 'lng') {
    const cx = -0.5 * L + 0.09 * L;
    const y = tiers(cx, 5, s.B * 0.58, 0.07 * L, 0.0145 * L, WHITE, DD);
    bag.box(0.02 * L, 0.011 * L, s.B * 0.84, cx + 0.009 * L, y - 0.0145 * L, 0, WHITE);
    funnelX = cx - 0.016 * L;
    bag.cyl(0.011 * L, 0.012 * L, 0.04 * L, cx - 0.016 * L, y, 0, 0x2f5f9a);
    top = y + 0.04 * L;
    // 화물창 윗덮개(평평한 긴 부분) + 동그란 덮개 4개
    const trunk = 0.012 * L;
    bag.box(0.62 * L, trunk, s.B * 0.62, 0.035 * L, DD, 0, 0xc9d3dc);
    for (let i = 0; i < 4; i++) {
      const x = -0.2 * L + i * 0.165 * L;
      bag.cyl(0.0125 * L, 0.0135 * L, 0.016 * L, x, DD + trunk, 0, 0xeef2f6, 18);
      bag.cyl(0.0075 * L, 0.0075 * L, 0.01 * L, x, DD + trunk + 0.016 * L, 0, 0x9fb0c0, 12);
      bag.box(0.02 * L, 0.006 * L, 0.006 * L, x + 0.02 * L, DD + trunk, s.B * 0.12, 0xb9c4cf);
    }
    for (const z of [-1, 1]) bag.pipe(0.003 * L, 0.6 * L, 0.035 * L, DD + trunk + 0.004 * L, z * s.B * 0.26, 0xaab4be, 8);
    bag.cyl(0.0025 * L, 0.0035 * L, 0.05 * L, 0.4 * L, DD, 0, 0xcfd4d8, 8);
  } else {
    // 컨테이너선: 가운데 뒤쪽에 선교 + 연돌, 앞뒤로 상자 쌓기
    const cx = -0.5 * L + 0.625 * L;
    const w = s.B * 0.84;
    const y = tiers(cx, 6, w, 0.07 * L, 0.0135 * L, WHITE, DD);
    bag.box(0.016 * L, 0.011 * L, s.B * 0.95, cx + 0.02 * L, y - 0.0135 * L, 0, WHITE);
    funnelX = cx - 0.018 * L;
    bag.cyl(0.011 * L, 0.012 * L, 0.03 * L, cx - 0.018 * L, y - 0.01 * L, 0, 0x2b4a73);
    top = y + 0.02 * L;
  }
  const hull = bag.mesh(hullMaterial())!;
  group.add(hull);
  // 컨테이너 상자(한 번에 그림)
  if (kind === 'container') {
    const cw = 0.0125 * L; // 폭 방향
    const cl = 0.03 * L; // 길이 방향
    const ch = 0.0105 * L;
    const items: { x: number; y: number; z: number; c: number }[] = [];
    let seed = 7;
    const rnd = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const stacks = (t0: number, t1: number, tiersN: number): void => {
      const bays = Math.max(1, Math.floor(((t1 - t0) * L) / (cl * 1.04)));
      for (let b = 0; b < bays; b++) {
        const t = t0 + ((b + 0.5) / bays) * (t1 - t0);
        const x = (t - 0.5) * L;
        const avail = h.halfBreadth(t) * 0.9;
        const rows = Math.max(0, Math.floor((avail * 2) / (cw * 1.06)));
        if (rows < 1) continue;
        for (let r = 0; r < rows; r++) {
          const z = (r - (rows - 1) / 2) * cw * 1.06;
          const tn = tiersN - (Math.abs(z) > avail * 0.7 ? 1 : 0);
          for (let k = 0; k < tn; k++) items.push({ x, y: DD + k * ch * 1.01, z, c: BOX_COLORS[Math.floor(rnd() * BOX_COLORS.length)]! });
        }
      }
    };
    const aftTiers = detail > 0.5 ? 5 : 3;
    stacks(0.07, 0.575, aftTiers);
    stacks(0.678, 0.88, aftTiers - 1);
    const geo = new THREE.BoxGeometry(cl, ch, cw);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.1 });
    const im = new THREE.InstancedMesh(geo, mat, items.length);
    const m4 = new THREE.Matrix4();
    const c4 = new THREE.Color();
    items.forEach((it, i) => {
      m4.makeTranslation(it.x, it.y + ch / 2, it.z);
      im.setMatrixAt(i, m4);
      im.setColorAt(i, c4.set(it.c));
    });
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = im.receiveShadow = true;
    group.add(im);
    top = Math.max(top, DD + aftTiers * ch);
  }
  return { group, L, B: s.B, D: DD, waterY: h.waterY, height: top, deckY: DD, funnelX, hull };
}
