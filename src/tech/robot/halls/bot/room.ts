// 로봇의 관 방 꾸밈 — 밝은 로봇 작업실: 아래는 짙은 회남색 판, 위는 옅은 크림 판 벽, 벽 높은 곳을 따라 이어지는 큰 「관절과 막대」 무늬(로봇 팔의 뼈대 꼴),
// 평평한 천장에 네모 등판과 전선 통로(묶음 'bot:ceiling' — 위에서 내려다볼 때 숨긴다), 첫째·둘째 구역 경계의 주황 문틀, 매단 구역 표지,
// 고무 바닥(구역 색 · 가운데 길 · 작업 구역 줄무늬 · 팔 마당), 구역 띠 넷, 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 길 패널, 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, dimIf, tagSheet, rng, light, emissiveCeil, A_COLOR, B_COLOR, C_COLOR, D_COLOR, BOT_COLOR, BOT_2 } from './common';
import { TEXT as T } from './data';
import { drawLoop } from './kit';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, PORTAL_X, PORTAL_IN, YARD_X, YARD_FRONT, YARD_BACK, YARD_W, DOOR_LOBBY_Z } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';

const OFF = 0.1;
const HALF = D / 2;
const LOW = 1.15;
/** 북쪽 벽 패널 x — 움직이는 차례 · 갈래 · 우리나라 */
const PANEL_X = [-12.0, 5.0, 15.0];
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
    c.kit.root.add(yearBand({ x: z.x0, length: z.x0 === PORTAL_X ? PORTAL_IN * 2 - 0.4 : D - 1.4, width: 1.0, year: b.year, text: b.text, color: z.color, bright: c.bright }));
  }
  walls(c);
  joints(c);
  portal(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  c.kit.panel({ title: T.exit.title, body: T.exit.body, kicker: T.exit.kicker, color: BOT_COLOR, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.5 });
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-14.6, -6.8],
    [-14.6, 6.6],
    [-3.0, 6.6],
    [8.3, -6.8],
    [8.8, 6.6],
    [18.4, -6.8],
    [18.8, 6.6]
  ] as const)
    light(c, [x, 5.0, z * 0.32], [x, 0.9, z], { intensity: 140, angle: Math.abs(x) === 3 ? 0.78 : 0.68, color: 0xfff6ea, hang: H });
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

// ───────── 천장: 네모 등판 + 전선 통로 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'bot:ceiling';
  c.kit.root.add(ceil);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2).translate(0, H - 0.02, 0), c.P.get('bot:ceil', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xe9e4dc : 0x33353a, roughness: 0.95 })));
  const lamps: THREE.BufferGeometry[] = [];
  const rim: THREE.BufferGeometry[] = [];
  const tray: THREE.BufferGeometry[] = [];
  for (let x = -21; x <= 21; x += 6)
    for (const z of [-7.2, 0, 7.2]) {
      lamps.push(new THREE.PlaneGeometry(2.6, 1.5).rotateX(Math.PI / 2).translate(x, H - 0.09, z));
      for (const s of [-1, 1]) rim.push(bx(2.76, 0.1, 0.08, x, H - 0.07, z + s * 0.79), bx(0.08, 0.1, 1.5, x + s * 1.34, H - 0.07, z));
    }
  // 가운데 길 양옆을 따라가는 전선 통로(ㄷ 자 홈)와 걸개
  for (const z of [-3.6, 3.6]) {
    tray.push(bx(W - 0.1, 0.03, 0.42, 0, 5.75, z), bx(W - 0.1, 0.12, 0.03, 0, 5.81, z - 0.2), bx(W - 0.1, 0.12, 0.03, 0, 5.81, z + 0.2));
    for (let x = -21; x <= 21; x += 3) for (const s of [-1, 1]) tray.push(bx(0.025, H - 5.8, 0.025, x, (H + 5.8) / 2, z + s * 0.2));
  }
  ceil.add(top, new THREE.Mesh(merged(rim), c.M.steel), new THREE.Mesh(merged(tray), c.M.navy));
  mergeStatic(ceil);
  collapseStatics(ceil);
  const lm = new THREE.Mesh(merged(lamps), c.P.get('bot:panelLamp', () => emissiveCeil(c.bright)));
  lm.name = 'bot:lamps';
  ceil.add(lm);
  if (!c.bright) {
    for (const x of [-21, -13, -4, 5, 14, 22]) {
      const p = new THREE.PointLight(0xffe9d0, 100, 0, 1.4);
      p.position.set(x, 4.7, 0);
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
      g.fillStyle = '#2b2622';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#ffd3a8';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#fdf6ef';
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
  c.statics.add(new THREE.Mesh(merged(frame), c.M.steelDark));
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.name = 'bot:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(57);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 고무 바닥판: 한 장 1 m, 짜 맞춘 이음
    for (let z = 0; z < D; z++)
      for (let x = 0; x < W; x++) {
        const v = (r() - 0.5) * 10;
        g.globalAlpha = b ? 0.7 : 0.35;
        g.fillStyle = `rgb(${222 + v},${216 + v},${207 + v})`;
        g.fillRect(x * PX, z * PX, PX, PX);
        g.globalAlpha = b ? 0.35 : 0.3;
        g.strokeStyle = '#9b9186';
        g.lineWidth = 1.2;
        g.strokeRect(x * PX, z * PX, PX, PX);
      }
    g.fillStyle = css(BOT_2);
    g.globalAlpha = b ? 0.5 : 0.08;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 20);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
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
    // 가운데 길: 밝은 바닥 + 관절(둥근 점)과 막대(굵은 선)로 이어진 길 표시
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    g.globalAlpha = b ? 0.85 : 0.4;
    g.fillStyle = b ? '#f8f3ec' : '#5c564f';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.9 : 0.65;
    g.fillStyle = css(BOT_COLOR);
    for (const zz of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    const pts: [number, number][] = [];
    for (let x = X_A + 2.2, k = 0; x < X_END - 2.4; x += 2.6, k++) pts.push([toX(x), toZ(k % 2 ? 0.45 : -0.45)]);
    g.globalAlpha = b ? 0.5 : 0.45;
    g.strokeStyle = b ? '#c9b8a6' : '#8a7a69';
    g.lineWidth = 9;
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    g.stroke();
    g.globalAlpha = b ? 0.8 : 0.6;
    for (const [x, z] of pts) {
      g.fillStyle = b ? '#c9b8a6' : '#8a7a69';
      g.beginPath();
      g.arc(x, z, 12, 0, 7);
      g.fill();
      g.fillStyle = css(BOT_COLOR);
      g.beginPath();
      g.arc(x, z, 5, 0, 7);
      g.fill();
    }
    // 팔 마당: 비스듬한 줄무늬 테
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
    g.strokeStyle = '#3a3630';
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
  m.name = 'bot:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽 ─────────

function walls(c: Ctx): void {
  const k = c.bright ? 1 : 0.6;
  const col = (r: number, g: number, b: number): string => `rgb(${r * k},${g * k},${b * k})`;
  const plate = canvasTex(256, 256, (g) => {
    g.fillStyle = col(58, 66, 80);
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = col(74, 84, 100);
    roundRect(g, 8, 8, 240, 240, 18);
    g.fill();
    g.fillStyle = col(224, 112, 42);
    g.fillRect(8, 40, 240, 12);
    g.fillStyle = col(120, 132, 150);
    for (const [x, y] of [[26, 26], [230, 26], [26, 230], [230, 230]] as const) {
      g.beginPath();
      g.arc(x, y, 6, 0, 7);
      g.fill();
    }
  });
  const panel = canvasTex(256, 256, (g) => {
    const s = c.bright ? 1 : 0.27;
    const q = (r: number, gg: number, b: number): string => `rgb(${r * s},${gg * s},${b * s * (c.bright ? 1 : 1.1)})`;
    g.fillStyle = q(240, 234, 225);
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = q(212, 203, 190);
    g.lineWidth = 4;
    g.strokeRect(0, 0, 256, 256);
  });
  for (const t of [plate, panel]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('bot:wainscot', () => new THREE.MeshStandardMaterial({ map: plate, roughness: 0.6, metalness: 0.1 }));
  const upper = c.P.get('bot:wallPanel', () => new THREE.MeshStandardMaterial({ map: panel, roughness: 0.9 }));
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    list.push(wallPlane(len, y1 - y0, list === lo ? 1.2 : 2.2, list === lo ? LOW : 1.35).rotateY(rot).translate(x, (y0 + y1) / 2, z));
  };
  const top = H - 0.02;
  const rail: THREE.BufferGeometry[] = [];
  const foot: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    put(lo, W - 0.1, 0, LOW, rot, 0, s * (HALF - 0.045));
    put(up, W - 0.1, LOW, top, rot, 0, s * (HALF - 0.045));
    rail.push(bx(W - 0.1, 0.07, 0.08, 0, LOW, s * (HALF - 0.07)));
    foot.push(bx(W - 0.1, 0.16, 0.06, 0, 0.08, s * (HALF - 0.06)));
  }
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    // 문 앞은 비운다(서쪽은 문이 둘)
    const holes = sx < 0 ? [DOOR_LOBBY_Z, 0] : [0];
    let z0 = -HALF;
    for (const h of [...holes, HALF + 2.2]) {
      const z1 = h - 2.2;
      const len = z1 - z0;
      if (len > 0.05) {
        put(lo, len, 0, LOW, rot, xw, (z0 + z1) / 2);
        put(up, len, LOW, top, rot, xw, (z0 + z1) / 2);
        rail.push(bx(0.08, 0.07, len, sx * (W / 2 - 0.07), LOW, (z0 + z1) / 2));
      }
      if (h < HALF) put(up, 4.4, 4.0, top, rot, xw, h);
      z0 = h + 2.2;
    }
  }
  c.statics.add(new THREE.Mesh(merged(lo), lower), new THREE.Mesh(merged(up), upper), new THREE.Mesh(merged(rail), c.M.steel), new THREE.Mesh(merged(foot), c.M.steelDark));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -3.45], yaw: Math.PI / 2, color: BOT_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.1], yaw: Math.PI / 2, color: BOT_COLOR }
    ],
    0.12
  );
  t.name = 'bot:entryTags';
  c.kit.root.add(t);
}

/** 벽 높은 곳의 관절과 막대 무늬 — 꾸밈, 멈춰 있음 */
function joints(c: Ctx): void {
  const bars: THREE.BufferGeometry[] = [];
  const caps: THREE.BufferGeometry[] = [];
  const pins: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const z = s * (HALF - 0.12);
    const pts: [number, number][] = [];
    const ys = s < 0 ? [4.55, 5.55, 4.75, 5.35] : [5.45, 4.6, 5.6, 4.8];
    for (let x = -22.6, i = 0; x <= 22.7; x += 2.26, i++) pts.push([x, ys[i % 4]!]);
    pts.forEach(([x, y], i) => {
      caps.push(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 32).rotateX(Math.PI / 2).translate(x, y, z - s * 0.03));
      pins.push(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 24).rotateX(Math.PI / 2).translate(x, y, z - s * 0.105));
      const q = pts[i + 1];
      if (!q) return;
      const L = Math.hypot(q[0] - x, q[1] - y);
      bars.push(new THREE.BoxGeometry(L, 0.24, 0.07).rotateZ(Math.atan2(q[1] - y, q[0] - x)).translate((x + q[0]) / 2, (y + q[1]) / 2, z));
    });
  }
  const bar = c.P.get('bot:mural', () => new THREE.MeshStandardMaterial({ color: dimIf(0xf0b98c, c.bright, 0.5), roughness: 0.7 }));
  c.statics.add(new THREE.Mesh(merged(bars), bar), new THREE.Mesh(merged(caps), c.M.navy), new THREE.Mesh(merged(pins), c.M.orange));
}

/** 주황 문틀: 네모 기둥 둘 + 굵은 보(위에서 짐을 옮기는 틀 꼴) */
function portal(c: Ctx): void {
  const g: THREE.BufferGeometry[] = [];
  const foot: THREE.BufferGeometry[] = [];
  const h = 4.55;
  for (const s of [-1, 1]) {
    const z = s * (PORTAL_IN + 0.3);
    g.push(bx(0.42, h, 0.42, PORTAL_X, h / 2, z));
    for (let y = 0.6; y < h - 0.4; y += 0.7) for (const d of [-1, 1]) foot.push(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 20).rotateZ(Math.PI / 2).translate(PORTAL_X + d * 0.215, y, z));
    foot.push(bx(0.66, 0.1, 0.66, PORTAL_X, 0.05, z), bx(0.5, 0.34, 0.5, PORTAL_X, h + 0.02, z));
    c.kit.collider.addBox(PORTAL_X, z, 0.33, 0.33);
  }
  const span = PORTAL_IN * 2 + 1.0;
  g.push(bx(0.34, 0.36, span, PORTAL_X, h + 0.34, 0));
  foot.push(bx(0.1, 0.05, span, PORTAL_X, h + 0.14, 0), bx(0.44, 0.3, 0.7, PORTAL_X, h + 0.3, 3.4), bx(0.2, 0.34, 0.3, PORTAL_X, h, 3.4));
  c.statics.add(new THREE.Mesh(merged(g), c.M.orange), new THREE.Mesh(merged(foot), c.M.steelDark));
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
    // 문틀이 있는 경계에서는 문틀 기둥(|z| 8.8~9.4)에 가리지 않게 문틀 안쪽으로 들인다
    const gz = z.x0 === PORTAL_X ? 7.2 : 9.3;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.6);
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x + s * 0.06, gz], rotY: (s * Math.PI) / 2, width: 2.5, y: 1.72, ratio: 0.6 });
  }
}

function entrance(c: Ctx): void {
  const x = -21.4;
  const z = 3.95;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: BOT_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: BOT_COLOR,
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
        g.fillStyle = '#16110c';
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
      g.fillStyle = '#fbf3ea';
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
  const nz = -HALF + OFF + 0.05;
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, split: number, ratio: number): void => {
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, nz], rotY: 0, width: 3.0, y: 2.6, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  c.kit.panel({
    title: T.loop.title,
    kicker: T.loop.kicker,
    body: T.loop.body,
    color: A_COLOR,
    pos: [PANEL_X[0]!, nz],
    rotY: 0,
    width: 3.0,
    y: 3.0, // 앞에 선 사진 액자에 「피드백」 칸이 가리지 않는 높이
    ratio: 0.8,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const w = Math.min(gw, gh * 2.4);
      drawLoop(g, gx + (gw - w) / 2, gy, w, gh, T.loopNames);
    }
  });
  put(T.kinds, C_COLOR, PANEL_X[1]!, 0.36, 0.62);
  put(T.korea, D_COLOR, PANEL_X[2]!, 0.24, 0.72);
}
