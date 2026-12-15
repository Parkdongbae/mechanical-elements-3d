// 주베일 구역 모형: 재킷(강관 트러스 탑), 바지선 두 척, 예인선(선형 곡면), 크롤러 크레인·해상 크레인, 버스·사람, 말뚝 해머.
// 단위 1 = 1 m(실물). 방 안 모형은 group.scale 로 줄여 쓴다. 강관은 원기둥을 모두 합쳐 재질마다 메시 하나(그리기 호출 절약).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ───────── 강관 하나(두 점 사이 원기둥) ─────────

const UP = new THREE.Vector3(0, 1, 0);

export function tube(a: THREE.Vector3, b: THREE.Vector3, r: number, radial = 10, caps = false): THREE.BufferGeometry {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, radial, 1, !caps);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  g.applyQuaternion(q);
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** 여러 도형을 하나로(속성을 position·normal·uv 로 맞춤) */
export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const norm = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', n.getAttribute('position'));
    if (!n.getAttribute('normal')) n.computeVertexNormals();
    out.setAttribute('normal', n.getAttribute('normal'));
    const pos = n.getAttribute('position');
    out.setAttribute('uv', n.getAttribute('uv') ?? new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
    return out;
  });
  const m = mergeGeometries(norm, false)!;
  list.forEach((g) => g.dispose());
  norm.forEach((g) => g.dispose());
  return m;
}

/** 정점 색을 한 색으로 채운 도형 */
export function painted(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color);
  const count = n.getAttribute('position').count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) arr.set([c.r, c.g, c.b], i * 3);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', n.getAttribute('position'));
  if (!n.getAttribute('normal')) n.computeVertexNormals();
  out.setAttribute('normal', n.getAttribute('normal'));
  out.setAttribute('uv', n.getAttribute('uv') ?? new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  out.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return out;
}

/** 정점 색 도형 여러 개를 하나로 */
export function mergeColored(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const m = mergeGeometries(list, false)!;
  list.forEach((g) => g.dispose());
  return m;
}

// ───────── 재킷 ─────────

/** 재킷 치수(사실: 가로 18 m × 세로 20 m × 높이 36 m). 윗면 좁힘(다리 기울기)은 모형의 가정 */
export const JK = { w: 18, d: 20, h: 36, topW: 12, topD: 14, levels: [0, 8.5, 17.5, 27, 36], legR: 0.8, horR: 0.42, braceR: 0.36 };

/** 다리 꼭짓점(높이 y 에서): i = 0..3 (−x−z, +x−z, +x+z, −x+z) */
export function legPoint(i: number, y: number, out = new THREE.Vector3()): THREE.Vector3 {
  const k = y / JK.h;
  const hw = THREE.MathUtils.lerp(JK.w, JK.topW, k) / 2;
  const hd = THREE.MathUtils.lerp(JK.d, JK.topD, k) / 2;
  const sx = i === 0 || i === 3 ? -1 : 1;
  const sz = i < 2 ? -1 : 1;
  return out.set(sx * hw, y, sz * hd);
}

export interface JacketGeo {
  /** 다리 + 수평재 + 평면 대각(모양을 잡는 뼈대) */
  frame: THREE.BufferGeometry;
  /** 네 옆면의 X 대각재(빼 보기 체험) */
  braces: THREE.BufferGeometry;
  /** 이음매 고리(다리에 끼운 두꺼운 마디) */
  nodes: THREE.BufferGeometry;
}

/** 재킷 도형: 바닥 가운데가 원점, +y 위. 실물 m */
export function jacketGeo(radial = 10): JacketGeo {
  const frame: THREE.BufferGeometry[] = [];
  const braces: THREE.BufferGeometry[] = [];
  const nodes: THREE.BufferGeometry[] = [];
  const L = JK.levels;
  const p = (i: number, y: number): THREE.Vector3 => legPoint(i, y);
  // 다리 4개(위로 1.5 m 더 — 말뚝 머리)
  for (let i = 0; i < 4; i++) {
    const a = p(i, -0.8);
    const b = p(i, JK.h + 1.5);
    frame.push(tube(a, b, JK.legR, radial + 4, true));
  }
  // 층마다 수평재(네 변) + 평면 대각 두 개
  L.forEach((y, li) => {
    for (let i = 0; i < 4; i++) frame.push(tube(p(i, y), p((i + 1) % 4, y), JK.horR, radial));
    if (li > 0 && li < L.length - 1) {
      frame.push(tube(p(0, y), p(2, y), JK.braceR * 0.9, radial));
      frame.push(tube(p(1, y), p(3, y), JK.braceR * 0.9, radial));
    }
    if (li === 0) frame.push(tube(p(0, y), p(2, y), JK.braceR, radial));
    // 마디(이음매 캔)
    for (let i = 0; i < 4; i++) {
      const c = p(i, y);
      const g = new THREE.CylinderGeometry(JK.legR * 1.28, JK.legR * 1.28, 1.6, radial + 4);
      g.translate(c.x, c.y, c.z);
      nodes.push(g);
    }
  });
  // 옆면 X 대각재
  for (let li = 0; li < L.length - 1; li++) {
    const y0 = L[li]!;
    const y1 = L[li + 1]!;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      braces.push(tube(p(i, y0), p(j, y1), JK.braceR, radial));
      braces.push(tube(p(j, y0), p(i, y1), JK.braceR, radial));
    }
  }
  // 배 대는 쪽 보조 관(작은 부재)
  return { frame: merge(frame), braces: merge(braces), nodes: merge(nodes) };
}

/** 재킷 메시 묶음(재질은 바깥에서 준다) */
export function jacketMesh(geo: JacketGeo, steel: THREE.Material, node: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(geo.frame, steel);
  const braces = new THREE.Mesh(geo.braces, steel);
  const nodes = new THREE.Mesh(geo.nodes, node);
  frame.name = 'frame';
  braces.name = 'braces';
  nodes.name = 'nodes';
  g.add(frame, braces, nodes);
  return g;
}

/** 말뚝 4개(다리 기울기를 따라). 바닥 아래 깊이 below, 위로 above */
export function pileGeo(below: number, above: number, r = 0.55): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = legPoint(i, 0);
    const b = legPoint(i, JK.h);
    const dir = new THREE.Vector3().subVectors(b, a).normalize();
    const lo = a.clone().addScaledVector(dir, -below / dir.y);
    const hi = a.clone().addScaledVector(dir, above / dir.y);
    list.push(tube(lo, hi, r, 10, true));
  }
  return merge(list);
}

/** 다리 i 의 축(바닥점, 위 방향 단위 벡터) */
export function legAxis(i: number): { base: THREE.Vector3; dir: THREE.Vector3 } {
  const a = legPoint(i, 0);
  const b = legPoint(i, JK.h);
  return { base: a, dir: b.sub(a).normalize() };
}

// ───────── 배 선체 ─────────

/** 바지선(앞뒤가 비스듬히 들린 네모 배): 길이 x, 폭 z, 바닥 y=0, 갑판 y=depth. 정점 색으로 흘수선 아래 붉은색·위 검은색·갑판 회색 */
export function bargeGeo(len: number, beam: number, depth: number, draft: number): THREE.BufferGeometry {
  const rake = depth * 1.6;
  const bev = Math.min(0.9, depth * 0.15);
  const s = new THREE.Shape();
  const hl = len / 2 - bev;
  const d = depth - bev * 2;
  s.moveTo(-hl + rake, 0);
  s.lineTo(hl - rake, 0);
  s.quadraticCurveTo(hl - rake * 0.35, 0, hl, d * 0.62);
  s.lineTo(hl, d);
  s.lineTo(-hl, d);
  s.lineTo(-hl, d * 0.62);
  s.quadraticCurveTo(-hl + rake * 0.35, 0, -hl + rake, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: beam - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, bev, -(beam - bev * 2) / 2);
  const ni = g.index ? g.toNonIndexed() : g;
  if (ni !== g) g.dispose();
  ni.computeVertexNormals();
  const pos = ni.getAttribute('position');
  const nor = ni.getAttribute('normal');
  const col = new Float32Array(pos.count * 3);
  const red = new THREE.Color(0x7a2a22);
  const dark = new THREE.Color(0x23272d);
  const deck = new THREE.Color(0x6d6a63);
  const stripe = new THREE.Color(0xd8d2c4);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const ny = nor.getY(i);
    let c = y < draft ? red : dark;
    if (ny > 0.8 && y > depth - 0.2) c = deck;
    else if (Math.abs(y - draft - 0.35) < 0.3 && ny < 0.5) c = stripe;
    col.set([c.r, c.g, c.b], i * 3);
  }
  ni.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return ni;
}

/**
 * 예인선 선체(선형 곡면): 단면 곡선을 길이 방향으로 이어 만든다. +x 가 뱃머리, 바닥 y=0, 갑판 y≈depth.
 * 정점 색: 흘수선 아래 붉은색, 위 짙은 파랑, 갑판 회갈색.
 */
export function tugHullGeo(len = 30, beam = 10, depth = 4.6, draft = 3.2): THREE.BufferGeometry {
  const NU = 36;
  const NH = 12;
  const pos: number[] = [];
  const idx: number[] = [];
  // 평면 모양(반폭 비율) u: 0 고물 → 1 이물
  const plan = (u: number): number => {
    if (u > 0.55) {
      const k = (u - 0.55) / 0.45;
      return Math.sqrt(Math.max(0, 1 - k * k * k * 0.98)) * (1 - 0.12 * k);
    }
    if (u < 0.12) return 0.82 + 0.18 * Math.sin((u / 0.12) * Math.PI * 0.5);
    return 1;
  };
  // 용골 높이(이물·고물에서 들림)
  const keel = (u: number): number => {
    if (u > 0.78) return Math.pow((u - 0.78) / 0.22, 2) * depth * 0.55;
    if (u < 0.18) return Math.pow((0.18 - u) / 0.18, 1.6) * draft * 0.65;
    return 0;
  };
  // 갑판 높이(이물로 갈수록 올라감)
  const sheer = (u: number): number => depth + Math.pow(Math.max(0, u - 0.45) / 0.55, 2) * 1.6;
  const ring = (u: number, side: number): void => {
    const x = (u - 0.5) * len;
    const k0 = keel(u);
    const top = sheer(u);
    const hb = (beam / 2) * plan(u);
    for (let j = 0; j <= NH; j++) {
      const h = j / NH;
      const y = k0 + (top - k0) * h;
      // 단면: 둥근 빌지(아래쪽이 좁아짐), 이물 쪽은 V 자
      const vee = THREE.MathUtils.smoothstep(u, 0.55, 1);
      const sec = Math.pow(h, 0.32 + vee * 0.5);
      const flare = 1 + 0.06 * h * vee;
      pos.push(x, y, side * hb * sec * flare);
    }
  };
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NU; i++) ring(i / NU, side);
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NH; j++) {
        const a = base + i * (NH + 1) + j;
        const b = a + NH + 1;
        if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1);
        else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
  }
  // 갑판(양쪽 윗선을 잇는 띠)과 고물(트랜섬)
  const half = (NU + 1) * (NH + 1);
  for (let i = 0; i < NU; i++) {
    const a = i * (NH + 1) + NH;
    const b = a + NH + 1;
    const c = half + a;
    const d = half + b;
    idx.push(a, c, b, b, c, d);
  }
  for (let j = 0; j < NH; j++) {
    const a = j;
    const b = half + j;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const ni = g.toNonIndexed();
  g.dispose();
  ni.computeVertexNormals();
  const P = ni.getAttribute('position');
  const N = ni.getAttribute('normal');
  const col = new Float32Array(P.count * 3);
  const red = new THREE.Color(0x8a2c22);
  const blue = new THREE.Color(0x1f3c63);
  const deck = new THREE.Color(0x8b7d6b);
  const band = new THREE.Color(0xe9e4da);
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i);
    let c = y < draft ? red : blue;
    if (N.getY(i) > 0.85) c = deck;
    else if (y > draft && y < draft + 0.35) c = band;
    col.set([c.r, c.g, c.b], i * 3);
  }
  ni.setAttribute('color', new THREE.BufferAttribute(col, 3));
  ni.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(P.count * 2), 2));
  return ni;
}

/** 예인선 전체(정점 색 한 메시 + 유리창 한 메시). +x 뱃머리, 바닥 y=0. 끄는 줄 고리 자리 towPoint */
export function tugModel(): { group: THREE.Group; towPoint: THREE.Vector3; length: number } {
  const L = 30;
  const parts: THREE.BufferGeometry[] = [tugHullGeo(L, 10, 4.6, 3.2)];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, bev = 0): void => {
    const g = bev > 0 ? roundedBox(w, h, d, bev) : new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    parts.push(painted(g, c));
  };
  // 갑판실 두 층 + 조타실
  box(11, 2.6, 7.4, 3.5, 4.6 + 1.3, 0, 0xe8e6e0, 0.25);
  box(8, 2.4, 6.6, 4.5, 4.6 + 2.6 + 1.2, 0, 0xeeece6, 0.25);
  box(5.6, 2.2, 7.6, 5.2, 4.6 + 5 + 1.1, 0, 0xf2f0ea, 0.2);
  // 굴뚝 두 개
  for (const z of [-2.2, 2.2]) {
    const f = new THREE.CylinderGeometry(0.6, 0.75, 4.2, 14);
    f.translate(0.2, 4.6 + 2.6 + 2.1, z);
    parts.push(painted(f, 0xd9a521));
    const cap = new THREE.CylinderGeometry(0.62, 0.62, 0.6, 14);
    cap.translate(0.2, 4.6 + 2.6 + 4.5, z);
    parts.push(painted(cap, 0x1b1d21));
  }
  // 돛대
  const mast = new THREE.CylinderGeometry(0.18, 0.22, 6, 8);
  mast.translate(5.8, 4.6 + 7.2 + 3, 0);
  parts.push(painted(mast, 0xdedcd6));
  const yard = new THREE.CylinderGeometry(0.1, 0.1, 4, 6);
  yard.rotateX(Math.PI / 2);
  yard.translate(5.8, 4.6 + 7.2 + 4.6, 0);
  parts.push(painted(yard, 0xdedcd6));
  // 예인 윈치(고물 갑판)
  const drum = new THREE.CylinderGeometry(1.1, 1.1, 3.6, 18);
  drum.rotateX(Math.PI / 2);
  drum.translate(-6.5, 4.6 + 1.2, 0);
  parts.push(painted(drum, 0x2f3740));
  for (const z of [-2, 2]) {
    const disc = new THREE.CylinderGeometry(1.5, 1.5, 0.25, 18);
    disc.rotateX(Math.PI / 2);
    disc.translate(-6.5, 4.6 + 1.2, z);
    parts.push(painted(disc, 0xd9a521));
  }
  // 고물 끝 예인 기둥(H 비트)
  box(0.6, 1.8, 3.6, -11.6, 4.6 + 0.9, 0, 0xd9a521);
  // 뱃전 방현재(검은 고무 띠) — 윗선을 따라 굵은 관
  const fend: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = 0.02 + (i / 24) * 0.9;
    const x = (u - 0.5) * L;
    const hb = 5 * (u > 0.55 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.55) / 0.45, 3) * 0.98)) * (1 - 0.12 * ((u - 0.55) / 0.45)) : 1);
    fend.push(new THREE.Vector3(x, 4.2 + Math.pow(Math.max(0, u - 0.45) / 0.55, 2) * 1.4, hb + 0.25));
  }
  for (const side of [1, -1]) {
    const pts = fend.map((v) => new THREE.Vector3(v.x, v.y, v.z * side));
    parts.push(painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.45, 8, false), 0x15161a));
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(mergeColored(parts.map((p) => (p.index ? p.toNonIndexed() : p))), mat));
  // 조타실 유리창 띠
  const glass = new THREE.MeshStandardMaterial({ color: 0x101c2a, roughness: 0.1, metalness: 0.6 });
  const win = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.9, 7.7), glass);
  win.position.set(5.2, 4.6 + 5 + 1.35, 0);
  group.add(win);
  return { group, towPoint: new THREE.Vector3(-11.6, 4.6 + 1.2, 0), length: L };
}

/** 모서리가 둥근 상자 */
export function roundedBox(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const x = w / 2 - r;
  const y = h / 2 - r;
  s.moveTo(-x, -h / 2);
  s.lineTo(x, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -y);
  s.lineTo(w / 2, y);
  s.quadraticCurveTo(w / 2, h / 2, x, h / 2);
  s.lineTo(-x, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, y);
  s.lineTo(-w / 2, -y);
  s.quadraticCurveTo(-w / 2, -h / 2, -x, -h / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelSize: r * 0.6, bevelThickness: r, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -(d - r * 2) / 2);
  return g;
}

/** 바지선 두 척을 이은 배: 큰 배(뒤, −x)와 작은 배(앞, +x). 갑판 높이 deckY, 원점 = 두 배를 합친 가운데 흘수선 */
export const BARGE = { bigLen: 64, smallLen: 30, gap: 1.2, beam: 30, depth: 6.5, draft: 3.2 };

export function bargePair(): { group: THREE.Group; deckY: number; len: number; bigCx: number; smallCx: number } {
  const B = BARGE;
  const total = B.bigLen + B.gap + B.smallLen;
  const bigCx = -total / 2 + B.bigLen / 2;
  const smallCx = total / 2 - B.smallLen / 2;
  const big = bargeGeo(B.bigLen, B.beam, B.depth, B.draft);
  big.translate(bigCx, -B.draft, 0);
  const small = bargeGeo(B.smallLen, B.beam, B.depth, B.draft);
  small.translate(smallCx, -B.draft, 0);
  const parts: THREE.BufferGeometry[] = [big, small];
  const deckY = B.depth - B.draft;
  // 잇는 보(두 배 사이 갑판 위 연결 빔 3개)
  const jx = -total / 2 + B.bigLen + B.gap / 2;
  for (const z of [-11, 0, 11]) {
    const g = new THREE.BoxGeometry(B.gap + 5, 1.2, 1.4);
    g.translate(jx, deckY + 0.6, z);
    parts.push(painted(g, 0xd9a521));
  }
  // 갑판 위 받침목(재킷을 얹는 긴 받침 두 줄)
  for (const z of [-7, 7]) {
    const g = new THREE.BoxGeometry(total - 14, 0.9, 1.6);
    g.translate(0, deckY + 0.45, z);
    parts.push(painted(g, 0x9a7a52));
  }
  // 갑판 가장자리 난간 기둥(작은 기둥)
  for (let x = -total / 2 + 4; x < total / 2 - 3; x += 6)
    for (const z of [-B.beam / 2 + 0.6, B.beam / 2 - 0.6]) {
      const g = new THREE.BoxGeometry(0.3, 1.1, 0.3);
      g.translate(x, deckY + 0.55, z);
      parts.push(painted(g, 0xd9a521));
    }
  const geos = parts.map((p) => (p.getAttribute('uv') ? p : withUv(p)));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.12 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(mergeColored(geos.map((g) => (g.index ? g.toNonIndexed() : g))), mat));
  return { group, deckY: deckY + 0.9, len: total, bigCx, smallCx };
}

function withUv(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
  return g;
}

// ───────── 크레인 ─────────

/**
 * 격자 붐(트러스): +x 방향 길이 L. 네 모서리 주관 + 네 면 지그재그 사재. 밑동과 끝은 가늘게.
 */
export function latticeBoomGeo(L: number, w: number, chordR: number, laceR: number, panels: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  const half = (x: number): number => {
    const k = x / L;
    if (k < 0.12) return (w / 2) * (0.45 + 0.55 * (k / 0.12));
    if (k > 0.85) return (w / 2) * (1 - 0.55 * ((k - 0.85) / 0.15));
    return w / 2;
  };
  const corner = (x: number, c: number): THREE.Vector3 => {
    const h = half(x);
    const sy = c === 0 || c === 1 ? -1 : 1;
    const sz = c === 0 || c === 3 ? -1 : 1;
    return new THREE.Vector3(x, sy * h, sz * h);
  };
  const xs: number[] = [];
  for (let i = 0; i <= panels; i++) xs.push((i / panels) * L);
  for (let c = 0; c < 4; c++)
    for (let i = 0; i < panels; i++) list.push(tube(corner(xs[i]!, c), corner(xs[i + 1]!, c), chordR, 6));
  for (let i = 0; i < panels; i++)
    for (let c = 0; c < 4; c++) {
      const n = (c + 1) % 4;
      const a = i % 2 === 0 ? corner(xs[i]!, c) : corner(xs[i]!, n);
      const b = i % 2 === 0 ? corner(xs[i + 1]!, n) : corner(xs[i + 1]!, c);
      list.push(tube(a, b, laceR, 5));
    }
  // 끝 도르래
  const sheave = new THREE.CylinderGeometry(w * 0.32, w * 0.32, w * 0.5, 16);
  sheave.rotateX(Math.PI / 2);
  sheave.translate(L, 0, 0);
  list.push(sheave);
  return merge(list);
}

export interface CraneRig {
  group: THREE.Group;
  /** 위 몸체(돈다) */
  upper: THREE.Group;
  /** 붐(들어 올림 각) — upper 안, 붐 밑동이 원점 */
  boom: THREE.Group;
  boomLen: number;
  /** 붐 밑동 자리(upper 좌표) */
  pivot: THREE.Vector3;
  /** 줄(끝 → 갈고리) */
  line: THREE.Mesh;
  hook: THREE.Group;
  /** 붐 끝을 world 점 tip 위로 향하게(돌림·들어 올림)하고, 갈고리를 hookPos 에 */
  aim(hookPos: THREE.Vector3): void;
}

/** 크롤러 크레인(무한궤도 + 돌아가는 몸체 + 격자 붐). 원점 = 바닥 가운데 */
export function crawlerCrane(boomLen = 82): CraneRig {
  const group = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xe0a51e, roughness: 0.5, metalness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.8, metalness: 0.3 });
  const parts: THREE.BufferGeometry[] = [];
  for (const z of [-4.2, 4.2]) {
    const tr = roundedBox(12, 2.2, 2, 0.9);
    tr.translate(0, 1.1, z);
    parts.push(tr);
  }
  const car = new THREE.BoxGeometry(6, 1.2, 7);
  car.translate(0, 2.4, 0);
  parts.push(car);
  group.add(new THREE.Mesh(merge(parts), dark));
  const upper = new THREE.Group();
  upper.position.y = 3;
  group.add(upper);
  const up: THREE.BufferGeometry[] = [];
  const house = roundedBox(10, 3.6, 6, 0.4);
  house.translate(-2, 1.8, 0);
  up.push(house);
  const cab = roundedBox(2.6, 2.8, 2.2, 0.3);
  cab.translate(2.8, 1.6, -3.2);
  up.push(cab);
  const gantry1 = tube(new THREE.Vector3(-5, 3.6, -2), new THREE.Vector3(-3.5, 9, -2), 0.25);
  const gantry2 = tube(new THREE.Vector3(-5, 3.6, 2), new THREE.Vector3(-3.5, 9, 2), 0.25);
  up.push(gantry1, gantry2);
  upper.add(new THREE.Mesh(merge(up), yellow));
  const cw = new THREE.Mesh(roundedBox(2.6, 3.4, 6.4, 0.3), dark);
  cw.position.set(-7.6, 1.8, 0);
  upper.add(cw);
  const pivot = new THREE.Vector3(2.5, 2.4, 0);
  const boom = new THREE.Group();
  boom.position.copy(pivot);
  upper.add(boom);
  const boomMesh = new THREE.Mesh(latticeBoomGeo(boomLen, 2.2, 0.16, 0.08, 26), yellow);
  boom.add(boomMesh);
  // 붐 받침 줄(갠트리 끝 → 붐 끝) — 붐 각에 따라 다시 그린다
  const lineMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.6, metalness: 0.6 });
  const pendant = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 5, 1, true), lineMat);
  upper.add(pendant);
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 5, 1, true), lineMat);
  group.add(line);
  const hook = new THREE.Group();
  const block = new THREE.Mesh(roundedBox(1.4, 2.2, 1.0, 0.3), yellow);
  block.position.y = 1.1;
  const hk = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.18, 8, 16, Math.PI * 1.4), dark);
  hk.rotation.z = -Math.PI * 0.2;
  hk.position.y = -0.4;
  hook.add(block, hk);
  group.add(hook);
  const tmp = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const gTop = new THREE.Vector3(-3.5, 9, 0);
  const setTube = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void => {
    const d = tmp.subVectors(b, a);
    const len = d.length();
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(UP, d.normalize());
    m.scale.set(1, len, 1);
  };
  const rig: CraneRig = {
    group,
    upper,
    boom,
    boomLen,
    pivot,
    line,
    hook,
    aim(hookPos: THREE.Vector3): void {
      // group 좌표로
      group.updateMatrixWorld(true);
      const local = group.worldToLocal(hookPos.clone());
      const yaw = Math.atan2(-(local.z - 0), local.x - 0);
      upper.rotation.y = yaw;
      const px = pivot.x;
      const horiz = Math.max(4, Math.hypot(local.x, local.z) - px);
      const ang = Math.acos(THREE.MathUtils.clamp(horiz / boomLen, 0.05, 0.98));
      boom.rotation.z = ang;
      upper.updateMatrixWorld(true);
      tip.set(boomLen, -0.6, 0);
      boom.localToWorld(tip);
      const tipL = group.worldToLocal(tip.clone());
      // 갈고리(줄 끝)
      hook.position.copy(local);
      setTube(line, tipL, local.clone().add(new THREE.Vector3(0, 2.2, 0)));
      // 받침 줄: upper 좌표
      const tipU = upper.worldToLocal(tip.clone());
      setTube(pendant, gTop, tipU);
    }
  };
  return rig;
}

// ───────── 해상 크레인(바지선 + 격자 붐) ─────────

export function floatingCrane(): { group: THREE.Group; boom: THREE.Group; boomLen: number; pivot: THREE.Vector3; line: THREE.Mesh; deckY: number } {
  const group = new THREE.Group();
  const hull = new THREE.Mesh(bargeGeo(70, 32, 7, 3.4), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.12 }));
  hull.position.y = -3.4;
  group.add(hull);
  const deckY = 7 - 3.4;
  const yellow = new THREE.MeshStandardMaterial({ color: 0xe0a51e, roughness: 0.5, metalness: 0.2 });
  const white = new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.6, metalness: 0.1 });
  const house = new THREE.Mesh(roundedBox(18, 7, 22, 0.6), white);
  house.position.set(-20, deckY + 3.5, 0);
  group.add(house);
  const aframe: THREE.BufferGeometry[] = [];
  for (const z of [-7, 7]) {
    aframe.push(tube(new THREE.Vector3(10, deckY, z), new THREE.Vector3(2, deckY + 34, z * 0.5), 0.7));
    aframe.push(tube(new THREE.Vector3(-8, deckY, z), new THREE.Vector3(2, deckY + 34, z * 0.5), 0.7));
  }
  group.add(new THREE.Mesh(merge(aframe), yellow));
  const pivot = new THREE.Vector3(26, deckY + 3, 0);
  const boom = new THREE.Group();
  boom.position.copy(pivot);
  group.add(boom);
  const boomLen = 84;
  boom.add(new THREE.Mesh(latticeBoomGeo(boomLen, 5, 0.32, 0.15, 22), yellow));
  const base = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 16), yellow);
  base.position.set(26, deckY + 1.5, 0);
  group.add(base);
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1, 6, 1, true), new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.6, metalness: 0.6 }));
  group.add(line);
  return { group, boom, boomLen, pivot, line, deckY };
}

/** 두 점 사이에 단위 원기둥 메시(높이 1)를 놓는다 */
export function stretch(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3): void {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.001, d.length());
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  m.scale.set(1, len, 1);
}

// ───────── 크기 비교: 버스·사람 ─────────

/** 버스(길이 12 m 안팎, 실물 m). 원점 = 바닥 가운데, +x 앞 */
export function busGeo(): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  const body = roundedBox(11.6, 2.9, 2.5, 0.35);
  body.translate(0, 0.45 + 1.45, 0);
  list.push(painted(body, 0x2f7fd0));
  const win = new THREE.BoxGeometry(10.4, 1.0, 2.54);
  win.translate(-0.2, 2.45, 0);
  list.push(painted(win, 0x16222e));
  const front = new THREE.BoxGeometry(0.1, 1.5, 2.2);
  front.translate(5.81, 2.2, 0);
  list.push(painted(front, 0x16222e));
  for (const x of [-3.6, 3.8])
    for (const z of [-1.12, 1.12]) {
      const w = new THREE.CylinderGeometry(0.5, 0.5, 0.32, 14);
      w.rotateX(Math.PI / 2);
      w.translate(x, 0.5, z);
      list.push(painted(w, 0x141414));
    }
  return mergeColored(list.map((g) => (g.index ? g.toNonIndexed() : g)));
}

/** 사람(키 1.7 m). 원점 = 발 */
export function personGeo(color = 0xe0553a): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  const legs = new THREE.CapsuleGeometry(0.16, 0.7, 4, 8);
  legs.translate(0, 0.5, 0);
  list.push(painted(legs, 0x2c3440));
  const body = new THREE.CapsuleGeometry(0.22, 0.45, 4, 10);
  body.translate(0, 1.15, 0);
  list.push(painted(body, color));
  const head = new THREE.SphereGeometry(0.13, 12, 10);
  head.translate(0, 1.57, 0);
  list.push(painted(head, 0xe8c4a0));
  return mergeColored(list.map((g) => (g.index ? g.toNonIndexed() : g)));
}

// ───────── 말뚝 해머 ─────────

export function hammerModel(): THREE.Group {
  const g = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xe0a51e, roughness: 0.5, metalness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.55, metalness: 0.5 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 7, 18), yellow);
  body.position.y = 4.2;
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.2, 18), dark);
  sleeve.position.y = 0.3;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 0.8, 18), dark);
  top.position.y = 8.1;
  g.add(body, sleeve, top);
  return g;
}

// ───────── 줄지어 선 부두 바닥판 ─────────

export function deckSlabGeo(w: number, d: number, t: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  const slab = roundedBox(w, t, d, 0.2);
  slab.translate(0, t / 2, 0);
  list.push(painted(slab, 0xb9b4aa));
  // 배 대는 쪽 방현재·계선주
  for (let x = -w / 2 + 3; x < w / 2; x += 7) {
    const f = new THREE.BoxGeometry(1.2, t * 0.9, 0.5);
    f.translate(x, t * 0.45, d / 2 + 0.3);
    list.push(painted(f, 0x15161a));
    const b = new THREE.CylinderGeometry(0.35, 0.45, 0.8, 10);
    b.translate(x + 3.5, t + 0.4, d / 2 - 1);
    list.push(painted(b, 0x2a2d33));
  }
  const line = new THREE.BoxGeometry(w - 0.4, 0.03, 0.3);
  line.translate(0, t + 0.015, d / 2 - 2.2);
  list.push(painted(line, 0xe9c22e));
  return mergeColored(list.map((g) => (g.index ? g.toNonIndexed() : g)));
}
