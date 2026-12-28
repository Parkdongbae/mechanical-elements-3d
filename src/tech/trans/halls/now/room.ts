// 전기와 물류의 관 방 꾸밈 — 평평한 천장과 길을 따라 늘어선 긴 줄 등(묶음 'now:ceiling' — 위에서 내려다볼 때 숨긴다), 아래는 청록 판·위는 밝은 벽,
// 벽 높은 곳을 두르는 띠(열차·컨테이너 배·화물차 그림), 바닥(구역 색 · 가운데 길의 레일과 도로 무늬 · 컨테이너 마당 줄무늬), 구역 띠 넷, 매단 구역 표지,
// 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 길 패널, 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, tagSheet, rng, light, emissiveCeil, A_COLOR, B_COLOR, C_COLOR, D_COLOR, NOW_COLOR, NOW_2 } from './common';
import { TEXT as T } from './data';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_BACK, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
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
  for (const z of ZONES) {
    const b = T.bands[z.key];
    c.kit.root.add(yearBand({ x: z.x0, length: D - 1.4, width: 1.0, year: b.year, text: b.text, color: z.color, bright: c.bright }));
  }
  walls(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  c.kit.panel({ title: T.exit.title, body: T.exit.body, kicker: T.exit.kicker, color: NOW_COLOR, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.62 });
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-16.4, -6.8],
    [-15.5, 6.6],
    [-2.6, -6.8],
    [-2.6, 6.6],
    [9.5, -7.6],
    [9.7, 6.6],
    [21.8, -6.8],
    [22.4, 6.6]
  ] as const)
    light(c, [x, 5.4, z * 0.32], [x, 0.9, z], { intensity: 140, angle: Math.abs(x) > 14 ? 0.72 : 0.62, color: 0xf6fffb, hang: H });
  return {};
}

const merged = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;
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
  ceil.name = 'now:ceiling';
  c.kit.root.add(ceil);
  const s = c.bright ? 1 : 0.24;
  const q = (r: number, g: number, b: number): string => `rgb(${r * s},${g * s},${b * s})`;
  const tex = canvasTex(256, 256, (g) => {
    g.fillStyle = q(226, 236, 233);
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = q(190, 206, 201);
    g.lineWidth = 5;
    g.strokeRect(0, 0, 256, 256);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const top = new THREE.Mesh(wallPlane(W, D, 2, 2).rotateX(Math.PI / 2).translate(0, H - 0.02, 0), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  const rim: THREE.BufferGeometry[] = [];
  const lamps: THREE.BufferGeometry[] = [];
  // 긴 줄 등: 가운데 길 양쪽과 두 전시 줄 위. 두 레일처럼 나란히 간다
  for (const z of [-7.6, -1.5, 1.5, 7.6])
    for (let i = 0; i < 6; i++) {
      const x = -22.5 + i * 9;
      rim.push(bx(8.2, 0.1, 0.24, x, 6.3, z));
      lamps.push(new THREE.PlaneGeometry(8.0, 0.16).rotateX(Math.PI / 2).translate(x, 6.245, z));
      for (const dx of [-3.2, 3.2]) rim.push(new THREE.CylinderGeometry(0.01, 0.01, H - 6.34, 6).translate(x + dx, (H + 6.34) / 2, z));
    }
  ceil.add(top, new THREE.Mesh(merged(rim), c.M.steel));
  mergeStatic(ceil);
  collapseStatics(ceil);
  const lm = new THREE.Mesh(merged(lamps), c.P.get('now:lineLamp', () => emissiveCeil(c.bright)));
  lm.name = 'now:lamps';
  ceil.add(lm);
  if (!c.bright) {
    for (const x of [-25, -15, -5, 5, 15, 25]) {
      const p = new THREE.PointLight(0xe0fff6, 100, 0, 1.4);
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
      g.fillStyle = '#15332d';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#a9e8da';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f3fffb';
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
  m.name = 'now:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 36;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(63);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 바닥판: 한 장 1 m
    for (let z = 0; z < D; z++)
      for (let x = 0; x < W; x++) {
        const v = (r() - 0.5) * 9;
        g.globalAlpha = b ? 0.7 : 0.35;
        g.fillStyle = `rgb(${208 + v},${216 + v},${213 + v})`;
        g.fillRect(x * PX, z * PX, PX, PX);
        g.globalAlpha = b ? 0.35 : 0.3;
        g.strokeStyle = '#86988f';
        g.lineWidth = 1.2;
        g.strokeRect(x * PX, z * PX, PX, PX);
      }
    g.fillStyle = css(NOW_2);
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
    // 가운데 길: 위(북쪽) 반은 레일 한 쌍, 아래(남쪽) 반은 차선이 있는 도로
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    const ay0 = toZ(-AISLE);
    const ah = toZ(AISLE) - ay0;
    g.globalAlpha = b ? 0.85 : 0.7;
    g.fillStyle = '#55626a';
    g.fillRect(ax0, ay0 + ah / 2, ax1 - ax0, ah / 2);
    g.fillStyle = '#a9a394';
    g.fillRect(ax0, ay0, ax1 - ax0, ah / 2);
    g.fillStyle = '#7b6a55';
    for (let x = ax0 + 8; x < ax1 - 12; x += 26) g.fillRect(x, ay0 + ah * 0.09, 12, ah * 0.32);
    g.fillStyle = '#e4eaee';
    for (const k of [0.15, 0.33]) g.fillRect(ax0, ay0 + ah * k, ax1 - ax0, 6);
    g.fillStyle = '#ffe08a';
    for (let x = ax0 + 20; x < ax1 - 50; x += 96) g.fillRect(x, ay0 + ah * 0.75 - 3, 52, 6);
    g.globalAlpha = b ? 0.9 : 0.65;
    g.fillStyle = css(NOW_COLOR);
    for (const zz of [-AISLE + 0.06, 0, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 컨테이너 마당: 비스듬한 줄무늬 테
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yz0 = toZ(YARD_BACK);
    const yw = YARD_W * PX;
    const yh = toZ(YARD_FRONT) - yz0;
    g.save();
    g.beginPath();
    g.rect(yx0 - 8, yz0 - 8, yw + 16, yh + 16);
    g.rect(yx0 + 8, yz0 + 8, yw - 16, yh - 16);
    g.clip('evenodd');
    g.globalAlpha = b ? 0.9 : 0.6;
    g.fillStyle = '#f4c648';
    g.fillRect(yx0 - 8, yz0 - 8, yw + 16, yh + 16);
    g.strokeStyle = '#2f3a38';
    g.lineWidth = 8;
    for (let x = yx0 - yh - 40; x < yx0 + yw + 40; x += 24) {
      g.beginPath();
      g.moveTo(x, yz0 + yh + 20);
      g.lineTo(x + yh + 40, yz0 - 20);
      g.stroke();
    }
    g.restore();
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  // 비치는 것 가운데 가장 먼저 그린다 — 나중에 그리면 연도 띠의 글과 바닥에 깔린 빛을 덮어 흐리게 만든다
  m.renderOrder = -1;
  m.name = 'now:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽 ─────────

/** 그림 띠 한 장(1024 × 256): 전동차 · 컨테이너 배 · 화물차가 이어 간다 */
function bandArt(g: CanvasRenderingContext2D, bright: boolean): void {
  g.fillStyle = bright ? '#1d5a4e' : '#0f2f29';
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = bright ? '#174a40' : '#0b2520';
  g.fillRect(0, 196, 1024, 60);
  const rr = (x: number, y: number, w: number, h: number, r: number, col: string): void => {
    g.fillStyle = col;
    roundRect(g, x, y, w, h, r);
    g.fill();
  };
  const wheel = (x: number, y: number, r: number): void => {
    g.fillStyle = '#0d1f1b';
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    g.fillStyle = '#cfe9e2';
    g.beginPath();
    g.arc(x, y, r * 0.4, 0, 7);
    g.fill();
  };
  // 전동차
  g.strokeStyle = '#8fd9c8';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(10, 62);
  g.lineTo(320, 62);
  g.moveTo(150, 62);
  g.lineTo(168, 92);
  g.stroke();
  rr(16, 92, 290, 92, 26, '#e8f6f2');
  rr(16, 148, 290, 14, 0, '#2bb39a');
  for (let i = 0; i < 6; i++) rr(40 + i * 42, 106, 30, 30, 5, '#35506a');
  for (const x of [60, 100, 222, 262]) wheel(x, 188, 13);
  g.fillStyle = '#cfe9e2';
  g.fillRect(4, 201, 316, 5);
  // 컨테이너 배
  g.fillStyle = '#3a86d8';
  g.fillRect(350, 196, 330, 60);
  g.fillStyle = '#d8583c';
  g.beginPath();
  g.moveTo(366, 156);
  g.lineTo(672, 156);
  g.lineTo(640, 214);
  g.lineTo(388, 214);
  g.fill();
  rr(376, 74, 40, 82, 5, '#eef6f4');
  const cols = ['#e2743a', '#f2c230', '#4fa860', '#3a86d8', '#8a68d8'];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) if (i + j < 6) rr(426 + i * 44, 128 - j * 27, 40, 24, 2, cols[(i * 2 + j) % 5]!);
  // 화물차
  rr(718, 98, 190, 78, 4, '#e2743a');
  g.strokeStyle = '#a84f22';
  g.lineWidth = 3;
  for (let i = 1; i < 10; i++) {
    g.beginPath();
    g.moveTo(718 + i * 19, 104);
    g.lineTo(718 + i * 19, 170);
    g.stroke();
  }
  rr(914, 116, 62, 68, 8, '#eef6f4');
  rr(944, 126, 28, 26, 4, '#35506a');
  g.fillStyle = '#0d1f1b';
  g.fillRect(712, 176, 262, 10);
  for (const x of [744, 780, 946]) wheel(x, 190, 16);
  g.fillStyle = '#ffe08a';
  for (let x = 700; x < 1000; x += 54) g.fillRect(x, 226, 30, 5);
  g.fillStyle = '#7fe3cf';
  g.fillRect(0, 0, 1024, 7);
  g.fillRect(0, 249, 1024, 7);
}

function walls(c: Ctx): void {
  const k = c.bright ? 1 : 0.55;
  const col = (r: number, g: number, b: number): string => `rgb(${r * k},${g * k},${b * k})`;
  const plate = canvasTex(256, 256, (g) => {
    g.fillStyle = col(36, 96, 84);
    g.fillRect(0, 0, 256, 256);
    // 컨테이너 옆면 같은 세로 골
    for (let i = 0; i < 8; i++) {
      g.fillStyle = col(50, 122, 106);
      g.fillRect(i * 32 + 4, 22, 18, 212);
    }
    g.fillStyle = col(140, 220, 200);
    g.fillRect(0, 8, 256, 8);
  });
  const panel = canvasTex(256, 256, (g) => {
    const s = c.bright ? 1 : 0.27;
    const q = (r: number, gg: number, b: number): string => `rgb(${r * s},${gg * s},${b * s})`;
    g.fillStyle = q(231, 239, 236);
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = q(202, 216, 211);
    g.lineWidth = 4;
    g.strokeRect(0, 0, 256, 256);
  });
  for (const t of [plate, panel]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('now:wainscot', () => new THREE.MeshStandardMaterial({ map: plate, roughness: 0.6, metalness: 0.1 }));
  const upper = c.P.get('now:wallPanel', () => new THREE.MeshStandardMaterial({ map: panel, roughness: 0.9 }));
  const frieze = canvasTex(1024, 256, (g) => bandArt(g, c.bright));
  frieze.wrapS = THREE.RepeatWrapping;
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const art: THREE.BufferGeometry[] = [];
  const top = H - 0.02;
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    const [ux, uy] = list === lo ? [1.2, LOW] : list === art ? [len / Math.round(len / 8.6), y1 - y0] : [2.2, 1.7];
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
    rail.push(bx(W - 0.1, 0.07, 0.08, 0, LOW, s * (HALF - 0.07)));
    foot.push(bx(W - 0.1, 0.16, 0.06, 0, 0.08, s * (HALF - 0.06)));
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
  }
  c.statics.add(new THREE.Mesh(merged(lo), lower), new THREE.Mesh(merged(up), upper), new THREE.Mesh(merged(rail), c.M.steel), new THREE.Mesh(merged(foot), c.M.steelDark));
  const sm = new THREE.Mesh(merged(art), new THREE.MeshBasicMaterial({ map: frieze, toneMapped: false }));
  sm.name = 'now:frieze';
  c.kit.root.add(sm);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -5.4], yaw: Math.PI / 2, color: NOW_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.1], yaw: Math.PI / 2, color: NOW_COLOR }
    ],
    0.13
  );
  t.name = 'now:entryTags';
  c.kit.root.add(t);
}

// ───────── 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.65, 0.07), c.M.steel);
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
  const x = -25.0;
  const z = 3.95;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: NOW_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: NOW_COLOR,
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
        g.fillStyle = '#0f1a18';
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
      g.fillStyle = '#f3fffb';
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

function wallPanels(c: Ctx): void {
  // 북쪽 벽: 걸어온 길(첫째 구역) · 우리나라의 레일(둘째 구역) · 자율 주행 단계(넷째 구역)
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, split: number, ratio: number): void => {
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, -(HALF - OFF - 0.05)], rotY: 0, width: 3.2, y: 2.9, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.years, 0x5fd8c0, -16.4, 0.26, 0.68);
  put(T.korea, 0x7db8f4, -2.5, 0.35, 0.52);
  put(T.levels, 0xb79bff, 22.0, 0.17, 0.68);
}
