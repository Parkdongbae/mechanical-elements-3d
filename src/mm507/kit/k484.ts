// 484 나선 날개 회전체 전용 키트 — 나선 날개 지오메트리·흐름 화살표·상태 식
// (설계표 docs/mm507-sheets/484.md · 키트 추가)
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { setMM } from './mm';

const NI = 96; // 한 바퀴를 나눈 칸 수
const NJ = 8; // 반지름 칸 수
const X0 = -0.8; // 날개 왼쪽 끝 x
const PITCH = 1.6; // 피치(한 바퀴 감긴 동안 나아간 길이)
const R0 = 0.18; // 안쪽 반지름(원통 겉 0.19 에 0.01 묻힘)
const R1 = 0.5; // 바깥 반지름
const HALF = 0.01; // 날개 반두께(축 방향)

/** 격자 점 — 가운데 면 (x_i, r_j·cos a_i, −r_j·sin a_i) 에 xOff 를 더한다 */
function gridPoint(i: number, j: number, xOff: number): THREE.Vector3 {
  const a = (2 * Math.PI * i) / NI;
  const r = R0 + ((R1 - R0) * j) / NJ;
  return new THREE.Vector3(X0 + (PITCH * i) / NI + xOff, r * Math.cos(a), -r * Math.sin(a));
}

/** 점 목록과 삼각형 목록을 한 절로 묶어 누적한다(면마다 점을 따로) */
function addSection(pos: number[], idx: number[], verts: THREE.Vector3[], tris: number[][]): void {
  const base = pos.length / 3;
  for (const p of verts) pos.push(p.x, p.y, p.z);
  for (const tri of tris) idx.push(base + tri[0]!, base + tri[1]!, base + tri[2]!);
}

/** 면 격자 점(가로 i, 세로 j 순) */
function gridVerts(xOff: number): THREE.Vector3[] {
  const verts: THREE.Vector3[] = [];
  for (let j = 0; j <= NJ; j++) for (let i = 0; i <= NI; i++) verts.push(gridPoint(i, j, xOff));
  return verts;
}

/** 면 격자 삼각형. reverse=false 면 법선 −x 쪽, true 면 +x 쪽 */
function gridTris(reverse: boolean): number[][] {
  const tris: number[][] = [];
  const w = NI + 1;
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      const a = j * w + i;
      const b = (j + 1) * w + i;
      const c = a + 1;
      const d = b + 1;
      if (reverse) tris.push([a, c, b], [c, d, b]);
      else tris.push([a, b, c], [c, b, d]);
    }
  }
  return tris;
}

/**
 * 나선 날개 지오메트리.
 * side −1: 흐름을 받는 앞면(x −0.010, 법선 −x 쪽) + 바깥 테(j 8 띠) + 두 끝 모서리(i 0·96 띠) 한 덩어리.
 * side 1: 뒷면(x +0.010, 법선 +x 쪽)만.
 * 재질은 paint(...).side = THREE.DoubleSide 로 둔다(뒤집힌 삼각형이 있어도 비어 보이지 않게).
 */
export function helicoid484(side: -1 | 1): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  if (side === -1) {
    addSection(pos, idx, gridVerts(-HALF), gridTris(false));
    // 바깥 테: 앞면 가장자리 ↔ 뒷면 가장자리 띠(법선 바깥쪽)
    const rimF: THREE.Vector3[] = [];
    const rimB: THREE.Vector3[] = [];
    for (let i = 0; i <= NI; i++) {
      rimF.push(gridPoint(i, NJ, -HALF));
      rimB.push(gridPoint(i, NJ, HALF));
    }
    const rimTris: number[][] = [];
    const w = NI + 1;
    for (let i = 0; i < NI; i++) rimTris.push([i, w + i, i + 1], [i + 1, w + i, w + i + 1]);
    addSection(pos, idx, [...rimF, ...rimB], rimTris);
    // 두 끝 모서리 띠(i 0 은 −z 쪽, i 96 은 +z 쪽 법선)
    for (const end of [0, NI] as const) {
      const colF: THREE.Vector3[] = [];
      const colB: THREE.Vector3[] = [];
      for (let j = 0; j <= NJ; j++) {
        colF.push(gridPoint(end, j, -HALF));
        colB.push(gridPoint(end, j, HALF));
      }
      const h = NJ + 1;
      const tris: number[][] = [];
      for (let j = 0; j < NJ; j++) {
        if (end === 0) tris.push([j, j + 1, h + j], [j + 1, h + j + 1, h + j]);
        else tris.push([j, h + j, j + 1], [j + 1, h + j, h + j + 1]);
      }
      addSection(pos, idx, [...colF, ...colB], tris);
    }
  } else {
    addSection(pos, idx, gridVerts(HALF), gridTris(true));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** +x 쪽을 보는 곧은 화살표(대 원기둥 r 0.016, 촉 원뿔 r 0.045·길이 0.11, 전체 길이 len, 원점 = 꼬리). 층 1·kind 'arrow' */
export function arrow484(len: number, color: number): THREE.Group {
  const grp = new THREE.Group();
  const mat = glow(color, 0.8);
  const shaft = new THREE.CylinderGeometry(0.016, 0.016, len - 0.11, 16);
  shaft.rotateZ(-Math.PI / 2);
  shaft.translate((len - 0.11) / 2, 0, 0);
  grp.add(mesh(shaft, mat));
  const head = new THREE.ConeGeometry(0.045, 0.11, 16);
  head.rotateZ(-Math.PI / 2);
  head.translate(len - 0.055, 0, 0);
  grp.add(mesh(head, mat));
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 흐름 점의 길 16 개 — 안쪽 r 0.27 여섯, 바깥 r 0.41 열(설계표 동작 절 그대로) */
const LANES: Array<{ r: number; phi: number }> = [
  { r: 0.27, phi: 40 },
  { r: 0.27, phi: 90 },
  { r: 0.27, phi: 140 },
  { r: 0.27, phi: 220 },
  { r: 0.27, phi: 270 },
  { r: 0.27, phi: 320 },
  { r: 0.41, phi: 20 },
  { r: 0.41, phi: 55 },
  { r: 0.41, phi: 90 },
  { r: 0.41, phi: 125 },
  { r: 0.41, phi: 160 },
  { r: 0.41, phi: 200 },
  { r: 0.41, phi: 235 },
  { r: 0.41, phi: 270 },
  { r: 0.41, phi: 305 },
  { r: 0.41, phi: 340 }
];

const D2R = Math.PI / 180;
/** mod 늘 0 이상(역회전 음수 t 도) */
const mod = (a: number, m: number): number => ((a % m) + m) % m;

/** 결정적 상태: 회전각(rad)과 흐름 점 128 개의 세계 좌표 */
export function state484(t: number): { angle: number; dots: Array<[number, number, number]> } {
  const angle = (Math.PI / 2) * t;
  const dots: Array<[number, number, number]> = [];
  for (const { r, phi } of LANES) {
    const p = phi * D2R;
    const y = 1.1 + r * Math.cos(p);
    const z = 0.28 - r * Math.sin(p);
    const s = (PITCH * phi) / 360 + 0.72;
    for (let i = 0; i < 8; i++) dots.push([-1.6 + mod(s - 0.4 * i + 0.4 * t, 3.2), y, z]);
  }
  return { angle, dots };
}
