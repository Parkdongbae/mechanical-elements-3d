// 흙과 돌의 관 방 꾸밈 — 평평한 천장과 긴 줄 등(묶음 'st:ceiling' — 위에서 내려다볼 때 숨긴다), 아래는 돌벽 무늬·위는 흙빛 밝은 벽,
// 벽 높은 곳을 두르는 띠(움집·고인돌·피라미드·기둥과 보·돌벽 그림), 바닥(구역 색 · 가운데 흙길 · ★ 마당 테), 주제 띠 넷, 매단 구역 표지,
// 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 길 패널, 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, tagSheet, rng, light, A_COLOR, B_COLOR, C_COLOR, D_COLOR, STONE_COLOR, STONE_2 } from './common';
import { TEXT as T } from './data';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_BACK, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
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
  for (const z of ZONES) c.kit.root.add(yearBand({ x: z.x0, length: D - 1.4, width: 1.0, text: T.bands[z.key], color: z.color, bright: c.bright }));
  walls(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  c.kit.panel({ title: T.exit.title, body: T.exit.body, kicker: T.exit.kicker, color: STONE_COLOR, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.72 });
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-17.3, -6.8],
    [-17.0, 6.6],
    [-3.4, 6.6],
    [3.9, 6.6],
    [11.6, -6.8],
    [12.2, 6.6],
    [22.4, -6.8],
    [22.4, 6.6]
  ] as const)
    light(c, [x, 5.4, z * 0.32], [x, 0.9, z], { intensity: 140, angle: Math.abs(x) > 14 ? 0.78 : 0.66, color: 0xfff6ea, hang: H });
  return {};
}

/** 색인이 있는 기하만 푼다(이미 풀린 것을 다시 풀면 경고가 나온다) */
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
  ceil.name = 'st:ceiling';
  c.kit.root.add(ceil);
  const s = c.bright ? 1 : 0.24;
  const q = (r: number, g: number, b: number): string => `rgb(${r * s},${g * s},${b * s})`;
  const tex = canvasTex(256, 256, (g) => {
    g.fillStyle = q(238, 232, 221);
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = q(212, 201, 184);
    g.lineWidth = 5;
    g.strokeRect(0, 0, 256, 256);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const top = new THREE.Mesh(wallPlane(W, D, 2, 2).rotateX(Math.PI / 2).translate(0, H - 0.02, 0), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  const rim: THREE.BufferGeometry[] = [];
  const lamps: THREE.BufferGeometry[] = [];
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
  const lm = new THREE.Mesh(merged(lamps), c.P.get('st:lineLamp', () => emissive(0xfff0dc, c.bright ? 1.5 : 1.3)));
  lm.name = 'st:lamps';
  ceil.add(lm);
  if (!c.bright) {
    for (const x of [-25, -15, -5, 5, 15, 25]) {
      const p = new THREE.PointLight(0xfff1df, 100, 0, 1.4);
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
      g.fillStyle = '#33281c';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#ecd2a9';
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
  m.name = 'st:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 36;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(53);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 바닥판: 한 장 1 m
    for (let z = 0; z < D; z++)
      for (let x = 0; x < W; x++) {
        const v = (r() - 0.5) * 10;
        g.globalAlpha = b ? 0.7 : 0.35;
        g.fillStyle = `rgb(${219 + v},${211 + v},${198 + v})`;
        g.fillRect(x * PX, z * PX, PX, PX);
        g.globalAlpha = b ? 0.35 : 0.3;
        g.strokeStyle = '#a39680';
        g.lineWidth = 1.2;
        g.strokeRect(x * PX, z * PX, PX, PX);
      }
    g.fillStyle = css(STONE_2);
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
    // 가운데 길: 다진 흙길에 가로로 깐 통나무와 가장자리 돌
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    const ay0 = toZ(-AISLE);
    const ah = toZ(AISLE) - ay0;
    g.globalAlpha = b ? 0.75 : 0.5;
    g.fillStyle = '#c7a679';
    g.fillRect(ax0, ay0, ax1 - ax0, ah);
    for (let i = 0; i < 900; i++) {
      g.globalAlpha = b ? 0.35 : 0.22;
      g.fillStyle = i % 2 ? '#a88358' : '#dcc199';
      g.fillRect(ax0 + r() * (ax1 - ax0 - 8), ay0 + r() * (ah - 4), 3 + r() * 5, 2 + r() * 2);
    }
    g.globalAlpha = b ? 0.55 : 0.4;
    for (let x = ax0 + 24; x < ax1 - 20; x += 62) {
      g.fillStyle = '#8f6b43';
      roundRect(g, x, ay0 + ah * 0.17, 13, ah * 0.66, 6);
      g.fill();
    }
    for (const zz of [0.02, 0.93])
      for (let x = ax0; x < ax1 - 34; x += 38) {
        const v = r() * 26;
        g.globalAlpha = b ? 0.85 : 0.55;
        g.fillStyle = `rgb(${158 + v},${150 + v},${136 + v})`;
        roundRect(g, x + 2, ay0 + ah * zz, 33, ah * 0.055, 5);
        g.fill();
      }
    // ★ 마당: 흙빛 테 두 줄
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yz0 = toZ(YARD_BACK);
    g.globalAlpha = b ? 0.9 : 0.6;
    g.strokeStyle = css(B_COLOR);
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
  m.name = 'st:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽 ─────────

/** 그림 띠 한 장(1024 × 256): 움집 · 고인돌 · 층층이 쌓은 피라미드 · 기둥과 보 · 돌벽이 이어 간다(이음매 없이 되풀이된다) */
function bandArt(g: CanvasRenderingContext2D, bright: boolean): void {
  g.fillStyle = bright ? '#6a4f31' : '#33271a';
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = bright ? '#8d6c45' : '#463522';
  g.fillRect(0, 206, 1024, 50);
  const pale = '#f1e2c6';
  const mid = '#d2b283';
  const poly = (col: string, ...p: number[]): void => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(p[0]!, p[1]!);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
    g.closePath();
    g.fill();
  };
  // 움집: 구덩이와 지붕, 이엉 줄
  poly(mid, 26, 206, 78, 66, 152, 66, 204, 206);
  g.strokeStyle = pale;
  g.lineWidth = 5;
  for (let i = 1; i < 5; i++) {
    const y = 66 + i * 28;
    const dx = (y - 66) * 0.371;
    g.beginPath();
    g.moveTo(78 - dx, y);
    g.lineTo(152 + dx, y);
    g.stroke();
  }
  poly(bright ? '#4a3520' : '#20170d', 92, 206, 98, 158, 132, 158, 138, 206);
  // 고인돌
  poly(pale, 250, 108, 262, 84, 420, 78, 436, 104, 424, 122, 264, 124);
  poly(mid, 282, 122, 306, 122, 310, 208, 278, 208);
  poly(mid, 376, 120, 402, 120, 406, 208, 374, 208);
  // 피라미드
  for (let i = 0; i < 8; i++) {
    const w = 210 * (1 - i / 8);
    g.fillStyle = i % 2 ? pale : mid;
    g.fillRect(578 - w / 2, 206 - (i + 1) * 18, w, 17);
  }
  // 기둥과 보
  g.fillStyle = pale;
  g.fillRect(716, 82, 172, 24);
  for (const x of [726, 790, 854]) {
    g.fillStyle = mid;
    g.fillRect(x, 106, 24, 100);
    g.fillStyle = pale;
    g.fillRect(x - 5, 106, 34, 8);
    g.fillRect(x - 5, 198, 34, 8);
  }
  // 엇갈려 쌓은 돌벽(오른쪽 끝에서 왼쪽 끝으로 이어진다)
  for (let i = 0; i < 5; i++)
    for (let k = 0; k < 3; k++) {
      g.fillStyle = (i + k) % 2 ? mid : pale;
      const x = 908 + k * 38 + (i % 2 ? 19 : 0);
      g.fillRect(x, 206 - (i + 1) * 23, Math.min(36, 1022 - x), 21);
    }
  g.fillStyle = mid;
  g.fillRect(0, 0, 1024, 7);
  g.fillRect(0, 249, 1024, 7);
}

function walls(c: Ctx): void {
  const k = c.bright ? 1 : 0.55;
  const r = rng(19);
  const plate = canvasTex(512, 256, (g) => {
    g.fillStyle = `rgb(${96 * k},${78 * k},${58 * k})`;
    g.fillRect(0, 0, 512, 256);
    // 엇갈려 쌓은 돌(너비 : 두께 = 3 : 2)
    for (let i = 0; i < 4; i++)
      for (let j = -1; j < 6; j++) {
        const v = (r() - 0.5) * 24;
        g.fillStyle = `rgb(${(158 + v) * k},${(138 + v) * k},${(112 + v) * k})`;
        const x = j * 102.4 + (i % 2 ? 51.2 : 0);
        roundRect(g, x + 3, i * 64 + 3, 96, 58, 9);
        g.fill();
      }
  });
  const panel = canvasTex(256, 256, (g) => {
    const s = c.bright ? 1 : 0.27;
    const q = (a: number, gg: number, b: number): string => `rgb(${a * s},${gg * s},${b * s})`;
    g.fillStyle = q(242, 235, 223);
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = q(222, 211, 193);
    g.lineWidth = 4;
    g.strokeRect(0, 0, 256, 256);
  });
  for (const t of [plate, panel]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('st:wainscot', () => new THREE.MeshStandardMaterial({ map: plate, roughness: 0.9 }));
  const upper = c.P.get('st:wallPanel', () => new THREE.MeshStandardMaterial({ map: panel, roughness: 0.9 }));
  const frieze = canvasTex(1024, 256, (g) => bandArt(g, c.bright));
  frieze.wrapS = THREE.RepeatWrapping;
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const art: THREE.BufferGeometry[] = [];
  const top = H - 0.02;
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    const [ux, uy] = list === lo ? [2.2, LOW] : list === art ? [len / Math.round(len / 8.6), y1 - y0] : [2.2, 1.7];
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
    foot.push(bx(W - 0.1, 0.1, 0.06, 0, 0.05, s * (HALF - 0.06)));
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
  sm.name = 'st:frieze';
  c.kit.root.add(sm);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -5.4], yaw: Math.PI / 2, color: STONE_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.1], yaw: Math.PI / 2, color: STONE_COLOR }
    ],
    0.13
  );
  t.name = 'st:entryTags';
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
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x + s * 0.06, gz], rotY: (s * Math.PI) / 2, width: 2.5, y: 1.72, ratio: 0.72 });
  }
}

function entrance(c: Ctx): void {
  const x = -25.0;
  const z = 3.95;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: STONE_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: STONE_COLOR,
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
        g.fillStyle = '#17120b';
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

function wallPanels(c: Ctx): void {
  // 벽 패널: 움집의 낱말(첫째 구역 남쪽 벽) · 큰 돌을 옮기는 원리(둘째 구역 북쪽 벽, 마당 뒤) · 무게가 땅까지 가는 길(셋째 구역 북쪽 벽)
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, side: number, split: number, ratio: number): void => {
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, side * (HALF - OFF - 0.05)], rotY: side > 0 ? Math.PI : 0, width: 3.2, y: p === T.hut ? 3.52 : p === T.paths ? 3.7 : 2.9, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.hut, 0xf0c07a, -17.0, 1, 0.22, 0.62);
  put(T.ways, 0x8fdcc4, -2.0, -1, 0.26, 0.62);
  put(T.paths, 0xcdb8ff, 11.6, -1, 0.2, 0.5);
}
