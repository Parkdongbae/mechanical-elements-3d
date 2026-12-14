// 체험 전용 장면의 바깥 세상: 노을 바다(무인선 임무) / 낮 발사장(포획 임무).
// 배경 그림(kit backdrop)은 카메라를 따라다니는 큰 구, 그 안쪽 가까운 곳은 셰이더로 그린 바다·땅이 멀어질수록 그림에 스며든다.

import * as THREE from 'three';
import { backdrop } from '../../../kit/env';

const OCEAN_VS = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const OCEAN_FS = /* glsl */ `
  uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSun; uniform vec3 uDeep; uniform vec3 uSkyLo; uniform vec3 uSkyHi;
  uniform float uFadeNear; uniform float uFadeFar; uniform vec3 uFoamAt; uniform float uFoam;
  varying vec3 vW;
  vec2 wave(vec2 p, vec2 d, float k, float a, float s) {
    float ph = dot(p, d) * k + uTime * s;
    return d * (a * k * cos(ph));
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  void main() {
    vec2 p = vW.xz;
    float dist = length(cameraPosition.xz - p);
    float far = clamp(dist / 900.0, 0.0, 1.0);
    vec2 g = vec2(0.0);
    g += wave(p, normalize(vec2(1.0, 0.3)), 0.035, 1.2, 0.9);
    g += wave(p, normalize(vec2(-0.4, 1.0)), 0.06, 0.6, 1.3);
    g += wave(p, normalize(vec2(0.8, -0.7)), 0.11, 0.25, 1.9) * (1.0 - far * 0.7);
    g += wave(p, normalize(vec2(0.2, 1.0)), 0.23, 0.10, 2.7) * (1.0 - far);
    float nn = noise(p * 0.35 + uTime * 0.2) - 0.5;
    g += vec2(nn, -nn) * 0.12 * (1.0 - far);
    vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
    vec3 v = normalize(cameraPosition - vW);
    float fres = 0.03 + 0.97 * pow(max(0.0, 1.0 - max(dot(n, v), 0.0)), 5.0);
    vec3 r = reflect(-v, n);
    vec3 sky = mix(uSkyLo, uSkyHi, clamp(r.y * 2.2, 0.0, 1.0));
    float sd = max(dot(r, uSunDir), 0.0);
    float glint = pow(sd, 420.0) * 14.0 + pow(sd, 40.0) * 0.6;
    vec3 col = mix(uDeep, sky, fres) + uSun * glint;
    // 물보라·거품(배 둘레·엔진 아래)
    float fd = length(p - uFoamAt.xz);
    float foam = uFoam * smoothstep(uFoamAt.y, 0.0, fd) * (0.5 + 0.5 * noise(p * 0.8 + uTime));
    col = mix(col, vec3(0.92, 0.9, 0.86), clamp(foam, 0.0, 0.85));
    float a = 1.0 - smoothstep(uFadeNear, uFadeFar, dist);
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const GROUND_FS = /* glsl */ `
  uniform vec3 uSunDir; uniform vec3 uSun; uniform vec3 uAmb; uniform float uFadeNear; uniform float uFadeFar;
  varying vec3 vW;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) { float s = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
  void main() {
    vec2 p = vW.xz;
    float dist = length(cameraPosition.xz - p);
    float big = fbm(p * 0.004);
    float mid = fbm(p * 0.03);
    float fine = noise(p * 0.6) * (1.0 - clamp(dist / 400.0, 0.0, 1.0));
    vec3 grass = mix(vec3(0.2, 0.29, 0.1), vec3(0.42, 0.44, 0.2), mid);
    vec3 dirt = mix(vec3(0.5, 0.42, 0.3), vec3(0.62, 0.55, 0.42), fine);
    vec3 col = mix(grass, dirt, smoothstep(0.45, 0.7, big + mid * 0.3));
    col *= 0.75 + fine * 0.45;
    // 듬성듬성 덤불(작은 짙은 점)
    float bush = smoothstep(0.78, 0.86, noise(p * 0.22 + 7.0)) * (1.0 - clamp(dist / 1500.0, 0.0, 1.0));
    col = mix(col, vec3(0.1, 0.16, 0.06), bush * 0.7);
    float lit = max(0.0, uSunDir.y);
    col = col * (uAmb + uSun * lit * 0.9);
    float a = 1.0 - smoothstep(uFadeNear, uFadeFar, dist);
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export interface WorldSet {
  group: THREE.Group;
  sky: THREE.Mesh;
  /** 카메라를 따라 땅·바다·하늘 옮기기 + 시간 */
  update(cam: THREE.Vector3, t: number): void;
  /** 물보라 거품(바다만): 자리와 세기 */
  foam?(x: number, z: number, radius: number, k: number): void;
  sunDir: THREE.Vector3;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  fill: THREE.DirectionalLight;
  bg: number;
  fogNear: number;
  fogFar: number;
  exposure: number;
  /** 바닥 높이(바다 = 수면) */
  surfaceY: number;
}

function lights(sunDir: THREE.Vector3, sunColor: number, sunI: number, sky: number, ground: number, hemiI: number, fillColor: number, fillI: number): { sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; fill: THREE.DirectionalLight } {
  const sun = new THREE.DirectionalLight(sunColor, sunI);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -70;
  sc.right = 70;
  sc.top = 70;
  sc.bottom = -70;
  sc.near = 10;
  sc.far = 600;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.position.copy(sunDir).multiplyScalar(300);
  const hemi = new THREE.HemisphereLight(sky, ground, hemiI);
  const fill = new THREE.DirectionalLight(fillColor, fillI);
  fill.position.set(0.2, 0.5, 1).multiplyScalar(300);
  return { sun, hemi, fill };
}

/** 노을 바다 */
export function oceanWorld(): WorldSet {
  const group = new THREE.Group();
  // 그림 속 해가 앞 왼쪽(-z 쪽, 조금 -x)에 오게 돌린다
  const rot = 2.12;
  const sky = backdrop('ocean', { radius: 12000, rotate: rot });
  group.add(sky);
  const sunDir = new THREE.Vector3(Math.cos(rot), 0.08, -Math.sin(rot)).normalize();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDir.clone().setY(0.035).normalize() },
      uSun: { value: new THREE.Color(1.0, 0.62, 0.28) },
      uDeep: { value: new THREE.Color(0.02, 0.05, 0.09) },
      uSkyLo: { value: new THREE.Color(0.95, 0.45, 0.22) },
      uSkyHi: { value: new THREE.Color(0.32, 0.22, 0.42) },
      uFadeNear: { value: 2600 },
      uFadeFar: { value: 8500 },
      uFoamAt: { value: new THREE.Vector3(0, 1, 0) },
      uFoam: { value: 0 }
    },
    vertexShader: OCEAN_VS,
    fragmentShader: OCEAN_FS,
    transparent: true,
    depthWrite: false
  });
  const sea = new THREE.Mesh(new THREE.CircleGeometry(9000, 96), mat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -5;
  sea.renderOrder = -5;
  group.add(sea);
  const L = lights(sunDir, 0xffa060, 2.6, 0xb48ab8, 0x1a2230, 0.9, 0xcfd8ff, 0.55);
  group.add(L.sun, L.sun.target, L.hemi, L.fill);
  return {
    group,
    sky,
    sunDir,
    ...L,
    bg: 0x2a1a22,
    fogNear: 1500,
    fogFar: 11000,
    exposure: 1.0,
    surfaceY: -5,
    update(cam, t) {
      sky.position.copy(cam);
      sea.position.x = cam.x;
      sea.position.z = cam.z;
      mat.uniforms.uTime!.value = t;
    },
    foam(x, z, radius, k) {
      (mat.uniforms.uFoamAt!.value as THREE.Vector3).set(x, radius, z);
      mat.uniforms.uFoam!.value = k;
    }
  };
}

/** 맑은 낮 발사장 */
export function dayWorld(): WorldSet {
  const group = new THREE.Group();
  const sky = backdrop('day', { radius: 12000, rotate: 0 });
  group.add(sky);
  const sunDir = new THREE.Vector3(-0.45, 0.72, 0.5).normalize();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDir },
      uSun: { value: new THREE.Color(1.0, 0.96, 0.88) },
      uAmb: { value: new THREE.Color(0.34, 0.38, 0.46) },
      uFadeNear: { value: 6000 },
      uFadeFar: { value: 11500 }
    },
    vertexShader: OCEAN_VS,
    fragmentShader: GROUND_FS,
    transparent: true,
    depthWrite: false
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(12000, 96), mat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  ground.renderOrder = -5;
  group.add(ground);
  // 그림자 받는 가까운 땅(셰이더 땅은 그림자를 못 받으니 반투명 그림자 판을 깐다)
  const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.ShadowMaterial({ opacity: 0.35 }));
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.position.y = 0.01;
  shadowCatcher.receiveShadow = true;
  group.add(shadowCatcher);
  const L = lights(sunDir, 0xfff1dc, 3.0, 0xbcd6ff, 0x6a6048, 1.1, 0xffffff, 0.35);
  group.add(L.sun, L.sun.target, L.hemi, L.fill);
  return {
    group,
    sky,
    sunDir,
    ...L,
    bg: 0x9cc8f0,
    fogNear: 2500,
    fogFar: 14000,
    exposure: 1.0,
    surfaceY: 0,
    update(cam) {
      sky.position.copy(cam);
      ground.position.x = cam.x;
      ground.position.z = cam.z;
    }
  };
}
