// 다리와 터널의 관 방 꾸밈 — 평평한 천장과 긴 줄 등(묶음 'br:ceiling' — 위에서 내려다볼 때 숨긴다), 아래는 청록 판·위는 밝은 벽,
// 벽 높은 곳을 두르는 띠(아치·트러스·현수교·사장교·터널 그림), 바닥(구역 색 · 가운데 물길과 다리 상판 무늬 · ★ 마당 테), 주제 띠 넷, 매단 구역 표지,
// 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 길 패널, 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, tagSheet, rng, light, A_COLOR, B_COLOR, C_COLOR, D_COLOR, BRIDGE_COLOR, BRIDGE_2 } from './common';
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
  c.kit.panel({ title: T.exit.title, body: T.exit.body, kicker: T.exit.kicker, color: BRIDGE_COLOR, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.62 });
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-20.8, -6.8],
    [-16.9, 6.6],
    [-3.0, -6.8],
    [-2.8, 6.6],
    [9.1, -6.8],
    [9.4, 6.6],
    [21.7, -6.8],
    [21.9, 6.6]
  ] as const)
    light(c, [x, 5.4, z * 0.32], [x, 0.9, z], { intensity: 140, angle: Math.abs(x) > 14 ? 0.72 : 0.64, color: 0xf6fffd, hang: H });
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
  ceil.name = 'br:ceiling';
  c.kit.root.add(ceil);
  const s = c.bright ? 1 : 0.24;
  const q = (r: number, g: number, b: number): string => `rgb(${r * s},${g * s},${b * s})`;
  const tex = canvasTex(256, 256, (g) => {
    g.fillStyle = q(226, 235, 234);
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = q(190, 204, 202);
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
  const lm = new THREE.Mesh(merged(lamps), c.P.get('br:lineLamp', () => emissive(0xfff4e2, c.bright ? 1.5 : 1.3)));
  lm.name = 'br:lamps';
  ceil.add(lm);
  if (!c.bright) {
    for (const x of [-25, -15, -5, 5, 15, 25]) {
      const p = new THREE.PointLight(0xe4fffa, 100, 0, 1.4);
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
      g.fillStyle = '#14302f';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#a5e6de';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f3fffd';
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
  m.name = 'br:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 36;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(71);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 바닥판: 한 장 1 m
    for (let z = 0; z < D; z++)
      for (let x = 0; x < W; x++) {
        const v = (r() - 0.5) * 9;
        g.globalAlpha = b ? 0.7 : 0.35;
        g.fillStyle = `rgb(${209 + v},${216 + v},${215 + v})`;
        g.fillRect(x * PX, z * PX, PX, PX);
        g.globalAlpha = b ? 0.35 : 0.3;
        g.strokeStyle = '#869896';
        g.lineWidth = 1.2;
        g.strokeRect(x * PX, z * PX, PX, PX);
      }
    g.fillStyle = css(BRIDGE_2);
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
    // 가운데 길: 물 위에 놓인 다리 상판(가운데 차선, 양쪽 난간 줄과 물결)
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    const ay0 = toZ(-AISLE);
    const ah = toZ(AISLE) - ay0;
    g.globalAlpha = b ? 0.8 : 0.6;
    g.fillStyle = '#6fbdb9';
    g.fillRect(ax0, ay0, ax1 - ax0, ah);
    g.strokeStyle = '#d6f3f0';
    g.lineWidth = 3;
    for (const zz of [0.07, 0.15, 0.85, 0.93])
      for (let x = ax0 + 10; x < ax1 - 40; x += 58) {
        g.beginPath();
        g.moveTo(x, ay0 + ah * zz);
        g.quadraticCurveTo(x + 10, ay0 + ah * zz - 7, x + 20, ay0 + ah * zz);
        g.quadraticCurveTo(x + 30, ay0 + ah * zz + 7, x + 40, ay0 + ah * zz);
        g.stroke();
      }
    g.fillStyle = '#55626a';
    g.fillRect(ax0, ay0 + ah * 0.22, ax1 - ax0, ah * 0.56);
    g.fillStyle = '#ffe08a';
    for (let x = ax0 + 20; x < ax1 - 50; x += 96) g.fillRect(x, ay0 + ah * 0.5 - 3, 52, 6);
    g.globalAlpha = b ? 0.9 : 0.65;
    g.fillStyle = '#e4eaee';
    for (const k of [0.22, 0.78]) g.fillRect(ax0, ay0 + ah * k - 4, ax1 - ax0, 8);
    // ★ 마당: 청록 테 두 줄
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yz0 = toZ(YARD_BACK);
    g.globalAlpha = b ? 0.9 : 0.6;
    g.strokeStyle = css(BRIDGE_COLOR);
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
  m.name = 'br:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽 ─────────

/** 그림 띠 한 장(1024 × 256): 아치 다리 · 트러스 · 현수교 · 산을 지나는 터널이 이어 간다(이음매 없이 되풀이된다) */
function bandArt(g: CanvasRenderingContext2D, bright: boolean): void {
  g.fillStyle = bright ? '#1b5a56' : '#0e2f2d';
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = bright ? '#2a8f88' : '#154a46';
  g.fillRect(0, 206, 1024, 50);
  const line = (w: number, col: string, ...p: number[]): void => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(p[0]!, p[1]!);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
    g.stroke();
  };
  const deck = 140;
  const pale = '#d9f2ee';
  const mid = '#8fd2ca';
  // 산과 터널 입구(왼쪽 끝과 오른쪽 끝이 이어진다)
  g.fillStyle = bright ? '#3f7c58' : '#1d4230';
  for (const ox of [0, 1024]) {
    g.beginPath();
    g.moveTo(ox - 150, 206);
    g.quadraticCurveTo(ox, 20, ox + 150, 206);
    g.fill();
  }
  // 상판
  g.fillStyle = pale;
  g.fillRect(0, deck, 1024, 10);
  // 터널 입구(산에서 나오는 길)
  for (const x of [112, 912]) {
    g.fillStyle = '#10201f';
    g.beginPath();
    g.arc(x, deck - 14, 24, Math.PI, 0);
    g.lineTo(x + 24, deck);
    g.lineTo(x - 24, deck);
    g.fill();
    g.strokeStyle = pale;
    g.lineWidth = 6;
    g.beginPath();
    g.arc(x, deck - 14, 26, Math.PI, 0);
    g.stroke();
  }
  // 아치 다리
  g.strokeStyle = pale;
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(170, 206);
  g.quadraticCurveTo(255, 90, 340, 206);
  g.stroke();
  for (let i = 1; i < 8; i++) {
    const u = i / 8;
    const x = 170 + 170 * u;
    const y = 206 - 2 * u * (1 - u) * 116;
    line(3, mid, x, deck + 8, x, y);
  }
  // 트러스
  for (let i = 0; i < 4; i++) line(5, pale, 356 + i * 36, deck, 374 + i * 36, deck - 40, 392 + i * 36, deck);
  line(6, pale, 374, deck - 40, 482, deck - 40);
  for (const x of [350, 502]) line(12, mid, x, deck, x, 212);
  // 현수교
  for (const x of [590, 780]) line(12, pale, x, 46, x, 214);
  g.strokeStyle = pale;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(520, deck);
  g.lineTo(590, 50);
  g.quadraticCurveTo(685, 206, 780, 50);
  g.lineTo(850, deck);
  g.stroke();
  for (let i = 1; i < 12; i++) {
    const u = i / 12;
    line(2, mid, 590 + 190 * u, 50 + 2 * u * (1 - u) * 156, 590 + 190 * u, deck);
  }
  g.fillStyle = mid;
  g.fillRect(0, 0, 1024, 7);
  g.fillRect(0, 249, 1024, 7);
}

function walls(c: Ctx): void {
  const k = c.bright ? 1 : 0.55;
  const col = (r: number, g: number, b: number): string => `rgb(${r * k},${g * k},${b * k})`;
  const plate = canvasTex(256, 256, (g) => {
    g.fillStyle = col(32, 92, 88);
    g.fillRect(0, 0, 256, 256);
    // 트러스 무늬(이어지는 세모)
    g.strokeStyle = col(70, 146, 138);
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(0, 226);
    g.lineTo(64, 40);
    g.lineTo(128, 226);
    g.lineTo(192, 40);
    g.lineTo(256, 226);
    g.moveTo(0, 40);
    g.lineTo(256, 40);
    g.moveTo(0, 226);
    g.lineTo(256, 226);
    g.stroke();
    g.fillStyle = col(140, 218, 208);
    g.fillRect(0, 8, 256, 8);
  });
  const panel = canvasTex(256, 256, (g) => {
    const s = c.bright ? 1 : 0.27;
    const q = (r: number, gg: number, b: number): string => `rgb(${r * s},${gg * s},${b * s})`;
    g.fillStyle = q(230, 238, 237);
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = q(201, 215, 213);
    g.lineWidth = 4;
    g.strokeRect(0, 0, 256, 256);
  });
  for (const t of [plate, panel]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('br:wainscot', () => new THREE.MeshStandardMaterial({ map: plate, roughness: 0.6, metalness: 0.1 }));
  const upper = c.P.get('br:wallPanel', () => new THREE.MeshStandardMaterial({ map: panel, roughness: 0.9 }));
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
  sm.name = 'br:frieze';
  c.kit.root.add(sm);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -5.4], yaw: Math.PI / 2, color: BRIDGE_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.1], yaw: Math.PI / 2, color: BRIDGE_COLOR }
    ],
    0.13
  );
  t.name = 'br:entryTags';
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
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: BRIDGE_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: BRIDGE_COLOR,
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
        g.fillStyle = '#0f1a19';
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
      g.fillStyle = '#f3fffd';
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
  // 벽 패널: 다섯 꼴의 힘 길(첫째 구역 남쪽 벽) · 줄 다리의 낱말(둘째 구역 북쪽 벽) · 터널을 받치는 것(셋째 구역 북쪽 벽)
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, side: number, split: number, ratio: number): void => {
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, side * (HALF - OFF - 0.05)], rotY: side > 0 ? Math.PI : 0, width: 3.2, y: 2.9, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.paths, 0x5fd8c8, -16.9, 1, 0.17, 0.62);
  put(T.words, 0xc3acff, -3.0, -1, 0.26, 0.54);
  put(T.hold, 0xffc67a, 9.1, -1, 0.28, 0.62);
}
