// 이 관이 함께 쓰는 모형 — 태양 전지 칸 무늬·바람개비 날개·카드 묶음(앞 관 future/power.ts 의 꼴 그대로)과,
// 회로 부품 모형: solarG(태양 전지판) · motorG(전동기 = 발전기, 같은 꼴) · ledParts(발광 다이오드) · battG(충전지) · diodeG(다이오드) · 회로 기호 drawSym.
// 극성: 붉은 단자 = +, 짙은 푸른 단자 = −. 발광 다이오드는 긴 다리가 +(E2-021), 다이오드는 띠가 있는 쪽이 전류가 나가는 쪽(−), 충전지는 볼록한 쪽이 +.

import * as THREE from 'three';
import { type Ctx, canvasTex } from './common';
import { type Pt, LampSet, boxG, cylG, mergeGeos, rodG } from './kit';
import { FONT, roundRect } from '../../../../musk/kit/text';

type G = THREE.BufferGeometry;

/** 태양 전지 칸 무늬(짙은 파랑 칸 + 은색 줄) */
export function pvMat(c: Ctx): THREE.Material {
  return c.P.get('lw:pvcell', () => {
    const t = canvasTex(512, 384, (g) => {
      g.fillStyle = '#c9d2da';
      g.fillRect(0, 0, 512, 384);
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 4; j++) {
          const x = 6 + i * 84;
          const y = 6 + j * 94;
          const gr = g.createLinearGradient(x, y, x + 80, y + 90);
          gr.addColorStop(0, '#1c3f86');
          gr.addColorStop(1, '#0f2350');
          g.fillStyle = gr;
          roundRect(g, x, y, 80, 90, 9);
          g.fill();
          g.fillStyle = 'rgba(205,220,235,.55)';
          for (const q of [20, 40, 60]) g.fillRect(x + q - 1, y + 2, 2, 86);
        }
    });
    return new THREE.MeshStandardMaterial({ map: t, metalness: 0.25, roughness: 0.28 });
  });
}

/** 풍력 날개 하나(뿌리 원점, +y 로 뻗음, 넓은 면이 ±z). R = 길이. pitch 는 y 축 둘레 회전으로 준다 */
export function bladeG(R: number): G {
  const sh = new THREE.Shape();
  const w = R * 0.13;
  sh.moveTo(-w * 0.3, 0);
  sh.lineTo(-w * 0.45, R * 0.16);
  sh.quadraticCurveTo(-w * 0.35, R * 0.7, -w * 0.12, R);
  sh.lineTo(w * 0.12, R);
  sh.quadraticCurveTo(w * 0.45, R * 0.6, w * 0.75, R * 0.2);
  sh.lineTo(w * 0.3, 0);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: R * 0.022, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -R * 0.011);
  return g;
}

/** 카드 여러 장(그림은 한 판에 모으고 메시는 하나). 앞면 +z, 카드 가운데가 원점 */
export class CardSet {
  readonly mesh: THREE.Mesh;
  private base: Float32Array;
  private pos: THREE.BufferAttribute;
  private nor: THREE.BufferAttribute;
  constructor(
    private n: number,
    w: number,
    h: number,
    draw: (g: CanvasRenderingContext2D, i: number, w: number, h: number) => void
  ) {
    const CW = 256;
    const CH = Math.round((CW * h) / w);
    const cols = 4;
    const rows = Math.ceil((n + 1) / cols);
    const tex = canvasTex(CW * cols, CH * rows, (g) => {
      for (let i = 0; i <= n; i++) {
        g.save();
        g.translate((i % cols) * CW, Math.floor(i / cols) * CH);
        g.beginPath();
        g.rect(0, 0, CW, CH);
        g.clip();
        if (i < n) draw(g, i, CW, CH);
        else {
          g.fillStyle = '#54606a';
          g.fillRect(0, 0, CW, CH);
        }
        g.restore();
      }
    });
    const geos: G[] = [];
    const t = 0.012;
    for (let i = 0; i < n; i++) {
      const b = new THREE.BoxGeometry(w, h, t);
      const uv = b.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) {
        const cell = k >= 16 && k < 20 ? i : n; // 앞면(+z)만 그림, 나머지는 뒤판 색
        const u = uv.getX(k);
        const v = uv.getY(k);
        uv.setXY(k, ((cell % cols) + (cell === i ? u : 0.5)) / cols, 1 - (Math.floor(cell / cols) + (cell === i ? 1 - v : 0.5)) / rows);
      }
      geos.push(b);
    }
    const g = mergeGeos(geos);
    this.pos = g.attributes.position as THREE.BufferAttribute;
    this.nor = g.attributes.normal as THREE.BufferAttribute;
    this.base = new Float32Array(this.pos.array as Float32Array);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    this.mesh.frustumCulled = false;
  }
  private v = new THREE.Vector3();
  /** i 번째 카드를 행렬 자리로 */
  set(i: number, m: THREE.Matrix4): void {
    const per = this.pos.count / this.n;
    for (let k = i * per; k < (i + 1) * per; k++) {
      this.v.set(this.base[k * 3]!, this.base[k * 3 + 1]!, this.base[k * 3 + 2]!).applyMatrix4(m);
      this.pos.setXYZ(k, this.v.x, this.v.y, this.v.z);
    }
    this.pos.needsUpdate = true;
    this.nor.needsUpdate = false;
  }
}

/** 카드 바탕 + 이름(아래) + 갈래(맨 위, 있을 때). 그림은 icon 이 가운데에 그린다 */
export function cardFace(g: CanvasRenderingContext2D, w: number, h: number, name: string, color: string, icon: (g: CanvasRenderingContext2D, x: number, y: number, r: number) => void, bg = '#fdfaf2'): void {
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  g.fillStyle = bg;
  roundRect(g, 10, 10, w - 20, h - 20, 18);
  g.fill();
  icon(g, w / 2, h * 0.4, w * 0.3);
  g.fillStyle = '#1f2a24';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let fs = 50;
  g.font = `900 ${fs}px ${FONT}`;
  while (g.measureText(name).width > w - 36) g.font = `900 ${--fs}px ${FONT}`;
  g.fillText(name, w / 2, h * 0.81);
}

// ───────── 회로 부품 모형(바닥 가운데가 원점, y = 0 에 놓인다) ─────────

export interface Piece {
  geos: G[];
  mat: THREE.Material;
}

/** 여러 Piece 를 같은 재질끼리 모아 메시로 만든다(크기 k, 자리 at) */
export function pieces(list: Piece[], k = 1, at: Pt = [0, 0, 0]): THREE.Mesh[] {
  const by = new Map<THREE.Material, G[]>();
  for (const p of list) by.set(p.mat, [...(by.get(p.mat) ?? []), ...p.geos]);
  return [...by].map(([mat, geos]) => {
    const g = mergeGeos(geos);
    g.scale(k, k, k);
    g.translate(...at);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = !(mat as THREE.MeshStandardMaterial).transparent;
    return m;
  });
}

/** 꼴을 통째로 옮긴다 */
export const movePieces = (list: Piece[], x: number, y: number, z: number, ry = 0): Piece[] => {
  for (const p of list)
    for (const g of p.geos) {
      if (ry) g.rotateY(ry);
      g.translate(x, y, z);
    }
  return list;
};

/** 태양 전지판: 비스듬히 세운 판(가로 w, 앞이 +z). 판 가운데 높이는 w × 0.42 */
export function solarG(c: Ctx, w: number): Piece[] {
  const d = w * 0.72;
  const tilt = (geo: G): G => geo.rotateX(0.62).translate(0, w * 0.42, 0);
  const cell = tilt(boxG(w, 0.02 * w, d, 0, 0.016 * w, 0));
  const rim = tilt(boxG(w * 1.05, 0.03 * w, d * 1.06, 0, -0.012 * w, 0));
  const leg = (x: number, z: number, h: number): G => cylG(0.018 * w, h, 'y', x, h / 2, z, 10);
  const back = -d * 0.36;
  const front = d * 0.36;
  const yAt = (z: number): number => w * 0.42 - (z / Math.cos(0.62)) * Math.sin(0.62) - 0.03 * w;
  return [
    { geos: [cell], mat: pvMat(c) },
    { geos: [rim, ...[-0.4, 0.4].flatMap((x) => [leg(x * w, back * 0.8, yAt(back * 0.8)), leg(x * w, front * 0.8, yAt(front * 0.8))]), boxG(w * 0.95, 0.025 * w, 0.05 * w, 0, 0.0125 * w, back * 0.8), boxG(w * 0.95, 0.025 * w, 0.05 * w, 0, 0.0125 * w, front * 0.8)], mat: c.M.steel }
  ];
}

/**
 * 전동기 하나(축 z, 앞 +z). 바람 발전에 쓰는 것과 선풍기에 쓰는 것이 같은 꼴이다(EV2-020 「짜임이 같다」).
 * 가운데 높이 h, 몸 반지름 r. 회전 날개는 propG 를 [0, h, r × 2.1] 에 단다.
 */
export function motorG(c: Ctx, r: number, h: number): Piece[] {
  return [
    { geos: [cylG(r, r * 2.4, 'z', 0, h, 0, 28), cylG(r * 0.4, r * 0.3, 'z', 0, h, r * 1.3, 18)], mat: c.M.steel },
    { geos: [cylG(r * 1.02, r * 0.35, 'z', 0, h, -r * 1.05, 28), boxG(r * 1.5, 0.08 * r, r * 2.2, 0, 0.04 * r, 0), boxG(r * 0.5, h - r * 0.6, r * 1.1, 0, (h - r * 0.6) / 2, 0)], mat: c.M.steelDark },
    { geos: [cylG(r * 0.12, r * 1.1, 'z', 0, h, r * 1.75, 10)], mat: c.M.brass }
  ];
}

/** 날개 바퀴(축 z, 가운데 원점, 반지름 R, n 장). hand = 비튼 쪽(1 이면 +각(반시계)으로 돌 때 바람이 앞(+z)으로 나간다) */
export function propG(R: number, n: number, hand: 1 | -1 = 1, wide = 1): G {
  const list: G[] = [cylG(R * 0.13, R * 0.2, 'z', 0, 0, 0, 20), new THREE.SphereGeometry(R * 0.13, 16, 10).translate(0, 0, R * 0.1)];
  for (let i = 0; i < n; i++) {
    const sh = new THREE.Shape();
    const w = R * 0.17 * wide;
    sh.moveTo(-w * 0.35, R * 0.08);
    sh.quadraticCurveTo(-w * 1.15, R * 0.55, -w * 0.7, R * 0.92);
    sh.quadraticCurveTo(0, R * 1.04, w * 0.7, R * 0.92);
    sh.quadraticCurveTo(w * 1.15, R * 0.55, w * 0.35, R * 0.08);
    sh.closePath();
    const b = new THREE.ExtrudeGeometry(sh, { depth: R * 0.03, bevelEnabled: false, curveSegments: 10 });
    b.translate(0, 0, -R * 0.015);
    b.rotateY(-0.5 * hand);
    b.rotateZ((i / n) * Math.PI * 2);
    list.push(b);
  }
  return mergeGeos(list);
}

/** 발광 다이오드(다리 둘을 앞뒤가 아니라 좌우로: 왼쪽 = 긴 다리 +, 오른쪽 = 짧은 다리 −). r = 머리 반지름, 머리는 따로(LampSet) */
export function ledLegG(c: Ctx, r: number, h: number): Piece[] {
  return [
    { geos: [cylG(r * 1.16, r * 0.28, 'y', 0, h - r * 0.14, 0, 26)], mat: c.M.white },
    { geos: [rodG([-r * 0.5, h - r * 0.2, 0], [-r * 0.5, h * 0.45, 0], r * 0.09, 8), rodG([-r * 0.5, h * 0.45, 0], [-r * 1.5, h * 0.3, 0], r * 0.09, 8), rodG([-r * 1.5, h * 0.3, 0], [-r * 1.5, 0, 0], r * 0.09, 8), rodG([r * 0.5, h - r * 0.2, 0], [r * 0.5, 0, 0], r * 0.09, 8)], mat: c.M.steel }
  ];
}
/** 발광 다이오드 머리 꼴(둥근 지붕 원기둥, 바닥이 원점) */
export const ledHeadG = (r: number): G => mergeGeos([cylG(r, r * 1.2, 'y', 0, r * 0.6, 0, 28), new THREE.SphereGeometry(r, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, r * 1.2, 0)]);

/** 발광 다이오드의 + 쪽 줄에 다는 저항(축 x, 가운데가 원점, 띠 셋 있는 작은 통). r = 발광 다이오드 머리 반지름 — ★ 의 저항과 같은 비율 */
export function resistorG(c: Ctx, r: number): Piece[] {
  return [
    { geos: [cylG(r * 0.41, r * 2.67, 'x', 0, 0, 0, 22)], mat: c.M.paper },
    { geos: [-0.8, 0, 0.8].map((k) => cylG(r * 0.43, r * 0.23, 'x', r * k, 0, 0, 22)), mat: c.M.woodDark },
    { geos: [cylG(r * 0.1, r * 3.6, 'x', 0, 0, 0, 8)], mat: c.M.steel }
  ];
}

/** 충전지(축 x, 볼록한 + 가 왼쪽 −x) 와 받침 집. 길이 L, 반지름 r, 가운데 높이 r × 1.35 */
export function battG(c: Ctx, L: number, r: number): Piece[] {
  const y = r * 1.35;
  return [
    { geos: [cylG(r, L * 0.68, 'x', L * 0.16, y, 0, 30)], mat: c.P.get('lw:battGreen', () => new THREE.MeshStandardMaterial({ color: 0x2f9a5a, roughness: 0.45 })) },
    { geos: [cylG(r * 1.002, L * 0.3, 'x', -L * 0.34, y, 0, 30)], mat: c.M.plus },
    { geos: [cylG(r * 0.36, L * 0.06, 'x', -L * 0.52, y, 0, 18), cylG(r * 0.9, L * 0.012, 'x', L * 0.505, y, 0, 26)], mat: c.M.steel },
    { geos: [boxG(L * 1.16, r * 0.3, r * 2.3, 0, r * 0.15, 0), boxG(L * 0.03, r * 1.9, r * 1.7, -L * 0.565, r * 0.95, 0), boxG(L * 0.03, r * 1.9, r * 1.7, L * 0.565, r * 0.95, 0)], mat: c.M.steelDark }
  ];
}

/** 다이오드(축 x). 전류는 왼쪽(−x)에서 오른쪽(+x)으로만 — 은색 띠가 오른쪽(나가는 쪽)에 있다. 길이 L, 가운데 높이 h */
export function diodeG(c: Ctx, L: number, r: number, h: number): Piece[] {
  return [
    { geos: [cylG(r, L * 0.5, 'x', 0, h, 0, 26)], mat: c.M.iron },
    { geos: [cylG(r * 1.03, L * 0.08, 'x', L * 0.15, h, 0, 26)], mat: c.M.white },
    { geos: [rodG([-L * 0.5, h, 0], [-L * 0.25, h, 0], r * 0.16, 10), rodG([L * 0.25, h, 0], [L * 0.5, h, 0], r * 0.16, 10), rodG([-L * 0.5, h, 0], [-L * 0.5, 0, 0], r * 0.16, 10), rodG([L * 0.5, h, 0], [L * 0.5, 0, 0], r * 0.16, 10)], mat: c.M.steel }
  ];
}

// ───────── 회로 기호 ─────────

export type SymKind = 'solar' | 'motor' | 'led' | 'batt' | 'diode' | 'switch2' | 'switch1';

const seg = (g: CanvasRenderingContext2D, ...p: number[]): void => {
  g.beginPath();
  g.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
  g.stroke();
};
const tip = (g: CanvasRenderingContext2D, x: number, y: number, a: number, r: number): void => {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(r, 0);
  g.lineTo(-r * 0.7, -r * 0.75);
  g.lineTo(-r * 0.7, r * 0.75);
  g.closePath();
  g.fill();
  g.restore();
};

/**
 * 회로 기호 하나(가운데 [0,0], 너비 ±a). 색은 g.strokeStyle.
 * 전지·태양 전지: 긴 선 = +(왼쪽), 짧고 굵은 선 = −(오른쪽). 다이오드·발광 다이오드: 전류는 왼쪽(+) → 오른쪽(−), 세모가 가리키는 쪽.
 * 전동기: 동그라미 안에 M(교과서 기호). 부품 도감의 관(elec/halls/parts/sym.ts)과 같은 꼴이다.
 */
export function drawSym(g: CanvasRenderingContext2D, k: SymKind, a: number): void {
  const s = a / 46;
  const lw = g.lineWidth;
  g.fillStyle = g.strokeStyle;
  g.lineCap = g.lineJoin = 'round';
  if (k === 'solar' || k === 'batt') {
    seg(g, -a, 0, -7 * s, 0);
    seg(g, 7 * s, 0, a, 0);
    seg(g, -7 * s, -26 * s, -7 * s, 26 * s);
    g.lineWidth = lw * 1.9;
    seg(g, 7 * s, -14 * s, 7 * s, 14 * s);
    g.lineWidth = lw;
    if (k === 'solar') {
      g.beginPath();
      g.arc(0, 0, 33 * s, 0, 7);
      g.stroke();
      for (const x of [-26, -8]) {
        seg(g, (x - 14) * s, -58 * s, (x - 2) * s, -42 * s);
        tip(g, x * s, -39 * s, Math.atan2(16, 12), 6 * s);
      }
    }
  } else if (k === 'motor') {
    seg(g, -a, 0, -25 * s, 0);
    seg(g, 25 * s, 0, a, 0);
    g.beginPath();
    g.arc(0, 0, 25 * s, 0, 7);
    g.stroke();
    g.font = `800 ${30 * s}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('M', 0, 2 * s);
  } else if (k === 'diode' || k === 'led') {
    seg(g, -a, 0, a, 0);
    g.beginPath();
    g.moveTo(-16 * s, -18 * s);
    g.lineTo(-16 * s, 18 * s);
    g.lineTo(16 * s, 0);
    g.closePath();
    g.fill();
    seg(g, 16 * s, -18 * s, 16 * s, 18 * s);
    if (k === 'led')
      for (const x of [-4, 12]) {
        seg(g, x * s, -24 * s, (x + 12) * s, -38 * s);
        tip(g, (x + 14) * s, -40 * s, Math.atan2(-14, 12), 6 * s);
      }
  } else if (k === 'switch1') {
    seg(g, -a, 0, -24 * s, 0);
    seg(g, 24 * s, 0, a, 0);
    seg(g, -24 * s, 0, 16 * s, -24 * s);
    for (const x of [-24, 24]) {
      g.beginPath();
      g.arc(x * s, 0, lw * 1.2, 0, 7);
      g.fill();
    }
  } else {
    seg(g, -a, 0, -24 * s, 0);
    seg(g, 22 * s, -18 * s, a, -18 * s);
    seg(g, 22 * s, 18 * s, a, 18 * s);
    seg(g, -24 * s, 0, 20 * s, -16 * s);
    for (const [x, y] of [[-24, 0], [22, -18], [22, 18]] as const) {
      g.beginPath();
      g.arc(x * s, y * s, lw * 1.2, 0, 7);
      g.fill();
    }
  }
  g.lineWidth = lw;
}

/** 작은 전등(받침 + 유리 공). at = 바닥 가운데 */
export function lampSet(at: Pt[], r: number, dark = 0x6c7075, lit = 0xffc21a): LampSet {
  return new LampSet(at, new THREE.SphereGeometry(r, 20, 14), dark, lit);
}
