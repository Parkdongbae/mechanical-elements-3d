// 하늘의 관 방 꾸밈(주인): 격납고 — 골진 금속 벽(아래) + 높은 창 띠 + 하늘 파랑 칠 강철 기둥, 천장의 둥근 지붕 뼈대(강철 아치 열 개와 도리)와
// 매달린 열기구·글라이더·두 겹 날개 비행기 모형(묶음 'sky:ceiling' — 위에서 내려다볼 때 숨긴다), 천장 구역 표지,
// 바닥 가운데 활주로(짙은 띠·흰 가운데 점선·서쪽 끝 문턱 줄·가장자리 등·「그래서 → 다음」 화살표), 연도 띠 넷(1783·1891·1902·1922),
// 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 패널 넷(기둥 발명품 여섯 물음 자리 둘·뜨는 두 길·힘의 줄기), 나가는 길 패널,
// 빈자리를 채우는 이름 없는 소품(바람 자루·바퀴 고임목·바퀴 달린 정비 계단·벽에 건 나무 프로펠러·공구 수레·바퀴 한 쌍).

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, A_COLOR, B_COLOR, C_COLOR, D_COLOR, SKY_COLOR, SKY_2, TUBE, rng } from './common';
import { TEXT, fill } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, BOOTH_X, BOOTH_W, BOOTH_FRONT } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';
import { isTransHallOpen } from '../../registry';

const T = TEXT;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.1;
/** 아래 골진 벽 높이 · 창 띠 위 끝 · 아치가 벽에서 시작하는 높이 · 아치 꼭대기 */
const LOW_H = 4.4;
const WIN_H = 5.4;
const SPRING = 5.7;
const APEX = 8.15;
/** 아치(지붕 뼈대) x — 북·남 벽 앞 기둥도 같은 x. ★ 시험실 자리(북쪽)는 기둥을 뺀다 */
const RIB_X = [-27, -21, -15, -9, -3, 3, 9, 15, 21, 27];
const BOOTH: [number, number] = [BOOTH_X - BOOTH_W / 2 - 0.5, BOOTH_X + BOOTH_W / 2 + 0.5];

/** 구역 x 범위·색 */
const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  bands(c);
  walls(c);
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  mattePanels(c);
  return { stations: 0, update() {}, dispose() {} };
}

/**
 * 벽·입구 패널 글판을 무광으로: 키트 패널 글판은 반질반질해(거칠기 0.25) 전시 조명이 하얗게 비쳐 글이 옅어 보였다(어두운 화면에서 특히).
 * 글판은 스스로 빛나는 판이라 무광으로 해도 밝기는 그대로다. 관이 나중에 패널을 한 판으로 합칠 때도 첫 패널의 거칠기를 따른다.
 */
function mattePanels(c: Ctx): void {
  for (const o of c.kit.root.children) {
    o.traverse((m) => {
      const mat = (m as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!(m as THREE.Mesh).isMesh || !mat || Array.isArray(mat) || !mat.isMeshStandardMaterial) return;
      if (mat.map && mat.emissiveMap === mat.map && mat.roughness < 0.3) mat.roughness = 0.92;
    });
  }
}

// ───────── 천장: 둥근 지붕 뼈대 + 도리 + 매단 모형 ─────────

/** 남북으로 걸친 원호(아치) 하나의 반지름과 가운데 높이 */
const ARCH_R = ((D / 2) * (D / 2) + (APEX - SPRING) * (APEX - SPRING)) / (2 * (APEX - SPRING));
const ARCH_CY = APEX - ARCH_R;
const ARCH_A = Math.asin(D / 2 / ARCH_R);
/** 아치 위 z 자리의 높이 */
const archY = (z: number, inset = 0): number => ARCH_CY + Math.sqrt(Math.max(0, (ARCH_R - inset) * (ARCH_R - inset) - z * z));

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'sky:ceiling';
  c.kit.root.add(ceil);
  const st = c.M.steel;
  const dk = c.M.steelDark;
  // 아치: 바깥 원호 + 안쪽 원호(0.5 m 아래) + 사이 빗살(격자 트러스)
  for (const x of RIB_X) {
    for (const inset of [0, 0.5]) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(ARCH_R - inset, 0.055, 4, 40, ARCH_A * 2), inset ? dk : st);
      arc.rotation.set(0, Math.PI / 2, Math.PI / 2 - ARCH_A);
      arc.position.set(x, ARCH_CY, 0);
      ceil.add(arc);
    }
    const n = 14;
    for (let i = 0; i < n; i++) {
      const z0 = -D / 2 + 0.3 + (i / n) * (D - 0.6);
      const z1 = -D / 2 + 0.3 + ((i + 1) / n) * (D - 0.6);
      const a = new THREE.Vector3(x, archY(z0, 0.5), z0);
      const b = new THREE.Vector3(x, archY(z1), z1);
      const len = a.distanceTo(b);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.04, len, 0.04), dk);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      ceil.add(m);
    }
  }
  // 도리(동서로 걸친 보) — 아치 위 여러 자리
  for (const z of [-11.5, -8.5, -5.2, -1.8, 1.8, 5.2, 8.5, 11.5]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.1, 0.1), dk);
    b.position.set(0, archY(z) + 0.08, z);
    ceil.add(b);
  }
  // 긴 등(도리에 매단 등 몸 + 빛 판)
  for (let x = -24; x <= 24; x += 6) {
    for (const z of [-6.8, 0, 6.8]) {
      const ly = archY(z) - 0.9;
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.26), c.M.alu);
      box.position.set(x, ly + 0.04, z);
      const lit = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.02, 0.16), c.M.tube);
      lit.position.set(x, ly - 0.005, z);
      ceil.add(box, lit);
      for (const dx of [-0.9, 0.9]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.86, 4), dk);
        w.position.set(x + dx, ly + 0.5, z);
        ceil.add(w);
      }
    }
  }
  hanging(c, ceil);
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    const add = (col: number, k: number, x: number, z = 0): void => {
      const p = new THREE.PointLight(col, k * 0.45, 0, 1.4);
      p.position.set(x, H - 2.4, z);
      c.kit.root.add(p);
    };
    add(TUBE, 220, -28);
    add(TUBE, 300, -20);
    add(TUBE, 300, -10);
    add(TUBE, 320, 0);
    add(TUBE, 300, 9);
    add(TUBE, 300, 18);
    add(TUBE, 280, 26);
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.45);
  }
}

/** 천장에 매단 모형 셋(이름표 없음): 작은 열기구(첫째 구역) · 날개 천 글라이더(둘째 구역) · 두 겹 날개 비행기(넷째 구역) */
function hanging(c: Ctx, g: THREE.Group): void {
  const M = c.M;
  const wire = (x: number, y0: number, z: number): void => {
    const y1 = archY(z, 0.5);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, y1 - y0, 4), M.steelDark);
    w.position.set(x, (y0 + y1) / 2, z);
    g.add(w);
  };
  // 작은 열기구 — 풍선(위 공 + 아래 깔때기) · 줄 · 바구니
  {
    const [x, y, z] = [-17.0, 6.35, 4.6];
    const env = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), M.clothRed);
    env.position.set(x, y, z);
    env.scale.set(1, 1.12, 1);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.16, 0.6, 20, 1, true), M.clothRed);
    cone.position.set(x, y - 0.82, z);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.03, 4, 28), M.cloth);
    band.rotation.x = Math.PI / 2;
    band.position.set(x, y - 0.1, z);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.28), M.wood);
    basket.position.set(x, y - 1.42, z);
    g.add(env, cone, band, basket);
    for (const [dx, dz] of [
      [-0.12, -0.12],
      [0.12, -0.12],
      [-0.12, 0.12],
      [0.12, 0.12]
    ] as const) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.34, 3), M.steelDark);
      r.position.set(x + dx, y - 1.17, z + dz);
      g.add(r);
    }
    wire(x, y + 0.68, z);
  }
  // 날개 천 글라이더 — 활 모양 날개 둘(납작한 반구 조각) + 가는 뼈대 + 꼬리
  {
    const [x, y, z] = [-6.2, 6.55, -4.8];
    // 날개 윤곽(위에서 본 꼴): 앞전은 활처럼 휘고, 뒷전은 뼈대 사이가 오목한 물결 — 얇은 판
    const span = 1.7;
    const wingShape = new THREE.Shape();
    const N = 24;
    for (let i = 0; i <= N; i++) {
      const u = -span + (2 * span * i) / N;
      const v = -0.42 + 0.22 * (u / span) ** 2;
      if (i === 0) wingShape.moveTo(u, v);
      else wingShape.lineTo(u, v);
    }
    for (let i = N; i >= 0; i--) {
      const u = -span + (2 * span * i) / N;
      const v = 0.42 - 0.3 * (u / span) ** 2 - 0.08 * Math.abs(Math.sin((u / span) * Math.PI * 3));
      wingShape.lineTo(u, v);
    }
    const wgeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.012, bevelEnabled: false });
    wgeo.rotateX(Math.PI / 2);
    wgeo.rotateY(Math.PI / 2);
    const wing = new THREE.Mesh(wgeo, M.cloth);
    wing.position.set(x, y, z);
    g.add(wing);
    for (let k = -3; k <= 3; k++) {
      const u = (k / 3) * span * 0.95;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.75 - 0.25 * (u / span) ** 2, 0.02, 0.02), M.woodDark);
      rib.position.set(x, y + 0.012, z + u);
      rib.rotation.y = -(u / span) * 0.25;
      g.add(rib);
    }
    const keel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.03, 0.03), M.woodDark);
    keel.position.set(x + 0.5, y, z);
    const tailH = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.01, 0.7), M.cloth);
    tailH.position.set(x + 1.55, y, z);
    const tailV = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.01), M.cloth);
    tailV.position.set(x + 1.55, y + 0.22, z);
    g.add(keel, tailH, tailV);
    wire(x - 0.4, y + 0.1, z - 1.0);
    wire(x - 0.4, y + 0.1, z + 1.0);
  }
  // 두 겹 날개 비행기 — 몸통 · 위아래 날개 · 날개 사이 기둥 · 꼬리 · 앞 프로펠러 · 바퀴
  {
    const [x, y, z] = [18.4, 6.2, 4.4];
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.07, 2.2, 12), M.red);
    body.rotation.z = Math.PI / 2;
    body.position.set(x, y, z);
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.2, 12), M.alu);
    nose.rotation.z = Math.PI / 2;
    nose.position.set(x - 1.15, y, z);
    g.add(body, nose);
    for (const dy of [-0.22, 0.32]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 3.0), M.cloth);
      w.position.set(x - 0.55, y + dy, z);
      g.add(w);
    }
    for (const dz of [-1.1, -0.5, 0.5, 1.1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.54, 0.03), M.woodDark);
      p.position.set(x - 0.55, y + 0.05, z + dz);
      g.add(p);
    }
    const tH = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.03, 0.95), M.cloth);
    tH.position.set(x + 1.0, y + 0.02, z);
    const tV = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.03), M.red);
    tV.position.set(x + 1.02, y + 0.2, z);
    const prop = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.08), M.wood);
    prop.position.set(x - 1.28, y, z);
    prop.rotation.x = 0.5;
    g.add(tH, tV, prop);
    for (const dz of [-0.3, 0.3]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12), M.tire);
      wh.rotation.x = Math.PI / 2;
      wh.position.set(x - 0.6, y - 0.52, z + dz);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.03), M.steelDark);
      leg.position.set(x - 0.6, y - 0.36, z + dz * 0.6);
      g.add(wh, leg);
    }
    wire(x - 0.5, y + 0.34, z - 1.2);
    wire(x - 0.5, y + 0.34, z + 1.2);
    wire(x + 0.9, y + 0.05, z);
  }
}

// ───────── 구역 표지(천장에 매단 판, 앞뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const cols = ZONES.map((z) => z.color);
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#121820';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 54px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f4f8fc';
      g.font = `900 72px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'sky:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const sy = 5.5;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2 + (z.key === 'C' ? -0.6 : 0);
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.06, 4.06), c.M.steelDark);
    back.position.set(sx, sy, 0);
    frame.add(back);
    for (const dz of [-1.7, 1.7]) {
      const top = archY(dz, 0.5);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.53), 4), c.M.steelDark);
      w.position.set(sx, (top + sy + 0.53) / 2, dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.75, roughness: 0.4 })));
}

// ───────── 바닥: 구역 색 구획 · 가운데 활주로 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 콘크리트 판 이음매(5 m 칸)
    g.globalAlpha = b ? 0.14 : 0.1;
    g.strokeStyle = b ? '#66707a' : '#b8c2cc';
    g.lineWidth = 2;
    for (let x = 0; x <= W; x += 5) {
      g.beginPath();
      g.moveTo(x * PX, 0);
      g.lineTo(x * PX, D * PX);
      g.stroke();
    }
    for (let z = 3; z < D; z += 5) {
      g.beginPath();
      g.moveTo(0, z * PX);
      g.lineTo(W * PX, z * PX);
      g.stroke();
    }
    // 들어가는 곳(옅은 하늘)
    g.fillStyle = css(SKY_2);
    g.globalAlpha = b ? 0.3 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.14 : 0.08;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = b ? 0.7 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 30);
      g.stroke();
    }
    // 활주로(짙은 띠) — 들어가는 곳 끝부터 동쪽 문 앞까지
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.75 : 0.85;
    g.fillStyle = b ? '#5e646b' : '#1b1e22';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    // 흰 가장자리 선
    g.globalAlpha = b ? 0.9 : 0.7;
    g.fillStyle = '#f2f4f6';
    for (const zz of [-AISLE + 0.12, AISLE - 0.12]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 서쪽 끝 문턱 줄(활주로를 가로로 나눈 흰 막대들) — 띠 자리(x = X_A ± 0.7) 동쪽
    const th0 = X_A + 0.95;
    for (let z = -AISLE + 0.4; z < AISLE - 0.35; z += 0.42) {
      if (Math.abs(z + 0.11) < 0.3) continue;
      g.fillRect(toX(th0), toZ(z), 1.6 * PX, 0.22 * PX);
    }
    // 흰 가운데 점선(띠 자리와 화살표 자리는 비운다)
    g.fillStyle = '#f4f6f8';
    for (let x = X_A + 3.0; x < X_END - 2.4; x += 2.0) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.0)) continue;
      g.fillRect(toX(x), toZ(0) - 5, 1.0 * PX, 10);
    }
    // 「그래서 → 다음」 화살표(활주로 가운데 점선 남쪽, 서 → 동)
    const arrows: [number, boolean][] = [];
    for (let x = X_A + 3.4; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.3)) continue;
      arrows.push([x, ZONES.some((z) => x > z.x0 && x - z.x0 < 3.4)]);
    }
    g.globalAlpha = b ? 0.95 : 0.8;
    for (const [x, label] of arrows) {
      const cx = toX(x);
      const cz = toZ(0.9);
      const L = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = '#f4f6f8';
      g.beginPath();
      g.moveTo(cx - L / 2, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.55);
      g.lineTo(cx + L / 2, cz);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.55);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.22);
      g.lineTo(cx - L / 2, cz + w * 0.22);
      g.closePath();
      g.fill();
      if (label) {
        g.font = `800 ${Math.round(0.26 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - L / 2, cz + w * 0.75);
      }
    }
    // 활주로 이름(문턱 줄 앞, 동쪽을 보는 사람이 읽게)
    g.save();
    g.translate(toX(X_A + 3.0), toZ(-1.4));
    g.rotate(Math.PI / 2);
    g.fillStyle = '#f4f6f8';
    g.font = `900 ${Math.round(0.34 * PX)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(T.laneTag, 0, 0);
    g.restore();
    // 노란 유도선(전시대 줄 앞, 활주로 밖 — 짧은 곡선)
    g.globalAlpha = b ? 0.6 : 0.45;
    g.strokeStyle = '#e8b923';
    g.lineWidth = 6;
    for (const z of ZONES) {
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(toX(z.x0 + 1.6), toZ(s * (AISLE + 0.5)));
        g.lineTo(toX(z.x1 - 1.6), toZ(s * (AISLE + 0.5)));
        g.stroke();
      }
    }
    // ★ 바람 굴 시험실 앞 하늘색 빗금(들어가는 자리)
    g.globalAlpha = b ? 0.75 : 0.6;
    const bx0 = toX(BOOTH_X - BOOTH_W / 2);
    const bx1 = toX(BOOTH_X + BOOTH_W / 2);
    const bz0 = toZ(BOOTH_FRONT);
    const bz1 = toZ(BOOTH_FRONT + 0.3);
    g.save();
    g.beginPath();
    g.rect(bx0, bz0, bx1 - bx0, bz1 - bz0);
    g.clip();
    for (let x = bx0 - 40; x < bx1 + 40; x += 28) {
      g.fillStyle = css(C_COLOR);
      g.beginPath();
      g.moveTo(x, bz1);
      g.lineTo(x + 14, bz1);
      g.lineTo(x + 26, bz0);
      g.lineTo(x + 12, bz0);
      g.closePath();
      g.fill();
    }
    g.restore();
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const tmesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  tmesh.rotation.x = -Math.PI / 2;
  tmesh.position.y = 0.006;
  tmesh.renderOrder = -1;
  tmesh.name = 'sky:floorTint';
  c.kit.root.add(tmesh);
  // 활주로 가장자리 등(작은 빛 상자, 정적 묶음 — 재질 하나라 합치면 그리기 호출 1)
  for (let x = X_A + 1.6; x < X_END - 2.4; x += 3.0) {
    if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 0.8)) continue;
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.14), c.M.glow);
      m.position.set(x, 0.02, s * (AISLE + 0.05));
      c.statics.add(m);
    }
  }
}

// ───────── 연도 띠 넷(공용 yearBand) ─────────

function bands(c: Ctx): void {
  const list: [number, { year?: string; text: string }, number][] = [
    [X_A, T.bands.A, A_COLOR],
    [X_B, T.bands.B, B_COLOR],
    [X_C, T.bands.C, C_COLOR],
    [X_D, T.bands.D, D_COLOR]
  ];
  for (const [x, bb, color] of list) c.kit.root.add(yearBand({ x, length: D - 1.4, width: 1.0, year: bb.year, text: bb.text, color, bright: c.bright }));
}

// ───────── 벽: 골진 금속 + 높은 창 띠 + 하늘 파랑 강철 기둥 ─────────

function ribTexture(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(256, 64, (g) => {
    const grd = g.createLinearGradient(0, 0, 256, 0);
    const a = bright ? '#b7c0c8' : '#454d55';
    const bb = bright ? '#e4e9ee' : '#69727b';
    for (let i = 0; i <= 8; i++) grd.addColorStop(i / 8, i % 2 ? bb : a);
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 64);
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 창 띠: 하늘(밝은 모드는 낮 하늘, 어두운 모드는 저녁 하늘) + 창살 */
function windowTexture(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(256, 128, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 128);
    if (bright) {
      grd.addColorStop(0, '#9fd0f4');
      grd.addColorStop(1, '#e6f4fd');
    } else {
      grd.addColorStop(0, '#1d3552');
      grd.addColorStop(1, '#4a6d90');
    }
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = bright ? '#5d6973' : '#20262c';
    g.fillRect(0, 0, 256, 8);
    g.fillRect(0, 120, 256, 8);
    g.fillRect(0, 60, 256, 6);
    for (const x of [0, 84, 168, 250]) g.fillRect(x, 0, 6, 128);
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** 판 하나(가로 len, 높이 h, 앞면 +z) — 텍스처 한 장이 가로 ux m × 세로 uy m 가 되게 UV 를 늘린다 */
function wallPlane(len: number, h: number, ux: number, uy: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), uv.getY(k) * (h / uy));
  return geo;
}

function walls(c: Ctx): void {
  const rib = c.P.get('sky:ribWall', () => new THREE.MeshStandardMaterial({ map: ribTexture(c.bright), roughness: 0.5, metalness: 0.55 }));
  const win = c.P.get('sky:window', () => new THREE.MeshBasicMaterial({ map: windowTexture(c.bright), toneMapped: false, color: c.bright ? 0xffffff : 0xc8d4e0 }));
  const rg: THREE.BufferGeometry[] = [];
  const wg: THREE.BufferGeometry[] = [];
  const base = 0.3;
  const put = (list: THREE.BufferGeometry[], len: number, h: number, ux: number, uy: number, rot: number, x: number, y: number, z: number): void => {
    const geo = wallPlane(len, h, ux, uy);
    geo.rotateY(rot);
    geo.translate(x, y, z);
    list.push(geo);
  };
  // 북·남 벽: 아래 골진 벽 · 창 띠 · 위 골진 벽(천장까지)
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    const z = s * (D / 2 - 0.045);
    put(rg, W - 0.1, LOW_H - base, 0.8, LOW_H - base, rot, 0, base + (LOW_H - base) / 2, z);
    put(wg, W - 0.1, WIN_H - LOW_H, 2.5, WIN_H - LOW_H, rot, 0, (LOW_H + WIN_H) / 2, z);
    put(rg, W - 0.1, H - WIN_H, 0.8, H - WIN_H, rot, 0, (WIN_H + H) / 2, z);
  }
  // 서·동 벽(문 자리 |z| < 2.2 는 아래만 비움)
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const x = sx * (W / 2 - 0.045);
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      put(rg, len, LOW_H - base, 0.8, LOW_H - base, rot, x, base + (LOW_H - base) / 2, s * (2.2 + len / 2));
      put(wg, len, WIN_H - LOW_H, 2.5, WIN_H - LOW_H, rot, x, (LOW_H + WIN_H) / 2, s * (2.2 + len / 2));
    }
    put(rg, D - 0.1, H - WIN_H, 0.8, H - WIN_H, rot, x, (WIN_H + H) / 2, 0);
  }
  const rm = new THREE.Mesh(mergeGeometries(rg, false)!, rib);
  rm.name = 'sky:ribWall';
  const wm = new THREE.Mesh(mergeGeometries(wg, false)!, win);
  wm.name = 'sky:windows';
  c.statics.add(rm, wm);
  const g = new THREE.Group();
  // 걸레받이(검정 고무 띠)와 창 아래·위 강철 턱
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.06);
    const sk = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, base, 0.1), c.M.rubber);
    sk.position.set(0, base / 2, z);
    g.add(sk);
    for (const y of [LOW_H, WIN_H]) {
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.08, 0.14), c.M.steelDark);
      ledge.position.set(0, y, z);
      g.add(ledge);
    }
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const sk = new THREE.Mesh(new THREE.BoxGeometry(0.1, base, len), c.M.rubber);
      sk.position.set(sx * (W / 2 - 0.06), base / 2, s * (2.2 + len / 2));
      g.add(sk);
      for (const y of [LOW_H, WIN_H]) {
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, len), c.M.steelDark);
        ledge.position.set(sx * (W / 2 - 0.06), y, s * (2.2 + len / 2));
        g.add(ledge);
      }
    }
  }
  // 하늘 파랑 H형 강철 기둥(북·남 벽 앞, 아치가 내려앉는 자리)
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.3);
    const xs = RIB_X.filter((x) => !(s < 0 && x > BOOTH[0] && x < BOOTH[1]));
    for (const x of xs) {
      for (const dz of [-0.13, 0.13]) {
        const fl = new THREE.Mesh(new THREE.BoxGeometry(0.3, SPRING, 0.03), c.M.red);
        fl.position.set(x, SPRING / 2, z + dz);
        g.add(fl);
      }
      const web = new THREE.Mesh(new THREE.BoxGeometry(0.03, SPRING, 0.26), c.M.red);
      web.position.set(x, SPRING / 2, z);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.46), c.M.steelDark);
      shoe.position.set(x, 0.03, z);
      g.add(web, shoe);
      c.kit.collider.addBox(x, z, 0.22, 0.22);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.24, 0.2), c.M.redDark);
    beam.position.set(0, SPRING + 0.05, z);
    g.add(beam);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
  // 들어가는 곳 양옆 벽(서쪽 벽, 동쪽을 본다): 관 이름 판
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -4.4], yaw: Math.PI / 2, color: SKY_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.4], yaw: Math.PI / 2, color: SKY_COLOR }
    ],
    0.2
  );
  t.name = 'sky:entryTags';
  c.kit.root.add(t);
}

// ───────── 격납고 소품(이름표 없음, 움직이지 않음) ─────────

function props(c: Ctx): void {
  const g = new THREE.Group();
  const M = c.M;
  const add = (m: THREE.Mesh, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh => {
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const col = c.kit.collider;
  const r = rng(47);
  const orange = c.P.get('sky:sockOrange', () => new THREE.MeshStandardMaterial({ color: 0xf06a1c, roughness: 0.7, side: THREE.DoubleSide }));
  // 바람 자루(넷째 구역 남동쪽 구석): 기둥 + 고리 + 줄무늬 자루(동쪽으로 날림)
  {
    const [x, z] = [28.3, 11.3];
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 3.6, 10), M.white), x, 1.8, z);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), M.steelDark), x, 0.03, z);
    add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 18), M.steelDark), x - 0.04, 3.45, z, 0, Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const r0 = 0.22 - i * 0.03;
      const r1 = r0 - 0.03;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 0.3, 14, 1, true), i % 2 ? M.white : orange);
      add(seg, x - 0.04 - 0.15 - i * 0.3, 3.45 - i * 0.04, z, 0, 0, Math.PI / 2 + 0.12);
    }
    col.addCircle(x, z, 0.3);
  }
  // 바퀴 고임목 한 쌍(넷째 구역 북동쪽 벽 앞)
  for (const x of [28.2, 28.9]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 3), M.yellow);
    add(w, x, 0.08, -11.7, Math.PI / 2, 0, 0);
  }
  // 바퀴 달린 정비 계단(첫째 구역 남동쪽 벽 앞)
  {
    const [x, z] = [-15.4, 11.3];
    const steps = 5;
    for (let i = 0; i < steps; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.8), M.alu), x - 0.6 + i * 0.3, 0.3 + i * 0.3, z);
    for (const dz of [-0.42, 0.42]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.04), M.red);
      add(side, x, 0.85, z + dz, 0, 0, Math.atan2(1.2, 1.5));
      add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.8, 0.05), M.red), x + 0.75, 0.9, z + dz);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.05), M.steelDark), x + 0.75, 2.0, z + dz);
      for (const dx of [-0.8, 0.75]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10), M.rubber), x + dx, 0.07, z + dz, Math.PI / 2);
    }
    add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.9), M.alu), x + 0.6, 1.8, z);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.9), M.steelDark), x + 0.75, 2.4, z);
    col.addBox(x, z, 1.05, 0.55);
  }
  // 벽에 건 나무 프로펠러(들어가는 곳 북쪽 벽)
  {
    const [x, y, z] = [-28.0, 3.0, -D / 2 + 0.16];
    add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.03), M.woodDark), x, y, z - 0.03);
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 1.0, 10), M.wood);
    blade.scale.set(1, 1, 0.35);
    add(blade, x, y + 0.5, z + 0.05);
    const blade2 = blade.clone();
    add(blade2, x, y - 0.5, z + 0.05, 0, 0, Math.PI);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 14), M.brass), x, y, z + 0.06, Math.PI / 2);
  }
  // 공구 수레(셋째 구역 북쪽, 시험실 동쪽)
  {
    const [x, z] = [10.8, -11.4];
    add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.85, 0.55), M.red), x, 0.53, z);
    for (let k = 0; k < 4; k++) add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.01), M.steelDark), x, 0.3 + k * 0.18, z + 0.28);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.04, 0.6), M.steelDark), x, 0.97, z);
    for (const dx of [-0.42, 0.42]) for (const dz of [-0.22, 0.22]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), M.rubber), x + dx, 0.05, z + dz, Math.PI / 2);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.06), M.chrome), x - 0.2, 1.01, z - 0.05, 0, 0.4);
    col.addBox(x, z, 0.6, 0.4);
  }
  // 바퀴 한 쌍(굴대에 끼운 착륙 바퀴, 둘째 구역 남쪽 벽 앞)
  {
    const [x, z] = [-9.6, 11.6];
    for (const dz of [-0.45, 0.45]) {
      add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.11, 8, 20), M.tire), x, 0.4, z + dz);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.14, 14), M.alu), x, 0.4, z + dz, Math.PI / 2);
    }
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), M.steelDark), x, 0.4, z, Math.PI / 2);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 1.2), M.woodDark), x, 0.04, z);
    col.addBox(x, z, 0.45, 0.75);
  }
  // 나무 상자 둘(들어가는 곳 남쪽 벽 앞)
  for (const [x, z, s] of [
    [-28.4, 11.6, 0.7],
    [-27.6, 11.8, 0.5]
  ] as const) {
    add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), M.wood), x, s / 2, z, 0, (r() - 0.5) * 0.3);
  }
  col.addBox(-28.0, 11.7, 0.8, 0.45);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
}

// ───────── 구역 입구 패널(남쪽, 서쪽을 본다) ─────────

function stand(c: Ctx, x: number, z: number, axis: 'x' | 'z', w: number): void {
  for (const s of [-1, 1]) {
    const px = axis === 'x' ? x : x + (s * w) / 2;
    const pz = axis === 'x' ? z + (s * w) / 2 : z;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.7, 0.09), c.M.red);
    post.position.set(px, 1.35, pz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.6 : 0.12, 0.05, axis === 'x' ? 0.12 : 0.6), c.M.steelDark);
    foot.position.set(px, 0.025, pz);
    c.statics.add(post, foot);
  }
  if (axis === 'x') c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
  else c.kit.collider.addBox(x, z, w / 2 + 0.1, 0.18);
}

function gates(c: Ctx): void {
  const gz = 10.4;
  for (const z of ZONES) {
    const x = z.x0 + 0.85;
    const g = T.gates[z.key];
    stand(c, x, gz, 'x', 2.8);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.07, gz], rotY: -Math.PI / 2, width: 2.7, y: 1.6, ratio: 0.7 });
  }
}

// ───────── 들어가는 글 + 관람 순서 지도 ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  const x = -23.6;
  stand(c, x, 0, 'x', 2.7);
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: SKY_COLOR, pos: [x - 0.07, 0], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 0.86 });
  // 뒷면(동쪽에서 돌아오는 사람): 관람 순서 지도
  k.panel({
    title: T.walk,
    color: SKY_COLOR,
    pos: [x + 0.07, 0],
    rotY: Math.PI / 2,
    width: 2.6,
    y: 1.62,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const xs = [X_A, X_B, X_C, X_D, X_END];
      const toX = (v: number): number => gx + ((v - X_A) / (X_END - X_A)) * gw;
      for (let i = 0; i < 4; i++) {
        g.fillStyle = css(ZONES[i]!.color);
        g.globalAlpha = 0.9;
        roundRect(g, toX(xs[i]!) + 3, gy + 10, toX(xs[i + 1]!) - toX(xs[i]!) - 6, gh - 20, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#10141a';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        const colW = toX(xs[i + 1]!) - toX(xs[i]!) - 16;
        const words = T.zones[i]!.t.split(' ');
        let fs = 26;
        const fit = (s: string): void => {
          g.font = `800 ${fs}px ${FONT}`;
          while (fs > 14 && g.measureText(s).width > colW) g.font = `800 ${--fs}px ${FONT}`;
        };
        const half = Math.ceil(words.length / 2);
        const lines = colW < 190 && words.length > 1 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [T.zones[i]!.t];
        lines.forEach((l) => fit(l));
        lines.forEach((l, j) => g.fillText(l, cx, gy + gh / 2 - 22 + (j - (lines.length - 1) / 2) * (fs + 4)));
        const yr = T.zones[i]!.k.split(' · ')[1] ?? '';
        g.font = `700 ${Math.min(20, fs)}px ${FONT}`;
        g.fillText(yr, cx, gy + gh / 2 + 34);
      }
    }
  });
}

// ───────── 벽 패널: 기둥 발명품 여섯 물음 자리 둘(북쪽 벽) · 뜨는 두 길·힘의 줄기(남쪽 벽) ─────────

function rowsDraw(rows: [string, string][], color: number, split = 0.46) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(64, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.fillStyle = css(color);
      g.font = `800 26px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#f0f4f8';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 16 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

function wallPanels(c: Ctx): void {
  const k = c.kit;
  const nz = -D / 2 + OFF;
  const sz = D / 2 - OFF;
  k.panel({ title: T.wallA.title, kicker: T.wallA.kicker, color: A_COLOR, pos: [-24.0, nz], rotY: 0, width: 2.9, y: 2.35, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallA.rows, A_COLOR, 0.4) });
  k.panel({ title: T.wallB.title, kicker: T.wallB.kicker, color: B_COLOR, pos: [-0.6, nz], rotY: 0, width: 2.9, y: 2.35, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallB.rows, B_COLOR, 0.44) });
  k.panel({ title: T.two.title, kicker: T.two.kicker, color: C_COLOR, pos: [-3.4, sz], rotY: Math.PI, width: 2.9, y: 2.35, ratio: 0.5, drawAt: 'bottom', draw: rowsDraw(T.two.rows, C_COLOR, 0.24) });
  const P = T.power;
  k.panel({
    title: P.title,
    kicker: P.kicker,
    color: D_COLOR,
    pos: [9.6, sz],
    rotY: Math.PI,
    width: 2.9,
    y: 2.45,
    ratio: 0.6,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const n = P.steps.length;
      const bw = (gw - (n - 1) * 26) / n;
      P.steps.forEach((s, i) => {
        const x = gx + i * (bw + 26);
        const here = i === n - 1;
        g.fillStyle = here ? css(SKY_COLOR) : 'rgba(255,255,255,0.1)';
        roundRect(g, x, gy + 30, bw, gh - 40, 14);
        g.fill();
        g.fillStyle = '#f6f8fa';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        let fs = 26;
        const words = s.split(' ');
        const lines: string[] = [];
        let cur = '';
        g.font = `800 ${fs}px ${FONT}`;
        for (const w of words) {
          const t = cur ? `${cur} ${w}` : w;
          if (g.measureText(t).width > bw - 20 && cur) {
            lines.push(cur);
            cur = w;
          } else cur = t;
        }
        if (cur) lines.push(cur);
        while (fs > 16 && lines.length * (fs + 6) > gh - 60) fs--;
        g.font = `800 ${fs}px ${FONT}`;
        lines.forEach((l, j) => g.fillText(l, x + bw / 2, gy + 30 + (gh - 40) / 2 + (j - (lines.length - 1) / 2) * (fs + 6)));
        if (here) {
          g.fillStyle = css(SKY_COLOR);
          g.font = `900 24px ${FONT}`;
          g.fillText(P.here, x + bw / 2, gy + 12);
        }
        if (i < n - 1) {
          g.fillStyle = '#d8e8f6';
          g.font = `900 30px ${FONT}`;
          g.fillText('→', x + bw + 13, gy + 30 + (gh - 40) / 2);
        }
      });
    }
  });
}

// ───────── 나가는 길(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isTransHallOpen('space');
  const body = fill(E.body, { 문: open ? E.go : E.goLobby });
  c.kit.panel({ title: open ? E.title : E.titleLobby, body, kicker: E.kicker, color: open ? 0x7a6ae0 : SKY_COLOR, pos: [W / 2 - OFF, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.72 });
}
