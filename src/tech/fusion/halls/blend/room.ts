// 합쳐서 새로워지는 기술의 관 방 꾸밈: 띠 공방 — 남북 벽 위를 흐르는 다섯 색 띠(bands.ts), 천장 아래에서 서 → 동으로 갈수록 한 가닥으로 꼬이는 긴 띠와
// 나무 보(묶음 'blend:ceiling' — 위에서 내려다볼 때 숨긴다), 나무 판을 두른 벽과 기둥, 색 실패, 바닥(구역 구획·가운데 길·「그래서 → 다음」 화살표·★ 공방 마당),
// 천장에 매단 구역 표지, 구역 띠 넷(합친 기술 + 띠 글), 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 판 셋, 나가는 길 패널.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, BAND, canvasTex, tagSheet, light, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, BLEND_COLOR, BLEND_2 } from './common';
import { TEXT, fill } from './data';
import { boxG, cylG, mergeGeos, pBox, pCyl, rodG, strandG } from './kit';
import { BAND_ORDER, frieze } from './bands';
import type { Zone, ZoneKey } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';
import { isFusionHallOpen } from '../../registry';

const T = TEXT;
const OFF = 0.1;
const HALF = D / 2;
/** 벽 기둥 x(북·남 벽 앞) — 구역 경계와 문 곁 */
const PIL_X = [-25.4, -22.5, -6.5, 6, 14.5, 25.4];
const NEXT_COLOR = 0x2a9aa8;
/** 벽 아래 나무 판 높이 */
const BASE = 0.95;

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
  for (const z of ZONES) c.kit.root.add(yearBand({ x: z.x0, length: D - 1.4, width: 1.0, year: T.bands[z.key].year, text: T.bands[z.key].text, color: z.color, bright: c.bright }));
  walls(c);
  frieze(c);
  spools(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장: 나무 보 + 꼬여 가는 다섯 띠 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'blend:ceiling';
  c.kit.root.add(ceil);
  // 천을 짠 듯한 천장 판
  const t = canvasTex(256, 256, (g) => {
    const b = c.bright;
    g.fillStyle = b ? '#f4ece2' : '#26211f';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++) {
        g.fillStyle = (i + j) % 2 ? (b ? '#ebdfd0' : '#2f2927') : b ? '#faf4ec' : '#201c1a';
        g.fillRect(i * 16 + 1, j * 16 + 1, 14, 14);
      }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(W / 4, D / 4);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false }));
  slab.rotation.x = Math.PI / 2;
  slab.position.y = H - 0.02;
  const geos: THREE.BufferGeometry[] = [];
  for (let x = -24; x <= 24; x += 6) geos.push(boxG(0.22, 0.26, D - 0.1, x, H - 0.17, 0));
  for (const z of [-8, 8]) geos.push(boxG(W - 0.2, 0.2, 0.2, 0, H - 0.4, z));
  ceil.add(new THREE.Mesh(mergeGeos(geos), c.M.wood));
  // 서쪽에서는 따로, 동쪽으로 갈수록 한 가닥
  const g = strandG({
    axis: [[-25.6, 6.62, 0], [-10, 6.62, 0], [6, 6.62, 0], [25.6, 6.62, 0]],
    colors: BAND_ORDER.map((k) => BAND[k].color),
    starts: BAND_ORDER.map((_, i) => [-25.6, 6.62, (i - 2) * 2.7]),
    dir0: [0, 0, 1],
    R: 0.24,
    w: 0.3,
    w0: 0.62,
    turns: 6,
    join: 0.52,
    seg: 220
  });
  ceil.add(new THREE.Mesh(mergeGeos([g]), c.M.ribbon));
  mergeStatic(ceil);
  collapseStatics(ceil);
  ceil.add(slab);
  const lampG: THREE.BufferGeometry[] = [];
  for (let x = -21; x <= 21; x += 6) for (const z of [-4.6, 4.6]) lampG.push(cylG(0.26, 0.05, 'y', x, 6.28, z, 24), rodG([x, 6.3, z], [x, H - 0.05, z], 0.012, 5));
  const lamps = new THREE.Mesh(mergeGeos(lampG), c.M.lamp);
  lamps.name = 'blend:lamps';
  ceil.add(lamps);
  if (!c.bright) {
    for (const [x, k] of [
      [-20, 230],
      [-14, 240],
      [-7.5, 260],
      [-1, 260],
      [6, 260],
      [13, 260],
      [19.5, 260]
    ] as const) {
      const p = new THREE.PointLight(0xfff0e0, k * 0.4, 0, 1.4);
      p.position.set(x, 6.0, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.78);
  }
  // ★ 공방을 비추는 등 하나(전시대마다 따로 달지 않는다)
  light(c, [YARD_X, 5.7, YARD_FRONT + 2.4], [YARD_X, 1.0, -9.6], { intensity: 85, angle: 0.55 });
}

// ───────── 구역 표지 ─────────

function zoneSigns(c: Ctx): void {
  const n = ZONES.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    ZONES.forEach((zz, i) => {
      const z = T.zones[zz.key];
      const y0 = i * 256;
      g.fillStyle = '#2a1c24';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(zz.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#f0b9cf';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#fdf4f8';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'blend:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const back: THREE.BufferGeometry[] = [];
  const sy = 5.3;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    back.push(boxG(0.04, 1.06, 4.06, sx, sy, 0));
    for (const dz of [-1.9, 1.9]) back.push(rodG([sx, sy + 0.5, dz], [sx, H - 0.05, dz], 0.012, 4));
  });
  grp.add(new THREE.Mesh(mergeGeos(back), c.M.woodDark));
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }))); // 등 가까이라 빛을 받으면 글이 하얗게 날아간다
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(41);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 나무 널
    g.globalAlpha = b ? 0.5 : 0.35;
    g.fillStyle = b ? '#e2cdb0' : '#3a2f28';
    g.fillRect(0, 0, W * PX, D * PX);
    for (let k = 0; k < D * 2; k++) {
      let x = -r() * 120;
      while (x < W * PX) {
        const w = 90 + r() * 120;
        g.globalAlpha = b ? 0.1 + r() * 0.16 : 0.08 + r() * 0.14;
        g.fillStyle = r() > 0.5 ? (b ? '#c9a77c' : '#4a3b31') : b ? '#f2e3cc' : '#2a221d';
        g.fillRect(x + 1, k * 20 + 1, w - 2, 18);
        x += w;
      }
    }
    g.fillStyle = css(BLEND_2);
    g.globalAlpha = b ? 0.4 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.1 : 0.07;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = b ? 0.65 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 30);
      g.stroke();
    }
    // 가운데 길
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.8 : 0.42;
    g.fillStyle = b ? '#fbf1ea' : '#4d3d3a';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    // 길 양쪽 가장자리의 다섯 색 줄
    g.globalAlpha = b ? 0.95 : 0.7;
    BAND_ORDER.forEach((k, i) => {
      g.fillStyle = css(BAND[k].color);
      for (const s of [-1, 1]) g.fillRect(ax0, toZ(s * (AISLE - 0.06 - i * 0.08)) - 1.5, ax1 - ax0, 3);
    });
    // 「그래서 → 다음」 화살표
    for (let x = X_A + 1.9; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.4)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const Lw = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = b ? '#8a3558' : '#f6e2ea';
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
        g.font = `800 ${Math.round(0.26 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - Lw / 2, cz + w * 0.75);
      }
    }
    // ★ 공방 바닥
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yx1 = toX(YARD_X + YARD_W / 2);
    g.globalAlpha = b ? 0.22 : 0.16;
    g.fillStyle = css(A_COLOR);
    g.fillRect(yx0, toZ(-11.7), yx1 - yx0, toZ(YARD_FRONT) - toZ(-11.7));
    g.globalAlpha = b ? 0.9 : 0.75;
    g.strokeStyle = css(A_COLOR);
    g.lineWidth = 8;
    g.strokeRect(yx0, toZ(-11.7), yx1 - yx0, toZ(YARD_FRONT) - toZ(-11.7));
    g.globalAlpha = 1;
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  m.renderOrder = -1;
  m.name = 'blend:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽: 나무 판 + 기둥 ─────────

function walls(c: Ctx): void {
  const wood: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    wood.push(boxG(W - 0.1, BASE, 0.08, 0, BASE / 2, s * (HALF - 0.04)));
    dark.push(boxG(W - 0.1, 0.07, 0.13, 0, BASE + 0.02, s * (HALF - 0.065)), boxG(W - 0.1, 0.14, 0.11, 0, 0.07, s * (HALF - 0.055)));
    // 띠가 흐르는 자리의 위아래 나무 줄
    dark.push(boxG(W - 0.1, 0.06, 0.1, 0, 4.16, s * (HALF - 0.05)), boxG(W - 0.1, 0.06, 0.1, 0, 5.36, s * (HALF - 0.05)));
  }
  const len = HALF - 2.2;
  for (const sx of [-1, 1])
    for (const s of [-1, 1]) {
      const zc = s * (2.2 + len / 2);
      wood.push(boxG(0.08, BASE, len, sx * (W / 2 - 0.04), BASE / 2, zc));
      dark.push(boxG(0.13, 0.07, len, sx * (W / 2 - 0.065), BASE + 0.02, zc), boxG(0.11, 0.14, len, sx * (W / 2 - 0.055), 0.07, zc));
    }
  for (const s of [-1, 1]) for (let x = -W / 2 + 0.7; x < W / 2; x += 0.65) dark.push(boxG(0.012, BASE - 0.16, 0.012, x, BASE / 2 + 0.06, s * (HALF - 0.082)));
  for (const s of [-1, 1])
    for (const x of PIL_X) {
      const z = s * (HALF - 0.32);
      wood.push(boxG(0.24, H - 0.3, 0.24, x, (H - 0.3) / 2, z));
      dark.push(boxG(0.32, 0.22, 0.32, x, 0.11, z));
      c.kit.collider.addBox(x, z, 0.22, 0.24);
    }
  c.statics.add(new THREE.Mesh(mergeGeos(wood), c.M.wood), new THREE.Mesh(mergeGeos(dark), c.M.woodDark));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -5.4], yaw: Math.PI / 2, color: BLEND_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.9], yaw: Math.PI / 2, color: BLEND_COLOR },
      { text: T.frieze, pos: [-9.2, 3.92, HALF - 0.06], yaw: Math.PI, color: BLEND_COLOR },
      { text: T.friezeSub, pos: [3.4, 3.92, -HALF + 0.06], color: BLEND_COLOR }
    ],
    0.15
  );
  t.name = 'blend:entryTags';
  c.kit.root.add(t);
}

// ───────── 색 실패(띠를 감아 둔 통) ─────────

function spools(c: Ctx): void {
  const wood: THREE.BufferGeometry[] = [];
  const thread: THREE.BufferGeometry[] = [];
  const cols = BAND_ORDER.map((k) => BAND[k].color);
  const spool = (x: number, y: number, z: number, r: number, h: number, col: number): void => {
    wood.push(pCyl(0xb98a5a, r, 0.05, 'y', x, y + 0.025, z, 28), pCyl(0xb98a5a, r, 0.05, 'y', x, y + h - 0.025, z, 28), pCyl(0x7a553a, r * 0.18, 0.012, 'y', x, y + h + 0.006, z, 16));
    thread.push(pCyl(col, r * 0.8, h - 0.1, 'y', x, y + h / 2, z, 28));
    // 감긴 결
    for (let i = 1; i < 6; i++) thread.push(pCyl(col, r * 0.82, 0.012, 'y', x, y + 0.05 + ((h - 0.1) * i) / 6, z, 28));
  };
  // [x, z, 첫 색]
  for (const [x, z, k] of [
    [-24.4, 11.0, 0],
    [-24.4, -11.0, 3],
    [-5.4, -11.1, 1],
    [6.9, -11.1, 2],
    [13.4, 11.1, 4],
    [24.6, -11.1, 0]
  ] as const) {
    spool(x, 0, z, 0.3, 0.62, cols[k]!);
    spool(x + 0.72 * (x > 20 ? -1 : 1), 0, z, 0.3, 0.62, cols[(k + 2) % 5]!);
    spool(x + 0.36 * (x > 20 ? -1 : 1), 0.62, z, 0.27, 0.54, cols[(k + 4) % 5]!);
    const m = x + 0.36 * (x > 20 ? -1 : 1);
    // 위 실패를 받치는 판
    wood.push(pBox(0x7a553a, 1.3, 0.02, 0.5, m, 0.63, z));
    c.kit.collider.addBox(m, z, 0.72, 0.36);
  }
  c.statics.add(new THREE.Mesh(mergeGeos([...wood, ...thread]), c.M.paint));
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
  const gz = 10.1;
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
  const x = -20.7;
  const z = 3.95;
  stand(c, x, z, 2.7);
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: BLEND_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.75, ratio: 0.68 });
  k.panel({
    title: T.walk,
    color: BLEND_COLOR,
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
        g.globalAlpha = 0.95;
        roundRect(g, toX(xs[i]!) + 3, gy + 10, toX(xs[i + 1]!) - toX(xs[i]!) - 6, gh - 20, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#ffffff';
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

function rowsDraw(rows: [string, string][], colors: number[], split: number) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(70, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      const col = css(colors[i % colors.length]!);
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.fillStyle = col;
      g.fillRect(gx, y + 3, 10, rh - 6);
      g.fillStyle = '#ffffff';
      let fa = 28;
      g.font = `800 ${fa}px ${FONT}`;
      while (fa > 16 && g.measureText(a).width > gw * split - 36) g.font = `800 ${--fa}px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 24, y + rh / 2);
      g.fillStyle = '#f7eef2';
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
  const k = c.kit;
  const nz = -D / 2 + OFF + 0.05;
  const sz = D / 2 - OFF - 0.05;
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, colors: number[], x: number, z: number, split: number): void => {
    k.panel({ title: p.title, kicker: p.kicker, color, pos: [x, z], rotY: z < 0 ? 0 : Math.PI, width: 3.0, y: 2.3, ratio: 0.76, drawAt: 'bottom', draw: rowsDraw(p.rows, colors, split) });
  };
  put({ ...T.bandPanel, rows: BAND_ORDER.map((b) => [BAND[b].name, T.bandRows[b]] as [string, string]) }, A_COLOR, BAND_ORDER.map((b) => BAND[b].color), -20.6, nz, 0.36);
  put(T.join, A_COLOR, [A_COLOR], -9.2, sz, 0.3);
  put(T.years, B_COLOR, [B_COLOR], 3.4, nz, 0.26);
}

// ───────── 나가는 길(동쪽 벽, 문 남쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isFusionHallOpen('smart');
  c.kit.panel({ title: open ? E.title : E.titleLobby, body: fill(E.body, { 문: open ? E.go : E.goLobby }), kicker: E.kicker, color: open ? NEXT_COLOR : BLEND_COLOR, pos: [W / 2 - OFF - 0.05, 4.3], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.56 });
}
