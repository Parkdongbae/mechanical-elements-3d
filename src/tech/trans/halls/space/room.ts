// 우주의 관 방 꾸밈 — 밤하늘 천장(별이 그려진 평평한 판, 묶음 'space:ceiling' — 위에서 내려다볼 때 숨긴다)과 둥근 고리 등, 아래는 짙은 남색 판·위는 옅은 회보라 벽,
// 벽 높은 곳을 두르는 밤하늘 띠(별과 도는 길 무늬), 바닥(구역 색 · 가운데 길의 도는 길 무늬 · 발사 마당 줄무늬), 구역 띠 넷, 매단 구역 표지,
// 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 길 패널, 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, tagSheet, rng, light, emissiveCeil, A_COLOR, B_COLOR, C_COLOR, D_COLOR, SPACE_COLOR, SPACE_2 } from './common';
import { TEXT as T } from './data';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_BACK, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';
import { isTransHallOpen } from '../../registry';

const OFF = 0.1;
const HALF = D / 2;
const LOW = 1.15;
/** 밤하늘 띠의 아래 끝 높이 */
const SKY_Y = 4.55;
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
  const out = isTransHallOpen('now') ? T.exit : T.exitSoon;
  c.kit.panel({ title: out.title, body: out.body, kicker: out.kicker,color: SPACE_COLOR, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.55 });
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-15.4, -6.8],
    [-14.7, 6.6],
    [-3.4, -6.8],
    [-3.2, 6.6],
    [6.4, 6.6],
    [13.3, 6.6],
    [20.4, -6.8],
    [21.2, 6.6]
  ] as const)
    light(c, [x, 5.2, z * 0.32], [x, 0.9, z], { intensity: 140, angle: Math.abs(x) > 14 ? 0.72 : 0.6, color: 0xfaf6ff, hang: H });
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

/** 별을 뿌린다(이어 붙여도 이음새가 없게 가장자리에서 되풀이) */
function stars(g: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * w;
    const y = r() * h;
    const s = 0.7 + r() * r() * 2.6;
    g.fillStyle = r() < 0.2 ? '#ffe7b8' : r() < 0.3 ? '#cfd8ff' : '#ffffff';
    g.globalAlpha = 0.45 + r() * 0.55;
    for (const ox of [-w, 0, w]) {
      g.beginPath();
      g.arc(x + ox, y, s, 0, 7);
      g.fill();
    }
  }
  g.globalAlpha = 1;
}

// ───────── 천장: 밤하늘 + 고리 등 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'space:ceiling';
  c.kit.root.add(ceil);
  const tex = canvasTex(1024, 1024, (g) => {
    g.fillStyle = c.bright ? '#232c55' : '#10142a';
    g.fillRect(0, 0, 1024, 1024);
    stars(g, 1024, 1024, 420, 11);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const top = new THREE.Mesh(wallPlane(W, D, 12, 12).rotateX(Math.PI / 2).translate(0, H - 0.02, 0), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  const rim: THREE.BufferGeometry[] = [];
  const lamps: THREE.BufferGeometry[] = [];
  // 고리 등: 바깥 테와 빛나는 고리. 가운데 길 위에 큰 것, 두 줄 위에 작은 것
  for (let x = -21; x <= 21; x += 7)
    for (const [z, r] of [[-7.2, 0.85], [0, 1.3], [7.2, 0.85]] as const) {
      lamps.push(new THREE.RingGeometry(r - 0.17, r, 40).rotateX(Math.PI / 2).translate(x, 6.2, z));
      rim.push(new THREE.TorusGeometry(r + 0.02, 0.035, 8, 40).rotateX(Math.PI / 2).translate(x, 6.23, z), new THREE.TorusGeometry(r - 0.19, 0.03, 8, 40).rotateX(Math.PI / 2).translate(x, 6.23, z));
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3;
        rim.push(new THREE.CylinderGeometry(0.008, 0.008, H - 6.24, 6).translate(x + Math.cos(a) * r, (H + 6.24) / 2, z + Math.sin(a) * r));
      }
    }
  ceil.add(top, new THREE.Mesh(merged(rim), c.M.steel));
  mergeStatic(ceil);
  collapseStatics(ceil);
  const lm = new THREE.Mesh(merged(lamps), c.P.get('space:ringLamp', () => emissiveCeil(c.bright)));
  lm.name = 'space:lamps';
  ceil.add(lm);
  if (!c.bright) {
    for (const x of [-24, -15, -5, 5, 15, 24]) {
      const p = new THREE.PointLight(0xdcdcff, 100, 0, 1.4);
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
      g.fillStyle = '#1d2342';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#cfc8ff';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f6f5ff';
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
  m.name = 'space:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 36;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(57);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 바닥판: 한 장 1 m
    for (let z = 0; z < D; z++)
      for (let x = 0; x < W; x++) {
        const v = (r() - 0.5) * 9;
        g.globalAlpha = b ? 0.7 : 0.35;
        g.fillStyle = `rgb(${212 + v},${212 + v},${222 + v})`;
        g.fillRect(x * PX, z * PX, PX, PX);
        g.globalAlpha = b ? 0.35 : 0.3;
        g.strokeStyle = '#8d8fa6';
        g.lineWidth = 1.2;
        g.strokeRect(x * PX, z * PX, PX, PX);
      }
    g.fillStyle = css(SPACE_2);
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
    // 가운데 길: 짙은 남색 길 위에 별과, 서쪽에서 동쪽으로 이어지는 물결 같은 길 점선
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    const ay0 = toZ(-AISLE);
    const ah = toZ(AISLE) - ay0;
    g.globalAlpha = b ? 0.9 : 0.75;
    g.fillStyle = '#2b3565';
    g.fillRect(ax0, ay0, ax1 - ax0, ah);
    g.save();
    g.beginPath();
    g.rect(ax0, ay0, ax1 - ax0, ah);
    g.clip();
    const q = rng(91);
    for (let i = 0; i < 260; i++) {
      g.globalAlpha = 0.35 + q() * 0.5;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(ax0 + q() * (ax1 - ax0), ay0 + q() * ah, 0.8 + q() * 1.6, 0, 7);
      g.fill();
    }
    g.globalAlpha = 0.8;
    g.strokeStyle = '#ffd98a';
    g.lineWidth = 5;
    g.setLineDash([16, 14]);
    g.beginPath();
    for (let x = ax0; x <= ax1; x += 6) {
      const y = ay0 + ah / 2 + Math.sin((x - ax0) / 150) * ah * 0.24;
      if (x === ax0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.setLineDash([]);
    g.restore();
    g.globalAlpha = b ? 0.9 : 0.65;
    g.fillStyle = css(SPACE_COLOR);
    for (const zz of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 발사 마당: 비스듬한 줄무늬 테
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
    g.strokeStyle = '#2d3148';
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
  m.name = 'space:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽 ─────────

function walls(c: Ctx): void {
  const k = c.bright ? 1 : 0.6;
  const col = (r: number, g: number, b: number): string => `rgb(${r * k},${g * k},${b * k})`;
  const plate = canvasTex(256, 256, (g) => {
    g.fillStyle = col(43, 51, 92);
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = col(58, 68, 116);
    roundRect(g, 8, 8, 240, 240, 18);
    g.fill();
    g.fillStyle = col(150, 138, 240);
    g.fillRect(8, 40, 240, 10);
    g.fillStyle = col(120, 128, 176);
    for (const [x, y] of [[26, 26], [230, 26], [26, 230], [230, 230]] as const) {
      g.beginPath();
      g.arc(x, y, 6, 0, 7);
      g.fill();
    }
  });
  const panel = canvasTex(256, 256, (g) => {
    const s = c.bright ? 1 : 0.27;
    const q = (r: number, gg: number, b: number): string => `rgb(${r * s},${gg * s},${b * s * (c.bright ? 1 : 1.15)})`;
    g.fillStyle = q(232, 231, 241);
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = q(203, 201, 218);
    g.lineWidth = 4;
    g.strokeRect(0, 0, 256, 256);
  });
  for (const t of [plate, panel]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('space:wainscot', () => new THREE.MeshStandardMaterial({ map: plate, roughness: 0.6, metalness: 0.1 }));
  const upper = c.P.get('space:wallPanel', () => new THREE.MeshStandardMaterial({ map: panel, roughness: 0.9 }));
  // 밤하늘 띠: 별과 도는 길 무늬(9 m 마다 되풀이)
  const frieze = canvasTex(1024, 256, (g) => {
    g.fillStyle = c.bright ? '#2b3565' : '#171c3a';
    g.fillRect(0, 0, 1024, 256);
    stars(g, 1024, 256, 150, 23);
    g.strokeStyle = 'rgba(207,200,255,0.75)';
    g.lineWidth = 3;
    for (const [x, y, rx, ry, a] of [[230, 130, 150, 62, -0.25], [730, 120, 190, 74, 0.2]] as const) {
      g.beginPath();
      g.ellipse(x, y, rx, ry, a, 0, 7);
      g.stroke();
      const p = rx > 160 ? 2.4 : 5.6;
      g.fillStyle = '#ffd98a';
      g.beginPath();
      g.arc(x + rx * Math.cos(p) * Math.cos(a) - ry * Math.sin(p) * Math.sin(a), y + rx * Math.cos(p) * Math.sin(a) + ry * Math.sin(p) * Math.cos(a), 8, 0, 7);
      g.fill();
    }
    for (const [x, y, r, col1, col2] of [[230, 130, 34, '#7fb7e6', '#4a86c8'], [730, 120, 44, '#f0b48a', '#c8764a']] as const) {
      const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.4, 2, x, y, r);
      gr.addColorStop(0, col1);
      gr.addColorStop(1, col2);
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
    g.fillStyle = '#9a8ef0';
    g.fillRect(0, 0, 1024, 8);
    g.fillRect(0, 248, 1024, 8);
  });
  frieze.wrapS = THREE.RepeatWrapping;
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const sky: THREE.BufferGeometry[] = [];
  const top = H - 0.02;
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    const [ux, uy] = list === lo ? [1.2, LOW] : list === sky ? [9, y1 - y0] : [2.2, 1.7];
    list.push(wallPlane(len, y1 - y0, ux, uy).rotateY(rot).translate(x, (y0 + y1) / 2, z));
  };
  const rail: THREE.BufferGeometry[] = [];
  const foot: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    const z = s * (HALF - 0.045);
    put(lo, W - 0.1, 0, LOW, rot, 0, z);
    put(up, W - 0.1, LOW, SKY_Y, rot, 0, z);
    put(sky, W - 0.1, SKY_Y, top, rot, 0, z);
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
      put(up, len, LOW, SKY_Y, rot, xw, z);
      rail.push(bx(0.08, 0.07, len, sx * (W / 2 - 0.07), LOW, z));
    }
    put(up, 4.4, 4.0, SKY_Y, rot, xw, 0);
    put(sky, D - 0.1, SKY_Y, top, rot, xw, 0);
  }
  c.statics.add(new THREE.Mesh(merged(lo), lower), new THREE.Mesh(merged(up), upper), new THREE.Mesh(merged(rail), c.M.steel), new THREE.Mesh(merged(foot), c.M.steelDark));
  const sm = new THREE.Mesh(merged(sky), new THREE.MeshBasicMaterial({ map: frieze, toneMapped: false }));
  sm.name = 'space:frieze';
  c.kit.root.add(sm);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -5.2], yaw: Math.PI / 2, color: SPACE_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.1], yaw: Math.PI / 2, color: SPACE_COLOR }
    ],
    0.13
  );
  t.name = 'space:entryTags';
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
  const x = -24.2;
  const z = 3.95;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: SPACE_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: SPACE_COLOR,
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
        g.fillStyle = '#0f1020';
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
  // 북쪽 벽: 걸어온 길(첫째 구역) · 남쪽 벽: 나로호, 누리호(셋째 구역 — 나로호에서 누리호까지 전시대 양옆)
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, south: boolean, split: number, ratio: number): void => {
    const z = HALF - OFF - 0.05;
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, south ? z : -z], rotY: south ? Math.PI : 0, width: 3.0, y: 2.75, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.years, SPACE_COLOR === C_COLOR ? 0xa99cff : SPACE_COLOR, -15.4, false, 0.2, 0.68);
  put(T.naro, 0xa99cff, 6.4, true, 0.29, 0.52);
  put(T.nuri, 0xa99cff, 11.1, true, 0.29, 0.68);
}
