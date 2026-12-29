// 신호와 글의 관 방 꾸밈(주인): 천장 들보와 등(A 기름등 → B 등잔 → C 낮빛 채광창 → D 등잔), 구역 표지 넷,
// 바닥 구획(구역 색·한지 깔개 통로·관람 방향)과 구역 첫머리 띠 셋·「그래서 → 다음」 화살표, 구역 입구 패널 넷,
// 입구 글·관람 순서 패널, 벽 무늬(글자 없는 그림 — A 해 질 녘 산등성이, B 인쇄소 활자 시렁, C 언덕 위 탑), 벽 패널 넷,
// 시대 소품(북과 나팔 · 장작더미 · 돌담 · 한지 더미와 먹 단지 · 언덕 돌 받침), 나가는 패널.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, canvasTex, tagSheet, A_COLOR, B_COLOR, C_COLOR, D_COLOR, A_LAMP, B_LAMP, C_LAMP, D_LAMP, SG_COLOR, CREAM, FIRE } from './common';
import { TEXT } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_A, X_B, X_C, X_D, X_END, AISLE, GATE } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../mergePanels';
import { yearBand, floorArrow } from '../../../shared/yearBand';

const T = TEXT.hall;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.08;
const X0 = -W / 2;

const ZONES: { x0: number; x1: number; color: number; lamp: number }[] = [
  { x0: X0, x1: X_B, color: A_COLOR, lamp: A_LAMP },
  { x0: X_B, x1: X_C, color: B_COLOR, lamp: B_LAMP },
  { x0: X_C, x1: X_D, color: C_COLOR, lamp: C_LAMP },
  { x0: X_D, x1: X_END, color: D_COLOR, lamp: D_LAMP }
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  gates(c);
  entrance(c);
  murals(c);
  walls(c);
  props(c);
  exit(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'signal:ceiling';
  c.kit.root.add(ceil);
  const beam = c.P.get('sg:beam', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8a6a4c : 0x2a2018, roughness: 0.75 }));
  const paperLamp = c.P.get('sg:paperLamp', () => emissive(0xffd9a0, c.bright ? 1.6 : 2.6));
  const fireLamp = c.P.get('sg:fireLamp', () => emissive(A_LAMP, c.bright ? 2.0 : 3.2));
  const skylight = c.P.get('sg:skylight', () => emissive(C_LAMP, c.bright ? 1.4 : 2.2));
  const y = H - 0.2;
  // 나무 들보(남북으로 가로지름) + 긴 도리 두 줄
  for (let x = X0 + 3; x < X_END; x += 4) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, D - 0.3), beam);
    b.position.set(x, y, 0);
    ceil.add(b);
  }
  for (const z of [-D / 4, D / 4]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.2, 0.2), beam);
    b.position.set(0, y - 0.22, z);
    ceil.add(b);
  }
  for (let x = X0 + 5; x < X_END - 1; x += 4) {
    const zi = ZONES.findIndex((z) => x >= z.x0 && x < z.x1);
    for (const z of [-D / 4, D / 4]) {
      if (zi === 2) {
        // 언덕 위 탑 구역: 천장의 밝은 채광창
        const win = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), skylight);
        win.rotation.x = Math.PI / 2;
        win.position.set(x - 2, y - 0.05, z + (z < 0 ? 2.6 : -2.6));
        ceil.add(win);
        continue;
      }
      // 기름등·등잔: 줄 + 나무 틀 + 한지 갓(빛남)
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.4, 4), c.M.cord);
      cable.position.set(x, y - 0.9, z);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.34), c.M.wood);
      top.position.set(x, y - 1.62, z);
      const shade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.28), zi === 0 ? fireLamp : paperLamp);
      shade.position.set(x, y - 1.84, z);
      const bot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.34), c.M.wood);
      bot.position.set(x, y - 2.05, z);
      ceil.add(cable, top, shade, bot);
    }
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    const add = (col: number, k: number, x: number, z: number): void => {
      const p = new THREE.PointLight(col, k, 0, 1.4);
      p.position.set(x, H - 1.8, z);
      c.kit.root.add(p);
    };
    add(A_LAMP, 56, -16, 0);
    add(B_LAMP, 50, 1, 0);
    add(C_LAMP, 46, 15, 0);
    add(D_LAMP, 34, 24.5, 0);
  }
}

// ───────── 구역 표지(천장에 매단 판, 앞·뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const xs = [(X_A + X_B) / 2 - 2.2, (X_B + X_C) / 2 - 1.5, (X_C + X_D) / 2 - 1.5, (X_D + X_END) / 2 - 0.6];
  const cols = [A_COLOR, B_COLOR, C_COLOR, D_COLOR];
  const n = T.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#1c140e';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 52px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = css(CREAM);
      g.font = `900 76px ${FONT}`;
      g.fillText(z.t, 64, y0 + 118, 920);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'signal:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const top = H - 0.2;
  const sy = 5.3;
  T.zones.forEach((_z, i) => {
    const sx = xs[i]!;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.2, 1.05);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.1, 4.26), c.M.wood);
    back.position.set(sx, sy, 0);
    frame.add(back);
    for (const dz of [-1.8, 1.8]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.55), 4), c.M.cord);
      w.position.set(sx, (top + sy + 0.55) / 2, dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  const signs = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.5 }));
  grp.add(signs);
}

// ───────── 바닥: 구역 색 구획 · 한지 깔개 통로 · 관람 방향 · 구역 첫머리 띠 · 화살표 ─────────

function floor(c: Ctx): void {
  const PX = 24;
  const bandXs = [X_A, X_B, X_C];
  const tint = canvasTex(W * PX, D * PX, (g) => {
    const toX = (x: number): number => (x + W / 2) * PX;
    const toZ = (z: number): number => (z + D / 2) * PX;
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 6;
      const x1 = toX(z.x1) - 6;
      g.fillStyle = css(z.color);
      g.globalAlpha = c.bright ? 0.16 : 0.1;
      roundRect(g, x0, 10, x1 - x0, D * PX - 20, 30);
      g.fill();
      g.globalAlpha = c.bright ? 0.7 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 5;
      roundRect(g, x0 + 10, 20, x1 - x0 - 20, D * PX - 40, 26);
      g.stroke();
    }
    // 가운데 통로: 한지 빛 깔개 + 가장자리 짙은 줄(돗자리 테)
    g.globalAlpha = c.bright ? 0.36 : 0.16;
    g.fillStyle = css(CREAM);
    g.fillRect(toX(X0 + 1.2), toZ(-AISLE + 0.4), toX(X_END - 1.2) - toX(X0 + 1.2), (AISLE - 0.4) * 2 * PX);
    g.globalAlpha = c.bright ? 0.5 : 0.35;
    g.fillStyle = c.bright ? '#6a4a2a' : '#b89a6a';
    g.fillRect(toX(X0 + 1.2), toZ(-AISLE + 0.4) - 4, toX(X_END - 1.2) - toX(X0 + 1.2), 4);
    g.fillRect(toX(X0 + 1.2), toZ(AISLE - 0.4), toX(X_END - 1.2) - toX(X0 + 1.2), 4);
    // 관람 방향 화살표(통로 가장자리 두 줄, 서 → 동)
    g.globalAlpha = c.bright ? 0.55 : 0.45;
    g.fillStyle = c.bright ? '#5a4330' : '#e8d6b4';
    for (const zr of [toZ(-AISLE + 0.75), toZ(AISLE - 0.75)])
      for (let x = X0 + 3; x <= X_END - 3; x += 3) {
        if (bandXs.some((b) => Math.abs(x - b) < 1.3)) continue;
        const cx = toX(x);
        g.beginPath();
        g.moveTo(cx + 16, zr);
        g.lineTo(cx - 10, zr - 13);
        g.lineTo(cx - 10, zr + 13);
        g.closePath();
        g.fill();
      }
    g.globalAlpha = 1;
  });
  tint.anisotropy = 4;
  const tmesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  tmesh.rotation.x = -Math.PI / 2;
  tmesh.position.y = 0.006;
  tmesh.renderOrder = -1;
  tmesh.name = 'signal:floorTint';
  c.kit.root.add(tmesh);

  // 구역 첫머리 띠 셋(방을 가로지름 — 세 구역의 일은 시간이 겹쳐 구역마다 따로)
  const bc = [A_COLOR, B_COLOR, C_COLOR];
  T.bands.forEach((b, i) => {
    const m = yearBand({ x: bandXs[i]!, length: D - 1.4, text: b.text, color: bc[i]!, bright: c.bright, width: 1.0 });
    m.name = 'signal:band';
    c.kit.root.add(m);
  });

  // 「그래서 → 다음」 바닥 화살표: A → B, B → C, C → D, D → 전신관 문
  const arrows: [number, number, number, number, number, string?][] = [
    [X_B - 3.0, 0.9, X_B - 0.8, 0.9, B_COLOR],
    [X_C - 3.0, 0.9, X_C - 0.8, 0.9, C_COLOR],
    [X_D - 3.0, 0.9, X_D - 0.8, 0.9, D_COLOR],
    [X_END - 5.2, 0, X_END - 1.6, 0, SG_COLOR, T.nextArrow]
  ];
  for (const [ax, az, bx2, bz, col, label] of arrows) {
    const a = floorArrow([ax, az], [bx2, bz], { color: col, bright: c.bright, label, width: label ? 0.5 : 0.36 });
    c.kit.root.add(a);
  }
}

// ───────── 구역 입구 패널(서쪽을 봄 — 동쪽으로 걸어오는 사람이 읽음) ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.5, 0.09), c.M.wood);
    post.position.set(x, 1.25, z + (s * w) / 2);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.16), c.M.stone);
    foot.position.set(x, 0.06, z + (s * w) / 2);
    c.statics.add(post, foot);
  }
  c.kit.collider.addBox(x, z, 0.2, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  const xs = [X_A, X_B, X_C, X_D];
  const cols = [A_COLOR, B_COLOR, C_COLOR, D_COLOR];
  T.gates.forEach((g, i) => {
    const x = xs[i]! + GATE.dx;
    const z = GATE.z;
    stand(c, x, z, 2.4);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: cols[i]!, pos: [x - 0.06, z], rotY: -Math.PI / 2, width: 2.3, y: 1.6, ratio: i === 2 ? 0.7 : 0.62 });
  });
}

// ───────── 입구(서쪽 벽, 문 양옆 — 동쪽을 봄) ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  const x = X0 + OFF;
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: SG_COLOR, pos: [x, -4.6], rotY: Math.PI / 2, width: 3.2, y: 1.9, ratio: 0.66 });
  // 관람 순서 지도(구역 넷)
  k.panel({
    title: T.walk,
    body: T.overlap,
    color: SG_COLOR,
    pos: [x, 4.6],
    rotY: Math.PI / 2,
    width: 3.2,
    y: 1.9,
    ratio: 0.56,
    drawAt: 'bottom',
    draw: (g, px, py, pw, ph) => {
      const cols = [A_COLOR, B_COLOR, C_COLOR, D_COLOR];
      const xs = [X_A, X_B, X_C, X_D, X_END];
      const toX = (v: number): number => px + ((v - X_A) / (X_END - X_A)) * pw;
      for (let i = 0; i < 4; i++) {
        g.fillStyle = css(cols[i]!);
        g.globalAlpha = 0.9;
        roundRect(g, toX(xs[i]!) + 3, py + 8, toX(xs[i + 1]!) - toX(xs[i]!) - 6, ph - 16, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#1a120c';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        const mw = toX(xs[i + 1]!) - toX(xs[i]!) - 14;
        g.font = `900 26px ${FONT}`;
        g.fillText(T.zones[i]!.t, cx, py + ph / 2 - 16, mw);
        g.font = `700 20px ${FONT}`;
        g.fillText(T.zones[i]!.k, cx, py + ph / 2 + 18, mw);
      }
    }
  });
}

// ───────── 벽 무늬(글자 없는 그림 — 한 장의 아틀라스, 그리기 호출 1) ─────────

/** 해 질 녘 산등성이(구역 A) */
function drawRidge(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, bright: boolean): void {
  const sky = g.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, bright ? '#e9b98a' : '#3a2440');
  sky.addColorStop(0.55, bright ? '#f2c890' : '#a8542e');
  sky.addColorStop(1, bright ? '#f7dcb0' : '#e08a3a');
  g.fillStyle = sky;
  g.fillRect(x, y, w, h);
  // 해(지는 해)
  g.fillStyle = bright ? 'rgba(255,240,200,0.85)' : 'rgba(255,200,120,0.85)';
  g.beginPath();
  g.arc(x + w * (0.3 + 0.4 * ((seed * 7) % 1)), y + h * 0.62, h * 0.12, 0, Math.PI * 2);
  g.fill();
  // 겹친 산 윤곽 셋(먼 산은 엷게)
  const layers = bright ? ['#b08870', '#8a6a58', '#5e4a40'] : ['#5a3a3a', '#3a2830', '#1e1820'];
  let s = seed;
  const rnd = (): number => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const peaks: [number, number][] = [];
  layers.forEach((col, li) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x, y + h);
    const base = y + h * (0.55 + li * 0.13);
    const amp = h * (0.22 - li * 0.04);
    let px = x;
    while (px <= x + w + 40) {
      const py = base - amp * (0.4 + 0.6 * rnd());
      g.lineTo(px, py);
      if (li === 1) peaks.push([px, py]);
      px += 60 + rnd() * 90;
      g.lineTo(px, base - amp * 0.2 * rnd());
      px += 40 + rnd() * 70;
    }
    g.lineTo(x + w, y + h);
    g.closePath();
    g.fill();
  });
  // 산꼭대기의 작은 불빛(봉수) 몇 곳 — 그림일 뿐, 글자 없음
  g.fillStyle = bright ? 'rgba(255,140,40,0.9)' : 'rgba(255,170,70,0.95)';
  peaks
    .filter((_p, i) => i % 3 === 1)
    .forEach(([px, py]) => {
      g.beginPath();
      g.arc(px, py - 6, 5, 0, Math.PI * 2);
      g.fill();
    });
}

/** 인쇄소 활자 시렁(구역 B) — 칸칸이 나뉜 나무 시렁과 한지 묶음 */
function drawShelf(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, bright: boolean): void {
  g.fillStyle = bright ? '#c8a47a' : '#3a2418';
  g.fillRect(x, y, w, h);
  const cell = h / 6;
  for (let r = 0; r < 6; r++)
    for (let i = 0; i < Math.floor(w / cell); i++) {
      const cx = x + i * cell;
      const cy = y + r * cell;
      g.fillStyle = bright ? '#8a6040' : '#20140c';
      g.fillRect(cx + 4, cy + 4, cell - 8, cell - 8);
      // 칸 속 작은 활자 머리(점) 또는 한지 묶음
      if ((i + r) % 5 === 0) {
        g.fillStyle = bright ? '#f2e8d2' : '#cfc2a4';
        g.fillRect(cx + 10, cy + cell * 0.45, cell - 20, cell * 0.4);
      } else {
        g.fillStyle = bright ? '#5a4a3a' : '#7a6a58';
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) g.fillRect(cx + 12 + a * (cell - 24) / 3, cy + 12 + b * (cell - 24) / 3, (cell - 24) / 4, (cell - 24) / 4);
      }
    }
}

/** 언덕 위 탑(구역 C) — 낮 하늘, 겹친 언덕, 언덕마다 탑 윤곽 */
function drawHills(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, bright: boolean): void {
  const sky = g.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, bright ? '#b9d4e6' : '#24384a');
  sky.addColorStop(1, bright ? '#e8f0f2' : '#5a7488');
  g.fillStyle = sky;
  g.fillRect(x, y, w, h);
  const layers = bright ? ['#9fb48a', '#7f9a6a', '#5e7a4c'] : ['#3a4a3a', '#2a3a2c', '#1a261c'];
  let s = seed;
  const rnd = (): number => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  layers.forEach((col, li) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x, y + h);
    const base = y + h * (0.6 + li * 0.12);
    const tops: number[] = [];
    for (let px = x; px <= x + w; px += 8) {
      const py = base - h * 0.12 * Math.sin((px - x) / (110 + li * 30) + seed + li) - h * 0.05 * rnd();
      g.lineTo(px, py);
      tops.push(py);
    }
    g.lineTo(x + w, y + h);
    g.closePath();
    g.fill();
    if (li === 1) {
      // 탑 윤곽(나무 몸통 + 꼭대기 가로 막대와 작은 팔 둘)
      g.fillStyle = bright ? '#3e3a34' : '#0e1216';
      g.strokeStyle = g.fillStyle;
      g.lineWidth = 3;
      for (let k = 1; k < 6; k++) {
        const tx = x + (w * k) / 6;
        const ty = tops[Math.round((tx - x) / 8)] ?? base;
        g.fillRect(tx - 5, ty - 46, 10, 46);
        g.beginPath();
        g.moveTo(tx - 22, ty - 52);
        g.lineTo(tx + 22, ty - 52);
        g.moveTo(tx - 22, ty - 52);
        g.lineTo(tx - 22, ty - 66);
        g.moveTo(tx + 22, ty - 52);
        g.lineTo(tx + 22, ty - 38);
        g.stroke();
      }
    }
  });
}

function murals(c: Ctx): void {
  // 아틀라스 4096 × 2048: 줄 넷(A 북 · A 남 · B 북남 같이 · C 북 · C 남은 C 북을 뒤집어 씀) — 각 줄 512 px
  const ROWS = 4;
  const tex = canvasTex(4096, 512 * ROWS, (g) => {
    drawRidge(g, 0, 0, 4096, 512, 17, c.bright);
    drawRidge(g, 0, 512, 4096, 512, 41, c.bright);
    drawShelf(g, 0, 1024, 4096, 512, c.bright);
    drawHills(g, 0, 1536, 4096, 512, 3, c.bright);
  });
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: c.bright ? 0.25 : 0.42, roughness: 0.9 });
  mat.name = 'sg:mural';
  const geos: THREE.BufferGeometry[] = [];
  const strip = (row: number, x0: number, x1: number, wall: 'n' | 's', y0: number, y1: number, u0 = 0, u1 = 1): void => {
    const w = x1 - x0;
    const h = y1 - y0;
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) {
      uv.setX(k, u0 + uv.getX(k) * (u1 - u0));
      uv.setY(k, (ROWS - 1 - row + uv.getY(k)) / ROWS);
    }
    if (wall === 's') geo.rotateY(Math.PI);
    geo.translate((x0 + x1) / 2, (y0 + y1) / 2, wall === 'n' ? -D / 2 + 0.03 : D / 2 - 0.03);
    geos.push(geo);
  };
  // A: 북·남 벽 높은 곳(패널 위) 해 질 녘 산 — 벽 패널(y 1.4~3.2)을 가리지 않게 y 3.4 ~ 5.2
  strip(0, X_A + 0.2, X_B - 0.2, 'n', 3.35, 5.25);
  strip(1, X_A + 0.2, X_B - 0.2, 's', 3.35, 5.25);
  // B: 인쇄소 시렁(북·남, 아래쪽은 소품이 놓이므로 y 2.6 ~ 5.0)
  strip(2, X_B + 0.2, X_C - 0.2, 'n', 3.2, 5.1, 0, 0.8);
  strip(2, X_B + 0.2, X_C - 0.2, 's', 3.2, 5.1, 0.2, 1);
  // C: 언덕 위 탑
  strip(3, X_C + 0.2, X_D - 0.2, 'n', 3.0, 5.2);
  strip(3, X_C + 0.2, X_D - 0.2, 's', 3.0, 5.2, 1, 0);
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, mat);
  m.name = 'signal:murals';
  m.userData.noAO = true;
  c.kit.root.add(m);
}

// ───────── 벽 패널 넷 ─────────

function walls(c: Ctx): void {
  const k = c.kit;
  const Wl = T.walls;
  const zn = -D / 2 + OFF;
  const zs = D / 2 - OFF;
  k.panel({ title: Wl.fireDay.title, body: Wl.fireDay.body, kicker: Wl.fireDay.kicker, color: A_COLOR, pos: [-17.0, zn], rotY: 0, width: 2.6, y: 2.2, ratio: 0.5 });
  k.panel({ title: Wl.fireRun.title, body: Wl.fireRun.body, kicker: Wl.fireRun.kicker, color: A_COLOR, pos: [-12.4, zs], rotY: Math.PI, width: 2.6, y: 2.2, ratio: 0.46 });
  k.panel({ title: Wl.printShop.title, body: Wl.printShop.body, kicker: Wl.printShop.kicker, color: B_COLOR, pos: [0.4, zn], rotY: 0, width: 2.6, y: 2.0, ratio: 0.5 });
  k.panel({ title: Wl.hillTower.title, body: Wl.hillTower.body, kicker: Wl.hillTower.kicker, color: C_COLOR, pos: [15.0, zn], rotY: 0, width: 2.6, y: 2.0, ratio: 0.5 });
}

// ───────── 시대 소품(움직이지 않음, 모두 정적 묶음) ─────────

function props(c: Ctx): void {
  const S = c.statics;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    S.add(m);
    return m;
  };
  const zn = -D / 2;
  const zs = D / 2;
  const M = c.M;

  // ── 들어가는 곳 북쪽: 북과 나팔(소리로 알리기) ──
  {
    const bx = -26.5;
    const bz = zn + 1.6;
    // 북: 나무 틀 위에 가로로 걸친 통(나무 몸통 + 가죽 두 면 + 쇠 못 테)
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.07, 1.05, 0.07), M.wood, bx + s * 0.42, 0.52, bz, 0, 0, s * 0.12);
    add(new THREE.BoxGeometry(0.95, 0.06, 0.08), M.wood, bx, 0.12, bz);
    const drumBody = add(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 28), c.P.get('sg:drumRed', () => new THREE.MeshStandardMaterial({ color: 0x8a2e22, roughness: 0.6 })), bx, 0.98, bz, 0, 0, Math.PI / 2);
    void drumBody;
    for (const s of [-1, 1]) {
      add(new THREE.CircleGeometry(0.33, 28), c.P.get('sg:hide', () => new THREE.MeshStandardMaterial({ color: 0xe0cfa8, roughness: 0.8, side: THREE.DoubleSide })), bx + s * 0.252, 0.98, bz, (s * Math.PI) / 2);
      add(new THREE.TorusGeometry(0.335, 0.012, 6, 32), M.iron, bx + s * 0.25, 0.98, bz, Math.PI / 2);
    }
    // 북채 둘
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.015, 0.02, 0.45, 8), M.woodLight, bx + 0.55, 0.42, bz + s * 0.12, 0, 0, 0.5);
    // 나팔(긴 쇠 나팔): 나무 걸이에 비스듬히
    const hx = bx + 1.25;
    add(new THREE.BoxGeometry(0.06, 1.3, 0.06), M.wood, hx, 0.65, bz);
    add(new THREE.BoxGeometry(0.5, 0.05, 0.06), M.wood, hx, 1.28, bz);
    const horn = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.0, 10), M.brass);
    tube.position.y = 0.5;
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.02, 0.28, 18, 1, true), M.brass);
    bell.position.y = 1.12;
    horn.add(tube, bell);
    horn.position.set(hx + 0.05, 0.35, bz + 0.1);
    horn.rotation.z = -0.35;
    S.add(horn);
    c.kit.collider.addBox(bx + 0.6, bz, 1.0, 0.45);
    // 이름표 둘(받침 앞에 세움)
    const tags = tagSheet(
      [
        { text: TEXT.sound.tags.drum, pos: [bx, 1.5, bz + 0.3], color: A_COLOR },
        { text: TEXT.sound.tags.horn, pos: [hx + 0.2, 1.65, bz + 0.3], color: A_COLOR }
      ],
      0.08
    );
    tags.name = 'signal:soundTags';
    c.kit.root.add(tags);
    c.kit.panel({ title: TEXT.sound.title, body: TEXT.sound.body, kicker: TEXT.sound.kicker, color: A_COLOR, pos: [bx + 0.5, zn + OFF], rotY: 0, width: 2.2, y: 2.35, ratio: 0.56 });
  }

  // ── 구역 A: 남·북 벽 아래 돌담(낮게 쌓은 돌)과 장작더미 ──
  const stoneRow = (x0: number, x1: number, z: number): void => {
    let i = 0;
    for (let x = x0; x < x1; x += 0.5) {
      const h = 0.22 + ((i * 37) % 7) * 0.02;
      add(new THREE.BoxGeometry(0.48, h, 0.34), i % 2 ? M.stone : M.stoneDark, x + 0.24, h / 2, z);
      add(new THREE.BoxGeometry(0.4, 0.18, 0.3), M.stone, x + 0.5, h + 0.09, z, 0.08 * ((i % 3) - 1));
      i++;
    }
  };
  stoneRow(X_A + 0.8, -19.2, zn + 0.3);
  stoneRow(-14.6, X_B - 0.8, zn + 0.3);
  stoneRow(X_A + 0.8, -19.6, zs - 0.3);
  stoneRow(-13.6, X_B - 0.8, zs - 0.3);
  // 장작더미(통나무 쌓기) — 봉수대 곁
  for (const [wx, wz] of [
    [-24.0, zs - 0.75],
    [-14.4, zn + 0.75]
  ] as const) {
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 4 - r; i++) add(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 8), M.woodLight, wx, 0.08 + r * 0.13, wz - 0.22 + i * 0.15 + r * 0.075, 0, Math.PI / 2, 0);
    c.kit.collider.addBox(wx, wz, 0.5, 0.35);
  }

  // ── 구역 B: 벽 아래 낮은 나무 시렁(한지 더미 · 먹 단지 · 책 묶음) ──
  const shelfAt = (x: number, z: number, face: 1 | -1): void => {
    add(new THREE.BoxGeometry(2.4, 0.9, 0.42), M.wood, x, 0.45, z);
    add(new THREE.BoxGeometry(2.44, 0.04, 0.46), M.woodLight, x, 0.92, z);
    for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.36, 0.05 + (i % 3) * 0.03, 0.28), M.hanji, x - 0.9 + i * 0.44, 0.97 + (i % 3) * 0.015, z - face * 0.02, 0.1 * ((i % 2) * 2 - 1));
    add(new THREE.CylinderGeometry(0.09, 0.11, 0.2, 14), M.sumi, x + 1.0, 1.04, z + face * 0.05);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12), M.roof, x - 1.05, 0.97, z + face * 0.06);
    c.kit.collider.addBox(x, z, 1.25, 0.3);
  };
  shelfAt(-3.6, zn + 0.3, 1);
  shelfAt(5.4, zn + 0.3, 1);
  shelfAt(-1.8, zs - 0.3, -1);
  shelfAt(4.0, zs - 0.3, -1);

  // ── 구역 C: 언덕 돌 받침(풀 덮인 낮은 둔덕) — 벽 아래 ──
  for (const [hx, hz] of [
    [10.4, zs - 0.42],
    [19.4, zs - 0.42],
    [13.8, zn + 0.42]
  ] as const) {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1.0, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.grass);
    mound.scale.set(1.1, 0.32, 0.4);
    mound.position.set(hx, 0, hz);
    S.add(mound);
    add(new THREE.BoxGeometry(0.3, 0.16, 0.22), M.stone, hx - 0.5, 0.22, hz);
    add(new THREE.BoxGeometry(0.24, 0.12, 0.2), M.stoneDark, hx + 0.4, 0.18, hz);
    c.kit.collider.addBox(hx, hz, 1.1, 0.42);
  }

  // ── 구역 D: 견줌 탁자 곁의 등잔 두 개(놋쇠 받침 + 한지 갓) ──
  const lampGlow = c.P.get('sg:standLamp', () => emissive(D_LAMP, c.bright ? 1.4 : 2.4));
  for (const [lx, lz] of [
    [22.2, zn + 0.6],
    [26.6, zs - 0.6]
  ] as const) {
    add(new THREE.CylinderGeometry(0.16, 0.2, 0.05, 16), M.brass, lx, 0.025, lz);
    add(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 8), M.brass, lx, 0.62, lz);
    add(new THREE.BoxGeometry(0.3, 0.36, 0.3), lampGlow, lx, 1.38, lz);
    add(new THREE.BoxGeometry(0.34, 0.03, 0.34), M.wood, lx, 1.58, lz);
    c.kit.collider.addCircle(lx, lz, 0.3);
  }
  // 불빛 색 확인(FIRE) — 들어가는 곳 바닥의 작은 화로 하나(빛남)
  const brazier = c.P.get('sg:brazierCoal', () => emissive(FIRE, c.bright ? 1.2 : 2.2));
  add(new THREE.CylinderGeometry(0.32, 0.24, 0.32, 16), M.iron, -26.6, 0.16, zs - 1.4);
  add(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 16), brazier, -26.6, 0.31, zs - 1.4);
  c.kit.collider.addCircle(-26.6, zs - 1.4, 0.4);
}

// ───────── 나가는 패널(동쪽 벽, 서쪽을 봄) ─────────

function exit(c: Ctx): void {
  const E = T.exit;
  c.kit.panel({ title: E.title, body: E.body, kicker: E.kicker, color: SG_COLOR, pos: [W / 2 - OFF, -4.8], rotY: -Math.PI / 2, width: 3.2, y: 1.95, ratio: 0.66 });
}
