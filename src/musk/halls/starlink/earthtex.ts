// 스타링크 관 지구: 코드로 그린 실제 대륙 윤곽(geo.ts) → 낮 지도·밤 불빛·구름 텍스처, 그리고 밤낮 경계가 있는 지구 셰이더.
// AI 그림·외부 그림 없이 모두 이 파일에서 만든다. 텍스처 픽셀은 한 번만 만들어 두고(모듈 캐시) 관마다 새 텍스처로 올린다.

import * as THREE from 'three';
import { CITIES, DESERTS, ICE, LAKES, LAND, type Poly } from './geo';

// ───────── 잡음(가로로 이어지는 값 잡음) ─────────

function hash(x: number, y: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x: number, y: number, px: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = (a: number): number => ((a % px) + px) % px;
  const a = hash(w(xi), yi);
  const b = hash(w(xi + 1), yi);
  const c = hash(w(xi), yi + 1);
  const d = hash(w(xi + 1), yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, px: number, oct: number): number {
  let s = 0;
  let amp = 0.5;
  let f = 1;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    s += vnoise(x * f, y * f, px * f) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return s / norm;
}
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

// ───────── 다각형 그리기 ─────────

function drawPolys(g: CanvasRenderingContext2D, polys: Poly[], W: number, H: number): void {
  for (const off of [-360, 0, 360]) {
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
}

function canvas(W: number, H: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

/** 위도·경도 → 지구 지역 좌표(SphereGeometry 의 uv 와 같은 방향: 경도 0 = +x, 동경 90 = -z, 북극 = +y) */
export function llToVec(lon: number, lat: number, r = 1, out = new THREE.Vector3()): THREE.Vector3 {
  const lo = THREE.MathUtils.degToRad(lon);
  const la = THREE.MathUtils.degToRad(lat);
  return out.set(Math.cos(la) * Math.cos(lo) * r, Math.sin(la) * r, -Math.cos(la) * Math.sin(lo) * r);
}

// ───────── 텍스처 픽셀 만들기 ─────────

export interface EarthPixels {
  W: number;
  H: number;
  /** 낮 색 RGB + 물 A(255 = 바다) — 아래 줄이 남극(DataTexture 방향) */
  day: Uint8Array;
  /** 밤 불빛 RGB */
  night: Uint8Array;
  /** 구름 A */
  clouds: Uint8Array;
  cW: number;
  cH: number;
  /** 땅 가림(0~255, 위 줄이 북극) — 지도 판 그리기용 */
  land: Uint8ClampedArray;
}

let cache: EarthPixels | null = null;

export function earthPixels(): EarthPixels {
  if (cache) return cache;
  const W = 2048;
  const H = 1024;
  // 1) 땅 가림
  const [mc, mg] = canvas(W, H);
  mg.fillStyle = '#000';
  mg.fillRect(0, 0, W, H);
  mg.fillStyle = '#fff';
  drawPolys(mg, LAND, W, H);
  drawPolys(mg, ICE, W, H);
  mg.fillStyle = '#000';
  drawPolys(mg, LAKES, W, H);
  const land = mg.getImageData(0, 0, W, H).data;
  // 2) 얼음
  const [, ig] = canvas(W, H);
  ig.fillStyle = '#fff';
  drawPolys(ig, ICE, W, H);
  const ice = ig.getImageData(0, 0, W, H).data;
  // 3) 대륙붕(흐리게 번진 땅) — 얕은 바다 색
  const [, sg] = canvas(W, H);
  sg.filter = `blur(${Math.round(W / 220)}px)`;
  sg.drawImage(mc, 0, 0);
  sg.filter = 'none';
  const shelf = sg.getImageData(0, 0, W, H).data;
  // 4) 기후 구역(R 사막) — 타원 빛 번짐
  // 기후 구역은 1/4 해상도로 그린 뒤 확대해 읽는다(빠르게)
  const CW = W / 4;
  const CH = H / 4;
  const [, cg] = canvas(CW, CH);
  cg.fillStyle = '#000';
  cg.fillRect(0, 0, CW, CH);
  cg.globalCompositeOperation = 'lighter';
  for (const [lon, lat, rx, ry, k] of DESERTS) {
    const x = ((lon + 180) / 360) * CW;
    const y = ((90 - lat) / 180) * CH;
    cg.save();
    cg.translate(x, y);
    cg.scale((rx / 360) * CW, (ry / 180) * CH);
    const gr = cg.createRadialGradient(0, 0, 0, 0, 0, 1.35);
    const v = Math.round(255 * k);
    gr.addColorStop(0, `rgb(${v},0,0)`);
    gr.addColorStop(0.45, `rgb(${Math.round(v * 0.7)},0,0)`);
    gr.addColorStop(0.8, `rgb(${Math.round(v * 0.25)},0,0)`);
    gr.addColorStop(1, 'rgb(0,0,0)');
    cg.fillStyle = gr;
    cg.beginPath();
    cg.arc(0, 0, 1.35, 0, Math.PI * 2);
    cg.fill();
    cg.restore();
  }
  // 산맥(G) — 굵고 흐린 선
  cg.globalCompositeOperation = 'lighter';
  cg.filter = `blur(${Math.max(1, Math.round(CW / 400))}px)`;
  cg.strokeStyle = 'rgb(0,150,0)';
  cg.lineCap = cg.lineJoin = 'round';
  const ranges: number[][] = [
    [73, 35.5, 76, 34, 78.5, 32.3, 81, 30.3, 84, 28.6, 88, 27.9, 92, 27.9, 95.5, 28.6], // 히말라야
    [78, 36, 84, 35.8, 90, 35.6, 97, 35], // 쿤룬
    [70, 41, 76, 41.8, 80, 42.2, 86, 43, 93, 43.4], // 톈산
    [-75, 8, -77, 2, -78.5, -2, -76.5, -10, -72, -15, -68.8, -18, -67.8, -24, -69.6, -30, -70.2, -35, -71.6, -40, -72.2, -46, -73.2, -50], // 안데스
    [-106, 33, -106, 38, -109, 42, -112.5, 45.5, -115.5, 49, -119, 52.5, -124, 56, -131, 60, -139, 61.6, -148, 63], // 로키·알래스카
    [-120.5, 36, -121.5, 40, -121.8, 45, -121.5, 48.5], // 시에라네바다·캐스케이드
    [6, 44.5, 7.5, 46, 10, 46.6, 12.5, 47, 15, 47.2], // 알프스
    [40, 43.5, 44.5, 42.7, 48, 41.5], // 캅카스
    [44.5, 35.5, 47.5, 33.5, 51, 30.5, 55.5, 28], // 자그로스
    [59, 51, 59.4, 56, 59.8, 61, 61.5, 65, 65, 67.6], // 우랄
    [-8.5, 31, -4.5, 32.5, 0, 34, 4, 35, 8, 35.6], // 아틀라스
    [-84.5, 34, -81, 36.5, -78, 39.5, -75, 41.8, -71.5, 44.5], // 애팔래치아
    [146.5, -37.6, 149, -35.5, 150.6, -31.5, 152, -27, 148.5, -22, 145.5, -17.5], // 그레이트디바이딩
    [6.8, 59.6, 9.5, 62, 13.5, 65.5, 17, 68.3, 20, 69.4], // 스칸디나비아
    [36.5, 13, 38.5, 10, 39.5, 7.5, 37.5, 5.5], // 에티오피아 고원
    [9.5, 46.2, 13, 44.2, 14.5, 41.5, 16, 39.5] // 아펜니노
  ];
  for (const r of ranges) {
    cg.lineWidth = Math.max(2, CW / 230);
    cg.beginPath();
    for (let i = 0; i < r.length; i += 2) {
      const x = ((r[i]! + 180) / 360) * CW;
      const y = ((90 - r[i + 1]!) / 180) * CH;
      if (i === 0) cg.moveTo(x, y);
      else cg.lineTo(x, y);
    }
    cg.stroke();
  }
  cg.filter = 'none';
  const climQ = cg.getImageData(0, 0, CW, CH).data;
  /** 1/4 해상도 기후 값을 겹선형으로 읽는다(c: 0 = 사막, 1 = 산) */
  const climAt = (x: number, y: number, c: number): number => {
    const fx = Math.min(CW - 1.001, Math.max(0, x / 4 - 0.5));
    const fy = Math.min(CH - 1.001, Math.max(0, y / 4 - 0.5));
    const x0 = fx | 0;
    const y0 = fy | 0;
    const tx = fx - x0;
    const ty = fy - y0;
    const i00 = (y0 * CW + x0) * 4 + c;
    const a = climQ[i00]! + (climQ[i00 + 4]! - climQ[i00]!) * tx;
    const b = climQ[i00 + CW * 4]! + (climQ[i00 + CW * 4 + 4]! - climQ[i00 + CW * 4]!) * tx;
    return (a + (b - a) * ty) / 255;
  };

  // 5) 낮 색
  const day = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    const lat = 90 - ((y + 0.5) / H) * 180;
    const alat = Math.abs(lat);
    const trop = 1 - smooth(9, 17, alat);
    const sav = smooth(7, 13, alat) * (1 - smooth(17, 24, alat));
    const boreal = lat > 0 ? smooth(47, 55, alat) * (1 - smooth(64, 69, alat)) : 0;
    const tundra = smooth(62, 70, alat);
    const row = (H - 1 - y) * W * 4;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const o = row + x * 4;
      const isLand = land[i]! > 127;
      if (isLand) {
        const u = (x / W) * 16;
        const v = (y / H) * 8;
        const n = fbm(u, v, 16, 4);
        const n2 = fbm(u * 3 + 7, v * 3, 48, 3);
        let r = 62;
        let gg = 96;
        let b = 44; // 온대
        r = mix(r, 128, sav);
        gg = mix(gg, 120, sav);
        b = mix(b, 62, sav);
        r = mix(r, 30, trop);
        gg = mix(gg, 74, trop);
        b = mix(b, 32, trop);
        r = mix(r, 40, boreal);
        gg = mix(gg, 66, boreal);
        b = mix(b, 46, boreal);
        r = mix(r, 118, tundra);
        gg = mix(gg, 112, tundra);
        b = mix(b, 94, tundra);
        const d = smooth(0.12, 0.9, climAt(x, y, 0) * 1.15 + (n - 0.5) * 0.9 + (n2 - 0.5) * 0.3);
        const red = smooth(0.5, 0.8, n2) * 0.6;
        const dr = 194 + (n - 0.5) * 60 + red * 12;
        const dg = 166 + (n - 0.5) * 50 - red * 14;
        const db = 120 + (n - 0.5) * 36 - red * 18;
        r = mix(r, dr, d);
        gg = mix(gg, dg, d);
        b = mix(b, db, d);
        const m = climAt(x, y, 1);
        if (m > 0) {
          const mk = Math.min(1, m * 1.4) * (0.6 + n2 * 0.6);
          r = mix(r, 122, mk * 0.75);
          gg = mix(gg, 104, mk * 0.75);
          b = mix(b, 84, mk * 0.75);
          if (m > 0.55 && n2 > 0.55) {
            const snow = (m - 0.55) * 1.6;
            r = mix(r, 236, snow);
            gg = mix(gg, 238, snow);
            b = mix(b, 242, snow);
          }
        }
        const lum = 0.82 + n * 0.36;
        r *= lum;
        gg *= lum;
        b *= lum;
        if (ice[i]! > 127) {
          const k = 0.92 + n2 * 0.08;
          r = 228 * k;
          gg = 236 * k;
          b = 246 * k;
        }
        day[o] = Math.min(255, r);
        day[o + 1] = Math.min(255, gg);
        day[o + 2] = Math.min(255, b);
        day[o + 3] = 0;
      } else {
        const s = shelf[i]! / 255;
        const pole = smooth(55, 80, alat);
        let r = mix(6, 4, pole);
        let gg = mix(28, 22, pole);
        let b = mix(74, 52, pole);
        const sh = smooth(0.12, 0.75, s) * 0.75;
        r = mix(r, 14, sh);
        gg = mix(gg, 66, sh);
        b = mix(b, 116, sh);
        // 북극해 바다 얼음
        if (lat > 79) {
          const k = smooth(79, 86, lat) * 0.92;
          r = mix(r, 214, k);
          gg = mix(gg, 226, k);
          b = mix(b, 238, k);
        }
        day[o] = r;
        day[o + 1] = gg;
        day[o + 2] = b;
        day[o + 3] = 255;
      }
    }
  }

  // 6) 밤 불빛 — 도시 둘레에 작은 빛 점을 흩뿌린다
  const [, ng] = canvas(W, H);
  ng.fillStyle = '#000';
  ng.fillRect(0, 0, W, H);
  ng.globalCompositeOperation = 'lighter';
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const gauss = (): number => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const pxDeg = W / 360;
  const [spr, spg] = canvas(64, 64);
  const sgr = spg.createRadialGradient(32, 32, 0, 32, 32, 32);
  sgr.addColorStop(0, 'rgba(255,214,150,1)');
  sgr.addColorStop(0.4, 'rgba(255,170,90,0.45)');
  sgr.addColorStop(1, 'rgba(255,140,60,0)');
  spg.fillStyle = sgr;
  spg.fillRect(0, 0, 64, 64);
  const dot = (x: number, y: number, r: number, a: number): void => {
    ng.globalAlpha = Math.min(1, a);
    ng.drawImage(spr, x - r, y - r, r * 2, r * 2);
  };
  for (const [lon, lat, w] of CITIES) {
    const cx = ((lon + 180) / 360) * W;
    const cy = ((90 - lat) / 180) * H;
    const sx = 1 / Math.max(0.25, Math.cos(THREE.MathUtils.degToRad(lat)));
    dot(cx, cy, pxDeg * (0.9 + w * 1.1) * sx, 0.55 + w * 0.45);
    const nScatter = Math.round(18 + w * 60);
    for (let k = 0; k < nScatter; k++) {
      const d = Math.abs(gauss()) * (2 + w * 5);
      const a = rnd() * Math.PI * 2;
      dot(cx + Math.cos(a) * d * pxDeg * sx, cy + Math.sin(a) * d * pxDeg, pxDeg * (0.18 + rnd() * 0.3), 0.25 + rnd() * 0.5);
    }
  }
  ng.globalAlpha = 1;
  const nl = ng.getImageData(0, 0, W, H).data;
  const night = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    const row = (H - 1 - y) * W * 4;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const o = row + x * 4;
      // 해안선이 거칠어 바닷가 도시가 물에 빠지지 않게 번진 땅까지 허용
      const k = ice[i]! > 127 ? 0 : smooth(0.25, 0.6, shelf[i]! / 255);
      night[o] = nl[i]! * k;
      night[o + 1] = nl[i + 1]! * k;
      night[o + 2] = nl[i + 2]! * k;
      night[o + 3] = 255;
    }
  }

  // 7) 구름(1024×512) — 위도별 띠(적도 수렴대·아열대 맑음·중위도 폭풍) + 소용돌이
  const cW = 1024;
  const cH = 512;
  const clouds = new Uint8Array(cW * cH * 4);
  for (let y = 0; y < cH; y++) {
    const lat = 90 - ((y + 0.5) / cH) * 180;
    const alat = Math.abs(lat);
    const band = 0.66 - 0.2 * Math.exp(-(((lat - 4) / 7) ** 2)) + 0.16 * Math.exp(-(((alat - 24) / 8) ** 2)) - 0.12 * Math.exp(-(((alat - 56) / 11) ** 2));
    const row = (cH - 1 - y) * cW * 4;
    for (let x = 0; x < cW; x++) {
      const u = (x / cW) * 10;
      const v = (y / cH) * 5;
      const wx = fbm(u * 0.6 + 3, v * 0.6, 6, 2) - 0.5;
      const wy = fbm(u * 0.6, v * 0.6 + 5, 6, 2) - 0.5;
      const n = fbm(u + wx * 2.2, v + wy * 2.2 + Math.sin(lat * 0.1) * 0.5, 10, 4);
      const streak = fbm(u * 3, v * 9, 30, 2);
      const c = smooth(band, band + 0.18, n * 0.85 + streak * 0.2);
      const o = row + x * 4;
      clouds[o] = clouds[o + 1] = clouds[o + 2] = 255;
      clouds[o + 3] = Math.round(Math.min(1, c) * 215 * (1 - smooth(66, 80, alat)));
    }
  }
  cache = { W, H, day, night, clouds, cW, cH, land: new Uint8ClampedArray(land) };
  return cache;
}

function dataTex(data: Uint8Array, W: number, H: number, srgb: boolean): THREE.DataTexture {
  const t = new THREE.DataTexture(data as unknown as BufferSource, W, H, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export interface EarthTextures {
  day: THREE.DataTexture;
  night: THREE.DataTexture;
  clouds: THREE.DataTexture;
}

/** 이 관에서 함께 쓰는 지구 텍스처(관을 나갈 때 키트가 버린다) */
export function earthTextures(): EarthTextures {
  const p = earthPixels();
  return { day: dataTex(p.day, p.W, p.H, true), night: dataTex(p.night, p.W, p.H, true), clouds: dataTex(p.clouds, p.cW, p.cH, false) };
}

// ───────── 셰이더 ─────────

const VS = /* glsl */ `
  varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying vec3 vO;
  void main() {
    vUv = uv;
    vO = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vP = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

// 지구 uv: 보통은 구의 uv, UVROT 이면 지역 방향을 돌려 경위도를 다시 계산한다(구 모자에 원하는 지역을 보일 때)
const UV_FN = /* glsl */ `
  #ifdef UVROT
  uniform mat3 uUvRot;
  vec2 earthUv() {
    vec3 d = normalize(uUvRot * normalize(vO));
    return vec2(atan(-d.z, d.x) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5);
  }
  #else
  vec2 earthUv() { return vUv; }
  #endif`;

const SURF_FS = /* glsl */ `
  uniform sampler2D uDay; uniform sampler2D uNight; uniform sampler2D uClouds;
  uniform vec3 uSun; uniform float uCloudShift; uniform float uNightK; uniform float uBright;
  varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying vec3 vO;
  ${UV_FN}
  void main() {
    vec2 uv0 = earthUv();
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vP);
    float ndl = dot(n, uSun);
    vec4 day = texture2D(uDay, uv0);
    float water = day.a;
    float lit = smoothstep(-0.10, 0.22, ndl);
    // 구름 그림자(구름 층이 조금 돌아가 있으므로 같은 만큼 밀어 읽는다)
    float cs = texture2D(uClouds, uv0 + vec2(uCloudShift - 0.004, 0.003)).a;
    vec3 col = day.rgb * (0.025 + 1.25 * max(ndl, 0.0)) * (1.0 - cs * 0.45 * lit);
    // 바다 반짝임
    vec3 h = normalize(uSun + v);
    float spec = pow(max(dot(n, h), 0.0), 70.0) * water * lit;
    col += vec3(1.0, 0.92, 0.78) * spec * 0.9 + vec3(0.25, 0.45, 0.8) * pow(max(dot(n, h), 0.0), 8.0) * water * lit * 0.08;
    // 밤낮 경계의 노을빛
    float term = exp(-pow(ndl * 6.0, 2.0));
    col += vec3(0.9, 0.35, 0.1) * term * 0.05;
    // 밤 불빛
    vec3 night = texture2D(uNight, uv0).rgb;
    col += night * (1.0 - smoothstep(-0.18, 0.06, ndl)) * uNightK * (1.0 - cs * 0.6);
    // 대기 안쪽 테두리
    float rim = pow(max(0.0, 1.0 - max(dot(n, v), 0.0)), 3.0);
    col += vec3(0.28, 0.55, 1.0) * rim * smoothstep(-0.25, 0.45, ndl) * 0.55;
    gl_FragColor = vec4(col * uBright, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const CLOUD_FS = /* glsl */ `
  uniform sampler2D uClouds; uniform vec3 uSun; uniform float uBright;
  varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying vec3 vO;
  ${UV_FN}
  void main() {
    vec3 n = normalize(vN);
    float ndl = dot(n, uSun);
    float a = texture2D(uClouds, earthUv()).a;
    float lit = smoothstep(-0.12, 0.3, ndl);
    vec3 col = mix(vec3(0.02, 0.03, 0.05), vec3(1.0, 0.98, 0.95) * (0.25 + 0.95 * max(ndl, 0.0)), lit);
    col += vec3(1.0, 0.45, 0.18) * exp(-pow(ndl * 5.0, 2.0)) * 0.25;
    gl_FragColor = vec4(col * uBright, a * (0.35 + 0.65 * lit));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const ATMO_FS = /* glsl */ `
  uniform vec3 uSun; uniform float uK; uniform float uInner;
  varying vec2 vUv; varying vec3 vN; varying vec3 vP;
  void main() {
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vP);
    // 뒷면 껍질: 가장자리(지구 테두리 바깥) 에서 밝고 껍질 끝에서 0
    float x = 1.0 + dot(n, v);
    float g = smoothstep(1.0, uInner, x);
    g = g * g;
    float s = smoothstep(-0.35, 0.45, dot(n, uSun));
    float t = exp(-pow(dot(n, uSun) * 4.0, 2.0));
    vec3 col = mix(vec3(0.05, 0.1, 0.25), vec3(0.32, 0.62, 1.0), s) + vec3(1.0, 0.45, 0.15) * t * 0.6;
    gl_FragColor = vec4(col * g * uK * (0.25 + 0.75 * s + t * 0.5), 1.0);
  }`;

// 구 모자(일부)용 대기: 앞면 껍질, 비스듬히 볼수록 밝은 얇은 빛 층
const ATMO_CAP_FS = /* glsl */ `
  uniform vec3 uSun; uniform float uK;
  varying vec2 vUv; varying vec3 vN; varying vec3 vP;
  void main() {
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vP);
    float f = pow(max(0.0, 1.0 - abs(dot(n, v))), 2.5);
    float s = smoothstep(-0.3, 0.5, dot(n, uSun));
    vec3 col = vec3(0.3, 0.6, 1.0) * (0.15 + f * 1.6) * (0.3 + 0.7 * s);
    gl_FragColor = vec4(col * uK * 0.35, 1.0);
  }`;

export interface EarthOpts {
  /** 구 분할(기본 128) */
  seg?: number;
  /** 밤 불빛 세기(기본 1.6) */
  night?: number;
  /** 밝기(기본 1) */
  bright?: number;
  /** 구름(기본 true) */
  clouds?: boolean;
  /** 대기 빛 세기(기본 1) */
  atmo?: number;
  /** 북극 쪽 일부(구 모자)만 그릴 때 그 각(rad) — 전시대 위 지구 일부 */
  cap?: number;
  /** 구의 +y(모자 꼭대기)에 보일 지역(경도, 위도) */
  center?: [number, number];
}

/** 지구 한 덩이: group(자전축이 group 의 +y) 안에 spin(자전)·clouds. setSun 은 월드 방향 */
export class Earth {
  readonly group = new THREE.Group();
  /** 자전하는 층(땅·구름) — 위성·지상 표시는 여기에 붙이면 땅과 함께 돈다 */
  readonly spin = new THREE.Group();
  readonly surface: THREE.Mesh;
  readonly cloudMesh: THREE.Mesh | null = null;
  readonly atmo: THREE.Mesh;
  private sun: THREE.Vector3 = new THREE.Vector3(1, 0, 0);
  private mats: THREE.ShaderMaterial[] = [];
  private cloudShift = 0;

  constructor(readonly r: number, tex: EarthTextures, o: EarthOpts = {}) {
    const seg = o.seg ?? 128;
    this.group.add(this.spin);
    const sunU = { value: this.sun };
    const surf = new THREE.ShaderMaterial({
      uniforms: {
        uDay: { value: tex.day },
        uNight: { value: tex.night },
        uClouds: { value: tex.clouds },
        uSun: sunU,
        uCloudShift: { value: 0 },
        uNightK: { value: o.night ?? 1.6 },
        uBright: { value: o.bright ?? 1 }
      },
      vertexShader: VS,
      fragmentShader: SURF_FS
    });
    const uvRot = o.center ? { value: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), llToVec(o.center[0], o.center[1])))) } : null;
    if (uvRot) {
      surf.defines = { UVROT: '' };
      surf.uniforms.uUvRot = uvRot;
    }
    this.mats.push(surf);
    const cap = o.cap ?? Math.PI;
    const rows = Math.max(8, Math.round(seg * 0.75 * (cap / Math.PI)));
    this.surface = new THREE.Mesh(new THREE.SphereGeometry(r, seg, rows, 0, Math.PI * 2, 0, cap), surf);
    this.surface.userData.noAO = true;
    this.spin.add(this.surface);
    if (o.clouds !== false) {
      const cm = new THREE.ShaderMaterial({
        uniforms: { uClouds: { value: tex.clouds }, uSun: sunU, uBright: { value: o.bright ?? 1 } },
        vertexShader: VS,
        fragmentShader: CLOUD_FS,
        transparent: true,
        depthWrite: false
      });
      if (uvRot) {
        cm.defines = { UVROT: '' };
        cm.uniforms.uUvRot = uvRot;
      }
      this.mats.push(cm);
      const c = new THREE.Mesh(new THREE.SphereGeometry(r * 1.008, seg, rows, 0, Math.PI * 2, 0, cap), cm);
      c.renderOrder = 1;
      c.userData.noAO = true;
      this.spin.add(c);
      this.cloudMesh = c;
    }
    const am = new THREE.ShaderMaterial({
      uniforms: { uSun: sunU, uK: { value: o.atmo ?? 1 }, uInner: { value: 1 - Math.sqrt(1 - 1 / (1.055 * 1.055)) - 0.02 } },
      vertexShader: VS,
      fragmentShader: o.cap ? ATMO_CAP_FS : ATMO_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: o.cap ? THREE.FrontSide : THREE.BackSide
    });
    this.mats.push(am);
    this.atmo = new THREE.Mesh(new THREE.SphereGeometry(r * (o.cap ? 1.03 : 1.055), 96, o.cap ? rows : 64, 0, Math.PI * 2, 0, cap), am);
    this.atmo.renderOrder = 2;
    this.atmo.userData.noAO = true;
    this.group.add(this.atmo);
  }

  /** 해 방향(월드, 정규화) */
  setSun(dir: THREE.Vector3): void {
    this.sun.copy(dir).normalize();
  }

  /** 자전 각(rad)과 구름 흐름 */
  setSpin(angle: number, dt: number): void {
    this.spin.rotation.y = angle;
    this.tickClouds(dt);
  }

  /** 구름만 흐르게(자전은 그대로) */
  tickClouds(dt: number): void {
    if (this.cloudMesh) {
      this.cloudShift = (this.cloudShift + dt * 0.0016) % 1;
      this.cloudMesh.rotation.y = this.cloudShift * Math.PI * 2;
      const u = this.mats[0]!.uniforms.uCloudShift!;
      // 구름 층이 rotation.y 로 돈 만큼 땅 uv 에서는 반대로 밀린 자리
      u.value = -this.cloudShift;
    }
  }

  set brightness(v: number) {
    for (const m of this.mats) if (m.uniforms.uBright) m.uniforms.uBright.value = v;
  }
}

/** 해 방향 빛을 받는 일반 재질용 조명 묶음(체험 장면에서 위성 모형 등을 비춘다) */
export function sunLights(dir: THREE.Vector3, intensity = 2.6): THREE.Group {
  const g = new THREE.Group();
  const d = new THREE.DirectionalLight(0xfff4e6, intensity);
  d.position.copy(dir).multiplyScalar(30);
  g.add(d, d.target);
  g.add(new THREE.HemisphereLight(0x8fb4ff, 0x0a0c10, 0.5));
  return g;
}
