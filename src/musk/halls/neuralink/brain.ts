// 반투명 뇌 모형: 주름진 대뇌 반구 둘(가운데 깊은 틈·옆 고랑) + 잔주름 소뇌 + 뇌줄기, 안에서 신경 세포 사이로 신호 빛이 오간다.
// 원점 = 뇌 가운데, +z = 앞, +y = 위. scale 1 이면 앞뒤 약 1.9 m. 뇌줄기 아래 끝은 y = STEM_BOTTOM(받침대 자리).

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fxScale } from '../../kit/fx';
import { radialTexture } from '../../kit/text';

export interface BrainOpts {
  scale?: number;
  /** 안쪽 신경 세포 수(품질 배율 전) */
  neurons?: number;
  /** 동시에 다니는 신호 빛 수 */
  pulses?: number;
  opacity?: number;
  color?: number;
  /** 겉면 세밀도(작은 모형은 낮게) */
  detail?: number;
}

export interface BrainModel {
  group: THREE.Group;
  /** 회전 받침 — 천천히 돌릴 때 이것을 돌린다 */
  spin: THREE.Group;
  /** 겉면 투명도 0(속이 훤히) ~ 1(거의 불투명) */
  setShell(k: number): void;
  update(dt: number, t: number): void;
}

/** 뇌줄기 아래 끝(scale 1 기준, 뇌 가운데에서 아래로) */
export const STEM_BOTTOM = -1.07;

// ───────── 3D 펄린 잡음(주름 무늬) ─────────
const PERM = new Uint8Array(512);
{
  const r = mulberry(1234);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j]!, p[i]!];
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]!;
}
const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
function grad(h: number, x: number, y: number, z: number): number {
  const k = h & 15;
  const u = k < 8 ? x : y;
  const v = k < 4 ? y : k === 12 || k === 14 ? x : z;
  return ((k & 1) === 0 ? u : -u) + ((k & 2) === 0 ? v : -v);
}
/** 값 범위 약 -1 ~ 1 */
export function noise3(x: number, y: number, z: number): number {
  const X = Math.floor(x) & 255;
  const Y = Math.floor(y) & 255;
  const Z = Math.floor(z) & 255;
  x -= Math.floor(x);
  y -= Math.floor(y);
  z -= Math.floor(z);
  const u = fade(x);
  const v = fade(y);
  const w = fade(z);
  const A = PERM[X]! + Y;
  const AA = PERM[A]! + Z;
  const AB = PERM[A + 1]! + Z;
  const B = PERM[X + 1]! + Y;
  const BA = PERM[B]! + Z;
  const BB = PERM[B + 1]! + Z;
  const l = (a: number, b: number, t: number): number => a + (b - a) * t;
  return l(
    l(l(grad(PERM[AA]!, x, y, z), grad(PERM[BA]!, x - 1, y, z), u), l(grad(PERM[AB]!, x, y - 1, z), grad(PERM[BB]!, x - 1, y - 1, z), u), v),
    l(l(grad(PERM[AA + 1]!, x, y, z - 1), grad(PERM[BA + 1]!, x - 1, y, z - 1), u), l(grad(PERM[AB + 1]!, x, y - 1, z - 1), grad(PERM[BB + 1]!, x - 1, y - 1, z - 1), u), v),
    w
  );
}

function smooth(a: number, b: number, v: number): number {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * 뇌 겉면 주름의 고랑 깊이(0 = 이랑 꼭대기, 1 = 고랑 바닥).
 * 매끈한 잡음의 0 높이선을 따라 좁은 고랑이 구불구불 이어진다 — 실제 뇌의 이랑·고랑 무늬.
 */
export function sulcus(x: number, y: number, z: number, freq = 3.5): number {
  // 살짝 비튼 좌표(고랑이 한 방향으로만 흐르지 않게)
  const wx = x + 0.28 * noise3(x * 1.3 + 7.1, y * 1.3, z * 1.3);
  const wy = y + 0.28 * noise3(x * 1.3, y * 1.3 + 3.7, z * 1.3);
  const wz = z + 0.28 * noise3(x * 1.3, y * 1.3, z * 1.3 + 9.2);
  const n1 = Math.abs(noise3(wx * freq, wy * freq, wz * freq));
  const n2 = Math.abs(noise3(wx * freq * 2.1 + 17, wy * freq * 2.1, wz * freq * 2.1));
  const s1 = 1 - smooth(0.0, 0.13, n1);
  const s2 = 1 - smooth(0.0, 0.07, n2);
  return Math.min(1, s1 + 0.45 * s2);
}

/** 주름 없는 대뇌 겉모양(방향 d 의 반지름) */
function baseRadius(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  let rx = 0.74;
  const ry = y > 0 ? 0.66 - 0.06 * smooth(0.2, 1, Math.abs(z)) : 0.44;
  let rz = 0.98;
  if (z > 0.25) rx *= 1 - (z - 0.25) * 0.22; // 앞(이마엽)은 좁게
  if (z < -0.5) rz *= 1.02; // 뒤(뒤통수엽)는 조금 뾰족
  let r = 1 / Math.sqrt((x * x) / (rx * rx) + (y * y) / (ry * ry) + (z * z) / (rz * rz));
  // 관자엽: 옆 아래 앞쪽이 불룩
  const tl = smooth(0.35, 0.75, ax) * smooth(0.05, -0.35, y) * smooth(-0.55, -0.05, z) * smooth(0.75, 0.3, z);
  r *= 1 + 0.12 * tl;
  // 아래 가운데는 오목(뇌줄기·소뇌 자리)
  r *= 1 - 0.18 * smooth(-0.3, -0.8, y) * smooth(0.45, 0.0, ax);
  return r;
}

/** 방향 d 의 대뇌 겉 반지름과 고랑 깊이 */
function cortexAt(x: number, y: number, z: number): { r: number; s: number } {
  let r = baseRadius(x, y, z);
  const p = 1.0;
  let s = sulcus(x * p, y * p, z * p);
  const ax = Math.abs(x);
  // 가쪽 고랑(실비우스 틈): 관자엽 위를 앞에서 뒤로 비스듬히
  const sy = y + 0.05 - 0.32 * z;
  const lat = Math.exp(-(sy * sy) / 0.0035) * smooth(0.4, 0.62, ax) * smooth(-0.45, -0.05, z) * smooth(0.7, 0.4, z);
  // 중심 고랑: 위에서 옆으로 내려오는 긴 고랑
  const cz = z + 0.08 + 0.25 * (1 - y);
  const cen = Math.exp(-(cz * cz) / 0.0016) * smooth(0.0, 0.25, y) * smooth(0.04, 0.1, ax);
  s = Math.max(s, lat, cen * 0.9);
  r *= 1 - 0.05 * s - 0.06 * lat;
  // 좌우 반구 사이 깊은 세로 틈
  const fis = Math.exp(-(x * x) / 0.0012) * smooth(-0.35, 0.1, y);
  r *= 1 - 0.28 * fis;
  return { r, s: Math.max(s, fis) };
}

function cortexGeometry(detail: number, tint: THREE.Color): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  const ridge = new THREE.Color(0xf1dcff).lerp(tint, 0.18);
  const groove = new THREE.Color(0x3c1f78);
  const back = new THREE.Color(0xc8c4ff);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const { r, s } = cortexAt(v.x, v.y, v.z);
    pos.setXYZ(i, v.x * r, v.y * r, v.z * r);
    // 이랑은 밝은 연보라, 고랑은 짙은 보라(주름이 또렷하게)
    c.copy(ridge).lerp(back, smooth(0.2, -0.9, v.z) * 0.35).lerp(groove, Math.pow(s, 1.3) * 0.85);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** 소뇌: 가로로 촘촘한 잔주름(엽편) + 가운데 벌레 모양 띠 */
function cerebellumGeometry(seg: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, seg * 2, seg);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  const hi = new THREE.Color(0xe6d4ff);
  const lo = new THREE.Color(0x3a2172);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const th = Math.atan2(v.y, -v.z); // 앞뒤-위아래 평면의 각 → 가로 줄무늬
    const wav = th * 13 + 0.6 * noise3(v.x * 2.5, v.y * 2.5, v.z * 2.5);
    const f = Math.abs(Math.sin(wav));
    const grooveK = 1 - smooth(0.0, 0.35, f);
    const verm = Math.exp(-(v.x * v.x) / 0.01);
    let r = 1 - 0.07 * grooveK - 0.1 * verm * smooth(-0.2, 0.4, -v.z);
    // 양옆 반구가 불룩
    r *= 1 + 0.06 * smooth(0.2, 0.7, Math.abs(v.x));
    pos.setXYZ(i, v.x * r * 0.78, v.y * r * 0.44, v.z * r * 0.55);
    c.copy(hi).lerp(lo, grooveK * 0.8);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** 뇌줄기: 다리뇌(불룩) → 숨뇌 → 아래로 가늘게 */
function stemGeometry(): THREE.BufferGeometry {
  const prof: THREE.Vector2[] = [];
  const pts: [number, number][] = [
    [0.0, 0.0],
    [0.11, 0.02],
    [0.15, 0.1],
    [0.17, 0.2],
    [0.15, 0.3],
    [0.11, 0.38],
    [0.1, 0.5],
    [0.085, 0.62],
    [0.075, 0.72],
    [0.07, 0.84],
    [0.0, 0.85]
  ];
  for (const [r, y] of pts) prof.push(new THREE.Vector2(r, -y));
  const g = new THREE.LatheGeometry(prof, 32);
  return g;
}

/** 반투명 겉면 재질: 가장자리가 밝아지는 가짜 프레넬 */
function shellMaterial(opacity: number, tint: number): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.0,
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
    sheen: 0.6,
    sheenColor: new THREE.Color(0xe8c8ff),
    sheenRoughness: 0.5,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.FrontSide,
    envMapIntensity: 1.1
  });
  const rimColor = new THREE.Color(tint);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRimColor = { value: rimColor };
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 uRimColor;\nvoid main() {').replace(
      '#include <opaque_fragment>',
      `float rim = pow(max(0.0, 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0)), 2.4);
         outgoingLight += uRimColor * rim * 0.55;
         diffuseColor.a = clamp(diffuseColor.a + rim * 0.35, 0.0, 0.97);
         #include <opaque_fragment>`
    );
  };
  return m;
}

export function buildBrain(o: BrainOpts = {}): BrainModel {
  const scale = o.scale ?? 1;
  const tint = o.color ?? 0x9b5cf0;
  const group = new THREE.Group();
  const spin = new THREE.Group();
  group.add(spin);
  const body = new THREE.Group();
  body.scale.setScalar(scale);
  spin.add(body);

  const low = fxScale() < 1;
  const detail = Math.round((o.detail ?? 56) * (low ? 0.6 : 1));
  // 대뇌
  const cortexMat = shellMaterial(o.opacity ?? 0.6, 0xd6b8ff);
  const cortex = new THREE.Mesh(cortexGeometry(detail, new THREE.Color(tint)), cortexMat);
  cortex.renderOrder = 5;
  body.add(cortex);
  // 소뇌(대뇌 뒤 아래에 붙음)
  const cbMat = shellMaterial(Math.min(0.95, (o.opacity ?? 0.6) + 0.12), 0xb99cff);
  const cb = new THREE.Mesh(cerebellumGeometry(low ? 40 : 64), cbMat);
  cb.position.set(0, -0.4, -0.6);
  cb.rotation.x = -0.25;
  cb.scale.setScalar(0.62);
  cb.renderOrder = 5;
  body.add(cb);
  // 뇌줄기
  const stemMat = new THREE.MeshPhysicalMaterial({ color: 0xb9a2ea, roughness: 0.45, clearcoat: 0.6, sheen: 0.5, sheenColor: new THREE.Color(0xe8c8ff), transparent: true, opacity: 0.85, depthWrite: false });
  const stem = new THREE.Mesh(stemGeometry(), stemMat);
  // 거의 수직으로 회전축 가까이 내려가 받침 컵에 꽂힌다(뇌가 돌아도 컵을 벗어나지 않게)
  stem.position.set(0, -0.25, -0.16);
  stem.rotation.x = -0.13;
  stem.renderOrder = 4;
  body.add(stem);

  // 안쪽 신경 세포
  const N = Math.round((o.neurons ?? 200) * (low ? 0.6 : 1));
  const pts: THREE.Vector3[] = [];
  const rnd = mulberry(7);
  while (pts.length < N) {
    const x = (rnd() * 2 - 1) * 0.72;
    const y = (rnd() * 2 - 1) * 0.58;
    const z = (rnd() * 2 - 1) * 0.92;
    const d = new THREE.Vector3(x, y, z);
    const dn = d.clone().normalize();
    const lim = baseRadius(dn.x, dn.y, dn.z) * 0.8;
    if (d.length() < lim && Math.abs(x) > 0.05 && (y > -0.2 || z < -0.2)) pts.push(d);
  }
  const nGeo = new THREE.SphereGeometry(0.017, 8, 6);
  const nMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const neurons = new THREE.InstancedMesh(nGeo, nMat, N);
  neurons.renderOrder = 3;
  neurons.frustumCulled = false;
  const m4 = new THREE.Matrix4();
  const bright = new Float32Array(N);
  const baseCol = new THREE.Color(tint).lerp(new THREE.Color(0xffffff), 0.35);
  for (let i = 0; i < N; i++) {
    const s = 0.7 + rnd() * 0.9;
    m4.compose(pts[i]!, new THREE.Quaternion(), new THREE.Vector3(s, s, s));
    neurons.setMatrixAt(i, m4);
    neurons.setColorAt(i, baseCol);
    bright[i] = 0.25;
  }
  body.add(neurons);

  // 연결선: 가까운 세포끼리
  const adj: number[][] = Array.from({ length: N }, () => []);
  const lineVerts: number[] = [];
  for (let i = 0; i < N; i++) {
    const cand: [number, number][] = [];
    for (let j = 0; j < N; j++) if (j !== i) cand.push([j, pts[i]!.distanceToSquared(pts[j]!)]);
    cand.sort((a, b) => a[1] - b[1]);
    for (let k = 0; k < 2; k++) {
      const j = cand[k]![0];
      if (adj[i]!.includes(j)) continue;
      adj[i]!.push(j);
      adj[j]!.push(i);
      lineVerts.push(pts[i]!.x, pts[i]!.y, pts[i]!.z, pts[j]!.x, pts[j]!.y, pts[j]!.z);
    }
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: tint, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }));
  lines.renderOrder = 2;
  lines.frustumCulled = false;
  body.add(lines);

  // 신호 빛: 세포에서 이웃 세포로 달린다
  const P = Math.round((o.pulses ?? 34) * (low ? 0.6 : 1));
  const pp = new Float32Array(P * 3);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pp, 3).setUsage(THREE.DynamicDrawUsage));
  const pMat = new THREE.PointsMaterial({ map: radialTexture(), color: 0xe6d2ff, size: 0.12 * Math.max(0.6, Math.sqrt(scale)), sizeAttenuation: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const pulses = new THREE.Points(pGeo, pMat);
  pulses.frustumCulled = false;
  pulses.renderOrder = 4;
  body.add(pulses);
  const from = new Int32Array(P);
  const to = new Int32Array(P);
  const prog = new Float32Array(P);
  const spd = new Float32Array(P);
  const pick = (k: number, start: number): void => {
    const nb = adj[start]!;
    from[k] = start;
    to[k] = nb.length ? nb[Math.floor(rnd() * nb.length)]! : (start + 1) % N;
    prog[k] = 0;
    spd[k] = 0.9 + rnd() * 1.1;
  };
  for (let k = 0; k < P; k++) {
    pick(k, Math.floor(rnd() * N));
    prog[k] = rnd();
  }

  const col = new THREE.Color();
  return {
    group,
    spin,
    setShell(k: number): void {
      const a = 0.14 + k * 0.78;
      cortexMat.opacity = a;
      cbMat.opacity = Math.min(0.95, a + 0.12);
      stemMat.opacity = Math.min(0.95, a + 0.2);
    },
    update(dt: number, t: number): void {
      for (let k = 0; k < P; k++) {
        prog[k]! += dt * spd[k]!;
        if (prog[k]! >= 1) {
          bright[to[k]!] = 1; // 도착한 세포가 번쩍
          pick(k, to[k]!);
        }
        const a = pts[from[k]!]!;
        const b = pts[to[k]!]!;
        const u = prog[k]!;
        pp[k * 3] = a.x + (b.x - a.x) * u;
        pp[k * 3 + 1] = a.y + (b.y - a.y) * u;
        pp[k * 3 + 2] = a.z + (b.z - a.z) * u;
      }
      (pGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      for (let i = 0; i < N; i++) {
        bright[i] = Math.max(0.22, bright[i]! - dt * 1.6);
        const b = bright[i]!;
        col.copy(baseCol).multiplyScalar(0.55 + b * 1.6);
        neurons.setColorAt(i, col);
      }
      if (neurons.instanceColor) neurons.instanceColor.needsUpdate = true;
      void t;
    }
  };
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export { mulberry };
