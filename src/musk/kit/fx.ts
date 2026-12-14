// 입자·흐름 효과: 엔진 불꽃, 연기·먼지·불티, 흐름 점, 빛줄기(빔), 조명 원뿔, 빛 웅덩이, 빛 점.
// 모두 THREE.Object3D 를 상속하므로 add 하고, 매 프레임 update(dt, t) 를 부른다. 입자 수는 품질 설정을 따른다.

import * as THREE from 'three';
import { radialTexture } from './text';
import { isBright } from './theme';

let quality: 'high' | 'low' = 'high';
/** Museum 이 장면 품질에 맞춰 부른다 */
export function setFxQuality(q: 'high' | 'low'): void {
  quality = q;
}
/** 입자 수 배율(높음 1, 낮음 0.4) */
export function fxScale(): number {
  return quality === 'high' ? 1 : 0.4;
}

// ───────── 엔진 불꽃 ─────────

export interface FlameOpts {
  /** 불꽃 길이 m (노즐 끝에서 -y 방향) */
  length?: number;
  /** 노즐 출구 반지름 m */
  radius?: number;
  /** 속불꽃 색 */
  core?: number;
  /** 겉불꽃 색 */
  outer?: number;
  /** 마하 다이아몬드(밝은 마디) 개수, 0 이면 없음 */
  diamonds?: number;
}

const FLAME_VS = /* glsl */ `
  uniform float uTime; uniform float uThrottle;
  varying float vS; varying vec3 vN; varying vec3 vV;
  void main() {
    vS = uv.y; // 0 = 노즐, 1 = 끝
    vec3 p = position;
    float w = sin(uTime * 37.0 + p.y * 9.0) * 0.5 + sin(uTime * 23.0 - p.y * 5.0) * 0.5;
    p.xz *= 1.0 + w * 0.06 * vS;
    p.y *= mix(0.35, 1.0, uThrottle) * (1.0 + 0.05 * sin(uTime * 51.0));
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const FLAME_FS = /* glsl */ `
  uniform vec3 uCore; uniform vec3 uOuter; uniform float uTime; uniform float uThrottle; uniform float uDiamonds; uniform float uInner;
  varying float vS; varying vec3 vN; varying vec3 vV;
  void main() {
    float face = abs(dot(normalize(vN), normalize(vV)));
    float body = pow(face, uInner > 0.5 ? 2.0 : 1.2);
    float fade = pow(max(0.0, 1.0 - vS), uInner > 0.5 ? 2.2 : 1.3) * smoothstep(0.0, 0.04, vS + 0.02);
    float dia = 0.0;
    if (uDiamonds > 0.0) {
      float k = fract(vS * uDiamonds - 0.15);
      dia = (1.0 - smoothstep(0.0, 0.35, abs(k - 0.5) - 0.12)) * (1.0 - vS) * 1.4;
    }
    float flick = 0.85 + 0.15 * sin(uTime * 61.0 + vS * 20.0);
    vec3 col = mix(uOuter, uCore, clamp(fade * 1.2 + dia * 0.6, 0.0, 1.0));
    float a = (body * fade * flick + dia * body) * uThrottle;
    gl_FragColor = vec4(col * a * (uInner > 0.5 ? 3.0 : 1.6), 1.0);
  }`;

function flameGeometry(len: number, r: number, bulge: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const n = 24;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const rr = r * (1 + bulge * Math.sin(Math.PI * Math.min(1, s * 1.6))) * Math.pow(1 - s, 0.55) + 0.001;
    pts.push(new THREE.Vector2(rr, -s * len));
  }
  const g = new THREE.LatheGeometry(pts, 28);
  // Lathe 의 uv.y 는 점 순서(0 → 1) = 노즐 → 끝
  return g;
}

/** 엔진 불꽃(노즐 출구가 원점, -y 로 뻗음). throttle 0~1 */
export class Flame extends THREE.Group {
  throttle = 1;
  private mats: THREE.ShaderMaterial[] = [];
  constructor(o: FlameOpts = {}) {
    super();
    const len = o.length ?? 3;
    const r = o.radius ?? 0.4;
    const mk = (inner: boolean, l: number, rr: number, bulge: number): void => {
      const m = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uThrottle: { value: 1 },
          uCore: { value: new THREE.Color(o.core ?? 0xfff4d6) },
          uOuter: { value: new THREE.Color(o.outer ?? 0xff7a1a) },
          uDiamonds: { value: inner ? (o.diamonds ?? 0) : 0 },
          uInner: { value: inner ? 1 : 0 }
        },
        vertexShader: FLAME_VS,
        fragmentShader: FLAME_FS,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      this.mats.push(m);
      const mesh = new THREE.Mesh(flameGeometry(l, rr, bulge), m);
      mesh.userData.noAO = true;
      mesh.renderOrder = 5;
      this.add(mesh);
    };
    mk(false, len, r * 1.05, 0.35);
    mk(true, len * 0.6, r * 0.7, 0.1);
    const glow = glowSprite(o.outer ?? 0xff7a1a, r * 6, 0.5);
    glow.position.y = -r * 0.6;
    this.add(glow);
  }
  update(_dt: number, t: number): void {
    for (const m of this.mats) {
      m.uniforms.uTime!.value = t;
      m.uniforms.uThrottle!.value = this.throttle;
    }
    this.visible = this.throttle > 0.01;
  }
}

// ───────── 입자(연기·먼지·불티) ─────────

export interface ParticleOpts {
  /** 최대 입자 수(품질 배율 적용 전) */
  count?: number;
  /** 'smoke' = 회색 보통 혼합, 'glow' = 가산 혼합(불티·빛 가루) */
  kind?: 'smoke' | 'glow';
  color?: number;
  /** 수명 초 [최소, 최대] */
  life?: [number, number];
  /** 크기 m [처음, 끝] */
  size?: [number, number];
  /** 초당 생성 수(품질 배율 적용 전) */
  rate?: number;
  /** 처음 속도(방향 벡터, m/s) */
  velocity?: [number, number, number];
  /** 속도 흩어짐(m/s) */
  spread?: number;
  /** 중력·부력(m/s², +y 는 위로) */
  gravity?: number;
  /** 공기 저항(0~1/초) */
  drag?: number;
  /** 생성 위치 흩어짐 반지름 m */
  radius?: number;
  opacity?: number;
}

const PART_VS = /* glsl */ `
  attribute float aSize; attribute float aAlpha;
  varying float vAlpha;
  uniform float uScale;
  void main() {
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const PART_FS = /* glsl */ `
  uniform vec3 uColor; uniform float uGlow;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c) * 2.0;
    float a = 1.0 - smoothstep(0.0, 1.0, d);
    a *= a;
    if (uGlow > 0.5) gl_FragColor = vec4(uColor * a * vAlpha * 2.0, 1.0);
    else gl_FragColor = vec4(uColor, a * vAlpha);
  }`;

/** 입자 뿜개 — emitter 위치(이 객체의 월드 위치)에서 뿜는다. 입자는 월드 좌표로 남는다 */
export class Particles extends THREE.Object3D {
  emitting = true;
  /** 생성량 배율(0~1) */
  rate = 1;
  private o: Required<ParticleOpts>;
  private n: number;
  private pos: Float32Array;
  private vel: Float32Array;
  private age: Float32Array;
  private life: Float32Array;
  private size: Float32Array;
  private alpha: Float32Array;
  private points: THREE.Points;
  private geo: THREE.BufferGeometry;
  private acc = 0;
  private next = 0;
  private wp = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private q = new THREE.Quaternion();
  constructor(opts: ParticleOpts = {}) {
    super();
    this.o = {
      count: 200,
      kind: 'smoke',
      color: 0xbfc4ca,
      life: [1.5, 3],
      size: [0.4, 2.2],
      rate: 60,
      velocity: [0, 2, 0],
      spread: 0.8,
      gravity: 0.3,
      drag: 0.6,
      radius: 0.2,
      opacity: 0.45,
      ...opts
    };
    this.n = Math.max(8, Math.round(this.o.count * fxScale()));
    this.pos = new Float32Array(this.n * 3);
    this.vel = new Float32Array(this.n * 3);
    this.age = new Float32Array(this.n).fill(1e9);
    this.life = new Float32Array(this.n).fill(1);
    this.size = new Float32Array(this.n);
    this.alpha = new Float32Array(this.n);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const glow = this.o.kind === 'glow';
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(this.o.color) }, uGlow: { value: glow ? 1 : 0 }, uScale: { value: 600 } },
      vertexShader: PART_VS,
      fragmentShader: PART_FS,
      transparent: true,
      depthWrite: false,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    // 입자는 월드 좌표에 그린다: 부모 변환을 따르지 않게 월드 행렬을 단위 행렬로 묶어 둔다
    this.points.matrixAutoUpdate = false;
    this.points.matrixWorldAutoUpdate = false;
    this.points.userData.noAO = true;
    this.points.renderOrder = 4;
    this.add(this.points);
  }
  /** 한꺼번에 n 개 뿜기(폭발·먼지 일으키기) */
  burst(n: number, speed = 1): void {
    // 뿜개를 옮긴 직후에도 지금 자리에서 뿜게(마지막 update 때 자리가 아니라)
    this.getWorldPosition(this.wp);
    this.getWorldQuaternion(this.q);
    const k = Math.round(n * fxScale());
    for (let i = 0; i < k; i++) this.spawn(speed);
  }
  private spawn(speed = 1): void {
    const i = this.next;
    this.next = (this.next + 1) % this.n;
    const o = this.o;
    const r = o.radius;
    this.pos[i * 3] = this.wp.x + (Math.random() - 0.5) * 2 * r;
    this.pos[i * 3 + 1] = this.wp.y + (Math.random() - 0.5) * 2 * r * 0.3;
    this.pos[i * 3 + 2] = this.wp.z + (Math.random() - 0.5) * 2 * r;
    this.dir.set(o.velocity[0], o.velocity[1], o.velocity[2]).applyQuaternion(this.q).multiplyScalar(speed);
    this.vel[i * 3] = this.dir.x + (Math.random() - 0.5) * 2 * o.spread * speed;
    this.vel[i * 3 + 1] = this.dir.y + (Math.random() - 0.5) * 2 * o.spread * speed;
    this.vel[i * 3 + 2] = this.dir.z + (Math.random() - 0.5) * 2 * o.spread * speed;
    this.age[i] = 0;
    this.life[i] = o.life[0] + Math.random() * (o.life[1] - o.life[0]);
  }
  update(dt: number): void {
    this.getWorldPosition(this.wp);
    this.getWorldQuaternion(this.q);
    const o = this.o;
    if (this.emitting && this.rate > 0) {
      this.acc += dt * o.rate * fxScale() * this.rate;
      while (this.acc >= 1) {
        this.acc -= 1;
        this.spawn();
      }
    }
    const dragK = Math.exp(-o.drag * dt);
    for (let i = 0; i < this.n; i++) {
      const a = (this.age[i]! += dt);
      const L = this.life[i]!;
      if (a >= L) {
        this.alpha[i] = 0;
        this.size[i] = 0;
        continue;
      }
      const k = a / L;
      this.vel[i * 3]! *= dragK;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1]! * dragK + o.gravity * dt;
      this.vel[i * 3 + 2]! *= dragK;
      this.pos[i * 3]! += this.vel[i * 3]! * dt;
      this.pos[i * 3 + 1]! += this.vel[i * 3 + 1]! * dt;
      this.pos[i * 3 + 2]! += this.vel[i * 3 + 2]! * dt;
      this.size[i] = o.size[0] + (o.size[1] - o.size[0]) * Math.sqrt(k);
      this.alpha[i] = o.opacity * Math.min(1, k * 8) * (1 - k) * (1 - k * 0.3);
    }
    this.geo.attributes.position!.needsUpdate = true;
    this.geo.attributes.aSize!.needsUpdate = true;
    this.geo.attributes.aAlpha!.needsUpdate = true;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    (this.points.material as THREE.ShaderMaterial).uniforms.uScale!.value = h * 0.9;
  }
  dispose(): void {
    this.geo.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}

// ───────── 흐름 점(전기·물·공기의 흐름) ─────────

const DOT_VS = /* glsl */ `
  attribute float aT;
  uniform float uSize; uniform float uScale;
  varying float vT;
  void main() {
    vT = aT;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uSize * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const DOT_FS = /* glsl */ `
  uniform vec3 uColor; uniform float uOpacity;
  varying float vT;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = 1.0 - smoothstep(0.2, 1.0, d);
    float core = 1.0 - smoothstep(0.0, 0.45, d);
    gl_FragColor = vec4((uColor * a + vec3(core) * 0.6) * uOpacity * 1.8, 1.0);
  }`;
// 밝은 전시장: 가산 빛 점은 밝은 바닥·벽에서 사라지므로 또렷한 색 점(보통 혼합)으로
const DOT_FS_BRIGHT = /* glsl */ `
  uniform vec3 uColor; uniform float uOpacity;
  varying float vT;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = 1.0 - smoothstep(0.55, 1.0, d);
    float core = 1.0 - smoothstep(0.0, 0.35, d);
    gl_FragColor = vec4(mix(uColor * 0.85, vec3(1.0), core * 0.35), a * clamp(uOpacity, 0.0, 1.0));
  }`;

/** 곡선을 따라 흐르는 빛 점. speed m/s(음수면 거꾸로) */
export class FlowDots extends THREE.Points {
  speed: number;
  private curve: THREE.Curve<THREE.Vector3>;
  private len: number;
  private offs: Float32Array;
  private tmp = new THREE.Vector3();
  private phase = 0;
  constructor(curve: THREE.Curve<THREE.Vector3>, o: { count?: number; color?: number; size?: number; speed?: number; opacity?: number } = {}) {
    const n = Math.max(4, Math.round((o.count ?? 40) * (fxScale() < 1 ? 0.6 : 1)));
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const at = new Float32Array(n);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aT', new THREE.BufferAttribute(at, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(o.color ?? 0x5fd7ff) }, uSize: { value: o.size ?? 0.08 }, uScale: { value: 800 }, uOpacity: { value: o.opacity ?? 1 } },
      vertexShader: DOT_VS,
      fragmentShader: isBright() ? DOT_FS_BRIGHT : DOT_FS,
      transparent: true,
      depthWrite: false,
      blending: isBright() ? THREE.NormalBlending : THREE.AdditiveBlending
    });
    super(geo, mat);
    this.curve = curve;
    this.len = curve.getLength();
    this.speed = o.speed ?? 1.2;
    this.offs = new Float32Array(n);
    for (let i = 0; i < n; i++) this.offs[i] = i / n;
    this.frustumCulled = false;
    this.renderOrder = 4;
    this.update(0);
  }
  update(dt: number): void {
    this.phase = (this.phase + (dt * this.speed) / Math.max(0.01, this.len) + 1) % 1;
    const pos = this.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.offs.length; i++) {
      const u = (this.offs[i]! + this.phase) % 1;
      this.curve.getPointAt(u, this.tmp);
      pos.setXYZ(i, this.tmp.x, this.tmp.y, this.tmp.z);
    }
    pos.needsUpdate = true;
    (this.material as THREE.ShaderMaterial).uniforms.uScale!.value = (typeof window !== 'undefined' ? window.innerHeight : 800) * 0.9;
  }
  setColor(c: number): void {
    (this.material as THREE.ShaderMaterial).uniforms.uColor!.value.set(c);
  }
}

// ───────── 빛줄기(빔) ─────────

const BEAM_VS = /* glsl */ `
  varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const BEAM_FS = /* glsl */ `
  uniform vec3 uColor; uniform float uTime; uniform float uPulse; uniform float uOpacity; uniform float uLen;
  varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main() {
    float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
    float p = 0.0;
    if (uPulse > 0.0) {
      float k = fract(vUv.y * uLen / 1.5 - uTime * uPulse);
      p = (1.0 - smoothstep(0.0, 0.25, abs(k - 0.5) - 0.2)) * 1.2;
    }
    gl_FragColor = vec4(uColor * edge * (0.55 + p) * uOpacity * 1.5, 1.0);
  }`;

/** 두 점을 잇는 빛줄기. pulse = 흐르는 빛 마디 속도(0 이면 없음) */
export class Beam extends THREE.Mesh {
  constructor(a: THREE.Vector3, b: THREE.Vector3, o: { radius?: number; color?: number; pulse?: number; opacity?: number } = {}) {
    const geo = new THREE.CylinderGeometry(o.radius ?? 0.03, o.radius ?? 0.03, 1, 12, 1, true);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(o.color ?? 0x7fe8ff) }, uTime: { value: 0 }, uPulse: { value: o.pulse ?? 1 }, uOpacity: { value: o.opacity ?? 1 }, uLen: { value: 1 } },
      vertexShader: BEAM_VS,
      fragmentShader: BEAM_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    super(geo, mat);
    this.userData.noAO = true;
    this.renderOrder = 4;
    this.setEnds(a, b);
  }
  /** 양 끝 다시 정하기(움직이는 위성 사이 등) */
  setEnds(a: THREE.Vector3, b: THREE.Vector3): void {
    const d = new THREE.Vector3().subVectors(b, a);
    const len = d.length();
    this.position.copy(a).addScaledVector(d, 0.5);
    this.scale.set(1, Math.max(1e-4, len), 1);
    this.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    (this.material as THREE.ShaderMaterial).uniforms.uLen!.value = len;
  }
  update(_dt: number, t: number): void {
    (this.material as THREE.ShaderMaterial).uniforms.uTime!.value = t;
  }
  set opacity(v: number) {
    (this.material as THREE.ShaderMaterial).uniforms.uOpacity!.value = v;
  }
}

// ───────── 조명 원뿔·빛 웅덩이·빛 점 ─────────

const CONE_FS = /* glsl */ `
  uniform vec3 uColor; uniform float uOpacity;
  varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main() {
    float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.0);
    float fall = pow(vUv.y, 1.6); // 위(빛 나오는 곳)가 밝다
    gl_FragColor = vec4(uColor * edge * fall * uOpacity, 1.0);
  }`;

/** 천장 조명에서 내려오는 은은한 빛 원뿔(가짜 부피광). 꼭대기가 원점, 아래로 height */
export function lightCone(height: number, bottomRadius: number, color = 0xfff1d8, opacity = 0.18, topRadius = 0.12): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, height, 40, 1, true);
  geo.translate(0, -height / 2, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
    vertexShader: BEAM_VS,
    fragmentShader: CONE_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false
  });
  const m = new THREE.Mesh(geo, mat);
  m.userData.noAO = true;
  m.userData.noReflect = true;
  m.renderOrder = 6;
  return m;
}

/**
 * 바닥에 깔리는 둥근 빛 웅덩이(가산). 밝은 전시장에서는 가산 빛이 밝은 바닥에 묻히므로
 * 보통 혼합의 옅은 색 원(바닥 안내 표시)으로 그린다 — 흰색 웅덩이는 거의 안 보이게 된다.
 */
export function lightPool(radius: number, color = 0xffffff, opacity = 0.35): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({ map: radialTexture(), color, transparent: true, opacity, blending: isBright() ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  m.userData.noAO = true;
  m.renderOrder = 1;
  return m;
}

/** 늘 카메라를 보는 빛 점(램프·엔진 빛·별) */
export function glowSprite(color: number, size: number, opacity = 0.8): THREE.Sprite {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: radialTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  s.scale.setScalar(size);
  s.renderOrder = 5;
  return s;
}
