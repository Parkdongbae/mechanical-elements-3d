// 나무 집의 관 방 꾸밈 — 보와 서까래가 드러난 천장(묶음 'wd:ceiling' — 위에서 내려다볼 때 숨긴다), 아래는 창살 무늬 나무 판·위는 한지빛 벽,
// 벽 높은 곳을 두르는 그림 띠(기와지붕·공포·거중기·산), 바닥(구역 색 · 가운데 마루 길 · ★ 마당 테), 연도 띠 넷, 매단 구역 표지,
// 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 길 패널, 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, tagSheet, rng, light, A_COLOR, B_COLOR, C_COLOR, D_COLOR, WOOD_COLOR, WOOD_2 } from './common';
import { TEXT as T } from './data';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_BACK, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
import { yearBand } from '../../../shared/yearBand';

const OFF = 0.1;
const HALF = D / 2;
const LOW = 1.15;
/** 그림 띠의 아래 끝 높이 */
const BAND_Y = 4.85;
const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Part {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  for (const z of ZONES) c.kit.root.add(yearBand({ x: z.x0, length: D - 1.4, width: 1.0, ...T.bands[z.key], color: z.color, bright: c.bright }));
  walls(c);
  gates(c);
  entrance(c);
  c.kit.panel({ title: T.exit.title, body: T.exit.body, kicker: T.exit.kicker, color: WOOD_COLOR, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.62 });
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-19.9, -6.8],
    [-19.2, 6.6],
    [-6.5, -6.8],
    [-6.1, 6.6],
    [4.0, -6.8],
    [8.8, 6.6],
    [22.6, -6.8],
    [23.0, 6.6]
  ] as const)
    light(c, [x, 5.2, z * 0.32], [x, 0.9, z], { intensity: 140, angle: x === 4.0 ? 0.45 : 0.7, hang: H });
  return {};
}

/** 색인이 있는 기하만 푼다(이미 풀린 것을 다시 풀면 경고가 나온다) */
const merged = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = mergeGeometries(flat, false)!;
  for (const g of new Set([...list, ...flat])) g.dispose();
  return out;
};
const bx = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

function wallPlane(len: number, h: number, ux: number, uy: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), uv.getY(k) * (h / uy));
  return geo;
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'wd:ceiling';
  c.kit.root.add(ceil);
  const s = c.bright ? 1 : 0.24;
  const q = (r: number, g: number, b: number): string => `rgb(${r * s},${g * s},${b * s})`;
  // 서까래 사이로 보이는 흰 회벽(가로줄 = 서까래 사이 그늘)
  const tex = canvasTex(256, 256, (g) => {
    g.fillStyle = q(240, 233, 216);
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = q(214, 203, 180);
    g.fillRect(0, 0, 22, 256);
    g.fillRect(234, 0, 22, 256);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const top = new THREE.Mesh(wallPlane(W, D, 0.75, 2).rotateX(Math.PI / 2).translate(0, H - 0.02, 0), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  const wood: THREE.BufferGeometry[] = [];
  // 서까래: 앞뒤로 건너지르는 둥근 나무, 도리 넷 위에 얹힌다
  for (let i = 0; i < 80; i++) wood.push(new THREE.CylinderGeometry(0.075, 0.075, D - 0.1, 8, 1, true).rotateX(Math.PI / 2).translate(-W / 2 + 0.375 + i * 0.75, H - 0.115, 0));
  // 도리(좌우로)
  for (const z of [-9.2, -3.2, 3.2, 9.2]) wood.push(new THREE.CylinderGeometry(0.14, 0.14, W - 0.1, 12, 1, true).rotateZ(Math.PI / 2).translate(0, H - 0.33, z));
  // 보(앞뒤로) — 도리를 받친다
  for (let i = 0; i < 7; i++) wood.push(bx(0.3, 0.42, D - 0.1, -27 + i * 9, H - 0.68, 0));
  const lamps: THREE.BufferGeometry[] = [];
  const rim: THREE.BufferGeometry[] = [];
  for (const z of [-7.0, -1.6, 1.6, 7.0])
    for (let i = 0; i < 6; i++) {
      const x = -22.5 + i * 9;
      rim.push(bx(7.6, 0.08, 0.2, x, 5.9, z));
      lamps.push(new THREE.PlaneGeometry(7.4, 0.14).rotateX(Math.PI / 2).translate(x, 5.855, z));
      for (const dx of [-3.2, 3.2]) rim.push(new THREE.CylinderGeometry(0.01, 0.01, H - 5.94, 6).translate(x + dx, (H + 5.94) / 2, z));
    }
  ceil.add(top, new THREE.Mesh(merged(wood), c.M.timber), new THREE.Mesh(merged(rim), c.M.steelDark));
  const lm = new THREE.Mesh(merged(lamps), c.P.get('wd:lineLamp', () => emissive(0xfff0d8, c.bright ? 1.5 : 1.3)));
  lm.name = 'wd:lamps';
  ceil.add(lm);
  if (!c.bright) {
    for (const x of [-25, -15, -5, 5, 15, 25]) {
      const p = new THREE.PointLight(0xfff0d8, 100, 0, 1.4);
      p.position.set(x, 4.9, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.5);
  }
}

// ───────── 구역 표지(천장에 매단 판, 앞뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#2b2116';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#cfe3b8';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#fffaf0';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 116);
    });
  });
  const geos: THREE.BufferGeometry[] = [];
  const frame: THREE.BufferGeometry[] = [];
  const sy = 4.4;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(3.6, 0.9);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    frame.push(bx(0.04, 0.98, 3.7, sx, sy, 0));
    for (const dz of [-1.75, 1.75]) frame.push(new THREE.CylinderGeometry(0.012, 0.012, H - sy - 0.48, 6).translate(sx, (H + sy + 0.48) / 2, dz));
  });
  c.statics.add(new THREE.Mesh(merged(frame), c.M.steelDark));
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  for (const g of geos) g.dispose();
  m.name = 'wd:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 34;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(71);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 바닥판: 흙빛 네모 돌 한 장 1 m
    for (let z = 0; z < D; z++)
      for (let x = 0; x < W; x++) {
        const v = (r() - 0.5) * 9;
        g.globalAlpha = b ? 0.7 : 0.35;
        g.fillStyle = `rgb(${220 + v},${212 + v},${196 + v})`;
        g.fillRect(x * PX, z * PX, PX, PX);
        g.globalAlpha = b ? 0.35 : 0.3;
        g.strokeStyle = '#9a8c74';
        g.lineWidth = 1.2;
        g.strokeRect(x * PX, z * PX, PX, PX);
      }
    g.fillStyle = css(WOOD_2);
    g.globalAlpha = b ? 0.5 : 0.08;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 20);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 28;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 28);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.11 : 0.08;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 20);
      g.fill();
      g.globalAlpha = b ? 0.7 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 16);
      g.stroke();
    }
    // 가운데 길: 우물마루(긴 귀틀 사이에 짧은 널을 끼운 마루)
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    const ay0 = toZ(-AISLE + 0.3);
    const ah = toZ(AISLE - 0.3) - ay0;
    g.globalAlpha = b ? 0.75 : 0.5;
    g.fillStyle = '#c69a66';
    g.fillRect(ax0, ay0, ax1 - ax0, ah);
    for (let x = ax0; x < ax1; x += 24)
      for (let j = 0; j < 3; j++) {
        const v = (r() - 0.5) * 26;
        g.fillStyle = `rgb(${200 + v},${156 + v},${104 + v})`;
        g.fillRect(x + 1, ay0 + (j * ah) / 3 + 7, 22, ah / 3 - 14);
      }
    g.fillStyle = '#96683a';
    for (let j = 0; j <= 3; j++) g.fillRect(ax0, ay0 + (j * ah) / 3 - 5, ax1 - ax0, 10);
    for (let x = ax0; x < ax1; x += 24 * 9) g.fillRect(x - 5, ay0, 10, ah);
    // ★ 마당: 테 두 줄
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yz0 = toZ(YARD_BACK);
    g.globalAlpha = b ? 0.9 : 0.6;
    g.strokeStyle = css(C_COLOR);
    g.lineWidth = 12;
    g.strokeRect(yx0, yz0, YARD_W * PX, toZ(YARD_FRONT) - yz0);
    g.lineWidth = 3;
    g.strokeRect(yx0 - 14, yz0 - 14, YARD_W * PX + 28, toZ(YARD_FRONT) - yz0 + 28);
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  // 비치는 것 가운데 가장 먼저 그린다 — 나중에 그리면 띠의 글과 바닥에 깔린 빛을 덮어 흐리게 만든다
  m.renderOrder = -1;
  m.name = 'wd:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽 ─────────

/** 그림 띠 한 장(1024 × 256): 산 · 한옥 · 성벽 · 거중기가 이어 간다(이음매 없이 되풀이된다) */
function bandArt(g: CanvasRenderingContext2D, bright: boolean): void {
  g.fillStyle = bright ? '#dfe8d2' : '#1d2a1a';
  g.fillRect(0, 0, 1024, 256);
  const line = (w: number, col: string, ...p: number[]): void => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(p[0]!, p[1]!);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
    g.stroke();
  };
  const poly = (col: string, ...p: number[]): void => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(p[0]!, p[1]!);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
    g.fill();
  };
  const hill = bright ? ['#b9cfa2', '#9dbb85'] : ['#2b3f26', '#35502d'];
  // 산(왼쪽 끝과 오른쪽 끝이 이어진다)
  g.fillStyle = hill[0]!;
  for (const [x, w, h] of [[0, 260, 150], [330, 230, 120], [640, 260, 160], [1024, 260, 150]] as const) {
    g.beginPath();
    g.moveTo(x - w, 216);
    g.quadraticCurveTo(x, 216 - h * 2 + 40, x + w, 216);
    g.fill();
  }
  g.fillStyle = hill[1]!;
  g.fillRect(0, 210, 1024, 46);
  const dark = bright ? '#4b5054' : '#6d747a';
  const wood = bright ? '#9a6236' : '#8a5a33';
  const wall = bright ? '#f7f0de' : '#5b5646';
  // 한옥 두 채
  for (const [x, w] of [[150, 190], [392, 150]] as const) {
    g.fillStyle = wall;
    g.fillRect(x - w / 2 + 14, 150, w - 28, 62);
    for (let i = 0; i <= 4; i++) {
      g.fillStyle = wood;
      g.fillRect(x - w / 2 + 10 + (i * (w - 28)) / 4, 148, 8, 64);
    }
    g.fillStyle = dark;
    g.beginPath();
    g.moveTo(x - w / 2 - 26, 140);
    g.quadraticCurveTo(x - w / 2 + 16, 134, x - w / 2 + 34, 96);
    g.lineTo(x + w / 2 - 34, 96);
    g.quadraticCurveTo(x + w / 2 - 16, 134, x + w / 2 + 26, 140);
    g.lineTo(x + w / 2 + 10, 152);
    g.lineTo(x - w / 2 - 10, 152);
    g.fill();
    line(8, wall, x - w / 2 + 30, 94, x + w / 2 - 30, 94);
  }
  // 성벽
  const st = bright ? '#a89f8f' : '#6f685c';
  g.fillStyle = st;
  g.fillRect(520, 168, 220, 46);
  for (let i = 0; i < 8; i++) g.fillRect(522 + i * 28, 154, 18, 16);
  g.strokeStyle = bright ? '#8a8172' : '#4e493f';
  g.lineWidth = 2;
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 9; i++) g.strokeRect(520 + i * 26 - (j % 2) * 13 + 13, 168 + j * 15, 26, 15);
  // 거중기
  line(8, wood, 800, 214, 822, 92, 906, 92, 928, 214);
  line(9, wood, 806, 92, 922, 92);
  line(9, wood, 822, 150, 906, 150);
  for (let i = 0; i < 4; i++) {
    const x = 834 + i * 20;
    line(2, bright ? '#6b5a2e' : '#d9c08a', x - 5, 100, x - 5, 142);
    line(2, bright ? '#6b5a2e' : '#d9c08a', x + 5, 100, x + 5, 142);
    for (const y of [102, 140]) {
      g.fillStyle = wood;
      g.beginPath();
      g.arc(x, y, 7, 0, Math.PI * 2);
      g.fill();
    }
  }
  poly(st, 834, 162, 894, 162, 894, 192, 834, 192);
  g.fillStyle = wood;
  g.fillRect(0, 0, 1024, 9);
  g.fillRect(0, 247, 1024, 9);
}

function walls(c: Ctx): void {
  const k = c.bright ? 1 : 0.5;
  const col = (r: number, g: number, b: number): string => `rgb(${r * k},${g * k},${b * k})`;
  const plate = canvasTex(256, 256, (g) => {
    g.fillStyle = col(150, 102, 60);
    g.fillRect(0, 0, 256, 256);
    // 창살 무늬(네모 칸에 한지)
    g.fillStyle = col(232, 216, 184);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.fillRect(14 + i * 62, 34 + j * 66, 42, 46);
    g.fillStyle = col(112, 74, 42);
    g.fillRect(0, 6, 256, 10);
    g.fillRect(0, 238, 256, 12);
  });
  const panel = canvasTex(256, 256, (g) => {
    const s = c.bright ? 1 : 0.27;
    const q = (r: number, gg: number, b: number): string => `rgb(${r * s},${gg * s},${b * s})`;
    g.fillStyle = q(243, 237, 222);
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = q(222, 212, 190);
    g.lineWidth = 4;
    g.strokeRect(0, 0, 256, 256);
  });
  for (const t of [plate, panel]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('wd:wainscot', () => new THREE.MeshStandardMaterial({ map: plate, roughness: 0.75 }));
  const upper = c.P.get('wd:wallPanel', () => new THREE.MeshStandardMaterial({ map: panel, roughness: 0.95 }));
  const frieze = canvasTex(1024, 256, (g) => bandArt(g, c.bright));
  frieze.wrapS = THREE.RepeatWrapping;
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const art: THREE.BufferGeometry[] = [];
  const top = 6.3;
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    const [ux, uy] = list === lo ? [1.2, LOW] : list === art ? [len / Math.round(len / 5.8), y1 - y0] : [2.2, 1.7];
    list.push(wallPlane(len, y1 - y0, ux, uy).rotateY(rot).translate(x, (y0 + y1) / 2, z));
  };
  const rail: THREE.BufferGeometry[] = [];
  const foot: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    const z = s * (HALF - 0.045);
    put(lo, W - 0.1, 0, LOW, rot, 0, z);
    put(up, W - 0.1, LOW, BAND_Y, rot, 0, z);
    put(art, W - 0.1, BAND_Y, top, rot, 0, z);
    put(up, W - 0.1, top, H - 0.02, rot, 0, z);
    rail.push(bx(W - 0.1, 0.07, 0.08, 0, LOW, s * (HALF - 0.07)));
    foot.push(bx(W - 0.1, 0.16, 0.06, 0, 0.08, s * (HALF - 0.06)));
    // 벽에 반쯤 드러난 기둥(천장의 보 밑)
    for (let i = 0; i < 7; i++) rail.push(bx(0.3, BAND_Y - 0.03, 0.12, -27 + i * 9, BAND_Y / 2, s * (HALF - 0.1)));
  }
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    const len = HALF - 2.2;
    for (const s of [-1, 1]) {
      const z = s * (2.2 + len / 2);
      put(lo, len, 0, LOW, rot, xw, z);
      put(up, len, LOW, BAND_Y, rot, xw, z);
      rail.push(bx(0.08, 0.07, len, sx * (W / 2 - 0.07), LOW, z));
    }
    put(up, 4.4, 4.0, BAND_Y, rot, xw, 0);
    put(art, D - 0.1, BAND_Y, top, rot, xw, 0);
    put(up, D - 0.1, top, H - 0.02, rot, xw, 0);
  }
  c.statics.add(new THREE.Mesh(merged(lo), lower), new THREE.Mesh(merged(up), upper), new THREE.Mesh(merged(rail), c.M.timber), new THREE.Mesh(merged(foot), c.M.steelDark));
  const sm = new THREE.Mesh(merged(art), new THREE.MeshBasicMaterial({ map: frieze, toneMapped: false }));
  sm.name = 'wd:frieze';
  c.kit.root.add(sm);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -5.4], yaw: Math.PI / 2, color: WOOD_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.1], yaw: Math.PI / 2, color: WOOD_COLOR }
    ],
    0.13
  );
  t.name = 'wd:entryTags';
  c.kit.root.add(t);
}

// ───────── 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.65, 0.08), c.M.timber);
    post.position.set(x, 1.325, z + (s * w) / 2);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.16), c.M.steelDark);
    foot.position.set(x, 0.04, z + (s * w) / 2);
    c.statics.add(post, foot);
  }
  c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  for (const z of ZONES) {
    const x = z.x0 + 1.0;
    const gz = 9.3;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.6);
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x + s * 0.06, gz], rotY: (s * Math.PI) / 2, width: 2.5, y: 1.72, ratio: 0.66 });
  }
}

function entrance(c: Ctx): void {
  const x = -27.2;
  const z = 4.6;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: WOOD_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: WOOD_COLOR,
    pos: [x + 0.07, z],
    rotY: Math.PI / 2,
    width: 2.5,
    y: 1.62,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      ZONES.forEach((zz, i) => {
        const bw = gw / 4;
        const x0 = gx + i * bw;
        g.fillStyle = css(zz.color);
        roundRect(g, x0 + 4, gy + 10, bw - 8, gh - 20, 10);
        g.fill();
        g.fillStyle = '#17120a';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const words = T.zones[i]!.t.split(' ');
        const half = Math.ceil(words.length / 2);
        const lines = [words.slice(0, half).join(' '), words.slice(half).join(' ')];
        let fs = 28;
        for (const l of lines) {
          g.font = `800 ${fs}px ${FONT}`;
          while (fs > 14 && g.measureText(l).width > bw - 24) g.font = `800 ${--fs}px ${FONT}`;
        }
        lines.forEach((l, j) => g.fillText(l, x0 + bw / 2, gy + gh / 2 - 20 + (j - 0.5) * (fs + 6)));
        g.font = `700 20px ${FONT}`;
        g.fillText(T.zones[i]!.k, x0 + bw / 2, gy + gh / 2 + 44);
      });
    }
  });
}

function rowsDraw(rows: [string, string][], color: number, split: number) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(104, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillStyle = css(color);
      let fa = 28;
      g.font = `800 ${fa}px ${FONT}`;
      while (fa > 16 && g.measureText(a).width > gw * split - 26) g.font = `800 ${--fa}px ${FONT}`;
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#fffaf0';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 15 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

/** 합친 벽 판 앞면을 빛을 받지 않는 재질로 바꾼다(가까운 등불이 비쳐 글을 하얗게 가리지 않게). mergeKitPanels 뒤에 부른다 */
export function matteFaces(root: THREE.Object3D, name: string): void {
  root.getObjectByName(name)?.traverse((o) => {
    const face = o as THREE.Mesh;
    const m = face.material;
    if (!face.isMesh || !(m instanceof THREE.MeshStandardMaterial) || !m.map || m.emissiveMap !== m.map) return;
    face.material = new THREE.MeshBasicMaterial({ map: m.map });
    m.dispose();
  });
}

/** 벽 패널 셋. 체험하는 동안 함께 숨길 수 있게 따로 합친다('wd:walls', kit.ts 의 words) */
export function wallPanels(c: Ctx): void {
  // 벽 패널: 구들의 낱말(첫째 구역 북쪽 벽) · 뼈대의 낱말(둘째 구역 북쪽 벽) · 화성을 쌓은 때(셋째 구역 남쪽 벽)
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, side: number, split: number, ratio: number): void => {
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, side * (HALF - OFF - 0.05)], rotY: side > 0 ? Math.PI : 0, width: 3.2, y: 2.9, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.words, 0xf0b860, -19.9, -1, 0.2, 0.62);
  put(T.path, 0xa9d58c, -6.5, -1, 0.2, 0.62);
  put(T.years, 0xd3bdf2, 8.0, 1, 0.24, 0.54);
}
