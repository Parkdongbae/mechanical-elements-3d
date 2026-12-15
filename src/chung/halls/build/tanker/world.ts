// 유조선 공법 체험의 바깥 장면: 하늘, 바다(물결·물살 줄무늬·흙탕물 셰이더), 바닥, 양쪽에서 뻗어 온 방조제, 메움 둑,
// 흐름 점(물살을 따라 움직이는 점), 틈의 물살 화살표, 「남은 틈 270 m」 치수선.
// 물살 모양은 sim.ts 의 current() 와 같다(셰이더에도 같은 식을 옮겼다).

import * as THREE from 'three';
import { glowSprite } from '../../../../musk/kit/fx';
import { textSprite } from '../../../../musk/kit/text';
import { DEPTH, DIKE_HALF, GAP_HALF, current, type Vec } from './sim';
import { dikeGeometry, dikeHead, dikeSection, rockGeometry, rockTexture } from './hull';

export const CREST = 6; // 방조제 마루 높이(물 위)
export const CREST_HALF = 9; // 마루 반폭
export const SLOPE = (DIKE_HALF - CREST_HALF) / CREST; // 비탈 가로/세로(물높이 반폭이 DIKE_HALF 가 되게)
export const ARM_END = GAP_HALF + DIKE_HALF; // 마루 끝(머리 반원뿔의 가운데)
export const ARM_LEN = 1700;
/** 메움 둑: 배 뒤(안쪽)에 쌓는다. 단면 가운데가 안쪽으로 치우쳐 배 몸과 겹치지 않는다. 전체 길이로 만들고 scale.x(0~1)로 자란다 */
export const FILL_START = GAP_HALF + 11;
const FILL_TOP = CREST + 0.3;

const WATER_VS = /* glsl */ `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const WATER_FS = /* glsl */ `
uniform float uT;
uniform float uQ;
uniform float uMud;
uniform float uFillX;
uniform float uFoamK;
uniform vec3 uSun;
uniform vec3 uFog;
uniform float uFogD;
uniform vec3 uSky;
uniform vec3 uDeep;
varying vec3 vW;
const float GH = ${GAP_HALF.toFixed(1)};
const float DH = ${DIKE_HALF.toFixed(1)};
const float R0 = ${((2 * GAP_HALF) / Math.PI).toFixed(3)};
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
vec2 flow(vec2 p) {
  float q = uQ;
  if (p.y < -DH) {
    vec2 d = vec2(-p.x, -DH - p.y);
    float r = max(length(d), 0.001);
    float s = q * min(1.0, R0 / r);
    float k = min(1.0, r / R0);
    vec2 dir = normalize(d / r * k + vec2(0.0, 1.0 - k));
    return dir * s;
  }
  if (p.y <= DH) return abs(p.x) > GH ? vec2(0.0) : vec2(0.0, q);
  float dd = p.y - DH;
  float hw = GH + dd * 0.35;
  float f = exp(-pow(max(0.0, abs(p.x) - hw * 0.7) / (hw * 0.45), 2.0));
  return vec2(p.x / hw * 0.35, 1.0) * q * (GH / hw) * f;
}
vec2 waveG(vec2 p, vec2 dir, float k, float a, float sp) {
  float ph = dot(p, dir) * k + uT * sp;
  return dir * (a * k * cos(ph));
}
void main() {
  vec2 p = vW.xz;
  vec2 f = flow(p);
  float sp = length(f);
  vec2 g = vec2(0.0);
  g += waveG(p, normalize(vec2(0.3, 1.0)), 0.06, 0.55, 1.3);
  g += waveG(p, normalize(vec2(-0.8, 0.6)), 0.11, 0.22, 1.9);
  g += waveG(p, normalize(vec2(0.9, 0.2)), 0.23, 0.09, 2.7);
  // 물살 줄무늬: 흐름선 좌표(바다 쪽은 틈 입구 둘레의 각도·거리, 틈과 안쪽은 x·z)에서 흐름 방향으로 길게 늘인 무늬를
  // 물살 빠르기만큼 흘려보낸다. 빠르기가 곳마다 달라 무늬가 늘어지지 않게 두 위상을 번갈아 섞는다(흐름 지도 기법)
  vec2 st;
  if (p.y < -DH) {
    // 틈 입구 선분에서 가장 가까운 점 둘레: 입구 앞은 곧은 줄, 옆은 입구 끝을 돌아 모이는 줄
    vec2 q0 = vec2(clamp(p.x, -GH * 0.85, GH * 0.85), -DH);
    vec2 d = p - q0;
    st = vec2(q0.x + atan(d.x, -d.y) * 60.0, -length(d));
  } else st = vec2(p.x, p.y + DH);
  float ph = uT * 0.4;
  float f1 = fract(ph);
  float f2 = fract(ph + 0.5);
  float w1 = 1.0 - abs(2.0 * f1 - 1.0);
  float adv = sp * 2.5 * 6.0;
  vec2 c1 = vec2(st.x * 0.11, (st.y - f1 * adv) * 0.022 + floor(ph) * 3.7);
  vec2 c2 = vec2(st.x * 0.11, (st.y - f2 * adv) * 0.022 + floor(ph + 0.5) * 5.3);
  float n1 = noise(c1) * 0.6 + noise(c1 * 2.7 + 1.3) * 0.4;
  float n2 = noise(c2) * 0.6 + noise(c2 * 2.7 + 1.3) * 0.4;
  float nn = n1 * w1 + n2 * (1.0 - w1);
  float streak = smoothstep(0.56, 0.86, nn);
  float fast = smoothstep(0.5, 2.6, sp);
  vec2 fd = sp > 0.001 ? f / sp : vec2(0.0, 1.0);
  vec2 side = vec2(fd.y, -fd.x);
  g += side * (nn - 0.5) * 0.35 * fast;
  vec3 nrm = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 V = normalize(cameraPosition - vW);
  float ndv = max(dot(nrm, V), 0.0);
  float fres = pow(max(0.0, 1.0 - ndv), 4.0);
  vec3 col = mix(uDeep, uSky, 0.08 + 0.5 * fres);
  vec3 H = normalize(uSun + V);
  // 햇빛 반짝임: 해 쪽을 볼 때(4·5단계 시점) 넓은 흰 띠로 번지지 않게 좁고 약하게. 먼 물일수록 더 줄인다
  float spec = pow(max(dot(nrm, H), 0.0), 420.0);
  float farK = 1.0 - smoothstep(600.0, 2600.0, length(cameraPosition - vW));
  col += vec3(1.0, 0.95, 0.85) * spec * 0.14 * (0.35 + 0.65 * farK);
  // 흰 물거품: 빠른 물살 줄무늬(틈 둘레에서 가장 짙다)
  float foam = streak * fast * 0.5 * uFoamK;
  col = mix(col, vec3(0.86, 0.9, 0.9), clamp(foam, 0.0, 0.8));
  // 흙탕물: 메움 끝(배 뒤 안쪽) 둘레
  float m1 = exp(-(pow((p.x - uFillX) / 80.0, 2.0) + pow((p.y - 30.0) / 70.0, 2.0)));
  float m2 = exp(-(pow((p.x + uFillX) / 80.0, 2.0) + pow((p.y - 30.0) / 70.0, 2.0)));
  float mud = uMud * clamp(m1 + m2, 0.0, 1.0) * (0.75 + 0.25 * noise(p * 0.03 + uT * 0.05));
  col = mix(col, vec3(0.42, 0.34, 0.22), clamp(mud, 0.0, 0.85));
  float d = length(cameraPosition - vW);
  float fg = 1.0 - exp(-uFogD * uFogD * d * d);
  col = mix(col, uFog, fg);
  gl_FragColor = vec4(col, mix(0.86, 1.0, max(fg, mud * 0.6)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SKY_FS = /* glsl */ `
uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSun; varying vec3 vD;
void main() {
  vec3 d = normalize(vD);
  float h = max(d.y, 0.0);
  vec3 c = mix(uHor, uTop, pow(h, 0.55));
  float s = max(dot(d, uSun), 0.0);
  c += vec3(1.0, 0.92, 0.75) * (pow(s, 600.0) * 3.0 + pow(s, 12.0) * 0.18);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const SKY = { top: 0x5e8fc4, horizon: 0xcfdbe2, fog: 0xc9d5dc };
export const SUN_DIR = new THREE.Vector3(-0.45, 0.55, -0.7).normalize();

/** 흐름 점: 물살을 따라 움직이는 점들(빠른 곳일수록 빨리, 멈추면 흐려진다) */
export class FlowField extends THREE.Points {
  private n: number;
  private p: Float32Array;
  private c: Float32Array;
  private age: Float32Array;
  private life: Float32Array;
  private tmp: Vec = { x: 0, z: 0 };
  /** 화면에서 움직임을 보이기 위한 빠르기 배율 */
  vis = 7;
  constructor(n: number) {
    const geo = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3);
    const c = new Float32Array(n * 4);
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(c, 4).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.PointsMaterial({ size: 2.6, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true, fog: true });
    super(geo, mat);
    this.n = n;
    this.p = p;
    this.c = c;
    this.age = new Float32Array(n);
    this.life = new Float32Array(n);
    this.frustumCulled = false;
    this.renderOrder = 3;
    for (let i = 0; i < n; i++) this.spawn(i, true);
  }
  private spawn(i: number, first = false): void {
    let x: number;
    let z: number;
    if (Math.random() < 0.82) {
      // 바다 쪽: 틈 입구 둘레에 몰리게(가까울수록 촘촘)
      const a = rand(-Math.PI * 0.98, -Math.PI * 0.02);
      const r = first ? rand(20, 700) : rand(380, 720);
      x = Math.cos(a) * r;
      z = -DIKE_HALF + Math.sin(a) * r;
    } else {
      x = rand(-GAP_HALF, GAP_HALF) * 0.95;
      z = first ? rand(-DIKE_HALF, 400) : rand(-DIKE_HALF - 30, DIKE_HALF);
    }
    this.p[i * 3] = x;
    this.p[i * 3 + 1] = 0.5;
    this.p[i * 3 + 2] = z;
    this.age[i] = first ? rand(0, 4) : 0;
    this.life[i] = rand(9, 18);
  }
  update(dt: number, u: number, open: number): void {
    const q = u * open;
    for (let i = 0; i < this.n; i++) {
      const k = i * 3;
      const x = this.p[k]!;
      const z = this.p[k + 2]!;
      current(x, z, u, open, this.tmp);
      const s = Math.hypot(this.tmp.x, this.tmp.z);
      this.p[k] = x + this.tmp.x * dt * this.vis;
      this.p[k + 2] = z + this.tmp.z * dt * this.vis;
      this.age[i] = this.age[i]! + dt;
      const nx = this.p[k]!;
      const nz = this.p[k + 2]!;
      const inDike = Math.abs(nx) > GAP_HALF - 2 && Math.abs(nz) < DIKE_HALF + 3;
      if (nz > 560 || Math.abs(nx) > 900 || nz < -800 || this.age[i]! > this.life[i]! || inDike) this.spawn(i);
      // 밝기: 빠를수록 또렷, 수명 처음·끝은 흐리게
      const a = this.age[i]! / this.life[i]!;
      const fade = Math.min(1, a * 6) * Math.min(1, (1 - a) * 5);
      const vis = q > 0.02 ? THREE.MathUtils.smoothstep(s, 0.05, 0.5) : 0;
      const c = i * 4;
      const hot = THREE.MathUtils.clamp((s - 1) / 2, 0, 1);
      this.c[c] = 0.85 + 0.15 * hot;
      this.c[c + 1] = 0.95;
      this.c[c + 2] = 1;
      this.c[c + 3] = fade * vis * 0.9;
    }
    (this.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }
}

function rand(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

function dotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.75)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export interface World {
  group: THREE.Group;
  water: THREE.ShaderMaterial;
  /** 메움 둑(왼쪽·오른쪽) — scale.x = 메운 비(오른쪽은 음수) */
  fill: [THREE.Mesh, THREE.Mesh];
  /** 메움 둑 위 돌 무더기 */
  fillRocks: THREE.InstancedMesh;
  flow: FlowField;
  arrows: THREE.Group;
  gapLabel: THREE.Group;
  sun: THREE.DirectionalLight;
  /** 매 프레임: open = 틈이 열린 정도, fillK = 메운 정도(0~1) */
  update(dt: number, t: number, u: number, open: number, fillK: number, mud: number): void;
}

export function buildWorld(): World {
  const group = new THREE.Group();
  group.name = 'tanker-world';

  // 하늘
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(7000, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: { uTop: { value: new THREE.Color(SKY.top) }, uHor: { value: new THREE.Color(SKY.horizon) }, uSun: { value: SUN_DIR.clone() } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: SKY_FS,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    })
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  group.add(sky);
  sky.onBeforeRender = (_r, _s, cam) => sky.position.copy(cam.position);

  // 빛
  const hemi = new THREE.HemisphereLight(0xdfeaf5, 0x6a5a42, 1.5);
  const sun = new THREE.DirectionalLight(0xfff2de, 2.6);
  sun.position.copy(SUN_DIR).multiplyScalar(800);
  group.add(hemi, sun, sun.target);

  // 바다 바닥(진흙)
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ color: 0x4f4a3b, roughness: 1 }));
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = -DEPTH;
  group.add(bed);

  // 물
  const water = new THREE.ShaderMaterial({
    uniforms: {
      uT: { value: 0 },
      uQ: { value: 2 },
      uMud: { value: 0 },
      uFillX: { value: FILL_START },
      uFoamK: { value: 1 },
      uSun: { value: SUN_DIR.clone() },
      uFog: { value: new THREE.Color(SKY.fog) },
      uFogD: { value: 0.00028 },
      uSky: { value: new THREE.Color(0xb8cad6) },
      uDeep: { value: new THREE.Color(0x1d3f45) }
    },
    vertexShader: WATER_VS,
    fragmentShader: WATER_FS,
    transparent: true,
    depthWrite: false
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000, 1, 1), water);
  sea.rotation.x = -Math.PI / 2;
  sea.renderOrder = 2;
  group.add(sea);

  // 방조제 두 팔 + 머리
  const rockMat = new THREE.MeshStandardMaterial({ map: rockTexture(0), roughness: 0.95, metalness: 0 });
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x8d8576, roughness: 1 });
  const sec = dikeSection(CREST_HALF, CREST, -DEPTH, SLOPE);
  for (const sd of [-1, 1]) {
    const arm = new THREE.Mesh(dikeGeometry(sec, ARM_LEN), rockMat);
    if (sd > 0) arm.position.x = ARM_END;
    else {
      arm.position.x = -ARM_END;
      arm.rotation.y = Math.PI;
    }
    group.add(arm);
    const head = new THREE.Mesh(dikeHead(CREST_HALF, CREST, -DEPTH, SLOPE), rockMat);
    head.position.x = sd * ARM_END;
    if (sd < 0) head.rotation.y = Math.PI;
    group.add(head);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ARM_LEN, CREST_HALF * 1.2), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(sd * (ARM_END + ARM_LEN / 2), CREST + 0.06, 0);
    group.add(road);
  }
  // 머리 둘레 큰 돌(물높이 둘레에 흩어진 피복석)
  const armorGeo = rockGeometry(2.2);
  const armor = new THREE.InstancedMesh(armorGeo, new THREE.MeshStandardMaterial({ map: rockTexture(1), roughness: 0.95 }), 160);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  let ai = 0;
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 80; i++) {
      // 머리 반원 둘레와 팔 앞쪽 비탈
      let x: number;
      let z: number;
      const y = rand(-2.5, 4.5);
      const rr = CREST_HALF + (CREST - y) * SLOPE + rand(-1, 1.5);
      if (i < 40) {
        const a = rand(-Math.PI / 2, Math.PI / 2);
        x = sd * (ARM_END - Math.cos(a) * rr);
        z = Math.sin(a) * rr;
      } else {
        x = sd * (ARM_END + rand(0, 240));
        z = (Math.random() < 0.5 ? -1 : 1) * rr;
      }
      e.set(rand(0, 6), rand(0, 6), rand(0, 6));
      q.setFromEuler(e);
      const s = rand(0.7, 1.5);
      m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * rand(0.7, 1), s));
      armor.setMatrixAt(ai++, m4);
    }
  }
  group.add(armor);

  // 메움 둑(배 뒤 안쪽으로 치우친 단면). 길이 1 짜리를 scale.x 로 늘린다
  const fillShape = new THREE.Shape();
  fillShape.moveTo(-14, -DEPTH);
  fillShape.lineTo(56, -DEPTH);
  fillShape.lineTo(32, 0);
  fillShape.lineTo(26, FILL_TOP);
  fillShape.lineTo(-6, FILL_TOP);
  fillShape.lineTo(-10, 0);
  fillShape.closePath();
  const fillGeo = dikeGeometry(fillShape, FILL_START, 0.05);
  const fillMat = new THREE.MeshStandardMaterial({ map: rockTexture(0), color: 0xe2d2b0, roughness: 1 });
  const fillL = new THREE.Mesh(fillGeo, fillMat);
  const fillR = new THREE.Mesh(fillGeo, fillMat);
  fillL.position.x = -FILL_START;
  fillR.position.x = FILL_START;
  // 오른쪽은 x 로 뒤집어(-x 쪽으로 자란다) 단면은 그대로 안쪽에 둔다
  fillR.scale.set(-0.001, 1, 1);
  fillL.scale.set(0.001, 1, 1);
  fillL.visible = fillR.visible = false;
  group.add(fillL, fillR);
  const fillRocks = new THREE.InstancedMesh(rockGeometry(1.6), fillMat, 120);
  fillRocks.count = 0;
  group.add(fillRocks);

  // 땅: 방조제가 닿는 양쪽 곶과 안쪽 바닷가의 낮은 산
  const landMat = new THREE.MeshStandardMaterial({ color: 0x6f7a4c, roughness: 1 });
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x55653c, roughness: 1, flatShading: true });
  for (const sd of [-1, 1]) {
    const land = new THREE.Mesh(new THREE.BoxGeometry(2600, 8, 5200), landMat);
    land.position.set(sd * (ARM_END + ARM_LEN + 1250), 0, 1400);
    group.add(land);
  }
  const shore = new THREE.Mesh(new THREE.BoxGeometry(5200, 8, 2400), landMat);
  shore.position.set(0, 0, 3000);
  group.add(shore);
  for (let i = 0; i < 16; i++) {
    const hg = new THREE.ConeGeometry(rand(220, 520), rand(90, 260), 9, 3);
    const hp = hg.getAttribute('position');
    for (let k = 0; k < hp.count; k++) {
      if (hp.getY(k) < hg.parameters.height / 2 - 1) {
        hp.setX(k, hp.getX(k) * rand(0.85, 1.15));
        hp.setZ(k, hp.getZ(k) * rand(0.85, 1.15));
        hp.setY(k, hp.getY(k) + rand(-12, 12));
      }
    }
    hg.computeVertexNormals();
    const h = new THREE.Mesh(hg, hillMat);
    const side = i % 3;
    if (side === 0) h.position.set(rand(-2200, 2200), hg.parameters.height / 2, rand(2300, 3600));
    else h.position.set((side === 1 ? -1 : 1) * rand(ARM_END + ARM_LEN + 250, ARM_END + ARM_LEN + 1600), hg.parameters.height / 2, rand(-500, 2400));
    group.add(h);
  }
  const sunGlow = glowSprite(0xfff0c8, 900, 0.5);
  sunGlow.position.copy(SUN_DIR).multiplyScalar(5600);
  (sunGlow.material as THREE.SpriteMaterial).fog = false;
  group.add(sunGlow);

  // 흐름 점
  const flow = new FlowField(700);
  group.add(flow);

  // 틈의 물살 화살표(물 위에 뜬 납작한 화살표)
  const arrows = new THREE.Group();
  const ash = new THREE.Shape();
  ash.moveTo(-4, 0);
  ash.lineTo(4, 0);
  ash.lineTo(4, 22);
  ash.lineTo(10, 22);
  ash.lineTo(0, 36);
  ash.lineTo(-10, 22);
  ash.lineTo(-4, 22);
  ash.closePath();
  const ag = new THREE.ShapeGeometry(ash);
  ag.rotateX(Math.PI / 2); // 모양 y → +z
  const am = new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.92, depthWrite: false, fog: false, side: THREE.DoubleSide });
  for (const x of [-80, 0, 80]) {
    const a = new THREE.Mesh(ag, am);
    a.position.set(x, 1.2, -20);
    a.renderOrder = 5;
    arrows.add(a);
  }
  group.add(arrows);

  // 「남은 틈 270 m」 치수선
  const gapLabel = new THREE.Group();
  const lm = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(GAP_HALF * 2, 0.9, 0.9), lm);
  bar.position.set(0, 30, 0);
  gapLabel.add(bar);
  for (const sd of [-1, 1]) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.9, 26, 0.9), lm);
    tick.position.set(sd * GAP_HALF, 19, 0);
    gapLabel.add(tick);
  }
  group.add(gapLabel);

  return {
    group,
    water,
    fill: [fillL, fillR],
    fillRocks,
    flow,
    arrows,
    gapLabel,
    sun,
    update(dt, t, u, open, fillK, mud) {
      const wu = water.uniforms;
      wu.uT!.value = t;
      wu.uQ!.value = u * open;
      wu.uMud!.value = mud;
      wu.uFillX!.value = FILL_START - fillK * FILL_START;
      flow.update(dt, u, open);
      const k = open * u;
      arrows.children.forEach((a, i) => {
        const s = THREE.MathUtils.clamp(k / 2.4, 0.04, 1.6);
        a.scale.set(0.8 + 0.4 * Math.min(1, s), 1, s);
        a.position.z = -16 + ((t * k * 4 + i * 11) % 24);
        a.visible = k > 0.05;
      });
      fillL.visible = fillR.visible = fillK > 0.004;
      fillL.scale.x = Math.max(0.001, fillK);
      fillR.scale.x = -Math.max(0.001, fillK);
    }
  };
}

/** 장면 글자 표지(치수선 글) */
export function gapText(text: string): THREE.Sprite {
  const s = textSprite(text, 16, { color: '#ffffff', weight: 900, glow: 'rgba(0,0,0,0.8)' });
  (s.material as THREE.SpriteMaterial).fog = false;
  (s.material as THREE.SpriteMaterial).depthTest = false;
  s.renderOrder = 9;
  return s;
}
