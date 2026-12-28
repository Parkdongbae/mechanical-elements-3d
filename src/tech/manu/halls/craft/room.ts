// 장인의 관 방 꾸밈 — 한옥 공방: 나무 서까래와 들보 천장(묶음 'craft:ceiling' — 위에서 내려다볼 때 숨긴다)에 한지 등, 아래는 나무 판벽·위는 한지 빛 벽,
// 벽 높은 곳을 두르는 창살 띠, 벽을 따라 선 나무 기둥, 마루 바닥(구역 색 · 가운데 길의 베 무늬 · 베틀 마당 멍석), 구역 띠 넷, 매단 구역 표지,
// 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 길 패널, 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, tagSheet, rng, light, emissiveCeil, A_COLOR, B_COLOR, C_COLOR, D_COLOR, CRAFT_COLOR, CRAFT_2 } from './common';
import { TEXT as T } from './data';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_BACK, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';
import { isManuHallOpen } from '../../registry';

const OFF = 0.1;
const HALF = D / 2;
const LOW = 1.1;
/** 창살 띠의 아래 끝 높이 */
const LAT_Y = 4.6;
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
  const out = isManuHallOpen('machine') ? T.exit : T.exitSoon;
  c.kit.panel({ title: out.title, body: out.body, kicker: out.kicker, color: CRAFT_COLOR, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.55 });
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-17, -8.6],
    [-17, 6.6],
    [-2.2, -6.8],
    [-1.4, 6.6],
    [10.6, -6.8],
    [20.4, -6.8],
    [15.4, 6.6],
    [22.8, 6.6]
  ] as const)
    light(c, [x, 5.0, z * 0.32], [x, 0.9, z], { intensity: 140, angle: Math.abs(x) > 14 ? 0.74 : 0.7, color: 0xfff4e4, hang: 5.75 });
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

// ───────── 천장: 서까래와 들보, 한지 등 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'craft:ceiling';
  c.kit.root.add(ceil);
  const k = c.bright ? 1 : 0.28;
  const rgb = (r: number, g: number, b: number): string => `rgb(${r * k},${g * k},${b * k})`;
  const tex = canvasTex(256, 256, (g) => {
    g.fillStyle = rgb(236, 226, 204);
    g.fillRect(0, 0, 256, 256);
    // 서까래 사이 그늘
    const gr = g.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, 'rgba(70,45,20,0.42)');
    gr.addColorStop(0.2, 'rgba(70,45,20,0)');
    gr.addColorStop(0.8, 'rgba(70,45,20,0)');
    gr.addColorStop(1, 'rgba(70,45,20,0.42)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const top = new THREE.Mesh(wallPlane(W, D, 1, 1).rotateX(Math.PI / 2).translate(0, H - 0.02, 0), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  const beams: THREE.BufferGeometry[] = [];
  // 서까래(z 방향으로 뻗은 둥근 나무)는 1 m 마다, 도리(x 방향) 셋, 들보(z 방향) 여섯
  for (let x = -W / 2; x <= W / 2; x += 1) beams.push(new THREE.CylinderGeometry(0.09, 0.09, D - 0.1, 10).rotateX(Math.PI / 2).translate(x, H - 0.1, 0));
  for (const z of [-7.4, 0, 7.4]) beams.push(new THREE.CylinderGeometry(0.17, 0.17, W - 0.1, 16).rotateZ(Math.PI / 2).translate(0, H - 0.34, z));
  for (const x of [-25, -13, -2, 8, 17, 26]) beams.push(bx(0.34, 0.4, D - 0.1, x, H - 0.68, 0));
  ceil.add(top, new THREE.Mesh(merged(beams), c.P.get('craft:beam', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xa87848 : 0x6d4a2a, roughness: 0.8 }))));
  // 한지 등: 나무 테 네모 등
  const lamps: THREE.BufferGeometry[] = [];
  const rim: THREE.BufferGeometry[] = [];
  for (const x of [-21, -16, -9, -5, 1, 5, 11.5, 14.5, 20, 23])
    for (const z of [-3.6, 3.6]) {
      const y = 5.3;
      lamps.push(bx(0.56, 0.5, 0.56, x, y, z));
      for (const s of [-1, 1]) {
        rim.push(bx(0.64, 0.04, 0.64, x, y + s * 0.27, z));
        for (const q of [-1, 1]) rim.push(bx(0.035, 0.54, 0.035, x + s * 0.29, y, z + q * 0.29));
        rim.push(bx(0.02, 0.5, 0.012, x, y, z + s * 0.285), bx(0.56, 0.02, 0.012, x, y, z + s * 0.285), bx(0.012, 0.5, 0.02, x + s * 0.285, y, z), bx(0.012, 0.02, 0.56, x + s * 0.285, y, z));
      }
      rim.push(new THREE.CylinderGeometry(0.012, 0.012, H - y - 0.4, 6).translate(x, (H + y) / 2 + 0.1, z));
    }
  ceil.add(new THREE.Mesh(merged(rim), c.M.woodDark));
  mergeStatic(ceil);
  collapseStatics(ceil);
  const lm = new THREE.Mesh(merged(lamps), c.P.get('craft:hanjiLamp', () => emissiveCeil(c.bright)));
  lm.name = 'craft:lamps';
  ceil.add(lm);
  if (!c.bright) {
    for (const x of [-24, -15, -5, 5, 15, 24]) {
      const p = new THREE.PointLight(0xffe9cc, 100, 0, 1.4);
      p.position.set(x, 4.7, 0);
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
      g.fillStyle = '#3a2817';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#ffdda0';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#fff8ea';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 116);
    });
  });
  const geos: THREE.BufferGeometry[] = [];
  const frame: THREE.BufferGeometry[] = [];
  const sy = 4.3;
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
  c.statics.add(new THREE.Mesh(merged(frame), c.M.woodDark));
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  for (const g of geos) g.dispose();
  m.name = 'craft:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 34;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(57);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 마루: 긴 널(폭 0.4 m)을 길게 깔고, 2.4 m 마다 가로 귀틀
    for (let z = 0; z < D / 0.4; z++)
      for (let x = 0; x < W / 2.4; x++) {
        const v = (r() - 0.5) * 22;
        const y0 = z * 0.4 * PX;
        g.globalAlpha = b ? 0.78 : 0.4;
        g.fillStyle = `rgb(${206 + v},${170 + v},${124 + v * 0.8})`;
        g.fillRect(x * 2.4 * PX, y0, 2.4 * PX, 0.4 * PX);
        g.globalAlpha = b ? 0.35 : 0.3;
        g.strokeStyle = '#7d5a34';
        g.lineWidth = 1.2;
        g.strokeRect(x * 2.4 * PX, y0, 2.4 * PX, 0.4 * PX);
        g.globalAlpha = 0.12;
        g.beginPath();
        g.moveTo(x * 2.4 * PX, y0 + (3 + r() * 7));
        g.lineTo((x + 1) * 2.4 * PX, y0 + (3 + r() * 7));
        g.stroke();
      }
    g.fillStyle = css(CRAFT_2);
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
    // 가운데 길: 날실과 씨실이 위아래로 번갈아 엮인 베 한 필
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    const ay0 = toZ(-AISLE);
    const ah = toZ(AISLE) - ay0;
    g.globalAlpha = b ? 0.92 : 0.6;
    g.fillStyle = '#e9dfc6';
    g.fillRect(ax0, ay0, ax1 - ax0, ah);
    const s = ah / 14;
    for (let i = 0; i * s < ax1 - ax0 - s * 0.5; i++)
      for (let j = 0; j < 14; j++) {
        const over = (i + j) % 2 === 0;
        g.fillStyle = over ? '#f3ebd6' : '#7f9cc4';
        if (over) g.fillRect(ax0 + i * s, ay0 + j * s + s * 0.14, s, s * 0.72);
        else g.fillRect(ax0 + i * s + s * 0.14, ay0 + j * s, s * 0.72, s);
      }
    g.globalAlpha = b ? 0.95 : 0.65;
    g.fillStyle = css(CRAFT_COLOR);
    for (const zz of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 베틀 마당: 멍석(짚을 엮은 무늬)
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yz0 = toZ(YARD_BACK);
    const yw = YARD_W * PX;
    const yh = toZ(YARD_FRONT) - yz0;
    g.globalAlpha = b ? 0.95 : 0.6;
    g.fillStyle = '#d9bf7c';
    g.fillRect(yx0, yz0, yw, yh);
    g.strokeStyle = '#a98842';
    g.lineWidth = 2;
    for (let j = 0; j * 9 < yh; j++)
      for (let i = 0; i * 18 < yw; i++) {
        g.beginPath();
        g.moveTo(yx0 + i * 18 + (j % 2) * 9, yz0 + j * 9 + 7);
        g.lineTo(yx0 + i * 18 + (j % 2) * 9 + 9, yz0 + j * 9 + 2);
        g.stroke();
      }
    g.lineWidth = 9;
    g.strokeStyle = css(A_COLOR);
    g.strokeRect(yx0, yz0, yw, yh);
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  // 비치는 것 가운데 가장 먼저 그린다 — 나중에 그리면 연도 띠의 글과 바닥에 깔린 빛을 덮어 흐리게 만든다
  m.renderOrder = -1;
  m.name = 'craft:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽 ─────────

function walls(c: Ctx): void {
  const k = c.bright ? 1 : 0.5;
  const col = (r: number, g: number, b: number): string => `rgb(${r * k},${g * k},${b * k})`;
  const plank = canvasTex(256, 256, (g) => {
    const r = rng(5);
    for (let i = 0; i < 4; i++) {
      const v = (r() - 0.5) * 20;
      g.fillStyle = col(150 + v, 104 + v, 62 + v);
      g.fillRect(i * 64, 0, 64, 256);
      g.fillStyle = col(98, 64, 36);
      g.fillRect(i * 64, 0, 3, 256);
      g.strokeStyle = 'rgba(80,48,22,0.28)';
      g.lineWidth = 1.5;
      for (let j = 0; j < 5; j++) {
        const x = i * 64 + 8 + r() * 50;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + 6, 80, x - 6, 170, x, 256);
        g.stroke();
      }
    }
  });
  const hanji = canvasTex(256, 256, (g) => {
    const s = c.bright ? 1 : 0.26;
    const r = rng(9);
    g.fillStyle = `rgb(${243 * s},${236 * s},${219 * s})`;
    g.fillRect(0, 0, 256, 256);
    g.lineWidth = 1;
    for (let i = 0; i < 70; i++) {
      const x = 12 + r() * 232;
      const y = 12 + r() * 232;
      g.strokeStyle = r() < 0.5 ? 'rgba(190,170,130,0.35)' : 'rgba(255,255,255,0.3)';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 22, y + (r() - 0.5) * 22);
      g.stroke();
    }
  });
  // 창살 띠: 띠살 무늬(뒤는 한지 빛)
  const lattice = canvasTex(512, 256, (g) => {
    g.fillStyle = c.bright ? '#fbf3dd' : '#6b5f48';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = c.bright ? '#8a5f36' : '#3a2614';
    for (let x = 0; x <= 512; x += 32) g.fillRect(x - 3, 0, 6, 256);
    for (const y of [40, 56, 72, 120, 136, 184, 200, 216]) g.fillRect(0, y - 3, 512, 6);
    g.fillRect(0, 0, 512, 16);
    g.fillRect(0, 240, 512, 16);
    g.fillRect(0, 0, 12, 256);
    g.fillRect(500, 0, 12, 256);
  });
  for (const t of [plank, hanji, lattice]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('craft:wainscot', () => new THREE.MeshStandardMaterial({ map: plank, roughness: 0.7 }));
  const upper = c.P.get('craft:wallPaper', () => new THREE.MeshStandardMaterial({ map: hanji, roughness: 0.95 }));
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const lat: THREE.BufferGeometry[] = [];
  const top = H - 0.02;
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    const [ux, uy] = list === lo ? [1.2, LOW] : list === lat ? [3.6, y1 - y0] : [2.4, 2.4];
    list.push(wallPlane(len, y1 - y0, ux!, uy!).rotateY(rot).translate(x, (y0 + y1) / 2, z));
  };
  const rail: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    const z = s * (HALF - 0.045);
    put(lo, W - 0.1, 0, LOW, rot, 0, z);
    put(up, W - 0.1, LOW, LAT_Y, rot, 0, z);
    put(lat, W - 0.1, LAT_Y, top, rot, 0, z);
    rail.push(bx(W - 0.1, 0.09, 0.1, 0, LOW, s * (HALF - 0.08)), bx(W - 0.1, 0.12, 0.12, 0, LAT_Y, s * (HALF - 0.08)), bx(W - 0.1, 0.16, 0.08, 0, 0.08, s * (HALF - 0.07)));
    // 벽을 따라 선 둥근 기둥과 주춧돌
    for (const x of [-25, -21.4, -12.6, -9, -2, 5, 11, 17, 22.2, 28.4]) rail.push(new THREE.CylinderGeometry(0.15, 0.17, top, 18).translate(x, top / 2, s * (HALF - 0.2)));
  }
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    const len = HALF - 2.2;
    for (const s of [-1, 1]) {
      const z = s * (2.2 + len / 2);
      put(lo, len, 0, LOW, rot, xw, z);
      put(up, len, LOW, LAT_Y, rot, xw, z);
      rail.push(bx(0.1, 0.09, len, sx * (W / 2 - 0.08), LOW, z), bx(0.12, 0.12, D - 0.1, sx * (W / 2 - 0.08), LAT_Y, 0));
    }
    put(up, 4.4, 4.0, LAT_Y, rot, xw, 0);
    put(lat, D - 0.1, LAT_Y, top, rot, xw, 0);
  }
  c.statics.add(new THREE.Mesh(merged(lo), lower), new THREE.Mesh(merged(up), upper), new THREE.Mesh(merged(rail), c.M.woodDark));
  const sm = new THREE.Mesh(merged(lat), new THREE.MeshBasicMaterial({ map: lattice, toneMapped: false }));
  sm.name = 'craft:lattice';
  c.kit.root.add(sm);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -5.2], yaw: Math.PI / 2, color: CRAFT_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.1], yaw: Math.PI / 2, color: CRAFT_COLOR }
    ],
    0.13
  );
  t.name = 'craft:entryTags';
  c.kit.root.add(t);
}

// ───────── 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.65, 0.07), c.M.wood);
    post.position.set(x, 1.325, z + (s * w) / 2);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.16), c.M.woodDark);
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
  const x = -26.1;
  const z = 4.6;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: CRAFT_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: CRAFT_COLOR,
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
  put(T.years, 0x7fd0bc, -17, true, 0.32, 0.68);
  put(T.cheok, 0xf0c25a, 8.0, true, 0.34, 0.52);
  put(T.joints, 0xf0a878, 19.6, false, 0.3, 0.58);
}
