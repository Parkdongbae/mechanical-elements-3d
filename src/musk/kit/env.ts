// 전시장 환경 켜기/끄기: SceneManager 의 기본 바닥·격자·스튜디오 조명·안개·카메라 한계를 저장해 두고
// 어두운 전시장 값으로 바꾼다. 나갈 때 그대로 되돌린다. + 광택 바닥 반사(거울 카메라로 반만 한 해상도 렌더).

import * as THREE from 'three';
import type { SceneManager, EnvSnapshot } from '../../scene/SceneSetup';
import { microNoise } from './mats';
import { BRIGHT } from './theme';
import { setLoopLights, watchShaders } from './lightLoop';

/** 빛 원뿔처럼 반사에 넣지 않을 물체의 층 */
export const LAYER_NO_REFLECT = 2;

let envTex: THREE.Texture | null = null;
let envTexBright: THREE.Texture | null = null;

/** 밝은 전시장 반사용 환경 지도: 회백색 방 + 넓은 천장 조명판 + 창 같은 큰 소프트박스 */
function brightEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  if (envTexBright) return envTexBright;
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x9aa1ab);
  const strip = (w: number, h: number, x: number, y: number, z: number, c: number, k: number): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 1.5, 0);
    env.add(m);
  };
  // 바닥(조금 어두운 회색)과 벽(밝은 회색) 띠
  strip(60, 60, 0, -6, 0, 0x6f757e, 1);
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    strip(16, 8, Math.cos(ang) * 18, 3, Math.sin(ang) * 18, 0xd9dde2, 1);
  }
  for (let i = -2; i <= 2; i++) strip(24, 1.6, i * 5, 14, 0, 0xffffff, 2.6);
  strip(12, 7, -14, 8, 10, 0xfff6ea, 1.8);
  strip(12, 7, 14, 8, -10, 0xeef4ff, 1.4);
  const pmrem = new THREE.PMREMGenerator(renderer);
  envTexBright = pmrem.fromScene(env, 0.04).texture;
  pmrem.dispose();
  env.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  return envTexBright;
}

/** 전시장 반사용 환경 지도: 어두운 방 + 천장 띠 조명 + 벽 띠 조명 */
function museumEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  if (envTex) return envTex;
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x030406);
  const strip = (w: number, h: number, x: number, y: number, z: number, c: number, k: number): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 1.5, 0);
    env.add(m);
  };
  // 천장 띠 조명 몇 줄(금속·도장 면에 긴 하이라이트)
  for (let i = -2; i <= 2; i++) strip(24, 0.7, i * 5, 14, 0, 0xffffff, 3.2);
  // 벽 아래·위 둘레 띠(차가운 색과 따뜻한 색)
  for (let a = 0; a < 12; a++) {
    const ang = (a / 12) * Math.PI * 2;
    strip(5, 0.25, Math.cos(ang) * 18, 0.3, Math.sin(ang) * 18, 0x8fb8ff, 2.2);
    strip(5, 0.4, Math.cos(ang) * 18, 7, Math.sin(ang) * 18, 0xfff0dc, 1.4);
  }
  // 큰 소프트박스 하나(형태를 읽게)
  strip(10, 6, -12, 10, 10, 0xfff3e6, 1.2);
  const pmrem = new THREE.PMREMGenerator(renderer);
  envTex = pmrem.fromScene(env, 0.04).texture;
  pmrem.dispose();
  env.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  return envTex;
}

export interface MuseumEnvOpts {
  /** 배경·안개 색 */
  bg?: number;
  fogNear?: number;
  fogFar?: number;
  exposure?: number;
  envIntensity?: number;
  fov?: number;
}

/** 박물관에 들어갈 때 on, 나갈 때 off. 밝은 전시장은 theme(true) */
export class MuseumEnv {
  private snap: EnvSnapshot | null = null;
  private opts: MuseumEnvOpts = {};
  private bright = false;
  /** 밝은 모드가 장면에 넣은 값(바깥 장면 체험이 방을 숨길 때 어두운 값으로 되돌릴지 판단) */
  private set: { bg: THREE.Color; fog: THREE.Fog; env: THREE.Texture; envI: number; exposure: number } | null = null;
  private camLayer2 = false;
  /** 장면 관리자 스냅숏에 없는 렌더러 값(관이 바꿨다가 못 되돌려도 박물관을 나갈 때 원래대로) */
  private rnd = { clipping: false, shadow: true };
  constructor(private sm: SceneManager) {}

  on(o: MuseumEnvOpts = {}): void {
    const sm = this.sm;
    if (!this.snap) {
      this.snap = sm.captureEnvironment();
      this.camLayer2 = sm.camera.layers.isEnabled(LAYER_NO_REFLECT);
      this.rnd = { clipping: sm.renderer.localClippingEnabled, shadow: sm.renderer.shadowMap.enabled };
    }
    sm.renderer.localClippingEnabled = this.rnd.clipping;
    sm.renderer.shadowMap.enabled = this.rnd.shadow;
    sm.setStageVisible(false);
    sm.setStudioLightsVisible(false);
    setLoopLights(true);
    watchShaders(sm.renderer, true);
    // 밝은 전시장에서도 바깥 장면 체험(isolateLook)이 쓰는 어두운 환경 지도를 막 아래에서 미리 만들어 둔다
    museumEnvMap(sm.renderer);
    this.opts = o;
    this.applyLook(this.bright);
    sm.camera.near = 0.08;
    sm.camera.far = 220;
    sm.camera.updateProjectionMatrix();
    sm.camera.layers.enable(LAYER_NO_REFLECT);
    const c = sm.controls;
    c.enabled = false;
    c.minDistance = 0;
    c.maxDistance = Infinity;
    c.minPolarAngle = 0;
    c.maxPolarAngle = Math.PI;
    // 어두운 전시장에서는 주변광 가림 효과가 거의 안 보이고 비싸다 → 끈다(나갈 때 복원)
    sm.setAOEnabled(false);
    sm.setFovOverride(o.fov ?? 52);
  }

  /** 어두운 전시장 값(처음 모습) 또는 밝은 전시장 값을 장면에 넣는다 */
  private applyLook(bright: boolean): void {
    const sm = this.sm;
    const o = this.opts;
    if (!bright) {
      this.set = null;
      sm.scene.background = new THREE.Color(o.bg ?? 0x05070b);
      sm.scene.fog = new THREE.Fog(o.bg ?? 0x05070b, o.fogNear ?? 26, o.fogFar ?? 70);
      sm.scene.environment = museumEnvMap(sm.renderer);
      sm.scene.environmentIntensity = o.envIntensity ?? 0.55;
      sm.renderer.toneMappingExposure = o.exposure ?? 1.05;
      return;
    }
    const bg = new THREE.Color(BRIGHT.bg);
    const fog = new THREE.Fog(BRIGHT.bg, 40, 130);
    const env = brightEnvMap(sm.renderer);
    sm.scene.background = bg;
    sm.scene.fog = fog;
    sm.scene.environment = env;
    sm.scene.environmentIntensity = 0.85;
    sm.renderer.toneMappingExposure = 1.0;
    this.set = { bg, fog, env, envI: 0.85, exposure: 1.0 };
  }

  /** 환경 모드 바꾸기(박물관 안에서 바로) */
  theme(bright: boolean): void {
    this.bright = bright;
    if (this.snap) this.applyLook(bright);
  }

  /**
   * 바깥 장면 체험(x.isolate)이 방을 숨길 때: 밝은 모드가 넣은 값이 그대로 남아 있으면 어두운 전시장 값으로 바꿔
   * 우주·바다·도로 장면이 처음 모습 그대로 보이게 한다(체험이 이미 자기 값을 넣었으면 건드리지 않는다).
   */
  isolateLook(): void {
    const s = this.set;
    if (!s || !this.snap) return;
    const sm = this.sm;
    const o = this.opts;
    if (sm.scene.background === s.bg) sm.scene.background = new THREE.Color(o.bg ?? 0x05070b);
    if (sm.scene.fog === s.fog) sm.scene.fog = new THREE.Fog(o.bg ?? 0x05070b, o.fogNear ?? 26, o.fogFar ?? 70);
    if (sm.scene.environment === s.env) sm.scene.environment = museumEnvMap(sm.renderer);
    if (sm.scene.environmentIntensity === s.envI) sm.scene.environmentIntensity = o.envIntensity ?? 0.55;
    if (sm.renderer.toneMappingExposure === s.exposure) sm.renderer.toneMappingExposure = o.exposure ?? 1.05;
  }

  /** 바깥 장면 체험을 닫은 뒤(체험이 자기 값을 되돌린 다음) 지금 모드 값을 다시 넣는다 */
  restoreLook(): void {
    if (this.snap && this.bright) this.applyLook(true);
  }

  off(): void {
    if (!this.snap) return;
    const sm = this.sm;
    setLoopLights(false);
    watchShaders(sm.renderer, false);
    if (!this.camLayer2) sm.camera.layers.disable(LAYER_NO_REFLECT);
    sm.renderer.localClippingEnabled = this.rnd.clipping;
    sm.renderer.shadowMap.enabled = this.rnd.shadow;
    sm.restoreEnvironment(this.snap);
    sm.camera.updateProjectionMatrix();
    this.snap = null;
  }
}

// ───────── 파노라마 배경 그림(public/musk/bg/*.jpg, 2048×1024, 수평선이 가운데) ─────────

export type BackdropName = 'space' | 'ocean' | 'mars' | 'day';
const bgCache = new Map<BackdropName, THREE.Texture>();
const bgLoader = new THREE.TextureLoader();

/** 배경 그림 텍스처(한 번만 받아 함께 쓴다 — 버리지 않음) */
export function backdropTexture(name: BackdropName): THREE.Texture {
  let t = bgCache.get(name);
  if (!t) {
    t = bgLoader.load(`/musk/bg/${name}.jpg`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.userData.keep = true;
    bgCache.set(name, t);
  }
  return t;
}

export interface BackdropOpts {
  /** 구 반지름 m(기본 90) — 방 밖 멀리 */
  radius?: number;
  /** 'sphere' = 온 둘레, 'dome' = 위쪽 반구만(천창·돔 천장), 'cylinder' = 둘레 띠(창밖 풍경) */
  shape?: 'sphere' | 'dome' | 'cylinder';
  /** 원통 높이 m(cylinder) */
  height?: number;
  /** 밝기 배율(기본 1). 블룸이 켜져 있으면 1 이상은 번져 보인다 */
  brightness?: number;
  /** 그림 돌리기(rad) */
  rotate?: number;
}

/**
 * 파노라마 그림을 큰 구/돔/원통 안쪽에 입힌 배경. 반환한 메시를 add 하면 된다(안개·그림자 영향 없음).
 * 예: 로비 돔 천장 = backdrop('space', { shape: 'dome', radius: 14 })
 */
export function backdrop(name: BackdropName, o: BackdropOpts = {}): THREE.Mesh {
  const r = o.radius ?? 90;
  const shape = o.shape ?? 'sphere';
  // 그림마다 repeat 가 달라 따로 불러온다(브라우저가 파일은 한 번만 받는다). 관을 나갈 때 함께 버려진다
  const tex = bgLoader.load(`/musk/bg/${name}.jpg`);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // 그림 좌우 끝이 이어지지 않아 세로 줄이 보인다 → 거울 반복 두 번(오른 끝·왼 끝이 각각 자기 자신과 만난다)
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.repeat.x = 2;
  let geo: THREE.BufferGeometry;
  if (shape === 'dome') {
    geo = new THREE.SphereGeometry(r, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2);
    // 반구 uv.y 0.5(수평)~1(꼭대기) → 그림 0.32~1 (은하수 띠가 돔 아래쪽에 걸리게)
    tex.repeat.set(2, 1.36);
    tex.offset.set(0, -0.36);
  } else if (shape === 'cylinder') {
    const h = o.height ?? r * 0.8;
    geo = new THREE.CylinderGeometry(r, r, h, 64, 1, true);
    geo.translate(0, h * 0.25, 0);
    tex.repeat.set(2, 0.7);
    tex.offset.set(0, 0.12);
  } else geo = new THREE.SphereGeometry(r, 64, 32);
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false });
  mat.color.setScalar(o.brightness ?? 1);
  const m = new THREE.Mesh(geo, mat);
  m.rotation.y = o.rotate ?? 0;
  m.renderOrder = -10;
  m.userData.noAO = true;
  return m;
}

// ───────── 광택 바닥 반사 ─────────

const tmp = {
  rp: new THREE.Vector3(),
  cp: new THREE.Vector3(),
  rot: new THREE.Matrix4(),
  n: new THREE.Vector3(),
  view: new THREE.Vector3(),
  look: new THREE.Vector3(),
  target: new THREE.Vector3(),
  plane: new THREE.Plane(),
  clip: new THREE.Vector4(),
  q: new THREE.Vector4(),
  size: new THREE.Vector2()
};

/**
 * 반사 바닥: 거울 카메라로 장면을 반 해상도로 그려 바닥 재질에 흐릿하게(밉맵) 섞는다.
 * strength 0 이면(낮은 품질) 반사 렌더를 건너뛴다.
 */
export class ReflectiveFloor {
  readonly mesh: THREE.Mesh;
  strength: number;
  private rt: THREE.WebGLRenderTarget;
  private cam = new THREE.PerspectiveCamera();
  private texMatrix = new THREE.Matrix4();
  private uniforms: { tReflect: { value: THREE.Texture }; uTexMatrix: { value: THREE.Matrix4 }; uStrength: { value: number }; uBlur: { value: number } };

  constructor(geo: THREE.BufferGeometry, o: { color?: number; roughness?: number; strength?: number; blur?: number; map?: THREE.Texture; roughnessMap?: THREE.Texture } = {}) {
    this.strength = o.strength ?? 0.6;
    this.rt = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.uniforms = { tReflect: { value: this.rt.texture }, uTexMatrix: { value: this.texMatrix }, uStrength: { value: this.strength }, uBlur: { value: o.blur ?? 2.2 } };
    const mat = new THREE.MeshStandardMaterial({
      color: o.color ?? 0x0b0e14,
      metalness: 0.15,
      roughness: o.roughness ?? 0.32,
      roughnessMap: o.roughnessMap ?? microNoise(),
      map: o.map ?? null
    });
    const u = this.uniforms;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 uTexMatrix;\nvarying vec4 vReflUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvReflUv = uTexMatrix * vec4(position, 1.0);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D tReflect;\nuniform float uStrength;\nuniform float uBlur;\nvarying vec4 vReflUv;')
        .replace(
          '#include <opaque_fragment>',
          `{
            vec2 ruv = vReflUv.xy / vReflUv.w;
            vec3 vdir = normalize(vViewPosition);
            float fres = mix(0.45, 1.0, pow(1.0 - clamp(dot(normal, vdir), 0.0, 1.0), 3.0));
            float rk = clamp(1.0 - roughnessFactor * 1.2, 0.15, 1.0);
            // 8점 나선 표본으로 부드럽게 흐린 반사(거칠수록 넓게)
            vec3 refl = vec3(0.0);
            float br = 0.0015 + roughnessFactor * 0.008;
            for (int i = 0; i < 8; i++) {
              float fi = float(i);
              float a = fi * 2.39996;
              float rr = br * sqrt((fi + 0.5) / 8.0);
              refl += texture2D(tReflect, ruv + vec2(cos(a), sin(a)) * rr, uBlur).rgb;
            }
            refl *= 0.125;
            outgoingLight += refl * uStrength * fres * rk;
          }
          #include <opaque_fragment>`
        );
    };
    mat.customProgramCacheKey = () => 'musk-refl-floor';
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = true;
    this.mesh.userData.reflectiveFloor = this;
  }

  /** 매 프레임 본 렌더 직전에 부른다(카메라 행렬이 정해진 뒤) */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.uniforms.uStrength.value = this.strength;
    if (this.strength <= 0 || !this.visibleInScene()) return;
    renderer.getDrawingBufferSize(tmp.size);
    const w = Math.max(64, Math.round(tmp.size.x * 0.5));
    const h = Math.max(64, Math.round(tmp.size.y * 0.5));
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);

    const m = this.mesh;
    m.updateMatrixWorld();
    tmp.rp.setFromMatrixPosition(m.matrixWorld);
    tmp.cp.setFromMatrixPosition(camera.matrixWorld);
    tmp.rot.extractRotation(m.matrixWorld);
    tmp.n.set(0, 0, 1).applyMatrix4(tmp.rot);
    tmp.view.subVectors(tmp.rp, tmp.cp);
    if (tmp.view.dot(tmp.n) > 0) return;
    tmp.view.reflect(tmp.n).negate().add(tmp.rp);
    tmp.rot.extractRotation(camera.matrixWorld);
    tmp.look.set(0, 0, -1).applyMatrix4(tmp.rot).add(tmp.cp);
    tmp.target.subVectors(tmp.rp, tmp.look).reflect(tmp.n).negate().add(tmp.rp);
    const vc = this.cam;
    vc.position.copy(tmp.view);
    vc.up.set(0, 1, 0).applyMatrix4(tmp.rot).reflect(tmp.n);
    vc.lookAt(tmp.target);
    vc.far = camera.far;
    vc.updateMatrixWorld();
    vc.projectionMatrix.copy(camera.projectionMatrix);
    this.texMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.texMatrix.multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse).multiply(m.matrixWorld);
    // 비스듬한 가까운 면(바닥 아래는 그리지 않음)
    tmp.plane.setFromNormalAndCoplanarPoint(tmp.n, tmp.rp).applyMatrix4(vc.matrixWorldInverse);
    tmp.clip.set(tmp.plane.normal.x, tmp.plane.normal.y, tmp.plane.normal.z, tmp.plane.constant);
    const pm = vc.projectionMatrix.elements;
    tmp.q.x = (Math.sign(tmp.clip.x) + pm[8]!) / pm[0]!;
    tmp.q.y = (Math.sign(tmp.clip.y) + pm[9]!) / pm[5]!;
    tmp.q.z = -1;
    tmp.q.w = (1 + pm[10]!) / pm[14]!;
    tmp.clip.multiplyScalar(2 / tmp.clip.dot(tmp.q));
    pm[2] = tmp.clip.x;
    pm[6] = tmp.clip.y;
    pm[10] = tmp.clip.z + 1 - 0.003;
    pm[14] = tmp.clip.w;
    vc.layers.set(0);

    const prevTarget = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    m.visible = false;
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, vc);
    renderer.setRenderTarget(prevTarget);
    m.visible = true;
    renderer.shadowMap.autoUpdate = prevShadow;
  }

  /** 바닥 자신과 모든 부모가 보일 때만(체험이 방을 숨기면 x.isolate 반사 렌더를 건너뛴다) */
  private visibleInScene(): boolean {
    for (let o: THREE.Object3D | null = this.mesh; o; o = o.parent) if (!o.visible) return false;
    return true;
  }

  dispose(): void {
    this.rt.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
