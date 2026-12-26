// 땅·물·바람·햇빛의 관 방 꾸밈: 들판의 유리 온실 — 벽에 이어 그린 풍경(서 → 동: 햇빛 들판 → 댐과 강 → 바다 → 김이 오르는 언덕 → 마을. 어두울 때는 밤 풍경),
// 밝은 나무 기둥과 휜 나무 보·하늘이 비치는 유리 천장(묶음 'renew:ceiling' — 위에서 내려다볼 때 숨긴다), 풀빛 바닥(구역 구획·가운데 길·「그래서 → 다음」 화살표·전지판 마당),
// 천장에 매단 구역 표지, 구역 띠 넷(에너지 꼴이 바뀌는 길 + 띠 글), 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 판 셋, 나가는 길 패널, 화분,
// 그리고 북쪽 벽 위 「돌리는 힘은 달라도 발전기는 같아요」: 물·바람·증기가 같은 꼴의 발전기를 돌리고, 태양 전지는 발전기 없이 — 모두 한 전선으로 전구 다섯을 켠다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, TagBag, canvasTex, tagSheet, light, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, RENEW_COLOR, RENEW_2 } from './common';
import { TEXT, fill } from './data';
import { FlowDots, LampSet, type Pt, boxG, cylG, mergeGeos, rodG, tubeG } from './kit';
import { bladeG, genG, pvMat, turbineG } from './power';
import type { Zone, ZoneKey } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';
import { isEnergyHallOpen } from '../../registry';

const T = TEXT;
const OFF = 0.1;
const HALF = D / 2;
/** 벽 기둥 x(북·남 벽 앞) */
const PIL_X = [-24, -18, -12, -6, 0, 6, 12, 18, 24];
const NEXT_COLOR = 0x3a78c4;
/** 벽 아래 나무 판 높이 */
const BASE = 0.95;
/** 휜 보: 벽에서의 아랫면 높이와 가운데 아랫면 높이 */
const ARCH0 = 5.88;
const ARCH1 = 7.05;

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
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  const road = energyRoad(c);
  return { stations: 0, update: road, dispose() {} };
}

// ───────── 풍경 그림 ─────────

/** 벽 풍경 한 장(가로 = 방 폭 52 m, 세로 = 나무 판 위 벽 높이). 글자 없음 — 남쪽 벽에서는 좌우를 뒤집어 같은 구역이 같은 x 에 온다 */
function sceneryTex(bright: boolean): THREE.CanvasTexture {
  const CW = 4096;
  const CH = 520;
  const X = (x: number): number => ((x + W / 2) / W) * CW;
  return canvasTex(CW, CH, (g) => {
    const day = bright;
    const sky = g.createLinearGradient(0, 0, 0, CH * 0.8);
    if (day) {
      sky.addColorStop(0, '#9fd2ee');
      sky.addColorStop(0.6, '#d6edf8');
      sky.addColorStop(1, '#f6f3dc');
    } else {
      sky.addColorStop(0, '#0c1830');
      sky.addColorStop(0.65, '#1d3557');
      sky.addColorStop(1, '#41587a');
    }
    g.fillStyle = sky;
    g.fillRect(0, 0, CW, CH);
    const r = rng(73);
    if (!day)
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`;
        g.beginPath();
        g.arc(r() * CW, r() * CH * 0.5, 0.8 + r() * 1.4, 0, 7);
        g.fill();
      }
    // 해(낮) 또는 달(밤)
    g.fillStyle = day ? 'rgba(255,214,96,.28)' : 'rgba(235,240,255,.12)';
    for (const q of [120, 88]) {
      g.beginPath();
      g.arc(X(-21), 130, q, 0, 7);
      g.fill();
    }
    g.fillStyle = day ? '#ffd052' : '#eef1ff';
    g.beginPath();
    g.arc(X(-21), 130, 54, 0, 7);
    g.fill();
    // 구름
    g.fillStyle = day ? 'rgba(255,255,255,.85)' : 'rgba(150,170,205,.25)';
    for (let i = 0; i < 13; i++) {
      const x = 380 + i * 295 + r() * 120;
      const y = 60 + r() * 120;
      for (const [dx, dy, q] of [[0, 0, 26], [32, 4, 22], [-32, 5, 21], [14, -13, 20], [58, 9, 14], [-56, 9, 13]] as const) {
        g.beginPath();
        g.arc(x + dx, y + dy, q, 0, 7);
        g.fill();
      }
    }
    const ridge = (x0: number, x1: number, base: number, amp: number, col: string, seed: number, step = 8): void => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x0, CH);
      for (let x = x0; x <= x1; x += step) {
        const edge = Math.min(1, Math.min(x - x0, x1 - x) / 160);
        g.lineTo(x, base - edge * amp * (0.6 + 0.28 * Math.sin(x * 0.0052 + seed) + 0.2 * Math.sin(x * 0.0137 + seed * 2)));
      }
      g.lineTo(x1, CH);
      g.closePath();
      g.fill();
    };
    // 먼 산 → 가까운 언덕
    ridge(0, CW, 390, 120, day ? '#a9c6cf' : '#223c57', 1);
    ridge(0, CW, 420, 80, day ? '#8db79a' : '#1c3a44', 4);
    ridge(0, X(4.4), 460, 70, day ? '#7fb268' : '#1b3d2f', 2);
    ridge(X(6.4), CW, 460, 80, day ? '#7fb268' : '#1b3d2f', 6);
    // 댐과 강(x −4 ~ 0)
    const dx0 = X(-4.2);
    const dx1 = X(-1.0);
    g.fillStyle = day ? '#5aa7d6' : '#23537a';
    g.fillRect(dx0, 356, dx1 - dx0, 60);
    g.fillStyle = day ? '#c9c6bd' : '#5c6470';
    g.beginPath();
    g.moveTo(dx0 - 20, 350);
    g.lineTo(dx1 + 20, 350);
    g.lineTo(dx1 - 14, 470);
    g.lineTo(dx0 + 14, 470);
    g.closePath();
    g.fill();
    g.fillStyle = day ? '#eef8fd' : '#7fb4d6';
    for (let i = 0; i < 3; i++) g.fillRect(dx0 + 62 + i * 62, 366, 26, 104);
    g.fillStyle = day ? '#5aa7d6' : '#23537a';
    g.beginPath();
    g.moveTo(dx0 + 20, 470);
    g.lineTo(dx1 - 20, 470);
    g.lineTo(dx1 + 90, CH);
    g.lineTo(dx0 - 20, CH);
    g.closePath();
    g.fill();
    // 바다(x 0.6 ~ 8.4)
    const sx0 = X(0.8);
    const sx1 = X(7.6);
    const sg = g.createLinearGradient(0, 398, 0, CH);
    sg.addColorStop(0, day ? '#8cc9e6' : '#2a5f86');
    sg.addColorStop(1, day ? '#3f8fc0' : '#163c5c');
    g.fillStyle = sg;
    g.beginPath();
    g.moveTo(sx0, 400);
    g.lineTo(sx1, 400);
    g.quadraticCurveTo(sx1 + 90, 460, sx1 + 60, CH);
    g.lineTo(sx0 - 60, CH);
    g.quadraticCurveTo(sx0 - 80, 460, sx0, 400);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.5)';
    g.lineWidth = 2.5;
    for (let i = 0; i < 26; i++) {
      const x = sx0 + r() * (sx1 - sx0 - 50);
      const y = 418 + r() * 92;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 13, y - 6, x + 26, y);
      g.stroke();
    }
    // 풍력 발전기(바다 넷, 들판 둘)
    const mill = (x: number, y: number, h: number, a0: number): void => {
      g.strokeStyle = day ? '#fbfdff' : '#b9c7d6';
      g.lineCap = 'round';
      g.lineWidth = h * 0.045;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y - h);
      g.stroke();
      g.lineWidth = h * 0.04;
      for (let i = 0; i < 3; i++) {
        const a = a0 + (i * Math.PI * 2) / 3;
        g.beginPath();
        g.moveTo(x, y - h);
        g.lineTo(x + Math.cos(a) * h * 0.55, y - h + Math.sin(a) * h * 0.55);
        g.stroke();
      }
    };
    mill(X(1.9), 440, 150, 0.2);
    mill(X(3.6), 428, 120, 1.1);
    mill(X(5.2), 446, 160, 0.7);
    mill(X(6.8), 424, 105, 1.7);
    mill(X(-7.4), 452, 170, 0.4);
    // 들판의 태양 전지판(x −17 ~ −9)
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 9; i++) {
        const x = X(-17 + i * 0.95) + row * 26;
        const y = 434 + row * 38;
        const s = 1 + row * 0.25;
        g.fillStyle = day ? '#24508f' : '#1a3560';
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 50 * s, y);
        g.lineTo(x + 40 * s, y + 22 * s);
        g.lineTo(x - 10 * s, y + 22 * s);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(225,238,250,.65)';
        g.lineWidth = 2;
        g.stroke();
      }
    // 김이 오르는 언덕(x 9 ~ 14)
    g.fillStyle = day ? 'rgba(255,255,255,.7)' : 'rgba(190,205,225,.3)';
    for (const x0 of [9.8, 11.6, 13.4])
      for (let i = 0; i < 9; i++) {
        g.beginPath();
        g.arc(X(x0) + Math.sin(i * 1.3 + x0) * (4 + i * 2), 420 - i * 21, 9 + i * 2.7, 0, 7);
        g.fill();
      }
    // 마을(x 16 ~ 25)
    for (let i = 0; i < 16; i++) {
      const x = X(16.2 + i * 0.56);
      const y = 448 + (i % 3) * 16;
      const w = 30 + r() * 12;
      const h = 26 + r() * 14;
      g.fillStyle = day ? ['#f3e6cd', '#e9d3b5', '#f7efe2'][i % 3]! : '#33425a';
      g.fillRect(x, y - h, w, h);
      g.fillStyle = day ? ['#c26a4a', '#8a5a48', '#5d7487'][i % 3]! : '#1d2838';
      g.beginPath();
      g.moveTo(x - 5, y - h);
      g.lineTo(x + w / 2, y - h - 17);
      g.lineTo(x + w + 5, y - h);
      g.closePath();
      g.fill();
      g.fillStyle = day ? '#6f9dbb' : '#ffd877';
      g.fillRect(x + w * 0.2, y - h * 0.65, 7, 9);
      g.fillRect(x + w * 0.6, y - h * 0.65, 7, 9);
    }
    // 앞쪽 풀과 나무(바다·강은 비운다)
    for (let x = 0; x < CW; x += 7) {
      if ((x > dx0 - 40 && x < dx1 + 100) || (x > sx0 - 70 && x < sx1 + 70)) continue;
      g.strokeStyle = day ? ['#5f9a4a', '#78ad58', '#4e8a40'][(x / 7) % 3 | 0]! : '#17352a';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, CH);
      g.lineTo(x + (r() - 0.5) * 8, CH - 12 - r() * 20);
      g.stroke();
    }
    for (const x0 of [-24.6, -22.6, -18.4, -8.6, -5.4, 8.6, 15.2, 25.2]) {
      const x = X(x0);
      g.fillStyle = day ? '#7a5636' : '#22201e';
      g.fillRect(x - 5, 440, 10, 60);
      g.fillStyle = day ? '#5b9a4b' : '#1a3c2c';
      for (const [dx, dy, q] of [[0, -14, 34], [-24, 6, 25], [24, 6, 25]] as const) {
        g.beginPath();
        g.arc(x + dx, 424 + dy, q, 0, 7);
        g.fill();
      }
    }
  });
}

// ───────── 천장: 휜 나무 보 + 유리 ─────────

const archY = (z: number): number => ARCH1 - (ARCH1 - ARCH0) * (z / (HALF - 0.3)) ** 2;

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'renew:ceiling';
  c.kit.root.add(ceil);
  // 유리 천장: 칸마다 하늘(밝을 때 구름, 어두울 때 별)과 흰 살
  const t = canvasTex(512, 512, (g) => {
    const b = c.bright;
    const gr = g.createLinearGradient(0, 0, 512, 512);
    gr.addColorStop(0, b ? '#bfe1f2' : '#13243f');
    gr.addColorStop(1, b ? '#e4f3fa' : '#1b3252');
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 512);
    const r = rng(5);
    for (let i = 0; i < (b ? 14 : 40); i++) {
      g.fillStyle = b ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.7)';
      g.beginPath();
      g.arc(60 + r() * 390, 60 + r() * 390, b ? 18 + r() * 34 : 1 + r() * 1.6, 0, 7);
      g.fill();
    }
    g.fillStyle = b ? '#f7f4ec' : '#7b848f';
    for (const k of [0, 254]) {
      g.fillRect(k, 0, 6, 512);
      g.fillRect(0, k, 512, 6);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(W / 4, D / 4);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false }));
  slab.rotation.x = Math.PI / 2;
  slab.position.y = H - 0.02;
  // 휜 보
  const sh = new THREE.Shape();
  const n = 28;
  const zz = HALF - 0.12;
  sh.moveTo(-zz, archY(-zz));
  for (let i = 1; i <= n; i++) sh.lineTo(-zz + (2 * zz * i) / n, archY(-zz + (2 * zz * i) / n));
  for (let i = n; i >= 0; i--) sh.lineTo(-zz + (2 * zz * i) / n, archY(-zz + (2 * zz * i) / n) + 0.3);
  sh.closePath();
  const geos: THREE.BufferGeometry[] = [];
  for (const x of PIL_X) {
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    g.translate(x - 0.1, 0, 0);
    geos.push(g);
  }
  for (const z of [-8, -4, 0, 4, 8]) geos.push(boxG(W - 0.2, 0.14, 0.12, 0, archY(z) + 0.3 + 0.05, z));
  ceil.add(new THREE.Mesh(mergeGeos(geos), c.M.wood));
  mergeStatic(ceil);
  collapseStatics(ceil);
  ceil.add(slab);
  const lampG: THREE.BufferGeometry[] = [];
  for (let x = -21; x <= 21; x += 6) for (const z of [-4.6, 4.6]) lampG.push(cylG(0.26, 0.05, 'y', x, 6.28, z, 24), rodG([x, 6.3, z], [x, archY(z) + 0.35, z], 0.012, 5));
  const lamps = new THREE.Mesh(mergeGeos(lampG), c.M.lamp);
  lamps.name = 'renew:lamps';
  ceil.add(lamps);
  if (!c.bright) {
    for (const [x, k] of [
      [-20, 230],
      [-15, 230],
      [-8.5, 260],
      [-1, 260],
      [6, 260],
      [13, 260],
      [19.5, 260]
    ] as const) {
      const p = new THREE.PointLight(0xfff0d8, k * 0.38, 0, 1.4);
      p.position.set(x, 6.2, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.78);
  }
  // 전지판 마당을 비추는 등 하나(전시대마다 따로 달지 않는다)
  light(c, [YARD_X, 5.7, YARD_FRONT + 2.4], [YARD_X, 1.0, -9.6], { intensity: 85, angle: 0.55 });
}

// ───────── 구역 표지 ─────────

function zoneSigns(c: Ctx): void {
  const n = ZONES.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    ZONES.forEach((zz, i) => {
      const z = T.zones[zz.key];
      const y0 = i * 256;
      g.fillStyle = '#18251c';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(zz.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f3faf3';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'renew:zoneSigns';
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
    for (const dz of [-1.7, 1.7]) back.push(rodG([sx, sy + 0.5, dz], [sx, H - 0.05, dz], 0.012, 4));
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
    // 풀밭 결(짧은 풀잎)
    g.globalAlpha = b ? 0.55 : 0.3;
    g.fillStyle = b ? '#a4cf86' : '#1f3a28';
    g.fillRect(0, 0, W * PX, D * PX);
    g.lineWidth = 2;
    for (let i = 0; i < 9000; i++) {
      const x = r() * W * PX;
      const y = r() * D * PX;
      g.globalAlpha = b ? 0.12 + r() * 0.2 : 0.06 + r() * 0.1;
      g.strokeStyle = r() > 0.5 ? '#6d9f52' : b ? '#bfdc9f' : '#4d7a48';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 8, y - 5 - r() * 8);
      g.stroke();
    }
    g.fillStyle = css(RENEW_2);
    g.globalAlpha = b ? 0.35 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.13 : 0.07;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = b ? 0.65 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 30);
      g.stroke();
    }
    // 가운데 길: 나무 널
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.75 : 0.42;
    g.fillStyle = b ? '#ead9bb' : '#5a4a36';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.35 : 0.3;
    g.fillStyle = b ? '#a88656' : '#1e1710';
    for (let x = ax0; x < ax1; x += 0.5 * PX) g.fillRect(x, toZ(-AISLE), 2, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.85 : 0.6;
    g.fillStyle = css(RENEW_COLOR);
    for (const q of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(q) - 3, ax1 - ax0, 6);
    // 「그래서 → 다음」 화살표
    g.globalAlpha = b ? 0.95 : 0.8;
    for (let x = X_A + 1.9; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.4)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const Lw = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = b ? '#2f5a38' : '#eef6ec';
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
    // 전지판 마당 바닥
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yx1 = toX(YARD_X + YARD_W / 2);
    g.globalAlpha = b ? 0.25 : 0.16;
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
  m.name = 'renew:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽: 풍경 + 나무 판 + 나무 기둥 ─────────

function walls(c: Ctx): void {
  const top = H - 0.02;
  const h = top - BASE;
  const gs: THREE.BufferGeometry[] = [];
  /** u0~u1 은 그림의 가로 자리(남쪽 벽처럼 뒤집어 붙일 때 u0 > u1), v0 은 아래 끝 */
  const put = (len: number, hh: number, rot: number, x: number, y0: number, z: number, u0: number, u1: number, v0: number): void => {
    const geo = new THREE.PlaneGeometry(len, hh);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), v0 + uv.getY(k) * (hh / h));
    geo.rotateY(rot);
    geo.translate(x, y0 + hh / 2, z);
    gs.push(geo);
  };
  const wood: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    put(W - 0.1, h, s > 0 ? Math.PI : 0, 0, BASE, s * (HALF - 0.045), s > 0 ? 1 : 0, s > 0 ? 0 : 1, 0);
    wood.push(boxG(W - 0.1, BASE, 0.08, 0, BASE / 2, s * (HALF - 0.04)));
    dark.push(boxG(W - 0.1, 0.07, 0.13, 0, BASE + 0.02, s * (HALF - 0.065)), boxG(W - 0.1, 0.14, 0.11, 0, 0.07, s * (HALF - 0.055)));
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
      wood.push(boxG(0.08, BASE, len, sx * (W / 2 - 0.04), BASE / 2, zc));
      dark.push(boxG(0.13, 0.07, len, sx * (W / 2 - 0.065), BASE + 0.02, zc), boxG(0.11, 0.14, len, sx * (W / 2 - 0.055), 0.07, zc));
    }
    put(4.4, top - 4.0, rot, xw, 4.0, 0, sx < 0 ? 0.02 : 0.9, sx < 0 ? 0.02 + 4.4 / W : 0.9 + 4.4 / W, (4.0 - BASE) / h);
  }
  const wall = new THREE.Mesh(mergeGeos(gs), new THREE.MeshBasicMaterial({ map: sceneryTex(c.bright), toneMapped: false }));
  wall.name = 'renew:scenery';
  c.kit.root.add(wall);
  // 널 이음 줄
  for (const s of [-1, 1]) for (let x = -W / 2 + 0.7; x < W / 2; x += 0.65) dark.push(boxG(0.012, BASE - 0.16, 0.012, x, BASE / 2 + 0.06, s * (HALF - 0.082)));
  // 나무 기둥
  for (const s of [-1, 1])
    for (const x of PIL_X) {
      const z = s * (HALF - 0.28);
      wood.push(boxG(0.22, archY(HALF - 0.28) + 0.05, 0.26, x, (archY(HALF - 0.28) + 0.05) / 2, z));
      dark.push(boxG(0.3, 0.22, 0.34, x, 0.11, z));
      c.kit.collider.addBox(x, z, 0.22, 0.24);
    }
  c.statics.add(new THREE.Mesh(mergeGeos(wood), c.M.wood), new THREE.Mesh(mergeGeos(dark), c.M.woodDark));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -4.6], yaw: Math.PI / 2, color: RENEW_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.6], yaw: Math.PI / 2, color: RENEW_COLOR }
    ],
    0.16
  );
  t.name = 'renew:entryTags';
  c.kit.root.add(t);
}

// ───────── 북쪽 벽 위 「돌리는 힘은 달라도 발전기는 같아요」 ─────────

function energyRoad(c: Ctx): (dt: number, t: number) => void {
  const M = c.M;
  const Y = 4.55;
  const Z = -HALF + 1.15;
  const PVX = -19.6;
  const WTX = -4.0;
  const WDX = 3.4;
  const STX = 9.2;
  const R = 0.24;
  const GAP = 0.09;
  const wireY = Y + 0.72;
  const root = c.kit.root;
  const iron: THREE.BufferGeometry[] = [];
  const copper: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const shelf = (x: number, w: number): void => {
    iron.push(boxG(w, 0.06, 0.95, x, Y - 0.42, -HALF + 0.62), ...[-1, 1].map((s) => rodG([x + s * w * 0.42, Y - 0.95, -HALF + 0.12], [x + s * w * 0.42, Y - 0.44, Z + 0.1], 0.025)));
  };
  const tap = (x: number, y: number, z = Z): void => {
    for (const k of [-1, 1]) copper.push(rodG([x + k * 0.05, y, z], [x + k * 0.05, wireY, Z + k * GAP], 0.013));
  };
  // ① 태양 전지: 발전기 없이 전선으로
  const pv = boxG(1.5, 0.04, 0.95, 0, 0, 0);
  pv.rotateX(0.9);
  pv.translate(PVX, Y, Z + 0.05);
  c.statics.add(new THREE.Mesh(pv, pvMat(c)));
  const rim = boxG(1.56, 0.03, 1.01, 0, -0.03, 0);
  rim.rotateX(0.9);
  rim.translate(PVX, Y, Z + 0.05);
  steel.push(rim, rodG([PVX - 0.5, Y, Z], [PVX - 0.5, Y, -HALF + 0.12], 0.03), rodG([PVX + 0.5, Y, Z], [PVX + 0.5, Y, -HALF + 0.12], 0.03));
  tap(PVX + 0.86, Y + 0.1, Z - 0.1);
  copper.push(rodG([PVX + 0.7, Y + 0.1, Z - 0.1], [PVX + 0.91, Y + 0.1, Z - 0.1], 0.013));
  // ② 물 → 터빈 → 발전기 / ④ 증기 → 터빈 → 발전기 (같은 축 높이 — 두 터빈은 한 덩어리로 돈다)
  for (const x of [WTX, STX]) {
    shelf(x + 0.45, 2.2);
    glass.push(cylG(0.33, 0.62, 'x', x, Y, Z, 30));
    for (const s of [-1, 1]) steel.push(cylG(0.345, 0.03, 'x', x + s * 0.31, Y, Z, 30), boxG(0.05, 0.2, 0.3, x + s * 0.31, Y - 0.3, Z));
    const g = genG(x + 1.05, Y, Z, R, Y - 0.39);
    iron.push(...g.iron);
    copper.push(...g.copper);
    tap(x + 1.05, Y + R + 0.02);
  }
  // 물: 벽에서 나온 관 → 터빈 → 아래 물받이
  steel.push(rodG([WTX - 0.16, Y + 0.62, -HALF + 0.1], [WTX - 0.16, Y + 0.62, Z], 0.075, 14), rodG([WTX - 0.16, Y + 0.65, Z], [WTX - 0.16, Y + 0.3, Z], 0.075, 14));
  steel.push(rodG([WTX + 0.16, Y - 0.32, Z + 0.1], [WTX + 0.16, Y - 0.62, Z + 0.1], 0.075, 14));
  // 증기: 뜨거운 땅 상자 → 관 → 터빈
  iron.push(boxG(0.7, 0.4, 0.6, STX - 0.95, Y - 0.2, Z));
  const hot = new THREE.Mesh(boxG(0.64, 0.12, 0.62, STX - 0.95, Y - 0.26, Z + 0.01), M.heat);
  c.statics.add(hot);
  steel.push(rodG([STX - 0.95, Y, Z], [STX - 0.95, Y + 0.45, Z], 0.05, 12), rodG([STX - 0.95, Y + 0.45, Z], [STX - 0.16, Y + 0.45, Z], 0.05, 12), rodG([STX - 0.16, Y + 0.45, Z], [STX - 0.16, Y + 0.3, Z], 0.05, 12));
  iron.push(boxG(0.8, 0.06, 0.95, STX - 0.95, Y - 0.42, -HALF + 0.62));
  // ③ 바람 → 날개 → 발전기(축이 앞뒤)
  shelf(WDX, 0.9);
  const wg = genG(0, 0, 0, R, -0.39);
  for (const g of [...wg.iron, ...wg.copper]) {
    g.rotateY(Math.PI / 2);
    g.translate(WDX, Y, Z - 0.15);
  }
  iron.push(...wg.iron);
  copper.push(...wg.copper);
  tap(WDX, Y + R + 0.02, Z - 0.15);

  // 전선 두 가닥: 전지판에서 전구 다섯까지, 벽 팔에 얹힌다
  const arms = [-17, -14.4, -11, -7.6, -1.2, 1.2, 5.8, 12.6];
  const bulbsX = [15.6, 17.2, 18.8, 20.4, 22.0];
  const main: Pt[] = [[PVX + 0.86, wireY, Z], ...arms.map((x) => [x, wireY, Z] as Pt), ...bulbsX.map((x) => [x, wireY, Z] as Pt)];
  const line = (k: number): Pt[] => main.map(([x, y, z]) => [x, y, z + k * GAP]);
  copper.push(tubeG(line(-1), 0.02, 120, 0.1), tubeG(line(1), 0.02, 120, 0.1));
  for (const x of bulbsX) copper.push(...[-1, 1].map((k) => rodG([x, wireY, Z + k * GAP], [x, wireY - 0.3, Z + k * 0.025], 0.014)), cylG(0.05, 0.1, 'y', x, wireY - 0.34, Z, 14));
  const white: THREE.BufferGeometry[] = [];
  for (const x of [...arms, ...bulbsX.map((q) => q - 0.12)]) {
    iron.push(rodG([x, wireY - 0.12, -HALF + 0.08], [x, wireY - 0.12, Z + GAP + 0.05], 0.02));
    for (const k of [-1, 1]) white.push(cylG(0.045, 0.09, 'y', x, wireY - 0.06, Z + k * GAP, 14));
  }
  c.statics.add(new THREE.Mesh(mergeGeos(iron), M.iron), new THREE.Mesh(mergeGeos(copper), M.copper), new THREE.Mesh(mergeGeos(steel), M.steel), new THREE.Mesh(mergeGeos(white), M.paper), new THREE.Mesh(mergeGeos(glass), M.glass));

  const spin = new THREE.Mesh(mergeGeos([0, STX - WTX].map((x) => turbineG(2.7, 1.1, 0.35).translate(x, 0, 0))), M.steel);
  spin.position.set(WTX, Y, Z);
  const rg: THREE.BufferGeometry[] = [cylG(0.06, 0.1, 'z', 0, 0, 0, 20), cylG(0.022, 0.4, 'z', 0, 0, -0.2, 12)];
  for (let i = 0; i < 3; i++) {
    const b = bladeG(0.62);
    b.rotateY(-0.6);
    b.translate(0, 0.04, 0);
    b.rotateZ((i * Math.PI * 2) / 3);
    rg.push(b);
  }
  const rotor = new THREE.Mesh(mergeGeos(rg), M.wall);
  rotor.position.set(WDX, Y, Z + 0.38);
  const water = new FlowDots([[WTX - 0.16, Y + 0.42, Z + 0.09], [WTX - 0.12, Y + 0.18, Z + 0.24], [WTX + 0.1, Y - 0.16, Z + 0.26], [WTX + 0.16, Y - 0.34, Z + 0.18], [WTX + 0.16, Y - 1.0, Z + 0.14]], 16, 0.035, M.water);
  const steam = new FlowDots([[STX - 0.95, Y + 0.02, Z + 0.06], [STX - 0.95, Y + 0.47, Z + 0.06], [STX - 0.16, Y + 0.47, Z + 0.06], [STX - 0.12, Y + 0.1, Z + 0.25], [STX + 0.1, Y - 0.1, Z + 0.27]], 16, 0.036, c.P.get('rn:steamDot', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.45 })));
  const breeze = new FlowDots([[WDX - 0.3, Y + 0.22, Z + 1.4], [WDX - 0.3, Y + 0.22, Z - 0.1], [WDX + 0.32, Y - 0.12, Z + 1.4], [WDX + 0.32, Y - 0.12, Z - 0.1]], 14, 0.03, M.wind);
  const dots = new FlowDots(line(1), 44, 0.042, M.elec);
  const bulbs = new LampSet(bulbsX.map((x) => [x, wireY - 0.5, Z] as Pt), new THREE.SphereGeometry(0.13, 18, 14), 0x55524c, 0xffe7a0);
  // 한 묶음에 담는다: 점들은 매 장면 스스로 보임을 켜므로, 뿌리에 바로 두면 ★ 전용 장면(isolate)에서도 그려진다
  const road = new THREE.Group();
  road.add(spin, rotor, water.mesh, steam.mesh, breeze.mesh, dots.mesh, bulbs.mesh);
  root.add(road);
  for (let i = 0; i < 5; i++) bulbs.set(i, 1);
  const bag = new TagBag(0.14);
  const R0 = T.road;
  const ty = Y - 0.72;
  bag.add(R0.title, [-11.4, wireY + 0.32, Z + 0.1], { color: RENEW_COLOR });
  bag.add(R0.pv, [PVX + 0.3, ty, Z + 0.4], { color: A_COLOR });
  bag.add(R0.water, [WTX + 0.6, ty, Z + 0.4], { color: B_COLOR });
  bag.add(R0.wind, [WDX + 0.1, ty, Z + 0.4], { color: B_COLOR });
  bag.add(R0.steam, [STX + 0.1, ty, Z + 0.4], { color: C_COLOR });
  bag.add(R0.bulb, [18.8, ty + 0.2, Z + 0.1], { color: D_COLOR });
  bag.flush(root, 'renew:roadTags');
  return (dt) => {
    const d = Math.min(dt, 0.1);
    spin.rotation.x += 2.2 * d;
    rotor.rotation.z -= 1.7 * d;
    water.update(d, 0.8);
    steam.update(d, 0.7);
    breeze.update(d, 0.9);
    dots.update(d, 1.6);
  };
}

// ───────── 화분(이름표 없음) ─────────

function props(c: Ctx): void {
  const M = c.M;
  const r = rng(37);
  const pot: THREE.BufferGeometry[] = [];
  const soil: THREE.BufferGeometry[] = [];
  const leaf: THREE.BufferGeometry[] = [];
  const stem: THREE.BufferGeometry[] = [];
  const bloom: THREE.BufferGeometry[] = [];
  for (const [x, z] of [
    [-20.9, 11.1],
    [-15.0, 11.1],
    [3.0, 11.1],
    [23.0, 11.1],
    [-7.0, -11.1],
    [7.4, -11.1],
    [14.2, -11.1]
  ] as const) {
    pot.push(boxG(1.5, 0.42, 0.5, x, 0.21, z), boxG(1.56, 0.06, 0.56, x, 0.42, z));
    soil.push(boxG(1.4, 0.02, 0.4, x, 0.455, z));
    for (let i = 0; i < 5; i++) {
      const px = x - 0.56 + i * 0.28;
      const h = 0.5 + r() * 0.45;
      stem.push(rodG([px, 0.45, z], [px + (r() - 0.5) * 0.08, 0.45 + h, z], 0.014, 6));
      for (let k = 0; k < 4; k++) {
        const e = new THREE.SphereGeometry(0.13, 10, 8);
        e.scale(1, 0.28, 0.5);
        e.rotateZ((k % 2 ? 1 : -1) * 0.5);
        e.translate(px + (k % 2 ? 0.11 : -0.11), 0.55 + k * 0.1 + r() * 0.05, z + (r() - 0.5) * 0.12);
        leaf.push(e);
      }
      const f = cylG(0.11, 0.03, 'z', px, 0.47 + h, z + (z > 0 ? -0.02 : 0.02), 16);
      bloom.push(f);
    }
    c.kit.collider.addBox(x, z, 0.85, 0.4);
  }
  c.statics.add(new THREE.Mesh(mergeGeos(pot), M.wood), new THREE.Mesh(mergeGeos(soil), M.soil), new THREE.Mesh(mergeGeos([...leaf, ...stem]), c.P.get('rn:leaf', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x5d9a48 : 0x3f6b34, roughness: 0.85 }))), new THREE.Mesh(mergeGeos(bloom), c.P.get('rn:bloom', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xf2b92f : 0xb0831f, roughness: 0.8 }))));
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
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: RENEW_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.75, ratio: 0.68 });
  k.panel({
    title: T.walk,
    color: RENEW_COLOR,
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
        g.fillStyle = '#0e140f';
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
      g.fillStyle = '#f2f6f1';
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
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, z: number, split: number): void => {
    k.panel({ title: p.title, kicker: p.kicker, color, pos: [x, z], rotY: z < 0 ? 0 : Math.PI, width: 3.0, y: 2.15, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.sun, A_COLOR, -16.25, nz, 0.44);
  put(T.turn, B_COLOR, 3.0, nz, 0.3);
  put(T.years, B_COLOR, -9.0, sz, 0.28);
}

// ───────── 나가는 길(동쪽 벽, 문 남쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isEnergyHallOpen('future');
  c.kit.panel({ title: open ? E.title : E.titleLobby, body: fill(E.body, { 문: open ? E.go : E.goLobby }), kicker: E.kicker, color: open ? NEXT_COLOR : RENEW_COLOR, pos: [W / 2 - OFF - 0.05, 5.0], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.56 });
}
