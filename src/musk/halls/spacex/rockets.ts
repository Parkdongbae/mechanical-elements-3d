// 스페이스X 로켓 모델 — 모두 코드로 만든 도형(로고 없음). 비행 기록실·착륙 체험도 가져다 쓴다.
//
// buildRocket(id, scale):
//  - 원점 = 바닥 가운데(엔진 노즐 출구 면이 y = 0), +y 위, scale 1 = 실물 m. scale 은 group.scale 로 들어간다.
//  - height = 실제 높이 × scale(월드 m).
//  - engines = 노즐 출구 가운데 위치(group 안 좌표 = 실물 m. Flame 을 group 의 자식으로 이 자리에 두면 함께 축소된다).
//    스타십 두 단 묶음(starship1~3)이면 부스터 엔진. 우주선 엔진은 parts.ship.userData.engines(ship 그룹 안 좌표).
//  - parts: gridFins(그리드 핀 경첩 묶음), legs(팰컨 착륙 다리 경첩 묶음), flaps(우주선 플랩 4개 경첩), interstage(핫 스테이징 링·단간부),
//    booster/ship(스타십 두 단 — 떼어 움직일 수 있음), sideBoosters(팰컨 헤비 옆 부스터 두 개 묶음), noseCone(드래건 코 덮개).
//    움직이는 법은 아래 setGridFins / setLegs / setFlaps 를 쓰면 된다(직접 돌려도 된다).
//
// 재질 이름은 'rk:…' — 여러 로켓을 한데 합칠 때(로켓 정원) 같은 이름끼리 한 재질로 모아 그리기 호출을 줄인다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { stainless, darkMetal, gloss, heatTile, matte } from '../../kit/mats';

export type RocketId = 'falcon1' | 'falcon9' | 'falconHeavy' | 'starship1' | 'starship2' | 'starship3' | 'superHeavy' | 'ship' | 'falcon9Booster' | 'dragon';

export interface RocketModel {
  group: THREE.Group;
  height: number;
  engines: THREE.Vector3[];
  parts: Record<string, THREE.Object3D>;
}

const TAU = Math.PI * 2;
/** 스테인리스 링 하나 높이(용접 띠 간격) */
const RING = 1.83;

// ───────── 텍스처(한 번만 만들어 함께 씀) ─────────

let weldTex: THREE.CanvasTexture | null = null;
/** 스테인리스 링 8개: 링마다 밝기가 살짝 다르고, 가로 용접 띠와 세로 이음이 있다. uv.y 1 = 링 8개 */
function weldTexture(): THREE.CanvasTexture {
  if (weldTex) return weldTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  const n = 8;
  const rh = c.height / n;
  for (let i = 0; i < n; i++) {
    const v = 214 + Math.floor(Math.random() * 34);
    g.fillStyle = `rgb(${v},${v},${v + 3})`;
    g.fillRect(0, i * rh, c.width, rh);
    // 링 안 은은한 세로 얼룩
    for (let k = 0; k < 6; k++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '120,124,130'},0.06)`;
      g.fillRect(Math.random() * c.width, i * rh, 20 + Math.random() * 60, rh);
    }
    // 세로 이음(링마다 두 곳)
    g.fillStyle = 'rgba(96,100,108,0.7)';
    for (let k = 0; k < 2; k++) g.fillRect(Math.random() * c.width, i * rh, 2, rh);
    // 가로 용접 띠(어두운 줄 + 밝은 줄)
    g.fillStyle = 'rgba(70,72,80,0.95)';
    g.fillRect(0, i * rh, c.width, 4);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillRect(0, i * rh + 4, c.width, 1.5);
  }
  weldTex = new THREE.CanvasTexture(c);
  weldTex.wrapS = weldTex.wrapT = THREE.RepeatWrapping;
  weldTex.colorSpace = THREE.SRGBColorSpace;
  weldTex.anisotropy = 8;
  weldTex.userData.keep = true;
  return weldTex;
}

let ventTex: THREE.CanvasTexture | null = null;
/** 핫 스테이징 링: 세로로 긴 환기 구멍(검게 보임)과 갈비뼈. uv.x 1 = 구멍 12개 */
function ventTexture(): THREE.CanvasTexture {
  if (ventTex) return ventTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#b9bec5';
  g.fillRect(0, 0, c.width, c.height);
  const n = 12;
  const w = c.width / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = '#0a0b0d';
    g.fillRect(i * w + w * 0.18, 22, w * 0.64, c.height - 44);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(i * w + w * 0.16, 20, w * 0.68, 2);
  }
  g.fillStyle = 'rgba(60,62,70,0.9)';
  g.fillRect(0, 0, c.width, 5);
  g.fillRect(0, c.height - 5, c.width, 5);
  ventTex = new THREE.CanvasTexture(c);
  ventTex.wrapS = ventTex.wrapT = THREE.RepeatWrapping;
  ventTex.colorSpace = THREE.SRGBColorSpace;
  ventTex.anisotropy = 8;
  ventTex.userData.keep = true;
  return ventTex;
}

let solarTex: THREE.CanvasTexture | null = null;
function solarTexture(): THREE.CanvasTexture {
  if (solarTex) return solarTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f2f2ef';
  g.fillRect(0, 0, 256, 256);
  // 절반(앞쪽)만 태양 전지판
  g.fillStyle = '#16203a';
  g.fillRect(0, 0, 128, 256);
  g.strokeStyle = 'rgba(120,150,210,0.5)';
  g.lineWidth = 1;
  for (let x = 0; x <= 128; x += 16) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 256);
    g.stroke();
  }
  for (let y = 0; y <= 256; y += 16) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(128, y);
    g.stroke();
  }
  solarTex = new THREE.CanvasTexture(c);
  solarTex.colorSpace = THREE.SRGBColorSpace;
  solarTex.userData.keep = true;
  return solarTex;
}

// ───────── 재질 ─────────

interface Mats {
  steel: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  ring: THREE.MeshStandardMaterial;
  white: THREE.MeshPhysicalMaterial;
  black: THREE.MeshStandardMaterial;
  tile: THREE.MeshStandardMaterial;
  engine: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
}

function makeMats(): Mats {
  // 금속도를 조금 낮춰 어두운 전시장에서도 조명을 받아 밝게 보이게
  const steel = stainless({ rough: 0.34, color: 0xd4d8de });
  steel.metalness = 0.72;
  steel.map = weldTexture();
  steel.name = 'rk:steel';
  const steelDark = stainless({ rough: 0.45, color: 0x8d939b });
  steelDark.name = 'rk:steelDark';
  const ring = stainless({ rough: 0.35 });
  ring.map = ventTexture();
  ring.emissive = new THREE.Color(0xff6a1a);
  ring.emissiveIntensity = 0;
  ring.side = THREE.DoubleSide;
  ring.name = 'rk:ring';
  const white = gloss(0xf3f3ef, 0.3);
  white.name = 'rk:white';
  const black = matte(0x15171b, 0.55);
  black.name = 'rk:black';
  const tile = heatTile(1, 1);
  tile.color.set(0xffffff);
  tile.name = 'rk:tile';
  const engine = darkMetal({ color: 0x5b5751, rough: 0.5 });
  engine.side = THREE.DoubleSide;
  engine.name = 'rk:engine';
  const trunk = new THREE.MeshStandardMaterial({ map: solarTexture(), roughness: 0.45, metalness: 0.2 });
  trunk.name = 'rk:trunk';
  return { steel, steelDark, ring, white, black, tile, engine, trunk };
}

// ───────── 도형 도우미 ─────────

type UVMode = 'weld' | 'tile' | 'vent' | 'plain';

/** 회전체(단면 [반지름, 높이] 점, 아래에서 위로). uv 를 실물 크기에 맞게 다시 매긴다 */
function lathe(pts: [number, number][], mat: THREE.Material, o: { segs?: number; phiStart?: number; phiLen?: number; uv?: UVMode; rRef?: number } = {}): THREE.Mesh {
  const phiLen = o.phiLen ?? TAU;
  const geo = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)),
    o.segs ?? 48,
    o.phiStart ?? 0,
    phiLen
  );
  const mode = o.uv ?? 'plain';
  if (mode !== 'plain') {
    const rRef = o.rRef ?? Math.max(...pts.map((p) => p[0]));
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const W = mode === 'weld' ? 7 : mode === 'tile' ? 1.3 : (rRef * TAU) / 1; // vent: uv.x 0..1 = 구멍 12개
    const H = mode === 'weld' ? 8 * RING : mode === 'tile' ? 1.15 : 1;
    for (let i = 0; i < uv.count; i++) {
      const arc = uv.getX(i) * phiLen * rRef;
      const u = mode === 'vent' ? (uv.getX(i) * phiLen) / TAU * 3 : arc / W;
      const v = mode === 'vent' ? uv.getY(i) : pos.getY(i) / H;
      uv.setXY(i, u, v);
    }
  }
  const m = new THREE.Mesh(geo, mat);
  return m;
}

function cyl(r: number, y0: number, y1: number, mat: THREE.Material, uv: UVMode = 'weld', segs = 48): THREE.Mesh {
  return lathe(
    [
      [r, y0],
      [r, y1]
    ],
    mat,
    { uv, rRef: r, segs }
  );
}

/** 원판(바닥·덮개) */
function disc(r: number, y: number, mat: THREE.Material, down = true): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), mat);
  m.rotation.x = down ? Math.PI / 2 : -Math.PI / 2;
  m.position.y = y;
  return m;
}

/** 오자이브(총알 모양) 코: y0 에서 반지름 r, 길이 len 끝은 둥근 꼭지 */
function ogivePts(r: number, y0: number, len: number, n = 14, tip = 0.04): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push([Math.max(r * tip, r * Math.pow(1 - Math.pow(t, 1.9), 0.55)), y0 + t * len]);
  }
  out.push([0.0001, y0 + len + r * tip * 0.6]);
  return out;
}

/** 엔진 종(노즐 출구 y = 0, 위로 len) — 종 → 목 → 연소실 → 펌프 머리 */
export function bellGeometry(exitR: number, len: number, kind: 'raptor' | 'rvac' | 'merlin'): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const bellLen = len * (kind === 'rvac' ? 0.78 : kind === 'merlin' ? 0.6 : 0.55);
  const throatR = exitR * (kind === 'rvac' ? 0.16 : 0.3);
  const chamberR = throatR * 1.55;
  pts.push(new THREE.Vector2(exitR + 0.03 * exitR, 0));
  pts.push(new THREE.Vector2(exitR, 0.02 * len));
  const n = 12;
  for (let i = 1; i <= n; i++) {
    const s = i / n;
    pts.push(new THREE.Vector2(throatR + (exitR - throatR) * (1 - s * s), s * bellLen));
  }
  pts.push(new THREE.Vector2(chamberR, bellLen + len * 0.08));
  pts.push(new THREE.Vector2(chamberR, len * 0.8));
  pts.push(new THREE.Vector2(chamberR * 1.5, len * 0.84));
  pts.push(new THREE.Vector2(chamberR * 1.5, len * 0.96));
  pts.push(new THREE.Vector2(0.0001, len));
  return new THREE.LatheGeometry(pts, kind === 'merlin' ? 20 : 24);
}

/** 엔진 여러 기(InstancedMesh 1개). 출구 위치 목록을 돌려준다 */
function engineSet(mat: THREE.Material, geo: THREE.BufferGeometry, spots: [number, number, number][], name: string): { mesh: THREE.InstancedMesh; exits: THREE.Vector3[] } {
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  mesh.name = name;
  const m = new THREE.Matrix4();
  const exits: THREE.Vector3[] = [];
  spots.forEach(([x, y, z], i) => {
    m.makeTranslation(x, y, z);
    mesh.setMatrixAt(i, m);
    exits.push(new THREE.Vector3(x, y, z));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = true;
  return { mesh, exits };
}

/** 고리 배치 [반지름, 개수, 시작각] 목록 → 위치 */
export function rings(spec: [number, number, number][], y = 0): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const [r, n, a0] of spec) {
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU;
      out.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
  }
  return out;
}

/** 격자 날개 판(그리드 핀): 바깥쪽 +x 로 w, 접선 z 로 d, 두께 y 로 t. 45° 마름모 격자 + 테두리 */
const gridGeoCache = new Map<string, THREE.BufferGeometry>();
export function gridFinGeometry(w: number, d: number, t: number, cell: number, bar = 0.04): THREE.BufferGeometry {
  const key = [w, d, t, cell, bar].join(',');
  const hit = gridGeoCache.get(key);
  if (hit) return hit.clone();
  const geos: THREE.BufferGeometry[] = [];
  const add = (ax: number, az: number, bx: number, bz: number, th: number): void => {
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.01) return;
    const g = new THREE.BoxGeometry(len, t, th);
    g.rotateY(-Math.atan2(bz - az, bx - ax));
    g.translate((ax + bx) / 2, 0, (az + bz) / 2);
    geos.push(g);
  };
  const x0 = 0;
  const x1 = w;
  const z0 = -d / 2;
  const z1 = d / 2;
  // 테두리(두꺼운 틀)
  const f = bar * 2.2;
  add(x0, z0, x1, z0, f);
  add(x0, z1, x1, z1, f);
  add(x0, z0, x0, z1, f);
  add(x1, z0, x1, z1, f);
  // 대각선 격자: x - z = c, x + z = c 를 사각형 안으로 자른다
  const clip = (s: number, c: number): [number, number, number, number] | null => {
    // 직선 z = s*(x - c) 를 [x0,x1]×[z0,z1] 로 자르기
    const pts: [number, number][] = [];
    for (const x of [x0, x1]) {
      const z = s * (x - c);
      if (z >= z0 - 1e-6 && z <= z1 + 1e-6) pts.push([x, z]);
    }
    for (const z of [z0, z1]) {
      const x = z / s + c;
      if (x >= x0 - 1e-6 && x <= x1 + 1e-6) pts.push([x, z]);
    }
    if (pts.length < 2) return null;
    pts.sort((a, b) => a[0] - b[0]);
    return [pts[0]![0], pts[0]![1], pts[pts.length - 1]![0], pts[pts.length - 1]![1]];
  };
  const step = cell * Math.SQRT2;
  for (const s of [1, -1]) {
    for (let c = x0 - d - step; c <= x1 + d + step; c += step) {
      const seg = clip(s, c);
      if (seg) add(seg[0], seg[1], seg[2], seg[3], bar);
    }
  }
  const merged = mergeGeometries(geos.map((g) => g.toNonIndexed()), false)!;
  geos.forEach((g) => g.dispose());
  gridGeoCache.set(key, merged);
  return merged.clone();
}

/** 핀 하나: 경첩 그룹(바깥 피벗) — azimuth 그룹 안 반지름 r, 높이 y 에. 펼친 상태 = 수평판 */
function gridFin(mat: THREE.Material, frameMat: THREE.Material, r: number, y: number, az: number, w: number, d: number, t: number, cell: number): { holder: THREE.Group; hinge: THREE.Group } {
  const holder = new THREE.Group();
  holder.rotation.y = -az; // +x 가 바깥(방위각 az)
  holder.position.y = y;
  const hinge = new THREE.Group();
  hinge.position.x = r;
  holder.add(hinge);
  const lattice = new THREE.Mesh(gridFinGeometry(w, d, t, cell, Math.max(0.015, w * 0.012)), mat);
  hinge.add(lattice);
  // 뿌리 경첩 덩어리
  const root = new THREE.Mesh(new THREE.BoxGeometry(t * 1.4, t * 1.4, d * 0.4), frameMat);
  hinge.add(root);
  return { holder, hinge };
}

// ───────── 스타십: 슈퍼 헤비 ─────────

interface Stage {
  group: THREE.Group;
  engines: THREE.Vector3[];
  height: number;
  gridFins: THREE.Group;
  interstage: THREE.Object3D;
  flaps: THREE.Group;
}

function superHeavyStage(M: Mats, H: number, ver: 1 | 2 | 3, topCap: boolean): Stage {
  const g = new THREE.Group();
  g.name = 'superHeavy';
  const R = 4.5;
  const ringH = ver === 3 ? 0 : 1.8; // 1·2형은 따로 얹은 핫 스테이징 링
  const bodyTop = H - ringH;
  // 몸통(용접 띠)
  g.add(
    lathe(
      [
        [R - 0.2, 1.0],
        [R, 1.35],
        [R, bodyTop]
      ],
      M.steel,
      { uv: 'weld', rRef: R }
    )
  );
  // 뒤 치마 아래 열 차폐판
  g.add(disc(R - 0.15, 1.02, M.black));
  // 배선 통로(레이스웨이) — 몸통을 따라 긴 덮개
  const race = new THREE.Mesh(new THREE.BoxGeometry(0.55, bodyTop - 4, 0.35), M.steelDark);
  race.position.set(0, (bodyTop + 4) / 2 - 0.5, R + 0.12);
  race.rotation.y = 0;
  const raceHold = new THREE.Group();
  raceHold.add(race);
  raceHold.rotation.y = 0.5;
  g.add(raceHold);
  // 핫 스테이징 링
  let inter: THREE.Object3D;
  if (ver === 3) {
    // 3형: 몸통과 이어진 환기 띠(위쪽 1.6 m)
    const band = cyl(R + 0.02, H - 1.7, H - 0.15, M.ring, 'vent', 64);
    g.add(band);
    inter = band;
  } else {
    const band = lathe(
      [
        [R, bodyTop],
        [R + 0.03, bodyTop + 0.08],
        [R + 0.03, H - 0.08],
        [R, H]
      ],
      M.ring,
      { uv: 'vent', rRef: R, segs: 64 }
    );
    g.add(band);
    inter = band;
  }
  if (topCap) {
    // 부스터 맨 위 둥근 덮개(따로 세웠을 때)
    g.add(
      lathe(
        [
          [R - 0.05, H - 0.2],
          [R * 0.85, H + 0.5],
          [R * 0.5, H + 0.95],
          [0.0001, H + 1.1]
        ],
        M.steelDark,
        { segs: 40 }
      )
    );
  }
  // 엔진 33기: 안쪽 3 · 가운데 10 · 바깥 20
  const raptor = bellGeometry(0.65, 3.1, 'raptor');
  const spots = rings([
    [0.95, 3, Math.PI / 2],
    [2.5, 10, 0],
    [3.85, 20, Math.PI / 20]
  ]);
  const es = engineSet(M.engine, raptor, spots, 'raptors');
  g.add(es.mesh);
  // 그리드 핀(3형 3개, 그 전 4개) — 늘 펼쳐져 있고 반지름 축으로 돌려 조종
  const fins = new THREE.Group();
  fins.name = 'gridFins';
  const nf = ver === 3 ? 3 : 4;
  for (let i = 0; i < nf; i++) {
    const az = (i / nf) * TAU + (ver === 3 ? Math.PI / 2 : Math.PI / 4);
    const f = gridFin(M.steelDark, M.steelDark, R, H - 4.2 - ringH * 0.2, az, 2.9, 2.3, 0.45, 0.32);
    f.hinge.userData.kind = 'fixed';
    fins.add(f.holder);
  }
  g.add(fins);
  return { group: g, engines: es.exits, height: H, gridFins: fins, interstage: inter, flaps: new THREE.Group() };
}

// ───────── 스타십: 우주선 ─────────

/** 면 뒤집기(감김 순서·법선) */
function flipFaces(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const idx = geo.index;
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i);
      idx.setX(i, idx.getX(i + 2));
      idx.setX(i + 2, a);
    }
  }
  const n = geo.attributes.normal as THREE.BufferAttribute | undefined;
  if (n) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return geo;
}

/** 플랩 하나(x = 바깥, y = 위, 앞면 +z 가 타일). flip 이면 x 축으로 반 바퀴 돌려 앞면이 -z(모양은 그대로) */
function flapMesh(M: Mats, rootLen: number, tipLen: number, span: number, thick: number, flip = false): THREE.Group {
  const s = new THREE.Shape();
  const Y = (y: number): number => (flip ? rootLen - y : y);
  // (x = 바깥, y = 위) — 뿌리는 x = 0
  s.moveTo(0, Y(0));
  s.lineTo(span * 0.92, Y((rootLen - tipLen) * 0.35));
  s.quadraticCurveTo(span, Y((rootLen - tipLen) * 0.35), span, Y((rootLen - tipLen) * 0.35 + tipLen * 0.12));
  s.lineTo(span, Y((rootLen - tipLen) * 0.35 + tipLen));
  s.lineTo(0, Y(rootLen));
  s.lineTo(0, Y(0));
  const geo = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.25, bevelSize: thick * 0.25, bevelSegments: 1, curveSegments: 6 });
  geo.translate(0, 0, -thick / 2);
  // uv(육각 타일): 실물 m / 텍스처 크기
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.3, uv.getY(i) / 1.15);
  const g = new THREE.Group();
  const tile = new THREE.Mesh(geo, M.tile);
  g.add(tile);
  // 뒤(등 쪽) 스테인리스 판 — 앞면이 -z 를 보게 뒤집는다
  // 타일 판 뒷면(-thick/2 - 깎은 두께 thick*0.25)에서 6 cm 뒤 — 2 cm 만 띄우면 작은 모형(축척 1/600)에서 0.01 mm 라 두 면이 깜박인다
  const back = new THREE.Mesh(flipFaces(new THREE.ShapeGeometry(s, 6)), M.steelDark);
  back.position.z = -thick / 2 - thick * 0.25 - 0.06;
  g.add(back);
  if (flip) {
    g.rotation.x = Math.PI;
    g.position.y = rootLen;
  }
  return g;
}

function shipStage(M: Mats, H: number, ver: 1 | 2 | 3): Stage {
  const g = new THREE.Group();
  g.name = 'ship';
  const R = 4.5;
  const barrelTop = H * 0.64;
  const nose = ogivePts(R, barrelTop, H - barrelTop - 0.3, 16, 0.06);
  const prof: [number, number][] = [[R - 0.3, 0.9], [R, 1.3], ...nose];
  // 몸통 + 코(용접 띠)
  g.add(lathe(prof, M.steel, { uv: 'weld', rRef: R, segs: 56 }));
  // 배 쪽(+z) 반 둘레 열 차폐 타일 — 몸통보다 3 cm 바깥
  const tileProf: [number, number][] = prof.slice(1).map(([r, y]) => [r + 0.035, y] as [number, number]);
  g.add(lathe(tileProf, M.tile, { uv: 'tile', rRef: R, segs: 40, phiStart: -Math.PI * 0.53, phiLen: Math.PI * 1.06 }));
  // 뒤 치마 아래 덮개
  g.add(disc(R - 0.3, 0.92, M.black));
  // 엔진: 해면용 3(가운데) + 진공용 3(바깥, 큰 종)
  const sl = engineSet(M.engine, bellGeometry(0.65, 3.1, 'raptor'), rings([[1.25, 3, Math.PI / 2]], 1.0), 'raptorSL');
  const vac = engineSet(M.engine, bellGeometry(1.15, 4.6, 'rvac'), rings([[3.05, 3, -Math.PI / 2]], 0), 'raptorVac');
  g.add(sl.mesh, vac.mesh);
  // 플랩 4개: 앞 2(작게, 코 쪽) + 뒤 2(크게). 경첩 축 = 세로(y). rotation.y 로 접는다
  const flaps = new THREE.Group();
  flaps.name = 'flaps';
  const fwdLean = ver === 1 ? 0 : 0.42; // 2형부터 앞 플랩이 등 쪽으로 옮겨감
  const mk = (side: 1 | -1, fwd: boolean): void => {
    const holder = new THREE.Group();
    const hinge = new THREE.Group();
    const yBase = fwd ? barrelTop + 2.2 : 2.2;
    const rootLen = fwd ? 8.5 : 9.6;
    const span = fwd ? 2.6 : 3.6;
    const rAt = fwd ? R * Math.pow(1 - Math.pow((yBase + rootLen * 0.5 - barrelTop) / (H - barrelTop), 1.9), 0.55) : R;
    const lean = fwd ? fwdLean : 0;
    holder.rotation.y = side === 1 ? lean : Math.PI - lean; // 옆(±x)에서 등 쪽(-z)으로 lean 만큼
    holder.position.y = yBase;
    hinge.position.x = rAt - 0.05;
    // 왼쪽(-x)은 holder 가 반 바퀴 돌아 있어 판을 뒤집어야 타일이 배(+z)를 본다
    const f = flapMesh(M, rootLen, rootLen * 0.7, span, 0.32, side === -1);
    // 앞 플랩은 코 곡면을 따라 살짝 기울인다
    const tilt = new THREE.Group();
    if (fwd) tilt.rotation.z = 0.12;
    tilt.add(f);
    hinge.add(tilt);
    // 경첩 덮개
    const fair = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, rootLen * 0.96, 10), M.steelDark);
    fair.position.y = rootLen * 0.48;
    hinge.add(fair);
    hinge.name = `${fwd ? 'fwd' : 'aft'}${side === 1 ? 'R' : 'L'}`;
    hinge.userData.side = side;
    holder.add(hinge);
    flaps.add(holder);
  };
  mk(1, true);
  mk(-1, true);
  mk(1, false);
  mk(-1, false);
  g.add(flaps);
  g.userData.engines = [...vac.exits, ...sl.exits];
  return { group: g, engines: [...vac.exits, ...sl.exits], height: H, gridFins: new THREE.Group(), interstage: new THREE.Group(), flaps };
}

// ───────── 팰컨 ─────────

interface FalconOpts {
  /** 1단 높이(엔진 출구부터) */
  s1: number;
  r: number;
  /** 'full' = 단간부 + 2단 + 덮개, 'booster' = 1단 + 단간부, 'side' = 1단 + 코(팰컨 헤비 옆) */
  kind: 'full' | 'booster' | 'side';
  legs: boolean;
}

function falconCore(M: Mats, o: FalconOpts, fins: THREE.Group, legs: THREE.Group): { group: THREE.Group; engines: THREE.Vector3[]; height: number; inter: THREE.Object3D } {
  const g = new THREE.Group();
  const r = o.r;
  const s1 = o.s1;
  const skirt = 1.15;
  // 1단 흰 몸통
  g.add(
    lathe(
      [
        [r * 0.92, skirt - 0.1],
        [r, skirt + 0.2],
        [r, s1]
      ],
      M.white,
      { segs: 40 }
    )
  );
  // 옥타웹 아래 열 차폐
  g.add(disc(r * 0.92, skirt - 0.08, M.black));
  // 멀린 엔진 9기(가운데 1 + 둘레 8)
  const merlin = bellGeometry(r * 0.24, 2.1, 'merlin');
  const es = engineSet(M.engine, merlin, rings([[0, 1, 0], [r * 0.64, 8, 0]]), 'merlins');
  g.add(es.mesh);
  let top = s1;
  let inter: THREE.Object3D = new THREE.Group();
  if (o.kind === 'side') {
    // 옆 부스터: 단간부 자리에 코 덮개
    const nc = lathe(
      [
        [r, s1],
        [r, s1 + 1.2],
        ...ogivePts(r, s1 + 1.2, 5.2, 10, 0.08)
      ],
      M.white,
      { segs: 40 }
    );
    g.add(nc);
    top = s1 + 6.6;
  } else {
    // 단간부(검정)
    const ih = 6.6;
    const ib = cyl(r + 0.02, s1, s1 + ih, M.black, 'plain', 40);
    g.add(ib);
    inter = ib;
    top = s1 + ih;
    if (o.kind === 'booster') g.add(disc(r, top, M.black, false));
  }
  // 그리드 핀 4개(접힘: 위로 세움) — 단간부 위쪽(옆 부스터는 코 아래)
  const finY = o.kind === 'side' ? s1 + 0.4 : s1 + 5.2;
  for (let i = 0; i < 4; i++) {
    const az = (i / 4) * TAU + Math.PI / 4;
    const f = gridFin(M.steelDark, M.black, r, finY, az, 1.45 * (r / 1.85), 1.2 * (r / 1.85), 0.25, 0.16);
    f.hinge.userData.kind = 'fold';
    f.hinge.rotation.z = Math.PI / 2; // 접힘(판이 위로 서 있음)
    fins.add(f.holder);
  }
  // 착륙 다리 4개(접힘: 몸통을 따라 위로)
  if (o.legs) {
    const L = 8.8 * (r / 1.85);
    for (let i = 0; i < 4; i++) {
      const az = (i / 4) * TAU + Math.PI / 4 + Math.PI / 4;
      const holder = new THREE.Group();
      holder.rotation.y = -az;
      holder.position.y = 2.2;
      const hinge = new THREE.Group();
      hinge.position.x = r + 0.16;
      // 다리: 뿌리에서 끝으로 가늘어지는 탄소섬유 판
      const legShape = new THREE.Shape();
      legShape.moveTo(-0.33, 0);
      legShape.lineTo(0.33, 0);
      legShape.lineTo(0.2, L);
      legShape.lineTo(-0.2, L);
      legShape.lineTo(-0.33, 0);
      const leg = new THREE.Mesh(new THREE.ExtrudeGeometry(legShape, { depth: 0.26, bevelEnabled: false }), M.black);
      leg.rotation.y = Math.PI / 2; // 판 너비가 접선(z) 방향
      leg.position.x = 0.13;
      hinge.add(leg);
      // 발판
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 16), M.steelDark);
      foot.position.set(0, L, 0);
      foot.rotation.z = Math.PI / 2;
      hinge.add(foot);
      hinge.userData.length = L;
      holder.add(hinge);
      legs.add(holder);
    }
    legs.userData.footY = 2.2 - L * Math.cos(Math.PI - 2.02);
  }
  if (o.kind === 'full') {
    // 2단 + 덮개
    const s2 = 9.4;
    g.add(cyl(r * 0.99, top, top + s2, M.white, 'plain', 40));
    top += s2;
    const fr = r * 1.4;
    g.add(
      lathe(
        [
          [r * 0.99, top],
          [fr, top + 0.9],
          [fr, top + 5.6],
          ...ogivePts(fr, top + 5.6, 70 - (top + 5.6) - 0.1, 14, 0.06).slice(1)
        ],
        M.white,
        { segs: 48 }
      )
    );
    top = 70;
  }
  return { group: g, engines: es.exits, height: top, inter };
}

// ───────── 드래건 ─────────

function dragonModel(M: Mats, nose: THREE.Group): { group: THREE.Group; height: number } {
  const g = new THREE.Group();
  const trunkH = 3.7;
  // 트렁크(절반 태양 전지)
  const trunk = cyl(1.85, 0, trunkH, M.trunk, 'plain', 40);
  g.add(trunk);
  // 트렁크 지느러미 4개
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.4, 0.7), M.white);
    const a = (i / 4) * TAU + Math.PI / 4;
    fin.position.set(Math.cos(a) * 2.1, 0.75, Math.sin(a) * 2.1);
    fin.rotation.y = -a;
    g.add(fin);
  }
  // 캡슐: 아래 넓고 위로 좁아지는 몸통
  const y0 = trunkH;
  g.add(
    lathe(
      [
        [1.85, y0],
        [2.0, y0 + 0.25],
        [1.96, y0 + 0.5],
        [1.32, y0 + 3.0],
        [1.22, y0 + 3.15]
      ],
      M.white,
      { segs: 48 }
    )
  );
  // 슈퍼드라코 덮개 4곳(검은 띠)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 0.12), M.black);
    pod.position.set(Math.cos(a) * 1.75, y0 + 1.0, Math.sin(a) * 1.75);
    pod.rotation.y = -a + Math.PI / 2;
    pod.rotation.x = -0.24;
    const hold = new THREE.Group();
    hold.add(pod);
    g.add(hold);
  }
  // 창문 4개
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const win = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), M.black);
    const rr = 1.52;
    win.position.set(Math.cos(a) * rr, y0 + 2.15, Math.sin(a) * rr);
    win.lookAt(Math.cos(a) * 5, y0 + 2.15 + 1.6, Math.sin(a) * 5);
    g.add(win);
  }
  // 코 덮개(경첩으로 열림)
  nose.position.set(0, y0 + 3.15, 0);
  const cap = lathe(
    [
      [1.24, 0],
      [1.18, 0.35],
      [0.85, 0.85],
      [0.0001, 1.0]
    ],
    M.white,
    { segs: 40 }
  );
  nose.add(cap);
  g.add(nose);
  return { group: g, height: y0 + 3.15 + 1.0 };
}

// ───────── 바깥으로 내보내는 것 ─────────

export function buildRocket(id: RocketId, scale = 1): RocketModel {
  const M = makeMats();
  const group = new THREE.Group();
  group.name = `rocket:${id}`;
  const gridFins = new THREE.Group();
  gridFins.name = 'gridFins';
  const legs = new THREE.Group();
  legs.name = 'legs';
  let flaps = new THREE.Group();
  flaps.name = 'flaps';
  let interstage: THREE.Object3D = new THREE.Group();
  const parts: Record<string, THREE.Object3D> = {};
  let height = 0;
  let engines: THREE.Vector3[] = [];

  const stack = (ver: 1 | 2 | 3, bh: number, sh: number): void => {
    const b = superHeavyStage(M, bh, ver, false);
    const s = shipStage(M, sh, ver);
    s.group.position.y = bh;
    group.add(b.group, s.group);
    gridFins.add(...b.gridFins.children);
    b.group.add(gridFins);
    flaps = s.flaps;
    interstage = b.interstage;
    parts.booster = b.group;
    parts.ship = s.group;
    engines = b.engines;
    height = bh + sh;
  };

  switch (id) {
    case 'starship1':
      stack(1, 70, 51);
      break;
    case 'starship2':
      stack(2, 71, 52);
      break;
    case 'starship3':
      stack(3, 72, 52);
      break;
    case 'superHeavy': {
      const b = superHeavyStage(M, 71, 2, true);
      group.add(b.group);
      gridFins.add(...b.gridFins.children);
      b.group.add(gridFins);
      interstage = b.interstage;
      parts.booster = b.group;
      engines = b.engines;
      height = 71;
      break;
    }
    case 'ship': {
      const s = shipStage(M, 52, 3);
      group.add(s.group);
      flaps = s.flaps;
      parts.ship = s.group;
      engines = s.engines;
      height = 52;
      break;
    }
    case 'falcon9':
    case 'falcon9Booster': {
      const c = falconCore(M, { s1: 41, r: 1.85, kind: id === 'falcon9' ? 'full' : 'booster', legs: true }, gridFins, legs);
      group.add(c.group, gridFins, legs);
      interstage = c.inter;
      engines = c.engines;
      height = c.height;
      break;
    }
    case 'falconHeavy': {
      const c = falconCore(M, { s1: 41, r: 1.85, kind: 'full', legs: true }, gridFins, legs);
      group.add(c.group);
      const side = new THREE.Group();
      side.name = 'sideBoosters';
      const all = [...c.engines];
      for (const sx of [-1, 1]) {
        const sb = falconCore(M, { s1: 41, r: 1.85, kind: 'side', legs: true }, gridFins, legs);
        sb.group.position.x = sx * 4.05;
        side.add(sb.group);
        // 이음 받침(위·아래)
        for (const y of [3.2, 38.5]) {
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.35), M.black);
          strut.position.set(sx * 2.03, y, 0);
          group.add(strut);
        }
        all.push(...sb.engines.map((v) => v.clone().setX(v.x + sx * 4.05)));
      }
      // 옆 부스터의 핀·다리는 그 부스터를 따라 옮긴다(falconCore 가 0 자리에 만들었으므로)
      gridFins.children.forEach((h, i) => {
        const k = Math.floor(i / 4);
        if (k > 0) h.position.x += (k === 1 ? -1 : 1) * 4.05;
      });
      legs.children.forEach((h, i) => {
        const k = Math.floor(i / 4);
        if (k > 0) h.position.x += (k === 1 ? -1 : 1) * 4.05;
      });
      group.add(side, gridFins, legs);
      parts.sideBoosters = side;
      engines = all;
      height = c.height;
      break;
    }
    case 'falcon1': {
      const g = new THREE.Group();
      const r = 0.85;
      g.add(
        lathe(
          [
            [r * 0.9, 0.7],
            [r, 0.9],
            [r, 15.5]
          ],
          M.white,
          { segs: 32 }
        )
      );
      g.add(disc(r * 0.9, 0.72, M.black));
      g.add(cyl(r + 0.01, 15.5, 16.6, M.black, 'plain', 32));
      g.add(cyl(r * 0.98, 16.6, 18.2, M.white, 'plain', 32));
      g.add(lathe(ogivePts(r * 0.98, 18.2, 2.75, 10, 0.06), M.white, { segs: 32 }));
      const es = engineSet(M.engine, bellGeometry(0.5, 1.7, 'merlin'), [[0, 0, 0]], 'merlin');
      g.add(es.mesh);
      group.add(g);
      engines = es.exits;
      height = 21;
      break;
    }
    case 'dragon': {
      const nose = new THREE.Group();
      nose.name = 'noseCone';
      const d = dragonModel(M, nose);
      group.add(d.group);
      parts.noseCone = nose;
      height = d.height;
      engines = [];
      break;
    }
  }

  parts.gridFins = gridFins;
  parts.legs = legs;
  parts.flaps = flaps;
  parts.interstage = interstage;
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  group.scale.setScalar(scale);
  return { group, height: height * scale, engines, parts };
}

/** 그리드 핀: 팰컨(접는 핀)은 k 0 = 접힘 → 1 = 펼침, 슈퍼 헤비(고정 핀)는 twist(rad)만 */
export function setGridFins(m: RocketModel, k: number, twist = 0): void {
  m.parts.gridFins?.traverse((o) => {
    if (o.userData.kind === 'fold') {
      o.rotation.z = (Math.PI / 2) * (1 - k);
      o.rotation.x = twist;
    } else if (o.userData.kind === 'fixed') o.rotation.x = twist;
  });
}

/** 팰컨 착륙 다리: k 0 = 접힘 → 1 = 펼침. 펼치면 발이 parts.legs.userData.footY(엔진 출구 아래)까지 내려온다 */
export function setLegs(m: RocketModel, k: number): void {
  for (const holder of m.parts.legs?.children ?? []) {
    const hinge = holder.children[0];
    if (hinge) hinge.rotation.z = -2.02 * k;
  }
}

/** 우주선 플랩 각도(rad): 0 = 옆으로 펼침, + 면 등 쪽으로 접힘 */
export function setFlaps(m: RocketModel, fwd: number, aft: number): void {
  for (const holder of m.parts.flaps?.children ?? []) {
    const hinge = holder.children[0];
    if (!hinge) continue;
    const a = hinge.name.startsWith('fwd') ? fwd : aft;
    hinge.rotation.y = (hinge.userData.side === 1 ? 1 : -1) * a;
  }
}
