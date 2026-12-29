// 반도체와 자동화의 관 방 꾸밈 — 깨끗한 방을 닮은 전시장: 네모 칸 천장과 납작한 등(묶음 'chip:ceiling' — 위에서 내려다볼 때 숨긴다),
// 흰 판벽과 아래 파란 띠, 벽 높은 곳을 두르는 배선 무늬 띠, 네모 타일 바닥(구역 색 · 가운데 길의 배선 무늬 · 웨이퍼 마당), 구역 띠 넷(연도 없는 주제 띠), 매단 구역 표지,
// 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 길 패널, 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, tagSheet, rng, light, dimIf, A_COLOR, B_COLOR, C_COLOR, D_COLOR, CHIP_COLOR, CHIP_2 } from './common';
import { TEXT as T } from './data';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_BACK, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';
import { isManuHallOpen } from '../../registry';

const OFF = 0.1;
const HALF = D / 2;
const LOW = 1.05;
/** 배선 무늬 띠의 아래 끝 높이 */
const LAT_Y = 4.7;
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
  const out = isManuHallOpen('new') ? T.exit : T.exitSoon;
  c.kit.panel({ title: out.title, body: out.body, kicker: out.kicker, color: CHIP_COLOR, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.55 });
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-18.6, -6.8],
    [-18.2, 6.6],
    [-2.6, 6.6],
    [1.6, -6.8],
    [12, -6.8],
    [12.4, 6.6],
    [23.7, -6.8],
    [24, 6.6]
  ] as const)
    light(c, [x, 5.0, z * 0.32], [x, 0.9, z], { intensity: 140, angle: 0.72, color: 0xf4f8ff, hang: 6.3 });
  return {};
}

const merged = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = mergeGeometries(flat, false)!;
  for (const g of [...list, ...flat]) g.dispose();
  return out;
};
const bx = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

function wallPlane(len: number, h: number, ux: number, uy: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), uv.getY(k) * (h / uy));
  return geo;
}

/** 배선 무늬: 곧게 가다가 비스듬히 꺾이는 선과 끝의 동그란 자리(글자 없음). 좌우가 이어지게 그린다 */
function traces(g: CanvasRenderingContext2D, w: number, h: number, line: string, pad: string, seed: number, n: number): void {
  const r = rng(seed);
  g.lineWidth = Math.max(2, h * 0.018);
  for (let i = 0; i < n; i++) {
    const y0 = ((i + 0.5) / n) * h;
    const dy = (r() < 0.5 ? -1 : 1) * (h / n) * (1 + Math.floor(r() * 2));
    const y1 = Math.min(h - 8, Math.max(8, y0 + dy));
    const x1 = w * (0.12 + r() * 0.3);
    const x2 = x1 + Math.abs(y1 - y0);
    const x3 = Math.min(w - 14, x2 + w * (0.15 + r() * 0.35));
    g.strokeStyle = line;
    g.beginPath();
    g.moveTo(0, y0);
    g.lineTo(x1, y0);
    g.lineTo(x2, y1);
    g.lineTo(x3, y1);
    g.stroke();
    g.fillStyle = pad;
    g.beginPath();
    g.arc(x3, y1, g.lineWidth * 2.1, 0, Math.PI * 2);
    g.fill();
    if (r() < 0.6) {
      const xs = Math.min(w - 20, x3 + 30 + r() * w * 0.2);
      g.beginPath();
      g.arc(xs, y0, g.lineWidth * 2.1, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(xs, y0);
      g.lineTo(w, y0);
      g.stroke();
    }
  }
}

// ───────── 천장: 네모 칸과 납작한 등 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'chip:ceiling';
  c.kit.root.add(ceil);
  const k = c.bright ? 1 : 0.22;
  const rgb = (r: number, g: number, b: number): string => `rgb(${r * k},${g * k},${b * k})`;
  const tex = canvasTex(256, 256, (g) => {
    g.fillStyle = rgb(236, 241, 247);
    g.fillRect(0, 0, 256, 256);
    // 필터 칸: 작은 구멍이 고르게 난 판
    g.fillStyle = rgb(206, 216, 228);
    for (let y = 20; y < 250; y += 18) for (let x = 20; x < 250; x += 18) g.fillRect(x, y, 5, 5);
    g.strokeStyle = rgb(168, 180, 196);
    g.lineWidth = 10;
    g.strokeRect(0, 0, 256, 256);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  ceil.add(new THREE.Mesh(wallPlane(W, D, 1.5, 1.5).rotateX(Math.PI / 2).translate(0, H - 0.02, 0), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })));
  // 공기 통로 둘(긴 네모 관)과 매단 틀
  const duct: THREE.BufferGeometry[] = [];
  for (const z of [-8.6, 8.6]) duct.push(bx(W - 0.2, 0.44, 0.6, 0, H - 0.3, z));
  for (let x = -27; x <= 27; x += 6) for (const z of [-8.6, 8.6]) duct.push(bx(0.08, 0.5, 0.68, x, H - 0.3, z));
  ceil.add(new THREE.Mesh(merged(duct), c.M.steel));
  const lamps: THREE.BufferGeometry[] = [];
  const rim: THREE.BufferGeometry[] = [];
  for (let x = -27; x <= 27; x += 4.5)
    for (const z of [-3.6, 3.6]) {
      lamps.push(bx(2.6, 0.03, 0.44, x, H - 0.13, z));
      rim.push(bx(2.72, 0.09, 0.56, x, H - 0.09, z));
    }
  ceil.add(new THREE.Mesh(merged(rim), c.M.frame));
  mergeStatic(ceil);
  collapseStatics(ceil);
  const lm = new THREE.Mesh(merged(lamps), c.P.get('chip:ceilLamp', () => emissive(0xf2f7ff, c.bright ? 1.6 : 2.4)));
  lm.name = 'chip:lamps';
  ceil.add(lm);
  if (!c.bright) {
    for (const x of [-25, -15, -5, 5, 15, 25]) {
      const p = new THREE.PointLight(0xe6efff, 100, 0, 1.4);
      p.position.set(x, 4.8, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.55);
  }
}

// ───────── 구역 표지(천장에 매단 판, 앞뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#17233a';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#a8cbff';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f6faff';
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
    for (const dz of [-1.5, 1.5]) frame.push(new THREE.CylinderGeometry(0.012, 0.012, H - sy - 0.48, 6).translate(sx, (H + sy + 0.48) / 2, dz));
  });
  c.statics.add(new THREE.Mesh(merged(frame), c.M.steelDark));
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  for (const g of geos) g.dispose();
  m.name = 'chip:zoneSigns';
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
    // 네모 타일 0.6 m(공기가 빠지는 구멍 타일을 드문드문)
    const s = 0.6 * PX;
    for (let z = 0; z < D / 0.6; z++)
      for (let x = 0; x < W / 0.6; x++) {
        const v = (r() - 0.5) * 10;
        g.globalAlpha = b ? 0.85 : 0.35;
        g.fillStyle = `rgb(${212 + v},${221 + v},${232 + v})`;
        g.fillRect(x * s, z * s, s, s);
        g.globalAlpha = b ? 0.5 : 0.3;
        g.strokeStyle = '#8c9bb0';
        g.lineWidth = 1.2;
        g.strokeRect(x * s, z * s, s, s);
        if (r() < 0.12) {
          g.fillStyle = '#7f8ea4';
          for (let i = 0; i < 9; i++) g.fillRect(x * s + 4 + (i % 3) * 5, z * s + 4 + Math.floor(i / 3) * 5, 2, 2);
        }
      }
    g.fillStyle = css(CHIP_2);
    g.globalAlpha = b ? 0.45 : 0.08;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 20);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 26;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 26);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.12 : 0.08;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 20);
      g.fill();
      g.globalAlpha = b ? 0.75 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 16);
      g.stroke();
    }
    // 가운데 길: 배선 무늬 판
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    const ay0 = toZ(-AISLE);
    const ah = toZ(AISLE) - ay0;
    g.globalAlpha = b ? 0.92 : 0.6;
    g.fillStyle = '#cfdcee';
    g.fillRect(ax0, ay0, ax1 - ax0, ah);
    for (let i = 0; i < 6; i++) {
      g.save();
      const w = (ax1 - ax0) / 6;
      g.beginPath();
      g.rect(ax0 + i * w, ay0, w, ah);
      g.clip();
      g.translate(ax0 + i * w, ay0);
      traces(g, w, ah, '#9ab4d8', '#7f9dc8', 11 + i * 7, 9);
      g.restore();
    }
    g.globalAlpha = b ? 0.95 : 0.65;
    g.fillStyle = css(CHIP_COLOR);
    for (const zz of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 웨이퍼 마당
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yz0 = toZ(YARD_BACK);
    const yw = YARD_W * PX;
    const yh = toZ(YARD_FRONT) - yz0;
    g.globalAlpha = b ? 0.95 : 0.6;
    g.fillStyle = '#eef3f9';
    g.fillRect(yx0, yz0, yw, yh);
    g.lineWidth = 9;
    g.strokeStyle = css(B_COLOR);
    g.strokeRect(yx0, yz0, yw, yh);
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  // 비치는 것 가운데 가장 먼저 그린다 — 나중에 그리면 띠의 글과 바닥에 깔린 빛을 덮어 흐리게 만든다
  m.renderOrder = -1;
  m.name = 'chip:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽 ─────────

function walls(c: Ctx): void {
  const k = c.bright ? 1 : 0.42;
  const col = (r: number, g: number, b: number): string => `rgb(${r * k},${g * k},${b * k})`;
  // 아래: 파란 띠 판 / 위: 흰 판(이음매) / 높은 띠: 배선 무늬
  const low = canvasTex(256, 256, (g) => {
    g.fillStyle = col(120, 152, 198);
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = col(96, 128, 176);
    g.fillRect(0, 0, 4, 256);
    g.fillRect(0, 0, 256, 6);
  });
  const panel = canvasTex(256, 256, (g) => {
    g.fillStyle = c.bright ? '#eef2f7' : '#434c5c';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = c.bright ? '#c3ccd8' : '#2f3744';
    g.lineWidth = 3;
    g.strokeRect(0, 0, 256, 256);
    g.fillStyle = c.bright ? '#d4dbe5' : '#363f4d';
    for (const [x, y] of [[14, 14], [242, 14], [14, 242], [242, 242]] as const) {
      g.beginPath();
      g.arc(x, y, 4, 0, 7);
      g.fill();
    }
  });
  const strip = canvasTex(1024, 256, (g) => {
    g.fillStyle = c.bright ? '#dfe9f6' : '#1c2a42';
    g.fillRect(0, 0, 1024, 256);
    traces(g, 1024, 256, c.bright ? '#7fa5d8' : '#4a78b8', c.bright ? '#4f82c8' : '#6fa0e0', 23, 11);
    g.fillStyle = c.bright ? '#5f86bd' : '#2f4c78';
    g.fillRect(0, 0, 1024, 8);
    g.fillRect(0, 248, 1024, 8);
  });
  for (const t of [low, panel, strip]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('chip:wainscot', () => new THREE.MeshStandardMaterial({ map: low, roughness: 0.6 }));
  const upper = c.P.get('chip:wallPanel', () => new THREE.MeshStandardMaterial({ map: panel, roughness: 0.75 }));
  const railMat = c.P.get('chip:rail', () => new THREE.MeshStandardMaterial({ color: dimIf(0x8f9db0, c.bright), roughness: 0.5, metalness: 0.4 }));
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const lat: THREE.BufferGeometry[] = [];
  const top = H - 0.02;
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    const [ux, uy] = list === lo ? [1.2, LOW] : list === lat ? [7.6, y1 - y0] : [1.2, 1.2];
    list.push(wallPlane(len, y1 - y0, ux!, uy!).rotateY(rot).translate(x, (y0 + y1) / 2, z));
  };
  const rail: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    const z = s * (HALF - 0.045);
    put(lo, W - 0.1, 0, LOW, rot, 0, z);
    put(up, W - 0.1, LOW, LAT_Y, rot, 0, z);
    put(lat, W - 0.1, LAT_Y, top, rot, 0, z);
    rail.push(bx(W - 0.1, 0.06, 0.08, 0, LOW, s * (HALF - 0.08)), bx(W - 0.1, 0.08, 0.1, 0, LAT_Y, s * (HALF - 0.08)), bx(W - 0.1, 0.14, 0.06, 0, 0.07, s * (HALF - 0.07)));
    // 벽을 따라 선 네모 기둥
    for (const x of [-26, -11, 6, 18]) rail.push(bx(0.26, top, 0.18, x, top / 2, s * (HALF - 0.12)));
  }
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    const len = HALF - 2.2;
    for (const s of [-1, 1]) {
      const z = s * (2.2 + len / 2);
      put(lo, len, 0, LOW, rot, xw, z);
      put(up, len, LOW, LAT_Y, rot, xw, z);
      rail.push(bx(0.08, 0.06, len, sx * (W / 2 - 0.08), LOW, z), bx(0.1, 0.08, D - 0.1, sx * (W / 2 - 0.08), LAT_Y, 0));
    }
    put(up, 4.4, 4.0, LAT_Y, rot, xw, 0);
    put(lat, D - 0.1, LAT_Y, top, rot, xw, 0);
  }
  c.statics.add(new THREE.Mesh(merged(lo), lower), new THREE.Mesh(merged(up), upper), new THREE.Mesh(merged(rail), railMat));
  const sm = new THREE.Mesh(merged(lat), new THREE.MeshBasicMaterial({ map: strip, toneMapped: false }));
  sm.name = 'chip:traceStrip';
  c.kit.root.add(sm);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -5.2], yaw: Math.PI / 2, color: CHIP_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.3], yaw: Math.PI / 2, color: CHIP_COLOR }
    ],
    0.13
  );
  t.name = 'chip:entryTags';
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
  const x = -27.0;
  const z = 4.6;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: CHIP_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: CHIP_COLOR,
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
        g.fillStyle = '#ffffff';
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
      g.fillStyle = '#f4f3ff';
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
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, south: boolean, split: number, ratio: number): void => {
    const z = HALF - OFF - 0.05;
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, south ? z : -z], rotY: south ? Math.PI : 0, width: 3.0, y: 2.75, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.years, 0xf0b070, -18.6, false, 0.34, 0.68);
  put(T.eight, 0x8fc0ff, -2.6, true, 0.28, 0.66);
  put(T.six, 0x7fe0b8, 12.4, true, 0.38, 0.68);
}
