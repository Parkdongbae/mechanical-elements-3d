// 기르고 발효하는 관 방 꾸밈: 온실 지붕을 덮은 밭과 장독대 마당 — 벽에 이어 그린 풍경(서 → 동: 밭이랑 → 장독대가 있는 마을 → 온실과 연구 밭 → 갈대 습지. 어두울 때는 밤 풍경),
// 기와를 얹은 흙돌담, 나무 기둥·서까래와 유리 하늘창(묶음 'grow:ceiling' — 위에서 내려다볼 때 숨긴다), 흙 바닥(구역 구획·널길·「그래서 → 다음」 화살표·완두 마당),
// 천장에 매단 구역 표지, 구역 띠 넷, 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 판 셋, 나가는 길 패널,
// 전시대 뒤 마당 꾸밈: 배추밭(A 북쪽), 장독대와 매달린 메주(A 남쪽), 모종 선반(C 북쪽), 갈대 물가(D 북쪽). 모두 움직이지 않아 한 덩어리로 합친다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, canvasTex, tagSheet, light, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, GROW_COLOR, GROW_2 } from './common';
import { TEXT, fill } from './data';
import { PAINTED, boxG, cylG, mergeGeos, paint, paintAll, rodG } from './kit';
import { cabbageG, furrowG, kidG, onggiG, potG, reedG } from './plants';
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
/** 벽 기둥 x(북·남 벽 앞) */
const PIL_X = [-20.4, -13.6, -6.8, 0, 6.8, 13.6, 20.4];
const NEXT_COLOR = 0x2a9a86;
/** 흙돌담 높이 */
const BASE = 1.05;
/** 서까래 아랫면: 벽 쪽 높이와 용마루 아래 높이 */
const EAVE = 5.7;
const RIDGE = 6.85;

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
    band.renderOrder = 2; // 바닥 그림(1)보다 나중에 그려야 글이 흙빛·가운데 길에 덮여 옅어지지 않는다
    c.kit.root.add(band);
  }
  walls(c);
  yardProps(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 풍경 그림 ─────────

/** 벽 풍경 한 장(가로 = 방 폭, 세로 = 돌담 위 벽 높이). 글자 없음 — 남쪽 벽에서는 좌우를 뒤집어 같은 구역이 같은 x 에 온다 */
function sceneryTex(day: boolean): THREE.CanvasTexture {
  const CW = 4096;
  const CH = 572;
  const X = (x: number): number => ((x + W / 2) / W) * CW;
  return canvasTex(CW, CH, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, CH * 0.8);
    const stops = day ? ['#a9d5ea', '#dcedf0', '#fbefd2'] : ['#0f1a30', '#22365a', '#4a5872'];
    stops.forEach((s, i) => sky.addColorStop(i / 2, s));
    g.fillStyle = sky;
    g.fillRect(0, 0, CW, CH);
    const r = rng(29);
    const dot = (x: number, y: number, q: number, col: string): void => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, y, q, 0, 7);
      g.fill();
    };
    if (!day) for (let i = 0; i < 240; i++) dot(r() * CW, r() * CH * 0.5, 0.8 + r() * 1.3, `rgba(255,255,255,${0.3 + r() * 0.6})`);
    dot(X(-17.5), 130, 96, day ? 'rgba(255,214,120,.3)' : 'rgba(235,240,255,.12)');
    dot(X(-17.5), 130, 52, day ? '#ffcf66' : '#eef1ff');
    for (let i = 0; i < 12; i++) {
      const x = 520 + i * 300 + r() * 120;
      const y = 60 + r() * 130;
      for (const [dx, dy, q] of [[0, 0, 26], [32, 4, 22], [-32, 5, 21], [14, -13, 20], [58, 9, 14], [-56, 9, 13]] as const) dot(x + dx, y + dy, q, day ? 'rgba(255,255,255,.85)' : 'rgba(150,170,205,.22)');
    }
    const ridge = (x0: number, x1: number, base: number, amp: number, col: string, seed: number): void => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x0, CH);
      for (let x = x0; x <= x1; x += 8) g.lineTo(x, base - amp * (0.6 + 0.28 * Math.sin(x * 0.0052 + seed) + 0.2 * Math.sin(x * 0.0137 + seed * 2)));
      g.lineTo(x1, CH);
      g.closePath();
      g.fill();
    };
    ridge(0, CW, 400, 130, day ? '#a7c3c4' : '#263e58', 1);
    ridge(0, CW, 430, 90, day ? '#93b98c' : '#1f3d44', 4);
    ridge(0, CW, 470, 46, day ? '#a9bf6c' : '#22402f', 2);
    // 밭이랑(x −22 ~ −9): 지평선 한 점으로 모이는 줄
    const vx = X(-15.5);
    g.save();
    g.beginPath();
    g.rect(0, 442, X(-8.6), CH - 442);
    g.clip();
    for (let i = -34; i < 34; i++) {
      g.fillStyle = i % 2 ? (day ? '#9a7146' : '#3a2f28') : day ? '#83a84e' : '#27432f';
      g.beginPath();
      g.moveTo(vx + i * 7, 440);
      g.lineTo(vx + (i + 1) * 7, 440);
      g.lineTo(vx + (i + 1) * 66, CH);
      g.lineTo(vx + i * 66, CH);
      g.closePath();
      g.fill();
    }
    g.restore();
    // 장독대가 있는 마을(x −8 ~ 3): 기와집과 항아리
    const house = (x: number, y: number, w: number): void => {
      const h = w * 0.36;
      g.fillStyle = day ? '#efe2c6' : '#3c4354';
      g.fillRect(x - w / 2, y - h, w, h);
      g.fillStyle = day ? '#8a5c36' : '#2a2624';
      for (const k of [-0.5, -0.17, 0.17, 0.46]) g.fillRect(x + k * w, y - h, w * 0.04, h);
      g.fillStyle = day ? '#f8f0dc' : '#ffd98a';
      g.fillRect(x - w * 0.1, y - h * 0.78, w * 0.24, h * 0.6);
      g.fillStyle = day ? '#55606a' : '#1d2530';
      g.beginPath();
      g.moveTo(x - w * 0.68, y - h * 0.92);
      g.quadraticCurveTo(x - w * 0.42, y - h * 1.18, x - w * 0.32, y - h * 1.85);
      g.lineTo(x + w * 0.32, y - h * 1.85);
      g.quadraticCurveTo(x + w * 0.42, y - h * 1.18, x + w * 0.68, y - h * 0.92);
      g.closePath();
      g.fill();
    };
    for (const [x, y, w] of [[-7.0, 466, 130], [-4.6, 456, 110], [-2.0, 470, 150], [1.2, 458, 120]] as const) house(X(x), y, w);
    const jar = (x: number, y: number, h: number): void => {
      g.fillStyle = day ? '#7a4427' : '#3a261c';
      g.beginPath();
      g.moveTo(x - h * 0.24, y);
      g.quadraticCurveTo(x - h * 0.62, y - h * 0.55, x - h * 0.28, y - h);
      g.lineTo(x + h * 0.28, y - h);
      g.quadraticCurveTo(x + h * 0.62, y - h * 0.55, x + h * 0.24, y);
      g.closePath();
      g.fill();
      g.fillRect(x - h * 0.36, y - h * 1.1, h * 0.72, h * 0.12);
    };
    for (let row = 0; row < 2; row++) for (let i = 0; i < 11; i++) jar(X(-6.9 + i * 0.86) + row * 34, 508 + row * 38, 34 + row * 12 + r() * 8);
    // 온실과 연구 밭(x 4 ~ 14)
    for (const x0 of [5.4, 8.7, 12.0]) {
      const x = X(x0);
      g.fillStyle = day ? 'rgba(236,250,250,.86)' : 'rgba(150,200,190,.35)';
      g.beginPath();
      g.moveTo(x - 124, 490);
      g.lineTo(x - 124, 440);
      g.quadraticCurveTo(x, 354, x + 124, 440);
      g.lineTo(x + 124, 490);
      g.closePath();
      g.fill();
      g.strokeStyle = day ? '#8aa9a6' : '#5d7a78';
      g.lineWidth = 3;
      g.stroke();
      for (let k = -3; k <= 3; k++) {
        g.beginPath();
        g.moveTo(x + k * 32, 490);
        g.lineTo(x + k * 32, 401 + k * k * 4.6);
        g.stroke();
      }
    }
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 38; i++) {
        const x = X(4) + i * 25 + row * 9;
        dot(x, 512 + row * 21, 7 + row * 1.5, day ? ['#7fae4e', '#a5c862', '#6b9a45'][(i + row) % 3]! : '#2b4a34');
      }
    // 갈대 습지(x 15 ~ 22)
    const wg = g.createLinearGradient(0, 470, 0, CH);
    wg.addColorStop(0, day ? '#9fd0dc' : '#2a5f78');
    wg.addColorStop(1, day ? '#5aa3bc' : '#1a4258');
    g.fillStyle = wg;
    g.beginPath();
    g.moveTo(X(15.6), 474);
    g.lineTo(CW, 474);
    g.lineTo(CW, CH);
    g.lineTo(X(14.6), CH);
    g.closePath();
    g.fill();
    for (let i = 0; i < 90; i++) {
      const x = X(14.7) + r() * (CW - X(14.7));
      const y = 500 + r() * 66;
      const h = 60 + r() * 46;
      const lean = (r() - 0.5) * 18;
      g.strokeStyle = day ? '#7f9a4c' : '#3a5440';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x, y - h * 0.5, x + lean, y - h);
      g.stroke();
      g.fillStyle = day ? '#b48a58' : '#6a5a48';
      g.beginPath();
      g.ellipse(x + lean, y - h - 7, 4, 12, lean * 0.02, 0, 7);
      g.fill();
    }
    // 나무 몇 그루
    for (const x0 of [-21.2, -9.0, 3.4, 14.2]) {
      const x = X(x0);
      g.fillStyle = day ? '#7a5636' : '#22201e';
      g.fillRect(x - 6, 430, 12, 78);
      for (const [dx, dy, q] of [[0, -14, 38], [-28, 8, 28], [28, 8, 28]] as const) dot(x + dx, 414 + dy, q, day ? '#6b9d4c' : '#1d3f2d');
    }
  });
}

// ───────── 천장: 서까래 + 유리 하늘창 ─────────

const eaveY = (z: number): number => RIDGE - ((RIDGE - EAVE) * Math.abs(z)) / HALF;

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'grow:ceiling';
  c.kit.root.add(ceil);
  const t = canvasTex(512, 512, (g) => {
    const b = c.bright;
    const gr = g.createLinearGradient(0, 0, 512, 512);
    gr.addColorStop(0, b ? '#c5e3ee' : '#13243f');
    gr.addColorStop(1, b ? '#eef6f2' : '#1b3252');
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 512);
    const r = rng(5);
    for (let i = 0; i < (b ? 12 : 40); i++) {
      g.fillStyle = b ? 'rgba(255,255,255,.4)' : 'rgba(255,255,255,.7)';
      g.beginPath();
      g.arc(60 + r() * 390, 60 + r() * 390, b ? 18 + r() * 34 : 1 + r() * 1.6, 0, 7);
      g.fill();
    }
    g.fillStyle = b ? '#b98a56' : '#5a452f';
    for (const k of [0, 252]) {
      g.fillRect(k, 0, 9, 512);
      g.fillRect(0, k, 512, 9);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(W / 4, D / 4);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false }));
  slab.rotation.x = Math.PI / 2;
  slab.position.y = H - 0.02;
  const geos: THREE.BufferGeometry[] = [];
  const zz = HALF - 0.12;
  for (const x of PIL_X) {
    const sh = new THREE.Shape();
    sh.moveTo(-zz, eaveY(zz));
    sh.lineTo(0, RIDGE);
    sh.lineTo(zz, eaveY(zz));
    sh.lineTo(zz, eaveY(zz) + 0.26);
    sh.lineTo(0, RIDGE + 0.26);
    sh.lineTo(-zz, eaveY(zz) + 0.26);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    g.translate(x - 0.1, 0, 0);
    geos.push(g, boxG(0.18, 0.2, 9.2, x, eaveY(4.6) - 0.08, 0), boxG(0.14, RIDGE - eaveY(4.6) + 0.06, 0.14, x, (RIDGE + eaveY(4.6)) / 2, 0));
  }
  for (const z of [-7.6, -3.8, 0, 3.8, 7.6]) geos.push(rodG([-W / 2 + 0.1, eaveY(z) + 0.18, z], [W / 2 - 0.1, eaveY(z) + 0.18, z], 0.1, 12));
  ceil.add(new THREE.Mesh(mergeGeos(geos), c.M.wood));
  mergeStatic(ceil);
  collapseStatics(ceil);
  ceil.add(slab);
  const lampG: THREE.BufferGeometry[] = [];
  for (let x = -17; x <= 17.1; x += 6.8) for (const z of [-4.6, 4.6]) lampG.push(cylG(0.25, 0.05, 'y', x, 5.95, z, 24), rodG([x, 5.97, z], [x, eaveY(z) + 0.4, z], 0.012, 5));
  const lamps = new THREE.Mesh(mergeGeos(lampG), c.M.lamp);
  lamps.name = 'grow:lamps';
  ceil.add(lamps);
  if (!c.bright) {
    for (const x of [-18.5, -12.3, -6, 0.2, 6.4, 12.6, 18.8]) {
      const p = new THREE.PointLight(0xfff0d8, 95, 0, 1.4);
      p.position.set(x, 5.9, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.8);
  }
  // 완두 마당을 비추는 등 하나(전시대마다 따로 달지 않는다)
  light(c, [YARD_X, 5.5, YARD_FRONT + 2.6], [YARD_X, 0.9, -8.6], { intensity: 80, angle: 0.55 });
}

// ───────── 구역 표지 ─────────

function zoneSigns(c: Ctx): void {
  const n = ZONES.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    ZONES.forEach((zz, i) => {
      const z = T.zones[zz.key];
      const y0 = i * 256;
      g.fillStyle = '#2a2017';
      g.fillRect(0, y0, 1024, 256);
      g.fillStyle = css(zz.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#fdf6e8';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'grow:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const back: THREE.BufferGeometry[] = [];
  const sy = 5.0;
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
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }))); // 등 가까이라 빛을 받으면 글이 하얗게 날아간다
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 44;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(41);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    g.globalAlpha = b ? 0.45 : 0.35;
    g.fillStyle = b ? '#d8bd8e' : '#3a2d20';
    g.fillRect(0, 0, W * PX, D * PX);
    // 흙 결(잔돌)
    for (let i = 0; i < 7000; i++) {
      g.globalAlpha = b ? 0.1 + r() * 0.2 : 0.06 + r() * 0.12;
      g.fillStyle = r() > 0.5 ? '#8f6c44' : b ? '#f0dfbb' : '#7a6248';
      g.beginPath();
      g.ellipse(r() * W * PX, r() * D * PX, 1 + r() * 4, 1 + r() * 2.5, r() * 3, 0, 7);
      g.fill();
    }
    g.fillStyle = css(GROW_2);
    g.globalAlpha = b ? 0.4 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.12 : 0.07;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = b ? 0.6 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 30);
      g.stroke();
    }
    // 가운데 길: 납작한 돌을 깐 길
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.7 : 0.42;
    g.fillStyle = b ? '#e8dcc2' : '#4a4034';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    const ch = (2 * AISLE * PX) / 5;
    for (let row = 0; row < 5; row++)
      for (let x = ax0 - (row % 2) * 40; x < ax1; ) {
        const w = 62 + r() * 46;
        const xa = Math.max(x, ax0);
        const xb = Math.min(x + w, ax1);
        if (xb - xa > 12) {
          g.globalAlpha = b ? 0.55 : 0.35;
          g.fillStyle = b ? ['#d5c6a6', '#cbbd9f', '#dccfb4'][Math.floor(r() * 3)]! : ['#5a4e3f', '#524739', '#63564a'][Math.floor(r() * 3)]!;
          roundRect(g, xa + 3, toZ(-AISLE) + row * ch + 3, xb - xa - 6, ch - 6, 9);
          g.fill();
        }
        x += w;
      }
    g.globalAlpha = b ? 0.85 : 0.6;
    g.fillStyle = css(GROW_COLOR);
    for (const q of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(q) - 3, ax1 - ax0, 6);
    // 「그래서 → 다음」 화살표
    for (let x = X_A + 1.9; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.4)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const Lw = 1.6 * PX;
      const w = 0.36 * PX;
      g.globalAlpha = b ? 0.95 : 0.8;
      g.fillStyle = b ? '#6b4a1c' : '#fbf2df';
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
    // 완두 마당 바닥
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yx1 = toX(YARD_X + YARD_W / 2);
    g.globalAlpha = b ? 0.28 : 0.16;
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
  m.name = 'grow:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽: 풍경 + 흙돌담 + 나무 기둥 ─────────

/** 흙에 돌을 박은 담 결(가로 2 m × 세로 1 m 한 장) */
function wallTex(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(512, 256, (g) => {
    g.fillStyle = bright ? '#c9a271' : '#5d4a36';
    g.fillRect(0, 0, 512, 256);
    const r = rng(17);
    const tone = bright ? ['#b9b2a4', '#a49c8e', '#cbc4b5', '#978f82'] : ['#55514a', '#4a463f', '#605b53', '#423e38'];
    for (let row = 0; row < 4; row++)
      for (let i = 0; i < 8; i++) {
        const x = i * 64 + (row % 2) * 32 + r() * 8;
        const y = 34 + row * 62;
        const w = 21 + r() * 7;
        const h = 17 + r() * 6;
        const col = tone[Math.floor(r() * 4)]!;
        for (const dx of [-512, 0]) {
          g.fillStyle = 'rgba(60,42,26,.35)';
          g.beginPath();
          g.ellipse(x + dx + 2, y + 4, w, h, 0, 0, 7);
          g.fill();
          g.fillStyle = col;
          g.beginPath();
          g.ellipse(x + dx, y, w, h, 0, 0, 7);
          g.fill();
        }
      }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function walls(c: Ctx): void {
  const top = H - 0.02;
  const h = top - BASE;
  const gs: THREE.BufferGeometry[] = [];
  const mud: THREE.BufferGeometry[] = [];
  /** u0~u1 은 그림의 가로 자리(남쪽 벽처럼 뒤집어 붙일 때 u0 > u1), v0 은 아래 끝 */
  const put = (len: number, hh: number, rot: number, x: number, y0: number, z: number, u0: number, u1: number, v0: number): void => {
    const geo = new THREE.PlaneGeometry(len, hh);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), v0 + uv.getY(k) * (hh / h));
    geo.rotateY(rot);
    geo.translate(x, y0 + hh / 2, z);
    gs.push(geo);
  };
  const mudWall = (len: number, rot: number, x: number, z: number): void => {
    const geo = new THREE.PlaneGeometry(len, BASE);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * len) / 2, uv.getY(k) * BASE);
    geo.rotateY(rot);
    geo.translate(x, BASE / 2, z);
    mud.push(geo);
  };
  const tile: THREE.BufferGeometry[] = [];
  const wood: THREE.BufferGeometry[] = [];
  const foot: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    put(W - 0.1, h, s > 0 ? Math.PI : 0, 0, BASE, s * (HALF - 0.045), s > 0 ? 1 : 0, s > 0 ? 0 : 1, 0);
    mudWall(W - 0.1, s > 0 ? Math.PI : 0, 0, s * (HALF - 0.085));
    tile.push(rodG([-W / 2 + 0.05, BASE + 0.03, s * (HALF - 0.1)], [W / 2 - 0.05, BASE + 0.03, s * (HALF - 0.1)], 0.085, 14));
  }
  const len = HALF - 2.2;
  const du = len / W;
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    for (const s of [-1, 1]) {
      const zc = s * (2.2 + len / 2);
      const e = sx < 0 ? 0.005 : 1 - 0.005 - du;
      put(len, h, rot, xw, BASE, zc, s > 0 ? e : e + du, s > 0 ? e + du : e, 0);
      mudWall(len, rot, sx * (W / 2 - 0.085), zc);
      tile.push(rodG([sx * (W / 2 - 0.1), BASE + 0.03, zc - len / 2], [sx * (W / 2 - 0.1), BASE + 0.03, zc + len / 2], 0.085, 14));
    }
    put(4.4, top - 4.0, rot, xw, 4.0, 0, sx < 0 ? 0.02 : 0.88, sx < 0 ? 0.02 + 4.4 / W : 0.88 + 4.4 / W, (4.0 - BASE) / h);
  }
  const wall = new THREE.Mesh(mergeGeos(gs), new THREE.MeshBasicMaterial({ map: sceneryTex(c.bright), toneMapped: false }));
  wall.name = 'grow:scenery';
  c.kit.root.add(wall);
  c.statics.add(new THREE.Mesh(mergeGeos(mud), c.P.get('gw:mudWall', () => new THREE.MeshStandardMaterial({ map: wallTex(c.bright), roughness: 0.95 }))));
  for (const s of [-1, 1])
    for (const x of PIL_X) {
      const z = s * (HALF - 0.3);
      const y1 = eaveY(HALF - 0.3) + 0.08;
      wood.push(cylG(0.13, y1 - 0.14, 'y', x, 0.14 + (y1 - 0.14) / 2, z, 18));
      foot.push(boxG(0.42, 0.14, 0.42, x, 0.07, z));
      c.kit.collider.addBox(x, z, 0.22, 0.24);
    }
  c.statics.add(new THREE.Mesh(mergeGeos(tile), c.M.roof), new THREE.Mesh(mergeGeos(wood), c.M.wood), new THREE.Mesh(mergeGeos(foot), c.M.stoneDark));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -4.8], yaw: Math.PI / 2, color: GROW_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.6], yaw: Math.PI / 2, color: GROW_COLOR }
    ],
    0.16
  );
  t.name = 'grow:entryTags';
  c.kit.root.add(t);
}

// ───────── 전시대 뒤 마당 ─────────

function yardProps(c: Ctx): void {
  const out: THREE.BufferGeometry[] = [];
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0): void => {
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    out.push(g);
  };
  const r = rng(61);
  // A 북쪽: 배추밭
  put(furrowG(6.4, 2.2, 3, 0.14), -12.4, 0, -9.25);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) put(cabbageG(0.19 + r() * 0.03, (i % 3) + 1), -15.2 + i * 0.7, 0.15, -9.25 + (row - 1) * (2.2 / 3), r() * 6);
  c.kit.collider.addBox(-12.4, -9.25, 3.3, 1.2);
  // A 남쪽: 장독대(돌 단 위 옹기) + 매달린 메주
  put(paint(c.bright ? 0xa9a294 : 0x8a8478, boxG(6.6, 0.26, 1.9, 0, 0.13, 0), boxG(6.9, 0.1, 2.2, 0, 0.05, 0)), -11.8, 0, 9.35);
  const jars: [number, number, number, number][] = [
    [-14.6, 9.8, 0.4, 0.92], [-13.55, 9.8, 0.36, 0.8], [-12.55, 9.8, 0.4, 0.95], [-11.5, 9.8, 0.36, 0.82], [-10.5, 9.8, 0.4, 0.9], [-9.45, 9.8, 0.34, 0.76],
    [-14.1, 8.9, 0.26, 0.5], [-13.1, 8.9, 0.29, 0.56], [-12.1, 8.9, 0.25, 0.46], [-11.05, 8.9, 0.29, 0.56], [-10.0, 8.9, 0.26, 0.5], [-9.1, 8.9, 0.24, 0.44]
  ];
  jars.forEach(([x, z, rr, h], i) => put(onggiG(rr, h, true, 0, [0x7a4326, 0x6b3a22, 0x84502e][i % 3]!), x, 0.26, z));
  c.kit.collider.addBox(-11.8, 9.35, 3.5, 1.1);
  // 메주: 나무 걸이에 짚으로 묶어 매단다
  const mx = -16.0;
  const rail: THREE.BufferGeometry[] = [rodG([mx - 0.75, 2.2, 9.6], [mx + 0.75, 2.2, 9.6], 0.03, 8)];
  for (const s of [-1, 1]) rail.push(rodG([mx + s * 0.7, 0, 9.35], [mx + s * 0.7, 2.24, 9.6], 0.032, 8), rodG([mx + s * 0.7, 0, 9.85], [mx + s * 0.7, 2.24, 9.6], 0.032, 8));
  put(paint(0x8a5c36, ...rail), 0, 0, 0);
  for (let i = 0; i < 5; i++) {
    const x = mx - 0.52 + i * 0.26;
    const y = 1.55 - (i % 2) * 0.12;
    put(paint(0xb98a52, boxG(0.17, 0.24, 0.15, x, y, 9.6)), 0, 0, 0);
    put(paint(0xe0c582, boxG(0.02, 0.25, 0.16, x, y, 9.6), boxG(0.18, 0.02, 0.16, x, y, 9.6), rodG([x, y + 0.12, 9.6], [x, 2.2, 9.6], 0.007, 5)), 0, 0, 0);
  }
  c.kit.collider.addBox(mx, 9.6, 0.85, 0.35);
  // C 북쪽: 모종 선반
  put(paint(0x9a6a3c, boxG(5.6, 0.05, 0.7, 0, 0.85, 0), boxG(5.6, 0.05, 0.7, 0, 0.4, 0), ...[-2.7, 0, 2.7].flatMap((x) => [-0.3, 0.3].map((z) => boxG(0.06, 0.85, 0.06, x, 0.425, z)))), 9.9, 0, -9.7);
  for (let i = 0; i < 12; i++) {
    const x = 7.42 + i * 0.45;
    const pot = potG(0.11, 0.15);
    put(pot, x, 0.875, -9.7);
    put(kidG(i % 3 !== 0, i % 2 === 0, i % 4 < 2), x, 1.02, -9.7, i);
  }
  c.kit.collider.addBox(9.9, -9.7, 2.9, 0.45);
  // D 북쪽: 갈대 물가
  put(paint(0x8a8478, boxG(5.0, 0.16, 1.5, 0, 0.08, 0)), 18.2, 0, -9.7);
  put(paint(0x4f9cb8, boxG(4.8, 0.02, 1.3, 0, 0.165, 0)), 18.2, 0, -9.7);
  for (let i = 0; i < 9; i++) put(reedG(1.0 + r() * 0.3, 6, 0.4, i + 1), 16.1 + i * 0.52, 0.16, -9.75 + (i % 2) * 0.35);
  c.kit.collider.addBox(18.2, -9.7, 2.6, 0.85);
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
  const x = -19.6;
  const z = 3.95;
  stand(c, x, z, 2.7);
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: GROW_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.75, ratio: 0.68 });
  k.panel({
    title: T.walk,
    color: GROW_COLOR,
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
        g.fillStyle = '#140f08';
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
      g.fillStyle = '#f6f2ea';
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
  const sz = D / 2 - OFF - 0.05;
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, z: number, split: number): void => {
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, z], rotY: z < 0 ? 0 : Math.PI, width: 3.0, y: 2.6, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.ferment, A_COLOR, -10.2, sz, 0.4);
  put(T.years, B_COLOR, 2.7, sz, 0.26);
  put(T.ways, C_COLOR, 10.2, sz, 0.34);
}

// ───────── 나가는 길(동쪽 벽, 문 남쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isBioHallOpen('germ');
  c.kit.panel({ title: open ? E.title : E.titleLobby, body: fill(E.body, { 문: open ? E.go : E.goLobby }), kicker: E.kicker, color: open ? NEXT_COLOR : GROW_COLOR, pos: [W / 2 - OFF - 0.05, 4.6], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.56 });
}
