// 다음 세대 구역 전화기 모형(로고·글자 없이 형태만). 원점 = 바닥 가운데, 앞면 +z, 길이 단위 m(실물 크기 — 크게 키울 때는 scale).
// 벽돌 꼴 첫 휴대전화·막대형 전화기는 크기·모양을 확인한 모형이 아니라 「손에 들던 전화」라는 느낌만 보여 준다(data.ts 에 밝힘).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, roundedSlab } from '../common';

function keypad(cols: number, rows: number, kw: number, kh: number, gap: number, depth: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const g = new THREE.BoxGeometry(kw, kh, depth);
      g.translate((k - (cols - 1) / 2) * (kw + gap), -r * (kh + gap), 0);
      list.push(g.toNonIndexed());
      g.dispose();
    }
  }
  const out = mergeGeometries(list, false)!;
  list.forEach((g) => g.dispose());
  return out;
}

/** 벽돌 꼴 휴대전화(형태만): 키 약 0.23 m, 위에 짧은 안테나, 아래쪽 단추판, 위쪽 작은 글자 창 */
export function brickPhone(c: Ctx): THREE.Group {
  const g = new THREE.Group();
  const W = 0.075;
  const H = 0.215;
  const D = 0.045;
  const body = new THREE.Mesh(roundedSlab(W, H, D, 0.012, 0.004), c.M.caseBlack);
  body.position.set(0, H / 2, 0);
  g.add(body);
  // 앞판(조금 밝은 회색)
  const face = new THREE.Mesh(new THREE.BoxGeometry(W - 0.012, H - 0.03, 0.003), c.M.caseGrey);
  face.position.set(0, H / 2 - 0.004, D / 2 + 0.0005);
  g.add(face);
  // 작은 글자 창(꺼진 화면)
  const win = new THREE.Mesh(new THREE.BoxGeometry(W - 0.026, 0.026, 0.003), c.M.screenOff);
  win.position.set(0, H - 0.04, D / 2 + 0.0025);
  g.add(win);
  // 단추판 3 × 5
  const keys = new THREE.Mesh(keypad(3, 5, 0.014, 0.01, 0.0055, 0.004), c.M.white);
  keys.position.set(0, H - 0.075, D / 2 + 0.003);
  g.add(keys);
  // 안테나(짧은 막대 + 둥근 끝)
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.007, 0.07, 10), c.M.rubber);
  ant.position.set(W / 2 - 0.014, H + 0.035, -0.006);
  g.add(ant);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 10, 8), c.M.rubber);
  tip.position.set(W / 2 - 0.014, H + 0.071, -0.006);
  g.add(tip);
  // 귀(소리 구멍 자리)
  const ear = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.004, 0.003), c.M.rubber);
  ear.position.set(0, H - 0.015, D / 2 + 0.0025);
  g.add(ear);
  return g;
}

/** 막대형 전화기(형태만): 키 약 0.15 m, 위쪽 화면, 아래쪽 단추, 짧은 안테나 */
export function barPhone(c: Ctx, screenMat?: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const W = 0.052;
  const H = 0.148;
  const D = 0.024;
  const body = new THREE.Mesh(roundedSlab(W, H, D, 0.012, 0.004), c.M.caseGrey);
  body.position.set(0, H / 2, 0);
  g.add(body);
  const scr = new THREE.Mesh(new THREE.BoxGeometry(W - 0.014, 0.036, 0.002), screenMat ?? c.M.screenOff);
  scr.position.set(0, H - 0.04, D / 2 + 0.0006);
  g.add(scr);
  const keys = new THREE.Mesh(keypad(3, 4, 0.011, 0.007, 0.004, 0.003), c.M.caseSilver);
  keys.position.set(0, H - 0.078, D / 2 + 0.0012);
  g.add(keys);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.0055, 0.03, 10), c.M.rubber);
  ant.position.set(W / 2 - 0.01, H + 0.013, -0.003);
  g.add(ant);
  return g;
}

/** 물병(0.7 L — 지름 약 0.08 m, 높이 약 0.19 m) */
export function bottle(c: Ctx): THREE.Group {
  const g = new THREE.Group();
  const water = c.P.get('ph:water', () => new THREE.MeshPhysicalMaterial({ color: 0x7cc4ff, roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.72, clearcoat: 1 }));
  const prof: [number, number][] = [
    [0, 0],
    [0.038, 0],
    [0.04, 0.006],
    [0.04, 0.15],
    [0.03, 0.172],
    [0.015, 0.18],
    [0.015, 0.192],
    [0, 0.192]
  ];
  const lathe = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 24);
  g.add(new THREE.Mesh(lathe, water));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.016, 16), c.M.glow);
  cap.position.y = 0.2;
  g.add(cap);
  return g;
}

/** 판 꼴 터치 전화기(형태만): 키 약 0.122 m, 앞면 대부분이 화면, 아래 단추 하나 */
export function slabPhone(c: Ctx, screenMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const W = 0.064;
  const H = 0.122;
  const D = 0.01;
  const body = new THREE.Mesh(roundedSlab(W, H, D, 0.01, 0.002), c.M.caseBlack);
  body.position.set(0, H / 2, 0);
  g.add(body);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.008, H - 0.034), screenMat);
  scr.position.set(0, H / 2 + 0.002, D / 2 + 0.0006);
  g.add(scr);
  const btn = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.001), c.M.caseGrey);
  btn.position.set(0, 0.008, D / 2 + 0.0006);
  g.add(btn);
  return g;
}
