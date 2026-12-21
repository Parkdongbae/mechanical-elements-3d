// 시추선 모형(형태만 — 특정 배·회사 아님): 선체 곡면, 앞쪽 선실·선교·헬기장, 가운데 시추탑(격자 탑)과 구멍 자리, 뒤쪽 기중기·굴뚝, 구명정, 배 밑 추진기.
// 원점 = 배 가운데 용골(바닥) 높이 0, 뱃머리 = +x, 왼쪽(좌현) = −z. 길이 L(m)에 맞춰 비례로 만든다. 재질은 Palette 로 한 번만.
// 한 번 만든 뒤 mergeStatic 으로 재질별로 합친다(그리기 호출 줄이기). 움직이는 것은 이 묶음 통째로 옮긴다.

import * as THREE from 'three';
import { mergeStatic } from '../../../../musk/kit/merge';
import { type Palette, rod, HULL_RED, HULL_GREY } from '../common';

export interface ShipDims {
  L: number;
  B: number;
  /** 선체 깊이(용골 ~ 갑판) */
  D: number;
  /** 흘수(물에 잠기는 깊이) */
  draft: number;
  /** 갑판 높이 = D */
  deckY: number;
  /** 시추탑(구멍) 위치 x */
  wellX: number;
  /** 추진기 위치(x, z) 네 곳 */
  thr: [number, number][];
}

export function shipDims(L: number): ShipDims {
  const B = L * 0.18;
  const D = L * 0.085;
  return {
    L,
    B,
    D,
    draft: D * 0.55,
    deckY: D,
    wellX: -L * 0.02,
    thr: [
      [L * 0.34, B * 0.22],
      [L * 0.34, -B * 0.22],
      [-L * 0.36, B * 0.22],
      [-L * 0.36, -B * 0.22]
    ]
  };
}

/** 위에서 본 폭 비율(0~1): 뒤끝은 둥글고 뱃머리는 뾰족하게 */
function plan(u: number): number {
  // u: 0(고물) ~ 1(뱃머리)
  const stern = Math.min(1, u / 0.07);
  const bow = Math.min(1, (1 - u) / 0.24);
  const s = Math.sqrt(Math.max(0, 1 - (1 - stern) * (1 - stern)));
  const b = Math.pow(Math.max(0, 1 - Math.pow(1 - bow, 2.2)), 0.7);
  return Math.min(s, b);
}

/** 선체 도형(용골 0 ~ 갑판 D). 단면은 둥근 바닥의 U 꼴, 뱃머리 밑은 위로 휘어 올라간다 */
function hullGeo(L: number, B: number, D: number, lo: number, hi: number): THREE.BufferGeometry {
  const NU = 56;
  const NS = 14;
  const pos: number[] = [];
  const idx: number[] = [];
  const rowLen = NS * 2 + 1;
  for (let i = 0; i <= NU; i++) {
    const u = i / NU;
    const x = (u - 0.5) * L;
    const hw = (B / 2) * plan(u);
    const rise = D * 0.5 * Math.pow(Math.max(0, (u - 0.84) / 0.16), 2);
    const sheer = D * (1 + 0.05 * Math.pow(Math.max(0, (u - 0.7) / 0.3), 2));
    for (let j = -NS; j <= NS; j++) {
      const s = Math.abs(j) / NS; // 0 용골 가운데 ~ 1 갑판 가장자리
      const th = s * (Math.PI / 2);
      const lat = hw * Math.pow(Math.sin(th), 0.7);
      const y0 = rise + (sheer - rise) * (1 - Math.cos(th));
      const y = Math.min(hi, Math.max(lo, y0));
      pos.push(x, y, Math.sign(j) * lat);
    }
  }
  for (let i = 0; i < NU; i++)
    for (let j = 0; j < rowLen - 1; j++) {
      const a = i * rowLen + j;
      const b = a + 1;
      const c = a + rowLen;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 갑판 판(위에서 본 선체 꼴) — 갑판 높이 D, 위로 0.004 L 만큼 */
function deckGeo(L: number, B: number, D: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  const N = 40;
  const top: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    top.push([(u - 0.5) * L, (B / 2) * plan(u) * 0.985]);
  }
  sh.moveTo(top[0]![0], -top[0]![1]);
  for (const [x, z] of top) sh.lineTo(x, z);
  for (let i = N; i >= 0; i--) sh.lineTo(top[i]![0], -top[i]![1]);
  const g = new THREE.ShapeGeometry(sh);
  g.rotateX(-Math.PI / 2); // (x, z) 평면 → xz
  // ShapeGeometry 의 y 는 도형의 y → rotateX 뒤 −z; 좌우 대칭이라 상관없다
  g.translate(0, D + 0.003 * L, 0);
  return g;
}

export interface ShipMats {
  red: THREE.Material;
  grey: THREE.Material;
  deck: THREE.Material;
  white: THREE.Material;
  steel: THREE.Material;
  dark: THREE.Material;
  orange: THREE.Material;
  glass: THREE.Material;
  yellow: THREE.Material;
}

export function shipMats(P: Palette, bright: boolean): ShipMats {
  return {
    red: P.get('shp:red', () => new THREE.MeshStandardMaterial({ color: HULL_RED, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide })),
    grey: P.get('shp:grey', () => new THREE.MeshStandardMaterial({ color: bright ? 0x6f7b88 : 0x56606c, roughness: 0.55, metalness: 0.2, side: THREE.DoubleSide })),
    deck: P.get('shp:deck', () => new THREE.MeshStandardMaterial({ color: bright ? 0x7d8a78 : 0x59655a, roughness: 0.8, side: THREE.DoubleSide })),
    white: P.get('shp:white', () => new THREE.MeshStandardMaterial({ color: 0xeceff2, roughness: 0.5 })),
    steel: P.get('shp:steel', () => new THREE.MeshStandardMaterial({ color: HULL_GREY, roughness: 0.4, metalness: 0.6 })),
    dark: P.get('shp:dark', () => new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.5, metalness: 0.4 })),
    orange: P.get('shp:orange', () => new THREE.MeshStandardMaterial({ color: 0xe8641f, roughness: 0.5, metalness: 0.1 })),
    glass: P.get('shp:glass', () => new THREE.MeshStandardMaterial({ color: 0x0b1626, roughness: 0.12, metalness: 0.5 })),
    yellow: P.get('shp:yellow', () => new THREE.MeshStandardMaterial({ color: 0xe8c03a, roughness: 0.5, metalness: 0.1 }))
  };
}

/** 격자 탑(밑 정사각 b0, 윗 정사각 b1, 높이 h, 층 n). 원점 = 밑 가운데 */
function lattice(g: THREE.Group, m: ShipMats, b0: number, b1: number, h: number, n: number, r: number): void {
  const at = (k: number, sx: number, sz: number): [number, number, number] => {
    const t = k / n;
    const b = b0 + (b1 - b0) * t;
    return [(sx * b) / 2, h * t, (sz * b) / 2];
  };
  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ];
  for (const [sx, sz] of corners) g.add(rod(at(0, sx, sz), at(n, sx, sz), r * 1.5, m.orange, 5));
  for (let k = 1; k <= n; k++) {
    for (let c = 0; c < 4; c++) {
      const a = corners[c]!;
      const b = corners[(c + 1) % 4]!;
      g.add(rod(at(k, a[0], a[1]), at(k, b[0], b[1]), r, m.orange, 4));
      // 면마다 엇갈린 빗살
      const flip = (k + c) % 2 === 0;
      const from = flip ? a : b;
      const to = flip ? b : a;
      g.add(rod(at(k - 1, from[0], from[1]), at(k, to[0], to[1]), r * 0.8, m.orange, 4));
    }
  }
}

/** 시추선 모형. 갑판 위 구조는 길이 L 에 비례 */
export function buildDrillship(P: Palette, bright: boolean, L: number): { group: THREE.Group; dims: ShipDims } {
  const d = shipDims(L);
  const m = shipMats(P, bright);
  const g = new THREE.Group();
  const { B, D, draft } = d;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const me = new THREE.Mesh(geo, mat);
    me.position.set(x, y, z);
    g.add(me);
    return me;
  };
  const box = (w: number, h: number, dd: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => add(new THREE.BoxGeometry(w, h, dd), mat, x, y + h / 2, z);

  // 선체: 물 아래 빨강 · 물 위 회색
  const draw = (lo: number, hi: number, mat: THREE.Material): void => {
    g.add(new THREE.Mesh(hullGeo(L, B, D, lo, hi), mat));
  };
  draw(0, draft, m.red);
  draw(draft, D * 1.06, m.grey);
  g.add(new THREE.Mesh(deckGeo(L, B, D), m.deck));

  // 앞쪽 선실(5층 느낌 판) + 선교 + 헬기장
  const accX = L * 0.3;
  const accW = B * 0.8;
  const accL = L * 0.15;
  const accH = L * 0.07;
  box(accL, accH, accW, m.white, accX, D, 0);
  box(accL * 0.74, accH * 0.36, accW * 0.96, m.white, accX - accL * 0.05, D + accH, 0); // 선교
  // 선교 앞 유리띠 · 선실 창 줄
  box(0.01 * L, accH * 0.2, accW * 0.9, m.glass, accX + accL * 0.32 + 0.005 * L, D + accH * 1.08, 0);
  for (let k = 0; k < 3; k++) box(accL * 0.9, 0.005 * L, accW + 0.004 * L, m.glass, accX, D + accH * (0.2 + k * 0.26), 0);
  // 헬기장: 선실 앞 높은 판(받침 네 개)
  const hx = accX + accL * 0.8;
  const hy = D + accH * 0.62;
  const hr = B * 0.46;
  const hel = add(new THREE.CylinderGeometry(hr, hr, 0.006 * L, 28), m.dark, hx, hy, 0);
  hel.position.y = hy;
  box(hr * 1.1, 0.0025 * L, 0.007 * L, m.white, hx, hy + 0.0031 * L, 0);
  box(0.007 * L, 0.0025 * L, hr * 1.1, m.white, hx, hy + 0.0031 * L, 0);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ] as const)
    g.add(rod([hx + sx * hr * 0.55, D, sz * hr * 0.55], [hx + sx * hr * 0.55, hy, sz * hr * 0.55], 0.003 * L, m.steel, 5));

  // 가운데 시추탑: 격자 탑 + 시추 마루 + 구멍(문풀) 검은 판
  const wx = d.wellX;
  box(L * 0.085, 0.012 * L, B * 0.5, m.dark, wx, D, 0);
  box(L * 0.06, 0.035 * L, B * 0.42, m.steel, wx, D + 0.012 * L, 0); // 시추 마루 받침
  const tower = new THREE.Group();
  lattice(tower, m, L * 0.065, L * 0.026, L * 0.3, 7, 0.0016 * L);
  tower.position.set(wx, D + 0.047 * L, 0);
  g.add(tower);
  // 탑 꼭대기 도르래 판
  box(L * 0.034, 0.012 * L, L * 0.034, m.steel, wx, D + 0.047 * L + L * 0.3, 0);
  // 갑판 위 관 받침대(시추탑 뒤·앞)
  for (const [px, pz] of [
    [-L * 0.14, B * 0.24],
    [-L * 0.14, -B * 0.24],
    [L * 0.1, B * 0.24],
    [L * 0.1, -B * 0.24]
  ] as const)
    box(L * 0.08, 0.016 * L, B * 0.16, m.yellow, px, D, pz);

  // 뒤쪽 기중기(받침 + 앞으로 기운 팔 + 운전실)와 굴뚝 둘
  const cx = -L * 0.28;
  const cz = B * 0.33;
  add(new THREE.CylinderGeometry(0.014 * L, 0.018 * L, 0.04 * L, 10), m.yellow, cx, D + 0.02 * L, cz);
  box(0.03 * L, 0.02 * L, 0.03 * L, m.yellow, cx, D + 0.04 * L, cz);
  g.add(rod([cx, D + 0.05 * L, cz], [cx + L * 0.1, D + 0.15 * L, cz + B * 0.12], 0.003 * L, m.yellow, 6));
  for (const sz of [-1, 1]) {
    box(0.045 * L, 0.05 * L, 0.04 * L, m.white, -L * 0.4, D, sz * B * 0.15);
    add(new THREE.CylinderGeometry(0.013 * L, 0.015 * L, 0.025 * L, 12), m.orange, -L * 0.4, D + 0.062 * L, sz * B * 0.15);
  }
  // 구명정(양옆)
  for (const sz of [-1, 1]) {
    const lb = add(new THREE.CapsuleGeometry(0.008 * L, 0.04 * L, 4, 10), m.orange, accX - accL * 0.2, D + accH * 0.5, sz * (accW / 2 + 0.014 * L));
    lb.rotation.z = Math.PI / 2;
  }
  // 배 밑 추진기(동그란 몸통 + 날개 판) 네 곳 — 물속에 잠겨 보인다
  for (const [tx, tz] of d.thr) {
    add(new THREE.CylinderGeometry(0.015 * L, 0.02 * L, 0.03 * L, 14), m.dark, tx, -0.015 * L, tz);
    box(0.034 * L, 0.014 * L, 0.012 * L, m.dark, tx, -0.03 * L, tz);
  }
  mergeStatic(g);
  return { group: g, dims: d };
}
