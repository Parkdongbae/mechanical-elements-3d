// 기지국 철탑 꼴(코드로 만든 모양 — 실제 탑 사진·도면을 본뜬 것이 아니라 흔한 세 다리 트러스 탑의 꼴):
// 세 다리가 위로 갈수록 좁아지고, 칸마다 가로대와 X 가새(대각선 부재)가 다리를 묶는다. 꼭대기에는 세 방향 안테나 판(섹터 안테나),
// 그 아래 마이크로파 접시(다른 탑·교환국 쪽과 잇는 길로 쓰기도 한다 — 이 전시에서는 땅속 선으로 그린다), 쉼 발판, 바닥에는 장비함.
// 재질별로 합친 도형을 돌려준다(그리기 호출 = 재질 수).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface TowerGeo {
  /** 강철(다리·가새·발판·안테나 받침 관) */
  steel: THREE.BufferGeometry;
  /** 흰 안테나 판·접시 앞면 */
  white: THREE.BufferGeometry;
  /** 짙은 장비함·케이블 */
  dark: THREE.BufferGeometry;
  /** 콘크리트 기초 */
  base: THREE.BufferGeometry;
  /** 안테나 판 가운데 높이(전파 그림 자리) */
  antennaY: number;
}

const up = new THREE.Vector3(0, 1, 0);

/** a → b 막대(원기둥) */
export function bar(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 6): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(up, d.normalize());
  g.applyQuaternion(q);
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, rotY = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  return g;
}

/**
 * 탑 하나. H = 높이, lod = 'high'(전시실 모형) | 'low'(도시 장면 — 칸·면 수를 줄임)
 * 원점 = 탑 가운데 땅. 안테나 하나가 +z 쪽(남쪽)을 본다.
 */
export function towerGeo(H: number, lod: 'high' | 'low' = 'high'): TowerGeo {
  const hi = lod === 'high';
  const seg = hi ? 6 : 4;
  const rb = H * 0.12; // 바닥 다리 반지름(가운데에서)
  const rt = H * 0.035; // 꼭대기
  const n = hi ? 9 : 5; // 칸 수
  const legR = H * (hi ? 0.0065 : 0.012);
  const braceR = H * (hi ? 0.0032 : 0.007);
  const steel: THREE.BufferGeometry[] = [];
  const white: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const base: THREE.BufferGeometry[] = [];
  const top = H * 0.86; // 트러스 끝(그 위는 안테나 받침)
  const ang = (k: number): number => Math.PI / 2 + (k * Math.PI * 2) / 3;
  const leg = (k: number, y: number): THREE.Vector3 => {
    const r = rb + (rt - rb) * (y / top);
    return new THREE.Vector3(Math.cos(ang(k)) * r, y, Math.sin(ang(k)) * r);
  };
  // 칸 높이는 위로 갈수록 조금씩 짧게
  const ys: number[] = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    ys.push(top * (k * 0.75 + k * k * 0.25));
  }
  for (let k = 0; k < 3; k++) {
    steel.push(bar(leg(k, 0), leg(k, top), legR, seg));
    for (let i = 0; i < n; i++) {
      const y0 = ys[i]!;
      const y1 = ys[i + 1]!;
      const a0 = leg(k, y0);
      const b0 = leg((k + 1) % 3, y0);
      const a1 = leg(k, y1);
      const b1 = leg((k + 1) % 3, y1);
      if (i > 0) steel.push(bar(a0, b0, braceR, seg));
      steel.push(bar(a0, b1, braceR, seg));
      steel.push(bar(b0, a1, braceR, seg));
    }
    steel.push(bar(leg(k, top), leg((k + 1) % 3, top), braceR * 1.3, seg));
    // 기초 받침(콘크리트)
    const f = leg(k, 0);
    base.push(box(H * 0.05, H * 0.025, H * 0.05, f.x, H * 0.0125, f.z, ang(k)));
  }
  // 안테나 받침: 가운데 관 + 세 팔 + 테
  const mast0 = top - H * 0.02;
  const mast1 = H * 0.985;
  steel.push(bar(new THREE.Vector3(0, mast0, 0), new THREE.Vector3(0, mast1, 0), legR * 1.5, seg));
  const armR = H * 0.075;
  const yA = H * 0.925; // 안테나 가운데
  const panelH = H * 0.095;
  for (let s = 0; s < 3; s++) {
    const a = ang(s) + Math.PI / 3; // 면 가운데 방향(다리 사이)
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    for (const yy of [yA - panelH * 0.55, yA + panelH * 0.55]) steel.push(bar(new THREE.Vector3(0, yy, 0), dir.clone().multiplyScalar(armR).setY(yy), braceR * 1.2, seg));
    // 팔 끝 세로 관 두 개 + 안테나 판 두 장
    for (const o of [-1, 1]) {
      const p = dir.clone().multiplyScalar(armR).addScaledVector(side, o * H * 0.026);
      steel.push(bar(p.clone().setY(yA - panelH * 0.75), p.clone().setY(yA + panelH * 0.75), braceR * 1.1, seg));
      const q = p.clone().addScaledVector(dir, H * 0.009);
      const g = new THREE.BoxGeometry(H * 0.03, panelH, H * 0.011, 1, 1, 1);
      // 판 앞면이 바깥(dir)을 보게
      g.rotateY(Math.atan2(dir.x, dir.z));
      g.translate(q.x, yA, q.z);
      white.push(g);
    }
  }
  // 꼭대기 발판(삼각 테 + 바닥판)
  for (let k = 0; k < 3; k++) {
    const a = leg(k, top).multiplyScalar(1.9).setY(top);
    const b = leg((k + 1) % 3, top).multiplyScalar(1.9).setY(top);
    steel.push(bar(a, b, braceR * 1.4, seg));
    steel.push(bar(leg(k, top), a, braceR * 1.2, seg));
    // 난간
    steel.push(bar(a.clone().setY(top + H * 0.035), b.clone().setY(top + H * 0.035), braceR, seg));
    steel.push(bar(a, a.clone().setY(top + H * 0.035), braceR, seg));
  }
  {
    const tri = new THREE.Shape();
    for (let k = 0; k < 3; k++) {
      const p = leg(k, top).multiplyScalar(1.85);
      if (k === 0) tri.moveTo(p.x, -p.z);
      else tri.lineTo(p.x, -p.z);
    }
    tri.closePath();
    const g = new THREE.ExtrudeGeometry(tri, { depth: H * 0.006, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    g.translate(0, top - H * 0.006, 0);
    steel.push(g);
  }
  // 마이크로파 접시(통 + 흰 앞면) — 탑 북쪽 면, 높이 0.72H
  {
    const yD = H * 0.72;
    const p = leg(0, yD).add(leg(1, yD)).multiplyScalar(0.5);
    const dir = p.clone().setY(0).normalize();
    const c = p.clone().addScaledVector(dir, H * 0.03);
    const drum = new THREE.CylinderGeometry(H * 0.03, H * 0.03, H * 0.022, hi ? 20 : 10);
    drum.rotateX(Math.PI / 2);
    drum.rotateY(Math.atan2(dir.x, dir.z));
    drum.translate(c.x, yD, c.z);
    dark.push(drum);
    const face = new THREE.CircleGeometry(H * 0.028, hi ? 20 : 10);
    face.rotateY(Math.atan2(dir.x, dir.z));
    const f = c.clone().addScaledVector(dir, H * 0.0115);
    face.translate(f.x, yD, f.z);
    white.push(face);
    steel.push(bar(p, c, braceR * 1.5, seg));
  }
  // 쉼 발판(가운데쯤) — 한 면에 작은 판
  if (hi) {
    const yR = ys[Math.round(n * 0.5)]!;
    const p = leg(2, yR);
    steel.push(box(H * 0.05, H * 0.004, H * 0.035, p.x * 1.1, yR, p.z * 1.1, ang(2)));
  }
  // 케이블 사다리(다리 하나를 따라 가는 납작한 띠) + 바닥 장비함 + 잇는 다리
  {
    const a = leg(1, 0.2 * H * 0.02);
    const b = leg(1, top);
    const off = new THREE.Vector3(-0.02 * H, 0, 0.012 * H);
    dark.push(bar(a.clone().add(off), b.clone().add(off), H * (hi ? 0.004 : 0.008), 4));
    const cab = new THREE.Vector3(rb * 2.1, 0, rb * 1.1);
    dark.push(box(H * 0.07, H * 0.085, H * 0.05, cab.x, H * 0.0425 + H * 0.025, cab.z, -0.5));
    dark.push(box(H * 0.05, H * 0.07, H * 0.045, cab.x + H * 0.055, H * 0.035 + H * 0.025, cab.z - H * 0.045, -0.5));
    base.push(box(H * 0.17, H * 0.025, H * 0.13, cab.x + H * 0.02, H * 0.0125, cab.z - H * 0.015, -0.5));
    // 장비함 → 탑 케이블 다리
    const l1 = leg(1, H * 0.09);
    steel.push(bar(new THREE.Vector3(cab.x - H * 0.03, H * 0.1, cab.z), l1, braceR * 1.6, seg));
  }
  const m = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    const norm = list.map((g) => (g.index ? g.toNonIndexed() : g));
    for (const g of norm) {
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    }
    const out = mergeGeometries(norm, false)!;
    return out;
  };
  return { steel: m(steel), white: m(white), dark: m(dark), base: m(base), antennaY: yA };
}
