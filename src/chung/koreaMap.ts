// 로비 가운데 조형물: 한반도 산업 지도(낮은 입체 지도).
// 해안선·높은 땅은 경위도 좌표를 코드에 넣어 그린다(그림 파일·AI 그림 없음). 북쪽 = -z(방의 북쪽 벽).
// 축척: 위도 1도 ≈ 111 km. 지도 1 m = 약 180 km(1:180,000) — 높이는 보이게 부풀렸다.
// 지도 가운데(LON0, LAT0)는 제주 남쪽 끝과 두만강 북쪽 끝의 가운데 — 원판 안을 가장 넓게 쓴다.
// 위에 경부고속도로(서울~대전~대구~경주~부산), 소양강댐·울산 조선소(미포만)·서산 방조제 자리에 작은 모형과 이름표.
// 이름표는 바다 쪽으로 띄워 지시선(가는 기둥)으로 현장과 잇는다 — 서로 가리지 않게.

import * as THREE from 'three';
import { mergeStatic } from '../musk/kit/merge';
import { darkMetal, emissive, gloss, matte, stainless } from '../musk/kit/mats';
import { FONT, roundRect, textPlane } from '../musk/kit/text';

/** 경도·위도 */
type LL = [number, number];

/**
 * 본토 해안선 + 북쪽 강 경계. 압록강 하구에서 시계 방향(북쪽 경계 → 동해안 → 남해안 → 서해안).
 * 큰 굴곡(동한만·영일만·울산만·진해만·여수반도·고흥반도·해남·변산반도·천수만·태안반도·가로림만·아산만·경기만·
 * 해주만·옹진반도·장산곶·대동강 하구)을 따로 찍었다.
 */
const COAST: LL[] = [
  // 압록강(하구 → 상류)
  [124.33, 39.98], [124.4, 40.08], [124.48, 40.15], [124.56, 40.21], [124.65, 40.27], [124.73, 40.33], [124.82, 40.39], [124.9, 40.45],
  [125.0, 40.49], [125.1, 40.53], [125.2, 40.58], [125.29, 40.63], [125.38, 40.68], [125.47, 40.73], [125.56, 40.78], [125.65, 40.84],
  [125.74, 40.89], [125.83, 40.94], [125.93, 40.99], [126.02, 41.04], [126.11, 41.08], [126.2, 41.11], [126.32, 41.17], [126.42, 41.25],
  [126.51, 41.33], [126.6, 41.43], [126.68, 41.52], [126.76, 41.61], [126.84, 41.7], [126.92, 41.78], [127.0, 41.74], [127.08, 41.69],
  [127.17, 41.63], [127.26, 41.57], [127.35, 41.51], [127.45, 41.47], [127.55, 41.44], [127.66, 41.43], [127.77, 41.42], [127.88, 41.42],
  [127.98, 41.41], [128.08, 41.4], [128.18, 41.41], [128.25, 41.48], [128.29, 41.56], [128.27, 41.65], [128.24, 41.73], [128.19, 41.81],
  [128.14, 41.89], [128.08, 41.99],
  // 두만강(백두산 → 하구)
  [128.19, 42.02], [128.3, 42.02], [128.42, 42.01], [128.55, 42.0], [128.68, 42.03], [128.8, 42.05], [128.92, 42.09], [129.02, 42.14],
  [129.12, 42.19], [129.21, 42.24], [129.3, 42.31], [129.4, 42.37], [129.5, 42.41], [129.6, 42.43], [129.7, 42.45], [129.77, 42.52],
  [129.8, 42.62], [129.78, 42.72], [129.82, 42.82], [129.88, 42.91], [129.95, 42.97], [130.03, 42.97], [130.1, 42.92], [130.16, 42.85],
  [130.22, 42.77], [130.27, 42.69], [130.35, 42.63], [130.43, 42.57], [130.5, 42.5], [130.56, 42.43], [130.62, 42.37], [130.69, 42.29],
  // 동해안 북부(라선 → 청진 → 무수단 → 김책 → 단천 → 신포 → 함흥 → 동한만 → 원산 → 통천 → 고성)
  [130.6, 42.28], [130.5, 42.3], [130.41, 42.33], [130.35, 42.29], [130.29, 42.23], [130.2, 42.15], [130.1, 42.08], [130.02, 42.01],
  [129.94, 41.94], [129.86, 41.86], [129.79, 41.78], [129.73, 41.7], [129.68, 41.62], [129.65, 41.53], [129.66, 41.44], [129.69, 41.35],
  [129.72, 41.25], [129.74, 41.14], [129.74, 41.03], [129.73, 40.93], [129.72, 40.85], [129.62, 40.81], [129.52, 40.77], [129.41, 40.73],
  [129.3, 40.7], [129.19, 40.66], [129.09, 40.6], [129.0, 40.53], [128.91, 40.46], [128.8, 40.41], [128.69, 40.35], [128.58, 40.28],
  [128.47, 40.21], [128.37, 40.14], [128.27, 40.08], [128.18, 40.03], [128.07, 39.99], [127.96, 39.95], [127.85, 39.91], [127.74, 39.87],
  [127.64, 39.82], [127.56, 39.75], [127.49, 39.67], [127.41, 39.59], [127.33, 39.52], [127.27, 39.45], [127.25, 39.37], [127.3, 39.29],
  [127.37, 39.22], [127.43, 39.18], [127.49, 39.25], [127.53, 39.34], [127.58, 39.29], [127.6, 39.19], [127.66, 39.1], [127.74, 39.03],
  [127.83, 38.97], [127.92, 38.91], [128.01, 38.84], [128.1, 38.77], [128.19, 38.7], [128.27, 38.62], [128.35, 38.53], [128.42, 38.45],
  // 동해안 남부(속초 → 강릉 → 동해·삼척 → 울진 → 영덕 → 영일만 → 호미곶 → 감포 → 울산 → 부산)
  [128.49, 38.36], [128.55, 38.27], [128.6, 38.19], [128.65, 38.1], [128.72, 38.01], [128.79, 37.93], [128.86, 37.85], [128.93, 37.77],
  [129.0, 37.7], [129.06, 37.62], [129.11, 37.54], [129.16, 37.46], [129.22, 37.38], [129.28, 37.29], [129.33, 37.2], [129.36, 37.1],
  [129.39, 37.0], [129.42, 36.9], [129.44, 36.8], [129.45, 36.7], [129.43, 36.6], [129.41, 36.5], [129.4, 36.4], [129.39, 36.3],
  [129.38, 36.2], [129.41, 36.12], [129.38, 36.07], [129.36, 36.02], [129.42, 36.0], [129.49, 36.04], [129.57, 36.08], [129.57, 36.02],
  [129.55, 35.95], [129.52, 35.87], [129.49, 35.79], [129.47, 35.71], [129.46, 35.63], [129.45, 35.56], [129.44, 35.49], [129.4, 35.47],
  [129.37, 35.51], [129.35, 35.47], [129.37, 35.41], [129.36, 35.35], [129.3, 35.29], [129.24, 35.23], [129.17, 35.16], [129.1, 35.12],
  [129.06, 35.07], [129.0, 35.06], [128.95, 35.06],
  // 남해안(낙동강 하구 → 진해만 → 통영 → 사천만 → 광양만 → 여수반도 → 순천만 → 고흥반도 → 보성만 → 강진만 → 해남 땅끝 → 목포)
  [128.88, 35.04], [128.82, 35.05], [128.75, 35.11], [128.67, 35.09], [128.6, 35.14], [128.57, 35.2], [128.53, 35.12], [128.47, 35.06],
  [128.43, 34.99], [128.42, 34.92], [128.44, 34.84], [128.38, 34.86], [128.32, 34.92], [128.26, 34.96], [128.18, 34.93], [128.1, 35.0],
  [128.03, 34.95], [127.96, 34.99], [127.87, 35.01], [127.78, 34.97], [127.7, 34.93], [127.65, 34.86], [127.7, 34.79], [127.74, 34.71],
  [127.76, 34.63], [127.69, 34.62], [127.63, 34.68], [127.58, 34.75], [127.52, 34.83], [127.45, 34.84], [127.39, 34.79], [127.41, 34.71],
  [127.46, 34.62], [127.48, 34.53], [127.42, 34.48], [127.35, 34.51], [127.28, 34.58], [127.22, 34.65], [127.15, 34.71], [127.08, 34.68],
  [127.02, 34.61], [126.95, 34.56], [126.87, 34.52], [126.8, 34.58], [126.76, 34.5], [126.72, 34.43], [126.66, 34.37], [126.6, 34.33],
  [126.53, 34.3], [126.49, 34.37], [126.44, 34.45], [126.41, 34.53], [126.39, 34.62], [126.4, 34.7], [126.37, 34.79],
  // 서해안 남부(무안 → 영광 → 변산반도 → 새만금 → 군산 → 보령 → 천수만 → 안면도 → 태안반도 → 가로림만 → 아산만 → 경기만)
  [126.3, 34.86], [126.29, 34.95], [126.34, 35.03], [126.42, 35.08], [126.43, 35.18], [126.41, 35.28], [126.45, 35.37], [126.49, 35.45],
  [126.56, 35.52], [126.62, 35.57], [126.53, 35.59], [126.47, 35.64], [126.5, 35.71], [126.55, 35.79], [126.59, 35.88], [126.63, 35.96],
  [126.72, 36.01], [126.64, 36.05], [126.58, 36.12], [126.55, 36.2], [126.53, 36.29], [126.52, 36.38], [126.52, 36.47], [126.5, 36.56],
  [126.47, 36.65], [126.42, 36.64], [126.39, 36.57], [126.38, 36.49], [126.38, 36.41], [126.33, 36.44], [126.3, 36.51], [126.27, 36.58],
  [126.21, 36.65], [126.14, 36.73], [126.12, 36.81], [126.14, 36.89], [126.18, 36.95], [126.24, 37.0], [126.31, 36.99], [126.37, 36.9],
  [126.43, 36.93], [126.44, 37.0], [126.52, 37.03], [126.61, 36.99], [126.7, 36.96], [126.79, 36.94], [126.88, 36.93], [126.84, 37.0],
  [126.76, 37.04], [126.7, 37.1], [126.67, 37.18], [126.7, 37.26], [126.72, 37.33], [126.65, 37.38], [126.6, 37.44], [126.62, 37.52],
  [126.58, 37.6], [126.6, 37.68], [126.64, 37.75],
  // 경기만 북쪽·황해도 남쪽(한강 하구 북안 → 해주만 → 옹진반도 → 장산곶)
  [126.56, 37.81], [126.46, 37.84], [126.36, 37.83], [126.25, 37.8], [126.14, 37.78], [126.03, 37.8], [125.94, 37.8], [125.86, 37.87],
  [125.8, 37.95], [125.72, 38.03], [125.66, 37.95], [125.62, 37.86], [125.57, 37.78], [125.5, 37.72], [125.41, 37.74], [125.31, 37.79],
  [125.2, 37.84], [125.08, 37.86], [124.97, 37.92], [124.87, 37.99], [124.8, 38.06], [124.76, 38.13],
  // 황해도 북쪽 → 대동강 하구 → 평안도 해안 → 압록강 하구
  [124.84, 38.2], [124.93, 38.28], [125.03, 38.36], [125.13, 38.44], [125.22, 38.52], [125.3, 38.6], [125.38, 38.67], [125.5, 38.71],
  [125.39, 38.76], [125.33, 38.83], [125.3, 38.92], [125.31, 39.02], [125.36, 39.12], [125.42, 39.22], [125.47, 39.32], [125.49, 39.43],
  [125.46, 39.53], [125.38, 39.6], [125.28, 39.65], [125.17, 39.68], [125.05, 39.7], [124.93, 39.71], [124.8, 39.74], [124.68, 39.77],
  [124.58, 39.82], [124.49, 39.87], [124.41, 39.92]
];

/** 섬들(본토와 따로) — 강화도·거제도·남해도·진도·완도 */
const ISLANDS: LL[][] = [
  // 강화도
  [[126.41, 37.72], [126.47, 37.78], [126.54, 37.76], [126.55, 37.69], [126.52, 37.62], [126.45, 37.6], [126.4, 37.65]],
  // 거제도
  [[128.5, 34.98], [128.58, 35.02], [128.66, 34.99], [128.72, 34.92], [128.73, 34.83], [128.68, 34.75], [128.6, 34.71], [128.54, 34.77], [128.51, 34.86]],
  // 남해도
  [[127.85, 34.9], [127.95, 34.92], [128.04, 34.88], [128.06, 34.8], [128.0, 34.73], [127.92, 34.7], [127.85, 34.75], [127.83, 34.83]],
  // 진도
  [[126.13, 34.52], [126.22, 34.56], [126.31, 34.54], [126.35, 34.47], [126.3, 34.39], [126.2, 34.36], [126.12, 34.4], [126.1, 34.47]],
  // 완도
  [[126.66, 34.36], [126.74, 34.37], [126.8, 34.32], [126.76, 34.27], [126.68, 34.28]]
];

/** 제주도(동서로 긴 타원에 가까운 섬, 서쪽 고산 → 북쪽 제주시 → 동쪽 성산 → 남쪽 서귀포) */
const JEJU: LL[] = [
  [126.16, 33.29], [126.19, 33.36], [126.25, 33.42], [126.32, 33.46], [126.41, 33.49], [126.52, 33.52], [126.63, 33.54], [126.73, 33.56],
  [126.83, 33.55], [126.91, 33.5], [126.95, 33.46], [126.92, 33.41], [126.86, 33.34], [126.77, 33.3], [126.67, 33.26], [126.56, 33.24],
  [126.45, 33.23], [126.35, 33.22], [126.26, 33.2], [126.2, 33.23]
];

/** 울릉도(지름 약 10 km) */
const ULLEUNG: LL[] = [
  [130.8, 37.5], [130.83, 37.535], [130.87, 37.545], [130.91, 37.525], [130.92, 37.49], [130.89, 37.46], [130.85, 37.455], [130.81, 37.47]
];

/** 독도(동도·서도) — 실제로는 지도 축척에서 2 mm 도 안 되어 보이게 조금 키운 점으로 둔다 */
const DOKDO: LL[] = [
  [131.865, 37.241],
  [131.871, 37.24]
];

/** 산지(가운데 높이) — 낭림산맥·개마고원·함경산맥에서 태백산맥(동해안 쪽으로 치우침)·소백산맥으로. 제주 한라산 둘레 */
const HIGH: LL[][] = [
  [
    [126.0, 40.88], [126.4, 41.1], [126.9, 41.6], [127.5, 41.33], [128.1, 41.3], [128.35, 41.62], [128.28, 41.88], [128.8, 41.96],
    [129.3, 42.17], [129.62, 42.3], [129.55, 41.92], [129.46, 41.52], [129.52, 41.08], [129.32, 40.86], [128.88, 40.62], [128.42, 40.36],
    [127.96, 40.16], [127.6, 40.02], [127.38, 39.78], [127.12, 39.5], [127.2, 39.15], [127.55, 38.95], [127.95, 38.7], [128.3, 38.4],
    [128.5, 38.05], [128.75, 37.7], [128.97, 37.36], [129.16, 37.0], [129.26, 36.62], [129.2, 36.26], [129.05, 35.98], [128.85, 36.22],
    [128.65, 36.58], [128.35, 36.62], [128.02, 36.3], [127.96, 35.9], [127.92, 35.46], [127.86, 35.2], [127.55, 35.17], [127.44, 35.4],
    [127.58, 35.8], [127.7, 36.2], [127.85, 36.6], [128.2, 36.95], [128.35, 37.18], [128.2, 37.5], [127.95, 37.85], [127.7, 38.2],
    [127.45, 38.55], [127.2, 38.9], [126.95, 39.2], [126.6, 39.5], [126.4, 39.9], [126.2, 40.3], [125.95, 40.6]
  ],
  [[126.38, 33.33], [126.5, 33.4], [126.66, 33.4], [126.74, 33.34], [126.6, 33.3], [126.45, 33.29]]
];

/** 더 높은 땅 — 개마고원·함경산맥, 태백산맥 가운데(설악산~태백산), 지리산, 한라산 */
const PEAKS: LL[][] = [
  [[127.3, 40.85], [127.9, 41.15], [128.6, 41.3], [129.0, 41.75], [129.3, 41.75], [129.2, 41.2], [128.75, 40.8], [128.1, 40.6], [127.6, 40.6]],
  [[128.25, 38.35], [128.45, 38.1], [128.7, 37.7], [128.98, 37.3], [129.06, 37.0], [128.88, 36.95], [128.6, 37.35], [128.35, 37.75], [128.15, 38.1]],
  [[127.58, 35.24], [127.8, 35.42], [127.84, 35.26], [127.7, 35.22]],
  [[126.48, 33.35], [126.56, 33.38], [126.6, 33.35], [126.52, 33.33]]
];

/** 경부고속도로(서울 양재 → 수원 → 천안 → 청주 → 대전 → 옥천 → 영동 → 김천 → 구미 → 대구 → 영천 → 경주 → 언양 → 양산 → 부산) */
const EXPRESSWAY: LL[] = [
  [127.04, 37.47], [127.07, 37.38], [127.08, 37.27], [127.07, 37.16], [127.1, 36.98], [127.15, 36.81], [127.27, 36.71], [127.38, 36.6],
  [127.42, 36.45], [127.45, 36.36], [127.58, 36.3], [127.76, 36.19], [127.95, 36.15], [128.12, 36.12], [128.34, 36.11], [128.42, 36.0],
  [128.53, 35.92], [128.65, 35.88], [128.8, 35.92], [128.94, 35.96], [129.07, 35.9], [129.2, 35.84], [129.17, 35.7], [129.12, 35.57],
  [129.08, 35.45], [129.04, 35.34], [129.07, 35.25]
];

export const SITES = {
  seoul: [126.98, 37.57] as LL,
  daejeon: [127.38, 36.35] as LL,
  daegu: [128.6, 35.87] as LL,
  busan: [129.06, 35.17] as LL,
  dam: [127.81, 37.95] as LL,
  yard: [129.43, 35.5] as LL,
  seosan: [126.445, 36.6] as LL,
  baekdu: [128.08, 42.0] as LL
};

/** 지도 가운데: 제주 남쪽 끝(33.2°N)과 두만강 북쪽 끝(43.0°N)의 가운데쯤 */
const LON0 = 128.1;
const LAT0 = 38.1;
/** 지도 1 m 에 들어가는 실제 거리(m) */
export const MAP_SCALE = 180000;
const K = 111000 / MAP_SCALE; // 위도 1도 → 지도 m
const COSL = Math.cos((LAT0 * Math.PI) / 180);

/** 경위도 → 지도 평면 [x, z](m, 지도 가운데 원점, 북쪽 = -z) */
export function project([lon, lat]: LL): [number, number] {
  return [(lon - LON0) * COSL * K, -(lat - LAT0) * K];
}

function inside(pt: [number, number], poly: [number, number][]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i]!;
    const [xj, zj] = poly[j]!;
    if (zi > pt[1] !== zj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/** Chaikin 한 번 — 꺾인 해안선을 조금 부드럽게 */
function smooth(pts: [number, number][], times = 1): [number, number][] {
  let p = pts;
  for (let t = 0; t < times; t++) {
    const out: [number, number][] = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i]!;
      const b = p[(i + 1) % p.length]!;
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    p = out;
  }
  return p;
}

/** 지도 평면 → 3D 모양(Shape 는 x-y 평면, y = -z 로 넣고 나중에 눕힌다) */
function shapeOf(pts: [number, number][]): THREE.Shape {
  const s = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  s.closePath();
  return s;
}

/** 위로 솟는 판(밑면 y = y0, 높이 h) */
function slab(pts: [number, number][], y0: number, h: number, mat: THREE.Material, bevel = 0.01): THREE.Mesh {
  const g = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 2, curveSegments: 4 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0 + bevel, 0);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** 바다 판 그림(경위선·물결 무늬) */
function seaTexture(bright: boolean, R: number): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S / 2);
  gr.addColorStop(0, bright ? '#5d8fb8' : '#163a5c');
  gr.addColorStop(1, bright ? '#3f6f99' : '#0a2038');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  const px = S / (2 * R); // px / m
  // 경위선(1도 간격)
  g.strokeStyle = bright ? 'rgba(255,255,255,0.28)' : 'rgba(150,200,255,0.22)';
  g.lineWidth = 1.5;
  g.font = `600 15px ${FONT}`;
  g.fillStyle = bright ? 'rgba(255,255,255,0.75)' : 'rgba(170,210,255,0.6)';
  g.textBaseline = 'bottom';
  g.textAlign = 'left';
  for (let lon = 121; lon <= 134; lon++) {
    const [x] = project([lon, LAT0]);
    g.beginPath();
    g.moveTo(S / 2 + x * px, 0);
    g.lineTo(S / 2 + x * px, S);
    g.stroke();
  }
  for (let lat = 32; lat <= 44; lat++) {
    const [, z] = project([LON0, lat]);
    g.beginPath();
    g.moveTo(0, S / 2 + z * px);
    g.lineTo(S, S / 2 + z * px);
    g.stroke();
    if (lat % 2 === 0) g.fillText(`북위 ${lat}°`, S / 2 + project([131.3, lat])[0] * px, S / 2 + z * px - 3);
  }
  // 잔물결
  g.strokeStyle = bright ? 'rgba(255,255,255,0.10)' : 'rgba(120,180,255,0.08)';
  g.lineWidth = 2;
  for (let i = 0; i < 90; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 12543.123) % 1;
    const cx = Math.abs(x) * S;
    const cy = Math.abs(y) * S;
    g.beginPath();
    g.arc(cx, cy, 14 + (i % 4) * 6, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 이름표(늘 카메라를 보는 판 — 짙은 바탕 + 흰 글자, 두 모드 모두 읽힘) */
function label(text: string, color: string, sub?: string): THREE.Sprite {
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  const F = 44;
  g.font = `800 ${F}px ${FONT}`;
  const w1 = g.measureText(text).width;
  g.font = `600 ${F * 0.62}px ${FONT}`;
  const w2 = sub ? g.measureText(sub).width : 0;
  const W = Math.ceil(Math.max(w1, w2) + 56);
  const H = sub ? 112 : 72;
  c.width = W;
  c.height = H;
  g.fillStyle = 'rgba(12,16,24,0.88)';
  roundRect(g, 2, 2, W - 4, H - 4, 18);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 3;
  roundRect(g, 2, 2, W - 4, H - 4, 18);
  g.stroke();
  g.fillStyle = color;
  g.fillRect(16, 16, 6, H - 32);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = `800 ${F}px ${FONT}`;
  g.fillStyle = '#ffffff';
  g.fillText(text, 34, sub ? 38 : H / 2 + 1);
  if (sub) {
    g.font = `600 ${F * 0.62}px ${FONT}`;
    g.fillStyle = '#c9d3e2';
    g.fillText(sub, 34, 82);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  const h = sub ? 0.2 : 0.13;
  s.scale.set((h * W) / H, h, 1);
  s.center.set(0.5, 0);
  s.renderOrder = 4;
  return s;
}

export interface KoreaMapText {
  road: string;
  roadNote: string;
  seoul: string;
  busan: string;
  dam: string;
  yard: string;
  seosan: string;
  title: string;
  scale: string;
}

export interface KoreaMap {
  object: THREE.Group;
  /** 지도 윗면(바다 판) 높이 */
  top: number;
  tick(t: number): void;
}

/** 조형물에 쓴 해안선 점 수(검증용) */
export const COAST_POINTS = COAST.length + ISLANDS.reduce((n, p) => n + p.length, 0) + JEJU.length + ULLEUNG.length + DOKDO.length;

/**
 * 조형물 전체: 둥근 받침(높이 top) + 바다 판 + 땅(세 겹 등고) + 해안선 빛 + 고속도로 + 현장 모형 + 이름표.
 * R = 받침 반지름.
 */
export function buildKoreaMap(o: { R: number; top: number; bright: boolean; color: number; text: KoreaMapText }): KoreaMap {
  const { R, top, bright, color, text } = o;
  const g = new THREE.Group();
  // ── 받침: 두 단 + 빛 테
  const base = new THREE.Group();
  const plinthM = bright ? new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.55, metalness: 0.1 }) : darkMetal({ color: 0x171b22, rough: 0.28 });
  const step = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.35, R + 0.4, 0.16, 96), plinthM);
  step.position.y = 0.08;
  step.receiveShadow = true;
  base.add(step);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R - 0.12, top - 0.16 - 0.04, 96), plinthM);
  body.position.y = 0.16 + (top - 0.2) / 2;
  body.castShadow = body.receiveShadow = true;
  base.add(body);
  const rimM = bright ? new THREE.MeshStandardMaterial({ color: 0x2b3240, metalness: 0.7, roughness: 0.3 }) : darkMetal({ color: 0x0e1116, rough: 0.2 });
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.06, R, 0.04, 96), rimM);
  lip.position.y = top - 0.02;
  base.add(lip);
  for (const [y, r] of [
    [0.16, R + 0.355],
    [top, R + 0.065]
  ] as const) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 6, 160), emissive(color, bright ? 1.2 : 3.2));
    t.rotation.x = Math.PI / 2;
    t.position.y = y + 0.002;
    base.add(t);
  }
  g.add(base);
  // ── 바다 판(테 안쪽, 테 윗면보다 3 mm 위)
  const SEA_Y = top + 0.003;
  const sea = new THREE.Mesh(new THREE.CircleGeometry(R - 0.02, 96), new THREE.MeshStandardMaterial({ map: seaTexture(bright, R - 0.02), roughness: 0.55, metalness: 0.05 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = SEA_Y;
  sea.receiveShadow = true;
  g.add(sea);
  // ── 땅 세 겹(낮은 땅 → 산지 → 높은 산지). 높이는 부풀렸다
  const coast = smooth(COAST.map(project), 1);
  const isles = [...ISLANDS, JEJU, ULLEUNG].map((p) => smooth(p.map(project), 1));
  const highs = HIGH.map((p) => smooth(p.map(project), 1));
  const peaks = PEAKS.map((p) => smooth(p.map(project), 1));
  const H0 = 0.07;
  const H1 = 0.06;
  const H2 = 0.06;
  const landM = matte(bright ? 0xdccfae : 0xd6ccb4, 0.8);
  const highM = matte(bright ? 0xc2ad85 : 0xbfae8a, 0.8);
  const peakM = matte(bright ? 0xa08860 : 0xa48d66, 0.8);
  const land = new THREE.Group();
  land.add(slab(coast, SEA_Y + 0.001, H0 - 0.001, landM, 0.01));
  for (const p of isles) land.add(slab(p, SEA_Y + 0.001, H0 - 0.001, landM, 0.006));
  // 독도: 동도·서도 두 바위(실제 크기로는 보이지 않아 지름 약 1.6 cm 로 키움)
  for (const d of DOKDO) {
    const [x, z] = project(d);
    const rock = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.008, 0.05, 10), landM);
    rock.position.set(x, SEA_Y + 0.025, z);
    land.add(rock);
  }
  for (const p of highs) land.add(slab(p, SEA_Y + H0 - 0.006, H1, highM, 0.01));
  for (const p of peaks) land.add(slab(p, SEA_Y + H0 + H1 - 0.012, H2, peakM, 0.01));
  // 백두산(작은 원뿔 + 화구호)
  const [bx, bz] = project(SITES.baekdu);
  const bdY = SEA_Y + H0 - 0.006;
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.085, 0.15, 28, 1, true), peakM);
  cone.position.set(bx + 0.03, bdY + 0.075, bz + 0.03);
  land.add(cone);
  const lake = new THREE.Mesh(new THREE.CircleGeometry(0.029, 20), gloss(0x2f6fa8, 0.1));
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(bx + 0.03, bdY + 0.14, bz + 0.03);
  land.add(lake);
  // 해안선 빛(땅 밑면 가장자리)
  const ring = (pts: [number, number][], y: number): THREE.BufferGeometry => {
    const v = pts.map(([x, z]) => new THREE.Vector3(x, y, z));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v, true), v.length * 2, 0.005, 4, true);
  };
  const glowM = emissive(bright ? 0xffffff : 0x9fd2ff, bright ? 0.6 : 1.6, bright ? 0xffffff : 0x000000);
  for (const p of [coast, ...isles]) {
    const m = new THREE.Mesh(ring(p, SEA_Y + 0.004), glowM);
    m.userData.noAO = true;
    land.add(m);
  }
  mergeStatic(land);
  g.add(land);

  /** 그 자리 땅 윗면 높이 */
  const groundY = (p: [number, number]): number => {
    if (peaks.some((pk) => inside(p, pk))) return SEA_Y + H0 + H1 + H2 - 0.012;
    if (highs.some((h) => inside(p, h))) return SEA_Y + H0 + H1 - 0.006;
    if (inside(p, coast) || isles.some((h) => inside(p, h))) return SEA_Y + H0;
    return SEA_Y;
  };

  // ── 경부고속도로: 땅 위에 얹힌 빛나는 길 + 흐르는 차 불빛
  const road: THREE.Vector3[] = [];
  const ex = EXPRESSWAY.map(project);
  for (let i = 0; i < ex.length - 1; i++) {
    const a = ex[i]!;
    const b = ex[i + 1]!;
    const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.012));
    for (let k = 0; k < n; k++) {
      const p: [number, number] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      road.push(new THREE.Vector3(p[0], groundY(p) + 0.008, p[1]));
    }
  }
  const last = ex[ex.length - 1]!;
  road.push(new THREE.Vector3(last[0], groundY(last) + 0.008, last[1]));
  const roadCurve = new THREE.CatmullRomCurve3(road, false, 'catmullrom', 0.2);
  const roadM = emissive(0xffb53d, bright ? 2.2 : 4, 0x7a4a00);
  const roadMesh = new THREE.Mesh(new THREE.TubeGeometry(roadCurve, road.length, 0.011, 6, false), roadM);
  roadMesh.castShadow = false;
  g.add(roadMesh);
  // 차 불빛(길을 따라 움직이는 작은 점)
  const carM = emissive(0xffffff, 5, 0xffffff);
  const cars = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 8, 6), carM, 10);
  cars.frustumCulled = false;
  g.add(cars);
  // 도시 점: 서울·부산(크게), 대전·대구(작게 — 고속도로가 지나는 곳)
  const cityM = emissive(0xffffff, bright ? 1.2 : 3, 0xffffff);
  const city = (p: LL, r: number): THREE.Mesh => {
    const [x, z] = project(p);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.02, 20), cityM);
    m.position.set(x, groundY([x, z]) + 0.01, z);
    return m;
  };
  g.add(city(SITES.seoul, 0.028), city(SITES.busan, 0.028), city(SITES.daejeon, 0.018), city(SITES.daegu, 0.018));

  // ── 현장 모형(지도 축척보다 크게 만든 표시 모형)
  const sites = new THREE.Group();
  // 소양강댐: 흙과 돌로 쌓은 사다리꼴 둑 + 뒤 호수
  {
    const [x, z] = project(SITES.dam);
    const y = groundY([x, z]);
    const s = new THREE.Shape();
    s.moveTo(-0.07, 0);
    s.lineTo(0.07, 0);
    s.lineTo(0.018, 0.05);
    s.lineTo(-0.018, 0.05);
    s.closePath();
    const dg = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false });
    dg.translate(0, 0, -0.08);
    const dam = new THREE.Mesh(dg, matte(0x8e877a, 0.9));
    dam.position.set(x, y, z);
    // 둑 마루는 북서~남동으로 놓이고, 물을 가둔 소양호는 둑 위쪽(북동쪽, 강 상류)에 있다
    dam.rotation.y = Math.PI / 4;
    dam.castShadow = true;
    sites.add(dam);
    const lakeG = new THREE.Group();
    // 호수 면은 호수 가운데 땅 높이(산지일 수 있음)보다 조금 위
    const lc: [number, number] = [x + Math.cos(Math.PI / 4) * 0.105, z - Math.sin(Math.PI / 4) * 0.105];
    lakeG.position.set(x, Math.max(y + 0.036, groundY(lc) + 0.004), z);
    lakeG.rotation.y = Math.PI / 4; // 바탕의 x 축 = 북동쪽
    const lakeM = new THREE.Mesh(new THREE.CircleGeometry(0.07, 24), gloss(0x2f78b8, 0.08));
    lakeM.rotation.x = -Math.PI / 2;
    lakeM.scale.set(1.5, 0.6, 1);
    lakeM.position.x = 0.105;
    lakeG.add(lakeM);
    sites.add(lakeG);
  }
  // 울산 조선소: 문 모양 크레인 + 작은 유조선(바다 위)
  {
    const [x, z] = project(SITES.yard);
    const y = groundY([x - 0.02, z]);
    const red = matte(0xc8382a, 0.6);
    const white = gloss(0xf2f4f6, 0.4);
    const cr = new THREE.Group();
    for (const dz of [-0.07, 0.07]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.012), red);
      leg.position.set(0, 0.08, dz);
      cr.add(leg);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.022, 0.18), white);
    beam.position.y = 0.17;
    cr.add(beam);
    const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.015, 0.03), red);
    trolley.position.set(0, 0.15, 0.02);
    cr.add(trolley);
    cr.position.set(x - 0.02, y, z);
    sites.add(cr);
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.13, 4, 10), new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.4, metalness: 0.3 }));
    hull.rotation.z = Math.PI / 2;
    hull.rotation.y = -0.4;
    hull.scale.set(1, 1, 1.6);
    hull.position.set(x + 0.1, SEA_Y + 0.012, z + 0.03);
    sites.add(hull);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.022, 0.026), white);
    bridge.position.set(x + 0.1 - Math.cos(0.4) * 0.07, SEA_Y + 0.04, z + 0.03 - Math.sin(0.4) * 0.07);
    sites.add(bridge);
  }
  // 서산 방조제: 천수만 북쪽을 가로막은 둑 + 가운데 틈에 댄 유조선
  {
    const [x, z] = project(SITES.seosan);
    const dyke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.012), matte(0x7d7468, 0.9));
    dyke.position.set(x, SEA_Y + 0.015, z);
    dyke.castShadow = true;
    sites.add(dyke);
    const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.03, 4, 8), new THREE.MeshStandardMaterial({ color: 0x5a2a20, roughness: 0.5 }));
    t.rotation.z = Math.PI / 2;
    t.position.set(x, SEA_Y + 0.012, z + 0.012);
    sites.add(t);
  }
  mergeStatic(sites);
  g.add(sites);

  // ── 이름표: 현장에서 바다 쪽으로 띄운 자리(at)에 세우고, 현장 → 이름표 밑까지 가는 지시선
  const pins = new THREE.Group();
  const poleM = stainless({ color: 0xd0d5db });
  const dotM = emissive(0xffffff, bright ? 1 : 2.5, 0xffffff);
  const tag = (p: LL, at: LL, name: string, col: string, sub: string | undefined, h: number): void => {
    const [x, z] = project(p);
    const y = groundY([x, z]);
    const [lx, lz] = project(at);
    const a = new THREE.Vector3(x, y + 0.004, z);
    // 지시선: 현장에서 산지보다 높이 곧게 올라간 뒤(가장 높은 땅 위 4 cm) 이름표 밑으로 비스듬히 — 산지에 묻히지 않게
    const m = new THREE.Vector3(x, SEA_Y + H0 + H1 + H2 + 0.04, z);
    const b = new THREE.Vector3(lx, SEA_Y + h, lz);
    for (const [p0, p1] of [
      [a, m],
      [m, b]
    ] as const) {
      const d = p1.clone().sub(p0);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, d.length(), 6), poleM);
      pole.position.copy(p0).add(p1).multiplyScalar(0.5);
      pole.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      pins.add(pole);
    }
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), dotM);
    foot.position.copy(a);
    pins.add(foot);
    const l = label(name, col, sub);
    l.position.copy(b);
    pins.add(l);
  };
  const amber = '#ffb53d';
  tag(SITES.seoul, [125.55, 37.3], text.seoul, '#ffffff', undefined, 0.3);
  tag(SITES.seosan, [125.2, 36.45], text.seosan, '#c9a77a', undefined, 0.28);
  tag(SITES.dam, [129.7, 38.7], text.dam, '#5fb0ff', undefined, 0.34);
  tag([128.12, 36.12], [130.2, 36.75], text.road, amber, text.roadNote, 0.32);
  tag(SITES.yard, [130.45, 35.6], text.yard, '#ff7a5a', undefined, 0.3);
  tag(SITES.busan, [129.15, 34.55], text.busan, '#ffffff', undefined, 0.26);
  g.add(pins);

  // 바다 판 남서쪽(황해): 지도 이름과 축척(누워 있는 글자, 바다 판보다 2 mm 위)
  const capColor = bright ? '#10263d' : '#d9e6f5';
  const [cx, cz] = project([124.55, 34.95]);
  const cap = textPlane(text.title, 0.2, { size: 64, weight: 900, color: capColor });
  cap.rotation.x = -Math.PI / 2;
  cap.position.set(cx, SEA_Y + 0.002, cz);
  g.add(cap);
  const sc = textPlane(text.scale, 0.075, { size: 44, weight: 700, color: capColor });
  sc.rotation.x = -Math.PI / 2;
  sc.position.set(cx, SEA_Y + 0.002, cz + 0.19);
  g.add(sc);

  const tmp = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  return {
    object: g,
    top: SEA_Y,
    tick(t) {
      for (let i = 0; i < 10; i++) {
        const k = (((t * 0.045 + i / 10) % 1) + 1) % 1;
        roadCurve.getPointAt(i % 2 ? k : 1 - k, pos);
        pos.y += 0.008;
        tmp.makeTranslation(pos.x, pos.y, pos.z);
        cars.setMatrixAt(i, tmp);
      }
      cars.instanceMatrix.needsUpdate = true;
    }
  };
}
