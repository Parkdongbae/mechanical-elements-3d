// 항해 장면: 코드로 그린 대륙 윤곽 지구본(스타링크 관의 지구 셰이더·해안선 자료를 가져다 씀) 위 항로.
// 울산 → (대한 해협) → 동중국해 → 남중국해 → 말라카 해협 → 인도양 → 아라비아해 → 호르무즈 해협 → 페르시아만 → 주베일.

import * as THREE from 'three';
import { llToVec } from '../../../../musk/halls/starlink/earthtex';
import { LAND, ICE, LAKES, DESERTS, type Poly } from '../../../../musk/halls/starlink/geo';
import { glowSprite } from '../../../../musk/kit/fx';
import { textSprite } from '../../../../musk/kit/text';
import { JUBAIL_TEXT } from './data';

/** 항로 꺾는 점 [경도, 위도] — 바다 위로만 지나게 골랐다 */
export const ROUTE_LL: [number, number][] = [
  [129.45, 35.45], // 울산
  [129.3, 34.6],
  [128.2, 33.6],
  [125.5, 31.2],
  [123.2, 28.2],
  [121.0, 25.6],
  [119.6, 23.4],
  [116.5, 20.3],
  [112.5, 14.5],
  [109.6, 9.0],
  [106.5, 4.6],
  [104.6, 1.55], // 싱가포르 해협 동쪽
  [104.2, 1.05],
  [103.5, 1.0],
  [102.3, 2.0],
  [100.6, 3.2], // 말라카 해협
  [98.9, 4.6],
  [97.6, 5.8],
  [95.4, 6.4],
  [90.0, 5.9],
  [84.5, 5.4],
  [80.3, 5.3], // 스리랑카 남쪽
  [76.0, 7.4],
  [70.0, 12.5],
  [64.0, 19.2],
  [59.6, 22.9],
  [57.5, 25.3],
  [56.5, 26.45], // 호르무즈 해협
  [55.2, 26.4],
  [53.5, 26.5],
  [52.0, 27.0],
  [50.6, 27.25],
  [49.75, 27.05] // 주베일
];

/** 경유 바다 이름표 [글, 경도, 위도, 나타나는 진행률] */
const SEAS: [keyof typeof JUBAIL_TEXT.voyage.sail.places, number, number][] = [
  ['scs', 114.5, 13.0],
  ['malacca', 98.4, 2.4],
  ['indian', 80.5, 0.5],
  ['gulf', 53.2, 25.4]
];


// ───────── 가벼운 지구본(해안선 다각형만 칠한 그림 — 몇 ms 안에 만든다) ─────────

let texCanvas: HTMLCanvasElement | null = null;

function drawPolys(g: CanvasRenderingContext2D, polys: Poly[], W: number, H: number): void {
  for (const off of [-360, 0, 360])
    for (const p of polys) {
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) {
        const x = ((p[i]! + 180 + off) / 360) * W;
        const y = ((90 - p[i + 1]!) / 180) * H;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.fill();
    }
}

/** 지구 그림(경위도 정방형, 2048×1024). 바다 깊이 색 → 대륙붕 → 땅 → 사막 → 얼음 */
function globeCanvas(): HTMLCanvasElement {
  if (texCanvas) return texCanvas;
  const W = 2048;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const sea = g.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#16385a');
  sea.addColorStop(0.5, '#0f4f7d');
  sea.addColorStop(1, '#16385a');
  g.fillStyle = sea;
  g.fillRect(0, 0, W, H);
  // 대륙붕(땅을 번지게 그린 얕은 바다)
  g.filter = 'blur(7px)';
  g.fillStyle = '#2a7fa6';
  drawPolys(g, LAND, W, H);
  g.filter = 'none';
  // 땅
  g.fillStyle = '#5f8a4c';
  drawPolys(g, LAND, W, H);
  // 사막·마른 땅(땅 위에만)
  g.save();
  g.beginPath();
  for (const off of [-360, 0, 360])
    for (const p of LAND) {
      for (let i = 0; i < p.length; i += 2) {
        const x = ((p[i]! + 180 + off) / 360) * W;
        const y = ((90 - p[i + 1]!) / 180) * H;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
    }
  g.clip();
  for (const [lon, lat, rx, ry, k] of DESERTS) {
    const x = ((lon + 180) / 360) * W;
    const y = ((90 - lat) / 180) * H;
    const sx = (rx / 360) * W;
    const sy = (ry / 180) * H;
    g.save();
    g.translate(x, y);
    g.scale(1, sy / sx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, sx * 1.3);
    gr.addColorStop(0, `rgba(214,184,128,${0.95 * k})`);
    gr.addColorStop(0.7, `rgba(196,170,118,${0.6 * k})`);
    gr.addColorStop(1, 'rgba(196,170,118,0)');
    g.fillStyle = gr;
    g.fillRect(-sx * 1.4, -sx * 1.4, sx * 2.8, sx * 2.8);
    g.restore();
  }
  // 높은 위도는 어두운 침엽수 색
  const north = g.createLinearGradient(0, 0, 0, H * 0.35);
  north.addColorStop(0, 'rgba(60,78,62,0.85)');
  north.addColorStop(1, 'rgba(60,78,62,0)');
  g.fillStyle = north;
  g.fillRect(0, 0, W, H * 0.35);
  g.restore();
  g.fillStyle = '#e9f0f4';
  drawPolys(g, ICE, W, H);
  g.fillStyle = '#1b5d86';
  drawPolys(g, LAKES, W, H);
  // 해안선
  g.strokeStyle = 'rgba(230,240,220,0.35)';
  g.lineWidth = 1.2;
  for (const p of LAND) {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) {
      const x = ((p[i]! + 180) / 360) * W;
      const y = ((90 - p[i + 1]!) / 180) * H;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.stroke();
  }
  texCanvas = c;
  return c;
}

/** 가벼운 지구본: group(지역 좌표 = llToVec 방향), setSun 은 빛 방향(월드) */
export class LiteEarth {
  readonly group = new THREE.Group();
  private light: THREE.DirectionalLight;
  constructor(readonly r: number, seg = 96, withLight = true) {
    const tex = new THREE.CanvasTexture(globeCanvas());
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.6)), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0.05 }));
    this.group.add(sphere);
    const atmo = new THREE.Mesh(
      new THREE.SphereGeometry(r * 1.035, 64, 32),
      new THREE.MeshBasicMaterial({ color: 0x6fb6ff, transparent: true, opacity: 0.12, side: THREE.BackSide, depthWrite: false })
    );
    this.group.add(atmo);
    this.light = new THREE.DirectionalLight(0xfff4e6, 2.2);
    if (withLight) this.group.add(this.light, this.light.target);
  }
  setSun(dir: THREE.Vector3): void {
    this.light.position.copy(dir).multiplyScalar(this.r * 6);
  }
  tickClouds(dt: number): void {
    void dt;
  }
}

export interface GlobeScene {
  group: THREE.Group;
  earth: LiteEarth;
  R: number;
  /** 진행률 k(0~1) 자리(월드)·위 방향·앞 방향 */
  at(k: number, pos: THREE.Vector3, up: THREE.Vector3, fwd: THREE.Vector3): void;
  /** 지나간 길 밝히기(0~1) */
  setProgress(k: number): void;
  /** 바다 이름이 나타나는 진행률 */
  seaAt: { key: string; k: number; sprite: THREE.Sprite }[];
  marker: THREE.Group;
  pulse: THREE.Sprite;
  update(dt: number, t: number): void;
}

export function buildGlobe(towModel: THREE.Object3D, R = 10): GlobeScene {
  const group = new THREE.Group();
  const earth = new LiteEarth(R, 160, false);
  group.add(earth.group);
  // 해: 인도양·동남아시아 낮 쪽이 보이게(지구 지역 좌표 → earth.group 은 돌리지 않음)
  const sun = llToVec(98, 22).add(new THREE.Vector3(0, 0.25, 0)).normalize();
  earth.setSun(sun);
  const key = new THREE.DirectionalLight(0xfff4e6, 2.4);
  key.position.copy(sun).multiplyScalar(60);
  group.add(key, key.target);
  group.add(new THREE.HemisphereLight(0x9fc0ff, 0x10141c, 0.6));

  // 촘촘한 항로 점(대원 보간)
  const pts: THREE.Vector3[] = [];
  const cum: number[] = [0];
  for (let i = 0; i < ROUTE_LL.length - 1; i++) {
    const a = llToVec(ROUTE_LL[i]![0], ROUTE_LL[i]![1]);
    const b = llToVec(ROUTE_LL[i + 1]![0], ROUTE_LL[i + 1]![1]);
    const ang = a.angleTo(b);
    const n = Math.max(2, Math.ceil(ang / 0.004));
    for (let j = 0; j < n; j++) {
      const v = slerp(a, b, j / n);
      if (pts.length) cum.push(cum[cum.length - 1]! + pts[pts.length - 1]!.angleTo(v));
      pts.push(v);
    }
  }
  const last = llToVec(ROUTE_LL[ROUTE_LL.length - 1]![0], ROUTE_LL[ROUTE_LL.length - 1]![1]);
  cum.push(cum[cum.length - 1]! + pts[pts.length - 1]!.angleTo(last));
  pts.push(last);
  const total = cum[cum.length - 1]!;
  const lift = 1.004;
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => p.clone().multiplyScalar(R * lift)));
  const SEG = pts.length * 2;
  const RAD = 6;
  const faint = new THREE.Mesh(
    new THREE.TubeGeometry(curve, SEG, 0.022, RAD, false),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false })
  );
  faint.renderOrder = 3;
  const brightGeo = new THREE.TubeGeometry(curve, SEG, 0.03, RAD, false);
  const bright = new THREE.Mesh(brightGeo, new THREE.MeshBasicMaterial({ color: 0xffc94a, toneMapped: false }));
  bright.renderOrder = 4;
  earth.group.add(faint, bright);
  const idxCount = brightGeo.index!.count;

  // 출발·도착 표시
  const pin = (lon: number, lat: number, color: number, label: string): void => {
    const p = llToVec(lon, lat, R);
    const n = p.clone().normalize();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8), new THREE.MeshBasicMaterial({ color }));
    stick.position.copy(p).addScaledVector(n, 0.27);
    stick.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    head.position.copy(p).addScaledVector(n, 0.58);
    const g = glowSprite(color, 0.7, 0.7);
    g.position.copy(head.position);
    const t = textSprite(label, 0.42, { color: '#ffffff', bg: 'rgba(8,14,24,0.72)', size: 64, weight: 900 });
    t.position.copy(p).addScaledVector(n, 0.98);
    earth.group.add(stick, head, g, t);
  };
  const P = JUBAIL_TEXT.voyage.sail.places;
  pin(129.4, 35.55, 0x6ec3ff, P.ulsan);
  pin(49.65, 27.0, 0xffc94a, P.jubail);

  // 바다 이름(지나가면 나타남)
  const seaAt = SEAS.map(([k, lon, lat]) => {
    const v = llToVec(lon, lat);
    // 항로에서 가장 가까운 점의 진행률
    let best = 0;
    let bd = Infinity;
    pts.forEach((p, i) => {
      const d = p.distanceToSquared(v);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    const s = textSprite(P[k], 0.36, { color: '#eaf6ff', size: 60, weight: 800, glow: 'rgba(0,0,0,0.9)' });
    s.position.copy(v).multiplyScalar(R * 1.03);
    (s.material as THREE.SpriteMaterial).opacity = 0;
    earth.group.add(s);
    return { key: k, k: cum[best]! / total, sprite: s };
  });

  // 예인선 표시(크게 그린 배 모형)
  const marker = new THREE.Group();
  marker.add(towModel);
  earth.group.add(marker);
  const pulse = glowSprite(0xffd27a, 1.1, 0.8);
  earth.group.add(pulse);

  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const findIdx = (k: number): number => {
    const target = k * total;
    let lo = 0;
    let hi = cum.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (cum[m]! <= target) lo = m;
      else hi = m;
    }
    return lo;
  };
  const at = (k: number, pos: THREE.Vector3, up: THREE.Vector3, fwd: THREE.Vector3): void => {
    k = THREE.MathUtils.clamp(k, 0, 1);
    const i = Math.min(findIdx(k), pts.length - 2);
    const f = (k * total - cum[i]!) / Math.max(1e-9, cum[i + 1]! - cum[i]!);
    tmpA.copy(pts[i]!).lerp(pts[i + 1]!, THREE.MathUtils.clamp(f, 0, 1)).normalize();
    up.copy(tmpA);
    pos.copy(tmpA).multiplyScalar(R * 1.004);
    // 앞 방향: 조금 앞의 점과의 차이
    const j = Math.min(pts.length - 1, i + 6);
    const i0 = Math.max(0, i - 3);
    tmpB.subVectors(pts[j]!, pts[i0]!);
    fwd.copy(tmpB).addScaledVector(up, -tmpB.dot(up)).normalize();
  };
  const setProgress = (k: number): void => {
    const n = Math.floor((THREE.MathUtils.clamp(k, 0, 1) * idxCount) / (RAD * 6)) * RAD * 6;
    brightGeo.setDrawRange(0, n);
  };
  setProgress(0);

  return {
    group,
    earth,
    R,
    at,
    setProgress,
    seaAt,
    marker,
    pulse,
    update(dt) {
      earth.tickClouds(dt);
    }
  };
}

function slerp(a: THREE.Vector3, b: THREE.Vector3, t: number): THREE.Vector3 {
  const ang = a.angleTo(b);
  if (ang < 1e-6) return a.clone();
  const s = Math.sin(ang);
  return a
    .clone()
    .multiplyScalar(Math.sin((1 - t) * ang) / s)
    .add(b.clone().multiplyScalar(Math.sin(t * ang) / s));
}
