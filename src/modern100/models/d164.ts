// 164 노트북 자판의 가위 받침 — 글쇠 하나 밑을 들여다본다. 바깥 틀과 안쪽 틀이 가운데 핀으로 이어진 X 가
// 글쇠를 곧게 받치고, 누르면 X 가 납작해지며 가운데 고무 돌기가 접점 막을 눌러 두 접점이 닿는다.
// 설계표 docs/modern100-sheets/164.md · 식 kit/k164.ts. 소리 없음.
// 세계 좌표: x 팔이 뻗는 쪽, y 높이, z 보는 쪽. 1 = 약 16mm.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, brass, glow, paint, plastic, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, pathFrom, rodProfile, roundedRect, stadiumShape } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k164';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const PURPLE = 0x7a4fd0;
const GREEN = 0x22a35a;

/** 지시선 끝의 보이지 않는 작은 삼각형 */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

/** z0 ~ z1 두께의 판(윤곽은 x-y) */
function plateZ(shape: THREE.Shape, z0: number, z1: number, c = 0.004): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, 24);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** y0 ~ y1 두께의 판(윤곽의 y = 세계 −z) */
function slabY(shape: THREE.Shape, y0: number, y1: number, c = 0): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, 16);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** z 축 원기둥(모따기) */
function pinZ(r: number, z0: number, z1: number, x = 0, y = 0): THREE.BufferGeometry {
  const c = Math.min(0.004, r * 0.3);
  const g = lathe(rodProfile(r, z0, z1, c, c), 32);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, 0);
  return g;
}

/** 팔 하나의 옆 살: 두 끝 뭉치 + 곧은 살 + 가운데 고리(구멍) 또는 원판. 가운데가 원점 */
function rail(z0: number, z1: number, hole: boolean): THREE.BufferGeometry[] {
  const h = K.L / 2;
  const w = 0.022;
  const ring = new THREE.Shape();
  ring.absarc(0, 0, 0.048, 0, Math.PI * 2, false);
  if (hole) ring.holes.push(circlePath(0, 0, 0.0245));
  const end = (x: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.absarc(x, 0, 0.034, 0, Math.PI * 2, false);
    return s;
  };
  // 살은 가운데 고리 안에서 끝난다(구멍을 막지 않는 자리)
  return [
    plateZ(stadiumShape(-h, 0, -0.058, 0, w), z0, z1),
    plateZ(stadiumShape(0.058, 0, h, 0, w), z0, z1),
    plateZ(ring, z0, z1),
    plateZ(end(-h), z0, z1),
    plateZ(end(h), z0, z1)
  ];
}

/** 양옆 살 + 두 끝 축(축 끝은 클립 바깥까지 나와 머리가 있다) */
function frameGeo(z0: number, z1: number, hole: boolean): THREE.BufferGeometry {
  const h = K.L / 2;
  const parts: THREE.BufferGeometry[] = [...rail(z0, z1, hole), ...rail(-z1, -z0, hole)];
  for (const x of [-h, h]) {
    parts.push(pinZ(0.0225, -0.385, 0.385, x, 0));
    parts.push(pinZ(0.029, 0.377, 0.392, x, 0), pinZ(0.029, -0.392, -0.377, x, 0));
  }
  return merge(parts);
}

/** 노트판에 솟은 걸이 둘(z 앞뒤): 왼쪽은 둥근 구멍, 오른쪽은 긴 홈. y0 = 밑면 */
function baseClipGeo(slot: boolean, y0: number): THREE.BufferGeometry {
  const x0 = slot ? K.slideX(0) - 0.045 : K.XL - 0.045;
  const x1 = slot ? K.slideX(1) + 0.045 : K.XL + 0.045;
  const s = roundedRect(x0, y0, x1, K.YB + 0.042, 0.012);
  const r = 0.0235;
  if (slot) {
    const h = stadiumShape(K.slideX(0), K.YB, K.slideX(1), K.YB, r);
    s.holes.push(pathFrom(h.getPoints(16).map((p) => [p.x, p.y] as [number, number]).slice(0, -1)));
  } else s.holes.push(circlePath(K.XL, K.YB, r));
  return merge([plateZ(s, 0.335, 0.375), plateZ(s, -0.375, -0.335)]);
}

/** 글쇠 밑에 매달린 걸이. 원점 = 위 핀 축 높이, 윗면은 글쇠 밑면에 닿는다 */
function capClipGeo(slot: boolean): THREE.BufferGeometry {
  const x0 = slot ? K.slideX(0) - 0.045 : K.XL - 0.045;
  const x1 = slot ? K.slideX(1) + 0.045 : K.XL + 0.045;
  const s = roundedRect(x0, -0.042, x1, K.CLIP, 0.012);
  const r = 0.0235;
  if (slot) {
    const h = stadiumShape(K.slideX(0), 0, K.slideX(1), 0, r);
    s.holes.push(pathFrom(h.getPoints(16).map((p) => [p.x, p.y] as [number, number]).slice(0, -1)));
  } else s.holes.push(circlePath(K.XL, 0, r));
  return merge([plateZ(s, 0.335, 0.375), plateZ(s, -0.375, -0.335)]);
}

// ── 글자(획을 납작한 둥근 막대로) ─────────────────────────
type Seg = [number, number, number, number];
const GLYPH: Record<string, Seg[]> = {
  E: [[0, 0, 0, 1], [0, 1, 0.65, 1], [0, 0.5, 0.55, 0.5], [0, 0, 0.65, 0]],
  R: [[0, 0, 0, 1], [0, 1, 0.55, 1], [0.55, 1, 0.65, 0.75], [0.65, 0.75, 0.5, 0.5], [0.5, 0.5, 0, 0.5], [0.25, 0.5, 0.65, 0]],
  T: [[0, 1, 0.7, 1], [0.35, 0, 0.35, 1]],
  D: [[0, 0, 0, 1], [0, 1, 0.4, 1], [0.4, 1, 0.65, 0.7], [0.65, 0.7, 0.65, 0.3], [0.65, 0.3, 0.4, 0], [0.4, 0, 0, 0]],
  F: [[0, 0, 0, 1], [0, 1, 0.65, 1], [0, 0.55, 0.52, 0.55]],
  G: [[0.65, 0.85, 0.4, 1], [0.4, 1, 0.05, 0.75], [0.05, 0.75, 0.05, 0.25], [0.05, 0.25, 0.4, 0], [0.4, 0, 0.65, 0.2], [0.65, 0.2, 0.65, 0.45], [0.65, 0.45, 0.4, 0.45]],
  C: [[0.65, 0.85, 0.4, 1], [0.4, 1, 0.05, 0.75], [0.05, 0.75, 0.05, 0.25], [0.05, 0.25, 0.4, 0], [0.4, 0, 0.65, 0.15]],
  V: [[0, 1, 0.35, 0], [0.35, 0, 0.7, 1]],
  B: [[0, 0, 0, 1], [0, 1, 0.5, 1], [0.5, 1, 0.6, 0.75], [0.6, 0.75, 0.5, 0.52], [0, 0.52, 0.5, 0.52], [0.5, 0.52, 0.66, 0.28], [0.66, 0.28, 0.5, 0], [0.5, 0, 0, 0]]
};

const CAP_T = 0.09; // 글쇠 두께

function legendGeo(ch: string, bump: boolean): THREE.BufferGeometry {
  const size = 0.2;
  const ox = -0.3;
  const oz = -0.04; // 글자 아래 끝(뒤쪽 = −z)
  const parts = GLYPH[ch]!.map(([a, b, c, d]) =>
    slabY(stadiumShape(ox + a * size, -oz + b * size, ox + c * size, -oz + d * size, 0.014), CAP_T - 0.002, CAP_T + 0.005)
  );
  if (bump) parts.push(slabY(stadiumShape(-0.07, -0.3, 0.07, -0.3, 0.018), CAP_T - 0.002, CAP_T + 0.016));
  return merge(parts);
}

// ── 고무 돌기 · 접점 막 윗장 가운데(높이를 바꿀 때 점만 옮긴다) ─────────────
/** 바깥·안쪽 윤곽(같은 점 수)을 각 phi0 ~ phi0+len 으로 돌린 껍질. 반쪽이면 잘린 면(살구색)을 따로 만든다 */
function shell(nProf: number, segs: number): {
  body: THREE.BufferGeometry;
  cut: THREE.BufferGeometry;
  update: (outer: [number, number][], inner: [number, number][]) => void;
} {
  const phi0 = Math.PI / 2;
  const len = Math.PI; // z < 0 인 뒤쪽 반
  const body = new THREE.BufferGeometry();
  const nb = 2 * nProf * (segs + 1);
  const pos = new Float32Array(nb * 3);
  body.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const idx: number[] = [];
  for (let side = 0; side < 2; side++) {
    const base = side * nProf * (segs + 1);
    for (let i = 0; i < nProf - 1; i++) {
      for (let k = 0; k < segs; k++) {
        const a = base + i * (segs + 1) + k;
        const b = a + segs + 1;
        if (side === 0) idx.push(a, a + 1, b + 1, a, b + 1, b);
        else idx.push(a, b + 1, a + 1, a, b, b + 1);
      }
    }
  }
  body.setIndex(idx);
  const cut = new THREE.BufferGeometry();
  const cpos = new Float32Array(4 * nProf * 3);
  cut.setAttribute('position', new THREE.BufferAttribute(cpos, 3));
  const cidx: number[] = [];
  for (let e = 0; e < 2; e++) {
    const base = e * 2 * nProf;
    for (let i = 0; i < nProf - 1; i++) {
      const a = base + 2 * i; // 바깥 i, 안 i = a+1
      cidx.push(a, a + 1, a + 3, a, a + 3, a + 2, a, a + 3, a + 1, a, a + 2, a + 3);
    }
  }
  cut.setIndex(cidx);
  const update = (outer: [number, number][], inner: [number, number][]): void => {
    let n = 0;
    for (const prof of [outer, inner]) {
      for (let i = 0; i < nProf; i++) {
        const [r, y] = prof[i]!;
        for (let k = 0; k <= segs; k++) {
          const ph = phi0 + (len * k) / segs;
          pos[n++] = r * Math.sin(ph);
          pos[n++] = y;
          pos[n++] = r * Math.cos(ph);
        }
      }
    }
    let m = 0;
    for (const ph of [phi0, phi0 + len]) {
      for (let i = 0; i < nProf; i++) {
        for (const prof of [outer, inner]) {
          const [r, y] = prof[i]!;
          cpos[m++] = r * Math.sin(ph);
          cpos[m++] = y;
          cpos[m++] = 0;
        }
      }
    }
    body.attributes.position!.needsUpdate = true;
    cut.attributes.position!.needsUpdate = true;
    body.computeVertexNormals();
    cut.computeVertexNormals();
    body.computeBoundingSphere();
    cut.computeBoundingSphere();
  };
  return { body, cut, update };
}

const DOME_H0 = K.domeTop(0) - K.MEM_TOP;
/** 고무 돌기 윤곽(바닥 = 0, 꼭대기 = H). 눌리면 옆구리가 불룩해진다 */
function domeProfile(H: number): { outer: [number, number][]; inner: [number, number][] } {
  const b = 0.03 * K.clamp(1 - H / DOME_H0, 0, 1);
  return {
    outer: [[0.178, 0], [0.172, 0.016], [0.14 + b, H * 0.48], [0.102, H - 0.028], [0.092, H - 0.006], [0.074, H], [0.001, H]],
    inner: [[0.15, 0], [0.147, 0.012], [0.118 + b, H * 0.45], [0.079, H - 0.036], [0.062, H - 0.026], [0.048, H - 0.022], [0.001, H - 0.022]]
  };
}

export default function buildD164(): ModernModel {
  const g = new THREE.Group();
  // 가까이 보는 단계에서는 바닥판·노트판·접점 막을 글쇠 한 칸 크기로 줄인다
  const stand = floorStand(3.9, 3.7);
  g.add(stand);

  // ───────────── 재질 ─────────────
  const matBody = aluminum({ color: 0xbfc6ce, roughness: 0.45 });
  const matPlate = steel({ color: 0x8b95a1, roughness: 0.42 });
  const matFilm = plastic(0xd6d2c2, { roughness: 0.6 });
  const matSpacer = plastic(0x9fb4c4, { roughness: 0.6 });
  const matCap = plastic(0x2c313a, { roughness: 0.5 });
  const matLegend = plastic(0xf4f6f8, { roughness: 0.45 });
  const matClipB = steel({ color: 0xc3cad2, roughness: 0.3 });
  const matClipC = plastic(0x6d7682, { roughness: 0.5 });
  const matA = paint(BLUE, { roughness: 0.4 });
  const matB = paint(ORANGE, { roughness: 0.4 });
  const matPin = brass({ color: 0xf2c94c, roughness: 0.28 });
  const matDome = plastic(0x4fb3a2, { roughness: 0.55 });
  matDome.side = THREE.DoubleSide;
  const matSec = paint(0xf2c79b, { roughness: 0.7 });
  matSec.side = THREE.DoubleSide;
  const matContact = brass({ color: 0xc98a2c, roughness: 0.35 });
  const matOn = glow(0x3cff7a, 1.1);

  // 글쇠 배열: 3 × 3, 가운데가 F
  const PX = 1.15;
  const PZ = 1.05;
  const KEYS: { ch: string; i: number; j: number }[] = [];
  ['ERT', 'DFG', 'CVB'].forEach((row, r) => row.split('').forEach((ch, c) => KEYS.push({ ch, i: c - 1, j: r - 1 })));

  // ───────────── 노트판(금속 밑판) ─────────────
  const plate = named(mesh(slabY(roundedRect(-1.78, -1.64, 1.78, 1.64, 0.1), 0.18, 0.235, 0.006), matPlate), 'base');
  g.add(plate);
  setMM(plate, { kind: 'block' });

  // ───────────── 접점 막 세 장(F 앞쪽 반은 잘라 냈다) ─────────────
  const film = (y0: number, y1: number, hole: boolean, small: boolean): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    // 윤곽의 y = −z. 가운데 글쇠 앞쪽(z > 0 → y < 0)을 x ±0.5 만큼 파낸다. 작은 것은 앞 끝까지 트인다
    const wx = small ? 0.6 : 1.72;
    const wz = small ? 0.54 : 1.58;
    const nick = (path: THREE.Path): void => {
      if (hole) {
        path.lineTo(-0.075, 0);
        path.absarc(0, 0, 0.075, Math.PI, 0, true);
      }
      path.lineTo(0.5, 0);
    };
    if (small) {
      s.moveTo(-wx, -wz);
      s.lineTo(-0.5, -wz);
      s.lineTo(-0.5, 0);
      nick(s);
      s.lineTo(0.5, -wz);
      s.lineTo(wx, -wz);
      s.lineTo(wx, wz);
      s.lineTo(-wx, wz);
      s.closePath();
    } else {
      s.moveTo(-wx, -wz);
      s.lineTo(wx, -wz);
      s.lineTo(wx, wz);
      s.lineTo(-wx, wz);
      s.closePath();
      const front = new THREE.Path();
      front.moveTo(-0.5, -0.5);
      front.lineTo(-0.5, 0);
      nick(front);
      front.lineTo(0.5, -0.5);
      front.closePath();
      s.holes.push(front);
    }
    // 가운데 글쇠 뒤쪽 걸이가 지나가는 네모 구멍
    for (const [a, b] of [[K.XL - 0.052, K.XL + 0.052], [K.slideX(0) - 0.052, K.slideX(1) + 0.052]] as const) {
      s.holes.push(pathFrom([[a, 0.327], [b, 0.327], [b, 0.383], [a, 0.383]]));
    }
    return slabY(s, y0, y1);
  };
  const memG = named(new THREE.Group(), 'membrane');
  const film0 = named(mesh(film(0.235, 0.247, false, false), matFilm), 'film0');
  const film1 = named(mesh(film(0.247, 0.277, true, false), matSpacer), 'film1');
  const film2 = named(mesh(film(0.277, K.MEM_TOP, true, false), matFilm), 'film2');
  const plateSmall = slabY(roundedRect(-0.66, -0.58, 0.66, 0.58, 0.05), 0.18, 0.235, 0.006);
  const sheets: [THREE.Mesh, THREE.BufferGeometry, THREE.BufferGeometry][] = [
    [plate, plate.geometry, plateSmall],
    [film0, film0.geometry, film(0.235, 0.247, false, true)],
    [film1, film1.geometry, film(0.247, 0.277, true, true)],
    [film2, film2.geometry, film(0.277, K.MEM_TOP, true, true)]
  ];
  const halfDisc = (r: number, y0: number, y1: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.moveTo(-r, 0);
    s.lineTo(r, 0);
    s.absarc(0, 0, r, 0, Math.PI, false);
    s.closePath();
    return slabY(s, y0, y1);
  };
  const contact0 = named(mesh(halfDisc(0.052, 0.247, 0.252), matContact), 'contact0');
  memG.add(film0, film1, film2, contact0);
  g.add(memG);
  setMM(memG, { kind: 'block' });

  // 윗장 가운데(눌려 들어가는 곳)와 그 밑의 접점
  const dimpleG = named(new THREE.Group(), 'dimpleG');
  const dimpleShell = shell(4, 24);
  const dimpleMesh = named(mesh(dimpleShell.body, matFilm), 'dimple');
  const dimpleCut = mesh(dimpleShell.cut, matSec);
  matFilm.side = THREE.DoubleSide;
  const contact1 = named(mesh(halfDisc(0.046, 0.272, 0.277), matContact), 'contact1');
  dimpleG.add(dimpleMesh, dimpleCut, contact1);
  g.add(dimpleG);
  const setDimple = (d: number): void => {
    const rs = [0.076, 0.052, 0.036, 0.001];
    const w = [0, 0.55, 1, 1];
    dimpleShell.update(
      rs.map((r, i) => [r, K.MEM_TOP - d * w[i]!] as [number, number]),
      rs.map((r, i) => [r, 0.277 - d * w[i]!] as [number, number])
    );
    contact1.position.y = -d;
  };

  // ───────────── 노트북 몸체(글쇠 구멍 9개) ─────────────
  const deckShape = roundedRect(-1.82, -1.68, 1.82, 1.68, 0.14);
  for (const key of KEYS) {
    const h = roundedRect(key.i * PX - 0.535, -(key.j * PZ) - 0.495, key.i * PX + 0.535, -(key.j * PZ) + 0.495, 0.09);
    deckShape.holes.push(pathFrom(h.getPoints(8).map((p) => [p.x, p.y] as [number, number]).slice(0, -1)));
  }
  const deck = named(mesh(slabY(deckShape, K.MEM_TOP, 0.6, 0.012), matBody), 'deck');
  g.add(deck);
  setMM(deck, { kind: 'block' });

  // ───────────── 글쇠 하나의 부품 ─────────────
  const capGeo = slabY(roundedRect(-0.5, -0.46, 0.5, 0.46, 0.11), 0, CAP_T, 0.022);
  const plunger = lathe(rodProfile(0.062, -K.PLUNGER, 0.004, 0.008, 0), 32);
  const capClipL = capClipGeo(false);
  const capClipR = capClipGeo(true);
  // 가운데 글쇠의 걸이는 노트판에서, 둘레 글쇠의 걸이는 접점 막 위에서 솟는다(막 속은 보이지 않는다)
  const baseClipL = baseClipGeo(false, 0.233);
  const baseClipR = baseClipGeo(true, 0.233);
  const sideClipL = baseClipGeo(false, K.MEM_TOP - 0.001);
  const sideClipR = baseClipGeo(true, K.MEM_TOP - 0.001);
  const geoA = frameGeo(0.28, 0.33, true);
  const geoB = frameGeo(0.2, 0.25, false);
  const midPins = merge([
    pinZ(0.0235, 0.235, 0.345),
    pinZ(0.04, 0.332, 0.35),
    pinZ(0.0235, -0.345, -0.235),
    pinZ(0.04, -0.35, -0.332)
  ]);
  const nubGeo = lathe(rodProfile(0.036, 0, K.NUB - 0.022, 0.008, 0), 24);

  interface Key {
    capG: THREE.Group;
    armA: THREE.Group;
    armB: THREE.Group;
    cap: THREE.Mesh;
    pinMid: THREE.Mesh;
    domeG: THREE.Group;
    nub: THREE.Mesh;
    dome: ReturnType<typeof shell>;
    domeMesh: THREE.Mesh;
    clipL: THREE.Mesh;
    clipR: THREE.Mesh;
    baseR: THREE.Mesh;
    baseL: THREE.Mesh;
  }
  const buildKey = (ch: string, root: THREE.Group, main: boolean): Key => {
    const clipG = named(new THREE.Group(), main ? 'baseClips' : `baseClips_${ch}`);
    const baseL = named(mesh(main ? baseClipL : sideClipL, matClipB), 'baseClipL');
    const baseR = named(mesh(main ? baseClipR : sideClipR, matClipB), 'baseClipR');
    clipG.add(baseL, baseR);
    root.add(clipG);

    const capG = named(new THREE.Group(), 'capG');
    const cap = named(mesh(capGeo, matCap), 'cap');
    const legend = mesh(legendGeo(ch, ch === 'F'), matLegend);
    const stem = named(mesh(plunger, matCap), 'plunger');
    capG.add(cap, legend, stem);
    // 걸이는 글쇠 밑면에 붙어 함께 움직인다(원점 = 위 핀 축 = 밑면 − CLIP)
    const clipL = named(mesh(capClipL, matClipC), 'capClipL');
    const clipR = named(mesh(capClipR, matClipC), 'capClipR');
    clipL.position.y = -K.CLIP;
    clipR.position.y = -K.CLIP;
    capG.add(clipL, clipR);
    root.add(capG);

    const armA = named(new THREE.Group(), 'armA');
    const armB = named(new THREE.Group(), 'armB');
    armA.add(named(mesh(geoA, matA), 'frameA'));
    const pinMid = named(mesh(midPins, matPin), 'midPin');
    armB.add(named(mesh(geoB, matB), 'frameB'), pinMid);
    root.add(armA, armB);

    const domeG = named(new THREE.Group(), 'domeG');
    domeG.position.y = K.MEM_TOP;
    const dome = shell(7, 32);
    const domeMesh = named(mesh(dome.body, matDome), 'dome');
    const nub = named(mesh(nubGeo, matDome), 'nub');
    domeG.add(domeMesh, mesh(dome.cut, matSec), nub);
    root.add(domeG);
    return { capG, armA, armB, cap, pinMid, domeG, nub, dome, domeMesh, clipL, clipR, baseL, baseR };
  };

  const pose = (k: Key, p: number): void => {
    const th = K.tiltDeg(p) * K.DEG;
    k.capG.position.y = K.capUnder(p);
    k.armA.position.set(K.midX(p), K.midY(p), 0);
    k.armA.rotation.z = th;
    k.armB.position.set(K.midX(p), K.midY(p), 0);
    k.armB.rotation.z = -th;
    const H = K.domeTop(p) - K.MEM_TOP;
    const pr = domeProfile(H);
    k.dome.update(pr.outer, pr.inner);
    k.nub.position.y = H - K.NUB;
  };

  // 가운데 글쇠 F(움직임). 검사에서 한 덩어리로 보도록 걸이 · 팔 · 글쇠를 한 묶음에
  const keyF = named(new THREE.Group(), 'keyF');
  const F = buildKey('F', keyF, true);
  setMM(keyF, { kind: 'lever' });
  g.add(keyF);

  // 둘레 글쇠(가만히)
  const others = named(new THREE.Group(), 'others');
  for (const key of KEYS) {
    if (key.ch === 'F') continue;
    const root = named(new THREE.Group(), `key_${key.ch}`);
    root.position.set(key.i * PX, 0, key.j * PZ);
    pose(buildKey(key.ch, root, false), 0);
    setMM(root, { kind: 'block' });
    others.add(root);
  }
  g.add(others);

  // ───────────── 힘 화살표 ─────────────
  const arrow = (color: number, len: number, r: number): THREE.Group => {
    const mat = glow(color, 0.35);
    const shaft = lathe(rodProfile(r, r * 3.2, len, 0, 0.004), 20);
    const head = lathe([[0, 0], [r * 2.6, r * 3.6], [0, r * 3.6]], 24);
    const a = new THREE.Group();
    const m = mesh(merge([shaft, head]), mat);
    m.castShadow = false;
    a.add(m);
    setMM(a, { kind: 'arrow' });
    return a; // 끝이 원점, 몸통은 +y
  };
  const pushArrow = named(arrow(PURPLE, 0.3, 0.025), 'pushArrow');
  g.add(pushArrow);
  const backArrow = named(arrow(GREEN, 0.14, 0.02), 'backArrow');
  backArrow.rotation.z = Math.PI; // 끝이 위
  g.add(backArrow);

  // ───────────── 지시선 끝 ─────────────
  const tCap = addTip('t_cap', F.cap, -0.3, CAP_T, -0.3);
  const tDeck = addTip('t_deck', deck, -0.7, 0.45, 1.682);
  const tArm = addTip('t_arm', F.armB, -0.19, 0.012, 0.252);
  const tPivot = addTip('t_pivot', F.pinMid, 0, 0, 0.352);
  const tDome = addTip('t_dome', F.domeG, -0.04, 0.22, -0.09); // 높이는 그릴 때 돌기를 따라간다
  const tMem = addTip('t_mem', film1, 0.17, 0.262, 0.002);
  const tSlide = addTip('t_slide', F.armB, K.L / 2, 0, 0.394);
  const tFix = addTip('t_fix', F.armA, -K.L / 2, 0, 0.394);
  const tPlate = addTip('t_plate', plate, 0.1, 0.236, 0.2);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    x: number;
    y: number;
    z: number;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '글쇠', target: tCap, k: 1.1, x: -0.75, y: 0.9, z: -2.0 },
    { st: 0, text: '노트북 몸체', target: tDeck, k: 1.1, x: -1.0, y: 0.45, z: 2.1 },
    { st: 1, text: 'X받침', target: tArm, k: 0.4, x: -0.6, y: 0.66, z: 0.34 },
    { st: 1, text: '도는 핀', target: tPivot, k: 0.4, x: 0.6, y: 0.68, z: 0.34 },
    { st: 1, text: '고무 돌기', target: tDome, k: 0.4, x: -0.55, y: 0.22, z: 0.5 },
    { st: 1, text: '접점 막', target: tMem, k: 0.4, x: 0.34, y: 0.1, z: 0.6 },
    { st: 2, text: '미끄럼 돌기', target: tSlide, k: 0.34, x: 0.66, y: 0.6, z: 0.4 },
    { st: 2, text: '고정 핀', target: tFix, k: 0.34, x: -0.4, y: 0.68, z: 0.4 },
    { st: 2, text: '노트판', target: tPlate, k: 0.34, x: 0.66, y: 0.24, z: 0.62 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    w.add(leaderTo(sp, d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let keyV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    p: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curP = 0;
  let drawnP = -1;
  let dir = 0; // 1 내려감, −1 올라옴

  const apply = (): void => {
    let p: number;
    if (manual) {
      p = keyV / 100;
    } else if (blend === null) {
      p = K.press(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        p = K.press(tm);
      } else {
        p = K.press(tm) + (blend.p - K.press(tm)) * (1 - k);
      }
    }
    if (manual) {
      if (p - curP > 1e-4) dir = 1;
      else if (p - curP < -1e-4) dir = -1;
    } else {
      const c = K.mod(tm, K.T);
      dir = c < 1.2 ? 1 : c < 2 ? 0 : c < 3.2 ? -1 : 0;
    }
    curP = p;
    if (p !== drawnP) {
      drawnP = p;
      pose(F, p);
      setDimple(K.dimple(p));
      const on = K.touching(p);
      contact0.material = on ? matOn : matContact;
      contact1.material = on ? matOn : matContact;
    }
    // 손가락이 누르는 힘: 내려가는 동안과 누른 채. 고무 돌기가 밀어 올리는 힘: 올라오는 동안
    const rising = dir < 0 && p > 0.02;
    pushArrow.visible = !rising && p > 0.001;
    pushArrow.position.set(0.08, K.capUnder(p) + CAP_T + 0.012, 0.02);
    backArrow.visible = rising;
    backArrow.position.set(0.14, K.capUnder(p) - 0.004, 0.4);
    pushArrow.scale.y = stage === 0 ? 1.8 : stage === 2 ? 0.75 : 1;

    tDome.position.y = (K.domeTop(p) - K.MEM_TOP) * 0.72;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
    deck.visible = stage === 0;
    others.visible = stage === 0;
    const near = stage !== 0;
    for (const [m, big, small] of sheets) m.geometry = near ? small : big;
    stand.scale.set(near ? 0.4 : 1, 1, near ? 0.38 : 1);
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const p = curP;
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '내려온 깊이', value: `${K.depthMm(p).toFixed(1)}mm` });
    out.push({ label: '팔 각', value: `${K.tiltDeg(p).toFixed(1)}°` });
    out.push({ label: '팔 끝 이동', value: `${K.slideMm(p).toFixed(2)}mm` });
    out.push({ label: '접점', value: K.touching(p) ? '닿음' : '떨어짐' });
    const phase = manual
      ? p > 0.98
        ? '누른 채'
        : p < 0.02
          ? '쉼'
          : '멈춤'
      : c < 1.2
        ? '누르는 중'
        : c < 2
          ? '누른 채'
          : c < 3.2
            ? '올라오는 중'
            : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '글쇠를 누르면 X 받침이 접히며 글쇠가 곧게 내려와요.',
      '두 팔이 도는 핀을 중심으로 눕혀지며 글쇠를 내려요.',
      '한쪽 팔 끝이 홈을 미끄러져서 두 팔이 납작하게 누울 수 있어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '팔 각과 눌리는 깊이는 보기 쉽게 실물의 두 배쯤으로 크게 그렸어요. 실물은 작동 부분이 글쇠에 덮여 안 보여요.' });
    out.push({ label: '메모', value: '고무 돌기가 글쇠를 밀어 올리는 힘이에요.' });
    out.push({ label: '메모', value: '다 누르면 접점 막의 두 접점이 닿아 글자가 입력돼요. 막은 앞쪽 반을 잘라 보였어요.' });
    out.push({ label: '메모', value: '바깥 팔과 안쪽 팔, 두 틀이 가운데 핀으로 이어져 X 모양이 돼요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '글쇠를 누르면 X 받침이 접히며 글쇠가 곧게 내려와요.', view: { pos: [1.1, 5.55, 3.3], target: [0, 0.4, 0.08] } },
      { id: 'x', label: 'X 연결', hint: '두 팔이 도는 핀을 중심으로 눕혀지며 글쇠를 내려요.', view: { pos: [-0.4, 0.84, 1.78], target: [0, 0.5, 0] } },
      { id: 'slide', label: '홈 미끄럼', hint: '한쪽 팔 끝이 홈을 미끄러져서 두 팔이 납작하게 누울 수 있어요.', view: { pos: [0.55, 0.9, 1.6], target: [0.1, 0.53, 0.2] } }
    ],
    setStage,
    controls: [{ id: 'key', label: '글쇠', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '올림', values: { key: 0 } },
      { label: '반', values: { key: 50 } },
      { label: '누름', values: { key: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'key') return;
      manual = true;
      blend = null;
      keyV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { p: keyV / 100, t0: tm };
        manual = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: { pos: [1.1, 5.55, 3.3], target: [0, 0.4, 0.08] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
