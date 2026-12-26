// 몸속을 보고 돕는 관 방 꾸밈: 밝은 의공학 연구실 — 옅은 하늘빛 벽과 모서리가 둥근 큰 창(밝을 때 낮, 어두울 때 밤), 벽을 따라 이어진 물결 줄, 흰 아래 벽,
// 밝은 천장과 매단 길쭉한 등(묶음 'body:ceiling' — 위에서 내려다볼 때 숨긴다), 물결무늬 바닥(구역 구획·「그래서 → 다음」 화살표·★ 작업대 마당),
// 천장에 매단 구역 표지, 구역 띠 넷, 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 판 셋, 나가는 길 패널, 벽 앞 꾸밈(흰 장·나무 작업대). 모두 움직이지 않아 한 덩어리로 합친다(글자 없음).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, canvasTex, dimIf, tagSheet, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, BODY_COLOR, BODY_2 } from './common';
import { TEXT, fill } from './data';
import { PAINTED, type Pt, boxG, cylG, latheG, mergeGeos, paint, paintAll, rodG, sphG, tubeG } from './kit';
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
const NEXT_COLOR = 0x8a5ac0;
/** 흰 아래 벽 높이 */
const BASE = 1.2;
/** 창 가운데 x(북쪽·남쪽 벽) */
const WIN_N = [-22.6, -15.9, -9.2, -3.3, -0.1, 4.4, 10.7, 17.2, 23.2];
const WIN_S = [-23.4, -19.4, -9.2, -5, 3.2, 7.6, 10.8, 18.6, 22.6];

const ZONES: { key: ZoneKey; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

/** 흰 테·보 */
const trim = (c: Ctx): THREE.Material => c.P.get('bd:trim', () => new THREE.MeshStandardMaterial({ color: dimIf(0xf4f7fa, c.bright, 0.4), roughness: 0.6 }));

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
  ceil.name = 'body:ceiling';
  c.kit.root.add(ceil);
  const t = canvasTex(256, 256, (g) => {
    const b = c.bright;
    g.fillStyle = b ? '#eef4fa' : '#2f3740';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = b ? '#c4d4e6' : '#1f262e';
    g.lineWidth = 5;
    roundRect(g, 12, 12, 232, 232, 40);
    g.stroke();
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(W / 2, D / 2);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false }));
  slab.rotation.x = Math.PI / 2;
  slab.position.y = H - 0.02;
  const geos: THREE.BufferGeometry[] = [];
  for (let x = -24; x <= 24.1; x += 6) geos.push(boxG(0.26, 0.2, D - 0.2, x, H - 0.14, 0));
  ceil.add(new THREE.Mesh(mergeGeos(geos), trim(c)));
  mergeStatic(ceil);
  collapseStatics(ceil);
  ceil.add(slab);
  // 매단 길쭉한 등
  const lampG: THREE.BufferGeometry[] = [];
  for (let x = -21; x <= 21.1; x += 6) for (const z of [-4, 4]) lampG.push(new THREE.CapsuleGeometry(0.09, 1.5, 5, 14).rotateZ(Math.PI / 2).translate(x, 5.5, z), rodG([x - 0.6, 5.58, z], [x - 0.6, H - 0.05, z], 0.01, 4), rodG([x + 0.6, 5.58, z], [x + 0.6, H - 0.05, z], 0.01, 4));
  const lamps = new THREE.Mesh(mergeGeos(lampG), c.M.lamp);
  lamps.name = 'body:lamps';
  ceil.add(lamps);
  if (!c.bright) {
    for (const x of [-22, -14.7, -7.4, 0, 7.4, 14.7, 22]) {
      const p = new THREE.PointLight(0xeaf2ff, 90, 0, 1.4);
      p.position.set(x, 5.7, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.8);
  }
  const s = new THREE.SpotLight(0xf4f6fa, 80 * (c.bright ? 2.0 : 1.25), 0, 0.55, 0.5, 2);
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
      g.fillStyle = '#17273c';
      g.fillRect(0, y0, 1024, 256);
      g.fillStyle = css(zz.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f2f7fd';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'body:zoneSigns';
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
    // 물결무늬 바닥
    g.globalAlpha = b ? 0.8 : 0.55;
    g.fillStyle = b ? '#eef3f8' : '#2b333d';
    g.fillRect(0, 0, W * PX, D * PX);
    g.lineWidth = 15;
    for (let j = -1; j < D + 1; j++) {
      g.globalAlpha = b ? 0.55 : 0.4;
      g.strokeStyle = j % 2 ? (b ? '#cfe0f2' : '#34445a') : b ? '#dfeaf5' : '#2f3c4d';
      g.beginPath();
      for (let x = 0; x <= W * PX; x += 10) {
        const y = (j + 0.5) * PX + Math.sin((x / PX / 3) * Math.PI) * 13;
        if (x) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = css(BODY_2);
    g.globalAlpha = b ? 0.5 : 0.06;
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
    // 가운데 길
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.92 : 0.7;
    g.fillStyle = b ? '#f6f1e6' : '#333a42';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.9 : 0.6;
    g.fillStyle = css(BODY_COLOR);
    for (const q of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(q) - 3, ax1 - ax0, 6);
    // 「그래서 → 다음」 화살표
    for (let x = X_A + 1.9; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.4)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const Lw = 1.6 * PX;
      const w = 0.36 * PX;
      g.globalAlpha = b ? 0.95 : 0.8;
      g.fillStyle = b ? '#234f8c' : '#e2edfa';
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
  m.renderOrder = 1;
  m.name = 'body:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽: 하늘빛 벽 + 둥근 창 + 물결 줄 + 흰 아래 벽 ─────────

const WIN_W = 2.9;
const WIN_H = 2.7;
/** 창 그림 한 장(왼쪽 640 = 창, 오른쪽 띠 = 민 벽). 글자 없음 */
function wallAtlas(day: boolean): THREE.CanvasTexture {
  return canvasTex(768, 1024, (g) => {
    g.fillStyle = day ? '#d9e7f5' : '#37424f';
    g.fillRect(0, 0, 768, 1024);
    g.save();
    g.scale(640 / WIN_W, 1024 / WIN_H); // 여기부터 m 단위
    const pane = (p: number): void => roundRect(g, p, p, WIN_W - p * 2, WIN_H - p * 2, 0.45 - p * 0.6);
    g.fillStyle = day ? '#ffffff' : '#66727f';
    pane(0.04);
    g.fill();
    g.save();
    pane(0.16);
    g.clip();
    const sky = g.createLinearGradient(0, 0, 0, WIN_H);
    (day ? ['#8fc6ee', '#cfe8f6', '#f1f6ec'] : ['#0d1830', '#1f3358', '#465872']).forEach((s, i) => sky.addColorStop(i / 2, s));
    g.fillStyle = sky;
    g.fillRect(0, 0, WIN_W, WIN_H);
    const r = rng(29);
    for (let i = 0; i < (day ? 4 : 50); i++) {
      g.fillStyle = day ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.75)';
      const x = 0.3 + r() * 2.3;
      const y = 0.3 + r() * 1.1;
      g.beginPath();
      if (day) g.ellipse(x, y, 0.32 + r() * 0.16, 0.08 + r() * 0.04, 0, 0, 7);
      else g.arc(x, y, 0.006 + r() * 0.008, 0, 7);
      g.fill();
    }
    // 뜰의 둥근 나무
    for (const [x, y, q, k] of [[0.4, 2.5, 0.5, 0], [1.2, 2.75, 0.55, 1], [2.05, 2.55, 0.5, 2], [2.75, 2.7, 0.45, 0]] as const) {
      g.fillStyle = day ? ['#8dbf8a', '#7ab07c', '#9fcb98'][k]! : '#1a3035';
      g.beginPath();
      g.arc(x, y, q, 0, 7);
      g.fill();
    }
    g.restore();
    // 가운데 창살 하나
    g.fillStyle = day ? '#ffffff' : '#66727f';
    g.fillRect(WIN_W / 2 - 0.035, 0.1, 0.07, WIN_H - 0.2);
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
  const wave: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    put(W - 0.1, BASE, top, rot, 0, s * (HALF - 0.045), PU0, PU1);
    for (const x of s < 0 ? WIN_N : WIN_S) put(WIN_W, 1.65, 1.65 + WIN_H, rot, x, s * (HALF - 0.052), 0, 640 / 768);
    low.push(boxG(W - 0.1, BASE, 0.05, 0, BASE / 2, s * (HALF - 0.08)));
    rail.push(boxG(W - 0.1, 0.06, 0.1, 0, BASE + 0.02, s * (HALF - 0.1)), boxG(W - 0.1, 0.12, 0.08, 0, 0.06, s * (HALF - 0.11)));
    // 물결 줄 둘
    for (const [y, a, ph] of [[4.95, 0.16, 0], [5.12, 0.12, 1.4]] as const) {
      const pts: Pt[] = Array.from({ length: 105 }, (_, i) => [-25.9 + i * 0.498, y + Math.sin(i * 0.55 + ph) * a, s * (HALF - 0.1)]);
      wave.push(paint(y < 5 ? BODY_COLOR : 0x9cc0ea, tubeG(pts, 0.022, 312)));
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
  PAINTED.list.push(paintAll(wave));
  const wall = new THREE.Mesh(mergeGeos(gs), new THREE.MeshBasicMaterial({ map: wallAtlas(c.bright), toneMapped: false }));
  wall.name = 'body:wall';
  c.kit.root.add(wall);
  c.statics.add(new THREE.Mesh(mergeGeos(low), trim(c)), new THREE.Mesh(mergeGeos(rail), c.P.get('bd:rail', () => new THREE.MeshStandardMaterial({ color: dimIf(0x7fa8d8, c.bright, 0.45), roughness: 0.55 }))));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -5.4], yaw: Math.PI / 2, color: BODY_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.6], yaw: Math.PI / 2, color: BODY_COLOR }
    ],
    0.15
  );
  t.name = 'body:entryTags';
  c.kit.root.add(t);
}

// ───────── 벽 앞 꾸밈 ─────────

const WOOD = 0xd9b98a;
const WHITE = 0xf2f5f8;
const TINTS = [0x7fb0e6, 0xf0a58c, 0x7cc4b0, 0xf2cf72, 0xb79ae0];

function props(c: Ctx): void {
  const out: THREE.BufferGeometry[] = [];
  const r = rng(71);
  const cy = (s: number): number => s * (HALF - 0.44);
  // 흰 장: 선반마다 상자·둥근 통·모형 공
  const cabinet = (x: number, z: number, w: number): void => {
    const n = z < 0 ? 1 : -1;
    const h = 2.3;
    out.push(paint(WHITE, boxG(w, h, 0.04, x, h / 2, z - n * 0.22), boxG(w + 0.06, 0.07, 0.52, x, h + 0.03, z), boxG(w, 0.5, 0.48, x, 0.25, z), ...[-1, 0, 1].map((s) => boxG(0.05, h, 0.48, x + s * (w / 2 - 0.02), h / 2, z)), ...[1, 2, 3].map((i) => boxG(w, 0.04, 0.46, x, 0.5 + i * 0.45, z))));
    out.push(paint(0x7fa8d8, ...[-1, 1].map((s) => boxG(0.24, 0.03, 0.03, x + (s * w) / 4, 0.38, z + n * 0.255))));
    for (let i = 0; i < 4; i++) {
      const y = 0.52 + i * 0.45;
      for (let q = x - w / 2 + 0.2; q < x + w / 2 - 0.12; q += 0.29) {
        if (Math.abs(q - x) < 0.1) continue;
        const col = TINTS[Math.floor(r() * 5)]!;
        const k = r();
        if (k < 0.45) out.push(paint(col, boxG(0.2, 0.16 + r() * 0.14, 0.28, q, y + 0.13, z + n * 0.02)));
        else if (k < 0.8) out.push(paint(col, cylG(0.08, 0.22, 'y', q, y + 0.11, z + n * 0.03, 20)), paint(WHITE, cylG(0.084, 0.03, 'y', q, y + 0.235, z + n * 0.03, 20)));
        else out.push(paint(col, sphG(0.09, q, y + 0.14, z + n * 0.03, 18)), paint(0x8a97a3, cylG(0.06, 0.05, 'y', q, y + 0.025, z + n * 0.03, 18)));
      }
    }
    c.kit.collider.addBox(x, z, w / 2 + 0.1, 0.34);
  };
  cabinet(-19.3, cy(-1), 2.4);
  cabinet(7.55, cy(-1), 2.4);
  cabinet(20.2, cy(-1), 2.4);
  cabinet(-16.5, cy(1), 2.2);
  // 나무 다리 작업대(북쪽 창 아래): 화면, 확대경, 통
  const bench = (x: number, w: number, flip: number): void => {
    const z = cy(-1) + 0.06;
    out.push(paint(WHITE, boxG(w, 0.06, 0.74, x, 0.91, z)), paint(WOOD, ...[-1, 1].flatMap((a) => [-1, 1].map((b) => boxG(0.07, 0.88, 0.07, x + a * (w / 2 - 0.1), 0.44, z + b * 0.29))), boxG(w - 0.2, 0.04, 0.5, x, 0.3, z)));
    const y = 0.94;
    const mx = x - flip * w * 0.24;
    out.push(paint(0x3a4652, boxG(0.72, 0.44, 0.03, mx, y + 0.36, z - 0.1), cylG(0.02, 0.14, 'y', mx, y + 0.08, z - 0.12, 10), boxG(0.28, 0.02, 0.18, mx, y + 0.01, z - 0.1)), paint(0x16314d, boxG(0.67, 0.39, 0.005, mx, y + 0.36, z - 0.082)));
    out.push(paint(0x6fd0e8, tubeG(Array.from({ length: 25 }, (_, i): Pt => [mx - 0.3 + i * 0.025, y + 0.36 + Math.sin(i * 0.75) * 0.1, z - 0.076]), 0.006, 72)));
    const ex = x + flip * w * 0.12;
    // 확대경
    out.push(paint(0xe4eaef, boxG(0.2, 0.03, 0.26, ex, y + 0.015, z), boxG(0.05, 0.3, 0.06, ex, y + 0.17, z - 0.1), boxG(0.06, 0.06, 0.2, ex, y + 0.32, z - 0.04)), paint(0x4a6f9c, cylG(0.03, 0.14, 'y', ex, y + 0.25, z + 0.04, 16), cylG(0.022, 0.1, 'y', ex, y + 0.39, z - 0.02, 14), boxG(0.14, 0.012, 0.12, ex, y + 0.13, z + 0.03)));
    for (let i = 0; i < 3; i++) out.push(paint(TINTS[(i + (flip > 0 ? 0 : 2)) % 5]!, latheG([[0, 0], [0.06, 0], [0.07, 0.03], [0.07, 0.17], [0, 0.17]], x + flip * w * (0.26 + i * 0.075), y, z + (i % 2) * 0.1 - 0.05, 18)));
    c.kit.collider.addBox(x, z, w / 2 + 0.08, 0.45);
  };
  bench(-15.9, 2.9, 1);
  bench(-9.2, 2.6, -1);
  bench(10.7, 2.9, 1);
  bench(16.9, 2.6, -1);
  PAINTED.list.push(paintAll(out));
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
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: BODY_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.75, ratio: 0.78 });
  k.panel({
    title: T.walk,
    color: BODY_COLOR,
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
        g.fillStyle = '#0a121c';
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
      g.fillStyle = '#eef3f9';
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
  put(T.see, A_COLOR, -13.6, 0.2);
  put(T.help, B_COLOR, -1.1, 0.2);
  put(T.instead, C_COLOR, 14.2, 0.24);
}

// ───────── 나가는 길(동쪽 벽, 문 남쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isBioHallOpen('gene');
  c.kit.panel({ title: open ? E.title : E.titleLobby, body: fill(E.body, { 문: open ? E.go : E.goLobby }), kicker: E.kicker, color: open ? NEXT_COLOR : BODY_COLOR, pos: [W / 2 - OFF - 0.07, 4.6], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.56 });
}
