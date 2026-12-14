// 위성 별자리: 여러 궤도 껍질(경사각·궤도면 수·면마다 위성 수)을 InstancedMesh 한 개로 그린다.
// 위치는 정점 셰이더가 궤도 요소와 시간으로 계산한다(그리기 호출 1개). 같은 식을 CPU 에도 두어 체험에서 위성을 고른다.
// 좌표: 지구 중심이 원점, 자전축 = +y, 경도 0 = +x, 동쪽으로 도는 방향 = +x → -z.

import * as THREE from 'three';
import { fxScale } from '../../kit/fx';

export interface Shell {
  /** 경사각(°) */
  inc: number;
  planes: number;
  per: number;
  /** 고도(km) */
  alt: number;
  /** 궤도면 시작 각 어긋남(rad) */
  raan0?: number;
}

/** 실제 1세대 별자리 구성을 본뜬 껍질(화면 글에는 쓰지 않는 모형 값) */
export const SHELLS: Shell[] = [
  { inc: 53, planes: 72, per: 22, alt: 550 },
  { inc: 53.2, planes: 72, per: 22, alt: 540, raan0: 0.04 },
  { inc: 70, planes: 36, per: 20, alt: 570, raan0: 0.02 },
  { inc: 97.6, planes: 6, per: 58, alt: 560, raan0: 0.3 },
  { inc: 43, planes: 48, per: 30, alt: 530, raan0: 0.07 }
];

export const EARTH_KM = 6371;

const VS = /* glsl */ `
  attribute vec4 aOrb;   // raan, phase, inc, r(지구 반지름 = 1)
  attribute vec2 aW;     // 각속도 배율, 껍질 번호
  uniform float uM; uniform float uR; uniform vec2 uRes; uniform float uSize; uniform float uMinPx; uniform float uMaxPx;
  uniform vec3 uSun; uniform float uShellA[5]; uniform float uHi; uniform float uAltK;
  varying vec2 vUv; varying float vLit; varying float vA; varying float vHi;
  vec3 orbit(vec4 o, float m) {
    float M = o.y + m;
    float r = (1.0 + (o.w - 1.0) * uAltK) * uR;
    vec3 p = vec3(cos(M), 0.0, -sin(M)) * r;
    float ci = cos(o.z); float si = sin(o.z);
    p = vec3(p.x, -p.z * si, p.z * ci);
    float cr = cos(o.x); float sr = sin(o.x);
    return vec3(p.x * cr + p.z * sr, p.y, -p.x * sr + p.z * cr);
  }
  void main() {
    vUv = uv;
    vec3 p = orbit(aOrb, uM * aW.x);
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec3 rel = wp.xyz - c;
    float er = length((modelMatrix * vec4(uR, 0.0, 0.0, 0.0)).xyz);
    float d = dot(rel, uSun);
    float perp = length(rel - d * uSun);
    vLit = (d < 0.0 && perp < er) ? 0.0 : 1.0;
    int si = int(aW.y + 0.5);
    vA = uShellA[si];
    vHi = abs(float(gl_InstanceID) - uHi) < 0.5 ? 1.0 : 0.0;
    vec4 mv = viewMatrix * wp;
    vec4 clip = projectionMatrix * mv;
    float px = uSize * projectionMatrix[1][1] * uRes.y * 0.5 / max(0.001, -mv.z);
    px = clamp(px, uMinPx, uMaxPx) * (1.0 + vHi * 2.5);
    clip.xy += position.xy * px * 2.0 / uRes * clip.w;
    gl_Position = vA > 0.001 ? clip : vec4(0.0, 0.0, 2.0, 1.0);
  }`;

const FS = /* glsl */ `
  uniform vec3 uLitCol; uniform vec3 uDarkCol; uniform vec3 uHiCol; uniform float uK;
  varying vec2 vUv; varying float vLit; varying float vA; varying float vHi;
  void main() {
    vec2 q = vUv - 0.5;
    float d = length(q) * 2.0;
    float core = exp(-d * d * 14.0);
    float halo = exp(-d * d * 3.5) * 0.35;
    // 태양 전지판 반짝임(가로 줄)
    float bar = exp(-q.y * q.y * 260.0) * (1.0 - smoothstep(0.2, 0.5, abs(q.x))) * 0.5;
    vec3 col = mix(uDarkCol, uLitCol, vLit);
    col = mix(col, uHiCol, vHi);
    float a = (core + halo + bar * vLit) * vA * uK * (1.0 + vHi * 1.5);
    gl_FragColor = vec4(col * a, 1.0);
  }`;

export interface ConstellationOpts {
  /** 쓸 껍질 번호(기본 모두) */
  shells?: number[];
  /** 위성 크기(월드 m) */
  size?: number;
  minPx?: number;
  maxPx?: number;
  /** 550 km 위성이 한 바퀴 도는 데 걸리는 화면 시간(초) */
  period?: number;
  /** 궤도 선 그리기(껍질별로 몇 면마다 하나) */
  lines?: boolean;
  /** 개수 배율(기본 품질 배율) */
  density?: number;
  color?: number;
}

/** 지구 반지름 r 둘레의 위성 별자리 */
export class Constellation {
  readonly group = new THREE.Group();
  readonly mesh: THREE.InstancedMesh;
  readonly count: number;
  lines: THREE.LineSegments | null = null;
  /** 지금 궤도 각(라디안) — 위성 i 의 각 = phase + M × w */
  M = 0;
  /** 1 초에 도는 각(550 km 기준) */
  omega: number;
  /** 시간 흐름 배율 */
  timeScale = 1;
  readonly orb: Float32Array;
  readonly w: Float32Array;
  private mat: THREE.ShaderMaterial;
  private minPx0: number;
  private maxPx0: number;

  constructor(readonly r: number, o: ConstellationOpts = {}) {
    const use = o.shells ?? SHELLS.map((_, i) => i);
    const dens = o.density ?? fxScale();
    const list: number[] = [];
    const ws: number[] = [];
    for (const si of use) {
      const s = SHELLS[si]!;
      const planes = Math.max(3, Math.round(s.planes * (dens < 1 ? Math.sqrt(dens) : 1)));
      const per = Math.max(4, Math.round(s.per * (dens < 1 ? Math.sqrt(dens) : 1)));
      const rr = 1 + s.alt / EARTH_KM;
      const wk = Math.pow((1 + 550 / EARTH_KM) / rr, 1.5);
      const inc = THREE.MathUtils.degToRad(s.inc);
      for (let p = 0; p < planes; p++) {
        const raan = (s.raan0 ?? 0) + (p / planes) * Math.PI * 2;
        for (let k = 0; k < per; k++) {
          // 워커 배치: 이웃 궤도면끼리 위성 자리를 조금씩 어긋나게
          const phase = (k / per) * Math.PI * 2 + (p * Math.PI * 2 * 17) / (planes * per);
          list.push(raan, phase, inc, rr);
          ws.push(wk, si);
        }
      }
    }
    this.count = list.length / 4;
    this.orb = new Float32Array(list);
    this.w = new Float32Array(ws);
    this.omega = (Math.PI * 2) / (o.period ?? 24);
    this.minPx0 = o.minPx ?? 2.2;
    this.maxPx0 = o.maxPx ?? 9;
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.setAttribute('aOrb', new THREE.InstancedBufferAttribute(this.orb, 4));
    geo.setAttribute('aW', new THREE.InstancedBufferAttribute(this.w, 2));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uM: { value: 0 },
        uR: { value: r },
        uAltK: { value: 1 },
        uRes: { value: new THREE.Vector2(1280, 800) },
        uSize: { value: o.size ?? r * 0.016 },
        uMinPx: { value: o.minPx ?? 2.2 },
        uMaxPx: { value: o.maxPx ?? 9 },
        uSun: { value: new THREE.Vector3(1, 0, 0) },
        uShellA: { value: [1, 1, 1, 1, 1] },
        uHi: { value: -1 },
        uLitCol: { value: new THREE.Color(o.color ?? 0xdff8ff) },
        uDarkCol: { value: new THREE.Color(0x2a5a8a) },
        uHiCol: { value: new THREE.Color(0xffd36a) },
        uK: { value: 1 }
      },
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, this.count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.userData.noAO = true;
    this.group.add(this.mesh);

    if (o.lines) {
      const pts: number[] = [];
      const v = new THREE.Vector3();
      const v0 = new THREE.Vector3();
      const every: Record<number, number> = { 0: 6, 2: 6, 3: 1 };
      for (const si of use) {
        const s = SHELLS[si]!;
        const e = every[si];
        if (!e) continue;
        const inc = THREE.MathUtils.degToRad(s.inc);
        const rr = 1 + s.alt / EARTH_KM;
        for (let p = 0; p < s.planes; p += e) {
          const raan = (s.raan0 ?? 0) + (p / s.planes) * Math.PI * 2;
          const N = 160;
          for (let k = 0; k < N; k++) {
            orbitPoint(raan, (k / N) * Math.PI * 2, inc, rr * r, v0);
            orbitPoint(raan, ((k + 1) / N) * Math.PI * 2, inc, rr * r, v);
            pts.push(v0.x, v0.y, v0.z, v.x, v.y, v.z);
          }
        }
      }
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      this.lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x5fe6ff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }));
      this.lines.renderOrder = 5;
      this.lines.userData.noAO = true;
      this.group.add(this.lines);
    }
  }

  update(dt: number, renderer?: THREE.WebGLRenderer): void {
    this.M += dt * this.omega * this.timeScale;
    const u = this.mat.uniforms;
    u.uM!.value = this.M;
    if (renderer) {
      const s = renderer.getDrawingBufferSize(tmpV2);
      (u.uRes!.value as THREE.Vector2).copy(s);
      const pr = renderer.getPixelRatio();
      u.uMinPx!.value = this.minPx0 * pr;
      u.uMaxPx!.value = this.maxPx0 * pr;
    }
  }


  /** 해 방향(월드) */
  setSun(dir: THREE.Vector3): void {
    (this.mat.uniforms.uSun!.value as THREE.Vector3).copy(dir).normalize();
  }
  /** 껍질 하나의 밝기(0 이면 숨김) */
  setShellAlpha(i: number, a: number): void {
    (this.mat.uniforms.uShellA!.value as number[])[i] = a;
  }
  /** 하나 강조(-1 이면 없음) */
  highlight(i: number): void {
    this.mat.uniforms.uHi!.value = i;
  }
  set brightness(k: number) {
    this.mat.uniforms.uK!.value = k;
  }
  /** 고도 과장 배율(1 = 실제 비례) */
  set altScale(k: number) {
    this.mat.uniforms.uAltK!.value = k;
  }

  /** 위성 i 의 지금 자리(이 별자리 group 좌표) */
  position(i: number, out: THREE.Vector3, dM = 0): THREE.Vector3 {
    const o = i * 4;
    const k = (this.mat.uniforms.uAltK!.value as number) ?? 1;
    const rr = (1 + (this.orb[o + 3]! - 1) * k) * this.r;
    return orbitPoint(this.orb[o]!, this.orb[o + 1]! + (this.M + dM) * this.w[i * 2]!, this.orb[o + 2]!, rr, out);
  }
  shellOf(i: number): number {
    return this.w[i * 2 + 1]!;
  }
}

const tmpV2 = new THREE.Vector2();

/** 궤도 위 한 점(셰이더와 같은 식) */
export function orbitPoint(raan: number, M: number, inc: number, r: number, out: THREE.Vector3): THREE.Vector3 {
  const px = Math.cos(M) * r;
  const pz0 = -Math.sin(M) * r;
  const py = -pz0 * Math.sin(inc);
  const pz = pz0 * Math.cos(inc);
  const cr = Math.cos(raan);
  const sr = Math.sin(raan);
  return out.set(px * cr + pz * sr, py, -px * sr + pz * cr);
}
