// 박물관 공통 재질 — 부를 때마다 새 재질을 만든다(관을 나갈 때 함께 버려진다).
// 텍스처(캔버스로 만든 무늬)는 모듈에 한 번만 만들어 두고 함께 쓴다(userData.keep = 버리지 않음).

import * as THREE from 'three';

function keep<T extends THREE.Texture>(t: T): T {
  t.userData.keep = true;
  return t;
}

let noiseTex: THREE.CanvasTexture | null = null;
/** 아주 미세한 거칠기 얼룩 — 반사면이 너무 매끈한 CG 처럼 보이지 않게 */
export function microNoise(): THREE.CanvasTexture {
  if (noiseTex) return noiseTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 200 + Math.random() * 55;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  noiseTex = keep(new THREE.CanvasTexture(c));
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  return noiseTex;
}

let hexTex: THREE.CanvasTexture | null = null;
/** 육각 타일 무늬(열 차폐 타일 등) — 색 지도. repeat 로 크기를 맞춘다 */
export function hexTileMap(): THREE.CanvasTexture {
  if (hexTex) return hexTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 222; // 육각 두 줄이 이어지게
  const g = c.getContext('2d')!;
  g.fillStyle = '#0b0c0e';
  g.fillRect(0, 0, c.width, c.height);
  const r = 32;
  const h = Math.sqrt(3) * r;
  for (let row = -1; row < 5; row++) {
    for (let col = -1; col < 6; col++) {
      const cx = col * r * 1.5 * 1.0 + 0;
      const cy = row * h + (col % 2 ? h / 2 : 0);
      const shade = 22 + Math.floor(Math.random() * 16);
      g.fillStyle = `rgb(${shade},${shade},${shade + 2})`;
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k;
        g.lineTo(cx + Math.cos(a) * (r - 2.2), cy + Math.sin(a) * (r - 2.2));
      }
      g.closePath();
      g.fill();
    }
  }
  hexTex = keep(new THREE.CanvasTexture(c));
  hexTex.wrapS = hexTex.wrapT = THREE.RepeatWrapping;
  hexTex.colorSpace = THREE.SRGBColorSpace;
  return hexTex;
}

/** 자동차 도장: 바탕색 + 투명 코팅(clearcoat) 광택 */
export function carPaint(color: number, o: { metal?: number; rough?: number } = {}): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: o.metal ?? 0.55,
    roughness: o.rough ?? 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.2
  });
}

/** 유리: 투명 + 반사. transmission 은 비싸서 쓰지 않고 투명도로 흉내 낸다 */
export function glass(tint = 0x9fb8cc, opacity = 0.32): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    metalness: 0.1,
    roughness: 0.04,
    transparent: true,
    opacity,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.6,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

/** 스테인리스강(사이버트럭·스타십) — 붓 자국 없는 무광 금속 */
export function stainless(o: { rough?: number; color?: number } = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: o.color ?? 0xc9ced4, metalness: 1, roughness: o.rough ?? 0.28, roughnessMap: microNoise() });
}

/** 어두운 금속(받침·틀) */
export function darkMetal(o: { rough?: number; color?: number } = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: o.color ?? 0x2a2f37, metalness: 0.85, roughness: o.rough ?? 0.38, roughnessMap: microNoise() });
}

/** 매끈한 플라스틱/세라믹(흰 로봇 껍데기 등) */
export function gloss(color: number, rough = 0.22): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: rough, clearcoat: 0.6, clearcoatRoughness: 0.15 });
}

/** 무광(천·고무·흙) */
export function matte(color: number, rough = 0.85): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: rough });
}

/** 고무(타이어) */
export function rubber(color = 0x18191b): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: 0.92 });
}

/** 열 차폐 타일(검은 육각). repeat = 타일 개수 */
export function heatTile(repeatX = 8, repeatY = 8): THREE.MeshStandardMaterial {
  const map = hexTileMap().clone();
  map.userData.keep = false;
  map.repeat.set(repeatX, repeatY);
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map, metalness: 0.1, roughness: 0.75 });
}

/**
 * 발광 재질: 블룸이 켜져 있으면 번져 보인다. intensity 1 이상이면 「빛나는 띠」.
 * toneMapped 를 끄지 않아 너무 하얗게 날아가지 않는다.
 */
export function emissive(color: number, intensity = 2, base = 0x000000): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: base, emissive: color, emissiveIntensity: intensity, metalness: 0, roughness: 0.6 });
}

/** 빛만 더하는 반투명(빛줄기·홀로그램). 그림자·안개 영향 없음 */
export function additive(color: number, opacity = 0.5): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
}

/** 홀로그램: 가장자리가 밝은(프레넬) 가산 재질 */
export function hologram(color: number, strength = 1.2): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        vY = wp.y;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uStrength; uniform float uTime;
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        float f = pow(max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vV)))), 2.0);
        float scan = 0.75 + 0.25 * sin(vY * 60.0 - uTime * 4.0);
        gl_FragColor = vec4(uColor * (0.12 + f * 1.6) * scan * uStrength, 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

/** 전시장 광택 바닥(반사 텍스처를 쓰지 않을 때) */
export function floorGloss(color = 0x0d1016): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.2, roughness: 0.22, roughnessMap: microNoise() });
}
