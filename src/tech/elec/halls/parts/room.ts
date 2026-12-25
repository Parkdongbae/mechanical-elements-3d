// 부품 도감의 관 방 꾸밈: 옅은 민트 벽 + 아랫벽의 부품 서랍장 무늬, 흰 천장 격자와 납작한 등(묶음 'parts:ceiling'),
// 밝은 모눈 바닥과 회로판 초록 가운데 길(구리 길 무늬), 북쪽 벽 위의 큰 회로도(전지 – 스위치 – 저항기 – 가변 저항기 – 발광 다이오드, 빛 알갱이가 한 바퀴 돈다),
// 북쪽 벽 앞의 큰 부품 모형 셋, 구역 표지·바닥 띠·입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 패널 셋(기호 도감·수동과 능동·약속), 나가는 글.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type P3, Flow, canvasTex, tagSheet, boxG, cylG, rodG, mergeGeos, wireG, A_COLOR, B_COLOR, C_COLOR, D_COLOR, PARTS_COLOR, COPPER } from './common';
import { TEXT, fill } from './data';
import { type Zone, ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, DOOR_LOBBY_Z, DOOR_PREV_Z, YARD_X, YARD_FRONT, YARD_W } from './zone';
import { paintSymbol } from './sym';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { isElecHallOpen } from '../../registry';

const T = TEXT;
const HALF = D / 2;

const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Zone {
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
  const tick = bigLoop(c);
  return { stations: 0, update: tick, dispose() {} };
}

function put(c: Ctx, geo: THREE.BufferGeometry, mat: THREE.Material): void {
  c.statics.add(new THREE.Mesh(geo, mat));
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'parts:ceiling';
  c.kit.root.add(ceil);
  const grid: THREE.BufferGeometry[] = [];
  for (let x = -21; x <= 21; x += 3) grid.push(boxG(0.07, 0.12, D - 0.2, x, H - 0.1, 0));
  for (let z = -9; z <= 9; z += 3) grid.push(boxG(W - 0.2, 0.12, 0.07, 0, H - 0.1, z));
  ceil.add(new THREE.Mesh(mergeGeos(grid), c.M.grey));
  const lamp: THREE.BufferGeometry[] = [];
  const rim: THREE.BufferGeometry[] = [];
  for (let x = -19.5; x <= 19.5; x += 6)
    for (const z of [-4.5, 4.5]) {
      rim.push(boxG(2.5, 0.1, 0.62, x, H - 0.24, z));
      lamp.push(new THREE.PlaneGeometry(2.36, 0.48).rotateX(Math.PI / 2).translate(x, H - 0.295, z));
    }
  ceil.add(new THREE.Mesh(mergeGeos(rim), c.M.white), new THREE.Mesh(mergeGeos(lamp), c.M.lens));
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    for (const [x, k] of [
      [-21, 95],
      [-13, 110],
      [-5, 115],
      [4, 115],
      [12, 115],
      [20, 105]
    ] as const) {
      const p = new THREE.PointLight(0xe8fff0, k, 0, 1.4);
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
      g.fillStyle = '#143322';
      g.fillRect(0, y0, 1024, 256);
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0 + 234, 1024, 22);
      g.fillStyle = '#bfe6c9';
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'center';
      g.fillText(z.k, 512, y0 + 28);
      g.fillStyle = '#fbf8ee';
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
  m.name = 'parts:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥: 모눈 + 회로판 길 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const tint = canvasTex(W * PX, D * PX, (g) => {
    g.globalAlpha = b ? 0.75 : 0.5;
    g.fillStyle = b ? '#eef4ec' : '#1c2a22';
    g.fillRect(0, 0, W * PX, D * PX);
    g.globalAlpha = b ? 0.5 : 0.35;
    g.fillStyle = b ? '#a9c9b0' : '#3b5a47';
    for (let x = 0; x <= W; x++) g.fillRect(x * PX - 1, 0, x % 4 ? 1.5 : 3.5, D * PX);
    for (let z = 0; z <= D; z++) g.fillRect(0, z * PX - 1, W * PX, z % 4 ? 1.5 : 3.5);
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 28;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 28);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.12 : 0.1;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 14);
      g.fill();
      g.globalAlpha = b ? 0.65 : 0.55;
      g.strokeStyle = css(z.color);
      g.lineWidth = 5;
      roundRect(g, x0 + 10, 24, x1 - x0 - 20, D * PX - 48, 10);
      g.stroke();
    }
    // 가운데 길: 초록 회로판과 구리 길 무늬
    const ax0 = toX(X_START + 1.2);
    const ax1 = toX(X_END - 1.2);
    g.globalAlpha = b ? 0.9 : 0.75;
    g.fillStyle = b ? '#3f8a57' : '#1f5236';
    roundRect(g, ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE), 18);
    g.fill();
    g.strokeStyle = b ? '#d99a5c' : '#a86a36';
    g.lineJoin = 'round';
    g.lineWidth = 6;
    g.globalAlpha = b ? 0.85 : 0.6;
    for (const s of [-1, 1])
      for (let k = 0; k < 2; k++) {
        const z = s * (1.62 + k * 0.3);
        g.beginPath();
        g.moveTo(toX(X_START + 1.8), toZ(z));
        for (let x = X_START + 5; x < X_END - 4; x += 6) {
          g.lineTo(toX(x), toZ(z));
          g.lineTo(toX(x + 0.3), toZ(z - s * 0.14));
          g.lineTo(toX(x + 2.4), toZ(z - s * 0.14));
          g.lineTo(toX(x + 2.7), toZ(z));
        }
        g.lineTo(toX(X_END - 1.8), toZ(z));
        g.stroke();
        g.fillStyle = b ? '#f0c08a' : '#c98a50';
        for (const x of [X_START + 1.8, X_END - 1.8]) {
          g.beginPath();
          g.arc(toX(x), toZ(z), 9, 0, 7);
          g.fill();
        }
      }
    // 「다음 구역」 화살표
    g.globalAlpha = b ? 0.95 : 0.8;
    const ink = '#f4fbf0';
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
    g.fillStyle = css(B_COLOR);
    const yx = toX(YARD_X - YARD_W / 2);
    g.fillRect(yx, toZ(-11.8), YARD_W * PX, toZ(YARD_FRONT) - toZ(-11.8));
    g.globalAlpha = b ? 0.9 : 0.7;
    g.strokeStyle = css(B_COLOR);
    g.lineWidth = 7;
    g.strokeRect(yx, toZ(-11.8), YARD_W * PX, toZ(YARD_FRONT) - toZ(-11.8));
    g.globalAlpha = 1;
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  m.renderOrder = 1;
  m.name = 'parts:floorTint';
  c.kit.root.add(m);
}

// ───────── 바닥 띠 넷(번호와 두 줄 글, 한 판) ─────────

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
      const col = css(z.color);
      g.fillStyle = c.bright ? 'rgba(248,253,246,0.96)' : 'rgba(14,28,20,0.94)';
      g.fillRect(0, y0 + 2, cw, ch - 4);
      g.fillStyle = col;
      g.fillRect(0, y0 + 2, cw, 18);
      g.fillRect(0, y0 + ch - 20, cw, 18);
      g.beginPath();
      g.arc(230, y0 + ch / 2, 170, 0, 7);
      g.fill();
      g.fillStyle = '#ffffff';
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.font = `900 250px ${FONT}`;
      g.fillText(T.bands[z.key].no, 230, y0 + ch / 2 + 12);
      const x = 450;
      let fs = 112;
      let lines: string[] = [];
      for (; fs > 30; fs -= 2) {
        g.font = `800 ${fs}px ${FONT}`;
        lines = wrap(g, T.bands[z.key].text, cw - x - 60);
        if (lines.length * fs * 1.32 < ch - 100) break;
      }
      g.textAlign = 'left';
      g.fillStyle = c.bright ? '#1b3325' : '#eef8ec';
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
  m.name = 'parts:bands';
  c.kit.root.add(m);
}

// ───────── 벽: 민트 윗벽 + 부품 서랍장 아랫벽 ─────────

function walls(c: Ctx): void {
  const WH = 1.2;
  const k = c.bright ? 1 : 0.5;
  const tone = (r: number, g: number, b: number): string => `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
  const drawers = canvasTex(512, 384, (g) => {
    g.fillStyle = tone(122, 160, 132);
    g.fillRect(0, 0, 512, 384);
    for (let y = 0; y < 3; y++)
      for (let x = 0; x < 4; x++) {
        const px = x * 128 + 6;
        const py = y * 128 + 6;
        g.fillStyle = (x + y) % 3 ? tone(222, 234, 222) : tone(200, 222, 204);
        roundRect(g, px, py, 116, 116, 8);
        g.fill();
        g.fillStyle = tone(255, 255, 255);
        g.fillRect(px + 22, py + 20, 72, 30);
        g.strokeStyle = tone(122, 150, 132);
        g.lineWidth = 3;
        g.strokeRect(px + 22, py + 20, 72, 30);
        g.fillStyle = tone(92, 112, 100);
        roundRect(g, px + 38, py + 72, 40, 14, 7);
        g.fill();
      }
  });
  drawers.wrapS = THREE.RepeatWrapping;
  const gs: THREE.BufferGeometry[] = [];
  const rail: THREE.BufferGeometry[] = [];
  const base: THREE.BufferGeometry[] = [];
  const mint: THREE.BufferGeometry[] = [];
  const add = (len: number, rot: number, x: number, z: number): void => {
    const geo = new THREE.PlaneGeometry(len, WH);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * len) / 1.6);
    gs.push(geo.rotateY(rot).translate(x, WH / 2, z));
    const across = Math.abs(Math.sin(rot)) > 0.5;
    rail.push(boxG(across ? 0.12 : len, 0.06, across ? len : 0.12, x, WH + 0.03, z));
    base.push(boxG(across ? 0.1 : len, 0.12, across ? len : 0.1, x, 0.06, z));
  };
  const up = (len: number, y0: number, rot: number, x: number, z: number): void => {
    mint.push(new THREE.PlaneGeometry(len, H - 0.05 - y0).rotateY(rot).translate(x, (H - 0.05 + y0) / 2, z));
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
  put(c, mergeGeos(mint), c.P.get('parts:mint', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xdcece0 : 0x4a6153, roughness: 0.95 })));
  put(c, mergeGeos(gs), c.P.get('parts:drawers', () => new THREE.MeshStandardMaterial({ map: drawers, roughness: 0.7 })));
  put(c, mergeGeos(rail), c.M.pcb);
  put(c, mergeGeos(base), c.M.pcbDark);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.12, 3.6, -8.7], yaw: Math.PI / 2, color: PARTS_COLOR },
      { text: T.line, pos: [-W / 2 + 0.12, 3.6, 8.5], yaw: Math.PI / 2, color: PARTS_COLOR }
    ],
    0.15
  );
  t.name = 'parts:entryTags';
  c.kit.root.add(t);
}

// ───────── 북쪽 벽 위의 큰 회로도 ─────────

function bigLoop(c: Ctx): (dt: number) => void {
  const z = -HALF + 0.14;
  const x0 = -19;
  const x1 = 19;
  const y0 = 4.5;
  const y1 = 5.75;
  const R = 0.035;
  const ink: THREE.BufferGeometry[] = [];
  const line = (...p: number[]): void => {
    const pts: P3[] = [];
    for (let i = 0; i < p.length; i += 2) pts.push([p[i]!, p[i + 1]!, z]);
    ink.push(wireG(pts, R));
  };
  const dot = (x: number, y: number, r = 0.085): void => {
    ink.push(new THREE.SphereGeometry(r, 14, 10).translate(x, y, z));
  };
  const tri = (pts: [number, number][]): void => {
    const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    ink.push(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }).translate(0, 0, z - 0.025));
  };
  // 아래 줄, 왼쪽에서 오른쪽으로 전류가 흐른다
  const at = { bat: -14.5, sw: -8, res: 4.6, vr: 11, led: 16.2 };
  // 전지: 짧은 선(−) 왼쪽, 긴 선(+) 오른쪽
  ink.push(boxG(0.1, 0.5, 0.07, at.bat - 0.13, y0, z), boxG(0.05, 0.95, 0.07, at.bat + 0.13, y0, z));
  line(at.bat + 0.13, y0, at.sw - 0.45, y0);
  line(at.sw - 0.45, y0, at.sw + 0.45, y0);
  dot(at.sw - 0.45, y0);
  dot(at.sw + 0.45, y0);
  const zig = (x: number): number[] => {
    const p: number[] = [x - 0.7, y0];
    for (let i = 0; i < 8; i++) p.push(x - 0.6 + i * (1.2 / 7), y0 + (i % 2 ? -0.24 : 0.24));
    p.push(x + 0.7, y0);
    return p;
  };
  line(at.sw + 0.45, y0, at.res - 0.7, y0);
  line(...zig(at.res));
  line(at.res + 0.7, y0, at.vr - 0.7, y0);
  line(...zig(at.vr));
  line(at.vr - 0.42, y0 - 0.5, at.vr + 0.36, y0 + 0.46);
  tri([[at.vr + 0.5, y0 + 0.64], [at.vr + 0.22, y0 + 0.5], [at.vr + 0.42, y0 + 0.34]]);
  line(at.vr + 0.7, y0, x1, y0, x1, y1, x0, y1, x0, y0, at.bat - 0.13, y0);
  tri([[at.led - 0.3, y0 - 0.33], [at.led + 0.3, y0], [at.led - 0.3, y0 + 0.33]]);
  ink.push(boxG(0.07, 0.68, 0.07, at.led + 0.32, y0, z));
  for (const d of [-0.05, 0.25]) {
    line(at.led + d, y0 + 0.42, at.led + d + 0.24, y0 + 0.7);
    tri([[at.led + d + 0.36, y0 + 0.84], [at.led + d + 0.14, y0 + 0.74], [at.led + d + 0.32, y0 + 0.6]]);
  }
  put(c, mergeGeos(ink), c.M.pcbDark);
  const flow = new Flow(c.beads, 100, [[x0, y0, z + 0.04], [x1, y0, z + 0.04], [x1, y1, z + 0.04], [x0, y1, z + 0.04]], null, 0.062);
  const L = T.symbols.list;
  const name = (k: string): string => L.find((q) => q[0] === k)![1];
  const y = y0 - 0.62;
  for (const [k, x] of [
    ['battery', at.bat],
    ['swClosed', at.sw],
    ['res', at.res],
    ['var', at.vr],
    ['led', at.led]
  ] as const)
    bag.push({ text: name(k), pos: [x, y - (k === 'var' ? 0.1 : 0), z], color: PARTS_COLOR });
  bag.push({ text: T.loopTag, pos: [-12.9, y1 - 0.42, z], color: COPPER });
  const tags = tagSheet(bag, 0.17);
  tags.name = 'parts:loopTags';
  c.kit.root.add(tags);
  return (dt) => flow.run(Math.min(dt, 0.05), 1.1);
}
/** 벽 위 이름표(큰 회로도 + 큰 부품 모형)를 한 판으로 */
let bag: { text: string; pos: P3; color?: number }[] = [];

// ───────── 큰 부품 모형 셋 ─────────

function giants(c: Ctx): void {
  bag = [];
  const M = c.M;
  const G = T.giants;
  const base = (x: number, z: number, w: number, d: number): void => {
    put(c, boxG(w, 0.24, d, x, 0.12, z), M.pcb);
    put(c, boxG(w + 0.06, 0.05, d + 0.06, x, 0.025, z), M.pcbDark);
    c.kit.collider.addBox(x, z, w / 2 + 0.1, d / 2 + 0.1);
  };
  const cylX = (r: number, len: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, 32).rotateZ(Math.PI / 2).translate(x, y, z);
  // 저항기
  {
    const x = -12.9;
    const z = -10.5;
    base(x, z, 3.0, 1.1);
    put(c, mergeGeos([cylX(0.32, 1.3, x, 1.2, z), cylX(0.41, 0.42, x - 0.55, 1.2, z), cylX(0.41, 0.42, x + 0.55, 1.2, z)]), M.cream);
    put(c, wireG([[x - 1.2, 0.24, z], [x - 1.2, 1.2, z], [x + 1.2, 1.2, z], [x + 1.2, 0.24, z]], 0.05), M.lead);
    bag.push({ text: `${G.res} — ${G.note}`, pos: [x, 2.0, z], color: A_COLOR });
  }
  // 콘덴서
  {
    const x = 4.0;
    const z = -10.5;
    base(x, z, 1.7, 1.3);
    put(c, cylG(0.55, 0.55, 1.55, x, 0.5, z, 40), M.blue);
    put(c, mergeGeos([cylG(0.56, 0.56, 0.05, x, 0.5, z, 40), cylG(0.54, 0.55, 0.03, x, 2.05, z, 40)]), M.lead);
    put(c, new THREE.CylinderGeometry(0.556, 0.556, 1.45, 16, 1, true, 0.5, 0.55).translate(x, 1.28, z), M.white);
    put(c, mergeGeos([0, 1, 2, 3].map((i) => new THREE.CylinderGeometry(0.561, 0.561, 0.045, 8, 1, true, 0.65, 0.25).translate(x, 0.85 + i * 0.3, z))), M.black);
    put(c, mergeGeos([-0.2, 0.2].map((d) => cylG(0.04, 0.04, 0.3, x + d, 0.22, z, 10))), M.lead);
    bag.push({ text: `${G.cap} — ${G.note}`, pos: [x, 2.4, z], color: C_COLOR });
  }
  // 발광 다이오드
  {
    const x = 11.6;
    const z = -10.5;
    base(x, z, 1.7, 1.3);
    put(c, mergeGeos([rodG([x - 0.2, 0.22, z], [x - 0.2, 1.0, z], 0.04), rodG([x + 0.2, 0.22, z], [x + 0.2, 1.0, z], 0.04)]), M.lead);
    put(c, mergeGeos([cylG(0.09, 0.09, 0.08, x + 0.2, 0.55, z, 14), cylG(0.09, 0.09, 0.08, x + 0.2, 0.72, z, 14)]), M.red);
    const dome = c.P.get('parts:dome', () => new THREE.MeshStandardMaterial({ color: 0xd8483a, emissive: 0xff3a20, emissiveIntensity: c.bright ? 0.35 : 0.5, roughness: 0.25 }));
    put(c, mergeGeos([cylG(0.55, 0.55, 0.14, x, 0.95, z, 36), cylG(0.46, 0.46, 0.62, x, 1.08, z, 36), new THREE.SphereGeometry(0.46, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, 1.7, z)]), dome);
    bag.push({ text: `${G.led} — ${G.note}`, pos: [x, 2.45, z], color: C_COLOR });
  }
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
  const x = -20.0;
  // 앞 관의 문(z 3.2)으로 들어선 사람의 바로 앞을 막지 않게 남쪽으로 비켜 세운다
  const iz = 6.1;
  stand(c, x, iz, 2.7);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: PARTS_COLOR, pos: [x - 0.07, iz], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 0.72 });
  stand(c, x, -5.0, 2.7);
  c.kit.panel({
    title: T.walk,
    color: PARTS_COLOR,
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
        g.fillStyle = '#0e1a12';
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
  const open = isElecHallOpen('bench');
  c.kit.panel({
    title: open ? T.exit.title : T.exit.titleLobby,
    kicker: T.exit.kicker,
    body: fill(T.exit.body, { 문: open ? T.exit.go : T.exit.goLobby }),
    color: PARTS_COLOR,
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
    const rh = Math.min(70, gh / rows.length);
    rows.forEach(([a, b], i) => {
      const y = gy + i * rh;
      const head = !a.startsWith('·');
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
      text(a, gx + 18, gw * split - 26, 27, head ? 900 : 700, head ? css(color) : '#dfeee2');
      text(b, gx + gw * split, gw * (1 - split) - 14, 28, 700, '#fbf8ee');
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
  const S = T.symbols;
  c.kit.panel({
    title: S.title,
    kicker: S.kicker,
    color: PARTS_COLOR,
    pos: [-15.3, sz],
    rotY: Math.PI,
    width: 3.4,
    y: 2.55,
    ratio: 0.72,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const cols = 5;
      const w = gw / cols;
      const hh = (gh - 40) / 2;
      S.list.forEach(([k, n], i) => {
        const x = gx + (i % cols) * w;
        const y = gy + Math.floor(i / cols) * hh;
        g.fillStyle = '#eef5ec';
        roundRect(g, x + 4, y + 4, w - 8, hh - 8, 10);
        g.fill();
        paintSymbol(g, k, n, x + w / 2, y + hh * 0.44 + (k === 'led' ? 8 : 0), '#24483a', Math.min((w - 20) / 160, (hh - 40) / 110));
        let fs = 20;
        g.font = `800 ${fs}px ${FONT}`;
        while (fs > 11 && g.measureText(n).width > w - 18) g.font = `800 ${--fs}px ${FONT}`;
        g.fillStyle = '#1b3325';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(n, x + w / 2, y + hh - 22);
      });
      g.font = `700 22px ${FONT}`;
      g.fillStyle = '#dfeee2';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(S.box, gx + gw / 2, gy + gh - 18);
    }
  });
  c.kit.panel({ title: T.kinds.title, kicker: T.kinds.kicker, color: B_COLOR, pos: [-1.6, sz], rotY: Math.PI, width: 3.2, y: 2.55, ratio: 0.76, drawAt: 'bottom', draw: rowsDraw(T.kinds.rows, B_COLOR, 0.34) });
  c.kit.panel({ title: T.rules.title, kicker: T.rules.kicker, color: C_COLOR, pos: [9.4, sz], rotY: Math.PI, width: 3.2, y: 2.55, ratio: 0.6, drawAt: 'bottom', draw: rowsDraw(T.rules.rows, C_COLOR, 0.34) });
}
