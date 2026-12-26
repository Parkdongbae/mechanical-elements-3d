// 작은 생명과 감염병의 관 방 꾸밈: 옛 실험실 — 크림색 회벽과 짙은 나무 판벽, 큰 아치 창(밝을 때 낮 하늘, 어두울 때 밤 하늘), 나무 격자 천장과 매단 둥근 등(묶음 'germ:ceiling' — 위에서 내려다볼 때 숨긴다),
// 두 색 네모 돌바닥(구역 구획·「그래서 → 다음」 화살표·★ 실험대 마당), 천장에 매단 구역 표지, 구역 띠 넷, 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 판 셋, 나가는 길 패널,
// 벽 앞 꾸밈: 실험대, 유리병 선반, 서랍장, 책장. 모두 움직이지 않아 한 덩어리로 합친다(글자 없음).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, canvasTex, tagSheet, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, GERM_COLOR, GERM_2 } from './common';
import { TEXT, fill } from './data';
import { PAINTED, boxG, cylG, latheG, mergeGeos, paint, paintAll, rodG, sphG } from './kit';
import type { Zone, ZoneKey } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';
import { isBioHallOpen } from '../../registry';

const T = TEXT;
const OFF = 0.1;
const HALF = D / 2;
const NEXT_COLOR = 0x4a7fcc;
/** 나무 판벽 높이 */
const BASE = 1.2;
/** 아치 창 가운데 x(북쪽·남쪽 벽) */
const WIN_N = [-22.4, -18.6, -14.8, -7.2, -3.4, 4.2, 8, 11.8, 23.4];
const WIN_S = [-23, -15.6, -8.4, 0.2, 8.2, 11.2, 19.4, 22.8];

const ZONES: { key: ZoneKey; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  for (const z of ZONES) {
    const band = yearBand({ x: z.x0, length: D - 1.4, width: 1.0, year: T.bands[z.key].year, text: T.bands[z.key].text, color: z.color, bright: c.bright });
    band.renderOrder = 2; // 바닥 그림(1)보다 나중에 그려야 글이 덮여 옅어지지 않는다
    c.kit.root.add(band);
  }
  walls(c);
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'germ:ceiling';
  c.kit.root.add(ceil);
  const t = canvasTex(256, 256, (g) => {
    const b = c.bright;
    g.fillStyle = b ? '#f1e8d4' : '#3a352d';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = b ? '#cdbf9f' : '#26221c';
    g.lineWidth = 6;
    g.strokeRect(34, 34, 188, 188);
    g.fillStyle = b ? '#8a5a34' : '#2a1c12';
    g.fillRect(0, 0, 256, 14);
    g.fillRect(0, 0, 14, 256);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(W / 2, D / 2);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false }));
  slab.rotation.x = Math.PI / 2;
  slab.position.y = H - 0.02;
  const geos: THREE.BufferGeometry[] = [];
  for (let x = -24; x <= 24.1; x += 4) geos.push(boxG(0.22, 0.3, D - 0.2, x, H - 0.19, 0));
  for (const z of [-8, -4, 4, 8]) geos.push(boxG(W - 0.2, 0.22, 0.2, 0, H - 0.14, z));
  ceil.add(new THREE.Mesh(mergeGeos(geos), c.M.woodDark));
  mergeStatic(ceil);
  collapseStatics(ceil);
  ceil.add(slab);
  // 매단 둥근 등
  const lampG: THREE.BufferGeometry[] = [];
  for (let x = -22; x <= 22.1; x += 8.8) for (const z of [-4, 4]) lampG.push(sphG(0.19, x, 5.35, z, 18), rodG([x, 5.5, z], [x, H - 0.2, z], 0.014, 5));
  const lamps = new THREE.Mesh(mergeGeos(lampG), c.M.lamp);
  lamps.name = 'germ:lamps';
  ceil.add(lamps);
  if (!c.bright) {
    for (const x of [-22, -14.7, -7.4, 0, 7.4, 14.7, 22]) {
      const p = new THREE.PointLight(0xfff0d8, 90, 0, 1.4);
      p.position.set(x, 5.7, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.8);
  }
  const s = new THREE.SpotLight(0xf4f1ea, 80 * (c.bright ? 2.2 : 1.25), 0, 0.55, 0.5, 2);
  s.position.set(YARD_X, 5.5, YARD_FRONT + 3);
  s.target.position.set(YARD_X, 0.9, -8.6);
  c.kit.root.add(s, s.target);
}

// ───────── 구역 표지 ─────────

function zoneSigns(c: Ctx): void {
  const n = ZONES.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    ZONES.forEach((zz, i) => {
      const z = T.zones[zz.key];
      const y0 = i * 256;
      g.fillStyle = '#16302c';
      g.fillRect(0, y0, 1024, 256);
      g.fillStyle = css(zz.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f2fbf8';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'germ:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const back: THREE.BufferGeometry[] = [];
  const sy = 4.7;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(3.8, 0.95);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    back.push(boxG(0.04, 1.03, 3.88, sx, sy, 0));
    for (const dz of [-1.6, 1.6]) back.push(rodG([sx, sy + 0.5, dz], [sx, H - 0.05, dz], 0.012, 4));
  });
  grp.add(new THREE.Mesh(mergeGeos(back), c.M.woodDark));
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })));
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 두 색 네모 돌바닥(1 m)
    for (let i = 0; i < W; i++)
      for (let j = 0; j < D; j++) {
        g.globalAlpha = b ? 0.75 : 0.5;
        g.fillStyle = (i + j) % 2 ? (b ? '#a9cbc3' : '#1d3a35') : b ? '#f1ead9' : '#3d3a33';
        g.fillRect(i * PX, j * PX, PX, PX);
        g.globalAlpha = b ? 0.35 : 0.4;
        g.strokeStyle = b ? '#8fa8a0' : '#141f1d';
        g.lineWidth = 1.5;
        g.strokeRect(i * PX, j * PX, PX, PX);
      }
    g.fillStyle = css(GERM_2);
    g.globalAlpha = b ? 0.4 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 28;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 28);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.1 : 0.08;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = b ? 0.65 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 30);
      g.stroke();
    }
    // 가운데 길: 나무 널을 깐 길
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.92 : 0.7;
    g.fillStyle = b ? '#dcc7a0' : '#3b2c1e';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.5 : 0.6;
    g.strokeStyle = b ? '#b0946a' : '#21180f';
    g.lineWidth = 2;
    const ch = (2 * AISLE * PX) / 8;
    for (let row = 0; row < 8; row++) {
      const y = toZ(-AISLE) + row * ch;
      g.beginPath();
      g.moveTo(ax0, y);
      g.lineTo(ax1, y);
      for (let x = ax0 + ((row * 53) % 120); x < ax1; x += 120) {
        g.moveTo(x, y);
        g.lineTo(x, y + ch);
      }
      g.stroke();
    }
    g.globalAlpha = b ? 0.85 : 0.6;
    g.fillStyle = css(GERM_COLOR);
    for (const q of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(q) - 3, ax1 - ax0, 6);
    // 「그래서 → 다음」 화살표
    for (let x = X_A + 1.9; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.4)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const Lw = 1.6 * PX;
      const w = 0.36 * PX;
      g.globalAlpha = b ? 0.95 : 0.8;
      g.fillStyle = b ? '#1c5a4e' : '#e4f5f0';
      g.beginPath();
      g.moveTo(cx - Lw / 2, cz - w * 0.22);
      g.lineTo(cx + Lw / 2 - w * 1.3, cz - w * 0.22);
      g.lineTo(cx + Lw / 2 - w * 1.3, cz - w * 0.55);
      g.lineTo(cx + Lw / 2, cz);
      g.lineTo(cx + Lw / 2 - w * 1.3, cz + w * 0.55);
      g.lineTo(cx + Lw / 2 - w * 1.3, cz + w * 0.22);
      g.lineTo(cx - Lw / 2, cz + w * 0.22);
      g.closePath();
      g.fill();
      if (ZONES.some((z) => x > z.x0 && x - z.x0 < 3.5)) {
        g.font = `800 ${Math.round(0.27 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - Lw / 2, cz + w * 0.75);
      }
    }
    // ★ 실험대 마당
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yx1 = toX(YARD_X + YARD_W / 2);
    g.globalAlpha = b ? 0.3 : 0.18;
    g.fillStyle = css(D_COLOR);
    g.fillRect(yx0, toZ(-10.6), yx1 - yx0, toZ(YARD_FRONT) - toZ(-10.6));
    g.globalAlpha = b ? 0.9 : 0.75;
    g.strokeStyle = css(D_COLOR);
    g.lineWidth = 8;
    g.strokeRect(yx0, toZ(-10.6), yx1 - yx0, toZ(YARD_FRONT) - toZ(-10.6));
    g.globalAlpha = 1;
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  m.renderOrder = 1;
  m.name = 'germ:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽: 회벽 + 아치 창 + 나무 판벽 ─────────

const WIN_W = 2.1;
const WIN_H = 3.5;
/** 창 그림 한 장(왼쪽 640 = 아치 창, 오른쪽 띠 = 민 회벽). 글자 없음 */
function wallAtlas(day: boolean): THREE.CanvasTexture {
  return canvasTex(768, 1024, (g) => {
    const wall = day ? '#efe5cf' : '#4a4439';
    g.fillStyle = wall;
    g.fillRect(0, 0, 768, 1024);
    const arch = (pad: number): void => {
      const r = 320 - pad;
      g.beginPath();
      g.moveTo(pad, 1024 - pad * 0.6);
      g.lineTo(pad, 330);
      g.arc(320, 330, r, Math.PI, 0);
      g.lineTo(640 - pad, 1024 - pad * 0.6);
      g.closePath();
    };
    g.fillStyle = day ? '#7a4a2a' : '#2c1d13';
    arch(14);
    g.fill();
    g.save();
    arch(46);
    g.clip();
    const sky = g.createLinearGradient(0, 0, 0, 1024);
    (day ? ['#a5d2ea', '#dbeef2', '#f6efd8'] : ['#0d1830', '#1f3358', '#465872']).forEach((s, i) => sky.addColorStop(i / 2, s));
    g.fillStyle = sky;
    g.fillRect(0, 0, 640, 1024);
    const r = rng(23);
    for (let i = 0; i < (day ? 5 : 60); i++) {
      g.fillStyle = day ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.75)';
      const x = 60 + r() * 520;
      const y = 60 + r() * 460;
      g.beginPath();
      if (day) g.ellipse(x, y, 70 + r() * 40, 18 + r() * 10, 0, 0, 7);
      else g.arc(x, y, 1.2 + r() * 1.8, 0, 7);
      g.fill();
    }
    // 뜰의 나무
    for (const [x, y, q] of [[120, 900, 130], [300, 940, 110], [500, 890, 150], [400, 980, 120]] as const) {
      g.fillStyle = day ? ['#86b06a', '#74a35c', '#95bb78'][Math.floor(x / 100) % 3]! : '#1a3530';
      g.beginPath();
      g.arc(x, y, q, 0, 7);
      g.fill();
    }
    g.restore();
    // 창살
    g.strokeStyle = day ? '#7a4a2a' : '#2c1d13';
    g.lineWidth = 16;
    g.beginPath();
    for (const y of [330, 560, 790]) {
      g.moveTo(40, y);
      g.lineTo(600, y);
    }
    g.moveTo(320, 40);
    g.lineTo(320, 1000);
    for (const x of [180, 460]) {
      g.moveTo(x, 330);
      g.lineTo(x, 1000);
    }
    g.moveTo(320, 330);
    g.lineTo(125, 135);
    g.moveTo(320, 330);
    g.lineTo(515, 135);
    g.stroke();
  });
}

/** 나무 판벽 결(가로 1.2 m 한 칸) */
function woodTex(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = bright ? '#7c4c2c' : '#3a2416';
    g.fillRect(0, 0, 256, 256);
    const r = rng(9);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(30,16,8,${0.05 + r() * 0.1})`;
      g.fillRect(r() * 256, 0, 1 + r() * 3, 256);
    }
    g.fillStyle = 'rgba(20,10,4,.45)';
    g.fillRect(26, 34, 204, 6);
    g.fillRect(26, 34, 6, 186);
    g.fillStyle = 'rgba(255,220,170,.22)';
    g.fillRect(26, 216, 204, 5);
    g.fillRect(226, 34, 5, 186);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function walls(c: Ctx): void {
  const top = H - 0.02;
  const gs: THREE.BufferGeometry[] = [];
  const panel: THREE.BufferGeometry[] = [];
  const rail: THREE.BufferGeometry[] = [];
  const put = (len: number, y0: number, y1: number, rot: number, x: number, z: number, u0: number, u1: number, v0 = 0, v1 = 1): void => {
    const geo = new THREE.PlaneGeometry(len, y1 - y0);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), v0 + uv.getY(k) * (v1 - v0));
    geo.rotateY(rot);
    geo.translate(x, (y0 + y1) / 2, z);
    gs.push(geo);
  };
  const board = (len: number, rot: number, x: number, z: number): void => {
    const geo = new THREE.PlaneGeometry(len, BASE);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) * len) / BASE);
    geo.rotateY(rot);
    geo.translate(x, BASE / 2, z);
    panel.push(geo);
  };
  const PU0 = 690 / 768;
  const PU1 = 750 / 768;
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    put(W - 0.1, BASE, top, rot, 0, s * (HALF - 0.045), PU0, PU1);
    for (const x of s < 0 ? WIN_N : WIN_S) put(WIN_W, 1.55, 1.55 + WIN_H, rot, x, s * (HALF - 0.052), 0, 640 / 768);
    board(W - 0.1, rot, 0, s * (HALF - 0.08));
    rail.push(boxG(W - 0.1, 0.07, 0.12, 0, BASE + 0.02, s * (HALF - 0.1)), boxG(W - 0.1, 0.12, 0.1, 0, 0.06, s * (HALF - 0.09)), boxG(W - 0.1, 0.12, 0.1, 0, 5.5, s * (HALF - 0.08)));
    for (const x of s < 0 ? WIN_N : WIN_S) rail.push(boxG(WIN_W + 0.1, 0.06, 0.2, x, 1.56, s * (HALF - 0.13)));
  }
  const len = HALF - 2.2;
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    for (const s of [-1, 1]) {
      const zc = s * (2.2 + len / 2);
      put(len, BASE, top, rot, xw, zc, PU0, PU1);
      board(len, rot, sx * (W / 2 - 0.08), zc);
      rail.push(boxG(0.12, 0.07, len, sx * (W / 2 - 0.1), BASE + 0.02, zc), boxG(0.1, 0.12, len, sx * (W / 2 - 0.09), 0.06, zc), boxG(0.1, 0.12, len, sx * (W / 2 - 0.08), 5.5, zc));
    }
    put(4.4, 4.0, top, rot, xw, 0, PU0, PU1);
  }
  const wall = new THREE.Mesh(mergeGeos(gs), new THREE.MeshBasicMaterial({ map: wallAtlas(c.bright), toneMapped: false }));
  wall.name = 'germ:wall';
  c.kit.root.add(wall);
  c.statics.add(new THREE.Mesh(mergeGeos(panel), c.P.get('gm:panelWall', () => new THREE.MeshStandardMaterial({ map: woodTex(c.bright), roughness: 0.6 }))), new THREE.Mesh(mergeGeos(rail), c.M.woodDark));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -5.4], yaw: Math.PI / 2, color: GERM_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.6], yaw: Math.PI / 2, color: GERM_COLOR }
    ],
    0.16
  );
  t.name = 'germ:entryTags';
  c.kit.root.add(t);
}

// ───────── 벽 앞 꾸밈 ─────────

const WOOD = 0x8a5632;
const WOOD_D = 0x5f3a20;
const GLASS = [0xb5702c, 0x4f8f62, 0x4a7fa6, 0xcfe0dc, 0x9a5a28];

/** 뚜껑 있는 유리병 */
function bottleG(r: number, h: number, col: number, x: number, y: number, z: number): THREE.BufferGeometry[] {
  return [
    paint(col, latheG([[0, 0], [r, 0], [r, h * 0.62], [r * 0.42, h * 0.78], [r * 0.42, h * 0.9], [0, h * 0.9]], x, y, z, 14)),
    paint(0xe9dfc8, cylG(r * 1.02, h * 0.26, 'y', x, y + h * 0.33, z, 14)),
    paint(WOOD_D, cylG(r * 0.5, h * 0.12, 'y', x, y + h * 0.95, z, 10))
  ];
}

function props(c: Ctx): void {
  const out: THREE.BufferGeometry[] = [];
  const r = rng(71);
  const cy = (s: number): number => s * (HALF - 0.42);
  // 유리병 선반(북쪽)
  const shelf = (x: number, z: number, w: number, books: boolean): void => {
    const n = z < 0 ? 1 : -1;
    const h = 2.5;
    const wood = [boxG(w, h, 0.04, x, h / 2, z - n * 0.22), boxG(w + 0.14, 0.09, 0.56, x, h + 0.04, z), boxG(w, 0.1, 0.5, x, 0.05, z)];
    for (const s of [-1, 1]) wood.push(boxG(0.06, h, 0.48, x + s * (w / 2), h / 2, z));
    for (let i = 1; i < 5; i++) wood.push(boxG(w, 0.04, 0.44, x, i * 0.5, z));
    out.push(paint(WOOD, ...wood));
    for (let i = 0; i < 5; i++) {
      const y = i ? i * 0.5 + 0.02 : 0.1;
      if (books) {
        for (let q = x - w / 2 + 0.09; q < x + w / 2 - 0.1; ) {
          const bw = 0.045 + r() * 0.05;
          const bh = 0.28 + r() * 0.12;
          out.push(paint([0x6d2f2a, 0x2f5a52, 0x3a4a72, 0xa8803c, 0x5a4636][Math.floor(r() * 5)]!, boxG(bw - 0.006, bh, 0.26, q + bw / 2, y + bh / 2, z + n * 0.04)));
          q += bw;
        }
      } else
        for (let q = x - w / 2 + 0.17; q < x + w / 2 - 0.1; q += 0.25) {
          const h1 = 0.24 + r() * 0.12;
          out.push(...bottleG(0.07 + r() * 0.025, h1, GLASS[Math.floor(r() * 5)]!, q, y, z + n * 0.03));
        }
    }
    c.kit.collider.addBox(x, z, w / 2 + 0.1, 0.34);
  };
  shelf(0.4, cy(-1), 2.4, false);
  shelf(-12.2, cy(1), 2.4, true);
  shelf(15.8, cy(1), 2.8, true);
  // 서랍장(북쪽): 작은 서랍 여러 칸
  {
    const x = -11;
    const z = cy(-1);
    out.push(paint(WOOD, boxG(2.2, 1.9, 0.48, x, 0.98, z), boxG(2.34, 0.08, 0.58, x, 1.96, z)), paint(WOOD_D, boxG(2.1, 0.08, 0.42, x, 0.04, z)));
    const dr: THREE.BufferGeometry[] = [];
    const kn: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 5; j++) {
        dr.push(boxG(0.32, 0.31, 0.02, x - 0.875 + i * 0.35, 0.28 + j * 0.35, z + 0.245));
        kn.push(sphG(0.022, x - 0.875 + i * 0.35, 0.28 + j * 0.35, z + 0.27, 8));
      }
    out.push(paint(0xa87044, ...dr), paint(0xd6ad55, ...kn), ...bottleG(0.1, 0.36, GLASS[1]!, x - 0.7, 2.0, z), ...bottleG(0.08, 0.3, GLASS[0]!, x - 0.42, 2.0, z), ...bottleG(0.11, 0.4, GLASS[2]!, x + 0.66, 2.0, z));
    c.kit.collider.addBox(x, z, 1.25, 0.36);
  }
  // 실험대(북쪽 창 아래): 유리 그릇과 시험관 꽂이
  const bench = (x: number, w: number): void => {
    const z = cy(-1) + 0.08;
    out.push(paint(WOOD, boxG(w, 0.07, 0.72, x, 0.9, z)), paint(WOOD_D, ...[-1, 1].flatMap((a) => [-1, 1].map((b) => boxG(0.08, 0.87, 0.08, x + a * (w / 2 - 0.1), 0.435, z + b * 0.28))), boxG(w - 0.2, 0.05, 0.5, x, 0.25, z)));
    const y = 0.935;
    out.push(paint(0x9ad0c4, latheG([[0, 0], [0.13, 0], [0.13, 0.02], [0.03, 0.2], [0.03, 0.3], [0.04, 0.31]], x - w * 0.36, y, z, 18)));
    out.push(paint(0xd9a24a, latheG([[0, 0.02], [0.09, 0.03], [0.12, 0.11], [0.09, 0.19], [0.03, 0.23], [0.03, 0.34]], x - w * 0.2, y, z + 0.05, 18)), paint(WOOD_D, cylG(0.08, 0.03, 'y', x - w * 0.2, y + 0.015, z + 0.05, 18)));
    out.push(paint(WOOD_D, boxG(0.62, 0.03, 0.12, x + w * 0.06, y + 0.015, z), boxG(0.62, 0.02, 0.12, x + w * 0.06, y + 0.14, z), boxG(0.02, 0.15, 0.12, x + w * 0.06 - 0.3, y + 0.075, z), boxG(0.02, 0.15, 0.12, x + w * 0.06 + 0.3, y + 0.075, z)));
    for (let i = 0; i < 6; i++) out.push(paint(GLASS[i % 5]!, cylG(0.026, 0.2, 'y', x + w * 0.06 - 0.24 + i * 0.096, y + 0.13, z, 10)));
    out.push(...bottleG(0.09, 0.32, GLASS[0]!, x + w * 0.3, y, z - 0.08), ...bottleG(0.075, 0.26, GLASS[2]!, x + w * 0.38, y, z + 0.08));
    c.kit.collider.addBox(x, z, w / 2 + 0.08, 0.44);
  };
  bench(-16.7, 3.2);
  bench(-5.3, 3.0);
  bench(6.1, 3.0);
  PAINTED.list.push(paintAll(out));
}

// ───────── 구역 입구 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const pz = z + (s * w) / 2;
    c.statics.add(new THREE.Mesh(boxG(0.09, 2.7, 0.09, x, 1.35, pz), c.M.wood), new THREE.Mesh(boxG(0.6, 0.08, 0.16, x, 0.04, pz), c.M.woodDark));
  }
  c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  const gz = 9.1;
  for (const z of ZONES) {
    const x = z.x0 + 1.0;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.8);
    // 앞면(서쪽을 봄)과 뒷면(동쪽에서 돌아오는 사람)
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: `${T.zones[z.key].k} — ${T.zones[z.key].t}`, color: z.color, pos: [x + s * 0.06, gz], rotY: (s * Math.PI) / 2, width: 2.7, y: 1.75, ratio: 0.62 });
  }
}

// ───────── 들어가는 글 + 관람 순서 지도 ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  const x = -21.4;
  const z = 3.95;
  stand(c, x, z, 2.7);
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: GERM_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.75, ratio: 0.72 });
  k.panel({
    title: T.walk,
    color: GERM_COLOR,
    pos: [x + 0.07, z],
    rotY: Math.PI / 2,
    width: 2.6,
    y: 1.75,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const xs = [X_A, X_B, X_C, X_D, X_END];
      const toX = (v: number): number => gx + ((v - X_A) / (X_END - X_A)) * gw;
      ZONES.forEach((zz, i) => {
        g.fillStyle = css(zz.color);
        g.globalAlpha = 0.9;
        roundRect(g, toX(xs[i]!) + 3, gy + 10, toX(xs[i + 1]!) - toX(xs[i]!) - 6, gh - 20, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#08130f';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        const colW = toX(xs[i + 1]!) - toX(xs[i]!) - 18;
        const words = T.zones[zz.key].t.split(' ');
        const half = Math.ceil(words.length / 2);
        const lines = [words.slice(0, half).join(' '), words.slice(half).join(' ')].filter(Boolean);
        let fs = 26;
        g.font = `800 ${fs}px ${FONT}`;
        while (fs > 14 && Math.max(...lines.map((l) => g.measureText(l).width)) > colW) g.font = `800 ${--fs}px ${FONT}`;
        lines.forEach((l, j) => g.fillText(l, cx, gy + gh / 2 - 18 + (j - (lines.length - 1) / 2) * (fs + 4)));
        g.font = `700 ${Math.min(18, fs)}px ${FONT}`;
        g.fillText(T.zones[zz.key].k, cx, gy + gh / 2 + 38);
      });
    }
  });
}

// ───────── 벽 판 ─────────

function rowsDraw(rows: [string, string][], color: number, split: number) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(70, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.fillStyle = css(color);
      let fa = 28;
      g.font = `800 ${fa}px ${FONT}`;
      while (fa > 16 && g.measureText(a).width > gw * split - 26) g.font = `800 ${--fa}px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#eef6f3';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 15 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

/** 합친 벽 판 앞면을 빛을 받지 않는 재질로(어두울 때 등불이 비쳐 글을 하얗게 가리던 것). mergeKitPanels 뒤에 부른다 */
export function matteFaces(root: THREE.Object3D, name: string): void {
  root.getObjectByName(name)?.traverse((o) => {
    const face = o as THREE.Mesh;
    const m = face.material;
    if (!face.isMesh || !(m instanceof THREE.MeshStandardMaterial) || !m.map || m.emissiveMap !== m.map) return;
    face.material = new THREE.MeshBasicMaterial({ map: m.map });
    m.dispose();
  });
}

function wallPanels(c: Ctx): void {
  const sz = D / 2 - OFF - 0.07;
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, split: number): void => {
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, sz], rotY: Math.PI, width: 3.0, y: 2.6, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.small, A_COLOR, -19.2, 0.22);
  put(T.pox, B_COLOR, -3.6, 0.22);
  put(T.ways, C_COLOR, 4.4, 0.24);
}

// ───────── 나가는 길(동쪽 벽, 문 남쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isBioHallOpen('body');
  c.kit.panel({ title: open ? E.title : E.titleLobby, body: fill(E.body, { 문: open ? E.go : E.goLobby }), kicker: E.kicker, color: open ? NEXT_COLOR : GERM_COLOR, pos: [W / 2 - OFF - 0.07, 4.6], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.56 });
}
