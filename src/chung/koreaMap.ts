// 로비 가운데 조형물: 한반도 산업 지도(낮은 입체 지도).
// 해안선·높은 땅은 경위도 좌표를 코드에 넣어 그린다(그림 파일·AI 그림 없음). 북쪽 = -z(방의 북쪽 벽).
// 축척: 위도 1도 ≈ 111 km. 지도 1 m = 약 220 km(1:220,000) — 높이는 보이게 부풀렸다.
// 위에 경부고속도로(서울~부산), 소양강댐·울산 조선소(미포만)·서산 방조제 자리에 작은 모형과 이름표.

import * as THREE from 'three';
import { mergeStatic } from '../musk/kit/merge';
import { darkMetal, emissive, gloss, matte, stainless } from '../musk/kit/mats';
import { FONT, roundRect, textPlane } from '../musk/kit/text';

/** 경도·위도 */
type LL = [number, number];

/** 본토 해안선 + 북쪽 강 경계(압록강 하구에서 시계 방향) */
const COAST: LL[] = [
  [124.36, 40.06], [124.7, 40.3], [125.05, 40.48], [125.4, 40.68], [125.65, 40.88], [125.95, 41.12], [126.15, 41.36],
  [126.45, 41.6], [126.75, 41.72], [127.1, 41.55], [127.5, 41.45], [127.95, 41.45], [128.15, 41.6], [128.3, 41.98],
  [128.6, 42.02], [128.95, 42.06], [129.25, 42.3], [129.45, 42.42], [129.75, 42.46], [129.95, 42.75], [130.2, 42.9],
  [130.45, 42.62], [130.6, 42.45], [130.69, 42.3],
  // 동해안(북 → 남)
  [130.5, 42.2], [130.3, 42.05], [130.05, 41.95], [129.85, 41.8], [129.72, 41.55], [129.7, 41.3], [129.55, 41.05],
  [129.4, 40.88], [129.2, 40.7], [128.9, 40.5], [128.6, 40.2], [128.3, 40.0], [127.95, 39.88], [127.65, 39.78],
  [127.5, 39.55], [127.4, 39.33], [127.45, 39.15], [127.6, 39.05], [127.85, 38.85], [128.1, 38.68], [128.35, 38.48],
  [128.5, 38.3], [128.62, 38.12], [128.8, 37.92], [128.92, 37.75], [129.05, 37.6], [129.18, 37.43], [129.3, 37.25],
  [129.37, 37.05], [129.42, 36.8], [129.43, 36.55], [129.4, 36.3], [129.45, 36.1], [129.57, 36.05], [129.5, 35.9],
  [129.45, 35.7], [129.45, 35.5], [129.38, 35.35], [129.25, 35.2], [129.1, 35.1],
  // 남해안(동 → 서, 들쭉날쭉한 바닷가)
  [128.95, 35.05], [128.75, 35.08], [128.65, 34.88], [128.5, 34.82], [128.4, 34.95], [128.25, 34.85], [128.05, 34.92],
  [127.9, 34.78], [127.75, 34.85], [127.7, 34.72], [127.55, 34.8], [127.45, 34.65], [127.3, 34.5], [127.15, 34.6],
  [127.0, 34.48], [126.85, 34.55], [126.75, 34.42], [126.6, 34.35], [126.48, 34.3], [126.42, 34.45], [126.3, 34.6],
  // 서해안(남 → 북)
  [126.38, 34.8], [126.3, 34.98], [126.38, 35.15], [126.45, 35.4], [126.5, 35.6], [126.6, 35.8], [126.7, 35.98],
  [126.6, 36.1], [126.55, 36.25], [126.52, 36.36], [126.56, 36.52], [126.48, 36.64], [126.4, 36.56], [126.35, 36.42],
  [126.29, 36.52], [126.18, 36.66], [126.13, 36.78], [126.2, 36.92], [126.36, 36.99], [126.55, 37.0], [126.8, 36.93],
  [126.92, 36.99], [126.78, 37.1], [126.68, 37.28], [126.6, 37.45], [126.55, 37.62], [126.45, 37.72], [126.15, 37.75],
  [125.9, 37.72], [125.62, 37.78], [125.35, 37.75], [125.1, 37.88], [124.85, 38.05], [124.95, 38.3], [125.2, 38.52],
  [125.15, 38.78], [125.35, 38.95], [125.3, 39.15], [125.1, 39.4], [124.95, 39.6], [124.7, 39.68], [124.5, 39.85]
];

/** 제주도 */
const JEJU: LL[] = Array.from({ length: 20 }, (_, i) => {
  const a = (i / 20) * Math.PI * 2;
  return [126.55 + Math.cos(a) * 0.38, 33.37 + Math.sin(a) * 0.15 + Math.cos(a) * 0.03] as LL;
});

/** 높은 땅(산지) 한 겹 — 북쪽 개마고원·낭림산맥에서 태백산맥·소백산맥으로 */
const HIGH: LL[] = [
  [125.55, 40.5], [126.2, 41.15], [127.1, 41.3], [128.1, 41.45], [128.9, 41.85], [129.7, 42.25], [129.7, 41.85],
  [129.3, 41.0], [128.7, 40.45], [127.9, 40.05], [127.5, 39.6], [127.35, 39.1], [127.8, 38.65], [128.3, 38.2],
  [128.65, 37.7], [129.0, 37.2], [129.15, 36.6], [128.95, 36.1], [128.4, 35.8], [127.9, 35.55], [127.55, 35.3],
  [127.4, 35.45], [127.75, 35.85], [128.15, 36.2], [128.4, 36.6], [128.2, 37.1], [127.9, 37.6], [127.5, 38.1],
  [126.9, 38.5], [126.7, 39.1], [126.6, 39.6], [126.0, 39.95]
];

/** 더 높은 땅 — 개마고원, 태백산맥 가운데, 지리산 */
const PEAKS: LL[][] = [
  [[127.4, 41.05], [128.2, 41.3], [128.75, 41.6], [129.0, 41.3], [128.45, 40.85], [127.8, 40.72]],
  [[128.4, 37.95], [128.72, 37.5], [128.88, 37.0], [128.62, 36.95], [128.38, 37.45]],
  [[127.5, 35.32], [127.82, 35.42], [127.78, 35.24], [127.58, 35.2]]
];

/** 경부고속도로(서울 양재 → 부산) 지나는 곳 */
const EXPRESSWAY: LL[] = [
  [127.03, 37.48], [127.05, 37.27], [127.08, 37.15], [127.15, 36.8], [127.4, 36.55], [127.43, 36.36], [127.58, 36.3],
  [127.88, 36.23], [128.1, 36.13], [128.35, 36.1], [128.42, 36.0], [128.6, 35.89], [128.94, 35.95], [129.2, 35.83],
  [129.13, 35.55], [129.08, 35.25]
];

export const SITES = {
  seoul: [126.98, 37.57] as LL,
  busan: [129.06, 35.18] as LL,
  dam: [127.81, 37.95] as LL,
  yard: [129.43, 35.51] as LL,
  seosan: [126.47, 36.585] as LL,
  baekdu: [128.4, 41.85] as LL
};

const LON0 = 127.5;
const LAT0 = 38.0;
/** 지도 1 m 에 들어가는 실제 거리(m) */
export const MAP_SCALE = 220000;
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
    if (lat % 2 === 0) g.fillText(`${lat}°N`, S / 2 + project([123.4, lat])[0] * px, S / 2 + z * px - 3);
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
  const sea = new THREE.Mesh(new THREE.CircleGeometry(R - 0.02, 96), new THREE.MeshStandardMaterial({ map: seaTexture(bright, R - 0.02), roughness: 0.25, metalness: 0.1 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = SEA_Y;
  sea.receiveShadow = true;
  g.add(sea);
  // ── 땅 세 겹(낮은 땅 → 산지 → 높은 산지). 높이는 부풀렸다
  const coast = smooth(COAST.map(project), 1);
  const jeju = smooth(JEJU.map(project), 1);
  const high = smooth(HIGH.map(project), 1);
  const peaks = PEAKS.map((p) => smooth(p.map(project), 1));
  const H0 = 0.08;
  const H1 = 0.07;
  const H2 = 0.07;
  const landM = matte(bright ? 0xdccfae : 0xd6ccb4, 0.8);
  const highM = matte(bright ? 0xc2ad85 : 0xbfae8a, 0.8);
  const peakM = matte(bright ? 0xa08860 : 0xa48d66, 0.8);
  const land = new THREE.Group();
  land.add(slab(coast, SEA_Y + 0.001, H0 - 0.001, landM, 0.012));
  land.add(slab(jeju, SEA_Y + 0.001, H0 - 0.001, landM, 0.01));
  land.add(slab(high, SEA_Y + H0 - 0.006, H1, highM, 0.01));
  for (const p of peaks) land.add(slab(p, SEA_Y + H0 + H1 - 0.012, H2, peakM, 0.01));
  // 백두산(작은 원뿔 + 화구호)
  const [bx, bz] = project(SITES.baekdu);
  const bdY = SEA_Y + H0 - 0.006;
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.085, 0.16, 28, 1, true), peakM);
  cone.position.set(bx, bdY + 0.08, bz);
  land.add(cone);
  const lake = new THREE.Mesh(new THREE.CircleGeometry(0.029, 20), gloss(0x2f6fa8, 0.1));
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(bx, bdY + 0.15, bz);
  land.add(lake);
  // 해안선 빛(땅 윗면 가장자리)
  const ring = (pts: [number, number][], y: number): THREE.BufferGeometry => {
    const v = pts.map(([x, z]) => new THREE.Vector3(x, y, z));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v, true), v.length * 2, 0.006, 4, true);
  };
  const coastGlow = new THREE.Mesh(ring(coast, SEA_Y + 0.004), emissive(bright ? 0xffffff : 0x9fd2ff, bright ? 0.6 : 1.6, bright ? 0xffffff : 0x000000));
  coastGlow.userData.noAO = true;
  land.add(coastGlow);
  mergeStatic(land);
  g.add(land);

  /** 그 자리 땅 윗면 높이 */
  const groundY = (p: [number, number]): number => {
    if (peaks.some((pk) => inside(p, pk))) return SEA_Y + H0 + H1 + H2 - 0.012;
    if (inside(p, high)) return SEA_Y + H0 + H1 - 0.006;
    if (inside(p, coast) || inside(p, jeju)) return SEA_Y + H0;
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
  // 서울·부산 점
  const city = (p: LL): THREE.Mesh => {
    const [x, z] = project(p);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 20), emissive(0xffffff, bright ? 1.2 : 3, 0xffffff));
    m.position.set(x, groundY([x, z]) + 0.01, z);
    return m;
  };
  g.add(city(SITES.seoul), city(SITES.busan));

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
    dam.rotation.y = 0.35;
    dam.castShadow = true;
    sites.add(dam);
    const lakeM = new THREE.Mesh(new THREE.CircleGeometry(0.07, 24), gloss(0x2f78b8, 0.08));
    lakeM.rotation.x = -Math.PI / 2;
    lakeM.scale.set(1.3, 0.8, 1);
    lakeM.position.set(x - Math.cos(0.35) * 0.08, y + 0.035, z + Math.sin(0.35) * 0.08);
    sites.add(lakeM);
  }
  // 울산 조선소: 문 모양 크레인 + 작은 유조선(바다 위)
  {
    const [x, z] = project(SITES.yard);
    const y = groundY([x, z]);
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
    cr.position.set(x - 0.01, y, z);
    sites.add(cr);
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.13, 4, 10), new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.4, metalness: 0.3 }));
    hull.rotation.z = Math.PI / 2;
    hull.rotation.y = -0.4;
    hull.scale.set(1, 1, 1.6);
    hull.position.set(x + 0.09, SEA_Y + 0.012, z + 0.02);
    sites.add(hull);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.022, 0.026), white);
    bridge.position.set(x + 0.09 - Math.cos(0.4) * 0.07, SEA_Y + 0.04, z + 0.02 - Math.sin(0.4) * 0.07);
    sites.add(bridge);
  }
  // 서산 방조제: 바다를 가로막은 둑 + 가운데 틈에 댄 유조선
  {
    const [x, z] = project(SITES.seosan);
    const dyke = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.016), matte(0x7d7468, 0.9));
    dyke.position.set(x, SEA_Y + 0.011, z);
    dyke.castShadow = true;
    sites.add(dyke);
    const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.06, 4, 8), new THREE.MeshStandardMaterial({ color: 0x5a2a20, roughness: 0.5 }));
    t.rotation.z = Math.PI / 2;
    t.position.set(x, SEA_Y + 0.014, z + 0.018);
    sites.add(t);
  }
  mergeStatic(sites);
  g.add(sites);

  // ── 이름표(가는 기둥 위)
  const pins = new THREE.Group();
  const poleM = stainless({ color: 0xd0d5db });
  const tag = (p: LL, name: string, col: string, sub: string | undefined, h: number, dx = 0, dz = 0): void => {
    const [x, z] = project(p);
    const y = groundY([x, z]);
    // 현장에서 이름표까지 가는 기둥(이름표가 겹치지 않게 조금 비스듬히)
    const a = new THREE.Vector3(x, y, z);
    const top = new THREE.Vector3(x + dx, y + h, z + dz);
    const d = top.clone().sub(a);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, d.length(), 6), poleM);
    pole.position.copy(a).add(top).multiplyScalar(0.5);
    pole.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    pins.add(pole);
    const l = label(name, col, sub);
    l.position.set(x + dx, y + h + 0.01, z + dz);
    pins.add(l);
  };
  const amber = '#ffb53d';
  tag(SITES.dam, text.dam, '#5fb0ff', undefined, 0.5, 0.04, -0.02);
  tag(SITES.yard, text.yard, '#ff7a5a', undefined, 0.58, 0.1, -0.02);
  tag(SITES.seosan, text.seosan, '#c9a77a', undefined, 0.42, -0.1, 0);
  tag([127.88, 36.23], text.road, amber, text.roadNote, 0.78, 0.02, 0);
  tag(SITES.seoul, text.seoul, '#ffffff', undefined, 0.3, -0.06, -0.02);
  tag(SITES.busan, text.busan, '#ffffff', undefined, 0.26, -0.1, 0.03);
  g.add(pins);


  // 바다 판 남쪽 가장자리: 지도 이름과 축척(누워 있는 글자, 바다 판보다 2 mm 위)
  const capColor = bright ? '#ffffff' : '#d9e6f5';
  const cap = textPlane(text.title, 0.16, { size: 64, weight: 900, color: capColor });
  cap.rotation.x = -Math.PI / 2;
  cap.position.set(0.9, SEA_Y + 0.002, R - 0.62);
  g.add(cap);
  const sc = textPlane(text.scale, 0.075, { size: 44, weight: 700, color: capColor });
  sc.rotation.x = -Math.PI / 2;
  sc.position.set(0.9, SEA_Y + 0.002, R - 0.47);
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
