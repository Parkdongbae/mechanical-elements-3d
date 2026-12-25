// 관에 처음 들어갈 때 막 아래에서 오래 멈추던 까닭: three.js 는 조명마다 빛 셈(반사·투명 코팅·그림자 17번 표본)을 코드로 펼쳐 놓아,
// 스포트라이트 24개짜리 방의 셰이더 하나를 Windows(ANGLE → D3D11 fxc)가 엮는 데 3초쯤 걸린다. 게다가 조명 수가 코드에 박혀 방마다 모두 다시 엮는다.
// 여기서는 겉모습(셈의 결과)은 그대로 두고 세 가지만 바꾼다.
//  1) setLoopLights: 펼친 빛 셈을 진짜 되풀이 하나로 바꾼 셰이더 조각(코드에 빛 셈 한 벌) — 엮는 시간 1/3~1/4. 빛이 닿지 않는 점은 셈을 건너뛴다.
//  2) precompile: 본 그리기와 같은 꼴로, 보이는 것부터, 화면을 멈추지 않고 엮는다.
//  3) holdPrograms: 관을 나가도 셰이더를 붙잡아 두어 다시 들어올 때 새로 엮지 않는다.
// (세기 0 인 빈 조명을 채워 방마다 조명 수를 같게 하면 셰이더를 함께 쓸 수 있지만, 재어 보니 매 장면 그리는 값이 1할쯤 들어 쓰지 않는다.)
// 박물관 안에서만 쓴다(MuseumEnv.on/off 가 켜고 끈다).

import * as THREE from 'three';

/** 되풀이로 다룰 수 있는 그림자 지도 수(넘으면 three.js 원래 코드를 쓴다) */
const MAX_DIR = 2;
const MAX_SPOT = 8;

const pickMap = (): string => {
  let s = '';
  for (let i = 0; i < MAX_DIR; i++) s += `\t#if NUM_DIR_LIGHT_SHADOWS > ${i}\n\tif ( k == ${-1 - i} ) shadow = mkTaps( directionalShadowMap[ ${i} ], uv, texelSize, f, c.z );\n\t#endif\n`;
  for (let i = 0; i < MAX_SPOT; i++) s += `\t#if NUM_SPOT_LIGHT_SHADOWS > ${i}\n\tif ( k == ${i} ) shadow = mkTaps( spotShadowMap[ ${i} ], uv, texelSize, f, c.z );\n\t#endif\n`;
  return s;
};
const pickCoord = (): string => {
  let s = '\tvec4 c = vec4( 0.0 );\n';
  for (let i = 0; i < MAX_DIR; i++) s += `\t#if NUM_DIR_LIGHT_SHADOWS > ${i}\n\tif ( k == ${-1 - i} ) c = vDirectionalShadowCoord[ ${i} ];\n\t#endif\n`;
  for (let i = 0; i < MAX_SPOT; i++) s += `\t#if NUM_SPOT_LIGHT_SHADOWS > ${i}\n\tif ( k == ${i} ) c = vSpotLightCoord[ ${i} ];\n\t#endif\n`;
  return s;
};

/** 되풀이를 쓸 조건: 빛 그림(스포트 지도)·점 조명 그림자가 없고 그림자 지도 수가 한도 안 */
const OK = `( NUM_SPOT_LIGHT_MAPS == 0 && NUM_POINT_LIGHT_SHADOWS == 0 && NUM_DIR_LIGHT_SHADOWS <= ${MAX_DIR} && NUM_SPOT_LIGHT_SHADOWS <= ${MAX_SPOT} && ( ! defined( USE_SHADOWMAP ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) ) )`;
const HAS_SHADOW = '( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS ) > 0 )';

/**
 * 그림자 셈(three.js getShadow 의 PCF_SOFT 와 같은 식 — 4×4 표본, 가장자리 줄은 f 로 섞음). k ≥ 0 스포트라이트, k < 0 평행광(-1 - i).
 * 표본을 되풀이로 두면 코드가 짧고, 지도 고르기(if)가 펼쳐져 안 쓰는 지도까지 읽는 일이 없다
 */
const SHADOW = `
#if ${OK} && ${HAS_SHADOW}

float mkTaps( sampler2D map, const in vec2 uv, const in vec2 texel, const in vec2 f, const in float z ) {

	float s = 0.0;

	for ( int j = 0; j < 16; j ++ ) {

		vec2 o = vec2( float( j & 3 ), float( j >> 2 ) ) - 1.0;
		vec2 w = mix( vec2( 1.0 ), 1.0 - f, vec2( lessThan( o, vec2( - 0.5 ) ) ) );
		w = mix( w, f, vec2( greaterThan( o, vec2( 1.5 ) ) ) );
		s += w.x * w.y * step( z, unpackRGBAToDepth( texture2DLodEXT( map, uv + o * texel, 0.0 ) ) );

	}

	return s * ( 1.0 / 9.0 );

}

float mkShadow( const in int k, const in vec2 shadowMapSize, const in float shadowIntensity, const in float shadowBias ) {

${pickCoord()}
	float shadow = 1.0;
	c.xyz /= c.w;
	c.z += shadowBias;
	bool inFrustum = c.x >= 0.0 && c.x <= 1.0 && c.y >= 0.0 && c.y <= 1.0;

	if ( inFrustum && c.z <= 1.0 ) {

		vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
		vec2 uv = c.xy;
		vec2 f = fract( uv * shadowMapSize + 0.5 );
		uv -= f * texelSize;

${pickMap()}
	}

	return mix( 1.0, shadow, shadowIntensity );

}

#endif
`;

/** 점 → 스포트 → 평행광(원래와 같은 차례)을 한 되풀이로 */
const LOOP = `
#if defined( RE_Direct ) && ( NUM_POINT_LIGHTS + NUM_SPOT_LIGHTS + NUM_DIR_LIGHTS ) > 0

	for ( int i = 0; i < NUM_POINT_LIGHTS + NUM_SPOT_LIGHTS + NUM_DIR_LIGHTS; i ++ ) {

		directLight.visible = false;
		directLight.color = vec3( 0.0 );
		directLight.direction = vec3( 0.0, 1.0, 0.0 );

		#if NUM_POINT_LIGHTS > 0
		if ( i < NUM_POINT_LIGHTS ) {

			getPointLightInfo( pointLights[ i ], geometryPosition, directLight );

		}
		#endif

		#if NUM_SPOT_LIGHTS > 0
		if ( i >= NUM_POINT_LIGHTS && i < NUM_POINT_LIGHTS + NUM_SPOT_LIGHTS ) {

			int k = i - NUM_POINT_LIGHTS;

			getSpotLightInfo( spotLights[ k ], geometryPosition, directLight );

			#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
			if ( k < NUM_SPOT_LIGHT_SHADOWS && directLight.visible && receiveShadow ) directLight.color *= mkShadow( k, spotLightShadows[ k ].shadowMapSize, spotLightShadows[ k ].shadowIntensity, spotLightShadows[ k ].shadowBias );
			#endif

		}
		#endif

		#if NUM_DIR_LIGHTS > 0
		if ( i >= NUM_POINT_LIGHTS + NUM_SPOT_LIGHTS ) {

			int k = i - NUM_POINT_LIGHTS - NUM_SPOT_LIGHTS;

			getDirectionalLightInfo( directionalLights[ k ], directLight );
			directLight.visible = directLight.color != vec3( 0.0 );

			#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
			if ( k < NUM_DIR_LIGHT_SHADOWS && directLight.visible && receiveShadow ) directLight.color *= mkShadow( - 1 - k, directionalLightShadows[ k ].shadowMapSize, directionalLightShadows[ k ].shadowIntensity, directionalLightShadows[ k ].shadowBias );
			#endif

		}
		#endif

		if ( directLight.visible ) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

	}

#endif
`;

const chunk = THREE.ShaderChunk as unknown as Record<string, string>;
const original = { begin: chunk.lights_fragment_begin!, pars: chunk.shadowmap_pars_fragment! };
let patched: { begin: string; pars: string } | null | undefined;

function build(): { begin: string; pars: string } | null {
  const a = original.begin.search(/#if \( NUM_POINT_LIGHTS > 0 \) && defined\( RE_Direct \)/);
  const b = original.begin.search(/#if \( NUM_RECT_AREA_LIGHTS > 0 \)/);
  // three.js 를 올려 조각의 꼴이 바뀌면 원래 코드를 그대로 쓴다(느릴 뿐 그림은 같다)
  if (a < 0 || b < a) return null;
  const mid = original.begin.slice(a, b);
  return {
    begin: `${original.begin.slice(0, a)}\n#if ${OK}\n${LOOP}\n#else\n${mid}\n#endif\n${original.begin.slice(b)}`,
    pars: `${original.pars}\n${SHADOW}`
  };
}

// 끄는 길 둘: ① 주소 물음표 뒤에 lightloop=0 (예: /?lightloop=0#/musk — 배포에서도 듣는다)
// ② 이 기기에서 엮기에 한 번이라도 실패하면 스스로 끄고(아래 watchShaders·recoverShaders) 이 탭에서는 다시 켜지 않는다
const OFF_KEY = 'mk-lightloop-off';
let disabled = false;
/** 개발 중 시험: lightloop=break 는 일부러 엮이지 않는 조각을 넣어 되돌아가는 길을 확인한다 */
let sabotage = false;
try {
  const v = new URLSearchParams(location.search).get('lightloop');
  if (v === '1') sessionStorage.removeItem(OFF_KEY);
  sabotage = import.meta.env.DEV && v === 'break';
  disabled = v === '0' || (!sabotage && sessionStorage.getItem(OFF_KEY) === '1');
} catch {
  void 0; // 저장소를 막아 둔 브라우저
}

/** 되풀이 꼴 빛 셈 켜기/끄기 — 켠 동안 새로 엮는 셰이더에만 듣는다(이미 엮은 것은 그대로, 그림은 같다) */
export function setLoopLights(on: boolean): void {
  if (patched === undefined) {
    patched = build();
    if (patched && sabotage) patched.begin = patched.begin.replace('directLight.visible = false;', 'directLight.visible = mkBroken;');
  }
  if (!patched) return;
  const use = on && !disabled;
  chunk.lights_fragment_begin = use ? patched.begin : original.begin;
  chunk.shadowmap_pars_fragment = use ? patched.pars : original.pars;
}

// ───────── 엮은 셰이더 들고 있기 ─────────

/** three.js 안쪽 프로그램(WebGLProgram) 가운데 여기서 쓰는 것 */
interface Prog {
  /** WebGL 프로그램(지운 뒤에는 undefined) */
  program?: WebGLProgram;
  cacheKey: string;
  usedTimes: number;
  isReady(): boolean;
  getUniforms(): unknown;
  getAttributes(): unknown;
  destroy(): void;
}
export const programsOf = (r: THREE.WebGLRenderer): Prog[] => (r.info.programs ?? []) as unknown as Prog[];

/** 붙잡아 둘 셰이더 수 — 메모리가 4GB 이하인 기기(크롬북·보급형 폰)는 로비와 관 하나 몫만 */
const MAX_HELD = ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4 ? 64 : 160;
const held = new Set<Prog>();

/**
 * 관의 재질을 버리기 직전에 부른다: 쓰던 셰이더를 하나씩 붙잡아 두어, 재질과 함께 지워지지 않고 다음 관·로비에서 그대로 쓰이게 한다
 * (three.js 는 쓰는 재질이 하나도 없으면 셰이더를 지운다). 관마다 따로 쓴 ShaderMaterial(열쇠가 숫자로 시작)은 다시 쓰이지 않으므로 뺀다.
 */
export function holdPrograms(r: THREE.WebGLRenderer): void {
  for (const p of programsOf(r)) {
    if (held.size >= MAX_HELD) return;
    if (held.has(p) || !/^[a-z]/i.test(p.cacheKey)) continue;
    p.usedTimes++;
    held.add(p);
  }
}

/** 박물관을 떠난 뒤: 붙잡아 둔 셰이더를 놓는다 */
export function releasePrograms(r: THREE.WebGLRenderer): void {
  const list = programsOf(r);
  for (const p of held) {
    if (--p.usedTimes > 0) continue;
    const i = list.indexOf(p);
    if (i >= 0) list.splice(i, 1);
    p.destroy();
  }
  held.clear();
}

// ───────── 이 기기의 그래픽 드라이버가 되풀이 꼴을 엮지 못할 때 원래 셰이더로 돌아가기 ─────────

/** 엮기에 실패한 WebGL 프로그램(방금 알게 된 것) */
const broken = new Set<WebGLProgram>();
/** 실패했다고 표시해 둔 three.js 프로그램 — 쓰던 재질을 모두 버리면 지워진다 */
const dead = new Set<Prog>();
let sweptAt = 0;

/** 박물관에 있는 동안 셰이더 엮기 실패를 지켜본다(three.js 는 실패해도 콘솔에 적기만 하고 그 물체를 그리지 않는다) */
export function watchShaders(r: THREE.WebGLRenderer, on: boolean): void {
  r.debug.onShaderError = on
    ? (gl, program, vs, fs) => {
        const log = `${gl.getProgramInfoLog(program) ?? ''}\n${gl.getShaderInfoLog(vs) ?? ''}\n${gl.getShaderInfoLog(fs) ?? ''}`.trim();
        if ((gl.getShaderSource(fs) ?? '').includes('mkShadow')) {
          if (!disabled) console.warn('이 기기에서는 빛 셈을 원래 꼴로 되돌려요(되풀이 꼴 셰이더를 엮지 못함)', log);
          disabled = true;
          setLoopLights(false);
          broken.add(program);
          try {
            sessionStorage.setItem(OFF_KEY, '1');
          } catch {
            void 0;
          }
        } else console.error('셰이더를 엮지 못했어요', log);
      }
    : null;
}

/**
 * 실패한 셰이더를 쓰는 재질을 버려(재질 값은 그대로 남는다) 다음 그리기·엮기에서 원래 셰이더로 다시 엮게 한다.
 * three.js 는 같은 열쇠(cacheKey)의 프로그램을 다시 쓰므로 실패한 것의 열쇠부터 바꾼다. 새로 버린 것이 있으면 true.
 */
export function recoverShaders(r: THREE.WebGLRenderer, scene: THREE.Scene): boolean {
  if (!broken.size && !dead.size) return false;
  const now = performance.now();
  // 장면에 없던 재질이 나중에 들어올 수 있어 다 지워질 때까지 이따금 다시 훑는다
  if (!broken.size && now - sweptAt < 500) return false;
  sweptAt = now;
  for (const p of programsOf(r)) {
    if (!p.program || !broken.has(p.program)) continue;
    p.cacheKey = `0broken|${p.cacheKey}`;
    dead.add(p);
    if (held.delete(p)) p.usedTimes--;
  }
  broken.clear();
  const props = r.properties as { get(m: THREE.Material): { programs?: Map<string, Prog> } };
  const hit = new Set<THREE.Material>();
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    for (const mat of Array.isArray(m) ? m : [m]) for (const p of props.get(mat).programs?.values() ?? []) if (dead.has(p)) hit.add(mat);
  });
  for (const mat of hit) mat.dispose();
  for (const p of dead) if (!p.program) dead.delete(p);
  return hit.size > 0;
}

// ───────── 셰이더를 막 아래에서 미리 엮기(화면을 멈추지 않게) ─────────

const wait = (ms: number): Promise<void> => new Promise((r) => window.setTimeout(r, ms));
const primed = new WeakSet<Prog>();

/** 지금 뒤에서 엮고 있는 셰이더가 없는가 */
export const programsReady = (r: THREE.WebGLRenderer): boolean => programsOf(r).every((p) => p.isReady());

export interface PrecompileOpts {
  /** 본 그리기가 후처리용 그림판에 하는가 — 셰이더 꼴(색 변환·톤 매핑)이 화면에 바로 그릴 때와 다르다 */
  offscreen: boolean;
  /** 지금 보이는 것만(true) / 숨은 것까지 모두(false) */
  visibleOnly: boolean;
  /** 한 번에 이만큼(ms)만 하고 쉰다 */
  slice: number;
  alive(): boolean;
}

/**
 * root 아래(와 extra) 재질의 셰이더를 조금씩 나눠 엮기 시작하고, 브라우저가 뒤에서 다 엮을 때까지 기다린다.
 * three.js 의 compileAsync 는 화면에 바로 그리는 꼴로 엮어 본 그리기(후처리 그림판)에서 모두 다시 엮게 되고, 숨은 것까지 한꺼번에 한다.
 */
export async function precompile(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, roots: THREE.Object3D[], o: PrecompileOpts): Promise<void> {
  const seen = new Set<string>();
  const queue: THREE.Object3D[] = [];
  const visit = (obj: THREE.Object3D): void => {
    const m = obj as THREE.Mesh & { isPoints?: boolean; isLine?: boolean; isSprite?: boolean };
    if (!m.material || !(m.isMesh || m.isPoints || m.isLine || m.isSprite)) return;
    const inst = m as unknown as THREE.InstancedMesh;
    const g = m.geometry as THREE.BufferGeometry | undefined;
    const kind = `${m.type}|${inst.isInstancedMesh ? (inst.instanceColor ? 2 : 1) : 0}|${g?.attributes.color?.itemSize ?? 0}|${g?.attributes.tangent ? 1 : 0}|${g?.attributes.uv ? 1 : 0}|${Object.keys(g?.morphAttributes ?? {}).length}`;
    let fresh = false;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      const k = `${mat.uuid}|${kind}`;
      if (!seen.has(k)) {
        seen.add(k);
        fresh = true;
      }
    }
    if (fresh) queue.push(obj);
  };
  for (const root of roots) {
    if (o.visibleOnly) root.traverseVisible(visit);
    else root.traverse(visit);
  }
  const rt = o.offscreen ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }) : null;
  let at = 0;
  // compile(장면, 카메라, 조명을 가져올 장면) 은 첫 인수의 traverse 만 쓴다 → 이번 조각의 물체만 훑는 껍데기를 준다
  const part = {
    traverseVisible(): void {},
    traverse(cb: (x: THREE.Object3D) => void): void {
      const t = performance.now();
      while (at < queue.length && performance.now() - t < o.slice) cb(queue[at++]!);
    }
  } as unknown as THREE.Object3D;
  try {
    while (at < queue.length) {
      const prev = r.getRenderTarget();
      r.setRenderTarget(rt);
      try {
        r.compile(part, camera, scene);
      } finally {
        r.setRenderTarget(prev);
      }
      await wait(0);
      if (!o.alive()) return;
    }
    const end = performance.now() + 90000;
    // 다 엮인 것부터 하나씩 첫 준비(유니폼 자리 찾기)를 해 둔다 — 첫 장면에서 한꺼번에 하면 그동안 화면이 멈춘다
    const left = new Set(programsOf(r).filter((p) => !primed.has(p)));
    const gl = r.getContext();
    // 그래픽 장치를 잃으면(다른 앱이 빼앗음·드라이버 재시작) 엮기가 끝났다는 답이 오지 않는다 → 기다리지 않는다
    while (left.size && performance.now() < end && !gl.isContextLost()) {
      const t = performance.now();
      for (const p of left) {
        // 기다리는 사이 재질과 함께 지워진 것은 건너뛴다(지워진 프로그램은 끝내 「준비됨」이 되지 않는다)
        if (!p.program) {
          left.delete(p);
          continue;
        }
        if (!p.isReady()) continue;
        left.delete(p);
        primed.add(p);
        p.getUniforms();
        p.getAttributes();
        if (performance.now() - t > o.slice) break;
      }
      await wait(performance.now() - t > o.slice ? 0 : 12);
      if (!o.alive()) return;
    }
  } finally {
    rt?.dispose();
  }
}
