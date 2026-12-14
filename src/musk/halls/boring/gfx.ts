// 보링 컴퍼니 관 공통 그림 도구: 고리 조각·나선 날개·땅속 무늬 같은 것들.

import * as THREE from 'three';
import { microNoise } from '../../kit/mats';

/** 부채꼴 고리 조각(벽 조각, 세그먼트): 반지름 r1~r2, 길이 len(+x 방향 0~len), 각도 ang, 가운데가 +y 쪽 */
export function sectorGeometry(r1: number, r2: number, len: number, ang: number, bevel = 0.012): THREE.BufferGeometry {
  const a0 = Math.PI / 2 - ang / 2;
  const a1 = Math.PI / 2 + ang / 2;
  const s = new THREE.Shape();
  s.moveTo(Math.cos(a0) * r2, Math.sin(a0) * r2);
  s.absarc(0, 0, r2, a0, a1, false);
  s.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
  s.absarc(0, 0, r1, a1, a0, true);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: Math.max(6, Math.round((ang / (Math.PI * 2)) * 64)) });
  g.translate(0, 0, bevel);
  g.rotateY(Math.PI / 2); // 압출 방향 z → x
  return g;
}

/** 속이 빈 두꺼운 통(축 = x): 안 반지름 rIn, 밖 반지름 rOut, x0 ~ x1 */
export function tubeGeometry(rIn: number, rOut: number, x0: number, x1: number, seg = 64): THREE.BufferGeometry {
  const pts = [new THREE.Vector2(rIn, x0), new THREE.Vector2(rOut, x0), new THREE.Vector2(rOut, x1), new THREE.Vector2(rIn, x1), new THREE.Vector2(rIn, x0)];
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateZ(-Math.PI / 2); // 축 y → x
  return g;
}

/** 꽉 찬 원판(축 = x) */
export function discGeometry(r: number, x0: number, x1: number, seg = 48): THREE.BufferGeometry {
  const pts = [new THREE.Vector2(0, x0), new THREE.Vector2(r, x0), new THREE.Vector2(r, x1), new THREE.Vector2(0, x1)];
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 나선 날개(스크루): 축 = y, 길이 length, 안 rIn 밖 rOut, 감은 수 turns */
export function helixGeometry(rIn: number, rOut: number, length: number, turns: number, perTurn = 20): THREE.BufferGeometry {
  const n = Math.round(turns * perTurn);
  const pos: number[] = [];
  const idx: number[] = [];
  const thick = 0.05;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const a = t * turns * Math.PI * 2;
    const y = t * length;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // 날개 단면: 두께 thick 의 평행사변형(위 면·아래 면)
    pos.push(rIn * c, y, rIn * s, rOut * c, y, rOut * s, rOut * c, y + thick, rOut * s, rIn * c, y + thick, rIn * s);
  }
  for (let k = 0; k < n; k++) {
    const b = k * 4;
    const nb = b + 4;
    for (let e = 0; e < 4; e++) {
      const a0 = b + e;
      const a1 = b + ((e + 1) % 4);
      const c0 = nb + e;
      const c1 = nb + ((e + 1) % 4);
      idx.push(a0, c0, a1, a1, c0, c1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

let strata: THREE.CanvasTexture | null = null;
/** 땅속 단면 무늬: 가로 8 m × 세로 12 m(y = -6 ~ 6) 를 한 장에. 가로로 이어 붙는다 */
export function strataTexture(): THREE.CanvasTexture {
  if (strata) return strata;
  const W = 1024;
  const H = 1536;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  // y(m) → 픽셀(위가 y = 6)
  const py = (y: number): number => ((6 - y) / 12) * H;
  const layers: [number, number, string][] = [
    [6, 5.15, '#3f3226'], // 겉흙
    [5.15, 3.4, '#6d5238'],
    [3.4, 1.9, '#8a6a47'],
    [1.9, -0.6, '#7c6246'], // 터널 높이 — 점토
    [-0.6, -2.6, '#8e7650'],
    [-2.6, -4.4, '#6f6a62'], // 자갈 섞인 층
    [-4.4, -6, '#5a4d3c']
  ];
  for (const [a, b, col] of layers) {
    const grd = g.createLinearGradient(0, py(a), 0, py(b));
    grd.addColorStop(0, col);
    grd.addColorStop(1, col);
    g.fillStyle = grd;
    g.fillRect(0, py(a), W, py(b) - py(a) + 1);
  }
  // 층 사이 어두운 경계
  g.strokeStyle = 'rgba(0,0,0,0.28)';
  g.lineWidth = 3;
  for (const [, b] of layers.slice(0, -1)) {
    g.beginPath();
    g.moveTo(0, py(b));
    for (let x = 0; x <= W; x += 32) g.lineTo(x, py(b) + Math.sin(x * 0.02 + b) * 3);
    g.stroke();
  }
  // 알갱이·돌멩이
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const r = 1 + rnd() * 3.2;
    const v = 60 + rnd() * 120;
    g.fillStyle = `rgba(${v + 20},${v + 8},${v - 15},${0.18 + rnd() * 0.3})`;
    g.beginPath();
    g.ellipse(x, y, r * 1.4, r, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 160; i++) {
    const x = rnd() * W;
    const y = py(-2.6) + rnd() * (py(-4.4) - py(-2.6));
    const r = 5 + rnd() * 11;
    const v = 105 + rnd() * 55;
    g.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
    g.beginPath();
    g.ellipse(x, y, r * 1.2, r, rnd() * 3, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.3)';
    g.lineWidth = 1.5;
    g.stroke();
  }
  strata = new THREE.CanvasTexture(c);
  strata.wrapS = THREE.RepeatWrapping;
  strata.wrapT = THREE.RepeatWrapping;
  strata.colorSpace = THREE.SRGBColorSpace;
  strata.anisotropy = 8;
  strata.userData.keep = true;
  return strata;
}

/** 컨베이어 띠 무늬(가로 줄) */
export function beltTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#17191d';
  g.fillRect(0, 0, 64, 256);
  g.fillStyle = '#3a3f47';
  for (let i = 0; i < 8; i++) g.fillRect(0, i * 32 + 2, 64, 6);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 콘크리트 벽 조각 재질 */
export function concreteMat(color = 0x8a8f96): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.0, roughness: 0.9, roughnessMap: microNoise() });
}
