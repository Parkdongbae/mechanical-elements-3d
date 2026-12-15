// 크레인 조종 체험의 바깥 장면: 바닷가 만 그림(public/chung/bg/bay.jpg, 수평선이 그림 가운데)을 입힌 하늘 구,
// 바다로 둘러싸인 조선소 땅(끝에 안벽), 마른 도크(벽·바닥·받침목·문), 바다와 도크 물(물결 셰이더),
// 부두 끝 말뚝·난간, 블록 야적장·길·레일, 지브 크레인, 공장 건물, 먼바다에 선 배. 해는 자기 조명(그림자는 짐을 따라간다).

import * as THREE from 'three';
import { Members, concreteMap, tiled } from './geom';
import { DOCK, SEA_Y, KEEL_H, QUAY_END, SHIP_X0 } from './layout';
import { mergeStatic } from '../../../../musk/kit/merge';
import { buildTanker } from '../hull';

const WATER_VS = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const WATER_FS = /* glsl */ `
  uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSun; uniform vec3 uDeep; uniform vec3 uSkyLo; uniform vec3 uSkyHi;
  uniform float uFadeNear; uniform float uFadeFar; uniform float uChop; uniform vec4 uFoamA; uniform vec4 uFoamB; uniform float uAlpha;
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
  float foamAt(vec2 p, vec4 f) {
    if (f.w <= 0.0) return 0.0;
    float d = length((p - f.xy) / vec2(f.z, f.z * 0.6));
    return f.w * (1.0 - smoothstep(0.2, 1.0, d)) * (0.45 + 0.55 * noise(p * 0.7 + uTime * 1.3));
  }
  void main() {
    vec2 p = vW.xz;
    float dist = length(cameraPosition.xz - p);
    float far = clamp(dist / 700.0, 0.0, 1.0);
    vec2 g = vec2(0.0);
    g += wave(p, normalize(vec2(1.0, 0.35)), 0.05, 0.9 * uChop, 0.9);
    g += wave(p, normalize(vec2(-0.3, 1.0)), 0.09, 0.45 * uChop, 1.4);
    g += wave(p, normalize(vec2(0.7, -0.7)), 0.17, 0.22 * uChop, 2.1) * (1.0 - far * 0.7);
    g += wave(p, normalize(vec2(0.1, 1.0)), 0.37, 0.09 * uChop, 3.1) * (1.0 - far);
    float nn = noise(p * 0.45 + uTime * 0.25) - 0.5;
    g += vec2(nn, -nn) * 0.1 * uChop * (1.0 - far);
    vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
    vec3 v = normalize(cameraPosition - vW);
    float fres = 0.04 + 0.96 * pow(max(0.0, 1.0 - max(dot(n, v), 0.0)), 5.0);
    vec3 r = reflect(-v, n);
    vec3 sky = mix(uSkyLo, uSkyHi, clamp(r.y * 2.0, 0.0, 1.0));
    float sd = max(dot(r, uSunDir), 0.0);
    float glint = pow(sd, 380.0) * 9.0 + pow(sd, 36.0) * 0.35;
    vec3 col = mix(uDeep, sky, fres * 0.85) + uSun * glint;
    float foam = clamp(foamAt(p, uFoamA) + foamAt(p, uFoamB), 0.0, 0.92);
    col = mix(col, vec3(0.93, 0.95, 0.95), foam);
    float a = (1.0 - smoothstep(uFadeNear, uFadeFar, dist)) * uAlpha;
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function waterMaterial(o: { deep: number; chop: number; alpha?: number; fade?: [number, number] }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.35, 0.7, 0.6).normalize() },
      uSun: { value: new THREE.Color(1.0, 0.93, 0.8) },
      uDeep: { value: new THREE.Color(o.deep) },
      uSkyLo: { value: new THREE.Color(0.7, 0.8, 0.88) },
      uSkyHi: { value: new THREE.Color(0.38, 0.58, 0.82) },
      uFadeNear: { value: o.fade?.[0] ?? 2200 },
      uFadeFar: { value: o.fade?.[1] ?? 3800 },
      uChop: { value: o.chop },
      uFoamA: { value: new THREE.Vector4(0, 0, 1, 0) },
      uFoamB: { value: new THREE.Vector4(0, 0, 1, 0) },
      uAlpha: { value: o.alpha ?? 1 }
    },
    vertexShader: WATER_VS,
    fragmentShader: WATER_FS,
    transparent: true,
    depthWrite: false
  });
}

export interface YardWorld {
  group: THREE.Group;
  sun: THREE.DirectionalLight;
  sunDir: THREE.Vector3;
  bg: number;
  /** 도크 물(진수 장면) */
  setDockWater(y: number, visible: boolean): void;
  /** 도크 문(0 = 닫힘, 1 = 바다 쪽으로 누움) */
  setGate(k: number): void;
  /** 물보라 거품: 도크 물(a)과 바다(b) — x, z, 반지름, 세기 */
  foam(which: 'dock' | 'sea', x: number, z: number, r: number, k: number): void;
  update(cam: THREE.Vector3, t: number, focus: THREE.Vector3): void;
}

/** 바닥 판(x0..x1, z0..z1) — 텍스처가 cell m 마다 반복되게 uv 를 늘린다 */
function slab(x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, cell: number): THREE.Mesh {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  g.rotateX(-Math.PI / 2);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (x1 - x0)) / cell, (uv.getY(i) * (z1 - z0)) / cell);
  const m = new THREE.Mesh(g, mat);
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.receiveShadow = true;
  return m;
}
/** 세로 벽 판(두 점 사이, 아래 y0 위 y1). 앞면 방향 = (b-a) 를 오른쪽으로 돌린 쪽 */
function wall(ax: number, az: number, bx: number, bz: number, y0: number, y1: number, mat: THREE.Material, cell: number): THREE.Mesh {
  const len = Math.hypot(bx - ax, bz - az);
  const g = new THREE.PlaneGeometry(len, y1 - y0);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * len) / cell, (uv.getY(i) * (y1 - y0)) / cell);
  const m = new THREE.Mesh(g, mat);
  m.position.set((ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2);
  m.rotation.y = Math.atan2(-(bz - az), bx - ax);
  m.receiveShadow = true;
  return m;
}

export function buildYard(opts: { lite: boolean }): YardWorld {
  const group = new THREE.Group();
  group.name = 'yard-world';
  // 하늘: 바닷가 만 그림. 그림 가운데(열린 바다)가 도크 문 쪽(+x)을 보게 돌린다. 좌우 끝이 이어지게 거울 반복
  const skyTex = new THREE.TextureLoader().load('/chung/bg/bay.jpg');
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.anisotropy = 4;
  skyTex.wrapS = THREE.MirroredRepeatWrapping;
  // 가로: 그림 한 장이 반 바퀴(180°). 세로도 같은 각 비율이 되게 위아래 45°까지만 그림(그 밖은 끝 줄 색: 하늘·바다)
  skyTex.repeat.set(2, 2);
  skyTex.offset.set(0, -0.5);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4200, 64, 32), skyMat);
  sky.rotation.y = Math.PI / 2;
  sky.renderOrder = -10;
  sky.userData.noAO = true;
  group.add(sky);
  const sunDir = new THREE.Vector3(0.38, 0.74, 0.56).normalize();
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -150;
  sc.right = 150;
  sc.top = 150;
  sc.bottom = -150;
  sc.near = 20;
  sc.far = 900;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.06;
  group.add(sun, sun.target);
  group.add(new THREE.HemisphereLight(0xbcd6ff, 0x7a7060, 1.15));
  const fill = new THREE.DirectionalLight(0xe6eeff, 0.45);
  fill.position.set(-0.5, 0.4, -0.8).multiplyScalar(300);
  group.add(fill);

  const stat = new THREE.Group();
  group.add(stat);
  const cmap = concreteMap();
  const quayMat = new THREE.MeshStandardMaterial({ color: 0xc4c1b8, map: tiled(cmap, 1, 1), roughness: 0.92, metalness: 0 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xb2aea4, map: tiled(cmap, 1, 1), roughness: 0.9, metalness: 0 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x8e8a82, map: tiled(cmap, 1, 1), roughness: 0.95, metalness: 0 });
  const { x0, x1, hw, floor } = DOCK;
  // 조선소 땅: 서쪽 끝 LAND_X0, 남북 끝 ±LAND_Z — 그 밖은 바다(끝에 안벽)
  const LAND_X0 = -430;
  const LAND_Z = 340;
  const BIG = LAND_Z;
  // 땅: 도크 구멍을 뺀 세 판
  stat.add(slab(LAND_X0, x0, -LAND_Z, LAND_Z, 0, quayMat, 16));
  stat.add(slab(x0, QUAY_END, hw, LAND_Z, 0, quayMat, 16));
  stat.add(slab(x0, QUAY_END, -LAND_Z, -hw, 0, quayMat, 16));
  // 땅 끝 안벽(바다 쪽 면) — 서·남·북
  stat.add(wall(LAND_X0, -LAND_Z, LAND_X0, LAND_Z, -14, 0, wallMat, 8)); // 앞면 -x
  stat.add(wall(LAND_X0, LAND_Z, QUAY_END, LAND_Z, -14, 0, wallMat, 8)); // 앞면 +z
  stat.add(wall(QUAY_END, -LAND_Z, LAND_X0, -LAND_Z, -14, 0, wallMat, 8)); // 앞면 -z
  // 도크 벽(안쪽 면)·바닥
  stat.add(wall(QUAY_END, hw, x0, hw, floor, 0, wallMat, 8)); // +z 벽(앞면이 도크 쪽 -z)
  stat.add(wall(x0, -hw, QUAY_END, -hw, floor, 0, wallMat, 8));
  stat.add(wall(x0, hw, x0, -hw, floor, 0, wallMat, 8));
  stat.add(slab(x0, x1 + 1.5, -hw, hw, floor, floorMat, 10));
  // 부두 앞 벽(바다 쪽)
  stat.add(wall(QUAY_END, BIG, QUAY_END, hw, -14, 0, wallMat, 8));
  stat.add(wall(QUAY_END, -hw, QUAY_END, -BIG, -14, 0, wallMat, 8));
  // 문턱(문이 닫히는 받침)
  const sill = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 2 * hw), wallMat);
  sill.position.set(x1 + 1.5, floor + 0.6, 0);
  stat.add(sill);

  // 안전 노란 선·도크 가장자리 띠
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.7 });
  for (const s of [1, -1]) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(QUAY_END - x0, 0.5), lineMat);
    l.rotation.x = -Math.PI / 2;
    l.position.set((x0 + QUAY_END) / 2, 0.02, s * (hw + 2.2));
    stat.add(l);
  }
  // 받침목(가운데 줄 + 양옆 줄): 콘크리트 + 나무 머리
  const keel = new Members();
  const caps = new Members();
  for (let u = 6; u <= 172; u += 4) {
    const x = SHIP_X0 + u;
    keel.box([x, floor + (KEEL_H - 0.3) / 2, 0], [1.8, KEEL_H - 0.3, 2.4]);
    caps.box([x, floor + KEEL_H - 0.15, 0], [1.9, 0.3, 2.5]);
    if (u > 30 && u < 150 && u % 8 === 2) {
      for (const s of [1, -1]) {
        keel.box([x, floor + (KEEL_H - 0.3) / 2, s * 10], [1.8, KEEL_H - 0.3, 2.0]);
        caps.box([x, floor + KEEL_H - 0.15, s * 10], [1.9, 0.3, 2.1]);
      }
    }
  }
  stat.add(keel.build(new THREE.MeshStandardMaterial({ color: 0x9c978c, roughness: 0.9 })));
  stat.add(caps.build(new THREE.MeshStandardMaterial({ color: 0x7a5636, roughness: 0.85 })));

  // 부두 가장자리 난간·말뚝(계선주)
  const rail = new Members();
  const bol = new Members();
  for (const s of [1, -1]) {
    const z = s * (hw + 0.8);
    for (let x = x0 + 2; x <= QUAY_END - 2; x += 3) rail.add([x, 0, z], [x, 1.1, z], 0.08);
    rail.add([x0 + 2, 1.1, z], [QUAY_END - 2, 1.1, z], 0.07);
    rail.add([x0 + 2, 0.6, z], [QUAY_END - 2, 0.6, z], 0.05);
  }
  for (let z = -hw + 2; z <= hw - 2; z += 3) rail.add([x0 - 0.8, 0, z], [x0 - 0.8, 1.1, z], 0.08);
  rail.add([x0 - 0.8, 1.1, -hw + 2], [x0 - 0.8, 1.1, hw - 2], 0.07);
  for (const s of [1, -1]) for (let z = hw + 8; z < 300; z += 22) bol.box([QUAY_END - 1.4, 0.45, s * z], [0.9, 0.9, 0.9]);
  stat.add(rail.build(new THREE.MeshStandardMaterial({ color: 0xe8c040, roughness: 0.6, metalness: 0.2 })));
  stat.add(bol.build(new THREE.MeshStandardMaterial({ color: 0x2e3238, roughness: 0.6, metalness: 0.4 })));

  // 멀리 공장 건물(블록 공장·도장 공장) — 박공 지붕 긴 건물들
  if (!opts.lite) {
    const shedMat = new THREE.MeshStandardMaterial({ color: 0xc9ced3, roughness: 0.75, metalness: 0.2 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x5f7488, roughness: 0.6, metalness: 0.3 });
    const sheds: [number, number, number, number, number][] = [
      [-60, 200, 150, 60, 30],
      [60, 330, 110, 60, 34],
      [-250, 120, 90, 120, 26],
      [-220, -170, 140, 70, 28],
      [40, -190, 120, 60, 32],
      [-380, -40, 70, 160, 24]
    ];
    for (const [x, z, lx, lz, h] of sheds) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(lx, h, lz), shedMat);
      b.position.set(x, h / 2, z);
      stat.add(b);
      const shape = new THREE.Shape([new THREE.Vector2(-lz / 2 - 1, 0), new THREE.Vector2(lz / 2 + 1, 0), new THREE.Vector2(0, lz * 0.16)]);
      const rg = new THREE.ExtrudeGeometry(shape, { depth: lx + 2, bevelEnabled: false });
      rg.translate(0, 0, -(lx + 2) / 2);
      rg.rotateY(Math.PI / 2);
      const r = new THREE.Mesh(rg, roofMat);
      r.position.set(x, h - 0.02, z);
      stat.add(r);
      // 큰 문(어두운 판, 벽에서 조금 띄움)
      const door = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(30, lx * 0.3), h * 0.7), new THREE.MeshStandardMaterial({ color: 0x3a434c, roughness: 0.7 }));
      door.position.set(x, h * 0.35, z + (z > 0 ? -lz / 2 - 0.08 : lz / 2 + 0.08));
      door.rotation.y = z > 0 ? Math.PI : 0;
      stat.add(door);
    }
  }
  // ── 조선소 바닥 채우기: 길(아스팔트 + 노란 선), 블록 야적장, 조명탑, 지브 크레인, 가까운 공장
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x4a4d52, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  const laneMat = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  const road = (ax: number, az: number, bx: number, bz: number, w: number): void => {
    const along = Math.abs(bx - ax) > Math.abs(bz - az);
    const r = along ? slab(ax, bx, az - w / 2, az + w / 2, 0.02, roadMat, 8) : slab(ax - w / 2, ax + w / 2, az, bz, 0.02, roadMat, 8);
    stat.add(r);
    // 가운데 점선
    const len = along ? bx - ax : bz - az;
    for (let t = 4; t < len - 4; t += 12) {
      const l = along ? slab(ax + t, ax + t + 6, az - 0.18, az + 0.18, 0.03, laneMat, 6) : slab(ax - 0.18, ax + 0.18, az + t, az + t + 6, 0.03, laneMat, 6);
      stat.add(l);
    }
  };
  for (const s of [1, -1]) road(LAND_X0 + 10, s * 62, QUAY_END - 8, s * 62, 12);
  road(-215, -LAND_Z + 10, -215, LAND_Z - 10, 12);
  // 블록 야적장: 칠한 블록·철판 더미(색은 인스턴스마다)
  const blocks = new Members();
  const cols: number[] = [];
  const palette = [0x8e4430, 0x8a9096, 0x6d7d6a, 0x9a5236, 0x7d8892];
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const yardArea = (xa: number, xb: number, za: number, zb: number, step: number): void => {
    for (let x = xa; x < xb; x += step)
      for (let z = za; z < zb; z += step * 0.8) {
        if (rnd() < 0.22) continue;
        const lx = 10 + rnd() * 12;
        const lz = 8 + rnd() * 8;
        const h = 4 + rnd() * 7;
        blocks.box([x + rnd() * 3, h / 2, z + rnd() * 3], [lx, h, lz]);
        cols.push(palette[Math.floor(rnd() * palette.length)]!);
      }
  };
  for (const s of [1, -1]) yardArea(-170, 100, s > 0 ? 84 : -156, s > 0 ? 156 : -84, 26);
  yardArea(-400, -240, -150, 150, 28);
  const bIM = blocks.build(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0.25 }));
  const col = new THREE.Color();
  cols.forEach((c, i) => bIM.setColorAt(i, col.setHex(c)));
  if (bIM.instanceColor) bIM.instanceColor.needsUpdate = true;
  stat.add(bIM);
  // 조명탑(길가)
  const poles = new Members();
  for (const s of [1, -1]) for (let x = LAND_X0 + 40; x < QUAY_END - 10; x += 70) {
    poles.add([x, 0, s * 70], [x, 34, s * 70], 0.7);
    poles.box([x, 34.6, s * 70], [5, 1.2, 1.4]);
  }
  stat.add(poles.build(new THREE.MeshStandardMaterial({ color: 0x9ba3ab, roughness: 0.5, metalness: 0.6 })));
  // 지브 크레인(안벽·야적장 가장자리): 탑 + 기울어진 팔 + 균형추
  const jib = new Members();
  for (const [jx, jz, yaw] of [
    [-60, 168, 0.4],
    [50, -170, 2.6],
    [-300, 175, -0.5],
    [-320, -180, 3.4],
    [QUAY_END - 10, 230, 1.7]
  ] as const) {
    const tH = 42;
    for (const [dx, dz] of [
      [-2.5, -2.5],
      [2.5, -2.5],
      [-2.5, 2.5],
      [2.5, 2.5]
    ] as const)
      jib.add([jx + dx, 0, jz + dz], [jx + dx * 0.5, tH, jz + dz * 0.5], 0.8);
    for (let y = 8; y < tH; y += 8) jib.box([jx, y, jz], [5.4 - y * 0.06, 0.5, 5.4 - y * 0.06]);
    const ax = Math.cos(yaw);
    const az = Math.sin(yaw);
    jib.add([jx, tH, jz], [jx + ax * 48, tH + 20, jz + az * 48], 1.3);
    jib.add([jx, tH + 4, jz], [jx - ax * 12, tH + 2, jz - az * 12], 1.6);
    jib.box([jx - ax * 12, tH, jz - az * 12], [5, 5, 5]);
    jib.box([jx, tH + 3, jz], [6, 6, 6]);
  }
  stat.add(jib.build(new THREE.MeshStandardMaterial({ color: 0xe9a92b, roughness: 0.5, metalness: 0.4 })));
  stat.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.receiveShadow = true;
  });
  mergeStatic(stat);
  // 먼바다에 선 배(유조선 한 척, 단순 모형) — 바다 쪽 수평선이 비지 않게
  if (!opts.lite) {
    // 재질 묶음 키는 장면마다 새로(관 안 모형과 재질을 나누지 않게)
    const far = buildTanker({ L: 250, lite: true, key: {} });
    far.group.position.set(820, SEA_Y - far.d.T * 0.55, -420);
    far.group.rotation.y = 0.5;
    mergeStatic(far.body);
    group.add(far.group);
  }

  // 바다(문 밖) + 도크 물
  // 바다: 땅(도크 포함)을 뺀 둘레 전체(가운데 구멍 뚫린 판) — 도크 안에는 바다 면이 없다
  const seaMat = waterMaterial({ deep: 0x1d5684, chop: 1 });
  const seaShape = new THREE.Shape([new THREE.Vector2(-4200, -4200), new THREE.Vector2(4200, -4200), new THREE.Vector2(4200, 4200), new THREE.Vector2(-4200, 4200)]);
  // 셰이프 좌표 (x, y) → 눕힌 뒤 (x, -y) 가 월드 (x, z)
  seaShape.holes.push(new THREE.Path([new THREE.Vector2(LAND_X0, -LAND_Z), new THREE.Vector2(LAND_X0, LAND_Z), new THREE.Vector2(QUAY_END, LAND_Z), new THREE.Vector2(QUAY_END, -LAND_Z)]));
  const sea = new THREE.Mesh(new THREE.ShapeGeometry(seaShape), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, SEA_Y, 0);
  sea.renderOrder = -2;
  group.add(sea);
  const dockMat = waterMaterial({ deep: 0x1a4a50, chop: 0.45, alpha: 0.93 });
  const dockWater = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 1.4, 2 * hw), dockMat);
  dockWater.rotation.x = -Math.PI / 2;
  dockWater.position.set((x0 + x1) / 2 + 0.7, floor, 0);
  dockWater.visible = false;
  dockWater.renderOrder = 1;
  group.add(dockWater);

  // 도크 문(아래가 문턱에 걸린 문짝, 바다 쪽으로 눕는다)
  const gate = new THREE.Group();
  gate.position.set(x1 + 0.4, floor + 1.2, 0);
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x8e3b2a, roughness: 0.6, metalness: 0.4 });
  const gateDark = new THREE.MeshStandardMaterial({ color: 0x343a40, roughness: 0.6, metalness: 0.5 });
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.2, -floor - 1.2 + 0.6, 2 * hw - 0.6), gateMat);
  leaf.position.set(1.1, (-floor - 1.2 + 0.6) / 2, 0);
  leaf.castShadow = leaf.receiveShadow = true;
  gate.add(leaf);
  const ribs = new Members();
  for (let z = -hw + 3; z <= hw - 3; z += 4) ribs.box([2.55, (-floor - 1.2) / 2, z], [0.7, -floor - 1.6, 0.4]);
  for (const y of [3, 7, 11]) ribs.box([2.55, y, 0], [0.7, 0.4, 2 * hw - 1]);
  gate.add(ribs.build(gateDark));
  group.add(gate);

  // 멀리 바다 위 섬 그림자는 배경 그림이 맡는다
  const water = { dock: dockMat, sea: seaMat };
  return {
    group,
    sun,
    sunDir,
    bg: 0xa9cbe8,
    setDockWater(y, visible) {
      dockWater.visible = visible;
      dockWater.position.y = y;
    },
    setGate(k) {
      gate.rotation.z = -k * Math.PI * 0.5;
    },
    foam(which, x, z, r, k) {
      (water[which].uniforms.uFoamA!.value as THREE.Vector4).set(x, z, r, k);
    },
    update(cam, t, focus) {
      sky.position.copy(cam);
      seaMat.uniforms.uTime!.value = t;
      dockMat.uniforms.uTime!.value = t;
      sun.target.position.set(focus.x, Math.max(-14, focus.y - 30), focus.z);
      sun.position.copy(sun.target.position).addScaledVector(sunDir, 420);
    }
  };
}
