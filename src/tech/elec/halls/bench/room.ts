// 회로 작업대의 관 방 꾸밈: 옅은 보랏빛 벽 + 아랫벽의 브레드보드 무늬(다섯 구멍 묶음과 빨강·파랑 전원 줄), 작업대 위의 긴 등(묶음 'bench:ceiling'),
// 모눈 깔개 바닥과 보라 가운데 길(한 바퀴 이어진 회로 한 줄이 길 둘레를 돈다), 북쪽 벽 위의 회로도 그림 띠(기호가 이어져 회로가 된다),
// 북쪽 벽 앞의 큰 모형 둘(건전지, 브레드보드), 남쪽의 작업대 진열 둘, 구역 표지·바닥 띠·입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 글.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, type TagItem, batteryParts, canvasTex, tagSheet, boxG, cylG, cylX, mergeGeos, wireG, A_COLOR, B_COLOR, C_COLOR, D_COLOR, BENCH_COLOR } from './common';
import { TEXT } from './data';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, DOOR_LOBBY_Z, DOOR_PREV_Z, YARD_X, YARD_FRONT, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { type SymItem, drawSym, symAt } from './sym';
import { fixed, motorParts, resistorParts } from './gear';

const T = TEXT;
const HALF = D / 2;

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
  bands(c);
  walls(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  giants(c);
  return {};
}

function put(c: Ctx, geo: THREE.BufferGeometry, mat: THREE.Material): void {
  c.statics.add(new THREE.Mesh(geo, mat));
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'bench:ceiling';
  c.kit.root.add(ceil);
  const rail: THREE.BufferGeometry[] = [];
  for (const z of [-8, -4, 4, 8]) rail.push(boxG(W - 0.4, 0.1, 0.1, 0, H - 0.12, z));
  ceil.add(new THREE.Mesh(mergeGeos(rail), c.M.steel));
  const tone = [0xfff3e2, 0xfff3e2, 0xfff3e2, 0xfff3e2];
  const rim: THREE.BufferGeometry[] = [];
  tone.forEach((col, i) => {
    const lamp: THREE.BufferGeometry[] = [];
    const x0 = -W / 2 + 1 + i * ((W - 2) / 4);
    for (const z of [-4, 4])
      for (let k = 0; k < 2; k++) {
        const x = x0 + 2.7 + k * 5.5;
        rim.push(boxG(4.4, 0.08, 0.3, x, H - 0.3, z));
        lamp.push(new THREE.PlaneGeometry(4.3, 0.22).rotateX(Math.PI / 2).translate(x, H - 0.345, z));
      }
    ceil.add(new THREE.Mesh(mergeGeos(lamp), c.P.get(`bench:strip${i}`, () => emissive(col, 4))));
  });
  ceil.add(new THREE.Mesh(mergeGeos(rim), c.M.white));
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    for (const [x, k, col] of [
      [-20, 95, 0xfff0dc],
      [-12.5, 110, 0xfff0dc],
      [-4.5, 115, 0xfff0dc],
      [4, 115, 0xfff0dc],
      [12, 115, 0xfff0dc],
      [19.5, 105, 0xfff0dc]
    ] as const) {
      const p = new THREE.PointLight(col, k, 0, 1.4);
      p.position.set(x, 5.4, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.5);
  }
}

// ───────── 구역 표지 ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#271a3a';
      g.fillRect(0, y0, 1024, 256);
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0 + 234, 1024, 22);
      g.fillStyle = '#dccbf2';
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'center';
      g.fillText(z.k, 512, y0 + 28);
      g.fillStyle = '#f6fbfd';
      g.font = `900 76px ${FONT}`;
      g.fillText(z.t, 512, y0 + 108);
    });
  });
  const geos: THREE.BufferGeometry[] = [];
  const sy = 4.7;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(3.8, 0.95);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    put(c, boxG(0.04, 1.02, 3.88, sx, sy, 0), c.M.pcbDark);
    for (const dz of [-1.6, 1.6]) put(c, cylG(0.012, 0.012, H - 0.16 - sy - 0.5, sx, sy + 0.5, dz, 4), c.M.steel);
  });
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.name = 'bench:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥: 모눈 깔개 + 한 바퀴 이어진 회로 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const tint = canvasTex(W * PX, D * PX, (g) => {
    g.globalAlpha = b ? 0.75 : 0.5;
    g.fillStyle = b ? '#f2ecf8' : '#201a2a';
    g.fillRect(0, 0, W * PX, D * PX);
    // 작업 깔개의 모눈(1 m 굵은 선, 0.5 m 가는 선)
    g.strokeStyle = b ? '#cbb9e0' : '#4a3b60';
    for (let k = 0; k <= W * 2; k++) {
      g.globalAlpha = k % 2 ? 0.25 : 0.5;
      g.lineWidth = k % 2 ? 1 : 2;
      g.strokeRect((k * PX) / 2, -4, 0.01, D * PX + 8);
      if (k <= D * 2) g.strokeRect(-4, (k * PX) / 2, W * PX + 8, 0.01);
    }
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 28;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 28);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.11 : 0.1;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 14);
      g.fill();
      g.globalAlpha = b ? 0.65 : 0.55;
      g.strokeStyle = css(z.color);
      g.lineWidth = 5;
      roundRect(g, x0 + 10, 24, x1 - x0 - 20, D * PX - 48, 10);
      g.stroke();
    }
    const ax0 = toX(X_START + 1.2);
    const ax1 = toX(X_END - 1.2);
    g.globalAlpha = b ? 0.92 : 0.8;
    g.fillStyle = b ? '#6d4ba0' : '#35234f';
    roundRect(g, ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE), 18);
    g.fill();
    // 길 둘레를 한 바퀴 도는 회로 한 줄: 북쪽은 전지 둘과 스위치, 남쪽은 저항기와 발광 다이오드(전류는 북쪽에서 동쪽으로)
    g.globalAlpha = b ? 0.95 : 0.7;
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = g.fillStyle = b ? '#f2cf86' : '#b98f45';
    g.lineWidth = 6;
    const run = (z: number, items: [number, SymItem][], rot: number): void => {
      const a = 40;
      let from = X_START + 1.9;
      for (const [x, it] of items) {
        g.beginPath();
        g.moveTo(toX(from), toZ(z));
        g.lineTo(toX(x) - a, toZ(z));
        g.stroke();
        g.save();
        g.translate(toX(x), toZ(z));
        g.rotate(rot);
        drawSym(g, it, a);
        g.restore();
        from = x + a / PX;
      }
      g.beginPath();
      g.moveTo(toX(from), toZ(z));
      g.lineTo(toX(X_END - 1.9), toZ(z));
      g.stroke();
    };
    run(-1.55, [[-11.4, { k: 'battery', n: 2 }], [-0.6, { k: 'swClosed' }], [12.4, { k: 'battery', n: 2 }]], 0);
    run(1.55, [[-6, { k: 'led' }], [6.4, { k: 'res' }], [17.4, { k: 'res' }]], Math.PI);
    for (const x of [X_START + 1.9, X_END - 1.9]) {
      g.beginPath();
      g.moveTo(toX(x), toZ(-1.55));
      g.lineTo(toX(x), toZ(1.55));
      g.stroke();
    }
    // 「다음 구역」 화살표
    g.globalAlpha = b ? 0.95 : 0.8;
    const ink = '#faf6ff';
    for (let x = X_A + 3; x < 21; x += 3.6) {
      if ([X_A + 2.2, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.7)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(cx - L / 2, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.55);
      g.lineTo(cx + L / 2, cz);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.55);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.22);
      g.lineTo(cx - L / 2, cz + w * 0.22);
      g.closePath();
      g.fill();
      if (ZONES.some((z) => z.key !== 'D' && x > z.x1 - 5.4 && x < z.x1)) {
        g.font = `800 ${Math.round(0.28 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - L / 2, cz + w * 0.8);
      }
    }
    // ★ 마당
    g.globalAlpha = b ? 0.24 : 0.16;
    g.fillStyle = css(C_COLOR);
    const yx = toX(YARD_X - YARD_W / 2);
    g.fillRect(yx, toZ(-11.8), YARD_W * PX, toZ(YARD_FRONT) - toZ(-11.8));
    g.globalAlpha = b ? 0.9 : 0.7;
    g.strokeStyle = css(C_COLOR);
    g.lineWidth = 7;
    g.strokeRect(yx, toZ(-11.8), YARD_W * PX, toZ(YARD_FRONT) - toZ(-11.8));
    g.globalAlpha = 1;
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  m.renderOrder = 1;
  m.name = 'bench:floorTint';
  c.kit.root.add(m);
}

// ───────── 바닥 구역 띠 넷(한 판) ─────────

function wrap(g: CanvasRenderingContext2D, text: string, w: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const t = cur ? `${cur} ${word}` : word;
    if (g.measureText(t).width > w && cur) {
      out.push(cur);
      cur = word;
    } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

function bands(c: Ctx): void {
  const L = 4.2;
  const Wd = 1.45;
  const cw = 2048;
  const ch = Math.round((cw * Wd) / L);
  const n = ZONES.length;
  const tex = canvasTex(cw, ch * n, (g) => {
    ZONES.forEach((z, i) => {
      const y0 = i * ch;
      g.fillStyle = c.bright ? 'rgba(252,250,255,0.96)' : 'rgba(24,17,34,0.94)';
      g.fillRect(0, y0 + 2, cw, ch - 4);
      g.fillStyle = css(z.color);
      g.fillRect(0, y0 + 2, cw, 18);
      g.fillRect(0, y0 + ch - 20, cw, 18);
      roundRect(g, 50, y0 + ch / 2 - 130, 540, 260, 40);
      g.fill();
      g.fillStyle = '#ffffff';
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.font = `900 140px ${FONT}`;
      g.fillText(T.bands[z.key].no, 320, y0 + ch / 2 + 6);
      const x = 650;
      let fs = 112;
      let lines: string[] = [];
      for (; fs > 30; fs -= 2) {
        g.font = `800 ${fs}px ${FONT}`;
        lines = wrap(g, T.bands[z.key].text, cw - x - 60);
        if (lines.length * fs * 1.32 < ch - 100) break;
      }
      g.textAlign = 'left';
      g.fillStyle = c.bright ? '#2c1c42' : '#f3ecfa';
      lines.forEach((l, j) => g.fillText(l, x, y0 + ch / 2 + (j - (lines.length - 1) / 2) * fs * 1.3 + 4));
    });
  });
  const geos = ZONES.map((z, i) => {
    const geo = new THREE.PlaneGeometry(L, Wd);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
    geo.rotateZ(-Math.PI / 2);
    geo.rotateX(-Math.PI / 2);
    return geo.translate(z.key === 'A' ? z.x0 + 2.2 : z.x0, 0.014, 0);
  });
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  m.renderOrder = 2;
  m.name = 'bench:bands';
  c.kit.root.add(m);
}

// ───────── 벽: 보랏빛 윗벽 + 브레드보드 무늬 아랫벽 + 그림 띠 ─────────

function walls(c: Ctx): void {
  const WH = 1.2;
  const k = c.bright ? 1 : 0.55;
  const tone = (r: number, g: number, b: number): string => `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
  const chips = canvasTex(512, 384, (g) => {
    g.fillStyle = tone(238, 231, 220);
    g.fillRect(0, 0, 512, 384);
    // 위아래 전원 줄(빨강 +, 파랑 −)과 가운데 홈을 사이에 둔 다섯 구멍 묶음
    g.fillStyle = tone(210, 70, 58);
    g.fillRect(0, 12, 512, 6);
    g.fillRect(0, 334, 512, 6);
    g.fillStyle = tone(60, 104, 190);
    g.fillRect(0, 48, 512, 6);
    g.fillRect(0, 370, 512, 6);
    g.fillStyle = tone(205, 194, 178);
    g.fillRect(0, 186, 512, 14);
    const holes = (y: number): void => {
      for (let i = 0; i < 16; i++) g.fillRect(i * 32 + 10, y - 6, 12, 12);
    };
    g.fillStyle = tone(226, 214, 238);
    for (let i = 0; i < 16; i += 2) for (const y of [70, 210]) g.fillRect(i * 32 + 4, y, 24, 106);
    g.fillStyle = tone(74, 62, 92);
    holes(33);
    holes(355);
    for (let r = 0; r < 5; r++) {
      holes(80 + r * 21);
      holes(220 + r * 21);
    }
  });
  chips.wrapS = THREE.RepeatWrapping;
  const gs: THREE.BufferGeometry[] = [];
  const rail: THREE.BufferGeometry[] = [];
  const base: THREE.BufferGeometry[] = [];
  const sky: THREE.BufferGeometry[] = [];
  const add = (len: number, rot: number, x: number, z: number): void => {
    const geo = new THREE.PlaneGeometry(len, WH);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * len) / 1.6);
    gs.push(geo.rotateY(rot).translate(x, WH / 2, z));
    const across = Math.abs(Math.sin(rot)) > 0.5;
    rail.push(boxG(across ? 0.12 : len, 0.05, across ? len : 0.12, x, WH + 0.025, z));
    base.push(boxG(across ? 0.1 : len, 0.12, across ? len : 0.1, x, 0.06, z));
  };
  const up = (len: number, y0: number, rot: number, x: number, z: number): void => {
    sky.push(new THREE.PlaneGeometry(len, H - 0.05 - y0).rotateY(rot).translate(x, (H - 0.05 + y0) / 2, z));
  };
  for (const s of [-1, 1]) {
    add(W - 0.1, s > 0 ? Math.PI : 0, 0, s * (HALF - 0.05));
    up(W - 0.1, WH, s > 0 ? Math.PI : 0, 0, s * (HALF - 0.045));
  }
  const side = (sx: number, z0: number, z1: number): void => {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    add(z1 - z0, rot, sx * (W / 2 - 0.05), (z0 + z1) / 2);
    up(z1 - z0, WH, rot, sx * (W / 2 - 0.045), (z0 + z1) / 2);
  };
  const G = 2.2;
  side(-1, -HALF + 0.05, DOOR_LOBBY_Z - G);
  side(-1, DOOR_LOBBY_Z + G, DOOR_PREV_Z - G);
  side(-1, DOOR_PREV_Z + G, HALF - 0.05);
  side(1, -HALF + 0.05, -G);
  side(1, G, HALF - 0.05);
  for (const [sx, z] of [
    [-1, DOOR_LOBBY_Z],
    [-1, DOOR_PREV_Z],
    [1, 0]
  ] as const)
    up(G * 2, 4.0, sx < 0 ? Math.PI / 2 : -Math.PI / 2, sx * (W / 2 - 0.045), z);
  put(c, mergeGeos(sky), c.P.get('bench:sky', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xe8dff3 : 0x504661, roughness: 0.95 })));
  put(c, mergeGeos(gs), c.P.get('bench:chips', () => new THREE.MeshStandardMaterial({ map: chips, roughness: 0.6 })));
  put(c, mergeGeos(rail), c.M.brass);
  put(c, mergeGeos(base), c.M.pcbDark);
  mural(c);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.12, 3.6, -8.7], yaw: Math.PI / 2, color: BENCH_COLOR },
      { text: T.line, pos: [-W / 2 + 0.12, 3.6, 8.7], yaw: Math.PI / 2, color: BENCH_COLOR }
    ],
    0.13
  );
  t.name = 'bench:entryTags';
  c.kit.root.add(t);
}

/** 북쪽 벽 위의 그림 띠: 기호가 이어져 한 바퀴 도는 회로가 되는 그림 넷 */
function mural(c: Ctx): void {
  const w = 40;
  const h = 1.15;
  const cw = 4096;
  const ch = Math.round((cw * h) / w);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h).translate(0, 5.35, -HALF + 0.07),
    new THREE.MeshBasicMaterial({
      toneMapped: false,
      map: canvasTex(cw, ch, (g) => {
        g.fillStyle = '#fbf8ff';
        g.fillRect(0, 0, cw, ch);
        // 판마다 위 줄(전류가 오른쪽으로)과 아래 줄(왼쪽으로)의 기호. 전지의 + 쪽과 발광 다이오드의 방향이 맞다. 발광 다이오드는 전지 하나(1.5 V)로 켜지지 않아 둘을 이었다
        const loops: [SymItem[], SymItem[]][] = [
          [[{ k: 'battery', n: 2 },{ k: 'swClosed' }], [{ k: 'led' }, { k: 'res' }]],
          [[{ k: 'battery', n: 2 }, { k: 'swClosed' }], [{ k: 'motor' }]],
          [[{ k: 'battery', n: 2 }, { k: 'res' }], [{ k: 'ldr' }, { k: 'swClosed' }]],
          [[{ k: 'battery', n: 2 }, { k: 'var' }], [{ k: 'swClosed' }, { k: 'led' }]]
        ];
        const cell = cw / 4;
        loops.forEach((rows, i) => {
          const x0 = i * cell + 60;
          const x1 = (i + 1) * cell - 60;
          g.lineWidth = 5;
          rows.forEach((items, r) => {
            const y = r ? ch - 38 : 32;
            const a = 32;
            const step = (x1 - x0) / items.length;
            let from = x0;
            items.forEach((it, k) => {
              const x = x0 + step * (k + 0.5);
              symAt(g, it, x, y, { rot: r ? Math.PI : 0, a });
              g.beginPath();
              g.moveTo(from, y);
              g.lineTo(x - a, y);
              g.stroke();
              from = x + a;
            });
            g.beginPath();
            g.moveTo(from, y);
            g.lineTo(x1, y);
            g.stroke();
          });
          for (const x of [x0, x1]) {
            g.beginPath();
            g.moveTo(x, 32);
            g.lineTo(x, ch - 38);
            g.stroke();
          }
        });
      })
    })
  );
  m.name = 'bench:mural';
  c.kit.root.add(m);
  put(c, mergeGeos([boxG(w + 0.1, 0.05, 0.06, 0, 5.35 + h / 2 + 0.02, -HALF + 0.07), boxG(w + 0.1, 0.05, 0.06, 0, 5.35 - h / 2 - 0.02, -HALF + 0.07)]), c.M.brass);
}

// ───────── 큰 모형 셋과 작업대 진열 ─────────

function giants(c: Ctx): void {
  const M = c.M;
  const G = T.giants;
  const bag: TagItem[] = [];
  const z = -10.5;
  const base = (x: number, w: number, d: number): void => {
    put(c, boxG(w, 0.24, d, x, 0.12, z), M.pcb);
    put(c, boxG(w + 0.06, 0.05, d + 0.06, x, 0.025, z), M.pcbDark);
    c.kit.collider.addBox(x, z, w / 2 + 0.1, d / 2 + 0.1);
  };
  const tag = (name: string, x: number, y: number): void => {
    bag.push({ text: `${name} — ${G.note}`, pos: [x, y, z + 0.1], color: BENCH_COLOR });
  };
  // 건전지: 볼록한 쪽(+)이 오른쪽
  {
    const x = -9.3;
    base(x, 2.3, 1.2);
    put(c, mergeGeos([-0.7, 0.7].map((d) => boxG(0.2, 0.34, 0.9, x + d, 0.41, z))), M.wood);
    for (const [g, m] of batteryParts(M, 1, x, 0.98, z, 2.2, 0.46)) put(c, g, m);
    tag(G.cell, x, 1.86);
  }
  // 브레드보드: 비스듬히 세운 판에 다섯 구멍 묶음. 묶음 셋은 속의 금속 조각을 겉에 겹쳐 그렸다
  {
    const x = -0.2;
    base(x, 3.0, 1.1);
    const w = 2.6;
    const h = 1.5;
    const tilt = -0.42;
    const cy = 0.24 + (h / 2) * Math.cos(tilt) + 0.05;
    put(c, boxG(w, h, 0.14).rotateX(tilt).translate(x, cy, z), M.white);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h).translate(0, 0, 0.072).rotateX(tilt).translate(x, cy, z),
      new THREE.MeshBasicMaterial({
        toneMapped: false,
        map: canvasTex(1040, 600, (g) => {
          g.fillStyle = c.bright ? '#f8f5ee' : '#cfcabf';
          g.fillRect(0, 0, 1040, 600);
          g.fillStyle = '#d23c34';
          g.fillRect(20, 22, 1000, 7);
          g.fillStyle = '#2f62c0';
          g.fillRect(20, 571, 1000, 7);
          g.fillStyle = 'rgba(70,60,80,.22)';
          g.fillRect(0, 288, 1040, 24);
          const px = (i: number): number => 60 + i * 54;
          g.fillStyle = 'rgba(240,160,30,.75)';
          for (const [i, y] of [[3, 98], [8, 98], [12, 330]] as const) {
            roundRect(g, px(i) - 20, y, 40, 176, 12);
            g.fill();
          }
          const hole = (cx: number, yy: number): void => {
            g.fillStyle = '#bdb5a6';
            g.fillRect(cx - 14, yy - 14, 28, 28);
            g.fillStyle = '#26222c';
            g.fillRect(cx - 9, yy - 9, 18, 18);
          };
          for (let i = 0; i < 18; i++) {
            hole(px(i), 54);
            hole(px(i), 546);
            for (let r = 0; r < 5; r++) {
              hole(px(i), 118 + r * 34);
              hole(px(i), 350 + r * 34);
            }
          }
        })
      })
    );
    c.kit.root.add(face);
    tag(G.board, x, 2.02);
  }
  // 기어 모터: 몸통과 톱니바퀴
  {
    const x = 11.0;
    base(x, 1.7, 1.0);
    for (const [g, m] of motorParts(M, 0.11)) put(c, g.scale(3.4, 3.4, 3.4).translate(x - 0.15, 0.24, z), m);
    put(c, mergeGeos([cylX(0.28, 0.09, x + 0.5, 0.614, z, 34), ...Array.from({ length: 18 }, (_, i) => boxG(0.09, 0.07, 0.05, 0, 0.305, 0).rotateX((i / 18) * Math.PI * 2).translate(x + 0.5, 0.614, z))]), M.gold);
    tag(G.motor, x, 1.24);
  }
  // 남쪽의 작업대 진열 둘. 북쪽 통로를 본다
  {
    const sz = 6.8;
    const PH = 0.72;
    const bench = (x: number): void => {
      put(c, boxG(2.4, 0.07, 1.2, x, PH - 0.035, sz), M.wood);
      put(c, mergeGeos([-1, 1].flatMap((a) => [-1, 1].map((b) => boxG(0.09, PH - 0.07, 0.09, x + a * 1.08, (PH - 0.07) / 2, sz + b * 0.5)))), M.foot);
      put(c, boxG(2.2, 0.03, 0.9, x, 0.2, sz), M.wood);
      put(c, boxG(2.1, 0.012, 0.95, x, PH + 0.006, sz), M.pcb);
      c.kit.collider.addBox(x, sz, 1.3, 0.7);
    };
    const name = (text: string, x: number): void => {
      bag.push({ text, pos: [x, PH - 0.16, sz - 0.612], yaw: Math.PI, color: BENCH_COLOR, h: 0.08 });
      bag.push({ text: G.note, pos: [x, PH - 0.28, sz - 0.612], yaw: Math.PI, color: BENCH_COLOR, h: 0.055 });
    };
    const y0 = PH + 0.012;
    // 부품 칸: 저항기 · 발광 다이오드 · 점퍼선 한 묶음
    const ax = -8.6;
    bench(ax);
    put(c, mergeGeos([boxG(1.5, 0.02, 0.7, ax + 0.2, y0 + 0.01, sz), ...[-0.75, -0.25, 0.25, 0.75].map((d) => boxG(0.02, 0.12, 0.7, ax + 0.2 + d, y0 + 0.06, sz)), ...[-0.35, 0, 0.35].map((d) => boxG(1.5, 0.12, 0.02, ax + 0.2, y0 + 0.06, sz + d))]), M.cream);
    for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) if (i < 2) fixed((g, m) => put(c, g, m), resistorParts(M), ax - 0.3 + i * 0.5, y0 + 0.01, sz - 0.17 + k * 0.35, 1.05, 0.3 + i * 0.5 + k);
    const lens = c.P.get('bench:giantLens', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xd8523f : 0x9a3a2c, roughness: 0.25 }));
    put(c, mergeGeos([-0.17, 0.18].map((d) => cylG(0.05, 0.05, 0.12, 0, 0, 0, 18).rotateZ(Math.PI / 2).translate(ax + 0.72, y0 + 0.07, sz + d))), lens);
    put(c, mergeGeos([-0.17, 0.18].flatMap((d) => [boxG(0.2, 0.012, 0.012, ax + 0.84, y0 + 0.07, sz + d - 0.02), boxG(0.15, 0.012, 0.012, ax + 0.81, y0 + 0.07, sz + d + 0.02)])), M.lead);
    for (const [k, m] of [M.red, M.blue, M.yellow, M.green].entries()) put(c, new THREE.TorusGeometry(0.13 + k * 0.012, 0.012, 8, 30).rotateX(Math.PI / 2).translate(ax - 0.85, y0 + 0.02 + k * 0.024, sz), m);
    name(G.bench1, ax);
    // 건전지 넷과 스냅
    const bx = 9.35;
    bench(bx);
    for (const [g, m] of batteryParts(M, 1, 0, 0, 0, 0.44, 0.09)) for (const [k, d] of [-0.25, 0, 0.25].entries()) put(c, g.clone().rotateY(k * 0.12).translate(bx + 0.45, y0 + 0.09, sz + d), m);
    put(c, boxG(0.52, 0.05, 0.42, bx - 0.45, y0 + 0.025, sz), M.black);
    // 빨간 선이 닿는 북쪽 칸은 왼쪽 끝이 +, 검은 선이 닿는 남쪽 칸은 왼쪽 끝이 −
    for (const [g, m] of batteryParts(M, 1, 0, 0, 0, 0.44, 0.08)) for (const d of [-0.1, 0.1]) put(c, g.clone().rotateY(d < 0 ? Math.PI : 0).translate(bx - 0.45, y0 + 0.12, sz + d), m);
    put(c, wireG([[bx - 0.72, y0 + 0.06, sz - 0.1], [bx - 0.86, y0 + 0.02, sz - 0.2], [bx - 0.95, y0 + 0.02, sz - 0.36]], 0.012), M.red);
    put(c, wireG([[bx - 0.72, y0 + 0.06, sz + 0.1], [bx - 0.84, y0 + 0.02, sz], [bx - 1.0, y0 + 0.02, sz - 0.22]], 0.012), M.black);
    name(G.bench2, bx);
  }
  bag.push({ text: G.road, pos: [-9.2, 4.5, -HALF + 0.1], color: A_COLOR });
  const tags = tagSheet(bag, 0.16);
  tags.name = 'bench:giantTags';
  c.kit.root.add(tags);
}

// ───────── 세운 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    put(c, boxG(0.08, 2.7, 0.08, x, 1.35, z + (s * w) / 2), c.M.steel);
    put(c, boxG(0.6, 0.08, 0.16, x, 0.04, z + (s * w) / 2), c.M.pcbDark);
  }
  c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  const gz = 9.9;
  for (const z of ZONES) {
    const x = z.x0 + 1.0;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.8);
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x + s * 0.06, gz], rotY: (s * Math.PI) / 2, width: 2.7, y: 1.6, ratio: 0.72 });
  }
}

function entrance(c: Ctx): void {
  const x = -19.0;
  // 앞 관의 문(z 3.2)으로 들어선 사람의 바로 앞을 막지 않게 남쪽으로 비켜 세운다
  const iz = 6.1;
  stand(c, x, iz, 2.7);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: BENCH_COLOR, pos: [x - 0.07, iz], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 0.72 });
  stand(c, x, -5.0, 2.7);
  c.kit.panel({
    title: T.walk,
    color: BENCH_COLOR,
    pos: [x - 0.07, -5.0],
    rotY: -Math.PI / 2,
    width: 2.6,
    y: 1.62,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const w = gw / 4;
      ZONES.forEach((zz, i) => {
        g.fillStyle = css(zz.color);
        roundRect(g, gx + i * w + 5, gy + 10, w - 10, gh - 20, 14);
        g.fill();
        g.fillStyle = '#ffffff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `800 27px ${FONT}`;
        const lines = wrap(g, T.zones[i]!.t, w - 26);
        lines.forEach((l, j) => g.fillText(l, gx + (i + 0.5) * w, gy + gh / 2 - 20 + (j - (lines.length - 1) / 2) * 34));
        g.font = `700 17px ${FONT}`;
        g.fillText(T.zones[i]!.k, gx + (i + 0.5) * w, gy + gh / 2 + 62);
      });
    }
  });
}

function exitPanel(c: Ctx): void {
  c.kit.panel({
    title: T.exit.title,
    kicker: T.exit.kicker,
    body: T.exit.body,
    color: BENCH_COLOR,
    pos: [W / 2 - 0.16, 5.2],
    rotY: -Math.PI / 2,
    width: 2.9,
    y: 2.4,
    ratio: 0.72
  });
}

// ───────── 벽 패널 ─────────

function rowsDraw(rows: [string, string][], color: number, split = 0.42) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(74, gh / rows.length);
    rows.forEach(([a, b], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const text = (s: string, x: number, w: number, f0: number, weight: number, fillStyle: string): void => {
        let fs = f0;
        g.font = `${weight} ${fs}px ${FONT}`;
        while (fs > 15 && g.measureText(s).width > w) g.font = `${weight} ${--fs}px ${FONT}`;
        g.fillStyle = fillStyle;
        g.fillText(s, x, y + rh / 2);
      };
      text(a, gx + 18, gw * split - 26, 27, 900, color === A_COLOR ? '#9fc0ff' : color === B_COLOR ? '#8fe0b8' : '#d8bcff');
      text(b, gx + gw * split, gw * (1 - split) - 14, 28, 700, '#f6fbfd');
    });
  };
}

/** 합친 벽 판 앞면을 빛을 받지 않는 재질로(어두울 때 가까운 등불이 글을 가리지 않게). mergeKitPanels 뒤에 부른다 */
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
  const sz = HALF - 0.16;
  const add = (p: { kicker: string; title: string; rows: [string, string][] }, x: number, color: number, width: number, ratio: number, split: number): void => {
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, sz], rotY: Math.PI, width, y: 2.6, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  add(T.read, -13.4, A_COLOR, 3.6, 0.6, 0.28);
  add(T.join, -3.8, B_COLOR, 3.6, 0.6, 0.27);
  add(T.rules, 5.4, BENCH_COLOR, 3.6, 0.6, 0.32);
}
