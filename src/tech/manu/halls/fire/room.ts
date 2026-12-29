// 돌과 불의 관 방 꾸밈 — 벽 아래는 막돌을 쌓은 담, 위는 고운 흙벽, 벽 높은 곳을 따라 물결치는 네 겹 띠(돌 · 흙 · 청동 · 쇠의 색),
// 나무 보가 걸린 천장과 네모 등판(묶음 'mfire:ceiling' — 위에서 내려다볼 때 숨긴다), 첫째·둘째 구역 사이의 흙벽돌 둥근 문, 매단 구역 표지,
// 다진 흙바닥(구역 색 · 가운데 길 · 쇠 부리는 마당의 돌 테), 구역 띠 넷, 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 길 패널, 전시 조명.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, dimIf, tagSheet, rng, light, emissiveCeil, A_COLOR, B_COLOR, C_COLOR, D_COLOR, FIRE_COLOR, FIRE_2 } from './common';
import { TEXT as T } from './data';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, ARCH_X, ARCH_R, ARCH_Y, YARD_X, YARD_FRONT, YARD_BACK, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';

const OFF = 0.1;
const HALF = D / 2;
const LOW = 1.3;
const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx, nextOpen: boolean): Part {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  for (const z of ZONES) {
    const b = T.bands[z.key];
    // 밝은 바탕에서는 구역 색 글이 옅어 보여 진하게 낮춘다
    const color = c.bright ? new THREE.Color(z.color).multiplyScalar(0.3).getHex() : z.color;
    c.kit.root.add(yearBand({ x: z.x0, length: D - 1.4, width: 1.0, year: b.year, text: b.text, color, bright: c.bright }));
  }
  walls(c);
  strata(c);
  arch(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  const out = nextOpen ? T.exit : T.exitLobby;
  c.kit.panel({ title: out.title, body: out.body, kicker: out.kicker, color: FIRE_COLOR, pos: [W / 2 - OFF - 0.05, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.55 });
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-20.0, -6.8],
    [-9.8, -6.8],
    [-10.6, 6.6],
    [2.0, -6.8],
    [6.0, 6.6],
    [10.6, -6.8],
    [16.6, 6.6],
    [22.8, -6.8]
  ] as const)
    light(c, [x, 5.0, z * 0.32], [x, 0.9, z], { intensity: c.bright ? 85 : 130,angle: x === 6 || x === -9.8 ? 0.8 : 0.7, color: 0xfff0dc, hang: H });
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

// ───────── 천장: 나무 보 + 네모 등판 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'mfire:ceiling';
  c.kit.root.add(ceil);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2).translate(0, H - 0.02, 0), c.P.get('mfire:ceil', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xeadfce : 0x352f29, roughness: 0.95 })));
  const lamps: THREE.BufferGeometry[] = [];
  const beams: THREE.BufferGeometry[] = [];
  for (let x = -25; x <= 25.1; x += 6.25) for (const z of [-7.2, 0, 7.2]) lamps.push(new THREE.PlaneGeometry(2.4, 1.4).rotateX(Math.PI / 2).translate(x, H - 0.05, z));
  // 가로지르는 큰 보와 그 위에 얹힌 긴 서까래 — 등판을 피해 놓는다
  for (let x = -21.875; x <= 22; x += 6.25) beams.push(bx(0.3, 0.36, D - 0.1, x, H - 0.34, 0));
  for (const z of [-9.8, -3.6, 3.6, 9.8]) beams.push(bx(W - 0.1, 0.16, 0.2, 0, H - 0.1, z));
  ceil.add(top, new THREE.Mesh(merged(beams), c.M.wood));
  mergeStatic(ceil);
  collapseStatics(ceil);
  const lm = new THREE.Mesh(merged(lamps), c.P.get('mfire:panelLamp', () => emissiveCeil(c.bright)));
  lm.name = 'mfire:lamps';
  ceil.add(lm);
  if (!c.bright) {
    for (const x of [-24, -14.4, -4.8, 4.8, 14.4, 24]) {
      const p = new THREE.PointLight(0xffdfba, 110, 0, 1.4);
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
      g.fillStyle = '#2e2520';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#ffc9a0';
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
  m.name = 'mfire:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 36;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(41);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 다진 흙바닥: 고르지 않은 얼룩과 잔돌
    g.globalAlpha = b ? 0.75 : 0.35;
    g.fillStyle = '#dccbb2';
    g.fillRect(0, 0, W * PX, D * PX);
    for (let i = 0; i < 900; i++) {
      const v = r() * 26 - 13;
      g.globalAlpha = 0.16;
      g.fillStyle = `rgb(${206 + v},${186 + v},${158 + v})`;
      g.beginPath();
      g.ellipse(r() * W * PX, r() * D * PX, 20 + r() * 60, 12 + r() * 34, r() * 3, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 2600; i++) {
      g.globalAlpha = b ? 0.4 : 0.3;
      g.fillStyle = r() > 0.5 ? '#a8957b' : '#f0e4d0';
      g.beginPath();
      g.arc(r() * W * PX, r() * D * PX, 1 + r() * 2.4, 0, 7);
      g.fill();
    }
    g.fillStyle = css(FIRE_2);
    g.globalAlpha = b ? 0.5 : 0.08;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 20);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 28;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 28);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.13 : 0.09;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 20);
      g.fill();
      g.globalAlpha = b ? 0.7 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 16);
      g.stroke();
    }
    // 가운데 길: 납작한 디딤돌을 깔았다
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    g.globalAlpha = b ? 0.8 : 0.4;
    g.fillStyle = b ? '#efe4d2' : '#5a4f43';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    for (let x = ax0 + 30; x < ax1 - 20; x += 58)
      for (const k of [-1, 0, 1]) {
        const v = r() * 20 - 10;
        g.globalAlpha = b ? 0.75 : 0.5;
        g.fillStyle = b ? `rgb(${201 + v},${192 + v},${178 + v})` : `rgb(${112 + v},${104 + v},${94 + v})`;
        g.beginPath();
        const cx = x + (k ? 0 : 28) + r() * 6;
        const cy = toZ(0) + k * 44 + r() * 6;
        for (let q = 0; q < 8; q++) {
          const a = (q / 8) * Math.PI * 2;
          const rr = 19 + r() * 6;
          if (q) g.lineTo(cx + Math.cos(a) * rr * 1.2, cy + Math.sin(a) * rr);
          else g.moveTo(cx + rr * 1.2, cy);
        }
        g.closePath();
        g.fill();
      }
    g.globalAlpha = b ? 0.85 : 0.6;
    g.fillStyle = css(FIRE_COLOR);
    for (const zz of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 쇠 부리는 마당: 검게 다진 바닥
    g.globalAlpha = b ? 0.75 : 0.6;
    g.fillStyle = '#6c5a4b';
    roundRect(g, toX(YARD_X - YARD_W / 2), toZ(YARD_BACK), YARD_W * PX, toZ(YARD_FRONT) - toZ(YARD_BACK), 26);
    g.fill();
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  // 비치는 것 가운데 가장 먼저 그린다 — 나중에 그리면 연도 띠의 글과 바닥에 깔린 빛을 덮어 흐리게 만든다
  m.renderOrder = -1;
  m.name = 'mfire:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽 ─────────

function walls(c: Ctx): void {
  const k = c.bright ? 1 : 0.5;
  const r = rng(77);
  const masonry = canvasTex(512, 256, (g) => {
    g.fillStyle = `rgb(${96 * k},${82 * k},${68 * k})`;
    g.fillRect(0, 0, 512, 256);
    // 막돌 쌓기: 네 줄, 줄마다 너비가 다른 돌(가로로 이어 붙어도 어긋나지 않게 512 안에서 끝난다)
    for (let row = 0; row < 4; row++) {
      let x = 0;
      while (x < 512) {
        let w = 60 + r() * 70;
        if (512 - x - w < 50) w = 512 - x;
        const v = r() * 34 - 17;
        g.fillStyle = `rgb(${(158 + v) * k},${(148 + v) * k},${(134 + v) * k})`;
        roundRect(g, x + 4, row * 64 + 4, w - 8, 56, 14);
        g.fill();
        g.fillStyle = `rgba(255,255,255,${0.1 * k})`;
        roundRect(g, x + 8, row * 64 + 8, w - 16, 14, 7);
        g.fill();
        x += w;
      }
    }
  });
  const plaster = canvasTex(256, 256, (g) => {
    const s = c.bright ? 1 : 0.26;
    const q = (a: number, b: number, d: number): string => `rgb(${a * s},${b * s},${d * s})`;
    g.fillStyle = q(240, 226, 206);
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 160; i++) {
      const v = r() * 12 - 6;
      g.fillStyle = q(232 + v, 216 + v, 194 + v);
      g.globalAlpha = 0.35;
      g.fillRect(r() * 236, r() * 252, 6 + r() * 16, 1.5);
    }
    g.globalAlpha = 1;
  });
  for (const t of [masonry, plaster]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('mfire:masonry', () => new THREE.MeshStandardMaterial({ map: masonry, roughness: 0.95 }));
  const upper = c.P.get('mfire:plaster', () => new THREE.MeshStandardMaterial({ map: plaster, roughness: 0.95 }));
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    list.push(wallPlane(len, y1 - y0, list === lo ? 2.6 : 2.2, list === lo ? LOW : 2.2).rotateY(rot).translate(x, (y0 + y1) / 2, z));
  };
  const top = H - 0.02;
  const rail: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    put(lo, W - 0.1, 0, LOW, rot, 0, s * (HALF - 0.045));
    put(up, W - 0.1, LOW, top, rot, 0, s * (HALF - 0.045));
    rail.push(bx(W - 0.1, 0.09, 0.1, 0, LOW, s * (HALF - 0.08)));
  }
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    // 문 앞은 비운다
    for (const s of [-1, 1]) {
      const len = HALF - 2.2;
      const z = s * (2.2 + len / 2);
      put(lo, len, 0, LOW, rot, xw, z);
      put(up, len, LOW, top, rot, xw, z);
      rail.push(bx(0.1, 0.09, len, sx * (W / 2 - 0.08), LOW, z));
    }
    put(up, 4.4, 4.0, top, rot, xw, 0);
  }
  c.statics.add(new THREE.Mesh(merged(lo), lower), new THREE.Mesh(merged(up), upper), new THREE.Mesh(merged(rail), c.M.woodDark));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -4.6], yaw: Math.PI / 2, color: FIRE_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.4, 7.2], yaw: Math.PI / 2, color: FIRE_COLOR }
    ],
    0.12
  );
  t.name = 'mfire:entryTags';
  c.kit.root.add(t);
}

/** 벽 높은 곳의 네 겹 물결 띠: 아래부터 돌 · 흙 · 청동 · 쇠 — 꾸밈 */
function strata(c: Ctx): void {
  const cols = [0x9aa3aa, 0xd49a62, 0x5fae9c, 0xc8604a];
  const wave = (x: number, i: number): number => 4.55 + i * 0.3 + Math.sin(x * 0.42 + i * 0.5) * 0.2 + Math.sin(x * 0.19 + 1.3) * 0.16;
  cols.forEach((col, i) => {
    const list: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const pts: THREE.Vector2[] = [];
      const N = 140;
      for (let k = 0; k <= N; k++) {
        const x = -W / 2 + 0.1 + ((W - 0.2) * k) / N;
        pts.push(new THREE.Vector2(x, wave(x, i)));
      }
      for (let k = N; k >= 0; k--) {
        const x = -W / 2 + 0.1 + ((W - 0.2) * k) / N;
        pts.push(new THREE.Vector2(x, wave(x, i) + 0.27));
      }
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.05, bevelEnabled: false });
      if (s > 0) g.rotateY(Math.PI).translate(0, 0, HALF - 0.05);
      else g.translate(0, 0, -HALF + 0.05);
      list.push(g);
    }
    c.statics.add(new THREE.Mesh(merged(list), c.P.get(`mfire:strata${i}`, () => new THREE.MeshStandardMaterial({ color: dimIf(col, c.bright, 0.45), roughness: 0.9 }))));
  });
}

/** 흙벽돌 둥근 문(가마 아궁이 꼴): 벽돌이 서로 기대어 둥글게 이어진다 */
function arch(c: Ctx): void {
  const a: THREE.BufferGeometry[] = [];
  const b: THREE.BufferGeometry[] = [];
  const t = 0.52;
  const n = 17;
  const rm = ARCH_R + t / 2;
  for (let i = 0; i < n; i++) {
    const th = ((i + 0.5) / n) * Math.PI;
    const w = (Math.PI * rm) / n - 0.025;
    const g = new THREE.BoxGeometry(0.62, t, w);
    g.translate(0, rm, 0).rotateX(Math.PI / 2 - th).translate(ARCH_X, ARCH_Y, 0);
    (i % 2 ? a : b).push(g);
  }
  for (const s of [-1, 1]) {
    for (let y = 0, i = 0; y < ARCH_Y - 0.01; y += 0.3, i++) (i % 2 ? a : b).push(bx(0.62, 0.275, t + (i % 2 ? 0.04 : 0), ARCH_X, y + 0.15, s * rm));
    c.kit.collider.addBox(ARCH_X, s * rm, 0.36, 0.32);
  }
  const mat = (name: string, col: number): THREE.Material => c.P.get(name, () => new THREE.MeshStandardMaterial({ color: dimIf(col, c.bright, 0.6), roughness: 0.92 }));
  c.statics.add(new THREE.Mesh(merged(a), mat('mfire:brickA', 0xc07a4a)), new THREE.Mesh(merged(b), mat('mfire:brickB', 0xa9633a)));
}

// ───────── 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.65, 0.08), c.M.woodDark);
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
    const g = T.gates[z.key];
    stand(c, x, 9.3, 2.6);
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x + s * 0.06, 9.3], rotY: (s * Math.PI) / 2, width: 2.5, y: 1.72, ratio: 0.6 });
  }
}

function entrance(c: Ctx): void {
  const x = -25.4;
  const z = 4.0;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: FIRE_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.95 });
  c.kit.panel({
    title: T.walk,
    color: FIRE_COLOR,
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
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, side: -1 | 1, split: number, ratio: number): void => {
    const z = side * (HALF - OFF - 0.05);
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, z], rotY: side > 0 ? Math.PI : 0, width: 3.0, y: 2.65, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.tools, A_COLOR, -19.4, 1, 0.24, 0.62);
  put(T.ways, C_COLOR, -0.6, -1, 0.3, 0.52);
  put(T.korea, D_COLOR, 11.6, 1, 0.4, 0.72);
}
