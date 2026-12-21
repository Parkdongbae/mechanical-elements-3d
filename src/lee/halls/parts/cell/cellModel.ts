// 전지 단면 모형의 공통 부분(충전·방전 체험과 고체 전해질 전시가 함께 쓴다): 틀·양극·음극·집전판·뚜껑·단자.
// 단면은 앞(+z)에서 본 모습이고, 왼쪽이 양극, 오른쪽이 음극이다(충전할 때도 방전할 때도 바뀌지 않는다).
// 모든 것은 정적 묶음(c.statics)에 들어가 주인이 한꺼번에 합친다. 전해질 칸·분리막·이온·전자는 쓰는 쪽이 따로 만든다.
// 지역 좌표(s = 1): x 0 = 분리막 자리, y 0 = 몸통 바닥(받침 판 윗면), 몸통 높이 BODY_H.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { canvasTex } from '../common';
import { mat, sbox, scyl } from './util';

export const BODY_H = 1.6;
export const BODY_HALF_W = 1.95; // 전극 바깥 끝
export const ELEC_W = 1.0; // 전극 너비(양극 −1.95~−0.95, 음극 0.95~1.95)
export const ELEC_D = 0.5; // 전극 깊이(z ±0.25)
export const ROWS = 6;
export const COLS = 4;
export const ION_Z = 0.28;
/** 이온 길(행) 높이 */
export const rowY = (k: number): number => 0.26 + 0.22 * k;
/** 양극 안 자리 x: j = 0 이 분리막에서 가장 가깝다 */
export const slotCathodeX = (j: number): number => -1.12 - 0.22 * j;
/** 음극 안 자리 x: j = 0 이 분리막에서 가장 멀다(먼저 온 이온이 안쪽 끝부터 채운다) */
export const slotAnodeX = (j: number): number => 1.78 - 0.22 * j;

function slotRings(g: CanvasRenderingContext2D, w: number, h: number, xs: (j: number) => number, x0: number, color: string): void {
  g.strokeStyle = color;
  g.lineWidth = 3;
  for (let k = 0; k < ROWS; k++) {
    for (let j = 0; j < COLS; j++) {
      const u = (xs(j) - x0) / ELEC_W;
      const v = 1 - rowY(k) / BODY_H;
      g.beginPath();
      g.arc(u * w, v * h, 0.085 * w, 0, Math.PI * 2);
      g.stroke();
    }
  }
}

function hexGrain(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string): void {
  g.fillStyle = fill;
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + 0.3;
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
}

/** 양극 앞면 그림: 알갱이가 모인 물질 + 이온이 들어앉는 자리(고리) */
export function cathodeTexture(): THREE.CanvasTexture {
  const W = 400;
  const H = 640;
  return canvasTex(W, H, (g) => {
    g.fillStyle = '#6b2f49';
    g.fillRect(0, 0, W, H);
    let s = 7;
    const rnd = (): number => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 130; i++) {
      const sh = 120 + Math.floor(rnd() * 60);
      hexGrain(g, rnd() * W, rnd() * H, 22 + rnd() * 26, `rgb(${sh + 30},${Math.floor(sh * 0.45)},${Math.floor(sh * 0.62)})`);
    }
    g.fillStyle = 'rgba(30,8,20,0.28)';
    g.fillRect(0, 0, W, H);
    slotRings(g, W, H, slotCathodeX, -BODY_HALF_W, 'rgba(255,225,235,0.75)');
  });
}

/** 음극 앞면 그림: 겹겹이 쌓인 얇은 층(흑연 같은 물질) + 자리(고리) */
export function anodeTexture(): THREE.CanvasTexture {
  const W = 400;
  const H = 640;
  return canvasTex(W, H, (g) => {
    g.fillStyle = '#2b323b';
    g.fillRect(0, 0, W, H);
    for (let y = 6; y < H; y += 14) {
      g.fillStyle = y % 28 === 6 ? '#566271' : '#3b4551';
      g.fillRect(0, y, W, 5);
    }
    g.fillStyle = 'rgba(10,14,20,0.22)';
    g.fillRect(0, 0, W, H);
    slotRings(g, W, H, slotAnodeX, 0.95, 'rgba(200,225,245,0.75)');
  });
}

export interface SectionOpts {
  /** 분리막 자리(절대 좌표) */
  ox: number;
  oz: number;
  /** 몸통 바닥(절대 y) */
  oy: number;
  /** 크기 비율(s = 1 이 사람 키 크기) */
  s: number;
}

/** 틀·전극·집전판·뚜껑·단자를 정적 묶음에 */
export function sectionStatics(c: Ctx, o: SectionOpts): void {
  const { ox, oz, oy, s } = o;
  const X = (x: number): number => ox + x * s;
  const Y = (y: number): number => oy + y * s;
  const Z = (z: number): number => oz + z * s;
  const frame = c.M.frame;
  const back = mat(c, 'back', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x59616c : 0x20262d, metalness: 0.4, roughness: 0.5 }));
  const alu = mat(c, 'alu', () => new THREE.MeshStandardMaterial({ color: 0xc4cad1, metalness: 0.9, roughness: 0.25 }));
  const cu = c.M.copper;
  const cathMat = mat(c, 'cathBody', () => new THREE.MeshStandardMaterial({ color: 0x6b2f49, roughness: 0.7 }));
  const anoMat = mat(c, 'anoBody', () => new THREE.MeshStandardMaterial({ color: 0x2b323b, roughness: 0.6 }));
  const cathFace = mat(c, 'cathFace', () => {
    const t = cathodeTexture();
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.65, emissive: 0xffffff, emissiveIntensity: 0.3, emissiveMap: t });
  });
  const anoFace = mat(c, 'anoFace', () => {
    const t = anodeTexture();
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.3, emissiveMap: t });
  });
  // 받침 판
  sbox(c, frame, 4.3 * s, 0.12 * s, 0.62 * s, X(0), Y(-0.06), Z(0));
  // 뒤판과 양 끝 벽
  sbox(c, back, 4.06 * s, BODY_H * s, 0.05 * s, X(0), Y(BODY_H / 2), Z(-0.275));
  for (const sg of [-1, 1]) sbox(c, frame, 0.12 * s, (BODY_H + 0.1) * s, 0.62 * s, X(sg * 2.09), Y(BODY_H / 2 + 0.05), Z(0));
  // 뚜껑
  sbox(c, frame, 4.3 * s, 0.1 * s, 0.62 * s, X(0), Y(BODY_H + 0.05), Z(0));
  // 전극(몸통 상자 + 앞면 그림판)
  for (const sg of [-1, 1]) {
    const cx = sg * (BODY_HALF_W - ELEC_W / 2);
    sbox(c, sg < 0 ? cathMat : anoMat, ELEC_W * s, BODY_H * s, ELEC_D * s, X(cx), Y(BODY_H / 2), Z(0));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(ELEC_W * s, BODY_H * s), sg < 0 ? cathFace : anoFace);
    face.position.set(X(cx), Y(BODY_H / 2), Z(ELEC_D / 2 + 0.004));
    c.statics.add(face);
    // 집전판(양극은 알루미늄 색, 음극은 구리 색) — 전극 바깥쪽의 가는 판
    sbox(c, sg < 0 ? alu : cu, 0.08 * s, BODY_H * s, ELEC_D * s, X(sg * 1.99), Y(BODY_H / 2), Z(0));
    // 단자(뚜껑 위)
    scyl(c, sg < 0 ? alu : cu, 0.085 * s, 0.34 * s, X(sg * 1.99), Y(BODY_H + 0.1 + 0.17), Z(0), 14);
  }
}

/** 전자가 가는 길(바깥 회로): 양극 집전판 아래 → 단자 → 위로 → 가운데(기기) → 음극 집전판 아래. 집전판 앞에서는 앞(z .34)으로, 뚜껑 위에서는 단자 줄(z .05)로 */
export const WIRE_TOP = 2.53; // 바깥 회로 위 가로선 높이(지역 y)
export const POST_TOP = BODY_H + 0.1 + 0.34;
export const DEVICE_HALF = 0.52;
export const WIRE_Z = 0.05;
export const FOIL_Z = 0.34;
export function wirePath(): THREE.Vector3[] {
  return [
    new THREE.Vector3(-1.99, 0.06, FOIL_Z),
    new THREE.Vector3(-1.99, BODY_H + 0.14, FOIL_Z),
    new THREE.Vector3(-1.99, BODY_H + 0.46, WIRE_Z),
    new THREE.Vector3(-1.99, WIRE_TOP, WIRE_Z),
    new THREE.Vector3(-DEVICE_HALF, WIRE_TOP, WIRE_Z),
    new THREE.Vector3(DEVICE_HALF, WIRE_TOP, WIRE_Z),
    new THREE.Vector3(1.99, WIRE_TOP, WIRE_Z),
    new THREE.Vector3(1.99, BODY_H + 0.46, WIRE_Z),
    new THREE.Vector3(1.99, BODY_H + 0.14, FOIL_Z),
    new THREE.Vector3(1.99, 0.06, FOIL_Z)
  ];
}
