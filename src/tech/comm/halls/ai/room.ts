// 인공지능 관 방 꾸밈 — 마디와 이음줄 무늬 천장과 둥근 등(묶음 'ai:ceiling' — 위에서 내려다볼 때 숨긴다), 옅은 보라 판벽과 높은 이음줄 띠,
// 바닥의 길 무늬(A 한 줄 → B 흩어진 점 → C 층층의 이음줄 → D 둥근 이야기 자리), 구역 띠 넷, 매단 구역 표지, 구역 입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 넷, 나가는 패널, 전시 조명.
// 얼굴 달린 로봇이나 빛나는 뇌 꼴은 두지 않는다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, canvasTex, tagSheet, rng, light, dimIf, A_COLOR, B_COLOR, C_COLOR, D_COLOR, AI_COLOR, AI_2 } from './common';
import { TEXT as T } from './data';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, type ZoneKey } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../mergePanels';
import { yearBand } from '../../../shared/yearBand';

const OFF = 0.1;
const HALF = D / 2;
const LOW = 1.0;
/** 이음줄 띠의 아래 끝 높이 */
const LAT_Y = 5.4;
const ZONES: { key: ZoneKey; x0: number; x1: number; color: number }[] = [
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
  // 구역 북쪽 벽 패널(두 전시대 사이)
  for (const [k, x] of [['A', -17.8], ['B', -5.7], ['C', 8.3], ['D', 19.7]] as const) {
    const p = T.walls[k];
    c.kit.panel({ title: p.title, body: p.body, kicker: p.kicker, color: ZONES.find((z) => z.key === k)!.color, pos: [x, -(HALF - OFF - 0.05)], rotY: 0, width: 2.9, y: 2.75, ratio: 0.52 });
  }
  c.kit.panel({ title: T.exit.title, body: T.exit.body, kicker: T.exit.kicker, color: AI_COLOR, pos: [W / 2 - OFF - 0.05, -4.8], rotY: -Math.PI / 2, width: 2.9, y: 2.25, ratio: 0.62 });
  // 구역마다 넓은 전시 조명(북쪽 줄·남쪽 줄) — 전시대마다 따로 두지 않는다
  for (const [x, z] of [
    [-17.8, -6.8],
    [-17.2, 6.8],
    [-5.7, -6.8],
    [-6.0, 7.0],
    [8.3, -6.8],
    [5.0, 6.8],
    [19.7, -6.8],
    [19.0, 6.8]
  ] as const)
    light(c, [x, 5.6, z * 0.3], [x, 0.9, z], { intensity: 165, angle: 0.74, hang: H - 0.1, shadow: x === -6.0 });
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

/** 층층의 마디와 이음줄 무늬. 층마다 n 개, 좌우가 이어진다 */
function netPattern(g: CanvasRenderingContext2D, w: number, h: number, layers: readonly number[], line: string, dot: string, r: number, lw: number): void {
  const at = (l: number, i: number): [number, number] => [((l + 0.5) / layers.length) * w, ((i + 0.5) / layers[l % layers.length]!) * h];
  g.strokeStyle = line;
  g.lineWidth = lw;
  for (let l = -1; l < layers.length; l++) {
    const a = (l + layers.length) % layers.length;
    const b = (l + 1) % layers.length;
    for (let i = 0; i < layers[a]!; i++)
      for (let j = 0; j < layers[b]!; j++) {
        g.beginPath();
        g.moveTo(((l + 0.5) / layers.length) * w, at(a, i)[1]);
        g.lineTo(((l + 1.5) / layers.length) * w, at(b, j)[1]);
        g.stroke();
      }
  }
  g.fillStyle = dot;
  layers.forEach((n, l) => {
    for (let i = 0; i < n; i++) {
      g.beginPath();
      g.arc(...at(l, i), r, 0, 7);
      g.fill();
    }
  });
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'ai:ceiling';
  c.kit.root.add(ceil);
  const tex = canvasTex(1024, 512, (g) => {
    g.fillStyle = c.bright ? '#eceafa' : '#211f3a';
    g.fillRect(0, 0, 1024, 512);
    netPattern(g, 1024, 512, [3, 4, 3, 2], c.bright ? '#c9c4ee' : '#39366a', c.bright ? '#a59ee0' : '#5a54a8', 13, 3);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  ceil.add(new THREE.Mesh(wallPlane(W, D, 13, 6.5).rotateX(Math.PI / 2).translate(0, H - 0.02, 0), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })));
  const beams: THREE.BufferGeometry[] = [];
  for (const z of [-8, 8]) beams.push(bx(W - 0.2, 0.26, 0.24, 0, H - 0.18, z));
  for (let x = -19.5; x <= 19.5; x += 6.5) beams.push(bx(0.2, 0.2, D - 0.2, x, H - 0.14, 0));
  ceil.add(new THREE.Mesh(merged(beams), c.P.get('ai:beam', () => new THREE.MeshStandardMaterial({ color: dimIf(0xb9b4dc, c.bright, 0.45), roughness: 0.6 }))));
  // 둥근 등: 납작한 원판과 테
  const lamps: THREE.BufferGeometry[] = [];
  const rim: THREE.BufferGeometry[] = [];
  for (let x = -22.75; x <= 22.8; x += 6.5)
    for (const z of [-4, 4]) {
      lamps.push(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 32).translate(x, H - 0.17, z));
      rim.push(new THREE.CylinderGeometry(0.7, 0.7, 0.12, 32).translate(x, H - 0.09, z));
    }
  ceil.add(new THREE.Mesh(merged(rim), c.M.frame));
  mergeStatic(ceil);
  collapseStatics(ceil);
  const lm = new THREE.Mesh(merged(lamps), c.P.get('ai:ceilLamp', () => emissive(0xf5f3ff, c.bright ? 1.6 : 2.4)));
  lm.name = 'ai:lamps';
  ceil.add(lm);
  if (!c.bright) {
    for (const x of [-21, -10.5, 0, 10.5, 21]) {
      const p = new THREE.PointLight(0xeae6ff, 120, 0, 1.4);
      p.position.set(x, 5.4, 0);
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
      g.fillStyle = '#1d1b38';
      roundRect(g, 0, y0, 1024, 256, 16);
      g.fill();
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillStyle = '#c3bdff';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f7f6ff';
      let fs = 84;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 112);
    });
  });
  const geos: THREE.BufferGeometry[] = [];
  const frame: THREE.BufferGeometry[] = [];
  const sy = 5.0;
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
  m.name = 'ai:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 34;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(17);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    const area = (x0: number, x1: number, color: number): void => {
      g.fillStyle = css(color);
      g.globalAlpha = b ? 0.13 : 0.1;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 20);
      g.fill();
      g.globalAlpha = b ? 0.75 : 0.5;
      g.strokeStyle = css(color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 16);
      g.stroke();
    };
    area(toX(X_START) + 8, toX(X_A) - 26, AI_COLOR);
    for (const z of ZONES) area(toX(z.x0) + 26, toX(z.x1) - (z.key === 'D' ? 8 : 26), z.color);
    // 가운데 길: 한 줄 → 흩어진 점 → 층층의 이음줄 → 둥근 자리
    const ay0 = toZ(-AISLE);
    const ah = toZ(AISLE) - ay0;
    const mid = toZ(0);
    const ink = b ? '#4a43b0' : '#b9b3ff';
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 1.9);
    g.globalAlpha = b ? 0.85 : 0.5;
    g.fillStyle = b ? css(AI_2) : '#2a2750';
    g.fillRect(ax0, ay0, ax1 - ax0, ah);
    g.globalAlpha = b ? 0.75 : 0.6;
    g.fillStyle = ink;
    g.strokeStyle = ink;
    for (const zz of [-AISLE + 0.06, AISLE - 0.06]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // A: 곧은 줄 하나와 갈림
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(toX(X_A + 1.2), mid);
    g.lineTo(toX(X_B - 0.8), mid);
    g.stroke();
    for (let x = X_A + 2.4; x < X_B - 1; x += 2.2) {
      g.beginPath();
      g.moveTo(toX(x), mid);
      g.lineTo(toX(x + 0.8), mid - 38);
      g.lineTo(toX(x + 1.6), mid - 38);
      g.stroke();
    }
    // B: 흩어진 본보기 점과 가르는 줄
    for (let i = 0; i < 90; i++) {
      const x = X_B + 0.9 + r() * (X_C - X_B - 1.8);
      const z = (r() - 0.5) * (AISLE * 2 - 0.5);
      if (Math.abs(z - (x - (X_B + X_C) / 2) * 0.12) < 0.3) continue;
      g.beginPath();
      g.arc(toX(x), toZ(z), 7, 0, 7);
      g.fill();
    }
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(toX(X_B + 0.9), toZ(-0.86));
    g.lineTo(toX(X_C - 0.9), toZ(0.86));
    g.stroke();
    // C: 층층의 이음줄
    g.save();
    g.beginPath();
    g.rect(toX(X_C + 0.8), ay0 + 8, toX(X_D - 0.8) - toX(X_C + 0.8), ah - 16);
    g.clip();
    g.translate(toX(X_C + 0.8), ay0 + 8);
    netPattern(g, toX(X_D - 0.8) - toX(X_C + 0.8), ah - 16, [4, 5, 5, 3], ink, ink, 9, 2.4);
    g.restore();
    // D: 둥근 이야기 자리
    g.lineWidth = 7;
    const cx = toX((X_D + X_END) / 2 - 0.4);
    for (const q of [22, 44, 66]) {
      g.beginPath();
      g.arc(cx, mid, q, 0, 7);
      g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.arc(cx + Math.cos((i / 8) * 6.283) * 120, mid + Math.sin((i / 8) * 6.283) * 55, 10, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  // 비치는 것 가운데 가장 먼저 그린다 — 나중에 그리면 띠의 글과 바닥에 깔린 빛을 덮어 흐리게 만든다
  m.renderOrder = -1;
  m.name = 'ai:floorTint';
  c.kit.root.add(m);
}

// ───────── 벽 ─────────

function walls(c: Ctx): void {
  const low = canvasTex(256, 256, (g) => {
    g.fillStyle = c.bright ? '#8f89cf' : '#35316a';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = c.bright ? '#7b74c0' : '#2a2758';
    g.fillRect(0, 0, 4, 256);
    g.fillRect(0, 0, 256, 6);
  });
  const panel = canvasTex(256, 256, (g) => {
    g.fillStyle = c.bright ? '#f1f0fa' : '#403e5c';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = c.bright ? '#cfcbe6' : '#2f2d48';
    g.lineWidth = 3;
    g.strokeRect(0, 0, 256, 256);
  });
  const strip = canvasTex(1024, 256, (g) => {
    g.fillStyle = c.bright ? '#e2dff6' : '#221f42';
    g.fillRect(0, 0, 1024, 256);
    netPattern(g, 1024, 256, [3, 4, 4, 3, 2], c.bright ? '#b0a9e4' : '#433e80', c.bright ? '#6a62cc' : '#8a82e8', 11, 2.5);
    g.fillStyle = c.bright ? '#7b74c0' : '#4a4590';
    g.fillRect(0, 0, 1024, 8);
    g.fillRect(0, 248, 1024, 8);
  });
  for (const t of [low, panel, strip]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lower = c.P.get('ai:wainscot', () => new THREE.MeshStandardMaterial({ map: low, roughness: 0.6 }));
  const upper = c.P.get('ai:wallPanel', () => new THREE.MeshStandardMaterial({ map: panel, roughness: 0.75 }));
  const railMat = c.P.get('ai:rail', () => new THREE.MeshStandardMaterial({ color: dimIf(0x9893c4, c.bright), roughness: 0.5, metalness: 0.3 }));
  const lo: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const lat: THREE.BufferGeometry[] = [];
  const top = H - 0.02;
  const put = (list: THREE.BufferGeometry[], len: number, y0: number, y1: number, rot: number, x: number, z: number): void => {
    const [ux, uy] = list === lo ? [1.2, LOW] : list === lat ? [(y1 - y0) * 4, y1 - y0] : [1.3, 1.3];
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
    for (const x of [X_A, X_B, X_C, X_D]) rail.push(bx(0.26, top, 0.18, x, top / 2, s * (HALF - 0.12)));
  }
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    const len = HALF - 2.2;
    for (const s of [-1, 1]) {
      const z = s * (2.2 + len / 2);
      put(lo, len, 0, LOW, rot, xw, z);
      put(up, len, LOW, LAT_Y, rot, xw, z);
      rail.push(bx(0.08, 0.06, len, sx * (W / 2 - 0.08), LOW, z));
    }
    rail.push(bx(0.1, 0.08, D - 0.1, sx * (W / 2 - 0.08), LAT_Y, 0));
    put(up, 4.4, 4.0, LAT_Y, rot, xw, 0);
    put(lat, D - 0.1, LAT_Y, top, rot, xw, 0);
  }
  c.statics.add(new THREE.Mesh(merged(lo), lower), new THREE.Mesh(merged(up), upper), new THREE.Mesh(merged(rail), railMat));
  const sm = new THREE.Mesh(merged(lat), new THREE.MeshBasicMaterial({ map: strip, toneMapped: false }));
  sm.name = 'ai:netStrip';
  c.kit.root.add(sm);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.6, -6.0], yaw: Math.PI / 2, color: AI_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.6, 7.0], yaw: Math.PI / 2, color: AI_COLOR }
    ],
    0.13
  );
  t.name = 'ai:entryTags';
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
  const x = -23.2;
  const z = 4.6;
  stand(c, x, z, 2.6);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: AI_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.5, y: 1.62, ratio: 0.8 });
  c.kit.panel({
    title: T.walk,
    color: AI_COLOR,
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
