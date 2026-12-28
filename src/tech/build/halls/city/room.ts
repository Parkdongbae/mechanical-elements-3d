// 도시와 미래 건설의 관 방 꾸밈 — 평평한 천장과 긴 줄 등(묶음 'ct:ceiling' — 위에서 내려다볼 때 숨긴다), 아래는 보라 판·위는 밝은 벽,
// 벽 높은 곳을 두르는 띠(건물·크레인·나무와 땅 밑 물길 그림), 바닥(구역 색 · 가운데 도시 길 무늬 · ★ 마당 테), 주제 띠 넷, 매단 구역 표지,
// 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 길 패널, 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, tagSheet, rng, light, A_COLOR, B_COLOR, C_COLOR, D_COLOR, CITY_COLOR, CITY_2 } from './common';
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
  c.kit.panel({ title: T.exit.title, body: T.exit.body, kicker: T.exit.kicker, color: CITY_COLOR, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.62 });
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-17.4, -6.8],
    [-16.6, 6.6],
    [-6.4, -6.8],
    [-2.2, 6.6],
    [11.8, -6.8],
    [11.8, 6.6],
    [22.2, -6.8],
    [21.9, 6.6]
  ] as const)
    light(c, [x, 5.4, z * 0.32], [x, 0.9, z], { intensity: 140, angle: Math.abs(x) > 14 ? 0.72 : 0.64, color: 0xfffaf4, hang: H });
  return {};
}

/** 색인이 있는 기하만 푼다(이미 풀린 것을 다시 풀면 경고가 나온다) */
const merged = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = mergeGeometries(flat, false)!;
  for (const g of new Set([...list, ...flat])) g.dispose();
  return out;
};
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
  ceil.name = 'ct:ceiling';
  c.kit.root.add(ceil);
  const s = c.bright ? 1 : 0.24;
  const q = (r: number, g: number, b: number): string => `rgb(${r * s},${g * s},${b * s})`;
  const tex = canvasTex(256, 256, (g) => {
    g.fillStyle = q(234, 231, 240);
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = q(204, 199, 216);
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
  const lm = new THREE.Mesh(merged(lamps), c.P.get('ct:lineLamp', () => emissive(0xfff4e2, c.bright ? 1.5 : 1.3)));
  lm.name = 'ct:lamps';
  ceil.add(lm);
  if (!c.bright) {
    for (const x of [-25, -15, -5, 5, 15, 25]) {
      const p = new THREE.PointLight(0xf4eeff, 100, 0, 1.4);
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
      g.fillStyle = '#241c3d';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#cdbdf5';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f8f5ff';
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
  m.name = 'ct:zoneSigns';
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
        g.fillStyle = `rgb(${215 + v},${212 + v},${221 + v})`;
        g.fillRect(x * PX, z * PX, PX, PX);
        g.globalAlpha = b ? 0.35 : 0.3;
        g.strokeStyle = '#8d889c';
        g.lineWidth = 1.2;
        g.strokeRect(x * PX, z * PX, PX, PX);
      }
    g.fillStyle = css(CITY_2);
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
    // 가운데 길: 도시의 길(양쪽 보도블록, 가운데 차선, 땅 밑 물길을 알리는 둥근 뚜껑)
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    const ay0 = toZ(-AISLE);
    const ah = toZ(AISLE) - ay0;
    g.globalAlpha = b ? 0.8 : 0.6;
    g.fillStyle = '#c9c1dc';
    g.fillRect(ax0, ay0, ax1 - ax0, ah);
    g.strokeStyle = '#a79cc4';
    g.lineWidth = 2;
    for (const zz of [0, 0.78])
      for (let x = ax0; x < ax1 - 19; x += 38) for (const k of [0, 1]) g.strokeRect(x + k * 19, ay0 + ah * (zz + k * 0.11), 38, ah * 0.11);
    g.fillStyle = '#55626a';
    g.fillRect(ax0, ay0 + ah * 0.22, ax1 - ax0, ah * 0.56);
    g.fillStyle = '#ffe08a';
    for (let x = ax0 + 20; x < ax1 - 50; x += 96) g.fillRect(x, ay0 + ah * 0.5 - 3, 52, 6);
    g.globalAlpha = b ? 0.9 : 0.65;
    g.fillStyle = '#e4eaee';
    for (const k of [0.22, 0.78]) g.fillRect(ax0, ay0 + ah * k - 4, ax1 - ax0, 8);
    g.globalAlpha = b ? 0.7 : 0.5;
    for (let x = ax0 + 190; x < ax1 - 60; x += 384) {
      g.fillStyle = '#39434a';
      g.beginPath();
      g.arc(x, ay0 + ah * 0.36, 20, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#8b979f';
      g.lineWidth = 3;
      for (const r0 of [18, 11, 5]) {
        g.beginPath();
        g.arc(x, ay0 + ah * 0.36, r0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    // ★ 마당: 보라 테 두 줄
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yz0 = toZ(YARD_BACK);
    g.globalAlpha = b ? 0.9 : 0.6;
    g.strokeStyle = css(CITY_COLOR);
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
  m.name = 'ct:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽 ─────────

/** 그림 띠 한 장(1024 × 256): 크고 작은 건물·나무·탑 크레인, 땅 밑으로 지나는 물길 둘(이음매 없이 되풀이된다) */
function bandArt(g: CanvasRenderingContext2D, bright: boolean): void {
  g.fillStyle = bright ? '#3b3263' : '#1d1833';
  g.fillRect(0, 0, 1024, 256);
  const soil = 178;
  const pale = '#e9e2fb';
  const mid = '#b7a5e6';
  const house = bright ? '#6d5ba6' : '#40356a';
  const win = bright ? '#f6e3a4' : '#b59f5c';
  // 건물(왼쪽 x, 너비, 높이) — 창은 작은 네모
  for (const [x, w, h] of [[24, 70, 96], [102, 46, 58], [156, 58, 132], [300, 84, 74], [392, 50, 112], [512, 64, 50], [584, 54, 124], [646, 76, 84], [812, 60, 104], [880, 96, 62]] as const) {
    g.fillStyle = house;
    g.fillRect(x, soil - h, w, h);
    g.fillStyle = win;
    for (let y = soil - h + 10; y < soil - 14; y += 18) for (let q = x + 8; q < x + w - 10; q += 16) g.fillRect(q, y, 8, 9);
  }
  // 나무
  for (const x of [240, 268, 470, 492, 740, 996]) {
    g.fillStyle = bright ? '#8a6a48' : '#4e3c29';
    g.fillRect(x - 2, soil - 18, 5, 18);
    g.fillStyle = bright ? '#7fb86a' : '#42623a';
    g.beginPath();
    g.arc(x, soil - 28, 14, 0, Math.PI * 2);
    g.fill();
  }
  // 탑 크레인(짐을 줄에 매단다)
  g.strokeStyle = pale;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(770, soil);
  g.lineTo(770, 34);
  g.moveTo(744, 48);
  g.lineTo(866, 48);
  g.lineTo(770, 34);
  g.lineTo(744, 48);
  g.moveTo(842, 48);
  g.lineTo(842, 62);
  g.stroke();
  g.fillStyle = pale;
  g.fillRect(740, 48, 14, 14);
  g.fillRect(834, 62, 16, 10);
  // 땅과 땅 밑의 두 물길(마시는 물 = 청록, 쓴 물 = 갈색)
  g.fillStyle = bright ? '#5d4b3c' : '#2f261e';
  g.fillRect(0, soil, 1024, 256 - soil);
  g.fillStyle = bright ? '#4fd0c2' : '#2b8076';
  g.fillRect(0, 196, 1024, 11);
  g.fillStyle = bright ? '#b08a5a' : '#6b5437';
  g.fillRect(0, 222, 1024, 15);
  g.fillStyle = mid;
  g.fillRect(0, 0, 1024, 7);
  g.fillRect(0, 249, 1024, 7);
}

function walls(c: Ctx): void {
  const k = c.bright ? 1 : 0.55;
  const col = (r: number, g: number, b: number): string => `rgb(${r * k},${g * k},${b * k})`;
  const plate = canvasTex(256, 256, (g) => {
    g.fillStyle = col(74, 62, 122);
    g.fillRect(0, 0, 256, 256);
    // 창 무늬(네 칸)
    g.strokeStyle = col(126, 110, 184);
    g.lineWidth = 7;
    for (const x of [22, 142]) for (const y of [40, 140]) g.strokeRect(x, y, 92, 80);
    g.fillStyle = col(204, 190, 244);
    g.fillRect(0, 8, 256, 8);
  });
  const panel = canvasTex(256, 256, (g) => {
    const s = c.bright ? 1 : 0.27;
    const q = (r: number, gg: number, b: number): string => `rgb(${r * s},${gg * s},${b * s})`;
    g.fillStyle = q(238, 235, 243);
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = q(212, 206, 224);
    g.lineWidth = 4;
    g.strokeRect(0, 0, 256, 256);
  });
  for (const t of [plate, panel]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('ct:wainscot', () => new THREE.MeshStandardMaterial({ map: plate, roughness: 0.6, metalness: 0.1 }));
  const upper = c.P.get('ct:wallPanel', () => new THREE.MeshStandardMaterial({ map: panel, roughness: 0.9 }));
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
  sm.name = 'ct:frieze';
  c.kit.root.add(sm);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -5.4], yaw: Math.PI / 2, color: CITY_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.1], yaw: Math.PI / 2, color: CITY_COLOR }
    ],
    0.13
  );
  t.name = 'ct:entryTags';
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
    // 넷째 구역 것은 벽 쪽으로 더 물린다(도시 기반 시설 지도를 볼 때 화면 위에 걸치지 않게)
    const gz = z.key === 'D' ? 10.4 : 9.3;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.6);
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x + s * 0.06, gz], rotY: (s * Math.PI) / 2, width: 2.5, y: 1.72, ratio: 0.66 });
  }
}

function entrance(c: Ctx): void {
  const x = -25.0;
  const z = 3.95;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: CITY_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: CITY_COLOR,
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
        g.fillStyle = '#16121f';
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
      g.fillStyle = '#f8f5ff';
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
  // 벽 패널: 물길의 낱말(첫째 구역 남쪽 벽) · 무게와 옆으로 미는 힘(둘째 구역 남쪽 벽) · 새로 짓는 방법(셋째 구역 북쪽 벽)
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, side: number, split: number, ratio: number, y = 2.9): void => {
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, side * (HALF - OFF - 0.05)], rotY: side > 0 ? Math.PI : 0, width: 3.2, y, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.water, 0x5fd8c8, -16.6, 1, 0.17, 0.62);
  put(T.load, 0xc3acff, 2.7, 1, 0.22, 0.54); // 세 방법 전시대에서 왼쪽 끝에 잘려 보이지 않게 동쪽으로
  put(T.build, 0xffc67a, 15.0, -1, 0.36, 0.46, 3.3);
}
