// ★ 전화가 이어지는 길 — 전용 장면의 땅·도시·산·마을·교환국·탑(인스턴스)·선·점. 움직임과 판정은 scene.ts.
// 그리기 호출을 줄이려고 건물·집·나무·탑은 InstancedMesh, 선은 한 묶음씩. 장면은 자기 조명(해 + 하늘빛)을 쓴다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CITY, EXCHANGE, GH, GW, HIGHWAY, MAP, PARTNER, ROAD_X, ROAD_Z, VILLAGE, height, inRect, type P2 } from './sim';
import { towerGeo, bar } from './tower';

export const MAX_BIG = 16;
export const MAX_SMALL = 6;
const MAX_ALL = MAX_BIG + MAX_SMALL;

/** 같은 씨앗이면 같은 수(도시 모양이 매번 같게) */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ROAD_W = 7;

function nearRoad(x: number, z: number, pad: number): boolean {
  if (inRect({ x0: CITY.x0 - 4, x1: CITY.x1 + 4, z0: CITY.z0 - 4, z1: CITY.z1 + 4 }, x, z)) {
    for (const rz of ROAD_Z) if (Math.abs(z - rz) < ROAD_W / 2 + pad) return true;
    for (const rx of ROAD_X) if (Math.abs(x - rx) < ROAD_W / 2 + pad) return true;
  }
  for (let i = 1; i < HIGHWAY.length; i++) {
    const a = HIGHWAY[i - 1]!;
    const b = HIGHWAY[i]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k) < ROAD_W / 2 + pad) return true;
  }
  return false;
}

/** 땅 그림(풀·도시 바닥·산·길) */
function groundTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = Math.round((W * (MAP.z1 - MAP.z0)) / (MAP.x1 - MAP.x0));
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  const img = g.createImageData(W, H);
  const r = rng(7);
  const sx = (MAP.x1 - MAP.x0) / W;
  for (let py = 0; py < H; py++)
    for (let px = 0; px < W; px++) {
      const x = MAP.x0 + (px + 0.5) * sx;
      const z = MAP.z0 + (py + 0.5) * sx;
      const h = height(x, z);
      const n = (r() - 0.5) * 14;
      let c: [number, number, number];
      if (inRect(CITY, x, z)) c = [178, 181, 182];
      else if (inRect(VILLAGE, x, z)) c = [150, 172, 112];
      else if (h > 44) c = [126, 118, 104];
      else if (h > 7) {
        const k = Math.min(1, (h - 7) / 30);
        c = [70 - 12 * k, 104 - 16 * k, 58 - 6 * k];
      } else c = [118, 152, 86];
      // 산 그늘진 비탈(동쪽 면) 살짝 어둡게
      const slope = height(x + 2, z) - height(x - 2, z);
      const shade = Math.max(-26, Math.min(26, -slope * 2.2));
      const i = (py * W + px) * 4;
      img.data[i] = Math.max(0, Math.min(255, c[0] + n + shade));
      img.data[i + 1] = Math.max(0, Math.min(255, c[1] + n + shade));
      img.data[i + 2] = Math.max(0, Math.min(255, c[2] + n + shade));
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  const X = (x: number): number => (x - MAP.x0) / sx;
  const Z = (z: number): number => (z - MAP.z0) / sx;
  // 공원(도시 안 초록 한 칸)
  g.fillStyle = '#7fae62';
  g.fillRect(X(-101), Z(-46), X(-64) - X(-101), Z(-9) - Z(-46));
  g.fillStyle = 'rgba(70,130,190,0.85)';
  g.beginPath();
  g.ellipse(X(-82), Z(-27), 8 / sx, 6 / sx, 0, 0, Math.PI * 2);
  g.fill();
  // 길
  const road = (pts: P2[], w: number): void => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#3c4147';
    g.lineWidth = w / sx;
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.stroke();
    g.strokeStyle = 'rgba(240,214,120,0.75)';
    g.lineWidth = 0.5 / sx;
    g.setLineDash([3 / sx, 3 / sx]);
    g.stroke();
    g.setLineDash([]);
  };
  for (const z of ROAD_Z) road([[CITY.x0 - 4, z], [CITY.x1 + 4, z]], ROAD_W);
  for (const x of ROAD_X) road([[x, CITY.z0 - 4], [x, CITY.z1 + 4]], ROAD_W);
  road(HIGHWAY, ROAD_W);
  road([[HIGHWAY[HIGHWAY.length - 2]![0], HIGHWAY[HIGHWAY.length - 2]![1]], [186, 26], [188, -28]], 5);
  road([[160, 26], [168, -26], [190, -30]], 5);
  // 도시 둘레 길
  g.strokeStyle = '#4a5056';
  g.lineWidth = 4 / sx;
  g.strokeRect(X(CITY.x0 - 4), Z(CITY.z0 - 4), X(CITY.x1 + 4) - X(CITY.x0 - 4), Z(CITY.z1 + 4) - Z(CITY.z0 - 4));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export interface CityWorld {
  group: THREE.Group;
  terrain: THREE.Mesh;
  /** 덮기 지도 그림(GW × GH) */
  cover: { cv: HTMLCanvasElement; g: CanvasRenderingContext2D; img: ImageData; tex: THREE.CanvasTexture; mesh: THREE.Mesh };
  big: { steel: THREE.InstancedMesh; white: THREE.InstancedMesh; dark: THREE.InstancedMesh };
  small: { steel: THREE.InstancedMesh; white: THREE.InstancedMesh };
  rings: THREE.InstancedMesh;
  wires: THREE.LineSegments;
  rays: THREE.LineSegments;
  chain: THREE.Line;
  dots: THREE.InstancedMesh;
  walker: THREE.Group;
  car: THREE.Group;
  partner: THREE.Group;
  pulse: THREE.Mesh;
  marks: THREE.Mesh[];
  exchangeTop: THREE.Vector3;
}

function linesGeo(max: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setDrawRange(0, 0);
  return g;
}

function personGeo(): THREE.BufferGeometry {
  const parts = [
    new THREE.SphereGeometry(0.11, 10, 8).translate(0, 1.58, 0),
    new THREE.CapsuleGeometry(0.17, 0.42, 3, 8).translate(0, 1.13, 0),
    new THREE.CapsuleGeometry(0.075, 0.7, 3, 6).translate(-0.09, 0.42, 0),
    new THREE.CapsuleGeometry(0.075, 0.7, 3, 6).translate(0.09, 0.42, 0),
    new THREE.CapsuleGeometry(0.05, 0.55, 3, 6).translate(-0.24, 1.08, 0),
    // 전화 든 팔(귀 쪽으로)
    new THREE.CapsuleGeometry(0.05, 0.4, 3, 6).rotateZ(-2.4).translate(0.2, 1.35, 0.02),
    new THREE.BoxGeometry(0.07, 0.14, 0.02).translate(0.13, 1.6, 0.06)
  ].map((g) => g.toNonIndexed());
  for (const g of parts) for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  return mergeGeometries(parts)!;
}

function carGeo(): { body: THREE.BufferGeometry; glass: THREE.BufferGeometry; wheel: THREE.BufferGeometry } {
  const body = new THREE.BoxGeometry(4.4, 0.8, 1.8).translate(0, 0.75, 0);
  const cab = new THREE.BoxGeometry(2.4, 0.7, 1.6).translate(-0.2, 1.45, 0);
  const glass = new THREE.BoxGeometry(2.2, 0.55, 1.66).translate(-0.2, 1.45, 0);
  const wheels: THREE.BufferGeometry[] = [];
  for (const x of [-1.4, 1.4]) for (const z of [-0.9, 0.9]) wheels.push(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 12).rotateX(Math.PI / 2).translate(x, 0.36, z));
  return { body: mergeGeometries([body.toNonIndexed(), cab.toNonIndexed()])!, glass, wheel: mergeGeometries(wheels)! };
}

export function buildWorld(): CityWorld {
  const group = new THREE.Group();
  group.name = 'cell-city';

  // 빛(자기 조명)
  const sun = new THREE.DirectionalLight(0xfff3df, 2.6);
  sun.position.set(-160, 260, 180);
  group.add(sun, sun.target);
  group.add(new THREE.HemisphereLight(0xd6e8ff, 0x5d6b4c, 1.25));

  // 먼 바닥(지도 밖이 비어 보이지 않게)
  const far = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: 0x7d9a63, roughness: 1 }));
  far.rotation.x = -Math.PI / 2;
  far.position.y = -0.6;
  group.add(far);

  // 땅(높이 + 그림)
  const tg = new THREE.PlaneGeometry(MAP.x1 - MAP.x0, MAP.z1 - MAP.z0, 200, 140);
  tg.rotateX(-Math.PI / 2);
  const tp = tg.getAttribute('position');
  for (let i = 0; i < tp.count; i++) tp.setY(i, height(tp.getX(i), tp.getZ(i)));
  tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 0.95, metalness: 0 }));
  terrain.name = 'terrain';
  group.add(terrain);

  // 덮기 지도(땅과 같은 도형 위에 반투명으로)
  const cv = document.createElement('canvas');
  cv.width = GW;
  cv.height = GH;
  const cg = cv.getContext('2d')!;
  const img = cg.createImageData(GW, GH);
  const ctex = new THREE.CanvasTexture(cv);
  ctex.colorSpace = THREE.SRGBColorSpace;
  ctex.magFilter = THREE.LinearFilter;
  ctex.minFilter = THREE.LinearFilter;
  ctex.generateMipmaps = false;
  const cmesh = new THREE.Mesh(
    tg,
    new THREE.MeshBasicMaterial({ map: ctex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false })
  );
  cmesh.renderOrder = 2;
  group.add(cmesh);

  // 도시 건물(인스턴스 하나)
  const R = rng(21);
  const lots: { x: number; z: number; w: number; d: number; h: number; c: number }[] = [];
  const xs = [CITY.x0, ...ROAD_X, CITY.x1];
  const zs = [CITY.z0, ...ROAD_Z, CITY.z1];
  for (let a = 0; a < xs.length - 1; a++)
    for (let b = 0; b < zs.length - 1; b++) {
      const x0 = xs[a]! + 5;
      const x1 = xs[a + 1]! - 5;
      const z0 = zs[b]! + 5;
      const z1 = zs[b + 1]! - 5;
      if (x1 - x0 < 6 || z1 - z0 < 6) continue;
      const nx = Math.max(1, Math.round((x1 - x0) / 13));
      const nz = Math.max(1, Math.round((z1 - z0) / 13));
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const cx = x0 + ((i + 0.5) * (x1 - x0)) / nx;
          const cz = z0 + ((j + 0.5) * (z1 - z0)) / nz;
          // 공원·교환국·상대 집 자리는 비운다
          if (cx > -101 && cx < -64 && cz > -46 && cz < -9) continue;
          if (Math.hypot(cx - EXCHANGE[0], cz - EXCHANGE[1]) < 13) continue;
          if (Math.hypot(cx - PARTNER[0], cz - PARTNER[1]) < 9) continue;
          if (R() < 0.08) continue;
          const center = Math.exp(-(((cx + 40) / 90) ** 2) - ((cz / 80) ** 2));
          const h = 5 + R() * 8 + center * R() * 26;
          lots.push({ x: cx, z: cz, w: ((x1 - x0) / nx) * (0.62 + R() * 0.28), d: ((z1 - z0) / nz) * (0.62 + R() * 0.28), h, c: R() });
        }
    }
  const bGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const bMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.05 });
  const bInst = new THREE.InstancedMesh(bGeo, bMat, lots.length);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  const palette = [0xd9dde2, 0xc4ccd6, 0xe6dccb, 0xb7c3cc, 0x9fb0bf, 0xeef0f2, 0xcfc7bb];
  lots.forEach((l, i) => {
    m4.makeScale(l.w, l.h, l.d).setPosition(l.x, 0, l.z);
    bInst.setMatrixAt(i, m4);
    col.setHex(palette[Math.floor(l.c * palette.length)]!);
    bInst.setColorAt(i, col);
  });
  bInst.instanceMatrix.needsUpdate = true;
  group.add(bInst);

  // 마을 집(몸통 + 지붕)
  const houses: { x: number; z: number; r: number }[] = [];
  for (let i = 0; i < 40 && houses.length < 26; i++) {
    const x = VILLAGE.x0 + 4 + R() * (VILLAGE.x1 - VILLAGE.x0 - 8);
    const z = VILLAGE.z0 + 4 + R() * (VILLAGE.z1 - VILLAGE.z0 - 8);
    if (nearRoad(x, z, 3.5) || houses.some((h) => Math.hypot(h.x - x, h.z - z) < 9)) continue;
    houses.push({ x, z, r: R() * Math.PI });
  }
  const hb = new THREE.InstancedMesh(new THREE.BoxGeometry(6, 3.6, 5).translate(0, 1.8, 0), new THREE.MeshStandardMaterial({ color: 0xf1ebdd, roughness: 0.8 }), houses.length);
  const roofG = new THREE.CylinderGeometry(3.6, 3.6, 6.6, 3, 1).rotateZ(Math.PI / 2).scale(1, 0.55, 0.85).translate(0, 4.6, 0);
  const hr = new THREE.InstancedMesh(roofG, new THREE.MeshStandardMaterial({ color: 0xb4553f, roughness: 0.7 }), houses.length);
  const q = new THREE.Quaternion();
  const s1 = new THREE.Vector3(1, 1, 1);
  houses.forEach((h, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), h.r);
    m4.compose(new THREE.Vector3(h.x, height(h.x, h.z), h.z), q, s1);
    hb.setMatrixAt(i, m4);
    hr.setMatrixAt(i, m4);
  });
  group.add(hb, hr);

  // 나무(산비탈·도시 밖)
  const trees: THREE.Matrix4[] = [];
  const tcol: number[] = [];
  for (let i = 0; i < 2600 && trees.length < 520; i++) {
    const x = MAP.x0 + R() * (MAP.x1 - MAP.x0);
    const z = MAP.z0 + R() * (MAP.z1 - MAP.z0);
    const h = height(x, z);
    if (inRect({ x0: CITY.x0 - 6, x1: CITY.x1 + 6, z0: CITY.z0 - 6, z1: CITY.z1 + 6 }, x, z)) continue;
    if (inRect(VILLAGE, x, z) && R() < 0.85) continue;
    if (nearRoad(x, z, 3)) continue;
    if (h > 46) continue;
    if (h < 6 && R() < 0.75) continue;
    const s = 3 + R() * 3.5;
    trees.push(new THREE.Matrix4().makeScale(s, s * (1.3 + R() * 0.5), s).setPosition(x, h - 0.3, z));
    tcol.push(R());
  }
  const treeG = new THREE.ConeGeometry(0.9, 2.6, 7).translate(0, 1.3, 0);
  const tInst = new THREE.InstancedMesh(treeG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), trees.length);
  trees.forEach((t, i) => {
    tInst.setMatrixAt(i, t);
    col.setRGB(0.18 + tcol[i]! * 0.12, 0.36 + tcol[i]! * 0.14, 0.17 + tcol[i]! * 0.06);
    tInst.setColorAt(i, col);
  });
  group.add(tInst);

  // 교환국(흰 건물 + 청록 띠) — 한 도형에 색 두 가지
  const exG = mergeGeometries([new THREE.BoxGeometry(18, 12, 13).translate(0, 6, 0).toNonIndexed(), new THREE.BoxGeometry(18.3, 1.4, 13.3).translate(0, 9.4, 0).toNonIndexed(), new THREE.BoxGeometry(6, 3, 4).translate(-3, 13.5, 1).toNonIndexed()])!;
  const exC = new Float32Array(exG.getAttribute('position').count * 3);
  const nA = 36;
  for (let i = 0; i < exC.length / 3; i++) {
    const band = i >= nA && i < nA * 2;
    exC[i * 3] = band ? 0.1 : 0.93;
    exC[i * 3 + 1] = band ? 0.72 : 0.94;
    exC[i * 3 + 2] = band ? 0.66 : 0.95;
  }
  exG.setAttribute('color', new THREE.BufferAttribute(exC, 3));
  const ex = new THREE.Mesh(exG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  ex.position.set(EXCHANGE[0], 0, EXCHANGE[1]);
  group.add(ex);

  // 탑(인스턴스): 큰 기지국 = 트러스 탑, 작은 기지국 = 기둥 + 안테나 판
  const tgBig = towerGeo(30, 'low');
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xb9c2cc, roughness: 0.45, metalness: 0.6 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.5 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x4a525c, roughness: 0.6, metalness: 0.3 });
  const big = {
    steel: new THREE.InstancedMesh(tgBig.steel, steelMat, MAX_BIG),
    white: new THREE.InstancedMesh(tgBig.white, whiteMat, MAX_BIG),
    dark: new THREE.InstancedMesh(tgBig.dark, darkMat, MAX_BIG)
  };
  const smSteel = mergeGeometries([bar(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 14, 0), 0.45, 6).toNonIndexed(), new THREE.BoxGeometry(2.2, 1.6, 1.6).translate(1.2, 0.8, 0).toNonIndexed()])!;
  const smWhite = mergeGeometries([0, 1, 2].map((k) => new THREE.BoxGeometry(1.3, 3.4, 0.5).translate(0, 12.6, 0.9).rotateY((k * Math.PI * 2) / 3).toNonIndexed()))!;
  const small = { steel: new THREE.InstancedMesh(smSteel, steelMat, MAX_SMALL), white: new THREE.InstancedMesh(smWhite, whiteMat, MAX_SMALL) };
  for (const m of [...Object.values(big), ...Object.values(small)]) {
    m.count = 0;
    m.frustumCulled = false;
    group.add(m);
  }
  // 탑 바닥 색 고리(기지국 번호 색)
  const rings = new THREE.InstancedMesh(new THREE.RingGeometry(4.2, 6.4, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }), MAX_ALL);
  rings.count = 0;
  rings.frustumCulled = false;
  rings.renderOrder = 4;
  group.add(rings);

  // 선들
  const lineMat = (o = 1): THREE.LineBasicMaterial => new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: o, depthTest: false, toneMapped: false });
  const wires = new THREE.LineSegments(linesGeo(MAX_ALL * 24), lineMat(0.8));
  wires.renderOrder = 5;
  wires.frustumCulled = false;
  const rays = new THREE.LineSegments(linesGeo(400), lineMat(0.95));
  rays.renderOrder = 6;
  rays.frustumCulled = false;
  const chain = new THREE.Line(linesGeo(80), lineMat(1));
  chain.renderOrder = 7;
  chain.frustumCulled = false;
  group.add(wires, rays, chain);
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1.5, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, toneMapped: false }), 26);
  dots.count = 0;
  dots.renderOrder = 8;
  dots.frustumCulled = false;
  group.add(dots);

  // 사람·차(장면에서 잘 보이게 실제보다 크게 그림)
  const pGeo = personGeo();
  const mkPerson = (color: number): THREE.Group => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(pGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.5 }));
    m.scale.setScalar(5.5);
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    ring.position.y = 0.4;
    ring.renderOrder = 4;
    g.add(m, ring);
    return g;
  };
  const walker = mkPerson(0x2fe0a0);
  const partner = mkPerson(0xffd166);
  partner.position.set(PARTNER[0], height(PARTNER[0], PARTNER[1]), PARTNER[1]);
  const cg2 = carGeo();
  const car = new THREE.Group();
  {
    const inner = new THREE.Group();
    inner.scale.setScalar(2.2);
    inner.add(
      new THREE.Mesh(cg2.body, new THREE.MeshPhysicalMaterial({ color: 0x2b8cff, roughness: 0.3, metalness: 0.4, clearcoat: 1 })),
      new THREE.Mesh(cg2.glass, new THREE.MeshStandardMaterial({ color: 0x1a2430, roughness: 0.15, metalness: 0.5 })),
      new THREE.Mesh(cg2.wheel, new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.8 }))
    );
    inner.rotation.y = Math.PI / 2; // 앞(+x) → +z 방향이 진행 방향이 되게
    const ring = new THREE.Mesh(new THREE.RingGeometry(6, 7.4, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2fe0a0, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    ring.position.y = 0.4;
    ring.renderOrder = 4;
    car.add(inner, ring);
  }
  walker.visible = false;
  car.visible = false;
  group.add(walker, car, partner);

  // 통화 넘김 고리·표시 고리
  const pulse = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, toneMapped: false }));
  pulse.renderOrder = 9;
  group.add(pulse);
  const marks: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a4e, transparent: true, opacity: 0.95, depthTest: false, toneMapped: false }));
    m.renderOrder = 9;
    m.visible = false;
    group.add(m);
    marks.push(m);
  }

  return {
    group,
    terrain,
    cover: { cv, g: cg, img, tex: ctex, mesh: cmesh },
    big,
    small,
    rings,
    wires,
    rays,
    chain,
    dots,
    walker,
    car,
    partner,
    pulse,
    marks,
    exchangeTop: new THREE.Vector3(EXCHANGE[0], 14, EXCHANGE[1])
  };
}
