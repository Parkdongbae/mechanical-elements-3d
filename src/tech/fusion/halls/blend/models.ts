// 여러 곳(a/trio·★ card)이 함께 쓰는 작은 모형: 드론 · 손목 기기 · 손안의 화면 · 스마트 냉장고 · 나노 바이오 센서(크게 키운 모습).
// 모두 바닥 가운데가 원점, 앞면 +z. 색은 색판(paint)이라 M.paint 하나로 그린다. 회사 모양·상표는 없다.

import * as THREE from 'three';
import { paint } from './common';
import { type Pt, mergeGeos, pBall, pBox, pCyl, pRod, pSlab } from './kit';

type G = THREE.BufferGeometry;

/** 드론 몸(폭 약 0.5). 날개 축 자리는 HUBS, 카메라는 아래 앞쪽 */
export const HUBS: Pt[] = [
  [-0.2, 0.155, -0.17],
  [0.2, 0.155, -0.17],
  [-0.2, 0.155, 0.17],
  [0.2, 0.155, 0.17]
];
export function droneG(): G {
  const g: G[] = [pSlabFlat(0xf2f2ee, 0.2, 0.26, 0.06, 0.05, 0, 0.12, 0), pBox(0x3a86d4, 0.12, 0.014, 0.12, 0, 0.158, -0.02)];
  for (const [x, y, z] of HUBS) g.push(pRod(0x5a6068, [Math.sign(x) * 0.08, 0.12, Math.sign(z) * 0.09], [x, 0.12, z], 0.012), pCyl(0x3a3f45, 0.022, 0.05, 'y', x, y - 0.022, z, 16));
  // 다리
  for (const x of [-0.09, 0.09]) g.push(pRod(0x3a3f45, [x, 0.1, -0.06], [x * 1.35, 0.008, -0.06], 0.007), pRod(0x3a3f45, [x, 0.1, 0.06], [x * 1.35, 0.008, 0.06], 0.007), pRod(0x3a3f45, [x * 1.35, 0.008, -0.11], [x * 1.35, 0.008, 0.11], 0.008));
  // 카메라: 매다는 틀 + 둥근 몸 + 렌즈(앞 아래를 본다)
  g.push(pRod(0x3a3f45, [0, 0.1, 0.09], [0, 0.07, 0.1], 0.008), pBall(0x2a2d31, 0.034, 0, 0.058, 0.1), pCyl(0x86b8dc, 0.018, 0.02, 'z', 0, 0.052, 0.13, 18));
  return mergeGeos(g);
}
/** 눕힌 둥근 판(가로 w, 세로(z) d, 두께 h) */
function pSlabFlat(hex: number, w: number, d: number, h: number, r: number, x: number, y: number, z: number): G {
  const g = pSlab(hex, w, d, h, r);
  g.rotateX(-Math.PI / 2);
  g.translate(x, y, z);
  return g;
}
/** 드론 날개 넷(한 축씩 도는 모양) — 축 하나 몫(가운데 원점) */
export function bladesG(): G {
  const g: G[] = [pCyl(0x2a2d31, 0.012, 0.016, 'y', 0, 0, 0, 12)];
  for (const s of [0, 1]) {
    const b = pBox(0x59616a, 0.1, 0.005, 0.02, 0.058, 0.002, 0);
    b.rotateX(0.18);
    b.rotateY(s * Math.PI);
    g.push(b);
  }
  return mergeGeos(g);
}

/** 손목 기기: 둥근 손목 받침(가로 원기둥) 위에 감긴 띠와 화면. 화면 가운데는 [0, 0.235, 0], 위를 비스듬히 본다 */
export function watchG(): G {
  const g: G[] = [pCyl(0xe2b48e, 0.085, 0.34, 'x', 0, 0.115, 0, 30), pBox(0xf0e6da, 0.05, 0.04, 0.12, -0.12, 0.02, 0), pBox(0xf0e6da, 0.05, 0.04, 0.12, 0.12, 0.02, 0)];
  const strap = new THREE.CylinderGeometry(0.091, 0.091, 0.075, 32, 1, true);
  strap.rotateZ(Math.PI / 2);
  strap.translate(0, 0.115, 0);
  g.push(paint(strap, 0x37424e));
  const body = pSlab(0x2b2f36, 0.12, 0.13, 0.03, 0.03);
  body.rotateX(-Math.PI / 2 + 0.7);
  body.translate(0, 0.115 + Math.cos(0.7) * 0.1, Math.sin(0.7) * 0.1);
  g.push(body);
  return mergeGeos(g);
}
/** 손목 기기 화면의 자리와 기울기 */
export const WATCH_FACE = { pos: [0, 0.115 + Math.cos(0.7) * 0.1165, Math.sin(0.7) * 0.1165] as Pt, tilt: -Math.PI / 2 + 0.7, w: 0.1, h: 0.11 };

/** 손안의 화면(세워 둠, 높이 h) */
export function handPhoneG(h = 0.24): G {
  return mergeGeos([pSlab(0x2b2f36, h * 0.52, h, 0.018, 0.018, 0, h / 2 + 0.02, 0), pBox(0x7a553a, h * 0.62, 0.022, 0.07, 0, 0.011, 0)]);
}

/** 냉장고 몸(폭 0.34, 높이 0.62, 깊이 0.28 — 앞이 열린 상자 + 선반 + 음식) */
export function fridgeG(): G {
  const c = 0xdfe6ea;
  const inn = 0xf7fafb;
  const g: G[] = [
    pBox(c, 0.34, 0.62, 0.02, 0, 0.31, -0.13),
    pBox(c, 0.02, 0.62, 0.26, -0.16, 0.31, 0),
    pBox(c, 0.02, 0.62, 0.26, 0.16, 0.31, 0),
    pBox(c, 0.34, 0.02, 0.26, 0, 0.61, 0),
    pBox(c, 0.34, 0.03, 0.26, 0, 0.015, 0),
    pBox(inn, 0.3, 0.57, 0.006, 0, 0.32, -0.117)
  ];
  for (const y of [0.2, 0.4]) g.push(pBox(0xb9d3df, 0.3, 0.008, 0.21, 0, y, -0.012));
  // 우유 · 달걀 · 사과
  g.push(pBox(0xffffff, 0.06, 0.11, 0.06, -0.08, 0.459, 0), pBox(0x3a86d4, 0.062, 0.04, 0.062, -0.08, 0.45, 0));
  for (let i = 0; i < 3; i++) g.push(pBall(0xe9c79a, 0.024, 0.0 + i * 0.05, 0.232, 0.03, 1, 1.25, 1), pBall(0xe9c79a, 0.024, 0.0 + i * 0.05, 0.232, -0.03, 1, 1.25, 1));
  g.push(pBall(0xd0503a, 0.036, -0.06, 0.066, 0.02), pBall(0xd0503a, 0.036, 0.03, 0.066, 0.01), pRod(0x5a3d28, [-0.06, 0.095, 0.02], [-0.056, 0.112, 0.02], 0.004), pRod(0x5a3d28, [0.03, 0.095, 0.01], [0.034, 0.112, 0.01], 0.004));
  return mergeGeos(g);
}
/** 냉장고 문(경첩이 원점, +x 로 폭 0.34) */
export function fridgeDoorG(): G {
  return mergeGeos([pBox(0xcfd8dd, 0.34, 0.62, 0.025, 0.17, 0.31, 0.012), pBox(0x5a6068, 0.014, 0.2, 0.02, 0.31, 0.34, 0.034), pBox(0x25303a, 0.12, 0.09, 0.004, 0.14, 0.47, 0.026)]);
}

/** 나노 바이오 센서를 크게 키운 것(반지름 약 0.09): 알갱이 몸 + 사방에 난 Y 꼴 갈래 */
export function nanoG(): G {
  const g: G[] = [pBall(0xe8c23a, 0.055)];
  const dirs = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0.7, 0.7, 0), new THREE.Vector3(-0.7, 0.7, 0), new THREE.Vector3(0.7, -0.7, 0), new THREE.Vector3(-0.7, -0.7, 0), new THREE.Vector3(0, 0, 1)];
  for (const d of dirs) {
    d.normalize();
    const side = Math.abs(d.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(-d.y, d.x, 0);
    const p = (k: number, w: number): Pt => [d.x * k + side.x * w, d.y * k + side.y * w, d.z * k + side.z * w];
    g.push(pRod(0x3fb06a, p(0.05, 0), p(0.085, 0), 0.006), pRod(0x3fb06a, p(0.083, 0), p(0.108, 0.018), 0.005), pRod(0x3fb06a, p(0.083, 0), p(0.108, -0.018), 0.005));
  }
  return mergeGeos(g);
}
