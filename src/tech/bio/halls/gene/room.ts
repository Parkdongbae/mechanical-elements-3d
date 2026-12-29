// 유전자와 생명 윤리의 관 방 꾸밈: 유전 정보의 서고 — 옅은 라일락빛 벽과 둘씩 짝지은 좁고 높은 창(밝을 때 낮, 어두울 때 밤),
// 벽 위를 따라 도는 네 색 짝 띠(윗줄 글자와 아랫줄 글자가 dna.ts 의 PAIR 로 짝을 이룬다), 책장과 읽는 책상, 나무 쪽마루 바닥,
// 칸 천장과 둥근 고리 등(묶음 'gene:ceiling' — 위에서 내려다볼 때 숨긴다), 구역 표지·띠·입구 패널 다섯, 들어가는 글·관람 순서 지도, 벽 판 셋, 나가는 길 패널.
// 모두 움직이지 않아 한 덩어리로 합친다(글자 없음).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, canvasTex, dimIf, tagSheet, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, E_COLOR, GENE_COLOR, GENE_2 } from './common';
import { TEXT } from './data';
import { BASES, colOf, PAIR } from './dna';
import { PAINTED, boxG, cylG, mergeGeos, paint, paintAll, rodG } from './kit';
import type { Zone, ZoneKey } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_E, X_END, AISLE, YARD_X, YARD_FRONT, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';

const T = TEXT;
const OFF = 0.1;
const HALF = D / 2;
/** 아래 벽 높이 */
const BASE = 1.0;
/** 창 한 쌍의 가운데 x(북쪽·남쪽 벽) */
const WIN_N = [-23.6, -18.6, -13.6, -4.0, 1.0, 6.0, 11.2, 16.4, 21.4];
const WIN_S = [-24.2, -20.4, -14.7, -8.9, -2.9, 1.9, 6.7, 12.0, 18.3, 23.4];
/** 책장 가운데 x */
const CASE_N = [-21.1, -16.1, -1.5, 3.5, 8.6, 13.8, 18.9, 24.0];
const CASE_S = [-11.8, -0.6, 4.3, 9.4, 20.9];

const ZONES: { key: ZoneKey; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_E, color: D_COLOR },
  { key: 'E', x0: X_E, x1: X_END, color: E_COLOR }
];

const trim = (c: Ctx): THREE.Material => c.P.get('gn:trim', () => new THREE.MeshStandardMaterial({ color: dimIf(0xf6f2fa, c.bright, 0.4), roughness: 0.6 }));

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  for (const z of ZONES) c.kit.root.add(yearBand({ x: z.x0, length: D - 1.4, width: 1.0, year: T.bands[z.key].year, text: T.bands[z.key].text, color: z.color, bright: c.bright }));
  walls(c);
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  c.kit.panel({ title: T.exit.title, body: T.exit.body, kicker: T.exit.kicker, color: GENE_COLOR, pos: [W / 2 - OFF - 0.07, 4.6], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.56 });
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'gene:ceiling';
  c.kit.root.add(ceil);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), new THREE.MeshBasicMaterial({ color: c.bright ? 0xf3eef8 : 0x2f2b39, side: THREE.DoubleSide, toneMapped: false }));
  slab.rotation.x = Math.PI / 2;
  slab.position.y = H - 0.02;
  // 칸 천장: 가로세로 보
  const geos: THREE.BufferGeometry[] = [];
  for (let x = -25; x <= 25.1; x += 5) geos.push(boxG(0.18, 0.2, D - 0.2, x, H - 0.14, 0));
  for (const z of [-8, -4, 0, 4, 8]) geos.push(boxG(W - 0.2, 0.14, 0.14, 0, H - 0.11, z));
  ceil.add(new THREE.Mesh(mergeGeos(geos), trim(c)));
  mergeStatic(ceil);
  collapseStatics(ceil);
  ceil.add(slab);
  // 둥근 고리 등
  const lampG: THREE.BufferGeometry[] = [];
  for (let x = -22.5; x <= 22.6; x += 5) for (const z of [-4, 4]) {
    lampG.push(new THREE.TorusGeometry(0.62, 0.045, 8, 44).rotateX(Math.PI / 2).translate(x, 5.45, z));
    for (const a of [0, 2.09, 4.19]) lampG.push(rodG([x + Math.cos(a) * 0.62, 5.46, z + Math.sin(a) * 0.62], [x, H - 0.05, z], 0.008, 4));
  }
  const lamps = new THREE.Mesh(mergeGeos(lampG), c.M.lamp);
  lamps.name = 'gene:lamps';
  ceil.add(lamps);
  if (!c.bright) {
    for (const x of [-22, -14.7, -7.4, 0, 7.4, 14.7, 22]) {
      const p = new THREE.PointLight(0xf2ecff, 90, 0, 1.4);
      p.position.set(x, 5.7, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.8);
  }
  const s = new THREE.SpotLight(0xf6f2fa, 80 * (c.bright ? 2.0 : 1.25), 0, 0.55, 0.5, 2);
  s.position.set(YARD_X, 5.5, YARD_FRONT + 3);
  s.target.position.set(YARD_X, 1.1, -7.4);
  c.kit.root.add(s, s.target);
}

// ───────── 구역 표지 ─────────

function zoneSigns(c: Ctx): void {
  const n = ZONES.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    ZONES.forEach((zz, i) => {
      const z = T.zones[zz.key];
      const y0 = i * 256;
      g.fillStyle = '#251b36';
      g.fillRect(0, y0, 1024, 256);
      g.fillStyle = css(zz.color);
      g.fillRect(0, y0, 18, 256);
      g.fillStyle = '#d9c8f0';
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f8f4fd';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'gene:zoneSigns';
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
  grp.add(new THREE.Mesh(mergeGeos(back), c.M.steelDark));
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })));
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 나무 쪽마루: 쪽마다 조금씩 다른 색
    const r = rng(17);
    const tones = b ? ['#eadcc8', '#e4d3bb', '#efe3d2', '#e8d8c2'] : ['#3a332d', '#352e29', '#403832', '#38312b'];
    g.globalAlpha = b ? 0.85 : 0.6;
    for (let j = 0; j * 13 < D * PX; j++) {
      for (let x = -r() * 90; x < W * PX; ) {
        const w = 70 + r() * 60;
        g.fillStyle = tones[Math.floor(r() * 4)]!;
        g.fillRect(x, j * 13, w - 1, 12);
        x += w;
      }
    }
    g.fillStyle = css(GENE_2);
    g.globalAlpha = b ? 0.55 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 14);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 28;
      const x1 = toX(z.x1) - (z.key === 'E' ? 8 : 28);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.1 : 0.08;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 14);
      g.fill();
      g.globalAlpha = b ? 0.65 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 10);
      g.stroke();
    }
    // 가운데 길
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.92 : 0.7;
    g.fillStyle = b ? '#f4eefb' : '#332f3d';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.9 : 0.6;
    g.fillStyle = css(GENE_COLOR);
    for (const q of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(q) - 3, ax1 - ax0, 6);
    // 「그래서 → 다음」 화살표
    for (let x = X_A + 1.9; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D, X_E].some((bx) => Math.abs(x - bx) < 1.4)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const Lw = 1.6 * PX;
      const w = 0.36 * PX;
      g.globalAlpha = b ? 0.95 : 0.8;
      g.fillStyle = b ? '#5a3590' : '#eee4fa';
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
      if (ZONES.some((z) => x > z.x0 && x - z.x0 < 4.8 && x - z.x0 >= 1.4)) {
        g.font = `800 ${Math.round(0.27 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - Lw / 2, cz + w * 0.75);
      }
    }
    // ★ 작업대 마당
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yx1 = toX(YARD_X + YARD_W / 2);
    g.globalAlpha = b ? 0.3 : 0.18;
    g.fillStyle = css(B_COLOR);
    g.fillRect(yx0, toZ(-10.6), yx1 - yx0, toZ(YARD_FRONT) - toZ(-10.6));
    g.globalAlpha = b ? 0.9 : 0.75;
    g.strokeStyle = css(B_COLOR);
    g.lineWidth = 8;
    g.strokeRect(yx0, toZ(-10.6), yx1 - yx0, toZ(YARD_FRONT) - toZ(-10.6));
    g.globalAlpha = 1;
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  m.renderOrder = -1; // 구역 띠의 글을 덮지 않게 먼저 그린다
  m.name = 'gene:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽: 라일락빛 벽 + 둘씩 짝지은 높은 창 + 네 색 짝 띠 ─────────

const WIN_W = 2.4;
const WIN_H = 3.3;
/** 창 한 쌍 그림(왼쪽 640 = 창, 오른쪽 띠 = 민 벽). 글자 없음 */
function wallAtlas(day: boolean): THREE.CanvasTexture {
  return canvasTex(768, 1024, (g) => {
    g.fillStyle = day ? '#e9e2f2' : '#3c3748';
    g.fillRect(0, 0, 768, 1024);
    g.save();
    g.scale(640 / WIN_W, 1024 / WIN_H); // 여기부터 m 단위
    const r = rng(43);
    for (const x0 of [0.06, 1.26]) {
      g.fillStyle = day ? '#ffffff' : '#6a6478';
      g.fillRect(x0, 0.04, 1.08, WIN_H - 0.08);
      g.save();
      g.beginPath();
      g.rect(x0 + 0.1, 0.14, 0.88, WIN_H - 0.28);
      g.clip();
      const sky = g.createLinearGradient(0, 0, 0, WIN_H);
      (day ? ['#a9c4ee', '#dcd9f3', '#fbeee6'] : ['#120f2c', '#2a2350', '#51456f']).forEach((s, i) => sky.addColorStop(i / 2, s));
      g.fillStyle = sky;
      g.fillRect(x0, 0, 1.1, WIN_H);
      for (let i = 0; i < (day ? 3 : 26); i++) {
        g.fillStyle = 'rgba(255,255,255,.8)';
        const x = x0 + r() * 1.1;
        const y = 0.3 + r() * 1.5;
        g.beginPath();
        if (day) g.ellipse(x, y, 0.26 + r() * 0.14, 0.06 + r() * 0.03, 0, 0, 7);
        else g.arc(x, y, 0.006 + r() * 0.008, 0, 7);
        g.fill();
      }
      // 뾰족한 나무
      for (let i = 0; i < 4; i++) {
        g.fillStyle = day ? ['#86b08e', '#749f80', '#9bc0a0', '#86b08e'][i]! : '#1d2a33';
        const x = x0 + 0.14 + i * 0.27;
        const h = 0.75 + r() * 0.5;
        g.beginPath();
        g.moveTo(x - 0.2, WIN_H);
        g.quadraticCurveTo(x - 0.14, WIN_H - h * 0.6, x, WIN_H - h);
        g.quadraticCurveTo(x + 0.14, WIN_H - h * 0.6, x + 0.2, WIN_H);
        g.fill();
      }
      g.restore();
      g.fillStyle = day ? '#ffffff' : '#6a6478';
      for (const y of [1.1, 2.1]) g.fillRect(x0, y, 1.08, 0.05);
    }
    g.restore();
  });
}

function walls(c: Ctx): void {
  const top = H - 0.02;
  const gs: THREE.BufferGeometry[] = [];
  const low: THREE.BufferGeometry[] = [];
  const rail: THREE.BufferGeometry[] = [];
  const put = (len: number, y0: number, y1: number, rot: number, x: number, z: number, u0: number, u1: number): void => {
    const geo = new THREE.PlaneGeometry(len, y1 - y0);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setX(k, u0 + uv.getX(k) * (u1 - u0));
    geo.rotateY(rot);
    geo.translate(x, (y0 + y1) / 2, z);
    gs.push(geo);
  };
  const PU0 = 690 / 768;
  const PU1 = 750 / 768;
  // 네 색 짝 띠: 윗줄 글자마다 아랫줄은 PAIR 가 정한 짝
  const chips: THREE.BufferGeometry[][] = [[], [], [], []];
  const r = rng(91);
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    put(W - 0.1, BASE, top, rot, 0, s * (HALF - 0.045), PU0, PU1);
    for (const x of s < 0 ? WIN_N : WIN_S) put(WIN_W, 1.4, 1.4 + WIN_H, rot, x, s * (HALF - 0.052), 0, 640 / 768);
    low.push(boxG(W - 0.1, BASE, 0.05, 0, BASE / 2, s * (HALF - 0.08)));
    rail.push(boxG(W - 0.1, 0.06, 0.1, 0, BASE + 0.02, s * (HALF - 0.1)), boxG(W - 0.1, 0.12, 0.08, 0, 0.06, s * (HALF - 0.11)), boxG(W - 0.1, 0.03, 0.06, 0, 5.5, s * (HALF - 0.09)), boxG(W - 0.1, 0.03, 0.06, 0, 5.02, s * (HALF - 0.09)));
    for (let i = 0; i < 128; i++) {
      const a = BASES[Math.floor(r() * 4)]!;
      const x = -25.4 + i * 0.4;
      chips[BASES.indexOf(a)]!.push(boxG(0.3, 0.2, 0.03, x, 5.375, s * (HALF - 0.08)));
      chips[BASES.indexOf(PAIR[a] as 'A')]!.push(boxG(0.3, 0.2, 0.03, x, 5.145, s * (HALF - 0.08)));
    }
  }
  const len = HALF - 2.2;
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    for (const s of [-1, 1]) {
      const zc = s * (2.2 + len / 2);
      put(len, BASE, top, rot, xw, zc, PU0, PU1);
      low.push(boxG(0.05, BASE, len, sx * (W / 2 - 0.08), BASE / 2, zc));
      rail.push(boxG(0.1, 0.06, len, sx * (W / 2 - 0.1), BASE + 0.02, zc), boxG(0.08, 0.12, len, sx * (W / 2 - 0.11), 0.06, zc));
    }
    put(4.4, 4.0, top, rot, xw, 0, PU0, PU1);
  }
  PAINTED.list.push(paintAll(chips.map((q, i) => paint(colOf(BASES[i]!), ...q))));
  const wall = new THREE.Mesh(mergeGeos(gs), new THREE.MeshBasicMaterial({ map: wallAtlas(c.bright), toneMapped: false }));
  wall.name = 'gene:wall';
  c.kit.root.add(wall);
  c.statics.add(new THREE.Mesh(mergeGeos(low), trim(c)), new THREE.Mesh(mergeGeos(rail), c.P.get('gn:rail', () => new THREE.MeshStandardMaterial({ color: dimIf(0xa98cc9, c.bright, 0.45), roughness: 0.55 }))));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -5.6], yaw: Math.PI / 2, color: GENE_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.7], yaw: Math.PI / 2, color: GENE_COLOR }
    ],
    0.13
  );
  t.name = 'gene:entryTags';
  c.kit.root.add(t);
}

// ───────── 벽 앞 꾸밈: 책장과 읽는 책상 ─────────

const WOOD = 0xb98c62;
const WOOD2 = 0x8c6544;
const BOOK = [0x8a6bb8, 0xd98a4e, 0x5aa588, 0x5f8fd0, 0xc9748f, 0xe2c25e, 0xe9e2f2];

function props(c: Ctx): void {
  const out: THREE.BufferGeometry[] = [];
  const books: THREE.BufferGeometry[][] = BOOK.map(() => []);
  const r = rng(71);
  const shelf = (x: number, s: number): void => {
    const z = s * (HALF - 0.4);
    const n = -s;
    const w = 2.2;
    const h = 2.7;
    out.push(paint(WOOD, ...[-1, 1].map((a) => boxG(0.06, h, 0.4, x + a * (w / 2 - 0.03), h / 2, z)), boxG(w, 0.06, 0.4, x, h - 0.03, z), boxG(w, 0.12, 0.4, x, 0.06, z), ...[1, 2, 3, 4].map((i) => boxG(w - 0.1, 0.04, 0.38, x, 0.1 + i * 0.51, z))));
    out.push(paint(WOOD2, boxG(w - 0.08, h - 0.08, 0.03, x, h / 2, z - n * 0.185)));
    for (let i = 0; i < 5; i++) {
      const y = 0.12 + i * 0.51;
      for (let q = x - w / 2 + 0.1; q < x + w / 2 - 0.14; ) {
        const bw = 0.045 + r() * 0.045;
        const bh = 0.27 + r() * 0.13;
        if (r() > 0.13) books[Math.floor(r() * BOOK.length)]!.push(boxG(bw - 0.006, bh, 0.25, q + bw / 2, y + bh / 2, z + n * 0.03));
        else q += 0.08;
        q += bw;
      }
    }
    c.kit.collider.addBox(x, z, w / 2 + 0.05, 0.3);
  };
  for (const x of CASE_N) shelf(x, -1);
  for (const x of CASE_S) shelf(x, 1);
  // 읽는 책상(첫째 구역 남쪽): 둥근 책상, 펼친 책, 등받이 없는 걸상 둘
  const [tx, tz] = [-17.7, 6.4];
  out.push(paint(WOOD, cylG(0.8, 0.05, 'y', tx, 0.76, tz, 40), cylG(0.06, 0.72, 'y', tx, 0.38, tz, 14), cylG(0.34, 0.04, 'y', tx, 0.02, tz, 28)));
  for (const a of [0.5, 3.6]) out.push(paint(WOOD2, cylG(0.2, 0.05, 'y', tx + Math.cos(a) * 1.15, 0.46, tz + Math.sin(a) * 1.15, 24), cylG(0.03, 0.44, 'y', tx + Math.cos(a) * 1.15, 0.22, tz + Math.sin(a) * 1.15, 10), cylG(0.16, 0.03, 'y', tx + Math.cos(a) * 1.15, 0.015, tz + Math.sin(a) * 1.15, 20)));
  out.push(paint(0x8a6bb8, boxG(0.62, 0.02, 0.42, tx, 0.795, tz)));
  out.push(paint(0xfbf7ee, ...[-1, 1].map((s) => boxG(0.29, 0.03, 0.39, 0, 0, 0).rotateZ(-s * 0.07).translate(tx + s * 0.148, 0.825, tz))));
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) out.push(paint(0xb4a9c4, boxG(0.2, 0.004, 0.014, 0, 0, 0).rotateZ(-s * 0.07).translate(tx + s * 0.148, 0.843, tz - 0.13 + i * 0.05)));
  c.kit.collider.addCircle(tx, tz, 0.92);
  for (const a of [0.5, 3.6]) c.kit.collider.addCircle(tx + Math.cos(a) * 1.15, tz + Math.sin(a) * 1.15, 0.24);
  PAINTED.list.push(paintAll([...out, ...books.flatMap((b, i) => (b.length ? [paint(BOOK[i]!, ...b)] : []))]));
}

// ───────── 구역 입구 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const pz = z + (s * w) / 2;
    c.statics.add(new THREE.Mesh(boxG(0.09, 2.7, 0.09, x, 1.35, pz), trim(c)), new THREE.Mesh(boxG(0.6, 0.08, 0.16, x, 0.04, pz), c.M.steelDark));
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
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: GENE_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.75, ratio: 0.78 });
  k.panel({
    title: T.walk,
    color: GENE_COLOR,
    pos: [x + 0.07, z],
    rotY: Math.PI / 2,
    width: 2.6,
    y: 1.75,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const xs = [X_A, X_B, X_C, X_D, X_E, X_END];
      const toX = (v: number): number => gx + ((v - X_A) / (X_END - X_A)) * gw;
      ZONES.forEach((zz, i) => {
        g.fillStyle = css(zz.color);
        roundRect(g, toX(xs[i]!) + 3, gy + 10, toX(xs[i + 1]!) - toX(xs[i]!) - 6, gh - 20, 14);
        g.fill();
        g.fillStyle = '#ffffff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        const colW = toX(xs[i + 1]!) - toX(xs[i]!) - 18;
        const words = T.zones[zz.key].t.split(' ');
        let fs = 26;
        g.font = `800 ${fs}px ${FONT}`;
        while (fs > 14 && Math.max(...words.map((l) => g.measureText(l).width)) > colW) g.font = `800 ${--fs}px ${FONT}`;
        words.forEach((l, j) => g.fillText(l, cx, gy + gh / 2 - 18 + (j - (words.length - 1) / 2) * (fs + 4)));
        g.font = `700 ${Math.min(18, fs)}px ${FONT}`;
        g.fillText(T.zones[zz.key].k, cx, gy + gh / 2 + 48);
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
      g.fillStyle = css(new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35).getHex());
      let fa = 28;
      g.font = `800 ${fa}px ${FONT}`;
      while (fa > 16 && g.measureText(a).width > gw * split - 26) g.font = `800 ${--fa}px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#f3eef9';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 15 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

/** 합친 벽 판 앞면을 빛을 받지 않는 재질로(어두울 때 등불이 비쳐 글을 하얗게 가리지 않게). mergeKitPanels 뒤에 부른다 */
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
  put(T.words, A_COLOR, -17.5, 0.24);
  put(T.join, B_COLOR, -5.9, 0.2);
  put(T.read, D_COLOR, 15.2, 0.2);
}
