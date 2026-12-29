// 아치와 돔의 관 방 꾸밈(주인): 사암 마름돌 벽과 벽 기둥(띠 아치가 내려앉는 자리), 둥근 볼트 천장과 띠 아치(묶음 'arch:ceiling' — 위에서 내려다볼 때 숨긴다),
// 첫째·둘째 구역 경계를 가로지르는 큰 돌 아치(쐐기 꼴 돌 열일곱 + 이맛돌, 걸어서 지나감 — 위에서도 보인다), 천장에 매단 구역 표지,
// 사암 판석 바닥(구역 색 구획·가운데 판석 길·「그래서 → 다음」 화살표·아치 쌓기 마당 바닥), 주제 띠 넷(연도 없음),
// 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 패널 넷(기둥 발명품 여섯 물음 자리 둘·힘의 색 약속·힘의 줄기), 나가는 길 패널,
// 빈자리를 채우는 이름 없는 소품(돌 깎는 작업대·나무 홍예틀·쌓아 둔 쐐기 꼴 돌·돌덩이).

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, wedgeGeo, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, ARCH_COLOR, ARCH_2, PUSH, PULL, arrow2d, pushPair2d, pullPair2d } from './common';
import { TEXT, fill } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, VAULT_SPRING, VAULT_CROWN, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, BIG_ARCH_X, BIG_ARCH_PIER, YARD_X, YARD_FRONT, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';
import { isBuildHallOpen } from '../../registry';

const T = TEXT;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.1;
/** 벽 기둥 x(북·남 벽 앞, 띠 아치가 내려앉는 자리) */
const PIL_X = [-27, -21, -15, -9, -3, 3, 9, 15, 21, 27];
/** 볼트 천장 원: 반지름·가운데 높이·벽까지의 반각 */
const HALF = D / 2;
const V_RISE = VAULT_CROWN - VAULT_SPRING;
const V_R = (HALF * HALF + V_RISE * V_RISE) / (2 * V_RISE);
const V_CY = VAULT_CROWN - V_R;
const V_PHI = Math.asin(HALF / V_R);
/** 큰 돌 아치: 솟는 높이·안쪽 꼭대기 높이·돌 두께·앞뒤 깊이 */
const BA_SPRING = 3.0;
const BA_CROWN = 6.3;
const BA_THICK = 0.62;
const BA_DEPTH = 1.4;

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
  bigArch(c);
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 마름돌 무늬 ─────────

/** 사암 마름돌 무늬(가로 줄눈 + 엇갈린 세로 줄눈). rows 줄 · 한 줄에 cols 개 */
function ashlarTexture(bright: boolean, rows: number, cols: number, seed: number): THREE.CanvasTexture {
  const t = canvasTex(512, 512, (g) => {
    g.fillStyle = bright ? '#b49a78' : '#5a4834';
    g.fillRect(0, 0, 512, 512);
    const r = rng(seed);
    const bh = 512 / rows;
    const bw = 512 / cols;
    const base = bright ? [226, 202, 164] : [128, 104, 78];
    for (let i = 0; i < rows; i++) {
      const off = (i % 2) * (bw / 2);
      for (let x = -bw; x < 512 + bw; x += bw) {
        const v = 0.9 + r() * 0.14;
        const warm = (r() - 0.5) * 14;
        g.fillStyle = `rgb(${Math.round(base[0]! * v + warm)},${Math.round(base[1]! * v)},${Math.round(base[2]! * v - warm)})`;
        g.fillRect(x + off + 2.5, i * bh + 2.5, bw - 5, bh - 5);
        // 돌 결(옅은 가로 줄)
        g.globalAlpha = 0.18;
        g.fillStyle = bright ? '#9c8262' : '#3e3020';
        for (let k = 0; k < 3; k++) g.fillRect(x + off + 6, i * bh + 6 + r() * (bh - 12), bw - 12, 1.2);
        g.globalAlpha = 1;
      }
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 판 하나(가로 len, 높이 h, 앞면 +z) — 텍스처 한 장이 가로 ux m × 세로 uy m 가 되게 UV 를 늘린다 */
function wallPlane(len: number, h: number, ux: number, uy: number, v0 = 0): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), v0 + uv.getY(k) * (h / uy));
  return geo;
}

// ───────── 천장: 둥근 볼트 + 띠 아치 ─────────

/** 볼트 면(안쪽을 봄): x0 ~ x1, 원 가운데 높이 V_CY, 반지름 V_R, 벽까지 ±V_PHI */
function vaultGeo(x0: number, x1: number, n = 28): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const nx = 2;
  for (let j = 0; j <= n; j++) {
    const p = -V_PHI + (2 * V_PHI * j) / n;
    const y = V_CY + V_R * Math.cos(p);
    const z = V_R * Math.sin(p);
    for (let i = 0; i <= nx; i++) {
      const x = x0 + ((x1 - x0) * i) / nx;
      pos.push(x, y, z);
      nor.push(0, -Math.cos(p), -Math.sin(p));
      uv.push(x / 3.2, (V_R * p) / 1.6);
    }
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const cc = a + nx + 1;
      const d = cc + 1;
      idx.push(a, b, cc, b, d, cc);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'arch:ceiling';
  c.kit.root.add(ceil);
  const vm = c.P.get('arch:vault', () => new THREE.MeshStandardMaterial({ map: ashlarTexture(c.bright, 4, 3, 17), roughness: 0.92, side: THREE.DoubleSide }));
  const vault = new THREE.Mesh(vaultGeo(-W / 2 + 0.05, W / 2 - 0.05), vm);
  vault.name = 'arch:vault';
  ceil.add(vault);
  // 띠 아치(벽 기둥 위에서 볼트 안쪽을 따라 도는 돌 띠)
  const rib = c.M.stoneDark;
  const geos: THREE.BufferGeometry[] = [];
  for (const x of PIL_X) {
    const g = wedgeGeo(V_R - 0.34, V_R - 0.02, Math.PI / 2 - V_PHI, Math.PI / 2 + V_PHI, 0.46, 0, 30, false);
    g.rotateY(Math.PI / 2);
    g.translate(x, V_CY, 0);
    geos.push(g);
  }
  const ribs = new THREE.Mesh(mergeGeometries(geos, false)!, rib);
  ceil.add(ribs);
  // 볼트가 솟는 자리의 돌림띠(북·남 벽)
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.22, 0.34), c.M.stoneLight);
    m.position.set(0, VAULT_SPRING - 0.06, s * (HALF - 0.17));
    ceil.add(m);
  }
  // 서·동 끝벽의 반달 면(볼트 아래, 벽 쪽 5.0 m 위) — 마름돌 무늬
  const lun = c.P.get('arch:lunette', () => new THREE.MeshStandardMaterial({ map: ashlarTexture(c.bright, 8, 4, 23), roughness: 0.9 }));
  for (const sx of [-1, 1]) {
    const sh = new THREE.Shape();
    const n = 24;
    sh.moveTo(-HALF, VAULT_SPRING);
    for (let j = 0; j <= n; j++) {
      const p = -V_PHI + (2 * V_PHI * j) / n;
      sh.lineTo(V_R * Math.sin(p), V_CY + V_R * Math.cos(p));
    }
    sh.lineTo(HALF, VAULT_SPRING);
    sh.closePath();
    const g = new THREE.ShapeGeometry(sh, 1);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, p.getX(k) / 3.2, p.getY(k) / 3.2);
    g.rotateY(sx < 0 ? Math.PI / 2 : -Math.PI / 2);
    g.translate(sx * (W / 2 - 0.05), 0, 0);
    ceil.add(new THREE.Mesh(g, lun));
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  // 어두운 방: 볼트 아래 따뜻한 점 조명
  if (!c.bright) {
    for (const [x, k] of [
      [-27, 200],
      [-19, 280],
      [-8, 300],
      [1, 300],
      [10, 300],
      [19, 300],
      [26, 260]
    ] as const) {
      const p = new THREE.PointLight(0xffd8a8, k * 0.45, 0, 1.4);
      p.position.set(x, 6.6, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.5);
  }
}

// ───────── 구역 표지(천장에 매단 판, 앞뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const cols = ZONES.map((z) => z.color);
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#211a14';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 54px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#faf5ee';
      let fs = 72;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'arch:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const sy = 5.9;
  const top = VAULT_CROWN - 0.05;
  ZONES.forEach((z, i) => {
    // 첫째 구역 표지는 큰 돌 아치와 겹치지 않게 서쪽으로
    const sx = (z.x0 + z.x1) / 2 + (z.key === 'A' ? -1.4 : 0);
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.06, 4.06), c.M.woodDark);
    back.position.set(sx, sy, 0);
    frame.add(back);
    for (const dz of [-1.7, 1.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.53), 4), c.M.iron);
      w.position.set(sx, (top + sy + 0.53) / 2, dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.75, roughness: 0.4 })));
}

// ───────── 바닥: 사암 판석 + 구역 색 구획 · 가운데 판석 길 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(41);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 판석(엇갈린 1.2 × 0.8 m 판) — 옅은 얼룩과 줄눈
    for (let zi = 0; zi * 0.8 < D; zi++) {
      const off = (zi % 3) * 0.4;
      for (let x = -off; x < W; x += 1.2) {
        const v = r();
        g.globalAlpha = b ? 0.1 + v * 0.08 : 0.08 + v * 0.06;
        g.fillStyle = v > 0.5 ? '#c9a878' : '#a98a62';
        g.fillRect(x * PX + 2, zi * 0.8 * PX + 2, 1.2 * PX - 4, 0.8 * PX - 4);
      }
    }
    g.globalAlpha = b ? 0.22 : 0.16;
    g.strokeStyle = b ? '#7a6248' : '#d8c0a0';
    g.lineWidth = 2;
    for (let zi = 0; zi * 0.8 <= D; zi++) {
      g.beginPath();
      g.moveTo(0, zi * 0.8 * PX);
      g.lineTo(W * PX, zi * 0.8 * PX);
      g.stroke();
    }
    // 들어가는 곳(옅은 모래)
    g.fillStyle = css(ARCH_2);
    g.globalAlpha = b ? 0.3 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.12 : 0.07;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = b ? 0.65 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 30);
      g.stroke();
    }
    // 가운데 판석 길(밝은 큰 판석 두 줄)
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.55 : 0.32;
    g.fillStyle = b ? '#efe0c4' : '#7d6650';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.5 : 0.4;
    g.strokeStyle = b ? '#8c7254' : '#c8ae88';
    g.lineWidth = 3;
    for (let x = X_A + 0.8; x < X_END - 2.2; x += 1.6) {
      g.beginPath();
      g.moveTo(toX(x), toZ(-AISLE));
      g.lineTo(toX(x), toZ(AISLE));
      g.stroke();
    }
    g.beginPath();
    g.moveTo(ax0, toZ(0));
    g.lineTo(ax1, toZ(0));
    g.stroke();
    // 가장자리 돌 띠
    g.globalAlpha = b ? 0.8 : 0.6;
    g.fillStyle = css(ARCH_COLOR);
    for (const zz of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 「그래서 → 다음」 화살표(판석 길 가운데, 서 → 동)
    const arrows: [number, boolean][] = [];
    for (let x = X_A + 1.8; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.3)) continue;
      arrows.push([x, ZONES.some((z) => x > z.x0 && x - z.x0 < 3.4)]);
    }
    g.globalAlpha = b ? 0.95 : 0.8;
    for (const [x, label] of arrows) {
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = b ? '#6a4a26' : '#f4ead8';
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
    // 길 이름(시작점, 동쪽을 보는 사람이 읽게)
    g.save();
    g.translate(toX(X_A + 1.0), toZ(0));
    g.rotate(Math.PI / 2);
    g.fillStyle = b ? '#6a4a26' : '#f4ead8';
    g.font = `900 ${Math.round(0.34 * PX)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(T.laneTag, 0, 0);
    g.restore();
    // 아치 쌓기 마당 바닥(옅은 나무색 판 + 테두리)
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yx1 = toX(YARD_X + YARD_W / 2);
    g.globalAlpha = b ? 0.22 : 0.14;
    g.fillStyle = css(B_COLOR);
    g.fillRect(yx0, toZ(-12.6), yx1 - yx0, toZ(YARD_FRONT) - toZ(-12.6));
    g.globalAlpha = b ? 0.85 : 0.7;
    g.strokeStyle = css(B_COLOR);
    g.lineWidth = 8;
    g.strokeRect(yx0, toZ(-12.6), yx1 - yx0, toZ(YARD_FRONT) - toZ(-12.6));
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const tmesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  tmesh.rotation.x = -Math.PI / 2;
  tmesh.position.y = 0.006;
  tmesh.renderOrder = -1;
  tmesh.name = 'arch:floorTint';
  c.kit.root.add(tmesh);
}

// ───────── 주제 띠 넷(연도 없음, 공용 yearBand) ─────────

function bands(c: Ctx): void {
  const list: [number, { text: string }, number][] = [
    [X_A, T.bands.A, A_COLOR],
    [X_B, T.bands.B, B_COLOR],
    [X_C, T.bands.C, C_COLOR],
    [X_D, T.bands.D, D_COLOR]
  ];
  // 큰 돌 아치 자리(x = −12)는 기둥 사이로만 띠를 놓는다
  for (const [x, bb, color] of list) c.kit.root.add(yearBand({ x, length: x === BIG_ARCH_X ? BIG_ARCH_PIER * 2 - 0.4 : D - 1.4, width: 1.0, text: bb.text, color, bright: c.bright }));
}

// ───────── 벽: 사암 마름돌 + 벽 기둥 ─────────

function walls(c: Ctx): void {
  const ash = c.P.get('arch:ashlar', () => new THREE.MeshStandardMaterial({ map: ashlarTexture(c.bright, 8, 4, 11), roughness: 0.9, metalness: 0 }));
  const gs: THREE.BufferGeometry[] = [];
  const base = 0.4;
  const put = (len: number, h: number, rot: number, x: number, y0: number, z: number): void => {
    const geo = wallPlane(len, h, 3.2, 3.2, y0 / 3.2);
    geo.rotateY(rot);
    geo.translate(x, y0 + h / 2, z);
    gs.push(geo);
  };
  // 북·남 벽(볼트가 솟는 자리까지)
  for (const s of [-1, 1]) put(W - 0.1, VAULT_SPRING - base, s > 0 ? Math.PI : 0, 0, base, s * (HALF - 0.045));
  // 서·동 벽(문 자리 |z| < 2.2 는 문 높이까지 비움)
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    for (const s of [-1, 1]) {
      const len = HALF - 2.2;
      put(len, VAULT_SPRING - base, rot, xw, base, s * (2.2 + len / 2));
    }
    put(4.4, VAULT_SPRING - 4.0, rot, xw, 4.0, 0);
  }
  const wm = new THREE.Mesh(mergeGeometries(gs, false)!, ash);
  wm.name = 'arch:walls';
  c.statics.add(wm);
  const g = new THREE.Group();
  // 아래 굽돌(조금 내민 짙은 돌 띠)
  for (const s of [-1, 1]) {
    const sk = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, base, 0.14), c.M.stoneDark);
    sk.position.set(0, base / 2, s * (HALF - 0.07));
    g.add(sk);
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = HALF - 2.2;
      const sk = new THREE.Mesh(new THREE.BoxGeometry(0.14, base, len), c.M.stoneDark);
      sk.position.set(sx * (W / 2 - 0.07), base / 2, s * (2.2 + len / 2));
      g.add(sk);
    }
  }
  // 벽 기둥(띠 아치가 내려앉는 자리) + 머리 돌
  for (const s of [-1, 1]) {
    const z = s * (HALF - 0.2);
    for (const x of PIL_X) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.56, VAULT_SPRING - 0.2, 0.32), c.M.stone);
      p.position.set(x, (VAULT_SPRING - 0.2) / 2, z);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.42), c.M.stoneLight);
      cap.position.set(x, VAULT_SPRING - 0.2, z);
      g.add(p, cap);
      c.kit.collider.addBox(x, z, 0.32, 0.22);
    }
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
  // 들어가는 곳 양옆 벽(서쪽 벽, 동쪽을 본다): 관 이름 판
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -4.6], yaw: Math.PI / 2, color: ARCH_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.4], yaw: Math.PI / 2, color: ARCH_COLOR }
    ],
    0.2
  );
  t.name = 'arch:entryTags';
  c.kit.root.add(t);
}

// ───────── 큰 돌 아치(첫째·둘째 구역 경계, 방을 가로지름) ─────────

function bigArch(c: Ctx): void {
  const span = BIG_ARCH_PIER;
  const rise = BA_CROWN - BA_SPRING;
  const R = (span * span + rise * rise) / (2 * rise);
  const cy = BA_CROWN - R;
  const half = Math.asin(span / R);
  const N = 17;
  const step = (2 * half) / N;
  const x = BIG_ARCH_X;
  const list: THREE.BufferGeometry[] = [];
  const keyList: THREE.BufferGeometry[] = [];
  for (let i = 0; i < N; i++) {
    const a0 = Math.PI / 2 - half + i * step;
    const g = wedgeGeo(R, R + BA_THICK, a0, a0 + step, BA_DEPTH, 0.004, 3);
    g.rotateY(Math.PI / 2);
    g.translate(x, cy, 0);
    (i === (N - 1) / 2 ? keyList : list).push(g);
  }
  const stones = new THREE.Mesh(mergeGeometries(list, false)!, c.M.stone);
  const key = new THREE.Mesh(mergeGeometries(keyList, false)!, c.M.stoneLight);
  stones.name = 'arch:bigArch';
  c.statics.add(stones, key);
  // 기둥(벽까지) + 기둥 머리 돌 + 굽돌
  const pierLen = HALF - span;
  for (const s of [-1, 1]) {
    const zc = s * (span + pierLen / 2);
    const y0 = cy + Math.sqrt(R * R - span * span);
    const p = new THREE.Mesh(new THREE.BoxGeometry(BA_DEPTH, y0 - 0.2, pierLen), c.M.stone);
    p.position.set(x, (y0 - 0.2) / 2 + 0.2, zc);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(BA_DEPTH + 0.24, 0.2, pierLen + 0.1), c.M.stoneDark);
    foot.position.set(x, 0.1, zc + s * 0.05);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(BA_DEPTH + 0.2, 0.2, pierLen + 0.12), c.M.stoneLight);
    cap.position.set(x, y0 - 0.1, zc + s * 0.06);
    c.statics.add(p, foot, cap);
    c.kit.collider.addBox(x, zc, BA_DEPTH / 2 + 0.12, pierLen / 2 + 0.05);
  }
}

// ───────── 소품(이름표 없음, 움직이지 않음) ─────────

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
  const r = rng(37);
  // 돌 깎는 작업대(들어가는 곳 북쪽 벽 앞): 나무 판 + 다리 + 반쯤 깎은 쐐기 꼴 돌 + 망치·정
  {
    const [x, z] = [-27.4, -11.6];
    add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.9), M.wood), x, 0.78, z);
    for (const dx of [-0.98, 0.98]) for (const dz of [-0.36, 0.36]) add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.74, 0.12), M.woodDark), x + dx, 0.37, z + dz);
    add(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.1), M.woodDark), x, 0.22, z);
    const w = new THREE.Mesh(wedgeGeo(0.9, 1.25, Math.PI / 2 - 0.16, Math.PI / 2 + 0.16, 0.42, 0, 4), M.stone);
    add(w, x - 0.3, 0.83 - 0.9, z, 0, 0.3);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.36), M.stoneLight), x + 0.55, 0.97, z + 0.05, 0, -0.2);
    // 망치(나무 자루 + 쇠 머리)·정
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6), M.wood), x + 0.2, 0.85, z + 0.3, 0, 0, Math.PI / 2);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.14), M.iron), x + 0.38, 0.85, z + 0.3);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.22, 6), M.iron), x + 0.05, 0.84, z + 0.18, 0, 0, Math.PI / 2 - 0.2);
    // 돌 부스러기
    for (let i = 0; i < 9; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.04 + r() * 0.06, 0.02, 0.04 + r() * 0.05), M.stoneLight), x - 0.6 + r() * 1.4, 0.012, z + 0.55 + r() * 0.3, 0, r() * 3);
    col.addBox(x, z, 1.2, 0.55);
  }
  // 나무 홍예틀(셋째 구역 남쪽 벽 앞): 반원 틀 + 살 + 받침 다리
  {
    const [x, z] = [16.6, 11.6];
    const R = 1.0;
    const tg: THREE.BufferGeometry[] = [];
    const rim = wedgeGeo(R - 0.1, R, 0, Math.PI, 0.12, 0, 18, false);
    rim.translate(0, 0.7, 0);
    tg.push(rim);
    const rim2 = rim.clone();
    rim2.translate(0, 0, 0.5);
    tg.push(rim2);
    for (let k = 0; k <= 6; k++) {
      const a = (Math.PI * k) / 6;
      const s = new THREE.CylinderGeometry(0.03, 0.03, R - 0.12, 5);
      s.rotateZ(a - Math.PI / 2);
      s.translate((Math.cos(a) * (R - 0.12)) / 2, 0.7 + (Math.sin(a) * (R - 0.12)) / 2, 0.25);
      tg.push(s);
    }
    const bar = new THREE.BoxGeometry(2.1, 0.1, 0.62);
    bar.translate(0, 0.65, 0.25);
    tg.push(bar);
    for (const dx of [-0.9, 0.9]) {
      const leg = new THREE.BoxGeometry(0.1, 0.6, 0.1);
      leg.translate(dx, 0.3, 0.25);
      tg.push(leg);
    }
    const fr = new THREE.Mesh(mergeGeometries(tg.map((q) => q.toNonIndexed()), false)!, M.wood);
    add(fr, x, 0, z - 0.25, 0, Math.PI, 0);
    col.addBox(x, z - 0.25, 1.15, 0.45);
  }
  // 쌓아 둔 쐐기 꼴 돌(첫째 구역 남쪽 벽 앞 · 넷째 구역 북쪽 벽 앞)
  const pile = (x: number, z: number, n: number, seed: number): void => {
    const rr = rng(seed);
    for (let i = 0; i < n; i++) {
      const layer = Math.floor(i / 3);
      const w = new THREE.Mesh(wedgeGeo(0.5, 0.82, Math.PI / 2 - 0.2, Math.PI / 2 + 0.2, 0.36, 0, 3), i % 4 === 0 ? M.stoneLight : M.stone);
      add(w, x + ((i % 3) - 1) * 0.42 + (rr() - 0.5) * 0.05, layer * 0.34 - 0.5, z + (rr() - 0.5) * 0.06, 0, Math.PI / 2 + (rr() - 0.5) * 0.08, 0);
    }
    col.addBox(x, z, 0.75, 0.4);
  };
  pile(-14.2, 11.8, 7, 5);
  pile(26.4, -11.8, 5, 9);
  // 돌덩이와 나무 쐐기(셋째 구역 북쪽 벽 앞)
  for (const [x, z, s] of [
    [6.8, -11.9, 0.5],
    [7.4, -11.6, 0.36],
    [7.0, -11.1, 0.28]
  ] as const) {
    add(new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), M.stoneDark), x, s * 0.72, z, r(), r(), r());
  }
  col.addCircle(7.1, -11.6, 0.8);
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
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.7, 0.1), c.M.woodDark);
    post.position.set(px, 1.35, pz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.6 : 0.16, 0.12, axis === 'x' ? 0.16 : 0.6), c.M.stoneDark);
    foot.position.set(px, 0.06, pz);
    c.statics.add(post, foot);
  }
  if (axis === 'x') c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
  else c.kit.collider.addBox(x, z, w / 2 + 0.1, 0.18);
}

function gates(c: Ctx): void {
  const gz = 10.4;
  for (const z of ZONES) {
    // 둘째 구역 입구는 큰 돌 아치 기둥에 닿지 않게 조금 동쪽으로
    const x = z.x0 + (z.key === 'B' ? 1.4 : 0.95);
    const g = T.gates[z.key];
    stand(c, x, gz, 'x', 2.8);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.07, gz], rotY: -Math.PI / 2, width: 2.7, y: 1.6, ratio: 0.72 });
  }
}

// ───────── 들어가는 글 + 관람 순서 지도 ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  const x = -23.6;
  stand(c, x, 0, 'x', 2.7);
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: ARCH_COLOR, pos: [x - 0.07, 0], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 1.0 });
  // 뒷면(동쪽에서 돌아오는 사람): 관람 순서 지도
  k.panel({
    title: T.walk,
    color: ARCH_COLOR,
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
        g.fillStyle = '#140f0a';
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
        const lines = colW < 230 && words.length > 1 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [T.zones[i]!.t];
        lines.forEach((l) => fit(l));
        lines.forEach((l, j) => g.fillText(l, cx, gy + gh / 2 - 18 + (j - (lines.length - 1) / 2) * (fs + 4)));
        g.font = `700 ${Math.min(20, fs)}px ${FONT}`;
        g.fillText(T.zones[i]!.k, cx, gy + gh / 2 + 38);
      }
    }
  });
}

// ───────── 벽 패널: 여섯 물음 자리 둘(북쪽 벽) · 힘의 색 약속 · 힘의 줄기(남쪽 벽) ─────────

function rowsDraw(rows: [string, string][], color: number, split = 0.46, colorA?: (i: number) => string) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(64, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.fillStyle = colorA?.(i) ?? css(color);
      let fa = 26;
      g.font = `800 ${fa}px ${FONT}`;
      while (fa > 16 && g.measureText(a).width > gw * split - 26) g.font = `800 ${--fa}px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#f6f0e8';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 16 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

function wallPanels(c: Ctx): void {
  const k = c.kit;
  const nz = -D / 2 + OFF + 0.05;
  const sz = D / 2 - OFF - 0.05;
  k.panel({ title: T.wallA.title, kicker: T.wallA.kicker, color: A_COLOR, pos: [-18.0, nz], rotY: 0, width: 3.0, y: 2.4, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallA.rows, A_COLOR, 0.42) });
  k.panel({ title: T.wallB.title, kicker: T.wallB.kicker, color: C_COLOR, pos: [12.0, nz], rotY: 0, width: 3.0, y: 2.4, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallB.rows, C_COLOR, 0.42) });
  // 힘의 색 약속(첫째 구역 남쪽 벽) — 붉은 누르는 힘은 마주 보는 화살표, 푸른 당기는 힘은 벌어지는 화살표
  const F = T.force;
  k.panel({
    title: F.title,
    kicker: F.kicker,
    color: ARCH_COLOR,
    pos: [-24.0, sz],
    rotY: Math.PI,
    width: 3.0,
    y: 2.4,
    ratio: 0.78,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const top = gy;
      const ah = 70;
      // 위: 두 화살표 그림
      pushPair2d(g, gx + gw * 0.25, top + ah / 2, 12, 70, css(PUSH), 9);
      pullPair2d(g, gx + gw * 0.75, top + ah / 2, 12, 70, '#5c9cff', 9);
      rowsDraw(F.rows, ARCH_COLOR, 0.34, (i) => (i === 0 ? css(PUSH) : i === 1 ? '#5c9cff' : css(ARCH_COLOR)))(g, gx, gy + ah + 8, gw, gh - ah - 8);
      void PULL;
    }
  });
  // 힘의 줄기(둘째 구역 남쪽 벽)
  const P = T.power;
  k.panel({
    title: P.title,
    kicker: P.kicker,
    color: D_COLOR,
    pos: [0.0, sz],
    rotY: Math.PI,
    width: 3.0,
    y: 2.45,
    ratio: 0.6,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const n = P.steps.length;
      const bw = (gw - (n - 1) * 26) / n;
      P.steps.forEach((s, i) => {
        const x = gx + i * (bw + 26);
        const here = i === 1 || i === 2;
        const next = i === n - 1;
        g.fillStyle = here ? css(ARCH_COLOR) : 'rgba(255,255,255,0.1)';
        roundRect(g, x, gy + 30, bw, gh - 40, 14);
        g.fill();
        g.fillStyle = '#faf5ee';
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
        if (here || next) {
          g.fillStyle = here ? css(ARCH_COLOR) : '#cfe6c0';
          g.font = `900 24px ${FONT}`;
          g.fillText(here ? P.here : P.next, x + bw / 2, gy + 12);
        }
        if (i < n - 1) {
          g.fillStyle = '#f0dcc4';
          g.font = `900 30px ${FONT}`;
          g.fillText('→', x + bw + 13, gy + 30 + (gh - 40) / 2);
        }
      });
    }
  });
  void arrow2d;
}

// ───────── 나가는 길(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isBuildHallOpen('wood');
  const body = fill(E.body, { 문: open ? E.go : E.goLobby });
  c.kit.panel({ title: open ? E.title : E.titleLobby, body, kicker: E.kicker, color: 0x5e8c46, pos: [W / 2 - OFF - 0.05, -5.2], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.8 });
}

void H;
