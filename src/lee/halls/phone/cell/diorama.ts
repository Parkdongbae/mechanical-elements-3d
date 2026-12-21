// phone-handover 받침 위 모형(체험 입구): 줄인 도시와 산, 기지국 셋과 산 너머 작은 기지국, 겹치는 셀 원판,
// 길을 따라 가는 전화(빛 점) — 셀 경계를 지나면 이어진 기지국이 바뀐다(통화 넘김). 흐름 선: 내 전화 → 기지국 → 교환국 → 상대 기지국 → 상대 전화.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { towerGeo } from './tower';
import { HUES } from './hud';
import { tagSheet, canvasTex } from '../common';
import { CELL } from '../data';

const R = 1.42;

interface Mini {
  x: number;
  z: number;
  r: number;
  small?: boolean;
}

/** 모형 속 기지국(받침 좌표) */
const TOWERS: Mini[] = [
  { x: -0.78, z: 0.28, r: 0.56 },
  { x: -0.05, z: -0.22, r: 0.56 },
  { x: 0.05, z: 0.62, r: 0.5 },
  { x: 1.0, z: -0.05, r: 0.36, small: true }
];
const EXCH: [number, number] = [-0.45, -0.55];
const PARTNER: [number, number] = [-1.0, -0.42];
/** 전화가 지나는 길(서 → 동) */
const ROUTE: [number, number][] = [
  [-1.15, 0.42],
  [-0.4, 0.42],
  [-0.4, 0.05],
  [0.45, 0.05],
  [0.55, 0.3]
];

function mountainH(x: number, z: number): number {
  const d = x - 0.62;
  return Math.max(0, 0.32 * Math.exp(-(d * d) / 0.012) * (0.75 + 0.25 * Math.cos(z * 3.1)));
}

export interface Diorama {
  group: THREE.Group;
  update(dt: number, t: number): void;
}

export function buildDiorama(): Diorama {
  const g = new THREE.Group();
  // 땅 원판(도시·풀·마을, 산 뒤 그늘 무늬)
  const tex = canvasTex(1024, 1024, (c) => {
    const P = (v: number): number => ((v + R) / (2 * R)) * 1024;
    c.fillStyle = '#7fa063';
    c.fillRect(0, 0, 1024, 1024);
    c.fillStyle = '#b9bec2';
    c.fillRect(P(-1.3), P(-0.95), P(0.45) - P(-1.3), P(0.95) - P(-0.95));
    c.strokeStyle = '#3d4248';
    c.lineWidth = 16;
    c.lineCap = 'round';
    for (const z of [-0.6, 0.05, 0.42, 0.8]) {
      c.beginPath();
      c.moveTo(P(-1.3), P(z));
      c.lineTo(P(0.45), P(z));
      c.stroke();
    }
    for (const x of [-1.0, -0.4, 0.2]) {
      c.beginPath();
      c.moveTo(P(x), P(-0.95));
      c.lineTo(P(x), P(0.95));
      c.stroke();
    }
    // 큰길(산 넘어)
    c.beginPath();
    c.moveTo(P(0.45), P(0.05));
    c.lineTo(P(0.75), P(-0.02));
    c.lineTo(P(1.25), P(-0.05));
    c.stroke();
    // 산 뒤 그늘(줄무늬)
    c.save();
    c.beginPath();
    c.rect(P(0.72), P(-0.9), P(1.32) - P(0.72), P(0.9) - P(-0.9));
    c.clip();
    c.strokeStyle = 'rgba(50,58,70,0.45)';
    c.lineWidth = 10;
    for (let k = -1024; k < 2048; k += 34) {
      c.beginPath();
      c.moveTo(k, 0);
      c.lineTo(k + 1024, 1024);
      c.stroke();
    }
    c.restore();
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(R, 72), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.004;
  g.add(ground);

  // 산(높이 지도 판)
  const mg = new THREE.PlaneGeometry(0.62, 1.9, 40, 60);
  mg.rotateX(-Math.PI / 2);
  mg.translate(0.62, 0, 0);
  const mp = mg.getAttribute('position');
  const mc = new Float32Array(mp.count * 3);
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i);
    const z = mp.getZ(i);
    const edge = Math.max(0, 1 - Math.max(0, Math.hypot(x, z) - (R - 0.12)) * 10);
    const h = mountainH(x, z) * (Math.hypot(x, z) < R - 0.05 ? 1 : 0) * edge;
    mp.setY(i, h + 0.006);
    const k = Math.min(1, h / 0.3);
    mc[i * 3] = 0.27 + 0.25 * k;
    mc[i * 3 + 1] = 0.4 + 0.07 * k;
    mc[i * 3 + 2] = 0.24 + 0.16 * k;
  }
  mg.setAttribute('color', new THREE.BufferAttribute(mc, 3));
  mg.computeVertexNormals();
  g.add(new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })));

  // 건물(한 도형, 색 꼭짓점)
  const bl: THREE.BufferGeometry[] = [];
  let seed = 3;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let bx = -1.24; bx < 0.42; bx += 0.105)
    for (let bz = -0.9; bz < 0.92; bz += 0.105) {
      const nearRoad = [-0.6, 0.05, 0.42, 0.8].some((z) => Math.abs(bz - z) < 0.05) || [-1.0, -0.4, 0.2].some((x) => Math.abs(bx - x) < 0.05);
      if (nearRoad || Math.hypot(bx, bz) > R - 0.1 || rnd() < 0.15) continue;
      if (Math.hypot(bx - EXCH[0], bz - EXCH[1]) < 0.1) continue;
      if (TOWERS.some((t) => Math.hypot(bx - t.x, bz - t.z) < 0.08)) continue;
      const h = 0.03 + rnd() * 0.06 + Math.exp(-((bx + 0.4) ** 2) * 4 - bz * bz * 3) * rnd() * 0.12;
      const b = new THREE.BoxGeometry(0.07, h, 0.07).translate(bx, h / 2 + 0.006, bz).toNonIndexed();
      const v = 0.72 + rnd() * 0.2;
      const col = new Float32Array(b.getAttribute('position').count * 3).fill(v);
      b.setAttribute('color', new THREE.BufferAttribute(col, 3));
      bl.push(b);
    }
  // 교환국(흰 건물 + 청록 지붕)
  {
    const b = new THREE.BoxGeometry(0.16, 0.1, 0.12).translate(EXCH[0], 0.056, EXCH[1]).toNonIndexed();
    const col = new Float32Array(b.getAttribute('position').count * 3);
    for (let i = 0; i < col.length / 3; i++) {
      const top = i >= 8 && i < 12;
      col[i * 3] = top ? 0.1 : 0.95;
      col[i * 3 + 1] = top ? 0.72 : 0.96;
      col[i * 3 + 2] = top ? 0.66 : 0.97;
    }
    b.setAttribute('color', new THREE.BufferAttribute(col, 3));
    bl.push(b);
  }
  // 마을 집(산 너머)
  for (const [hx, hz] of [
    [1.0, 0.3],
    [1.12, 0.12],
    [0.95, -0.35],
    [1.15, -0.25],
    [1.05, 0.55]
  ] as [number, number][]) {
    const b = new THREE.BoxGeometry(0.06, 0.035, 0.05).translate(hx, 0.024, hz).toNonIndexed();
    const col = new Float32Array(b.getAttribute('position').count * 3);
    for (let i = 0; i < col.length / 3; i++) {
      col[i * 3] = 0.94;
      col[i * 3 + 1] = 0.88;
      col[i * 3 + 2] = 0.8;
    }
    b.setAttribute('color', new THREE.BufferAttribute(col, 3));
    bl.push(b);
  }
  for (const b of bl) b.deleteAttribute('uv');
  g.add(new THREE.Mesh(mergeGeometries(bl)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })));

  // 기지국 모형(재질 둘로 합침)
  const steelL: THREE.BufferGeometry[] = [];
  const whiteL: THREE.BufferGeometry[] = [];
  for (const t of TOWERS) {
    const tg = towerGeo(t.small ? 0.16 : 0.3, 'low');
    const s = tg.steel.clone().translate(t.x, 0.006, t.z);
    const w = tg.white.clone().translate(t.x, 0.006, t.z);
    const d = tg.dark.clone().translate(t.x, 0.006, t.z);
    steelL.push(s, d);
    whiteL.push(w);
  }
  g.add(new THREE.Mesh(mergeGeometries(steelL)!, new THREE.MeshStandardMaterial({ color: 0xb5bec8, roughness: 0.4, metalness: 0.6 })));
  g.add(new THREE.Mesh(mergeGeometries(whiteL)!, new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.5 })));

  // 셀 원판(겹치게) — 색 꼭짓점 한 도형, 반투명
  const discs: THREE.BufferGeometry[] = [];
  TOWERS.forEach((t, i) => {
    const d = new THREE.RingGeometry(0, t.r, 48).rotateX(-Math.PI / 2).translate(t.x, 0.02 + i * 0.002, t.z);
    const c = new THREE.Color(HUES[i % HUES.length]!);
    const col = new Float32Array(d.getAttribute('position').count * 3);
    for (let k = 0; k < col.length / 3; k++) {
      col[k * 3] = c.r;
      col[k * 3 + 1] = c.g;
      col[k * 3 + 2] = c.b;
    }
    d.setAttribute('color', new THREE.BufferAttribute(col, 3));
    discs.push(d);
    // 테두리
    const e = new THREE.RingGeometry(t.r - 0.012, t.r, 64).rotateX(-Math.PI / 2).translate(t.x, 0.03 + i * 0.002, t.z);
    const ec = new Float32Array(e.getAttribute('position').count * 3);
    for (let k = 0; k < ec.length / 3; k++) {
      ec[k * 3] = c.r;
      ec[k * 3 + 1] = c.g;
      ec[k * 3 + 2] = c.b;
    }
    e.setAttribute('color', new THREE.BufferAttribute(ec, 3));
    discs.push(e);
  });
  const discMesh = new THREE.Mesh(mergeGeometries(discs)!, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false }));
  discMesh.renderOrder = 3;
  // 산을 넘지 못하게: 큰 셀 원판은 산 앞까지만 보이도록 높이 차로 가린다(산이 원판보다 높다)
  g.add(discMesh);

  // 움직이는 전화 + 이어진 기지국 선 + 흐름 선(교환국 거쳐 상대 전화까지)
  const phone = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), new THREE.MeshBasicMaterial({ color: 0x7dffb0, toneMapped: false }));
  g.add(phone);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
  lineGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ vertexColors: true, toneMapped: false }));
  line.frustumCulled = false;
  g.add(line);
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 12);
  dots.frustumCulled = false;
  g.add(dots);

  // 이름표(한 장)
  const M = CELL.handover.modelTags;
  const tags = tagSheet(
    [
      { text: M.phone, pos: [ROUTE[0]![0] + 0.05, 0.16, ROUTE[0]![1] + 0.12], pitch: 0.5 },
      { text: M.base, pos: [TOWERS[1]!.x, 0.42, TOWERS[1]!.z], pitch: 0.3 },
      { text: M.exchange, pos: [EXCH[0], 0.22, EXCH[1] + 0.02], pitch: 0.3 },
      { text: M.partner, pos: [PARTNER[0], 0.17, PARTNER[1]], pitch: 0.3 },
      { text: M.shade, pos: [1.05, 0.13, 0.25], pitch: 0.5 }
    ],
    0.05
  );
  g.add(tags);
  const partner = new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffd166, toneMapped: false }));
  partner.position.set(PARTNER[0], 0.04, PARTNER[1]);
  g.add(partner);

  // 길 길이
  const cum = [0];
  for (let i = 1; i < ROUTE.length; i++) cum.push(cum[i - 1]! + Math.hypot(ROUTE[i]![0] - ROUTE[i - 1]![0], ROUTE[i]![1] - ROUTE[i - 1]![1]));
  const total = cum[cum.length - 1]!;
  const at = (s: number): [number, number] => {
    let i = 1;
    while (i < cum.length - 1 && cum[i]! < s) i++;
    const k = (s - cum[i - 1]!) / (cum[i]! - cum[i - 1]!);
    return [ROUTE[i - 1]![0] + (ROUTE[i]![0] - ROUTE[i - 1]![0]) * k, ROUTE[i - 1]![1] + (ROUTE[i]![1] - ROUTE[i - 1]![1]) * k];
  };
  let serving = 0;
  const big = TOWERS.filter((t) => !t.small);
  const tmp = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  const pts: THREE.Vector3[] = [];

  return {
    group: g,
    update(_dt, t) {
      const s = (t * 0.22) % (total + 0.3);
      const [px, pz] = at(Math.min(total, s));
      phone.position.set(px, 0.06, pz);
      // 가장 가까운(센) 기지국으로 — 조금 더 가까워졌을 때만 바꾼다(넘기는 기준)
      const d = (i: number): number => Math.hypot(px - big[i]!.x, pz - big[i]!.z) / big[i]!.r;
      let best = serving;
      for (let i = 0; i < big.length; i++) if (d(i) < d(best) - 0.12) best = i;
      if (s < 0.02) best = 0;
      serving = best;
      const tw = big[serving]!;
      const c = new THREE.Color(HUES[serving % HUES.length]!);
      // 내 전화 → 기지국 → 교환국 → (가장 가까운) 상대 기지국 → 상대 전화
      const pt = big[0]!;
      pts.length = 0;
      pts.push(new THREE.Vector3(px, 0.07, pz), new THREE.Vector3(tw.x, 0.27, tw.z), new THREE.Vector3(tw.x, 0.02, tw.z), new THREE.Vector3(EXCH[0], 0.02, EXCH[1]), new THREE.Vector3(EXCH[0], 0.1, EXCH[1]), new THREE.Vector3(EXCH[0], 0.02, EXCH[1]), new THREE.Vector3(pt.x, 0.02, pt.z), new THREE.Vector3(pt.x, 0.27, pt.z), new THREE.Vector3(PARTNER[0], 0.05, PARTNER[1]));
      const cols: THREE.Color[] = [c, c, new THREE.Color(1, 0.62, 0.24), new THREE.Color(1, 0.62, 0.24), new THREE.Color(1, 0.62, 0.24), new THREE.Color(1, 0.62, 0.24), new THREE.Color(1, 0.62, 0.24), new THREE.Color(HUES[0]!), new THREE.Color(HUES[0]!)];
      const pa = lineGeo.getAttribute('position') as THREE.BufferAttribute;
      const ca = lineGeo.getAttribute('color') as THREE.BufferAttribute;
      pts.forEach((p, i) => {
        pa.setXYZ(i, p.x, p.y, p.z);
        ca.setXYZ(i, cols[i]!.r, cols[i]!.g, cols[i]!.b);
      });
      pa.needsUpdate = true;
      ca.needsUpdate = true;
      lineGeo.setDrawRange(0, pts.length);
      // 흐르는 점
      const lens = [0];
      for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1]! + pts[i]!.distanceTo(pts[i - 1]!));
      const L = lens[lens.length - 1]!;
      for (let k = 0; k < 12; k++) {
        const v = (t * 0.5 + (k * L) / 12) % L;
        let i = 1;
        while (i < lens.length - 1 && lens[i]! < v) i++;
        tmp.copy(pts[i - 1]!).lerp(pts[i]!, (v - lens[i - 1]!) / (lens[i]! - lens[i - 1]! || 1));
        m4.makeTranslation(tmp.x, tmp.y, tmp.z);
        dots.setMatrixAt(k, m4);
      }
      dots.instanceMatrix.needsUpdate = true;
    }
  };
}
