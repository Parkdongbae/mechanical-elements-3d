// 체험 장면 바다: 물결(사인파 합) 정점 셰이더 + 하늘 반사·햇빛 반짝임. CPU 쪽 waveH 는 셰이더와 같은 식(배가 물결 따라 흔들림).
// 자르는 면(z = cutZ)이 있으면 바다 판은 z < cutZ 쪽만 만들고, 단면(물·땅)을 따로 붙인다.

import * as THREE from 'three';

const W: [number, number, number, number, number][] = [
  // dirX, dirZ, 파장 m, 높이 m, 속도 배율
  [1, 0.25, 62, 0.42, 1],
  [0.45, 1, 38, 0.26, 1.2],
  [-0.7, 0.55, 23, 0.14, 1.5],
  [0.2, -1, 14, 0.07, 1.9]
];
const WAVES = W.map(([x, z, l, a, s]) => {
  const n = Math.hypot(x, z);
  const k = (Math.PI * 2) / l;
  return { dx: x / n, dz: z / n, k, a, w: Math.sqrt(9.8 * k) * 0.6 * s };
});

/** 물결 높이(셰이더와 같은 식) */
export function waveH(x: number, z: number, t: number, amp = 1): number {
  let h = 0;
  for (const w of WAVES) h += w.a * Math.sin((w.dx * x + w.dz * z) * w.k + t * w.w);
  const r = Math.hypot(x, z);
  const k = Math.min(1, Math.max(0, (r - 380) / 320));
  return h * amp * (1 - k * k * (3 - 2 * k));
}

const GLSL_WAVES = `
  uniform float uTime; uniform float uAmp;
  vec3 waves(vec2 p) {
    float h = 0.0; vec2 d = vec2(0.0);
    ${WAVES.map((w) => `{ vec2 D = vec2(${w.dx.toFixed(4)}, ${w.dz.toFixed(4)}); float ph = dot(D, p) * ${w.k.toFixed(5)} + uTime * ${w.w.toFixed(4)};
      h += ${w.a.toFixed(3)} * sin(ph); d += D * (${(w.a * w.k).toFixed(5)} * cos(ph)); }`).join('\n    ')}
    float fade = 1.0 - smoothstep(380.0, 700.0, length(p));
    return vec3(h, d) * uAmp * fade;
  }`;

const SEA_VS = `
  ${GLSL_WAVES}
  varying vec3 vW; varying vec3 vN;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec3 w = waves(wp.xz);
    wp.y += w.x;
    vW = wp.xyz;
    vN = normalize(vec3(-w.y, 1.0, -w.z));
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const SEA_FS = `
  uniform float uTime;
  uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uHorizon; uniform vec3 uSun;
  uniform float uFogFar; uniform float uOpacity;
  varying vec3 vW; varying vec3 vN;
  void main() {
    vec3 n = vN;
    // 잔물결(조각 셰이더에서만)
    vec2 p = vW.xz;
    n.x += 0.05 * sin(p.x * 0.9 + p.y * 0.4 + uTime * 2.1) + 0.03 * sin(p.x * 2.3 - p.y * 1.7 + uTime * 3.1);
    n.z += 0.05 * sin(p.y * 1.1 - p.x * 0.3 + uTime * 1.8) + 0.03 * sin(p.y * 2.9 + p.x * 1.3 + uTime * 2.7);
    n = normalize(n);
    vec3 v = normalize(cameraPosition - vW);
    float fr = 0.03 + 0.97 * pow(max(0.0, 1.0 - max(dot(n, v), 0.0)), 5.0);
    vec3 body = mix(uDeep, uShallow, 0.35 + 0.35 * max(dot(n, uSun), 0.0));
    vec3 col = mix(body, uSky, clamp(fr, 0.0, 1.0));
    vec3 h = normalize(uSun + v);
    col += vec3(1.0, 0.95, 0.85) * pow(max(dot(n, h), 0.0), 220.0) * 2.2;
    float dist = length(cameraPosition - vW);
    col = mix(col, uHorizon, smoothstep(uFogFar * 0.25, uFogFar, dist));
    gl_FragColor = vec4(col, uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export interface SeaOpts {
  size?: number;
  seg?: number;
  /** 이 z 보다 앞(+z)은 바다 판을 만들지 않는다(단면 보기) */
  cutZ?: number;
  deep?: number;
  shallow?: number;
  sky?: number;
  horizon?: number;
  sun?: THREE.Vector3;
  fogFar?: number;
}

export class Sea {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(o: SeaOpts = {}) {
    const size = o.size ?? 6000;
    const seg = o.seg ?? 300;
    const geo = new THREE.PlaneGeometry(2, 2, seg, seg);
    geo.rotateX(-Math.PI / 2);
    // 가운데는 촘촘하게(약 4 m), 멀수록 성기게: 좌표를 비선형으로 펼친다
    const P = geo.getAttribute('position');
    const half = size / 2;
    const f = (u: number): number => 0.2 * u + 0.8 * u * u * u * u;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i);
      const z = P.getZ(i);
      if (o.cutZ !== undefined) {
        const v = (z + 1) / 2; // 0(앞, 자른 면) ~ 1(먼 곳)
        P.setZ(i, o.cutZ - size * f(1 - v));
        P.setX(i, Math.sign(x) * half * f(Math.abs(x)));
      } else {
        P.setX(i, Math.sign(x) * half * f(Math.abs(x)));
        P.setZ(i, Math.sign(z) * half * f(Math.abs(z)));
      }
    }
    geo.computeBoundingSphere();
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAmp: { value: 1 },
        uDeep: { value: new THREE.Color(o.deep ?? 0x0b3550) },
        uShallow: { value: new THREE.Color(o.shallow ?? 0x1b6a7e) },
        uSky: { value: new THREE.Color(o.sky ?? 0x9cc3e0) },
        uHorizon: { value: new THREE.Color(o.horizon ?? 0xb9d2e6) },
        uSun: { value: (o.sun ?? new THREE.Vector3(0.4, 0.6, 0.5)).clone().normalize() },
        uFogFar: { value: o.fogFar ?? 1600 },
        uOpacity: { value: 1 }
      },
      vertexShader: SEA_VS,
      fragmentShader: SEA_FS
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
  }
  update(t: number): void {
    this.mat.uniforms.uTime!.value = t;
  }
}

// ───────── 단면(물 · 땅) ─────────

const CUT_VS = `
  ${GLSL_WAVES}
  attribute float aTop;
  varying float vY; varying float vTop;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    if (aTop > 0.5) wp.y += waves(wp.xz).x;
    vY = wp.y; vTop = aTop;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const CUT_FS = `
  uniform vec3 uTopC; uniform vec3 uBotC; uniform float uDepth;
  varying float vY; varying float vTop;
  void main() {
    float k = clamp(-vY / uDepth, 0.0, 1.0);
    vec3 col = mix(uTopC, uBotC, k);
    float a = mix(0.62, 0.86, k);
    // 수면 바로 아래 밝은 띠
    col += vec3(0.25, 0.45, 0.5) * smoothstep(1.2, 0.0, -vY) * 0.6;
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** 물 단면(z = cutZ 의 세로 판, 수면 0 ~ −depth). 윗변은 물결을 따라 움직인다 */
export function waterCut(width: number, depth: number, cutZ: number, amp: { value: number }, time: { value: number }): THREE.Mesh {
  // 바다 판의 앞 가장자리와 같은 x 간격(가운데 촘촘, 멀수록 성김) — 이음매가 물결을 함께 따라가게
  const segX = 300;
  const g = new THREE.PlaneGeometry(2, depth, segX, 1);
  g.translate(0, -depth / 2, cutZ);
  const pos = g.getAttribute('position');
  const f = (u: number): number => 0.2 * u + 0.8 * u * u * u * u;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setX(i, Math.sign(x) * (width / 2) * f(Math.abs(x)));
  }
  const top = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) top[i] = pos.getY(i) > -0.01 ? 1 : 0;
  g.setAttribute('aTop', new THREE.BufferAttribute(top, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uAmp: amp, uTopC: { value: new THREE.Color(0x1f8ab8) }, uBotC: { value: new THREE.Color(0x06304a) }, uDepth: { value: depth } },
    vertexShader: CUT_VS,
    fragmentShader: CUT_FS,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  return mesh;
}

/** 땅 단면 그림(모래 → 진흙 → 굳은 땅 → 바위 층) */
export function soilTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  const bands: [number, string][] = [
    [0, '#c9b083'],
    [0.16, '#a88d63'],
    [0.42, '#7d6a52'],
    [0.7, '#5f5650']
  ];
  bands.forEach(([y, col], i) => {
    const y1 = i + 1 < bands.length ? bands[i + 1]![0] : 1;
    g.fillStyle = col;
    g.fillRect(0, y * 256, 512, (y1 - y) * 256 + 1);
  });
  // 알갱이·돌
  let s = 7;
  const rnd = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1800; i++) {
    const y = rnd() * 256;
    g.fillStyle = `rgba(${y > 170 ? '40,36,34' : '255,240,210'},${0.08 + rnd() * 0.12})`;
    const r = y > 170 ? 2 + rnd() * 6 : 0.6 + rnd() * 1.6;
    g.beginPath();
    g.ellipse(rnd() * 512, y, r * 1.6, r, 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** 모래 바닥 무늬 */
export function sandTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#b89d70';
  g.fillRect(0, 0, 256, 256);
  let s = 11;
  const rnd = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${rnd() > 0.5 ? '255,240,210' : '70,55,40'},${0.06 + rnd() * 0.1})`;
    g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
